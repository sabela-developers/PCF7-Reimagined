/* Verificación end-to-end de las fotos reales de estadio (factory F-24,
   contrato vigente tras la respuesta 5 del usuario: «sí» a activarlas
   en Estadio y Base de datos). El viejo contrato —flag experimental
   apagado y script sin enlazar— quedó reabierto y sustituido por esta
   tarea; este harness es ahora la verificación permanente de la feature.

   Comprueba:
   1. mediaflag.js enlazado de fábrica, activo() true por defecto y
      resolver() con foto real para el Málaga del fixture (Q8857 →
      La Rosaleda) — y null honesto para un estadio inventado.
   2. Base de datos: la ficha del Málaga muestra la foto real
      (.db-stadium--foto cargada de verdad); la del Deportivo —club sin
      asset en el índice— conserva el arte SVG procedural (hueco, no
      fallo de carga).
   3. Manager: la pantalla Estadio del Málaga sustituye el arte por la foto
      real (.stadium-hero__foto) vía mountStadiumPhoto.
   4. Flag apagado (localStorage '0' + recarga): activo() false,
      resolver() null y la pantalla Estadio conserva el arte SVG — la
      regla dura «nada cambia» sigue en pie.
   Capturas en artifacts/visual/mediaflag-*.png */
import { mkdir } from 'node:fs/promises';
import { launchBrowser, newHarnessPage, bootPartida } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await launchBrowser();
const { page, errors, fails, check } = await newHarnessPage(browser);

console.log('=== FOTOS DE ESTADIO · CONTRATO F-24 ===');

/* ---- 1) flag enlazado y activo por defecto ---- */
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);
const base = await page.evaluate(async () => {
  const api = window.PCFMediaFlag;
  if (!api) return { api: false };
  const url = await api.resolver({ cid: 'Q8857', stadium: 'Estadio La Rosaleda' });
  const inexistente = await api.resolver({ stadium: 'Estadio Inventado de Ejemplo' });
  return { api: true, activo: api.activo(), url, inexistente };
});
check(base.api === true, 'mediaflag.js no viene enlazado — debería estarlo desde F-24');
check(base.activo === true, 'activo() no es true por defecto');
check(base.url && base.url.startsWith('media/estadios/'),
  'resolver() no devolvió foto para el Málaga Q8857: ' + JSON.stringify(base));
check(base.inexistente === null, 'fallback roto: estadio inventado resolvió ' + base.inexistente);
if (base.url) console.log('Málaga Q8857 ->', base.url);
if (base.inexistente === null) console.log('estadio inventado -> null, fallback honesto ok');

/* ---- 2) Base de datos: ficha con foto y ficha sin asset ---- */
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);
const seasonLabel = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
let season = await seasonLabel();
let guard = 60;
while (season !== '2000/2001' && guard-- > 0) {
  await page.locator('[data-db="yprev"]').first().click();
  await page.waitForTimeout(200);
  season = await seasonLabel();
}
check(season === '2000/2001', 'no se pudo navegar a 2000/2001 en la DB');
await page.waitForTimeout(2000);

// Málaga (Q8857): club con foto real
await page.locator('[data-db="club:Q8857"]').first().click();
await page.waitForTimeout(2500);
const fotoDb = await page.evaluate(() => {
  const img = document.querySelector('.db-stadium-wrap img.db-stadium--foto');
  return img ? { src: img.getAttribute('src'), cargada: img.complete && img.naturalWidth > 0 } : null;
});
check(fotoDb !== null, 'la ficha del Málaga no montó la foto real del estadio');
if (fotoDb) {
  check(fotoDb.cargada === true, 'la foto del Málaga se insertó pero no cargó: ' + fotoDb.src);
  check(/la-rosaleda/.test(fotoDb.src), 'la foto no es La Rosaleda: ' + fotoDb.src);
  console.log('DB Málaga: foto real', fotoDb.cargada ? 'cargada' : 'SIN CARGAR', '-', fotoDb.src);
}
await page.screenshot({ path: `${outDir}/mediaflag-1-db-malaga.png` });

