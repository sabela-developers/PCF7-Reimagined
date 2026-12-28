/* Verificación end-to-end del i18n de la FAMILIA de plantilla:
   arranque Real Madrid 2000/01, 4 jornadas por el camino real para
   poblar estadísticas/calificación, siembra controlada de lesiones y
   pólizas (patrón de smoke-lesionados) para que lesionados/seguros
   pinten todos sus estados, y luego por idioma (it/fr/de):
   - delta de PCF.i18n.missing por pantalla: las claves que caen al
     fallback español al renderizar; deben ser cero (salvo símbolos
     sin lengua, lista blanca documentada).
   - comprobación positiva de que las traducciones se ven de verdad
     (pestañas, placa, pie TOTAL EQUIPO).
   - sin huecos sin rellenar ({p}/{n}) en el texto visible.
   - invariante scroll único medido en el idioma (el alemán estira:
     riesgo real de esta tanda).
   - resolución directa de las noticias de prensa/sanción/alta.
   Uso: node tools/visual/smoke-i18n-familia.mjs [url] */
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

/* Símbolos sin lengua: no son deuda, se representan igual en todos los
   idiomas y por eso no tienen entrada en T (decisión documentada allí). */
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

/* poblar por el camino real: 4 jornadas (las copas no hace falta) */
await page.evaluate(() => {
  const L = PCF.league;
  let iter = 0;
  while (L.state.results.length < 4 && iter < 60 && !L.over) {
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); iter++;
  }
});

/* siembra controlada de estados visibles (patrón smoke-lesionados):
   dos lesiones tipadas distintas, un asegurado sano, el lesionado grave
   asegurado y una sanción, para que las tablas pinten todas sus celdas. */
await page.evaluate(() => {
  const s = PCF.league.state;
  const sanos = s.squad.filter((p) => !p.injured && p.pos !== 'POR');
  const [p1, p2, p3, p4] = sanos;
  p1.injured = 5; p1.injury = { type: 'menisco', total: 5 };
  p2.injured = 8; p2.injury = { type: 'ligamentos', total: 8 };
  s.insurance[p1.id] = true;   // lesionado asegurado: la aseguradora paga
  s.insurance[p3.id] = true;   // sano asegurado: celda de cancelación
  p4.suspended = 1;            // chip de sanción
});

const PANTALLAS = ['alineacion', 'entrenamiento', 'lesionados', 'seguros', 'estadisticas', 'calificacion'];

