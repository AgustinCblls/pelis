import json
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import Mock, patch

from bs4 import BeautifulSoup
from py_mini_racer import MiniRacer

from src.config import RAIZ, ZONA
from src.generador import generar_html
from src.recomendaciones import dia_tv, planificar
from src.scraper import bajar, es_episodio, leer_grilla, validar_cobertura
from src.tmdb import buscar_tmdb, elegir_resultado

GRILLA = """
<div id="listings"><ul>
<li><span class="time">23:00</span><a href="/ar/programas/nueve-reinas-2000">
<h2>Nueve reinas</h2></a><span class="sub-title">Drama / 2000 / 8,5</span></li>
<li><span class="time">01:00</span><a href="/ar/programas/serie-s01e02">
<h2>Serie</h2></a><span class="sub-title">Temporada 1 Episodio 2</span></li>
</ul></div>
"""
AHORA = datetime(2026, 5, 1, 19, tzinfo=ZONA)


def pelicula(inicio, fin, puntaje):
    return {"inicio": AHORA + timedelta(hours=inicio),
            "fin": AHORA + timedelta(hours=fin), "puntaje": puntaje}


class Grilla(unittest.TestCase):
    def test_medianoche_y_episodios(self):
        peli, serie = leer_grilla(GRILLA, "tnt", "2026-05-01", todo=True)
        self.assertEqual(peli["inicio"].hour, 20)
        self.assertEqual(peli["fin"], serie["inicio"])
        self.assertEqual(peli["fin"] - peli["inicio"], timedelta(hours=2))
        self.assertEqual(peli["puntaje"], 8.5)
        self.assertTrue(es_episodio(serie))
        self.assertEqual(leer_grilla(GRILLA, "tnt", "2026-05-01"), [peli])

    def test_corte_de_madrugada(self):
        self.assertEqual(dia_tv(pelicula(9, 10, 8)), AHORA.date())
        self.assertEqual(dia_tv(pelicula(10, 11, 8)), AHORA.date() + timedelta(days=1))

    @patch("src.scraper.descargar_canal", return_value="<html></html>")
    def test_no_publicar_grilla_vacia(self, _):
        with self.assertRaises(SystemExit):
            bajar(["tnt"], [AHORA.date()], exigir_cobertura=True)

    def test_cobertura_por_dia(self):
        validar_cobertura({"hoy": 7, "mañana": 8, "pasado": 0}, 10, True)
        with self.assertRaises(SystemExit):
            validar_cobertura({"hoy": 10, "mañana": 6}, 10, True)


class Rutina(unittest.TestCase):
    def test_optimo_y_alternativas(self):
        a, b, c = pelicula(0, 2, 8), pelicula(2, 4, 8), pelicula(1, 4, 8.5)
        self.assertEqual(planificar([b, c, a, pelicula(4, 6, None)]), [(a, []), (b, [c])])
        self.assertEqual(planificar([]), [])

    def test_minimo_en_rutina_y_alternativas(self):
        with MiniRacer() as motor:
            motor.eval((RAIZ / "static/rutina.js").read_text(encoding="utf-8"))
            motor.eval("""
                function probar(filtro) {
                  const datos = [[1,3,8.5], [1,3,7.5], [3,4,7], [4,5,6.5]]
                    .map(([ini,fin,puntaje]) => ({ini,fin,puntaje}));
                  const {rutina,alts} = planificar(datos, 7, 7, filtro);
                  return rutina.map(p => [p.puntaje, alts.get(p).length]);
                }
            """)
            self.assertEqual(motor.call("probar", 6), [[8.5, 1], [7, 0]])
            self.assertEqual(motor.call("probar", 8), [[8.5, 0]])
            self.assertEqual(motor.call("probar", 9), [])


class Integraciones(unittest.TestCase):
    def test_tmdb_respeta_anio(self):
        correcta = {"release_date": "2000-09-01", "vote_count": 50}
        otra = {"release_date": "2010-09-01", "vote_count": 500}
        self.assertEqual(elegir_resultado([otra, correcta], 2000), correcta)

    def test_no_cachear_error_temporal(self):
        sesion = Mock()
        sesion.get.return_value = Mock(status_code=429, ok=False)
        peli = {"titulo": "Nueve reinas", "original": None, "anio": 2000}
        self.assertEqual(buscar_tmdb(peli, "prueba", sesion), "error")

    def test_html_autonomo_y_dominio(self):
        peli, serie = leer_grilla(GRILLA, "tnt", "2026-05-01", todo=True)
        peli["sinopsis"] = "Texto </script> de prueba"
        url = "https://agustincblls.github.io/pelis/"
        with tempfile.TemporaryDirectory() as carpeta:
            archivo = Path(carpeta) / "index.html"
            generar_html([peli], [AHORA.date()], AHORA, archivo, {"series": [serie]})
            pagina = BeautifulSoup(archivo.read_text(encoding="utf-8"), "html.parser")
            self.assertEqual(pagina.select_one('link[rel="canonical"]')["href"], url)
            self.assertEqual(json.loads(pagina.script.string)["url"], url)
            for nombre in ("robots.txt", "sitemap.xml"):
                self.assertIn(url, (archivo.parent / nombre).read_text(encoding="utf-8"))
            self.assertIn(".card", pagina.style.string)
            self.assertEqual(len(pagina.find_all("script")), 2)
            with MiniRacer() as motor:
                motor.eval("new Function(" + json.dumps(pagina.find_all("script")[-1].string) + "); true")
