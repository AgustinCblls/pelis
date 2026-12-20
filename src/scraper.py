import re
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import timedelta, datetime

import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

from .config import (AJUSTE_HORAS, CANALES, COBERTURA_MINIMA, DURACION_ULTIMA, MAX_HILOS,
                     PAIS, SECCIONES, UTC, ZONA)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/137.0 Safari/537.36",
    "Accept-Language": "es-AR,es;q=0.9",
}


def descargar_canal(canal, fecha, sesion=None):
    """Devuelve el HTML con la grilla de un canal para una fecha (AAAA-MM-DD)."""
    url = f"https://mi.tv/{PAIS}/async/channel/{canal}/{fecha}/0"
    cliente = sesion or requests
    r = cliente.get(url, headers=None if sesion else HEADERS, timeout=20)
    r.raise_for_status()
    return r.text


def interpretar_subtitulo(texto):
    """'Drama / 1999 / 8.5' -> ('Drama', 1999, 8.5). Lo que falte queda en None."""
    partes = [p.strip() for p in texto.split("/")]
    genero = partes[0] if partes else ""
    anio = puntaje = None
    for p in partes[1:]:
        if re.fullmatch(r"(19|20)\d{2}", p):
            anio = int(p)
        elif re.fullmatch(r"\d{1,2}([.,]\d)?", p):
            puntaje = float(p.replace(",", "."))
    return genero, anio, puntaje


def leer_grilla(html, canal, fecha, todo=False):
    """Saca los programas de la grilla (mi.tv da las horas en UTC)."""
    sopa = BeautifulSoup(html, "html.parser")
    base = datetime.strptime(fecha, "%Y-%m-%d").replace(tzinfo=UTC)
    programas, anterior = [], None
    for li in sopa.select("#listings ul li"):
        hora = li.select_one("span.time")
        titulo = li.select_one("h2")
        if not hora or not titulo:
            continue
        nums = re.findall(r"\d+", hora.text)
        if len(nums) < 2:
            continue
        h, m = int(nums[0]), int(nums[1])
        inicio = base.replace(hour=h, minute=m) + timedelta(hours=AJUSTE_HORAS)
        if anterior and inicio < anterior["inicio"]:
            inicio += timedelta(days=1)
            base += timedelta(days=1)
        sub = li.select_one("span.sub-title")
        subtitulo = " ".join(sub.text.split()) if sub else ""
        genero, anio, puntaje = interpretar_subtitulo(subtitulo)
        enlace = li.select_one("a")
        href = enlace.get("href", "") if enlace else ""
        m_anio = re.search(r"-((?:19|20)\d{2})(?:-\d+)?$", href)
        if anio is None and m_anio:
            anio = int(m_anio.group(1))
        original = None
        if "/" not in subtitulo and not re.search(r"episodio|temporada", subtitulo, re.I):
            original, genero = subtitulo or None, ""
        img = None
        caja = li.select_one("div.image")
        m_img = re.search(r"url\(\\?['\"]?(.*?)\\?['\"]?\)", caja.get("style", "")) if caja else None
        if m_img and "fallback" not in m_img.group(1):
            img = m_img.group(1)
        sinopsis = li.select_one("p.synopsis")
        p = {
            "img": img, "sinopsis": " ".join(sinopsis.text.split()) if sinopsis else "",
            "canal": nombre_canal(canal), "slug": canal, "titulo": titulo.text.strip(), "genero": genero,
            "anio": anio, "puntaje": puntaje, "fuente": "mi.tv" if puntaje else None,
            "inicio": inicio, "fin": None, "fin_asumido": False,
            "href": href, "sub": subtitulo, "original": original,
        }
        if anterior:
            anterior["fin"] = inicio
        programas.append(p)
        anterior = p
    if anterior:
        anterior["fin"] = anterior["inicio"] + timedelta(hours=DURACION_ULTIMA)
        anterior["fin_asumido"] = True
    for p in programas:
        p["inicio"] = p["inicio"].astimezone(ZONA)
        p["fin"] = p["fin"].astimezone(ZONA)
    return programas if todo else [p for p in programas if es_pelicula(p)]


