/* Auditoría de cobertura del catálogo del asesor (T5 —
   docs/PENDIENTE-SEGUNDO-ENTRENADOR.md, spec SEGUNDO-ENTRENADOR §07.11).
   NO es un smoke de paso/fallo: es un instrumento de medición. Recorre la
   malla nivel del asesor (0-5) × los 11 temas × 8 contextos de plantilla
   (formación 4-4-2/3-5-2 × presión baja/alta × con/sin datos de rival) en
   una carrera real La Liga 2000/01 y cuenta por celda:

   - brutas: combinaciones válidas del catálogo tras la puerta de nivel
     (deduplicadas solo de exactos — el id es la firma de generación);
   - mecanismos: claves advisorMechanismKey distintas (spec §07.8: dos
     propuestas que solo cambian el jugador son LA MISMA por mecanismo);
   - inviables: tarjetas con participantes fuera del once (alarma de
     integridad — el catálogo se construye del once vivo, debe ser 0);
   - concentración de protagonista (spec §07.10): cuota del jugador más
     repetido entre las tarjetas con participantes.

   Decisiones declaradas (ver docs/TACTICA-COBERTURA.md):
   - La malla corre con el staff NEUTRO (sin especialidad ni preparador):
     el nivel base es entonces exactamente el efectivo en los 11 temas, y
     la cobertura +1 de T2 queda medida por separado en su propio harness.
   - «Formación de 3/4 defensas» es el dibujo posicional real aplicado por
     la vía del usuario (PCFPRO.onApplyPredefined — el puente manager);
     los jugadores conservan su demarcación innata, como en el juego.
   - La dimensión rival se controla por mutación en vivo de opponentPlayers
     y awayName (la siembra los repone en cada reseed del puente).
   - Alarmas documentadas: solo integridad (inviables, monotonía de nivel,
     pool vacío a nivel 5, errores de página). Los déficits de cobertura
     son DATO del informe, no fallo — el script siempre emite el informe.

   Uso: node tools/visual/audita-asesor.mjs [url]
   Salida: artifacts/visual/cobertura-asesor.json + resumen por consola. */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(path => existsSync(path));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', error => errors.push(`PAGEERROR: ${error.message}`));
page.on('console', message => {
  if (message.type() === 'error' && !message.text().includes('favicon')
    && !message.text().startsWith('Failed to load resource')) errors.push(message.text().slice(0, 180));
});

const clickVisible = async locator => {
  for (let i = 0; i < await locator.count(); i++) {
    const candidate = locator.nth(i);
    if (await candidate.isVisible()) { await candidate.click(); return true; }
  }
  return false;
};

/* Carrera real La Liga 2000/01 — misma secuencia de arranque que
   smoke-tacpro (el catálogo necesita el puente manager: rival real,
   staff real, plantilla real con banquillo). */
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(700);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(700);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const yearPanel = page.locator('[data-ts="ypanel"]').first();
if (await yearPanel.count()) await yearPanel.click();
const year = page.locator('[data-ts="year:2000/2001"]').first();
if (!await year.count()) throw new Error('teamsel: no aparece la temporada 2000/01');
await year.click();
await page.waitForTimeout(500);
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!await club.count()) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(6500);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});

if (!await clickVisible(page.locator('[data-open="tacticas"]'))) throw new Error('no hay acceso visible a Tácticas');
await page.waitForTimeout(700);
/* La pizarra vive en un Shadow DOM (trasplante): la fachada liga
   `document` al shadowRoot — el eval es DIRECTO para capturar el
   documento local, no (0, eval) que ejecutaría en el ámbito global. */
await page.waitForFunction(() => {
  const host = document.querySelector('#scr-body [data-tacpro]');
  return !!(host && host.contentDocument && host.contentDocument.querySelector('.tac-v2') && window.PCFPRO);
}, null, { timeout: 15000 });
await page.waitForTimeout(900);
const frame = {
  evaluate: (fn, arg) => page.evaluate(
    ({ src, arg }) => {
      const host = globalThis.document.querySelector('[data-tacpro]');
      const document = host.contentDocument;
      const run = eval('(' + src + ')');
      return run(arg);
    },
    { src: typeof fn === 'string' ? fn : fn.toString(), arg }
  ),
};

