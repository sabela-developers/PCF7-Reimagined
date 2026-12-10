/* Verificación end-to-end de las INTERNACIONALIDADES reales de jugador
   (spec perfiles, tanda 2026-12-10 — pieza internac). Flujo: launcher →
   Base de datos → 2000/2001 → Real Madrid → Plantilla → ficha, pestaña
   Internac. Comprueba:
   · auditoría en vivo: el slot de la temporada trae nt en la DB alimentada
   · Raúl: exactamente los años 1996-1999 con España (29p/15g reales),
     reciente primero, 'España' y 'España U21' traducidas, sin spoilers
     (nada >= 2000) y el campo Internacional «Internacional absoluto» en
     Datos personales
   · Figo: sin desglose por año en la fuente — la absoluta censurada
     («1991–» con '—' en partidos/goles: ni el fin de etapa ni los 127
     partidos finales se filtran) y las juveniles cerradas con totales
   · caso honesto vacío: jugador sin selección muestra el empty
   · cambio de idioma en caliente (es → de): «Spanien» y «Spanien U21»
   Capturas en artifacts/visual/internac-*.png */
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

console.log('=== INTERNACIONALIDADES · BASE DE DATOS 2000/01 ===');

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

// ---- auditoría en vivo: las internacionalidades llegaron a la DB ----
const audit = await page.evaluate(() => {
  const db = PCF.world.db();
  const out = { players: 0, conNt: 0, raul: null, figo: null, sinNt: null };
  for (const [pid, pl] of Object.entries(db.players || {})) {
    const slot = (pl.seasons && pl.seasons['2000/2001']) || {};
    if (!slot.club) continue;
    out.players++;
    const nt = slot.nt;
    if (nt && ((nt.y && nt.y.length) || (nt.s && nt.s.length))) out.conNt++;
    else if (!out.sinNt) out.sinNt = pid;
    if (pid === 'Q11576') out.raul = { y: nt ? nt.y.length : 0, s: nt ? nt.s.length : 0 };
    if (pid === 'Q483145') out.figo = { y: nt ? nt.y.length : 0, s: nt ? nt.s.length : 0 };
  }
  return out;
});
console.log(`-- auditoría: ${audit.players} jugadores en 2000/2001 — ${audit.conNt} con internacionalidades reales`);
console.log('   Raúl:', JSON.stringify(audit.raul), '· Figo:', JSON.stringify(audit.figo), '· sin nt:', audit.sinNt);
if (!audit.players) errors.push('la DB no tiene jugadores en 2000/2001: el pack no se alimentó');
if (audit.conNt / Math.max(1, audit.players) < 0.4) errors.push('cobertura nt baja en vivo: ' + audit.conNt + '/' + audit.players);
if (!audit.raul || audit.raul.y !== 4) errors.push('Raúl no trae sus 4 años de España en el slot: ' + JSON.stringify(audit.raul));

// ---- Real Madrid → Plantilla → ficha de Raúl ----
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
  }
}
await page.screenshot({ path: `${outDir}/internac-raul-datos.png` });

// ---- campo Internacional en Datos personales: «Internacional absoluto» ----
const datosTxt = await page.evaluate(() => document.querySelector('.dbp--page')?.textContent || '');
if (!/Internacional absoluto/.test(datosTxt)) errors.push('el campo Internacional de Raúl no dice «Internacional absoluto»: ' + datosTxt.slice(0, 160));

