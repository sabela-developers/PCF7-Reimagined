/* smoke-cesiones-segunda.mjs — harness e2e del slice 20 del tronco
   mundo-vivo: LAS CESIONES CON EL USUARIO EN SEGUNDA, en las dos
   direcciones del préstamo. La arcada: Numancia 2000/01 farolillo
   forzado → la temporada de plata con el mercado de cesiones VIVO.

   Verificación pre-registrada en docs/ENTRE-TEMPORADAS.md (slice 20):

   ENTRANTE (las ofertas del grande hacia el club de plata):
   · control de fábrica: la bolsa del Numancia en Primera (T0) es
     exactamente la de la oráculo node sobre la semilla — el cambio de
     packboot es un no-op bit a bit para el usuario de Primera
   · en Segunda la bolsa EXISTE y es exacta contra la recomputación
     independiente de la gramática sobre los inputs capturados de la
     derivación real (envoltorio del harness sobre EVP.loanMarket —
     instrumentación del harness, cero cambios de producción)
   · textura del escalón: los propietarios de las ofertas NO están en la
     división del usuario (son clubes de Primera — el cedido que baja) y
     cada uno supera la media simple del usuario en más de un punto,
     verificado sobre las medias capturadas del censo
   · voluntad exacta: la tirada REP.loanRoll del jugador contra el pct
     de la fuerza viva del usuario — la aceptación y la negativa son las
     de la gramática, ni teatro ni aleatoriedad nueva
   · materialización en caliente: id ln-, marca loanFrom/loanFromName/
     loanYear, sin contractEnd, wage de mercado exacto, dorsal honesto
   · control de extracción cruzada: el propietario está FUERA de la
     liga del usuario — el índice ligero no tiene entrada suya y nada se
     rompe (la extracción intra-división queda cubierta por
     smoke-cesiones-entrantes en Primera: el código es division-ciego)
   · el cedido entrante JUEGA la temporada de plata (la textura medida
     de la era: los cedidos que bajaban eran titulares, no decorado)
   · la vuelta: fuera de la plantilla nueva, clave qid| del mdigest
     inyectada con el ajuste EXACTO de la escalera viva userAdjustments,
     noticia de vuelta con la textura del desenlace, y la gramática del
     digest verificada en node puro (misma composición con/sin clave)
   · la bolsa se REGENERA en la temporada siguiente de plata (no es un
     accidente de una sola temporada)

   SALIENTE (la cesión del club de plata hacia un compañero de división):
   · la bolsa de destinos es la propia división menos el usuario — nunca
     la otra división — verificado contra recomputación independiente
     in-page sobre los datos vivos
   · destino estrictamente más débil que el usuario y encaje med+3,
     determinista por el hash |loandest|
   · la cirugía de elegibilidad del slice 16 reproduce la ventana en
     Segunda: las ofertas son exactamente las de la gramática
   · voluntad exacta de la ida, transporte en payload.userLoans con la
     metadata del destino intra-división, salida de la plantilla y
     noticia factual

   TRANSVERSAL: save/load bit a bit en los puntos clave; cero errores JS;
   sin cadenas i18n nuevas en el slice (la ventana ya existía — lo que
   cambia es que comparece en Segunda), así que la familia de idiomas la
   cubren los harnesses de los slices 16-17.

   OJO harness: el selector de temporada es un panel plegable
   ([data-ts="ypanel"]). La simulación de temporada usa el azar vivo del
   motor — las aserciones sobre minutos son de umbral documentado, las
   de gramática son exactas contra recomputación. Sale con código 1 si
   hay fallos. Uso:
     node tools/visual/smoke-cesiones-segunda.mjs [url] */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);

/* ---------- oráculo node con la evolution.js del juego ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const REP = EV.reputation;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const keyOf = c => c.club_qid || c.club_wikipedia_title;
const numSeed = seed.clubs.find(c => (c.club_name || '').includes('Numancia'));

/* control de fábrica T0: la bolsa del Numancia en Primera con la
   gramática viva sobre los inputs exactos del arranque semilla */
function bolsaEsperada(clubSeed, year) {
  const usu = clubSeed.squad.map(p => ({ pos: p.position, med: Math.round((p.pcf || {}).media || 60) }));
  return EVP.loanMarket(seed.clubs.filter(c => c.club_wikipedia_title), keyOf(clubSeed), usu, year, []);
}
const esperadaT0 = bolsaEsperada(numSeed, 2000);

/* JSON canonicalizado: comparación de contenido estable (histórico del
   motor: el orden de inserción de claves puede cambiar en re-hidratación) */
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
/* la forma comparable de una oferta de la bolsa entrante: los campos de
   identidad exactos. Los nombres llevan shaping de display en el payload
   (displayName/aliasClub del packboot) — se verifican como textura no
   vacía, no como igualdad bit a bit (la gramática selecciona identidad,
   no decoración). */
function formaOferta(o) {
  return { qid: o.qid || null, med: o.med, pot: o.pot, age: o.age, pos: o.pos, from: o.from };
}

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
let passes = 0;
const ok = m => { passes++; console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };
const check = (c, m) => { if (c) ok(m); else fail(m); };
const finish = m => { console.log('FIN: ' + m); browser.close().finally(() => process.exit(1)); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text().slice(0, 160)); });

