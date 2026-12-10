/* Verificación end-to-end de la ALINEACIÓN con CONVOCATORIA DE 18:
   launcher → setup → teamsel 2000/01 → Real Madrid → Alineación.
   Comprueba: la pantalla propia dentro del stage (no modal), 18 convocados
   por defecto con el once dentro, las secciones CONVOCADOS/NO CONVOCADOS,
   el panel de MEDIA EQUIPO con las 6 categorías, meter/sacar respetando el
   tope dinámico (L.MAX_CONV, hoy 20) y el mínimo de sanos, que un NO convocado no puede entrar en
   el once, que desconvocar a un titular repara su slot con otro convocado,
   que un lesionado no se puede convocar pero sí ocupa sitio hasta sacarlo,
   la convocatoria/alineación automáticas, que los relevos de repairXI salen
   de la convocatoria, el retorno a la previa del partido al cerrar y la
   persistencia tras recarga.
   Uso: node tools/visual/smoke-alineacion.mjs [url] */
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
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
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
  booted: PCF.packboot.booted(), season: PCF.DATA.season,
  squad: PCF.league.state.squad.length,
  conv: (PCF.league.state.squad18 || []).length,
  xi: PCF.league.state.xi.length,
  maxConv: PCF.league.MAX_CONV,
}));
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
const MAXC = boot.maxConv || 18;
check(boot.conv === MAXC, `convocatoria inicial ${boot.conv} != ${MAXC}`);

/* --- abrir ALINEACIÓN: pantalla propia dentro del stage, no modal --- */
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(1100);
const frame = await page.evaluate(() => {
  const scr = document.querySelector('#screen');
  const modal = document.querySelector('#modal');
  const ali = document.querySelector('.ali');
  const dentro = ali ? !!ali.closest('#screen') : false;
  const stage = ali ? !!ali.closest('#stage') : false;
  return {
    screenVisible: scr && !scr.hidden, modalHidden: modal && modal.hidden,
    ali: !!ali, dentro, stage,
    title: (document.querySelector('#scr-title') || {}).textContent || '',
  };
});
console.log('=== MARCO DE LA PANTALLA ===');
console.log(JSON.stringify(frame, null, 1));
check(frame.screenVisible, 'la capa #screen no se abrió');
check(frame.modalHidden, 'alineación sigue abriéndose como modal');
check(frame.ali && frame.dentro && frame.stage, 'la pantalla no vive dentro de #screen/#stage');

/* --- estado inicial: secciones, once dentro de la convocatoria, media equipo --- */
const ini = await page.evaluate(() => {
  const s = PCF.league.state;
  const conv = new Set(s.squad18);
  return {
    sepIn: [...document.querySelectorAll('.ali__sep--in')].length,
    sepOut: [...document.querySelectorAll('.ali__sep--out')].length,
    filas: document.querySelectorAll('.ali__table tbody tr[data-action="tac-player"]').length,
    botonesConv: document.querySelectorAll('.ali__convbtn').length,
    xiEnConv: s.xi.every((id) => conv.has(id)),
    medRows: document.querySelectorAll('.ali__medrow').length,
    medHead: (document.querySelector('.ali__mediahead b') || {}).textContent || '',
    countTxt: (document.querySelector('.ali__count b') || {}).textContent || '',
    minis: document.querySelectorAll('.ali__systems .fmini').length,
    slots: document.querySelectorAll('.ali__pitch .slot').length,
    squadTotal: s.squad.length,
  };
});
console.log('=== ESTADO INICIAL DE LA PANTALLA ===');
console.log(JSON.stringify(ini, null, 1));
check(ini.sepIn === 1 && ini.sepOut === 1, 'faltan las secciones CONVOCADOS / NO CONVOCADOS');
check(ini.filas === ini.squadTotal, `filas ${ini.filas} != plantilla ${ini.squadTotal}`);
check(ini.botonesConv === ini.squadTotal, 'no todas las filas tienen botón de convocatoria');
check(ini.xiEnConv, 'el once inicial no está dentro de la convocatoria');
check(ini.medRows === 6, `categorías de media equipo ${ini.medRows} != 6`);
check(Number(ini.medHead) >= 60 && Number(ini.medHead) <= 99, `media equipo fuera de rango: ${ini.medHead}`);
check(ini.countTxt === `${MAXC}/${MAXC}`, `contador inicial ${ini.countTxt} != ${MAXC}/${MAXC}`);
check(ini.minis >= 10 && ini.slots === 11, 'el minicampo o los sistemas no se pintaron');
await page.screenshot({ path: `${outDir}/alineacion-general.png` });

