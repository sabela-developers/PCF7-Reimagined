/* smoke-f29-mapa.mjs — e2e de los USOS COMPLETOS DEL MAPA (factory F-29,
   spec docs/factory/specs/mapa-componente.md §F-29, respuesta 11 «lo más
   completo posible»): modo Historial del panel de Fichar + lectura del
   director deportivo por mercado.

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. El panel gana los seg-buttons «Agenda»/«Historial».
   2. Historial con el libro vacío: mensaje honesto y cero países
      iluminados (ausencia, no mapa fingido).
   3. OPERACIONES REALES: un fichaje por la vía viva (L.sign con bolsa
      intl destapada como en F-19 → país extranjero) y una venta por la
      vía viva (oferta inyectada + L.transferAccept) quedan en S.signLog
      con {dir,kind,name,club,country,n,s,ev} honestos, y L.signHistory()
      los sirve.
   4. Modo Historial en DOM: el mapa ilumina exactamente los países con
      operaciones, la columna lista las últimas operaciones con su
      etiqueta de tipo teñida por dirección, y el clic en un país filtra
      a sus operaciones.
   5. INFORME DEL DIRECTOR por bandas (tabla de la spec): vac →
      «función sin cubrir»; low → conteo+nivel sin nombres; mid →
      +medias/predominio/veredicto sin nombres; top → +mejor y ganga.
      La «Lectura por mercados» solo existe con el puesto cubierto.
   6. Cruce del verano: closeSeason funde snap.signings en
      career.signings (tope 160) — la memoria del mánager.
   7. Modo Agenda intacto: el filtro de F-19 sigue acotando la lista.
   8. Persistencia: save + recarga por «Cargar liga» → signLog
      byte-equal, el libro en career sigue servido, el modo vuelve a
      agenda (efímero).
   9. i18n ×7 de las claves nuevas.

   Uso: node tools/visual/smoke-f29-mapa.mjs [url] */

import { harness, bootPartida } from './lib-fixture.mjs';
import { cargarLiga } from './lib-saveflow.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5173/';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

/* El clic de playwright falla en países de forma cóncava (el centro del
   bbox cae fuera del trazo y el <svg> intercepta). worldmap resuelve el
   país por e.target.closest('[data-c]'): un MouseEvent con burbuja sobre
   el path es la misma vía viva del manejador. */
const pickCountry = (code) => page.evaluate(c => {
  const p = document.querySelector(`#scr-body .fmap path.wm-c[data-c="${c}"]`);
  if (p) p.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return !!p;
}, code);

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. Panel + seg-buttons de modo ---------- */
console.log('\n=== 1. MODOS ===');
await page.locator('[data-open="fichar"]').first().click();
await page.waitForSelector('#scr-body .fmap', { timeout: 8000 });
await page.click('#scr-body [data-action="fichar-map-toggle"]');
await page.waitForSelector('#scr-body .fmap__panel .wm__svg', { timeout: 8000 });
const modos = await page.evaluate(() => ({
  btns: [...document.querySelectorAll('#scr-body .fmap__modes [data-action="fichar-map-mode"]')].map(b => ({ arg: b.dataset.arg, on: b.classList.contains('is-on') })),
}));
console.log('  modos:', JSON.stringify(modos));
check(modos.btns.length === 2 && modos.btns[0].arg === 'agenda' && modos.btns[1].arg === 'historial',
  'modos: los seg-buttons «Agenda»/«Historial» existen');
check(modos.btns[0].on === true, 'modos: nace en Agenda');

/* ---------- 2. Historial con el libro vacío ---------- */
console.log('\n=== 2. HISTORIAL VACÍO ===');
await page.click('#scr-body [data-action="fichar-map-mode"][data-arg="historial"]');
await page.waitForSelector('#scr-body .fmap__panel .wm__svg', { timeout: 8000 });
const vacio = await page.evaluate(() => ({
  lit: document.querySelectorAll('#scr-body .fmap path.wm-c.has').length,
  hint: (document.querySelector('#scr-body .fmap__hint') || {}).textContent || '',
}));
console.log('  vacío:', JSON.stringify(vacio));
check(vacio.lit === 0, 'historial vacío: ningún país iluminado sin operaciones');
check(vacio.hint.includes('no hay operaciones'), 'historial vacío: el mensaje honesto del libro vacío');

