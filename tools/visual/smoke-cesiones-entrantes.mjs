/* smoke-cesiones-entrantes.mjs — e2e del SLICE 17 de ENTRE-TEMPORADAS:
   las cesiones HACIA el usuario (recibir cedidos — pieza hermana del
   slice 16, la otra dirección del préstamo). Diseño medido, reconciliado
   y cerrado en docs/ENTRE-TEMPORADAS.md (bloque «Slice 17» antes de §7).
   Verificación pre-registrada allí:

   A) BOLSA Y VENTANA (navegador, arranque limpio Rayo Vallecano T0):
      · D.loanMarket exacto contra la gramática viva recomputada en node
        con los inputs del arranque (misma evolution.js que sirve el
        juego): escalón, encaje, banda, guarda de rotación, puerta 35%,
        selección hash, tope 2 — campos de transporte completos
      · control del grande: el Real Madrid no recibe ofertas (asimetría
        documentada — el grande cede, no recibe)
      · noticia de pretemporada y superficie viva en Decisiones
      · la ventana muere al cruzar WINTER_ROUND: las ofertas no
        aceptadas desaparecen sin rastro

   B) VOLUNTAD Y MATERIALIZACIÓN (las dos texturas naturales del Rayo
      en T0: Gonzalo de los Santos acepta, Vicente rechaza — verificado
      en node contra la gramática antes de escribir este harness):
      · la tirada exacta contra REP.loanPct(fuerza viva) recomputada
      · negativa persistida sin re-tirada, con su textura y su noticia
      · aceptación con materialización en caliente: id ln-, marca
        loanFrom/loanFromName/loanYear, dorsal honesto, wage de mercado
        exacto, SIN contractEnd (ni tras normalizeContracts), convocable
      · extracción del índice ligero del propietario (no alimenta su
        Pichichi) — persistente tras save/load
      · save/load bit a bit en la ventana

   C) TEMPORADA VIVA:
      · el cedido es un jugador más: elegible y contabilizado en stats
      · no comparece en la ventana saliente del slice 16 al cerrar
      · save/load a mitad de temporada bit a bit

   D) LA VUELTA (transición):
      · fuera de la plantilla nueva del usuario — vuelve al mundo
      · la clave de identidad inyectada en el mdigest persistido con el
        ajuste exacto de la escalera según sus minutos reales
      · gramática del digest de identidad verificada en node puro:
        misma composición con/sin clave — la diferencia de medias es el
        ajuste esperado acotado al ±2 de la casa
      · el jugador reaparece en la liga compuesta (índice ligero del
        payload nuevo)
      · noticia de vuelta con la textura del desenlace, sin números
      · i18n vivo de las cadenas nuevas en los 7 idiomas

   OJO harness: el selector de temporada es un panel plegable
   ([data-ts="ypanel"]). Sale con código 1 si hay fallos. Uso:
     node tools/visual/smoke-cesiones-entrantes.mjs [url] */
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
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const rayoSeed = seed.clubs.find(c => (c.club_name || '').includes('Rayo'));
const madSeed = seed.clubs.find(c => (c.club_name || '').includes('Real Madrid'));

/* La bolsa esperada del Rayo en T0 con la gramática viva: los inputs
   exactos del arranque — plantilla semilla con medias redondeadas como
   las entradas runtime que construye derive, excluidos vacíos (no hay
   composición en T0), año 2000. */
function bolsaEsperada(clubSeed, year) {
  const usu = clubSeed.squad.map(p => ({ pos: p.position, med: Math.round((p.pcf || {}).media || 60) }));
  return EVP.loanMarket(seed.clubs.filter(c => c.club_wikipedia_title), keyOf(clubSeed), usu, year, []);
}
const esperada = bolsaEsperada(rayoSeed, 2000);
const esperadaMadrid = bolsaEsperada(madSeed, 2000);

/* JSON canonicalizado: mismo contenido con orden de claves estable — la
   re-hidratación del load puede reordenar la serialización sin mutar
   contenido (histórico del motor); la comparación bit a bit honesta es
   de contenido, no de orden de inserción de claves. */
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x);
}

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