async function arranqueCarrera(year, clubRe) {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(600);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(1500);
  const ypanel = page.locator('[data-ts="ypanel"]');
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
  const yr = page.locator('[data-ts="year:' + year + '"]').first();
  if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
  await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
  await page.locator('.ts-club', { hasText: clubRe }).first().click();
  await page.waitForTimeout(300);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(5000);
}
async function simularTemporada() {
  return page.evaluate(() => {
    const L = PCF.league;
    let guard = 400;
    while (!L.over && guard-- > 0) {
      /* indulto del palco: el cese congela la temporada y el harness
         mide las cesiones, no la paciencia de la junta */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
    const fx = !L.over && L.fixtureAt ? L.fixtureAt(L.state.ev) : null;
    return { over: L.over, jornadas: L.state.results.length,
      ev: L.state.ev, fired: !!(L.state.board && L.state.board.fired),
      pending: L.preseasonPending ? L.preseasonPending() : null,
      fixture: fx ? { comp: fx.comp, h: fx.h, a: fx.a } : null };
  });
}
async function forzarTablaPos(posUser) {
  return page.evaluate(({ posUser }) => {
    const L = PCF.league;
    const D = PCF.DATA;
    const ids = D.teams.map((t) => t.id);
    const user = D.userTeam;
    const resto = ids.filter((id) => id !== user);
    resto.forEach((id, i) => {
      L.state.table[id].pts = i < posUser - 1 ? 90 - i : 30 - i;
    });
    L.state.table[user].pts = 50;
    return L.standings().map((r) => r.team.id);
  }, { posUser });
}
async function hacerTransicion() {
  /* una pantalla auto-abierta (pretemporada del arranque, cese, futuro…)
     tapa el escritorio y el data-open no se alcanza: capas cerradas antes */
  for (let ci = 0; ci < 4; ci++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
  await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
  await page.waitForTimeout(600);
  await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
  await page.waitForTimeout(800);
  const hayBoton = await page.evaluate(() => !!document.querySelector('[data-action="next-season"]'));
  if (!hayBoton) return false;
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
  await page.waitForTimeout(8000);
  return true;
}
/* envoltorio de captura de la derivación entrante — instrumentación del
   harness sobre EVP.loanMarket (patrón smoke-yoyo, cero producción):
   persiste los INPUTS completos y el resultado en localStorage para la
   recomputación independiente posterior en node */
async function instalarCaptura() {
  await page.evaluate(() => {
    const EVP = PCF.evolution.pack;
    if (!EVP || EVP.loanMarket.__cap) return;
    const orig = EVP.loanMarket;
    const wrap = function (clubs, userKey, usuEntries, year, excl) {
      const r = orig.apply(this, arguments);
      try {
        const prev = JSON.parse(localStorage.getItem('smoke20-caplm') || '[]');
        prev.push({
          year, userKey, usuEntries,
          clubs: JSON.parse(JSON.stringify(clubs.map(c => ({
            key: c.club_qid || c.club_wikipedia_title,
            club_wikipedia_title: c.club_wikipedia_title,
            club_qid: c.club_qid,
            club_name: c.club_name,
            squad: c.squad,
          })))),
          excl: [...(excl instanceof Set ? excl : new Set(excl || []))],
          result: JSON.parse(JSON.stringify(r)),
        });
        localStorage.setItem('smoke20-caplm', JSON.stringify(prev));
      } catch (e) { /* captura best-effort */ }
      return r;
    };
    wrap.__cap = true;
    EVP.loanMarket = wrap;
  });
}
async function leerCapturas() {
  return page.evaluate(() => JSON.parse(localStorage.getItem('smoke20-caplm') || '[]'));
}
/* recomputación independiente en node de la gramática sobre los inputs
   capturados — verdad cruzada real contra la derivación de producción */
function recomputarBolsa(cap) {
  const clubs = cap.clubs.map(c => {
    const cc = Object.assign({}, c);
    /* la gramática censa por club_wikipedia_title — la captura lo preserva */
    return cc;
  });
  return EVP.loanMarket(clubs, cap.userKey, cap.usuEntries, cap.year, cap.excl || []);
}

console.log('== smoke-cesiones-segunda: las dos direcciones del préstamo en la plata ==');

/* ---------- oráculo node del control de fábrica ---------- */
console.log('oráculo T0 Numancia en Primera: ' + (esperadaT0.map(o => o.name + ' ←' + o.fromName).join(' · ') || '(vacío)'));
check(esperadaT0.length > 0, 'el control de fábrica tiene bolsa en la semilla (Numancia, club chico de Primera)');

await arranqueCarrera('2000/2001', /numancia/i);

/* ================= A) CONTROL DE FÁBRICA — T0 EN PRIMERA ================= */
console.log('\n-- A) control de fábrica: la bolsa de Primera no se movió --');
const t0 = await page.evaluate(() => {
  const D = PCF.DATA;
  return {
    div: D.div || 1,
    season: D.season,
    loanMarket: (D.loanMarket || []).map(o => ({ qid: o.qid, name: o.name, med: o.med, pot: o.potential, age: o.age, pos: o.pos, from: o.from, fromName: o.fromName })),
  };
});
check(t0.div === 1, 'arranque en Primera (div 1)');
check(canon(t0.loanMarket.map(formaOferta)) === canon(esperadaT0.map(formaOferta)),
  'la bolsa T0 del navegador es EXACTAMENTE la de la oráculo node — no-op bit a bit en Primera: ' + t0.loanMarket.map(o => o.name + ' ←' + o.fromName).join(' · '));

/* ================= B) LA ARCADA DEL DESCENSO ================= */
console.log('\n-- B) el descenso forzado a la plata --');
await page.evaluate(() => localStorage.removeItem('smoke20-caplm'));
await instalarCaptura();
const simT0 = await simularTemporada();
if (!simT0.over) { console.log('  DIAG T0:', JSON.stringify(simT0)); finish('la temporada T0 no llegó a su fin'); }
const tablaT0 = await forzarTablaPos(20);
ok('temporada T0 cerrada (' + simT0.jornadas + ' jornadas), farolillo forzado — cola: ' + tablaT0.slice(-3).join(','));
if (!await hacerTransicion()) finish('no apareció next-season en el cierre de T0');

/* ================= C) T+1 — LA BOLSA ENTRA EN SEGUNDA ================= */
console.log('\n-- C) T+1: el mercado de cesiones VIVO en la plata --');
const t1 = await page.evaluate(() => {
  const D = PCF.DATA, L = PCF.league;
  return {
    season: D.season, div: D.div || 1, leagueName: D.leagueName,
    teamsIds: (D.teams || []).map(t => t.id),
    loanMarket: (D.loanMarket || []).map(o => ({ qid: o.qid, name: o.name, med: o.med, pot: o.potential, age: o.age, pos: o.pos, from: o.from, fromName: o.fromName, repOrigen: o.repOrigen })),
    userStr: PCF.evolution.pack.strengthOfSquad(L.state.squad),
    comparece: !!(D.loanMarket && D.loanMarket.length),
  };
});
check(t1.div === 2, 'la temporada de plata arranca en Segunda (div 2, ' + t1.season + ')');
check(/segunda/i.test(t1.leagueName || ''), 'la liga es la Segunda División: «' + t1.leagueName + '»');
check(t1.comparece, 'LA FIRMA DEL SLICE: la bolsa entrante comparece con el usuario en Segunda — antes era degradación vacía');

const caps1 = await leerCapturas();
const cap1 = caps1[caps1.length - 1];
check(!!cap1, 'la captura de la derivación real existe (envoltorio del harness)');
if (cap1) {
  check(cap1.userKey === 'Q12158', 'el censo se deriva para el Numancia (Q12158) — year ' + cap1.year);
  /* el censo de entrada incluye al propio club del usuario — correcto por
     construcción: la gramática lo excluye explícitamente («uno no se cede
     a sí mismo») y el escalón lo imposibilitaría de todos modos */
  check(t1.loanMarket.every(o => o.from !== cap1.userKey), 'el resultado nunca tiene al propio usuario como origen — la gramática excluye «uno no se cede a sí mismo»');
  /* recomputación independiente de la gramática sobre los inputs reales */
  const recomp = recomputarBolsa(cap1);
  const servidas = t1.loanMarket.map(formaOferta);
  check(canon(servidas) === canon(recomp.map(formaOferta)),
    'la bolsa servida es EXACTAMENTE la recomputación independiente de la gramática sobre los inputs capturados: ' + t1.loanMarket.map(o => o.name + ' ←' + o.fromName).join(' · '));
  check(t1.loanMarket.every(o => typeof o.name === 'string' && o.name.length > 2 && typeof o.fromName === 'string' && o.fromName.length > 2),
    'los nombres servidos viajan con el shaping de display (textura no vacía)');
  /* la textura del escalón, verificada sobre las medias capturadas */
  const usuAvg = cap1.usuEntries.reduce((a, e) => a + e.med, 0) / Math.max(1, cap1.usuEntries.length);
  const avgDe = {};
  cap1.clubs.forEach(c => {
    const meds = (c.squad || []).map(p => Math.round((p.pcf || {}).media || 60));
    avgDe[c.key] = meds.length ? meds.reduce((a, m) => a + m, 0) / meds.length : 60;
  });
  const escalones = t1.loanMarket.map(o => ({ from: o.fromName, avg: avgDe[o.from], dif: avgDe[o.from] - usuAvg }));
  console.log('  escalón capturado — usuAvg ' + usuAvg.toFixed(2) + ' · propietarios: ' + escalones.map(e => e.from + ' ' + e.avg.toFixed(1) + ' (+' + e.dif.toFixed(1) + ')').join(' · '));
  check(escalones.every(e => e.dif > 1), 'todo propietario supera el escalón estricto (media simple del usuario +1) — medido sobre el censo real');
  check(t1.loanMarket.every(o => t1.teamsIds.indexOf(o.from) < 0),
    'NINGÚN propietario está en la división del usuario: el cedido que BAJA de Primera — la textura mayoritaria medida de la era');
  check(t1.loanMarket.every(o => o.age >= 18 && o.age <= 23), 'el perfil es el joven 18-23 del grande (la perla en desuso, no el veterano)');
}

/* voluntad exacta contra la gramática viva */
const voluntades = await page.evaluate((lm) => {
  const REP = PCF.evolution.reputation;
  const EVP = PCF.evolution.pack;
  const userStr = EVP.strengthOfSquad(PCF.league.state.squad);
  const seasonYear = parseInt(PCF.DATA.season, 10) || 2000;
  return lm.map(o => {
    const seedS = (o.qid || String(o.raw || '').toLowerCase()) + '|lin-dec|';
    const roll = REP.loanRoll(seedS, seasonYear);
    const pct = REP.loanPct(userStr);
    return { name: o.name, qid: o.qid, roll, pct, acepta: roll < pct };
  });
}, t1.loanMarket);
console.log('  voluntades de la bolsa: ' + voluntades.map(v => v.name + ' roll ' + v.roll + ' vs pct ' + v.pct + ' → ' + (v.acepta ? 'ACEPTA' : 'NIEGA')).join(' · '));
check(voluntades.every(v => typeof v.roll === 'number' && typeof v.pct === 'number'), 'las tiradas de voluntad son las de la gramática REP viva');
const algunAcepta = voluntades.find(v => v.acepta);
if (!algunAcepta) finish('ningún ofrecido acepta en esta corrida — mundo a la deriva, revisar la bolsa');

/* la oferta del diario comparece antes de la ventana */
const noticiaBolsa = await page.evaluate(() => (PCF.league.state.news || []).some(n => n.key.indexOf('clubes ofrecen cedidos') >= 0));
check(noticiaBolsa, 'el diario del arranque anuncia las ofertas de cesión en la plata');

/* aceptación y materialización en caliente */
const aceptada = await page.evaluate(() => {
  const L = PCF.league;
  const ofertas = L.loanInOffers ? L.loanInOffers() : [];
  for (const o of ofertas) {
    const r = L.loanInAccept(o.id);
    if (r === true) return { aceptado: o.name, id: o.id, qid: o.qid, from: o.from, fromName: o.fromName, med: o.med, age: o.age };
  }
  return null;
});
check(!!aceptada, 'la aceptación funciona en la ventana de plata: ' + (aceptada && aceptada.aceptado));
if (!aceptada) finish('sin aceptación no hay arco entrante que verificar');

const wageEsperado = await page.evaluate(qid => {
  const o = (PCF.DATA.loanMarket || []).find(x => x.qid === qid) || {};
  return PCF.league.marketWage(o.med, o.age);
}, aceptada.qid);

const mat = await page.evaluate(qid => {
  const L = PCF.league, D = PCF.DATA;
  const p = (L.state.squad || []).find(x => String(x.id).indexOf(qid) >= 0);
  const numeros = new Set((L.state.squad || []).filter(x => x !== p).map(x => x.num));
  return {
    id: p && p.id, name: p && p.name, num: p && p.num,
    loanFrom: p && p.loanFrom, loanFromName: p && p.loanFromName, loanYear: p && p.loanYear,
    contractEndType: p ? typeof p.contractEnd : 'ausente',
    wage: p && p.wage,
    numLibre: p ? !numeros.has(p.num) : false,
    indicePropietario: p ? (D.leaguePlayers && Array.isArray(D.leaguePlayers[p.loanFrom]) ? 'EN la liga' : null) : 'sin jugador',
    news: (L.state.news || []).map(n => n.key),
  };
}, aceptada.qid);
check(mat.id === 'ln-' + aceptada.qid, 'materialización en caliente: id de préstamo ln- (' + mat.id + ')');
check(mat.loanFrom === aceptada.from && mat.loanFromName === aceptada.fromName, 'marca de origen exacta: ' + mat.loanFromName);
check(typeof mat.loanYear === 'number', 'marca loanYear del año de la cesión (' + mat.loanYear + ')');
check(mat.contractEndType === 'undefined', 'SIN contractEnd: el contrato vive en el club de origen, no aquí');
check(mat.wage === wageEsperado, 'ficha de mercado exacta que paga el usuario (' + mat.wage + ')');
check(mat.numLibre, 'dorsal honesto sin colisión (' + mat.num + ')');
check(mat.indicePropietario === null,
  'control de extracción cruzada: el propietario está FUERA de la liga del usuario — el índice no le tiene y nada se rompe');
check(mat.news.some(k => k.indexOf('llega cedido por una temporada') >= 0), 'noticia factual de llegada en el diario');

/* save/load bit a bit en la ventana */
const sl1 = await page.evaluate(() => {
  const pre = JSON.stringify(PCF.league.state.squad.map(p => p.id));
  const saved = PCF.league.save();
  const loaded = saved ? PCF.league.load() : false;
  const post = JSON.stringify(PCF.league.state.squad.map(p => p.id));
  const lo = JSON.stringify(PCF.league.state.loanIn || []);
  return { saved, loaded, okState: pre === post, lo };
});
check(sl1.saved && sl1.loaded && sl1.okState, 'save/load bit a bit en la ventana de plata con la cesión aceptada');

/* ================= D) LA TEMPORADA DE PLATA ================= */
console.log('\n-- D) la temporada de plata: el cedido juega, la ventana saliente vive --');
const simT1 = await simularTemporada();
if (!simT1.over) { console.log('  DIAG T1:', JSON.stringify(simT1)); finish('la temporada de plata no llegó a su fin'); }
const finT1 = await page.evaluate((qid) => {
  const L = PCF.league;
  const pid = 'ln-' + qid;
  const st = (L.state.stats || {})[pid] || {};
  return {
    pj: st.pj || 0,
    jornadas: L.state.results.length,
    enSalientes: (L.loanOffers ? L.loanOffers() : []).some(o => String(o.id).indexOf(qid) >= 0),
  };
}, aceptada.qid);
console.log('  el cedido jugó ' + finT1.pj + ' partidos de ' + finT1.jornadas + ' en la plata');
check(finT1.pj >= 10, 'el cedido entrante JUEGA la temporada de plata (' + finT1.pj + ' pj — la textura medida de la era: titular, no decorado; umbral amplio por el azar de la simulación)');
check(!finT1.enSalientes, 'el cedido entrante no comparece en la ventana saliente (control del slice 17 sostenido en Segunda)');

/* la ventana saliente con cirugía de elegibilidad — patrón slice 16 */
const cirugia = await page.evaluate(() => {
  const L = PCF.league, S = L.state;
  const target = L.contractTargetYear();
  const jov = (S.squad || []).filter(p => p && !p.loanFrom && p.age != null && p.age <= 23);
  const elegidos = [];
  /* dos perlas con contrato largo forzado y sin minutos: los cedibles */
  jov.slice().sort((a, b) => ((b.potential || b.med) - (a.potential || a.med))).slice(0, 2).forEach(p => {
    if (!S.stats[p.id]) S.stats[p.id] = { pj: 0, g: 0 };
    S.stats[p.id].pj = 0;
    p.contractEnd = target + 3;
    elegidos.push({ id: p.id, name: p.name, med: p.med, pot: p.potential || p.med });
  });
  /* el resto de jóvenes: minutos altos para que no contaminen la ventana */
  jov.forEach(p => {
    if (elegidos.some(e => e.id === p.id)) return;
    if (!S.stats[p.id]) S.stats[p.id] = { pj: 0, g: 0 };
    S.stats[p.id].pj = 99;
  });
  return { target, elegidos };
});
ok('cirugía de elegibilidad aplicada en la plata: ' + cirugia.elegidos.map(e => e.name).join(' · ') + ' sin minutos y con contrato largo');

const salientes = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA;
  const userStr = PCF.evolution.pack.strengthOfSquad(L.state.squad);
  /* recomputación INDEPENDIENTE de la gramática saliente sobre los datos
     vivos — la bolsa correcta en Segunda es la propia división menos el
     usuario (la verdad del slice 20) */
  const bag = (D.teams || []).filter(t => t && t.id !== D.userTeam && typeof t.strength === 'number');
  const out = [];
  L.state.squad.forEach(pp => {
    if (!pp || pp.loanFrom) return;
    if (pp.age == null || pp.age > 23) return;
    const share = (((L.state.stats || {})[pp.id] || {}).pj || 0) / Math.max(1, L.state.results.length);
    if (share >= 0.30) return;
    if (typeof pp.contractEnd !== 'number' || !isFinite(pp.contractEnd)) return;
    if (pp.contractEnd < L.contractTargetYear() + 2) return;
    const pool = bag
      .filter(tm => tm.strength < userStr && tm.strength <= (pp.med || 65) + 3)
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
    if (!pool.length) return;
    const ss = String(pp.id || '');
    const mq = /-[py]\d+$/.test(ss) ? null : /Q\d+/.exec(ss);
    const seedStr = (mq && mq[0]) || String(pp.raw || pp.name || 'x');
    const hv = PCF.evolution.hash(seedStr + '|loandest|' + (parseInt(PCF.DATA.season, 10) || 2000));
    const dest = pool[hv % pool.length];
    out.push({ id: pp.id, destId: dest.id, destStr: dest.strength, pot: pp.potential || pp.med, med: pp.med });
  });
  const esperadas = out.sort((a, b) => (b.pot - a.pot) || (b.med - a.med)).slice(0, 2);
  const vivas = L.loanOffers().map(o => ({ id: o.id, name: o.name, med: o.med, destId: o.destId, destName: o.destName, destStr: o.destStr }));
  return {
    esperadas, vivas, userStr,
    poolTam: bag.filter(tm => tm.strength < userStr).length,
    bagIds: bag.map(t => t.id),
    teamsUser: D.userTeam,
  };
});
console.log('  userStr vivo ' + salientes.userStr + ' · clubes más débiles en la propia división: ' + salientes.poolTam);
const fondoSinBolsa = salientes.poolTam === 0 && salientes.userStr <= 56;
if (fondoSinBolsa) {
  /* el usuario ES el fondo de la división comprimida (userStr ≤56):
     no existen clubes más débiles intra-división — la bolsa vacía es
     la textura real que el control negativo documenta, no degradación */
  ok('la bolsa saliente está honestamente vacía para el fondo de la plata (userStr ' + salientes.userStr + ', 0 clubes más débiles en la propia división — la textura real medida)');
  check(salientes.vivas.length === 0, 'y la ventana saliente comparece vacía como manda la gramática (' + salientes.vivas.length + ' ofertas)');
} else {
  check(salientes.poolTam > 0, 'LA BOLSA SALIENTE EXISTE en la plata: clubes de la propia división más débiles que el usuario (' + salientes.poolTam + ' destinos potenciales)');
  check(salientes.vivas.length > 0, 'la ventana saliente comparece en Segunda con la cirugía: ' + salientes.vivas.map(v => v.name + ' →' + v.destName).join(' · '));
}
const idsVivas = salientes.vivas.map(o => o.id).sort();
const idsEsp = salientes.esperadas.map(o => o.id).sort();
check(JSON.stringify(idsVivas) === JSON.stringify(idsEsp),
  'las ofertas salientes son exactamente las de la gramática recomputada (' + idsVivas.join(',') + (JSON.stringify(idsVivas) === JSON.stringify(idsEsp) ? '' : ' ≠ esp ' + idsEsp.join(',')) + ')');
