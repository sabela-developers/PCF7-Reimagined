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
- Ambos regenerables; están en .gitignore (pesan ~210 MB con cantera y hechos).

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

## Nombres propios (2026-12-13)

- Los SeasonPacks y la interfaz muestran los nombres oficiales completos de
  jugadores, empleados y clubes. No reintroducir pseudónimos ni reformatear
  `displayName`; `shortName` queda para claves internas compactas.
- `PCF.packboot.alias` conserva el nombre histórico por compatibilidad, pero
  ya no genera alias. `restoreLegacyClubNames` normaliza los alias conocidos
  que quedaron horneados en payloads antiguos; entradas no incluidas en su
  mapa necesitan resolverse con el SeasonPack de origen.
- Las notas históricas posteriores que describen clubes “aliaseados” reflejan
  el comportamiento antiguo y no son una especificación vigente.

## Medios: fotos de jugadores en la Base de datos (2026-12-07, pipeline reparado 2026-12-10, COSECHA TERMINADA 2026-12-10)

**La cosecha inicial está TERMINADA y verificada**: los 4 shards llegaron a
«FIN: sin trabajo aprovechable». Cobertura final medida con
`python tools/db/medir_cobertura_media.py` (mide publicados vs techo Commons
por pack y global): 26233 fotos publicadas, **99.8% del techo de Commons
aprovechado** en jugadores (26205/26270 en packs; 49.0% del total de
jugadores) y 99.6% en escudos (471/473; el resto es Fair use, inalcanzable).
Por pack: La Liga 2000/01 49.6% de jugadores con foto, 2010/11 81.6%,
2024/25 66.7%, PL 2026/27 92.3%. Solo hace falta recosechar si entran
jugadores nuevos en los packs (mismo lanzador; el skip hace barato el
reescaneo) y republicar después.

OJO al arreglo de terminación del multipasada (2026-12-10 tarde): un fallo
permanente que no era 404/403 (200 diminuto, imagen indecodificable por PIL,
thumbor 500 de un original roto) se clasificaba "err" y se reintentaba
INFINITO — shard0 llegó a 500+ pasadas estériles y escudos a 1666. Ahora esos
casos son "perma" directos y hay red de seguridad: un ítem que acumula 8
pasadas erróneas pasa a perma en memoria (un relance futuro lo reintentaría;
no se pierde nada). Verificado en producción: cada shard cerró en 8 pasadas.

La cosecha deja los webp en artifacts/media/jugadores/<qid>.webp; el juego NO
los ve hasta publicarlos: `python tools/db/export_player_photos.py` copia lo
nuevo a public/media/jugadores y regenera indice.json (lista de qids). Es
incremental e idempotente — hay que rerunnablearlo tras cada tanda de cosecha.
El frontend (database.js) carga el indice una vez y monta la foto sobre el
avatar SVG con retirada onerror; sin indice queda el arte vectorial.

Pipeline completo (2026-12-10, sesión de la línea de datos):
- `cmd /c tools/db/lanza_cosecha.cmd` — relanzador desacoplado: 4 shards de
  jugadores + 1 proceso de escudos + el vigilante de republicación. Reanudable
  (skip por fichero existente), se puede ejecutar tras cortes. OJO: comprobar
  antes que no haya shards vivos (duplicar cosecha = estrangulamiento).
- harvest_media.py multipasada: la petición va directa a thumb.wikimedia.org
  derivada localmente por md5 del nombre (url_cdn — cero saltos de wiki; el
  wiki y upload.wm.o son los hosts que penalizan con 429/Retry-After 600).
  UN intento por ítem y pasada, sin dormir penalizaciones; los err se
  reintentan en la pasada siguiente del mismo proceso y los 404/403 quedan
  en memoria "perma" sin repedir. El proceso termina solo cuando una pasada
  no baja nada ni deja err. throttle() 2.5s/proceso — OJO: fue código muerto
  hasta 2026-12-10 (nunca se llamaba) y por eso el ritmo real se disparó.
- `tools/db/republica_media.py` — vigilante en marcha junto a la cosecha:
  republica a public/media cada 30 min (jugadores y escudos).
- escudos: mismo pipeline con `export_escudos.py`; frontend graphics.js
  monta el webp como `<image>` dentro del SVG del crest (procedural si falta).
  Límite duro: los escudos "Fair use" (Real Madrid, Atlético, Sevilla,
  Valencia…) NO están en Commons — nunca tendrán escudo real; el negativo
  del harness los usa de control permanente. Techo medido 2026-12-10: ~50%
  de jugadores 2000/01 y ~59% de 2026/27 tienen photo_url en Commons.
  Verificación visual posterior: 2140 QIDs publicados, todos con WebP válido;
  en La Liga 2000/01 solo 1/20 clubes tiene asset Commons (Celta de Vigo).
  Un escudo procedural en otro club no es un fallo de carga: el asset no
  existe en esta fuente.

## Relevo entre sesiones (regla permanente)

Al cerrar cada sesión de trabajo grande hay que actualizar el documento de
relevo (docs/PENDIENTE-PANTALLAS.md o el que corresponda a la línea abierta)
con: qué quedó commiteado y verificado, qué quedó a medias (estado exacto) y
qué toca a continuación en orden. Al abrir una sesión nueva, lo primero es
leer ese documento y los últimos commits antes de proponer trabajo. El
usuario arranca las sesiones con "adelante" — eso significa: continuar el
relevo.

## Trabajo pendiente (2026-12-09)

La composición interior de las pantallas Clasificación/Resultados, sus
cabeceras, el botón Volver y la feature grande de TÁCTICA están especificados
en  — leerlo antes de tocar el manager.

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
- `node tools/visual/smoke-2010.mjs` — e2e: La Liga 2010/11 con medias
  reales FIFA 07-14 (evidencia del ladrillo FIFA Index: Messi ~90,
  Xavi/Iniesta ~87, Cristiano ~89).
- `node tools/visual/smoke-2024.mjs` — e2e: La Liga 2024/25 con medias
  reales FC 24+ directas (evidencia del ladrillo FC 24+: Mbappé 91,
  Bellingham/Vinícius 90, Yamal 81 en el pack; nadie >92). OJO: Yamal con
  81 NO sale en el mercado en juego (tope 12 mejores/4 por posición); su
  sanidad se verifica en el pack servido. ACTUALIZADO 2026-12-12 noche II
  (slice I.9, pot MEDIDO v25 de los scans solidespoke — suple a la
  evidencia vecina de I.8): verifica además los potenciales de cantera en
  los packs servidos ESP-LL-2021-22 e ITA-SA-2021-22 — Jon Martín ~82
  (Real Sociedad), Gonzalo García ~82 (Real Madrid), Comuzzo ~84
  (Fiorentina), Yarek de evidencia — más el control de ningún juvenil
  heurístico >80; las aserciones de juveniles son ahora de pot medido v25
  (Yamal 95/Endrick 91/Güler 88) y Vitor Roque ~88 en el Betis (la ancla
  del hueco estructural: solo existía en v25 sin pot ni dob, rescate del
  scan de julio); el control Lewandowski es DOBLE contrato: ni evidencia
  vecina ni pot esclavizado del scan (pot=ovr de fin de ciclo) — debe
  salir pot == media.
- `node tools/visual/smoke-ficha.mjs` — e2e del spec de perfiles: ficha de
  jugador con descripción por hechos (Raúl/Figo 2000/01), edad correcta de la
  temporada, sin spoilers (años ≤ inicio), cambio de idioma en caliente.
- `node tools/visual/smoke-filial.mjs` — e2e del filial: cantera en el arranque,
  ventana FILIAL, subir una perla, partido con ella en el once y persistencia.
  OJO: el selector de temporada de teamsel es un panel plegable: hay que pulsar
  [data-ts="ypanel"] antes de elegir año en cualquier harness.
- `node tools/visual/smoke-club.mjs` — e2e de la ficha de EQUIPO: historia del
  club por hechos en la Base de datos (Madrid 1902/27 ligas 2000/01, Barça
  1899), palmarés real filtrado al pasado, época dorada, cambio de idioma.
  OJO: la base de datos arranca en la última temporada; el harness navega a
  2000/2001 pulsando [data-db="yprev"] en bucle (no hay salto directo).
- `node tools/visual/smoke-posiciones.mjs` — e2e del ORDEN de clubes por
  posición de la temporada anterior (ladrillo positions 2026-12-06): La Liga
  2000/01 arranca con el Deportivo (insignia 1), secuencia 1..17 y los 3
  ascendidos al final sin insignia. OJO: la rejilla actual son filas
  `.db-reg` con `.db-reg__pos` (la sesión de frontend rediseñó la vista;
  los ascendidos muestran '·' en vez de número).
  ACTUALIZADO 2026-12-07: la selección de clubes usa el worldmap compartido
  (public/js/worldmap.js, portado del motor v6 de Descargas); la rejilla son
  botones .ts-club con la insignia en .ts-club__pos (los ascendidos sin
  insignia). El mapa es un componente vivo montado en .dbm__canvas con
  lentes .ts-reg; el clic en país iluminado va por onPick -> act(country).
- `node tools/visual/smoke-copa.mjs` — e2e de COPAS REALES (verificado
  2026-12-06): la bolsa de copa son los 16 clubes reales de Segunda 2000/01
  (Atlético Madrid incluido) y la de UEFA los mejores reales de otras
  ligas europeas del registro; juega ~18 eventos hasta la primera
  eliminatoria de cada competición y valida tier/pool/sede. OJO: el
  titular del partido vive fuera del contenedor principal (document.body).
- `node tools/visual/smoke-entrenador.mjs` — e2e de ENTRENADORES REALES en
  la Base de datos: cuadro de entrenador en Plantilla (Del Bosque/Serra
  Ferrer/Cúper en 2000/01) y ficha sin texto de ejemplo. OJO: la cabecera
  de la ficha pinta el nombre en mayúsculas (comparar insensible a caso);
  los clubes muestran el nombre oficial.
- `node tools/visual/smoke-mediaflag.mjs` — e2e de las FOTOS REALES DE
  ESTADIO (factory F-24, contrato vigente desde 2026-12-28: respuesta 5
  del usuario = activadas): flag enlazado y ON por defecto, resolver por
  club_qid, foto real en la ficha de club de la DB (Málaga → La Rosaleda)
  y en el modal Estadio del manager (`.stadium-hero__foto` vía
  mountStadiumPhoto), control negativo honesto (Deportivo sin asset →
  arte procedural intacto) y regla dura del apagado
  (`pcf7-media-real`='0' → resolver null y SVG en pie). OJO: el club del
  fixture (Málaga Q8857) tiene foto; La Liga 2000/01 tiene asset en
  17/20 clubes por qid (sin foto: Deportivo, Mallorca, Villarreal —
  hueco de Commons, no fallo).
- `node tools/visual/smoke-pf2.mjs` — e2e de POSICIONES ALTERNATIVAS pf2 y
  HONESTIDAD de pf (ladrillos 2026-12-06/07): auditoría en vivo del slot
  2000/2001 (array ≤3 — el máximo real de FC26 —, vocabulario fino,
  disjunto de pf, pf2 nunca sin primaria, y la cuota de jugadores SIN pf
  por falta de evidencia), ficha con TODAS las demarcaciones separadas por
  ' / ' (Manuel Pablo: LATERAL DERECHO / CARRILERO DERECHO / PIVOTE
  DEFENSIVO), control negativo de posición única sin separador y control
  de honestidad visual: un jugador sin pf muestra la gruesa en texto plano
  (0 chips .dbpos en el figcaption). OJO: la auditoría solo vale con el
  slot de temporada (la raíz del jugador mezcla temporadas perezosas); la
  entrada a clubes/jugadores es por id directo (data-db="club:<qid>" /
  "player:<id>") y hay que pasar por el botón «Plantilla» de la ficha del
  club antes de pulsar un jugador.
- `node tools/visual/smoke-tactica-real.mjs` — e2e de la FIRMA CAUSAL de
  la táctica en el partido real (ladrillo c1 2026-12-11; trasplante 3c
  paso 4, tarde XIV: un solo modelo vivo): control negativo neutro sin
  teatro, verificación permanente de la MIGRACIÓN forzosa (cirugía de
  save legado exótico con advanced movido en todos los canales y sin
  pro, save+load real: pro válido construido, campos legados borrados,
  pressure raíz intacto, informe no neutro del signo correcto), dibujo
  extremo por cirugía DIRECTA sobre tactics.pro, semilla save/load con
  barrido amplio (1500), gol de excedente + intervención defensiva por
  la vía UI, actor correcto, marcador/Pichichi coherentes, línea factual
  al 90', persistencia tras «manager → Cargar liga» y save sin metadatos
  transitorios (`attackExtra`/`defenseStops`). ACTUALIZADO 2026-12-11
  noche (COHESIÓN REAL, docs/TACTICA-COHESION.md): la erosión por
  ejecución narra rupturas — «{p} arranca la jugada pautada pero nadie le
  acompaña: el equipo no se entiende.» — verificadas end-to-end en sección
  propia al final del harness (barrido de 1500 semillas sobre el segundo
  prepartido, frecuencia honesta ~3% en el dibujo de estrés, actor con
  flecha de ataque dibujada siempre, tipo 'tactic' SIN campo tactical —
  fuera del cómputo de firmas—, presencia en DOM y línea factual con
  «ejecución NN%»). ACTUALIZADO 2026-12-11 noche IV (COHESIÓN
  GEOMÉTRICA, docs/TACTICA-COHESION.md §6-§7): la sección final verifica
  también el desacople presión máxima + bloque hundido sin una sola flecha —
  cohesión 70, ejecución 80%, barrido de 2500 semillas, ruptura rara y
  firmada siempre por un jugador con presión pautada, presencia en DOM y
  línea factual exacta. OJO: el partido táctico
  es aleatorio por diseño — no buscar una firma en una única pasada sin
  semilla; el harness siembra `Math.random` justo en el clic de
  «Resultado rápido». OJO modelo rico: una flecha por jugador — la firma
  defensiva es rareza estadística honesta contra rivales flojos y el
  dibujo de estrés es coherente (desmarque de puntas + repliegue total),
  no la suma imposible del viejo c1.
- `node tools/visual/mide-tactica-real.mjs [url] [N]` — MEDICIÓN Monte
  Carlo del efecto real de la táctica (ladrillo c2 2026-12-11
  tarde VIII, brazos migrados a tactics.pro en el trasplante 3c slice 2;
  NO es un smoke, es el instrumento de medida de la línea):
  mismo prepartido Málaga-Zaragoza J1 por cirugía save/load, cinco
  brazos (control/moderado/extremo/muro/desacople geométrico), N=4000 por
  defecto con las mismas series de semillas, tabla con errores estándar,
  validación ratio≈atkMul y fallo solo por incoherencia (el efecto pequeño es el
  dato buscado, nunca un fallo). OJO: las cifras absolutas oscilan un
  poco entre ejecuciones porque el arranque sortea forma/moral de la
  plantilla — las comparaciones internas de cada pasada comparten el
  mismo estado base y son las que valen. Resultados y decisión c3 en
  docs/TACTICA-PARIDAD.md §7; paridad de la vía pro medida en
  docs/TACTICA-TRASPLANTE-3C.md §7.3 (moderado/extremo reproducen c3 al
  decimal; el muro del modelo rico es coherente y desgasta mucho menos
  que el viejo incoherente — mejor modelo, no amplificación).
  ACTUALIZADO 2026-12-11 noche (COHESIÓN REAL): los multiplicadores de
  los brazos con flechas ya NO reproducen c3 — llevan la erosión por
  ejecución medida en docs/TACTICA-COHESION.md §4 (moderado 1.0612,
  extremo 1.0941/1.0048, muro 0.9418/0.9125; control clavado bit a bit
  en 1.0000). La aserción vieja «extremo concedeMul < 1» se actualizó a
  la invariante nueva: el extremo encaja MÁS que el neutro porque la
  ejecución erosiona su beneficio defensivo — si vuelve a cruzar a < 1
  es regresión del canal. ACTUALIZADO 2026-12-11 noche IV (COHESIÓN
  GEOMÉTRICA): quinto brazo permanente `desacople` (presión máxima +
  bloque hundido) con cohesión 70, pressBlock 1, penalización 30,
  concedeMul ≈0.9387; los cuatro brazos históricos deben tener
  pressBlock/geomPenalty exactamente cero. El efecto medido N=4000 queda
  en docs/TACTICA-COHESION.md §7.4; el brazo queda fuera de la exigencia
  binaria de significancia porque su efecto esperado es pequeño por
  construcción y se documenta con error estándar.
  ACTUALIZADO 2026-12-15 (T7, docs/TACTICA-OBSERVABILIDAD.md): el
  instrumento mide en DOS escenarios — el banco histórico de favorito y
  el desplazamiento de liga al rival más fuerte del pack (sondeo
  determinista de EVENTOS; hoy J33 Real Madrid 79 vs Málaga 64) — y
  suma seis brazos de instrucción aislada (repliegue, marcaje con
  objetivo, duty-ataque/duty-atras, apoyo-espalda, equipo-directa)
  más la auditoría determinista de canales (el objetivo del marcaje no
  se consume — invariante bit a bit —, la trampa condicional, los
  roles forzados). OJO: el pack actual empareja la J1 con el Racing de
  Santander, no con el Zaragoza que dice la documentación vieja — el
  instrumento imprime el rival real en cabecera. Los chequeos de signo
  solo se exigen en el escenario A; la razón≈atkMul en los dos. La
  pasada completa (14 brazos × 2 escenarios × N=4000) cuesta ~2 min.
