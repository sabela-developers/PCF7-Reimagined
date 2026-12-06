import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
// buscar la liga ESP 2000/2001 en el registro y preparar con un equipo real
const r = await page.evaluate(async () => {
  const lg = PCF.world.all().find(l => l.season === '2000/2001' && l.country === 'ES');
  if (!lg) return { error: 'no hay ESP 2000/2001 en el registro' };
  const team = lg.teams.find(t => /madrid/i.test(t.name)) || lg.teams[0];
  try {
    await PCF.packboot.prepare({ season: lg.season, country: lg.country, tier: lg.tier, team: team.id, name: 'Test' });
    return { preparando: true, team: team.name };
  } catch (e) {
    return { error: 'prepare lanzo: ' + e.message, stack: (e.stack || '').slice(0, 300) };
  }
});
console.log('resultado prepare:', JSON.stringify(r));
await page.waitForTimeout(5000);
const st = await page.evaluate(() => ({
  liga: PCF.DATA.leagueName || null,
  season: PCF.DATA.season,
  equipos: PCF.DATA.teams.length,
  plantilla: PCF.DATA.squad ? PCF.DATA.squad.length : -1,
  userTeam: PCF.DATA.userTeam,
}));
console.log('estado tras arranque:', JSON.stringify(st));
console.log('errores:', errs.length ? errs.slice(0, 6) : 'ninguno');
await browser.close();
