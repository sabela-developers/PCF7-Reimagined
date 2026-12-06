# Base de datos histórica (1984/85 → presente)

## Objetivo

El juego debe poder arrancar una temporada histórica, no solo la 1999/2000
hardcodeada. Fuente de especificación: el pack aportado en
`Descargas/extractor/PCFutbol_DB_Pack/`, incorporado a `tools/db/`.

La versión canónica del constructor es **`pcfutbol_retro_db_builder_v6.py`**
(v4/v5 quedan como historia). Modelo clave: **instantáneas por
temporada-competición**, nunca una lista global de jugadores/equipos.

## Piezas y ubicación

```
tools/db/
  pcfutbol_retro_db_builder_v6.py   # ETL canónico (Wikidata + TheSportsDB + Wikipedia)
  pcfutbol_retro_db_builder_v5.py   # versión previa (referencia)
  pcfutbol_retro_db_builder_v4.py   # versión previa (referencia)
  test_pcfutbol_retro_db_builder_v5.py   # 4 tests
  test_pcfutbol_retro_db_builder_v6.py   # 3 tests
  catalog_seasons.py                # genera temporadas_manifest.json (QIDs validados)
  temporadas_manifest.json          # manifiesto generado (84 temporadas)
  catalog_report.json               # informe de validación del catálogo
  nombres_ficticios_overrides.json  # aliases manuales de nombres
  LEEME_PACK.txt / LEEME_*_V5.md / LEEME_*_V6.md
```

## Modelo de datos del builder v6

- `competitions_seasons(id, country, league_name, season_label, points_for_win, currency, summary)`
- `clubs_seasons(id, competition_season_id, wikidata_qid, name, badge_url, jersey_url, stadium, capacity, president, manager, prestige, budget_millions)`
- `players_seasons(id, club_season_id, wikidata_qid, dorsal, dorsal_is_estimate, retirement_year_is_estimate, name, fictional_name, …, birth_date, age_in_season, retirement_year, nationality, position_pcf, positions_json, injury_resistance_1_10, photo_url, media_pcf, potencial_max, career_phase, prime_start_age, prime_end_age, clause_millions, params_json, desc_es…desc_zh)`

Claves de diseño a respetar en el runtime:

1. **Dato desconocido ≠ estimación.** `age`, `capacity`, `stadium`, `president`,
   `manager` quedan `null` si no hay dato. Las estimaciones (media, potencial,
   dorsal, presupuesto, prestigio, retirada) van siempre marcadas con flag.
2. **Nombres**: se conserva `name`/`original_name`; `fictional_name` es un alias
   en revisión (`needs_review`). Un alias parecido NO es anonimización legal.
3. **Atributos PC Fútbol**: `VE, RE, AG, CA, FE, PA, EN, PO` + `TI, CB, TA, SL, CO`,
   resistencia 1-10, curva de prime, potencial y fase de carrera.
4. **Identidad estable**: `wikidata_qid` permite seguir jugador/club entre
   temporadas. Los nombres son contenido, no claves.
5. **Inglés pendiente**: el builder genera `es/fr/it/de/pl/ru/ja/zh`; el juego
   tiene 9 idiomas, así que falta `en` (o fallback editorial).

## Hallazgos importantes al validar el pack

1. **El QID de ejemplo del manifiesto es incorrecto.** El pack usa
   `Q726213` para la Serie A 1984/85, pero `Q726213` es el baloncestista
   "Koko Archibong". Los correctos son:
   - Serie A 1984/85 → `Q748529`
   - La Liga 1984/85 → `Q720573`
2. **La Liga no usa cadenas `P155/P156`**; sus temporadas se descubren por
   `P3450` (temporada de la competición). Por eso el catálogo se construye
   desde la categoría inglesa de Wikipedia + `wbgetentities`, no por SPARQL.
