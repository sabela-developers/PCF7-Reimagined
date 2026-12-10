/* Verificación end-to-end del i18n de TÁCTICA/PIZARRA/TIRADORES:
   arranque Real Madrid 2000/01 y recorrido real por la pizarra, tiradores
   y las seis pestañas de avanzadas en it/fr/de. En cada render se exige
   delta cero de PCF.i18n.missing (salvo símbolos sin lengua), se comprueba
   positivamente que las traducciones aparecen y se mide el rebosado lateral.
   Además resuelve directamente el inventario completo del bloque de táctica
   en los 7 idiomas y verifica el contexto homónimo Defensa::fase.
   Uso: node tools/visual/smoke-i18n-tactica.mjs [url] */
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

/* Inventario del lote: las filas del bloque insertado en i18n.js. No se
   duplican las claves a mano; si alguien borra parte de un bloque, esta
   lectura lo delata al bajar del suelo. Desde la reescritura de la pizarra
   hay DOS bloques acotados: el táctico clásico (que incluye las filas de
   fase «Con balón»/«Sin balón» tras la insignia de despliegue) y el bloque
   «Pizarra y simulador 2D de jugada» (herramientas, fases, marcaje y
   laboratorio). */
const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
const sec = i18nSrc.match(/\/\/ ----- Táctica avanzada, pizarra y tiradores -----([\s\S]*?)\n    "Informe del rival":/);
if (!sec) throw new Error('no se encuentra el bloque i18n de táctica');
const KEY_ROWS = [...sec[1].matchAll(/^    "((?:[^"\\]|\\.)*)": \[/gm)].map((m) => JSON.parse('"' + m[1] + '"'));
if (KEY_ROWS.length < 70) throw new Error('inventario táctico sospechosamente corto: ' + KEY_ROWS.length);
const sec2 = i18nSrc.match(/\/\/ ----- Pizarra y simulador 2D de jugada -----([\s\S]*?)\n  \};/);
if (!sec2) throw new Error('no se encuentra el bloque i18n de la pizarra 2D');
const KEY_ROWS2 = [...sec2[1].matchAll(/^    "((?:[^"\\]|\\.)*)": \[/gm)].map((m) => JSON.parse('"' + m[1] + '"'));
if (KEY_ROWS2.length < 15) throw new Error('inventario de pizarra 2D sospechosamente corto: ' + KEY_ROWS2.length);
const ALL_KEYS = KEY_ROWS.concat(KEY_ROWS2);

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

async function abrirTacticas() {
  await cerrarTodo();
  for (let intento = 0; intento < 3; intento++) {
    await page.locator('.row[data-open="tacticas"]:visible').first().click({ timeout: 8000 });
    await page.waitForFunction(() => {
      const sc = document.querySelector('#screen');
      return sc && !sc.hidden && !!sc.querySelector('.tac-shell');
    }, { timeout: 6000 }).catch(() => {});
    if (await page.locator('#screen .tac-shell').count()) return;
    await page.waitForTimeout(500);
  }
  throw new Error('no se pudo abrir Tácticas');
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
console.log('claves del bloque táctico:', KEY_ROWS.length, '+ bloque pizarra 2D:', KEY_ROWS2.length);
const direct = await page.evaluate(({ keys }) => {
  const salida = {};
  for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
    PCF.i18n.setLang(lang);
    PCF.i18n.missing.clear();
    for (const k of keys) PCF.i18n.t(k);
    salida[lang] = [...PCF.i18n.missing];
  }
  PCF.i18n.setLang('es');
  const visibleEs = PCF.i18n.t('Defensa::fase');
  PCF.i18n.setLang('it');
  salida.contexto = {
    visibleEs,
    faseIt: PCF.i18n.t('Defensa::fase'),
    posicionIt: PCF.i18n.t('Defensa'),
    filtrado: PCF.i18n.t('Defensa::fase').includes('::'),
  };
  PCF.i18n.setLang('es');
  PCF.i18n.missing.clear();
  return salida;
}, { keys: ALL_KEYS });
for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
  console.log(`  ${lang}: sin traducción=${direct[lang].length}`);
  check(direct[lang].length === 0, `${lang}: claves tácticas sin traducir: ${direct[lang].slice(0, 3).join(' | ')}`);
}
check(direct.contexto.visibleEs === 'Defensa', `el sufijo de contexto se muestra en español: ${direct.contexto.visibleEs}`);
check(direct.contexto.faseIt === 'Difesa' && direct.contexto.posicionIt === 'Difensore',
  `homónimo Defensa mal resuelto: fase=${direct.contexto.faseIt}, posición=${direct.contexto.posicionIt}`);