/* --- sacar a un suplente convocado: 18 → 17, y volver a meterlo: 17 → 18 --- */
const victima = await page.evaluate(() => {
  const s = PCF.league.state;
  const xi = new Set(s.xi);
  const p = s.squad.find((q) => s.squad18.includes(q.id) && !xi.has(q.id) && !q.injured);
  return p ? { id: p.id, name: p.short } : null;
});
check(!!victima, 'no hay suplente convocado para la prueba');
await page.locator(`button[data-action="conv-toggle"][data-arg="${victima.id}"]`).first().click();
await page.waitForTimeout(600);
const trasSacar = await page.evaluate((id) => ({
  n: PCF.league.state.squad18.length, dentro: PCF.league.state.squad18.includes(id),
  countTxt: (document.querySelector('.ali__count b') || {}).textContent || '',
}), victima.id);
console.log(`=== TRAS SACAR A ${victima.name} ===`);
console.log(JSON.stringify(trasSacar, null, 1));
check(trasSacar.n === MAXC - 1 && !trasSacar.dentro, `sacar no funcionó (${trasSacar.n}, dentro=${trasSacar.dentro})`);
check(trasSacar.countTxt === `${MAXC - 1}/${MAXC}`, `contador tras sacar ${trasSacar.countTxt} != ${MAXC - 1}/${MAXC}`);

/* --- con 17 hay hueco: cualquier no convocado sano sí puede entrar --- */
await page.locator(`button[data-action="conv-toggle"][data-arg="${victima.id}"]`).first().click();
await page.waitForTimeout(600);
const trasMeter = await page.evaluate((id) => ({
  n: PCF.league.state.squad18.length, dentro: PCF.league.state.squad18.includes(id),
}), victima.id);
check(trasMeter.n === MAXC && trasMeter.dentro, `meter de nuevo no funcionó (${trasMeter.n})`);

/* --- el tope de 18 manda: convocar a otro con la lista llena se rechaza --- */
const fuera = await page.evaluate(() => {
  const s = PCF.league.state;
  const p = s.squad.find((q) => !s.squad18.includes(q.id) && !q.injured);
  return p ? { id: p.id, name: p.short } : null;
});
check(!!fuera, 'no hay jugador fuera de la convocatoria para probar el tope');
await page.locator(`button[data-action="conv-toggle"][data-arg="${fuera.id}"]`).first().click();
await page.waitForTimeout(600);
const tope = await page.evaluate((id) => ({
  n: PCF.league.state.squad18.length, dentro: PCF.league.state.squad18.includes(id),
  toast: (document.querySelector('#toast .toast__text') || {}).textContent || '',
  toastVisible: !document.querySelector('#toast').hidden,
}), fuera.id);
console.log(`=== TOPE CON ${fuera.name} ===`);
console.log(JSON.stringify(tope, null, 1));
check(tope.n === MAXC && !tope.dentro, `el tope de ${MAXC} no se respetó`);
check(tope.toastVisible && /completa|saca/i.test(tope.toast), `no salió el aviso de convocatoria llena (${tope.toast})`);
await page.screenshot({ path: `${outDir}/alineacion-tope.png` });

