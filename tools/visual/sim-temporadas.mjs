/* sim-temporadas.mjs — simulador multi-temporada headless con detector
   de anomalías (factory F-01).

   Juega N temporadas seguidas de la carrera del fixture canónico
   (Málaga CF, La Liga 2000/2001) sin tocar la UI: por temporada,
   `L.playNext()` hasta `L.over` con Math.random sembrado, métricas del
   cierre y la transición REAL del juego (`packboot.continueSeason`,
   la misma que dispara el botón «Jugar la {season}» — con su snap,
   su carry y su recarga). Tras cada recarga se lee el diario del
   verano (PCF.DATA.offseason) y el índice ligero de la liga.

   Uso: node tools/visual/sim-temporadas.mjs [url] [N] [seed]
     url  por defecto http://127.0.0.1:5194/
     N    temporadas a jugar (defecto 5)
     seed semilla base mulberry32 (defecto 1); cada temporada usa
          seed+i*7919 para la liga y seed+i*104729 para la transición.

   SALIDA: tabla por temporada + lista de anomalías. Exit 1 si hay.

   UMBRALES DEL DETECTOR (documentados, afinables con la medida):
   · TRABADA      la temporada no llega a L.over o la liga no jugó sus
                  2·(equipos-1) jornadas — SALVO el término legal: la
                  junta cesó al mánager (S.board.fired, causas F-12) y
                  la carrera murió a mitad de curso (informado, no
                  anomalía; corta la simulación: no hay más temporadas).
   · GOLEADA      un partido de liga con margen >= 10, o goleadas
                  (margen >= 5) por encima del 10% de los partidos —
                  el fútbol real ronda el 2-4%.
   · MEDIA-GOLES  media de goles/partido fuera de [1.8, 4.5] — las
                  ligas reales viven en 2.4-3.2.
   · RUINA        money < 0 al cerrar la temporada (tesorería en rojo)
                  o presupuesto de fichajes negativo.
   · INFLACION    media de la liga sube >= +3.5 puntos en un verano o
                  >= +4.0 acumulado sobre la primera temporada (la
                  composición oscila ±2.5 de forma honesta con los
                  ascensos/descensos — se mide deriva, no ruido),
                  alguna media > 99 (imposible por construcción,
                  clamp 40-99), o la plantilla del usuario promedia
                  > 90 (un once de estrellas en el Málaga).
   · PLANTILLA    efectivos < 14 o > 40, cero porteros o nombres
                  duplicados (la unicidad del slice 5 rota).
   · MERCADO      verano con transfers.count === 0 (mercado muerto),
                  un top-3 con med < 45 (basura de portada) o precio
                  fuera del rango de marketPriceFlat (~[280,1900]).
   · COMPOSICION  la liga cambia de tamaño entre temporadas, o el
                  usuario queda por encima del descenso y el diario
                  del verano lo declara descendido (o al revés), o la
                  división nueva no casa con el movimiento narrado.
   · CARRERA      career.history no crece una entrada por temporada
                  cerrada (el slice 4 perdió el cierre).
   · TRANSICION   continueSeason devuelve false o la recarga no llega.
   · ERROR-JS     cualquier pageerror/console.error durante el ciclo. */

import { harness, bootPartida, PRNG_SRC } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const N = parseInt(process.argv[3] || '5', 10);
const SEED = parseInt(process.argv[4] || '1', 10);
const CAP_EVENTOS = 500;
const TRANSITION_TIMEOUT = 120000;

const anomalias = [];
const anom = (temporada, tipo, detalle) => anomalias.push({ temporada, tipo, detalle });

const { browser, page, errors } = await harness();
/* La transición recarga con progreso sin grabar: el beforeunload del
   juego abre el diálogo nativo — sin este handler la recarga muere. */
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* Lee el estado de arranque de la temporada viva: etiqueta, división,
   diario del verano anterior e índice ligero (para inflación). */
