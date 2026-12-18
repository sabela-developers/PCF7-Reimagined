# PENDIENTE-EMPLEADOS — auditoría y plan del trasplante al árbol de aprendizajes

Documento de relevo de la línea «sistema de empleados con árbol de aprendizajes».
Creado en la primera sesión (2026-12-16) como exige el encargo: **solo auditoría
y plan (A–H), sin implementación**. Las sesiones siguientes ejecutan las fases
en orden y actualizan este archivo al cerrar cada tanda.

**Estado de la línea (actualizado al cerrar F5.7, 2026-12-18):** F0
(auditoría) completada. F1 cerrada (tandas 1-5), **F2 commiteada** (`a014325`),
**F3 cerrada** (`ed5dd7c`/`551abc1`/`05ac069`/`9c78d78`/`10c89a5`/`2720162`/
`477c38f`/`1697322`: todos los roles vivos con consumidor cableado tienen
su árbol real), **F4 CERRADA** (`e7b1441` esqueleto por pestañas,
`3d94271` visor de Árboles, `ead47a4` Rasgos/Sinergias/Historial/Contrato,
`0f042c0` el comparador) y **F5 ABIERTA con su primer slice vertical
commiteado**: el entrenador de pase (F5.1) — el patrón de los entrenadores
técnicos queda probado de punta a punta (alta vacante honesta, árbol real
de 4 ramas, consumidor exacto en trainWeek con cap compartido medido,
despido que apaga las cuatro claves) — **la familia de los cinco técnicos
de demarcación CERRADA** (F5.2 entradas, F5.3 remate, F5.4 regate y F5.5
tiro replicando el patrón sobre sus categorías con matrices propias
medidas) **y F5.6 commiteada**: el psicólogo deportivo, la primera plaza
que no es técnica de demarcación — cuatro superficies honestas de la
moral (método/resiliencia/cohesión/presión) consumidas en afterMatch con
recomputo exacto medido partido a partido — **y F5.7 commiteada**: el
asistente del mánager, la última plaza del plan y la primera de CONSEJO
— sin efecto numérico: el generador de consejos adviceScan consume las
siete claves cruzando hechos existentes con deduplicación por situación,
cupo del método medido y las primeras exclusividades reales de la
gramática. **EL PLAN DE EMPLEADOS QUEDA CERRADO EN SUS PLAZAS** y el
usuario decidió el 2026-12-18 **dar la línea por CONCLUIDA**: F6/F7 no
se abren — quedan presupuestados con verdad en la entrada F5.7 por si
algún día se abordan como encargo nuevo con su instrumento Monte Carlo
previo; el esfuerzo se mueve a otros frentes del juego. Este documento
queda como memoria completa de la línea y `.devin/COMPLETADO.txt` como
su resumen de cierre. Nota histórica de F3.8: el director deportivo negocia el
precio de los fichajes con profundidad de mercado, el director financiero
recorta el coste operativo de la estructura con su control económico, el
responsable de instalaciones abarata las obras con la dirección de
proyectos y el analista táctico cierra la horquilla del rival con el
estudio del adversario — la plaza separada documentada, jamás un clon
del segundo.
Las cuatro especies con consumidor se anclan bit a bit en la migración y
la escalera reconoce sus cadenas con la guarda estricta; las ocho especies
huérfanas restantes (alertas/coherencia del director, inversiones/crédito/
previsión del financiero, estadio/mantenimiento de instalaciones) quedan
documentadas sin fingir: sus consumidores no existen hoy y la economía
nueva es territorio de F6 si se aborda. Resumen de tandas:

- **F1.1 CATÁLOGO** — commit `544849b`. `public/js/stafftree.js` con STAFFTREE
  (version/nodes/branches/roles/legacyMap/nodeMigrations/FX_ATTR/CONSUMER_OF_FX),
  capa compat `legacy.<rol>.<spec>` (un nodo por spec con consumidor real, mismo
  fx key, scaling legacyAttr, magnitud 1.0, no investigable), pilotos
  investigables de secretario/fisioterapeuta/ojeador, validador en tests y en
  arranque. `STAFFDEF.GAME_ROLES` exportado; `index.html` carga stafftree.js
  entre staffdef y staff. 25 tests verdes. Hallazgo: `filial_evolucion` no
  tenía entrada en FX_ATTR — el fxOf viejo caía al fallback `attrs[0]` del rol
  y la migración replica exactamente esa resolución.
- **F1.2 MOTOR + MIGRACIÓN** — commit `28ea234`. Estado del modelo destino por
  empleado (knowledge/research/exclusiveChoices/history/legacy); `effectsOf`/
  `effectsTrace` con scaling tipado (`fxOf` queda adaptador compatible);
  motor de investigación (una sola activa, requisitos all/any, afinidad ±25%
  modulando semanas, cancelar con pérdida total, completado con historial
  fechado); alta de empleado con ancla de su oficio y sin profundidad regalada.
  `STAFF.migrateTreeLegacy` idempotente enchufado en arranque y load() sin
  bump de VERSION; cursos muertos en el modelo vivo (enroll/canEnroll/courseCost
  eliminados de staff.js y league.js — `STAFFDEF.COURSES` solo vive como dato
  de la compensación). Verificado: 38/38 tests (13 nuevos con la referencia
  del fxOf anterior como vara de medir), build verde, **invariante
  effect-neutral end-to-end en navegador con save/load real** (cirugía de
  legados extremos: fx con consumidor idénticos bit a bit, compensación
  41.6 M asentada en ledger, huérfanos documentados, idempotencia en segunda
  recarga) y API de investigación viva en la liga. La cirugía de league.js se
  commiteó por hunks sin tocar la línea ajena de entrenamiento posicional
  (26 menciones intactas verificadas tras el commit).
- **F1.4 HARNESS + NORMALIZACIÓN** — commit `617a9e9`. Harness permanente
  `tools/visual/smoke-staff-tree.mjs` (646 líneas, verde entero): A) catálogo
  válido en vivo y contrato de los 22 huérfanos documentados §B4; B) una sola
  investigación activa por UI y motor; C) cancelación voluntaria con pérdida
  (cero asientos nuevos, caja intacta, historial con importe); D) cuotas
  semanales reales en ledger con plantilla traducida y caja exacta;
  E) completado con chip, historial fechado y total asentado; F) efecto vivo
  `informes_precisos` apareciendo/desapareciendo con el empleado (horquilla de
  scouting medida); G) persistencia save+reload+cargar con research a mitad
  idéntico; H) migración extrema effect-neutral bit a bit con compensaciones
  asentadas e idempotencia; I) pausa por fondos y reanudación noticiadas.
  **Pieza de contrato implementada en la tanda:** la normalización de saves
  ya arbóreos contra catálogo nuevo — `migrateNodeId` sigue cadenas de
  `nodeMigrations` con guarda, knowledge se reescribe/deduplica/limpia de ids
  muertos, research migrado conserva intacto su contrato económico y research
  en nodo extinguido se cancela CON reembolso (el club retira el plan; la
  cancelación voluntaria del jugador sí pierde lo invertido — asimetría de
  diseño deliberada). league.js asienta «Compensación de investigación:
  {name}» (un hunk, cirugía verificada sin mezcla ajena); staff.js nunca toca
  caja. `smoke-staff.mjs` reparado y verde: cirugía de ojeo traducida de spec
  a knowledge y tarjetas leídas dentro del iframe alipro (deuda ajena del
  trasplante 35c16ac documentada en el código). `smoke-cursos.mjs` RETIRADO:
  sistema muerto; su única invariante viva (compensación de cursos en
  migración) ya cubierta por tests y sección H. `smoke-i18n-staff.mjs`
  ampliado y verde: 294 claves en inventario×7 idiomas, recorrido vivo de la
  investigación en it/fr/de con armado de cancelación en el idioma; bloque
  de enfermería retirado con justificación (alipro.html es español duro sin
  i18n — deuda de la línea táctica). Verificado: tres harness verdes contra
  http://127.0.0.1:5194/, npm test 39/39, build y diff-check limpios.
- **F1.3 SLICE UI** — commit `ef0c45b`. La ficha de empleados muestra el
  sistema vivo de aprendizaje: investigación activa con progreso «semana X
  de Y», cuota e invertido reales, pausa por fondos visible y cancelación
  con doble clic armado (el primer clic nombra la pérdida con su importe,
  el segundo ejecuta — patrón modal-training); fundamentos disponibles con
  el presupuesto REAL del profesional (researchQuote con afinidad aplicada,
  nunca números genéricos), descripción corta, botón deshabilitado con
  motivo si no hay fondos, bloqueados compactos con el requisito que falta
  y línea honesta «sin plan de formación en este puesto» en los roles sin
  árbol; aprendizajes adquiridos en chips (los compat del oficio no son
  formación visible). Los cursos muertos salen del todo de la UI
  (cursosHtml/enroll-course/empcurso borrados — CERO rastro verificado).
  **Reparación de invariante descubierta en la tanda:** `canStart` no vetaba
  iniciar un segundo nodo teniendo otra investigación activa (se podía
  sobrescribir sin cancelar); ahora devuelve 'in-progress' para cualquier
  otro nodo — invariante dura del doc 03 con test nuevo (38/38). i18n: 41
  claves nuevas en 7 idiomas (UI + 12 nodos piloto + las plantillas de
  noticias/ledger de F1.2 que aún no tenían fila). CSS: empcurso→empinv,
  check de chips reparado (muere el `content:"¹3"` corrupto de la auditoría
  §B5). Verificado end-to-end en navegador con script efímero (Real Madrid
  2000/01): quote idéntico al vivo, investigar/progreso/cancelar con
  pérdida sin reembolso e historial fechado. npm test 38/38, build,
  diff-check limpios; cirugía de app.js por hunks (21 ajenos fuera).
- **F1.5 OFFSEASON DEL ÁRBOL** — commit `93e2e1e`. La prueba obligatoria 10
  del doc 12 verificada por la vía real de producción. **Medición previa con
  sonda efímera (borrada tras medir):** la investigación ya cruzaba el verano
  bit a bit por el clonado del carry; el verano consume **0 semanas** porque
  el reloj de la investigación es el calendario de liga (`trainWeek`) y en
  verano no hay jornadas — la pausa natural ya era honesta —; y la retirada
  con research activo moría en silencio (solo noticia de retirada). Lo que
  se implementó encima de esa verdad medida:
  **(1) Muerte documentada en toda salida** — despido, retirada y salida
  libre con research activo emiten noticia propia con el nodo y lo invertido
  que no se recupera (plantilla distinta con paid 0 para no fingir una
  pérdida económica inexistente). **Sin reembolso jamás**: lo pagado se
  consumió semana a semana en su trabajo — asimetría deliberada con la
  extinción por catálogo de F1.4, donde el club retira el plan y sí
  compensa. El arranque reemite la noticia desde el payload del offseason
  (trío nombre/nodo/pagado serializado en `offseason.staff`); `fireStaff` y
  `staffSeasonEnd` la emiten en vivo. **(2) Una sola lógica de fin de
  temporada**: `STAFF.seasonPass` compartido (envejecer +1, contrato −1,
  retiradas con vacante, avisos 5/3/2/1, expiración con salida libre por
  «no renovar» o renovación determinista — la misma tirada que la vista
  previa manual — con revalúo al nivel presente); packboot delega su copia
  inline y `staffSeasonEnd` la suya — adiós a las dos implementaciones
  divergentes del mismo contrato. `ageSeason`/`seasonPass` nunca tocan
  knowledge ni research: el árbol no envejece. Verificado: harness
  `smoke-staff-tree.mjs` verde entero **A–J** — la sección J nueva simula
  la temporada completa real jornada a jornada y pulsa el botón de temporada
  siguiente de verdad: cruce bit a bit (`leftWeeks`/`paid`/`startedEv`
  idénticos en T+1), reanudación exacta de cuotas, completado honesto en la
  2ª jornada de T+1, dos muertes documentadas con importes exactos en el
  diario del arranque y cero asientos de reembolso —; smoke-staff y
  smoke-i18n-staff verdes (296 claves × 7 idiomas, las dos plantillas
  nuevas incluidas); npm test 49/49 (10 nuevos: seasonPass, carry íntegro,
  ageSeason sin knowledge); build y diff-check limpios. Cirugía por hunks:
  5 de 17 en league.js y 1 de 3 en packboot.js, cero menciones del
  entrenamiento posicional ajeno en lo indexado, commit validado
  sintácticamente de forma independiente. **Deuda documentada (prueba 13
  del doc 12):** el despido no tiene patrón de confirmación en la UI actual
  (un clic en la acción y se consume) — no hay superficie honesta donde
  anunciar «tiene una investigación en curso que se perderá con X
  invertidos» antes de confirmar, y no se inventó uno. La rejilla de F2
  rediseña las acciones del empleado: la confirmación previa con efectos,
  costes y bloqueos (despedir/renovar/contratar según doc 10
  «Confirmaciones») entra en esa tanda como parte nativa del diseño.
- **F2 LA REJILLA EMPLEADOS + CONFIRMACIÓN PREVIA** — commit `a014325`.
  Salda la deuda
  documentada en F1.5 (prueba 13 del doc 12: la UI explica efectos, costes
  y bloqueos ANTES de confirmar). Lo construido:
  **(1) `empleados` entra en `SCREEN_VIEWS`** — pantalla completa con
  rejilla auto-fit en lectura de tres columnas (verificada a 1440×900 y
  1920×1080), orden determinista documentado (núcleo GAME_ROLES en orden
  staffdef, luego open por departamento), 18 fichas = 9 núcleo + 9 open.
  Trasplante de la referencia (§B8) medido y refinado en vivo: banda-pestaña
  clara con el rótulo en versalitas que nace del avatar circular solapado
  (el texto oscuro del tema sobre el acento claro), cuerpo oscuro
  translúcido, nombre completo visible, estrellas ★0-5 derivadas del árbol
  — **visualización honesta documentada en el código: puntos de knowledge
  investigable sobre el máximo alcanzable del rol, nunca mecánica nueva** —,
  sueldo, rama principal/especialidad, contador de aprendizajes con plural
  correcto y chips SOLO de formación investigada (la ancla ya la nombra la
  rama), investigación activa con «semana X de Y» y aviso de pausa,
  alertas reales (último año de contrato, jubilación próxima, no renovará),
  acciones en píldoras FICHA/RENOVAR/DESPEDIR (el MEJORAR de la referencia
  se adapta: la mejora real es investigar y vive en la ficha). Vacantes
  atenuadas con borde discontinuo y CONTRATAR; gramática distinta para
  «sin crear» (nunca cubierto) y «vacante» (despedido/retirado). Barra
  inferior VOLVER (close-screen nativo) / EMPLEADOS con síntesis de coste
  anual y jubilaciones cercanas / CONTRATAR a la primera vacante. TODO con
  variables --th*/--tb* del tema y fuentes registradas — la deuda de fuentes
  duras `.emp*` (Chakra Petch/JetBrains Mono detectada en §B5) saldada en
  la migración: cero hex sueltos y cero fuentes duras en el bloque,
  verificado por sonda computed-style en el harness.
  **(2) Submodales nativos**: `empleado` (la ficha viva F1.3 trasplantada
  sin rehacer — barras valor/potencial, investigación con iniciar/cancelar,
  renovación con vista previa) y `contratar` (la bolsa de 3 candidatos del
  puesto). Los data-arg de las acciones siguen siendo el ROL — regla
  permanente.
  **(3) Confirmación previa armada** (patrón de doble activación de F1.3,
  no inventado): DESPEDIR explica en un panel dentro de la propia tarjeta
  la indemnización exacta, los efectos que dejan de rendir (effectsTrace
  real con su descripción — nunca genérico inventado; «Sin efectos activos
  que perder» si no los hay) y la investigación en curso que morirá con lo
  invertido sin reembolso — la confirmación la anuncia y la noticia de F1.5
  la certifica (verificado: ambas llegan). RENOVAR muestra duración/sueldo
  deterministas antes de confirmar y avisa si deshace un «no renovar»
  marcado. CONTRATAR muestra coste de la firma, duración y la especialidad
  que ya rinde al fichar. Un solo armado de personal a la vez (arar otro
  desarma el anterior); se desarma al cerrar o re-renderizar. Sinergias:
  hueco honesto vacío — no existen hasta F7, no se fingen.
  **Verificado TODO verde** contra http://127.0.0.1:5194/: harness nuevo
  `smoke-empleados-grid.mjs` (pantalla-no-modal por el acceso real del desk,
  18 fichas en orden, geometría trasplantada, ficha ocupada con datos
  verdaderos e investigación quirúrgica real, vacante atenuada, barra
  completa, cero colores sueltos por sonda computed-style, despido armado
  con panel explicado — captura `artifacts/visual/empleados-grid-
  confirmacion.png` —, contratación end-to-end, VOLVER nativo; capturas
  1920×1080 y 1440×900 para comparación visual del usuario, nunca diff de
  píxeles contra el PCF original); `smoke-staff.mjs`, `smoke-staff-tree.mjs`
  (A-J) y `smoke-i18n-staff.mjs` adaptados y verdes — el recorrido i18n se
  reorganizó por contenedores honestos (la rejilla ejercita lo que ella
  muestra; características/especialidades/descripciones/presupuestos se
  verifican abriendo cada ficha individual de verdad en it/fr/de) y suma
  positivos nuevos del panel de confirmación leído en el idioma; inventario
  324 claves × 7 idiomas sin fallback; npm test 49/49, build y diff-check
  limpios. i18n: 28 claves nuevas F2 en 7 idiomas (rejilla, ramas piloto,
  confirmaciones, estados y vacíos). Cirugía por hunks en app.js: solo 5
  de 26 (SCREEN_VIEWS + helpers + secciones + acciones), verificado cero
  PositionTraining/fineTarget en lo indexado y sintaxis independiente del
  contenido staged; styles.css e i18n.js iban limpios de mezcla. **Hallazgo
  de superficie (verdad, no defecto):** con investigación activa la ficha
  muestra SOLO la activa — los disponibles con presupuesto viven en las
  fichas sin activa; los harnesses miden cada cosa donde existe.
  **Adaptaciones documentadas de la referencia:** MEJORAR→la mejora real es
  investigar (vive en la ficha); la rejilla es auto-fit responsiva, no las
  12 fichas literales del PCF; la barra inferior mantiene la gramática
  VOLVER/título/CONTRATAR de las pantallas del motor.
- **F3.1 EL ÁRBOL REAL DEL SECRETARIO TÉCNICO** — commit `ed5dd7c`.
  La primera rama
  vertical de contenido de F3 y patrón para el resto de roles: diseño del
  doc 05 §5 + matriz C7 con la regla de oro intacta — nunca un nodo sin
  consumidor real localizado. Lo construido:
  **(1) Tres ramas cableadas, 14 nodos investigables** (los 4 pilotos de
  F1 intactos bit a bit — la compatibilidad de saves es sagrada y no hizo
  falta `nodeMigrations`): `sec.mercado` crece con la profundidad real
  (metodología/red de informadores/prospección intermedios → dirección de
  análisis avanzado con requisito all doble de verdad) alimentando LAS
  MISMAS claves de efecto con consumidor de los pilotos; `sec.negociacion`
  nueva (cierre intermedio → variables avanzado → maestro negociador
  experto con requisito any cruzado de verdad: la cadena propia Y un apoyo
  de análisis o contratos) sobre el mismo consumidor `transferPrice`;
  `sec.contratos` nueva (gestión → renovaciones planificadas → cláusulas)
  con el efecto NUEVO `condiciones_renovacion`. Escala de tiers justificada
  por el horizonte del doc 09: fundamentos 6-8 semanas, intermedios 12-14,
  avanzados 20-22, experto 40 — el camino encadenado completo al experto
  son ~122 semanas de liga (>3 temporadas: multi-temporada de verdad
  porque solo hay una investigación activa por empleado).
  **(2) Consumidor extendido con honestidad: `renewalInfo`** — la
  renovación manual de jugadores del slice 14 (mecánica que YA existía:
  `renewPlayer` firma `info.wage` y la vista previa lo muestra). El efecto
  nuevo recorta el sueldo firmado con coeficiente 0.04 — el mismo techo de
  familia que los fichajes, capGroup `renovaciones-sueldo` propio. Frontera
  deliberada documentada en el código: la renovación PASIVA del verano
  (packboot) sigue re-derivando a mercado sin negociador — es la política
  institucional del club; quien quiera el margen de su secretario renueva
  en temporada con él en la mesa. Reparación de honestidad heredada: la
  spec legada `negociador` decía «en fichajes y renovaciones» sin haberlo
  cableado jamás — su descripción queda honesta («en los fichajes») y las
  renovaciones reales son el efecto nuevo del árbol.
  **(3) Anti-apilamiento §G2 verificado por máximo contra suma:** la
  profundidad acerca al techo, nunca lo multiplica ni mueve el coeficiente
  del consumidor. Medido en las dos mesas con TODA la familia concedida:
  renovación fx 0.63 = máximo de 3 contribuciones (suma 1.52 jamás) y
  fichaje fx 0.68 = máximo de 4, ambos al céntimo de la gramática exacta
  del consumidor (100M → 93.3M con el director presente). La escalera de
  la migración queda protegida por construcción: las cadenas de requisitos
  vetan todo reconocimiento nuevo y la guarda effect-neutral bloquea
  `condiciones_renovacion` por ser capacidad que el sistema anterior no
  producía — el test de migración 50/50 lo certifica sin un solo retoque.
  **Verificado TODO verde** contra http://127.0.0.1:5194/:
  `smoke-staff-tree.mjs` verde entero con la sección K nueva — requisitos
  all/any reales bloqueando/desbloqueando en stateOf (las DOS alternativas
  del any ejercitadas) y en UI (12 bloqueados nombrando el requisito que
  falta), camino encadenado fundamentos→intermedio completado por la vía
  REAL de investigación con el efecto medido en el consumidor (renovación
  de Luís Figo 6.5M → 6.4M con fx 0.52, gramática exacta al céntimo),
  anti-apilamiento en las dos mesas y la profundidad de informes cerrando
  la horquilla real del mercado 4.00 → 2.60 → 1.64 sin cruzar claves —;
  `smoke-empleados-grid.mjs` y `smoke-staff.mjs` verdes SIN TOCARLOS (la
  rejilla y la ficha escalaron solas como se predijo: estrellas derivadas
  sobre el máximo que creció, ramas y chips vivos);
  `smoke-i18n-staff.mjs` verde con inventario 346 claves × 7 idiomas (22
  filas nuevas: 2 ramas, 10 nombres, 10 descripciones, descripción honesta
  de la spec) y positivos vivos del árbol nuevo en it/fr/de (rama
  «Contratos y renovaciones» en la tarjeta de la rejilla, chip del nodo
  aprendido en la ficha); npm test 50/50 (un test de catálogo nuevo:
  tres ramas, tiers crecientes, requisitos reales, pilotos intactos);
  build y diff-check limpios. Cirugía por hunks en league.js: 1 de 15
  (solo la extensión de renewalInfo), verificado cero PositionTraining/
  fineTarget en lo indexado; stafftree/staffdef/i18n/tests/harnesses iban
  limpios de mezcla.
  **Ramas de la matriz C7 que quedaron FUERA documentadas (honestidad
  antes que catálogo inflado):** gestión de salidas (no existe mecánica de
  ventas con negociación de precio — los jugadores salen libres o renuevan,
  no hay mercado de salidas que alimentar); agentes (no existe mecánica de
  agentes en absoluto); planificación de plantilla / análisis de
  necesidades / dirección deportiva / planificación generacional (no hay
  superficie de decisión de planificación que las consuma — las alertas de
  vencimiento de jugadores ya existen por oficio y duplicarlas sería
  inflado; los fx huérfanos `alertas_plantilla`/`coherencia` del director
  siguen en el contrato §B4 de 22 intacto); economía deportiva (territorio
  del financiero, `weeklyWages` ya tiene su familia allí); red profesional
  (cubierta de facto por la profundidad de mercado — la red de informadores
  ES esa rama rendida sobre consumidores reales). **Las maestrías
  excluyentes** (negociador/arquitecto/gestor/director deportivo del
  diseño) quedan para F7 con las exclusividades por grados del doc 04:
  el experto de F3.1 es el techo honesto de hoy.
- **F3.2 EL ÁRBOL REAL DEL OJEO COMPARTIDO POR LAS CUATRO PLAZAS** — commit
  `551abc1`. La
  matriz C4 entera + doc 05 §2 con la regla de oro intacta — nunca un nodo
  sin consumidor real localizado. Lo construido:
  **(1) UN árbol base para las cuatro plazas del oficio** — el jefe de
  ojeadores y los tres especializados (nacional/internacional/juvenil)
  comparten el mismo catálogo como plazas adicionales del mismo oficio,
  no puestos aislados (decisión de la matriz C4 coherente con la duplicidad
  del doc 02): la mecánica nueva es la rama compartida (`roles` en vez de
  `role` en defBranch) con el validador admitiendo características por la
  UNIÓN de las plazas — quien no tiene la característica del nodo modula
  neutro, jamás error. Seis ramas compartidas, 26 nodos investigables por
  plaza (mismo árbol verificado bit a bit en las cuatro): `oje.red` crece
  (coordinación/red amplia/dirección de la observación) y nacen
  `oje.analisis`, `oje.seguimiento`, `oje.potencial`, `oje.nacional` y
  `oje.internacional`. Todos los efectos alimentan claves YA cableadas de
  F1.5-F3.5 (`red_eficiente/medias_precisas/jovenes_mercado/mercado_raro/
  sc_*/cantera_desconocidos/potencial_*`) con sus consumidores vivos
  (`visibleTransfers/scoutSpread/potReadEntry/potReadYouth`) — ningún
  consumidor nuevo, ninguna capacidad huérfana.
  **(2) La diferenciación nace fuera del catálogo, como manda el diseño:**
  el ancla de nacimiento (cada especialidad legada cubre su beat desde el
  alta — contrato verificado en la contratación real del nacional) y las
  características innatas de cada plaza, que hacen fuerte a cada
  profesional en unas ramas y neutro en otras: medido con el nodo Europa
  costando 8 semanas (neutro, catálogo exacto) al nacional y 6 al
  internacional (afinidad 25%) — el mismo nodo, distinto profesional.
  **(3) Anti-apilamiento territorial §G2 verificado por identidad exacta:**
  la pieza de Primera (0.55) y el dominio nacional (0.85) alimentan la
  misma clave sc_primera — el máximo manda en la traza (suma jamás) y el
  consumidor queda BIT A BIT idéntico con la pareja que con el dominio
  solo (cuota y horquilla). La verificación de horquilla contra la fórmula
  de una sola clave era incorrecta de diseño y quedó reemplazada por la
  identidad: el dominio alimenta las CUATRO claves territoriales y un
  jugador joven compone sc_primera con sc_promesas complementariamente en
  `scoutBeatPrec` — la horquilla depende de la edad aleatoria del extra
  medido (bitrot de medición cazado en la propia tanda).
  **(4) Potencial en los dos consumidores disjuntos, investigado por el
  NACIONAL en la rama hogar del juvenil** — la prueba de fuego de la
  compartición: proyección completada por la vía real enciende
  potencial_mercado (jóvenes del mercado, amp 3.96 → 2.46 con la
  profundidad) y la lectura del filial solo existe con potencial_preciso
  vivo (territorios disjuntos verificados: sin el fx no hay lectura).
  **(5) Principio 4 intacto:** los beats investigados mueren con el
  especialista — la bolsa entera se oculta al irse.
  **Reparación de harnesses de scouting heredados (bitrot de F1.2/F1.4):**
  smoke-staff-f33/f34 operaban con la cirugía `spec` muerta — los efectos
  nacen del knowledge desde F1.2 — y medían nombres en mayúsculas cuando
  la línea de nombres propios (2026-12-13) ya muestra caso normal. Misma
  cirugía knowledge del smoke-staff F1.4 + comparación insensible a caso:
  los dos VERDES end-to-end.
  **BUG LATENTE CAZADO EN LA VERIFICACIÓN — la escalera de nivel podía
  violar el invariante effect-neutral (§E4):** la guarda exigía cobertura
  de CLAVES pero no de MAGNITUDES — un legado con especialidad débil
  (analisis 29) y experiencia alta veía su efecto reforzado por la pieza
  reconocida (informes_precisos 0.29 → 0.30 por el máximo) en vez de
  preservado bit a bit. Aleatorio y raro (36 violaciones en 54500 casos
  del fuzz de control contra el código anterior, ~0.07%), verde en el
  commit de F3.1 por la suerte del sorteo. Guarda estricta reescrita: la
  escalera solo reconoce piezas cuya contribución no supera lo ya cubierto
  en clave Y magnitud — reconocer oficio nunca refuerza. Fuzz posterior:
  54500 casos, 0 violaciones. Tests frontera pineados (analisis 25 nunca
  reconoce a cualquier experiencia; analisis 38 siempre absorbe; el caso
  fuerte del test original queda determinista con attr fijado) y el
  harness fija analisis 70 en la cirugía del legado — la aserción del
  reconocimiento ya no es una lotería.
  **Verificado TODO verde** contra http://127.0.0.1:5194/:
  `smoke-staff-tree.mjs` verde entero con la sección L nueva — catálogo
  compartido vivo (26 nodos × 4 plazas en las mismas 6 ramas), contratación
  del nacional con ancla y ficha mostrando el árbol entero del oficio (11
  disponibles/15 bloqueados con requisito nombrado), afinidad emergente
  medida, investigación real completada por jornadas con cuota y horquilla
  exactas, anti-apilamiento por identidad, potencial en los dos
  consumidores, principio 4 — y las secciones A-K intactas con la H
  migración ahora determinista —; `smoke-empleados-grid.mjs` y
  `smoke-staff.mjs` verdes SIN TOCARLOS; `smoke-i18n-staff.mjs` verde con
  inventario 395 claves × 7 idiomas (49 filas nuevas: 5 ramas, 22 nombres,
  22 descripciones — la corrida ya ejercitaba las fichas de los tres
  especialistas en vivo); `smoke-staff-f33.mjs` y `smoke-staff-f34.mjs`
  verdes tras la reparación; npm test 60/60 (17 en el contrato del árbol
  con 8 nuevos de F3.2 + el test de regresión effect-neutral en migración);
  build limpio. Cirugía por hunks: stafftree/staff/i18n/tests/harnesses
  iban limpios de mezcla con la línea de entrenamiento posicional, que
  sigue intacta en el working tree.
  **Ramas de la matriz C4 que quedaron FUERA documentadas:** observación
  técnica/física/táctica por separado y evaluación de encaje (el mercado
  no transporta atributos parciales, solo media/potencial — pendiente de
  mecánica, no se finge); las exclusividades (jóvenes promesas/contrastados/
  analista estadístico/especialista regional) esperan a F7 como el resto
  de maestrías excluyentes.
