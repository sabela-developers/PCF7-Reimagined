/* smoke-mercado.mjs — Verificación end-to-end del MERCADO REAL actual
   (reescritura 2026-12-13, tanda de deuda de harness: el contrato viejo
   esperaba 12 fichas de fábrica y precios exactos de lista, pero el
   mercado vivo son 32 entradas — agenda base 12 + bolsa de ojeo F1.5 12
   + internacional F3.4 8 — y el precio real lleva el descuento del
   director deportivo negociador, aleatorio por arranque vía migrateOrInit).

   CONTRATO verificado:
   A) arranque Real Madrid 2000/01 — estructura del catálogo:
      · 32 entradas únicas = 12 base (sin marca scout, med≥68, ordenadas
        por media descendente, topes POR≤2/resto≤4) + 12 bolsa (cuotas
        exactas por especie: extra 3, joven 3, raro 2, veterano 2,
        inferior 2) + 8 internacionales (scout intl_*, con liga/región,
        topes de posición propios)
      · unicidad club-agnóstica: ningún qid repetido en todo el mercado
      · el club del usuario queda fuera del mercado (nadie se vende a sí
        mismo) y todo club doméstico referenciado resuelve a un equipo
        oficial de la liga
      · precios dentro de la banda determinista de la fórmula plana
        ((med-60)*40-380, prima de galáctico 90+, suelo 280, ruido hash
        ≤118.8; curva propia por potencial para inferiores con suelo 180)
      · el pantalla Fichar pinta EXACTAMENTE visibleTransfers(): las 12 base
        siempre, la bolsa según el staff vivo; habilitadas en DOM ==
        asequibles en estado por transferPrice; pie «sin rastrear»
        coherente
      · FICHAJE REAL por la interfaz: la economía exacta se mide contra
        transferPrice() del motor (nunca contra el precio de lista — el
        descuento aleatorio del director es la fuente de flakey del
        harness viejo), asiento en ledger, bombazo en el diario, contrato
        propio (wage + contractEnd), botón a «Fichado», coherencia DOM/estado
      · persistencia tras recarga con reentrada real por «Cargar liga»
   B) arranque Numancia 2000/01 — horquilla del club pobre: presupuesto
      muy por debajo del Madrid; al menos 1 entrada asequible a precio de
      LISTA (garantía determinista sin descuento — Morientes 580 < 616) y
      la mayoría del catálogo fuera de alcance a precio de lista; menos
      asequibles que el Madrid. DOM/estado coherentes.
   C) coherencia del mercado con el mundo compuesto (la prueba viva de
      que el mercado se alimenta de las plantillas POST-mercado-interior):
      Madrid sin fichar → temporada simulada → transición a 2001/02.
      Para TODA entrada doméstica real (id t-Q*) no inferior del mercado
      de la T+1: el qid está en el club que la oráculo en node dice,
      con posición y media EXACTAS — un traspasado no puede salir en el
      mercado como si siguiera en su club viejo. Control explícito de
      movidos del verano presentes en el mercado: su club es el destino,
      nunca el origen. Q10547163 excluido (duplicado preexistente de la
      semilla, documentado en AGENTS.md). Los jugadores sintéticos de
      ascendidos (t-pro*) quedan fuera de la composición real — conteo
      informativo.

   OJO harness: el selector de temporada es un panel plegable — pulsar
   [data-ts="ypanel"] antes de elegir año. El overlay .pb-busy puede
   sobrevivir unos instantes al arranque. Los clubes usan sus nombres
   oficiales — se eligen por prefijo estable. La
   oráculo se computa en node con la misma evolution.js del juego y la
   plantilla semilla del Madrid como proxy del runtime — exacta para
   rivales porque aquí el usuario NO ficha en la sección C.
   Uso: node tools/visual/smoke-mercado.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { cargarLiga } from './lib-saveflow.mjs';
import { loadIntlByYearRange } from './oracle-intl.mjs';

const require = createRequire(import.meta.url);

/* --- oráculo del mundo compuesto T+1 (sección C), misma evolution.js --- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EVP = globalThis.PCF.evolution.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const intlByYear = loadIntlByYearRange(2000, 2010);
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const runtimeProxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));
/* oráculo del mundo compuesto T+1 (sección C): desde el slice 12 se
   computa EN EL FLUJO — alimentada con el digest vivo cosechado antes de
   la transición (mismas funciones puras de evolution.js, determinismo
   bit a bit). */
