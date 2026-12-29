/* Tour de capturas: arranca La Liga 2000/01 (Real Madrid) y fotografía
   cada pantalla del manager + la Base de datos, para el dossier
   pcf7-idea de Downloads.

   Uso: node tools/visual/tour-pantallas.mjs [url] [outDir] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(p => existsSync(p));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const OUT = process.argv[3] || 'C:/Users/jquin/Downloads/pcf7-idea/capturas';
await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', e => errors.push(`PAGEERROR: ${e.message}`));

const shot = async name => {
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log('  →', name);
};
/* Navega como el usuario: click sobre el primer [data-open] visible,
   con reserva al primero del DOM (los del escritorio quedan ocultos
   tras la capa de pantalla pero el click programático llega igual). */
const nav = n => page.evaluate(x => {
  const els = [...document.querySelectorAll('[data-open]')].filter(e => e.dataset.open === x);
  const b = els.find(e => e.offsetParent) || els[0];
  if (b) b.click();
  return !!b;
}, n);
const blurAll = () => page.evaluate(() => {
  try { document.activeElement && document.activeElement.blur(); } catch (e) {}
});
/* Cierra lo que haya abierto: capa appcf, modal, pantalla — en ese orden,
   con la espera que pide el cierre diferido por transición. */
const closeAll = async () => {
  for (let i = 0; i < 4; i++) {
    await blurAll();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(350);
    const st = await page.evaluate(() => ({
      m: !document.getElementById('modal').hidden,
      s: !document.getElementById('screen').hidden
        || document.getElementById('stage').classList.contains('has-screen'),
    }));
    if (!st.m && !st.s) break;
  }
  await page.waitForSelector('#stage:not(.has-screen)', { timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(250);
};

/* eval dentro del shadow de tacpro (misma fachada que audita-asesor) */
const tacEval = (fn, arg) => page.evaluate(
  ({ src, arg }) => {
    const host = globalThis.document.querySelector('[data-tacpro]');
    const document = host && host.contentDocument;
    const run = eval('(' + src + ')');
    return run(arg);
  }, { src: typeof fn === 'string' ? fn : fn.toString(), arg });

/* ============ arranque: La Liga 2000/01, Real Madrid ============ */
console.log('arrancando partida…');
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(700);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(700);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const yp = page.locator('[data-ts="ypanel"]').first();
if (await yp.count()) await yp.click();
await page.locator('[data-ts="year:2000/2001"]').first().click();
await page.waitForTimeout(400);
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('[data-ts="club:Q8857"]').first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(6500);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await shot('01-escritorio');

/* ============ pantallas propias ============ */
for (const [key, name] of [
  ['clasificacion', '02-clasificacion'],
  ['resultados', '03-resultados'],
  ['empleados', '04-empleados'],
]) {
  await nav(key); await page.waitForTimeout(900); await shot(name); await closeAll();
}

/* empleados: ficha individual y bolsa de empleo */
await nav('empleados'); await page.waitForTimeout(900);
await page.locator('.empg-btn[data-open="empleado"]').first().click();
await page.waitForTimeout(700); await shot('05-empleados-ficha');
await page.locator('.empcard__tab[data-arg="arboles"]').first().click().catch(() => {});
await page.waitForTimeout(500); await shot('06-empleados-arbol');
await blurAll(); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
/* la bolsa se abre desde el hueco VACANTE de la rejilla (.empcard__hire);
   si el fixture cubre todos los puestos se entra por la ficha del empleado
   («Comparar con el mercado» abre la misma mesa de contratación) */
await nav('empleados'); await page.waitForTimeout(900);
let hireBtn = page.locator('.empcard__hire[data-open="contratar"]').first();
if (!(await hireBtn.count())) {
  await page.locator('.empg-btn--ficha[data-open="empleado"]').first().click();
  await page.waitForTimeout(700);
  hireBtn = page.locator('[data-open="contratar"]:visible').first();
}
await hireBtn.click();
await page.waitForTimeout(700); await shot('07-empleados-bolsa');
await closeAll();

/* tácticas (pizarra) + asesor + entrenamiento de demarcaciones */
await nav('tacticas'); await page.waitForTimeout(1400);
await page.waitForFunction(() => {
  const host = document.querySelector('#scr-body [data-tacpro]');
  return !!(host && host.contentDocument && host.contentDocument.querySelector('.tac-v2'));
}, null, { timeout: 15000 }).catch(() => {});
await shot('08-tacticas-pizarra');
const hasAsst = await tacEval(() => {
  const c = document.querySelector('#assistant-card');
  if (!c) return false; c.hidden = false; c.click(); return true;
});
if (hasAsst) {
  await page.waitForTimeout(900); await shot('09-tacticas-segundo-entrenador');
  await tacEval(() => {
    const b = document.querySelector('[data-close="modal-analyst"]');
    if (b) b.click();
  });
  await page.waitForTimeout(500);
}
const hasTrain = await tacEval(() => {
  const b = document.querySelector('#btn-position-training');
  if (!b) return false; b.click(); return true;
});
if (hasTrain) {
  await page.waitForTimeout(900); await shot('10-tacticas-entrenamiento-demarcaciones');
  await tacEval(() => {
    const m = document.querySelector('#modal-training');
    const b = m && m.querySelector('.modal-close,[data-close="modal-training"]');
    if (b) b.click(); else if (m) m.classList.remove('open');
  });
  await page.waitForTimeout(500);
}
await closeAll();

/* familia alineación (vive en shadow): la barra de pestañas solo existe
   con la pantalla abierta — se recorre entera sin cerrar y se cierra al
   final */
await nav('alineacion'); await page.waitForTimeout(1400); await shot('11-alineacion');
for (const [key, name] of [
  ['dorsales', '12-dorsales'],
  ['tiradores', '13-tiradores'],
  ['entrenamiento', '14-entrenamiento'],
  ['lesionados', '15-lesionados'],
  ['seguros', '16-seguros'],
  ['estadisticas', '17-estadisticas'],
  ['calificacion', '18-calificacion'],
]) {
  await nav(key); await page.waitForTimeout(1100); await shot(name);
}
await closeAll();

/* ============ modales del manager ============ */
for (const [key, name] of [
  ['plantilla', '19-plantilla'],
  ['calendario', '21-calendario'],
  ['noticias', '22-noticias'],
  ['fichar', '23-mercado'],
  ['estadio', '24-estadio'],
  ['caja', '25-caja'],
  ['rival', '26-rival'],
  ['decisiones', '27-decisiones'],
  ['opciones', '28-opciones'],
]) {
  await nav(key); await page.waitForTimeout(900); await shot(name); await closeAll();
}

/* plantilla → filial + ficha de jugador */
await nav('plantilla'); await page.waitForTimeout(900);
await page.locator('[data-open="filial"]:visible').first().click().catch(() => {});
await page.waitForTimeout(800); await shot('20-filial');
await blurAll(); await page.keyboard.press('Escape'); await page.waitForTimeout(600);
await nav('plantilla'); await page.waitForTimeout(900);
const fichaBtn = page.locator('#scr-body [data-open="ficha"], #scr-body .tbl tbody tr').first();
if (await fichaBtn.count()) {
  await fichaBtn.click(); await page.waitForTimeout(800); await shot('29-ficha-jugador');
}
await closeAll();

/* previa del partido + resultado rápido + moviola */
await nav('partido'); await page.waitForTimeout(900); await shot('30-previa-partido');
const quick = page.locator('[data-action="quick"]').first();
if (await quick.count()) {
  await quick.click();
  await page.waitForSelector('.report,[data-action="close"]', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(800); await shot('31-informe-partido');
  const mov = page.locator('[data-open="moviola"]').first();
  if (await mov.count()) {
    await mov.click(); await page.waitForTimeout(700); await shot('32-moviola');
    await blurAll(); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  }
  await page.locator('[data-action="close"]').first().click().catch(() => {});
}
await closeAll();

/* copa/competiciones */
const cup = page.locator('[data-open="competicion"]').first();
if (await cup.count()) {
  await cup.click(); await page.waitForTimeout(900); await shot('33-competicion'); await closeAll();
}

/* ============ base de datos ============ */
console.log('base de datos…');
/* click programático: la rejilla .ts-country tapa el panel de temporada
   y el hit-test de Playwright nunca llega */
const dbClick = sel => page.evaluate(s => {
  const b = document.querySelector('#dbscreen ' + s);
  if (b) { b.click(); return true; } return false;
}, sel);
await page.evaluate(() => PCF.database.show());
await page.waitForSelector('#dbscreen:not([hidden]) .ts-club', { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1200);
await shot('40-db-mapa-clubes');
/* panel de temporadas: evidencia del rango integrado */
await dbClick('[data-db="ypanel"]');
await page.waitForSelector('#dbscreen .db-ypanel', { timeout: 5000 });
await page.waitForTimeout(400); await shot('41-db-selector-temporada');
/* salto a la primera temporada disponible (década de la primera) */
const firstSeason = await page.evaluate(() => (PCF.world.seasons() || [])[0]);
if (firstSeason) {
  const decade = firstSeason.slice(0, 3) + '0';
  if (await dbClick(`[data-db="ydecade:${decade}"]`)) await page.waitForTimeout(400);
  if (await dbClick(`[data-db="yjump:${firstSeason}"]`)) {
    await page.waitForFunction(y => {
      const b = document.querySelector('#dbscreen .db-season__label b');
      return b && b.textContent.trim() === y;
    }, firstSeason, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(1200);
  }
  await shot('42-db-temporada-primera');
}
/* ficha de club (Real Madrid por nombre), plantilla, palmarés, jugador */
await page.evaluate(() => {
  const b = [...document.querySelectorAll('#dbscreen .ts-club')]
    .find(x => /Real Madrid/i.test(x.textContent));
  if (b) b.click();
});
await page.waitForTimeout(1500); await shot('43-db-ficha-club');
await dbClick('[data-db="squad"]');
await page.waitForTimeout(1200); await shot('44-db-plantilla-club');
if (await dbClick('.db-pl')) {
  await page.waitForTimeout(1200); await shot('45-db-ficha-jugador');
  await dbClick('[data-db="back"]');
  await page.waitForTimeout(800);
}
await dbClick('[data-db="honours"]');
await page.waitForTimeout(1600); await shot('46-db-sala-trofeos');
await dbClick('[data-db="back"]');
await page.waitForTimeout(600);
await page.evaluate(() => PCF.database.hide());
await page.waitForTimeout(800);

await browser.close();
console.log(errors.length ? `ERRORES: ${errors.join(' | ')}` : 'TOUR OK — sin errores de página');