- **F3.3 EL ÁRBOL REAL DEL FISIOTERAPEUTA Y EL REHABILITADOR** — commit
  `05ac069`. La
  matriz C3 entera + doc 05 §3 con la regla de oro intacta — nunca un nodo
  sin consumidor real localizado. Lo construido:
  **(1) El árbol del fisio en cuatro ramas, 22 nodos investigables:**
  `fisio.recuperacion` crece con la profundidad de la referencia
  (postpartido/muscular_profunda/direccion) manteniendo los 4 pilotos
  INTACTOS bit a bit (compatibilidad de saves sagrada — ni nodeMigrations
  hizo falta); `fisio.prevencion` nace entera (detección de sobrecargas,
  las dos familias con su protección avanzada, protocolos y la prevención
  integral de experto) y `fisio.cargas` completa el oficio (distribución
  de esfuerzo/rotación/congestión). La cuarta rama es la compartida.
  **(2) `fisio.rehabilitacion` — la rama compartida con el hermano,
  reutilizando la mecánica estrenada en F3.2** (`roles` en defBranch,
  validador por unión de características, afinidad neutra para quien no la
  tiene — nada nuevo inventado): 5 nodos (articular/prolongada/carga/
  retorno/larga_duracion) alimentando las claves NUEVAS `rehab_articular`
  y `rehab_grave`. El rehabilitador ve exactamente esos 5 nodos y jamás
  las ramas propias del fisio — la compartición honesta verificada en su
  ficha real y en el recorrido i18n. El mosaico de afinidades quedó
  medido en researchQuote cruzado: tratamiento es fisio puro,
  recuperacion_funcional es del hermano y rehabilitacion modula en los
  dos — el mismo nodo cuesta distinto según quién lo investiga, y el
  neutro paga el catálogo exacto.
  **(3) Tres consumidores gobernando todo, con gramática exacta medida:**
  · `scopedRecovery` histórico suma `rehab_articular`/`rehab_grave` en sus
    familias dentro del tope combinado 0.5 — contrato §G2 intacto verificado
    AL LÍMITE (composición bruta 0.79 capada exactamente a 0.5 con el cuerpo
    médico galáctico). El camino encadenado articular→prolongada se completó
    por la vía REAL de investigación en manos del rehabilitador: esguince
    0.176/semana con la primera pieza, menisco 0.376 componiendo las dos
    familias, muscular a cero como control negativo.
  · `injuryChance` extraída del guion postpartido para verificación
    determinista: gramática anterior INTACTA (nivel del médico, césped,
    presión, desgaste) con `menos_lesiones` — **la especie huérfana
    histórica del médico cableada por fin** — sumando en el mismo signo
    que el nivel (coef ×0.10, territorio compartido honesto: ni la
    prevención ni el médico llevan solos la probabilidad a cero) y
    `control_cargas` mitigando MULTIPLICATIVAMENTE el desgaste
    (coef ×0.75 con tope 0.75 — el gesto futbolístico no se previene
    entero). Medida bit a bit contra la fórmula replicada.
  · `injuryPrevention` nueva: sorteado el tipo de lesión, la prevención
    de familia puede frenarla ENTERA — el jugador se retira con molestias
    y la noticia lo cuenta («El trabajo preventivo detecta a tiempo las
    molestias de {p}: no pasará de un susto.»). Probabilidad fx×0.5 con
    tope, máximo entre claves nunca suma, menisco/ligamentos valen la
    articular por solape familiar. Verificado EN PARTIDO REAL con azar
    sembrado: con la pieza viva la lesión se frena (noticia de molestias,
    ninguna baja nueva) y sin ella se consuma con su noticia de siempre.
  **(4) La migración cambia de contrato en una especie y se pinea:** el
  médico legado de prevención ya NO es huérfano documentado — su especie
  se ancla bit a bit como cualquier otra (`legacy.medico.prevencion`,
  medido 0.48 con attr 48) y `diagnostico` queda como la huérfana que
  sigue sin consumidor. La sección H del harness migra un médico con el
  DOBLE contrato en un solo profesional (spec prevencion anclada + spec2
  diagnostico documentada). Las escaleras de nivel del fisio/rehabilitador
  pineadas en tests: el fisio rapida fuerte reconoce fundamentos+
  postpartido; las specs de familia y las del hermano solo anclan (sus
  claves de nacimiento no las refuerza ninguna pieza del árbol — la
  escalera queda inerte como manda la guarda estricta).
  **(5) Anti-apilamiento §G2 por identidad bit a bit y principio 4:**
  la pieza profunda carga (0.7) y la entrada articular (0.5) — portada
  por los DOS profesionales a la vez — alimentan la misma clave
  rehab_articular: la traza muestra las 3 contribuciones, manda el máximo
  y la aceleración del consumidor es BIT A BIT idéntica con la pareja que
  con el dominante solo. Principio 4 al despedir: recuperación, prevención
  y cargas mueren con el cuerpo médico — menos_lesiones vuelve exactamente
  a la base del médico (que sigue en la plantilla con la prevención de su
  oficio de nacimiento: la traza la alimenta solo su ancla).
  **Bitrot de medición cazado en la propia tanda (lecciones F3.2 aplicadas
  y ampliadas):** el nivel del consumidor es `STAFF.lvl5` (level/2), no el
  level crudo — la replicación con el input correcto es bit-exacta; la
  base de menos_lesiones no es cero porque el médico migrado compone la
  suya de nacimiento en el mismo término — el delta del nodo se mide sobre
  el máximo combinado; la plantilla arrastra lesionados de secciones
  anteriores — la baja evitada se verifica en lesionados NUEVOS; las
  características del staff maduran con las jornadas — la base del médico
  se calcula con su attr vivo, no con la foto del arranque. Y bitrot de
  aleatoriedad heredado reparado en L3: la especialidad de nacimiento del
  internacional se sortea en cada partida y cuando casaba con una especie
  de la bolsa contaminaba la aserción de especies del beat del nacional —
  el aislamiento retira ahora las DOS anclas, como siempre debió.
  **Verificado TODO verde** contra http://127.0.0.1:5194/:
  `smoke-staff-tree.mjs` verde entero con la sección M nueva — catálogo
  vivo (22 nodos fisio / 5 del hermano en la compartida), ficha real del
  rehabilitador mostrando solo la rama compartida con requisitos nombrados,
  mosaico de afinidades, camino encadenado real del hermano con gramática
  exacta y controles negativos, prevención y cargas medidas bit a bit,
  anti-apilamiento por identidad con tope al límite, la lesión evitada en
  partido real con azar sembrado y el principio 4 — y las secciones A-L
  intactas con la H en su doble contrato nuevo y la L3 determinista —;
  `smoke-empleados-grid.mjs` y `smoke-staff.mjs` verdes SIN TOCARLOS;
  `smoke-i18n-staff.mjs` verde con 39 filas nuevas en el inventario × 7
  idiomas (2 ramas, 18 nombres, 18 descripciones y la noticia de la lesión
  evitada interpolada) y el recorrido contratando al rehabilitador — su
  ficha ejercita la rama compartida en it/fr/de y se verifica que jamás
  muestra las propias del fisio; npm test 70/70 (24 en el contrato del
  árbol con el bloque F3.3 + 18 en migración con las escaleras pineadas);
  fuzz effect-neutral 54500 casos 0 violaciones; build limpio. Cirugía por
  hunks en league.js: indexados solo los hunks de scopedRecovery/
  injuryChance/injuryPrevention/afterMatch y la línea de export dividida a
  mano — la línea de entrenamiento posicional sigue intacta en el working
  tree (10 hunks ajenos verificados fuera del commit).
  **Ramas candidatas de la matriz C3 que quedaron FUERA documentadas:**
  diagnóstico (la especie existe pero no hay decisiones de incertidumbre
  en vivo que la consuman — sigue huérfana documentada en migración, jamás
  fingida); recaídas (no existen como estado del jugador — pendiente de
  mecánica en F6, misma poda que ya documentó el rehabilitador actual con
  `sin_recaidas`); readaptación parcial (no hay vuelta a medio rendir en
  el motor — la readaptación real es la rama compartida misma); medicina
  deportiva y optimización de procesos (oficio/perfil del profesional, no
  mecánicas separadas con consumidor — lo cableable de verdad, el control
  de cargas, vive como rama propia del fisio).
- **F3.4 EL ÁRBOL REAL DEL ENTRENADOR DE PORTEROS** — commit `9c78d78`.
  La matriz
  C9 entera + doc 05 §7 con la regla de oro intacta — nunca un nodo sin
  consumidor real localizado — y la discrepancia §D-8 resuelta con medición
  previa, no con intuición.
  **LA DECISIÓN §D-8: (b), con la medición que la justifica.** Antes de
  diseñar se midió cómo rinde `PO` hoy en la simulación: los goles nacen
  de la ratio de fuerzas de `simMatch` y el portero solo aporta su `med`
  como 1/11 de la media del once — **PO no toca el marcador** (los rivales
  ni siquiera tienen portero como entidad). PO alimenta `paradas` como
  volumen cosmético, `perf`→nota de prensa→moral como cadena débil y el
  Zamora solo vía media. Ampliar el modelo de portero (opción a) exigiría
  construir primero la mecánica de prevención de goles — que no existe ni
  para `PO` — en territorio medido de la línea táctica (`concedeMul`,
  control neutro bit a bit como regla dura de esa línea): es territorio
  F6, no una tanda de contenido de empleados. Lo que SÍ existe y se
  verificó con consumidor real: la velocidad de formación de porteros
  (trainWeek, ya cableado), el PA del portero (acierte de pase estimado —
  estadística honesta aunque no resultado directo) y la forma (cadena real
  a `userStrength` vía media del once). Sobre eso se construyó.
  **(1) El árbol en cuatro ramas, 12 nodos investigables:** `por.metodo`
  (fundamentos/sesiones/planificación/dirección — la cadena troncal de 4,
  con el experto exigiendo el tronco Y un apoyo intermedio de otra rama
  por `any`), `por.tecnica` (reflejos/colocación/aéreo — formación
  específica del portero), `por.pies` (fundamentos/distribución — la
  dimensión PA del guardameta) y `por.consistencia` (concentración/
  preparación/consistencia — la forma con el desgaste). Las claves nuevas:
  `portero_metodo` y `portero_po`/`portero_pies`/`portero_consistencia`,
  cada familia creciendo DENTRO de su propia clave — la misma gramática
  anti-renombrado del resto de la línea. Duraciones pineadas: el experto
  ≥36 semanas, el camino completo por encima de 80.
  **(2) La fusión effect-neutral de las cuatro especies — la primera
  REESCRITURA de anclas de saves vivos de la línea.** Las cuatro especies
  históricas producían exactamente el mismo efecto mecánico: no se
  conservan como cuatro efectos separados (eso sería el renombrado
  prohibido) sino fundidas en nodos «método» effect-neutral — cada ancla
  fusionada usa la clave unificada `portero_metodo` con magnitud 1 y
  scaling legacyAttr sobre SU característica original (reflejos→reflejos,
  aereo→juego_aereo, colocacion→colocacion, pies→tecnica): el efecto que
  el jugador tenía contratado es bit a bit el mismo. `nodeMigrations`
  reescribe los cuatro ids compat viejos a los nodos fusionados y la
  migración se versiona a **v2** (`staffTree.v = 2`): los saves migrados
  en v1 reentran en la normalización para reescribir las anclas viejas de
  porteros sin retraducir empleados que ya vivían en el modelo del árbol.
  Pineado en tests de migración: cada especie migra con el efecto intacto
  bit a bit en el consumidor, la doble especialidad compone por máximo
  igual que antes y la escalera reconoce el tronco del método solo cuando
  la guarda estricta lo permite (el caso fuerte nivel 8 concede
  fundamentos+sesiones+planificación — conceder piezas cubiertas NO es
  violación del invariante, es la escalera actuando según su contrato).
  Fuzz effect-neutral con la canonicalización documentada de la familia
  (las cinco claves componen por máximo en el consumidor desde siempre —
  se mide lo que trainWeek realmente computa): 54500 casos, 0 violaciones.
  **(3) Dos consumidores gobernando, con gramática exacta medida:**
  · `trainWeek` por atributo entrenado: el método acelera TODA la
    formación del portero y la especialización suma en su dimensión —
    `portero_po` cuando trabaja PO, `portero_pies` cuando trabaja PA — en
    composición aditiva dentro del **tope combinado documentado 1.2** antes
    del coeficiente histórico ×0.35, que no se mueve (con fx 0 el cálculo
    es bit a bit el de antes: el máximo legado nunca llega al tope). Las
    cuatro claves históricas quedan en la lectura por máximo como defensa
    documentada — un conocimiento no reescrito nunca deja de rendir.
  · `keeperFormMul` nuevo en `afterMatch`: la consistencia mitiga
    multiplicativamente la pérdida de forma del portero (×[0.5—1]: la
    regularidad se trabaja, no se compra entera) componiendo con EFORMA,
    que es trabajo individual y nunca se sustituye. Con fx 0 — o en
    jugadores de campo — el control neutro queda bit a bit intacto.
  **(4) Descripciones honestas de las especies:** las cuatro fichas de
  especialidad del porteros cuentan ahora el método forjado en su escuela
  («Los porteros del club entrenan más rápido con su método, forjado en
  el juego aéreo.») — la verdad mecánica de la fusión, no la mentira del
  renombrado. Las viejas descripciones deshonestas están muertas (sonda
  de cobertura: 30 filas nuevas × 7 idiomas, 7/7, cero restos).
  **Reparación profunda de smoke-staff-f3 (bitrot heredado de F2/F1.2):**
  el harness operaba con la navegación anterior a la pantalla-rejilla
  (departamentos y candidatos en la tarjeta — la bolsa vive en el submodal
  de CONTRATAR desde F2 con armado doble clic) y con cirugía `spec` muerta
  en TODOS sus roles (los efectos nacen del knowledge desde F1.2). Reparado
  entero: contratación por la vía real del submodal, cirugía knowledge con
  las anclas legacy de cada especie medida en porteros/coordinador/juvenil/
  analista/segundo, aislamiento del director de cantera por knowledge y
  despido armado doble — VERDE end-to-end con la medición histórica
  intacta (ratio ×1.333 exacto con reflejos 95, coord ×1.240, debut +3,
  niebla 4→0.20 por las dos vías).
  **Lección de medición nueva (cazada en la propia tanda):** el once se
  rehace antes de cada partido (repairXI/autoConvocatoria — lesionados
  arrastrados, convocatoria vieja, cansancio), así que medir «al titular»
  eligiéndolo del once PREVIO es una lotería: el diseño honesto es post-hoc
  — plantilla entera sana y forma clavada, y los sujetos se leen del once
  que REALMENTE jugó el partido. La réplica coeficiente a coeficiente de la
  pérdida de forma es entonces exacta (César Sánchez −5.14 = base×0.79,
  Roberto Carlos −6.50 sin el factor, mismo partido).
  **Verificado TODO verde** contra http://127.0.0.1:5194/:
  `smoke-staff-tree.mjs` verde entero con la sección N nueva y la H
  extendida — fusión en vivo del legado exótico (doble especie fundida en
  orden, máximo exacto 0.75 preservado, escalera reconociendo el tronco del
  método sin regalar profundidad de claves nuevas, informe 3 traducidos/2
  normalizados), catálogo vivo de 12 nodos en 4 ramas, ficha real con las
  cuatro entradas disponibles y la cadena bloqueada nombrando requisito,
  camino encadenado fundamentos→sesiones por la vía REAL, boost medido en
  trabajo acumulado ×1.1505 exacto, composición por dimensión sin fuga
  cruzada (PO ×1.357 con técnica / PA ×1.3605 con pies), consistencia en
  keeperFormMul ×0.79 exacto y en el partido real replicado, anti-apilamiento
  por traza de 4 piezas con el máximo mandando, tope combinado 1.2 al
  límite (bruto 1.43 capado: boost exactamente ×1.42) y principio 4 con las
  cuatro claves muertas y keeperFormMul de vuelta a ×1 exacto — y las
  secciones A-M intactas —; `smoke-staff.mjs` y `smoke-empleados-grid.mjs`
  verdes SIN TOCARLOS; `smoke-i18n-staff.mjs` verde con inventario 461
  claves × 7 idiomas (30 filas nuevas del árbol + las tres descripciones
  honestas de especie reemplazando las viejas) y el recorrido ejercitando
  la ficha del porteros con nodos y descripciones del árbol en it/fr/de;
  `smoke-staff-f3.mjs` verde tras la reparación profunda; npm test 80/80
  (29 en el contrato del árbol con el bloque F3.4 y la excepción documentada
  de la fusión + 23 en migración con la fusión, la doble especie, la
  escalera y la reescritura v2 pineadas); fuzz effect-neutral 54500 casos
  0 violaciones; npm run build limpio; git diff --check limpio. Cirugía por
  hunks en league.js: indexados solo los hunks del consumidor de
  entrenamiento (método/específica/tope), la definición de keeperFormMul,
  la línea de forma de afterMatch y la línea de export dividida a mano —
  el hunk del arranque de trainWeek venía MEZCLADO con la pausa del
  entrenamiento posicional ajeno y se partió con cirugía; barrido anti-mezcla
  de POSITION_FINE/targetFine/PositionTraining/fineTarget en lo indexado:
  cero. La línea de entrenamiento posicional sigue intacta en el working
  tree.
  **Ramas de la referencia que quedan FUERA documentadas (la poda honesta
  de la decisión (b)):** blocaje/desvíos/uno contra uno/anticipación/
  comunicación/estilos de juego y la profundidad de reflejos/aéreo como
  dimensiones separadas del portero — no existen dimensiones de portero
  separadas en el motor ni mecánica de prevención de goles que las consuma
  (pendiente de F6 si se aborda el modelo de portero en la simulación, con
  su medición Monte Carlo propia — ahí las ramas de la referencia tienen
  hogar honesto); la distribución como MEcánica de salida de balón real
  (hoy rinde sobre la única dimensión que existe, el PA del portero en el
  acierto de pase); las exclusividades guardameta clásico/portero-líbero/
  distribuidor y las sinergias con entradas/segundo/juveniles esperan a F7
  como todas las maestrías excluyentes y sinergias de la línea.
- **F3.5 LOS ÁRBOLES REALES DE LA CANTERA** — commit de esta misma tanda
  (el hash se anota al abrir la siguiente sesión). La matriz C8 entera + la
  fila C-ANX de cantera/coord_inferiores + doc 05 §juveniles con la regla de
  oro intacta — nunca un nodo sin consumidor real localizado. Las tres plazas
  de la cantera medidas primero en los consumidores reales (promote,
  filialBoost de trainWeek por dimensión, positionTraining, youthPool,
  regenYouth) antes de diseñar nada.
  **LA DECISIÓN DE CADA PLAZA, con su justificación medida.**
  · *entrenador_juvenil — FUSIÓN effect-neutral de sus cuatro especies.*
    Las cuatro especies legacy (tecnica/tactica/fisica/formativa →
    juv_tecnica/juv_tactica/juv_fisica/juv_equilibrada) producían el mismo
    efecto mecánico en `promote` componiendo por máximo — la medición del
    consumidor lo confirmó bit a bit: mismo clamp, mismo redondeo, mismo
    hash. Renombrarlas en cuatro ramas sería el mismo nodo cuatro veces,
    prohibido por la matriz. Se funden en los nodos «método»
    (`legacy.entrenador_juvenil.metodo_<spec>`) con clave unificada
    `juvenil_metodo`, magnitud 1 y scaling legacyAttr sobre SU
    característica original (tecnica→tecnica, tactica→tactica,
    fisica/formativa→desarrollo). La gramática del consumidor no se mueve:
    `med_debut = clamp(round(pot×0.75) − (4 − round(juvFx×3)) + (h%3), 50, 70)`
    con `juvFx = max(juvenil_metodo, defensas históricas)`.
  · *coord_inferiores — FUSIÓN effect-neutral de sus tres especies.* Mismo
    diagnóstico en trainWeek: coord_tecnica/coord_equipos/coord_seguimiento
    componían por máximo en el mismo coeficiente ×0.25 de la base del
    filial. Fusión en `legacy.coord_inferiores.metodo_<spec>` con clave
    unificada `coord_estructura` y scaling sobre la característica original
    (tecnica/equipos→organizacion, seguimiento→seguimiento_juvenil).
  · *cantera — SIN FUSIÓN, porque sus especies no eran el mismo efecto.*
    `formador` ya tenía consumidor real (filial_evolucion ×0.3 en la base)
    y `tecnico` (filial_tecnica) era huérfano cableable con consumidor
    honesto localizado: el desarrollo TÉCNICO de los sub-21 en trainWeek,
    dimensión medible que la rama técnica del juvenil ya distinguía — se
    cablea por primera vez sumando con juvenil_tecnica (trabajo distinto de
    dos plazas en la misma dimensión: la gramática aditiva que este
    consumidor ya tenía entre director y coordinador). `descubridor`
    (filial_calidad) queda huérfano documentado: regenYouth recompone la
    cantera bit a bit desde la semilla del pack y cablearlo reescribiría la
    generación del mundo — territorio de otra línea. `organizador`
    (filial_eficiencia) queda huérfano documentado: es semánticamente el
    mismo efecto que filial_evolucion y cablearlo sería un renombrado
    prohibido. El contrato §B4 baja de 22 a 20 huérfanos (cantera 3→2) —
    el harness A lo tiene actualizado.
  **LA GRAMÁTICA NUEVA DEL CONSUMIDOR compartido.** trainWeek compone por
  dimensión entrenada dentro del tope combinado documentado 0.8 sobre el
  ritmo base: la base aditiva `filial_evolucion×0.3 + coord_estructura×0.25`
  no se mueve ni un decimal; la formación técnica de los jóvenes
  `(juvenil_tecnica + filial_tecnica)×0.25` acelera PA/AG/TI y la física
  `juvenil_fisica×0.25` acelera VE/RE/FE. Las dimensiones CA/EN/PO no
  tienen rama de formación juvenil: no hay dimensión honesta que las
  distinga — documentado en el propio comentario del consumidor, jamás
  renombrado. La conversión posicional en positionTraining tiene su propio
  término `adaptacion_posicional×0.3` dentro del mismo tope, y la
  estimación de la pizarra replica la gramática exacta (su función vive en
  la línea de entrenamiento fino — ver la nota de cirugía de abajo). El
  máximo legado jamás alcanza el tope (≤0.5445: ancla 1×calidad≤1 ×0.3+0.25
  en la base más el término nulo de las claves nuevas): con fx 0 el cálculo
  es exactamente el de antes, y solo la profundidad real de los árboles con
  profesional fuerte acerca al techo sin romperlo jamás.
  **LOS ÁRBOLES.** 7 ramas / 23 nodos investigables: `juv.metodo` (troncal
  de 4, magnitudes 0.5/0.7/0.85/0.92, el experto exige tronco+apoyo
  intermedio por any — precedente porteros), `juv.tecnica` (3, 0.5/0.7/0.8),
  `juv.fisica` (3, misma forma), `juv.posicional` (2, COMPARTIDA entre
  juvenil y coordinador por defBranch con roles — el precedente de
  rehabilitación de F3.3: cada profesional escala con sus attrs innatos,
  tactica en el juvenil y evaluacion_juvenil en el coordinador),
  `coord.estructura` (troncal de 4, 0.5/0.7/0.85/0.9), `cant.evolucion`
  (troncal de 4, 0.5/0.7/0.85/0.9) y `cant.tecnica` (3, 0.5/0.7/0.8).
  `filial_tecnica` NO tiene entrada en FX_ATTR deliberadamente: el sistema
  viejo caía al fallback del primer attr del rol (organizacion_cantera) y
  la migración replica exactamente esa resolución — añadirla sería
  «arreglar» el legado cambiando el número, prohibido.
  **MIGRACIÓN v3.** Las anclas viejas de las dos fusiones se reescriben en
  saves vivos por nodeMigrations (`legacy.entrenador_juvenil.tecnica` →
  `metodo_tecnica`, etc. — ocho ids muertos mapeados) y el versionado sube
  a `staffTree.v = 3`: los saves v1/v2 reentran solo en normalización y
  reescritura de anclas, sin retraducir ni compensar dos veces (el
  contrato de idempotencia medido en la sección H del harness, ahora con
  los casos exóticos de las dos fusiones nuevas: doble especie componiendo
  por máximo exacto, escalera reconociendo el tronco con guarda estricta —
  jamás la dirección ni una sola pieza de las claves de dimensión nuevas).
  El fuzz effect-neutral (54500 casos) canonicaliza las dos familias
  nuevas: cero violaciones.
  **VERIFICACIÓN COMPLETA.** npm test 99/99 (34 migración + 37 catálogo,
  con la matriz C8/C-ANX pineada bit a bit: fusión exacta 0.63→0.63,
  composición por máximo de doble especie, escalera con guarda estricta en
  profesional fuerte y débil, el tecnico de cantera reconociendo su rama
  entera con formación 78). smoke-staff-tree ENTERO verde en una corrida:
  sección O nueva con la gramática medida exacta al cuarto decimal —
  composición en una sola fase con expectaciones distintas por dimensión
  (PA ×1.4940 = 1+min(base+(tec+filial)×0.25) exacto, VE ×1.3515 exacto,
  EN ×1.2365 solo base, conversión ×1.3625 con su término propio, adulto
  ×1.000 de control negativo — cualquier fuga cruzada rompe al menos una
  expectativa exacta), camino encadenado real en las tres plazas con
  paralelismo honesto (8 piezas en 5 jornadas, la cadena técnica vetando
  su segundo eslabón sin el primero), anti-apilamiento por traza (fx
  0.74 = máximo de 3 piezas, suma 1.85 jamás), tope capado exactamente
  ×1.8 con bruto 0.817, promote +3 exacto con la clave unificada y el
  principio 4 apagando las siete claves con el despido de las tres plazas.
  smoke-staff, smoke-empleados-grid, smoke-i18n-staff (514 claves del LOTE
  × 7 idiomas con las 53 claves de árbol y las 7 descripciones honestas
  nuevas — las descripciones viejas deshonestas de las especies fusionadas
  retiradas del inventario), smoke-staff-f3 (sus cirugías de anclas legacy
  actualizadas a los ids fusionados: coord ×1.240 y debut +3 exactos
  siguen midiendo lo mismo), npm run build y git diff --check verdes.
  **LECCIONES DE MEDICIÓN nuevas de esta tanda** (documentadas en el propio
  harness): (h) trainWeek corre EXCLUSIVAMENTE en jornadas de liga — las
  secciones hermanas ya consumieron la primera temporada y parte de la
  segunda, así que las fases miden UNA jornada: la gramática es exacta y
  lineal con el azar clavado, el ratio no depende del número de jornadas;
  (i) la media de debut se clampa a [50,70] por LOS DOS lados — la perla
  se elige por idoneidad (potencial Y hash del id a la vez), no solo por
  potencial mínimo: una perla muy baja choca con el suelo exactamente
  igual que una alta con el techo; (j) la ficha del empleado pinta nombres
  de NODOS en lista plana, nunca nombres de rama — la verificación UI de
  ramas compartidas se mide por las piezas, no por el agrupador; (k) la
  composición por dimensión no necesita fases separadas cuando las
  expectaciones exactas son distintas entre sí — una sola fase mide todo y
  cualquier fuga rompe al menos una.
  **CIRUGÍA del commit:** league.js lleva hunks ajenos de la línea de
  entrenamiento posicional fino — el commit se hizo por hunks con el patrón
  probado (artifacts/f35_stage_league.py: HEAD + solo las cuatro ediciones
  F3.5 por string replacement, node --check, barrido anti-mezcla de
  POSITION_FINE/targetFine/item.paused intacto, indexación por
  hash-object+update-index). OJO documentado: la ESTIMACIÓN de la pizarra
  posicional replica la gramática nueva del consumidor, pero su función
  entera no existe en HEAD — pertenece a la línea de entrenamiento fino y
  queda en el working tree para que esa línea la recoja; el repo nunca la
  tuvo, así que no hay inconsistencia en lo commiteado.
  **Quedó fuera y por qué:** las exclusividades (desarrollo técnico/físico/
  táctica/integrador) y las sinergias con coord/cantera/psicólogo/segundo
  esperan a F7 como todas las maestrías excluyentes y sinergias de la
  línea; la tutoría/minutos/integración de la matriz sigue siendo
  [pendiente mecánica] documentada — no hay consumidor real que la
  distinga hoy; filial_calidad y filial_eficiencia quedan huérfanos
  documentados por las razones de arriba (el primero requeriría reescribir
  la generación del mundo juvenil, el segundo sería un renombrado).
- **F3.6 EL ÁRBOL REAL DEL SEGUNDO ENTRENADOR** — commit de esta misma
  tanda (el hash se anota al abrir la siguiente sesión). La matriz C1
  entera + doc 06 íntegro con su regla de conservar TODO lo ya diseñado
  del asesor + el contrato T2 intacto (sus harness ejercitan la cobertura
  por cirugía de specialtyId y miden el nivel directamente sobre el estado
  — la derivación nueva no rompe ni una de sus aserciones, verificado).
  **LA DECISIÓN DE DISEÑO central: los 15 «árboles principales» del doc 06
  se consolidan en 5 ramas cableadas**, porque solo existen consumidores
  medibles para la cobertura/nivel del asesor y la lectura del rival —
  las transiciones, los roles y las asociaciones del doc son PUERTAS de
  esas áreas (ya viven en el catálogo interno de la pizarra), la
  preparación semanal vive dentro del análisis del rival, y el histórico/
  comunicación/innovación quedan documentados como sin consumidor actual
  (nunca un nodo sin consumidor real localizado — regla de oro). Los 4
  pares de maestrías excluyentes esperan a F7 con todas las demás.
  **EL CONSUMIDOR recableado (matriz C1).** El nivel del asesor ya no es
  la veteranía pelada: se deriva del árbol con la gramática documentada
  en app.js — `nivel = clamp(redondeo((lvl5 + Σ fx asesor_*) × 0.6), 0, 5)`
  — veteranía y profundidad pesan IGUAL en el mismo rango 0-5 del
  contrato T2, y la suma jamás se apila entre plazas porque las cinco
  claves `asesor_*` solo las produce el segundo en composición por máximo:
  la lectura agregada del plantel ES la del profesional, y si se despide
  muere sola (principio 4 medido en P5). La cobertura por área se extiende
  por el árbol: `analystCoverage()` de tacpro hace la UNIÓN entre la vía
  spec de siempre (intacta — contrato T2) y el `coverageBoost` sembrado
  desde las claves investigadas; en la partida fresca el boost está vacío
  porque las anclas compat no producen esas claves, así que nada se mueve
  sin investigación real. La rama rival tiene DOS consumidores reales:
  alimenta `info_rival` (la niebla de fuerza de rivalSpread, componiendo
  por máximo con la ancla del analista — §G2 medido: horquilla bit a bit
  igual con las piezas investigadas que sin ellas mientras la ancla 0.9
  domina) Y `asesor_analisis` (cobertura de análisis del asesor) con el
  mismo estudio — el multi-efecto honesto del análisis.
  **HONESTIDAD DE LA TARJETA — la corrección de la tanda.** El ajuste
  FUERZA BASE de la tarjeta se derivaba del nivel del asesor; con la
  derivación nueva eso mostraría un efecto en el partido que NO existe:
  el consumidor real es `(level('segundo') − 3) × 0.6` de league.js — la
  veteranía, que no se recablea porque el árbol nunca es multiplicador de
  partido. La tarjeta siembra ahora `strengthDelta` desde la veteranía y
  la etiqueta dice «ajuste por veteranía». Medido en el harness: 0.3 con
  veteranía 2, 0.6 con veteranía 4, jamás movido por la investigación.
  **MIGRACIÓN.** `analista_tactico` migra con su ancla preservando
  `info_rival` bit a bit (scaling legacyAttr sobre observación — medido
  0.70 exacto en la sección H extendida). La escalera es inerte por
  diseño: ni un analista de élite reconoce piezas investigables porque
  las claves `asesor_*` no existían en el legado — nada de profundidad
  regalada. `ayudante` y `estratega` quedan huérfanos documentados con
  descripciones honestas (su efecto real era la cobertura por la vía
  spec, no sus fx); `motivador` nunca tuvo efecto medible: queda
  `noGen: true` (sigue existiendo para legados, ya no se genera) con
  descripción honesta y la generación futura salta esas specs.
  **LOS ÁRBOLES.** 5 ramas / 15 nodos investigables: `seg.metodo` (troncal
  de 4 — 0.5/0.7/0.85/0.92, el experto exige tronco + any de cuatro apoyos
  multi-rama), `seg.ataque` (3 — 0.5/0.7/0.8), `seg.defensa` (3, misma
  forma), `seg.rival` (3 multi-efecto — 0.5/0.7/0.85 en info_rival +
  asesor_analisis a la vez) y `seg.desarrollo` (2 — 0.5/0.7). Costes y
  semanas en la gramática de la línea (10-84 cuotas, 5-36 semanas,
  afinidad por asistencia_tactica/observacion).
  **VERIFICACIÓN COMPLETA.** npm test 112/112 (40 migración + 44 catálogo
  — los 13 nuevos pinean las 5 ramas/15 nodos, los consumidores, la
  cadena de requisitos, el multi-efecto rival, el anti-apilamiento, los
  requisitos del experto y el noGen; más la ancla bit a bit, la escalera
  inerte y los tres huérfanos). smoke-staff-tree ENTERO verde: sección H
  extendida con el segundo de doble contrato legado (spec analista +
  spec2 estratega: info_rival 0.70 preservado exacto, huérfano variantes
  documentado, identidad intacta, contador de migración a 6) y sección P
  nueva — catálogo vivo de 15 nodos con las cinco entradas abiertas y
  las cadenas vetadas, camino encadenado real de 7 piezas en 7 jornadas
  con el veto de cadena y la puerta any multi-rama verificados en su
  orden exacto, nivel del asesor medido exacto con la fórmula viva (2.0
  de veteranía pelada en P1, 3.5 con lvl5 4 + Σfx 1.83 en P3), cobertura
  extendida a análisis/desarrollo por el árbol con defensiva virgen de
  control, puertas y tandas exactas del advisorAudit en los cinco temas,
  rivalSpread exacto 1.48 con la horquilla cerrada desde 4 y §G2 bit a
  bit, y el principio 4 apagando las cinco claves + info_rival con el
  despido mientras la pizarra siembra la vacante honesta. Batería de
  regresión del riesgo G5 entera: smoke-tacpro PASS 0 fallos (contrato
  T2 intacto — la línea táctica ajena no nota nada), smoke-tactica-general
  TODO PASS, smoke-alineacion-ds 82/82, smoke-staff OK, smoke-empleados-grid
  TODO VERDE, smoke-i18n-staff VERDE (las 41 filas nuevas × 7 idiomas —
  ramas, nodos y descripciones honestas — con las viejas deshonestas
  muertas), npm run build verde.
  **DECISIÓN DOCUMENTADA sobre la lectura del rival en la tarjeta:** la
  eliminación de `rivalMargin`/`hasRivalAnalysis` y de la fila LECTURA
  DEL RIVAL NO es de esta línea — es doctrina de la línea de
  entrenamiento posicional («el asesor visible no habla del próximo
  rival», su INFORME-TACTICAS-Y-ASESOR y las aserciones de su
  smoke-tacpro). El doc 06 manda conservar el análisis del rival cuando
  existan datos, así que el commit F3.6 CONSERVA la semilla y la fila;
  esa línea las retirará en su propio commit. Forense: la aserción
  `!/próximo rival|lectura del rival/` la añade SU diff del harness.
  **CIRUGÍA del commit:** app.js y tacpro.html llevan cientos de hunks
  ajenos — el commit se hizo con artifacts/f36_stage_mixtos.py (HEAD +
  solo las ediciones F3.6 por string replacement: la derivación del nivel,
  la honestidad del strengthDelta, el coverageBoost y la unión de
  cobertura + la etiqueta de veteranía; node --check, parseo de scripts
  del html, barrido anti-mezcla de positionTraining/POSITION_FINE/
  targetFine/fineTarget/flagEmoji intacto, indexación por
  hash-object+update-index). Los archivos propios van enteros:
  stafftree/staffdef/staff/i18n, los dos tests, los dos smoke de la
  línea y este documento.
  **Quedó fuera y por qué:** las 4 maestrías excluyentes del doc 06
  esperan a F7 con todas las de la línea; la aceleración del entrenamiento
  de reconversión adulto (posible consumidor fino de seg.desarrollo)
  queda documentada en el propio comentario de la rama como territorio de
  la línea de entrenamiento posicional cuando esa mecánica exista —
  cablearla hoy sería inventar el consumidor.
