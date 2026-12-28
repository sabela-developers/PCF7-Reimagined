/* Verificación end-to-end del i18n de EMPLEADOS (ladrillo 2026-12-10, cierre
   de la deuda de F1): inventario del lote (~210 claves: roles staffdef,
   departamentos, características, especialidades con su descripción de efecto,
   literales de la pantalla y las plantillas de noticias/ledger) resuelto en
   los 7 idiomas, y recorrido real en it/fr/de por la pantalla de empleados
   (departamentos, fichas, aviso de jubilación forzado, vacante con mercado de
   candidatos), el diario con las noticias de empleados y el modal de empleado
   de la tira — con fallback=0, overflowX=0 y traducciones visibles.
   EXTENDIDO F3.1 (2026-12-10 noche): el lote suma las 37 claves de la primera
   hornada de profesiones nuevas y el recorrido contrata al entrenador de
   porteros con spec determinista — positivos visibles de rol, característica,
   efecto de especialidad, curso nuevo y literal de la bolsa de empleo.
   EXTENDIDO F3.2 (2026-12-10): el lote suma las 20 claves del cuerpo médico
   (fisioterapeuta/rehabilitador) y el recorrido contrata al fisio con spec y
   attr deterministas — positivos de rol/attr/especialidad/curso en empleados
   y de la nota y la tarjeta médica en la enfermería (lesionados).
   EXTENDIDO F3.3 (2026-12-10): el lote suma las 15 claves del scouting
   nacional (ojeador nacional) y el recorrido contrata al ojeador con spec
   inferiores y attr deterministas — positivos de rol/attr/especialidad/
   curso en empleados, más el homónimo «Primera división::scouting» (no se
   fusiona con el nombre propio de la liga) y la plantilla interpolada de
   la noticia del juvenil que entra en el filial.
   EXTENDIDO F3.4 (2026-12-10): el lote suma las 13 claves del scouting
   internacional (11 nuevas + «Europa»/«África» reutilizadas por misma
   acepción geográfica exacta — el territorio ES el continente) y el
   recorrido contrata al ojeador internacional con spec europa — positivos
   de rol/attr/especialidad/descripción/curso en la pantalla de empleados.
   Reglas finas verificadas:
   · «Seguimiento::medico» es homónimo con contexto invisible: NO se fusiona
     con el «Seguimiento» de la temporada (Andamento/Suivi/Verlauf…) — en la
     ficha del médico se lee la acepción de seguimiento clínico.
   · las plantillas con huecos se resuelven interpoladas en los 7 idiomas:
     no queda ningún {name}/{role}/{n}/{y} sin rellenar y los roles '@' del
     catálogo staffdef flexionan dentro de la frase.
   ADAPTADO F1.4 (2026-12-16): los cursos muertos (F1.2/F1.3) dejan de ser
   positivos vivos — el recorrido ejercita ahora la INVESTIGACIÓN del árbol
   de aprendizajes (botón Investigar, progreso con semana/invertidos/cuota,
   nodos piloto con nombre y descripción, requisito de bloqueado, vacío
   honesto sin plan y armado de cancelación en el idioma). Las filas de
   cursos permanecen en el inventario estático porque los saves legados las
   referencian en noticias/historial al migrar — son compat, no sistema vivo.
   ADAPTADO F2 (2026-12-16): empleados es pantalla-rejilla en SCREEN_VIEWS.
   El recorrido se reorganiza por contenedores honestos: la rejilla ejercita
   lo que ella muestra (roles en las bandas, sueldo, investigación con
   progreso, alertas, vacantes, la síntesis de coste anual de la barra
   inferior) y el resto (características, especialidades con descripción,
   presupuestos, vacíos honestos, homónimo clínico) se verifica abriendo
   las fichas individuales de verdad. Los armados de despido/fichaje suman
   positivos nuevos: el panel de la confirmación se lee EN EL IDIOMA antes
   de consumir. Los departamentos dejan de ser positivo vivo — la rejilla
   ordena por ellos sin rotularlos (diseño de la referencia); las filas
   siguen en el inventario estático.
   RETIRADO el bloque de la enfermería: desde el trasplante de la familia
   unificada (commit ajeno 35c16ac, línea táctica) lesionados es la página
   alipro.html en iframe, español duro sin una sola llamada a i18n — no hay
   nada que verificar en it/fr/de hasta que esa línea internacionalice la
   página (deuda documentada, no nuestra). Los positivos del cuerpo médico
   en la pantalla de empleados (rol/attr/especialidad) siguen cubiertos.
   EXTENDIDO F3.2 árbol (2026-12-17): el lote suma las 49 claves del árbol
   real del ojeo compartido (5 ramas, 22 nodos con sus descripciones) y el
   recorrido las ejercita en vivo gratis: la ficha de cada especialista
   contratado muestra el árbol entero del oficio con nombres y
   descripciones en el idioma de la pasada.
   EXTENDIDO F3.1 árbol (2026-12-16): el lote suma las 23 claves del árbol
   real del secretario (2 ramas, 10 nodos con sus descripciones y la
   descripción honesta de la especialidad negociador — la antigua anunciaba
   renovaciones sin consumidor) y el recorrido ejercita positivos vivos del
   árbol nuevo: la rama «Contratos y renovaciones» en la tarjeta de la
   rejilla y el chip del nodo aprendido en la ficha, ambos traducidos.
   EXTENDIDO F3.5 árbol (2026-12-18): el lote suma las 53 claves de los
   árboles de la cantera (7 ramas + 23 nodos con nombre y descripción) y
   REEMPLAZA las 7 descripciones de especies de juvenil/coordinador por las
   honestas de la fusión effect-neutral (las viejas prometían dimensión
   mecánica inexistente y están muertas en el inventario).
   EXTENDIDO F3.3 árbol (2026-12-18): el lote suma las 39 claves del árbol
   real del fisioterapeuta y el rehabilitador (2 ramas nuevas, 18 nodos
   con sus descripciones y la noticia de la lesión evitada por el trabajo
   preventivo, interpolada con el nombre del jugador en los 7 idiomas) y
   el recorrido contrata al especialista en rehabilitación con spec y
   attr deterministas: su ficha ejercita la rama compartida del oficio
   (nombre y descripción del nodo de entrada traducidos) y se verifica la
   compartición honesta en el idioma — jamás muestra las ramas propias
   del fisio.
   EXTENDIDO F3.7 árbol (2026-12-18): el lote suma las 47 claves de los
   árboles reales del preparador físico y el médico (5 ramas + 21 nodos
   con nombre y descripción). El médico YA NO es el vacío honesto: su
   ficha ejercita en el idioma la entrada viva del cuerpo médico con su
   descripción — la mayor deuda de efectos del sistema viejo quedó
   cerrada y la superficie lo cuenta traducido.
   EXTENDIDO F3.8 árbol (2026-12-19): el lote suma las 28 claves de los
   árboles reales de dirección deportiva, economía, instalaciones y
   análisis de rivales (4 ramas + 12 nodos con nombre y descripción —
   el rol, la característica y la especie del analista ya estaban
   inventariados desde F3.1 y no se duplican). El recorrido contrata al
   analista con attr determinista y las CUATRO fichas ejercitan la
   entrada de su cadena traducida: ya no queda ninguna plaza viva con
   consumidor cuya ficha diga «sin plan de formación».
   ADAPTADO F4.1 (2026-12-17): la ficha individual es el modal por pestañas
   del doc 10 — el texto visible lo reparten Resumen (características,
   especialidad, efecto) e Investigación activa (catálogo, presupuestos,
   chips de aprendizajes) y el recorrido lee las DOS de verdad con el clic
   honesto en la pestaña, como el usuario. El strip de la investigación es
   siempre visible y no depende de pestaña. El lote suma las 12 claves
   nuevas (etiquetas de pestañas — «Historial» y «Contrato» reutilizan
   filas ya inventariadas por misma acepción exacta —, el aria-label del
   tablist, los cinco tooltips honestos de las en construcción y la nota
   de la invariante) y el secretario ejerce positivos vivos de la tira de
   pestañas y la nota traducidos. OJO: el comentario viejo de «con una
   activa la ficha muestra SOLO la activa» quedó enterrado — ahora el
   catálogo se muestra siempre con los disponibles deshabilitados.
   ADAPTADO F4.2 (2026-12-19): la pestaña Árboles cobra vida con el visor
   de diagrama del árbol de aprendizajes. El lote suma las 29 claves
   nuevas (chrome del visor, filtros, estados, tiers, leyenda, requisitos,
   modulación por afinidad, invitación, excluyente, resaltado y la
   advertencia de la activa con lo invertido interpolada) y RETIRA la fila
   muerta del tooltip de Árboles (era copy de superficie en construcción,
   no compat: el inventario pasa de 636 a 664). El recorrido lee las TRES
   pestañas vivas con el clic honesto y en Árboles pulsa un nodo de verdad
   para que el detalle (chips, requisitos desglosados, cuota) también se
   lea en el idioma; el secretario ejerce positivos vivos de la leyenda,
   la marca dorada de aprendido y el desglose de requisitos traducidos.
   ADAPTADO F4.3 (2026-12-21): las cuatro pestañas restantes del modal
   cobran vida — Rasgos y talento (el dato innato real y el cierre honesto
   de la mecánica inexistente de rasgos nombrados), Sinergias (estado
   honesto desnudo del doc 04, sin simulación), Historial (la cronología
   real de emp.history interpolada con el nodo flexionado) y Contrato (la
   lectura de la verdad contractual: sueldo, indemnización exacta,
   jubilación y el pie de las decisiones). El lote suma las 35 claves
   nuevas y RETIRA las cuatro filas muertas de los tooltips de «entrega
   próxima» (era copy de superficie en construcción, no compat — mismo
   precedente que el tooltip de Árboles en F4.2: el inventario pasa de
   664 a 695). El recorrido lee las SIETE pestañas vivas concatenadas con
   el clic honesto y el secretario ejerce positivos nuevos: la especialidad
   de origen y el cierre honesto de rasgos, el estado honesto de sinergias,
   el fichaje anterior al registro y el inicio de la investigación en la
   cronología, y el coste de despido de la lectura contractual, todo en
   el idioma de la pasada. Las plantillas interpoladas suman los eventos
   del historial (fichaje, renovaciones, investigaciones, migraciones de
   saves legados) y la jubilación con edad — «{age}» entra en la red de
   huecos sin rellenar.
   EXTENDIDO F4.4 (2026-12-21): el comparador titular↔candidato del doc
   10 vive en la bolsa de empleo. El lote suma las 9 claves nuevas de la
   superficie (el inventario pasa de 695 a 704): las etiquetas de la
   conmutación Tarjetas|Comparación, el botón «Comparar con el mercado»
   del pie de ficha, la marca «En el puesto», las dimensiones
   «Conocimientos que faltan» y «Coste total del cambio», la jubilación
   suelta «a los {age} años» de la tabla, la nota de la vía real en
   puesto ocupado (indemnización interpolada) y el pie honesto de
   encaje/sinergias. El recorrido ejercita las DOS lecturas en el idioma:
   en la bolsa de la vacante conmuta a Comparación antes de fichar
   (tabla dimensional traducida con su pie honesto) y en el puesto
   ocupado alcanza la ficha del médico por el camino honesto de siempre
   — la tira abre el INFORME del asesor, nunca la ficha; su botón «Ver
   todos los empleados» lleva a la rejilla y su FICHA abre el modal por
   pestañas — y desde el pie abre el comparador (marca del titular,
   coste total del cambio y la nota con lo no transferible). «Coste de
   la firma», «Especialidad de origen»,
   «Experiencia», «Profesionalidad», «Jubilación prevista» y «Sueldo»
   ya estaban inventariadas por las confirmaciones y las pestañas — el
   comparador las reutiliza por misma acepción exacta y no se duplican.
   EXTENDIDO F5.1 (2026-12-21): el lote suma las 37 claves del primer
   técnico de demarcación (inventario 704→741): rol, característica Visión,
   dos especies nuevas —«Organizador» reutiliza la fila por misma acepción—,
   tres descripciones de efecto por perfil real y el árbol completo (4 ramas,
   13 nodos con sus descripciones). El recorrido contrata al entrenador de
   pase con especie organizador y attr deterministas: su ficha ejercita rol,
   característica, efecto de la especialidad, rama y entrada del método en
   el idioma de la pasada.
   EXTENDIDO F5.2 (2026-12-21): el lote suma las 37 claves del segundo
   técnico (inventario 741→778): rol, tres especies —las cuatro
   características del oficio reutilizan filas por misma acepción—, tres
   descripciones de efecto por perfil y el árbol completo. El recorrido
   contrata al entrenador de entradas con especie posicional y attr
   deterministas: su ficha ejercita rol, característica, efecto de la
   especialidad, rama y entrada del método en el idioma de la pasada.
   EXTENDIDO F5.3 (2026-12-22): el lote suma las 37 claves del tercer
   técnico (inventario 778→815): rol, tres especies —las cuatro
   características del oficio reutilizan filas por misma acepción—, tres
   descripciones de efecto por perfil y el árbol completo. El recorrido
   contrata al entrenador de remate con especie cazagoles y attr
   deterministas: su ficha ejercita rol, característica, efecto de la
   especialidad, rama y entrada del método en el idioma de la pasada.
   EXTENDIDO F5.4 (2026-12-18): el lote suma las 37 claves del cuarto
   técnico (inventario 815→852): rol, tres especies —las cuatro
   características del oficio reutilizan filas por misma acepción—, tres
   descripciones de efecto por perfil y el árbol completo. El recorrido
   contrata al entrenador de regate con especie desequilibrante y attr
   deterministas: su ficha ejercita rol, característica, efecto de la
   especialidad, rama y entrada del método en el idioma de la pasada.
   EXTENDIDO F5.5 (2026-12-18): el lote suma las 37 claves del quinto y
   último técnico (inventario 852→889): rol, tres especies —«Penaltis»
   reutiliza la fila ya existente de la UI de lanzadores por misma
   acepción exacta, así que las filas nuevas en i18n.js son 36 y las
   entradas verificadas del lote 37—, tres descripciones de efecto por
   perfil y el árbol completo. El recorrido contrata al entrenador de
   tiro con especie larga_distancia y attr deterministas: su ficha
   ejercita rol, la característica Fuerza —nueva en la familia de
   técnicos, reutilizada del preparador por acepción exacta—, efecto de
   la especialidad, rama de larga distancia y entrada del método en el
   idioma de la pasada.
   EXTENDIDO F5.6 (2026-12-18): el lote suma las 39 claves del
   psicólogo deportivo (inventario 889→928): rol, las características
   Comunicación y Empatía —nuevas como filas porque ningún oficio
   abierto las había mostrado antes; Observación y Motivación reutilizan
   las filas ya inventariadas del segundo entrenador por misma acepción
   exacta—, tres especies con sus tres descripciones de efecto por
   perfil y el árbol completo. El recorrido contrata al psicólogo con
   especie resiliencia y attr deterministas: su ficha ejercita rol,
   característica, efecto de la especialidad, rama de resiliencia y
   entrada del método en el idioma de la pasada.
   EXTENDIDO F5.7 (2026-12-23): el lote suma las 88 claves del
   asistente del mánager (inventario 928→1016), la última plaza y la
   primera de consejo: rol —la misma fila sirve a la categoría de
   noticias por acepción exacta—, seis especies con sus descripciones,
   el árbol completo de siete ramas, las plantillas de aviso del
   generador de consejos (hechos/inferencias/advertencias con sus
   huecos interpolados de verdad, el regex de huecos ampliado a {pos}),
   la superficie del informe semanal en la ficha, la marca del nodo
   excluido por la especialización elegida y los plurales de demarcación.
   «Masa salarial», «Observación», «Análisis», «Comunicación» y
   «Planificación» reutilizan filas ya inventariadas por misma acepción
   exacta. El recorrido contrata al asistente con especie
   gestor_vestuario y attr deterministas: su ficha ejercita rol, la
   superficie del informe, la entrada del método y la entrada del
   vestuario en el idioma de la pasada.
   Uso: node tools/visual/smoke-i18n-staff.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

/* Inventario del lote insertado en el bloque «Empleados F1» de i18n.js.
   Las claves variables (roles '@', especialidades por t(spec.x), atributos
   por ATTR_ES, departamentos) eran invisibles al extractor estático: salieron
   del inventario directo de staffdef/app. Si alguien borra parte del lote,
   esta lectura lo delata al no encontrar la fila. */
