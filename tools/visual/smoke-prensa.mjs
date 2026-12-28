/* smoke-prensa.mjs — e2e de PRENSA Y AFICIÓN (factory F2-5, spec
   docs/factory/specs/f2-prensa.md).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. TITULARES — la redacción elige una historia por jornada: goleada,
      crisis, racha, polémica, estrella y estándar caen en el diario con
      su categoría Prensa; dedupe por evento (el mismo día no repite).
   2. PRESIÓN Y CRISIS — el termómetro acumula el titular y decae; con
      calor alto y el equipo sin ganar se declara la crisis (junta y
      vestuario pagan el peaje); con victorias el ruido baja y la
      campaña se levanta. El gabinete (com_crisis) enfría la subida.
   3. GRADA → TAQUILLA — pressFans multiplica la demanda de
      gateEstimate: ánimo alto llena más que el base y la deserción
      menos; el tramo de resultados mueve el ánimo en la dirección
      correcta.
   4. RUEDA DE PRENSA — convocatoria real en la bandeja: confiado/
      prudente/provocador firman el tono y el resultado lo juzga en su
      día (confFx), 'delegar' exige gabinete y el silencio llega a su
      día como 'ausente'.
   5. UI — tarjeta 'prensa' en la bandeja con sus opciones y la línea
      de ánimo de la grada en Decisiones.
   6. PERSISTENCIA byte-equal de S.press.
   7. i18n ×7 de las claves nuevas.

   Uso: node tools/visual/smoke-prensa.mjs [url] [seed] */

import { harness, bootPartida } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. TITULARES ---------- */
console.log('\n=== 1. TITULARES ===');
const tit = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  /* rival fuerte y que NO sea derbi: ni pinchazo ni derbi ensucian la prueba */
  const rid = Object.keys(L.TEAM).find(k =>
    k !== L.U && L.TEAM[k].name && (L.TEAM[k].strength || 0) >= 80 && !L.boardIsDerby(L.U, k));
  const R = L.TEAM[rid];
  const info = (o, ug, rg, ev) => ({
    comp: 'liga', label: 'J1', outcome: o, ug, rg,
    userHome: true, neutral: false, rival: R, events: ev || []
  });
  const run = (last, o, ug, rg, ev) => {
    s.press.lastEv = -1;
    s.table[L.U].last = last;
    L.pressMatch(info(o, ug, rg, ev));
    return { news: s.news[0], heat: s.press.heat };
  };
  s.news = [];
  s.press = { heat: 50, fans: 1, crisis: false, conf: null, lastEv: -1 };
  const gol = run(['V', 'E', 'V'], 'V', 5, 0);          // exhibición
  const cri = run(['D', 'D', 'D'], 'D', 0, 1);          // 3 sin ganar → crisis (titular)
  s.press.crisis = false;
  const rac = run(['V', 'V', 'V', 'V'], 'V', 1, 0);     // racha ≥4
  const pol = run(['E'], 'E', 1, 1, [{ type: 'red', pid: s.squad[0].id }]); // polémica
  const pid2 = s.squad[1].id;
  s.matchStats = s.matchStats || {};
  s.matchStats[s.ev] = { rows: { [pid2]: { g: 2 } } };
  const est = run(['V'], 'V', 2, 1);                    // estrella con doblete
  delete s.matchStats[s.ev];
  const std = run(['E'], 'D', 0, 2);                    // estándar (derrota)
  /* dedupe: el mismo S.ev no escribe dos veces */
  const n0 = s.news.length;
  s.table[L.U].last = ['V'];
  L.pressMatch(info('V', 4, 0));
  const dup = s.news.length - n0;
  return {
    rid,
    gol: { key: gol.news.key, cat: gol.news.cat, heat: gol.heat },
    cri: { key: cri.news.key, cat: cri.news.cat, heat: cri.heat },
    rac: { key: rac.news.key, cat: rac.news.cat },
    pol: { key: pol.news.key, cat: pol.news.cat },
    est: { key: est.news.key, cat: est.news.cat },
    std: { key: std.news.key, cat: std.news.cat },
    dup
  };
});
console.log('  titulares:', JSON.stringify(tit));
check(tit.gol.cat === 'Prensa' && tit.gol.key.startsWith('Festival del'),
  `la goleada abre el diario (${tit.gol.key.slice(0, 40)})`);