- **F3.7 LOS ÁRBOLES REALES DEL PREPARADOR FÍSICO Y EL MÉDICO** — commit
  `477c38f` de la tanda anterior (hash anotado al abrir esta sesión). La
  fila C-ANX entera y la discrepancia §D-14 saldada: eran las dos plazas
  que rendían ENTERAS por el puente de nivel y concentraban la mayor
  deuda de especies huérfanas del sistema viejo. Regla de oro intacta —
  ningún nodo sin consumidor real localizado.
  **LOS ÁRBOLES.** Preparador: 3 ramas / 13 nodos investigables.
  `prep.cargas` es la cadena de la metodología (fundamentos 0.5 →
  periodización 0.7 → dirección 0.85) alimentando `fisico_equilibrado`
  con scaling `quality` sobre `resistencia`; `prep.capacidades` tiene las
  tres subcadenas de velocidad/fuerza/resistencia (0.5→0.7 cada una) y
  una pieza integral avanzada (0.85 en las TRES claves a la vez — el
  multi-efecto honesto del trabajo físico completo) que exige las tres
  especializaciones intermedias; `prep.recuperacion` es la cadena de
  forma (0.5/0.7/0.85) alimentando `forma_recupera`. Médico: 2 ramas / 8
  nodos. `med.prevencion` da profundidad real a `menos_lesiones`
  (0.5/0.7/0.85 sobre `prevencion`); `med.cuerpo` separa la organización
  del servicio (`gestion_medica`: organización 0.5 → protocolos 0.7 →
  dirección 0.85 sobre `evaluacion`) de la patología muscular
  (`musculares_cortas`: patología 0.5 → medicina muscular avanzada 0.7
  sobre `seguimiento`). Costes y semanas en la gramática de la línea
  (12-44 M de catálogo, 6-22 semanas, afinidad ±25%).
  **LOS CONSUMIDORES — gramática exacta documentada en league.js.** El
  ritmo de entrenamiento ya no usa `level('preparador')`:
  `prep = 0.7 + min(fisico_equilibrado,1)×0.75` — el suelo 0.7 del puesto
  vacante queda bit a bit y la profundidad experta llega al techo 1.45
  del nivel-10 legado sin romperlo; el mismo factor gobierna la
  conversión posicional de núcleo. Las capacidades aceleran dimensiones
  honestas: `velocidad_plus` solo VE y `fuerza_plus` solo FE con coef
  ×0.2 en composición multiplicativa propia (nunca dentro del tope
  filial, porque el preparador trabaja con toda la plantilla); PA/EN/RE
  quedan quietos por diseño. `enduranceFormMul =
  1-min(resistencia_plus×0.5,0.5)` mitiga el coste completo de forma del
  partido y compone con EFORMA y la consistencia del portero sin
  sustituirlas. `formRecovery = 5+min(forma_recupera,1)×5` mantiene el
  suelo 5 y llega exactamente al +10 del legado. En el cuerpo médico,
  `injuriesWeek` sustituye `level('medico')×0.10` por
  `gestion_medica×0.5` (el fx experto reproduce el 0.5 del nivel-5
  legado) conservando el tope combinado 0.85; `musculares_cortas` suma en
  la familia muscular de `scopedRecovery` con coef propio ×0.25 dentro
  del tope 0.5 intacto. `injuryChance` pierde el término de nivel del
  médico: quedan prevención investigada (`menos_lesiones`), césped,
  presión/desgaste y mitigación por `control_cargas`; la recalibración
  queda documentada en el propio comentario (la envolvente histórica se
  conserva en rango por la vía del oficio, y muere la cola penalizadora
  del novato que inventaba el puente).
  **LA SUPERFICIE honesta.** La tarjeta de entrenamiento de alipro ya no
  dice «nivel»: muestra «metodología X — ritmo ×...» derivando
  `prepNivel` del fx en escala familiar 0-5. La coherencia numérica es
  exacta y está documentada: `0.7+0.15×metodología` compone la gramática
  nueva porque 0.15×5=0.75 — no es un puente escondido, es la misma
  verdad en la escala que la pantalla ya entendía. La siembra del
  preparador hacia el asesor (`fitnessCoach.level`) usa la misma
  profundidad honesta.
  **MIGRACIÓN pineada.** Las cinco especies del preparador y las especies
  deportiva/muscular del médico dejan de ser huérfanas y se anclan bit a
  bit por la vía genérica; la prevención ya estaba anclada desde F3.3.
  La escalera reconoce oficio SIN regalar profundidad: el preparador
  integral fuerte reconoce la cadena de cargas entera (fundamentos →
  periodización → dirección) y reproduce su máximo legado exacto, pero no
  concede `velocidad_plus` ni `forma_recupera`; el médico deportivo
  reconoce organización/protocolos/dirección y el muscular su subcadena,
  sin cruzar claves. `diagnostico` permanece sin ancla y documentado:
  `lesiones_precisas` no tiene hoy decisiones de incertidumbre en vivo
  que lo consuman y fingirlo sería renombrado.
  **HARNESS adaptados a la verdad nueva (no al revés).** `smoke-staff`
  medía el contrato muerto `0.7+0.15×level` y además leía el fx en una
  clave inexistente (`form`) que dejaba el control vacío: ahora fija el
  oficio integral ANTES de sembrar el iframe, espera la multiplicadora
  exacta derivada del fx vivo, exige la palabra «metodología» y mide la
  muerte del efecto sobre las cinco claves reales del preparador.
  `smoke-i18n-staff` ejercitaba el «sin plan de formación» del médico,
  que era cierto antes de F3.7 y ya no: la ficha ejercita ahora el nodo
  vivo «Organización del servicio médico» y su descripción en it/fr/de,
  y el inventario suma las 47 filas nuevas (5 ramas + 21 nombres + 21
  descripciones) hasta 596 claves × 7 idiomas sin fallback.
  **VERIFICACIÓN COMPLETA.** npm test 121/121; `smoke-staff-tree` verde
  entero A-Q con la sección Q nueva: Q0 camino real de investigación de
  `med.cuerpo.organizacion`; Q1 ratio exacto `(0.7+fx×0.75)/0.7` medido
  en trabajo acumulado real en las cuatro dimensiones; Q2 boosts VE/FE
  exactos con PA/EN de controles negativos; Q3 mitigación de forma en
  partido real con réplica exacta del coste completo; Q4 recuperación
  exacta `5+fx×5`; Q5 `gestion_medica` en `injuriesWeek` con RNG clavado
  entre umbrales; Q6 `musculares_cortas` en la familia muscular con
  articular intacta y tope 0.5; Q7 control negativo de la muerte del
  puente (nivel 8/7→1 no mueve `injuryChance`, `enduranceFormMul` ni
  `formRecovery` ni un decimal); Q8 conversión posicional de núcleo con
  el mismo ratio exacto. Regresión: `smoke-staff` OK,
  `smoke-i18n-staff` VERDE, `smoke-empleados-grid` TODO VERDE,
  `smoke-alineacion-ds` 82/82, `smoke-carrera` 30/30, `smoke-tacpro`
  PASS 0 fallos y `smoke-position-training` PASS en el working tree
  mixto; npm run build verde y `git diff --check` limpio.
  **CIRUGÍA del commit:** `league.js`, `app.js` y `alipro.html` llevan
  trabajo ajeno de la línea de entrenamiento posicional fino — el commit
  se hizo con `artifacts/f37_stage_mixtos.py` (HEAD + solo las ediciones
  F3.7 por string replacement; `node --check` en app/league, parseo del
  script inline de alipro, barrido anti-mezcla de `POSITION_FINE`/
  `targetFine`/`fineTarget`/`positionTrainingEstimate`/
  `setPositionTrainingPause`/`stopPositionTraining` intacto, e identidad
  funcional verificada entre lo staged y las líneas ya medidas del
  working tree). Los archivos propios van enteros: stafftree.js, i18n.js,
  los dos tests, smoke-staff-tree, smoke-staff, smoke-i18n-staff y este
  documento. OJO documentado: la adaptación de `positionTrainingEstimate`
  (prepLevel/weekly replicando la gramática) permanece en el working tree
  porque esa función ENTERA pertenece a la línea fina y no existe en
  HEAD; la recogerá su propio commit. En este commit Q8 mide el
  consumidor de núcleo que sí existe en HEAD — la conversión posicional
  usa la misma variable `prep` — así que no hay inconsistencia en lo
  commiteado.
  **Quedó fuera y por qué:** `diagnostico` sigue huérfano documentado;
  las maestrías/exclusividades y sinergias esperan a F7; las ramas de
  diagnóstico, recaídas o readaptación exigen mecánica nueva honesta (F6)
  antes de colgar nodos de ellas.
- **F3.8 LOS ÁRBOLES REALES DE DIRECCIÓN DEPORTIVA, ECONOMÍA, INSTALACIONES
  Y ANÁLISIS DE RIVALES** — commit `1697322` (anotado al abrir la sesión
  de F4.1). Con ella **F3 queda cerrada**: todos los roles vivos
  con consumidor cableado tienen árbol real. Regla de oro intacta — ningún
  nodo sin consumidor real localizado, y una sola rama por plaza como
  inventario honesto de lo que rinde hoy (el rehabilitador ya era el
  precedente: prohibido inflar el árbol con nodos decorativos).
  **LOS ÁRBOLES.** Las cuatro plazas reciben UNA rama con la cadena de
  tres de su oficio en la gramática de la línea (magnitudes 0.5/0.7/0.85,
  costes 12/22/40 M, 6/12/20 semanas, tiers fundamentos/intermedio/
  avanzado, scaling `quality` sobre la misma característica que alimenta
  el efecto — el invariante de las cadenas mono-clave). `dir.mercado`
  (Mercado y fichajes): negociación de traspasos → red de representantes
  → dirección de mercado, alimentando `fichajes_mas_baratos` sobre
  `negociacion`. `fin.control` (Control económico): ordenación del
  presupuesto → eficiencia operativa → dirección económica, alimentando
  `gastos_menores` sobre `control_gastos`. `ins.obras` (Obras y proyectos):
  gestión de proyectos → ejecución de obras → dirección de infraestructura,
  alimentando `obras_eficientes` sobre `planificacion`. `ana.rival`
  (Estudio del adversario): videoanálisis de partidos → patrones y
  debilidades → informe integral del rival, alimentando `debilidades_rival`
  sobre `debilidades`.
  **LA DECISIÓN DEL ANALISTA (matriz C-ANX).** La plaza queda separada y
  documentada, jamás clon del segundo ni renombrado de `seg.rival`: el
  analista trabaja el informe/estudio del adversario (su cadena produce
  SOLO `debilidades_rival`) y el segundo lo integra en la preparación
  táctica (`seg.rival` produce `info_rival` y `asesor_analisis`). Las dos
  claves son distintas, comparten capgroup `rival-info` y componen
  complementariamente en el consumidor: `prec = 1-(1-debilidades_rival)×
  (1-info_rival)` — el informe y la integración se necesitan mutuamente y
  ninguna sustituye a la otra. Los textos no se reutilizan: pino en tests
  de que ningún nombre ni descripción del árbol del analista coincide con
  los del segundo.
  **LOS CONSUMIDORES — gramática exacta medida sin tocar league.js** (los
  cuatro ya estaban cableados desde F1): `transferPrice` cobra
  `round(precio×(1-fmb×0.10-mc×0.04)×10)/10` — el director y el secretario
  alimentan claves DISTINTAS con coeficientes propios en la misma fórmula;
  `weeklyWages` es la suma real de contratos de la plantilla más el coste
  operativo del staff `suma/38×(1-fx×0.06)` — solo la parte operativa se
  descuenta, las nóminas de los jugadores jamás las roza el financiero;
  `buyUpgrade` cobra `round(u.cost×(1-fx×0.15)×10)/10` con ledger y caja
  coherentes; `rivalSpread` abre la horquilla `4×(1-prec)` con la
  composición complementaria — 4 abierta sin las plazas, exactitud total
  (horquilla 0 y valoración exacta) con ambas claves en 1.
  **MIGRACIÓN pineada (tests/staffTreeMigration).** Las cuatro especies
  con consumidor (`director.negociador`, `financiero.ahorro`,
  `instalaciones.mejoras`, `analista.rivales`) se anclan bit a bit por la
  vía genérica y la escalera reconoce la cadena de su propia clave con la
  guarda estricta: el negociador fuerte (negociación 70, experiencia 50)
  reconoce las tres piezas enteras porque sus contribuciones 0.40/0.56/0.68
  no superan el ancla 0.70, y el débil se corta exactamente en el
  fundamentos que empata la frontera (0.40 ≤ 0.40) — reconocer oficio
  jamás refuerza el máximo. El analista es rol open pero migra por la
  misma vía genérica y jamás reconoce ni produce `info_rival`. Las ocho
  especies huérfanas quedan documentadas sin ancla y con escalera inerte:
  `alertas_plantilla`/`coherencia` (sin consumidor honesto de alertas ni
  coherencia de plantilla hoy), `inversiones_rentables`/`credito_mejor`/
  `prevision` (territorio económico de F6 si se aborda — no se inventa
  aquí) y `estadio_mejor`/`mantenimiento_barato` (sin consumidor honesto
  de rendimiento de instalaciones ni mantenimiento semanal propio).
  `TREE_MIGRATION_VERSION` no se mueve de 3: no hay fusión ni reescritura
  de anclas y la profundidad nueva no se regala retroactivamente a saves
  ya traducidos, siguiendo el precedente documentado.
  **HARNESS adaptados a la verdad nueva.** `smoke-staff-tree` suma la
  sección R entera: R0 contratación real del analista por la bolsa y las
  cuatro fichas mostrando su árbol investigable con el botón operativo
  (ya no dicen «sin plan de formación en este puesto»); R1 camino de
  investigación REAL POR UI — clic honesto en Investigar de la ficha del
  director, completado por jornada y rindiendo en el precio con la
  gramática replicada y la duración de afinidad exacta (±25%, no el
  catálogo en crudo); R2 `transferPrice` al céntimo con fx 0/0.5/1 exactos
  (100/95/90), composición con `mejores_condiciones` 0.8 del secretario
  (86.8 exacto) y controles negativos con las otras tres claves vivas;
  R3 `weeklyWages` con la plantilla aislada al céntimo poniendo los
  salarios del staff a cero un instante (wageOf es interno) — gramática
  replicada coeficiente a coeficiente y anti-apilamiento medido con la
  TRAZA exacta (fx = máximo de las 4 contribuciones, jamás suma — la
  primera redacción asumió que el ancla dominaba siempre y la medición
  real demostró que la cadena puede superarla componiendo por máximo,
  que es exactamente el comportamiento correcto); R4 dos compras reales
  de obra (control al catálogo 60M sin fx, experimento 82.3M exacto de
  ×(1-0.57×0.15) sobre 90M) con ledger y caja coherentes al céntimo;
  R5 `rivalSpread` con la composición complementaria exacta, exactitud
  total con ambas claves en 1 y principio 4 — la corrección fina de la
  gramática replicada: la horquilla es `4×(1-prec)` con `prec` en dos
  pasos como en el consumidor (se simplifica a `4×(1-deb)×(1-info)`,
  jamás al complemento — la primera redacción colapsó la fórmula y los
  controles la delataron) y la reapertura se mide con la integración a
  0.9 porque al techo sería 0 con cualquier residuo.
  `smoke-i18n-staff` suma las 28 filas nuevas (4 ramas + 12 nombres + 12
  descripciones) hasta 624 claves × 7 idiomas sin fallback, contrata al
  analista con attr determinista y las cuatro fichas ejercitan la entrada
  de su cadena traducida en it/fr/de — el rol, la característica y la
  especie del analista ya estaban inventariados desde F3.1 y no se
  duplican. `smoke-staff`/`smoke-empleados-grid`/`smoke-carrera` no
  necesitaron adaptación: ninguna expectativa suya dependía del vacío.
  **VERIFICACIÓN COMPLETA.** npm test 135/135 (14 nuevos: gramática de
  las cuatro cadenas, efectos/consumidores/capgroups/FX_ATTR, huérfanos
  documentados sin fingir, decisión del analista pineada, anti-apilamiento
  y stateOf honesto en catálogo; ancla bit a bit, escalera con guarda
  estricta y cortes exactos, huérfanos inertes y fichaje nuevo sembrado
  en migración); npm run build verde; `smoke-staff-tree` OK entero A-R;
  `smoke-staff` OK; `smoke-i18n-staff` VERDE; `smoke-empleados-grid` TODO
  VERDE; `smoke-carrera` 30/30. `smoke-alineacion-ds` no aplica: la tanda
  no toca app.js, alipro ni nada del motor de partido — solo el catálogo
  de stafftree, filas de datos i18n y harnesses/tests de la línea.
  **CIRUGÍA del commit:** ninguna necesitada — la tanda toca solo archivos
  propios de la línea (`stafftree.js`, `i18n.js`, los dos tests,
  `smoke-staff-tree.mjs`, `smoke-i18n-staff.mjs` y este documento), cada
  uno con hunks contiguos de esta sesión verificados uno a uno, y el
  barrido anti-mezcla (`POSITION_FINE`/`targetFine`/`fineTarget`/
  `positionTrainingEstimate`/`setPositionTrainingPause`/
  `stopPositionTraining`/`flagEmoji`/`reconversion`) sale vacío en todos
  los diffs staged. El trabajo ajeno de la línea de entrenamiento
  posicional fino sigue intacto en el working tree sin arrastrar.
  **Quedó fuera y por qué:** las ocho especies huérfanas enumeradas (sus
  consumidores son territorio de F6: economía de inversión/crédito/
  previsión, alertas y coherencia de plantilla, rendimiento y
  mantenimiento de instalaciones — cada una exige mecánica nueva honesta
  medida antes de colgar nodos); las maestrías/exclusividades y sinergias
  esperan a F7; los roles inertes del catálogo viejo (`entrenador`,
  `contable`, `estadio`, `mantenimiento`, `cesped`, `seguridad`,
  `director_general`, `administracion`, `comunicacion`, `prensa`,
  `marketing`, `comercial`, `analista_mercado`) siguen sin árbol porque
  no son plazas vivas del juego — su destino es la limpieza final de F7.
- **F4.1 EL MODAL DE EMPLEADO POR PESTAÑAS — esqueleto real, cabecera
  KPI y las pestañas Resumen e Investigación activa vivas** — commit
  `e7b1441` (anotado al abrir la sesión de F4.2). Primera
  tanda de F4, ejecutada vertical.
  **LA CUENTA DE PESTAÑAS, reconciliada y documentada:** el doc 10
  (`docs/sistema empleados/10-INTERFAZ-Y-EXPERIENCIA.md`) lista SIETE
  pestañas — Resumen, Árboles, Investigación activa, Rasgos y talento,
  Sinergias, Historial, Contrato — y la matriz §F de este documento
  abreviaba «seis». Manda el doc 10: la ficha monta las siete, y la
  matriz queda corregida en su fila F4. En F4.1 viven DOS con contenido
  real trasplantado (Resumen e Investigación activa); las otras cinco se
  muestran deshabilitadas (`aria-disabled`, fuera del recorrido por
  flechas) con tooltip honesto que nombra lo que alojarán y SIN panel —
  esqueleto real, jamás contenido falso de relleno. Decisión de
  accesibilidad documentada: las deshabilitadas siguen enfocables para
  que el tooltip sea descubrible también por teclado, y el recorrido de
  flechas/Home/End salta solo por las operativas (patrón WAI-ARIA de
  activación automática con el foco devuelto tras el repintado).
  **EL TROCEADO DE F4 (vertical, una pieza completa por tanda):**
  F4.1 esqueleto + cabecera KPI + strip + Resumen/Investigación (esta);
  F4.2 pestaña Árboles con el visor de diagrama (zoom/scroll interno,
  estados de nodo, filtros, advertencias antes de invertir); F4.3 Rasgos
  y talento (sin puntuación universal, doc 10) + Sinergias en estado
  honesto vacío documentado (la mecánica no existe — ver doc 04 — y la
  pestaña lo dirá sin decoración) + Historial cronológico real + la
  reorganización de la zona Contrato; F4.4 el comparador
  titular↔candidato/empleado del mismo puesto.
  **LO QUE SE MONTÓ.** Cabecera KPI siempre visible: avatar, nombre,
  puesto, especialidad, edad/sueldo/años de contrato, las ESTRELLAS
  derivadas del aprendizaje del árbol (visualización documentada ya
  presente en la rejilla — nunca mecánica) y el aviso de jubilación; el
  «Nivel X/10» legado congelado SALE de la superficie (solo vive en el
  save para auditoría de migración, §E). El strip de la investigación en
  curso queda SIEMPRE VISIBLE fuera de las pestañas (matriz F4) con
  nodo, semana real, coste semanal, pagado, pausa por fondos, barra y
  cancelación armada. Resumen trasplanta especialidad con efecto y
  barras valor/potencial; Investigación activa trasplanta el catálogo
  operativo entero y AÑADE la nota de la invariante («una sola
  investigación activa por profesional — termina o cancela la actual
  para empezar otra») — cambio de superficie honesto: con una activa los
  disponibles ya no se esconden, se muestran deshabilitados para
  planificar (antes la ficha mostraba solo la activa). Renovar/despedir
  quedan fuera de las pestañas por ser operaciones del ciclo de vida; la
  pestaña Contrato de F4.3 reorganizará esa zona.
  **HARNESS adaptados a la verdad nueva, documentado en cada cabecera:**
  `smoke-empleados-grid.mjs` suma la sección 9b permanente (esqueleto
  ARIA con ids emparejados, siete pestañas con dos vivas y cinco
  `aria-disabled` con tip y sin panel, teclado end-to-end con foco
  devuelto y recorrido circular saltando deshabilitadas, contenido
  correcto por pestaña, strip visible en ambas, cancelación armada
  end-to-end por el strip con reinicio real por UI); `smoke-staff-tree.mjs`
  activa la pestaña Investigación con el helper `tabInv()` antes de
  ejercitar el catálogo (los clics en Investigar y las lecturas innerText
  la necesitan visible; las sondas querySelector alcanzan el DOM entero
  y no se tocan); `smoke-i18n-staff.mjs` lee las dos pestañas de verdad
  y suma las 12 claves nuevas al lote (636 totales — «Historial» y
  «Contrato» reutilizan filas ya inventariadas por misma acepción
  exacta); `smoke-staff.mjs` no necesitó cambios (la superficie que
  ejercita vive en Resumen, la pestaña por defecto).
  **VERIFICACIÓN:** `npm test` 135/135; build verde;
  `smoke-empleados-grid` TODO VERDE (9b incluida); `smoke-staff` OK;
  `smoke-staff-tree` OK entero (A-R, las secciones de ficha adaptadas);
  `smoke-i18n-staff` VERDE — 636 claves del lote ×7 idiomas sin
  fallback, recorrido it/fr/de con la lectura por pestañas;
  `smoke-carrera` PASS 30/30; `smoke-alineacion-ds` 82/82 PASS
  (obligatorio al tocar app.js — lanza con `SMOKE_URL`, no argv).
  **CIRUGÍA del commit:** `public/js/app.js` y `public/css/styles.css`
  están MIXTOS con la línea ajena de entrenamiento posicional
  fino/táctica — el índice se construyó con `artifacts/f41_stage_mixtos.py`
  (conservado como evidencia; artifacts/ está gitignored): HEAD + solo
  los nueve hunks propios de app.js (declaración de empTab, el bloque
  F4.1 de helpers que sustituye a empResearchHtml, la reescritura de
  SECTIONS.empleado en tres hunks, la estrella de cabecera, el reset en
  closeModal, la acción emp-tab y la navegación por teclado) y el hunk
  propio de styles.css (el bloque .emp__tabs/.emp__panel/.empinv--strip/
  .emp__stars). El mini-aplicador exige contexto exacto de HEAD, node
  --check valida el resultado y el barrido anti-mezcla (POSITION_FINE,
  targetFine, fineTarget, positionTrainingEstimate,
  setPositionTrainingPause, stopPositionTraining, flagEmoji,
  reconversion, contextmenu, user-select, natCanon) sale vacío. Los
  hunks ajenos identificados y dejados fuera: la canonización de
  nacionalidades de los packs, el user-select/contextmenu anti-edición,
  los positionTraining* y la retirada de L.save() redundantes del plan
  pro. Staging normal del resto: `i18n.js`, los tres harnesses y este
  documento.
  **Quedó fuera y por qué:** el visor de diagrama (F4.2), las pestañas
  Rasgos/Sinergias/Historial/Contrato (F4.3) y el comparador (F4.4) son
  sus tandas del troceado; tabindex roving explícito no se implementó —
  las dos operativas quedan ambas en el orden de tabulación y el
  recorrido de flechas es el patrón exigido, comportamiento verificado
  end-to-end en 9b.
- **F4.2 LA PESTAÑA ÁRBOLES CON EL VISOR DE DIAGRAMA del árbol de
  aprendizajes** — commit `3d94271` (anotado al abrir la sesión de
  F4.3). Segunda tanda de F4, ejecutada vertical: la pestaña
  cobra vida con el árbol COMPLETO del oficio en diagrama, y la cuenta de
  pestañas vivas pasa a tres (Resumen, Árboles, Investigación activa) —
  el tooltip honesto de «llega en una entrega próxima» muere con ella.
  **LA FORMA DEL VISOR, validada contra el doc 10 y la verdad
  estructural del catálogo:** las ramas son CARRILES HORIZONTALES
  apilados en el orden de declaración del rol con su nombre en cabecera;
  el eje X NO es el tier crudo sino la PROFUNDIDAD TOPOLÓGICA real del
  DAG (dentro de un mismo tier hay cadenas — sec.mercado encadena tres
  fundamentos —, así que la columna de un nodo es 1 + la máxima
  profundidad de todos sus requisitos, alineada globalmente entre
  carriles). El hueco vacío de una rama que arranca profunda (negociación
  exige antes inversión en mercado) es la verdad del catálogo, no un
  defecto de maquetación. Implementación híbrida HTML+SVG sin frameworks:
  nodos como botones accesibles (foco, clic, tooltip) sobre una capa SVG
  que solo dibuja aristas — continua = requisito obligatorio (all),
  discontinua = puerta any (una de varias vías) —, con las aristas
  cross-branch atravesando carriles cuando la dependencia cruza ramas
  (16 puertas reales en el catálogo, incluidas direcciones que exigen una
  de varias ramas). Los estados se distinguen por color Y etiqueta
  textual, nunca solo color: aprendido (oro, ✓), en curso (borde vivo
  con barra de progreso real), disponible, bloqueado (atenuado, tooltip
  con el requisito que falta nombrado), excluido (rojizo — la maquinaria
  existe aunque el catálogo aún no tenga grupos excluyentes: 0 nodos
  exclusivos, 0 ocultos, 0 unlocks — no se inventan casos). El zoom es
  auto-ajuste al ancho en la apertura (fit), con botones discretos +/−/fit
  y ctrl+rueda sobre el lienzo como gesto estándar; el scroll interno es
  el nativo del viewport (sin arrastre para pan, decisión documentada en
  el bloque CSS — el lienzo no es un mapa infinito y el fit lo hace
  innecesario). Los filtros por chips (todos/aprendidos/en curso/
  disponibles/bloqueados/avanzados+) RESALTAN atenuando lo no coincidente
  — jamás recortan: la cuenta de nodos no se mueve con ningún filtro,
  como manda el doc 10 («no recortar el árbol completo»).
  **EL DETALLE ANTES DE INVERTIR (doc 10: «descripción, requisitos,
  coste, duración, efecto real y contrapartidas»):** chips de rama/tier/
  estado, la descripción como narrativa honesta del efecto (la misma
  representación que el panel de despido de F2 y la pestaña Investigación
  — escrita en términos de juego con escalada cualitativa entre tiers) y,
  cerrando la auditoría de la entrega, la línea de EFECTO REAL computada:
  el porcentaje de la magnitud de catálogo que rinde con ESTE profesional
  según su característica de escalado y su experiencia — `scaleOf` queda
  exportado de staff.js (misma verdad, jamás duplicada) porque la
  magnitud cruda («0.85») sin consumidor no significa nada para el
  usuario y sería falsa precisión. Requisitos desglosados con marca de
  cumplido/faltante y la puerta any explícita («al menos una de estas
  vías»); presupuesto real modulado por afinidad con la nota del
  atributo; las contrapartidas reales del sistema: la advertencia de la
  activa nombrando lo ya invertido y la del grupo excluyente. La acción
  Investigar se ofrece también desde el diagrama con el MISMO
  data-action y la misma invariante — una sola verdad de estado,
  verificada en las dos direcciones (deshabilitada con activa en 9c,
  arranque real sin activa en 12b).
  **HARNESS adaptados a la verdad nueva, documentado en cada cabecera:**
  `smoke-empleados-grid.mjs` — la 9b pasa a la verdad de tres pestañas
  vivas (cuatro deshabilitadas, el recorrido de teclado atraviesa
  Árboles) y suma la 9c permanente: el diagrama monta TODOS los nodos
  del catálogo del secretario (conteo contra STAFFTREE, jamás cifra
  mágica), carriles = ramas, aristas continuas/discontinuas contadas
  contra los requisitos all/any del catálogo, estados distinguibles (en
  curso con barra real de la investigación reiniciada por UI en 9b,
  aprendido dorado por cirugía honesta de knowledge con su dependiente
  liberado), detalle del disponible con presupuesto real + advertencia
  de la activa + efecto real computado, detalle del bloqueado con
  requisitos desglosados y puerta any sin acción imposible, toggle de
  deselección, filtros sin recorte, zoom completo y scroll interno con
  reset determinista (los clics de playwright dejan el viewport
  desplazado al máximo — la primera versión de la aserción medía mal);
  y la 12b cierra el ciclo con el clic REAL de Investigar desde el
  diagrama sobre el secretario recién contratado. `smoke-i18n-staff.mjs`
  — la lectura de la ficha concatena las TRES pestañas vivas y en
  Árboles pulsa un nodo de verdad para leer el detalle en el idioma;
  el lote suma 29 claves y retira la fila muerta del tooltip (inventario
  636 → 664). `smoke-staff-tree.mjs` no necesitó cambios (ejercita el
  catálogo por la pestaña Investigación, que sigue viva).
  **VERIFICACIÓN:** `npm test` 135/135; build verde;
  `smoke-empleados-grid` TODO VERDE (9b adaptada, 9c y 12b incluidas);
  `smoke-staff` OK; `smoke-staff-tree` OK entero (A-R);
  `smoke-i18n-staff` VERDE — 664 claves del lote ×7 idiomas sin
  fallback, recorrido it/fr/de con la lectura de tres pestañas (OJO:
  la primera pasada cazó un fallo real de la entrega — la fila del
  efecto real se insertó con seis traducciones, sin ruso, desplazando
  ja/zh — reparada y re-verificada); `smoke-carrera` PASS 30/30;
  `smoke-alineacion-ds` 82/82 PASS.
  **CIRUGÍA del commit:** `public/js/app.js` y `public/css/styles.css`
  siguen MIXTOS con la línea ajena de entrenamiento posicional
  fino/táctica — el índice se construyó con
  `artifacts/f42_stage_mixtos.py` (conservado como evidencia): HEAD +
  solo los nueve hunks propios de app.js (estado del visor junto a
  empTab, activación de EMP_TABS y retirada del tooltip muerto, el
  bloque completo del visor, la inserción del panel y la composición de
  los tres paneles, los resets en closeModal, las acciones del visor y
  el listener ctrl+rueda) y el hunk propio de styles.css (el bloque
  .emptree entero — el hunk del user-select anti-edición es ajeno y se
  quedó fuera). Mini-aplicador con contexto exacto, node --check del
  resultado, barrido anti-mezcla vacío. Staging normal del resto:
  `public/js/staff.js` (scaleOf exportado — sin mezcla, verificado con
  el mismo barrido), `public/js/i18n.js`, los dos harnesses y este
  documento.
  **Quedó fuera y por qué:** la navegación por familias no necesita
  chrome adicional — los carriles SON las familias del catálogo real y
  sus cabeceras las nombran; el arrastre para pan se descartó
  documentadamente (el fit al ancho y el scroll nativo bastan para
  lienzos de este tamaño: el mayor, los ojeos, cabe con fit ~55%); las
  pistas de nodos ocultos no existen porque el catálogo no tiene nodos
  ocultos — cuando entren, el visor los representará.
