/* Verificación end-to-end del FILIAL (mundo vivo, ladrillo 2):
   launcher → setup → teamsel 2000/01 → Real Madrid → despacho →
   FILIAL abierto → subir una perla → plantilla con el juvenil →
   forzarlo al once y jugar un partido → grabar y recargar (persistencia).
   Capturas en artifacts/visual/filial-*.png. Sale con código 1 si hay errores.
   Uso: node tools/visual/smoke-filial.mjs [url] */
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
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
// el selector de temporada vive en un panel plegable: abrirlo primero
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

/* --- arranque: la cantera llega en el payload --- */
const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(),
  season: PCF.DATA.season,
  youth: (PCF.DATA.youth || []).map((y) => `${y.name} (${y.pos}, ${y.age} años, pot ${y.potential})`),
}));
console.log('=== CANTERA EN EL ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.youth.length > 0, 'la cantera del payload está vacía');

/* --- abrir la ventana FILIAL desde PLANTILLA (ya no hay fila en el menú) --- */
await page.locator('[data-open="plantilla"]').first().click();
await page.waitForTimeout(900);
const row = page.locator('[data-open="filial"]').first();
check(await row.count() > 0, 'no existe el acceso FILIAL dentro de plantilla');
check((await page.locator('.menu [data-open="filial"]').count()) === 0, 'la fila FILIAL sigue en el menú del desk y no debería');
if (await row.count()) {
  await row.click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${outDir}/filial-ventana.png` });
  const modal = await page.evaluate(() => ({
    title: document.getElementById('modal-title')?.textContent,
    items: document.querySelectorAll('#modal-body .item').length,
    buttons: document.querySelectorAll('[data-action="promote"]').length,
    texto: document.getElementById('modal-body')?.textContent.slice(0, 300),
  }));
  console.log('=== VENTANA FILIAL ===');
  console.log(JSON.stringify(modal, null, 1));
  check(modal.buttons === boot.youth.length, `botones de subir (${modal.buttons}) != juveniles (${boot.youth.length})`);

  /* --- subir al primer equipo --- */
  if (modal.buttons) {
    await page.locator('[data-action="promote"]').first().click();
    await page.waitForTimeout(900);
    const tras = await page.evaluate(() => {
      const s = PCF.league.state;
      const j = s.squad.find((p) => p.youth);
      return {
        enPlantilla: j ? `${j.num} ${j.name} (${j.pos}, med ${j.med})` : null,
        edad: j ? j.age : null,
        quedanEnFilial: document.querySelectorAll('[data-action="promote"]').length,
        noticia: s.news.find((n) => n.cat === 'Cantera')?.key || null,
      };
    });
    console.log('=== TRAS SUBIR ===');
    console.log(JSON.stringify(tras, null, 1));
    check(tras.enPlantilla, 'el juvenil no aparece en la plantilla del estado');
    check(tras.quedanEnFilial === boot.youth.length - 1, 'el juvenil no desapareció de la lista del filial');
    check(tras.noticia, 'no se generó noticia de cantera');

    /* --- plantilla con el juvenil --- */
    await page.locator('[data-action="close"], #modal-close').first().click().catch(() => {});
    await page.waitForTimeout(600);
    await page.locator('[data-open="plantilla"]').first().click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${outDir}/filial-plantilla.png` });

    /* --- forzarlo al once y jugar un partido --- */
    const xi = await page.evaluate(() => {
      const s = PCF.league.state;
      const j = s.squad.find((p) => p.youth);
      if (!j) return null;
      // buscar el primer slot de su demarcación (o cualquiera no portero)
      const slots = PCF.DATA.formations[s.formation];
      let idx = slots.findIndex((sl) => sl.pos === j.pos);
      if (idx < 0) idx = slots.findIndex((sl) => sl.pos !== 'POR');
      s.xi[idx] = j.id;
      return { slot: idx, jugador: j.name };
    });
    check(xi, 'no se pudo meter al juvenil en el once');
    await page.locator('[data-action="close"], #modal-close').first().click().catch(() => {});
    await page.waitForTimeout(500);
    await page.locator('#btn-play').first().click();
    await page.waitForTimeout(1500);
    const quick = page.locator('button:has-text("Resultado rápido")').first();
    if (await quick.count()) await quick.click();
    await page.waitForTimeout(5000);
    await page.screenshot({ path: `${outDir}/filial-partido.png` });
    const match = await page.evaluate(() => {
      const s = PCF.league.state;
      const j = s.squad.find((p) => p.youth);
      return {
        jugado: Object.keys(s.played).length,
        marcador: s.lastMatch ? `${s.lastMatch.hg}-${s.lastMatch.ag}` : null,
        xiContieneJuvenil: s.lastMatch ? s.xi.includes(j && j.id) : false,
      };
    });
    console.log('=== PARTIDO CON EL JUVENIL ===');
    console.log(JSON.stringify(match, null, 1));
    check(match.jugado >= 1, 'no se jugó el partido');

    /* --- persistencia: grabar y recargar --- */
    await page.evaluate(() => PCF.league.save());
    await page.reload({ waitUntil: 'networkidle', timeout: 20000 });
    await page.waitForTimeout(1500);
    const pers = await page.evaluate(() => {
      const s = PCF.league.state;
      return { sigueEnPlantilla: s.squad.some((p) => p.youth), jugados: Object.keys(s.played).length };
    });
    console.log('=== TRAS RECARGAR ===');
    console.log(JSON.stringify(pers, null, 1));
    check(pers.sigueEnPlantilla, 'el juvenil no sobrevive a la recarga (persistencia rota)');
    check(pers.jugados >= 1, 'el avance de temporada no sobrevive a la recarga');
  }
}

console.log('=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 8).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS FUNCIONALES (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