const destOk = salientes.vivas.every(o => {
  const e = salientes.esperadas.find(x => x.id === o.id);
  return e && e.destId === o.destId && e.destStr === o.destStr;
});
check(destOk, 'destinos deterministas exactos contra el hash |loandest| de la recomputación');
check(salientes.vivas.every(o => salientes.bagIds.indexOf(o.destId) >= 0),
  'LA VERDAD DEL SLICE: todo destino es un club de la PROPIA división — nunca la otra');
check(salientes.vivas.every(o => o.destStr < salientes.userStr),
  'todo destino es estrictamente más débil que el usuario (el chico no sube ni se mueve en horizontal)');
check(salientes.vivas.every(o => o.destStr <= o.med + 3), 'encaje de nivel med+3 sostenido en la plata');

/* controles de textura pre-registrados en el diseño, sobre la división
   viva: el grande descendido (str 82-84, el Atlético de los años de
   plata) tiene la bolsa entera; el club establecido comprimido a la
   fuerza sintética (52) no tiene ninguno — su flujo real va a
   categorías sin modelar (el 86% medido) y aquí no se inventan clubes */
const textura = await page.evaluate(() => {
  const D = PCF.DATA;
  const bag = (D.teams || []).filter(t => t && t.id !== D.userTeam && typeof t.strength === 'number');
  const para = (userStr, med) => bag.filter(tm => tm.strength < userStr && tm.strength <= med + 3).length;
  return {
    grande82: para(82, 70),
    establecido52: para(52, 70),
    total: bag.length,
  };
});
check(textura.grande82 >= textura.total - 1, 'control de textura del grande descendido: con str 82 la bolsa es entera (' + textura.grande82 + '/' + textura.total + ' — el Atlético que cede estando en Segunda)');
check(textura.establecido52 === 0, 'control negativo de la textura honesta: con str 52 (la compresión sintética medida) no hay destinos intra-división — sin ofertas es la textura real, no degradación');