- **F4.3 LAS CUATRO PESTAÑAS RESTANTES del modal de empleado** — commit
  `ead47a4` (anotado al abrir la sesión de F4.4). Tercera
  tanda de F4, ejecutada vertical completa: Rasgos y talento, Sinergias,
  Historial y Contrato cobran vida de una vez y el modal queda COMPLETO
  en navegación — las siete pestañas vivas, cero deshabilitadas, el
  recorrido de teclado circular atraviesa las siete y el tercer elemento
  «ready» de EMP_TABS muere con EMP_TAB_TIPS y sus cuatro tooltips de
  «entrega próxima» (copy de superficie en construcción, no compat —
  mismo precedente que el tooltip de Árboles: las filas salen del
  inventario y de i18n.js).
  **LA FORMA DE CADA PESTAÑA, validada contra los docs 10/04 y la
  verdad del motor:**
  · **Historial — cronología real, nunca inventada.** Lee `emp.history`
    reciente-primero con fecha legible (Jornada n + fecha larga vía
    `L.eventAt`) y el tipo en lectura humana. La tanda empezó a apuntar
    lo que el motor no apuntaba — cambio de motor pequeño y honesto
    decidido documentadamente: fichaje real en `hireStaff`, renovación
    manual en `renewStaff` (ambos en league.js con la fecha de la firma),
    renovación automática en `seasonPass` (staff.js, `ev: null` — se lee
    «entre temporadas» porque no hay jornada) y la semilla honesta de
    «fichaje anterior al registro del club» para los titulares del
    arranque, tanto en `migrateOrInit` como en `translateLegacyEmployee`
    (los legados también ficharon antes del registro). Tipos en lectura:
    fichaje/fichaje-legado/renovación (manual y automática
    diferenciadas)/aprendizaje completado/investigación iniciada/
    cancelada — la cancelación distingue la voluntaria (pérdida de lo
    invertido) de la extinción de catálogo con devolución, por la
    presencia del importe —/migraciones de saves legados. Los tipos
    desconocidos se muestran en crudo sin inventar: la cronología es la
    verdad o no es.
  · **Contrato — lectura de la verdad contractual, sin trasplante de
    acciones.** Sueldo e indemnización con `mMoney1` (decimales exactos
    — el coste que se muestra es el coste que se firma, nada de 4.8
    redondeado a 5), la indemnización recomputada con la fórmula real
    (`Math.max(0.5, años×0.5)×sueldo`) y su regla explicada en lectura,
    años restantes, la renovación determinista de `staffRenewalInfo`
    cuando procede (último año), la advertencia de «no renovar» cuando
    existe, la política de renovación automática al expirar, la
    jubilación prevista con edad y el pie que conecta la lectura con las
    decisiones del pie de ficha. DECISIÓN documentada: las acciones
    (renovar/despedir) NO se trasplantan ni se duplican — siguen en el
    pie con su armado explicado de doble activación y la pestaña es
    lectura pura, porque dos superficies de activación para la misma
    verdad serían dos verdades que mantener.
  · **Rasgos y talento — dato innato real + cierre honesto, sin
    puntuación universal (doc 10 explícito).** Lo que SÍ es verdad: la
    especialidad de origen con su efecto, las características ordenadas
    por techo con valor·potencial y la afinidad recomputada en vivo con
    `STAFF.affinityMod` (exportado en la tanda — positivo = investiga
    afín más rápido, «−N%» verde; negativo «+N%» rojo, clases semánticas
    --fast/--slow), y las universales CON consumidor (experiencia —
    calidad de aplicación — y profesionalidad — valoración —). Liderazgo
    y lealtad NO se muestran deliberadamente: no tienen consumidor en el
    motor y enseñarlos sería decoración fingiendo mecánica. El cierre
    honesto nombra los rasgos de personalidad del diseño (aprendiz
    veloz, innovador, meticuloso) y dice que no existen hoy como
    mecánica.
  · **Sinergias — estado honesto desnudo del doc 04, cero simulación.**
    La mecánica no existe en el motor y la pestaña lo dice sin decoración
    ni contenido falso de relleno: ningún efecto combinado se produce,
    el catálogo no declara hoy ninguna combinación sinérgica (lectura
    real del catálogo — si algún día declara, la pestaña lo cuenta sin
    activar nada) y el diseño futuro se enlaza sin fingirlo presente.
  **HARNESS adaptados, documentado en cada cabecera:**
  `smoke-empleados-grid.mjs` — la 9b pasa a la verdad de SIETE pestañas
  vivas (cero deshabilitadas, aria completo en las siete, recorrido de
  teclado circular completo End→Contrato→wrap→Resumen) y suma la 9d
  permanente: el historial del secretario con la cronología real que la
  propia 9b produce (fichaje-legado + iniciada + cancelada + reiniciada
  — conteo exacto de verdad del motor, jamás cifras mágicas), reciente-
  primero, fechas legibles y la semilla honesta sin chip de fecha; los
  rasgos recomputados en vivo contra `STAFF.affinityMod`; sinergias
  honesta con cota de desnudez (<900 chars); el contrato verificado
  contra el motor con `STAFF.severance` recomputado. OJO la trampa que
  cazó la primera pasada: `mMoney1` escala por la era (`eraK` ×8 en
  2000/01 — el sueldo 48 canónico se lee «384 M pts») y la recomputación
  del harness replica la conversión de vista exacta, agrupación incluida
  — comparar contra el número crudo del motor es comparar contra un
  número que el usuario jamás ve. `smoke-i18n-staff.mjs` — la lectura
  concatenada de la ficha suma las cuatro pestañas con el clic honesto;
  el lote pasa de 664 a 695 (35 filas nuevas − 4 muertas), las
  plantillas interpoladas suman los eventos del historial y la
  jubilación («{age}» entra en la red de huecos sin rellenar) y el
  secretario ejerce positivos nuevos en it/fr/de (especialidad de
  origen, cierre honesto de rasgos, sinergias, fichaje anterior al
  registro e inicio de investigación en la cronología, coste de despido).
  **VERIFICACIÓN:** `npm test` 135/135; build verde;
  `smoke-empleados-grid` TODO VERDE (9b de siete, 9d incluida);
  `smoke-staff` OK; `smoke-staff-tree` OK entero (A-R);
  `smoke-i18n-staff` VERDE — 695 claves ×7 idiomas sin fallback ni
  huecos, recorrido it/fr/de con las siete pestañas concatenadas;
  `smoke-carrera` PASS 30/30; `smoke-alineacion-ds` 82/82 PASS.
  **CIRUGÍA del commit:** `public/js/app.js`, `public/css/styles.css` y
  esta vez también `public/js/league.js` siguen MIXTOS con la línea
  ajena de entrenamiento posicional fino/táctica — el índice se
  construyó con `artifacts/f43_stage_mixtos.py` (conservado como
  evidencia): HEAD + solo los seis hunks propios de app.js (EMP_TABS
  simplificada con la muerte de EMP_TAB_TIPS, empTabGo, el bloque de los
  cuatro builders con sus helpers, la composición de la tira y los
  paneles con el helper `panel()`, la línea de composición de los siete
  paneles y la navegación de teclado), los tres hunks propios de
  styles.css (el comentario rector del tablist, la retirada de las reglas
  muertas de aria-disabled y el bloque .emprt/.empsy/.emph/.empct) y los
  dos hunks propios de league.js (el apunte de fichaje en hireStaff y el
  de renovación en renewStaff). Mini-aplicador con contexto exacto,
  node --check de los dos JS resultantes, barrido anti-mezcla vacío.
  Staging normal del resto: `public/js/staff.js` (semillas de historial,
  renovación automática y affinityMod exportado — sin mezcla, verificado
  con el mismo barrido), `public/js/i18n.js`, los dos harnesses y este
  documento.
  **Quedó fuera y por qué:** los indicadores de sinergias en otras
  superficies que el doc 10 menciona no se tocaron — no hay mecánica
  que indicar; las acciones de contrato no se movieron del pie de ficha
  (decisión documentada arriba); liderazgo/lealtad siguen sin
  representación hasta que tengan consumidor real.
- **F4.4 EL COMPARADOR titular↔candidato del mismo puesto** — commit
  `0f042c0`. Cuarta y
  última tanda de F4 — **F4 QUEDA CERRADA**. La sesión que la abrió
  murió por rotación del bucle con la implementación aplicada en el
  working tree pero sin verificar ni commitear; esta sesión la reconstruyó
  desde los artifacts (`f44_edit_*.py`, `f44_hunks_*.txt`), encontró y
  reparó el defecto que la tenía bloqueada (ver más abajo) y la cerró.
  Lo construido:
  **(1) La superficie del doc 10 («Comparación de candidatos») vive en la
  bolsa de empleo, en dos lecturas:**
  · **VACANTE** — la conmutación Tarjetas|Comparación con la gramática
    nativa de las comptabs (la vista activa es la píldora deshabilitada,
    la alternativa la ghost clicable — mismo patrón que
    Clasificación/Resultados, nunca inventado). La tabla dimensional
    enfrenta a los tres candidatos lado a lado y la acción de fichar
    existe en las DOS vistas: misma operación, misma verdad armada de
    doble activación (el cfbox es compartido por toda la tabla —
    `armConfirm` aprendió a buscar el contenedor `.empcmp`).
  · **OCUPADO** — la ficha del titular ofrece «Comparar con el mercado»
    en su pie (junto a las acciones de ciclo de vida, que no se mueven:
    una sola superficie de activación por verdad, decisión de F4.1
    mantenida). El comparador enfrenta al profesional del club — primero,
    con su marca «En el puesto» — con los tres candidatos. Lectura pura
    para decidir ANTES de actuar: fichar en puesto ocupado no existe como
    flujo y no se finge — la tabla nombra el coste total del cambio
    (firma + indemnización recomputada con `STAFF.severance`) y la nota
    explica la vía real con la indemnización exacta interpolada y lo que
    no se transfiere (lo aprendido por el titular muere con él — doc 02).
  **(2) La tabla es dimensional, JAMÁS puntuación universal** (doc 02/10
  explícito): el «Nivel X/10» no aparece aunque las tarjetas lo sigan
  mostrando como valoración. Dimensiones: especialidad de origen con su
  efecto (las dos si la hay); características del oficio EN EL ORDEN
  DECLARADO DEL ROL — homogéneo entre columnas, porque el orden por
  techo de Rasgos es propio de cada profesional y aquí rompería la
  lectura cruzada — con valor·techo y la afinidad real recomputada con
  `STAFF.affinityMod` en variación de semanas («−N%» verde / «+N%»
  rojo, mismas clases semánticas que Rasgos); las universales CON
  consumidor (experiencia/profesionalidad — liderazgo/lealtad fuera,
  coherente con la pestaña); una fila por rama del catálogo real del
  oficio con los aprendizajes sobre los investigables — verdad del
  knowledge contra STAFFTREE: el candidato llega con 0 en todo porque
  su ancla de oficio no es formación (la verdad del alta hecha
  visible)—; «Conocimientos que faltan» contra el catálogo; jubilación
  prevista; sueldo con `mMoney1` (decimales exactos, eraK incluida);
  coste de la firma y, en ocupado, el coste total del cambio. El pie
  honesto nombra encaje/sinergias como mecánica inexistente hoy: la
  comparación se decide en las dimensiones visibles. El candidato del
  mercado ES un empleado completo del mismo modelo — no existe versión
  empobrecida, la verdad es homogénea en los dos lados.
  **(3) EL MERCADO ESTABLE — pieza de motor en league.js:** el borrado
  de `S.staffMarket[roleId]` en `fireStaff` muere. En el flujo anterior
  era código muerto (la bolsa solo se materializaba en vacante y fichar
  la consumía); con el comparador se volvía dañino — el usuario examina
  candidatos con el puesto aún ocupado y regenerar la bolsa tras el
  despido sería una traición (los profesionales comparados
  desaparecerían justo al ejecutar la decisión). Los que viste son los
  que esperan: la bolsa solo se consume al fichar. Persistencia sin
  tocarse y coherente: el save serializa S entero (el mercado cruza
  save/load intacto); la huella de dirty-check ya lo excluía (mirar no
  ensucia) y el carry del verano ya no lo arrastraba (mercado nuevo por
  temporada — ambas decisiones preexistentes y correctas). Mini-higiene
  incluida en el commit: el comentario de la muerte de investigaciones
  (F1.5) se reubica del bloque de salidas libres al de retiradas, que
  es del que habla.
  **(4) EL DEFECTO QUE BLOQUEÓ LA SESIÓN ANTERIOR, documentado como
  verdad de superficie:** la tira de empleados del desk NUNCA abre la
  ficha por pestañas — abre el INFORME del asesor (`SECTIONS.staff`:
  frase, nivel, «Ir a…»/«Ver todos los empleados»), superficie distinta
  desde siempre. La adaptación del harness i18n asumió que la tira
  abría la ficha y esperaba en vano el pie con «Comparar con el
  mercado» — timeout eterno sin fallo de `check` registrado (los check
  coleccionan, el timeout de playwright es fatal) y además leía el
  botón sobre un `txt` obsoleto del modal anterior. Reparado por el
  camino honesto de verdad: la tira abre el informe, su botón «Ver
  todos los empleados» abre la rejilla, la FICHA del médico abre el
  modal por pestañas y ahí el pie sí ofrece el comparador — ejercitado
  en los tres idiomas. Nada que reparar en el motor: la navegación es
  la diseñada desde F2.
  **VERIFICACIÓN:** `npm test` 135/135; build verde;
  `smoke-empleados-grid.mjs` TODO VERDE con las secciones nuevas —
  11cmp (la bolsa de la vacante conmuta: tabla de 3 columnas con attr
  recomputada contra el motor «36/75 +8%», firma exacta con eraK,
  ramas contra el catálogo real, fichaje end-to-end consumido DESDE la
  tabla con el armado explicado en el cfbox compartido; capturas
  `empleados-grid-comparador-vacante.png`) y 13 (el modo ocupado sobre
  el médico: cuatro columnas con el titular primero y su marca, sin
  acciones de fichar ni conmutación, nota con la indemnización exacta
  recomputada, coste total = firma+indemnización al céntimo de la
  conversión de vista, y la INVARIANTE del mercado estable: comparar →
  despedir → la bolsa ofrece a los MISMOS candidatos en el mismo orden;
  captura `empleados-grid-comparador-ocupado.png`) —; `smoke-staff.mjs`
  OK; `smoke-staff-tree.mjs` OK entero (A–R); `smoke-i18n-staff.mjs`
  VERDE — inventario 704 claves × 7 idiomas sin fallback ni huecos
  (las 9 claves nuevas: las dos etiquetas de la conmutación, «Comparar
  con el mercado», «En el puesto», «Conocimientos que faltan», «Coste
  total del cambio», «a los {age} años», la nota interpolada de la vía
  real y el pie honesto — «Coste de la firma»/«Especialidad de
  origen»/«Experiencia»/«Profesionalidad»/«Jubilación prevista»/«Sueldo»
  reutilizadas por misma acepción exacta), recorrido it/fr/de con las
  dos lecturas ejercitadas de verdad (conmutación traducida en la
  vacante, comparador ocupado con marca/coste/no-transferible en el
  idioma por el camino honesto de la tira→informe→rejilla→ficha);
  smoke-carrera como regresión amplia. **CIRUGÍA del commit:** los
  tres mixtos se indexaron con `artifacts/f44_stage_mixtos.py`
  (conservado): app.js 10 hunks propios de 47 (estado `contratarCmp`,
  `empComparatorHtml`, cfbox con `.empcmp`, los dos comentarios de
  higiene de las pestañas, el botón del pie, la reescritura de
  `contratar()` con su doc, el reset al cerrar y la acción
  `emp-cmpmode`), league.js 3 hunks propios de 14 (mercado estable +
  la reubicación del comentario F1.5), styles.css 1 hunk propio de 7
  (el bloque `.empcmp` completo) — contexto exacto verificado línea a
  línea contra HEAD, node --check de los dos JS resultantes, barrido
  anti-mezcla vacío en los cuatro archivos propios y verificación de
  dependencias en HEAD (`staffPhotoFor`/`empAttrName`/`mMoney1`/
  `affinityMod`/`severance`/xcls genérico de showModal/`modal--comp`
  preexistentes — cero dependencia de la línea táctica). Staging normal
  de `public/js/i18n.js` (solo las 9 claves + cabecera), los dos
  harnesses y este documento.
  **Quedó fuera y por qué:** ninguna mecánica de encaje/sinergias — el
  pie honesto la nombra sin simularla (territorio de F7); la acción de
  «despedir y fichar» como operación atómica no existe — la vía real es
  la secuencia explicada y la tabla nombra su coste total, nunca un
  atajo que esconda la indemnización.
- **F5.1 EL ENTRENADOR DE PASE, primer técnico de demarcación** — commit
  `918dd85`. Primer
  slice vertical de F5: UN solo puesto llevado de punta a punta para
  fijar el patrón que replican F5.2-F5.5. Lo construido:
  **(1) Alta honesta del puesto** (staffdef/staff/staffface): departamento
  B con jubilación a los 65, características del oficio
  `tecnica,vision,entrenamiento,tactica` y las tres especies del doc 05 §8
  — organizador (circulación de los centrocampistas), pasador vertical
  (mediapuntas y delanteros) y distribuidor largo (defensas y pivotes),
  cada una con su efecto DISTINTO por perfil de jugador, jamás tres
  renombres del mismo multiplicador. Nace vacante en las partidas viejas
  sin migración (el puesto no existía: nadie lo ocupaba) y sin cursos
  (el sistema de cursos murió en F1.2; un rol que nace en era árbol no
  tiene activos legados que compensar). Salario base 32 en la cuarta
  banda, escena de césped con chándal y su lámina de retrato propia.
  **(2) El árbol real** (stafftree, 13 nodos en 4 ramas): la rama general
  del método (`pase.metodo` — corto/sesiones/planificación con la experta
  `dirección` de capstone, que exige la cadena completa Y una de las tres
  especializaciones terminada: doble condición medida en vivo) y las tres
  ramas de especialización (`pase.circulacion` para MED,
  `pase.salida` para DEF/pivotes, `pase.vertical` para DEL/mediapuntas).
  Las cuatro claves fx nuevas (`pase_metodo`/`pase_circulacion`/
  `pase_distribucion`/`pase_vertical`) entran en FX_TO_ATTR, en
  CONSUMER_OF_FX (las cuatro → trainWeek) y en la familia de cap
  `tecnicos-entreno` — la composición por máximo dentro de la familia es
  la misma de siempre, verificada en tests de catálogo.
  **(3) EL CONSUMIDOR en trainWeek** (league.js): la decisión de diseño
  documentada — un jugador entrena UNA categoría por semana, así que el
  técnico que acelera SU categoría jamás compite con el preparador: son
  multiplicativos y viven FUERA del cap compartido, que se aplica antes
  del coeficiente como `min(sumaFx, 1)` — el techo de la aceleración
  técnica es ×1.3 exacto por mucho árbol que se complete. La elegibilidad
  por perfil lee la demarcación fina de ORIGEN del jugador (`p.pf`, que
  la reconversión posicional jamás reescribe) con tolerancia de alias
  legados (`CDM`/`MCD` para distribución, `CAM`/`MP` para vertical) —
  y el puesto grueso como lectura honesta cuando no hay evidencia fina:
  circulación alimenta a todos los MED; distribución a los DEF y a los
  pivotes finos; vertical a los DEL y a las mediapuntas finas; método a
  todo jugador de campo. Porteros y categorías distintas de PA: jamás.
  OJO de independencia: el consumidor NO usa `positionPrimaryFine` (esa
  función pertenece a la línea posicional fina sin commitear) — lee el
  dato crudo del jugador y nada más.
  **(4) La medición exacta en vivo** (sección S nueva de
  smoke-staff-tree): laboratorio de siete perfiles fijados (mediocentro
  puro CM, pivote CDM, mediapunta CAM, defensa CB, delantero ST, portero
  y un jugador de campo entrenando VE como control de categoría), azar
  clavado en 0.5 y gramática recomputada en Node — patrón de las
  secciones K-R. Verdad medida: control sin fx acumulando la base; el
  ancla al techo da ratio ×1.300 exacto en los tres MED y ×1.000 en
  todo lo demás; LA PRUEBA DEL CAP — método 0.5 + circulación 1.0 suman
  1.5 en los MED y miden ×1.300 (jamás el ×1.45 sin capar) mientras
  defensa/delantero llevan solo el método a ×1.150 exactos; la matriz
  fina sin método ni circulación — el mediocentro puro quieto en ×1.000
  y pivote/mediapunta/defensa/delantero en ×1.150 cada uno por su clave
  propia. Y el principio 4: el despido apaga las cuatro claves y el
  trabajo de PA vuelve bit a bit al control en los cinco perfiles.
  **(5) i18n real**: 37 claves nuevas en los 7 idiomas (rol, «Visión»
  — característica visible que este puesto estrena —, las tres especies
  con sus efectos, las 4 ramas, los 13 nodos con sus descripciones) —
  «Organizador»/«Técnica»/«Táctica»/«Entrenamiento» reutilizadas por
  misma acepción exacta, inventariado en el harness.
  **(6) Mejoras de harness incluidas, lección de las dos primeras
  pasadas:** las mediciones exactas de las secciones Q-S fallaron dos
  veces seguidas con trabajo medido cero antes de pasar limpio en la
  tercera — fallo INTERMITENTE de calendario latente desde F3.7: las
  duraciones de investigación moduladas por afinidad hacen variable el
  consumo de jornadas entre ejecuciones y cuando la liga se acaba a
  mitad de una medición trainWeek no corre y el trabajo es cero.
  Diagnóstico con sondas descartando regresión del motor: temporada
  entera de 38 jornadas sin una sola excepción y trabajo acumulando
  normal, en partida virgen y tras cruzar el verano. Reparaciones
  aplicadas: (a) guarda proactiva — si la temporada no tiene jornadas
  suficientes para Q/R/S se juega su final de golpe y se cruza el
  verano por la vía real ANTES de las mediciones (la misma red en la
  entrada de S); (b) los check imprimen el fallo AL OCURRIR además de
  coleccionarlo — un fallo enmascarado enmascara la causa raíz cuando
  la cascada mata la sección siguiente sobre estado nulo, que es lo
  que pasaba en Q3; (c) las fases de medición llevan diagnóstico
  permanente de las guardas de trainWeek (pts/cat/injured/cur/edad).
  DEUDA RESIDUAL honesta: la segunda pasada falló incluso con la guarda
  disparada — la evidencia apunta a fragilidad del propio cruce (el
  clic de next-season traga su fallo en un catch vacío) o a una causa
  más profunda no aislada; la tercera pasada salió verde sin necesitar
  la guarda. Si la intermitencia vuelve a morder en F5.2, endurecer el
  cruce con verificación y reintento es lo primero a mirar.
  **VERIFICACIÓN:** `npm test` 140/140 (los 5 tests de catálogo nuevos:
  alta vacante/anclas sin fusión/gramática del árbol/familia de cap/
  fronteras de la experta); build verde; `smoke-empleados-grid.mjs` TODO
  VERDE con 19 fichas (la rejilla escala sola); `smoke-staff.mjs` OK;
  `smoke-staff-tree.mjs` OK entero (A–S); `smoke-i18n-staff.mjs` VERDE —
  inventario 741 claves × 7 idiomas sin fallback ni huecos, recorrido
  it/fr/de con la ficha del entrenador de pase ejercitada de verdad.
  **CIRUGÍA del commit:** league.js es mixto — los hunks propios (los
  tres comentarios, el consumidor `paseBoostOf` y la línea de
  multiplicación) se indexaron con `artifacts/f51_stage_league.py`
  (conservado) sobre HEAD exacto, con barrido anti-mezcla vacío y
  verificación bit a bit del consumidor contra lo medido; el trabajo
  ajeno del entrenamiento posicional fino (POSITION_FINE, pausa/cancelación,
  geometría fina, exports) sigue sin indexarse. `smoke-staff-tree.mjs`
  también es mixto: su hunk de `abrirTacticasP` (la migración de la
  pizarra al shadow-DOM del trasplante) es ajeno y sigue sin indexarse
  — la versión staged es working tree con ese único hunk revertido al
  estado de HEAD, coherente con el motor commiteado (la verificación
  verde corrió con la versión del working tree contra el motor del
  working tree; cuando la línea táctica commitee, su adaptación del
  harness viajará con ella). Staging normal de
  staffdef/staff/staffface/stafftree/i18n (hunks propios puros), los
  tests, smoke-i18n-staff.mjs y este documento. `smoke-staff.mjs` quedó
  fuera: su único hunk es ajeno (migración alipro del shadow-DOM).
  **Quedó fuera y por qué:** los otros cuatro técnicos (entradas,
  remate, regate, tiro) — replican este patrón en F5.2-F5.5 con sus
  decisiones diferenciadas del doc 05 §9-§12; el psicólogo (F5.6 —
  leer antes cómo vive la moral en el motor; sin consumidor real se
  documenta fuera); el asistente (F5.7 — doc 07). Ningún efecto sobre
  partidos: el técnico acelera el ENTRENAMIENTO, jamás toca la
  simulación — la decisión del doc 08 respetada.