const DUPLICADO_SEMILLA = 'Q10547163';
const pertenencia = {};
let moves1 = [];
function computarOraculoMercado(mdigest, userAdj) {
  const oracle1 = EVP.evolvePack(seed, runtimeProxy, MAD_QID, 2001, [], 1, { digests: mdigest, userAdj, intlByYear });
  Object.keys(pertenencia).forEach(k => delete pertenencia[k]);
  oracle1.pack.clubs.forEach((c) => {
    const ck = c.club_qid || c.club_wikipedia_title;
    (c.squad || []).forEach((p) => {
      const q = p.qid;
      if (!q || q === DUPLICADO_SEMILLA) return;
      pertenencia[q] = { club: ck, pos: p.position, med: Math.round((p.pcf || {}).media || 0) };
    });
  });
  moves1 = (oracle1.moves || []).filter((m) => m.qid);
}
/* extracción de la cosecha en vivo (slice 12) — las mismas entradas que
   packboot lee del estado de league.js en la transición */
const extraerCosecha = async pg => pg.evaluate(() => {
  const L = PCF.league, D = PCF.DATA, S = L.state;
  return {
    teams: (D.teams || []).map(t => t.id),
    leaguePlayers: (PCF.evolution.pack.leaguePlayersForDigest ? PCF.evolution.pack.leaguePlayersForDigest(D.leaguePlayers || {}, D.winter && D.winter.moves) : (D.leaguePlayers || {})),
    pstats: S.pstats || {},
    userTeam: L.U,
    userSquadLite: (S.squad || []).map(p => ({ short: p.short, pos: p.pos, med: p.med })),
    jornadas: (S.results || []).length,
    userFull: (S.squad || []).map(p => {
      const st = (S.stats || {})[p.id] || {};
      const rt = (S.ratings || {})[p.id] || {};
      return { id: p.id, pos: p.pos, age: p.age, pj: st.pj || 0, g: st.g || 0, notaN: rt.n || 0, notaSum: rt.sum || 0 };
    }),
  };
});
const digestDe = ext => EVP.rivalDigest({
  teams: ext.teams, leaguePlayers: ext.leaguePlayers, pstats: ext.pstats,
  userTeam: ext.userTeam, userSquad: ext.userSquadLite,
});
const userAdjDe = ext => EVP.userAdjustments({ squad: ext.userFull, jornadas: ext.jornadas });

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
const errors = [];
const fails = [];
const oks = [];
const check = (cond, msg) => { if (cond) oks.push(msg); else fails.push(msg); };

async function nuevoContexto() {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
  return { ctx, page };
}

/* Flujo real hasta el despacho: launcher → manager → setup → teamsel
   (panel de temporada plegable) → club por prefijo → SEGUIR → boot. */
async function arrancar(page, clubPrefix) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
  await page.waitForTimeout(1000);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(900);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(2000);
  const ypanel = page.locator('[data-ts="ypanel"]').first();
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
  const yr = page.locator('[data-ts="year:2000/2001"]').first();
  if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
  else errors.push('no existe el botón de temporada 2000/2001');
  const club = page.locator('.ts-club', { hasText: clubPrefix }).first();
  await club.click();
  await page.waitForTimeout(500);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(7000);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('.pb-busy'), { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1200);
}

async function abrirFichar(page) {
  for (let intento = 0; intento < 3; intento++) {
    try {
      await page.locator('.row[data-open="fichar"]:visible').first().click({ timeout: 6000 });
    } catch (e) { await page.waitForTimeout(700); continue; }
    await page.waitForTimeout(800);
    const ok = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      return sc && !sc.hidden && sc.querySelector('[data-open="negociar"]');
    });
    if (ok) return;
  }
  throw new Error('no se pudo abrir la pantalla de fichar');
}

/* Auditoría estructural del mercado en estado — la misma cuenta en todos
   los arranques. Devuelve la composición completa y las bandas de precio. */
