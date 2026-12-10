/* Verificación end-to-end del PALMARÉS DE JUGADOR por membresía en
   plantillas campeonas (spec perfiles, tanda 2026-12-10 — pieza palmarés).
   Flujo: launcher → Base de datos → 2000/2001 → Real Madrid → Plantilla →
   ficha de Raúl, pestaña Palmarés. Comprueba:
   · auditoría en vivo: el slot de la temporada trae pal en la DB alimentada
   · Raúl: exactamente sus 4 títulos reales — Champions 1997/98 y 1999/00
     (pintadas «Liga de Campeones» por nombreComp/compT) y ligas 1994/95 y
     1996/97 — reciente primero, club aliaseado (Real Madridejos, nunca el
     nombre real), sin spoilers ni huecos de plantilla
   · Figo: las ligas del Barsalona 1997/98 y 1998/99 cuentan (estaba en la
     plantilla culé) y la Champions 1999/00 del Madrid NO — el anti-
     anacronismo de la membresía; nunca «Real Madrid» crudo en su tabla
   · caso honesto vacío: un canterano sin títulos muestra el empty, no
     invención
   · año natural: en la auditoría, la fila del Brasileirao de Djalminha
     lleva la marca cal (=1) para pintar '1992' en vez de '1992/93'
   · cambio de idioma en caliente (es → de): «Champions League» en alemán
   Capturas en artifacts/visual/palmares-*.png */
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
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);

await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);

console.log('=== PALMARÉS DE JUGADOR · BASE DE DATOS 2000/01 ===');

// Navegar hasta la temporada 2000/2001 con las flechas de la barra
const seasonLabel = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
let season = await seasonLabel();
console.log('temporada inicial de la DB:', season);
let guard = 60;
while (season !== '2000/2001' && guard-- > 0) {
  await page.locator('[data-db="yprev"]').first().click();
  await page.waitForTimeout(150);
  season = await seasonLabel();
}
if (season !== '2000/2001') errors.push('no se pudo navegar a 2000/2001 (actual: ' + season + ')');
await page.waitForTimeout(3500); // el pack se carga perezoso al llegar

// ---- auditoría en vivo: el palmarés llegó a la DB alimentada ----
const audit = await page.evaluate(() => {
  const db = PCF.world.db();
  const out = { players: 0, conPal: 0, raul: null, djal: null, qids: {} };
  for (const [pid, pl] of Object.entries(db.players || {})) {
    const slot = (pl.seasons && pl.seasons['2000/2001']) || {};
    if (!slot.club) continue;
    out.players++;
    if (slot.pal && Array.isArray(slot.pal.t) && slot.pal.t.length) out.conPal++;
    if (pid === 'Q11576') out.raul = { rows: slot.pal ? slot.pal.t.length : 0 };
    if ((pl.name || '').includes('Djalminha')) {
      const t = (slot.pal && slot.pal.t) || [];
      out.qids.djalminha = pid;
      out.djal = { braSa: t.find((r) => r[1] === 'BRA-SA') || null, rows: t.length };
    }
    if ((pl.name || '').includes('Pavón')) out.qids.pavon = pid;
  }
  return out;
});
console.log(`-- auditoría: ${audit.players} jugadores en 2000/2001 — ${audit.conPal} con palmarés real`);
console.log('   qids vivos:', JSON.stringify(audit.qids));
if (!audit.players) errors.push('la DB no tiene jugadores en 2000/2001: el pack no se alimentó');
if (audit.conPal / Math.max(1, audit.players) < 0.3) errors.push('cobertura de palmarés baja en vivo: ' + audit.conPal + '/' + audit.players);
if (!audit.raul || audit.raul.rows !== 4) errors.push('Raúl no trae sus 4 títulos en el slot 2000/2001: ' + JSON.stringify(audit.raul));
// año natural: la marca cal del Brasileirao viaja en la fila (5º elemento)
if (!audit.djal || !audit.djal.braSa) errors.push('Djalminha no trae el Brasileirao en su palmarés (qid vivo: ' + (audit.qids.djalminha || '?') + ')');
else if (!audit.djal.braSa[4]) errors.push('el Brasileirao de Djalminha no lleva la marca de año natural: ' + JSON.stringify(audit.djal.braSa));