- `node tools/visual/smoke-tactica-general.mjs` — confirma que Tácticas abre
  directamente la pizarra avanzada PCFPRO, sin selector General/Avanzadas,
  con el once real y sin scroll global.
- `node tools/visual/smoke-tacpro.mjs` — e2e completo de la pizarra:
  edición, simulación, tema, transiciones, scroll local y persistencia.
  Alineación y Tiradores siguen siendo pantallas separadas del manager.
- `node tools/visual/smoke-position-training.mjs [url]` — entrenamiento
  posicional desde Tácticas: evidencia `pf`/`pf2`, progreso por jornadas,
  reducción de merma, promoción a primaria y persistencia save/load.
- `node tools/visual/smoke-i18n-competiciones.mjs` — e2e del i18n de
  COMPETICIONES/CLASIFICACIÓN/RESULTADOS (ladrillo 2026-12-09): inventario
  de 21 claves en los 7 idiomas y recorrido en it/fr/de con fallback=0 y
  overflowX=0; Pichichi tras 2 jornadas reales y columnas GC:PJ/Ratio tras
  5. OJO: la tabla/hero de clasificación pasan por el alias local `h()` de
  clasificacion() (app.js:705), invisible al extractor estático — antes de
  cerrar una zona i18n buscar alias locales de t(). ACTUALIZADO 2026-12-09
  (tarde IV): los nombres propios de competición del pack ya no se registran
  como deuda — compName/compShort pasan por `tData()` y las plantillas
  persistidas usan el marcador `'@@'` (resuelven filas genéricas como «Copa
  del Rey» pero nunca anotan missing); los harnesses ya NO filtran «La Liga»
  y cualquier reaparición es regresión que falla. Detector de claves muertas
  de T: `node tools/_dead-i18n.mjs` (informe solamente, ver PENDIENTE-PANTALLAS).
- `node tools/visual/smoke-i18n-museo.mjs` — e2e del i18n de la BASE DE
  DATOS + MUSEO (ladrillo 2026-12-10): inventario de 138 claves en los 7
  idiomas y recorrido en it/fr/de por atlas/club/plantilla/entrenador/
  jugador/museo con fallback=0, overflowX=0 y positivos visibles. OJO:
  · las bandas azules `.db-band` de las fichas son display:none en TODOS
    los idiomas (vestigio estructural del rediseño) — las claves se
    resuelven al pintar y fallback=0 las cubre, pero NO sirven de positivo
    visible: usar las etiquetas de campo («Luogo di nascita»…).
  · la ficha del entrenador abre en «otros» (Datos personales) y la del
    jugador en «datos»: medir los positivos de cada pestaña en SU render,
    no al final del recorrido.
  · los nombres de competición del palmarés/museo pasan por `compT()`
    (database.js): nombreComp los flexiona al nombre de exhibición
    («UEFA Champions League»→«Liga de Campeones») y tData los traduce si
    hay fila genérica sin anotar deuda. El nombre visible en español de la
    máxima competición es «Liga de Campeones».
  · smoke-club.mjs se actualizó al museo 3D: ya no existe la tabla
    `.db-table` de palmarés — se leen las vitrinas sala a sala
    (`.museum-case` / `.museum-caption` / `.museum-count`) y las temporadas
    pinchando la vitrina (`.museum-years span`).
  · homónimo `Selección::nacional` para la selección nacional de jugadores
    (no fusionar con la «Selección» del launcher); en league.js el nombre
    de competición de la noticia de inicio viaja con marcador `'@@'`.
- `node tools/visual/smoke-i18n-economia.mjs` — e2e del i18n de
  ECONOMÍA/MERCADO/CABECERA (ladrillo 2026-12-09): inventario de 14 claves
  en los 7 idiomas y recorrido en it/fr/de por caja/fichar/escritorio en
  pesetas Y euros (la unidad {u} se conmuta en vivo con PCF.mgr.set).
  EXTENSIÓN F1.5 (2026-12-10 noche): el lote suma las 7 claves del ojeo
  del mercado y el recorrido pincha un ojeador coordinador determinista —
  la insignia «informe de ojeadores» y el aviso de sin-rastrear se comparan
  exactos interpolados contra el estado vivo. OJO:
  `libres` solo aparece en el globo del secretario tras la primera jornada;
  el repintado del escritorio al cerrar ventanas registra sus claves después
  de medir el modal — medirlo antes de limpiar o es agujero de atribución;
  las cadenas vacías ya no se registran como deuda (notas de traspaso
  vacías de los packs). Las 5 filas huérfanas pre-interpolación fueron
  sustituidas y el harness falla si resucitan.
- `node tools/visual/smoke-i18n-opciones.mjs` — e2e del i18n de
  SALIR/OPCIONES/STAFF + DIRECTIVA (ladrillo 2026-12-09, tarde III):
  inventario de 12 claves en los 7 idiomas y recorrido en it/fr/de por el
  modal abandonar (AMBAS ramas del aviso: la grabación se siembra con
  L.save() y se retira entre idiomas — si no, la rama sin-save de los
  idiomas siguientes lee la frase equivocada), opciones (color del juego),
  ficha de empleado desde la staff-card del secretario y diario con la
  noticia de la directiva reconstruida íntegra contra t(). OJO: abandonar/
  opciones/noticias son botones .tool del escritorio, no filas .row; en el
  modal abandonar se cancela SIEMPRE con data-action="close" (los otros
  botones sacrifican la partida del harness); las dos frases del aviso van
  en un ternario dentro de t() y el extractor estático NO las ve (misma
  familia de ceguera que el alias h()); la unidad de la directiva viaja
  con el mecanismo '@' ('@pesetas'/'@euros') y se traduce al mostrarse —
  antes quedaba congelada en español al sembrarse. La fila huérfana
  «Nivel {n}/5 · Sueldo {s} M pts/año» fue sustituida por la viva
  «Nivel {n}/5» y el harness falla si resucita.
- `node tools/visual/smoke-staff.mjs` — e2e del SISTEMA DE EMPLEADOS F1
  (ladrillo 2026-12-10, extendido en el cierre post-commit de la misma
  fecha): generación de los 9, fx vivos que caen al despedir y vuelven al
  fichar, indemnización, mercado de 3 candidatos, tira real y persistencia.
  EXTENSIONES del cierre: paso 6 — las tarjetas de preparador/médico de
  entrenamiento/enfermería muestran a la PERSONA REAL (no los nombres de
  ficción de data.js) con la multiplicadora employee-driven; paso 8 —
  staffSeasonEnd en vivo produce las plantillas correctas de jubilación
  (retirada + aviso a 1 año) sin «undefined» ni huecos, y el retirado
  desaparece de la plantilla. EXTENSIÓN F1.5 (2026-12-10 noche): paso 6b —
  ojeo del mercado end-to-end (neutro sin specs = agenda base, cobertura
  que escala con la fuerza y muere al despedir/vuelve al fichar, analista
  que cierra la horquilla de medias, informes_rapidos que afina con las
  semanas, hallazgos con raros primero, bolsa persistente tras recarga).
  OJO: tras el fichaje del paso 4 el modal de
  empleados queda ABIERTO e intercepta los clics del escritorio — hay que
  cerrarlo con Escape antes de navegar a alineación/entrenamiento. El modal
  de fichar es igual de interceptador: el patrón del paso 6b es Escape +
  clic en la fila para re-renderizar tras pinchar estado.
- `node tools/visual/smoke-i18n-staff.mjs` — e2e del i18n de EMPLEADOS
  (ladrillo 2026-12-10, cierre de la deuda F1; extendido en F2 con el
  bloque de cursos, en F3.1 con la primera hornada de profesiones y en
  F3.2 con el cuerpo médico — el recorrido contrata al entrenador de
  porteros y al fisioterapeuta y mide la enfermería con tarjeta médica):
  inventario de 212 claves
  en los 7 idiomas (con las plantillas de noticias/ledger interpoladas de
  verdad — la resolución de la clave sola no ejercita los huecos ni los
  roles '@' del catálogo staffdef) y recorrido en it/fr/de por la pantalla
  de departamentos (fichas, aviso de jubilación forzado por estado, vacante
  con mercado de candidatos), el diario y el modal de empleado, con
  fallback=0, overflowX=0 y positivos visibles. OJO: las etiquetas de esta
  pantalla llevan text-transform:uppercase en CSS e innerText lo refleja
  — los positivos se comparan insensibles a caso; el seguimiento del
  médico es homónimo con contexto invisible (Seguimiento::medico, no se
  fusiona con el «Seguimiento» de temporada) y el aviso de jubilación hay
  que resembrarlo en cada idioma porque el despido/fichaje del recorrido
  regenera al empleado. OJO F3.2: la medición de la enfermería entra por
  la pestaña entrenamiento y limpia el missing antes de renderizar
  lesionados — la pantalla de alineación registra deuda AJENA preexistente
  (descripciones de FORMATION_INFO sin filas en T, zona alineación, no
  filtrarla en el harness: está aislada, no escondida).
- `node tools/visual/smoke-cursos.mjs` — e2e de los CURSOS DE FORMACIÓN
  (empleados F2, ladrillo 2026-12-10): catálogo coherente en vivo (38
  cursos), inscribir cobra el coste escalado por categoría exacto con
  asiento y noticia, un curso por empleado, aceleración real del
  aprendizaje (~1.8× vs control gemelo, nunca inyección plana), techo de
  potencial firme, élite con requisito de nivel, ciclo de 2 jornadas
  reales que completa el curso con noticia interpolada, insignia de
  completado y prohibición de repetir, despido en curso sin reembolso y
  persistencia tras recargar. OJO: el juego NO tiene autosave — grabar es
  manual; los harness de persistencia deben llamar PCF.league.save() antes
  de recargar. Las semanas de curso avanzan solo en jornadas de liga
  (ciclo trainWeek, como el entrenamiento de jugadores).
- `node tools/visual/smoke-staff-f3.mjs` — e2e de EMPLEADOS F3.1 (primera
  hornada de profesiones nuevas, ladrillo 2026-12-10 noche IV): bolsa de
  empleo por departamento (puestos sin crear, mercado de 3 candidatos por
  puesto, crear=fichar con coste de firma exacto), multiplicador de
  porteros (ratio ×1.333 exacto con azar clavado y control de campo
  ×1.000), término aditivo del coordinador de inferiores (×1.240), debut
  más formado del juvenil con el formador élite (determinista por id) y
  niebla del analista en «Ver rival» (≈n vs exacto, complementaria con
  info_rival del segundo); despido apaga y persistencia tras recarga.
  OJO: los conteos del mundo son EXACTOS en este harness (15 tarjetas de
  la plantilla inicial + 6 puestos open sin crear, dept E con 3) — si una
  hornada suma roles open hay que actualizarlos.
- `node tools/visual/smoke-staff-f3b.mjs` — e2e de EMPLEADOS F3.2 (cuerpo
  médico completo, ladrillo 2026-12-10 noche V): matemática exacta de
  scopedRecovery (fisio muscular 0.38, rapida 0.20 en todas, rehab graves
  0.38, solapes acotados al tope 0.5), medición en el CICLO REAL playNext
  con azar clavado y médico aislado (control/experimento fibrilar vs
  esguince — el control negativo de familia importa: el fisio muscular NO
  acelera el esguince), prueba del tope en ciclo (azar 0.3 cura extra con
  0.5, azar 0.6 no — sin tope sería 0.76), tarjetas .les__medic en la
  enfermería, despido apaga solo al fisio y persistencia. OJO: para aislar
  al médico en la medición se le BORRA del estado durante el experimento
  y se restaura después — bajarle los attrs no bastaría sin romper el resto
  de la verificación, y borrarlo ejercita además que injuriesWeek no se
  rompe sin médico.
- `node tools/visual/smoke-i18n-prepartida.mjs` — e2e del i18n de
  PRE-PARTIDA (launcher/setup/teamsel, ladrillo 2026-12-09 noche III):
  inventario de 27 claves en los 7 idiomas y recorrido en it/fr/de con el
  idioma sembrado en localStorage ANTES de la carga (contexto nuevo por
  idioma, arranque íntegro traducido — setLang no re-renderiza teamsel),
  fallback=0 y overflowX=0 en las tres pantallas. OJO: teamsel entra con
  país PRESELECCIONADO (init() toma saved/current del mundo) — el estado
  vacío se alcanza pulsando [data-ts="clear"], no al aterrizar; las 5
  etiquetas de modo de setup («Solo partidos»…) eran ceguera por variable
  del detector de huérfanas (t(p.tag)) y las descubrió el recorrido vivo
  — ante deuda nueva sin rastro en _orphan-i18n, sospechar de t() sobre
  campos de config; las 9 claves del manager del lote (seguros/penaltis/
  noticia sin Europa/ayuda pizarra/tip convocatoria) no las ejercita
  ningún harness en vivo: su verificación es la resolución directa por
  inventario; el tip de convocatoria de index.html se reescribió a
  «hasta 20» (L.MAX_CONV) — si el tope cambia hay que retocar el tip y
  la fila («Convocatoria de 18…» vieja: el harness falla si resucita).
- `node tools/visual/smoke-predefinidas.mjs` — e2e de las PREDEFINIDAS
  VISUALES de sistema (ladrillo 2026-12-09, REESCRITO en el trasplante 3c
  paso 4 sobre la rejilla viva de ALINEACIÓN — la pizarra clásica murió;
  la rejilla comparte formationButtons() en todo el juego): boot →
  alineación → anatomía de la rejilla (una tarjeta por sistema de
  D.formations, 11 puntos y portero en oro por tarjeta, nombre visible,
  dos filas, oro y aria-pressed exactamente en la activa), anatomía del
  campo grande (11 chapas dentro del campo, portero diferenciado),
  cambio real al pulsar 4-3-3 (estado, oro que viaja, coordenadas
  nuevas, selección pick-slot reseteada) y persistencia tras recarga.
  OJO: `D.formations` registra 11 sistemas (no 10 — el motor original de
  Descargas solo traía 5); el harness cuenta contra el registro real.
  OJO 2: la rejilla de alineación vive en `.ali__systems` y el campo
  grande es `.ali__pitch` con chapas `.slot` posicionadas en %.
- `node tools/visual/smoke-alineacion.mjs` — e2e de ALINEACIÓN con
  CONVOCATORIA (ladrillo 2026-12-09, tope 20 desde el refinado posterior —
  el harness lee L.MAX_CONV en vivo, no números fijos): pantalla propia en
  el stage (la modal vieja se borró), `state.squad18` con tope MAX_CONV y
  mínimo 14 sanos, los
  lesionados no se convocan pero ocupan sitio hasta sacarlos, solo los
  convocados entran en el once (setSlot/autoPick/repairXI filtrados; NO hay
  sustituciones en vivo en simMatch — los relevos son pre-partido en
  repairXI), desconvocar titular repara el slot, retorno a la previa del
  partido al cerrar la pantalla (screenReturn) y persistencia. Desde el
  cierre del desborde lateral (2026-12-10) también siembra la alerta de
  <11 convocados sanos EN ALEMÁN y exige scroll único estructural:
  `.scr__body` sin desborde, `.ali__side` con `scrollHeight-clientHeight=0`
  y `overflow-y` distinto de auto/scroll (la lateral se compactó; prohibido
  resolverla con scroll propio). OJO: el botón
  «Revisar alineación» de la previa convive con la fila del menú — en el
  harness se pincha `#modal [data-open="alineacion"]`. Fichajes y perlas
  entran solos en la convocatoria si hay hueco. RE/AG en tablas son
  Resistencia/Regate (antes ponía Remate/Agilidad, deshonesto con el modelo).

