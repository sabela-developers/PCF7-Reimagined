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

const url = process.argv[2] || 'http://127.0.0.1:5194/';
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

/* 6) las tarjetas de preparador/médico en entrenamiento y enfermería muestran
   a la PERSONA REAL (deuda F1 cerrada 2026-12-10): antes enseñaban los
   nombres de ficción de data.js (Carlos Menéndez / Dr. Villalón) y el nivel
   plano obsoleto de staffLevels. */
for (let i = 0; i < 4; i++) {
  const cerrado = await page.evaluate(() => {
    const md = document.querySelector('#modal');
    return !md || md.hidden;
  });
  if (cerrado) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(900);
await page.locator('#screen [data-open="entrenamiento"]').first().click();
await page.waitForTimeout(900);
const cardEnt = await page.evaluate(() => {
  const s = PCF.league.state;
  const lvl = PCF.league.level('preparador');
  return {
    nombre: document.querySelector('.ent__coachname')?.textContent || '',
    esperado: s.staff2.preparador ? s.staff2.preparador.name : null,
    efecto: document.querySelector('.ent__coacheff')?.textContent || '',
    mulEsperada: '×' + (0.7 + 0.15 * lvl).toFixed(2),
  };
});
check(cardEnt.esperado && cardEnt.nombre === cardEnt.esperado,
  `entrenamiento: la tarjeta muestra al preparador real «${cardEnt.esperado}» (se lee «${cardEnt.nombre}»)`);
check(cardEnt.nombre !== 'Carlos Menéndez', 'entrenamiento: sigue el nombre de ficción de data.js');
check(cardEnt.efecto.includes(cardEnt.mulEsperada),
  `entrenamiento: ritmo mostrado «${cardEnt.efecto}» sin la multiplicadora employee-driven ${cardEnt.mulEsperada}`);
await page.locator('#screen [data-open="lesionados"]').first().click();
await page.waitForTimeout(900);
const cardLes = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    nombre: document.querySelector('.ent__coachname')?.textContent || '',
    esperado: s.staff2.medico ? s.staff2.medico.name : null,
  };
});
check(cardLes.esperado && cardLes.nombre === cardLes.esperado,
  `enfermería: la tarjeta muestra al médico real «${cardLes.esperado}» (se lee «${cardLes.nombre}»)`);
check(cardLes.nombre !== 'Dr. Villalón', 'enfermería: sigue el nombre de ficción de data.js');
console.log('tarjetas reales: entrenamiento=' + cardEnt.nombre + ' enfermería=' + cardLes.nombre);
await page.keyboard.press('Escape');
await page.waitForTimeout(600);

/* 7) persistencia tras recarga */
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const persist = await page.evaluate(() => {
  const s = PCF.league.state;
  return s && s.staff2 ? Object.keys(s.staff2).length : 0;
});
check(persist === 9, `empleados persisten tras recarga: ${persist}`);

/* 8) jubilación: staffSeasonEnd en vivo produce las plantillas correctas
   (deuda «retireundefined»: la clave rota no existe en el flujo enviado —
   aquí queda blindado). Un empleado se retira (desaparece y lo cuenta el
   diario) y otro avisa a 1 año con su plantilla de aviso. */
const jubil = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const antes = s.news.length;
  s.staff2.medico.age = s.staff2.medico.retireAt - 1;
  s.staff2.preparador.age = s.staff2.preparador.retireAt - 2;
  L.staffSeasonEnd();
  const nuevas = s.news.slice(0, s.news.length - antes).map(n => ({
    key: n.key, texto: PCF.i18n.t(n.key, n.params),
  }));
  return {
    medicoVivo: !!s.staff2.medico,
    claves: nuevas,
    hayUndefined: nuevas.some(n => n.key.includes('undefined') || n.texto.includes('undefined')),
    hayHuecos: nuevas.some(n => /\{(name|role|y)\}/.test(n.texto)),
  };
});
check(!jubil.medicoVivo, 'jubilación: el médico retirado desaparece de la plantilla');
check(jubil.claves.some(n => n.key === '{name} se retira del fútbol y deja vacante el puesto de {role}. Toca buscar sustituto.'),
  'jubilación: falta la plantilla de retirada (claves: ' + jubil.claves.map(n => n.key.slice(0, 30)).join(' | ') + ')');
check(jubil.claves.some(n => n.key === '{name} ({role}) se jubila al final de la próxima temporada. Hay que planificar la sucesión ya.'),
  'jubilación: falta la plantilla de aviso a 1 año');
check(!jubil.hayUndefined, 'jubilación: «undefined» en clave o texto — retireundefined reapareció');
check(!jubil.hayHuecos, 'jubilación: huecos sin rellenar en las noticias');
console.log('jubilación:', jubil.claves.map(n => n.texto.slice(0, 60)).join(' // '));

await browser.close();
console.log('\n--- smoke-staff ---');
if (errors.length) console.log('ERRORES de página:\n' + errors.join('\n'));
if (fails.length) { console.log('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(errors.length ? 'OK con errores de página (arriba)' : 'OK — sistema de empleados verificado');