def nombre_canal(slug):
    if slug in CANALES:
        return CANALES[slug]
    for canales in SECCIONES.values():
        if slug in canales:
            return canales[slug]
    return slug


def es_episodio(p):
    """Episodio de una serie: enlace .../algo-s05e10 o subtítulo 'Temporada 5 Episodio 10'."""
    return bool(re.search(r"-s\d+e\d+$", p["href"]) or
                re.search(r"episodio|temporada", p["sub"], re.I))


def es_pelicula(p):
    """Las pelis tienen un enlace que termina en el año: /ar/programas/nueve-reinas-2000
    y las series en temporada/episodio: /ar/programas/algo-s05e10"""
    if re.search(r"-s\d+e\d+$", p["href"]):
        return False
    if re.search(r"-(19|20)\d{2}(-\d+)?$", p["href"]) or "/pelicula" in p["href"]:
        return True
    return p["anio"] is not None


def bajar(canales, dias, exigir_cobertura=False):
    """Baja la grilla completa de cada canal y cada día en paralelo.
    Elimina repetidos en la madrugada y corrige la duración asumida del último programa."""
    vistos, programas = {}, []
    tareas = [(canal, dia.strftime("%Y-%m-%d")) for dia in dias for canal in canales]
    total = len(tareas)
    if not total:
        return programas

    with requests.Session() as sesion:
        sesion.headers.update(HEADERS)
        reintentos = Retry(total=2, backoff_factor=0.5, status_forcelist=(429, 500, 502, 503, 504))
        sesion.mount("https://", HTTPAdapter(max_retries=reintentos))

        def fetch(tarea):
            canal, fecha = tarea
            return canal, fecha, descargar_canal(canal, fecha, sesion)

        with ThreadPoolExecutor(max_workers=MAX_HILOS) as pool:
            futuros = {pool.submit(fetch, t): t for t in tareas}
            resultados = {}
            for n, fut in enumerate(as_completed(futuros), 1):
                canal, fecha = futuros[fut]
                print(f"\rBajando programación... {n}/{total}", end="", file=sys.stderr)
                try:
                    _, _, html = fut.result()
                    resultados[(canal, fecha)] = html
                except requests.RequestException as e:
                    print(f"\nNo pude bajar {nombre_canal(canal)} del {fecha}: {e}", file=sys.stderr)

    print("\r" + " " * 40 + "\r", end="", file=sys.stderr)

    # Procesamos en orden cronológico de tareas para empalmar las madrugadas correctamente
    cobertura = {d.isoformat(): 0 for d in dias}
    for canal, fecha in tareas:
        html = resultados.get((canal, fecha))
        if not html:
            continue
        grilla = leer_grilla(html, canal, fecha, todo=True)
        if grilla:
            cobertura[fecha] += 1
        for p in grilla:
            clave = (canal, p["inicio"])
            if clave not in vistos:
                vistos[clave] = p
                programas.append(p)
            elif vistos[clave].get("fin_asumido") and not p.get("fin_asumido"):
                vistos[clave]["fin"] = p["fin"]
                vistos[clave]["fin_asumido"] = False

    validar_cobertura(cobertura, len(canales), exigir_cobertura)
    return programas


def validar_cobertura(cobertura, total, exigir):
    """Los días lejanos pueden no tener grilla todavía."""
    for i, (fecha, cantidad) in enumerate(cobertura.items()):
        if cantidad < total:
            mensaje = f"{fecha}: grillas con programas en {cantidad}/{total} canales."
            print(mensaje, file=sys.stderr)
            if exigir and i < 2 and cantidad < total * COBERTURA_MINIMA:
                raise SystemExit(f"{mensaje} Cobertura menor al {COBERTURA_MINIMA:.0%}. Se cancela la publicación.")
