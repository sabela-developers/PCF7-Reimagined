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
- **Slice 5 — Regeneración de cantera a medio plazo** (la deuda viva del
  tronco). DISEÑO DECIDIDO ANTES DE CODIFICAR (2026-12-11 tarde):

  Inventario honesto medido en node antes de escribir una línea:
  · La semilla 2000/01 trae 56 juveniles reales, TODOS con debut_year y
    TODOS con qid: 15 debuts en 2001, 22 en 2002, 19 en 2003. Nada más.
    El pipeline real se agota en T+3 (2003/04) — a partir de ahí, cero
    debuts para siempre.
  · La degradación sin regeneración, medida componiendo la semilla en
    node: T+4 la liga tiene 438 profesionales y plantillas de 14-34;
    T+6 son 396; T+10 son 270 con plantillas mínimas de 8 jugadores.
    El mundo se vacía: las retiradas (~1,5-2 por club y año en régimen)
    no tienen relevo y la liga muere de vieja aunque siga arrancando.
  · Todos los futbolistas reales del pack llevan qid (412/412 en
    plantillas, 56/56 en canteras): cualquier jugador SIN qid es
    sintético por construcción — el filtro por nombre para la unicidad
    de sintéticos no puede producir falsos positivos con reales.
  · La regla de oro del filial comprado YA estaba implementada para
    juveniles reales (slice 2): los qids de youthPlus entran en la
    unicidad de evolvePack y no debutan en su club de origen. Lo que
    faltaba: los sintéticos no tienen qid — hace falta unicidad por
    nombre (ver abajo).

  Diseño decidido:

  · *Regeneración orgánica, no inyección*: cada club repone su cantera
    dentro del propio paso anual (evolveStep), con juveniles sintéticos
    de 14-17 años que llevan su `debut_year` sintético ya asignado (el
    año en que cumplen 18-19, con jitter determinista). Así debutan por
    la MISMA maquinaria que los reales — no hay una vía nueva de
    incorporación, la cantera simplemente no se seca. La transición
    real→sintético es gradual por construcción: los reales debutan hasta
    T+3 mientras las hornadas sintéticas maduran detrás (los primeros
    debuts sintéticos pueden llegar ya en T+2, mezclados con los reales
    de ese verano); no hay acantilado en T+3, hay relevo generacional.
  · *Ritmo — decidido por medición, no por intuición*: la primera
    propuesta (stock objetivo 5, tope 3/verano) oscilaba en rachas al
    simularla — años casi sin debuts seguidos de avalanchas de 33 — porque
    la hornada nueva tarda años en madurar y el control por stock es
    retrospectivo. Medidas cuatro configuraciones en node a T+15, la
    ganadora es control por FLUJO: 1-2 juveniles nuevos por club y verano
    (determinista por hash) mientras la cantera no llegue a la tapa de
    stock 7. Con ella el mundo estabiliza: T+15 mide 22,5 profesionales
    por club (mínimo 17, máximo 30), media de las medias ~66 estable,
    ~26 debuts anuales de liga (el ritmo real de la semilla era ~19) y
    la cantera del usuario siempre con 5-8 juveniles vivos.
  · *Banda honesta de calidad*: el potencial se ancla a la media real de
    la plantilla del club (la cantera refleja el nivel de la casa) con
    dispersión determinista por hash — banda media-5..media+7, es decir
    desfase medio +1 sobre la casa. El sesgo positivo es dato, no capricho:
    el potencial medio de los debutantes reales de la semilla (73,8)
    supera la media de la liga — los que debutan son precisamente los que
    están por encima — y sin ese sesgo la calidad del mundo entraba en
    espiral degenerativa a la baja (medido: 64,6 a T+15 con el ancla
    neutra; 66,0 estable con el sesgo). Sorpresas: ~1 de cada 12 juveniles
    generados es perla (potencial 84-91) — el mundo sigue produciendo
    estrellas propias cuando los galácticos reales se retiran (el máximo
    de la liga se mantiene en 88-90 a T+15), y las perlas sintéticas salen
    en el diario por la misma vía de noticias que las reales (pot ≥ 85).
  · *Nombres*: recombinados deterministas del pool real de la semilla
    (la misma gramática de genSyntheticSquad del slice 3 — nombre de
    pila + apellido reales de la liga, unicidad contra TODOS los nombres
    del mundo vivo: reales de la semilla, sintéticos ya generados,
    plantillas sintéticas de ascensos y plantilla del usuario). OJO al
    bug ya corregido en su día: el desplazamiento para el apellido es
    `>>> 8` (sin signo), nunca `>> 8` — el hash puede ser negativo como
    int32 y el índice se iba fuera de rango/negativo.
  · *Determinismo*: hash de club+año+índice de hornada. El mismo mundo
    (misma semilla, mismo año) genera la misma hornada — la composición
    multi-temporada sigue siendo exacta y reproducible en node.
  · *Marcado honesto*: los sintéticos llevan `syn: true` en la forma del
    pack y NUNCA qid ni hechos. La base de datos histórica no se
    realimenta con el mundo divergente por construcción (feedDB queda
    fuera de continueSeason desde el slice 1) y la ficha de jugador en
    la Base de datos se alcanza por qid — sin qid no hay ficha posible:
    la no-contaminación es estructural, pero el marcado lo hace
    auditable. OJO homónimos: la unicidad de nombres impide colisiones
    con los reales de la semilla, pero nada impide que una recombinación
    coincida con un futbolista real de OTRA época del archivo — como la
    entrada a la DB es por qid y el sintético no lo tiene, jamás enlaza:
    es un homónimo inofensivo, no una suplantación.
  · *Salida honesta del filial a los 23*: la cantera es categoría de
    formación, no un museo. Los juveniles que cumplen 23 años sin haber
    subido al primer equipo abandonan el filial en el paso anual — a
    todos los clubes (uniforme, sin casos especiales; en la práctica los
    rivales siempre debutan antes por debut_year y solo muerde en la
    cantera del usuario y en los juveniles sin año de debut). La edad de
    corte es 23 y no 22 por medición del inventario: 5 de los 56
    debutantes reales de la semilla debutan a los 22 — un corte a los
    22 amputaría debuts reales tardíos; a los 23 ningún debut real de la
    semilla se pierde y el reloj sigue mordiendo. Se
    documenta como abstracción honesta: no se simula a dónde van (la
    realidad es cesión/venta a clubes menores o retirada temprana — el
    modelo no tiene tercer nivel). Sin noticia individual en v1: el
    filial simplemente se renueva; el ruido de 2-3 despedidas anuales no
    aporta. Los youthPlus (juveniles comprados) siguen la misma regla al
    cruzar la transición — son activos del filial, no excepciones.
  · *Unicidad sin qid — la regla de oro completada*: los juveniles
    sintéticos fichados para el filial (youthPlus) y los profesionales
    sintéticos fichados para la plantilla no pueden existir dos veces.
    Pieza: `mineNames` — los nombres normalizados (minúsculas; el
    displayName solo cambia mayúsculas, nunca las palabras) de la
    plantilla runtime y de youthPlus — se aplica en evolveStep tanto a
    las canteras (un juvenil tuyo no debuta en su club de origen) como
    a las plantillas (un debutante sintético de un club real que fichas
    sale de esa plantilla — hueco que no existía antes de este slice
    porque no había sintéticos en clubes reales). El filtro por nombre
    solo muerde en jugadores SIN qid — los reales van siempre por qid.
    Además los nombres de las plantillas sintéticas de ascensos
    (comp.syn) entran en el `taken` de la regeneración vía
    continueSeason: las dos factorías de nombres sintéticos no colisionan.
  · *El club del usuario también regenera*: su cantera recibe hornadas
    como cualquier otra (el filial es la vía de cantera del juego) — el
    míster sigue decidiendo cuándo subir cada perla, y la salida a los
    22 es la presión honesta del reloj.
  · Límites honestos de este slice: la calidad del mundo derivará algo
    respecto a la realidad en décadas largas (las curvas sintéticas no
    son curvas FIFA reales — no existen); el salto de calidad de las
    perlas sintéticas es más modesto que el de las grandes perlas reales
    (techo 91 vs 89+ de las reales — deliberado: el mundo inventado no
    debe superar al documentado); la salida a los 23 no se anuncia en
    v1; los debutantes sintéticos no tienen fecha de nacimiento ni
    trayectoria (edad sí — es el dato que el mundo necesita).

  IMPLEMENTADO Y VERIFICADO (2026-12-11 tarde) — end-to-end con
  `tools/visual/smoke-cantera-regen.mjs` 24/24 y cero errores JS:
  · evolution.js — `regenYouth` (hornada de 1-2 juveniles sintéticos por
    club y verano bajo tapa de stock 7: edades 14-17, debut_year al
    cumplir 18-19, potencial en banda media-5..media+7 anclada a la
    casa con perlas 84-91 una de cada 12, posiciones y nacionalidades
    con la distribución de la liga, `syn: true`, sin qid ni hechos),
    integrada en `evolveStep` para TODOS los clubes — el usuario
    incluido — con el `taken` compartido de la composición entera.
    `evolveYouth` ganó la unicidad por nombre para sin-qid y la salida
    honesta a los 23. `toProShape` conserva el marcador `syn` al saltar
    a profesional. `evolvePack` construye el ctx (pool/taken/mineNames)
    y acepta `opts.extraTaken`.
  · packboot.continueSeason — la memoria comp.syn se lee ANTES de
    evolucionar y sus nombres entran en extraTaken (las dos factorías
    de sintéticos no colisionan); los youthPlus aplican la salida a los
    23 al cruzar la transición.
  · Verificado: T+1 exactamente 15 debuts reales y ni un sintético (el
    pipeline real queda intacto — no debutan el mismo verano de su
    generación), mezcla gradual exacta T+2 (24) y T+3 (29) contra el
    oráculo computado en node, la cantera del usuario recibe hornada
    desde el primer verano mezclada con los reales, T+4 el mundo NO
    muere (15 debuts donde antes había exactamente 0), T+5 relevo
    sostenido (31), liga sana (20 equipos, mínimo 19, media 23,9 —
    sin regeneración el fondo caía a 8 y bajando), regla de oro sin
    qid exacta en la composición y sostenida en el mercado dos veranos,
    salida a los 23 sin museo y cantera viva, no-contaminación
    estructural (ningún sintético lleva qid en T+5). Regresión entera
    en verde sobre el árbol final: entretemporada 13/13, cantera 24/24,
    multiple 25/25, ascensos 40/40, npm test 18/18.
  · OJO harness: dos trampas medidas al escribirlo — los ids posicionales
    de la cantera (`Q8682-y5`) empiezan con Q+dígitos: el discriminador
    de qid real tiene que ir anclado (`/^Q\d+$/`); y el índice ligero de
    la liga solo lleva apellidos cortos, que en los sintéticos salen del
    pool real y colisionan con reales vivos por construcción (Igor
    Jauregi falseaba el control de unicidad) — la regla de oro se
    verifica en la composición con el nombre display exacto y en el
    mercado, nunca por apellido corto.

- **Slice 6 — Continuidad de empleados y táctica entre temporadas** (la
  deuda viva menor del tronco). DISEÑO DECIDIDO ANTES DE CODIFICAR
  (2026-12-11 tarde III), tras inventario honesto verificado en el código:

  Inventario (todo medido en los ficheros vivos):
  · **Los empleados NO cruzan**: `newState()` ejecuta `STAFF.migrateOrInit`
    en cada arranque — regenera los 9 roles aleatorios por media del club.
    Los profesionales contratados (élites carísimas), los cursos
    completados, la experiencia acumulada semana a semana y los avisos de
    jubilación mueren en silencio cada verano. Es la mentira más gorda que
    quedaba en el tronco: el jugador invierte en una estructura que el
    juego tira sin decirlo.
  · **La maquinaria del verano ya existía descableada**: `STAFF.ageSeason`
    (envejecer +1, contrato −1, avisos 5/3/2/1, retiradas) y
    `staffSeasonEnd()` en league.js — su comentario literal: «hoy lo
    invoca el harness y lo cableará la entre-temporadas cuando llegue».
    Nunca se invocaba en el juego real. Las cadenas i18n de retirada y
    aviso YA están traducidas a los 7 idiomas (se escribieron para esto).
  · **La táctica NO cruza**: `tactics: defaultTactics()` y
    `formation: '4-4-2 Rombo'` fijos en cada arranque — presión,
    mentalidad, estilo, tiradores ordenados y TODO el modelo avanzado
    (width/line/compact/focus/ball/runs/marking) se reinician. Los runs
    van por slot del sistema y no por dorsal (diseño del ladrillo
    táctico): sobrevivirían por construcción si el objeto cruzara.
  · **La estabilidad de ids es la trampa seria**: plantilla original
    id = qid (estable entre temporadas — el derive re-emite `p.qid`);
    fichajes `ft-Q…` dentro de la temporada pero re-acuñados a `Q…`
    limpio tras cruzar — el id CAMBIA aunque el jugador siga; sintéticos
    sin qid con posicional `Q8682-pN` — inestable por construcción.
    Moraleja: el cruce de tiradores y del once NO puede ir por id crudo.
    Va por clave estable: qid real si lo hay, nombre en minúsculas si no
    — los nombres son únicos en todo el mundo por la regla de unicidad
    del slice 5, así que la clave-nombre es siempre segura.
  · **BUG LATENTE cazado en el inventario (preexistente, no de este
    slice)**: `qidOf` no anclado extrae el primer /Q\d+/ de cualquier id —
    en los posicionales `Q8682-p7` / `yQ8682-y3` eso es el qid del CLUB,
    no de un jugador. Un sintético fichado (id `ft-pro7`) que cruza una
    transición recibe id posicional en T+1; al cruzar la segunda,
    `toPackShape` le escribe qid `Q8682` — identidad corrupta, y con
    varios sintéticos del mismo club, colisión total de ids. Alcanzable
    desde la tercera temporada de una carrera con fichajes de ascendidos.
    El discriminador correcto: los posicionales terminan en `-pN`/`-yN`;
    las formas con qid de jugador (pura, `ft-Q…`, `yQ…`) jamás llevan
    ese sufijo. Se repara en este slice porque la continuidad de la
    táctica depende de la misma identidad que corrompe.
  · **`contractYears` es medio dato muerto**: lo consume la indemnización
    por despido, pero la expiración no existe — nada renueva ni deja ir.
    Con la continuidad el contrato llega a 0 por primera vez de verdad y
    hay que decidir qué significa.
  · **Adyacente descubierto y FUERA de alcance**: `S.training` (las
    asignaciones de entrenamiento por jugador) también muere cada verano
    y va por id de jugador. No es empleados ni táctica — es la pantalla
    Entrenamiento. Queda documentado como deuda viva adyacente: la
    maquinaria de remapeo de este slice es la cura cuando llegue.

  Diseño decidido:

  · *Pieza única de continuidad en el payload* — `payload.continuity =
    { staff2, tactics, formation, xi }`: la verdad del banquillo y la
    pizarra del club, capturada al cerrar la temporada y sembrada al
    nacer la siguiente. Carreras nuevas sin la clave: comportamiento de
    siempre (regeneración + once automático) — la continuidad solo existe
    donde hay pasado, no se inventa estructura de la nada. Carreras
    legadas en curso: igual — límite honesto, su primera continuidad
    arranca en la primera transición tras la feature.
  · *Empleados: el verano se aplica UNA vez en la captura*
    (packboot.continueSeason), no al nacer — el payload es la verdad de
    la temporada nueva, envejecida y cerrada: `STAFF.ageSeason` sobre el
    clon (edad +1, contrato −1), los jubilados SALEN de la plantilla
    (vacante honesta — el mercado de candidatos es la respuesta del
    jugador) y las noticias viajan en `payload.offseason.staff`:
    retiradas y avisos 5/3/2/1 con las cadenas i18n ya existentes.
    Vacantes previas (despidos sin reemplazar) cruzan vacantes.
    `staffMarket` no cruza: es escaparate regenerable por diseño (ya
    excluido de la huella de grabación por la misma razón).
  · *Expiración de contrato — abstracción honesta v1*: quien llega a 0
    en el verano renueva automáticamente por 2-3 años a su salario vivo
    (que ya se revalúa solo con el nivel), con noticia individual en el
    diario. Lo evaluado: dejar ir al empleado en silencio es hostil y sin
    aviso; la negociación como decisión del jugador es una feature con UI
    propia que este slice no es. Se documenta: la directiva no deja
    caducar la estructura; la renovación negociada es deuda viva.
  · *Táctica: cruce directo y remapeo por clave estable* — presión,
    mentalidad, estilo, formación y el bloque avanzado completo cruzan
    tal cual (los runs son por slot: correctos por construcción mientras
    la formación cruce, y cruza). Los tiradores y el once se capturan
    traducidos a claves estables en el cierre (con la plantilla runtime
    aún viva para resolver ids): `q:<qid>` si el id lleva qid de jugador,
    `n:<nombre minúsculas>` en cualquier otro caso. Al nacer se remapean
    contra la plantilla nueva (por qid contenido en el id o por nombre
    raw); las entradas sin vivo (retirados) se caen de las listas — el
    motor ya degrada solo con listas cortas o vacías.
  · *El once cruza con reparación, no con reseteo*: los slots cuyo
    titular sigue en la plantilla conservan a su hombre; los huecos
    (retirados) se rellenan con el mejor disponible de la demarcación
    por la misma lógica de autoPick — el once del estreno es el tuyo
    con los parches del verano, no una propuesta nueva del segundo. Si
    la continuidad no existe, autoPick de siempre.
  · *Sin noticia de presentación en continuaciones*: «El club presenta a
    su estructura deportiva» solo suena en carreras nuevas — en las
    continuaciones la estructura es la tuya y el diario habla de
    jubilaciones, avisos y renovaciones.
  · *Determinismo y tamaño*: staff2 y tactics son JSON plano pequeño
    (unos pocos KB) — el payload no crece de forma apreciable. El
    envejecimiento es determinista dado el empleado; la renovación usa
    azar de runtime como toda la generación de staff.
  · Límites honestos de este slice: la renovación es automática (sin
    decisión del jugador — deuda viva con consumidor futuro); el mercado
    de candidatos se regenera cada verano (coherente con su naturaleza
    efímera intra-temporada); `S.training` sigue muriendo en el verano
    (deuda adyacente documentada — la cura es la misma maquinaria de
    claves estables cuando se aborde); las carreras legadas en curso no
    recuperan empleados ya regenerados.

  IMPLEMENTADO Y VERIFICADO (2026-12-11 tarde III) — end-to-end con
  `tools/visual/smoke-continuidad.mjs` 29/29 y cero errores JS:
  · evolution.js — `qidOf` con discriminador posicional exacto: los ids
    sintéticos `…-pN`/`…-yN` ya no entregan el qid del club como si
    fuera del jugador (bug latente cazado en el inventario: corrompía
    la identidad de sintéticos fichados al cruzar dos transiciones).
  · packboot.continueSeason — quinto parámetro `carry` con la verdad del
    banquillo: `payload.continuity = { staff2, tactics, formation, xi }`.
    El verano de los empleados se aplica UNA vez en la captura
    (`STAFF.ageSeason` sobre el clon: edad +1, contrato −1, jubilados
    fuera con vacante, avisos 5/3/2/1), la renovación automática a 2-3
    años del contrato expirado y las noticias en `offseason.staff`. Los
    tiradores y el once viajan en claves estables (`q:<qid>` o
    `n:<nombre>`) traducidas con la plantilla runtime aún viva.
  · league.js newState — siembra de la continuidad antes del autoPick:
    formación, táctica completa (con normalizeTactics de red), tiradores
    remapeados a los ids vivos por qid o nombre, once conservado slot a
    slot con reparación de huecos (la baja se parchea con el mejor de la
    demarcación — no hay reseteo al once del segundo) y staff2 sembrado
    (migrateOrInit no regenera ni suena la presentación — la estructura
    es la tuya). Noticias del verano del banquillo en el diario:
    jubilación con vacante, aviso de sucesión y renovación — las dos
    primeras cadenas ya existían traducidas a los 7 idiomas; la de
    renovación es nueva en los 7.
  · app.js — el botón de cierre captura el carry del estado vivo.
  · Verificado: control negativo en carrera nueva (sin continuity en el
    payload, presentación presente), discriminador qidOf exacto en las
    seis formas, cirugía determinista de cierre (contrato a 1, jubilación
    exacta, aviso a 2, táctica y once custom, baja quirúrgica de un
    titular — el mismo camino que una retirada), transición: mismas 8
    personas +1 año exacto con atributos intactos, vacante del ojeador
    honesta, médico renovado a 2 con su noticia, contratos −1, táctica
    bit a bit (presión/mentalidad/estilo/formación/ball/runs/marcaje),
    tiradores remapeados por nombre en orden (Pavón/Geremi/Guti en el
    Madrid 2000/01), once completo con cada superviviente en su slot y
    el hueco de Hierro reparado por Helguera — reparación, no reseteo —,
    segunda transición: la continuidad sigue viva en T+2 (no es de un
    solo uso). Regresión entera en verde: entretemporada 13/13, cantera
    24/24, multiple 25/25, ascensos 40/40, cantera-regen 24/24,
    grabación todo en verde, npm test 18/18, build, huérfanas i18n 0.
    OJO verificación: `npm test` lanzado a la vez que seis harnesses
    playwright falló un test de datos por contención (34s de duración
    contra 5s en solo) — repetido en solo pasa siempre; no es
    regresión, es paralelismo extremo del entorno.

- **Slice 7 — Economía degradada en Segunda** (la primera deuda viva del
  tronco). DISEÑO DECIDIDO ANTES DE CODIFICAR (2026-12-11 tarde IV),
  tras inventario honesto verificado en el código:

  Inventario (todo medido en los ficheros vivos):
  · **Toda la economía escala por fuerza del club y es ciega a la
    división**: `derive` (packboot.js) computa
    `startMoney = 400+s·16`, `startBudget = 200+s·8`,
    `tvIncome = 8+s·0.2`, `stadiumCapacity = 15000+s·450` donde s es la
    fuerza del metadato del club — que NO cambia al descender. Un
    Madrid (s≈79) en Segunda cobra los mismos ~24 M de televisión por
    jornada que en Primera y la directiva anuncia el mismo presupuesto
    de grande. Es la mentira económica que quedaba: el descenso duele
    deportivamente pero no en la caja.
  · **Consumidores reales de cada pieza**: `tvIncome` se ingresa por
    partido de LIGA (playLiga — las copas no pagan TV). `startBudget`
    se redérive cada transición y se multiplica por el factor de mérito
    de la tabla (1.5/1.25/1.1/1 — composición multiplicativa). La
    taquilla vive en `gateEstimate`: demanda = (0.8 + appeal + factor
    de posición) × factor de copa, sin NINGÚN factor de división — el
    mismo club llena igual en Segunda que en Primera. `stadiumCapacity`
    es el aforo físico (las obras lo aumentan). Las nóminas son por
    jugador (marketWage) — honestas por construcción.
  · **Lo que NO es la deuda**: `startMoney` solo se consume al nacer la
    carrera (en continuaciones la caja arrastrada manda) — muerto para
    este problema salvo `econCoef` de los cursos, que escala por
    categoría del club y no por división (decisión: un grande en
    Segunda sigue siendo un grande — no se degrada). Los premios de
    copa son de la competición, igual en cualquier división; Europa ya
    se apaga en Segunda desde el slice 3. `baseWages` es dato muerto
    desde la tanda de seguros (nóminas por jugador).
  · **La taquilla es la pieza dominante**: medido en la curva — un club
    de s≈79 llena ~50 000 localidades y la taquilla supera con creces a
    la TV en el balance anual. La demanda, no el aforo, es donde muerde
    el descenso: el estadio no encoge (el Bernabéu sigue siendo el
    Bernabéu) pero la gente no va igual.
  · **`D.div` ya existe inyectado** (1|2, slice 3) y lo consume la
    guarda de Europa — el runtime ya sabe la división. El payload no
    llevaba la división a `derive` porque la economía nunca la miró.
  · **El ancla de magnitud**: en la época (España años 2000) la
    televisión de Segunda era una fracción pequeña de la de Primera
    (reparto desigual y contratos individuales) y la asistencia caía
    típicamente un 30-50% para el mismo club. Abstracción honesta a la
    magnitud, no al detalle — no es un clon.

  Diseño decidido:

  · *El payload es la verdad de la temporada* (el invariante del
    slice 6): el escalado se aplica EN `derive`, no en runtime — así
    `payload.economy` lleva la economía ya degradada de la temporada
    que se juega y el harness la inspecciona directamente. `xray` gana
    `div: rot.div` en continueSeason (es la división de la temporada
    NUEVA, tras la rotación — el ascendido cobra ya como Primera y el
    descendido como Segunda, correcto por construcción). Carreras
    nuevas: sin xray, división 1, economía intacta de siempre.
  · *Tres degradaciones y una invariancia*:
    - `tvIncome` × 0.25 en Segunda — la televisión es el ingreso más
      divisional del fútbol: casi todo el dinero del reparto vive en la
      élite.
    - `startBudget` × 0.5 en Segunda — la directiva recorta la bolsa de
      fichajes a la mitad; el factor de mérito multiplica después sobre
      la base ya degradada (la composición conmuta).
    - `stadiumCapacity` NO se degrada — el estadio es físico y no
      encoge; las obras del club cruzan igual.
    - NUEVO `economy.gateDemand` (1.0 élite / 0.65 Segunda): factor de
      demanda de taquilla inyectado en D y consumido en `gateEstimate`
      — la grada se vacía aunque el aforo sea el mismo. Se aplica a
      toda la demanda (la copa apila su ×1.1 encima, como antes).
  · *Las nóminas NO se degradan*: los jugadores cuestan lo que firmaron
    — esa es precisamente la presión honesta del descenso: los ingresos
    caen y la estructura pesa igual. Vender o ahogarse es la decisión
    del jugador.
  · *Sin cuerdas de salvación nuevas ni noticias nuevas en v1*: el
    presupuesto anunciado en el diario ya refleja la cifra degradada
    (la noticia de inicio lee D.startBudget) y la noticia del descenso
    ya existe — el número habla solo. Una noticia explícita de
    «austeridad» es refinamiento posible, no necesario.
  · *Sin cambios en Primera*: división 1 → factores 1 — bit a bit lo de
    siempre, verificable en harness (control de no-regresión).
  · Límites honestos de este slice: las carreras legadas que estén a
    mitad de una temporada de Segunda arrancada antes de la feature
    conviven con la economía sin degradar HASTA su próxima transición
    (el payload ya nació — no se reescribe el pasado); los factores
    0.25/0.5/0.65 son abstracción de magnitud, no calibración de
    supervivencia fina (la quiebra no existe como mecánica — el saldo
    puede ir negativo como siempre); el `econCoef` de los cursos sigue
    anclado a la categoría del club y no a la división (decisión
    documentada arriba).

  IMPLEMENTADO Y VERIFICADO (2026-12-11 tarde IV) — end-to-end con
  `tools/visual/smoke-economia-segunda.mjs` 25/25 y cero errores JS:
  · packboot.js — `xray.div = rot.div` en continueSeason (la división de
    la temporada NUEVA llega a derive); el bloque economy de derive
    degrada `tvIncome` ×0.25 y `startBudget` ×0.5 en Segunda, deja
    `stadiumCapacity` intacto y emite el nuevo `gateDemand` (0.65/1);
    inject() copia `gateDemand` a D con caída a 1 en payloads legados.
  · league.js — `gateEstimate` multiplica la demanda por
    `(D.gateDemand || 1)`: la grada se vacía en Segunda con el mismo
    aforo. Las pantallas de economía/decisiones lo reflejan solas
    porque consumen la misma función.
  · Verificado: control de no-regresión en Primera exacto (TV 24 por la
    fórmula de fuerza, gateDemand 1, presupuesto de campeón base×1.5 =
    1248, capacidad 50600 — bit a bit lo de siempre); descenso del
    Madrid: TV 24→6 exacta e inyectada en D, presupuesto 832→416 exacto
    con mérito 1.0 de farolillo y la noticia del diario anunciando la
    cifra degradada (3.478), AFORO INTACTO bit a bit (invariante
    física), demanda 40480→26312 espectadores al mismo precio (ratio
    exactamente 0.65), nóminas sin degradar (77.4→85.8 M/jornada — la
    presión honesta: ingresos a la cuarta parte, estructura intacta),
    el flujo de caja real cobrando 9 jornadas a 6 M de TV y la taquilla
    de liga en casa cayendo a 125 M frente a la referencia de Primera
    ~142; ascenso de vuelta: TV restaurada a 24, gateDemand 1,
    presupuesto base×1.5 de campeón y la grada llena como antes — la
    degradación no es pegajosa. Regresión entera en verde:
    entretemporada 13/13, cantera 24/24, multiple 25/25, ascensos
    40/40, cantera-regen 24/24, continuidad 29/29, grabación, retro,
    filial, npm test 18/18, build.
  · OJO harness: la taquilla real solo se compara en partidos de LIGA
    (tag 'J{n}' en el ledger) — la copa apila un factor ×1.1 sobre la
    demanda y contamina la comparación. Y la cifra de la noticia del
    presupuesto viaja escalada por moneyEraK y formateada por locale:
    compararla computando la expectativa con la misma fórmula del
    juego dentro del evaluate, nunca contra el número crudo del
    payload.

- **Slice 8 — El entrenamiento cruza el verano** (la segunda deuda viva
  del tronco, adyacente del slice 6). DISEÑO DECIDIDO ANTES DE CODIFICAR
  (2026-12-11 tarde V), tras inventario honesto verificado en el código:

  Inventario (todo medido en los ficheros vivos):
  · **Forma exacta de `S.training`**: `{ [idJugador]: { cat, pts, mp } }`
    — `cat` es una de las 11 TRAIN_CATS (GEN/VE/RE/CA/EF/PO/PA/AG/FE/
    EN/TI); `pts` es el progreso 0-99 hacia el próximo +1 de atributo
    (12 pts/semana base modulados por edad, preparador y techo; al
    llegar a 100 se resta 100 y sube el atributo); `mp` es el acumulado
    de desarrollo de media (sube en el peso del atributo mejorado; cada
    3 puntos restados sube +1 la media). Cambiar de estímulo a mitad de
    temporada reinicia `pts` pero CONSERVA `mp` (semántica del propio
    setTraining: el cuerpo se adapta a un trabajo concreto, el
    desarrollo general no se pierde).
  · **No hay caducidad intra-temporada**: las entradas no decaen ni
    expiran — normalizeTraining solo retira las de jugadores que ya no
    están en la plantilla o categorías inválidas (al cargar). Nada que
    respetar en el cruce más allá de la supervivencia del jugador.
  · **Consumidores reales**: `trainWeek` (progresión semanal por jornada
    de liga: atributos, media, recuperación EF), `afterMatch` (el titular
    con EF pierde bastante menos forma — verificado en línea 1932) y la
    pantalla Entrenamiento (trabajo, barra de progreso pts%, select).
    `autoTraining` NO pisa nada: solo rellena huecos y solo cuando el
    jugador pulsa Auto — las asignaciones cruzadas quedan intactas por
    construcción.
  · **La muerte del verano**: `newState` nace con `training: {}` y el
    payload nunca lo transportó — el plan de trabajo del míster se
    evapora cada cierre aunque la plantilla sobreviva entera. Es la
    misma mentira de los tiradores/once del slice 6: ids runtime
    inestables (los fichajes se re-acuñan de 'ft-Q…' a 'Q…' y los
    sintéticos llevan posicional).
  · **La UI no necesita nada más**: la pantalla lee `S.training` en vivo
    — si la semilla llega, el plan aparece asignado en el arranque sin
    tocar una línea de la vista.

  Diseño decidido:

  · *Misma maquinaria del slice 6, pieza pequeña*: `carry.training` se
    captura en el cierre (app.js lo añade al carry como hace con
    tactics), se traduce a claves estables en continueSeason con el
    MISMO `keyById` ya construido (qid de jugador o nombre en
    minúsculas), viaja en `payload.continuity.training` como mapa
    clave→`{cat,pts,mp}` y se remapea en newState contra la plantilla
    nueva con el MISMO `resolveKey`. Las entradas sin vivo (retirados
    del verano, vendidos) se caen solas al no resolver.
  · *El progreso cruza intacto (decisión de semántica)*: `{cat, pts,
    mp}` cruzan tal cual. El trabajo acumulado no se evapora en el
    verano — `mp` es desarrollo general que el propio juego ya conserva
    incluso al cambiar de estímulo, y `pts` es trabajo ya realizado
    hacia el próximo punto: la pretemporada continúa el plan, no lo
    reinicia. La alternativa (decaimiento por desentrenamiento veraniego)
    es complejidad inventada sin consumidor visible — documentada y
    descartada en v1.
  · *Sin noticias nuevas*: no OCURRE nada — es continuidad silenciosa,
    como la táctica. El diario del arranque ya habla de retiradas,
    debuts y banquillo; el plan de entrenamiento simplemente sigue ahí.
  · *Validación en la siembra*: la categoría se verifica contra
    TRAIN_CATS al sembrar (un payload corrupto no ensucia el estado);
    sin continuity o sin training (carreras nuevas, legadas, payloads
    de slices anteriores): `training: {}` de siempre — no se inventa
    pasado. El tope MAX_TRAIN no puede violarse: las entradas solo
    menguan en el cruce, nunca crecen.
  · Límites honestos de este slice: las carreras legadas en curso no
    recuperan planes ya muertos (su primera continuidad arranca en la
    primera transición tras la feature); el progreso de los jugadores
    cedidos/vendidos a mitad de temporada muere con su salida (ya era
    así intra-temporada por normalizeTraining — no es nuevo).

  IMPLEMENTADO Y VERIFICADO (2026-12-11 tarde V) — end-to-end con
  `tools/visual/smoke-training-continuidad.mjs` 18/18 y cero errores JS:
  · app.js — el carry del cierre gana `training` (la captura lee el
    estado vivo: la misma vía que tactics/xi del slice 6).
  · packboot.continueSeason — las asignaciones se traducen a claves
    estables con el MISMO keyById ya construido y viajan en
    `payload.continuity.training` como mapa clave→{cat,pts,mp}; las
    entradas de jugadores que ya no están en la plantilla runtime
    (bajas, vendidos) mueren en la captura al no tener clave.
  · league.js newState — siembra remapeada con el MISMO resolveKey,
    validando la categoría contra TRAIN_CATS: la entrada corrupta viaja
    en el payload pero no ensucia el estado.
  · Verificado: control negativo en carrera nueva (training vacío, sin
    continuity); cirugía determinista de cierre con valores exactos
    (VE 73/1.4, EF 0/0, GEN 33/2.2, PO 12/0.6) + entrada corrupta
    (categoría XX en Solari) + baja quirúrgica de Roberto Carlos con
    asignación; transición: las 4 asignaciones cruzan BIT A BIT
    remapeadas a los ids vivos de T+1 (Pavón cuelga de Q367022), la
    baja se cae entera (ni jugador ni asignación), la corrupta no se
    siembra (el jugador está, la categoría inválida no), el plan de T+1
    tiene exactamente las 4 válidas. CONSUMIDOR VIVO: trainWeek consume
    el plan cruzado en la primera jornada de T+1 — VE 60→61 con pts al
    borde (cruce aritmético inevitable, no solo estado en reposo). La
    pantalla Entrenamiento pinta el plan ya asignado por el camino real
    (Alineación → pestaña): 4 filas activas, selectores VE/EF/PO.
    autoTraining rellena huecos sin pisar las cruzadas. Segunda
    transición: el plan sigue vivo en T+2 (4/4 categorías intactas —
    no es de un solo uso). Regresión entera en verde: continuidad
    29/29, entretemporada 13/13, cantera 24/24, multiple 25/25,
    ascensos 40/40, cantera-regen 24/24, economia-segunda 25/25,
    grabación verde, retro y filial 0 errores, npm test 18/18, build.
  · OJO harness aprendido: las SCREEN_VIEWS (entrenamiento, alineacion,
    tacticas…) son capas que cubren el desk — hay que cerrarlas
    ([data-action="close-screen"] o Escape) antes de navegar por el
    desk o el hit-test de playwright falla bajo la capa #screen (la
    segunda transición no arrancaba por esto: el clic a Partido caía en
    la pantalla que tapa el menú). Y `PCF.app.open` NO existe — la
    navegación real es siempre por clics DOM; los evaluates con guarda
    de los harnesses viejos son no-ops decorativos.


- **Slice 9 — Contratos de años para jugadores** (petición expresa del
  usuario 2026-12-12 tarde II, encolada al final de
  docs/PENDIENTE-PANTALLAS.md: «en plantilla hay que añadir contratos de
  años, ya lo haremos mejor»). DISEÑO CERRADO ANTES DE CODIFICAR
  (2026-12-12 tarde IV), tras inventario honesto verificado en el código:

  Inventario (todo medido en los ficheros vivos):
  · **El salario ya es un contrato individual** (tanda de seguros):
    `p.wage` se fija al firmar con la curva de mercado
    `marketWage(med, age) = max(0.3, 0.58·e^((med−60)/12)·fedad)` y se
    congela mientras dure la temporada — entrenar y subir la media NO
    renegocia. PERO el congelado moría cada verano: `newState` sembraba
    `wage: marketWage(p.med, p.age)` INCONDICIONAL porque el payload no
    portaba el contrato — cada temporada nueva re-derivaba el sueldo de
    toda la plantilla a mercado (subvención invisible del jugador que
    mejora, regalo del veterano que decae). Los contratos de años son
    exactamente la pieza que faltaba para cerrar esa mentira: el sueldo
    cruza congelado mientras el contrato vive y solo se revalúa al
    RENOVAR.
  · **La pantalla ya está cableada**: la ficha de la alineación
    trasplantada lee `p.contractEnd` y pinta el año o guion honesto
    (app.js seedAliPro — el hueco quedó marcado en el trasplante). El
    trabajo es de MODELO/motor, no de pantallas.
  · **No existe venta de jugadores** en el juego: la única salida de la
    plantilla es la retirada. La salida libre por fin de contrato es la
    primera vía de rotación real de plantillas — y la maquinaria de
    offseason ya sabe llorar bajas (retiradas) y reconstruir el once
    con huecos reparados (continuidad por claves estables: el que se
    marcha no resuelve y se cae solo de once/tiradores/entrenamiento).
  · **El verano ya decide cosas así para empleados** (slice 6):
    contractYears −1, renovación automática al expirar, avisos. La
    gramática de noticias del diario del arranque existe y está
    traducida a los 7 idiomas.

  Diseño cerrado:
  · **Modelo: año de fin absoluto, no cuenta atrás.** `p.contractEnd`
    es el AÑO en que expira el contrato (junio de ese año): un contrato
    de 4 años firmado en la 2000/01 lleva contractEnd 2004. No hay tick
    que decrementar — el tiempo pasa solo al cambiar el año de la
    temporada, como en la vida real. La ficha pinta el año («2004»).
  · **Asignación inicial determinista** (en `derive`, al arrancar la
    carrera — y por identidad de jugador: qid o nombre como semilla,
    nunca azar del momento). Bandas por media/edad/potencial, en el
    espíritu de la petición (estrellas 4-5, rotaciones 2-3, veteranos
    1-2) con dispersión de un año dentro de cada banda por hash:
      - edad ≥ 30: 1-2 años (la política de los veteranos: el club no
        ata largo a quien se acerca al final, ni aunque sea crack);
      - media ≥ 82: 4-5 años (la estrella se ata largo);
      - edad ≤ 23 y potencial ≥ media+3: 3-4 años (el club protege al
        joven antes de que explote — es el contrato largo del talento);
      - el resto: 2-3 años (rotaciones).
  · **Fichajes y promociones firman por la misma regla**: el mercado no
    tiene otra gramática — `sign()` y `promote()` asignan con las
    mismas bandas (semilla por identidad), así el crack fichado ata
    largo y el veterano fichado corto, coherentes con el arranque.
  · **Expiración en el verano**: la decisión se toma en continueSeason
    DESPUÉS de la evolución (el contrato se juzga con el jugador tal
    cual llega al verano — y los retirados ni siquiera comparecen: la
    retirada manda sobre el contrato y nadie renueva para colgar las
    botas a la semana). Expira quien tiene `contractEnd <= targetYear`
    (el año de inicio de la temporada nueva). Veredicto determinista
    por identidad+año, con probabilidad de salida honesta:
      - base 6% (el futbolista libre que busca aire nuevo existe —
        aunque el club se desviva, a veces no hay acuerdo);
      - +34 si edad ≥ 33, +16 si edad 30-32 (el final de ciclo real:
        el veterano que acaba contrato es la salida más común del
        fútbol);
      - +16 si media ≤ mediaPlantilla − 8 (el club no ofrece al
        prescindible — la renovación no es un derecho);
      - −4 si media ≥ mediaPlantilla + 6 (el club se desvive por su
        estrella), −3 si edad ≤ 24;
      - acotada a [2, 85], tirada = hash(semilla + '|ctrx|' + año) %
        100 < probabilidad → SALIDA LIBRE; si no, RENOVACIÓN.
  · **Renovación honesta, con su coste**: duración por las mismas
    bandas (nuevo contractEnd = targetYear + años) y **revalúo
    salarial a mercado**: el `wage` congelado se borra en la operación
    y `newState` lo re-deriva con la curva sobre la media/edad NUEVA —
    el jugador que creció entrenando cobra por fin su mejora (el coste
    real de renovar a un crack joven) y el veterano en declive renueva
    a la baja, como en la vida real. Sin primas inventadas: el sueldo
    es el coste, y es la economía viva del juego la que lo fija.
  · **Salida libre honesta**: el jugador abandona la plantilla (con su
    noticia en el diario) y — emergente, no programado — VUELVE AL
    MUNDO: al salir de la unicidad del usuario, la composición de la
    temporada siguiente lo reincorpora en su club de origen si es un
    jugador real con qid (abstracción documentada: el destino real de
    un libre es impredecible y no tenemos mercado de agentes libres;
    el club histórico es la única verdad de la semilla. Los sintéticos
    sin qid desaparecen del mundo rastreado, como todo lo inventado).
    NO hay precio de traspaso ni re-fichaje inmediato por la vía del
    mercado — esa pieza (agentes libres con coste cero y sueldo alto)
    es un slice futuro si se quiere, no necesario para lo jugable.
  · **Congelado real de salario entre temporadas**: `contractEnd` y
    `wage` cruzan la transición por el camino de siempre (toPackShape →
    derive → payload → newState). newState solo deriva a mercado los
    que vienen sin contrato salarial válido (arranque nuevo o
    renovación) — el resto bit a bit congelado. INVARIANTE: quien no
    expira ni renueva cobra en T+1 EXACTAMENTE lo que cobraba en T.
  · **Migración sin subir VERSION**: carreras legadas con jugadores
    sin contractEnd — en load/newState (`normalizeContracts`) y en la
    primera transición (misma regla dentro de continueSeason): firman
    «hoy» con las bandas sobre su media/edad actuales. No se inventa
    pasado: el contrato migrado nace entero en el presente, nunca
    expira en el mismo verano de la migración.
  · **Noticias del verano contractual** (diario del arranque, mismas
    vías que retiradas/empleados): renovación individual («renueva su
    contrato con el club hasta {y}») y salida libre individual («se
    marcha libre al terminar contrato»), traducidas a los 7 idiomas.
  · **Lo que NO es v1 (documentado, no implementar)**: decisión del
    usuario en renovaciones (necesita consumidor de UI — la sesión de
    pantallas manda en su territorio; cuando exista, este mismo estado
    la alimenta: no hay nada que rehacer), cláusula de rescisión (el
    hueco de la ficha ya lee `p.clause` en guion), mercado de agentes
    libres, descuento de precio por último año de contrato en el
    mercado, contratos de clubes IA (el mundo no los necesita para
    evolucionar — son gestión del usuario, no del cosmos).

  Verificación: harness propio `tools/visual/smoke-contratos.mjs` —
  ciclo completo en dos transiciones: asignación en bandas al arranque
  (estrella 4-5, veterano 1-2), ficha cableada con año, congelado bit a
  bit del no expirado (aunque la media suba), expiración forzada por
  cirugía con veredicto determinista reproducible (renovación con año
  nuevo y revalúo a mercado / salida libre con baja y noticia),
  fichaje y promoción con contrato propio, migración de legados y
  persistencia en la segunda transición.

  HECHO (2026-12-12 tarde IV): implementado y verificado end-to-end —
  smoke-contratos.mjs **28/28 PASS, 0 errores JS**. Hallazgos de la
  verificación viva: la salida libre muerde en jugadores REALES sin
  cirugía (Bodo Illgner, 34 años y contrato expirado, se marchó libre
  en la primera transición del harness — la rotación honesta de
  plantillas existe ya), los nombres viajan displayName'd en noticias
  y payload (las comparaciones del harness son insensibles a caso) y
  la retirada manda sobre el contrato (el veterano de 34+ no puede
  usarse como caso de salida en cirugía — nunca comparece al verano).
  Regresión entera en verde: entretemporada 13/13, cantera 24/24,
  continuidad 31/31, multiple 25/25, cantera-regen 24/24,
  economia-segunda 25/25, filial y retro 0 errores, npm test 18/18,
  build, huérfanas i18n 0.

- **Slice 10 — Traspasos IA entre clubes** (el mundo divergente mueve
  fichas entre clubes — candidato del tronco mundo-vivo del relevo
  2026-12-12). DISEÑO CERRADO ANTES DE CODIFICAR (2026-12-12 tarde V),
  tras inventario honesto en el código y MEDICIÓN de calibración en node
  (instrumento versionado: `tools/visual/mide-traspasos-ia.mjs`):

  Inventario (todo medido en los ficheros vivos):
  · **El mundo no mueve fichas**: la evolución anual (evolveStep) envejece,
    retira y debuta, pero ningún jugador cambia de club salvo que el
    USUARIO lo fiche (unicidad — sale de su club de origen) o se retire.
    Las plantillas rivales de T+5 son las mismas caras envejecidas: el
    mundo divergente no tiene mercado interior, y la realidad medida dice
    que el mercado es la mitad de la vida de una liga.
  · **Ritmo real medido en packs consecutivos** (La Liga 2000/01→2001/02,
    04/05→05/06, 10/11→11/12, 18/19→19/20, por qid): los traspasos
    intra-liga son 30-76 por verano (7,3-15,6% de los profesionales de la
    liga; la era 2000 es la baja). Por edad: 26-29 el 37%, 22-25 el 35%,
    ≤21 el 17% (en la realidad muchos son CESIONES — el juego no las
    modela), 30+ el 10%. Por media: 70-75 el 40%, 76-81 el 35%, <70 el
    23%, 82+ solo 6 en cuatro veranos (~1,5/verano — el bombazo
    intra-liga es raro porque las estrellas ya están en los grandes; el
    Figo es el evento de una década, no el pan de cada verano).
  · **La arquitectura manda dónde vive la pieza**: el mundo rival se
    RECOMPONE desde la semilla cada verano (slice 3, composición año a
    año). Todo lo que se aplique post-composición se evapora en la
    siguiente transición — los traspasos TIENEN que vivir dentro de
    evolveStep (el paso anual de la composición) para acumularse año a
    año con determinismo exacto y reproducible en node, sin estado nuevo
    en el payload. Es la misma razón por la que las retiradas y los
    debuts viven ahí.
  · **La unicidad existente es club-agnóstica** (esMio filtra por qid o
    nombre de TODAS las plantillas): un jugador traspasado a otro club
    que el usuario ficha después sale del mundo entero sin trabajo extra
    — la regla de oro del slice 5 ya cubre este slice.
  · **El club del usuario queda en cuarentena** por construcción: su
    plantilla compuesta es irrelevante (la conciliación la reemplaza
    entera) y si el mundo pudiera traspasar jugadores HACIA ella se
    desvanecerían al reemplazo — ni origen ni destino.
  · **Los sintéticos de ascensos (comp.syn) no pasan por evolveStep** (se
    inyectan después, en continueSeason): fuera del mercado IA en v1 —
    abstracción documentada abajo.
  · **El colapso posicional a horizonte largo es PREEXISTENTE** (medido
    en el brazo de control sin traspasos: un club se queda con 0 porteros
    a T+15 por la deriva de retiradas+hornadas aleatorias — la salud
    posicional nunca se midió en el slice 5). Las plantillas de la
    semilla además son finas por datos (min 11 profesionales, POR min 1).
  · **Visibilidad**: el índice ligero leaguePlayers, el mercado de
    fichajes y los rivales de los partidos se derivan del pack compuesto
    — el traspasado aparece en su club nuevo sin trabajo extra. La Base
    de datos histórica no se contamina por construcción (feedDB fuera de
    continueSeason desde el slice 1). El diario del arranque es la vía
    de noticias (misma gramática que retiradas/debuts/contratos).

  Medición de calibración (instrumento versionado, brazos control/A/B/C/D/E
  sobre la semilla 2000/01 iterada con la evolution.js viva):
  · **Control (sin traspasos)**: la media de la liga decae 71,3→66,4 a
    T+10 por la transición real→sintético (baseline del slice 5, no del
    mercado) y el spread top3-bot3 se ESTRECHA 10,1→8,1→5,7 (el mundo
    sintético se igualiza — sin gravedad el fútbol se aplana).
  · **Bandas simétricas estrechas (A)**: volumen correcto el primer verano
    (31-33) pero se apaga a 13-15 y CERO bombazos en 10 años — la banda
    superior ahoga a las estrellas (una med 85 exige media de club ≥80 y
    no existe) y los techos posicionales se saturan en cuanto las
    plantillas engordan. Rechazada.
  · **Bandas anchas asimétricas (B: med ∈ [avgDst−6, avgDst+8])** con
    estrella-solo-sube: volumen sostenido 32-43/verano, 4-6 bombazos en
    15 años — el ritmo real y el evento raro. Spread +1,5-2 sobre control
    (concentración moderada — textura realista, no espiral: la propia
    banda se cierra cuando el grande sube de media).
  · **Prioridad de necesidad posicional (E sobre B)**: los destinos se
    ordenan por escasez de la demarcación (los 3 más necesitados que
    encajan en nivel, elección determinista por hash entre ellos) en vez
    de azar puro — los traspasos se convierten en fuerza CORRECTIVA de la
    deriva posicional: T+15 mide POR min 1, DEF min 5, MED min 7, DEL min
    4 y cero clubes con una demarcación vacía, MEJOR que el control sin
    traspasos (POR min 0, plantilla mínima 17 contra 20). El mercado no
    solo no daña la salud del mundo: la mejora.
  · **Suelo de porteros**: con floor POR 2 el mercado de porteros nace
    congelado (la media real es 2,1 por club — nadie puede vender) y hay
    clubes con 0-1 porteros para siempre; con floor POR 1 (nunca vendes
    al ÚLTIMO) los porteros fluyen a quien no tiene y la cobertura se
    sostiene en 1+ en todos los horizontes medidos.
  · **Protección del crack en prime** (regla de dirección): quien está por
    encima de la media de su club (med > avgOrigen+2) NO puede bajar —
    solo lateral o subida (dstAvg ≥ srcAvg−1). Sin ella aparecían
    movimientos implausibles (med 80 en prime de un grande a un club
    menor); con ella el flujo hacia abajo lo protagonizan los descartes
    y los veteranos en declive (que ya están en o bajo la media de la
    casa), como en la realidad. Coste de volumen casi nulo (37-48/verano).
  · **Ping-pong medido**: solo el 6% de los movidos acumula 3+ mudanzas
    en 15 años — no hay pelota de pinball. Dirección global ~52% sube /
    ~48% baja-lateral, como la realidad medida.
  · **Jóvenes protegidos (≤21)**: no se mueven en v1 — la vía real de
    esos movimientos es la cesión, que el juego no modela; vender a la
    perla de 19 años sin cesiones sería la mentira peor. Efecto lateral
    feliz: los debutantes del harness (Saviola, Iniesta) no pueden moverse
    en los horizontes de verificación existentes.

  Diseño cerrado:

  · *El paso de traspasos vive en `evolveStep`*, al final del verano
    (tras envejecer, retirar e incorporar debutantes — se juzga con la
    plantilla tal cual queda el verano). Se aplica en CADA paso de la
    composición: los movimientos se acumulan año a año con determinismo
    exacto (la misma carrera vive el mismo mercado; reproducible en node
    con la misma evolution.js — la regla de oro de la línea). Solo los
    movimientos del ÚLTIMO verano viajan al payload para el diario.
  · *Participantes*: todos los clubes REALES del pack (la élite y los
    descendidos que siguen componiéndose — las ventas del descendido a la
    élite salen solas). El club del usuario en cuarentena (ni origen ni
    destino). Los sintéticos de ascensos fuera en v1 (abstracción
    documentada: comp.syn evoluciona por su propia vía incremental y no
    atraviesa la composición; su relleno abstracto cubre el desgaste).
  · *Inquietud determinista*: cada profesional tira cada verano
    `hash(id+'|trf|'+año) % 100` — se pone en el mercado si sale bajo el
    umbral de su perfil: 16% el jugador corriente, 5% la estrella
    (med ≥ 82). Protegidos: los ≤21 años y los debutantes de ese mismo
    verano. Sin inquietud no hay movimiento — el grueso de la plantilla
    es estable cada verano.
  · *Casación por niveles, no por azar puro*: destino válido =
    demarcación bajo techo (cnt < objetivo+2 con objetivos POR 3, DEF 7,
    MED 8, DEL 4) Y encaje de nivel (med ∈ [avgDst−6, avgDst+8]). Entre
    los válidos ganan los TRES más necesitados de la demarcación y el
    hash decide entre ellos — la necesidad manda, la variedad queda.
    Dirección: la estrella solo sube estricto (dstAvg > srcAvg); el crack
    en prime (med > srcAvg+2) no baja; el descarte sí. Topes de 3
    entradas y 3 salidas por club y verano; el vendedor no queda bajo 14
    profesionales ni bajo el suelo posicional (POR 1 — el último portero
    nunca sale —, DEF 4, MED 4, DEL 2). Si no hay destino válido, no hay
    movimiento: la casación fallida no es noticia, es mercado real.
  · *Cero suma por construcción*: los traspasos redistribuyen, no crean
    ni destruyen — la salud numérica de la liga sigue siendo la del
    slice 5 (retiradas contra hornadas), con la corrección posicional
    medida encima.
  · *Dorsal*: si el número está ocupado en el destino recibe el menor
    libre (detalle cosmético honesto — nadie lleva un dorsal duplicado).
  · *Noticias del verano* (diario del arranque): los TRES movimientos de
    mayor media salen individuales — plantilla bombazo si med ≥ 80
    («¡Bombazo! {name} ficha por el {to} procedente del {from}.») y
    plantilla neutra si no — más la cifra agregada del mercado («{n}
    jugadores han cambiado de equipo…»). SIN precio: la economía de
    clubes IA no existe (deuda viva del tronco) y una cifra inventada
    implicaría dinero que no se mueve; cuando la economía llegue, las
    cifras vendrán con ella. Nombres displayName'd, clubes aliaseados,
    3 plantillas × 7 idiomas.
  · *Determinismo total*: semillas = identidad del jugador + año + claves
    de club; orden de casación por hash. Nada de azar de runtime — el
    mercado de verano es reproducible bit a bit en node.
  · Lo que NO es v1 (documentado, no implementar): cesiones (la vía real
    de los ≤21), traspasos de/hacia clubes sintéticos de ascensos, el
    mercado de invierno, ofertas de clubes IA por jugadores del USUARIO
    (territorio de UI y de decisión del jugador), economía viva de
    clubes IA con caja y presión (los traspasos no miran dinero —
    abstracción honesta: el dinero de traspaso entre clubes es interno
    y cero suma; lo que el modelo captura es el MOVIMIENTO de fichas,
    que es lo que el jugador ve), ligas extranjeras (el digest intl es
    escaparate, no cosmos — los movimientos son intra-liga por
    construcción del dato).
  · Límites honestos conocidos: la concentración de talento sube ~2
    puntos de spread contra el mundo sin mercado (medido — es la
    gravedad real del fútbol y la banda la acota, no la dispara); un
    club puede quedar sin porteros algún verano suelto por retirada si
    ningún portero sale al mercado ese año (preexistente del mundo
    base, MEJORADO por este slice pero no eliminado — el mercado depende
    de la oferta); la primera temporada arranca sin traspasos (el mundo
    semilla es la realidad — el mercado empieza a moverse en el primer
    verano divergente, correcto por construcción).

  IMPLEMENTADO Y VERIFICADO (2026-12-13, commit en esta tanda): el paso
  `transferMarket` vive en evolution.js como último acto de evolveStep
  tal cual el diseño; evolvePack devuelve además `moves` (los del último
  verano); packboot los porta en payload.offseason.transfers (top-3 con
  nombres displayName'd y clubes aliaseados, count, SIN precio) y
  league.js siembra el diario con la agregada primero y las individuales
  en orden ascendente de media (el bombazo queda arriba al pintarse).
  Muestra verificada en el primer verano 2001: 37 movimientos intra-liga
  (banda real medida 30-76 con la era 2000 en la parte baja), top
  Urzaiz/Palermo/Tamudo — textura de verdad. Harness propio
  tools/visual/smoke-traspasos.mjs 25/25: count exacto contra la oráculo
  en los dos primeros veranos, top-3 cruzado por nombre, noticias con la
  cifra exacta y bombazo solo con med≥80, composición cableada bit a bit
  (multiset pos:med de cada club contra la oráculo en T+1 Y en T+2 — la
  acumulación del mercado), cuarentena del usuario, sin movidos ≤21,
  cero suma de profesionales, sin precio en los movimientos, control
  negativo del arranque sin mercado e i18n vivo en alemán. HALLAZGO
  documentado en la verificación: la semilla ESP-LL-2000-01 trae un
  duplicado PREEXISTENTE (Q10547163 Jonathan López está en Numancia Y en
  Valencia — defecto del pack de datos, no del mercado; la unicidad del
  juego lo absorbe como siempre). Regresión entera en verde tras la
  pieza: entretemporada 13/13, cantera 24/24, multiple 25/25, ascensos,
  cantera-regen, continuidad, economia-segunda, contratos, filial,
  retro, npm test, build, huérfanas i18n 0 — salvo la deuda preexistente
  de smoke-mercado (contrato obsoleto del mercado de 12 fichas, ajena a
  esta pieza).

- **Slice 11 — Economía viva de clubes IA** (la pieza 1 del tronco del
  relevo 2026-12-13: el mercado interior ya mueve fichas pero no dinero;
  los rivales no tienen caja ni presión). DISEÑO CERRADO ANTES DE
  CODIFICAR (2026-12-13 tarde), tras inventario honesto en el código y
  MEDICIÓN de calibración en node con dos instrumentos versionados:
  `tools/visual/mide-economia-ia.mjs` (la fotografía económica del mundo)
  y `tools/visual/mide-eco-sesgo.mjs` (los brazos del sesgo candidato).

  Inventario (todo medido en los ficheros vivos):
  · **El mercado interior no mueve dinero**: los traspasos IA del slice
    10 redistribuyen fichas sin precio — las noticias del verano lo
    documentan explícitamente («SIN precio: la economía de clubes IA no
    existe y una cifra implicaría dinero que no se mueve»).
  · **La economía del juego es del usuario solamente**: las fórmulas de
    packboot (startMoney/startBudget/tvIncome/capacity escaladas por la
    fuerza del club) existen para el club elegido; los rivales no tienen
    economía ninguna, ni siquiera abstracta.
  · **La fuerza ES derivable dentro de la composición**: la fórmula de
    export (`club_strength` — media de los 14 mejores ×2 −84, acotada
    [52, 95]) aplicada a las plantillas del pack reproduce EXACTAMENTE la
    fuerza del registro world.json en los 20 clubes de la semilla
    (verificado club a club). No hace falta dato nuevo: la escala
    económica se deriva de la propia plantilla viva y co-evoluciona con
    el mundo divergente.
  · **La gramática del precio ya existe y es única**: la fórmula plana
    del catálogo de packboot (`base = (med−60)·40 −380 + prima galáctico
    90+, más ruido hash ≤120, suelo 280`) es la que el usuario ve al
    fichar. Las noticias de fichaje del usuario ya llevan cifra de época
    («por {n} millones» — formato moneyEraK al sembrar, gramática
    existente en los 8 idiomas).
  · **No existe venta de jugadores del usuario ni negociación** — fuera
    de alcance por construcción del juego actual.

  Medición de la fotografía base (mide-economia-ia, semilla 2000/01,
  escala plana interna salvo indicación):
  · **No hay presión orgánica posible — medido, no opinado**: con la
    economía escalada por fuerza aplicada a cada club, los 20 de la liga
    cierran la temporada en SUPERÁVIT (balance medio +1842, mediana
    +1970 — TV×38 + taquilla×19 contra nóminas×38 a ticket y demanda
    neutros). La ratio nómina/ingresos arranca en 0.70 el grande y 0.31
    el chico y CAE con los años (0.46/0.26 a T+10) porque las medias del
    mundo decaen: la economía real del juego nunca ahoga a nadie.
    Corolario de diseño duro: un estado de caja explícito sería un
    número monótono creciente para todos — mentira contable sin textura.
    La presión hay que MODELARLA, no emerge.
  · **La taquilla comprimida aplana la estratificación**: la capacidad
    de la fórmula (38400-50600) comprime la real documentada en los
    packs (9025 Numancia — 83186 Bernabéu). El ingreso dominante es casi
    plano entre clubes; las nóminas sí se estratifican (curva
    exponencial de marketWage). No se toca nada de esto: es la economía
    del usuario, verificada por smoke-economia-segunda.
  · **El volumen del mercado interior en dinero**: ~11.700-14.700
    internos por verano (display ~590-810 M€ de época — mismo orden de
    magnitud que el mercado español real de la era, arriba; abstracción
    aceptable: incluye todos los movimientos a precio de catálogo
    cuando muchos reales eran libres o cesiones). El precio medio es
    299-316 — apenas por encima del suelo 280: el grueso del mercado son
    jugadores corrientes baratos, como la realidad medida del slice 10.
    Techo medido 475-800 (med 81-87) ≈ 24-40 M€ de época — el tier de
    las grandes estrellas intra-liga (Mendieta 48 M€ 2001); el Figo
    60 M€ (1248 internos) queda fuera de la fórmula plana, coherente con
    el diseño del juego (estrellas en el borde o fuera del alcance).
  · **La asequibilidad contable es inviable — medido**: casi TODOS los
    clubes superan su startBudget de fuerza en un solo verano comprando
    2-3 jugadores a precio de catálogo (Celta gasta 1295 > 744; Oviedo
    840 > 616). Si la caja mandara como restricción dura, el mercado se
    congelaría — el volumen real del fútbol se financia con ventas,
    crédito y varios años de ingresos, no con una bolsa anual. El
    diseño NO puede ser contable sin destruir lo que el slice 10 dejó
    medido.
  · **La dirección del dinero no tiene causalidad económica hoy — el
    hallazgo que justifica el slice**: correlación fuerza↔neto acumulado
    r ≈ −0.03 en 5 veranos (nula). El Oviedo (s52) es comprador neto
    −1885 y el Barcelona (s78) vendedor neto +2550 — al revés de la
    realidad económica. La casación posicional+nivel mueve bien las
    fichas pero el dinero no sigue ninguna lógica visible: el jugador
    ve al Numancia comprar como un grande.
  · **La transformatividad tiene la escala correcta en el juego**: el
    precio medio de venta equivale a 0.32-0.39 de la nómina anual del
    club chico — vender UN jugador corriente paga un tercio de la
    plantilla del Numancia, mientras que para el grande es calderilla.
    La causalidad real del fútbol (el chico vende porque el dinero le
    transforma) TIENE soporte en las magnitudes internas — es la pieza
    que alimenta el sesgo sin contabilidad inventada.

  Medición de los brazos del sesgo (mide-eco-sesgo, composición viva a
  10 años con horizonte de control a 15):
  · **N (control, mercado de serie)**: volumen 38.4/verano, r = −0.03,
    bombazos que suben 3/4.
  · **V (inquietud modulada por la escala del club origen: ×1.6 el
    colista → ×0.55 el grande)**: volumen 43.2, r = −0.27, bombazos 4/4.
  · **C (casación ponderada por la escala del destino en la ruleta de
    los tres más necesitados, peso lineal s−45)**: volumen 39.7,
    r = −0.17, bombazos 3/4.
  · **CV (ambos)**: volumen 42.4/verano — dentro de la banda real
    (30-76) —, **r = −0.44** (la dirección histórica: el Deportivo
    −5625 y el Valencia −880 compradores netos, era Super Depor y los
    che; Numancia +760, Zaragoza +1890, Espanyol +2725 vendedores — y
    el Celta −2055 comprador, que es hasta histórico: el EuroCelta),
    bombazos que suben 4/4 (7/8 a T+15). Salud del mundo intacta o
    mejor que el control a T+10 (minSize 15, POR min 1 contra 0 del
    control — la corrección posicional sobrevive porque la ruleta sigue
    eligiendo solo entre los tres más necesitados). Concentración de
    talento +0.8 de spread sobre el control a T+10 — la gravedad
    económica real, acotada.
  · **Hallazgo lateral documentado (ajeno al slice, deuda del mundo
    base)**: a partir de T+12 la deriva retiradas/hornadas colapsa las
    plantillas más finas (minSize 8→3→1 hacia T+15, demarcaciones
    vacías) de forma IDÉNTICA en todos los brazos, control incluido —
    es el colapso posicional preexistente ya apuntado en el slice 10,
    no lo causa el mercado ni lo empeora el sesgo. Queda como deuda
    viva del tronco mundo-vivo (la regeneración equilibra la media pero
    no la varianza entre clubes).
  · Veredicto de la medición: el sesgo CV es la implementación — la
    evidencia lo sostiene entero.

  Diseño cerrado:

  · **Sin estado de caja explícito — derivación determinista pura**.
    La escala económica de cada club se DERIVA de su plantilla viva en
    cada paso de la composición con la fórmula de export replicada
    (`strengthOfSquad`: media de los 14 mejores ×2 −84, acotada [52, 95])
    — exacta contra el registro en el arranque y co-evolucionante con el
    mundo divergente. Cero estado nuevo en el payload, cero contabilidad
    inventada, determinismo bit a bit intacto (la regla de oro). La
    medición probó que la caja explícita sería monótona creciente para
    todos — no hay nada honesto que contar con ella.
  · **El dinero no restringe — inclina**. El mercado interior mantiene
    íntegra la maquinaria del slice 10 (inquietud, casación por
    necesidad, encaje de nivel, dirección de la estrella, suelos y
    techos) y gana dos sesgos económicos deterministas:
    - *Inquietud modulada por la escala del origen*: el umbral de la
      tirada (16% el corriente, 5% la estrella) se multiplica por
      `fEco(s) = clamp(1.6 − (s−52)·(1.05/28), 0.5, 1.7)` con s la
      fuerza derivada del club — el chico pone más en el mercado
      (escucha ofertas: el dinero le transforma) y el grande retiene a
      los suyos. Probabilístico, nunca una prohibición.
    - *Casación ponderada por la escala del destino*: la elección entre
      los tres más necesitados de la demarcación deja de ser uniforme y
      pasa a una ruleta determinista con peso `max(1, s−45)` por club
      (s52→7, s68→23, s79→34 — el grande gana ~5 veces más que el
      colista, no siempre). La semilla es el hash de siempre recorrido
      sobre los pesos: reproducible bit a bit en node. La necesidad
      posicional sigue mandando en la preselección — la salud medida
      del slice 10 se conserva.
    - La fuerza de cada club se re-deriva en vivo tras cada movimiento
      dentro del propio verano: comprar al crack te hace más grande en
      la misma ventana (determinista — la recomputación es pura).
  · **Los precios entran en las noticias con la gramática única del
    juego**: cada movimiento del verano se tasa en packboot con la MISMA
    fórmula plana del catálogo (base por media + ruido hash por
    identidad, suelo 280 — sin el descuento del director deportivo, que
    es del usuario, no del mercado). Un solo precio de mercado en el
    juego: el usuario contrasta lo que él paga con lo que pagan otros.
    Las noticias individuales del top-3 la llevan («…procedente del
    {from} por {n} millones.») formateada con moneyEraK al sembrar, la
    gramática exacta de los fichajes del usuario. evolution.js sigue sin
    tocar dinero: mueve fichas; packboot las tasa al portarlas — la
    separación limpia de responsabilidades.
  · **La agregada del mercado lleva el volumen total del verano**:
    «{n} jugadores han cambiado de equipo en la Liga moviendo {v}
    millones.» — la cifra que el jugador contrasta con la realidad
    futbolística que conoce. Mismo formato de época.
  · **Qué ve el jugador en v1 — y qué no**: ve precios reales en las
    noticias del mercado interior y el patrón emergente correcto (el
    chico vende, el grande compra — medido r −0.44, no una ley: queda
    variedad honesta). NO ve números de caja rival (no hay pantalla que
    los sostenga — inventarlos sería estado sin consumidor, la mentira
    en reposo del inventario honesto). Las ventas/compras entre la IA y
    el USUARIO no cambian: el catálogo y su economía son los de siempre.
  · **Compatibilidad bit a bit — documentada y justificada**: el sesgo
    cambia la casación, así que el mercado del primer verano ya no es el
    de 37 movimientos documentado en el slice 10 (pasa a 44 con la misma
    semilla). La oráculo de los harnesses ES la evolution.js viva
    reproducida en node — los harnesses cableados contra ella
    (smoke-traspasos 25/25) siguen verdes sin tocarlos porque ambos
    lados del cable derivan del mismo código. El cambio queda
    justificado por la medición de esta misma sección: la dirección
    económica del dinero era nula (r −0.03) y pasa a la histórica
    (r −0.44) con la salud del mundo intacta.
  · **Determinismo total**: las semillas son las de siempre (identidad
    del jugador + año + claves de club) y la fuerza derivada es pura de
    la composición — el mismo mundo vive el mismo mercado con los mismos
    precios, reproducible en node.
  · **Gancho de instrumentación** (ya en evolution.js): `ctx.marketFn`
    — null apaga el mercado del paso, función lo sustituye. Sin uso en
    el juego; es la vía de medición permanente de la línea (los brazos
    de este slice la estrenaron).
  · Lo que NO es v1 (documentado, no implementar): caja explícita de
    clubes IA (la medición la condena: superávit universal monótono),
    quiebra o administración concursal, restricción dura de
    asequibilidad (medido: congela el mercado), negociación o
    puja entre clubes, ventas del usuario a clubes IA (no existe la vía
    en el juego), precios diferenciados comprador/vendedor, cesiones,
    economía degradada de Segunda para clubes IA (los descendidos salen
    de la composición — no hay Segunda simulada para ellos), efecto del
    dinero en el mercado de invierno (no existe), ligas extranjeras.
  · Límites honestos conocidos: el sesgo usa fuerza deportiva como
    proxy de escala económica (abstracción — el Barcelona en crisis
    sigue siendo rico en la realidad, pero en el mundo comprimido del
    juego la fuerza es la única verdad disponible y es la que escala la
    economía del propio usuario); el colapso estructural a T+12+ es
    deuda preexistente del mundo base ajena a este slice; el volumen en
    display queda por encima del gasto real español de la era (mismo
    orden de magnitud — abstracción aceptable, la fórmula tasa todos los
    movimientos y la realidad tenía libres y cesiones).

  IMPLEMENTADO Y VERIFICADO (2026-12-13 noche, commit en esta tanda):
  el sesgo CV vive en `transferMarket` de evolution.js tal cual el
  diseño — `strengthOfSquad` exportado (la fórmula de export replicada,
  exacta contra el registro en los 20 clubes de la semilla), inquietud
  modulada por la escala del origen con `fEco`, ruleta ponderada por la
  escala del destino con peso `s−45` entre los tres más necesitados y
  re-derivación en vivo de la escala tras cada movimiento. El mercado
  del primer verano reproduce bit a bit el brazo CV medido: 44 y 41
  movimientos en los dos primeros veranos. La tasación vive en packboot
  con la fórmula plana extraída a gramática única de módulo
  (`marketPriceFlat` — la misma del catálogo del usuario): el payload
  porta top-3 con precio, count y volume total del verano; league.js
  siembra la agregada con «…moviendo {v} millones.» y las individuales
  con «…por {p} millones.» formateadas a época con moneyEraK al sembrar
  (fallback honesto a las plantillas sin precio para payloads legados),
  3 plantillas nuevas × 8 idiomas. Harness propio
  tools/visual/smoke-economia-ia.mjs — 26/26 PASS, 0 errores JS — en dos
  secciones: A) mecanismo en node (calibración de la escala 20/20
  exacta, cero suma exacta del dinero, r fuerza↔neto −0.42 en 5 veranos
  de composición viva — la dirección histórica contra el −0.03 del
  control —, tercil fuerte comprador neto −4290, tercil débil vendedor
  +410, los débiles ponen 2.1× más en el mercado que los grandes,
  volumen dentro de la banda real); B) cableado end-to-end (control
  negativo del arranque, count/volume/precios del top EXACTOS contra la
  oráculo en node en T+1 Y en T+2, agregada con la cifra y el volumen
  formateado a época computado con la fórmula del juego en el propio
  evaluate, individuales tasadas con las cifras exactas de la oráculo,
  bombazo solo con med≥80, i18n vivo en alemán). HALLAZGO de regresión
  documentado: smoke-contratos llevaba roto desde el trasplante DeepSeek
  de la alineación (945a09f, sesión de pantallas — el contrato
  A.SQUAD.starters/bench/uncalled desapareció del iframe y el harness
  reventaba en excepción, ajeno a esta pieza); reparado al contrato
  post-trasplante (PL keyed por id de página, cada entrada con su campo
  contract) — vuelve a PASS TOTAL. Regresión entera en verde tras la
  pieza: traspasos, entretemporada 13/13, entretemporada-cantera 24/24,
  entretemporada-multiple 25/25, entretemporada-ascensos 40/40,
  cantera-regen 24/24, continuidad 31/31, economia-segunda 25/25,
  contratos, mercado 51/51, grabación, filial, retro, npm test 18/18,
  build, huérfanas i18n 0.

- **Slice 12 — Evolución de medias por rendimiento** (la pieza 1 del
  tronco del relevo: la curva FIFA manda sola y el rendimiento de la
  temporada jugada no alimenta nada). MEDICIÓN PRIMERO ejecutada
  (2026-12-13 noche II) con el instrumento versionado
  `tools/visual/mide-medias-rendimiento.mjs` — tres bloques de medida
  más el inventario honesto de señales — y DISEÑO CERRADO documentado
  aquí ANTES de implementar. La implementación queda para la siguiente
  tanda de la línea (tanda completa legítima de medición+diseño, según
  el protocolo del tronco).

  Inventario honesto de señales (verificado en league.js/packboot.js):
  · **Plantilla del usuario — señal rica, Liga y copas**: S.stats[id]
    lleva pj, mj (minutos: titulares 90, expulsados menos; NO hay
    sustituciones en partido — la rotación es de once entre jornadas,
    así que los minutos son esencialmente «cuánto te usa el míster»),
    goles, tiros, pases, entradas, paradas, tarjetas. S.ratings[id]
    agrega la nota de prensa de cada partido (entero 1-10) en
    {n, sum, last, best, worst} — la media de la temporada es
    computable (sum/n). La nota nace del perfil de rendimiento del
    partido (5.7 + núcleo de atributos + resultado + goles×1.25 + …)
    más ruido humano ±0.9: es la lectura pública del rendimiento, no el
    rendimiento puro — y eso la hace más honesta, no menos, para el
    relato («la prensa te puso un 6.8 de media»).
  · **Rivales — señal pobre, solo Liga**: S.pstats['equipo|corto']
    lleva GOLES y nada más (sin qid, sin minutos, sin notas; la clave
    es el short displayName'd); S.kstats lleva pj/gc de porteros. La
    atribución de goles es un sorteo ponderado posición×media — ruido
    por construcción. Las copas no alimentan nada rival (se simulan
    solo alrededor del usuario).
  · **Nada cruza el verano hoy**: S se reconstruye en cada arranque y
    continueSeason no recibe ningún dato de rendimiento. La única vía
    de rendimiento que ya alimenta algo es el entrenamiento semanal del
    usuario (mueve params y ocasionalmente med en temporada, y esa
    media base viaja en rp.med a la conciliación) — pero eso es trabajo
    dirigido por el míster, no rendimiento en partido.

  Medición A — la curva hoy (un paso anual sobre la semilla 2000/01,
  mercado apagado por el gancho de instrumentación):
  · CRECIMIENTO (139 jugadores): delta medio +2.94, casi nadie plano
    (2%). Los ≤21 suben +3.33 de media — a 5 años son ~+17 por pura
    curva sin que nada de lo jugado intervenga.
  · PRIME (238): 61% de años planos (delta 0), el resto +1 — el grueso
    del mundo envejece en bloque congelado.
  · DECLIVE (30): −1..−3 determinista por hash, sin excepción.
  · La textura intra-tramo de la curva existe pero es pequeña (std ~1
    en jóvenes por la dispersión hash 2-4, std ~0.4 en prime) y FIJA
    por identidad: el mismo jugador sube lo mismo todas las carreras.

  Medición C — ruido entre rendimiento simulado y curva (Monte Carlo
  N=300 temporadas replicando el modelo exacto del motor: lambdas por
  fuerza, poisson acotado, atribución ponderada pos×med):
  · corr(goles, delta de la curva) = 0.00 — la curva ignora el
    rendimiento por construcción: cuantificado.
  · corr(propensión real del jugador, goles) = 0.76 — pero casi toda
    esa señal es la POSICIÓN (los delanteros marcan por construcción);
    dentro de la demarcación los pesos apenas difieren por media, así
    que la varianza de goles dentro de posición es mayoritariamente
    azar del sorteo.
  · Volatilidad pura: un delantero medio (med 74) oscila 3-9 goles por
    temporada (p10-p90) sin que cambie nada — la modulación lineal sería
    amplificar ruido; el diseño exige umbrales y magnitudes pequeñas.
  · Contradicciones curva↔rendimiento hoy (inevitables): el 21% de los
    jugadores en declive con temporada top (quintil alto de goles de su
    demarcación) pierde media igualmente; el 27% de los crecientes ≤23
    sin señal alguna (quintil bajo) sube +2/+3 igualmente.
  · corr(media FIFA, goles) = 0.28 — el peligro rico-se-hace-más-rico
    existe pero es moderado: la dependencia del peso en la media es
    débil (0.6+med/100); aun así exige medir el bucle en los brazos.
  · Escala visible: el máximo goleador medio de la liga ronda 10.7
    goles/temporada — los umbrales deben ser RELATIVOS a la temporada
    simulada (cuantiles por demarcación), nunca absolutos de la realidad.
  · Lectura de diseño que la medición sostiene: los goles no son un
    estimador ruidoso de una verdad oculta — SON la verdad de ese mundo
    simulado (la crónica, el Pichichi y las noticias lo proclaman). Que
    la evolución responda a ellos es causalidad honesta dentro de la
    ficción; el ruido solo acota la magnitud de la respuesta.

  Medición D — la banda honesta REAL (24853 pares jugador-temporada
  consecutivos con medición DIRECTA sofifa en ambos años — el 77% de
  los 32345 pares de las cinco grandes ligas, 27 temporadas cada una;
  los extrapolados sofifa_curva se excluyen por circularidad):
  · Delta real año a año por tramo: ≤21 media +2.88 std 3.63 (p10 −1,
    p90 +8); 22-24 media +1.26 std 2.81; 25-27 media +0.50 std 2.47;
    28-30 media +0.02 std 2.41 (p10 −3, p90 +3); 31-33 media −0.28
    std 2.43; 34+ media −0.52 std 2.33.
  · Residual real−curva del juego: global media −0.08, std 2.83,
    p10 −3 / p90 +3 — el 53% de los jugadores reales se desvía ≥2 de lo
    que nuestra curva produce y el 31% ≥3. La realidad tiene una
    dispersión que la curva determinista no captura: esa dispersión es
    en gran parte rendimiento, y el hueco es exactamente el que este
    slice puede llenar con honestidad.
  · Por fases: residual CRECIMIENTO media −0.79 (la curva sobreestima
    el crecimiento medio — muchos jóvenes reales se estancan), DECLIVE
    media +1.57 (la curva decreta el declive demasiado rápido — muchos
    veteranos reales aguantan o incluso mejoran). Hallazgo documentado
    para la línea: NO se recalibra la curva en este slice (es el diseño
    del slice 1 y moverlo rompería todo lo verificado); la modulación
    por rendimiento corrige de facto parte de ese sesgo en la dirección
    correcta — el que rinde aguanta, el que no rinde se estanca.
  · Brotes reales documentados: Hamšík 61→81 (19 años), Vargas 60→80
    (23), Giovinco 60→79 (20). Caídas: Rubén Castro 76→64 (24), Shaun
    Bartlett 77→62 (31). OJO de lectura honesta: los saltos de +15/+20
    en un año son en parte artefacto de cobertura SoFIFA (el jugador
    aparece en el radar al explotar) — la banda accionable no son los
    extremos sino la dispersión robusta: ±2-3 alrededor de la curva.

  Diseño cerrado:

  · **La curva manda; el rendimiento modula**. El ajuste es un entero
    acotado que se SUMA al delta de la curva, nunca lo sustituye ni
    cambia su signo base salvo en el borde honesto del estancamiento.
    Bandas cerradas con la evidencia del bloque D (la dispersión real
    robusta es ±2-3; la mitad de los jugadores reales vive dentro de
    ±1): temporada corriente ajuste 0 (el grueso — la curva sola, como
    hoy), temporada destacada +1, temporada excelente +2 (rarísima,
    solo con señal fuerte repetida o extremadamente alta), temporada
    pobre −1, desastre −2. El ajuste nunca lleva el total anual fuera
    de [−4, +5] en el paso de verano (cap documentado: los brotes
    reales de verdad viven en +4/+5 sin contar artefactos) y
    potencial_max sigue siendo el techo duro de siempre. En DECLIVE el
    ajuste positivo puede llegar a dejar el total en 0 (el veterano que
    aguanta — residual real +1.57), nunca convertirlo en crecimiento
    neto más allá de +1; en CRECIMIENTO el ajuste negativo puede
    dejar el total en 0 (el estancamiento — residual real −0.79), nunca
    hacer perder media a un joven por una mala temporada (los jóvenes
    reales no pierden media por falta de minutos: pierden por lesiones
    graves o caídas de nivel sostenidas, que el juego no modela en v1).
  · **Señal de los rivales: goles de Liga relativos a la demarcación y
    a la temporada, más ratio de porteros**. Umbrales por cuantiles
    dentro de la propia temporada simulada (autoadaptativos a la escala
    de goles del mundo — medida: el máximo medio ronda 10.7): destacado
    ≈ quintil alto de goles de su demarcación con mínimo de goles
    absoluto honesto (un defensa con 5 goles es temporada top; un
    delantero con 5 no); pobre solo para demarcaciones de ataque en el
    quintil bajo (un defensa sin goles NO es señal — es lo normal: sin
    señal no hay ajuste, regla de honestidad). Porteros: ratio gc/pj
    contra la media de la liga con el mínimo de partidos del Zamora.
    Parámetros exactos (cuantiles y mínimos) se cierran con la medición
    de brazos en la tanda de implementación — el instrumento prototipa
    la modulación sobre la composición viva y mide salud del mundo a
    T+10: inflación de medias (techo: la media de la liga no puede
    derivar más de ±1 contra el control), dispersión resultante contra
    la banda real medida (std objetivo ~1.5-2.5 en prime — hoy es ~0.4,
    la realidad 2.4), bucle rico-más-rico (correlación med↔goles no
    puede crecer respecto al control) y concentración de talento.
  · **Señal del usuario: rica y multidimensional**. Minutos (share de
    pj sobre las jornadas — «cuánto te usa el míster»), media de prensa
    de la temporada (ratings sum/n con n mínimo de partidos) y goles.
    Reglas de la casa: en CRECIMIENTO los minutos son la palanca
    principal — la perla que juega crece más rápido y la que no juega
    se estanca (el what-if más sentido del PCF: las hornadas se hacen
    en el campo, no en el banquillo); en PRIME/DECLIVE manda la nota de
    prensa relativa a la plantilla (autoadaptativa a la fuerza del
    equipo — el 6.4 del Numancia vale lo que el 6.4 del Madrid). Sin
    mínimo de partidos no hay ajuste en ningún caso (la lesión larga no
    es una mala temporada: es no-temporada — regla de honestidad).
  · **Determinismo bit a bit — la arquitectura de la memoria de
    rendimiento**. La composición recompone n pasos desde la semilla en
    cada transición, así que el rendimiento de las temporadas ya
    cerradas es un INPUT irrecuperable por recomputación (depende de lo
    que el jugador jugó) — viaja en el payload como memoria incremental
    de carrera, exactamente el patrón de `comp` del slice 3: digest
    compacto por temporada { año: entradas }, cosechado en la
    transición DESPUÉS de cerrada la temporada (app.js lo extrae de
    L.state.pstats/kstats con resolución exacta contra leaguePlayers —
    las mismas cadenas short por construcción — y lo entrega a
    continueSeason; la composición lo consume paso a paso por año).
    Clave club|short: dentro de evolveStep la modulación muerde en el
    envejecimiento, ANTES del mercado — el jugador aún está en el club
    de la temporada jugada; la resolución reproduce la gramática de
    shortName/colisiones del motor y las entradas ambiguas se caen
    honestas (sin señal, sin ajuste). Tamaño acotado: solo entradas con
    señal (goles > 0 o porteros con pj suficiente) — del orden de
    centenares de entradas pequeñas por temporada, y el digest se puede
    podar a lo que la modulación consume (quintiles altos/bajos).
    La plantilla del usuario NO necesita memoria: su conciliación se
    aplica una sola vez al final con las stats ricas de la temporada
    que acaba de cerrarse y el efecto queda horneado en rp.med, que ya
    viaja en el runtime — como el entrenamiento del slice 8. La oráculo
    en node sigue reproduciendo el mundo bit a bit: el digest es un
    input más de evolvePack (por opts/ctx) y los harnesses lo extraen
    del juego vivo por evaluate antes de la transición — la misma
    gramática de siempre con una entrada más. Carreras legadas sin
    digest: degradación honesta a curva pura (exactamente el
    comportamiento de hoy — nada se rompe, nada se inventa).
  · **Orden dentro del paso y efectos cruzados**: envejecer con
    modulación → retirar → debutar → mercado interior (inalterado).
    La economía viva del slice 11 NO se toca: strengthOfSquad se
    re-deriva de las plantillas tras la evolución como siempre, así que
    la modulación fluye a la escala económica de forma natural — el
    crack que explota por rendimiento hace más grande a su club, la
    causalidad correcta sin ningún bucle (el mercado no alimenta la
    modulación del mismo verano: los goles son de la temporada cerrada,
    los traspasos del verano posterior).
  · **Qué ve el jugador en v1**: su canterano titular crece más que el
    suplente; el veterano que le rinde aguanta un año más; el Pichichi
    rival de la temporada mejora algo más de lo que la curva decía —
    noticias de verano de brote/estancamiento solo en los casos
    excepcionales (±2), con la gramática factual de la casa; el grueso
    silencioso se nota en las medias del mercado y de la base de datos.
    Lo que NO es v1 (documentado, no implementar): modulación de
    potencial_max (el techo no se mueve por rendimiento — solo la
    velocidad de crucero), cesiones como vía de minutos para el ≤21 sin
    hueco (deuda del tronco), señal de asistencias/valoración para
    rivales (no existe en el motor — ampliar la simulación rival es
    otra línea), modulación de clubes fuera de la división del usuario
    (fuera de la división jugada no hay temporada simulada: degradación
    honesta a curva pura, incluida la Primera cuando el usuario está en
    Segunda — sus clubes viven la abstracción de siempre), sintéticos
    de ascensos (su evolución incremental es la del slice 3), noticias
    individuales para cada ajuste ±1 (ruido informativo — solo los ±2
    son noticia).
  · **Compatibilidad con los harnesses cableados**: la oráculo ES la
    evolution.js viva reproducida en node — los harnesses de la
    batería se actualizan en la tanda de implementación para extraer el
    digest del juego vivo y alimentar la oráculo con él; los que no
    verifican medias post-transición no se tocan. Compatibilidad de
    arranque intacta: la primera temporada de cualquier carrera es
    indistinguible de hoy hasta el primer verano.
  · **Límites honestos conocidos**: la señal rival es ruidosa dentro de
    demarcación (los umbrales por cuantiles convierten parte del azar
    del sorteo en destino — aceptado porque el sorteo ES la verdad del
    mundo simulado, y las magnitudes pequeñas acotan el error; el bucle
    rico-más-rico se mide en los brazos y se descarta si crece);
    los quintiles se computan sobre los que tienen señal, así que las
    demarcaciones con pocos goles reparten pocos ajustes — textura, no
    ley; la modulación es por UNA temporada — las rachas sostenidas se
    acumulan por pasos anuales, que es como el fútbol real construye
    los brotes.

  MEDICIÓN DE BRAZOS EJECUTADA Y PARÁMETROS CERRADOS (2026-12-12 tarde
  III, instrumento versionado `tools/visual/mide-medias-brazos.mjs` —
  reejecutable con `node tools/visual/mide-medias-brazos.mjs [N]`):
  bucle acoplado T+10 sobre la evolution.js VIVA en node (simular la
  temporada con el modelo exacto de league.js replicado → digest →
  evolveStep real con mercado interior activo + modulación post-hoc
  exacta en medias → repetir diez años), N=40 réplicas por brazo con
  medidas PAREADAS por semilla de temporada (los partidos son idénticos
  entre brazos — solo cambia la atribución cuando las plantillas
  divergen—, así que las diferencias brazo−control son casi puramente
  la modulación). Escenario limpio documentado: liga cerrada de los 20
  reales, sin usuario, sin rotación de ascensos; el duplicado
  preexistente Q10547163 excluido del digest.

  Hallazgos de la medición que han mandado en el cierre:

  · **El quintil bajo ingenuo es inhonesto por construcción** (brazo q5
    medido y descartado): la atribución reparte goles entre TODA la
    plantilla sin titularidad, así que el quintil bajo está poblado de
    suplentes sin minutos, no de titulares que rinden mal — el 31% de
    los medios y el 28% de los delanteros recibían −1 cada año, doble
    castigo al pobre (corr(med, ajuste) = 0.29, depresión diferencial
    de MED −0.54, inflación de liga negativa). La ficción misma lo
    condena: no jugar no es una mala temporada — es no-temporada, la
    misma regla de honestidad que la señal del usuario. La guarda de
    expectativa lo corrige con datos: la sequía solo es señal en el
    jugador con media ≥ mediana de su demarcación (titular de la
    ficción por su peso en el pool); con ella los negativos caen al
    8.6% honesto, corr(med, ajuste) a 0.11 y la inflación diferencial
    se equilibra.
  · **Los porteros quedan FUERA de la modulación rival** — evidencia
    directa: corr(ratio gc/pj, fuerza estática del club) = −0.91, ratio
    medio en grandes 0.67 vs 1.66 en chicos. La señal es propiedad del
    equipo, nunca del portero; modularla sería rico-más-rico puro. Los
    porteros rivales evolucionan por curva pura (como hoy).
  · **La banda de dispersión 1.5-2.5 del diseño era inalcanzable** con
    la gramática honesta — veredicto de recalibración documentado: con
    ajustes enteros acotados donde el grueso queda en 0, la std máxima
    en prime es ~0.7 aunque la cobertura se triplique (analítico: hacer
    falta que casi todos los primes recibieran ±1 cada año para llegar
    a 1.5 — eso ya no sería «el grueso silencioso»). La realidad 2.4
    incluye causas ausentes del modelo (lesiones, cambios de club/rol,
    minutos) y el ruido editorial de las reevaluaciones FIFA. Lo que el
    slice aporta es CAUSALIDAD — la crónica de la temporada alimenta la
    evolución — no varianza por varianza: la std prime sube de 0.45 a
    0.68 (+50% de textura real donde antes no había ninguna). El hueco
    restante queda documentado como deuda de la línea (vía futura:
    señal rival más rica si algún día la simulación rival crece).
  · **El bucle rico-más-rico no crece** — medida decisiva: diff pareada
    de corr(med, goles) DEL a T+10 = −0.01±0.01 en ambos brazos con
    guarda. El cortafuegos es el techo pot: los que marcan mucho ya
    están cerca de su techo y el ajuste no los aleja más; los que
    muerden son los medios, comprimiendo la distribución en vez de
    inflarla.
  · **Coste medido de concentración**: +0.07 en el share de cracks
    med≥80 en los 4 clubes más fuertes (base control 0.74 → 0.81 a
    T+10) y std entre clubes 3.79 → 3.92. Es causalidad correcta del
    mundo (los jugadores de equipos ganadores rinden más — también en
    la realidad las medias FIFA lo reflejan) pero acentúa levemente el
    colapso estructural preexistente, que es deuda viva de otro slice.
    Acotado y aceptado.
  · **Salud posicional intacta**: minSize ~19 como el control; clubes
    con <2 porteros 3.0 → 4.3 (cosmético — el FLOOR=1 del mercado
    siempre garantiza uno; el ruido de medias mueve algún portero más).
  · **Inflación de liga amortiguada**: +0.18±0.00 a T+10 (techo ±1),
    con pendiente decreciente — el techo pot frena los positivos a
    medida que el mundo madura. La trayectoria es estable, no explosiva.

  PARÁMETROS EXACTOS CERRADOS (brazo q5x — el decil apretado d9x también
  pasaba los criterios pero con menos textura visible: std prime 0.61,
  el grueso 83%; el quintil con guarda maximiza la causalidad visible
  dentro de todos los techos):

  · **Digest rival** por temporada, jugadores de campo de la liga viva.
    Umbrales autoadaptativos por demarcación computados sobre TODA la
    población de la demarcación de la temporada simulada (ceros
    incluidos — el cero del delantero titular es señal; en DEF los
    mínimos absolutos absorben la diferencia, verificado):
    · destacado (+1): goles ≥ max(p80, mínimo) — mínimos DEF 3, MED 4,
      DEL 7 (en la escala medida de la liga el p80 efectivo manda en
      MED/DEL — hi ≈ 5/8-9 — y el mínimo manda en DEF: son el suelo de
      honestidad para temporadas anómalas, no la regla);
    · excelente (+2): goles ≥ max(p97, mínimo) — mínimos DEF 5, MED 7,
      DEL 11. Rarísimo por construcción: 2.3% medido (el Pichichi y
      poco más);
    · pobre (−1): solo MED/DEL con goles ≤ p20 de la demarcación Y
      media ≥ mediana de la demarcación viva (guarda de expectativa —
      autoadaptativa como los umbrales). Sin ajuste negativo en DEF:
      un defensa sin goles es lo normal, no señal;
    · sin desastre (−2) en rivales: la señal de goles es demasiado
      ruidosa para el veredicto extremo — el suelo rival es −1; el −2
      queda reservado a la señal rica del usuario (minutos + prensa +
      goles);
    · porteros fuera de la modulación rival (evidencia del sesgo de
      equipo documentada arriba);
    · textura resultante medida: +2 2.3% | +1 16.7% | 0 72.4% (el
      grueso — la curva sola, como pedía el diseño) | −1 8.6%;
      positivos por demarcación DEF 6.5% / MED 25% / DEL 25% — la
      asimetría de DEF es el límite honesto de la señal (los defensas
      no tienen otra evidencia rival que los goles: ya documentado).
  · Las reglas del paso quedan como el diseño las cerró: ajuste entero
    sumado al delta de la curva, cap total anual [−4,+5], pot techo
    duro, suelo 0 en CRECIMIENTO, techo +1 en DECLIVE.
  · Nota de implementación verificada al cerrar: los shorts de
    leaguePlayers son únicos dentro de cada club por construcción
    (resolveShortClashes de packboot pasa los colisionados al nombre
    completo), así que la resolución club|short → jugador del pack es
    exacta con la gramática del motor reproducida sobre los nombres
    raw; las únicas caídas honestas serán las de los shorts que no
    reconcilien (jugadores vendidos por el usuario a mitad, legados) —
    sin señal, sin ajuste.

  La implementación sigue este cierre al pie de la letra: digest con
  estos cuantiles/mínimos/guardas en la cosecha de la transición,
  modulación dentro de evolvePlayer (medStep modulado por el ctx del
  paso — NO post-hoc: en producción el ajuste entra en el dm que
  alimenta evolveParams, exactamente como la medición lo aproximó),
  memoria en payload por el patrón comp.

  IMPLEMENTADO Y VERIFICADO (2026-12-13 noche II — smoke propio
  tools/visual/smoke-medias-rendimiento.mjs 45/45, cableados
  actualizados y verdes: traspasos 27/27, economia-ia 26/26,
  entretemporada-multiple 25/25, mercado 51/51; smoke-entretemporada
  13/13):

  · **El paso modulado** (evolution.js): evolvePlayer(p, pos, adj)
    acepta el ajuste entero y lo suma al delta de la curva en el dm que
    alimenta evolveParams — NO post-hoc. Cap total anual [−4,+5],
    potencial_max techo duro, suelo 0 en CRECIMIENTO (el estancamiento
    es el borde honesto), techo +1 en DECLIVE. Sin adj todo es bit a
    bit la curva de siempre (control permanente del harness). El paso
    de año k de la composición consume el digest del año que le
    corresponde (evolveStep resuelve club|short → jugador del pack con
    la gramática shortName, que ahora vive en evolution.js como verdad
    única — packboot delega: una sola gramática para el juego y las
    oráculos en node; las claves que no reconcilian se caen honestas).
  · **La cosecha** (packboot.cosecharRendimiento): vive ENTERA en la
    transición sin tocar app.js — league.js expone su estado vivo y
    packboot es quien orquesta. Las funciones puras rivalDigest y
    userAdjustments de evolution.js computan los ajustes: cuantiles
    interpolados (la misma matemática exacta del instrumento de
    medición) sobre TODA la población de la división jugada incluido
    el usuario (la autoadaptación es honesta — la liga que se jugó lo
    incluye), ausencia en pstats como 0 goles, sintéticos de ascensos
    dentro de la población si están en la liga (sus entradas son
    inertes: su evolución va por otra vía, documentado). Digest
    compacto: solo ajustes ≠ 0 — medido ~90-100 entradas por temporada
    en la era 2000.
  · **La memoria** (payload.mdigest): { añoDePaso: entradas }, patrón
    comp del slice 3, verificado bit a bit — el digest que el juego
    guarda es EXACTAMENTE el que la oráculo computa con las mismas
    entradas extraídas por evaluate. Carreras legadas sin mdigest:
    curva pura exacta, verificado en el control negativo del arranque
    y en el harness propio (firma completa del mundo sin digests ==
    firma de siempre).
  · **La señal rica del usuario** (userAdjustments — decisiones de
    diseño cerradas en esta implementación, con las mismas caps y
    bandas que el digest rival; la medición de brazos era rival):
    · mínimo de partidos para la señal de RENDIMIENTO (prensa/goles):
      pj ≥ max(4, ceil(jornadas × 0.2)) — sin él no hay juicio: la
      lesión larga es no-temporada, no fracaso;
    · CRECIMIENTO (≤23): mandan los minutos — share pj/jornadas. La
      escalera es causalidad de desarrollo, no veredicto de
      rendimiento, así que muerde incluso sin el mínimo: un año en
      blanco frena al joven en la realidad igual que aquí (y el suelo
      0 del paso garantiza que nunca PIERDE media por ello):
      share ≥ 0.55 → +1 (+2 si prensa relativa ≥ +0.5 o goles de
      excelencia de la demarcación — la explosión con evidencia,
      rarísima); 0.30-0.55 → 0 (rotación: la curva sola);
      0.10-0.30 → −1; < 0.10 → −2 (año en blanco);
    · PRIME/DECLIVE: manda la nota de prensa relativa a la plantilla
      (autoadaptativa a la fuerza del equipo — el 6.4 del Numancia
      vale lo que el 6.4 del Madrid), con el mínimo de partidos:
      notaRel ≥ +0.9 → +2, ≥ +0.4 → +1, ≤ −0.4 → −1, ≤ −0.9 → −2.
      Goles como modificador: excelencia sube un paso; sequía total en
      MED/DEL con nota negativa baja un paso. Cap final [−2,+2];
    · **el −2 (desastre) SOLO existe en la señal rica** — decisión
      documentada: la evidencia lo sostiene porque prensa y números
      están de acuerdo con minutos suficientes (la nota relativa es
      lectura individual directa, no el proxy ruidoso de los goles);
      en el digest rival no existe (el suelo rival es −1 por diseño);
    · porteros del usuario SÍ modulados aquí: la nota de prensa es
      lectura individual, no la señal gc/pj contaminada del equipo que
      vetó a los porteros rivales;
    · sin prensa agregada en toda la plantilla (saves legados):
      degradación honesta — solo hablan los goles objetivos;
    · el efecto queda horneado en rp.med sin memoria nueva, aplicado
      una sola vez en la conciliación (userAdj por id de runtime) —
      como el entrenamiento del slice 8.
  · **Noticias de verano ±2** (packboot + league.js + i18n): solo los
    excepcionales — el grueso silencioso se nota en las medias del
    mercado y de la base de datos. Rivales: solo brotes +2 (el suelo
    rival es −1). Usuario: brote y estancamiento. Resolución del nombre
    contra el mundo COMPUESTO (si el mercado lo movió este verano se
    busca en toda la liga; si se retiró, la retirada ya lo cuenta —
    caídas honestas sin noticia). Gramática factual de la casa,
    categoría Liga para rivales y Club para los tuyos, traducidas a
    los 7 idiomas del patrón del slice 11; huérfanas i18n SIN
    HALLAZGOS (incluida la de «Dorsales», cerrada de paso — venía del
    trasplante de pantallas).
  · **Verificaciones del harness propio** (45 PASS): umbrales exactos
    del digest en población sintética controlada a mano (p80/p97/p20
    interpolados, mínimos, guarda de expectativa en los dos sentidos,
    porteros fuera, usuario fuera del digest); escalera de la señal
    rica caso a caso; caps del paso; control negativo bit a bit;
    composición cableada con digest vivo — el multiset (pos,med) de
    CADA club reproduce la oráculo alimentada con el digest extraído
    por evaluate, y NO reproduce la curva pura (15 de 16 clubes
    difieren — la modulación muerde de verdad); señal rica end-to-end
    con cirugía de stats (Casillas titular +5 vs Pavón en blanco +2
    sobre la semilla, ambos EXACTOS contra la oráculo); noticias ±2 en
    payload y diario; i18n vivo.
  · **Invarianzas descubiertas al cablear** (verificadas con digest
    extremo sintético ±2 en toda la población): los conteos de debuts
    de la regeneración de cantera son estructuralmente invariantes al
    digest (dependen de edades y debut_years, no de medias) —
    smoke-cantera-regen NO necesita digest en su oráculo.
  · **Deuda documentada del slice**: la señal rica usa la edad
    runtime para la rama CRECIMIENTO y la fase se reevalúa por edad
    dentro del paso — el borde de 24 años puede diferir una temporada
    de la fase almacenada (cosmético, documentado). Los jugadores
    vendidos por el usuario a mitad de temporada caen honestos (su
    rendimiento parcial no modula — no hay resolución posible en v1).
    La dispersión prime queda en ~0.68 std como midió el cierre — el
    hueco hasta la realidad 2.4 es deuda de la línea (señal rival más
    rica si la simulación rival crece algún día).

- **Deuda de cesiones — MEDICIÓN EJECUTADA Y DISEÑO CERRADO**
  (2026-12-14, la deuda del slice 10: «cesiones — la vía real de los
  ≤21», elegida de la cola viva del tronco). MEDICIÓN PRIMERO ejecutada
  con el instrumento versionado `tools/visual/mide-cesiones.mjs`
  (orquestador: bloques B/C/D en node sobre la evolution.js viva) más
  `tools/visual/mide-cesiones-real.py` (bloque A: evidencia directa de
  la SQLite — la tabla `trayectoria` lleva flag `cesion` y partidos de
  liga por etapa: no hay que inferir nada, la realidad está escrita).
  DISEÑO CERRADO documentado aquí ANTES de implementar — la
  implementación queda para la siguiente tanda de la línea, según el
  protocolo del tronco.

  Inventario honesto (verificado en el código):
  · **No existe nada**: ni un movimiento temporal entre clubes, ni una
    vía de minutos para la perla que no cabe en el once, ni oferta
    alguna sobre jugadores del usuario (documentado en el slice 10 como
    no-v1). El mercado interior protege a los ≤21 de la venta — sin
    cesiones, la perla de 19 años sin hueco solo puede pudrirse en el
    banquillo: exactamente la mentira que el slice 10 anticipó.
  · **La escalera de minutos del slice 12 la creó sin querer como la
    presión que la cesión ventila**: el jugador del usuario en banda
    vacío acumula −2 por verano (año en blanco); en 3 veranos de
    banquillo profundo una perla renuncia a ~+6/+9 de su curva FIFA.
    Hoy no hay respuesta posible a esa presión — ni para el usuario ni
    para el mundo.
  · **El digest rival no castiga el banquillo** (la señal rica de
    minutos es solo del usuario): el joven rival invisible simplemente
    no tiene señal y sigue la curva pura. La cesión IA no es un escape
    de penalización — es lo que en la realidad: la vía de VISIBILIDAD
    que convierte stock de banquillo en jugadores que juegan, marcan y
    modulan. Honestidad de diseño: no inventar una penalización rival
    para justificarla.
  · **La cesión es irreconciliable con la recomputación si no vive en
    evolveStep** — la misma razón que los traspasos del slice 10: la
    composición recompone n pasos cada verano y la cesión cambia la
    plantilla donde el jugador pasa la temporada (su digest, sus goles,
    su visibilidad). Vive dentro del paso o no existe.

  Medición A — la evidencia real (511395 etapas de trayectoria, 101922
  de cesión de 42222 jugadores; semántica verificada: la cesión
  «2001-2002» es UNA temporada, duración = max(1, y1−y0); propietario
  inferido por la etapa no-cesión del mismo jugador con mayor solape):
  · **La cesión es el pan del fútbol, no la excepción**: el 64.7% de
    TODOS los futbolistas con trayectoria fueron cedidos alguna vez.
    En los arranques de etapa a los 20-21 años, el 40% son cesiones
    (vs traspasos y salidas juntos) — a los ≤19 el 38%, a los 22-23
    el 31%, a los 27+ solo el 11%. La cesión es el movimiento del
    jugador joven por definición.
  · **Edad**: al arrancar la cesión, ≤21 el 38.5%, ≤23 el 60.2%,
    mediana 22 — la banda del diseño es la mayoritaria de la realidad.
  · **Duración**: corta de invierno 53% | 1 temporada 43.2% | 2
    temporadas 3.1%. El juego no tiene mercado de invierno (deuda
    documentada del tronco): la cesión de UNA temporada de verano es la
    unidad honesta que el juego puede tener — y es la dominante entre
    las largas.
  · **Minutos — la prueba de que la cesión ES la vía**: mediana 13
    partidos de liga por temporada cedido (p25 6, p75 22) contra 3.3
    por año en el club padre (pareado ≤23, n=43188 — y la comparación
    es conservadora, la etapa del padre incluye años sin cesión). El
    67% multiplica sus minutos en la cesión. Share de la mediana sobre
    38 jornadas ≈ 0.34 — banda rotación de la escalera del slice 12;
    el cuartil alto (22 partidos, share 0.58) llega al escalón +1.
  · **Desenlace**: vuelta al propietario 55.3% | conversión a traspaso
    12.1% | otro fin 32.6%. La vuelta es lo normal — la cesión no es
    una venta encubierta.
  · **Dirección (era 2005-2014, volumen joven ≤23)**: 33.8 cesiones
    jóvenes dadas por clubes de La Liga por verano; de ellas
    intra-La-Liga 28% (≈9-10/verano — la banda de volumen de referencia
    del diseño), otra primera 20%, fuera del censo 52% (Segunda y
    divisiones sin cobertura — la mayoría de la realidad, que el juego
    sin Segunda no puede tener en v1). OJO de era: en 1995-2004 el
    volumen joven era 10.1/verano en total (≈3 intra-liga) — la cesión
    masiva es textura de la era moderna (A8: ratio 4.18 entre
    2000-2004 y 2015-2019). El mundo compuesto del juego tiene la
    presión estructural moderna (bloque C), así que la banda madura es
    la honesta para él — documentado, no escondido.
  · **Dirección de fuerza intra-liga joven (n=103)**: el 93% BAJA un
    escalón (gap medio 5.0 de media de club padre−destino), similar
    ±1 el 4%, a club más fuerte el 3%. Los casos canónicos de la era
    2000 están en el censo: Eto'o 19 años Madrid→Mallorca 2000 (13
    partidos), Aganzo Madrid→Espanyol/Valladolid, David Silva 19 años
    Valencia→Celta 2005 (34 partidos — la cesión que hace a un
    jugador), Julio Álvarez, Juanfran, Pedro López.

  Medición B — la presión estructural en el juego (semillas vivas):
  · Semilla 2000/01: 130 jugadores ≤23 — titular posible 39%,
    rotación 28%, **vacío estructural 32%**; en perlas (pot−med ≥ 5,
    n=78) el vacío es 33%. Caso Real Madrid: 7 jóvenes, 3 en vacío.
  · Semilla 2024/25 (era moderna congestionada): vacío estructural 60%
    de los ≤23; perlas en vacío 64%.
  · Lectura: un tercio de las perlas de la semilla 2000/01 arranca el
    mundo en una estructura donde no va a jugar — la presión que la
    cesión ventila existe desde el minuto cero y no es un artefacto del
    mundo compuesto: es la realidad de las plantillas.

  Medición C — el mundo compuesto sin cesiones (evolución viva con
  mercado, 10 pasos):
  · **NO hay concentración anómala de jóvenes en los top-5** (compuesto
    T+5: 27% en top-5 contra 24-30% en la realidad medida de la propia
    era — dentro de banda; perlas igual). Hallazgo honesto e
    inesperado: la textura agregada NO es el driver — el mercado del
    slice 10 ya ventila la concentración. El driver es el estancamiento
    individual y la invisibilidad del stock, no el mapa de talento.
  · **La oferta de candidatos crece sin freno**: ≤23 en banda vacío —
    T+1: 37 (en 15 clubes) → T+3: 55 → T+5: 81 (en los 20 clubes). Sin
    vía de salida el banquillo profundo se acumula — el mundo engorda
    exactamente el stock que la realidad ventila cediendo. Es la
    medida de la necesidad, no una opinión.

  Medición D — brazos del prototipo en el bucle de composición
  (patrón slice 10: devoluciones al abrir el verano, evolveStep vivo,
  cesiones nuevas como último acto; 10 pasos por brazo):
  · base (solo vacío, encaje med ≥ dstAvg−2): 4.6/verano — CORTO contra
    la banda 9-15: el filtro de destino estrangula más que la puerta.
  · +rotación candidata (el que rota también se cede — la realidad lo
    hace con los jóvenes): 6.1/verano — sigue corto.
  · +techo posicional target+2 (la cesión es talento gratis un año: el
    destino acepta más allá de su planificación ideal): 8.4/verano.
  · +encaje med ≥ dstAvg−3: **9.5/verano (año1 12, año5 8, año10 11,
    máx 14) — EN BANDA 9-15 ✓ | 100% escalón abajo | edad media 21.3 |
    med media 65.6 | el 81% llega a banda titular/rotación en destino
    (la mediana real juega 13 partidos)**.
  · el mismo con puerta 25 en vez de 35: 7.5/verano — bajo.
  · Lectura: la puerta es el dial secundario; los filtros de encaje
    hacen el grueso del trabajo y la realimentación negativa existe —
    cada cesión ventila el vacío que la alimenta (el volumen se
    estabiliza en 8-11 sin dispararse pese a la oferta creciente).

  Diseño cerrado (los parámetros del brazo ganador, la mecánica del
  paso y las dos piezas):

  · **Pieza 1 — cesiones IA intra-liga (el mundo)**. Implementable sin
    tocar una sola pantalla: vive entera en evolution.js/packboot.js.
    · *Candidatos*: 18-23 años en banda vacío O rotación estructural
      de su demarcación (el rank por media dentro de la posición contra
      los slots del sistema — la misma lectura estructural del bloque
      B). El titular no se cede nunca. Puerta hash 35%
      (`hash(qid|ces|year)`) — determinismo bit a bit de la casa.
    · *Destino*: club estrictamente más débil (media de plantilla <
      origen − 1 — el 93% real baja escalón; el diseño reproduce el
      patrón dominante, no las excepciones), con hueco posicional
      ampliado (conteo de la demarcación < target del mercado + 2 — la
      cesión es talento gratis un año) y encaje de nivel para JUGAR
      (med del cedido ≥ media del destino − 3). El hash elige entre los
      válidos — la variedad sin azar de runtime.
    · *Topes y suelos*: máximo 2 cedidos salientes y 2 entrantes por
      club y verano; los suelos posicionales del mercado protegen al
      propietario (nadie se queda sin demarcación por ceder). Los ≤21
      protegidos de la venta pueden salir cedidos — es exactamente su
      vía.
    · *Orden dentro de evolveStep* (la pieza delicada, cerrada contra
      la mecánica del digest): envejecer con modulación → retirar →
      debutar → **devoluciones** → mercado interior → **cesiones
      nuevas**. La devolución DESPUÉS de la modulación no es un
      detalle: el digest se resuelve por clave `club|short` cuando el
      jugador aún está en el club donde jugó la temporada — el cedido
      modula en el destino y vuelve al propietario a tiempo de ser
      elegible para el mercado (la conversión a traspaso del 12.1% real
      EMERGE sola: el que vuelve y no cabe lo vende el mercado del
      slice 10, sin modelar nada especial). La cesión nueva es el
      último acto del paso: el mercado se queda primero con los
      vendibles y la cesión recoge al que no cabe y no se vendió —
      la jerarquía real.
    · *Duración*: UNA temporada, devolución automática en el paso
      siguiente (43.2% real + la unidad honesta sin mercado de
      invierno). La recesión en cadena emerge — el que vuelve puede
      volver a salir al verano siguiente — sin modelar nada.
    · *Cuarentena del club del usuario, total en v1*: ni como origen ni
      como destino en la composición — la plantilla virtual del club
      del usuario es irrelevante tras la conciliación y el riesgo de
      enredo con jugadores reales del míster no compra nada. La vía del
      usuario es la pieza 2, con su propio canal. Clubes sintéticos de
      ascensos fuera en las dos direcciones (consistente con el slice
      10).
    · *Efecto en evolución — honesto*: el cedido juega en el destino
      dentro de la composición — es visible en la liga que el usuario
      juega (le llegan los goles por atribución posición×media, y en el
      club débil su media relativa es mayor: pesa más), aparece en la
      base de datos y en la textura del mundo, y su digest modula por
      la vía normal del slice 12 — quintil alto ocasional +1/+2 contra
      la curva pura del banquillo invisible. La cesión NO escapa de
      una penalización rival (no existe) — convierte stock en jugadores
      que se desarrollan como en la realidad. Y las perlas del usuario
      tienen su vía en la pieza 2.
    · *Noticias de verano* (packboot + i18n, gramática factual de la
      casa): línea agregada del volumen («{n} jóvenes salen cedidos en
      busca de los minutos que no tenían.») más las DOS cesiones de
      mayor media individuales si med ≥ 70 («{name} se marcha cedido al
      {to} — el {from} confía en que vuelva hecho un futbolista.» —
      plantilla cerrada, el Eto'o al Mallorca de la ficción). 2
      plantillas × 7 idiomas, categoría Liga. Las devoluciones no son
      noticia (son la norma silenciosa, como en la realidad).
    · *Volumen medido del diseño cerrado*: 9.5/verano de media a T+10,
      máximo 14 — dentro de la banda intra-liga real madura 9-15; edad
      media 21.3; 100% escalón abajo; 81% llega a jugar. La era 2000
      real era más fina (~3 intra-liga) — el diseño reproduce la
      textura madura porque la presión estructural del mundo compuesto
      es la moderna (documentado arriba).
    · *Verificación pre-registrada para el harness de implementación*:
      volumen en [8,16]/verano de media a T+10; 100% con gap > 0;
      solo ≤23; unicidad intacta (excluido el duplicado preexistente
      Q10547163); determinismo bit a bit en node (misma oráculo, mismo
      mercado+cesiones); el cedido resuelve su modulación en el destino
      (composición cableada con digest vivo — un cedido con goles en
      digest modula exactamente donde jugó); cuarentena del usuario en
      las dos direcciones; noticias en payload y diario; i18n vivo sin
      huérfanas.
  · **Pieza 2 — la vía del usuario (ceder a sus perlas)**. El modelo
    queda cerrado aquí; la IMPLEMENTACIÓN no es de esta línea todavía —
    la superficie de decisión es territorio de pantallas y requiere
    coordinación con la sesión paralela (documentado, no escondido):
    · *Ofertas de salida*: al cerrar la temporada, candidatos ≤23 del
      usuario con share de minutos < 0.30 (las bandas −1/−2 de la
      escalera — el que objetivamente no juega; la escalera de minutos
      del slice 12 es la presión exacta que esta vía ventila). Máximo
      2 ofertas por verano, ordenadas por potencial — el juego enseña
      la solución al estancamiento sin ahogar en ruido.
    · *Destino externo-abstracto con nombre* (v1): clubes reales de
      Segunda de la bolsa de copa o extranjeros abstractos — es la
      mayoría de la realidad (52% fuera del censo) y NO enreda la
      composición: el jugador sale de la plantilla del usuario a una
      lista de cedidos del payload, crece fuera y vuelve. La cesión
      intra-liga del usuario visible en la liga (el Eto'o en el
      Mallorca real) es textura superior pero exige memoria de
      decisiones no deterministas en el payload y reconciliación
      especial — deuda v2 documentada, mismo modelo.
    · *Tratamiento de crecimiento, calibrado con la evidencia de
      minutos*: hash determinista por temporada de cesión — +1 con
      p=0.30 (el cuartil alto real: 22 partidos, share 0.58, escalón
      +1), 0 con p=0.50 (la mediana: 13 partidos, rotación — la curva
      sola), −1 con p=0.20 (la cesión que falla existe: p25 juega 6 o
      menos). Nunca −2 (una cesión nunca es un año en blanco — el fit
      de la oferta garantiza que va a jugar) ni +2 en v1 (la explosión
      exige evidencia de excelencia que la abstracción no ve — límite
      documentado). Se aplica por la misma gramática userAdjustments
      del slice 12 al volver: el efecto queda horneado en rp.med.
      Comparación honesta contra la alternativa: quedarse en banda
      vacío es −2 casi seguro — la cesión domina siempre en esperanza
      (−0.20·1 + 0.30·1 = +0.10 sobre curva contra −2), y eso es lo
      que el juego quiere enseñar: las hornadas se hacen en el campo.
    · *Economía*: el club destino cubre la ficha durante la cesión
      (patrón real mayoritario para jóvenes; textura económica pequeña
      y honesta dentro de la economía viva del slice 11). Sin fee de
      cesión en v1 — rarísimo en la era para jugadores jóvenes.
    · *Superficie de decisión — el punto delicado*: las vistas viven en
      app.js (territorio de la sesión de pantallas). Opciones
      documentadas: (a) marco dentro de la vista de directiva
      `decisiones()` — las cesiones son decisiones de verano de la
      casa; (b) ofertas en el diario con aceptar/rechazar. Recomendación
      de la línea: (a), por convivencia con las decisiones existentes.
      NO se implementa nada de UI sin coordinación.
  · **Lo que NO es v1** (documentado, no implementar): cesiones del y
    hacia el usuario (pieza 2 — modelo cerrado, superficie pendiente),
    cesiones intra-liga del usuario visibles en la liga (v2), cesiones
    con clubes sintéticos de ascensos, mercado de invierno (el 53% de
    las cesiones reales son cortas de invierno — el juego no tiene
    invierno en ninguna parte, deuda del tronco), fees de cesión y
    opciones de compra, cesiones de 2 temporadas (3.1% real — la
    recesión en cadena cubre la textura), ligas extranjeras como
    origen/destino visibles.
  · **Límites honestos conocidos**: la cesión IA es invisible en el
    mercado del usuario (el cedido no es fichable ese año — correcto
    por construcción: no está en el club que lo posee en el arranque
    de la temporada, está cedido); el 19% de cedidos que no llega a
    rotación en destino es honesto (la cesión que no cuaja existe);
    la conversión a traspaso emerge por el mercado y no se fuerza al
    12.1% — la medición de salud del harness reportará la tasa
    emergente contra la referencia.

- **Slice 13 IMPLEMENTADO — cesiones IA intra-liga (2026-12-14, la
  pieza 1 del diseño cerrado arriba)**. Implementación al pie de la
  letra del brazo ganador medido, sin tocar una sola pantalla — vive
  entera en evolution.js/packboot.js/league.js/i18n.js. La pieza 2
  (la vía del usuario) NO se implementa: su superficie de decisión es
  territorio de pantallas, documentado arriba.

  Implementación:
  · `public/js/evolution.js` — `loanPass(clubs, year, userClubKey)`:
    UN verano de cesiones nuevas con los parámetros cerrados exactos
    (candidatos 18-23 en banda vacío O rotación estructural — la
    lectura `bandaCes` idéntica a la del instrumento, slots 4-4-2 con
    rotación ×1.5; el titular nunca; puerta hash 35% por
    identidad+`|ces|`+año con orden de casación `|ceo|`; destino
    estrictamente más débil por media SIMPLE de plantilla — no
    strengthOfSquad, replicado lo medido — con hueco posicional
    TARGET+2, encaje med ≥ media destino − 3 y elección por hash
    `|ced|` entre válidos; topes 2+2 por club y verano; suelos
    posicionales del mercado protegen al origen). Dorsal honesto al
    llegar como en el mercado (nadie duplica número — no afecta a lo
    medido, es higiene del mundo). Cuarentena total del club del
    usuario en las dos direcciones; los sintéticos de ascensos quedan
    fuera ESTRUCTURALMENTE (no existen dentro de la composición —
    viven en el payload).
  · El orden cerrado dentro de evolveStep: envejecer con modulación →
    retirar → debutar → **devoluciones** → mercado interior →
    **cesiones nuevas** como último acto. La devolución DESPUÉS de la
    modulación es la pieza delicada y está verificada end-to-end: el
    digest resuelve por clave `club|short` cuando el cedido aún está
    en el club donde jugó — modula en el destino y vuelve al
    propietario a tiempo de ser elegible para el mercado.
  · El registro es DERIVABLE, no memoria: `ctx.loans` (Map id →
    { owner }) lo crea evolvePack vacío en cada composición y los
    pasos lo mutan en sitio — se recomputa idéntico en cada
    recomposición, NADA de estado nuevo en el payload. Limpieza de
    huérfanas honesta: el cedido que el usuario fichó a mitad de
    temporada sale del registro sin ruido (la unicidad ya lo sacó del
    mundo — es del usuario, como cualquier fichaje). Gancho de
    medición coherente con la casa: `ctx.loanFn` null/función apaga o
    sustituye las cesiones en instrumentos, como `ctx.marketFn`.
  · `public/js/packboot.js` — `payload.offseason.loans`: count del
    volumen + las DOS cesiones de mayor media individuales solo si
    med ≥ 70, nombres displayName'd y clubes aliaseados (patrón exacto
    de los traspasos del slice 10). Sin precio — la cesión es talento
    gratis un año, no hay fee en v1.
  · `public/js/league.js` + i18n — las dos plantillas del diseño en
    los 7 idiomas del patrón, categoría Liga: agregada del volumen
    («{n} jóvenes salen cedidos en busca de los minutos que no
    tenían.») e individual («{name} se marcha cedido al {to} — el
    {from} confía en que vuelva hecho un futbolista.»). Las
    devoluciones NO son noticia — verificado en harness.
  · Harness propio `tools/visual/smoke-cesiones.mjs` — 43/43 PASS con
    TODA la verificación pre-registrada del diseño:
    · volumen 8.4/verano de media a T+10 — dentro de la banda
      pre-registrada [8,16] (serie 11,3,8,5,6,9,6,15,8,13; el leve
      descenso contra el 9.5 del prototipo es la cuarentena del club
      del usuario, ausente en la medición — documentado, no escondido);
    · 100% de cesiones con gap > 0 (84/84 — escalón abajo estricto);
    · solo 18-23 (máxima vista 23, mínima 18); topes 2+2 respetados
      en los 10 veranos;
    · unicidad intacta en el mundo compuesto T+10 (0 repetidos,
      excluido el duplicado preexistente Q10547163);
    · determinismo bit a bit en node (dos corridas, mismas cesiones y
      misma firma del mundo);
    · cuarentena del usuario en las dos direcciones en 10 veranos;
    · conversión emergente a traspaso: **14.1%** (10 de 71
      devoluciones vendidas por el propietario al volver) contra la
      referencia real 12.1% — EMERGE del mercado del slice 10, no se
      modela: el que vuelve y no cabe lo vende el mercado;
    · end-to-end: control negativo de arranque sin cesiones; count del
      payload EXACTO contra la oráculo con digest vivo (11 == 11); top
      individual con med ≥ 70 cruzado contra la oráculo; noticias en
      payload y diario; composición cableada bit a bit en T+1 y en la
      acumulación de dos veranos en T+2 (mercado + cesiones +
      devoluciones);
    · LA PIEZA DELICADA verificada con cirugía de digest: Xavi cedido
      al club débil (med 68→) recibe 25 goles inyectados EN EL DESTINO
      — el digest vivo lo recoge con ajuste +2 bajo la clave del club
      de cesión; en la T+2 está DE VUELTA en el propietario con la
      media EXACTA de la oráculo con digest (87 == 87) distinta de la
      curva pura (85): moduló donde jugó;
    · i18n vivo en alemán de las dos plantillas.
  · Regresión completa verde al tocar motor: batería del mundo vivo
    entera + npm test 18/18 + npm run build + huérfanas i18n SIN
    HALLAZGOS. Las cesiones mueven jugadores jóvenes en la composición
    — los harnesses cableados a oráculo lo absorben solos porque la
    oráculo corre la misma evolution.js. UN solo refinamiento de
    invariante, medido y documentado, no escondido: smoke-economia-ia
    pedía el SIGNO absoluto del neto del tercil débil (vendedor neto) y
    el mundo con cesiones lo mueve a −780 — la sonda con/sin cesiones
    midió que el signo siempre fue magnitud de ruido (+410 pre-cesiones
    en 5 veranos para 7 clubes, donde UN traspaso vale 300-2000) y que
    la correlación fuerza↔neto queda INTACTA en r=−0.42 en los dos
    mundos. El invariante del diseño — el chico vende, el grande
    compra — es la DIRECCIÓN, así que el check pasa a medir el orden
    relativo: el débil estrictamente más vendedor que el fuerte
    (−780 vs −5030, margen +4250 — robusto; rompería si el sesgo se
    invirtiese de verdad, como el control histórico del Barcelona
    vendedor +2550). La mecánica honesta del cambio: la conversión
    emergente mueve dinero hacia el propietario grande que vende al
    cedido devuelto — textura real, no regresión.
  · OJO de harness aprendido: la cirugía de pstats debe conservar la
    forma COMPLETA de noteGoal ({team,name,pos,g}) — el render del
    Pichichi en la vista partido lee p.team para el crest y una
    entrada a medio escribir rompe la vista entera (error ajeno al
    motor, cazado en la sonda).
  · **Deudas y límites honestos del slice**: el cedido es fichable por
    el usuario como cualquier jugador del club donde juega (si entra
    en el catálogo por media — la mayoría no: medias de cesión ~65).
    Si lo ficha, la unicidad lo saca del mundo y el registro lo olvida
    sin ruido — semántica emergente coherente (comprar al cedido
    existe en la realidad), documentada, no modelada. Las cesiones
    hacia clubes descendidos fuera de la liga del usuario son
    invisibles en la liga jugada (la Segunda no se simula — deuda del
    tronco, no del slice): su rendimiento es no-señal honesta, como
    cualquier jugador fuera de la liga. La conversión no se fuerza al
    12.1% — emerge al 14.1%, dentro de la lectura honesta. El volumen
    reproduce la textura madura (9-15) y no la era 2000 fina (~3) —
    decisión documentada en el diseño: la presión estructural del
    mundo compuesto es la moderna.

- **RAMA DE PERMANENCIA EN SEGUNDA VERIFICADA (2026-12-14 noche,
  deuda de verificación del §7 saldada — tanda de harness, CERO
  líneas de motor)**. Hasta aquí smoke-economia-segunda verificaba el
  descenso y la vuelta inmediata, pero nadie ejercitaba la rama en la
  que el usuario SE QUEDA en Segunda varias temporadas. La deuda se
  salda con harness propio nuevo `tools/visual/smoke-permanencia-segunda.mjs`
  (decisión documentada: harness separado y no extensión de
  smoke-economia-segunda, porque la rama es mundo-vivo y no solo
  economía — cuatro temporadas completas de arcada propia) —
  **54/54 PASS, 0 errores JS** en la primera pasada completa. La rama
  resultó coherente por construcción y no apareció ningún bug de
  motor: la economía de división se deriva fresca en cada arranque
  desde `xray.div` (stateless), así que la doble degradación es
  imposible por diseño — el harness lo verifica end-to-end en vez de
  darlo por supuesto.

  Lo verificado (una sola carrera: Madrid 2000/01 farolillo forzado,
  dos veranos consecutivos de permanencia en mitad de tabla y vuelta
  campeón):
  · **Economía degradada SOSTENIDA exacta** en los dos veranos de
    permanencia (T+2 y T+3): tvIncome 6 (=×0.25 — distingue tanto la
    doble degradación ×0.25²≈1-2 como la restauración espuria 24),
    gateDemand 0.65 en payload y D, presupuesto 416 exacto (base×0.5,
    mérito 1.0 de mitad de tabla), aforo 50600 bit a bit, taquilla de
    fábrica ×0.65 exacta, nóminas sin degradar (ratio 0.98 vs
    Primera).
  · **Composición consistente**: usuario fuera de Primera y dentro de
    Segunda, 20/16 exactos, disjuntas sin duplicados, la liga jugada
    (D.teams) ES comp.segunda bit a bit, los 3 primeros de la tabla
    forzada suben a Primera sin él (la rotación IA es fiel a la tabla
    jugada), moves del verano coherentes (3+3, userStaysDown).
  · **Mundo vivo con el usuario fuera**: 129 traspasos IA, 21
    cesiones y 68 debuts de cantera agregados en los tres veranos del
    arco (reporte por verano en el harness: 44/40/45 traspasos,
    10/3/8 cesiones — la varianza por verano es la textura honesta,
    por eso el invariante es agregado); el diario cuenta la
    permanencia en primera persona, los ascensos ajenos y el mercado
    de la élite que el usuario no juega.
  · **Contratos y memoria cruzan veranos en Segunda**: 9 renovaciones
    y 4 salidas libres en el arco, nadie arrastra un contractEnd
    caducado tras ningún verano, la digest-memory acumula un año por
    verano (2001, 2002, 2003) y el career acumula las tres
    temporadas cerradas.
  · **Vuelta limpia tras la permanencia** (T+4): campeón de Segunda,
    economía restaurada completa sin cicatriz (TV 24, demanda 1,
    presupuesto ×1.5 de campeón, taquilla exacta de Primera),
    composición de Primera bit a bit, noticia del ascenso en primera
    persona.
  · La digest de rendimiento es neutral para los clubes de la otra
    división por construcción (se cosecha solo de la liga jugada —
    ausencia = no-señal, nunca castigo): los clubes de Primera no se
    degradan artificialmente mientras el usuario no los observa.
    Verificado por inspección de la rama de cosecha al ejercitarla.

  **Hallazgo medido de la abstracción (no es bug — es la propiedad
  exacta del diseño, ahora documentada con números)**: la rotación de
  la división no observada es un yo-yo estructural. Medido en node
  con la evolution.js viva (sonda desechable tools/_probe-permanencia):
  como los descendidos de Primera son «los tres más débiles por
  fuerza» estática de la semilla y los ascendidos de Segunda llegan
  siempre con fuerza menor que cualquier club establecido de Primera
  (gap real medido en el slice 3: Segunda 42-54 vs Primera 52-79),
  los tres que suben son SIEMPRE los tres más débiles de la élite al
  verano siguiente — y vuelven a bajar. Consecuencia exacta: con el
  usuario en Segunda, ningún club establecido de Primera desciende
  jamás y la élite queda congelada salvo el vaivén de los mismos
  equipos alternando división cada año (Numancia/Oviedo/Recreativo ↔
  Sevilla/Tenerife/Betis en la medición de La Liga 2000/01). En la
  dirección del ascenso sí rota la verdad jugada (los tres primeros
  de la tabla real de Segunda del usuario — el harness lo verifica
  con tabla forzada); en la dirección del descenso la abstracción es
  la que es por diseño («no se simula la división que el usuario no
  juega»). Los yo-yo teams existen en la realidad y la textura no es
  mentira, pero la congelación determinista de la élite es más fuerte
  que la real: si alguna vez se refina, es pieza de mundo completa
  (simulación abstracta con ruido de la división no observada, o
  fuerza evolucionada en vez de semilla) y exige el protocolo del
  tronco — medición y diseño cerrado antes de tocar motor. NO es deuda
  de verificación: la rama es coherente y está controlada; es deuda
  de CALIDAD de la abstracción, acotada aquí.

- **Mercado de invierno — MEDICIÓN EJECUTADA Y DISEÑO CERRADO
  (2026-12-14 noche II, la deuda viva del tronco elegida tras saldar la
  de verificación de permanencia: «el 53% de las cesiones reales son
  cortas de invierno y el juego no tiene invierno en ninguna parte»).
  MEDICIÓN PRIMERO ejecutada con el instrumento versionado
  `tools/visual/mide-invierno-real.py` (sonda de evidencia REAL sobre la
  SQLite de verdad — no toca el juego) + inventario honesto de las
  superficies del motor verificado en el código. DISEÑO CERRADO
  documentado aquí ANTES de implementar, según el protocolo del tronco:
  la implementación, si la evidencia la sostiene, es la tanda siguiente.
  Esta tanda no lleva NI UNA línea de motor.

  Inventario honesto de las superficies del motor (verificado en el
  código, pieza por pieza):
  · **La composición es anual por construcción**: packboot.derive compone
    el arranque de la temporada (plantillas, mercado, índice ligero) y
    `evolveStep` evoluciona de verano a verano. Durante la temporada
    NADA se recompone: `D.leaguePlayers` (el índice ligero con el que se
    atribuyen los goles del Pichichi) es estático desde el arranque y
    `TEAM[id].strength` es un escalar congelado las 38 jornadas. La
    liga que empiezas en agosto es EXACTAMENTE la misma en mayo.
  · **Ni siquiera los fichajes del usuario mutan el mundo mid-season**:
    `sign()` añade al jugador a la plantilla del usuario pero el fichado
    NO sale del `leaguePlayers` de su club de origen — sigue
    «jugando» y marcando para el rival en la atribución de goles el
    resto de la temporada (duplicación preexistente, hoy textura
    aceptada). No es un bug a reparar en esta pieza pero es el
    precedente honesto: el juego ya convive con composición congelada
    imperfecta.
  · **El mercado del usuario NO tiene ventanas**: `sign()` no consulta
    fecha ni jornada — el mercado está abierto las 38 jornadas sin
    distinción de verano/invierno. Hoy el usuario ya puede hacer «su
    mercado de invierno» en cualquier momento; lo que no existe es la
    textura del mundo moviéndose con él. La decisión de si alguna vez
    el mercado del usuario CIERRA en septiembre-febrero es pieza de UI
    separada (superficie de decisión — no es de esta línea).
  · **El digest de rendimiento PARTE la temporada del jugador entre dos
    clubes de serie nativa**: las claves son `club|short` en pstats y
    en el digest (slice 12) — un jugador que se mueve en enero deja
    dos claves, una por club, y la cesión de verano del slice 13 ya
    verificó end-to-end que la resolución por clave club|short modula
    donde se jugó. La pieza delicada no existe: la abstracción del
    digest YA es la de una temporada partida. Lo que sí hay que decidir
    es la fusión de las DOS medias temporadas en la modulación del
    jugador movido (ver el diseño).
  · **El save es solo S; D se re-inyecta del payload en cada carga**:
    una mutación mid-season de `D.leaguePlayers` se pierde al recargar
    salvo que sea derivable y se reaplique tras el load. Como los
    movimientos de invierno serán función hash-determinista de la
    composición de arranque de la temporada viva, son RE-DERIVABLES en
    cada carga sin un byte de estado nuevo: la gramática exacta de los
    traspasos/cesiones del verano (slices 10/13) trasplantada al
    interior de la temporada.
  · **El calendario tiene enero**: `dateOfWeek` pone la jornada j en la
    semana j desde el primer domingo tras el 20 de agosto — la jornada
    19 de 38 cae en la segunda quincena de diciembre y la 20-21 en
    enero. La ventana real española (todo enero) es en escala del motor
    el corte de la primera vuelta: los movimientos se aplican al pasar
    la jornada `ceil(ROUNDS/2)`, textura de «mercado de invierno
    abierto» durante las semanas siguientes.
  · **Las noticias mid-season existen** (addNews corre toda la temporada
    con sus categorías): la ventana tiene dónde hablar sin tocar una
    sola pantalla.
  · **Las promociones internas mid-season YA existen en el juego**:
    `promote()` del filial funciona cualquier jornada — la medición
    confirma que la realidad también las tiene (2-17/temporada en La
    Liga, crecientes por era) y no hay que modelar nada más ahí.

  Medición W — la evidencia real (instrumento versionado
  `tools/visual/mide-invierno-real.py`; la señal es el SPLIT de stats:
  mismo jugador, misma temporada, dos clubes — verificada con los
  inviernos canónicos Torres/Coutinho/Van Dijk/Suárez, y las
  contaminaciones cazadas y medidas aparte: promoción interna de filial
  2500 casos separados, ligas de año civil excluidas del núcleo,
  devoluciones de cesión mid-season descompuestas del 48% de splits sin
  arranque de enero — 45% rellamadas/devoluciones, 20% shuttle de
  filial, 35% ruido de cobertura—, cobertura creciente medida en W0 y
  arrastrada delante en toda comparación de eras):
  · **El invierno es un cuarto del movimiento futbolístico**: cuota de
    llegadas de enero sobre el movimiento total de ligas europeas
    cruzadas 17% (1995-2004) | 24% (2005-2014) | 26% (2015-2024) — COTA
    INFERIOR estructural: el fichaje de invierno que no jugó la primera
    vuelta en origen (el excedente típico) no deja split, y la sonda de
    etapas y0==y1 (media temporada pura) sugiere que el total real es
    2-4 veces el visible. El invierno no es un apéndice del mercado:
    es un mercado entero.
  · **La cesión es la mitad del invierno**: el 54% de las llegadas de
    enero resueltas son cesiones (11750 de 21756 en 30 años) — cuadra
    con el 53% de cesiones cortas del instrumento hermano. El 86.9%
    de las cesiones de invierno dura hasta final de temporada (~6
    meses, la unidad honesta); desenlace: vuelta 51.1%, conversión a
    traspaso 13.1% (la larga: 12.1% — el invierno no convierte peor).
  · **El que llega en enero JUEGA**: mediana 11 partidos en la media
    temporada de destino (p25 6, p75 15-16; igual en cesiones que en
    traspasos) — sobre ~19 jornadas de segunda vuelta, el fichaje de
    invierno es titular de inmediato o no se hace. No es textura de
    banquillo: cada movimiento es visible en la liga.
  · **Perfil**: traspaso mediana 25 años (≤21 el 17%), cesión mediana
    23 (≤23 el 56% — el joven es el pan de la cesión de invierno);
    media 68-70 de mediana en ambos; delanteros sobrerrepresentados
    (23% ST en los dos — el delantero de emergencia de enero es real).
  · **Dirección medida, la textura de época**: el traspaso de enero
    SUBE de nivel (gap media destino−origen +0.9; el 47% compra a club
    más fuerte) — en La Liga el comprador de traspasos es tercil fuerte
    el 41% de las veces (las lesiones y la guerra del grande) y el
    vendedor intra-liga es tercil fuerte el 47% (el grande vende su
    excedente). La cesión BAJA escalón (gap −2.4; 64% a club más
    débil) — la misma lógica del verano del slice 13.
  · **Volumen en La Liga, la casa del juego**: llegadas de enero
    visibles 1999-2009: 4/2/6/5/6/5/9/9/10/15 por temporada — 3-6 en la
    era 2000-2004 que arranca el juego (suelo de cobertura, techo
    invisible estimado 2-4x), escalando a 15-29 en la era moderna.
    Composición por origen en la era casa 1999-2004: intra-liga solo el
    9%, de otra liga del censo el 48%, de fuera del censo el 43% —
    **el mercado de invierno español de la era ES la llegada externa**:
    Higuaín River→Madrid 2006 (23 partidos la segunda vuelta), Gago,
    Banega, Palermo Boca→Villarreal 2000, Aimar, Lass Diarra
    Portsmouth→Madrid 2008, y las cesiones Davids Juventus→Barcelona
    2003 (20 partidos), Milošević, Gavilán — todos cazados por la
    sonda con sus números reales.
  · **El intra-liga puro está condenado por medición en la era casa**:
    0-1 llegadas visibles/temporada en La Liga 2000-2004 (2.9 en
    2005-2014; solo Inglaterra tiene mercado interior de invierno
    temprano: 3.6/temp en 1995-2004). Un v1 solo intra-liga sería
    invisible donde el usuario juega — los números no le dejan ser la
    pieza.
  · **Balance de flujos**: las salidas de enero desde La Liga hacia
    fuera son del mismo orden que las entradas (8.1 vs 7-8/invierno en
    la era media, la mitad cesiones al exterior) — la liga no se
    desangra ni se infla en invierno: se RENUEVA. Modelar llegadas
    sin salidas (o al revés) no miente el balance agregado de época.
  · **Contexto medido que el juego ya tiene**: las devoluciones/
    rellamadas de cesión mid-season son el 45% de los splits sin
    arranque — la cesión de verano que se corta en enero existe tanto
    como la cesión que nace en enero. Y las promociones internas de
    filial mid-season (2-17/temporada en La Liga) ya las modela
    `promote()`.

  Brazos medidos y decisión de alcance:
  · **Brazo 0 — no hacer nada**: la temporada seguiría congelada 38
    jornadas con la misma liga del arranque. Con el 24-26% del
    movimiento real ocurriendo en invierno, la congelación es la
    mentira estructural mayor que queda en el mundo. Rechazado.
  · **Brazo A — solo composición (movimientos dentro de evolveStep sin
    textura en vivo)**: compra digest partido y nada visible — el
    usuario jamás vería un Higuaín llegar en enero. Insuficiente por
    construcción. Rechazado como pieza, aunque su mecánica es la mitad
    del brazo elegido.
  · **Brazo B — v1 intra-liga puro**: CONDENADO POR LA MEDICIÓN en la
    era casa (0-1 visibles/temporada en La Liga 2000-2004): sería
    textura de Inglaterra y de la era moderna solamente. No puede ser
    la pieza solo — queda como componente minoritario del elegido.
  · **Brazo C — ELEGIDO: ventana de invierno viva con llegadas externas
    reales + movimiento intra-liga + cesiones cortas, escalado por era,
    cuarentena del usuario**. La medición sostiene la pieza si y solo
    si las llegadas externas son el grueso (son el 91% de la era casa)
    — y el canal de datos reales para ellas YA EXISTE en la
    arquitectura (el digest internacional de export_intl_market que el
    propio arranque y las transiciones consumen por temporada real:
    Higuaín estaba en el River de la temporada 2006/07, en el dato).

  Diseño cerrado v1 (los parámetros medidos, la mecánica y las piezas):
  · **Una sola función pura, dos consumidores, cero estado nuevo** —
    `winterPass(clubs, year, userClubKey, ctx)` en evolution.js, la
    gramática exacta de transferMarket/loanPass trasplantada al
    interior de la temporada: los movimientos de enero de la temporada Y
    son función hash-determinista de la composición de arranque de ESA
    temporada. Los dos consumidores: (a) evolveStep, que la aplica en
    el paso de año Y como primer acto de la composición (el cierre de
    temporada ya lleva al jugador en su club de enero) — la
    recomposición n pasos reproduce la ventana bit a bit sin un byte de
    payload; (b) la temporada viva, que aplica los MISMOS movimientos a
    `D.leaguePlayers` al cruzar la jornada `ceil(ROUNDS/2)` — y los
    re-deriva idénticos tras cada save/load (no se guarda nada: se
    recomputa, como todo en la casa). La consistencia entre lo que el
    usuario vio en enero y lo que el verano compone es por construcción,
    no por sincronización — el harness la verifica bit a bit.
  · **Volumen escalado por era, calibrado en la implementación con la
    banda pre-registrada**: La Liga era 2000-2004: 3-8 llegadas totales
    por invierno en toda la liga (medida visible 4-6); era 2005-2014:
    8-16; era moderna: 12-24. El dial es la temporada del mundo, no un
    tope plano — la era 2000 es fina porque la realidad lo era (y la
    cobertura también: documentado en W0, no escondido). Otras ligas
    escalan por la misma regla de era — Inglaterra corre un punto más
    alta en todas (textura medida).
  · **Composición de la ventana, medida**: llegadas externas el grueso
    (era casa: ~90% de las llegadas; diseño: 60-75% externas, el resto
    intra-liga — la fracción intra sube con la era según lo medido);
    cesiones la mitad del movimiento (medido 54%); dentro de las
    cesiones, intra-liga escalón abajo con la gramática del slice 13.
  · **Llegadas externas — el Higuaín de la ficción**: candidatos del
    digest internacional de la temporada real del mundo (jugadores
    reales documentados en otras ligas ESA temporada — el canal ya
    consumido por el mercado del arranque; en temporadas sin digest
    disponible, post-2026 o huecos, la ventana degrada honesta a solo
    intra-liga + cesiones, documentado). Encaje: el destino se sesga a
    club FUERTE con vacante posicional en su demarcación (la medida de
    época: el grande compra en enero — tercil fuerte 41%), hash entre
    los válidos. El jugador entra en el mundo como entra un debutante:
    una sola vez, monótono, con su edad/media/posición del digest real
    y dorsal honesto. Su media se interpreta en la escala del pack como
    hace el mercado internacional de serie.
  · **Movimiento intra-liga de enero**: candidatos del banquillo
    estructural y excedente (lectura de banda de la casa — el que no
    juega se va en enero: la medición no ve al que no jugó la primera
    vuelta PORQUE no jugaba); traspasos con destino sesgado a club
    fuerte/medio con vacante (el excedente del grande al chico existe
    pero la corriente medida sube), cesiones 18-23 con la gramática del
    slice 13 (destino estrictamente más débil, hueco posicional, vuelta
    en verano automática — el 86.9% real dura hasta final de temporada
    y la conversión emerge del mercado de verano como en el slice 13:
    no se modela).
  · **Cuarentena del club del usuario, total en v1**: ni origen ni
    destino en ninguna dirección — la misma regla de los slices 10/13.
    La vía del usuario (ofertas de enero por sus jugadores, cesiones de
    invierno de sus perlas) es pieza de superficie de decisión en UI —
    documentada como no-v1, misma coordinación que la pieza 2 de
    cesiones. OJO honesto: el usuario ya puede fichar en enero por el
    mercado siempre-abierto — la pieza no le quita ni le da nada; la
    ventana es del mundo.
  · **Digest partido — la fusión decidida**: el movido intra-liga deja
    dos claves `club|short` en el digest de la temporada (una por media
    temporada jugada). La resolución en el envejecimiento FUSIONA las
    claves del mismo jugador en la liga del paso sumando los ajustes
    acotados al ±2 de la casa (los minutos son aditivos a través del
    corte: honesto). Las claves de jugadores distintos con el mismo
    short colisionan como siempre — pérdida honesta del mismo orden que
    la gramática ya acepta. El llegado de fuera modula solo por su
    media temporada en la liga (la otra mitad no es del mundo —
    honesto). La cesión de invierno intra-liga no cambia la propiedad
    en la composición: sale y vuelve dentro de la misma temporada — en
    evolveStep es invisible para la colocación y existe solo en el
    digest partido y en la textura viva.
  · **Fuerza escalar congelada — abstracción documentada**: TEAM strength
    no se recompone en enero (ya está congelada para lesiones y forma
    todo el año — la misma abstracción, ni mejor ni peor). La textura
    del movimiento vive en el personal: el Pichichi, las alineaciones
    de la base de datos, las noticias. Refinar la fuerza mid-season
    sería pieza separada con medición propia.
  · **Noticias de la ventana** (packboot/league + i18n, gramática
    factual de la casa, categoría Liga/Fichajes): la agregada al abrir
    enero («El mercado de invierno se cierra con {n} movimientos en la
    Liga.») y hasta DOS individuales de la mayor media/med ≥ 70 con la
    textura de época («{name} llega al {to} en el mercado de invierno
    — el club refuerza la segunda vuelta.» / la de cesión joven). Las
    llegadas externas de calidad son la noticia del bombazo de invierno
    — el Higuaín del mundo divergente se anuncia como tal. 2-3
    plantillas × 7 idiomas cuando se implemente.
  · **Verificación pre-registrada para el harness de implementación**
    (números de La Liga 2000/01 salvo marca de era): volumen de la
    ventana en banda [3,8] llegadas totales en el arco de era 2000
    escalando al alza por era (verificado en semillas 2010/11 y
    2024/25 con bandas [8,16] y [12,24]); cesiones ~la mitad del
    movimiento (banda [35%,65%]); 100% de cesiones intra escalón abajo;
    llegada externa con datos reales del digest de la temporada (edad y
    media coherentes con el dato); cuarentena del usuario en las dos
    direcciones; determinismo bit a bit en node (misma ventana en la
    recomposición); la mutación en vivo reaplicada tras save+load idéntica
    (Pichichi partido del movido: goles en los dos clubes bajo sus dos
    claves); digest fusionado verificado con cirugía (el movido con
    goles en ambos clubes modula por la suma acotada); el cedido de
    invierno vuelve solo en verano; noticias en diario; i18n vivo sin
    huérfanas; y el control negativo: sin digest internacional la
    ventana degrada a intra-liga sin ruido ni huecos.
  · **Lo que NO es v1** (documentado, no implementar): salidas de la
    liga al exterior en enero (medidas del mismo orden que las
    entradas — el balance agregado no miente sin ellas, y no drenar la
    liga protege las plantillas de la textura), la ventana de fichajes
    del usuario cerrándose en febrero-septiembre (pieza de UI con
    superficie de decisión — hoy el mercado del usuario es
    siempre-abierto y así se queda en v1), ofertas de clubes IA por
    jugadores del usuario en enero (misma coordinación que la pieza 2
    de cesiones), recomposición de la fuerza escalar mid-season, fees
    de cesión y opciones de compra, cesiones de invierno que extienden
    un año más (13.1% real — la recesión veraniega cubre la textura),
    la reparación de la duplicación preexistente del fichaje del
    usuario que sigue marcando para su ex-club (deuda honesta aparte —
    la ventana no la empeora: el movido de enero SÍ sale del roster de
    origen porque es movimiento del mundo, no del usuario).
  · **Límites honestos conocidos**: la llegada externa es anclaje
    controlado a la realidad (el mismo del mercado internacional — en
    el mundo divergente profundo, T+8, los jugadores reales de la
    temporada ancla ya habrían debutado o estarían en el mundo: el
    dedupe por qid contra el mundo compuesto es obligatorio y la
    hornada sintética del slice 5 nunca es candidata); el volumen de la
    era 2000 es fino por realidad+cobertura — el dial de era se calibra
    en implementación y el instrumento de medición vivo decidirá la
    cifra exacta dentro de la banda pre-registrada; la dirección de los
    traspasos intra-liga se simplifica a «excedente hacia vacante con
    sesgo de fuerza» (la medición de terciles mezcla corrientes — el
    diseño reproduce la dominante, no el ruido).

  IMPLEMENTACIÓN cerrada (2026-12-13 madrugada; harness propio
  `tools/visual/smoke-invierno.mjs` 50/50 e instrumento
  `tools/visual/mide-invierno.mjs` 24/24):
  · **`winterPass` vive en evolution.js y evolveStep la consume como
    primer acto del paso**, exactamente en la gramática cerrada: copias
    superficiales, nunca mutación del input, puertas hash por
    identidad+año, cuarentena total del usuario, topes 2 in/2 out,
    suelos posicionales, dorsal honesto reparado (un dorsal ausente o
    inválido ya no se conserva por accidente) y escalado por era. Los
    tipos quedan separados: `xtransfer` entra en la propiedad de verano;
    `transfer` la muta dentro de la liga; `xloan` e intra-`loan` solo
    ocupan la sombra de la media temporada y vuelven solos. La llegada
    externa joven sin curva documentada recibe la guarda modesta de la
    casa (+4 de techo solo hasta los 21, como `toPackShape`): no nace
    muerta ni recibe futuro inventado.
  · **La composición es medida, no negociada**: en La Liga 2000/01 →
    T+10 los volúmenes salen 7,6,3,8,5 en la era casa y 15,9,8,13,12 al
    cambiar de era, todos dentro de banda; externas 19/29 = 65.5% en la
    era casa; cesiones 42/86 = 48.8% agregadas; 17/17 cesiones intra
    bajan escalón; 55 llegadas externas únicas coherentes con su digest
    real (qid/nombre/media/posición/edad) y cero reentradas; unicidad
    del mundo T+10 intacta. Las semillas 2010/11 y 2024/25 caen en sus
    bandas pre-registradas (14 y 14). El control negativo sin digest
    degrada a 7 movimientos solo intra-liga/cesiones. La cirugía del
    digest fusionado es exacta: +1 en origen y +1 en destino envejecen
    como +2 único; +1/−1 compensan a 0.
  · **El canal de datos quedó cableado de verdad**: packboot descarga
    `intlByYear` para todo el arco recomputado y pre-deriva
    `payload.winter` tanto en el arranque como en cada transición. La
    temporada viva nueva consume el digest de SU año y la memoria
    derivable `winterSeen` recomputada — nada se persiste como estado.
    `bannedIds` se deriva también de la plantilla viva del usuario para
    que un internacional fichado no reentre por la ventana.
  · **La aplicación viva es re-derivación, no mutación guardada**:
    league.js cruza la ventana al terminar `ceil(ROUNDS/2)` (J19 en la
    Liga), restaura siempre la copia prístina del índice ligero y
    reaplica el mismo paquete si `results.length` ya pasó el corte.
    Cargar una grabación anterior desaplica limpio; cargar una posterior
    reproduce rosters bit a bit; las noticias no se duplican. El
    Pichichi del movido queda partido en las dos claves club|short y la
    cosecha usa `leaguePlayersForDigest` — la derivación pura que
    reinserta al movido en su origen solo para contar la temporada
    jugada.
  · **Dedupe vivo de la frontera del usuario**: si el usuario fichó al
    mismo ancla internacional antes de enero, la llegada externa se
    desvanece en vivo en vez de duplicarlo, y la agenda internacional
    deja de ofrecer a los externos una vez cruzada la ventana (cesión
    incluida). La composición completa sigue siendo bit a bit en la
    carrera sin intervención; cuando el usuario interviene, esta guarda
    evita la duplicidad aunque la ventana pre-derivada no pueda
    recomputar cascadas completas sin inflar el payload — límite
    honesto y acotado.
  · **Noticias e i18n**: agregada factual + hasta dos individuales
    med≥70, categoría Liga, traducidas en los idiomas vivos; el
    offseason sigue siendo solo verano. Los sintéticos de ascensos
    quedan fuera por construcción. Las carreras legadas sin
    `payload.winter` no muestran la textura mid-season de esa temporada
    — degradación visual honesta; la composición posterior no empeora
    porque el digest agregado del jugador sigue resolviéndose por la
    clave donde jugó.
  · Las oráculos de los harnesses del mundo vivo quedaron alineadas
    con el canal (`tools/visual/oracle-intl.mjs` +
    `leaguePlayersForDigest`); los instrumentos históricos de brazos
    anteriores apagan explícitamente `winterFn` para medir su slice sin
    confundirla con la ventana nueva.

- **Slice 14 — La renovación de contratos como decisión del jugador
  (superficie UI, no motor) — MEDICIÓN EJECUTADA, DISEÑO CERRADO E
  IMPLEMENTACIÓN VERIFICADA — la primera deuda viva del epílogo §7:
  «la renovación de contratos de empleados como decisión del jugador —
  hoy es automática — y la misma decisión para JUGADORES al expirar su
  contrato — hoy la decide el veredicto determinista; el estado ya está
  para cuando la UI la quiera consumir». MEDICIÓN PRIMERO ejecutada con
  el instrumento versionado `tools/visual/mide-renovaciones.mjs` (sonda
  de la pipeline real de evolución — no toca el juego) + inventario
  honesto de las superficies verificado en el código. DISEÑO CERRADO
  documentado aquí ANTES de implementar, según el protocolo del tronco:
  esta tanda no lleva NI UNA línea de motor.

  Medición ejecutada (cifras del instrumento, La Liga 2000/01, 6 veranos
  de carrera con la evolution.js viva — envejecer por curva, retiradas,
  traspasos IA y cesiones reales; fichaje sintético de recambio solo para
  no sesgar el volumen a la baja, simplificación documentada en la
  cabecera de la sonda):
  · **El volumen de decisiones es de ~7 contratos de jugador por
    temporada** (44 en el Málaga y 42 en el Real Madrid en 6 veranos —
    7.3 y 7.0/año), más **~2.7 contratos de empleado** (Monte Carlo de
    300 carreras × 8 años sobre 8 puestos, arranque ri(2,4) y renovación
    ri(2,3) como la automática actual: media global 2.73, p90 de 5-6 en
    los años pico). Total: ~10 eventos contractuales/temporada — la
    cifra que dimensiona la superficie: suficiente para que una pantalla
    de verano tipo muro de decisiones fuera pesada, perfectamente
    manejable repartida durante la temporada.
  · **La distribución no es plana**: el verano 1 apenas tiene 1-2
    expiraciones (los contratos mínimos son de 1-2 años y solo los
    veteranos firman tan corto) y el grueso llega del verano 2 en
    adelante (picos de 8-11). La superficie tiene una temporada entera
    de rodaje antes de morder — textura amable de arranque, no muro.
  · **Las salidas de frustración existen y son el corazón de la
    feature**: el veredicto automático deja marchar libres a jugadores
    que el usuario plausiblemente querría conservar — medido con nombre:
    Pedro Munitis (med 81, 28 años) y Francisco Pavón (med 80, 23 años)
    se marchan libres del Real Madrid en el verano 2003 sin que nadie
    pregunte. Son 2 de 7 salidas en el Madrid en 6 años (el resto,
    veteranos de final de ciclo y prescindibles — correcto) y 0 de 10
    en el Málaga (plantilla más llana: el veredicto acierta más). La
    frecuencia es baja pero el impacto es máximo: perder gratis al
    canterano de 23 años que estás formando es exactamente la herida
    que esta superficie existe para cerrar.
  · **El coste de renovar es dinero real y creciente**: revalúo a
    mercado medido — la renovación de Iker Casillas en 2004 cuesta
    +5.4/sem (el juvenil que creció cobra su mejora de golpe), la media
    de ese verano en el Madrid es +1.27/sem por renovación; los
    veteranos en declive renuevan a la baja (deltas negativos en 2005-
    2006 — honestidad simétrica). Consecuencia de diseño directa: el
    botón de renovar TIENE que enseñar el sueldo nuevo antes de firmar
    — ocultarlo sería la mentira de siempre.
  · **Renovar pronto es más barato que renovar tarde** (emergente del
    modelo, verificado en las cifras): el revalúo se hace con la media
    del momento de la firma — el jugador en crecimiento firmado en
    marzo cuesta menos que el mismo jugador firmado en junio tras su
    temporada de desarrollo. Es la textura real de los clubes (atar
    temprano al talento) y premia la atención del usuario sin regalar
    nada: el sobrecoste se paga desde la semana de la firma.

  Inventario honesto de superficies (verificado en el código):
  · **Las fichas ya enseñan el contrato**: la ficha de la alineación
    trasplantada pinta `contractEnd` y el sueldo real (app.js seedAliPro,
    ladrillo del slice 9); la ficha del manager lee el mismo dato. La
    tabla de Plantilla NO tiene columna de contrato — hueco exacto para
    la visibilidad pasiva.
  · **No existe NINGÚN precedente de decisión reactiva en el juego**:
    las noticias del diario son lectura muerta (no accionables), las
    superficies de decisión actuales son de exploración (mercado,
    candidatos de empleados, promoción de perlas) — el usuario busca y
    elige, nunca responde. La renovación es la primera superficie del
    tipo «responder a una situación que madura» — el diseño ancla en la
    exploración proactiva (ficha/plantilla), no inventa un buzón nuevo.
  · **El veredicto del verano es consumido dentro de continueSeason**
    (packboot, post-evolución): cualquier decisión del usuario tiene que
    estar tomada y persistida en el save ANTES de pulsar «terminar
    temporada» — la arquitectura empuja a decidir durante la temporada,
    nunca en una pantalla intermedia de verano que no existe.
  · **La renovación automática de empleados NO es determinista** (2 +
    Math.floor(Math.random()*2) en packboot) y NO revalúa el sueldo —
    el empleado cobra lo del día de su fichaje toda la vida (subvención
    invisible, la misma mentira que el slice 9 cerró para jugadores).
  · **Despedir a un empleado cuesta indemnización (severance) y hoy es
    la ÚNICA vía de cambiar de profesional**: no existe dejar expirar
    el contrato — la salida gratis al final de contrato, la textura
    real más común del banquillo, no está en el juego.
  · **El estado del slice 9 ya está para consumir**: contractEnd y wage
    cruzan bit a bit, las noticias de renovación/salida libre existen
    traducidas en 7 idiomas y la gramática de determinismo por
    identidad+año (`|ctry` / `|ctrx` / `|rnw`) es la casa.

  DISEÑO CERRADO:
  · **PRINCIPIO RECTOR — el default pasivo es exactamente el mundo de
    hoy**: una carrera que nunca toca la superficie se comporta bit a
    bit como ahora (veredicto determinista del verano para jugadores,
    renovación automática para empleados). La superficie solo AÑADE
    control: cero regresión por omisión, cero migración obligada.
  · **El momento es durante la temporada, en el último año de
    contrato** — no hay pantalla de verano. Un jugador es renovable
    cuando `contractEnd === añoInicioTemporada + 1` (expira en el junio
    que cierra la temporada en curso). Renovar antes no se puede en v1
    (volumen medido: abrir dos años duplicaría el ruido; el último año
    es la textura real del drama contractual). La decisión se persiste
    en el save en el momento de tomarla — nada queda pendiente para la
    transición.
  · **La oferta de renovación es un gesto único y honesto**: el usuario
    pulsa «Renovar contrato» en la ficha, ve ANTES de confirmar la
    duración exacta (determinista: `yearsFor(med, age, pot, seed +
    '|rnw|' + targetYear)` — la misma tirada que el verano, así que la
    vista previa es la verdad) y el sueldo nuevo (revalúo a mercado
    con la media/edad actuales, delta contra el actual). Al confirmar:
    1) tirada de aceptación del jugador (abajo), 2) si acepta, el
    contrato se firma EN VIVO: nuevo `contractEnd = targetYear + años`
    y `wage` revaluado con efecto inmediato — la nómina sube (o baja)
    desde la semana de la firma, no en verano: renovar pronto al
    talento es más barato en media pero se empieza a pagar antes —
    esa tensión ES la decisión.
  · **El jugador tiene palabra — la aceptación no es un derecho**:
    tirada determinista por identidad+año (semilla propia `'|rnw-dec|'`,
    independiente del veredicto de verano) con probabilidad de rechazo
    honesta del lado del jugador SOLAMENTE — los factores club-side del
    exitPct viejo (el club no ofrece al prescindible, el club se desvive
    por su estrella) desaparecen porque el club SÍ está ofreciendo:
    base 6% (el que quiere aire nuevo existe), +12 si edad ≥ 33, +6 si
    edad 30-32 (el veterano quiere elegir su final), −3 si edad ≤ 24,
    acotada a [2, 30]. El factor de minutos (el suplente quemado quiere
    salir — la textura más real de todas) queda DOCUMENTADO como
    refinamiento futuro: en septiembre no hay minutos que medir y la
    señal rica del slice 12 se hornea al final de temporada — v1 no
    miente con ella a medias.
  · **El rechazo se recuerda y es coherente**: si el jugador rechaza,
    el save lo persiste (`contractRefusal: targetYear` en la ficha del
    jugador — estado nuevo mínimo), la superficie muestra «no quiere
    renovar — se marchará libre al terminar contrato», no se puede
    reintentar esa temporada (una respuesta por jugador y temporada:
    nada de granja de re-tiradas) y el verano lo respeta: la salida
    libre es FORZOSA para ese jugador en continueSeason aunque el
    veredicto determinista general hubiera renovado. Narra igual en el
    diario — la gramática de salida libre ya existe.
  · **El no-ofertado sigue el cauce de hoy bit a bit**: quien llega al
    verano sin oferta del usuario comparece al veredicto determinista
    del slice 9 EXACTAMENTE como ahora (el exitPct completo, club-side
    incluido — es la política institucional del club cuando el míster
    no se involucra, abstracción documentada). No hay flag de «dejar
    libre» activo en v1 para jugadores: no ofrecer ya es la vía pasiva
    de soltar, y la venta/transfer-list es deuda mayor documentada (el
    juego no tiene venta de jugadores en ninguna parte).
  · **Empleados: la misma superficie en su pantalla, invirtiendo el
    default**. El empleado en último año (`contractYears === 1`) muestra
    en su tarjeta de Empleados las dos decisiones: «Renovar» (duración
    2-3 años — ahora DETERMINISTA por `hash(emp.id + '|ernw|' + año)`,
    corrigiendo la aleatoriedad medida del inventario — y sueldo
    revaluado a su nivel actual con la vista previa del coste) y «No
    renovar» (toggle reversible). El default sin intervención sigue
    siendo la renovación automática al expirar — pero ahora TODA
    renovación de empleado, automática o manual, revalúa el sueldo a
    su nivel presente (cierre de la subvención invisible medida en el
    inventario; corrección económica honesta y acotada — los sueldos
    de staff son pequeños y el crecimiento por nivel es lo que cuesta
    retener al maestro que formaste, simétrico al juvenil del slice 9).
    «No renovar» marcado: al expirar se marcha libre, SIN indemnización
    — la primera vía de salida sin coste, la textura real del banquillo
    que hoy no existe; el puesto queda vacante y el mercado de
    candidatos responde como siempre. Incentivo correcto verificado en
    diseño: como la automática TAMBIÉN revalúa, no intervenir no es
    más barato que intervenir — la pasividad no prima.
  · **Visibilidad pasiva — la superficie se anuncia sola**: columna
    «Contrato» en la tabla de Plantilla (el año, marcado cuando es el
    último) + una noticia de pretemporada en el diario («N jugadores
    entran en su último año de contrato» — factual, gramática de la
    casa, 7 idiomas) + el estado visible en la ficha. La ficha de la
    alineación trasplantada ya pinta el año — el control de renovación
    vive en la ficha del manager y en Plantilla; la alineación es
    territorio de la línea de pantallas y solo consume el mismo estado.
  · **Determinismo total verificable**: duración, aceptación y coste son
    funciones puras de identidad+año+estado — reproducibles desde el
    harness con las mismas entradas, sin azar de sesión. El único
    estado nuevo persistido es `contractRefusal` (jugador, sparse) y el
    toggle `noRenew` (empleado, sparse) — migración cero: ausencia =
    nunca intervenido.
  · **Lo que NO es v1 (documentado, no implementar)**: factor de
    minutos en la aceptación (necesita la señal de temporada jugada —
    refinamiento futuro honesto), renovación anticipada a 2+ años,
    negociación salarial con prima sobre mercado (el jugador difícil
    que pide más — hoy la curva es la única gramática), cláusula de
    rescisión (sigue el hueco de la ficha en guion), venta/
    transfer-list de jugadores (deuda mayor), ofertas de renovación
    DESDE la cantera o hacia cedidos (la pieza 2 de cesiones aún no
    tiene superficie — cuando llegue, consume este mismo estado),
    respuesta de empleados con rechazo (los profesionales del club no
    se niegan a seguir en v1 — su mercado de candidatos ya modela la
    rotación).

  Verificación cuando se implemente (harness propio
  `tools/visual/smoke-renovaciones.mjs`): arranque sin superficie en
  jugadores no-renovables (control negativo — fuera de último año no
  hay botón), vista previa exacta de duración+coste contra la gramática
  determinista, firma en vivo con contractEnd/wage nuevos y nómina
  movida en la semana, aceptación y rechazo forzados por cirugía de
  semilla reproducibles, rechazo persistente que FUERZA la salida libre
  en la transición aunque el veredicto general renueve (la pieza
  delicada), no-ofertado con veredicto idéntico al mundo sin superficie
  (regresión pasiva bit a bit), empleado renovado con revalúo, «no
  renovar» con salida libre sin indemnización y vacante, automática
  revaluada igual que la manual, noticias en los idiomas vivos, save/
  load bit a bit del estado nuevo.

  IMPLEMENTACIÓN: HECHA y verificada end-to-end (2026-12-13 madrugada
  III). Piezas vivas:
  · **Jugadores.** En el último año (`contractEnd === targetYear`) la
    ficha ofrece «Renovar contrato» con vista previa exacta de duración,
    año final, sueldo nuevo y delta semanal en dinero decimal. La respuesta
    del futbolista es la tirada determinista independiente `|rnw-dec|`;
    si acepta, `contractEnd` y `wage` se firman en vivo y la nómina se
    mueve desde esa semana. Si rechaza, `contractRefusal: targetYear`
    queda persistido sparse, la ficha muestra «no quiere renovar» y
    continueSeason fuerza la salida libre aunque el veredicto pasivo
    hubiera renovado. El no-ofertado sigue el veredicto del slice 9 sin
    una línea de cambio. Visibilidad pasiva: columna «Contrato» en
    Plantilla, marca de último año/no renueva y noticia factual de
    pretemporada.
  · **Empleados.** En `contractYears === 1` la tarjeta muestra duración
    y coste antes de firmar. La duración 2-3 es ahora determinista por
    `hash(emp.id + '|ernw|' + targetYear)` y compartida por manual y
    automática; TODA renovación revalúa el sueldo al nivel presente.
    «No renovar» es toggle reversible y sparse: al expirar el empleado
    se marcha libre, sin indemnización, y el puesto queda vacante con su
    mercado de candidatos.
  · **Transporte exacto del potencial.** La implementación destapó un
    hueco fino: el mercado solo transportaba `potential` en profesionales
    de ≤21 años, así que un protegido de 22-23 (control real: Carles
    Puyol 2000/01, med 83/pot 88) podía firmar y previsualizar con
    `pot=med` mientras el verano leía su `potencial_max` del pack. Ahora
    el potencial documentado viaja en toda entrada profesional del
    mercado y `sign()` lo copia a la plantilla. La lectura del ojeador
    juvenil sigue acotada a ≤21: el transporte nuevo es estado contractual
    exacto, no una revelación extra de UI.

  Verificación final: `tools/visual/smoke-renovaciones.mjs` **64/64**
  (control negativo fuera de último año, semilla runtime↔pack del
  sin-qid, vista previa exacta con decimales, firma en vivo y nómina,
  aceptación/rechazo reproducibles por cirugía, rechazo forzando salida
  libre contra un veredicto pasivo renovador, no-ofertado pasivo,
  empleados manual/automática/no-renovar sin indemnización, vacante,
  save/load bit a bit, i18n vivo en los 7 idiomas y el control Puyol de
  potencial 22-23); regresión `smoke-contratos` PASS TOTAL y
  `smoke-entretemporada` 13/13; batería npm test 18/18, npm run build OK
  y orphan-i18n sin hallazgos. La composición anual no cambia: el punto
  de motor es solo respetar la decisión persistida dentro de
  continueSeason.

- **Slice 15 — Los consumidores reales de la reputación — MEDICIÓN
  EJECUTADA Y DISEÑO CERRADO, SIN UNA LÍNEA DE MOTOR** — la segunda
  deuda viva del epílogo §7: «la reputación sin consumidores reales».
  La deuda nació de la decisión documentada en evolution.js al crear el
  objeto career: «La reputación NO está: nada la consumiría aún y el
  estado sin consumidor es mentira en reposo». MEDICIÓN PRIMERO con el
  instrumento versionado `tools/visual/mide-reputacion.mjs` (composición
  real de 10 años por evolveStep + arquetipos de carrera reproducibles —
  no toca el juego) + inventario honesto de TODAS las superficies
  verificado en el código. DISEÑO CERRADO documentado aquí ANTES de
  implementar, según el protocolo del tronco: esta tanda no lleva NI
  UNA línea de motor.

  Inventario honesto de superficies (verificado en el código,
  2026-12-13 madrugada IV):

  · **Fichajes del usuario — CONSUMIDOR REAL principal.** `sign()` en
    league.js es transaccional pura: precio, presupuesto/caja,
    duplicado — no hay voluntad del futbolista ni del club vendedor.
    Consecuencia medible en el arranque: el Numancia puede fichar a
    Luís Figo del Real Madrid si le llega el dinero, algo imposible en
    el fútbol real. Estado ya disponible: med/age del jugador, club de
    origen identificable por la entrada del mercado (el pack vivo tiene
    la plantilla de cada club IA — su fuerza es derivable con la misma
    `strengthOfSquad` del slice 11, exacta contra el registro), la
    plantilla viva del usuario en runtime y el career.history/palmares
    persistido. Señal que falta: solo la regla de decisión. Nada de
    estado nuevo.
  · **Renovaciones de jugadores — CONSUMIDOR REAL.** El slice 14
    introdujo la voluntad player-side determinista `|rnw-dec|`, pero su
    `refusalPct(age)` depende SOLO de la edad: un crack de 26 años en el
    colista tiene exactamente la misma voluntad de quedarse que en el
    campeón — la mentira que la reputación cierra. Estado disponible:
    med del jugador, reputación derivable del club. Señal que falta:
    solo la modulación.
  · **Empleados/candidatos — aspiracional menor.** El mercado de
    candidatos se materializa al fichar sin voluntad del empleado.
    Podría escalar la calidad de los candidatos con la reputación, pero
    el impacto jugable es de segunda fila y los empleados no tienen
    escala comparable (no hay med). NO es v1.
  · **Ojeos/juveniles — aspiracional menor.** El juvenil de cantera
    ajena entra por sign() sin voluntad. Mismo tratamiento que un
    fichaje si acaso; no merece superficie propia en v1.
  · **Directiva/confianza/empleo del míster — NO EXISTE la feature.**
    No hay confianza, no hay despido del usuario, no hay expectativas.
    La reputación sería input de esa feature entera — implementarla
    «para la directiva» sin directiva sería otra mentira en reposo.
    NO es v1; queda como la candidata natural a consumir reputación en
    cuanto exista.
  · **Economía/patrocinio/taquilla/presupuesto — PARCIALMENTE YA
    EXISTE sin reputación.** El presupuesto del año siguiente escala
    ×1.5/×1.25/×1.1/×1 por la posición final (packboot, memoria de una
    temporada); la taquilla usa la posición viva en la tabla + appeal
    del estadio + factor de división; tvIncome/startMoney/startBudget
    del arranque YA derivan de la fuerza de la plantilla del club
    elegido (`200 + userStrength·8` etc. — la economía inicial ES una
    reputación implícita). Modularlas además por reputación sería doble
    conteo de la misma señal. NO es v1.
  · **Invitaciones europeas — NO es consumidor ni debe serlo.** La
    clasificación europea es por mérito deportivo puro (1-4 ucl, 5-6
    uefa). Europa por nombre sería anti-deportivo.
  · **Cambio de club del míster — NO EXISTE nada.** Feature entera
    propia (ofertas de otros clubes, carrera del míster multi-club).
    Fuera de v1 salvo evidencia contraria — la medición no la aporta.
  · **Mercado interior IA — YA TIENE su escala.** Los clubes IA usan
    `strengthOfSquad` derivada del slice 11 para inquietud y casación.
    El usuario está en cuarentena: no hay intersección.
  · **Asimetría honesta usuario↔IA (justificación de diseño, no
    defecto)**: los clubes IA se juzgan por su plantilla y les basta —
    su plantilla ES su verdad completa porque no juegan partidos con
    intención. El club del usuario es el único cuyos resultados divergen
    de lo que su plantilla predice (por la gestión del míster — la
    fantasía del juego), así que es el único que necesita memoria de
    resultados. La memoria existe justo donde hace falta y en ningún
    sitio más.

  Medición ejecutada (cifras del instrumento, La Liga 2000/01 real):
  · **Escala viva de comparación**: `strengthOfSquad` del mundo
    compuesto a 10 años vive en [52, 84] — mediana 61→59, los grandes
    76-84, los chicos pegados al suelo 52. El arranque separa 27 puntos
    del Madrid (79) al Numancia/Oviedo (52). Es la regla de medir de
    todas las comparaciones.
  · **La evidencia fuerza↔posición es real pero rala**: regresión del
    arranque (posición real T-1 del pack × strength del registro, 17
    clubes — los ascendidos no tienen pp): pendiente 0.45 posiciones por
    punto de fuerza, posMedia 9.0 en fuerzaMedia 64.3. La varianza es la
    realidad (el 4º de verdad tenía s58 — Zaragoza; el 5º s79 — Madrid,
    era la era pre-galáctica). La inversa da la FUERZA IMPLÍCITA de un
    resultado: pos 1→82.2, pos 4→75.5, pos 9→64.3, pos 12→57.6,
    pos 17→46.4, pos 20→39.7. En Segunda el mérito se devalúa −13
    (calibrado con la diferencia de medias entre divisiones): pos 1
    div2→69.2 — el campeón de Segunda rinde como un equipo medio-bajo
    de la élite, exactamente lo que son los ascendidos reales (s52-57
    cuando llegan).
  · **La candidata de EXCESO quedó condenada por la propia medición**:
    la primera aproximación (reputación = plantilla + exceso de
    rendimiento sobre lo esperado) penaliza el techo — un club con
    plantilla 84 no puede superar la posición 1, así que su exceso
    máximo es cero y la memoria solo podía BAJARLE: el campeón sostenido
    salía 0.2 puntos por debajo de su plantilla siendo campeón año tras
    año. La candidata de BLEND no tiene esa asimetría: quedar 1º siempre
    aporta la fuerza implícita alta de 82.2, no exceso cero. Contrastada
    y descartada la de exceso, la blend es la implementación.
  · **Separación entre arquetipos bajo la candidata final** (blend
    w=0.5, memoria larga halflife 2.5, bonus de títulos — tras 8
    temporadas): campeón sostenido **83.4** (plantilla 84 — el bonus de
    títulos le devuelve casi entera la plantilla y es el único techo
    del universo), grande irregular **77.1** (plantilla 80 — la
    irregularidad le cuesta 3 puntos reales), proyecto ascendente
    **77.1** (empatado con el irregular tras coronarse — correcto: dos
    grandes a efectos de fichaje), yo-yo **59.8** ≈ plantilla 60, menor
    sin títulos **58.9** (plantilla 61 — quedar 10º-15º todos los años
    pesa). Jerarquía final: campeón ≫ proyecto ≈ irregular ≫ yo-yo ≈
    menor. El campeón NO supera mucho a su plantilla porque la plantilla
    ya es la consecuencia de ser grande — lo que la memoria impide es
    que una plantilla heredada sin resultados mantenga la reputación
    inflada: exactamente el comportamiento correcto.
  · **La prueba de que la memoria es señal y no ruido (K1)**: misma
    plantilla fija s=68, una trayectoria de mérito (pos 2º-4º ocho años)
    contra una de fracaso (14º-17º): separación de **13.8 puntos** de
    reputación — el control sin memoria da 0.0. 13.8 puntos es la
    distancia Madrid-Málaga: una trayectoria de mérito sostenido
    convierte a un club medio en destino de cracks, como en el fútbol
    real.
  · **La curva que el jugador sentiría (trayectoria del proyecto
    ascendente)**: 56.5 → 60.1 → 63.4 → 66.8 → 69.2 → 71.7 → 74.3 →
    77.1 en ocho temporadas — construir un club se nota año a año, no
    de golpe. Convergencia de la memoria medida: la temporada pasada
    pesa 24%, las últimas tres el 56%, el 90% del peso en 9 temporadas
    — ni instantánea ni geológica.
  · **Reputación inicial T0 sin estado nuevo** (blend de la plantilla
    con la fuerza implícita de la pos_prev real del pack — una sola
    temporada de memoria real, gratis): Deportivo **80.1** (campeón
    vigente y por encima del Madrid — correcto en 2000), Barcelona 79.0,
    Valencia 76.4, Madrid 76.1 (quedó 5º pre-galácticos), Málaga 60.8,
    Osasuna 57.0 (ascendido: sin memoria, su plantilla — la honestidad
    del recién llegado), Oviedo 50.3, Numancia 49.2.
  · **Calibración del consumidor de fichajes sobre el mercado real
    2000/01** (las 12 entradas top del arranque, regla candidata
    `pct = clamp(50 + 4·(repUsu − repOrigen) + nivel, 3, 97)` con
    `nivel = 2·max(0, med − repOrigen)` — el crack que se siente grande
    para su club quiere salir): siendo Madrid (rep 76.1) aceptación
    media **69%** — los cracks de Deportivo/Barcelona al 53-64% (la
    puja entre grandes es moneda al aire: Luis Figo lo hizo esa misma
    temporada real), los de clubes medianos al 97%; siendo Málaga (rep
    60.8) media **11%** — el mercado de cracks se cierra salvo Nadal del
    Mallorca (club mediano) al 55%; siendo Numancia **3%** — cerrado del
    todo. La pendiente m=4 es la candidata: m=3 deja demasiado abierto
    el mercado al chico (Nadal 28% al Numancia), m=6 lo vuelve binario.
  · **La fantasía del manager medida de punta a punta (K5b)**: el mismo
    Málaga tras 8 años de proyecto ascendente coronado (rep 77.1) pasa
    del 11% al **68%** de aceptación media sobre el mismo mercado de
    cracks — Figo 3% → 60%, Cañizares 17% → 82%. Construir compra
    voluntad. Es exactamente la promesa del juego y ahora tiene cifra.
  · **Calibración de renovaciones** (candidato: el refusalPct del
    slice 14 × `clamp(1 + (med − rep)/25, 0.5, 2)`): crack de 26 años
    med 88 en club rep 60 rechaza al **12%** (base 6% — el doble: se
    quiere ir), el mismo crack en club rep 82 al 7%; el corriente en
    club grande baja al 4% (se quiere quedar), en club chico sube al
    10%; el veterano de 33 med 80 en club rep 60 se niega un **32%** de
    las veces contra el 14% en un club rep 85; el joven protegido med 79
    en rep 62 solo 5% — la juventud sigue atando como en el slice 14.

  Diseño cerrado:

  · **Cero estado nuevo — derivación determinista pura** (la regla de
    oro del slice 11 aplicada otra vez). La reputación del club del
    usuario NO se persiste: se deriva en el momento de consumirse de la
    plantilla viva + career.history + career.palmares, que ya existen y
    ya cruzan el save/load bit a bit. La de los clubes IA es
    `strengthOfSquad` de su plantilla del pack vivo, ya exportada.
  · **La fórmula (candidata final medida)**:
    `rep = 0.5·S + 0.5·(R_hist + bonusTitulos)`, donde:
    - `S` = strengthOfSquad de la plantilla viva del usuario en runtime
      (media de los 14 mejores ×2 −84, acotada [52,95] — la misma
      gramática del slice 11).
    - `R_hist` = media ponderada temporal de la fuerza implícita de las
      posiciones de career.history, decay exponencial halflife 2.5
      temporadas: cada entrada aporta `impl(pos, div)` con
      `impl(pos,1) = 64.3 + (9 − pos)/0.45` e `impl(pos,2) = impl(pos,1)
      − 13` — la inversa de la regresión medida del arranque real. La
      ponderación es `exp(−ln2/2.5 · edad)` normalizada por la suma de
      pesos presentes (la primera temporada jugada pesa sola).
    - `bonusTitulos` = misma ponderación temporal sobre las entradas de
      career.palmares: liga +2, copa nacional +1.5, europea (ucl/uefa)
      +3, liga2 +1 — los títulos pesan más que la posición ordinal que
      los describe (el campeón real supera en reputación a la suma de
      sus fichas y el techo implícito 82.2 de pos 1 no lo expresa solo).
    - Parámetros medidos: w=0.5 (la memoria manda la mitad — K1
      separación 13.8 puntos; w=0.3 la deja en ~8 y la construcción
      apenas se siente), halflife 2.5 (50% del peso en 3 temporadas —
      ni instantánea ni geológica), DELTA2=13 (la devaluación real de
      Segunda por la diferencia de medias de las divisiones).
  · **El arranque T0**: sin career todavía, la reputación inicial es el
    mismo blend con una sola temporada de memoria real — la pos_prev
    (pp) real del pack si existe: `rep0 = 0.5·S + 0.5·impl(pp)`; los
    ascendidos sin pp arrancan en su plantilla — la honestidad del
    recién llegado. Cuando el career tiene entradas propias, la pp del
    pack ya no se usa: la memoria es SOLO de lo que el usuario jugó.
  · **Consumidor v1 nº 1 — la voluntad del jugador en fichajes**: al
    firmar, el futbolista responde con tirada determinista por
    identidad+temporada (misma disciplina que `|rnw-dec|` — semilla
    propia `|sign-dec|`, una respuesta por temporada, sin granja de
    re-tiradas):
    `pct = clamp(50 + 4·(repUsu − repOrigen) + 2·max(0, med − repOrigen), 3, 97)`.
    `repOrigen` es strengthOfSquad de la plantilla del club vendedor en
    el pack vivo — transportada en la entrada del mercado al derivarla
    (el derive se regenera cada boot: no es estado nuevo, es derivación
    cableada como la del slice 11). La UI muestra la respuesta como en
    el slice 14 («no quiere venir» / acepta) y el rechazo persiste la
    temporada — no hay re-intento infinito. Probabilístico, nunca una
    prohibición: el 3% irreducible es el fichaje imposible que aun así
    se da (existe en la realidad). Las entradas de ojeo inferior
    (juveniles) usan la misma regla con la fuerza del club de la cantera
    — documentado, sin trato especial.
  · **Consumidor v1 nº 2 — la modulación de la renovación**: el
    `refusalPct(age)` del slice 14 se multiplica por
    `clamp(1 + (med − rep)/25, 0.5, 2)` — el crack en club pequeño se
    quiere ir, el corriente en club grande se quiere quedar, con las
    magnitudes medidas arriba. Nada más cambia en la gramática del
    slice 14: misma tirada, mismo persistido, misma UI.
  · **Visibilidad honesta**: la reputación es una vista derivada, no un
    estado — y como tal puede mostrarse. Recomendación v1 (a decidir en
    la implementación): lectura informativa del prestigio en la pantalla
    de club con su desglose (plantilla/memoria/títulos) — el feedback
    de construcción es la recompensa visible de la fantasía medida en
    K5b. Lo que NO se muestra nunca: números de reputación de clubes IA
    (no hay pantalla que los sostenga — la comparación la hace el
    jugador al mirar plantillas, como siempre).
  · **Determinismo total**: la fórmula es pura de la composición y del
    career persistido; las decisiones llevan la semilla de siempre
    (identidad + temporada); reproducible en node bit a bit contra la
    evolution.js viva — el instrumento de esta medición ES la oráculo.
  · **Compatibilidad**: las carreras legadas sin career funcionan con
    memoria vacía — la reputación es su plantilla, degradación honesta
    documentada, sin migración. El arranque de fábrica (data.js
    inventado) no tiene pp ni pack: reputación = plantilla, igual que
    siempre.
  · **Lo que NO es v1 (documentado, no implementar)**: confianza de
    directiva y despido del míster (feature entera propia — la
    reputación es su input natural cuando exista), cambio de club del
    míster y ofertas de otros clubes (feature entera propia), negociación
    salarial en fichajes (la vía real de «convencer con dinero» — hoy
    no existe palanca salarial y el precio va al club, no al jugador),
    voluntad de empleados y candidatos (sin escala comparable), efecto
    en patrocinio/taquilla/TV (doble conteo: la economía del arranque y
    la prima de presupuesto ya derivan de plantilla/resultados),
    reputación de clubes IA más allá de su plantilla (no se persisten
    posiciones IA — sería estado nuevo para mentira en reposo),
    invitaciones europeas por nombre (anti-deportivo), puja entre
    clubes por el mismo jugador, ventas del usuario condicionadas por
    reputación del comprador (no existe la vía de venta con voluntad).
  · **Límites honestos conocidos**: la regresión fuerza↔posición tiene
    la varianza de la realidad (pendiente 0.45 medida con 17 clubes de
    una sola temporada real — recalibrable si entran más packs, la
    gramática no cambia); la fuerza implícita capa el techo en 82.2 y
    el bonus de títulos solo la compensa parcialmente (decisión
    consciente: la plantilla del campeón ya es la consecuencia de ser
    grande — la memoria existe para castigar la herencia sin mérito, no
    para inflar al que ya tiene todo); el yo-yo vive la devaluación de
    Segunda en las dos direcciones (el mérito Y el demérito de la plata
    cuentan menos — abstracción medida); el usuario que juega la liga
    inventada de fábrica no tiene pp ni escala de referencia real —
    reputación de plantilla sola, como siempre.
  · **Verificación cuando se implemente** (harness propio
    `tools/visual/smoke-reputacion.mjs`, a escribir en esa tanda):
    control negativo del arranque sin career (rep = plantilla), T0 con
    pp real del pack exacta contra la oráculo (Deportivo 80.1 / Madrid
    76.1 / Osasuna 57.0 en 2000/01), tirada determinista de fichaje por
    identidad reproducible y sin granja, rechazo persistido sin
    re-intento, la aceptación del crack del grande cerrada al chico y
    abierta al proyecto coronado (oráculo node cableada), modulación de
    renovación en los dos signos sin tocar la gramática del slice 14,
    save/load bit a bit (la reputación no se persiste — se re-deriva
    idéntica), i18n vivo de las cadenas nuevas y control de regresión
    con smoke-renovaciones + smoke-contratos + smoke-entretemporada.

  · **IMPLEMENTADO 2026-12-13 madrugada V (commit propio, harness
    `tools/visual/smoke-reputacion.mjs` 51/51)**: la pieza entera del
    diseño, sin desviarse de la gramática medida:
      — Gramática en `evolution.js` (`PCF.evolution.reputation`):
        impl/compute/signPct/signRoll/renewalFactor con los parámetros
        clavados (w=0.5, halflife 2.5, DELTA2=13). `strengthOfSquad`
        acepta la forma runtime (`.med`) con bit-exactitud preservada
        para la forma pack — el fallback solo se alcanza si falta
        `pcf.media`. `rejectsRenewal` gana el cuarto argumento
        opcional: sin factor reproduce el slice 14 bit a bit
        (verificado 200/200 semillas).
      — Transporte sin estado nuevo: `cs` (strengthOfSquad del club
        vendedor) viaja en el digest internacional — réplica Python de
        la gramática validada bit a bit contra JS en 20 clubes antes de
        regenerar los 27 digests — y `repOrigen` en TODAS las entradas
        del derive de packboot (domésticas 12/12, especies de ojeo
        10/10, inferiores 2/2, internacionales 8/8 en La Liga 2000/01).
        `posPrev` sale del club del pack al payload y entra síncrono en
        D. El discriminador de legados es el propio transporte: los
        payloads viejos no traen posPrev y las carreras sin career
        degradan a reputación = plantilla, exactamente lo diseñado,
        sin una línea de migración.
      — Consumidor de fichajes en `sign()`: la voluntad se consulta
        antes de cobrar; tirada `|sign-dec|` por identidad+temporada;
        el rechazo persiste en `signRefused` (estado de temporada, como
        `signed`) y cortocircuita el re-intento sin re-tirar ni cobrar;
        noticia factual al diario; el ojeo inferior usa la misma regla.
        Las entradas sin repOrigen (fábrica, digests legados) siguen la
        transacción pura de siempre — verificado con una entrada med 99
        que firma sin resistencia.
      — Consumidor de renovaciones: `renewalFactor(med, rep)` dentro de
        `renewalInfo`/`renewPlayer`. La UI NO muestra el factor — la
        respuesta del jugador es incertidumbre hasta confirmar,
        disciplina del slice 14; la gramática exacta queda verificable
        desde el harness.
      — Visibilidad: pantalla de club nueva en el bloque Directiva
        (tras Estadio, icono i3-shield — el acento t-shield ya existía
        en CSS del trasplante). Prestigio con desglose
        plantilla/memoria/títulos, microcopia honesta de los tres
        arranques (memoria propia / T0 con pp real / recién llegado sin
        historial) y la memoria que la alimenta — palmarés e historial
        de la carrera, la única lectura viva del pasado fuera del
        cierre anual. Lo que NO se muestra, como mandaba el diseño:
        números de clubes IA.
      — Verificación cruzada: oráculo node cableada al pack real (las
        tres anclas exactas — Deportivo 80.04/Madrid 76.09/Osasuna
        57.00, el ascendido sin pp degradando a plantilla exacta) y la
        reputación viva T0 bit-exacta contra ella en el arranque real;
        memoria inyectada en runtime moviendo la reputación en los dos
        signos (coronado 82.1 / fracaso 66.6 sobre el mismo arranque
        82.0, mercado del crack 18%→81%); flip conductual de renovación
        por semilla barrida; save/load re-derivado idéntico con las
        negativas cruzando; UI de mercado con «no quiere venir» y
        botón muerto; i18n vivo en los 7 idiomas.
      — Regresión: smoke-renovaciones 64/64, smoke-contratos PASS
        TOTAL, smoke-entretemporada 13/13, npm test 18/18, npm run
        build OK, orphan-i18n limpio.
      — ADAPTACIÓN SISTÉMICA DE HARNESSES (documentada porque es el
        efecto de nacer la voluntad): todo harness que fichaba la
        primera entrada disponible podía cruzarse con una negativa
        determinista — el mercado ya no es un catálogo mudo. Patrón
        honesto aplicado en todos: barrer la agenda contra la misma
        gramática que consume sign() y fichar la entrada que ACEPTA,
        porque la pieza que miden (contrato/persistencia/scouting/
        regla de oro) es la del fichaje aceptado, no la voluntad.
        Adaptados y re-verificados verdes: smoke-contratos,
        smoke-grabacion, smoke-mercado, smoke-staff-f33, smoke-staff-f34,
        smoke-entretemporada-cantera, smoke-cantera-regen. El patrón
        quedó documentado en AGENTS.md para todo harness futuro que
        fiche.
      — HALLAZGO AJENO AL SLICE: smoke-seguros está roto en el baseline
        anterior a esta tanda (verificado empíricamente por stash
        acotado: mismas 0 filas y mismo timeout sin una línea del slice
        en el árbol). La causa apuntada es la familia unificada del
        trasplante de alineación (35c16ace), que monta la entrada
        Seguros en el iframe y dejó la implementación propia sin
        superficie — territorio de la línea de alineación, registrado
        aquí para quien la retome.

- **Slice 16 — Las cesiones del usuario (pieza 2 del diseño de cesiones)
  — DISEÑO RECONCILIADO Y CERRADO (2026-12-13 madrugada VI)**. El modelo
  quedó cerrado en el bloque del slice 13 («Pieza 2 — la vía del usuario»):
  ofertas al cerrar la temporada para ≤23 con share < 0.30, máximo 2 por
  verano ordenadas por potencial, destino externo-abstracto con nombre,
  UNA temporada, crecimiento por hash +1/0/−1 (0.30/0.50/0.20) horneado
  en rp.med por la gramática userAdjustments al volver, el destino cubre
  la ficha, sin fee. Esta tanda lo RECONCILIA con las dos piezas que no
  existían cuando se escribió y cierra los huecos que la reconciliación
  deja — sin medición nueva porque los huecos no son de magnitud medible
  (las tasas de negativa no existen en el dato real: las cesiones
  rechazadas no dejan rastro en trayectoria; son juicio de diseño
  documentado, exactamente como el refusalPct del slice 14):

  · **Reconciliación con el slice 14 (contrato vivo del cedido)** —
    REGLA CERRADA: el jugador en último año NO es cedible. La
    elegibilidad exige `contractEnd ≥ contractTargetYear()+2` evaluada
    en el momento de la oferta — el contrato tiene que seguir vivo con
    margen cuando vuelva (el verano de vuelta es targetYear+1 y el
    congelado exige contractEnd > targetYear+1). La respuesta del
    diseño a «¿renueva antes de salir?» es la gramática viva, no otra
    inventada: si el usuario quiere ceder a su perla en último año,
    primero la renueva DURANTE la temporada con la superficie del slice
    14 (que para eso existe) y entonces la oferta de cesión puede
    llegar. El club no se expone a perderlo gratis en la cesión y el
    jugador jamás vuelve con el contrato muerto a un veredicto pasivo
    que el usuario no pudo influir — la herida que el slice 14 cerró
    no se reabre por la puerta de atrás. Jugadores sin contractEnd
    numérico (legados pre-slice 9 sin migrar): no elegibles —
    conservador y honesto.
  · **Reconciliación con el slice 15 (la voluntad del cedido)** —
    CONSUMIDOR VARIANTE cerrado: el cedido también mira el destino
    deportivo, con la fuerza del club destino como entrada — pero la
    gramática de fichajes NO se puede trasplantar literal porque la
    cesión no es un fichaje: el jugador no cambia de club para siempre
    y su alternativa no es «seguir como estaba» sino «seguir sin
    jugar» (la oferta solo existe con share < 0.30 — la escalera del
    slice 12 ya certificó que se está pudriendo: −1/−2 por curva). La
    medición real lo certifica: el 93% de las cesiones intra-liga
    BAJA escalón y los jugadores las aceptan — los minutos dominan
    cualquier cálculo de prestigio (Eto'o al Mallorca, David Silva al
    Celta: nadie rechaza la vía de su carrera). Regla cerrada, juicio
    documentado dentro de la forma de la casa:
    `pctLoan = clamp(88 + 1.5·(repDest − 50), 5, 97)` — base alta del
    que quiere jugar (la oferta solo existe porque no juega), modulada
    por la calidad del destino centrada en la Segunda media (50): un
    destino de Segunda fuerte (54) acepta al 94%, uno flojo (42) al
    76%, la banda honesta 76-94% con la negativa de textura ~15%
    determinista por identidad. La fuerza del club del usuario NO
    entra: caer desde un grande pesa menos que no jugar nunca — y en
    el grande sus opciones de abrirse paso son menores, así que las
    dos direcciones del argumento se cancelan (documentado, no
    escondido). El orgullo del crack tampoco castiga: la evidencia
    dice que los Eto'o se van. Tirada `REP.loanRoll(seed, año)` con
    semilla propia `|loan-dec|` — una respuesta por jugador y
    temporada, sin granja de re-tiradas, misma disciplina que
    |sign-dec|/|rnw-dec|. La negativa se persiste sparse en el save
    (estado de temporada como signRefused) y mata la oferta de ese
    verano — la superficie la muestra como «no quiere salir cedido».
  · **Destinos — cerrado**: la bolsa real de Segunda del payload
    (D.segundaTeams — clubes reales con nombre y fuerza, ya aliaseados
    en pantalla), filtrada por encaje para JUGAR (repDest ≤ med+3 — la
    lectura espejo del encaje del slice 13) y estrictamente más débil
    que el club del usuario. Un solo destino determinista por jugador
    (`hash(seed|loandest|año)` sobre el pool válido). CUARENTENA
    ESPEJO de la realidad: cuando el usuario juega en Segunda la bolsa
    se invierte (son clubes de Primera, más fuertes) — no hay destinos
    válidos y no hay ofertas esa temporada. Es la degradación honesta
    ya usada en la composición: un club de Segunda cedería a
    categorías que el juego no modela. Ligas sin bolsa real de
    Segunda (cerradas): igual, sin ofertas — documentado. Los
    extranjeros abstractos quedan fuera de v1: la bolsa real nombrada
    basta y en la era 2000 la cesión al extranjero del canterano
    español era rareza, no textura.
  · **Mecánica de ida y vuelta — cerrada contra la arquitectura viva**:
    · *Ventana de decisión*: las ofertas comparecen al terminar la
      temporada (L.over — copas incluidas: el share ya es final) en la
      vista de directiva `decisiones()` — la opción (a) del diseño:
      las cesiones son decisiones de verano de la casa. Aceptar es un
      toggle reversible mientras la ventana está abierta (nada ha
      pasado todavía); ignorar la oferta es dejarla morir — no hay
      rechazo activo porque el default pasivo es exactamente el mundo
      de hoy (principio rector del slice 14). Visibilidad: aviso en la
      pantalla de cierre de temporada cuando hay ofertas sin decidir
      — nadie pulsa «Nueva temporada» sin saber que la ventana existe.
    · *Estado persistido, mínimo y honesto*: `S.loanOut` (las cesiones
      aceptadas: clave estable qid/nombre + destino con nombre y
      fuerza + año — la decisión no es derivable porque la bolsa rota
      con los ascensos, así que es estado de verdad como la táctica)
      y `S.loanRefused` (las negativas del jugador, sparse). Ausencia
      = nunca intervenido: migración cero.
    · *Ida en la transición*: el cedido evoluciona con TODA la
      plantilla en el paso de cierre (su temporada T ya se jugó — su
      ajuste de minutos de la cosecha le corresponde como a todos;
      la cesión no borra lo que pasó) y DESPUÉS se desvía del squad
      del payload a `payload.userLoans` (la forma derive exacta más la
      metadata de la cesión — misma forma, cero invención). No está en
      la plantilla de la temporada T+1: no cobra del usuario (el
      destino cubre la ficha — la economía queda sola por
      construcción), no juega, no entrena, no es convocable.
    · *Vuelta en la transición siguiente*: los userLoans del payload
      anterior se re-inyectan en la conciliación de evolvePack como un
      jugador más de la plantilla runtime — la MISMA gramática de
      siempre: toPackShape con su curva real del índice + evolvePlayer
      con su ajuste — con el ajuste de la cesión inyectado en userAdj
      por id: `hash(seed|loanfx|añoDeLaCesión) % 100` → <30: +1,
      <80: 0, resto: −1 (los parámetros medidos del diseño: el cuartil
      alto real juega 22 partidos y sube; la mediana rota; la cesión
      que falla existe; nunca −2 — una cesión nunca es un año en
      blanco — ni +2 en v1). El efecto queda horneado en la media como
      cualquier ajuste del slice 12. Dorsal honesto al volver si su
      número quedó ocupado. La unicidad de nombres queda cubierta en
      TODA composición porque el retornante entra en el input de
      evolvePack (mineNames/taken) — verificado en diseño contra la
      recomposición de n pasos desde la semilla.
    · *Durante la cesión*: bloque «cedidos» en Plantilla (nombre,
      destino, vuelta al final de temporada) — lectura, sin ficha
      interactiva en v1. Noticia factual al aceptar y al volver — la
      de vuelta con textura del desenlace sin números (cuajó/no
      cuajó). Los cedidos entran en bannedIds de la ventana de
      invierno por qid: un internacional fichado y luego cedido no
      puede re-entrar por la ventana mientras está fuera.
    · *Lo que el cedido NO hace en v1 (documentado)*: no aparece en la
      liga que el usuario juega aunque el destino fuera de ella (los
      destinos son externos-abstractos por construcción — la cesión
      intra-liga visible del usuario es la v2 documentada en el slice
      13), no tiene ficha interactiva ni renovación durante la cesión
      (la regla de elegibilidad contractual hace que nunca haga
      falta), no re-cesa en cadena automáticamente (la recesión emerge
      sola al volver: si sigue sin jugar, la oferta llegará otro
      verano — la cadena real sin modelar nada).
  · **Lo que NO es v1** (documentado, no implementar): cesiones hacia
    el usuario (recibir cedidos — pieza hermana, otra superficie),
    cesiones intra-liga del usuario visibles en la liga (v2 del slice
    13), ofertas con el usuario en Segunda (degradación honesta
    documentada arriba), destinos extranjeros, fees de cesión y
    opciones de compra, cesiones de jugadores ≥24 (la vía de los
    minutos es joven por diseño y por medición), renovación del cedido
    durante la cesión (innecesaria por la regla de elegibilidad).
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-cesiones-usuario.mjs`): control negativo sin
    ofertas con plantilla plena de minutos; ofertas al cerrar la
    temporada exactas contra la gramática (≤23, share < 0.30,
    contrato con margen, encaje) — incluido el control del último año
    NO cedible y el renovado SÍ cedible; determinismo de destino y de
    respuesta; negativa persistida sin re-tirada; aceptación con toggle
    reversible; la transición saca al cedido de la plantilla (no cobra,
    no convocable) con el resto intacto; la cesión no borra el ajuste
    de minutos de la temporada cerrada; economía de ficha fuera de la
    nómina; bloque de cedidos en Plantilla; la vuelta una temporada
    después con la edad +2 y la media exacta de la oráculo node con el
    ajuste loanfx inyectado (los tres signos del hash verificados por
    cirugía de semilla); save/load bit a bit en los tres momentos
    (ventana, cesión en curso, vuelta); bannedIds de invierno cubre al
    cedido; noticias en diario; i18n vivo en los 7 idiomas; regresión
    de los harnesses del área (renovaciones/contratos/entretemporada/
    reputacion/cesiones) verde.

  **REGISTRO DE IMPLEMENTACIÓN (2026-12-13 madrugada VII — IMPLEMENTADO
  Y VERIFICADO end-to-end)**. La pieza 2 quedó implementada en la misma
  tanda al pie del diseño cerrado arriba, sin desviación:

  · *Gramática* (evolution.js): `loanPct(repDest) = clamp(88 +
    1.5·(repDest − 50), 5, 97)` y `loanRoll(seed, seasonYear)` con la
    semilla propia `|loan-dec|` en el objeto reputation, junto a los
    consumidores de fichajes y renovaciones. `userLoanAdj(seed,
    loanYear)` en la parte pack: `hash(seed|loanfx|loanYear) % 100` →
    <30: +1, <80: 0, resto: −1 — horneado en la media por la entrada
    userAdj de evolvePack, exactamente como los ajustes del slice 12.
  · *Estado* (league.js): `S.loanOut` (aceptadas: clave estable
    qid/nombre + destino con nombre y fuerza + año) y `S.loanRefused`
    (negativas sparse) nacen vacíos por temporada en newState —
    ausencia en legados = nunca intervenido, migración cero.
    `loanOffers()` (la ventana: comparece solo con la temporada
    terminada de verdad, L.over copas incluidas), `loanToggle()`
    (aceptar/deshacer reversible, la tirada del jugador dentro con
    noticia factual), `userLoanList()` (lectura de los cedidos en curso
    desde D.userLoans).
  · *Travesía* (packboot.js): la IDA — el cedido evoluciona con toda la
    plantilla en el paso de cierre y DESPUÉS se desvía del squad del
    payload a `payload.userLoans` con la forma derive exacta más la
    metadata de la cesión (sin invención); fuera de la plantilla no
    cobra del usuario — la economía queda sola por construcción. La
    VUELTA — los userLoans del payload anterior se re-inyectan en la
    conciliación de evolvePack como un jugador más del input runtime
    (misma gramática de siempre, ajuste loanfx en userAdj por id; el id
    posicional se re-acuña `lr<año>-<i>` para no colisionar dentro de
    la conciliación, el dorsal se reasigna honesto si quedó ocupado).
    Las vueltas viajan en `payload.offseason.loanReturns` con su
    textura. app.js transporta la decisión en carry.loanOut.
  · *Superficie* (app.js): la ventana comparece como marco propio en la
    vista de directiva `decisiones()` («Cesiones de verano» — perla,
    partidos jugados, destino con nombre, toggle Ceder/Cedido-deshacer,
    textura «No quiere salir cedido»); aviso en la pantalla de cierre
    cuando hay ofertas sin decidir (ni aceptadas ni negadas — ignorar
    es decisión legítima, es el default pasivo); bloque «Cedidos» de
    lectura en Plantilla durante la temporada de la cesión. Noticias:
    salida al arrancar la cesión, vuelta con textura del desenlace sin
    números (cuajó/no cuajó/rodaje).
  · *i18n*: 16 cadenas nuevas vivas en los 7 idiomas (it/fr/de/pl/ru/
    ja/zh), orphan-i18n limpio.
  · *Verificación* — harness propio `tools/visual/smoke-cesiones-
    usuario.mjs` **64/64**: ofertas exactas contra la recomputación
    independiente in-page de la gramática (controles de último año NO
    cedible y share ≥ 0.30 NO cedible verdes); destinos deterministas
    exactos contra el hash; negativa persistida sin re-tirada; toggle
    reversible; save/load bit a bit en los tres momentos (ventana,
    cesión en curso, vuelta); la ida saca al cedido de la plantilla
    (no convocable, fuera de nómina) con la media de la curva +
    minutos de la temporada cerrada intacta; la vuelta una temporada
    después con edad +2 y **medias EXACTAS contra la oráculo node con
    el ajuste loanfx inyectado en los TRES signos del hash** (cirugía
    de semilla con retornantes sintéticos de nombre controlado que
    ejercitan además el camino posicional sin qid); texturas del
    desenlace discriminadas por signo; sin colisión de dorsales;
    regresiones del área TODAS verdes: smoke-renovaciones 64/64,
    smoke-contratos PASS TOTAL, smoke-entretemporada 13/13,
    smoke-reputacion 51/51, smoke-cesiones 43/43 (la composición del
    mundo sigue bit a bit — la re-inyección es inerte sin cesiones del
    usuario); npm test 18/18, npm run build OK.

  Lo que NO es v1 quedó fuera exactamente como se documentó: cesiones
  hacia el usuario, intra-liga visibles, ofertas con el usuario en
  Segunda (la guarda `div !== 1` degrada honesta y silenciosamente),
  destinos extranjeros, fees y opciones de compra.

- **Slice 17 — Las cesiones HACIA el usuario (recibir cedidos — pieza
  hermana, la otra dirección del préstamo) — MEDICIÓN EJECUTADA Y DISEÑO
  RECONCILIADO Y CERRADO (2026-12-13 madrugada VIII)**. Medición primero
  con el instrumento versionado `tools/visual/mide-cesiones-entrantes.mjs`
  (node sobre la evolution.js viva, mapa completo de la feature en una
  corrida: para CADA club de la liga como usuario hipotético, la bolsa
  que comparecería con la gramática candidata) — los huecos de magnitud
  que el relevo marcaba (¿cuántas ofertas por verano? ¿de qué nivel? ¿el
  tope se satura?) respondidos con evidencia antes de cerrar:

  Medición E — la bolsa de ofertas entrantes en las semillas vivas:
  · **La presión estructural es real y grande**: un club mediano/chico
    tiene 8-45 candidatos válidos (18-23 en vacío/rotación de clubes
    más fuertes con encaje para jugar en él) según la temporada — el
    censo nunca es el problema. Los grandes tienen 0-3: el filtro de
    escalón reproduce la asimetría documentada (el grande cede, no
    recibe — el usuario grande vive la otra dirección, la del slice
    16; el Barça/Madrid/Deportivo reciben 0 ofertas en casi todos los
    escenarios medidos).
  · **El tope 2 se satura para chicos/medianos la mayoría de veranos
    con cualquier puerta razonable** (brazo D — puerta individual 35%
    como la del loanPass del mundo: 3/20 clubes con 0 ofertas en T+1
    y 7/20 en T+3 de la semilla 2000/01). La estrangulación artificial
    por puerta de club (brazos E/E2 medidos al 25%/40%) no compra
    variedad real y SECA la feature a mitad de carrera (18/20 vacíos
    en T+3 al 25% — la feature moría con el mundo homogeneizado).
    DECISIÓN documentada: no estrangular — la saturación del chico es
    PARIDAD DE MUNDO, no cheat: los clubes débiles IA reciben hasta 2
    cedidos entrantes por verano en la composición por construcción
    del loanPass (su tope existe porque se satura). La vía real de los
    chicos es esa en el mundo y es esa para el usuario. Y la bolsa se
    genera sobre el REMANENTE post-loanPass del mundo compuesto — el
    mundo se sirve primero en la composición, el usuario compite por
    lo que queda, como un club más.
  · **El nivel por corte de potencial es siempre el máximo** (las
    mismas 2 perlas del Barça/Valencia cada verano — ruido predecible,
    y un cheat de equilibrio: medias 74-78 garantizadas). La selección
    por HASH entre los válidos da la variedad honesta medida: medias
    66-78 mezcladas, potenciales 73-88, perlas reales en 9-100% de las
    ofertas según la era — a veces llega el Eto'o, a veces el corriente
    que apenas mejora al titular: la aceptación se convierte en
    decisión real, no en trámite. RECHAZADO el corte por potencial
    con evidencia.
  · **El filtro de rotación real en el usuario** (el cedido tiene que
    entrar en titular/rotación de su demarcación en la plantilla del
    usuario por media — la condición de la cesión real: el propietario
    solo cede donde el chico JUEGA) apenas muerde en la práctica porque
    el encaje de nivel ya hace el trabajo — se conserva como guarda
    conceptual barata: sin él un usuario con la demarcación saturada de
    titulares buenos recibiría ofertas absurdas de esa posición.
  · **La repetición entre clubes hipotéticos es alta** (las mismas
    caras en todas las filas de una temporada) — irrelevante en el
    juego real: el usuario solo vive una carrera; la variedad que
    importa es interanual y viene del hash con el año.

  Diseño cerrado (reconciliado con las tres cosas vivas que el relevo
  marcaba — la cuarentena del slice 13, la gramática de voluntad del
  slice 15/16 y la superficie de verano existente):

  · **El canal es propio, no el loanPass compuesto** — la cuarentena
    del usuario en la composición se mantiene ÍNTEGRA en las dos
    direcciones, exactamente como la dejó el slice 13. La respuesta a
    «cuando un club IA cede a una perla, ¿por qué no al club del
    usuario?» no es levantar la cuarentena dentro de la composición
    (la plantilla compuesta del usuario es irrelevante tras la
    conciliación y la IA no puede decidir por él): es el canal propio
    de ofertas que el usuario acepta o deja morir — la misma respuesta
    que la pieza 2 dio para la salida, en espejo.
  · **El momento es el ARRANQUE de la temporada, no el cierre** —
    desviación deliberada y documentada de la superficie del slice 16.
    Las ofertas salientes se deciden al cerrar porque la señal es el
    share de minutos jugado; las entrantes no dependen de los minutos
    del usuario sino de la planificación del propietario para el año
    NUEVO — la banda estructural de su plantilla compuesta fresca, la
    misma gramática que el loanPass del mundo evalúa cada verano. La
    ventana vive en la primera vuelta (hasta WINTER_ROUND, el calendario
    del mercado real) en la vista de directiva `decisiones()` — el
    marco hermano del de las salientes, mismo idioma visual, distinto
    momento del año. La ENTRADA no toca la transición en absoluto: el
    cedido se materializa en caliente al aceptar por la vía de sign()
    adaptada — un fichaje de verano sin traspaso con marca de cesión —
    la infraestructura de materialización que el mercado de fichajes ya
    tiene. Nada de cirugía en continueSeason para la ida.
  · **La bolsa se deriva en packboot y viaja congelada en el payload**
    (`D.loanMarket`) — el patrón exacto del mercado de fichajes
    (`D.transfers`): el derive tiene el pack compuesto completo y la
    plantilla del arranque del usuario; la evaluación del encaje usa el
    arranque post-transición (la planificación del verano, antes de los
    fichajes del usuario) y queda congelada con honestidad de catálogo.
    Cada entrada transporta TODO lo necesario para materializar sin
    recomputar nada en runtime: qid/nombre raw, posición, media, edad,
    potencial real del pack, club origen con nombre y su fuerza
    compuesta (repOrigen — la misma derivación cableada del mercado,
    co-evoluciona con el mundo).
  · **Gramática de la bolsa (la medida del brazo D, cerrada)**:
    candidatos 18-23 años en banda vacío O rotación estructural de su
    demarcación (la misma lectura bandaCes del loanPass) en clubes
    reales de la liga con media simple de plantilla > media simple del
    usuario + 1 (el escalón abajo dominante del 93% real — la lectura
    espejo exacta del slice 13, brazo A medido como la correcta);
    encaje de nivel para JUGAR (med del candidato ≥ media simple del
    usuario − 3); hueco posicional (conteo de la demarcación en el
    usuario < TARGET del mercado + 2) y la guarda de rotación real (el
    candidato entraría en titular/rotación de la demarcación del
    usuario por media — la condición de la cesión real); puerta hash
    individual 35% por identidad+año con semilla propia `|cesof|` (la
    disciplina del loanPass, sin colisión de espacios); selección por
    hash `|ceso|` entre los válidos (variedad sin azar — NUNCA corte
    por potencial); máximo 2 ofertas por verano (el tope entrante del
    mundo: el usuario no recibe más cedidos que cualquier club IA).
    Excluidos por construcción: los jugadores que el loanPass compuesto
    ya cedió este verano (están en clubes débiles — el filtro de
    escalón los barre solo, y el registro de la composición los barre
    explícito por si el usuario fuera aún más débil: nada de
    doblecesión), los clubes sintéticos de ascensos como origen (no
    existen en la composición — la cuarentena espejo del slice 10/13)
    y, por supuesto, los jugadores del propio usuario.
  · **La voluntad del cedido — REUTILIZACIÓN LITERAL del consumidor
    vivo**: `REP.loanPct(repDest)` sin tocar una coma, con repDest =
    fuerza viva del club del usuario (strengthOfSquad de la plantilla
    runtime en el momento de la aceptación — la misma lectura del slice
    15 para fichajes). La forma encaja sin adaptación: el cedido está
    en vacío/rotación en su club (la oferta solo existe porque no
    juega — exactamente la premisa de la gramática saliente) y los
    minutos dominan cualquier cálculo de prestigio. Tirada con semilla
    propia `|lin-dec|` por identidad+temporada — una respuesta por
    jugador y temporada, sin granja de re-tiradas: la negativa se
    persiste sparse (`S.loanInRefused`, estado de temporada como
    signRefused/loanRefused) y mata la oferta. El usuario decide con
    acción; IGNORAR es dejar morir la oferta — el default pasivo es el
    mundo de hoy (principio rector del slice 14). No hay rechazo activo.
  · **La travesía del cedido — un jugador más durante la temporada**:
    materializado en el squad runtime con id propio `ln<qid>` (o
    `ln<nombre>` normalizado para sintéticos de cantera regenerada sin
    qid — la unicidad funciona por mineNames como en cualquier fichaje
    posicional) y marca honesta `{ loanFrom, loanFromName, loanYear }`.
    Convocable, entrena, se lesiona, rinde — y cuenta en la escalera de
    minutos como los propios (la cosecha userAdjustments lo computa por
    id como a cualquiera: la respuesta a la pregunta del relevo es SÍ,
    sin excepción). El usuario paga su ficha (marketWage — la simetría
    exacta del slice 16: el destino cubre, la economía queda sola por
    construcción). SIN contractEnd — no es contrato del usuario: la
    renovación del slice 14 no comparece (end null → lastYear false, la
    exclusión es natural sin una línea de guarda), las ofertas salientes
    del slice 16 no lo ven (la marca lo excluye además por contractEnd
    ausente — doble cierre), la salida libre del verano no le llega
    nunca porque vuelve antes. Lo que sí puede: jugarlo todo, ser
    capitán, tirar los penaltis — es tuyo un año entero.
  · **La vuelta — la pieza de arquitectura nueva: el horneado real en
    el mundo por digest de identidad**. Al cerrar la temporada de la
    cesión, packboot aparta a los marcados del runtimeSquad ANTES de la
    conciliación (no entran en el input de evolvePack: su qid/nombre
    sale de mine y el jugador REAPARECE en la composición — la vía
    arquitectónica de siempre para quien deja de ser tuyo, misma que la
    salida libre del slice 9). El problema de fondo que esto dejaba —
    la composición lo recompone como si nunca se hubiera ido y el
    desarrollo real del año cedido se perdía, contradiciendo el corazón
    del slice 13 (la cesión es la vía de VISIBILIDAD que convierte
    stock en jugadores que se desarrollan) — se cierra con el canal de
    memoria existente: el ajuste de la señal rica de la temporada
    cedida (la cosecha userAdjustments ya lo computa gratis por id) se
    inyecta en `mdigest[targetYear]` bajo clave de identidad
    `qid|<qid>` (o `nm|<nombre>` para los sin qid — mismo criterio que
    loanKeyOf del slice 16) y evolveStep consulta esa clave ADEMÁS de
    la habitual club|short al modular el envejecimiento, sumando y
    acotando al ±2 de la casa. El timing es exacto: el digest de la
    temporada cedida se consume en el paso que produce la temporada del
    regreso — el jugador ya reaparecido en la composición modula su
    envejecimiento con su rendimiento real, esté en el club que esté
    (la clave no depende del club: el mercado compuesto pudo moverlo).
    Sin doble conteo: el cedido no jugó en ningún club IA esa temporada
    — no tiene clave club|short en el digest de su año. Y el efecto
    queda horneado en la media compuesta como el de cualquier jugador
    IA — el Eto'o que el usuario formó vuelve hecho un futbolista, y el
    que pudrió en el banquillo del usuario vuelve peor: la consecuencia
    moral emerge gratis de la escalera, sin modelar nada.
  · **Limpieza visible de la temporada viva**: al aceptar, el cedido
    sale del índice ligero del propietario (la mutación mínima del
    índice vivo — el cedido no puede alimentar el Pichichi del club
    que lo cedió ni comparecer en su alineación cuando juegue contra
    ti). syncWinterRoster re-aplica la extracción tras restaurar la
    base (los qids marcados del squad — la infraestructura idempotente
    de siempre). Y los qids de la bolsa ofrecida entran como banned en
    la pre-derivación de la ventana de invierno del propio derive — el
    club que negocia la cesión de verano no mueve al chico en enero
    (los no aceptados también quedan quietos: coste invisible, nadie
    nota la ausencia de un movimiento; el beneficio de consistencia es
    total). CORREGIDO en la implementación — la línea original decía
    «la composición no necesita guarda: el qid está en mine durante la
    cesión» y era FALSA por construcción: el cedido se aparta del input
    de conciliación precisamente para que reaparezca en el mundo, así
    que NO está en mine y la ventana de enero simulada de la temporada
    jugada podía venderlo o recederlo — un movimiento imposible en la
    realidad de la partida (la cesión es innegociable hasta junio).
    Guarda implementada: continueSeason pasa los ids del mundo de los
    cedidos entrantes como `loanInBanned` en el ctx de evolvePack;
    evolveStep lo propaga al winterCtx SOLO en el paso que produce el
    año objetivo (en pasos intermedios de una recomposición el jugador
    era libre de verdad) y candidatesIntra del winterPass lo salta.
    Verificado en node: 21/21 movidos intra-liga quedan bloqueados al
    vetarlos en la misma ventana bit a bit, y la ventana no muere por
    el veto (se rellena con otros candidatos honestos).
  · **Estado persistido, mínimo y honesto**: la marca en el propio
    jugador materializado (viaja en el squad del save — cero estado
    paralelo: la verdad única de quién está cedido es el jugador mismo)
    y `S.loanInRefused` sparse para las negativas. Nada más: las
    ofertas ignoradas mueren sin rastro al cruzar la primera vuelta
    (default pasivo), las aceptadas son hechos visibles en la
    plantilla. Ausencia en legados = nunca intervenido, migración cero.
  · **Superficie** (app.js): marco «Cesiones entrantes» en la vista de
    directiva — comparece solo en primera vuelta con bolsa viva —
    con la ficha del jugador (nombre, posición, media, edad), el club
    que lo ofrece con nombre y la acción Aceptar/Cedido — una vez
    materializado no hay deshacer: la llegada es un hecho como un
    fichaje (la reversibilidad del slice 16 saliente existía porque
    nada pasaba hasta la transición; aquí el chico ya está en el
    vestuario). Textura «No quiere venir cedido» sin re-tirada. Noticia
    de pretemporada cuando la bolsa llega («{n} clubes ofrecen cedidos
    al club para esta temporada.»), noticia factual al aceptar, noticia
    al volver con textura del desenlace sin números (cuajó/no cuajó —
    la misma gramática del slice 16 en espejo). El aviso del cierre de
    primera vuelta queda cubierto por la noticia de arranque: la
    ventana muere al cruzar WINTER_ROUND y las ofertas no comparecen
    después — el calendario del mercado real.
  · **La primera temporada de carrera (T0) también tiene bolsa** — se
    deriva de la semilla real igual que el mercado de fichajes: el
    míster recién llegado recibe ofertas en su primera pretemporada
    (la medición T0 la cubre). Con el usuario en Segunda NO hay bolsa
    en v1: los propietarios naturales de sus cedidos están en Primera,
    fuera del censo visible de la liga que juega — la degradación
    honesta espejo de la saliente, documentada como deuda de la misma
    familia que el yo-yo de división no observada.
  · **Lo que NO es v1** (documentado, no implementar): opción de compra
    y fee de cesión (espejo del slice 16 — los dos lados del préstamo
    comparten el mismo límite), ofertas con el usuario en Segunda,
    cedidos de fuera de la liga (extranjeros abstractos — el cedido
    intra-liga vuelve a un club visible y su horneado tiene canal; el
    extranjero no existe en la composición), recesión en cadena
    explícita (emerge sola: el que vuelve y sigue sin caber puede ser
    ofrecido otro verano — la cadena real del Eto'o sin modelar nada),
    cancelación anticipada de la cesión, cesiones de invierno hacia el
    usuario, memoria de propietarios que castigue al usuario que pudre
    cedidos (la consecuencia de v1 es solo la deportiva vía horneado —
    suficiente y honesta), conversión a traspaso del cedido (en el
    mundo IA emerge por el mercado compuesto en temporadas posteriores;
    para el usuario el cedido no es fichable en v1: está fuera del
    mercado mientras lo tiene y cuando vuelve es del propietario).
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-cesiones-entrantes.mjs`): bolsa derivada exacta
    contra recomputación independiente in-page de la gramática
    (escalón, encaje, banda, guarda de rotación, puerta 35%, selección
    hash, tope 2 — incluidos los controles: el grande sin ofertas, el
    titular nunca ofrecido, el cedido IA del verano no re-ofrecido);
    congelada bit a bit en save/load durante la ventana; comparece solo
    en primera vuelta y muere al cruzar WINTER_ROUND; aceptación con
    materialización en el squad (id ln, marca, dorsal honesto, wage de
    mercado, sin contractEnd) y extracción del índice ligero del
    propietario; la tirada del jugador contra loanPct(fuerza viva del
    usuario) verificada por recomputación exacta — negativa persistida
    sin re-tirada con su textura; el cedido juega (convocable, stats,
    la escalera lo computa en la cosecha); exclusiones (no renovable,
    no cedible saliente, no en el mercado); la vuelta al cerrar la
    temporada: fuera de la plantilla nueva del usuario, de vuelta en el
    mundo compuesto con la media EXACTA de la oráculo node con el
    digest de identidad inyectado (los signos de la escalera ejercitados
    por cirugía: el que jugó todo sube, el que se pudrió baja); save/
    load bit a bit en los tres momentos (ventana, cesión en curso,
    vuelta); determinismo de la bolsa por temporada; noticias en diario
    (arranque, aceptación, negativa, vuelta); i18n vivo en los 7
    idiomas; regresión de los harnesses del área (cesiones-usuario/
    cesiones/renovaciones/contratos/entretemporada/reputacion) verde.

  **REGISTRO DE IMPLEMENTACIÓN (2026-12-13 madrugada VIII, commit
  pendiente de esta misma tanda) — IMPLEMENTADO Y VERIFICADO end-to-end
  con harness propio `smoke-cesiones-entrantes.mjs` 56/56, 0 errores
  JS**. Todo el diseño cerrado arriba se implementó literal; lo que la
  implementación encontró de camino:

  · **La bolsa viaja en el payload pero la inyección síncrona de
    packboot tiene lista explícita de claves** — hubo que añadir
    `loanMarket` a la fase 1 (el derive la producía perfecta y no
    comparecía en PCF.DATA). Bug de cableado cazado por el harness en
    la primera corrida (bolsa 0 en DATA, 2 en payload) — la clase
    exacta de fallo para la que sirven los harnesses.
  · **La guarda de composición del diseño era falsa** — corregida
    arriba in situ: el cedido NO está en mine durante la cesión (se
    aparta para reaparecer) y la ventana de enero simulada podía
    moverlo. Implementado el veto `loanInBanned` en la cadena
    packboot → evolvePack (solo paso del año objetivo) → evolveStep
    (borrado explícito fuera de año porque winterCtx hereda ctx por
    copia superficial) → candidatesIntra del winterPass. Verificado en
    el harness: 21/21 movidos intra-liga bloqueados al vetarlos, y la
    ventana no muere (volumen 5→5, se rellena con candidatos honestos).
  · **El save/load «bit a bit» es punto fijo de la hidratación**, no
    identidad del primer ciclo: load() inicializa defaults históricos
    del motor (`suspended: 0`, `suspendedAt: null`) en jugadores de
    pretemporada que aún no tienen la clave — undefined no se
    serializa, es histórico del motor anterior al slice (el chequeo de
    mitad de temporada, con las claves ya pobladas, es bit a bit
    exacto). El harness verifica el punto fijo (doble ciclo) más el
    contenido de la feature intacto — la verificación honesta.
  · **La entrada automática en convocatoria no es exigible**: la
    convocatoria del arranque va llena (MAX_CONV es 20, no 18 — la
    suposición inicial del harness era errónea) y el cedido entra por
    la vía real del míster (autoConvocatoria lo elige: es top-20 del
    Rayo — y juega: pj 12-22 según corridas).
  · **La corrida de evidencia final ejercitó el signo positivo sin
    cirugía**: Gonzalo de los Santos (med 68, pot 72, cedido por el
    Málaga) jugó 22 de 38 (share 0.579 ≥ 0.55) → la escalera cosechó
    +1 → la clave `qid|Q608035` quedó inyectada en el mdigest
    persistido con el ajuste EXACTO → reapareció en la liga compuesta
    con media 71 (subió de 68 — el horneado moral end-to-end: el que
    juega vuelve hecho un futbolista). Y la negativa natural de
    Vicente (roll 97 ≥ pct 97 — la comparación estricta lo salva de
    pedir) en la misma bolsa: las dos texturas sin cirugía, como
    predecía el censo del harness.
  · Regresiones del área TODAS en verde tras la implementación:
    smoke-cesiones-usuario 64/64 (la ventana saliente intacta — el
    cedido entrante no comparece en ella, verificado en el harness
    propio), smoke-cesiones 43/43 (la cuarentena del loanPass sigue
    íntegra en las dos direcciones — el canal al usuario es solo la
    bolsa), smoke-renovaciones 64/64, smoke-contratos PASS TOTAL,
    smoke-entretemporada 13/13, smoke-reputacion 51/51.
  · i18n: 17 cadenas nuevas vivas en los 7 idiomas (1608 claves en T,
    0 literales huérfanos); marcas visuales en Plantilla («En el club
    — cedido» con el origen) y en la ficha.
  · Superficie verificada visualmente (artifacts/visual/slice17-*):
    el marco «Cesiones ofrecidas al club» en Decisiones con el texto
    explicativo, la ficha del jugador (nombre/posición/media/edad),
    el origen aliaseado y el botón de aceptación — mismo idioma visual
    de la casa.

- **Slice 18 — El yo-yo estructural de la división no observada:
  MEDICIÓN EJECUTADA Y DISEÑO CERRADO (2026-12-13 tarde, la única deuda
  de CALIDAD acotada que quedaba viva en el tronco — registrada en el
  smoke-permanencia-segunda y en §8). MEDICIÓN PRIMERO ejecutada con el
  instrumento versionado `tools/visual/mide-yoyo.mjs` (que invoca como
  bloque A al extractor `tools/visual/mide-yoyo-real.py` sobre la SQLite
  de verdad) — log íntegro en artifacts/mide-yoyo-completo.log. DISEÑO
  CERRADO documentado aquí ANTES de implementar, según el protocolo del
  tronco: la implementación, si la evidencia la sostiene, es la tanda
  siguiente. Esta tanda no lleva NI UNA línea de motor.

  Medición Y — la evidencia real de la rotación (bloque A: censo de
  pertenencia a Primera por temporada en ESP-LL/ENG-PL/ITA-SA, 27
  temporadas 2000-01..2026-27, evidencia directa no inferida):
  · **tenure al descenso**: media 3.51 temporadas — recién ascendido
    (tenure 1, el yo-yo puro) el 41.2% de los que bajan, asentado corto
    (2-3) el 26.8%, **ESTABLECIDO (4+) el 32.0%**: un tercio de los
    descensos reales son clubes asentados que hacen una mala temporada
    (la textura: Deportivo tenure 11 en 2010-11, Betis 8 en 2008-09,
    Newcastle 9, Parma 8, Juventus 6 por el escándalo).
  · **supervivencia del ascendido**: 61.8% sigue en Primera al año de
    subir, 57.7% a los dos, 51.2% a los tres — el ascendido real SE
    QUEDA más de la mitad de las veces: el yo-yo existe pero no es la
    norma.
  · **retorno del descendido**: bounce-back inmediato el 28.8%, en ≤2
    años el 42.3%, en ≤3 el 51.7% — el que baja siendo fuerte vuelve
    pronto, pero ni mucho menos siempre.
  · **élite eterna real**: solo el 25.9% de los clubes semilla no
    descendió NUNCA en 27 temporadas (4-6 por liga: Madrid/Barça/
    Athletic/Valencia, los seis ingleses, Milan/Inter/Roma/Lazio/
    Udinese) — la congelación existe en la realidad, pero es la de los
    grandes de verdad, no la de media tabla.
  · 42-50 clubes distintos pasaron por cada Primera en 27 temporadas;
    3.00-3.15 descensos por verano.

  Medición Y2 — el hueco del juego hoy (bloque C, arco de permanencia
  exacto: usuario farolillo forzado T1 y clavado a mitad de tabla de
  Segunda después, 15 temporadas × 120 carreras Monte Carlo):
  · control (lo que hay): tenure media **1.01** (real 3.51), tenure-1
    **98.6%** (real 41.2%), establecidos **0.0%** (real 32.0%) — en el
    juego ningún establecido desciende JAMÁS, la cuantificación exacta
    del yo-yo. Élite sin un solo descenso **83.3%** de la semilla
    (real 25.9%). Textura de una carrera: Numancia ×8, Oviedo ×8,
    Sevilla ×7, Tenerife ×7, Betis ×7 — los mismos cinco clubes
    alternando para siempre, exactamente el vaivén del registro.
  · **el artefacto espejo en la otra dirección** (bloque H, usuario
    estable en Primera): la cola FIFO de Segunda hace que el recién
    descendido no pueda volver EN AÑOS (se concatena al final) —
    retorno del descendido **0.0%/0.0%/0.0%** (real 28.8/42.3/51.7):
    la congelación tiene las dos caras según dónde juegue el usuario.
  · **la deuda es estructural en todas las eras** (bloque G): tenure-1
    del control 90.3% en 2010/11 y 93.1% en 2024/25, establecidos
    0.0-0.9% — el mecanismo es el mismo, la magnitud también.

  Medición Y3 — el ruido honesto del motor (bloque B, Monte Carlo del
  modelo de partido EXACTO de league.js para rivales: ratio al cubo,
  ventaja 1.1/0.92, Poisson [0.15,4], ruido ±2 uniforme por equipo y
  partido, 3000 temporadas):
  · P(caer al fondo | fuerza) en la élite semilla: 52 → 92.7%, 56 →
    37.1%, 57 → 20.4%, 58 → 11.2%, 59 → 5.3%, 60 → 2.1%, 61 → 0.9%,
    63+ → ≤0.1%. **El ruido del motor rota dentro de ±4-5 puntos de
    fuerza y no más** — es la calibración de la honestidad: la división
    no observada no puede tener ni más ni menos ruido del que la
    simulación jugada produce en la observada.
  · Consecuencia medida: el ruido SOLO no basta — con fuerzas estáticas
    un ascendido a 42-51 ocupa el fondo el 93.7-100% de las veces y un
    54 el 72.8%: el gap estructural es mayor que el ruido (brazo D
    confirmado abajo).

  Brazos medidos (mismas métricas, mismo arco, 120 carreras):
  · **Brazo RUIDO-ESTÁTICO (D)**: tenure 1.77, t1 77.3%, t4+ 8.9%,
    sup1 24.3%, eternos 67.6%. Insuficiente — el ruido sin fuerza viva
    no alcanza la rotación real porque los huecos de fuerza estáticos
    son más grandes que su alcance. Rechazado solo.
  · **Brazo FUERZA-VIVA sin ruido (B puro del registro)**: tenure 2.57,
    t1 71.2%, t4+ 18.8% — la evolución de plantillas aporta varianza
    real (las trayectorias oscilan: Madrid 79→84→80→66→86, Osasuna
    57→64→62→61→60) pero sin ruido de temporada los ordenamientos
    siguen demasiado congelados. Insuficiente solo — aunque es la mitad
    del elegido.
  · **Brazo E — RUIDO + FUERZA VIVA (ELEGIDO)**: tenure **3.03** (real
    3.51), t1 **50.0%** (real 41.2%), t4+ **24.1%** (real 32.0%), sup
    1/2/3 **53.6/43.8/39.1** (real 61.8/57.7/51.2), retorno **23.2/
    39.6/51.0** (real 28.8/42.3/51.7 — CASI EXACTO en la dirección del
    arco de permanencia), eternos **46.6%** (real 25.9%). Robusto por
    eras: mejora todas las magnitudes también en 2010/11 (t4+ 18.6% vs
    0.9% control) y 2024/25 (t4+ 11.7% vs 0.0%), menos en la moderna
    por la polarización de fuerzas de la era (honesto: el ruido del
    motor no puede derribar a un 64-68 — es lo que es). Y en la
    dirección usuario-en-Primera (bloque H): tenure 2.82, t1 57.1%,
    sup1 46.0%, eternos 47.4% — el artefacto FIFO muerto: el recién
    descendido vuelve a poder subir.
  · **Brazo F — refuerzo uniforme de fuerza en Primera (+0..+8) —
    CONDENADO POR LA MEDICIÓN**: un incremento uniforme no mueve la
    supervivencia (53.9% → 54.2% en todo el barrido) porque se aplica
    a TODOS los clubes de la división y no cambia ningún orden
    relativo; solo infla el retorno (22.6% → 79.6%) y el nivel medio
    — el refuerzo indiscriminado no es el mecanismo. Además el suelo
    52 de strengthOfSquad ya capta en la medida la textura del
    ascendido reforzado: las plantillas sintéticas de Segunda miden en
    el mismo plano que los débiles establecidos, que es exactamente lo
    que hace rotar el fondo. No hay pieza de refuerzo en v1.

  Desviaciones residuales del brazo elegido (medidas, documentadas, NO
  bloqueantes — no se infla el ruido para cerrarlas porque sería
  romper la honestidad de la abstracción: la división no observada no
  puede tener más azar que la observada):
  · eternos 46.6% vs 25.9% real: el ruido del motor jamás relega a un
    equipo de fuerza 64+ (P < 0.1%) — en la realidad Celta/Mallorca/
    Leeds/Newcastle cayeron. Residual honesto: la élite del juego rota
    menos que la real, pero los asentados débiles (52-60) ya rotan —
    que es donde estaba la congelación estructural medida.
  · retorno en la dirección usuario-en-Primera 81.9% vs 28.8% real: el
    recién descendido conserva su plantilla real fuerte y domina la
    Segunda abstracta — la dirección es la real (el que baja fuerte es
    el favorito: correcto en textura) pero la magnitud queda alta
    porque la venta de activos post-descenso es más suave en el mercado
    IA que en la realidad y la Segunda abstracta es menos profunda que
    la real. Residual documentado, no estructural (antes era 0% por el
    artefacto FIFO — el paso de 0 a 82 pasando por 29 es la firma de
    que el mecanismo correcto con calibración imperfecta es infinitamente
    mejor que el artefacto).
  · decaimiento de la fuerza media de Primera en la composición (63.1→
    57.0 en la era casa, 69.3→57.5 en 2010/11, 71.8→62.6 en 2024/25 a
    T+15): la rotación con ruido mete más clubes débiles del que saca
    — en la realidad el ascendido se refuerza y la media se sostiene.
    Impacto acotado: la división no observada NO se juega — la fuerza
    de partido de los rivales en la liga del usuario sigue saliendo del
    descriptor estático en el arranque (deuda separada preexistente:
    TEAM[].strength no evoluciona ni siquiera en la división jugada).
    Se documenta como deuda de la misma familia, no se tapona con
    refuerzos medidos como inútiles.

  DISEÑO CERRADO v1 (la mecánica exacta a implementar):
  · **La división no observada se simula con el propio modelo de
    partido del motor** — `simDivisionTable(ids, strOf, seedStr)` nueva
    función pura en evolution.js: round-robin doble vuelta por el
    método del círculo sobre los ids ORDENADOS (emparejamiento
    estable), ruido ±2 uniforme por equipo y partido, lambda ratio³ con
    ventaja de campo 1.1/0.92 acotada [0.15, 4], Poisson — la gramática
    EXACTA de simMatch para rivales, que es la honestidad de la
    abstracción: la división que el usuario no juega se comporta
    estadísticamente igual que la que sí juega. La tabla se ordena como
    standings(): puntos, diferencia de goles, goles a favor, clave
    alfabética del id.
  · **Determinista con semilla de la casa**: el azar de la simulación
    es un stream mulberry32 sembrado por el hash FNV de la casa sobre
    `country|tier|season|divsim|division` — la misma carrera produce la
    misma tabla y la misma rotación siempre, y recomponer la carrera
    desde un save anterior reproduce el verano bit a bit. Nada de
    azar salvaje: como todo el tronco.
  · **La fuerza es la de la plantilla VIVA, no la estática de
    semilla**: strOf consulta en orden (1) strengthOfSquad de la
    plantilla sintética memorizada si el club la tiene (los clubes de
    Segunda que han pasado por la liga del usuario), (2)
    strengthOfSquad de la plantilla real compuesta en el pack
    evolucionado (todos los clubes semilla, estén donde estén), (3) el
    descriptor estático como red de seguridad para clubes sin
    plantilla en el mundo (la Segunda que nunca entró en la liga del
    usuario — disponibilidad honesta de la evidencia, medida en el
    bloque H). El suelo 52 de strengthOfSquad queda — es la misma
    medida que rige en la liga jugada.
  · **rotateComposition cambia las dos direcciones abstractas, las dos
    con la misma simulación**: con el usuario en Segunda, los
    descendidos de Primera son los 3 últimos de la tabla simulada (no
    los 3 más débiles estáticos); con el usuario en Primera, los
    ascendidos de Segunda son los 3 primeros de la tabla simulada (no
    la cabeza de cola FIFO — el artefacto espejo muere en la misma
    pieza: el mecanismo es compartido y no hay razón para dejar una
    dirección podrida). La dirección de la división JUGADA no se toca:
    la tabla real del usuario sigue mandando en su lado.
  · **Cableado en packboot reordenando lo mínimo**: las plantillas
    sintéticas memorizadas evolucionan su paso ANTES de la rotación
    (hoy lo hacen después — el reorden es interno del prepare y no
    cambia nada más: la generación de plantillas nuevas sigue después,
    porque depende de la composición nueva), strOf se construye con el
    pack evolucionado + la memoria syn y se pasa a rotateComposition
    junto a la semilla `country|tier|season`. Los consumidores de rot
    (xray, moves del diario, comp del payload) no se tocan — el
    informe tiene la misma forma.
  · **rotateComposition expone la tabla simulada** en el informe
    (`sim`) — la verificación del harness recomputa la simulación
    entera por independencia y la composición resultante tiene que ser
    exacta; el diario del verano NO cambia en v1 (la textura de
    ascensos/descensos ya existe con los mismos nombres).
  · **Lo que NO es v1** (documentado, no implementar): mecanismo de
    refuerzo del ascendido (condenado por la medición del brazo F en
    su forma uniforme — una pieza discriminada sería diseño nuevo que
    la evidencia no exige todavía), inflado del ruido por encima del
    del motor (deshonesto por construcción), evolución de la fuerza de
    partido en la división JUGADA (TEAM[].strength congelado es deuda
    separada preexistente del mismo tronco — no es esta pieza),
    textura de posiciones finales en el diario (la tabla simulada no
    se publica en v1: el usuario no observa esa división y el diario ya
    cuenta quién sube y quién baja), simulación de copas otras.
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-yoyo.mjs`): (1) la simulación es bit a bit
    determinista — misma carrera, misma tabla, en arranque y tras
    save/load; (2) la recomputación independiente in-page de la
    simulación produce exactamente la rotación aplicada en la
    transición (las dos direcciones, con la gramática del motor); (3)
    la rotación deja de ser la estática: en el arco de permanencia
    verificado end-to-end (Madrid farolillo, permanencia en Segunda),
    al menos un descendido de Primera en el arco NO es de los tres más
    débiles estáticos — el establecido caído existe — y los yo-yo ya no
    son los mismos cinco clubes en bucle exacto; (4) la élite rota sin
    romperse: 20/16 exactos, disjuntas, sin duplicados, la composición
    del usuario bit a bit; (5) la fuerza viva alimenta la simulación —
    control negativo: la simulación con fuerzas estáticas NO produce la
    misma tabla (es la firma de que el mundo vivo entró en la rotación);
    (6) la dirección jugada intacta: los ascendidos de la tabla real del
    usuario suben exactos como siempre; (7) regresiones del área verdes
    — smoke-permanencia-segunda adaptado donde su textura lo exija (su
    censo del yo-yo queda histórico: el harness pasará a verificar la
    rotación viva), smoke-entretemporada, smoke-cesiones familia,
    smoke-invierno, smoke-mercado, smoke-grabacion; (8) npm test,
    build y orphan-i18n como siempre.

- **Slice 19 — La fuerza de partido de la división JUGADA evoluciona:
  MEDICIÓN EJECUTADA Y DISEÑO CERRADO (2026-12-13 tarde II, la deuda
  separada preexistente de la misma familia que el slice 18 dejó
  explícita en su diseño). MEDICIÓN PRIMERO ejecutada con el instrumento
  versionado `tools/visual/mide-fuerza-jugada.mjs` — log íntegro en
  artifacts/mide-fuerza-jugada.log. DISEÑO CERRADO documentado aquí
  ANTES de implementar, según el protocolo del tronco. La deuda: en
  league.js la fuerza de partido de los rivales es TEAM[id].strength +
  rand(-2,2), donde TEAM se construye en el arranque desde la fuerza
  estática del descriptor de semilla — y esa foto no cambia jamás aunque
  el mundo diverja. El hueco de honestidad crece cuanto más diverge el
  mundo: a T+5 la composición puede ser irreconocible y las fuerzas de
  partido son las de la foto de 2000/01. La fuerza del USUARIO ya es
  viva en partido (userStrength() deriva de la plantilla runtime) — la
  deuda es solo la de los rivales.

  Medición F1 — la divergencia (bloque A: cadena fiel del mundo
  compuesto con digests intl reales, mercado interior, cesiones y
  ventanas — no la recortada de mide-yoyo—, 10 pasos, era casa; el
  ruido de partido del motor es ±2 por equipo, la escala de referencia):
  · control T0 EXACTO en las tres eras medidas: la fuerza viva del
    arranque semilla es bit a bit la del descriptor en los 20 clubes
    (la fórmula de export es la misma strengthOfSquad — la medida del
    slice 11). El cambio es un no-op exacto en el arranque de fábrica.
  · T+1 ya diverge: media|d| 1.9, 8/19 clubes con |d|≥2, máx 5
    (Villarreal 56→61 en UN verano). T+5: media 3.6, p90 9, máx 11.
    T+10: media 4.4, 15/19 con |d|≥2, máx 12 (Málaga 64→52, Deportivo
    78→68, Athletic 63→53; Villarreal 56→63 al alza — las dos
    direcciones).
  · era-robusto (bloque D): T+5 media 2.8 en 2010/11 y 4.1 en 2024/25,
    14-16/19 clubes con |d|≥2 — estructural, no de la era casa.
  · el hueco INSTANTÁNEO del ascendido sintético: el descriptor de la
    bolsa de Segunda dice 44-47 pero la plantilla generada que de
    verdad salta al campo mide 52 siempre (el suelo de strengthOfSquad)
    — hueco +5..+8 desde el primer partido: el ascendido juega hoy
    sistemáticamente más débil que su plantilla real.

  Medición F2 — el efecto en el balance de la liga jugada (bloque B,
  Monte Carlo de la tabla de Primera semilla con la gramática EXACTA del
  motor, 1500 reps por brazo, misma serie de semillas, lente-usuario de
  fuerza CONSTANTE en ambos brazos — su fuerza ya es viva por
  userStrength() y se cancela de la comparación):
  · T+1: desplazamiento medio de posición esperada 1.27 (máx 3.55),
    campeón distinto en 62.0% de las reps, **bolsa de descenso distinta
    en 89.6%** — ya en la primera transición la tabla honesta es OTRA.
    Villarreal (56→61): P(descenso) 37.6%→3.8% — el juego de hoy lo
    manda a Segunda con la foto fosilizada y con la plantilla real se
    salva cómodo. La lente (Espanyol constante): P(desc) 1.7%→6.1% —
    el usuario sufre el mundo honesto.
  · T+5: desplazamiento 2.82 (máx 6.59), bolsa distinta **99.7%** —
    siempre es otra. Alavés (59→52): P(desc) 4.4%→81.1%. Racing
    (58→67): posición esperada 14.1→7.5.
  · T+10: desplazamiento 3.29 (máx 9.60 posiciones), campeón distinto
    75.1%. La lente mueve ±10 puntos esperados según el signo de la
    divergencia de sus rivales — la experiencia jugable entera es otra.
  · VEREDICTO: la deuda es de magnitud enorme, la más clara de todos
    los slices medidos del tronco. No hay lectura alternativa: la foto
    fosilizada decide descensos, campeonatos y la tabla entera contra
    la verdad de las plantillas que saltan al campo.

  Medición F3 — la ventana de invierno (bloque C, winterPass real con
  digest intl sobre el mundo del arranque, fuerza por club antes/después):
  · media|d| 0.3, p50 0, máx 3, solo 2/20 clubes con |d|≥2 en una
    ventana (tanto en la era casa de 7 movimientos como en la de 15 de
    T+5 — mismo perfil). La textura intra-temporada es REAL pero
    PEQUEÑA y concentrada: 1-2 clubes por ventana, típicamente +2/+3
    (el club que recibe al crack sube lo medible).
  · veredicto del diseño: entra en v1 — es la MISMA pieza conceptual
    (la fuerza de partido honesta es la de la plantilla que salta al
    campo, y en la segunda vuelta esa plantilla es la post-ventana), la
    implementación es derivada sin estado nuevo y consistente por
    construcción (el índice ligero se reconstruye bit a bit tras cada
    load — la fuerza re-derivada de él hereda la misma consistencia
    gratis), y el coste marginal es mínimo sobre la pieza principal.

  DISEÑO CERRADO v1 (la mecánica exacta a implementar):
  · **La fuerza de arranque es la de la plantilla VIVA** en el derive
    de packboot: `teams[].strength` del payload deja de copiar el
    descriptor de semilla y pasa a ser strengthOfSquad de la plantilla
    compuesta en el pack evolucionado — la misma medida exacta de los
    slices 11/15/18, misma escala [52,95]. Disponibilidad honesta en el
    mismo orden del slice 18: (1) plantilla compuesta del pack si el
    club la tiene (todos los clubes reales, estén en la división que
    estén — el pack las carga siempre; los sintéticos de la liga del
    usuario van inyectados en ella), (2) la memoria sintética para los
    clubes de la bolsa ajena que la tienen y no están en el pack (los
    sintéticos de la OTRA división — viaja en `xray.synStr` computado
    en continueSeason tras evolucionarlas), (3) el descriptor estático
    como red para clubes sin plantilla en el mundo (la Segunda que
    nunca entró — misma red del slice 18). En T0 el arranque es bit a
    bit idéntico al de hoy en las tres eras (control medido) — las
    regresiones de una sola temporada no se mueven por construcción.
    La bolsa de copa (`segundaTeams` del payload) recibe exactamente el
    mismo tratamiento en las dos vías (xray.copaBag y deriveSegunda):
    los clubes reales de la otra división miden su plantilla
    evolucionada también en las copas.
  · **La propagación es total y gratis**: todos los consumidores leen
    TEAM[].strength — el partido (simMatch), el ojeador de rivales
    (rivalScout), el ránking europeo del arranque (userEuroComp: el
    grande desplomado deja de colarse en Champions por la foto — la
    textura honesta aceptada y coherente), las líneas de prensa y la
    posesión estimada, la bolsa de destinos de cesión (loanPoolFor) y
    las eliminatorias de copa (convO). Ninguno se toca: la corrección
    es en la fuente única.
  · **La economía NO sigue la fuerza viva en v1** — decisión cerrada:
    userStrength del derive sigue leyendo el descriptor estático de
    compTeams (que no se toca). El argumento decisivo es físico:
    stadiumCapacity deriva de esa fuerza y un estadio no encoge porque
    tu plantilla empeore ni crece 10.000 localidades porque fichaste
    bien en verano. La escala comercial del club es inercial por
    naturaleza — y la pieza «la escala comercial crece con el éxito
    sostenido» es diseño nuevo separado que la evidencia no exige aquí
    (candidato de cola documentado, no deuda de este slice). Coherente
    con lo ya hecho: la reputación deportiva (slice 15) sí usa la viva
    — deporte y negocio son dos escalas.
  · **Los uefaTeams quedan estáticos para siempre** — degradación
    honesta documentada: no existen plantillas de clubes extranjeros en
    el mundo (solo el digest de mercado, que no censita a los clubes de
    la bolsa europea). No hay evidencia que medir — inventar su
    evolución sería deshonesto por construcción.
  · **La textura intra-temporada entra por la ventana de invierno** en
    league.js: al cruzar WINTER_ROUND la fuerza de partido de los
    rivales se re-deriva del índice ligero mutado — strengthOfSquad
    admite la forma runtime (.med) desde el slice 15 y la invariante
    está medida bit a bit: el índice ligero produce exactamente la
    misma medida que la plantilla compuesta (0/20 clubes con dif en la
    medición T+5 — las medias no salen de [40,99]). Implementación con
    el patrón exacto del propio índice: copia prístina BASE_TEAM_STR
    capturada al evaluarse el motor, restauración siempre al inicio de
    syncWinterRoster y re-derivación solo si winterCrossed() — save/load
    es idempotente incluso cargando una grabación anterior a la ventana
    (la fuerza vuelve a la del arranque sola, como el índice). Cero
    estado nuevo: la fuerza es derivación pura del índice, que ya es
    derivación pura del payload + la ventana. La extracción de los
    cedidos entrantes (slice 17) queda capturada por el mismo mecanismo
    en la segunda vuelta — el propietario que cedió a su chico mide sin
    él tras enero; antes del cruce manda la fuerza del arranque porque
    la cesión es decisión del usuario posterior al derive — la
    disponibilidad honesta de la información, documentada.
  · **Lo que NO es v1** (documentado, no implementar): la economía
    viva (arriba), la evolución de uefaTeams (sin evidencia),
    fluctuación intra-temporada por forma/moral de rivales (no existe
    ese estado para la IA — inventarlo es otro juego), la publicación
    de la fuerza en UI (el ojeador ya la lee con su ruido — ese es el
    canal honesto de siempre), y el coeficiente entre ligas de la bolsa
    europea (deuda ya documentada del analista de mercado).
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-fuerza-jugada.mjs`): (1) arranque T0 bit a bit
    — cada strength del payload es exactamente el del descriptor del
    registro (control del no-op de fábrica); (2) invariante
    índice/fuerza en el arranque: strengthOfSquad del índice ligero es
    exactamente la fuerza del payload para cada club con índice; (3)
    tras la primera transición la fuerza de al menos un rival difiere
    de la foto de semilla Y cada fuerza es exactamente strengthOfSquad
    de su índice vivo — la verificación exacta sin recomputar la cadena
    (el índice ES la plantilla que salta al campo); (4) el signo es el
    de la verdad: las fuerzas vivas no son un offset uniforme — al
    menos un club sube y al menos uno baja respecto a la foto en el
    arco medido (si el mundo las moviera todas en la misma dirección
    sería sospechoso de artefacto); (5) la textura invernal: tras
    cruzar la ventana, el club con movimientos mide exactamente
    strengthOfSquad del índice mutado, el club sin movimientos no se
    mueve, y save/load pre-ventana restaura las fuerzas del arranque
    (el patrón base/restore); (6) los partidos ya jugados no cambian
    retroactivamente — los resultados cerrados son hechos; (7)
    regresiones del área verdes — smoke-yoyo, smoke-permanencia-segunda,
    smoke-entretemporada familia, smoke-cesiones familia, smoke-invierno,
    smoke-mercado, smoke-grabacion — con la adaptación sistémica
    documentada donde la textura lo exija (los resultados de las
    temporadas T+1+ se juegan ahora con las fuerzas honestas: las
    aserciones de texto específicas de club pueden moverse, la
    estructura no); (8) npm test, build y orphan-i18n como siempre.

- **Slice 20 — Las cesiones con el usuario en Segunda (las dos
  direcciones del préstamo en la división de plata — la degradación
  compartida que los slices 16 y 17 dejaron documentada como no-v1):
  MEDICIÓN EJECUTADA Y DISEÑO CERRADO (2026-12-13 tarde IV)**. Medición
  primero con el instrumento versionado
  `tools/visual/mide-cesiones-segunda.mjs` — log íntegro en
  artifacts/mide-cesiones-segunda.log; bloque A de evidencia real vía
  `tools/visual/mide-cesiones-segunda-real.py` sobre pcf7.db; bloques
  B/C node sobre la evolution.js viva con el arco de composición fiel al
  orquestador de packboot (memoria comp incremental, mundo recomputado
  desde la semilla en los pasos exactos, Madrid farolillo forzado T0 y
  permanencia mediatabla en Segunda T+1..T+3 — la misma arcada de los
  harnesses smoke-yoyo/permanencia-segunda).

  Medición real (bloque A — la era en pcf7.db, la familia de la medición
  del slice 13):
  · **La bajada Primera→inferior es EL GRUESO del flujo joven real**:
    5.6/verano en 1995-2004 y 18.0/verano en 2005-2014 bajan de La Liga
    a categoría inferior (contra ~3 intra-liga de la era 2000 — la
    mayoría de la realidad, exactamente lo que el slice 13 dejó «fuera
    del censo»). Mediana de edad 21, el 51% ≤21, y JUEGAN: mediana 25
    partidos de liga en el destino — la condición de la cesión real se
    cumple en el dato.
  · **La textura del receptor medida en los 16 clubes reales de la bolsa
    Segunda 2000/01** (identificación exacta por qid, años sin censo
    ESP-LL): 175 etapas cedidas en 12 años ≈ 0.9 cedidos por club y
    verano en bruto de base de datos, con la cola larga real — Eibar
    2.6/verano, Elche 1.9, Recreativo 1.6. **El tope 2 de la casa ES la
    textura real de un club de Segunda.** Los casos son los de la
    memoria de la era: Xabi Alonso 19 Real Sociedad→Eibar 2000 (14
    partidos), Juanjo Camacho 20 Zaragoza→Recreativo (31), César Caneda
    22 Athletic→Sevilla (30), Míchel 23 Rayo→Sevilla (26), Barkero 22
    Real Sociedad→Eibar 2001 (41) — y los formados Almunia 24
    Celta→Eibar (35), Iván Pérez 25 Deportivo→Leganés (32), Curro
    Torres 24 Valencia→Tenerife (39).
  · **La saliente real de los clubes fuera de Primera** (n=6574 cesiones
    dadas en 12 años, era 1995-2006): el 86% va a categorías INFERIORES
    sin cobertura (Segunda B/Tercera — fuera del mundo modelado),
    subida a una primera el 12% (textura mayoritariamente extranjera y
    de jugadores formados, no la vía del chico español), intra
    identificable 2%. Edad mediana 22, el 71% ≤23 — la vía EXISTE y es
    corriente; lo que no existe es el destino modelado del grueso.
  · **El caso canónico del grande descendido**: el Atlético en sus años
    de Segunda dio 18 cesiones y recibió 2 — el grande de plata es
    PRESTAMISTA, no receptor; el Sevilla en los suyos recibió 7 y dio
    3 — el club normal de Segunda vive del cedido de Primera.

  Medición del mundo del juego (bloques B/C — arco de composición,
  gramática vigente de los slices 16/17 sin tocar una coma, leyendo el
  censo que la composición YA tiene):
  · **ENTRANTE — la disponibilidad que la degradación asumía inexistente
    está entera**: los clubes reales de Primera se componen SIEMPRE en
    el pack, estén en la división que estén — el censo de propietarios
    es completo desde la primera temporada de plata. Para un usuario
    típico de Segunda pasan el filtro de escalón 17-20 clubes reales de
    los 20; las ofertas saturan el tope 2 en 15/16 usuarios hipotéticos
    en T+1, T+2 y T+3 — la saturación es paridad de mundo documentada
    (los débiles IA reciben hasta 2 por construcción del loanPass) y
    textura real medida (0.9-2.6 por club y verano). Perfil honesto de
    las ofertas: en T+1 jugadores formados del vacío estructural de la
    semilla (med 73-76 — el patrón Almunia/Curro Torres de la
    evidencia); en T+2/T+3 perlas al 93-97% (med 54-61, pot 70-88, edad
    19-21 — el patrón Xabi Alonso/Eto'o). **El grande descendido
    (Madrid str 82-84) recibe 0 ofertas porque ningún club real supera
    el escalón sobre su media** — exactamente la textura real del
    Atlético: prestamista, no receptor. El nivel no necesita techo
    nuevo: la gramática intra-liga ya cede al vacío del grande en el
    chico débil sin techo (la misma lectura un escalón más abajo) y la
    realidad confirma que el cedido que baja es mejor que el nivel medio
    del destino — por eso juega 25 partidos de mediana.
  · **SALIENTE — la bolsa honesta de destinos es la propia división**
    (los estrictamente más débiles con encaje para jugar — la lectura
    espejo exacta del slice 16 sobre la bolsa correcta). El mundo
    comprime las plantillas sintéticas a str 52 (propiedad medida del
    generador, documentada en el slice 18), así que el escalón
    intra-división solo existe para el club claramente más fuerte que
    la división: el grande descendido (str 82-84 → 15/15 destinos
    válidos con encaje para cualquier media) — exactamente el club que
    la realidad dice que cede estando en Segunda. El club establecido
    de plata (str 52) tiene 0 destinos honestos: su flujo real va a
    categorías sin modelar (el 86% medido) — sin ofertas es la textura
    honesta, no una degradación. Los candidatos existen en todas las
    plantillas medidas (2-6 en vacío/rotación por club).
  · **CONTROL de no-regresión**: la misma medida con el usuario en
    Primera reproduce el censo del instrumento del slice 17 — abrir el
    censo no toca nada cuando el usuario está arriba. El no-op de
    fábrica es estructural: las dos piezas solo muerden cuando div===2,
    así que la batería de una temporada queda protegida por
    construcción.

  DISEÑO CERRADO v1 (dos texturas separadas con decisiones distintas,
  como manda la evidencia):

  · **ENTRANTE — abrir el censo, sin tocar la gramática**: la bolsa de
    cesiones hacia el usuario se deriva también con el usuario en
    Segunda. La única línea que muere es la guarda `!segundaEco` del
    derive de packboot — el censo ya son todos los clubes reales del
    pack (las dos divisiones conviven en la composición desde el slice
    3) y el filtro de escalón hace el trabajo solo: los propietarios de
    Primera están un escalón arriba exacto por construcción, y los
    clubes reales de la propia Segunda más fuertes que el usuario
    también pueden ofrecer (la cesión intra-división de fuerte a débil
    es el patrón dominante real en cualquier división — el filtro lee
    fuerza, no etiqueta divisional, como en todo el tronco). Todo lo
    demás es la gramática cerrada del slice 17 sin una coma: banda
    vacío/rotación, encaje de nivel, hueco posicional, guarda de
    rotación real, puerta hash 35%, selección por hash, tope 2,
    exclusión de los cedidos del loanPass compuesto y voluntad del
    cedido con REP.loanPct(fuerza viva del usuario) — que para un club
    de Segunda (str ~52) cae en la banda alta honesta (~91%: el chico
    de Primera baja a jugar y los minutos dominan — mediana real 25
    partidos). La travesía, la vuelta con horneado por digest de
    identidad, el veto invernal loanInBanned y la superficie de primera
    vuelta son exactamente los mismos — la pieza es de censo, no de
    mecánica. La limpieza del índice ligero del propietario solo
    comparece cuando está en la liga del usuario (los propietarios de
    Primera no están — correcto por construcción: el cedido tampoco
    alimenta nada visible de esa liga abstracta). Texturas honestas que
    emergen solas y quedan documentadas: el grande descendido no recibe
    ofertas (nadie supera su escalón — es el prestamista real); el club
    que sube a Primera deja de ser elegible como propietario al ritmo
    del mundo, sin guardas.
  · **SALIENTE — la bolsa correcta es la propia división, sin tocar la
    gramática**: `loanPoolFor` lee con el usuario en Segunda los clubes
    de su propia división (D.teams menos el propio usuario — misma
    forma id/name/strength que la bolsa de copa, fuerzas vivas del
    slice 19 incluidas) en vez de la bolsa invertida de Primera. El
    filtro cerrado del slice 16 hace el resto sin una coma:
    estrictamente más débil que el usuario y encaje para jugar
    (repDest ≤ med+3). La consecuencia medida es la textura real: el
    grande descendido recibe ofertas de cesión para sus chicos (el
    Atlético que cede estando en Segunda — 18 en sus años de plata); el
    club establecido no — su vía real es a categorías sin modelar y la
    honestidad es no inventar destinos. Que el destino esté en la liga
    del usuario es la abstracción externa ya aceptada explícitamente en
    el diseño del slice 16 («no aparece en la liga que el usuario juega
    aunque el destino fuera de ella»): la cesión intra-liga visible es
    la v2 documentada del slice 13 — misma deuda, ninguna nueva.
  · **Lo que NO es v1** (documentado, no implementar): cesiones a
    categorías inferiores sin modelar con nombres inventados (prohibido
    — nunca se inventan clubes), apertura del filtro de escalón a
    destinos de fuerza similar o superior (rompería el 93% medido del
    slice 13), propietarios sintéticos en la bolsa entrante (la
    cuarentena espejo del slice 10/13 — su retorno no tendría canal de
    horneado honesto en la composición), cesiones de invierno hacia el
    usuario en cualquier división, la recesión en cadena explícita
    (emerge sola, como en Primera) y la v2 intra-liga visible de los
    cedidos del usuario.
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-cesiones-segunda.mjs`, arco Madrid farolillo
    forzado del smoke-yoyo/permanencia-segunda reutilizado): (1)
    control de fábrica — la bolsa entrante del usuario en Primera no
    cambia bit a bit (misma derivación, control estructural); (2) con
    el usuario en Segunda la bolsa entrante COMPARECE en la primera
    vuelta de la temporada de plata — verificación contra recomputación
    independiente in-page de la gramática exacta sobre el mundo servido
    (escalón, encaje, banda, guarda de rotación, puerta 35%, selección
    hash, tope 2) y origen de las ofertas en clubes un escalón arriba;
    (3) la aceptación materializa igual que en Primera (marca de
    cesión, dorsal honesto, sin contractEnd, wage de mercado) y la
    extracción del índice ligero solo comparece para propietarios de la
    liga del usuario — control intra-división y control de la otra
    división; (4) la vuelta al cerrar la temporada de plata: fuera de
    la plantilla nueva, reaparece en la composición con el horneado del
    digest de identidad aunque el propietario esté en la otra división
    — la media exacta de la oráculo node; (5) saliente con el usuario
    fuerte en Segunda: ofertas al cerrar la temporada con destino en
    clubes de la PROPIA división estrictamente más débiles —
    verificación exacta de la gramática contra la bolsa D.teams;
    control negativo de la textura honesta: el Madrid farolillo (str
    82-84) sí las tiene; (6) save/load bit a bit en los momentos de
    siempre (ventana entrante, cesión en curso, cierre); (7)
    regresiones del área verdes — smoke-cesiones familia (3),
    smoke-invierno, smoke-mercado, smoke-yoyo, smoke-permanencia-segunda,
    smoke-entretemporada familia (3), smoke-grabacion,
    smoke-fuerza-jugada; (8) npm test, build y orphan-i18n como
    siempre.

- **Slice 21 — La opción de compra en las cesiones entrantes (la pieza
  económica del préstamo que los slices 16/17/20 dejaron fuera de v1 —
  el mecanismo de las perlas: el Eto'o del Mallorca acabó en propiedad):
  MEDICIÓN EJECUTADA Y DISEÑO CERRADO (2026-12-13 tarde VI)**. Medición
  primero con el instrumento versionado
  `tools/visual/mide-cesiones-compra.mjs` — log íntegro en
  artifacts/mide-cesiones-compra.log; bloque A de evidencia real vía
  `tools/visual/mide-cesiones-compra-real.py` sobre pcf7.db (log en
  artifacts/mide-cesiones-compra-real.log); bloques B/C node sobre la
  evolution.js viva con la gramática loanMarket REAL (no copia) en el
  arco de composición T0/T+1/T+3 de la semilla 2000/01.

  Medición real (bloque A — la era en pcf7.db):
  · **Q0 — el censo honesto de la fuente condena el fee simple**:
    pcf7.db no tiene NI UNA sola columna económica en ninguna tabla
    (verificado por censo de esquema) — la cesión se registra como
    hecho deportivo sin rastro económico. La incidencia de fees NO es
    medible en esta fuente y la memoria de la era ya documentada en el
    slice 13 dice «rarísimo en la era para jugadores jóvenes». Sin
    censo honesto no se inventan magnitudes: el fee simple queda
    fuera de v1, documentado.
  · **Q1 — la conversión existe a magnitud y es el mecanismo real de
    la era**: el 9.5% (1995-2004) y 11.6% (2005-2014) de las cesiones
    acaban en etapa PERMANENTE del jugador en el mismo club receptor;
    en el censo joven del juego (<=23) el 6.2-9.0%. Dirección:
    intra-primera 15.1%, bajada de división 8.6%. **El convertido
    JUEGA**: mediana 23 partidos por temporada en la etapa en
    propiedad (p25 13, p75 32) — mecanismo, no papel. El timing es el
    fin de la cesión: el 86% de las conversiones arranca en 0-1 años
    — la opción se ejerce cuando acaba el préstamo, como en la
    realidad del contrato. Casos de la era: Hummels 20 Bayern→
    Dortmund 2008 (212 partidos en propiedad), Shawcross 20
    Manchester United→Stoke 2007 (375), Mandanda 22 Le Havre→
    Marseille 2007 (300) — y el canónico español, Eto'o 19 Madrid→
    Mallorca 2000 (120 en propiedad), verificado fila a fila en la
    trayectoria.
  · **Q2 — la cadena es la prueba antes de la compra**: las cesiones
    repetidas al MISMO club convierten al 30.9% contra el 16.7% de la
    cesión simple — la recesión es la prueba extendida y su destino
    final es la propiedad en uno de cada tres casos (la pregunta
    clave del relevo, respondida).
  · **Q3 — la recompra del grande existe pero no es de esta familia**:
    el 5.7% de las salidas en propiedad de <=23 desde clubes de
    primera vuelve al origen en 1-4 años, pero la fuente no distingue
    cláusula de refichaje simple — y en el juego el grande ya puede
    refichar a sus ex por el mercado compuesto: la textura emerge sin
    gramática. Además es mecánica de VENTAS, no de préstamos. Fuera
    de v1, documentado.
  · **Q4 — la frecuencia de textura**: 8.4 conversiones por verano en
    el censo que toca La Liga (12.6% de las cesiones) — mecanismo
    visible de cada verano, no rareza de museo.

  Medición del mundo del juego (bloques B/C — gramática loanMarket
  viva, arco T0/T+1/T+3, los 20 clubes como usuarios hipotéticos):
  · **El suelo 280 de la gramática plana decide la escala**: el 94.2%
    de las ofertas tasan en el suelo de marketPriceFlat — y es la
    textura correcta de la era: la opción preacordada era modesta
    PORQUE el chico no estaba probado. El precio de la opción es el
    precio de mercado a la media de HOY, congelado en el momento de la
    oferta: la curva de media es la realista, no la de potencial.
  · **Ejercer es decisión, no trámite**: mediana 41.7% del
    presupuesto de fichajes en Primera (p90 45.5%) y 83.3% en Segunda
    — el Eto'o del Mallorca es la apuesta de la temporada en plata,
    posible solo si se guarda bolsa (4.7% de las ofertas supera el
    presupuesto íntegro de un club de Segunda: honesto, no bug). El
    presupuesto es el recurso escaso por construcción de la economía
    viva — planificar es el juego.
  · **Las perlas llegan**: en T+3 el 41.7% de las ofertas tiene
    pot − med ≥ 10 (Sergio García 66/88/20, Portillo 66/85/21, Raúl
    Bravo 67/85/22 — el patrón medido de las hornadas); el techo NO
    viaja a la superficie (la ficha muestra nombre/posición/media/
    edad, nunca el potencial): la opción es una apuesta informada por
    la temporada vista, no un arbitraje de números — la textura moral
    del Eto'o se conserva por construcción.
  · **La ganga del preacordado es el acceso, no el descuento**: el
    delta de precio por crecimiento (+1/+2/+3) apenas mueve la curva
    plana bajo el suelo (mediana 280→295) — lo que compra la opción
    es EXCLUSIVIDAD: estas perlas nunca comparecen en el mercado de
    fichajes (la composición no las vende) y la opción es la única
    vía de quedárselas, más la certeza de haberlas visto jugar una
    temporada entera.
  · **Puerta de la opción**: el hash de la casa es uniforme por
    deciles (verificado sobre 2000 qids); la dispersión del bloque C
    en puerta baja es ruido de muestra pequeña (las ofertas se repiten
    entre usuarios hipotéticos — misma identidad, mismo valor). Con
    puerta 50% la textura comparece en aproximadamente la mitad de las
    ofertas: ni todas (el dueño que no negocia salida existe) ni
    ninguna.

  DISEÑO CERRADO v1 (una sola dirección — la entrante, la del patrón
  medido — con la implementación deliberadamente mínima del slice 20
  como patrón: censo y estado en el jugador, cero gramática nueva en
  la transición):

  · **Qué es v1**: la opción de compra en las cesiones HACIA el
    usuario — el receptor (el usuario) puede quedarse en propiedad al
    cedido que le convenció, pagando el precio preacordado en la
    oferta. Es el mecanismo medido de la era en su dirección canonica:
    el club chico/mediano recibe la perla del grande, la prueba una
    temporada y decide en verano — el usuario ES el Mallorca del
    patrón Eto'o.
  · **La opción nace en la oferta, congelada y visible**: en el
    derive de packboot (la capa económica — marketPriceFlat vive allí;
    la bolsa de evolution.js queda intacta como gramática de
    composición), cada entrada de D.loanMarket que supera la puerta
    hash `EV.hash(id + '|copt|' + año) % 100 < 50` — id: qid o nombre
    crudo en minúsculas, la disciplina de identidad de la casa —
    transporta `optPrice = marketPriceFlat(med, qid||raw)` congelado.
    Sin opción en la oferta no hay compra en v1: la cesión seca existe
    y acaba en junio como hasta hoy (el dueño que no negocia la
    salida es textura real). La oferta muestra la opción en la
    superficie de primera vuelta — es dato de la decisión de aceptar.
  · **La marca viaja en el jugador, cero estado paralelo**: al
    materializar, la marca de cesión transporta además `loanOpt` con
    el precio congelado — la verdad única dentro del squad del save,
    misma disciplina que loanFrom. Migración cero: ausencia en
    legados = cesión sin opción, el mundo de hoy.
  · **La ventana de ejercicio vive AL CERRAR la temporada** — copas
    incluidas, el mismo momento y marco que las cesiones salientes
    del slice 16: la decisión es de verano porque el jugador vuelve
    en la transición y no hay margen después. Marco propio en la
    vista de directiva con cada cedido en curso que lleve opción:
    ficha (nombre/posición/media/edad), precio en la presentación de
    época y la acción «Fichar en propiedad» — deshabilitada con la
    escasez visible cuando budget/money no alcanzan, espejo del
    mercado. Visibilidad: el aviso del cierre de temporada suma las
    opciones sin decidir, mismo patrón que las salientes. Durante la
    temporada el precio comparece en la entrada materializada de la
    bolsa de primera vuelta — límite v1 documentado: no hay ficha
    económica en Plantilla.
  · **Ejercer es el fichaje de verano de la casa, con la gramática
    existente sin una coma**: el precio descuenta budget Y money
    exactamente como sign() — si no alcanza, no hay ejercicio (la
    escasez es la textura medida: guardar bolsa para la perla ES la
    planificación); ledger con la entrada factual; el jugador FIRMA
    contrato con la gramática viva — contractEndFor(med, edad, pot,
    semilla) y wage marketWage(med, edad) del momento, exactamente
    como un fichaje— y la marca de cesión se borra en caliente:
    loanFrom/loanFromName/loanYear/loanOpt fuera. No hay tirada del
    jugador: la opción de la era precomprometía la voluntad en el
    contrato de cesión — el chico ya eligió venir y jugar, ejercer es
    una formalidad del verano (juicio documentado, no medible en la
    fuente). Noticia factual con el precio en presentación de época.
    NO lleva tag de «Nuevo» ni entra en S.signed: lleva toda la
    temporada en el vestuario.
  · **La transición no se toca — la absorción es la del mercado
    interior por construcción**: con la marca borrada en caliente, el
    jugador es uno más de la plantilla runtime en la conciliación de
    evolvePack: su qid va en mine, la composición NO lo recompone en
    el propietario (la vía arquitectónica de siempre para el fichaje
    del usuario — el propietario lo pierde como en cualquier venta al
    usuario), su ajuste de la escalera se aplica por el userAdj
    normal de la cosecha (sin digest de identidad: ese canal es del
    que VUELVE al mundo — sin doble conteo por construcción, la
    higiene del slice 17 no se toca) y no comparece en las noticias
    de vuelta. El no-ejercicio es el default pasivo exacto del
    principio rector: ignorar es dejar volver al cedido — el mundo de
    hoy sin una línea tocada.
  · **Lo que NO es v1** (documentado, no implementar): fee de cesión
    (sin censo honesto en la fuente — Q0— y rarísimo en la era para
    jóvenes según la memoria documentada en el slice 13; no se
    inventan magnitudes), opción de compra en las cesiones SALIENTES
    del usuario (la dirección del vendedor arrepentido: el destino
    abstracto comprando a la perla del usuario es herida pasiva
    contra el principio rector del slice 14 — el usuario no podría
    influir en perderla una vez aceptada— y exige canal de dinero
    hacia el usuario a través de la transición, la pieza más
    invasiva; candidata a su propio slice medido si la cola la pide),
    recompra del grande (mecánica de ventas que no distingue la
    fuente y cuya textura ya emerge por el mercado compuesto — Q3),
    conversión de las cesiones IA-IA de la composición (textura
    invisible para el usuario en v1: las noticias de verano ya dan el
    volumen; el mercado interior mueve a los mismos jugadores al
    verano siguiente — candidata medible aparte), ejercicio durante
    la temporada (la opción de la era se ejercía en el verano del fin
    del préstamo — el 86% medido en 0-1 años), negociación del precio
    (preacordado por construcción: regatear es otra feature).
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-cesiones-compra.mjs`): (1) el derive
    transporta optPrice exactamente en las entradas que pasan la
    puerta hash 50% recomputada independientemente en node y ninguna
    más — precio exacto marketPriceFlat(med, clave) congelado; (2) la
    oferta muestra la opción en la superficie de primera vuelta; (3)
    la materialización transporta loanOpt en la marca y el save/load
    es bit a bit; (4) la ventana comparece SOLO al cerrar la
    temporada — control negativo en primera vuelta— con el aviso en
    la pantalla de cierre; (5) ejercicio exacto: budget y money
    descontados al decimal como sign(), entrada de ledger, marca de
    cesión borrada, contractEnd exacto de la gramática contractual
    con la semilla del jugador, wage marketWage exacto, noticia
    factual — y el control negativo económico: con budget/money por
    debajo del precio no hay ejercicio (cirugía); (6) control
    negativo de textura: el cedido sin opción no comparece en la
    ventana; (7) LA TRANSICIÓN: el comprado sigue en la plantilla del
    usuario en la temporada nueva, NO reaparece en el índice ligero
    del propietario ni en las noticias de vuelta, su ajuste va por el
    userAdj normal — verificado contra la oráculo node— mientras el
    no ejercido vuelve exactamente como antes (regresión cubierta por
    los harnesses hermanos sin adaptar oráculos); (8) save/load bit a
    bit en los tres momentos (ventana de primera vuelta, cesión en
    curso, post-ejercicio); (9) i18n vivo en los 7 idiomas sin
    huérfanas; (10) regresiones del área verdes sin adaptar: familia
    cesiones (4), invierno, mercado, yoyo, permanencia, entretemporada
    (3), grabación, fuerza-jugada; npm test, build, orphan-i18n.

- **Slice 22 — Las cesiones intra-liga visibles (la v2 documentada del
  slice 13: los cedidos compareciendo en la plantilla del destino dentro
  de la liga jugada): MEDICIÓN EJECUTADA Y DISEÑO CERRADO (2026-12-13
  noche)**. Medición primero con el instrumento versionado
  `tools/visual/mide-cesiones-intraliga.mjs` — log íntegro en
  artifacts/mide-cesiones-intraliga.log; bloque A de evidencia real vía
  `tools/visual/mide-cesiones-intraliga-real.py` sobre pcf7.db; bloques
  B/C node sobre la evolution.js viva con los arcos de composición
  fieles al orquestador de packboot (Numancia mediatabla 5 transiciones
  en Primera, Madrid farolillo + permanencia en Segunda).

  Medición real (bloque A — la era en pcf7.db):
  · **La cesión intra-Primera es textura mayoritaria, no rareza**:
    13.4/verano en 1995-2004 (la era casa — 16 en 2000, 18 en 2001),
    22.3 en 2005-2014, 30.1 en 2015-2024; el 90% JUEGA 10+ partidos en
    el destino. Los casos verificados fila a fila son los de la memoria
    de la era: Eto'o 19 Madrid→Mallorca 2000 (13 partidos), Julio
    Álvarez 19 Madrid→Racing 2000 (44), Aganzo encadenando Espanyol/
    Valladolid/Levante, Munteanu Atlético→Espanyol/Albacete.
  · **La plata recibe del grande y de los suyos**: los 16 clubes reales
    de la bolsa Segunda 2000/01 reciben 12.3/verano desde Primera más
    hasta 6.8/verano desde fuera del censo de primeras (cota superior
    del intra-plata — el censo de plantilla no tiene membresía de
    Segunda, sesgo documentado en el instrumento): Eto'o 16
    Madrid→Leganés 1997 (28), Pablo Niño Betis B→Recreativo, Josetxo
    Osasuna B→Eibar.

  Medición del mundo del juego (bloques B/C) — LA RESPUESTA CLAVE:
  · **La presencia del cedido IA YA EMERGE por construcción desde el
    slice 13**: el loanPass mueve al jugador físicamente a la plantilla
    compuesta del destino y derive construye el índice ligero de esas
    plantillas — higiene perfecta en los 8 veranos medidos (0 ausentes
    del destino, 0 duplicados en origen; la única repetición vista es
    el duplicado preexistente documentado Q10547163 —los dos Jonathan
    López—, conocido desde el slice 13). Magnitud honesta medida: 4.6
    cedidos/temporada visibles en la Primera del usuario (serie
    7/2/3/5/6 sobre totales 10/4/9/7/6 — el resto cae en clubes
    descendidos, invisibles por la abstracción de siempre) y 2-4 en la
    Segunda hacia los reales descendidos. Textura de partido: el
    30-50% entraría en el once del espejo 4-4-2 rival y casi todos en
    rotación — Xavi cedido a la Real Sociedad sale en el espejo,
    Pavón en el Villarreal, Barkero en el Oviedo. CONCLUSIÓN del
    protocolo: la mitad IA de la v2 ESTÁ YA HECHA — no se construye
    nada, se documenta. Límite estructural honesto medido: los clubes
    sintéticos de ascensos no existen en la composición y nunca reciben
    cesiones IA (ni las dan) — es gramática del loanPass, fuera del
    alcance de esta pieza por el principio del slice.
  · **La cesión SALIENTE del usuario es la que no comparece**: el
    cedido sale de la plantilla en la transición y vive en
    payload.userLoans fuera del mundo hasta la vuelta — invisible en la
    liga aunque el destino sea un compañero de división. La magnitud de
    la pieza no es de censo sino de densidad emocional: son las perlas
    del propio usuario (máximo 2 por verano y por decisión suya) — el
    Cuéllar cedido al Atlético de la plata jugando CONTRA el Numancia,
    exactamente el caso medido en la era (la bolsa real vive del
    cedido: 0.77-2.6/club/verano).
  · **Naturaleza de los destinos medida en el arco vivo**: en la
    Segunda jugada 13 de 15 destinos válidos son sintéticos y 2 reales
    compuestos (la división es 3 reales + 13 sintéticos tras la
    rotación) — la pieza tiene que valer para los dos mundos, y vale
    porque apunta al índice ligero, no a la plantilla compuesta.

  DISEÑO CERRADO v1 — pieza de composición y de superficie, nunca de
  gramática (la evolución loanfx, la bolsa de destinos y la ventana de
  decisiones quedan intactas — el patrón minimalista de los slices
  20/21: cambiar el censo/estado en el jugador, no la gramática de la
  transición):

  · **La inyección en el índice ligero, en el mismo paso post-derive de
    la transición que ya hace el desvío (slice 16)**: para cada entrada
    de payload.userLoans cuyo `loanTo` sea clave del leaguePlayers de
    la temporada nueva — el destino está en la liga que el usuario va a
    jugar— se añade la entrada ligera exacta de la casa
    (`{s, pos, med, q?}`: el short ya normalizado de la entrada, la
    media evolucionada con toda la plantilla en el paso de cierre, el
    qid cuando existe — la misma forma que cualquier jugador del
    índice, clamp [40,99] incluido). División-ciega por construcción:
    con el usuario en Primera los destinos son la bolsa de copa (la
    otra división — nunca clave del índice de la élite) y la pieza es
    no-op sin una sola guarda; cuando el descenso del usuario lleva la
    carrera a la plata, los destinos aceptados estando arriba comparecen
    en la liga nueva si la rotación los deja dentro — la visibilidad es
    sobre la liga JUGADA, sea cual sea, y eso es exactamente la
    abstracción de la casa. Si la rotación saca al destino de la liga
    del usuario esa temporada, no hay inyección — degradación honesta
    documentada: la cesión siguió existiendo pero el usuario no la ve,
    como cualquier jugador fuera de la liga jugada.
  · **Horneado en el payload, cero estado nuevo**: la inyección se
    escribe en el payload.leaguePlayers de la transición — derivable
    por construcción porque solo depende de estado persistido (la
    metadata userLoans ya viaja) y composición determinista. Save/load
    bit a bit gratis; la restauración invernal syncWinterRoster la
    preserva gratis porque BASE_LEAGUE_PLAYERS se captura del índice
    ya horneado — la infraestructura de siempre, sin una línea.
  · **Lo que emerge solo, sin tocar nada más**: la atribución de goles
    posición×media del Pichichi alimenta al cedido como a cualquiera —
    marca en el destino, comparece en la carrera de goleadores bajo el
    club cedatario y puede hacerle gol al propio usuario; el espejo
    4-4-2 del partido lo alinea si entra por media en su demarcación;
    la limpieza de la vuelta es la rederivación natural de la siguiente
    transición — al volver, el índice se reconstruye entero y el
    cedido ya está en la plantilla del usuario (que alimenta su propia
    entrada del índice por la vía de siempre). NO es fichable: el
    mercado se deriva de las plantillas compuestas/sintéticas, nunca
    del índice ligero — el cedido inyectado no comparece en el catálogo
    y no hace falta ninguna guarda (no se puede fichar al propio
    cedido, correcto por construcción). Unicidad intacta: el jugador no
    existe en ningún otro sitio del mundo visible — está en userLoans,
    fuera de la composición por el mecanismo mine de siempre.
  · **Interacción con el digest, documentada**: los goles del cedido
    inyectado entran en la cosecha bajo la clave club|short del destino
    — entrada inerte por construcción (no está en la composición: nadie
    la consume) y población honesta (jugó de verdad en la liga que se
    cosecha — la autoadaptación de los cuantiles ya vive con los
    sintéticos y los movidos de invierno en la misma forma). La
    colisión con un homónimo corto compuesto es de la misma clase de
    textura aceptada que la duplicación preexistente del mercado de
    invierno — documentada allí, no se reabre.
  · **Lo que NO es v1** (documentado, no implementar): la evolución por
    el rendimiento visible en vez del hash loanfx (es gramática del
    slice 16 — candidata medible a su propio slice si la cola la pide:
    la señal real de la temporada cedida ya estaría en el índice),
    cualquier marca de «cedido» en la superficie de partido o bloque
    de cedidos con estadísticas (territorio app.js de la sesión de
    pantallas — documentado, no escondido), extender el censo del
    loanPass a los clubes sintéticos (gramática), superficie de la
    cesión IA en la ficha del jugador (la mitad IA ya emerge — no hay
    pieza), y la visibilidad de las salientes del usuario en Primera
    (imposible por construcción de bolsa — los destinos son la otra
    división; abrirlo sería cambiar la gramática de destinos del slice
    16, no esta pieza).
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-cesiones-visibles.mjs`, arco Madrid farolillo
    forzado de la familia — 2 temporadas jugadas + 2 transiciones):
    (1) UNICO PACIENTE, DOBLE TEXTO — aceptación al cerrar T0 en
    Primera (destinos de la bolsa de copa) y verificación exacta
    CONDICIONAL en la T+1 de plata: para cada cedido desviado, si su
    loanTo es clave del índice de la liga nueva comparece con la forma
    ligera exacta (s/pos/med/q contra la entrada userLoans) y si no,
    no comparece en ningún sitio — el oráculo adaptativo con dientes
    de la casa, recomputado sobre el payload vivo sin asumir la
    rotación; (2) unicidad: el cedido comparece exactamente una vez en
    todo el índice de la liga y nunca en la entrada del propio usuario;
    (3) no fichable: ausente del mercado D.transfers entero; (4) la
    ventana saliente de la temporada de plata (intra-división pura, la
    de la textura Cuéllar) alimenta la misma verificación en la
    transición a T+2 — el destino es de D.teams por construcción del
    slice 20; (5) LA VUELTA en la misma arcada: los cedidos de T0
    regresan en la transición a T+2 y desaparecen del índice del
    destino — fuera exactamente como estaban, en la plantilla del
    usuario; (6) save/load bit a bit en la temporada de la cesión
    visible (el índice horneado sobrevive la carga); (7) cruce del
    invierno: syncWinterRoster no pierde al inyectado — sigue en el
    índice del destino tras pasar WINTER_ROUND; (8) control negativo
    estructural: ningún cedido comparece en una liga que no contiene a
    su destino (el condicional exacto ya lo fuerza — se verifica la
    rama negativa al menos en un caso o se documenta la ausencia);
    (9) cero errores JS y regresiones del área verdes sin adaptar
    oráculos: familia cesiones (5), invierno, mercado, yoyo,
    permanencia, entretemporada (4), grabación, fuerza-jugada; npm
    test, build, orphan-i18n.

- **Slice 23 — La escala comercial creciente (el canal que hoy no
  existe: patrocinio y merchandising que crecen con la trayectoria y se
  sostienen con la inercia de la marca — la textura del Madrid de la era
  casa quintuplicando ingresos no-TV en una década, el efecto estrella
  Figo/Zidane, el modesto del año del ascenso): MEDICIÓN EJECUTADA Y
  DISEÑO CERRADO (2026-12-13 noche II)**. Medición primero con dos
  instrumentos versionados — `tools/visual/mide-comercial-real.py`
  (sonda de era sobre pcf7.db, log en artifacts/mide-comercial-real.log)
  y `tools/visual/mide-comercial.mjs` (node sobre la evolution.js viva,
  log en artifacts/mide-comercial.log).

  Medición real (bloque de era — pcf7.db):
  · **CERO columnas económicas en las 10 tablas del censo de esquema** —
    mismo hallazgo que el slice 21 para el fee: la fuente no sabe nada
    de dinero y la textura comercial NO es censable directamente. Los
    proxies medibles son plantilla/palmarés/trayectoria — y son exactamente
    las entradas de la derivación candidata, así que la pieza NO queda
    condenada: lo que hay que medir es si esas entradas tienen la
    textura de la era en el dato, y la tienen.
  · **La curva galáctica es real en el dato**: la concentración de
    estrellas (media≥85) por club/temporada en las 27 temporadas de
    ESP-LL muestra al Madrid pasando de 3 (2000/01) a 8 (2004/05) — el
    pico galáctico— y al Barça hasta 12 (2011/12); la concentración en
    los dos clubes top sube del 50% (2000/01) al 93-95% del duopolio
    (2010-2015). La acumulación de estrellas en los clubes de éxito es
    textura medida, no memoria romántica.
  · **Éxito→refuerzo medido**: los campeones de liga crecen en fuerza
    top-11 un +0.60 medio en las dos temporadas siguientes contra un
    −0.52 de los clubes top4 sin título (n=25/75) — y eso con el techo
    de media trabajando en contra del campeón. La cadena éxito →
    crecimiento → capacidad de fichar está en el dato.
  · **La plantilla del grande sobrevive al descenso**: los clubes que
    bajaron con plantilla sobre la media de la liga vuelven apenas −3.2
    de fuerza top-11 (n=3 — muestra pequeña, sesgo honesto) y el caso
    canónico de la era lo completa la lectura del retorno: el Atlético
    vuelve en 2002/03 con top-11 de 77.2 y crece +3.0 en dos
    temporadas, cuando los ascendidos corrientes de la medición vuelven
    en 70-75. La escala comercial sostiene la estructura cuando la
    televisión ya se fue — la INERCIA es el hecho central de la pieza.
  · **El modesto que se consolida crece**: los ascendidos que se
    mantienen dos años ganan +2.21 de fuerza top-11 de media (n=11;
    Sevilla +5.6 desde 2001/02, Eibar +4.0, Sporting +5.8) — el año del
    ascenso multiplica la capacidad del emergente.

  Medición del juego (bloques del instrumento node):
  · **El canal comercial hoy es CERO ABSOLUTO** — los canales
    estructurales son TV (plana por jornada, 722-950/temp por bandas de
    fuerza) y taquilla (2100-2800/temp, el canal dominante, 3-4× la TV)
    más premios y traspasos voluntarios. Y la estructura es PLANA en la
    fuerza: de str 55 a str 85 los ingresos estructurales solo crecen un
    33% — el canal que en la realidad separa al grande del modesto en
    órdenes de magnitud es exactamente el que falta.
  · **El rango dinámico de la derivación candidata está medido**: la
    reputación del slice 15 (que YA EXISTE y se deriva sin estado nuevo
    de plantilla viva + career) oscila 24 puntos entre el arco de
    campeón sostenido (rep 77) y el de hundimiento en la plata (rep 53)
    con plantilla constante — con la inercia exacta de la textura
    comercial: el campeón nuevo tarda ~3 temporadas en madurar, el
    descendido NO se desploma en el verano del descenso (rep 67→55 en
    vez de caer a la mitad como la TV) y el hundimiento sostenido sí
    acaba con ella.
  · **El efecto estrella NO lo captura la fuerza de plantilla**: el
    fichaje galáctico (media 90 por el peor del top-14 del Numancia)
    mueve strengthOfSquad solo +2 — la explosión de camisetas del crack
    exige señal propia de estrellas. La señal es redundante en estático
    (r=0.88 con la fuerza en la semilla) pero no en dinámico: es la
    respuesta al fichaje, no el censo.
  · **La ventana de magnitud honesta**: un canal de 5-15 internos por
    jornada mueve 190-570/temp — comparable a la TV (722-950) en el
    grande desarrollado y muy inferior a la taquilla siempre; la
    economía corre superávit estructural en todas las bandas antes de
    fichajes, así que el canal se calibra en el extremo conservador de
    la ventana.

  DISEÑO CERRADO v1 — pieza de derivación pura, cero estado nuevo, cero
  gramática nueva, cero superficie nueva (el patrón minimalista de los
  slices 20/21/22):

  · **El canal comercial se deriva EN VIVO en cada jornada de liga** —
    misma cadencia semanal de la casa que la televisión y las nóminas:
    una línea más del ledger factual, `Ingresos comerciales {tag}`,
    junto a la de TV en playLiga. La fórmula cerrada por la medición
    (candidata A del bloque F, el extremo conservador de la ventana
    honesta):

        ingreso/jornada = max(1, round((rep − 50) × 0.30
                                       + n85 × 0.8 + n88 × 0.8))

    · rep — la reputación derivada del slice 15 (reputationInfo(), la
      misma entrada que ya consumen fichajes y renovaciones): plantilla
      viva + memoria de career con halflife 2.5 + pos_prev del pack en
      el arranque. CERO estado nuevo — todo es derivación de lo que ya
      cruza el save/load bit a bit.
    · n85 — jugadores de la plantilla viva con media ≥ 85; n88 — los de
      media ≥ 88, ADITIVO (el supercrack cuenta 1.6 en total: la
      explosión de camisetas del fichaje galáctico que la medida
      deportiva no captura, medida en +2 de strengthOfSquad).
    · El suelo 1 es el acuerdo de camiseta que todo club tiene — misma
      disciplina que el max(1) de la TV.
  · **La calibración medida T0 (candidata cerrada)**: Deportivo campeón
    11/jornada (418/temp), Madrid 11, Barça 10, Valencia 10 — ratio
    ~0.45 contra su TV, la textura del grande— contra Numancia y
    Oviedo 1/jornada (38/temp) — el modesto vive de la tele, no de la
    tienda. Media de liga 4.4/jornada. Los arcos de carrera con la
    candidata: campeón sostenido 8→11/jornada madurando en dos
    temporadas, mediocridad llana 5→4, grande descendido 7→3→7 (cae sin
    desplomarse y se recupera — la inercia) y hundimiento en la plata
    5→1 (la muerte comercial honesta del que no vuelve).
  · **SIN factor de división — decisión cerrada por la medición**: la
    televisión es dinero de la élite y se desploma ×0.25 en Segunda
    (slice 7); el canal comercial es dinero de la MARCA y no lleva
    factor ninguno — cae solo por la devaluación DELTA2 de la memoria
    de posiciones en la propia reputación y por el declive deportivo de
    la plantilla. El grande descendido mantiene el canal una temporada
    (la textura Atlético medida: la plantilla sobrevive al descenso
    porque la escala comercial la sostiene) y el modesto ascendido no
    lo tiene — invertirlo sería backwards.
  · **La viveza intra-temporada es la textura del merchandising**: al
    derivarse en vivo, el fichaje del crack en invierno sube el canal
    la misma semana que se anuncia (el efecto Zidane de la era — las
    camisetas no esperan a la renovación del contrato de patrocinio) y
    el declive de la estrella que envejece lo apaga solo cuando su
    media cruza el 85. El patrocinio propiamente dicho — el componente
    inercial— viaja en la memoria de la reputación por construcción.
  · **Lo que emerge solo**: la línea aparece en la vista de economía
    sin tocar una coma de app.js (el ledger es factual y se pinta
    genérico), la presentación de época escala uniforme vía moneyEraK
    como todo el dinero del juego, y el crecimiento comercial alimenta
    el bucle del proyecto galáctico — fichar estrellas sube el canal
    que paga sus nóminas exponenciales, la presión honesta en la otra
    dirección.
  · **Lo que NO es v1** (documentado, no implementar): superficie de
    patrocinadores con nombres y negociación de contratos (diseño
    nuevo de UI, no de economía), noticias de merchandising al fichar
    el crack (territorio de superficie), el canal comercial de los
    clubes IA (su economía no tiene estado de caja por el diseño del
    slice 11 — no hay nada que alimentar), la dependencia de la
    asistencia real al estadio (la taquilla ya la tiene), el desglose
    patrocinio/merchandising/licensing en el ledger (una sola línea
    factual es la disciplina de la casa), y cualquier efecto en las
    copas más allá de la cadencia semanal (la TV y las nóminas ya son
    así — la jornada de liga es la semana del juego).
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-economia-comercial.mjs`): (1) EXACTITUD T0 en
    la primera jornada: la línea del ledger es exactamente la fórmula
    recomputada en node desde la plantilla viva + pp real del pack —
    dos clubes de espectro opuesto (Madrid con pp 5 y sus 3+1
    estrellas, Numancia sin pp alta ni estrellas en el suelo); (2) la
    línea EXISTE en el ledger y se pinta en la vista de economía con
    su signo positivo, y la clave i18n tiene fila (orphan-i18n limpio);
    (3) la INERCIA de la arcada del grande descendido (Madrid
    farolillo): en la T+1 de plata la TV cae a ×0.25 y la taquilla se
    degrada mientras el canal comercial se mantiene en la magnitud de
    Primera — ratio comercial/TV invertida respecto a la élite, la
    firma del slice— recomputado exacto contra la reputación viva; (4)
    el crecimiento con el éxito sostenido en la misma arcada de vuelta:
    campeón de Segunda y la T+2 de vuelta en la élite con la memoria
    de dos temporadas buenas — el canal crece frente a la T+1 exacto
    por recomputación; (5) el efecto estrella por cirugía directa:
    inyectar un crack media 90 en la plantilla runtime sube el canal
    en el término exacto de estrellas más el delta de reputación, y
    retirarlo lo devuelve — control negativo con un jugador media 84
    que NO mueve el término de estrellas; (6) save/load bit a bit: la
    línea de la jornada siguiente a la carga es exactamente la misma
    derivación — cero estado; (7) control de suelo: un club hundido por
    cirugía de reputación cobra exactamente 1/jornada; (8) cero errores
    JS y regresiones del área verdes — la familia cesiones (6),
    invierno, mercado, yoyo, permanencia, entretemporada (4),
    grabación, fuerza-jugada, economia-segunda — con la adaptación
    sistémica documentada si el pequeño flujo extra de caja mueve
    alguna aserción de dinero exacta (la medición dice que es de
    magnitud menor que la TV en el modesto: no debería); (9) npm test,
    build, orphan-i18n.

- **Slice 24 — La opción de compra en las cesiones SALIENTES del usuario
  (la dirección del propietario que el slice 21 documentó como «la pieza
  más invasiva»: canal de dinero hacia el usuario a través de la
  transición más protección contra la herida pasiva — el Shawcross del
  Manchester United, el Mikel San José del Liverpool): MEDICIÓN
  EJECUTADA Y DISEÑO CERRADO (2026-12-14)**. Medición primero con el
  instrumento versionado `tools/visual/mide-cesiones-compra-saliente.mjs`
  — log íntegro en artifacts/mide-cesiones-compra-saliente.log; bloque A
  de evidencia real vía `tools/visual/mide-cesiones-compra-saliente-real.py`
  sobre pcf7.db en la PERSPECTIVA DEL PROPIETARIO (la pieza hermana del
  bloque A del slice 21, que medía desde el receptor).

  Medición real (bloque A — la era en pcf7.db):
  · **QS1 — la conversión joven existe a magnitud EN LA DIRECCIÓN DEL
    JUEGO**: las cesiones de ≤23 de la era convierten al 6.2% (1995-2004)
    y 9.0% (2005-2014); por dirección: bajada de división 7.1%
    (n=434/6148 — la dirección exacta del usuario de Primera, que cede a
    la bolsa de plata), entre-no-primera 5.9% (la del grande en plata),
    intra-primera 13.5%. El mecanismo es textura de la era, no rareza.
  · **QS2 — la frecuencia honesta es la del verano excepcional**: el 86%
    de los veranos-propietario con conversión tienen exactamente UNA, el
    11% dos, el 3% tres o más (1291 conversiones en 1097 veranos). Con el
    tope de dos cesiones del slice 16 la textura se acota sola: la
    mayoría de los veranos nadie ejerce nada — el ejercicio es el
    acontecimiento, no la exacción anual.
  · **QS3 — la herida es real y es de futbolista, no de precio**: el
    convertido juega mediana 23 partidos/temporada en la etapa en
    propiedad (p25 14, p75 31), el 60% rinde de titular real (20+
    partidos) y el 24% de las conversiones son la herida plena (titular
    de primera perdido). Los casos de la era en la dirección del juego:
    Shawcross 20 United→Stoke 2007 (375 partidos en propiedad), Ben Mee
    22 City→Burnley 2011 (332), Mikel San José 20 Liverpool→Athletic
    2009 (279), Nathan Dyer 22 Southampton→Swansea 2009 (281), Leon
    Britton 20 West Ham→Swansea 2002 (270). El propietario perdía al
    chico de verdad — y lo firmó en el contrato de cesión.
  · **QS4 — el volumen de textura en La Liga**: 2.6 conversiones jóvenes
    por verano sobre 26.3 cesiones (9.7%) — mecanismo de cada verano en
    el mundo, raro para cada club.

  Medición del mundo del juego (bloques B/C/D — semilla 2000/01, los 20
  clubes como usuarios hipotéticos, gramática del slice 16 replicada):
  · **El censo cedible estructural**: 79 jugadores ≤23 en rotación/vacío
    con destino honesto (mediana med 65, pot 72, edad 21); el precio
    preacordado congelado cae en el suelo 280 de la gramática plana en el
    94.9% — exactamente la textura de la era ya medida en la dirección
    entrante: la opción era modesta PORQUE el chico no estaba probado.
    Las perlas (pot − med ≥ 10) son el 15.2% — la población de la herida.
  · **La magnitud del canal**: un ejercicio al precio mediano 280
    equivale al 40.7% del presupuesto de fichajes mediano del propietario
    y a 0.41× la televisión de una temporada entera del modesto — canal
    de magnitud cuando ocurre, raro por construcción (QS2): el premio
    del verano excepcional, no un goteo.
  · **La señal del que cuajó es el loanfx, no el gap de fuerza**: el gap
    media-a-la-vuelta menos fuerza del destino es +21 de mediana y las
    reglas de gap disparan al 100% — la bolsa de destinos es
    estructuralmente mucho más débil que el cedido (el filtro del slice
    16 lo garantiza: el destino encaja para que el chico JUEGUE). La
    única señal honesta de la cesión que cuajó es el ajuste loanfx +1
    (los minutos le sentaron bien) — la evidencia de la era dice lo
    mismo: el convertido JUEGA (mediana 23 partidos).
  · **La regla medida reproduce la era por construcción**: ejerce si
    loanfx = +1 Y la puerta hash del destino al 40% — frecuencia
    condicional medida 15.2% por cesión con opción; compuesta con la
    puerta de existencia de la opción (50%, la mitad seca de la casa):
    7.6% incondicional por cesión aceptada — contra el 7.1% medido de la
    era en la dirección de bajada, reproducción casi exacta sin un solo
    parámetro ajustado a posteriori (las puertas son las de la familia).
  · **La herida económica es pequeña en unidades internas** (mediana 0,
    p90 0, máx 80 — el suelo domina y el crecimiento joven no supera el
    breakeven de la curva plana en un año): la herida real no es el
    precio, es perder al futbolista que se hace titular — exactamente la
    textura medida de la era (Shawcross), y la protección honesta es la
    decisión informada al firmar la cesión, no un precio imposible.
  · **El grande descendido tiene destinos intra-división honestos**
    (bloque D: los 4 más fuertes de la semilla tienen pool completo) —
    la pieza cubre la plata con la misma gramática, sin degradación.

  DISEÑO CERRADO v1 — espejo exacto de la gramática entrante del slice
  21 con la implementación minimalista de la casa (censo y estado en la
  marca, cero gramática nueva en la transición; el dinero aplica en el
  arranque, no en la composición):

  · **La opción nace en la oferta saliente, congelada y visible — espejo
    de la entrante**: en loanOffers() cada candidato que supera la
    puerta hash `EV.hash(semilla + '|copts|' + añoDeLaCesión) % 100 < 50`
    — semilla loanSeedOf(p), la disciplina de identidad de la casa;
    añoDeLaCesión = contractTargetYear(), el año de la temporada cedida,
    misma disciplina de año que la entrante; espacio de tirada propio
    |copts| sin colisión con el |copt| entrante ni con ninguna otra
    voluntad del mundo— transporta el precio preacordado congelado
    `marketPriceFlat(med, qid||raw)` a la media de HOY del momento de la
    oferta. Sin opción en la oferta no hay compra en v1: la cesión seca
    es la mitad de la textura (el destino que no negocia salida existe —
    espejo del dueño que no negociaba en la entrante).
  · **La gramática de precio no se duplica**: marketPriceFlat vive en la
    capa económica (packboot) y se expone en su API — league.js la
    consume como consumen el mercado y la bolsa entrante, cero réplicas
    en el motor.
  · **LA PROTECCIÓN ES LA DECISIÓN INFORMADA — el centro del diseño**:
    la fila de la ventana muestra la cláusula ANTES de aceptar — «opción
    de compra de {n}» en la presentación de época, mismo patrón de
    superficie que la entrante— de modo que el usuario sabe exactamente
    a qué precio puede perder a la perla si explota: aceptar es firmar
    la cláusula a sabiendas (el Shawcross de la era se firmó igual) y
    pasar es quedarse al chico en el banquillo. La herida pasiva del
    relevo queda cerrada por construcción: nada se pierde sin decisión
    informada del usuario, y el ejercicio posterior es contractual —
    como en la entrante, donde el propietario tampoco puede negarse.
    No hay renegociación en v1: preacordado por construcción.
  · **La marca viaja en la decisión persistida, cero estado paralelo**:
    la entrada de S.loanOut transporta `loanOpt` con el precio congelado
    cuando la hay — carry → desvío → payload.userLoans, horneado en el
    payload: save/load gratis, ausencia en legados = cesión seca (el
    mundo de hoy, migración cero). El bloque «Cedidos» de Plantilla lo
    muestra durante la cesión — la sublínea honesta: el destino tiene
    opción de compra de {n}.
  · **El ejercicio vive en la transición de vuelta — el verano del fin
    del préstamo** (el marco medido de la era: el 86% de las
    conversiones arranca en 0-1 años). En el punto exacto del retorno de
    prevLoans de la casa: para cada entrada con loanOpt, si
    userLoanAdj(seed, loanYear) = +1 —los minutos le sentaron bien: la
    señal medida— Y `EV.hash(seed + '|optex|' + loanYear) % 100 < 40`
    —la voluntad y los medios del destino, deterministas, espacio
    propio— el destino ejerce: el jugador NO se re-inyecta en la
    conciliación (deja de ser del usuario por la vía arquitectónica de
    siempre: fuera del input, fuera de mine — la absorción espejo de la
    compra entrante) y la venta viaja al arranque en
    payload.offseason.loanSales = [{name, toName, price}]. No ejercer es
    el default pasivo exacto: la vuelta normal del slice 16 sin una coma
    tocada — el loanfx se aplica igual porque la temporada cedida cuenta
    lo que contó, ejerzan o no.
  · **El canal de dinero aplica en el arranque, no en la transición —
    la implementación minimalista**: la composición no sabe nada de
    dinero (la economía es de la capa packboot/league por arquitectura)
    y la gramática de la transición no se toca. En el arranque de la
    temporada nueva league.js consume offseason.loanSales y por cada
    venta: suma el precio al presupuesto de fichajes Y lo ingresa en la
    caja por el ledger factual — espejo exacto y simétrico de sign(),
    que descuenta los dos— con la línea «Traspaso de {name}» visible en
    Caja con su signo positivo (la lección del slice 23: el canal
    invisible en superficie sería una herida honesta) y la noticia
    factual del diario con el precio en presentación de época: el
    usuario se entera de todo, siempre — «{name} se queda en propiedad
    en el {club}: ejercen la opción de compra y el club ingresa {n}
    millones.» El total aplicado arrastra en career.money por la vía de
    siempre: el snapshot del cierre ya lo recoge porque el dinero entró
    en la caja viva durante la temporada.
  · **La noticia del presupuesto no se toca** — la directiva aprueba lo
    suyo y la venta comparece como lo que es, un ingreso por traspaso
    con su línea propia: la disciplina factual de la casa, sin maquillar
    agregados.
  · **Lo que NO es v1** (documentado, no implementar): recompra del
    usuario (volver a comprar a la perla vendida — mecánica de mercado
    futura, no de esta pieza), negociación del precio o cesión sin
    cláusula cuando el destino la exige (el take-it-or-leave-it es la
    textura cerrada — la negociación es otra feature), recomposición del
    vendido en la plantilla real del destino dentro de la composición
    (el destino es abstracto para el usuario de Primera y en la plata la
    visibilidad intra-liga se limpia sola en la rederivación —
    degradación honesta: el vendido deja el mundo del usuario como
    cualquier jugador del mundo no modelado), conversión de las cesiones
    IA-IA (la textura invisible documentada del slice 21 — candidata
    propia de la cola), ejercicio con loanfx 0 o −1 (la cesión de
    rodaje no convence a nadie: v1 solo ejerce el que cuajó — la
    mediana silenciosa de la era también volvía), y fee de cesión (sin
    censo honesto en la fuente — Q0 del slice 21).
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-cesiones-compra-saliente.mjs`): (1) la ventana
    transporta la opción exactamente en los candidatos que pasan la
    puerta hash |copts| recomputada independientemente en node y ninguno
    más — precio exacto marketPriceFlat(med, qid||raw) congelado; (2) la
    superficie muestra la cláusula antes de aceptar y el control
    negativo sin opción no la muestra; (3) la aceptación transporta
    loanOpt exacto en S.loanOut y la ida lo hornea en payload.userLoans
    — save/load bit a bit durante la cesión; (4) el bloque Cedidos de
    Plantilla muestra la cláusula durante la cesión; (5) LA VUELTA CON
    EJERCICIO — el candidato del harness elegido por las tres tiradas
    recomputadas en node (puerta |copts|, loanfx +1, puerta |optex| —
    cirugía de elegibilidad guiada por el oráculo de tiradas, sin
    teatro): el jugador NO está en la plantilla nueva ni en userLoans,
    la caja es exactamente la arrastrada + precio, el presupuesto es
    exactamente el de partida + precio, la línea de ledger factual
    comparece con su signo en la vista de Caja y la noticia lleva el
    precio en presentación de época; (6) los controles negativos de la
    vuelta: el cedido con loanfx ≠ +1 vuelve aunque la puerta |optex|
    pase, el de puerta fallida vuelve aunque loanfx sea +1 y el de
    cesión seca vuelve siempre — exactamente como antes del slice,
    verificado bit a bit contra el oráculo de medias; (7) save/load bit
    a bit post-ejercicio y cero metadatos transitorios en el save; (8)
    reproducibilidad bit a bit entre dos corridas del harness propio
    (la lección registrada del slice 23); (9) i18n vivo en los 7 idiomas
    sin huérfanas; (10) regresiones del área verdes sin adaptar
    oráculos: familia cesiones (6), invierno, mercado, yoyo,
    permanencia, entretemporada (4), grabación, fuerza-jugada,
    economia-segunda, economia-comercial; npm test, build, orphan-i18n.


- **Slice 25 — La conversión de las cesiones IA-IA de la composición (la
  textura de verano invisible documentada en el slice 21: las cesiones
  entre clubes IA no tienen desenlace específico en el destino —
  el Eto'o/Hummels del mundo interior): MEDICIÓN EJECUTADA Y DISEÑO
  CERRADO (2026-12-13)**. Medición primero con el instrumento versionado
  `tools/visual/mide-cesiones-conversion-ia.mjs` — log íntegro en
  artifacts/mide-cesiones-conversion-ia-finalmeasure.log; bloque A de evidencia real
  reutiliza la sonda versionada
  `tools/visual/mide-cesiones-compra-saliente-real.py` sobre pcf7.db y
  los bloques B/C/D recomputan la composición viva 2000/01→T+10 con la
  evolution.js real, mercado de invierno incluido. La versión final del
  instrumento corrige la conciliación del usuario en la composición manual:
  el runtime compacto guarda el qid dentro de id, no en un campo qid; la
  primera pasada lo dejaba fuera de mine y el invierno medía un mundo
  demasiado permisivo. Las cifras de este diseño son las corregidas. El
  contrafactual pre-slice se reconstruye con puerta 0 y los ganchos del
  mercado —sin mantener una copia vieja del motor—.

  Medición real (bloque A — la era en pcf7.db):
  · **La conversión joven existe a magnitud en la dirección del mecanismo**:
    intra-primera 13.5% (381/2815), bajada de división 7.1%, entre-no-
    primera 5.9%; en el censo que toca La Liga, 46 conversiones jóvenes en
    18 veranos (2.6/verano, 9.7% de 26.3 cesiones jóvenes/verano). El
    convertido juega mediana 23 partidos/temporada en la etapa en propiedad
    — mecanismo de futbolista, no papel.
  · **La frecuencia es de textura, no de exacción**: en la perspectiva del
    propietario el 86% de los veranos con conversión tienen exactamente una
    y solo el 3% tres o más. En escala de liga la textura honesta es una
    conversión de verano recurrente pero minoritaria: la mayoría de las
    cesiones vuelven, algunas se re-ceden y unas pocas se quedan.
  · La fuente no tiene columnas económicas (Q0 del slice 21), así que no
    hay fee medible que replicar; el precio de la conversión solo puede ser
    la tasación informativa de la casa, como en cualquier traspaso IA.

  Medición del mundo del juego (bloques B/C — arcos Numancia y Real Madrid
  como usuarios, la cuarentena en las dos direcciones):
  · **Sí hay censo honesto**: en el contrafactual pre-slice corregido las
    cesiones IA-IA de verano salen a 8.3 por año con la cuarentena de un
    modesto y 8.6 con la de un grande (series 10/4/7/6/7/6/6/11/13/9/12 y
    11/4/8/6/6/8/8/13/8/11/12), dentro de la banda ya cerrada del slice 13.
    Son movimientos reales de la composición, no noticias huérfanas.
  · **La conversión al club de cesión NO emerge a tasa honesta hoy**: solo
    1/79 devoluciones (1.3%) acaba vendida incidentalmente al club de cesión
    en el arco Numancia y 0/83 (0%) en el arco Madrid. Lo que sí emerge es
    otra cosa: venta a un tercero en 10.1-10.8%, re-cesión en 11.4-12.0% y
    vuelta al propietario en 75.9-77.2%. Es decir, el mercado interior ya
    castiga al que vuelve sin hueco, pero el desenlace específico de la era
    —el destino se queda al que cuajó— es cero o ruido.
  · **El invierno no es censo de esta pieza**: 19-21 cesiones intra-liga y
    27-33 externas de invierno en 11 pasos son sombra de media temporada y
    vuelven dentro del mismo paso; no hay propiedad que convertir ni ventana
    de verano posterior. Quedan fuera por construcción.
  · **El mercado interior IA no mueve dinero real** — verificado en la
    gramática viva: evolution.js mueve fichas; packboot tasa con
    marketPriceFlat solo para noticias y volumen agregado. Ningún club IA
    tiene caja, presupuesto ni ledger. Una conversión IA-IA honesta tiene
    que seguir exactamente esa gramática: movimiento real en la composición
    y precio informativo en superficie, nunca contabilidad inventada.

  Medición de brazos (bloque D — puerta hash de conversión preacordada al
  volver, con las guardas posicionales del mercado y protección contra
  reventa/re-cesión en el mismo verano):
  · La puerta 8/10/12/14/16/18% produce conversiones compuestas 5.1/7.6/
    7.5/8.8/8.5/13.4% en el arco Numancia; con la cuarentena del grande la
    puerta 12/14/16% queda en 8.8/8.8/10.0%. El valor central elegido es
    **12%**: su tasa nominal vive dentro del rango medido de la era
    (5.9-13.5% según dirección; 9.7% en el censo que toca La Liga) y su
    realización de la primera década queda en 7.5-8.8% — textura honesta
    sin perseguir el ruido de una muestra hash de 80 devoluciones. El 18%
    llega al 13.4% realizado y convierte casi todos los veranos: ya se lee
    como venta encubierta, no como el desenlace minoritario del préstamo.
  · El volumen resultante es la textura buscada: una conversión cada
    verano o dos de liga, no una exacción anual. En el arco Numancia de la
    puerta 12% la distribución es 6 veranos sin ninguna, 2 con una y 2 con
    dos; en el arco Madrid la conversión total incluye además las dos
    incidentales del mercado ordinario y queda en 8.8%. Es visible en el
    diario sin convertir la cesión en trampa.
  · Las guardas del mercado no bloquearon ninguna puerta del brazo 12% en
    el arco medido —el jugador ya había encajado para jugar en el destino—
    y la textura deportiva es correcta: el 100% de los convertidos entraría
    en once+rotación del espejo posicional del destino (rango mediano 2 en
    su demarcación; 83.3% entraría incluso en el once). El precio tasado
    mediano cae en el suelo 280 de la gramática plana, como en las opciones
    del usuario: el chico no estaba probado cuando se pactó.
  · Sin protección explícita aparece la contradicción de convertir y
    re-ceder en el mismo verano; la medición la detectó en la primera pasada
    de los brazos y el diseño la cierra. La reproducibilidad node del brazo
    12% es bit a bit idéntica en dos corridas.

  DISEÑO CERRADO v1 — implementación minimalista de la casa: cambiar el
  desenlace dentro de la transición ya existente, nunca inventar una segunda
  economía ni estado persistido:

  · **El registro derivable de cedidos recuerda el destino, no solo el
    propietario**: `ctx.loans` guarda `{ owner, to }` al crear cada cesión
    de verano. Sigue siendo derivable bit a bit en cada recomposición y no
    viaja al payload — cero estado nuevo, cero migración. Entradas de
    instrumentos antiguos sin `to` degradan a no conversión, exactamente
    como hoy.
  · **La conversión vive en el verano del fin del préstamo, antes del
    mercado interior ordinario**: cuando evolveStep devuelve los cedidos
    del paso, cada identidad recuperada tiene su propietario y el club donde
    jugó cedida. Si el destino existe en la composición y la puerta
    `EV.hash(id + '|cnvia|' + destino + '|' + añoDeLaCesión) % 100 < 12`
    —añoDeLaCesión = year−1 en el paso de vuelta; jugador+destino+verano,
    espacio de tirada propio— ejerce la opción preacordada abstracta. La
    decisión es determinista y recomponer n pasos la reproduce bit a bit.
  · **El movimiento respeta las guardas físicas del mercado interior**: el
    propietario no rompe su suelo posicional y el destino no supera el hueco
    TARGET+2 de la demarcación; dorsal honesto al llegar. Si el usuario
    fichó al jugador o la unicidad lo sacó del mundo, la conversión no
    ocurre — la conciliación del usuario manda siempre.
  · **Protección del desenlace, medida por la contradicción detectada**: el
    convertido entra en el mismo conjunto de protegidos del verano que los
    debutantes para el mercado interior —no puede ser revendido en el mismo
    verano— y loanPass recibe esa misma protección para no re-cederlo en la
    misma ventana. La protección dura solo ese verano: en invierno o en
    veranos posteriores el jugador vive ya con la gramática normal de cualquier
    futbolista en propiedad.
  · **La conversión es un traspaso más de la composición**: se añade a la
    lista `moves` del paso con marca factual `conversion: 1`, antes de los
    movimientos del mercado ordinario. Cuenta en el volumen y en la tasación
    agregada del mercado porque eso es exactamente lo que es —una venta—;
    no tiene tratamiento económico especial. El dinero IA-IA sigue sin moverse:
    marketPriceFlat es presentación para el diario, como en los slices 10-11.
  · **Los ganchos de medición conservan su semántica**: la conversión forma
    parte del mercado interior permanente de serie. Un `ctx.marketFn` nulo o
    sustituto sigue apagando/sustituyendo ese mercado completo en instrumentos
    históricos; un `ctx.loanFn` sustituto recibe la protección como cuarto
    argumento opcional pero no se le impone. El juego real, que nunca usa
    esos ganchos, corre la gramática completa.
  · **La textura visible cabe sin inflar el payload**: no hay una segunda
    bolsa ni un objeto por jugador persistido. `payload.offseason.loanConversions`
    viaja solo cuando hubo conversiones, con `count` y hasta dos individuales
    tasados (`name/from/to/med/price`) —la frecuencia medida hace innecesario
    un canal mayor—. `payload.offseason.transfers.count/volume` las incluye
    como ventas reales, pero `transfers.top` las excluye para no duplicar la
    misma noticia con dos redacciones distintas.
  · **El diario cuenta la conversión como lo que es**: una agregada de volumen
    («{n} cedidos se quedan en propiedad…») y hasta dos individuales con
    precio en presentación de época («{name} se queda en propiedad en el
    {to} tras cuajar cedido: el club paga {p} millones al {from}.»), categoría
    Liga. Dos cadenas nuevas en los 7 idiomas del patrón. Las devoluciones
    simples siguen sin ser noticia, como la norma silenciosa de la casa.
  · **Lo que NO es v1** (documentado, no implementar): conversión de cesiones
    de invierno (son sombra intratemporada), conversión desde/hacia clubes
    sintéticos de ascensos (no existen en la composición), opciones visibles
    al concertar la cesión IA (la superficie no necesita esa carga: el mundo
    la revela al ejercerse), dependencia del rendimiento medido en la liga del
    usuario (la señal no existe para toda la composición y convertirla en
    requisito rompería el censo; la gramática de encaje ya garantiza que el
    chico fue a jugar), dinero real de clubes IA, fee de cesión (sin censo en
    la fuente), protección eterna del convertido, y cualquier efecto sobre las
    cesiones del usuario —sus opciones ya son las de los slices 21/24.
  · **Verificación pre-registrada para el harness** (harness propio
    `tools/visual/smoke-cesiones-conversion-ia.mjs`, dos temporadas jugadas
    y dos transiciones): (1) exploración node de la evolution.js viva para
    fijar el sujeto natural del arco elegido — la primera conversión de la
    cohorte 2001 en 2002— y control negativo de una cesión sin puerta; (2)
    en la transición a la T+1 la cesión existe y NO hay loanConversions en
    el payload; (3) en la transición a la T+2 el sujeto está exactamente una
    vez en el mundo y en la plantilla del club de cesión, nunca en la del
    propietario, con dorsal no duplicado; (4) el movimiento comparece en
    `moves`/mercado con `conversion: 1` y el convertido no aparece vendido
    ni re-cedido de nuevo en ese mismo verano; (5) los controles negativos
    reproducen el mundo anterior bit a bit: la cesión sin puerta vuelve o
    sigue el desenlace de la oráculo sin conversión explícita; (6)
    `payload.offseason.loanConversions` lleva count y hasta dos individuales
    exactos contra la oráculo — nombre, clubes, media y price marketPriceFlat—,
    `transfers.count/volume` las incluye y `transfers.top` no las duplica;
    (7) el diario muestra la agregada y la individual con el precio en
    presentación de época, categoría Liga; (8) save/load bit a bit durante la
    temporada de la cesión y tras la conversión — cero estado transitorio en
    el save; (9) unicidad del mundo compuesto intacta y determinismo bit a bit
    en node; (10) i18n vivo de las dos cadenas en los 7 idiomas sin huérfanas;
    (11) regresiones del área verdes: la familia completa de cesiones (las
    7 previas más este harness), invierno, mercado, yoyo, permanencia,
    entretemporada (4), grabación, fuerza-jugada, economia-segunda,
    economia-comercial; npm test, build, orphan-i18n. smoke-cesiones debe
    reconocer la conversión explícita como desenlace legítimo — no se
    debilita la oráculo: sigue exigiendo el club exacto de la composición.

- **Candidata post-slice-25 — La evolución de los cedidos por el rendimiento
  visible en vez del hash loanfx (la primera de la cola del relevo del slice
  25, documentada como medible en §6 del slice 22): MEDICIÓN EJECUTADA Y
  PIEZA DESCARTADA POR MEDICIÓN (2026-12-13)**. Medición primero con el
  instrumento versionado `tools/visual/mide-cesiones-rendimiento.mjs` — log
  íntegro en artifacts/mide-cesiones-rendimiento.log; bloque A de evidencia
  real vía `tools/visual/mide-cesiones-rendimiento-real.py` sobre pcf7.db
  (41260 cesiones jóvenes de una temporada 1995-2024); bloques B/C/D node
  sobre la evolution.js viva con arcos de composición fieles al orquestador
  (Numancia mediatabla en Primera, Madrid farolillo→permanencia en Segunda)
  y Monte Carlo de la temporada entera con la gramática EXACTA del motor —
  lambdas por fuerza relativa de simMatch con poisson, attributeGoals por
  pesos posición×media y el rivalDigest real de la casa, N=600 temporadas
  por caso.

  Medición real (bloque A — la era en pcf7.db):
  · **Los minutos de la cesión SÍ predicen el desenlace** — gradiente
    honesto y modesto: juega en primera del censo al año siguiente el 39%
    de la banda 0-5 partidos cedido contra el 56% de la banda 25+, con
    medianas de apps en primera año1 de 0.0→1.5 y % que sigue jugando algo
    de 69%→82%. La causalidad de desarrollo que el slice 16 asumió al
    calibrar el hash existe en la fuente.
  · **Los goles NO añaden casi nada sobre los minutos**: dentro de la misma
    banda de 10+ partidos, el que marca 0 goles juega en primera al año
    siguiente el 55-56% y el que marca 4+ el 58% — medido en MED y DEL por
    separado con posición declarada. La señal de goles es textura débil
    para el cedido joven, no evidencia de desarrollo.
  · La forma real de la señal es escasez: mediana 0 goles por cesión (el
    52% no marca nada; DEF 66% en cero, MED 47%, DEL 32%) — y la media de
    plantilla de la fuente NO sirve para deltas finos (mezcla de fallback
    60, sofifa y curva: verificado Eto'o plano en 60 en toda su etapa
    española pese a reinar en la época — documentado, no se usa).

  Medición del mundo del juego (bloques B/C/D) — las tres sentencias:
  · **El censo visible es minoritario por construcción**: en Primera los
    destinos son la bolsa de copa (la otra división) y la cesión es
    invisible salvo el borde raro del destino ascendido a la élite en la
    rotación (1/4 en la muestra pequeña del arco Numancia, estructuralmente
    infrecuente); solo en las temporadas de plata la visibilidad es lo
    normal (4/4 en el arco Madrid). La mayoría de las carreras vive en
    Primera — la pieza no tendría censo para sustituir nada entera.
  · **El proxy de minutos no existe**: el único candidato (el rango dentro
    de la demarcación en la plantilla ligera del destino — el espejo 4-4-2)
    es estructuralmente CONSTANTE. El filtro de encaje de la ventana
    (strength del destino ≤ med+3) ya horneó el encaje en la aceptación:
    rango 1º en los 4 casos visibles del arco y barrido de robustez med
    58-70 × str 45-55 con rango medio 1.0-1.3 y titularidad del espejo en
    36/36 simulaciones. «El cedido juega» es una tautología de la gramática
    de aceptación, no un resultado medido de la temporada: no hay varianza
    que leer y la lectura sería circular (medir el encaje dos veces).
  · **La señal de goles es ruido y con el signo perverso**: el digest de la
    casa computado sobre la clave club|short del cedido visible da −1 con
    probabilidad 39-48% al mediocentro fuerte cedido al club débil (med
    76-78, titular del espejo, mediana 2 goles cosechados) — castiga
    exactamente al que cuajó, porque la gramática digest penaliza al
    MED/DEL de media alta que no marca y la atribución es ciega al uso:
    el jugador fuerte en el club débil arrastra el reparto sin que los
    goles sigan. La distribución marginal medida (−1 21.6% / 0 69.3% /
    +1 8.9% / +2 0.3%) no reproduce la banda calibrada de la era (+1 30%
    / 0 50% / −1 20%) y los defensas quedan invisibles en cualquier caso
    (94-95% sin ajuste). La entrada del digest existe (inerte, como se
    documentó en el slice 22) pero usarla sería INVENTAR contabilidad, no
    recuperar señal real: ni una colisión de short medida (0/4) la salva.

  VEREDICTO documentado (la pieza NO se implementa): la visibilidad es
  ortogonal al éxito de la cesión — depende de la membresía de división
  del destino en la rotación, no del encaje ni del rendimiento— así que
  no añade información sobre lo bien que fue el préstamo; la única señal
  dinámica disponible (los goles) es exactamente la que la era certifica
  como casi inútil para el cedido joven y encima sale con el signo
  perverso de una gramática pensada para otro contexto; y la señal que sí
  importa en la realidad (los minutos) no existe en el mundo ligero ni
  puede existir sin inventar un subsistema nuevo entero. El hash loanfx
  del slice 16 ES el modelo honesto de la temporada cedida — también de
  las visibles— porque marginaliza exactamente lo que el juego no puede
  observar. La candidata queda descartada por medición, no pospuesta: si
  algún día existe señal de minutos real en el índice ligero, esta
  medición es la referencia para reabrirla. Lo que SÍ sobrevive de la
  idea es el uso NARRATIVO de la cosecha visible — los goles del cedido
  son verdad de la ficción aunque sean ruido para evolucionar—: la marca
  de «cedido» en superficie y el bloque de cedidos con estadísticas son
  textura de pantalla que vive en el territorio app.js de la sesión de
  pantallas, documentada allí desde el slice 22 — no es pieza del tronco
  y no se toca aquí.

- **Candidata post-cierre — La señal de MINUTOS real en el índice ligero
  (la pieza grande que reabriría la candidata descartada, primera semilla
  del relevo del 2026-12-13 tarde): MEDICIÓN EJECUTADA Y LÍNEA CERRADA
  EN LAS DOS DIRECCIONES (2026-12-13 noche)**. Medición primero con el
  instrumento versionado `tools/visual/mide-minutos-espejo.mjs` — log
  íntegro en artifacts/mide-minutos-espejo.log; bloque A de evidencia real
  vía `tools/visual/mide-minutos-espejo-real.py` sobre pcf7.db (La Liga
  1995-2024, 500 plantillas club-temporada, 478 cesiones intra-Liga con
  composición censada del universo de 41260); bloques B/C/D node sobre la
  evolution.js viva con los arcos de composición de la familia y Monte
  Carlo de la temporada entera con la gramática exacta del motor (round-
  robin con las lambdas de simMatch, N=200-400 temporadas por brazo).
  La pregunta no era «¿se pueden tener minutos?» sino «¿qué coste de
  gramática tienen y qué comprarían?» — y la medición responde las dos
  mitades con números.

  Medición real (bloque A — la era en pcf7.db):
  · **La forma del reparto es rotación profunda y gradual**: curva ex-post
    por rango en la demarcación MED 33.3/30.7/28.1/25.5/23/20 (1º-6º),
    DEF 31/28/25.5/23/20/17, DEL 33/29/23.4/16/10/5, con dispersión real
    dentro del rango (MED 1º p10 29.7 / p90 38) y anchura de uso mediana
    22 jugadores con 1+ partido por plantilla (7 DEF / 7 MED / 4 DEL con
    10+). Artefacto medido y corregido en esta sesión: la etapa en curso
    con dur=1 inflaba apps por encima del calendario (p90 de 71-78 en los
    primeros rangos) — corregido con horizonte de escaneo y cap de liga
    (258 atribuciones capadas, contabilizadas en el log).
  · **LA RESPUESTA ASESINA — la dispersión real de los cedidos es
    incertidumbre de ENCAJE, no ruido de minutos**: condicional a encajar
    (rango ex-post 1-2 en su demarcación) los partidos del cedido son
    estrechos y altos — rango 1º mediana 33 (p10 26), rango 2º mediana 28
    (p10 22), 0% bajo 10 partidos— mientras la marginal es ancha (mediana
    19, 26% bajo 10) porque solo el 26.5% de los cedidos acaba en rango
    1-2 y el 38.3% acaba en rango 6º+. La realidad no reparte minutos
    alrededor de un encaje seguro: reparte ENCAJES. Y el encaje en la era
    es incierto porque ni club ni jugador conocen el desenlace — exactamente
    lo contrario del mundo ligero, donde la media es verdad fija visible
    para los dos clubes y la ventana de aceptación la hornea.
  · **La profundidad no canibaliza**: el titular estable (rango 1º
    cualquiera) juega mediana 33 en grupos de 3-4, de 5-6, de 7-8 y de 9+
    por igual — la rotación no come al que manda; y en los cedidos el
    gradiente marginal por profundidad (22.3→17.0) desaparece o se invierte
    al condicionar al encaje (28.4→31.7). No hay señal de competencia
    explotable en la profundidad.
  · **La cota de predictibilidad ex-ante es 3%**: los observables de
    pretemporada (posición × profundidad del grupo) explican el 3% de la
    varianza de los partidos del cedido y el 97% es residual. Incluso la
    realidad con información perfecta no predice los minutos: el hash
    loanfx no es un parche a la espera de mejor instrumento — es el modelo
    correcto EN PRINCIPIO de una variable que es casi todo ruido ex-ante.

  Medición del mundo del juego (bloques B/C/D) — el coste y lo comprado:
  · **Factibilidad: SÍ se puede, y barato de máquina**. La gramática G2
    (lotería ponderada por media dentro de la demarcación, k=8) reproduce
    la curva de la era casi punto por punto (MED 34/31/26/23/16/13 contra
    33.3/30.7/28.1/25.5/23/20) con coste de cómputo trivial (~9 ms por
    temporada entera en node, un milisegundo por jornada en producción) y
    persistencia menor (pj cabe en las entradas de pstats sin forma nueva).
    Los controles documentan el espacio: G0 determinista es la degeneración
    binaria 38/0 del espejo actual (idéntica a la que ya exhibe el Zamora
    rival en producción — el único contador de partidos que existe hoy y
    está saturado por construcción); G1 de disponibilidad iid es
    estructuralmente incapaz de discriminar dentro del once (aplasta los
    rangos 1-4 al mismo número y deja la anchura de uso en 13-14 con 10+
    contra los 18-19 de la era).
  · **Lo comprado es una señal PEOR que el hash — medido, no presumido**:
    los cedidos visibles de los arcos (rango-med 1º en 4/4, la tautología
    de la aceptación verificada ahora a nivel de la variable que ordena
    cualquier alineación) juegan mediana 26/30 (p10 24) con G1 y 30/30
    CONSTANTE con G2 k=4/k=8 — el hueco de media del rango-1 aceptado los
    hace dominantes en su grupo bajo cualquier gramática—. La escalera de
    minutos de userAdjustments aplicada a esa distribución da **+1 el
    100.0% de las veces** en los cuatro casos × tres gramáticas (N=400
    cada uno): la evolución por minutos sería una constante, sin la
    dispersión honesta 30/50/20 de la era que el hash sí reproduce. Peor
    aún: recalibrar la escalera a la banda estrecha (23-28) convertiría la
    evolución en respuesta al rng de disponibilidad — el mismo ruido
    marginal del hash pero pagando toda la gramática.
  · **El contrafactual cierra la vía por el otro lado**: para reproducir
    la marginal real la aceptación tendría que enviar al ~48% de los
    cedidos a destinos donde son rango 5º+ por media — a no jugar—, cosa
    que ningún propietario acepta para su perla ni ningún destino para su
    ventana: la incertidumbre de encaje no existe en un mundo donde la
    media es verdad fija y visible para las dos partes de la operación.
  · **La única dinámica honesta mid-season es marginal**: tasa base de
    llegada invernal intra-liga 5.6% por club-demarcación-ventana (34
    llegadas en 180 club-ventanas de los arcos, conservadoramente sin el
    digest internacional), y el desplazamiento exige además superar en
    media al rango-1 horneado — 0/4 en los casos visibles—; y ni siquiera
    sería ruido ontológico: los movimientos se prederivan en el arranque
    de la temporada, son información horneada que el usuario no ve.
  · **El coste en cascada es el inventario real de la pieza** (bloque D):
    los minutos coherentes exigen condicionar los goles al once (nadie
    marca en un partido que no jugó — el Pichichi es visible), y la
    medición emparejada sobre las mismas temporadas muestra que el
    condicionado cambia de banda el **86.3% de las entradas del digest**
    (28555/33086), concentra la carrera de goleadores (el máximo pasa de
    15.0 a 26.5 goles medios, goleadores distintos de 344 a 249 por
    temporada) y arrastra la recalibración entera de la gramática digest
    y de los oráculos de la batería que la verifican. Superficies
    tocadas: playLiga, attributeGoals, attributeKeeper, la pantalla de
    goleadores, syncWinterRoster, la coherencia del espejo de partido —
    todo para comprar una constante.

  VEREDICTO documentado (la línea se cierra en las DOS direcciones): la
  señal de minutos en el índice ligero es FACTIBLE pero INÚTIL para la
  evolución — no por coste de construcción sino por ausencia estructural
  de información: en el mundo ligero no existe estado oculto que los
  minutos puedan revelar (la media es verdad fija, no hay forma ni
  lesiones para los rivales, y la ventana de invierno está horneada), así
  que cualquier varianza que produjeran sería determinista y circular
  (conocida en la aceptación) o ruido inyectado (idéntico en clase al
  hash que ya marginaliza honestamente, pero más caro). La dispersión que
  la realidad sí tiene es incertidumbre de encaje — irreproducible por
  construcción en la abstracción— y la era certifica que incluso ella es
  97% ruido ex-ante. Quedan cerradas por medición tanto la evolución por
  rendimiento visible (ya descartada) como la pieza que podía reabrirla:
  **el hash loanfx es el modelo honesto definitivo de la temporada cedida
  en la abstracción del mundo ligero, no un parche a la espera de mejor
  instrumento**. Si algún día el mundo ligero gana estado oculto de verdad
  (forma o lesiones de rivales como ciudadanos causales de primera clase —
  otra capa de abstracción, no un slice del tronco), esta medición es la
  referencia para reevaluar; mientras tanto, lo único vivo es el uso
  narrativo de la cosecha en superficie, territorio app.js de la sesión
  de pantallas como quedó documentado en el slice 22. Lección registrada
  para el protocolo: la pregunta correcta no era «¿cuánto cuesta?» sino
  «¿qué información nueva transportaría?» — en un mundo sin estado oculto,
  ninguna; medir primero la información habría ahorrado incluso esta
  medición, y se registra como la pregunta de apertura de cualquier
  candidata futura de señal dinámica en el índice ligero.

- **Semilla 2 del relevo — La TEXTURA DE LOS CLUBES SINTÉTICOS en el censo
  del loanPass (el límite documentado del slice 22: los sintéticos de
  ascensos no existen en la composición y nunca reciben ni dan cesiones
  IA): MEDICIÓN EJECUTADA Y PIEZA DESCARTADA (2026-12-14)**. Medición
  primero con el instrumento versionado
  `tools/visual/mide-cesiones-sinteticos.mjs` — log íntegro en
  artifacts/mide-cesiones-sinteticos.log; bloque A de evidencia real vía
  `tools/visual/mide-cesiones-sinteticos-real.py` sobre pcf7.db (censo
  plantilla ESP-LL completo 2000-01 a 2026-27, 20 clubes cada temporada,
  1321 cesiones con destino en Primera 2001-2024 clasificables); bloques
  B/C node sobre la evolution.js viva con los arcos de la familia
  (Numancia mediatabla 5 transiciones en Primera, Madrid farolillo +
  permanencia en Segunda), réplica exacta del loanPass validada BIT A BIT
  contra los movimientos reales del arco en los 8 veranos medidos (la
  foto exacta del estado pre-loanPass capturada con el gancho ctx.loanFn
  de la propia evolution.js). La pregunta de apertura fue la lección
  registrada: no «¿cuánto cuesta?» sino «¿qué textura honesta falta y
  qué rompería incluirlos?» — y la medición responde las dos mitades con
  números.

  Medición real (bloque A — la era en pcf7.db):
  · **La textura que falta EXISTE y es fuerte**: el recién ascendido real
    —el equivalente de la era del club sintético de ascensos— recibe
    **4.72 cesiones/club/verano contra 2.40 del establecido** (el doble;
    mediana 4 contra 2 por club-temporada con cesiones) y solo el 4% de
    sus club-temporada pasan el verano sin una sola cesión (25% en
    establecidos). La DEPENDENCIA del cedido en la construcción de la
    plantilla es mediana 30% de los movimientos entrantes contra 17% del
    establecido. Y es textura creciente: 2.88 → 5.17 → 6.12/club/verano
    por era dentro de la ventana (establecido 1.43 → 2.75 → 3.03).
  · **El perfil es el de la gramática del juego**: 40% en banda 18-23,
    el 78% JUEGA 10+ partidos de liga en el destino (mediana 20) — el
    ascendido no almacena cedidos, los alinea. Casos verificados fila a
    fila de la era casa: Coloccini 20 Milan→Atlético 2002 (27 partidos),
    Munitis Madrid→Racing 2002 (30), Javi Venta/Xisco Muñoz al Tenerife
    2001, Almunia/Dani Güiza/Antoñito al Recreativo 2002.
  · **La dirección contraria también existe pero menor**: el ascendido
    DA 3.26 cesiones/club/verano contra 5.03 del establecido — cede,
    pero menos. Corrección arrastrada del artefacto de etapas en curso:
    apps capados al máximo de liga 38 (49 atribuciones capadas,
    contabilizadas en el log).
  · Sesgo documentado del censo: la clasificación de ascendido exige
    censo del año Y y del Y-1, así que la temporada 2000-01 no se
    clasifica (no hay censo 1999-2000 en plantilla) y las promociones de
    cantera propia no se distinguen de fichajes en trayectoria — inflan
    el denominador de la dependencia en los dos brazos por igual.

  Medición del mundo del juego (bloques B/C) — lo comprado y lo roto:
  · **El censo de la división jugada**: en Primera la rotación deja 17-19
    reales y 1-3 sintéticos por temporada (las cesiones visibles del
    censo actual son 2-7 de 4-10 por verano); en Segunda la división es
    2-3 reales + 13-14 sintéticos de 16 y las visibles caen a 2-4 — el
    adelgazamiento de la textura es sobre todo un fenómeno de la carrera
    de plata y de la carrera larga.
  · **El filtro de encaje OPERA mecánicamente sobre la plantilla
    sintética sin gramática nueva** (bloque B2b — la pregunta cerrada
    del relevo): misma forma de pack, media simple computable (muestra
    Q216661: 21 jugadores, media 47.4), bandas del censo reproducibles
    (11 titular / 6 rotación / 4 vacío, 5 candidatos propios 18-23 no
    titulares). La media del sintético lo deja por debajo de casi toda
    la composición real: es destino natural del escalón abajo, como el
    ascendido real. El coste NO es de gramática de encaje.
  · **Lo comprado, medido con las dos variantes acotadas**: V1-memoria
    (solo plantillas ya memorizadas — lo máximo que la arquitectura
    actual podría ver) añade en Primera 10 cesiones visibles en 5
    veranos de las cuales solo **5 son jugadores REALES con qid** (1 por
    verano — textura marginal); en Segunda 35 visibles en 3 veranos, 17
    reales (~5-6/verano desde T+2 — textura significativa), PERO **cero
    en T+1**: la primera temporada en plata, exactamente la más
    sintética de la carrera (13 de 16), no puede tener ni una cesión a
    sintéticos porque la memoria aún no existe — y ese es el verano en
    que la era mide el grueso de la textura (el ascendido vive del
    cedido DESDE su primer verano). V2-total (plantillas inventadas para
    TODA la bolsa desde el arranque — lo que la pieza exigiría de
    verdad) cubre ese hueco (23-26 cesiones de primer verano en el arco
    de Segunda) a costa de inventar composición para los 16 clubes
    abstractos desde la primera transición.
  · **El ruido de fábrica contamina lo comprado**: una fracción grande
    de las cesiones visibles a sintéticos son jugadores INVENTADOS
    moviéndose entre clubes inventados (med 40-46, los rellenos
    abstractos de genSyntheticSquad/evolveSynSquads — Manuel Salgado,
    Kily Cota, Boudewijn Nagore en el log), no la textura de la era (el
    Barkero/Bertrán/Iniesta real cedido al modesto). Y el volumen se
    multiplica por el artefacto de la construcción de plantillas (los
    sintéticos están llenos de jóvenes de relleno por diseño de números,
    no por planificación real): el censo casi se dobla en Primera
    (36→62) y casi se triplica en Segunda (22→57), con 7 cesiones de
    clubes reales reasignadas de destino en cada arco.
  · **Lo que rompería — el inventario verificado en el código (bloque
    B3), la respuesta decisiva**:
    1. DERIVABILIDAD, la invariante fundacional del tronco: el registro
       de cesiones se recompone bit a bit desde la semilla en cada
       transición; las plantillas sintéticas son memoria incremental
       persistida porque su existencia depende de la rotación, que
       depende de los resultados del usuario — irreproducible por
       construcción. Toda cesión que toque un sintético exige persistir
       estado no derivable (primera grieta de la invariante) o acepta
       que el mundo recomputado diverja del jugado (roto el save/load
       bit a bit).
    2. ORDEN DE GENERACIÓN: la plantilla del ascendido se genera DESPUÉS
       del loanPass de su primer verano (tras evolvePack y tras la
       rotación, que usa la fuerza de las plantillas ya evolucionadas) —
       la textura del primer verano es estructuralmente imposible sin
       cirugía del pipeline entero, y es exactamente el verano que la
       era marca como el fuerte.
    3. DEVOLUCIÓN: la vuelta escanea solo los clubes de la composición;
       el cedido en un sintético sería invisible para la devolución —
       se pierde del mundo o evolveStep deja de ser puro del mundo real
       acoplándose a la memoria del payload.
    4. GRAMÁTICA DE EVOLUCIÓN PARTIDA: el real cedido al sintético
       envejecería con evolveSynSquads (sin digest, sin invierno, sin
       cantera) perdiendo la modulación de su temporada cedida —justo
       lo contrario de la línea de coherencia del tronco— y el
       sintético cedido a un real probaría la gramática rica un año
       para volver a la pobre: doble estándar visible en la misma
       carrera.
    5. CONVERSIÓN IA-IA (slice 25): la puerta del 12% convertiría reales
       en propiedad del sintético — el canon de jugadores reales se
       vacía por una vía invisible— o habría que exceptuarla: otra
       inconsistencia dentro de la misma gramática.
    6. ASIMETRÍA NUEVA imposible de sostener: hoy los sintéticos no
       están en el loanPass NI en el transferMarket IA-IA (la misma
       cuarentena abstracta). Incluirlos solo en cesiones deja la
       pregunta sin respuesta honesta — ¿por qué el grande cede al
       ascendido pero jamás le vende?— y la pieza honesta sería el
       mercado entero, multiplicando todas las roturas anteriores.

  VEREDICTO documentado (pieza medida y cerrada — resultado completo):
  la textura honesta EXISTE en la era (el ascendido modesto vive del
  cedido: el doble de recibidas, 30% de dependencia, perfil joven que
  juega) y el filtro de encaje del loanPass podría operar sobre la
  plantilla sintética sin gramática nueva — pero lo comprado sería
  marginal en Primera (1 cesión real visible/verano) o significativo
  solo en la carrera de plata y desde la segunda temporada, y el coste
  es exactamente el que el relevo marcaba como condición de descarte:
  **inventar interacción de composición para clubes que el juego trata
  como abstractos, rompiendo la invariante de derivabilidad que sostiene
  el tronco entero** (recomposición bit a bit, save/load exacto), más la
  cirugía del orden de generación, la devolución acoplada al payload, la
  evolución partida en dos gramáticas, la conversión vaciando el canon
  real y la asimetría nueva con el mercado de traspasos. No hay versión
  cosmética honesta: inyectar la textura en el derive sin respaldo de
  composición sería ruido inventado sin ancla causal — la clase de
  textura que el proyecto rechaza por principio— y rompería la
  coherencia del digest/Pichichi sin comprar verdad. La cuarentena del
  slice 13/22 queda como el modelo DEFINITIVO de la abstracción: los
  sintéticos viven fuera del censo de movimientos IA como viven fuera
  del mercado — la abstracción es coherente entera o no es. Condición
  de reapertura registrada: solo si algún día los clubes sintéticos se
  convierten en ciudadanos de composición de primera clase con memoria
  persistente propia (otra capa de abstracción — los segundas con
  plantilla persistente y gramática rica—, no un slice del tronco), esta
  medición es la referencia para reevaluar; la magnitud honesta que
  compraría está censada aquí. Con este cierre la cola del tronco
  mundo-vivo queda VACÍA del todo: el arco de cesiones (slices 10-25) y
  sus tres candidatas medidas (rendimiento visible, minutos en el índice
  ligero, sintéticos en el censo) cierran el arco completo de la línea.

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
palmarés, historial e identidad) cruzando las temporadas. La deuda viva
mayor quedó saldada el 2026-12-11 tarde con el slice 5 (regeneración de
cantera a medio plazo — el mundo ya no muere tras el último debut_year
real de la semilla). La continuidad de empleados y táctica quedó
saldada el 2026-12-11 tarde III con el slice 6 (el banquillo y la
pizarra cruzan el verano con el club). La economía degradada en Segunda
quedó saldada el 2026-12-11 tarde IV con el slice 7 (la televisión, la
bolsa de fichajes y la demanda de taquilla se desploman al descender —
el aforo y las nóminas no, y esa presión es la honestidad del descenso).
El entrenamiento entre temporadas quedó saldado el 2026-12-11 tarde V
con el slice 8 (el plan de trabajo del míster cruza el verano con el
club: asignaciones, progreso de atributo y desarrollo de media intactos
— la pretemporada continúa el plan, no lo reinicia). Los contratos de
años de jugadores quedaron implementados el 2026-12-12 tarde IV con el
slice 9 (petición expresa del usuario: asignación en bandas al arranque,
congelado salarial real entre temporadas, veredicto determinista de
renovación/salida libre al expirar con revalúo a mercado — la primera
vía de rotación real de plantillas del juego). Los traspasos IA entre
clubes quedaron implementados el 2026-12-13 con el slice 10 (el mercado
interior del mundo divergente mueve fichas cada verano: inquietud
determinista, casación por necesidad posicional y encaje de nivel,
composición cableada bit a bit). La economía viva de clubes IA quedó
implementada el 2026-12-13 noche con el slice 11 (el mercado interior
mueve ya dinero con la dirección histórica — el chico vende, el grande
compra: sesgo de inquietud y casación por la escala económica derivada
de la plantilla viva, sin estado de caja, y precios de época en las
noticias del verano con la gramática única de la fórmula plana). La
evolución de medias por rendimiento quedó implementada el 2026-12-13
noche II con el slice 12 (la curva FIFA manda y el rendimiento de la
temporada jugada modula: digest rival por cuantiles autoadaptativos con
memoria en payload bit a bit, señal rica del usuario por minutos y
prensa relativa horneada en la conciliación, noticias de verano solo
para los ±2). Las cesiones IA intra-liga quedaron implementadas el
2026-12-14 con el slice 13 (la pieza 1 del diseño medido: los ≤23 sin
minutos salen cedidos un año escalón abajo dentro de la liga, modulan
donde juegan y vuelven solos — la conversión a traspaso emerge del
mercado al 14.1% contra el 12.1% real; la pieza 2, la vía del usuario,
queda diseñada y pendiente de superficie de decisión en UI). La renovación
de contratos como decisión del jugador quedó implementada el 2026-12-13
madrugada III con el slice 14 (duración y coste exactos antes de firmar,
respuesta player-side determinista, firma en vivo, rechazo persistido que
fuerza la salida libre, empleados con «no renovar» sin indemnización y
revalúo en toda renovación; harness propio 64/64). Los consumidores
reales de la reputación quedaron medidos y diseñados el 2026-12-13
madrugada IV con el slice 15 (inventario honesto de superficies:
fichajes y renovaciones son los únicos consumidores reales de v1; la
fórmula es el blend plantilla/memoria derivado sin estado nuevo — la
candidata de exceso quedó condenada por la propia medición al penalizar
el techo; construir un proyecto coronado abre el mercado de cracks del
11% al 68%; cero líneas de motor en la tanda). Los consumidores reales
de la reputación quedaron IMPLEMENTADOS el 2026-12-13 madrugada V con
el slice 15 (gramática derivada sin estado nuevo en evolution.js,
transporte de la fuerza del vendedor por el digest internacional y el
derive del pack, voluntad del futbolista en fichajes con rechazo
persistido la temporada, modulación de renovaciones en los dos signos
y la pantalla de club con el desglose del prestigio; harness propio
smoke-reputacion 51/51, regresión entera verde y adaptación sistémica
de los seis harnesses que fichaban a ciegas — documentada en §6).
Las cesiones DEL usuario quedaron IMPLEMENTADAS el 2026-12-13 madrugada
VII con el slice 16 (pieza 2 del diseño de cesiones: ventana de verano
al cerrar la temporada en la vista de directiva para ≤23 con share <
0.30 y contrato con margen, máximo 2 ofertas por potencial con destino
determinista de la bolsa real de Segunda, voluntad del cedido con
loanPct/loanRoll, toggle reversible, la ida fuera de plantilla y nómina
una temporada y la vuelta con el crecimiento medido +1/0/−1 horneado
en la media; harness propio smoke-cesiones-usuario 64/64). Las cesiones
HACIA el usuario quedaron IMPLEMENTADAS el 2026-12-13 madrugada VIII
con el slice 17 (la pieza hermana: bolsa de pretemporada derivada en
packboot con la gramática medida del brazo D — escalón abajo estricto,
puerta hash 35%, selección hash nunca por potencial, tope 2 como
cualquier club IA — congelada en D.loanMarket y viva solo en primera
vuelta, la voluntad del cedido reutilizando loanPct con semilla
|lin-dec|, materialización en caliente sin contractEnd, veto invernal
loanInBanned en la composición y la vuelta con el horneado real por
digest de identidad — el Eto'o que el usuario forma vuelve hecho un
futbolista y el que pudrió en su banquillo, peor; harness propio
smoke-cesiones-entrantes 56/56). Con las dos piezas el préstamo queda
COMPLETO en las dos direcciones para el usuario; lo que no es v1 queda
documentado en cada diseño (fees y opciones de compra, ofertas con el
usuario en Segunda, cedidos extranjeros abstractos, v2 de cesiones
intra-liga visibles del slice 13). El mercado de
invierno quedó IMPLEMENTADO el
2026-12-13 madrugada sobre la medición y el diseño cerrado de §6:
`winterPass` en evolution.js como primer acto del paso anual, ventana
viva re-derivada al cruzar la jornada mitad sin estado nuevo, llegadas
externas reales del digest internacional, movimiento intra-liga y
cesiones cortas, cuarentena total del usuario, digest partido fusionado
y noticias i18n factuales. Harness propio smoke-invierno 50/50 e
instrumento mide-invierno 24/24 (volumen en bandas de era incluidas
2010/11 y 2024/25, 65.5% externas en era casa, 48.8% cesiones agregadas,
dedupe/monotonía, save/load bit a bit, Pichichi partido y control
negativo sin digest). La rama de permanencia en Segunda quedó
SALDADA como deuda de verificación en la tanda previa (harness propio
smoke-permanencia-segunda 54/54, registro en §6) — lo único que deja
es la deuda de CALIDAD acotada del yo-yo estructural de la división no
observada, documentada en el mismo registro. El yo-yo estructural de
la división no observada quedó IMPLEMENTADO el 2026-12-13 tarde con el
slice 18 — la última deuda de calidad acotada del tronco, cerrada al
pie de la letra del diseño de §6 (medición de mide-yoyo.mjs y
mide-yoyo-real.py: brazo E elegido — ruido del propio motor + fuerza
viva—, tenure simulado 3.03 vs 3.51 real y retorno casi exacto en la
dirección del arco de permanencia, contra tenure 1.01 y élite eterna
83.3% del control FIFO/estático): `simDivisionTable` en evolution.js
simula la división que el usuario no juega con la gramática EXACTA del
modelo de partido del motor — round-robin doble vuelta por el método
del círculo sobre ids ordenados (fantasma de descanso en divisiones
impares), ruido ±2 uniforme por equipo y partido, lambda ratio³ con
ventaja de campo 1.1/0.92 acotada [0.15,4], Poisson de Knuth — sobre
un stream mulberry32 sembrado por el hash FNV de la casa
`country|tier|season|divsim|división` (determinista como todo el
tronco: la misma carrera produce la misma tabla siempre); la fuerza es
la de la plantilla VIVA en la disponibilidad honesta medida — memoria
sintética del club si la tiene, plantilla real compuesta en el pack
evolucionado si existe, descriptor estático como red para los que
nunca pasaron por la liga del usuario — con el reorden mínimo de
packboot (las memorias syn evolucionan su paso ANTES de la rotación
para que la fuerza sea la del verano exacto) y la semilla oficial
`country|tier|season` de la temporada cerrada; rotateComposition
cambia las dos direcciones abstractas con la misma simulación (la cola
FIFO que condenaba al recién descendido y los tres débiles estáticos
que congelaban la élite mueren en la misma pieza) y la dirección
jugada queda intacta, innegociable — la tabla real del usuario sigue
mandando en su lado. Lo que no es v1 queda documentado en el diseño de
§6 (sin refuerzo uniforme condenado por la medición del brazo F, sin
inflado de ruido deshonesto, la fuerza de partido de la división
jugada sigue congelada como deuda separada del mismo tronco, la tabla
simulada no se publica en el diario). Harness propio
`tools/visual/smoke-yoyo.mjs` — arcada Madrid farolillo forzado con
permanencia en Segunda y captura de la rotación por envoltorio del
propio harness sobre rotateComposition (instrumentación del harness,
cero cambios de producción): la verificación pre-registrada del diseño
entera — determinismo bit a bit, recomputación independiente de la
simulación exacta en las tres transiciones con las entradas capturadas
del juego, control de la vía estática en la primera transición (los 16
de la bolsa sin plantilla miden exactamente el descriptor), control de
la fuerza viva en la segunda (15-17 de 17 clubes reales movidos de la
estática), control negativo pre-registrado (la simulación con fuerzas
estáticas produce otra tabla — el mundo vivo entró en la rotación),
disponibilidad honesta por clase exacta, la firma del slice en la
arcada (descienden establecidos como el Rayo Vallecano y el Zaragoza
junto a recién subidos — la textura real del 32% de la medición — y el
vaivén exacto Numancia/Oviedo/Recreativo↔Sevilla/Tenerife/Betis
muere), invariantes 20/16 disjuntas bit a bit, dirección jugada
intacta y save/load bit a bit. Regresiones del área verdes con la
adaptación sistémica documentada de los dos harnesses que recomputaban
la rotación: smoke-entretemporada-ascensos (oráculo de ascendidos por
la tabla simulada estática de la primera transición en vez de la cola
FIFO) y smoke-entretemporada-multiple (captura de entradas exactas +
recomputación independiente + cruce de fuerzas vivas contra la oráculo
del mundo compuesto — la exactitud se mantiene bit a bit). La fuerza de partido de la división JUGADA quedó IMPLEMENTADA el
2026-12-13 tarde III con el slice 19 — la deuda separada preexistente
de la misma familia que el slice 18 dejó explícita en §6 y §8, cerrada
al pie de la letra del diseño de §6 tras la medición que la condenó
como la más clara de todas las medidas del tronco
(tools/visual/mide-fuerza-jugada.mjs, log en artifacts/: divergencia
media |d| 1.9 ya en T+1 con máx 5 en un solo verano —Villarreal
56→61—, media 4.4 y 15/19 clubes movidos a T+10 con máx 12 en las dos
direcciones, era-robusta en 2010/11 y 2024/25; y el Monte Carlo de la
tabla jugada con la gramática exacta del motor, 1500 repeticiones por
brazo con lente-usuario constante: bolsa de descenso distinta en
89.6% de las repeticiones ya en T+1 y 99.7% a T+5, desplazamiento
medio de posición esperada 3.29 a T+10 — la foto fosilizada decidía
descensos, campeonatos y la tabla entera contra la verdad de las
plantillas que saltan al campo). La fuerza de arranque del payload es
ahora strengthOfSquad de la plantilla viva compuesta, en la
disponibilidad honesta del slice 18 — plantilla real del pack si el
club la tiene, memoria sintética de la bolsa ajena via xray.synStr
computado en la transición tras evolucionar las plantillas, descriptor
estático como red para los que nunca pasaron por el mundo — y la
propagación es total y gratis por la fuente única de TEAM[].strength:
partido, ojeador, ránking europeo del arranque, prensa, posesión
estimada, bolsa de destinos de cesión y copas miden al club que es,
no al que fue. En T0 el arranque es bit a bit el de fábrica — la
fórmula de export es la misma medida, control exacto en las tres eras
—, así que ninguna regresión de una temporada se mueve por
construcción y la divergencia entra solo con el mundo. La textura
intra-temporada entra por la ventana de invierno: al cruzar la jornada
mitad la fuerza de partido se re-deriva del índice ligero mutado con
el patrón base/restore del propio índice (copia prístina BASE_TEAM_STR
capturada al evaluarse el motor, cero estado nuevo, save/load
idempotente en las dos direcciones — cargar una grabación anterior a
la ventana desaplica limpio), y la invariante medida bit a bit hace
que el club sin movimientos no se mueva; la extracción de los cedidos
entrantes queda capturada por el mismo mecanismo como disponibilidad
honesta de la información, documentada en el diseño. La economía NO
sigue la fuerza viva por decisión cerrada — el estadio no encoge
porque la plantilla empeore ni crece por fichar bien en verano:
deporte y negocio son dos escalas, coherente con la reputación
deportiva del slice 15 — y los uefaTeams quedan estáticos para
siempre como degradación honesta documentada: no existen plantillas
de clubes extranjeros en el mundo. Harness propio
tools/visual/smoke-fuerza-jugada.mjs 23/23 con la verificación
pre-registrada entera: arranque T0 bit a bit en los 20 de Primera y
la bolsa de Segunda, invariante índice/fuerza exacta en el arranque,
textura invernal reproducida contra la oráculo node club a club — 5
clubes se mueven en la ventana determinista de la era casa
(Villarreal +3, Valladolid y Racing +2) y los no tocados por ningún
movimiento no se mueven bit a bit —, save/load base/restore en las
dos direcciones, resultados ya jugados intactos, y en la transición
T+1 la divergencia entrando en la liga jugada: 15 rivales reales
movidos de la foto de semilla (en este mundo al alza los grandes —
Deportivo 78→80, Barcelona 78→80, Valencia 75→77—; 13 suben y 2
bajan: el signo es el de la verdad, no un artefacto uniforme), cada
fuerza exactamente strengthOfSquad de su índice vivo, los ascendidos
sintéticos midiendo su plantilla generada real y no el fósil de la
bolsa (Sevilla 54→52, Betis 51→52, Recreativo 47→52) y la economía
anclada al descriptor estático al decimal. Regresiones del área TODAS
verdes sin necesidad de adaptar ni un solo oráculo — como predijo el
diseño, las aserciones de los harnesses de transición ya medían la
composición viva desde el slice 18 y el no-op de fábrica protege las
de una sola temporada: smoke-invierno 50/50, smoke-mercado 51/51,
smoke-yoyo 39/39, smoke-entretemporada 13/13,
smoke-entretemporada-multiple 28/28, smoke-entretemporada-ascensos
40/40, smoke-permanencia-segunda 54/54, smoke-cesiones 43/43,
smoke-cesiones-usuario 64/64, smoke-cesiones-entrantes 56/56 y
smoke-grabacion verde; npm test 18/18, build y orphan-i18n limpios.
Las cesiones con el usuario en Segunda quedaron implementadas el
2026-12-13 tarde V con el slice 20 — la degradación compartida de las
dos direcciones del préstamo que los slices 16 y 17 dejaron documentada
como no-v1, cerrada con medición previa en dos instrumentos
(mide-cesiones-segunda.mjs node sobre la evolution.js viva con el arco
de composición fiel al orquestador, y mide-cesiones-segunda-real.py
sobre la era en pcf7.db) y diseño en §6. La medición real condenó la
degradación como backwards: la bajada de división es EL GRUESO del
flujo joven real de cesiones (5.6/verano en 1995-2004 bajando de
Primera, mediana 21 años y 25 partidos jugados en destino — la
condición de la cesión cumplida en el dato; los casos de la memoria:
Xabi Alonso al Eibar, los formados Almunia/Curro Torres), el tope 2 de
la casa ES la textura medida de un club de Segunda (0.9-2.6 por club y
verano en los 16 reales de la bolsa 2000/01) y el grande descendido es
prestamista y no receptor (el Atlético en sus años de plata: 18 dadas,
2 recibidas). La implementación fue deliberadamente mínima — dos
cirugías de censo y bolsa, cero gramática nueva: la entrante abre el
censo al usuario en Segunda (muere la guarda !segundaEco del derive —
el filtro de escalón selecciona solo a los propietarios de Primera, un
escalón arriba exacto por construcción, y al real intra-división más
fuerte cuando lo hay) y la saliente lee la bolsa correcta (la propia
división menos el usuario en vez de la invertida de Primera), con la
consecuencia medida de la realidad: el grande descendido tiene la bolsa
entera de destinos y el club establecido comprimido a la fuerza
sintética no tiene ninguno — su flujo real va a categorías sin modelar
(el 86% medido) y aquí no se inventan clubes. Harness propio
smoke-cesiones-segunda.mjs — 61/61, 0 errores JS en la corrida final:
control de fábrica T0 bit a bit en Primera, la bolsa compareciendo en
la plata exacta contra la recomputación independiente de la gramática
sobre los inputs capturados de la derivación real (envoltorio del
harness sobre EVP.loanMarket — Fábio Aurélio del Valencia y Scaloni
del Deportivo para el Numancia farolillo, todo propietario fuera de la
división del usuario y superando el escalón estricto medido sobre el
censo), voluntad exacta de la gramática REP en las dos direcciones,
materialización en caliente con wage de mercado al decimal y dorsal
honesto, control de extracción cruzada sin índice del propietario, el
cedido jugando la temporada de plata (19-20 partidos de 30 — la
textura titular medida), la vuelta con la clave qid| del digest
inyectada con el ajuste EXACTO de la escalera viva cruzando divisiones
y la oráculo node del digest demostrando el canal en dos brazos (la
modulación visible con −2 y la invariante del techo de potencial con
+2 — la saturación del jugador concreto es la curva, no un fallo), la
saliente con destino en clubes de la PROPIA división verificado contra
recomputación independiente (Cuéllar al Atlético de la plata — la
textura casi poética del mundo comprimido), los controles de textura
pre-registrados (str 82 → 15/15 destinos, str 52 → 0), el transporte
userLoans con la metadata intra-división y la bolsa regenerándose en
la segunda temporada de plata (Geremi del Madrid, Dani Güiza del
Mallorca). Regresiones del área TODAS verdes sin adaptar oráculos:
smoke-cesiones 43/43, smoke-cesiones-usuario 64/64,
smoke-cesiones-entrantes 56/56, smoke-invierno 50/50, smoke-mercado
51/51, smoke-yoyo 39/39, smoke-permanencia-segunda 54/54,
smoke-entretemporada 13/13, smoke-entretemporada-multiple 28/28,
smoke-entretemporada-ascensos 40/40, smoke-grabacion verde y
smoke-fuerza-jugada 23/23; npm test 18/18, build y orphan-i18n
limpios.

La opción de compra en las cesiones entrantes quedó IMPLEMENTADA el
2026-12-13 tarde VI con el slice 21 — la pieza económica del préstamo
que los slices 16/17/20 dejaron fuera de v1, cerrada al pie de la letra
del diseño de §6 tras la medición que decidió la pieza
(tools/visual/mide-cesiones-compra.mjs +
tools/visual/mide-cesiones-compra-real.py, logs en artifacts/: pcf7.db
no tiene NI UNA columna económica en ninguna tabla — el fee simple
condenado por el censo honesto de la fuente, Q0— mientras la
conversión existe a magnitud y es el mecanismo real de la era: el
9.5-11.6% de las cesiones acaba en etapa permanente en el club
receptor, el 86% de las conversiones arranca en 0-1 años — la opción
se ejerce en el verano del fin del préstamo— y el convertido JUEGA,
mediana 23 partidos por temporada; las cesiones repetidas al mismo
club convierten al 30.9% — la cadena es la prueba antes de la compra;
Eto'o 19 Madrid→Mallorca 2000 el caso canónico español, verificado
fila a fila). La implementación es la minimalista de la casa — censo
y estado en el jugador, cero gramática nueva en la transición: el
derive de packboot transporta `optPrice` congelado al precio de
mercado de época de la media de HOY en las ofertas que superan la
puerta hash `|copt|` al 50% (la mitad de las ofertas — el dueño que
no negocia la salida existe y es textura real); la marca viaja en el
propio jugador como `loanOpt` dentro del squad del save (la verdad
única, misma disciplina que loanFrom, migración cero); la ventana de
ejercicio vive al cerrar la temporada en el marco de directiva con la
escasez visible en el botón deshabilitado, espejo del mercado; y
ejercer es el fichaje de verano de la casa con la gramática existente
sin una coma — descuenta budget y money exactamente como sign() por
la vía del ledger factual, contrato con contractEndFor y wage
marketWage del momento, sin tirada del jugador porque la opción de la
era precomprometía la voluntad en el contrato de cesión, sin tag de
«Nuevo» porque lleva toda la temporada en el vestuario. La
transición no se tocó: con la marca borrada en caliente el jugador es
uno más de la plantilla runtime y la composición lo absorbe por
mine/qid exactamente como un fichaje del mercado interior — el
propietario lo pierde sin digest de identidad, que ese canal es del
que VUELVE— mientras el no ejercido vuelve exactamente como antes, el
default pasivo del principio rector. Lo que no es v1 queda
documentado en §6 (fee de cesión sin censo honesto, opción en las
cesiones salientes — la dirección del vendedor arrepentido es herida
pasiva contra el principio rector y candidata a su propio slice
medido—, recompra del grande, conversión de las cesiones IA-IA,
ejercicio durante la temporada, negociación del precio). Harness
propio `tools/visual/smoke-cesiones-compra.mjs` — 63/63, 0 errores
JS, con la textura natural del Numancia T0 cubriendo las dos ramas sin
cirugía de bolsa (Iván Alonso del Alavés con opción de 280 y acepta —
el caso de ejercicio; Gonzalo de los Santos del Málaga, cesión seca
que acepta — el control de textura y la regresión de la vuelta en el
mismo run): derive exacto contra la puerta recomputada
independientemente en node, superficie de primera vuelta con la opción
visible solo donde la oferta la lleva, materialización con la marca
loanOpt congelada y save/load bit a bit en los tres momentos, la
ventana dormida a mitad de temporada y viva al cierre con el aviso en
la pantalla de fin, el control negativo económico por cirugía (budget
por debajo del precio: ejercicio false, afford false, botón
deshabilitado), el ejercicio exacto por el clic real de la superficie
— budget y money descontados al decimal, ledger factual, marca borrada
en caliente, contractEnd exacto de la gramática contractual con la
semilla del jugador, wage marketWage exacto, sin doble ejercicio y sin
entrada en S.signed— y la transición con la absorción verificada por
tid: el comprado sigue en la plantilla del usuario y comparece en el
índice ligero SOLO bajo el club del usuario (el índice incluye al
propio equipo por construcción del Pichichi — lección del harness),
no reaparece en ningún club IA, no tiene clave qid| en el mdigest y no
genera noticia de vuelta, mientras el seco vuelve al mundo con su
noticia exactamente como antes. Regresiones del área TODAS verdes sin
adaptar oráculos: smoke-cesiones 43/43, smoke-cesiones-entrantes
56/56, smoke-cesiones-usuario 64/64, smoke-cesiones-segunda 61/61,
smoke-invierno 50/50, smoke-mercado 51/51, smoke-yoyo 39/39,
smoke-permanencia-segunda 54/54, smoke-entretemporada 13/13,
smoke-entretemporada-multiple 28/28, smoke-entretemporada-ascensos
40/40, smoke-entretemporada-cantera 24/24, smoke-grabacion verde y
smoke-fuerza-jugada 23/23; npm test 18/18, build y orphan-i18n
limpios.

 Las cesiones
intra-liga visibles quedaron IMPLEMENTADAS el 2026-12-13 noche con el
slice 22 — la v2 documentada del slice 13, cerrada al pie de la letra
del diseño de §6 tras la medición que decidió la pieza
(tools/visual/mide-cesiones-intraliga.mjs +
tools/visual/mide-cesiones-intraliga-real.py, logs en artifacts/: la
cesión intra-Primera es textura mayoritaria de la era — 13.4/verano en
1995-2004, 16 en 2000 y 18 en 2001, el 90% jugando 10+ partidos en el
destino, Eto'o→Mallorca y Julio Álvarez→Racing verificados fila a
fila— y la mitad IA de la visibilidad YA EMERGE por construcción desde
el slice 13, medido con higiene perfecta en 8 veranos: 4.6
cedidos/temporada visibles en la Primera del usuario, el 30-50%
entrando en el once del espejo rival). La pieza construida es solo la
mitad que faltaba — la del usuario, deliberadamente mínima: en el mismo
paso post-derive de la transición que hace el desvío (slice 16), para
cada cedido cuyo `loanTo` sea clave del leaguePlayers de la temporada
nueva se añade su entrada ligera exacta de la casa (`{s, pos, med, q?}`,
clamp incluido); división-ciega por construcción — en Primera la bolsa
de copa nunca es clave del índice de la élite y la pieza es no-op sin
una sola guarda; si la rotación saca al destino de la liga jugada, no
hay inyección (degradación honesta documentada). La verificación
pre-registrada descubrió la media pieza que el diseño no veía y que la
unicidad exigía: el derive construye la entrada del PROPIO usuario en
el índice con la plantilla aún sin desviar (el desvío es post-derive
por construcción del slice 16), así que el cedido comparecía dos veces
— la higiene completa es inyección en el destino más EXTRACCIÓN de la
entrada propia en el mismo paso, espejo exacto de la extracción del
propietario del slice 17: una liga, un club, y el cedido nunca alimenta
la textura del club que lo cedió mientras dure la cesión. Todo lo demás
emerge sin una línea más: el cedido marca por atribución posición×media
en la carrera Pichichi bajo el club cedatario, entra en el espejo 4-4-2
rival si su media lo pone en el once, puede hacerle gol al propio
usuario, no es fichable (el mercado se deriva de plantillas compuestas,
nunca del índice ligero), la restauración invernal lo preserva gratis
vía BASE_LEAGUE_PLAYERS horneado y la vuelta es la rederivación natural
de la siguiente transición — sin estado nuevo, sin gramática nueva, sin
superficie nueva. Lo que no es v1 queda documentado en §6 (evolución
por rendimiento visible sustituyendo al hash loanfx, marca de «cedido»
en superficie, bloque con estadísticas, extensión del loanPass a los
sintéticos, visibilidad de las salientes en Primera). Harness propio
`tools/visual/smoke-cesiones-visibles.mjs` — 46/46, 0 errores JS, con
la arcada del grande descendido (Real Madrid farolillo, str 81 en la
plata — el Atlético de los años de Segunda de la era; lección registrada:
el club comprimido a la fuerza sintética tiene userStr 52 y CERO
destinos honestos intra-división — textura medida del slice 20, no se
fuerza): doble texto completo en el run canónico — Raúl cedido al
Sporting y Guti al Compostela cerrando la T0 en Primera, ambos
compareciendo en la T+1 de plata con la forma ligera exacta, unicidad
de una sola comparecencia y nunca en la entrada propia, no fichables,
save/load bit a bit, invierno sin pérdida — y la ventana intra-división
pura alimentando la T+2 (Casillas al Sporting — el Cuéllar en el
Atlético de la textura—, Geremi al Albacete) con la tabla controlada
protegiendo al destino: todos visibles, y la vuelta de los de T0 en la
misma transición — de regreso en la plantilla, compareciendo bajo el
club del usuario por la vía de siempre y limpiados del índice del
destino. La rama negativa del condicional no compareció en el run
(ambos destinos quedaron dentro por rotación — ausencia documentada
según lo pre-registrado; el condicional exacto la fuerza por
construcción). Regresiones del área TODAS verdes sin adaptar oráculos:
smoke-cesiones 43/43, smoke-cesiones-entrantes 56/56,
smoke-cesiones-usuario 64/64, smoke-cesiones-segunda 61/61,
smoke-cesiones-compra 64/64, smoke-invierno 50/50, smoke-mercado 51/51,
smoke-yoyo 39/39, smoke-permanencia-segunda 54/54, smoke-entretemporada
13/13, smoke-entretemporada-multiple 28/28,
smoke-entretemporada-ascensos 40/40, smoke-entretemporada-cantera
24/24, smoke-grabacion verde y smoke-fuerza-jugada 23/23; npm test
18/18, build y orphan-i18n limpios.

 La escala comercial
creciente quedó IMPLEMENTADA el 2026-12-14 con el slice 23 — la vía 1b
del relevo, primera de la cola desde el slice 20, cerrada al pie de la
letra del diseño de §6 tras la medición doble que decidió la pieza.
MEDICIÓN (tools/visual/mide-comercial-real.py sobre pcf7.db +
tools/visual/mide-comercial.mjs sobre la evolution.js viva, logs en
artifacts/): el censo económico de la era es CERO absoluto en el
esquema — ninguna columna de ingresos en las 10 tablas, misma
conclusión de censo que el slice 21— así que la textura se midió por
proxies reales: la curva galáctica es real en el dato (estrellas 85+/88+
del Madrid: 3/1 en 2000-01 a 13/6 en 2024-25; la concentración de la
élite en el top-2 pasa del 50% al 93% ya en 2010-11), el éxito deportivo
trae refuerzo medible (los campeones ganan +0.60 de fuerza top-11 a
delta+2 frente al −0.52 del resto del top-4), el grande descendido
MANTIENE la estructura sin la tele (−3.18 de delta al volver frente al
+0.03 del modesto — la inercia comercial sostiene la plantilla cuando
la élite se fue: la textura Atlético) y el modesto ascendido crece
+2.21 consolidando. En el juego la medición fue tajante: canal
comercial CERO absoluto (no existe rastro de patrocinio/merchandising),
la taquilla domina 3-4× sobre la TV, la reputación del slice 15 ya
deriva sola (rep = 0.5·S + 0.5·(memoria + bonus de título), halflife
2.5, devaluación 13 en la plata) con rango medido por arcos de carrera
(campeón +9.8, descendido-y-de-vuelta 13.8, hundiéndose en la plata
14.4) y el efecto estrella apenas mueve la medida deportiva (el crack
de 90 en el Numancia: str 52→54 — la señal estrella tenía que ser
separada). Ventana honesta cerrada: 5-15 unidades internas por jornada
(9-27 M€/temporada en términos de era). La fórmula implementada es la
candidata A del diseño, verificada exacta por el oráculo del harness:
commercialRound() = max(1, round((rep − 50) * 0.30 + n85 * 0.8 + n88 *
0.8)) — la reputación de reputationInfo() más el efecto estrella por
comparecencia (n85 jugadores con med>=85, n88 el exceso con med>=88),
suelo de 1 por construcción (el club hundido en la plata sigue vendiendo
camisetas), SIN factor de división explícito (la devaluación ya entra
por la reputación del slice 15 — doble conteo prohibido) y CERO ESTADO
NUEVO: derivación pura en cada jornada de liga, una línea de ledger
«Ingresos comerciales {tag}» junto a la TV en playLiga, fila i18n en
los 7 idiomas, nada que persistir ni migrar. Harness propio
tools/visual/smoke-economia-comercial.mjs — 24/24, 0 errores JS,
reproducible bit a bit entre corridas: exactitud del oráculo contra la
derivación viva 3/3 jornadas en la T0 de élite (11/jornada con rep
76.09, str 79, estrellas 3+1) recomputando tras cada jornada porque el
entrenamiento puede mover med intra-temporada (lección registrada),
posPrev del pack en T0 (Madrid pp=5), suelo exacto por cirugía (club
hundido cobrando exactamente 1), efecto estrella inmediato (+2/jornada
al firmar el crack de 90 con control negativo de la media 84 bit a
bit), save/load bit a bit con la gramática del harness de grabación, y
la arcada Atlético completa: el Madrid descendido ve caer el canal solo
a ×0.82 (11→9/jornada) mientras la TV se desploma a ×0.25 — la ratio
comercial/TV se INVIERTE de 0.46 a 1.50 en la plata, la marca sostiene
al grande cuando la élite se fue— y la vuelta en T+2 crece con la
memoria del título (9→13/jornada) normalizando la ratio a 0.54. La
verificación de superficie cierra el círculo: la línea «Ingresos
comerciales» se pinta con su signo en la vista de Caja. Regresiones del
área TODAS verdes sin adaptar oráculos: smoke-economia-segunda 25/25,
smoke-cesiones 43/43, smoke-cesiones-entrantes 56/56,
smoke-cesiones-usuario 64/64, smoke-cesiones-segunda 61/61,
smoke-cesiones-compra 64/64, smoke-cesiones-visibles 46/46,
smoke-invierno 50/50, smoke-mercado 51/51, smoke-yoyo 39/39,
smoke-permanencia-segunda 54/54, smoke-entretemporada 13/13,
smoke-entretemporada-multiple 28/28, smoke-entretemporada-ascensos
40/40, smoke-entretemporada-cantera 24/24, smoke-grabacion verde,
smoke-fuerza-jugada 23/23 y smoke-i18n-economia verde; npm test 18/18,
build y orphan-i18n limpios. HALLAZGO DE HIGIENE documentado, no del
slice: smoke-carrera (fuera de la batería mandada, añadido por área)
falla 29/30 en «presupuesto sin escalar correctamente: 1248 vs
esperado ×1.5» de forma PREEXISTENTE — verificado en HEAD con el motor
bit a bit idéntico (1248 con y sin el slice)— porque su oráculo de la
era del slice 4 lee la fuerza viva de DATA.teams cuando el diseño
cerrado del slice 19 manda que la economía se alimente del descriptor
estático de la composición («la escala comercial no es la medida
deportiva y el estadio no encoge con la plantilla»). El arreglo honesto
del oráculo exige reconstruir la cadena de composición (el descriptor
no comparece en DATA post-boot) y queda registrado como candidato de
higiene — precedente de casa: smoke-mediaflag documentado como
desactualizado en AGENTS.md.

 La opción de compra en las cesiones SALIENTES del
usuario quedó IMPLEMENTADA el 2026-12-14 con el slice 24 — la primera
pieza de la cola del relevo, la más invasiva documentada en §6 del
slice 21: canal de dinero hacia el usuario a través de la transición
más protección contra la herida pasiva. MEDICIÓN
(tools/visual/mide-cesiones-compra-saliente-real.py sobre pcf7.db en
la perspectiva del propietario — la pieza hermana del bloque A del
slice 21, que medía desde el receptor— +
tools/visual/mide-cesiones-compra-saliente.mjs sobre la evolution.js
viva, logs en artifacts/): la conversión joven existe a magnitud en
la dirección del juego (las cesiones de ≤23 de la era convierten al
7.1% en la bajada de división — la dirección exacta del usuario de
Primera, que cede a la bolsa de plata—, al 5.9% entre-no-primera y al
13.5% intra-primera), la frecuencia honesta es la del verano
excepcional (el 86% de los veranos-propietario con conversión tienen
exactamente UNA, el 11% dos), la herida es de futbolista y no de
precio (el convertido juega mediana 23 partidos por temporada en la
etapa en propiedad; los casos de la era en la dirección del juego:
Shawcross 20 United→Stoke 2007 —375 partidos en propiedad—, Ben Mee
22 City→Burnley 2011 —332—, Mikel San José 20 Liverpool→Athletic
2009 —279—: el propietario perdía al chico de verdad, y lo firmó en
el contrato de cesión) y el volumen de textura en La Liga es de 2.6
conversiones jóvenes por verano — mecanismo de cada verano en el
mundo, raro para cada club. En el mundo del juego: el precio
preacordado cae en el suelo 280 de la gramática plana en el 94.9% de
los casos — exactamente la textura de la era: la opción era modesta
PORQUE el chico no estaba probado—, la magnitud del canal es honesta
(un ejercicio al precio mediano equivale al 40.7% del presupuesto de
fichajes mediano del propietario — canal de magnitud cuando ocurre,
raro por construcción: el premio del verano excepcional, no un
goteo), la señal del que cuajó es el loanfx y no el gap de fuerza
(la bolsa de destinos es estructuralmente más débil que el cedido por
el filtro del slice 16 — el gap dispararía al 100%; la única señal
honesta es que los minutos le sentaron bien, y la evidencia de la era
dice lo mismo: el convertido JUEGA) y la regla medida reproduce la
era por construcción sin un solo parámetro ajustado a posteriori:
7.6% incondicional compuesto contra el 7.1% medido de la era en la
dirección de bajada. IMPLEMENTACIÓN minimalista de la casa, espejo
exacto de la gramática entrante del slice 21: la opción nace en la
oferta saliente congelada y visible (puerta hash |copts| al 50% por
identidad+año — la mitad seca de la casa—, precio marketPriceFlat(med
de HOY, semilla) con la gramática expuesta en la API de packboot —
cero réplicas en el motor—, y la cláusula comparece en la ventana
ANTES de aceptar: la protección es la decisión informada, no el
precio imposible — el usuario sabe exactamente a qué precio puede
perder a la perla si explota, y aceptar es firmar la cláusula a
sabiendas como se firmó el Shawcross de la era), la marca loanOpt
viaja en la decisión persistida S.loanOut → carry → desvío →
payload.userLoans (cero estado paralelo, save/load gratis, ausencia
en legados = cesión seca, migración cero), el ejercicio vive en la
transición de vuelta — el verano del fin del préstamo, el marco
medido de la era: el 86% de las conversiones arranca en 0-1 años—
(la entrada con loanOpt y loanfx +1 Y la puerta del destino hash
|optex| al 40%: el jugador NO se re-inyecta en la conciliación — la
absorción espejo de la compra entrante, fuera del input fuera de
mine— y la venta viaja en offseason.loanSales), el dinero aplica en
el arranque y nunca en la composición (suma al presupuesto de
fichajes Y entra en la caja por el ledger factual — espejo exacto y
simétrico de sign()—, con la línea visible en Caja con su signo
positivo y la noticia factual del diario con el precio en
presentación de época: el usuario se entera de todo, siempre) y no
ejercer es el default pasivo exacto — la vuelta de siempre sin una
coma tocada, el loanfx se aplica igual porque la temporada cedida
cuenta lo que contó. Harness propio
tools/visual/smoke-cesiones-compra-saliente.mjs — 49/49, 0 errores
JS, dos corridas con los valores de la pieza bit a bit (la caja
arrastrada varía entre corridas por el ruido de temporada
preexistente del motor — los resultados se simulan con Math.random;
la pieza en sí es exacta en cada corrida: la caja es career.money +
precio al euro en ambas, el presupuesto startBudget + precio, las
decisiones y los retornos idénticos): escaneo previo de semillas en
node eligiendo el arco (Real Zaragoza 2000/01 — Roberto Acuña copts
34 · fx +1 · optex 11 ejerce; Gary Sundgren copts 45 · fx −1 · optex
32 es el control «no cuajó» natural), la puerta |copts| exacta en la
ventana (la opción comparece en los candidatos que la pasan y ninguno
más), el precio congelado exacto contra la recomputación independiente
con hashStr *131 replicada, la cláusula visible antes de aceptar en
la superficie, la marca exacta en S.loanOut y horneada en el payload,
el bloque Cedidos mostrando la cláusula durante la cesión conservando
el texto honesto de la vuelta, el ejercicio exacto (Acuña se queda
en el Real Murcia por 280: fuera de la plantilla y de userLoans, una
sola venta en offseason.loanSales con su precio y su club factual,
caja y presupuesto exactos, línea de ledger factual con el importe,
noticia con el precio en época y la fila pintada con su signo en la
vista de Caja) y los tres controles negativos volviendo EXACTOS
contra la oráculo loanfx (Sundgren fx −1 — vuelve aunque el destino
querría—, el sintético con puerta optex fallida — vuelve porque el
destino no se mueve—, el sintético sin cláusula — el mundo pre-slice
bit a bit—), sin metadatos transitorios en los retornados (ni loanOpt
ni loanTo sobreviven la re-inyección), save/load bit a bit en los
cuatro momentos e i18n vivo de las cuatro cadenas en los 7 idiomas.
Lecciones registradas del propio harness: la oráculo de retorno
replica toPackShape y la career_phase del jugador real ES la del pack
original cuando existe — la cirugía de edad de la elegibilidad no la
toca (el harness hermano nunca lo veía porque Raúl es joven natural;
descubierto al desviar Sundgren 60 vs 66 y corregido recomputando la
fase desde el origen), y los nombres sintéticos de los controles
inyectados deben ser únicos — la colisión los hace indistinguibles en
la conciliación. Regresiones del área TODAS verdes sin adaptar
oráculos: smoke-cesiones 43/43, smoke-cesiones-entrantes 56/56,
smoke-cesiones-usuario 64/64 (su aceptador Raúl pasa la puerta copts
pero tiene fx −1 — la vuelta es bit a bit la de antes por
construcción; y la sublínea de la opción en el bloque Cedidos
conserva el literal «vuelve al final de la temporada»: la vuelta es
la norma, la opción la excepción — honesta y compatible con la
aserción del hermano), smoke-cesiones-segunda 61/61,
smoke-cesiones-compra 63/63 con la rama condicional verde (el conteo
total varía en uno según la presencia del Málaga en la élite compuesta
— artefacto de conteo del condicional ya documentado en el propio
harness, ambas rutas verdes), smoke-cesiones-visibles 46/46,
smoke-invierno 50/50, smoke-mercado 51/51, smoke-yoyo 39/39,
smoke-permanencia-segunda 54/54, smoke-entretemporada 13/13,
smoke-entretemporada-multiple 28/28, smoke-entretemporada-ascensos
40/40, smoke-entretemporada-cantera 24/24, smoke-grabacion verde,
smoke-fuerza-jugada 23/23, smoke-economia-segunda 25/25,
smoke-economia-comercial 24/24 y smoke-i18n-economia verde; npm test
18/18, build y orphan-i18n limpios.


 La conversión de las cesiones IA-IA de la composición
quedó IMPLEMENTADA el 2026-12-13 con el slice 25 — la textura de
verano invisible documentada en §6 del slice 21: el Eto'o/Hummels
del mundo interior, el desenlace específico que el mercado ordinario
no producía. MEDICIÓN (tools/visual/mide-cesiones-conversion-ia.mjs,
log final completo en artifacts/mide-cesiones-conversion-ia-finalmeasure.log,
reutilizando la sonda real del slice 24 sobre pcf7.db): la conversión
joven existe a magnitud en la era —13.5% intra-primera, 7.1% en la
bajada y 5.9% entre-no-primera; en el censo que toca La Liga, 2.6
conversiones por verano y 9.7% de las cesiones jóvenes—, el convertido
juega mediana 23 partidos en la etapa en propiedad (mecanismo de
futbolista, no papel) y la fuente no tiene columnas económicas: no hay
fee honesto que replicar. En la composición viva hay censo honesto —
8.3 cesiones IA-IA de verano por año con la cuarentena de un modesto y
8.6 con la de un grande— y el contrafactual pre-slice corregido deja la
conversión al destino en ruido o cero: 1/79 devoluciones (1.3%, una
venta incidental) en el arco Numancia y 0/83 (0%) en el arco Madrid,
frente a ventas a un tercero del 10.1-10.8% y re-cesiones del
11.4-12.0%. El mercado interior no mueve dinero real: solo mueve fichas
y packboot las tasa para noticias/volumen, así que la conversión honesta
tenía que ser movimiento real en la composición más precio informativo,
nunca contabilidad IA inventada. La puerta 8/10/12/14/16/18% medida
produce conversiones compuestas 5.1/7.6/7.5/8.8/8.5/13.4% en Numancia
y la 12/14/16% queda en 8.8/8.8/10.0% con la cuarentena del grande; el
valor implementado es el central 12%, cuya tasa nominal vive dentro del
rango medido de la era sin perseguir el ruido de una muestra hash de 80
devoluciones. En la primera década realiza una conversión cada verano o
dos —distribución Numancia 6 veranos sin ninguna, 2 con una y 2 con
dos— y la textura deportiva es correcta: rango mediano 2 en su
demarcación, el 100% de los convertidos entraría en once+rotación del
espejo del destino y el precio mediano cae en el suelo 280 porque el
chico no estaba probado cuando se pactó. IMPLEMENTACIÓN minimalista de
la casa, dentro de la transición ya existente y sin estado persistido:
ctx.loans registra ahora destino además de propietario (derivable como
todo el hilo), la conversión corre como primer acto del mercado
interior del verano del fin del préstamo —solo cesiones de verano,
destino distinto del propietario y jugador realmente de vuelta—, la
puerta es hash jugador+destino+año de la cesión |cnvia| al 12%, las
guardas posicionales del mercado protegen suelo del origen y hueco del
destino, el dorsal se reasigna con dorsalHonesto, el movimiento nace
con conversion: 1 y el convertido queda protegido contra reventa y
re-cesión solo en ese mismo mercado. Forma parte del mercado interior
de serie: un gancho que apaga o sustituye ctx.marketFn apaga/sustituye
la conversión completa, y un loanFn sustituto recibe convertedIds como
cuarto argumento opcional. En packboot las conversiones cuentan en
transfers.count/volume porque son ventas reales, salen del top
ordinario para no duplicarse y viajan en el payload pequeño
offseason.loanConversions (count + hasta dos individuales con precio
marketPriceFlat); league.js pinta la agregada y hasta dos individuales
con precio en presentación de época, y las dos cadenas viven en los 7
idiomas. Harness propio
tools/visual/smoke-cesiones-conversion-ia.mjs — 67/67 y 60/60, 0
errores JS, en las dos corridas finales posteriores a las aserciones
de superficie: la cohorte viva produjo 3 y 2 conversiones
respectivamente y cada convertido añade sus aserciones físicas, así
que el conteo varía con el censo de la corrida; ambas corridas son
exactas contra su propia oráculo viva. El escaneo previo de semillas
fija el arco Real Madrid usuario 2000/01 y el sujeto robusto Aldo
Duscher (Deportivo→Villarreal, puerta 6, conversión en 200/200
réplicas del estrés de digest), con Yago Yao (puerta 17) de control
negativo natural. Verificación pre-registrada entera: conversión solo
en el verano del fin del préstamo, count/top/precio exactos del
payload, contabilización como venta real sin duplicar el top ordinario,
presencia exactamente una vez en el índice ligero del destino, dorsal
honesto, protección contra reventa y re-cesión, unicidad del mundo,
control negativo sin puerta intacto, noticias en estado Y pintadas en
la superficie real del diario, save/load bit a bit, determinismo node
bit a bit e i18n vivo. Lección registrada importante del instrumento:
el runtime compacto guarda el qid dentro de id, no en un campo qid —
la primera versión del medidor dejaba mine vacío, los jugadores reales
del usuario seguían indebidamente en la composición manual y no
alimentaban bannedIds del invierno; todas las cifras del diseño se
corrigieron con la extracción exacta de evolvePack y el contrafactual
pre-slice se reconstruyó con puerta 0/ganchos sin mantener una copia
vieja del motor. Lección de calibración: no perseguir el ruido de la
muestra hash de una década subiendo la puerta nominal — el 18% llegaba
al 13.4% realizado y convertía casi todos los veranos, venta encubierta
más que desenlace minoritario del préstamo. Regresiones del área TODAS
verdes sin adaptar oráculos: smoke-cesiones 43/43,
smoke-cesiones-entrantes 56/56, smoke-cesiones-usuario 64/64,
smoke-cesiones-segunda 61/61, smoke-cesiones-compra 63/63 con la rama
condicional verde (su artefacto de conteo documentado sigue intacto),
smoke-cesiones-compra-saliente 49/49, smoke-cesiones-visibles 46/46,
smoke-invierno 50/50, smoke-mercado 51/51, smoke-yoyo 39/39,
smoke-permanencia-segunda 54/54, smoke-entretemporada 13/13,
smoke-entretemporada-multiple 28/28, smoke-entretemporada-ascensos
40/40, smoke-entretemporada-cantera 24/24, smoke-grabacion verde,
smoke-fuerza-jugada 23/23, smoke-economia-segunda 25/25,
smoke-economia-comercial 24/24 y smoke-i18n-economia verde; npm test
18/18, build y orphan-i18n limpios.

 La evolución de los cedidos por el rendimiento visible —la primera
candidata de la cola del relevo del slice 25, documentada como medible
en §6 del slice 22— quedó MEDIDA Y DESCARTADA el 2026-12-13 sin tocar
motor, con instrumento versionado
tools/visual/mide-cesiones-rendimiento.mjs (log íntegro en
artifacts/mide-cesiones-rendimiento.log; sonda real
tools/visual/mide-cesiones-rendimiento-real.py sobre pcf7.db, 41260
cesiones jóvenes de una temporada). La evidencia de la era dice que los
minutos SÍ predicen el desenlace (39%→56% en primera al año siguiente
de la banda 0-5 a la 25+) pero los goles casi no añaden (55-56%→58%
dentro de la misma banda de partidos); y el mundo del juego sentencia
la pieza por tres lados: el censo visible es minoritario por
construcción (los destinos de Primera son la otra división; solo la
plata y el borde del ascenso del destino dan visibilidad), el proxy de
minutos no existe (el filtro de encaje de la ventana hornea el encaje
en la aceptación: rango 1º del espejo siempre, 36/36 en el barrido de
robustez — tautología, no medición) y la señal de goles es ruido con el
signo perverso (el digest de la casa castiga con −1 al 39-48% al
mediocentro fuerte cedido al club débil que cuajó, porque la atribución
es ciega al uso; marginal −1 21.6%/0 69.3%/+1 8.9%/+2 0.3% contra la
banda de la era +1 30%/0 50%/−1 20%). El hash loanfx del slice 16 es el
modelo honesto también para las visibles: marginaliza exactamente lo
que el juego no puede observar. Sobrevive el uso narrativo de la
cosecha —los goles son verdad de la ficción aunque sean ruido para
evolucionar—, que es territorio app.js de la sesión de pantallas y no
se toca desde el tronco. Lección registrada: el digest de rendimiento
de la casa no es una señal universalmente sana — está calibrado para el
contexto de la composición (jugadores en su club, distribución de
medias de la liga) y transportado fuera de contexto produce veredictos
perversos; medir el signo en el contexto nuevo antes de reusar una
gramática. En la misma tanda, HIGIENE de smoke-carrera saldada —la
deuda documentada desde el slice 23—: el oráculo del presupuesto
escalado se reconstruye contra el descriptor estático de la composición
(leído del pack semilla en node, exactamente la resolución de descMap:
entry.teams primero, pack.segunda de red) y no contra la fuerza viva de
DATA.teams, cumpliendo el diseño cerrado del slice 19 («la escala
comercial no es la medida deportiva»). El temor registrado de que
exigiera recomponer la cadena de composición se disuelve: el descriptor
se congela en la semilla por construcción y es una constante de la
carrera. Verificado baseline 29/30 con el único FAIL documentado (1248
del motor contra 1296 del oráculo viejo) y cadena exacta reconstruida:
Madrid descriptor 79 → base 832 → ×1.5 campeón = 1248, el valor que el
derive produce. smoke-carrera vuelve a la batería del tronco. En la misma tanda, HIGIENE del diario descubierta por la
propia batería y cerrada con medición: smoke-entretemporada-multiple
empezó a fallar en la frontera (26/28 y 27/28 en el árbol, 28/28 en otra
corrida — flaky por censo vivo) con las noticias de debut de cantera del
slice 2 ausentes. La mecánica: el tope del diario es de la integración
original del motor (40 entradas, dimensionado para el verano quieto de
entonces) y los slices 10-25 llenaron el arranque de textura honesta —
censo estático de bloques 6..65 noticias por verano y medición viva con
sonda del propio harness sobre el arco Madrid de doble temporada:
total=50 en el arranque de la T+2 medida (staff 9, traspasos 4,
conversiones 3, debuts 3+3+1, movimientos 2, el resto brotes/desenlaces/
contratos). Las noticias se siembran por unshift y el diario conserva
las últimas 40: los hitos de cantera, que el diseño manda anunciar uno a
uno y se siembran de los primeros, caían truncados exactamente en los
veranos ricos. Discriminación honesta de causa: el trabajo paralelo de
nombres no puede cambiar el VOLUMEN (verificado cero addNews en sus
hunks) — la regresión de frontera es del propio tronco. Fix minimalista
en league.js: tope 80 (cubre el peor verano honesto medido con margen;
la ventana rodante acotada y la pinta con scroll no cambian, y los
arcos con menos de 40 noticias son bit a bit idénticos). Verificado:
28/28 en la primera corrida post-fix y la familia entretemporada
re-corrida. Lección operativa registrada: al montar el worktree prístino
de verificación el vite propio no arrancó (vite.config.ts importa vitest
— sin node_modules no hay config) y el puerto elegido resultó estar
ocupado por un zombi vite preexistente del árbol principal: las dos
primeras corridas «en HEAD» fueron en realidad contra el árbol vivo.
Detectado porque la sonda midió 50 noticias con un código que debía
capear a 40 — la contradicción destapó al zombi. Antes de fiar una
verificación de worktree, comprobar el código servido con curl directo
(una línea del fichero cambiado basta).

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
