/* Verificación end-to-end del CIERRE DE TEMPORADA RICO (slice 0 de
   entre-temporadas): arranque Real Madrid 2000/01 → acelerar la temporada
   completa por el camino real de playNext → abrir el cierre desde el balón
   de SEGUIR → contrastar lo pintado con la verdad del motor:
   campeón == standings()[0], Pichichi/Zamora == L.pichichi()/L.zamora(),
   puesto del usuario == positionOf, arco de copas coherente con s.cups.
   Capturas en artifacts/visual/fin-*.png. Sale con código 1 si hay fallos.
   Uso: node tools/visual/smoke-fin-temporada.mjs [url] */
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
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
else errors.push('no existe el botón de temporada 2000/2001');
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

/* --- acelerar la temporada entera por el camino real de playNext --- */
const acel = await page.evaluate(() => {
  const L = PCF.league;
  let n = 0;
  const t0 = performance.now();
  while (!L.over && n < 200) {
    /* indulto del palco: un cese a mitad simulación congela playNext */
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); n++;
  }
  const rows = L.standings();
  const pich = L.pichichi();
  const zam = L.zamora();
  return {
    ms: Math.round(performance.now() - t0),
    partidos: n,
    over: L.over,
    campeon: rows[0].team.name,
    campeonPts: rows[0].pts,
    posUser: L.positionOf(L.U),
    pichichi1: pich[0] ? { name: pich[0].name, g: pich[0].g } : null,
    zamora1: zam.lista[0] ? { name: zam.lista[0].name, ratio: zam.lista[0].ratio } : null,
    cups: Object.fromEntries(Object.entries(L.state.cups).map(([k, c]) => [k, {
      champion: c.champion, alive: c.alive, ties: Object.keys(c.ties || {}).length,
    }])),
  };
});
console.log('=== TEMPORADA SIMULADA ===');
console.log(`${acel.partidos} partidos en ${acel.ms}ms · campeón: ${acel.campeon} (${acel.campeonPts}) · usuario ${acel.posUser}º`);
console.log(`Pichichi: ${acel.pichichi1 && acel.pichichi1.name} (${acel.pichichi1 && acel.pichichi1.g}) · Zamora: ${acel.zamora1 && acel.zamora1.name} (${acel.zamora1 && acel.zamora1.ratio.toFixed(2)})`);
console.log('copas:', JSON.stringify(acel.cups));
check(acel.over, 'la temporada no llega a su fin tras 200 playNext');
check(acel.pichichi1 && acel.pichichi1.g > 0, 'no hay Pichichi con goles tras la temporada');
check(!!acel.zamora1, 'no hay Zamora con el mínimo tras la temporada');

/* --- abrir el cierre desde el balón de SEGUIR, como el usuario --- */
await page.locator('#btn-play').first().click();
await page.waitForTimeout(1600);
await page.screenshot({ path: `${outDir}/fin-temporada.png` });

/* --- contraste DOM contra la verdad del motor --- */
const dom = await page.evaluate(() => {
  const q = (sel) => (document.querySelector(sel) ? document.querySelector(sel).textContent.trim() : null);
  /* PV-29: el cierre es una pantalla p5, no un modal — el contrato es
     #screen visible con el .fin dentro. */
  const scr = document.querySelector('#screen');
  const visible = scr && !scr.hidden && !!scr.querySelector('.fin');
  return {
    visible,
    hero: q('.fin__hero__name'),
    heroK: q('.fin__hero__k'),
    heroUser: !!document.querySelector('.fin__hero--user'),
    meta: q('.fin__hero__meta'),
    chips: [...document.querySelectorAll('.fin__chips .cls-chipstat')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()),
    /* solo las filas de copa llevan el icono .fin__copaic — el resto de
       .fin__coparow son premios, XI ideal, palmarés e historial */
    coparows: [...document.querySelectorAll('.fin__coparow')].filter(r => r.querySelector('.fin__copaic')).map((r) => r.textContent.replace(/\s+/g, ' ').trim()),
    pichFirst: (document.querySelector('.trofeo-cat--pich tbody tr td:nth-child(2)') || {}).textContent || null,
    zamFirst: (document.querySelector('.trofeo-cat--zam tbody tr td:nth-child(2)') || {}).textContent || null,
    acciones: [...document.querySelectorAll('.fin .match__actions .btn')].map((b) => b.textContent.trim()),
    nada: !document.querySelector('.fin'),
    finalPosViejo: !!document.querySelector('.final-pos'),
  };
});
console.log('=== CIERRE PINTADO ===');
console.log('hero:', dom.heroK, '|', dom.hero, '|', dom.meta);
console.log('chips:', JSON.stringify(dom.chips));
console.log('copas:', JSON.stringify(dom.coparows));
console.log('acciones:', JSON.stringify(dom.acciones));

