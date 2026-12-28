/* =========================================================================
   STAFFDEF — definiciones del sistema de empleados (mega-prompt 2026-12-10)
   Datos externos al motor: el motor (staff.js) consulta, nunca hardcodea.
   Profesiones, atributos específicos, especialidades con efecto real,
   edades orientativas de jubilación y cursos por profesión.

   Formato de cada profesión:
     dept: departamento A..H
     attrs: características específicas (con potencial individual por empleado)
     specs: especialidades — cada una con su efecto medible documentado
     retire: edad orientativa de jubilación (el individuo varía ±2)
     courses: catálogo de formación compatible
   ========================================================================= */
(function () {
  const DEPTS = {
    A: 'Dirección del club', B: 'Cuerpo técnico', C: 'Scouting y fichajes', D: 'Cantera',
    E: 'Servicios médicos', F: 'Administración y economía', G: 'Comunicación y marketing', H: 'Instalaciones y operaciones'
  };

  /* Efectos medibles — la moneda del principio 3. Cada especialidad referencia
     una mecánica real del juego; staff.js los traduce a números cada semana. */
  const ROLES = {
    /* ---------- las 8 profesiones activas en F1 ---------- */
    secretario: {
      dept: 'A', name: 'Secretario técnico', retire: 68,
      attrs: ['investigacion', 'analisis', 'negociacion', 'descubrimiento'],
      specs: {
        investigador: { name: 'Investigador', fx: 'informes_rapidos', desc: 'Reduce el tiempo de obtención de información de jugadores.' },
        negociador: { name: 'Negociador', fx: 'mejores_condiciones', desc: 'Mejores condiciones en los fichajes.' },
        analista: { name: 'Analista', fx: 'informes_precisos', desc: 'Informes de jugadores más precisos (menos horquilla).' },
        descubridor: { name: 'Descubridor', fx: 'hallazgos', desc: 'Más posibilidades de encontrar jugadores desconocidos.' }
      },
      courses: ['investigacion_basica', 'investigacion_avanzada', 'negociacion_profesional', 'analisis_avanzado', 'inteligencia_mercado']
    },
    segundo: {
      dept: 'B', name: 'Segundo entrenador', retire: 65,
      attrs: ['asistencia_tactica', 'observacion', 'entrenamiento', 'motivacion'],
      specs: {
        analista_tactico: { name: 'Analista táctico', fx: 'info_rival', desc: 'Mejora el conocimiento del rival antes del partido.' },
        /* F3.6 — descripciones honestas de las especies del segundo (matriz
           C1): el efecto real de ayudante y estratega nunca fue su fx
           (huérfanos documentados entreno_plus/variantes) sino la cobertura
           de su área en el asesor — eso es lo que cuentan ahora. El
           motivador nunca tuvo efecto alguno (la motivación es territorio
           del psicólogo/asistente, puestos que no existen aún): la
           generación futura ya no lo produce (noGen) y su ficha legada lo
           dice sin fingir. */
        ayudante: { name: 'Ayudante de entrenamiento', fx: 'entreno_plus', desc: 'Ve al jugador a diario en el entreno: el asesor lee mejor los roles y las reconversiones.' },
        motivador: { name: 'Motivador', fx: 'moral_plus', desc: 'El trabajo de la motivación es oficio del psicólogo: en este sistema no tiene efecto medible.', noGen: true },
        estratega: { name: 'Estratega', fx: 'variantes', desc: 'Prepara variantes de ataque con el míster: el asesor amplía su lectura ofensiva.' }
      },
      courses: ['analisis_tactico', 'metodologia_entrenamiento', 'direccion_grupos', 'observacion_rivales']
    },
    medico: {
      dept: 'E', name: 'Médico', retire: 70,
      attrs: ['diagnostico', 'prevencion', 'evaluacion', 'seguimiento'],
      specs: {
        diagnostico: { name: 'Diagnóstico', fx: 'lesiones_precisas', desc: 'Identifica con exactitud el alcance de cada lesión.' },
        deportiva: { name: 'Medicina deportiva', fx: 'gestion_medica', desc: 'Mejora la gestión médica general de la plantilla.' },
        prevencion: { name: 'Prevención', fx: 'menos_lesiones', desc: 'Reduce la probabilidad de lesión en entrenamiento y partido.' },
        muscular: { name: 'Lesiones musculares', fx: 'musculares_cortas', desc: 'Las lesiones musculares duran menos.' }
      },
      courses: ['medicina_deportiva', 'diagnostico_lesiones', 'prevencion_deportiva', 'medicina_muscular']
    },
    financiero: {
      dept: 'F', name: 'Director financiero', retire: 68,
      attrs: ['planificacion', 'control_gastos', 'financiacion', 'inversiones'],
      specs: {
        ahorro: { name: 'Ahorro', fx: 'gastos_menores', desc: 'Optimiza los gastos semanales del club.' },
        inversiones: { name: 'Inversiones', fx: 'inversiones_rentables', desc: 'Mejora la rentabilidad de las inversiones.' },
        financiacion: { name: 'Financiación', fx: 'credito_mejor', desc: 'Mejores condiciones de financiación.' },
        planificador: { name: 'Planificación', fx: 'prevision', desc: 'Anticipa necesidades económicas y evita imprevistos.' }
      },
      courses: ['direccion_financiera', 'economia_deportiva', 'gestion_inversiones', 'control_presupuestario']
    },
    ojeador: {
      dept: 'C', name: 'Jefe de ojeadores', retire: 68,
      attrs: ['organizacion', 'deteccion', 'evaluacion', 'planificacion'],
      specs: {
        coordinador: { name: 'Coordinador', fx: 'red_eficiente', desc: 'La red de ojeadores cubre más mercado.' },
        descubridor: { name: 'Descubridor', fx: 'mercado_raro', desc: 'Aparecen jugadores desconocidos en el mercado.' },
        juvenil: { name: 'Especialista juvenil', fx: 'jovenes_mercado', desc: 'Más y mejores promesas en el mercado.' },
        analista: { name: 'Analista', fx: 'medias_precisas', desc: 'Las medias estimadas del mercado son más fiables.' }
      },
      courses: ['direccion_scouting', 'deteccion_talento', 'evaluacion_futbolistas', 'organizacion_ojeadores']
    },
    preparador: {
      dept: 'B', name: 'Preparador físico', retire: 65,
      attrs: ['resistencia', 'fuerza', 'velocidad', 'recuperacion'],
      specs: {
        resistencia: { name: 'Resistencia', fx: 'resistencia_plus', desc: 'El equipo mantiene mejor el esfuerzo en los partidos.' },
        fuerza: { name: 'Fuerza', fx: 'fuerza_plus', desc: 'Mejora el desarrollo de la fuerza en entrenamiento.' },
        velocidad: { name: 'Velocidad', fx: 'velocidad_plus', desc: 'El trabajo de velocidad rinde más.' },
        recuperacion: { name: 'Recuperación', fx: 'forma_recupera', desc: 'El estado de forma se recupera más rápido entre partidos.' },
        integral: { name: 'Preparación integral', fx: 'fisico_equilibrado', desc: 'Trabajo físico equilibrado en todas las capacidades.' }
      },
      courses: ['preparacion_fisica', 'entrenamiento_resistencia', 'desarrollo_fuerza', 'velocidad_explosividad', 'recuperacion_deportiva', 'planificacion_cargas']
    },
    director: {
      dept: 'A', name: 'Director deportivo', retire: 68,
      attrs: ['planificacion', 'negociacion', 'evaluacion', 'gestion'],
      specs: {
        negociador: { name: 'Negociador', fx: 'fichajes_mas_baratos', desc: 'Mejores precios y condiciones en fichajes.' },
        planificador: { name: 'Planificador', fx: 'alertas_plantilla', desc: 'Anticipa posiciones deficitarias de la plantilla.' },
        constructor: { name: 'Constructor de equipos', fx: 'coherencia', desc: 'La plantilla encaja mejor: menos redundancias y carencias.' }
      },
      courses: ['direccion_deportiva', 'negociacion_contratos', 'planificacion_plantillas', 'analisis_mercado']
    },
    cantera: {
      dept: 'D', name: 'Director de cantera', retire: 67,
      attrs: ['organizacion_cantera', 'formacion', 'deteccion', 'planificacion_juvenil'],
      specs: {
        formador: { name: 'Formador', fx: 'filial_evolucion', desc: 'Los juveniles del filial evolucionan más rápido.' },
        descubridor: { name: 'Descubridor', fx: 'filial_calidad', desc: 'Las incorporaciones al filial llegan con mejor nivel.' },
        organizador: { name: 'Organizador', fx: 'filial_eficiencia', desc: 'Las categorías inferiores rinden más.' },
        tecnico: { name: 'Técnico', fx: 'filial_tecnica', desc: 'El desarrollo técnico de los jóvenes mejora.' }
      },
      courses: ['direccion_cantera', 'formacion_juvenil', 'desarrollo_tecnico']
    },
    instalaciones: {
      dept: 'H', name: 'Responsable de instalaciones', retire: 67,
      attrs: ['organizacion', 'mantenimiento', 'planificacion', 'recursos'],
      specs: {
        deportivas: { name: 'Instalaciones deportivas', fx: 'estadio_mejor', desc: 'Las instalaciones rinden mejor su nivel.' },
        recursos: { name: 'Optimización de recursos', fx: 'mantenimiento_barato', desc: 'El mantenimiento cuesta menos.' },
        mejoras: { name: 'Planificación de mejoras', fx: 'obras_eficientes', desc: 'Las mejoras del estadio salen más a cuenta.' }
      },
      courses: ['gestion_instalaciones', 'mantenimiento_deportivo', 'administracion_infraestructuras']
    },

    /* ---------- catálogo F3 (definido ya, contratable en fases siguientes) ---------- */entrenador: rol('B', 'Entrenador', 65, 'tactica,entrenamiento,motivacion,vestuario', [
        ['tactico', 'Táctico', 'adaptacion_sistema', 'El equipo se adapta mejor al sistema de juego.'],
        ['ofensivo', 'Ofensivo', 'ataque_plus', 'Potencia el comportamiento ofensivo.'],
        ['defensivo', 'Defensivo', 'defensa_plus', 'Mejora la organización defensiva.'],
        ['motivador', 'Motivador', 'moral_alta', 'La moral se mantiene alta.'],
        ['formador', 'Formador', 'jovenes_evolucion', 'Los jóvenes evolucionan más rápido.']
      ]),
    /* F3.4: descripciones honestas tras la fusión effect-neutral — las
       cuatro especies producen el MISMO efecto mecánico (la clave unificada
       portero_metodo) y la descripción ya no puede prometer una
       especialización que no existe. La diferencia es la identidad del
       profesional — en qué escuela se forjó su método — nunca un efecto
       mecánico distinto (precedente del arreglo de la spec negociador en
       F3.1). */
    porteros: rol('B', 'Entrenador de porteros', 66, 'reflejos,colocacion,juego_aereo,tecnica', [
        ['reflejos', 'Reflejos', 'por_reflejos', 'Los porteros del club entrenan más rápido con su método.'],
        ['aereo', 'Juego aéreo', 'por_aereo', 'Los porteros del club entrenan más rápido con su método, forjado en el juego aéreo.'],
        ['colocacion', 'Colocación', 'por_colocacion', 'Los porteros del club entrenan más rápido con su método, forjado en la colocación y la anticipación.'],
        ['pies', 'Juego con los pies', 'por_pies', 'Los porteros del club entrenan más rápido con su método, forjado en el juego con los pies.']
      ]),
    /* F5.1: el primer entrenador técnico de la hornada F5. Las tres
       especies son las del doc 05 §8 y cada una nace con un efecto DISTINTO
       por perfil de jugador — nunca tres renombres del mismo multiplicador:
       el organizador trabaja la circulación de los centrocampistas, el
       distribuidor largo la salida de defensas y pivotes y el pasador
       vertical la distribución de mediapuntas y delanteros. La rama general
       del método se investiga después en el árbol. */
    entrenador_pase: rol('B', 'Entrenador de pase', 65, 'tecnica,vision,entrenamiento,tactica', [
        ['organizador', 'Organizador', 'pase_circulacion', 'Los centrocampistas mejoran más rápido su pase.'],
        ['pasador_vertical', 'Pasador vertical', 'pase_vertical', 'Los mediapuntas y los delanteros mejoran más rápido su pase.'],
        ['distribuidor_largo', 'Distribuidor largo', 'pase_distribucion', 'Los defensas y los pivotes mejoran más rápido su pase.']
      ]),
    /* F5.2: el segundo entrenador técnico de la hornada F5 — el entrenador
       de entradas (doc 05 §9). La categoría real que gobierna es EN, la más
       pesada de la demarcación DEF en TRAIN_W y trabajo secundario de los
       medios defensivos. Las tres especies del doc nacen con efecto
       DISTINTO por perfil de jugador, jamás renombres del mismo
       multiplicador: el defensor posicional trabaja la contención y las
       coberturas de TODA la zaga, el defensor agresivo el duelo físico de
       centrales y pivotes y el especialista en anticipación el corte de
       líneas de pivotes y mediocentros. La rama general del método se
       investiga después en el árbol. Las características del oficio:
       el posicionamiento (tactica), la técnica de la entrada (tecnica),
       la lectura del juego (vision) y el método de enseñanza
       (entrenamiento). */
    entrenador_entradas: rol('B', 'Entrenador de entradas', 65, 'tactica,tecnica,vision,entrenamiento', [
        ['posicional', 'Defensor posicional', 'entradas_posicional', 'Los defensas mejoran más rápido sus entradas.'],
        ['agresivo', 'Defensor agresivo', 'entradas_agresivo', 'Los centrales y los pivotes mejoran más rápido sus entradas.'],
        ['anticipacion', 'Especialista en anticipación', 'entradas_anticipacion', 'Los pivotes y los mediocentros mejoran más rápido sus entradas.']
      ]),
    /* F5.3: el tercer entrenador técnico de la hornada F5 — el entrenador
       de remate (doc 05 §10). La categoría real que gobierna es FE, la más
       pesada de la delantera en TRAIN_W (1.0) y secundaria del medio (0.5).
       Las tres especies del doc nacen con efecto DISTINTO por perfil de
       jugador, jamás renombres del mismo multiplicador: el cazagoles
       trabaja la finalización de área de TODA la delantera — el oficio
       universal del nueve, como la contención lo es de la zaga —, el
       rematador aéreo el juego por alto de los delanteros centro y los
       centrales que suben al balón parado — la única vía real de gol de
       un zaguero — y el delantero de movimientos el remate en carrera y
       la llegada de extremos, segundos delanteros y mediapuntas. La rama
       general del método se investiga después en el árbol. Las
       características del oficio: la técnica del golpeo (tecnica), el
       instinto y la lectura del rebote (vision), el movimiento sin balón
       y la llegada (tactica) y el método de enseñanza (entrenamiento). */
    entrenador_remate: rol('B', 'Entrenador de remate', 65, 'tecnica,vision,tactica,entrenamiento', [
        ['cazagoles', 'Cazagoles', 'remate_cazador', 'Los delanteros mejoran más rápido su remate.'],
        ['aereo', 'Rematador aéreo', 'remate_aereo', 'Los delanteros centro y los centrales mejoran más rápido su remate.'],
        ['movimientos', 'Delantero de movimientos', 'remate_movimientos', 'Los extremos, los segundos delanteros y los mediapuntas mejoran más rápido su remate.']
      ]),
    /* F5.4: el cuarto entrenador técnico de la hornada F5 — el entrenador
       de regate (doc 05 §11), elegido sobre el de tiro por la riqueza de
       su matriz medible: la categoría AG es la más cruzada de TRAIN_W
       (MED 0.7 / DEL 0.6, la única dimensión técnica que pesa alto en dos
       líneas) y las tres especies del doc tienen consumidor honesto en
       trainWeek sin huecos que documentar — el balón parado del tiro se
       resuelve en F5.5 con su diseño propio. Las tres especies nacen con
       efecto DISTINTO por perfil de jugador, jamás renombres del mismo
       multiplicador. La matriz se diseñó con verdad futbolística
       documentada y NINGUNA especie es de línea gruesa — el regate es el
       oficio más posicional de todos (el regate del extremo y el del
       pivote son casi deportes distintos), así que sin evidencia fina no
       hay especialización: solo el método general, decisión documentada
       frente al grueso de pase/entradas/remate:
       · extremo desequilibrante — extremos y segundos delanteros: el uno
         contra uno con el defensor delante y campo por delante es el
         oficio compartido de la banda y de la segunda punta — «el
         desequilibrante» del fútbol clásico ES el extremo o el segundo
         delantero; el mediapunta y el nueve desequilibran de otra manera
         (en corto, en la zona densa);
       · conductor interior — mediocentros, interiores y pivotes: la
         conducción por dentro, la protección y la salida de presión con
         balón son el oficio del medio que recibe de la defensa — la
         salida de presión del pivote es regate, no pase, y es la verdad
         futbolística menos intuitiva de la matriz (el mediocentro
         defensivo también regatea); el mediapunta no conduce desde
         atrás: recibe ya entre líneas;
       · especialista en espacios reducidos — mediapuntas, segundos
         delanteros y delanteros centro: el regate corto del que recibe
         en la zona más densa del campo — entre líneas y dentro del área
         con la espalda a la portería, donde el control orientado y el
         giro son la única salida.
       El segundo delantero es el ÚNICO perfil con dos especies — verdad
       futbolística deliberada: es el único atacante cuya posición exige
       el uno contra uno en campo abierto Y el regate en corto entre
       líneas — y el cap compartido doma el solape. La rama general del
       método se investiga después en el árbol. Las características del
       oficio: la técnica del control y la finta (tecnica), el cuándo
       conducir y cuándo soltar (tactica), la lectura del hueco antes de
       recibir (vision) y el método de enseñanza (entrenamiento). */
    entrenador_regate: rol('B', 'Entrenador de regate', 65, 'tecnica,tactica,vision,entrenamiento', [
        ['desequilibrante', 'Extremo desequilibrante', 'regate_desequilibrante', 'Los extremos y los segundos delanteros mejoran más rápido su regate.'],
        ['conductor', 'Conductor interior', 'regate_conductor', 'Los mediocentros, los interiores y los pivotes mejoran más rápido su regate.'],
        ['reducidos', 'Especialista en espacios reducidos', 'regate_reducidos', 'Los mediapuntas, los segundos delanteros y los delanteros centro mejoran más rápido su regate.']
      ]),
    /* F5.5: el quinto y último entrenador técnico de la hornada F5 — el
       entrenador de tiro (doc 05 §12). La categoría real que gobierna es
       TI (DEL 0.6 / MED 0.4 en TRAIN_W — el golpeo en juego, distinto del
       remate FE que es la finalización de área). Las tres especies del
       doc nacen con efecto DISTINTO por perfil de jugador, jamás
       renombres del mismo multiplicador. LA DEUDA DE DISEÑO DEL BALÓN
       PARADO, resuelta con verdad tras investigar el motor (documentada
       en docs/PENDIENTE-EMPLEADOS.md y en el commit): las faltas directas
       NO existen en la simulación de partidos — no hay evento de falta ni
       de córner — pero los PENALTIS sí, y los decide la puntería TI real
       (tanda de las eliminatorias: conv 0.55+TI×0.0032) — y el penalti ES
       balón parado. La especie se queda, por tanto, con evidencia honesta
       y acotada: los lanzadores que el míster DESIGNA de verdad en las
       listas de tiro directo (penaltis y faltas — los córneres fuera: el
       córner es un centro, oficio del pase, no del tiro). El entrenamiento
       acelerado es real en todos los casos (el TI alimenta la media como
       toda categoría); la narrativa jamás promete goles de falta que el
       motor no simula. Sin designación no hay especialización — la lista
       ordenada de takersInXI NO es evidencia (completa con todo el once
       por puntería: usarla haría la especie universal, es decir fingida).
       Matriz de las otras dos especies, sin línea gruesa como en el
       regate — el tiro lejano y la colocación son oficios posicionales
       y sin evidencia fina no hay especialización, solo el método:
       · especialista en larga distancia — mediocentros, interiores y
         mediapuntas: el tiro desde fuera del área es el oficio del que
         llega a la frontal o recibe entre líneas con el portero lejos.
         El pivote queda fuera: sujetar la posición es su trabajo y su
         disparo es ocasional, no oficio — si el míster le pone a
         entrenar tiro le llega solo el método general;
       · especialista en precisión — extremos, segundos delanteros y
         delanteros centro: la colocación buscando la escuadra es el
         oficio universal del delantero con evidencia fina — las tres
         demarcaciones de ataque la ejercen dentro y alrededor del área.
       Las dos especies posicionales son disjuntas por línea (medio
       contra delantera) a diferencia del solape interno del regate: el
       solape verdadero de esta matriz es el lanzador designado, que
       cruza las dos líneas — el mediapunta o el delantero que lanza las
       faltas compone su especie posicional con la del balón parado, y
       el cap compartido lo doma. La zaga no recibe especialización: el
       tiro del central es ocasional y su gol de verdad a balón parado
       es de cabeza — la vía aérea del entrenador de remate, contraste
       documentado. Las características del oficio, distintas de las de
       los cuatro técnicos anteriores porque el oficio ES distinto: la
       técnica del golpeo franco y repetido (tecnica), la potencia del
       disparo lejano (fuerza — la característica del golpeo de potencia,
       reutilizada por acepción exacta de fuerza aplicada), la lectura
       del portero y la elección de la escuadra (vision — la selección
       de tiro del doc) y el método de enseñanza (entrenamiento). */
    entrenador_tiro: rol('B', 'Entrenador de tiro', 65, 'tecnica,fuerza,vision,entrenamiento', [
        ['larga_distancia', 'Especialista en larga distancia', 'tiro_lejana', 'Los mediocentros, los interiores y los mediapuntas mejoran más rápido su tiro.'],
        ['precision', 'Especialista en precisión', 'tiro_precision', 'Los extremos, los segundos delanteros y los delanteros centro mejoran más rápido su tiro.'],
        ['balon_parado', 'Especialista en balón parado', 'tiro_parado', 'Los lanzadores designados de faltas y penaltis mejoran más rápido su tiro.']
      ]),
    /* F5.6 — el psicólogo deportivo, sexta plaza del cuerpo técnico y la
       primera que NO es un técnico de demarcación: su territorio es la moral
       y el vestuario (matriz del doc 08), que en el motor existen de verdad
       — p.moral alimenta userStrength en cada partido y el score() de la
       alineación automática, y solo se recupera ganando (la espiral de la
       mala racha es real). Las cuatro especies del doc 05 §3 se acotan a la
       evidencia viva: resiliencia (las derrotas existen y hunden), cohesión
       (el no titular pierde moral por desconexión: el −1 del reparto) y
       presión competitiva (la nota de prensa individual castiga los errores
       — presión externa literal). Mediación y liderazgo EXISTEN desde la
       factory F2-4 (spec f2-vestuario): los conflictos viven en la bandeja
       y los capitanes se nombran — su nivel de plantilla (feedLevel) fija
       la detección y la puntería de la mediación, sin especie nueva: las
       cuatro de abajo siguen siendo su trabajo propio.
       Las características del oficio: la comunicación de la entrevista (su
       herramienta de cada semana, reutilizada del área de comunicación por
       acepción exacta), la empatía de la integración, la observación del
       vestuario (reutilizada del segundo) y la motivación de la recuperación
       anímica (reutilizada del cuerpo técnico — la acepción es exactamente
       la misma capacidad). */
    psicologo: rol('B', 'Psicólogo deportivo', 67, 'comunicacion,empatia,observacion,motivacion', [
        ['resiliencia', 'Especialista en resiliencia', 'psico_resiliencia', 'Las derrotas hunden menos la moral del vestuario.'],
        ['cohesion', 'Especialista en cohesión grupal', 'psico_cohesion', 'Los que juegan poco no se desconectan del grupo: mantienen mejor la moral.'],
        ['presion', 'Especialista en presión competitiva', 'psico_presion', 'Las críticas y los errores propios hunden menos la moral individual.']
      ]),
    /* F5.7 — el asistente del mánager, la última plaza del plan de empleados
       y la más distinta de todas: NO produce efecto numérico sobre el motor
       — es una plaza de CONSEJO (doc 07). Su consumidor es el generador de
       consejos de league.js: un motor que lee hechos YA existentes (minutos,
       contratos, moral, forma, economía, cantera, calendario y los contratos
       del propio cuerpo técnico), los cruza y los ordena por relevancia sin
       inventar datos ni ejecutar decisiones. Las seis especies nacen de las
       cuatro parejas de especializaciones excluyentes del doc 07 cribadas
       por la verdad del motor — la cuarta pareja (confidente del mánager /
       coordinador institucional) queda fuera documentada: no existe dimensión
       institucional que leer en el motor de hoy y el oficio del confidente
       es el propio método troncal. Cada especie cubre la familia de
       detectores de su superficie — jamás dos renombres del mismo aviso:
         · gestor de vestuario — la lectura humana de la plantilla: la moral
           hundida y el protagonismo perdido (la moral es verdad viva medida
           de F5.6; el share de minutos es la gramática real de las cesiones);
         · analista global — la lectura de los números de la plantilla:
           profundidad por demarcación contra el sistema de juego y el cruce
           minutos×importancia×contrato (el ejemplo literal del doc 07);
         · consejero económico — el gasto salarial contra los ingresos
           recurrentes en tendencia (memoria propia del asistente, ejemplo
           literal del doc);
         · especialista en relaciones humanas — las personas del propio
           club más allá del vestuario: los contratos del cuerpo técnico,
           decisión real del slice 14 que nadie superficia en mitad de
           temporada (verdad investigada: solo el verano los resuelve en
           pasivo);
         · planificador de temporada — el calendario real leído por delante:
           rivales exigentes concentrados cruzados con el desgaste de forma
           (ejemplo literal del doc);
         · gestor de crisis — la inferencia compuesta: la espiral de
           resultados y moral que se alimentan (la espiral es real en el
           motor — la moral solo vuelve ganando).
       Las características del oficio, las cuatro reutilizadas por acepción
       exacta: la observación de la lectura del vestuario (la del segundo y
       el psicólogo), el análisis de los números del club (el del secretario),
       la comunicación del consejo claro (la del psicólogo) y la
       planificación de la temporada y los compromisos (la del financiero). */
    asistente: rol('B', 'Asistente', 67, 'observacion,analisis,comunicacion,planificacion', [
        ['gestor_vestuario', 'Gestor de vestuario', 'asist_vestuario', 'Detecta el malestar del vestuario y la pérdida de protagonismo antes de que estallen.'],
        ['analista_global', 'Analista global', 'asist_plantilla', 'Cruza los números de la plantilla: profundidad por demarcación, minutos y contratos.'],
        ['consejero_economico', 'Consejero económico', 'asist_economia', 'Vigila el pulso del gasto salarial frente a los ingresos recurrentes del club.'],
        ['relaciones_humanas', 'Especialista en relaciones humanas', 'asist_relaciones', 'Lleva al día los contratos del propio cuerpo técnico y avisa antes de que el verano decida solo.'],
        ['planificador', 'Planificador de temporada', 'asist_planificacion', 'Lee el calendario por delante: las semanas que concentran partidos exigentes con la plantilla desgastada.'],
        ['gestor_crisis', 'Gestor de crisis', 'asist_crisis', 'Detecta la espiral de resultados y moral antes de que la crisis se declare.']
      ]),
    analista: rol('B', 'Analista táctico', 68, 'analisis_partidos,debilidades,interpretacion,informes', [
        ['rivales', 'Analista de rivales', 'debilidades_rival', 'Descubre debilidades del adversario: el informe del próximo rival es más fiable.']
        /* propio/estrategico fuera esta hornada (documentado en EMPLEADOS-PLAN §F3):
           sin mecánica honesta cableable hoy — el equipo propio ya es
           transparente y «proponer ajustes» sin efecto sería decorativo. */
      ]),
    oj_nacional: rol('C', 'Ojeador nacional', 68, 'conocimiento,deteccion,evaluacion_tecnica,evaluacion_potencial', [
        /* «Primera división::scouting» es homónimo deliberado: la fila plana
           «Primera división» es el nombre propio de la liga española y esta
           acepción es genérica (la primera categoría del país que se juegue). */
        ['primera', 'Primera división::scouting', 'sc_primera', 'Descubre el talento oculto de Primera y sus informes de la liga nacional son más fiables.'],
        ['inferiores', 'Categorías inferiores', 'sc_inferiores', 'Descubre juveniles de canteras ajenas y afina sus informes.'],
        ['promesas', 'Jóvenes promesas', 'sc_promesas', 'Detecta promesas del fútbol nacional y afina sus informes.'],
        ['veteranos', 'Veteranos', 'sc_veteranos', 'Encuentra oportunidades veteranas y afina sus informes.']
      ]),
    oj_internacional: rol('C', 'Ojeador internacional', 68, 'conocimiento_int,investigacion,oportunidades,evaluacion', [
        ['europa', 'Europa', 'sc_europa', 'Descubre el talento de las ligas europeas y afina sus informes de esos mercados.'],
        ['sudamerica', 'Sudamérica', 'sc_sudamerica', 'Descubre el talento de las ligas sudamericanas y afina sus informes de esos mercados.'],
        ['africa', 'África', 'sc_africa', 'Descubre el talento de las ligas africanas y afina sus informes de esos mercados.'],
        ['asia', 'Asia y otros', 'sc_asia', 'Descubre el talento de Asia y otros mercados lejanos y afina sus informes.']
      ]),
    /* oj_juvenil (abierto en F3.5): la lectura del potencial es su producto
       propio — la dimensión FUTURO que nadie más lee (ver EMPLEADOS-PLAN
       §F3.5). evaluacion_potencial se reutiliza del nacional por misma
       acepción exacta (la declaración traía potencial_eval duplicada). */
    oj_juvenil: rol('C', 'Ojeador juvenil', 68, 'deteccion,evaluacion_potencial,habilidades,proyeccion', [
        ['precoz', 'Detección precoz', 'cantera_desconocidos', 'Descubre jóvenes y perlas de cantera antes que nadie, por orden de techo real.'],
        ['potencial', 'Potencial', 'potencial_preciso', 'Estima con precisión el techo de las perlas del filial.'],
        ['tecnica', 'Proyección técnica', 'potencial_mercado', 'Estima con precisión el techo de los jóvenes del mercado nacional.']
        /* fisico (joyas_fisicas) PODADA en F3.5: el potencial es UN número
           por jugador — no hay dimensión física proyectable separada que
           leer, y subdividir el mercado en subterritorios añade complejidad
           sin cambiar decisiones (patrón readaptacion de F3.2). El attr
           habilidades queda alimentando solo el nivel del empleado. */
      ]),
    analista_mercado: rol('C', 'Analista de mercado', 68, 'investigacion_mercado,evaluacion_economica,oportunidades,contratos', [
        ['oportunidades', 'Oportunidades económicas', 'gangas', 'Detecta gangas del mercado.'],
        ['libres', 'Jugadores libres', 'libres', 'Encuentra jugadores libres de calidad.'],
        ['internacional', 'Mercados internacionales', 'mercados_int', 'Mejor lectura de mercados extranjeros.'],
        ['valor', 'Análisis de valor', 'valor_preciso', 'Estima mejor el valor real de mercado.']
      ]),
    /* dir_cantera RETIRADO del catálogo F3 (2026-12-10): duplicaba exactamente
       al rol activo 'cantera' de F1 (mismo nombre, attrs y specs). Redundante. */
    /* F3.5: descripciones honestas tras la fusión effect-neutral — las tres
       especies producen el MISMO efecto mecánico (la clave unificada
       coord_estructura: los menores de 21 entrenan más rápido) y la
       descripción ya no puede sugerir una especialización mecánica que no
       existe en la especie. La diferencia es la identidad del profesional
       — en qué escuela se forjó su estructura —; la adaptación posicional
       y la profundidad de la estructura llegan por el conocimiento
       investigable del árbol, nunca por la especie de nacimiento
       (precedente de porteros en F3.4). */
    coord_inferiores: rol('D', 'Coordinador de inferiores', 67, 'organizacion,seguimiento_juvenil,planificacion,evaluacion_juvenil', [
        ['tecnica', 'Coordinación técnica', 'coord_tecnica', 'Los menores de 21 entrenan más rápido con su estructura, forjada en la coordinación técnica.'],
        ['equipos', 'Organización de equipos', 'coord_equipos', 'Los menores de 21 entrenan más rápido con su estructura, forjada en la organización de equipos.'],
        ['seguimiento', 'Seguimiento juvenil', 'coord_seguimiento', 'Los menores de 21 entrenan más rápido con su estructura, forjada en el seguimiento de los jóvenes.']
      ]),
    /* F3.5: descripciones honestas tras la fusión effect-neutral — las
       cuatro especies producen el MISMO efecto mecánico (la clave unificada
       juvenil_metodo: las perlas debutan más formadas) y la descripción ya
       no puede prometer una especialización mecánica que no existe en la
       especie. La diferencia es la identidad del profesional — en qué
       escuela se forjó su método —; la formación técnica/física/posicional
       de verdad llega por el conocimiento investigable del árbol, nunca por
       la especie de nacimiento (precedente de porteros en F3.4). */
    entrenador_juvenil: rol('D', 'Entrenador juvenil', 65, 'tecnica,tactica,motivacion,desarrollo', [
        ['tecnica', 'Técnica', 'juv_tecnica', 'Las perlas suben al primer equipo más formadas con su método, forjado en la escuela técnica.'],
        ['tactica', 'Táctica', 'juv_tactica', 'Las perlas suben al primer equipo más formadas con su método, forjado en la lectura del juego.'],
        ['fisica', 'Física', 'juv_fisica', 'Las perlas suben al primer equipo más formadas con su método, forjado en el desarrollo físico.'],
        ['formativa', 'Formativa', 'juv_equilibrada', 'Las perlas suben al primer equipo más formadas con su método, forjado en la formación integral.']
      ]),
fisioterapeuta: rol('E', 'Fisioterapeuta', 67, 'recuperacion,rehabilitacion,tratamiento,prevencion', [
        ['rapida', 'Recuperación rápida', 'fisio_rapida', 'Las recuperaciones se acortan.'],
        ['muscular', 'Lesiones musculares', 'fisio_muscular', 'Las lesiones musculares recuperan más rápido.'],
        ['articular', 'Lesiones articulares', 'fisio_articular', 'Las lesiones articulares recuperan más rápido.'],
        ['avanzada', 'Rehabilitación avanzada', 'fisio_avanzada', 'Las lesiones graves acortan su rehabilitación.']
        /* descripciones afiladas en F3.2 al efecto real cableado (ver EMPLEADOS-PLAN
           §F3.2): la de rapida y la de graves ya eran exactas y no se tocan */
      ]),
    rehabilitador: rol('E', 'Especialista en rehabilitación', 67, 'rehabilitacion,seguimiento,recuperacion_funcional,readaptacion', [
        ['graves', 'Lesiones graves', 'graves_menores', 'Las lesiones graves recuperan antes.'],
        ['articular', 'Recuperación articular', 'articular_plus', 'Las lesiones articulares acortan su recuperación.']
        /* readaptacion (sin_recaidas, «Menos recaídas tras la vuelta») PODADA en F3.2:
           las recaídas no existen como mecánica en el juego — cablearla exige crearla
           (evento negativo nuevo, decisión de diseño propia). Ver EMPLEADOS-PLAN §F3.2. */
      ]),
    contable: rol('F', 'Contable', 67, 'precision,control,gestion_contable,organizacion', [
        ['gastos', 'Control de gastos', 'contable_gastos', 'Menos desviaciones de gasto.'],
        ['auditoria', 'Auditoría', 'contable_auditoria', 'Detecta ineficiencias económicas.'],
        ['presupuestos', 'Presupuestos', 'contable_presupuesto', 'Los presupuestos se ajustan mejor.']
      ]),
    estadio: rol('H', 'Responsable del estadio', 67, 'organizacion,seguridad,operaciones,eventos', [
        ['partidos', 'Organización de partidos', 'matchday', 'Los partidos en casa rinden más ingresos.'],
        ['aforo', 'Gestión de aforo', 'aforo', 'Se aprovecha mejor el aforo.'],
        ['operativa', 'Optimización operativa', 'operativa', 'Operaciones más eficientes.']
      ]),
    mantenimiento: rol('H', 'Jefe de mantenimiento', 67, 'mantenimiento,planificacion,reparaciones,recursos', [
        ['preventivo', 'Mantenimiento preventivo', 'mant_preventivo', 'Menos averías y sorpresas.'],
        ['reparaciones', 'Reparaciones', 'mant_reparaciones', 'Reparaciones más rápidas y baratas.'],
        ['instalaciones', 'Gestión de instalaciones', 'mant_instalaciones', 'Las instalaciones se conservan mejor.']
      ]),
    cesped: rol('H', 'Encargado del césped', 67, 'calidad,mantenimiento,recuperacion,preparacion', [
        ['terreno', 'Calidad del terreno', 'cesped_top', 'El césped está en mejor estado y el equipo lo nota.'],
        ['drenaje', 'Drenaje', 'cesped_drenaje', 'El campo resiste mejor la lluvia.'],
        ['recuperacion', 'Recuperación del césped', 'cesped_recupera', 'El terreno se recupera antes.'],
        ['superficies', 'Preparación de superficies', 'cesped_superficie', 'El campo se prepara a medida del equipo.']
      ]),
    seguridad: rol('H', 'Responsable de seguridad', 67, 'organizacion,prevencion,incidentes,coordinacion', [
        ['prevencion', 'Prevención', 'seg_prevencion', 'Menos incidentes en el estadio.'],
        ['eventos', 'Gestión de eventos', 'seg_eventos', 'Los eventos se gestionan mejor.'],
        ['operativa', 'Coordinación operativa', 'seg_operativa', 'Coordinación de seguridad eficiente.']
      ]),
    director_general: rol('A', 'Director general', 68, 'organizacion,gestion_recursos,liderazgo,planificacion', [
        ['gestor', 'Gestor', 'dg_costes', 'Reduce costes administrativos.'],
        ['organizador', 'Organizador', 'dg_coordinacion', 'Los departamentos se coordinan mejor.'],
        ['estratega', 'Estratega', 'dg_estrategia', 'Los proyectos del club avanzan mejor.']
      ]),
    administracion: rol('A', 'Responsable de administración', 67, 'documental,organizacion,precision,contractual', [
        ['contractual', 'Contractual', 'adm_contratos', 'Menos problemas en la gestión de contratos.'],
        ['administrativo', 'Administrativo', 'adm_tramites', 'Los trámites son más eficientes.'],
        ['organizador', 'Organizador', 'adm_organizacion', 'Las tareas administrativas se agilizan.']
      ]),
    comunicacion: rol('G', 'Director de comunicación', 67, 'comunicacion,relaciones,imagen,crisis', [
        ['publicas', 'Relaciones públicas', 'com_publicas', 'Mejora la imagen del club.'],
        ['institucional', 'Comunicación institucional', 'com_institucional', 'La comunicación institucional es sólida.'],
        ['crisis', 'Gestión de crisis', 'com_crisis', 'Las crisis se gestionan mejor.']
      ]),
    prensa: rol('G', 'Jefe de prensa', 67, 'comunicacion,periodistas,eventos,informativa', [
        ['medios', 'Relaciones con medios', 'pre_medios', 'Mejor relación con la prensa.'],
        ['vestuario', 'Comunicación de vestuario', 'pre_vestuario', 'El vestuario se protege mejor.'],
        ['institucional', 'Comunicación institucional', 'pre_institucional', 'Comunicación institucional cuidada.']
      ]),
    marketing: rol('G', 'Responsable de marketing', 67, 'marketing,publicidad,patrocinadores,comercializacion', [
        ['patrocinios', 'Patrocinios', 'mkt_patrocinio', 'Mejores acuerdos de patrocinio.'],
        ['publicidad', 'Publicidad', 'mkt_publicidad', 'Ingresos publicitarios mejores.'],
        ['merchandising', 'Merchandising', 'mkt_merchan', 'La tienda del club vende más.'],
        ['marca', 'Marca del club', 'mkt_marca', 'La marca del club crece.']
      ]),
    comercial: rol('G', 'Responsable comercial', 67, 'negociacion,ventas,captacion,gestion', [
        ['patrocinadores', 'Patrocinadores', 'com_patrocinadores', 'Captación de patrocinadores.'],
        ['abonos', 'Abonos y entradas', 'com_abonos', 'Más abonados y venta de entradas.'],
        ['acuerdos', 'Acuerdos comerciales', 'com_acuerdos', 'Mejores acuerdos comerciales.'],
        ['merchandising', 'Merchandising', 'com_merchan', 'Más ventas de merchandising.']
      ])
  };


  /* Hornada F3.1 (2026-12-10): los cuatro primeros roles del catálogo F3 que
     pasan a ser CONTRATABLES. `open` marca que el puesto se puede crear en la
     bolsa de empleo de la pantalla de empleados (ver EMPLEADOS-PLAN §F3); el
     resto del catálogo fase:3 sigue definido pero inerte hasta su hornada.
     Cursos: ninguno del catálogo F2 trabajaba sus características salvo
     direccion_grupos (motivacion, del entrenador juvenil) — tres cursos nuevos
     abajo siguiendo la gramática de tiers; coord_inferiores queda documentado
     en el plan con solo la formación de élite esta hornada. */
  ROLES.porteros.open = 1;
  ROLES.porteros.courses = ['escuela_porteros'];
  ROLES.analista.open = 1;
  ROLES.analista.courses = ['analisis_video'];
  ROLES.coord_inferiores.open = 1;
  ROLES.entrenador_juvenil.open = 1;
  ROLES.entrenador_juvenil.courses = ['direccion_grupos', 'formacion_base'];

  /* Hornada F3.2 (2026-12-10): cuerpo médico — fisioterapeuta y especialista
     en rehabilitación pasan a ser CONTRATABLES (bolsa de empleo, misma
     gramática que F3.1). Cursos: el fisio hereda recuperacion_deportiva del
     catálogo (trabaja recuperacion, que posee) y suma el nuevo de técnicas
     de rehabilitación; el rehabilitador estrena el suyo de readaptación,
     que trabaja los dos attrs que ningún fx consume directamente. */
  ROLES.fisioterapeuta.open = 1;
  ROLES.fisioterapeuta.courses = ['recuperacion_deportiva', 'tecnicas_rehabilitacion'];
  ROLES.rehabilitador.open = 1;
  ROLES.rehabilitador.courses = ['readaptacion_deportiva'];

  /* Hornada F3.3 (2026-12-10): scouting nacional — el ojeador nacional pasa
     a ser CONTRATABLE. Cursos: hereda deteccion_talento del catálogo (trabaja
     deteccion, que posee) y estrena dos avanzados que cubren el resto de su
     gramática: conocimiento/detección territorial y evaluación de proyección. */
  ROLES.oj_nacional.open = 1;
  ROLES.oj_nacional.courses = ['deteccion_talento', 'scouting_nacional', 'evaluacion_promesas'];

  /* Hornada F3.4 (2026-12-10): scouting internacional — el ojeador
     internacional pasa a ser CONTRATABLE con el mercado extranjero real
     de la federación de packs. Cursos: hereda evaluacion_futbolistas del
     catálogo (trabaja evaluacion, que posee) y estrena dos que cubren su
     gramática: conocimiento/investigación de mercados exteriores y la
     red de oportunidades globales. */
  ROLES.oj_internacional.open = 1;
  ROLES.oj_internacional.courses = ['evaluacion_futbolistas', 'scouting_internacional', 'redes_internacionales'];

  /* Hornada F3.5 (2026-12-10): scouting juvenil — el ojeador juvenil pasa a
     ser CONTRATABLE con la lectura fina del potencial (filial y mercado
     nacional joven). Cursos: la formación del catálogo ya le cubre dos
     características (deteccion_talento y evaluacion_promesas trabajan
     deteccion y evaluacion_potencial — el mercado de formación le sirve
     parcialmente, como al nacional) y estrena el avanzado que cubre los
     dos attrs que ningún curso trabajaba: proyeccion y habilidades. */
  ROLES.oj_juvenil.open = 1;
  ROLES.oj_juvenil.courses = ['deteccion_talento', 'evaluacion_promesas', 'scouting_juvenil'];

  /* Hornada F5.1 (2026-12-21): el entrenador de pase pasa a ser CONTRATABLE
     como primer técnico de demarcación. Nace vacante en las partidas viejas
     — el puesto no existía y nadie lo ocupaba: alta honesta sin migración.
     Cursos: ninguno — el sistema de cursos murió en F1.2 y un rol que nace
     en era árbol no tiene activos legados que compensar. */
  ROLES.entrenador_pase.open = 1;

  /* Hornada F5.2 (2026-12-21): el entrenador de entradas pasa a ser
     CONTRATABLE como segundo técnico de demarcación, replicando el patrón
     del de pase. Nace vacante en las partidas viejas — el puesto no
     existía y nadie lo ocupaba: alta honesta sin migración. Cursos:
     ninguno — el sistema de cursos murió en F1.2 y un rol que nace en era
     árbol no tiene activos legados que compensar. */
  ROLES.entrenador_entradas.open = 1;

  /* Hornada F5.3 (2026-12-22): el entrenador de remate pasa a ser
     CONTRATABLE como tercer técnico de demarcación, replicando el patrón
     del de pase y el de entradas. Nace vacante en las partidas viejas —
     el puesto no existía y nadie lo ocupaba: alta honesta sin migración.
     Cursos: ninguno — el sistema de cursos murió en F1.2 y un rol que
     nace en era árbol no tiene activos legados que compensar. */
  ROLES.entrenador_remate.open = 1;

  /* Hornada F5.4 (2026-12-18): el entrenador de regate pasa a ser
     CONTRATABLE como cuarto técnico de demarcación, replicando el patrón
     del de pase, el de entradas y el de remate. Nace vacante en las
     partidas viejas — el puesto no existía y nadie lo ocupaba: alta
     honesta sin migración. Cursos: ninguno — el sistema de cursos murió
     en F1.2 y un rol que nace en era árbol no tiene activos legados que
     compensar. */
  ROLES.entrenador_regate.open = 1;

  /* Hornada F5.5 (2026-12-18): el entrenador de tiro pasa a ser
     CONTRATABLE como quinto y último técnico de demarcación, replicando
     el patrón de los de pase, entradas, remate y regate. Nace vacante
     en las partidas viejas — el puesto no existía y nadie lo ocupaba:
     alta honesta sin migración. Cursos: ninguno — el sistema de cursos
     murió en F1.2 y un rol que nace en era árbol no tiene activos
     legados que compensar. */
  ROLES.entrenador_tiro.open = 1;

  /* Hornada F5.6 (2026-12-18): el psicólogo deportivo pasa a ser
     CONTRATABLE como primera plaza de la moral y el vestuario, replicando
     el patrón de los cinco técnicos de demarcación. Nace vacante en las
     partidas viejas — el puesto no existía y nadie lo ocupaba: alta
     honesta sin migración. Cursos: ninguno — el sistema de cursos murió
     en F1.2 y un rol que nace en era árbol no tiene activos legados que
     compensar. */
  ROLES.psicologo.open = 1;

  /* Hornada F5.7 (2026-12-18): el asistente del mánager pasa a ser
     CONTRATABLE como la última plaza del plan de empleados — la primera de
     CONSEJO, sin efecto numérico sobre el motor. Nace vacante en las
     partidas viejas — el puesto no existía y nadie lo ocupaba: alta honesta
     sin migración. Cursos: ninguno — el sistema de cursos murió en F1.2 y
     un rol que nace en era árbol no tiene activos legados que compensar. */
  ROLES.asistente.open = 1;

  /* Hornada F2-5 (factory, spec f2-prensa): el director de comunicación
     pasa a ser CONTRATABLE — la primera plaza del departamento G. Su
     gabinete amortigua la presión mediática (com_crisis), filtra el
     coste institucional de la crisis y de las bravatas fallidas
     (com_institucional), retiene a la grada en las malas (com_publicas)
     y gestiona la rueda de prensa delegada con el juicio de su banda.
     Nace vacante en las partidas viejas — el puesto no existía: alta
     honesta sin migración. */
  ROLES.comunicacion.open = 1;

  /* Helper de tuplas compactas (declaración de función: hoisting dentro del IIFE) */
  function rol(dept, name, retire, attrsCsv, specTuples) {
    return {
      dept, name, retire, fase: 3,
      attrs: attrsCsv.split(','),
      specs: Object.fromEntries(specTuples.map(s => [s[0], { name: s[1], fx: s[2], desc: s[3] }])),
      courses: []
    };
  }

  /* Los cursos: definición externa, precios base escalables por categoría del
     club (el motor los multiplica por el coeficiente económico). Coste en M pts. */
  /* El impulso de aprendizaje por tier: multiplica el crecimiento natural de
     las características trabajadas mientras dura el curso (nunca inyección
     plana — el dinero no compra experiencia, compra tiempo de aprendizaje
     guiado). Lo consulta staff.js. */
  const COURSE_TIERS = {
    basica: { boost: 1.8 }, especializada: { boost: 2.2 }, avanzada: { boost: 2.6 }, elite: { boost: 3 }
  };
  /* Reglas del catálogo: básica = 1 característica, corto y barato;
     especializada = 1-2, intermedio; avanzada = 2, largo y caro;
     elite = todas las del empleado ('*'), con requisito de nivel. */
  const COURSES = {
    /* — secretario técnico — */
    investigacion_basica: { name: 'Investigación básica', attrs: ['investigacion'], weeks: 2, cost: 5, tier: 'basica' },
    investigacion_avanzada: { name: 'Investigación avanzada', attrs: ['investigacion', 'descubrimiento'], weeks: 8, cost: 25, tier: 'avanzada' },
    negociacion_profesional: { name: 'Negociación profesional', attrs: ['negociacion'], weeks: 4, cost: 15, tier: 'especializada' },
    analisis_avanzado: { name: 'Análisis avanzado', attrs: ['analisis'], weeks: 8, cost: 30, tier: 'avanzada' },
    inteligencia_mercado: { name: 'Inteligencia de mercado', attrs: ['descubrimiento', 'analisis'], weeks: 6, cost: 20, tier: 'especializada' },
    /* — segundo entrenador — */
    metodologia_entrenamiento: { name: 'Metodología del entrenamiento', attrs: ['entrenamiento'], weeks: 3, cost: 8, tier: 'basica' },
    observacion_rivales: { name: 'Observación de rivales', attrs: ['observacion'], weeks: 4, cost: 14, tier: 'especializada' },
    direccion_grupos: { name: 'Dirección de grupos', attrs: ['motivacion'], weeks: 4, cost: 14, tier: 'especializada' },
    analisis_tactico: { name: 'Análisis táctico', attrs: ['asistencia_tactica', 'observacion'], weeks: 8, cost: 28, tier: 'avanzada' },
    /* — médico — */
    diagnostico_lesiones: { name: 'Diagnóstico de lesiones', attrs: ['diagnostico'], weeks: 3, cost: 8, tier: 'basica' },
    prevencion_deportiva: { name: 'Prevención deportiva', attrs: ['prevencion'], weeks: 4, cost: 14, tier: 'especializada' },
    medicina_muscular: { name: 'Medicina muscular', attrs: ['seguimiento'], weeks: 4, cost: 14, tier: 'especializada' },
    medicina_deportiva: { name: 'Medicina deportiva', attrs: ['evaluacion', 'prevencion'], weeks: 8, cost: 28, tier: 'avanzada' },
    /* — director financiero — */
    control_presupuestario: { name: 'Control presupuestario', attrs: ['control_gastos'], weeks: 3, cost: 8, tier: 'basica' },
    gestion_inversiones: { name: 'Gestión de inversiones', attrs: ['inversiones'], weeks: 4, cost: 14, tier: 'especializada' },
    economia_deportiva: { name: 'Economía deportiva', attrs: ['financiacion'], weeks: 4, cost: 14, tier: 'especializada' },
    direccion_financiera: { name: 'Dirección financiera', attrs: ['planificacion', 'control_gastos'], weeks: 8, cost: 28, tier: 'avanzada' },
    /* — jefe de ojeadores — */
    organizacion_ojeadores: { name: 'Organización de ojeadores', attrs: ['organizacion'], weeks: 3, cost: 8, tier: 'basica' },
    deteccion_talento: { name: 'Detección de talento', attrs: ['deteccion'], weeks: 4, cost: 14, tier: 'especializada' },
    evaluacion_futbolistas: { name: 'Evaluación de futbolistas', attrs: ['evaluacion'], weeks: 4, cost: 14, tier: 'especializada' },
    direccion_scouting: { name: 'Dirección de scouting', attrs: ['organizacion', 'planificacion'], weeks: 8, cost: 28, tier: 'avanzada' },
    /* — preparador físico — */
    entrenamiento_resistencia: { name: 'Entrenamiento de la resistencia', attrs: ['resistencia'], weeks: 3, cost: 8, tier: 'basica' },
    desarrollo_fuerza: { name: 'Desarrollo de la fuerza', attrs: ['fuerza'], weeks: 4, cost: 12, tier: 'especializada' },
    velocidad_explosividad: { name: 'Velocidad y explosividad', attrs: ['velocidad'], weeks: 4, cost: 12, tier: 'especializada' },
    recuperacion_deportiva: { name: 'Recuperación deportiva', attrs: ['recuperacion'], weeks: 4, cost: 12, tier: 'especializada' },
    preparacion_fisica: { name: 'Preparación física', attrs: ['resistencia', 'fuerza'], weeks: 8, cost: 26, tier: 'avanzada' },
    planificacion_cargas: { name: 'Planificación de cargas', attrs: ['recuperacion', 'velocidad'], weeks: 8, cost: 26, tier: 'avanzada' },
    /* — director deportivo — */
    direccion_deportiva: { name: 'Dirección deportiva', attrs: ['planificacion', 'gestion'], weeks: 12, cost: 35, tier: 'avanzada' },
    analisis_mercado: { name: 'Análisis de mercado', attrs: ['evaluacion'], weeks: 3, cost: 8, tier: 'basica' },
    negociacion_contratos: { name: 'Negociación de contratos', attrs: ['negociacion'], weeks: 4, cost: 15, tier: 'especializada' },
    planificacion_plantillas: { name: 'Planificación de plantillas', attrs: ['planificacion'], weeks: 4, cost: 14, tier: 'especializada' },
    /* — director de cantera — */
    desarrollo_tecnico: { name: 'Desarrollo técnico', attrs: ['formacion'], weeks: 3, cost: 8, tier: 'basica' },
    formacion_juvenil: { name: 'Formación juvenil', attrs: ['formacion', 'deteccion'], weeks: 5, cost: 16, tier: 'especializada' },
    direccion_cantera: { name: 'Dirección de cantera', attrs: ['organizacion_cantera', 'planificacion_juvenil'], weeks: 8, cost: 26, tier: 'avanzada' },
    /* — responsable de instalaciones — */
    gestion_instalaciones: { name: 'Gestión de instalaciones', attrs: ['organizacion'], weeks: 3, cost: 8, tier: 'basica' },
    mantenimiento_deportivo: { name: 'Mantenimiento deportivo', attrs: ['mantenimiento'], weeks: 4, cost: 13, tier: 'especializada' },
    administracion_infraestructuras: { name: 'Administración de infraestructuras', attrs: ['planificacion', 'recursos'], weeks: 8, cost: 25, tier: 'avanzada' },
    /* — hornada F3.1: entrenador de porteros, analista táctico y entrenador juvenil — */
    escuela_porteros: { name: 'Escuela de porteros', attrs: ['reflejos', 'colocacion'], weeks: 8, cost: 26, tier: 'avanzada' },
    analisis_video: { name: 'Análisis de vídeo', attrs: ['debilidades', 'analisis_partidos'], weeks: 8, cost: 26, tier: 'avanzada' },
    formacion_base: { name: 'Formación base', attrs: ['tecnica', 'desarrollo'], weeks: 8, cost: 26, tier: 'avanzada' },
    /* — hornada F3.2: cuerpo médico — */
    tecnicas_rehabilitacion: { name: 'Técnicas de rehabilitación', attrs: ['rehabilitacion', 'tratamiento'], weeks: 8, cost: 26, tier: 'avanzada' },
    readaptacion_deportiva: { name: 'Readaptación deportiva', attrs: ['readaptacion', 'recuperacion_funcional'], weeks: 8, cost: 26, tier: 'avanzada' },
    /* — hornada F3.3: scouting nacional — */
    scouting_nacional: { name: 'Scouting nacional', attrs: ['conocimiento', 'deteccion'], weeks: 8, cost: 26, tier: 'avanzada' },
    evaluacion_promesas: { name: 'Evaluación de promesas', attrs: ['evaluacion_tecnica', 'evaluacion_potencial'], weeks: 8, cost: 26, tier: 'avanzada' },
    /* — hornada F3.4: scouting internacional — */
    scouting_internacional: { name: 'Scouting internacional', attrs: ['conocimiento_int', 'investigacion'], weeks: 8, cost: 26, tier: 'avanzada' },
    redes_internacionales: { name: 'Redes internacionales', attrs: ['oportunidades'], weeks: 4, cost: 15, tier: 'especializada' },
    scouting_juvenil: { name: 'Scouting juvenil', attrs: ['proyeccion', 'habilidades'], weeks: 8, cost: 26, tier: 'avanzada' },
    /* — élite: abierto a todas las profesiones, exige nivel consolidado — */
    formacion_elite: { name: 'Formación de élite', attrs: ['*'], weeks: 24, cost: 75, tier: 'elite', minLevel: 7 }
  };

  /* Los 9 roles que el juego usa como estructura base del club (los de
     data.js). Es dato de catálogo desde F1 del árbol de aprendizajes: lo
     consultan la generación de compat de stafftree.js y el motor staff.js. */
  /* Umbrales de calidad del feed de avisos del desk (factory F-04, spec
     paneles-desk «Calidad del empleado → qué avisa»): el «~nivel ≥75» de la
     spec en la escala 0-100 equivale a nivel 8 de la escala 1-10 actual.
     top = antelación + cifra exacta + urgente siempre al frente;
     mid = aviso a tiempo, sin antelación, cifra con horquilla;
     low = aviso tardío (umbral más profundo) o genérico (sin cifra). */
  const FEED = { top: 8, low: 4 };

  /* Venta de jugadores (factory F-05, spec mercado-ventas): constantes
     del mercado saliente. pct = probabilidad base de oferta por semana y
     transferible (%); pctNoList = la misma para no listados (encarecida);
     banda del monto ofertado sobre el valor; ofertas «ridículas» que un
     director top filtra antes de que lleguen; caducidad en semanas;
     error del precio sugerido por banda del secretario (vac incluido);
     enfado del jugador cotilleado sin estar a la venta. */
  const SALES = {
    pct: 8, pctNoList: 2, minMedNoList: 72,
    offerLo: 0.85, offerHi: 1.15, noListLo: 1.15, noListHi: 1.4,
    lowballPct: 15, lowballLo: 0.65, lowballHi: 0.85, filterBelow: 0.85,
    expires: [2, 3], maxOpen: 4,
    sugErr: { top: 0.05, mid: 0.10, low: 0.20, vac: 0.30 },
    volume: { vac: 0.4, low: 0.7, mid: 1.0, top: 1.35 },
    anger: 5, angerTop: 2,
    winterWeeks: 3,
    /* Contraoferta (factory F-06): una contra a «precio justo»
       (≤ valor·acc del comprador, 0.95-1.10 por oferta) se acepta;
       por encima el club mejora UNA vez cubriendo el 55-85% del hueco
       hasta su techo (cap ≤ 1.20 — «mejora una vez hasta valor·1.2
       máximo» de la spec); si la contra supera el techo se retira.
       counterBoost = lo que el secretario aprieta la respuesta
       aceptada/mejorada (+0% vacante → +8% top — tabla de la spec). */
    counterAccLo: 0.95, counterAccHi: 1.10,
    counterCapLo: 1.05, counterCapHi: 1.20,
    counterCover: [0.55, 0.85],
    counterBoost: { vac: 0, low: 0.02, mid: 0.05, top: 0.08 },
    /* Cláusula de rescisión (factory F-06): cláusula = wage·clauseK·
       años de contrato restantes con suelo valor·clauseFloor (la fórmula
       de la spec; el suelo evita cláusulas de juvenil baratas bajo el
       mercado). El clausulazo es rareza: clausePct% semanal por jugador
       elegible (med ≥ clauseMinMed) y solo pagan grandes
       (strength ≥ clauseMinStr). No hay veto y no respeta ventanas. */
    clauseK: 80, clauseFloor: 1.15,
    clausePct: 1, clauseMinMed: 78, clauseMinStr: 80,
  };

  /* Negociación de fichajes (factory F-07, spec negociacion): tramo 1
     con el club (rondas limitadas, techo oculto) y tramo 2 con el
     jugador (ficha y años). ask = tasación·(askLo..askHi); el suelo del
     vendedor = tasación·(floorLo..floorHi) y cede ~(ask−floor)/3 por
     ronda. Club rico (repOrigen ≥ richStr): suelo más alto; club con
     necesidad de caja (≤ needStr): acepta en cuanto la oferta cubre su
     suelo. Rondas por tramo (+1 con secretario top), plazo de la
     operación y veto tras ruptura. El % de futura venta abarata la
     demanda (sellOnRelief por punto, más si el club necesita caja) y lo
     desbloquea el director deportivo. Plazos = semestres de liga con
     interés implícito por banda del financiero. El agente rechaza
     fichas por debajo de wageFloor del mercado y contraoferta hasta
     wageCounterHi. */
  const NEGOT = {
    rounds: 3, roundsTopBonus: 1,
    expiresWeeks: 4, closedWeeks: 6,
    askLo: 1.10, askHi: 1.35,
    floorLo: 0.90, floorHi: 1.05,
    richStr: 78, richFloorBonus: 0.06,
    needStr: 62,
    stepJit: [0.85, 1.15],
    openDiscount: { vac: 0, low: 0.02, mid: 0.05, top: 0.10 },
    ceilHint: { low: [0.90, 1.15], mid: [0.95, 1.10], top: [1.00, 1.05] },
    termMax: 3,
    termRate: { vac: 0.10, low: 0.08, mid: 0.06, top: 0.03 },
    sellOnMax: 20, sellOnStep: 5, sellOnRelief: 0.008, sellOnNeedBonus: 0.004,
    wageFloor: 0.85, wageCounterHi: 1.15,
    clauseLo: 1.4, clauseHi: 1.7,
    /* F-28 (respuesta 7 «todos dentro», spec negociacion §7-§14):
       agentes — la comisión de fichaje es un % del precio pactado por
       el carácter del representante (feeLo..feeHi por grip), el agente
       duro (grip ≥ agentHard) encarece la referencia salarial un
       grip·agentWageBump y el director deportivo negocia la comisión a
       la baja por banda (agentCut; sin él se paga entera); la llamada
       del agente (agentCallPct semanal en ventana) revela una entrada
       oculta con la apertura rebajada agentCallDisc y el sí del
       jugador garantizado. Recompra — la variable del tramo 1 abarata
       la demanda (buyBackRelief, más buyBackYoungBonus en jugadores de
       ≤ buyBackYoungAge) y deja al vendedor el derecho de recuperarlo
       a agreed·buyBackK durante buyBackYears (ejecución CPU
       buyBackCpuPct semanal en ventana = clausulazo dirigido); en la
       venta, la recompra a favor queda a amount·buyBackSaleK. */
    agentFeeLo: 0.04, agentFeeHi: 0.10,
    agentHard: 0.66, agentWageBump: 0.18,
    agentCut: { vac: 0, low: 0.10, mid: 0.20, top: 0.35 },
    agentCallPct: 6, agentCallDisc: 0.05,
    buyBackK: 1.4, buyBackSaleK: 1.4,
    buyBackRelief: 0.05, buyBackYoungBonus: 0.04, buyBackYoungAge: 24,
    buyBackYears: 2, buyBackCpuPct: 4,
  };

  /* Banca del club (factory F-09, spec finanzas): créditos e
     inversiones en Caja. Tramos de crédito abiertos por reputación del
     club (los bancos solo firman grande a los clubes grandes), interés
     total sobre el principal repartido en cuotas semanales iguales,
     tope de créditos vivos y penalización por amortización anticipada
     sobre el capital pendiente. La inversión es a plazo fijo — una por
     horizonte — y rescatarla antes pierde el rendimiento entero. El
     financiero negocia las condiciones con sus conocimientos vivos
     (tabla «rol, nivel, efecto» de la spec): credito_mejor rebaja el
     interés hasta loanRateFx puntos e inversiones_rentables sube el
     rendimiento hasta invYieldFx; la vacante deja el interés máximo y
     cierra la inversión. */
  const FIN = {
    loanMax: 2, loanWeeks: 20, loanRate: 0.20, loanRateFx: 0.03,
    earlyPenalty: 0.05,
    tranches: [
      { amount: 10, rep: 0 },
      { amount: 25, rep: 62 },
      { amount: 50, rep: 78 }
    ],
    invWeeks: [10, 20], invYield: [0.03, 0.07], invYieldFx: 0.02,
  };

  /* La junta (factory F-11, spec directiva reglas 1/2/5): objetivo por
     ranking de fuerza corregido por la dificultad (objDemand ≈ puestos
     de exigencia extra por nivel sobre 5); confianza de apertura y la
     memoria del verano (ascenso/descenso); deltas de resultado contra
     la expectativa (win/draw/loss, exp = fuerza propia − rival /8),
     multiplicador de derbi, presión de la tabla (slack antes de que la
     posición duela), rachas, rojos del financiero, vestuario (moral
     media del once) y los umbrales de comunicado/rumor. El psicólogo
     amortigua las caídas hasta psicoCushion (fx psico_resiliencia) y la
     dificultad las endurece diffDownStep por nivel. */
  const BOARD = {
    conf0: 62, confPrevGood: 6, confPrevBad: -8,
    objDemand: 0.6,
    winBase: 3, winExp: 2, drawExp: 2.5, lossBase: 3, lossExp: 2,
    derbyMul: 1.6, cupWin: 8, cupPass: 2, cupOut: 6, cupOutSoft: 2,
    posOk: 0.5, posMiss: 1.5, posSlack: 3, offTrackWarn: 3,
    streakN: 3, streakDown: 2, streakUp: 1,
    redWeek: 1.5, redDeep: 3, redDeepAt: 3,
    moralLow: 75, moralHit: 1, moralHigh: 92, moralBonus: 0.5,
    psicoCushion: 0.5, diffDownStep: 0.06,
    warnBelow: 40, lowBelow: 25, goodAbove: 80,
    rumorBelow: 35, rumorEvery: 4, notices: 8,
    /* El cese (factory F-12, spec directiva regla 3): las tres causas de
       PCF5 con su escalonado — comunicado «preocupada» en la zona de
       aviso (warn*), ultimátum con plazo en semanas al consumarse la
       causa y destitución si el plazo muere sin revertirla. La regla
       dura de la plantilla tiene plazo más corto (no se puede convocar
       sin jugadores). La dificultad acorta los plazos diffUltimStep por
       nivel sobre 5. La zona amplia (warnWide sobre la de aviso) es el
       margen de ~2 jornadas que el asistente top lee antes del palco. */
    fireConf: 20, fireRed: 4, fireSquad: 16,
    warnMargin: 10, warnWide: 8,
    ultimWeeks: 4, ultimSquad: 2, diffUltimStep: 0.4,
    /* Las ofertas de fin de temporada al mánager (factory F-13, spec
       directiva regla 4): la junta ofrece renovar solo si la confianza
       final llega a renewConf. Los clubes llaman según la reputación del
       mánager contra su fuerza — el chico abre la puerta al que está por
       encima de su estación (offerBase + mismo club + offerSameBonus por
       punto de rep, desvaneciéndose offerOverFade por punto por encima
       de 12), el grande solo llama al reputado (offerOverPen por punto
       de rep por debajo) y el extranjero pesa offerForeignMul. offerMax
       y offerMaxForeign techan el tablón de cada lado. */
    renewConf: 30,
    offerBase: 0.55, offerSameBonus: 0.01, offerOverFade: 0.03,
    offerOverPen: 0.09, offerFloor: 0.02, offerCap: 0.75,
    offerForeignMul: 0.6, offerMax: 4, offerMaxForeign: 3,
  };

  /* El recinto (factory F-14, spec estadio): las obras son plazos, no
     clic instantáneo — duraciones por clase de obra en semanas; la obra
     de grada merma el aforo mientras se ejecuta (merma, mitigada hasta
     mermaFx por el oficio del instalaciones, que también recorta la
     duración hasta durFx y el coste hasta costFx — la tabla «rol,
     nivel, efecto» de la spec cuelga entera de obras_eficientes). La
     ampliación de aforo se vende por tramos con precio por localidad
     corregido por la reputación (los recintos de los grandes salen más
     caros) y techada por la estructura: capMul sobre el mayor de
     (aforo real del pack, aforo base) — el recinto aguanta una
     ampliación, no un estadio nuevo. Las obras compiten: worksMax
     simultáneas, worksMaxTop con instalaciones de nivel alto.
     El césped vive: pitch0 de partida, desgaste por partido en casa
     (pitchHomeWear) más el extra de lluvia (pitchRainWear, con la
     probabilidad por tramo de temporada rainPct) — el encargado lo
     frena (estadio_mejor sobre el desgaste, cesped_drenaje sobre la
     lluvia) y lo recupera entre partidos (pitchRecover +
     cesped_recupera·pitchRecoverFx). Césped castigado = más lesiones
     (pitchInj) y peor juego en casa (pitchStrPen, mitigable hasta
     pitchSurfFx por la superficie a medida del encargado). Renovación
     periódica a pitchCost (rebajada por mantenimiento_barato hasta
     pitchCostFx). El financiero habilita el pago a plazos sin
     penalización (termWeeks cuotas, mínimo termMin) y alerta cuando la
     obra compromete el saldo. */
  const STADIUM = {
    weeks: { aforo: [8, 16], parking: [4, 8], cesped: [2, 4], servicios: [3, 6], estructura: [8, 16] },
    merma: 0.10,
    seatCost: 0.15, seatRepStep: 0.01, seatRepMin: 0.8, seatRepMax: 1.4,
    capMul: 1.2,
    worksMax: 1, worksMaxTop: 2,
    costFx: 0.15, durFx: 0.25, mermaFx: 0.5,
    pitch0: 90, pitchHomeWear: 3, pitchRainWear: 2,
    pitchRecover: 1.0, pitchRecoverFx: 1.5, pitchWeekWear: 0.4,
    rainPct: { cold: 0.5, warm: 0.15 },
    pitchWarn: 55, pitchBad: 40,
    pitchInj: 0.06, pitchStrPen: 1.5, pitchSurfFx: 0.5,
    pitchCost: 55, pitchCostFx: 0.25, appealFx: 0.5,
    termWeeks: 8, termMin: 40,
    /* Catálogo PCF5 (factory F-38, spec estadio reglas 4-8): la grada
       crece por zonas y fases (zones = localidades por fase y orden de
       la oferta; zoneMax fases por zona). Las instalaciones rinden:
       shopBase/museumBase son el ingreso semanal por unidad de factor
       comercial (reputación × demanda de división); palcoGate/restGate
       el ingreso por fase en cada partido en casa; parkGateBoost la
       demanda extra que da cada nivel de parking. La lluvia espanta al
       público descubierto (rainGateLoss sobre la demanda) — la
       cubierta lo neutraliza y es obra estructural (merma incluida). */
    zones: [['norte', 1500], ['sur', 1500], ['preferencia', 1200], ['tribuna', 1000]],
    zoneMax: 3,
    shopBase: 4, museumBase: 4,
    palcoGate: 8, restGate: 4, parkGateBoost: 0.02,
    rainGateLoss: 0.08,
  };

  /* Los premios (factory F-15, spec premios-ceremonias): el cómputo es
     de liga, no de empleados — la única superficie de staff es la
     anticipación del asistente (medio→alto avisa del líder del tramo en
     su panel; el bajo y el vacante no ven nada). monthLen jornadas por
     tramo. Jugador del mes: goles·gW + victorias del equipo·wW + media
     de notas de prensa·pressW (solo la plantilla del usuario publica
     notas — para los rivales el componente es 0, honesto). Mánager del
     mes/año: puntos por partido + sobrepasar la expectativa de la
     fuerza de plantilla (expTop para el favorito a expBot para el
     colista)·mgrOverW. Del año: goles·yearGW + posición final·yearPosW
     + lectura individual — nota media del usuario·pressAvgW contra
     media del rival·medW. */
  const AWARDS = {
    monthLen: 4,
    gW: 3, wW: 1, pressW: 0.5,
    mgrOverW: 1,
    expTop: 2.4, expBot: 0.7,
    yearGW: 2, yearPosW: 0.5, pressAvgW: 0.9, medW: 0.1
  };

  /* Convocatorias internacionales (factory F-17, spec internacionales):
     las fechas FIFA caen sobre jornadas de liga — windows son el
     [mes, día] orientativo de cada parón y el motor le asigna la jornada
     más próxima. La llamada la decide la evidencia real de internacionalidad
     (nt: cap senior reciente o etapa viva); sin evidencia el filtro es
     reputación: media >= medMin y selección potente (la lista vive en
     league.js junto al canon de nacionalidad). El médico rebaja el virus
     FIFA (virusPct escalada por banda y semanas techadas por virusTopCap);
     el preparador acelera la forma tras el regreso (recoverBonus por
     banda durante recoverWeeks); el asistente avisa la semana previa con
     la lista. El orgullo del club: moralUp por convocado y appealEach de
     canal comercial por internacional de la temporada (tope appealCap). */
  const INTL = {
    windows: [[9, 2], [10, 7], [11, 11], [3, 24]],
    medMin: 79, capsRecent: 2,
    formHit: [6, 10], moralUp: 3,
    virusPct: 0.12, virusMedFx: { top: 0.5, mid: 0.75, low: 1, vac: 1 }, virusTopCap: 2,
    recoverWeeks: 2, recoverBonus: { top: 3, mid: 2, low: 1, vac: 0 },
    appealEach: 0.5, appealCap: 3,
  };

  /* Pretemporada (factory F-18, spec pretemporada): tras la transición
     el club se rueda antes de la J1 — amistosos de preparación más la
     presentación en casa con precio propio. count: horquilla de
     amistosos configurables (el último activo siempre es la
     presentación). Los efectos por rol siguen la tabla de la spec:
       · Preparador bajo→alto — cada amistoso rinde más forma física
         (formMul ×1.0→×1.3 sobre formXi/formBench) y recorta más el
         riesgo de lesión (injMul).
       · Segundo — el informe post-amistoso trae la lectura táctica:
         el medio y el alto la publican en el feed (findings precoces).
       · Financiero — precisión de la estimación de asistencia de la
         presentación (top cifra exacta, mid horquilla, bajo/vacante
         sin estimación; patrón de bandas de F-04).
     chem: el rodaje — bono a la cohesión derivada del dibujo por
     amistoso (chemEach, techo chemCap) que la liga erosiona jornada a
     jornada (chemDecay). Saltar la fase deja forma y cohesión neutras:
     los amistosos jugados conservan lo ganado, el resto no se inventa. */
  const PRESEASON = {
    count: [3, 5],
    formXi: 3, formBench: 1.5,
    formMul: { top: 1.3, mid: 1.15, low: 1, vac: 0.9 },
    chemEach: 4, chemCap: 12, chemDecay: 3,
    moralV: 2, moralE: 0, moralD: -3,
    injMul: { top: 0.35, mid: 0.55, low: 0.8, vac: 0.9 },
    presFactor: 1.15, presMoralFill: 0.7, presMoralUp: 3,
  };

  /* Incertidumbre del mercado (factory F2-1a, spec
     f2-ojeadores-incertidumbre «media como rango»): la media de un
     jugador no contrastado se ve como RANGO y la investigación
     acumulada lo cierra hasta el informe completo.
       w0/wMin — semianchura inicial del rango por cobertura de la red
         (±8 con la cobertura más pobre → ±3 con la red de élite);
       rateLo/rateHi — puntos de investigación por semana según la
         calidad del ojeador (×0.6 → ×1.4 de la tabla de la spec);
       proxIntl — el mercado exterior se investiga más lento;
       focusMul — el informe encargado corre más que el rastreo de
         oficio (el ojeador viaja a verle a él);
       focusBase/focusJefe — encargos simultáneos: base y extra por la
         organización del jefe de ojeadores;
       stageOjeado — puntos a partir de los que «divisado» es «ojeado»;
       rivalBase/rivalMatch — lectura pasiva semanal de cada club de la
         liga y el bono de haberle medido sobre el campo. */
  const SCOUT = {
    w0: 8, wMin: 3,
    rateLo: 0.6, rateHi: 1.4,
    proxIntl: 0.7, focusMul: 2.5,
    focusBase: 2, focusJefe: 2,
    stageOjeado: 2,
    rivalBase: 0.3, rivalMatch: 1.5,
    redBase: 0.2,
    /* Expediciones (F2-1b, regla 3): viajes simultáneos que coordina el
       jefe (base + su organización), duración base y suelo, descuento
       de tiempo por organización y por el especialista en su terreno,
       aceleración del rastreo en la zona viva y nº de informes por
       viaje. */
    expBase: 1, expJefe: 2,
    expWeeks: 4, expMin: 2,
    expJefeDisc: 0.35, expScoutDisc: 0.3,
    expMul: 2, expReports: 3,
  };

  /* Bandeja de decisiones (factory F2-2, spec f2-bandeja): los paneles
     del desk traen dilemas con decisión — cada jornada 0-2 (spawnPct%,
     maxOpen vivos, maxNew por turno) que caducan en expires jornadas
     (decidir tarde también es decidir: el default se narra).
       acc — puntería del empleado origen por banda (la verdad se siembra
         y su diagnóstico la lee; top ~80%, novato ~55%, medible por
         Monte Carlo);
       orderErr — error del asistente al ordenar la bandeja por impacto
         (top ordena casi real, bajo baraja; vacante → orden de llegada);
       medico — relapsePct siembra la verdad de la recaída, riskWeeks la
         ventana del juicio, relapseLo/Hi la recaída agravada y
         heroMoral/relapseMoral los efectos del desenlace;
       perla — edad tope y ratio mínimo oferta/valor que la trae a mesa;
       nominas — runway de caja que dispara la alarma (runwayOn en
         semanas de nómina, runwayHard marca la verdad «hay que apretar»)
         y el plan de austeridad (austCut% durante austWeeks, moral del
         vestuario, confianza que cuesta aguantar y moral de listar/
         quedarse), con coolNominas de enfriamiento tras cada cierre. */
  const DILEMMA = {
    spawnPct: 40, maxOpen: 3, maxNew: 2, expires: 2, histKeep: 12,
    acc: { low: 0.55, mid: 0.65, top: 0.80 },
    orderErr: { low: 0.55, mid: 0.20, top: 0.04 },
    relapsePct: 0.5, riskWeeks: 3, relapseLo: 3, relapseHi: 6,
    heroForm: 4, heroMoral: 6, relapseMoral: 6,
    pearlAge: 23, pearlRatio: 0.95,
    runwayOn: 8, runwayHard: 4,
    austWeeks: 4, austCut: 0.08, austMoral: 3,
    confHit: 3, listMoral: 4, keepMoral: 3, coolNominas: 4,
  };

  /* CAREER — carrera de empleados (factory F2-3, spec f2-carrera-empleados):
       expSeason/expTitle/expYouth/expReport — experiencia por hacer
         (temporada en el cargo, título del club, canterano debutado,
         informe certero), distinta del árbol de aprendizajes;
       subida — el empleado negocia al renovar: nivel mínimo que despierta
         la demanda (subidaLevel), sueldo bajo su valor que la funda
         (subidaGap), horquilla de la subida pedida (demandLo/Hi) y el
         plazo de la promesa de revisión (promiseWeeks);
       pesca — los clubes llaman a los tops: nivel que te hace diana
         (poachLevel), contrato corto que te expone (poachContract),
         frecuencia semanal por candidato (poachPct — escala con el
         nivel), horquilla de la prima salarial ofrecida
         (poachPremLo/Hi), probabilidad base de marcha (leaveBase) y el
         peso de la lealtad que la frena (loyW), con enfriamiento entre
         ofertas al mismo profesional (poachCool);
       director — semanas de aviso antes de la salida por banda
         (notice) y retención extra de la contraoferta (retainBonus);
       compFee — fracción del sueldo anual por temporada restante que el
         club interesado paga por la rescisión. */
  const CAREER = {
    expSeason: 2, expTitle: 3, expYouth: 2, expReport: 2,
    subidaLevel: 6, subidaGap: 1.05, demandLo: 0.10, demandHi: 0.30,
    promiseWeeks: 4, promiseLoyHit: 0.25,
    poachLevel: 7, poachContract: 2, poachPct: 22,
    poachPremLo: 1.15, poachPremHi: 1.45, poachCool: 8,
    leaveBase: 0.35, loyW: 0.55, profW: 0.15, premW: 0.8,
    retainBonus: { low: 0.05, mid: 0.12, top: 0.25 },
    notice: { low: 1, mid: 2, top: 3 },
    compFee: 0.5,
  };

  /* VESTUARIO — promesas, capitanes, conflictos y ambiente (factory
     F2-4, spec f2-vestuario):
       capitanes — capMax en el brazalete ordenado; su liderazgo (edad,
         media y carisma derivado) pesa en el ambiente del grupo
         (capMoodW como factor de peso en lockerMood), levanta la moral
         al romper una mala racha (streakLift × capLift × skidMin+ y
         tope capSkid — ×1 en el once, ×0.5 convocado) y media en los
         conflictos (capMedW de bonus; capAlign es el liderazgo que la
         alineación dura exige);
       ambiente — lockerMood (media del grupo ponderada por los
         capitanes) modula la forma base del equipo: término moodW en
         userStrength;
       promesas de rol — promThr es el share de titularidades que cada
         palabra exige (medido desde su fecha: pj−pj0 / semanas),
         promGrace las jornadas de gracia antes de juzgar, breachMax
         las semanas seguidas en falta que la rompen; el descuento de
         ficha promDisc es la moneda de negociación (renovación y tramo
         2 del fichaje) y brokenMoral/brokenTrust/keepMoral/keepTrust
         el precio y el premio de la palabra. trustBase/trustNew es la
         confianza de arranque (plantilla heredada / fichaje nuevo) y
         trustRenew el suelo bajo el que el jugador ya no renueva;
       conflictos — confPct la frecuencia semanal (máx. 1 vivo, cool de
         enfriamiento), hardPct la dureza de la verdad sembrada; el
         psicólogo detecta antes de que estalle con detAcc por banda
         (la vacante no ve nada — el conflicto explota sin aviso) y su
         mediación triunfa en el caso duro con medAcc por banda;
         ignorar no cierra nada: el conflicto se pudre festerWeeks
         drenando festerMoral por semana y termina en el estallido
         burstMoral; sancionar siempre resuelve a costa de sancMoral
         por implicado y un punto de moral del grupo. */
  const VESTUARIO = {
    capMax: 3, capMoodW: 1.0, capMedW: 0.20, capAlign: 65, capSkid: 3,
    moodW: 0.08, streakLift: 6, skidMin: 2,
    promThr: { indispensable: 0.8, titular: 0.55, rotacion: 0.25 },
    promGrace: 4, breachMax: 2, keepWeeks: 8,
    promDisc: { rotacion: 0.04, titular: 0.08, indispensable: 0.12 },
    brokenMoral: 8, brokenTrust: 15, keepMoral: 4, keepTrust: 8,
    trustBase: 60, trustNew: 70, trustRenew: 35,
    confPct: 18, confCool: 3, confMax: 1, hardPct: 0.45,
    detAcc: { low: 0.50, mid: 0.70, top: 0.90 },
    medAcc: { low: 0.35, mid: 0.55, top: 0.80 },
    festerWeeks: 3, festerMoral: 1, burstMoral: 6, sancMoral: 6,
    sancTrust: 5, medMoral: 5, medTrust: 4,
    perlaAge: 23, perlaShare: 0.35, vetAge: 31, vetShare: 0.4,
  };

  /* PRENSA — prensa y afición (factory F2-5, spec f2-prensa):
       heat — el termómetro mediático: decaimiento semanal (heatDecay),
         umbral de declaración de crisis (crisisAt) y su salida
         (crisisOut), y el delta que cada titular mueve — estándar por
         resultado (heatWin/Draw/Loss), goleada a partir de goleadaMin
         de diferencia (heatGolWin/Loss), derbi (heatDerby*), pinchazo
         contra rival pinchazoStr peor (heatPinchazo), racha de rachaMin
         victorias (heatRacha), racha sin ganar (heatSkid), polémica
         (heatPolemica) y estrella con doblete (heatEstrella);
       crisis — el peaje semanal de la campaña: confianza de la junta
         (crisisBoard) y moral del vestuario (crisisMoral);
       damp — cuánto filtra cada fx su efecto: gestión de crisis en la
         subida de presión (comCrisisDamp), comunicación institucional
         en el peaje del palco (comInstDamp), relaciones públicas en la
         deserción de la grada (comPublicasDamp) y el psicólogo en la
         moral de la crisis (psicoDamp);
       fans — el ánimo de la grada como multiplicador de la demanda:
         ventana de resultados que lee (fanWindow), nivel base
         (fanBase), puntos por jornada de referencia (fanRefPpg) con su
         peso (fanPpgW), prima por cumplir el objetivo del palco
         (fanPosOk) y castigo en puestos de descenso (fanPosBad),
         velocidad de aprendizaje (fanLearn) y cotas (fanLo/Hi);
       conf — la rueda de prensa de la previa: frecuencia (confPct) y
         enfriamiento (confCool), favorito claro que justifica la
         confianza (confFavDiff), moral que cargan confiado y provocador
         (confMoral*), volumen que sube la bravata (confHeatProvocador)
         y la tabla de efectos por tono y resultado (confFx: heat a la
         presión, board a la junta, fans a la grada). */
  const PRENSA = {
    heatDecay: 4, crisisAt: 60, crisisOut: 38,
    heatWin: -6, heatDraw: 0, heatLoss: 7, goleadaMin: 4,
    heatGolWin: -12, heatGolLoss: 14,
    heatDerbyWin: -9, heatDerbyDraw: 2, heatDerbyLoss: 11,
    pinchazoStr: 8, heatPinchazo: 10,
    rachaMin: 4, heatRacha: -8, heatSkid: 8, heatCrisisWin: -8, heatCrisisDraw: 4,
    heatPolemica: 5, heatEstrella: -4,
    crisisBoard: 2.5, crisisMoral: 2,
    comCrisisDamp: 0.5, comInstDamp: 0.5, comPublicasDamp: 0.45, psicoDamp: 0.5,
    fanWindow: 5, fanBase: 0.85, fanRefPpg: 1.35, fanPpgW: 0.14,
    fanPosOk: 0.08, fanPosBad: 0.10, fanLearn: 0.35, fanLo: 0.6, fanHi: 1.28,
    confPct: 70, confCool: 6, confFavDiff: 6,
    confMoralConfiado: 2, confMoralProvocador: 3, confHeatProvocador: 5,
    confFx: {
      confiado: { V: { heat: -6, board: 1 }, E: { heat: 3, board: -0.5 }, D: { heat: 9, board: -1.5 } },
      prudente: { V: { heat: -3 }, E: {}, D: { heat: -4 } },
      provocador: { V: { heat: -11, board: 1.5, fans: 0.04 }, E: { heat: 4 }, D: { heat: 13, board: -2.5 } },
      ausente: { V: {}, E: { heat: 2 }, D: { heat: 6 } },
    },
  };

  const GAME_ROLES = ['secretario', 'segundo', 'medico', 'financiero', 'ojeador', 'preparador', 'director', 'instalaciones', 'cantera'];

  window.STAFFDEF = { DEPTS, ROLES, COURSES, COURSE_TIERS, GAME_ROLES, FEED, SALES, NEGOT, FIN, BOARD, STADIUM, AWARDS, INTL, PRESEASON, SCOUT, DILEMMA, CAREER, VESTUARIO, PRENSA };
})();