/* La malla completa corre dentro de la página: cada celda es una llamada
   real a buildAdvisorCatalog vía PCFPRO.advisorAudit tras la cirugía de
   contexto correspondiente. Los contextos se aplican de fuera adentro:
   formación (reseed del puente) → presión (snapshot+applyManagerSeed) →
   rival (mutación viva) → nivel (mutación viva del asistente). */
const grid = await frame.evaluate(() => {
  const TOPICS = ['diagnostico', 'ataque', 'defensa', 'dual', 'jugadas', 'roles', 'asociaciones', 'planes', 'esquemas', 'rival', 'energia'];
  const FORMATIONS = [
    { id: '4-4-2', tag: '4def' },
    { id: '3-5-2', tag: '3def' },
  ];
  const PRESSURES = [
    { tag: 'baja', lineX: 0.30 },
    { tag: 'alta', lineX: 0.68 },
  ];
  const LEVELS = [0, 1, 2, 3, 4, 5];
  const out = { cells: [], warnings: [], meta: {} };

  /* Estado original para restaurar el rival entre brazos. */
  const originalOpp = PCFPRO.opponentPlayers.map(p => ({ ...p }));
  const originalAway = PCFPRO.state.awayName || '';
  out.meta.awayName = originalAway;
  out.meta.oppCount = originalOpp.length;
  out.meta.assistant = PCFPRO.state.assistant
    ? { name: PCFPRO.state.assistant.name, level: PCFPRO.state.assistant.level, spec: PCFPRO.state.assistant.specialtyId } : null;
  if (!PCFPRO.state.assistant) { out.warnings.push('sin asistente: la malla no puede fijar nivel'); return out; }

  /* OJO: la siembra del puente (onApplyPredefined → seedTacPro) RECREA
     el objeto assistant en cada reseed — mutar una referencia capturada
     sería mutar un objeto huérfano. Todo acceso es al objeto vivo. */
  const liveAssistant = () => PCFPRO.state.assistant;

  /* Staff neutro declarado: sin especialidad ni preparador — el nivel
     base ES el efectivo en los 11 temas (la cobertura +1 de T2 ya tiene
     su medición en smoke-tacpro). */
  const neutralize = () => {
    const assistant = liveAssistant();
    if (assistant) {
      assistant.specialtyId = '';
      assistant.specialty = '';
      assistant.hasTacticalAnalyst = false;
    }
    PCFPRO.state.fitnessCoach = null;
  };

  const measureCell = (topic) => {
    const audit = PCFPRO.advisorAudit(topic);
    const viable = audit.detail.filter(d => d.viable);
    const mechs = new Set(viable.map(d => d.mech));
    /* Frecuencia por mecanismo real: cuántas combinaciones brutas cuelgan
       de cada clave — la medida exacta de la densidad de renombrado. */
    const mechCounts = {};
    viable.forEach(d => { mechCounts[d.mech] = (mechCounts[d.mech] || 0) + 1; });
    /* Concentración de protagonista: cuota del jugador más repetido
       entre las tarjetas que tienen participantes. */
    const withParts = viable.filter(d => d.parts.length);
    const freq = {};
    withParts.forEach(d => d.parts.forEach(id => { freq[id] = (freq[id] || 0) + 1; }));
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
    return {
      brutas: viable.length,
      mecanismos: mechs.size,
      mechCounts,
      inviables: audit.detail.length - viable.length,
      pool: audit.pool,
      kinds: audit.kinds,
      nivelMedido: audit.level,
      nivelEfectivo: audit.effectiveLevel,
      star: withParts.length && top ? { id: top[0], share: Math.round((top[1] / withParts.length) * 1000) / 1000 } : null,
      context: audit.context,
    };
  };

  for (const formation of FORMATIONS) {
    /* Formación por la vía real del usuario: el puente manager la
       escribe en el save y re-siembra la página entera. */
    const coords = PCFPRO.FORMATIONS[formation.id] && PCFPRO.FORMATIONS[formation.id][0];
    const applied = PCFPRO.onApplyPredefined(formation.id, coords, formation.id);
    if (!applied) { out.warnings.push(`formación ${formation.id}: onApplyPredefined devolvió false`); continue; }
    neutralize();
    for (const pressure of PRESSURES) {
      const snap = PCFPRO.snapshot();
      snap.slots[snap.activeSlot].pressureLineX = pressure.lineX;
      PCFPRO.applyManagerSeed();
      neutralize();
      for (const withRival of [true, false]) {
        if (withRival) {
          PCFPRO.opponentPlayers.length = 0;
          PCFPRO.opponentPlayers.push(...originalOpp.map(p => ({ ...p })));
          PCFPRO.state.awayName = originalAway;
        } else {
          PCFPRO.opponentPlayers.length = 0;
          PCFPRO.state.awayName = 'Rival';
        }
        neutralize();
        for (const level of LEVELS) {
          const assistant = liveAssistant();
          if (!assistant) { out.warnings.push('assistant perdido tras reseed'); break; }
          assistant.level = level;
          for (const topic of TOPICS) {
            const cell = measureCell(topic);
            out.cells.push({
              formacion: formation.tag, presion: pressure.tag,
              rival: withRival, nivel: level, tema: topic, ...cell,
            });
          }
        }
      }
    }
  }
  /* Brazo auxiliar de estrés físico (spec §07.4: la energía media y la
     distribución del esfuerzo son eje del perfil de plantilla). Sin él
     el tema energía quedaría medido trivialmente — el día 1 nadie llega
     cansado y la única tarjeta honesta es la de «buen punto». Cirugía:
     cuatro titulares a energías 58-80% con duties ofensivos en tres de
     ellos, medido con y sin preparador físico (su catálogo profundo de
     recorrido a medida es exclusivo del preparador — T2). Contexto fijo:
     4-4-2, presión baja, con rival. */
  out.auxEnergia = [];
  try {
    const coords = PCFPRO.FORMATIONS['4-4-2'] && PCFPRO.FORMATIONS['4-4-2'][0];
    PCFPRO.onApplyPredefined('4-4-2', coords, '4-4-2');
    const snap = PCFPRO.snapshot();
    snap.slots[snap.activeSlot].pressureLineX = 0.30;
    PCFPRO.applyManagerSeed();
    PCFPRO.opponentPlayers.length = 0;
    PCFPRO.opponentPlayers.push(...originalOpp.map(p => ({ ...p })));
    PCFPRO.state.awayName = originalAway;
    neutralize();
    const xi = PCFPRO.state.players.filter(p => !p.bench && p.dem !== 'POR');
    const surgery = [];
    const targets = xi.filter(p => p.dem === 'MED' || p.dem === 'DEL').slice(0, 4);
    /* 52/66/70 abren las tarjetas de descanso y la de presión colectiva
       (3 cansados con intensidad 3); 78 con duty ofensivo es candidato
       del recorrido a medida del preparador. */
    const energies = [52, 66, 70, 78];
    targets.forEach((p, i) => {
      surgery.push({ p, en: p.en, duty: p.duty });
      p.en = energies[i];
      if (i >= 1) p.duty = i === 3 ? 'Libertad Total' : 'Subir al Ataque';
    });
    for (const withCoach of [false, true]) {
      PCFPRO.state.fitnessCoach = withCoach ? { name: 'Preparador Auditoría', level: 3, role: 'Preparador físico' } : null;
      for (const level of LEVELS) {
        const assistant = liveAssistant();
        if (!assistant) break;
        assistant.level = level;
        const cell = measureCell('energia');
        out.auxEnergia.push({
          preparador: withCoach, nivel: level, tema: 'energia',
          formacion: '4def', presion: 'baja', rival: true, ...cell,
        });
      }
    }
    surgery.forEach(({ p, en, duty }) => { p.en = en; p.duty = duty; });
    out.meta.energyStress = targets.map((p, i) => ({ id: p.id, dem: p.dem, en: energies[i] }));
  } catch (error) {
    out.warnings.push(`brazo energía: ${error.message}`);
  }
  out.meta.pressCheck = PCFPRO.state.slots[PCFPRO.state.activeSlot].pressureLineX;
  return out;
});