/* --- un NO convocado no puede entrar en el once por la interfaz --- */
const xiAntes = await page.evaluate(() => PCF.league.state.xi.slice());
await page.locator(`tr[data-action="tac-player"][data-arg="${fuera.id}"]`).first().click();
await page.waitForTimeout(500);
await page.locator('.ali__pitch .slot').nth(5).click();
await page.waitForTimeout(500);
const noEntra = await page.evaluate((id) => ({
  xi: PCF.league.state.xi.slice(),
  esta: PCF.league.state.xi.includes(id),
}), fuera.id);
check(!noEntra.esta && JSON.stringify(noEntra.xi) === JSON.stringify(xiAntes),
  `el no convocado entró en el once o el once se movió (${fuera.name})`);
console.log(`no convocado fuera del once: OK (${fuera.name})`);

/* --- desconvocar a un TITULAR repara su slot con otro convocado --- */
const titular = await page.evaluate(() => {
  const s = PCF.league.state;
  const id = s.xi.find((x) => {
    const p = s.squad.find((q) => q.id === x);
    return p && !p.injured && p.pos !== 'POR';
  });
  const p = s.squad.find((q) => q.id === id);
  return { id, name: p ? p.short : '' };
});
await page.locator(`button[data-action="conv-toggle"][data-arg="${titular.id}"]`).first().click();
await page.waitForTimeout(600);
const trasTitular = await page.evaluate((id) => {
  const s = PCF.league.state;
  const conv = new Set(s.squad18);
  return {
    n: s.squad18.length,
    fueraDeConv: !conv.has(id),
    fueraDeXi: !s.xi.includes(id),
    xiOk: s.xi.every((x) => conv.has(x)),
    xiLen: s.xi.filter(Boolean).length,
  };
}, titular.id);
console.log(`=== TRAS DESCONVOCAR AL TITULAR ${titular.name} ===`);
console.log(JSON.stringify(trasTitular, null, 1));
check(trasTitular.fueraDeConv && trasTitular.fueraDeXi, 'el titular desconvocado no salió del once');
check(trasTitular.xiOk && trasTitular.xiLen === 11, 'el slot no se reparó con otro convocado');
/* rehacer: volver a convocarlo para el resto de pruebas */
await page.locator(`button[data-action="conv-toggle"][data-arg="${titular.id}"]`).first().click();
await page.waitForTimeout(500);

/* --- lesionado: no se puede convocar; el convocado lesionado ocupa sitio --- */
const lesTest = await page.evaluate(() => {
  const s = PCF.league.state;
  const xi = new Set(s.xi);
  const noConv = s.squad.find((q) => !s.squad18.includes(q.id) && !q.injured);
  const siConv = s.squad.find((q) => s.squad18.includes(q.id) && !xi.has(q.id) && !q.injured);
  noConv.injured = 2;
  siConv.injured = 2;
  return { noConv: { id: noConv.id, name: noConv.short }, siConv: { id: siConv.id, name: siConv.short }, n: s.squad18.length };
});
/* refrescar la pantalla cerrando y abriendo (los datos cambiaron por fuera) */
await page.locator('[data-action="close-screen"]').first().click();
await page.waitForTimeout(900);
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(1000);
const lesiones = await page.evaluate((ids) => {
  const s = PCF.league.state;
  const btnNo = document.querySelector(`button[data-action="conv-toggle"][data-arg="${ids.noConv}"]`);
  const btnSi = document.querySelector(`button[data-action="conv-toggle"][data-arg="${ids.siConv}"]`);
  return {
    noConvDisabled: btnNo ? btnNo.disabled : null,
    rNoConv: PCF.league.toggleConvocado(ids.noConv),
    siSigueDentro: s.squad18.includes(ids.siConv),
    n: s.squad18.length,
    btnSiDeshabilitado: btnSi ? btnSi.disabled : null,
  };
}, { noConv: lesTest.noConv.id, siConv: lesTest.siConv.id });
console.log('=== LESIONADOS ===');
console.log(JSON.stringify({ ...lesiones, n0: lesTest.n }, null, 1));
check(lesiones.noConvDisabled === true, 'el + de un lesionado no convocado no está deshabilitado');
check(lesiones.rNoConv === 'lesionado', `convocar lesionado no devuelve 'lesionado' (${lesiones.rNoConv})`);
check(lesiones.siSigueDentro && lesiones.n === lesTest.n, 'el convocado lesionado no ocupa su sitio');
check(lesiones.btnSiDeshabilitado === false, 'el − de un convocado lesionado debería estar activo (se puede sacar)');
/* sacar al convocado lesionado libera el sitio */
const libera = await page.evaluate((id) => {
  const antes = PCF.league.state.squad18.length;
  const r = PCF.league.toggleConvocado(id);
  return { r, antes, despues: PCF.league.state.squad18.length };
}, lesTest.siConv.id);
check(libera.r === true && libera.despues === libera.antes - 1, 'sacar a un convocado lesionado no libera el sitio');
console.log(`convocado lesionado desconvocado: ${lesTest.siConv.name} (${libera.antes} → ${libera.despues})`);
await page.evaluate((ids) => {
  PCF.league.state.squad.forEach((p) => { if (ids.includes(p.id)) p.injured = 0; });
}, [lesTest.noConv.id, lesTest.siConv.id]);

