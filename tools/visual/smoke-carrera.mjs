/* smoke-carrera.mjs — e2e del SLICE 4 de ENTRE-TEMPORADAS: el estado de
   carrera cruza la transición. Temporada completa → cierre → T+1 con la
   caja arrastrada exacta, el historial escrito, el palmarés coherente con
   lo ganado de verdad y la pantalla de cierre mostrando la memoria. */
import { chromium } from 'playwright-core';

const URL = process.argv[2] || 'http://127.0.0.1:5196/';
const errors = [];
const fails = [];
const oks = [];
const ok = m => { oks.push(m); console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
await page.locator('.ts-club', { hasText: /madrid/i }).first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(4000);

const boot = await page.evaluate(() => PCF.packboot.booted());
if (!boot || !boot.team) { done('no arranco la carrera'); }
else ok('arranque verificado');

/* arranque limpio: sin career todavia — la memoria no se inventa */
const sinCareer = await page.evaluate(() => PCF.league.state.career === null || PCF.league.state.career === undefined);
if (sinCareer) ok('arranque limpio sin career (la memoria no se inventa)'); else fail('career presente en una partida nueva');

/* temporada completa */
const fin = await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) L.playNext();
  const s = L.state;
  const rows = L.standings();
  return {
    over: L.over, money: s.money,
    pos: L.positionOf(PCF.DATA.userTeam),
    champion: rows[0] && rows[0].team.id === PCF.DATA.userTeam,
    cupsWon: Object.keys(s.cups || {}).filter(k => s.cups[k] && s.cups[k].champion),
    pts: (rows.find(r => r.team.id === PCF.DATA.userTeam) || {}).pts,
  };
});
if (!fin.over) { done('la temporada no termino'); }
else ok('temporada completa — money ' + fin.money + ', pos ' + fin.pos + ', copas ganadas: [' + fin.cupsWon.join(',') + '], campeon liga: ' + fin.champion);

/* transición */
const endInfo = await page.evaluate(() => {
  const v = document.querySelector('[data-action="next-season"]');
  return !!v;
});
if (!endInfo) {
  await page.locator('[data-open="partido"], [data-nav="partido"]').first().click().catch(() => {});
  await page.waitForTimeout(700);
}
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(5000);

/* T+1: la memoria cruzó */
const t2 = await page.evaluate(() => {
  if (!window.PCF || !PCF.league) return null;
  const s = PCF.league.state;
  return {
    season: PCF.DATA.season,
    money: s.money,
    career: s.career,
    ledger0: s.ledger && s.ledger[0] ? s.ledger[0].key : null,
  };
});
if (!t2) { done('la T+1 no arranco'); }
if (t2.career) ok('career presente en la T+1'); else { fail('career ausente tras la transicion'); done(); }

/* la caja arrastrada exacta */
if (t2.money === fin.money) ok('la caja cruza EXACTA: ' + fin.money);
else fail('la caja no cruza exacta: fin T1=' + fin.money + ' arranque T2=' + t2.money);
if (/arrastrado/.test(t2.ledger0 || '')) ok('ledger honesto: «' + t2.ledger0 + '»');
else fail('ledger de arranque inesperado: ' + t2.ledger0);

/* historial */
const h = t2.career.history || [];
if (h.length === 1 && h[0].season === '2000/2001') ok('historial con la T1 escrita: ' + JSON.stringify({ season: h[0].season, pos: h[0].pos, pts: h[0].pts }));
else fail('historial incorrecto: ' + JSON.stringify(h).slice(0, 120));
if (h[0] && h[0].pos === fin.pos && h[0].pts === fin.pts) ok('posicion y puntos del historial son los reales');
else fail('historial no refleja la realidad: pos ' + (h[0] && h[0].pos) + ' vs ' + fin.pos);
if (t2.career.seasons === 1) ok('seasons=1 tras la primera transición'); else fail('seasons incorrecto: ' + t2.career.seasons);

/* palmarés coherente con lo ganado de verdad */
const pal = t2.career.palmares || [];
const esperados = (fin.champion ? 1 : 0) + fin.cupsWon.length;
if (pal.length === esperados) ok('palmarés coherente: ' + pal.length + ' títulos (' + pal.map(w => w.name).join(', ') + ')');
else fail('palmarés incoherente: ' + pal.length + ' vs esperados ' + esperados);

/* la pantalla de cierre de la T+1 mostrará la memoria — forzar fin de T+1 */
const fin2 = await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) L.playNext();
  return { over: L.over, money: L.state.money };
});
if (fin2.over) ok('segunda temporada tambien completa');
await page.waitForTimeout(400);
const memoria = await page.evaluate(() => {
  const html = document.body.innerHTML;
  return {
    palmares: html.includes('Tu palmarés con el club') || html.includes('palmarés'),
    historial: html.includes('Tu historial en el club') || html.includes('historial'),
    visible: !!(document.querySelector('.fin')),
  };
});
/* la vista de cierre puede no estar montada — navegar al partido */
if (!memoria.visible) {
  await page.locator('[data-open="partido"], [data-nav="partido"]').first().click().catch(() => {});
  await page.waitForTimeout(800);
}
const mem2 = await page.evaluate(() => ({
  palm: document.body.innerHTML.includes('Tu palmarés con el club'),
  hist: document.body.innerHTML.includes('Tu historial en el club'),
  filas: document.querySelectorAll('.fin__coparow').length,
}));
if (mem2.hist) ok('la pantalla de cierre muestra el historial (' + mem2.filas + ' filas)');
else fail('la pantalla de cierre no muestra el historial');
if (mem2.palm && esperados > 0) ok('y el palmarés acumulado');
else if (esperados === 0) ok('sin títulos en T1, sin palmarés que mostrar — honesto');
else fail('había títulos pero el palmarés no se pinta');

await page.screenshot({ path: 'artifacts/visual/carrera-t2-cierre.png' });
done();

function done(msg) {
  if (msg) fail(msg);
  console.log('\n== RESULTADO ==');
  console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
  fails.forEach(f => console.log('  FAIL:', f));
  errors.slice(0, 6).forEach(e => console.log('  JS:', e));
  browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
}
