/* smoke-entretemporada.mjs — e2e del SLICE 1 de ENTRE-TEMPORADAS:
   juega la temporada completa por evaluate, verifica el cierre rico,
   pulsa «Jugar la T+1» y audita la nueva temporada: envejecimiento
   jugador a jugador, techo/career_phase, unicidad, mercado regenerado,
   noticias de retirada y cero errores JS. */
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

/* arranque de carrera real: La Liga 2000/01, Real Madrid */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
const club = page.locator('.ts-club', { hasText: /madrid/i }).first();
await club.click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(4000);

const boot = await page.evaluate(() => ({ booted: PCF.packboot.booted(), season: PCF.DATA.season }));
if (boot.booted && boot.booted.team) ok('arranque en liga real: ' + JSON.stringify(boot.booted));
else done('no arranco la carrera');

/* foto de la plantilla T1 */
const t1 = await page.evaluate(() => {
  const L = PCF.league;
  return L.state.squad.map(p => ({ id: p.id, name: p.name, age: p.age, med: p.med, pos: p.pos }));
});
if (t1.length >= 18) ok('plantilla T1 con ' + t1.length + ' jugadores'); else fail('plantilla T1 pobre: ' + t1.length);

/* simular la temporada completa */
const played = await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
  return { over: L.over, ev: L.state.ev, total: L.EVENTS.length };
});
if (played.over) ok('temporada completa simulada: ' + played.ev + '/' + played.total + ' eventos');
else done('la temporada no llego a su fin: ' + JSON.stringify(played));

/* la pantalla de cierre existe y ofrece la transición */
/* una pantalla auto-abierta (pretemporada del arranque, cese, futuro…)
   tapa el escritorio y el data-open no se alcanza: capas cerradas antes */
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}
await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
await page.waitForTimeout(600);
await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
await page.waitForTimeout(800);
const endInfo = await page.evaluate(() => {
  const btn = document.querySelector('[data-action="next-season"]');
  return {
    hasNext: !!btn,
    label: btn ? btn.textContent.trim() : null,
    hasReset: !!document.querySelector('[data-action="reset"]'),
  };
});
if (endInfo.hasNext) ok('boton de transicion presente: «' + endInfo.label + '»'); else fail('no existe el boton next-season');
if (!/2001\/2002/.test(endInfo.label || '')) fail('la etiqueta no anuncia la T+1: ' + endInfo.label);
else ok('la etiqueta anuncia 2001/2002');

/* pulsar la transición — la pagina recarga sola */
/* la directiva pregunta por el banquillo antes de viajar (F-13): con la
   mesa sin decidir, next-season solo abre la pantalla del futuro — se
   firma la renovación por la vía API, misma decisión que el usuario */
await page.evaluate(async () => {
  const L = PCF.league;
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
  if (L.boardPending && L.boardPending()) {
    const of = await L.boardOffersLoad();
    const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
    if (renov) L.boardSign(renov.id);
  }
});
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(5000);

/* tras la recarga el juego entra solo (pcf7-entrar) — auditar T+1 */
const t2 = await page.evaluate(() => {
  if (!window.PCF || !PCF.DATA || !PCF.league) return null;
  const L = PCF.league;
  return {
    season: PCF.DATA.season,
    over: L.over,
    ev: L.state.ev,
    squad: L.state.squad.map(p => ({ id: p.id, name: p.name, age: p.age, med: p.med, pos: p.pos, potential: p.potential })),
    transfers: (PCF.DATA.transfers || []).length,
    events: L.EVENTS.length,
    news: L.state.news.map(n => (n.key || '') + ' ' + JSON.stringify(n.vars || {})).slice(0, 60),
    manager: PCF.DATA.manager,
  };
});
if (!t2) done('la T+1 no arranco — PCF no esta tras la recarga');
if (t2.season === '2001/2002') ok('la temporada nueva es 2001/2002'); else fail('season nueva incorrecta: ' + t2.season);
if (t2.ev === 0) ok('la T+1 arranca en el evento 0'); else fail('ev no reiniciado: ' + t2.ev);
if (t2.events > 30) ok('calendario de la T+1 regenerado: ' + t2.events + ' eventos'); else fail('calendario pobre: ' + t2.events);
if (t2.transfers > 5) ok('mercado regenerado: ' + t2.transfers + ' entradas'); else fail('mercado no regenerado: ' + t2.transfers);

/* envejecimiento jugador a jugador por nombre */
let aged = 0, mism = [], missing = [];
const byName = {};
t2.squad.forEach(p => { byName[p.name] = p; });
t1.forEach(p1 => {
  const p2 = byName[p1.name];
  if (!p2) { missing.push(p1.name + ' (' + p1.age + ',' + p1.pos + ')'); return; }
  if (p2.age === p1.age + 1) aged++;
  else mism.push(p1.name + ': ' + p1.age + '->' + p2.age);
});
if (!mism.length) ok('todos los supervivientes envejecen exactamente +1 (' + aged + ')');
else fail('edades inconsistentes: ' + mism.slice(0, 4).join(' | '));
if (missing.length) {
  const news = t2.news.join(' ');
  const llorados = missing.filter(n => news.includes(n.split(' ')[0]));
  ok('bajas de la plantilla (retiradas esperadas): ' + missing.join(', ') + (llorados.length ? ' — con noticia' : ''));
} else ok('sin bajas en la plantilla (ningun veterano en edad de retirada)');

/* unicidad: ningun jugador de mi plantilla aparece en el mercado */
const dupe = await page.evaluate(() => {
  const mine = new Set(PCF.league.state.squad.map(p => p.name));
  return (PCF.DATA.transfers || []).filter(t => mine.has(t.name)).map(t => t.name);
});
if (!dupe.length) ok('unicidad: nadie de mi plantilla esta en el mercado'); else fail('duplicados en mercado: ' + dupe.join(','));

/* retiradas del mundo en noticias */
const retNews = t2.news.filter(n => /cuelga las botas|carrera/.test(n)).length;
if (missing.length) {
  if (retNews > 0) ok('noticias de retirada presentes: ' + retNews);
  else fail('Sanchis se retiro pero no hay noticia de retirada');
} else if (retNews > 0) ok('noticias de retirada presentes: ' + retNews);
else ok('sin retiradas propias esta vez (esperable en plantilla joven)');

await page.screenshot({ path: 'artifacts/visual/entretemporada-t2.png', fullPage: false });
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
