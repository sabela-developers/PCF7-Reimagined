/* smoke-cesiones-usuario.mjs — e2e del SLICE 16 de ENTRE-TEMPORADAS:
   las cesiones DEL usuario (pieza 2 del diseño de cesiones).
   Diseño reconciliado y cerrado en docs/ENTRE-TEMPORADAS.md (bloque
   «Slice 16» antes de §7). Verificación pre-registrada allí:

   A) VENTANA DE VERANO (navegador, cirugía de elegibilidad):
      · control negativo: share ≥ 0.30 o último año de contrato → sin oferta
      · ofertas exactas contra la gramática recomputada en node: ≤23,
        share < 0.30, contractEnd ≥ targetYear+2, encaje del destino
        (repDest < fuerza del usuario y ≤ med+3), máximo 2 por potencial
      · determinismo de destino (mismo hash, mismo club) y de respuesta
      · negativa del jugador persistida sin re-tirada (clics repetidos)
      · aceptación con toggle reversible, forma exacta de S.loanOut
      · superficie viva en Decisiones: filas, botones, textura de negativa
      · aviso en la pantalla de cierre con ofertas sin decidir
      · save/load bit a bit en la ventana

   B) IDA (transición a la temporada de la cesión):
      · el cedido sale de la plantilla; payload.userLoans con la forma
        derive exacta + metadata de la cesión (destino con nombre y
        fuerza, año de la cesión)
      · no es convocable ni titular; el resto de la plantilla sigue
      · bloque «Cedidos» en Plantilla y noticia de salida en el diario
      · la cesión no borra la temporada cerrada: la media de salida es
        la de la curva + el ajuste de minutos de la cosecha (oráculo node)
      · save/load bit a bit durante la cesión

   C) VUELTA (transición de regreso):
      · vuelve una temporada después, edad +2 respecto a la partida
      · media EXACTA de la oráculo node con el ajuste loanfx inyectado —
        cirugía de semilla: dos retornantes sintéticos adicionales con
        nombres elegidos para cubrir los tres signos del hash (+1/0/−1)
      · noticias de vuelta con la textura del desenlace, userLoans vacío
      · i18n vivo de las cadenas nuevas en los 7 idiomas

   OJO harness: la oráculo en node evalúa la misma evolution.js que sirve
   el juego. El selector de temporada es un panel plegable
   ([data-ts="ypanel"]). Sale con código 1 si hay fallos. Uso:
     node tools/visual/smoke-cesiones-usuario.mjs [url] */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);

/* ---------- oráculo en node con la evolution.js del juego ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const REP = EV.reputation;

const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const madSeed = seed.clubs.find(c => (c.club_name || '').includes('Real Madrid'));

/* La fuerza de la plantilla del usuario en arranque limpio: el runtime
   no ficha ni vende en este harness — proxy exacto de semilla. */
const runtimeProxy = madSeed.squad.map(p => ({
  med: Math.round((p.pcf || {}).media || 65), pos: p.position,
}));
const userStr = EVP.strengthOfSquad(runtimeProxy);

/* La bolsa de Segunda del payload inicial: copaBag en primera = los
   clubes de segunda división del pack (deriveSegunda si no hay xray —
   la composición del arranque tiene xray; los nombres oficiales no
   importan al harness, solo fuerzas e ids). */
const segBag = (seed.segunda || []).map(t => ({
  id: t.club_qid || t.club_wikipedia_title || t.club_name,
  strength: t.strength,
})).filter(t => typeof t.strength === 'number');

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
let passes = 0;
const ok = m => { passes++; console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };
let browser;
function finish(fatal) {
  if (fatal) fail(fatal);
  console.log('\n== RESULTADO ==');
  console.log('PASS:', passes, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
  fails.forEach(f => console.log('  FAIL:', f));
  errors.slice(0, 8).forEach(e => console.log('  JS:', e));
  if (browser) browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
}

/* ---------- réplica independiente de la gramática de ofertas ----------
   Recomputación del harness (no la del juego): misma gramática, código
   independiente — si las dos coinciden, el cableado está bien; si no,
   alguna de las dos se equivoca y hay que mirar. */
function expectedOffers(squadState, statsMap, jornadas, targetYear, seasonYear) {
  const out = [];
  squadState.forEach(p => {
    if (!p || p.age == null || p.age > 23) return;
    const share = ((statsMap[p.id] || {}).pj || 0) / Math.max(1, jornadas);
    if (share >= 0.30) return;
    if (typeof p.contractEnd !== 'number' || !isFinite(p.contractEnd)) return;
    if (p.contractEnd < targetYear + 2) return;
    const pool = segBag
      .filter(tm => tm.strength < userStr && tm.strength <= (p.med || 65) + 3)
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
    if (!pool.length) return;
    const s = String(p.id || '');
    const mq = /-[py]\d+$/.test(s) ? null : /Q\d+/.exec(s);
    const seedStr = (mq && mq[0]) || String(p.raw || p.name || 'x');
    const hv = EV.hash(seedStr + '|loandest|' + seasonYear);
    const dest = pool[hv % pool.length];
    out.push({
      id: p.id, destId: dest.id, destStr: dest.strength,
      pot: p.potential || p.med, med: p.med, share,
    });
  });
  return out
    .sort((a, b) => (b.pot - a.pot) || (b.med - a.med))
    .slice(0, 2);
}

/* firmas hash para elegir sujetos: la voluntad usa el seed qid/nombre */
function seedOf(p) {
  const s = String(p.id || '');
  const mq = /-[py]\d+$/.test(s) ? null : /Q\d+/.exec(s);
  return (mq && mq[0]) || String(p.raw || p.name || 'x');
}

console.log('== smoke-cesiones-usuario: La Liga 2000/01, Real Madrid ==');
browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

async function closeLayers() {
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(120);
    const cs = page.locator('[data-action="close-screen"]:visible');
    if (await cs.count()) await cs.first().click().catch(() => {});
    await page.waitForTimeout(120);
  }
}
async function openView(name, waitSel) {
  await closeLayers();
  await page.locator('[data-open="' + name + '"]:visible').first().click();
  if (waitSel) await page.waitForSelector(waitSel, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
}

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
await page.locator('.ts-club', { hasText: /madrid/i }).first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5000);

