# Reglas del proyecto

- Español en docs y conversación.
- **Vertical slice mandatorio**: nunca construir pantallas en breadth-first.
  Cada feature termina en algo jugable. Ver ROADMAP.
- No es un clon del PCF: fidelidad de espíritu, no de detalle. Prohibido
  medir diffs contra el original como criterio de aceptación.
- El usuario trabaja en Windows; desarrollo desacoplado con WMI cuando haya
  procesos largos (patrón conocido del proyecto PCF5).

## Arquitectura (desde 2026-12-06)

**El motor de referencia del usuario ES el frontend** (`public/js`, `public/css`,
`public/img`): vanilla JS sin dependencias, con su propio i18n de 9 idiomas
(`js/i18n.js`). NO se reimplementan sus pantallas en TS — esa vía divergió y se
abandonó (la capa TS de escenas se borró). Los cambios visuales se hacen en el
propio motor, copiando el estilo del `pcf7-remake` original en Descargas.

**La base de datos es nuestra** (pipeline ETL offline en `tools/db/`):
- `public/data/world.json` — registro de ligas jugables (export_game.py).
- `public/data/seasons/*.json` — SeasonPacks con plantillas reales y la cantera
  de cada club (`youth`: debutantes reales pre-debut, mundo vivo).
- Ambos regenerables; están en .gitignore (pesan ~110 MB).

**El puente es `public/js/packboot.js`**:
1. Fase síncrona (antes de que league.js capture PCF.DATA): inyecta el payload
   de arranque de localStorage['pcf7-boot'] (equipos, plantilla, mercado,
   economía). Es la única vía síncrona posible: league.js captura D.teams /
   D.userTeam / TEAM / SCHEDULE al EVALUARSE, no al init().
2. Al pulsar SEGUIR en teamsel: world.js (parcheado) delega en
   packboot.prepare(), que descarga el SeasonPack, deriva el payload, lo guarda
   y recarga — el patrón nativo del motor.
3. El registro (world.json) se carga asíncrono solo cuando teamsel se muestra.
4. Sin payload válido arranca el data.js por defecto (Liga 1999/2000 inventada).

**Parches al motor** (mínimos, en nuestro fork bajo public/js):
- world.js: datos de muestra y auto-apply desactivados con PCF_EXTERNAL_DATA;
  current() consulta packboot.booted(); start() delega en packboot.prepare().
- teamsel.js: show() espera a packboot.loadWorld() antes de construir.
- Al portar futuras mejoras del usuario desde Descargas, reaplicar estos
  parches (diff corto, buscar PCF_EXTERNAL_DATA / packboot).

## Verificación

- `npm test` — contrato de datos de los SeasonPacks (tests/seasonPack.test.ts),
  incluida la cantera (estructura, edades 14-23, debut T+1..T+3, sin solapes
  con las plantillas de primera).
