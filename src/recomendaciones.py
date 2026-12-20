from datetime import timedelta

from .config import (CORTE_DIA, PUNTAJE_MINIMO_ALTERNATIVA,
                     PUNTAJE_MINIMO_RUTINA, RAIZ)


def dia_tv(p):
    """Día 'de tele' de una peli: lo que empieza antes de las 5 AM cuenta para el día anterior."""
    return (p["inicio"] - timedelta(hours=CORTE_DIA)).date()


def planificar(pelis):
    """La consola y la página usan el mismo algoritmo. Sólo pasan tiempos y puntajes a JS."""
    from py_mini_racer import MiniRacer

    datos = [{"ini": p["inicio"].timestamp(), "fin": p["fin"].timestamp(),
              "puntaje": p["puntaje"]} for p in pelis]
    with MiniRacer() as motor:
        motor.eval((RAIZ / "static/rutina.js").read_text(encoding="utf-8"))
        indices = motor.call("indicesRutina", datos, PUNTAJE_MINIMO_RUTINA, PUNTAJE_MINIMO_ALTERNATIVA)
    return [(pelis[i], [pelis[j] for j in otras]) for i, otras in indices]
