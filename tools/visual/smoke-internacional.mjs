/* smoke-internacional.mjs — e2e de las CONVOCATORIAS INTERNACIONALES
   (factory F-17, spec docs/factory/specs/internacionales.md).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001 —
   ventanas derivadas del calendario real: jornadas 2, 7, 12 y 32):

   1. API: exports (intlOn, intl, intlWindows, intlPlayer,
      intlWindowCheck, intlReturn), opción `callUps` live y S.intl
      sembrado. La opción arranca apagada en el preset del fixture
      (dificultad 5 < 9): el harness la enciende como haría el mánager.
   2. DETECCIÓN: la evidencia nt del pack manda — De los Santos (etapa
      viva), Dely Valdés (etapa viva) y Edgar (cap senior reciente) son
      convocables; Darío Silva (nt pero última cap 1997) NO — la
      evidencia dice que ya no va y eso también es verdad.
   3. VENTANA: al cerrar la jornada previa los internacionales se
      marchan — p.intlAway, moral +3, capped, ventana registrada,
      noticia y aviso del asistente con sig 'intl:2'. Inconvocables:
      matchFit los excluye, toggleConvocado devuelve 'seleccion' y el
      once automático no los pone. Juegan la jornada ventana sin ellos.
   4. REGRESO: vuelven fundidos (form −6..−10), recover sembrado a 2
      semanas, noticia de regreso.
   5. VIRUS FIFA: barrido de semillas sobre el regreso — la lesión de
      vuelta existe, es leve/moderada (sobrecarga/esguince/fibrilar,
      nunca grave) y el médico top la recorta (virusPct ×0.5).
   6. ORGULLO: appeal comercial por internacional (capped × appealEach,
      techado) mueve la venta de camisetas de la jornada.
   7. OPCIÓN OFF: `callUps` apagada no marca, no avisa, no mueve nada.
   8. UI: Plantilla con chip INT y estado «Con la selección»; el feed
      del asistente enlaza a Alineación.
   9. PERSISTENCIA: grabarFixture → cargarFixture conserva S.intl y los
      flags intlAway byte a byte.

   Uso: node tools/visual/smoke-internacional.mjs [url] [seed] */

import { harness, bootPartida, grabarFixture, cargarFixture, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);
const FIXTURE_FILE = 'artifacts/fixtures/internacional.json';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));
page.on('pageerror', (e) => console.log('  [pageerror]', e.stack || e.message));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. API, config y opción ---------- */
console.log('\n=== 1. API ===');
const api = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const opt = (PCF.mgr.OPTIONS || []).find(o => o.id === 'callUps');
  const res = {
    fns: ['intlOn', 'intl', 'intlWindows', 'intlPlayer', 'intlWindowCheck', 'intlReturn']
      .every(k => typeof L[k] === 'function'),
    optLive: !!(opt && opt.live === true),
    seeded: !!(s.intl && Array.isArray(s.intl.windows) && s.intl.recover && Array.isArray(s.intl.capped)),
    wins: L.intlWindows(),
    offByDefault: L.intlOn() === false,
  };
  /* El mánager la enciende (la escalera la sube sola a dificultad 9;
     el harness la fuerza como haría el toggle del setup). */
  PCF.mgr.set('callUps', true);
  res.on = L.intlOn() === true;
  return res;
});
console.log('  api:', JSON.stringify(api));
check(api.fns, 'API: exports intl*');
check(api.optLive, 'API: la opción callUps es live');
check(api.seeded, 'API: S.intl sembrado (windows/recover/capped)');
check(api.wins.length === 4 && api.wins[0] === 2, 'API: 4 ventanas derivadas del calendario, la primera en J3');
check(api.offByDefault && api.on, 'API: callUps apagada en el preset y encendible');

