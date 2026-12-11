# Diseño: ENTRE-TEMPORADAS y mundo vivo (propuesta 2026-12-10, pendiente de decisión del usuario)

Documento de diseño pedido por el plan de trabajo (candidato «mundo vivo /
entre-temporadas» del relevo). NO hay nada implementado: es la propuesta que
el usuario debe validar o corregir antes de escribir una línea. Todo lo que se
afirma del código y los datos está verificado en la fecha de arriba; las
referencias son a los ficheros vivos.

## 1. Por qué ahora

El juego es hoy **mono-temporada por construcción**: se elige liga y equipo,
se juega la temporada completa (liga + copa + Europa, ya verificado con
harnesses) y al terminar no hay nada: una pantalla estática con el puesto
final y un botón «Nueva temporada» que **borra la partida** (`data-action=
"reset"` en la vista `partido()` de app.js). La fantasía PCF es carrera
continua — fichar, criar cantera, envejecer con tu plantilla — y el proyecto
ya tiene en los datos la mitad de lo necesario sin descargar nada nuevo.
Además la grabación real de partida (ROADMAP, pendiente) y esta feature
comparten la misma pieza de estado persistente: conviene decidir esto antes.

## 2. Lo que hay hoy (verificado en el código)

- **El motor es mono-temporada por captura de módulo**: `league.js` evalúa
  una sola vez `TEAM` (índice de equipos), `SCHEDULE` (calendario round-robin)
  y `EVENTS` (liga + copas) como `const` de módulo a partir de `PCF.DATA`
  (league.js:14-17). No existe transición: `L.over` es un callejón sin salida.
- **El patrón nativo de re-arranque ya existe**: packboot.prepare() deriva un
  payload, lo guarda en `localStorage['pcf7-boot']` y hace `location.reload()`
  — al re-evaluarse, league.js nace con calendario y equipos nuevos **sin
  tocar una línea de su interior**. Cualquier diseño de transición debería
  montarse en este patrón y no en una refactorización del motor.
- **Mundo vivo intra-temporada ya existe**: entrenamiento semanal con
  multiplicador por edad (1.6 a los ≤18 → 0.25 a los 30+, league.js:517),
  techo de crecimiento por `potential` SOLO para juveniles subidos (l.527 —
  los seniors no llevan potencial al runtime, ver abajo), lesiones con tipo,
  forma y moral, mercado de 12 fichajes fijo en el arranque.
- **La cantera real ya está en los packs pensando en esto**: `youth` trae
  debutantes reales pre-debut con `debut_year` (T+1..T+3) y `potential` —
  datos hoy inertes porque nunca hay T+1 (y el filial está DORMIDO por
  decisión del usuario: no reactivarlo; la mecánica de debut entre temporadas
  no es el filial, no colisiona).
- **Fin de temporada raquítico** (app.js vista partido con L.over): puesto y
  puntos, copas ganadas/perdidas en una línea, y el reset. No hay campeón de
  liga, ni Pichichi/Zamora de la temporada (la maquinaria existe y se muestra
  en clasificación: `L.pichichi()/L.zamora()`), ni palmarés de la carrera,
  ni ceremonia ninguna.

## 3. Inventario de datos disponibles (verificado)

- **Potencial real FIFA por jugador**: `pcf.potencial_max` en TODOS los
  jugadores del pack (no solo cantera). Ej. Madrid 00/01: Raúl media 82 →
  potmax 85, Salgado 78 → 80. HOY NO cruza al runtime: packboot.derive() no
  lo mapea al payload. Puente pequeño.
- **Fase de carrera**: `pcf.career_phase` ∈ CRECIMIENTO/PRIME/DECLIVE (en La
  Liga 00/01: 139/238/35). Derivada de la curva real FIFA del jugador — es la
  pendiente de evolución ya calculada offline.
- **Edad real en la temporada** (`age_in_season`) y fecha de nacimiento.
- **Retiradas reales**: SQLite `trayectoria(player_qid, club, y0, y1, …)` —
  el último y1 es la temporada de retirada histórica. Cobertura medida en
  una plantilla de la época: 24/24. HOY no viaja en los packs: haría falta
  una exportación pequeña (un año por jugador, p. ej. en `f.ret`) filtrada
  con el mismo criterio anti-spoilers de siempre — para la temporada T solo
  importa si la retirada llega en T+1..T+n conforme avanza la carrera.
- **Continuidad de packs**: La Liga tiene packs sin huecos 2000/01→2026/27
  (27 temporadas); 1358 packs en total. Relevante solo para la opción A.
- **Segunda división**: `segundaTeams` son solo metadatos (sin plantillas).
  Ascensos/descensos con plantillas reales NO son posibles con lo servido.
