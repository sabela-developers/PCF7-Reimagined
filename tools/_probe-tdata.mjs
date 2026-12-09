// Sonda rápida: tData resuelve genéricos y no registra propios; '@@' idem.
import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.i18n, { timeout: 20000 });
const r = await page.evaluate(() => {
  const I = PCF.i18n, out = {};
  I.setLang('it');
  I.missing.clear();
  out.copaIt = I.tData('Copa del Rey');          // genérico con fila -> debe traducir
  out.ligaIt = I.tData('La Liga');               // propio sin fila -> igual, sin deuda
  out.primeraIt = I.tData('Primera división');
  out.shortUefa = I.tData('UEFA');
  out.missingTrasData = [...I.missing];
  // el mecanismo '@@' en parámetros de plantilla
  out.plantilla = I.t('Premio: campeón de la {comp}', { comp: '@@La Liga' });
  out.plantillaGenerica = I.t('Premio: campeón de la {comp}', { comp: '@@Copa del Rey' });
  out.missingTrasParams = [...I.missing];
  // control: t() normal SÍ registra una clave de interfaz ausente
  I.t('Clave inventada de prueba');
  out.missingTrasControl = [...I.missing];
  // y en español todo queda igual
  I.setLang('es');
  out.copaEs = I.tData('Copa del Rey');
  out.ligaEs = I.tData('La Liga');
  I.setLang('it');
  return out;
});
console.log(JSON.stringify(r, null, 1));
const ok =
  r.copaIt === 'Coppa del Re' &&
  r.ligaIt === 'La Liga' &&
  r.primeraIt === 'Primera División' &&
  r.missingTrasData.length === 0 &&
  r.plantilla.includes('La Liga') &&
  r.plantillaGenerica.includes('Coppa del Re') &&
  r.missingTrasParams.length === 0 &&
  r.missingTrasControl.includes('Clave inventada de prueba') &&
  r.copaEs === 'Copa del Rey' && r.ligaEs === 'La Liga';
console.log(ok ? 'SONDA TDATA OK' : 'SONDA TDATA FALLA');
await browser.close();
process.exit(ok ? 0 : 1);
