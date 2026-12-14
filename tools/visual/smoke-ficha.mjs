/* Verificación end-to-end de la ficha de jugador (spec perfiles ROADMAP).
   Flujo: launcher → setup → teamsel → año 2000/2001 → Real Madrid → SEGUIR →
   Plantilla → ficha de Raúl. Comprueba:
   · la descripción se genera y menciona la edad correcta de ESA temporada
   · cita el club oficial y hechos reales (cantera, 1994)
   · no contiene spoilers: ningún año posterior al inicio de la temporada
   · cambia de idioma al conmutar el i18n (es → de) sin dejar huecos {…}
   · Figo (fichaje del Barcelona en 2000) cuenta su procedencia
   Capturas en artifacts/visual/ficha-*.png */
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

await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);

// teamsel → temporada 2000/2001 (panel plegable: primero abrir)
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

const boot = await page.evaluate(() => ({
  season: PCF.DATA.season,
  userTeam: PCF.DATA.teams.find((t) => t.id === PCF.DATA.userTeam)?.name,
}));
console.log('=== FICHA DE JUGADOR · LA LIGA 2000/01 ===');
console.log('equipo:', boot.userTeam, '| temporada:', boot.season);
if (!/2000/.test(boot.season || '')) errors.push('no arrancó la temporada 2000/2001: ' + boot.season);

// Abrir la plantilla y pulsar la fila de Raúl
await page.locator('[data-open="plantilla"]').first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/ficha-plantilla.png` });

const rowRaul = page.locator('#modal-body tr', { hasText: 'Raúl' }).first();
if (!(await rowRaul.count())) errors.push('no aparece la fila de Raúl en la plantilla');
else {
  await rowRaul.click();
  await page.waitForTimeout(800);
}
await page.screenshot({ path: `${outDir}/ficha-raul.png` });

const ficha = await page.evaluate(() => {
  const body = document.querySelector('#modal-body');
  const bio = [...document.querySelectorAll('.ficha__bio p')].map((p) => p.textContent);
  return {
    visible: !document.querySelector('#modal').hidden,
    title: document.querySelector('#modal-title')?.textContent || '',
    bio,
    chips: [...document.querySelectorAll('.ficha__chip')].map((c) => c.textContent.trim()),
    text: body ? body.textContent : '',
  };
});

console.log('\n-- ficha de Raúl (español) --');
console.log('título:', ficha.title);
ficha.chips.forEach((c) => console.log('  chip:', c));
ficha.bio.forEach((s) => console.log('  bio:', s));

// 1) edad correcta de ESA temporada (Raúl: 23 en 2000/01, nacido jun-1977)
if (!ficha.text.includes('23')) errors.push('la ficha de Raúl no muestra su edad de 2000/01 (23)');
// 2) hechos reales: cantera y año de debut
const joined = ficha.bio.join(' ');
if (!/cantera/.test(joined)) errors.push('la bio de Raúl no menciona la cantera');
if (!joined.includes('1994')) errors.push('la bio de Raúl no menciona su debut en 1994');
// 3) rendimiento reciente real: 34 partidos y 17 goles en 1999/2000
if (!joined.includes('34') || !joined.includes('17')) errors.push('la bio de Raúl no trae sus números de 1999/2000 (34 partidos, 17 goles)');
// 4) sin spoilers: ningún año posterior a 2000 en la bio
const years = (joined.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
if (years.some((y) => y > 2000)) errors.push('SPOILER: la bio de Raúl menciona años futuros: ' + years.filter((y) => y > 2000).join(','));
// 5) sin huecos sin rellenar
if (/\{[a-z]+\}/.test(joined)) errors.push('la bio contiene huecos de plantilla sin rellenar');

// Figo: llegó en 2000 procedente del Barcelona (nombre oficial)
await page.locator('#modal-close').first().click().catch(() => {});
await page.waitForTimeout(400);
await page.locator('[data-open="plantilla"]').first().click();
await page.waitForTimeout(600);
const rowFigo = page.locator('#modal-body tr', { hasText: 'Figo' }).first();
if (!(await rowFigo.count())) errors.push('no aparece la fila de Figo en la plantilla');
else {
  await rowFigo.click();
  await page.waitForTimeout(700);
  const bioFigo = await page.evaluate(() => [...document.querySelectorAll('.ficha__bio p')].map((p) => p.textContent).join(' '));
  console.log('\n-- ficha de Figo --');
  console.log('  bio:', bioFigo);
  if (!/2000/.test(bioFigo)) errors.push('la bio de Figo no menciona su llegada en 2000');
  if (!/procedente/.test(bioFigo)) errors.push('la bio de Figo no menciona su procedencia');
  if (!/Barcelona/.test(bioFigo) || /Barsalona/.test(bioFigo)) errors.push('la bio de Figo no conserva el nombre oficial del Barcelona');
  const yearsF = (bioFigo.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
  if (yearsF.some((y) => y > 2000)) errors.push('SPOILER en la bio de Figo: ' + yearsF.filter((y) => y > 2000).join(','));
}
await page.screenshot({ path: `${outDir}/ficha-figo.png` });

// Cambio de idioma: regenerar la descripción en alemán
await page.evaluate(() => PCF.i18n.setLang('de'));
await page.locator('#modal-close').first().click().catch(() => {});
await page.waitForTimeout(400);
await page.locator('[data-open="plantilla"]').first().click();
await page.waitForTimeout(600);
const rowRaulDe = page.locator('#modal-body tr', { hasText: 'Raúl' }).first();
if (await rowRaulDe.count()) {
  await rowRaulDe.click();
  await page.waitForTimeout(700);
}
const bioDe = await page.evaluate(() => [...document.querySelectorAll('.ficha__bio p')].map((p) => p.textContent).join(' '));
console.log('\n-- ficha de Raúl (deutsch) --');
console.log('  bio:', bioDe);
if (!bioDe) errors.push('la bio en alemán está vacía');
if (bioDe && !/(Ligaspiele|debütierte|Jugend|Saison)/.test(bioDe)) errors.push('la bio no cambió al alemán');
if (/\{[a-z]+\}/.test(bioDe)) errors.push('la bio en alemán contiene huecos sin rellenar');
const yearsDe = (bioDe.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
if (yearsDe.some((y) => y > 2000)) errors.push('SPOILER en la bio alemana: ' + yearsDe.filter((y) => y > 2000).join(','));
await page.screenshot({ path: `${outDir}/ficha-raul-de.png` });

// cobertura transversal: cuántos jugadores de la plantilla tienen bio no genérica
const cover = await page.evaluate(() => {
  const rows = PCF.DATA.squad.map((p) => {
    const bio = PCF.perfil.describe(p).join(' ');
    return { name: p.name, generic: !/\d{4}|partidos|Ligaspiele/.test(bio), len: bio.length };
  });
  return { total: rows.length, ricos: rows.filter((r) => !r.generic).length };
});
console.log(`\ncobertura en plantilla: ${cover.ricos}/${cover.total} jugadores con bio de hechos`);
if (cover.ricos < cover.total * 0.5) errors.push(`cobertura baja de bios con hechos: ${cover.ricos}/${cover.total}`);

console.log('\n=== ERRORES (' + errors.length + ') ===');
errors.slice(0, 10).forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
