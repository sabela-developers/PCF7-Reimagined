/* Verificación end-to-end de la ficha de EQUIPO (spec perfiles ROADMAP,
   segunda mitad: descripciones de clubes). Flujo: launcher → Base de datos
   → navegar a la temporada 2000/2001 → Real Madrid → ficha del club.
   Comprueba:
   · la historia del club se genera: fundación 1902, apodo real, estadio
   · palmarés correcto a ESA fecha: 27 ligas (la 2000/01 aún no ganada),
     última 1996/97, época dorada de los años 50-60
   · sin spoilers: ningún año posterior al inicio de la temporada en la bio
     ni en la tabla de palmarés
   · cambia de idioma al conmutar el i18n (es → de) sin dejar huecos {…}
   · Barcelona: fundado en 1899
   Capturas en artifacts/visual/club-*.png */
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

// launcher → Base de datos
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);

console.log('=== FICHA DE EQUIPO · BASE DE DATOS ===');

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
else console.log('temporada navegada:', season);
await page.waitForTimeout(2500); // el pack se carga perezoso al llegar
await page.screenshot({ path: `${outDir}/club-clubs.png` });

// Entrar en el Real Madrid: la rejilla actual son filas .db-reg con
// data-db="club:<qid>" — se pincha por id directo, sin depender del
// aliasing de nombres (el Madrid sale como 'Real Madridejos')
let clubBtn = page.locator('[data-db="club:Q8682"]').first();
if (!(await clubBtn.count())) errors.push('no aparece el Real Madrid (Q8682) en la lista de clubes de 2000/2001');
else {
  await clubBtn.click();
  await page.waitForTimeout(1500);
}
await page.screenshot({ path: `${outDir}/club-madrid.png` });

const bio = await page.evaluate(() => [...document.querySelectorAll('.dbp--bio p')].map((p) => p.textContent));
console.log('\n-- historia del club (español) --');
bio.forEach((s) => console.log('  ', s));
const joined = bio.join(' ');