if (!grid || !grid.cells || !grid.cells.length) {
  console.error('AUDITORÍA: sin celdas — la medición no arrancó', JSON.stringify(grid && grid.warnings));
  await browser.close();
  process.exit(1);
}

/* ————— Agregación del informe ————— */
const cells = grid.cells;
const byTopicLevel = new Map();
for (const cell of cells) {
  const key = `${cell.tema}|${cell.nivel}`;
  if (!byTopicLevel.has(key)) byTopicLevel.set(key, []);
  byTopicLevel.get(key).push(cell);
}
const summarize = list => {
  const mech = list.map(c => c.mecanismos);
  const brutas = list.map(c => c.brutas);
  const min = arr => Math.min(...arr), max = arr => Math.max(...arr);
  const mean = arr => Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10;
  const starShares = list.map(c => c.star ? c.star.share : 0);
  return {
    n: list.length,
    mechMin: min(mech), mechMax: max(mech), mechMean: mean(mech),
    brutasMin: min(brutas), brutasMax: max(brutas), brutasMean: mean(brutas),
    inviables: list.reduce((s, c) => s + c.inviables, 0),
    starMax: Math.max(...starShares),
  };
};

const TOPICS = ['diagnostico', 'ataque', 'defensa', 'dual', 'jugadas', 'roles', 'asociaciones', 'planes', 'esquemas', 'rival', 'energia'];
const LEVELS = [0, 1, 2, 3, 4, 5];
const rows = [];
for (const topic of TOPICS) {
  for (const level of LEVELS) {
    const list = byTopicLevel.get(`${topic}|${level}`) || [];
    rows.push({ tema: topic, nivel: level, ...summarize(list) });
  }
}