- **Plantillas rivales en runtime**: solo el índice ligero `leaguePlayers`
  (short/pos/med) para Pichichi/Zamora — suficiente para envejecerlas en
  abstracto, no para fichar de ellas con detalle.

## 4. Las tres opciones

### A. Encadenado histórico (la realidad manda)

Al cerrar la temporada se descarga el pack T+1 real y se re-arranca: las
plantillas son las reales de ese año, los fichajes de la realidad suceden,
los ascendidos/descendidos son los verdaderos.

- A favor: cero invención, máximo aprovechamiento del activo diferencial del
  proyecto (los datos), mundo denso sin esfuerzo generativo.
- En contra, y es grave: **el mundo ignora al jugador**. Ganes la liga o
  desciendas, la liga T+1 es la real. Tu plantilla es pisada por la real:
  tus fichajes desaparecen o se duplican (¿Figo está en tu equipo porque lo
  fichaste tú en 2001 o porque el pack dice que seguía?). La posición que
  lograste no tiene efecto alguno. Es la base de datos histórica jugable,
  no un manager de carrera.
- Veredicto del análisis: como modo principal rompe la fantasía PCF. Como
  mucho sería un «modo rewind» separado algún día. **Descartada como base.**

### B. Divergencia pura (what-if generativo)

El mundo evoluciona desde el arranque: todos envejecen +1 cada verano, los
atributos siguen la curva real (potencial_max/career_phase), las retiradas
llegan en su año histórico cuando se conoce y por modelo de edad cuando no,
la cantera debuta en su año real, el mercado se regenera con los jugadores
evolucionados, ascensos/descensos por resultados.

- A favor: la fantasía clásica completa; coherencia total con lo que hace el
  jugador; no depende de huecos de datos para nada crítico.
- En contra: hay que inventar lo que la realidad no necesitó (plantillas de
  los ascendidos de Segunda, regeneración del mercado, cantera de rivales),
  y pasadas unas temporadas el mundo se aleja de cualquier ancla real.
- Riesgo técnico principal: el volumen de estado evolucionado (toda la liga)
  hay que persistirlo y migrarlo — pero el índice ligero ya demuestra que el
  tamaño es manejable.

### C. Divergencia anclada en la realidad (recomendada)

Es B con una disciplina: **los futbolistas son reales y su evolución es la
real, pero el mundo del juego diverge según tus resultados**. Los jugadores
no se inventan casi nunca: envejecen por su curva FIFA real, se retiran en
su año histórico, y los relevos generacionales son los debutantes reales de
la cantera de cada club (el dato `youth` ya existe con ese fin). Lo que
diverge es lo que el jugador toca: resultados, clasificaciones, campeones,
fichajes, tus decisiones.

- A favor: la fantasía PCF completa sobre fútbol real — el espíritu del
  proyecto (no un clon de PCF, fidelidad de espíritu) y su activo único. El
  contenido generativo se reduce al mínimo honesto (ascensos: ver abajo).
- En contra: mismo coste de estado persistente que B; hay decisiones de
  diseño finas (mercado, ascensos) que tomar con cuidado.

**Recomendación: C**, con una precisión importante: nada de esto borra la
opción de «una temporada y fin» — el reseteo seguirá existiendo para quien
quiera jugar sueltas.

## 5. Piezas de diseño que hay que decidir (con propuesta)

1. **Evolución de atributos**: med → techo potencial_max siguiendo
   career_phase. Propuesta: crecimiento anual determinista por jugador
   (semilla qid) dentro de una banda, sin azar salvaje — las curvas FIFA ya
   son la realidad medida; el motor no debe ser más volátil que los datos.
   Los veteranos en DECLIVE pierden 1-3 puntos/año según la pendiente real.
2. **Retiradas**: año histórico cuando existe (export nuevo `f.ret`),
   modelo de edad+posición cuando no (porteros más tarde, como la curva GK
   ya medida). Ceremonia: noticia de despedida en el diario, el jugador sale
   de la plantilla en la transición. Sin sustitutos automáticos: el mercado
   y la cantera son la respuesta del jugador.
3. **Debuts de cantera**: cada verano, los juveniles reales del club con
   debut_year == T+1 pasan a estar disponibles (noticia «el filial anuncia»).
   No es reactivar el filial: es la incorporación anual, no una pantalla.
   Los de rivales entran en el índice ligero de la liga.
4. **Mercado**: regenerar cada verano con el criterio actual (top por
   posición, tope 12) sobre la liga evolucionada. Diseño fino pendiente: si
   un jugador fichado por el usuario sigue en su plantilla, no puede salir
   también en el mercado (invariante de unicidad — el jugador existe una
   sola vez en el mundo).
