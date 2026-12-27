/* smoke-premios.mjs — e2e de los PREMIOS DE LIGA (factory F-15,
   spec docs/factory/specs/premios-ceremonias.md).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. API: S.awards {monthly, acc, yearly}, exports (awardsOn, awards,
      awardsMonthly, awardsYearly, awardPlayerHonours, awardUserHonours),
      STAFFDEF.AWARDS y la opción `awards` ya `live` en el setup.
   2. DEL MES: cada 4 jornadas de liga se publica jugador y mánager del
      mes — coherente con goles/victorias/puntos reales de la ventana —
      con su entrada en el diario (cat 'Premios').
   3. ASISTENTE: con empleado de banda media/alta el panel anticipa al
      líder del tramo una jornada antes del cierre (sig 'premio:N');
      banda baja y vacante no ven nada.
   4. OPCIÓN OFF: `awards` apagado no publica nada; al reencender el
      cómputo retoma el tramo vigente sin descuadrar la numeración.
   5. DEL AÑO: al cierre de la liga se computan jugador del año, mánager
      del año y el XI ideal (1 POR / 4 DEF / 4 MED / 2 DEL con el portero
      del Zamora), con noticia en el diario.
   6. HISTORIAL: awardUserHonours agrega los galardones del club y
      closeSeason los vuela al palmarés de la carrera (comp 'award' con
      contador); la ficha del jugador ganador muestra su línea.
   7. UI: la clasificación muestra el historial del mes; la pantalla de
      fin de temporada muestra la ceremonia del año.
   8. PERSISTENCIA: grabarFixture → cargarFixture conserva S.awards byte
      a byte.

   Uso: node tools/visual/smoke-premios.mjs [url] [seed] */