/* Alarmas de integridad documentadas (no de cobertura): */
const alarms = [];
for (const cell of cells) {
  if (cell.inviables > 0) alarms.push(`inviables en ${cell.tema} n${cell.nivel} ${cell.formacion}/${cell.presion}/rival:${cell.rival} (${cell.inviables})`);
}
for (const topic of TOPICS) {
  for (const cell of cells.filter(c => c.tema === topic && c.nivel === 5)) {
    if (cell.brutas === 0) alarms.push(`pool VACÍO a nivel 5 en ${topic} (${cell.formacion}/${cell.presion}/rival:${cell.rival})`);
  }
}
/* Monotonía: la puerta de nivel solo abre — brutas(n+1) >= brutas(n) en
   el mismo contexto. */
for (const formation of ['4def', '3def']) {
  for (const presion of ['baja', 'alta']) {
    for (const rival of [true, false]) {
      for (const topic of TOPICS) {
        const series = LEVELS.map(level => cells.find(c => c.formacion === formation && c.presion === presion
          && c.rival === rival && c.tema === topic && c.nivel === level));
        for (let i = 0; i + 1 < series.length; i++) {
          if (series[i] && series[i + 1] && series[i + 1].brutas < series[i].brutas) {
            alarms.push(`no monótono: ${topic} ${formation}/${presion}/rival:${rival} n${i}=${series[i].brutas} > n${i + 1}=${series[i + 1].brutas}`);
          }
        }
      }
    }
  }
}

