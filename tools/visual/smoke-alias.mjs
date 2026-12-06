import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
// arranque directo con payload: Brasil 2010/11
await page.evaluate(async () => {
  const sel = { season: '2010/2011', country: 'BR', tier: 1, team: '', name: 'Test' };
  await PCF.packboot.prepare(sel);
});
await page.waitForTimeout(4000);
const state = await page.evaluate(() => ({
  liga: PCF.DATA.leagueName,
  equipos: PCF.DATA.teams.length,
  nombres: PCF.DATA.teams.slice(0, 6).map(t => t.name),
  jugadores: (PCF.DATA.userTeam && PCF.DATA.userTeam.players || []).length,
}));
console.log('estado:', JSON.stringify(state, null, 1));
console.log('errores:', errs.length ? errs : 'ninguno');
await page.screenshot({ path: 'artifacts/visual/alias-brasil.png' });
await browser.close();