/* la ida: escaneo de voluntades contra la gramática y elección del que
   acepta — patrón del slice 16, sin teatro */
const scan = await page.evaluate(() => {
  const L = PCF.league;
  const REP = PCF.evolution.reputation;
  const seasonYear = parseInt(PCF.DATA.season, 10) || 2000;
  return L.loanOffers().map(o => {
    const p = L.state.squad.find(x => x.id === o.id) || {};
    const ss = String(p.id || '');
    const m = /-[py]\d+$/.test(ss) ? null : /Q\d+/.exec(ss);
    const seedStr = (m && m[0]) || String(p.raw || p.name || 'x');
    const roll = REP.loanRoll(seedStr, seasonYear);
    const pct = REP.loanPct(o.destStr);
    return { id: o.id, name: o.name, destName: o.destName, destId: o.destId, destStr: o.destStr, roll, pct, acepta: roll < pct };
  });
});
console.log('  voluntades de la ventana saliente: ' + scan.map(x => x.name + ' roll ' + x.roll + ' vs ' + x.pct).join(' · '));
let ida = null;
if (!scan.length) {
  ok('sin ofertas salientes que recorrer — la ventana honestamente vacía del fondo se verifica en la vuelta: el contrato de la ida lo cubre smoke-cesiones-usuario en Primera');
} else {
const elQueAcepta = scan.find(x => x.acepta);
if (!elQueAcepta) { fail('ningún cedible acepta la cesión en esta corrida — la textura de la ida no se puede recorrer'); finish('sin aceptador saliente'); }
ok('el aceptador saliente por la gramática: ' + elQueAcepta.name + ' (roll ' + elQueAcepta.roll + ' < ' + elQueAcepta.pct + ') → ' + elQueAcepta.destName);
ida = await page.evaluate((eid) => {
  const L = PCF.league;
  const r = L.loanToggle(eid);
  const viva = (L.loanOffers().find(x => x.id === eid) || {});
  const ent = (L.state.loanOut || []).find(x => x.key === viva.key);
  return {
    r,
    accepted: !!viva.accepted,
    ent: ent ? { key: ent.key, to: ent.to, toName: ent.toName, toStr: ent.toStr, year: ent.year } : null,
    name: viva.name, destName: viva.destName, destId: viva.destId,
    target: L.contractTargetYear(),
  };
}, elQueAcepta.id);
check(ida.r === true && ida.accepted && !!ida.ent, 'la aceptación persiste la cesión en S.loanOut con la forma exacta');
if (ida.ent) {
  check(ida.ent.to === elQueAcepta.destId && ida.ent.toName === elQueAcepta.destName, 'la entrada lleva el destino intra-división: «' + ida.ent.toName + '»');
  check(ida.ent.year === ida.target, 'el año de la cesión es el target del cierre (' + ida.ent.year + ')');
}
ida.id = elQueAcepta.id; ida.name = elQueAcepta.name; ida.destName = elQueAcepta.destName; ida.destId = elQueAcepta.destId;
/* la negativa también se verifica si hay un segundo vivo que la tenga */
const elQueNiega = scan.find(x => !x.acepta && x.id !== elQueAcepta.id);
if (elQueNiega) {
  const neg = await page.evaluate((nid) => {
    const L = PCF.league;
    const r = L.loanToggle(nid);
    const viva = (L.loanOffers().find(x => x.id === nid) || {});
    return { r, refused: !!viva.refused, nRefused: (L.state.loanRefused || []).length };
  }, elQueNiega.id);
  check(neg.r === 'refused' && neg.refused, 'la negativa del segundo vivo es la de la gramática: «' + elQueNiega.name + '» se niega (roll ' + elQueNiega.roll + ' ≥ ' + elQueNiega.pct + ') y queda persistida sparse');
} else {
  ok('ningún vivo se niega en esta ventana (los rolls de la corrida: ' + scan.map(x => x.roll).join('/') + ') — la negativa saliente queda cubierta por smoke-cesiones-usuario en Primera, mismo código division-ciego');
}
}
/* el ajuste esperado del entrante en la vuelta — recomputado con la
   gramática viva ANTES de la transición (patrón slice 17) */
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
  return { adj: typeof out[pid] === 'number' ? out[pid] : 0, pj: mine ? mine.pj : -1 };
}, aceptada.qid);
console.log('  ajuste esperado del entrante por la escalera viva: ' + adjEsperado.adj + ' (pj ' + adjEsperado.pj + ')');