// Deportivo (Q8760): club sin asset — control negativo honesto
await page.locator('[data-db="back"]').first().click();
await page.waitForTimeout(1200);
await page.locator('[data-db="club:Q8760"]').first().click();
await page.waitForTimeout(2500);
const depor = await page.evaluate(() => ({
  svg: document.querySelectorAll('.db-stadium-wrap svg.db-stadium').length,
  img: document.querySelectorAll('.db-stadium-wrap img.db-stadium--foto').length,
}));
check(depor.img === 0, 'el Deportivo montó una foto sin asset — índice contaminado');
check(depor.svg === 1, 'el Deportivo perdió hasta el arte procedural (img:' + depor.img + ', svg:' + depor.svg + ')');
if (depor.svg === 1 && depor.img === 0) console.log('DB Deportivo: sin asset -> arte procedural, hueco honesto ok');
await page.screenshot({ path: `${outDir}/mediaflag-2-db-depor.png` });

/* ---- 3) Manager: modal Estadio con la foto del club del usuario ---- */
const boot = await bootPartida(page, { url, sink: { errors } });
check(!!boot.booted, 'la partida del fixture no arrancó: ' + JSON.stringify(boot));
await page.locator('[data-open="estadio"]').first().click();
await page.waitForSelector('#scr-body .stadium-hero', { timeout: 10000 });
await page.waitForTimeout(1500);
const fotoMgr = await page.evaluate(() => {
  const img = document.querySelector('#scr-body .stadium-hero__foto');
  return img ? { src: img.getAttribute('src'), cargada: img.complete && img.naturalWidth > 0 } : null;
});
check(fotoMgr !== null, 'la pantalla Estadio no sustituyó el arte por la foto real');
if (fotoMgr) {
  check(fotoMgr.cargada === true, 'la foto dla pantalla Estadio no cargó: ' + fotoMgr.src);
  check(/la-rosaleda/.test(fotoMgr.src), 'la foto de la pantalla no es La Rosaleda: ' + fotoMgr.src);
  console.log('Manager Estadio: foto real', fotoMgr.cargada ? 'cargada' : 'SIN CARGAR', '-', fotoMgr.src);
}
await page.screenshot({ path: `${outDir}/mediaflag-3-manager-estadio.png` });

/* ---- 4) flag apagado: regla dura, todo procedural ---- */
await page.evaluate(() => { try { window.localStorage.setItem('pcf7-media-real', '0'); } catch (e) {} });
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);
const apagado = await page.evaluate(async () => {
  const api = window.PCFMediaFlag;
  const url = await api.resolver({ cid: 'Q8857', stadium: 'Estadio La Rosaleda' });
  return { activo: api.activo(), url };
});
check(apagado.activo === false, "activo() no respondió al flag apagado ('pcf7-media-real'='0')");
check(apagado.url === null, 'resolver() devolvió url con el flag apagado: ' + apagado.url);
const boot2 = await bootPartida(page, { url, sink: { errors } });
check(!!boot2.booted, 'la partida no arrancó con el flag apagado');
await page.locator('[data-open="estadio"]').first().click();
await page.waitForSelector('#scr-body .stadium-hero', { timeout: 10000 });
await page.waitForTimeout(1500);
const arteOff = await page.evaluate(() => ({
  svg: document.querySelectorAll('#scr-body .stadium-hero__art').length,
  img: document.querySelectorAll('#scr-body .stadium-hero__foto').length,
}));
check(arteOff.img === 0, 'con el flag apagado se montó una foto — regla dura rota');
check(arteOff.svg === 1, 'con el flag apagado faltó incluso el arte SVG');
if (arteOff.svg === 1 && arteOff.img === 0) console.log('flag OFF: arte procedural intacto, regla dura ok');
await page.screenshot({ path: `${outDir}/mediaflag-4-off.png` });
await page.evaluate(() => { try { window.localStorage.removeItem('pcf7-media-real'); } catch (e) {} });

console.log('\n=== RESULTADO ===');
fails.forEach((f) => errors.push('FALLO: ' + f));
if (errors.length) {
  console.log('ERRORES:'); errors.forEach((e) => console.log(' -', e));
  await browser.close();
  process.exit(1);
}
console.log('smoke-mediaflag: VERDE (foto en DB + Estadio, huecos honestos, flag apagable)');
await browser.close();
