import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const executablePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].filter(Boolean).find(c => existsSync(c));
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(800);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1000);
const swapped = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const del = s.squad.find(p => p.pos === 'DEL' && s.xi.includes(p.id));
  const i = s.xi.indexOf(del.id);
  const other = s.xi[7]; s.xi[i] = other; s.xi[7] = del.id;
  return { pid: del.id };
});
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(2500);
await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  [...s.querySelectorAll('button,[role="button"]')].find(e => /asesor|segundo/i.test(e.textContent))?.click();
});
await page.waitForTimeout(1400);
await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  [...s.querySelectorAll('button,[role="tab"]')].find(e => /^avisos/i.test(e.textContent.trim()))?.click();
});
await page.waitForTimeout(800);
// expandir hasta la tarjeta dem y seleccionarla
for (let k = 0; k < 4; k++) {
  const v = await page.evaluate(() => {
    const s = document.querySelector('[data-tacpro]').shadowRoot;
    const m = s.querySelector('#modal-analyst');
    const hay = /figura fuera de puesto/i.test(m.innerText || '');
    const mas = [...m.querySelectorAll('button')].find(x => /más ideas/i.test(x.textContent));
    if (!hay && mas) { mas.click(); return 'expand'; }
    return hay ? 'visible' : 'gone';
  });
  if (v !== 'expand') break;
  await page.waitForTimeout(700);
}
// seleccionar tarjeta dem y describir el botón de aplicar
await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  const m = s.querySelector('#modal-analyst');
  const leaf = [...m.querySelectorAll('*')].find(e => e.children.length === 0 && /^Entrenar posición$/.test(e.textContent.trim()));
  (leaf && (leaf.closest('button,[role="button"],[data-acard],[class*="card"],li,article') || leaf))?.click();
});
await page.waitForTimeout(800);
const info = await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  const m = s.querySelector('#modal-analyst');
  const el = [...m.querySelectorAll('*')].find(e => e.children.length === 0 && /Asignar entrenamiento/.test(e.textContent.trim()));
  const chain = [];
  let n = el;
  while (n && n !== m) { chain.push(`${n.tagName.toLowerCase()}.${String(n.className).split(' ')[0]}${n.dataset ? ':' + Object.keys(n.dataset).join(',') : ''}`); n = n.parentElement; }
  return { elTag: el && el.tagName, chain: chain.slice(0, 6), clickables: [...m.querySelectorAll('button,[data-acard],[role="button"]')].filter(b => /asignar|aplicar/i.test(b.textContent)).map(b => ({ tag: b.tagName, cls: String(b.className).slice(0, 40), txt: b.textContent.trim().slice(0, 60) })) };
});
console.log('INFO:', JSON.stringify(info, null, 1));
// clic real en el botón que contiene "Asignar entrenamiento"
const applied = await page.evaluate(() => {
  const s = document.querySelector('[data-tacpro]').shadowRoot;
  const m = s.querySelector('#modal-analyst');
  const leaf = [...m.querySelectorAll('*')].find(e => e.children.length === 0 && /Asignar entrenamiento/.test(e.textContent.trim()));
  const btn = leaf && (leaf.closest('button,[role="button"],[data-acard],[data-action]') || leaf);
  if (btn) { btn.click(); return btn.tagName + ' ' + String(btn.className).slice(0, 50); }
  return 'not-found';
});
console.log('APPLY:', applied);
await page.waitForTimeout(1400);
const res = await page.evaluate((pid) => {
  const m = document.querySelector('[data-tacpro]').shadowRoot.querySelector('#modal-analyst');
  return { pt: PCF.league.positionTrainingOf ? PCF.league.positionTrainingOf(pid) : null, tail: (m.innerText || '').split('\n').filter(x => x.trim()).slice(-12) };
}, swapped.pid);
console.log('RESULT:', JSON.stringify(res, null, 1).slice(0, 1400));
await browser.close();