5. **Ascensos/descensos**: la pieza más fea en datos. Propuesta honesta de
   alcance: en la primera versión NO hay descenso del usuario — los tres
   peores de la liga son reemplazados por los tres mejores de la bolsa real
   de Segunda (metadatos existentes), con plantillas generadas del nivel de
   su fuerza (es lo único inventado, explícito y acotado). El descenso del
   usuario como consecuencia real es una fase posterior que exige decidir
   qué es jugar en Segunda (¿otro pack? ¿misma liga abstracta?).
6. **Copas y Europa**: el arranque nuevo repesca bolsas por fuerza como ya
   hace deriveUefa/deriveSegunda — la composición diverge sola porque la
   fuerza evoluciona. Sin trabajo extra de diseño en v1.
7. **Economía**: presupuesto nuevo de directiva según posición/palmarés de
   la temporada cerrada (el mecanismo de la noticia de inicio ya existe).
   Contratos: wage anual re-negociado en abstracto (revalorización por
   crecimiento de media), sin pantalla nueva en v1.
8. **Estado de carrera**: objeto separado del save de temporada —
   dinero/palmarés/estadísticas históricas/reputación — que viaja entre
   arranques. Es LA misma pieza que necesita la grabación real pendiente
   del ROADMAP: hacerlas juntas o al menos con el mismo diseño.

## 6. Camino por slices jugables (vertical slice mandatorio)

- **Slice 0 — Cierre de temporada** (independiente de la decisión grande,
  necesario en todas las opciones): pantalla de fin de temporada rica —
  campeón de liga, tu trayectoria, Pichichi y Zamora reales de la simulación
  (la maquinaria existe), campeones de copa/Europa, resumen del año —
  sustituyendo el callejón actual. Verificable en harness simulando la
  temporada completa por evaluate (rápido) y contrastando con standings().
  Es pequeño, jugable y no toca nada de la paralela.
- **Slice 1 — Transición mínima jugable**: al pulsar «Nueva temporada» en la
  pantalla del slice 0, en vez de borrar: envejecer plantilla e índice de
  liga +1 año (atributos por career_phase, retiradas históricas de tu
  plantilla), re-derivar payload y re-arrancar MISMA liga (sin ascensos aún,
  composición de equipos idéntica). El mercado se regenera. Se juega la
  segunda temporada completa. YA ES JUGABLE y es la prueba de fuego del
  patrón de re-arranque.
- **Slice 2 — Cantera anual** — HECHO (2026-12-11 noche, verificado
  end-to-end con `tools/visual/smoke-entretemporada-cantera.mjs` 24/24):
  debuts reales en T+n con noticias. Lo construido, medido antes de
  escribir (inventario honesto):
  · **Rivales**: en `evolvePack` los juveniles con `debut_year` alcanzado
    pasan de `youth` a la plantilla profesional de su club histórico —
    media de debutante determinista por qid (misma curva base que la
    promoción del usuario: potencial×0.75 con merma, banda 50-70), dorsal
    alto libre, techo = su potencial real y fase CRECIMIENTO. Consecuencias
    jugables: engrosan las plantillas rivales, entran en el índice ligero
    de la liga (Pichichi/crónicas), en la bolsa de ojeo joven del mercado
    y envejecen como profesionales desde entonces. En la transición
    2000/01→2001/02 son 14 en toda la liga (Saviola y Thiago Motta en el
    Barsalona, med 63/61; Iniesta correctamente NO debuta hasta 2002).
  · **Club del usuario**: el debutante NO se autopromueve — el míster
    decide cuándo sube (libertad what-if, y la cantera de T1 queda
    intacta: no hay puerta de debut_year porque rompería la promoción
    temprana verificada por smoke-filial/staff-f3/staff-f33, decisión
    tomada y documentada aquí). Lo que sí hay: noticia individual en el
    diario del arranque de T+1 por cada debutante propio que sigue en el
    filial (categoría Cantera), solo en su año exacto (no se reanuncia).
  · **Perlas grandes de rivales** (potencial ≥ 85, tope 3): noticia de
    liga individual — «El filial del {club} anuncia a {name}…». Y una
    agregada con la cifra del salto generacional, simétrica a la de
    retiradas. i18n: 3 plantillas × 7 idiomas.
  · **youthPlus cruzan la transición** (límite honesto 1 del slice 1,
    saldado): los juveniles ajenos fichados para el filial viajan en el
    payload envejecidos +1 y siembran S.youthPlus en la temporada nueva;
    sus qids entran en la unicidad de evolvePack — no debutan en su club
    de origen ni se duplican (antes sí lo harían: el hueco se volvía
    visible precisamente con este slice).
  · Verificado: cantera propia +1 exacto (5/5), youthPlus +1, noticias
    propias/perlas/agregada, índice con Saviola y sin Iniesta, ventana
    FILIAL en T+1, promoción de Raúl Bravo por interfaz real, partido con
    él en el once, persistencia tras recarga. Regresión en verde:
    entretemporada 13/13, filial, grabación 38/38, retro, npm test 18/18,
    build, huérfanas i18n 0.
