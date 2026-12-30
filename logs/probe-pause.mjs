import { harness, bootPartida, sembrar } from '../tools/visual/lib-fixture.mjs';
const { browser, page, errors } = await harness();
const url = process.argv[2] || 'http://127.0.0.1:5194/';
const boot = await bootPartida(page, { url, sink: { errors } });
console.log('boot', boot.booted);
await sembrar(page, 7);
await page.evaluate(() => {
  const b = document.createElement('button');
  b.dataset.open = 'partido';
  document.body.appendChild(b); b.click(); b.remove();
});
await page.waitForTimeout(700);
await page.click('#match-actions [data-action="viz"]');
await page.waitForTimeout(1600);
console.log('pre', await page.evaluate(() => ({
  mviz: document.querySelectorAll('.mviz').length,
  active: document.activeElement && document.activeElement.tagName + '.' + document.activeElement.className,
  pauseKey: PCF.league.matchCfg().keys.pause,
  paused: PCF.matchviz.active() && PCF.matchviz.active().state().paused,
})));
await page.evaluate(() => {
  window.__keys = [];
  const rec = ph => e => window.__keys.push({ ph, code: e.code, key: e.key, target: e.target && (e.target.tagName + '.' + e.target.className), dp: e.defaultPrevented });
  document.addEventListener('keydown', rec('cap'), true);
  document.addEventListener('keydown', rec('bub'));
});
await page.keyboard.press('p');
for (const ms of [0, 50, 200, 400]) {
  if (ms) await page.waitForTimeout(ms);
  console.log('t+' + ms, await page.evaluate(() => ({
    paused: PCF.matchviz.active() && PCF.matchviz.active().state().paused,
    keys: window.__keys,
    active: document.activeElement && document.activeElement.tagName + '.' + document.activeElement.className,
  })));
}
await browser.close();