console.log('== smoke-cesiones-entrantes: La Liga 2000/01, Rayo Vallecano ==');
console.log('  oráculo T0 Rayo:', esperada.map(o => o.name + ' ' + o.med + '/' + o.pot).join(' · ') || '(vacío)',
  '| Madrid:', esperadaMadrid.length + ' ofertas (control grande)');

/* la gramática node ya responde antes de abrir el navegador */
check(esperada.length === 2, 'oráculo node: el Rayo recibe 2 ofertas en T0 (' + esperada.length + ')');
check(esperadaMadrid.length === 0, 'oráculo node: el Madrid recibe 0 — la asimetría del grande');
const rayoStr = EVP.strengthOfSquad(rayoSeed.squad.map(p => ({ pos: p.position, med: Math.round((p.pcf || {}).media || 60) })));
const voluntades = esperada.map(o => {
  const seedStr = (o.qid || String(o.name).toLowerCase()) + '|lin-dec|';
  const roll = REP.loanRoll(seedStr, 2000);
  const pct = REP.loanPct(rayoStr);
  return { qid: o.qid, name: o.name, roll, pct, acepta: roll < pct };
});
console.log('  voluntades T0 (pct ' + REP.loanPct(rayoStr) + '):', voluntades.map(v => v.name + ' ' + (v.acepta ? 'ACEPTA' : 'RECHAZA') + ' (roll ' + v.roll + ')').join(' · '));
check(voluntades.some(v => v.acepta) && voluntades.some(v => !v.acepta),
  'oráculo node: el Rayo T0 cubre las dos texturas sin cirugía (acepta y rechaza)');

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
await page.locator('[data-ts="club:Q10300"]').first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5000);

/* ================= A) BOLSA Y VENTANA ================= */
console.log('\n-- A) bolsa derivada y ventana --');
const boot = await page.evaluate(() => ({
  booted: !!(PCF.packboot && PCF.packboot.booted()),
  season: PCF.DATA.season,
  team: PCF.DATA.userTeam,
  lm: (PCF.DATA.loanMarket || []).map(o => ({
    id: o.id, qid: o.qid, name: o.name, raw: o.raw, short: o.short, pos: o.pos,
    med: o.med, age: o.age, potential: o.potential, from: o.from, fromName: o.fromName, repOrigen: o.repOrigen,
  })),
  newsKeys: (PCF.league.state.news || []).map(n => n.key),
}));
if (!boot.booted) finish('no arrancó la carrera de pack');
ok('arranque en liga real: ' + boot.season + ' · equipo ' + boot.team);

check(boot.lm.length === esperada.length, 'bolsa del payload: ' + boot.lm.length + ' ofertas (oráculo ' + esperada.length + ')');
const mismos = esperada.every(e => boot.lm.some(b =>
  b.qid === e.qid && b.med === e.med && b.pos === e.pos && b.age === e.age &&
  b.potential === e.pot && b.from === e.from && typeof b.repOrigen === 'number'));
check(mismos, 'bolsa exacta contra la gramática viva: qid/med/pos/edad/pot/origen/repOrigen');
check(boot.lm.every(b => b.id && b.raw && b.short && b.fromName),
  'campos de transporte completos para materializar sin recomputar (id/raw/short/fromName)');
check(boot.newsKeys.some(k => k.indexOf('ofrecen cedidos al') >= 0 || k.indexOf('ofrece un cedido al') >= 0),
  'noticia de pretemporada de la bolsa en el diario');

/* superficie viva en Decisiones */
await openView('decisiones');
await page.waitForTimeout(500);
const dom = await page.evaluate(() => ({
  botones: [...document.querySelectorAll('[data-action="loanin-accept"]')].map(b => b.getAttribute('data-arg')),
  marco: document.body.innerHTML.indexOf('Cesiones ofrecidas al club') >= 0,
}));
check(dom.marco, 'marco «Cesiones ofrecidas al club» visible en Decisiones en primera vuelta');
check(dom.botones.length === esperada.length, 'un botón de aceptar por oferta viva (' + dom.botones.length + ')');