- **Slice 3 — primera mitad: composición multi-temporada** — HECHO
  (2026-12-11 noche III, verificado end-to-end con
  `tools/visual/smoke-entretemporada-multiple.mjs` 23/23). El latente del
  §8 queda saldado: el mundo divergente se COMPONE año a año desde la
  semilla de la carrera y el registro jamás se consulta por la temporada
  en curso. Lo construido:
  · **Anclaje `originSeason`**: el payload recuerda la temporada semilla
    de la carrera (la del arranque en prepare; viaja intacta en cada
    transición). Las carreras legadas sin la clave caen al fallback
    `season` — límite honesto documentado: reanclan como el
    comportamiento antiguo porque su origen es irrecuperable.
  · **Refactor de evolvePack** en paso anual puro (`evolveStep`) + bucle
    de composición: el paso envejece/retira/debuta un año sobre todos
    los clubes con la unicidad aplicada; el bucle lo itera n veces
    (n = años entre la semilla y la temporada nueva); la conciliación de
    la plantilla del usuario se aplica UNA vez al final. Exacto porque
    retiradas/debuts/unicidad son monótonos. Las noticias son solo las
    del último verano (retiradas y debuts del último paso). En la
    primera transición n=1 siempre — lo verificado en slices 1-2 no
    cambia (regresión 13/13 y 24/24 en verde sobre el refactor).
  · **La carrera no muere en el horizonte de datos**: sin pack real de
    la temporada siguiente la transición ya no falla, porque la semilla
    siempre existe. Detectado y reparado en la misma tanda: la bolsa
    europea vacía pisaba el data.js inventado solo si era no-vacía — los
    equipos inventados resucitaban post-horizonte; ahora una bolsa vacía
    es un DATO y Europa se apaga sola con su noticia honesta (guarda en
    userEuroComp — sin ella drawOpponent rompía con pick([]).id).
  · Verificado: dos transiciones completas Madrid 2000/01 → 2002/03 —
    composición idéntica a la semilla (20 qids, control negativo contra
    la real 2002/03 que SÍ existe en el registro), edades y medias del
    mundo compuesto exactas en el mercado (24 jugadores cruzados por qid
    contra la expectativa computada en node con la misma evolution.js,
    100%), supervivientes del usuario +2 exacto (23), Iniesta profesional
    en el índice del Barsalona con noticia de perla en su verano exacto,
    Portillo en la cantera con 20 años y noticia propia, Saviola
    (debut 2001) NO reanunciado. Y el borde del registro: La Liga
    2026/27 → 2027/2028 arranca y es jugable sin pack real de esa
    temporada, Europa degradada honestamente.
  · Medida del inventario que lo motivó (queda para la historia): en la
    segunda transición antigua desaparecían 102 de los 412 jugadores de
    la semilla (traspasos/retiradas reales de 2001), aparecían 114 de la
    nada (fichajes reales de ese verano), colaban Betis/Sevilla/Tenerife
    y expulsaban Racing/Numancia/Oviedo, y las medias reales pisaban la
    evolución divergente (Desio 74→68 en vez del declive compuesto).