check(!direct.contexto.filtrado, 'el sufijo ::fase se filtró al texto traducido');

/* 2) Recorrido visual real en los tres idiomas de control de la familia. */
const EXPECT = {
  it: {
    tiradores: 'Tiratori', elegir: 'Scegli tiratori', penaltis: 'Rigori', avanzadas: 'Avanzate',
    general: 'Ampiezza', ataque: 'Attacco', defensa: 'Difesa', ball: 'Orientamento al pallone',
    position: 'Copertura per ruolo', simulation: 'Simulazione azione', reset: 'Ripristina tattica avanzata',
    mover: 'Muovi', faseCon: 'Con palla', badgePizarra: 'Lavagna: con palla', simular: "Simula l'azione", marcar: 'Marcatura'
  },
  fr: {
    tiradores: 'Tireurs', elegir: 'Choisir les tireurs', penaltis: 'Penalties', avanzadas: 'Avancées',
    general: 'Largeur', ataque: 'Attaque', defensa: 'Défense', ball: 'Orientation ballon',
    position: 'Marquage par poste', simulation: "Simulation d'action", reset: 'Réinitialiser les tactiques avancées',
    mover: 'Déplacer', faseCon: 'Avec ballon', badgePizarra: 'Tableau : avec ballon', simular: "Simuler l'action", marcar: 'Marquage'
  },
  de: {
    tiradores: 'Schützen', elegir: 'Schützen wählen', penaltis: 'Elfmeter', avanzadas: 'Erweitert',
    general: 'Breite', ataque: 'Angriff', defensa: 'Abwehr', ball: 'Ballorientierung',
    position: 'Positionsorientierung', simulation: 'Spielzugsimulation', reset: 'Erweiterte Taktik zurücksetzen',
    mover: 'Bewegen', faseCon: 'Mit Ball', badgePizarra: 'Tafel: mit Ball', simular: 'Aktion simulieren', marcar: 'Deckung'
  }
};

const visibleIncludes = (txt, needle) => txt.toLowerCase().includes(needle.toLowerCase());