- **F5.2 EL ENTRENADOR DE ENTRADAS, segundo técnico de demarcación** —
  commit `0b65a6e`.
  Réplica íntegra del patrón de F5.1 sobre la categoría EN, con las
  decisiones diferenciadas del doc 05 §9 verificadas antes de escribir
  una línea: la REGLA DE ORO quedó medida — TRAIN_ATTR_CATS son
  VE/RE/CA/PO/PA/AG/FE/EN/TI y TA/SL/CB/CO existen en ensureParams pero
  NO son entrenables, así que «entradas» gobierna EN (la dimensión más
  pesada de la zaga en TRAIN_W, 1.0; secundaria del medio, 0.6; marginal
  en la delantera, 0.2) y los cuatro técnicos restantes tienen todos
  categoría real (remate→FE, regate→AG, tiro→TI): ninguno queda fuera.
  Se eligió entradas por ser el siguiente del doc y el de matriz más
  rica. Lo construido:
  **(1) Alta honesta del puesto** (staffdef/staff/staffface): departamento
  B con jubilación a los 65, características del oficio
  `tactica,tecnica,vision,entrenamiento` — el posicionamiento, la técnica
  de la entrada, la lectura del juego y el método — y las tres especies
  del doc 05 §9 con efecto DISTINTO por perfil de jugador: defensor
  posicional (toda la zaga), defensor agresivo (centrales y pivotes) y
  especialista en anticipación (pivotes y mediocentros). Nace vacante en
  las partidas viejas sin migración y sin cursos. Salario base 32 en la
  cuarta banda, escena de césped con chándal y lámina de campo propia
  (tiro+remate: otro plumero de caras para no clonar al técnico de pase).
  **(2) El árbol real** (stafftree, 13 nodos en 4 ramas): la rama general
  del método (`entradas.metodo` — temporización/sesiones/planificación
  con la experta `dirección` de capstone, doble condición medida en vivo)
  y las tres ramas de especialización (`entradas.posicional` — marcaje,
  coberturas y el zaguero completo —, `entradas.agresivo` — entrada
  frontal, lateral y el dominio del duelo — y `entradas.anticipacion` —
  anticipación, interceptación y el maestro). Las cuatro claves fx
  (`entradas_metodo`/`entradas_posicional`/`entradas_agresivo`/
  `entradas_anticipacion`) en FX_TO_ATTR, CONSUMER_OF_FX (las cuatro →
  trainWeek) y la familia de cap `tecnicos-entreno` ya existente.
  **(3) EL CONSUMIDOR en trainWeek** (league.js): misma composición
  exacta que el técnico de pase — multiplicativo FUERA del cap compartido
  del preparador y la cantera, coeficiente ×0.3 y cap min(fx,1). La
  matriz de elegibilidad es la decisión de diseño documentada, leída del
  motor con la demarcación fina de ORIGEN (p.pf directo con tolerancia
  de alias CB/DFC, CDM/MCD, CM/MC — jamás positionPrimaryFine ni nada de
  la línea posicional fina sin commitear):
    · método: todo jugador de campo — los porteros fuera porque la
      entrada no es oficio de portero (su uno contra uno pertenece al
      entrenador de porteros y su peso EN es testimonial);
    · posicional: TODA la zaga (grueso DEF) — contención, marcaje y
      coberturas, el oficio universal de la línea con laterales y
      carrileros incluidos;
    · agresivo: centrales y pivotes finos — la entrada frontal/lateral y
      el duelo físico viven en la columna; los laterales van mucho menos
      al suelo y no reciben la sesión;
    · anticipación: pivotes y mediocentros finos — la lectura y la
      interceptación son oficio del medio defensivo; los centrales que
      salen al corte ya rinden por las otras dos ramas, así que ninguna
      pareja de especializaciones comparte matriz.
  Los solapes son verdad futbolística deliberada (el central es zaguero
  Y duelista; el pivote, duelista Y ladrón de líneas) y el cap compartido
  los doma. Los delanteros no reciben especialización: si el míster les
  pone a entrenar entradas les llega solo el método general, como a las
  mediapuntas.
  **(4) La medición exacta en vivo** (sección T nueva de
  smoke-staff-tree, laboratorio de ocho perfiles — central CB, lateral
  RB, pivote CDM, mediocentro CM, mediapunta CAM, delantero ST, portero
  y control de categoría VE — con azar clavado y gramática recomputada
  en Node): control sin fx acumulando la base; el ancla posicional al
  techo da ratio ×1.300 exacto en central Y lateral con pivote y
  mediocentro quietos en ×1.000 (la elegibilidad por grueso de zaga
  medida); LA PRUEBA DEL CAP — método 0.5 + posicional 1.0 suman 1.5 en
  los DEF y miden ×1.300 jamás ×1.45, con pivote y mediocentro llevando
  solo el método a ×1.150 exactos; la matriz fina sin método ni
  posicional — el LATERAL quieto en ×1.000 (control negativo del duelo:
  no es columna), central ×1.150 por agresivo, mediocentro ×1.150 por
  anticipación y EL PIVOTE componiendo agresivo+anticipación hasta el
  borde exacto del cap (0.5+0.5=1.0 → ×1.300), mediapunta y delantero
  quietos. Y el principio 4: el despido apaga las cuatro claves y el
  trabajo de EN vuelve bit a bit al control en los seis perfiles.
  **(5) i18n real**: 37 claves nuevas en los 7 idiomas (rol, las tres
  especies con sus efectos, las 4 ramas, los 13 nodos con sus
  descripciones) — «Táctica»/«Técnica»/«Visión»/«Entrenamiento»
  reutilizadas por misma acepción exacta, inventariado en el harness.
  **(6) DEUDA RESIDUAL SALDADA — el endurecimiento del cruce de verano:**
  cruzarVeranoP verifica ahora post-clic que la temporada cruzó de verdad
  (el contador de jornadas se reinicia), reintenta dos veces más por la
  vía real si el clic no tuvo efecto y falla ruidoso con la evidencia en
  el tercero — el catch vacío que tragaba el fallo y enmascaraba las
  mediciones de calendario está muerto. La sección T lleva además su
  propia guarda proactiva de calendario en la entrada (consume ~7
  jornadas después de las ~7 de la S). Verificación verde a la primera
  en esta sesión: el cruce endurecido se ejercitó de verdad en la sección
  J (offseason bit a bit) sin necesidad de reintentos.
  **VERIFICACIÓN:** `npm test` 145/145 (los 5 tests de catálogo nuevos:
  alta vacante/estructura del árbol/claves y familia/anti-apilamiento/
  fronteras de la experta); build verde; `smoke-empleados-grid.mjs` TODO
  VERDE con 20 fichas (la rejilla escala sola); `smoke-staff.mjs` OK;
  `smoke-staff-tree.mjs` OK entero (A–T); `smoke-i18n-staff.mjs` VERDE —
  inventario 778 claves × 7 idiomas sin fallback ni huecos, recorrido
  it/fr/de con la ficha del entrenador de entradas ejercitada de verdad
  (rol, característica, efecto de la especialidad, rama y entrada del
  método en el idioma de la pasada).
  **CIRUGÍA del commit:** league.js es mixto — el consumidor
  `entradasBoostOf` y la línea de multiplicación se indexaron con
  `artifacts/f52_stage_league.py` (conservado) sobre HEAD exacto, con el
  bloque extraído bit a bit del working tree verificado, barrido
  anti-mezcla vacío y la línea de trabajo confirmada idéntica a lo
  medido; el trabajo ajeno del entrenamiento posicional fino sigue sin
  indexarse. `smoke-staff-tree.mjs` también es mixto: la versión staged
  es el working tree con el hunk ajeno de `abrirTacticasP` (la migración
  de la pizarra al shadow-DOM del trasplante) revertido al estado de HEAD
  — `artifacts/f52_stage_tree.py`, diff staged-vs-HEAD exactamente de 2
  hunks (cruce endurecido + sección T); la verificación verde corrió con
  la versión del working tree contra el motor del working tree. Staging
  normal de staffdef/staff/staffface/stafftree/i18n (hunks propios
  puros), los tests, smoke-i18n-staff.mjs y este documento.
  `smoke-staff.mjs` sigue fuera: su único hunk es ajeno (migración
  alipro del shadow-DOM).
  **Quedó fuera y por qué:** los otros tres técnicos (remate, regate y
  tiro) — replican este patrón en F5.3-F5.5 con sus matrices propias del
  doc 05 §10-§12; el psicólogo (F5.6 — leer antes cómo vive la moral en
  el motor; sin consumidor real se documenta fuera); el asistente (F5.7
  — doc 07). Ningún efecto sobre partidos: el técnico acelera el
  ENTRENAMIENTO, jamás toca la simulación — la decisión del doc 08
  respetada.
- **F5.3 EL ENTRENADOR DE REMATE, tercer técnico de demarcación** —
  commit `8ca5d07`.
  Réplica íntegra del patrón de F5.1/F5.2 sobre la categoría FE — la
  dimensión más pesada de la delantera en TRAIN_W (1.0) y secundaria del
  medio (0.5) —, elegido por ser el siguiente del doc 05 (§10) y el de
  matriz más rica de los tres que quedaban: la única con una verdad
  futbolística que cruza la línea defensiva (la vía aérea de los
  centrales en balón parado), medible como control cruzado frente a los
  perfiles no elegibles. Lo construido:
  **(1) Alta honesta del puesto** (staffdef/staff/staffface):
  departamento B con jubilación a los 65, características del oficio
  `tecnica,vision,tactica,entrenamiento` — la técnica del golpeo, la
  lectura del área, el tiempo del desmarque y el método — y las tres
  especies del doc 05 §10 con efecto DISTINTO por perfil de jugador:
  cazagoles (toda la delantera), rematador aéreo (delanteros centro y
  centrales) y delantero de movimientos (extremos, segundos delanteros
  y mediapuntas). Nace vacante en las partidas viejas sin migración
  inventada y sin cursos (murieron en F1.2); los candidatos del mercado
  traen únicamente el ancla `legacy.entrenador_remate.<spec>` de su
  especie. Retratos: `['remate', 'pase']`, permutación propia que no
  clona al técnico de pase (pase sola) ni al de entradas (tiro/remate).
  **(2) Árbol real de 13 nodos en 4 ramas** (stafftree): la rama de
  método con 4 piezas en cadena (Finalización bajo presión → Sesiones
  específicas → Planificación → Dirección de la escuela, la experta con
  la doble condición de cadena completa + una especialización terminada)
  y tres especializaciones de 3 piezas cada una (finalización de área,
  remate aéreo, desmarques y movimiento), escalando en ese orden
  conceptual sobre entrenamiento/vision/tecnica/tactica, consumidor
  trainWeek, familia de cap tecnicos-entreno.
  **(3) Consumidor exacto en trainWeek** (`remateBoostOf` en league.js):
  solo la categoría FE de jugadores de campo — el portero fuera porque
  FE pesa 0 en su media y su faceta técnica ya es del entrenador de
  porteros. Matriz leída del motor, jamás inventada: cazador por el
  grueso DEL (toda la delantera); aéreo por fino ST/DC y CB/DFC (el
  nueve de referencia y el zaguero del balón parado); movimientos por
  fino LW/RW/EI/ED, CF y CAM/MP. Los solapes son deliberados y
  verdaderos (el nueve es cazador y referencia aérea, el extremo y el
  segundo delantero cazadores y móviles) y el cap compartido los doma:
  la suma de claves elegibles se capa en 1 antes del coeficiente ×0.3 —
  el máximo real es ×1.3 — y el preparador/cantera componen fuera del
  cap, multiplicativos. La fina se lee de `p.pf` directo (la de origen,
  que la reconversión jamás reescribe) con tolerancia de alias —
  independencia total de la línea posicional fina sin commitear. El
  técnico acelera entrenamiento; jamás toca la simulación (doc 08).
  **(4) Medición end-to-end exacta** (sección U de smoke-staff-tree):
  laboratorio de nueve perfiles — nueve ST, segundo delantero CF,
  extremo LW, delantero SIN evidencia fina, mediapunta CAM, mediocentro
  CM, central CB, portero y control de categoría VE — con azar clavado
  y gramática recomputada en Node. La guarda proactiva de calendario se
  ejercitó de verdad: la temporada iba por la jornada 26, se jugó su
  final y se cruzó el SEGUNDO verano del harness (2001/02→2002/03) por
  la vía real antes de medir. Mediciones observadas: control sin fx
  acumulando la base; el ancla cazador al techo da ratio ×1.300 exacto
  en el nueve Y en el delantero sin fina con la mediapunta y el central
  quietos en ×1.000 (la elegibilidad por grueso de delantera medida —
  la mediapunta llega al área pero NO es delantera); LA PRUEBA DEL CAP —
  método 0.5 + cazador 1.0 suman 1.5 en los DEL y miden ×1.300 jamás
  ×1.45, con mediapunta, mediocentro y central llevando solo el método
  a ×1.150 exactos; la matriz fina sin método ni cazador — el delantero
  sin evidencia fina quieto en ×1.000 (control negativo del solape: el
  grueso no gotea a las finas), el mediocentro quieto, el nueve ×1.150
  por aéreo, el segundo delantero, el extremo y la mediapunta ×1.150
  por movimientos y EL CENTRAL ×1.150 por la vía aérea del balón parado
  — la verdad futbolística singular del técnico, medida cruzando la
  línea defensiva; la composición de solapes en el borde exacto del cap
  — cazador+aéreo en el nueve y cazador+movimientos en el segundo
  delantero y el extremo miden ×1.300 exactos (0.5+0.5=1.0 en el borde),
  con sinFina/mp/central llevando exactamente una clave cada uno
  (×1.150) y el mediocentro quieto. Y el principio 4: el despido apaga
  las cuatro claves y el trabajo de FE vuelve bit a bit al control en
  los siete perfiles.
  **(5) i18n real**: 37 claves nuevas en los 7 idiomas (rol, las tres
  especies con sus efectos, las 4 ramas, los 13 nodos con sus
  descripciones) — las cuatro características del oficio reutilizadas
  por misma acepción exacta, inventariado en el harness.
  **(6) DEUDA SALDADA EN PROPIEDAD — el desbloqueo de capas del cruce
  de verano:** la primera pasada del harness descubrió un fallo LATENTE
  de la infraestructura (no del motor): cruzarVeranoP navegaba al cierre
  de temporada con las pantallas que las secciones de técnicos dejan
  abiertas, y la pantalla de empleados cubre el acceso
  [data-open="partido"] del desk — el clic moría en timeout tragado por
  el catch y el cruce era imposible. Medido con dos sondas efímeras
  (artifacts/probe_doble_verano.mjs, que cruzó los DOS veranos en estado
  limpio sin un solo error — la transición multi-paso de packboot es
  sana — y artifacts/probe_obstruccion.mjs, que reprodujo la obstrucción
  bit a bit: nav en timeout con la pantalla abierta, 0.1 s con ella
  cerrada). Reparación en propiedad en el propio cruzarVeranoP: suelta
  todas las capas con Escape antes de navegar, el mismo patrón probado
  de abrirEmpleados — beneficia a todas las secciones futuras. Verdad
  incómoda registrada: era la primera vez que una guarda de calendario
  intentaba cruzar el verano con UI residual — las de S/T nunca se
  ejercitaron porque sus mediciones cabían en la temporada.
  **VERIFICACIÓN:** `npm test` 150/150 (los 5 tests de catálogo nuevos:
  alta vacante/estructura del árbol/claves y familia/anti-apilamiento/
  fronteras de la experta); build verde; `smoke-empleados-grid.mjs` TODO
  VERDE con 21 fichas (la rejilla escala sola); `smoke-staff.mjs` OK;
  `smoke-staff-tree.mjs` OK entero (A–U); `smoke-i18n-staff.mjs` VERDE —
  inventario ×7 idiomas sin fallback ni huecos, recorrido it/fr/de con
  la ficha del entrenador de remate ejercitada de verdad (rol,
  característica, efecto de la especialidad, rama y entrada del método
  en el idioma de la pasada).
  **CIRUGÍA del commit:** league.js es mixto — el consumidor
  `remateBoostOf` y la línea de multiplicación se indexaron con
  `artifacts/f53_stage_league.py` (conservado) sobre HEAD exacto, con el
  bloque extraído bit a bit del working tree verificado (incluye la
  declaración de remateMetodoFx, que viaja dentro), barrido anti-mezcla
  vacío y la línea de trabajo confirmada idéntica a lo medido; el
  trabajo ajeno del entrenamiento posicional fino sigue sin indexarse.
  `smoke-staff-tree.mjs` también es mixto: la versión staged es el
  working tree con el hunk ajeno de `abrirTacticasP` (la migración de la
  pizarra al shadow-DOM del trasplante) revertido al estado de HEAD —
  `artifacts/f53_stage_tree.py`, diff staged-vs-HEAD +405/-1 líneas sin
  tocar lo ajeno (cabecera + desbloqueo del cruce + sección U); la
  verificación verde corrió con la versión del working tree contra el
  motor del working tree. Staging normal de
  staffdef/staff/staffface/stafftree/i18n (hunks propios puros), los
  tests, smoke-i18n-staff.mjs y este documento. `smoke-staff.mjs` sigue
  fuera: su único hunk es ajeno (migración alipro del shadow-DOM). Los
  scripts de edición `artifacts/f53_edit_*.py` y las sondas
  `artifacts/probe_*.mjs` se conservan en disco como evidencia fuera del
  índice (artifacts/ entero está en .gitignore — la convención del
  proyecto, igual que los f52_*).
  **Quedó fuera y por qué:** los otros dos técnicos (regate y tiro) —
  replican este patrón en F5.4-F5.5 con sus matrices propias del doc 05
  §11-§12; el psicólogo (F5.6 — leer antes cómo vive la moral en el
  motor; sin consumidor real se documenta fuera); el asistente (F5.7 —
  doc 07). Ningún efecto sobre partidos: el técnico acelera el
  ENTRENAMIENTO, jamás toca la simulación — la decisión del doc 08
  respetada.
- **F5.4 EL ENTRENADOR DE REGATE, cuarto técnico de demarcación** —
  commit `77f77d3`.
  Decisión explícita entre los dos que quedaban, tomada tras leer las
  matrices del doc 05 §11 (regate) y §12 (tiro): **regate**, por riqueza
  de matriz medible — la categoría AG es la más cruzada de TRAIN_W (MED
  0.7 / DEL 0.6, la única dimensión técnica que pesa alto en las dos
  líneas de ataque) y las tres especies tienen consumidor honesto en
  trainWeek sin huecos que documentar. El tiro queda para F5.5 con su
  deuda de diseño propia: la especie de balón parado (faltas directas)
  no tiene consumidor honesto en el entrenamiento semanal corriente del
  motor — hay que resolverla con verdad, jamás fingirla. Lo construido:
  **(1) Alta honesta del puesto** (staffdef/staff/staffface):
  departamento B con jubilación a los 65, características del oficio
  `tecnica,tactica,vision,entrenamiento` — la técnica del control y la
  finta, el cuándo conducir y cuándo soltar, la lectura del hueco antes
  de recibir y el método — y las tres especies del doc 05 §11 con
  efecto DISTINTO por perfil de jugador: extremo desequilibrante
  (extremos y segundos delanteros), conductor interior (mediocentros,
  interiores y pivotes) y especialista en espacios reducidos
  (mediapuntas, segundos delanteros y delanteros centro). Nace vacante
  en las partidas viejas sin migración inventada y sin cursos; los
  candidatos del mercado traen únicamente el ancla
  `legacy.entrenador_regate.<spec>` de su especie. Retratos:
  `['pase', 'tiro']`, la permutación que quedaba sin clonar (pase sola,
  tiro+remate, remate+pase ya asignadas).
  **(2) Árbol real de 13 nodos en 4 ramas** (stafftree): la rama de
  método con 4 piezas en cadena (Control orientado → Sesiones
  específicas → Planificación → Dirección de la escuela, la experta con
  la doble condición de cadena completa + una especialización terminada)
  y tres especializaciones de 3 piezas cada una (uno contra uno y
  desborde, conducción interior, espacios reducidos), escalando en ese
  orden conceptual sobre entrenamiento/tecnica/tactica/vision —
  desequilibrante alimenta tecnica (el uno contra uno es dominio del
  cuero), conductor tactica (el cuándo conducir y cuándo soltar) y
  reducidos vision (ver el hueco antes de recibir) —, consumidor
  trainWeek, familia de cap tecnicos-entreno.
  **(3) Consumidor exacto en trainWeek** (`regateBoostOf` en league.js):
  solo la categoría AG de jugadores de campo — el portero fuera porque
  el regate no es oficio de portero (AG pesa 0.05 residual en su media y
  nadie entrena el regate de un guardameta) y su faceta técnica ya es
  del entrenador de porteros. Matriz leída del motor, jamás inventada,
  y NINGUNA especie de línea gruesa — decisión documentada frente al
  precedente de los tres técnicos anteriores: el regate es el oficio
  más posicional de todos (el regate del extremo y el del pivote son
  casi deportes distintos) y sin evidencia fina no hay especialización,
  solo el método general. Desequilibrante por fino LW/RW/EI/ED y CF
  (el uno contra uno con el defensor delante y campo por delante es el
  oficio compartido de la banda y de la segunda punta — «el
  desequilibrante» del fútbol clásico ES el extremo o el segundo
  delantero); conductor por fino CM/MC, RM/MD/LM/MI y CDM/MCD (la
  conducción por dentro, la protección y la salida de presión son el
  oficio del medio que recibe de la defensa — la verdad menos intuitiva
  de la matriz: la salida de presión del pivote es REGATE, no pase);
  reducidos por fino CAM/MP, CF y ST/DC (el regate corto del que recibe
  en la zona más densa — entre líneas o dentro del área con la espalda
  a la portería). El segundo delantero es el ÚNICO solape — verdad
  futbolística deliberada: es el único atacante cuya posición exige el
  uno contra uno en campo abierto Y el regate corto entre líneas — y
  el cap compartido min(fx,1)×0.3 lo doma (máximo real ×1.3). La zaga
  no recibe especialización — contraste documentado con la vía aérea
  del remate, que sí cruzaba la línea defensiva: el regate del central
  es salida de balón del entrenador de pase, no oficio de desborde. La
  fina se lee de `p.pf` directo con tolerancia de alias — independencia
  total de la línea posicional fina sin commitear.
  **(4) Medición end-to-end exacta** (sección V de smoke-staff-tree):
  laboratorio de diez perfiles — extremo LW, segundo delantero CF,
  nueve ST, delantero SIN evidencia fina, mediapunta CAM, mediocentro
  CM, pivote CDM, central CB, portero y control de categoría VE — con
  azar clavado y gramática recomputada en Node. La guarda proactiva de
  calendario quedó armada sin ejercitarse: U ya había cruzado el
  SEGUNDO verano en la jornada 26 y la temporada nueva tenía margen de
  sobra (no hubo tercer cruce — queda como territorio de F5.5).
  Mediciones observadas: control sin fx acumulando la base; el ancla
  desequilibrante al techo da ratio ×1.300 exacto en el extremo Y en el
  segundo delantero con el nueve, la mediapunta y el pivote quietos en
  ×1.000 (la elegibilidad fina medida — el nueve desequilibra de otra
  manera y no recibe el trabajo del uno contra uno en campo abierto);
  LA PRUEBA DEL CAP — método 0.5 + ancla 1.0 suman 1.5 en el extremo y
  miden ×1.300 jamás ×1.45, con nueve, mediocentro y central llevando
  solo el método a ×1.150 exactos; la matriz fina sin método — TRIPLE
  control negativo en ×1.000: el delantero sin evidencia fina (sin fina
  no hay especialización jamás), EL EXTREMO sin su especie investigada
  (ser delantera no gotea a las finas — la matriz sin grueso medida en
  su consecuencia) y el central (la zaga no tiene especialización de
  regate) — con mediocentro y pivote ×1.150 por la conducción bajo
  presión (la salida de presión del pivote ES regate, la verdad menos
  intuitiva medida) y nueve/mediapunta/segundo ×1.150 por reducidos;
  los solapes en el borde exacto del cap — el segundo delantero compone
  desequilibrante+reducidos 0.5+0.5=1.0 y mide ×1.300 exactos (el único
  solape verdadero de la matriz), con extremo/nueve/mediapunta/medio/
  pivote llevando exactamente una clave cada uno (×1.150) y sinFina/
  central quietos. Y el principio 4: el despido apaga las cuatro claves
  y el trabajo de AG vuelve bit a bit al control en los ocho perfiles.
  **(5) i18n real**: 37 claves nuevas en los 7 idiomas (rol, las tres
  especies con sus efectos, las 4 ramas, los 13 nodos con sus
  descripciones) — las cuatro características del oficio reutilizadas
  por misma acepción exacta, inventariado en el harness.
  **VERIFICACIÓN:** `npm test` 155/155 (los 5 tests de catálogo nuevos:
  alta vacante/estructura del árbol/claves y familia/anti-apilamiento/
  fronteras de la experta); build verde; `smoke-empleados-grid.mjs` TODO
  VERDE con 22 fichas (la rejilla escala sola); `smoke-staff.mjs` OK;
  `smoke-staff-tree.mjs` OK entero (A–V); `smoke-i18n-staff.mjs` VERDE —
  inventario 852 claves × 7 idiomas sin fallback ni huecos, recorrido
  it/fr/de con la ficha del entrenador de regate ejercitada de verdad
  (rol, característica Técnica de la especie desequilibrante, efecto de
  la especialidad, rama de uno contra uno y entrada del método en el
  idioma de la pasada).
  **CIRUGÍA del commit:** league.js es mixto — el consumidor
  `regateBoostOf` y la línea de multiplicación se indexaron con
  `artifacts/f54_stage_league.py` (conservado) sobre HEAD exacto, con el
  bloque extraído bit a bit del working tree verificado (incluye la
  declaración de regateMetodoFx, que viaja dentro), barrido anti-mezcla
  vacío y la línea de trabajo confirmada idéntica a lo medido; el
  trabajo ajeno del entrenamiento posicional fino sigue sin indexarse.
  `smoke-staff-tree.mjs` también es mixto: la versión staged es el
  working tree con el hunk ajeno de `abrirTacticasP` (la migración de la
  pizarra al shadow-DOM del trasplante) revertido al estado de HEAD —
  `artifacts/f54_stage_tree.py`, diff staged-vs-HEAD +394/-0 líneas sin
  tocar lo ajeno (cabecera + sección V); la verificación verde corrió
  con la versión del working tree contra el motor del working tree.
  Staging normal de staffdef/staff/staffface/stafftree/i18n (hunks
  propios puros, verificado sin línea fina), los tests,
  smoke-i18n-staff.mjs y este documento. `smoke-staff.mjs` sigue fuera:
  su único hunk es ajeno (migración alipro del shadow-DOM). Los scripts
  de edición `artifacts/f54_edit_*.py` se conservan en disco como
  evidencia fuera del índice (artifacts/ entero está en .gitignore —
  la convención del proyecto, igual que los f52_*/f53_*).
  **Quedó fuera y por qué:** el entrenador de tiro (F5.5 — el último
  técnico de demarcación; leer antes el doc 05 §12 y resolver la deuda
  honesta del balón parado: las faltas directas no son entrenamiento
  semanal corriente del motor — si la especie no tiene consumidor
  honesto en trainWeek hay que documentarlo y adaptar la especie con
  verdad, jamás fingirla); el psicólogo (F5.6 — leer antes cómo vive la
  moral en el motor; sin consumidor real se documenta fuera); el
  asistente (F5.7 — doc 07). Ningún efecto sobre partidos: el técnico
  acelera el ENTRENAMIENTO, jamás toca la simulación — la decisión del
  doc 08 respetada.
- **F5.5 EL ENTRENADOR DE TIRO, quinto y último técnico de demarcación** —
  commit `ab9bf20`.
  El último de la familia, con la deuda de diseño más honda de las cinco
  tandas: la especie de balón parado del doc 05 §12 (faltas directas) NO
  es entrenamiento semanal corriente del motor — trainWeek trabaja las
  categorías técnicas genéricas y no existe dimensión de faltas en el
  entrenamiento. La tanda se abrió investigando la verdad del motor antes
  de escribir una línea, y la evidencia es esta: **(a)** TRAIN_W da a TI
  pesos DEL 0.6 / MED 0.4 / DEF 0.2 / POR 0.1 — el golpeo en juego es
  categoría entrenable real que alimenta la media; **(b)** existen
  lanzadores designados en `S.tactics.takers` para pen/fki/fkd/cki/ckd
  configurables y ordenables por el míster desde la UI de táctica — y
  ojo al vocabulario real del motor: `fki`/`fkd` no son indirectas y
  directas sino **falta izquierda y falta derecha** (las dos son faltas
  directas de golpeo, por lado del campo; etiquetas literales en la UI
  de app.js); **(c)** las faltas NO existen en la simulación de
  partidos: no hay evento de falta ni de córner, las listas se
  configuran pero ningún suceso de juego las consume — y la ordenación
  derivada de `takersInXI` NO es evidencia de especialista porque
  completa con todo el once ordenado por TI (usarla haría la especie
  universal, es decir fingida); **(d)** los PENALTIS sí existen y los
  decide la puntería TI real: la tanda de `resolveTie` en eliminatorias
  convierte con `clamp(0.55 + TI×0.0032, 0.5, 0.92)` sobre el
  `shootingOf` del lanzador — y el penalti ES balón parado; **(e)** los
  packs no traen estadística de especialista (ni FKAccuracy ni
  Penalties — solo los 13 params del motor): la única evidencia de
  lanzador disponible en el juego es la designación explícita del
  míster. LA RESOLUCIÓN HONESTA, documentada también en el comentario
  del consumidor: la especie de balón parado SE QUEDA, pero acotada a
  su verdad — acelera el entrenamiento de TI solo de los jugadores con
  evidencia explícita de lanzador designado en las listas de tiro
  directo (pen/fkd/fki), leída en vivo cada semana. Los córneres fuera
  a propósito: el córner es un centro — oficio del pase y del juego
  aéreo del remate, no del tiro. El entrenamiento acelerado es real en
  todos los casos (TI alimenta la media como toda categoría) y para el
  lanzador de penaltis la cadena llega mecánicamente a las
  eliminatorias; la narrativa jamás promete goles de falta que el motor
  no simula. El capstone de la rama usa los penaltis porque son el
  balón parado que el motor sí resuelve mecánicamente. Lo construido:
  **(1) Alta honesta del puesto** (staffdef/staff/staffface):
  departamento B con jubilación a los 65, características del oficio
  `tecnica,fuerza,vision,entrenamiento` — la técnica del golpeo limpio,
  la fuerza del disparo lejano (novedad de la familia: es la primera
  vez que un técnico usa la Fuerza, reutilizada del preparador por
  acepción exacta en i18n), la visión de la colocación y el método — y
  las tres especies del doc 05 §12 con efecto DISTINTO por perfil de
  jugador: especialista en larga distancia (mediocentros, interiores y
  mediapuntas), especialista en precisión (extremos, segundos
  delanteros y delanteros centro) y especialista en balón parado
  (lanzadores designados de faltas y penaltis). Nace vacante en las
  partidas viejas sin migración inventada y sin cursos; los candidatos
  del mercado traen únicamente el ancla `legacy.entrenador_tiro.<spec>`
  de su especie. Retratos: `['tiro']` sola, la permutación natural que
  quedaba (simétrica con la de pase — verificado en la bolsa de
  staffface).
  **(2) Árbol real de 13 nodos en 4 ramas** (stafftree): la rama de
  método con 4 piezas en cadena (Técnica de golpeo → Sesiones
  específicas de tiro → Planificación → Dirección de la escuela de
  tiro, la experta con la doble condición de cadena completa + una
  especialización terminada) y tres especializaciones de 3 piezas cada
  una: larga distancia (Potencia de golpeo → Disparo lejano → Golpeo de
  primeras), precisión (Disparo colocado → Disparo bajo presión → Ambas
  piernas) y balón parado (Efecto y trayectorias → Faltas directas →
  Penaltis, el capstone del balón parado que el motor sí resuelve). El
  reparto está documentado en el propio árbol: «selección de tiro» del
  doc informa la visión de precisión y «disparo en movimiento» queda
  fuera por frontera con el remate en movimiento de F5.3 — el tiro del
  doc 05 §12 es el golpeo en juego, no el remate.
  **(3) Consumidor exacto en trainWeek** (`tiroBoostOf` en league.js):
  solo la categoría TI de jugadores de campo — el portero fuera por
  decisión documentada: el tiro no es oficio de portero (TI pesa 0.1
  residual en su media, la inversa de la derivación reparte restos, y
  nadie entrena el disparo de un guardameta), el propio motor prefiere
  jugadores de campo para los penaltis y su faceta de balón parado (el
  saque de puerta) pertenece al juego con los pies del entrenador de
  porteros; el caso extremo del portero lanzador queda deliberadamente
  sin servir. Matriz leída del motor, jamás inventada, y NINGUNA
  especie posicional de línea gruesa — el criterio del regate sostenido:
  el tiro lejano y la colocación son oficios posicionales y sin
  evidencia fina no hay especialización, solo el método general. Larga
  distancia por fino CM/MC, RM/MD/LM/MI y CAM/MP — el disparo desde
  fuera del área es el oficio del que llega a la frontal o recibe entre
  líneas con el portero lejos — con **el pivote fuera por primera vez
  en la familia**: sujetar la posición es su trabajo y su disparo
  lejano es ocasional, no oficio (la exclusión documentada, medida en
  el harness). Precisión por fino LW/RW/EI/ED, CF y ST/DC — la
  colocación buscando la escuadra es el oficio universal del delantero
  con evidencia fina. Las dos especies posicionales son DISJUNTAS por
  línea — medio contra delantera, a diferencia del solape interno del
  regate — y el solape verdadero de esta matriz es el lanzador
  designado, que cruza las líneas: el mediapunta o el delantero que
  lanza las faltas compone su especie posicional con la del balón
  parado, domado por el cap compartido min(fx,1)×0.3. La zaga no recibe
  especialización — contraste documentado: el gol de un central a balón
  parado es sobre todo juego aéreo/remate, la vía del entrenador de
  remate de F5.3, no tiro lejano. La elegibilidad del balón parado se
  lee en vivo de `S.tactics.takers` (pen/fkd/fki) cada semana — jamás
  horneada: si el míster cambia de lanzador, el trabajo sigue al
  lanzador nuevo, que es exactamente el oficio real del especialista.
  La fina se lee de `p.pf` directo con tolerancia de alias —
  independencia total de la línea posicional fina sin commitear.
  **(4) Medición end-to-end exacta** (sección W de smoke-staff-tree):
  laboratorio de diez perfiles — extremo LW, segundo delantero CF,
  nueve ST designado de penaltis, delantero SIN evidencia fina,
  mediapunta CAM designada de la falta derecha, mediocentro CM, pivote
  CDM designado de la falta izquierda, central CB, portero y control de
  categoría VE — con azar clavado y gramática recomputada en Node, y
  las designaciones sembradas por cirugía honesta en tactics.takers
  (una por lista de tiro directo, córneres limpios a propósito).
  Mediciones observadas: control sin fx acumulando la base; el ancla de
  larga distancia al techo da ratio ×1.300 exacto en la mediapunta Y en
  el mediocentro con **el pivote quieto en ×1.000 aunque sea medio — la
  exclusión documentada medida** — y los delanteros quietos; LA PRUEBA
  DEL CAP — método 0.5 + ancla 1.0 suman 1.5 en la mediapunta y miden
  ×1.300 jamás ×1.45, con nueve/extremo/central/pivote llevando solo el
  método a ×1.150 exactos; la matriz fina sin método — TRIPLE control
  negativo en ×1.000: el delantero sin evidencia fina, el mediocentro
  sin su especie investigada (ser del medio no gotea a las finas — la
  matriz sin grueso medida en su consecuencia) y **el pivote designado
  SIN la especie de balón parado investigada — la designación sola no
  gotea: sin el fx no hay nada, medido en el único perfil que solo
  puede rendir por ella** — con los tres delanteros de fina ×1.150 por
  precisión; el solape por designación en el borde exacto del cap — el
  nueve compone precisión+parado 0.5+0.5=1.0 y mide ×1.300 exactos, con
  la unión de las tres listas medida de una vez: la mediapunta ×1.150
  solo por parado (fkd) y el pivote ×1.150 solo por parado (fki) —
  elegible SOLO por designación, la verdad singular de la especie:
  posicionalmente excluido de todo, el lanzador de la falta izquierda
  recibe el trabajo del especialista; y LA EVIDENCIA DINÁMICA — al
  retirarle la designación por cirugía honesta el pivote cae de ×1.150
  a ×1.000 exactos mientras el nueve conserva su ×1.300 y la mediapunta
  su ×1.150: la elegibilidad se lee en vivo cada semana, jamás
  horneada. Y el principio 4: el despido apaga las cuatro claves y el
  trabajo de TI vuelve bit a bit al control en los ocho perfiles.
  **(5) i18n real**: 37 conceptos en los 7 idiomas con una particularidad
  documentada: **«Penaltis» reutiliza la fila ya existente de la UI de
  lanzadores por misma acepción exacta** (el penalti del árbol es el
  mismo penalti del juego — precedente de las características del
  oficio), así que las filas NUEVAS insertadas en i18n.js son 36 y las
  entradas verificadas del lote del harness 37 (el lote ejercita la
  clave igualmente porque es superficie de contenido del árbol).
  Inventario 852→889 verificado sin duplicados.
  **VERIFICACIÓN:** `npm test` 160/160 (los 5 tests de catálogo nuevos:
  alta vacante/estructura del árbol/claves y familia/anti-apilamiento/
  fronteras de la experta); build verde; `smoke-empleados-grid.mjs` TODO
  VERDE con 23 fichas (la rejilla escala sola); `smoke-staff.mjs` OK;
  `smoke-staff-tree.mjs` OK entero (A–W); `smoke-i18n-staff.mjs` VERDE —
  inventario 889 claves × 7 idiomas sin fallback ni huecos, recorrido
  it/fr/de con la ficha del entrenador de tiro ejercitada de verdad
  (rol, la característica Fuerza de la especie de larga distancia —
  nueva en la familia de técnicos —, efecto de la especialidad, rama de
  larga distancia y entrada del método en el idioma de la pasada).
  INCIDENTE de verificación documentado como lección: la primera
  ejecución del harness se arrastró 90 minutos sin pasar de la frontera
  O/P — el working tree estaba a media migración shadow-DOM de la línea
  táctica paralela (ediciones de app.js/tacpro.js a minutos del arranque)
  y los selectores ausentes encadenaban timeouts tragados por los catch
  — con la simulación costando milisegundos por jornada (medido con
  sonda: 38 rondas en 40 ms) un harness sano NO puede tardar horas: el
  CPU lineal del renderer no discrimina, los hitos sí. La salida se
  perdió al matar el proceso porque iba por tubería de tail: REGLA —
  lanzar el harness siempre con log a fichero (artifacts/f55_tree_run.log
  queda de evidencia) y vigilar los hitos en vivo; una ejecución sana
  completa A–W en minutos, no en horas. La segunda ejecución, con el
  árbol quieto, pasó entera en minutos con cero fallos coleccionados.
  El tercer cruce de verano no hizo falta: la guarda de W quedó armada
  sin ejercitarse (V y W cupieron en la temporada T+2, como en F5.4).
  **CIRUGÍA del commit:** league.js es mixto — el consumidor
  `tiroBoostOf` y la línea de multiplicación se indexaron con
  `artifacts/f55_stage_league.py` (conservado) sobre HEAD exacto, con el
  bloque extraído bit a bit del working tree verificado (incluye la
  declaración de tiroMetodoFx, que viaja dentro), barrido anti-mezcla
  vacío y la línea de trabajo confirmada idéntica a lo medido; el
  trabajo ajeno del entrenamiento posicional fino sigue sin indexarse.
  `smoke-staff-tree.mjs` también es mixto: la versión staged es el
  working tree con el hunk ajeno de `abrirTacticasP` (la migración de la
  pizarra al shadow-DOM del trasplante) revertido al estado de HEAD —
  `artifacts/f55_stage_tree.py`, diff staged-vs-HEAD sin tocar lo ajeno
  (cabecera + sección W); la verificación verde corrió con la versión
  del working tree contra el motor del working tree. Staging normal de
  staffdef/staff/staffface/stafftree/i18n (hunks propios puros), los
  tests, smoke-i18n-staff.mjs y este documento. `smoke-staff.mjs` sigue
  fuera: su único hunk es ajeno (migración alipro del shadow-DOM). Los
  scripts de edición `artifacts/f55_edit_*.py` y las sondas
  `artifacts/f55_probe_*.py` se conservan en disco como evidencia fuera
  del índice (artifacts/ entero está en .gitignore — la convención del
  proyecto, igual que los f52_*/f53_*/f54_*).
  **Quedó fuera y por qué:** el psicólogo (F5.6 — leer antes cómo vive
  la moral en el motor; sin consumidor real se documenta fuera) y el
  asistente (F5.7 — doc 07); después, los bloques generales del plan.
  Ningún efecto sobre partidos: el técnico acelera el ENTRENAMIENTO,
  jamás toca la simulación — la decisión del doc 08 respetada. La
  familia de los cinco técnicos de demarcación queda CERRADA con esta
  tanda: pase, entradas, remate, regate y tiro cubren las cinco
  categorías técnicas de campo del motor con matrices propias medidas.
