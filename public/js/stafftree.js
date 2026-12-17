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
    /* F3.6 — la familia del asesor del segundo entrenador: la profundidad
       investigada en cada área del catálogo táctico y en la inteligencia
       táctica transversal. Su consumidor es la derivación documentada del
       nivel del asesor y la extensión de cobertura por área en seedTacPro
       (app.js) — nunca multiplicadores de partido */
    asesor_metodo: 'asistencia_tactica', asesor_ofensiva: 'asistencia_tactica',
    asesor_defensiva: 'asistencia_tactica', asesor_analisis: 'observacion',
    asesor_desarrollo: 'entrenamiento'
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
    /* F3.6 — la familia del asesor: el consumidor real es seedTacPro
       (app.js), la siembra de la pizarra que deriva el nivel del asesor
       de la profundidad del árbol y extiende la cobertura por área —
       contrato T2 intacto (mismas áreas, mismas puertas), medido con
       advisorAudit en la sección P del harness */
    asesor_metodo: 'seedTacPro', asesor_ofensiva: 'seedTacPro',
    asesor_defensiva: 'seedTacPro', asesor_analisis: 'seedTacPro',
    asesor_desarrollo: 'seedTacPro'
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
    'keeperFormMul', 'seedTacPro'];

  /* Grupos de cap conocidos. La regla anti-exploit vigente: mismo fx key no
     se apila — manda el máximo; la combinación ENTRE claves la hace el
     consumidor con su propio tope (p. ej. scopedRecovery combina familias
     con tope 0.5, ya implementado). El capGroup documenta la familia de
     techo a la que pertenece cada efecto. */
  const CAPGROUPS = ['fichajes-precio', 'scouting-cobertura', 'scouting-precision',
    'scouting-potencial', 'rival-info', 'porteros-entreno', 'cantera-progresion',
    'juvenil-debut', 'recuperacion', 'economia-gastos', 'obras', 'renovaciones-sueldo',
    'prevencion-general', 'prevencion-familias', 'control-cargas',
    'porteros-consistencia', 'asesor-nivel'];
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
    /* F3.6 — las cinco claves del asesor comparten la familia de techo de
       la derivación: el nivel del asesor se calcula sumándolas y queda
       capado en el rango 0-5 del contrato T2; la cobertura es binaria por
       área (conocido o no conocido). Misma clave nunca se apila: el máximo
       manda como en toda la línea */
    asesor_metodo: 'asesor-nivel', asesor_ofensiva: 'asesor-nivel',
    asesor_defensiva: 'asesor-nivel', asesor_analisis: 'asesor-nivel',
    asesor_desarrollo: 'asesor-nivel'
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
         efecto compone sumando en el mismo término del nivel del médico
         (coef ×0.10, tope compartido del conjunto: la probabilidad nunca
         baja de cero por causa médica) */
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
