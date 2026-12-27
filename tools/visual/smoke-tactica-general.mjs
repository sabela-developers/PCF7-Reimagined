/* Verifica la entrada directa a la única pantalla de Tácticas: la pizarra
   PCFPRO integrada, sin selector General/Avanzadas.
   Uso: node tools/visual/smoke-tactica-general.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(existsSync);

const url = process.argv[2] || 'http://localhost:5173/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); console.log((cond ? '  PASS ' : '  FAIL ') + msg); };

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(900);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(800);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1800);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(500); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(800); }
let club = page.locator('[data-ts="club:Q8857"]').first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(450);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1000);

// --- Tácticas abre directamente la pizarra avanzada ---
await page.locator('[data-open="tacticas"]').first().click();
/* La pizarra vive en un Shadow DOM (trasplante): el host conserva los
   expandos contentDocument/contentWindow de compatibilidad con la era
   iframe — el resto del harness no nota el cambio. */
await page.waitForFunction(() => {
  const host = document.querySelector('#scr-body [data-tacpro]');
  return !!(host && host.contentDocument && host.contentDocument.querySelector('.tac-v2') && window.PCFPRO);
}, null, { timeout: 15000 });
await page.waitForTimeout(1400);

const board = await page.evaluate(() => {
  const frame = document.querySelector('#scr-body [data-tacpro]');
  const doc = frame && frame.contentDocument;
  const pro = frame && frame.contentWindow && frame.contentWindow.PCFPRO;
  const rows = doc ? [...doc.querySelectorAll('#squad-list .player-row')] : [];
  const rowColors = ['por', 'def', 'med', 'del'].map(pos => {
    const row = doc && doc.querySelector(`#squad-list .player-row.pos-${pos}`);
    return row ? getComputedStyle(row).backgroundColor : null;
  });
  const bodyRect = document.querySelector('#scr-body').getBoundingClientRect();
  const frameRect = frame && frame.getBoundingClientRect();
  const outerHeader = getComputedStyle(document.querySelector('.scr__head'));
  const back = getComputedStyle(document.querySelector('.scr__back'));
  const innerRoot = doc && doc.querySelector('.tac-v2');
  return {
    frame: !!frame,
    tabs: !!document.querySelector('#scr-body .tac-tabs'),
    managerReady: !!(pro && pro.managerReady),
    players: pro && pro.state && pro.state.players ? pro.state.players.length : 0,
    globalScroll: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    headerHeight: outerHeader.height,
    headerChrome: outerHeader.backgroundImage.includes('radial-gradient'),
    backRadius: back.borderRadius,
    backPadding: back.padding,
    frameBottomGap: frameRect ? bodyRect.bottom - frameRect.bottom : Infinity,
    integrated: !!(innerRoot && innerRoot.classList.contains('integrado')),
    duplicateBrand: doc ? getComputedStyle(doc.querySelector('.brand-group')).display !== 'none' : true,
    innerFooter: doc ? getComputedStyle(doc.querySelector('.footer-bar')).display !== 'none' : true,
    table: !!(doc && doc.querySelector('.squad-table.tbl')),
    sharedTableStyles: !!(doc && doc.querySelector('link[href="/css/manager-table.css"]')),
    rows: rows.length,
    /* offsetHeight: el rect de getBoundingClientRect llega escalado por el
       zoom ×1.2 del .stage; en el iframe las medidas internas eran px de
       layout sin escala */
    rowHeight: rows[0] ? rows[0].offsetHeight : 0,
    rowColors,
    tableHeaders: doc ? [...doc.querySelectorAll('.squad-table thead th')].map(cell => cell.textContent.trim()) : [],
    assistantVisible: !!(doc && doc.querySelector('#assistant-card:not([hidden])')),
    assistantPhoto: !!(doc && doc.querySelector('#assistant-photo')?.naturalWidth),
    assistantName: doc?.querySelector('#assistant-name')?.textContent.trim() || '',
    assistantHeight: doc?.querySelector('#assistant-card')?.offsetHeight || 0,
    visibleTabs: doc ? [...doc.querySelectorAll('#cmd-tabs .ctab')].map(tab => tab.textContent.trim()) : [],
    hasSetPieceTab: !!(doc && doc.querySelector('#cmd-tabs [data-tab="setpiece"], #tab-setpiece')),
    kpiCount: doc ? doc.querySelectorAll('.kpi-chip').length : 0,
    dynamicEnergy: doc?.querySelector('#kpi-energy')?.textContent.trim() || '',
  };
});
check(board.frame && !board.tabs, 'Tácticas monta el tablero directamente, sin pestañas General/Avanzadas');
check(board.managerReady && board.players === 11, `la pizarra recibe el once real (${board.players} jugadores)`);
check(board.headerHeight === '78px' && board.headerChrome && board.backRadius === '6px',
  `marco y Volver comparten el diseño de Alineación (${board.headerHeight}, ${board.backRadius})`);
check(board.frameBottomGap <= 12 && board.integrated && !board.duplicateBrand && !board.innerFooter,
  `el tablero ocupa el espacio disponible sin doble cabecera ni pie (${JSON.stringify({
    frameBottomGap: board.frameBottomGap, integrated: board.integrated,
    duplicateBrand: board.duplicateBrand, innerFooter: board.innerFooter,
  })})`);
check(board.table && board.sharedTableStyles && board.rows === 11 && board.rowHeight >= 24 && board.rowHeight <= 36 && new Set(board.rowColors).size === 4,
  `tabla amplia con densidad de Alineación y fondos de puesto (${JSON.stringify({ rows: board.rows, rowHeight: board.rowHeight, rowColors: board.rowColors })})`);
check(['ED', 'MED', 'VEL', 'RES', 'DEF', 'PAS', 'REG'].every(header => board.tableHeaders.includes(header)),
  `la tabla táctica muestra más atributos del once sin apretar los nombres (${JSON.stringify(board.tableHeaders)})`);
check(board.assistantVisible && board.assistantPhoto && board.assistantName && board.assistantHeight >= 110,
  `el segundo entrenador muestra foto, nombre y nivel (${JSON.stringify({
    visible: board.assistantVisible, photo: board.assistantPhoto, name: board.assistantName, height: board.assistantHeight,
  })})`);
check(board.visibleTabs.length === 3 && !board.hasSetPieceTab,
  `la navegación queda reducida a Jugador/Equipo/Jugadas (${JSON.stringify(board.visibleTabs)})`);
check(board.kpiCount === 3 && board.dynamicEnergy.endsWith('%'),
  `la franja superior muestra indicadores dinámicos (${board.kpiCount}, ${board.dynamicEnergy})`);
check(board.globalScroll <= 1, `la pantalla no introduce scroll global (${board.globalScroll}px)`);
await page.screenshot({ path: outDir + '/tacticas-tab-unica.png' });

console.log("\n=== ERRORES JS ===");
console.log(errors.length ? errors.join("\n") : '(ninguno)');
console.log("\n=== RESULTADO ===");
console.log(fails.length ? `FALLOS (${fails.length}):\n` + fails.join("\n") : 'TODO PASS');
if (errors.length) console.log('ERRORES JS PRESENTES');
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
