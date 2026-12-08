/* Verificación end-to-end de las carreras PICHICHI y ZAMORA:
   arranque Real Madrid 2000/01 → comprobar que el payload trae
   leaguePlayers → jugar 8 jornadas por la interfaz → abrir el modal de
   clasificación y verificar: sección Pichichi con goleadores reales,
   sección Zamora con la regla de mínimo de partidos (nadie con pj < minPj
   aparece), y las pestañas Clasificación/Resultados cruzando ambos modales.
   Capturas en artifacts/visual/pichichi-*.png.
   Uso: node tools/visual/smoke-pichichi.mjs [url] */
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
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });
const check = (cond, msg) => { console.log((cond ? ' PASS ' : ' FAIL ') + msg); if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);

/* --- arranque Real Madrid 2000/01 --- */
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

/* --- el payload trae el índice de jugadores de liga --- */
const lp = await page.evaluate(() => {
  const lp = PCF.DATA.leaguePlayers || {};
  const ids = Object.keys(lp);
  const muestra = ids.length ? lp[ids[0]].slice(0, 3) : [];
  return { equipos: ids.length, muestra, total: ids.reduce((a, k) => a + lp[k].length, 0) };
});
console.log('leaguePlayers:', lp.equipos, 'equipos,', lp.total, 'jugadores; muestra:', JSON.stringify(lp.muestra));
check(lp.equipos >= 18, `el índice cubre ${lp.equipos} equipos de liga`);
check(lp.muestra.every(p => p.s && p.pos), 'las entradas llevan corto y posición');

/* --- jugar 8 jornadas por la interfaz --- */
for (let paso = 0; paso < 30; paso++) {
  const ev = await page.evaluate(() => {
    const L = PCF.league, s = L.state;
    const i = L.nextPlayable(s.ev);
    if (i >= L.EVENTS.length) return { fin: true };
    const fx = L.fixtureAt(i);
    return { i, comp: fx.comp, round: fx.event ? fx.event.round : -1, jugadas: s.results.length };
  });
  if (ev.fin || ev.jugadas >= 8) break;
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(1000);
  const quick = page.locator('button:has-text("Resultado rápido")').first();
  if (!(await quick.count())) break;
  await quick.click();
  await page.waitForTimeout(1500);
  const cont = page.locator('#modal [data-action="close"]').first();
  if (await cont.count()) await cont.click();
  await page.waitForTimeout(600);
}

const st = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const pich = L.pichichi();
  const zam = L.zamora();
  return {
    jugadas: s.results.length,
    npstats: Object.keys(s.pstats || {}).length,
    nkstats: Object.keys(s.kstats || {}).length,
    pich: pich.slice(0, 5),
    zamMin: zam.minPj,
    zam: zam.lista.slice(0, 5).map(k => ({ name: k.name, pj: k.pj, gc: k.gc, ratio: +k.ratio.toFixed(2) })),
    zamInfraccion: zam.lista.filter(k => k.pj < zam.minPj).length,
  };
});
console.log('jornadas:', st.jugadas, '| scorers trackeds:', st.npstats, '| keepers:', st.nkstats);
console.log('pichichi top5:', JSON.stringify(st.pich));
console.log('zamora (minPj', st.zamMin + '):', JSON.stringify(st.zam));
check(st.jugadas >= 6, `se jugaron ${st.jugadas} jornadas`);
check(st.npstats > 30, 'hay decenas de goleadores agregados en la liga');
check(st.nkstats >= 18, 'hay porteros de casi todos los equipos');
check(st.pich.length > 0 && st.pich[0].g >= 2, 'el líder Pichichi tiene goles');
check(st.zamInfraccion === 0, 'REGLA ZAMORA: ningún portero por debajo del mínimo aparece en la lista');
check(st.zam.length > 0 && st.zam.every(k => k.pj >= st.zamMin), 'todos los Zamora cumplen el mínimo de partidos');

/* --- modal de clasificación: pestañas + carreras --- */
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('[data-open]')].find(b => b.dataset.open === 'clasificacion');
  if (btn) btn.click();
});
await page.waitForTimeout(1100);
const modal = await page.evaluate(() => {
  const txt = document.getElementById('modal-body')?.textContent || '';
  return {
    pichichi: txt.includes('Pichichi'),
    zamora: txt.includes('Zamora'),
    tabRes: !![...document.querySelectorAll('#modal [data-open]')].find(b => b.dataset.open === 'resultados'),
    lider: !!document.querySelector('.trofeo-cat .is-leader'),
  };
});
check(modal.pichichi, 'el modal muestra la sección Trofeo Pichichi');
check(modal.zamora, 'el modal muestra la sección Trofeo Zamora');
check(modal.tabRes, 'la pestaña Resultados/Partidos cruza al otro modal');
await page.screenshot({ path: `${outDir}/pichichi-clasificacion.png` });

/* cruzar a resultados por la pestaña */
const tabR = page.locator('#modal [data-open="resultados"]').first();
if (await tabR.count()) {
  await tabR.click();
  await page.waitForTimeout(1100);
  const vuelve = await page.evaluate(() => !![...document.querySelectorAll('#modal [data-open]')].find(b => b.dataset.open === 'clasificacion'));
  check(vuelve, 'resultados devuelve a clasificación por pestaña');
  await page.screenshot({ path: `${outDir}/pichichi-resultados.png` });
}

console.log('=== errores de página ===');
errors.slice(0, 6).forEach(e => console.log('  ', e));
if (errors.length) fails.push('hay errores de página');
console.log(fails.length ? `\n*** ${fails.length} FALLOS ***` : '\n*** TODO OK ***');
await browser.close();
process.exit(fails.length ? 1 : 0);