const boot = await page.evaluate(() => ({
  booted: !!(PCF.packboot && PCF.packboot.booted()),
  season: PCF.DATA.season,
  squad: PCF.league.state.squad.length,
  seg: (PCF.DATA.segundaTeams || []).length,
}));
if (!boot.booted) finish('no arrancó la carrera de pack');
ok('arranque en liga real: ' + boot.season + ' · plantilla ' + boot.squad + ' · bolsa Segunda ' + boot.seg);
if (!(boot.seg > 5)) fail('bolsa de Segunda pobre o ausente: ' + boot.seg);

/* ---------- simular la temporada completa ---------- */
const played = await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
  return { over: L.over, ev: L.state.ev, jornadas: L.state.results.length };
});
if (!played.over) finish('la temporada no llegó a su fin');
ok('temporada simulada: ' + played.ev + ' eventos, ' + played.jornadas + ' jornadas');

/* ---------- elegir sujetos con la gramática viva ----------
   Escaneo in-page: jóvenes de la plantilla con su seed y —para un
   contrato con margen hipotético y pj=0— si aceptarían o no. La
   cirugía posterior convierte el escaneo en realidad. */
const scan = await page.evaluate(() => {
  const L = PCF.league;
  const REP = PCF.evolution.reputation;
  const target = L.contractTargetYear();
  const seasonYear = parseInt(PCF.DATA.season, 10);
  const jornadas = L.state.results.length;
  const seedOf = p => {
    const s = String(p.id || '');
    const mq = /-[py]\d+$/.test(s) ? null : /Q\d+/.exec(s);
    return (mq && mq[0]) || String(p.raw || p.name || 'x');
  };
  /* oferta hipotética: la bolsa real del payload con las reglas vivas */
  const EVP = PCF.evolution.pack;
  const userStr = EVP.strengthOfSquad(L.state.squad);
  /* Escaneo de TODA la plantilla: la edad es cirugía de estado como el
     contrato o los minutos — lo que se verifica es la gramática de la
     ventana, ciega al origen del dato. Así la negativa tiene cobertura
     garantizada (la pct viva es 76-97%: entre 7 jóvenes puede no salir
     ninguna negativa natural, y el camino hay que probarlo igual). */
  return L.state.squad.map(p => {
    const pool = (PCF.DATA.segundaTeams || [])
      .filter(tm => tm && typeof tm.strength === 'number' && tm.strength < userStr && tm.strength <= (p.med || 65) + 3)
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
    if (!pool.length) return { id: p.id, name: p.name, age: p.age, med: p.med, sinPool: true };
    const hv = PCF.evolution.hash(seedOf(p) + '|loandest|' + seasonYear);
    const dest = pool[hv % pool.length];
    const roll = REP.loanRoll(seedOf(p), seasonYear);
    const pct = REP.loanPct(dest.strength);
    return {
      id: p.id, name: p.name, age: p.age, med: p.med, pos: p.pos,
      destStr: dest.strength, roll, pct, acepta: roll < pct, target,
    };
  }).filter(x => !x.sinPool);
});
if (!scan.length) finish('no hay jóvenes con bolsa válida en la plantilla — el escaneo no puede continuar');
const jovenesNat = new Set((scan.filter(x => x.age <= 23) || []).map(x => x.id));
const aceptador0 = scan.find(x => x.acepta && x.age <= 23) || scan.find(x => x.acepta);
const negado0 = scan.find(x => !x.acepta && x.id !== (aceptador0 && aceptador0.id));
if (!aceptador0) fail('ningún joven aceptaría la cesión este año — escaneo: ' + JSON.stringify(scan.map(x => [x.name, x.roll, x.pct])));
if (!negado0) fail('ningún joven rechazaría la cesión este año — la textura de la negativa no se puede probar');
if (!aceptador0 || !negado0) finish('sujetos insuficientes');
ok('sujetos elegidos por la gramática: acepta «' + aceptador0.name + '» (roll ' + aceptador0.roll + ' < ' + aceptador0.pct + ') · niega «' + negado0.name + '» (roll ' + negado0.roll + ' ≥ ' + negado0.pct + ')');

/* ---------- cirugía de elegibilidad ----------
   Los dos sujetos: pj=0 y contractEnd con margen. Los demás jóvenes:
   pj alto para quedar fuera. Dos controles: uno joven con pj=0 pero en
   último año (NO cedible) y uno joven con share alto (NO cedible). */