- **Slice 3 — segunda mitad: ascensos abstractos y descenso del usuario
  INNEGOCIABLE** — HECHO (2026-12-11 noche IV, verificado end-to-end con
  `tools/visual/smoke-entretemporada-ascensos.mjs` 40/40 y la actualización
  de `smoke-entretemporada-multiple.mjs` 25/25). La composición de la liga
  deja de ser eternamente la semilla: la tabla final decide. Lo construido,
  con el diseño completo en el bloque de abajo:
  · **Rotación determinista** en evolution.js (`initComposition`,
    `rotateComposition`): los 3 últimos de la tabla real jugada bajan —
    INCLUIDO el usuario, innegociable — y los 3 primeros de la cola real
    de Segunda suben. Los descendidos entran al final de la cola: nadie
    reasciende al verano siguiente. Con el usuario en Segunda, la tabla
    ES la Segunda real y los descendidos de Primera son abstracción
    honesta documentada (los 3 más débiles por fuerza — no se simula la
    división que el usuario no juega).
  · **Memoria `comp` en el payload** (primera/segunda/div/syn): la verdad
    divergente no se recomputa — viaja entre arranques como originSeason.
    Inicialización perezosa: las carreras legadas arrancan con la
    composición que ya tenían.
  · **Plantillas sintéticas honestas** (`genSyntheticSquad`): 21 jugadores
    sin qid ni hechos, medias en banda alrededor de la fuerza del club
    (verificado: techo 54-55 para fuerza 54), nombres recombinados
    deterministas del pool real de la semilla («Txema Arnau», «Gonzalo
    McManaman» — textura de la liga sin inventar grafías), unicidad de
    nombres contra todo el mundo. Persisten en `comp.syn`, envejecen un
    paso por transición y se rellenan abstractamente bajo mínimos.
    Inyectadas en el pack evolucionado antes de derive: mercado, índice
    ligero y Pichichi las tratan con la maquinaria de siempre.
  · **Inyección xray en derive**: la composición divergente entra en la
    maquinaria de equipos/mercado/índice/economía sin reescribirla — el
    registro solo rotula. La bolsa de copa rota con el mundo (en la élite
    es la cola viva de Segunda; en Segunda se invierte a los de Primera).
  · **Segunda jugable**: el descendido juega la temporada siguiente en la
    Segunda de 16 clubes reales de la bolsa semilla — sin Europa (guarda
    por división en userEuroComp, con su noticia honesta), nombre real
    del metadato («Segunda División»), calendario de 30 jornadas. El
    ascenso devuelve a Primera por la misma rotación.
  · **Liga cerrada honesta** fuera de las 5 grandes (1223 packs sin
    `segunda` medidos): sin bolsa real no hay rotación — composición
    eterna, como antes del slice.
  · **Noticias del verano** en el diario: descensos y ascensos de la
    liga, el descenso propio en primera persona, la permanencia en
    Segunda y el ascenso de vuelta. i18n: 5 plantillas × 7 idiomas.
  · Verificado: ascensos exactos con tabla forzada (Sevilla/Tenerife/
    Betis entran aliaseados, los 3 farolillos salen), memoria disjunta
    y de tamaño exacto, bolsa de copa rotada, mercado sin jugadores de
    descendidos, noticias en el diario, descenso del usuario real y
    jugable, ascenso de vuelta campeón, doble rotación coherente. El
    harness multiple actualizado al invariante correcto: la composición
    es exactamente la rotación de las tablas capturadas, computada en
    node con la misma evolution.js (ya no la semilla pura — documentado
    en su cabecera). Regresión entera en verde: entretemporada 13/13,
    cantera 24/24, filial, grabación, retro, npm test 18/18, build,
    huérfanas i18n 0.
  · Límites honestos nuevos: la rama «el usuario permanece en Segunda»
    tiene noticia propia pero no control directo en el harness (la lógica
    es la rama simple de rotateComposition, verificada en node); el
    potencial de los sintéticos fichados se degrada al cruzar por el
    runtime (no tienen curva original — techo modesto calculado); la
    economía no empeora en Segunda (sigue escalada por la fuerza del
    club — coherente con la abstracción estática existente, deuda del
    slice 4 si acaso).
  Inventario honesto medido antes de escribir (2026-12-11):
  · **No existen packs de Segunda en absoluto**: el registro tiene 1071
    ligas y TODAS son tier 1 (0 tier-2, ningún ESP-SD-*). La única fuente
    de clubes de Segunda es `pack.segunda`: 16 metadatos (id/name/short/
    strength/colors/pattern/league) SIN plantillas, y solo en los 5
    grandes países (DEU/ENG/ESP/FRA/ITA — 135 packs de 1358). Confirmado
    lo que decía §3: son solo metadatos.
  · **Gap de fuerza medido** (La Liga 2000/01): Primera 52-79, Segunda
    42-54. El mejor de Segunda (Sevilla 54) queda al nivel del peor de
    Primera (52) — el ascendido vive un gap honesto: llega al fondo.
  · La bolsa de copa se siembra con esos mismos metadatos (deriveSegunda)
    y la tabla final vive en `L.state.table`/`standings()` — hoy no se
    usa para nada en la transición (userEuroComp usa fuerza, no puesto).
  · **Decisión de alcance: la Segunda ES jugable** (no se corta). Lo
    evaluado: el motor no sabe en qué división juega — `D.teams` es
    simplemente la liga y el calendario se construye por tamaño — así
    que el coste marginal sobre los ascensos es la inversión de la bolsa
    de copa, la guarda anti-Europa y la rotación abstracta de la otra
    división. Las plantillas sintéticas se necesitaban en cualquier
    caso para los ascendidos: no hay pieza duplicada.

  **Diseño de la rotación (decidido antes de codificar)**:

  · *Memoria de composición* en el payload (`comp` — la verdad
    divergente, no recomputable porque depende de los resultados del
    jugador): `primera` (ids en Primera), `segunda` (ids en la cola de
    Segunda — los 3 primeros son los próximos en ascender), `div` (1|2,
    la división que juega el usuario esta temporada) y `syn` (plantillas
    sintéticas por club en forma de pack). Inicialización perezosa en la
    primera transición: primera = ids del registro semilla, segunda =
    ids de `pack.segunda` ordenados por fuerza descendente, div = 1 —
    las carreras legadas arrancan con la composición que ya tenían.
  · *Rotación al cerrar* (determinista dada la tabla final):
    - Usuario en Primera: los 3 últimos de la tabla bajan (INCLUIDO el
      usuario si queda ahí — innegociable); suben los 3 primeros de la
      cola. Los descendidos entran AL FINAL de la cola: un club que baja
      no reasciende al verano siguiente — la cola rota y el mundo no
      inventa clubes (todos salen de la bolsa real semilla).
    - Usuario en Segunda: la tabla ES la Segunda real jugada — suben
      los 3 primeros (incluido el usuario si queda ahí). ¿Quién baja de
      Primera? ABSTRACCIÓN HONESTA documentada: la Primera no se simula
      cuando el usuario no juega en ella — bajan los 3 más débiles por
      fuerza de su composición. Es la única pieza no jugada del modelo
      y se explicita aquí: sin partidos reales no hay tabla real.
    - Sin bajada a tercera: el fondo de Segunda no desciende a ningún
      sitio (no hay datos de tercer nivel — límite honesto).
    - Liga sin bolsa real (fuera de las 5 grandes: 1223 packs sin
      `segunda`): la liga es CERRADA — la composición queda eterna como
      en la primera mitad del slice. No hay Segunda a la que bajar, así
      que el descenso no muerde: degradación honesta, no simulada.
  · *Plantillas sintéticas — lo único inventado, explícito*: cuando un
    club entra en la liga del usuario por primera vez se genera su
    plantilla: 21 jugadores (3 POR/7 DEF/7 MED/4 DEL), medias en banda
    alrededor de la fuerza del club (la mayoría fuerza-9..+1, dos o tres
    cracks algo por encima), edades 18-34, potencial y fase coherentes,
    dorsales altos. NO llevan qid real ni hechos ni trayectoria — son
    honestamente sintéticos. Los nombres se recombinan deterministas del
    pool de nombres y apellidos REALES de la semilla (textura lingüística
    de la propia liga, sin inventar grafías), con unicidad contra todos
    los nombres reales. Persisten en `comp.syn`, envejecen un paso por
    transición (retiradas incluidas) y se rellenan abstractamente con
    juveniles cuando quedan bajo mínimos — la cantera abstracta de los
    clubes sin datos, invención acotada y documentada. Si el usuario les
    ficha, cruzan como cualquier jugador (sin qid: por nombre).
  · *El mundo real sigue componiéndose entero*: los clubes reales
    descendidos siguen evolucionando en el pack compuesto aunque no
    estén en la liga del usuario — si vuelven a subir, regresan con sus
    jugadores reales envejecidos. La composición decide solo quién está
    en la liga; la evolución no discrimina.
  · *Segunda jugable*: si el usuario desciende, la temporada siguiente
    `D.teams` es la composición de Segunda (16 clubes), la bolsa de copa
    se INVIERTE (los clubes de Primera pasan a ser los rivales ajenos de
    la copa — la abstracción espejo de la de siempre), no hay Europa
    (guarda por división en userEuroComp — una plaza europea no se gana
    por fuerza desde Segunda) y el nombre de la liga es el real del
    metadato (`Segunda División`, `Championship`…). El ascenso devuelve
    a Primera por la misma rotación.
  · El orden de clubes por posición de la temporada anterior
    (`positions`) NO se ve afectado: es presentación del arranque de la
    base de datos, no la composición de la carrera.
  OJO derivado de la composición: el pipeline de debutantes reales se
  agota tras el último debut_year de la semilla (T+3) — la regeneración
  de cantera a medio plazo es deuda viva de este slice.