check(tit.gol.heat < 50, `la exhibición enfría el termómetro (50→${tit.gol.heat})`);
check(tit.cri.cat === 'Prensa' && tit.cri.key.startsWith('Crisis en el'),
  `tres jornadas sin ganar son crisis (${tit.cri.key.slice(0, 40)})`);
check(tit.cri.heat > tit.gol.heat, `la crisis calienta (${tit.gol.heat}→${tit.cri.heat})`);
check(tit.rac.cat === 'Prensa' && tit.rac.key.includes('no conoce el freno'),
  `la racha de cuatro sueña en grande (${tit.rac.key.slice(0, 40)})`);
check(tit.pol.cat === 'Prensa' && tit.pol.key.startsWith('Polémica tras'),
  `la expulsión prende el debate (${tit.pol.key.slice(0, 40)})`);
check(tit.est.cat === 'Prensa' && tit.est.key.startsWith('Otra noche de'),
  `el doblete acapara la portada (${tit.est.key.slice(0, 40)})`);
check(tit.std.cat === 'Prensa' && tit.std.key.includes('deja deberes'),
  `la derrota desnuda deja deberes (${tit.std.key.slice(0, 40)})`);
check(tit.dup === 0, 'el mismo evento no titula dos veces');

/* ---------- 2. PRESIÓN Y CRISIS ---------- */
console.log('\n=== 2. PRESIÓN Y CRISIS ===');
const crisis = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const rid = Object.keys(L.TEAM).find(k => k !== L.U && L.TEAM[k].name && !L.boardIsDerby(L.U, k));
  const R = L.TEAM[rid];
  const info = o => ({ comp: 'liga', label: 'J', outcome: o, ug: o === 'V' ? 1 : 0, rg: o === 'V' ? 0 : 1, userHome: true, neutral: false, rival: R, events: [] });
  s.news = [];
  delete s.staff2.comunicacion;
  s.squad.forEach(p => { p.moral = 85; });
  L.board().confidence = 60;
  /* pre-declaración: calor alto + racha mala → se declara y cobra el peaje */
  s.press = { heat: 58, fans: 1, crisis: false, conf: null, lastEv: -1 };
  s.table[L.U].last = ['D', 'D', 'D'];
  L.pressMatch(info('D'));
  const declarada = {
    crisis: s.press.crisis,
    news: s.news.some(n => n.key.includes('declara la crisis')),
    moral: s.squad[0].moral,
    conf: L.board().confidence
  };
  /* salida: el ruido baja con buenas noticias → se levanta el cerco */
  s.news = [];
  s.press.heat = 40; s.press.lastEv = -1;
  s.table[L.U].last = ['D', 'D', 'V'];
  L.pressMatch(info('V'));
  const salida = {
    crisis: s.press.crisis,
    heat: s.press.heat,
    news: s.news.some(n => n.key.includes('ruido baja'))
  };
  /* amortiguación del gabinete: con com_crisis la subida es menor */
  const emp = STAFF.genEmployee('comunicacion', 0.95);
  emp.knowledge = [STAFFTREE.legacyMap['comunicacion.crisis']];
  s.staff2.comunicacion = emp;
  const fx = STAFF.fxOf(s.staff2).com_crisis || 0;
  const deltaCon = (() => {
    s.press = { heat: 30, fans: 1, crisis: false, conf: null, lastEv: -1 };
    s.table[L.U].last = ['D', 'D', 'D'];
    L.pressMatch(info('D'));
    return s.press.heat - 30;
  })();
  delete s.staff2.comunicacion;
  const deltaSin = (() => {
    s.press = { heat: 30, fans: 1, crisis: false, conf: null, lastEv: -1 };
    s.table[L.U].last = ['D', 'D', 'D'];
    L.pressMatch(info('D'));
    return s.press.heat - 30;
  })();
  return { declarada, salida, fx, deltaCon, deltaSin };
});
console.log('  crisis:', JSON.stringify(crisis));
check(crisis.declarada.crisis === true && crisis.declarada.news,
  `la presión alta sin ganar declara la crisis (${JSON.stringify(crisis.declarada)})`);
