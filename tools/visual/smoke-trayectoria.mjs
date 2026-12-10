/* Verificación end-to-end de la TRAYECTORIA REAL y la BIO REDACTADA en la
   ficha de jugador de la BASE DE DATOS (spec perfiles, tanda 2026-12-10).
   Flujo: launcher → Base de datos → 2000/2001 → Real Madrid → Plantilla →
   ficha de Raúl. Comprueba:
   · el slot de la temporada trae tr (trayectoria compacta) en la DB viva
   · datos: bloque «Su historia» con hechos reales (cantera, debut 1994),
     club aliaseado, sin spoilers ni huecos de plantilla
   · trayectoria: filas reales — 1999/00 Real Madridejos La Liga 34/17 la
     más reciente, reciente primero, sin filas futuras, clubes aliaseados
     (nunca «Real Madrid» crudo) y división real
   · Roberto Carlos: filas de presencia con '—' honestas en sus años del
     Madrid (stat_club no trae su etapa europea) y filas exactas de Brasil
   · Figo: procedencia aliaseada («FC Barsalona», nunca el nombre real)
   · cambio de idioma en caliente (es → de) sin huecos {…}
   Capturas en artifacts/visual/trayectoria-*.png */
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

console.log('=== TRAYECTORIA REAL + BIO · BASE DE DATOS 2000/01 ===');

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

// ---- auditoría en vivo: la trayectoria llegó a la DB alimentada ----
const audit = await page.evaluate(() => {
  const db = PCF.world.db();
  const out = { players: 0, conTr: 0, raul: null };
  for (const [pid, pl] of Object.entries(db.players || {})) {
    const slot = (pl.seasons && pl.seasons['2000/2001']) || {};
    if (!slot.club) continue;
    out.players++;
    if (slot.tr && Array.isArray(slot.tr.r) && slot.tr.r.length) out.conTr++;
    if (pid === 'Q11576') out.raul = { rows: slot.tr ? slot.tr.r.length : 0, tieneF: !!slot.f };
  }
  return out;
});
console.log(`-- auditoría: ${audit.players} jugadores en 2000/2001 — ${audit.conTr} con trayectoria real`);
if (!audit.players) errors.push('la DB no tiene jugadores en 2000/2001: el pack no se alimentó');
if (audit.conTr / Math.max(1, audit.players) < 0.8) errors.push('cobertura de trayectoria baja en vivo: ' + audit.conTr + '/' + audit.players);
if (!audit.raul || !audit.raul.rows) errors.push('Raúl no trae trayectoria en el slot 2000/2001');
if (!audit.raul || !audit.raul.tieneF) errors.push('Raúl no trae hechos f en el slot 2000/2001 (la bio no tendrá de qué hablar)');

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
await page.screenshot({ path: `${outDir}/trayectoria-raul-datos.png` });

// ---- datos: la bio redactada ----
const bio = await page.evaluate(() => [...document.querySelectorAll('.dbp--pbio p')].map((p) => p.textContent));
console.log('\n-- «Su historia» de Raúl en 2000/01 (español) --');
bio.forEach((s) => console.log('  ', s));
const joined = bio.join(' ');
if (!bio.length) errors.push('no se generó la bio de Raúl en la ficha de la base de datos');
if (joined && !/cantera/.test(joined)) errors.push('la bio de Raúl no cuenta su origen de canterano');
if (joined && !joined.includes('1994')) errors.push('la bio de Raúl no menciona su debut en 1994');
if (joined && !/Madridejos/.test(joined)) errors.push('la bio no usa el club aliaseado (Madridejos)');
if (/Real Madrid(?!ejos)/.test(joined)) errors.push('la bio deja escapar el nombre REAL del club (sin aliasear)');
if (joined && !/216/.test(joined)) errors.push('la bio no suma los partidos con esta camiseta (216)');
const yearsBio = (joined.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
if (yearsBio.some((y) => y > 2000)) errors.push('SPOILER en la bio: ' + yearsBio.filter((y) => y > 2000).join(','));
if (/\{[a-z]+\}/.test(joined)) errors.push('la bio contiene huecos de plantilla sin rellenar');
// la cabecera del bloque existe y está traducida
const titBio = await page.evaluate(() => document.querySelector('.dbp--pbio .db-bio__title')?.textContent || '');
if (titBio !== 'Su historia') errors.push('el bloque de bio no se titula «Su historia»: ' + titBio);

// ---- pestaña trayectoria: filas reales ----
await page.locator('[data-db="page:trayectoria"]').first().click();
await page.waitForTimeout(800);
await page.screenshot({ path: `${outDir}/trayectoria-raul.png` });
const tabla = await page.evaluate(() => {
  const rows = [...document.querySelectorAll('.dbp--page table tbody tr')];
  return rows.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
});
console.log(`\n-- trayectoria de Raúl (${tabla.length} filas) --`);
tabla.forEach((r) => console.log('  ', r.join(' · ')));
if (!tabla.length) errors.push('la tabla de trayectoria de Raúl está vacía');
else {
  const primera = tabla[0];
  // reciente primero: la última temporada cerrada antes de 2000/01 es 1999/00
  if (!/1999\/00/.test(primera[0])) errors.push('la primera fila no es la temporada 1999/00: ' + primera[0]);
  if (!/Madridejos/.test(primera[1])) errors.push('el club de la primera fila no está aliaseado: ' + primera[1]);
  if (!/La Liga/.test(primera[2])) errors.push('la división de la primera fila no es La Liga: ' + primera[2]);
  if (primera[3] !== '34' || primera[4] !== '17') errors.push(`los números de 1999/00 no son los reales (34/17): ${primera[3]}/${primera[4]}`);
  // sin spoilers: ninguna fila de una temporada posterior a 1999/00
  const yy = tabla.map((r) => parseInt(r[0], 10)).filter((n) => Number.isFinite(n));
  if (yy.some((y) => y > 1999)) errors.push('SPOILER en trayectoria: filas futuras');
  // orden reciente primero
  if (yy.length > 1 && yy[0] < yy[yy.length - 1]) errors.push('la trayectoria no va reciente primero');
  // nunca el nombre real del club
  const plano = tabla.flat().join(' ');
  if (/Real Madrid(?!ejos)/.test(plano)) errors.push('la trayectoria deja escapar el nombre REAL del club');
  // Raúl 2000/01: solo conoce el Madrid — una sola camiseta en toda la tabla
  const clubes = new Set(tabla.map((r) => r[1]));
  if (clubes.size !== 1) errors.push('Raúl no debería tener más de un club en 2000/01: ' + [...clubes].join(','));
}

// ---- Roberto Carlos: presencia honesta en el Madrid + exactas de Brasil ----
await page.locator('[data-db="back"]').first().click();
await page.waitForTimeout(700);
const rcBtn = page.locator('[data-db="player:Q429039"]').first();
if (!(await rcBtn.count())) errors.push('no aparece Roberto Carlos (Q429039) en la plantilla');
else {
  await rcBtn.click();
  await page.waitForTimeout(900);
  await page.locator('[data-db="page:trayectoria"]').first().click();
  await page.waitForTimeout(700);
  const tabRC = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.dbp--page table tbody tr')];
    return rows.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()));
  });
  console.log(`\n-- trayectoria de Roberto Carlos (${tabRC.length} filas) --`);
  tabRC.forEach((r) => console.log('  ', r.join(' · ')));
  await page.screenshot({ path: `${outDir}/trayectoria-roberto-carlos.png` });
  if (tabRC.length < 6) errors.push('trayectoria de Roberto Carlos demasiado corta: ' + tabRC.length);
  // honestidad: los años del Madrid sin stat_club muestran '—', no ceros inventados
  const madridRows = tabRC.filter((r) => /Madridejos/.test(r[1]));
  if (!madridRows.length) errors.push('Roberto Carlos no muestra sus años del Madrid (la presencia de etapas no llegó)');
  if (madridRows.length && !madridRows.every((r) => r[3] === '—')) errors.push('los años del Madrid deberían ser presencia sin números (—): ' + JSON.stringify(madridRows[0]));
  // las filas de Brasil sí traen números exactos
  const palmeiras = tabRC.filter((r) => /Palmeir/.test(r[1]) && r[3] !== '—');
  if (!palmeiras.length) errors.push('no hay filas exactas del Palmeiras con números reales');
  // nada futuro
  const yy2 = tabRC.map((r) => parseInt(r[0], 10)).filter((n) => Number.isFinite(n));
  if (yy2.some((y) => y > 1999)) errors.push('SPOILER en la trayectoria de Roberto Carlos');
}

