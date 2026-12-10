/* Verificación end-to-end del i18n de la zona ALINEACIÓN (lote
   FORMATION_INFO): las 12 descripciones de sistemas tácticos que se pintan
   en la rejilla de la propia alineación y en el modal de «Tácticas
   predefinidas». Arranque Real Madrid 2000/01 y recorrido real en it/fr/de
   con delta cero de PCF.i18n.missing, positivos visibles y rebosado lateral
   medido; además resuelve el inventario completo del bloque en los 7
   idiomas. OJO: el inventario honesto previo (probe en vivo) midió que la
   zona acumulaba EXACTAMENTE estas 12 claves sin traducción y ninguna más —
   el resto de etiquetas de la pantalla ya venía cubierto de lotes previos.
   Uso: node tools/visual/smoke-i18n-alineacion.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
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

/* Inventario del lote: las filas del bloque insertado en i18n.js. Si alguien
   borra parte del bloque, esta lectura lo delata al bajar del suelo de 12. */
const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
const sec = i18nSrc.match(/\/\/ ----- Alineación: descripciones de los 12 sistemas \(FORMATION_INFO\) -----([\s\S]*?)\n  \};/);
if (!sec) throw new Error('no se encuentra el bloque i18n de alineación');
const KEY_ROWS = [...sec[1].matchAll(/^    "((?:[^"\\]|\\.)*)": \[/gm)].map((m) => JSON.parse('"' + m[1] + '"'));
if (KEY_ROWS.length < 12) throw new Error('inventario de alineación sospechosamente corto: ' + KEY_ROWS.length);

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };
const WHITELIST = new Set(['—']);

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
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
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const boot = await page.evaluate(() => ({ booted: PCF.packboot.booted(), season: PCF.DATA.season }));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);

async function cerrarTodo() {
  for (let i = 0; i < 4; i++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      const md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(480);
  }
  await page.waitForFunction(() => {
    const sc = document.querySelector('#screen');
    const md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  }, { timeout: 8000 });
}

async function abrirAlineacion() {
  await cerrarTodo();
  for (let intento = 0; intento < 3; intento++) {
    await page.locator('.row[data-open="alineacion"]:visible').first().click({ timeout: 8000 });
    await page.waitForFunction(() => {
      const sc = document.querySelector('#screen');
      return sc && !sc.hidden && !!sc.querySelector('.ali');
    }, { timeout: 6000 }).catch(() => {});
    if (await page.locator('#screen .ali').count()) return;
    await page.waitForTimeout(500);
  }
  throw new Error('no se pudo abrir Alineación');
}

const missingNow = () => page.evaluate(() => [...PCF.i18n.missing]);
const clearMissing = () => page.evaluate(() => PCF.i18n.missing.clear());
const textoPantalla = () => page.evaluate(() => document.querySelector('#screen')?.innerText || '');
const medirX = () => page.evaluate(() => {
  const el = document.querySelector('.scr__body');
  return el ? el.scrollWidth - el.clientWidth : -999;
});
const missSinWhite = (arr) => arr.filter((k) => !WHITELIST.has(k));

/* 1) Resolución directa del inventario completo en los siete idiomas. */
console.log('=== RESOLUCIÓN DIRECTA DEL INVENTARIO ===');
console.log('claves del bloque alineación:', KEY_ROWS.length);
const direct = await page.evaluate(({ keys }) => {
  const salida = {};
  for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
    PCF.i18n.setLang(lang);
    PCF.i18n.missing.clear();
    for (const k of keys) PCF.i18n.t(k);
    salida[lang] = [...PCF.i18n.missing];
  }
  PCF.i18n.setLang('es');
  PCF.i18n.missing.clear();
  return salida;
}, { keys: KEY_ROWS });
for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
  console.log(`  ${lang}: sin traducción=${direct[lang].length}`);
  check(direct[lang].length === 0, `${lang}: claves de alineación sin traducir: ${direct[lang].slice(0, 3).join(' | ')}`);
}

/* 2) Recorrido visual real en los tres idiomas de control de la familia. */
const EXPECT = {
  it: {
    equilibrado: 'Il sistema più equilibrato',
    rombo: 'Centrocampo a rombo',
    cerrado: 'Il sistema più chiuso',
    sistema: 'Modulo',
    auto: 'Convocazione automatica',
    media: 'Media squadra',
    predef: 'Tattiche predef.',
    modalNota: 'undici punti del minicampo'
  },
  fr: {
    equilibrado: 'Le système le plus équilibré',
    rombo: 'Milieu en losange',
    cerrado: 'Le système le plus fermé',
    sistema: 'Système',
    auto: 'Convocation automatique',
    media: 'Moyenne équipe',
    predef: 'Tactiques prédéf.',
    modalNota: 'onze points du mini-terrain'
  },
  de: {
    equilibrado: 'Das ausgewogenste System',
    rombo: 'Mittelfeld in Raute',
    cerrado: 'Das geschlossenste System',
    sistema: 'System',
    auto: 'Automatische Kaderwahl',
    media: 'Teamwert',
    predef: 'Vordef. Taktiken',
    modalNota: 'elf Punkte des Minifelds'
  }
};