- **Slice 4 — Estado de carrera + grabación real** — HECHO (2026-12-11
  mañana, verificado end-to-end con `tools/visual/smoke-carrera.mjs`
  30/30 y cero errores JS). La grabación real del ROADMAP quedó cerrada
  el 2026-12-11 (huella de progreso, reversión de verdad, beforeunload);
  lo que quedaba era el estado de carrera. OJO al parte de integración:
  el núcleo lo cerró la sesión diurna (3a33fce) y esta sesión lo extendió
  en la misma mañana trabajando sobre el mismo árbol compartido — la
  integración fue limpia porque la extensión es estrictamente aditiva
  sobre ese núcleo. Lo construido, con el diseño que se escribió antes
  de codificar:

  · *El objeto `career` y su ciclo de vida* (sesión diurna): la verdad
    vive en el payload de arranque (`payload.career`), salta a `S.career`
    al nacer la temporada (se graba y carga con el save sin trabajo
    extra) y se recompone UNA vez por cierre en la transición:
    `closeSeason(prev, snap)` suma la temporada que acaba de jugarse.
    Forma: `{seasons, palmares: [{season, comp, name}], history: [{season,
    div, league, pos, pts, pg, pe, pp, gf, gc}], money}`. La caja NO vive
    en career durante la temporada — la verdad viva es S.money;
    career.money es solo la semilla del arranque siguiente. Reputación
    fuera: nada la consumiría aún y el estado sin consumidor es mentira
    en reposo (decisión de inventario honesto, ambas sesiones igual).
  · *La tesorería arrastra EXACTA* (sesión diurna): `money` del cierre →
    `money` del arranque, con su entrada de ledger honesta «Saldo
    arrastrado de la temporada anterior». Sin inyección de directiva en
    la caja: el ahorro de la carrera importa de verdad.
  · *Nombres de competición CRUDOS en la memoria* (extensión — defecto
    cazado en el núcleo): palmares/history guardan el nombre del pack
    sin traducir y la vista lo pasa por `tData()` al pintar. El núcleo
    capturaba `compName()` ya traducido: el palmarés quedaba congelado
    en el idioma de la captura al cambiar de lengua. Misma disciplina
    que el marcador '@@' de las noticias: lo persistido es dato, la
    traducción es del momento de mostrar. El historial ganó además la
    liga cruda de cada temporada («2000/2001 · La Liga») en vez del
    marcador genérico «Segunda».
  · *Presupuesto escalado por la posición final* (extensión — la pieza
    del §5.7 que el núcleo no implementó): la directiva premia la
    temporada cerrada escalando el presupuesto base de fuerza (×1.5
    campeón, ×1.25 posiciones 2-4, ×1.1 de la 5ª a la 8ª, ×1.0 el resto
    — sin castigo: la tesorería arrastrada ya refleja la temporada). El
    presupuesto es permiso de gasto de una temporada, no caja: lo no
    gastado no arrastra (v1 documentado). Los salarios se revalúan solos
    al recomputarse por media/edad evolucionada en el arranque — la
    renegociación abstracta del §5.7 sale gratis.
  · *Identidad de carrera anti-contaminación* (extensión — la migración
    del §8, que era deuda desde el slice 1): la clave del save lleva
    temporada+país+tier+equipo, así que una carrera NUEVA con el mismo
    equipo y temporada colisionaba con el save huérfano de la carrera
    muerta — load() lo resucitaba con su dinero, sus resultados y su
    palmarés. Pieza: `careerId` mintado en prepare() para cada carrera
    nueva, migrado en inject() para los payloads legados (se acuña y se
    persiste en el propio payload), estampado en S al nacer la temporada
    y verificado en load() y hasSave(): id presente en ambos lados y
    distinto → save rechazado y no ofrecido en «Cargar liga». Tolerante
    cuando falta en cualquiera de los dos lados (legados pre-feature: se
    adoptan, no se puede saber mejor). No destructivo: el save huérfano
    no se borra, simplemente nunca carga.
  · *Visible en el cierre* (vertical slice): la pantalla de fin de
    temporada muestra «Tu palmarés con el club» y «Tu historial en el
    club» cuando hay pasado — la primera temporada no lo tiene y no se
    inventa. Las filas usan claves existentes; las 3 claves nuevas de
    sección/ledger estaban ya traducidas a los 7 idiomas en HEAD.
  · Verificado (30/30): arranque limpio sin career ni invención,
    careerId acuñada y estampada, presupuesto de T1 al base, cierre
    forzado a campeón de liga y copa, caja exacta cruzando, ledger
    honesto, presupuesto ×1.5 exacto, careerId intacta en la transición,
    historial con posición/puntos/liga reales, palmarés coherente con
    los títulos forzados, nombres crudos superando la captura EN ALEMÁN,
    save/load con progreso y memoria intactos, save con careerId ajena
    RECHAZADO (arranque limpio, memoria del payload, rechazo no
    destructivo, restauración abierta), cierre de la T+1 pintando
    palmarés e historial EN ALEMÁN sin fallback en las claves nuevas.
    Regresión entera en verde: entretemporada 13/13, cantera 24/24,
    multiple 25/25, ascensos 40/40, grabación 38/38, retro, filial,
    npm test 18/18, build, huérfanas i18n 0.
  · Fuera de este slice (deuda documentada): continuidad de empleados y
    de táctica entre temporadas, economía degradada en Segunda, la
    regeneración de cantera a medio plazo ya conocida y la reputación.