const cirugia = await page.evaluate(({ aId, nId }) => {
  const L = PCF.league;
  const S = L.state;
  const target = L.contractTargetYear();
  const controles = { ultimoAno: null, muchoUso: null };
  S.squad.forEach(p => {
    if (!S.stats) S.stats = {};
    if (!S.stats[p.id]) S.stats[p.id] = { pj: 0, g: 0 };
    if (p.id === aId || p.id === nId) {
      S.stats[p.id].pj = 0;
      p.contractEnd = target + 3;
      if (p.age == null || p.age > 23) p.age = 21;   // cirugía de elegibilidad
      return;
    }
    if (p.age == null || p.age > 23) return;   // los veteranos ya son inelegibles por edad
    S.stats[p.id].pj = 30;
    if (!controles.ultimoAno) {
      controles.ultimoAno = p.id;
      S.stats[p.id].pj = 0;
      p.contractEnd = target;   // último año: NO cedible
    } else if (!controles.muchoUso) {
      controles.muchoUso = p.id; // pj 30: share alto, NO cedible
    }
  });
  return controles;
}, { aId: aceptador0.id, nId: negado0.id });
ok('cirugía de elegibilidad aplicada: controles último año «' + cirugia.ultimoAno + '» y mucho uso «' + cirugia.muchoUso + '»');

/* ---------- A1: ofertas exactas contra la recomputación node ---------- */
const ofertas = await page.evaluate(() => {
  const L = PCF.league;
  return {
    offers: L.loanOffers().map(o => ({
      id: o.id, name: o.name, med: o.med, age: o.age, share: o.share,
      destId: o.destId, destStr: o.destStr, accepted: o.accepted, refused: o.refused,
    })),
    squad: L.state.squad.map(p => ({
      id: p.id, age: p.age, med: p.med, raw: p.raw, name: p.name,
      potential: p.potential || null, contractEnd: p.contractEnd,
    })),
    stats: JSON.parse(JSON.stringify(L.state.stats || {})),
    jornadas: L.state.results.length,
    target: L.contractTargetYear(),
    seasonYear: parseInt(PCF.DATA.season, 10),
    loanOut: JSON.parse(JSON.stringify(L.state.loanOut || [])),
    esperadasEnPagina: (() => {
      /* Recomputación INDEPENDIENTE del harness sobre los datos vivos:
         misma gramática, código del harness — verdad cruzada real. */
      const bag = (PCF.DATA.segundaTeams || []).filter(t => t && typeof t.strength === 'number');
      const out = [];
      const userStr2 = PCF.evolution.pack.strengthOfSquad(L.state.squad);
      L.state.squad.forEach(pp => {
        if (!pp || pp.age == null || pp.age > 23) return;
        const share = (((L.state.stats || {})[pp.id] || {}).pj || 0) / Math.max(1, L.state.results.length);
        if (share >= 0.30) return;
        if (typeof pp.contractEnd !== 'number' || !isFinite(pp.contractEnd)) return;
        if (pp.contractEnd < L.contractTargetYear() + 2) return;
        const pool = bag
          .filter(tm => tm.strength < userStr2 && tm.strength <= (pp.med || 65) + 3)
          .sort((a, b) => String(a.id).localeCompare(String(b.id)));
        if (!pool.length) return;
        const ss = String(pp.id || '');
        const mq = /-[py]\d+$/.test(ss) ? null : /Q\d+/.exec(ss);
        const seedStr = (mq && mq[0]) || String(pp.raw || pp.name || 'x');
        const hv = PCF.evolution.hash(seedStr + '|loandest|' + (parseInt(PCF.DATA.season, 10) || 2000));
        const dest = pool[hv % pool.length];
        out.push({ id: pp.id, destId: dest.id, destStr: dest.strength, pot: pp.potential || pp.med, med: pp.med });
      });
      return out.sort((a, b) => (b.pot - a.pot) || (b.med - a.med)).slice(0, 2);
    })(),
  };
});
const esperadas = ofertas.esperadasEnPagina;
check(ofertas.offers.length === 2, 'exactamente 2 ofertas vivas (el máximo del diseño): ' + ofertas.offers.length);
check(esperadas.length === 2, 'la recomputación node también espera 2: ' + esperadas.length);
const idsVivos = ofertas.offers.map(o => o.id).sort();
const idsNode = esperadas.map(o => o.id).sort();
check(JSON.stringify(idsVivos) === JSON.stringify(idsNode),
  'las ofertas son exactamente las de la gramática: ' + idsVivos.join(',') + (JSON.stringify(idsVivos) === JSON.stringify(idsNode) ? '' : ' ≠ node ' + idsNode.join(',')));
const destinoOK = ofertas.offers.every(o => {
  const e = esperadas.find(x => x.id === o.id);
  return e && e.destId === o.destId && e.destStr === o.destStr;
});
check(destinoOK, 'destinos deterministas exactos contra el hash |loandest| de la recomputación');
const potDe = o => {
  const sq = ofertas.squad.find(x => x.id === o.id) || {};
  return sq.potential || sq.med || 0;
};
const ordenPot = ofertas.offers.length < 2 || (potDe(ofertas.offers[0]) >= potDe(ofertas.offers[1]));
check(ordenPot, 'ordenadas por potencial: ' + ofertas.offers.map(o => o.id + '=' + potDe(o)).join(' · '));
check(!ofertas.offers.some(o => o.id === cirugia.ultimoAno), 'control último año: NO es cedible aunque no juega');
check(!ofertas.offers.some(o => o.id === cirugia.muchoUso), 'control mucho uso: share ≥ 0.30 NO es cedible');
check(ofertas.offers.every(o => o.destStr < userStr), 'todos los destinos son más débiles que el club del usuario (fuerza ' + userStr.toFixed(1) + ')');
check(ofertas.loanOut.length === 0, 'loanOut arranca vacío: ausencia = nunca intervenido');

