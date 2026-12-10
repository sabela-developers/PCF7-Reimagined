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
  'Mejores condiciones en fichajes y renovaciones.',
  'Informes de jugadores más precisos (menos horquilla).',
  'Más posibilidades de encontrar jugadores desconocidos.',
  'Mejora el conocimiento del rival antes del partido.',
  'Las sesiones de entrenamiento rinden más.',
  'La moral del vestuario se sostiene mejor.',
  'Ayuda a preparar variantes tácticas.',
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
  'Los porteros del club entrenan más rápido el juego aéreo.',
  'Los porteros del club entrenan más rápido colocación y anticipación.',
  'Los porteros del club entrenan más rápido el juego con los pies.',
  'Descubre debilidades del adversario: el informe del próximo rival es más fiable.',
  'Los menores de 21 entrenan más rápido con la estructura bien coordinada.',
  'Los equipos juveniles funcionan mejor y la progresión sub-21 rinde más.',
  'La progresión de los jóvenes se aprovecha mejor al entrenar.',
  'Las perlas suben al primer equipo más formadas técnicamente.',
  'Las perlas suben al primer equipo con mejor comprensión del juego.',
  'Las perlas suben al primer equipo con mejor evolución física.',
  'Las perlas suben al primer equipo más formadas en conjunto.',
  // pantalla: la bolsa de empleo
  'Puesto sin crear — el club no da cobertura a esta función',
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
/* F2: un curso en curso durante todo el recorrido — la ficha muestra el
   progreso traducido (semanas restantes) y el catálogo inscribible en cada
   idioma. No se juegan jornadas en este harness: el curso no termina. */
await page.evaluate(() => PCF.league.enrollCourse('secretario', 'investigacion_basica'));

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
      if (/\{(name|role|n|y|u|club|course)\}/.test(res)) pendientes.push(k.slice(0, 50) + ' -> ' + res.slice(0, 60));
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

const medirXModal = () => page.evaluate(() => {
  const el = document.querySelector('#modal-body');
  return el ? el.scrollWidth - el.clientWidth : -999;
});
const textoModal = () => page.evaluate(() => document.querySelector('#modal')?.innerText || '');
/* Las etiquetas de esta pantalla llevan text-transform: uppercase en CSS y
   innerText lo refleja: los positivos se comparan insensibles a caso. */
const visibleIncludes = (txt, needle) => txt.toLowerCase().includes(needle.toLowerCase());

