/* Verificación end-to-end del flag EXPERIMENTAL de fotos reales de estadio
   (public/js/mediaflag.js — NO enlazado en index.html por decisión: la
   integración corresponde a la sesión de frontend). Comprueba:
   · baseline: el script no viene enlazado (window.PCFMediaFlag undefined)
     y la ficha de club muestra el arte SVG de siempre
   · con el flag AUSENTE: activo() false, resolver() null incluso para el
     Bernabéu, iniciar() no toca el DOM (regla dura: nada cambia)
   · con el flag puesto (window.PCF_MEDIA_REAL = true): urlEstadio resuelve
     el Bernabéu a media/estadios/<slug>.webp real, probar() true, y el
     potenciador pasivo sustituye el SVG por la foto en la ficha del club
   · fallback: un estadio inventado resuelve null y el DOM queda intacto
   · localStorage: simulando enlace real — inyección con la clave puesta
     auto-arranca el observador sin llamada manual
   Capturas en artifacts/visual/mediaflag-*.png */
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

console.log('=== FLAG MEDIA REAL · FOTOS DE ESTADIO ===');

// 1) baseline: el script NO está enlazado
const enlazado = await page.evaluate(() => typeof window.PCFMediaFlag !== 'undefined');
if (enlazado) errors.push('mediaflag.js viene enlazado de fábrica — no debería');
else console.log('baseline: mediaflag.js no enlazado, correcto');

// Base de datos → 2000/2001 → Real Madrid
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);
const seasonLabel = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
let season = await seasonLabel();
let guard = 60;
while (season !== '2000/2001' && guard-- > 0) {
  await page.locator('[data-db="yprev"]').first().click();
  await page.waitForTimeout(150);
  season = await seasonLabel();
}
if (season !== '2000/2001') errors.push('no se pudo navegar a 2000/2001');
await page.waitForTimeout(2500);

const clubBtn = page.locator('[data-db^="club:"]', { hasText: 'Real Madrid' }).first();
if (!(await clubBtn.count())) errors.push('no aparece el Real Madrid en la rejilla');
else {
  await clubBtn.click();
  await page.waitForTimeout(1500);
}
const svgAntes = await page.locator('.db-stadium-wrap svg.db-stadium').count();
if (!svgAntes) errors.push('la ficha no muestra el arte SVG del estadio');
const imgAntes = await page.locator('.db-stadium-wrap img.db-stadium--real').count();
if (imgAntes) errors.push('ya hay foto real sin flag ni script — imposible, algo roto');
await page.screenshot({ path: `${outDir}/mediaflag-1-baseline.png` });
console.log('ficha del club con arte SVG (baseline):', svgAntes === 1 ? 'ok' : 'FALTA');

// 2) inyectar el script SIN flag: regla dura — nada cambia
await page.addScriptTag({ path: 'public/js/mediaflag.js' });
await page.waitForTimeout(300);
const sinFlag = await page.evaluate(async () => {
  const api = window.PCFMediaFlag;
  if (!api) return { api: false };
  const url = await api.resolver({ stadium: 'Estadio Santiago Bernabéu' });
  api.iniciar();
  return { api: true, activo: api.activo(), url };
});
if (!sinFlag.api) errors.push('la inyección de mediaflag.js no expuso PCFMediaFlag');
if (sinFlag.activo) errors.push('activo() true sin flag — la regla dura está rota');
if (sinFlag.url !== null) errors.push('resolver() devolvió url sin flag — la regla dura está rota: ' + sinFlag.url);
await page.waitForTimeout(800);
const imgSinFlag = await page.locator('.db-stadium-wrap img.db-stadium--real').count();
if (imgSinFlag) errors.push('iniciar() tocó el DOM sin flag — la regla dura está rota');
else console.log('sin flag: activo=false, resolver=null, DOM intacto — regla dura ok');

// 3) poner el flag y resolver el Bernabéu
const conFlag = await page.evaluate(async () => {
  window.PCF_MEDIA_REAL = true;
  const api = window.PCFMediaFlag;
  const porNombre = await api.urlEstadio({ stadium: 'Estadio Santiago Bernabéu' });
  const inexistente = await api.resolver({ stadium: 'Estadio Inventado de Ejemplo' });
  return { activo: api.activo(), porNombre, inexistente };
});
if (!conFlag.activo) errors.push('activo() false con PCF_MEDIA_REAL=true');
if (!conFlag.porNombre || !conFlag.porNombre.startsWith('media/estadios/')) {
  errors.push('urlEstadio no resolvió el Bernabéu con flag: ' + JSON.stringify(conFlag));
} else console.log('con flag: Bernabéu ->', conFlag.porNombre);
if (conFlag.inexistente !== null) errors.push('fallback roto: estadio inventado resolvió ' + conFlag.inexistente);
else console.log('fallback: estadio inventado -> null, correcto');

// 4) potenciador pasivo: la foto sustituye al SVG en la ficha
await page.evaluate(() => window.PCFMediaFlag.iniciar());
await page.waitForTimeout(1500);
const foto = await page.evaluate(() => {
  const img = document.querySelector('.db-stadium-wrap img.db-stadium--real');
  return img ? { src: img.getAttribute('src'), cargada: img.complete && img.naturalWidth > 0 } : null;
});
if (!foto) errors.push('el potenciador no sustituyó el SVG por la foto con flag puesto');
else {
  if (!foto.cargada) errors.push('la foto se insertó pero no cargó de verdad: ' + foto.src);
  console.log('potenciador: foto real en la ficha', foto.cargada ? 'cargada ok' : 'SIN CARGAR', '-', foto.src);
}
await page.screenshot({ path: `${outDir}/mediaflag-2-real.png` });

// 5) vía localStorage: recargar, inyectar (simula estar enlazado) y auto-arranque
await page.evaluate(() => { try { window.localStorage.setItem('pcf7-media-real', '1'); } catch (e) {} });
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(800);
await page.addScriptTag({ path: 'public/js/mediaflag.js' }); // simula el <script> de index.html
await page.waitForTimeout(300);
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);
season = await seasonLabel();
guard = 60;
while (season !== '2000/2001' && guard-- > 0) {
  await page.locator('[data-db="yprev"]').first().click();
  await page.waitForTimeout(150);
  season = await seasonLabel();
}
await page.waitForTimeout(2000);
const clubBtn2 = page.locator('[data-db^="club:"]', { hasText: 'Real Madrid' }).first();
if (await clubBtn2.count()) {
  await clubBtn2.click();
  await page.waitForTimeout(2000);
}
const autoFoto = await page.evaluate(() => {
  const img = document.querySelector('.db-stadium-wrap img.db-stadium--real');
  return img ? { cargada: img.complete && img.naturalWidth > 0 } : null;
});
if (!autoFoto) errors.push('vía localStorage: el auto-arranque no pintó la foto al entrar en la ficha');
else console.log('vía localStorage: auto-arranque pintó la foto sin llamada manual, ok');
await page.screenshot({ path: `${outDir}/mediaflag-3-localstorage.png` });
await page.evaluate(() => { try { window.localStorage.removeItem('pcf7-media-real'); } catch (e) {} });

console.log('\n=== RESULTADO ===');
if (errors.length) {
  console.log('ERRORES:'); errors.forEach((e) => console.log(' -', e));
  await browser.close();
  process.exit(1);
}
console.log('smoke-mediaflag: VERDE');
await browser.close();