const auditoriaMercado = () => {
  const D = PCF.DATA, L = PCF.league, s = L.state;
  const trs = D.transfers || [];
  const base = trs.filter((t) => !t.scout);
  const bolsa = trs.filter((t) => t.scout && !String(t.scout).startsWith('intl_'));
  const intl = trs.filter((t) => String(t.scout || '').startsWith('intl_'));
  const especies = {};
  bolsa.forEach((t) => { especies[t.scout] = (especies[t.scout] || 0) + 1; });
  const regiones = {};
  intl.forEach((t) => { regiones[t.scout] = (regiones[t.scout] || 0) + 1; });
  const posBase = {};
  base.forEach((t) => { posBase[t.pos] = (posBase[t.pos] || 0) + 1; });
  const posIntl = {};
  intl.forEach((t) => { posIntl[t.pos] = (posIntl[t.pos] || 0) + 1; });
  /* banda determinista de la fórmula plana: base sin ruido / techo con
     ruido máximo 118.8 (h/100*120, h≤99); inferiores: curva por potencial
     con ruido ≤ 49.5 y suelo 180 */
  const r5 = (v) => Math.round(v / 5) * 5;
  const banda = (t) => {
    if (t.scout === 'inferior') {
      const b = 120 + ((t.potential || 65) - 60) * 12;
      return { lo: Math.max(180, r5(b)), hi: Math.max(180, r5(b + 49.5)) };
    }
    const b = (t.med - 60) * 40 - 380 + (t.med >= 90 ? (t.med - 89) * 60 : 0);
    return { lo: Math.max(280, r5(b)), hi: Math.max(280, r5(b + 118.8)) };
  };
  const fueraBanda = trs.filter((t) => { const bb = banda(t); return t.price < bb.lo || t.price > bb.hi; })
    .map((t) => ({ id: t.id, med: t.med, price: t.price, b: banda(t) }));
  const qids = trs.map((t) => /^t-(Q\d+)$/.exec(t.id)).filter(Boolean).map((m) => m[1]);
  const clubUser = L.team(L.U).name;
  const teamNames = new Set((D.teams || []).map((tm) => tm.name));
  const clubesSinResolver = base.concat(bolsa).filter((t) => !teamNames.has(t.club)).map((t) => t.club);
  const vis = L.visibleTransfers();
  const precio = (t) => L.transferPrice(t);
  const viable = (t) => !s.signed.includes(t.id) && !(s.signRefused||[]).includes(t.id) && precio(t) <= s.budget;
  return {
    total: trs.length, baseN: base.length, bolsaN: bolsa.length, intlN: intl.length,
    especies, regiones, posBase, posIntl,
    baseMeds: base.map((t) => t.med),
    baseOrdenada: base.every((t, i) => i === 0 || base[i - 1].med >= t.med),
    baseMinMed: Math.min(...base.map((t) => t.med)),
    idsUnicos: new Set(trs.map((t) => t.id)).size,
    qidsRepetidos: qids.length - new Set(qids).size,
    fueraBanda,
    clubUser,
    entradasClubUser: trs.filter((t) => t.club === clubUser).length,
    clubesSinResolver: [...new Set(clubesSinResolver)],
    budget: s.budget, money: s.money,
    visibleN: vis.length,
    baseVisibles: vis.filter((t) => !t.scout).length,
    scoutTotales: trs.filter((t) => t.scout).length,
    scoutVisibles: vis.filter((t) => t.scout).length,
    asequibles: vis.filter(viable).length,
    asequiblesLista: trs.filter((t) => t.price <= s.budget).length,
    cerradasLista: trs.filter((t) => t.price > s.budget).length,
  };
};

