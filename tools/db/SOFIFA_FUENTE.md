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

### Fuente 3: FC 24-26 (2023/24-2025/26), tres ficheros

Investigación del 2026-12-06. Criterio: dataset PÚBLICO YA SCRAPEADO (nada de
crawling propio), con player_id de EA verificado contra los pid ya presentes
en la fuente 1 (Messi 158023, Cristiano 20801, Mbappé 231747, Yamal 277643 —
el pid de EA continúa estable en FC 24+).

- **FC 24** — espejo HuggingFace `datasets/Belkin7/fifa24-player-values`,
  fichero `male_players.csv` (~96 MB). Es el volcado del dataset de Kaggle
  "EA Sports FC 24 Complete Player Dataset" de Stefano Leone (mismo autor y
  MISMO ESQUEMA que la fuente 1: `player_id, fifa_version, fifa_update, dob,
  overall, potential, pace..physic` y atributos detallados). Trae las
  versiones 15-24 con UN único update por versión: el 2, el de lanzamiento
  (FC 24: `update_as_of` 2023-09-22) — exactamente la filosofía de inicio de
  temporada del pipeline. Solo se cargan las filas de la versión 24
  (18.350 jugadores); las 15-23 ya las cubre la fuente 1.
  URL: `https://huggingface.co/datasets/Belkin7/fifa24-player-values/resolve/main/male_players.csv`
  Licencia: no explícita en el espejo; el dataset original de Kaggle del
  mismo autor se publicó como CC0. Descargado el 2026-12-06.
- **FC 25** — GitHub `inboxpraveen/FIFA-Player-Recomendation`, fichero
  `new-data/male_players.csv` (~5 MB, licencia MIT del repo): scrape ya hecho
  de los ratings OFICIALES de lanzamiento de EA Sports FC 25
  (`ea.com/games/ea-sports-fc/ratings`, septiembre 2024). 16.161 jugadores
  con las 6 categorías DIRECTAS (PAC/SHO/PAS/DRI/DEF/PHY), 29 atributos
  detallados, edad, club y posición. El player_id de EA va en la propia URL
  final de cada fila (verificado uno a uno). NO trae dob ni potential: el
  dob lo completa la fusión por pid con el resto de versiones (los
  debutantes de 2024/25 están en FC 26 con dob) y el potential lo estima
  `estimate()` con el pico de carrera, igual que con FIFA Index.
  URL: `https://raw.githubusercontent.com/inboxpraveen/FIFA-Player-Recomendation/main/new-data/male_players.csv`
  Descargado el 2026-12-06.
- **FC 26** — dataset de Kaggle `rovnez/fc-26-fifa-26-player-data`
  (CC BY 4.0), espejado en GitHub `ismailoksuz/EAFC26-DataHub` como
  `data/players.csv` (~11 MB): ESQUEMA SOFIFA EXACTO, snapshot de
  lanzamiento (fifa_version 26, update 4, 2025-09-19), 18.405 jugadores con
  dob/potential/categorías/detallados.
  URL: `https://raw.githubusercontent.com/ismailoksuz/EAFC26-DataHub/main/data/players.csv`
  Descargado el 2026-12-06.
- **Destino local**: `artifacts/fc24plus/` (gitignored). FC 24+ es escala
  moderna directa: NO se aplica remap (el remap está acotado a las
  versiones 5-6 en REMAP_ESCALA).

Descartadas con evidencia (2026-12-06):
- HuggingFace `jmacd867/SoFifa-Dataset-2024` (la nota vieja ya avisaba):
  verificado — columnas `Player, Position, League, Age, Overall Score...`
  SIN dob ni club (solo liga), y es un scrape de modo carrera vivo con
  modificadores tipo `74+1`, no ratings versionados de lanzamiento.
- Scan sofifa de SolideSpoke/sofifa-web-scraper para FC 25
  (`output/player-data-full-2025-june.csv`, conservado en
  `artifacts/fc24plus/` como evidencia pero NO se carga): pid+dob+potential
  correctos, pero es de FINAL de temporada (2025-06-03, incoherente con
  plantillas de inicio: Yamal sale 86 en vez de su 81 de lanzamiento) y,
  sobre todo, TODAS las columnas de atributos detallados están vacías
  (sofifa cambió el markup y el scraper viejo ya no los extraía — verificado
  en la línea cruda del CSV). Su hermano `player-data-full.csv` (scan
  2024-07-08) sí trae atributos pero es FC 24 final, redundante con el
  espejo Belkin7 (que además es de lanzamiento).
- Kaggle directo: exige autenticación incluso para datasets públicos
  (verificado 403 `datasets.get`); solo se usan espejos.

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
- Resultado fusionado (con la fuente 3): 78.288 jugadores, 324.447
  mediciones, cobertura continua FIFA 05 → FC 26 (2004/05 → 2025/26).

## Regeneración

```bash
mkdir -p artifacts/sofifa artifacts/fifaindex artifacts/fc24plus
curl -sL -o artifacts/sofifa/male_players_legacy.csv \
  "https://huggingface.co/datasets/jsulz/FIFA23/resolve/main/male_players%20(legacy).csv"
curl -sL -o artifacts/fifaindex/player_stats.csv \
  "https://raw.githubusercontent.com/lbenz730/fifa_model/master/player_stats.csv"
curl -sL -o artifacts/fc24plus/fc24_belkin.csv \
  "https://huggingface.co/datasets/Belkin7/fifa24-player-values/resolve/main/male_players.csv"
curl -sL -o artifacts/fc24plus/fc25_ea_launch.csv \
  "https://raw.githubusercontent.com/inboxpraveen/FIFA-Player-Recomendation/main/new-data/male_players.csv"
curl -sL -o artifacts/fc24plus/fc26_rovnez.csv \
  "https://raw.githubusercontent.com/ismailoksuz/EAFC26-DataHub/main/data/players.csv"
```

Después: `python tools/db/generate_attributes.py` (valida la curva y el
join con `python tools/db/sofifa_import.py`).

## Cobertura y extensiones pendientes

- **Directa**: 2004/05-2025/26 (FIFA 05-23 + FC 24-26, continua salvo la
  combinación exacta de huecos de join). Join medido en La Liga:
  96-98% con 79-91% de mediciones directas en 2006/07-2013/14.
- **FC 24-26** (2023/24-2025/26): cubierto desde 2026-12-06 con la fuente 3
  (ver arriba) — adiós a la deriva al alza de la extrapolación hacia
  adelante (Mbappé 93/Courtois 90 eterno en los packs viejos). Límites
  conocidos: FC 25 no trae potential (estimado por pico de carrera) ni dob
  en la propia fuente (lo completa la fusión por pid; residuo mínimo en
  jugadores que solo existen en FC 25 y en ninguna otra versión).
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
- **FC 27+** (2026/27 en adelante): sin cobertura — extrapolación hacia
  adelante desde FC 26 (a lo sumo 1-2 temporadas de momento). Cuando
  aparezca un dataset público de FC 27 en esquema sofifa se integra igual
  que la fuente 3.
- **Resto de huecos de join**: homónimos ambiguos, jugadores de ligas
  que nunca estuvieron en el juego de EA y errores de fecha grandes en
  Wikidata (fuera del alcance de dob_cercano).