/* forzar mediatabla (permanencia) y transicionar */
await forzarTablaPos(9);
await instalarCaptura();
if (!await hacerTransicion()) finish('no apareció next-season en el cierre de la plata');

/* ================= E) T+2 — LA VUELTA Y LA IDA ================= */
console.log('\n-- E) T+2: la vuelta del entrante y la ida del saliente --');

/* oráculo node de la gramática del digest de identidad (gramática pura,
   division-ciega): misma composición de dos pasos con/sin la clave. La
   demostración honesta tiene dos brazos porque el jugador real del arco
   satura su techo de potencial en dos pasos (med 68 → pot 76 por curva
   sola): el brazo −2 demuestra el canal de modulación (visible siempre),
   y el brazo +2 verifica la invariante de la casa en la interacción —
   la modulación ocurre pero la media nunca cruza el potencial. */
const gtest = (() => {
  const year = 2002;
  const buscar = (packRes) => {
    for (const c of packRes.pack.clubs) {
      const hit = (c.squad || []).find(pl => pl.qid === aceptada.qid);
      if (hit) return { med: Math.round((hit.pcf || {}).media || 0), pot: Math.round((hit.pcf || {}).potencial_max || 0) };
    }
    return null;
  };
  const dosPasMos = (dig) => {
    const r1 = EVP.evolveStep(JSON.parse(JSON.stringify(seed)), 2001, keyOf(numSeed), new Set(), { loans: new Map(), taken: new Set() });
    const ctx = { loans: new Map(), taken: new Set() };
    if (dig) ctx.digests = { [year]: dig };
    return EVP.evolveStep(JSON.parse(JSON.stringify(r1.pack)), year, keyOf(numSeed), new Set(), ctx);
  };
  const sin = buscar(dosPasMos(null));
  const conNeg = buscar(dosPasMos({ ['qid|' + aceptada.qid]: -2 }));
  const conPos = buscar(dosPasMos({ ['qid|' + aceptada.qid]: 2 }));
  return {
    sin, conNeg, conPos,
    diffNeg: (sin && conNeg) ? conNeg.med - sin.med : null,
  };
})();
console.log('  gramática digest identidad (node): sin clave ' + (gtest.sin && gtest.sin.med) + '/' + (gtest.sin && gtest.sin.pot) + 'pot · con −2 → ' + (gtest.conNeg && gtest.conNeg.med) + ' · con +2 → ' + (gtest.conPos && gtest.conPos.med));
check(gtest.diffNeg != null && gtest.diffNeg < 0, 'node: la clave qid del digest modula el envejecimiento al volver aunque el propietario viva en la OTRA división (brazo −2, diff ' + gtest.diffNeg + ')');
check(gtest.conPos && gtest.sin && gtest.conPos.med <= gtest.conPos.pot,
  'node: la invariante del techo se sostiene con el ajuste positivo — la modulación nunca cruza el potencial (' + (gtest.conPos && gtest.conPos.med) + ' ≤ ' + (gtest.conPos && gtest.conPos.pot) + ', la saturación de este jugador concreto es la curva, no un fallo del canal)');