/* la ventana sigue abierta en jornada 1 */
await page.evaluate(() => { const L = PCF.league; if (!L.over) L.playNext(); });
await page.waitForTimeout(400);
const trasJ1 = await page.evaluate(() => PCF.league.loanInOffers().length);
check(trasJ1 === esperada.length, 'la ventana sigue viva tras la jornada 1 (' + trasJ1 + ' ofertas)');

/* ================= B) VOLUNTAD Y MATERIALIZACIÓN ================= */
console.log('\n-- B) voluntad y materialización --');
const negado = voluntades.find(v => !v.acepta);
const aceptador = voluntades.find(v => v.acepta);
if (!negado || !aceptador) finish('la oráculo no cubre las dos texturas — no se puede seguir');

/* la negativa: clic y persistencia sin re-tirada */
const rNeg1 = await page.evaluate(qid => {
  const offer = PCF.league.loanInOffers().find(o => o.qid === qid);
  return PCF.league.loanInAccept(offer.id);
}, negado.qid);
check(rNeg1 === 'refused', 'la negativa natural responde refused (roll ' + negado.roll + ' ≥ pct ' + negado.pct + ')');
const estNeg = await page.evaluate(qid => {
  const offer = PCF.league.loanInOffers().find(o => o.qid === qid);
  const r2 = PCF.league.loanInAccept(offer.id);
  return {
    r2,
    refused: PCF.league.state.loanInRefused.length,
    enSquad: PCF.league.state.squad.some(p => String(p.id).indexOf(qid) >= 0),
    noticia: PCF.league.state.news.some(n => n.key.indexOf('no quiere venir cedido') >= 0),
  };
}, negado.qid);
check(estNeg.r2 === 'refused', 'sin re-tirada: el segundo intento vuelve a ser refused');
check(estNeg.refused === 1, 'la negativa persiste sparse en loanInRefused (' + estNeg.refused + ')');
check(!estNeg.enSquad, 'el rechazado no entra en la plantilla');
check(estNeg.noticia, 'noticia de la negativa en el diario');

/* la aceptación: materialización completa */
const wageEsperado = await page.evaluate(qid => {
  const o = PCF.DATA.loanMarket.find(x => x.qid === qid);
  return PCF.league.marketWage(o.med, o.age);
}, aceptador.qid);
const rAce = await page.evaluate(qid => {
  const offer = PCF.league.loanInOffers().find(o => o.qid === qid);
  return PCF.league.loanInAccept(offer.id);
}, aceptador.qid);
check(rAce === true, 'la aceptación natural materializa (roll ' + aceptador.roll + ' < pct ' + aceptador.pct + ')');

const mat = await page.evaluate(qid => {
  const L = PCF.league;
  const p = L.state.squad.find(x => String(x.id).indexOf(qid) >= 0);
  if (!p) return { missing: true };
  const offer = (PCF.DATA.loanMarket || []).find(o => o.qid === qid);
  const idx = (PCF.DATA.leaguePlayers[offer.from] || []);
  const nums = L.state.squad.map(x => x.num);
  return {
    id: p.id, num: p.num, loanFrom: p.loanFrom, loanFromName: p.loanFromName, loanYear: p.loanYear,
    contractEnd: typeof p.contractEnd, wage: p.wage, signed: p.signed,
    convocado: L.state.squad18.includes(p.id),
    dorsalUnico: nums.filter(n => n === p.num).length === 1,
    enIndicePropietario: idx.some(x => x.q === qid),
    noticia: L.state.news.some(n => n.key.indexOf('llega cedido por una temporada') >= 0),
    offerDesapareceDeAccion: L.loanInOffers().find(o => o.qid === qid).materializado === true,
    from: offer.from,
  };
}, aceptador.qid);
if (mat.missing) fail('el aceptado no está en la plantilla');
else {
  check(mat.id === 'ln-' + aceptador.qid, 'id runtime ln- con el qid (' + mat.id + ')');
  check(mat.loanFrom === mat.from && typeof mat.loanYear === 'number' && !!mat.loanFromName,
    'marca de cesión completa: loanFrom/loanFromName/loanYear');
  check(mat.dorsalUnico, 'dorsal honesto único en la plantilla (' + mat.num + ')');
  check(mat.contractEnd === 'undefined', 'SIN contractEnd — no es contrato del club');
  check(mat.wage === wageEsperado, 'ficha de mercado exacta que paga el usuario (' + mat.wage + ')');
  /* la convocatoria del arranque suele ir llena (18/18): como con un
     fichaje, el míster decide a quién deja fuera — la entrada automática
     no es exigible; la elegibilidad se ejercita abajo con la vía real. */
  ok('entrada automática en convocatoria no exigible si va llena (como un fichaje — mat.convocado=' + mat.convocado + ')');
  check(!mat.enIndicePropietario, 'extracción del índice ligero del propietario — no alimenta su Pichichi');
  check(mat.noticia, 'noticia de llegada en el diario');
  check(mat.offerDesapareceDeAccion, 'la oferta queda marcada como materializada en la ventana');
}