const leerArranque = () => page.evaluate(() => {
  const D = PCF.DATA, out = {
    season: D.season, league: D.leagueName, div: Number(D.div) || 1,
    equipos: (D.teams || []).length,
    mercado: (D.transfers || []).length,
    plantilla: { n: (D.squad || []).length, medAvg: 0, medMax: 0 },
    ligaMed: { avg: 0, max: 0, n: 0 },
    offseason: null, careerHistory: null,
  };
  const sq = D.squad || [];
  sq.forEach(p => { out.plantilla.medAvg += p.med || 0; if ((p.med || 0) > out.plantilla.medMax) out.plantilla.medMax = p.med; });
  if (sq.length) out.plantilla.medAvg = Math.round(out.plantilla.medAvg / sq.length * 10) / 10;
  let n = 0, sum = 0, mx = 0;
  Object.values(D.leaguePlayers || {}).forEach(roster => (roster || []).forEach(p => {
    n++; sum += p.med || 0; if ((p.med || 0) > mx) mx = p.med;
  }));
  if (n) out.ligaMed = { avg: Math.round(sum / n * 100) / 100, max: mx, n };
  if (D.career && Array.isArray(D.career.history)) out.careerHistory = D.career.history.length;
  const o = D.offseason;
  if (o) out.offseason = {
    from: o.from,
    retired: (o.retired || []).length, retiredAll: o.retiredAll || 0,
    debuts: o.debuts ? o.debuts.count : 0,
    transfers: o.transfers ? { count: o.transfers.count, volume: o.transfers.volume, top: (o.transfers.top || []).map(t => ({ name: t.name, to: t.to, med: t.med, price: t.price })) } : null,
    loans: o.loans ? o.loans.count : 0,
    moves: o.moves ? { down: o.moves.down, up: o.moves.up, userRelegated: !!o.moves.userRelegated, userPromoted: !!o.moves.userPromoted, userStaysDown: !!o.moves.userStaysDown } : null,
    contracts: o.contracts ? { renewed: (o.contracts.renewed || []).length, exits: (o.contracts.exits || []).length } : null,
    staff: o.staff ? { retired: (o.staff.retired || []).length, exits: (o.staff.exits || []).length, warnings: (o.staff.warnings || []).length } : null,
  };
  return out;
});

/* Simula la temporada completa headless y devuelve sus métricas. */
const jugarTemporada = (seed) => page.evaluate(([src, s, cap]) => {
  eval(src);
  const L = PCF.league, D = PCF.DATA;
  const real = Math.random;
  Math.random = mulberry32(s);
  let eventos = 0;
  try {
    while (eventos < cap) { if (!L.playNext()) break; eventos++; }
  } finally { Math.random = real; }
  const st = L.standings();
  const me = st.find(r => r.team.id === L.U) || { pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 };
  let partidos = 0, goles = 0, margenMax = 0, blowouts = 0;
  (L.state.results || []).forEach(r => r.forEach(m => {
    partidos++; goles += m.hg + m.ag;
    const mg = Math.abs(m.hg - m.ag);
    if (mg > margenMax) margenMax = mg;
    if (mg >= 5) blowouts++;
  }));
  const sq = L.state.squad || [];
  const nombres = {};
  let dup = 0, por = 0, medSum = 0, medMax = 0, over95 = 0;
  sq.forEach(p => {
    const nm = String(p.raw || p.name || '').toLowerCase();
    if (nm) { if (nombres[nm]) dup++; nombres[nm] = 1; }
    if (p.pos === 'POR') por++;
    medSum += p.med || 0; if ((p.med || 0) > medMax) medMax = p.med;
    if ((p.med || 0) >= 95) over95++;
  });
  const pich = (L.pichichi() || [])[0] || null;
  return {
    season: D.season, over: L.over, eventos,
    fired: (L.state.board && L.state.board.fired) || null,
    jornadas: (L.state.results || []).length,
    equipos: st.length,
    pos: L.positionOf(L.U), me,
    campeon: st[0] ? st[0].team.name : '—', champPts: st[0] ? st[0].pts : 0,
    liga: { partidos, goles, mediaGoles: partidos ? Math.round(goles / partidos * 100) / 100 : 0, margenMax, blowouts },
    money: Math.round(L.state.money), budget: Math.round(L.state.budget),
    squad: { n: sq.length, por, medAvg: sq.length ? Math.round(medSum / sq.length * 10) / 10 : 0, medMax, over95, dup },
    pichichi: pich ? { name: pich.name, g: pich.g } : null,
    cupsWon: Object.keys(L.state.cups || {}).filter(k => L.state.cups[k] && L.state.cups[k].champion),
  };
}, [PRNG_SRC, seed, CAP_EVENTOS]);

