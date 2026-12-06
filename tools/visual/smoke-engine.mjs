/* Prueba de humo del motor integrado: carga la app, captura errores de
   consola y hace capturas del flujo principal. Uso:
     node tools/visual/smoke-engine.mjs [url] [paso]
   paso: launcher | setup | teamsel | equipo | desk (por defecto launcher) */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const executablePath = chromeCandidates.find((c) => existsSync(c));
if (!executablePath) throw new Error('No se encuentra Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const step = process.argv[3] || 'launcher';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });

const errors = [];
const warnings = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
  if (msg.type() === 'warning') warnings.push(msg.text());
});
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
const badUrls = [];
page.on('response', (r) => { if (r.status() >= 400) badUrls.push(r.status() + ' ' + r.url().slice(0, 140)); });
page.on('requestfailed', (r) => badUrls.push('FAIL ' + r.url().slice(0, 140)));
page.on('console', (msg) => {
  if (msg.type() === 'error' && msg.text().includes('404')) {
    const loc = msg.location();
    badUrls.push('console404 @' + (loc && loc.url ? loc.url.slice(0, 120) : '?'));
  }
});

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1200);

if (step !== 'launcher') {
  // Entrar en Liga Manager: el launcher tiene tarjetas [data-lmod]; 'manager' abre setup.
  const card = page.locator('[data-lmod="manager"]').first();
  if (await card.count()) {
    await card.click();
    await page.waitForTimeout(900);
  } else {
    errors.push('no se encontró la tarjeta de Liga Manager en el launcher');
  }
}

if (['teamsel', 'equipo', 'desk'].includes(step)) {
  // setup: aceptar el modo por defecto y seguir.
  const go = page.locator('.ps-btn--go, [data-ps="go"]').first();
  if (await go.count()) { await go.click(); await page.waitForTimeout(1500); }
  else errors.push('no se encontró el botón SEGUIR de personalización');
}

if (['equipo', 'desk'].includes(step)) {
  // teamsel: elegir primera temporada, primer país iluminado y primer club.
  await page.waitForTimeout(1500);
  const chip = page.locator('.ts-chip').first();
  if (await chip.count()) {
    await chip.click();
    await page.waitForTimeout(700);
  }
  // elegir un club concreto: Real Madrid si está; si no, el primero
  let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
  if (!(await club.count())) club = page.locator('.ts-club').first();
  if (await club.count()) {
    await club.click();
    await page.waitForTimeout(500);
  } else errors.push('no hay clubes en teamsel');
}

if (step === 'desk') {
  const goBtn = page.locator('[data-ts="go"]').first();
  if (await goBtn.count() && !(await goBtn.isDisabled())) {
    await goBtn.click();
    // tras prepare() la página se recarga sola; esperar a la recarga + despacho
    await page.waitForTimeout(6000);
    await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(1500);
  } else errors.push('botón SEGUIR de teamsel no disponible');
}

await page.screenshot({ path: `${outDir}/smoke-${step}.png` });

if (step === 'desk') {
  const pl = page.locator('[data-open="plantilla"]').first();
  if (await pl.count()) {
    await pl.click({ timeout: 5000 }).catch(() => errors.push('no se pudo abrir plantilla'));
    await page.waitForTimeout(1000);
    const squadTxt = await page.evaluate(() => {
      const el = document.getElementById('modal-body');
      return el ? el.textContent.replace(/\s+/g, ' ').slice(0, 400) : '';
    });
    console.log('=== PLANTILLA (texto) ===');
    console.log(squadTxt);
    await page.screenshot({ path: `${outDir}/smoke-desk-plantilla.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }
}

// estado del mundo para diagnóstico
const diag = await page.evaluate(() => {
  const out = { external: !!window.PCF_EXTERNAL_DATA };
  try {
    out.booted = window.PCF && PCF.packboot ? PCF.packboot.booted() : null;
    out.leagues = PCF.world ? PCF.world.all().length : -1;
    out.seasonsCount = PCF.world ? PCF.world.seasons().length : -1;
    out.teamsInData = PCF.DATA ? PCF.DATA.teams.length : -1;
    out.userTeam = PCF.DATA ? PCF.DATA.userTeam : null;
    out.season = PCF.DATA ? PCF.DATA.season : null;
    out.leagueName = PCF.DATA ? PCF.DATA.leagueName : null;
    out.squadCount = PCF.DATA && PCF.DATA.squad ? PCF.DATA.squad.length : -1;
    out.launcherVisible = !!(PCF.launcher && PCF.launcher.visible);
  } catch (e) { out.error = e.message; }
  return out;
}).catch((e) => ({ evalError: e.message }));

console.log('=== DIAG ===');
console.log(JSON.stringify(diag, null, 1));
console.log('=== ERRORES DE CONSOLA (' + errors.length + ') ===');
errors.slice(0, 12).forEach((e) => console.log(' ·', e.slice(0, 220)));
if (!errors.length) console.log(' (ninguno)');
console.log('=== URLs ROTAS (' + badUrls.length + ') ===');
badUrls.slice(0, 10).forEach((u) => console.log(' ·', u));
console.log('captura: ' + outDir + '/smoke-' + step + '.png');

await browser.close();
process.exit(errors.length ? 1 : 0);