// ---- Real Madrid → Plantilla → ficha de Raúl → pestaña Palmarés ----
let clubBtn = page.locator('[data-db="club:Q8682"]').first();
if (!(await clubBtn.count())) errors.push('no aparece el Real Madrid (Q8682) en la lista de clubes');
else {
  await clubBtn.click();
  await page.waitForTimeout(1500);
  await page.locator('[data-db="squad"]').first().click();
  await page.waitForTimeout(1200);
  const plBtn = page.locator('[data-db="player:Q11576"]').first();
  if (!(await plBtn.count())) errors.push('no aparece Raúl (Q11576) en la plantilla del Madrid');
  else {
    await plBtn.click();
    await page.waitForTimeout(1000);
    await page.locator('[data-db="page:palmares"]').first().click();
    await page.waitForTimeout(800);
  }
}
await page.screenshot({ path: `${outDir}/palmares-raul.png` });

const tablaR = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.dbp--page table tbody tr')];
  return rows.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
});
console.log(`\n-- palmarés de Raúl (${tablaR.length} filas) --`);
tablaR.forEach((r) => console.log('  ', r.join(' · ')));
if (tablaR.length !== 4) errors.push('el palmarés de Raúl no tiene exactamente 4 filas: ' + tablaR.length);
else {
  // reciente primero: la última antes de 2000/01 es la Champions 1999/00
  const primera = tablaR[0];
  if (!/1999\/00/.test(primera[0])) errors.push('la primera fila no es la temporada 1999/00: ' + primera[0]);
  if (!/Liga de Campeones/.test(primera[1])) errors.push('la Champions no se flexiona a «Liga de Campeones»: ' + primera[1]);
  if (!/Madridejos/.test(primera[2])) errors.push('el club campeón no está aliaseado: ' + primera[2]);
  // exactitud histórica de las cuatro filas
  const plano = tablaR.map((r) => r.join(' ')).join('\n');
  if (!/1997\/98/.test(plano)) errors.push('falta la Champions 1997/98 en el palmarés de Raúl');
  if (!/1994\/95/.test(plano) || !/1996\/97/.test(plano)) errors.push('faltan las ligas 1994/95 y 1996/97 en el palmarés de Raúl');
  if (!/La Liga/.test(plano)) errors.push('La Liga no aparece como competición en el palmarés');
  // sin spoilers ni huecos de plantilla ni nombres reales
  const yy = tablaR.map((r) => parseInt(r[0], 10)).filter((n) => Number.isFinite(n));
  if (yy.some((y) => y > 1999)) errors.push('SPOILER en palmarés: filas futuras');
  if (/Real Madrid(?!ejos)/.test(plano)) errors.push('el palmarés deja escapar el nombre REAL del club');
  if (/\{[a-z]+\}/.test(plano)) errors.push('el palmarés contiene huecos de plantilla sin rellenar');
}

// ---- Figo: ligas del Barça SÍ, Champions 1999/00 del Madrid NO ----
await page.locator('[data-db="back"]').first().click();
await page.waitForTimeout(700);
const figoBtn = page.locator('[data-db="player:Q483145"]').first();
if (!(await figoBtn.count())) errors.push('no aparece Figo (Q483145) en la plantilla');
else {
  await figoBtn.click();
  await page.waitForTimeout(900);
  await page.locator('[data-db="page:palmares"]').first().click();
  await page.waitForTimeout(800);
  const tabF = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dbp--page table tbody tr')];
    return rows.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
  });
  console.log(`\n-- palmarés de Figo (${tabF.length} filas) --`);
  tabF.forEach((r) => console.log('  ', r.join(' · ')));
  await page.screenshot({ path: `${outDir}/palmares-figo.png` });
  const planoF = tabF.map((r) => r.join(' ')).join('\n');
  if (!/1997\/98/.test(planoF) || !/1998\/99/.test(planoF)) errors.push('las ligas del Barça 1997/98 y 1998/99 no están en el palmarés de Figo');
  if (!/Barsalona/.test(planoF)) errors.push('el Barça no aparece aliaseado en el palmarés de Figo');
  // anti-anacronismo: Figo NO ganó la Champions 1999/00 — fichó en 2000
  const ucl99 = tabF.filter((r) => /1999\/00/.test(r[0]) && /Campeones/.test(r[1]));
  if (ucl99.length) errors.push('ANACRONISMO: Figo lleva la Champions 1999/00 del Madrid: ' + JSON.stringify(ucl99));
  if (/Real Madrid(?!ejos)|Madridejos/.test(planoF)) errors.push('el Madrid no debería aparecer en el palmarés de Figo en 2000/01');
  if (/([^s]|^)Barcelona/.test(planoF)) errors.push('el palmarés de Figo escapa el nombre REAL del Barcelona');
}