check(dom.visible, 'la pantalla de cierre no se abre desde el balón');
check(!dom.nada, 'no existe el contenedor .fin');
check(!dom.finalPosViejo, 'sobrevive el cierre raquítico viejo (.final-pos)');
check(dom.hero && dom.hero.includes(acel.campeon), `el héroe no nombra al campeón real (${acel.campeon})`);
check(dom.meta && dom.meta.includes(String(acel.campeonPts)), `el héroe no trae los puntos del campeón (${acel.campeonPts})`);
check(dom.heroUser === (acel.posUser === 1), `el tono celebratorio del héroe no casa con el campeón (usuario ${acel.posUser}º)`);
check(dom.chips.some((c) => c.includes(`${acel.posUser}º`)), `los chips no traen el puesto real del usuario (${acel.posUser}º)`);
if (acel.pichichi1) check(dom.pichFirst && dom.pichFirst.includes(acel.pichichi1.name), `el Pichichi pintado no es el real (${acel.pichichi1.name})`);
if (acel.zamora1) check(dom.zamFirst && dom.zamFirst.includes(acel.zamora1.name), `el Zamora pintado no es el real (${acel.zamora1.name})`);
const copasJugadas = Object.entries(acel.cups).filter(([, c]) => c.champion || c.ties > 0);
check(dom.coparows.length === copasJugadas.length, `filas de copas pintadas (${dom.coparows.length}) != copas disputadas (${copasJugadas.length})`);
if (copasJugadas.some(([, c]) => c.champion)) {
  check(dom.coparows.some((r) => /Campeones/.test(r)), 'una copa ganada no se celebra en el cierre');
}
if (copasJugadas.some(([, c]) => !c.champion && c.ties > 0)) {
  check(dom.coparows.some((r) => /Eliminados/.test(r)), 'una copa perdida no aparece como eliminados');
}
/* El botón de continuar es «Jugar la {season}» desde el slice 1 de
   entre-temporadas (la etiqueta «Nueva temporada» quedó dormida en T). */
check(dom.acciones.some((a) => /clasificación/i.test(a)) && dom.acciones.some((a) => /Jugar la/i.test(a)), 'faltan las acciones Ver clasificación / Jugar la temporada siguiente');

/* --- la clasificación se abre desde el cierre --- */
const btnCls = page.locator('.fin .match__actions .btn').first();
await btnCls.click();
await page.waitForTimeout(1200);
const cls = await page.evaluate(() => ({
  tabla: document.querySelectorAll('.p5tbl tbody tr').length,
  primera: (document.querySelector('.p5tbl tbody tr .team-cell__n') || {}).textContent || '',
}));
console.log(`clasificación desde el cierre: ${cls.tabla} filas, líder ${cls.primera}`);
check(cls.tabla >= 18, 'la clasificación no se abre desde el cierre');
check(cls.primera.includes(acel.campeon.slice(0, 8)), 'el líder de la tabla no es el campeón del héroe');
await page.screenshot({ path: `${outDir}/fin-clasificacion.png` });

/* --- persistencia: grabar, recargar y comprobar que el mundo sigue en pie --- */
await page.evaluate(() => PCF.league.save());
await page.reload({ waitUntil: 'networkidle' }).catch(() => {});
await page.waitForTimeout(1800);
const re = await page.evaluate(() => ({
  over: PCF.league && PCF.league.over,
  posUser: PCF.league ? PCF.league.positionOf(PCF.league.U) : 0,
}));
console.log('tras recarga:', JSON.stringify(re));
check(re.posUser === acel.posUser, 'el puesto no sobrevive a la recarga');

console.log('\n=== ERRORES JS ===');
console.log(errors.length ? errors.join('\n') : '(ninguno)');
console.log('\n=== FALLOS ===');
console.log(fails.length ? fails.join('\n') : '(ninguno)');
await browser.close();
if (errors.length || fails.length) process.exit(1);
console.log('\nSMOKE FIN TEMPORADA: VERDE');