- `npm run build` — build de producción (los warnings de "can't be bundled
  without type=module" son esperados: los scripts clásicos se sirven tal cual).
- `npm run dev` — servidor Vite. OJO: suele haber vite zombis en puertos
  5187-5194 de sesiones viejas con caché de public/ obsoleto (síntoma: 404 en
  ficheros nuevos de public/). Matar los node vite de este proyecto que no sean
  el actual y usar el puerto correcto que imprima Vite.
- `node tools/visual/smoke-engine.mjs <url> <paso>` — humo del flujo
  (launcher/setup/teamsel/equipo/desk) con playwright-core + Edge/Chrome.
- `node tools/visual/verify-marco.mjs [url] [paso]` — marco del escenario:
  capturas launcher/teamsel/desk a 1920×1080 y 1440×900 en artifacts/visual/.
- `node tools/visual/smoke-retro.mjs` — e2e: La Liga 2000/01 real + simulación.
- `node tools/visual/smoke-sofifa.mjs` — e2e: La Liga 2018/19 con medias
  reales FIFA en plantilla y mercado (evidencia del ladrillo SoFIFA).
- `node tools/visual/smoke-filial.mjs` — e2e del filial: cantera en el arranque,
  ventana FILIAL, subir una perla, partido con ella en el once y persistencia.
  OJO: el selector de temporada de teamsel es un panel plegable: hay que pulsar
  [data-ts="ypanel"] antes de elegir año en cualquier harness.

## Marco del escenario (2026-12-06)

El escenario es fijo 1440×900 con escala uniforme (la panorámica fluida se
revirtió: al usuario le deformaba la composición). El hueco lateral lo rellena
el estadio (img/estadio-inicio.webp, foto única en todo) integrado SIN corte
duro: penumbra en capas en .stage/.lp (box-shadow escalonado), veladura radial
centrada en .backdrop y .launcher, y pluma interior de 96 px en .stage__beams
y .lp::after (bajo el contenido). En fluido las plumas se desactivan. NO
volver a ensanchar --stage-w ni recomponer layouts al ancho de ventana.

## Datos: estado y límites conocidos

- Ligas jugables: 1065 (66 países, 27 temporadas 2000/01 → 2026/27). Criterio:
  ≥8 clubes con plantilla; si son impares se descarta el más débil (el
  round-robin necesita pares). Regenerar: `python tools/db/export_game.py`
  (inyecta también la cantera en los packs antes de rehacer world.json).
- Cantera (mundo vivo, ladrillos 1-2): `youth_intake.py` proyecta debutantes
  reales 1-3 años antes de su debut senior; el debut es la primera etapa
  NO-filial de la carrera (Castilla/Barça B/Jong Ajax cuentan como cantera de
  la matriz) con edad ≤22. `export_youth.py` los vuelca en los packs (máx. 12
  por club, sin solapes con plantillas). Límite estructural: las temporadas
  cercanas al presente tienen filial escaso o vacío porque los debuts futuros
  aún no existen en los datos (2026/27 apenas tiene cantera visible; no es un
  bug). El techo del juvenil usa el potential real FIFA cuando hay join
  (`potential_source: 'sofifa'`, ~31k juveniles); el resto sigue con el ratio
  de apps heurístico, que infla jugadores mediocres — calibración pendiente.
- Medias REALES FIFA/FC vía SoFIFA (ladrillo 2026-12-06): fuente y descarga
  exacta en `tools/db/SOFIFA_FUENTE.md` (espejo HuggingFace del dataset de
  Kaggle, FIFA 15-23, una descarga a `artifacts/sofifa/`, gitignored).
  `sofifa_import.py` indexa mediciones y deriva la curva de carrera empírica
  por deltas intra-jugador (declive post-29 corregido a -1/año: el empírico
  crudo tiene sesgo de supervivencia). Join por dob+solape de tokens con
  cascada a nombre exacto/subconjunto/apodo; informe en
  `tools/db/sofifa_link_report.json`. Cobertura: directa 2014/15-2022/23
  (~74% de jugadores), extrapolada al resto por la curva; sin cobertura
  (retirados antes de 2014: Zidane, Raúl...) cae la heurística v6 marcada
  `attributes_source: 'heuristica'` (vs 'sofifa'/'sofifa_curva').
  Pendiente: FIFA 07-14 (2006/07-2013/14) y FC 24+ — ver SOFIFA_FUENTE.md.
- Cadena de regeneración completa: `python tools/db/youth_intake.py` (solo si
  cambia el modelo de cantera) → `generate_attributes.py` → `export_all.py`
  → `export_game.py` (ver tools/db/regen_calib.cmd).
- Colores de clubes: curación manual en tools/db/club_colors.py (ampliar allí)
  + hash determinista para el resto.
- Estadios/entrenadores: no tenemos datos históricos — campos vacíos de momento.
- Copa/UEFA usan los rivales genéricos del motor (data.js) — mejora pendiente.
- Tramo 1985/86-1999/2000: a la espera de WDQS (429 en su momento); la
  extracción está preparada (tools/db/temporadas_manifest_pre2000.json).
- i18n: el motor lleva su propio sistema completo; los textos generados desde
  datos (notas de fichajes) se dejan vacíos hasta tener plantillas localizadas.