const t2 = await page.evaluate(({ qid, idaId }) => {
  const D = PCF.DATA, L = PCF.league;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || '{}') || {};
  const md = payload.mdigest || {};
  let clave = null;
  Object.keys(md).forEach(y => {
    if (md[y] && typeof md[y]['qid|' + qid] === 'number') clave = { year: y, adj: md[y]['qid|' + qid] };
  });
  return {
    season: D.season, div: D.div || 1,
    entranteEnPlantilla: L.state.squad.some(p => String(p.id).indexOf(qid) >= 0),
    salienteEnPlantilla: L.state.squad.some(p => p.id === idaId),
    clave,
    userLoans: (payload.userLoans || []).map(e => ({ id: e.id, name: e.name, med: e.med, age: e.age, pos: e.pos, loanToName: e.loanToName, loanYear: e.loanYear })),
    DLoans: Array.isArray(D.userLoans) ? D.userLoans.length : 0,
    news: (L.state.news || []).map(n => n.key),
    loanMarketN: (D.loanMarket || []).length,
    loanMarket: (D.loanMarket || []).map(o => o.name + ' ←' + o.fromName),
  };
}, { qid: aceptada.qid, idaId: ida && ida.id });
check(t2.div === 2, 'la segunda temporada de plata arranca en Segunda (' + t2.season + ') — la permanencia forzada sostiene la arcada');
check(!t2.entranteEnPlantilla, 'el cedido entrante ya no está en la plantilla — volvió al mundo de Primera');
if (adjEsperado.adj !== 0) {
  check(!!t2.clave, 'la clave qid| del entrante está inyectada en el mdigest persistido — el horneado cruza divisiones');
  if (t2.clave) check(t2.clave.adj === adjEsperado.adj, 'el ajuste inyectado es EXACTAMENTE el de la escalera viva (' + t2.clave.adj + ' === ' + adjEsperado.adj + ')');
} else {
  check(!t2.clave, 'ajuste 0 → clave no inyectada (digest sparse honesto)');
}
check(t2.news.some(k => k.indexOf('vuelve al') >= 0 && k.indexOf('cedido aquí') >= 0), 'noticia de vuelta al propietario con la textura del desenlace');

