/* =========================================================================
   STAFFTREE — catálogo del árbol de aprendizajes de empleados (línea
   «sistema de empleados con árbol de aprendizajes», F1 2026-12-16; contrato
   en docs/PENDIENTE-EMPLEADOS §E1). Estático, versionado y separado del
   save: el estado vivo (knowledge/research/history) viaja en el empleado.

   Contenido del catálogo en F1:
   · FX_ATTR — qué característica alimenta cada efecto (es dato de diseño;
     staff.js lo consume de aquí, no hay copia duplicada).
   · CONSUMER_OF_FX — el consumidor real de cada fx cableado (tabla B3 del
     documento: verificado línea a línea en league.js). Un fx sin entrada
     aquí es HUÉRFANO: no genera nodo compat ni puede aparecer en effects.
   · Capa 1 — nodos compat `legacy.<role>.<spec>`: generados PROGRAMÁTICAMENTE
     desde STAFFDEF para cada rol activo/open y cada spec con consumidor,
     con el mismo fx key, scaling legacyAttr sobre la misma característica
     y magnitud 1.0. Son el puente bit a bit de la migración effect-neutral.
     No se ofrecen para investigar: solo existen como legado migrado.
   · Primeros nodos reales investigables (tier fundamentos) de los tres
     roles piloto de F1: secretario, fisioterapeuta y ojeador. Reusan fx
     keys ya cableados — ningún nodo existe sin consumidor real.
   · validate(): referencias, ciclos, exclusividades, effects con consumer/
     capGroup conocidos. Lo ejecutan los tests (tests/staffTree.test.ts) y
     staff.js al arrancar.
   ========================================================================= */