/* --- convocatoria automática: 18, dos porteros mínimo, once dentro --- */
await page.locator('[data-action="conv-auto"]').first().click();
await page.waitForTimeout(700);
const auto = await page.evaluate(() => {
  const s = PCF.league.state;
  const conv = new Set(s.squad18);
  const porters = s.squad.filter((p) => conv.has(p.id) && p.pos === 'POR').length;
  return {
    n: s.squad18.length, porters,
    xiOk: s.xi.every((x) => conv.has(x)),
    sanos: s.squad.filter((p) => conv.has(p.id) && !p.injured).length,
  };
});
console.log('=== CONVOCATORIA AUTOMÁTICA ===');
console.log(JSON.stringify(auto, null, 1));
check(auto.n === MAXC, `convocatoria automática con ${auto.n} != ${MAXC}`);
check(auto.porters >= 2, `convocatoria automática con ${auto.porters} porteros < 2`);
check(auto.xiOk, 'el once no quedó dentro de la convocatoria automática');
check(auto.sanos >= 14, 'la automática dejó demasiados lesionados dentro');

/* --- alerta de menos de once sanos: el lateral compacto sigue sin scroll
   propio ni desborde de página. La regla visual del proyecto es scroll
   único (la tabla); este es el peor caso de la columna porque añade la
   nota roja .ali__warn bajo el selector de sistemas. */
const alertaSetup = await page.evaluate(() => {
  const s = PCF.league.state;
  const conv = new Set(s.squad18);
  const tocados = [];
  for (const p of s.squad) {
    const fit = s.squad.filter((q) => conv.has(q.id) && !q.injured).length;
    if (fit <= 10) break;
    if (!conv.has(p.id) || p.injured || p.pos === 'POR') continue;
    p.injured = 2;
    tocados.push(p.id);
  }
  return {
    tocados,
    fit: s.squad.filter((q) => conv.has(q.id) && !q.injured).length,
  };
});
check(alertaSetup.fit <= 10, `no se pudo sembrar la alerta de sanos (${alertaSetup.fit})`);
/* se mide en alemán: es la lengua que históricamente estira esta familia
   (smoke-i18n-familia) y por tanto el peor caso razonable del lateral. */