check(crisis.declarada.moral < 85, `la crisis cobra al vestuario (85→${crisis.declarada.moral})`);
check(crisis.declarada.conf < 60, `la crisis cobra a la junta (60→${crisis.declarada.conf})`);
check(crisis.salida.crisis === false && crisis.salida.news,
  `las buenas noticias levantan el cerco (heat ${crisis.salida.heat})`);
check(crisis.fx > 0, `el gabinete produce com_crisis (${crisis.fx.toFixed(2)})`);
check(crisis.deltaCon < crisis.deltaSin,
  `la gestión de crisis enfría la subida (${crisis.deltaCon.toFixed(1)} < ${crisis.deltaSin.toFixed(1)})`);

/* ---------- 3. GRADA → TAQUILLA ---------- */
console.log('\n=== 3. GRADA Y TAQUILLA ===');
const taq = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const rid = Object.keys(L.TEAM).find(k => k !== L.U && L.TEAM[k].name && !L.boardIsDerby(L.U, k));
  const R = L.TEAM[rid];
  s.press = { heat: 0, fans: 1, crisis: false, conf: null, lastEv: -1 };
  /* precio alto: la asistencia queda por debajo del aforo y el
     multiplicador de ánimo se mide sin tope */
  const base = L.gateEstimate(8000);
  s.press.fans = 1.25;
  const alta = L.gateEstimate(8000);
  s.press.fans = 0.65;
  const baja = L.gateEstimate(8000);
  /* el tramo mueve el ánimo: 5 victorias vs 5 derrotas */
  const wins = Array.from({ length: 5 }, () => [{ h: L.U, a: rid, hg: 3, ag: 0 }]);
  const loss = Array.from({ length: 5 }, () => [{ h: L.U, a: rid, hg: 0, ag: 2 }]);
  const info = o => ({ comp: 'liga', label: 'J', outcome: o, ug: o === 'V' ? 1 : 0, rg: o === 'V' ? 0 : 1, userHome: true, neutral: false, rival: R, events: [] });
  s.results = wins.slice();
  s.press.fans = 1; s.press.lastEv = -1; s.table[L.U].last = ['V'];
  L.pressMatch(info('V'));
  const fansWin = s.press.fans;
  s.results = loss.slice();
  s.press.fans = 1; s.press.lastEv = -1; s.table[L.U].last = ['D', 'D', 'D'];
  L.pressMatch(info('D'));
  const fansLoss = s.press.fans;
  const mood = L.pressFansMood();
  return {
    base: { att: base.attendance, fill: base.fill },
    alta: { att: alta.attendance, fill: alta.fill },
    baja: { att: baja.attendance, fill: baja.fill },
    ratio: baja.fill < 1 && alta.fill < 1 ? alta.attendance / baja.attendance : null,
    fansWin, fansLoss, mood: mood.key
  };
});
console.log('  taquilla:', JSON.stringify(taq));
check(taq.alta.att > taq.base.att && taq.base.att > taq.baja.att,
  `el ánimo mueve la demanda (${taq.baja.att} < ${taq.base.att} < ${taq.alta.att})`);
check(taq.ratio == null || Math.abs(taq.ratio - 1.25 / 0.65) < 0.15,
  `la proporción del multiplicador es honesta (×${taq.ratio ? taq.ratio.toFixed(2) : 'tope'})`);