// ---- pestaña Internac de Raúl ----
await page.locator('[data-db="page:internac"]').first().click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/internac-raul.png` });

const tablaR = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.dbp--page table tbody tr')];
  return rows.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
});
console.log(`\n-- internacionalidades de Raúl (${tablaR.length} filas) --`);
tablaR.forEach((r) => console.log('  ', r.join(' · ')));
if (!tablaR.length) errors.push('la tabla de internacionalidades de Raúl está vacía');
else {
  const plano = tablaR.map((r) => r.join(' ')).join('\n');
  // exactitud histórica: los cuatro años de España con sus números reales
  if (tablaR[0][0] !== '1999') errors.push('la primera fila no es el año 1999: ' + tablaR[0][0]);
  const fila99 = tablaR.find((r) => r[0] === '1999');
  if (!fila99) errors.push('falta la fila de 1999');
  else {
    if (!/España/.test(fila99[1])) errors.push('la selección de 1999 no es «España»: ' + fila99[1]);
    if (fila99[2] !== '9' || fila99[3] !== '10') errors.push('los números de 1999 no son los reales (9p/10g): ' + fila99.join('/'));
  }
  for (const yy of ['1996', '1997', '1998']) if (!tablaR.some((r) => r[0] === yy)) errors.push('falta la fila del año ' + yy);
  // las juveniles cerradas enseñan sus totales (sub-21 1995–1996: 9p/8g)
  const sub21 = tablaR.find((r) => /U21/.test(r[1]));
  if (!sub21) errors.push('no aparece la etapa sub-21 de Raúl');
  else if (!/1995–1996/.test(sub21[0]) || sub21[2] !== '9' || sub21[3] !== '8') errors.push('la etapa sub-21 no trae sus totales reales: ' + sub21.join(' · '));
  // sin spoilers: ningún año >= 2000 ni etapa de la absoluta (tiene desglose)
  if (/20\d\d/.test(plano)) errors.push('SPOILER en internac: aparece un año posterior a 1999');
  if (/\{[a-z]+\}/.test(plano)) errors.push('la tabla contiene huecos de plantilla sin rellenar');
}

// ---- Figo: absoluta censurada sin números, juveniles con totales ----
await page.locator('[data-db="back"]').first().click();
await page.waitForTimeout(700);
const figoBtn = page.locator('[data-db="player:Q483145"]').first();
if (!(await figoBtn.count())) errors.push('no aparece Figo (Q483145) en la plantilla');
else {
  await figoBtn.click();
  await page.waitForTimeout(900);
  await page.locator('[data-db="page:internac"]').first().click();
  await page.waitForTimeout(800);
  const tabF = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dbp--page table tbody tr')];
    return rows.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
  });
  console.log(`\n-- internacionalidades de Figo (${tabF.length} filas) --`);
  tabF.forEach((r) => console.log('  ', r.join(' · ')));
  await page.screenshot({ path: `${outDir}/internac-figo.png` });
  const planoF = tabF.map((r) => r.join(' ')).join('\n');
  // la absoluta en curso: «1991–» abierta y números honestos desconocidos
  const absol = tabF.find((r) => r[1] === 'Portugal');
  if (!absol) errors.push('no aparece la etapa absoluta de Portugal en Figo');
  else {
    if (!/^1991–$/.test(absol[0])) errors.push('la absoluta no se pinta abierta «1991–»: ' + absol[0]);
    if (absol[2] !== '—' || absol[3] !== '—') errors.push('la absoluta censurada debería mostrar «—» en los números: ' + absol.join('/'));
  }
  // censura estricta: los 127 partidos finales de Figo NO se filtran
  if (/127/.test(planoF)) errors.push('SPOILER: los 127 partidos finales de Figo se filtran en 2000/01');
  if (/2006/.test(planoF)) errors.push('SPOILER: el año de retirada de Figo se filtra en 2000/01');
  // juveniles cerradas con totales reales (sub-16 1988–1989: 15p/8g)
  const sub16 = tabF.find((r) => /U16/.test(r[1]));
  if (!sub16) errors.push('no aparece la etapa sub-16 de Figo');
  else if (!/1988–1989/.test(sub16[0]) || sub16[2] !== '15' || sub16[3] !== '8') errors.push('la sub-16 no trae sus totales reales: ' + sub16.join(' · '));
}

// ---- caso honesto vacío: jugador sin internacionalidades ----
if (audit.sinNt) {
  await page.locator('[data-db="back"]').first().click();
  await page.waitForTimeout(700);
  const noBtn = page.locator(`[data-db="player:${audit.sinNt}"]`).first();
  if (!(await noBtn.count())) {
    console.log('   (el jugador sin nt no es del Madrid — caso vacío cubierto por auditoría)');
  } else {
    await noBtn.click();
    await page.waitForTimeout(900);
    await page.locator('[data-db="page:internac"]').first().click();
    await page.waitForTimeout(700);
    const txt = await page.evaluate(() => document.querySelector('.dbp--page')?.textContent || '');
    console.log('\n-- internac de jugador sin selección (esperado: vacío honesto) --');
    console.log('  ', txt.trim().slice(0, 90));
    if (!/Sin datos para esta temporada/.test(txt)) errors.push('el jugador sin nt debería mostrar el empty honesto: ' + txt.slice(0, 80));
    if (/Selección de ejemplo/.test(txt)) errors.push('la ficha real muestra internacionalidades INVENTADAS');
  }
}

// ---- cambio de idioma en caliente: la tabla se regenera en alemán ----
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
    await page.locator('[data-db="page:internac"]').first().click();
    await page.waitForTimeout(700);
  }
}
const tabDe = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.dbp--page table tbody tr')];
  return rows.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
});
console.log(`\n-- internacionalidades de Raúl en alemán (${tabDe.length} filas) --`);
tabDe.forEach((r) => console.log('  ', r.join(' · ')));
const planoDe = tabDe.map((r) => r.join(' ')).join('\n');
if (!/Spanien/.test(planoDe)) errors.push('«España» no se traduce al alemán («Spanien»)');
if (!/Spanien U21/.test(planoDe)) errors.push('la sub-21 no se traduce al alemán («Spanien U21»)');
if (/España/.test(planoDe)) errors.push('la tabla en alemán sigue en español');
await page.screenshot({ path: `${outDir}/internac-raul-de.png` });
await page.evaluate(() => PCF.i18n.setLang('es'));

console.log('\n=== ' + (errors.length ? 'ERRORES' : 'TODO VERDE') + ' ===');
errors.forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