3. **Cobertura desigual de `P1923`** (equipos participantes) en Wikidata:
   - Serie A 2004/05 (`Q518566`): 0 clubes.
   - Serie A 2023/24 → 2026/27: 0 clubes.
   - La Liga 2009/10: 19 clubes (deberían ser 20).
   El builder aborta (`RuntimeError`) si una temporada devuelve 0 clubes, así
   que esas temporadas no se pueden extraer con la consulta actual.

## Estado de la infraestructura externa (2026-12-05)

- **WDQS (`query.wikidata.org`) está en corte activo** con rate-limit agresivo
  (429, "active wdqs outage"). El builder depende de SPARQL para clubes y
  plantillas, así que **la extracción completa no puede ejecutarse ahora**.
- La API de Wikidata/Wikipedia también aplica 429 bajo carga.

## Catálogo generado

`catalog_seasons.py` produce `temporadas_manifest.json` con **287 temporadas**
en 7 competiciones, 1985/86 → 2026/27, sin huecos y con QID validado por
`P3450` + `P580`:

| Competición | Temporadas | Observaciones |
|---|---|---|
| Primera División (ES) | 42 | 2009/10 tiene 19 clubes (deberían ser 20) |
| Serie A (IT) | 42 | 2004/05 y 2023/24→2026/27 sin `P1923` |
| Premier League (EN) | 35 | empieza en 1992/93 (antes era First Division) |
| Bundesliga (DE) | 42 | cobertura completa |
| Ligue 1 (FR) | 42 | cobertura completa |
| Primeira Liga (PT) | 42 | la mayoría sin `P1923` (0 clubes) |
| Eredivisie (NL) | 42 | la mayoría sin `P1923` (0 clubes) |

Los `clubs=0` son huecos de Wikidata que el builder no puede rellenar solo;
ver la tarea de fuentes complementarias.

## Clubes extraídos (sin WDQS)

`tools/db/extract_clubs.py` lee `P1923` vía la API de entidades (no SPARQL) y
genera `tools/db/clubs.json`: **204/287 temporadas con su lista de clubes** y
**327 clubes únicos** (nombre, estadio, presidente y entrenador). Las otras 83
temporadas quedan vacías en Wikidata (sobre todo Primeira Liga y Eredivisie).

Caveat: el estadio/presidente/entrenador que devuelve la API de entidades es el
valor **actual** del club, no el histórico de la temporada. El listado de clubes
sí es correcto; los cargos históricos los aporta mejor la consulta SPARQL del
builder v6 (cuando WDQS esté operativo) o una fuente complementaria.

Las 83 temporadas vacías se rellenan desde la tabla de clasificación del
artículo inglés de Wikipedia con `tools/db/fill_clubs_wikipedia.py` →
`clubs_wikipedia.json` (83 temporadas, 1.456 clubes). El extractor prioriza la
PRIMERA tabla `{{#invoke:sports table}}` (evita confundir playoffs/segunda
división), soporta `{{fb cl team}}`, mapas de localización y tablas
transcluidas (`{{2021–22 Primeira Liga table}}`).

Con ello ya hay **lista de clubes para las 287 temporadas** (204 desde Wikidata
+ 83 desde Wikipedia).

`tools/db/link_clubs.py` unifica ambas fuentes en `clubs_unified.json`:
**287 temporadas, 5.381 clubes, 4.398 con QID** (82%). Los ~983 restantes
(nombres de Wikipedia aún sin QID) quedan para una pasada de `wbsearchentities`
(`LINK_SEARCH=1 python link_clubs.py`) cuando el rate-limit de Wikidata lo
permita. La búsqueda está diferida, no bloquea el resto del pipeline.

## Plantillas de jugadores (2000/01 → presente)

Fuente complementaria: **OpenFootballBase** (MIT), release `data-1.38.1` descargada
en `artifacts/openfootballbase/` (Parquet). Importador:
`tools/db/import_openfootballbase.py` (requiere `pip install duckdb`).