/* Cierra la temporada con la MISMA carga que el botón «Jugar la
   {season}» de app.js (snap + carry + tabla final) y deja que
   continueSeason haga su recarga. Devuelve la etiqueta esperada. */
const cerrarTemporada = (seed) => page.evaluate(([src, s]) => {
  eval(src);
  Math.random = mulberry32(s); // la recarga lo barre; el verano queda sembrado
  const L = PCF.league, D = PCF.DATA, st = L.state;
  const rows = L.standings();
  const me = rows.find(r => r.team.id === L.U) || { pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 };
  const snap = {
    season: D.season, div: Number(D.div) || 1, money: st.money,
    pos: L.positionOf(L.U),
    pts: me.pts, pg: me.pg, pe: me.pe, pp: me.pp, gf: me.gf, gc: me.gc,
    leagueChampion: !!(rows[0] && rows[0].team.id === L.U),
    leagueName: D.leagueName || '',
    cupsWon: Object.keys(st.cups || {}).filter(k => st.cups[k] && st.cups[k].champion)
      .map(k => ({ id: k, name: (L.COMPS[k] || {}).name || k })),
  };
  const carry = {
    staff2: st.staff2 || null, tactics: st.tactics || null,
    formation: st.formation || null, xi: Array.isArray(st.xi) ? st.xi.slice() : null,
    training: st.training || null, positionTraining: st.positionTraining || null,
    loanOut: Array.isArray(st.loanOut) ? st.loanOut.slice() : null,
  };
  const tablaFinal = rows.map(r => r.team.id);
  const next = PCF.evolution.pack.nextSeasonLabel(D.season);
  PCF.packboot.continueSeason(st.squad, st.youthPlus, tablaFinal, snap, carry)
    .then(ok => { window.__simTransOk = ok; })
    .catch(() => { window.__simTransOk = false; });
  return next;
}, [PRNG_SRC, seed]);

const esperarTemporada = (seasonLabel) => page.waitForFunction(
  (label) => window.PCF && PCF.DATA && PCF.DATA.season === label
    && PCF.packboot && PCF.packboot.booted && PCF.packboot.booted()
    && PCF.league && PCF.league.state && typeof PCF.league.state.ev === 'number',
  seasonLabel, { timeout: TRANSITION_TIMEOUT }).then(() => true).catch(() => false);