/* Verificación cruzada intención↔medida: el contexto registrado por la
   propia superficie debe coincidir con la celda declarada — incluido el
   nivel del asesor (la mutación viva debe morder de verdad tras cada
   reseed del puente). */
let contextMismatches = 0;
let levelMismatches = 0;
for (const cell of cells) {
  const c = cell.context || {};
  const expectedPress = cell.presion === 'alta' ? 68 : 30;
  const okPress = Math.abs((c.pressHeight || 0) - expectedPress) <= 1;
  const okRival = !!c.rival === cell.rival;
  const okForm = (cell.formacion === '4def' && c.formation === '4-4-2') || (cell.formacion === '3def' && c.formation === '3-5-2');
  if (!okPress || !okRival || !okForm) contextMismatches++;
  if (cell.nivelMedido !== cell.nivel) levelMismatches++;
}
if (contextMismatches) alarms.push(`contexto declarado≠medido en ${contextMismatches} celdas`);
if (levelMismatches) alarms.push(`nivel declarado≠medido en ${levelMismatches} celdas`);

/* ————— Déficits frente al objetivo del spec §07.11 (100/celda) —————
   Documentados en el propio output, sin inflar el contador: las dos
   lecturas honestas (mecanismos reales y combinaciones brutas) y los
   huecos estructurales que la medición deja al descubierto. */
const OBJETIVO = 100;
const cellsUnderMech = cells.filter(c => c.mecanismos < OBJETIVO).length;
const cellsUnderBrutas = cells.filter(c => c.brutas < OBJETIVO).length;
const maxMech = Math.max(...cells.map(c => c.mecanismos));
const maxMechCell = cells.find(c => c.mecanismos === maxMech);
/* Apertura por nivel: qué añade cada nivel sobre el anterior en brutas
   medias por tema — los niveles que no abren nada en ningún tema quedan
   nombrados (hueco estructural de la puerta). */
const apertura = {};
for (const topic of TOPICS) {
  const medias = LEVELS.map(level => {
    const list = cells.filter(c => c.tema === topic && c.nivel === level);
    return list.reduce((s, c) => s + c.brutas, 0) / Math.max(1, list.length);
  });
  apertura[topic] = medias.map((media, index) => index === 0 ? 0 : Math.round((media - medias[index - 1]) * 10) / 10);
}
const nivelesMuertos = LEVELS.slice(1).filter((level, index) =>
  TOPICS.every(topic => (apertura[topic][index + 1] || 0) === 0));
const deficits = {
  objetivoPorCelda: OBJETIVO,
  celdasBajoObjetivoMecanismos: `${cellsUnderMech}/${cells.length}`,
  celdasBajoObjetivoBrutas: `${cellsUnderBrutas}/${cells.length}`,
  maximoMecanismosMedido: maxMech,
  celdaDelMaximo: maxMechCell ? `${maxMechCell.tema} n${maxMechCell.nivel} ${maxMechCell.formacion}/${maxMechCell.presion}/rival:${maxMechCell.rival}` : null,
  nivelesSinAperturaPropia: nivelesMuertos,
  aperturaBrutasPorNivel: apertura,
};

const report = {
  meta: {
    fecha: new Date().toISOString(),
    url,
    objetivo: 'spec §07.11 — 100 combinaciones válidas distintas por celda nivel × perfil × familia',
    malla: 'nivel 0-5 × 11 temas × formación{4-4-2,3-5-2} × presión{baja 30%, alta 68%} × rival{con,sin datos} — staff neutro (sin especialidad ni preparador: nivel base = nivel efectivo)',
    celdas: cells.length,
    auxiliar: 'brazo energía: estrés físico (4 titulares al 52-78%) × nivel 0-5 × con/sin preparador, contexto 4-4-2/presión baja/con rival',
    carrera: grid.meta,
  },
  rows,
  cells,
  auxEnergia: grid.auxEnergia || [],
  deficits,
  warnings: grid.warnings || [],
  alarms,
  pageErrors: errors,
};