- **F5.6 EL PSICÓLOGO DEPORTIVO, la primera plaza de la moral y el
  vestuario** — commit `028b96b`.
  La tanda distinta de las cinco anteriores: el psicólogo NO es un técnico
  de demarcación y su especie del catálogo (doc 05 §3: diez áreas, cuatro
  especializaciones) se leyó con la regla madre en la mano — la
  investigación del motor mandó antes de escribir una línea, y la
  evidencia es esta: **(a)** la moral EXISTE por jugador (clamp 40-100)
  con consumidor real — userStrength la pesa 0.12 sobre la referencia
  neutra 88 en la fuerza del equipo y score() la pesa 0.15 sobre 85 en la
  alineación automática —; **(b)** su único alimentador es afterMatch:
  el resultado colectivo (+5+bonus victoria, +1 empate, −5 derrota), el
  reparto al no titular (la mitad menos 1 de desconexión) y la nota de
  prensa individual del titular (round((press−5.5)×0.9), entera de 1 a
  10); **(c)** NO existe canal autónomo de recuperación — la moral solo
  vuelve ganando, así que la espiral de la mala racha es real en el
  motor, no una metáfora —; **(d)** no hay eventos de vestuario, ni
  capitanes mecánicos, ni dimensión de adaptación del recién llegado, ni
  cultura: nada que consumir para la mediación, el liderazgo, la
  adaptación o la cultura del catálogo; **(e)** la tanda de penaltis la
  decide la puntería TI real — territorio medido del entrenador de tiro
  de F5.5: colgar ahí la especie de presión sería duplicar superficie,
  así que los penaltis del área 2 del catálogo quedan fuera con esa
  evidencia. LA RESOLUCIÓN HONESTA: el psicólogo trabaja exactamente las
  cuatro superficies vivas de la dinámica de moral, cada una acotada en
  su propio término (la doctrina de las familias del preparador de F3.7:
  no comparten techo porque no comparten trabajo) y leída en vivo en cada
  partido — si el empleado se va o el conocimiento no está, no hay
  efecto. Lo construido:
  **(1) Alta honesta del puesto** (staffdef/staff/staffface):
  departamento B con jubilación a los 67, salario 32 como los cinco
  técnicos, características del oficio `comunicacion,empatia,observacion,
  motivacion` — la comunicación de la entrevista (reutilizada del área
  de comunicación por acepción exacta), la empatía de la integración
  (la característica NUEVA del oficio), la observación del vestuario
  (reutilizada del segundo) y la motivación de la recuperación anímica
  (reutilizada del cuerpo técnico) — y las tres especies con consumidor
  de las cuatro del catálogo: especialista en resiliencia, en cohesión
  grupal y en presión competitiva — la cuarta del catálogo, mediación,
  queda fuera sin mecánica honesta. Nace vacante en las partidas viejas
  sin migración inventada y sin cursos; los candidatos del mercado traen
  únicamente el ancla `legacy.psicologo.<spec>` de su especie. Retratos:
  la lámina `psicologo` ya existía en staffface como bolsa compartida de
  los oficinistas (financiero/contable/comunicación/prensa/marketing/
  comercial cuelgan de ella) — la plaza usa escena office con outfit
  sweater, el civil del club, sin clonar características.
  **(2) Árbol real de 13 nodos en 4 ramas** (stafftree): la rama de
  método con 4 piezas en cadena (Entrevistas individuales 12M/6w →
  Planes de apoyo 22/12w → Programa de bienestar del vestuario 40/20w →
  Dirección del área de psicología 80/34w, la experta con la doble
  condición de cadena completa + una especialización terminada de
  cualquiera de las tres ramas) y tres especializaciones de 3 piezas
  cada una, magnitudes 0.5/0.7/0.85 con scaling quality y su
  característica: resiliencia (Recuperación emocional → Malas rachas →
  Gestión de la eliminación, motivacion), cohesión (Integración →
  Convivencia → Unidad de grupo, empatia) y presión (Gestión del error
  → Presión externa → Partidos decisivos, observacion). El método nace
  de la fusión honesta de las áreas 1 y 9 del catálogo (motivación
  individual y comunicación: la recuperación de la motivación ES la
  entrevista y el plan de apoyo — la misma superficie de moral con dos
  nombres en el doc). El reparto documentado: las áreas 4 (liderazgo),
  5 (conflictos/mediación), 7 (concentración), 8 (adaptación) y 10
  (cultura de vestuario) fuera por ausencia de mecánica consumible en el
  motor — no hay capitanes, ni eventos de tensión, ni dimensión de
  distracción, ni integración del recién llegado distinta del −1 del no
  titular (que ya es superficie de cohesión). El tope mecánico por
  clave es 0.92×calidad ≤ 1 y el consumidor capa igualmente en 1 por
  doctrina — el min(fx,1) es cláusula defensiva, no ejercitable.
  **(3) Consumidor exacto en afterMatch** (league.js, con el bloque de
  diseño completo en el propio comentario): las cuatro claves capped
  por separado — `psico_metodo`: el jugador que queda bajo 88 (la
  referencia neutra de userStrength, no un número inventado) recupera
  fx×5% del déficit tras el partido — proporcional, autoextinguible,
  jamás sobrepasa el equilibrio y el contento no recibe trabajo;
  `psico_resiliencia`: el golpe colectivo de la derrota se mitiga
  ×(1−fx×0.4) antes de repartirse, titulares y banquillo a la vez — la
  victoria y el empate jamás se tocan; `psico_cohesion`: el −1 de
  desconexión del no titular se desvanece ×(1−fx) — integración plena
  en el techo, solo no titulares; `psico_presion`: el castigo anímico
  de la mala nota se mitiga ×(1−fx×0.5) — las buenas notas jamás se
  moderan y la nota publicada no cambia: el psicólogo trabaja cómo se
  digiere, no lo que se publica. La cadencia es la del partido — los
  partidos son la unidad de tiempo del motor, exactamente como la
  recuperación de forma del preparador en la misma función. Con las
  cuatro claves a 0 el cálculo es bit a bit el de antes. La moral
  fraccionaria que introduce el método sigue el precedente vivo del
  motor: la forma ya es fraccionaria en juego (95.5 observado en la
  depuración) — no se redondea nada. La composición entre especies no
  necesita cap compartido: cada clave gobierna un término distinto y la
  moral queda acotada por el clamp 40-100 de siempre.
  **(4) Medición end-to-end exacta** (sección X de smoke-staff-tree) —
  distinta de las demarcaciones por necesidad de verdad: la moral no se
  entrena, se mueve por partido, así que la sección mide el recomputo
  EXACTO de la gramática sobre partidos reales leyendo sus inputs vivos
  (resultado, filas de prensa, titularidad) con espejo línea a línea en
  Node — mismo orden de operaciones, mismo clamp, mismo redondeo,
  tolerancia de coma flotante. Mediciones observadas: X0 alta honesta
  (plaza vacante, fichaje real de la bolsa con la especie rindiendo al
  fichar — fx 0.3 medido — y la ficha real con las cuatro entradas y el
  botón Investigar operativo); X1 camino encadenado real (entrevistas
  completadas por jornada con duración de afinidad exacta, planes
  abierta, la experta vetando sin especialización y abriendo con ella);
  X2 control sin fx bit a bit en los 19 jugadores; X2/A TECHO en
  derrota real — el −5 queda en −3.000 exactos, la prensa negativa a la
  mitad, los 19 jugadores reciben la recuperación del método al 4.6%
  del déficit, recomputo exacto en toda la plantilla —; X2/B pendiente
  en el segundo punto de la recta (fx 0.5 → −4.000 exactos del −4);
  X2/C control negativo de lo positivo (victoria real con las cuatro
  claves al techo: el +6 entra entero y las buenas notas sin moderar);
  la superficie de presión ejercitada de verdad con acumulador de
  cobertura sobre todos los partidos medidos con fx vivo (la verdad del
  motor medida en laboratorio: 0-4 notas negativas por derrota, media
  ~1.2 — la nota nace del rendimiento individual, no del resultado);
  X3 principio 4 — el despido apaga las cuatro claves y el partido
  siguiente vuelve bit a bit al control, la plaza queda vacante.
  **(5) i18n real**: 39 filas nuevas en los 7 idiomas (sin reutilización
  esta vez — ninguna acepción exacta preexistente), inventario
  889→928 verificado sin duplicados ni huecos.
  **VERIFICACIÓN:** `npm test` 165/165 (los 5 tests de catálogo nuevos);
  build verde; `smoke-empleados-grid.mjs` TODO VERDE con 24 fichas;
  `smoke-staff.mjs` OK; `smoke-staff-tree.mjs` OK entero (A–X);
  `smoke-i18n-staff.mjs` VERDE — inventario 928 claves × 7 idiomas sin
  fallback ni huecos, recorrido it/fr/de con la ficha del psicólogo
  ejercitada de verdad.
  INCIDENTE de verificación documentado como lección de laboratorio:
  la primera medición de X2 coleccionó fallos de recomputo en TODOS los
  partidos con un patrón aritméticamente imposible (la victoria entraba
  por la rama de no titular +3 en jugadores marcados como titulares) —
  la causa NO estaba en el consumidor sino en el laboratorio: al
  reparar la titularidad para leerla post-partido (repairXI dentro de
  playLiga puede cambiar el once en la misma jornada), el snapshot dejó
  de guardar `titular` pero el recomputo siguió leyendo `a.titular`
  indefinido — falsy — y TODOS los jugadores recomputaron por la rama
  de suplente. Dos lecciones: **(1)** el recomputo espejo debe leer
  exactamente las mismas variables que la medición — una refactorización
  a medias del laboratorio produce falsos negativos indistinguibles de
  un fallo del consumidor; **(2)** leer la lista FALLOS completa sin
  filtrar — la primera lectura con grep de patrones vio solo los fallos
  de cobertura y enmascaró que control/A/B/C también fallaban por la
  misma causa, lo que habría llevado a depurar el motor en vez del
  laboratorio. Corregido el espejo, el banco de 8 partidos frescos
  recomputó bit a bit (diff 0.0000) y la sección pasó entera. La nota
  de prensa, investigada con verdad antes de calibrar la cobertura:
  press = clamp(round(perf + rand(−0.9..0.9)), 1, 10) nace del
  rendimiento individual y no del resultado — 0-4 notas negativas por
  derrota, media ~1.2 medida — así que la cobertura se acumula sobre
  TODOS los partidos con fx vivo (hasta 8 extra) en vez de exigir un
  número por partido.
  **CIRUGÍA del commit:** league.js sigue mixto (línea posicional fina
  ajena sin commitear) — el bloque del consumidor se indexó con
  `artifacts/f56_stage_league.py` sobre HEAD exacto, extraído bit a bit
  del working tree verificado, barrido anti-mezcla vacío; app.js igual
  con `artifacts/f56_stage_app.py` (solo el mapeo EMP_ATTR_ES propio;
  shadow-DOM ajeno fuera); `smoke-staff-tree.mjs` con
  `artifacts/f56_stage_tree.py` (cabecera + sección X propios, hunks
  ajenos del shadow-DOM revertidos al estado de HEAD). Staging normal
  de staffdef/staff/staffface/stafftree/i18n, los tests,
  smoke-i18n-staff.mjs y este documento. Los scripts de edición
  `artifacts/f56_edit_*.py` se conservan en disco como evidencia fuera
  del índice (artifacts/ entero está en .gitignore — la convención del
  proyecto).
  **Quedó fuera y por qué:** la mediación de conflictos, el liderazgo
  de capitanes, la concentración, la adaptación del recién llegado y la
  cultura de vestuario del catálogo — ninguna mecánica honesta que
  consumir en el motor de hoy (sin eventos de vestuario ni dimensiones
  de capitán/distracción/integración del nuevo); los penaltis del área
  de presión — territorio TI medido de F5.5, duplicar superficie sería
  fingir dos efectos sobre el mismo suceso; y cualquier efecto sobre la
  simulación del partido — el psicólogo trabaja la moral, que es
  superficie de fuerza y alineación, jamás un modificador de eventos.
  La guarda proactiva del tercer cruce de verano quedó de nuevo armada
  sin ejercitarse: la sección X cupo en la temporada en curso.
- **F5.7 EL ASISTENTE DEL MÁNAGER, la última plaza del plan y la primera
  de consejo** — commit `b1e62d3`.
  La tanda más distinta de todas: el asistente NO produce efecto
  numérico sobre el motor. La especie del doc 07 (15 áreas, cuatro
  parejas de especializaciones excluyentes, ejemplos de consejos y las
  tres reglas) se leyó entera y la investigación del motor mandó antes
  de diseñar nada. La evidencia: **(a)** el panel de noticias existe
  con cadencia de jornada y categorías — superficie de publicación
  honesta que no hay que inventar —; **(b)** el secretario técnico
  cubre renovaciones de JUGADORES en su superficie propia y el asesor
  del segundo es territorio táctico — duplicarlos sería fingir —;
  **(c)** los contratos del propio CUERPO TÉCNICO solo se superfician
  en el último año y en mitad de temporada nadie los recuerda —
  superficie honesta de relaciones humanas —; **(d)** la moral es
  verdad viva medida desde F5.6, los minutos por jugador existen en
  stats, la profundidad por demarcación se deriva del once real, la
  masa salarial y los ingresos recurrentes existen en el ledger, el
  calendario con la fuerza de los rivales es leíble por delante y la
  cantera tiene potenciales medidos — los cruces del doc 07 tienen
  hechos reales que cruzar HOY —; **(e)** no existe dimensión
  institucional en el motor (ni directiva, ni afición, ni reputación
  de vestuario como variable): la cuarta pareja del doc 07
  (confidente/coordinador institucional) queda documentada fuera con
  esa evidencia, junto con las jerarquías y los conflictos — nada que
  cruzar sin fingir. LA RESOLUCIÓN HONESTA: el consumidor es
  `adviceScan`, el generador de consejos — una pasada por jornada de
  liga (la unidad de tiempo del motor) que lee hechos YA existentes,
  los cruza y los ordena por relevancia, con las tres reglas del doc
  cableadas: no duplicar (cada detector lee un cruce que nadie
  superficia en mitad de temporada), no ejecutar decisiones (el
  consejo informa, jamás actúa) y diferenciar hecho/inferencia/
  advertencia impreso en el propio aviso. Lo construido:
  **(1) Alta honesta del puesto** (staffdef/staff/staffface):
  departamento B con jubilación a los 67, salario 32 como los cinco
  técnicos, características del oficio `observacion,analisis,
  comunicacion,planificacion` — la observación del vestuario y la
  crisis, el análisis de los números, la comunicación del consejo y
  la planificación del calendario — y las seis especies de las tres
  parejas excluyentes del doc: gestor de vestuario / analista global
  (g1), consejero económico / especialista en relaciones humanas (g2),
  planificador de temporada / gestor de crisis (g3). Nace vacante en
  las partidas viejas sin migración inventada y sin cursos; los
  candidatos traen únicamente el ancla `legacy.asistente.<spec>` de
  su especie. Retratos: la permutación cruzada de las dos bolsas de
  oficina (secretario × psicólogo) — la figura transversal del club,
  entre el despacho del míster y la oficina, sin clonar a nadie.
  **(2) Árbol real de 22 nodos en 7 ramas** (stafftree): el tronco de
  método en cadena de cuatro (Cuaderno del club 12M/6w → Cruces de
  departamentos 22/12w → Informe semanal del club 40/20w → Dirección
  del gabinete 80/34w, la experta con la doble condición de cadena
  completa + una de las seis especializaciones terminada) y seis
  especializaciones de tres piezas con magnitudes 0.5/0.7/0.85,
  scaling quality y su característica. EL ESTRENO DE LA GRAMÁTICA:
  las parejas excluyentes del doc 07 son el primer uso real de
  exclusiveGroup/exclusiveScope nacida en F1 — la exclusividad
  muerde en el intermedio que compromete el grupo y en la maestría,
  jamás en los fundamentos (doc 04: la muestra del oficio rival
  siempre abierta). La semántica quedó fijada con verdad en esta
  tanda: la exclusividad es contra la rama RIVAL, nunca contra la
  propia trayectoria — si algún nodo conocido del grupo vive en la
  misma rama, la cadena propia sigue abierta (sin esta exención el
  avanzado se autoexcluiría en el momento de completar el intermedio
  y la maestría sería inalcanzable por construcción). Como ningún
  nodo real la declaraba antes, exclusiveChoices está vacío en todas
  las partidas y la semántica se fija sin migración. Los excluidos
  se muestran en la pestaña de investigación con su verdad («excluido
  por la especialización elegida») — no desaparecen en silencio.
  **(3) Consumidor exacto: adviceScan** (league.js, con el bloque de
  diseño y los umbrales documentados en el propio comentario). Nueve
  detectores sobre hechos reales, cada uno gobernado por la clave
  escalada de su familia: V1 moral hundida (umbral 60+round(fx·20) —
  el ojo fino lee el malestar antes), V2 protagonismo perdido de los
  importantes (puerta de jornadas 10−round(fx·4)), P1 profundidad
  contra el sistema (el rojo —no completar el once con sanos— se
  avisa siempre; el sin-recambio exige fx≥0.55), P2 minutos×contrato
  de los importantes (horizonte 1 temporada o 2 con fx≥0.56 — el
  ejemplo literal del doc), E1 masa salarial×ingresos recurrentes en
  tendencia de 4+ semanas (margen de divergencia 0.15−fx·0.1 — el
  ejemplo literal), R1 contratos del cuerpo técnico (último año
  siempre; una temporada de antelación con fx≥0.56 — y el que marcó
  noRenew o se jubila no es ruido), PL1 calendario exigente (margen
  de fuerza 5+round(fx·7), 3+ partidos exigentes en los próximos 4
  eventos — el ejemplo literal), C1 espiral resultados×moral (3+
  jornadas sin ganar y la moral media del once bajo 65+round(fx·8) —
  la espiral es real en el motor desde F5.6) y CT1 perla de la
  cantera×demarcación sin fondo (potencial ≥ 88−round(fx·8) — el
  ejemplo literal). LA MEMORIA de deduplicación por situación: cada
  detector firma su situación y solo se publica cuando la firma
  cambia — la misma situación no se repite (la regla del doc); si
  empeora materialmente se reavisa; si el detector deja de disparar
  la firma se olvida y el próximo episodio es noticia nueva. La
  publicación ordena por relevancia (advertencias, inferencias,
  hechos, con la magnitud del cruce como desempate) y sale al diario
  hasta el cupo del método troncal: N = 1 + (fx≥0.40) + (fx≥0.68) —
  el recién llegado trabaja su especialidad con un aviso por semana,
  el gabinete maduro ordena tres. El informe completo de la semana
  (publicados o no) queda en S.advice.report para la ficha: cada
  aviso con su tipo visible y la marca «en el diario»/«solo en el
  informe» — superficie propia en la pestaña Resumen, con los colores
  del tipo (hecho verde, inferencia azul, advertencia naranja). La
  memoria vive en S.advice y cruza el save/load como parte del
  estado — la deduplicación es de la partida, no de la sesión.
  **(4) Medición end-to-end exacta** (sección Y de smoke-staff-tree)
  — distinta de todas por necesidad de verdad: adviceScan es función
  pura del estado, así que la medición lo sondea directamente con
  cirugía exacta de los hechos (los detectores son la gramática — el
  sondeo es el espejo del recomputo de X) y la cadencia real se
  verifica aparte en jornadas de liga jugadas de verdad. Mediciones
  observadas: Y0 alta honesta (plaza vacante, fichaje real de la
  bolsa con la especie rindiendo al fichar por su clave y solo por
  ella, la ficha real con las entradas, la superficie del informe
  leída en la pestaña Resumen activa y el botón Investigar
  operativo); Y1 camino encadenado real con la duración de afinidad
  exacta y LA EXCLUSIVIDAD END-TO-END — completado el intermedio del
  vestuario por la vía real, researchAdvance escribe asist-g1 en
  exclusiveChoices: el intermedio y la maestría rivales EXCLUIDOS,
  la maestría propia ABIERTA, los fundamentos rivales intactos y el
  excluido visible en la UI con su motivo; la experta del gabinete
  vetada sin especialización y abierta con ella; Y2 control sin fx
  (ni un aviso con el vestuario hundido), el umbral de moral hundida
  medido EN LA FRONTERA (fx 0.5 → umbral 70: dos jugadores a 69
  disparan, 70+69 no) y EN LA PENDIENTE (fx 1 → umbral 80: 2×79
  dispara, 2×80 no), la deduplicación en los cinco movimientos
  (publica, calla la copia idéntica, reavisa al empeorar, calla al
  recuperar, avisa el episodio nuevo), el horizonte de contratos del
  cuerpo técnico siguiendo la gramática del fx medido, el rojo de
  profundidad avisado siempre con la puerta 0.55 del sin-recambio,
  el cupo medido con tres situaciones simultáneas (N=1 con el método
  muerto — solo la advertencia sale al diario y el informe guarda
  las tres con su marca—; N=3 con el gabinete en el techo fx 0.92 —
  las tres salen ordenadas por relevancia); Y3 la integración real:
  la jornada jugada de verdad corre el scan en cadencia dentro de
  playLiga; Y4 el save/load real: la memoria de deduplicación cruza
  bit a bit y la situación repetida sigue callada tras cargar; Y5 el
  principio 4 intacto: el despido apaga el consejo por completo y la
  plaza queda vacante. Verificación completa en verde: npm test
  170/170 (5 tests nuevos de catálogo — el cuarto es la exclusividad
  end-to-end por la vía real de researchAdvance), build,
  smoke-empleados-grid, smoke-staff, smoke-staff-tree A–Y entero,
  smoke-i18n-staff (1016 claves × 7 idiomas — 88 filas nuevas con
  reutilización por acepción exacta de «Masa salarial», «Observación»,
  «Análisis», «Comunicación» y «Planificación»; las plantillas de
  aviso interpoladas de verdad con el regex de huecos ampliado a
  {pos}).
  **LECCIONES DE LABORATORIO de F5.7:** (1) innerText solo lee lo
  visible — la superficie del informe vive en la pestaña Resumen y
  la primera pasada la verificó con la investigación activa (panel
  oculto): falso negativo estructural que no era fallo del motor
  sino del instrumento; la verificación honesta activa la pestaña
  de verdad antes de leer. Y innerText aproxima el
  texto RENDERIZADO, incluido el text-transform: el titular de la
  superficie lleva uppercase por diseño (small-caps de sección en
  toda la UI) y la primera corrección siguió fallando con el regex
  sensible a caso — la pista definitiva fue la contradicción de
  los dos checks sobre el mismo texto (el titular en small-caps no
  se leía y la nota sin transform sí): la verificación honesta del
  texto renderizado es insensible a caso cuando el caso es
  presentación; (2) la higiene de laboratorio es parte
  de la medición — los detectores de protagonismo (v2/p2) leen los
  minutos reales de la temporada y contaminarían los conteos exactos
  de los sondeos: la higiene infla los partidos jugados durante la
  sonda y los restaura al salir, igual que las bajas reales se
  aparcan en los probes de profundidad y los contratos del resto
  del cuerpo técnico en los de R1; (3) el TERCER cruce de verano
  del harness por fin se ejercitó de verdad: la guarda proactiva
  armada desde F5.5 disparó en la entrada de la sección Y (la
  temporada llegó a la jornada 38 tras la medición del psicólogo)
  y el verano se cruzó por la vía real antes de contratar — la
  infraestructura endurecida respondió cuando hizo falta; (4) un
  resto de refactorización a medias del propio laboratorio (la
  variable `lesiones` eliminada de la cirugía pero no de su
  restauración) mató la primera ejecución en el cupo N=3 — la
  lectura completa del log sin filtrar mostró que TODA la lógica
  anterior había pasado y el fallo era trivial y local; (5) la
  cobertura de resultados del laboratorio de la moral era una
  lotería encubierta: la cirugía del once flojo NUNCA sobrevivía
  a la jornada porque repairXI releva a todo titular con form<74
  por cansancio (verdad del motor encontrada al morir la tercera
  pasada con V,E,V,V en los cuatro intentos de derrota) — el lever
  honesto que sí sobrevive es la media viva de la que se deriva la
  fuerza, hundida/alzada con un delta exacto que la medición
  devuelve tras playNext (afterMatch ya corrió dentro: la medición
  lee filas de prensa y morales, jamás la media); el delta vive en
  window, fuera del estado serializado, y con él la cobertura deja
  de consumir jornadas de calendario a ciegas.
  **CIRUGÍA del commit:** league.js, app.js, styles.css y
  smoke-staff-tree.mjs siguen mixtos (línea posicional fina/táctica/
  shadow-DOM/saveui ajena sin commitear) — el consumidor, las dos
  superficies UI, el bloque CSS y la sección Y se indexaron con
  `artifacts/f57_stage_league.py`, `f57_stage_app.py`,
  `f57_stage_css.py` y `f57_stage_tree.py` sobre HEAD exacto,
  extraídos bit a bit del working tree verificado, barrido
  anti-mezcla vacío. Staging normal de staffdef/staff/staffface/
  stafftree/i18n, los tests, smoke-i18n-staff.mjs y este documento.
  Los scripts de edición `artifacts/f57_*.py` se conservan en disco
  como evidencia fuera del índice (artifacts/ entero está en
  .gitignore — la convención del proyecto).
  **Quedó fuera y por qué:** la cuarta pareja de especializaciones
  del doc 07 (confidente del mánager / coordinador institucional) —
  no existe dimensión institucional en el motor (ni directiva, ni
  afición, ni confianza como variable) y fingir el cruce sería
  inventar los hechos que el doc prohíbe inventar; las jerarquías
  de vestuario y los conflictos entre jugadores — sin mecánica
  honesta que cruzar en el motor de hoy (documentado también en
  F5.6); y cualquier efecto numérico — el asistente no mueve un
  solo número por diseño: su valor es la lectura ordenada de lo
  que el club ya sabe.
  **LA DECISIÓN DE CIERRE, documentada con verdad:** con F5.7 el
  plan de empleados queda CERRADO EN SUS PLAZAS — las once plazas
  vivas tienen alta honesta, árbol real y consumidor medido
  end-to-end. Lo que queda en la sección F no son plazas sino
  expansión de motor: F6 (césped, eventos de vestuario, recaídas)
  exige mecánicas NUEVAS de simulación — cada una una dimensión de
  estado nueva con su instrumento Monte Carlo propio antes de
  colgar un solo nodo, trabajo del tamaño de varias tandas por
  mecánica y con riesgo real de desequilibrar un sistema ya
  medido — y F7 (sinergias, descubrimientos, equilibrio fino,
  limpieza) es pulido que solo tiene sentido sobre el conjunto
  asentado. La decisión: **la línea no continúa en automático**.
  El paso honesto siguiente es la validación del usuario en la UI
  (la plaza del asistente se juega distinta: se contrata por lo
  que lee, no por lo que mueve) y la decisión consciente de abrir
  o no F6 como línea nueva con su propio encargo — además el
  working tree tiene la línea posicional fina/táctica ajena sin
  commitear, que merece su propio cierre antes de mezclar frentes.
  Si el usuario dice «adelante» sin más, el relevo honesto es
  presentarle esta decisión, no cargar F6 por inercia.
