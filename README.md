# 🎬 En la tele: las mejores películas de hoy en Argentina

¿Qué película buena dan hoy en el cable? Esta página junta la programación
de más de 50 canales de Argentina (TNT, Space, Cinecanal, AMC, Star Channel,
TCM, Warner y más), le pone el puntaje de cada película y te arma una
**rutina para ver la mayor cantidad de pelis buenas sin que se superpongan**.

🌐 [Abrir la página de películas](https://agustincblls.github.io/pelis/)

## Qué tiene
- Hasta 7 días de películas desde hoy, ordenadas por puntaje u horario
- Rutina sin superposiciones con alternativas a cada hora
- Series, deportes, noticias, canales de aire y documentales
- Indicador de lo que está EN VIVO ahora
- Pensada para el celular

## Cómo funciona
GitHub Actions ejecuta las pruebas y regenera la página a las 6 y a las 18
(hora argentina), al actualizar main o al iniciar el flujo manualmente.
Si menos del 70 % de los canales de cine o del resto devuelve programación
para hoy o mañana, se conserva la publicación anterior. Los días más lejanos
pueden estar incompletos en mi.tv y solo generan avisos.

## Uso local
Con Python 3.12, desde la raíz del repositorio, ejecutá

```sh
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
python mejores_pelis.py --dias 7 --html sitio/index.html
```

Abrí `sitio/index.html` en el navegador. Para usar la consola, ejecutá
`python mejores_pelis.py`. Consultá las opciones con `--help`.
La variable de entorno opcional `TMDB_API_KEY` permite completar los datos.
En GitHub Actions se configura como secreto del repositorio.

## Estructura
En `src/` están la configuración, la lectura de mi.tv, la integración con
TMDB, las recomendaciones y el generador. La plantilla de `templates/` y
los archivos de `static/` se integran en un solo HTML. La consola ejecuta
el mismo `static/rutina.js` mediante MiniRacer. La rutina y sus alternativas
parten de 7 puntos y respetan el mínimo elegido si es mayor.

## Fuentes
- Horarios: [mi.tv](https://mi.tv/ar)
- Puntajes, imágenes y sinopsis: IMDb (vía mi.tv) y [TMDB](https://www.themoviedb.org).
  Este producto usa la API de TMDB pero no está avalado ni certificado por TMDB.

Proyecto personal sin fines comerciales.