/* ---------- 2. DETECCIÓN por evidencia nt ---------- */
console.log('\n=== 2. DETECCIÓN ===');
const det = await page.evaluate(() => {
  const L = PCF.league;
  const convocables = L.state.squad.filter(p => L.intlPlayer(p)).map(p => p.name);
  const silva = L.state.squad.find(p => /Silva/i.test(p.name));
  const dely = L.state.squad.find(p => /Dely/i.test(p.name));
  const santos = L.state.squad.find(p => /los Santos/i.test(p.name));
  const edgar = L.state.squad.find(p => /Edgar/i.test(p.name));
  return {
    convocables,
    silva: silva ? { name: silva.name, nt: !!silva.nt, convocable: L.intlPlayer(silva) } : null,
    positivos: [dely, santos, edgar].filter(Boolean).map(p => ({ name: p.name, convocable: L.intlPlayer(p) })),
  };
});
console.log('  det:', JSON.stringify(det));
check(det.convocables.length >= 3, 'detección: al menos 3 internacionales en el Málaga 2000/01');
check(det.silva && det.silva.nt && !det.silva.convocable, 'detección: Darío Silva (nt, última cap 1997) NO es convocable — la evidencia manda');
check(det.positivos.length === 3 && det.positivos.every(x => x.convocable),
  'detección: De los Santos, Dely Valdés y Edgar sí lo son');

/* ---------- 3. VENTANA: llamada al cerrar la jornada previa ---------- */
console.log('\n=== 3. VENTANA ===');
const ventana = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state;
  /* El aviso de la semana previa lo firma el asistente: si la estructura
     del club aún no lo cubre se inyecta un titular de nivel medio
     (clonando una ficha real para no romper fxOf), exactamente el puesto
     que el mánager puede contratar. */
  if (s.staff2 && !s.staff2.asistente) {
    s.staff2.asistente = JSON.parse(JSON.stringify(s.staff2.segundo || s.staff2.medico || {}));
    s.staff2.asistente.role = 'asistente';
    s.staff2.asistente.level = 6;
  }
  const realRandom = Math.random;
  Math.random = mulberry32(seed * 104729 + 7);
  /* Avanza hasta cerrar la jornada previa al parón (results.length = 2):
     las copas intercaladas se juegan headless igual que la liga. */
  let guard = 0;
  while (s.results.length < 2 && guard++ < 12) L.playNext();
  Math.random = realRandom;
  const away = s.squad.filter(p => p.intlAway);
  const w = (s.intl.windows || []).find(x => x.week === 2);
  const feedItem = ((s.deskFeed || {}).asistente || []).find(a => a.sig === 'intl:2');
  /* Convocar a un internacional de viaje devuelve 'seleccion': si ya
     estaba en la lista sale primero (los no aptos se pueden quitar) y
     se reintenta; la convocatoria queda restaurada al final. */
  let toggle = null;
  for (const p of away) {
    if (!L.isConvocado(p.id)) { toggle = L.toggleConvocado(p.id); break; }
  }
  if (toggle === null && away.length) {
    const p0 = away[0];
    const i0 = s.squad18.indexOf(p0.id);
    L.toggleConvocado(p0.id);
    toggle = L.toggleConvocado(p0.id);
    s.squad18.splice(Math.min(Math.max(i0, 0), s.squad18.length), 0, p0.id);
  }
  return {
    round: s.results.length,
    away: away.map(p => p.name),
    awayIds: away.map(p => p.id),
    window: w ? { week: w.week, n: w.pids.length } : null,
    capped: s.intl.capped.length,
    news: s.news.some(n => (n.key || '').includes('Fecha FIFA') && (n.cat === 'Selecciones')),
    feed: feedItem ? { urg: feedItem.urg, open: feedItem.act && feedItem.act.open } : null,
    moralMin: Math.min(...away.map(p => p.moral)),
    fitExcluded: away.every(p => !L.convocadosFit().some(q => q.id === p.id)),
    toggle,
    xiLimpio: !away.some(p => (s.xi || []).includes(p.id)),
  };
}, [PRNG_SRC, SEED]);
console.log('  ventana:', JSON.stringify(ventana));
check(ventana.round === 2, 'ventana: jornada previa cerrada (2 resultados)');
check(ventana.away.length >= 3, 'ventana: los internacionales se marchan (intlAway)');
check(ventana.window && ventana.window.week === 2 && ventana.window.n === ventana.away.length,
  'ventana: S.intl.windows registra el parón con su lista');