Resultado: `tools/db/squads_openfootballbase.json`
- **187 temporadas** (7 ligas × ~27 temporadas, 2000/01 → 2026/27),
- **3.177 clubes**, **96.628 jugadores**,
- cada jugador con `name`, `qid` (Wikidata), `shirt`, `position` (POR/DEF/MED/DEL),
  `nationality` y `birth_date`.

Caveats de OpenFootballBase:
- La plantilla es una **instantánea** de la página de Wikipedia, no el listado
  completo de la temporada (fichajes a mitad de curso pueden faltar).
- `position` es grueso (GK/DF/MF/FW); no trae atributos PC Fútbol
  (VE/RE/AG/CA/FE/PA/EN/PO) ni edad calculada — eso se añade en un paso posterior
  con la heurística del builder v6 o una calibración propia.
- Liga por liga: Bundesliga, Premier League, Primera, Ligue 1, Eredivisie y
  Primeira Liga tienen 27 temporadas; Serie A, 25.

## Atributos PC Fútbol (2000/01+)

`tools/db/generate_attributes.py` reutiliza la heurística del builder v6
(`compute_pcf_attributes`) y genera, para los 96.628 jugadores de
OpenFootballBase, `players_attributes.json`: media, potencial, fase de carrera,
resistencia a lesiones, cláusula y parámetros `VE/RE/AG/CA/FE/PA/EN/PO` +
`TI/CB/TA/SL/CO`, además de moral/forma iniciales.

Nota: al no traer OpenFootballBase estadísticas por jugador, la media sale
plana (~70-75) modulada solo por edad, demarcación y calibración de leyendas.
Es la valoración provisional que el builder marca como `attributes_are_estimates`;
diferenciar estrellas requiere una calibración posterior (fuerza del club,
estadísticas históricas o medias de referencia).

### Tramo 1985/86 → 1999/2000 (bloqueado por WDQS)

OpenFootballBase no cubre este tramo. La vía estructurada es la consulta SPARQL
de `pcfutbol_retro_db_builder_v6.py` (`P54` con `P580/P582`), pero **WDQS está
en corte activo** (429). Las páginas de temporada en Wikipedia (EN/ES) de esos
años no traen plantillas completas (solo equipos/estadios), así que no hay
relleno sencillo sin WDQS.

Manifiesto listo: `tools/db/temporadas_manifest_pre2000.json` (98 temporadas).
En cuanto WDQS vuelva, la extracción del tramo antiguo es un solo comando:

```bash
python tools/db/pcfutbol_retro_db_builder_v6.py \
  --manifest tools/db/temporadas_manifest_pre2000.json
```

Ejecución:

```bash
cd tools/db
python catalog_seasons.py
python -m unittest -v test_pcfutbol_retro_db_builder_v6.py
python pcfutbol_retro_db_builder_v6.py --manifest temporadas_manifest.json
```

## Bloqueantes antes de lanzar el batch

1. **WDQS debe volver a estar operativo** (o hay que portar la consulta de
   clubes a `EntityData` y buscar una fuente alternativa para las plantillas).
2. **Resolver `P1923` ausente/incompleto**: decidir fuente complementaria para
   equipos y plantillas (p. ej. openfootball, football-data.org, RDF de Wikipedia,
   o revisión manual por temporada) o marcar temporadas como incompletas.
3. **Decidir alcance** de competiciones (España + Italia ya catalogadas; falta
   decidir si se añaden Inglaterra, Alemania, Francia, Portugal, 2ª división,
   copas europeas…).

## Integración con el runtime (pendiente)

El motor TypeScript (`src/core/manager/`) sigue hardcodeado a 1999/2000 en
`data.ts`. La ruta correcta es:

1. Definir un tipo `SeasonPack` en TS que refleje el esquema v6.
2. Importar el JSON/SQLite de una temporada validada.
3. Que `createLeagueEngine` construya `teams`/`squad` desde el pack y no desde
   literales.
4. Selector de temporada en el launcher/Manager (arranque 1984/85 → presente).
5. Motor de evolución determinista que use las instantáneas históricas.