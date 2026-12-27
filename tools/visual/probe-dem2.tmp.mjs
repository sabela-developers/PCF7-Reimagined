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
await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const del = s.squad.find(p => p.pos === 'DEL' && s.xi.includes(p.id));
  const i = s.xi.indexOf(del.id);
  const other = s.xi[7]; s.xi[i] = other; s.xi[7] = del.id;
});
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(2500);

/* aplicar la tarjeta dem: por su acción retrain */
const r = await page.evaluate(() => {
  const P = window.PCFPRO;
  const cat = P.advisorAudit ? P.advisorAudit('diagnostico') : null;
  const det = (cat && cat.detail || []).find(c => c.id === 'finding:dem:8');
  if (!det) return { err: 'sin finding', cat };
  /* aplica vía la API pública del asesor */
  const apply = P.advisorApply || P.applyCard || null;
  const host = document.querySelector('[data-tacpro]');
  const sh = host && host.shadowRoot;
  /* alternativa: ejecutar la acción directamente como hace el botón */
  return { det, hasApply: !!apply };
});
console.log('CARD:', JSON.stringify(r).slice(0, 800));

/* ruta DOM real: clic en la tarjeta Avisos → Aplicar */
const cardBtn = await page.evaluate(() => {
  const sh = document.querySelector('[data-tacpro]').shadowRoot;
  const avisos = [...sh.querySelectorAll('*')].filter(e => e.textContent && e.textContent.includes('figura fuera de puesto'));
  return { n: avisos.length, txt: avisos[0] ? avisos[0].textContent.trim().slice(0, 160) : null };
});
console.log('DOM:', JSON.stringify(cardBtn));
await browser.close();