- `node tools/visual/smoke-alineacion-ds.mjs` — e2e de la ALINEACIÓN
  TRASPLANTADA 78d100 (la pantalla DeepSeek integrada en el manager,
  iframe de public/alipro.html con puente app.js; 57/57 PASS tras el
  seguimiento visual, 2026-12-13): siembra real completa,
  swaps y vuelco al modelo, formación/dorsales/tiradores/entrenamiento/
  seguros persistentes, pestañas internas a ancho completo, simetría
  inferior 0px incluso al final del scroll INTERNO, tema vivo del manager,
  transiciones y sonido delegando en los ajustes, nacionalidades localizadas
  19/19 y banderas visibles en todas las superficies, retratos locales de
  staff y botón Cerrar con el estilo de botón del manager (sin X). También
  verifica la guía modal de demarcaciones, centrales/interiores por lado,
  hover enlazado tabla-campo, cursor estándar y colores de línea contenidos.
  MÉTRICAS RECONCILIADAS 2026-12-13 (mandato del usuario, punto
  18 del repaso — no revertir): el scroll GLOBAL del manager es 0 pero
  el desplazamiento INTERNO de la página trasplantada es legítimo y
  esperado (~189px a la altura lógica de referencia), y el campo mide
  ≥350px (392px verificados — la altura recuperada de la base DeepSeek;
  las cifras viejas de «cero scroll» absoluto y 338px quedaron superadas
  por esa decisión). OJO: las fotos de staff son loading=lazy — los
  harnesses que las verifiquen tienen que recorrer la pantalla con
  scroll antes de medir naturalWidth o medirán ceros espurios. Sondas
  versionadas de la misma línea: probe-staff-ali.mjs (retratos de
  segundo/fisio/preparador en el puente DYN) y probe-empcand.mjs
  (retratos de candidatos del mercado de empleados).

- `node tools/visual/smoke-entrenamiento.mjs` — e2e de ENTRENAMIENTO
  (ladrillo 2026-12-09/10): pantalla propia en el stage con tabla por líneas
  y estrellas EF/ME, `state.training[id]={cat,pts,mp}` con UNA categoría por
  jugador y tope total 30 (MAX_TRAIN), progresión semanal real en playLiga
  (trainWeek): pts a ritmo base 12/sem modulado por edad (<21 ×1.6 … 32+
  ×0.4), nivel del preparador físico único ×(0.7+0.15·nvl) — NO hay 12
  entrenadores por categoría —, dificultad del atributo (<80 ×1, 80-89 ×0.8,
  90+ ×0.55) y azar ×0.8-1.2; a los 100 pts el atributo sube +1 (techo 97).
  La MEDIA sube +1 por cada 3.0 de mérito ponderado por los pesos de la
  demarcación (POSITION_WEIGHTS) y CA queda arrastrada a ≥med−1. E.FORMA no
  sube atributos: +4/sem de recuperación y sin desgaste de titular (verificado
  con experimento controlado 84 vs 80). GENERAL retrabaja el punto flojo
  actual; AGRESIVIDAD quedó fuera (no existe el atributo en los datos).
  AUTO: porteros→PO, 30+→EF, resto→su clave más floja, solo rellena huecos.
  El harness asigna a mano, usa AUTO, juega la jornada 1 por la interfaz,
  acelera 24 jornadas con L.playNext() en evaluate (mismo camino real),
  ejerce el tope 30 con fichas sintéticas sin grabar y verifica persistencia
  con recarga. OJO: tanto este como smoke-alineacion arrancan con
  domcontentloaded + waitForFunction de PCF.league — networkidle se volvió
  flakey en esta máquina; aplicar el mismo patrón si otro humo muere en el
  goto/reload. Si el vite de 5194 cae, relanzarlo desacoplado con
  Start-Process (el `(npx vite &)` de git-bash muere con el shell).
- `node tools/visual/smoke-lesionados.mjs` — e2e de LESIONADOS
  (ladrillo 2026-12-10): la lesión nace tipada (`p.injury={type,total}`;
  `p.injured` sigue siendo la cuenta atrás de semanas y la única fuente
  de disponibilidad). 5 tipos ponderados: sobrecarga 1-2sem/1M, esguince
  2-4/2M, fibrilar 3-5/2M, menisco 5-8/3M, ligamentos 8-14/4M. injuriesWeek()
  corre una vez por jornada de liga (tras trainWeek): cobra el fisio por
  jugador lesionado al arrancar la semana, carga las primas de todas las
  pólizas y paga la aseguradora el tratamiento ÍNTEGRO de los asegurados
  (asientos separados en el ledger; la caja cuadra al céntimo). El médico
  previene en partido (como siempre) y acelera: nivel×10% de prob. de -1
  semana extra por semana. Migración normalizeInjuries sin subir VERSION.
  Seguro ligero `state.insurance[id]` con prima semanal por media
  (0.5/1/1.5 internos para <80/80-87/88+); NO se asegura a lesionados
  (daños preexistentes); FRONTERA con la futura pantalla de SEGUROS
  documentada (aquí solo fisio; allí salarios — reutilizará el mismo
  state.insurance). Recaídas no aplican: repairXI/autoPick retiran al
  lesionado antes del partido aunque el míster lo coloque. El harness
  siembra lesiones por evaluate (permitido) pero verifica TODO el efecto
  por el camino real: J1 jugada por la interfaz con asientos exactos
  (fisio −7, aseguradora +3, primas −1.5), alta con noticia y readmisión
  en convocatoria, persistencia tras recarga con reentrada real por
  [data-ps="load"] («Cargar liga»: el launcher tapa el menú tras recargar
  — los humos viejos no reabren UI y no lo notaban). Noticias de lesión
  conservan las claves i18n viejas (no se pierden traducciones); el alta
  es clave nueva — deuda i18n como el resto de la tanda.

- `node tools/visual/smoke-estadisticas.mjs` — e2e de ESTADÍSTICAS
  (ladrillo 2026-12-10): contadores por jugador en `state.stats[id]` y log por
  partido en `state.matchStats` (base futura de CALIFICACIÓN). Verifica ceros
  honestos, pantalla en el stage, PJ del once, goles/tarjetas/expulsiones
  contra el guion narrado, JP único, agregados==log, TOTAL EQUIPO==suma de
  filas, roja real con sanción de un partido consumida y persistencia tras
  recarga. OJO: las columnas posesión/tiros/pases/entradas/paradas son
  estimaciones persistidas del modelo ligero — la pantalla lo declara, no son
  telemetría exacta.
- `node tools/visual/smoke-seguros.mjs` — e2e de SEGUROS con contratos por
  jugador (ladrillo 2026-12-10): salario persistido en `p.wage` por curva de
  mercado universal media/edad (max 0.3; 0.58·e^((med−60)/12)·fedad),
  weeklyWages() como suma real de contratos, primas del 15% del sueldo y
  cobertura ampliada de la aseguradora (tratamiento íntegro + SUELDO íntegro
  del lesionado asegurado, asientos separados). Verifica arranque con 24
  contratos, pantalla en el stage, contratación por interfaz, jornada 1 real
  con caja cuadrada al céntimo (nóminas −74.5, fisio −7, aseguradora +3/+3.9,
  primas −1), alta de cantera con contrato propio (promote — el mercado del
  Madrid 2000/01 es inasequible al arranque: balance preexistente), cancelación
  y persistencia. OJO FAMILIA: los cuatro humos de plantilla (alineacion,
  entrenamiento, lesionados, estadisticas + seguros) ya no tienen fila de
  menú propia — la línea paralela los integró en la barra interna y en el
  escritorio solo se entra por Alineación; los harnesses navegan con el
  helper abrirFamilia() (abrir Alineación y pulsar la pestaña). El filtro
  de cobertura de lesionados mira 'cubre tratamientos' porque el asiento
  nuevo de nóminas también casa con la regex vieja.
- `node tools/visual/smoke-calificacion.mjs` — e2e de CALIFICACIÓN de prensa
  (ladrillo 2026-12-10): notas enteras 1-10 a los once titulares tras cada
  partido oficial, derivadas del perf persistido con ruido de juicio humano
  (sorteadas una vez; `press` en matchStats), agregadas en `state.ratings[id]`
  (n/sum/anillo de 5/mejor/peor — el rival se deriva de state.played, no se
  duplica) y con efecto real en la moral individual del titular (±4 máx.,
  entero, al margen del resultado colectivo). Pantalla en la barra de familia
  tras Estadísticas: tabla por líneas, últimas cinco notas en chips de color,
  mejor/peor con rival, pie TOTAL EQUIPO literal, último parte con las 11
  notas y líderes con mínimo 3 partidos. Verifica arranque vacío honesto,
  J1 por interfaz con moral exacta jugador a jugador, agregados==suma del log
  tras acelerar, correlación press/perf (ruido medio ~0), persistencia byte a
  byte y reentrada por [data-ps="load"]. OJO: navega con abrirFamilia() como
  el resto de la familia y el invariante de SCROLL ÚNICO se verifica en las
  SEIS pantallas con la sonda tools/_probe-scrolls-cal.mjs (lateral 0; si se
  añade contenido al lateral hay que recomprimir). El pie serio de seguros
  ya no lleva la etiqueta «SUELDO SEMANAL»: las sumas van bajo su columna.
- `node tools/visual/smoke-media-db.mjs` — e2e de MEDIOS REALES en la Base
  de datos (ladrillo harvester webp 2026-12-10): fotos de jugadores y
  escudos cosechados llegan publicados a la UI. DIRIGIDO POR DATOS (robusto
  ante el avance de la cosecha): lee los índices publicados y el pack
  2000/01 antes de arrancar y elige controles en vivo — jugador con foto
  (img.db-avfoto montada y CARGADA: naturalWidth>0 en fila de plantilla y
  en ficha), jugador sin foto (0 imgs, avatar SVG de fallback), club con
  escudo (`<image>` en el crest de la rejilla + el webp sirve 200), club
  sin escudo (procedural). Además audita la consistencia índice↔ficheros:
  todo qid publicado tiene webp real no vacío en public/media. OJO: los
  negativos son dinámicos por construcción (primer ítem FUERA del índice),
  siempre correctos aunque la cobertura crezca; el techo Commons es ~50-59%
  y los crests Fair use (Madrid, Atlético…) nunca entrarán — si algún día
  falla el «imposible» del negativo de escudos, revisar antes de creerse
  el avance.
- `node tools/visual/smoke-trayectoria.mjs` — e2e de la TRAYECTORIA REAL y
  la bio redactada en la ficha de jugador de la Base de datos (ladrillo
  perfiles-3, 2026-12-10): auditoría en vivo del slot 2000/2001 (jugadores
  con tr), «Su historia» de Raúl por hechos (cantera/1994/216 partidos,
  aliaseada, sin spoilers ni huecos), tabla de trayectoria con la 1999/00
  exacta (Real Madridejos · La Liga · 34 · 17, reciente primero), Roberto
  Carlos con presencia honesta '—' en sus años del Madrid y números reales
  en Brasil pintados en AÑO NATURAL ('1993', no '1993/94' — la marca cal
  del 6º elemento de la fila), Figo con procedencia aliaseada (Barsalona,
  nunca el nombre real) y cambio de idioma en caliente sin huecos. OJO:
  los clubes de la trayectoria salen ALIASEADOS con la mutación de
  packboot.alias ('Palmeirras', 'Interr nilan') — las comprobaciones de
  texto usan regex parciales, nunca el nombre real ni el alias completo.
- `node tools/visual/smoke-palmares.mjs` — e2e del PALMARÉS DE JUGADOR por
  membresía en plantillas campeonas (ladrillo perfiles-4, 2026-12-10):
  auditoría en vivo del slot (208/411 con pal), Raúl con exactamente sus
  4 títulos reales (Champions 1997/98 y 1999/00 pintadas «Liga de
  Campeones» por nombreComp/compT + ligas 1994/95 y 1996/97, reciente
  primero, «Real Madridejos» — el alias es el MISMO que en trayectoria
  porque el exportador rotula el campeón con el nombre de la evidencia
  del propio jugador, no con el winner_name oficial largo), Figo con las
  ligas del Barsalona SIN la Champions 1999/00 del Madrid (anti-
  anacronismo de membresía), Pavón vacío honesto sin invención, marca de
  año natural del Brasileirao de Djalminha en la auditoría y alemán sin
  huecos («Champions League»). OJO: la navegación al caso alemán vuelve
  a la lista de clubes con bucle de back — el back encadenado simple es
  frágil porque depende de la vista de partida.
- `node tools/visual/smoke-internac.mjs` — e2e de las INTERNACIONALIDADES
  reales de jugador (ladrillo perfiles-5, 2026-12-10): auditoría en vivo
  del slot (286/411 con nt), Raúl con exactamente sus años 1996-1999 de
  España (9p/10g en 1999 — suma real 29/15) y las juveniles con totales
  (sub-21 1995–1996: 9p/8g), Figo con la absoluta CENSURADA («1991–»
  abierta y '—' en números: ni los 127 partidos finales ni el 2006 de
  retirada se filtran — stat_national no le da desglose y los totales del
  infobox son una foto del final de carrera) y las juveniles cerradas con
  totales (sub-16 1988–1989: 15p/8g), el campo Internacional derivado
  («Internacional absoluto») en Datos y alemán vivo («Spanien U21»). OJO:
  · los países NO pasan por T ni anotan deuda: el token ISO alpha-2 se
    traduce con Intl.DisplayNames vía PCF.i18n.region() y los tokens de 3
    letras (ENG/SCO/WAL/NIR + YUG/SCG/URS/CIS/TCH/DDR/FRG/ANT históricos)
    llevan traducción manual en i18n.js — Intl recicla mal YU/SU/AN/CS/DD;
  · la fuente mezcla dos granos: filas por AÑO NATURAL (stat_national,
    competition_group 'Total' con autoridad y desglose disjunto
    Friendly+Competitive — los grupos exóticos son ruido medido) y etapas
    agregadas del infobox (national) solo para selecciones sin desglose;
    las filas 0/0 (convocado sin jugar, ~7%) se conservan porque son
    verdad de la fuente;
  · las selecciones B/militares/XI-ligueros y las concatenaciones
    corruptas del infobox se omiten (32 nombres fuera del mapa) — hueco
    honesto documentado, nunca inventado;
  · anti-spoilers idéntico a tr/pal: año < inicio del pack por
    construcción en export_facts.py (la etapa terminada antes de la
    temporada enseña sus totales finales, la en curso se censura).
- `node tools/visual/smoke-continuidad.mjs` — e2e de la CONTINUIDAD de
  empleados y táctica entre temporadas (slice 6 de entre-temporadas,
  2026-12-11 tarde III — diseño e inventario en docs/ENTRE-TEMPORADAS.md;
  táctica reescrita en formato PRO en el trasplante 3c paso 4): control
  negativo en carrera nueva (sin continuity, con presentación),
  discriminador qidOf exacto (los posicionales sintéticos '…-pN'/'…-yN'
  NO llevan qid de jugador — el del club no cuenta), cirugía de cierre
  (contrato a 1 → renovación a 2-3 con noticia, jubilación exacta →
  vacante con noticia, aviso a 2 años, táctica pro custom — flechas/
  línea de presión/carriles/rol elegido —, once custom, baja quirúrgica
  de un titular), transición con las mismas personas +1 año y atributos
  intactos, táctica pro bit a bit (y los campos del modelo viejo NO
  renacen), tiradores y roles remapeados por clave estable (los ids
  runtime se re-acuñan en cada arranque), once conservado slot a slot
  con reparación de huecos (no reseteo del segundo) y segunda transición
  (la continuidad no es de un solo uso). OJO: la baja quirúrgica (quitar
  un titular de L.state.squad antes de pulsar next-season) ejerce
  exactamente el mismo camino de hueco que una retirada del verano —
  útil como patrón de harness.
- `node tools/visual/smoke-economia-segunda.mjs` — e2e de la ECONOMÍA
  DEGRADADA EN SEGUNDA (slice 7 de entre-temporadas, 2026-12-11 tarde IV —
  diseño e inventario en docs/ENTRE-TEMPORADAS.md): control de
  no-regresión en Primera bit a bit (TV/presupuesto/demanda/aforo de
  siempre), descenso del Madrid con TV ×0.25 exacta (24→6) inyectada en
  D y cobrada en el ledger real, presupuesto ×0.5 exacto (832→416) con la
  noticia del diario anunciando la cifra degradada, AFORO INTACTO (el
  estadio no encoge — invariante física), demanda de taquilla ×0.65
  exacta medida por gateEstimate (40480→26312), nóminas SIN degradar (la
  presión honesta del descenso: ingresos a la cuarta parte, estructura
  intacta) y ascenso de vuelta con restauración completa (la degradación
  no es pegajosa). OJO: la taquilla real solo se compara en partidos de
  LIGA (tag 'J{n}' del ledger — la copa apila ×1.1 y contamina) y la
  cifra de la noticia de presupuesto viaja escalada por moneyEraK y
  formateada por locale — computar la expectativa con la fórmula del
  propio juego dentro del evaluate.
