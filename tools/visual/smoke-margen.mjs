/* smoke-margen.mjs — e2e del MARGEN INFERIOR SAGRADO del desk
   (factory F-32, ESTILO §0.1.5: «NADA se corta contra el borde inferior
   del stage») y de la fila Bandeja retirada del menú (decisión cerrada
   del usuario: los dilemas se anuncian por la franja de la staff-card
   del rol origen y se abren desde su popover).

   Secciones:
   1. PIXEL-CHECK 1920×1080 — .bottom entera dentro del stage y cada
      .staff-card a ≥8 px lógicos del borde inferior (el padding del
      propio pie). Medido a escala 1.2 y traducido a píxeles lógicos.
   2. PIXEL-CHECK 1440×900 — la misma medida a escala 1.0.
   3. SIN FILA — no existe .row[data-open="bandeja"] ni #bandeja-badge
      en el desk.
   4. VÍA HONESTA — un dilema médico se anuncia en el feed del rol y su
      fila del popover abre la bandeja con el destello en el dilema.

   Uso: node tools/visual/smoke-margen.mjs [url] */

import { launchBrowser, newHarnessPage, bootPartida, FIXTURE } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const browser = await launchBrowser();
const { page, errors, fails, check } = await newHarnessPage(browser, { width: 1920, height: 1080 });

const boot = await bootPartida(page, { url });
console.log('boot:', JSON.stringify(boot));
check(boot.booted && boot.booted.team === FIXTURE.club, `partida lista (${boot.league} ${boot.season}, ${boot.team})`);

const medir = () => page.evaluate(() => {
  const st = document.querySelector('.stage').getBoundingClientRect();
  const bt = document.querySelector('.bottom').getBoundingClientRect();
  const scale = st.width / 1440 || 1; /* --stage-w: 1440px */
  const cards = [...document.querySelectorAll('.staff-card')].map(c => c.getBoundingClientRect());
  const maxBottom = cards.length ? Math.max(...cards.map(r => r.bottom)) : bt.top;
  return {
    scale: +scale.toFixed(3),
    bottomDentro: bt.bottom <= st.bottom + 0.5,
    huecoPx: +((st.bottom - maxBottom) / scale).toFixed(1),  /* px lógicos bajo la tarjeta más baja */
    huecoPie: +((st.bottom - bt.bottom) / scale).toFixed(1), /* px lógicos bajo el pie entero */
    nCards: cards.length,
    cortada: cards.some(r => r.bottom > st.bottom + 0.5),
  };
});

for (const [w, h, tag] of [[1920, 1080, '1920'], [1440, 900, '1440']]) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(600);
  const m = await medir();
  console.log(`  ${tag}:`, JSON.stringify(m));
  check(m.nCards === 9, `${tag}: las 9 staff-card están pintadas (${m.nCards})`);
  check(m.bottomDentro, `${tag}: el pie no se sale del stage (huecoPie=${m.huecoPie})`);
  check(!m.cortada && m.huecoPx >= 8,
    `${tag}: margen inferior sagrado — ninguna tarjeta corta y quedan ${m.huecoPx}px lógicos bajo la última`);
}

console.log('\n=== SIN FILA (F-32) ===');
check((await page.locator('.row[data-open="bandeja"]').count()) === 0,
  'no existe la fila Bandeja en el menú del desk');
check((await page.locator('#bandeja-badge').count()) === 0,
  'no existe el contador #bandeja-badge');

console.log('\n=== VÍA HONESTA: feed → popover → bandeja ===');
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  s.dilemmas = [];
  s.staff2 = s.staff2 || {};
  s.staff2.medico = s.staff2.medico || STAFF.genEmployee('medico', 0.8);
  const p = s.squad.find(x => !x.injured && !x.dilRisk);
  p.injured = 1; p.injury = { type: 'sobrecarga', total: 1 };
  s.squad.forEach(x => { if (x !== p && x.injured === 1) x.injured = 0; });
  for (let i = 0; i < 80 && !L.dilemmaPending(); i++) L.dilemmaSpawn('medico');
});
await page.waitForTimeout(300);
await page.locator('.staff-card[data-staff="medico"]').click();
await page.waitForSelector('#feedpop:not([hidden])', { timeout: 8000 });
const go = await page.evaluate(() =>
  [...document.querySelectorAll('#feedpop .feedpop__row .feedpop__go')].map(e => e.textContent.trim()));
check(go.some(t => /bandeja/i.test(t)), `el popover del médico anuncia el acceso a la bandeja (${JSON.stringify(go)})`);
await page.locator('#feedpop .feedpop__row', { hasText: 'bandeja' }).first().click();
await page.waitForSelector('#scr-body .item--dil', { timeout: 8000 });
check((await page.locator('#scr-body .item--dil').count()) >= 1,
  'la fila del popover abre la pantalla de la bandeja con el dilema');

console.log(`\n${fails.length ? 'FALLOS' : 'TODO VERDE'} — ${fails.length} fallos, ${errors.length} errores JS`);
fails.forEach(f => console.log('  FAIL:', f));
errors.forEach(e => console.log('  ERR :', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