check(taq.fansWin > taq.fansLoss,
  `el tramo de victorias levanta la grada (${taq.fansWin} > ${taq.fansLoss})`);
check(typeof taq.mood === 'string' && taq.mood.length > 0,
  `el ánimo tiene palabra (${taq.mood})`);

/* ---------- 4. RUEDA DE PRENSA ---------- */
console.log('\n=== 4. RUEDA DE PRENSA ===');
const conf = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  /* a) provocador firmada → la victoria la juzga en su día */
  s.dilemmas = [];
  s.press = { heat: 20, fans: 1, crisis: false, conf: null, lastEv: -1 };
  s.squad.forEach(p => { p.moral = 85; });
  L.board().confidence = 60;
  s.news = [];
  const d1 = L.dilemmaSpawn('prensa', true);
  const ev1 = d1 ? d1.matchEv : -1;
  const fx1 = ev1 >= 0 ? L.fixtureAt(ev1) : null;
  const rid1 = fx1 ? (fx1.h === L.U ? fx1.a : fx1.h) : null;
  const ret1 = d1 ? L.dilemmaDecide(d1.id, 'provocador') : 'no-spawn';
  const heatTrasFirma = s.press.heat;
  s.ev = ev1;
  s.press.lastEv = -1;
  s.table[L.U].last = ['V'];
  L.pressMatch({ comp: 'liga', label: 'J', outcome: 'V', ug: 2, rg: 0, userHome: true, neutral: false, rival: L.TEAM[rid1], events: [] });
  const resu1 = {
    out: d1 && d1.outcome, done: d1 && d1.confDone,
    news: s.news.some(n => n.key.includes('bravata del míster entra en la historia')),
    heat: s.press.heat, conf: s.press.conf === null,
    board: L.board().confidence, fans: s.press.fans
  };
  /* b) 'delegar' sin gabinete → sin-delegado y la tarjeta sigue abierta;
        con gabinete → tono elegido por su banda */
  s.dilemmas = [];
  const d2 = L.dilemmaSpawn('prensa', true);
  delete s.staff2.comunicacion;
  const ret2a = d2 ? L.dilemmaDecide(d2.id, 'delegar') : 'no-spawn';
  const abiertaTras = d2 && d2.status === 'open';
  const emp = STAFF.genEmployee('comunicacion', 0.95);
  emp.knowledge = [STAFFTREE.legacyMap['comunicacion.crisis']];
  emp.level = 9;
  s.staff2.comunicacion = emp;
  const ret2b = d2 ? L.dilemmaDecide(d2.id, 'delegar') : 'no-spawn';
  /* c) el silencio llega a su día: convocatoria abierta → 'ausente' juzgado */
  s.dilemmas = [];
  s.press.conf = null;
  const d3 = L.dilemmaSpawn('prensa', true);
  let resu3 = null;
  if (d3) {
    const fx3 = L.fixtureAt(d3.matchEv);
    const rid3 = fx3.h === L.U ? fx3.a : fx3.h;
    s.ev = d3.matchEv;
    s.press.heat = 20; s.press.lastEv = -1;
    s.table[L.U].last = ['D'];
    s.news = [];
    L.pressMatch({ comp: 'liga', label: 'J', outcome: 'D', ug: 0, rg: 1, userHome: true, neutral: false, rival: L.TEAM[rid3], events: [] });
    resu3 = {
      status: d3.status, out: d3.outcome, heat: s.press.heat,
      news: s.news.some(n => n.key.includes('no dio la cara'))
    };
  }
  return {
    spawn: d1 && { kind: d1.kind, sub: d1.sub, role: d1.role, matchEv: d1.matchEv },
    ret1, heatTrasFirma, resu1,
    ret2a, abiertaTras, ret2b, tone2: d2 && d2.tone,
    resu3
  };
});
console.log('  rueda:', JSON.stringify(conf));
check(conf.spawn && conf.spawn.kind === 'prensa' && conf.spawn.matchEv > 0,
  `la convocatoria nace con su día (${JSON.stringify(conf.spawn)})`);