await page.evaluate(() => PCF.i18n.setLang('de'));
await page.locator('[data-action="close-screen"]').first().click();
await page.waitForTimeout(800);
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(900);
const alertaMedida = await page.evaluate(() => {
  const body = document.querySelector('.scr__body');
  const side = document.querySelector('.ali__side');
  return {
    warn: !!document.querySelector('.ali__warn'),
    pantalla: body ? body.scrollHeight - body.clientHeight : 999,
    lateral: side ? side.scrollHeight - side.clientHeight : 999,
    overflowY: side ? getComputedStyle(side).overflowY : 'missing',
    altoLateral: side ? Math.round(side.getBoundingClientRect().height) : 0,
  };
});
console.log('=== ALERTA <11 SANOS / SCROLL ÚNICO (de) ===');
console.log(JSON.stringify(alertaMedida, null, 1));
check(alertaMedida.warn, 'no aparece la alerta roja con menos de once sanos');
check(alertaMedida.pantalla <= 0, `con la alerta la pantalla scrollea como página (${alertaMedida.pantalla}px)`);
check(alertaMedida.lateral <= 0, `con la alerta el lateral rebose ${alertaMedida.lateral}px (scroll único roto)`);
check(!['auto', 'scroll'].includes(alertaMedida.overflowY), `el lateral vuelve a tener scroll propio (overflow-y: ${alertaMedida.overflowY})`);
await page.screenshot({ path: `${outDir}/alineacion-alerta-scroll.png` });
await page.evaluate((ids) => {
  PCF.league.state.squad.forEach((p) => { if (ids.includes(p.id)) p.injured = 0; });
  PCF.i18n.setLang('es');
}, alertaSetup.tocados);
await page.locator('[data-action="conv-auto"]').first().click();
await page.waitForTimeout(600);

/* --- mínimo de sanos: no se puede vaciar por debajo de 14 sanos --- */
const minimo = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const xi = new Set(s.xi);
  let intentos = 0, rechazo = null;
  /* vaciar suplentes sanos hasta el rechazo (los titulares se repararían,
     así que solo sacamos no-titulares y reponemos al final) */
  const sacados = [];
  for (const q of s.squad.slice()) {
    if (!s.squad18.includes(q.id) || xi.has(q.id) || q.injured) continue;
    const fit = s.squad.filter((p) => s.squad18.includes(p.id) && !p.injured).length;
    const r = L.toggleConvocado(q.id);
    intentos++;
    if (r === 'minimo') { rechazo = { fit, name: q.short }; break; }
    if (r === true) sacados.push(q.id);
    if (sacados.length > 8) break;
  }
  const fitFinal = s.squad.filter((p) => s.squad18.includes(p.id) && !p.injured).length;
  sacados.forEach((id) => { if (!s.squad18.includes(id) && s.squad18.length < L.MAX_CONV) s.squad18.push(id); });
  return { rechazo, fitFinal, restaurados: s.squad18.length };
});
console.log('=== MÍNIMO DE SANOS ===');
console.log(JSON.stringify(minimo, null, 1));
check(!!minimo.rechazo, 'no se alcanzó el rechazo por mínimo de sanos');
check(minimo.rechazo && minimo.rechazo.fit === 14, `el rechazo llegó con ${minimo.rechazo && minimo.rechazo.fit} sanos != 14`);