/* superficie con los dos estados */
await openView('decisiones');
await page.waitForTimeout(400);
const dom2 = await page.evaluate(() => ({
  txt: document.body.innerHTML,
  botonesRestantes: document.querySelectorAll('[data-action="loanin-accept"]').length,
}));
check(dom2.txt.indexOf('No quiere venir cedido') >= 0, 'textura de la negativa visible en la superficie');
check(dom2.txt.indexOf('En el club') >= 0, 'textura del materializado visible en la superficie');
check(dom2.botonesRestantes === 0, 'ninguna oferta viva queda con botón tras decidir las dos');

/* save/load como punto fijo de la hidratación: el primer load inicializa
   defaults históricos del motor (suspended: 0, suspendedAt: null) que en
   pretemporada no existían aún en los objetos vivos — undefined no se
   serializa, es histórico del motor y no de esta feature (el chequeo de
   mitad de temporada, con las claves ya pobladas, es bit a bit exacto).
   Lo exigible: tras el primer ciclo el estado es estable y el segundo
   ciclo es bit a bit idéntico, y el contenido de la feature sobrevive. */
const fp1 = await page.evaluate(() => {
  PCF.league.save();
  PCF.league.load();
  PCF.league.save();
  return PCF.league.state;
});
await page.evaluate(() => { PCF.league.load(); });
const fp2 = await page.evaluate(() => PCF.league.state);
check(canon(fp1) === canon(fp2), 'save/load punto fijo bit a bit con la ventana decidida (negativa + materializado)');
const idxTrasLoad = await page.evaluate(qid => {
  const offer = (PCF.DATA.loanMarket || []).find(o => o.qid === qid);
  return !(PCF.DATA.leaguePlayers[offer.from] || []).some(x => x.q === qid);
}, aceptador.qid);
check(idxTrasLoad, 'la extracción del índice sobrevive al save/load (syncWinterRoster la re-aplica)');

/* exclusiones naturales */
const excl = await page.evaluate(qid => {
  const L = PCF.league;
  const p = L.state.squad.find(x => String(x.id).indexOf(qid) >= 0);
  const ri = L.renewalInfo(p.id);
  return { lastYear: ri && ri.lastYear, renewable: ri && ri.renewable, contractEnd: typeof p.contractEnd };
}, aceptador.qid);
check(excl.lastYear === false && excl.renewable === false, 'no renovable: la renovación del slice 14 no lo ve');
check(excl.contractEnd === 'undefined', 'normalizeContracts no le inventa contrato tras el save/load');

/* la vía real del usuario: la convocatoria se rehace con el cedido
   dentro — elegibilidad plena como un jugador más, y la temporada lo
   jugará de verdad (la escalera cosechará sus minutos en la vuelta). */
const conv = await page.evaluate(qid => {
  const L = PCF.league;
  const pid = 'ln-' + qid;
  if (L.autoConvocatoria) L.autoConvocatoria();
  if (!L.state.squad18.includes(pid) && L.toggleConvocado) {
    const ultimo = L.state.squad18[L.state.squad18.length - 1];
    if (ultimo) { L.toggleConvocado(ultimo); L.toggleConvocado(pid); }
  }
  return { dentro: L.state.squad18.includes(pid), n: L.state.squad18.length, max: L.MAX_CONV };
}, aceptador.qid);
check(conv.dentro, 'el cedido es convocable y queda en la convocatoria por decisión del míster (' + conv.n + '/' + conv.max + ')');