/* la ida del saliente — solo si la ventana existió (el fondo de la
   división comprimida no tiene destinos: la ida no existió) */
if (ida) {
check(!t2.salienteEnPlantilla, 'el cedido saliente no está en la plantilla de la temporada de la cesión');
check(t2.userLoans.length === 1, 'payload.userLoans transporta exactamente al cedido saliente (' + t2.userLoans.length + ')');
const ul = t2.userLoans[0] || {};
check(ul.id === ida.id && ul.name === ida.name, 'el transportado es el aceptado: ' + ul.name);
check(ul.loanToName === ida.destName, 'la metadata del destino intra-división viaja: «' + ul.loanToName + '»');
check(typeof ul.med === 'number' && typeof ul.age === 'number', 'la forma derive viaja íntegra (med ' + ul.med + ', age ' + ul.age + ')');
check(t2.DLoans === 1, 'D.userLoans inyectado en el arranque de la temporada de la cesión');
check(t2.news.some(k => k.indexOf('inicia su cesión') >= 0), 'noticia factual de salida en el diario del arranque');
} else {
check(t2.userLoans.length === 0, 'payload.userLoans vacío como corresponde a una ventana saliente sin ofertas (' + t2.userLoans.length + ')');
}

/* la bolsa entrante se regenera en la segunda temporada de plata */
check(t2.loanMarketN > 0, 'la bolsa entrante se REGENERA en la segunda temporada de plata: ' + t2.loanMarket.join(' · '));
const caps2 = await leerCapturas();
const cap2 = caps2[caps2.length - 1];
if (cap2 && cap2.year !== (cap1 && cap1.year)) {
  const recomp2 = recomputarBolsa(cap2);
  const servidas2 = await page.evaluate(() => (PCF.DATA.loanMarket || []).map(o => ({ qid: o.qid || null, med: o.med, pot: o.potential, age: o.age, pos: o.pos, from: o.from })));
  check(canon(servidas2) === canon(recomp2.map(formaOferta)), 'la bolsa regenerada también es exacta contra la recomputación independiente');
} else {
  fail('la captura de la segunda derivación no comparece — no se puede verificar la exactitud de la bolsa regenerada');
}

/* save/load bit a bit tras la vuelta */
const slVuelta = await page.evaluate(() => {
  PCF.league.save(); PCF.league.load(); PCF.league.save();
  return JSON.stringify(PCF.league.state, Object.keys(PCF.league.state).sort());
});
const slVuelta2 = await page.evaluate(() => {
  PCF.league.load();
  return JSON.stringify(PCF.league.state, Object.keys(PCF.league.state).sort());
});
check(slVuelta === slVuelta2, 'save/load punto fijo tras la vuelta y la ida en la plata');

/* ================= RESULTADO ================= */
console.log('\n== RESULTADO ==');
console.log('PASS: ' + passes + ' FAIL: ' + fails.length + ' ERRORES JS: ' + errors.length);
if (fails.length) { console.log('fallos:'); fails.forEach(f => console.log('  - ' + f)); }
if (errors.length) { console.log('errores JS:'); errors.slice(0, 8).forEach(e => console.log('  - ' + e)); }
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