for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} ===`);
  const exp = EXPECT[lang];
  await page.evaluate((l) => { PCF.i18n.setLang(l); PCF.i18n.missing.clear(); }, lang);
  await abrirTacticas();

  /* Pizarra base: se fuerza un refresco tras limpiar missing. */
  await clearMissing();
  await page.locator('[data-action="tac-mode"][data-arg="pizarra"]').first().click();
  await page.waitForTimeout(650);
  let miss = missSinWhite(await missingNow());
  let txt = await textoPantalla();
  let ox = await medirX();
  console.log(`  pizarra: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/pizarra: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.tiradores), `${lang}/pizarra: no se ve «${exp.tiradores}»`);
  check(!/\{[a-z]+\}/.test(txt), `${lang}/pizarra: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/pizarra: rebosado lateral de ${ox}px`);

  /* Tiradores: tabla, lista y cinco tipos de lanzamiento. */
  await clearMissing();
  await page.locator('#screen [data-open="tiradores"]').first().click();
  await page.waitForTimeout(750);
  miss = missSinWhite(await missingNow());
  txt = await textoPantalla();
  ox = await medirX();
  console.log(`  tiradores: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/tiradores: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(visibleIncludes(txt, exp.elegir), `${lang}/tiradores: no se ve «${exp.elegir}»`);
  check(visibleIncludes(txt, exp.penaltis), `${lang}/tiradores: no se ve «${exp.penaltis}»`);
  check(!/\{[a-z]+\}/.test(txt), `${lang}/tiradores: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/tiradores: rebosado lateral de ${ox}px`);
  if (lang === 'de') await page.screenshot({ path: `${outDir}/i18n-tiradores-de.png` });

  /* Volver a la pizarra y entrar en avanzadas. */
  await page.locator('#screen [data-open="tacticas"]').first().click();
  await page.waitForTimeout(650);
  await page.locator('[data-action="tac-mode"][data-arg="avanzadas"]').first().click();
  await page.waitForTimeout(650);

  const tabs = ['general', 'attack', 'defense', 'ball', 'position', 'simulation'];
  const positivo = {
    general: exp.general,
    attack: exp.ataque,
    defense: exp.defensa,
    ball: exp.ball,
    position: exp.position,
    simulation: exp.simulation,
  };
  const textos = {};
  for (const tab of tabs) {
    await clearMissing();
    await page.locator(`[data-action="adv-tab"][data-arg="${tab}"]`).first().click();
    await page.waitForTimeout(650);
    miss = missSinWhite(await missingNow());
    txt = await textoPantalla();
    textos[tab] = txt;
    ox = await medirX();
    console.log(`  avanzadas/${tab}: fallback=${miss.length} overflowX=${ox}`);
    check(miss.length === 0, `${lang}/avanzadas/${tab}: fallback español: ${miss.slice(0, 4).join(' | ')}`);
    check(visibleIncludes(txt, positivo[tab]), `${lang}/avanzadas/${tab}: no se ve «${positivo[tab]}»`);
    check(visibleIncludes(txt, exp.avanzadas), `${lang}/avanzadas/${tab}: no se ve la solapa «${exp.avanzadas}»`);
    check(!/\{[a-z]+\}/.test(txt), `${lang}/avanzadas/${tab}: huecos sin rellenar visibles`);
    check(ox <= 0, `${lang}/avanzadas/${tab}: rebosado lateral de ${ox}px`);
  }
  check(visibleIncludes(textos.simulation, exp.reset), `${lang}/simulacion: no se ve «${exp.reset}»`);
  /* Positivos de la pizarra 2D interactiva en su render de modo edición:
     herramienta, fase con balón, insignia de pizarra y botón de simular —
     todo visible en el propio canvas de la pestaña sin entrar a simular. */
  check(visibleIncludes(textos.simulation, exp.mover), `${lang}/simulacion: no se ve la herramienta «${exp.mover}»`);
  check(visibleIncludes(textos.simulation, exp.marcar), `${lang}/simulacion: no se ve la herramienta «${exp.marcar}»`);
  check(visibleIncludes(textos.simulation, exp.faseCon), `${lang}/simulacion: no se ve la fase «${exp.faseCon}»`);
  check(visibleIncludes(textos.simulation, exp.badgePizarra), `${lang}/simulacion: no se ve la insignia «${exp.badgePizarra}»`);
  check(visibleIncludes(textos.simulation, exp.simular), `${lang}/simulacion: no se ve el botón «${exp.simular}»`);
  /* Control semántico del homónimo: la posición larga de plantilla sigue
     siendo de jugador mientras la fase avanzada usa su propia acepción. */
  const hom = await page.evaluate(() => ({ fase: PCF.i18n.t('Defensa::fase'), pos: PCF.i18n.t('Defensa') }));
  check(hom.fase !== hom.pos, `${lang}: Defensa fase y posición siguen fusionadas (${hom.fase})`);
  await page.screenshot({ path: `${outDir}/i18n-tactica-${lang}.png` });
  await cerrarTodo();
}

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n táctico verificado en pantalla (it/fr/de) y en inventario (7 idiomas)' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