- `node tools/visual/smoke-permanencia-segunda.mjs` — e2e de la RAMA DE
  PERMANENCIA EN SEGUNDA (deuda de verificación del §7 de
  ENTRE-TEMPORADAS saldada 2026-12-14 noche — registro completo en §6
  del mismo documento; 54/54 PASS): arcada de UNA carrera Madrid
  2000/01 farolillo forzado con dos veranos consecutivos en mitad de
  tabla (posición 10) y vuelta campeón — economía degradada SOSTENIDA
  exacta año a año (ni ×0.25² ni restauración espuria: TV 6, demanda
  0.65, presupuesto 416, aforo intacto), composición consistente
  (usuario fuera de Primera, 20/16 exactos, disjuntas, D.teams ES
  comp.segunda bit a bit, los 3 primeros de la tabla forzada suben sin
  él), mundo vivo con el usuario fuera (traspasos/cesiones/debuts
  agregados del arco — la varianza por verano es textura honesta y por
  eso el invariante es agregado, con reporte por verano para
  diagnóstico), contratos cruzando veranos sin contractEnd caducado,
  digest-memory acumulando un año por verano y vuelta limpia a la
  élite sin cicatriz. OJO harness: la tabla se fuerza con puntos
  estrictamente distintos por equipo (el desempate del motor no se
  ejercita) y la posición 10 da mérito 1.0 — la expectativa del
  presupuesto es base×0.5 limpio. Hallazgo documentado en el registro:
  la rotación de la división NO observada era un yo-yo estructural de
  la abstracción (los que suben eran siempre los más débiles por fuerza
  estática y volvían a bajar) — SALDADO con el slice 18 (2026-12-13
  tarde): la división no observada se simula con el modelo de partido
  del motor sobre la fuerza viva; ver smoke-yoyo.mjs.
- `node tools/visual/smoke-yoyo.mjs` — e2e del SLICE 18 de
  ENTRE-TEMPORADAS (el yo-yo estructural de la división no observada,
  2026-12-13 tarde — medición y diseño en §6 del documento, con
  instrumentos mide-yoyo.mjs y mide-yoyo-real.py): la división que el
  usuario no juega se simula con la gramática exacta del modelo de
  partido del motor (round-robin doble vuelta por método del círculo,
  ruido ±2, ratio³, ventaja 1.1/0.92, Poisson acotado) sobre stream
  mulberry32 sembrado `country|tier|season|divsim|división` y la
  fuerza VIVA de las plantillas (memoria syn, plantilla real compuesta,
  descriptor estático como red honesta). FASE 0 en node: determinismo
  bit a bit, la semilla gobierna, el fuerte arriba en la masa de
  temporadas. Arcada Madrid farolillo forzado + permanencia con la
  CAPTURA de la rotación (envoltorio del harness sobre
  rotateComposition que persiste las entradas exactas en localStorage
  antes de la recarga — instrumentación del harness, cero cambios de
  producción): recomputación independiente bit a bit en las tres
  transiciones, control de la vía estática en T+1 (la bolsa sin
  plantilla mide exactamente el descriptor), control de la fuerza viva
  y control negativo en T+2 (los reales movidos de la estática; la sim
  con fuerzas estáticas daría otra tabla), disponibilidad honesta por
  clase, la firma del slice (descienden establecidos, el vaivén de los
  mismos cinco muere), invariantes 20/16 disjuntas, dirección jugada
  intacta y save/load bit a bit. OJO harness: la memoria syn de
  referencia es la PRE-rotación capturada (la del payload nuevo ya
  incluye a los recién llegados, generados después por diseño); la
  arcada varía entre corridas porque la temporada simulada es
  aleatoria — las aserciones de clase cubren ambas configuraciones.
- `node tools/visual/smoke-fuerza-jugada.mjs` — e2e del SLICE 19 de
  ENTRE-TEMPORADAS (la fuerza de partido de la división JUGADA evoluciona,
  2026-12-13 tarde III — medición y diseño en §6 del documento, con el
  instrumento mide-fuerza-jugada.mjs): la fuerza de arranque del payload
  es strengthOfSquad de la plantilla viva compuesta (disponibilidad
  honesta del slice 18: plantilla del pack, memoria syn vía xray.synStr,
  descriptor como red) y al cruzar la ventana de invierno se re-deriva
  del índice ligero mutado con el patrón base/restore (BASE_TEAM_STR,
  cero estado nuevo). Carrera Madrid 2000/01: arranque T0 bit a bit del
  descriptor en los 20 de Primera y la bolsa de Segunda (control del
  no-op de fábrica — la fórmula de export ES la misma medida),
  invariante índice/fuerza exacta, textura invernal reproducida contra
  la oráculo node club a club (los clubes no tocados no se mueven bit a
  bit), save/load base/restore en las dos direcciones, resultados ya
  jugados intactos, y en la T+1 la divergencia entrando en la liga
  jugada (rivales reales movidos de la foto, signo no uniforme, cada
  fuerza exactamente strengthOfSquad de su índice vivo, ascendidos
  sintéticos midiendo su plantilla generada y no el fósil) con la
  economía anclada al descriptor estático al decimal (decisión cerrada:
  el estadio no encoge con la plantilla). OJO harness: la oráculo de la
  ventana se computa aplicando los movimientos del winterPass node a un
  índice espejo en forma ligera (s/pos/med) — la medida solo depende del
  multiset de medias, así que el espejo es exacto sin duplicar la
  cadena de evolución; la economía de la T+1 lleva el factor de mérito
  de la directiva en startBudget pero NO en startMoney/baseWages/
  tvIncome/stadiumCapacity, que son la verificación del ancla estática.
- `node tools/visual/mide-fuerza-jugada.mjs` — instrumento de medición
  del slice 19 (node sobre la evolution.js viva; NO es un smoke):
  divergencia de la fuerza viva contra la estática en T+1/3/5/10 con la
  cadena fiel del mundo compuesto (digests intl reales, mercado
  interior, cesiones, ventanas), Monte Carlo de la tabla jugada con la
  gramática exacta del motor comparando fuerzas estáticas vs vivas
  (lente-usuario constante — su fuerza ya es viva y se cancela de la
  comparación), textura de la ventana de invierno y robustez de era.
  Es la evidencia del diseño de §6: bolsa de descenso distinta en 89.6%
  ya en T+1.
- `node tools/visual/smoke-cesiones.mjs` — e2e de las CESIONES IA
  intra-liga (slice 13 de entre-temporadas, 2026-12-12): volumen en
  banda, escalón abajo estricto, cuarentena del usuario, determinismo
  bit a bit en node, composición cableada contra la oráculo en T+1 y
  T+2, conversión emergente a traspaso (~14% vs 12.1% real) y la pieza
  delicada de la modulación en el destino por cirugía de digest. OJO
  de selección del sujeto de cirugía (flake cazada y reparada
  2026-12-14 noche): la temporada simulada es aleatoria y el sujeto
  varía entre corridas — el filtro exige HUECO bajo el techo de
  potencial en la oráculo pura de la T+2, porque si la curva natural
  ya alcanza el pot (caso medido: Álvaro Novo, pot 75 en ambas
  oráculos) la modulación no tiene dónde morder y el control fino
  «media con digest difiere de curva pura» es vacío y falla en falso.
- `node tools/visual/smoke-cesiones-usuario.mjs` — e2e de las CESIONES
  DEL USUARIO (slice 16 de entre-temporadas, 2026-12-13; 64/64 PASS):
  la ventana de verano al cerrar la temporada en la vista de directiva
  (≤23 con share pj/jornadas < 0.30 y contrato con margen — el último
  año NO es cedible), máximo 2 ofertas por potencial con destino
  determinista de la bolsa real de Segunda, la voluntad del cedido con
  la gramática loanPct/loanRoll (negativa persistida sin re-tirada),
  toggle reversible, la ida fuera de plantilla y nómina en la
  transición (payload.userLoans con la forma derive exacta + metadata),
  la vuelta una temporada después con edad +2 y medias EXACTAS contra
  la oráculo node con el ajuste loanfx inyectado en los tres signos
  del hash (cirugía de semilla con retornantes sintéticos de nombre
  controlado — ejercita el camino posicional sin qid), texturas del
  desenlace, save/load bit a bit en los tres momentos e i18n vivo.
  OJO harness: la ventana solo existe con la temporada terminada —
  hay que simular completa antes (`while (!L.over) L.playNext()`); la
  negativa es rara en grandes (pct 76-94%) — el escaneo de sujetos
  cubre TODA la plantilla con cirugía de edad, no solo los jóvenes
  naturales; el diario está capado a 40 entradas — las noticias se
  verifican por la clave más reciente, no por el conteo; los dorsales
  de la semilla no son únicos (Casillas/Ognjenović 25) — no exigir
  unicidad global de dorsales.
- `node tools/visual/smoke-cesiones-entrantes.mjs` — e2e de las CESIONES
  HACIA EL USUARIO (slice 17 de entre-temporadas, 2026-12-13; 56/56
  PASS): la bolsa de pretemporada derivada en packboot con la gramática
  medida (escalón abajo estricto, encaje de nivel, hueco posicional,
  guarda de rotación real, puerta hash 35% `|cesof|`, selección hash
  `|ceso|` — nunca corte por potencial —, tope 2 como cualquier club
  IA) congelada en D.loanMarket; el control del grande (Madrid 0
  ofertas); la ventana viva solo en primera vuelta que muere al cruzar
  WINTER_ROUND; la voluntad del cedido reutilizando loanPct/loanRoll
  con semilla `|lin-dec|` (negativa persistida en S.loanInRefused sin
  re-tirada); la materialización en caliente por la vía de sign()
  adaptada (id ln-, marca loanFrom/loanFromName/loanYear, dorsal
  honesto, wage de mercado, SIN contractEnd — ni renovación ni cesión
  saliente lo ven por construcción); la extracción del índice ligero
  del propietario persistente tras save/load (syncWinterRoster la
  re-aplica); el veto invernal loanInBanned en la composición (21/21
  movidos intra-liga bloqueados, la ventana no muere); la vuelta al
  cerrar la temporada con el horneado real por digest de identidad
  (clave `qid|<qid>`/`nm|<nombre>` en mdigest — el ajuste exacto de la
  escalera del usuario por minutos reales, reaparición en la liga
  compuesta con la media modulada), noticias de arranque/aceptación/
  negativa/vuelta, save/load punto fijo e i18n en los 7 idiomas.
  OJO harness: la bolsa del Rayo T0 ejercita las dos texturas sin
  cirugía (Gonzalo de los Santos acepta, Vicente rechaza — censo
  verificado en node antes de escribir el harness); el save/load «bit
  a bit» es punto fijo de la hidratación (doble ciclo), no identidad
  del primer ciclo — load() inicializa defaults históricos del motor
  (`suspended`) en jugadores de pretemporada; la entrada automática en
  convocatoria NO es exigible (MAX_CONV es 20 y el arranque va lleno);
  loanMarket hay que añadirlo a la lista explícita de claves de la
  inyección síncrona de packboot — un derive perfecto no comparece en
  PCF.DATA sin esa línea.
- `node tools/visual/smoke-cesiones-segunda.mjs` — e2e del SLICE 20 de
  ENTRE-TEMPORADAS (las cesiones con el usuario en SEGUNDA en las dos
  direcciones del préstamo, 2026-12-13 tarde V — medición y diseño en
  §6 del documento con los instrumentos mide-cesiones-segunda.mjs node
  y mide-cesiones-segunda-real.py sobre pcf7.db; 61/61 PASS): la arcada
  Numancia 2000/01 farolillo forzado recorre el control de fábrica T0
  bit a bit en Primera, la bolsa entrante compareciendo en la plata
  exacta contra la recomputación independiente de la gramática sobre
  los inputs capturados de la derivación real (envoltorio del harness
  sobre EVP.loanMarket persistiendo inputs/resultado en localStorage —
  instrumentación del harness, cero producción), la textura del escalón
  medida sobre el censo capturado (todo propietario fuera de la
  división del usuario y superando la media simple +1), la voluntad
  REP exacta en las dos direcciones, la materialización en caliente
  (id ln-, wage de mercado al decimal, dorsal honesto, sin contractEnd),
  el control de extracción cruzada sin índice del propietario, el
  cedido jugando la temporada de plata, la vuelta con la clave qid|
  del digest inyectada con el ajuste exacto de la escalera viva
  cruzando divisiones y la oráculo node de dos brazos (canal visible
  con −2, invariante del techo de potencial con +2 — OJO: un jugador
  que satura su potencial por curva sola no muestra el ajuste positivo
  en la media y eso es la invariante de la casa, no un fallo del canal),
  la saliente con cirugía de elegibilidad verificada contra
  recomputación independiente in-page (destinos en la PROPIA división,
  estrictamente más débiles, encaje med+3, hash |loandest| exacto), los
  controles de textura pre-registrados (str 82 → bolsa entera, str 52
  → cero destinos honestos), el transporte userLoans intra-división y
  la regeneración de la bolsa en la segunda temporada de plata. OJO
  harness: la simulación usa el azar vivo del motor — las aserciones
  de minutos son de umbral, las de gramática exactas contra
  recomputación; la transición exige el clic de navegación a la
  pantalla de partido antes de next-season (patrón
  smoke-permanencia-segunda, no basta PCF.app.open); las ofertas
  salientes naturales pueden no comparecer sin cirugía en un club
  chico (sus jóvenes juegan — share alto: la textura honesta medida).
- `node tools/visual/smoke-cesiones-compra.mjs` — e2e del SLICE 21 de
  ENTRE-TEMPORADAS (la opción de compra en las cesiones HACIA el
  usuario, 2026-12-13 tarde VI — medición y diseño en §6 del documento
  con los instrumentos mide-cesiones-compra.mjs node y
  mide-cesiones-compra-real.py sobre pcf7.db; 63/63 PASS): la arcada
  Numancia 2000/01 recorre con la textura natural de su bolsa T0 —sin
  cirugía— las dos ramas del mecanismo (Iván Alonso del Alavés con
  opción preacordada de 280 y acepta, el caso de ejercicio; Gonzalo de
  los Santos del Málaga en cesión seca y acepta, el control de textura
  y la regresión de la vuelta en el mismo run): derive exacto de
  optPrice contra la puerta hash |copt| y marketPriceFlat recomputados
  independientemente en node, superficie de primera vuelta con la
  opción visible solo en las ofertas que la llevan, materialización
  con la marca loanOpt congelada en el jugador y save/load bit a bit
  en los tres momentos, la ventana de ejercicio dormida a mitad de
  temporada y viva solo al cierre con su aviso en la pantalla de fin,
  el control negativo económico por cirugía de budget (ejercicio
  false, afford false, botón deshabilitado en la superficie), el
  ejercicio exacto por el clic real —budget y money descontados al
  decimal como sign() por la vía del ledger, marca de cesión borrada
  en caliente, contractEnd exacto de la gramática contractual con la
  semilla del jugador vivo, wage marketWage exacto, sin doble ejercicio
  y sin entrada en S.signed— y la transición con la absorción
  verificada POR TID: el comprado sigue en la plantilla y comparece en
  el índice ligero SOLO bajo el club del usuario, nunca en un club IA,
  sin clave qid| en el mdigest ni noticia de vuelta, mientras el seco
  vuelve al mundo con su noticia. OJO harness: el índice ligero
  leaguePlayers incluye la plantilla del PROPIO usuario bajo su tid
  (Pichichi de la casa) — la oráculo de reaparición discrimina por
  tid; la presencia del devuelto en el índice es condicional a que su
  propietario siga en la élite compuesta (si descendió, juega en la
  Segunda no observada — fuera del índice por construcción, no por
  fallo; el chequeo es adaptativo con dientes más la noticia, cuya
  atribución es por params.name, no por la key).
