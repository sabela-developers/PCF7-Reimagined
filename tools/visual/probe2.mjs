import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
const r = await page.evaluate(async () => {
  const j = await (await fetch('data/world.json')).json();
  const lg = j.leagues.find(l => l.country === 'ES' && l.season === '2000/2001');
  const out = { leagueKeys: Object.keys(lg), teamSample: lg.teams[0] };
  try {
    const res = PCF.world.add({
      season: lg.season, country: lg.country, tier: lg.tier, name: lg.name,
      teams: lg.teams.map(tm => ({ id: tm.id, name: tm.name, short: tm.short, strength: tm.strength, colors: tm.colors, pattern: tm.pattern })),
    });
    out.addResult = res;
    out.total = PCF.world.all().length;
  } catch (e) { out.error = e.message; }
  return out;
});
console.log(JSON.stringify(r, null, 1).slice(0, 900));
await browser.close();
