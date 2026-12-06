import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage();
const logs = [];
page.on('console', m => logs.push(m.type() + ': ' + m.text().slice(0, 160)));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3500);
const r = await page.evaluate(async () => {
  const out = {};
  out.hasWorld = !!(PCF.world && PCF.world.all);
  try { out.total = PCF.world.all().length; } catch (e) { out.err = e.message; }
  try { out.seasons = PCF.world.seasons().slice(0, 4); } catch (e) { out.err2 = e.message; }
  // ¿carga el fetch de world.json?
  try {
    const resp = await fetch('data/world.json');
    out.fetchStatus = resp.status;
    const j = await resp.json();
    out.jsonLeagues = j.leagues.length;
    out.sample = j.leagues.find(l => l.country === 'ES' && l.season === '2000/2001') ? 'ES 2000/2001 OK' : 'no en json';
  } catch (e) { out.fetchErr = e.message; }
  return out;
});
console.log(JSON.stringify(r, null, 1));
console.log(logs.filter(l => /packboot|error/i.test(l)).slice(0, 6).join('\n'));
await browser.close();