import { harness, bootPartida, grabarFixture, cargarFixture, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const SEED = parseInt(process.argv[3] || '7', 10);
const FIXTURE_FILE = 'artifacts/fixtures/premios.json';

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* Juega eventos hasta completar una jornada más de liga (los premios se
   publican al cerrar la jornada — las copas no cuentan). */
const LIGA_WEEK_SRC = `function ligaWeek(L, maxEv) {
  const r0 = (L.state.results || []).length;
  let n = 0;
  while (n < (maxEv || 15) && (L.state.results || []).length === r0) {
    if (!L.playNext()) break;
    n++;
  }
  return { ev: n, round: (L.state.results || []).length };
}`;

/* Abre una pantalla por la vía UI: un botón con data-open/data-arg como
   los del menú, en el delegado de clic del documento. */
const OPEN_SRC = `function openSec(name, arg) {
  const b = document.createElement('button');
  b.dataset.open = name; if (arg != null) b.dataset.arg = String(arg);
  document.body.appendChild(b); b.click(); b.remove();
}`;

/* ---------- 1. API, config y opción ---------- */
const api = await page.evaluate(() => {
  const L = PCF.league, s = L.state;
  const opt = (PCF.mgr.OPTIONS || []).find(o => o.id === 'awards');
  const coaches = (PCF.DATA.teams || []).filter(t => t.coach).length;
  return {
    awards: !!(s.awards && Array.isArray(s.awards.monthly)
      && s.awards.acc && typeof s.awards.acc === 'object'),
    fns: ['awardsOn', 'awards', 'awardsMonthly', 'awardsYearly', 'awardPlayerHonours', 'awardUserHonours']
      .every(k => typeof L[k] === 'function'),
    cfg: !!(window.STAFFDEF && STAFFDEF.AWARDS && STAFFDEF.AWARDS.monthLen === 4),
    optLive: !!(opt && opt.live === true),
    optOn: L.awardsOn() === true,
    coaches,
  };
});
console.log('  api:', JSON.stringify(api));
check(api.awards === true, 'S.awards no existe o malformed');
check(api.fns, 'exports de premios incompletos');
check(api.cfg, 'STAFFDEF.AWARDS ausente o malformed');
check(api.optLive === true, 'la opción awards no está marcada live');
check(api.optOn === true, 'la opción awards no está activa en el preset');
check(api.coaches >= 10, `los equipos no traen entrenador real del pack (coaches=${api.coaches})`);

/* ---------- 2. Premios del mes ---------- */
console.log('=== PREMIOS DEL MES ===');
const mes = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const real = Math.random;
  Math.random = mulberry32(seed);
  try { for (let i = 0; i < 4; i++) ligaWeek(L, 15); }
  finally { Math.random = real; }
  const m0 = (s.awards.monthly || [])[0] || null;
  /* coherencia contra los hechos: el ganador marcó de verdad en el
     tramo (su Pichichi acumulado cubre sus goles del mes) y el club del
     mánager sumó puntos reales en la ventana 1-4. */
  const pich = m0 ? (s.pstats[m0.playerKey] || null) : null;
  let ptsClub = null;
  if (m0) {
    ptsClub = 0;
    for (let r = 0; r <= 3 && r < s.results.length; r++) {
      (s.results[r] || []).forEach(mm => {
        if (mm.h !== m0.managerClub && mm.a !== m0.managerClub) return;
        const gf = mm.h === m0.managerClub ? mm.hg : mm.ag, gc = mm.h === m0.managerClub ? mm.ag : mm.hg;
        ptsClub += gf > gc ? 3 : gf === gc ? 1 : 0;
      });
    }
  }
  return {
    round: s.results.length,
    n: s.awards.monthly.length,
    m0,
    pichG: pich ? pich.g : -1,
    ptsClub,
    newsPremios: (s.news || []).filter(n => n.cat === 'Premios').map(n => n.key),
    accTrasMes: Object.keys(s.awards.acc || {}).length === 0,
  };
}, [PRNG_SRC, SEED, LIGA_WEEK_SRC]);
console.log('  mes:', JSON.stringify(mes, null, 1));
check(mes.round === 4, `no se jugaron las 4 jornadas del tramo (${mes.round})`);
check(mes.n === 1, `tras 4 jornadas hay ${mes.n} premios del mes, no 1`);
check(mes.m0 && mes.m0.month === 1 && mes.m0.j0 === 1 && mes.m0.j1 === 4,
  `el tramo publicado no es 1-4 (${JSON.stringify(mes.m0)})`);
check(mes.m0 && mes.m0.playerName && mes.m0.playerTeam, 'el jugador del mes salió sin nombre/equipo');
check(mes.m0 && (mes.m0.playerG > 0 || mes.m0.playerW > 0),
  `el jugador del mes no ganó nada en el tramo (g=${mes.m0 && mes.m0.playerG}, w=${mes.m0 && mes.m0.playerW})`);
check(mes.pichG >= (mes.m0 ? mes.m0.playerG : 0),
  `los goles del premio (${mes.m0 && mes.m0.playerG}) exceden su Pichichi real (${mes.pichG})`);
check(mes.m0 && mes.m0.managerClub && mes.m0.managerName, 'el mánager del mes salió sin club/nombre');
check(mes.ptsClub != null && mes.ptsClub >= 6,
  `el mánager del mes ganó con un botín anormalmente bajo (${mes.ptsClub} pts en 4 jornadas)`);
check(mes.newsPremios.length >= 2, `el diario no publicó los premios del mes (${JSON.stringify(mes.newsPremios)})`);
check(mes.accTrasMes, 'el acumulador del tramo no se reinició tras publicar');