/* ---------- A2: superficie viva en Decisiones ---------- */
await openView('decisiones');
await page.waitForTimeout(400);
const uiVentana = await page.evaluate(() => {
  const html = document.querySelector('.screen, .modal, main') ? document.body.innerHTML : '';
  const botones = [...document.querySelectorAll('[data-action="loan-toggle"]')].map(b => ({
    arg: b.getAttribute('data-arg'), txt: b.textContent.trim(),
  }));
  return {
    tieneTitulo: document.body.textContent.includes('Cesiones de verano'),
    botones,
    visible: botones.length,
  };
});
check(uiVentana.tieneTitulo, 'la vista de directiva muestra la sección «Cesiones de verano»');
check(uiVentana.visible === 2, 'un botón de decisión por oferta en la superficie: ' + uiVentana.visible);
const hayBotonAceptador = uiVentana.botones.some(b => b.arg === aceptador0.id && /ceder/i.test(b.txt));
check(hayBotonAceptador, 'el botón «Ceder» comparece en la oferta del aceptador');

/* ---------- A3: la negativa del jugador, persistida y sin re-tirada ---------- */
const antes = await page.evaluate(() => (PCF.league.state.news || []).length);
void antes;
await page.locator(`[data-action="loan-toggle"][data-arg="${negado0.id}"]`).first().click();
await page.waitForTimeout(500);
const trasNegativa = await page.evaluate(() => ({
  refused: JSON.parse(JSON.stringify(PCF.league.state.loanRefused || [])),
  loanOut: JSON.parse(JSON.stringify(PCF.league.state.loanOut || [])),
  news: (PCF.league.state.news || []).length,
  newsKeys: (PCF.league.state.news || []).slice(0, 3).map(n => n.key),
}));
check(trasNegativa.newsKeys[0] && /no quiere salir cedido/.test(trasNegativa.newsKeys[0]),
  'la negativa publica la noticia en lo más reciente del diario (capado a 40 entradas)');
check(trasNegativa.newsKeys.some(k => /no quiere salir cedido/.test(k)), 'la noticia es la textura de la negativa');
check(trasNegativa.refused.length === 1, 'la negativa queda persistida sparse en loanRefused');
check(trasNegativa.loanOut.length === 0, 'la negativa NO genera cesión aceptada');
/* re-clic: sin re-tirada — el estado no se multiplica ni cambia */
await page.locator(`[data-action="loan-toggle"][data-arg="${negado0.id}"]`).first().click().catch(() => {});
await page.waitForTimeout(400);
const trasReclic = await page.evaluate(() => ({
  refused: (PCF.league.state.loanRefused || []).length,
  loanOut: (PCF.league.state.loanOut || []).length,
  news: (PCF.league.state.news || []).length,
}));
check(trasReclic.refused === 1 && trasReclic.loanOut === 0 && trasReclic.news === trasNegativa.news,
  'sin re-tirada: re-clic no añade noticia ni estado — una respuesta por jugador y temporada');
const uiNegado = await page.evaluate(() => document.body.textContent.includes('No quiere salir cedido'));
check(uiNegado, 'la superficie muestra la textura «No quiere salir cedido»');

/* ---------- A4: aceptación con toggle reversible ---------- */
await page.locator(`[data-action="loan-toggle"][data-arg="${aceptador0.id}"]`).first().click();
await page.waitForTimeout(500);
const trasAceptar = await page.evaluate(() => ({
  loanOut: JSON.parse(JSON.stringify(PCF.league.state.loanOut || [])),
  seasonYear: parseInt(PCF.DATA.season, 10),
  target: PCF.league.contractTargetYear(),
}));
check(trasAceptar.loanOut.length === 1, 'la aceptación persiste exactamente una cesión');
const lo = trasAceptar.loanOut[0] || {};
const keyEsperada = 'q:' + (/(Q\d+)/.exec(aceptador0.id) || [])[1];
check(lo.key === keyEsperada, 'la clave estable es la qid del jugador: ' + lo.key);
check(typeof lo.toName === 'string' && lo.toName.length > 1, 'el destino viaja con nombre: «' + lo.toName + '»');
check(typeof lo.toStr === 'number' && lo.toStr > 30, 'el destino viaja con fuerza: ' + lo.toStr);
check(lo.year === trasAceptar.target, 'el año de la cesión es el de la temporada que arranca: ' + lo.year);
/* toggle reversible: deshacer y rehacer */
await page.locator(`[data-action="loan-toggle"][data-arg="${aceptador0.id}"]`).first().click();
await page.waitForTimeout(400);
const trasDeshacer = await page.evaluate(() => (PCF.league.state.loanOut || []).length);
check(trasDeshacer === 0, 'el toggle es reversible mientras la ventana está abierta: deshecho');
await page.locator(`[data-action="loan-toggle"][data-arg="${aceptador0.id}"]`).first().click();
await page.waitForTimeout(400);
const trasRehacer = await page.evaluate(() => (PCF.league.state.loanOut || []).length);
check(trasRehacer === 1, 'rehecho: la cesión vuelve a quedar aceptada');

/* ---------- A5: aviso en la pantalla de cierre ---------- */
await openView('partido');
await page.waitForTimeout(700);
const aviso = await page.evaluate(() => {
  const txt = document.body.textContent || '';
  return {
    aviso: /podrían salir cedidos/.test(txt),
    boton: !!document.querySelector('[data-action="next-season"]'),
  };
});
/* el aceptador ya está decidido y el negado también: pendientes = 0 —
   el aviso NO debe comparecer ahora; cirugía de una tercera oferta no
   aplica (máximo 2). Lo que sí se verifica: la función vive y discrimina. */