const visibleIncludes = (txt, needle) => txt.toLowerCase().includes(needle.toLowerCase());

for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} ===`);
  const exp = EXPECT[lang];
  await page.evaluate((l) => { PCF.i18n.setLang(l); }, lang);
  /* Se limpia missing ANTES de abrir: el render de la pantalla es lo que se
     mide (las claves se anotan al pintar, no al resolver después). */
  await cerrarTodo();
  await clearMissing();
  await abrirAlineacion();
  await page.waitForTimeout(400);
  let miss = missSinWhite(await missingNow());
  let txt = await textoPantalla();
  let ox = await medirX();
  console.log(`  alineación: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/alineación: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.sistema), `${lang}/alineación: no se ve la etiqueta «${exp.sistema}»`);
  check(visibleIncludes(txt, exp.auto), `${lang}/alineación: no se ve «${exp.auto}»`);
  check(visibleIncludes(txt, exp.media), `${lang}/alineación: no se ve «${exp.media}»`);
  check(!/\{[a-z]+\}/.test(txt), `${lang}/alineación: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/alineación: rebosado lateral de ${ox}px`);
  /* OJO estructural (como las .db-band del museo): en la rejilla compacta
     de alineación las descripciones se PINTAN pero quedan display:none por
     diseño (.ali__systems .fmini__desc) — su sitio visible es el modal de
     predefinidas. Aquí se exige que las 12 estén en el DOM y resueltas
     (fallback=0 las cubre) y que ninguna quede en español. */
  const nDesc = await page.evaluate(() => document.querySelectorAll('#screen .ali .fmini__desc').length);
  console.log(`  descripciones pintadas en la rejilla (ocultas por diseño): ${nDesc}`);
  check(nDesc === 12, `${lang}/alineación: se esperaban 12 descripciones pintadas y hay ${nDesc}`);
  const descEs = await page.evaluate(() => {
    return [...document.querySelectorAll('#screen .ali .fmini__desc')]
      .map((el) => el.textContent.trim())
      .filter((d) => /Mediocentro en rombo|El sistema más equilibrado|Cinco defensas|Tres centrales/.test(d));
  });
  check(descEs.length === 0, `${lang}/alineación: descripciones en español dentro de la rejilla: ${descEs.slice(0, 2).join(' | ')}`);
  if (lang === 'de') await page.screenshot({ path: `${outDir}/i18n-alineacion-de.png` });

  /* Modal de tácticas predefinidas: misma rejilla, mismas descripciones. */
  await cerrarTodo();
  let abiertoTac = false;
  for (let intento = 0; intento < 3 && !abiertoTac; intento++) {
    try {
      await page.locator('.row[data-open="tacticas"]:visible').first().click({ timeout: 6000 });
      await page.waitForFunction(() => {
        const sc = document.querySelector('#screen');
        return sc && !sc.hidden && !!sc.querySelector('.tac-shell');
      }, { timeout: 5000 });
      abiertoTac = true;
    } catch (e) { await page.waitForTimeout(500); }
  }
  check(abiertoTac, `${lang}: no se pudo abrir Tácticas para el modal de predefinidas`);
  if (abiertoTac) {
    await clearMissing();
    const txtTac = await textoPantalla();
    check(visibleIncludes(txtTac, exp.predef), `${lang}/tácticas: no se ve el botón «${exp.predef}»`);
    await page.locator('#screen [data-action="tac-presets"]').first().click();
    await page.waitForFunction(() => {
      const md = document.querySelector('#modal');
      return md && !md.hidden && !!md.querySelector('.fgrid');
    }, { timeout: 5000 });
    await page.waitForTimeout(500);
    miss = missSinWhite(await missingNow());
    const txtModal = await page.evaluate(() => document.querySelector('#modal')?.innerText || '');
    console.log(`  predefinidas: fallback=${miss.length}`);
    check(miss.length === 0, `${lang}/predefinidas: fallback español: ${miss.slice(0, 4).join(' | ')}`);
    /* El modal es el hogar VISIBLE de las descripciones: aquí sí se exige
       verlas traducidas en pantalla (innerText solo recoge lo visible). */
    check(visibleIncludes(txtModal, exp.equilibrado), `${lang}/predefinidas: no se ve «${exp.equilibrado}»`);
    check(visibleIncludes(txtModal, exp.rombo), `${lang}/predefinidas: no se ve «${exp.rombo}»`);
    check(visibleIncludes(txtModal, exp.cerrado), `${lang}/predefinidas: no se ve «${exp.cerrado}»`);
    check(visibleIncludes(txtModal, exp.modalNota), `${lang}/predefinidas: no se ve la nota «${exp.modalNota}»`);
    const nDescM = await page.evaluate(() => {
      return [...document.querySelectorAll('#modal .fmini__desc')]
        .filter((el) => el.offsetParent !== null || el.getClientRects().length > 0).length;
    });
    check(nDescM === 12, `${lang}/predefinidas: se esperaban 12 descripciones visibles en el modal y hay ${nDescM}`);
    await page.screenshot({ path: `${outDir}/i18n-alineacion-predef-${lang}.png` });
  }
  await cerrarTodo();
}

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n de alineación verificado en pantalla (it/fr/de) y en inventario (7 idiomas)' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