// ---- Figo: procedencia aliaseada en datos ----
await page.locator('[data-db="back"]').first().click();
await page.waitForTimeout(700);
const figoBtn = page.locator('[data-db="player:Q483145"]').first();
if (!(await figoBtn.count())) errors.push('no aparece Figo (Q483145) en la plantilla');
else {
  await figoBtn.click();
  await page.waitForTimeout(900);
  const datos = await page.evaluate(() => document.querySelector('.dbp--page')?.textContent || '');
  console.log('\n-- procedencia de Figo visible en datos --');
  const mProc = datos.match(/procedente del ([^.]+)/i) || [];
  console.log('   bio dice:', mProc[0] || '(sin frase de procedencia en bio)');
  if (/Barcelona/.test(datos) && !/Barsalona/.test(datos)) errors.push('la procedencia de Figo escapa el nombre REAL del Barcelona');
  if (!/Barsalona/.test(datos)) errors.push('la procedencia aliaseada (Barsalona) no aparece en la ficha de Figo');
  await page.screenshot({ path: `${outDir}/trayectoria-figo.png` });
}

// ---- cambio de idioma en caliente: la bio se regenera en alemán ----
await page.evaluate(() => PCF.i18n.setLang('de'));
await page.waitForTimeout(600);
// re-entrar en la ficha de Raúl para forzar el repintado en alemán
await page.locator('[data-db="back"]').first().click().catch(() => {});
await page.waitForTimeout(600);
const raulBtnDe = page.locator('[data-db="player:Q11576"]').first();
if (await raulBtnDe.count()) {
  await raulBtnDe.click();
  await page.waitForTimeout(900);
}
const bioDe = await page.evaluate(() => [...document.querySelectorAll('.dbp--pbio p')].map((p) => p.textContent).join(' '));
console.log('\n-- bio de Raúl en alemán --');
console.log('  ', bioDe);
if (!bioDe) errors.push('la bio en alemán está vacía');
if (bioDe && !/(Jugend|Ligaspiele|Tore|Jahren)/.test(bioDe)) errors.push('la bio no cambió al alemán');
if (/\{[a-z]+\}/.test(bioDe)) errors.push('la bio en alemán contiene huecos sin rellenar');
const yearsDe = (bioDe.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
if (yearsDe.some((y) => y > 2000)) errors.push('SPOILER en la bio alemana');
const titDe = await page.evaluate(() => document.querySelector('.dbp--pbio .db-bio__title')?.textContent || '');
if (titDe !== 'Seine Geschichte') errors.push('el título del bloque bio no se tradujo al alemán: ' + titDe);
await page.screenshot({ path: `${outDir}/trayectoria-raul-de.png` });
await page.evaluate(() => PCF.i18n.setLang('es'));

console.log('\n=== ERRORES (' + errors.length + ') ===');
errors.slice(0, 14).forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