// ---- caso honesto vacío: jugador sin títulos previos ----
// Pavón (Q367022): canterano del Madrid sin palmarés previo en 2000/01
await page.locator('[data-db="back"]').first().click();
await page.waitForTimeout(700);
const pavBtn = page.locator('[data-db="player:Q367022"]').first();
if (!(await pavBtn.count())) {
  errors.push('no aparece Pavón (Q367022) en la plantilla del Madrid');
} else {
  await pavBtn.click();
  await page.waitForTimeout(900);
  await page.locator('[data-db="page:palmares"]').first().click();
  await page.waitForTimeout(800);
  const txt = await page.evaluate(() => document.querySelector('.dbp--page')?.textContent || '');
  console.log('\n-- palmarés de Pavón (esperado: vacío honesto) --');
  console.log('  ', txt.trim().slice(0, 90));
  if (!/Sin datos para esta temporada/.test(txt)) errors.push('Pavón debería mostrar el empty honesto de palmarés: ' + txt.slice(0, 80));
  if (/Título de ejemplo/.test(txt)) errors.push('la ficha real de Pavón muestra un título INVENTADO');
}

// ---- cambio de idioma en caliente: la tabla se regenera en alemán ----
// navegación determinista: volver a clubes y re-entrar por la ficha del
// Madrid (el back encadenado es frágil: depende de la vista de partida)
await page.evaluate(() => PCF.i18n.setLang('de'));
await page.waitForTimeout(700);
for (let i = 0; i < 3; i++) {
  const enClubes = await page.locator('[data-db="club:Q8682"]').count();
  if (enClubes) break;
  const back = page.locator('[data-db="back"]').first();
  if (!(await back.count())) break;
  await back.click();
  await page.waitForTimeout(600);
}
if (!(await page.locator('[data-db="club:Q8682"]').count())) errors.push('no se pudo volver a la lista de clubes para el caso alemán');
else {
  await page.locator('[data-db="club:Q8682"]').first().click();
  await page.waitForTimeout(1200);
  await page.locator('[data-db="squad"]').first().click();
  await page.waitForTimeout(1000);
  const raulBtnDe = page.locator('[data-db="player:Q11576"]').first();
  if (!(await raulBtnDe.count())) errors.push('no aparece Raúl en la plantilla (alemán)');
  else {
    await raulBtnDe.click();
    await page.waitForTimeout(900);
    await page.locator('[data-db="page:palmares"]').first().click();
    await page.waitForTimeout(700);
  }
}
const tabDe = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.dbp--page table tbody tr')];
  return rows.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
});
console.log(`\n-- palmarés de Raúl en alemán (${tabDe.length} filas) --`);
tabDe.forEach((r) => console.log('  ', r.join(' · ')));
const planoDe = tabDe.map((r) => r.join(' ')).join('\n');
if (tabDe.length !== 4) errors.push('el palmarés en alemán no tiene las 4 filas');
if (!/Champions League/.test(planoDe)) errors.push('la Champions no se traduce al alemán («Champions League»)');
if (/Liga de Campeones/.test(planoDe)) errors.push('el palmarés en alemán sigue en español');
if (/\{[a-z]+\}/.test(planoDe)) errors.push('el palmarés en alemán contiene huecos sin rellenar');
await page.screenshot({ path: `${outDir}/palmares-raul-de.png` });
await page.evaluate(() => PCF.i18n.setLang('es'));

console.log('\n=== ' + (errors.length ? 'ERRORES' : 'TODO VERDE') + ' ===');
errors.forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