/* ---------- 3. Operaciones reales en el libro ---------- */
console.log('\n=== 3. OPERACIONES REALES ===');
/* Destapa la bolsa internacional (la misma cirugía honesta de F-19:
   quitar el candado scout para que el mercado extranjero sea
   accesible) y ficha una entrada extranjera + vende un jugador. */
const ops = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, s = L.state;
  s.budget = 99999; s.money = 99999;
  (D.transfers || []).forEach(tr => { if (tr.scout) delete tr.scout; });
  const vis = L.visibleTransfers();
  const intl = vis.find(tr => tr.leagueCountry && String(tr.leagueCountry) !== String(D.country));
  const dom = vis.find(tr => !tr.leagueCountry || String(tr.leagueCountry) === String(D.country));
  /* repOrigen transportada → tirada de voluntad que puede negar el fichaje
     toda la temporada. La cirugía la quita solo de los dos candidatos: la
     transacción pura sin repOrigen es la vía honesta documentada del motor
     (arranque de fábrica / digests legados). */
  [intl, dom].forEach(tr => { if (tr) delete tr.repOrigen; });
  const firmas = [];
  for (const tr of [intl, dom].filter(Boolean)) {
    const r = L.sign(tr.id);
    if (r === true) firmas.push({ name: tr.name, club: tr.club, country: String(tr.leagueCountry || D.country || ''), price: tr.price });
  }
  /* Venta por la vía viva: oferta inyectada de un club real de la liga
     + transferAccept (la voluntad del jugador se tira de verdad — se
     prueba con varios pares jugador×comprador hasta que uno acepta). */
  let venta = null;
  const candidatos = (s.squad || []).filter(p => p && !p.loanFrom && !p.youth).slice(0, 12);
  for (const p of candidatos) {
    for (const tm of (D.teams || [])) {
      if (!tm || tm.id === D.userTeam) continue;
      const o = {
        id: 'so-f29-' + p.id, pid: p.id, name: p.name, short: p.short || p.name,
        pos: p.pos, med: p.med, age: p.age, nat: p.nat || null,
        clubId: tm.id, clubName: tm.name, clubStr: 99,
        amount: Math.max(5, Math.round((p.med || 65) * 2)), value: p.med || 65, listed: true,
        week: 0, expires: 99, status: 'open', log: []
      };
      s.transfers.offers.push(o);
      if (L.transferAccept(o.id) === true) { venta = { name: p.name, club: tm.name }; break; }
      s.transfers.offers = s.transfers.offers.filter(x => x !== o);
    }
    if (venta) break;
  }
  return { firmas, venta, signLog: s.signLog.slice(), history: L.signHistory() };
});
console.log('  firmas:', JSON.stringify(ops.firmas), 'venta:', JSON.stringify(ops.venta));
console.log('  signLog:', JSON.stringify(ops.signLog));
check(ops.firmas.length === 2, `operaciones: dos fichajes reales registrados (${ops.firmas.length})`);
check(!!ops.venta, 'operaciones: la venta por la vía viva se consumó');
check(ops.signLog.length === 3, `signLog: 3 operaciones en el libro (${ops.signLog.length})`);
const f0 = ops.signLog[0] || {}, v0 = ops.signLog[ops.signLog.length - 1] || {};
check(f0.dir === 'in' && f0.kind === 'fichaje' && f0.country === ops.firmas[0]?.country && f0.name === ops.firmas[0]?.name && f0.s === boot.season,
  `signLog: el fichaje quedó anotado honesto (${f0.name} de ${f0.club}, ${f0.country})`);
check(v0.dir === 'out' && v0.kind === 'venta' && v0.name === (ops.venta && ops.venta.name) && v0.club === (ops.venta && ops.venta.club),
  `signLog: la venta quedó anotada honesta (${v0.name} a ${v0.club})`);
check(ops.history.length === 3, 'signHistory: sirve el libro vivo de la temporada');