check(conf.ret1 === 'convocada-provocador',
  `el provocador se firma (${conf.ret1})`);
check(conf.heatTrasFirma === 25,
  `la bravata sube el volumen ya (20→${conf.heatTrasFirma})`);
check(conf.resu1.done && conf.resu1.out === 'conf-ok' && conf.resu1.news && conf.resu1.conf,
  `la victoria refrenda la bravata en su día (${JSON.stringify(conf.resu1)})`);
check(conf.resu1.board > 60 && Math.abs(conf.resu1.fans - 1) > 0.001,
  `la bravata cobrada paga junta y mueve la grada (board ${conf.resu1.board}, fans ${conf.resu1.fans})`);
check(conf.ret2a === 'sin-delegado' && conf.abiertaTras,
  `sin gabinete no hay delegación y la tarjeta sigue abierta (${conf.ret2a})`);
check(/^convocada-(confiado|prudente|provocador)$/.test(conf.ret2b) && conf.tone2,
  `el gabinete top lee el tono (${conf.ret2b} → ${conf.tone2})`);
check(conf.resu3 && conf.resu3.status === 'expired' && conf.resu3.out === 'conf-mal' && conf.resu3.news && conf.resu3.heat > 20,
  `el silencio llega a su día como ausente y la derrota lo cobra (${JSON.stringify(conf.resu3)})`);

/* ---------- 5. UI ---------- */
console.log('\n=== 5. UI ===');
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.dilemmas = [];
  s.press = { heat: 15, fans: 1.08, crisis: false, conf: null, lastEv: -1 };
  delete s.staff2.comunicacion;
  L.dilemmaSpawn('prensa', true);
});
await page.waitForTimeout(300);
await page.locator('[data-open="bandeja"]').first().click();
await page.waitForSelector('#modal-body .item--dil', { timeout: 8000 });
const card = await page.evaluate(() => {
  const c = document.querySelector('#modal-body .item--dil');
  const opts = [...c.querySelectorAll('.dil__opt')].map(b => b.textContent.trim().slice(0, 50));
  return {
    titulo: c.querySelector('.item__title').textContent.trim(),
    tag: (c.querySelector('.dil__who') || {}).textContent || '',
    nOpts: opts.length, opts
  };
});
console.log('  tarjeta prensa:', JSON.stringify(card));
check(card.nOpts === 3,
  `sin gabinete la tarjeta trae 3 salidas (delegar oculta): ${card.nOpts} — ${JSON.stringify(card.opts)}`);
check(/prensa/i.test(card.tag) || /prensa/i.test(card.titulo),
  `la tarjeta se firma como prensa (${card.tag || card.titulo})`);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
/* con gabinete aparece la cuarta salida */
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const emp = STAFF.genEmployee('comunicacion', 0.9);
  emp.knowledge = [STAFFTREE.legacyMap['comunicacion.publicas']];
  s.staff2.comunicacion = emp;
});
await page.locator('[data-open="bandeja"]').first().click();
await page.waitForSelector('#modal-body .item--dil', { timeout: 8000 });
const card2 = await page.evaluate(() =>
  [...document.querySelectorAll('#modal-body .item--dil .dil__opt')].length);
check(card2 === 4, `con gabinete aparece 'delegar' (${card2} opciones)`);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
/* ánimo de la grada en Decisiones */
await page.locator('[data-open="decisiones"]').first().click();
await page.waitForTimeout(500);
const grada = await page.evaluate(() => {
  const txt = document.body.innerText;
  const m = txt.match(/Ánimo de la grada: ([^.\n]+)/);
  return { linea: m ? m[0] : null, crisisNota: /prensa.*crisis|crisis.*prensa/i.test(txt) };
});
console.log('  decisiones:', JSON.stringify(grada));
check(grada.linea !== null, `Decisiones muestra el ánimo de la grada (${grada.linea})`);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