- `node tools/visual/smoke-cesiones-visibles.mjs` — e2e del SLICE 22 de
  ENTRE-TEMPORADAS (las cesiones INTRA-LIGA VISIBLES, la v2 documentada
  del slice 13, 2026-12-13 noche — medición y diseño en §6 del documento
  con los instrumentos mide-cesiones-intraliga.mjs node y
  mide-cesiones-intraliga-real.py sobre pcf7.db; 46/46 PASS): la arcada
  es la del GRANDE DESCENDIDO (Real Madrid 2000/01 farolillo forzado,
  str 81 en la plata — el Atlético de los años de Segunda de la
  medición; el club comprimido a la fuerza sintética tiene userStr 52
  y CERO destinos honestos intra-división, textura medida del slice 20
  que no se fuerza: con Numancia la ventana de la plata queda vacía por
  construcción honesta, no por fallo). Verificación pre-registrada al
  pie de la letra: (1) doble texto — aceptación al cerrar T0 en Primera
  con destinos de la bolsa de copa (Raúl al Sporting, Guti al
  Compostela en el run canónico) y verificación condicional EXACTA en
  la T+1 de plata: si el loanTo es clave del índice comparece con la
  forma ligera exacta s/pos/med/q contra la entrada userLoans y si no,
  en ningún sitio; (2) unicidad: exactamente una comparecencia en todo
  el índice y nunca en la entrada del propio usuario — la higiene
  completa exige la EXTRACCIÓN de la entrada propia en el mismo paso
  post-derive (el derive construye el índice con la plantilla aún sin
  desviar; descubierto por la propia verificación pre-registrada y
  documentado en el epílogo); (3) no fichable en el mercado entero;
  (4) la ventana intra-división pura de la plata (Casillas al Sporting
  — el Cuéllar en el Atlético de la textura—, Geremi al Albacete) con
  la tabla forzada protegiendo al destino del ascenso: presencia
  garantizada en T+2, todos visibles; (5) LA VUELTA en la misma arcada:
  los cedidos de T0 regresan en la transición a T+2 — de vuelta en la
  plantilla, compareciendo bajo el club del usuario en el índice (la
  textura de la casa) y limpiados del índice del destino por la
  rederivación natural; (6) save/load bit a bit en la temporada de la
  cesión; (7) el cruce del invierno no pierde al inyectado
  (syncWinterRoster lo preserva gratis vía BASE_LEAGUE_PLAYERS); (8)
  la rama negativa no compareció en el run canónico (ambos destinos
  quedaron dentro por rotación — ausencia documentada según lo
  pre-registrado; el condicional exacto la fuerza por construcción y
  el no-op en Primera es estructural: la bolsa de copa no es nunca
  clave del índice de la élite). OJO harness: la cirugía de
  elegibilidad es la del slice 16 guiada por el oráculo de tiradas
  (roll < 70 acepta contra casi cualquier destino de la banda honesta
  76-94) — sin teatro: la gramática decide, la cirugía solo elige a
  quién ofrecer; el diagnóstico de bolsa (userStr, fortalezas de la
  división, pool por candidato) se imprime siempre.
- `node tools/visual/smoke-economia-comercial.mjs` — e2e del SLICE 23
  de ENTRE-TEMPORADAS (la ESCALA COMERCIAL CRECIENTE, la vía 1b del
  relevo, 2026-12-14 — medición y diseño en §6 del documento con los
  instrumentos mide-comercial.mjs node sobre la evolution.js viva y
  mide-comercial-real.py sobre pcf7.db; 24/24 PASS, reproducible bit a
  bit entre corridas): el canal comercial del usuario crece con la
  reputación viva y el efecto estrella por comparecencia —
  commercialRound() = max(1, round((rep − 50) * 0.30 + n85 * 0.8 + n88
  * 0.8)) derivado en cada jornada de liga junto a la TV, cero estado
  nuevo. Verificación pre-registrada al pie de la letra: (1) exactitud
  del oráculo contra la derivación viva 3/3 jornadas en la T0 de élite
  — recomputando en vivo tras cada jornada porque el entrenamiento
  puede mover `med` intra-temporada (lección registrada: el oráculo no
  cachea expectativas); (2) suelo exacto de 1 por cirugía de club
  hundido; (3) efecto estrella inmediato (+2/jornada al firmar el crack
  de 90, control negativo con la media 84 bit a bit); (4) save/load bit
  a bit con la gramática del harness de grabación (tras page.reload se
  re-entra por [data-lmod="manager"] + [data-ps="load"]); (5) la arcada
  Atlético completa — Madrid farolillo a la plata: el canal cae solo a
  ×0.82 (11→9/jornada) mientras la TV se desploma a ×0.25 del slice 7,
  la ratio comercial/TV se INVIERTE de 0.46 a 1.50 en Segunda (la marca
  sostiene al grande cuando la élite se fue) y la vuelta en T+2 crece
  con la memoria del título (9→13/jornada) normalizando la ratio a
  0.54; (6) superficie: la línea «Ingresos comerciales» se pinta con su
  signo en la vista de Caja ([data-open="caja"]). OJO higiene
  documentada fuera del slice: smoke-carrera arrastra un FAIL
  PREEXISTENTE en «presupuesto sin escalar correctamente» — verificado
  en HEAD bit a bit idéntico (1248 con y sin el slice)— porque su
  oráculo de la era del slice 4 lee la fuerza viva de DATA.teams cuando
  el diseño cerrado del slice 19 manda que la economía se alimente del
  descriptor estático de la composición (que no comparece en DATA
  post-boot); su arreglo honesto quedó SALDADO el 2026-12-13 — el oráculo
  se reconstruyó contra el descriptor estático leído del pack
  semilla y el harness volvió a la batería (entrada propia
  abajo).
- `node tools/visual/smoke-carrera.mjs` — e2e del SLICE 4 de
  ENTRE-TEMPORADAS (el estado de carrera cruza la transición: caja
  arrastrada exacta, presupuesto escalado por posición, historial y
  palmarés con nombres crudos, careerId y anti-contaminación de saves,
  cierre en alemán). HIGIENE 2026-12-13 — la deuda documentada desde el
  slice 23 saldada: el oráculo del presupuesto escalado se reconstruyó
  contra el DESCRIPTOR ESTÁTICO de la composición leído del pack
  semilla en node (la resolución exacta de descMap: entry.teams
  primero, pack.segunda de red — congelado en la semilla para toda la
  carrera, no hace falta recomponer la cadena de composición) y no
  contra la fuerza viva de DATA.teams, que diverge del descriptor desde
  la primera transición por diseño cerrado del slice 19. Verificado el
  baseline 29/30 con el único FAIL de la deuda (1248 del motor contra
  1296 del oráculo viejo) y la cadena exacta: Madrid descriptor 79 →
  base 832 → ×1.5 campeón = 1248. El harness vuelve a la batería del
  tronco. OJO como siempre: el selector de temporada es un panel
  plegable — pulsar [data-ts="ypanel"] antes de elegir año.
- `node tools/visual/smoke-cesiones-compra-saliente.mjs` — e2e del
  SLICE 24 de ENTRE-TEMPORADAS (la OPCIÓN DE COMPRA EN LAS CESIONES
  SALIENTES del usuario, la dirección del propietario — la pieza más
  invasiva documentada en §6 del slice 21, 2026-12-14; medición y
  diseño en §6 del documento con los instrumentos
  mide-cesiones-compra-saliente.mjs node sobre la evolution.js viva y
  mide-cesiones-compra-saliente-real.py sobre pcf7.db en la
  perspectiva del propietario; 49/49 PASS, dos corridas con los
  valores de la pieza bit a bit): el destino ejerce la opción
  preacordada sobre el cedido que cuajó (loanfx +1 Y puerta hash
  |optex| al 40%), el jugador se queda en propiedad allí y el precio
  congelado entra en caja y presupuesto en el arranque — espejo
  simétrico de sign(). El arco se elige por ESCANEO PREVIO de
  semillas en node (las tres puertas componen ~6% por jugador; no
  todo club tiene sujeto natural): Real Zaragoza 2000/01 — Roberto
  Acuña (Q353234: copts 34 · fx +1 · optex 11) ejerce y se queda en
  el Real Murcia por 280; Gary Sundgren (Q1336530: copts 45 · fx −1 ·
  optex 32) es el control «no cuajó» natural. Verificación
  pre-registrada al pie de la letra: (1) la puerta hash |copts|
  exacta en la ventana — la opción comparece en los candidatos que la
  pasan y ninguno más— y el precio congelado exacto contra la
  recomputación independiente (marketPriceFlat replicada con hashStr
  *131, la gramática única expuesta en la API de packboot); (2) la
  cláusula visible en la superficie ANTES de aceptar — la protección
  es la decisión informada; (3) la marca loanOpt exacta en S.loanOut
  y horneada en payload.userLoans; (4) el ejercicio exacto: fuera de
  la plantilla y de userLoans, una sola venta factual en
  offseason.loanSales con precio y club, caja = career.money + precio
  al euro, presupuesto = startBudget + precio, línea de ledger
  factual, noticia del diario con el precio en presentación de época
  y la fila pintada con su signo en la vista de Caja; (5) los tres
  controles negativos vuelven EXACTOS contra la oráculo loanfx — fx
  −1 con opción (vuelve aunque el destino querría), fx +1 con puerta
  optex fallida sintético (vuelve porque el destino no se mueve),
  cesión seca sintética (el mundo pre-slice bit a bit)— y ningún
  retornado arrastra metadatos transitorios; (6) save/load bit a bit
  en los cuatro momentos; (7) i18n vivo de las cadenas en los 7
  idiomas. OJO harness: (a) la oráculo de retorno replica toPackShape
  y la career_phase del jugador real ES la del pack original cuando
  existe — la cirugía de edad de la elegibilidad no la toca (Sundgren
  veterano con edad operada desviaba 60 vs 66 hasta recomputar la
  fase desde el origen; el hermano nunca lo veía porque Raúl es joven
  natural); (b) los nombres sintéticos de los controles inyectados
  deben ser únicos — la colisión los hace indistinguibles en la
  conciliación; (c) la reproducibilidad es de la pieza, no de la caja
  arrastrada: el motor simula resultados con Math.random y la
  taquilla varía entre corridas — la exactitud se aserta por corrida
  (caja = arrastrada + precio al euro), no entre corridas.
- `node tools/visual/smoke-cesiones-conversion-ia.mjs` — e2e del
  SLICE 25 de ENTRE-TEMPORADAS (la CONVERSIÓN DE LAS CESIONES IA-IA
  de la composición, 2026-12-13; medición y diseño en §6 del documento
  con el instrumento `mide-cesiones-conversion-ia.mjs`; 67/67 y 60/60
  PASS, 0 errores JS, en las dos corridas finales posteriores a las
  aserciones de superficie — el conteo varía porque la cohorte viva de
  la corrida produjo 3 y 2 conversiones y cada convertido añade sus
  aserciones físicas; ambas son exactas contra la oráculo de su propia
  corrida): el club destino se queda en propiedad al chico cedido que
  cuajó mediante la puerta hash |cnvia| al 12% por jugador+destino+año
  de la cesión, como primer acto del mercado interior del verano del fin
  del préstamo. El arco es Real Madrid usuario 2000/01 con dos
  temporadas jugadas; el escaneo previo de semillas fija a Aldo Duscher
  (Deportivo→Villarreal, puerta 6) como sujeto robusto — comparece como
  conversión en 200/200 réplicas del estrés de digest— y a Yago Yao
  (puerta 17) como control negativo natural. Verificación
  pre-registrada: la conversión solo comparece en el verano del fin del
  préstamo (ausente en la T+1), count/top/precio exactos del payload
  (`loanConversions` con hasta dos individuales y price
  marketPriceFlat), transfers.count/volume la contabilizan como venta
  real sin duplicarla en transfers.top, presencia exactamente una vez
  en el índice ligero del destino con pos/med correctas, dorsal no
  duplicado en la plantilla real compuesta, protección contra reventa
  y re-cesión en el mismo verano, control negativo sin puerta intacto,
  unicidad del mundo sin el duplicado preexistente de la semilla,
  noticias agregada e individuales en el estado Y pintadas en la
  superficie real del diario, save/load bit a bit, determinismo node
  bit a bit e i18n vivo de las dos cadenas en los 7 idiomas. OJO
  instrumento: el runtime compacto guarda el qid dentro de id, no en
  p.qid; la primera versión del medidor dejaba mine vacío y el invierno
  medía un mundo demasiado permisivo. Las cifras del diseño son las del
  instrumento corregido, y el contrafactual pre-slice se reconstruye
  con puerta 0/ganchos sin mantener una copia vieja del motor.
- `node tools/visual/mide-cesiones-entrantes.mjs` — instrumento de
  medición del slice 17 (node sobre la evolution.js viva): para CADA
  club de la liga como usuario hipotético, la bolsa que comparecería
  con la gramática candidata — presión estructural por club y era,
  saturación del tope 2, cortes por potencial vs selección hash. NO es
  un smoke: es la evidencia del brazo D del diseño (docs/ENTRE-TEMPORADAS.md).
- `node tools/visual/smoke-invierno.mjs` — e2e del MERCADO DE INVIERNO
  (brazo C del §6 de ENTRE-TEMPORADAS implementado 2026-12-13
  madrugada; 50/50 PASS): ventana viva al cruzar la jornada
  ceil(ROUNDS/2) — llegadas externas reales del digest internacional
  con dedupe obligatorio por qid contra el mundo y bannedIds derivados
  de la plantilla viva del usuario, intra-liga minoritaria y cesiones
  cortas escalón abajo, todo escalado por era y con cuarentena total
  del usuario. La composición anual (evolveStep, primer acto) y la
  temporada viva consumen el MISMO paquete re-derivable: cargar una
  grabación anterior a la ventana la desaplica limpio, una posterior la
  reproduce bit a bit sin estado nuevo ni noticias duplicadas; el
  Pichichi del movido intra-liga queda partido en las dos claves
  club|short y la cosecha usa leaguePlayersForDigest (reinserta al
  movido en su origen solo para contar la temporada jugada). OJO:
  cualquier harness/instrumento de composición que llame a
  evolvePack/evolveStep DEBE pasar el digest internacional
  (`oracle-intl.mjs`, loadIntlByYearRange) — sin ese input la oráculo
  degrada legítimamente a solo intra-liga y diverge del mundo cableado.
  Control de verano: payload.offseason NO lleva noticias ni paquete de
  invierno (el invierno no es offseason).
- `node tools/visual/mide-invierno.mjs` — instrumento Monte Carlo del
  paquete de invierno en node (24/24): 10 ventanas La Liga 2000/01 con
  volúmenes en banda de era (7,6,3,8,5 era casa; 15,9,8,13,12 al madurar
  la era), externas 65.5% en la era casa (banda medida 60-75%), cesiones
  ~48.8% agregado, escalón abajo estricto 17/17, monotonía de entrada de
  externos en 10 ventanas, digest fusionado exacto (+1 origen/+1 destino
  envejecen como +2 único; +1/−1 compensan a 0) y control negativo sin
  digest degradando a solo intra-liga con volumen honesto.
- `node tools/visual/smoke-training-continuidad.mjs` — e2e del
  ENTRENAMIENTO ENTRE TEMPORADAS (slice 8 de entre-temporadas, 2026-12-11
  tarde V — diseño e inventario en docs/ENTRE-TEMPORADAS.md): control
  negativo en carrera nueva (training vacío), cirugía de cierre con
  valores exactos {cat,pts,mp} + entrada corrupta (categoría inválida) +
  baja quirúrgica de un asignado, transición con las asignaciones de los
  supervivientes cruzando BIT A BIT remapeadas a los ids nuevos (misma
  maquinaria de claves estables del slice 6), la del caído muerta en la
  captura, la corrupta validada fuera en la siembra, consumidor vivo
  (trainWeek progresa de verdad en la primera jornada de T+1 — pts al
  borde, cruce aritmético inevitable), pantalla Entrenamiento pintando
  el plan por el camino real (Alineación → pestaña), autoTraining sin
  pisar las cruzadas y segunda transición (no es de un solo uso). OJO:
  las SCREEN_VIEWS (entrenamiento, alineacion, tacticas…) son capas que
  cubren el desk — hay que cerrarlas ([data-action="close-screen"] o
  Escape) antes de navegar por el desk o el hit-test de playwright falla
  bajo la capa #screen; y `PCF.app.open` NO existe — la navegación real
  es siempre por clics DOM (los evaluates con guarda de harnesses
  antiguos son no-ops decorativos).