/* ============ A) REAL MADRID — ESTRUCTURA, FICHAJE REAL Y PERSISTENCIA ============ */
{
  const { ctx, page } = await nuevoContexto();
  await arrancar(page, 'Real Mad');

  const boot = await page.evaluate(() => ({
    booted: PCF.packboot.booted(), season: PCF.DATA.season,
  }));
  console.log('=== A) MADRID 2000/01 — ESTRUCTURA DEL MERCADO ===');
  check(boot.booted, 'packboot arrancó con pack real');
  check(boot.season === '2000/2001', `temporada 2000/2001 (${boot.season})`);

  const a = await page.evaluate(auditoriaMercado);
  console.log(JSON.stringify({ total: a.total, base: a.baseN, bolsa: a.bolsaN, intl: a.intlN, especies: a.especies, regiones: a.regiones, posBase: a.posBase, visibleN: a.visibleN, budget: a.budget }, null, 1));
  check(a.total === 32, `mercado de 32 entradas (${a.total})`);
  check(a.idsUnicos === a.total, `ids únicos en todo el catálogo (${a.idsUnicos}/${a.total})`);
  check(a.baseN === 12, `agenda base de 12 fichas (${a.baseN})`);
  check(a.bolsaN === 12, `bolsa de ojeo de 12 fichas (${a.bolsaN})`);
  check(a.intlN === 8, `bolsa internacional de 8 fichas (${a.intlN})`);
  /* cuotas por especie, exactas en una liga grande (pools sobrados) */
  const cuotas = { extra: 3, joven: 3, raro: 2, veterano: 2, inferior: 2 };
  const especieMal = Object.keys(cuotas).filter((k) => (a.especies[k] || 0) !== cuotas[k]);
  check(especieMal.length === 0, `cuotas de especie exactas (extra 3, joven 3, raro 2, veterano 2, inferior 2)${especieMal.length ? ' — MAL: ' + especieMal.map((k) => k + '=' + (a.especies[k] || 0)).join(',') : ''}`);
  /* agenda base: calidad y topes de posición */
  check(a.baseMinMed >= 68, `la base no baja de media 68 (mín ${a.baseMinMed})`);
  check(a.baseOrdenada, 'la base va ordenada por media descendente');
  check((a.posBase.POR || 0) <= 2 && (a.posBase.DEF || 0) <= 4 && (a.posBase.MED || 0) <= 4 && (a.posBase.DEL || 0) <= 4,
    `topes de posición en la base (POR ${a.posBase.POR || 0}≤2, resto ≤4: DEF ${a.posBase.DEF || 0}, MED ${a.posBase.MED || 0}, DEL ${a.posBase.DEL || 0})`);
  check((a.posIntl.POR || 0) <= 2 && (a.posIntl.DEF || 0) <= 4 && (a.posIntl.MED || 0) <= 4 && (a.posIntl.DEL || 0) <= 4,
    `topes de posición en la internacional (POR ${a.posIntl.POR || 0}≤2)`);
  /* unicidad club-agnóstica y cuarentena del club del usuario */
  check(a.qidsRepetidos === 0, `unicidad club-agnóstica: ningún qid repetido en el mercado (${a.qidsRepetidos} repetidos)`);
  check(a.entradasClubUser === 0, `el club del usuario queda fuera del mercado (${a.entradasClubUser} entradas del «${a.clubUser}»)`);
  check(a.clubesSinResolver.length === 0, `todo club doméstico resuelve al nombre oficial de la liga${a.clubesSinResolver.length ? ' — sin resolver: ' + a.clubesSinResolver.join(', ') : ''}`);
  /* precios dentro de la banda de la fórmula */
  check(a.fueraBanda.length === 0, `las 32 entradas dentro de la banda determinista de la fórmula${a.fueraBanda.length ? ' — fuera: ' + JSON.stringify(a.fueraBanda.slice(0, 3)) : ''}`);
  /* visibilidad: la agenda base la conoce cualquier club de oficio */
  check(a.baseVisibles === 12, `las 12 base siempre visibles en estado (${a.baseVisibles})`);
  check(a.visibleN >= 12 && a.visibleN <= 32, `visibles en banda honesta según staff (${a.visibleN})`);

  /* --- pantalla Fichar: el DOM refleja visibleTransfers y la asequibilidad --- */
  await abrirFichar(page);
  const dom = await page.evaluate(() => {
    const L = PCF.league, s = L.state;
    const vis = L.visibleTransfers();
    const precio = (t) => L.transferPrice(t);
    const viable = (t) => !s.signed.includes(t.id) && !(s.signRefused||[]).includes(t.id) && precio(t) <= s.budget;
    const foot = document.querySelector('#screen .list__foot');
    return {
      domItems: document.querySelectorAll('#screen [data-open="negociar"]').length,
      domHabilitados: document.querySelectorAll('#screen [data-open="negociar"]:not([disabled])').length,
      visN: vis.length,
      asequibles: vis.filter(viable).length,
      footTxt: foot ? foot.textContent.trim() : null,
      ocultosEstado: (PCF.DATA.transfers || []).filter((t) => t.scout).length - vis.filter((t) => t.scout).length,
    };
  });
  console.log('=== PANTALLA FICHAR (MADRID) ===');
  console.log(JSON.stringify(dom, null, 1));
  check(dom.domItems === dom.visN, `la pantalla pinta exactamente visibleTransfers (${dom.domItems} == ${dom.visN})`);
  check(dom.domHabilitados === dom.asequibles, `habilitadas en DOM == asequibles en estado por transferPrice (${dom.domHabilitados} == ${dom.asequibles})`);
  if (dom.ocultosEstado > 0) {
    check(!!dom.footTxt && dom.footTxt.includes(String(dom.ocultosEstado)), `el pie «sin rastrear» anuncia la cifra exacta (${dom.ocultosEstado})`);
  } else {
    check(!dom.footTxt, 'sin ocultos no hay pie «sin rastrear» (staff todopoderoso — no se da en arranque honesto)');
  }
  await page.screenshot({ path: outDir + '/mercado-madrid-antes.png' });

  /* --- FICHAJE REAL por la interfaz: economía exacta contra transferPrice ---
     Desde el slice 15 la entrada puede no querer venir (voluntad del
     jugador): la economía que aquí se mide es la del fichaje ACEPTADO —
     se barren los botones habilitados contra la misma gramática
     determinista que consume sign() y se elige el primero que acepta. */
  const objetivo = await page.evaluate(() => {
    const L = PCF.league, s = L.state;
    const REP = PCF.evolution && PCF.evolution.reputation;
    const seasonYear = parseInt(PCF.DATA.season, 10) || 2000;
    const rep = L.reputationInfo ? L.reputationInfo().rep : 60;
    const acepta = (x) => {
      if (!REP || typeof x.repOrigen !== 'number' || !isFinite(x.repOrigen)) return true;
      return REP.signRoll(x.id, seasonYear) < REP.signPct(rep, x.repOrigen, x.med);
    };
    for (const btn of document.querySelectorAll('#screen [data-open="negociar"]:not([disabled])')) {
      const t = PCF.DATA.transfers.find((x) => x.id === btn.dataset.arg);
      if (t && acepta(t)) {
        return { id: t.id, name: t.name, price: t.price, real: L.transferPrice(t), med: t.med, budget: s.budget, money: s.money, plantilla: s.squad.length, scout: t.scout || null };
      }
    }
    return null;
  });
  console.log('=== OBJETIVO DE FICHAJE ===');
  console.log(JSON.stringify(objetivo, null, 1));
  check(!!objetivo, 'hay un botón habilitado para fichar en el Madrid');
  if (!objetivo) { await browser.close(); process.exit(1); }
  const precioReal = objetivo.real;
  /* si el objetivo es de especie inferior entra en la cantera, no en la
     plantilla — la sección busca un profesional: refinar por DOM */
  const esInferior = objetivo.scout === 'inferior';
  /* la fila abre la mesa de negociación (su e2e lo cubre smoke-negociacion);
     aquí lo que se mide es la economía del commit: L.sign es la función real
     de cierre. La pantalla no se repinta sola — se reabre para leer el DOM. */
  await page.evaluate((id) => { PCF.league.sign(id); }, objetivo.id);
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await abrirFichar(page);

  const tras = await page.evaluate((id) => {
    const L = PCF.league, s = L.state;
    const t = PCF.DATA.transfers.find((x) => x.id === id);
    const nuevo = s.squad.find((p) => p.id === 'f' + id);
    const enCantera = (s.youthPlus || []).some((y) => y.id === (t.youthId || ('x-' + id)));
    const asiento = s.ledger.find((l) => l.key === 'Fichaje de {name}' && l.params && l.params.name === t.name);
    const noticia = s.news.find((n) => n.key && (n.key.includes('Bombazo') || n.key.includes('ficha para la cantera')) && n.params && n.params.name === t.name);
    const btn = document.querySelector(`#screen [data-open="negociar"][data-arg="${id}"]`);
    const precio = (x) => L.transferPrice(x);
    const viable = (x) => !s.signed.includes(x.id) && precio(x) <= s.budget && precio(x) <= s.money;
    const vis = L.visibleTransfers();
    return {
      firmado: s.signed.includes(id),
      enPlantilla: !!nuevo, enCantera,
      wage: nuevo ? nuevo.wage : null,
      contractEnd: nuevo ? nuevo.contractEnd : null,
      seasonStart: PCF.DATA.seasonStart,
      budget: s.budget, money: s.money,
      asiento: asiento ? asiento.amount : null,
      noticia: !!noticia,
      btnTxt: btn ? btn.textContent.trim() : '', btnOff: btn ? btn.disabled : null,
      habilitadosDom: document.querySelectorAll('#screen [data-open="negociar"]:not([disabled])').length,
      asequiblesEstado: vis.filter(viable).length,
    };
  }, objetivo.id);
  console.log('=== TRAS FICHAR POR LA INTERFAZ ===');
  console.log(JSON.stringify(tras, null, 1));
  check(tras.firmado, 'el fichaje quedó registrado en signed');
  if (!esInferior) {
    check(tras.enPlantilla, 'el fichaje entró en la plantilla');
    check(typeof tras.wage === 'number' && tras.wage >= 0.3, `el fichaje trae sueldo propio (${tras.wage})`);
    check(typeof tras.contractEnd === 'number' && tras.contractEnd > tras.seasonStart.y, `el fichaje trae contrato de años (${tras.contractEnd} > arranque ${tras.seasonStart.y})`);
  } else {
    check(tras.enCantera, 'el juvenil de ojeo inferior entró en la cantera (youthPlus), no en el once');
  }
  check(Math.abs(tras.budget - (objetivo.budget - precioReal)) < 0.01, `el presupuesto bajó EXACTAMENTE el precio real con descuento (${objetivo.budget} → ${tras.budget}, precio ${precioReal})`);
  check(Math.abs(tras.money - (objetivo.money - precioReal)) < 0.01, `la caja bajó EXACTAMENTE el precio real con descuento (${objetivo.money} → ${tras.money})`);
  check(tras.asiento === -precioReal, `el asiento del ledger es -precio real (${tras.asiento})`);
  check(tras.noticia, 'la noticia del fichaje salió en el diario');
  check(tras.btnOff === true && /fichado/i.test(tras.btnTxt), `el botón pasó a «Fichado» deshabilitado («${tras.btnTxt}»)`);
  check(tras.habilitadosDom === tras.asequiblesEstado, `coherencia DOM/estado tras el fichaje (${tras.habilitadosDom} == ${tras.asequiblesEstado})`);
  await page.screenshot({ path: outDir + '/mercado-madrid-fichado.png' });

  /* --- persistencia: grabar, recargar y reentrar por «Cargar liga» --- */
  const antesDeGrabar = await page.evaluate(() => {
    PCF.league.save();
    const s = PCF.league.state;
    return { signed: [...s.signed].sort(), budget: s.budget, money: s.money, plantilla: s.squad.length };
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(900);
  const loadBtn = page.locator('[data-ps="load"]').first();
  if (await loadBtn.count()) {
    await cargarLiga(page);
    await page.waitForTimeout(400);
  } else errors.push('no apareció el botón «Cargar liga» tras recargar con partida');
  const pers = await page.evaluate((id) => {
    const s = PCF.league.state;
    return {
      signed: [...s.signed].sort(), budget: s.budget, money: s.money,
      plantilla: s.squad.length, enPlantilla: !!s.squad.find((p) => p.id === 'f' + id),
    };
  }, objetivo.id);
  console.log('=== PERSISTENCIA ===');
  console.log(JSON.stringify({ antes: antesDeGrabar, despues: pers }, null, 1));
  check(JSON.stringify(pers.signed) === JSON.stringify(antesDeGrabar.signed), 'la lista de fichados sobrevivió a la recarga');
  check(pers.budget === antesDeGrabar.budget && pers.money === antesDeGrabar.money, 'la economía no cambió tras la recarga');
  if (!esInferior) {
    check(pers.plantilla === antesDeGrabar.plantilla && pers.enPlantilla, 'el fichaje sigue en la plantilla tras la recarga');
  } else {
    check(pers.signed.length === antesDeGrabar.signed.length, 'el fichaje de cantera sigue firmado tras la recarga');
  }
  await abrirFichar(page);
  const persDom = await page.evaluate((id) => {
    const btn = document.querySelector(`#screen [data-open="negociar"][data-arg="${id}"]`);
    return { txt: btn ? btn.textContent.trim() : '', off: btn ? btn.disabled : null };
  }, objetivo.id);
  check(persDom.off === true && /fichado/i.test(persDom.txt), 'el botón «Fichado» sobrevive a la reentrada');
  await page.screenshot({ path: outDir + '/mercado-madrid-recargado.png' });
  await ctx.close();
}

/* ============ B) NUMANCIA — HORQUILLA DEL CLUB POBRE ============ */
let horquillaMadrid = null;
{
  /* referencia del grande: asequibles a precio de lista con el presupuesto
     del Madrid — se mide en arranque propio para no depender de la sección A */
  const { ctx, page } = await nuevoContexto();
  await arrancar(page, 'Real Mad');
  horquillaMadrid = await page.evaluate(() => {
    const s = PCF.league.state;
    return {
      budget: s.budget,
      asequiblesLista: (PCF.DATA.transfers || []).filter((t) => t.price <= s.budget).length,
    };
  });
  await ctx.close();
}
{
  const { ctx, page } = await nuevoContexto();
  await arrancar(page, 'Numa');
  const poor = await page.evaluate(auditoriaMercado);
  console.log('=== B) MERCADO EN ESTADO (NUMANCIA) ===');
  console.log(JSON.stringify({ budget: poor.budget, asequiblesLista: poor.asequiblesLista, cerradasLista: poor.cerradasLista, total: poor.total, madrid: horquillaMadrid }, null, 1));
  check(poor.budget < horquillaMadrid.budget - 150, `la horquilla es real: el Numancia es mucho más pobre que el Madrid (${poor.budget} vs ${horquillaMadrid.budget})`);
  check(poor.asequiblesLista >= 1, `el mercado no está muerto para los humildes: ${poor.asequiblesLista} entradas asequibles a precio de lista`);
  check(poor.cerradasLista >= poor.total / 2, `las estrellas pesan: la mayoría del catálogo fuera de alcance a precio de lista (${poor.cerradasLista}/${poor.total})`);
  check(poor.asequiblesLista < horquillaMadrid.asequiblesLista, `el pobre ve menos puertas que el rico (${poor.asequiblesLista} < ${horquillaMadrid.asequiblesLista})`);
  await abrirFichar(page);
  const poorDom = await page.evaluate(() => {
    const L = PCF.league, s = L.state;
    const vis = L.visibleTransfers();
    const precio = (t) => L.transferPrice(t);
    const viable = (t) => !s.signed.includes(t.id) && !(s.signRefused||[]).includes(t.id) && precio(t) <= s.budget;
    return {
      domItems: document.querySelectorAll('#screen [data-open="negociar"]').length,
      domHabilitados: document.querySelectorAll('#screen [data-open="negociar"]:not([disabled])').length,
      visN: vis.length,
      asequibles: vis.filter(viable).length,
    };
  });
  console.log('=== PANTALLA FICHAR (NUMANCIA) ===');
  console.log(JSON.stringify(poorDom, null, 1));
  check(poorDom.domItems === poorDom.visN, `la pantalla pinta exactamente visibleTransfers (${poorDom.domItems} == ${poorDom.visN})`);
  check(poorDom.domHabilitados === poorDom.asequibles, `habilitadas en DOM == asequibles en estado (${poorDom.domHabilitados} == ${poorDom.asequibles})`);
  await page.screenshot({ path: outDir + '/mercado-numancia.png' });
  await ctx.close();
}

/* ============ C) COHERENCIA CON EL MUNDO COMPUESTO (T+1) ============ */
{
  const { ctx, page } = await nuevoContexto();
  console.log('=== C) TRANSICIÓN A 2001/02 SIN FICHAJES — LA PRUEBA VIVA ===');
  await arrancar(page, 'Real Mad');
  /* mercado del arranque para el control de divergencia */
  const mercadoT0 = await page.evaluate(() => (PCF.DATA.transfers || []).map((t) => t.id).sort());
  /* temporada completa sin fichar — la oráculo es exacta para rivales */
  await page.evaluate(() => {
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
  });
  /* cosecha en vivo de la T1 (slice 12) — la oráculo se alimenta con el
     digest de la temporada que acaba de cerrarse */
  {
    const ext = await extraerCosecha(page);
    computarOraculoMercado({ 2001: digestDe(ext) }, userAdjDe(ext));
  }
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}

  await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
  await page.waitForTimeout(800);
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
  await page.waitForTimeout(5000);

  const t1 = await page.evaluate(() => {
    if (!window.PCF || !PCF.league) return null;
    /* mapa nombre oficial → qid del equipo, con los equipos vivos de la liga */
    const teamPorNombre = {};
    (PCF.DATA.teams || []).forEach((tm) => { teamPorNombre[tm.name] = tm.id; });
    const trs = PCF.DATA.transfers || [];
    const domesticos = trs.filter((t) => !String(t.scout || '').startsWith('intl_'));
    const reales = domesticos.filter((t) => /^t-Q\d+$/.test(t.id)).map((t) => ({
      qid: /^t-(Q\d+)$/.exec(t.id)[1],
      pos: t.pos, med: t.med, club: t.club, inferior: t.scout === 'inferior',
      clubQid: teamPorNombre[t.club] || null,
    }));
    return {
      season: PCF.DATA.season,
      total: trs.length,
      ids: trs.map((t) => t.id).sort(),
      reales,
      sinteticos: domesticos.filter((t) => /^t-pro\d+$/.test(t.id)).length,
    };
  });
  if (!t1) { console.log('FATAL: la T+1 no arrancó'); await browser.close(); process.exit(1); }
  check(t1.season === '2001/2002', `la T+1 arranca en 2001/2002 (${t1.season})`);
  check(t1.total >= 28, `el mercado no muere entre temporadas (${t1.total} entradas en T+1)`);
  const difieren = t1.ids.join('|') !== mercadoT0.join('|');
  check(difieren, 'el mercado de la T+1 NO es el del arranque — el mundo diverge');

  /* pertenencia cableada: entrada doméstica real no-inferior → el oráculo
     la tiene en ESE club con posición y media EXACTAS. Si un traspasado
     saliera en el mercado como si siguiera en su club viejo, esta prueba
     rompe — es la prueba viva del mercado post-mercado-interior. */
  const profes = t1.reales.filter((r) => !r.inferior);
  const sinResolver = profes.filter((r) => !r.clubQid);
  const malClub = [];
  const malMedPos = [];
  let excluidosDuplicado = 0;
  profes.forEach((r) => {
    if (!r.clubQid) return;
    if (r.qid === DUPLICADO_SEMILLA) { excluidosDuplicado++; return; }
    const o = pertenencia[r.qid];
    if (!o) { malClub.push({ qid: r.qid, club: r.club, motivo: 'ausente de la composición' }); return; }
    if (o.club !== r.clubQid) { malClub.push({ qid: r.qid, club: r.club, clubQid: r.clubQid, esperado: o.club, motivo: 'club distinto' }); return; }
    if (o.med !== r.med || o.pos !== r.pos) malMedPos.push({ qid: r.qid, med: r.med, omed: o.med, pos: r.pos, opos: o.pos });
  });
  console.log('--- pertenencia: ' + profes.length + ' entradas reales, ' + malClub.length + ' mal club, ' + malMedPos.length + ' mal med/pos, ' + t1.sinteticos + ' sintéticos, ' + excluidosDuplicado + ' excluidos por duplicado de semilla ---');
  if (malClub.length) console.log('MAL CLUB:', JSON.stringify(malClub.slice(0, 5)));
  if (malMedPos.length) console.log('MAL MED/POS:', JSON.stringify(malMedPos.slice(0, 5)));
  check(profes.length >= 15, `la auditoría cubre una porción seria del mercado (${profes.length} entradas reales de campo)`);
  check(sinResolver.length === 0, `toda entrada doméstica real resuelve su club oficial (${sinResolver.length} sin resolver)`);
  check(malClub.length === 0, `PERTENENCIA CABLEADA: ningún jugador en el mercado como si siguiera en su club viejo — todos en el club de la oráculo (${malClub.length} violaciones)`);
  check(malMedPos.length === 0, `media y posición exactas contra la composición (${malMedPos.length} desviaciones)`);

  /* control explícito de movidos: los traspasados del verano presentes en
     el mercado salen con el club DESTINO, nunca el origen */
  const movidosEnMercado = moves1
    .map((m) => ({ m, entry: profes.find((r) => r.qid === m.qid) }))
    .filter((x) => x.entry);
  const movidosMal = movidosEnMercado.filter((x) => x.entry.clubQid !== x.m.to || x.entry.clubQid === x.m.from);
  console.log('--- movidos del verano presentes en el mercado: ' + movidosEnMercado.length + ' de ' + moves1.length + ' — todos con el club destino: ' + (movidosMal.length === 0 ? 'SÍ' : 'NO') + ' ---');
  check(movidosMal.length === 0, `los traspasados presentes en el mercado salen con el club DESTINO (${movidosEnMercado.length} casos vivos, ${movidosMal.length} violaciones)`);

  /* unicidad en la T+1: ningún qid repetido en el mercado re-derivado */
  const qids1 = t1.reales.map((r) => r.qid);
  check(new Set(qids1).size === qids1.length, 'unicidad club-agnóstica en el mercado de la T+1');
  await page.screenshot({ path: outDir + '/mercado-t1.png' });
  await ctx.close();
}

await browser.close();
console.log('\n=== RESUMEN ===');
console.log(`PASS: ${oks.length}`);
console.log(`errores JS: ${errors.length}`);
errors.slice(0, 12).forEach((e) => console.log('  -', e));
console.log(`fallos: ${fails.length}`);
fails.forEach((f) => console.log('  -', f));
if (errors.length || fails.length) process.exit(1);
console.log('SMOKE-MERCADO VERDE (' + oks.length + ' PASS)');
