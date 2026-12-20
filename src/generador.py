import json
import os

from .config import (CANALES, NOMBRES_DIA, PUNTAJE_MINIMO_ALTERNATIVA,
                     PUNTAJE_MINIMO_RANKING, PUNTAJE_MINIMO_RUTINA, RAIZ, SITIO_URL)
from .recomendaciones import dia_tv


def plantilla():
    html = (RAIZ / "templates/index.html").read_text(encoding="utf-8")
    for marca, archivo in (("CSS", "styles.css"), ("RUTINA", "rutina.js"), ("APP", "app.js")):
        html = html.replace(f"/*__{marca}__*/", (RAIZ / "static" / archivo).read_text(encoding="utf-8").rstrip())
    return html


def generar_html(pelis, dias, ahora, archivo, secciones=None):
    """Arma una página para el celular con TODAS las pelis; los filtros se manejan ahí."""
    datos = {
        "generado": f"{ahora:%d/%m %H:%M}",
        "minRutina": PUNTAJE_MINIMO_RUTINA,
        "minAlt": PUNTAJE_MINIMO_ALTERNATIVA,
        "pelis": [{
            "titulo": p["titulo"], "anio": p["anio"], "genero": p["genero"], "canal": p["canal"],
            "ini": p["inicio"].isoformat(), "fin": p["fin"].isoformat(),
            "puntaje": p["puntaje"], "fuente": p["fuente"], "img": p["img"],
            "sinopsis": p["sinopsis"],
        } for p in pelis],
        "progs": [{
            "s": nombre, "titulo": p["titulo"], "sub": p["sub"], "canal": p["canal"],
            "ini": p["inicio"].isoformat(), "fin": p["fin"].isoformat(),
            "puntaje": p["puntaje"], "img": p["img"], "sinopsis": p["sinopsis"],
        } for nombre, lista in (secciones or {}).items()
          for p in sorted(lista, key=lambda p: p["inicio"])],
    }
    js = json.dumps(datos, ensure_ascii=False).replace("</", "<\\/")
    if os.path.dirname(archivo):
        os.makedirs(os.path.dirname(archivo), exist_ok=True)
    with open(archivo, "w", encoding="utf-8") as f:
        f.write(rellenar_seo(plantilla(), pelis, dias, ahora).replace("/*__DATOS__*/null", js))
    if SITIO_URL:
        carpeta = os.path.dirname(archivo) or "."
        with open(os.path.join(carpeta, "robots.txt"), "w", encoding="utf-8") as f:
            f.write(f"User-agent: *\nAllow: /\nSitemap: {SITIO_URL}sitemap.xml\n")
        with open(os.path.join(carpeta, "sitemap.xml"), "w", encoding="utf-8") as f:
            f.write('<?xml version="1.0" encoding="UTF-8"?>\n'
                    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                    f"  <url><loc>{SITIO_URL}</loc><lastmod>{ahora:%Y-%m-%d}</lastmod>"
                    "<changefreq>daily</changefreq></url>\n</urlset>\n")
    print(f"Listo: {os.path.abspath(archivo)}  ({len(pelis)} películas, "
          f"{len(datos['progs'])} programas más, {len(dias)} días)")
    print("Para verla en el celular (misma red WiFi):")
    print("  python3 -m http.server 8000")
    print("  y en el celular abrí  http://<IP de tu PC>:8000/" + os.path.basename(archivo))


def anio_txt(p):
    return f" ({p['anio']})" if p["anio"] else ""


def rellenar_seo(html, pelis, dias, ahora):
    """Textos para buscadores: descripción, intro y una lista fija con las mejores
    pelis de hoy (la página la reemplaza al cargar, pero Google la lee igual)."""
    import html as h
    presentes = {p["canal"] for p in pelis}
    canales = [c for c in CANALES.values() if c in presentes]
    lista_canales = ", ".join(canales[:-1]) + " y " + canales[-1] if len(canales) > 1 else "".join(canales)
    hoy = [p for p in pelis if max(dia_tv(p), dias[0]) == dias[0] and p["fin"] > ahora
           and (p["puntaje"] or 0) >= PUNTAJE_MINIMO_RANKING]
    hoy.sort(key=lambda p: p["inicio"])
    destacadas = sorted(hoy, key=lambda p: p["puntaje"], reverse=True)[:3]
    fecha = f"{NOMBRES_DIA[dias[0].weekday()].lower()} {dias[0]:%d/%m}"
    desc = (f"Qué películas buenas dan hoy en el cable de Argentina: {', '.join(canales[:6])} y más, "
            "ordenadas por puntaje, con horarios y una rutina sin superposiciones.")
    intro = (f"Programación de películas de {lista_canales}, con puntaje de cada una y horarios "
             f"en hora argentina. Hoy, {fecha}, se destacan "
             + ", ".join(f"{p['titulo']} ({p['puntaje']:.1f}, {p['canal']} {p['inicio']:%H:%M})" for p in destacadas)
             + ".") if destacadas else f"Programación de películas de {lista_canales}, con puntaje y horarios."
    estatico = "<ul>" + "".join(
        f'<li class="seo-li">{p["inicio"]:%H:%M} · {h.escape(p["titulo"])}'
        f'{anio_txt(p)} · {h.escape(p["canal"])}'
        f' · {p["puntaje"]:.1f}</li>' for p in hoy) + "</ul>" if hoy else ""
    jsonld = json.dumps({
        "@context": "https://schema.org", "@type": "WebSite", "inLanguage": "es-AR",
        "name": "Mejores películas hoy en la tele · Argentina", "description": desc,
        **({"url": SITIO_URL} if SITIO_URL else {}),
    }, ensure_ascii=False).replace("</", "<\\/")
    canonical = f'<link rel="canonical" href="{h.escape(SITIO_URL)}">' if SITIO_URL else ""
    return (html.replace("__DESCRIPCION__", h.escape(desc, quote=True))
                .replace("__CANONICAL__", canonical)
                .replace("__JSONLD__", jsonld)
                .replace("__INTRO__", h.escape(intro))
                .replace("__ESTATICO__", estatico))