/* --- repairXI tira de la convocatoria: lesionar a un titular y jugar --- */
await page.locator('[data-action="close-screen"]').first().click();
await page.waitForTimeout(900);
const injSetup = await page.evaluate(() => {
  const s = PCF.league.state;
  const id = s.xi.find((x) => {
    const p = s.squad.find((q) => q.id === x);
    return p && p.pos !== 'POR' && !p.injured;
  });
  const p = s.squad.find((q) => q.id === id);
  p.injured = 2; /* playLiga descuenta 1 antes de reparar: llega lesionado */
  return { id, name: p.short };
});
console.log(`lesionado para el partido: ${injSetup.name}`);
await page.locator('#btn-play').first().click();
await page.waitForTimeout(1500);
const quick = page.locator('button:has-text("Resultado rápido")').first();
if (await quick.count()) await quick.click();
await page.waitForTimeout(5000);
const postMatch = await page.evaluate((id) => {
  const s = PCF.league.state;
  const conv = new Set(s.squad18);
  return {
    jugado: Object.keys(s.played).length,
    lesionadoFuera: !s.xi.includes(id),
    xiOk: s.xi.every((x) => conv.has(x)),
    xiLen: s.xi.filter(Boolean).length,
    marcador: s.lastMatch ? `${s.lastMatch.hg}-${s.lastMatch.ag}` : null,
  };
}, injSetup.id);
console.log('=== TRAS EL PARTIDO ===');
console.log(JSON.stringify(postMatch, null, 1));
check(postMatch.jugado >= 1, 'no se jugó el partido');
check(postMatch.xiLen === 11, 'el once no quedó completo tras el partido');
check(postMatch.xiOk, 'repairXI metió a alguien fuera de la convocatoria');
await page.screenshot({ path: `${outDir}/alineacion-tras-partido.png` });

/* --- retorno a la previa: abrir alineación desde el modal del partido --- */
await page.locator('[data-action="close"]').first().click().catch(() => {});
await page.waitForTimeout(700);
const retorno = await page.evaluate(async () => {
  return { ev: PCF.league.state.ev, over: PCF.league.over };
});
if (!retorno.over) {
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(1400);
  const previaAbierta = await page.evaluate(() => !document.querySelector('#modal').hidden);
  check(previaAbierta, 'la previa del partido no se abrió');
  await page.locator('#modal [data-open="alineacion"]').first().click();
  await page.waitForTimeout(1000);
  const enAli = await page.evaluate(() => ({
    scr: !document.querySelector('#screen').hidden,
    modal: !document.querySelector('#modal').hidden,
  }));
  check(enAli.scr && !enAli.modal, '«Revisar alineación» no abrió la pantalla sobre la previa');
  await page.locator('[data-action="close-screen"]').first().click();
  await page.waitForTimeout(1100);
  const volvio = await page.evaluate(() => ({
    modal: !document.querySelector('#modal').hidden,
    scr: !document.querySelector('#screen').hidden,
    titulo: (document.querySelector('#modal-title') || {}).textContent || '',
  }));
  console.log('=== RETORNO A LA PREVIA ===');
  console.log(JSON.stringify(volvio, null, 1));
  check(volvio.modal && !volvio.scr, 'al cerrar alineación no se volvió a la previa del partido');
  await page.locator('[data-action="close"]').first().click().catch(() => {});
  await page.waitForTimeout(600);
}

/* --- persistencia: la convocatoria sobrevive a la recarga --- */
const antes = await page.evaluate(() => {
  /* personalizar: sacar a dos suplentes para que la lista no sea la de fábrica */
  const s = PCF.league.state;
  const xi = new Set(s.xi);
  let quitados = 0;
  for (const q of s.squad) {
    if (quitados >= 2) break;
    if (!s.squad18.includes(q.id) || xi.has(q.id) || q.injured) continue;
    if (PCF.league.toggleConvocado(q.id) === true) quitados++;
  }
  PCF.league.save();
  return { conv: s.squad18.slice(), n: s.squad18.length };
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const pers = await page.evaluate(() => ({
  conv: (PCF.league.state.squad18 || []).slice(),
  xi: PCF.league.state.xi.slice(),
}));
console.log('=== PERSISTENCIA ===');
console.log(JSON.stringify({ antes: antes.n, despues: pers.conv.length }, null, 1));
check(JSON.stringify(pers.conv) === JSON.stringify(antes.conv), 'la convocatoria no persistió tras recargar');

console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ' + f)); }
if (!errors.length && !fails.length) console.log('TODO EN VERDE — convocatoria correcta (tope ' + MAXC + ')');
await browser.close();
process.exit(errors.length || fails.length ? 1 : 0);