async function abrir(screen) {
  /* Navegación verificada por estado (la animación de cierre retrasa
     sc.hidden y un clic a ciegas puede caer en el vacío: la fila del
     escritorio existe pero la pantalla nunca abrió — carrera observada).
     1) Escape hasta que ni modal ni pantalla queden abiertas.
     2) clic solo en elementos :visible (hay varios data-open repetidos:
        la pestaña de una pantalla oculta precede a veces en el DOM).
     3) tras cada clic se espera la señal definitiva de la pantalla
        destino (pestaña activa = disabled); si no llega, un reintento. */
  for (let i = 0; i < 4; i++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      const md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
  await page.waitForFunction(() => {
    const sc = document.querySelector('#screen');
    return !sc || sc.hidden;
  }, { timeout: 8000 });

  const pantallaAbierta = (s) => page.evaluate((nm) => {
    const sc = document.querySelector('#screen');
    if (!sc || sc.hidden) return false;
    const tab = sc.querySelector(`[data-open="${nm}"]`);
    return !!tab && tab.disabled;
  }, s);

  const diag = () => page.evaluate(() => {
    const sc = document.querySelector('#screen');
    const md = document.querySelector('#modal');
    return {
      screenHidden: sc ? sc.hidden : null,
      screenTxt: sc && !sc.hidden ? sc.innerText.slice(0, 80) : '',
      modalHidden: md ? md.hidden : null,
      modalTxt: md && !md.hidden ? md.innerText.slice(0, 120) : '',
      filas: [...document.querySelectorAll('[data-open="alineacion"]')].map((el) => {
        const r = el.getBoundingClientRect();
        return `${el.className}|${Math.round(r.width)}x${Math.round(r.height)}|inScreen=${!!el.closest('#screen')}`;
      }),
    };
  });
  for (let intento = 0; intento < 3; intento++) {
    if (!(await pantallaAbierta('alineacion'))) {
      try {
        await page.locator('[data-open="alineacion"]:visible').first().click({ timeout: 8000 });
      } catch (e) {
        console.log('  DIAG fila alineacion:', JSON.stringify(await diag()));
        throw e;
      }
      await page.waitForFunction(() => {
        const sc = document.querySelector('#screen');
        return sc && !sc.hidden;
      }, { timeout: 6000 }).catch(() => {});
      await page.waitForTimeout(600);
    }
    if (screen === 'alineacion') {
      if (await pantallaAbierta('alineacion')) return;
    } else {
      if (await pantallaAbierta(screen)) return;
      const tab = page.locator(`#screen [data-open="${screen}"]:visible`).first();
      if (await tab.count()) {
        await tab.click().catch(() => {});
        await page.waitForTimeout(700);
        if (await pantallaAbierta(screen)) return;
      }
      /* si la familia no llegó a abrirse, el bucle reintenta desde la fila */
    }
  }
  throw new Error(`no se pudo abrir la pantalla ${screen}`);
}

const medir = () => page.evaluate(() => {
  const sb = document.querySelector('.scr__body');
  const r = { pantalla: sb ? sb.scrollHeight - sb.clientHeight : -999 };
  for (const sel of ['.ali__side', '.ent__side', '.les__side', '.est__side', '.seg__side']) {
    const el = document.querySelector(sel);
    if (el) r.lateral = el.scrollHeight - el.clientHeight;
  }
  return r;
});

const EXPECT = {
  it: { tabs: ['Allenamento', 'Infortunati', 'Assicurazioni', 'Statistiche', 'Pagelle'], pie: 'TOTALE SQUADRA', parte: 'Ultimo resoconto', honest: 'Come vota la stampa' },
  fr: { tabs: ['Entraînement', 'Blessés', 'Assurances', 'Statistiques', 'Notes'], pie: 'TOTAL ÉQUIPE', parte: 'Dernier compte rendu', honest: 'Comment note la presse' },
  de: { tabs: ['Training', 'Verletzte', 'Versicherung', 'Statistiken', 'Noten'], pie: 'TEAM GESAMT', parte: 'Letzter Bericht', honest: 'Wie die Presse benotet' }
};

const NEWS_KEYS = [
  '{p} recibe el alta médica y vuelve a estar disponible.',
  'La prensa señala a {p}: un {n} que escuece en el vestuario.',
  '{p} acapara los elogios de la prensa: le cae un {n} en las notas del partido.',
  '{p} cumple su partido de sanción y vuelve a estar disponible.',
  '{p} da un paso adelante: el trabajo específico de los entrenamientos empieza a notarse en su nivel.'
];

for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} ===`);
  await page.evaluate((l) => { PCF.i18n.setLang(l); PCF.i18n.missing.clear(); }, lang);
  /* calentar: cerrar pantalla y dejar que el escritorio repinte todo lo
     ajeno a la familia; los deltas por pantalla quedan limpios. */
  await abrir('alineacion');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);

  const textoVisible = {};
  for (const pant of PANTALLAS) {
    const antes = await page.evaluate(() => [...PCF.i18n.missing]);
    await abrir(pant);
    const despues = await page.evaluate(() => [...PCF.i18n.missing]);
    const delta = despues.filter((k) => !antes.includes(k) && !WHITELIST.has(k));
    check(delta.length === 0, `${lang}/${pant}: caen al fallback español ${delta.length} claves: ${delta.slice(0, 4).map((k) => JSON.stringify(k.slice(0, 50))).join(' ')}`);
    if (delta.length) console.log(`  fallback ${pant}:`, delta.slice(0, 6));
    const m = await medir();
    console.log(`  ${pant}: fallback=${delta.length} scrollPantalla=${m.pantalla} scrollLateral=${m.lateral ?? '-'}`);
    check(m.pantalla <= 0, `${lang}/${pant}: la pantalla scrollea como página (${m.pantalla}px)`);
    if (m.lateral != null) check(m.lateral <= 0, `${lang}/${pant}: el lateral rebose ${m.lateral}px (scroll único roto)`);
    /* el contenido de la familia aliPro vive en un iframe: innerText del
       shell no lo atraviesa, se suma el documento interior (F-27a) */
    textoVisible[pant] = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      let out = sc ? sc.innerText : '';
      const host = sc && sc.querySelector('[data-alipro]');
      const inner = host && (host.shadowRoot || host.contentDocument);
      if (inner) out += '\n' + (inner.textContent || '');
      return out;
    });
  }

  /* comprobación positiva: las traducciones se ven de verdad */
  const exp = EXPECT[lang];
  const todoTexto = Object.values(textoVisible).join('\n');
  /* las pestañas de la familia y el pie llevan text-transform: uppercase en
     el lenguaje de cabeceras del escritorio (1d7a381) e innerText devuelve
     el texto ya transformado: comparar insensible a caso, igual que los h3 */
  const todoLow = todoTexto.toLowerCase();
  for (const tab of exp.tabs) check(todoLow.includes(tab.toLowerCase()), `${lang}: no se ve la pestaña traducida «${tab}» en ninguna pantalla`);
  check(todoLow.includes(exp.pie.toLowerCase()), `${lang}: no se ve el pie «${exp.pie}» traducido`);
  /* los h3 de parte/honestidad llevan text-transform: uppercase en CSS y
     innerText devuelve el texto ya transformado: comparar insensible a caso */
  const calLow = textoVisible.calificacion.toLowerCase();
  check(calLow.includes(exp.parte.toLowerCase()), `${lang}/calificacion: no se ve «${exp.parte}»`);
  check(calLow.includes(exp.honest.toLowerCase()), `${lang}/calificacion: no se ve la honestidad «${exp.honest}»`);
  /* lesionados: comprobación POSITIVA — el nombre del tipo de lesión
     resuelto por t() en este idioma aparece en la tabla (la vía negativa
     de buscar «menisco» era falso positivo: en italiano se dice igual) */
  const tipoMenisco = await page.evaluate(() => PCF.i18n.t('Lesión de menisco'));
  check(tipoMenisco !== 'Lesión de menisco' && textoVisible.lesionados.toLowerCase().includes(tipoMenisco.toLowerCase()),
    `${lang}/lesionados: no se ve el tipo de lesión traducido «${tipoMenisco}»`);

  /* huecos sin rellenar en lo visible */
  for (const pant of PANTALLAS) {
    const huecos = textoVisible[pant].match(/\{[a-z]+\}/g);
    check(!huecos, `${lang}/${pant}: huecos sin rellenar visibles: ${(huecos || []).join(',')}`);
  }

  /* resolución directa de las noticias de la familia en este idioma */
  const newsOut = await page.evaluate((keys) => keys.map((k) => ({ k, out: PCF.i18n.t(k, { p: 'Xavi', n: 9 }) })), NEWS_KEYS);
  for (const { k, out } of newsOut) {
    check(out !== k, `${lang}: la noticia cae al fallback: ${JSON.stringify(k.slice(0, 44))}`);
    check(out.includes('Xavi'), `${lang}: la noticia no rellena {p}: ${JSON.stringify(out.slice(0, 60))}`);
    if (k.includes('{n}')) check(out.includes('9'), `${lang}: la noticia no rellena {n}: ${JSON.stringify(out.slice(0, 60))}`);
  }
  await page.screenshot({ path: `${outDir}/i18n-calificacion-${lang}.png` });
}

/* el diario con las noticias visibles en italiano */
await page.evaluate(() => { PCF.i18n.setLang('it'); PCF.i18n.missing.clear(); });
await abrir('alineacion');
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
const antesD = await page.evaluate(() => [...PCF.i18n.missing]);
const btnDiario = page.locator('[data-open="noticias"]:visible').first();
if (await btnDiario.count()) {
  await btnDiario.click();
  await page.waitForTimeout(1000);
  const dd = (await page.evaluate(() => [...PCF.i18n.missing])).filter((k) => !antesD.includes(k) && !WHITELIST.has(k));
  console.log(`\ndiario: fallback=${dd.length}`, dd.slice(0, 5));
  /* el diario mezcla líneas ajenas a la familia (crónicas, fichajes): aquí
     solo se reporta, no se exige cero — la deuda de esas líneas no es de
     esta tanda. Lo que sí se exige es que no haya noticias de la familia. */
  const fam = dd.filter((k) => NEWS_KEYS.some((nk) => k === nk) || /Prensa|Enfermería/.test(k));
  check(fam.length === 0, `diario: noticias de la familia sin traducir: ${fam.join(' | ')}`);
  await page.screenshot({ path: `${outDir}/i18n-diario-it.png` });
} else {
  console.log('\nno se encontró el botón del diario');
  fails.push('no existe el botón del diario');
}

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n de la familia verificado en it/fr/de' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