check(ventana.capped === ventana.away.length, 'ventana: capped apunta a los convocados');
check(ventana.news, 'ventana: noticia de fecha FIFA en el diario');
check(ventana.feed && ventana.feed.open === 'alineacion',
  'ventana: el asistente avisa con enlace a Alineación');
check(ventana.moralMin >= 43, 'ventana: moral +3 por la llamada (suelo 40)');
check(ventana.fitExcluded, 'ventana: matchFit los excluye de la convocatoria apta');
check(ventana.toggle === 'seleccion', 'ventana: toggleConvocado devuelve seleccion');

/* El once automático de la jornada ventana no los pone: snapshot para
   el barrido posterior y playNext real sobre la jornada del parón. */
const preSnap = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    snap: JSON.stringify(s),
    forms: Object.fromEntries(s.squad.filter(p => p.intlAway).map(p => [p.id, p.form])),
  };
});

const regreso = await page.evaluate(([src, seed]) => {
  eval(src);
  const L = PCF.league, s = L.state;
  const realRandom = Math.random;
  Math.random = mulberry32(seed * 15485863 + 3);
  let guard = 0;
  /* Juega la jornada ventana (results.length 2 → 3) y lo que caiga
     intercalado; el regreso corre tras el partido de liga. */
  while (s.results.length < 3 && guard++ < 12) L.playNext();
  Math.random = realRandom;
  const returned = (s.intl.windows.find(w => w.week === 2) || { pids: [] }).pids;
  const back = returned.map(id => s.squad.find(p => p.id === id)).filter(Boolean);
  /* El partido del parón se jugó sin ellos: ningún internacional tiene
     fila de minutos en las estadísticas de la jornada ventana. */
  const evWin = L.EVENTS.findIndex(e => e.comp === 'liga' && e.round === 2);
  const msr = (s.matchStats || {})[evWin];
  const jugaron = returned.filter(id => msr && msr.rows && msr.rows[id]);
  return {
    round: s.results.length,
    stillAway: s.squad.filter(p => p.intlAway).length,
    forms: back.map(p => ({ id: p.id, form: p.form })),
    recover: back.map(p => s.intl.recover[p.id] || 0),
    news: s.news.some(n => (n.key || '').includes('Regresan del parón')),
    jugaron: jugaron.length,
    msrOk: !!(msr && msr.rows),
  };
}, [PRNG_SRC, SEED]);
console.log('  regreso:', JSON.stringify(regreso));

/* ---------- 4. REGRESO ---------- */
check(regreso.round === 3, 'regreso: la jornada ventana se jugó');
check(regreso.stillAway === 0, 'regreso: nadie queda fuera tras la jornada');
check(regreso.msrOk && regreso.jugaron === 0, 'regreso: la jornada ventana se jugó sin ningún internacional');
const formDrop = regreso.forms.map(f => {
  const antes = preSnap.forms[f.id];
  return antes == null ? null : antes - f.form;
}).filter(d => d != null);
/* La forma puede subir por otras vías en el mismo tick (recuperación de
   banquillo no aplica: no estaban — el drop neto de intlReturn es
   −6..−10 sobre el valor pre-partido; tras el regreso no hay más ajuste
   de su forma en ese tick porque su iteración se saltó). */
check(formDrop.length >= 3 && formDrop.every(d => d >= 6 && d <= 10),
  `regreso: vuelven fundidos (−6..−10 de forma; deltas ${JSON.stringify(formDrop)})`);
check(regreso.recover.every(r => r === 2 || r === 0), 'regreso: recover sembrado a las semanas configuradas');
check(regreso.news, 'regreso: noticia de regreso del parón');