- **Sigue:** LÍNEA CONCLUIDA por decisión del usuario (2026-12-18) —
  nada sigue en esta línea: F6/F7 quedan presupuestados con verdad en
  la entrada F5.7 sin abrir. Resumen de cierre en `.devin/COMPLETADO.txt`.
  El working tree conserva la línea posicional fina/táctica/shadow-DOM/
  saveui ajena sin commitear: su cierre es frente aparte.

**ADVERTENCIA de working tree (leer antes de commitear nada):** al escribir este
documento hay cambios sin commit **ajenos a esta línea** en `public/js/league.js`,
`public/js/app.js`, `public/js/packboot.js`, `public/tacpro.html`,
`public/alipro.html`, `public/css/styles.css`,
`tools/visual/audita-asesor.mjs`, `tools/visual/smoke-position-training.mjs`,
`tools/visual/smoke-tacpro.mjs` y los docs de la línea táctica. Son el trabajo
en curso de la línea de entrenamiento posicional fino (demarcaciones RB/CB/LB…,
pausa/cancelación de trabajos). **No son de esta línea: no mezclarlos en commits
de empleados ni revertirlos.** Matiz F3.7: la adaptación de
`positionTrainingEstimate` a la metodología nueva convive dentro de ese trabajo
ajeno en el working tree; NO se indexó en F3.7 porque la función entera no
existe en HEAD y pertenece a la línea fina. La auditoría de abajo describe el
código tal como está en disco, que ya incluye ese trabajo.

---

## A. Inventario de archivos leídos

Paquete de especificación vigente (`docs/sistema empleados/`), leído íntegro:

| Archivo | Confirmado | Contenido esencial |
|---|---|---|
| `00-VISION-Y-PRINCIPIOS.md` | ✅ | Sin nivel global gobernante; progresión por grafo; 14 puestos; dinero ≠ talento |
| `01-ARQUITECTURA-COMUN.md` | ✅ | DAG con tiers; efecto→consumidor tipado; separación catálogo/estado; anti-exploit |
| `02-ROLES-Y-CONTRATACION.md` | ✅ | Mercado por tramos; sin puntuación universal; rasgos innatos; duplicidad de puestos |
| `03-REGLAS-DE-APRENDIZAJE.md` | ✅ | Una investigación activa; cancelación con pérdida; nunca se desaprende; coste en tiempo y dinero |
| `04-COMPATIBILIDAD-EXCLUSIVIDADES-Y-SINERGIAS.md` | ✅ | Cinco relaciones; exclusividad por grados (fundamentos compartidos); sinergias internas/entre empleados con reglas anti-rotura |
| `05-CATALOGO-DE-ARBOLES-POR-EMPLEADO.md` | ✅ | Ramas por puesto (base extensa de diseño, no implementación) |
| `06-SEGUNDO-ENTRENADOR.md` | ✅ | 15 árboles principales; 4 pares de maestrías excluyentes; contrato de recomendación; conservar TODO lo ya diseñado del asesor |
| `07-ASISTENTE.md` | ✅ | Puesto independiente del segundo; 15 árboles; consejo transversal sin ejecutar decisiones ni duplicar al secretario |
| `08-EFECTOS-EN-LA-SIMULACION.md` | ✅ | Matriz de impacto; efectos acotados; trazabilidad; no duplicación; honestidad ante datos insuficientes |
| `09-ECONOMIA-TIEMPOS-Y-EQUILIBRIO.md` | ✅ | Horizontes de progresión; maestrías multi-temporada; balance de plantilla técnica |
| `10-INTERFAZ-Y-EXPERIENCIA.md` | ✅ | Pantalla de empleados; ficha; vista de árbol; comparación de candidatos; confirmaciones; no esconder complejidad |
| `11-DATOS-Y-EJEMPLO-JSON.md` | ✅ | Contratos JSON de ejemplo: nodo, exclusividad de maestría, sinergia entre empleados, estado del empleado; IDs versionados; registro de nodos sustituidos |
| `12-PLAN-DE-IMPLEMENTACION-Y-PRUEBAS.md` | ✅ | Fases 0-5 de la spec y pruebas obligatorias |
| `13-CATALOGO-DE-EJEMPLOS-Y-SINERGIAS.md` | ✅ | Rutas de ejemplo y sinergias entre departamentos |

Material de contraste y contexto:

| Archivo | Confirmado | Uso |
|---|---|---|
| `docs/EMPLEADOS-PLAN.md` | ✅ | Histórico F1–F3.5 del sistema vigente; decisiones duras (scouting doméstico/internacional, poda de specs sin mecánica) |
| `docs/PENDIENTE-SEGUNDO-ENTRENADOR.md` | ✅ | Backlog T1–T8 **completo** del asesor táctico — el árbol del segundo entrenador se construye SOBRE ese asesor, no en paralelo |
| `docs/SEGUNDO-ENTRENADOR/*.md` | ✅ | Spec del asesor (consumidor principal del puesto segundo entrenador) |
| `docs/referencias/empleados-pcf.png` | ✅ | Referencia visual obligatoria — análisis directo en §B8 |
| `AGENTS.md` | ✅ | Reglas del proyecto: español, vertical slice, relevo, verificación |

Código inspeccionado directamente (sin asumir nada): `public/js/staff.js`
(íntegro), `public/js/staffdef.js` (íntegro), `public/js/staffface.js`,
`public/js/league.js` (estado inicial, consumidores, entrenamiento, lesiones,
scouting, economía, contratos, save/load), `public/js/app.js` (pantalla/modal de
empleados, infraestructura de pantallas y modales, puente con el asesor),
`public/js/packboot.js` (continuidad entre temporadas), `public/js/data.js`
(lista legacy), `public/tacpro.html` (modal-analyst/modal-training, cobertura del
asesor), `public/css/styles.css` (estilos `.emp*`, variables de tema),
`tools/visual/smoke-cursos.mjs` y el resto de harness `smoke-staff*`.

### Reglas no negociables destiladas del paquete

1. No existe nivel global que gobierne al empleado; la progresión es un DAG de
   conocimientos con tiers (fundamentos → maestría).
2. Una sola investigación activa por empleado; cancelar pierde progreso y dinero
   invertido; **nunca se desaprende** lo adquirido.
3. Cinco relaciones entre aprendizajes (compatible/excluyente/condicionado/
   alternativo/sinérgico); la exclusividad recae en especializaciones y
   maestrías, no en fundamentos.
4. Cada aprendizaje implementado tiene efecto real, medible, acotado y probado;
   sin consumidor real no se implementa (y menos aún se simula).
5. Efectos con límites (cap groups), no acumulación infinita, evaluación
   determinista y trazabilidad («qué empleado/nodo produce qué»).
6. El dinero no sustituye talento, experiencia ni requisitos; las maestrías
   exigen varias temporadas en condiciones normales.
7. Sin puntuación universal: el valor depende de puesto, talento, conocimientos,
   necesidades del club y sinergias.
8. El segundo entrenador conserva íntegra su spec táctica (T1–T8); el asistente
   es un puesto separado de consejo general, que no duplica al secretario ni
   ejecuta decisiones.
9. Saves antiguos migrados con seguridad; lo que no tenga equivalente se
   documenta, no se inventa; historial reconstruible honesto o vacío honesto.

**Contradicciones internas detectadas en el paquete (menores):**
- El ejemplo JSON de `11` usa coste en unidades tipo euro (180000) mientras la
  economía real del juego opera en M pts escalados por categoría (`econCoef`).
  Resolución propuesta en §E2: el catálogo define coste base en M pts y se
  escala como hacen los cursos actuales.
- `03` admite aceleración por medios extraordinarios pero no define ninguno;
  se deja fuera del alcance hasta que exista un mecanismo honesto.
- La spec nombra «cuidador del césped» y el catálogo actual tiene «Encargado
  del césped» (`cesped`) sin mecánica alguna de terreno de juego: no es una
  contradicción documental pero sí el mayor hueco mecánico (ver §D-11).

---

## B. Auditoría del estado actual del repositorio

### B1. Arquitectura vigente (verificada en disco)

```
data.js      → D.staff: 9 empleados legacy nombre/level/salary fijos → S.staffLevels (casi muerto)
staffdef.js  → catálogo: DEPTS A-H, ROLES (9 activos + hornadas F3 + roles inertes), COURSES planos
staff.js     → genEmployee/levelOf/salaryOf/trainWeek/fxOf/cursos/mercado/jubilación/migrateOrInit
staffface.js → retratos deterministas por emp.id + lámina por rol
league.js    → consumidores staffFx/level(), economía, contratos, save/load, normalize*
packboot.js  → continuidad entre temporadas (carry.staff2, ageSeason, renovaciones)
app.js       → UI: modal empleados agrupado por departamentos + modal pequeño staff(id)
tacpro.html  → asesor táctico (consume segundo entrenador y preparador)
```

Flujo semanal real: cada evento jugado llama `trainWeek` por jugador y por
empleado (`STAFF.trainWeek` crece aptitudes pasivamente y cuenta semanas de
curso), luego lesiones/economía. Los efectos se leen siempre en vivo con
`STAFF.fxOf(S.staff2)` — si el empleado se va, el efecto muere solo. Ese
principio es correcto y se conserva en el modelo destino.

### B2. Modelo de datos actual del empleado

```js
emp = {
  id, role, name, age,
  univ: { profesionalidad, experiencia, liderazgo, potencial, lealtad },  // 15-95 abstractos
  attrs: { <attr>: { v, pot, ease } },   // talento innato por característica
  spec,                                  // UNA especialidad, elegida por max potencial al generarse
  spec2: null,                           // nunca se asigna en la práctica
  salary, contractYears, retireAt, hiredWeek,
  courses: [{ id, left, total, done }],  // a lo sumo uno activo
  level,                                 // 1-10 derivado de top-2 attrs + experiencia + profesionalidad
  look                                   // retrato procedural
}
```

Hechos clave verificados:

- `levelOf` no es media aritmética: pesan las dos mejores características
  (0.6/0.4) ×0.7 + experiencia ×0.18 + profesionalidad ×0.12, /10 → 1-10.
  `lvl5(emp) = level/2` alimenta la escala histórica 1-5.
- `fxOf`: fuerza del efecto = `attrs[attrQueLoAlimenta].v / 100`; el más fuerte
  manda por clave; `spec2` está muerto (0 usos fuera de staff.js).
- `trainWeek`: crecimiento pasivo de TODAS las aptitudes cada semana
  (`ease × ageFactor × 0.2 × (1 − v/pot)`), con o sin curso; el curso solo
  multiplica (×2-4 según tier) las aptitudes que trabaja. La experiencia sube
  +0.15/semana. Si el nivel cambia, el salario se recalcula solo.
- La especialidad NUNCA es una decisión: se fija al generarse por la
  característica con más potencial y no cambia en toda la vida del empleado.
- Salario: ancla por rol de nivel 4 (`SALARY4`), escala `(level/4)^1.5`.
- Generación NO determinista (Math.random); el mercado de candidatos se
  persiste en `S.staffMarket` por rol.
- VERSION de save = 3 y `load()` **rechaza saves con version distinta**
  (`league.js:4581`) antes de cualquier normalización. Las migraciones del
  repo se hacen SIN tocar VERSION: normalizadores al cargar
  (`normalizeTactics(true)`, `normalizeSquad18`, `normalizeTraining`…,
  precedente explícito «los guardados anteriores no conocen X: se deriva sin
  invalidar la partida»). La migración al árbol seguirá ese patrón (§E4).
- Hooks vivos de migración: `STAFF.migrateOrInit(S, avg)` se invoca tanto en
  `load()` como en el arranque con continuity (`league.js:539`). Ahí se
  enchufará la migración al árbol.
- Entre temporadas: `packboot.js` clona `carry.staff2` íntegro (los campos
  nuevos cruzarán solos), aplica `ageSeason`, jubilaciones, expira contratos,
  respeta `noRenew` y renueva con `renewalYears` determinista + revalúo
  `salaryOf`. El revalúo salarial tendrá que adaptarse al modelo nuevo (§E5).

### B3. Consumidores REALES de efectos (verificado línea a línea)

| fx | consumidor real | dónde |
|---|---|---|
| `fichajes_mas_baratos` | precio de fichaje −0..10% | `transferPrice` |
| `mejores_condiciones` | precio de fichaje −0..4% adicional | `transferPrice` |
| `red_eficiente` `jovenes_mercado` `mercado_raro` `hallazgos` | revelado de entradas ojeadas **solo domésticas** | `visibleTransfers` |
| `sc_primera` `sc_inferiores` `sc_promesas` `sc_veteranos` | beats territoriales/segmento nacionales por cuota propia | `visibleTransfers` |
| `sc_europa` `sc_sudamerica` `sc_africa` `sc_asia` | beats regionales internacionales | `visibleTransfers` |
| `cantera_desconocidos` | beat inferior+joven por potencial real | `visibleTransfers` |
| `medias_precisas` `informes_precisos` + beats | cierre de horquilla de media estimada (combinación complementaria) | `scoutSpread` |
| `informes_rapidos` | la estimación afina sola con las semanas | `scoutSpread` |
| `potencial_mercado` | lectura de techo de jóvenes del mercado doméstico | `potReadEntry` |
| `potencial_preciso` | lectura de techo de perlas del filial | `potReadYouth` |
| `debilidades_rival` `info_rival` | cierre de la niebla de fuerza del rival (complementario) | `rivalSpread` (`league.js:1154`) |
| `por_reflejos` `por_aereo` `por_colocacion` `por_pies` | aceleración del entrenamiento de porteros | `trainWeek` |
| `filial_evolucion` | progresión sub-21 (incl. entrenamiento posicional ×1+fx·0.3) | `trainWeek` / `positionTrainingEstimate` (`league.js:1689`) |
| `coord_tecnica` `coord_equipos` `coord_seguimiento` | progresión sub-21 (max ×0.25) | idem |
| `juv_tecnica` `juv_tactica` `juv_fisica` `juv_equilibrada` | media de debut al promocionar (max, hasta +3) | `promote` (`league.js:4358`) |
| `fisio_rapida` `fisio_muscular` `fisio_articular` `fisio_avanzada` `graves_menores` `articular_plus` | aceleración de recuperación por familia de lesión, con tope combinado | `scopedRecovery`/`injuriesWeek` |
| `gastos_menores` | −0..6% de salarios de staff en economía semanal | `weeklyWages` (`league.js:4026`) |
| `obras_eficientes` | −0..15% coste de mejoras | `buyUpgrade` (`league.js:4522`) |

Consumidores de NIVEL (no de fx) que el árbol debe sustituir o traducir:

- `level('preparador')` gobierna el ritmo del entrenamiento de categorías
  (`trainWeek`, ×0.7+0.15·lvl) **y** del entrenamiento posicional fino
  (`league.js:1683/1699`).
- `level('medico')` gobierna la probabilidad de lesión postpartido — **aunque
  existe el fx `menos_lesiones`, nunca se cableó**: la discrepancia más clara
  del sistema vigente. (RESUELTO en F3.3: `injuryChance` compone el nivel del
  médico Y `menos_lesiones` real en el mismo signo — el puente de nivel queda
  como territorio compartido honesto, ver el cierre de F3.3.)
- `level('segundo')` → `assistantLevel` del asesor en `seedTacPro` (app.js)
  y `analystLevel()` en tacpro.html: gobierna puertas de catálogo, nivel
  efectivo por área y tandas de propuestas.
- `salaryOf`/`SALARY4` dependen de level para nómina y renovaciones.
- `formacion_elite` exige `minLevel: 7` (desaparece con los cursos).

### B4. Efectos definidos SIN consumidor (huérfanos verificados)

Buscar un identificador no basta: el barrido se hizo con comillas/`fx.` y se
descartaron falsos positivos léxicos («coherencia», «variantes», «libres»,
«aforo» aparecen en texto ordinario). Huérfanos de roles ACTIVOS u OPEN:

- segundo: `entreno_plus`, `moral_plus`, `variantes` (los 3 sin consumidor; el
  motivador no tiene efecto real alguno hoy — en tacpro se documenta que «su
  efecto real es la moral» pero **la moral nunca lo lee**).
- medico: `lesiones_precisas`, `gestion_medica`, `musculares_cortas`
  huérfanos — **tres de cuatro** (ACTUALIZADO F3.3 2026-12-18: `menos_lesiones`
  dejó de ser huérfana — el árbol del fisioterapeuta cableó `injuryChance` y
  la prevención general rinde en ella sumando en el signo del nivel del médico).
- financiero: `inversiones_rentables`, `credito_mejor`, `prevision` huérfanos
  (solo `gastos_menores` cableado).
- preparador: `resistencia_plus`, `fuerza_plus`, `velocidad_plus`,
  `forma_recupera`, `fisico_equilibrado` — **los cinco huérfanos**: el
  preparador entero funciona por nivel, no por fx.
- director: `alertas_plantilla`, `coherencia` huérfanos
  (`fichajes_mas_baratos` sí cableado).
- cantera: `filial_calidad`, `filial_eficiencia`, `filial_tecnica` huérfanos
  (**tres de cuatro**; solo `filial_evolucion` cableado).
- instalaciones: `estadio_mejor`, `mantenimiento_barato` huérfanos (solo
  `obras_eficientes` cableado).
- Roles de catálogo jamás contratables (inertes totales): `entrenador`
  (residuo de diseño — el mánager ES el usuario), `analista_mercado` (bloqueado
  documentado), `contable`, `estadio`, `mantenimiento`, `cesped`, `seguridad`,
  `director_general`, `administracion` y los de comunicación/marketing: todos
  sus fx (`cesped_*`, `contable_*`, `matchday`, `aforo`, `operativa`,
  `mant_*`, `seg_*`, `dg_*`, `adm_*`, `gangas`, `libres`, `mercados_int`,
  `valor_preciso`, `adaptacion_sistema`, `ataque_plus`, `defensa_plus`,
  `moral_alta`, `jovenes_evolucion`) carecen de consumidor.

Conclusión dura: de los ~65 fx de `FX_ATTR`, ** menos de la mitad tienen
consumidor**. El sistema vigente ya viola el principio que la spec exige; el
trasplante no puede arrastrar esa deuda como «aprendido»: los huérfanos se
documentan en migración, no se convierten en nodos con efecto fingido (§E4).

### B5. UI actual de empleados

- `empleados` **no está en `SCREEN_VIEWS`**: hoy es un modal, no una pantalla.
  Agrupa por departamentos A-H; roles `open` aparecen como vacantes con bolsa
  de 3 candidatos (`S.staffMarket`).
- `cardEmp`: retrato, nombre, nivel x/5, especialidad, barras de atributos
  valor/potencial, cursos (activo con barra + completados chips), renovación
  y despido. Sin rótulo de puesto en banda, sin rejilla de tres columnas, sin
  investigación en el sentido nuevo.
- `staff(id)`: modal pequeño tipo «report» con cita y enlace a sección — no es
  el panel de desarrollo pedido.
- Patrones reutilizables verificados: `modal-analyst`/`modal-training` de
  `tacpro.html` (backdrop fijo, blur, `role="dialog"`, foco atrapado, doble
  clic armado en «Cancelar trabajo»); `showModal` del motor con clases extra y
  Escape/backdrop; `.modal-training` ya resuelve «lista a la izquierda +
  detalle amplio a la derecha»; variables de tema `--th*-rgb`, `--panel`,
  fuentes Rajdhani/Orbitron/Inter registradas (OJO: los estilos `.emp*`
  actuales referencian 'Chakra Petch'/'JetBrains Mono' que no son las fuentes
  del sistema de tema — corregir al migrar la UI).
- Bug latente detectado: `.empcurso__chip::before{content:"¹3"}` parece un
  checkmark corrupto por encoding en styles.css:5859 (heredado; revisar al
  rehacer esa zona).

### B6. El asesor táctico (consumidor crítico del segundo entrenador)

Verificado en `tacpro.html` (T1–T8 completos): `analystCoverage()` mapea la
especialidad vigente a áreas — `analista_tactico`→estructura+análisis,
`estratega`→ofensiva, `ayudante`→desarrollo, física→**preparador contratado**,
motivador→**nada** (documentado: «fingirla aquí sería decorativo»).
`analystEffectiveLevel(topic) = min(5, nivel + 1 si área cubierta)`. El árbol
del segundo entrenador debe alimentar exactamente este contrato: cobertura por
área pasará a depender de conocimientos adquiridos y el «nivel» del asesor
pasará a ser profundidad derivada del árbol (§E5). El preparador físico como
staff complementario del área de energía es un precedente de sinergia entre
empleados ya implementado en la práctica.

### B7. Puestos: spec vs realidad

Obligatorios por la spec (14): segundo entrenador, asistente, fisioterapeuta,
ojeador, psicólogo deportivo, cuidador del césped, secretario técnico,
entrenador de juveniles, entrenador de porteros, entrenador de pase, entradas,
remate, regate y tiro.

| Puesto spec | Estado en código |
|---|---|
| segundo entrenador | existe (`segundo`), consumidor rico vía asesor; nombre UI «Analista táctico» en la pizarra — mapear y separar del asistente |
| secretario técnico | existe (`secretario`) con 2/4 specs cableadas |
| fisioterapeuta | existe open (`fisioterapeuta`), bien cableado en recuperación |
| ojeador | existe (`ojeador` jefe + nacionales/internacional/juvenil especializados open) — la spec habla de UN ojeador con árbol amplio; la duplicidad de puestos está permitida por la spec: mantener especializados como plazas adicionales que comparten árbol base |
| entrenador de juveniles | existe open (`entrenador_juvenil`), consumidor solo en `promote` |
| entrenador de porteros | existe open (`porteros`), consumidor real pero las 4 specs producen el MISMO efecto mecánico (acelerar entrenamiento de porteros) — viola «amplitud sin renombrado» |
| cuidador del césped | catálogo inerte (`cesped`), sin mecánica de terreno en el juego — hueco grande |
| asistente | **no existe** |
| psicólogo deportivo | **no existe** (moral de jugadores sí existe como mecánica: `p.moral` modula `score` y evoluciona postpartido) |
| entrenadores de pase/entradas/remate/regate/tiro | **no existen** — pero las categorías de entrenamiento PA/EN/FE/AG/TI sí existen con consumidor real (`trainWeek`+`TRAIN_W`): el cableado honesto es directo |
| —no en spec— médico, preparador, financiero, director, instalaciones, cantera, analista, coord_inferiores, rehabilitador | existen con consumidores parciales; la regla 8 prohíbe eliminarlos: se conservan como catálogo extendido (§C-ANX) |

### B8. Referencia visual `empleados-pcf.png` — análisis directo y rasgos a trasplantar

Abierta y analizada a tamaño completo (1024×576). Composición real:

- **Marco superior** propio del PCF (bandera de competición, «1ª División /
  Jornada 19», escudos y «VS» central, calendario arriba a la derecha). Ese
  marco es del juego original; en nuestro motor el equivalente es la cabecera
  de pantalla `scr` — no se copia el marco de partido.
- **Chip del mánager** arriba a la izquierda («MARC» con avatar circular).
- **Rejilla 3 columnas × 4 filas = 12 fichas**. Columna izquierda: DOCTOR,
  PSICÓLOGO, FISIOTERAPEUTA, ABOGADO; central: ENTRENADOR, ENTRENADOR DE
  JUVENILES, ENTRENADOR DE PORTEROS, DELEGADO DEL CLUB; derecha: JARDINERO,
  OBSERVADOR, OJEADOR, SECRETARIO TÉCNICO. (Adaptamos la lista a nuestros
  roles; no es literal.)
- **Cada ficha**: banda-pestaña clara con el rótulo del puesto en versalitas
  itálicas condensadas, que nace del avatar circular y sobresale por encima
  del cuerpo; **avatar circular solapado al borde superior izquierdo** de la
  tarjeta; cuerpo rectangular verde-azulado muy oscuro translúcido con borde
  fino claro.
- **Ficha ocupada** (única de ejemplo: DOCTOR «Dr. Martin Serbaski»): nombre
  en itálica condensada blanca; cinco estrellas doradas a la derecha; etiqueta
  «SUELDO» pequeña y «40 millones»; fila inferior de **tres botones píldora
  oscuros** con texto ámbar y chevrones: ‹MEJORAR› ‹RENOVAR› ‹DESPEDIR›.
- **Fichas vacías**: misma geometría, cuerpo vacío oscuro (en la captura todas
  repiten el mismo avatar placeholder — es un mockup; el vacío real lo da la
  ausencia de datos/acciones, no la cara).
- **Barra inferior**: píldora «← VOLVER» a la izquierda, título «EMPLEADOS»
  centrado en versalitas, píldora «CONTRATAR» a la derecha con extremos en
  cheurón.
- **Paleta**: fondo de estadio con veladura teal/verde azulada; paneles casi
  negros verdosos translúcidos; acentos dorado/ámbar; texto blanco hueso.
- **Tipografía**: deportiva condensada itálica en mayúsculas para rótulos.

Rasgos concretos que se trasplantan (adaptados al sistema de tema `var(--*)`,
fuentes registradas Rajdhani/Orbitron — nada de colores sueltos):

1. Rejilla de fichas en tres columnas (auto-fit responsivo manteniendo la
   lectura de columnas a 1440×900, escenario fijo del proyecto).
2. Rótulo del puesto en banda clara tipo pestaña sobre cada ficha.
3. Avatar circular grande solapado al borde superior izquierdo de la tarjeta.
4. Tarjeta ocupada: nombre, estrellas **derivadas del árbol** (visualización,
   nunca mecánica — §E5), especialización/rama principal, aprendizajes
   visibles de un vistazo (contador + primeros nombres), investigación actual
   con progreso, y acciones reales en píldoras: INVESTIGAR/FICHA, RENOVAR,
   DESPEDIR (la referencia dice MEJORAR; nuestra acción real de mejora es
   investigar — se adapta, no se simula).
5. Tarjeta vacante: misma geometría atenuada (borde discontinuo/dimas), rótulo
   del puesto, botón CONTRATAR que abre la bolsa de ese puesto.
6. Barra inferior: VOLVER izquierda / EMPLEADOS centrado / CONTRATAR derecha
   (CONTRATAR abre la vista de bolsa global o lleva a la primera vacante).
7. Panel oscuro verdoso-azulado translúcido sobre fondo de estadio, usando las
   variables `--panel`/`--th*` del motor.

### B9. Harnesses existentes que esta línea debe respetar/actualizar

`tools/visual/`: `smoke-staff.mjs`, `smoke-staff-f3.mjs`, `f33/f34/f35/f3b`,
`smoke-cursos.mjs` (el mejor patrón: catálogo, coste escalado+ledger, una
formación activa, no repetición, aceleración real sin superar potencial,
noticia al completar, persistencia save/load, pérdida al despedir),
`probe-staff-ali.mjs`, `smoke-i18n-staff.mjs`. Todos quedan acoplados a cursos
planos/niveles/especialidades viejas: se reescriben en las fases, no se
borran sin sustituto. `smoke-cursos.mjs` quedará obsoleto por diseño cuando
muera el sistema de cursos — su sucesor es `smoke-staff-tree.mjs` (F1).

---

## C. Matriz puesto / árbol / rama / exclusividad / sinergia / consumidor

Convención: **consumidor real** = existe hoy o se propone con mecánica ya
existente; **[pendiente mecánica]** = requiere crear primero la mecánica que lo
consume (sin ella el nodo NO se implementa). Las ramas son las del doc 05/06/07
resumidas; el detalle de nodos se diseña en cada fase de contenido.

### C1. Segundo entrenador (`segundo` — existe)

- **Ramas (15)**: análisis táctico, ataque organizado, organización defensiva,
  transiciones, balón parado, análisis del rival, roles individuales,
  asociaciones, desarrollo posicional, preparación de partidos, inteligencia
  táctica, análisis histórico, comunicación táctica, metodología, innovación.
- **Exclusividades (maestría)**: arquitecto ofensivo/defensivo; analista de
  rival/diseñador de sistemas; balón parado/juego dinámico; innovador/metodólogo.
- **Sinergias**: internas (transiciones+análisis rival → planes de presión
  contextual; roles+asociaciones → compatibilidades finas); con preparador
  (energía — YA existe en la práctica vía `fitnessCoach`), con entrenadores
  técnicos (desarrollo posicional), con ojeador/secretario (datos del rival).
- **Consumidor real**: el asesor T1–T8 (`analystCoverage`, nivel efectivo,
  puertas de catálogo, tandas), `rivalSpread`, estimaciones de reconversión
  posicional (`positionTrainingEstimate`).
- **Migración de specs**: `analista_tactico`→nodo de análisis del rival/
  organización defensiva que preserva `info_rival`+cobertura defensiva/análisis;
  `estratega`→ataque organizado (cobertura ofensiva; `variantes` era huérfano:
  se documenta); `ayudante`→desarrollo posicional (cobertura desarrollo;
  `entreno_plus` huérfano documentado); `motivador`→**sin equivalente en el
  árbol del segundo** (nunca tuvo efecto; la motivación es del psicólogo/
  asistente — documentado, no se inventa). Generación futura ya no produce
  motivador en este puesto.

### C2. Asistente (nuevo puesto)

- **Ramas (15)**: gestión de plantilla, vestuario, motivación, comunicación,
  crisis, economía cotidiana, planificación de temporada, relaciones con
  empleados, cantera y futuro, expectativas, inteligencia del club, gestión
  del tiempo, comunicación con el mánager, memoria de decisiones, reputación.
- **Exclusividades**: gestor de vestuario/analista global; consejero económico/
  relaciones humanas; planificador/gestor de crisis; confidente/coordinador.
- **Sinergias**: con psicólogo (vestuario), con secretario (datos de contratos/
  mercado — sin duplicar: el asistente avisa, el secretario actúa).
- **Consumidor real**: motor de consejos con hechos YA existentes (minutos/
  contratos/moral/calendario/economía/cantera) — consejería informativa es
  consumidor real si alimenta UI/noticias con datos verdaderos y sin repetición.
  Las ramas de vestuario/conflicto/relaciones **[pendiente mecánica]** de
  cohesión/vestuario: solo se implementan nodos de lectura de hechos existentes
  hasta que exista esa mecánica.
- **Migración**: no aplica (puesto nuevo).

### C3. Fisioterapeuta (`fisioterapeuta` — existe open)

- **Ramas (8)**: recuperación física, prevención, rehabilitación, diagnóstico,
  readaptación, control de cargas, medicina deportiva, optimización de procesos.
- **Exclusividades**: recuperación avanzada/prevención avanzada/rehabilitación
  de larga duración.
- **Sinergias**: con psicólogo (retorno competitivo — ejemplo del doc 11), con
  preparador (cargas), con entrenador de porteros/técnicos (trabajo individual).
- **Consumidor real**: `scopedRecovery`/`injuriesWeek` por familias (ya cableado
  para las 4 specs actuales). Prevención **[pendiente mecánica parcial]**: la
  probabilidad de lesión existe (hoy la modula `level('medico')`) — cableable
  de inmediato. Recaídas, readaptación parcial, fatiga acumulada como estado:
  **[pendiente mecánica]** (no existen; el rehabilitador actual ya documentó la
  poda de `sin_recaidas` por esto mismo).
- **Migración de specs**: `rapida`/`muscular`/`articular`/`avanzada` → nodos de
  recuperación/rehabilitación con el mismo fx y magnitud (effect-neutral).
- **Rol hermano `rehabilitador`**: se conserva; comparte subárbol de
  rehabilitación/readaptación con cap compartido (ya existe tope combinado 0.5).

### C4. Ojeador (`ojeador` jefe + `oj_nacional`/`oj_internacional`/`oj_juvenil`)