- `node tools/visual/smoke-contratos.mjs` — e2e de los CONTRATOS DE AÑOS
  de jugadores (slice 9 de entre-temporadas, 2026-12-12 tarde IV —
  petición expresa del usuario; diseño cerrado en
  docs/ENTRE-TEMPORADAS.md): asignación en bandas al arranque (veterano
  1-2, estrella 4-5, protegido 3-4, rotación 2-3 — la edad manda sobre
  la estrella) con el payload portándolos, la ficha de alineación
  pintando el AÑO en toda la plantilla (ya estaba cableada: lee
  p.contractEnd), fichaje y promoción firmando en el acto, INVARIANTE
  del congelado salarial (quien no expira cobra en T+1 y en T+2 BIT A
  BIT lo de T aunque la media evolucione — antes el sueldo se
  re-derivaba a mercado cada verano), expiración por cirugía con
  veredicto determinista reproducible (jugadores sintéticos con nombre
  elegido por tirada: hash(nombre+'|ctrx|'+año)%100 — tirada <5 con
  perfil prescindible garantiza salida libre, tirada >92 garantiza
  renovación porque el pct máximo es 85), renovación con año nuevo en
  banda y revalúo EXACTO a marketWage de la temporada nueva (el wage se
  borra al renovar y newState lo re-deriva), salida libre con baja y
  noticia, noticias del verano en el diario, migración de legados por
  las DOS vías (save/load con normalizeContracts y continueSeason con
  el contractEnd borrado antes del cierre) y segunda transición (no es
  de un solo uso). OJO harness: los nombres viajan por displayName
  (apellido en mayúsculas) en noticias y payload — comparar insensible
  a caso; y el jugador de salida NO puede ser veterano de verdad (34+)
  porque la retirada del verano manda sobre el contrato y la salida
  nunca se produciría — precedencia por diseño.
- `node tools/visual/smoke-renovaciones.mjs` — e2e de la RENOVACIÓN DE
  CONTRATOS COMO DECISIÓN DEL JUGADOR (slice 14 de entre-temporadas,
  2026-12-13 madrugada III; diseño en docs/ENTRE-TEMPORADAS.md): control
  negativo fuera de último año, columna Contrato y noticia factual de
  pretemporada, vista previa exacta con decimales de duración/sueldo/
  delta, firma EN VIVO con nómina movida, aceptación y rechazo por
  nombres sintéticos elegidos con la tirada `|rnw-dec|`, rechazo sparse
  `contractRefusal` que FUERZA la salida libre en la transición aunque
  `|ctrx|` renueve, no-ofertado pasivo revaluado como en el slice 9,
  empleados con renovación manual exacta (la extensión empieza tras el
  año en curso), «no renovar» reversible con salida libre sin
  indemnización y vacante, automática determinista `|ernw|` revaluada,
  save/load bit a bit e i18n vivo en los 7 idiomas. Incluye el control
  fino de transporte de potencial: Carles Puyol 2000/01 (22 años, med
  83/pot 88) debe llegar del mercado a la plantilla con el techo real y
  previsualizar la misma duración que la gramática del verano. OJO
  harness: el verano 1 no produce volumen natural — cirugía de
  contractEnd/contractYears como smoke-contratos; el exitPct pasivo tiene
  un 2% irreducible, así que «el veredicto renueva» se controla por la
  tirada `|ctrx|` reproducida, no exigiendo pct 0; y hay que fijar
  age/retireAt de los empleados quirúrgicos o una retirada legítima puede
  preceder a la renovación y hacer flaky la prueba.
- `node tools/visual/smoke-reputacion.mjs` — e2e del SLICE 15 de
  ENTRE-TEMPORADAS: los consumidores reales de la reputación derivada
  (2026-12-13 madrugada V). Oráculo node cableada al pack real (T0:
  Deportivo 80.04 / Madrid 76.09 / Osasuna 57.00 — el ascendido sin pp
  degrada a reputación = plantilla exacta), posPrev transportado al
  payload síncrono, reputación viva T0 bit-exacta en el arranque real,
  repOrigen en las cuatro especies del mercado (doméstica/scout/
  inferior/internacional con la fuerza del digest regenerado), crack
  cerrado al chico (pct 3) y abierto al proyecto coronado (pct 88),
  tirada `|sign-dec|` determinista reproducible, fichajes sintéticos
  barridos en los dos signos por la vía real de sign() con rechazo
  persistido en signRefused sin re-intento ni cobro, ojeo inferior con
  la misma regla, degradación honesta de la entrada sin repOrigen (med
  99 que firma como siempre), memoria inyectada en runtime moviendo la
  reputación en los dos signos (coronado 82.1 / fracaso 66.6, mercado
  del crack 18%→81%) sin persistir nada nuevo, modulación de renovación
  con flip conductual por semilla (acepta sin factor, rechaza con ×2),
  renewalInfo integrando el factor vivo, retrocompatibilidad del slice
  14 bit a bit sin factor (200/200), save/load re-derivado idéntico con
  las negativas cruzando, UI de mercado con «no quiere venir» y botón
  muerto, pantalla de club con desglose plantilla/memoria/títulos y
  microcopia T0, i18n vivo de las 14 cadenas en los 7 idiomas. OJO —
  PATRÓN SISTÉMICO desde este slice: el mercado ya no es un catálogo
  mudo y cualquier harness que fiche puede cruzarse con una negativa
  determinista; el patrón honesto es barrer la agenda contra la misma
  gramática que consume sign() (`REP.signRoll(id, año) <
  REP.signPct(rep, repOrigen, med)` — las entradas sin repOrigen
  aceptan siempre) y fichar la entrada que ACEPTA, porque la pieza
  medida en esos harnesses es la del fichaje aceptado, no la voluntad.
  Aplicado en smoke-contratos/grabacion/mercado/staff-f33/staff-f34/
  entretemporada-cantera/cantera-regen — copiarlo en todo harness
  futuro que fiche. OJO harness: las entradas sintéticas del mercado se
  barren por id contra la gramática con la reputación viva del momento
  — los fichajes fuertes SUBEN la reputación (la plantilla manda) y la
  T0 solo vale antes de fichar.
- `node tools/visual/smoke-mercado.mjs` — e2e del MERCADO de fichajes
  vivo (reescritura 2026-12-13 de la deuda de harness preexistente: el
  contrato viejo esperaba 12 fichas de fábrica y dinero exacto de lista,
  pero el mercado actual son 32 entradas y el precio real lleva el
  descuento ALEATORIO del director deportivo de migrateOrInit — la
  economía exacta se verifica contra transferPrice() del motor, nunca
  contra el precio de lista). Tres secciones: A) estructura del arranque
  Madrid 2000/01 (32 entradas únicas = base 12 med≥68 ordenada con
  topes POR≤2/resto≤4 + bolsa de ojeo 12 con cuotas de especie EXACTAS
  extra 3/joven 3/raro 2/veterano 2/inferior 2 + internacional 8;
  unicidad club-agnóstica de qids; cuarentena del club del usuario;
  clubes domésticos resolviendo a equipos aliaseados de la liga; banda
  determinista de la fórmula plana por entrada; modal pintando
  EXACTAMENTE visibleTransfers con habilitadas==asequibles por
  transferPrice y pie «sin rastrear» con la cifra; fichaje real por UI
  con economía exacta contra transferPrice, ledger, noticia, contractEnd
  y persistencia por «Cargar liga»), B) horquilla del club pobre
  (Numancia: presupuesto muy por debajo del Madrid, ≥1 asequible a
  precio de LISTA — garantía determinista sin descuento —, mayoría del
  catálogo cerrada a lista, menos puertas que el rico) y C) la PRUEBA
  VIVA del mercado post-mercado-interior: transición a 2001/02 sin
  fichajes del usuario, y TODA entrada doméstica real (t-Q*) del
  mercado re-derivado está en el club que la oráculo en node dice con
  posición y media EXACTAS (22 entradas auditadas — un traspasado no
  puede salir como si siguiera en su club viejo), control explícito de
  movidos del verano presentes en el mercado (club destino, nunca
  origen; en la práctica sale vacuo porque los movidos med 68-78 no
  entran en el top del catálogo — la pertenencia cableada es la prueba
  fuerte no vacua), mercado divergente del arranque y unicidad en T+1.
  OJO harness: el staff inicial nace en migrateOrInit con calidad
  aleatoria por arranque — la visibilidad de la bolsa (12 base + 4-7
  reveladas) y el descuento varían entre pasadas; los chequeos de
  economía exacta usan transferPrice() medido EN VIVO antes de firmar,
  lo que los hace deterministas dentro de cada arranque. Los sintéticos
  de ascendidos (t-pro*) no alcanzan el mercado en T+1 de La Liga
  2000/01 (conteo informativo, sus medias quedan bajo el umbral).

## Marco del escenario (2026-12-06, corregido 2026-12-10 y 2026-12-11)

El escenario del MANAGER es fijo 1440×900 con escala uniforme; el hueco
lateral lo rellena el estadio (img/estadio-inicio.webp, foto única en todo)
integrado SIN corte duro: penumbra en capas en .stage (box-shadow
escalonado), veladura radial centrada en .backdrop, y pluma interior de
96 px en .stage__beams (bajo el contenido). En fluido las plumas se
desactivan. NO ensanchar --stage-w ni recomponer layouts del manager al
ancho de ventana: la composición de ancho variable del MANAGER está
descartada por el usuario.

El LAUNCHER también es marco fijo: la composición panorámica fluida
(segunda época, 2026-12-11) fue RECHAZADA por el usuario ese mismo día
(«en ningún sitio», revertida en b61de96) — --lp-w queda clavado al
ancho de diseño (1440) en fitStage para todo el juego. La línea de la
panorámica está CERRADA por decisión expresa: no reabrirla en el
launcher ni en ninguna pantalla salvo petición nueva del usuario. Lo que
sobrevive como invariante guardado por smoke-panoramica.mjs (harness
invertido 2026-12-13 — antes verificaba la feature revertida): NADA se
estira — tarjetas 373×172, centro 1160, raíles 108 y panel conservan su
medida de diseño al píxel a cualquier resolución, los raíles quedan
anclados a 22px dentro del marco fijo, el pie no crece con la ventana y
el modo móvil fluido sigue intacto.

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
  (`potential_source: 'sofifa'`, ~46k juveniles). El resto usa la heurística
  CALIBRADA (ladrillo 2026-12-06, análisis en artifacts/analysis/calib_*.py):
  ya no manda el ratio de apps/año (no discriminaba nivel: mediana 86 vs 70
  real, MAE 15.7) sino la evidencia de nivel real de carrera — caps absolutos
  validados por carrera en liga top5, años en L1 top5/resto (club_season +
  competition.level), caps sub-21, evidencia negativa de ventana FIFA sin
  cobertura — con techos duros 74/80/86 según la fuerza de la señal (MAE 4.6,
  sesgo +0.7 sobre los 45.8k con join). Distribución resultante de los
  heurísticos: mediana 70, p95 74, max práctico 79 — sin cola de mediocres
  inflados; el contrato de tests lo bloquea (heurística ≤ 80 en el pack).
  Límite honesto: leyendas pre-2004 sin cobertura quedan como "muy buenos"
  (78-79), indistinguibles de internacionales corrientes sin datos FIFA.