/* ---------- 5. VIRUS FIFA: barrido sobre el regreso ---------- */
console.log('\n=== 5. VIRUS FIFA ===');
const virus = await page.evaluate(([src, snap]) => {
  eval(src);
  const L = PCF.league;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  const VIRUS_TYPES = ['sobrecarga', 'esguince', 'fibrilar'];
  const sweep = (hazTop, n) => {
    let lesiones = 0, graves = 0, tipos = {};
    for (let seed = 1; seed <= n; seed++) {
      const st = JSON.parse(snap);
      try { localStorage.removeItem('pcf7-current'); } catch (e) {}
      localStorage.setItem(key, JSON.stringify(st));
      if (!L.load()) return { err: 'no carga', seed };
      /* Un médico top de verdad: el nivel es DERIVADO — la progresión
         semanal lo recalcula desde attrs y pisa cualquier cirugía de
         level; la intervención honesta es inflar sus atributos. */
      if (hazTop && L.state.staff2 && L.state.staff2.medico) {
        const med = L.state.staff2.medico;
        Object.values(med.attrs || {}).forEach(a => { a.v = 99; });
        if (med.univ) { med.univ.experiencia = 99; med.univ.profesionalidad = 99; }
        med.level = 10;
      }
      Math.random = mulberry32(seed * 97 + 11);
      let guard = 0;
      while (L.state.results.length < 3 && guard++ < 12) L.playNext();
      (L.state.intl.windows.find(w => w.week === 2) || { pids: [] }).pids.forEach(id => {
        const p = L.state.squad.find(x => x.id === id);
        if (p && p.injured && p.injury) {
          lesiones++;
          tipos[p.injury.type] = (tipos[p.injury.type] || 0) + 1;
          if (!VIRUS_TYPES.includes(p.injury.type)) graves++;
        }
      });
    }
    return { lesiones, graves, tipos };
  };
  const bajo = sweep(false, 60);   /* médico del fixture: nivel 4, banda low (×1) */
  const top = sweep(true, 60);     /* médico de élite: banda top (×0.5) */
  return { bajo, top };
}, [PRNG_SRC, preSnap.snap]);
console.log('  virus:', JSON.stringify(virus));
check(!virus.bajo.err && !virus.top.err, 'virus: el barrido carga el snapshot');
check(virus.bajo.lesiones >= 2, `virus: el virus FIFA existe (banda low: ${virus.bajo.lesiones} lesiones en 60 regresos)`);
check(virus.bajo.graves === 0 && virus.top.graves === 0, 'virus: nunca lesión grave (solo leve/moderada)');
check(virus.top.lesiones < virus.bajo.lesiones, `virus: el médico top recorta (top ${virus.top.lesiones} < low ${virus.bajo.lesiones})`);

/* ---------- 6. ORGULLO: appeal comercial ---------- */
console.log('\n=== 6. ORGULLO ===');
const orgullo = await page.evaluate((snap) => {
  const L = PCF.league;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  const st = JSON.parse(snap);
  try { localStorage.removeItem('pcf7-current'); } catch (e) {}
  localStorage.setItem(key, JSON.stringify(st));
  L.load();
  const capped = L.state.intl.capped.slice();
  const conOrgullo = L.commercialRound ? L.commercialRound() : null;
  L.state.intl.capped = [];
  const sinOrgullo = L.commercialRound ? L.commercialRound() : null;
  L.state.intl.capped = capped;
  return { capped: capped.length, conOrgullo, sinOrgullo, delta: conOrgullo - sinOrgullo };
}, preSnap.snap);
console.log('  orgullo:', JSON.stringify(orgullo));
check(orgullo.conOrgullo != null, 'orgullo: commercialRound disponible');
check(orgullo.delta >= 1, `orgullo: ${orgullo.capped} internacionales mueven la venta (Δ ${orgullo.delta} M)`);