const LOTE = [
  // roles del catálogo staffdef (viajan como '@' en noticias y ledger)
  'Jefe de ojeadores', 'Director de cantera', 'Responsable de instalaciones',
  // departamentos
  'Dirección del club', 'Scouting y fichajes', 'Servicios médicos',
  'Administración y economía', 'Comunicación y marketing', 'Instalaciones y operaciones',
  // características (ATTR_ES)
  'Investigación', 'Análisis', 'Negociación', 'Descubrimiento', 'Asistencia táctica',
  'Observación', 'Motivación', 'Diagnóstico', 'Prevención', 'Evaluación',
  'Seguimiento::medico', 'Planificación', 'Control de gastos', 'Financiación', 'Inversiones',
  'Organización', 'Detección', 'Fuerza', 'Gestión', 'Mantenimiento', 'Recursos',
  'Org. cantera', 'Formación', 'Planif. juvenil',
  // especialidades (nombres)
  'Investigador', 'Negociador', 'Analista', 'Descubridor', 'Analista táctico',
  'Ayudante de entrenamiento', 'Motivador', 'Estratega', 'Medicina deportiva',
  'Lesiones musculares', 'Ahorro', 'Coordinador', 'Especialista juvenil',
  'Preparación integral', 'Planificador', 'Constructor de equipos', 'Formador',
  'Organizador', 'Técnico', 'Instalaciones deportivas', 'Optimización de recursos',
  'Planificación de mejoras',
  // especialidades (descripción del efecto medible)
  'Reduce el tiempo de obtención de información de jugadores.',
  'Mejores condiciones en los fichajes.',
  'Informes de jugadores más precisos (menos horquilla).',
  'Más posibilidades de encontrar jugadores desconocidos.',
  'Mejora el conocimiento del rival antes del partido.',
  'Ve al jugador a diario en el entreno: el asesor lee mejor los roles y las reconversiones.',
  'El trabajo de la motivación es oficio del psicólogo: en este sistema no tiene efecto medible.',
  'Prepara variantes de ataque con el míster: el asesor amplía su lectura ofensiva.',
  'Identifica con exactitud el alcance de cada lesión.',
  'Mejora la gestión médica general de la plantilla.',
  'Reduce la probabilidad de lesión en entrenamiento y partido.',
  'Las lesiones musculares duran menos.',
  'Optimiza los gastos semanales del club.',
  'Mejora la rentabilidad de las inversiones.',
  'Mejores condiciones de financiación.',
  'Anticipa necesidades económicas y evita imprevistos.',
  'La red de ojeadores cubre más mercado.',
  'Aparecen jugadores desconocidos en el mercado.',
  'Más y mejores promesas en el mercado.',
  'Las medias estimadas del mercado son más fiables.',
  'El equipo mantiene mejor el esfuerzo en los partidos.',
  'Mejora el desarrollo de la fuerza en entrenamiento.',
  'El trabajo de velocidad rinde más.',
  'El estado de forma se recupera más rápido entre partidos.',
  'Trabajo físico equilibrado en todas las capacidades.',
  'Mejores precios y condiciones en fichajes.',
  'Anticipa posiciones deficitarias de la plantilla.',
  'La plantilla encaja mejor: menos redundancias y carencias.',
  'Los juveniles del filial evolucionan más rápido.',
  'Las incorporaciones al filial llegan con mejor nivel.',
  'Las categorías inferiores rinden más.',
  'El desarrollo técnico de los jóvenes mejora.',
  'Las instalaciones rinden mejor su nivel.',
  'El mantenimiento cuesta menos.',
  'Las mejoras del estadio salen más a cuenta.',
  // pantalla por departamentos
  'Vacante', 'contrato', 'se jubila al final de la próxima temporada',
  'se jubila en {n} temporadas', 'valor · potencial', 'Despedir',
  'Puesto vacante — el club no disfruta de sus ventajas', 'Élite', 'empleados',
  'coste anual', '{n} cerca de jubilarse',
  'Los profesionales del club aprenden trabajando: sus características crecen con las semanas hacia su potencial, y sus ventajas desaparecen si se marchan.',
  // noticias y asientos del diario
  'El club presenta a su estructura deportiva para la temporada. Revisa el cuerpo técnico en Empleados.',
  'Indemnización: {role}',
  '{name} deja de ser el {role} del club tras su despido. La indemnización asciende a {n} millones.',
  'Fichaje de empleado: {role}',
  '{name} es el nuevo {role} del club. Firma por {y} temporadas.',
  '{name} se retira del fútbol y deja vacante el puesto de {role}. Toca buscar sustituto.',
  '{name} ({role}) se jubila al final de la próxima temporada. Hay que planificar la sucesión ya.',
  '{name} ({role}) tiene previsto jubilarse en {y} temporadas.',
  // ----- Empleados F2: cursos de formación -----
  // nombres del catálogo staffdef («Medicina deportiva» ya está arriba como
  // especialidad: el curso reutiliza la misma fila — no se duplica)
  'Investigación básica', 'Investigación avanzada', 'Negociación profesional',
  'Análisis avanzado', 'Inteligencia de mercado', 'Metodología del entrenamiento',
  'Observación de rivales', 'Dirección de grupos', 'Análisis táctico',
  'Diagnóstico de lesiones', 'Prevención deportiva', 'Medicina muscular',
  'Control presupuestario', 'Gestión de inversiones', 'Economía deportiva',
  'Dirección financiera', 'Organización de ojeadores', 'Detección de talento',
  'Evaluación de futbolistas', 'Dirección de scouting', 'Entrenamiento de la resistencia',
  'Desarrollo de la fuerza', 'Velocidad y explosividad', 'Recuperación deportiva',
  'Preparación física', 'Planificación de cargas', 'Dirección deportiva',
  'Análisis de mercado', 'Negociación de contratos', 'Planificación de plantillas',
  'Desarrollo técnico', 'Formación juvenil', 'Dirección de cantera',
  'Gestión de instalaciones', 'Mantenimiento deportivo', 'Administración de infraestructuras',
  'Formación de élite',
  // pantalla: sección de formación
  '{n} semanas', '{n} semanas restantes', 'Inscribir', 'requiere nivel {n}',
  'todas las características',
  // noticias y ledger de formación
  'Formación: {course}',
  '{name} se inscribe en el curso «{course}». El club paga {n} millones por su formación.',
  '{name} ha completado el curso «{course}». Lo aprendido ya rinde en su trabajo diario.',
  // ----- Empleados F3.1: primera hornada de profesiones -----
  // roles («Analista táctico» ya está arriba como especialidad del segundo:
  // el rol reutiliza la misma fila — no se duplica)
  'Entrenador de porteros', 'Coordinador de inferiores', 'Entrenador juvenil',
  // características
  'Reflejos', 'Colocación', 'Juego aéreo', 'Técnica', 'Análisis de partidos',
  'Debilidades', 'Interpretación', 'Informes', 'Táctica', 'Desarrollo', 'Evaluación juvenil',
  // especialidades (nombres)
  'Juego con los pies', 'Analista de rivales', 'Coordinación técnica',
  'Organización de equipos', 'Seguimiento juvenil', 'Física', 'Formativa',
  // especialidades (descripción del efecto medible)
  'Los porteros del club entrenan más rápido con su método.',
  'Los porteros del club entrenan más rápido con su método, forjado en el juego aéreo.',
  'Los porteros del club entrenan más rápido con su método, forjado en la colocación y la anticipación.',
  'Los porteros del club entrenan más rápido con su método, forjado en el juego con los pies.',
  'Descubre debilidades del adversario: el informe del próximo rival es más fiable.',
  'Los menores de 21 entrenan más rápido con su estructura, forjada en la coordinación técnica.',
  'Los menores de 21 entrenan más rápido con su estructura, forjada en la organización de equipos.',
  'Los menores de 21 entrenan más rápido con su estructura, forjada en el seguimiento de los jóvenes.',
  'Las perlas suben al primer equipo más formadas con su método, forjado en la escuela técnica.',
  'Las perlas suben al primer equipo más formadas con su método, forjado en la lectura del juego.',
  'Las perlas suben al primer equipo más formadas con su método, forjado en el desarrollo físico.',
  'Las perlas suben al primer equipo más formadas con su método, forjado en la formación integral.',
  // pantalla: la bolsa de empleo
  'Función sin cubrir — nadie trabaja en ella en el club todavía',
  // cursos de la hornada
  'Escuela de porteros', 'Análisis de vídeo', 'Formación base',
  // ----- Empleados F3.2: cuerpo médico -----
  // roles
  'Fisioterapeuta', 'Especialista en rehabilitación',
  // características nuevas («Recuperación», «Prevención» y «Seguimiento::medico»
  // reutilizan filas ya inventariadas arriba — no se duplican)
  'Rehabilitación', 'Tratamiento', 'Recuperación funcional', 'Readaptación',
  // especialidades nombres («Lesiones musculares» ya está arriba como
  // especialidad del médico: la del fisio reutiliza la misma fila)
  'Recuperación rápida', 'Lesiones articulares', 'Rehabilitación avanzada',
  'Lesiones graves', 'Recuperación articular',
  // especialidades (descripción del efecto medible)
  'Las recuperaciones se acortan.',
  'Las lesiones musculares recuperan más rápido.',
  'Las lesiones articulares recuperan más rápido.',
  'Las lesiones graves acortan su rehabilitación.',
  'Las lesiones graves recuperan antes.',
  'Las lesiones articulares acortan su recuperación.',
  // cursos de la hornada
  'Técnicas de rehabilitación', 'Readaptación deportiva',
  // pantalla: nota de la enfermería
  'El fisioterapeuta y el especialista en rehabilitación, si el club cubre esos puestos en Empleados, acortan las bajas de su familia: musculares, articulares o graves. Su trabajo suma con el del médico hasta un tope — una lesión grave siempre es un contratiempo serio.',
  // ----- Empleados F3.3: scouting nacional -----
  // rol
  'Ojeador nacional',
  // características («Detección» reutiliza la fila ya inventariada arriba)
  'Conocimiento', 'Evaluación técnica', 'Evaluación de potencial',
  // especialidades (nombres) — «Primera división::scouting» es homónimo
  // deliberado: la fila plana «Primera división» es el nombre propio de la
  // liga española; esta acepción genérica sí flexiona en los 7 idiomas
  'Primera división::scouting', 'Categorías inferiores', 'Jóvenes promesas', 'Veteranos',
  // especialidades (descripción del efecto medible)
  'Descubre el talento oculto de Primera y sus informes de la liga nacional son más fiables.',
  'Descubre juveniles de canteras ajenas y afina sus informes.',
  'Detecta promesas del fútbol nacional y afina sus informes.',
  'Encuentra oportunidades veteranas y afina sus informes.',
  // cursos de la hornada
  'Scouting nacional', 'Evaluación de promesas',
  // noticia del juvenil ojeado que entra en el filial
  '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.',
  // ----- Empleados F3.4: scouting internacional -----
  // rol
  'Ojeador internacional',
  // características («Investigación»/«Evaluación» ya inventariadas arriba)
  'Conocimiento internacional', 'Oportunidades',
  // especialidades (nombres): «Europa» y «África» reutilizan las filas
  // geográficas por misma acepción exacta — el territorio ES el continente
  'Europa', 'África', 'Sudamérica', 'Asia y otros',
  // especialidades (descripción del efecto medible)
  'Descubre el talento de las ligas europeas y afina sus informes de esos mercados.',
  'Descubre el talento de las ligas sudamericanas y afina sus informes de esos mercados.',
  'Descubre el talento de las ligas africanas y afina sus informes de esos mercados.',
  'Descubre el talento de Asia y otros mercados lejanos y afina sus informes.',
  // cursos de la hornada
  'Scouting internacional', 'Redes internacionales',
  // ----- Empleados F3.5: scouting juvenil -----
  // rol
  'Ojeador juvenil',
  // características («Detección»/«Evaluación de potencial» ya inventariadas)
  'Habilidades', 'Proyección',
  // especialidades (nombres)
  'Detección precoz', 'Potencial', 'Proyección técnica',
  // especialidades (descripción del efecto medible)
  'Descubre jóvenes y perlas de cantera antes que nadie, por orden de techo real.',
  'Estima con precisión el techo de las perlas del filial.',
  'Estima con precisión el techo de los jóvenes del mercado nacional.',
  // curso de la hornada
  'Scouting juvenil',
  // la lectura de potencial visible (mercado y filial, misma acepción)
  'Potencial {n}',
  // ----- Empleados F1.3: árbol de aprendizajes — investigación en la ficha -----
  'Investigar', 'semana {x} de {y}', '{n} invertidos', 'pausada por falta de fondos',
  'sin plan de formación en este puesto', 'requiere {name}', 'requiere uno de: {lista}',
  'fondos insuficientes', 'total', 'semana',
  '¿Cancelar la investigación?', 'Cancelar investigación',
  'Se pierden los {n} invertidos — no hay reembolso.', 'Se pierde el progreso acumulado.', 'Volver',
  // nodos piloto (nombres) — «Recuperación articular» y «Evaluación de
  // futbolistas» reutilizan filas ya inventariadas arriba, no se duplican
  'Fundamentos de mercado', 'Investigación de mercado', 'Rastreo de desconocidos',
  'Negociación de fichajes', 'Fundamentos de recuperación', 'Recuperación muscular',
  'Rehabilitación de lesiones graves', 'Fundamentos de observación',
  'Seguimiento de promesas', 'Mercados desconocidos',
  // nodos piloto (descripciones cortas del catálogo)
  'Método de trabajo para leer el mercado: los informes de jugadores salen más precisos.',
  'Técnicas de obtención rápida de información: los informes afinan solos con las semanas.',
  'Búsqueda sistemática fuera de los circuitos conocidos: aparecen jugadores que nadie sigue.',
  'Preparación de operaciones con margen: mejores condiciones al cerrar fichajes.',
  'Método de trabajo de recuperaciones: la vuelta de cualquier lesión se acorta.',
  'Protocolos específicos para la familia muscular, la más común del día a día.',
  'Protocolos específicos para la familia articular, la más delicada de la enfermería.',
  'Trabajo avanzado de rehabilitación: las lesiones graves acortan su camino de vuelta.',
  'Organización del trabajo de campo: la red de ojeadores cubre más mercado.',
  'Criterio homogéneo de evaluación: las medias estimadas del mercado son más fiables.',
  'Ojo entrenado para el jugador joven: más y mejores promesas llegan a la agenda.',
  'Contactos fuera de los circuitos habituales: aparecen jugadores que nadie sigue.',
  // ----- Empleados F3.1 árbol: el árbol real del secretario -----
  // ramas nuevas («Mercado e informes» ya está inventariada en el lote F2)
  'Negociación avanzada', 'Contratos y renovaciones',
  // nodos nuevos (nombres)
  'Metodología de análisis', 'Red de informadores', 'Prospección sistemática',
  'Dirección de análisis', 'Cierre de operaciones', 'Variables y plazos',
  'Maestro negociador', 'Gestión de contratos', 'Renovaciones planificadas',
  'Cláusulas y compromisos',
  // nodos nuevos (descripciones cortas del catálogo)
  'Criterios homogéneos y plantillas de informe: la horquilla de las medias se cierra mucho más.',
  'Contactos permanentes en clubes y campos: la información del mercado llega sola y mucho antes.',
  'Barrido ordenado de categorías y territorios: los desconocidos aparecen semana a semana.',
  'El departamento de análisis trabaja como un reloj: la horquilla de los informes queda casi cerrada.',
  'Preparación del cierre con margen real: los fichajes salen mejor de precio.',
  'Pagos aplazados, variables y contrapesos: la negociación se gana en los detalles.',
  'La mesa de negociación se mueve a su ritmo: las condiciones de fichaje rozan el límite posible.',
  'Control ordenado de vencimientos y compromisos: las renovaciones se negocian con margen.',
  'La renovación se prepara con tiempo y alternativas: el sueldo firmado mejora para el club.',
  'Letra fina dominada: las renovaciones salen notablemente más baratas para el club.',
  // ----- Empleados F3.2 árbol: el árbol real del ojeo compartido por las cuatro plazas -----
  // ramas nuevas («Red de observación» ya está inventariada en el lote F2)
  'Análisis y evaluación',
  'Seguimiento continuado',
  'Potencial y proyección',
  'Mercado nacional',
  'Mercado internacional',
  // nodos nuevos (nombres)
  'Coordinación de la red',
  'Dirección de la observación',
  'Metodología de evaluación',
  'Contexto competitivo',
  'Informes periódicos',
  'Seguimiento de evolución',
  'Archivo histórico de seguimiento',
  'Detección de perlas',
  'Proyección de jóvenes',
  'Margen de mejora',
  'Lectura de la cantera propia',
  'Incertidumbre de proyección',
  'Conocimiento de Primera',
  'Conocimiento de inferiores',
  'Radar de promesas nacionales',
  'Ojo para veteranos',
  'Dominio del fútbol nacional',
  'Mercado europeo',
  'Mercado sudamericano',
  'Mercado africano',
  'Mercado asiático y otros',
  'Red global de observación',
  // nodos nuevos (descripciones cortas del catálogo)
  'Territorios repartidos y criterios compartidos: la red de observación cubre mucho más mercado.',
  'La red trabaja como un solo ojo: la cobertura del mercado doméstico roza el techo posible.',
  'Plantillas de informe y métricas por posición: las medias estimadas del mercado son mucho más fiables.',
  'Comparación ajustada al nivel de cada competición: la horquilla de las medias queda casi cerrada.',
  'Revisitas sistemáticas a los jugadores seguidos: la estimación del mercado afina sola con las semanas.',
  'La curva de cada jugador se compara consigo misma: la información del mercado llega mucho antes.',
  'Años de informes cruzados: casi ninguna progresión del mercado se escapa al archivo.',
  'Los campos de categorías inferiores se peinan con método: aparecen los jóvenes que nadie conoce.',
  'Lectura del techo y no solo del presente: el potencial de los jóvenes del mercado empieza a estimarse.',
  'Cuánto puede crecer cada joven y en qué le queda camino: la estimación del techo del mercado se afina.',
  'Las perlas del filial se ven entrenar cada semana: su techo se estima con mucha más precisión.',
  'El futuro engaña menos: la horquilla del potencial, en el mercado y en el filial, queda casi cerrada.',
  'La primera categoría del país, campo a campo: su talento oculto sale en la agenda y los informes de la liga afinan.',
  'Las categorías inferiores nacionales no tienen secretos: sus juveniles aparecen en la agenda y los informes afinan.',
  'Las promesas del fútbol nacional se detectan antes que nadie y se leen con menos niebla.',
  'Las oportunidades veteranas del país se encuentran antes y se evalúan con criterio.',
  'Todas las categorías del país peinadas a fondo: la cobertura nacional roza el techo y los informes casi no mienten.',
  'Las ligas europeas se siguen de cerca: su talento aparece en la agenda y los informes de ese mercado afinan.',
  'La red de contactos cruza el charco: el talento sudamericano aparece en la agenda y se lee con menos niebla.',
  'Los campos de África entran en el mapa del club: su talento aparece en la agenda y los informes afinan.',
  'Asia y los mercados lejanos dejan de ser terra incognita: aparece su talento y afinan los informes.',
  'Contactos permanentes en todos los continentes: la cobertura internacional roza el techo posible.',
  // ----- Empleados F3.3 árbol: el árbol real del fisioterapeuta y el rehabilitador -----
  // ramas nuevas («Recuperación física» ya inventariada; «Prevención» reutiliza
  // la fila de la característica por misma acepción exacta — no se duplica)
  'Rehabilitación y readaptación',
  'Control de cargas',
  // nodos nuevos (nombres)
  'Recuperación entre partidos',
  'Tratamiento muscular avanzado',
  'Dirección de la recuperación',
  'Rehabilitación articular',
  'Recuperación prolongada',
  'Carga progresiva',
  'Retorno competitivo',
  'Rehabilitación de larga duración',
  'Detección de sobrecargas',
  'Prevención muscular',
  'Prevención articular',
  'Protección muscular',
  'Protección articular',
  'Protocolos preventivos',
  'Prevención integral',
  'Distribución de esfuerzo',
  'Rotación preventiva',
  'Congestión de calendario',
  // nodos nuevos (descripciones cortas del catálogo)
  'Trabajo regenerativo el día después: la vuelta de cualquier lesión se acorta todavía más.',
  'Lectura fina de la fibra y protocolos de carga específicos: las lesiones musculares recuperan mucho más rápido.',
  'El servicio de recuperación trabaja como un solo mecanismo: las bajas se acortan al máximo que el oficio permite.',
  'Movilización progresiva y control del rango articular: la familia articular acorta su rehabilitación.',
  'Gestión de las bajas largas semana a semana: las lesiones graves sostienen el progreso y recuperan antes.',
  'La vuelta a los gestos se dosifica con precisión: la rehabilitación articular rinde mucho más.',
  'El último tramo se trabaja con controles de gesto y esfuerzo: las lesiones graves acortan de verdad su camino.',
  'Maestría de las bajas que se miden en meses: la rehabilitación, articular o grave, roza el techo que el oficio permite.',
  'Las señales de fatiga se leen antes del partido: el equipo se lesiona menos.',
  'Trabajo específico de la familia muscular: muchas de esas lesiones ni siquiera llegan.',
  'Protección específica de la familia articular: muchas de esas lesiones ni siquiera llegan.',
  'Cadenas musculares fortalecidas con método: las lesiones musculares se evitan mucho más a menudo.',
  'Estabilidad y control articular trabajados a diario: las lesiones articulares se evitan mucho más a menudo.',
  'Rutinas de prevención para toda la plantilla: el equipo se lesiona claramente menos.',
  'La prevención forma parte de cada entrenamiento: la probabilidad de lesión roza el mínimo que el fútbol permite.',
  'Las cargas se reparten con criterio: el desgaste de la presión y el cansancio lesiona menos.',
  'Nadie acumula minutos de más sin vigilancia: el precio físico de presionar y del cansancio se mitiga de verdad.',
  'Los tramos de partidos apiñados se gestionan como una ciencia: el desgaste apenas aumenta el riesgo de lesión.',
  // noticia de la lesión evitada por el trabajo preventivo (injuryPrevention)
  'El trabajo preventivo detecta a tiempo las molestias de {p}: no pasará de un susto.',
  // noticias y asientos de la investigación (motor F1.2) y de la migración
  '{name} comienza a investigar «{node}». El club destina {n} millones por semana a su formación.',
  '{name} abandona la investigación «{node}». Lo invertido ({n} millones) no se recupera.',
  'La investigación «{node}» de {name} se pausa por falta de fondos. El club no puede pagar la cuota semanal.',
  'La investigación «{node}» de {name} se reanuda tras la pausa por falta de fondos.',
  '{name} ha completado la investigación «{node}». Lo aprendido ya rinde en su trabajo diario.',
  'Investigación: {node}',
  'Compensación de formación: {name}', 'Compensación de investigación: {name}',
  'El club reorganiza la formación de su estructura deportiva: la experiencia acumulada queda reconocida en el nuevo sistema de aprendizaje.',
  // muerte documentada de la investigación en la salida del empleado (F1.5)
  'La investigación «{node}» de {name} muere con su salida del club: los {n} millones invertidos no se recuperan.',
  'La investigación «{node}» de {name} muere con su salida del club; aún no se había invertido en ella.',
  // ----- Empleados F3.4 árbol: el árbol real del entrenador de porteros -----
  // ramas nuevas («Juego con los pies» reutiliza la fila de la especialidad)
  'Método de entrenamiento de porteros', 'Técnica de portero', 'Juego con los pies y distribución',
  'Concentración y consistencia',
  // nodos nuevos (nombres)
  'Fundamentos de formación de porteros', 'Sesiones específicas de porteros', 'Planificación de la portería',
  'Dirección de la formación de porteros', 'Reflejos y reacción', 'Colocación y ángulos', 'Juego aéreo y salidas',
  'Distribución corta y larga', 'Concentración del portero', 'Preparación del partido', 'Consistencia del guardameta',
  // nodos nuevos (descripciones cortas del catálogo)
  'Método de trabajo específico para guardametas: los porteros del club entrenan más rápido.',
  'Trabajo diario separado del grupo: los porteros del club entrenan mucho más rápido.',
  'La formación de los guardametas se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
  'La escuela de porteros del club se convierte en referencia: la formación de los guardametas roza el techo que el trabajo permite.',
  'Los reflejos se entrenan con método propio: la formación específica del portero rinde más.',
  'La colocación se convierte en ciencia: la formación específica del portero rinde mucho más.',
  'El juego aéreo se trabaja con volumen y criterio: la formación específica del portero roza su techo de rendimiento.',
  'El portero trabaja el balón en los pies: su formación del pase rinde más.',
  'La salida del balón se entrena como una faceta más: la formación del pase del portero rinde mucho más.',
  'Rutinas de concentración antes y durante el partido: el portero pierde menos forma con el desgaste.',
  'El partido se prepara con vídeo y ritual propio: la forma del portero se resiente mucho menos con el desgaste.',
  'La regularidad se convierte en oficio: el portero apenas pierde forma con el desgaste de la temporada.',
  // ----- Empleados F3.5 árbol: los árboles reales de la cantera -----
  // ramas nuevas
  'Método de formación de juveniles', 'Formación técnica juvenil', 'Formación física juvenil',
  'Adaptación posicional', 'Estructura de las inferiores', 'Modelo de formación de cantera',
  'Currículum técnico de cantera',
  // nodos nuevos (nombres)
  'Fundamentos de formación de juveniles', 'Sesiones individualizadas de perlas',
  'Planificación del desarrollo juvenil', 'Dirección de la formación juvenil',
  'Técnica individual juvenil', 'Perfeccionamiento técnico', 'Escuela de técnica juvenil',
  'Desarrollo físico juvenil', 'Potenciación física juvenil', 'Maduración física integral',
  'Adaptación posicional juvenil', 'Reconversión de demarcaciones',
  'Organización de categorías inferiores', 'Transiciones entre categorías',
  'Planificación de las inferiores', 'Dirección de la estructura juvenil',
  'Modelo de formación propio', 'Plan de formación del filial', 'Planificación de la cantera',
  'Dirección del modelo de cantera', 'Currículum técnico de la casa', 'Identidad técnica del filial',
  'Sello técnico de la cantera',
  // nodos nuevos (descripciones cortas del catálogo)
  'Método de trabajo con las perlas: los debutantes suben al primer equipo más formados.',
  'Trabajo individual con cada perla según su proyección: los debutantes suben mucho más formados.',
  'Cada juvenil tiene su hoja de ruta hacia el primer equipo: el debut llega con la formación casi completa.',
  'La escuela de juveniles del club se convierte en referencia: las perlas debutan en el techo de formación que el trabajo permite.',
  'El balón se trata con mimo a diario: la formación técnica de los jóvenes — pase, regate y tiro — rinde más.',
  'El detalle técnico se pule con repetición y criterio: la formación técnica de los jóvenes rinde mucho más.',
  'La técnica individual se convierte en seña de identidad: la formación técnica de los jóvenes roza su techo de rendimiento.',
  'El cuerpo del juvenil se forma sin atajos: la evolución física — velocidad, resistencia y fuerza — rinde más.',
  'La potencia y el motor se trabajan con medida: la evolución física de los jóvenes rinde mucho más.',
  'El juvenil llega al primer equipo con el cuerpo hecho: la evolución física roza su techo de rendimiento.',
  'Los jóvenes aprenden demarcaciones nuevas con criterio: la conversión posicional de los sub-21 rinde más.',
  'Las reconversiones se planifican como proyectos de formación: la conversión posicional de los sub-21 rinde mucho más.',
  'Las categorías inferiores funcionan como una sola escalera: los menores de 21 entrenan más rápido.',
  'El salto entre categorías no frena a nadie: los menores de 21 entrenan mucho más rápido.',
  'La estructura entera se planifica como una línea propia del club: la progresión sub-21 rinde al máximo.',
  'La estructura de las inferiores se convierte en referencia: la progresión sub-21 roza el techo que el trabajo permite.',
  'La cantera tiene un modelo de formación común: los juveniles del filial evolucionan más rápido.',
  'Cada etapa del filial tiene su plan de formación: los juveniles evolucionan mucho más rápido.',
  'El modelo se planifica como una línea propia del club: la evolución de los juveniles rinde al máximo.',
  'El modelo de cantera del club se convierte en referencia: la evolución de los juveniles roza el techo que el trabajo permite.',
  'El modelo de la casa mima el balón: el desarrollo técnico de los jóvenes — pase, regate y tiro — mejora.',
  'La técnica se convierte en identidad de la casa: el desarrollo técnico de los jóvenes mejora mucho más.',
  'El sello técnico de la cantera es referencia: el desarrollo técnico de los jóvenes roza su techo.',
  // ----- Empleados F2: pantalla-rejilla, submodales y confirmaciones -----
  'Ficha', 'Contratar', 'temporadas', 'Indemnización', 'Duración',
  'Las estrellas reflejan el aprendizaje acumulado en el árbol de su puesto',
  '{n} aprendizajes', '1 aprendizaje', 'último año de contrato', 'no renovará',
  'Mercado e informes', 'Recuperación física', 'Red de observación',
  'Dejan de rendir en el club', 'Sin efectos activos que perder',
  'Tiene una investigación en curso («{node}») que morirá con su salida: los {n} invertidos no se recuperan.',
  'Tiene una investigación en curso («{node}») que morirá con su salida; aún no se había invertido en ella.',
  'Sueldo nuevo', 'Tenías marcada la decisión de no renovar: firmar la deshace.',
  'Coste de la firma', 'Su especialidad ya rinde al fichar',
  '¿Despedir a {name}?', 'Confirmar renovación', 'Confirmar fichaje',
  'Puesto desconocido.', 'El puesto está vacante.', 'El puesto ya está ocupado.',
  'Tres profesionales libres esperan una llamada. La firma cuesta media año de contrato y el puesto no se puede cubrir dos veces.',
  // ----- Empleados F3.6 árbol: el árbol real del segundo entrenador -----
  // ramas nuevas
  'Inteligencia táctica',
  'Ataque organizado',
  'Organización defensiva',
  'Análisis del rival',
  'Desarrollo posicional',
  // nodos nuevos (nombres)
  'Fundamentos de inteligencia táctica',
  'Modelos de análisis de juego',
  'Lectura avanzada de estructuras',
  'Dirección de la inteligencia táctica',
  'Fundamentos de ataque organizado',
  'Progresión y ocupación de espacios',
  'Diseño ofensivo integral',
  'Fundamentos de organización defensiva',
  'Presión y coberturas coordinadas',
  'Dirección del bloque defensivo',
  'Fundamentos de análisis del rival',
  'Patrones y jugadores clave',
  'Adaptación al rival',
  'Fundamentos de desarrollo posicional',
  'Reconversión posicional avanzada',
  // nodos nuevos (descripciones cortas del catálogo)
  'El método de lectura del juego ordena el análisis: las propuestas del asesor ganan en profundidad.',
  'Estructuras, espacios y superioridades leídos con modelo propio: el asesor diagnostica con mucho más recorrido.',
  'Las estructuras y las distancias entre líneas se leen de un vistazo: el nivel de análisis del asesor roza el techo.',
  'El análisis del cuerpo técnico trabaja como una sola mente: la inteligencia táctica del asesor roza el techo que el estudio permite.',
  'La salida, la progresión y la ocupación del área se estudian con método: el asesor amplía su lectura ofensiva.',
  'La progresión y la ocupación del área se convierten en ciencia: el asesor lee el ataque con mucha más profundidad.',
  'El ataque del equipo se diseña como una obra completa: la lectura ofensiva del asesor roza su techo.',
  'El bloque, la presión y las coberturas se estudian con método: el asesor amplía su lectura defensiva.',
  'La presión tras pérdida y las coberturas se coordinan como un solo mecanismo: el asesor lee la defensa con mucha más profundidad.',
  'El bloque defensivo se mueve como una unidad: la lectura defensiva del asesor roza su techo.',
  'Los patrones del próximo rival se estudian con método: la valoración previa del equipo contrario afina.',
  'Los patrones y las referencias del rival no tienen secretos: la valoración previa afina mucho más.',
  'El plan se adapta al rival de cada semana: la valoración previa queda casi exacta.',
  'Las reconversiones de demarcación se leen con criterio: el asesor detecta antes los perfiles reconvertibles.',
  'Las reconversiones se planifican como proyectos del primer equipo: el asesor detecta los casos frontera con mucha más precisión.',
  // ----- Empleados F3.7 árbol: los árboles reales del preparador físico y el médico -----
  // ramas nuevas
  'Cargas y metodología', 'Capacidades físicas', 'Recuperación y forma',
  'Prevención médica', 'Cuerpo médico',
  // nodos nuevos (nombres)
  'Fundamentos de cargas', 'Periodización del esfuerzo', 'Dirección de la preparación física',
  'Trabajo de velocidad', 'Velocidad explosiva', 'Trabajo de fuerza', 'Fuerza máxima y potencia',
  'Trabajo de resistencia', 'Resistencia específica', 'Preparación física integral',
  'Fundamentos de recuperación atlética', 'Regeneración avanzada', 'Gestión integral de la fatiga',
  'Fundamentos de prevención médica', 'Vigilancia de cargas médicas', 'Cultura de la prevención',
  'Organización del servicio médico', 'Protocolos clínicos avanzados', 'Dirección del cuerpo médico',
  'Patología muscular', 'Medicina muscular avanzada',
  // nodos nuevos (descripciones cortas del catálogo)
  'Método para repartir el esfuerzo semanal: el trabajo de entrenamiento de la plantilla rinde más.',
  'El esfuerzo se planifica en ciclos sobre el calendario real: el rendimiento del entrenamiento sube de verdad.',
  'La preparación física gobierna el rendimiento del club: el entrenamiento roza el máximo que el oficio permite.',
  'Protocolos de velocidad con método: el trabajo de velocidad de la plantilla rinde más.',
  'Gestos explosivos medidos y progresados: el trabajo de velocidad rinde mucho más.',
  'Fuerza funcional aplicada al gesto futbolístico: el trabajo de fuerza de la plantilla rinde más.',
  'Cargas de fuerza dosificadas con precisión: el trabajo de fuerza rinde mucho más.',
  'Base aeróbica construida con método: el equipo mantiene mejor el esfuerzo en los partidos.',
  'Resistencia al esfuerzo repetido del fútbol real: el equipo aguanta mucho mejor el precio de los partidos.',
  'Las tres capacidades trabajadas como un solo sistema: velocidad, fuerza y resistencia rinden al máximo del oficio.',
  'Protocolos de descarga y regeneración del jugador sano: la forma se recupera más rápido entre partidos.',
  'Trabajo regenerativo individualizado por posición y edad: la forma vuelve mucho más rápido.',
  'La fatiga se mide y se gestiona como una ciencia: la plantilla llega fresca a casi todos los partidos.',
  'Vigilancia médica sistemática de la plantilla: el equipo se lesiona menos.',
  'Controles médicos periódicos con lectura de fatiga: muchas lesiones se cortan antes de nacer.',
  'La prevención es la doctrina del club entero: la probabilidad de lesión roza el mínimo que la medicina permite.',
  'Historiales, protocolos y coordinación del servicio: las bajas se gestionan mejor y recuperan antes.',
  'Protocolos de tratamiento homogéneos y medidos: la gestión médica de las bajas rinde mucho más.',
  'El servicio médico trabaja como un solo organismo: las bajas recuperan al máximo que la medicina general permite.',
  'Criterio clínico específico de la familia muscular, la más común de la enfermería: esas lesiones duran menos.',
  'Lectura fina de la fibra y del parte de carga: las lesiones musculares acortan de verdad su duración.',
  // ----- Empleados F3.8 árbol: dirección deportiva, economía, instalaciones y análisis de rivales -----
  // ramas nuevas
  'Mercado y fichajes', 'Control económico', 'Obras y proyectos', 'Estudio del adversario',
  // nodos nuevos (nombres)
  'Negociación de traspasos', 'Red de representantes', 'Dirección de mercado',
  'Ordenación del presupuesto', 'Eficiencia operativa', 'Dirección económica',
  'Gestión de proyectos', 'Ejecución de obras', 'Dirección de infraestructura',
  'Videoanálisis de partidos', 'Patrones y debilidades', 'Informe integral del rival',
  // nodos nuevos (descripciones cortas del catálogo)
  'La operación de mercado se prepara con método propio: los traspasos del club salen mejor de precio.',
  'Contactos vivos con representantes e intermediarios en todos los mercados: los traspasos salen mucho mejor de precio.',
  'La dirección deportiva gobierna el mercado entero del club: los precios de fichaje rozan el mejor cierre que el oficio permite.',
  'Las partidas del club se ordenan con método: la estructura cuesta menos cada semana.',
  'Los procesos del club se revisan y se simplifican: la estructura cuesta mucho menos cada semana.',
  'La economía del club se dirige como una sola pieza: el coste de la estructura roza el mínimo que el oficio permite.',
  'Los proyectos de obra se preparan partida a partida: las mejoras de las instalaciones cuestan menos.',
  'La ejecución se controla con plazos y certificaciones: las mejoras de las instalaciones cuestan mucho menos.',
  'La infraestructura del club se dirige como una línea propia: las obras rozan el mejor precio que el oficio permite.',
  'El adversario se estudia partido a partido en vídeo: el informe de debilidades afina la valoración previa del rival.',
  'Desmontar el sistema del adversario es el oficio: el informe de debilidades afina mucho más la valoración previa.',
  'El informe integral del adversario llega completo antes de cada partido: la valoración previa roza la exactitud que el estudio permite.',
  // ----- Empleados F4.1: el modal de empleado por pestañas -----
  // etiquetas de las pestañas («Historial» y «Contrato» reutilizan filas
  // inventariadas fuera del lote por misma acepción exacta — no se duplican)
  // y el aria-label del tablist
  'Resumen', 'Árboles', 'Investigación activa', 'Rasgos y talento', 'Sinergias',
  'Secciones de la ficha del empleado',
  // (los cuatro tooltips honestos de «entrega próxima» murieron en F4.3 al
  // cobrar vida las pestañas — eran copy de superficie en construcción, no
  // compat: las filas se retiraron del inventario y de i18n.js)
  // la nota de la invariante en la pestaña Investigación activa
  'Una sola investigación activa por profesional — termina o cancela la actual para empezar otra.',
  // ----- Empleados F4.2: el visor del árbol de aprendizajes (29 claves) -----
  'Diagrama del árbol de aprendizajes', 'Acercar', 'Alejar', 'Ajustar al ancho',
  'todos', 'aprendidos', 'en curso', 'disponibles', 'bloqueados', 'avanzados+',
  'aprendido', 'disponible', 'bloqueado', 'excluido',
  'fundamentos', 'intermedio', 'avanzado', 'experto', 'maestría',
  'requisito obligatorio', 'una de varias vías', 'Requisitos', 'al menos una de estas vías',
  'duración modulada por su afinidad con {attr}',
  'efecto real con este profesional: {pct}% — escala con su {attr} y su experiencia',
  'pulsa un nodo para ver su detalle',
  'al aprenderlo cierra las alternativas de su grupo excluyente',
  'resaltar por estado',
  'Ya investiga «{node}» — lleva {n} invertidos. Termina o cancela la actual para empezar otra.',
  // ----- Empleados F4.3: las cuatro pestañas restantes (35 claves) -----
  // Rasgos y talento: dato innato real + cierre honesto de la mecánica
  'Especialidad de origen', 'característica', 'valor · techo', 'afinidad',
  'El techo marca hasta dónde madura cada característica; la afinidad modula las semanas de las investigaciones afines (±25% como máximo).',
  'Experiencia', 'Profesionalidad',
  'La experiencia mejora la calidad de aplicación de sus aprendizajes; ambas alimentan su valoración profesional.',
  'Los rasgos de personalidad nombrados del diseño —aprendiz veloz, innovador, meticuloso— no existen hoy como mecánica: ningún profesional tiene rasgos con efectos propios más allá de lo que muestra esta ficha.',
  // Sinergias: estado honesto documentado del doc 04
  'La mecánica de sinergias no existe todavía en el juego: ningún efecto combinado se produce — ni dentro del aprendizaje de un profesional ni entre compañeros — y esta pestaña no simula ninguno.',
  'El catálogo de aprendizajes no declara hoy ninguna combinación sinérgica.',
  'El catálogo declara {n} combinaciones sinérgicas, pero ninguna mecánica las activa todavía.',
  'Cuando la mecánica exista, esta pestaña explicará qué combinación activa cada sinergia y qué efecto aporta — el diseño las recoge dentro del propio aprendizaje y entre profesionales.',
  // Historial: la cronología real de emp.history
  'entre temporadas',
  'Fichaje por el club · {n} temporadas de contrato',
  'Fichaje anterior al registro del club',
  'Renovación automática al expirar el contrato · {n} temporadas',
  'Renovación de contrato · {n} temporadas más',
  'Completó la investigación «{node}»',
  'Empezó a investigar «{node}»',
  'La investigación «{node}» se canceló al desaparecer del catálogo — el club devolvió los {n} invertidos',
  'Abandonó la investigación «{node}» — los {n} invertidos no se recuperaron',
  'Abandonó la investigación «{node}» antes de la primera cuota',
  'La investigación en curso se recondujo a «{node}» al actualizarse el catálogo',
  'Su experiencia anterior quedó reconocida en «{node}»',
  'Su experiencia anterior quedó reconocida en el sistema de aprendizaje',
  'Sin eventos registrados todavía — el historial se llena con lo que ocurre de verdad: fichajes, investigaciones y renovaciones.',
  // Contrato: la lectura de la verdad contractual
  'Renovación',
  'La renovación se negocia en su último año de contrato.',
  'Coste de despido hoy',
  'Media temporada de sueldo por temporada restante, con un mínimo de media.',
  'Al expirar el contrato el club renueva automáticamente por dos o tres temporadas, salvo decisión de no renovar.',
  'Jubilación prevista',
  'en {n} temporadas · a los {age} años',
  'Las decisiones —renovar, despedir— se toman al pie de esta ficha, siempre con su explicación previa antes de confirmar.',
  // ----- Empleados F4.4: el comparador titular↔candidato (9 claves) -----
  // («Coste de la firma», «Especialidad de origen», «Experiencia»,
  // «Profesionalidad», «Jubilación prevista» ya estaban inventariadas —
  // el comparador las reutiliza por misma acepción exacta)
  'Tarjetas', 'Comparación', 'Comparar con el mercado', 'En el puesto',
  'Conocimientos que faltan', 'Coste total del cambio', 'a los {age} años',
  'Fichar a un candidato exige despedir antes al titular del puesto (indemnización de {n} hoy): el coste total del cambio suma esa indemnización y la firma, y lo aprendido por el titular no se transfiere al sustituto.',
  'El encaje con el club y las sinergias con la plantilla técnica no existen hoy como mecánica: la comparación se decide en las dimensiones visibles.',
  // ----- Empleados F5.1: el entrenador de pase (37 claves) -----
  // («Organizador», «Técnica», «Táctica» y «Entrenamiento» reutilizan filas
  // ya inventariadas por misma acepción exacta — no se duplican)
  'Entrenador de pase',
  'Visión',
  'Pasador vertical',
  'Distribuidor largo',
  'Los centrocampistas mejoran más rápido su pase.',
  'Los mediapuntas y los delanteros mejoran más rápido su pase.',
  'Los defensas y los pivotes mejoran más rápido su pase.',
  'Método de enseñanza del pase',
  'Circulación y juego asociativo',
  'Salida y distribución',
  'Visión y pase vertical',
  'Pase corto',
  'Sesiones específicas de pase',
  'Planificación de la escuela de pase',
  'Dirección de la escuela de pase',
  'Primer toque y recepción',
  'Pase bajo presión',
  'Organizador de la circulación',
  'Seguridad en salida',
  'Pase largo y cambio de orientación',
  'Distribuidor largo desde atrás',
  'Visión y selección de pase',
  'Pase en profundidad y vertical',
  'Distribución creativa',
  'El toque corto se repite con corrección técnica: los jugadores de campo mejoran más rápido su pase.',
  'El pase se trabaja a diario separado por perfiles: los jugadores de campo mejoran mucho más rápido su pase.',
  'La enseñanza del pase se planifica como una línea propia del club: el entrenamiento del pase rinde al máximo.',
  'La escuela de pase del club se convierte en referencia: el entrenamiento del pase de los jugadores de campo roza su techo.',
  'Recepción orientada y primer toque limpio: los centrocampistas mejoran más rápido su pase.',
  'El balón sale limpio con el rival encima: los centrocampistas mejoran mucho más rápido su pase.',
  'Ritmo, circulación y combinaciones se coordinan como un sistema: los centrocampistas rozan el máximo rendimiento en el entrenamiento del pase.',
  'La salida del balón se construye sin regalarla: los defensas y los pivotes mejoran más rápido su pase.',
  'El pase largo y el cambio de orientación se entrenan con criterio: los defensas y los pivotes mejoran mucho más rápido su pase.',
  'La distribución desde atrás se convierte en oficio: los defensas y los pivotes rozan el máximo rendimiento en el entrenamiento del pase.',
  'La visión y la selección del mejor pase se entrenan con método: los mediapuntas y los delanteros mejoran más rápido su pase.',
  'El pase en profundidad y el vertical entre líneas se repiten con lectura: los mediapuntas y los delanteros mejoran mucho más rápido su pase.',
  'La distribución creativa se convierte en oficio: los mediapuntas y los delanteros rozan el máximo rendimiento en el entrenamiento del pase.',
  // ----- Empleados F5.2: el entrenador de entradas (37 claves) -----
  // («Táctica», «Técnica», «Visión» y «Entrenamiento» reutilizan filas
  // ya inventariadas por misma acepción exacta — no se duplican)
  'Entrenador de entradas',
  'Defensor posicional',
  'Defensor agresivo',
  'Especialista en anticipación',
  'Los defensas mejoran más rápido sus entradas.',
  'Los centrales y los pivotes mejoran más rápido sus entradas.',
  'Los pivotes y los mediocentros mejoran más rápido sus entradas.',
  'Método de enseñanza de las entradas',
  'Marcaje y coberturas',
  'Entrada y duelo físico',
  'Anticipación e interceptación',
  'Temporización y contención',
  'Sesiones específicas de entradas',
  'Planificación de la escuela de defensa individual',
  'Dirección de la escuela de defensa individual',
  'Marcaje individual',
  'Coberturas y ayudas',
  'Defensor posicional completo',
  'Entrada frontal',
  'Entrada lateral',
  'Dominio del duelo físico',
  'Anticipación',
  'Interceptación',
  'Maestro de la anticipación',
  'Saber cuándo entrar y cuándo aguantar se repite hasta que es oficio: los jugadores de campo mejoran más rápido sus entradas.',
  'La entrada se trabaja a diario separada por perfiles: los jugadores de campo mejoran mucho más rápido sus entradas.',
  'La enseñanza de las entradas se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
  'La escuela de defensa individual del club se convierte en referencia: el entrenamiento de las entradas de los jugadores de campo roza su techo.',
  'El marcaje individual se trabaja con criterio de zaga: los defensas mejoran más rápido sus entradas.',
  'Las coberturas y las ayudas se coordinan como una línea: los defensas mejoran mucho más rápido sus entradas.',
  'La contención, el marcaje y las coberturas se convierten en oficio: los defensas rozan el máximo rendimiento en el entrenamiento de las entradas.',
  'La entrada frontal se repite con el pie y el cuerpo bien puestos: los centrales y los pivotes mejoran más rápido sus entradas.',
  'La entrada lateral se entrena con el tiempo justo y sin regalar la falta: los centrales y los pivotes mejoran mucho más rápido sus entradas.',
  'El duelo físico se convierte en oficio: los centrales y los pivotes rozan el máximo rendimiento en el entrenamiento de las entradas.',
  'La lectura del pase rival y la salida al corte se entrenan a diario: los pivotes y los mediocentros mejoran más rápido sus entradas.',
  'La interceptación se repite con el cuerpo en la línea de pase: los pivotes y los mediocentros mejoran mucho más rápido sus entradas.',
  'El corte de líneas se convierte en oficio: los pivotes y los mediocentros rozan el máximo rendimiento en el entrenamiento de las entradas.',
  // ----- Empleados F5.3: el entrenador de remate (37 claves) -----
  // («Técnica», «Visión», «Táctica» y «Entrenamiento» reutilizan filas
  // ya inventariadas por misma acepción exacta — no se duplican)
  'Entrenador de remate',
  'Cazagoles',
  'Rematador aéreo',
  'Delantero de movimientos',
  'Los delanteros mejoran más rápido su remate.',
  'Los delanteros centro y los centrales mejoran más rápido su remate.',
  'Los extremos, los segundos delanteros y los mediapuntas mejoran más rápido su remate.',
  'Método de enseñanza del remate',
  'Finalización dentro del área',
  'Remate aéreo',
  'Desmarques y movimiento',
  'Finalización bajo presión',
  'Sesiones específicas de remate',
  'Planificación de la escuela de remate',
  'Dirección de la escuela de remate',
  'Remate a un toque',
  'Posicionamiento en el área',
  'Instinto y lectura del rebote',
  'Remate de cabeza',
  'Ataque del primer palo y segundo palo',
  'Sincronización con centros y pases',
  'Desmarques de finalización',
  'Finalización en carrera',
  'Remates en ángulos cerrados',
  'Rematar con el defensor encima se repite hasta que es oficio: los jugadores de campo mejoran más rápido su remate.',
  'El remate se trabaja a diario separado por perfiles: los jugadores de campo mejoran mucho más rápido su remate.',
  'La enseñanza del remate se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
  'La escuela de remate del club se convierte en referencia: el entrenamiento del remate de los jugadores de campo roza su techo.',
  'El remate a un toque se repite sin dejar que el balón se enfríe: los delanteros mejoran más rápido su remate.',
  'La colocación en el área se trabaja hasta que el rematador está donde cae el balón: los delanteros mejoran mucho más rápido su remate.',
  'El instinto y la lectura del rebote se convierten en oficio: los delanteros rozan el máximo rendimiento en el entrenamiento del remate.',
  'El cabezazo se repite con el cuello y el tiempo bien puestos: los delanteros centro y los centrales mejoran más rápido su remate.',
  'El ataque del primer palo y del segundo se coordina con el centro: los delanteros centro y los centrales mejoran mucho más rápido su remate.',
  'La sincronización con los centros se convierte en oficio: los delanteros centro y los centrales rozan el máximo rendimiento en el entrenamiento del remate.',
  'El desmarque de finalización se trabaja con el tiempo del pase: los extremos, los segundos delanteros y los mediapuntas mejoran más rápido su remate.',
  'Rematar en carrera sin acomodar el balón se repite hasta que sale solo: los extremos, los segundos delanteros y los mediapuntas mejoran mucho más rápido su remate.',
  'El remate en ángulos cerrados se convierte en oficio: los extremos, los segundos delanteros y los mediapuntas rozan el máximo rendimiento en el entrenamiento del remate.',
  // ----- Empleados F5.4: el entrenador de regate (37 claves) -----
  // («Técnica», «Táctica», «Visión» y «Entrenamiento» reutilizan filas
  // ya inventariadas por misma acepción exacta — no se duplican)
  'Entrenador de regate',
  'Extremo desequilibrante',
  'Conductor interior',
  'Especialista en espacios reducidos',
  'Los extremos y los segundos delanteros mejoran más rápido su regate.',
  'Los mediocentros, los interiores y los pivotes mejoran más rápido su regate.',
  'Los mediapuntas, los segundos delanteros y los delanteros centro mejoran más rápido su regate.',
  'Método de enseñanza del regate',
  'Uno contra uno y desborde',
  'Conducción interior',
  'Espacios reducidos',
  'Control orientado',
  'Sesiones específicas de regate',
  'Planificación de la escuela de regate',
  'Dirección de la escuela de regate',
  'Fintas y cambios de ritmo',
  'Uno contra uno',
  'Desborde exterior',
  'Protección del balón',
  'Salida de presión con conducción',
  'Regate en transición',
  'Regate corto',
  'Cambios de dirección',
  'Creatividad individual',
  'Recibir orientado hacia el siguiente gesto se repite hasta que es oficio: los jugadores de campo mejoran más rápido su regate.',
  'El regate se trabaja a diario separado por perfiles: los jugadores de campo mejoran mucho más rápido su regate.',
  'La enseñanza del regate se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
  'La escuela de regate del club se convierte en referencia: el entrenamiento del regate de los jugadores de campo roza su techo.',
  'La finta y el cambio de ritmo se repiten hasta que el defensor llega tarde: los extremos y los segundos delanteros mejoran más rápido su regate.',
  'El uno contra uno se entrena con el defensor delante y campo por delante: los extremos y los segundos delanteros mejoran mucho más rápido su regate.',
  'El desborde exterior se convierte en oficio: los extremos y los segundos delanteros rozan el máximo rendimiento en el entrenamiento del regate.',
  'El balón se protege con el cuerpo antes de conducir: los mediocentros, los interiores y los pivotes mejoran más rápido su regate.',
  'Salir de la presión conduciendo se repite con un rival encima: los mediocentros, los interiores y los pivotes mejoran mucho más rápido su regate.',
  'La conducción en transición se convierte en oficio: los mediocentros, los interiores y los pivotes rozan el máximo rendimiento en el entrenamiento del regate.',
  'El regate corto se trabaja en espacios del tamaño del área: los mediapuntas, los segundos delanteros y los delanteros centro mejoran más rápido su regate.',
  'El cambio de dirección en corto se repite hasta salir del cerco: los mediapuntas, los segundos delanteros y los delanteros centro mejoran mucho más rápido su regate.',
  'La creatividad individual se convierte en oficio: los mediapuntas, los segundos delanteros y los delanteros centro rozan el máximo rendimiento en el entrenamiento del regate.',
  // ----- Empleados F5.5: el entrenador de tiro (37 claves) -----
  // («Técnica», «Visión», «Entrenamiento» y «Fuerza» reutilizan filas ya
  // inventariadas por misma acepción exacta; «Penaltis» reutiliza la fila
  // de la UI de lanzadores — se verifica en el lote igualmente porque es
  // clave de contenido del árbol — así que las filas NUEVAS en i18n.js
  // son 36 y las entradas del lote 37)
  'Entrenador de tiro',
  'Especialista en larga distancia',
  'Especialista en precisión',
  'Especialista en balón parado',
  'Los mediocentros, los interiores y los mediapuntas mejoran más rápido su tiro.',
  'Los extremos, los segundos delanteros y los delanteros centro mejoran más rápido su tiro.',
  'Los lanzadores designados de faltas y penaltis mejoran más rápido su tiro.',
  'Método de enseñanza del tiro',
  'Larga distancia',
  'Precisión de golpeo',
  'Balón parado',
  'Técnica de golpeo',
  'Sesiones específicas de tiro',
  'Planificación de la escuela de tiro',
  'Dirección de la escuela de tiro',
  'Potencia de golpeo',
  'Disparo lejano',
  'Golpeo de primeras',
  'Disparo colocado',
  'Disparo bajo presión',
  'Ambas piernas',
  'Efecto y trayectorias',
  'Faltas directas',
  'Penaltis',
  'El golpeo limpio se repite hasta que es oficio: los jugadores de campo mejoran más rápido su tiro.',
  'El tiro se trabaja a diario separado por perfiles: los jugadores de campo mejoran mucho más rápido su tiro.',
  'La enseñanza del tiro se planifica como una línea propia del club: su entrenamiento rinde al máximo.',
  'La escuela de tiro del club se convierte en referencia: el entrenamiento del tiro de los jugadores de campo roza su techo.',
  'El golpeo potente se trabaja con la pierna cargada: los mediocentros, los interiores y los mediapuntas mejoran más rápido su tiro.',
  'El disparo desde fuera del área se repite hasta que el portero no llega: los mediocentros, los interiores y los mediapuntas mejoran mucho más rápido su tiro.',
  'El golpeo de primeras desde la frontal se convierte en oficio: los mediocentros, los interiores y los mediapuntas rozan el máximo rendimiento en el entrenamiento del tiro.',
  'La colocación se trabaja buscando la escuadra lejos del portero: los extremos, los segundos delanteros y los delanteros centro mejoran más rápido su tiro.',
  'Colocar el disparo con un rival encima se repite hasta que sale solo: los extremos, los segundos delanteros y los delanteros centro mejoran mucho más rápido su tiro.',
  'El golpeo con las dos piernas se convierte en oficio: los extremos, los segundos delanteros y los delanteros centro rozan el máximo rendimiento en el entrenamiento del tiro.',
  'La rosca y la trayectoria del golpeo franco se repiten contra el maniquí: los lanzadores designados mejoran más rápido su tiro.',
  'La falta directa se entrena con barrera y portero hasta clavarla: los lanzadores designados mejoran mucho más rápido su tiro.',
  'El penalti se ensaya como un gesto automático bajo presión: los lanzadores designados rozan el máximo rendimiento en el entrenamiento del tiro.',
  // ----- Empleados F5.6: el psicólogo deportivo (39 claves) -----
  // («Observación» y «Motivación» reutilizan filas ya inventariadas del
  // segundo por misma acepción exacta —la capacidad es la misma en los
  // dos oficios—, así que no se duplican en el lote; las filas NUEVAS
  // en i18n.js y las entradas del lote son las mismas 39)
  'Psicólogo deportivo',
  'Comunicación',
  'Empatía',
  'Especialista en resiliencia',
  'Especialista en cohesión grupal',
  'Especialista en presión competitiva',
  'Las derrotas hunden menos la moral del vestuario.',
  'Los que juegan poco no se desconectan del grupo: mantienen mejor la moral.',
  'Las críticas y los errores propios hunden menos la moral individual.',
  'Método de intervención psicológica',
  'Resiliencia',
  'Cohesión grupal',
  'Presión competitiva',
  'Entrevistas individuales',
  'Planes de apoyo',
  'Programa de bienestar del vestuario',
  'Dirección del área de psicología',
  'Recuperación emocional',
  'Malas rachas',
  'Gestión de la eliminación',
  'Integración',
  'Convivencia',
  'Unidad de grupo',
  'Gestión del error',
  'Presión externa',
  'Partidos decisivos',
  'La entrevista individual es la herramienta de cada semana: los jugadores con la moral por debajo de su equilibrio la recuperan más rápido.',
  'Cada jugador hundido recibe su plan de apoyo propio: la moral por debajo del equilibrio se recupera mucho más rápido semana a semana.',
  'El bienestar del vestuario se programa como una línea propia del club: la recuperación de la moral rinde al máximo.',
  'El área de psicología del club se convierte en referencia: la recuperación anímica de los jugadores roza su techo.',
  'El trabajo emocional empieza el día después del partido: las derrotas hunden menos la moral del vestuario.',
  'La mala racha se trabaja como un estado y no como un destino: las derrotas hunden mucho menos la moral del vestuario.',
  'La eliminación y la derrota grande se digieren con protocolo propio: la moral del vestuario roza su máxima entereza ante la derrota.',
  'El que llega y el que apenas juega se sienten parte del grupo: los no titulares mantienen mejor la moral.',
  'La convivencia se trabaja como parte del rendimiento: los no titulares mantienen mucho mejor la moral.',
  'El vestuario es uno solo juegue quien juegue: los no titulares rozan la integración plena y apenas pierden moral por su desconexión.',
  'El error se trabaja como parte del juego: las malas notas y los fallos propios hunden menos la moral individual.',
  'La presión de fuera se entrena como se entrena el físico: las críticas hunden mucho menos la moral individual.',
  'La personalidad competitiva se completa para los partidos decisivos: las críticas y los errores apenas hunden la moral individual.',
  // ----- Empleados F5.7: el asistente del mánager, la plaza de consejo (88 claves) -----
  // («Masa salarial», «Observación», «Análisis», «Comunicación» y «Planificación»
  // reutilizan filas ya inventariadas por misma acepción exacta — no se duplican)
  'Asistente',
  'Gestor de vestuario',
  'Analista global',
  'Consejero económico',
  'Especialista en relaciones humanas',
  'Planificador de temporada',
  'Gestor de crisis',
  'Detecta el malestar del vestuario y la pérdida de protagonismo antes de que estallen.',
  'Cruza los números de la plantilla: profundidad por demarcación, minutos y contratos.',
  'Vigila el pulso del gasto salarial frente a los ingresos recurrentes del club.',
  'Lleva al día los contratos del propio cuerpo técnico y avisa antes de que el verano decida solo.',
  'Lee el calendario por delante: las semanas que concentran partidos exigentes con la plantilla desgastada.',
  'Detecta la espiral de resultados y moral antes de que la crisis se declare.',
  'Método de consejo',
  'Gestión del vestuario',
  'Análisis global de la plantilla',
  'Consejo económico',
  'Relaciones humanas',
  'Planificación de temporada',
  'Gestión de crisis',
  'Cuaderno del club',
  'Cruces de departamentos',
  'Informe semanal del club',
  'Dirección del gabinete',
  'El oficio empieza por apuntarlo todo: el consejo semanal cruza la cantera con la plantilla y el mánager recibe hasta dos avisos ordenados por relevancia.',
  'La información de plantilla, economía, cantera y cuerpo técnico se cruza en un solo informe: la lectura de la cantera gana finura.',
  'El informe del club se convierte en costumbre: el mánager recibe hasta tres avisos por semana y la cantera se lee con la máxima antelación.',
  'El gabinete del mánager rinde como una dirección propia: la inteligencia del club roza su techo y nada relevante se queda fuera.',
  'Lectura del vestuario',
  'Pulsos del grupo',
  'El vestuario se lee cada semana: la moral hundida de la plantilla y la desconexión de los importantes llegan al informe del mánager.',
  'El grupo se mide en pulso y no en ruido: la pérdida de protagonismo se detecta semanas antes y la moral se lee con más finura. Compromete la vía del vestuario frente al análisis global.',
  'El vestuario deja de tener rincones oscuros: el malestar y la desconexión llegan al mánager en cuanto asoman, con la máxima antelación.',
  'Fondos de plantilla',
  'Mapa de minutos',
  'Diseño de plantilla',
  'La plantilla se mide contra el sistema de juego: las demarcaciones que no pueden completar el once con sanos saltan al informe.',
  'Los minutos se cruzan con los contratos: los importantes que apenas juegan con la renovación cerca llegan al mánager con antelación. Compromete la vía del análisis global frente a la gestión del vestuario.',
  'La lectura de la plantilla roza su techo: ninguna demarcación se queda sin recambio ni ningún contrato se cruza con la grada sin que el mánager lo sepa a tiempo.',
  'Cuentas del club',
  'Vigilancia presupuestaria',
  'El gasto salarial se vigila contra los ingresos recurrentes del club: cuando la brecha de crecimiento se abre, llega al informe.',
  'La masa salarial se sigue semana a semana: la brecha contra los ingresos recurrentes se detecta con márgenes de crecimiento menores. Compromete la vía económica frente a las relaciones humanas.',
  'La vigilancia económica roza su techo: cualquier desajuste entre salarios e ingresos llega al mánager en cuanto empieza a abrirse.',
  'Contratos del cuerpo técnico',
  'Gestión de personas',
  'Consejo de personas',
  'Los contratos de los propios empleados entran en la agenda: el que termina esta temporada sin decisión tomada llega al informe antes de que el verano decida solo.',
  'Las personas del club se llevan al día: las renovaciones pendientes del cuerpo técnico se avisan con una temporada de antelación. Compromete la vía de las relaciones humanas frente al consejo económico.',
  'El cuidado de las personas del club roza su techo: ningún contrato del cuerpo técnico se acerca a su fin sin aviso temprano.',
  'Lectura del calendario',
  'Cargas y prioridades',
  'Plan de temporada',
  'El calendario se lee por delante: las semanas que concentran partidos exigentes contra rivales fuertes llegan al informe antes de que aprieten.',
  'La exigencia se mide con más finura: los tramos comprometidos del calendario se detectan antes y el consejo de rotaciones llega a tiempo. Compromete la vía de la planificación frente a la gestión de crisis.',
  'La temporada se planifica como una hoja de ruta viva: ningún tramo exigente pilla al club desprevenido.',
  'Señales de alarma',
  'Lectura de la espiral',
  'Gestión de la crisis',
  'La crisis se huele antes de declararse: cuando los resultados sin victoria y la moral del vestuario empiezan a alimentarse en espiral, la alarma llega al mánager.',
  'La espiral se lee en sus primeras vueltas: menos daño anímico basta para que la alarma llegue antes de que el club la sufra. Compromete la vía de la crisis frente a la planificación de temporada.',
  'La gestión de crisis roza su techo: la dinámica peligrosa se detecta en cuanto se forma, antes de que la espiral se declare.',
  'Hecho: {n} jugadores tienen la moral claramente baja — el vestuario empieza a resentirse.',
  'Inferencia: {name} ha perdido protagonismo esta temporada siendo de los importantes — el vestuario lo nota aunque no lo diga.',
  'Inferencia: {n} futbolistas importantes han perdido protagonismo esta temporada — el vestuario lo nota aunque no lo diga.',
  'Advertencia: no hay suficientes {pos} sanos para completar el once — la demarcación está al descubierto ya.',
  'Advertencia: la demarcación de {pos} se queda sin recambio sano — una sola baja la deja al descubierto.',
  'Inferencia: {name} apenas está jugando y su contrato entra pronto en revisión — el malestar y el compromiso se cruzan.',
  'Inferencia: {n} jugadores importantes apenas están jugando y su contrato entra pronto en revisión — el malestar y el compromiso se cruzan.',
  'Advertencia: la masa salarial crece un {x}% en las últimas semanas y los ingresos recurrentes un {y}% — la brecha se abre.',
  'Advertencia: el contrato de {name} ({role}) termina esta temporada y no se ha decidido su renovación — si llega el verano sin decisión, el club renueva en automático con el sueldo revaluado.',
  'Advertencia: el contrato de {name} ({role}) entra en su último año la próxima temporada — conviene pensar su renovación con tiempo.',
  'Advertencia: las próximas semanas concentran {n} partidos exigentes — conviene revisar la rotación y el orden de prioridades.',
  'Inferencia: los resultados y la moral del vestuario se están alimentando en espiral — la crisis se declara sola si no cambia la dinámica.',
  'Hecho: {name} brilla en el filial justo en la demarcación con menos fondo de la plantilla — puede ser solución y no solo futuro.',
  'Informe de la semana',
  'el primer informe llegará al pasar la próxima jornada',
  'sin avisos esta semana — el club está en orden',
  'hecho',
  'inferencia',
  'advertencia',
  'en el diario',
  'solo en el informe',
  'excluido por la especialización elegida',
  'porteros',
  'defensas',
  'centrocampistas',
  'delanteros',
];
const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
for (const k of LOTE) {
  if (!i18nSrc.includes('"' + k.replace(/"/g, '\\"') + '": [')) throw new Error('falta la fila del lote en i18n.js: ' + k);
}

/* Plantillas con huecos: se resuelven interpoladas para verificar que los
   parámetros llegan y los roles '@' flexionan (la resolución directa de la
   clave sola no ejercita la interpolación). */
const PLANTILLAS = {
  'se jubila en {n} temporadas': { n: 3 },
  '{n} cerca de jubilarse': { n: 2 },
  'Indemnización: {role}': { role: '@Jefe de ojeadores' },
  '{name} deja de ser el {role} del club tras su despido. La indemnización asciende a {n} millones.': { name: 'X', role: '@Director de cantera', n: 12 },
  'Fichaje de empleado: {role}': { role: '@Responsable de instalaciones' },
  '{name} es el nuevo {role} del club. Firma por {y} temporadas.': { name: 'X', role: '@Jefe de ojeadores', y: 3 },
  '{name} se retira del fútbol y deja vacante el puesto de {role}. Toca buscar sustituto.': { name: 'X', role: '@Director de cantera' },
  '{name} ({role}) se jubila al final de la próxima temporada. Hay que planificar la sucesión ya.': { name: 'X', role: '@Jefe de ojeadores' },
  '{name} ({role}) tiene previsto jubilarse en {y} temporadas.': { name: 'X', role: '@Director de cantera', y: 4 },
  '{n} semanas': { n: 4 },
  '{n} semanas restantes': { n: 2 },
  'requiere nivel {n}': { n: 7 },
  'Formación: {course}': { course: '@Formación de élite' },
  '{name} se inscribe en el curso «{course}». El club paga {n} millones por su formación.': { name: 'X', course: '@Investigación básica', n: 6 },
  '{name} ha completado el curso «{course}». Lo aprendido ya rinde en su trabajo diario.': { name: 'X', course: '@Dirección deportiva' },
  '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.': { name: 'X', u: 'Y', club: 'Z', n: 1.5 },
  'Potencial {n}': { n: '≈82' },
  /* investigación del árbol (F1.3): progreso, requisitos con nodo '@'
     flexionado, armado de cancelación, noticias y asientos */
  'semana {x} de {y}': { x: 2, y: 5 },
  '{n} invertidos': { n: '4,4' },
  'requiere {name}': { name: '@Fundamentos de mercado' },
  'requiere uno de: {lista}': { lista: 'A / B' },
  '¿Seguro? Se pierden los {n} invertidos — pulsa otra vez': { n: '4,4' },
  '{name} comienza a investigar «{node}». El club destina {n} millones por semana a su formación.': { name: 'X', node: '@Fundamentos de mercado', n: 2.2 },
  '{name} abandona la investigación «{node}». Lo invertido ({n} millones) no se recupera.': { name: 'X', node: '@Fundamentos de mercado', n: 4.4 },
  'La investigación «{node}» de {name} se pausa por falta de fondos. El club no puede pagar la cuota semanal.': { name: 'X', node: '@Fundamentos de mercado' },
  'La investigación «{node}» de {name} se reanuda tras la pausa por falta de fondos.': { name: 'X', node: '@Fundamentos de mercado' },
  '{name} ha completado la investigación «{node}». Lo aprendido ya rinde en su trabajo diario.': { name: 'X', node: '@Fundamentos de observación' },
  'Investigación: {node}': { node: '@Fundamentos de recuperación' },
  'Compensación de formación: {name}': { name: 'X' },
  'Compensación de investigación: {name}': { name: 'X' },
  /* consejo del asistente (F5.7): las plantillas de aviso con sus huecos —
     la demarcación llega como referencia '@' flexionada igual que el rol */
  'Hecho: {n} jugadores tienen la moral claramente baja — el vestuario empieza a resentirse.': { n: 3 },
  'Inferencia: {name} ha perdido protagonismo esta temporada siendo de los importantes — el vestuario lo nota aunque no lo diga.': { name: 'X' },
  'Inferencia: {n} futbolistas importantes han perdido protagonismo esta temporada — el vestuario lo nota aunque no lo diga.': { n: 2 },
  'Advertencia: no hay suficientes {pos} sanos para completar el once — la demarcación está al descubierto ya.': { pos: '@defensas' },
  'Advertencia: la demarcación de {pos} se queda sin recambio sano — una sola baja la deja al descubierto.': { pos: '@centrocampistas' },
  'Inferencia: {name} apenas está jugando y su contrato entra pronto en revisión — el malestar y el compromiso se cruzan.': { name: 'X' },
  'Inferencia: {n} jugadores importantes apenas están jugando y su contrato entra pronto en revisión — el malestar y el compromiso se cruzan.': { n: 2 },
  'Advertencia: la masa salarial crece un {x}% en las últimas semanas y los ingresos recurrentes un {y}% — la brecha se abre.': { x: 18, y: 2 },
  'Advertencia: el contrato de {name} ({role}) termina esta temporada y no se ha decidido su renovación — si llega el verano sin decisión, el club renueva en automático con el sueldo revaluado.': { name: 'X', role: '@Secretario técnico' },
  'Advertencia: el contrato de {name} ({role}) entra en su último año la próxima temporada — conviene pensar su renovación con tiempo.': { name: 'X', role: '@Secretario técnico' },
  'Advertencia: las próximas semanas concentran {n} partidos exigentes — conviene revisar la rotación y el orden de prioridades.': { n: 3 },
  'Hecho: {name} brilla en el filial justo en la demarcación con menos fondo de la plantilla — puede ser solución y no solo futuro.': { name: 'X' },
  /* muerte documentada de la investigación (F1.5): con pérdida económica
     y sin inversión aún — ambas interpoladas con el nodo '@' flexionado */
  'La investigación «{node}» de {name} muere con su salida del club: los {n} millones invertidos no se recuperan.': { name: 'X', node: '@Fundamentos de mercado', n: 6.6 },
  'La investigación «{node}» de {name} muere con su salida del club; aún no se había invertido en ella.': { name: 'X', node: '@Rastreo de desconocidos' },
  /* la lesión evitada por el trabajo preventivo (F3.3): interpolada con
     el nombre del jugador en los 7 idiomas */
  'El trabajo preventivo detecta a tiempo las molestias de {p}: no pasará de un susto.': { p: 'X' },
  /* confirmaciones previas de la rejilla (F2): contador de aprendizajes y
     la muerte de la investigación anunciada ANTES de confirmar el despido */
  '{n} aprendizajes': { n: 3 },
  'Tiene una investigación en curso («{node}») que morirá con su salida: los {n} invertidos no se recuperan.': { node: '@Fundamentos de mercado', n: '4,4' },
  'Tiene una investigación en curso («{node}») que morirá con su salida; aún no se había invertido en ella.': { node: '@Rastreo de desconocidos' },
  /* historial del profesional (F4.3): la cronología interpolada con el
     nodo '@' flexionado, los importes y los años de contrato — fichaje,
     renovaciones, investigaciones y migraciones de saves legados */
  'Fichaje por el club · {n} temporadas de contrato': { n: 3 },
  'Renovación automática al expirar el contrato · {n} temporadas': { n: 2 },
  'Renovación de contrato · {n} temporadas más': { n: 3 },
  'Completó la investigación «{node}»': { node: '@Fundamentos de mercado' },
  'Empezó a investigar «{node}»': { node: '@Fundamentos de mercado' },
  'La investigación «{node}» se canceló al desaparecer del catálogo — el club devolvió los {n} invertidos': { node: '@Fundamentos de observación', n: '2,2' },
  'Abandonó la investigación «{node}» — los {n} invertidos no se recuperaron': { node: '@Fundamentos de mercado', n: '4,4' },
  'Abandonó la investigación «{node}» antes de la primera cuota': { node: '@Rastreo de desconocidos' },
  'La investigación en curso se recondujo a «{node}» al actualizarse el catálogo': { node: '@Fundamentos de mercado' },
  'Su experiencia anterior quedó reconocida en «{node}»': { node: '@Fundamentos de observación' },
  'en {n} temporadas · a los {age} años': { n: 4, age: 58 },
  'El catálogo declara {n} combinaciones sinérgicas, pero ninguna mecánica las activa todavía.': { n: 2 },
  /* el comparador (F4.4): la jubilación suelta de la tabla y la nota de
     la vía real en puesto ocupado con la indemnización interpolada */
  'a los {age} años': { age: 58 },
  'Fichar a un candidato exige despedir antes al titular del puesto (indemnización de {n} hoy): el coste total del cambio suma esa indemnización y la firma, y lo aprendido por el titular no se transfiere al sustituto.': { n: '1.006,4' },
};

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForFunction(() => !document.querySelector('.pb-busy'), { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const boot = await page.evaluate(() => ({ booted: PCF.packboot.booted(), season: PCF.DATA.season }));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);

/* Estado determinista para los positivos, re-aplicado en cada idioma porque
   el despido/fichaje del recorrido regenera al preparador: un empleado al
   borde de la jubilación (el aviso existe de verdad) y el seguimiento
   clínico del médico entre sus tres fuertes (el homónimo es visible). */
const forzarEstado = () => page.evaluate(() => {
  const st = PCF.league.state.staff2;
  if (st.preparador) st.preparador.age = st.preparador.retireAt - 1;
  if (st.medico && st.medico.attrs.seguimiento) st.medico.attrs.seguimiento.v = 99;
});
await forzarEstado();
/* F1.3: una investigación en curso durante todo el recorrido — la ficha
   muestra el progreso traducido (semana x de y, cuota, invertidos) y los
   nodos disponibles/bloqueados en cada idioma. No se juegan jornadas en
   este harness: la investigación no avanza ni termina. */
await page.evaluate(() => PCF.league.startResearch('secretario', 'sec.mercado.fundamentos'));
/* F3.1 árbol: el secretario trae aprendido «Gestión de contratos» (fundamentos
   sin requisitos de la rama nueva — estado coherente, pudo ser su primera
   investigación). El chip se lee en su ficha y la rama «Contratos y
   renovaciones» en la tarjeta de la rejilla, en el idioma de cada pasada:
   son los positivos vivos del árbol nuevo. */
await page.evaluate(() => {
  const emp = PCF.league.state.staff2.secretario;
  if (emp && !emp.knowledge.includes('sec.contratos.gestion')) emp.knowledge.push('sec.contratos.gestion');
});

/* F3.1: el entrenador de porteros contratado una vez con especialidad
   determinista — su ficha ejercita en pantalla los positivos de la hornada
   (rol, características, especialidad con descripción y curso nuevo), y los
   otros tres puestos quedan sin crear con el literal de la bolsa visible. */
await page.evaluate(() => {
  PCF.league.hireStaff('porteros', 0);
  const emp = PCF.league.state.staff2.porteros;
  if (emp) emp.spec = 'reflejos';
});

/* F3.2: el fisioterapeuta contratado con especialidad y attr fuerte
   deterministas — su ficha ejercita los positivos del cuerpo médico (rol,
   característica nueva, nombre y descripción de la especialidad, curso
   nuevo) y su tarjeta aparece en la enfermería junto a la nota nueva. */
await page.evaluate(() => {
  PCF.league.hireStaff('fisioterapeuta', 0);
  const emp = PCF.league.state.staff2.fisioterapeuta;
  if (emp) {
    emp.spec = 'articular';
    emp.attrs.rehabilitacion.v = 99;
  }
});

/* F3.3 árbol: el especialista en rehabilitación contratado con especialidad
   y attr deterministas — su ficha ejercita el rol, la característica propia
   y la RAMA COMPARTIDA del árbol (la entrada con su nombre y descripción
   traducidos se lee en la ficha, en el idioma de cada pasada). */
await page.evaluate(() => {
  PCF.league.hireStaff('rehabilitador', 0);
  const emp = PCF.league.state.staff2.rehabilitador;
  if (emp) {
    emp.spec = 'graves';
    if (emp.attrs.recuperacion_funcional) emp.attrs.recuperacion_funcional.v = 99;
  }
});

/* F3.3: el ojeador nacional contratado con especialidad y attr fuerte
   deterministas — su ficha ejercita los positivos del scouting nacional
   (rol, características nuevas, nombre y descripción de la especialidad
   de inferiores y sus cursos nuevos en la ficha). */
await page.evaluate(() => {
  PCF.league.hireStaff('oj_nacional', 0);
  const emp = PCF.league.state.staff2.oj_nacional;
  if (emp) {
    emp.spec = 'inferiores';
    emp.attrs.deteccion.v = 99;
  }
});

/* F3.4: el ojeador internacional contratado con especialidad europa y attr
   deterministas — su ficha ejercita los positivos del scouting internacional
   (rol, característica nueva, nombre de la especialidad de región reutilizando
   la fila geográfica, descripción del efecto y sus cursos nuevos). */
await page.evaluate(() => {
  PCF.league.hireStaff('oj_internacional', 0);
  const emp = PCF.league.state.staff2.oj_internacional;
  if (emp) {
    emp.spec = 'europa';
    emp.attrs.conocimiento_int.v = 99;
  }
});

/* F3.5: el ojeador juvenil contratado con especialidad tecnica y attr
   deterministas — su ficha ejercita los positivos del scouting juvenil
   (rol, característica nueva, nombre y descripción de la especialidad de
   proyección de mercado y su curso nuevo en la ficha). */
await page.evaluate(() => {
  PCF.league.hireStaff('oj_juvenil', 0);
  const emp = PCF.league.state.staff2.oj_juvenil;
  if (emp) {
    emp.spec = 'tecnica';
    emp.attrs.proyeccion.v = 99;
  }
});

/* F3.8: el analista táctico contratado con attr determinista — su única
   especie es rivales por construcción del puesto. Su ficha ejercita la
   entrada del árbol del estudio del adversario (videoanálisis con su
   descripción traducida) y las fichas de dirección deportiva, financiero
   e instalaciones ejercitan las suyas: las cuatro plazas que cerraban el
   inventario de la matriz C-ANX tienen árbol propio traducido. */
await page.evaluate(() => {
  PCF.league.hireStaff('analista', 0);
  const emp = PCF.league.state.staff2.analista;
  if (emp && emp.attrs.debilidades) emp.attrs.debilidades.v = 99;
});

/* F5.1: el entrenador de pase contratado con especie y attr deterministas —
   su ficha ejercita el rol, la característica Visión que estrena el puesto,
   el efecto real de la especie organizador y el árbol técnico traducido.
   La cirugía fija también el ancla coherente de su especie: la identidad y
   el conocimiento de origen cuentan el mismo profesional. */
await page.evaluate(() => {
  PCF.league.hireStaff('entrenador_pase', 0);
  const emp = PCF.league.state.staff2.entrenador_pase;
  if (emp) {
    emp.spec = 'organizador';
    emp.knowledge = ['legacy.entrenador_pase.organizador'];
    if (emp.attrs.tecnica) emp.attrs.tecnica.v = 99;
    if (emp.attrs.vision) emp.attrs.vision.v = 92;
  }
});

/* F5.2: el entrenador de entradas contratado con especie y attr
   deterministas — su ficha ejercita el rol, la característica Táctica de
   la especie posicional, el efecto real por perfil y el árbol técnico
   traducido. La cirugía fija también el ancla coherente de su especie. */
await page.evaluate(() => {
  PCF.league.hireStaff('entrenador_entradas', 0);
  const emp = PCF.league.state.staff2.entrenador_entradas;
  if (emp) {
    emp.spec = 'posicional';
    emp.knowledge = ['legacy.entrenador_entradas.posicional'];
    if (emp.attrs.tactica) emp.attrs.tactica.v = 99;
    if (emp.attrs.tecnica) emp.attrs.tecnica.v = 92;
  }
});

/* F5.3: el entrenador de remate contratado con especie y attr
   deterministas — su ficha ejercita el rol, la característica Visión de
   la especie cazagoles, el efecto real por perfil y el árbol técnico
   traducido. La cirugía fija también el ancla coherente de su especie. */
await page.evaluate(() => {
  PCF.league.hireStaff('entrenador_remate', 0);
  const emp = PCF.league.state.staff2.entrenador_remate;
  if (emp) {
    emp.spec = 'cazagoles';
    emp.knowledge = ['legacy.entrenador_remate.cazagoles'];
    if (emp.attrs.vision) emp.attrs.vision.v = 99;
    if (emp.attrs.tecnica) emp.attrs.tecnica.v = 92;
  }
});

/* F5.4: el entrenador de regate contratado con especie y attr
   deterministas — su ficha ejercita el rol, la característica Técnica de
   la especie desequilibrante, el efecto real por perfil y el árbol
   técnico traducido. La cirugía fija también el ancla coherente de su
   especie. */
await page.evaluate(() => {
  PCF.league.hireStaff('entrenador_regate', 0);
  const emp = PCF.league.state.staff2.entrenador_regate;
  if (emp) {
    emp.spec = 'desequilibrante';
    emp.knowledge = ['legacy.entrenador_regate.desequilibrante'];
    if (emp.attrs.tecnica) emp.attrs.tecnica.v = 99;
    if (emp.attrs.tactica) emp.attrs.tactica.v = 92;
  }
});

/* F5.5: el entrenador de tiro contratado con especie y attr
   deterministas — su ficha ejercita el rol, la característica Fuerza de
   la especie de larga distancia (nueva en la familia de técnicos), el
   efecto real por perfil y el árbol técnico traducido. La cirugía fija
   también el ancla coherente de su especie. */
await page.evaluate(() => {
  PCF.league.hireStaff('entrenador_tiro', 0);
  const emp = PCF.league.state.staff2.entrenador_tiro;
  if (emp) {
    emp.spec = 'larga_distancia';
    emp.knowledge = ['legacy.entrenador_tiro.larga_distancia'];
    if (emp.attrs.fuerza) emp.attrs.fuerza.v = 99;
    if (emp.attrs.tecnica) emp.attrs.tecnica.v = 92;
  }
});

/* F5.6: el psicólogo deportivo contratado con especie y attr
   deterministas — su ficha ejercita el rol, la característica Motivación
   de la especie de resiliencia (reutilizada del segundo por acepción
   exacta), el efecto real por perfil y el árbol traducido. La cirugía
   fija también el ancla coherente de su especie. */
await page.evaluate(() => {
  PCF.league.hireStaff('psicologo', 0);
  const emp = PCF.league.state.staff2.psicologo;
  if (emp) {
    emp.spec = 'resiliencia';
    emp.knowledge = ['legacy.psicologo.resiliencia'];
    if (emp.attrs.motivacion) emp.attrs.motivacion.v = 99;
    if (emp.attrs.comunicacion) emp.attrs.comunicacion.v = 92;
  }
});

/* F5.7: el asistente del mánager contratado con especie y attr
   deterministas — su ficha ejercita el rol, la superficie del informe
   semanal y el árbol traducido. La cirugía fija el ancla coherente de
   su especie. */
await page.evaluate(() => {
  PCF.league.hireStaff('asistente', 0);
  const emp = PCF.league.state.staff2.asistente;
  if (emp) {
    emp.spec = 'gestor_vestuario';
    emp.knowledge = ['legacy.asistente.gestor_vestuario'];
    if (emp.attrs.observacion) emp.attrs.observacion.v = 99;
    if (emp.attrs.comunicacion) emp.attrs.comunicacion.v = 92;
  }
});

const missingNow = () => page.evaluate(() => [...PCF.i18n.missing]);
const clearMissing = () => page.evaluate(() => PCF.i18n.missing.clear());

/* 1) Resolución directa del inventario completo en los siete idiomas, con
   las plantillas interpoladas de verdad. */
console.log('=== RESOLUCIÓN DIRECTA DEL INVENTARIO ===');
console.log('claves del lote de empleados:', LOTE.length);
const direct = await page.evaluate(({ keys, plantillas }) => {
  const salida = {};
  const huecos = {};
  for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
    PCF.i18n.setLang(lang);
    PCF.i18n.missing.clear();
    for (const k of keys) PCF.i18n.t(k);
    const pendientes = [];
    for (const [k, p] of Object.entries(plantillas)) {
      const res = PCF.i18n.t(k, p);
      if (/\{(name|role|n|y|u|club|course|node|x|lista|age|pos)\}/.test(res)) pendientes.push(k.slice(0, 50) + ' -> ' + res.slice(0, 60));
    }
    salida[lang] = [...PCF.i18n.missing];
    huecos[lang] = pendientes;
  }
  PCF.i18n.setLang('es');
  PCF.i18n.missing.clear();
  return { salida, huecos };
}, { keys: LOTE, plantillas: PLANTILLAS });
for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
  console.log(`  ${lang}: sin traducción=${direct.salida[lang].length} huecos=${direct.huecos[lang].length}`);
  check(direct.salida[lang].length === 0, `${lang}: claves del lote sin traducir: ${direct.salida[lang].slice(0, 3).join(' | ')}`);
  check(direct.huecos[lang].length === 0, `${lang}: huecos sin rellenar: ${direct.huecos[lang].slice(0, 2).join(' | ')}`);
}

/* Los homónimos NO se fusionan: ::medico es seguimiento clínico y la fila
   plana «Seguimiento» la de la temporada; «Primera división» plana es el
   nombre propio de la liga española (se conserva) y ::scouting la primera
   categoría genérica (flexiona). */
const homonimo = await page.evaluate(() => {
  const out = {};
  for (const lang of ['it', 'fr', 'de']) {
    PCF.i18n.setLang(lang);
    out[lang] = {
      medico: PCF.i18n.t('Seguimiento::medico'), temporada: PCF.i18n.t('Seguimiento'),
      primeraScout: PCF.i18n.t('Primera división::scouting'), primeraLiga: PCF.i18n.t('Primera división')
    };
  }
  PCF.i18n.setLang('es');
  PCF.i18n.missing.clear();
  return out;
});
for (const lang of ['it', 'fr', 'de']) {
  check(homonimo[lang].medico !== homonimo[lang].temporada,
    `${lang}: el homónimo Seguimiento se fusionó (medico=temporada=«${homonimo[lang].medico}»)`);
  check(homonimo[lang].primeraScout !== homonimo[lang].primeraLiga,
    `${lang}: el homónimo Primera división se fusionó (scout=liga=«${homonimo[lang].primeraScout}»)`);
}
console.log('homónimos ::medico y ::scouting vs planos:', JSON.stringify(homonimo));

async function cerrarTodo() {
  for (let i = 0; i < 4; i++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      const md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(480);
  }
  await page.waitForFunction(() => {
    const sc = document.querySelector('#screen');
    const md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  }, { timeout: 8000 });
}

async function abrirModal(nombre) {
  await cerrarTodo();
  for (let intento = 0; intento < 3; intento++) {
    try {
      await page.locator(`[data-open="${nombre}"]:visible`).first().click({ timeout: 6000 });
    } catch (e) { await page.waitForTimeout(700); continue; }
    await page.waitForTimeout(750);
    const ok = await page.evaluate((n) => {
      const md = document.querySelector('#modal');
      const sc = document.querySelector('#screen');
      return (md && !md.hidden) || (sc && !sc.hidden);
    }, nombre);
    if (ok) return;
  }
  throw new Error('no se pudo abrir ' + nombre);
}

/* F2: la superficie viva puede ser la pantalla (empleados) o un modal
   encima de ella — la lectura honesta es la del contenedor SUPERIOR
   visible: el modal manda cuando está abierto, si no la pantalla */
const medirXModal = () => page.evaluate(() => {
  const md = document.querySelector('#modal');
  if (md && !md.hidden) {
    const el = document.querySelector('#modal-body');
    return el ? el.scrollWidth - el.clientWidth : -999;
  }
  const sc = document.querySelector('#screen');
  if (sc && !sc.hidden) {
    const el = document.querySelector('#scr-body');
    return el ? el.scrollWidth - el.clientWidth : -999;
  }
  return -999;
});
const textoModal = () => page.evaluate(() => {
  /* la lectura honesta suma la capa de pregunta .appcf cuando está
     abierta: es la superficie superior real del modal */
  const cf = document.querySelector('.appcf');
  const cfTxt = cf ? (cf.innerText || '') + '\n' : '';
  const md = document.querySelector('#modal');
  if (md && !md.hidden) return cfTxt + (md.innerText || '');
  const sc = document.querySelector('#screen');
  if (sc && !sc.hidden) return cfTxt + ((document.querySelector('#scr-body')?.innerText) || '');
  return cfTxt;
});
/* abre el submodal de la ficha individual de un rol desde la rejilla,
   garantizando antes la pantalla de empleados visible debajo */
const abrirFicha = async (role) => {
  const pantalla = await page.evaluate(() =>
    !document.querySelector('#screen').hidden && !!document.querySelector('#scr-body .empg'));
  if (!pantalla) { await abrirModal('empleados'); await page.waitForTimeout(500); }
  const modalAbierto = await page.evaluate(() => !document.querySelector('#modal').hidden);
  if (modalAbierto) { await page.keyboard.press('Escape'); await page.waitForTimeout(450); }
  await page.locator(`.empcard[data-role="${role}"] [data-open="empleado"]`).first().click();
  await page.waitForTimeout(700);
};
const cerrarSubmodal = async () => {
  const modalAbierto = await page.evaluate(() => !document.querySelector('#modal').hidden);
  if (modalAbierto) { await page.keyboard.press('Escape'); await page.waitForTimeout(450); }
};
/* Las etiquetas de esta pantalla llevan text-transform: uppercase en CSS y
   innerText lo refleja: los positivos se comparan insensibles a caso. */
const visibleIncludes = (txt, needle) => txt.toLowerCase().includes(needle.toLowerCase());

const FRAG = {
  it: {
    dept: 'Direzione del club', despedir: 'Licenzia', jubila: 'va in pensione alla fine della prossima stagione',
    vacante: 'Posto vacante', coste: 'costo annuale', noticia: 'struttura sportiva', despido: 'licenziamento',
    medAttr: 'Monitoraggio',
    investigar: 'Ricercare', semanas: 'settimane', progreso: 'settimana 1 di',
    invertidos: 'investiti', sinPlan: 'nessun piano di formazione',
    requiere: 'richiede', armado: 'Annullare la ricerca', totalFrag: 'totale',
    nodoOje: 'Fondamenti di osservazione', descOje: 'rete degli osservatori',
    nodoFisio: 'Fondamenti di recupero',
    nodoMed: 'Organizzazione del servizio medico', descMed: 'Cartelle cliniche',
    ramaContratos: 'Contratti e rinnovi', nodoContratos: 'Gestione dei contratti',
    indem: 'Indennizzo', confDespido: 'Licenzia',
    costeFirma: 'Costo della firma', confFichaje: "Confermare l'ingaggio",
    sinCrear: 'Funzione scoperta', porteros: 'Allenatore dei portieri',
    porAttr: 'Riflessi', porSpec: 'si allenano più in fretta',
    nodoPor: 'Fondamenti di formazione dei portieri', descPor: 'Metodo di lavoro specifico',
    nodoPorCons: 'Concentrazione del portiere',
    fisio: 'Fisioterapista', fisioAttr: 'Riabilitazione', fisioSpec: 'Lesioni articolari',
    fisioDesc: 'articolari guariscono',
    rehab: 'Specialista in riabilitazione', rehabAttr: 'Recupero funzionale',
    nodoRehab: 'Riabilitazione articolare', descRehab: 'Mobilizzazione progressiva',
    nodoSoloFisio: 'Rilevamento dei sovraccarichi',
    ojNac: 'Osservatore nazionale', ojAttr: 'Conoscenza', ojSpec: 'Categorie inferiori',
    ojDesc: 'giovanili altrui',
    ojInt: 'Osservatore internazionale', ojIntAttr: 'Conoscenza internazionale', ojIntSpec: 'Europa',
    ojIntDesc: 'campionati europei',
    ojJuv: 'Osservatore giovanile', ojJuvAttr: 'Proiezione', ojJuvSpec: 'Proiezione tecnica',
    ojJuvDesc: 'mercato nazionale',
    ana: 'Analista tattico',
    nodoDir: 'Negoziazione di trasferimenti', descDir: 'metodo proprio',
    nodoFin: 'Ordinamento del bilancio', descFin: 'voci di spesa',
    nodoIns: 'Gestione dei progetti', descIns: 'voce per voce',
    nodoAna: 'Videoanalisi delle partite', descAna: 'partita per partita',
    tabResumen: 'Riepilogo', tabInv: 'Ricerca attiva', notaInv: 'una sola ricerca attiva',
    leyendaArbol: 'requisito obbligatorio', nodoAprendido: 'appreso', reqDetalle: 'Requisiti',
    specOrigen: 'specialità di origine', rasgosHonest: 'non esistono oggi come meccanica',
    sinergiaHonesta: 'non esiste ancora nel gioco', histIniciada: 'ha iniziato a studiare',
    histLegado: 'anteriore al registro', costeDespido: 'costo del licenziamento oggi',
    tabComparacion: 'Confronto', cmpFaltan: 'Conoscenze mancanti', cmpHonesta: 'dimensioni visibili',
    cmpMercado: 'Confronta con il mercato', cmpEnPuesto: 'In carica',
    cmpCosteTotal: 'Costo totale del cambio', cmpNoTransfiere: 'non si trasferisce al sostituto',
    pase: 'Allenatore del passaggio', paseAttr: 'Visione',
    paseSpec: 'centrocampisti migliorano più in fretta il loro passaggio',
    paseRama: 'Circolazione e gioco associativo', paseNode: 'Passaggio corto',
    paseDesc: 'giocatori di campo migliorano più in fretta',
    entradas: 'Allenatore dei contrasti', entradasAttr: 'Tattica',
    entradasSpec: 'difensori migliorano più in fretta i loro contrasti',
    entradasRama: 'Marcatura e coperture', entradasNode: 'Tempistica e contenimento',
    entradasDesc: 'giocatori di campo migliorano più in fretta i loro contrasti',
    remate: 'Allenatore della finalizzazione', remateAttr: 'Visione',
    remateSpec: 'attaccanti migliorano più in fretta la loro finalizzazione',
    remateRama: "Finalizzazione dentro l'area", remateNode: 'Finalizzazione sotto pressione',
    remateDesc: 'giocatori di campo migliorano più in fretta la loro finalizzazione',
    regate: 'Allenatore del dribbling', regateAttr: 'Tecnica',
    regateSpec: 'ali e le seconde punte migliorano più in fretta il loro dribbling',
    regateRama: 'Uno contro uno e sfondamento', regateNode: 'Controllo orientato',
    regateDesc: 'giocatori di campo migliorano più in fretta il loro dribbling',
    tiro: 'Allenatore del tiro', tiroAttr: 'Forza',
    tiroSpec: 'centrocampisti centrali, le mezzali e i trequartisti migliorano più in fretta il loro tiro',
    tiroRama: 'Lunga distanza', tiroNode: 'Tecnica di tiro',
    tiroDesc: 'giocatori di campo migliorano più in fretta il loro tiro',
    asistRol: 'Assistente', asistInforme: 'Rapporto della settimana', asistNodo: 'Taccuino del club', asistRama: 'Lettura dello spogliatoio',
  },
  fr: {
    dept: 'Direction du club', despedir: 'Licencier', jubila: 'part à la retraite à la fin de la saison prochaine',
    vacante: 'Poste vacant', coste: 'coût annuel', noticia: 'structure sportive', despido: 'licenciement',
    medAttr: 'Suivi médical',
    investigar: 'Rechercher', semanas: 'semaines', progreso: 'semaine 1 sur',
    invertidos: 'investis', sinPlan: 'pas de plan de formation',
    requiere: 'nécessite', armado: 'Annuler la recherche', totalFrag: 'total',
    nodoOje: "Fondamentaux de l'observation", descOje: 'réseau de recruteurs',
    nodoFisio: 'Fondamentaux de la récupération',
    nodoMed: 'Organisation du service médical', descMed: 'Historiques, protocoles',
    ramaContratos: 'Contrats et prolongations', nodoContratos: 'Gestion des contrats',
    indem: 'Indemnité', confDespido: 'Licencier',
    costeFirma: 'Coût de la signature', confFichaje: 'Confirmer la signature',
    sinCrear: 'Fonction non couverte', porteros: 'Entraîneur des gardiens',
    porAttr: 'Réflexes', porSpec: "s'entraînent plus vite",
    nodoPor: 'Fondamentaux de la formation des gardiens', descPor: 'Méthode de travail spécifique',
    nodoPorCons: 'Concentration du gardien',
    fisio: 'Kinésithérapeute', fisioAttr: 'Rééducation', fisioSpec: 'Blessures articulaires',
    fisioDesc: 'articulaires guérissent',
    rehab: 'Spécialiste en rééducation', rehabAttr: 'Récupération fonctionnelle',
    nodoRehab: 'Rééducation articulaire', descRehab: 'Mobilisation progressive',
    nodoSoloFisio: 'Détection des surcharges',
    ojNac: 'Recruteur national', ojAttr: 'Connaissance', ojSpec: 'Catégories inférieures',
    ojDesc: 'centres de formation adverses',
    ojInt: 'Recruteur international', ojIntAttr: 'Connaissance internationale', ojIntSpec: 'Europe',
    ojIntDesc: 'championnats européens',
    ojJuv: 'Recruteur junior', ojJuvAttr: 'Projection', ojJuvSpec: 'Projection technique',
    ojJuvDesc: 'marché national',
    ana: 'Analyste tactique',
    nodoDir: 'Négociation de transferts', descDir: 'méthode propre',
    nodoFin: 'Ordonnancement du budget', descFin: 'postes de dépense',
    nodoIns: 'Gestion de projets', descIns: 'poste par poste',
    nodoAna: 'Vidéoanalyse des matches', descAna: 'match par match',
    tabResumen: 'Résumé', tabInv: 'Recherche active', notaInv: 'une seule recherche active',
    leyendaArbol: 'requis obligatoire', nodoAprendido: 'appris', reqDetalle: 'Prérequis',
    specOrigen: "spécialité d'origine", rasgosHonest: "pas aujourd'hui comme mécanique",
    sinergiaHonesta: 'existe pas encore dans le jeu', histIniciada: 'a commencé à étudier',
    histLegado: 'antérieure au registre', costeDespido: 'coût du licenciement',
    tabComparacion: 'Comparaison', cmpFaltan: 'Connaissances manquantes', cmpHonesta: 'dimensions visibles',
    cmpMercado: 'Comparer avec le marché', cmpEnPuesto: 'En poste',
    cmpCosteTotal: 'Coût total du changement', cmpNoTransfiere: 'ne se transfère pas au remplaçant',
    pase: 'Entraîneur de la passe', paseAttr: 'Vision',
    paseSpec: 'milieux améliorent plus vite leur passe',
    paseRama: 'Circulation et jeu associatif', paseNode: 'Passe courte',
    paseDesc: 'joueurs de champ améliorent plus vite leur passe',
    entradas: 'Entraîneur des tacles', entradasAttr: 'Tactique',
    entradasSpec: 'défenseurs améliorent plus vite leurs tacles',
    entradasRama: 'Marquage et couvertures', entradasNode: 'Temporisation et retenue',
    entradasDesc: 'joueurs de champ améliorent plus vite leurs tacles',
    remate: 'Entraîneur de la finition', remateAttr: 'Vision',
    remateSpec: 'attaquants améliorent plus vite leur finition',
    remateRama: 'Finition dans la surface', remateNode: 'Finition sous pression',
    remateDesc: 'joueurs de champ améliorent plus vite leur finition',
    regate: 'Entraîneur du dribble', regateAttr: 'Technique',
    regateSpec: 'ailiers et les seconds attaquants améliorent plus vite leur dribble',
    regateRama: 'Un contre un et débordement', regateNode: 'Contrôle orienté',
    regateDesc: 'joueurs de champ améliorent plus vite leur dribble',
    tiro: 'Entraîneur du tir', tiroAttr: 'Force',
    tiroSpec: 'milieux centraux, les intérieurs et les meneurs améliorent plus vite leur tir',
    tiroRama: 'Longue distance', tiroNode: 'Technique de frappe',
    tiroDesc: 'joueurs de champ améliorent plus vite leur tir',
    asistRol: 'Assistant', asistInforme: 'Rapport de la semaine', asistNodo: 'Carnet du club', asistRama: 'Lecture du vestiaire',
  },
  de: {
    dept: 'Klubleitung', despedir: 'Entlassen', jubila: 'geht am Ende der nächsten Saison in den Ruhestand',
    vacante: 'Vakante Stelle', coste: 'Jahreskosten', noticia: 'sportliche Struktur', despido: 'Entlassung',
    medAttr: 'Nachsorge',
    investigar: 'Erforschen', semanas: 'Wochen', progreso: 'Woche 1 von',
    invertidos: 'investiert', sinPlan: 'kein Ausbildungsplan',
    requiere: 'erfordert', armado: 'Untersuchung abbrechen', totalFrag: 'gesamt',
    nodoOje: 'Grundlagen der Beobachtung', descOje: 'Scoutnetz deckt mehr Markt',
    nodoFisio: 'Grundlagen der Genesung',
    nodoMed: 'Organisation des medizinischen Dienstes', descMed: 'Akten, Protokolle',
    ramaContratos: 'Verträge und Verlängerungen', nodoContratos: 'Vertragsmanagement',
    indem: 'Abfindung', confDespido: 'Entlassen',
    costeFirma: 'Kosten der Verpflichtung', confFichaje: 'Verpflichtung bestätigen',
    sinCrear: 'Funktion unbesetzt', porteros: 'Torwarttrainer',
    porAttr: 'Reflexe', porSpec: 'trainieren mit seiner Methode schneller',
    nodoPor: 'Grundlagen der Torhüterausbildung', descPor: 'Spezifische Arbeitsmethode',
    nodoPorCons: 'Konzentration des Torhüters',
    fisio: 'Physiotherapeut', fisioAttr: 'Rehabilitation', fisioSpec: 'Gelenkverletzungen',
    fisioDesc: 'Gelenkverletzungen heilen schneller',
    rehab: 'Rehabilitationsspezialist', rehabAttr: 'Funktionelle Genesung',
    nodoRehab: 'Gelenkrehabilitation', descRehab: 'Progressive Mobilisierung',
    nodoSoloFisio: 'Erkennung von Überlastungen',
    ojNac: 'Nationalscout', ojAttr: 'Kenntnis', ojSpec: 'Untere Ligen',
    ojDesc: 'fremden Akademien',
    ojInt: 'Internationaler Scout', ojIntAttr: 'Internationale Kenntnis', ojIntSpec: 'Europa',
    ojIntDesc: 'europäischen Ligen',
    ojJuv: 'Jugendscout', ojJuvAttr: 'Projektion', ojJuvSpec: 'Technische Projektion',
    ojJuvDesc: 'nationalen Markt',
    ana: 'Taktikanalytiker',
    nodoDir: 'Verhandlung von Transfers', descDir: 'eigener Methode',
    nodoFin: 'Ordnung des Budgets', descFin: 'Ausgabenposten',
    nodoIns: 'Projektmanagement', descIns: 'Posten für Posten',
    nodoAna: 'Videoanalyse der Spiele', descAna: 'Spiel für Spiel',
    tabResumen: 'Übersicht', tabInv: 'Aktive Forschung', notaInv: 'nur eine aktive forschung',
    leyendaArbol: 'erforderliche Voraussetzung', nodoAprendido: 'erlernt', reqDetalle: 'Voraussetzungen',
    specOrigen: 'Ursprungsspezialität', rasgosHonest: 'existieren heute nicht als Mechanik',
    sinergiaHonesta: 'Synergie-Mechanik', histIniciada: 'begann die Erforschung',
    histLegado: 'vor der Vereinsaufzeichnung', costeDespido: 'Kosten einer Entlassung',
    tabComparacion: 'Vergleich', cmpFaltan: 'Fehlende Kenntnisse', cmpHonesta: 'sichtbaren Dimensionen',
    cmpMercado: 'Mit dem Markt vergleichen', cmpEnPuesto: 'Im Amt',
    cmpCosteTotal: 'Gesamtkosten des Wechsels', cmpNoTransfiere: 'geht nicht auf den Nachfolger über',
    pase: 'Passtrainer', paseAttr: 'Übersicht',
    paseSpec: 'Mittelfeldspieler verbessern ihren Pass schneller',
    paseRama: 'Zirkulation und Kombinationsspiel', paseNode: 'Kurzpass',
    paseDesc: 'Feldspieler verbessern ihren Pass schneller',
    entradas: 'Zweikampftrainer', entradasAttr: 'Taktik',
    entradasSpec: 'Verteidiger verbessern ihre Zweikämpfe schneller',
    entradasRama: 'Deckung und Absicherung', entradasNode: 'Timing und Verzögerung',
    entradasDesc: 'Feldspieler verbessern ihre Zweikämpfe schneller',
    remate: 'Abschlusstrainer', remateAttr: 'Übersicht',
    remateSpec: 'Stürmer verbessern ihren Abschluss schneller',
    remateRama: 'Abschluss im Strafraum', remateNode: 'Abschluss unter Druck',
    remateDesc: 'Feldspieler verbessern ihren Abschluss schneller',
    regate: 'Dribblingtrainer', regateAttr: 'Technik',
    regateSpec: 'Flügelspieler und zweite Stürmer verbessern ihr Dribbling schneller',
    regateRama: 'Eins-gegen-Eins und Durchbruch', regateNode: 'Gerichtete Ballannahme',
    regateDesc: 'Feldspieler verbessern ihr Dribbling schneller',
    tiro: 'Schusstrainer', tiroAttr: 'Kraft',
    tiroSpec: 'Zentrale, innere und offensive Mittelfeldspieler verbessern ihren Schuss schneller',
    tiroRama: 'Lange Distanz', tiroNode: 'Schusstechnik',
    tiroDesc: 'Feldspieler verbessern ihren Schuss schneller',
    asistRol: 'Assistent', asistInforme: 'Wochenbericht', asistNodo: 'Notizbuch des Klubs', asistRama: 'Lektüre der Kabine',
  },
};

/* 2) Recorrido vivo en it/fr/de: pantalla de empleados completa. */
for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} ===`);
  const frag = FRAG[lang];
  await page.evaluate((l) => { PCF.i18n.setLang(l); PCF.i18n.missing.clear(); }, lang);
  await forzarEstado();

  /* pantalla de empleados con fichas y aviso de jubilación */
  await abrirModal('empleados');
  await page.waitForTimeout(600);
  let miss = await missingNow();
  let txt = await textoModal();
  let ox = await medirXModal();
  console.log(`  ${lang}/empleados: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/empleados: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(ox <= 0, `${lang}/empleados: rebosado lateral de ${ox}px`);
  /* la REJILLA ejercita lo que ella muestra de un vistazo: acciones en
     píldoras, síntesis de coste anual en la barra inferior, alertas de
     jubilación, progreso de la investigación activa en la tarjeta del
     secretario, vacantes sin crear y los roles de los contratados en las
     bandas-pestaña. Los departamentos no se rotulan en la rejilla (diseño
     de la referencia): dejan de ser positivo vivo y siguen en el inventario */
  check(visibleIncludes(txt, frag.despedir), `${lang}/empleados: no se ve el botón «${frag.despedir}»`);
  check(visibleIncludes(txt, frag.coste), `${lang}/empleados: no se ve «${frag.coste}» en la barra inferior`);
  check(visibleIncludes(txt, frag.jubila), `${lang}/empleados: no se ve el aviso de jubilación «${frag.jubila}» en la tarjeta`);
  check(visibleIncludes(txt, frag.progreso), `${lang}/empleados: no se ve el progreso «${frag.progreso}» de la investigación en la tarjeta`);
  check(visibleIncludes(txt, frag.sinCrear), `${lang}/empleados: no se ve el puesto sin crear «${frag.sinCrear}»`);
  check(visibleIncludes(txt, frag.porteros), `${lang}/empleados: no se ve la banda del rol «${frag.porteros}»`);
  check(visibleIncludes(txt, frag.fisio), `${lang}/empleados: no se ve la banda del rol «${frag.fisio}»`);
  check(visibleIncludes(txt, frag.rehab), `${lang}/empleados: no se ve la banda del rol «${frag.rehab}»`);
  check(visibleIncludes(txt, frag.ojNac), `${lang}/empleados: no se ve la banda del rol «${frag.ojNac}»`);
  check(visibleIncludes(txt, frag.ojInt), `${lang}/empleados: no se ve la banda del rol «${frag.ojInt}»`);
  check(visibleIncludes(txt, frag.ojJuv), `${lang}/empleados: no se ve la banda del rol «${frag.ojJuv}»`);
  check(visibleIncludes(txt, frag.ana), `${lang}/empleados: no se ve la banda del rol «${frag.ana}»`);
  check(visibleIncludes(txt, frag.ramaContratos), `${lang}/empleados: no se ve la rama «${frag.ramaContratos}» en la tarjeta del secretario`);
  check(!/\{(name|role|n|y|course|node|x|lista|age)\}/.test(txt), `${lang}/empleados: huecos sin rellenar visibles`);
  await page.screenshot({ path: `${outDir}/i18n-staff-${lang}.png` });

  /* las FICHAS INDIVIDUALES ejercitan lo suyo, abiertas de verdad desde la
     rejilla — la complejidad no se esconde (doc 10): cada submodal se lee
     en el idioma con sus características, especialidades y descripciones */
  /* F4.1: la ficha es el modal por pestañas — el texto visible lo reparten
     Resumen (características, especialidad con efecto) e Investigación
     activa (nodos, presupuestos, chips). El recorrido lee las dos de
     verdad con el clic honesto en la pestaña, como haría el usuario. */
  /* F4.2: la lectura suma la pestaña Árboles con un nodo pulsado de verdad
     — el diagrama (filtros, leyenda, nodos con su estado) y el detalle del
     seleccionado (chips de rama/tier/estado, requisitos desglosados, cuota)
     también se leen en el idioma de la pasada */
  /* F4.3: la lectura concatenada suma las cuatro pestañas nuevas — rasgos
     (especialidad de origen, afinidades y el cierre honesto), sinergias
     (el estado honesto desnudo), historial (la cronología interpolada con
     el nodo flexionado en el idioma) y contrato (coste de despido,
     jubilación y el pie de las decisiones) — todas se leen en el idioma
     de la pasada con el clic honesto, como el usuario. */
  const leerFichaCompleta = async () => {
    let txtF = await textoModal();
    const tabArbBtn = page.locator('#modal-body #empt-arboles');
    if (await tabArbBtn.count()) {
      await tabArbBtn.first().click();
      await page.waitForTimeout(500);
      const nodo = page.locator('#modal-body .emptree__node').nth(1);
      if (await nodo.count()) {
        await nodo.click();
        await page.waitForTimeout(500);
      }
      txtF += '\n' + await textoModal();
    }
    const tabInvBtn = page.locator('#modal-body #empt-investigacion');
    if (await tabInvBtn.count()) {
      await tabInvBtn.first().click();
      await page.waitForTimeout(500);
      txtF += '\n' + await textoModal();
    }
    for (const tk of ['rasgos', 'sinergias', 'historial', 'contrato']) {
      const tabBtn = page.locator('#modal-body #empt-' + tk);
      if (await tabBtn.count()) {
        await tabBtn.first().click();
        await page.waitForTimeout(500);
        txtF += '\n' + await textoModal();
      }
    }
    return txtF;
  };
  const enFicha = async (role, pares, etiqueta) => {
    await abrirFicha(role);
    const txtF = await leerFichaCompleta();
    for (const [frag2, que] of pares) {
      check(visibleIncludes(txtF, frag2), `${lang}/ficha-${etiqueta}: no se ve ${que} «${frag2}»`);
    }
    check(!/\{(name|role|n|y|course|node|x|lista|age)\}/.test(txtF), `${lang}/ficha-${etiqueta}: huecos sin rellenar visibles`);
    await cerrarSubmodal();
  };
  /* secretario: la activa con lo invertido en el strip siempre visible, el
     chip del aprendizaje en la pestaña Investigación y los positivos F4.1
     de la tira de pestañas — las vivas y la nota de la invariante en
     el idioma. F4.3 suma los positivos de las cuatro pestañas nuevas:
     la especialidad de origen y el cierre honesto de rasgos, el estado
     honesto de sinergias, la cronología con el fichaje anterior al
     registro y el inicio de la investigación en curso, y el coste de
     despido de la lectura contractual. Los disponibles con botón
     Investigar operativo y presupuesto se ejercitan en la ficha del
     fisio, que no tiene activa (los del secretario se muestran
     deshabilitados por la invariante: planificar sin esconder, verdad
     de la superficie desde F4.1) */
  await enFicha('secretario', [
    [frag.invertidos, 'los invertidos de la activa'],
    [frag.nodoContratos, 'el chip del aprendizaje de la rama nueva'],
    [frag.tabResumen, 'la pestaña Resumen'],
    [frag.tabInv, 'la pestaña Investigación activa'],
    [frag.notaInv, 'la nota de la invariante'],
    [frag.leyendaArbol, 'la leyenda del visor de árboles'],
    [frag.nodoAprendido, 'la marca de aprendido en el diagrama'],
    [frag.reqDetalle, 'el desglose de requisitos del detalle'],
    [frag.specOrigen, 'la especialidad de origen en rasgos'],
    [frag.rasgosHonest, 'el cierre honesto de los rasgos innatos'],
    [frag.sinergiaHonesta, 'el estado honesto de sinergias'],
    [frag.histIniciada, 'el inicio de la investigación en el historial'],
    [frag.histLegado, 'el fichaje anterior al registro en el historial'],
    [frag.costeDespido, 'el coste de despido en la lectura contractual'],
  ], 'secretario');
  /* médico (F3.7): el homónimo clínico en las barras y el ÁRBOL PROPIO
     vivo — la entrada de organización del cuerpo médico con su descripción
     traducida. El «sin plan» era el contrato anterior a F3.7 y quedó
     enterrado con la mayor deuda de efectos del sistema viejo */
  await enFicha('medico', [
    [frag.medAttr, 'el atributo clínico (homónimo)'],
    [frag.nodoMed, 'el nodo del cuerpo médico'], [frag.descMed, 'la descripción del nodo'],
  ], 'medico');
  /* ojeador: nodos piloto con nombre, descripción y requisito de bloqueado */
  await enFicha('ojeador', [
    [frag.nodoOje, 'el nodo piloto'], [frag.descOje, 'la descripción del nodo'], [frag.requiere, 'el requisito de bloqueado'],
  ], 'ojeador');
  /* fisio: sin investigación activa — aquí viven los disponibles reales:
     botón Investigar traducido, duraciones y total del presupuesto, más el
     nodo piloto propio, la característica nueva, especialidad y efecto */
  await enFicha('fisioterapeuta', [
    [frag.investigar, 'el botón Investigar'], [frag.semanas, 'las duraciones del presupuesto'],
    [frag.totalFrag, 'el total del presupuesto'],
    [frag.nodoFisio, 'el nodo piloto del fisio'], [frag.fisioAttr, 'la característica'],
    [frag.fisioSpec, 'la especialidad'], [frag.fisioDesc, 'el efecto'],
  ], 'fisio');
  /* rehabilitador: la ficha del hermano ejercita la RAMA COMPARTIDA del
     árbol — la entrada con su nombre y descripción traducidos — y jamás
     muestra las ramas propias del fisio (la compartición honesta también
     en el idioma) */
  await abrirFicha('rehabilitador');
  const txtRehab = await leerFichaCompleta();
  check(visibleIncludes(txtRehab, frag.rehabAttr), `${lang}/ficha-rehab: no se ve la característica «${frag.rehabAttr}»`);
  check(visibleIncludes(txtRehab, frag.nodoRehab), `${lang}/ficha-rehab: no se ve el nodo de la rama compartida «${frag.nodoRehab}»`);
  check(visibleIncludes(txtRehab, frag.descRehab), `${lang}/ficha-rehab: no se ve la descripción del nodo «${frag.descRehab}»`);
  check(!visibleIncludes(txtRehab, frag.nodoSoloFisio), `${lang}/ficha-rehab: la ficha del hermano muestra un nodo PROPIO del fisio «${frag.nodoSoloFisio}» — la compartición no es honesta`);
  check(!/\{(name|role|n|y|course|node|x|lista|age)\}/.test(txtRehab), `${lang}/ficha-rehab: huecos sin rellenar visibles`);
  await cerrarSubmodal();
  /* porteros: característica, descripción del efecto de la especialidad y
     el ÁRBOL NUEVO en su ficha — el fundamentos del método con su nombre y
     descripción traducidos, y la entrada de la rama de consistencia como
     segundo positivo vivo del catálogo (los cuatro fundamentos de rama son
     investigables desde el arranque: no exigen nada) */
  await enFicha('porteros', [
    [frag.porAttr, 'la característica'], [frag.porSpec, 'el efecto de la especialidad'],
    [frag.nodoPor, 'el nodo del método'], [frag.descPor, 'la descripción del nodo'],
    [frag.nodoPorCons, 'el nodo de consistencia'],
  ], 'porteros');
  /* F5.1: la ficha del entrenador de pase ejercita rol, característica nueva,
     efecto de la especie por perfil real y árbol técnico — rama y entrada del
     método con su descripción en el idioma de la pasada */
  await enFicha('entrenador_pase', [
    [frag.pase, 'el rol'], [frag.paseAttr, 'la característica Visión'],
    [frag.paseSpec, 'el efecto de la especialidad'],
    [frag.paseRama, 'la rama de circulación'], [frag.paseNode, 'el nodo del método'],
    [frag.paseDesc, 'la descripción del nodo'],
  ], 'entrenador-pase');
  /* F5.2: la ficha del entrenador de entradas ejercita rol, característica
     de la especie posicional, efecto por perfil real y árbol técnico —
     rama de coberturas y entrada del método con su descripción en el
     idioma de la pasada */
  await enFicha('entrenador_entradas', [
    [frag.entradas, 'el rol'], [frag.entradasAttr, 'la característica Táctica'],
    [frag.entradasSpec, 'el efecto de la especialidad'],
    [frag.entradasRama, 'la rama de coberturas'], [frag.entradasNode, 'el nodo del método'],
    [frag.entradasDesc, 'la descripción del nodo'],
  ], 'entrenador-entradas');
  /* F5.3: la ficha del entrenador de remate ejercita rol, característica
     de la especie cazagoles, efecto por perfil real y árbol técnico —
     rama de finalización de área y entrada del método con su descripción
     en el idioma de la pasada */
  await enFicha('entrenador_remate', [
    [frag.remate, 'el rol'], [frag.remateAttr, 'la característica Visión'],
    [frag.remateSpec, 'el efecto de la especialidad'],
    [frag.remateRama, 'la rama de finalización de área'], [frag.remateNode, 'el nodo del método'],
    [frag.remateDesc, 'la descripción del nodo'],
  ], 'entrenador-remate');
  /* F5.4: la ficha del entrenador de regate ejercita rol, característica
     de la especie desequilibrante, efecto por perfil real y árbol técnico
     — rama de uno contra uno y entrada del método con su descripción en
     el idioma de la pasada */
  await enFicha('entrenador_regate', [
    [frag.regate, 'el rol'], [frag.regateAttr, 'la característica Técnica'],
    [frag.regateSpec, 'el efecto de la especialidad'],
    [frag.regateRama, 'la rama de uno contra uno'], [frag.regateNode, 'el nodo del método'],
    [frag.regateDesc, 'la descripción del nodo'],
  ], 'entrenador-regate');
  /* F5.5: la ficha del entrenador de tiro ejercita rol, la característica
     Fuerza de la especie de larga distancia — nueva en la familia de
     técnicos, reutilizada del preparador por acepción exacta —, efecto
     por perfil real y árbol técnico: rama de larga distancia y entrada
     del método con su descripción en el idioma de la pasada */
  await enFicha('entrenador_tiro', [
    [frag.tiro, 'el rol'], [frag.tiroAttr, 'la característica Fuerza'],
    [frag.tiroSpec, 'el efecto de la especialidad'],
    [frag.tiroRama, 'la rama de larga distancia'], [frag.tiroNode, 'el nodo del método'],
    [frag.tiroDesc, 'la descripción del nodo'],
  ], 'entrenador-tiro');
  /* F5.7: la ficha del asistente ejercita el rol, la superficie del
     informe semanal en la pestaña Resumen —la plaza de consejo tiene su
     sitio propio en la ficha—, la entrada del método y la entrada del
     vestuario en el idioma de la pasada */
  await enFicha('asistente', [
    [frag.asistRol, 'el rol'], [frag.asistInforme, 'la superficie del informe'],
    [frag.asistNodo, 'el nodo del método'], [frag.asistRama, 'la entrada del vestuario'],
  ], 'asistente');
  /* scouting nacional / internacional / juvenil: característica, nombre y
     efecto de la especialidad en cada ficha contratada */
  await enFicha('oj_nacional', [
    [frag.ojAttr, 'la característica'], [frag.ojSpec, 'la especialidad'], [frag.ojDesc, 'el efecto'],
  ], 'oj-nacional');
  await enFicha('oj_internacional', [
    [frag.ojIntAttr, 'la característica'], [frag.ojIntSpec, 'la especialidad'], [frag.ojIntDesc, 'el efecto'],
  ], 'oj-internacional');
  await enFicha('oj_juvenil', [
    [frag.ojJuvAttr, 'la característica'], [frag.ojJuvSpec, 'la especialidad'], [frag.ojJuvDesc, 'el efecto'],
  ], 'oj-juvenil');
  /* F3.8: las cuatro plazas del inventario C-ANX ejercitan su árbol propio
     en la ficha — la entrada de cada cadena con su nombre y descripción
     traducidos, en el idioma de la pasada. Ya no queda ninguna plaza viva
     con consumidor cuya ficha diga «sin plan de formación» */
  await enFicha('director', [
    [frag.nodoDir, 'el nodo de mercado'], [frag.descDir, 'la descripción del nodo'],
  ], 'director');
  await enFicha('financiero', [
    [frag.nodoFin, 'el nodo del presupuesto'], [frag.descFin, 'la descripción del nodo'],
  ], 'financiero');
  await enFicha('instalaciones', [
    [frag.nodoIns, 'el nodo de proyectos'], [frag.descIns, 'la descripción del nodo'],
  ], 'instalaciones');
  await enFicha('analista', [
    [frag.nodoAna, 'el nodo del videoanálisis'], [frag.descAna, 'la descripción del nodo'],
  ], 'analista');

  /* F1.3: la cancelación pregunta por modal en el idioma cuando hay algo
     que perder — se inyecta progreso (sin él la investigación se cancela
     directo y el modal no se ejercita), se lee la pregunta traducida y se
     cierra con «Volver»: la investigación sigue viva para el idioma
     siguiente. F2: el botón vive en el submodal de la ficha individual —
     se abre de verdad desde la rejilla */
  /* el data-arg es el ROL (la ranura del staffdef), no el id personal del
     empleado — así lo monta la ficha y así lo consume el handler */
  await abrirFicha('secretario');
  await page.evaluate(() => {
    const r = PCF.league.state.staff2.secretario.research;
    if (r && !(r.paid > 0)) { r.leftWeeks = Math.max(1, r.totalWeeks - 2); r.paid = r.weeklyCost * (r.totalWeeks - r.leftWeeks); }
  });
  await page.locator('#modal-body [data-action="cancel-research"][data-arg="secretario"]').first().click();
  await page.waitForTimeout(500);
  const txtArmado = await page.evaluate(() => {
    const a = document.querySelector('.appcf');
    return a ? a.innerText : '';
  });
  check(txtArmado.toLowerCase().includes(frag.armado.toLowerCase()),
    `${lang}/empleados: el modal de cancelación no se lee en el idioma («${txtArmado}» sin «${frag.armado}»)`);
  check(txtArmado.toLowerCase().includes(frag.invertidos.toLowerCase()),
    `${lang}/empleados: el modal no nombra lo invertido «${frag.invertidos}» («${txtArmado}»)`);
  const sigueViva = await page.evaluate(() => {
    const r = PCF.league.state.staff2.secretario.research;
    return !!(r && r.leftWeeks > 0);
  });
  check(sigueViva, `${lang}/empleados: abrir el modal consumió la cancelación (no debería)`);
  await page.locator('.appcf [data-appcf="no"]').click();
  await page.waitForTimeout(400);
  const sigueTrasNo = await page.evaluate(() => {
    const r = PCF.league.state.staff2.secretario.research;
    return !!(r && r.leftWeeks > 0);
  });
  check(sigueTrasNo, `${lang}/empleados: «Volver» canceló la investigación (no debería)`);
  /* se devuelve el progreso inyectado: la tarjeta vuelve a leer semana 1
     en la pasada del idioma siguiente */
  await page.evaluate(() => {
    const r = PCF.league.state.staff2.secretario.research;
    if (r) { r.leftWeeks = r.totalWeeks; r.paid = 0; }
  });
  await cerrarSubmodal();
  /* (el bloque de la enfermería se retiró en F1.4: lesionados es ahora la
     página trasplantada alipro.html en iframe, español duro sin i18n —
     deuda de la línea táctica, documentada en la cabecera del harness) */

  /* despedir al preparador CON CONFIRMACIÓN PREVIA en el idioma (F2, la
     deuda de la prueba 13): el clic abre el modal de la verdad —
     indemnización y botón de confirmar se leen traducidos; el confirmar
     del diálogo ejecuta */
  await abrirModal('empleados');
  await page.waitForTimeout(600);
  await clearMissing();
  const firePrep = page.locator('.empcard[data-role="preparador"] [data-action="fire-staff"]');
  await firePrep.first().click();
  await page.waitForTimeout(550);
  miss = await missingNow();
  txt = await textoModal();
  check(miss.length === 0, `${lang}/confirmacion-despido: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(visibleIncludes(txt, frag.indem), `${lang}/confirmacion-despido: no se ve la indemnización «${frag.indem}» en el modal`);
  const btnYesTxt = await page.evaluate(() => {
    const b = document.querySelector('.appcf [data-appcf="yes"]');
    return b ? b.textContent.trim() : '';
  });
  check(btnYesTxt.toLowerCase() === frag.confDespido.toLowerCase(),
    `${lang}/confirmacion-despido: el botón de confirmar del modal no se lee «${frag.confDespido}» («${btnYesTxt}»)`);
  const aunVivo = await page.evaluate(() => !!PCF.league.state.staff2.preparador);
  check(aunVivo, `${lang}/confirmacion-despido: abrir el modal consumió el despido (no debería)`);
  await page.locator('.appcf [data-appcf="yes"]').click();
  await page.waitForTimeout(900);
  miss = await missingNow();
  txt = await textoModal();
  ox = await medirXModal();
  console.log(`  ${lang}/vacante: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/vacante: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(ox <= 0, `${lang}/vacante: rebosado lateral de ${ox}px`);
  check(visibleIncludes(txt, frag.vacante), `${lang}/vacante: no se ve «${frag.vacante}» en la tarjeta atenuada`);
  check(!/\{(name|role|n|y)\}/.test(txt), `${lang}/vacante: huecos sin rellenar visibles`);
  await page.screenshot({ path: `${outDir}/i18n-staff-vacante-${lang}.png` });

  /* la bolsa de la vacante en el idioma: 3 candidatos y la confirmación del
     fichaje — el primer clic arma explicando el coste de la firma traducido,
     el segundo devuelve al preparador a la plantilla */
  await page.locator('.empcard--vacant[data-role="preparador"] [data-open="contratar"]').first().click();
  await page.waitForTimeout(800);
  const nCands = await page.evaluate(() =>
    document.querySelectorAll('#modal-body [data-action="hire-staff"][data-arg^="preparador:"]').length);
  check(nCands === 3, `${lang}/vacante: candidatos del mercado en la bolsa: ${nCands}`);
  /* F4.4: la conmutación a la vista Comparación de la bolsa — la tabla
     dimensional se lee en el idioma con su pie honesto antes de volver
     a las tarjetas para el fichaje de siempre */
  await page.locator('[data-action="emp-cmpmode"][data-arg="cmp"]').first().click();
  await page.waitForTimeout(700);
  miss = await missingNow();
  txt = await textoModal();
  console.log(`  ${lang}/comparador-vacante: fallback=${miss.length}`);
  check(miss.length === 0, `${lang}/comparador-vacante: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(visibleIncludes(txt, frag.tabComparacion), `${lang}/comparador-vacante: no se ve la pestaña «${frag.tabComparacion}»`);
  check(visibleIncludes(txt, frag.cmpFaltan), `${lang}/comparador-vacante: no se ve la dimensión «${frag.cmpFaltan}»`);
  check(visibleIncludes(txt, frag.cmpHonesta), `${lang}/comparador-vacante: no se ve el pie honesto «${frag.cmpHonesta}»`);
  check(!visibleIncludes(txt, frag.cmpCosteTotal), `${lang}/comparador-vacante: la vacante muestra coste total del cambio — no hay titular que indemnizar`);
  await page.locator('[data-action="emp-cmpmode"][data-arg="cards"]').first().click();
  await page.waitForTimeout(700);
  const hirePrep = page.locator('#modal-body [data-action="hire-staff"][data-arg="preparador:0"]');
  await hirePrep.first().click();
  await page.waitForTimeout(500);
  miss = await missingNow();
  txt = await textoModal();
  check(miss.length === 0, `${lang}/confirmacion-fichaje: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(visibleIncludes(txt, frag.costeFirma), `${lang}/confirmacion-fichaje: no se ve el coste «${frag.costeFirma}» en el panel`);
  check(visibleIncludes(txt, frag.confFichaje), `${lang}/confirmacion-fichaje: el botón armado no se lee «${frag.confFichaje}»`);
  await hirePrep.first().click();
  await page.waitForTimeout(800);

  /* el diario: la noticia de arranque y las del despido/fichaje, traducidas */
  await clearMissing();
  await abrirModal('noticias');
  await page.waitForTimeout(500);
  miss = await missingNow();
  txt = await textoModal();
  console.log(`  ${lang}/noticias: fallback=${miss.length}`);
  check(miss.length === 0, `${lang}/noticias: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(txt.toLowerCase().includes(frag.noticia.toLowerCase()), `${lang}/noticias: no se ve la noticia de arranque «${frag.noticia}»`);
  check(txt.toLowerCase().includes(frag.despido.toLowerCase()), `${lang}/noticias: no se ve la noticia del despido «${frag.despido}»`);
  check(!/\{(name|role|n|y)\}/.test(txt), `${lang}/noticias: huecos sin rellenar visibles`);

  /* el informe del asesor desde la tira del escritorio — ojo: la tira
     NUNCA abre la ficha por pestañas, abre el informe con la frase del
     profesional (superficie distinta desde siempre); la ficha viva se
     alcanza por el camino honesto que el propio informe ofrece */
  await cerrarTodo();
  await clearMissing();
  await page.locator('.staff-card[data-staff="medico"]').first().click();
  await page.waitForTimeout(500);
  /* la tarjeta abre primero el popover del feed: el informe sale por su
     botón de pie «Ficha», el camino real del usuario (F-27a) */
  const fichaMed = page.locator('#feedpop [data-feedficha]:visible');
  if (await fichaMed.count()) await fichaMed.first().click();
  await page.waitForTimeout(800);
  miss = await missingNow();
  txt = await textoModal();
  const tituloMed = await page.evaluate(() => document.querySelector('#modal-title')?.textContent || '');
  console.log(`  ${lang}/modal-empleado: fallback=${miss.length} título=«${tituloMed}»`);
  check(miss.length === 0, `${lang}/modal-empleado: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  /* F4.4: el comparador del puesto OCUPADO desde el pie de la ficha —
     el camino real del usuario se ejercita de verdad: «Ver todos los
     empleados» del informe abre la rejilla, la FICHA del médico abre el
     modal por pestañas y el botón se lee en el idioma antes de pulsarlo;
     la tabla enfrenta al titular (con su marca) con el mercado: coste
     total del cambio y la nota de lo no transferible, todo traducido */
  await page.locator('#modal-body [data-open="empleados"]').first().click();
  await page.waitForTimeout(1000);
  await page.locator('.empcard[data-role="medico"] [data-open="empleado"]').first().click();
  await page.waitForTimeout(800);
  miss = await missingNow();
  txt = await textoModal();
  check(miss.length === 0, `${lang}/ficha-empleado: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(visibleIncludes(txt, frag.cmpMercado), `${lang}/ficha-empleado: no se ve el botón «${frag.cmpMercado}» en el pie de la ficha`);
  await page.locator('.emp__foot [data-open="contratar"][data-arg="medico"]').first().click();
  await page.waitForTimeout(800);
  miss = await missingNow();
  txt = await textoModal();
  console.log(`  ${lang}/comparador-ocupado: fallback=${miss.length}`);
  check(miss.length === 0, `${lang}/comparador-ocupado: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(visibleIncludes(txt, frag.cmpEnPuesto), `${lang}/comparador-ocupado: no se ve la marca del titular «${frag.cmpEnPuesto}»`);
  check(visibleIncludes(txt, frag.cmpCosteTotal), `${lang}/comparador-ocupado: no se ve la dimensión «${frag.cmpCosteTotal}»`);
  check(visibleIncludes(txt, frag.cmpNoTransfiere), `${lang}/comparador-ocupado: la nota no nombra lo no transferible «${frag.cmpNoTransfiere}»`);
  check(visibleIncludes(txt, frag.cmpHonesta), `${lang}/comparador-ocupado: no se ve el pie honesto «${frag.cmpHonesta}»`);
  check(!/\{(name|role|n|y|age)\}/.test(txt), `${lang}/comparador-ocupado: huecos sin rellenar visibles`);
  await cerrarTodo();
}

await page.evaluate(() => PCF.i18n.setLang('es'));
console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n de empleados verificado en pantalla (it/fr/de) y en inventario (7 idiomas)' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
