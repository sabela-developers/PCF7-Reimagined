import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const { existsSync } = require('fs');
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
const errors = [];
page.on('pageerror', err => errors.push(String(err.message).slice(0, 100)));
await page.goto('http://127.0.0.1:5196/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().click();
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
// 1. orden del menu del escritorio
const menu = await page.evaluate(() => [...document.querySelectorAll('.menu .row')].map(r => r.getAttribute('data-open')));
console.log('menu desk:', JSON.stringify(menu));
const iPlantilla = menu.indexOf('plantilla'), iEmpleados = menu.indexOf('empleados');
console.log('plantilla antes de empleados:', iPlantilla >= 0 && iEmpleados >= 0 && iPlantilla < iEmpleados ? 'SI' : 'NO');
console.log('lesionados fuera del menu:', !menu.includes('lesionados') ? 'SI' : 'NO', '| estadisticas fuera:', !menu.includes('estadisticas') ? 'SI' : 'NO');
// 2. alineacion con la barra de familia
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(1200);
const tabsAli = await page.locator('.toolbar--alifam').count();
console.log('barra familia en alineacion:', tabsAli ? 'SI' : 'NO');
// 3. navegar a lesionados por la barra
await page.locator('.toolbar--alifam [data-open="lesionados"]').first().click();
await page.waitForTimeout(1000);
const enLes = await page.evaluate(() => ({ tabla: !!document.querySelector('.les__table'), tabs: document.querySelectorAll('.toolbar--alifam').length }));
console.log('lesionados carga dentro de la familia:', enLes.tabla && enLes.tabs ? 'SI' : 'NO');
// 4. estadisticas por la barra
await page.locator('.toolbar--alifam [data-open="estadisticas"]').first().click();
await page.waitForTimeout(1000);
const enEst = await page.evaluate(() => ({ tabla: !!document.querySelector('.est__table'), tabs: document.querySelectorAll('.toolbar--alifam').length }));
console.log('estadisticas carga dentro de la familia:', enEst.tabla && enEst.tabs ? 'SI' : 'NO');
// 5. volver a alineacion
await page.locator('.toolbar--alifam [data-open="alineacion"]').first().click();
await page.waitForTimeout(1000);
const vuelta = await page.evaluate(() => !!document.querySelector('.ali__table'));
// 6. seguros por la barra
await page.locator('.toolbar--alifam [data-open="seguros"]').first().click();
await page.waitForTimeout(1000);
const enSeg = await page.evaluate(() => ({ seg: !!document.querySelector('.seg__table, .seg'), tabs: document.querySelectorAll('.toolbar--alifam button').length }));
console.log('seguros carga dentro de la familia:', enSeg.seg ? 'SI' : 'NO', '| botones en barra:', enSeg.tabs);
console.log('seguros fuera del menu:', !menu.includes('seguros') ? 'SI' : 'NO');
console.log('entrenamiento fuera del menu:', !menu.includes('entrenamiento') ? 'SI' : 'NO');
// 7. entrenamiento por la barra
await page.locator('.toolbar--alifam [data-open="entrenamiento"]').first().click();
await page.waitForTimeout(1000);
const enEnt = await page.evaluate(() => !!document.querySelector('.ent__table, .ent'));
console.log('entrenamiento carga dentro de la familia:', enEnt ? 'SI' : 'NO');
console.log('vuelta a alineacion:', vuelta ? 'SI' : 'NO');
await page.screenshot({ path: 'artifacts/visual/ali-familia.png' });
console.log('errores:', errors.length ? errors.join(' | ') : 'ninguno');
await browser.close();