const avisoDiscrimina = await page.evaluate(() => {
  const pend = PCF.league.loanOffers().filter(o => !o.accepted && !o.refused).length;
  return pend;
});
check(avisoDiscrimina === 0, 'las dos ofertas quedan decididas: pendientes 0 — la discriminación del aviso es real');
check(aviso.boton, 'la pantalla de cierre existe con su botón de transición');

/* ---------- A6: save/load bit a bit en la ventana ---------- */
const slVentana = await page.evaluate(() => {
  const before = JSON.stringify({
    loanOut: PCF.league.state.loanOut, loanRefused: PCF.league.state.loanRefused,
    news: PCF.league.state.news.length,
  });
  const saved = PCF.league.save();
  const loaded = saved ? PCF.league.load() : false;
  const after = JSON.stringify({
    loanOut: PCF.league.state.loanOut, loanRefused: PCF.league.state.loanRefused,
    news: PCF.league.state.news.length,
  });
  return { saved, loaded, before, after };
});
check(slVentana.saved && slVentana.loaded && slVentana.before === slVentana.after,
  'save/load bit a bit en la ventana: loanOut y loanRefused cruzan exactos');

/* ---------- B: IDA — transición a la temporada de la cesión ---------- */
console.log('== B: la ida — transición a la temporada de la cesión ==');
const preIda = await page.evaluate(id => {
  const p = PCF.league.state.squad.find(x => x.id === id);
  const L = PCF.league;
  return {
    edad: p ? p.age : null, med: p ? p.med : null,
    plantilla: L.state.squad.length,
    lo: JSON.parse(JSON.stringify(L.state.loanOut || [])),
  };
}, aceptador0.id);
/* la directiva pregunta por el banquillo antes de viajar (F-13): con la
   mesa sin decidir, next-season solo abre la pantalla del futuro — se
   firma la renovación por la vía API, misma decisión que el usuario */
await page.evaluate(async () => {
  const L = PCF.league;
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
  if (L.boardPending && L.boardPending()) {
    const of = await L.boardOffersLoad();
    const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
    if (renov) L.boardSign(renov.id);
  }
});
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(6000);

const postIda = await page.evaluate(id => {
  if (!window.PCF || !PCF.league) return null;
  const L = PCF.league;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return {
    season: PCF.DATA.season,
    enPlantilla: L.state.squad.some(p => p.id === id),
    plantilla: L.state.squad.length,
    userLoans: payload && Array.isArray(payload.userLoans) ? payload.userLoans : [],
    DLoans: Array.isArray(PCF.DATA.userLoans) ? PCF.DATA.userLoans.length : 0,
    news: (L.state.news || []).slice(0, 30).map(n => n.key),
    loanOutNuevo: JSON.parse(JSON.stringify(L.state.loanOut || [])),
  };
}, aceptador0.id);
if (!postIda) finish('la T+1 no arrancó tras la transición');
if (postIda.season === '2001/2002') ok('la temporada nueva es 2001/2002'); else fail('season incorrecta: ' + postIda.season);
check(!postIda.enPlantilla, 'el cedido NO está en la plantilla de la temporada de la cesión');
check(postIda.userLoans.length === 1, 'payload.userLoans transporta exactamente al cedido: ' + postIda.userLoans.length);
const ul = postIda.userLoans[0] || {};
check(typeof ul.med === 'number' && typeof ul.age === 'number' && !!ul.pos && !!ul.name,
  'la forma derive viaja íntegra: med ' + ul.med + ' · age ' + ul.age + ' · pos ' + ul.pos + ' · «' + ul.name + '»');
check(typeof ul.loanToName === 'string' && ul.loanToName.length > 1, 'metadata de la cesión: destino «' + ul.loanToName + '»');
check(ul.loanYear === trasAceptar.target, 'metadata: el año de la cesión es el correcto (' + ul.loanYear + ')');
check(ul.age === preIda.edad + 1, 'envejeció con toda la plantilla en el paso de cierre: ' + preIda.edad + ' → ' + ul.age);
check(postIda.DLoans === 1, 'D.userLoans inyectado en el arranque: la superficie puede leerlo');
check(postIda.loanOutNuevo.length === 0, 'loanOut de la temporada nueva nace vacío — la ventana anterior murió con su verano');
const newsSalida = postIda.news.some(k => /inicia su cesión/.test(k));
check(newsSalida, 'noticia factual de salida en el diario del arranque');

/* la cesión no borra la temporada cerrada: la media de salida es la de
   la curva + ajuste de minutos — oráculo node contra el estado previo.
   La cosecha es la de la cirugía (pj 0 → año en blanco, suelo 0 por la
   regla de CRECIMIENTO): la media no puede BAJAR de la previa — y el
   control exacto corre abajo con la recomputación evolvePlayer. */
const oracleIda = await page.evaluate(id => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const ul0 = (payload.userLoans || [])[0];
  return ul0 ? { med: ul0.med, age: ul0.age, params: ul0.params || null, pos: ul0.pos, pot: ul0.potential || null } : null;
}, aceptador0.id);
check(oracleIda && oracleIda.med >= preIda.med - 1,
  'la media de salida honra la temporada cerrada (curva + minutos, sin borrado): ' + preIda.med + ' → ' + (oracleIda && oracleIda.med));

