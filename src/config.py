import os
from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parents[1]
UTC = ZoneInfo("UTC")
CANALES = {
    "tnt": "TNT",
    "fox": "Star Channel",
    "space": "Space",
    "cinecanal": "Cinecanal",
    "fx": "FX",
    "amc": "AMC",
    "warner-channel": "Warner",
    "sony": "Sony",
    "cinemax-sur": "Cinemax",
    "tcm": "TCM",
    "paramount-channel": "Paramount",
    "studio-universal": "Studio Universal",
    "fx-movies": "FX Movies",
    "golden": "Golden",
    "i-sat": "I-SAT",
    # "hbo": "HBO",           # descomentá si algún día lo tenés
}

SECCIONES = {
    "series": {
        "universal-channel": "Universal TV",
        "axn": "AXN",
        "tnt-series": "TNT Series",
        "comedy-central": "Comedy Central",
        "a-e-mundo": "A&E",
        "fox-1-este": "Star Series",
        "fox-life": "Star Life",
        "syfy": "Syfy",
        "lifetime": "Lifetime",
        "atreseries": "Atreseries",
        "tru-tv": "TruTV",
    },
    "deportes": {
        "tyc-sports": "TyC Sports",
        "espn": "ESPN",
        "espn-2": "ESPN 2",
        "fox-sports-cono-sur-capital": "FOX Sports",
        "tnt-sports": "TNT Sports",
        "dxtv": "DeporTV",
        "tyc-alternativa": "TyC Sports 2",
        "espn-3": "ESPN 3",
        "espn-1": "ESPN Extra",
        "fox-sports-2": "FOX Sports 2",
        "fox-sports-3": "FOX Sports 3",
        "fox-sports-premium": "FOX Sports Premium",
        "gol-tv": "Gol TV",
        "nba-tv": "NBA TV",
        "america-sports": "América Sports",
    },
    "noticias": {
        "tn": "TN",
        "c5n": "C5N",
        "la-nacion": "LN+",
        "america-24": "A24",
        "cronica": "Crónica",
        "26-tv": "Canal 26",
        "cn-23": "CN23",
        "cnn-en-espanol": "CNN en Español",
        "cba-24n": "Canal U",
    },
    "aire": {
        "telefe": "Telefe",
        "el-trece": "Canal 13",
        "america-2-capital": "América",
        "teleocho": "Telefe Córdoba",
    },
    "documentales": {
        "discovery": "Discovery",
        "national-geographic": "Nat Geo",
        "history": "History",
        "animal-planet": "Animal Planet",
        "investigation-discovery": "ID",
    },
}

SITIO_URL = "https://agustincblls.github.io/pelis/"

PAIS = "ar"
ZONA = ZoneInfo("America/Argentina/Cordoba")
PUNTAJE_MINIMO_RANKING = 6.0
PUNTAJE_MINIMO_RUTINA = 7.0
PUNTAJE_MINIMO_ALTERNATIVA = 7.0
TOP = None
DURACION_ULTIMA = 2.0
AJUSTE_HORAS = 0
CORTE_DIA = 5
MAX_HILOS = 4
COBERTURA_MINIMA = 0.70
CACHE_TMDB = os.path.expanduser("~/.cache/mejores_pelis_tmdb_v3.json")

NOMBRES_DIA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]