const FRAG = {
  it: {
    dept: 'Direzione del club', despedir: 'Licenzia', jubila: 'va in pensione alla fine della prossima stagione',
    vacante: 'Posto vacante', coste: 'costo annuale', noticia: 'struttura sportiva', despido: 'licenziamento',
    medAttr: 'Monitoraggio',
    cursoElite: "Formazione d'élite", inscribir: 'Iscrivi', semanas: 'settimane',
    cursoActivo: 'Ricerca di base', restantes: 'settimane restanti',
    sinCrear: 'Posizione non creata', porteros: 'Allenatore dei portieri',
    porAttr: 'Riflessi', porSpec: 'si allenano più in fretta', cursoPorteros: 'Scuola portieri',
    fisio: 'Fisioterapista', fisioAttr: 'Riabilitazione', fisioSpec: 'Lesioni articolari',
    fisioDesc: 'articolari guariscono', cursoFisio: 'Tecniche di riabilitazione',
    notaEnf: 'accorciano le assenze',
    ojNac: 'Osservatore nazionale', ojAttr: 'Conoscenza', ojSpec: 'Categorie inferiori',
    ojDesc: 'giovanili altrui', cursoOj: 'Scouting nazionale',
    ojInt: 'Osservatore internazionale', ojIntAttr: 'Conoscenza internazionale', ojIntSpec: 'Europa',
    ojIntDesc: 'campionati europei', cursoOjInt: 'Scouting internazionale',
    ojJuv: 'Osservatore giovanile', ojJuvAttr: 'Proiezione', ojJuvSpec: 'Proiezione tecnica',
    ojJuvDesc: 'mercato nazionale', cursoOjJuv: 'Scouting giovanile',
  },
  fr: {
    dept: 'Direction du club', despedir: 'Licencier', jubila: 'part à la retraite à la fin de la saison prochaine',
    vacante: 'Poste vacant', coste: 'coût annuel', noticia: 'structure sportive', despido: 'licenciement',
    medAttr: 'Suivi médical',
    cursoElite: "Formation d'élite", inscribir: 'Inscrire', semanas: 'semaines',
    cursoActivo: 'Recherche de base', restantes: 'semaines restantes',
    sinCrear: 'Poste non créé', porteros: 'Entraîneur des gardiens',
    porAttr: 'Réflexes', porSpec: "s'entraînent plus vite", cursoPorteros: 'École des gardiens',
    fisio: 'Kinésithérapeute', fisioAttr: 'Rééducation', fisioSpec: 'Blessures articulaires',
    fisioDesc: 'articulaires guérissent', cursoFisio: 'Techniques de rééducation',
    notaEnf: 'raccourcissent les absences',
    ojNac: 'Recruteur national', ojAttr: 'Connaissance', ojSpec: 'Catégories inférieures',
    ojDesc: 'centres de formation adverses', cursoOj: 'Scouting national',
    ojInt: 'Recruteur international', ojIntAttr: 'Connaissance internationale', ojIntSpec: 'Europe',
    ojIntDesc: 'championnats européens', cursoOjInt: 'Scouting international',
    ojJuv: 'Recruteur junior', ojJuvAttr: 'Projection', ojJuvSpec: 'Projection technique',
    ojJuvDesc: 'marché national', cursoOjJuv: 'Scouting junior',
  },
  de: {
    dept: 'Klubleitung', despedir: 'Entlassen', jubila: 'geht am Ende der nächsten Saison in den Ruhestand',
    vacante: 'Vakante Stelle', coste: 'Jahreskosten', noticia: 'sportliche Struktur', despido: 'Entlassung',
    medAttr: 'Nachsorge',
    cursoElite: 'Elite-Ausbildung', inscribir: 'Einschreiben', semanas: 'Wochen',
    cursoActivo: 'Grundlegende Recherche', restantes: 'Wochen verbleibend',
    sinCrear: 'Position nicht geschaffen', porteros: 'Torwarttrainer',
    porAttr: 'Reflexe', porSpec: 'trainieren mit seiner Methode schneller', cursoPorteros: 'Torwartschule',
    fisio: 'Physiotherapeut', fisioAttr: 'Rehabilitation', fisioSpec: 'Gelenkverletzungen',
    fisioDesc: 'Gelenkverletzungen heilen schneller', cursoFisio: 'Rehabilitationstechniken',
    notaEnf: 'die Ausfälle ihrer Familie',
    ojNac: 'Nationalscout', ojAttr: 'Kenntnis', ojSpec: 'Untere Ligen',
    ojDesc: 'fremden Akademien', cursoOj: 'Nationales Scouting',
    ojInt: 'Internationaler Scout', ojIntAttr: 'Internationale Kenntnis', ojIntSpec: 'Europa',
    ojIntDesc: 'europäischen Ligen', cursoOjInt: 'Internationales Scouting',
    ojJuv: 'Jugendscout', ojJuvAttr: 'Projektion', ojJuvSpec: 'Technische Projektion',
    ojJuvDesc: 'nationalen Markt', cursoOjJuv: 'Jugend-Scouting',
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
  check(visibleIncludes(txt, frag.dept), `${lang}/empleados: no se ve el departamento «${frag.dept}»`);
  check(visibleIncludes(txt, frag.despedir), `${lang}/empleados: no se ve el botón «${frag.despedir}»`);
  check(visibleIncludes(txt, frag.coste), `${lang}/empleados: no se ve «${frag.coste}» en la barra`);
  check(visibleIncludes(txt, frag.jubila), `${lang}/empleados: no se ve el aviso de jubilación «${frag.jubila}»`);
  check(visibleIncludes(txt, frag.medAttr), `${lang}/empleados: no se ve el atributo clínico «${frag.medAttr}» (homónimo)`);
  /* F2: formación — curso de élite en el catálogo, botón de inscribir,
     duración en semanas y el curso en curso con sus semanas restantes */
  check(visibleIncludes(txt, frag.cursoElite), `${lang}/empleados: no se ve el curso «${frag.cursoElite}»`);
  check(visibleIncludes(txt, frag.inscribir), `${lang}/empleados: no se ve el botón «${frag.inscribir}»`);
  check(visibleIncludes(txt, frag.semanas), `${lang}/empleados: no se ven las duraciones en «${frag.semanas}»`);
  check(visibleIncludes(txt, frag.cursoActivo), `${lang}/empleados: no se ve el curso en curso «${frag.cursoActivo}»`);
  check(visibleIncludes(txt, frag.restantes), `${lang}/empleados: no se ven las «${frag.restantes}» del curso en curso`);
  /* F3.1: la bolsa de empleo — literal de puesto sin crear, ficha del
     entrenador de porteros contratado (rol, característica, descripción del
     efecto de su especialidad) y su curso nuevo en el catálogo */
  check(visibleIncludes(txt, frag.sinCrear), `${lang}/empleados: no se ve el puesto sin crear «${frag.sinCrear}»`);
  check(visibleIncludes(txt, frag.porteros), `${lang}/empleados: no se ve el rol «${frag.porteros}»`);
  check(visibleIncludes(txt, frag.porAttr), `${lang}/empleados: no se ve la característica «${frag.porAttr}»`);
  check(visibleIncludes(txt, frag.porSpec), `${lang}/empleados: no se ve el efecto de la especialidad «${frag.porSpec}»`);
  check(visibleIncludes(txt, frag.cursoPorteros), `${lang}/empleados: no se ve el curso nuevo «${frag.cursoPorteros}»`);
  /* F3.2: el cuerpo médico — rol, característica nueva, nombre y efecto de
     la especialidad del fisio contratado y su curso nuevo en la ficha */
  check(visibleIncludes(txt, frag.fisio), `${lang}/empleados: no se ve el rol «${frag.fisio}»`);
  check(visibleIncludes(txt, frag.fisioAttr), `${lang}/empleados: no se ve la característica «${frag.fisioAttr}»`);
  check(visibleIncludes(txt, frag.fisioSpec), `${lang}/empleados: no se ve la especialidad «${frag.fisioSpec}»`);
  check(visibleIncludes(txt, frag.fisioDesc), `${lang}/empleados: no se ve el efecto «${frag.fisioDesc}»`);
  check(visibleIncludes(txt, frag.cursoFisio), `${lang}/empleados: no se ve el curso «${frag.cursoFisio}»`);
  /* F3.3: el scouting nacional — rol, característica nueva, nombre y efecto
     de la especialidad de inferiores del ojeador contratado y su curso */
  check(visibleIncludes(txt, frag.ojNac), `${lang}/empleados: no se ve el rol «${frag.ojNac}»`);
  check(visibleIncludes(txt, frag.ojAttr), `${lang}/empleados: no se ve la característica «${frag.ojAttr}»`);
  check(visibleIncludes(txt, frag.ojSpec), `${lang}/empleados: no se ve la especialidad «${frag.ojSpec}»`);
  check(visibleIncludes(txt, frag.ojDesc), `${lang}/empleados: no se ve el efecto «${frag.ojDesc}»`);
  check(visibleIncludes(txt, frag.cursoOj), `${lang}/empleados: no se ve el curso «${frag.cursoOj}»`);
  /* F3.4: el scouting internacional — rol, característica nueva, nombre de
     la especialidad de región (fila geográfica reutilizada), efecto y curso */
  check(visibleIncludes(txt, frag.ojInt), `${lang}/empleados: no se ve el rol «${frag.ojInt}»`);
  check(visibleIncludes(txt, frag.ojIntAttr), `${lang}/empleados: no se ve la característica «${frag.ojIntAttr}»`);
  check(visibleIncludes(txt, frag.ojIntSpec), `${lang}/empleados: no se ve la especialidad «${frag.ojIntSpec}»`);
  check(visibleIncludes(txt, frag.ojIntDesc), `${lang}/empleados: no se ve el efecto «${frag.ojIntDesc}»`);
  check(visibleIncludes(txt, frag.cursoOjInt), `${lang}/empleados: no se ve el curso «${frag.cursoOjInt}»`);
  /* F3.5: el scouting juvenil — rol, característica nueva, nombre y efecto
     de la especialidad de proyección de mercado y su curso nuevo */
  check(visibleIncludes(txt, frag.ojJuv), `${lang}/empleados: no se ve el rol «${frag.ojJuv}»`);
  check(visibleIncludes(txt, frag.ojJuvAttr), `${lang}/empleados: no se ve la característica «${frag.ojJuvAttr}»`);
  check(visibleIncludes(txt, frag.ojJuvSpec), `${lang}/empleados: no se ve la especialidad «${frag.ojJuvSpec}»`);
  check(visibleIncludes(txt, frag.ojJuvDesc), `${lang}/empleados: no se ve el efecto «${frag.ojJuvDesc}»`);
  check(visibleIncludes(txt, frag.cursoOjJuv), `${lang}/empleados: no se ve el curso «${frag.cursoOjJuv}»`);
  check(!/\{(name|role|n|y|course)\}/.test(txt), `${lang}/empleados: huecos sin rellenar visibles`);
  await page.screenshot({ path: `${outDir}/i18n-staff-${lang}.png` });

  /* F3.2: la enfermería — la nota de la gramática del cuerpo médico y la
     tarjeta del fisio contratado, traducidas en vivo. OJO deuda descubierta
     de OTRA zona: las descripciones de FORMATION_INFO (alineación) nunca
     tuvieron fila en T — son invisibles al extractor estático al pasar por
     variable. No son de esta hornada: se aísla la medición entrando por
     entrenamiento y limpiando antes de renderizar lesionados, para medir
     solo el render de la enfermería. Queda anotada en PENDIENTE-PANTALLAS. */
  await clearMissing();
  await cerrarTodo();
  await abrirModal('alineacion');
  await page.locator('#screen [data-open="entrenamiento"]').first().click();
  await page.waitForTimeout(700);
  await clearMissing();
  await page.locator('#screen [data-open="lesionados"]').first().click();
  await page.waitForTimeout(800);
  miss = await missingNow();
  txt = await page.evaluate(() => document.querySelector('#screen')?.innerText || '');
  const nMedic = await page.evaluate(() => document.querySelectorAll('.les__medic').length);
  console.log(`  ${lang}/lesionados: fallback=${miss.length} tarjetas médicas=${nMedic}`);
  check(miss.length === 0, `${lang}/lesionados: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(visibleIncludes(txt, frag.notaEnf), `${lang}/lesionados: no se ve la nota del cuerpo médico «${frag.notaEnf}»`);
  check(nMedic === 1, `${lang}/lesionados: tarjeta del fisio contratado en enfermería: ${nMedic}`);
  check(visibleIncludes(txt, frag.fisio), `${lang}/lesionados: no se ve el rol del fisio «${frag.fisio}» en la tarjeta`);
  await cerrarTodo();

  /* despedir al preparador: la vacante y el mercado de candidatos (la
     pantalla de empleados se reabre: el bloque de la enfermería la cerró) */
  await abrirModal('empleados');
  await page.waitForTimeout(600);
  await clearMissing();
  await page.locator('[data-action="fire-staff"][data-arg="preparador"]').first().click();
  await page.waitForTimeout(900);
  miss = await missingNow();
  txt = await textoModal();
  ox = await medirXModal();
  /* los puestos sin crear de las hornadas muestran siempre su mercado: la
     cuenta de la vacante del preparador se mide por rol */
  const nCands = await page.evaluate(() =>
    document.querySelectorAll('[data-action="hire-staff"][data-arg^="preparador:"]').length);
  console.log(`  ${lang}/vacante: fallback=${miss.length} overflowX=${ox} candidatos=${nCands}`);
  check(miss.length === 0, `${lang}/vacante: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  check(ox <= 0, `${lang}/vacante: rebosado lateral de ${ox}px`);
  check(nCands === 3, `${lang}/vacante: candidatos del mercado: ${nCands}`);
  check(visibleIncludes(txt, frag.vacante), `${lang}/vacante: no se ve «${frag.vacante}»`);
  check(!/\{(name|role|n|y)\}/.test(txt), `${lang}/vacante: huecos sin rellenar visibles`);
  await page.screenshot({ path: `${outDir}/i18n-staff-vacante-${lang}.png` });

  /* fichar de vuelta al primer candidato del preparador para dejar la
     plantilla entera (selector explícito: la bolsa de la hornada también
     muestra botones de fichar de otros puestos sin crear) */
  await page.locator('[data-action="hire-staff"][data-arg="preparador:0"]').first().click();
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

  /* el modal de empleado desde la tira del escritorio */
  await cerrarTodo();
  await clearMissing();
  await page.locator('.staff-card[data-staff="medico"]').first().click();
  await page.waitForTimeout(800);
  miss = await missingNow();
  const tituloMed = await page.evaluate(() => document.querySelector('#modal-title')?.textContent || '');
  console.log(`  ${lang}/modal-empleado: fallback=${miss.length} título=«${tituloMed}»`);
  check(miss.length === 0, `${lang}/modal-empleado: fallback español: ${miss.slice(0, 5).join(' | ')}`);
  await cerrarTodo();
}

await page.evaluate(() => PCF.i18n.setLang('es'));
console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n de empleados verificado en pantalla (it/fr/de) y en inventario (7 idiomas)' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