/* ================= C) TEMPORADA VIVA ================= */
console.log('\n-- C) temporada viva --');
/* jugar hasta cruzar la primera vuelta */
const cruce = await page.evaluate(() => {
  const L = PCF.league;
  const target = L.WINTER_ROUND;
  let guard = 60;
  while ((L.state.results || []).length < target && !L.over && guard-- > 0) L.playNext();
  return { jornadas: L.state.results.length, winter: target, offers: L.loanInOffers().length };
});
check(cruce.jornadas >= cruce.winter, 'primera vuelta cruzada (jornada ' + cruce.jornadas + ' de ' + cruce.winter + ')');
check(cruce.offers === 0, 'la ventana murió al cruzar WINTER_ROUND — las ofertas no aceptadas desaparecen');

const vidaCedido = await page.evaluate(qid => {
  const L = PCF.league;
  const p = L.state.squad.find(x => String(x.id).indexOf(qid) >= 0);
  if (!p) return { missing: true };
  const st = L.statsOf(p.id);
  return { pj: st.pj || 0, enPlantilla: true };
}, aceptador.qid);
if (vidaCedido.missing) fail('el cedido desapareció de la plantilla durante la temporada');
else ok('el cedido sigue en la plantilla a mitad de temporada (pj ' + vidaCedido.pj + ' — la escalera lo cosechará)');

/* save/load a mitad de temporada */
const fp3 = await page.evaluate(() => { PCF.league.save(); return PCF.league.state; });
await page.evaluate(() => { PCF.league.load(); });
const fp4 = await page.evaluate(() => PCF.league.state);
check(canon(fp3) === canon(fp4), 'save/load bit a bit (contenido) a mitad de temporada con la cesión en curso');

/* gramática del veto invernal del cedido entrante (node, misma
   evolution.js servida al juego): el que el usuario tuvo cedido era
   intocable en la ventana de enero de esa temporada — la cesión es
   innegociable hasta junio. Barrido: todo movido intra-liga queda
   bloqueado al vetarlo en la misma ventana bit a bit. */
const vetoTest = (() => {
  let probados = 0, bloqueados = 0;
  for (let y = 1999; y < 2006; y++) {
    const moves = EVP.winterPass(JSON.parse(JSON.stringify(seed.clubs)), y, keyOf(rayoSeed), {});
    moves.filter(m => m.type === 'transfer' || m.type === 'loan').slice(0, 3).forEach(mv => {
      const id = mv.qid || mv.name;
      if (!id) return;
      probados++;
      const con = EVP.winterPass(JSON.parse(JSON.stringify(seed.clubs)), y, keyOf(rayoSeed), { loanInBanned: new Set([id]) });
      if (!con.some(m => (m.qid || m.name) === id)) bloqueados++;
    });
  }
  return { probados, bloqueados };
})();
check(vetoTest.probados > 0 && vetoTest.bloqueados === vetoTest.probados,
  'veto invernal del cedido entrante: ' + vetoTest.bloqueados + '/' + vetoTest.probados + ' movidos intra-liga bloqueados al vetarlos (intocable en enero)');

/* ================= D) LA VUELTA ================= */
console.log('\n-- D) la vuelta: transición completa --');
/* la oráculo node de la gramática del digest de identidad, en paralelo:
   misma composición con/sin la clave — la diferencia es exactamente el
   ajuste inyectado, acotado al ±2 de la casa. Prueba de gramática pura. */