/* ---------- 4. Historial en DOM ---------- */
console.log('\n=== 4. HISTORIAL EN DOM ===');
await page.click('#scr-body [data-action="fichar-map-mode"][data-arg="agenda"]');
await page.waitForTimeout(350);
await page.click('#scr-body [data-action="fichar-map-mode"][data-arg="historial"]');
await page.waitForSelector('#scr-body .fmap__panel .wm__svg', { timeout: 8000 });
const histDom = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA;
  const paises = new Set(L.signHistory().map(o => String(o.country || D.country || '')).filter(Boolean));
  return {
    paises: [...paises],
    lit: document.querySelectorAll('#scr-body .fmap path.wm-c.has').length,
    rows: [...document.querySelectorAll('#scr-body .fmap-op')].map(r => r.textContent.trim()),
    kinds: [...document.querySelectorAll('#scr-body .fmap-op__kind')].map(k => k.className),
    head: (document.querySelector('#scr-body .fmap__ctry') || {}).textContent || '',
  };
});
console.log('  países:', histDom.paises, 'lit:', histDom.lit, 'rows:', histDom.rows.length);
check(histDom.lit === histDom.paises.length, `historial: ${histDom.paises.length} país(es) con operaciones iluminados`);
check(histDom.paises.length >= 2, 'historial: hay operación extranjera y doméstica');
check(histDom.rows.length === 3, `historial: las 3 últimas operaciones listadas (${histDom.rows.length})`);
check(histDom.kinds.some(k => k.includes('--in')) && histDom.kinds.some(k => k.includes('--out')),
  'historial: las etiquetas llevan la dirección teñida');
check(histDom.rows.some(r => r.includes(ops.firmas[0].name)) && histDom.rows.some(r => r.includes(ops.venta.name)),
  'historial: nombra las operaciones reales');
/* filtro por país en historial */
const paisOps = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA;
  return { code: String(D.country), n: L.signHistory().filter(o => String(o.country || D.country || '') === String(D.country)).length };
});
await pickCountry(paisOps.code);
await page.waitForTimeout(500);
const filtroHist = await page.evaluate(() => ({
  rows: document.querySelectorAll('#scr-body .fmap-op').length,
  sel: (document.querySelector('#scr-body .fmap__sel') || {}).textContent || '',
  clubs: document.querySelectorAll('#scr-body .fmap-club[data-action="fichar-map-club"]').length,
}));
console.log('  filtro historial:', paisOps.code, JSON.stringify(filtroHist));
check(filtroHist.rows === paisOps.n, `historial: el país filtra a sus ${paisOps.n} operaciones`);
check(filtroHist.clubs === 0, 'historial: sin chips de club (son del modo agenda)');

/* ---------- 5. Informe del director por bandas ---------- */
console.log('\n=== 5. LECTURA DEL DIRECTOR ===');
const dir = await page.evaluate(() => {
  const s = PCF.league.state;
  return { has: !!(s.staff2 && s.staff2.director), level: s.staff2 && s.staff2.director ? s.staff2.director.level : null };
});
console.log('  director del fixture:', JSON.stringify(dir));
/* vuelve a agenda con el país de la agenda más poblado elegido */
await page.click('#scr-body [data-action="fichar-map-mode"][data-arg="agenda"]');
await page.waitForTimeout(400);
/* El país elegido en historial persiste al volver a agenda (estado de
   vista): hay que quitar el filtro o el pick de abajo lo conmutaría OFF. */
await page.evaluate(() => { const b = document.querySelector('#scr-body [data-action="fichar-map-clear"]'); if (b) b.click(); });
await page.waitForTimeout(300);
const objetivo = await page.evaluate(() => {
  const D = PCF.DATA, L = PCF.league;
  const por = {};
  L.visibleTransfers().forEach(tr => {
    const c = String(tr.leagueCountry || D.country || '');
    (por[c] = por[c] || []).push(tr);
  });
  const code = Object.keys(por).sort((a, b) => por[b].length - por[a].length)[0];
  const list = por[code];
  const best = list.slice().sort((a, b) => (b.med || 0) - (a.med || 0))[0];
  return { code, n: list.length, bestName: best.name, bestMed: best.med };
});
console.log('  mercado objetivo:', JSON.stringify(objetivo));
await pickCountry(objetivo.code);
await page.waitForTimeout(500);
const informe0 = await page.evaluate(() => ({
  report: (document.querySelector('#scr-body .fmap__report') || {}).textContent || '',
  vac: !!document.querySelector('#scr-body .fmap__report--vac'),
}));
check(!informe0.vac, 'informe: con director contratado la tarjeta firma lectura');
/* banda top: clonar la ficha completa de otro empleado con role
   'director' (el OJO del RELEVO de F-28 — un parche sintético sin
   emp.attrs rompe trainWeek). */