/* ---------- 7. OPCIÓN OFF ---------- */
console.log('\n=== 7. OPCIÓN OFF ===');
const off = await page.evaluate(([src, snap, seed]) => {
  eval(src);
  const L = PCF.league;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  /* Save a las puertas (jornada 1 cerrada, sin ventana registrada):
     replay sin la opción → nada ocurre. */
  const st = JSON.parse(snap);
  st.intl = { windows: [], recover: {}, capped: [] };
  st.squad.forEach(p => { delete p.intlAway; });
  /* El snapshot ya contiene la noticia de la marca real: se limpia el
     rastro de F-17 para que cualquier resto sea obra del replay. */
  st.news = (st.news || []).filter(n => !/Fecha FIFA|Regresan del parón/.test(n.key || ''));
  if (st.deskFeed && st.deskFeed.asistente)
    st.deskFeed.asistente = st.deskFeed.asistente.filter(a => !(a.sig || '').startsWith('intl:'));
  PCF.mgr.set('callUps', false);
  try { localStorage.removeItem('pcf7-current'); } catch (e) {}
  localStorage.setItem(key, JSON.stringify(st));
  L.load();
  Math.random = mulberry32(seed * 31 + 5);
  let guard = 0;
  while (L.state.results.length < 3 && guard++ < 12) L.playNext();
  const res = {
    away: L.state.squad.filter(p => p.intlAway).length,
    windows: L.state.intl.windows.length,
    capped: L.state.intl.capped.length,
    news: L.state.news.some(n => (n.key || '').includes('Fecha FIFA')),
    feed: ((L.state.deskFeed || {}).asistente || []).some(a => (a.sig || '').startsWith('intl:')),
  };
  PCF.mgr.set('callUps', true);
  return res;
}, [PRNG_SRC, preSnap.snap, SEED]);
console.log('  off:', JSON.stringify(off));
check(off.away === 0 && off.windows === 0 && off.capped === 0, 'opción OFF: nadie viaja, nada se registra');
check(!off.news && !off.feed, 'opción OFF: ni noticia ni aviso del asistente');

/* ---------- 8. UI: chip INT en Plantilla ---------- */
console.log('\n=== 8. UI ===');
/* Restaura el estado a las puertas del parón (flags vivos) y abre la
   Plantilla por la vía UI real. */
await page.evaluate((snap) => {
  const L = PCF.league;
  const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
  try { localStorage.removeItem('pcf7-current'); } catch (e) {}
  localStorage.setItem(key, snap);
  L.load();
}, preSnap.snap);
const navPlantilla = page.locator('[data-open="plantilla"]').first();
if (await navPlantilla.count()) await navPlantilla.click();
else await page.evaluate(() => document.querySelectorAll('[data-open]').forEach(b => { if (b.dataset.open === 'plantilla') b.click(); }));
await page.waitForTimeout(900);
const ui = await page.evaluate(() => ({
  chips: document.querySelectorAll('.tag--int').length,
  estados: [...document.querySelectorAll('.status--warn')].filter(e => (e.textContent || '').includes('selecci')).length,
  feedAsis: !!document.querySelector('[data-feed="asistente"], .feed--asistente'),
}));
console.log('  ui:', JSON.stringify(ui));
check(ui.chips >= 3, `UI: chips INT en Plantilla (${ui.chips})`);
check(ui.estados >= 3, `UI: estado «Con la selección» en Plantilla (${ui.estados})`);
/* Vuelta al desk: Plantilla es pantalla — se cierra por su botón Volver. */
await page.click('.scr__back');
await page.waitForSelector('#screen', { state: 'hidden', timeout: 8000 }).catch(() => {});
await page.waitForTimeout(400);

/* ---------- 9. PERSISTENCIA ---------- */
console.log('\n=== 9. PERSISTENCIA ===');
await grabarFixture(page, FIXTURE_FILE);
const antes = await page.evaluate(() => ({
  intl: JSON.stringify(PCF.league.state.intl),
  away: JSON.stringify(PCF.league.state.squad.map(p => !!p.intlAway)),
}));
const okLoad = await cargarFixture(page, FIXTURE_FILE);
const despues = await page.evaluate(() => ({
  intl: JSON.stringify(PCF.league.state.intl),
  away: JSON.stringify(PCF.league.state.squad.map(p => !!p.intlAway)),
}));
console.log(`  load: ${okLoad} · intl byte-equal: ${antes.intl === despues.intl} · flags: ${antes.away === despues.away}`);
check(okLoad === true, 'persistencia: el fixture carga');
check(antes.intl === despues.intl, 'persistencia: S.intl byte-equal tras save/load');
check(antes.away === despues.away, 'persistencia: flags intlAway byte-equal');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
if (errors.length || fails.length) process.exit(1);
console.log('OK');