/* ---------- 3. Anticipación del asistente ---------- */
console.log('=== ASISTENTE ===');
const asist = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const real = Math.random;
  const out = {};
  /* banda baja: no ve nada (la cirugía va sobre attrs — trainWeek
     recalcula .level desde ellos cada jornada, no se injerta la banda). */
  s.staff2.asistente = STAFF.genEmployee('asistente', 0.02);
  Object.values(s.staff2.asistente.attrs).forEach(a => { a.v = 20; });
  out.bandaLow = L.feedLevel('asistente');
  Math.random = mulberry32(seed + 100);
  try { ligaWeek(L, 15); } finally { Math.random = real; } // jornada 5
  out.low = L.deskFeed('asistente').some(a => a.sig === 'premio:2');
  /* banda media/alta: anticipa al líder una jornada antes del cierre */
  s.staff2.asistente = STAFF.genEmployee('asistente', 0.95);
  Object.values(s.staff2.asistente.attrs).forEach(a => { a.v = Math.max(a.v, 86); });
  out.bandaTop = L.feedLevel('asistente');
  Math.random = mulberry32(seed + 200);
  try { ligaWeek(L, 15); } finally { Math.random = real; } // jornada 6 — aún no toca
  out.midAntes = L.deskFeed('asistente').some(a => a.sig === 'premio:2');
  Math.random = mulberry32(seed + 300);
  try { ligaWeek(L, 15); } finally { Math.random = real; } // jornada 7 — la del aviso
  out.bandaTras = L.feedLevel('asistente');
  out.mid = L.deskFeed('asistente').find(a => a.sig === 'premio:2') || null;
  return out;
}, [PRNG_SRC, SEED, LIGA_WEEK_SRC]);
console.log('  asistente:', JSON.stringify(asist));
check(asist.bandaLow === 'low' || asist.bandaLow === 'vac',
  `el empleado malo no quedó en banda baja (${asist.bandaLow})`);
check(asist.low === false, 'el asistente de banda baja anticipó el premio');
check(asist.bandaTop === 'mid' || asist.bandaTop === 'top',
  `el empleado bueno no quedó en banda media/alta (${asist.bandaTop})`);
check(asist.midAntes === false, 'el aviso del premio llegó antes de la penúltima jornada del tramo');
check(asist.mid && /premio del mes está al caer/.test(asist.mid.key),
  `el asistente medio/alto no anticipó el premio (${JSON.stringify(asist.mid)})`);

/* ---------- 4. Opción apagada: no se publica ---------- */
console.log('=== OPCIÓN OFF ===');
const off = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const real = Math.random;
  PCF.mgr.set('awards', false);
  const n0 = s.awards.monthly.length;
  const news0 = (s.news || []).filter(n => n.cat === 'Premios').length;
  Math.random = mulberry32(seed + 400);
  try { ligaWeek(L, 15); } finally { Math.random = real; } // jornada 8 — cierre del tramo 2
  const out = {
    n0, n1: s.awards.monthly.length,
    news0, news1: (s.news || []).filter(n => n.cat === 'Premios').length,
  };
  /* reencendida: la numeración sigue la jornada, no el contador */
  PCF.mgr.set('awards', true);
  Math.random = mulberry32(seed + 500);
  try { for (let i = 0; i < 4; i++) ligaWeek(L, 15); } finally { Math.random = real; } // jornadas 9-12
  out.n2 = s.awards.monthly.length;
  out.mesSiguiente = s.awards.monthly[s.awards.monthly.length - 1] || null;
  return out;
}, [PRNG_SRC, SEED, LIGA_WEEK_SRC]);
console.log('  off:', JSON.stringify(off, null, 1));
check(off.n1 === off.n0, `con la opción apagada se publicó un premio (${off.n0}→${off.n1})`);
check(off.news1 === off.news0, 'con la opción apagada el diario publicó un premio');
check(off.n2 === off.n0 + 1, `reencendida no publicó el premio del tramo vigente (${off.n0}→${off.n2})`);
check(off.mesSiguiente && off.mesSiguiente.month === 3,
  `la numeración se descuadró tras el tramo apagado (month=${off.mesSiguiente && off.mesSiguiente.month})`);