Cada slice es una tanda o dos, con harness propio en tools/visual/.

## 7. Decisiones del usuario (RESPONDIDAS 2026-12-10 noche)

1. **Dirección: OPCIÓN C confirmada** — futbolistas reales con evolución
   por curva real, el mundo diverge por los resultados del jugador.
2. **Descenso del usuario: INNEGOCIABLE desde el primer slice de
   ascensos** — si queda en zona de descenso, baja a Segunda. OJO: esto
   amplía el alcance del slice 3 — hay que decidir qué es jugar en
   Segunda (¿pack real de Segunda de esa temporada si existe en el
   registro? ¿liga abstracta generada?). Inventario de disponibilidad de
   packs de Segunda pendiente antes del slice 3 — los slices 0-2 no
   dependen de esta decisión.
3. **Evolución: determinista por curva real** — crecimiento anual
   predecible por jugador dentro de banda, sin azar salvaje de brote/bust.
4. Cuándo encajarlo respecto a la grabación real (comparten estado de
   carrera): recomendación, slice 0 y 1 no dependen de ella; el 4 sí.
   (Sin respuesta explícita — se asume la recomendación salvo corrección.)

ENTRE-TEMPORADAS COMPLETO (2026-12-11 mañana): los 5 slices (0-4) hechos
y verificados — la carrera continua es real: mundo vivo, cantera anual,
ascensos/descensos, Segunda jugable y memoria de carrera (dinero,
palmarés, historial e identidad) cruzando las temporadas. Deuda viva
conocida: la regeneración de cantera a medio plazo (el pipeline de
debutantes reales se agota tras el último debut_year de la semilla, T+3),
la continuidad de empleados y de táctica entre temporadas, la economía
degradada en Segunda y, acotada, la rama de permanencia en Segunda sin
control directo de harness.