if (!bio.length) errors.push('no se generó la historia del club del Real Madrid');
// 1) fundación correcta
if (!joined.includes('1902')) errors.push('la historia no menciona la fundación en 1902');
// 2) apodo real
if (!joined.includes('Los Blancos')) errors.push('la historia no menciona el apodo «Los Blancos»');
// 3) estadio con aforo
if (!/Bernab/.test(joined)) errors.push('la historia no menciona el Bernabéu');
// 4) palmarés correcto a esa fecha: 27 ligas, última 1996/97
if (!joined.includes('27')) errors.push('la historia no cuenta las 27 ligas ganadas antes de 2000/01');
if (!joined.includes('1996/97')) errors.push('la historia no da la última liga como 1996/97');
// 5) época dorada de los 50-60
if (!/época dorada/.test(joined)) errors.push('la historia no menciona la época dorada');
if (!/195\d|196\d/.test(joined)) errors.push('la época dorada no cae en los años 50-60');
// 6) sin spoilers: ningún año posterior a 2000 en la bio
const years = (joined.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
if (years.some((y) => y > 2000)) errors.push('SPOILER: la bio menciona años futuros: ' + years.filter((y) => y > 2000).join(','));
// la temporada 2000/01 en curso no puede aparecer como ganada ('2000/01')
if (joined.includes('2000/01') || joined.includes('2000/2001')) errors.push('SPOILER: la bio menciona la temporada en curso');
// 7) sin huecos sin rellenar
if (/\{[a-z]+\}/.test(joined)) errors.push('la bio contiene huecos de plantilla sin rellenar');

// Palmarés: el museo 3D sustituyó a la vieja tabla .db-table (rediseño de
// la sesión paralela, commits f74b387..593f6c1). Las vitrinas se leen sala
// a sala: caption = competición, count = n títulos; las temporadas de la
// Champions se comprueban pinchando su vitrina.
await page.locator('[data-db="honours"]').first().click();
await page.waitForTimeout(1500);
const vitrinas = [];
const nSalas = await page.locator('.museum-rooms button').count();
for (let s = 0; s < nSalas; s++) {
  await page.locator('.museum-rooms button').nth(s).click();
  await page.waitForTimeout(900);
  const sala = await page.evaluate(() => [...document.querySelectorAll('.museum-case')].map((c) => ({
    comp: (c.querySelector('.museum-caption') || {}).textContent || '',
    n: parseInt(((c.querySelector('.museum-count') || {}).textContent || '0').replace(/\D/g, ''), 10) || 0,
  })));
  vitrinas.push(...sala);
}
// deduplicar: la sala «Museo completo» repite las piezas de las otras salas
const porComp = new Map();
for (const v of vitrinas) if (!porComp.has(v.comp)) porComp.set(v.comp, v.n);
const comps = [...porComp.keys()];
const totalTitulos = [...porComp.values()].reduce((a, b) => a + b, 0);
console.log(`\n-- palmarés del museo (${comps.length} competiciones, ${totalTitulos} títulos) --`);
comps.slice(0, 10).forEach((c) => console.log('  ', c, '·', porComp.get(c)));
await page.screenshot({ path: `${outDir}/club-madrid-palmares.png` });
if (totalTitulos < 40) errors.push('palmarés escaso para el Madrid en 2000/01: ' + totalTitulos + ' títulos en vitrinas');
if (!comps.some((c) => /Liga de Campeones/.test(c))) errors.push('el palmarés no lista la Copa de Europa/Champions');
if (!comps.some((c) => /La Liga/.test(c))) errors.push('el palmarés no lista La Liga');
if (!comps.some((c) => /Copa del Rey/.test(c))) errors.push('el palmarés no lista la Copa del Rey');
// temporadas de la Champions: pinchar su vitrina y leer los chips de años
const nCases = await page.locator('.museum-case').count();
let idxChamp = -1;
for (let i = 0; i < nCases; i++) {
  const cap = await page.locator('.museum-case .museum-caption').nth(i).textContent().catch(() => '');
  if (/Liga de Campeones/.test(cap || '')) { idxChamp = i; break; }
}
if (idxChamp >= 0) {
  await page.locator('.museum-case').nth(idxChamp).click();
  await page.waitForTimeout(700);
  const yearsC = await page.evaluate(() => [...document.querySelectorAll('.museum-years span, [data-m="years"] span')].map((s) => s.textContent));
  console.log('   temporadas de la vitrina Champions:', yearsC.join(' '));
  const yy = yearsC.map((y) => parseInt(y, 10)).filter((n) => Number.isFinite(n));
  if (yy.some((y) => y > 1999)) errors.push('SPOILER en palmarés: temporada posterior a 1999/2000');
  if (!yearsC.some((y) => y === '1999/00')) errors.push('el palmarés no trae la Champions 1999/00 (ganada antes de esta temporada)');
} else errors.push('no se encontró la vitrina de la Champions en la sala actual');

// Volver y cambiar de idioma: la bio se regenera en alemán
await page.locator('[data-db="back"]').first().click();
await page.waitForTimeout(500);
await page.evaluate(() => PCF.i18n.setLang('de'));
await page.locator('[data-db="back"]').first().click().catch(() => {});
await page.waitForTimeout(400);
// re-entrar al club para forzar el repintado en alemán
let clubBtnDe = page.locator('[data-db="club:Q8682"]').first();
if (await clubBtnDe.count()) {
  await clubBtnDe.click();
  await page.waitForTimeout(900);
}
const bioDe = await page.evaluate(() => [...document.querySelectorAll('.dbp--bio p')].map((p) => p.textContent).join(' '));
console.log('\n-- historia del club (deutsch) --');
console.log('  ', bioDe);
if (!bioDe) errors.push('la bio en alemán está vacía');
if (bioDe && !/(Liga|Titel|gegründet|Zuschauer)/.test(bioDe)) errors.push('la bio no cambió al alemán');
if (/\{[a-z]+\}/.test(bioDe)) errors.push('la bio en alemán contiene huecos sin rellenar');
const yearsDe = (bioDe.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
if (yearsDe.some((y) => y > 2000)) errors.push('SPOILER en la bio alemana: ' + yearsDe.filter((y) => y > 2000).join(','));
await page.screenshot({ path: `${outDir}/club-madrid-de.png` });

// Barcelona: fundado en 1899 (volver a la lista de clubes)
await page.evaluate(() => PCF.i18n.setLang('es'));
await page.locator('[data-db="back"]').first().click();
await page.waitForTimeout(600);
// Barcelona por id directo (Q7156) — aliaseado como 'FC Barsalona' en la UI
let barsaBtn = page.locator('[data-db="club:Q7156"]').first();
if (!(await barsaBtn.count())) errors.push('no aparece el Barcelona (Q7156) en la lista');
else {
  await barsaBtn.click();
  await page.waitForTimeout(1000);
  const bioB = await page.evaluate(() => [...document.querySelectorAll('.dbp--bio p')].map((p) => p.textContent).join(' '));
  console.log('\n-- historia del Barcelona --');
  console.log('  ', bioB);
  if (!bioB.includes('1899')) errors.push('la historia del Barcelona no menciona la fundación en 1899');
  const yearsB = (bioB.match(/\b(19|20)\d{2}\b/g) || []).map(Number);
  if (yearsB.some((y) => y > 2000)) errors.push('SPOILER en la bio del Barcelona');
}
await page.screenshot({ path: `${outDir}/club-barsa.png` });

console.log('\n=== ERRORES (' + errors.length + ') ===');
errors.slice(0, 12).forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