await page.evaluate(() => {
  const s = PCF.league.state;
  const otro = Object.values(s.staff2 || {}).find(e => e && e.role !== 'director');
  if (s.staff2.director) s.staff2.director.level = 10;
  else if (otro) s.staff2.director = { ...JSON.parse(JSON.stringify(otro)), role: 'director', level: 10 };
});
await page.click('#scr-body [data-action="fichar-map-clear"]');
await page.waitForTimeout(350);
const mercados = await page.evaluate(() => ({
  bloque: (document.querySelectorAll('#scr-body .fmap__ctry') || []).length,
  chips: [...document.querySelectorAll('#scr-body .fmap-club[data-action="fichar-map-pick"]')].length,
  txt: [...document.querySelectorAll('#scr-body .fmap__ctry')].map(e => e.textContent),
}));
console.log('  lectura por mercados:', JSON.stringify(mercados));
check(mercados.txt.some(x => x.includes('mercados')) && mercados.chips > 0, 'mercados: la «Lectura por mercados» lista los orígenes');
await pickCountry(objetivo.code);
await page.waitForTimeout(500);
const informeTop = await page.evaluate(() => (document.querySelector('#scr-body .fmap__report') || {}).textContent || '');
console.log('  informe top:', informeTop.replace(/\s+/g, ' ').slice(0, 220));
check(informeTop.includes(objetivo.bestName), `informe top: nombra al mejor (${objetivo.bestName})`);
check(informeTop.includes('del valor'), 'informe top: índice de precio exacto');
/* banda mid */
await page.evaluate(() => { PCF.league.state.staff2.director.level = 6; });
await page.click('#scr-body [data-action="fichar-map-clear"]');
await page.waitForTimeout(300);
await pickCountry(objetivo.code);
await page.waitForTimeout(500);
const informeMid = await page.evaluate(() => (document.querySelector('#scr-body .fmap__report') || {}).textContent || '');
console.log('  informe mid:', informeMid.replace(/\s+/g, ' ').slice(0, 200));
check(informeMid.includes('Medias') && !informeMid.includes(objetivo.bestName), 'informe mid: medias y veredicto sin nombres');
/* banda low */
await page.evaluate(() => { PCF.league.state.staff2.director.level = 2; });
await page.click('#scr-body [data-action="fichar-map-clear"]');
await page.waitForTimeout(300);
await pickCountry(objetivo.code);
await page.waitForTimeout(500);
const informeLow = await page.evaluate(() => (document.querySelector('#scr-body .fmap__report') || {}).textContent || '');
console.log('  informe low:', informeLow.replace(/\s+/g, ' ').slice(0, 160));
check(informeLow.includes('no distingue nombres') && !informeLow.includes('Medias'), 'informe low: conteo+nivel sin detalle');
/* vacante */
await page.evaluate(() => { delete PCF.league.state.staff2.director; });
await page.click('#scr-body [data-action="fichar-map-clear"]');
await page.waitForTimeout(300);
await pickCountry(objetivo.code);
await page.waitForTimeout(500);
const informeVac = await page.evaluate(() => ({
  vac: !!document.querySelector('#scr-body .fmap__report--vac'),
  txt: (document.querySelector('#scr-body .fmap__report') || {}).textContent || '',
}));
console.log('  informe vac:', informeVac.txt.replace(/\s+/g, ' ').slice(0, 140));
check(informeVac.vac && informeVac.txt.includes('sin cubrir'), 'informe vac: función sin cubrir honesta');
await page.click('#scr-body [data-action="fichar-map-clear"]');
await page.waitForTimeout(300);
const sinMercados = await page.evaluate(() =>
  [...document.querySelectorAll('#scr-body .fmap__ctry')].map(e => e.textContent).some(x => x.includes('mercados')));
check(!sinMercados, 'informe vac: sin director no hay «Lectura por mercados»');