/* ---------- 6. PERSISTENCIA byte-equal ---------- */
console.log('\n=== 6. PERSISTENCIA ===');
const persist = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.press = { heat: 47, fans: 1.073, crisis: true, conf: { ev: 9, tone: 'prudente', dil: 'dil-x' }, lastEv: 8 };
  const antes = JSON.stringify(s.press);
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  localStorage.setItem(key, JSON.stringify(s));
  const ok = L.load();
  const despues = JSON.stringify(L.state.press);
  return { ok, igual: antes === despues };
});
console.log('  persist:', JSON.stringify(persist));
check(persist.ok === true && persist.igual,
  'S.press (heat/fans/crisis/conf) sobrevive al save/load byte-equal');

/* ---------- 7. i18n ---------- */
console.log('\n=== 7. i18n ===');
const i18n = await page.evaluate(() => {
  const claves = [
    'Crisis en el {u}: {n} jornadas sin ganar y la presión crece alrededor del banquillo.',
    'La crisis del {u} no tiene fondo: {n} jornadas sin ganar y el banquillo sigue bajo fuego.',
    'Festival del {u}: paseo {ug}-{rg} sobre el {rv} en una noche de vino y rosas.',
    'Humillación para el {u}: el {rv} pasa por encima ({ug}-{rg}) y la grada se marcha silbando.',
    'El {u} se queda el derbi ({ug}-{rg}): el {rv} se va con la rabia contenida.',
    'El derbi se tiñe de {rv}: el {u} cae {ug}-{rg} y la ciudad no perdona.',
    'Pinchazo del {u}: se le escapan los puntos ante el {rv} ({ug}-{rg}) en un partido que era para ganar.',
    'El {u} no conoce el freno: {n} victorias seguidas y la afición sueña en grande.',
    'Polémica tras el {ug}-{rg}: la expulsión de {p} prende el debate de la semana en torno al {u}.',
    'Otra noche de {p}: el crack del {u} responde con un doblete y acapara la portada.',
    'El {u} cae ante el {rv} ({ug}-{rg}) y la jornada deja deberes.',
    'La prensa declara la crisis en el {u}: el banquillo trabaja bajo fuego.',
    'El ruido baja en torno al {u}: la prensa levanta el cerco del banquillo.',
    'La prensa convoca al míster antes del partido ante el {rv} (J{j}).',
    'La bravata del míster entra en la historia: provocó al {rv} y el {u} respondió ganando.',
    'El míster no dio la cara en la previa y la derrota multiplica el reproche de la sala de máquinas.',
    'Comparecencia confiada', 'Perfil prudente', 'Reto abierto al {rv}', 'Delegar en el gabinete',
    'Ánimo de la grada: {mood}.', 'La prensa habla de crisis en el club.',
    'en pie de guerra', 'entregada', 'ilusionada', 'templada', 'descontenta', 'en deserción',
    'La prensa', 'Director de comunicación', 'Gestión de crisis',
    'La comparecencia quedó firmada: el resultado la juzgará.',
    'No hay gabinete de comunicación que gestione la comparecencia.',
    'El tono de la previa quedó refrendado por la victoria.',
    'La previa pasó sin comparecencia: la prensa anotó el silencio.'
  ];
  const pre = new Set(PCF.i18n.missing);
  ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'].forEach(l => {
    PCF.i18n.setLang(l);
    claves.forEach(k => PCF.i18n.t(k));
  });
  PCF.i18n.setLang('es');
  return [...PCF.i18n.missing].filter(k => claves.includes(k) && !pre.has(k));
});
check(i18n.length === 0, `i18n: claves sin traducir: ${i18n.join(' | ')}`);
console.log('  i18n OK: 7 idiomas');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