- Medias REALES FIFA/FC (ladrillos SoFIFA + FIFA Index + FC 24+ 2026-12-06):
  fuentes y descarga exacta en `tools/db/SOFIFA_FUENTE.md` (espejo HuggingFace
  del dataset de Kaggle, FIFA 15-23, + scrape de fifaindex.com vía
  lbenz730/fifa_model, FIFA 05-20, + fuente 3 FC 24-26 en tres ficheros a
  `artifacts/fc24plus/`; todo gitignored). `sofifa_import.py` fusiona las
  fuentes en un índice multi-fuente: los player_id son los de EA en TODAS
  las fuentes (mismo espacio, fusión exacta por pid — continúa estable en
  FC 24+: Messi 158023, Yamal 277643), las 6 categorías se derivan de los
  atributos detallados en versiones viejas y el potential ausente (FIFA
  Index y FC 25) se estima con el pico real de carrera para jóvenes.
  Cobertura DIRECTA continua 2004/05-2025/26 (78.3k jugadores, 324k
  mediciones); join La Liga 96-99% con 79-91% directas en 2006/07-2013/14;
  2000/01-2003/04 extrapola a lo sumo 4 temporadas y 2026/27+ extrapola
  desde FC 26. La curva de carrera empírica es por deltas intra-jugador y
  va separada por CAMPO y PORTEROS (estos con pico a los 32-33 y declive
  ~0.5/año — anclas corregidas por sesgo de supervivencia: -1/año post-29
  en campo, -0.5 post-33 en porteros). La extrapolación es MULTI-MEDICIÓN:
  promedio de lo que cada medición implica en la edad objetivo ponderado
  por 1/(distancia+1)² — antes solo usaba la más cercana y quedaba a merced
  de sobrevaloraciones individuales de las versiones viejas. Límite
  conocido: maduradores tempranos (Raúl, Owen) algo infravalorados en
  pre-pico. Join por dob+solape de tokens con cascada nombre exacto/
  subconjunto/apodo/dob_cercano (mismo año-mes: absorbe errores de días,
  p.ej. Ronaldo 18 vs 22 de septiembre)/dob+translit (ladrillo 2026-12-06:
  dob EXACTA + dos pares de tokens disjuntos con similitud de transliteración
  tras plegado cirílico/eslavo — `fold('shevchenko')='sevcenko'` —, mejor
  ≥0.8 y segundo ≥0.7, candidato único en la fecha; rescata las
  romanizaciones sin solape exacto tipo Ševčenko/Shevchenko: 850 joins
  recuperados globalmente, +sheva/husin/berezutski reales en RUS/UKR/GRC;
  diseño, control negativo anti-FP —ratio FP/verdadero ~0.05 con la regla
  de dos pares vs ~1.7 con un par— y límites en
  artifacts/analysis/translit_diseno.md); informe en
  `tools/db/sofifa_link_report.json`. Sin cobertura cae la heurística v6
  marcada `attributes_source: 'heuristica'` (vs 'sofifa'/'sofifa_curva').
  Límites FC 24+: FC 25 no trae potential en la fuente de
  lanzamiento, pero el slice I.9 (2026-12-12 noche) lo rescata MEDIDO de
  los scans solidespoke de fin de ciclo (`solidespoke_fc25.csv` julio-2024
  y `solidespoke_fc25_june.csv` junio-2025, en artifacts/fc24plus):
  10454 mediciones v25 con pot real — solo margen genuino pot>ovr, la
  guarda de esclavitud excluye pot=ovr porque es el ovr revisado de fin de
  temporada replicado, no evidencia de techo (trampa documentada en
  ROADMAP I.9; los veteranos quedan en pot=media por convención EA) — y
  dob para 623 de los 857 pids sin fecha (activa la capa dob del join).
  NUNCA se importa el overall_rating de los scans (fin de ciclo = forma
  de temporada, rompería el ancla de lanzamiento). El residuo sin pot
  v25 sigue en la maquinaria de estimación (conservador ~pico de carrera
  para censuradas, evidencia vecina I.8).
  El slice I.11 (2026-12-12 noche III) fusiona internamente los pids
  DUPLICADOS de la misma persona (artefacto ASCII/unicode tipo 'Ivica
  Olic'/'Ivica Olić' v5/v6+): `_merge_duplicate_identities()` corre al
  final de load_index antes de construir índices, por evidencia múltiple
  medida en censo (dob exacta real no-02-29 + identidad de pila
  fold/subset/translit-fuerte + vetos de carreras paralelas — los gemelos
  da Silva/Romero son el control permanente de NO-fusión); 164 grupos,
  los nombres absorbidos sobreviven como aliases indexados, jamás se
  inventan mediciones. Efecto medido: `ambiguo_nombre` -561 filas, join
  global 78.4%, cero regresión. Diseño, trampas rechazadas (canal sin-dob,
  primer token solo, dobles nombres compuestos) y verificación en ROADMAP
  I.11; verificador reproducible `tools/db/verificar_identidades_i11.py`
  (reconstruye el pre-I.11 con PCF_NO_DUPMERGE=1 en memoria).
- Calidad de plantillas (ladrillo 2026-12-06, spec ROADMAP tras probar el
  usuario el Madrid 00/01): `import_enriched.py` v3 recorta las plantillas
  template de Wikipedia (tragaban a cualquiera con 1 aparición: Madrid 34 →
  24 reales). Fuente clave: tabla `stat_club` de OpenFootballBase (apps/goles
  POR TEMPORADA y club, 950k filas desde 1983, con huecos: una fila ausente
  no es un 0, un 0 explícito sí). Reglas: fuera 0-2 apps reales probadas
  salvo veterano con ≥25 apps en la etapa del club (Illgner 00/01: 0 minutos
  pero se queda como tercer portero en retirada); fuera juveniles sin etapa
  de primer equipo solapada (Tote/Sestelo/Corrales: su ficha era del filial);
  techo 26 por minutos, suelo 18, mínimo 2 porteros; si nadie en la plantilla
  tiene evidencia no se recorta (ligas pobres). El join de stats ya no
  depende del título canónico del club: `career` se indexa por player_qid y
  el club solo desempata (cubre traspasos de invierno); cobertura template
  84.5% → 94.1%. `career_stats.apps_per_year` es la MEJOR evidencia en la
  misma unidad (partidos de liga de la temporada > media de la etapa > pico
  de carrera). El delta por nivel de club en `generate_attributes.py` ya no
  es aditivo plano (inflaba don nadies: Corrales 82): con bonus positivo
  amplifica la señal propia (×(1+delta/20), clamp ±8), con bonus ≤0 el club
  no empuja, sin datos solo delta×0.3. Si cambia la composición de plantillas
  hay que rehacer ANTES `squads_enriched.json`: `python tools/db/import_enriched.py`
  (no está en regen_calib.cmd).
- Escala FIFA 05/06 INFLADA: CORREGIDO (2026-12-06). FIFA05/06 comparten un
  estiramiento de escala exclusivo de esas versiones (FIFA 07-15 ya son
  escala moderna consistente: fronteras QQ planas — no se tocan). Remap
  lineal real = 0.82·(viejo−72)+72 aplicado en `sofifa_import.py` al cargar
  FIFA Index, a overall Y atributos; coeficientes medidos por exceso de delta
  intra-jugador en la frontera F06→F07 (~0 en 72-77, −4.5 en 91+); evidencia
  completa en el docstring de REMAP_ESCALA y scripts en artifacts/analysis/.
  Verificado en vivo: Makélélé 93→86, César 86→78, Casillas 86→79, Figo 88
  top clara del Madrid 00/01 (detalle en ROADMAP). Límite: error residual
  posible de ~1 punto en la cola 94+ de FIFA05.
- Cadena de regeneración completa: `python tools/db/export_positions.py`
  (llena la caché de CSVs la primera vez) → `youth_intake.py` (solo si
  cambia el modelo de cantera) → `generate_attributes.py` → `export_all.py`
  → `export_game.py` (ver tools/db/regen_calib.cmd). La cantera, los hechos
  de carrera y los hechos de club se reinyectan solos al final
  (export_youth/export_facts/export_club_facts/export_coaches/export_rivals/
  export_positions se invocan desde export_all y export_game —positions solo
  lee caché en la cadena—; export_all reescribe los packs y los borra, por
  eso van en cadena).
- Perfiles de jugador (ladrillo 2026-12-06, spec ROADMAP): `export_facts.py`
  inyecta en los packs la clave `f` por jugador — hechos de carrera
  estructurados, idioma-neutros y YA FILTRADOS AL PASADO de la temporada
  (j=año llegada, hg0=canterano, ha/hg=liga en el club, ca/cg=liga en
  carrera, pa/pg=temporada anterior, pcl=club de procedencia reciente).
  Híbrido anti-huecos: totales = max(suma de filas stat_club, prorrateo de
  etapas career) porque stat_club no cubre los 90 en Europa; pa/pg solo de
  filas exactas. NUNCA viaja texto en el pack: `public/js/perfil.js` compone
  la descripción online con plantillas del i18n (8 idiomas: es+it/fr/de/pl/
  ru/ja/zh — no hay inglés). Las filas de Plantilla abren la ficha
  (SECTIONS.ficha en app.js); packboot.derive() hace pasar f/age/nat al
  payload y league.sign() los copia a los fichajes. Los clubes de
  procedencia se aliasean con packboot.alias (CLUB_OVERRIDES ampliado con
  variantes career: 'Barcelona'→'FC Barsalona'…). Contrato anti-spoilers en
  tests/seasonPack.test.ts.
- Perfiles de EQUIPO (ladrillo 2026-12-06, segunda mitad del spec):
  `export_club_facts.py` inyecta la clave `cf` por club — fy (fundación),
  nick (apodo real, cobertura baja ~300 clubes), t (palmarés previo:
  [año, comp, cat l1/l2/cp/eu/wc]), gd (época dorada: mejor ventana de 10
  años con ≥3 títulos no-l2), cn (nombre oficial de cada competición).
  Fuentes club/winner/competition de OpenFootballBase (winner cubre 118
  competiciones desde 1871; NO hizo falta Wikidata). Solo títulos con
  season_start < inicio (la liga en curso nunca aparece ganada). Online:
  perfil.describeClub() compone con plantillas i18n; packboot.feedDB pasa
  fy/nick a la raíz del club y cf.t/gd/cn al slot de temporada; la ficha
  vive en la Base de datos (database.js: bloque "Historia del club" +
  palmarés real en su vista). La bio NUNCA usa los datos inventados del
  interruptor demo. Límites: la ciudad no se usa (fuente sucia: 'Barcelone',
  'Ibaigane Palace'); el apodo solo se cita si la fuente lo trae.
- Colores de clubes: curación manual en tools/db/club_colors.py (ampliar allí)
  + hash determinista para el resto.
- Entrenadores históricos: RESUELTO y verificado e2e (smoke-entrenador,
  2026-12-06). export_coaches inyecta `ch` por club-temporada (cobertura
  parcial: 12/20 en La Liga 00/01; cuando no hay etapa solapada el campo
  no aparece). Límites: `bd`/`bp` ausentes en buena parte de perfiles
  (coach_profile trae la fila pero sin fecha parseada — p.ej. Del Bosque;
  upstream no la extrajo); la ficha muestra nacionalidad como código de
  bandera en crudo ('es'). Fotos: RESUELTO como almacén patrimonial
  (ladrillo harvester de entrenadores 2026-12-06, ver abajo).
- Estadios: fotos reales en harvest (public/media/estadios/*.webp, ver
  ROADMAP); el nombre del estadio viene en el pack cuando la fuente lo trae.
- Copa/UEFA: RESUELTO y verificado e2e (smoke-copa, 2026-12-06). El motor
  sortea contra los clubes REALES de segunda del pack (16 en La Liga 00/01,
  Atlético incluido) y contra los mejores de otras ligas europeas del
  registro en UEFA (tiers por cuantil de fuerza).
- Inflación heurística trans-liga: RESUELTO (ladrillo puente trans-liga
  2026-12-06, diseño y mediciones en artifacts/analysis/puente_transliga_diseno.md
  y _verificacion.md). El problema medido: base 75 (prime) + bonus
  titularidad +12/+18 no discriminaba la fuerza de la liga — CSKA 94 y
  Anzhi 91 por encima de Juventus 83 en la bolsa UEFA 2000/01. Hallazgo
  central del análisis: la inflación es GLOBAL (+9-11 incluso en big5) y
  graduada por liga (+12-17 en menores); los puentes literales trans-liga
  son escasísimos (0-10/liga en 2000/01) pero los ANCLAS (jugadores con
  cobertura FIFA presentes en la propia liga-temporada) son abundantes
  (63 en RUS-00) — misma idea con evidencia suficiente. Implementación en
  generate_attributes.py (pasada 1.5): para cada ancla se mide el delta
  entre lo que la heurística le habría dado y su media real; la mediana
  con shrinkage jerárquico (ventana ±2 de la liga → global de la temporada)
  es el shift que se resta de la base heurística (clamp [-2,+18]), y un
  TECHO DINÁMICO acota la media heurística a max_ancla+3 con ≥10 anclas
  (el shift corrige el nivel pero no la cola: la amplificación del bonus
  en el club dominante escapaba — Demet'radze 85 en UKR-00). El shift es
  constante por liga-temporada: orden y spread internos intactos; sofifa/
  sofifa_curva nunca se tocan; el potencial hereda el mismo shift.
  Alternativas evaluadas con MAE sobre anclas: shift 4.50 vs regresión
  3.79 vs zmatch 4.41 vs sin corregir 13.29 (resto de ligas) — ganó el
  shift porque la regresión comprime la cola por artefacto de la curva
  retro (el mejor titular de Rusia habría quedado en 74 cuando la
  evidencia dice 78-82). Verificado: RUS-00 top5 heurísticos [94,94,94,
  92,92] → [81,80,80,78,78]; bolsa UEFA 2000/01 Juventus 83/ManUtd 81/
  Madrid 79 t4, CSKA 67 y Anzhi 65 en tier 2 (honesto: el CSKA 2000/01
  fue 7º en Rusia; el "70-80" de la spec era estimación sin medir — la
  medición dice que ningún jugador ruso de 2000/01 supera 80 real);
  big5 intacto (Madrid 79, Juventus 83, Lazio 81 exactos); gaps
  max_heur−max_ancla ≤+3 en las 979 liga-temporadas evaluadas (antes
  113 superaban +3, hasta +12). Contrato en tests/seasonPack.test.ts.
  Límites honestos documentados en el diseño: anclas retro son curva
  comprimida (corrección conservadora), heurísticos big5 son los
  retirados pre-FIFA (Overmars 93→83, correcto en promedio), y el join
  por transliteración cirílica falla en estrellas (Ševčenko/Demet'radze
  salen heurísticos — ladrillo pendiente de join por apodos transliterados,
  no de este pipeline). Vía (c) apps imposibles MEDIDA y descartada como
  causa: solo 0.3% ≥35 y 4.8% ≥25 en menores (vs 12.3% en big5); la
  inflación era estructural de base+bonus, no de datos de minutos.
- Tramo 1985/86-1999/2000: sondeo de alternativas CERRADO (2026-12-06):
  los parquets NO sirven — squad arranca en 2000/01 (0 filas pre-2000),
  club_season igual, y la reconstrucción por career es inviable: solo 2551
  jugadores con etapas pre-1992 y faltan las leyendas (Butragueño, Hugo
  Sánchez y Míchel NO están ni en la tabla career; Madrid 90/91 rendiría
  13 jugadores sin ellos). La única vía sigue siendo la extracción de
  artículos de temporada de Wikipedia (igual que hace OpenFootballBase
  post-2000): a la espera de WDQS (429 en su momento); la extracción está
  preparada (tools/db/temporadas_manifest_pre2000.json).
- Posiciones de liga históricas (ladrillo positions 2026-12-06):
  `export_positions.py` inyecta la clave `pp` por club — posición final de
  la temporada ANTERIOR en su liga (recién ascendidos sin pp: su puesto en
  segunda no vale). Fuente: CSVs de football-data.co.uk (resultados completos
  desde 1993/94 de ENG/ESP/ITA/DEU/FRA/NLD/BEL/PRT/TUR/GRC/SCO) cacheados en
  artifacts/positions/fd_csv/; clasificación calculada con desempate por liga
  (cara a cara en ESP/ITA/PRT/TUR/GRC, DG general en el resto). Join de
  nombres por variantes de la tabla club + alias manual curado (FD_ALIAS).
  Calidad del join (ladrillo 2026-12-07): el matcher se construye POR
  TEMPORADA OBJETIVO (solo clubes del pack que recibe el pp) — la ambigüedad
  entre entidades de épocas distintas desaparece por construcción —, los
  alias admiten LISTA de candidatos para identidades que cambian de entidad
  ('Belenenses' = CF Os Belenenses pre-2018 y B-SAD después; 'Mouscron' =
  Excelsior pre-2010 y Excel después; 'Oftasspor'/'Hacettepespor' = Hacettepe;
  'Waasland-Beveren' cae en SK Beveren por la ficción del pack — el club real
  nunca aparece), y el parser acepta las columnas HT/AT de los CSV griegos
  2000-2005 (antes leía 0 partidos: media década sin pp en GRC). Auditoría
  bloqueada en tests: 0 supervivientes sin pp en las 11 ligas × 27 temporadas;
  los huecos de numeración restantes en las grandes son descensos legítimos
  comprobados contra las tablas (playoff Reggina/Atalanta/Bologna, Juve
  Calciopoli, Elche administrativo). El informe unresolved es ruidoso a
  propósito: los packs incompletos no contienen a todos los clubes reales y
  esos nombres no resuelven — no necesitan pp. El puente packboot.feedDB
  pasa pp → pos_prev y database.js ordena con él. Límites: deducciones de
  puntos administrativas no se reflejan; ligas con playoff final (BEL desde
  2009/10, GRC algunos años) pueden desviarse en puestos medios — es
  cosmético, solo ordena la lista. Ligas sin cobertura (UKR/CZE/HRV/SRB y
  menores) simplemente no llevan pp.
- Posiciones alternativas pf2 (ladrillo pf2 2026-12-06, tope ampliado a 3
  el 2026-12-07 — máximo real de FC26, caso Diomande LM,RM,ST,LW —,
  verificado e2e con smoke-pf2.mjs): `generate_attributes.pos_secundarias`
  extrae hasta 3 demarcaciones finas secundarias REALES de la lista de
  posiciones de la misma medición FIFA elegida (sofifa_import conserva ahora
  `plist` completa en las tres fuentes: comas en esquema SoFIFA/FC24/26,
  barras en FIFA Index). Array de strings (nunca texto suelto), mismo
  colapso lateral que pf, sin ruido SUB/RES, disjunto de pf, dedup tras
  colapso, máximo 3. SIN INVENTAR:
  solo jugadores sofifa/sofifa_curva, y solo si la fuente trae más de una
  posición — la era 2024/25 queda casi vacía (5% de cubiertos) porque la
  fuente FC 25 publica UNA posición por jugador (correcto según spec); el
  resto de eras 56-84%. El colapso lateral se completó con evidencia de
  transiciones mismo-jugador a primarias modernas: L/RCAM→CAM, L/RCDM→CDM,
  LF/RF→CF, LWM→LM, RWM→RM; LAM/RAM NO se colapsan a propósito (son banda
  atacante sin equivalente limpio: centrar a Cristiano 2010/11 de LAM→CAM
  empeoraba la fina frente al RW correcto por la preferida). La UI consume
  pfList en database.js (ficha de jugador, caption con ' / '); packboot
  .feedDB ya propagaba pf2 al slot de temporada. OJO: derive() NO lleva
  pf/pf2 al payload de arranque (PCF.DATA.squad) — si alguna pantalla de
  táctica los quiere es decisión de la sesión de frontend.
- Honestidad de posiciones finas (ladrillo 2026-12-07, verificado e2e con
  smoke-pf2.mjs): `generate_attributes.pos_fina` devuelve None sin evidencia
  FIFA real y la clave pf NO se emite en el pack — antes el fallback
  POR→GK/DEF→CB/MED→CM/DEL→ST rellenaba siempre y un CB inferido era
  indistinguishable de un RB medido. Al ser el fallback función pura de la
  gruesa (que ya está en el pack) no se pierde información, y database.js
  ya caía a la demarcación gruesa honesta con pf ausente (pfChips/pitchArt),
  así que no hizo falta tocar frontend. pf2 solo existe con primaria
  evidenciada. Medición post-regen La Liga 2000/01: 298/401 con pf (99.7%
  de los cubiertos; solo 1 medición con posiciones de ruido se queda sin
  fina), coherencia gruesa/fina real 88.6% entre evidenciados; global 80%
  con pf evidenciada. Contrato duro en tests: heurístico NUNCA lleva pf,
  pf2 implica pf. OJO SQLite: build_sqlite lee pf de los packs con .get —
  tolera la ausencia, pero pcf7.db hay que reconstruirla tras cada regen
  (sesión SQLite).
- Imágenes de estadio (ladrillo stadiums 2026-12-06): `harvest_stadiums.py`
  cosecha fotos libres de Wikimedia Commons para cada estadio de los packs
  (deduplicado nombre+ciudad, ~1560) a public/media/estadios/*.webp (~800px)
  con licencias.jsonl. ALMACÉN PATRIMONIAL: no se usan en el juego mientras
  siga el modo anonimizado. Mismas normas que harvest_media (1 req/s global,
  backoff ante 429, reanudable, caché negativa en artifacts/media/
  estadios_miss.json). OJO Wikimedia 2025: thumbor solo genera anchos
  estándar (…250/330/500/960/1280…) y los ORIGINALES de upload.wm.o sufren
  429 persistente — el script deriva siempre miniaturas (la API ajusta sola
  a 960 lo grande; lo pequeño se deriva al estándar inferior). FIX CDN
  portado de harvest_coaches 2026-12-07: todo se descarga del host
  thumb.wikimedia.org vía cdn_url() (upload.wm.o penaliza también las
  miniaturas a ráfagas con Retry-After: 600 — congelaba cada tanda tras
  4-35 fotos; con el fix ~40+/tanda y err=0) y Retry-After >120s es fallo
  de pasada, no espera. Validación anti falsos positivos: todos los tokens
  significativos del nombre deben aparecer en el título del fichero; mejor
  hueco que foto equivocada. Límite conocido medido 2026-12-07: el fallback
  sin ciudad puede cruzar estadios homónimos de ciudades distintas
  (caso: Orășenesc Rîbnița con foto de Mioveni) — mejora pendiente:
  exigir ciudad cuando el pack la tiene.
  AUDITORÍA FP + PURGAS (ladrillo 2026-12-07, tools/db/audit_estadios.py
  + purge_estadios.py + estadios_fp_informe.md): barrido offline con
  señales de ciudad ajena en posición de evidencia (paréntesis/coma/cola),
  contexto de partido filtrado, plegado de exónimos por esqueleto
  consonántico y supresión metro <50 km por centroides upstream. Purgas
  ejecutadas: piso 1 (5 FP probados) + piso 2 (9 FP verificados a ojo);
  harvester endurecido (exigir ciudad en homónimos, rechazo de ciudad
  ajena posicional, BAD_TITLE += illustration/signage/maquette/footpath,
  rechazo de títulos de partido sin palabra-recinto, recall con ciudad
  en la query, pieza 2 recosecha 2026-12-07: nombres TODO-genéricos
  ex-soviéticos — EXSOVIET_GENERIC en stadium_geo.py — exigen ciudad
  propia siempre; pieza 3: plegado de exónimos con 'y' vocal y geminadas
  colapsadas) — batería durable test_stadium_harvest.py (29 casos).
  LISTA NEGRA anti-bucle (2026-12-07 noche): purge_estadios.py apunta
  cada par (nombre|ciudad, commons_title) en
  artifacts/media/estadios_fp_titles.json y el harvester veta esos pares
  — sin ella la recosecha re-traía la MISMA foto FP cuando el título no
  delataba ciudad (Mandala krida). ABSUELTOS documentados que seguirán
  saliendo como sospechosos en el informe automático y NO se purgan:
  bg-stadium__thailande (la foto ES el True BG Stadium; 'Melbourne' era
  el rival en pantalla), parc-des-sports__thonon-les-bains (el Parc des
  Sports de Annecy ES el recinto correcto: Evian TG jugó ahí 2010-2016)
  y los 22 supervivientes del piso 3 (groundshares de recinto único —
  Lazio/Formello, Al-Fayha/Al-Faisaly, Al-Gharafa/Umm Salal, Zamalek,
  IDV, Kifisia, Sevan, Hà Tĩnh — y correctos verificados: lista exacta
  en ROADMAP). PISO 3 EJECUTADO (2026-12-07 noche): 21 FP purgados de
  los 43 SOSPECHOSO_ALTO con evidencia de coords/categorías/USO GLOBAL
  (prop=globalusage: qué artículos ilustra el fichero — la mejor prueba
  de titularidad cuando el título es mudo). FRENTE DE AUDITORÍA DE
  ESTADIOS CERRADO — no re-auditar salvo cosecha nueva. Detalle y
  agujeros estructurales en ROADMAP.
  COSECHA DRENADA (2026-12-07): 1560 estadios únicos = 1071 fotos (68.7%)
  + 489 miss confirmados en caché negativa, 0 pendientes — el driver de
  tandas se paró porque ya no tenía trabajo (NO relanzarlo salvo que se
  añadan estadios nuevos a los packs o se purgue la caché negativa con
  --reintentar). Índice regenerado al final de la cosecha: por_club=1149,
  exacto=1003, por_nombre=999. Inspección visual: Bernabéu y Bridge Meadow
  correctos.
  RECOSECHA MASIVA CERRADA (2026-12-07 madrugada): los 446 pendientes
  drenados (FIN limpio, 22 ok / 424 miss — el rabo pobre de Commons) y
  los 25 ok auditados a ojo AL COMPLETO (16 KEEP, 9 FP de la recosecha
  + 4 interurbanos de la colección = 13 purgados: licencias 1066→1053,
  índice por_club=1131). Patrones sistemáticos
  confirmados y documentados en ROADMAP: interurbano ex-soviético n=5/28
  (el dominante, ya tapado por la pieza 2), foto-evento n=2, proximidad
  geograph sin recinto n=2 (tapado con 'footpath'), ruinas/obras n=2 y
  el agujero residual SIN solución offline: la lista negra veta por
  título-exacto pero Commons tiene varios ficheros del mismo homónimo
  dominante equivocado (tivoli y mandala recosechados con OTRO fichero
  del mismo sitio vetado) — REGLA DURA permanente: todo ok nuevo del
  harvester de estadios se audita a ojo antes de darlo por bueno
  (python tools/db/audit_recosecha.py da la cola de pendientes). La
  caché negativa tiene ahora los 13 pares purgados: NO re-cosecharlos
  con --reintentar sin auditoría.
- Imágenes de entrenador (ladrillo harvester de entrenadores 2026-12-06):
  `harvest_coaches.py` + `harvest_coaches_driver.ps1` (tandas con timeout de
  7 min como estadios). Universo: ~2320 entrenadores únicos de los packs
  (clave `ch.q`). Fuentes — SOLO vías exactas por qid, sin búsqueda:
  (1) `coach_profile` de OpenFootballBase trae photo_url/página/licencia/
  autor ya resueltos (~1555 de los 2320, descarga directa sin API);
  (2) fallback Wikidata P18 por lotes de 50 + imageinfo para el resto
  (rendimiento bajo, ~2%: la tabla ya está sincronizada con P18).
  NO se usa búsqueda en Commons a diferencia de estadios — medido: las
  personas comparten nombre ("Víctor Muñoz" entrenador 1957 vs jugador
  selección 2026 pasan la regla de tokens) y una cara equivocada es mucho
  peor que un estadio equivocado; mejor hueco que foto equivocada.
  Salida: public/media/entrenadores/<qid>.webp (~330-400px q82, qid como
  nombre de fichero) + licencias.jsonl (file/source/license/author/coach/
  qid); caché negativa artifacts/media/coaches_miss.json. Escritura atómica
  tmp+rename (el driver mata el python cada 7 min: un corte a mitad de save
  dejaría webp truncada que la reanudación daría por buena). Atribución:
  si la fuente trae autor/licencia vacíos (~2%) se enriquece con imageinfo
  puntual en Commons; límite honesto — hay ficheros locales de enwiki con
  autor vacío hasta en su propia metadata (p.ej. Peter Vermes), el registro
  es entonces fiel a la fuente. ALMACÉN PATRIMONIAL: no se usan en el juego
  mientras siga el modo anonimizado (decisión del usuario pendiente, ver
  .devin/estado.md). Verificado: 9 entrenadores de La Liga 2000/01 (Del
  Bosque, Serra Ferrer, Cúper, Juande Ramos, Lotina, Esnal, Peiró, Aragonés,
  Txetxu Rojo) con inspección visual coherente — OJO alguna P18 no es foto
  de acción sino mural/ilustración del personaje cuando no hay foto libre
  (Esnal: mural de Mendizorroza; es la imagen que eligió Wikidata).
  Ritmo real ~4-5/min compartiendo Wikimedia con los otros harvesters;
  reanudable por diseño. HALLAZGO CRÍTICO (2026-12-07): upload.wikimedia.org
  penaliza por tasa con 429 y Retry-After: 600 — los 328 originales de la
  tabla (13%) y a ráfagas hasta las miniaturas; UN solo original en cabecera
  de cola quemaba la tanda entera (hasta 4×10 min de sleep por ítem). El
  host thumb.wikimedia.org sirve las mismas rutas de miniatura SIN esa
  penalización: `cdn_url()` normaliza todo a miniatura 330px en ese host y
  Retry-After >120s se trata como fallo de la pasada (no se duerme la tanda).
  Resolución P18 cacheada en artifacts/media/coaches_p18.json — sin ella
  cada tanda repetía ~100s de resolución de sus 420s de presupuesto.
  RAMA CERRADA (2026-12-07): cosecha completa — universo 2323 entrenadores
  únicos = 1593 webp + 730 miss (sin foto libre en Wikidata; la tabla ya
  estaba sincronizada con P18, el fallback apenas rinde). Cola 0: NO
  relanzar harvest_coaches salvo que aparezcan entrenadores nuevos en los
  packs (el harvester es reanudable: una pasada sin flags solo ataca la
  cola nueva). Auditoría visual de muestra 16/16 correctas sin FP de
  identidad (artifacts/media/coaches_auditoria.md): la vía exacta por qid
  sin búsqueda se confirma acertada; patrón anotado — entrenadores que
  fueron futbolistas suelen tener como única foto libre la de su etapa de
  jugador (Healy, Sabău), mismo límite honesto que el mural de Esnal.
- Integración de fotos de estadio (ladrillo mediaflag 2026-12-06, ACTIVADO
  por la factory F-24 el 2026-12-28 — respuesta 5 del usuario: «sí» a las
  fotos en Estadio y Base de datos): `public/js/mediaflag.js` es un script
  clásico enlazado en index.html y activo por defecto. Dos superficies
  cableadas por el renderer: la ficha de club de la Base de datos
  (database.js, `.db-stadium--foto` por club_qid) y el modal Estadio del
  manager (app.js `mountStadiumPhoto`, `.stadium-hero__foto` — el team.id
  del pack real ES el club_qid). Apagado manual sin UI:
  window.PCF_MEDIA_REAL = false o localStorage['pcf7-media-real'] = '0' —
  regla dura: apagado, nada cambia y queda el arte procedural. El índice
  `public/media/estadios/indice.json` lo regenera
  `python tools/db/export_stadium_index.py` (importa el slugify del propio
  harvester: paridad por construcción, verificada 702/702 en norm): por_club
  (club_qid→slug, vía exacta preferente) + exacto (nombre crudo→slug) +
  por_nombre (norm→slug), todo podado a ficheros existentes y vetando
  ambigüedades (mejor hueco que foto equivocada). OJO: el runtime NO tiene
  la ciudad del estadio en el payload — de ahí el índice en vez de recomputar
  slugs. mediaflag.js incluye un potenciador pasivo de demostración
  (MutationObserver que cambia el SVG de la ficha de club por la foto leyendo
  el nombre visible del estadio); la integración limpia por club_qid es del
  renderer. Verificado: Bernabéu real en la ficha de Real Madridejos 2000/01,
  fallback null para estadio inventado, auto-arranque por localStorage.
- i18n: el motor lleva su propio sistema completo; los textos generados desde
  datos (notas de fichajes) se dejan vacíos hasta tener plantillas localizadas.
  Las claves admiten sufijo de contexto invisible `::contexto` para homónimos
  reales (caso canónico `Defensa::fase` vs la posición `Defensa`): el sufijo
  nunca se pinta en español ni en fallback.

## SQLite: base de datos de verdad (ladrillo 2026-12-07)

`tools/db/build_sqlite.py` construye **`tools/db/pcf7.db`** (gitignored,
regenerable, ~27s sin medias / ~2min completas) — la fuente de verdad
relacional de la que se generara todo; los SeasonPacks JSON siguen siendo el
formato de ENTREGA al juego. Tablas:
- `player` (qid, nombre, nacimiento, nacionalidad) — 52.6k
- `club` (qid, nombre, ciudad, estadio, aforo, colores, fundacion, apodo) — 1.959
- `plantilla` (temporada, competicion, club_qid, player_qid, dorsal, posicion,
  pos_fina, pos_fina2 json, media, potencial, fuente_atributos) — 369k filas,
  desde los packs (la salida enriquecida final del pipeline)
- `trayectoria` (etapas career de OFB) — 511k; `stats` (apps/goles por
  temporada, GUION NORMALIZADO '2000-01' — la fuente trae U+2013 — y etapas
  multiples agregadas con SUM) — 950k
- `palmares` UNIQUE(club_qid,ano,competicion) — el cf.t se repite en cada
  pack de temporada: INSERT OR IGNORE o explotan los duplicados
- `entrenador` (rangos de fechas OFB) — 8.7k
- `medias` (pid EA, version FIFA, overall, potencial, posiciones) + `media_join`
  (mapeo qid<->pid cuando existe el link report)

Verificada: delanteros Serie A 2000/01 por goles responde correcto (Crespo 28,
Di Vaio 20, Totti 16...) en <1ms. Reconstruir tras cada ciclo de pipeline:
`python tools/db/build_sqlite.py` (`--sin-medias` para iterar rapido).
Pendiente: que export_all/export_game lean de aqui en vez del JSON de 73MB.

## Tema de color personalizable (2026-12-07)

La familia azul del motor es reasignable: 164 canales `--thN-rgb`/`--tbN-rgb`
en `:root` (bloque THEME-BLUES generado en styles.css, no editar a mano) y
manifiesto `public/js/themepal.js` (PCF.THEME_PAL, regenerable parseando el
bloque). `applyTheme()` en app.js rota el matiz de TODOS los canales la misma
distancia del azul base 222° conservando saturación/luminosidad; dorados,
rojos de estado y fotos no se tocan (hue 195-262, sat>.15 fue el criterio de
familia). Ajuste `themeColor` en opciones de pantalla, cadena vacía = azul.

## Sala de trofeos 3D + imágenes reales (2026-12-08)

El palmarés de la Base de datos es una visita virtual (CSS 3D puro, preserve-3d):
pasillo con vitrinas corridas, trofeos físicamente repetidos por título,
cámara arrastrable/rueda/clic-en-grupo con panel de años. Implementación en
database.js (bloque dbs3) + styles.css.
- Fotos reales: `tools/db/harvest_trophies.py` cosecha de Commons a
  artifacts/media/trofeos/<comp>.webp y exporta a public/media/trofeos;
  hay que copiar manualmente los nuevos si la cosecha se relanza.
- Transparencia OBLIGATORIA (requisito del usuario): `tools/db/trophies_alpha.py`
  recorta fondos con rembg/u2net (offline). Ejecutarlo tras cada trofeo nuevo
  y copiar el resultado a public/.
- Cascada del frontend: foto de la competición -> GEN-<tipo> -> SVG procedural.
  Wikimedia devuelve 429 si coincide con otras cosechas: reintentos lentos.

## Software factory (línea abierta 2026-12-27)

El proyecto se completa por una "software factory" documentada en
`docs/factory/`. Documentos vivos: `ESTADO.md` (auditoría), `INVENTARIO.md`
(estado honesto de cada sistema/pantalla), `ESTILO.md` (patrón visual
normativo extraído del desk/alineación/táctica), `BACKLOG.md` (cola por
dependencias), `CICLO.md` (el bucle de ejecución), `PREGUNTAS.md` (dudas
para el usuario), `RELEVO.md` (estado de la línea), `RESUMEN.md` (diario),
`specs/` (una spec por sistema), `capturas/` (una por pantalla nueva,
pendiente de aprobación del usuario).

**Arranque de sesión de la factory**: leer AGENTS.md + CICLO.md + RELEVO.md
+ BACKLOG.md, revisar `git status`/`git log` de la rama `factory`. Si hay
tarea EN CURSO a medias se continúa; si no, primera PENDIENTE sin bloqueos.
Una sola tarea por ejecución; máximo 3 intentos antes de BLOQUEADA +
revertir. Commits solo en la rama `factory`, nunca `git push`.

**Roles de la factory** (con subagentes cuando la herramienta los tenga):
- **analista** — specs a partir de PCF5: consulta `PCFutbol-preserve`
  (sobre todo `docs/PCF5-log.md` y `~/pcf5-work/pcf5.db`) para reglas y
  fórmulas; nunca copia código/textos, reimplementa desde especificación.
- **programador** — implementa la tarea en el motor vanilla (`public/js`).
- **diseñador-ui** — pantallas y componentes siguiendo `ESTILO.md`
  (patrón: menú principal de mánager, alineación, tácticas; esas tres no
  se rediseñan). Cada pantalla entrega captura a `docs/factory/capturas/`.
- **tester** — compila, corre `npm test` y el harness propio de la
  feature; verifica que un empleado de nivel alto rinde mejor que uno
  bajo donde la spec lo exige.
- **revisor** — solo lectura: compara lo hecho contra spec + ESTILO +
  criterio de «hecho» del INVENTARIO.

**Reglas de la factory**: la calidad del empleado determina la potencia de
cada acción que depende de su rol (precisión, tiempo, alcance, éxito) —
cada spec lleva tabla «rol, nivel, efecto» con valores configurables.
«Hecho» exige: funcionalidad completa + datos reales + efecto de
empleados + estilo + pruebas + captura aprobada por el usuario. Las dudas
van a `PREGUNTAS.md`, nunca se inventan.