- **Ramas (12)**: observación técnica, física, táctica, potencial, análisis
  estadístico, mercado nacional, mercado internacional, red de contactos,
  seguimiento, oportunidades, especialización regional, evaluación de encaje.
- **Exclusividades**: jóvenes promesas/contrastados/analista estadístico/
  especialista regional.
- **Sinergias**: con secretario técnico (negociación informada), con segundo
  (encaje táctico), internas (estadística+potencial → proyección ajustada).
- **Consumidor real**: el pipeline completo F1.5-F3.5 ya cableado
  (`visibleTransfers`, `scoutSpread`, `potRead*`) — el más rico del sistema.
  Observación técnica/física/táctica por separado **[pendiente mecánica]**:
  el mercado no transporta atributos parciales, solo media/potencial.
- **Migración**: jefe de ojeadores (coordinador/descubridor/juvenil/analista)
  y los especializados conservan sus beats; los roles especializados pasan a
  compartir el árbol base con afinidades de rama distintas (plazas adicionales,
  no puestos aislados). Decisión coherente con la duplicidad de puestos del
  doc 02.

### C5. Psicólogo deportivo (nuevo puesto)

- **Ramas (10)**: motivación individual, presión competitiva, cohesión,
  liderazgo, conflictos, resiliencia, concentración, adaptación, comunicación,
  cultura de vestuario.
- **Exclusividades**: rendimiento individual/cohesión grupal/presión/mediación.
- **Sinergias**: con fisioterapeuta (retorno), con asistente (vestuario), con
  entrenador de juveniles (protección de perlas).
- **Consumidor real**: `p.moral` existe y modula `score` (±rendimiento) y se
  mueve postpartido — nodos de motivación/resiliencia/adaptación cableables
  sobre recuperación y caídas de moral, acotados. Cohesión/conflicto/liderazgo/
  cultura **[pendiente mecánica]** de vestuario.
- **Migración**: no aplica. Nota: aquí vive la casa natural del efecto que el
  viejo `motivador` del segundo nunca tuvo; no se traslada nada, se diseña nuevo.

### C6. Cuidador del césped (`cesped` — catálogo inerte, renombrar)

- **Ramas (10)**: mantenimiento, riego, drenaje, salud del césped, superficies,
  preparación de campo, tecnología, recuperación, sostenibilidad, clima.
- **Exclusividades**: conservación premium/superficies y tecnología/eficiencia.
- **Sinergias**: con segundo entrenador (preparación del campo a medida),
  con instalaciones (obras).
- **Consumidor**: HOY solo existe la mejora `drenaje` del estadio (−lesiones en
  lluvia según data.js; en el motor actual es un factor plano en
  probabilidad de lesión). **No hay estado de terreno de juego ni clima
  simulado**. Fase dedicada: crear `S.pitch` honesto (estado 0-100, desgaste
  por uso, recuperación semanal, efecto acotado en lesiones y quizá en
  ejecución táctica de pase — medido) antes de implementar nodos. Todo el
  árbol: **[pendiente mecánica]** salvo drenaje.
- **Migración**: rol nunca contratable → nada que migrar.

### C7. Secretario técnico (`secretario` — existe)

- **Ramas (12)**: planificación de plantilla, mercado, contratos, economía
  deportiva, agentes, estrategia de fichajes, análisis de necesidades, red
  profesional, gestión de salidas, dirección deportiva, planificación
  generacional, negociación avanzada.
- **Exclusividades**: negociador/arquitecto de plantilla/gestor económico/
  director deportivo.
- **Sinergias**: con ojeador (informes+negociación), con financiero/director
  (economía), con asistente (avisos de vencimientos).
- **Consumidor real**: `mejores_condiciones`/`informes_precisos`/
  `informes_rapidos`/`hallazgos` cableados; renovaciones/contratos/mercado de
  salidas existen como mecánicas — expansión honesta posible (alertas de
  vencimiento ya existen para jugadores; el asistente no debe duplicarlas).
- **Migración**: specs actuales → nodos equivalentes effect-neutral.

### C8. Entrenador de juveniles (`entrenador_juvenil` — existe open)

- **Ramas (12)**: formación técnica/física/táctica/mental, detección,
  adaptación posicional, formación específica, metodología, transición,
  protección, tutoría, cantera táctica.
- **Exclusividades**: desarrollo técnico/físico/táctica/integrador.
- **Sinergias**: con coord_inferiores/cantera (estructura), con psicólogo
  (protección), con segundo (cantera táctica/sistema del primer equipo).
- **Consumidor real**: `promote` (media de debut) y la progresión sub-21 vía
  `filialBoost` (hoy alimentada por cantera/coord, no por él — expansión
  honesta directa); adaptación posicional de juveniles sobre
  `positionTraining` ya existente. Tutoría/minutos/integración **[pendiente
  mecánica]** (no hay modelo de minutos mentales ni integración).
- **Migración**: `juv_*` → nodos de formación que HOY difieren solo en nombre
  (mismo efecto mecánico, max de los cuatro): la fase de contenido debe
  diferenciarlos de verdad o fundirlos — prohibido renombrar el mismo efecto.

### C9. Entrenador de porteros (`porteros` — existe open)

- **Ramas (12)**: reflejos, colocación, blocaje, desvíos, juego aéreo, uno
  contra uno, juego con los pies, distribución, anticipación, comunicación,
  concentración, estilos.
- **Exclusividades**: guardameta clásico/portero-líbero/distribuidor.
- **Sinergias**: con entrenador de entradas (defensa de área), con segundo
  (salida de balón), con juveniles (porteros del filial).
- **Consumidor real**: aceleración del entrenamiento de porteros ya cableada;
  el parámetro `PO` alimenta `paradas` y valoración de portero en el motor
  (statAttr PO en stats/Zamora). PROBLEMA honesto: solo existe UN atributo de
  portero (`PO`) — las ramas reflejos/aéreo/colocación/pies no tienen
  dimensiones separadas que mejorar. Opciones documentadas en §D-8.
- **Migración**: las 4 specs actuales producen el mismo efecto mecánico;
  se funden en nodos de «método de entrenamiento de porteros» effect-neutral
  y la diferenciación real llega solo cuando existan dimensiones honestas.

### C10-C14. Entrenadores técnicos (pase, entradas, remate, regate, tiro — nuevos)

- **Ramas**: las 12 de cada uno en doc 05 §8-12.
- **Exclusividades**: por puesto según spec (organizador/vertical/largo;
  agresivo/posicional/anticipación; cazagoles/aéreo/movimientos; extremo/
  conductor/espacios reducidos; larga distancia/precisión/balón parado).
- **Sinergias**: remate↔pase (sincronización con centros), regate↔tiro
  (desborde y disparo), entradas↔porteros (juego aéreo defensivo), todos↔
  segundo entrenador (asociaciones/roles).
- **Consumidor real directo**: las categorías de entrenamiento PA/EN/FE/AG/TI
  existen y mejoran atributos que pesan en la media vía `TRAIN_W` y rinden en
  el motor. Efecto honesto de cada entrenador: acelerar/profundizar el
  entrenamiento de SU categoría (tope acotado, cap compartido entre los cinco
  para no apilar) y desbloquear matices (p. ej. que la mejora rinda más en la
  demarcación correcta). Efectos sobre faltas directas/balón parado:
  takers existen — **[evaluar en fase]**.
- **Restricción anti-renombrado**: los cinco comparten patrón mecánico pero NO
  son el mismo efecto: cada uno mueve un atributo distinto con consumidores
  distintos en la simulación (PA pesa en MED, EN en DEF, FE/TI en DEL, AG en
  regate/uno contra uno). Aun así, el diseño de nodos debe aportar decisiones
  diferentes por puesto (perfiles de jugador a los que más rinden, sinergias
  cruzadas, límites de cupo de entrenamiento), no solo el multiplicador.
- **Migración**: no aplica. Las láminas de retrato `pase`/`tiro`/`remate` ya
  existen como recurso — reusar.

### C-ANX. Roles existentes fuera de la lista obligatoria (se conservan)

| Rol | Decisión | Consumidor hoy |
|---|---|---|
| `medico` | conservar; árbol propio de medicina (diagnóstico/prevención/cuerpo médico); cablear por fin `menos_lesiones` sustituyendo el puente de nivel | probabilidad de lesión vía `level()` (a migrar) |
| `preparador` | conservar; árbol de preparación física (cargas/resistencia/recuperación); sus fx actuales eran huérfanos: se diseñan de verdad sobre entrenamiento/forma | ritmo de entrenamiento vía `level()` (a migrar); área energía del asesor |
| `director` | conservar como puesto alto caro (mercado/negociación/planificación) | `fichajes_mas_baratos` |
| `financiero` | conservar | `gastos_menores` |
| `instalaciones` | conservar | `obras_eficientes` |
| `cantera` | conservar; 3 de 4 fx huérfanos → rediseño honesto | `filial_evolucion` |
| `analista` | fusionar criterio con árbol de scouting/segundo: su único fx (`debilidades_rival`) ya convive con `info_rival`; candidato a plaza adicional de scouting o a quedar absorbido — decisión en fase de contenido, documentada | `debilidades_rival` |
| `coord_inferiores` | conservar como plaza adicional de cantera | `coord_*` |
| `rehabilitador` | conservar como plaza adicional médica compartiendo subárbol de rehabilitación | `graves_menores`/`articular_plus` |
| `oj_nacional/internacional/juvenil` | plazas adicionales compartiendo árbol de scouting | beats cableados |
| `entrenador` (catálogo inerte) | **eliminar del catálogo** en la limpieza: el primer entrenador es el usuario; nunca fue contratable ni tenía consumidor | — |
| `analista_mercado`, `contable`, `estadio`, `mantenimiento`, `seguridad`, `director_general`, `administracion`, comunicación/marketing | catálogo inerte sin mecánica: se retiran del catálogo visible en la limpieza (quedan en el histórico git). Si alguna mecánica honesta llega (matchday, seguridad…), se reintroducen con árbol propio | — |

---

## D. Discrepancias spec ↔ código (resueltas con propuesta)

1. **Nivel lineal 1-10/1-5 gobernante** → el árbol es la progresión; los
   consumidores de `level()` se recablean a efectos o a profundidad derivada
   documentada (§E5). Las estrellas de la referencia visual se conservan como
   visualización derivada, nunca como mecánica.
2. **Cursos planos con coste en dinero** → desaparecen como sistema. Traducción
   honesta en migración (§E4): los completados ya rindieron en aptitudes; el
   activo se compensa, no se convierte en conocimiento fingido.
3. **No existe cancelación con pérdida** → la añade el motor de investigación
   (doble clic armado, patrón modal-training).
4. **«Analista táctico» en la UI de la pizarra es el segundo entrenador** →
   mapear nombre vigente→puesto spec; el puesto `analista` independiente queda
   como candidato a plaza de scouting (C-ANX); el asistente es un puesto nuevo
   separado.
5. **Puestos sin rol**: asistente, psicólogo y los cinco técnicos no existen;
   césped existe solo en catálogo inerte → creación en fases con consumidor
   real primero.
6. **El dinero compra cursos** → en el modelo destino el dinero paga tiempo de
   estudio (cuotas semanales escaladas por economía), nunca acelera por encima
   del talento ni salta requisitos. La aceleración «extraordinaria» del doc 03
   queda fuera hasta tener mecanismo honesto.
7. **No existe historial** → `emp.history` persistente (§E1); migración con
   reconstrucción honesta acotada (§E4).
8. **Porteros: una sola dimensión `PO` para 12 ramas** → sin dimensiones
   separadas, las ramas de técnica específica no pueden diferenciarse sin
   mentir. Propuesta: fase de contenido decide entre (a) ampliar honestamente
   el modelo de portero (2-3 sub-atributos con consumidor en simulación —
   coste alto, medir) o (b) mantener PO único y diseñar el árbol sobre lo que
   sí existe (velocidad de formación, consistencia/forma, distribución con los
   pies como apoyo al juego de salida vía PA del portero, comunicación
   defensiva como efecto acotado en defensa de área). Prohibido renombrar el
   mismo efecto 12 veces.
9. **Especialidad fija de nacimiento** → desaparece como concepto gobernante:
   las afinidades innatas (attrs pot/ease, ya existentes) sesgan coste/tiempo
   de investigación por rama; la especialización la construye el jugador con
   decisiones en el árbol. El `spec` viejo solo vive como dato de migración.
10. **`spec2` muerto, crecimiento pasivo universal** → el crecimiento pasivo de
    aptitudes se conserva como maduración profesional (modula calidad, no
    otorga capacidades), pero deja de alimentar efectos por sí solo: los fx
    nacen de nodos adquiridos. `spec2` se elimina del modelo.
11. **Césped/clima/vestuario/recaídas/cohesión no existen como mecánicas** →
    los árboles que dependen de ellas se implementan solo tras crear la
    mecánica (fases dedicadas); mientras tanto ni nodos ni simulaciones.
12. **`staffLevels`/`data.js` legacy** → muerto de facto tras la migración
    (solo era fallback cuando no hay `staff2`); limpieza en fase final.
13. **Salarios revaluados por nivel** → al migrar se congela el salario en
    curso (santidad del contrato); renovaciones y mercado nuevo usan la
    valoración por conocimientos+experiencia+reputación (§E5).
14. **Médico/preparador enteros colgados del nivel** → es la mayor deuda de
    efectos del sistema viejo: sus árboles del catálogo extendido se priorizan
    en la misma tanda que sus consumidores se recablean, para no dejarlos
    nunca sin efecto.

---

## E. Arquitectura de datos y plan de migración

### E1. Modelo destino

**Catálogo (estático, versionado, separado del save)** — nuevo
`public/js/stafftree.js` cargado antes de `staff.js`:

```js
STAFFTREE = {
  version: 1,
  roles: { <roleId>: { branches: [branchIds], affinities: {...} } },
  branches: { <branchId>: { role, name, nodes: [nodeIds] } },
  nodes: {
    <nodeId>: {
      id, role, branch, name, tier,            // fundamentos|intermedio|avanzado|experto|maestria
      requires: { all: [ids], any: [ids] },
      exclusiveGroup, exclusiveScope,          // null o 'especializacion'|'maestria'
      synergyWith: [ids], hidden: null|{...},
      cost,              // M pts base, se escala con econCoef
      durationWeeks,     // maestrías: multi-temporada
      affinityAttr,      // attr del rol que modula tiempo/coste
      effects: [{ key, consumer, magnitude, scaling, capGroup, cap }],
      unlocks: [ids]
    }
  },
  synergies: { <id>: { participants:[{role, nodes}], effect, capGroup } },
  legacyMap: { '<role>.<spec>': '<nodeId>', ... },     // anclajes de migración
  nodeMigrations: { '<oldNodeId>': '<newNodeId>' }     // registro doc 11
}
```

Validador de catálogo al arrancar (y en tests): referencias existentes, sin
ciclos en `requires`/`unlocks`, exclusividades bien formadas, todo effect con
consumer/capGroup conocidos, ningún nodo implementado sin consumidor.

**Estado por empleado (dentro de `S.staff2[role]`, viaja en el save y cruza el
verano por clonado íntegro en packboot)**:

```js
emp.knowledge = [nodeIds]                 // adquiridos, orden de adquisición
emp.research = null | { nodeId, totalWeeks, leftWeeks, costTotal, paid,
                        startedEv, pausedByFunds }
emp.exclusiveChoices = [groupIds elegidos]
emp.traits = [traitIds]                   // rasgos innatos explícitos (nuevos)
emp.history = [{ ev, type, nodeId?, detail?, amount? }]   // cronología real
emp.legacy = { spec, level, coursesDone:[], coursesRefunded?, untranslated:[] }
```

`univ` y `attrs` se conservan tal cual: son el modelo de talento/experiencia
que modula calidad y tiempos. `level`/`lvl5` dejan de calcularse como gobierno
(se conserva el valor congelado solo para auditoría de migración).
`courses` desaparece del modelo vivo tras la migración (§E4).

**Estado global**: `S.staffTree = { v: 1, migratedAtEv, report: {...} }` —
marca de migración aplicada + informe agregado consultable para tests.

### E2. Motor de investigación (reglas exactas)

API en `staff.js` (o `stafflearn.js` si crece): `nodesForRole`, `stateOf(emp,
nodeId, staff)` → `acquired|available|blocked|excluded|alternative|hidden|
in-progress`, `canStart`, `start`, `cancel`, `weekTick`, `effectsOf(staff)`.

- Una sola investigación activa por empleado (invariante dura).
- `start`: valida requisitos all/any sobre knowledge, exclusividades por
  alcance (fundamentos del grupo contrario siguen abiertos si
  `allowSharedFundamentals`), disponibilidad de fondos para la primera cuota.
- **Coste**: cuota semanal escalada por `econCoef` — patrón recomendado del
  doc 03 y más honesto para maestrías multi-temporada que el pago único.
  `costTotal = cost × econCoef`; `weekly = costTotal/durationWeeks` con la
  última cuota ajustada al céntimo. Asiento en ledger cada semana.
- Si no hay fondos una semana: la investigación **se pausa** (`pausedByFunds`)
  sin cobrar ni avanzar; reanuda sola cuando hay dinero. No se cancela sola —
  cancelar es decisión del usuario.
- `cancel` (doble clic armado en UI): pierde progreso y lo ya pagado; el nodo
  queda disponible de nuevo desde cero; asiento en `history`.
- Completar: el nodo entra en `knowledge` con `history` fechado (ev/semana),
  noticia en el panel, efectos vivos desde esa semana.
- Tiempo modulado por afinidad: `durationWeeks × (1 − affinityMod)` acotado
  (p. ej. ±25%), donde `affinityMod` sale del attr de afinidad del nodo
  (`pot`/`ease` del empleado). El dinero NUNCA reduce semanas.
- Maestrías: `durationWeeks` de 60-120 en adelante (varias temporadas),
  requisitos de experto en la rama y exclusividad de maestría.

### E3. Motor de efectos tipados con trazabilidad

`STAFF.effectsOf(S.staff2)` sustituye internamente a `fxOf` manteniendo la
firma externa (`fxKey → fuerza 0..1`) para no reescribir todos los consumidores
de golpe:

- Cada nodo aporta contribuciones `{key, magnitude, scaling, capGroup}`.
- `scaling`: `legacyAttr` (attr.v/100 — SOLO nodos compat de migración, para
  preservación bit a bit), `quality` (0.45+0.4·attr+0.15·experiencia, acotado)
  o `flat`.
- Cap por grupo: mismo key no se apila — máximo, salvo que el consumidor ya
  combine complementario (se mantiene el criterio del consumidor actual).
- Trazabilidad: superficie de diagnóstico `STAFF.effectsTrace(S.staff2)` →
  por fx key, lista de (empleado, nodo, contribución). La UI la usa en la
  pestaña Sinergias/talento; los harness la verifican.

### E4. Migración de saves legados (la pieza más delicada)

**Invariante de aceptación: la migración es effect-neutral.** Para cualquier
save legado, `fxOf` antes de migrar == `effectsOf` después de migrar (mismas
claves, mismas magnitudes ±redondeo), y `level()` no cambia de signo en sus
consumidores durante la transición. Harness: cirugía de save legado + save/load
real, comparando mapas completos.

**Dónde se engancha**: `STAFF.migrateOrInit` se extiende (o nuevo
`STAFF.migrateTreeLegacy(S)`) invocado en los mismos dos puntos de hoy
(`load()` y arranque con continuity). VERSION se queda en 3: la migración es
normalización al cargar, precedente del repo. `S.staffTree.migratedAtEv` hace
la migración idempotente.

**Traducción por empleado, en orden determinista:**

1. **Ancla de especialidad**: `legacyMap[role.spec]` → nodo compat (capa 1 del
   catálogo, ver abajo) con cierre de requisitos si los tuviera. Esto preserva
   EXACTAMENTE el efecto que el empleado producía, con `scaling: legacyAttr`
   sobre la misma característica → misma magnitud. Specs cuyo fx era huérfano:
   NO se convierten en nodo (no hay efecto que preservar); se anotan en
   `legacy.untranslated` con motivo («sin consumidor en el sistema anterior»).
2. **Escalera de nivel** (aproximación documentada, nunca inventada a
   espuertas): el nivel viejo era agregado de aptitud+experiencia, no
   conocimiento. Traducción conservadora a fundamentos/intermedios:
   nivel 1-2 nada; 3-4 +1 fundamentos de la rama del ancla; 5-6 +1 fundamentos
   de una segunda rama; 7-8 +1 intermedio en la rama del ancla; 9-10 +1
   intermedio adicional. Nunca avanzado/experto/maestría por nivel. Elección
   determinista por orden de rama declarado en `legacyMap`. Cada entrada lleva
   `history` tipo `migrado-nivel` con la explicación honesta.
3. **Cursos completados**: su efecto real (acelerar aptitudes) ya está
   consolidado en `attrs.v` — no traducen a nodos porque nunca fueron
   conocimiento con efecto. Se listan en `legacy.coursesDone` y en una entrada
   de historial («formación legada consolidada en aptitudes»). Documentado,
   no inventado.
4. **Curso activo al migrar**: se cancela compensando `coste × left/total`
   re-estimado con `econCoef` vigente (el importe exacto pagado no se guardaba;
   aproximación documentada en la entrada de historial y en el informe de
   migración). Lo ya crecido en aptitudes se queda — fue ganado semana a
   semana. Esta vía permite BORRAR el sistema de cursos entero sin artefactos
   paralelos.
5. **Historial**: se siembra con `fichaje-legado` (fecha desconocida, así se
   dice) + `migracion` (con listas de traducido/no traducido/compensado).
   Nunca se inventan fechas de aprendizajes pasados.
6. **Rasgos innatos**: los empleados legados no tienen `traits`; la UI muestra
   sus afinidades reales (pot/ease por attr) — que es información verdadera ya
   existente. Los rasgos con nombre solo nacen en generaciones nuevas (fase de
   contenido); migrar no inventa rasgos.
7. **Salario/contrato**: congelados tal cual. `salaryOf` viejo deja de
   recalcularse por nivel (ese revalúo automático desaparece con el nivel).

**Capa 1 del catálogo — nodos compat**: para cada rol activo/open y cada spec
con consumidor existe un nodo `legacy.<role>.<spec>` con el mismo fx key,
mismo attr de scaling y magnitud 1.0. Son el puente que hace la migración
effect-neutral y jugable desde el primer día. Cuando la fase de contenido de
un rol entrega su árbol real, cada nodo compat se mapea a un nodo real en
`nodeMigrations` (típicamente el fundamentos/especialización equivalente) y
los saves se reescriben al cargar con entrada de historial. Los nodos compat
no se ofrecen para investigar: solo existen como legado migrado.

### E5. Contratos de transición de los consumidores de nivel

| Consumidor actual | Transición |
|---|---|
| `level('preparador')` ritmo entrenamiento | F-preparador: recablear a fx de nodos de metodología de cargas; hasta entonces, rating derivado documentado `treeRating(role)` = f(profundidad media ponderada de knowledge, attrs top) con el mismo rango 0-5 para no romper calibración |
| `level('medico')` prob. lesión | recablear a `menos_lesiones` real en la fase médica — arregla de paso el huérfano histórico |
| `assistantLevel` del asesor | `analystLevel()` pasa a derivarse de profundidad en ramas de inteligencia táctica/análisis; la cobertura por área pasa de `specialtyId` a conocimientos concretos. Contrato T2 intacto: mismas áreas, mismas puertas |
| `salaryOf` por nivel | nueva valoración: base por rol + suma ponderada por tiers de conocimiento + experiencia; los contratos en curso no se tocan |
| Estrellas UI | visualización derivada del árbol (p. ej. ★ por cada maestría/experto + medio por profundidad total), fórmula documentada en la propia UI con tooltip — nunca alimenta mecánica |

### E6. Offseason / packboot

`carry.staff2` se clona íntegro: `knowledge`, `research` (la investigación
cruza el verano en curso — el tiempo del calendario nuevo la sigue consumiendo;
verificar en harness), `history` y `legacy` cruzan solos. `ageSeason` no toca
conocimientos. Renóvalos: `salaryOf` nuevo solo aplica a renovaciones futuras.
Jubilación con investigación activa: la investigación muere con el empleado
(documentado en historial y noticia). `staffSeasonEnd()` de league.js (hoy solo
lo usa el harness) se alinea con la misma lógica.

---

## F. Plan de implementación por fases

Criterio general: cada fase termina jugable y verificada (vertical slice), con
harness propio + `npm test` + `npm run build` + `git diff --check`. Nada se
marca completado sin prueba. Las fases de contenido de árboles incluyen sus
consumidores — nunca un árbol sin cablear.

- **F0 — Auditoría y plan (ESTA SESIÓN, completada)**: este documento +
  `.devin/next_prompt.txt`.
- **F1 — Motor común + migración effect-neutral + slice jugable mínimo**:
  `stafftree.js` con validador; capa 1 de nodos compat para todos los roles
  activos/open con consumidor; motor de investigación completo (start/cancel/
  pausa por fondos/completar/cuotas ledger); `emp.knowledge/research/history/
  legacy`; migración en load+arranque con invariante effect-neutral medido;
  `effectsOf`+`effectsTrace`; integración UI MÍNIMA en la ficha actual
  (iniciar/cancelar investigación sobre el árbol compat del rol — aunque el
  árbol compat no se ofrezca para investigar, F1 sí ofrece los primeros nodos
  fundamentos reales de 2-3 roles piloto: secretario, fisioterapeuta, ojeador);
  noticias al completar; harness `smoke-staff-tree.mjs` (patrón de
  `smoke-cursos.mjs`: catálogo válido, una sola activa, cancelación con pérdida,
  cuotas ledger, persistencia save/load real, migración de save legado por
  cirugía, efectos idénticos antes/después). Cursos: dejan de poder inscribirse
  desde esta fase (la UI los retira); el sistema muere con la migración.
- **F2 — Rejilla EMPLEADOS estilo referencia**: pantalla completa (entra en
  `SCREEN_VIEWS`), tres columnas, rótulos en banda, avatar solapado, tarjeta
  ocupada con aprendizajes/investigación/acciones reales, vacante atenuada con
  contratación, barra inferior VOLVER/EMPLEADOS/CONTRATAR, tema por variables.
  Harness visual con capturas en `artifacts/visual/` comparadas contra la
  referencia. Retira el modal-listado viejo (conservar accesos desde desk).
- **F3 — Árboles reales de los roles con consumidores ya cableados**:
  secretario, ojeador (+especializados), fisioterapeuta+rehabilitador,
  porteros, juveniles+coord+cantera, segundo entrenador (recableando
  `analystCoverage`/`analystLevel` a conocimientos — contrato T2 intacto),
  preparador y médico (recableando los puentes de nivel — cierra la deuda de
  huérfanos de C-ANX/medico). `nodeMigrations` para reescribir nodos compat de
  saves ya migrados. Diferenciación real de porteros/juveniles o fusión
  documentada — prohibido renombrado.
- **F4 — Modal de empleado por pestañas + comparador**: la cuenta real es
  la del doc 10 — SIETE pestañas (Resumen, Árboles, Investigación activa,
  Rasgos y talento, Sinergias, Historial, Contrato), no seis — reconciliado
  y documentado en la entrada F4.1; esta fila quedó corregida entonces.
  Cabecera KPI; resumen por rama; árboles con visor de diagrama (zoom/scroll
  interno, estados de nodo, filtros, advertencias previas a invertir);
  investigación siempre visible con cancelar armado; talento sin puntuación
  universal; sinergias (estado honesto aunque esté vacío); historial
  cronológico real. Comparador titular↔candidato/empleado del mismo puesto.
  Patrón modal-analyst/modal-training (accesibilidad incluida). Troceado
  vertical vigente: F4.1 esqueleto+cabecera+Resumen/Investigación
  (commiteada), F4.2 visor de Árboles, F4.3 Rasgos+Sinergias+Historial+
  Contrato, F4.4 comparador.
- **F5 — Puestos nuevos con mecánica ya existente**: los cinco entrenadores
  técnicos (consumidor: categorías PA/EN/FE/AG/TI con cap compartido y
  decisiones diferenciadas por puesto), psicólogo (moral real acotada),
  asistente (motor de consejos sobre hechos existentes, sin duplicar al
  secretario ni al segundo, sin inventar datos).
- **F6 — Mecánicas nuevas honestas + sus árboles**: estado de terreno de juego
  (`S.pitch`) → cuidador del césped; vestuario/cohesión si se aborda → nodos
  pendientes de psicólogo/asistente; recaídas/readaptación si se aborda →
  ramas médicas pendientes. Cada mecánica con su medición Monte Carlo propia
  antes de colgar nodos de ella.
- **F7 — Sinergias, descubrimientos y equilibrio fino**: sinergias internas y
  entre empleados con caps; aprendizajes ocultos descubribles; maestrías
  multi-temporada ajustadas; medición agregada de balance (patrón
  TACTICA-OBSERVABILIDAD); limpieza final (`staffLevels`, catálogo inerte,
  `spec2`, restos de cursos) y reescritura definitiva de los harness viejos.

Orden razonado: motor antes que UI grande (F1→F2) porque la rejilla necesita
datos verdaderos que mostrar; contenido cableado antes que el modal (F3→F4)
porque el visor de árboles necesita árboles reales; puestos nuevos antes que
mecánicas nuevas porque reutilizan lo que ya rinde. El orden puede ajustarse
si una fase crece demasiado — partiendo por rama vertical, nunca en horizontal.

---

## G. Riesgos de equilibrio y pruebas necesarias

1. **Migración no neutral** (el mayor): mitigada por el invariante medido de
   F1 con save/load real y cirugía de legados (empleados con spec/level/cursos
   activos/completados extremos: nivel 10 con curso elite activo, nivel 1 sin
   nada, empleado sin spec traducible, médico con todos los huérfanos).
2. **Apilamiento de efectos** entre plazas duplicadas (dos fisios, fisio+
   rehabilitador): caps por grupo verificados con contratos duplicados en
   harness; el tope combinado actual de recuperación (0.5) se preserva.
3. **Economía**: cuotas semanales escaladas por `econCoef`; riesgo de
   investigaciones eternas en clubes pobres — la pausa por fondos es visible y
   noticiada, nunca silenciosa. Pruebas de horizonte: maestría en condiciones
   normales ≥ 2 temporadas medido en simulación de calendario.
4. **Inflación salarial** al revaluar por conocimiento: renovaciones de
   empleados muy formados deben doler; medir contra `weeklyWages` en harness.
5. **Regresión del asesor táctico**: el recableado de cobertura/nivel debe
   pasar `smoke-tacpro.mjs`, `smoke-tactica-real.mjs` (control neutro bit a
   bit INTACTO — regla dura de la línea táctica), `smoke-tactica-general.mjs`
   y `smoke-alineacion-ds.mjs` en cada fase que lo toque.
6. **Tamaño del save**: `history` acotada por empleado (rotación con resumen,
   p. ej. 200 entradas) sin perder la cronología significativa.
7. **Determinismo**: la investigación no introduce azar nuevo en la simulación
   de partidos; la generación de empleados ya era no determinista y se mantiene
   acotada a mercado/arranque.
8. **Zombis vite en 5187-5194**: verificar siempre que el servidor sirve el
   archivo modificado antes de dar por buena una pasada visual (puerto de
   referencia 5194).
9. **i18n**: cero literales nuevos sin clave; `smoke-i18n-staff.mjs` extendido
   al árbol/modal/rejilla.
10. **Accesibilidad del modal grande**: foco atrapado, Escape, `role="dialog"`
    — copiar el patrón verificado de tacpro, no improvisarlo.

---

## H. Relevo — qué toca a continuación

1. Ejecutar **F1** tal como se desglosa en `.devin/next_prompt.txt` (generado
   en esta misma sesión).
2. Antes de escribir código, releer: este documento, `docs/sistema empleados/`
   01/03/04/11, y los harness `smoke-cursos.mjs` + `smoke-staff.mjs` como
   patrón de verificación.
3. No tocar los archivos con cambios ajenos sin commit listados en la
   advertencia de cabecera; los commits de esta línea solo incluyen archivos
   propios verificados.
4. Al cerrar cada tanda: actualizar este documento (qué quedó commiteado y
   verificado, qué quedó a medias, qué sigue) y reescribir `.devin/next_prompt.txt`.
