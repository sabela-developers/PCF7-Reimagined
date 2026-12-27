/* Verificación end-to-end de la GRABACIÓN REAL (ladrillo 2026-12-11):

   · la partida recién creada no tiene nada que perder: salir NO abre aviso
     y va directo al launcher; reentrar por la vía real (manager → SEGUIR
     → teamsel con la misma selección) devuelve al despacho con el estado
     en memoria;
   · jugar ensucia la huella y el aviso de salida se abre con la frase
     honesta de la rama sin grabación (NUNCA la palabra «provisional»);
   · «Salir sin grabar» descarta DE VERDAD el progreso: reentrar muestra
     la partida revertida (sin grabación previa: temporada recién creada);
   · grabar por la interfaz limpia la huella; mutaciones profundas de
     partida real (fichaje, promoción de cantera, flecha pro de desmarque
     por slot de verdad, entrada cara, presión) + grabar + RECARGAR: el estado
     se restaura COMPLETO y la normalización no ensucia la huella;
   · la rama con partida grabada muestra su propia frase; «Grabar y salir»
     deja todo grabado y limpio; leer el diario y navegar la cabecera no
     ensucian; y un segundo «Salir sin grabar» con grabación existente
     revierte a la última grabación, no a cero.
   Capturas en artifacts/visual/grabacion-*.png.
   Uso: node tools/visual/smoke-grabacion.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { cargarLiga, grabarEnHueco } from './lib-saveflow.mjs';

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
const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });
const check = (cond, msg) => { console.log((cond ? ' PASS ' : ' FAIL ') + msg); if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* --- arranque Real Madrid 2000/01 por la interfaz --- */
async function arranqueMadrid() {
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(2000);
  const ypanel = page.locator('[data-ts="ypanel"]').first();
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
  const yr = page.locator('[data-ts="year:2000/2001"]').first();
  if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
  let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
  if (!(await club.count())) club = page.locator('.ts-club').first();
  await club.click();
  await page.waitForTimeout(500);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(7000);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForSelector('.pb-busy', { state: 'detached', timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(900);
}
await arranqueMadrid();

/* Reentrada al despacho desde el launcher por la vía real de teamsel con
   la misma selección (sin recarga: sameGame conserva el estado en memoria). */
async function reentrarPorTeamsel() {
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(2000);
  const ypanel = page.locator('[data-ts="ypanel"]').first();
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
  const yr = page.locator('[data-ts="year:2000/2001"]').first();
  if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
  let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
  if (await club.count()) { await club.click(); await page.waitForTimeout(500); }
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(2500);
}

const estadoEnMemoria = () => page.evaluate(() => ({
  ev: PCF.league.state.ev,
  resultados: PCF.league.state.results.length,
  dirty: PCF.league.unsavedProgress(),
  launcherVisible: !!document.querySelector('#launcher') && !document.querySelector('#launcher').hidden,
  modalAbierto: !!document.querySelector('#modal') && !document.querySelector('#modal').hidden
}));

/* --- 1. recién creada: salir es directo y reentrar conserva el estado --- */
const f0 = await page.evaluate(() => ({
  dirty: PCF.league.unsavedProgress(),
  hasSave: PCF.league.hasSave()
}));
check(f0.dirty === false, `la partida recién creada arranca limpia (dirty=${f0.dirty})`);
check(f0.hasSave === false, 'aún no existe grabación en esta partida');

await page.locator('[data-open="abandonar"]').first().click();
await page.waitForTimeout(1300);
const d0 = await estadoEnMemoria();
check(!d0.modalAbierto && d0.launcherVisible, 'sin progreso la salida NO abre aviso: va directa al launcher');
await page.screenshot({ path: `${outDir}/grabacion-salida-directa.png` });

await reentrarPorTeamsel();
const r0 = await estadoEnMemoria();
check(!r0.launcherVisible, 'la reentrada por teamsel devuelve al despacho');
check(r0.ev === 0 && r0.dirty === false, `el estado en memoria sobrevive a la ida y vuelta (ev=${r0.ev}, dirty=${r0.dirty})`);

/* --- 2. jugar dos eventos ensucia; el aviso muestra la rama sin grabación --- */
await page.evaluate(() => { PCF.league.playNext(); PCF.league.playNext(); });
const f1 = await page.evaluate(() => ({ dirty: PCF.league.unsavedProgress(), ev: PCF.league.state.ev }));
check(f1.dirty === true && f1.ev === 2, `tras 2 eventos hay progreso sin grabar (dirty=${f1.dirty}, ev=${f1.ev})`);

await page.locator('[data-open="abandonar"]').first().click();
await page.waitForTimeout(900);
const aviso1 = await page.evaluate(() => ({
  abierto: document.querySelector('#modal') && !document.querySelector('#modal').hidden,
  txt: document.querySelector('#modal-body')?.innerText || '',
  botones: [...document.querySelectorAll('#modal-body .confirm__actions .btn')].map(b => b.textContent.trim())
}));
check(aviso1.abierto, 'con progreso sin grabar el aviso SÍ se abre');
check(aviso1.txt.includes('No hay ninguna partida grabada'), 'la rama sin grabación muestra su frase honesta');
check(!/provisional/i.test(aviso1.txt), 'el texto ya NO habla de grabación provisional');
check(aviso1.botones.some(b => b === 'Salir sin grabar'), 'el botón de confirmar es «Salir sin grabar»');
check(!aviso1.botones.some(b => b === 'Volver al menú principal de todas formas'), 'ya no está el botón viejo «de todas formas»');
await page.screenshot({ path: `${outDir}/grabacion-aviso-sin-save.png` });

/* --- 3. «Salir sin grabar» sin grabación previa: revierte a temporada nueva --- */
await page.locator('#modal [data-action="to-launcher"]').first().click();
await page.waitForTimeout(1300);
const d1 = await estadoEnMemoria();
check(d1.launcherVisible, '«Salir sin grabar» lleva al launcher');
check(d1.ev === 0 && d1.dirty === false, `el progreso quedó descartado de verdad (ev=${d1.ev}, dirty=${d1.dirty})`);
await reentrarPorTeamsel();
const r1 = await estadoEnMemoria();
check(r1.ev === 0, `reentrar confirma la reversión: la temporada vuelve al principio (ev=${r1.ev})`);

/* --- 4. partida real con mutaciones profundas + grabar por la interfaz --- */
await page.evaluate(() => { PCF.league.playNext(); PCF.league.playNext(); });
await grabarEnHueco(page, '.tool--save');
const f2 = await page.evaluate(() => ({ dirty: PCF.league.unsavedProgress(), hasSave: PCF.league.hasSave() }));
check(f2.hasSave === true, 'la grabación por la interfaz escribe la partida');
check(f2.dirty === false, 'tras grabar no hay progreso sin grabar');

const mut = await page.evaluate(() => {
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const out = {};
  const vis = L.visibleTransfers().filter(tr => !s.signed.includes(tr.id) && tr.scout !== 'inferior');
  /* Desde el slice 15 la entrada puede no querer venir: la persistencia
     que aquí se mide es la del fichaje ACEPTADO — barrido contra la misma
     gramática determinista que consume sign(). */
  const REP = PCF.evolution && PCF.evolution.reputation;
  const seasonYear = parseInt(D.season, 10) || 2000;
  const rep = L.reputationInfo ? L.reputationInfo().rep : 60;
  const acepta = x => {
    if (!REP || typeof x.repOrigen !== 'number' || !isFinite(x.repOrigen)) return true;
    return REP.signRoll(x.id, seasonYear) < REP.signPct(rep, x.repOrigen, x.med);
  };
  const elegido = vis.find(tr => tr.price <= s.budget && tr.price <= s.money && acepta(tr));
  if (elegido) out.fichaje = { id: elegido.id, name: elegido.name, ok: L.sign(elegido.id) === true };
  const y = (D.youth || [])[0];
  if (y) out.promocion = { id: y.id, name: y.name, ok: L.promote(y.id) };
  /* flecha pro de verdad (trasplante 3c paso 4: el modelo viejo murió —
     la sonda de persistencia profunda es ahora un desmarque del dibujo) */
  const pro = s.tactics.pro;
  if (pro && pro.slots && pro.slots[0]) {
    const sl0 = pro.slots[0];
    sl0.arrows = (sl0.arrows || []).filter(a => a.slot !== 7);
    sl0.arrows.push({ slot: 7, type: 'arrow_run', toX: 0.7, toY: 0.25 });
    out.vector = { slot: 7, arrows: JSON.stringify(sl0.arrows) };
  }
  s.tactics.pressure = 4;
  s.ticket = 4200;
  /* Multihueco: la mutación se graba en el hueco activo de la carrera —
     L.save() solo escribe la clave legada y pcf7-current seguiría
     apuntando al hueco 1 con el estado pre-mutaciones. */
  L.saveSlot(1, 'Grabación de prueba');
  out.snap = {
    ev: s.ev, money: s.money, budget: Math.round(s.budget * 100) / 100, plantilla: s.squad.length,
    firmados: s.signed.slice(), ticket: s.ticket, pressure: s.tactics.pressure,
    youth: s.squad.filter(p => p.youth).map(p => p.name),
    news: s.news.length, ledger: s.ledger.length,
    lider: Object.entries(s.table).sort((a, b) => b[1].pts - a[1].pts || (b[1].gf - b[1].gc) - (a[1].gf - a[1].gc))[0][0],
    staffCount: s.staff2 ? Object.keys(s.staff2).length : 0
  };
  return out;
});
console.log('  mutaciones:', JSON.stringify({ fichaje: mut.fichaje && mut.fichaje.name, promocion: mut.promocion && mut.promocion.name, vector: mut.vector }));
check(mut.fichaje && mut.fichaje.ok === true, `fichaje real cerrado (${mut.fichaje && mut.fichaje.name})`);
check(mut.promocion && mut.promocion.ok === true, `promoción de cantera real (${mut.promocion && mut.promocion.name})`);
check(mut.vector && mut.vector.arrows && mut.vector.arrows !== '[]', `flecha pro de desmarque guardada en el slot ${mut.vector && mut.vector.slot} (${mut.vector && mut.vector.arrows})`);

/* --- 5. recargar: restauración completa y huella limpia --- */
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1500);

const f3 = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    dirty: PCF.league.unsavedProgress(),
    snap: {
      ev: s.ev, money: s.money, budget: Math.round(s.budget * 100) / 100, plantilla: s.squad.length,
      firmados: s.signed.slice(), ticket: s.ticket, pressure: s.tactics.pressure,
      youth: s.squad.filter(p => p.youth).map(p => p.name),
      news: s.news.length, ledger: s.ledger.length,
      lider: Object.entries(s.table).sort((a, b) => b[1].pts - a[1].pts || (b[1].gf - b[1].gc) - (a[1].gf - a[1].gc))[0][0],
      staffCount: s.staff2 ? Object.keys(s.staff2).length : 0
    },
    arrows: JSON.stringify(s.tactics.pro && s.tactics.pro.slots[0] && s.tactics.pro.slots[0].arrows)
  };
});
const claves = ['ev', 'money', 'plantilla', 'ticket', 'pressure', 'news', 'ledger', 'lider', 'staffCount'];
const malas = claves.filter(k => JSON.stringify(mut.snap[k]) !== JSON.stringify(f3.snap[k]));
check(malas.length === 0, `el estado se restaura completo tras recargar (divergen: ${malas.join(',') || 'ninguna'})`);
check(JSON.stringify(mut.snap.firmados) === JSON.stringify(f3.snap.firmados), 'los fichajes persisten');
check(JSON.stringify(mut.snap.youth) === JSON.stringify(f3.snap.youth) && f3.snap.youth.length > 0, 'el juvenil promovido sigue en la plantilla');
check(f3.arrows === (mut.vector && mut.vector.arrows), `la flecha pro de desmarque persistió (${f3.arrows})`);
check(f3.dirty === false, 'la recarga no ensucia la huella (la normalización no es progreso)');

