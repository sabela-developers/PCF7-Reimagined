# Fuente de medias FIFA/FC (SoFIFA)

## Origen exacto

- **Espejo usado**: HuggingFace `datasets/jsulz/FIFA23`, fichero
  `male_players (legacy).csv` (~91 MB, licencia MIT según la ficha del
  dataset; el origen es el dataset de Kaggle de Stefano Leone, CC0).
- **URL de descarga**:
  `https://huggingface.co/datasets/jsulz/FIFA23/resolve/main/male_players%20(legacy).csv`
- **Commit/versión**: rama `main`, descargado el 2026-12-06. El dataset es
  un volcado histórico de sofifa.com ya scrapeado: no hacemos scraping.
- **Destino local**: `artifacts/sofifa/male_players_legacy.csv`
  (gitignored, se regenera con el comando de abajo).

## Contenido

- Una fila por jugador × versión FIFA × update: 161.583 filas,
  49.699 jugadores únicos, FIFA 15-23 (temporadas 2014/15 → 2022/23).
- Columnas: overall, potential, dob, club, posiciones, las 6 categorías
  (pace/shooting/passing/dribbling/defending/physic) y los atributos
  detallados (stamina, shot power, ball control, vision, composure,
  facetas de portero...).
- De cada (jugador, versión) se usa el update MÁS TEMPRANO (inicio de
  temporada, coherente con las plantillas del juego).

## Regeneración

```bash
mkdir -p artifacts/sofifa
curl -sL -o artifacts/sofifa/male_players_legacy.csv \
  "https://huggingface.co/datasets/jsulz/FIFA23/resolve/main/male_players%20(legacy).csv"
```

Después: `python tools/db/generate_attributes.py` (valida la curva y el
join con `python tools/db/sofifa_import.py`).

## Cobertura y extensiones pendientes

- **Directa**: 2014/15-2022/23. El resto de temporadas se extrapola con la
  curva de carrera empírica (sofifa_import.py) o cae en la heurística si
  el jugador no tiene ninguna medición (retirados antes de 2014/15).
- **FIFA 07-14** (2006/07-2013/14): sin dataset equivalente conocido en
  espejo descargable; el spec contempla scraping paginado de sofifa.com
  como plan B. Pendiente: mejoraría notablemente la época retro, porque
  las estrellas retiradas antes de 2014 (Zidane, Ronaldo, Raúl...) hoy
  caen en la heurística plana.
- **FC 24-26** (2023/24+): existe material scrapeado pero con esquemas
  distintos y pobres para el join (sin dob/club, p.ej.
  huggingface `jmacd867/SoFifa-Dataset-2024`). La extrapolación hacia
  adelante desde FIFA 23 cubre razonablemente 2-4 años; pendiente si se
  quiere precisión en las temporadas más recientes.