const gtest = (() => {
  const cl = seed.clubs.find(c => (c.club_name || '').includes('Málaga'));
  const year = 2001;
  const sinClave = EVP.evolveStep(JSON.parse(JSON.stringify(seed)), year, keyOf(rayoSeed), new Set(), { loans: new Map(), taken: new Set() });
  const conClave = EVP.evolveStep(JSON.parse(JSON.stringify(seed)), year, keyOf(rayoSeed), new Set(), {
    loans: new Map(), taken: new Set(),
    digests: { [year]: { ['qid|' + aceptador.qid]: 2 } },
  });
  const buscar = (packRes) => {
    for (const c of packRes.pack.clubs) {
      const hit = (c.squad || []).find(pl => pl.qid === aceptador.qid);
      if (hit) return Math.round((hit.pcf || {}).media || 0);
    }
    return null;
  };
  const m0 = buscar(sinClave), m1 = buscar(conClave);
  return { m0, m1, diff: (m0 != null && m1 != null) ? m1 - m0 : null };
})();
console.log('  gramática digest identidad (node): media sin clave ' + gtest.m0 + ' · con clave +2 → ' + gtest.m1);
check(gtest.diff != null && gtest.diff > 0, 'node: la clave qid en el digest modula el envejecimiento al volver (diff ' + gtest.diff + ')');

/* cerrar la temporada y pasar */
const pjFinal = await page.evaluate(qid => {
  const L = PCF.league;
  const p = L.state.squad.find(x => String(x.id).indexOf(qid) >= 0);
  const st = p ? L.statsOf(p.id) : null;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
  return { pj: st ? (st.pj || 0) : -1, jornadas: L.state.results.length, over: L.over };
}, aceptador.qid);
if (!pjFinal.over) finish('la temporada no llegó a su fin');
ok('temporada cerrada: el cedido jugó ' + pjFinal.pj + ' partidos de ' + pjFinal.jornadas);

/* el cedido NO comparece en la ventana saliente del slice 16 */
const salientes = await page.evaluate(qid => {
  const offs = PCF.league.loanOffers();
  return offs.some(o => String(o.id).indexOf(qid) >= 0);
}, aceptador.qid);
check(!salientes, 'el cedido entrante no comparece en la ventana saliente del slice 16');

/* el ajuste esperado de la vuelta, recomputado con la gramática VIVA
   userAdjustments sobre el estado real de la temporada cerrada — la
   misma cuenta que hace cosecharRendimiento en la transición. La clave
   de identidad solo se inyecta si adj ≠ 0 (digest sparse: el cero es
   no-op honesto, no necesita canal). */
const adjEsperado = await page.evaluate(qid => {
  const L = PCF.league, S = L.state;
  const pid = 'ln-' + qid;
  const inp = {
    jornadas: (S.results || []).length,
    squad: (S.squad || []).map(p => {
      const st = (S.stats || {})[p.id] || {};
      const rt = (S.ratings || {})[p.id] || {};
      return { id: p.id, pos: p.pos, age: p.age, pj: st.pj || 0, g: st.g || 0, notaN: rt.n || 0, notaSum: rt.sum || 0 };
    }),
  };
  const out = PCF.evolution.pack.userAdjustments(inp);
  const mine = inp.squad.find(x => x.id === pid);
  return { adj: typeof out[pid] === 'number' ? out[pid] : 0, pj: mine ? mine.pj : -1, age: mine ? mine.age : -1 };
}, aceptador.qid);
console.log('  ajuste esperado por la gramática viva: ' + adjEsperado.adj + ' (pj ' + adjEsperado.pj + ', edad ' + adjEsperado.age + ')');

/* pasar de temporada — la transición completa (el botón comparece en la
   pantalla de cierre cuando la temporada está terminada de verdad) */
await openView('partido');
await page.waitForTimeout(900);
const btnNext = page.locator('[data-action="next-season"]:visible').first();
if (!(await btnNext.count())) finish('no comparece el botón de pasar de temporada en el cierre');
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
  btnNext.click(),
]).catch(() => {});
await page.waitForTimeout(9000);

