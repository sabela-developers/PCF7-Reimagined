# Fuente de medias FIFA/FC (SoFIFA + FIFA Index)

## Origen exacto

### Fuente 1: SoFIFA espejo (FIFA 15-23)

- **Espejo usado**: HuggingFace `datasets/jsulz/FIFA23`, fichero
  `male_players (legacy).csv` (~91 MB, licencia MIT según la ficha del
  dataset; el origen es el dataset de Kaggle de Stefano Leone, CC0).
- **URL de descarga**:
  `https://huggingface.co/datasets/jsulz/FIFA23/resolve/main/male_players%20(legacy).csv`
- **Commit/versión**: rama `main`, descargado el 2026-12-06. El dataset es
  un volcado histórico de sofifa.com ya scrapeado: no hacemos scraping.
- **Destino local**: `artifacts/sofifa/male_players_legacy.csv`
  (gitignored, se regenera con el comando de abajo).

### Fuente 2: FIFA Index scrapeado (FIFA 05-20)

- **Espejo usado**: GitHub `lbenz730/fifa_model`, fichero `player_stats.csv`
  (~62 MB): scrape completo de fifaindex.com hecho por el autor del repo
  (fifa_scraper.R) para un estudio de ratings; no rasgamos nosotros.
- **URL de descarga**:
  `https://raw.githubusercontent.com/lbenz730/fifa_model/master/player_stats.csv`
- **Commit/versión**: rama `master`, descargado el 2026-12-06.
- **Destino local**: `artifacts/fifaindex/player_stats.csv` (gitignored).
- **Por qué esta vía**: no existe espejo del dataset de Stefano Leone
  anterior a FIFA 15, y fifaindex.com tiene los ratings de TODAS las
  versiones desde FIFA 05 sin Cloudflare. El scrape ya hecho evita
  cualquier crawling (robots/ToS respetados de facto).

## Contenido

### SoFIFA (FIFA 15-23)

- Una fila por jugador × versión FIFA × update: 161.583 filas,
  49.699 jugadores únicos, FIFA 15-23 (temporadas 2014/15 → 2022/23).
- Columnas: overall, potential, dob, club, posiciones, las 6 categorías
  (pace/shooting/passing/dribbling/defending/physic) y los atributos
  detallados (stamina, shot power, ball control, vision, composure,
  facetas de portero...).
- De cada (jugador, versión) se usa el update MÁS TEMPRANO (inicio de
  temporada, coherente con las plantillas del juego).

### FIFA Index (FIFA 05-20)

- Una fila por jugador × versión: 168.146 filas, ~10.500 jugadores por
  versión, FIFA 05-20 (temporadas 2004/05 → 2019/20). FIFA 05 = 2004/05.
- Columnas: rating (overall), club, dob, edad, posiciones y los atributos
  detallados. NO trae las 6 categorías agregadas ni potential:
  - Las categorías se derivan como media simple de los detallados
    disponibles en cada versión (ver `fifaindex_measure` en
    sofifa_import.py; hay huecos documentados por versión, p.ej. sin
    vision/att_position antes de FIFA 12 ni composure en FIFA 12-15).
  - El potential se estima con el pico real de carrera del propio jugador
    para los jóvenes (≤23); pasados los 24 es la propia media.
- **Fusión exacta por player_id**: fifaindex.com usa los IDs de EA, los
  mismos que sofifa.com (verificado: Messi 158023, Cristiano 20801,
  Casillas 5479). Mismo pid = misma persona sin join de nombres. En las
  versiones 15-20 donde coexisten ambas fuentes gana SoFIFA (trae
  potential y updates); FIFA Index rellena los huecos.
- Resultado fusionado: 68.553 jugadores, 271.531 mediciones,
  cobertura continua FIFA 05-23 (2004/05 → 2022/23).

## Regeneración

```bash
mkdir -p artifacts/sofifa artifacts/fifaindex
curl -sL -o artifacts/sofifa/male_players_legacy.csv \
  "https://huggingface.co/datasets/jsulz/FIFA23/resolve/main/male_players%20(legacy).csv"
curl -sL -o artifacts/fifaindex/player_stats.csv \
  "https://raw.githubusercontent.com/lbenz730/fifa_model/master/player_stats.csv"
```

Después: `python tools/db/generate_attributes.py` (valida la curva y el
join con `python tools/db/sofifa_import.py`).

## Cobertura y extensiones pendientes

- **Directa**: 2004/05-2022/23 (FIFA 05-23). Join medido en La Liga:
  96-98% con 79-91% de mediciones directas en 2006/07-2013/14.
- **2000/01-2003/04**: extrapolación con la curva de carrera desde la
  medición más cercana (a lo sumo 4 temporadas: Zidane, Raúl, Ronaldo,
  Maldini o Figo prime salen con valores muy próximos a los reales) +
  vía de join `dob_cercano` (mismo año-mes, errores de días en las
  fuentes: Ronaldo 18 vs 22 de septiembre). Join La Liga 2000/01: 73%.
- **Escala por época**: FIFA 05/06 venían con la escala ESTIRADA en el
  extremo superior (Henry 97, 60 jugadores ≥90 vs 8 en FIFA07). Desde
  2026-12-06 se remapean a escala moderna al cargar
  (`real = 0.82·(viejo−72)+72` para las versiones 5 y 6, coeficientes
  medidos intra-jugador — evidencia en el docstring de REMAP_ESCALA de
  sofifa_import.py). FIFA 07+ ya es escala moderna consistente y no se toca.
- **FC 24-26** (2023/24+): existe material scrapeado pero con esquemas
  distintos y pobres para el join (sin dob/club, p.ej.
  huggingface `jmacd867/SoFifa-Dataset-2024`). La extrapolación hacia
  adelante desde FIFA 23 cubre razonablemente 2-4 años; pendiente si se
  quiere precisión en las temporadas más recientes.
- **Resto de huecos de join**: homónimos ambiguos, jugadores de ligas
  que nunca estuvieron en el juego de EA y errores de fecha grandes en
  Wikidata (fuera del alcance de dob_cercano).