## 8. Riesgos y límites conocidos

- **El save mono-temporada — SALDADO 2026-12-11 mañana** (slice 4,
  extensión): la clave lleva temporada+país+tier+equipo y colisionaba
  entre una carrera muerta y una nueva con mismo equipo y temporada. La
  `careerId` distingue el save de cada carrera: se acuña en prepare() (o
  en inject() para legados, persistiéndose en el payload), viaja intacta
  en las transiciones y se verifica en load()/hasSave() — id distinta,
  save rechazado, no destructivo. Registro histórico del riesgo: la
  transición invalida la clave que lleva la temporada en el nombre y los
  saves huérfanos se acumulaban sin control.
- **El índice ligero de rivales no tiene edad**: envejecer med de rivales
  exige añadir edad/potencial al índice ligero en el derive (crece un poco,
  documentado en su comentario) o re-descargar el pack en la transición
  (gratis: está en el servidor, y feedDB ya lo hace para la base de datos).
  Propuesta: re-descargar y evolucionar desde el pack, no inflar el payload.
- **Nombres/alias**: el aliasing de clubes es determinista, así que el mundo
  evolucionado sigue hablando igual; los jugadores generados para ascensos
  (slice 3) necesitarán nombres — pendiente, no bloquea los slices 0-2.
- **Colisiones**: todo esto es league.js/packboot/app.js en zonas que la
  paralela no toca para empleados (su F1 es staff); aun así, protocolo
  habitual de revisar git log antes de editar.
- **LATENTE MULTI-TEMPORADA — SALDADO 2026-12-11 noche III** (slice 3
  primera mitad, ver arriba en §6: composición año a año desde la semilla
  con ancla `originSeason`; la carrera ya no muere en el horizonte).
  Registro histórico del hallazgo: `continueSeason`
  busca el pack a evolucionar en el registro por `booted.season` — la
  temporada que se está cerrando. En la PRIMERA transición es el pack
  original y todo es correcto (lo verificado en slices 1-2). Pero en la
  SEGUNDA transición (T+1→T+2) busca el pack real de la temporada T+1:
  · si EXISTE en el registro (La Liga los tiene todos), el mundo se
    REANCLA a la realidad: la composición de la liga pasa a ser la real
    de T+1 (ascensos/descensos históricos se cuelan por la puerta de
    atrás — comportamiento de la opción A, descartada), las plantillas
    rivales vuelven a ser las reales en vez de continuar la evolución
    divergente y tus resultados no influyen en nada de eso.
  · si NO EXISTE (a partir de 2026/27 o ligas con pocos packs), la
    transición lanza 'liga no encontrada en el registro' y la carrera
    MUERE al cerrar la primera temporada jugable.
  La evolución correcta (opción C) exige COMPONER año a año sobre el
  mundo divergente, no resembrar: el mundo rival de T+n es el pack
  original evolucionado n veces (retiradas y debuts son monótonos y la
  unicidad también — ningún jugador vende ni vuelve — así que iterar la
  evolución anual n veces con la conciliación del usuario aplicada solo
  al final es matemáticamente exacto y barato). No se arregló en el
  slice 2 por alcance: requiere refactor de evolvePack en paso anual +
  bucle, y harness de dos transiciones. Sin este arreglo no tiene
  sentido medir ascensos del slice 3 — va primero en esa tanda.
  OJO derivado: con el reanclaje accidental, las canteras de los packs
  reales encadenados SÍ alimentan el pipeline de debutantes (dato real
  por construcción); con la composición correcta, el pipeline se agota
  tras el último debut_year de la semilla (T+3) y el mundo necesita
  regeneración de cantera a medio plazo — deuda ya conocida, ahora con
  más matices.