/* ---------- 6. Cruce del verano por career ---------- */
console.log('\n=== 6. CARRERA ===');
const carrera = await page.evaluate(() => {
  const L = PCF.league;
  const vieja = { dir: 'in', kind: 'fichaje', name: 'Veterano Ilustre', club: 'Sevilla', country: 'ES', n: 100, s: '1999/2000', ev: 5 };
  const prev = { seasons: 2, palmares: [], history: [], signings: [vieja] };
  const c = PCF.evolution.career.closeSeason(prev, { season: '2000/2001', div: 1, signings: L.state.signLog });
  const cap = PCF.evolution.career.closeSeason(
    { seasons: 1, palmares: [], history: [], signings: new Array(170).fill(vieja) },
    { season: '2001/2002', div: 1, signings: [vieja] });
  return {
    merged: c.signings.length, primero: c.signings[0] && c.signings[0].name,
    tieneVivas: c.signings.filter(x => x.s === '2000/2001').length,
    cap: cap.signings.length,
  };
});
console.log('  carrera:', JSON.stringify(carrera));
check(carrera.merged === 4 && carrera.primero === 'Veterano Ilustre' && carrera.tieneVivas === 3,
  'career: closeSeason funde el libro de la temporada tras el de carrera');
check(carrera.cap === 160, 'career: el tope de 160 recorta las más viejas');

/* ---------- 7. Modo Agenda intacto ---------- */
console.log('\n=== 7. AGENDA INTACTA ===');
await pickCountry(objetivo.code);
await page.waitForTimeout(500);
const agendaOk = await page.evaluate((code) => {
  const D = PCF.DATA, L = PCF.league;
  return { esperado: L.visibleTransfers().filter(tr => String(tr.leagueCountry || D.country || '') === code).length,
    items: document.querySelectorAll('#scr-body .list .item[data-tr]').length };
}, objetivo.code);
check(agendaOk.items === agendaOk.esperado, `agenda: el filtro de F-19 sigue acotando (${agendaOk.esperado})`);

/* ---------- 8. Persistencia ---------- */
console.log('\n=== 8. PERSISTENCIA ===');
const antesSave = await page.evaluate(() => { PCF.league.save(); return JSON.stringify(PCF.league.state.signLog); });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await cargarLiga(page);
await page.waitForTimeout(600);
const trasLoad = await page.evaluate(() => ({
  signLog: JSON.stringify(PCF.league.state.signLog),
  history: PCF.league.signHistory().length,
}));
check(trasLoad.signLog === antesSave, 'persistencia: el libro sale byte-equal tras save+load');
check(trasLoad.history === 3, 'persistencia: signHistory sigue sirviendo el libro');
await page.locator('[data-open="fichar"]').first().click();
await page.waitForSelector('#scr-body .fmap', { timeout: 8000 });
await page.click('#scr-body [data-action="fichar-map-toggle"]');
await page.waitForSelector('#scr-body .fmap__panel .wm__svg', { timeout: 8000 });
const modosReload = await page.evaluate(() => ({
  on: [...document.querySelectorAll('#scr-body .fmap__modes [data-action="fichar-map-mode"]')].find(b => b.classList.contains('is-on'))?.dataset.arg,
}));
check(modosReload.on === 'agenda', 'persistencia: el modo vuelve a agenda (efímero)');
await page.click('#scr-body [data-action="fichar-map-mode"][data-arg="historial"]');
await page.waitForTimeout(500);
const litTras = await page.evaluate(() => document.querySelectorAll('#scr-body .fmap path.wm-c.has').length);
check(litTras === 2, 'persistencia: el historial reluce tras la recarga (2 países)');

/* ---------- 9. i18n ---------- */
console.log('\n=== 9. i18n ===');
const i18n = await page.evaluate(() => {
  const out = {};
  ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'].forEach(l => {
    PCF.i18n.setLang(l);
    out[l] = [PCF.i18n.t('Agenda'), PCF.i18n.t('Cesión'), PCF.i18n.t('Lectura por mercados')];
  });
  PCF.i18n.setLang('es');
  return out;
});
/* «Agenda» es la traducción legítima en it/fr/de/pl (palabra compartida):
   el contrato es que la clave existe y las dos largas sí traducen. */
const trad = Object.values(i18n).every(([ag, ce, le]) =>
  !!ag && ce && ce !== 'Cesión' && le && le !== 'Lectura por mercados');
console.log('  i18n:', JSON.stringify(i18n));
check(trad, 'i18n: las claves nuevas traducidas en los 7 idiomas');

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`errores JS: ${errors.length}`);
errors.forEach(e => console.log('  ERR:', e));
console.log(`fallos: ${fails.length}`);
fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
if (errors.length || fails.length) process.exit(1);
console.log('OK');
