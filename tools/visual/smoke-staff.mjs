/* Verificación end-to-end del SISTEMA DE EMPLEADOS (F1, 2026-12-10):
   las ocho profesiones+nueve roles son personas con talento, especialidad y
   fecha de jubilación; la pantalla por departamentos muestra ficha completa,
   despedir con indemnización y mercado de 3 candidatos en vacante; los fx
   vivos reaccionan a la plantilla. Uso: node tools/visual/smoke-staff.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5196/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* flujo al despacho con Real Madrid 2000/01 */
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
await page.waitForTimeout(1200);

/* 1) los 9 empleados existen con talento, spec y jubilación */
const staff = await page.evaluate(() => {
  const L = PCF.league;
  const s = L.state;
  if (!s || !s.staff2) return { n: 0 };
  const list = Object.entries(s.staff2).map(([rol, e]) => e && ({
    rol, name: e.name, age: e.age, level: e.level, spec: e.spec,
    salary: e.salary, retireAt: e.retireAt,
    attrs: Object.keys(e.attrs).length,
  })).filter(Boolean);
  return { n: list.length, list, fx: STAFF.fxOf(s.staff2) };
});
check(staff.n === 9, `empleados generados: esperados 9, hay ${staff.n}`);
if (staff.n) {
  const prep = staff.list.find(x => x.rol === 'preparador');
  check(prep && prep.level >= 1 && prep.level <= 10, `nivel preparador en rango: ${prep && prep.level}`);
  check(prep && prep.spec && prep.attrs >= 4, `preparador con especialidad y atributos (spec=${prep && prep.spec})`);
  check(prep && prep.retireAt > prep.age, `jubilación futura: ${prep && prep.retireAt} > ${prep && prep.age}`);
  check(Object.keys(staff.fx).length >= 3, `fx vivos activos: ${Object.keys(staff.fx).join(',')}`);
  console.log('empleados:', staff.list.map(x => `${x.rol}=${x.name.split(' ')[0]}(${x.level})`).join(' '));
}

/* 2) pantalla EMPLEADOS: departamentos, fichas, botones */
const navEmp = page.locator('[data-nav="empleados"], .row', { hasText: /Empleados|empleados/ }).first();
if (await navEmp.count()) await navEmp.click(); else errors.push('no se encontró la navegación a empleados');
await page.waitForTimeout(900);
const pantalla = await page.evaluate(() => ({
  depts: document.querySelectorAll('.empdept').length,
  emps: document.querySelectorAll('.emp').length,
  attrs: document.querySelectorAll('.emp__attrbar').length,
  specs: document.querySelectorAll('.emp__spec').length,
  despidos: document.querySelectorAll('[data-action="fire-staff"]').length,
  barra: !!document.querySelector('.empbar'),
}));
check(pantalla.depts >= 5, `departamentos visibles: ${pantalla.depts}`);
check(pantalla.emps >= 9, `tarjetas de empleado: ${pantalla.emps}`);
check(pantalla.attrs >= 20, `barras de atributos pintadas: ${pantalla.attrs}`);
check(pantalla.specs >= 9, `especialidades mostradas: ${pantalla.specs}`);
check(pantalla.despidos >= 9, `botones de despido: ${pantalla.despidos}`);
await page.screenshot({ path: outDir + '/staff-pantalla.png' });

/* 3) despedir: fx caen, indemnización se cobra, aparece el mercado */
const antes = await page.evaluate(() => {
  const s = PCF.league.state;
  return { money: s.money, fxPrep: STAFF.fxOf(s.staff2).form || 0, n: Object.keys(s.staff2).length };
});
const btnFire = page.locator('[data-action="fire-staff"][data-arg="preparador"]').first();
if (await btnFire.count()) {
  await btnFire.click();
  await page.waitForTimeout(800);
} else errors.push('botón despedir preparador no encontrado');
const despues = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    money: s.money, fxPrep: STAFF.fxOf(s.staff2).form || 0,
    prepVivo: !!s.staff2.preparador,
    cands: document.querySelectorAll('.empcand').length,
    ficharBtns: document.querySelectorAll('[data-action="hire-staff"]').length,
  };
});
check(!despues.prepVivo, 'preparador despedido ya no está en la plantilla');
check(despues.fxPrep === 0, `fx de forma cae a 0 sin preparador: ${despues.fxPrep} (antes ${antes.fxPrep})`);
check(despues.money < antes.money, `indemnización cobrada: ${antes.money} -> ${despues.money}`);
check(despues.cands === 3, `mercado con 3 candidatos: ${despues.cands}`);
check(despues.ficharBtns === 3, `botones fichar: ${despues.ficharBtns}`);
await page.screenshot({ path: outDir + '/staff-mercado.png' });

/* 4) fichar al primer candidato devuelve al preparador vivo */
const btnHire = page.locator('[data-action="hire-staff"]').first();
if (await btnHire.count()) {
  await btnHire.click();
  await page.waitForTimeout(800);
} else errors.push('botón fichar no encontrado');
const recontratado = await page.evaluate(() => {
  const s = PCF.league.state;
  const fx = STAFF.fxOf(s.staff2);
  return {
    vivo: !!s.staff2.preparador,
    spec: s.staff2.preparador && s.staff2.preparador.spec,
    fxKeys: Object.keys(fx),
  };
});
check(recontratado.vivo, 'preparador recontratado');
check(recontratado.fxKeys.length > 0, `fx vivos tras recontratar (spec ${recontratado.spec}): ${recontratado.fxKeys.join(',')}`);

/* 5) la tira del escritorio muestra a las personas reales */
await page.evaluate(() => window.dispatchEvent(new Event('resize')));
const strip = await page.evaluate(() =>
  Array.from(document.querySelectorAll('.staff-card__name')).slice(0, 4).map(x => x.textContent));
check(strip.length >= 3, `tira del escritorio con nombres: ${strip.join(' | ')}`);
console.log('tira:', strip.join(' | '));

/* 6) persistencia tras recarga */
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const persist = await page.evaluate(() => {
  const s = PCF.league.state;
  return s && s.staff2 ? Object.keys(s.staff2).length : 0;
});
check(persist === 9, `empleados persisten tras recarga: ${persist}`);

await browser.close();
console.log('\n--- smoke-staff ---');
if (errors.length) console.log('ERRORES de página:\n' + errors.join('\n'));
if (fails.length) { console.log('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(errors.length ? 'OK con errores de página (arriba)' : 'OK — sistema de empleados verificado');