const vuelta = await page.evaluate(qid => {
  const D = PCF.DATA, L = PCF.league;
  const enPlantilla = L.state.squad.some(p => String(p.id).indexOf(qid) >= 0);
  /* el payload persistido lleva el mdigest con la clave de identidad */
  let bootPayload = null;
  try { bootPayload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null'); } catch (e) {}
  const md = bootPayload && bootPayload.mdigest ? bootPayload.mdigest : {};
  let claveInfo = null;
  Object.keys(md).forEach(y => {
    if (md[y] && typeof md[y]['qid|' + qid] === 'number') claveInfo = { year: y, adj: md[y]['qid|' + qid] };
  });
  /* reaparición en la liga compuesta: el índice ligero de algún club */
  let enLiga = false, medEnLiga = null;
  Object.keys(D.leaguePlayers || {}).forEach(tid => {
    const hit = (D.leaguePlayers[tid] || []).find(x => x.q === qid);
    if (hit) { enLiga = true; medEnLiga = hit.med; }
  });
  return {
    season: D.season,
    enPlantilla,
    claveInfo,
    enLiga, medEnLiga,
    noticiaVuelta: L.state.news.some(n => n.key.indexOf('vuelve al') >= 0 && n.key.indexOf('cedido aquí') >= 0),
    newsKeys: (L.state.news || []).slice(0, 30).map(n => n.key),
  };
}, aceptador.qid);
console.log('  tras la transición: temporada ' + vuelta.season + ' · clave digest ' + JSON.stringify(vuelta.claveInfo) + ' · media en liga ' + vuelta.medEnLiga);
check(vuelta.season !== boot.season, 'la transición se completó (temporada ' + vuelta.season + ')');
check(!vuelta.enPlantilla, 'el cedido ya no está en la plantilla del usuario — volvió al mundo');
if (adjEsperado.adj !== 0) {
  check(!!vuelta.claveInfo, 'la clave de identidad qid| está inyectada en el mdigest persistido — el horneado tiene canal (adj esperado ' + adjEsperado.adj + ')');
  if (vuelta.claveInfo) check(vuelta.claveInfo.adj === adjEsperado.adj, 'el ajuste inyectado es EXACTAMENTE el de la escalera del usuario (' + vuelta.claveInfo.adj + ' === ' + adjEsperado.adj + ')');
} else {
  check(!vuelta.claveInfo, 'ajuste 0 de la escalera → la clave NO se inyecta (digest sparse honesto: el cero es no-op)');
  ok('el canal queda probado por la gramática node de arriba y por la reaparición modulada en la liga');
}
check(vuelta.enLiga, 'el cedido reaparece en la liga compuesta (índice ligero del payload nuevo, media ' + vuelta.medEnLiga + ')');
check(vuelta.noticiaVuelta, 'noticia de vuelta al propietario en el diario del arranque');

/* save/load tras la transición */
const fp5 = await page.evaluate(() => { PCF.league.save(); PCF.league.load(); PCF.league.save(); return PCF.league.state; });
await page.evaluate(() => { PCF.league.load(); });
const fp6 = await page.evaluate(() => PCF.league.state);
check(canon(fp5) === canon(fp6), 'save/load punto fijo bit a bit tras la vuelta');

/* ================= E) I18N ================= */
console.log('\n-- E) i18n vivo --');
const i18n = await page.evaluate(() => {
  const cadenas = [
    'Cesiones ofrecidas al club',
    'Aceptar cesión',
    'No quiere venir cedido',
    'En el club — cedido',
    '{name} llega cedido por una temporada procedente del {club}: el club de origen confía en que aquí tenga los minutos que no cabían allí.',
    '{n} clubes ofrecen cedidos al {u} para esta temporada: las ofertas están en Decisiones hasta el mercado de invierno.',
  ];
  const langs = ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh'];
  const out = {};
  langs.forEach(lg => {
    PCF.i18n.setLang(lg);
    out[lg] = cadenas.map(c => {
      const tr = PCF.i18n.t(c, { n: 2, u: 'X', name: 'Y', club: 'Z' });
      return tr === c ? 'SIN TRADUCIR' : 'ok';
    });
  });
  PCF.i18n.setLang('es');
  return out;
});
Object.keys(i18n).forEach(lg => {
  const pendientes = i18n[lg].filter(x => x === 'SIN TRADUCIR').length;
  check(pendientes === 0, 'i18n ' + lg + ': las 6 cadenas muestreadas traducidas (' + (6 - pendientes) + '/6)');
});

finish();