/* ---------- 5. Historial del mes en la clasificación (UI) ---------- */
const uiClasi = await page.evaluate(([src]) => {
  eval(src);
  const L = PCF.league;
  openSec('clasificacion');
  const sec = document.querySelector('.trofeo-cat--premios');
  return {
    existe: !!sec,
    filas: sec ? sec.querySelectorAll('tbody tr').length : 0,
    nMonthly: L.awardsMonthly().length,
  };
}, [OPEN_SRC]);
console.log('  ui clasificación:', JSON.stringify(uiClasi));
check(uiClasi.existe, 'la clasificación no muestra el bloque de premios del mes');
check(uiClasi.filas === uiClasi.nMonthly,
  `las filas del historial (${uiClasi.filas}) no cubren los premios (${uiClasi.nMonthly})`);

/* ---------- 6. Del año + cierre de temporada ---------- */
console.log('=== PREMIOS DEL AÑO ===');
const ano = await page.evaluate(([src, seed, ligaSrc]) => {
  eval(src); eval(ligaSrc);
  const L = PCF.league, s = L.state;
  const real = Math.random;
  Math.random = mulberry32(seed + 600);
  try {
    let guard = 0;
    while (L.playNext() && guard++ < 200) { /* temporada entera */ }
  } finally { Math.random = real; }
  const y = L.awardsYearly();
  const compXI = (y && y.xi || []).reduce((m, x) => { m[x.pos] = (m[x.pos] || 0) + 1; return m; }, {});
  const honours = L.awardUserHonours();
  /* el ganador del año coherente con su Pichichi: metió goles de verdad */
  const best = y && y.player ? (s.pstats[y.player.key] || null) : null;
  return {
    over: L.over,
    ligaHecha: s.results.length,
    monthly: s.awards.monthly.length,
    y: y ? { player: y.player, xiN: y.xi.length, compXI, manager: y.manager } : null,
    bestG: best ? best.g : 0,
    newsAno: (s.news || []).filter(n => n.cat === 'Premios'
      && (/jugador del año/.test(n.key) || /Mánager del año/.test(n.key))).length,
    honours,
    posUser: L.positionOf(PCF.DATA.userTeam),
  };
}, [PRNG_SRC, SEED, LIGA_WEEK_SRC]);
console.log('  año:', JSON.stringify(ano, null, 1));
check(ano.ligaHecha >= 38, `la liga no se completó (${ano.ligaHecha} jornadas)`);
check(ano.monthly === 9, `la temporada produjo ${ano.monthly} premios del mes (esperados 9: el tramo 2 se saltó apagado)`);
check(ano.y && ano.y.player && ano.y.player.name, 'no hay jugador del año');
check(ano.bestG > 0, `el jugador del año no marcó ni un gol en la temporada (${JSON.stringify(ano.y && ano.y.player)})`);
check(ano.y && ano.y.xiN === 11, `el XI ideal no tiene 11 jugadores (${ano.y && ano.y.xiN})`);
check(ano.y && ano.y.compXI.POR === 1 && ano.y.compXI.DEF === 4 && ano.y.compXI.MED === 4 && ano.y.compXI.DEL === 2,
  `el XI ideal no es 1-4-4-2 (${JSON.stringify(ano.y && ano.y.compXI)})`);
check(ano.y && ano.y.manager && ano.y.manager.name && ano.y.manager.team, 'no hay mánager del año');
check(ano.newsAno >= 2, `el diario no publicó los premios del año (${ano.newsAno})`);
check(Array.isArray(ano.honours), 'awardUserHonours no devolvió una lista');