/* entrar al escritorio por la vía real: launcher → manager → Cargar liga */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
const hayCargar = await page.locator('[data-ps="load"]').count();
check(hayCargar > 0, 'la personalización ofrece «Cargar liga» con partida grabada');
await cargarLiga(page);

/* --- 6. rama con partida grabada + «Grabar y salir» --- */
await page.evaluate(() => PCF.league.playNext());
const f4 = await page.evaluate(() => ({ dirty: PCF.league.unsavedProgress(), ev: PCF.league.state.ev }));
check(f4.dirty === true && f4.ev === mut.snap.ev + 1, `un evento más vuelve a ensuciar (ev=${f4.ev})`);

await page.locator('[data-open="abandonar"]').first().click();
await page.waitForTimeout(900);
const aviso2 = await page.evaluate(() => ({
  abierto: document.querySelector('#modal') && !document.querySelector('#modal').hidden,
  txt: document.querySelector('#modal-body')?.innerText || ''
}));
check(aviso2.abierto, 'con partida grabada y progreso el aviso se abre');
check(aviso2.txt.includes('Hay progreso sin grabar desde la última grabación'), 'la rama con grabación muestra su frase honesta');
check(!/provisional/i.test(aviso2.txt), 'sin rastro de «provisional» en la rama con grabación');
await page.screenshot({ path: `${outDir}/grabacion-aviso-con-save.png` });