await writeFile(`${outDir}/cobertura-asesor.json`, JSON.stringify(report, null, 1));

/* ————— Salida por consola ————— */
console.log(`\nAUDITORÍA DE COBERTURA DEL ASESOR — ${cells.length} celdas (nivel × tema × contexto)`);
console.log(`carrera: La Liga 2000/01 Real Madrid, día 1, rival ${grid.meta.awayName} (${grid.meta.oppCount} fichas), staff neutro\n`);
console.log('tema          nivel  mecanismos min-med-max   brutas min-med-max    starMax');
for (const row of rows) {
  const mechMean = Math.round((row.mechMean) * 10) / 10;
  const brutasMean = Math.round((row.brutasMean) * 10) / 10;
  console.log(
    `${row.tema.padEnd(13)} n${row.nivel}    ${String(row.mechMin).padStart(3)}-${String(mechMean).padStart(5)}-${String(row.mechMax).padEnd(3)}     ${String(row.brutasMin).padStart(3)}-${String(brutasMean).padStart(5)}-${String(row.brutasMax).padEnd(3)}      ${Math.round(row.starMax * 100)}%`
  );
}
/* Brazo auxiliar de energía con estrés físico. */
const aux = grid.auxEnergia || [];
if (aux.length) {
  console.log('\nbrazo auxiliar energía (estrés físico 52-78%, 4 titulares):');
  console.log('preparador  nivel  mecanismos  brutas  starMax');
  for (const withCoach of [false, true]) {
    for (const level of LEVELS) {
      const cell = aux.find(c => c.preparador === withCoach && c.nivel === level);
      if (!cell) continue;
      console.log(`${withCoach ? 'con' : 'sin'}        n${level}    ${String(cell.mecanismos).padStart(3)}         ${String(cell.brutas).padStart(3)}     ${cell.star ? Math.round(cell.star.share * 100) + '%' : '-'}`);
    }
  }
}
if ((grid.warnings || []).length) {
  console.log('\nAVISOS DE LA MALLA:');
  grid.warnings.forEach(warning => console.log(`  · ${warning}`));
}

/* Bloque de déficits documentados en el propio output (aceptación T5). */
console.log(`\nDÉFICITS frente al objetivo spec §07.11 (${OBJETIVO} combinaciones/celda):`);
console.log(`  · mecanismos reales: ${deficits.celdasBajoObjetivoMecanismos} celdas por debajo del objetivo`
  + ` (máximo medido ${deficits.maximoMecanismosMedido} en ${deficits.celdaDelMaximo})`);
console.log(`  · combinaciones brutas: ${deficits.celdasBajoObjetivoBrutas} celdas por debajo de ${OBJETIVO}`);
console.log(`  · niveles sin apertura propia en ningún tema: ${deficits.nivelesSinAperturaPropia.length ? deficits.nivelesSinAperturaPropia.map(n => `n${n}`).join(', ') : 'ninguno'}`);
console.log('  · apertura marginal de brutas por nivel y tema (media en los 8 contextos):');
for (const topic of TOPICS) {
  console.log(`      ${topic.padEnd(13)} ${apertura[topic].map((v, i) => `n${i - 1}→n${i}:${i === 0 ? '—' : v}`).slice(1).join('  ')}`);
}

console.log(`\nintegridad: inviables totales ${rows.reduce((s, r) => s + r.inviables, 0)} · alarmas ${alarms.length} · errores de página ${errors.length}`);
if (alarms.length) {
  console.log('\nALARMAS DE INTEGRIDAD:');
  alarms.slice(0, 20).forEach(alarm => console.log(`  ! ${alarm}`));
}
if (errors.length) {
  console.log('\nERRORES DE PÁGINA:');
  errors.slice(0, 10).forEach(error => console.log(`  ! ${error}`));
}
console.log(`\ninforme completo: ${outDir}/cobertura-asesor.json`);

await browser.close();
if (errors.length) process.exit(1);
