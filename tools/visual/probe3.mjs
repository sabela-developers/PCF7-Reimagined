import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage();
const errs = [];
page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const r = await page.evaluate(async () => {
  const j = await (await fetch('data/world.json')).json();
  const lg = j.leagues.find(l => l.country === 'ES' && l.season === '2000/2001');
  const team = lg.teams.find(t => /madrid/i.test(t.name)) || lg.teams[0];
  // interceptar reload para poder inspeccionar
  try {
    const p = PCF.packboot.prepare({ season: lg.season, country: lg.country, tier: lg.tier, team: team.id, name: 'Test' });
    const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 4s')), 4000));
    await Promise.race([p, timeout]);
    return { ok: true };
  } catch (e) {
    return { error: e.message, stack: (e.stack || '').split('\n').slice(0, 4).join(' | ') };
  }
});
console.log('prepare 2000/2001:', JSON.stringify(r, null, 1));
console.log('consola:', errs.slice(0, 5));
await browser.close();