await grabarEnHueco(page, '#modal [data-action="save-exit"]');
await page.waitForTimeout(800);
const trasSalir = await estadoEnMemoria();
check(trasSalir.launcherVisible, '«Grabar y salir» vuelve al launcher');
check(trasSalir.dirty === false, '«Grabar y salir» deja la huella limpia');

/* --- 7. reentrar: el último evento quedó grabado; navegar no ensucia --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await cargarLiga(page);
const f5 = await page.evaluate(() => {
  const s = PCF.league.state;
  s.unread = 0; // leer el diario
  return { ev: s.ev, dirty: PCF.league.unsavedProgress() };
});
check(f5.ev === mut.snap.ev + 1, `el evento grabado al salir persistió (ev=${f5.ev})`);
check(f5.dirty === false, 'leer el diario no ensucia la partida');
await page.locator('[data-open="abandonar"]').first().click();
await page.waitForTimeout(1100);
const d2 = await estadoEnMemoria();
check(!d2.modalAbierto && d2.launcherVisible, 'sin progreso nuevo la salida vuelve a ser directa (sin aviso)');

/* --- 8. segundo «Salir sin grabar» con grabación: revierte a la última
        grabación, no a cero --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await cargarLiga(page);
await page.evaluate(() => PCF.league.playNext());
const evAntesDeAbandonar = await page.evaluate(() => PCF.league.state.ev);
await page.locator('[data-open="abandonar"]').first().click();
await page.waitForTimeout(900);
await page.locator('#modal [data-action="to-launcher"]').first().click();
await page.waitForTimeout(1300);
const d3 = await estadoEnMemoria();
check(d3.ev === mut.snap.ev + 1 && d3.ev !== evAntesDeAbandonar,
  `la reversión con grabación vuelve a la última grabación (ev=${d3.ev}, se descartó el evento ${evAntesDeAbandonar})`);
check(d3.dirty === false, 'la partida revertida queda limpia');
await page.screenshot({ path: `${outDir}/grabacion-final.png` });

/* --- cierre --- */
console.log('---');
if (errors.length) { console.log('ERRORES JS:'); errors.slice(0, 8).forEach(e => console.log('  ' + e)); }
check(errors.length === 0, `${errors.length} errores JS en consola`);
console.log(fails.length ? `FALLOS: ${fails.length}` : 'TODO EN VERDE — grabación real verificada end-to-end');
if (fails.length) fails.forEach(f => console.log('  FAIL: ' + f));
await browser.close();
process.exit(fails.length ? 1 : 0);