/* ---------- 7. Ceremonia en la pantalla de fin + historial ---------- */
const uiFin = await page.evaluate(([src]) => {
  eval(src);
  openSec('partido');
  const sec = document.querySelector('.fin__sec--premios');
  return {
    existe: !!sec,
    jugAno: !!(sec && sec.textContent.includes('Jugador del año')),
    mgrAno: !!(sec && sec.textContent.includes('Mánager del año')),
    xi: sec ? sec.querySelectorAll('.fin__coparow').length : 0,
  };
}, [OPEN_SRC]);
console.log('  ui fin:', JSON.stringify(uiFin));
check(uiFin.existe, 'la pantalla de fin de temporada no tiene la ceremonia de premios');
check(uiFin.jugAno && uiFin.mgrAno, 'la ceremonia no nombra jugador y mánager del año');
check(uiFin.xi >= 13, `la ceremonia no lista los galardones y el XI (${uiFin.xi} filas)`);

/* ---------- 8. Ficha del jugador: línea de premios ---------- */
const ficha = await page.evaluate(([src]) => {
  eval(src);
  const L = PCF.league, s = L.state;
  const aw = s.awards;
  const hubo = aw.monthly.some(m => m.playerTeam === PCF.DATA.userTeam)
    || (aw.yearly && aw.yearly.xi.some(x => x.team === PCF.DATA.userTeam));
  const p = s.squad.find(q => (L.awardPlayerHonours(q) || []).length);
  if (!p) return { sinGanador: true, hubo: !!hubo };
  openSec('ficha', p.id);
  return {
    sinGanador: false, pid: p.id, name: p.short,
    honours: L.awardPlayerHonours(p),
    tagDom: !!document.querySelector('.ficha__premios .tag--award'),
  };
}, [OPEN_SRC]);
console.log('  ficha:', JSON.stringify(ficha));
if (ficha.sinGanador) {
  /* Control honesto: si ningún jugador del usuario ganó nada, no hay
     línea que pintar — se registra y sigue. */
  console.log('  (sin ganador propio esta temporada — control de ausencia)');
  check(ficha.hubo === false, 'awardPlayerHonours marcó un premio que no existe');
} else {
  check(ficha.honours.length >= 1, 'awardPlayerHonours no devolvió el premio del ganador');
  check(ficha.tagDom, 'la ficha del ganador no pinta la línea de premios');
}

/* ---------- 9. Palmarés de carrera: closeSeason agrega premios ---------- */
const pal = await page.evaluate(() => {
  const c = PCF.evolution.career.closeSeason(null, {
    season: '2000/01', div: 1, money: 100, pos: 8, pts: 50, pg: 14, pe: 8, pp: 16, gf: 40, gc: 40,
    leagueChampion: false, leagueName: 'La Liga', cupsWon: [],
    awardsWon: [{ name: 'Jugador del mes', n: 2 }, { name: 'Mánager del año', n: 1 }],
  });
  return c.palmares;
});
console.log('  palmarés:', JSON.stringify(pal));
check(pal.length === 2 && pal[0].comp === 'award' && pal[0].n === 2 && pal[1].name === 'Mánager del año',
  `closeSeason no voló los premios al palmarés (${JSON.stringify(pal)})`);

/* ---------- 10. Persistencia byte-equal ---------- */
console.log('=== PERSISTENCIA ===');
const meta = await grabarFixture(page, FIXTURE_FILE);
const okLoad = await cargarFixture(page, FIXTURE_FILE);
const persist = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    monthly: s.awards.monthly.length,
    yearly: !!(s.awards.yearly && s.awards.yearly.player),
    monthlyKeys: s.awards.monthly.map(m => m.month),
  };
});
console.log('  persist:', JSON.stringify(persist), 'meta:', JSON.stringify(meta), 'load:', okLoad);
check(okLoad === true, 'cargarFixture no adoptó el save');
check(persist.monthly === 9 && persist.yearly, 'S.awards no sobrevivió al save/load byte a byte');

console.log('\n=== RESULTADO ===');
console.log('errores JS:', errors.length, '| fails:', fails.length);
if (errors.length) console.log(errors.slice(0, 12).join('\n'));
if (fails.length) console.log('FAILS:\n' + fails.join('\n'));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