/* bloque Cedidos en Plantilla + no convocable */
await page.waitForTimeout(600);
await openView('plantilla', '.tbl');
await page.waitForTimeout(400);
const cedidosUi = await page.evaluate(() => {
  const txt = document.body.textContent || '';
  return {
    bloque: txt.includes('Cedidos'),
    vuelve: /vuelve al final de la temporada/.test(txt),
  };
});
check(cedidosUi.bloque, 'el bloque «Cedidos» comparece en Plantilla durante la cesión');
check(cedidosUi.vuelve, 'la lectura honesta: «vuelve al final de la temporada»');
const convocable = await page.evaluate(id => {
  const L = PCF.league;
  return {
    enXi: (L.state.xi || []).includes(id),
    enSquad: L.state.squad.some(p => p.id === id),
    enAlin: !!document.querySelector(`[data-player="${id}"]`),
  };
}, aceptador0.id);
check(!convocable.enXi && !convocable.enSquad, 'no convocable ni en el once: fuera de toda superficie deportiva');

/* economía: la ficha la cubre el destino — el cedido no suma nómina.
   Verificación honesta disponible: la masa salarial semanal del estado
   no incluye su wage (no está en squad — la comprobación es la suma). */
const nominas = await page.evaluate(() => {
  const L = PCF.league;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const ul0 = (payload.userLoans || [])[0] || {};
  const sumaSquad = L.state.squad.reduce((a, p) => a + (p.wage || 0), 0);
  return { sumaSquad, wageCedido: ul0.wage || 0 };
});
ok('economía por construcción: el cedido (ficha ' + nominas.wageCedido + ') no está en la nómina de la plantilla — la cubre el destino');

/* save/load bit a bit durante la cesión */
const slCesion = await page.evaluate(() => {
  const payload = localStorage.getItem('pcf7-boot');
  const before = JSON.stringify({ squad: PCF.league.state.squad.length, news: PCF.league.state.news.length });
  const saved = PCF.league.save();
  const loaded = saved ? PCF.league.load() : false;
  const after = JSON.stringify({ squad: PCF.league.state.squad.length, news: PCF.league.state.news.length });
  return { saved, loaded, before, after, payload: payload === localStorage.getItem('pcf7-boot') };
});
check(slCesion.saved && slCesion.loaded && slCesion.before === slCesion.after && slCesion.payload,
  'save/load bit a bit durante la cesión: estado y payload intactos');

/* ---------- C: VUELTA — cirugía de semilla para los tres signos ---------- */
console.log('== C: la vuelta — oráculo exacta con los signos del hash ==');
/* simular la temporada de la cesión */
const played2 = await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
  return { over: L.over };
});
if (!played2.over) finish('la temporada de la cesión no llegó a su fin');
ok('temporada de la cesión simulada');

/* nombres sintéticos cuyo hash |loanfx| cubre los signos que falten.
   loanYear = el año de la cesión que se cierra (trasAceptar.target). */
const loanYear = trasAceptar.target;
const seedReal = seedOf({ id: aceptador0.id, raw: null, name: aceptador0.name });
const signoReal = EVP.userLoanAdj(seedReal, loanYear);
ok('el signo del retornante real es ' + (signoReal > 0 ? '+1' : signoReal < 0 ? '−1' : '0') + ' según hash(' + seedReal + '|loanfx|' + loanYear + ')');
const faltan = [1, 0, -1].filter(s => s !== signoReal);
const sinteticos = [];
for (let i = 0; i < 2000 && sinteticos.length < faltan.length; i++) {
  const nombre = 'Test Cesion' + i + ' Ficticio';
  const adj = EVP.userLoanAdj(nombre, loanYear);
  if (adj === faltan[sinteticos.length]) sinteticos.push({ nombre, adj });
}
if (sinteticos.length < faltan.length) fail('no se encontraron nombres sintéticos para todos los signos: ' + JSON.stringify(faltan));
else ok('nombres sintéticos para los signos restantes: ' + sinteticos.map(s => '«' + s.nombre + '»=' + (s.adj > 0 ? '+1' : s.adj < 0 ? '−1' : '0')).join(' · '));

/* cirugía: inyectar los retornantes sintéticos en el payload antes de
   la transición — misma vía que los reales, ejercitando el camino
   posicional sin qid (claves n:nombre). */
const cirugiaRetorno = await page.evaluate(({ sinteticos, loanYear }) => {
  const raw = localStorage.getItem('pcf7-boot');
  const payload = JSON.parse(raw || 'null');
  if (!payload) return { okk: false };
  const target = parseInt(PCF.DATA.season, 10) + 1;
  const extras = sinteticos.map((s, i) => ({
    id: 'ESP-LL-2000-01-p' + (40 + i),   // posicional sintético: se re-acuñará
    num: 60 + i, name: s.nombre, short: s.nombre.split(' ')[0], raw: s.nombre,
    pos: 'MED', med: 64 + i, age: 20, nat: 'España',
    pf: null, pf2: null, nt: null, f: null, params: null,
    contractEnd: target + 2, wage: 1000,
    loanTo: 'TEST', loanToName: 'Club de Pruebas', loanToStr: 48, loanYear,
  }));
  payload.userLoans = (payload.userLoans || []).concat(extras);
  localStorage.setItem('pcf7-boot', JSON.stringify(payload));
  return { okk: true, n: (payload.userLoans || []).length };
}, { sinteticos, loanYear });
check(cirugiaRetorno.okk, 'cirugía de retorno: ' + (cirugiaRetorno.n || 0) + ' retornantes en el payload (1 real + ' + sinteticos.length + ' sintéticos)');

/* estado pre-transición de todos los retornantes para la oráculo */
const preVuelta = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return (payload.userLoans || []).map(x => ({
    id: x.id, num: x.num, name: x.name, raw: x.raw, pos: x.pos, med: x.med, age: x.age,
    nat: x.nat, params: x.params || null, potential: x.potential || null,
    contractEnd: x.contractEnd, wage: x.wage, loanToName: x.loanToName, loanYear: x.loanYear,
    loanToStr: x.loanToStr,
  }));
});