/* ---------- bucle principal ---------- */
const temporadas = [];
let arranquePrev = null;
let ligaMedBase = null;
for (let i = 0; i < N; i++) {
  const err0 = errors.length;
  const arranque = await leerArranque();
  if (ligaMedBase == null && arranque.ligaMed.n) ligaMedBase = arranque.ligaMed.avg;
  console.log(`=== TEMPORADA ${i + 1}/${N}: ${arranque.season} · ${arranque.league} (div ${arranque.div}, ${arranque.equipos} clubes, media liga ${arranque.ligaMed.avg}) ===`);

  // — detector de arranque —
  if (arranquePrev && arranque.equipos !== arranquePrev.equipos)
    anom(arranque.season, 'COMPOSICION', `la liga pasó de ${arranquePrev.equipos} a ${arranque.equipos} clubes`);
  if (arranquePrev && arranque.ligaMed.n && arranquePrev.ligaMed.n) {
    const d = Math.round((arranque.ligaMed.avg - arranquePrev.ligaMed.avg) * 100) / 100;
    if (d >= 3.5) anom(arranque.season, 'INFLACION', `media de la liga ${arranquePrev.ligaMed.avg} → ${arranque.ligaMed.avg} (+${d})`);
    if (ligaMedBase != null && arranque.ligaMed.avg - ligaMedBase >= 4)
      anom(arranque.season, 'INFLACION', `deriva acumulada ${arranque.ligaMed.avg} vs ${ligaMedBase} de la primera temporada (+${Math.round((arranque.ligaMed.avg - ligaMedBase) * 100) / 100})`);
  }
  if (arranque.ligaMed.max > 99) anom(arranque.season, 'INFLACION', `media máxima de liga ${arranque.ligaMed.max} > 99`);
  if (arranque.plantilla.medAvg > 90) anom(arranque.season, 'INFLACION', `media de plantilla ${arranque.plantilla.medAvg} > 90`);
  if (arranque.plantilla.n && (arranque.plantilla.n < 14 || arranque.plantilla.n > 40))
    anom(arranque.season, 'PLANTILLA', `${arranque.plantilla.n} efectivos al arrancar`);
  const off = arranque.offseason;
  if (off) {
    if (off.transfers) {
      if (off.transfers.count === 0) anom(arranque.season, 'MERCADO', 'verano con 0 traspasos IA');
      (off.transfers.top || []).forEach(t => {
        if (t.med < 45) anom(arranque.season, 'MERCADO', `top del mercado con media ${t.med}: ${t.name} → ${t.to}`);
        if (!(t.price > 0) || t.price > 2500) anom(arranque.season, 'MERCADO', `precio ${t.price} fuera de rango: ${t.name}`);
      });
    }
    const prev = temporadas[temporadas.length - 1];
    if (prev && off.moves) {
      const plazasDesc = 3;
      const descendia = prev.pos > prev.equipos - plazasDesc;
      if (off.moves.userRelegated && !descendia)
        anom(arranque.season, 'COMPOSICION', `descendido habiendo quedado ${prev.pos}º de ${prev.equipos}`);
      if (!off.moves.userRelegated && descendia && !off.moves.userPromoted)
        anom(arranque.season, 'COMPOSICION', `quedó ${prev.pos}º de ${prev.equipos} sin descender`);
      if (off.moves.userRelegated && arranque.div !== 2)
        anom(arranque.season, 'COMPOSICION', `descendido pero el arranque dice div ${arranque.div}`);
      if (off.moves.userPromoted && arranque.div !== 1)
        anom(arranque.season, 'COMPOSICION', `ascendido pero el arranque dice div ${arranque.div}`);
    }
  }
  if (arranque.careerHistory != null && arranque.careerHistory !== i)
    anom(arranque.season, 'CARRERA', `career.history tiene ${arranque.careerHistory} entradas tras ${i} cierres`);
  if (off) {
    const mv = off.moves ? [
      off.moves.down && off.moves.down.length ? `bajan ${off.moves.down.join('/')}` : null,
      off.moves.up && off.moves.up.length ? `suben ${off.moves.up.join('/')}` : null,
      off.moves.userRelegated ? 'USUARIO DESCENDIDO' : null,
      off.moves.userPromoted ? 'USUARIO ASCENDIDO' : null,
    ].filter(Boolean).join(' · ') : null;
    console.log(`  verano: ${off.retiredAll} retiradas · ${off.debuts} debuts` +
      (off.transfers ? ` · mercado ${off.transfers.count} mov. (${off.transfers.volume})` : '') +
      (off.contracts ? ` · contratos +${off.contracts.renewed}/-${off.contracts.exits}` : '') +
      (mv ? ` · ${mv}` : ''));
  }

  // — jugar la temporada —
  const fin = await jugarTemporada(SEED + i * 7919);
  temporadas.push(fin);
  console.log(`  ${fin.pos}º/${fin.equipos} · ${fin.me.pts} pts (${fin.me.pg}-${fin.me.pe}-${fin.me.pp}) · GF ${fin.me.gf} GC ${fin.me.gc} · campeón ${fin.campeon} ${fin.champPts}`);
  console.log(`  liga: ${fin.liga.partidos} partidos, ${fin.liga.mediaGoles} goles/p, margen máx ${fin.liga.margenMax}, goleadas≥5: ${fin.liga.blowouts}`);
  console.log(`  caja ${fin.money} · presupuesto ${fin.budget} · plantilla ${fin.squad.n} (${fin.squad.por} POR, media ${fin.squad.medAvg}, máx ${fin.squad.medMax})` +
    (fin.pichichi ? ` · pichichi ${fin.pichichi.name} ${fin.pichichi.g}` : '') +
    (fin.cupsWon.length ? ` · copas: ${fin.cupsWon.join(',')}` : ''));

  // — detector de cierre —
  if (!fin.over) {
    /* Cese de la junta (F-12): la carrera murió — playOpen devuelve null
       por diseño y la temporada no puede cerrarse. Término legal, no
       trabada; se informa y la simulación termina aquí. */
    if (fin.fired) {
      console.log(`  ⚑ término legal: la junta cesó al mánager (${fin.fired.kind}) en la jornada ${fin.fired.round} — game over F-12`);
    } else {
      anom(fin.season, 'TRABADA', `la temporada no terminó tras ${fin.eventos} eventos (tope ${CAP_EVENTOS})`);
    }
  }
  const jornadasEsperadas = 2 * (fin.equipos - 1);
  if (!fin.fired && fin.jornadas !== jornadasEsperadas)
    anom(fin.season, 'TRABADA', `liga jugó ${fin.jornadas} jornadas de ${jornadasEsperadas} esperadas`);
  if (fin.liga.margenMax >= 10) anom(fin.season, 'GOLEADA', `margen máximo ${fin.liga.margenMax}`);
  if (fin.liga.partidos && fin.liga.blowouts / fin.liga.partidos > 0.10)
    anom(fin.season, 'GOLEADA', `${fin.liga.blowouts} goleadas≥5 de ${fin.liga.partidos} partidos (${Math.round(fin.liga.blowouts / fin.liga.partidos * 100)}%)`);
  if (fin.liga.mediaGoles < 1.8 || fin.liga.mediaGoles > 4.5)
    anom(fin.season, 'MEDIA-GOLES', `${fin.liga.mediaGoles} goles/partido`);
  if (fin.money < 0) anom(fin.season, 'RUINA', `tesorería en rojo: ${fin.money}`);
  if (fin.budget < 0) anom(fin.season, 'RUINA', `presupuesto negativo: ${fin.budget}`);
  if (fin.squad.medMax > 99) anom(fin.season, 'INFLACION', `jugador con media ${fin.squad.medMax} > 99`);
  if (fin.squad.over95 >= 5) anom(fin.season, 'INFLACION', `${fin.squad.over95} jugadores con media ≥95`);
  if (fin.squad.n < 14 || fin.squad.n > 40) anom(fin.season, 'PLANTILLA', `${fin.squad.n} efectivos al cierre`);
  if (fin.squad.por === 0) anom(fin.season, 'PLANTILLA', 'plantilla sin porteros');
  if (fin.squad.dup > 0) anom(fin.season, 'PLANTILLA', `${fin.squad.dup} nombres duplicados`);

  if (errors.length > err0)
    anom(fin.season, 'ERROR-JS', errors.slice(err0).slice(0, 3).join(' | '));

  // — transición —
  if (fin.fired) {
    console.log('  (la carrera terminó con el cese — no hay más temporadas que simular)');
    break;
  }
  if (i < N - 1) {
    const next = await cerrarTemporada(SEED + i * 104729);
    const ok = await esperarTemporada(next);
    if (!ok) {
      anom(fin.season, 'TRANSICION', `no llegó la temporada ${next} tras ${Math.round(TRANSITION_TIMEOUT / 1000)}s`);
      break;
    }
    arranquePrev = arranque;
  } else {
    arranquePrev = arranque;
  }
}

/* ---------- informe ---------- */
console.log('=== RESUMEN DE TEMPORADAS ===');
temporadas.forEach(t => console.log(
  `  ${t.season.padEnd(9)} ${String(t.pos).padStart(2)}º ${String(t.me.pts).padStart(3)}pts · GF ${t.me.gf} GC ${t.me.gc} · caja ${t.money} · media pl. ${t.squad.medAvg} · campeón ${t.campeon}`));

console.log(`=== ANOMALÍAS (${anomalias.length}) ===`);
anomalias.forEach(a => console.log(`  [${a.tipo}] ${a.temporada}: ${a.detalle}`));
if (!anomalias.length) console.log('  ninguna — el mundo envejeció limpio');

console.log(`=== ERRORES JS (${errors.length}) ===`);
errors.slice(0, 10).forEach(e => console.log(' ·', e));

await browser.close();
process.exit(anomalias.length || errors.length ? 1 : 0);
