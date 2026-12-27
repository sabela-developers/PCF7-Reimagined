/* Sonda del aviso dem: — Mbappé (DC) en plaza de MD debe generar el
   finding «fuera de puesto» con la semántica fit() de alipro. */
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(800);

/* Arranque rápido: manager → SEGUIR → Real Madrid 2000/01 */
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

/* Cirugía: mete un delantero natural en una plaza de medio (4-2-4: los
   slots 7-10 son DEL; pongo un MED en DEL… mejor: muevo un DEL al MED).
   En 4-4-2 Rombo: slot 6 = MI (MED), 7 = MD, 8 = MP. Coloco un delantero
   (Raúl o Morientes, pos DEL) en el slot 7 (MD). */
const swap = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const del = s.squad.find(p => p.pos === 'DEL' && s.xi.includes(p.id));
  if (!del) return { err: 'sin DEL en el once' };
  const i = s.xi.indexOf(del.id);
  /* slot 7 de la Rombo = MD (MED). Intercambio con quien ocupe ese slot. */
  const other = s.xi[7];
  s.xi[i] = other; s.xi[7] = del.id;
  return { del: del.name, pf: del.pf, pf2: del.pf2, alSlot: 7 };
});
console.log('SWAP:', JSON.stringify(swap));

/* Abrir Tácticas y leer las tarjetas de la cola de Avisos */
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(2500);
const out = await page.evaluate(() => {
  const host = document.querySelector('[data-tacpro]');
  const sh = host && host.shadowRoot;
  const P = window.PCFPRO;
  const audit = P && P.advisorAudit ? P.advisorAudit('diagnostico') : null;
  return {
    audit,
    seed: P && P.debugState ? null : null
  };
});
console.log('AUDIT:', JSON.stringify(out.audit && out.audit.map ? out.audit.map(c => c.id || c) : out.audit));

/* Detalle del finding dem: si existe — título y acción */
const dem = await page.evaluate(() => {
  const P = window.PCFPRO;
  const cat = P && P.advisorAudit ? P.advisorAudit('diagnostico') : [];
  return cat.filter ? cat.filter(c => String(c.id || '').includes('dem:')) : cat;
});
console.log('DEM:', JSON.stringify(dem).slice(0, 1200));
await browser.close();
