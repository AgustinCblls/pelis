import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed

import requests

from .config import CACHE_TMDB, MAX_HILOS


def cargar_cache():
    try:
        with open(CACHE_TMDB, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def guardar_cache(cache):
    os.makedirs(os.path.dirname(CACHE_TMDB), exist_ok=True)
    with open(CACHE_TMDB, "w", encoding="utf-8") as f:
        json.dump(cache, f, ensure_ascii=False, indent=1)


def elegir_resultado(resultados, anio, consulta=""):
    """De lo que devuelve TMDB, se queda con la peli del mismo año (±1)
    que tenga más votos. Si no hay año, prioriza coincidencia exacta de título."""
    buenos = []
    for r in resultados:
        fecha = r.get("release_date") or ""
        if anio and not (fecha[:4].isdigit() and abs(int(fecha[:4]) - anio) <= 1):
            continue
        if r.get("vote_count", 0) >= 20:
            buenos.append(r)
    if not buenos:
        return None
    if not anio and consulta:
        c_norm = consulta.strip().lower()
        exactos = [
            r for r in buenos
            if (r.get("title") or "").strip().lower() == c_norm
            or (r.get("original_title") or "").strip().lower() == c_norm
        ]
        if exactos:
            return max(exactos, key=lambda r: r["vote_count"])
    return max(buenos, key=lambda r: r["vote_count"])


def llave_cache_peli(p):
    return f"{p['titulo']}|{p.get('original') or ''}|{p['anio']}"


def buscar_tmdb(p, clave, sesion):
    """Busca la peli en TMDB. Devuelve {puntaje, img, sinopsis}, None o 'error'."""
    for consulta in filter(None, [p["original"], p["titulo"]]):
        params = {"api_key": clave, "query": consulta, "language": "es-AR"}
        if p["anio"]:
            params["year"] = p["anio"]
        try:
            r = sesion.get("https://api.themoviedb.org/3/search/movie",
                           params=params, timeout=15)
        except requests.RequestException:
            return "error"
        if r.status_code == 401:
            return "auth_error"
        if not r.ok:
            return "error"
        try:
            datos_json = r.json().get("results", [])
        except ValueError:
            return "error"
        peli = elegir_resultado(datos_json, p["anio"], consulta)
        if peli:
            ruta = peli.get("backdrop_path") or peli.get("poster_path")
            return {
                "puntaje": round(peli["vote_average"], 1),
                "img": f"https://image.tmdb.org/t/p/w780{ruta}" if ruta else None,
                "sinopsis": peli.get("overview") or "",
            }
    return None


def completar_puntajes(pelis, todas=False):
    """Completa puntajes (y para la página, imágenes y sinopsis) con TMDB."""
    clave = os.environ.get("TMDB_API_KEY")
    faltan = [p for p in pelis if todas or p["puntaje"] is None]
    if not faltan:
        return
    if not clave:
        n = sum(p["puntaje"] is None for p in pelis)
        print(f"({n} pelis sin puntaje. Configurá TMDB_API_KEY para completarlas.)\n")
        return

    cache = cargar_cache()
    # Deduplicamos las consultas nuevas que aún no están en caché
    por_consultar = {}
    for p in faltan:
        llave = llave_cache_peli(p)
        key_legacy = f"{p['titulo']}|{p['anio']}"
        if llave not in cache and key_legacy in cache:
            cache[llave] = cache[key_legacy]
        if llave not in cache and llave not in por_consultar:
            por_consultar[llave] = p

    if por_consultar:
        total = len(por_consultar)
        try:
            with requests.Session() as sesion:
                with ThreadPoolExecutor(max_workers=MAX_HILOS) as pool:
                    futuros = {
                        pool.submit(buscar_tmdb, p, clave, sesion): llave
                        for llave, p in por_consultar.items()
                    }
                    for k, fut in enumerate(as_completed(futuros), 1):
                        llave = futuros[fut]
                        print(f"\rConsultando TMDB... {k}/{total}", end="", file=sys.stderr)
                        datos = fut.result()
                        if datos == "auth_error":
                            sys.exit("\nTMDB rechazó la clave: revisá TMDB_API_KEY (usá la 'API Key' corta).")
                        if datos != "error":
                            cache[llave] = datos
        finally:
            print("\r" + " " * 40 + "\r", end="", file=sys.stderr)
            guardar_cache(cache)

    for p in faltan:
        datos = cache.get(llave_cache_peli(p))
        if not datos:
            continue
        if p["puntaje"] is None and datos.get("puntaje"):
            p["puntaje"], p["fuente"] = datos["puntaje"], "TMDB"
        if datos.get("img"):
            p["img"] = datos["img"]
        if not p["sinopsis"] and datos.get("sinopsis"):
            p["sinopsis"] = datos["sinopsis"]


def completar_series(episodios):
    """Puntaje e imagen de TMDB para cada serie (una consulta por serie, no por episodio)."""
    clave = os.environ.get("TMDB_API_KEY")
    if not clave or not episodios:
        return
    cache = cargar_cache()
    titulos = sorted({p["titulo"] for p in episodios if f"serie|{p['titulo']}" not in cache})

    if titulos:
        total = len(titulos)

        def buscar_serie(titulo, sesion):
            try:
                r = sesion.get("https://api.themoviedb.org/3/search/tv", timeout=15,
                               params={"api_key": clave, "query": titulo, "language": "es-AR"})
                r.raise_for_status()
                res = [x for x in r.json().get("results", []) if x.get("vote_count", 0) >= 20]
            except (requests.RequestException, ValueError):
                return "error"
            if res:
                s = max(res, key=lambda x: x["vote_count"])
                ruta = s.get("backdrop_path") or s.get("poster_path")
                return {
                    "puntaje": round(s["vote_average"], 1),
                    "img": f"https://image.tmdb.org/t/p/w300{ruta}" if ruta else None,
                    "sinopsis": s.get("overview") or "",
                }
            return None

        try:
            with requests.Session() as sesion:
                with ThreadPoolExecutor(max_workers=MAX_HILOS) as pool:
                    futuros = {pool.submit(buscar_serie, t, sesion): t for t in titulos}
                    for k, fut in enumerate(as_completed(futuros), 1):
                        titulo = futuros[fut]
                        print(f"\rConsultando series en TMDB... {k}/{total}", end="", file=sys.stderr)
                        res = fut.result()
                        if res != "error":
                            cache[f"serie|{titulo}"] = res
        finally:
            print("\r" + " " * 40 + "\r", end="", file=sys.stderr)
            guardar_cache(cache)

    for p in episodios:
        datos = cache.get(f"serie|{p['titulo']}")
        if datos:
            p["puntaje"], p["fuente"] = datos["puntaje"], "TMDB"
            p["img"] = p["img"] or datos["img"]
            p["sinopsis"] = p["sinopsis"] or datos["sinopsis"]