(function () {
  /* Qué característica alimenta cada efecto (tabla explícita). Vive aquí
     desde F1: es dato de catálogo — la misma tabla que alimentaba el fxOf
     del sistema anterior, necesaria para que los nodos compat escalen sobre
     EXACTAMENTE la misma característica (preservación bit a bit). */
  const FX_ATTR = {
    informes_rapidos: 'investigacion', mejores_condiciones: 'negociacion',
    condiciones_renovacion: 'negociacion',
    informes_precisos: 'analisis', hallazgos: 'descubrimiento',
    info_rival: 'observacion', entreno_plus: 'entrenamiento',
    moral_plus: 'motivacion', variantes: 'asistencia_tactica',
    lesiones_precisas: 'diagnostico', gestion_medica: 'evaluacion',
    menos_lesiones: 'prevencion', musculares_cortas: 'seguimiento',
    gastos_menores: 'control_gastos', inversiones_rentables: 'inversiones',
    credito_mejor: 'financiacion', prevision: 'planificacion',
    red_eficiente: 'organizacion', mercado_raro: 'deteccion',
    jovenes_mercado: 'evaluacion', medias_precisas: 'evaluacion',
    resistencia_plus: 'resistencia', fuerza_plus: 'fuerza',
    velocidad_plus: 'velocidad', forma_recupera: 'recuperacion',
    fisico_equilibrado: 'resistencia',
    fichajes_mas_baratos: 'negociacion', alertas_plantilla: 'planificacion',
    coherencia: 'evaluacion',
    estadio_mejor: 'organizacion', mantenimiento_barato: 'recursos', obras_eficientes: 'planificacion',
    por_reflejos: 'reflejos', por_aereo: 'juego_aereo', por_colocacion: 'colocacion',
    por_pies: 'tecnica', debilidades_rival: 'debilidades',
    coord_tecnica: 'organizacion', coord_equipos: 'organizacion', coord_seguimiento: 'seguimiento_juvenil',
    juv_tecnica: 'tecnica', juv_tactica: 'tactica', juv_fisica: 'desarrollo', juv_equilibrada: 'desarrollo',
    fisio_rapida: 'recuperacion', fisio_muscular: 'tratamiento',
    fisio_articular: 'rehabilitacion', fisio_avanzada: 'rehabilitacion',
    graves_menores: 'rehabilitacion', articular_plus: 'seguimiento',
    control_cargas: 'prevencion', prevencion_muscular: 'prevencion',
    prevencion_articular: 'prevencion',
    rehab_articular: 'rehabilitacion', rehab_grave: 'rehabilitacion',
    sc_primera: 'conocimiento', sc_inferiores: 'deteccion',
    sc_promesas: 'evaluacion_potencial', sc_veteranos: 'evaluacion_tecnica',
    sc_europa: 'conocimiento_int', sc_sudamerica: 'oportunidades',
    sc_africa: 'investigacion', sc_asia: 'evaluacion',
    cantera_desconocidos: 'deteccion', potencial_preciso: 'evaluacion_potencial',
    potencial_mercado: 'proyeccion',
    portero_metodo: 'tecnica', portero_po: 'reflejos',
    portero_pies: 'tecnica', portero_consistencia: 'colocacion',
    /* F3.5 — las claves unificadas de las dos fusiones nuevas y las claves
       de formación por dimensión. OJO: filial_tecnica NO tiene entrada a
       propósito — en el sistema anterior no tenía entrada en esta tabla y
       el fx caía al fallback attrs[0] del rol (organizacion_cantera); la
       migración replica exactamente esa resolución, igual que el hallazgo
       de filial_evolucion en F1.1 */
    juvenil_metodo: 'desarrollo', coord_estructura: 'organizacion',
    juvenil_tecnica: 'tecnica', juvenil_fisica: 'desarrollo',
    adaptacion_posicional: 'tactica',
    /* F5.1 — la familia del primer entrenador técnico: el método general
       del pase y sus tres especializaciones por perfil de jugador. Cada
       clave alimenta la característica del oficio que la trabaja — la misma
       que elige la especie de nacimiento del profesional */
    pase_metodo: 'entrenamiento', pase_circulacion: 'tecnica',
    pase_distribucion: 'tactica', pase_vertical: 'vision',
    /* F5.2 — la familia del entrenador de entradas: el método general y
       las tres especializaciones por perfil. Cada clave alimenta la
       característica del oficio que la trabaja: la contención es oficio
       táctico, la entrada agresiva técnica del pie y el cuerpo, la
       anticipación lectura del juego */
    entradas_metodo: 'entrenamiento', entradas_posicional: 'tactica',
    entradas_agresivo: 'tecnica', entradas_anticipacion: 'vision',
    /* F5.3 — la familia del entrenador de remate: el método general y las
       tres especializaciones por perfil. Cada clave alimenta la
       característica del oficio que la trabaja: el instinto de área es
       lectura del rebote, el juego aéreo técnica de golpeo de cabeza y el
       movimiento sin balón lectura táctica de la llegada */
    remate_metodo: 'entrenamiento', remate_cazador: 'vision',
    remate_aereo: 'tecnica', remate_movimientos: 'tactica',
    /* F5.4 — la familia del entrenador de regate: el método general y las
       tres especializaciones por perfil. Cada clave alimenta la
       característica del oficio que la trabaja: el uno contra uno es
       dominio técnico del cuero, la conducción interior es lectura
       táctica del cuándo conducir y cuándo soltar, y el espacio reducido
       es ver el hueco antes de recibir */
    regate_metodo: 'entrenamiento', regate_desequilibrante: 'tecnica',
    regate_conductor: 'tactica', regate_reducidos: 'vision',
    /* F5.5 — la familia del entrenador de tiro: el método general y las
       tres especializaciones. Cada clave alimenta la característica del
       oficio que la trabaja: el tiro lejano es potencia de golpeo, la
       colocación es leer al portero y elegir la escuadra (la selección
       de tiro del doc 05) y el balón parado es la técnica del golpeo
       franco repetido hasta la automatización */
    tiro_metodo: 'entrenamiento', tiro_lejana: 'fuerza',
    tiro_precision: 'vision', tiro_parado: 'tecnica',
    /* F5.6 — la familia del psicólogo deportivo: el método de intervención
       y las tres especializaciones. Cada clave alimenta la característica
       del oficio que la trabaja: la entrevista es comunicación, la
       resiliencia es la motivación de la recuperación anímica, la
       integración del grupo es empatía y el trabajo de la presión empieza
       por observar la grieta de cada jugador */
    psico_metodo: 'comunicacion', psico_resiliencia: 'motivacion',
    psico_cohesion: 'empatia', psico_presion: 'observacion',
    /* F5.7 — la familia del asistente: la profundidad de consejo en cada
       familia de detectores y en el método transversal. Sus fx no tocan
       NINGÚN número del motor — alimentan la cobertura, la antelación y
       la finura del generador de consejos (adviceScan) */
    asist_metodo: 'comunicacion', asist_vestuario: 'observacion',
    asist_plantilla: 'analisis', asist_economia: 'analisis',
    asist_relaciones: 'comunicacion', asist_planificacion: 'planificacion',
    asist_crisis: 'observacion',
    /* F3.6 — la familia del asesor del segundo entrenador: la profundidad
       investigada en cada área del catálogo táctico y en la inteligencia
       táctica transversal. Su consumidor es la derivación documentada del
       nivel del asesor y la extensión de cobertura por área en seedTacPro
       (app.js) — nunca multiplicadores de partido */
    asesor_metodo: 'asistencia_tactica', asesor_ofensiva: 'asistencia_tactica',
    asesor_defensiva: 'asistencia_tactica', asesor_analisis: 'observacion',
    asesor_desarrollo: 'entrenamiento',
    /* Factory F2-5 (spec f2-prensa): las tres especies del director de
       comunicación — cada una alimenta la característica del oficio que
       la trabaja: las relaciones públicas viven de la red de contactos,
       la comunicación institucional de la imagen cuidada del club y la
       gestión de crisis de la cabeza fría del gabinete */
    com_publicas: 'relaciones', com_institucional: 'imagen',
    com_crisis: 'crisis'
  };

  /* El consumidor REAL de cada fx cableado (docs/PENDIENTE-EMPLEADOS §B3,
     verificado línea a línea en league.js). Los nombres son las funciones
     reales del motor que leen el efecto — el contrato conceptual del doc 01
     mapeado al repositorio. Un fx sin entrada aquí es huérfano: el sistema
     anterior lo producía pero nada lo consumía, así que la migración lo
     documenta en legacy.untranslated en vez de inventarle efecto. */
  const CONSUMER_OF_FX = {
    fichajes_mas_baratos: 'transferPrice',
    mejores_condiciones: 'transferPrice',
    condiciones_renovacion: 'renewalInfo',
    red_eficiente: 'visibleTransfers', jovenes_mercado: 'visibleTransfers',
    mercado_raro: 'visibleTransfers', hallazgos: 'visibleTransfers',
    sc_primera: 'visibleTransfers', sc_inferiores: 'visibleTransfers',
    sc_promesas: 'visibleTransfers', sc_veteranos: 'visibleTransfers',
    sc_europa: 'visibleTransfers', sc_sudamerica: 'visibleTransfers',
    sc_africa: 'visibleTransfers', sc_asia: 'visibleTransfers',
    cantera_desconocidos: 'visibleTransfers',
    medias_precisas: 'scoutSpread', informes_precisos: 'scoutSpread',
    informes_rapidos: 'scoutSpread',
    potencial_mercado: 'potReadEntry', potencial_preciso: 'potReadYouth',
    debilidades_rival: 'rivalSpread', info_rival: 'rivalSpread',
    por_reflejos: 'trainWeek', por_aereo: 'trainWeek',
    por_colocacion: 'trainWeek', por_pies: 'trainWeek',
    filial_evolucion: 'trainWeek',
    coord_tecnica: 'trainWeek', coord_equipos: 'trainWeek', coord_seguimiento: 'trainWeek',
    juv_tecnica: 'promote', juv_tactica: 'promote',
    juv_fisica: 'promote', juv_equilibrada: 'promote',
    /* F3.5 — claves unificadas de las fusiones y formación por dimensión.
       filial_tecnica deja de ser huérfana: el desarrollo técnico de los
       jóvenes es un consumidor REAL medible (las dimensiones técnicas
       PA/AG/TI de los sub-21 en trainWeek) — el mismo precedente que
       menos_lesiones en F3.3 */
    filial_tecnica: 'trainWeek',
    coord_estructura: 'trainWeek',
    juvenil_metodo: 'promote',
    juvenil_tecnica: 'trainWeek', juvenil_fisica: 'trainWeek',
    adaptacion_posicional: 'trainWeek',
    /* F5.1 — el consumidor directo del entrenador de pase es trainWeek:
       la categoría PA existe desde siempre y alimenta la media vía TRAIN_W */
    pase_metodo: 'trainWeek', pase_circulacion: 'trainWeek',
    pase_distribucion: 'trainWeek', pase_vertical: 'trainWeek',
    /* F5.2 — el consumidor directo del entrenador de entradas es trainWeek:
       la categoría EN existe desde siempre (la más pesada de la zaga en
       TRAIN_W) y alimenta la media */
    entradas_metodo: 'trainWeek', entradas_posicional: 'trainWeek',
    entradas_agresivo: 'trainWeek', entradas_anticipacion: 'trainWeek',
    /* F5.3 — el consumidor directo del entrenador de remate es trainWeek:
       la categoría FE existe desde siempre (la más pesada de la delantera
       en TRAIN_W, 1.0) y alimenta la media */
    remate_metodo: 'trainWeek', remate_cazador: 'trainWeek',
    remate_aereo: 'trainWeek', remate_movimientos: 'trainWeek',
    /* F5.4 — el consumidor directo del entrenador de regate es trainWeek:
       la categoría AG existe desde siempre — la más cruzada de TRAIN_W
       (MED 0.7, DEL 0.6, la única dimensión técnica que pesa alto en las
       dos líneas de ataque) — y alimenta la media */
    regate_metodo: 'trainWeek', regate_desequilibrante: 'trainWeek',
    regate_conductor: 'trainWeek', regate_reducidos: 'trainWeek',
    /* F5.5 — el consumidor directo del entrenador de tiro es trainWeek:
       la categoría TI existe desde siempre (DEL 0.6 / MED 0.4 en
       TRAIN_W), alimenta la media y decide además la puntería real de
       los penaltis de las eliminatorias — la cadena mecánica honesta
       del balón parado documentada en el alta */
    tiro_metodo: 'trainWeek', tiro_lejana: 'trainWeek',
    tiro_precision: 'trainWeek', tiro_parado: 'trainWeek',
    /* F5.6 — el consumidor directo del psicólogo es afterMatch: la moral
       se mueve ahí (resultado, prensa y desconexión del no titular) y el
       trabajo semanal del psicólogo se inserta en esa misma cadencia,
       exactamente como la recuperación de forma del preparador — los
       partidos son la unidad de tiempo del motor */
    psico_metodo: 'afterMatch', psico_resiliencia: 'afterMatch',
    psico_cohesion: 'afterMatch', psico_presion: 'afterMatch',
    /* F5.7 — el consumidor directo del asistente es adviceScan: el
       generador de consejos que corre al pasar la jornada de liga, lee
       hechos existentes (minutos, contratos, moral, forma, economía,
       cantera, calendario, contratos del propio cuerpo técnico) y los
       publica ordenados por relevancia sin inventar datos ni decidir
       por el mánager */
    asist_metodo: 'adviceScan', asist_vestuario: 'adviceScan',
    asist_plantilla: 'adviceScan', asist_economia: 'adviceScan',
    asist_relaciones: 'adviceScan', asist_planificacion: 'adviceScan',
    asist_crisis: 'adviceScan',
    fisio_rapida: 'scopedRecovery', fisio_muscular: 'scopedRecovery',
    fisio_articular: 'scopedRecovery', fisio_avanzada: 'scopedRecovery',
    graves_menores: 'scopedRecovery', articular_plus: 'scopedRecovery',
    menos_lesiones: 'injuryChance', control_cargas: 'injuryChance',
    prevencion_muscular: 'injuryPrevention', prevencion_articular: 'injuryPrevention',
    rehab_articular: 'scopedRecovery', rehab_grave: 'scopedRecovery',
    portero_metodo: 'trainWeek', portero_po: 'trainWeek',
    portero_pies: 'trainWeek', portero_consistencia: 'keeperFormMul',
    gastos_menores: 'weeklyWages',
    obras_eficientes: 'buyUpgrade',
    /* F-14 — el recinto: las dos especies huérfanas del instalaciones
       por fin con consumidor honesto (spec estadio, tabla «rol, nivel,
       efecto»): las instalaciones que rinden mejor su nivel pesan en la
       demanda del aforo y frenan el desgaste del césped (gateEstimate /
       stadiumWeek), y la optimización de recursos abarata la renovación
       y el mantenimiento del recinto (stadiumCatalog). La gestión de
       obras sigue anclada en buyUpgrade, que ahora también devora la
       duración y la merma de la obra. */
    estadio_mejor: 'gateEstimate', mantenimiento_barato: 'stadiumCatalog',
    /* F3.6 — la familia del asesor: el consumidor real es seedTacPro
       (app.js), la siembra de la pizarra que deriva el nivel del asesor
       de la profundidad del árbol y extiende la cobertura por área —
       contrato T2 intacto (mismas áreas, mismas puertas), medido con
       advisorAudit en la sección P del harness */
    asesor_metodo: 'seedTacPro', asesor_ofensiva: 'seedTacPro',
    asesor_defensiva: 'seedTacPro', asesor_analisis: 'seedTacPro',
    asesor_desarrollo: 'seedTacPro',
    /* F3.7 — las cinco especies del preparador y las dos del médico
       cableadas por fin (matriz C-ANX, cierre de la mayor deuda de
       huérfanos del sistema viejo — discrepancia §D-14). Los puentes de
       nivel mueren en la misma tanda: el ritmo de entrenamiento y la
       recuperación de forma ya no leen level('preparador'), la aceleración
       médica general ya no lee level('medico') — sus efectos nacen del
       conocimiento del profesional, con la calibración documentada en
       league.js. musculares_cortas se suma a la familia muscular de
       scopedRecovery dentro del mismo tope 0.5 — la gramática de siempre:
       personas distintas trabajando la misma baja suman, con techo. */
    fisico_equilibrado: 'trainWeek',
    velocidad_plus: 'trainWeek', fuerza_plus: 'trainWeek',
    resistencia_plus: 'enduranceFormMul', forma_recupera: 'formRecovery',
    gestion_medica: 'injuriesWeek', musculares_cortas: 'scopedRecovery',
    /* Factory F-09 (spec finanzas): la banca del club en Caja — el
       financiero negocia las condiciones del crédito (interés) y de la
       inversión a plazo (rendimiento) en loanTerms/invTerms y estrecha
       la horquilla de la previsión de caja en cashForecast (los tres FX
       huérfanos del rol por fin con consumidor honesto). */
    credito_mejor: 'loanTerms', inversiones_rentables: 'invTerms',
    prevision: 'cashForecast',
    /* Factory F2-5 (spec f2-prensa): las tres especies del director de
       comunicación dejan de ser huérfanas — su consumidor real es
       pressMatch y su órbita en league.js: la gestión de crisis enfría
       la subida del termómetro mediático, la comunicación institucional
       filtra el peaje que la junta paga por la crisis y por las
       bravatas fallidas de la rueda de prensa, y las relaciones
       públicas amortiguan la deserción de la grada en las malas. El
       juicio de la rueda delegada lee la BANDA del empleado
       (feedLevel), como todo consejo de empleado — no es un fx. */
    com_publicas: 'pressMatch', com_institucional: 'pressMatch',
    com_crisis: 'pressMatch'
  };

  /* Consumidores conocidos del motor (validador). Son las funciones reales
     que leen fx — las de league.js y, desde F3.6, seedTacPro de app.js: la
     siembra de la pizarra táctica que deriva el nivel del asesor y la
     extensión de cobertura de las claves asesor_* (el asesor es consumidor
     de efectos como cualquier otro — no vive en league.js porque la
     pizarra es territorio del puente app/tacpro). Ampliar aquí es el paso
     1 del contrato de extensibilidad del doc 01. */
  const CONSUMERS = ['transferPrice', 'visibleTransfers', 'scoutSpread', 'potReadEntry',
    'potReadYouth', 'rivalSpread', 'trainWeek', 'promote', 'scopedRecovery',
    'weeklyWages', 'buyUpgrade', 'renewalInfo', 'injuryChance', 'injuryPrevention',
    'keeperFormMul', 'seedTacPro',
    /* F3.7 — los tres consumidores nuevos del preparador/médico, los dos
       primeros extraídos como funciones exportadas de league.js para la
       verificación determinista (patrón injuryChance/keeperFormMul):
       enduranceFormMul mitiga el coste de forma del partido, formRecovery
       es la recuperación semanal de los no titulares e injuriesWeek la
       aceleración médica general de las bajas */
    'enduranceFormMul', 'formRecovery', 'injuriesWeek',
    /* F5.6 — el consumidor del psicólogo deportivo: la dinámica de moral
       vive en afterMatch (el reparto por resultado, la nota de prensa y
       la desconexión del no titular) — la moral misma alimenta
       userStrength y el score() de la alineación automática */
    'afterMatch',
    /* F5.7 — el consumidor del asistente: el generador de consejos de
       league.js. Es el primer consumidor de la línea que no altera un
       solo número del motor: su efecto medible es la cobertura, la
       antelación y la finura de la lectura de hechos, publicada en el
       panel de noticias con memoria de deduplicación */
    'adviceScan',
    /* F-09 — los consumidores de la banca del club (spec finanzas): las
       condiciones del crédito y de la inversión a plazo se negocian en
       loanTerms/invTerms de league.js y la horquilla de la banda de
       previsión se estrecha en cashForecast */
    'loanTerms', 'invTerms', 'cashForecast',
    /* F-14 — los consumidores del recinto (spec estadio): el appeal de
       las mejoras lo lee gateEstimate y el coste de renovación/
       mantenimiento lo rebaja el propio catálogo de obras */
    'gateEstimate', 'stadiumCatalog',
    /* F2-5 — el consumidor del gabinete de prensa (spec f2-prensa): el
       pulso mediático de la jornada vive en pressMatch de league.js —
       titular, termómetro, crisis y ánimo de la grada, más la órbita de
       la rueda de prensa que la alimenta */
    'pressMatch'];

  /* Grupos de cap conocidos. La regla anti-exploit vigente: mismo fx key no
     se apila — manda el máximo; la combinación ENTRE claves la hace el
     consumidor con su propio tope (p. ej. scopedRecovery combina familias
     con tope 0.5, ya implementado). El capGroup documenta la familia de
     techo a la que pertenece cada efecto. */
  const CAPGROUPS = ['fichajes-precio', 'scouting-cobertura', 'scouting-precision',
    'scouting-potencial', 'rival-info', 'porteros-entreno', 'cantera-progresion',
    'juvenil-debut', 'recuperacion', 'economia-gastos', 'obras', 'renovaciones-sueldo',
    'prevencion-general', 'prevencion-familias', 'control-cargas',
    'porteros-consistencia', 'asesor-nivel',
    /* F5.1 — la familia de techo de los entrenadores técnicos: dentro de
       cada jugador las claves del especialista suman solo hasta el tope
       compartido del consumidor (1 antes del coeficiente); como un jugador
       entrena UNA sola categoría por semana, dos técnicos de categorías
       distintas jamás se apilan en el mismo trabajo */
    'tecnicos-entreno',
    /* F3.7 — las familias de techo del preparador y el médico: el ritmo de
       entrenamiento, las capacidades por dimensión, la mitigación del
       desgaste de forma, la recuperación de forma y la gestión médica
       general tienen cada uno su coeficiente acotado en su consumidor */
    'prep-ritmo', 'prep-capacidades', 'prep-resistencia', 'prep-forma',
    'medicina-gestion',
    /* F5.6 — las familias del psicólogo deportivo: cada clave tiene su
       propia superficie acotada dentro de afterMatch (recuperación
       semanal, mitigación de la derrota, integración del no titular y
       copa ante la crítica individual) y ninguna comparte techo con las
       demás — son trabajos distintos sobre términos distintos, como las
       familias del preparador en F3.7 */
    'psico-recuperacion', 'psico-resiliencia', 'psico-cohesion', 'psico-presion',
    /* F5.7 — las familias del asistente: cada clave gobierna los
       umbrales de su propia familia de detectores en adviceScan y
       ninguna comparte techo con las demás — leer el vestuario, cruzar
       la plantilla, vigilar la economía, llevar los contratos del
       cuerpo técnico, planificar el calendario, detectar la crisis y
       cruzar la cantera son lecturas distintas sobre hechos distintos */
    'asist-metodo', 'asist-vestuario', 'asist-plantilla', 'asist-economia',
    'asist-relaciones', 'asist-planificacion', 'asist-crisis',
    /* F-09 — la banca del club: cada producto financiero tiene su propio
       techo de condición dentro de su consumidor (loanTerms/invTerms/
       cashForecast) */
    'economia-credito', 'economia-inversion', 'economia-prevision',
    /* F2-5 — las tres superficies del gabinete de prensa (spec f2-prensa):
       la gestión de crisis enfría la subida del termómetro, la
       comunicación institucional filtra el peaje del palco y las
       relaciones públicas amortiguan la deserción de la grada — cada
       clave amortigua un término distinto de pressMatch, como las
       familias del psicólogo en afterMatch */
    'com-crisis', 'com-institucional', 'com-publicas',
    /* F-14 — las familias del recinto: el atractivo que el encargado le
       saca a las mejoras y la rebaja que consigue en la conservación
       son trabajos distintos con techos distintos */
    'estadio-rendimiento', 'estadio-mantenimiento'];
  const CAPGROUP_OF_FX = {
    fichajes_mas_baratos: 'fichajes-precio', mejores_condiciones: 'fichajes-precio',
    condiciones_renovacion: 'renovaciones-sueldo',
    red_eficiente: 'scouting-cobertura', jovenes_mercado: 'scouting-cobertura',
    mercado_raro: 'scouting-cobertura', hallazgos: 'scouting-cobertura',
    sc_primera: 'scouting-cobertura', sc_inferiores: 'scouting-cobertura',
    sc_promesas: 'scouting-cobertura', sc_veteranos: 'scouting-cobertura',
    sc_europa: 'scouting-cobertura', sc_sudamerica: 'scouting-cobertura',
    sc_africa: 'scouting-cobertura', sc_asia: 'scouting-cobertura',
    cantera_desconocidos: 'scouting-cobertura',
    medias_precisas: 'scouting-precision', informes_precisos: 'scouting-precision',
    informes_rapidos: 'scouting-precision',
    potencial_mercado: 'scouting-potencial', potencial_preciso: 'scouting-potencial',
    debilidades_rival: 'rival-info', info_rival: 'rival-info',
    por_reflejos: 'porteros-entreno', por_aereo: 'porteros-entreno',
    por_colocacion: 'porteros-entreno', por_pies: 'porteros-entreno',
    filial_evolucion: 'cantera-progresion',
    coord_tecnica: 'cantera-progresion', coord_equipos: 'cantera-progresion',
    coord_seguimiento: 'cantera-progresion',
    juv_tecnica: 'juvenil-debut', juv_tactica: 'juvenil-debut',
    juv_fisica: 'juvenil-debut', juv_equilibrada: 'juvenil-debut',
    /* F3.5 — la progresión sub-21 es UNA familia de techo compartido: el
       consumidor trainWeek compone todos sus términos aditivamente dentro
       del tope combinado documentado 0.8 (league.js) */
    filial_tecnica: 'cantera-progresion', coord_estructura: 'cantera-progresion',
    juvenil_metodo: 'juvenil-debut',
    juvenil_tecnica: 'cantera-progresion', juvenil_fisica: 'cantera-progresion',
    adaptacion_posicional: 'cantera-progresion',
    /* F5.1 — las cuatro claves del entrenador de pase comparten el techo
       por jugador documentado en trainWeek: trabajo distinto que sí puede
       sumar cobertura/profundidad, nunca por encima del tope */
    pase_metodo: 'tecnicos-entreno', pase_circulacion: 'tecnicos-entreno',
    pase_distribucion: 'tecnicos-entreno', pase_vertical: 'tecnicos-entreno',
    /* F5.2 — las cuatro claves del entrenador de entradas en la misma
       familia de techo compartido: un jugador entrena UNA categoría por
       semana, así que un técnico de otra categoría jamás compite por el
       mismo trabajo y el cap familiar queda garantizado estructuralmente */
    entradas_metodo: 'tecnicos-entreno', entradas_posicional: 'tecnicos-entreno',
    entradas_agresivo: 'tecnicos-entreno', entradas_anticipacion: 'tecnicos-entreno',
    /* F5.3 — las cuatro claves del entrenador de remate en la misma familia
       de techo compartido: un jugador entrena UNA categoría por semana, así
       que el técnico del remate jamás compite con el de pase o el de
       entradas por el mismo trabajo — el cap familiar queda garantizado
       estructuralmente */
    remate_metodo: 'tecnicos-entreno', remate_cazador: 'tecnicos-entreno',
    remate_aereo: 'tecnicos-entreno', remate_movimientos: 'tecnicos-entreno',
    /* F5.4 — las cuatro claves del entrenador de regate en la misma
       familia de techo compartido: un jugador entrena UNA categoría por
       semana, así que el técnico del regate jamás compite con el de
       pase, el de entradas o el de remate por el mismo trabajo — el cap
       familiar queda garantizado estructuralmente */
    regate_metodo: 'tecnicos-entreno', regate_desequilibrante: 'tecnicos-entreno',
    regate_conductor: 'tecnicos-entreno', regate_reducidos: 'tecnicos-entreno',
    /* F5.5 — las cuatro claves del entrenador de tiro en la misma
       familia de techo compartido: un jugador entrena UNA categoría por
       semana, así que el técnico del tiro jamás compite con el de pase,
       el de entradas, el de remate o el de regate por el mismo trabajo
       — el cap familiar queda garantizado estructuralmente */
    tiro_metodo: 'tecnicos-entreno', tiro_lejana: 'tecnicos-entreno',
    tiro_precision: 'tecnicos-entreno', tiro_parado: 'tecnicos-entreno',
    /* F5.6 — cada clave del psicólogo cuelga de la familia de su propia
       superficie acotada: no comparten techo porque no comparten término
       (la recuperación es semanal, la mitigación es del resultado, la
       integración es del no titular y la copa es de la crítica) */
    psico_metodo: 'psico-recuperacion', psico_resiliencia: 'psico-resiliencia',
    psico_cohesion: 'psico-cohesion', psico_presion: 'psico-presion',
    /* F5.7 — cada clave del asistente cuelga de la familia de sus propios
       detectores: no comparten techo porque no comparten hechos — la
       moral hundida no es la profundidad ni la masa salarial es el
       calendario. El techo de cada lectura es el propio fx (0-1), que el
       consumidor traduce a umbrales documentados en league.js */
    asist_metodo: 'asist-metodo', asist_vestuario: 'asist-vestuario',
    asist_plantilla: 'asist-plantilla', asist_economia: 'asist-economia',
    asist_relaciones: 'asist-relaciones', asist_planificacion: 'asist-planificacion',
    asist_crisis: 'asist-crisis',
    fisio_rapida: 'recuperacion', fisio_muscular: 'recuperacion',
    fisio_articular: 'recuperacion', fisio_avanzada: 'recuperacion',
    graves_menores: 'recuperacion', articular_plus: 'recuperacion',
    rehab_articular: 'recuperacion', rehab_grave: 'recuperacion',
    menos_lesiones: 'prevencion-general',
    prevencion_muscular: 'prevencion-familias', prevencion_articular: 'prevencion-familias',
    control_cargas: 'control-cargas',
    portero_metodo: 'porteros-entreno', portero_po: 'porteros-entreno',
    portero_pies: 'porteros-entreno', portero_consistencia: 'porteros-consistencia',
    gastos_menores: 'economia-gastos', obras_eficientes: 'obras',
    /* F-14 — familia de techo propia para cada consumidor del recinto:
       el rendimiento de las instalaciones no comparte escala con la
       rebaja del mantenimiento (la doctrina de las familias: no
       comparten techo porque no comparten trabajo) */
    estadio_mejor: 'estadio-rendimiento', mantenimiento_barato: 'estadio-mantenimiento',
    /* F-09 — banca del club: el financiero negocia cada producto dentro
       del techo de su consumidor (interés del crédito, rendimiento de la
       inversión, horquilla de la previsión) */
    credito_mejor: 'economia-credito', inversiones_rentables: 'economia-inversion',
    prevision: 'economia-prevision',
    /* F2-5 — cada clave del gabinete de prensa cuelga de la familia de su
       propia superficie en pressMatch (calor, palco y grada): ninguna
       comparte techo con las demás */
    com_crisis: 'com-crisis', com_institucional: 'com-institucional',
    com_publicas: 'com-publicas',
    /* F3.6 — las cinco claves del asesor comparten la familia de techo de
       la derivación: el nivel del asesor se calcula sumándolas y queda
       capado en el rango 0-5 del contrato T2; la cobertura es binaria por
       área (conocido o no conocido). Misma clave nunca se apila: el máximo
       manda como en toda la línea */
    asesor_metodo: 'asesor-nivel', asesor_ofensiva: 'asesor-nivel',
    asesor_defensiva: 'asesor-nivel', asesor_analisis: 'asesor-nivel',
    asesor_desarrollo: 'asesor-nivel',
    /* F3.7 — cada clave del preparador/médico cuelga de la familia de su
       consumidor: musculares_cortas comparte la familia recuperacion del
       resto del cuerpo médico (el tope 0.5 de scopedRecovery es el techo
       documentado del conjunto, no se mueve) */
    fisico_equilibrado: 'prep-ritmo',
    velocidad_plus: 'prep-capacidades', fuerza_plus: 'prep-capacidades',
    resistencia_plus: 'prep-resistencia', forma_recupera: 'prep-forma',
    gestion_medica: 'medicina-gestion', musculares_cortas: 'recuperacion'
  };

  const TIERS = ['fundamentos', 'intermedio', 'avanzado', 'experto', 'maestria'];

  const nodes = {};
  const branches = {};
  const roles = {};
  const legacyMap = {};
  const nodeMigrations = {};

  /* Declaración de rama. `role` es el hogar natural de la rama (su plaza
     principal — dato de validador y de lectura); `roles`, opcional, es la
     lista completa de plazas que la comparten (F3.2: la matriz C4 decide
     que los cuatro puestos de ojeo — el jefe y los tres especializados —
     comparten UN árbol base como plazas adicionales del mismo oficio, no
     puestos aislados). La rama se registra en la lista de cada plaza en
     orden de declaración; la «afinidad de rama distinta» de la matriz NO
     es una mecánica nueva: emerge sola porque cada plaza tiene
     características innatas distintas y quien investiga fuera de su fuerte
     escala neutro (sin la característica no hay modulación ni colchón de
     calidad — la misma regla de siempre aplicada a profesionales
     distintos). */
  function defBranch(b) {
    const plazas = (b.roles && b.roles.length ? b.roles : [b.role]).slice();
    branches[b.id] = { id: b.id, role: b.role, roles: plazas.slice(), name: b.name, nodes: b.nodes.map(n => n.id) };
    b.nodes.forEach(n => {
      nodes[n.id] = Object.assign({
        requires: { all: [], any: [] }, exclusiveGroup: null, exclusiveScope: null,
        synergyWith: [], hidden: null, unlocks: [], legacy: false
      }, n, { branch: b.id, role: b.role });
    });
    plazas.forEach(rid => {
      (roles[rid] = roles[rid] || { branches: [] }).branches.push(b.id);
    });
  }

  /* ---------- roles piloto de F1: fundamentos investigables ----------
     Gramática común: la rama inicial de cada rol encadena sus nodos del
     efecto más general al más específico; los fx son los YA cableados del
     sistema anterior (misma llave, mismo consumidor) a magnitud de
     fundamentos — la mitad del oficio de un especialista de nacimiento; la
     profundidad real llega con los árboles completos de F3. El coste base
     es en M pts y se escala por econCoef; la duración base en semanas se
     modula por la afinidad del empleado con la característica del nodo. */

  defBranch({
    id: 'sec.mercado', role: 'secretario', name: 'Mercado e informes',
    nodes: [
      { id: 'sec.mercado.fundamentos', name: 'Fundamentos de mercado', tier: 'fundamentos',
        desc: 'Método de trabajo para leer el mercado: los informes de jugadores salen más precisos.',
        cost: 10, durationWeeks: 5, affinityAttr: 'analisis',
        effects: [{ key: 'informes_precisos', magnitude: 0.5, scaling: 'quality', scalingAttr: 'analisis' }] },
      { id: 'sec.mercado.investigacion', name: 'Investigación de mercado', tier: 'fundamentos',
        desc: 'Técnicas de obtención rápida de información: los informes afinan solos con las semanas.',
        cost: 14, durationWeeks: 7, affinityAttr: 'investigacion',
        requires: { all: ['sec.mercado.fundamentos'], any: [] },
        effects: [{ key: 'informes_rapidos', magnitude: 0.5, scaling: 'quality', scalingAttr: 'investigacion' }] },
      { id: 'sec.mercado.rastreo', name: 'Rastreo de desconocidos', tier: 'fundamentos',
        desc: 'Búsqueda sistemática fuera de los circuitos conocidos: aparecen jugadores que nadie sigue.',
        cost: 14, durationWeeks: 7, affinityAttr: 'descubrimiento',
        requires: { all: ['sec.mercado.fundamentos'], any: [] },
        effects: [{ key: 'hallazgos', magnitude: 0.45, scaling: 'quality', scalingAttr: 'descubrimiento' }] },
      { id: 'sec.mercado.negociacion', name: 'Negociación de fichajes', tier: 'fundamentos',
        desc: 'Preparación de operaciones con margen: mejores condiciones al cerrar fichajes.',
        cost: 16, durationWeeks: 8, affinityAttr: 'negociacion',
        requires: { all: [], any: ['sec.mercado.investigacion', 'sec.mercado.rastreo'] },
        effects: [{ key: 'mejores_condiciones', magnitude: 0.5, scaling: 'quality', scalingAttr: 'negociacion' }] },
      /* ---------- profundidad real de F3.1: la rama crece por encima de los
         pilotos. Los efectos profundos ALIMENTAN LAS MISMAS CLAVES que los
         fundamentos — el máximo manda en effectsOf (nunca se apilan) y el
         tope del consumidor no se mueve: la profundidad acerca al techo,
         no lo rompe. La escala coste/duración sigue el horizonte del doc 09:
         intermedio ~12 semanas (meses), avanzado ~22 (media temporada larga),
         experto ~40 (una temporada entera de liga) — y el camino encadenado
         completo es multi-temporada porque solo hay una investigación activa
         por empleado (medido en el commit de F3.1). ---------- */
      { id: 'sec.mercado.metodologia', name: 'Metodología de análisis', tier: 'intermedio',
        desc: 'Criterios homogéneos y plantillas de informe: la horquilla de las medias se cierra mucho más.',
        cost: 24, durationWeeks: 12, affinityAttr: 'analisis',
        requires: { all: ['sec.mercado.fundamentos', 'sec.mercado.investigacion'], any: [] },
        effects: [{ key: 'informes_precisos', magnitude: 0.7, scaling: 'quality', scalingAttr: 'analisis' }] },
      { id: 'sec.mercado.red_informadores', name: 'Red de informadores', tier: 'intermedio',
        desc: 'Contactos permanentes en clubes y campos: la información del mercado llega sola y mucho antes.',
        cost: 22, durationWeeks: 12, affinityAttr: 'investigacion',
        requires: { all: ['sec.mercado.investigacion'], any: [] },
        effects: [{ key: 'informes_rapidos', magnitude: 0.7, scaling: 'quality', scalingAttr: 'investigacion' }] },
      { id: 'sec.mercado.prospeccion', name: 'Prospección sistemática', tier: 'intermedio',
        desc: 'Barrido ordenado de categorías y territorios: los desconocidos aparecen semana a semana.',
        cost: 22, durationWeeks: 12, affinityAttr: 'descubrimiento',
        requires: { all: ['sec.mercado.rastreo'], any: [] },
        effects: [{ key: 'hallazgos', magnitude: 0.65, scaling: 'quality', scalingAttr: 'descubrimiento' }] },
      { id: 'sec.mercado.direccion_analisis', name: 'Dirección de análisis', tier: 'avanzado',
        desc: 'El departamento de análisis trabaja como un reloj: la horquilla de los informes queda casi cerrada.',
        cost: 46, durationWeeks: 22, affinityAttr: 'analisis',
        requires: { all: ['sec.mercado.metodologia', 'sec.mercado.red_informadores'], any: [] },
        effects: [{ key: 'informes_precisos', magnitude: 0.85, scaling: 'quality', scalingAttr: 'analisis' }] }
    ]
  });

  /* ---------- F3.1: las dos ramas nuevas del secretario con consumidor real ----------
     Negociación avanzada (familia 12 del doc 05 §5): profundiza el precio de
     fichaje sobre el MISMO consumidor de los fundamentos (transferPrice, tope
     intacto). Contratos y renovaciones (familia 3): efecto NUEVO
     condiciones_renovacion con consumidor renewalInfo — la renovación manual
     del slice 14, mecánica que ya existía; la extensión se mide en el harness.
     Lo que NO entra y por qué queda documentado en PENDIENTE-EMPLEADOS:
     gestión de salidas (no hay mecánica de ventas), agentes, planificación,
     dirección deportiva y las maestrías excluyentes (multi-temporada de F7). */
  defBranch({
    id: 'sec.negociacion', role: 'secretario', name: 'Negociación avanzada',
    nodes: [
      { id: 'sec.negociacion.cierre', name: 'Cierre de operaciones', tier: 'intermedio',
        desc: 'Preparación del cierre con margen real: los fichajes salen mejor de precio.',
        cost: 26, durationWeeks: 14, affinityAttr: 'negociacion',
        requires: { all: ['sec.mercado.negociacion'], any: [] },
        effects: [{ key: 'mejores_condiciones', magnitude: 0.7, scaling: 'quality', scalingAttr: 'negociacion' }] },
      { id: 'sec.negociacion.variables', name: 'Variables y plazos', tier: 'avanzado',
        desc: 'Pagos aplazados, variables y contrapesos: la negociación se gana en los detalles.',
        cost: 44, durationWeeks: 22, affinityAttr: 'negociacion',
        requires: { all: ['sec.negociacion.cierre'], any: [] },
        effects: [{ key: 'mejores_condiciones', magnitude: 0.8, scaling: 'quality', scalingAttr: 'negociacion' }] },
      { id: 'sec.negociacion.maestro', name: 'Maestro negociador', tier: 'experto',
        desc: 'La mesa de negociación se mueve a su ritmo: las condiciones de fichaje rozan el límite posible.',
        cost: 100, durationWeeks: 40, affinityAttr: 'negociacion',
        requires: { all: ['sec.negociacion.variables'], any: ['sec.mercado.direccion_analisis', 'sec.contratos.clausulas'] },
        effects: [{ key: 'mejores_condiciones', magnitude: 0.92, scaling: 'quality', scalingAttr: 'negociacion' }] }
    ]
  });

  defBranch({
    id: 'sec.contratos', role: 'secretario', name: 'Contratos y renovaciones',
    nodes: [
      { id: 'sec.contratos.gestion', name: 'Gestión de contratos', tier: 'fundamentos',
        desc: 'Control ordenado de vencimientos y compromisos: las renovaciones se negocian con margen.',
        cost: 12, durationWeeks: 6, affinityAttr: 'negociacion',
        effects: [{ key: 'condiciones_renovacion', magnitude: 0.5, scaling: 'quality', scalingAttr: 'negociacion' }] },
      { id: 'sec.contratos.renovaciones', name: 'Renovaciones planificadas', tier: 'intermedio',
        desc: 'La renovación se prepara con tiempo y alternativas: el sueldo firmado mejora para el club.',
        cost: 22, durationWeeks: 12, affinityAttr: 'negociacion',
        requires: { all: ['sec.contratos.gestion'], any: [] },
        effects: [{ key: 'condiciones_renovacion', magnitude: 0.7, scaling: 'quality', scalingAttr: 'negociacion' }] },
      { id: 'sec.contratos.clausulas', name: 'Cláusulas y compromisos', tier: 'avanzado',
        desc: 'Letra fina dominada: las renovaciones salen notablemente más baratas para el club.',
        cost: 40, durationWeeks: 20, affinityAttr: 'negociacion',
        requires: { all: ['sec.contratos.renovaciones'], any: [] },
        effects: [{ key: 'condiciones_renovacion', magnitude: 0.85, scaling: 'quality', scalingAttr: 'negociacion' }] }
    ]
  });

  defBranch({
    id: 'fisio.recuperacion', role: 'fisioterapeuta', name: 'Recuperación física',
    nodes: [
      { id: 'fisio.recuperacion.fundamentos', name: 'Fundamentos de recuperación', tier: 'fundamentos',
        desc: 'Método de trabajo de recuperaciones: la vuelta de cualquier lesión se acorta.',
        cost: 10, durationWeeks: 5, affinityAttr: 'recuperacion',
        effects: [{ key: 'fisio_rapida', magnitude: 0.5, scaling: 'quality', scalingAttr: 'recuperacion' }] },
      { id: 'fisio.recuperacion.muscular', name: 'Recuperación muscular', tier: 'fundamentos',
        desc: 'Protocolos específicos para la familia muscular, la más común del día a día.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tratamiento',
        requires: { all: ['fisio.recuperacion.fundamentos'], any: [] },
        effects: [{ key: 'fisio_muscular', magnitude: 0.55, scaling: 'quality', scalingAttr: 'tratamiento' }] },
      { id: 'fisio.recuperacion.articular', name: 'Recuperación articular', tier: 'fundamentos',
        desc: 'Protocolos específicos para la familia articular, la más delicada de la enfermería.',
        cost: 12, durationWeeks: 6, affinityAttr: 'rehabilitacion',
        requires: { all: ['fisio.recuperacion.fundamentos'], any: [] },
        effects: [{ key: 'fisio_articular', magnitude: 0.55, scaling: 'quality', scalingAttr: 'rehabilitacion' }] },
      { id: 'fisio.recuperacion.graves', name: 'Rehabilitación de lesiones graves', tier: 'fundamentos',
        desc: 'Trabajo avanzado de rehabilitación: las lesiones graves acortan su camino de vuelta.',
        cost: 18, durationWeeks: 9, affinityAttr: 'rehabilitacion',
        requires: { all: ['fisio.recuperacion.muscular', 'fisio.recuperacion.articular'], any: [] },
        effects: [{ key: 'fisio_avanzada', magnitude: 0.6, scaling: 'quality', scalingAttr: 'rehabilitacion' }] },
      /* ---------- profundidad real de F3.3: la rama crece por encima de los
         pilotos (intactos bit a bit — compatibilidad de saves sagrada). Los
         efectos profundos alimentan las MISMAS claves cableadas — el máximo
         manda en effectsOf y el tope 0.5 del consumidor no se mueve: la
         profundidad acerca al techo, no lo rompe. ---------- */
      { id: 'fisio.recuperacion.postpartido', name: 'Recuperación entre partidos', tier: 'intermedio',
        desc: 'Trabajo regenerativo el día después: la vuelta de cualquier lesión se acorta todavía más.',
        cost: 24, durationWeeks: 12, affinityAttr: 'recuperacion',
        requires: { all: ['fisio.recuperacion.fundamentos'], any: [] },
        effects: [{ key: 'fisio_rapida', magnitude: 0.7, scaling: 'quality', scalingAttr: 'recuperacion' }] },
      { id: 'fisio.recuperacion.muscular_profunda', name: 'Tratamiento muscular avanzado', tier: 'intermedio',
        desc: 'Lectura fina de la fibra y protocolos de carga específicos: las lesiones musculares recuperan mucho más rápido.',
        cost: 26, durationWeeks: 13, affinityAttr: 'tratamiento',
        requires: { all: ['fisio.recuperacion.muscular'], any: [] },
        effects: [{ key: 'fisio_muscular', magnitude: 0.75, scaling: 'quality', scalingAttr: 'tratamiento' }] },
      { id: 'fisio.recuperacion.direccion', name: 'Dirección de la recuperación', tier: 'avanzado',
        desc: 'El servicio de recuperación trabaja como un solo mecanismo: las bajas se acortan al máximo que el oficio permite.',
        cost: 44, durationWeeks: 21, affinityAttr: 'recuperacion',
        requires: { all: ['fisio.recuperacion.postpartido'], any: ['fisio.recuperacion.muscular_profunda', 'fisio.recuperacion.graves'] },
        effects: [{ key: 'fisio_rapida', magnitude: 0.85, scaling: 'quality', scalingAttr: 'recuperacion' }] }
    ]
  });

  /* ---------- F3.3: el árbol real del fisioterapeuta y el rehabilitador
     (matriz C3 de docs/PENDIENTE-EMPLEADOS) ----------
     Tres consumidores gobiernan todo lo cableado: scopedRecovery (acortar
     bajas por familias, tope combinado 0.5 — contrato §G2 intacto),
     injuryChance (probabilidad de lesionarse — territorio compartido con
     el médico, hoy modulado por su nivel) e injuryPrevention (la lesión
     evitada por completo, visible por noticia). Regla de oro intacta: lo
     que no tiene mecánica queda FUERA y documentado en la matriz —
     diagnóstico in vivo (sin decisiones de incertidumbre), recaídas (no
     existen como estado), readaptación parcial (los jugadores no vuelven
     a medio rendir) y medicina deportiva/optimización de procesos (son
     el oficio entero del médico y el perfil del empleado, no mecánicas
     separadas). La profundidad de recuperación alimenta las claves de los
     pilotos; la rehabilitación/readaptación es la RAMA COMPARTIDA con el
     especialista en rehabilitación — rol hermano conservado, mismo patrón
     de plazas que estrenó F3.2 con el ojeo: cada profesional modula con
     las características innatas de su plaza y escala neutro en las que no
     tiene (el mosaico de afinidades se mide en el harness). ---------- */
  const PLAZAS_REHAB = ['fisioterapeuta', 'rehabilitador'];

  defBranch({
    id: 'fisio.rehabilitacion', role: 'fisioterapeuta', roles: PLAZAS_REHAB, name: 'Rehabilitación y readaptación',
    nodes: [
      /* la rama de los procesos largos: alimenta claves NUEVAS de familia
         (rehab_articular/rehab_grave) que el consumidor suma con las del
         oficio de cada plaza — articular_plus/graves_menores del
         rehabilitador y fisio_articular/fisio_avanzada del fisio — dentro
         del mismo tope 0.5: dos profesionales en la misma recuperación no
         hacen milagros, pero el club que cubre ambos puestos llega más
         hondo en la familia */
      { id: 'fisio.rehabilitacion.articular', name: 'Rehabilitación articular', tier: 'fundamentos',
        desc: 'Movilización progresiva y control del rango articular: la familia articular acorta su rehabilitación.',
        cost: 12, durationWeeks: 7, affinityAttr: 'rehabilitacion',
        effects: [{ key: 'rehab_articular', magnitude: 0.5, scaling: 'quality', scalingAttr: 'rehabilitacion' }] },
      { id: 'fisio.rehabilitacion.prolongada', name: 'Recuperación prolongada', tier: 'intermedio',
        desc: 'Gestión de las bajas largas semana a semana: las lesiones graves sostienen el progreso y recuperan antes.',
        cost: 20, durationWeeks: 12, affinityAttr: 'recuperacion_funcional',
        requires: { all: ['fisio.rehabilitacion.articular'], any: [] },
        effects: [{ key: 'rehab_grave', magnitude: 0.55, scaling: 'quality', scalingAttr: 'recuperacion_funcional' }] },
      { id: 'fisio.rehabilitacion.carga', name: 'Carga progresiva', tier: 'intermedio',
        desc: 'La vuelta a los gestos se dosifica con precisión: la rehabilitación articular rinde mucho más.',
        cost: 22, durationWeeks: 13, affinityAttr: 'tratamiento',
        requires: { all: ['fisio.rehabilitacion.articular'], any: [] },
        effects: [{ key: 'rehab_articular', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tratamiento' }] },
      { id: 'fisio.rehabilitacion.retorno', name: 'Retorno competitivo', tier: 'avanzado',
        desc: 'El último tramo se trabaja con controles de gesto y esfuerzo: las lesiones graves acortan de verdad su camino.',
        cost: 38, durationWeeks: 20, affinityAttr: 'seguimiento',
        requires: { all: ['fisio.rehabilitacion.prolongada', 'fisio.rehabilitacion.carga'], any: [] },
        effects: [{ key: 'rehab_grave', magnitude: 0.75, scaling: 'quality', scalingAttr: 'seguimiento' }] },
      { id: 'fisio.rehabilitacion.larga_duracion', name: 'Rehabilitación de larga duración', tier: 'experto',
        desc: 'Maestría de las bajas que se miden en meses: la rehabilitación, articular o grave, roza el techo que el oficio permite.',
        cost: 90, durationWeeks: 38, affinityAttr: 'rehabilitacion',
        requires: { all: ['fisio.rehabilitacion.retorno'], any: [] },
        effects: [
          { key: 'rehab_articular', magnitude: 0.85, scaling: 'quality', scalingAttr: 'rehabilitacion' },
          { key: 'rehab_grave', magnitude: 0.88, scaling: 'quality', scalingAttr: 'rehabilitacion' }
        ] }
    ]
  });

  defBranch({
    id: 'fisio.prevencion', role: 'fisioterapeuta', name: 'Prevención',
    nodes: [
      /* la prevención general comparte consumidor con el médico
         (injuryChance): su especie «menos lesiones» estaba huérfana desde
         el sistema anterior y este árbol es quien la cablea por fin — el
         efecto compone sumando en el término rector de la probabilidad
         (coef ×0.10, tope compartido del conjunto: la probabilidad nunca
         baja de cero por causa médica; el término de nivel del médico
         murió en F3.7 con el puente) */
      { id: 'fisio.prevencion.sobrecargas', name: 'Detección de sobrecargas', tier: 'fundamentos',
        desc: 'Las señales de fatiga se leen antes del partido: el equipo se lesiona menos.',
        cost: 12, durationWeeks: 6, affinityAttr: 'prevencion',
        effects: [{ key: 'menos_lesiones', magnitude: 0.5, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'fisio.prevencion.muscular', name: 'Prevención muscular', tier: 'fundamentos',
        desc: 'Trabajo específico de la familia muscular: muchas de esas lesiones ni siquiera llegan.',
        cost: 14, durationWeeks: 7, affinityAttr: 'prevencion',
        requires: { all: ['fisio.prevencion.sobrecargas'], any: [] },
        effects: [{ key: 'prevencion_muscular', magnitude: 0.5, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'fisio.prevencion.articular', name: 'Prevención articular', tier: 'fundamentos',
        desc: 'Protección específica de la familia articular: muchas de esas lesiones ni siquiera llegan.',
        cost: 14, durationWeeks: 7, affinityAttr: 'prevencion',
        requires: { all: ['fisio.prevencion.sobrecargas'], any: [] },
        effects: [{ key: 'prevencion_articular', magnitude: 0.5, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'fisio.prevencion.muscular_avanzada', name: 'Protección muscular', tier: 'intermedio',
        desc: 'Cadenas musculares fortalecidas con método: las lesiones musculares se evitan mucho más a menudo.',
        cost: 24, durationWeeks: 12, affinityAttr: 'prevencion',
        requires: { all: ['fisio.prevencion.muscular'], any: [] },
        effects: [{ key: 'prevencion_muscular', magnitude: 0.7, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'fisio.prevencion.articular_avanzada', name: 'Protección articular', tier: 'intermedio',
        desc: 'Estabilidad y control articular trabajados a diario: las lesiones articulares se evitan mucho más a menudo.',
        cost: 24, durationWeeks: 12, affinityAttr: 'prevencion',
        requires: { all: ['fisio.prevencion.articular'], any: [] },
        effects: [{ key: 'prevencion_articular', magnitude: 0.7, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'fisio.prevencion.protocolos', name: 'Protocolos preventivos', tier: 'intermedio',
        desc: 'Rutinas de prevención para toda la plantilla: el equipo se lesiona claramente menos.',
        cost: 26, durationWeeks: 13, affinityAttr: 'prevencion',
        requires: { all: ['fisio.prevencion.sobrecargas'], any: [] },
        effects: [{ key: 'menos_lesiones', magnitude: 0.7, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'fisio.prevencion.integral', name: 'Prevención integral', tier: 'experto',
        desc: 'La prevención forma parte de cada entrenamiento: la probabilidad de lesión roza el mínimo que el fútbol permite.',
        cost: 84, durationWeeks: 36, affinityAttr: 'prevencion',
        requires: { all: ['fisio.prevencion.protocolos'], any: ['fisio.prevencion.muscular_avanzada', 'fisio.prevencion.articular_avanzada'] },
        effects: [{ key: 'menos_lesiones', magnitude: 0.9, scaling: 'quality', scalingAttr: 'prevencion' }] }
    ]
  });

  defBranch({
    id: 'fisio.cargas', role: 'fisioterapeuta', name: 'Control de cargas',
    nodes: [
      /* control de cargas: NO mitiga la base del riesgo (eso es la
         prevención) sino los factores de desgaste — la presión táctica y
         el cansancio acumulado del rival/parte pesado — que el partido
         impone. Mitigación multiplicativa con tope propio del consumidor:
         el fútbol exigente siempre pasa factura, pero cada vez menos */
      { id: 'fisio.cargas.esfuerzo', name: 'Distribución de esfuerzo', tier: 'fundamentos',
        desc: 'Las cargas se reparten con criterio: el desgaste de la presión y el cansancio lesiona menos.',
        cost: 12, durationWeeks: 6, affinityAttr: 'prevencion',
        effects: [{ key: 'control_cargas', magnitude: 0.5, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'fisio.cargas.rotacion', name: 'Rotación preventiva', tier: 'intermedio',
        desc: 'Nadie acumula minutos de más sin vigilancia: el precio físico de presionar y del cansancio se mitiga de verdad.',
        cost: 22, durationWeeks: 12, affinityAttr: 'prevencion',
        requires: { all: ['fisio.cargas.esfuerzo'], any: [] },
        effects: [{ key: 'control_cargas', magnitude: 0.7, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'fisio.cargas.congestion', name: 'Congestión de calendario', tier: 'avanzado',
        desc: 'Los tramos de partidos apiñados se gestionan como una ciencia: el desgaste apenas aumenta el riesgo de lesión.',
        cost: 40, durationWeeks: 20, affinityAttr: 'recuperacion',
        requires: { all: ['fisio.cargas.rotacion'], any: [] },
        effects: [{ key: 'control_cargas', magnitude: 0.85, scaling: 'quality', scalingAttr: 'recuperacion' }] }
    ]
  });

  /* ---------- F3.2: el árbol real del ojeo, compartido por las cuatro
     plazas (matriz C4 de docs/PENDIENTE-EMPLEADOS) ----------
     El jefe de ojeadores y los tres especializados (nacional/internacional/
     juvenil) comparten UN árbol base — plazas adicionales del mismo oficio,
     no puestos aislados. Lo que los diferencia nace fuera del catálogo: el
     ancla de nacimiento (cada especialidad legada cubre su beat desde el
     alta) y las características innatas de cada plaza, que hacen que cada
     profesional sea fuerte investigando unas ramas y neutro en otras.
     Regla de oro intacta: todos los efectos alimentan claves YA cableadas
     del pipeline F1.5-F3.5 (visibleTransfers/scoutSpread/potRead*) — el más
     rico del sistema, no hizo falta ni un consumidor nuevo. Las ramas del
     doc 05 §2 que quedan FUERA (honestidad antes que catálogo inflado):
     observación técnica/física/táctica por separado — el mercado no
     transporta atributos parciales, solo media y potencial — y evaluación
     de encaje — no existe mecánica de encaje al estilo/rol que la consuma.
     Las escala coste/duración es la del doc 09 ya aplicada en F3.1:
     fundamentos 6-8 semanas, intermedios 12, avanzados 20-22 — y el camino
     completo es multi-temporada porque solo hay una investigación activa
     por empleado. Las magnitudes escalan sobre la MISMA característica que
     alimentaba la especialidad legada de cada beat (FX_ATTR): quien nació
     para un territorio es también quien mejor lo investiga. */
  const PLAZAS_OJEO = ['ojeador', 'oj_nacional', 'oj_internacional', 'oj_juvenil'];

  defBranch({
    id: 'oje.red', role: 'ojeador', roles: PLAZAS_OJEO, name: 'Red de observación',
    nodes: [
      { id: 'oje.red.fundamentos', name: 'Fundamentos de observación', tier: 'fundamentos',
        desc: 'Organización del trabajo de campo: la red de ojeadores cubre más mercado.',
        cost: 10, durationWeeks: 5, affinityAttr: 'organizacion',
        effects: [{ key: 'red_eficiente', magnitude: 0.5, scaling: 'quality', scalingAttr: 'organizacion' }] },
      { id: 'oje.red.evaluacion', name: 'Evaluación de futbolistas', tier: 'fundamentos',
        desc: 'Criterio homogéneo de evaluación: las medias estimadas del mercado son más fiables.',
        cost: 12, durationWeeks: 6, affinityAttr: 'evaluacion',
        requires: { all: ['oje.red.fundamentos'], any: [] },
        effects: [{ key: 'medias_precisas', magnitude: 0.5, scaling: 'quality', scalingAttr: 'evaluacion' }] },
      { id: 'oje.red.promesas', name: 'Seguimiento de promesas', tier: 'fundamentos',
        desc: 'Ojo entrenado para el jugador joven: más y mejores promesas llegan a la agenda.',
        cost: 14, durationWeeks: 7, affinityAttr: 'deteccion',
        requires: { all: ['oje.red.fundamentos'], any: [] },
        effects: [{ key: 'jovenes_mercado', magnitude: 0.5, scaling: 'quality', scalingAttr: 'deteccion' }] },
      { id: 'oje.red.desconocidos', name: 'Mercados desconocidos', tier: 'fundamentos',
        desc: 'Contactos fuera de los circuitos habituales: aparecen jugadores que nadie sigue.',
        cost: 16, durationWeeks: 8, affinityAttr: 'deteccion',
        requires: { all: [], any: ['oje.red.evaluacion', 'oje.red.promesas'] },
        effects: [{ key: 'mercado_raro', magnitude: 0.5, scaling: 'quality', scalingAttr: 'deteccion' }] },
      /* profundidad F3.2 sobre las mismas claves broad — el máximo manda,
         el consumidor no se mueve: la red generalista cubre más mercado
         doméstico, nunca por encima de su tope */
      { id: 'oje.red.coordinacion', name: 'Coordinación de la red', tier: 'intermedio',
        desc: 'Territorios repartidos y criterios compartidos: la red de observación cubre mucho más mercado.',
        cost: 20, durationWeeks: 12, affinityAttr: 'organizacion',
        requires: { all: ['oje.red.fundamentos'], any: [] },
        effects: [{ key: 'red_eficiente', magnitude: 0.7, scaling: 'quality', scalingAttr: 'organizacion' }] },
      { id: 'oje.red.direccion', name: 'Dirección de la observación', tier: 'avanzado',
        desc: 'La red trabaja como un solo ojo: la cobertura del mercado doméstico roza el techo posible.',
        cost: 38, durationWeeks: 20, affinityAttr: 'planificacion',
        requires: { all: ['oje.red.coordinacion'], any: ['oje.red.evaluacion', 'oje.red.desconocidos'] },
        effects: [{ key: 'red_eficiente', magnitude: 0.85, scaling: 'quality', scalingAttr: 'planificacion' }] }
    ]
  });

  defBranch({
    id: 'oje.analisis', role: 'ojeador', roles: PLAZAS_OJEO, name: 'Análisis y evaluación',
    nodes: [
      { id: 'oje.analisis.metodologia', name: 'Metodología de evaluación', tier: 'intermedio',
        desc: 'Plantillas de informe y métricas por posición: las medias estimadas del mercado son mucho más fiables.',
        cost: 22, durationWeeks: 12, affinityAttr: 'evaluacion',
        requires: { all: ['oje.red.evaluacion'], any: [] },
        effects: [{ key: 'medias_precisas', magnitude: 0.7, scaling: 'quality', scalingAttr: 'evaluacion' }] },
      { id: 'oje.analisis.contexto', name: 'Contexto competitivo', tier: 'avanzado',
        desc: 'Comparación ajustada al nivel de cada competición: la horquilla de las medias queda casi cerrada.',
        cost: 40, durationWeeks: 20, affinityAttr: 'evaluacion',
        requires: { all: ['oje.analisis.metodologia'], any: [] },
        effects: [{ key: 'medias_precisas', magnitude: 0.85, scaling: 'quality', scalingAttr: 'evaluacion' }] }
    ]
  });

  /* Seguimiento continuado (familia 9 del doc 05 §2): los informes
     periódicos y la comparación histórica alimentan la MISMA clave que la
     investigación de mercado del secretario — el consumidor la aplica como
     cierre de la horquilla con el paso de las semanas. No se apila con la
     del secretario (manda el máximo): son dos caminos profesionales al
     mismo oficio, y el del ojeo llega más hondo porque el seguimiento de
     jugadores ES su trabajo diario. */
  defBranch({
    id: 'oje.seguimiento', role: 'oj_internacional', roles: PLAZAS_OJEO, name: 'Seguimiento continuado',
    nodes: [
      { id: 'oje.seguimiento.periodicos', name: 'Informes periódicos', tier: 'fundamentos',
        desc: 'Revisitas sistemáticas a los jugadores seguidos: la estimación del mercado afina sola con las semanas.',
        cost: 14, durationWeeks: 7, affinityAttr: 'investigacion',
        effects: [{ key: 'informes_rapidos', magnitude: 0.5, scaling: 'quality', scalingAttr: 'investigacion' }] },
      { id: 'oje.seguimiento.evolucion', name: 'Seguimiento de evolución', tier: 'intermedio',
        desc: 'La curva de cada jugador se compara consigo misma: la información del mercado llega mucho antes.',
        cost: 22, durationWeeks: 12, affinityAttr: 'investigacion',
        requires: { all: ['oje.seguimiento.periodicos'], any: [] },
        effects: [{ key: 'informes_rapidos', magnitude: 0.7, scaling: 'quality', scalingAttr: 'investigacion' }] },
      { id: 'oje.seguimiento.historico', name: 'Archivo histórico de seguimiento', tier: 'avanzado',
        desc: 'Años de informes cruzados: casi ninguna progresión del mercado se escapa al archivo.',
        cost: 38, durationWeeks: 20, affinityAttr: 'investigacion',
        requires: { all: ['oje.seguimiento.evolucion'], any: [] },
        effects: [{ key: 'informes_rapidos', magnitude: 0.85, scaling: 'quality', scalingAttr: 'investigacion' }] }
    ]
  });

  defBranch({
    id: 'oje.potencial', role: 'oj_juvenil', roles: PLAZAS_OJEO, name: 'Potencial y proyección',
    nodes: [
      { id: 'oje.potencial.deteccion', name: 'Detección de perlas', tier: 'fundamentos',
        desc: 'Los campos de categorías inferiores se peinan con método: aparecen los jóvenes que nadie conoce.',
        cost: 16, durationWeeks: 8, affinityAttr: 'deteccion',
        effects: [{ key: 'cantera_desconocidos', magnitude: 0.55, scaling: 'quality', scalingAttr: 'deteccion' }] },
      { id: 'oje.potencial.proyeccion', name: 'Proyección de jóvenes', tier: 'fundamentos',
        desc: 'Lectura del techo y no solo del presente: el potencial de los jóvenes del mercado empieza a estimarse.',
        cost: 14, durationWeeks: 7, affinityAttr: 'proyeccion',
        requires: { all: ['oje.potencial.deteccion'], any: [] },
        effects: [{ key: 'potencial_mercado', magnitude: 0.5, scaling: 'quality', scalingAttr: 'proyeccion' }] },
      { id: 'oje.potencial.margen', name: 'Margen de mejora', tier: 'intermedio',
        desc: 'Cuánto puede crecer cada joven y en qué le queda camino: la estimación del techo del mercado se afina.',
        cost: 22, durationWeeks: 12, affinityAttr: 'proyeccion',
        requires: { all: ['oje.potencial.proyeccion'], any: [] },
        effects: [{ key: 'potencial_mercado', magnitude: 0.7, scaling: 'quality', scalingAttr: 'proyeccion' }] },
      { id: 'oje.potencial.lectura_filial', name: 'Lectura de la cantera propia', tier: 'intermedio',
        desc: 'Las perlas del filial se ven entrenar cada semana: su techo se estima con mucha más precisión.',
        cost: 20, durationWeeks: 12, affinityAttr: 'evaluacion_potencial',
        requires: { all: ['oje.potencial.proyeccion'], any: [] },
        effects: [{ key: 'potencial_preciso', magnitude: 0.65, scaling: 'quality', scalingAttr: 'evaluacion_potencial' }] },
      { id: 'oje.potencial.incertidumbre', name: 'Incertidumbre de proyección', tier: 'avanzado',
        desc: 'El futuro engaña menos: la horquilla del potencial, en el mercado y en el filial, queda casi cerrada.',
        cost: 40, durationWeeks: 20, affinityAttr: 'proyeccion',
        requires: { all: ['oje.potencial.margen', 'oje.potencial.lectura_filial'], any: [] },
        effects: [
          { key: 'potencial_mercado', magnitude: 0.85, scaling: 'quality', scalingAttr: 'proyeccion' },
          { key: 'potencial_preciso', magnitude: 0.85, scaling: 'quality', scalingAttr: 'evaluacion_potencial' }
        ] }
    ]
  });

  /* Las dos ramas territoriales: cada especie/región es un fundamentos
     independiente (cobertura de su beat por cuota propia y cierre de la
     horquilla en su territorio — la clave sc_* hace las dos cosas en el
     consumidor desde F3.3/F3.4) y el dominio completo es el avanzado
     multi-efecto que exige las cuatro piezas — el camino entero de una
     territorial son ~54 semanas de investigación, más de una temporada de
     liga solo para esa rama. Quien nació con el beat ya lo cubre: la
     investigación es para ampliar territorio o para profundizar por
     encima del oficio de nacimiento. */
  defBranch({
    id: 'oje.nacional', role: 'oj_nacional', roles: PLAZAS_OJEO, name: 'Mercado nacional',
    nodes: [
      { id: 'oje.nacional.primera', name: 'Conocimiento de Primera', tier: 'fundamentos',
        desc: 'La primera categoría del país, campo a campo: su talento oculto sale en la agenda y los informes de la liga afinan.',
        cost: 16, durationWeeks: 8, affinityAttr: 'conocimiento',
        effects: [{ key: 'sc_primera', magnitude: 0.55, scaling: 'quality', scalingAttr: 'conocimiento' }] },
      { id: 'oje.nacional.inferiores', name: 'Conocimiento de inferiores', tier: 'fundamentos',
        desc: 'Las categorías inferiores nacionales no tienen secretos: sus juveniles aparecen en la agenda y los informes afinan.',
        cost: 16, durationWeeks: 8, affinityAttr: 'deteccion',
        effects: [{ key: 'sc_inferiores', magnitude: 0.55, scaling: 'quality', scalingAttr: 'deteccion' }] },
      { id: 'oje.nacional.promesas', name: 'Radar de promesas nacionales', tier: 'fundamentos',
        desc: 'Las promesas del fútbol nacional se detectan antes que nadie y se leen con menos niebla.',
        cost: 16, durationWeeks: 8, affinityAttr: 'evaluacion_potencial',
        effects: [{ key: 'sc_promesas', magnitude: 0.55, scaling: 'quality', scalingAttr: 'evaluacion_potencial' }] },
      { id: 'oje.nacional.veteranos', name: 'Ojo para veteranos', tier: 'fundamentos',
        desc: 'Las oportunidades veteranas del país se encuentran antes y se evalúan con criterio.',
        cost: 16, durationWeeks: 8, affinityAttr: 'evaluacion_tecnica',
        effects: [{ key: 'sc_veteranos', magnitude: 0.55, scaling: 'quality', scalingAttr: 'evaluacion_tecnica' }] },
      { id: 'oje.nacional.dominio', name: 'Dominio del fútbol nacional', tier: 'avanzado',
        desc: 'Todas las categorías del país peinadas a fondo: la cobertura nacional roza el techo y los informes casi no mienten.',
        cost: 44, durationWeeks: 22, affinityAttr: 'conocimiento',
        requires: { all: ['oje.nacional.primera', 'oje.nacional.inferiores', 'oje.nacional.promesas', 'oje.nacional.veteranos'], any: [] },
        effects: [
          { key: 'sc_primera', magnitude: 0.85, scaling: 'quality', scalingAttr: 'conocimiento' },
          { key: 'sc_inferiores', magnitude: 0.85, scaling: 'quality', scalingAttr: 'deteccion' },
          { key: 'sc_promesas', magnitude: 0.85, scaling: 'quality', scalingAttr: 'evaluacion_potencial' },
          { key: 'sc_veteranos', magnitude: 0.85, scaling: 'quality', scalingAttr: 'evaluacion_tecnica' }
        ] }
    ]
  });

  defBranch({
    id: 'oje.internacional', role: 'oj_internacional', roles: PLAZAS_OJEO, name: 'Mercado internacional',
    nodes: [
      { id: 'oje.internacional.europa', name: 'Mercado europeo', tier: 'fundamentos',
        desc: 'Las ligas europeas se siguen de cerca: su talento aparece en la agenda y los informes de ese mercado afinan.',
        cost: 16, durationWeeks: 8, affinityAttr: 'conocimiento_int',
        effects: [{ key: 'sc_europa', magnitude: 0.55, scaling: 'quality', scalingAttr: 'conocimiento_int' }] },
      { id: 'oje.internacional.sudamerica', name: 'Mercado sudamericano', tier: 'fundamentos',
        desc: 'La red de contactos cruza el charco: el talento sudamericano aparece en la agenda y se lee con menos niebla.',
        cost: 16, durationWeeks: 8, affinityAttr: 'oportunidades',
        effects: [{ key: 'sc_sudamerica', magnitude: 0.55, scaling: 'quality', scalingAttr: 'oportunidades' }] },
      { id: 'oje.internacional.africa', name: 'Mercado africano', tier: 'fundamentos',
        desc: 'Los campos de África entran en el mapa del club: su talento aparece en la agenda y los informes afinan.',
        cost: 16, durationWeeks: 8, affinityAttr: 'investigacion',
        effects: [{ key: 'sc_africa', magnitude: 0.55, scaling: 'quality', scalingAttr: 'investigacion' }] },
      { id: 'oje.internacional.asia', name: 'Mercado asiático y otros', tier: 'fundamentos',
        desc: 'Asia y los mercados lejanos dejan de ser terra incognita: aparece su talento y afinan los informes.',
        cost: 16, durationWeeks: 8, affinityAttr: 'evaluacion',
        effects: [{ key: 'sc_asia', magnitude: 0.55, scaling: 'quality', scalingAttr: 'evaluacion' }] },
      { id: 'oje.internacional.red_global', name: 'Red global de observación', tier: 'avanzado',
        desc: 'Contactos permanentes en todos los continentes: la cobertura internacional roza el techo posible.',
        cost: 44, durationWeeks: 22, affinityAttr: 'conocimiento_int',
        requires: { all: ['oje.internacional.europa', 'oje.internacional.sudamerica', 'oje.internacional.africa', 'oje.internacional.asia'], any: [] },
        effects: [
          { key: 'sc_europa', magnitude: 0.85, scaling: 'quality', scalingAttr: 'conocimiento_int' },
          { key: 'sc_sudamerica', magnitude: 0.85, scaling: 'quality', scalingAttr: 'oportunidades' },
          { key: 'sc_africa', magnitude: 0.85, scaling: 'quality', scalingAttr: 'investigacion' },
          { key: 'sc_asia', magnitude: 0.85, scaling: 'quality', scalingAttr: 'evaluacion' }
        ] }
    ]
  });

  /* ---------- F3.4: el árbol real del entrenador de porteros (matriz C9,
     discrepancia §D-8 — decisión (b) documentada en PENDIENTE-EMPLEADOS) ----------
     El motor solo tiene UNA dimensión de portero (PO): las doce ramas de la
     referencia no tienen atributos separados que mejorar, así que el árbol
     se diseña sobre lo que sí existe — la velocidad de formación de los
     porteros (trainWeek, consumidor cableado desde siempre), la formación
     de su juego con los pies (PA del portero) y su consistencia con el
     desgaste (keeperFormMul, consumidor nuevo de esta tanda). Lo que no
     existe (comunicación defensiva, estilos de salida, uno contra uno como
     mecánica separada) queda documentado como territorio F6.

     La rama troncal es el MÉTODO de entrenamiento de porteros: la casa de
     la fusión effect-neutral de las cuatro especies históricas — la
     escalera de nivel de un entrenador legado la reconoce porque su ancla
     ya alimenta la misma clave portero_metodo (§E4). Las tres ramas de
     especialización profundizan por dimensión entrenada: la técnica de
     portero acelera la formación de su faceta específica (PO), el juego
     con los pies la distribución (PA) y la consistencia sostiene la forma
     con el desgaste del partido. Anti-apilamiento vigente: el máximo manda
     dentro de cada clave y el consumidor compone con su tope combinado
     documentado — la profundidad acerca al techo, nunca lo rompe. */
  defBranch({
    id: 'por.metodo', role: 'porteros', name: 'Método de entrenamiento de porteros',
    nodes: [
      { id: 'por.metodo.fundamentos', name: 'Fundamentos de formación de porteros', tier: 'fundamentos',
        desc: 'Método de trabajo específico para guardametas: los porteros del club entrenan más rápido.',
        cost: 10, durationWeeks: 5, affinityAttr: 'tecnica',
        effects: [{ key: 'portero_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'por.metodo.sesiones', name: 'Sesiones específicas de porteros', tier: 'intermedio',
        desc: 'Trabajo diario separado del grupo: los porteros del club entrenan mucho más rápido.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tecnica',
        requires: { all: ['por.metodo.fundamentos'], any: [] },
        effects: [{ key: 'portero_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'por.metodo.planificacion', name: 'Planificación de la portería', tier: 'avanzado',
        desc: 'La formación de los guardametas se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
        cost: 40, durationWeeks: 20, affinityAttr: 'colocacion',
        requires: { all: ['por.metodo.sesiones'], any: [] },
        effects: [{ key: 'portero_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'colocacion' }] },
      { id: 'por.metodo.direccion', name: 'Dirección de la formación de porteros', tier: 'experto',
        desc: 'La escuela de porteros del club se convierte en referencia: la formación de los guardametas roza el techo que el trabajo permite.',
        cost: 84, durationWeeks: 36, affinityAttr: 'tecnica',
        requires: { all: ['por.metodo.planificacion'], any: ['por.tecnica.colocacion', 'por.pies.distribucion', 'por.consistencia.preparacion'] },
        effects: [{ key: 'portero_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'tecnica' }] }
    ]
  });

  /* Técnica específica de portero (familias 1-6 y 9 de la referencia,
     colapsadas honestamente): reflejos, colocación, blocaje, desvíos,
     juego aéreo, uno contra uno y anticipación son LA MISMA dimensión en
     este motor — el atributo PO — así que la rama los nombra como lo que
     son: capas de profundidad de un solo oficio. El efecto acelera la
     formación del portero cuando trabaja su faceta específica (PO), con
     consumidor trainWeek y composición acotada junto al método. */
  defBranch({
    id: 'por.tecnica', role: 'porteros', name: 'Técnica de portero',
    nodes: [
      { id: 'por.tecnica.reflejos', name: 'Reflejos y reacción', tier: 'fundamentos',
        desc: 'Los reflejos se entrenan con método propio: la formación específica del portero rinde más.',
        cost: 12, durationWeeks: 6, affinityAttr: 'reflejos',
        effects: [{ key: 'portero_po', magnitude: 0.5, scaling: 'quality', scalingAttr: 'reflejos' }] },
      { id: 'por.tecnica.colocacion', name: 'Colocación y ángulos', tier: 'intermedio',
        desc: 'La colocación se convierte en ciencia: la formación específica del portero rinde mucho más.',
        cost: 22, durationWeeks: 12, affinityAttr: 'colocacion',
        requires: { all: ['por.tecnica.reflejos'], any: [] },
        effects: [{ key: 'portero_po', magnitude: 0.65, scaling: 'quality', scalingAttr: 'colocacion' }] },
      { id: 'por.tecnica.aereo', name: 'Juego aéreo y salidas', tier: 'avanzado',
        desc: 'El juego aéreo se trabaja con volumen y criterio: la formación específica del portero roza su techo de rendimiento.',
        cost: 38, durationWeeks: 20, affinityAttr: 'juego_aereo',
        requires: { all: ['por.tecnica.colocacion'], any: [] },
        effects: [{ key: 'portero_po', magnitude: 0.8, scaling: 'quality', scalingAttr: 'juego_aereo' }] }
    ]
  });

  /* Juego con los pies y distribución (familias 7-8 de la referencia): la
     salida del balón sí existe en el motor — el PA del portero es
     entrenable y alimenta su acierto de pase en el partido — así que la
     rama acelera su formación. Es honestamente más corta y más barata: su
     peso en el modelo de partido es menor que el de la parada y el árbol
     no finge otra cosa. */
  defBranch({
    id: 'por.pies', role: 'porteros', name: 'Juego con los pies y distribución',
    nodes: [
      { id: 'por.pies.fundamentos', name: 'Juego con los pies', tier: 'fundamentos',
        desc: 'El portero trabaja el balón en los pies: su formación del pase rinde más.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tecnica',
        effects: [{ key: 'portero_pies', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'por.pies.distribucion', name: 'Distribución corta y larga', tier: 'intermedio',
        desc: 'La salida del balón se entrena como una faceta más: la formación del pase del portero rinde mucho más.',
        cost: 20, durationWeeks: 12, affinityAttr: 'tecnica',
        requires: { all: ['por.pies.fundamentos'], any: [] },
        effects: [{ key: 'portero_pies', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tecnica' }] }
    ]
  });

  /* Concentración y consistencia (familias 10-11 de la referencia): la
     comunicación defensiva no existe como mecánica y no se finge — lo que
     sí existe es la forma del jugador, que cae con el desgaste de cada
     partido y modula la fuerza del equipo. La rama mitiga esa pérdida en
     el portero con el consumidor nuevo keeperFormMul: efecto acotado,
     multiplicativo y compuesto con el entrenamiento de forma, nunca
     sustituto. */
  defBranch({
    id: 'por.consistencia', role: 'porteros', name: 'Concentración y consistencia',
    nodes: [
      { id: 'por.consistencia.concentracion', name: 'Concentración del portero', tier: 'fundamentos',
        desc: 'Rutinas de concentración antes y durante el partido: el portero pierde menos forma con el desgaste.',
        cost: 14, durationWeeks: 7, affinityAttr: 'colocacion',
        effects: [{ key: 'portero_consistencia', magnitude: 0.5, scaling: 'quality', scalingAttr: 'colocacion' }] },
      { id: 'por.consistencia.preparacion', name: 'Preparación del partido', tier: 'intermedio',
        desc: 'El partido se prepara con vídeo y ritual propio: la forma del portero se resiente mucho menos con el desgaste.',
        cost: 22, durationWeeks: 12, affinityAttr: 'colocacion',
        requires: { all: ['por.consistencia.concentracion'], any: [] },
        effects: [{ key: 'portero_consistencia', magnitude: 0.7, scaling: 'quality', scalingAttr: 'colocacion' }] },
      { id: 'por.consistencia.consistencia', name: 'Consistencia del guardameta', tier: 'avanzado',
        desc: 'La regularidad se convierte en oficio: el portero apenas pierde forma con el desgaste de la temporada.',
        cost: 38, durationWeeks: 20, affinityAttr: 'reflejos',
        requires: { all: ['por.consistencia.preparacion'], any: [] },
        effects: [{ key: 'portero_consistencia', magnitude: 0.85, scaling: 'quality', scalingAttr: 'reflejos' }] }
    ]
  });

  /* ---------- F3.5: los árboles reales de la cantera — entrenador juvenil,
     coordinador de inferiores y director de cantera (matriz C8 y C-ANX) ----------

     La medición de consumidores reales que gobierna el diseño:
     · trainWeek (atributos): los sub-21 de la plantilla entrenan con
       filialBoost = 1 + filial_evolucion×0.3 + coordFx×0.25 — las DOS plazas
       suman ADITIVAMENTE en el mismo multiplicador, cada una con su
       coeficiente. Las dimensiones entrenadas son reales y distinguibles:
       VE/RE/CA/PA/AG/FE/EN/TI según la categoría de trabajo del jugador.
     · trainWeek (conversión posicional): el mismo filialBoost multiplica los
       puntos de la adaptación a la nueva posición de los sub-21.
     · promote: la media de debut de una perla es
       clamp(round(pot×0.75) - (4 - round(juvFx×3)) + (h%3), 50, 70) — juvFx
       era el máximo de cuatro claves con exactamente el mismo efecto.
     · la regeneración de la cantera entre temporadas (regenYouth) es
       territorio de composición: el mundo se recalcula bit a bit desde la
       semilla en cada transición y ningún efecto del usuario puede entrar
       ahí sin romper ese contrato — por eso filial_calidad NO se cablea
       jamás (documentado, no fingido).

     Las decisiones de fusión/diferenciación, plaza a plaza:
     · entrenador_juvenil — FUSIÓN: sus cuatro especies producían el mismo
       efecto mecánico en promote componiendo por máximo — mismo problema que
       porteros, mismo remedio: clave unificada juvenil_metodo con anclas
       legacy.entrenador_juvenil.metodo_<spec> sobre la característica
       original de cada especie. La diferenciación real llega por el
       CONOCIMIENTO investigable, no por la especie de nacimiento: la
       formación técnica y física de los jóvenes rinde por dimensión
       entrenada (PA/AG/TI vs VE/RE/FE — territorio real medible) y la
       adaptación posicional acelera la conversión de demarcación.
     · coord_inferiores — FUSIÓN: tres especies, un solo efecto en trainWeek
       componiendo por máximo. Clave unificada coord_estructura. Su árbol es
       honestamente una sola rama troncal profunda — su oficio ES la
       estructura — más la rama posicional compartida con el juvenil.
     · cantera — NO HAY FUSIÓN porque no hay nada que fundir: solo la especie
       formador producía efecto (filial_evolucion, cableado desde siempre).
       La tecnico se cablea AHORA con consumidor real nuevo (el desarrollo
       técnico de los jóvenes en trainWeek — precedente menos_lesiones de
       F3.3) y las otras dos quedan huérfanas documentadas: filial_calidad es
       territorio de composición (arriba) y filial_eficiencia es
       semánticamente el mismo efecto que filial_evolucion — cablearla sería
       renombrar, exactamente lo que esta línea prohíbe. */

  /* El método de formación de juveniles: la casa de la fusión y la rama
     troncal — las perlas suben al primer equipo más formadas (media de
     debut en promote). La escalera de nivel de un entrenador legado la
     reconoce porque su ancla fusionada ya alimenta juvenil_metodo (§E4). */
  defBranch({
    id: 'juv.metodo', role: 'entrenador_juvenil', name: 'Método de formación de juveniles',
    nodes: [
      { id: 'juv.metodo.fundamentos', name: 'Fundamentos de formación de juveniles', tier: 'fundamentos',
        desc: 'Método de trabajo con las perlas: los debutantes suben al primer equipo más formados.',
        cost: 10, durationWeeks: 5, affinityAttr: 'desarrollo',
        effects: [{ key: 'juvenil_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'desarrollo' }] },
      { id: 'juv.metodo.sesiones', name: 'Sesiones individualizadas de perlas', tier: 'intermedio',
        desc: 'Trabajo individual con cada perla según su proyección: los debutantes suben mucho más formados.',
        cost: 22, durationWeeks: 12, affinityAttr: 'desarrollo',
        requires: { all: ['juv.metodo.fundamentos'], any: [] },
        effects: [{ key: 'juvenil_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'desarrollo' }] },
      { id: 'juv.metodo.planificacion', name: 'Planificación del desarrollo juvenil', tier: 'avanzado',
        desc: 'Cada juvenil tiene su hoja de ruta hacia el primer equipo: el debut llega con la formación casi completa.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tactica',
        requires: { all: ['juv.metodo.sesiones'], any: [] },
        effects: [{ key: 'juvenil_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'juv.metodo.direccion', name: 'Dirección de la formación juvenil', tier: 'experto',
        desc: 'La escuela de juveniles del club se convierte en referencia: las perlas debutan en el techo de formación que el trabajo permite.',
        cost: 84, durationWeeks: 36, affinityAttr: 'desarrollo',
        requires: { all: ['juv.metodo.planificacion'], any: ['juv.tecnica.perfeccionamiento', 'juv.fisica.potenciacion', 'juv.posicional.reconversion'] },
        effects: [{ key: 'juvenil_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'desarrollo' }] }
    ]
  });

  /* Formación técnica de los jóvenes: el pase, el regate y el tiro son
     dimensiones entrenables REALES del motor (PA/AG/TI en TRAIN_CATS) — la
     rama acelera su formación en los sub-21, consumidor trainWeek con
     composición acotada junto al resto de la estructura. */
  defBranch({
    id: 'juv.tecnica', role: 'entrenador_juvenil', name: 'Formación técnica juvenil',
    nodes: [
      { id: 'juv.tecnica.fundamentos', name: 'Técnica individual juvenil', tier: 'fundamentos',
        desc: 'El balón se trata con mimo a diario: la formación técnica de los jóvenes — pase, regate y tiro — rinde más.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tecnica',
        effects: [{ key: 'juvenil_tecnica', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'juv.tecnica.perfeccionamiento', name: 'Perfeccionamiento técnico', tier: 'intermedio',
        desc: 'El detalle técnico se pule con repetición y criterio: la formación técnica de los jóvenes rinde mucho más.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tecnica',
        requires: { all: ['juv.tecnica.fundamentos'], any: [] },
        effects: [{ key: 'juvenil_tecnica', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'juv.tecnica.escuela', name: 'Escuela de técnica juvenil', tier: 'avanzado',
        desc: 'La técnica individual se convierte en seña de identidad: la formación técnica de los jóvenes roza su techo de rendimiento.',
        cost: 38, durationWeeks: 20, affinityAttr: 'tecnica',
        requires: { all: ['juv.tecnica.perfeccionamiento'], any: [] },
        effects: [{ key: 'juvenil_tecnica', magnitude: 0.8, scaling: 'quality', scalingAttr: 'tecnica' }] }
    ]
  });

  /* Formación física de los jóvenes: velocidad, resistencia y fuerza son
     dimensiones entrenables reales (VE/RE/FE). El cuerpo del juvenil se
     forma en sus años de cantera — consumidor trainWeek, misma composición
     acotada. */
  defBranch({
    id: 'juv.fisica', role: 'entrenador_juvenil', name: 'Formación física juvenil',
    nodes: [
      { id: 'juv.fisica.fundamentos', name: 'Desarrollo físico juvenil', tier: 'fundamentos',
        desc: 'El cuerpo del juvenil se forma sin atajos: la evolución física — velocidad, resistencia y fuerza — rinde más.',
        cost: 12, durationWeeks: 6, affinityAttr: 'desarrollo',
        effects: [{ key: 'juvenil_fisica', magnitude: 0.5, scaling: 'quality', scalingAttr: 'desarrollo' }] },
      { id: 'juv.fisica.potenciacion', name: 'Potenciación física juvenil', tier: 'intermedio',
        desc: 'La potencia y el motor se trabajan con medida: la evolución física de los jóvenes rinde mucho más.',
        cost: 22, durationWeeks: 12, affinityAttr: 'desarrollo',
        requires: { all: ['juv.fisica.fundamentos'], any: [] },
        effects: [{ key: 'juvenil_fisica', magnitude: 0.7, scaling: 'quality', scalingAttr: 'desarrollo' }] },
      { id: 'juv.fisica.maduracion', name: 'Maduración física integral', tier: 'avanzado',
        desc: 'El juvenil llega al primer equipo con el cuerpo hecho: la evolución física roza su techo de rendimiento.',
        cost: 38, durationWeeks: 20, affinityAttr: 'desarrollo',
        requires: { all: ['juv.fisica.potenciacion'], any: [] },
        effects: [{ key: 'juvenil_fisica', magnitude: 0.8, scaling: 'quality', scalingAttr: 'desarrollo' }] }
    ]
  });

  /* Adaptación posicional de los jóvenes — rama COMPARTIDA entre el
     entrenador juvenil y el coordinador de inferiores (la conversión de
     demarcación es trabajo de las dos plazas: quien la entrena a diario y
     quien organiza los equipos donde se aprende). La conversión posicional
     es un consumidor real separado del entrenamiento de atributos: los
     puntos de adaptación de los sub-21 en positionTraining. Honestamente
     más corta — es una faceta acotada del oficio, como el juego con los
     pies en porteros. */
  defBranch({
    id: 'juv.posicional', role: 'entrenador_juvenil', roles: ['entrenador_juvenil', 'coord_inferiores'],
    name: 'Adaptación posicional',
    nodes: [
      { id: 'juv.posicional.fundamentos', name: 'Adaptación posicional juvenil', tier: 'fundamentos',
        desc: 'Los jóvenes aprenden demarcaciones nuevas con criterio: la conversión posicional de los sub-21 rinde más.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tactica',
        effects: [{ key: 'adaptacion_posicional', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'juv.posicional.reconversion', name: 'Reconversión de demarcaciones', tier: 'intermedio',
        desc: 'Las reconversiones se planifican como proyectos de formación: la conversión posicional de los sub-21 rinde mucho más.',
        cost: 20, durationWeeks: 12, affinityAttr: 'evaluacion_juvenil',
        requires: { all: ['juv.posicional.fundamentos'], any: [] },
        effects: [{ key: 'adaptacion_posicional', magnitude: 0.7, scaling: 'quality', scalingAttr: 'evaluacion_juvenil' }] }
    ]
  });

  /* La estructura de las inferiores: el oficio del coordinador ES una sola
     cosa — que la máquina de las categorías inferiores no pierda desarrollo
     por fricción — y su árbol no finge otra: una rama troncal profunda que
     alimenta la clave unificada de su fusión (la escalera del coordinador
     legado la reconoce porque su ancla ya alimenta coord_estructura) más la
     rama posicional compartida de arriba. Renombrar el mismo efecto en
     ramas separadas es exactamente lo que esta línea prohíbe. */
  defBranch({
    id: 'coord.estructura', role: 'coord_inferiores', name: 'Estructura de las inferiores',
    nodes: [
      { id: 'coord.estructura.fundamentos', name: 'Organización de categorías inferiores', tier: 'fundamentos',
        desc: 'Las categorías inferiores funcionan como una sola escalera: los menores de 21 entrenan más rápido.',
        cost: 10, durationWeeks: 5, affinityAttr: 'organizacion',
        effects: [{ key: 'coord_estructura', magnitude: 0.5, scaling: 'quality', scalingAttr: 'organizacion' }] },
      { id: 'coord.estructura.transiciones', name: 'Transiciones entre categorías', tier: 'intermedio',
        desc: 'El salto entre categorías no frena a nadie: los menores de 21 entrenan mucho más rápido.',
        cost: 20, durationWeeks: 12, affinityAttr: 'organizacion',
        requires: { all: ['coord.estructura.fundamentos'], any: [] },
        effects: [{ key: 'coord_estructura', magnitude: 0.7, scaling: 'quality', scalingAttr: 'organizacion' }] },
      { id: 'coord.estructura.planificacion', name: 'Planificación de las inferiores', tier: 'avanzado',
        desc: 'La estructura entera se planifica como una línea propia del club: la progresión sub-21 rinde al máximo.',
        cost: 38, durationWeeks: 20, affinityAttr: 'planificacion',
        requires: { all: ['coord.estructura.transiciones'], any: [] },
        effects: [{ key: 'coord_estructura', magnitude: 0.85, scaling: 'quality', scalingAttr: 'planificacion' }] },
      { id: 'coord.estructura.direccion', name: 'Dirección de la estructura juvenil', tier: 'experto',
        desc: 'La estructura de las inferiores se convierte en referencia: la progresión sub-21 roza el techo que el trabajo permite.',
        cost: 80, durationWeeks: 34, affinityAttr: 'organizacion',
        requires: { all: ['coord.estructura.planificacion'], any: ['juv.posicional.reconversion'] },
        effects: [{ key: 'coord_estructura', magnitude: 0.9, scaling: 'quality', scalingAttr: 'organizacion' }] }
    ]
  });

  /* El modelo de formación de la cantera: la rama troncal del director —
     su casa de escalera desde la especie formador — y el currículum técnico
     de la casa, que cablea por fin la especie tecnico con consumidor real.
     El director no entrena a diario: su efecto es el MODELO — por eso su
     coeficiente en el consumidor es el general histórico y el técnico suma
     aparte, documentado en trainWeek. */
  defBranch({
    id: 'cant.evolucion', role: 'cantera', name: 'Modelo de formación de cantera',
    nodes: [
      { id: 'cant.evolucion.fundamentos', name: 'Modelo de formación propio', tier: 'fundamentos',
        desc: 'La cantera tiene un modelo de formación común: los juveniles del filial evolucionan más rápido.',
        cost: 10, durationWeeks: 5, affinityAttr: 'formacion',
        effects: [{ key: 'filial_evolucion', magnitude: 0.5, scaling: 'quality', scalingAttr: 'formacion' }] },
      { id: 'cant.evolucion.plan', name: 'Plan de formación del filial', tier: 'intermedio',
        desc: 'Cada etapa del filial tiene su plan de formación: los juveniles evolucionan mucho más rápido.',
        cost: 20, durationWeeks: 12, affinityAttr: 'planificacion_juvenil',
        requires: { all: ['cant.evolucion.fundamentos'], any: [] },
        effects: [{ key: 'filial_evolucion', magnitude: 0.7, scaling: 'quality', scalingAttr: 'planificacion_juvenil' }] },
      { id: 'cant.evolucion.planificacion', name: 'Planificación de la cantera', tier: 'avanzado',
        desc: 'El modelo se planifica como una línea propia del club: la evolución de los juveniles rinde al máximo.',
        cost: 38, durationWeeks: 20, affinityAttr: 'organizacion_cantera',
        requires: { all: ['cant.evolucion.plan'], any: [] },
        effects: [{ key: 'filial_evolucion', magnitude: 0.85, scaling: 'quality', scalingAttr: 'organizacion_cantera' }] },
      { id: 'cant.evolucion.direccion', name: 'Dirección del modelo de cantera', tier: 'experto',
        desc: 'El modelo de cantera del club se convierte en referencia: la evolución de los juveniles roza el techo que el trabajo permite.',
        cost: 80, durationWeeks: 34, affinityAttr: 'formacion',
        requires: { all: ['cant.evolucion.planificacion'], any: ['cant.tecnica.identidad'] },
        effects: [{ key: 'filial_evolucion', magnitude: 0.9, scaling: 'quality', scalingAttr: 'formacion' }] }
    ]
  });

  defBranch({
    id: 'cant.tecnica', role: 'cantera', name: 'Currículum técnico de cantera',
    nodes: [
      { id: 'cant.tecnica.curriculum', name: 'Currículum técnico de la casa', tier: 'fundamentos',
        desc: 'El modelo de la casa mima el balón: el desarrollo técnico de los jóvenes — pase, regate y tiro — mejora.',
        cost: 12, durationWeeks: 6, affinityAttr: 'formacion',
        effects: [{ key: 'filial_tecnica', magnitude: 0.5, scaling: 'quality', scalingAttr: 'formacion' }] },
      { id: 'cant.tecnica.identidad', name: 'Identidad técnica del filial', tier: 'intermedio',
        desc: 'La técnica se convierte en identidad de la casa: el desarrollo técnico de los jóvenes mejora mucho más.',
        cost: 22, durationWeeks: 12, affinityAttr: 'formacion',
        requires: { all: ['cant.tecnica.curriculum'], any: [] },
        effects: [{ key: 'filial_tecnica', magnitude: 0.7, scaling: 'quality', scalingAttr: 'formacion' }] },
      { id: 'cant.tecnica.sello', name: 'Sello técnico de la cantera', tier: 'avanzado',
        desc: 'El sello técnico de la cantera es referencia: el desarrollo técnico de los jóvenes roza su techo.',
        cost: 38, durationWeeks: 20, affinityAttr: 'formacion',
        requires: { all: ['cant.tecnica.identidad'], any: [] },
        effects: [{ key: 'filial_tecnica', magnitude: 0.8, scaling: 'quality', scalingAttr: 'formacion' }] }
    ]
  });

  /* ---------- F3.6: el árbol real del segundo entrenador (matriz C1,
     doc 06 entero y contrato T2 de docs/TACTICA-ESPECIALIDADES.md) ----------
     El segundo no es un rol de multiplicadores de partido: su consumidor
     principal es el ASESOR táctico. La medición previa (tacpro.html línea
     a línea) fija lo que el árbol puede gobernar con honestidad:
     · el NIVEL del asesor (0-5) — las puertas de catálogo son niveles
       efectivos por tarjeta y las tandas crecen con él: medible al decimal
       en PCFPRO.advisorAudit;
     · la COBERTURA por área (ofensiva/defensiva/desarrollo/analisis —
       binaria) — abre la puerta +1 del nivel efectivo, la vigilancia de
       la estrella rival y los umbrales de reconversión: medible;
     · la niebla de fuerza del rival (rivalSpread) — la clave info_rival
       ya cableada desde siempre: medible en la horquilla exacta.
     Lo que NO existe en el asesor no es rama: transiciones y balón parado
     no tienen catálogo propio (la pestaña de balón parado fue retirada por
     la línea táctica — verificado), roles individuales/asociaciones son
     temas cuyas puertas pertenecen a su área (separarlos sería renombrar),
     preparación de partidos vive dentro del análisis del rival, análisis
     histórico/comunicación/innovación no tienen consumidor medible hoy
     (documentado en PENDIENTE-EMPLEADOS, jamás fingido). Las cuatro parejas
     de maestrías excluyentes del doc 06 esperan a F7 como toda la línea.

     La gramática del consumidor (seedTacPro, contrato T2 intacto — mismas
     áreas, mismas puertas):
       nivel del asesor = 0.6 × (lvl5 del profesional + Σ fx asesor_*)
       cobertura[área]  = cobertura de escuela (spec, la vía de siempre)
                          O fx asesor_<área> > 0 (la extensión del árbol)
     La veteranía y el conocimiento pesan IGUAL (×0.6): el profesional
     senior rinde desde el primer día en su escuela — la cobertura +1 de
     la vía spec preserva esa experiencia — y la profundidad investigada
     es lo que lo acerca al techo. Las cinco claves solo las producen
     nodos del segundo, así que la lectura agregada del plantel es la del
     propio profesional: si se va, todo muere solo (principio 4).
     La escalera de nivel del legado es INERTE en este árbol por
     construcción documentada: las claves asesor_* no existían en el
     sistema anterior y la guarda estricta jamás puede cubrirlas — igual
     que las claves de dimensión de F3.5. La cobertura de escuela de los
     legados se preserva bit a bit por la continuidad del spec (emp.spec
     sobrevive a la migración como identidad de origen). */

  /* Inteligencia táctica (doc 06 #1+#11+#14 — lectura de estructuras,
     detección y método de análisis: una sola sustancia transversal, la
     lectura base que el spec reserva al nivel). La rama troncal: alimenta
     la clave asesor_metodo, el componente del nivel que gobierna los
     temas sin área (diagnóstico, planes y esquemas nunca tienen cobertura
     — su profundidad ES el nivel). */
  defBranch({
    id: 'seg.metodo', role: 'segundo', name: 'Inteligencia táctica',
    nodes: [
      { id: 'seg.metodo.fundamentos', name: 'Fundamentos de inteligencia táctica', tier: 'fundamentos',
        desc: 'El método de lectura del juego ordena el análisis: las propuestas del asesor ganan en profundidad.',
        cost: 10, durationWeeks: 5, affinityAttr: 'asistencia_tactica',
        effects: [{ key: 'asesor_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'asistencia_tactica' }] },
      { id: 'seg.metodo.modelos', name: 'Modelos de análisis de juego', tier: 'intermedio',
        desc: 'Estructuras, espacios y superioridades leídos con modelo propio: el asesor diagnostica con mucho más recorrido.',
        cost: 22, durationWeeks: 12, affinityAttr: 'asistencia_tactica',
        requires: { all: ['seg.metodo.fundamentos'], any: [] },
        effects: [{ key: 'asesor_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'asistencia_tactica' }] },
      { id: 'seg.metodo.lectura', name: 'Lectura avanzada de estructuras', tier: 'avanzado',
        desc: 'Las estructuras y las distancias entre líneas se leen de un vistazo: el nivel de análisis del asesor roza el techo.',
        cost: 40, durationWeeks: 20, affinityAttr: 'observacion',
        requires: { all: ['seg.metodo.modelos'], any: [] },
        effects: [{ key: 'asesor_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'observacion' }] },
      { id: 'seg.metodo.direccion', name: 'Dirección de la inteligencia táctica', tier: 'experto',
        desc: 'El análisis del cuerpo técnico trabaja como una sola mente: la inteligencia táctica del asesor roza el techo que el estudio permite.',
        cost: 84, durationWeeks: 36, affinityAttr: 'asistencia_tactica',
        requires: { all: ['seg.metodo.lectura'], any: ['seg.ataque.progresion', 'seg.defensa.presion', 'seg.rival.patrones', 'seg.desarrollo.reconversion'] },
        effects: [{ key: 'asesor_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'asistencia_tactica' }] }
    ]
  });

  /* Ataque organizado (doc 06 #2): salida, progresión, amplitud y
     ocupación del área. Su consumidor medible: la cobertura ofensiva del
     asesor (los temas ataque/jugadas/asociaciones) y el componente del
     nivel — las jugadas de nivel 3 (sobrecarga, trampa, permuta) se abren
     antes y la construcción de jugadas ofensivas se ajusta mejor. La casa
     natural de la escuela estratega. */
  defBranch({
    id: 'seg.ataque', role: 'segundo', name: 'Ataque organizado',
    nodes: [
      { id: 'seg.ataque.fundamentos', name: 'Fundamentos de ataque organizado', tier: 'fundamentos',
        desc: 'La salida, la progresión y la ocupación del área se estudian con método: el asesor amplía su lectura ofensiva.',
        cost: 12, durationWeeks: 6, affinityAttr: 'asistencia_tactica',
        effects: [{ key: 'asesor_ofensiva', magnitude: 0.5, scaling: 'quality', scalingAttr: 'asistencia_tactica' }] },
      { id: 'seg.ataque.progresion', name: 'Progresión y ocupación de espacios', tier: 'intermedio',
        desc: 'La progresión y la ocupación del área se convierten en ciencia: el asesor lee el ataque con mucha más profundidad.',
        cost: 22, durationWeeks: 12, affinityAttr: 'asistencia_tactica',
        requires: { all: ['seg.ataque.fundamentos'], any: [] },
        effects: [{ key: 'asesor_ofensiva', magnitude: 0.7, scaling: 'quality', scalingAttr: 'asistencia_tactica' }] },
      { id: 'seg.ataque.diseno', name: 'Diseño ofensivo integral', tier: 'avanzado',
        desc: 'El ataque del equipo se diseña como una obra completa: la lectura ofensiva del asesor roza su techo.',
        cost: 38, durationWeeks: 20, affinityAttr: 'asistencia_tactica',
        requires: { all: ['seg.ataque.progresion'], any: [] },
        effects: [{ key: 'asesor_ofensiva', magnitude: 0.8, scaling: 'quality', scalingAttr: 'asistencia_tactica' }] }
    ]
  });

  /* Organización defensiva (doc 06 #3): bloque, presión, coberturas y
     repliegue. Consumidor medible: la cobertura defensiva (los temas
     defensa/dual — la vigilancia de la estrella es del análisis, no de
     esta rama) y el componente del nivel; las jugadas de presión se
     construyen con más detalle. */
  defBranch({
    id: 'seg.defensa', role: 'segundo', name: 'Organización defensiva',
    nodes: [
      { id: 'seg.defensa.fundamentos', name: 'Fundamentos de organización defensiva', tier: 'fundamentos',
        desc: 'El bloque, la presión y las coberturas se estudian con método: el asesor amplía su lectura defensiva.',
        cost: 12, durationWeeks: 6, affinityAttr: 'asistencia_tactica',
        effects: [{ key: 'asesor_defensiva', magnitude: 0.5, scaling: 'quality', scalingAttr: 'asistencia_tactica' }] },
      { id: 'seg.defensa.presion', name: 'Presión y coberturas coordinadas', tier: 'intermedio',
        desc: 'La presión tras pérdida y las coberturas se coordinan como un solo mecanismo: el asesor lee la defensa con mucha más profundidad.',
        cost: 22, durationWeeks: 12, affinityAttr: 'asistencia_tactica',
        requires: { all: ['seg.defensa.fundamentos'], any: [] },
        effects: [{ key: 'asesor_defensiva', magnitude: 0.7, scaling: 'quality', scalingAttr: 'asistencia_tactica' }] },
      { id: 'seg.defensa.bloque', name: 'Dirección del bloque defensivo', tier: 'avanzado',
        desc: 'El bloque defensivo se mueve como una unidad: la lectura defensiva del asesor roza su techo.',
        cost: 38, durationWeeks: 20, affinityAttr: 'observacion',
        requires: { all: ['seg.defensa.presion'], any: [] },
        effects: [{ key: 'asesor_defensiva', magnitude: 0.8, scaling: 'quality', scalingAttr: 'observacion' }] }
    ]
  });

  /* Análisis del rival (doc 06 #6+#10): patrones, jugadores clave,
     debilidades y la preparación del plan — la rama más rica del puesto
     porque tiene DOS consumidores reales medibles: la niebla de fuerza
     del rival (rivalSpread, la clave info_rival cableada desde siempre —
     la profundidad compone por máximo con la ancla del analista de
     nacimiento, jamás se apila) y la cobertura de análisis del asesor
     (el tema rival y la vigilancia de la estrella). La casa natural del
     analista táctico: su ancla legacy ya alimenta info_rival — convive,
     no se funde (las demás especies no eran el mismo efecto: no hay
     fusión en esta plaza). */
  defBranch({
    id: 'seg.rival', role: 'segundo', name: 'Análisis del rival',
    nodes: [
      { id: 'seg.rival.fundamentos', name: 'Fundamentos de análisis del rival', tier: 'fundamentos',
        desc: 'Los patrones del próximo rival se estudian con método: la valoración previa del equipo contrario afina.',
        cost: 12, durationWeeks: 6, affinityAttr: 'observacion',
        effects: [
          { key: 'info_rival', magnitude: 0.5, scaling: 'quality', scalingAttr: 'observacion' },
          { key: 'asesor_analisis', magnitude: 0.5, scaling: 'quality', scalingAttr: 'observacion' }
        ] },
      { id: 'seg.rival.patrones', name: 'Patrones y jugadores clave', tier: 'intermedio',
        desc: 'Los patrones y las referencias del rival no tienen secretos: la valoración previa afina mucho más.',
        cost: 22, durationWeeks: 12, affinityAttr: 'observacion',
        requires: { all: ['seg.rival.fundamentos'], any: [] },
        effects: [
          { key: 'info_rival', magnitude: 0.7, scaling: 'quality', scalingAttr: 'observacion' },
          { key: 'asesor_analisis', magnitude: 0.7, scaling: 'quality', scalingAttr: 'observacion' }
        ] },
      { id: 'seg.rival.adaptacion', name: 'Adaptación al rival', tier: 'avanzado',
        desc: 'El plan se adapta al rival de cada semana: la valoración previa queda casi exacta.',
        cost: 38, durationWeeks: 20, affinityAttr: 'observacion',
        requires: { all: ['seg.rival.patrones'], any: [] },
        effects: [
          { key: 'info_rival', magnitude: 0.85, scaling: 'quality', scalingAttr: 'observacion' },
          { key: 'asesor_analisis', magnitude: 0.85, scaling: 'quality', scalingAttr: 'observacion' }
        ] }
    ]
  });

  /* Desarrollo posicional (doc 06 #9): reconversión y aprendizaje de
     demarcaciones de la plantilla ADULTA — territorio distinto de la rama
     compartida de la cantera (juv.posicional trabaja los sub-21; aquí el
     segundo lee a los mayores). Consumidor medible: la cobertura de
     desarrollo del asesor — el tema roles abre sus puertas y el ayudante
     detecta los perfiles reconvertibles en la frontera. La aceleración
     del propio entrenamiento de reconversión adulto queda documentada
     como candidata (su gramática vive en el entrenamiento posicional
     fino, territorio de otra línea en el working tree). */
  defBranch({
    id: 'seg.desarrollo', role: 'segundo', name: 'Desarrollo posicional',
    nodes: [
      { id: 'seg.desarrollo.fundamentos', name: 'Fundamentos de desarrollo posicional', tier: 'fundamentos',
        desc: 'Las reconversiones de demarcación se leen con criterio: el asesor detecta antes los perfiles reconvertibles.',
        cost: 12, durationWeeks: 6, affinityAttr: 'entrenamiento',
        effects: [{ key: 'asesor_desarrollo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'seg.desarrollo.reconversion', name: 'Reconversión posicional avanzada', tier: 'intermedio',
        desc: 'Las reconversiones se planifican como proyectos del primer equipo: el asesor detecta los casos frontera con mucha más precisión.',
        cost: 20, durationWeeks: 12, affinityAttr: 'entrenamiento',
        requires: { all: ['seg.desarrollo.fundamentos'], any: [] },
        effects: [{ key: 'asesor_desarrollo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'entrenamiento' }] }
    ]
  });

  /* ---------- F3.7: los árboles reales del preparador físico y el médico
     (matriz C-ANX de docs/PENDIENTE-EMPLEADOS, discrepancia §D-14: la
     mayor deuda de efectos del sistema viejo — las dos plazas rendían
     ENTERAS por el puente de nivel y sus cinco especies eran huérfanas)
     ----------
     La gramática de los consumidores recableados, medida en league.js:
       · ritmo de entrenamiento: prep = 0.7 + min(fisico_equilibrado,1)×0.75
         — el suelo 0.7 del puesto vacante NO se mueve (continuidad exacta
         de la frontera inferior) y el techo 1.45 del nivel-10 legado se
         acerca con la profundidad experta, nunca se rompe;
       · capacidades por dimensión: velocidad_plus acelera el trabajo de VE
         y fuerza_plus el de FE con coef ×0.2 (composición multiplicativa
         propia, acotada por la propia clave ≤1 — nunca dentro del tope
         filial porque el preparador trabaja con TODA la plantilla);
       · resistencia_plus mitiga el coste de forma del partido en
         enduranceFormMul (coef ×0.5, tope 0.5 — exactamente lo que su
         especie prometía: «mantiene mejor el esfuerzo en los partidos»);
       · forma_recupera alimenta la recuperación semanal de los no
         titulares: 5 + min(forma_recupera,1)×5 — mismo suelo 5 de siempre,
         mismo techo +5 del nivel-10 legado acercado por la profundidad;
       · gestion_medica sustituye la aceleración general por nivel del
         médico en injuriesWeek con coef ×0.5 (calibración: la ancla
         típica 0.6 reproduce exactamente el 0.3 del nivel-6 legado) y
         musculares_cortas suma en la familia muscular de scopedRecovery
         con coef ×0.25 dentro del tope combinado 0.5 intacto;
       · injuryChance pierde el término de nivel entero: la prevención es
         oficio investigado (menos_lesiones), nunca veteranía pelada.
     REGLA DE ORO intacta — lo que queda FUERA documentado en la matriz:
     diagnóstico (no existen decisiones de incertidumbre en vivo que lo
     consuman — doctrina F3.3; lesiones_precisas sigue huérfana
     documentada en migración, jamás fingida) y la aceleración del
     entrenamiento de RE (la resistencia de partido y la de gimnasio son
     el mismo oficio con un solo consumidor honesto por clave: el partido,
     que es lo que su especie siempre dijo). */
  defBranch({
    id: 'prep.cargas', role: 'preparador', name: 'Cargas y metodología',
    nodes: [
      /* la rama del ritmo de entrenamiento — el territorio del puente de
         nivel muerto: la metodología de cargas es lo que hace rendir el
         trabajo semanal de la plantilla entera. Alimenta la clave de la
         especie integral (fisico_equilibrado), que era huérfana desde el
         sistema anterior y aquí se cablea por fin */
      { id: 'prep.cargas.fundamentos', name: 'Fundamentos de cargas', tier: 'fundamentos',
        desc: 'Método para repartir el esfuerzo semanal: el trabajo de entrenamiento de la plantilla rinde más.',
        cost: 12, durationWeeks: 6, affinityAttr: 'resistencia',
        effects: [{ key: 'fisico_equilibrado', magnitude: 0.5, scaling: 'quality', scalingAttr: 'resistencia' }] },
      { id: 'prep.cargas.periodizacion', name: 'Periodización del esfuerzo', tier: 'intermedio',
        desc: 'El esfuerzo se planifica en ciclos sobre el calendario real: el rendimiento del entrenamiento sube de verdad.',
        cost: 22, durationWeeks: 12, affinityAttr: 'resistencia',
        requires: { all: ['prep.cargas.fundamentos'], any: [] },
        effects: [{ key: 'fisico_equilibrado', magnitude: 0.7, scaling: 'quality', scalingAttr: 'resistencia' }] },
      { id: 'prep.cargas.direccion', name: 'Dirección de la preparación física', tier: 'avanzado',
        desc: 'La preparación física gobierna el rendimiento del club: el entrenamiento roza el máximo que el oficio permite.',
        cost: 40, durationWeeks: 20, affinityAttr: 'resistencia',
        requires: { all: ['prep.cargas.periodizacion'], any: [] },
        effects: [{ key: 'fisico_equilibrado', magnitude: 0.85, scaling: 'quality', scalingAttr: 'resistencia' }] }
    ]
  });

  defBranch({
    id: 'prep.capacidades', role: 'preparador', name: 'Capacidades físicas',
    nodes: [
      /* las cadenas por dimensión: cada una acelera el entrenamiento de su
         atributo (VE/FE) o mitiga el coste de forma del partido
         (resistencia — exactamente lo que la especie siempre prometió).
         La composición por máximo entre profesionales es la de siempre:
         dos preparadores no se apilan en la misma clave */
      { id: 'prep.capacidades.velocidad', name: 'Trabajo de velocidad', tier: 'fundamentos',
        desc: 'Protocolos de velocidad con método: el trabajo de velocidad de la plantilla rinde más.',
        cost: 12, durationWeeks: 6, affinityAttr: 'velocidad',
        effects: [{ key: 'velocidad_plus', magnitude: 0.5, scaling: 'quality', scalingAttr: 'velocidad' }] },
      { id: 'prep.capacidades.velocidad_explosiva', name: 'Velocidad explosiva', tier: 'intermedio',
        desc: 'Gestos explosivos medidos y progresados: el trabajo de velocidad rinde mucho más.',
        cost: 22, durationWeeks: 12, affinityAttr: 'velocidad',
        requires: { all: ['prep.capacidades.velocidad'], any: [] },
        effects: [{ key: 'velocidad_plus', magnitude: 0.7, scaling: 'quality', scalingAttr: 'velocidad' }] },
      { id: 'prep.capacidades.fuerza', name: 'Trabajo de fuerza', tier: 'fundamentos',
        desc: 'Fuerza funcional aplicada al gesto futbolístico: el trabajo de fuerza de la plantilla rinde más.',
        cost: 12, durationWeeks: 6, affinityAttr: 'fuerza',
        effects: [{ key: 'fuerza_plus', magnitude: 0.5, scaling: 'quality', scalingAttr: 'fuerza' }] },
      { id: 'prep.capacidades.fuerza_maxima', name: 'Fuerza máxima y potencia', tier: 'intermedio',
        desc: 'Cargas de fuerza dosificadas con precisión: el trabajo de fuerza rinde mucho más.',
        cost: 22, durationWeeks: 12, affinityAttr: 'fuerza',
        requires: { all: ['prep.capacidades.fuerza'], any: [] },
        effects: [{ key: 'fuerza_plus', magnitude: 0.7, scaling: 'quality', scalingAttr: 'fuerza' }] },
      { id: 'prep.capacidades.resistencia', name: 'Trabajo de resistencia', tier: 'fundamentos',
        desc: 'Base aeróbica construida con método: el equipo mantiene mejor el esfuerzo en los partidos.',
        cost: 12, durationWeeks: 6, affinityAttr: 'resistencia',
        effects: [{ key: 'resistencia_plus', magnitude: 0.5, scaling: 'quality', scalingAttr: 'resistencia' }] },
      { id: 'prep.capacidades.resistencia_especifica', name: 'Resistencia específica', tier: 'intermedio',
        desc: 'Resistencia al esfuerzo repetido del fútbol real: el equipo aguanta mucho mejor el precio de los partidos.',
        cost: 22, durationWeeks: 12, affinityAttr: 'resistencia',
        requires: { all: ['prep.capacidades.resistencia'], any: [] },
        effects: [{ key: 'resistencia_plus', magnitude: 0.7, scaling: 'quality', scalingAttr: 'resistencia' }] },
      { id: 'prep.capacidades.integral', name: 'Preparación física integral', tier: 'avanzado',
        desc: 'Las tres capacidades trabajadas como un solo sistema: velocidad, fuerza y resistencia rinden al máximo del oficio.',
        cost: 44, durationWeeks: 22, affinityAttr: 'resistencia',
        requires: { all: ['prep.capacidades.velocidad', 'prep.capacidades.fuerza', 'prep.capacidades.resistencia'],
          any: ['prep.capacidades.velocidad_explosiva', 'prep.capacidades.fuerza_maxima', 'prep.capacidades.resistencia_especifica'] },
        effects: [
          { key: 'velocidad_plus', magnitude: 0.85, scaling: 'quality', scalingAttr: 'velocidad' },
          { key: 'fuerza_plus', magnitude: 0.85, scaling: 'quality', scalingAttr: 'fuerza' },
          { key: 'resistencia_plus', magnitude: 0.85, scaling: 'quality', scalingAttr: 'resistencia' }
        ] }
    ]
  });

  defBranch({
    id: 'prep.recuperacion', role: 'preparador', name: 'Recuperación y forma',
    nodes: [
      /* la recuperación de forma ENTRE partidos de los jugadores sanos —
         territorio distinto de la recuperación de lesiones del cuerpo
         médico (scopedRecovery): aquí no hay baja, hay cansancio */
      { id: 'prep.recuperacion.fundamentos', name: 'Fundamentos de recuperación atlética', tier: 'fundamentos',
        desc: 'Protocolos de descarga y regeneración del jugador sano: la forma se recupera más rápido entre partidos.',
        cost: 12, durationWeeks: 6, affinityAttr: 'recuperacion',
        effects: [{ key: 'forma_recupera', magnitude: 0.5, scaling: 'quality', scalingAttr: 'recuperacion' }] },
      { id: 'prep.recuperacion.regeneracion', name: 'Regeneración avanzada', tier: 'intermedio',
        desc: 'Trabajo regenerativo individualizado por posición y edad: la forma vuelve mucho más rápido.',
        cost: 22, durationWeeks: 12, affinityAttr: 'recuperacion',
        requires: { all: ['prep.recuperacion.fundamentos'], any: [] },
        effects: [{ key: 'forma_recupera', magnitude: 0.7, scaling: 'quality', scalingAttr: 'recuperacion' }] },
      { id: 'prep.recuperacion.gestion_fatiga', name: 'Gestión integral de la fatiga', tier: 'avanzado',
        desc: 'La fatiga se mide y se gestiona como una ciencia: la plantilla llega fresca a casi todos los partidos.',
        cost: 40, durationWeeks: 20, affinityAttr: 'recuperacion',
        requires: { all: ['prep.recuperacion.regeneracion'], any: [] },
        effects: [{ key: 'forma_recupera', magnitude: 0.85, scaling: 'quality', scalingAttr: 'recuperacion' }] }
    ]
  });

  defBranch({
    id: 'med.prevencion', role: 'medico', name: 'Prevención médica',
    nodes: [
      /* la prevención del médico alimenta la MISMA clave que la del fisio
         (menos_lesiones, composición por máximo — dos profesionales de la
         prevención no se apilan): el médico organiza la vigilancia y el
         fisio trabaja el día a día — territorio compartido honesto que
         ya documentó F3.3 al cablear injuryChance */
      { id: 'med.prevencion.fundamentos', name: 'Fundamentos de prevención médica', tier: 'fundamentos',
        desc: 'Vigilancia médica sistemática de la plantilla: el equipo se lesiona menos.',
        cost: 12, durationWeeks: 6, affinityAttr: 'prevencion',
        effects: [{ key: 'menos_lesiones', magnitude: 0.5, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'med.prevencion.vigilancia', name: 'Vigilancia de cargas médicas', tier: 'intermedio',
        desc: 'Controles médicos periódicos con lectura de fatiga: muchas lesiones se cortan antes de nacer.',
        cost: 22, durationWeeks: 12, affinityAttr: 'prevencion',
        requires: { all: ['med.prevencion.fundamentos'], any: [] },
        effects: [{ key: 'menos_lesiones', magnitude: 0.7, scaling: 'quality', scalingAttr: 'prevencion' }] },
      { id: 'med.prevencion.cultura', name: 'Cultura de la prevención', tier: 'avanzado',
        desc: 'La prevención es la doctrina del club entero: la probabilidad de lesión roza el mínimo que la medicina permite.',
        cost: 40, durationWeeks: 20, affinityAttr: 'prevencion',
        requires: { all: ['med.prevencion.vigilancia'], any: [] },
        effects: [{ key: 'menos_lesiones', magnitude: 0.85, scaling: 'quality', scalingAttr: 'prevencion' }] }
    ]
  });

  defBranch({
    id: 'med.cuerpo', role: 'medico', name: 'Cuerpo médico',
    nodes: [
      /* la organización del servicio médico alimenta gestion_medica — la
         especie deportiva cableada por fin — que sustituye la aceleración
         por nivel en injuriesWeek; la subcadena muscular alimenta
         musculares_cortas en la familia muscular de scopedRecovery (coef
         propio ×0.25, tope combinado 0.5 intacto — el médico no es el
         especialista de la recuperación, es quien dirige la medicina) */
      { id: 'med.cuerpo.organizacion', name: 'Organización del servicio médico', tier: 'fundamentos',
        desc: 'Historiales, protocolos y coordinación del servicio: las bajas se gestionan mejor y recuperan antes.',
        cost: 12, durationWeeks: 6, affinityAttr: 'evaluacion',
        effects: [{ key: 'gestion_medica', magnitude: 0.5, scaling: 'quality', scalingAttr: 'evaluacion' }] },
      { id: 'med.cuerpo.protocolos', name: 'Protocolos clínicos avanzados', tier: 'intermedio',
        desc: 'Protocolos de tratamiento homogéneos y medidos: la gestión médica de las bajas rinde mucho más.',
        cost: 22, durationWeeks: 12, affinityAttr: 'evaluacion',
        requires: { all: ['med.cuerpo.organizacion'], any: [] },
        effects: [{ key: 'gestion_medica', magnitude: 0.7, scaling: 'quality', scalingAttr: 'evaluacion' }] },
      { id: 'med.cuerpo.direccion', name: 'Dirección del cuerpo médico', tier: 'avanzado',
        desc: 'El servicio médico trabaja como un solo organismo: las bajas recuperan al máximo que la medicina general permite.',
        cost: 40, durationWeeks: 20, affinityAttr: 'evaluacion',
        requires: { all: ['med.cuerpo.protocolos'], any: [] },
        effects: [{ key: 'gestion_medica', magnitude: 0.85, scaling: 'quality', scalingAttr: 'evaluacion' }] },
      { id: 'med.cuerpo.muscular', name: 'Patología muscular', tier: 'fundamentos',
        desc: 'Criterio clínico específico de la familia muscular, la más común de la enfermería: esas lesiones duran menos.',
        cost: 12, durationWeeks: 6, affinityAttr: 'seguimiento',
        effects: [{ key: 'musculares_cortas', magnitude: 0.5, scaling: 'quality', scalingAttr: 'seguimiento' }] },
      { id: 'med.cuerpo.muscular_profunda', name: 'Medicina muscular avanzada', tier: 'intermedio',
        desc: 'Lectura fina de la fibra y del parte de carga: las lesiones musculares acortan de verdad su duración.',
        cost: 22, durationWeeks: 12, affinityAttr: 'seguimiento',
        requires: { all: ['med.cuerpo.muscular'], any: [] },
        effects: [{ key: 'musculares_cortas', magnitude: 0.7, scaling: 'quality', scalingAttr: 'seguimiento' }] }
    ]
  });

  /* ---------- F3.8: los árboles reales de dirección deportiva, economía,
     instalaciones y análisis de rivales (matriz C-ANX — las cuatro plazas
     que quedaban rindiendo por la especie de nacimiento sin árbol propio).
     Inventario medido al cerrar F3.7: cada una de estas plazas tiene UN
     solo efecto con consumidor real hoy, así que cada árbol es UNA rama
     con la cadena de ese oficio (0.5 → 0.7 → 0.85 en la gramática de la
     línea, costes 12/22/40 y 6/12/20 semanas) — la regla de oro prohíbe
     inflar el catálogo con nodos decorativos y el rehabilitador ya era
     precedente de plaza de una sola rama. Cada cadena alimenta LA MISMA
     clave que la especie de nacimiento y escala sobre LA MISMA
     característica del FX_ATTR — la profundidad jamás renombra el efecto:
     el máximo manda y los coeficientes del consumidor no se mueven.
     Lo que NO entra (huérfanos documentados, no se fingen): las alertas y
     la coherencia de plantilla del director (no existe hoy consumidor
     honesto de composición de plantilla) y las inversiones, el crédito y
     la previsión del financiero (territorio económico de F6 si se
     aborda). El rendimiento de instalaciones y la optimización de
     recursos dejaron de ser huérfanos en F-14 (spec estadio: los leen
     gateEstimate y stadiumCatalog) — sus especies ya generan ancla
     compat y el árbol conserva su única rama de obras; ramas de
     mantenimiento quedan para una tarea futura si hace falta. */
  defBranch({
    id: 'dir.mercado', role: 'director', name: 'Mercado y fichajes',
    nodes: [
      /* el oficio del director deportivo medible hoy: cerrar operaciones de
         mercado a mejor precio (transferPrice, coef ×0.10 intacto — compone
         con el mejores_condiciones del secretario como siempre). La red de
         representantes y la dirección del mercado son profundidad del MISMO
         oficio sobre la misma clave, escalando por negociacion — la
         característica que alimenta el efecto desde el sistema anterior */
      { id: 'dir.mercado.negociacion', name: 'Negociación de traspasos', tier: 'fundamentos',
        desc: 'La operación de mercado se prepara con método propio: los traspasos del club salen mejor de precio.',
        cost: 12, durationWeeks: 6, affinityAttr: 'negociacion',
        effects: [{ key: 'fichajes_mas_baratos', magnitude: 0.5, scaling: 'quality', scalingAttr: 'negociacion' }] },
      { id: 'dir.mercado.representantes', name: 'Red de representantes', tier: 'intermedio',
        desc: 'Contactos vivos con representantes e intermediarios en todos los mercados: los traspasos salen mucho mejor de precio.',
        cost: 22, durationWeeks: 12, affinityAttr: 'negociacion',
        requires: { all: ['dir.mercado.negociacion'], any: [] },
        effects: [{ key: 'fichajes_mas_baratos', magnitude: 0.7, scaling: 'quality', scalingAttr: 'negociacion' }] },
      { id: 'dir.mercado.direccion', name: 'Dirección de mercado', tier: 'avanzado',
        desc: 'La dirección deportiva gobierna el mercado entero del club: los precios de fichaje rozan el mejor cierre que el oficio permite.',
        cost: 40, durationWeeks: 20, affinityAttr: 'negociacion',
        requires: { all: ['dir.mercado.representantes'], any: [] },
        effects: [{ key: 'fichajes_mas_baratos', magnitude: 0.85, scaling: 'quality', scalingAttr: 'negociacion' }] }
    ]
  });

  defBranch({
    id: 'fin.control', role: 'financiero', name: 'Control económico',
    nodes: [
      /* el oficio del director financiero medible hoy: el coste operativo
         del staff en las nóminas semanales (weeklyWages, coef ×0.06
         intacto — las nóminas de los jugadores jamás las toca: el
         financiero ordena la estructura, no los contratos deportivos) */
      { id: 'fin.control.presupuesto', name: 'Ordenación del presupuesto', tier: 'fundamentos',
        desc: 'Las partidas del club se ordenan con método: la estructura cuesta menos cada semana.',
        cost: 12, durationWeeks: 6, affinityAttr: 'control_gastos',
        effects: [{ key: 'gastos_menores', magnitude: 0.5, scaling: 'quality', scalingAttr: 'control_gastos' }] },
      { id: 'fin.control.eficiencia', name: 'Eficiencia operativa', tier: 'intermedio',
        desc: 'Los procesos del club se revisan y se simplifican: la estructura cuesta mucho menos cada semana.',
        cost: 22, durationWeeks: 12, affinityAttr: 'control_gastos',
        requires: { all: ['fin.control.presupuesto'], any: [] },
        effects: [{ key: 'gastos_menores', magnitude: 0.7, scaling: 'quality', scalingAttr: 'control_gastos' }] },
      { id: 'fin.control.direccion', name: 'Dirección económica', tier: 'avanzado',
        desc: 'La economía del club se dirige como una sola pieza: el coste de la estructura roza el mínimo que el oficio permite.',
        cost: 40, durationWeeks: 20, affinityAttr: 'control_gastos',
        requires: { all: ['fin.control.eficiencia'], any: [] },
        effects: [{ key: 'gastos_menores', magnitude: 0.85, scaling: 'quality', scalingAttr: 'control_gastos' }] }
    ]
  });

  defBranch({
    id: 'ins.obras', role: 'instalaciones', name: 'Obras y proyectos',
    nodes: [
      /* el oficio del responsable de instalaciones medible hoy: las obras
         de las mejoras salen más a cuenta (buyUpgrade, coef ×0.15 intacto).
         La gestión de proyectos, la ejecución y la dirección de la
         infraestructura son la profundidad honesta del mismo oficio */
      { id: 'ins.obras.proyectos', name: 'Gestión de proyectos', tier: 'fundamentos',
        desc: 'Los proyectos de obra se preparan partida a partida: las mejoras de las instalaciones cuestan menos.',
        cost: 12, durationWeeks: 6, affinityAttr: 'planificacion',
        effects: [{ key: 'obras_eficientes', magnitude: 0.5, scaling: 'quality', scalingAttr: 'planificacion' }] },
      { id: 'ins.obras.ejecucion', name: 'Ejecución de obras', tier: 'intermedio',
        desc: 'La ejecución se controla con plazos y certificaciones: las mejoras de las instalaciones cuestan mucho menos.',
        cost: 22, durationWeeks: 12, affinityAttr: 'planificacion',
        requires: { all: ['ins.obras.proyectos'], any: [] },
        effects: [{ key: 'obras_eficientes', magnitude: 0.7, scaling: 'quality', scalingAttr: 'planificacion' }] },
      { id: 'ins.obras.direccion', name: 'Dirección de infraestructura', tier: 'avanzado',
        desc: 'La infraestructura del club se dirige como una línea propia: las obras rozan el mejor precio que el oficio permite.',
        cost: 40, durationWeeks: 20, affinityAttr: 'planificacion',
        requires: { all: ['ins.obras.ejecucion'], any: [] },
        effects: [{ key: 'obras_eficientes', magnitude: 0.85, scaling: 'quality', scalingAttr: 'planificacion' }] }
    ]
  });

  /* ---------- F3.8 — la decisión documentada del analista táctico (matriz
     C-ANX): la plaza queda SEPARADA del segundo y del scouting porque no
     es un clon de ninguno. El analista trabaja el informe/estudio del
     adversario — vídeo, patrones, informe integral — mientras el segundo
     integra ese estudio en la preparación táctica de la semana (su rama
     seg.rival alimenta info_rival Y asesor_analisis: la aplicación al
     plan). Las dos claves son distintas desde el sistema anterior y ya
     componen complementariamente en rivalSpread
     (prec = 1-(1-debilidades_rival)×(1-info_rival)): el informe del
     analista y la integración del segundo se necesitan mutuamente para
     cerrar la horquilla, ninguno sustituye al otro. El árbol NO comparte
     la rama del scouting porque el scouting lee jugadores y mercados, no
     adversarios de la próxima jornada; y NO reutiliza textos del segundo
     porque el oficio es otro. Cadena mono-clave escalando por debilidades
     — la característica que alimenta el efecto desde siempre ---------- */
  defBranch({
    id: 'ana.rival', role: 'analista', name: 'Estudio del adversario',
    nodes: [
      { id: 'ana.rival.video', name: 'Videoanálisis de partidos', tier: 'fundamentos',
        desc: 'El adversario se estudia partido a partido en vídeo: el informe de debilidades afina la valoración previa del rival.',
        cost: 12, durationWeeks: 6, affinityAttr: 'debilidades',
        effects: [{ key: 'debilidades_rival', magnitude: 0.5, scaling: 'quality', scalingAttr: 'debilidades' }] },
      { id: 'ana.rival.patrones', name: 'Patrones y debilidades', tier: 'intermedio',
        desc: 'Desmontar el sistema del adversario es el oficio: el informe de debilidades afina mucho más la valoración previa.',
        cost: 22, durationWeeks: 12, affinityAttr: 'debilidades',
        requires: { all: ['ana.rival.video'], any: [] },
        effects: [{ key: 'debilidades_rival', magnitude: 0.7, scaling: 'quality', scalingAttr: 'debilidades' }] },
      { id: 'ana.rival.informe', name: 'Informe integral del rival', tier: 'avanzado',
        desc: 'El informe integral del adversario llega completo antes de cada partido: la valoración previa roza la exactitud que el estudio permite.',
        cost: 40, durationWeeks: 20, affinityAttr: 'debilidades',
        requires: { all: ['ana.rival.patrones'], any: [] },
        effects: [{ key: 'debilidades_rival', magnitude: 0.85, scaling: 'quality', scalingAttr: 'debilidades' }] }
    ]
  });

  /* ---------- F5.1: el árbol real del entrenador de pase (doc 05 §8,
     primer técnico de demarcación de F5) ----------
     El consumidor medido gobierna el diseño: trainWeek trabaja UNA categoría
     por jugador y semana y PA ya es una dimensión real que pesa en la media
     (TRAIN_W) y rinde en la simulación. El árbol NO inventa subatributos de
     pase — el motor no los tiene — así que cada rama rinde sobre el mismo
     atributo PA pero en un perfil de jugador distinto, que es la decisión
     real del doc: a quién dedicar la especialización del técnico.
     · pase_metodo — enseñanza general para todos los jugadores de CAMPO.
       Los porteros quedan fuera por decisión documentada: su formación del
       pase ya la gobierna la rama de juego con los pies del entrenador de
       porteros, y duplicarla aquí sería solapar dos oficios.
     · pase_circulacion — centrocampistas (primer toque, pase bajo presión,
       circulación y juego asociativo).
     · pase_distribucion — defensas y pivotes (seguridad en salida, pase
       largo y cambio de orientación).
     · pase_vertical — mediapuntas y delanteros (visión, pase en profundidad,
       pase vertical entre líneas y distribución creativa).
     La composición exacta vive documentada en trainWeek: dentro de un
     jugador las claves elegibles suman hasta un tope compartido de 1 antes
     del coeficiente ×0.3; la misma clave nunca se apila (manda el máximo)
     y preparador/cantera componen multiplicativamente fuera porque son
     trabajos distintos. Las tres especializaciones del doc viven como
     especies de origen del rol — la maquinaria de maestrías excluyentes
     sigue reservada a F7 como en toda la línea. */
  defBranch({
    id: 'pase.metodo', role: 'entrenador_pase', name: 'Método de enseñanza del pase',
    nodes: [
      { id: 'pase.metodo.corto', name: 'Pase corto', tier: 'fundamentos',
        desc: 'El toque corto se repite con corrección técnica: los jugadores de campo mejoran más rápido su pase.',
        cost: 12, durationWeeks: 6, affinityAttr: 'entrenamiento',
        effects: [{ key: 'pase_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'pase.metodo.sesiones', name: 'Sesiones específicas de pase', tier: 'intermedio',
        desc: 'El pase se trabaja a diario separado por perfiles: los jugadores de campo mejoran mucho más rápido su pase.',
        cost: 22, durationWeeks: 12, affinityAttr: 'entrenamiento',
        requires: { all: ['pase.metodo.corto'], any: [] },
        effects: [{ key: 'pase_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'pase.metodo.planificacion', name: 'Planificación de la escuela de pase', tier: 'avanzado',
        desc: 'La enseñanza del pase se planifica como una línea propia del club: el entrenamiento del pase rinde al máximo.',
        cost: 40, durationWeeks: 20, affinityAttr: 'entrenamiento',
        requires: { all: ['pase.metodo.sesiones'], any: [] },
        effects: [{ key: 'pase_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'pase.metodo.direccion', name: 'Dirección de la escuela de pase', tier: 'experto',
        desc: 'La escuela de pase del club se convierte en referencia: el entrenamiento del pase de los jugadores de campo roza su techo.',
        cost: 80, durationWeeks: 34, affinityAttr: 'entrenamiento',
        requires: { all: ['pase.metodo.planificacion'], any: ['pase.circulacion.organizador', 'pase.salida.distribuidor', 'pase.vertical.creativa'] },
        effects: [{ key: 'pase_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'entrenamiento' }] }
    ]
  });

  defBranch({
    id: 'pase.circulacion', role: 'entrenador_pase', name: 'Circulación y juego asociativo',
    nodes: [
      { id: 'pase.circulacion.recepcion', name: 'Primer toque y recepción', tier: 'fundamentos',
        desc: 'Recepción orientada y primer toque limpio: los centrocampistas mejoran más rápido su pase.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tecnica',
        effects: [{ key: 'pase_circulacion', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'pase.circulacion.presion', name: 'Pase bajo presión', tier: 'intermedio',
        desc: 'El balón sale limpio con el rival encima: los centrocampistas mejoran mucho más rápido su pase.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tecnica',
        requires: { all: ['pase.circulacion.recepcion'], any: [] },
        effects: [{ key: 'pase_circulacion', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'pase.circulacion.organizador', name: 'Organizador de la circulación', tier: 'avanzado',
        desc: 'Ritmo, circulación y combinaciones se coordinan como un sistema: los centrocampistas rozan el máximo rendimiento en el entrenamiento del pase.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tecnica',
        requires: { all: ['pase.circulacion.presion'], any: [] },
        effects: [{ key: 'pase_circulacion', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tecnica' }] }
    ]
  });

  defBranch({
    id: 'pase.salida', role: 'entrenador_pase', name: 'Salida y distribución',
    nodes: [
      { id: 'pase.salida.seguridad', name: 'Seguridad en salida', tier: 'fundamentos',
        desc: 'La salida del balón se construye sin regalarla: los defensas y los pivotes mejoran más rápido su pase.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tactica',
        effects: [{ key: 'pase_distribucion', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'pase.salida.largo', name: 'Pase largo y cambio de orientación', tier: 'intermedio',
        desc: 'El pase largo y el cambio de orientación se entrenan con criterio: los defensas y los pivotes mejoran mucho más rápido su pase.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tactica',
        requires: { all: ['pase.salida.seguridad'], any: [] },
        effects: [{ key: 'pase_distribucion', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'pase.salida.distribuidor', name: 'Distribuidor largo desde atrás', tier: 'avanzado',
        desc: 'La distribución desde atrás se convierte en oficio: los defensas y los pivotes rozan el máximo rendimiento en el entrenamiento del pase.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tactica',
        requires: { all: ['pase.salida.largo'], any: [] },
        effects: [{ key: 'pase_distribucion', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tactica' }] }
    ]
  });

  defBranch({
    id: 'pase.vertical', role: 'entrenador_pase', name: 'Visión y pase vertical',
    nodes: [
      { id: 'pase.vertical.vision', name: 'Visión y selección de pase', tier: 'fundamentos',
        desc: 'La visión y la selección del mejor pase se entrenan con método: los mediapuntas y los delanteros mejoran más rápido su pase.',
        cost: 12, durationWeeks: 6, affinityAttr: 'vision',
        effects: [{ key: 'pase_vertical', magnitude: 0.5, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'pase.vertical.profundidad', name: 'Pase en profundidad y vertical', tier: 'intermedio',
        desc: 'El pase en profundidad y el vertical entre líneas se repiten con lectura: los mediapuntas y los delanteros mejoran mucho más rápido su pase.',
        cost: 22, durationWeeks: 12, affinityAttr: 'vision',
        requires: { all: ['pase.vertical.vision'], any: [] },
        effects: [{ key: 'pase_vertical', magnitude: 0.7, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'pase.vertical.creativa', name: 'Distribución creativa', tier: 'avanzado',
        desc: 'La distribución creativa se convierte en oficio: los mediapuntas y los delanteros rozan el máximo rendimiento en el entrenamiento del pase.',
        cost: 40, durationWeeks: 20, affinityAttr: 'vision',
        requires: { all: ['pase.vertical.profundidad'], any: [] },
        effects: [{ key: 'pase_vertical', magnitude: 0.85, scaling: 'quality', scalingAttr: 'vision' }] }
    ]
  });

  /* ---------- F5.2: el árbol real del entrenador de entradas (doc 05 §9,
     segundo técnico de demarcación de F5) ----------
     Misma verdad de consumidor que el técnico de pase: trainWeek trabaja
     UNA categoría por jugador y semana y EN es una dimensión real — la más
     pesada de la zaga en TRAIN_W (1.0), secundaria del medio (0.6) y
     marginal en la delantera (0.2). El árbol NO inventa subatributos de
     entrada — el motor no los tiene — así que cada rama rinde sobre el
     mismo atributo EN pero en un perfil de jugador distinto, que es la
     decisión real del doc: a quién dedicar la especialización del técnico.
     · entradas_metodo — enseñanza general para todos los jugadores de
       CAMPO. Los porteros quedan fuera por decisión documentada: la entrada
       no es oficio de portero (su uno contra uno es otra faceta, del
       entrenador de porteros) y su peso EN es testimonial.
     · entradas_posicional — TODA la zaga (grueso DEF): contención,
       marcaje individual y coberturas, el oficio universal de la línea
       defensiva — laterales y carrileros incluidos.
     · entradas_agresivo — centrales y pivotes (demarcación fina de
       origen): la entrada frontal/lateral y el duelo físico viven en la
       columna central; los laterales van mucho menos al suelo.
     · entradas_anticipacion — pivotes y mediocentros (demarcación fina):
       la lectura y la interceptación son oficio del medio defensivo. Los
       centrales que salen al corte ya rinden por el duelo y la contención
       — la anticipación como especialidad fina se entrena en el centro
       del campo, y así ninguna pareja de especializaciones comparte la
       misma matriz.
     Los solapes son verdad futbolística deliberada (el central es zaguero
       Y duelista; el pivote es duelista Y ladrón de líneas) y el cap
       compartido de la familia impide que sean un exploit. La composición
       exacta vive documentada en trainWeek. Las tres especializaciones del
       doc viven como especies de origen del rol — la maquinaria de
       maestrías excluyentes sigue reservada a F7 como en toda la línea. */
  defBranch({
    id: 'entradas.metodo', role: 'entrenador_entradas', name: 'Método de enseñanza de las entradas',
    nodes: [
      { id: 'entradas.metodo.temporizacion', name: 'Temporización y contención', tier: 'fundamentos',
        desc: 'Saber cuándo entrar y cuándo aguantar se repite hasta que es oficio: los jugadores de campo mejoran más rápido sus entradas.',
        cost: 12, durationWeeks: 6, affinityAttr: 'entrenamiento',
        effects: [{ key: 'entradas_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'entradas.metodo.sesiones', name: 'Sesiones específicas de entradas', tier: 'intermedio',
        desc: 'La entrada se trabaja a diario separada por perfiles: los jugadores de campo mejoran mucho más rápido sus entradas.',
        cost: 22, durationWeeks: 12, affinityAttr: 'entrenamiento',
        requires: { all: ['entradas.metodo.temporizacion'], any: [] },
        effects: [{ key: 'entradas_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'entradas.metodo.planificacion', name: 'Planificación de la escuela de defensa individual', tier: 'avanzado',
        desc: 'La enseñanza de las entradas se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
        cost: 40, durationWeeks: 20, affinityAttr: 'entrenamiento',
        requires: { all: ['entradas.metodo.sesiones'], any: [] },
        effects: [{ key: 'entradas_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'entradas.metodo.direccion', name: 'Dirección de la escuela de defensa individual', tier: 'experto',
        desc: 'La escuela de defensa individual del club se convierte en referencia: el entrenamiento de las entradas de los jugadores de campo roza su techo.',
        cost: 80, durationWeeks: 34, affinityAttr: 'entrenamiento',
        requires: { all: ['entradas.metodo.planificacion'], any: ['entradas.posicional.zaguero', 'entradas.agresivo.duelo', 'entradas.anticipacion.maestro'] },
        effects: [{ key: 'entradas_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'entrenamiento' }] }
    ]
  });

  defBranch({
    id: 'entradas.posicional', role: 'entrenador_entradas', name: 'Marcaje y coberturas',
    nodes: [
      { id: 'entradas.posicional.marcaje', name: 'Marcaje individual', tier: 'fundamentos',
        desc: 'El marcaje individual se trabaja con criterio de zaga: los defensas mejoran más rápido sus entradas.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tactica',
        effects: [{ key: 'entradas_posicional', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'entradas.posicional.coberturas', name: 'Coberturas y ayudas', tier: 'intermedio',
        desc: 'Las coberturas y las ayudas se coordinan como una línea: los defensas mejoran mucho más rápido sus entradas.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tactica',
        requires: { all: ['entradas.posicional.marcaje'], any: [] },
        effects: [{ key: 'entradas_posicional', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'entradas.posicional.zaguero', name: 'Defensor posicional completo', tier: 'avanzado',
        desc: 'La contención, el marcaje y las coberturas se convierten en oficio: los defensas rozan el máximo rendimiento en el entrenamiento de las entradas.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tactica',
        requires: { all: ['entradas.posicional.coberturas'], any: [] },
        effects: [{ key: 'entradas_posicional', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tactica' }] }
    ]
  });

  defBranch({
    id: 'entradas.agresivo', role: 'entrenador_entradas', name: 'Entrada y duelo físico',
    nodes: [
      { id: 'entradas.agresivo.frontal', name: 'Entrada frontal', tier: 'fundamentos',
        desc: 'La entrada frontal se repite con el pie y el cuerpo bien puestos: los centrales y los pivotes mejoran más rápido sus entradas.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tecnica',
        effects: [{ key: 'entradas_agresivo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'entradas.agresivo.lateral', name: 'Entrada lateral', tier: 'intermedio',
        desc: 'La entrada lateral se entrena con el tiempo justo y sin regalar la falta: los centrales y los pivotes mejoran mucho más rápido sus entradas.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tecnica',
        requires: { all: ['entradas.agresivo.frontal'], any: [] },
        effects: [{ key: 'entradas_agresivo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'entradas.agresivo.duelo', name: 'Dominio del duelo físico', tier: 'avanzado',
        desc: 'El duelo físico se convierte en oficio: los centrales y los pivotes rozan el máximo rendimiento en el entrenamiento de las entradas.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tecnica',
        requires: { all: ['entradas.agresivo.lateral'], any: [] },
        effects: [{ key: 'entradas_agresivo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tecnica' }] }
    ]
  });

  defBranch({
    id: 'entradas.anticipacion', role: 'entrenador_entradas', name: 'Anticipación e interceptación',
    nodes: [
      { id: 'entradas.anticipacion.anticipar', name: 'Anticipación', tier: 'fundamentos',
        desc: 'La lectura del pase rival y la salida al corte se entrenan a diario: los pivotes y los mediocentros mejoran más rápido sus entradas.',
        cost: 12, durationWeeks: 6, affinityAttr: 'vision',
        effects: [{ key: 'entradas_anticipacion', magnitude: 0.5, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'entradas.anticipacion.interceptacion', name: 'Interceptación', tier: 'intermedio',
        desc: 'La interceptación se repite con el cuerpo en la línea de pase: los pivotes y los mediocentros mejoran mucho más rápido sus entradas.',
        cost: 22, durationWeeks: 12, affinityAttr: 'vision',
        requires: { all: ['entradas.anticipacion.anticipar'], any: [] },
        effects: [{ key: 'entradas_anticipacion', magnitude: 0.7, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'entradas.anticipacion.maestro', name: 'Maestro de la anticipación', tier: 'avanzado',
        desc: 'El corte de líneas se convierte en oficio: los pivotes y los mediocentros rozan el máximo rendimiento en el entrenamiento de las entradas.',
        cost: 40, durationWeeks: 20, affinityAttr: 'vision',
        requires: { all: ['entradas.anticipacion.interceptacion'], any: [] },
        effects: [{ key: 'entradas_anticipacion', magnitude: 0.85, scaling: 'quality', scalingAttr: 'vision' }] }
    ]
  });

  /* ---------- F5.3: el árbol real del entrenador de remate (doc 05 §10,
     tercer técnico de demarcación de F5) ----------
     Misma verdad de consumidor que los técnicos de pase y entradas:
     trainWeek trabaja UNA categoría por jugador y semana y FE es una
     dimensión real — la más pesada de la delantera en TRAIN_W (1.0),
     secundaria del medio (0.5) y marginal de la zaga (0.2). El árbol NO
     inventa subatributos de remate — el motor no los tiene — así que cada
     rama rinde sobre el mismo atributo FE pero en un perfil de jugador
     distinto, que es la decisión real del doc: a quién dedicar la
     especialización del técnico.
     · remate_metodo — enseñanza general para todos los jugadores de
       CAMPO. Los porteros quedan fuera por decisión documentada: el
       remate no es oficio de portero (FE pesa 0 en su media) y su única
       faceta técnica con el balón ya la gobierna el entrenador de
       porteros.
     · remate_cazador — TODA la delantera (grueso DEL): la finalización
       dentro del área — un toque, posicionamiento, rebote — es el oficio
       universal del delantero, como la contención lo es de la zaga.
     · remate_aereo — delanteros centro y centrales (demarcación fina de
       origen ST/DC y CB/DFC): el juego aéreo de ataque vive en el nueve
       de referencia y en los zagueros que suben al balón parado — la
       única vía real de gol de un central, verdad futbolística que
       ningún otro técnico podía contar. Los extremos y los segundos
       delanteros no son referencia aérea: su remate llega por las otras
       dos ramas.
     · remate_movimientos — extremos, segundos delanteros y mediapuntas
       (fino CF, LW/RW/ED/EI y CAM/MP): el remate en movimiento —
       desmarque, carrera, ángulo cerrado, llegada desde segunda línea —
       es el oficio del atacante móvil. Los mediocentros de oficio más
       posicional ya rinden por el método general.
     Los solapes son verdad futbolística deliberada (el nueve es cazador
       Y referencia aérea; el segundo delantero y el extremo son
       cazadores Y móviles) y el cap compartido de la familia los doma.
       La composición exacta vive documentada en trainWeek. Las tres
       especializaciones del doc viven como especies de origen del rol —
       la maquinaria de maestrías excluyentes sigue reservada a F7 como
       en toda la línea. */
  defBranch({
    id: 'remate.metodo', role: 'entrenador_remate', name: 'Método de enseñanza del remate',
    nodes: [
      { id: 'remate.metodo.presion', name: 'Finalización bajo presión', tier: 'fundamentos',
        desc: 'Rematar con el defensor encima se repite hasta que es oficio: los jugadores de campo mejoran más rápido su remate.',
        cost: 12, durationWeeks: 6, affinityAttr: 'entrenamiento',
        effects: [{ key: 'remate_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'remate.metodo.sesiones', name: 'Sesiones específicas de remate', tier: 'intermedio',
        desc: 'El remate se trabaja a diario separado por perfiles: los jugadores de campo mejoran mucho más rápido su remate.',
        cost: 22, durationWeeks: 12, affinityAttr: 'entrenamiento',
        requires: { all: ['remate.metodo.presion'], any: [] },
        effects: [{ key: 'remate_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'remate.metodo.planificacion', name: 'Planificación de la escuela de remate', tier: 'avanzado',
        desc: 'La enseñanza del remate se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
        cost: 40, durationWeeks: 20, affinityAttr: 'entrenamiento',
        requires: { all: ['remate.metodo.sesiones'], any: [] },
        effects: [{ key: 'remate_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'remate.metodo.direccion', name: 'Dirección de la escuela de remate', tier: 'experto',
        desc: 'La escuela de remate del club se convierte en referencia: el entrenamiento del remate de los jugadores de campo roza su techo.',
        cost: 80, durationWeeks: 34, affinityAttr: 'entrenamiento',
        requires: { all: ['remate.metodo.planificacion'], any: ['remate.cazador.instinto', 'remate.aereo.sincronizacion', 'remate.movimientos.angulos'] },
        effects: [{ key: 'remate_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'entrenamiento' }] }
    ]
  });

  defBranch({
    id: 'remate.cazador', role: 'entrenador_remate', name: 'Finalización dentro del área',
    nodes: [
      { id: 'remate.cazador.untoque', name: 'Remate a un toque', tier: 'fundamentos',
        desc: 'El remate a un toque se repite sin dejar que el balón se enfríe: los delanteros mejoran más rápido su remate.',
        cost: 12, durationWeeks: 6, affinityAttr: 'vision',
        effects: [{ key: 'remate_cazador', magnitude: 0.5, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'remate.cazador.posicionamiento', name: 'Posicionamiento en el área', tier: 'intermedio',
        desc: 'La colocación en el área se trabaja hasta que el rematador está donde cae el balón: los delanteros mejoran mucho más rápido su remate.',
        cost: 22, durationWeeks: 12, affinityAttr: 'vision',
        requires: { all: ['remate.cazador.untoque'], any: [] },
        effects: [{ key: 'remate_cazador', magnitude: 0.7, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'remate.cazador.instinto', name: 'Instinto y lectura del rebote', tier: 'avanzado',
        desc: 'El instinto y la lectura del rebote se convierten en oficio: los delanteros rozan el máximo rendimiento en el entrenamiento del remate.',
        cost: 40, durationWeeks: 20, affinityAttr: 'vision',
        requires: { all: ['remate.cazador.posicionamiento'], any: [] },
        effects: [{ key: 'remate_cazador', magnitude: 0.85, scaling: 'quality', scalingAttr: 'vision' }] }
    ]
  });

  defBranch({
    id: 'remate.aereo', role: 'entrenador_remate', name: 'Remate aéreo',
    nodes: [
      { id: 'remate.aereo.cabeza', name: 'Remate de cabeza', tier: 'fundamentos',
        desc: 'El cabezazo se repite con el cuello y el tiempo bien puestos: los delanteros centro y los centrales mejoran más rápido su remate.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tecnica',
        effects: [{ key: 'remate_aereo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'remate.aereo.palos', name: 'Ataque del primer palo y segundo palo', tier: 'intermedio',
        desc: 'El ataque del primer palo y del segundo se coordina con el centro: los delanteros centro y los centrales mejoran mucho más rápido su remate.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tecnica',
        requires: { all: ['remate.aereo.cabeza'], any: [] },
        effects: [{ key: 'remate_aereo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'remate.aereo.sincronizacion', name: 'Sincronización con centros y pases', tier: 'avanzado',
        desc: 'La sincronización con los centros se convierte en oficio: los delanteros centro y los centrales rozan el máximo rendimiento en el entrenamiento del remate.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tecnica',
        requires: { all: ['remate.aereo.palos'], any: [] },
        effects: [{ key: 'remate_aereo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tecnica' }] }
    ]
  });

  defBranch({
    id: 'remate.movimientos', role: 'entrenador_remate', name: 'Desmarques y movimiento',
    nodes: [
      { id: 'remate.movimientos.desmarques', name: 'Desmarques de finalización', tier: 'fundamentos',
        desc: 'El desmarque de finalización se trabaja con el tiempo del pase: los extremos, los segundos delanteros y los mediapuntas mejoran más rápido su remate.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tactica',
        effects: [{ key: 'remate_movimientos', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'remate.movimientos.carrera', name: 'Finalización en carrera', tier: 'intermedio',
        desc: 'Rematar en carrera sin acomodar el balón se repite hasta que sale solo: los extremos, los segundos delanteros y los mediapuntas mejoran mucho más rápido su remate.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tactica',
        requires: { all: ['remate.movimientos.desmarques'], any: [] },
        effects: [{ key: 'remate_movimientos', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'remate.movimientos.angulos', name: 'Remates en ángulos cerrados', tier: 'avanzado',
        desc: 'El remate en ángulos cerrados se convierte en oficio: los extremos, los segundos delanteros y los mediapuntas rozan el máximo rendimiento en el entrenamiento del remate.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tactica',
        requires: { all: ['remate.movimientos.carrera'], any: [] },
        effects: [{ key: 'remate_movimientos', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tactica' }] }
    ]
  });

  /* ---------- F5.4: el árbol real del entrenador de regate (doc 05 §11,
     cuarto técnico de demarcación de F5) ----------
     Misma verdad de consumidor que los técnicos de pase, entradas y
     remate: trainWeek trabaja UNA categoría por jugador y semana y AG es
     una dimensión real — la más cruzada de TRAIN_W (MED 0.7, DEL 0.6,
     marginal en la zaga 0.3). El árbol NO inventa subatributos de
     regate — el motor no los tiene — así que cada rama rinde sobre el
     mismo atributo AG pero en un perfil de jugador distinto, que es la
     decisión real del doc: a quién dedicar la especialización del
     técnico.
     · regate_metodo — enseñanza general para todos los jugadores de
       CAMPO. Los porteros quedan fuera por decisión documentada: el
       regate no es oficio de portero (AG pesa 0.05 residual en su media,
       nadie entrena el regate de un guardameta) y su única faceta
       técnica con el balón ya la gobierna el entrenador de porteros.
     · regate_desequilibrante — extremos y segundos delanteros (fino
       LW/RW/EI/ED y CF): el uno contra uno con el defensor delante y
       campo por delante — finta, cambio de ritmo, desborde — es el
       oficio compartido de la banda y de la segunda punta. «El
       desequilibrante» del fútbol clásico ES el extremo o el segundo
       delantero; el mediapunta y el nueve desequilibran de otra manera.
     · regate_conductor — mediocentros, interiores y pivotes (fino CM/MC,
       RM/MD/LM/MI y CDM/MCD): la conducción por dentro, la protección
       del balón y la salida de presión son el oficio del medio que
       recibe de la defensa. La verdad menos intuitiva de la matriz: la
       salida de presión del pivote es REGATE — control orientado,
       protección y giro —, no pase. El mediapunta no conduce desde
       atrás: recibe ya entre líneas.
     · regate_reducidos — mediapuntas, segundos delanteros y delanteros
       centro (fino CAM/MP, CF y ST/DC): el regate corto del que recibe
       en la zona más densa del campo — entre líneas o dentro del área
       con la espalda a la portería, donde el control orientado y el
       cambio de dirección son la única salida.
     NINGUNA especie es de línea gruesa — decisión documentada frente al
       precedente de pase/entradas/remate: el regate es el oficio más
       posicional de todos (el regate del extremo y el del pivote son
       casi deportes distintos) y sin evidencia fina no hay
       especialización, solo el método general. El segundo delantero es
       el ÚNICO perfil con dos especies — verdad futbolística deliberada:
       es el único atacante cuya posición exige el uno contra uno en
       campo abierto Y el regate corto entre líneas — y el cap
       compartido de la familia doma el solape. La composición exacta
       vive documentada en trainWeek. Las tres especializaciones del doc
       viven como especies de origen del rol — la maquinaria de
       maestrías excluyentes sigue reservada a F7 como en toda la
       línea. */
  defBranch({
    id: 'regate.metodo', role: 'entrenador_regate', name: 'Método de enseñanza del regate',
    nodes: [
      { id: 'regate.metodo.control', name: 'Control orientado', tier: 'fundamentos',
        desc: 'Recibir orientado hacia el siguiente gesto se repite hasta que es oficio: los jugadores de campo mejoran más rápido su regate.',
        cost: 12, durationWeeks: 6, affinityAttr: 'entrenamiento',
        effects: [{ key: 'regate_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'regate.metodo.sesiones', name: 'Sesiones específicas de regate', tier: 'intermedio',
        desc: 'El regate se trabaja a diario separado por perfiles: los jugadores de campo mejoran mucho más rápido su regate.',
        cost: 22, durationWeeks: 12, affinityAttr: 'entrenamiento',
        requires: { all: ['regate.metodo.control'], any: [] },
        effects: [{ key: 'regate_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'regate.metodo.planificacion', name: 'Planificación de la escuela de regate', tier: 'avanzado',
        desc: 'La enseñanza del regate se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
        cost: 40, durationWeeks: 20, affinityAttr: 'entrenamiento',
        requires: { all: ['regate.metodo.sesiones'], any: [] },
        effects: [{ key: 'regate_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'regate.metodo.direccion', name: 'Dirección de la escuela de regate', tier: 'experto',
        desc: 'La escuela de regate del club se convierte en referencia: el entrenamiento del regate de los jugadores de campo roza su techo.',
        cost: 80, durationWeeks: 34, affinityAttr: 'entrenamiento',
        requires: { all: ['regate.metodo.planificacion'], any: ['regate.desequilibrante.desborde', 'regate.conductor.transicion', 'regate.reducidos.creatividad'] },
        effects: [{ key: 'regate_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'entrenamiento' }] }
    ]
  });

  defBranch({
    id: 'regate.desequilibrante', role: 'entrenador_regate', name: 'Uno contra uno y desborde',
    nodes: [
      { id: 'regate.desequilibrante.fintas', name: 'Fintas y cambios de ritmo', tier: 'fundamentos',
        desc: 'La finta y el cambio de ritmo se repiten hasta que el defensor llega tarde: los extremos y los segundos delanteros mejoran más rápido su regate.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tecnica',
        effects: [{ key: 'regate_desequilibrante', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'regate.desequilibrante.unocontrauno', name: 'Uno contra uno', tier: 'intermedio',
        desc: 'El uno contra uno se entrena con el defensor delante y campo por delante: los extremos y los segundos delanteros mejoran mucho más rápido su regate.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tecnica',
        requires: { all: ['regate.desequilibrante.fintas'], any: [] },
        effects: [{ key: 'regate_desequilibrante', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'regate.desequilibrante.desborde', name: 'Desborde exterior', tier: 'avanzado',
        desc: 'El desborde exterior se convierte en oficio: los extremos y los segundos delanteros rozan el máximo rendimiento en el entrenamiento del regate.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tecnica',
        requires: { all: ['regate.desequilibrante.unocontrauno'], any: [] },
        effects: [{ key: 'regate_desequilibrante', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tecnica' }] }
    ]
  });

  defBranch({
    id: 'regate.conductor', role: 'entrenador_regate', name: 'Conducción interior',
    nodes: [
      { id: 'regate.conductor.proteccion', name: 'Protección del balón', tier: 'fundamentos',
        desc: 'El balón se protege con el cuerpo antes de conducir: los mediocentros, los interiores y los pivotes mejoran más rápido su regate.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tactica',
        effects: [{ key: 'regate_conductor', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'regate.conductor.salida', name: 'Salida de presión con conducción', tier: 'intermedio',
        desc: 'Salir de la presión conduciendo se repite con un rival encima: los mediocentros, los interiores y los pivotes mejoran mucho más rápido su regate.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tactica',
        requires: { all: ['regate.conductor.proteccion'], any: [] },
        effects: [{ key: 'regate_conductor', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tactica' }] },
      { id: 'regate.conductor.transicion', name: 'Regate en transición', tier: 'avanzado',
        desc: 'La conducción en transición se convierte en oficio: los mediocentros, los interiores y los pivotes rozan el máximo rendimiento en el entrenamiento del regate.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tactica',
        requires: { all: ['regate.conductor.salida'], any: [] },
        effects: [{ key: 'regate_conductor', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tactica' }] }
    ]
  });

  defBranch({
    id: 'regate.reducidos', role: 'entrenador_regate', name: 'Espacios reducidos',
    nodes: [
      { id: 'regate.reducidos.corto', name: 'Regate corto', tier: 'fundamentos',
        desc: 'El regate corto se trabaja en espacios del tamaño del área: los mediapuntas, los segundos delanteros y los delanteros centro mejoran más rápido su regate.',
        cost: 12, durationWeeks: 6, affinityAttr: 'vision',
        effects: [{ key: 'regate_reducidos', magnitude: 0.5, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'regate.reducidos.giros', name: 'Cambios de dirección', tier: 'intermedio',
        desc: 'El cambio de dirección en corto se repite hasta salir del cerco: los mediapuntas, los segundos delanteros y los delanteros centro mejoran mucho más rápido su regate.',
        cost: 22, durationWeeks: 12, affinityAttr: 'vision',
        requires: { all: ['regate.reducidos.corto'], any: [] },
        effects: [{ key: 'regate_reducidos', magnitude: 0.7, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'regate.reducidos.creatividad', name: 'Creatividad individual', tier: 'avanzado',
        desc: 'La creatividad individual se convierte en oficio: los mediapuntas, los segundos delanteros y los delanteros centro rozan el máximo rendimiento en el entrenamiento del regate.',
        cost: 40, durationWeeks: 20, affinityAttr: 'vision',
        requires: { all: ['regate.reducidos.giros'], any: [] },
        effects: [{ key: 'regate_reducidos', magnitude: 0.85, scaling: 'quality', scalingAttr: 'vision' }] }
    ]
  });

  /* ---------- F5.5: el árbol real del entrenador de tiro (doc 05 §12,
     quinto y último técnico de demarcación de F5) ----------
     Misma verdad de consumidor que los cuatro técnicos anteriores:
     trainWeek trabaja UNA categoría por jugador y semana y TI es una
     dimensión real (DEL 0.6 / MED 0.4 en TRAIN_W, marginal en la zaga
     0.2). El árbol NO inventa subatributos de tiro — el motor no los
     tiene — así que cada rama rinde sobre el mismo atributo TI pero en
     un perfil de jugador distinto, que es la decisión real del doc: a
     quién dedicar la especialización del técnico.
     · tiro_metodo — enseñanza general para todos los jugadores de
       CAMPO. Los porteros quedan fuera por decisión documentada: el
       tiro no es oficio de portero (TI pesa 0.1 residual en su media —
       el doble que el AG del regate pero residual igualmente: la
       inversa de la derivación reparte restos — y nadie entrena el
       disparo de un guardameta), el propio motor prefiere jugadores de
       campo para los penaltis y su faceta de balón parado (el saque
       de puerta) ya pertenece al juego con los pies del entrenador de
       porteros. El caso extremo del portero lanzador (la excentricidad
       tipo Chilavert) queda deliberadamente sin servir: ningún club
       emplea un entrenador de tiro para su guardameta — documentado.
     · tiro_lejana — mediocentros, interiores y mediapuntas (fino CM/MC,
       RM/MD/LM/MI y CAM/MP): el disparo desde fuera del área es el
       oficio del que llega a la frontal o recibe entre líneas con el
       portero lejos. El pivote queda fuera: sujetar la posición es su
       trabajo y su disparo es ocasional, no oficio.
     · tiro_precision — extremos, segundos delanteros y delanteros
       centro (fino LW/RW/EI/ED, CF y ST/DC): la colocación buscando la
       escuadra es el oficio universal del delantero con evidencia
       fina — las tres demarcaciones de ataque la ejercen dentro y
       alrededor del área.
     · tiro_parado — los lanzadores que el míster DESIGNA de verdad en
       las listas de tiro directo (penaltis y faltas, pen/fkd/fki de
       tactics.takers — los córneres fuera: el córner es un centro,
       oficio del pase). LA RESOLUCIÓN HONESTA DE LA DEUDA: las faltas
       no existen en la simulación de partidos, pero los penaltis sí y
       los decide la puntería TI real — y el penalti ES balón parado.
       La lista ordenada de takersInXI NO es evidencia (completa con
       todo el once: usarla haría la especie universal, es decir
       fingida); la designación explícita sí lo es — el entrenador de
       balón parado trabaja con los lanzadores reales del equipo, que
       es exactamente su oficio en el fútbol.
     NINGUNA especie posicional es de línea gruesa — mismo criterio que
     el regate: el tiro lejano y la colocación son oficios posicionales
     y sin evidencia fina no hay especialización. Las dos especies
     posicionales son disjuntas por línea (medio contra delantera); el
     solape verdadero de esta matriz es el lanzador designado, que
     cruza las dos líneas — y el cap compartido de la familia lo doma.
     La zaga no recibe especialización: el gol del central a balón
     parado es de cabeza — la vía aérea del remate, contraste
     documentado. La composición exacta vive documentada en trainWeek.
     Las tres especializaciones del doc viven como especies de origen
     del rol — la maquinaria de maestrías excluyentes sigue reservada
     a F7 como en toda la línea. Reparto de las piezas del doc 05 §12:
     técnica de golpeo abre el método; potencia, disparo lejano y
     golpeo de primeras (el golpeo sin acomodar del que no tiene tiempo
     de controlar fuera del área) forman la larga distancia; disparo
     colocado, disparo bajo presión y ambas piernas (el colocador
     completo no necesita acomodar el balón a su pierna buena) forman
     la precisión; efecto y trayectorias, faltas directas y los penaltis
     — el capstone deliberado fuera de la lista del doc: el penalti es
     el balón parado que el motor SÍ simula y decide con TI, la pieza
     más honesta de la rama — forman el balón parado. La selección de
     tiro del doc informa la característica de visión de la especie de
     precisión y el disparo en movimiento quedó fuera por frontera con
     el remate (la finalización en carrera ya es oficio del delantero
     de movimientos de F5.3) — reparto documentado, jamás fingido. */
  defBranch({
    id: 'tiro.metodo', role: 'entrenador_tiro', name: 'Método de enseñanza del tiro',
    nodes: [
      { id: 'tiro.metodo.golpeo', name: 'Técnica de golpeo', tier: 'fundamentos',
        desc: 'El golpeo limpio se repite hasta que es oficio: los jugadores de campo mejoran más rápido su tiro.',
        cost: 12, durationWeeks: 6, affinityAttr: 'entrenamiento',
        effects: [{ key: 'tiro_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'tiro.metodo.sesiones', name: 'Sesiones específicas de tiro', tier: 'intermedio',
        desc: 'El tiro se trabaja a diario separado por perfiles: los jugadores de campo mejoran mucho más rápido su tiro.',
        cost: 22, durationWeeks: 12, affinityAttr: 'entrenamiento',
        requires: { all: ['tiro.metodo.golpeo'], any: [] },
        effects: [{ key: 'tiro_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'tiro.metodo.planificacion', name: 'Planificación de la escuela de tiro', tier: 'avanzado',
        desc: 'La enseñanza del tiro se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
        cost: 40, durationWeeks: 20, affinityAttr: 'entrenamiento',
        requires: { all: ['tiro.metodo.sesiones'], any: [] },
        effects: [{ key: 'tiro_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'entrenamiento' }] },
      { id: 'tiro.metodo.direccion', name: 'Dirección de la escuela de tiro', tier: 'experto',
        desc: 'La escuela de tiro del club se convierte en referencia: el entrenamiento del tiro de los jugadores de campo roza su techo.',
        cost: 80, durationWeeks: 34, affinityAttr: 'entrenamiento',
        requires: { all: ['tiro.metodo.planificacion'], any: ['tiro.lejana.primeras', 'tiro.precision.piernas', 'tiro.parado.penaltis'] },
        effects: [{ key: 'tiro_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'entrenamiento' }] }
    ]
  });

  defBranch({
    id: 'tiro.lejana', role: 'entrenador_tiro', name: 'Larga distancia',
    nodes: [
      { id: 'tiro.lejana.potencia', name: 'Potencia de golpeo', tier: 'fundamentos',
        desc: 'El golpeo potente se trabaja con la pierna cargada: los mediocentros, los interiores y los mediapuntas mejoran más rápido su tiro.',
        cost: 12, durationWeeks: 6, affinityAttr: 'fuerza',
        effects: [{ key: 'tiro_lejana', magnitude: 0.5, scaling: 'quality', scalingAttr: 'fuerza' }] },
      { id: 'tiro.lejana.lejano', name: 'Disparo lejano', tier: 'intermedio',
        desc: 'El disparo desde fuera del área se repite hasta que el portero no llega: los mediocentros, los interiores y los mediapuntas mejoran mucho más rápido su tiro.',
        cost: 22, durationWeeks: 12, affinityAttr: 'fuerza',
        requires: { all: ['tiro.lejana.potencia'], any: [] },
        effects: [{ key: 'tiro_lejana', magnitude: 0.7, scaling: 'quality', scalingAttr: 'fuerza' }] },
      { id: 'tiro.lejana.primeras', name: 'Golpeo de primeras', tier: 'avanzado',
        desc: 'El golpeo de primeras desde la frontal se convierte en oficio: los mediocentros, los interiores y los mediapuntas rozan el máximo rendimiento en el entrenamiento del tiro.',
        cost: 40, durationWeeks: 20, affinityAttr: 'fuerza',
        requires: { all: ['tiro.lejana.lejano'], any: [] },
        effects: [{ key: 'tiro_lejana', magnitude: 0.85, scaling: 'quality', scalingAttr: 'fuerza' }] }
    ]
  });

  defBranch({
    id: 'tiro.precision', role: 'entrenador_tiro', name: 'Precisión de golpeo',
    nodes: [
      { id: 'tiro.precision.colocado', name: 'Disparo colocado', tier: 'fundamentos',
        desc: 'La colocación se trabaja buscando la escuadra lejos del portero: los extremos, los segundos delanteros y los delanteros centro mejoran más rápido su tiro.',
        cost: 12, durationWeeks: 6, affinityAttr: 'vision',
        effects: [{ key: 'tiro_precision', magnitude: 0.5, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'tiro.precision.presion', name: 'Disparo bajo presión', tier: 'intermedio',
        desc: 'Colocar el disparo con un rival encima se repite hasta que sale solo: los extremos, los segundos delanteros y los delanteros centro mejoran mucho más rápido su tiro.',
        cost: 22, durationWeeks: 12, affinityAttr: 'vision',
        requires: { all: ['tiro.precision.colocado'], any: [] },
        effects: [{ key: 'tiro_precision', magnitude: 0.7, scaling: 'quality', scalingAttr: 'vision' }] },
      { id: 'tiro.precision.piernas', name: 'Ambas piernas', tier: 'avanzado',
        desc: 'El golpeo con las dos piernas se convierte en oficio: los extremos, los segundos delanteros y los delanteros centro rozan el máximo rendimiento en el entrenamiento del tiro.',
        cost: 40, durationWeeks: 20, affinityAttr: 'vision',
        requires: { all: ['tiro.precision.presion'], any: [] },
        effects: [{ key: 'tiro_precision', magnitude: 0.85, scaling: 'quality', scalingAttr: 'vision' }] }
    ]
  });

  defBranch({
    id: 'tiro.parado', role: 'entrenador_tiro', name: 'Balón parado',
    nodes: [
      { id: 'tiro.parado.efecto', name: 'Efecto y trayectorias', tier: 'fundamentos',
        desc: 'La rosca y la trayectoria del golpeo franco se repiten contra el maniquí: los lanzadores designados mejoran más rápido su tiro.',
        cost: 12, durationWeeks: 6, affinityAttr: 'tecnica',
        effects: [{ key: 'tiro_parado', magnitude: 0.5, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'tiro.parado.faltas', name: 'Faltas directas', tier: 'intermedio',
        desc: 'La falta directa se entrena con barrera y portero hasta clavarla: los lanzadores designados mejoran mucho más rápido su tiro.',
        cost: 22, durationWeeks: 12, affinityAttr: 'tecnica',
        requires: { all: ['tiro.parado.efecto'], any: [] },
        effects: [{ key: 'tiro_parado', magnitude: 0.7, scaling: 'quality', scalingAttr: 'tecnica' }] },
      { id: 'tiro.parado.penaltis', name: 'Penaltis', tier: 'avanzado',
        desc: 'El penalti se ensaya como un gesto automático bajo presión: los lanzadores designados rozan el máximo rendimiento en el entrenamiento del tiro.',
        cost: 40, durationWeeks: 20, affinityAttr: 'tecnica',
        requires: { all: ['tiro.parado.faltas'], any: [] },
        effects: [{ key: 'tiro_parado', magnitude: 0.85, scaling: 'quality', scalingAttr: 'tecnica' }] }
    ]
  });

  /* ---------- F5.6 — el árbol real del psicólogo deportivo ----------
     La primera plaza de la moral y el vestuario, con la verdad del motor
     investigada antes de escribir una línea (la deuda de diseño se resolvió
     como en F5.5: lo que el motor tiene manda, lo que no tiene se documenta
     fuera):
       · LA MORAL EXISTE Y TIENE CONSUMIDOR REAL — p.moral alimenta la
         fuerza del equipo en cada partido (userStrength la lee con peso
         0.12 sobre su referencia 88) y el orden de la alineación
         automática (score() la pesa 0.15 sobre 85): la moral decide
         rendimiento y titularidad, no es decoración.
       · SUS ALIMENTADORES son solo los resultados y la prensa: el reparto
         de afterMatch (titular V+5+primas/E+1/D−5, no titular la mitad
         redondeada menos uno) y la nota individual de prensa (±4). NO
         existe canal autónomo de recuperación — la moral solo vuelve
         ganando y la espiral de la mala racha es real: ese hueco es
         exactamente el oficio del psicólogo.
       · el −1 del término del no titular es la desconexión del que juega
         poco — la cohesión trabaja ahí.
       · la presión competitiva del doc 05 §3 (errores, presión externa)
         existe como la nota de prensa individual que castiga al titular
         al margen del resultado — presión externa literal. Los penaltis
         de la misma rama del doc NO entran: la tanda la decide la
         puntería TI y ya es territorio medido del entrenador de tiro
         (F5.5) — colgar al psicólogo ahí sería duplicar la superficie,
         no especializarla.
       · mediación, conflictos, liderazgo y capitanes YA EXISTEN en el
         motor (factory F2-4, spec f2-vestuario): los conflictos viven
         como dilemas de la bandeja y la detección/mediación leen la
         banda de nivel del profesional, sin especie propia — añadirla
         duplicaría la superficie, no especializarla.
       · FUERA por falta de mecánica honesta, documentado: adaptación de
         fichajes (los recién llegados nacen con moral alta — no hay
         déficit de integración que trabajar) y cultura de vestuario
         (abstracta sin consumidor). El día que el motor tenga esas
         dimensiones, las ramas tienen sitio natural.
     Las cuatro claves rinden en cuatro superficies distintas de la misma
     función (afterMatch), cada una acotada en su propio término — la
     doctrina de las familias del preparador (F3.7): no comparten techo
     porque no comparten trabajo. La cadencia es la del partido, como la
     recuperación de forma: los partidos son la unidad de tiempo del motor.
     El reparto del doc 05 §3 queda así: la motivación individual ES el
     método troncal (entrevistas, planes y seguimiento — la recuperación
     anímica semanal), la resiliencia/cohesión/presión son las tres
     especializaciones con efecto distinto por superficie y mediación/
     liderazgo/adaptación se documentan fuera. Las ramas:
       · método — la intervención semanal: entrevistas, planes de apoyo,
         programa del vestuario y la dirección experta del área (doble
         condición: cadena completa + una especialización terminada).
       · resiliencia — el trabajo del día después: las derrotas hunden
         menos al vestuario entero.
       · cohesión — la integración del que no juega: el no titular deja
         de pagar la desconexión.
       · presión — la gestión del error y la crítica: la mala nota
         individual no se convierte en espiral. */
  defBranch({
    id: 'psico.metodo', role: 'psicologo', name: 'Método de intervención psicológica',
    nodes: [
      { id: 'psico.metodo.entrevistas', name: 'Entrevistas individuales', tier: 'fundamentos',
        desc: 'La entrevista individual es la herramienta de cada semana: los jugadores con la moral por debajo de su equilibrio la recuperan más rápido.',
        cost: 12, durationWeeks: 6, affinityAttr: 'comunicacion',
        effects: [{ key: 'psico_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'comunicacion' }] },
      { id: 'psico.metodo.planes', name: 'Planes de apoyo', tier: 'intermedio',
        desc: 'Cada jugador hundido recibe su plan de apoyo propio: la moral por debajo del equilibrio se recupera mucho más rápido semana a semana.',
        cost: 22, durationWeeks: 12, affinityAttr: 'comunicacion',
        requires: { all: ['psico.metodo.entrevistas'], any: [] },
        effects: [{ key: 'psico_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'comunicacion' }] },
      { id: 'psico.metodo.programa', name: 'Programa de bienestar del vestuario', tier: 'avanzado',
        desc: 'El bienestar del vestuario se programa como una línea propia del club: la recuperación de la moral rinde al máximo.',
        cost: 40, durationWeeks: 20, affinityAttr: 'comunicacion',
        requires: { all: ['psico.metodo.planes'], any: [] },
        effects: [{ key: 'psico_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'comunicacion' }] },
      { id: 'psico.metodo.direccion', name: 'Dirección del área de psicología', tier: 'experto',
        desc: 'El área de psicología del club se convierte en referencia: la recuperación anímica de los jugadores roza su techo.',
        cost: 80, durationWeeks: 34, affinityAttr: 'comunicacion',
        requires: { all: ['psico.metodo.programa'], any: ['psico.resiliencia.eliminacion', 'psico.cohesion.unidad', 'psico.presion.decisivos'] },
        effects: [{ key: 'psico_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'comunicacion' }] }
    ]
  });

  defBranch({
    id: 'psico.resiliencia', role: 'psicologo', name: 'Resiliencia',
    nodes: [
      { id: 'psico.resiliencia.emocional', name: 'Recuperación emocional', tier: 'fundamentos',
        desc: 'El trabajo emocional empieza el día después del partido: las derrotas hunden menos la moral del vestuario.',
        cost: 12, durationWeeks: 6, affinityAttr: 'motivacion',
        effects: [{ key: 'psico_resiliencia', magnitude: 0.5, scaling: 'quality', scalingAttr: 'motivacion' }] },
      { id: 'psico.resiliencia.rachas', name: 'Malas rachas', tier: 'intermedio',
        desc: 'La mala racha se trabaja como un estado y no como un destino: las derrotas hunden mucho menos la moral del vestuario.',
        cost: 22, durationWeeks: 12, affinityAttr: 'motivacion',
        requires: { all: ['psico.resiliencia.emocional'], any: [] },
        effects: [{ key: 'psico_resiliencia', magnitude: 0.7, scaling: 'quality', scalingAttr: 'motivacion' }] },
      { id: 'psico.resiliencia.eliminacion', name: 'Gestión de la eliminación', tier: 'avanzado',
        desc: 'La eliminación y la derrota grande se digieren con protocolo propio: la moral del vestuario roza su máxima entereza ante la derrota.',
        cost: 40, durationWeeks: 20, affinityAttr: 'motivacion',
        requires: { all: ['psico.resiliencia.rachas'], any: [] },
        effects: [{ key: 'psico_resiliencia', magnitude: 0.85, scaling: 'quality', scalingAttr: 'motivacion' }] }
    ]
  });

  defBranch({
    id: 'psico.cohesion', role: 'psicologo', name: 'Cohesión grupal',
    nodes: [
      { id: 'psico.cohesion.integracion', name: 'Integración', tier: 'fundamentos',
        desc: 'El que llega y el que apenas juega se sienten parte del grupo: los no titulares mantienen mejor la moral.',
        cost: 12, durationWeeks: 6, affinityAttr: 'empatia',
        effects: [{ key: 'psico_cohesion', magnitude: 0.5, scaling: 'quality', scalingAttr: 'empatia' }] },
      { id: 'psico.cohesion.convivencia', name: 'Convivencia', tier: 'intermedio',
        desc: 'La convivencia se trabaja como parte del rendimiento: los no titulares mantienen mucho mejor la moral.',
        cost: 22, durationWeeks: 12, affinityAttr: 'empatia',
        requires: { all: ['psico.cohesion.integracion'], any: [] },
        effects: [{ key: 'psico_cohesion', magnitude: 0.7, scaling: 'quality', scalingAttr: 'empatia' }] },
      { id: 'psico.cohesion.unidad', name: 'Unidad de grupo', tier: 'avanzado',
        desc: 'El vestuario es uno solo juegue quien juegue: los no titulares rozan la integración plena y apenas pierden moral por su desconexión.',
        cost: 40, durationWeeks: 20, affinityAttr: 'empatia',
        requires: { all: ['psico.cohesion.convivencia'], any: [] },
        effects: [{ key: 'psico_cohesion', magnitude: 0.85, scaling: 'quality', scalingAttr: 'empatia' }] }
    ]
  });

  defBranch({
    id: 'psico.presion', role: 'psicologo', name: 'Presión competitiva',
    nodes: [
      { id: 'psico.presion.error', name: 'Gestión del error', tier: 'fundamentos',
        desc: 'El error se trabaja como parte del juego: las malas notas y los fallos propios hunden menos la moral individual.',
        cost: 12, durationWeeks: 6, affinityAttr: 'observacion',
        effects: [{ key: 'psico_presion', magnitude: 0.5, scaling: 'quality', scalingAttr: 'observacion' }] },
      { id: 'psico.presion.externa', name: 'Presión externa', tier: 'intermedio',
        desc: 'La presión de fuera se entrena como se entrena el físico: las críticas hunden mucho menos la moral individual.',
        cost: 22, durationWeeks: 12, affinityAttr: 'observacion',
        requires: { all: ['psico.presion.error'], any: [] },
        effects: [{ key: 'psico_presion', magnitude: 0.7, scaling: 'quality', scalingAttr: 'observacion' }] },
      { id: 'psico.presion.decisivos', name: 'Partidos decisivos', tier: 'avanzado',
        desc: 'La personalidad competitiva se completa para los partidos decisivos: las críticas y los errores apenas hunden la moral individual.',
        cost: 40, durationWeeks: 20, affinityAttr: 'observacion',
        requires: { all: ['psico.presion.externa'], any: [] },
        effects: [{ key: 'psico_presion', magnitude: 0.85, scaling: 'quality', scalingAttr: 'observacion' }] }
    ]
  });

  /* ---------- F5.7 — el árbol real del asistente ----------
     La última plaza del plan y la más distinta de todas: el asistente NO
     produce efecto numérico sobre el motor — es una plaza de CONSEJO
     (doc 07). La verdad del motor investigada antes de escribir una
     línea:
       · LOS HECHOS CRUZABLES EXISTEN Y SON RICOS — el share de minutos
         por jugador (playerMinutes, la misma gramática de las cesiones),
         contractEnd y contractTargetYear (la gramática de renovaciones),
         la moral individual (verdad viva medida de F5.6), la forma, las
         bajas, la masa salarial semanal (weeklyWages) contra los ingresos
         recurrentes (tv + commercialRound), la cantera viva con su
         potencial y demarcación, el calendario real (EVENTS ordenados con
         su rival) y los contractYears del propio cuerpo técnico con su
         renovación manual del slice 14 — verdad investigada: en mitad de
         temporada NADIE superficia esas decisiones, el verano las
         resuelve en pasivo.
       · LO QUE YA ESTÁ CUBIERTO Y NO SE DUPLICA — el secretario siembra
         en pretemporada el recuento de jugadores que entran en último año
         (hecho pasivo de verano, no el cruce minutos×importancia×contrato
         en mitad de temporada), las noticias de investigación ya narran
         inicios/pausas/completados, el asesor del segundo es territorio
         táctico (seedTacPro) y el psicólogo trabaja la moral como efecto
         — el asistente la LEE como hecho, no la mueve.
       · LAS TRES REGLAS DEL DOC 07 cableadas en el consumidor: no duplicar
         (cada detector lee un cruce que nadie superficia), no ejecutar
         decisiones (el consejo informa, jamás actúa) y diferenciar
         hechos/inferencias/advertencias (el tipo va impreso en el propio
         texto con memoria de deduplicación por situación — la misma
         situación no se repite; si empeora materialmente, se vuelve a
         avisar).
       · FUERA por falta de hechos, documentado: la cuarta pareja del doc
         (confidente del mánager / coordinador institucional) — no existe
         dimensión institucional que leer en el motor (ni federación, ni
         afición con consecuencias, reputación pública o expectativas de
         directiva como mecánica viva); el oficio del confidente es el
         propio método troncal (consejo breve, contextual y oportuno). Las
         jerarquías, los conflictos personales y la memoria de
         contradicciones del mánager tampoco existen como dimensiones —
         el día que el motor las tenga, las ramas tienen sitio.
     Las parejas excluyentes del doc 07 son el primer uso real de la
     gramática exclusiveGroup/exclusiveScope nacida en F1 (la semántica de
     rama propia se fija en staff.js — la exclusividad es contra la rama
     rival, jamás contra la propia trayectoria). Siguiendo el doc 04, los
     FUNDAMENTOS de ambas ramas rivales quedan abiertos siempre: la
     exclusividad muerde en el intermedio — el nodo del compromiso — y
     protege la maestría. Las tres parejas con superficie real:
       · asist-g1: gestor de vestuario ↔ analista global — la lectura
         humana de la plantilla contra la lectura de sus números.
       · asist-g2: consejero económico ↔ especialista en relaciones
         humanas — la vigilancia del dinero contra el cuidado de las
         personas del propio club (los contratos del cuerpo técnico).
       · asist-g3: planificador de temporada ↔ gestor de crisis — la
         lectura del calendario por delante contra la detección de la
         espiral en caliente.
     Las ramas:
       · método — el oficio transversal: cuaderno, cruces de departamentos,
         informe semanal y la dirección del gabinete (doble condición:
         cadena completa + una especialización terminada). Gobierna el
         cruce cantera×plantilla y el número de avisos que el consejo
         ordena por semana.
       · vestuario — la moral hundida y el protagonismo perdido.
       · plantilla — la profundidad por demarcación y el cruce
         minutos×importancia×contrato (el ejemplo literal del doc 07).
       · economía — la masa salarial contra los ingresos recurrentes en
         tendencia (ejemplo literal del doc).
       · relaciones — los contratos del cuerpo técnico antes de que el
         verano decida solo.
       · planificación — el calendario exigente leído por delante
         (ejemplo literal del doc).
       · crisis — la espiral de resultados y moral que se alimentan. */
  defBranch({
    id: 'asist.metodo', role: 'asistente', name: 'Método de consejo',
    nodes: [
      { id: 'asist.metodo.cuaderno', name: 'Cuaderno del club', tier: 'fundamentos',
        desc: 'El oficio empieza por apuntarlo todo: el consejo semanal cruza la cantera con la plantilla y el mánager recibe hasta dos avisos ordenados por relevancia.',
        cost: 12, durationWeeks: 6, affinityAttr: 'comunicacion',
        effects: [{ key: 'asist_metodo', magnitude: 0.5, scaling: 'quality', scalingAttr: 'comunicacion' }] },
      { id: 'asist.metodo.cruces', name: 'Cruces de departamentos', tier: 'intermedio',
        desc: 'La información de plantilla, economía, cantera y cuerpo técnico se cruza en un solo informe: la lectura de la cantera gana finura.',
        cost: 22, durationWeeks: 12, affinityAttr: 'comunicacion',
        requires: { all: ['asist.metodo.cuaderno'], any: [] },
        effects: [{ key: 'asist_metodo', magnitude: 0.7, scaling: 'quality', scalingAttr: 'comunicacion' }] },
      { id: 'asist.metodo.informe', name: 'Informe semanal del club', tier: 'avanzado',
        desc: 'El informe del club se convierte en costumbre: el mánager recibe hasta tres avisos por semana y la cantera se lee con la máxima antelación.',
        cost: 40, durationWeeks: 20, affinityAttr: 'comunicacion',
        requires: { all: ['asist.metodo.cruces'], any: [] },
        effects: [{ key: 'asist_metodo', magnitude: 0.85, scaling: 'quality', scalingAttr: 'comunicacion' }] },
      { id: 'asist.metodo.gabinete', name: 'Dirección del gabinete', tier: 'experto',
        desc: 'El gabinete del mánager rinde como una dirección propia: la inteligencia del club roza su techo y nada relevante se queda fuera.',
        cost: 80, durationWeeks: 34, affinityAttr: 'comunicacion',
        requires: { all: ['asist.metodo.informe'], any: ['asist.vestuario.gestion', 'asist.plantilla.diseno', 'asist.economia.vigilancia', 'asist.relaciones.consejo', 'asist.planificacion.plan', 'asist.crisis.gestion'] },
        effects: [{ key: 'asist_metodo', magnitude: 0.92, scaling: 'quality', scalingAttr: 'comunicacion' }] }
    ]
  });

  defBranch({
    id: 'asist.vestuario', role: 'asistente', name: 'Gestión del vestuario',
    nodes: [
      { id: 'asist.vestuario.lectura', name: 'Lectura del vestuario', tier: 'fundamentos',
        desc: 'El vestuario se lee cada semana: la moral hundida de la plantilla y la desconexión de los importantes llegan al informe del mánager.',
        cost: 12, durationWeeks: 6, affinityAttr: 'observacion',
        effects: [{ key: 'asist_vestuario', magnitude: 0.5, scaling: 'quality', scalingAttr: 'observacion' }] },
      { id: 'asist.vestuario.pulsos', name: 'Pulsos del grupo', tier: 'intermedio',
        desc: 'El grupo se mide en pulso y no en ruido: la pérdida de protagonismo se detecta semanas antes y la moral se lee con más finura. Compromete la vía del vestuario frente al análisis global.',
        cost: 22, durationWeeks: 12, affinityAttr: 'observacion',
        requires: { all: ['asist.vestuario.lectura'], any: [] },
        exclusiveGroup: 'asist-g1', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_vestuario', magnitude: 0.7, scaling: 'quality', scalingAttr: 'observacion' }] },
      { id: 'asist.vestuario.gestion', name: 'Gestión del vestuario', tier: 'avanzado',
        desc: 'El vestuario deja de tener rincones oscuros: el malestar y la desconexión llegan al mánager en cuanto asoman, con la máxima antelación.',
        cost: 40, durationWeeks: 20, affinityAttr: 'observacion',
        requires: { all: ['asist.vestuario.pulsos'], any: [] },
        exclusiveGroup: 'asist-g1', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_vestuario', magnitude: 0.85, scaling: 'quality', scalingAttr: 'observacion' }] }
    ]
  });

  defBranch({
    id: 'asist.plantilla', role: 'asistente', name: 'Análisis global de la plantilla',
    nodes: [
      { id: 'asist.plantilla.fondos', name: 'Fondos de plantilla', tier: 'fundamentos',
        desc: 'La plantilla se mide contra el sistema de juego: las demarcaciones que no pueden completar el once con sanos saltan al informe.',
        cost: 12, durationWeeks: 6, affinityAttr: 'analisis',
        effects: [{ key: 'asist_plantilla', magnitude: 0.5, scaling: 'quality', scalingAttr: 'analisis' }] },
      { id: 'asist.plantilla.minutos', name: 'Mapa de minutos', tier: 'intermedio',
        desc: 'Los minutos se cruzan con los contratos: los importantes que apenas juegan con la renovación cerca llegan al mánager con antelación. Compromete la vía del análisis global frente a la gestión del vestuario.',
        cost: 22, durationWeeks: 12, affinityAttr: 'analisis',
        requires: { all: ['asist.plantilla.fondos'], any: [] },
        exclusiveGroup: 'asist-g1', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_plantilla', magnitude: 0.7, scaling: 'quality', scalingAttr: 'analisis' }] },
      { id: 'asist.plantilla.diseno', name: 'Diseño de plantilla', tier: 'avanzado',
        desc: 'La lectura de la plantilla roza su techo: ninguna demarcación se queda sin recambio ni ningún contrato se cruza con la grada sin que el mánager lo sepa a tiempo.',
        cost: 40, durationWeeks: 20, affinityAttr: 'analisis',
        requires: { all: ['asist.plantilla.minutos'], any: [] },
        exclusiveGroup: 'asist-g1', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_plantilla', magnitude: 0.85, scaling: 'quality', scalingAttr: 'analisis' }] }
    ]
  });

  defBranch({
    id: 'asist.economia', role: 'asistente', name: 'Consejo económico',
    nodes: [
      { id: 'asist.economia.cuentas', name: 'Cuentas del club', tier: 'fundamentos',
        desc: 'El gasto salarial se vigila contra los ingresos recurrentes del club: cuando la brecha de crecimiento se abre, llega al informe.',
        cost: 12, durationWeeks: 6, affinityAttr: 'analisis',
        effects: [{ key: 'asist_economia', magnitude: 0.5, scaling: 'quality', scalingAttr: 'analisis' }] },
      { id: 'asist.economia.masa', name: 'Masa salarial', tier: 'intermedio',
        desc: 'La masa salarial se sigue semana a semana: la brecha contra los ingresos recurrentes se detecta con márgenes de crecimiento menores. Compromete la vía económica frente a las relaciones humanas.',
        cost: 22, durationWeeks: 12, affinityAttr: 'analisis',
        requires: { all: ['asist.economia.cuentas'], any: [] },
        exclusiveGroup: 'asist-g2', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_economia', magnitude: 0.7, scaling: 'quality', scalingAttr: 'analisis' }] },
      { id: 'asist.economia.vigilancia', name: 'Vigilancia presupuestaria', tier: 'avanzado',
        desc: 'La vigilancia económica roza su techo: cualquier desajuste entre salarios e ingresos llega al mánager en cuanto empieza a abrirse.',
        cost: 40, durationWeeks: 20, affinityAttr: 'analisis',
        requires: { all: ['asist.economia.masa'], any: [] },
        exclusiveGroup: 'asist-g2', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_economia', magnitude: 0.85, scaling: 'quality', scalingAttr: 'analisis' }] }
    ]
  });

  defBranch({
    id: 'asist.relaciones', role: 'asistente', name: 'Relaciones humanas',
    nodes: [
      { id: 'asist.relaciones.contratos', name: 'Contratos del cuerpo técnico', tier: 'fundamentos',
        desc: 'Los contratos de los propios empleados entran en la agenda: el que termina esta temporada sin decisión tomada llega al informe antes de que el verano decida solo.',
        cost: 12, durationWeeks: 6, affinityAttr: 'comunicacion',
        effects: [{ key: 'asist_relaciones', magnitude: 0.5, scaling: 'quality', scalingAttr: 'comunicacion' }] },
      { id: 'asist.relaciones.personas', name: 'Gestión de personas', tier: 'intermedio',
        desc: 'Las personas del club se llevan al día: las renovaciones pendientes del cuerpo técnico se avisan con una temporada de antelación. Compromete la vía de las relaciones humanas frente al consejo económico.',
        cost: 22, durationWeeks: 12, affinityAttr: 'comunicacion',
        requires: { all: ['asist.relaciones.contratos'], any: [] },
        exclusiveGroup: 'asist-g2', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_relaciones', magnitude: 0.7, scaling: 'quality', scalingAttr: 'comunicacion' }] },
      { id: 'asist.relaciones.consejo', name: 'Consejo de personas', tier: 'avanzado',
        desc: 'El cuidado de las personas del club roza su techo: ningún contrato del cuerpo técnico se acerca a su fin sin aviso temprano.',
        cost: 40, durationWeeks: 20, affinityAttr: 'comunicacion',
        requires: { all: ['asist.relaciones.personas'], any: [] },
        exclusiveGroup: 'asist-g2', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_relaciones', magnitude: 0.85, scaling: 'quality', scalingAttr: 'comunicacion' }] }
    ]
  });

  defBranch({
    id: 'asist.planificacion', role: 'asistente', name: 'Planificación de temporada',
    nodes: [
      { id: 'asist.planificacion.calendario', name: 'Lectura del calendario', tier: 'fundamentos',
        desc: 'El calendario se lee por delante: las semanas que concentran partidos exigentes contra rivales fuertes llegan al informe antes de que aprieten.',
        cost: 12, durationWeeks: 6, affinityAttr: 'planificacion',
        effects: [{ key: 'asist_planificacion', magnitude: 0.5, scaling: 'quality', scalingAttr: 'planificacion' }] },
      { id: 'asist.planificacion.cargas', name: 'Cargas y prioridades', tier: 'intermedio',
        desc: 'La exigencia se mide con más finura: los tramos comprometidos del calendario se detectan antes y el consejo de rotaciones llega a tiempo. Compromete la vía de la planificación frente a la gestión de crisis.',
        cost: 22, durationWeeks: 12, affinityAttr: 'planificacion',
        requires: { all: ['asist.planificacion.calendario'], any: [] },
        exclusiveGroup: 'asist-g3', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_planificacion', magnitude: 0.7, scaling: 'quality', scalingAttr: 'planificacion' }] },
      { id: 'asist.planificacion.plan', name: 'Plan de temporada', tier: 'avanzado',
        desc: 'La temporada se planifica como una hoja de ruta viva: ningún tramo exigente pilla al club desprevenido.',
        cost: 40, durationWeeks: 20, affinityAttr: 'planificacion',
        requires: { all: ['asist.planificacion.cargas'], any: [] },
        exclusiveGroup: 'asist-g3', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_planificacion', magnitude: 0.85, scaling: 'quality', scalingAttr: 'planificacion' }] }
    ]
  });

  defBranch({
    id: 'asist.crisis', role: 'asistente', name: 'Gestión de crisis',
    nodes: [
      { id: 'asist.crisis.senales', name: 'Señales de alarma', tier: 'fundamentos',
        desc: 'La crisis se huele antes de declararse: cuando los resultados sin victoria y la moral del vestuario empiezan a alimentarse en espiral, la alarma llega al mánager.',
        cost: 12, durationWeeks: 6, affinityAttr: 'observacion',
        effects: [{ key: 'asist_crisis', magnitude: 0.5, scaling: 'quality', scalingAttr: 'observacion' }] },
      { id: 'asist.crisis.espiral', name: 'Lectura de la espiral', tier: 'intermedio',
        desc: 'La espiral se lee en sus primeras vueltas: menos daño anímico basta para que la alarma llegue antes de que el club la sufra. Compromete la vía de la crisis frente a la planificación de temporada.',
        cost: 22, durationWeeks: 12, affinityAttr: 'observacion',
        requires: { all: ['asist.crisis.senales'], any: [] },
        exclusiveGroup: 'asist-g3', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_crisis', magnitude: 0.7, scaling: 'quality', scalingAttr: 'observacion' }] },
      { id: 'asist.crisis.gestion', name: 'Gestión de la crisis', tier: 'avanzado',
        desc: 'La gestión de crisis roza su techo: la dinámica peligrosa se detecta en cuanto se forma, antes de que la espiral se declare.',
        cost: 40, durationWeeks: 20, affinityAttr: 'observacion',
        requires: { all: ['asist.crisis.espiral'], any: [] },
        exclusiveGroup: 'asist-g3', exclusiveScope: 'especializacion',
        effects: [{ key: 'asist_crisis', magnitude: 0.85, scaling: 'quality', scalingAttr: 'observacion' }] }
    ]
  });

  /* ---------- capa 1: nodos compat de migración ----------
     Generados PROGRAMÁTICAMENTE desde STAFFDEF — no pueden derivarse del
     catálogo viejo porque nacen de él. Para cada rol activo (GAME_ROLES) u
     open y cada spec cuyo fx tiene consumidor: nodo `legacy.<role>.<spec>`
     con el mismo fx key, magnitud 1.0 y scaling legacyAttr sobre la misma
     característica que lo alimentaba (FX_ATTR) → la migración preserva el
     efecto bit a bit. NO se ofrecen para investigar (legacy: true). Las
     specs huérfanas (fx sin consumidor) no generan nodo: se documentan en
     la migración, no se fingen. */
  function buildLegacyNodes(def) {
    if (!def || !def.ROLES) return;
    const activos = def.GAME_ROLES || [];
    for (const [roleId, rol] of Object.entries(def.ROLES)) {
      const cubierto = activos.includes(roleId) || !!rol.open;
      if (!cubierto) continue;
      for (const [specId, spec] of Object.entries(rol.specs || {})) {
        const fx = spec.fx;
        if (!CONSUMER_OF_FX[fx]) continue; // huérfano: no hay efecto que preservar
        /* FUSIONES EFFECT-NEUTRAL de la línea (matriz C8/C9, discrepancia
           §D-8 y su eco exacto en juveniles/coordinador): cuando TODAS las
           especies de una plaza producen el MISMO efecto mecánico — sus fx
           keys se componen por máximo en el mismo consumidor, así que la
           clave es decorativa y mantenerlas separadas es renombrar el mismo
           efecto varias veces — la fusión las reconoce como lo que son:
           métodos del mismo oficio. Cada spec genera el nodo
           `legacy.<rol>.metodo_<spec>` que alimenta la clave UNIFICADA de
           la plaza escalando sobre la característica ORIGINAL de su especie
           (bit a bit en el consumidor: misma magnitud 1.0, mismo scaling
           legacyAttr, misma composición por máximo — la contribución que
           antes llegaba por la clave histórica llega ahora por la unificada
           con el mismo número exacto). El nombre y la descripción de la
           especie se conservan: son la identidad del profesional, no una
           promesa mecánica distinta. Las anclas viejas de los saves
           (`legacy.<rol>.<spec>`) se reescriben a las fusionadas por
           nodeMigrations en la normalización.
           · F3.4 — porteros: cuatro especies → portero_metodo (trainWeek).
           · F3.5 — entrenador_juvenil: cuatro especies → juvenil_metodo
             (promote). coord_inferiores: tres especies → coord_estructura
             (trainWeek). La cantera NO se funde: solo el formador producía
             efecto y el técnico se cablea como especie distinta con
             consumidor propio — ahí las especies sí difieren de verdad. */
        const FUSION_CLAVE = {
          porteros: 'portero_metodo',
          entrenador_juvenil: 'juvenil_metodo',
          coord_inferiores: 'coord_estructura'
        };
        const fusion = FUSION_CLAVE[roleId] || null;
        const fxKey = fusion || fx;
        const id = fusion ? 'legacy.' + roleId + '.metodo_' + specId : 'legacy.' + roleId + '.' + specId;
        if (nodes[id]) continue;
        nodes[id] = {
          id: id, role: roleId, branch: null,
          name: spec.name, desc: spec.desc, tier: 'fundamentos',
          requires: { all: [], any: [] }, exclusiveGroup: null, exclusiveScope: null,
          synergyWith: [], hidden: null, unlocks: [],
          cost: 0, durationWeeks: 0, affinityAttr: FX_ATTR[fx] || rol.attrs[0],
          effects: [{
            key: fxKey, consumer: CONSUMER_OF_FX[fxKey], magnitude: 1,
            scaling: 'legacyAttr', scalingAttr: FX_ATTR[fx] || rol.attrs[0],
            capGroup: CAPGROUP_OF_FX[fxKey]
          }],
          legacy: true
        };
        legacyMap[roleId + '.' + specId] = id;
        if (fusion) nodeMigrations['legacy.' + roleId + '.' + specId] = id;
      }
    }
  }

  /* Los nodos nuevos declarados arriba completan sus effects con consumer y
     capGroup derivados del fx — una sola fuente de verdad, imposible que
     diverjan. */
  function completeEffects() {
    for (const n of Object.values(nodes)) {
      for (const fx of n.effects) {
        if (!fx.consumer) fx.consumer = CONSUMER_OF_FX[fx.key] || null;
        if (!fx.capGroup) fx.capGroup = CAPGROUP_OF_FX[fx.key] || null;
        if (!fx.scalingAttr) fx.scalingAttr = n.affinityAttr;
      }
    }
  }

  /* ---------- validador de catálogo ----------
     Contrato del doc 11 y §E1: referencias existentes, ausencia de ciclos,
     exclusividades bien formadas, todo effect con consumer/capGroup
     conocidos, ningún nodo implementado sin consumidor. Devuelve la lista
     de errores (vacía = catálogo válido). */
  function validate(def) {
    const errs = [];
    const e = m => errs.push(m);
    const roleDef = r => def && def.ROLES && def.ROLES[r];

    for (const [bid, b] of Object.entries(branches)) {
      if (!roleDef(b.role)) e('rama ' + bid + ': rol desconocido ' + b.role);
      (b.roles || []).forEach(rid => {
        if (!roleDef(rid)) e('rama ' + bid + ': plaza compartida desconocida ' + rid);
        if (rid !== b.role && roles[rid] && roles[rid].branches.indexOf(bid) < 0) {
          e('rama ' + bid + ': la plaza ' + rid + ' no la tiene registrada');
        }
      });
      if (!b.nodes.length) e('rama ' + bid + ': sin nodos');
      for (const nid of b.nodes) {
        if (!nodes[nid]) e('rama ' + bid + ': nodo inexistente ' + nid);
        else if (nodes[nid].branch !== bid) e('rama ' + bid + ': nodo ' + nid + ' declara otra rama');
      }
    }
    for (const [rid, r] of Object.entries(roles)) {
      if (!r.branches.length) e('rol ' + rid + ': sin ramas');
      for (const bid of r.branches) if (!branches[bid]) e('rol ' + rid + ': rama inexistente ' + bid);
      /* una rama nunca se repite en la lista de una plaza (la compartición
         se declara una sola vez en la rama) */
      if (r.branches.length !== new Set(r.branches).size) e('rol ' + rid + ': ramas repetidas en su lista');
    }

    for (const [nid, n] of Object.entries(nodes)) {
      if (!roleDef(n.role)) e(nid + ': rol desconocido ' + n.role);
      if (TIERS.indexOf(n.tier) < 0) e(nid + ': tier desconocido ' + n.tier);
      if (!n.legacy) {
        if (!n.branch || !branches[n.branch]) e(nid + ': nodo investigable sin rama válida');
        if (!(n.cost > 0)) e(nid + ': coste no positivo');
        if (!(n.durationWeeks >= 1)) e(nid + ': duración inválida');
      } else if (n.branch !== null) {
        e(nid + ': nodo compat con rama (los compat no cuelgan del árbol real)');
      }
      /* características válidas para afinidad/escalado: en una rama
         compartida la unión de las de TODAS las plazas que la comparten
         (cada profesional modula con las suyas — quien no la tiene va
         neutro, nunca es error); en nodo compat o rama simple, las de su
         propio rol como siempre */
      let attrs = roleDef(n.role) ? roleDef(n.role).attrs : [];
      const br = n.branch && branches[n.branch];
      if (!n.legacy && br && br.roles) {
        const union = {};
        br.roles.forEach(rid => {
          (roleDef(rid) ? roleDef(rid).attrs : []).forEach(a => { union[a] = true; });
        });
        attrs = Object.keys(union);
      }
      if (n.affinityAttr && attrs.indexOf(n.affinityAttr) < 0) {
        e(nid + ': affinityAttr ' + n.affinityAttr + ' no es característica del rol ' + n.role + ' ni de ninguna plaza de su rama');
      }
      const reqs = (n.requires && n.requires.all || []).concat(n.requires && n.requires.any || []);
      for (const r2 of reqs) if (!nodes[r2]) e(nid + ': requisito inexistente ' + r2);
      for (const u of n.unlocks || []) if (!nodes[u]) e(nid + ': unlock inexistente ' + u);
      if (!n.effects.length) e(nid + ': nodo sin effects — prohibido implementar sin consumidor');
      for (const fx of n.effects) {
        if (!fx.consumer || CONSUMERS.indexOf(fx.consumer) < 0) {
          e(nid + ': effect ' + fx.key + ' sin consumer conocido (' + fx.consumer + ')');
        }
        if (CONSUMER_OF_FX[fx.key] !== fx.consumer) {
          e(nid + ': effect ' + fx.key + ' con consumer que no es el cableado (' + fx.consumer + ' vs ' + CONSUMER_OF_FX[fx.key] + ')');
        }
        if (!fx.capGroup || CAPGROUPS.indexOf(fx.capGroup) < 0) {
          e(nid + ': effect ' + fx.key + ' sin capGroup conocido (' + fx.capGroup + ')');
        }
        if (!(fx.magnitude > 0 && fx.magnitude <= 1)) e(nid + ': magnitud fuera de rango en ' + fx.key);
        if (['legacyAttr', 'quality', 'flat'].indexOf(fx.scaling) < 0) e(nid + ': scaling desconocido ' + fx.scaling);
        if (fx.scaling !== 'flat' && attrs.indexOf(fx.scalingAttr) < 0) {
          e(nid + ': scalingAttr ' + fx.scalingAttr + ' no es característica del rol ' + n.role);
        }
        if (fx.scaling === 'legacyAttr' && !n.legacy) {
          e(nid + ': scaling legacyAttr fuera de nodo compat — la escala de calidad de los nodos nuevos es quality/flat');
        }
      }
      if (n.exclusiveGroup && ['especializacion', 'maestria'].indexOf(n.exclusiveScope) < 0) {
        e(nid + ': exclusiveScope inválido ' + n.exclusiveScope);
      }
    }

    /* ciclos en requires/unlocks: DFS con pila de recorrido */
    const grafo = {};
    for (const [nid, n] of Object.entries(nodes)) {
      grafo[nid] = ((n.requires && n.requires.all) || []).concat((n.requires && n.requires.any) || [], n.unlocks || [])
        .filter(x => nodes[x]);
    }
    const estado = {}; // 0 sin visitar, 1 en pila, 2 cerrado
    const ciclo = [];
    const dfs = x => {
      estado[x] = 1; ciclo.push(x);
      for (const y of grafo[x] || []) {
        if (estado[y] === 1) { e('ciclo en requisitos: ' + ciclo.concat(y).join(' -> ')); return true; }
        if (!estado[y] && dfs(y)) return true;
      }
      ciclo.pop(); estado[x] = 2; return false;
    };
    for (const nid of Object.keys(nodes)) if (!estado[nid] && dfs(nid)) break;

    /* legacyMap: cada entrada apunta a un nodo compat existente y coherente */
    for (const [clave, nid] of Object.entries(legacyMap)) {
      const n = nodes[nid];
      if (!n) { e('legacyMap ' + clave + ': nodo inexistente ' + nid); continue; }
      if (!n.legacy) e('legacyMap ' + clave + ': el nodo no es compat');
      const partes = clave.split('.');
      if (n.role !== partes[0]) e('legacyMap ' + clave + ': rol incoherente');
    }
    /* cobertura de la capa compat: toda spec con consumidor de rol activo/
       open tiene su nodo (si STAFFDEF está disponible para comprobarlo) */
    if (def && def.ROLES) {
      const activos = def.GAME_ROLES || [];
      for (const [rid, rol] of Object.entries(def.ROLES)) {
        if (!activos.includes(rid) && !rol.open) continue;
        for (const [sid, spec] of Object.entries(rol.specs || {})) {
          if (!CONSUMER_OF_FX[spec.fx]) continue;
          if (!legacyMap[rid + '.' + sid]) e('spec con consumidor sin nodo compat: ' + rid + '.' + sid);
        }
      }
    }
    for (const [viejo, nuevo] of Object.entries(nodeMigrations)) {
      if (!nodes[nuevo]) e('nodeMigrations: destino inexistente ' + viejo + ' -> ' + nuevo);
    }
    return errs;
  }

  /* construcción: los nodos nuevos se declaran arriba; los compat nacen del
     STAFFDEF ya cargado (orden de scripts: staffdef antes que stafftree) */
  buildLegacyNodes(window.STAFFDEF);
  completeEffects();

  window.STAFFTREE = {
    version: 1,
    nodes: nodes, branches: branches, roles: roles,
    legacyMap: legacyMap, nodeMigrations: nodeMigrations,
    FX_ATTR: FX_ATTR, CONSUMER_OF_FX: CONSUMER_OF_FX, CAPGROUP_OF_FX: CAPGROUP_OF_FX,
    CONSUMERS: CONSUMERS, CAPGROUPS: CAPGROUPS, TIERS: TIERS,
    validate: validate
  };
})();