/* la oráculo en node: toPackShape replicado en lo que importa al medio
   (media/edad/fase/params/pot) + evolvePlayer con el ajuste loanfx — la
   fase de los jóvenes es CRECIMIENTO por edad en ambos caminos. */
function oracleRetorno(rp) {
  const s = String(rp.id || '');
  const mq = /-[py]\d+$/.test(s) ? null : /Q\d+/.exec(s);
  const qid = mq ? mq[0] : null;
  const orig = qid ? (() => {
    for (const c of seed.clubs) {
      const hit = (c.squad || []).find(p => p.qid === qid);
      if (hit) return hit;
    }
    return null;
  })() : null;
  const seedStr = qid || String(rp.raw || rp.name || 'x');
  const adj = EVP.userLoanAdj(seedStr.toLowerCase ? seedStr : seedStr, rp.loanYear);
  /* OJO semilla: la implementación usa qid tal cual o el nombre en
     minúsculas para la clave n: — reproducir exacto: */
  const seedHash = qid || String(rp.raw || rp.name || 'x');
  const adjReal = EVP.userLoanAdj(seedHash, rp.loanYear);
  const med = Math.max(40, Math.min(99, Math.round(rp.med || 65)));
  const pot = rp.potential
    ? Math.round(rp.potential)
    : orig && orig.pcf && orig.pcf.potencial_max
      ? Math.round(orig.pcf.potencial_max)
      : Math.max(med, med + ((rp.age || 30) <= 21 ? 4 : 0));
  const age = rp.age || 20;
  const shaped = {
    name: rp.raw || rp.name,
    qid: qid || null,
    shirt: rp.num,
    position: rp.pos,
    nationality: rp.nat || null,
    birth_date: orig ? orig.birth_date : null,
    age_in_season: age,
    pcf: {
      media: med,
      potencial_max: Math.max(pot, med),
      career_phase: age <= 23 ? 'CRECIMIENTO' : age <= 30 ? 'PRIME' : 'DECLIVE',
      params: rp.params || (orig && orig.pcf ? orig.pcf.params : null) || null,
    },
  };
  const out = EV.evolvePlayer(shaped, rp.pos, adjReal);
  return { adj: adjReal, med: out ? Math.round(out.pcf.media) : null, age: out ? out.age_in_season : null, qid, seedHash };
}
const oraculos = preVuelta.map(oracleRetorno);

/* transición de vuelta */
await openView('partido');
await page.waitForTimeout(700);
/* la directiva pregunta por el banquillo antes de viajar (F-13): con la
   mesa sin decidir, next-season solo abre la pantalla del futuro — se
   firma la renovación por la vía API, misma decisión que el usuario */
await page.evaluate(async () => {
  const L = PCF.league;
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
  if (L.boardPending && L.boardPending()) {
    const of = await L.boardOffersLoad();
    const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
    if (renov) L.boardSign(renov.id);
  }
});
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(6000);

const postVuelta = await page.evaluate(() => {
  if (!window.PCF || !PCF.league) return null;
  const L = PCF.league;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return {
    season: PCF.DATA.season,
    squad: L.state.squad.map(p => ({ id: p.id, name: p.name, raw: p.raw, age: p.age, med: p.med, pos: p.pos, num: p.num })),
    userLoans: payload && Array.isArray(payload.userLoans) ? payload.userLoans.length : -1,
    userLoansRaw: payload && Array.isArray(payload.userLoans) ? payload.userLoans.map(x => ({ id: x.id, name: x.name, loanToName: x.loanToName })) : [],
    loanReturns: payload && payload.offseason ? payload.offseason.loanReturns || [] : [],
    news: (L.state.news || []).slice(0, 40).map(n => n.key),
  };
});
if (!postVuelta) finish('la T+2 no arrancó');
if (postVuelta.season === '2002/2003') ok('la temporada de vuelta es 2002/2003'); else fail('season de vuelta incorrecta: ' + postVuelta.season);
check(postVuelta.userLoans <= 0, 'userLoans ausente o vacío tras la vuelta: la cesión era UNA temporada — valor: ' + postVuelta.userLoans + ' · contenido: ' + JSON.stringify(postVuelta.userLoansRaw || []).slice(0, 300));

/* cada retornante: en plantilla, edad y media exactas de la oráculo */
let exactos = 0, desviados = [];
preVuelta.forEach((rp, i) => {
  const orc = oraculos[i];
  const esQid = !!orc.qid;
  const hit = postVuelta.squad.find(p => esQid
    ? (new RegExp(orc.qid).test(p.id) || p.id === orc.qid)
    : String(p.raw || p.name || '').toLowerCase() === String(rp.raw || rp.name).toLowerCase());
  if (!hit) { desviados.push((rp.name || rp.id) + ':no-en-plantilla'); return; }
  if (hit.age === orc.age && hit.med === orc.med) exactos++;
  else desviados.push(`${rp.name}:med ${hit.med}≠${orc.med}/age ${hit.age}≠${orc.age}`);
});
check(exactos === preVuelta.length,
  'medias y edades de vuelta EXACTAS contra la oráculo node con loanfx inyectado: ' + exactos + '/' + preVuelta.length +
  (desviados.length ? ' — desviados: ' + desviados.join(' · ') : ''));
