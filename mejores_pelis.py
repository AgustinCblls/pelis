#!/usr/bin/env python3
"""
mejores_pelis.py - Las mejores películas del día en la TV (datos de mi.tv)

Descarga la programación de los canales que elijas, se queda con las películas,
completa el puntaje de las que no lo traen (opcional, con TMDB) y te muestra:
  1) el ranking de las mejores del día
  2) una "rutina" de películas que no se pisan entre sí

Uso:
    python3 mejores_pelis.py               # hoy
    python3 mejores_pelis.py --manana      # mañana
    python3 mejores_pelis.py --dias 3      # hoy, mañana y pasado
    python3 mejores_pelis.py --manana --dias 2   # mañana y pasado
    python3 mejores_pelis.py --dias 7 --html     # página para el celular (pelis.html)

Instalación:
    python -m pip install -r requirements.txt

Puntajes faltantes (opcional): sacá una API key gratis en
https://www.themoviedb.org/settings/api y antes de correr el script hacé:
    export TMDB_API_KEY="tu_clave"          (bash/zsh)
    set -Ux TMDB_API_KEY "tu_clave"         (fish, una sola vez)
"""

import argparse
import sys
from datetime import datetime, timedelta

from src.config import (CANALES, NOMBRES_DIA, PAIS, PUNTAJE_MINIMO_RANKING,
                        PUNTAJE_MINIMO_RUTINA, SECCIONES, TOP, ZONA)
from src.generador import generar_html
from src.recomendaciones import dia_tv, planificar
from src.scraper import bajar, descargar_canal, es_episodio, es_pelicula, leer_grilla
from src.tmdb import completar_puntajes, completar_series


def linea(p):
    pts = f"{p['puntaje']:.1f}" if p["puntaje"] else " ? "
    marca = "*" if p["fuente"] == "TMDB" else " "
    anio = f" ({p['anio']})" if p["anio"] else ""
    ahora = datetime.now(ZONA)
    en_curso = "  [YA EMPEZÓ]" if p["inicio"] <= ahora < p["fin"] else ""
    return f"{p['inicio']:%d/%m %H:%M}  {pts}{marca}  {p['canal']:<13} {p['titulo']}{anio}{en_curso}"


def main():
    ap = argparse.ArgumentParser(description="Las mejores pelis del día según mi.tv")
    ap.add_argument("--manana", action="store_true", help="empezar desde mañana")
    ap.add_argument("--dias", type=int, default=1, metavar="N",
                    help="cuántos días mostrar (ej: --dias 3 = hoy, mañana y pasado)")
    ap.add_argument("--todo-el-dia", action="store_true",
                    help="incluir las que ya terminaron hoy")
    ap.add_argument("--html", nargs="?", const="pelis.html", metavar="ARCHIVO",
                    help="genera una página para el celular (por defecto pelis.html)")
    ap.add_argument("--debug", metavar="CANAL",
                    help="muestra TODO lo que devuelve mi.tv para un canal (ej: --debug tnt)")
    args = ap.parse_args()

    ahora = datetime.now(ZONA)
    inicio_dia = ahora.date()
    if args.manana:
        inicio_dia += timedelta(days=1)
    dias = [inicio_dia + timedelta(days=d) for d in range(max(1, args.dias))]

    if args.debug:
        fecha = dias[0].strftime("%Y-%m-%d")
        html = descargar_canal(args.debug, fecha)
        print(f"URL: https://mi.tv/{PAIS}/async/channel/{args.debug}/{fecha}/0")
        print(f"Tamaño del HTML: {len(html)} caracteres\n")
        CANALES.setdefault(args.debug, args.debug)
        for p in leer_grilla(html, args.debug, fecha, todo=True):
            tipo = "PELI " if es_pelicula(p) else "otro "
            print(f"{tipo}{p['inicio']:%d/%m %H:%M}  {p['titulo']}  |  {p['sub']}  |  {p['href']}")
        return

    programas = bajar(list(CANALES), dias, exigir_cobertura=bool(args.html))
    pelis = [p for p in programas if es_pelicula(p)]
    if not pelis:
        sys.exit("No encontré películas. Puede que mi.tv haya cambiado su página.")

    if args.html:
        if not any(max(dia_tv(p), dias[0]) == dias[0] and p["fin"] > ahora for p in pelis):
            sys.exit("Sin películas vigentes para el primer día. Se cancela la publicación.")
        completar_puntajes(pelis, todas=True)
        canales_extra = [c for sec in SECCIONES.values() for c in sec if c not in CANALES]
        extras = bajar(canales_extra, dias, exigir_cobertura=True)
        secciones = {
            "series": [p for p in programas + extras if es_episodio(p)
                       and (p["slug"] in CANALES or p["slug"] in SECCIONES["series"])],
        }
        for nombre in ("deportes", "noticias", "aire", "documentales"):
            secciones[nombre] = [p for p in extras if p["slug"] in SECCIONES[nombre]]
        completar_series(secciones["series"])
        generar_html(pelis, dias, ahora, args.html, secciones)
        return

    if not args.todo_el_dia:
        pelis = [p for p in pelis if p["fin"] > ahora]
    completar_puntajes(pelis)

    for dia in dias:
        del_dia = [p for p in pelis if max(dia_tv(p), dias[0]) == dia]
        titulo = f"{NOMBRES_DIA[dia.weekday()]} {dia:%d/%m}"
        if not del_dia:
            print(f"\n##### {titulo}: mi.tv todavía no tiene programación para este día #####")
            continue
        print(f"\n##### {titulo} #####")
        print(f"--- Mejores películas ({PUNTAJE_MINIMO_RANKING}+) ---")
        ranking = [p for p in del_dia if (p["puntaje"] or 0) >= PUNTAJE_MINIMO_RANKING]
        ranking = sorted(ranking, key=lambda p: p["puntaje"], reverse=True)[:TOP]
        for p in sorted(ranking, key=lambda p: p["inicio"]):
            print(linea(p))
        print(f"--- Rutina sin superposiciones (pelis de {PUNTAJE_MINIMO_RUTINA}+) ---")
        for p, otras in planificar(del_dia):
            print(f"{linea(p)}  -> {p['fin']:%H:%M}")
            for a in otras:
                print(f"      o  {linea(a)}  -> {a['fin']:%H:%M}")

    if any(p["fuente"] == "TMDB" for p in pelis):
        print("\n* puntaje sacado de TMDB (mi.tv no lo tenía)")


if __name__ == "__main__":
    main()
