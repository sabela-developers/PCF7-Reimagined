import { harness, bootPartida, sembrar } from '../tools/visual/lib-fixture.mjs';
const { browser, page, errors } = await harness();
const url = process.argv[2] || 'http://127.0.0.1:5194/';
const boot = await bootPartida(page, { url, sink: { errors } });
if (!boot.booted) throw new Error('no boot');
await sembrar(page, 7);
await page.evaluate(() => PCF.league.matchCfgSet({ speed: 4 }));
await page.evaluate(() => {
  const b = document.createElement('button');
  b.dataset.open = 'partido';
  document.body.appendChild(b); b.click(); b.remove();
});
await page.waitForTimeout(700);
await page.click('#match-actions [data-action="interactive"]');
await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
let hit = null;
const samples = [];
const t0 = Date.now();
while (Date.now() - t0 < 50000) {
  const st = await page.evaluate(() => {
    const c = PCF.matchviz.active();
    const s = c && c.state();
    return s ? {
      min: s.min, paused: s.paused, halftime: s.halftime, finished: s.finished,
      half: s.arcade && s.arcade.half, poss: s.arcade && s.arcade.poss,
      panel: !!document.querySelector('.mviz__panel:not([hidden])'),
      injury: s.arcade && s.arcade.injury && { victim: s.arcade.injury.victim, status: s.arcade.injury.status },
    } : null;
  });
  if (!st) throw new Error('visor ausente');
  if (!samples.length || Math.abs(st.min - samples[samples.length - 1].min) >= 5 || st.paused !== samples[samples.length - 1].paused) samples.push(st);
  if (st.halftime) { hit = st; break; }
  if (st.paused && st.panel) {
    await page.locator('[data-action="viz-changes"]').first().click().catch(() => {});
    await page.waitForTimeout(120);
    await page.locator('[data-action="viz-pause"]').first().click().catch(() => {});
    await page.waitForTimeout(160);
  }
  await page.waitForTimeout(220);
}
if (!hit) {
  console.log(JSON.stringify({ timeout: true, samples, errors }, null, 1));
  await browser.close();
  process.exit(1);
}
await page.click('.mviz__half-go');
await page.waitForTimeout(150);
const resume = await page.evaluate(() => {
  const s = PCF.matchviz.active().state();
  return { min: s.min, paused: s.paused, halftime: s.halftime, half: s.arcade && s.arcade.half, restart: s.arcade && s.arcade.restart, poss: s.arcade && s.arcade.poss };
});
await page.waitForTimeout(900);
const later = await page.evaluate(() => {
  const s = PCF.matchviz.active().state();
  return { min: s.min, halftime: s.halftime, half: s.arcade && s.arcade.half, finished: s.finished };
});
console.log(JSON.stringify({ hit, resume, later, samples, errors }, null, 1));
await browser.close();
if (!hit.halftime || hit.min !== 45 || hit.half !== 1) process.exit(1);
if (resume.halftime || resume.half !== 2 || !resume.restart || resume.restart.k !== 'centro' || resume.restart.side !== 'r') process.exit(1);
if (!(later.min > 45) || later.half !== 2 || errors.length) process.exit(1);