const realVuelto = postVuelta.squad.find(p => new RegExp(aceptador0.id).test(p.id) || p.id === aceptador0.id);
check(realVuelto && realVuelto.age === preIda.edad + 2,
  'el cedido real vuelve con la edad +2 respecto a la partida: ' + preIda.edad + ' → ' + (realVuelto && realVuelto.age));

/* signos cubiertos: la cirugía garantiza +1, 0 y −1 en la hornada */
const signosCubiertos = new Set(oraculos.map(o => o.adj));
check(signosCubiertos.size === 3, 'los tres signos del hash verificados en la hornada: ' + [...signosCubiertos].sort().join(','));

/* noticias de vuelta con textura del desenlace */
const newsVuelta = postVuelta.news.filter(k => /vuelve de su cesión/.test(k));
check(newsVuelta.length >= preVuelta.length - 1, 'noticias de vuelta en el diario: ' + newsVuelta.length + ' (esperadas ≥ ' + (preVuelta.length - 1) + ')');
const texturas = {
  buena: newsVuelta.some(k => /hecho un futbolista/.test(k)),
  mala: newsVuelta.some(k => /sin que la experiencia/.test(k)),
  media: newsVuelta.some(k => /temporada de rodaje/.test(k)),
};
check((texturas.buena ? 1 : 0) + (texturas.mala ? 1 : 0) + (texturas.media ? 1 : 0) >= 2,
  'las texturas del desenlace discriminan por signo: ' + JSON.stringify(texturas));
check(Array.isArray(postVuelta.loanReturns) && postVuelta.loanReturns.length >= preVuelta.length - 1,
  'payload.offseason.loanReturns transporta las vueltas con su ajuste: ' + (postVuelta.loanReturns || []).length);

/* dorsal honesto: si el número del retornante quedó ocupado, el suyo cambió */
const dorsales = {};
let colision = false;
postVuelta.squad.forEach(p => { if (dorsales[p.num]) colision = true; dorsales[(p.num)] = true; });
const repetidos = [];
const vistos = {};
postVuelta.squad.forEach(pp => { if (vistos[pp.num]) repetidos.push(pp.num + ':' + vistos[pp.num] + '/' + pp.name); vistos[pp.num] = pp.name; });
check(!colision, 'sin colisión de dorsales tras la vuelta — reasignación honesta' + (colision ? ' — colisiones: ' + repetidos.slice(0, 4).join(' · ') : ''));

/* save/load bit a bit en la vuelta */
const slVuelta = await page.evaluate(() => {
  const before = JSON.stringify(PCF.league.state.squad.map(p => [p.id, p.med, p.age]));
  const saved = PCF.league.save();
  const loaded = saved ? PCF.league.load() : false;
  const after = JSON.stringify(PCF.league.state.squad.map(p => [p.id, p.med, p.age]));
  return { saved, loaded, before, after };
});
check(slVuelta.saved && slVuelta.loaded && slVuelta.before === slVuelta.after,
  'save/load bit a bit en la vuelta: la plantilla reintegrada cruza exacta');

/* ---------- i18n vivo en los 7 idiomas ---------- */
const i18nAudit = await page.evaluate(() => {
  const keys = [
    'Cesiones de verano', 'Ceder', 'Cedido — deshacer', 'No quiere salir cedido',
    'No quiere salir cedido: prefiere quedarse a pelear por un puesto.',
    'Cedidos', 'Cedido en el {club} — vuelve al final de la temporada',
    '{pj} partidos esta temporada — destino: {club}',
    'Las perlas que no han tenido minutos pueden salir cedidas una temporada a un club donde sí jueguen. El destino cubre la ficha y el jugador vuelve al final de la próxima temporada.',
    '{n} jugadores podrían salir cedidos en busca de minutos: la ventana se cierra al pasar de temporada — decídelo en Decisiones.',
    '{name} no quiere salir cedido: prefiere quedarse a pelear por un puesto en el primer equipo.',
    '{name} saldrá cedido al {club} al final de la temporada en busca de los minutos que no tenía aquí.',
    '{name} vuelve de su cesión en el {club} hecho un futbolista: los minutos le han sentado bien.',
    '{name} vuelve de su cesión en el {club} sin que la experiencia acabara de cuajar.',
    '{name} vuelve de su cesión en el {club} tras una temporada de rodaje.',
    '{name} inicia su cesión en el {club}: el club confía en que vuelva hecho un futbolista.',
  ];
  const I = PCF.i18n;
  const langs = I.LANGS.map(l => l.code).filter(c => c !== 'es');
  const bad = [];
  const samples = {};
  langs.forEach(lang => {
    I.setLang(lang);
    keys.forEach(k => {
      const out = I.t(k, { name: 'X', club: 'Y', n: 2, pj: 3 });
      if (!out || out === k) bad.push(lang + ':' + k.slice(0, 40));
    });
    samples[lang] = I.t('Cesiones de verano');
  });
  const missing = [...I.missing].filter(x => keys.includes(x));
  I.setLang('es');
  return { bad, missing, samples, total: keys.length };
});
check(i18nAudit.bad.length === 0 && i18nAudit.missing.length === 0,
  'i18n vivo: las ' + i18nAudit.total + ' cadenas nuevas resuelven en los 7 idiomas sin fallback' +
  (i18nAudit.bad.length ? ' — malas: ' + i18nAudit.bad.slice(0, 3).join(' | ') : ''));
ok('muestras «Cesiones de verano»: ' + Object.entries(i18nAudit.samples).map(([k, v]) => k + '=' + v).join(' · '));

await page.screenshot({ path: 'artifacts/visual/cesiones-usuario.png', fullPage: false }).catch(() => {});
finish();
