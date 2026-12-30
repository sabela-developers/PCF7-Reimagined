/* =========================================================================
   PC FÚTBOL 7 · REMAKE — MOTOR DE TEMPORADA, ESTADO Y GUARDADO
   Liga a doble vuelta (domingos), Copa del Rey (miércoles) y Copa de la UEFA
   (jueves) en un único calendario. Simulación, eliminatorias, economía y plantilla.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.league = (() => {
  const D = PCF.DATA;
  const U = D.userTeam;
  const C = D.competitions;
  const KEY = D.saveKey || 'pcf7-temporada-99';
  const VERSION = 3;
  const TEAM = Object.fromEntries([...D.teams, ...D.segundaTeams, ...D.uefaTeams].map(t => [t.id, t]));
  const SCHEDULE = buildSchedule(D.teams.map(t => t.id));
  const ROUNDS = SCHEDULE.length;
  /* Mercado de invierno: cruce de la jornada mitad (19 en una liga de 38)
     y copia prístina del índice ligero tal como lo inyectó packboot al
     evaluarse el motor. La mutación viva nunca se guarda: se restaura esta
     base y se reaplican los mismos movimientos tras cada load. */
  const WINTER_ROUND = Math.ceil(ROUNDS / 2);
  const BASE_LEAGUE_PLAYERS = JSON.parse(JSON.stringify(D.leaguePlayers || {}));
  /* Fuerzas de arranque prístinas (slice 19): la foto del payload tal como
     lo inyectó packboot — ya viva del mundo compuesto. La ventana de
     invierno re-deriva la fuerza de los rivales del índice mutado al
     cruzar la jornada mitad; esta base se restaura siempre antes, con el
     mismo patrón del índice — save/load idempotente sin estado nuevo. */
  const BASE_TEAM_STR = {};
  Object.keys(TEAM).forEach(id => { BASE_TEAM_STR[id] = TEAM[id] && TEAM[id].strength; });
  const EVENTS = buildEvents();
  let S = null;

  /* ---------- utilidades ---------- */
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  function dateOfWeek(week, weekday = 0) { return new Date(D.seasonStart.y, D.seasonStart.m, D.seasonStart.d + 7 * week + weekday); }

  /* Método del círculo: el primer equipo queda fijo y el resto rota. */
  function buildSchedule(ids) {
    const n = ids.length;
    let arr = ids.slice();
    const first = [];
    for (let r = 0; r < n - 1; r++) {
      const round = [];
      for (let i = 0; i < n / 2; i++) {
        const a = arr[i], b = arr[n - 1 - i];
        const aHome = i === 0 ? r % 2 === 0 : (r + i) % 2 === 0;
        round.push(aHome ? { h: a, a: b } : { h: b, a: a });
      }
      first.push(round);
      arr = [arr[0], arr[n - 1], ...arr.slice(1, n - 1)];
    }
    return first.concat(first.map(rd => rd.map(m => ({ h: m.a, a: m.h }))));
  }

  /* Calendario único ordenado por fecha. */
  function buildEvents() {
    const ev = [];
    for (let j = 0; j < ROUNDS; j++) ev.push({ comp: 'liga', round: j, week: j, date: dateOfWeek(j) });
    Object.keys(C).filter(k => k !== 'liga').forEach(comp => {
      C[comp].rounds.forEach((r, ri) => r.weeks.forEach((w, leg) => {
        ev.push({ comp, round: ri, leg, legs: r.weeks.length, week: w, date: dateOfWeek(w, C[comp].weekday), final: !!r.final });
      }));
    });
    return ev.sort((a, b) => a.date - b.date).map((e, i) => ({ ...e, i }));
  }

  function poisson(lambda) {
    const L = Math.exp(-lambda);
    let k = 0, p = 1;
    do { k++; p *= Math.random(); } while (p > L);
    return k - 1;
  }

  function poissonSplit(lambda, mul, frac = 1) {
    /* frac: fracción del partido que se simula (partido abierto, F-22) —
       los lambdas se acotan como en el partido entero y luego se escalan:
       adelgazamiento de Poisson, idéntico en esperanza al sorteo único. */
    const baseL = clamp(lambda, 0.15, 4) * frac;
    const realL = clamp(lambda * mul, 0.15, 4) * frac;
    if (realL > baseL + 1e-9) {
      const extra = poisson(realL - baseL);
      return { goals: poisson(baseL) + extra, extra, baseL, realL };
    }
    return { goals: poisson(realL), extra: 0, baseL, realL };
  }

  function scorePace(margin) {
    if (margin >= 5) return { lead: 0.18, trail: 1.18 };
    if (margin === 4) return { lead: 0.42, trail: 1.1 };
    if (margin === 3) return { lead: 0.72, trail: 1.05 };
    return { lead: 1, trail: 1 };
  }

  function scoreAwarePoisson(rateH, rateA, frac = 1, score = null) {
    const startH = score && score.hg || 0;
    const startA = score && score.ag || 0;
    const baseRateH = clamp(rateH.base, 0.15, 4);
    const realRateH = clamp(rateH.real, 0.15, 4);
    const baseRateA = clamp(rateA.base, 0.15, 4);
    const realRateA = clamp(rateA.real, 0.15, 4);
    const steps = Math.max(1, Math.ceil((frac * 90) / 3));
    const stepFrac = frac / steps;
    let hg = 0, ag = 0, extraH = 0, extraA = 0, stopsH = 0, stopsA = 0;
    const tagExtra = (n, baseL, realL) => {
      let extra = 0;
      if (realL <= baseL + 1e-9) return 0;
      const p = (realL - baseL) / realL;
      for (let i = 0; i < n; i++) if (Math.random() < p) extra++;
      return extra;
    };
    for (let step = 0; step < steps; step++) {
      const curH = startH + (score && score.freezeH ? 0 : hg);
      const curA = startA + (score && score.freezeA ? 0 : ag);
      const margin = Math.abs(curH - curA);
      const pace = scorePace(margin);
      const diff = curH - curA;
      const mulH = diff > 0 ? pace.lead : diff < 0 ? pace.trail : 1;
      const mulA = diff < 0 ? pace.lead : diff > 0 ? pace.trail : 1;
      const baseH = clamp(baseRateH * mulH, 0.02, 4) * stepFrac;
      const realH = clamp(realRateH * mulH, 0.02, 4) * stepFrac;
      const baseA = clamp(baseRateA * mulA, 0.02, 4) * stepFrac;
      const realA = clamp(realRateA * mulA, 0.02, 4) * stepFrac;
      const gh = poisson(realH), ga = poisson(realA);
      hg += gh; ag += ga;
      extraH += tagExtra(gh, baseH, realH);
      extraA += tagExtra(ga, baseA, realA);
      if (baseH > realH + 1e-9) stopsH += poisson(baseH - realH);
      if (baseA > realA + 1e-9) stopsA += poisson(baseA - realA);
    }
    return {
      hg, ag, extraH, extraA, stopsH, stopsA,
      baseH: baseRateH * frac, realH: realRateH * frac,
      baseA: baseRateA * frac, realA: realRateA * frac
    };
  }

  /* Carriles de ataque ↔ orientación: patrones canónicos y proyección.
     lanes[0] banda alta, lanes[1] carril central, lanes[2] banda baja
     (horizontal de la pizarra). La proyección a focus es la regla honesta
     de un solo sentido: solo centro → por dentro; solo bandas → bandas;
     cualquier mezcla (o ningún carril) → mixto. */
  function lanesForFocus(focus) {
    return focus === 0 ? [false, true, false] : focus === 2 ? [true, false, true] : [true, true, true];
  }
  function focusForLanes(lanes) {
    const bands = (lanes[0] ? 1 : 0) + (lanes[2] ? 1 : 0);
    const center = lanes[1] ? 1 : 0;
    if (center && !bands) return 0;
    if (bands && !center) return 2;
    return 1;
  }

  /* ---------- trasplante 3c paso 4: migración forzosa del modelo viejo ----------
     La retirada deja UN solo modelo vivo (docs/TACTICA-TRASPLANTE-3C.md §9.2):
     si el save no tiene tactics.pro válido se construye aquí desde el dibujo
     legado (formation/pressure/advanced/plans raíz) con la inversa medible
     de proAdvancedView, y los campos del modelo viejo se borran del estado.
     En el 100% de las carreras reales (advanced de fábrica, neutro) el
     dibujo sembrado produce el informe neutro exacto — delta cero por
     construcción; los saves exóticos se miden canal a canal en §9.8. */
  const PRO_PRESETS = [
    null,
    { formation: '4-4-2', pressure: 1, av: { line: -1, compact: -1, lanes: [false, true, false] } },
    { formation: '4-3-3', pressure: 4, av: { line: 2, compact: 1, lanes: [true, true, true] } }
  ];
  function proValid(pro) {
    return !!(pro && pro.v === 1 && Array.isArray(pro.slots) && pro.slots.length === 3
      && pro.slots.every(ps => ps && Array.isArray(ps.attackPos) && ps.attackPos.length >= 11
        && Array.isArray(ps.defensePos) && ps.defensePos.length >= 11));
  }
  function proFromLegacy() {
    const tc = S.tactics || {};
    const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
    const cx = v => Math.max(0.03, Math.min(0.97, v));
    const cy = v => Math.max(0.05, Math.min(0.95, v));
    const mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
    const std = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) * (v - m)))); };
    const defAv = () => ({
      width: 0, line: 0, compact: 0, focus: 1,
      lanes: [true, true, true],
      ball: { POR: 0, DEF: 1, MED: 1, DEL: 1 },
      runs: { attack: {}, defense: {} }, marking: {}
    });
    const normAv = src => {
      const av = { ...defAv(), ...(src || {}) };
      av.ball = { ...defAv().ball, ...((src && src.ball) || {}) };
      av.runs = {
        attack: { ...((src && src.runs && src.runs.attack) || {}) },
        defense: { ...((src && src.runs && src.runs.defense) || {}) }
      };
      av.marking = { ...((src && src.marking) || {}) };
      if (!Array.isArray(av.lanes) || av.lanes.length !== 3) av.lanes = lanesForFocus(clamp(Number(av.focus ?? 1), 0, 2));
      else av.lanes = av.lanes.slice(0, 3).map(v => !!v);
      return av;
    };
    const active = clamp(Number(tc.activePlan) || 0, 0, 2);
    const plans = Array.isArray(tc.plans) ? tc.plans : [];
    const mkSlot = k => {
      let formation, pressure, avSrc;
      if (k === active) {
        formation = S.formation;
        pressure = tc.pressure != null ? tc.pressure : 2;
        avSrc = tc.advanced;
      } else {
        const pl = plans[k] && typeof plans[k] === 'object' ? plans[k] : null;
        const pre = PRO_PRESETS[k] || {};
        formation = (pl && typeof pl.formation === 'string' && pl.formation) || pre.formation || S.formation;
        pressure = pl && typeof pl.pressure === 'number' ? pl.pressure : (pre.pressure != null ? pre.pressure : 2);
        avSrc = pl && pl.advanced ? pl.advanced : { ...(tc.advanced || {}), ...(pre.av || {}) };
      }
      const av = normAv(avSrc);
      if (!D.formations[formation]) formation = S.formation;
      const fslots = D.formations[formation] || [];
      /* Síntesis base — la misma de siempre — y encima la inversa geométrica
         de los sliders (§9.3.2): el informe medirá sobre estas posiciones
         exactamente lo que el modelo viejo declaraba en width/line/compact. */
      const atkPos = fslots.slice(0, 11).map(sl => { const h = v2h(sl.x, sl.y); return { x: cx(h.x), y: cy(h.y) }; });
      while (atkPos.length < 11) atkPos.push({ x: 0.5, y: 0.5 });
      const defPos = atkPos.map((p, i) => i === 0 ? { x: 0.05, y: 0.5 } : { x: cx(Math.max(0.14, p.x * 0.63)), y: p.y });
      /* pressureLineX: si el seguimiento por línea era no-neutro, su media
         manda (es el canal que el informe leía de verdad); si no, la presión
         raíz — exacta en el default (2 ≡ 0.48) y portadora de la intención. */
      const bv = ['DEF', 'MED', 'DEL'].map(kk => clamp(Number(av.ball[kk] ?? 1), 0, 3));
      let px;
      if (bv.some(v => v !== 1)) {
        const bf = (bv[0] + bv[1] + bv[2]) / 3;
        px = bf >= 1 ? 0.48 + ((bf - 1) / 2) * 0.24 : 0.48 + (bf - 1) * 0.24;
      } else {
        px = 0.24 + clamp(Number(pressure) || 0, 0, 4) / 4 * 0.48;
      }
      px = clamp(px, 0.24, 0.72);
      const pressNorm = clamp((px - 0.48) / 0.24, -1, 1);
      const wsl = clamp(Number(av.width) || 0, -2, 2);
      if (wsl) {
        const ys = atkPos.slice(1, 11).map(p => p.y);
        const m = mean(ys), sd = std(ys);
        const target = sd + wsl * 0.03;
        if (sd > 1e-6 && target > 0) {
          const f = target / sd;
          for (let i = 1; i < 11; i++) atkPos[i].y = cy(m + (atkPos[i].y - m) * f);
        }
      }
      const csl = clamp(Number(av.compact) || 0, -2, 2);
      if (csl) {
        const xs = defPos.slice(1, 11).map(p => p.x);
        const m = mean(xs), sd = std(xs);
        const target = sd + csl * 0.03;
        if (sd > 1e-6 && target > 0) {
          const f = target / sd;
          for (let i = 1; i < 11; i++) defPos[i].x = cx(m + (defPos[i].x - m) * f);
        }
      }
      const lsl = clamp(Number(av.line) || 0, -2, 2);
      if (lsl) {
        /* La línea del informe suma geometría + pressNorm — se descuenta lo
           que la presión ya aporta o se contaría dos veces (§9.3.2). */
        const delta = (lsl - pressNorm) * 0.08;
        for (let i = 1; i < 11; i++) defPos[i].x = cx(defPos[i].x + delta);
      }
      /* Flechas: la bolsa de origen manda en el tipado (§9.3.4/§9.3.6) — lo
         que era ataque sigue en ataque aunque apunte hacia atrás. Una flecha
         por jugador: gana la de mayor magnitud; a empate, la de ataque; el
         marcaje es la última prioridad. */
      const cands = [];
      const pushVec = (i, v, bag) => {
        const dx = Number(v && v.dx) || 0, dy = Number(v && v.dy) || 0;
        if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
        const dxh = -dy / 100, dyh = dx / 100;
        cands.push({ i, bag, dxh, dyh, mag: Math.abs(dxh) + Math.abs(dyh) });
      };
      Object.keys(av.runs.attack).forEach(key => {
        const i = Number(key);
        if (i >= 0 && i < 11) pushVec(i, av.runs.attack[key], 'attack');
      });
      Object.keys(av.runs.defense).forEach(key => {
        const i = Number(key);
        if (i >= 0 && i < 11) pushVec(i, av.runs.defense[key], 'defense');
      });
      Object.keys(av.marking).forEach(key => {
        const i = Number(key);
        if (i >= 0 && i < 11 && Number(av.marking[key]) === 2) cands.push({ i, bag: 'mark', mag: 0 });
      });
      const prio = { attack: 0, defense: 1, mark: 2 };
      cands.sort((a, b) => (b.mag - a.mag) || (prio[a.bag] - prio[b.bag]));
      const bySlot = {};
      cands.forEach(c => { if (!bySlot[c.i]) bySlot[c.i] = c; });
      const arrows = Object.keys(bySlot).map(key => {
        const c = bySlot[key];
        if (c.bag === 'mark') return { slot: c.i, type: 'arrow_mark', opp: c.i };
        const o = c.bag === 'defense' ? defPos[c.i] : atkPos[c.i];
        const type = c.bag === 'defense' ? 'arrow_back'
          : (Math.abs(c.dyh) > Math.abs(c.dxh) && Math.abs(c.dyh) > 0.06) ? 'arrow_cut' : 'arrow_run';
        return { slot: c.i, type, toX: cx(o.x + c.dxh), toY: cy(o.y + c.dyh) };
      }).sort((a, b) => a.slot - b.slot);
      return {
        formation,
        attackPos: atkPos.map(p => ({ x: p.x, y: p.y })),
        defensePos: defPos.map(p => ({ x: p.x, y: p.y })),
        pressureLineX: px,
        attackLanes: av.lanes.slice(),
        arrows
      };
    };
    return { v: 1, activeSlot: active, roles: {}, slots: [0, 1, 2].map(mkSlot), formSig: S.formation };
  }
  function migrateProFromLegacy() {
    const tc = S.tactics;
    if (!tc) return;
    if (!proValid(tc.pro)) tc.pro = proFromLegacy();
    delete tc.advanced; delete tc.plans; delete tc.activePlan; delete tc.style; delete tc.mentality;
  }

  /* Táctica base. Desde el paso 4 hay UN solo modelo vivo: el dibujo rico
     de la pizarra (tactics.pro), que nace por migración en la carga o en el
     arranque de la carrera. La presión raíz sigue viva como canal de
     tarjetas/desgaste/fuerza sincronizado con la línea de presión de la
     pizarra; los tiradores son personal, no identidad. */
  function defaultTactics() {
    return {
      pressure: 2,
      // Tiradores designados por tipo de balon parado (ids ordenados; la
      // tanda de penaltis se decide con esta lista, asi que el orden manda).
      takers: { pen: [], fki: [], fkd: [], cki: [], ckd: [] }
    };
  }

  /* Normalización barata del bloque de táctica (presión raíz y tiradores
     lleguen como lleguen). La migración al modelo rico corre SOLO en la
     carga/arranque (migrate=true): es normalización de save, no un efecto
     lateral de leer el estado a mitad de partido. */
  function normalizeTactics(migrate = false) {
    const base = defaultTactics();
    if (!S.tactics) S.tactics = base;
    else {
      S.tactics = { ...base, ...S.tactics };
      S.tactics.takers = { ...base.takers, ...(S.tactics.takers || {}) };
    }
    /* Migración forzosa (§9.2-9.3): el save entra al modelo rico y los
       campos del modelo viejo se borran del estado. */
    if (migrate) migrateProFromLegacy();
    return S.tactics;
  }

  /* ---------- estado ---------- */
  /* En qué Europa juega el club del usuario: los cuatro primeros por fuerza
     (ranking derivado de medias reales) van a la Champions, el quinto y el
     sexto a la Copa de la UEFA y el resto se queda en casa — como manda la
     zona de la clasificación que ya pinta la UI (1-4 ucl, 5-6 uefa). */
  function userEuroComp() {
    if (!C.uefa) return null;
    /* En Segunda no hay Europa: una plaza continental no se gana por
       fuerza desde el descenso — la liga que se juega manda, no el
       nombre del club (slice 3, segunda mitad). */
    if ((D.div || 1) > 1) return null;
    /* Sin bolsa europea no hay Europa: más allá del horizonte de datos
       (post-2026/27) el registro no tiene clubes reales de otras ligas y
       la competición continental se apaga sola en vez de romper el sorteo
       (degradación honesta — límite documentado del mundo divergente). */
    if (!Array.isArray(D.uefaTeams) || !D.uefaTeams.length) return null;
    const myStr = (TEAM[U] && TEAM[U].strength) || 70;
    const rank = 1 + D.teams.filter(t => (t.strength || 0) > myStr).length;
    if (!C.ucl) return rank <= 6 ? 'uefa' : null;
    return rank <= 4 ? 'ucl' : rank <= 6 ? 'uefa' : null;
  }

  function newState() {
    const euroComp = userEuroComp();
    const table = {};
    D.teams.forEach(t => { table[t.id] = { pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, pts: 0, last: [] }; });
    S = {
      version: VERSION,
      ev: 0,                // próximo evento por disputar
      view: 0,              // evento mostrado en la cabecera
      table,
      results: [],          // resultados de Liga por jornada (todas las parejas)
      pstats: {},           // carrera Pichichi: 'equipo|corto' -> {team,name,pos,g}
      kstats: {},           // carrera Zamora: 'equipo|corto' -> {team,name,pj,gc}
      played: {},           // resultado del usuario por índice de evento
      cups: Object.fromEntries(Object.keys(C).filter(k => k !== 'liga').map(k => [k,
        { alive: k === 'copa' ? true : k === euroComp, champion: false, ties: {} }])),
      euroComp,
      money: (D.career && typeof D.career.money === 'number') ? D.career.money : D.startMoney,
      budget: D.startBudget,
      /* El salario es un contrato congelado (slice 9): si el jugador ya
         trae wage válido en el payload — cruzó el verano con contrato
         vivo — MANDA bit a bit, no se re-deriva. Solo firman a mercado
         los que vienen sin él: el arranque de carrera y la renovación
         (que revalúa exactamente así: borrando el viejo). */
      squad: D.squad.map(p => ({
        ...p, moral: randInt(84, 95), form: randInt(93, 100), injured: 0,
        /* F2-4: la confianza en el mánager arranca en su base — el
           fichaje nuevo (sign/promote) nace con la del recién llegado. */
        trust: VCFG().trustBase ?? 60,
        wage: (typeof p.wage === 'number' && isFinite(p.wage) && p.wage > 0) ? p.wage : marketWage(p.med, p.age)
      })),
      staffLevels: Object.fromEntries(D.staff.map(e => [e.id, e.level])),
      formation: '4-4-2 Rombo',
      xi: [],
      tactics: defaultTactics(),
      training: {},
      positionTraining: {},
      insurance: {},
      stats: {},            // contadores de temporada por id de jugador (equipo del usuario)
      matchStats: {},       // índice de evento -> líneas por jugador; materia prima de CALIFICACIÓN
      ratings: {},          // notas de prensa agregadas por id: {n,sum,last,best,worst}
      ticket: 3500,
      bonus: 1,
      /* Prima por objetivo (PV-14, calco del PRIMAS de PCF5): millones
         prometidos al vestuario si la junta da por cumplida su meta —
         se abona en boardObjBonus al volcar b.done='done'. */
      bonusObj: 0,
      upgrades: [],
      capacity: D.stadiumCapacity,
      signed: [],
      /* Negativas de fichaje de la temporada (slice 15): una respuesta por
         jugador y temporada — el rechazo persiste aunque la reputación
         suba después, sin granja de re-intentos. Estado de temporada como
         `signed`: nace vacío y cruza el save/load dentro de la temporada. */
      signRefused: [],
      /* Cesiones del usuario (slice 16): la ventana de decisión vive al
         cerrar la temporada. loanOut son las cesiones ACEPTADAS — clave
         estable + destino con nombre y fuerza + año — estado de verdad
         porque la decisión no es derivable (la bolsa de destinos rota con
         los ascensos); las consume packboot en la transición vía carry.
         loanRefused son las negativas del jugador — sparse, una respuesta
         por jugador y temporada como signRefused. Los dos nacen vacíos
         cada temporada: la tirada lleva el año en la semilla y la ventana
         anterior muere con su verano. Ausencia en legados = nunca
         intervenido, migración cero. */
      loanOut: [],
      loanRefused: [],
      /* El libro de operaciones del mánager (factory F-29b, spec
         mapa-componente §F-29b): cada traspaso real del usuario queda
         anotado {dir,kind,name,club,country,n,s,ev} — estado de verdad
         porque la operación no es derivable. Vacío en saves legados =
         nunca registrado, migración cero. Al cerrar la temporada el
         libro entra en career.signings (memoria de carrera, cap 160). */
      signLog: [],
      /* Mercado saliente (factory F-05): transferibles marcados por el
         míster (pid → precio pedido capturado al marcar + jornada) y las
         ofertas entrantes con su respuesta. Estado de verdad: ni la
         decisión de vender ni la respuesta a cada oferta son derivables.
         Vacío en saves legados = nunca intervenido, migración cero. */
      transfers: { listed: {}, offers: [], seq: 0 },
      /* Negociación de fichajes (factory F-07): operaciones abiertas y
         su historia (una por entrada de mercado), plazos comprometidos
         que golpean el ledger en su semana y el % de futura venta que
         queda debiendo el club comprador en cada fichaje pactado con él.
         Estado de verdad: la voluntad del vendedor y la historia de
         rondas no son derivables. Vacíos en legados = nunca negociado. */
      negotiations: [],
      duePayments: [],
      futureSellOn: {},
      /* F-28: derechos de recompra vivos en las dos direcciones
         ({pid→{ours, club, clubId, price, until, snap}}) y las llamadas
         de agentes que revelaron entradas ocultas ({tid→week}). */
      buyBack: {},
      agentCalls: {},
      /* Incertidumbre del mercado (factory F2-1a): puntos de
         investigación por entrada de la agenda y por club rival
         ('club:'+id) — lo aprendido no es derivable, es estado de
         verdad; scoutFocus son los informes encargados por el míster.
         Vacíos en legados = temporada sin red trabajada, migración
         cero. */
      know: {},
      scoutFocus: [],
      /* Expediciones de ojeo (factory F2-1b, regla 3 de la spec): los
         viajes del especialista a una zona del mapa con su cuenta
         atrás, lo que ya descubrieron (expFound revela la entrada
         oculta para siempre), los informes que quedan guardados en la
         ficha (reports por id de entrada) y el historial de viajes.
         Estado de verdad: ni el encargo ni su resultado son
         derivables. Vacíos en legados = nunca hubo expedición. */
      expeditions: [],
      expFound: [],
      reports: {},
      expLog: [],
      expSeq: 0,
      /* Banca del club (factory F-09): créditos vivos con su cuota
         semanal, inversiones a plazo con su vencimiento y el contador de
         semanas seguidas en números rojos que la junta leerá para el
         cese económico (spec directiva). Estado de verdad: los contratos
         bancarios y su calendario no son derivables. Vacío en legados =
         club que nunca pidió un crédito, migración cero. */
      finance: { loans: [], inv: [], seq: 0, red: 0, hist: [], weeks: {} },
      /* El recinto (factory F-14): obras adjudicadas con su cuenta atrás,
         cuotas comprometidas del pago a plazos, estado del césped (0-100),
         contador de obras, techo estructural memoizado y semáforo de los
         avisos del panel. capMax 0 = se calcula al primer uso (necesita
         S.capacity y el stadiumReal del payload ya sentados). */
      stadium: { works: [], debts: [], pitch: 90, seq: 0, capMax: 0, pitchWarned: '', zones: {}, seen: null },
      /* Cesiones HACIA el usuario (slice 17): las negativas del cedido
         ofrecido — sparse, una respuesta por jugador y temporada como
         signRefused/loanRefused. Las ofertas aceptadas no necesitan
         estado: la verdad es la marca en el propio jugador materializado,
         que viaja en el squad del save. Las ignoradas mueren sin rastro
         al cruzar la primera vuelta (default pasivo). Ausencia en legados
         = nunca intervenido, migración cero. */
      loanInRefused: [],
      // juveniles de canteras ajenas fichados tras ojeo inferior — en la
      // primera temporada nace vacío; en las transiciones llega sembrado
      // por el payload (cruzaron el verano con el club, envejecidos +1)
      youthPlus: Array.isArray(D.youthPlus) ? D.youthPlus.map(y => ({ ...y })) : [],
      ledger: (D.career && typeof D.career.money === 'number')
        ? [{ key: 'Saldo arrastrado de la temporada anterior', amount: D.career.money }]
        : [{ key: 'Saldo inicial aprobado por la directiva', amount: D.startMoney }],
      /* Estado de carrera (slice 4): palmarés e historial cruzan las
         temporadas; la caja vive en money. Solo existe en carreras con
         transición — una partida recién empezada aún no tiene pasado. */
      career: D.career ? { seasons: D.career.seasons || 0, palmares: D.career.palmares || [], history: D.career.history || [] } : null,
      /* La identidad de la carrera se estampa en el save: load() la
         verifica contra la del payload vivo y rechaza el save de una
         carrera muerta que pise la misma clave (anti-contaminación). */
      careerId: D.careerId || null,
      news: [],
      unread: 0,
      /* Feed de avisos por rol (factory F-02): cola por empleado de lo que
         le toca contar, apuntada donde nace cada hecho. La consume la
         tarjeta del desk con su acceso directo. */
      deskFeed: {},
      /* Bandeja de decisiones (factory F2-2): dilemas vivos del cuerpo
         técnico con 2-3 opciones y consecuencia diferida real; dilSeq
         numera, dilAusterity guarda el plan de recorte de nóminas
         firmado desde la bandeja (se cobra en financeWeek). */
      dilemmas: [], dilSeq: 0, dilAusterity: { left: 0, cut: 0 },
      /* Premios del mes y del año (factory F-15): acc acumula el tramo en
         curso (goles del Pichichi real y notas de prensa del usuario —
         los mismos hechos, sin sorteo paralelo), monthly guarda los
         publicados y yearly el palmarés del cierre. Estado de verdad: el
         ganador no es derivable una vez publicado. La opción `awards`
         gobierna la publicación, no la memoria. */
      awards: { monthly: [], acc: {}, yearly: null },
      /* Títulos de la temporada (factory F-16): hecho persistido de los
         campeonatos ganados — la liga por alirón o al cierre, las finales
         de copa — con el contexto que la escena narra (puntos/jornada,
         rival/sede/penaltis) y la marca `seen` de la ceremonia. La opción
         `champion` gobierna la pantalla, no el hecho ni el palmarés. */
      titles: [],
      /* Pretemporada (factory F-18): la ventana de amistosos tras la
         transición — se siembra abajo, tras el cuerpo técnico, solo si
         la temporada viene de una (D.career) y la opción gobierna la
         fase entera. null = temporada sin pretemporada gestionada. */
      preseason: null,
      /* Configuración del partido (factory F-39, spec partido-interactivo
         PI-1): modo por defecto, velocidad, comentarios y la tabla de
         teclas del modo interactivo. Viaja en el save — es preferencia
         de la carrera, no del navegador (eso es SET). matchCfg() rellena
         los huecos de los saves legados: migración cero. */
      mcfg: { mode: 'cronica', speed: 1, comments: true, keys: { ...MCFG_DEF_KEYS } },
      /* La junta del club (factory F-11): objetivo de temporada y
         confianza del palco — se resiembra justo tras el literal porque
         lee S.career para la memoria del verano. */
      board: null,
      lastMatch: null,
      lastGate: null
    };
    S.board = boardSeed();
    boardNotice('La junta fija el objetivo de la temporada: {obj}.', { obj: '@' + S.board.objective.label });
    /* Continuidad del banquillo y la pizarra (slice 6): si el payload
       trae continuity — carreras con transición — la formación, la
       táctica, el once y los empleados son los del club, no la salida
       de fábrica. El once y los tiradores viajan en claves estables
       (qid de jugador o nombre en minúsculas — los ids runtime se
       re-acuñan en cada arranque y los posicionales sintéticos son
       inestables por construcción) y se remapean contra la plantilla
       nueva; las entradas sin vivo (retirados del verano) quedan como
       hueco. El once cruza con reparación: el titular que sigue es tu
       hombre y el hueco lo rellena el mejor disponible de la demarcación
       — sin continuity, el autoPick de siempre. */
    const cont = D.continuity || null;
    let xiSeeded = false;
    if (cont) {
      if (cont.formation && D.formations[cont.formation]) S.formation = cont.formation;
      if (cont.staff2 && window.STAFF) {
        S.staff2 = JSON.parse(JSON.stringify(cont.staff2));
      }
      /* El libro de récords cruza el verano (F2-6): tot/era/run/log/
         legends viajan ya en claves estables — sin traducción — y el
         archivo se re-siembra del payload nuevo en records(). Con cambio
         de club el carry no lo trae: el libro es del club. */
      if (cont.records && typeof cont.records === 'object') S.records = JSON.parse(JSON.stringify(cont.records));
      const qidOfId = id => {
        const s = String(id || '');
        if (/-[py]\d+$/.test(s)) return null;  // posicional sintético: el qid es del club, no del jugador
        const m = /Q\d+/.exec(s);
        return m ? m[0] : null;
      };
      const byQid = {}, byName = {};
      S.squad.forEach(p => {
        const q = qidOfId(p.id);
        if (q && !byQid[q]) byQid[q] = p.id;
        const nm = String(p.raw || p.name || '').toLowerCase();
        if (nm && !byName[nm]) byName[nm] = p.id;
      });
      const resolveKey = k => {
        if (typeof k !== 'string' || k.length < 3) return null;
        if (k.indexOf('q:') === 0) return byQid[k.slice(2)] || null;
        if (k.indexOf('n:') === 0) return byName[k.slice(2)] || null;
        return null;
      };
      if (cont.tactics && typeof cont.tactics === 'object') {
        S.tactics = JSON.parse(JSON.stringify(cont.tactics));
        if (S.tactics.takers && typeof S.tactics.takers === 'object') {
          Object.keys(S.tactics.takers).forEach(k => {
            S.tactics.takers[k] = (Array.isArray(S.tactics.takers[k]) ? S.tactics.takers[k] : [])
              .map(resolveKey).filter(Boolean);
          });
        }
        /* Los roles de la pizarra cruzaron el verano en claves estables
           (trasplante 3c paso 4): vuelven aquí a ids runtime como los
           tiradores — la entrada sin vivo (retirado) se cae sola. */
        if (S.tactics.pro && S.tactics.pro.roles && typeof S.tactics.pro.roles === 'object') {
          const nr = {};
          Object.keys(S.tactics.pro.roles).forEach(k => {
            const id = resolveKey(k);
            if (id) nr[id] = S.tactics.pro.roles[k];
          });
          S.tactics.pro.roles = nr;
        }
        normalizeTactics(true);
      }
      if (Array.isArray(cont.xi) && cont.xi.length
          && D.formations[S.formation]
          && cont.xi.length === D.formations[S.formation].length) {
        const slots = D.formations[S.formation];
        const used = new Set();
        const seed = cont.xi.map(k => {
          const id = resolveKey(k);
          if (id && !used.has(id) && S.squad.some(p => p.id === id)) { used.add(id); return id; }
          return null;
        });
        const avail = S.squad.filter(matchFit);
        const best = list => list.filter(p => !used.has(p.id)).sort((a, b) => score(b) - score(a))[0];
        S.xi = slots.map((sl, i) => {
          if (seed[i]) return seed[i];
          const p = best(avail.filter(q => q.pos === sl.pos))
            || best(avail.filter(q => sl.pos === 'POR' || q.pos !== 'POR'))
            || best(S.squad);
          if (p) used.add(p.id);
          return p ? p.id : null;
        });
        xiSeeded = true;
      }
      /* El plan de entrenamiento cruza el verano (slice 8): cada entrada
         se remapea por la misma clave estable que el once y se siembra
         intacta ({cat, pts, mp} — el trabajo acumulado no se evapora en
         el verano). Las claves sin vivo en la plantilla nueva — retirados,
         vendidos — no resuelven y se caen solas. La categoría se valida
         contra TRAIN_CATS: un payload corrupto no ensucia el estado. */
      if (cont.training && typeof cont.training === 'object') {
        Object.keys(cont.training).forEach(k => {
          const id = resolveKey(k);
          const e = cont.training[k];
          if (!id || !e || TRAIN_CATS.indexOf(e.cat) < 0) return;
          S.training[id] = { cat: e.cat, pts: Number(e.pts) || 0, mp: Number(e.mp) || 0 };
        });
      }
      if (cont.positionTraining && typeof cont.positionTraining === 'object') {
        Object.keys(cont.positionTraining).forEach(k => {
          const id = resolveKey(k);
          const e = cont.positionTraining[k];
          if (!id || !e) return;
          const savedTarget = String(e.target || '').trim().toUpperCase();
          const legacyGroup = POSITION_TARGETS.includes(savedTarget) ? savedTarget : null;
          const targetFine = normalizePositionFine(e.targetFine)
            || (legacyGroup ? POSITION_DEFAULT_FINE[legacyGroup] : normalizePositionFine(savedTarget));
          const targetGroup = legacyGroup || positionGroupOf(targetFine);
          if (!targetFine || !targetGroup) return;
          S.positionTraining[id] = {
            target: targetGroup,
            targetFine,
            fineTarget: typeof e.fineTarget === 'boolean' ? e.fineTarget : !legacyGroup,
            pts: clamp(Number(e.pts) || 0, 0, 100),
            complete: !!e.complete,
            paused: !!e.paused,
            primary: POSITION_TARGETS.includes(e.primary) ? e.primary : (e.complete ? targetGroup : null),
            primaryFine: normalizePositionFine(e.primaryFine)
              || (e.complete && !legacyGroup ? targetFine : null),
            evidence: ['primary', 'secondary', 'unsupported'].includes(e.evidence)
              ? e.evidence : positionEvidenceOf(id, e.fineTarget ? targetFine : targetGroup).kind
          };
          if (S.positionTraining[id].primary) {
            const p = player(id);
            if (p) p.pos = S.positionTraining[id].primary;
          }
        });
      }
    }
    if (!xiSeeded) autoPick();
    deriveSquad18();
    const fx = fixtureAt(0);
    const home = fx.h === U;
    addNews(home ? 'Arranca la Liga {season}: el {u} recibe al {rv} en la primera jornada.' : 'Arranca la Liga {season}: el {u} visita al {rv} en la primera jornada.',
      { season: D.season, u: TEAM[U].name, rv: TEAM[home ? fx.a : fx.h].name }, 'Liga');
    if (euroComp) addNews('El {u} disputará esta temporada la {ec} y la Copa del Rey.', { u: TEAM[U].name, ec: '@@' + C[euroComp].name }, 'Club');
    else addNews('El {u} disputará esta temporada la Copa del Rey. No hay fútbol europeo esta temporada en el club.', { u: TEAM[U].name }, 'Club');
    if (window.STAFF) {
      const avg = S.squad.reduce((a, p) => a + p.med, 0) / Math.max(1, S.squad.length);
      /* Opción «empleados contratados al inicio» (F-20): apagada, el
         staff2 nace VACÍO — todas las vacantes dueñas de sus efectos
         (la vacante duele) y toca cubrirlas desde Empleados. Encendida,
         la siembra de siempre. staff2={} queda persistido y la
         migración no vuelve a sembrar. */
      if (mgr('staffHired', true)) {
        if (STAFF.migrateOrInit(S, Math.round(avg))) {
          addNews('El club presenta a su estructura deportiva para la temporada. Revisa el cuerpo técnico en Empleados.', {}, 'Club');
        }
      } else if (!S.staff2) {
        S.staff2 = {};
        addNews('El club arranca sin cuerpo técnico contratado: las vacantes se cubren desde Empleados.', {}, 'Club');
      }
      migrateTreeHook();
    }
    /* Pretemporada (F-18): el rodaje tras la transición — se siembra
       aquí, con el cuerpo técnico ya en pie, para que el aviso de su
       calendario lo firme el segundo. */
    S.preseason = preseasonSeed();
    /* El libro de récords (F2-6): siembra del archivo + totales f.ha/f.hg
       en el arranque, o adopción del carry de la temporada cerrada — el
       normalizador decide (flag seeded) y refresca el archivo del pack. */
    records();
    /* Verano del entre-temporadas (slice 1): las retiradas de tus veteranos
       y el balance del mundo se lloran en el arranque de la temporada nueva. */
    if (D.offseason && Array.isArray(D.offseason.retired) && D.offseason.retired.length) {
      D.offseason.retired.forEach(r => {
        addNews('{name} cuelga las botas a los {age} años. El club le agradece una carrera entera de servicio.', { name: r.name, age: r.age }, 'Club');
        /* F2-6: la carrera cerrada se evalúa contra el panteón — la
           leyenda propia entra con noticia propia. */
        historyRetired(r);
      });
    }
    if (D.offseason && D.offseason.retiredAll > 0) {
      addNews('El verano ha cambiado el fútbol: {n} jugadores de la Liga han puesto fin a su carrera.', { n: D.offseason.retiredAll }, 'Liga');
    }
    /* Los debuts del verano (slice 2): el salto generacional de las canteras
       reales. Los tuyos se anuncian uno a uno — siguen en el filial a la
       espera de tu decisión —; las perlas grandes de los rivales salen en
       el diario porque el mundo entero las espera, y el resto es la cifra
       agregada del relevo. Se siembran en este orden para que las tuyas
       queden arriba en el diario. */
    if (D.offseason && D.offseason.debuts) {
      const db = D.offseason.debuts;
      if (db.count > 0) {
        addNews('La cantera de la Liga también se mueve: {n} juveniles dan el salto al fútbol profesional esta temporada.', { n: db.count }, 'Liga');
      }
      (db.pearls || []).forEach(d => {
        addNews('El filial del {club} anuncia a {name}: la perla más esperada de su cantera debutará esta temporada.', { club: d.club, name: d.name }, 'Liga');
      });
      (db.mine || []).forEach(d => {
        const key = 'El filial anuncia que {name} está listo: esta temporada puede debutar con el primer equipo.';
        addNews(key, { name: d.name }, 'Cantera');
        feed('cantera', key, { name: d.name }, 'info', { open: 'filial', arg: d.id });
      });
    }
    /* Los movimientos del verano (slice 3, segunda mitad): la tabla final
       de la temporada cerrada decidió quién baja y quién sube. El descenso
       propio es innegociable y se cuenta en primera persona; el ascenso de
       vuelta, también. En la élite el movimiento es noticia de liga. */
    if (D.offseason && D.offseason.moves) {
      const mv = D.offseason.moves;
      const lista = arr => (arr || []).join(', ');
      if (mv.userRelegated) {
        addNews('El {club} consuma el descenso: la próxima temporada se juega en {segunda}. No hay atajos — solo el ascenso devuelve a la élite.', { club: TEAM[U].name, segunda: mv.segunda }, 'Club');
      } else if (mv.userPromoted) {
        addNews('¡El {club} es equipo de {primera}! El ascenso consumado devuelve al club a la élite.', { club: TEAM[U].name, primera: mv.primera }, 'Club');
      } else if (mv.userStaysDown) {
        addNews('El {club} no logra el ascenso: la temporada vuelve a jugarse en {segunda}.', { club: TEAM[U].name, segunda: mv.segunda }, 'Club');
      }
      if ((mv.up || []).length && !mv.userPromoted) {
        addNews('{up} ascienden a {primera}: la élite estrena caras en la nueva temporada.', { up: lista(mv.up), primera: mv.primera }, 'Liga');
      }
      if ((mv.down || []).length && !mv.userRelegated && !mv.userPromoted && !mv.userStaysDown) {
        addNews('{down} descienden a {segunda}: la tabla no perdona.', { down: lista(mv.down), segunda: mv.segunda }, 'Liga');
      }
    }
    /* El verano del banquillo (slice 6): las jubilaciones dejan su vacante
       — el mercado de candidatos es la respuesta —, los avisos 5/3/2/1
       piden planificar la sucesión y las renovaciones automáticas cuentan
       la continuidad del contrato. Las cadenas de retirada y aviso ya
       existían traducidas (se escribieron para este cableado). */
    if (D.offseason && D.offseason.staff) {
      const stf = D.offseason.staff;
      const roleName = r => (window.STAFFDEF && STAFFDEF.ROLES[r]) ? '@' + STAFFDEF.ROLES[r].name : r;
      (stf.retired || []).forEach(x => {
        addNews('{name} se retira del fútbol y deja vacante el puesto de {role}. Toca buscar sustituto.',
          { name: x.name, role: roleName(x.role) }, 'Club');
        /* la investigación viva del retirado murió con él en el verano —
           documentada en el diario, nunca en silencio (F1.5) */
        if (x.research) researchDeathNews(x.name, x.research.node, x.research.paid);
      });
      (stf.warnings || []).forEach(x => {
        addNews(x.years === 1
          ? '{name} ({role}) se jubila al final de la próxima temporada. Hay que planificar la sucesión ya.'
          : '{name} ({role}) tiene previsto jubilarse en {y} temporadas.',
          { name: x.name, role: roleName(x.role), y: x.years }, 'Club');
      });
      (stf.renewed || []).forEach(x => {
        addNews('{name} ({role}) renueva su contrato con el club por {y} temporadas más.',
          { name: x.name, role: roleName(x.role), y: x.years }, 'Club');
      });
      (stf.exits || []).forEach(x => {
        addNews('{name} ({role}) no renueva su contrato y deja el club. El puesto queda vacante.',
          { name: x.name, role: roleName(x.role) }, 'Club');
        if (x.research) researchDeathNews(x.name, x.research.node, x.research.paid);
      });
    }
    /* El verano contractual de la plantilla (slice 9): renovaciones con
       su año de fin nuevo y salidas libres honestas. Las salidas se
       siembran después de las renovaciones para que queden arriba en el
       diario — son la noticia que duele. */
    if (D.offseason && D.offseason.contracts) {
      const ctr = D.offseason.contracts;
      (ctr.renewed || []).forEach(x => {
        addNews('{name} renueva su contrato con el club hasta {y}.',
          { name: x.name, y: x.y }, 'Club');
      });
      (ctr.exits || []).forEach(x => {
        addNews('{name} se marcha libre al terminar contrato. El club le desea suerte en su nueva etapa.',
          { name: x.name }, 'Club');
      });
    }
    /* El mercado interior del verano (slices 10-11): los traspasos IA
       entre clubes de la liga. La cifra agregada se siembra primero y los
       tres movimientos de mayor media después en orden ascendente — el
       bombazo del verano queda arriba en el diario. Con precio desde el
       slice 11: tasados con la fórmula plana única del juego en el payload
       y formateados a magnitud de época al sembrar, la gramática exacta
       de los fichajes del usuario; la agregada lleva el volumen total del
       verano. Payloads legados sin precio caen en la plantilla sin cifra
       (honesto: no se inventa el pasado). */
    if (D.offseason && D.offseason.transfers) {
      const tr = D.offseason.transfers;
      const moneyOf = v => (window.PCF && PCF.mgr && PCF.mgr.get('euros'))
        ? Math.round(v * PCF.moneyEraK() / 166.386 * 10) / 10
        : fmt(Math.round(v * PCF.moneyEraK()));
      if (tr.count > 0) {
        if (typeof tr.volume === 'number' && tr.volume > 0) {
          addNews('El mercado de verano no para: {n} jugadores han cambiado de equipo en la Liga moviendo {v} millones.', { n: tr.count, v: moneyOf(tr.volume) }, 'Liga');
        } else {
          addNews('El mercado de verano no para: {n} jugadores han cambiado de equipo en la Liga.', { n: tr.count }, 'Liga');
        }
      }
      (tr.top || []).slice().reverse().forEach(x => {
        const conPrecio = typeof x.price === 'number' && x.price > 0;
        addNews(
          x.med >= 80
            ? (conPrecio ? '¡Bombazo! {name} ficha por el {to} procedente del {from} por {p} millones.' : '¡Bombazo! {name} ficha por el {to} procedente del {from}.')
            : (conPrecio ? '{name} ficha por el {to} procedente del {from} por {p} millones.' : '{name} ficha por el {to} procedente del {from}.'),
          { name: x.name, to: x.to, from: x.from, p: conPrecio ? moneyOf(x.price) : 0 }, 'Liga');
      });
    }
    /* Las cesiones del verano (slice 13): la vía de minutos de los ≤23 del
       mundo. La agregada del volumen se siembra primero y las dos de mayor
       media después en orden ascendente — la cesión del verano queda arriba
       en el diario. Las devoluciones no son noticia: son la norma silenciosa,
       como en la realidad. Categoría Liga — el usuario no interviene (su
       vía es la pieza 2, documentada). */
    if (D.offseason && D.offseason.loans) {
      const ln = D.offseason.loans;
      if (ln.count > 0) {
        addNews('{n} jóvenes salen cedidos en busca de los minutos que no tenían.', { n: ln.count }, 'Liga');
      }
      (ln.top || []).slice().reverse().forEach(x => {
        addNews('{name} se marcha cedido al {to} — el {from} confía en que vuelva hecho un futbolista.',
          { name: x.name, to: x.to, from: x.from }, 'Liga');
      });
    }
    /* Las conversiones de cesiones IA-IA (slice 25): el destino se queda
       en propiedad al chico que cuajó. Son ventas reales —ya están en el
       volumen agregado del mercado— pero se cuentan con su redacción
       propia para que la textura del préstamo convertido sea visible.
       El precio es la tasación informativa de la casa en presentación de
       época: ningún dinero IA-IA se mueve de verdad. */
    if (D.offseason && D.offseason.loanConversions) {
      const cv = D.offseason.loanConversions;
      const moneyOf = v => (window.PCF && PCF.mgr && PCF.mgr.get('euros'))
        ? Math.round(v * PCF.moneyEraK() / 166.386 * 10) / 10
        : fmt(Math.round(v * PCF.moneyEraK()));
      if (cv.count > 0) {
        addNews('{n} cedidos se quedan en propiedad en los clubes donde jugaban.', { n: cv.count }, 'Liga');
      }
      (cv.top || []).slice().reverse().forEach(x => {
        addNews('{name} se queda en propiedad en el {to} tras cuajar cedido: el club paga {p} millones al {from}.',
          { name: x.name, to: x.to, from: x.from, p: moneyOf(x.price || 0) }, 'Liga');
      });
    }
    /* Los brotes y estancamientos del verano (slice 12): SOLO los ±2 —
         el grueso silencioso de la modulación por rendimiento se nota en
         las medias del mercado y de la base de datos, no en el diario.
         Los tuyos se siembran primero y el rival después, para que la
         revelación de la liga quede arriba. */
    if (D.offseason && Array.isArray(D.offseason.brokes) && D.offseason.brokes.length) {
      D.offseason.brokes.filter(b => b.mine).forEach(b => {
        addNews(b.kind === 'brote'
          ? '{name} da un salto de nivel tras cuajar una temporada excelente.'
          : 'La temporada de {name} es para olvidar: ni la prensa ni los números le respaldan y su progresión se resiente.',
          { name: b.name }, 'Club');
      });
      D.offseason.brokes.filter(b => !b.mine).forEach(b => {
        addNews('{name} cuaja una temporada excelente en el {club} y da un salto de nivel evidente.',
          { name: b.name, club: b.club }, 'Liga');
      });
    }
    {
      const eu = !!(window.PCF && PCF.mgr && PCF.mgr.get('euros'));
      addNews('La directiva aprueba un presupuesto de {n} millones de {u} para fichajes.', { n: eu ? Math.round(D.startBudget * PCF.moneyEraK() / 166.386 * 10) / 10 : fmt(Math.round(D.startBudget * PCF.moneyEraK())), u: '@' + (eu ? 'euros' : 'pesetas') }, 'Club');
    }
    /* Migración de contratos de años en payloads legados (slice 9): las
       carreras nacidas antes de la feature no traen contractEnd en la
       plantilla — firman «hoy» con las bandas. Idempotente: en carreras
       vivas todos vienen ya firmados del payload y no toca nada. */
    normalizeContracts();
    /* Visibilidad pasiva de la renovación (slice 14): la pretemporada avisa
       de quiénes entran en su último año — la decisión vive en las fichas,
       no en un muro de verano inexistente. */
    const expiraEn = contractTargetYear();
    const nUltimo = S.squad.filter(p => p.contractEnd === expiraEn).length;
    if (nUltimo) {
      const key = nUltimo === 1
        ? '1 jugador entra en su último año de contrato: la renovación se decide desde su ficha.'
        : '{n} jugadores entran en su último año de contrato: la renovación se decide desde sus fichas.';
      addNews(key, { n: nUltimo }, 'Club');
      feed('director', key, { n: nUltimo }, 'warn', { open: 'plantilla' });
    }
    /* Las cesiones del usuario (slice 16): la vuelta con la textura del
       desenlace — sin números, la media ya se ve en la plantilla — y la
       salida al arrancar la temporada de la cesión. Las devoluciones del
       mundo no son noticia, pero estas son SUS jugadores: la casa cuenta
       lo que al míster le importa. */
    if (D.offseason && Array.isArray(D.offseason.loanReturns)) {
      D.offseason.loanReturns.forEach(r => {
        addNews(r.adj > 0
          ? '{name} vuelve de su cesión en el {club} hecho un futbolista: los minutos le han sentado bien.'
          : r.adj < 0
            ? '{name} vuelve de su cesión en el {club} sin que la experiencia acabara de cuajar.'
            : '{name} vuelve de su cesión en el {club} tras una temporada de rodaje.',
          { name: r.name, club: r.toName }, 'Club');
      });
    }
    if (Array.isArray(D.userLoans)) {
      D.userLoans.forEach(x => {
        addNews('{name} inicia su cesión en el {club}: el club confía en que vuelva hecho un futbolista.',
          { name: x.name, club: x.loanToName }, 'Club');
      });
    }
    /* Las cesiones HACIA el usuario (slice 17): la vuelta de los cedidos
       entrantes con la textura del desenlace — espejo exacto de la
       gramática saliente, sin números — y la bolsa de la pretemporada:
       los clubes grandes ofrecen a las perlas que no les caben. La ventana
       se cierra al cruzar la primera vuelta — la noticia lo advierte. */
    if (D.offseason && Array.isArray(D.offseason.loanInReturns)) {
      D.offseason.loanInReturns.forEach(r => {
        addNews(r.adj > 0
          ? '{name} vuelve al {club} tras cuajar una temporada excelente cedido aquí: los minutos le han sentado bien.'
          : r.adj < 0
            ? '{name} vuelve al {club} sin que su cesión acabara de cuajar: apenas tuvo minutos aquí.'
            : '{name} vuelve al {club} tras su temporada cedido aquí.',
          { name: r.name, club: r.fromName }, 'Club');
      });
    }
    /* Las ventas por opción de compra de los cedidos del usuario (slice
       24): el destino ejerció en el verano del fin del préstamo y el
       dinero aplica AQUÍ, en el arranque — la composición no sabe nada
       de dinero y la gramática de la transición no se tocó. Espejo
       exacto y simétrico de sign(): el precio suma al presupuesto de
       fichajes Y entra en la caja por el ledger factual, visible en la
       vista de Caja con su signo — el canal invisible sería una herida
       honesta (la lección del slice 23). La noticia del diario lleva el
       precio en presentación de época: el usuario se entera de todo,
       siempre. La aplicación es parte de la construcción del estado
       inicial de la temporada — determinista, una sola vez, save/load
       gratis porque el dinero ya vive en el estado. */
    if (D.offseason && Array.isArray(D.offseason.loanSales)) {
      D.offseason.loanSales.forEach(x => {
        if (!x || !(x.price > 0)) return;
        S.budget += x.price;
        ledger('Traspaso de {name} tras ejercerse la opción de compra', { name: x.name }, x.price);
        signLogAdd('out', 'venta', { name: x.name, club: x.toName, n: x.price });
        const nprice = (window.PCF && PCF.mgr && PCF.mgr.get('euros'))
          ? Math.round(x.price * PCF.moneyEraK() / 166.386 * 10) / 10
          : fmt(Math.round(x.price * PCF.moneyEraK()));
        addNews('{name} se queda en propiedad en el {club}: ejercen la opción de compra y el club ingresa {n} millones.',
          { name: x.name, club: x.toName, n: nprice }, 'Club');
      });
    }
    if (Array.isArray(D.loanMarket) && D.loanMarket.length) {
      addNews(D.loanMarket.length === 1
        ? 'Un club ofrece un cedido al {u} para esta temporada: la oferta está en Decisiones hasta el mercado de invierno.'
        : '{n} clubes ofrecen cedidos al {u} para esta temporada: las ofertas están en Decisiones hasta el mercado de invierno.',
        { n: D.loanMarket.length, u: TEAM[U].name }, 'Club');
      /* La oferta entrante la trae el director a su bandeja (F-02): una
         línea por oferta con acceso directo a Decisiones. */
      D.loanMarket.forEach(o => {
        feed('director', '{club} ofrece a {name} en cesión para esta temporada.',
          { club: o.fromName || '', name: o.name }, 'warn', { open: 'decisiones', arg: o.id });
      });
    }
    /* La partida recién creada es la referencia de «nada que perder»: salir
       sin haber tocado nada no pide confirmación aunque no exista grabación.
       La referencia se fija TRAS normalizar la táctica — los planes A/B/C
       nacen en ese gesto y no son progreso del usuario (sin este orden
       toda carrera nueva nacía «sucia» desde la feature de planes). */
    normalizeTactics(true);
    syncWinterRoster(false);
    savedFingerprint = fingerprint();
    return S;
  }

  /* Noticias y movimientos se guardan como plantilla + datos y se traducen al mostrarlos.
     El tope del diario es 80 desde la higiene de 2026-12-13: el 40 original
     de la integración se dimensionó para el verano quieto de entonces y los
     slices 10-25 llenaron el arranque de textura honesta (mercado interior,
     cesiones y sus desenlaces, contratos, staff, brotes, conversiones) —
     censo estático del verano completo 6..65 noticias y medición viva del
     arco Madrid de doble temporada en tools/visual con la sonda del propio
     harness. Con 40 las noticias sembradas primero (retiradas y debuts —
     los hitos de cantera del slice 2, que el diseño manda anunciar uno a
     uno) caían truncadas del diario exactamente en los veranos ricos, con
     la frontera flaky según el censo vivo de la corrida. 80 cubre el peor
     verano honesto con margen y el diario sigue siendo una ventana rodante
     acotada; la pinta es una lista con scroll sin sensibilidad al largo. */
  function addNews(key, params = {}, cat = 'Liga') {
    S.news.unshift({ played: S.results.length, key, params, cat });
    S.news = S.news.slice(0, 80);
    S.unread++;
  }

  /* La hoja de ingresos/gastos (PV-13, «INGRESOS Y GASTOS» de PCF5):
     cada asiento se estampa con su semana y se acumula por categoría
     en F.weeks — la Caja dibuja las tablas por semana y temporada
     desde ahí, con el detalle de movimientos conservado aunque el
     ledger rote a 40 entradas. La semana es la que cierra en la
     jornada: los asientos de liquidación de playLiga viajan con
     wk=e.week y los hechos del día a día con la semana en curso. */
  function ledgerCat(key, amount) {
    const K = String(key || '');
    if (/^Taquilla|^Palcos y VIP/.test(K)) return 'taq';
    if (/^Derechos de televisión/.test(K)) return 'tv';
    if (/^Ingresos comerciales/.test(K)) return 'pub';
    if (/^Premio:/.test(K)) return 'prem';
    if (/^Traspaso de|^Compensación de formación/.test(K)) return 'vent';
    if (/^Cláusula de rescisión/.test(K)) return amount >= 0 ? 'vent' : 'fich';
    if (/^La aseguradora cubre/.test(K)) return 'aseg';
    if (/^Crédito bancario|^Cuota del crédito|^Amortización anticipada del crédito/.test(K)) return 'cred';
    if (/^Inversión a plazo|^Vencimiento de la inversión|^Rescate anticipado de la inversión/.test(K)) return 'inv';
    if (/^Fichaje de empleado|^Indemnización/.test(K)) return 'emp';
    if (/^Fichaje|^Comisión del agente|^Recompra de|^Reventa de/.test(K)) return 'fich';
    if (/^Nóminas/.test(K)) return 'nom';
    if (/^Primas por/.test(K)) return 'primas';
    if (/^Primas de seguros/.test(K)) return 'seg';
    if (/^Tratamiento de lesionados/.test(K)) return 'hosp';
    if (/^Obras:|^Cuota de obra/.test(K)) return 'obras';
    return 'otro';
  }
  function ledgerRows(key, params, amount) {
    const cat = ledgerCat(key, amount);
    /* El asiento único «Nóminas» se desdobla en el bucket con el reparto
       vivo plantilla/staff (PCF5 mostraba las dos filas por separado);
       el asiento del ledger queda intacto. */
    if (cat === 'nom' && amount < 0) {
      const ws = wageSplit(), tot = ws.jug + ws.emp;
      if (tot > 0) {
        const jug = Math.round(amount * (ws.jug / tot) * 10) / 10;
        return [
          { cat: 'nomj', key: 'Nóminas de la plantilla {tag}', params, amount: jug },
          { cat: 'nome', key: 'Nóminas del staff {tag}', params, amount: Math.round((amount - jug) * 10) / 10 }
        ];
      }
    }
    return [{ cat, key, params, amount }];
  }

  function ledger(key, params, amount, wk) {
    /* La semana de calendario del hecho: la del evento en curso (un
       parón o una copa no dejan de ser semana aunque no haya liga). */
    const w = typeof wk === 'number' ? wk
      : (((EVENTS[clamp(S.ev, 0, EVENTS.length - 1)] || {}).week ?? (S.results || []).length));
    S.ledger.unshift({ key, params, amount, w });
    S.ledger = S.ledger.slice(0, 40);
    S.money += amount;
    const F = finance();
    const ws = F.weeks[w] || (F.weeks[w] = { i: {}, o: {}, items: [] });
    ledgerRows(key, params, amount).forEach(r => {
      const bag = r.amount >= 0 ? ws.i : ws.o;
      bag[r.cat] = Math.round(((bag[r.cat] || 0) + r.amount) * 10) / 10;
      if (ws.items.length < 80) ws.items.push({ cat: r.cat, key: r.key, params: r.params || params, amount: r.amount });
    });
  }

  /* ---------- feed de avisos por rol (factory F-02) ----------
     La cola de lo que cada empleado tiene que contar, por rol: los hechos
     se apuntan en el mismo sitio donde nacen (lesión en afterMatch,
     oferta en el arranque, investigación al completarse) y la tarjeta del
     desk los consume con su acceso directo. Misma disciplina que el
     diario — plantilla+params guardadas, traducción al mostrar — y
     ventana acotada por rol. Cada aviso: { ev, key, params,
     urg:'info|warn|urgent', act:{open,arg}, unread, sig? }. `sig` marca
     detecciones recurrentes (p.ej. jugador fundido): con la firma viva
     en la cola no se duplica; si el aviso rueda fuera del tope, la
     condición viva vuelve a generarlo. La vacante no genera: un puesto
     sin cubrir no tiene a nadie que informe — la tarjeta muestra su
     estado real, nunca datos fingidos. */
  const FEED_MAX = 8;
  /* Banda de calidad del empleado para el feed (F-04): gobierna la
     antelación, la precisión de las cifras y la priorización de lo
     urgente. Umbrales en STAFFDEF.FEED (escala 1-10); 'vac' sin empleado
     — feed() ya no genera para él, la banda la usa la vista. */
  function feedLevel(role) {
    const emp = S.staff2 && S.staff2[role];
    if (!emp) return 'vac';
    const cfg = (window.STAFFDEF && STAFFDEF.FEED) || { top: 8, low: 4 };
    return emp.level >= cfg.top ? 'top' : emp.level <= cfg.low ? 'low' : 'mid';
  }
  function feed(role, key, params, urg, act, sig) {
    if (!S || !role || !key) return;
    if (S.staff2 && !S.staff2[role]) return;
    if (!S.deskFeed) S.deskFeed = {};
    const q = S.deskFeed[role] || (S.deskFeed[role] = []);
    if (sig && q.some(a => a.sig === sig)) return;
    const a = { ev: S.ev, key, params: params || {}, urg: urg || 'info', unread: true };
    if (act) a.act = act;
    if (sig) a.sig = sig;
    /* Priorización del profesional top (F-04): lo urgente nunca se
       entierra — un aviso normal entra DESPUÉS del bloque de urgentes al
       frente; el empleado base deja que lo último tape lo importante. */
    if (feedLevel(role) === 'top' && a.urg !== 'urgent' && q.some(x => x.urg === 'urgent')) {
      let i = 0;
      while (i < q.length && q[i].urg === 'urgent') i++;
      q.splice(i, 0, a);
    } else q.unshift(a);
    if (q.length > FEED_MAX) q.length = FEED_MAX;
  }
  function deskFeed(role) {
    return (S.deskFeed && S.deskFeed[role]) || [];
  }
  function feedUnread(role) {
    return deskFeed(role).reduce((n, a) => n + (a.unread ? 1 : 0), 0);
  }
  /* Marca leídos al abrir el panel o al ejecutar el acceso (lo usa F-03). */
  function feedRead(role) {
    deskFeed(role).forEach(a => { a.unread = false; });
  }
  /* La cantidad del aviso en la gramática de la casa: presentación de
     época (pesetas/euros) como el nprice de las noticias de mercado. */
  function moneyMillions(v) {
    const eu = !!(window.PCF && PCF.mgr && PCF.mgr.get('euros'));
    return eu ? Math.round(v * PCF.moneyEraK() / 166.386 * 10) / 10 : fmt(Math.round(v * PCF.moneyEraK()));
  }

  /* ---------- mercado de invierno vivo ----------
     La ventana llega pre-derivada en D.winter (dato estático del payload,
     no estado). Al cruzar WINTER_ROUND se materializa en el índice ligero:
     los intra salen del origen y entran en el destino; las externas se
     insertan. Las cesiones se aplican igual porque durante media temporada
     el cedido juega en el destino — en verano la recomposición lo devuelve
     sola. Cero estado nuevo: esta función restaura siempre la copia base y
     reaplica el mismo paquete según results.length, así que save/load es
     idempotente incluso cargando una grabación anterior a la ventana. */
  function winterCrossed() {
    return !!(S && Array.isArray(S.results) && S.results.length >= WINTER_ROUND);
  }
  function sameWinterEntry(x, m) {
    if (!x) return false;
    if (x._w) return x._w === m.id;
    if (m.qid && x.q) return x.q === m.qid;
    return x.s === m.s && x.pos === m.pos && x.med === m.med;
  }
  function syncWinterRoster(withNews) {
    if (!D.leaguePlayers || !D.winter || !Array.isArray(D.winter.moves)) return false;
    D.leaguePlayers = JSON.parse(JSON.stringify(BASE_LEAGUE_PLAYERS));
    /* La fuerza de partido de los rivales es derivación pura (slice 19):
       se restaura siempre la del arranque y, solo si la temporada cruzó la
       ventana, se re-deriva del índice mutado — la plantilla que salta al
       campo en la segunda vuelta es la post-ventana. La invariante está
       medida bit a bit: strengthOfSquad del índice ligero produce la misma
       medida que la de la plantilla compuesta, así que el club sin
       movimientos no se mueve y cargar una grabación anterior a la ventana
       desaplica limpio aunque en esta sesión ya se hubiera cruzado. */
    Object.keys(BASE_TEAM_STR).forEach(id => { if (TEAM[id]) TEAM[id].strength = BASE_TEAM_STR[id]; });
    /* Los cedidos entrantes aceptados (slice 17) vuelven a salir del
       índice tras cada restauración de la base — la extracción es parte
       del estado materializado de la cesión, no un accidente de sesión. */
    (S.squad || []).forEach(pl => {
      if (!pl || !pl.loanFrom) return;
      const src = D.leaguePlayers[pl.loanFrom];
      if (!Array.isArray(src)) return;
      const mq = /Q\d+/.exec(String(pl.id || ''));
      const ix = src.findIndex(x => (mq && x.q === mq[0]) ||
        (!mq && x.s === pl.short && x.pos === pl.pos));
      if (ix >= 0) src.splice(ix, 1);
    });
    /* Los vendidos por el usuario (F-05) entran en el índice de su
       comprador tras cada restauración de la base — la traspasada es un
       jugador del rival el resto de la temporada: puede marcártela y
       alimenta su Pichichi. */
    (S.transfers && Array.isArray(S.transfers.offers) ? S.transfers.offers : []).forEach(o => {
      if (o.status !== 'sold' || !o.clubId) return;
      const dst = D.leaguePlayers[o.clubId];
      if (!Array.isArray(dst)) return;
      const mq = /Q\d+/.exec(String(o.pid || ''));
      if (mq && dst.some(x => x.q === mq[0])) return;
      if (!mq && dst.some(x => x.s === o.short && x.pos === o.pos)) return;
      dst.push({ s: o.short || o.name, pos: o.pos, med: o.med, ...(mq ? { q: mq[0] } : {}), _sold: true });
    });
    if (!winterCrossed()) return false;
    /* El mercado del usuario sigue abierto en la primera vuelta: si ya fichó
       al mismo ancla internacional que la ventana traía derivada, la llegada
       externa se desvanece en vivo en vez de duplicar al futbolista. La
       composición hace el mismo dedupe con bannedIds al cerrar el año. */
    const qidRuntime = p => {
      const mq = /Q\d+/.exec(String((p && p.id) || ''));
      return mq ? mq[0] : null;
    };
    const miosQ = new Set((S.squad || []).map(qidRuntime).filter(Boolean));
    (D.youthPlus || []).concat(S.youthPlus || []).forEach(p => { const q = qidRuntime(p); if (q) miosQ.add(q); });
    let changed = false;
    D.winter.moves.forEach(m => {
      if (m.type === 'transfer' || m.type === 'loan') {
        const src = D.leaguePlayers[m.from];
        if (Array.isArray(src)) {
          let ix = src.findIndex(x => sameWinterEntry(x, m));
          if (ix < 0) ix = src.findIndex(x => !x._w && x.s === m.s && x.pos === m.pos && x.med === m.med);
          if (ix >= 0) { src.splice(ix, 1); changed = true; }
        }
      }
      if ((m.type === 'xtransfer' || m.type === 'xloan') && m.qid && miosQ.has(m.qid)) return;
      const dst = D.leaguePlayers[m.to];
      if (Array.isArray(dst) && !dst.some(x => x._w === m.id)) {
        dst.push({ s: m.s, pos: m.pos, med: m.med, ...(m.qid ? { q: m.qid } : {}), _w: m.id });
        changed = true;
      }
    });
    /* Re-derivación de la fuerza de partido tras la ventana (slice 19):
       el índice ya mutado es la plantilla real de la segunda vuelta. Los
       clubes sin movimientos miden exactamente lo mismo que en el
       arranque (invariante medida) — el gesto es un no-op para ellos. */
    const EVPW = window.PCF && PCF.evolution && PCF.evolution.pack;
    if (EVPW && typeof EVPW.strengthOfSquad === 'function') {
      Object.keys(D.leaguePlayers).forEach(id => {
        if (TEAM[id] && Array.isArray(D.leaguePlayers[id]) && D.leaguePlayers[id].length) {
          TEAM[id].strength = EVPW.strengthOfSquad(D.leaguePlayers[id]);
        }
      });
    }
    if (withNews) ensureWinterNews();
    return changed;
  }
  function ensureWinterNews() {
    if (!S || !D.winter || !Array.isArray(D.winter.moves) || !D.winter.moves.length) return;
    const moves = D.winter.moves;
    const tiene = (key, extra) => S.news.some(n => n.key === key && (!extra || extra(n)));
    const agg = 'El mercado de invierno se cierra con {n} movimientos en la Liga.';
    if (!tiene(agg)) addNews(agg, { n: moves.length }, 'Liga');
    const traspaso = '{name} ficha por el {to} en el mercado de invierno procedente del {from}.';
    const cesion = '{name} llega cedido al {to} hasta final de temporada en el mercado de invierno.';
    moves
      .filter(m => m.med >= 70)
      .sort((a, b) => (b.med - a.med) || String(a.name).localeCompare(String(b.name)))
      .slice(0, 2)
      .reverse()
      .forEach(m => {
        const key = m.loan ? cesion : traspaso;
        const ya = n => n.params && n.params.name === m.name && n.params.to === m.toName;
        if (!tiene(key, ya)) {
          addNews(key, { name: m.name, to: m.toName, from: m.fromName }, 'Liga');
        }
      });
  }

  const player = id => S.squad.find(p => p.id === id) || null;
  /* fx vivo de los empleados (fuerza 0..1 por efecto, de la plantilla viva). */
  const staffFx = key => (window.STAFF && S.staff2 ? (STAFF.fxOf(S.staff2)[key] || 0) : 0);
  /* Precio de fichaje con el descuento del director deportivo negociador
     (hasta -10% según su fuerza) y del secretario negociador (hasta -4%). */
  const transferPrice = t => {
    const dto = 1 - staffFx('fichajes_mas_baratos') * 0.10 - staffFx('mejores_condiciones') * 0.04;
    return Math.round(t.price * dto * 10) / 10;
  };

  /* ---------- ojeo del mercado (empleados F1.5) ----------
     La agenda base (sin marca scout) la conoce cualquier club de oficio.
     La bolsa de ojeo (entradas con scout: joven/raro/extra) solo se asoma
     si hay profesionales vivos que la trabajen:
       · red_eficiente (ojeador coordinador): revela por pura calidad;
       · jovenes_mercado (ojeador juvenil): prioriza promesas;
       · mercado_raro (ojeador descubridor): prioriza desconocidos baratos;
       · hallazgos (secretario descubridor): rastrea desconocidos por su cuenta.
     Cuántos se revelan escala con la fuerza del fx vivo: vacante = 0, la
     bonificación muere al despedir (principio 4) y vuelve al fichar. */
  const SCOUT_ORDER = [
    ['red_eficiente', (a, b) => b.med - a.med],
    ['jovenes_mercado', (a, b) => ((b.scout === 'joven') - (a.scout === 'joven')) || b.med - a.med],
    ['mercado_raro', (a, b) => ((b.scout === 'raro') - (a.scout === 'raro')) || b.med - a.med],
    ['hallazgos', (a, b) => ((b.scout === 'raro') - (a.scout === 'raro')) || b.med - a.med]
  ];
  /* Cobertura geográfica por competición (gramática F3.3): el pasaporte no
     alimenta mecánicas — se cubre donde se juega. Los payloads antiguos no
     tienen leagueCountry y se tratan como domésticos, porque su mercado solo
     podía venir de la liga arrancada. */
  const isDomesticEntry = t => !t.leagueCountry || !D.country || String(t.leagueCountry) === String(D.country);
  /* Beats del ojeador nacional: cada especialidad revela su especie por
     cuota propia (no por la bolsa entera) y con su criterio de lectura. Los
     fx broad de F1.5 quedan intactos: red generalista anchura, especialista
     profundidad. */
  const byPotencialScout = (a, b) => ((b.potential || b.med) - (a.potential || a.med)) || ((a.age == null ? 99 : a.age) - (b.age == null ? 99 : b.age));
  const SCOUT_BEATS = [
    ['sc_primera', ['extra'], (a, b) => b.med - a.med],
    ['sc_promesas', ['joven', 'inferior'], byPotencialScout],
    ['sc_inferiores', ['inferior'], byPotencialScout],
    ['sc_veteranos', ['veterano'], (a, b) => b.med - a.med],
    /* Beats regionales del ojeador internacional (F3.4): cada especialidad
       cubre SU región del catálogo extranjero por cuota propia, criterio
       pura calidad — el mercado exterior se ojea por media contrastada. */
    ['sc_europa', ['intl_europa'], (a, b) => b.med - a.med],
    ['sc_sudamerica', ['intl_sudamerica'], (a, b) => b.med - a.med],
    ['sc_africa', ['intl_africa'], (a, b) => b.med - a.med],
    ['sc_asia', ['intl_asia'], (a, b) => b.med - a.med],
    /* Beat de cobertura del ojeador juvenil (F3.5): su red peina los campos
       de categorías inferiores y revela inferior+joven por cuota propia,
       ordenados por potencial real — encuentra al crack antes que al mediano.
       Solape intencionado con sc_promesas/sc_inferiores del nacional (compras
       distintas: él cubre la competición, este la cantera profunda). */
    ['cantera_desconocidos', ['inferior', 'joven'], byPotencialScout]
  ];
  function visibleTransfers() {
    let list = D.transfers || [];
    /* Una llegada externa de invierno deja de ser fichable en cuanto juega
       en la liga: la bolsa internacional se derivó en verano y no puede
       reescribirse, pero la agenda viva sí puede dejar de ofrecer al mismo
       qid. Cesión incluida — está cedido aquí, no disponible. */
    if (winterCrossed() && D.winter && Array.isArray(D.winter.moves)) {
      const dentro = new Set((D.winter.moves || [])
        .filter(m => m.type === 'xtransfer' || m.type === 'xloan')
        .map(m => m.qid).filter(Boolean));
      if (dentro.size) list = list.filter(tr => {
        const mq = /Q\d+/.exec(String((tr && tr.id) || ''));
        return !(mq && dentro.has(mq[0]));
      });
    }
    const pool = list.filter(t => t.scout);
    if (!pool.length) return list.slice();
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const revealed = new Set();
    /* Decisión dura de F3.4: los fx broad de F1.5 cubren SOLO el mercado
       doméstico — la red generalista del club es nacional. La única ventana
       al extranjero es el especialista internacional; en partidas viejas
       (todo doméstico) la cuenta es exactamente la misma. */
    const poolDom = pool.filter(isDomesticEntry);
    for (const [key, cmp] of SCOUT_ORDER) {
      const str = fx[key] || 0;
      if (!str) continue;
      poolDom.slice().sort(cmp).slice(0, Math.round(poolDom.length * str)).forEach(t => revealed.add(t.id));
    }
    for (const [key, speciesList, cmp] of SCOUT_BEATS) {
      const str = fx[key] || 0;
      if (!str) continue;
      for (const species of speciesList) {
        const esIntl = species.indexOf('intl_') === 0;
        const candidates = pool.filter(t => t.scout === species && (esIntl || isDomesticEntry(t)));
        candidates.slice().sort(cmp).slice(0, Math.round(candidates.length * str)).forEach(t => revealed.add(t.id));
      }
    }
    /* La llamada del agente (F-28 §10) también revela: el representante
       ofrece a su jugador aunque la red no lo haya rastreado. */
    return list.filter(t => !t.scout || revealed.has(t.id) || expFoundSet().has(t.id) || agentCalls()[t.id]);
  }

  /* Incertidumbre del mercado (factory F2-1a, spec
     f2-ojeadores-incertidumbre «media como rango»): la media de un
     jugador no contrastado se ve como RANGO, nunca como cifra, y la
     investigación acumulada en S.know (puntos por entrada) la cierra
     hasta el informe completo. La anchura inicial la fija la cobertura
     de la red sobre ese jugador — la pareja analista (medias_precisas
     del jefe de ojeadores, informes_precisos del secretario) en todo el
     mercado y el beat territorial del especialista en SU zona, en
     combinación complementaria —; el secretario investigador
     (informes_rapidos) acelera los puntos de cada semana y el encargo
     del míster (S.scoutFocus) los multiplica. Vacante total = nadie
     trabaja: los rangos gruesos no afinan solos. */
  const SCOUTCFG = () => (window.STAFFDEF && STAFFDEF.SCOUT) || {
    w0: 8, wMin: 3, rateLo: 0.6, rateHi: 1.4, proxIntl: 0.7,
    focusMul: 2.5, focusBase: 2, focusJefe: 2, stageOjeado: 2,
    rivalBase: 0.3, rivalMatch: 1.5, redBase: 0.2,
    expBase: 1, expJefe: 2, expWeeks: 4, expMin: 2,
    expJefeDisc: 0.35, expScoutDisc: 0.3, expMul: 2, expReports: 3
  };
  const knowOf = id => (S.know && S.know[id]) || 0;
  const isFocused = id => Array.isArray(S.scoutFocus) && S.scoutFocus.indexOf(id) >= 0;
  function scoutNoiseOf(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 131 + id.charCodeAt(i)) & 0x7fffffff;
    return ((h % 2001) - 1000) / 1000; // coeficiente fijo en [-1, 1] por jugador
  }
  /* El rango que se ve: centrado en la media real con un sesgo
     determinista acotado (±2 por jugador — el informe no cambia de
     impresión al recargar) y SIEMPRE conteniendo la verdad (la
     incertidumbre es honesta: ancha, jamás fuera). Bajo 1 de anchura
     restante el informe es completo y sale la media real. */
  function scoutRange(t) {
    if (!t) return { lo: 0, hi: 0, med: 0, exact: true, stage: 'informe', w: 0 };
    const w = scoutSpread(t);
    if (w < 1) return { lo: t.med, hi: t.med, med: t.med, exact: true, stage: 'informe', w: 0 };
    const c = t.med + Math.round(scoutNoiseOf(t.id) * Math.min(2, w * 0.3));
    let lo = Math.max(40, Math.round(c - w)), hi = Math.min(99, Math.round(c + w));
    if (lo > t.med) lo = t.med;
    if (hi < t.med) hi = t.med;
    return {
      lo, hi, med: Math.round((lo + hi) / 2), exact: false,
      stage: knowStage(t), w
    };
  }
  /* Compat: estimación puntual = centro del rango — ya no se pinta en la
     UI, queda para los contratos que preguntaban {med,exact}. */
  function scoutMed(t) {
    const r = scoutRange(t);
    return { med: r.med, exact: r.exact };
  }
  /* Cobertura de la red sobre una entrada (0..1): los analistas
     generalistas más el beat territorial, combinación complementaria —
     la misma señal que antes cerraba la horquilla, ahora fija la
     anchura inicial Y la velocidad de afinado. */
  function scoutCover(t, fx) {
    const general = 1 - (1 - (fx.medias_precisas || 0)) * (1 - (fx.informes_precisos || 0));
    /* La red de base (regla 1 y tabla de la spec): existe mientras haya
       un profesional de ojeo ocupado — el jefe la dirige con el alcance
       de su organización (coordinador) y suelo mínimo; los beats y la
       pareja analista aguzan encima. Vacante total = nadie trabaja. */
    const net = ['ojeador', 'oj_nacional', 'oj_internacional', 'oj_juvenil']
      .some(r => S.staff2 && S.staff2[r]);
    const base = net ? SCOUTCFG().redBase : 0;
    return combinePrec(combinePrec(general, base), t ? scoutBeatPrec(t, fx) : 0);
  }
  /* Puntos de investigación por semana sobre una entrada: la velocidad
     de la tabla de la spec (×0.6→×1.4 según calidad), acelerada por el
     secretario investigador, frenada por la distancia del mercado
     exterior y multiplicada por el encargo directo del míster. */
  function scoutRate(t, fx) {
    if (!t) return 0;
    const cov = scoutCover(t, fx);
    if (!(cov > 0)) return 0;
    const cfg = SCOUTCFG();
    let r = cfg.rateLo + (cfg.rateHi - cfg.rateLo) * cov;
    r *= 1 + (fx.informes_rapidos || 0);
    if (!isDomesticEntry(t)) r *= cfg.proxIntl;
    if (isFocused(t.id)) r *= cfg.focusMul;
    /* Expedición viva (F2-1b): el especialista está EN la zona — todas
       sus entradas se investigan al ritmo del viaje. */
    if (expeditionFor(expZoneOf(t))) r *= cfg.expMul;
    return r;
  }
  /* Etapa de conocimiento (regla 2): el «desconocido» ni siquiera asoma
     a la agenda; dentro de ella, divisado → ojeado → informe completo
     por puntos acumulados. */
  function knowStage(t) {
    if (!t) return 'desconocido';
    if (scoutSpread(t) < 1) return 'informe';
    return knowOf(t.id) >= SCOUTCFG().stageOjeado ? 'ojeado' : 'divisado';
  }
  /* Encargos del míster (S.scoutFocus): el foco hace viajar a la red —
     el informe llega antes. El tope de encargos simultáneos lo fija la
     base más la organización del jefe de ojeadores; sin cobertura sobre
     ese mercado no hay quien vaya (respuesta honesta, no error). */
  function scoutFocusCap() {
    const cfg = SCOUTCFG();
    return cfg.focusBase + Math.round((staffFx('red_eficiente') || 0) * cfg.focusJefe);
  }
  function scoutFocusDrop(tid) {
    if (Array.isArray(S.scoutFocus)) S.scoutFocus = S.scoutFocus.filter(x => x !== tid);
  }
  function scoutFocusToggle(tid) {
    if (isFocused(tid)) { scoutFocusDrop(tid); return 'drop'; }
    const tr = (D.transfers || []).find(x => x.id === tid);
    if (!tr) return 'no-esta';
    if (knowStage(tr) === 'informe') return 'informe';
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    if (!(scoutCover(tr, fx) > 0)) return 'sin-red';
    if (!Array.isArray(S.scoutFocus)) S.scoutFocus = [];
    if (S.scoutFocus.length >= scoutFocusCap()) return 'tope';
    S.scoutFocus.push(tid);
    return true;
  }
  /* El informe que queda en la ficha (F2-1b, regla 3): al completarse —
     por la red de oficio, por encargo o por expedición — la lectura
     queda grabada con su origen y su semana. Media real, potencial
     (si la entrada lo transporta) y el precio tasado en ese momento. */
  function reportWrite(tr, kind, by, zone) {
    if (!tr || !S) return;
    if (!S.reports || typeof S.reports !== 'object') S.reports = {};
    S.reports[tr.id] = {
      kind, by, zone: zone || expZoneOf(tr),
      week: (S.results || []).length, med: tr.med,
      pot: tr.potential != null ? clamp(Math.round(tr.potential), 40, 99) : null,
      price: transferPrice(tr)
    };
  }
  function reportOf(tid) { return (S.reports && S.reports[tid]) || null; }
  /* Expediciones de ojeo por zona del mapa (F2-1b, regla 3 de la spec):
     el míster manda al especialista a un PAÍS del mercado con duración.
     Mientras el viaje dura, toda la zona se investiga acelerada
     (expMul en scoutRate); al terminar trae el informe de los mejores
     nombres encontrados — revela los que seguían ocultos (expFound) y
     graba cada informe en la ficha (reports). La zona doméstica la
     cubre el ojeador nacional o el juvenil; el exterior solo lo viaja
     el internacional (la ventana dura de F3.4 sigue en pie — sin
     especialista la respuesta honesta es 'sin-ojeador'). Si el que
     viaja es despedido a mitad, la expedición vuelve con las manos
     vacías: nadie recoge su trabajo. El cupo de viajes simultáneos lo
     fija la organización del jefe de ojeadores (tabla de la spec). */
  const expZoneOf = t => String((t && t.leagueCountry) || D.country || '');
  const expFoundSet = () => new Set(Array.isArray(S.expFound) ? S.expFound : []);
  const expZoneName = z => ((((window.PCF && PCF.MAP) ? PCF.MAP.countries : []) || [])
    .find(c => c.id === z) || {}).n || z;
  /* La competencia que pide la zona: 'nacional' dentro de casa (vale el
     ojeador nacional o el juvenil), 'internacional' fuera. */
  function expeditionNeed(zone) {
    return zone === String(D.country || '') ? 'nacional' : 'internacional';
  }
  function expeditionRole(zone) {
    if (expeditionNeed(zone) === 'nacional')
      return ['oj_nacional', 'oj_juvenil'].find(r => S.staff2 && S.staff2[r]) || null;
    return (S.staff2 && S.staff2.oj_internacional) ? 'oj_internacional' : null;
  }
  function expeditionTargets(zone) {
    return (D.transfers || []).filter(t => expZoneOf(t) === String(zone));
  }
  /* La calidad del especialista EN su zona (0..1): descuenta tiempo y
     trae más nombres — la misma lectura territorial que estrecha la
     horquilla (sc_<región> fuera, los beats nacionales dentro). */
  function expeditionZoneFx(zone, fx) {
    if (expeditionNeed(zone) === 'nacional') {
      const keys = expeditionRole(zone) === 'oj_juvenil'
        ? ['cantera_desconocidos']
        : ['sc_primera', 'sc_promesas', 'sc_inferiores', 'sc_veteranos'];
      return keys.reduce((m, k) => Math.max(m, fx[k] || 0), 0);
    }
    const regs = new Set(expeditionTargets(zone)
      .map(t => t.region || String(t.scout || '').slice(5)).filter(Boolean));
    let best = 0;
    regs.forEach(r => { best = Math.max(best, fx['sc_' + r] || 0); });
    return best;
  }
  function expeditionCap() {
    const cfg = SCOUTCFG();
    return cfg.expBase + Math.round((staffFx('red_eficiente') || 0) * cfg.expJefe);
  }
  /* Duración del viaje: base menos el descuento de la organización del
     jefe y del especialista en su terreno, con suelo honesto — un
     informe serio no se hace en una semana. */
  function expeditionDur(zone) {
    const cfg = SCOUTCFG();
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const zx = expeditionZoneFx(zone, fx);
    return Math.max(cfg.expMin,
      Math.round(cfg.expWeeks * (1 - cfg.expJefeDisc * (fx.red_eficiente || 0)) * (1 - cfg.expScoutDisc * zx)));
  }
  function expeditionFor(zone) {
    return (Array.isArray(S.expeditions) ? S.expeditions : [])
      .find(e => e.zone === String(zone)) || null;
  }
  /* Lectura para la superficie: viajes vivos con su cuenta atrás. */
  function expeditionList() {
    return (Array.isArray(S.expeditions) ? S.expeditions : [])
      .map(e => ({ id: e.id, zone: e.zone, role: e.role, dur: e.dur,
        weeks: e.weeks || 0, left: Math.max(0, e.dur - (e.weeks || 0)) }));
  }
  function expeditionStart(zone) {
    zone = String(zone || '');
    if (!Array.isArray(S.expeditions)) S.expeditions = [];
    if (expeditionFor(zone)) return 'ya';
    if (!expeditionTargets(zone).length) return 'vacia';
    if (S.expeditions.length >= expeditionCap()) return 'tope';
    const role = expeditionRole(zone);
    if (!role) return 'sin-ojeador';
    S.expSeq = (S.expSeq || 0) + 1;
    const e = { id: 'exp' + S.expSeq, zone, role, start: (S.results || []).length, weeks: 0, dur: expeditionDur(zone) };
    S.expeditions.push(e);
    return { ok: true, dur: e.dur, role };
  }
  function expeditionCancel(zone) {
    const antes = Array.isArray(S.expeditions) ? S.expeditions.length : 0;
    S.expeditions = (S.expeditions || []).filter(e => e.zone !== String(zone));
    return S.expeditions.length < antes;
  }
  /* La semana del viaje (corre en transferWeek, como knowWeek): cada
     expedición viva consume una semana de su cuenta atrás o muere con
     el ojeador despedido; al cumplirse entrega el informe — revela lo
     encontrado, cierra la incertidumbre al techo y deja la ficha
     escrita. El aviso lo firma el profesional que viajó. */
  function expeditionWeek() {
    if (!Array.isArray(S.expeditions) || !S.expeditions.length) return;
    if (!Array.isArray(S.expLog)) S.expLog = [];
    if (!Array.isArray(S.expFound)) S.expFound = [];
    const cfg = SCOUTCFG();
    const week = (S.results || []).length;
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const quedan = [];
    S.expeditions.forEach(e => {
      if (!(S.staff2 && S.staff2[e.role])) {
        feed('ojeador', 'La expedición a {zone} se cancela: el ojeador que la llevaba ya no trabaja en el club.',
          { zone: expZoneName(e.zone) }, 'warn', { open: 'fichar' });
        addNews('La expedición de ojeo a {zone} queda en nada: el ojeador abandonó el club.',
          { zone: expZoneName(e.zone) }, 'Fichajes');
        S.expLog.unshift({ zone: e.zone, week, n: 0, aborted: true });
        return;
      }
      e.weeks = (e.weeks || 0) + 1;
      if (e.weeks < e.dur) { quedan.push(e); return; }
      /* Los mejores nombres pendientes de la zona — el juvenil ordena
         por techo real (su oficio), el resto por media contrastada;
         primero los que aún no tienen informe completo. */
      const zx = expeditionZoneFx(e.zone, fx);
      const n = cfg.expReports + Math.round(zx * 2);
      const cmp = e.role === 'oj_juvenil' ? byPotencialScout : (a, b) => b.med - a.med;
      const cands = expeditionTargets(e.zone);
      const targets = cands.filter(t => knowStage(t) !== 'informe').sort(cmp)
        .concat(cands.filter(t => knowStage(t) === 'informe').sort(cmp))
        .slice(0, n);
      targets.forEach(tr => {
        if (!S.expFound.includes(tr.id)) S.expFound.push(tr.id);
        S.know[tr.id] = Math.max(knowOf(tr.id), cfg.w0);
        reportWrite(tr, 'exp', e.role, e.zone);
      });
      const names = targets.map(t => t.name).join(', ');
      feed(e.role, 'Informe de la expedición a {zone}: {n} jugadores contrastados — {names}.',
        { zone: expZoneName(e.zone), n: targets.length, names }, 'info', { open: 'fichar' }, 'exp:' + e.zone);
      addNews('La expedición de ojeo regresa de {zone} con {n} informes: {names}.',
        { zone: expZoneName(e.zone), n: targets.length, names }, 'Fichajes');
      S.expLog.unshift({ zone: e.zone, week, n: targets.length });
    });
    S.expeditions = quedan;
    if (S.expLog.length > 12) S.expLog.length = 12;
  }
  /* La semana de la red (corre en transferWeek): cada entrada visible
     acumula investigación al ritmo de su cobertura; al cruzar el umbral
     el informe completo aterriza en la mesa del profesional que cubre
     la zona y libera el encargo. Los clubes de la liga se investigan de
     oficio semana a semana — cuanto más medidos, más rico el informe
     del rival (regla 4: la niebla también cubre a los equipos). */
  function knowWeek() {
    if (!S.know || typeof S.know !== 'object') S.know = {};
    const cfg = SCOUTCFG();
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    visibleTransfers().forEach(tr => {
      const r = scoutRate(tr, fx);
      if (!(r > 0)) return;
      const antes = scoutSpread(tr);
      S.know[tr.id] = knowOf(tr.id) + r;
      if (antes >= 1 && scoutSpread(tr) < 1) {
        const rol = ['ojeador', 'oj_nacional', 'oj_internacional', 'oj_juvenil', 'secretario']
          .find(r2 => S.staff2 && S.staff2[r2]);
        if (rol) feed(rol, 'Informe de ojeadores completo: {name} ya no tiene secretos — media y potencial contrastados.',
          { name: tr.name }, 'info', { open: 'fichar' }, 'inf:' + tr.id);
        if (rol) reportWrite(tr, 'red', rol);
        scoutFocusDrop(tr.id);
      }
    });
    const rprec = 1 - (1 - (fx.debilidades_rival || 0)) * (1 - (fx.info_rival || 0));
    const rrate = cfg.rivalBase * (0.6 + 0.8 * Math.min(1, rprec));
    Object.keys(TEAM).forEach(id => { S.know['club:' + id] = knowOf('club:' + id) + rrate; });
  }
  /* Horquilla de fiabilidad por jugador. La pareja analista de F1.5 la
     cierra para todo el mercado; el ojeador nacional la cierra SOLO en su
     beat territorial (gramática F3.3): Primera, categorías inferiores,
     promesas o veteranos. Combinación complementaria — dos informes sobre
     el mismo jugador reducen incertidumbre sin sumar linealmente. */
  const combinePrec = (a, b) => 1 - (1 - a) * (1 - b);
  function scoutBeatPrec(t, fx) {
    if (!t) return 0;
    let prec = 0;
    const add = x => { if (x) prec = combinePrec(prec, x); };
    /* Territorio internacional (F3.4): la región horneada en la entrada.
       El beat regional cierra la niebla solo de sus jugadores; la pareja
       analista de F1.5 sigue cerrando en todo el mercado (combinación
       complementaria en scoutSpread, como en el nacional). */
    if (t.scout && t.scout.indexOf('intl_') === 0) {
      add(fx['sc_' + (t.region || t.scout.slice(5))] || 0);
      return prec;
    }
    if (!isDomesticEntry(t)) return 0;
    const tier = t.leagueTier || 'primera';
    if (tier === 'primera') add(fx.sc_primera || 0);
    if (tier === 'inferiores' || t.scout === 'inferior') add(fx.sc_inferiores || 0);
    if ((t.age != null && t.age <= 21) || t.scout === 'joven' || t.scout === 'inferior') add(fx.sc_promesas || 0);
    if (t.age != null && t.age >= 30) add(fx.sc_veteranos || 0);
    return prec;
  }
  function scoutSpread(t) {
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const prec = scoutCover(t, fx);
    /* Anchura restante del rango (F2-1a): la inicial por cobertura
       (w0→wMin de la tabla STAFFDEF.SCOUT) menos la investigación
       acumulada en S.know. El viejo decaimiento global por semanas del
       investigador murió con el modelo sin memoria — ahora su efecto es
       acelerar los puntos por entrada en scoutRate. */
    const cfg = SCOUTCFG();
    return Math.max(0, cfg.w0 - (cfg.w0 - cfg.wMin) * prec - knowOf(t ? t.id : ''));
  }

  /* ---------- lectura fina del potencial (empleados F3.5) ----------
     La dimensión FUTURO que nadie más lee: el ojeador juvenil estima el
     techo de los jugadores jóvenes — no cuánto rinden hoy (eso es la media
     estimada de siempre) sino cuánto pueden llegar a rendir. Gramática de
     niebla compartida con las medias, pero más incierta: horquilla base 6
     (el futuro engaña más que el presente), ruido determinista por jugador
     (mismo hash que scoutNoiseOf — un ojeador concreto no cambia de
     impresión al recargar), exacta cuando la horquilla baja de 1. Dos
     territorios disjuntos, cada uno con su especialidad:
       · potencial_mercado ('Proyección técnica'): entradas del mercado
         doméstico de ≤21 años (cualquier especie — la lectura es cuestión
         de EDAD) y la especie inferior entera. La estimación nunca baja de
         la media real: nadie proyecta por debajo de lo que ya es.
       · potencial_preciso ('Potencial'): las perlas del filial propio
         (propias y fichadas — las ve entrenar cada semana).
     Internacionales sin lectura en esta pieza (el digest no transporta el
     dato y la red juvenil es doméstica, decisión F3.4); entradas sin
     potencial transportado tampoco (honestidad de datos). */
  function potEstimate(id, real, floor, amp) {
    if (amp < 1) return { pot: clamp(Math.round(real), floor, 99), exact: true };
    const noise = Math.round(scoutNoiseOf(String(id)) * amp);
    return { pot: clamp(Math.round(real) + noise, floor, 99), exact: false };
  }
  function potReadEntry(t) {
    if (!t || t.potential == null) return null;
    /* F2-1a: el informe completo levanta toda la niebla — el potencial
       sale exacto aunque el jugador no sea joven ni nacional (la regla
       2 de la spec: media real, potencial, precio). */
    if (knowStage(t) === 'informe') return { pot: clamp(Math.round(t.potential), 40, 99), exact: true };
    if (!isDomesticEntry(t)) return null;
    const esJoven = (t.age != null && t.age <= 21) || t.scout === 'inferior';
    if (!esJoven) return null;
    const fx = staffFx('potencial_mercado');
    if (!fx) return null;
    return potEstimate(t.id, t.potential, t.med || 45, 6 * (1 - fx));
  }
  function potReadYouth(y) {
    if (!y || y.potential == null) return null;
    const fx = staffFx('potencial_preciso');
    if (!fx) return null;
    return potEstimate(y.id, y.potential, 45, 6 * (1 - fx));
  }

  /* ---------- análisis del rival (empleados F3.1) ----------
     La valoración del próximo rival es una ESTIMACIÓN del cuerpo técnico,
     no una certeza: ruido determinista por equipo (hash del id, ±4 máx,
     simétrico — unas veces se les valora de más y otras de menos). La
     horquilla la cierran el analista de rivales (debilidades_rival, rol
     analista táctico) y el segundo entrenador analista (info_rival) en
     combinación complementaria — la misma gramática que las medias del
     mercado: con analistas de élite el informe es exacto; sin ellos las
     estrellas y el veredicto pueden mentir. La tabla y los resultados son
     hechos y se muestran siempre exactos; la niebla solo cubre la
     valoración abstracta de la fuerza. */
  function rivalNoiseOf(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 131 + id.charCodeAt(i)) & 0x7fffffff;
    return ((h % 1901) - 950) / 950; // coeficiente fijo en [-1, 1] por equipo
  }
  function rivalSpread() {
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const prec = 1 - (1 - (fx.debilidades_rival || 0)) * (1 - (fx.info_rival || 0));
    return 4 * (1 - prec);
  }
  function rivalScout(team) {
    /* Regla 4 (F2-1a): la investigación del CLUB cierra su niebla — la
       lectura pasiva de cada semana en knowWeek más el bono de haberle
       medido en el campo (afterMatch). El informe sale como horquilla
       que siempre contiene la fuerza real. */
    const amp = Math.max(0, rivalSpread() - knowOf('club:' + (team ? team.id : '')));
    if (!team || amp < 1) return { est: team ? team.strength : 0, exact: true };
    const noise = Math.round(rivalNoiseOf(team.id) * amp);
    const est = clamp(team.strength + noise, 40, 99);
    let lo = clamp(est - Math.ceil(amp), 40, 99), hi = clamp(est + Math.ceil(amp), 40, 99);
    if (lo > team.strength) lo = team.strength;
    if (hi < team.strength) hi = team.strength;
    return { est, exact: false, lo, hi };
  }
  /* Once probable del rival para el informe (PV-04): la plantilla ligera
     del pack (D.leaguePlayers) no trae alineación — la aproximación
     honesta es el once más fuerte por media con las cuotas de un equipo
     real (portero + al menos 3 defensas y 1 delantero; el resto medios).
     Es la misma fuente que el visor usa para dibujar al rival. */
  function rivalXI(team) {
    const list = (team && D.leaguePlayers && D.leaguePlayers[team.id]) || [];
    if (!list.length) return [];
    const rank = arr => arr.slice().sort((a, b) => b.med - a.med);
    const gk = rank(list.filter(p => p.pos === 'POR'))[0];
    const outs = rank(list.filter(p => p.pos !== 'POR'));
    const xi = outs.slice(0, 10);
    /* Reequilibrio por cuotas: si el top-10 por media incumple el mínimo
       de una línea, entra el mejor de esa línea por el peor de la
       sobrante. */
    const fix = (pos, min) => {
      for (let guard = 0; xi.filter(p => p.pos === pos).length < min && guard++ < 24;) {
        const cand = outs.find(p => p.pos === pos && !xi.includes(p));
        if (!cand) break;
        const dropPos = ['DEL', 'MED', 'DEF']
          .find(q => q !== pos && xi.filter(p => p.pos === q).length > (q === 'DEL' ? 1 : q === 'DEF' ? 3 : 2));
        if (!dropPos) break;
        const drop = rank(xi.filter(p => p.pos === dropPos)).pop();
        xi.splice(xi.indexOf(drop), 1, cand);
      }
    };
    fix('DEF', 3); fix('DEL', 1);
    return (gk ? [gk] : []).concat(xi);
  }
  /* Las seis facetas que el informe PCF5 enseñaba del rival (portería,
     pase, regate, remate, entradas y tiro): medias del once probable con
     los params derivados por ensureParams — la inversa documentada de
     cómo los packs derivan params de la media. La niebla no se aplica
     aquí: el llamador decide si las enseña (veredicto de rivalScout). */
  function rivalAspects(team) {
    const xi = rivalXI(team);
    if (!xi.length) return null;
    const outs = xi.filter(p => p.pos !== 'POR');
    const gk = xi.find(p => p.pos === 'POR');
    const avg = k => outs.length
      ? Math.round(outs.reduce((a, p) => a + ensureParams(p)[k], 0) / outs.length) : 0;
    return {
      PO: gk ? ensureParams(gk).PO : 0,
      PA: avg('PA'), AG: avg('AG'), FE: avg('FE'), EN: avg('EN'), TI: avg('TI')
    };
  }
  /* El nivel efectivo de cada puesto lo da la PERSONA que lo ocupa: su
     nivel profesional (1-10) pasado a la escala histórica 1-5. Puesto
     vacante = 0 — peor que el peor empleado, la vacante duele (principio 4). */
  const level = id => {
    if (!window.STAFF || !S.staff2) return (S.staffLevels && S.staffLevels[id]) || 1;
    return STAFF.lvl5(S.staff2[id]);
  };
  const score = p => p.med + (p.form - 90) * 0.3 + (p.moral - 85) * 0.15;

  /* ---------- convocatoria de 20 ----------
     La convocatoria es la lista de jugadores disponibles para el partido:
     solo ellos pueden entrar en el once ni ser relevos del segundo entrenador.
     Reglas: tope 20, los lesionados no se pueden convocar (pero un convocado
     que se lesiona OCUPA sitio hasta que el míster lo saque — como en la realidad,
     hay que rehacer la convocatoria a mano), y no se puede sacar a un jugador
     sano si eso deja menos de 14 sanos convocados. Los fichajes y las perlas
     que suben entran solos si hay hueco; si está llena, el míster decide. */
  const MAX_CONV = 20, MIN_FIT_CONV = 14;
  const isConvocado = id => Array.isArray(S.squad18) && S.squad18.includes(id);
  /* El internacional fuera con su selección (F-17) no está fit mientras
     dure el parón: ni convocable, ni relevo, ni disponible para la junta. */
  const matchFit = p => p && !p.injured && !p.suspended && !p.intlAway;
  const convocadosFit = () => S.squad.filter(p => isConvocado(p.id) && matchFit(p));

  /* La convocatoria inicial: el once más los mejores suplentes sanos hasta 20. */
  function deriveSquad18() {
    const xiIds = S.xi.filter(Boolean);
    const inXi = new Set(xiIds);
    const rest = S.squad.filter(p => !p.injured && !inXi.has(p.id))
      .sort((a, b) => score(b) - score(a))
      .slice(0, Math.max(0, MAX_CONV - xiIds.length));
    S.squad18 = xiIds.concat(rest.map(p => p.id));
  }

  /* Los guardados anteriores no conocen la convocatoria: se deriva sin
     invalidar la partida (igual que el bloque avanzado de la táctica). */
  function normalizeSquad18() {
    if (!Array.isArray(S.squad18)) { deriveSquad18(); return; }
    const seen = new Set();
    S.squad18 = S.squad18.filter(id => {
      if (seen.has(id) || !S.squad.some(p => p.id === id)) return false;
      seen.add(id);
      return true;
    });
    if (!S.squad18.length) deriveSquad18();
  }

  /* Mejor relevo convocado para un slot: mismo puesto primero, luego cualquiera
     (los de campo pueden caer a la portería en crisis, nunca al revés por gusto).
     `exclude` lleva los relevos ya asignados en esta pasada para no duplicar. */
  function bestReplacement(slotIdx, exclude = new Set()) {
    const slots = D.formations[S.formation];
    const pos = slots[slotIdx] ? slots[slotIdx].pos : null;
    const inXi = new Set(S.xi.filter(Boolean));
    const pool = convocadosFit().filter(q => !inXi.has(q.id) && !exclude.has(q.id));
    const rank = list => list.slice().sort((a, b) => score(b) - score(a));
    const same = rank(pool.filter(q => q.pos === pos))[0];
    if (same) return same;
    return rank(pool.filter(q => pos === 'POR' || q.pos !== 'POR'))[0] || null;
  }

  /* Meter/sacar de la convocatoria. Devuelve true si cambió o un código de
     motivo para el aviso: 'lesionado', 'llena', 'minimo', 'sin-relevo'. */
  function toggleConvocado(id) {
    const p = player(id);
    if (!p) return 'no-esta';
    if (!isConvocado(id)) {
      if (p.injured) return 'lesionado';
      if (p.suspended) return 'sancionado';
      if (p.intlAway) return 'seleccion';
      if (S.squad18.length >= MAX_CONV) return 'llena';
      S.squad18.push(id);
      return true;
    }
    if (matchFit(p) && convocadosFit().length <= MIN_FIT_CONV) return 'minimo';
    const xiIdx = S.xi.indexOf(id);
    if (xiIdx >= 0) {
      /* Sacar a un titular exige reparar su puesto con otro convocado sano:
         el once nunca puede quedarse con alguien fuera de la convocatoria. */
      const rep = bestReplacement(xiIdx, new Set([id]));
      if (!rep) return 'sin-relevo';
      S.xi[xiIdx] = rep.id;
    }
    S.squad18 = S.squad18.filter(x => x !== id);
    return true;
  }

  /* Convocatoria automática: los 18 mejores sanos con al menos dos porteros.
     El once solo se repara en los slots que quedan inválidos (fuera de la
     convocatoria o lesionados); los que siguen sanos y convocados no se tocan. */
  function autoConvocatoria() {
    const fit = S.squad.filter(matchFit).sort((a, b) => score(b) - score(a));
    const picked = fit.slice(0, MAX_CONV);
    while (picked.filter(p => p.pos === 'POR').length < 2) {
      const gk = fit.find(p => p.pos === 'POR' && !picked.includes(p));
      if (!gk) break;
      const worstOut = [...picked].reverse().find(p => p.pos !== 'POR');
      if (worstOut) picked.splice(picked.indexOf(worstOut), 1);
      else picked.pop();
      picked.push(gk);
    }
    S.squad18 = picked.map(p => p.id);
    const used = new Set();
    S.xi = S.xi.map((id, i) => {
      const p = player(id);
      if (p && isConvocado(id) && !p.injured) return id;
      const rep = bestReplacement(i, used);
      if (rep) { used.add(rep.id); return rep.id; }
      return id;
    });
  }

  /* ---------- alineación ---------- */
  function autoPick() {
    const slots = D.formations[S.formation];
    const used = new Set();
    /* La alineación automática se sirve de la convocatoria. Solo cae a la
       plantilla entera en el arranque (aún no existe) o si una crisis de
       lesiones deja menos de once sanos convocados — emergencia documentada:
       el segundo completa el equipo como puede. */
    const convFit = Array.isArray(S.squad18) ? convocadosFit() : [];
    const avail = convFit.length >= 11 ? convFit : S.squad.filter(matchFit);
    const best = list => list.filter(p => !used.has(p.id)).sort((a, b) => score(b) - score(a))[0];
    S.xi = slots.map(sl => {
      const p = best(avail.filter(p => p.pos === sl.pos))
        || best(avail.filter(p => sl.pos === 'POR' || p.pos !== 'POR'))
        || best(S.squad);
      if (p) used.add(p.id);
      return p ? p.id : null;
    });
  }

  /* Antes de cada partido: el segundo entrenador sustituye a lesionados y a titulares
     muy cansados por el mejor suplente fresco de su misma demarcación. Los relevos
     salen SOLO de la convocatoria; la plantilla entera es la salida de emergencia
     cuando ningún convocado sirve para el puesto (crisis de lesiones documentada). */
  function repairXI() {
    const slots = D.formations[S.formation];
    const inXi = new Set(S.xi.filter(Boolean));
    const used = new Set(); // relevos asignados en esta pasada: nunca duplicados
    const rank = list => list.slice().sort((a, b) => score(b) - score(a));
    const pool = pos => {
      const ok = q => matchFit(q) && !inXi.has(q.id) && !used.has(q.id) && (pos === 'POR' || q.pos !== 'POR');
      const conv = convocadosFit().filter(ok);
      const rest = S.squad.filter(q => ok(q) && !isConvocado(q.id));
      return {
        same: rank(conv.filter(q => q.pos === pos))[0] || rank(rest.filter(q => q.pos === pos))[0] || null,
        fresh: rank(conv.filter(q => q.pos === pos && q.form >= 82))[0] || rank(rest.filter(q => q.pos === pos && q.form >= 82))[0] || null,
        any: rank(conv)[0] || rank(rest)[0] || null
      };
    };
    S.xi = S.xi.map((id, i) => {
      const p = player(id);
      const tired = p && p.form < 74;
      if (p && matchFit(p) && !tired) return id;
      const pos = slots[i] ? slots[i].pos : null;
      const c = pool(pos);
      let sub = null;
      if (p && !p.injured && tired) {
        /* cansado: solo sale si un relevo fresco de su puesto mejora su nivel */
        if (!(c.fresh && score(c.fresh) > score(p))) return id;
        sub = c.fresh;
      } else {
        sub = c.same || c.any;
        if (!sub) return id;
      }
      used.add(sub.id);
      return sub.id;
    });
  }

  /* Colocar a un jugador en un slot del once. Regla de la convocatoria: solo
     los convocados pueden entrar — devuelve false si no lo está y no toca nada. */
  function setSlot(slotIdx, playerId) {
    if (!isConvocado(playerId)) return false;
    const target = player(playerId);
    if (target && target.suspended) return false;
    const cur = S.xi.indexOf(playerId);
    if (cur >= 0) [S.xi[cur], S.xi[slotIdx]] = [S.xi[slotIdx], S.xi[cur]];
    else S.xi[slotIdx] = playerId;
    return true;
  }

  /* Cambio de sistema: el XI se rehace con autoPick y el slot ACTIVO del
     modelo rico re-deriva sus posiciones del esquema nuevo en el mismo
     gesto — la misma regla que la coherencia estructural del puente (§4.5):
     conserva flechas, presión y carriles; los planes no activos guardan su
     dibujo entero. Hacerlo aquí y no solo al abrir la pizarra cierra el
     hueco de cambiar la formación en Alineación o en la táctica simple y
     jugar el partido sin pasar por la pizarra: el motor siempre lee
     posiciones del sistema que realmente se juega. */
  /* Posiciones de fábrica de un sistema en el modelo rico (horizontal
     normalizado de la página): ataque desde las coordenadas del esquema y
     defensa comprimida hacia atrás — el mismo dibujo que siembra la
     migración y el puente. Lo comparten setFormation (cambio de sistema) y
     la táctica simple (predefinidas y esquemas guardados). */
  function proFactoryPositions(f) {
    if (!D.formations[f]) return null;
    const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
    const cx = v => Math.max(0.03, Math.min(0.97, v));
    const cy = v => Math.max(0.05, Math.min(0.95, v));
    const r4 = v => Math.round(v * 10000) / 10000;
    const fslots = D.formations[f];
    const ap = fslots.slice(0, 11).map(sl => { const h = v2h(sl.x, sl.y); return { x: cx(h.x), y: cy(h.y) }; });
    while (ap.length < 11) ap.push({ x: 0.5, y: 0.5 });
    const dp = ap.map((p2, i) => i === 0 ? { x: 0.05, y: 0.5 } : { x: cx(Math.max(0.14, p2.x * 0.63)), y: p2.y });
    return {
      attackPos: ap.map(p2 => ({ x: r4(p2.x), y: r4(p2.y) })),
      defensePos: dp.map(p2 => ({ x: r4(p2.x), y: r4(p2.y) }))
    };
  }
  function setFormation(f) {
    if (!D.formations[f]) return;
    S.formation = f;
    autoPick();
    const tc = S.tactics;
    if (tc && tc.pro && tc.pro.v === 1 && Array.isArray(tc.pro.slots)) {
      const idx = clamp(Number(tc.pro.activeSlot) || 0, 0, 2);
      const ps = tc.pro.slots[idx];
      if (ps && ps.formation !== f) {
        const pos = proFactoryPositions(f);
        if (pos) {
          ps.attackPos = pos.attackPos;
          ps.defensePos = pos.defensePos;
          ps.formation = f;
        }
      }
      tc.pro.formSig = f;
    }
  }

  /* ---------- entrenamiento semanal ----------
     Sistema de progresión heredero del PCF7: cada jugador puede tener UNA
     categoría de entrenamiento asignada y como mucho 30 jugadores de la
     plantilla entrenan a la vez (las plantillas reales rondan 24-26, así
     que el tope casi nunca muerde, pero se respeta).
     El trabajo rinde UNA vez por jornada de liga — el ciclo semanal real
     del calendario — en trainWeek(): el esfuerzo se acumula en `pts` hasta
     el siguiente +1 del atributo trabajado, modulado por:
       · edad: los jóvenes aprenden rápido y los veteranos apenas (un juvenil
         progresa ~6 veces más rápido que un treintañero);
       · metodología de cargas del preparador físico: desde F3.7 el ritmo
         lo gobierna su conocimiento investigado (fisico_equilibrado), nunca
         su nivel profesional; desde F5.1 los técnicos de demarcación entran
         por categoría — el primero es el entrenador de pase sobre PA, cada
         uno gobierna SOLO la suya y jamás las cinco a la vez;
       · valor actual del atributo: pulir lo que ya es excelso cuesta mucho
         más (×0.8 desde 80, ×0.6 desde 85, ×0.4 desde 90; techo 97).
     La media NO es un param más: sube +1 por cada 3 puntos de mejora
     ponderada en los atributos relevantes de la demarcación (entrenar el
     remate de un delantero mueve su media; entrenar sus entradas, apenas).
     CA guarda la convención del pack (media − 1) como suelo móvil cuando
     la media avanza. AGRESIVIDAD no existe como categoría: en este modelo
     de datos no hay tal atributo (AG es el regate) y entrenarla sería
     decorado — decisión documentada.
     EFORMA no sube atributos: acelera la recuperación de forma semanal y
     reduce el desgaste de los titulares en afterMatch.
     Los lesionados no progresan mientras dure la baja. */
  const MAX_TRAIN = 30;
  const POSITION_TARGETS = ['DEF', 'MED', 'DEL'];
  const POSITION_FINE = {
    RB: { group: 'DEF', label: 'Lateral derecho', depth: 0.22, lane: 0.82 },
    CB: { group: 'DEF', label: 'Defensa central', depth: 0.22, lane: 0.50 },
    LB: { group: 'DEF', label: 'Lateral izquierdo', depth: 0.22, lane: 0.18 },
    RWB: { group: 'DEF', label: 'Carrilero derecho', depth: 0.32, lane: 0.82 },
    LWB: { group: 'DEF', label: 'Carrilero izquierdo', depth: 0.32, lane: 0.18 },
    CDM: { group: 'MED', label: 'Pivote defensivo', depth: 0.36, lane: 0.50 },
    CM: { group: 'MED', label: 'Centrocampista', depth: 0.48, lane: 0.50 },
    RM: { group: 'MED', label: 'Interior derecho', depth: 0.50, lane: 0.82 },
    LM: { group: 'MED', label: 'Interior izquierdo', depth: 0.50, lane: 0.18 },
    CAM: { group: 'MED', label: 'Mediapunta', depth: 0.62, lane: 0.50 },
    RW: { group: 'DEL', label: 'Extremo derecho', depth: 0.72, lane: 0.82 },
    LW: { group: 'DEL', label: 'Extremo izquierdo', depth: 0.72, lane: 0.18 },
    CF: { group: 'DEL', label: 'Segundo delantero', depth: 0.77, lane: 0.50 },
    ST: { group: 'DEL', label: 'Delantero centro', depth: 0.84, lane: 0.50 }
  };
  const POSITION_FINE_TARGETS = Object.keys(POSITION_FINE);
  const POSITION_GROUP_BY_FINE = Object.fromEntries(
    POSITION_FINE_TARGETS.map(code => [code, POSITION_FINE[code].group])
  );
  const POSITION_FINE_ALIASES = {
    LD: 'RB', LI: 'LB', DFC: 'CB', CAD: 'RWB', CAI: 'LWB',
    MCD: 'CDM', MC: 'CM', MD: 'RM', MI: 'LM', MP: 'CAM',
    ED: 'RW', EI: 'LW', DC: 'ST'
  };
  const POSITION_DEFAULT_FINE = { DEF: 'CB', MED: 'CM', DEL: 'ST' };
  const normalizePositionFine = value => {
    const code = String(value || '').trim().toUpperCase();
    const normalized = POSITION_FINE_ALIASES[code] || code;
    return POSITION_FINE_TARGETS.includes(normalized) ? normalized : null;
  };
  const positionGroupOf = value => {
    const fine = normalizePositionFine(value);
    return fine ? POSITION_GROUP_BY_FINE[fine] : null;
  };
  function positionPrimaryFine(id, p = player(id)) {
    if (!p) return null;
    const item = S.positionTraining && S.positionTraining[id];
    if (item && item.primaryFine && positionGroupOf(item.primaryFine) === p.pos) {
      return normalizePositionFine(item.primaryFine);
    }
    const natural = normalizePositionFine(p.pf);
    if (natural && positionGroupOf(natural) === p.pos) return natural;
    return POSITION_DEFAULT_FINE[p.pos] || null;
  }
  const TRAIN_ATTR_CATS = ['VE', 'RE', 'CA', 'PO', 'PA', 'AG', 'FE', 'EN', 'TI'];
  const TRAIN_CATS = ['GEN', 'VE', 'RE', 'CA', 'EF', 'PO', 'PA', 'AG', 'FE', 'EN', 'TI'];
  /* Peso de cada atributo entrenable en la media de la demarcación: es la
     inversa honesta de cómo el pack deriva los params de la media. */
  const TRAIN_W = {
    POR: { PO: 1.2, RE: 0.4, CA: 0.3, PA: 0.2, VE: 0.1, TI: 0.1, EN: 0.05, AG: 0.05, FE: 0 },
    DEF: { EN: 1.0, VE: 0.6, RE: 0.5, CA: 0.6, PA: 0.4, AG: 0.3, FE: 0.2, TI: 0.2, PO: 0 },
    MED: { PA: 1.0, AG: 0.7, RE: 0.6, EN: 0.6, CA: 0.6, VE: 0.5, FE: 0.5, TI: 0.4, PO: 0 },
    DEL: { FE: 1.0, VE: 0.7, AG: 0.6, TI: 0.6, CA: 0.6, PA: 0.4, RE: 0.4, EN: 0.2, PO: 0 }
  };

  /* Fichajes y perlas subidas llegan sin params (el mercado solo trae la
     media). Cuando el míster los pone a entrenar se derivan una vez con las
     mismas fórmulas posicionales de la heurística v6 del pipeline — la
     inversa documentada de cómo nacen los params en los packs — y a partir
     de ahí son los suyos y se guardan con la partida. */
  function ensureParams(p) {
    if (p.params) return p.params;
    const med = clamp(Math.round(p.med || 70), 40, 98);
    const pos = p.pos;
    const at = v => clamp(Math.round(v), 1, 98);
    const ve = med + (pos === 'DEL' || pos === 'MED' ? 3 : -2);
    const re = med + 2;
    const ag = med + (pos === 'DEL' || pos === 'MED' ? 4 : -5);
    const fe = med + (pos === 'DEL' ? 5 : -6);
    const pa = med + (pos === 'MED' ? 4 : -2);
    const en = med + (pos === 'DEF' ? 5 : -6);
    p.params = {
      VE: at(ve), RE: at(re), AG: at(ag), CA: at(med - 1), FE: at(fe),
      PA: at(pa), EN: at(en), PO: pos === 'POR' ? at(med + 6) : 25,
      TI: at(fe * 0.65 + ve * 0.35), CB: at(ag * 0.55 + pa * 0.45),
      TA: at(med + (pos === 'DEF' || pos === 'MED' ? 3 : 0)),
      SL: at(med + (pos === 'DEF' ? 5 : pos === 'DEL' ? 3 : -3)),
      CO: at(med)
    };
    return p.params;
  }

  /* El atributo que rinde más mejorar de un jugador: el más bajo entre los
     relevantes de su demarcación (peso ≥ 0.5). GENERAL y la AUTO apuntan
     aquí; si ninguno está por debajo de 97 cae al de mayor peso. */
  function weakestTrainable(p, w) {
    const prm = ensureParams(p);
    const rel = TRAIN_ATTR_CATS.filter(a => (w[a] || 0) >= 0.5 && prm[a] != null && prm[a] < 97);
    const pool = rel.length ? rel : TRAIN_ATTR_CATS.filter(a => prm[a] != null);
    if (!pool.length) return null;
    return pool.sort((x, y) => (prm[x] - prm[y]) || ((w[y] || 0) - (w[x] || 0)))[0];
  }

  /* Atributo que está mejorando un jugador con su asignación actual
     (GENERAL se resuelve en vivo: el más flojo relevante de cada momento).
     Devuelve null para EFORMA, que no trabaja atributo. */
  function trainTargetOf(p) {
    const tr = (S.training || {})[p.id];
    if (!tr || tr.cat === 'EF') return null;
    const w = TRAIN_W[p.pos] || TRAIN_W.MED;
    return tr.cat === 'GEN' ? weakestTrainable(p, w) : tr.cat;
  }

  const trainingCount = () => Object.keys(S.training || {}).length;

  /* Asignar/cambiar/quitar la categoría de un jugador. Cambiar de estímulo
     reinicia el progreso acumulado del atributo (el cuerpo se adapta a un
     trabajo concreto) pero conserva el avance de media, que es desarrollo
     general. Devuelve true o un motivo: 'no-esta', 'categoria', 'tope'. */
  function setTraining(id, cat) {
    const p = player(id);
    if (!p) return 'no-esta';
    if (!S.training) S.training = {};
    if (!cat) { delete S.training[id]; return true; }
    if (!TRAIN_CATS.includes(cat)) return 'categoria';
    const cur = S.training[id];
    if (cur && cur.cat === cat) return true;
    if (!cur && trainingCount() >= MAX_TRAIN) return 'tope';
    S.training[id] = { cat, pts: 0, mp: cur ? (cur.mp || 0) : 0 };
    return true;
  }

  /* Desarrollo de demarcación: progreso separado del trabajo de atributos,
     persistente por jugador. La familiaridad parcial ya reduce la merma
     posicional; al 100% la nueva zona pasa a ser su primaria efectiva. */
  function setPositionTraining(id, target) {
    const p = player(id);
    if (!p) return 'no-esta';
    if (p.pos === 'POR') return 'portero';
    const targetText = String(target || '').trim().toUpperCase();
    const legacyGroup = POSITION_TARGETS.includes(targetText) ? targetText : null;
    const targetFine = legacyGroup ? POSITION_DEFAULT_FINE[legacyGroup] : normalizePositionFine(targetText);
    const targetGroup = legacyGroup || positionGroupOf(targetFine);
    if (!targetFine || !targetGroup) return 'demarcacion';
    const fineTarget = !legacyGroup;
    if (p.pos === targetGroup && positionPrimaryFine(id, p) === targetFine) return 'ya-es-su-posicion';
    if (!S.positionTraining) S.positionTraining = {};
    const current = S.positionTraining[id];
    if (current && current.targetFine === targetFine) {
      if (fineTarget && !current.fineTarget) {
        current.fineTarget = true;
        current.evidence = positionEvidenceOf(id, targetFine).kind;
      }
      return true;
    }
    const evidence = positionEvidenceOf(id, fineTarget ? targetFine : targetGroup);
    S.positionTraining[id] = {
      target: targetGroup,
      targetFine,
      fineTarget,
      pts: 0,
      complete: false,
      primary: p.pos,
      primaryFine: positionPrimaryFine(id, p),
      evidence: evidence.kind
    };
    return true;
  }

  /* Pausa/reanuda el trabajo activo por decisión del manager: el progreso
     acumulado se conserva, simplemente no crece hasta retomarlo. La
     pausa es distinta de la lesión (que frena sola y se quita sola). */
  function setPositionTrainingPause(id, paused) {
    const item = S.positionTraining && S.positionTraining[id];
    if (!item || item.complete) return 'sin-trabajo';
    item.paused = !!paused;
    return true;
  }

  /* Cancelar el trabajo: borra el registro y su progreso. Solo trabajos en
     curso o pausados — uno completado ya fijó la posición principal y el
     registro es la memoria de esa demarcación aprendida. */
  function stopPositionTraining(id) {
    const item = S.positionTraining && S.positionTraining[id];
    if (!item) return 'sin-trabajo';
    if (item.complete) return 'completado';
    delete S.positionTraining[id];
    return true;
  }

  function positionEvidenceOf(id, target) {
    const p = player(id);
    if (!p) return null;
    const rawTarget = String(target || '').trim().toUpperCase();
    const isFine = !POSITION_TARGETS.includes(rawTarget);
    const targetFine = isFine ? normalizePositionFine(rawTarget) : null;
    const targetGroup = POSITION_TARGETS.includes(rawTarget) ? rawTarget : positionGroupOf(targetFine);
    if (!targetGroup) {
      return {
        kind: 'unsupported',
        primary: p.pf || null,
        secondary: Array.isArray(p.pf2) ? p.pf2.slice(0, 3) : [],
        target: null,
        group: null
      };
    }
    const primaryFine = normalizePositionFine(p.pf);
    const secondaryFine = (Array.isArray(p.pf2) ? p.pf2 : []).map(normalizePositionFine).filter(Boolean);
    const kind = isFine
      ? primaryFine === targetFine ? 'primary'
        : secondaryFine.includes(targetFine) ? 'secondary' : 'unsupported'
      : positionGroupOf(primaryFine) === targetGroup ? 'primary'
        : secondaryFine.some(code => positionGroupOf(code) === targetGroup) ? 'secondary' : 'unsupported';
    return {
      kind,
      primary: p.pf || null,
      secondary: Array.isArray(p.pf2) ? p.pf2.slice(0, 3) : [],
      target: targetFine || targetGroup,
      group: targetGroup
    };
  }

  function positionDefinition(target) {
    const code = normalizePositionFine(target);
    return code && POSITION_FINE[code] ? { code, ...POSITION_FINE[code] } : null;
  }

  function positionTrainingOf(id) {
    const p = player(id);
    const item = S.positionTraining && S.positionTraining[id];
    if (!p || !item) return null;
    const targetFine = normalizePositionFine(item.targetFine)
      || (POSITION_TARGETS.includes(item.target) ? POSITION_DEFAULT_FINE[item.target] : normalizePositionFine(item.target));
    return {
      target: targetFine || item.target,
      targetGroup: item.target,
      progress: item.complete ? 100 : clamp(Number(item.pts) || 0, 0, 100),
      completed: !!item.complete,
      paused: !!item.paused,
      primary: item.primary || p.pos,
      primaryFine: positionPrimaryFine(id, p),
      fineTarget: !!item.fineTarget,
      evidence: item.evidence || positionEvidenceOf(id, targetFine || item.target)?.kind || 'unsupported'
    };
  }

  /* Estimación honesta para la pizarra: la merma que cobraría el motor si
     el jugador ocupara esa demarcación hoy (misma geometría de distancia
     que proXiAffinity, con la deriva por familiaridad del trabajo activo)
     y el ritmo esperado con la metodología del preparador actual. La media
     base no se toca: al 100% la zona destino es la suya y la merma es 0 —
     la profundidad de cargas gobierna la velocidad del proceso, no el techo. */
  function positionTrainingEstimate(id, target) {
    const p = player(id);
    const def = positionDefinition(target);
    if (!p || !def) return null;
    const prim = POSITION_FINE[positionPrimaryFine(id, p)]
      || { depth: ROLE_NATX[p.pos] != null ? ROLE_NATX[p.pos] : 0.5, lane: 0.5 };
    const item = S.positionTraining && S.positionTraining[id];
    const sameJob = !!(item && normalizePositionFine(item.targetFine) === def.code);
    const progress = item ? clamp((Number(item.pts) || 0) / 100, 0, 1) : 0;
    const trainedFine = item && item.fineTarget && POSITION_FINE[item.targetFine];
    const trainedGroupX = item && ROLE_NATX[item.target];
    const nzX = trainedFine ? prim.depth * (1 - progress) + trainedFine.depth * progress
      : trainedGroupX == null ? prim.depth : prim.depth * (1 - progress) + trainedGroupX * progress;
    const nzY = trainedFine ? prim.lane * (1 - progress) + trainedFine.lane * progress : prim.lane;
    const dist = Math.hypot(nzX - def.depth, nzY - def.lane);
    let penalty = 0;
    if (p.pos === 'POR') penalty = def.depth > 0.16 ? 35 : 0;
    else if (def.depth < 0.10) penalty = 30;
    else if (dist > 0.35) penalty = Math.min(18, Math.round((dist - 0.35) * 45));
    else if (dist > 0.20) penalty = Math.round((dist - 0.20) * 25);
    const age = p.age == null ? 24 : p.age;
    const ageMul = age <= 18 ? 1.6 : age <= 21 ? 1.3 : age <= 24 ? 1 : age <= 27 ? 0.7 : age <= 30 ? 0.45 : 0.25;
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    /* F3.7: la estimación honesta replica la gramática exacta del consumidor
       real en trainWeek — el ritmo ya no cuelga del nivel del preparador
       (puente muerto) sino de su metodología de cargas investigada. Mismo
       suelo 0.7, mismo coeficiente ×0.75. prepLevel se deriva de ese mismo
       fx en la escala familiar 0-5 (derivación documentada, nunca el nivel
       crudo — sería mentira: el nivel ya no gobierna el ritmo). */
    const prep = 0.7 + Math.min(fxm.fisico_equilibrado || 0, 1) * 0.75;
    const evidenceKind = sameJob && item.evidence
      ? item.evidence : (positionEvidenceOf(id, def.code)?.kind || 'unsupported');
    const evidenceMul = evidenceKind === 'primary' ? 1.25 : evidenceKind === 'secondary' ? 1 : 0.75;
    /* F3.5: la estimación honesta replica la gramática exacta del consumidor
       real en trainWeek — misma base aditiva, mismo término posicional de la
       adaptación compartida y mismo tope combinado 0.8. Si diverge, la
       pizarra miente al mister. */
    const coordFx = ['coord_estructura', 'coord_tecnica', 'coord_equipos', 'coord_seguimiento'].reduce((m, k) => Math.max(m, fxm[k] || 0), 0);
    const filialBase = (fxm.filial_evolucion || 0) * 0.3 + coordFx * 0.25;
    const filialBoost = 1 + Math.min(filialBase + (fxm.adaptacion_posicional || 0) * 0.3, 0.8);
    const weekly = 10 * ageMul * prep * evidenceMul * (age < 21 ? filialBoost : 1);
    const left = sameJob ? Math.max(0, 100 - clamp(Number(item.pts) || 0, 0, 100)) : 100;
    const prepEmployee = S.staff2 && S.staff2.preparador;
    return {
      penalty, dist: Math.round(dist * 100) / 100,
      med: p.med,
      effectiveMed: Math.max(1, p.med - penalty),
      weekly: Math.round(weekly * 10) / 10,
      weeks: weekly > 0 ? Math.ceil(left / weekly) : null,
      prepLevel: Math.round(Math.min(fxm.fisico_equilibrado || 0, 1) * 5 * 10) / 10,
      prepName: prepEmployee && prepEmployee.name || null,
      injured: !!p.injured,
      evidence: evidenceKind
    };
  }

  function normalizePositionTraining() {
    if (!S.positionTraining || typeof S.positionTraining !== 'object') S.positionTraining = {};
    Object.keys(S.positionTraining).forEach(id => {
      const item = S.positionTraining[id];
      const p = player(id);
      if (!p || !item || p.pos === 'POR') {
        delete S.positionTraining[id];
        return;
      }
      const savedTarget = String(item.target || '').trim().toUpperCase();
      const legacyGroup = POSITION_TARGETS.includes(savedTarget) ? savedTarget : null;
      const targetFine = normalizePositionFine(item.targetFine)
        || (legacyGroup ? POSITION_DEFAULT_FINE[legacyGroup] : normalizePositionFine(savedTarget));
      const targetGroup = legacyGroup || positionGroupOf(targetFine);
      if (!targetFine || !targetGroup) {
        delete S.positionTraining[id];
        return;
      }
      item.target = targetGroup;
      item.targetFine = targetFine;
      item.fineTarget = typeof item.fineTarget === 'boolean' ? item.fineTarget : !legacyGroup;
      item.pts = clamp(Number(item.pts) || 0, 0, 100);
      item.complete = !!item.complete;
      item.paused = !!item.paused;
      if (!POSITION_TARGETS.includes(item.primary)) item.primary = item.complete ? item.target : p.pos;
      item.primaryFine = normalizePositionFine(item.primaryFine)
        || (item.complete && item.fineTarget ? targetFine : null)
        || (positionGroupOf(p.pf) === item.primary ? normalizePositionFine(p.pf) : null)
        || POSITION_DEFAULT_FINE[item.primary];
      if (!['primary', 'secondary', 'unsupported'].includes(item.evidence)) {
        item.evidence = positionEvidenceOf(id, item.fineTarget ? targetFine : targetGroup)?.kind || 'unsupported';
      }
      p.pos = item.primary;
      if (item.complete) {
        item.pts = 100;
        p.pos = item.target;
        item.primary = item.target;
        if (item.fineTarget) item.primaryFine = targetFine;
      }
    });
  }

  /* Plan semanal sensato del preparador: porteros a portero, veteranos de
     30+ al estado de forma y el resto a su atributo clave más flojo. Solo
     rellena huecos: las decisiones del míster no se tocan. */
  function autoTraining() {
    if (!S.training) S.training = {};
    let n = trainingCount();
    for (const p of S.squad) {
      if (n >= MAX_TRAIN) break;
      if (S.training[p.id]) continue;
      const w = TRAIN_W[p.pos] || TRAIN_W.MED;
      let cat;
      if (p.pos === 'POR') cat = 'PO';
      else if (p.age != null && p.age >= 30) cat = 'EF';
      else cat = weakestTrainable(p, w) || 'GEN';
      S.training[p.id] = { cat, pts: 0, mp: 0 };
      n++;
    }
    return n;
  }

  /* Ciclo semanal de trabajo: se ejecuta una vez por jornada de liga. El
     ritmo base son 12 puntos por semana (100 puntos = +1 de atributo),
     modulado por edad, la metodología investigada del preparador, la
     especialización técnica investigada por categoría y lo alto que ya
     esté el atributo. */
  function trainWeek() {
    if (window.STAFF && S.staff2) Object.values(S.staff2).forEach(e => {
      if (!e) return;
      STAFF.trainWeek(e);
      researchWeekFor(e);
    });
    if (!S.training) return;
    /* Empleados F3.1/F5.1: el entrenador de porteros acelera el
       entrenamiento de los porteros (manda la clave unificada de su método),
       el entrenador de pase acelera SOLO la categoría PA de los jugadores
       de campo según el perfil trabajado por su árbol, y el coordinador de
       inferiores suma en la progresión de los menores de 21 junto al
       director de cantera (trabajo distinto, efecto aditivo acotado; cada
       bonificación muere con su empleado). */
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    /* Empleados F3.7 — el ritmo de entrenamiento ya no cuelga del NIVEL del
       preparador (puente de nivel muerto, matriz C-ANX/discrepancia §D-14):
       lo gobierna la metodología de cargas investigada por el profesional —
       fisico_equilibrado, la especie integral huérfana cableada por fin.
       Gramática calibrada y documentada: el suelo 0.7 del puesto vacante no
       se mueve (continuidad exacta de la frontera inferior) y el coeficiente
       ×0.75 acerca la profundidad experta al techo 1.45 del nivel-10 legado
       sin romperlo jamás. Con fx 0 — sin preparador o sin metodología
       investigada — el cálculo es exactamente el del club sin preparador del
       sistema anterior. La estimación honesta de la pizarra
       (positionTrainingEstimate) replica esta misma gramática — si divergen,
       la pizarra miente al míster. */
    const prep = 0.7 + Math.min(fxm.fisico_equilibrado || 0, 1) * 0.75;
    const fxMax = keys => keys.reduce((m, k) => Math.max(m, fxm[k] || 0), 0);
    /* Empleados F3.4 — el método de entrenamiento de porteros: la clave
       unificada portero_metodo alimenta el MISMO efecto de siempre (las
       cuatro claves históricas quedan en la lectura por máximo como defensa
       documentada — un conocimiento no reescrito nunca deja de rendir —
       aunque la fusión del catálogo ya no las produce). El efecto
       específico por dimensión entrenada se compone por jugador dentro del
       bucle de entrenamiento. */
    const porteroMetodoFx = fxMax(['portero_metodo', 'por_reflejos', 'por_aereo', 'por_colocacion', 'por_pies']);
    /* Empleados F3.5 — la estructura de la cantera al completo. El
       coordinador lee su clave unificada de la fusión con las históricas
       como defensa documentada (mismo contrato que portero_metodo). La base
       aditiva del director y el coordinador NO se mueve ni un decimal; lo
       nuevo son los términos por dimensión entrenada: la formación técnica
       de los jóvenes (juvenil_tecnica ejecutando + filial_tecnica como
       currículum del director — trabajo distinto que suma, la gramática de
       siempre de este consumidor) acelera PA/AG/TI y la física
       (juvenil_fisica) acelera VE/RE/FE. La conversión posicional tiene su
       propio término con la adaptación compartida. El tope combinado
       documentado del conjunto es 0.8 sobre el ritmo base — el máximo
       legado jamás lo alcanza (≤0.5445), así que con fx 0 en las claves
       nuevas el cálculo es exactamente el de antes; la profundidad de los
       árboles acerca al techo, nunca lo rompe. Las dimensiones CA/EN/PO no
       tienen rama de formación juvenil: no hay dimensión honesta que las
       distinga (documentado, jamás renombrado). */
    const coordFx = fxMax(['coord_estructura', 'coord_tecnica', 'coord_equipos', 'coord_seguimiento']);
    const filialBase = staffFx('filial_evolucion') * 0.3 + coordFx * 0.25;
    const filialTecnicaFx = fxm.filial_tecnica || 0;
    const juvTecnicaFx = fxm.juvenil_tecnica || 0;
    const juvFisicaFx = fxm.juvenil_fisica || 0;
    const DIM_TECNICA = ['PA', 'AG', 'TI'];
    const DIM_FISICA = ['VE', 'RE', 'FE'];
    const FILIAL_TOPE = 0.8;
    const dimFxOf = attr => DIM_TECNICA.indexOf(attr) >= 0 ? (juvTecnicaFx + filialTecnicaFx) * 0.25
      : DIM_FISICA.indexOf(attr) >= 0 ? juvFisicaFx * 0.25 : 0;
    const filialBoostPos = 1 + Math.min(filialBase + (fxm.adaptacion_posicional || 0) * 0.3, FILIAL_TOPE);
    const filialBoostAttr = attr => 1 + Math.min(filialBase + dimFxOf(attr), FILIAL_TOPE);
    /* Empleados F3.7 — las capacidades del preparador por dimensión:
       velocidad_plus acelera el trabajo de VE y fuerza_plus el de FE con
       coef ×0.2, composición multiplicativa propia acotada por la clave
       (≤1 → nunca más de ×1.2). NO entra en el tope filial 0.8 porque el
       preparador trabaja con TODA la plantilla, no con los sub-21 — son
       trabajos distintos que componen multiplicativamente cuando coinciden
       en un joven (la enseñanza del filial y la preparación física del
       primer equipo). RE no tiene acelerador de gimnasio: la resistencia
       del preparador rinde en el partido (enduranceFormMul), que es lo que
       su especie siempre prometió — documentado en la matriz C-ANX. */
    const prepDimFxOf = attr => attr === 'VE' ? (fxm.velocidad_plus || 0) : attr === 'FE' ? (fxm.fuerza_plus || 0) : 0;
    const prepDimBoost = attr => 1 + Math.min(prepDimFxOf(attr), 1) * 0.2;
    /* Empleados F5.1 — el entrenador de pase, primer técnico de demarcación.
       Gobierna SOLO la categoría PA de los jugadores de campo: los porteros
       quedan fuera porque su formación del pase ya pertenece a la rama de
       juego con los pies del entrenador de porteros (no se solapan oficios).
       El método general suma con la especialización elegible del jugador
       porque son trabajos distintos del mismo técnico — cobertura y
       profundidad — pero el conjunto queda capado en 1 antes del
       coeficiente ×0.3 (tope compartido documentado de la familia
       tecnicos-entreno). La misma clave ya compone por máximo en effectsOf.
       Perfiles reales leídos del motor, nunca inventados:
         · circulación: todos los centrocampistas;
         · distribución: defensas y pivotes (la salida larga nace ahí);
         · vertical: delanteros y mediapuntas (la distribución de ataque).
       Las ramas pueden solapar en pivote/mediapunta a propósito; el cap
       compartido impide que ese solape sea un exploit. La composición con
       preparador y cantera es multiplicativa FUERA del cap, exactamente
       como prepDimBoost: son trabajos distintos (cargas/formación general
       contra técnica específica). Y dos técnicos de categorías distintas
       jamás podrán apilarse sobre el mismo trabajo porque un jugador
       entrena UNA sola categoría por semana — el cap compartido de la
       familia queda así garantizado estructuralmente para F5.2-F5.5.
       La demarcación fina se lee de p.pf directamente: en el motor de hoy
       es la demarcación de origen del jugador y jamás se reescribe (la
       reconversión posicional solo cambia la gruesa p.pos). Jugadores sin
       evidencia fina no tienen pf — lectura honesta: solo cuenta la gruesa. */
    const paseMetodoFx = fxm.pase_metodo || 0;
    const paseBoostOf = (p, attr) => {
      if (attr !== 'PA' || !p || p.pos === 'POR') return 1;
      const fine = String(p.pf || '').toUpperCase();
      let fx = paseMetodoFx;
      if (p.pos === 'MED') fx += fxm.pase_circulacion || 0;
      if (p.pos === 'DEF' || fine === 'CDM' || fine === 'MCD') fx += fxm.pase_distribucion || 0;
      if (p.pos === 'DEL' || fine === 'CAM' || fine === 'MP') fx += fxm.pase_vertical || 0;
      return 1 + Math.min(fx, 1) * 0.3;
    };
    /* Empleados F5.2 — el entrenador de entradas, segundo técnico de
       demarcación, replicando exactamente el patrón del de pase. Gobierna
       SOLO la categoría EN de los jugadores de campo: los porteros quedan
       fuera porque la entrada no es oficio de portero (su uno contra uno
       pertenece al entrenador de porteros y su peso EN es testimonial).
       El método general suma con las especializaciones elegibles del
       jugador — cobertura y profundidad son trabajos distintos del mismo
       técnico — pero el conjunto queda capado en 1 antes del coeficiente
       ×0.3, el mismo tope compartido documentado de la familia
       tecnicos-entreno; la misma clave ya compone por máximo en effectsOf.
       Matriz de elegibilidad por perfil, diseñada con verdad futbolística
       del doc 05 §9 y leída del motor, nunca inventada:
         · posicional: TODA la zaga (grueso DEF) — la contención, el
           marcaje y las coberturas son oficio universal de la línea
           defensiva, de centrales, laterales y carrileros;
         · agresivo: centrales y pivotes (fino CB/DFC y CDM/MCD) — la
           entrada frontal/lateral y el duelo físico viven en la columna;
           los laterales van mucho menos al suelo y no reciben esta sesión;
         · anticipación: pivotes y mediocentros (fino CDM/MCD y CM/MC) —
           la lectura y la interceptación se entrenan en el medio
           defensivo; los centrales que salen al corte ya rinden por las
           otras dos ramas, así que ninguna pareja de especializaciones
           comparte matriz.
       Los solapes son deliberados y verdaderos — el central es zaguero y
       duelista, el pivote duelista y ladrón de líneas — y el cap los
       doma. Los delanteros no reciben especialización: su presión es otro
       oficio y el EN pesa 0.2 en su media; si el míster les pone a
       entrenar entradas les llega solo el método general, como a las
       mediapuntas. Un jugador entrena UNA sola categoría por semana, así
       que este técnico jamás compite con el de pase por el mismo trabajo:
       la garantía estructural del cap familiar, ya documentada en F5.1.
       La demarcación fina se lee de p.pf directo (la de origen, que la
       reconversión jamás reescribe) con tolerancia de alias legados —
       independencia total de la línea posicional fina sin commitear. */
    const entradasMetodoFx = fxm.entradas_metodo || 0;
    const entradasBoostOf = (p, attr) => {
      if (attr !== 'EN' || !p || p.pos === 'POR') return 1;
      const fine = String(p.pf || '').toUpperCase();
      const central = fine === 'CB' || fine === 'DFC';
      const pivote = fine === 'CDM' || fine === 'MCD';
      const medio = fine === 'CM' || fine === 'MC';
      let fx = entradasMetodoFx;
      if (p.pos === 'DEF') fx += fxm.entradas_posicional || 0;
      if (central || pivote) fx += fxm.entradas_agresivo || 0;
      if (pivote || medio) fx += fxm.entradas_anticipacion || 0;
      return 1 + Math.min(fx, 1) * 0.3;
    };
    /* Empleados F5.3 — el entrenador de remate, tercer técnico de
       demarcación, replicando exactamente el patrón del de pase y el de
       entradas. Gobierna SOLO la categoría FE de los jugadores de campo:
       los porteros quedan fuera porque el remate no es oficio de portero
       (FE pesa 0 en su media) y su única faceta técnica con el balón ya
       pertenece al entrenador de porteros. El método general suma con
       las especializaciones elegibles del jugador — cobertura y
       profundidad son trabajos distintos del mismo técnico — pero el
       conjunto queda capado en 1 antes del coeficiente ×0.3, el mismo
       tope compartido documentado de la familia tecnicos-entreno; la
       misma clave ya compone por máximo en effectsOf.
       Matriz de elegibilidad por perfil, diseñada con verdad futbolística
       del doc 05 §10 y leída del motor, nunca inventada:
         · cazador: TODA la delantera (grueso DEL) — la finalización
           dentro del área es el oficio universal del delantero: un toque,
           colocación, rebote. Como la contención de la zaga en F5.2;
         · aéreo: delanteros centro y centrales (fino ST/DC y CB/DFC) —
           el juego aéreo de ataque vive en el nueve de referencia y en
           los zagueros que suben al balón parado, la única vía real de
           gol de un central. Los extremos no son referencia aérea;
         · movimientos: extremos, segundos delanteros y mediapuntas
           (fino LW/RW/ED/EI, CF y CAM/MP) — el remate en movimiento:
           desmarque, carrera, ángulo cerrado y llegada desde segunda
           línea son el oficio del atacante móvil.
       Los solapes son deliberados y verdaderos — el nueve es cazador y
       referencia aérea, el extremo y el segundo delantero son cazadores
       y móviles — y el cap los doma. Los mediocentros de oficio
       posicional no reciben especialización: si el míster les pone a
       entrenar remate les llega solo el método general, como a los
       laterales. Un jugador entrena UNA sola categoría por semana, así
       que este técnico jamás compite con el de pase o el de entradas
       por el mismo trabajo: la garantía estructural del cap familiar,
       ya documentada en F5.1. La demarcación fina se lee de p.pf
       directo (la de origen, que la reconversión jamás reescribe) con
       tolerancia de alias legados — independencia total de la línea
       posicional fina sin commitear. */
    const remateMetodoFx = fxm.remate_metodo || 0;
    const remateBoostOf = (p, attr) => {
      if (attr !== 'FE' || !p || p.pos === 'POR') return 1;
      const fine = String(p.pf || '').toUpperCase();
      const nueve = fine === 'ST' || fine === 'DC';
      const central = fine === 'CB' || fine === 'DFC';
      const segundo = fine === 'CF';
      const extremo = fine === 'LW' || fine === 'RW' || fine === 'EI' || fine === 'ED';
      const mediapunta = fine === 'CAM' || fine === 'MP';
      let fx = remateMetodoFx;
      if (p.pos === 'DEL') fx += fxm.remate_cazador || 0;
      if (nueve || central) fx += fxm.remate_aereo || 0;
      if (segundo || extremo || mediapunta) fx += fxm.remate_movimientos || 0;
      return 1 + Math.min(fx, 1) * 0.3;
    };
    /* Empleados F5.4 — el entrenador de regate, cuarto técnico de
       demarcación, replicando exactamente el patrón del de pase, el de
       entradas y el de remate. Gobierna SOLO la categoría AG de los
       jugadores de campo: los porteros quedan fuera porque el regate no
       es oficio de portero (AG pesa 0.05 residual en su media y nadie
       entrena el regate de un guardameta) y su única faceta técnica con
       el balón ya pertenece al entrenador de porteros. El método general
       suma con las especializaciones elegibles del jugador — cobertura
       y profundidad son trabajos distintos del mismo técnico — pero el
       conjunto queda capado en 1 antes del coeficiente ×0.3, el mismo
       tope compartido documentado de la familia tecnicos-entreno; la
       misma clave ya compone por máximo en effectsOf.
       Matriz de elegibilidad por perfil, diseñada con verdad futbolística
       del doc 05 §11 y leída del motor, nunca inventada. NINGUNA especie
       es de línea gruesa — decisión documentada frente al precedente de
       los tres técnicos anteriores: el regate es el oficio más
       posicional de todos (el regate del extremo y el del pivote son
       casi deportes distintos) y sin evidencia fina no hay
       especialización, solo el método general:
         · desequilibrante: extremos y segundos delanteros (fino
           LW/RW/ED/EI y CF) — el uno contra uno con el defensor delante
           y campo por delante es el oficio compartido de la banda y de
           la segunda punta: «el desequilibrante» del fútbol clásico ES
           el extremo o el segundo delantero. El mediapunta y el nueve
           desequilibran de otra manera (en corto, en la zona densa);
         · conductor: mediocentros, interiores y pivotes (fino CM/MC,
           RM/MD/LM/MI y CDM/MCD) — la conducción por dentro, la
           protección y la salida de presión son el oficio del medio que
           recibe de la defensa. La verdad menos intuitiva de la matriz:
           la salida de presión del pivote es REGATE — control orientado
           y giro —, no pase. El mediapunta no conduce desde atrás:
           recibe ya entre líneas;
         · reducidos: mediapuntas, segundos delanteros y delanteros
           centro (fino CAM/MP, CF y ST/DC) — el regate corto del que
           recibe en la zona más densa del campo: entre líneas o dentro
           del área con la espalda a la portería.
       El segundo delantero es el ÚNICO perfil con dos especies — solape
       deliberado y verdadero: es el único atacante cuya posición exige
       el uno contra uno en campo abierto Y el regate corto entre
       líneas — y el cap compartido lo doma. La zaga no recibe
       especialización: el regate del central es salida de balón del
       entrenador de pase, no oficio de desborde — contraste documentado
       con la vía aérea del remate, que sí cruzaba la línea defensiva.
       Un jugador entrena UNA sola categoría por semana, así que este
       técnico jamás compite con el de pase, el de entradas o el de
       remate por el mismo trabajo: la garantía estructural del cap
       familiar, ya documentada en F5.1. La demarcación fina se lee de
       p.pf directo (la de origen, que la reconversión jamás reescribe)
       con tolerancia de alias legados — independencia total de la línea
       posicional fina sin commitear. */
    const regateMetodoFx = fxm.regate_metodo || 0;
    const regateBoostOf = (p, attr) => {
      if (attr !== 'AG' || !p || p.pos === 'POR') return 1;
      const fine = String(p.pf || '').toUpperCase();
      const extremo = fine === 'LW' || fine === 'RW' || fine === 'EI' || fine === 'ED';
      const segundo = fine === 'CF';
      const medio = fine === 'CM' || fine === 'MC';
      const interior = fine === 'RM' || fine === 'LM' || fine === 'MD' || fine === 'MI';
      const pivote = fine === 'CDM' || fine === 'MCD';
      const mediapunta = fine === 'CAM' || fine === 'MP';
      const nueve = fine === 'ST' || fine === 'DC';
      let fx = regateMetodoFx;
      if (extremo || segundo) fx += fxm.regate_desequilibrante || 0;
      if (medio || interior || pivote) fx += fxm.regate_conductor || 0;
      if (mediapunta || segundo || nueve) fx += fxm.regate_reducidos || 0;
      return 1 + Math.min(fx, 1) * 0.3;
    };
    /* Empleados F5.5 — el entrenador de tiro, quinto y último técnico
       de demarcación, replicando exactamente el patrón de los cuatro
       anteriores. Gobierna SOLO la categoría TI de los jugadores de
       campo: los porteros quedan fuera por decisión documentada — el
       tiro no es oficio de portero (TI pesa 0.1 residual en su media,
       el doble que el AG del regate pero residual igualmente: la
       inversa de la derivación reparte restos — y nadie entrena el
       disparo de un guardameta), el propio motor prefiere jugadores de
       campo para los penaltis y su faceta de balón parado (el saque
       de puerta) pertenece al juego con los pies del entrenador de
       porteros. El caso extremo del portero lanzador queda
       deliberadamente sin servir: ningún club emplea un entrenador de
       tiro para su guardameta. El método general suma con las
       especializaciones elegibles del jugador — cobertura y profundidad
       son trabajos distintos del mismo técnico — pero el conjunto
       queda capado en 1 antes del coeficiente ×0.3, el mismo tope
       compartido documentado de la familia tecnicos-entreno; la misma
       clave ya compone por máximo en effectsOf.
       Matriz de elegibilidad por perfil, diseñada con verdad
       futbolística del doc 05 §12 y leída del motor, nunca inventada.
       NINGUNA especie posicional es de línea gruesa — mismo criterio
       que el regate: el tiro lejano y la colocación son oficios
       posicionales y sin evidencia fina no hay especialización, solo
       el método general:
         · lejana: mediocentros, interiores y mediapuntas (fino CM/MC,
           RM/MD/LM/MI y CAM/MP) — el disparo desde fuera del área es
           el oficio del que llega a la frontal o recibe entre líneas
           con el portero lejos. El pivote queda fuera: sujetar la
           posición es su trabajo y su disparo es ocasional, no oficio;
         · precision: extremos, segundos delanteros y delanteros centro
           (fino LW/RW/EI/ED, CF y ST/DC) — la colocación buscando la
           escuadra es el oficio universal del delantero con evidencia
           fina: las tres demarcaciones de ataque la ejercen dentro y
           alrededor del área;
         · parado: los lanzadores que el míster DESIGNA de verdad en
           las listas de tiro directo (pen/fkd/fki de tactics.takers —
           los córneres fuera: el córner es un centro, oficio del
           pase, no del tiro). LA RESOLUCIÓN HONESTA DE LA DEUDA DEL
           BALÓN PARADO, investigada en el motor antes de escribir una
           línea: las faltas directas NO existen en la simulación de
           partidos (no hay evento de falta ni de córner — las listas
           fkd/fki/cki/ckd se configuran pero ningún suceso las
           consume), pero los PENALTIS sí existen y los decide la
           puntería TI real del lanzador (la tanda de las eliminatorias
           convierte con 0.55+TI×0.0032) — y el penalti ES balón
           parado. La especie se queda con esa verdad acotada: el
           entrenamiento acelerado es real en todos los casos (el TI
           alimenta la media como toda categoría) y para el lanzador
           de penaltis la cadena llega mecánicamente a las
           eliminatorias; la narrativa jamás promete goles de falta
           que el motor no simula. La lista ordenada de takersInXI NO
           es evidencia — completa con todo el once por puntería:
           usarla haría la especie universal, es decir fingida —; solo
           cuenta la designación explícita del míster, leída en vivo
           cada semana: el entrenador de balón parado trabaja con los
           lanzadores reales del equipo, que es exactamente su oficio.
       Las dos especies posicionales son disjuntas por línea (medio
       contra delantera, a diferencia del solape interno del regate):
       el solape verdadero de esta matriz es el lanzador designado,
       que cruza las dos líneas — el mediapunta o el delantero que
       lanza las faltas compone su especie posicional con la del balón
       parado — y el cap compartido lo doma. La zaga no recibe
       especialización: el tiro del central es ocasional y su gol de
       verdad a balón parado es de cabeza — la vía aérea del entrenador
       de remate, contraste documentado. Un jugador entrena UNA sola
       categoría por semana, así que este técnico jamás compite con
       los otros cuatro por el mismo trabajo: la garantía estructural
       del cap familiar, ya documentada en F5.1. La demarcación fina
       se lee de p.pf directo (la de origen, que la reconversión jamás
       reescribe) con tolerancia de alias legados — independencia total
       de la línea posicional fina sin commitear. */
    const tiroMetodoFx = fxm.tiro_metodo || 0;
    const tiroBoostOf = (p, attr) => {
      if (attr !== 'TI' || !p || p.pos === 'POR') return 1;
      const fine = String(p.pf || '').toUpperCase();
      const medio = fine === 'CM' || fine === 'MC';
      const interior = fine === 'RM' || fine === 'LM' || fine === 'MD' || fine === 'MI';
      const mediapunta = fine === 'CAM' || fine === 'MP';
      const extremo = fine === 'LW' || fine === 'RW' || fine === 'EI' || fine === 'ED';
      const segundo = fine === 'CF';
      const nueve = fine === 'ST' || fine === 'DC';
      const tk = (S.tactics && S.tactics.takers) || {};
      const pid = String(p.id);
      const lanzador = ['pen', 'fkd', 'fki'].some(kind => (tk[kind] || []).some(id => String(id) === pid));
      let fx = tiroMetodoFx;
      if (medio || interior || mediapunta) fx += fxm.tiro_lejana || 0;
      if (extremo || segundo || nueve) fx += fxm.tiro_precision || 0;
      if (lanzador) fx += fxm.tiro_parado || 0;
      return 1 + Math.min(fx, 1) * 0.3;
    };
    Object.keys(S.positionTraining || {}).forEach(id => {
      const item = S.positionTraining[id];
      const p = player(id);
      if (!p || !item || item.complete || p.injured || item.paused) return;
      const age = p.age == null ? 24 : p.age;
      const ageMul = age <= 18 ? 1.6 : age <= 21 ? 1.3 : age <= 24 ? 1 : age <= 27 ? 0.7 : age <= 30 ? 0.45 : 0.25;
      const evidenceMul = item.evidence === 'primary' ? 1.25 : item.evidence === 'secondary' ? 1 : 0.75;
      item.pts = Math.min(100, (Number(item.pts) || 0)
        + 10 * ageMul * prep * evidenceMul * (age < 21 ? filialBoostPos : 1) * rand(0.85, 1.15));
      if (item.pts < 100) return;
      item.complete = true;
      /* Al ascender una demarcación a principal, la que ocupaba el puesto
         pasa a ser secundaria registrada (pf2) — evidencia real que queda.
         El histórico (p.pf) nunca se toca: es su demarcación de origen. */
      const prevFine = normalizePositionFine(item.primaryFine);
      const newFine = normalizePositionFine(item.targetFine);
      item.primary = item.target;
      if (item.fineTarget) item.primaryFine = item.targetFine;
      p.pos = item.target;
      if (item.fineTarget) {
        if (!Array.isArray(p.pf2)) p.pf2 = [];
        p.pf2 = p.pf2.filter(code => normalizePositionFine(code) !== newFine);
        if (prevFine && prevFine !== newFine
          && !p.pf2.some(code => normalizePositionFine(code) === prevFine)) {
          p.pf2.unshift(prevFine);
        }
      }
      const positionName = item.fineTarget
        ? (POSITION_FINE[item.targetFine]?.label || item.targetFine)
        : item.target === 'DEF' ? 'defensa' : item.target === 'MED' ? 'centrocampo' : 'delantera';
      const key = '{p} ya domina su nueva demarcación: {pos} pasa a ser su posición principal.';
      const params = { p: p.name, pos: positionName };
      addNews(key, params, 'Entrenamiento');
      feed('preparador', key, params, 'info', { open: 'entrenamiento' });
    });
    Object.keys(S.training).forEach(id => {
      const tr = S.training[id];
      const p = player(id);
      if (!p || !tr) return;
      if (p.injured) return; // la baja no entrena
      if (tr.cat === 'EF') {
        p.form = clamp(p.form + 4, 55, 100);
        return;
      }
      const w = TRAIN_W[p.pos] || TRAIN_W.MED;
      const attr = tr.cat === 'GEN' ? weakestTrainable(p, w) : tr.cat;
      if (!attr) return;
      const prm = ensureParams(p);
      const cur = prm[attr];
      if (cur == null || cur >= 97) return;
      const dim = cur >= 90 ? 0.4 : cur >= 85 ? 0.6 : cur >= 80 ? 0.8 : 1;
      const age = p.age == null ? 24 : p.age;
      const ageMul = age <= 18 ? 1.6 : age <= 21 ? 1.3 : age <= 24 ? 1 : age <= 27 ? 0.7 : age <= 30 ? 0.45 : 0.25;
      /* F3.4: la profundidad del árbol del entrenador de porteros. El método
         acelera TODA la formación del portero y la especialización suma en
         su dimensión — portero_po cuando trabaja PO, portero_pies cuando
         trabaja PA — en composición aditiva acotada por el tope combinado
         documentado del consumidor (1.2) antes del coeficiente histórico
         ×0.35, que no se mueve. Con fx 0 el cálculo es exactamente el de
         antes (el máximo legado nunca llega al tope: ≤0.99). */
      const porteroEspFx = p.pos === 'POR' ? (attr === 'PO' ? (fxm.portero_po || 0) : attr === 'PA' ? (fxm.portero_pies || 0) : 0) : 0;
      const porteroBoost = p.pos === 'POR' ? 1 + Math.min(porteroMetodoFx + porteroEspFx, 1.2) * 0.35 : 1;
      tr.pts = (tr.pts || 0) + 12 * ageMul * prep * dim * (p.age != null && p.age < 21 ? filialBoostAttr(attr) : 1) * porteroBoost * prepDimBoost(attr) * paseBoostOf(p, attr) * entradasBoostOf(p, attr) * remateBoostOf(p, attr) * regateBoostOf(p, attr) * tiroBoostOf(p, attr) * rand(0.8, 1.2);
      if (tr.pts < 100) return;
      tr.pts -= 100;
      prm[attr] = clamp(cur + 1, 1, 97);
      tr.mp = (tr.mp || 0) + (w[attr] || 0);
      if (tr.mp < 3) return;
      tr.mp -= 3;
      /* El techo de la media es el potencial cuando se conoce (perlas del
         filial); sin dato, el propio ritmo lento es el freno. */
      const techo = p.potential ? Math.max(p.med, Math.min(99, p.potential)) : 99;
      if (p.med >= techo) return;
      p.med += 1;
      prm.CA = Math.max(prm.CA || 0, clamp(p.med - 1, 1, 99));
      const key = '{p} da un paso adelante: el trabajo específico de los entrenamientos empieza a notarse en su nivel.';
      addNews(key, { p: p.name }, 'Entrenamiento');
      feed('preparador', key, { p: p.name }, 'info', { open: 'entrenamiento' });
    });
  }

  /* Los guardados anteriores no conocen el entrenamiento: se crea vacío sin
     invalidar la partida (patrón normalize como squad18/tactics). */
  function normalizeTraining() {
    if (!S.training || typeof S.training !== 'object') { S.training = {}; return; }
    Object.keys(S.training).forEach(id => {
      const tr = S.training[id];
      if (!player(id) || !tr || !TRAIN_CATS.includes(tr.cat)) delete S.training[id];
    });
  }

  /* ---------- contratos: salario por jugador ----------
     Hasta la tanda de SEGUROS la nómina era un bulto plano: D.baseWages por
     jornada más 4 por cada fichaje, sin relación con quién vestía la
     camiseta. Ahora cada jugador tiene CONTRATO propio en `p.wage`
     (millones/semana internos, un decimal), fijado en el momento de firmar
     y congelado mientras dure — entrenar y subir la media NO renegocia:
     los contratos no se revisan solos, como en la vida real.
     MERCADO UNIVERSAL: el sueldo lo fijan la calidad y la edad con la misma
     curva en todo el mercado — no se reparte el baseWages del club entre la
     plantilla, porque ese reparto inflaba los sueldos de las plantillas
     cortas hasta el absurdo (un mediocentro de media 74 en un equipo con 11
     fichas llegaba a costar más que Figo; verificado calibrando con los
     packs reales). La curva es exponencial suave en la media con factor de
     edad (el juvenil cobra su primer contrato; el veterano baja):
       wage = max(0.3, 0.58 · e^((med−60)/12) · fedad)   [redondeo a 0.1]
     Calibración con La Liga 2000/01: la plantilla del Real Madrid suma
     64,6/sem frente a los 67 del baseWages viejo (deriva <4%: la economía
     de arranque apenas cambia); Figo 6,0 · Raúl 3,3 · Casillas 2,1 · Pavón
     1,1 · Illgner 0,5. Equipos humildes pagan menos en absoluto porque sus
     plantillas son peor pagadas de verdad — el baseWages viejo los
     sobrecargaba con un plano que no miraba a nadie.
     La factura semanal (weeklyWages) pasa a ser la SUMA REAL de contratos
     más el cuerpo técnico; el +4 plano por fichaje desaparece porque cada
     fichaje ya trae su contrato. Migración sin subir VERSION: los guardados
     viejos reciben contratos derivados de su media/edad actual en
     normalizeWages (su media pudo crecer entrenando — deriva documentada
     y acotada). */
  const wageAgeFactor = age => age == null ? 1 : age < 21 ? 0.75 : age < 24 ? 0.9 : age < 31 ? 1 : age < 33 ? 0.95 : 0.85;
  function marketWage(med, age) {
    const w = 0.58 * Math.exp((clamp(med || 65, 40, 99) - 60) / 12) * wageAgeFactor(age);
    return Math.max(0.3, Math.round(w * 10) / 10);
  }
  /* El contrato persistido manda; el mercado solo se consulta si la ficha
     viene sin él (fichaje viejo migrado a medias). */
  const wageOf = p => (p && typeof p.wage === 'number' && isFinite(p.wage) && p.wage > 0) ? p.wage : marketWage(p ? p.med : 65, p ? p.age : null);

  /* Migración sin subir VERSION: todo jugador sin contrato válido firma el
     suyo con la curva de mercado sobre su media/edad actuales. */
  function normalizeWages() {
    S.squad.forEach(p => {
      if (!(typeof p.wage === 'number' && isFinite(p.wage) && p.wage > 0)) p.wage = marketWage(p.med, p.age);
    });
  }

  /* ---------- contratos de años (slice 9) ----------
     `p.contractEnd` es el AÑO de fin del contrato (junio de ese año) —
     absoluto, no una cuenta atrás: el tiempo pasa solo al cambiar la
     temporada. La duración la fija la gramática compartida de
     PCF.evolution.contracts (bandas por media/edad/potencial,
     determinista por identidad). La firma de un fichaje/promoción usa la
     misma regla que el arranque: el mercado no tiene otra. */
  function contractEndFor(med, age, pot, seed) {
    const CTR = window.PCF && PCF.evolution && PCF.evolution.contracts;
    const y0 = parseInt(D.season, 10) || 2000;
    if (!CTR) return y0 + 2;
    return y0 + CTR.yearsFor(med, age, pot, seed);
  }
  /* La semilla de identidad del jugador runtime: qid si lo lleva dentro
     del id, si no el nombre crudo (único en el mundo por la unicidad). */
  function contractSeedOf(p) {
    const s = String(p.id || '');
    const m = /-[py]\d+$/.test(s) ? null : /Q\d+/.exec(s);
    return (m && m[0]) || String(p.raw || p.name || p.id || 'x').toLowerCase();
  }
  /* La duración firmada acompaña al año de fin (pareja QUEDAN/TOTAL de la
     plantilla PCF5 — se bifurcan al avanzar la carrera): se sella en el
     momento de la firma como fin − año de la temporada en curso. */
  function contractSeal(p) {
    const y0 = parseInt(D.season, 10) || 2000;
    p.contractTotal = Math.max(1, (typeof p.contractEnd === 'number' && isFinite(p.contractEnd) ? p.contractEnd : y0) - y0);
  }

  /* Migración sin subir VERSION: los legados sin año de fin firman «hoy»
     entero con las bandas — nunca expira en el verano de la migración,
     no se inventa pasado. Idempotente: solo rellena huecos. */
  function normalizeContracts() {
    if (!(window.PCF && PCF.evolution && PCF.evolution.contracts)) return;
    S.squad.forEach(p => {
      /* El cedido entrante (slice 17) NO firma contrato con el club: está
         de paso una temporada y la gramática contractual no lo mira —
         sin esta guarda la normalización le inventaría un contrato que no
         existe en el mundo. */
      if (p.loanFrom) return;
      if (!(typeof p.contractEnd === 'number' && isFinite(p.contractEnd) && p.contractEnd > 0)) {
        p.contractEnd = contractEndFor(p.med, p.age, p.potential || p.med, contractSeedOf(p));
      }
      /* Los contratos de carreras anteriores al sello quedan con el
         restante como total aproximado (el año de firma no se guardaba):
         la pareja n/n es la apariencia honesta de toda primera temporada. */
      if (!(typeof p.contractTotal === 'number' && isFinite(p.contractTotal) && p.contractTotal > 0)) {
        contractSeal(p);
      }
    });
  }

  /* ---------- renovación como decisión del jugador (slice 14) ----------
     Un contrato es renovable durante su último año: en la temporada
     YYYY/YYYY+1 expira en el junio de YYYY+1, que es exactamente el
     targetYear de la transición. La semilla tiene que ser la misma que
     verá el verano en la forma de pack (qid o nombre CRUDO con su
     capitalización — no la clave estable en minúsculas de la continuidad),
     o la vista previa mentiría en los sintéticos sin qid. */
  function contractTargetYear() {
    return (parseInt(D.season, 10) || 2000) + 1;
  }
  function contractPackSeedOf(p) {
    const s = String((p && p.id) || '');
    const m = /-[py]\d+$/.test(s) ? null : /Q\d+/.exec(s);
    return (m && m[0]) || String((p && (p.raw || p.name)) || (p && p.id) || 'x');
  }
  /* ---------- reputación derivada del club (slice 15) ----------
     Cero estado nuevo: se deriva en el momento de consumirse de la
     plantilla viva (strengthOfSquad admite la forma runtime desde este
     mismo slice) + la memoria de career que ya cruza el save/load, con
     la pos_prev real del pack como única memoria del arranque T0. El
     discriminador de legados es el propio transporte: los payloads
     anteriores al slice no traen posPrev y las carreras sin career
     degradan a reputación = plantilla, exactamente lo documentado. */
  function reputationInfo() {
    const REP = window.PCF && PCF.evolution && PCF.evolution.reputation;
    const EVP = window.PCF && PCF.evolution && PCF.evolution.pack;
    if (!REP || !EVP || !S) return { rep: 60, S: 60, rhist: null, bonus: 0, memory: false };
    const strength = EVP.strengthOfSquad(S.squad);
    return REP.compute({ strength, career: S.career, pp: D.posPrev, div: D.div || 1 });
  }

  /* ---------- escala comercial creciente (slice 23) ----------
     El canal estructural que faltaba: patrocinio y merchandising — la
     medición lo encontró en CERO absoluto mientras la estructura es
     plana en la fuerza (de str 55 a str 85 los ingresos solo crecen un
     33%: el canal que en la realidad separa al grande del modesto en
     órdenes de magnitud es exactamente este). Derivación pura en vivo,
     cero estado nuevo: la reputación del slice 15 ya captura la
     trayectoria con su inercia (memoria halflife 2.5 — el grande
     descendido no se desploma en el verano, el campeón nuevo tarda ~3
     temporadas en madurar, el hundimiento sostenido sí mata la marca)
     y el término de estrellas es la explosión de camisetas que la
     medida deportiva no ve (el fichaje galáctico mueve strengthOfSquad
     solo +2 — medido en mide-comercial.mjs). SIN factor de división
     por decisión cerrada: la televisión es dinero de la élite y se
     desploma ×0.25 en Segunda (slice 7); la marca es inercial — cae
     solo por la devaluación de la memoria (DELTA2) y el declive de la
     plantilla, la textura Atlético medida en la era (la escala
     comercial sostiene la estructura cuando la televisión ya se fue).
     La viveza intra-temporada es el merchandising honesto: el crack
     fichado en invierno sube el canal la misma semana. Calibración
     cerrada por el bloque F de la medición (extremo conservador de la
     ventana honesta 5-15/jornada): Deportivo campeón 11/jornada contra
     Numancia 1 — el modesto vive de la tele, no de la tienda. */
  function commercialRound() {
    const rep = reputationInfo().rep;
    let n85 = 0, n88 = 0;
    S.squad.forEach(p => {
      if ((p.med || 0) >= 85) n85++;
      if ((p.med || 0) >= 88) n88++;
    });
    return Math.max(1, Math.round((rep - 50) * 0.30 + n85 * 0.8 + n88 * 0.8 + intlAppeal()));
  }

  function renewalInfo(id) {
    const p = player(id);
    if (!p) return null;
    const targetYear = contractTargetYear();
    const end = (typeof p.contractEnd === 'number' && isFinite(p.contractEnd)) ? p.contractEnd : null;
    const out = {
      targetYear,
      contractEnd: end,
      lastYear: end === targetYear,
      refused: p.contractRefusal === targetYear,
      renewable: false,
    };
    const CTR = window.PCF && PCF.evolution && PCF.evolution.contracts;
    if (!out.lastYear || out.refused || !CTR) return out;
    const seed = contractPackSeedOf(p);
    const years = CTR.yearsFor(p.med, p.age, p.potential || p.med, seed + '|rnw|' + targetYear);
    /* Negociación de la renovación por el cuerpo técnico (F3.1 del árbol de
       empleados): el efecto condiciones_renovacion del secretario recorta el
       sueldo firmado hasta un −4% en el mejor caso — el mismo techo de
       familia que los fichajes (capGroup renovaciones-sueldo, el consumidor es
       quien fija el límite y no se mueve por mucho nodos que lo alimenten).
       Solo la vía manual del slice 14: la renovación pasiva del verano es la
       política institucional del club y re-deriva a mercado sin negociador
       (packboot) — quien quiera el margen de su secretario renueva en
       temporada con él en la mesa. Como todo efecto de empleados, muere con
       el profesional: se lee en vivo en cada consulta. */
    const fxRenov = staffFx('condiciones_renovacion');
    const wage = fxRenov
      ? Math.max(0.3, Math.round(marketWage(p.med, p.age) * (1 - fxRenov * 0.04) * 10) / 10)
      : marketWage(p.med, p.age);
    /* Modulación por reputación (slice 15): el crack en club pequeño se
       quiere ir, el corriente en club grande se quiere quedar. El factor
       viaja en la vista — la UI no lo muestra (la respuesta del jugador
       es incertidumbre hasta confirmar, como en el slice 14) pero la
       gramática exacta queda verificable desde el harness. */
    const REP = window.PCF && PCF.evolution && PCF.evolution.reputation;
    const factor = REP ? REP.renewalFactor(p.med, reputationInfo().rep) : 1;
    return {
      ...out,
      renewable: true,
      seed,
      years,
      contractEndNew: targetYear + years,
      wage,
      delta: Math.round((wage - wageOf(p)) * 10) / 10,
      factor: Math.round(factor * 1000) / 1000,
    };
  }
  /* Confirmar la oferta visible: primero habla el jugador (tirada
     determinista independiente del verano) y solo si acepta se firma en
     vivo — el sueldo nuevo entra en la nómina desde esta misma semana. */
  function renewPlayer(id, promiseRole) {
    const p = player(id);
    const info = renewalInfo(id);
    const CTR = window.PCF && PCF.evolution && PCF.evolution.contracts;
    if (!p || !info || !info.renewable || !CTR) return false;
    /* F2-4: la confianza perdida cierra la mesa antes que la tirada —
       por debajo de trustRenew el jugador ya no firma con este mánager. */
    if (trustOf(p) < (VCFG().trustRenew ?? 35)) {
      p.contractRefusal = info.targetYear;
      const key = '{name} no quiere renovar: ya no confía en el proyecto.';
      addNews(key, { name: p.name }, 'Club');
      feed('director', key, { name: p.name }, 'warn', { open: 'plantilla', arg: id });
      return 'refused';
    }
    if (CTR.rejectsRenewal(info.seed, info.targetYear, p.age, info.factor)) {
      p.contractRefusal = info.targetYear;
      const key = '{name} no quiere renovar: se marchará libre al terminar contrato.';
      addNews(key, { name: p.name }, 'Club');
      feed('director', key, { name: p.name }, 'warn', { open: 'plantilla', arg: id });
      return 'refused';
    }
    /* La promesa de rol es moneda de renovación (regla 1): a cambio del
       sitio garantizado el jugador firma por menos — el descuento se
       aplica sobre la ficha ya negociada por el secretario. */
    const disc = (VCFG().promDisc || {})[promiseRole] ?? 0;
    p.contractEnd = info.contractEndNew;
    contractSeal(p);
    p.wage = Math.max(0.3, Math.round(info.wage * (1 - disc) * 10) / 10);
    delete p.contractRefusal;
    if (disc) promiseOffer(id, promiseRole);
    addNews('{name} renueva su contrato con el club hasta {y}.', { name: p.name, y: p.contractEnd }, 'Club');
    return true;
  }

  /* ---------- cesiones del usuario (slice 16) ----------
     La pieza 2 del diseño de cesiones (ENTRE-TEMPORADAS §6): la vía de
     minutos para las perlas que no caben. La ventana comparece AL CERRAR
     la temporada (copas incluidas — el share de minutos ya es final) en
     la vista de directiva; el destino es externo-abstracto con nombre
     (la bolsa real de Segunda del payload) y la cesión dura UNA
     temporada. Reglas cerradas del diseño reconciliado:
     · candidato: ≤23 años, share pj/jornadas < 0.30 (las bandas −1/−2
       de la escalera del slice 12 — el que objetivamente no juega),
       contractEnd ≥ contractTargetYear()+2 (el contrato sigue vivo con
       margen cuando vuelva: el jugador en último año NO es cedible —
       primero se renueva con la superficie del slice 14, luego se cede);
     · máximo 2 ofertas por verano, ordenadas por potencial;
     · un destino determinista por jugador de la bolsa de la división
       de plata — estrictamente más débil que el club del usuario y con
       encaje para JUGAR (repDest ≤ med+3, la lectura espejo del slice
       13). Con el usuario en Segunda la bolsa es su propia división
       menos él (slice 20): el escalón intra-división solo existe para
       el grande descendido — la textura real medida del Atlético en
       sus años de plata— y el club establecido no tiene destinos
       honestos (su flujo real va a categorías sin modelar);
     · el cedido también decide (slice 15): tirada |loan-dec| contra
       REP.loanPct(repDest) — los minutos dominan, la calidad del
       destino modula. Una respuesta por jugador y temporada. */
  function loanKeyOf(p) {
    const s = String((p && p.id) || '');
    const m = /-[py]\d+$/.test(s) ? null : /Q\d+/.exec(s);
    return (m && m[0]) ? 'q:' + m[0] : 'n:' + String((p && (p.raw || p.name)) || '').toLowerCase();
  }
  function loanSeedOf(p) { return contractPackSeedOf(p); }
  /* La bolsa válida para un jugador concreto: la misma para todos salvo
     el encaje por media. El pool se ordena por id para que el índice del
     hash sea estable contra cualquier reorden accidental del payload.
     Con el usuario en Primera la bolsa es la división de plata (la otra
     — externa y abstracta para él). Con el usuario en Segunda es su
     PROPIA división menos él (slice 20 — medición y diseño en
     ENTRE-TEMPORADAS §6): el escalón intra-división solo existe para el
     club claramente más fuerte que la plata, exactamente el que la
     realidad dice que cede estando abajo (el Atlético de los años de
     Segunda); el club establecido no tiene destinos honestos porque su
     flujo real va a categorías sin modelar (el 86% medido) y aquí no se
     inventan clubes. La abstracción externa del destino es la misma
     aceptada en el diseño del slice 16 — la cesión intra-liga visible
     es la v2 documentada. */
  function loanPoolFor(p, userStr) {
    const bag = Number(D.div || 1) === 1
      ? (Array.isArray(D.segundaTeams) ? D.segundaTeams : [])
      : (Array.isArray(D.teams) ? D.teams.filter(tm => tm && tm.id !== U) : []);
    return bag
      .filter(tm => tm && typeof tm.strength === 'number' && tm.strength < userStr && tm.strength <= (p.med || 65) + 3)
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  }
  function loanDestFor(p, pool, seasonYear) {
    if (!pool.length) return null;
    const h = window.PCF && PCF.evolution ? PCF.evolution.hash : null;
    const hv = h ? h(loanSeedOf(p) + '|loandest|' + seasonYear) : 0;
    return pool[hv % pool.length];
  }
  /* Las ofertas vivas de la ventana. Solo comparecen con la temporada
     terminada de verdad (L.over — copas incluidas) porque el share de
     minutos es la señal y no es final antes. Cada entrada lleva el
     estado de la decisión: pendiente, aceptada o negada por el jugador. */
  function loanOffers() {
    if (!S || !Array.isArray(S.squad) || !(S.ev >= EVENTS.length)) return [];
    if (!Array.isArray(S.loanOut)) S.loanOut = [];
    if (!Array.isArray(S.loanRefused)) S.loanRefused = [];
    const jornadas = Math.max(1, (S.results || []).length);
    const targetYear = contractTargetYear();
    const seasonYear = parseInt(D.season, 10) || 2000;
    const EVP = window.PCF && PCF.evolution && PCF.evolution.pack;
    const userStr = EVP ? EVP.strengthOfSquad(S.squad) : 60;
    const out = [];
    S.squad.forEach(p => {
      if (!p || p.age == null || p.age > 23) return;
      const share = (statsOf(p.id).pj || 0) / jornadas;
      if (share >= 0.30) return;
      const end = (typeof p.contractEnd === 'number' && isFinite(p.contractEnd)) ? p.contractEnd : null;
      if (end == null || end < targetYear + 2) return;   // último año o sin margen: no cedible
      const key = loanKeyOf(p);
      const pool = loanPoolFor(p, userStr);
      if (!pool.length) return;
      const dest = loanDestFor(p, pool, seasonYear);
      if (!dest) return;
      /* La opción de compra saliente (slice 24 — diseño cerrado en
         ENTRE-TEMPORADAS §6, espejo exacto de la entrante del slice 21):
         la mitad de las ofertas por puerta hash de identidad+año de la
         cesión con semilla propia |copts| transporta el precio
         preacordado congelado — marketPriceFlat a la media de HOY, la
         gramática plana de la casa consumida de la capa económica sin
         duplicarla. La cláusula comparece en la superficie ANTES de
         aceptar: la protección contra la herida pasiva es la decisión
         informada — aceptar es firmar la cláusula a sabiendas. Sin
         opción en la oferta no hay compra en v1: la cesión seca es la
         mitad de la textura (el destino que no negocia salida existe). */
      const EVH = window.PCF && PCF.evolution && typeof PCF.evolution.hash === 'function' ? PCF.evolution.hash : null;
      const MPF = window.PCF && PCF.packboot && typeof PCF.packboot.marketPriceFlat === 'function' ? PCF.packboot.marketPriceFlat : null;
      const seed = loanSeedOf(p);
      const conOpt = EVH && MPF && EVH(seed + '|copts|' + targetYear) % 100 < 50;
      out.push({
        id: p.id, key, name: p.name, pos: p.pos, med: p.med, age: p.age,
        pot: p.potential || p.med, share,
        destId: dest.id, destName: dest.name, destStr: dest.strength,
        ...(conOpt ? { optPrice: MPF(p.med, seed) } : {}),
        accepted: S.loanOut.some(x => x.key === key),
        refused: S.loanRefused.includes(key),
      });
    });
    /* Máximo 2 ofertas por verano, ordenadas por potencial — el juego
       enseña la solución al estancamiento sin ahogar en ruido. Los
       aceptados comparecen aunque se salgan del corte (su decisión ya
       es verdad persistida). */
    const aceptadas = out.filter(o => o.accepted);
    const resto = out.filter(o => !o.accepted)
      .sort((a, b) => (b.pot - a.pot) || (b.med - a.med) || String(a.name).localeCompare(String(b.name)));
    return aceptadas.concat(resto.slice(0, Math.max(0, 2 - aceptadas.length)));
  }
  /* Aceptar o deshacer la cesión — toggle reversible mientras la ventana
     está abierta (nada ha pasado todavía: el jugador sigue en la
     plantilla hasta la transición). Al aceptar habla el jugador: tirada
     determinista contra la gramática viva. Devuelve true|'refused'|false
     como sign()/renewPlayer para que la UI narra lo que pasó. */
  function loanToggle(id) {
    if (!Array.isArray(S.loanOut)) S.loanOut = [];
    if (!Array.isArray(S.loanRefused)) S.loanRefused = [];
    const offer = loanOffers().find(o => o.id === id);
    if (!offer) return false;
    if (offer.accepted) {
      S.loanOut = S.loanOut.filter(x => x.key !== offer.key);
      return true;
    }
    if (offer.refused) return 'refused';
    const REP = window.PCF && PCF.evolution && PCF.evolution.reputation;
    if (REP) {
      const seasonYear = parseInt(D.season, 10) || 2000;
      const p = player(id);
      const roll = REP.loanRoll(loanSeedOf(p), seasonYear);
      const pct = REP.loanPct(offer.destStr);
      if (roll >= pct) {
        S.loanRefused.push(offer.key);
        const key = '{name} no quiere salir cedido: prefiere quedarse a pelear por un puesto en el primer equipo.';
        addNews(key, { name: offer.name }, 'Club');
        feed('director', key, { name: offer.name }, 'warn', { open: 'decisiones', arg: offer.id });
        return 'refused';
      }
    }
    S.loanOut.push({
      key: offer.key, name: offer.name,
      to: offer.destId, toName: offer.destName, toStr: offer.destStr,
      year: contractTargetYear(),
      /* La cláusula firmada (slice 24): el precio preacordado congelado
         viaja en la decisión persistida — cero estado paralelo, la
         verdad única dentro del save, misma disciplina que la marca
         loanOpt de la entrante. */
      ...(typeof offer.optPrice === 'number' && isFinite(offer.optPrice) && offer.optPrice > 0 ? { loanOpt: offer.optPrice } : {}),
    });
    signLogAdd('out', 'cesion', { name: offer.name, club: offer.destName, n: 0 });
    const key = '{name} saldrá cedido al {club} al final de la temporada en busca de los minutos que no tenía aquí.';
    addNews(key, { name: offer.name, club: offer.destName }, 'Club');
    feed('director', key, { name: offer.name, club: offer.destName }, 'info', { open: 'decisiones', arg: offer.id });
    return true;
  }
  /* Los cedidos en curso (lectura para la superficie): los transporta el
     payload en D.userLoans durante la temporada de cesión — forma derive
     más la metadata de la cesión. Fuera de esa temporada, vacío. Lectura
     honesta sin estado: no hay interacción con ellos en v1. */
  function userLoanList() {
    return Array.isArray(D.userLoans) ? D.userLoans : [];
  }

  /* ---------- cesiones HACIA el usuario (slice 17) ----------
     La pieza hermana del préstamo: los clubes grandes de la liga ofrecen
     en pretemporada a las perlas que no caben en sus plantillas — la misma
     presión estructural que el loanPass del mundo reparte entre los
     clubes IA, con el usuario como destino por fin. La bolsa llega
     congelada en D.loanMarket (derivada por packboot con la gramática
     medida — la planificación del verano, antes de los fichajes) y la
     ventana vive en la PRIMERA VUELTA: las ofertas mueren al cruzar
     WINTER_ROUND sin rastro, el calendario del mercado real. Reglas
     cerradas del diseño reconciliado:
     · aceptar materializa al jugador EN CALIENTE por la vía de sign()
       adaptada — un fichaje de verano sin traspaso con marca de cesión
       { loanFrom, loanFromName, loanYear }: es tuyo un año entero, cuenta
       en la escalera de minutos como los propios y cobra su ficha del
       usuario (la simetría exacta del slice 16). Sin contractEnd — no es
       contrato del club: la renovación del slice 14 y la cesión saliente
       del slice 16 no lo ven por construcción, sin guardas;
     · el cedido también decide (slice 15, reutilización literal):
       REP.loanPct(fuerza viva del usuario) con tirada |lin-dec| por
       identidad+temporada — una respuesta, la negativa persiste sparse
       y mata la oferta. El cedido está en vacío/rotación en su club —
       los minutos dominan, como en la gramática saliente;
     · al aceptar, el cedido sale del índice ligero de su propietario:
       no puede alimentar el Pichichi del club que lo cedió ni comparecer
       contra ti. syncWinterRoster lo re-extrae tras restaurar la base;
     · ignorar es dejar morir la oferta — el default pasivo es el mundo
       de hoy (principio rector del slice 14). No hay rechazo activo ni
       deshacer: una vez en el vestuario, la cesión es un hecho como un
       fichaje;
     · al cerrar la temporada vuelve al mundo — packboot lo aparta de la
       conciliación y su desarrollo real se hornea en la composición por
       digest de identidad: el Eto'o que formaste vuelve hecho un
       futbolista y el que pudriste, peor. */
  function loanInKeyOf(o) { return String((o && (o.qid || o.raw || o.name)) || ''); }
  /* La bolsa viva con el estado de cada oferta. Solo comparece en la
     primera vuelta — cruzada la mitad del calendario la ventana de verano
     quedó atrás y las ofertas no aceptadas mueren solas. */
  function loanInOffers() {
    if (!S || !Array.isArray(D.loanMarket) || !D.loanMarket.length) return [];
    if (!Array.isArray(S.loanInRefused)) S.loanInRefused = [];
    if ((S.results || []).length >= WINTER_ROUND) return [];
    return D.loanMarket.map(o => {
      const materializado = (S.squad || []).some(p => p.loanFrom &&
        ((o.qid && String(p.id || '').indexOf(o.qid) >= 0) ||
         String(p.raw || '').toLowerCase() === String(o.raw || '').toLowerCase()));
      return { ...o, materializado, refused: S.loanInRefused.includes(loanInKeyOf(o)) };
    });
  }
  /* Aceptar la oferta: primero habla el jugador (tirada determinista
     contra la fuerza viva del usuario — la misma lectura del slice 15
     para fichajes) y solo si acepta se materializa. Devuelve
     true|'refused'|false como sign()/loanToggle para que la UI narre. */
  function loanInAccept(offerId) {
    if (!Array.isArray(S.loanInRefused)) S.loanInRefused = [];
    const offer = loanInOffers().find(o => o.id === offerId);
    if (!offer || offer.materializado) return false;
    if (offer.refused) return 'refused';
    const REP = window.PCF && PCF.evolution && PCF.evolution.reputation;
    const EVP = window.PCF && PCF.evolution && PCF.evolution.pack;
    const seasonYear = parseInt(D.season, 10) || 2000;
    if (REP && EVP) {
      /* La semilla propia `|lin-dec|` compone con el `|loan-dec|` interno
         de loanRoll — espacio de tirada único sin colisión con la cesión
         saliente ni con ninguna otra voluntad del mundo. */
      const seed = offer.qid || String(offer.raw || '').toLowerCase();
      const rv = REP.loanRoll(seed + '|lin-dec|', seasonYear);
      const userStr = EVP.strengthOfSquad ? EVP.strengthOfSquad(S.squad) : 60;
      const pct = REP.loanPct(userStr);
      if (rv >= pct) {
        S.loanInRefused.push(loanInKeyOf(offer));
        const key = '{name} no quiere venir cedido: prefiere seguir peleando por un puesto en el {club}.';
        addNews(key, { name: offer.name, club: offer.fromName }, 'Club');
        feed('director', key, { name: offer.name, club: offer.fromName }, 'warn', { open: 'decisiones', arg: offer.id });
        return 'refused';
      }
    }
    /* Materialización en caliente — la vía de sign() adaptada: dorsal
       honesto, moral/forma de recién llegado, ficha de mercado que paga
       el usuario (la simetría del slice 16) y SIN contractEnd: no es
       contrato del club. La marca de cesión es la verdad única — viaja
       en el save dentro del squad, cero estado paralelo. */
    const used = new Set(S.squad.map(p => p.num));
    let num = 22;
    while (used.has(num)) num++;
    const nid = 'ln-' + (offer.qid || String(offer.raw || '').toLowerCase());
    const signing = {
      id: nid, num, name: offer.name, short: offer.short, raw: offer.raw,
      pos: offer.pos, med: offer.med, age: offer.age, nat: offer.nat, f: offer.f || null,
      moral: 96, form: 95, injured: 0, signed: true,
      wage: marketWage(offer.med, offer.age),
      loanFrom: offer.from, loanFromName: offer.fromName, loanYear: seasonYear,
    };
    if (typeof offer.potential === 'number' && isFinite(offer.potential)) signing.potential = offer.potential;
    /* La opción de compra (slice 21) viaja en la propia marca — la verdad
       única dentro del squad del save, cero estado paralelo. */
    if (typeof offer.optPrice === 'number' && isFinite(offer.optPrice) && offer.optPrice > 0) signing.loanOpt = offer.optPrice;
    S.squad.push(signing);
    signLogAdd('in', 'cesion', { name: offer.name, club: offer.fromName, n: 0 });
    if (Array.isArray(S.squad18) && S.squad18.length < MAX_CONV) S.squad18.push(nid);
    /* Limpieza visible: el cedido sale del índice ligero del propietario —
       no alimenta su Pichichi ni comparece contra ti esta temporada. */
    if (D.leaguePlayers && offer.from && Array.isArray(D.leaguePlayers[offer.from])) {
      const src = D.leaguePlayers[offer.from];
      const ix = src.findIndex(x => (offer.qid && x.q === offer.qid) || (!offer.qid && x.s === offer.short && x.pos === offer.pos && x.med === offer.med));
      if (ix >= 0) src.splice(ix, 1);
    }
    const key = '{name} llega cedido por una temporada procedente del {club}: el club de origen confía en que aquí tenga los minutos que no cabían allí.';
    addNews(key, { name: offer.name, club: offer.fromName }, 'Club');
    feed('director', key, { name: offer.name, club: offer.fromName }, 'info', { open: 'decisiones', arg: offer.id });
    return true;
  }

  /* ---------- la opción de compra del cedido entrante (slice 21) ----------
     El mecanismo de las perlas medido en la era (la conversión existe al
     9-12% y el convertido juega — diseño cerrado en ENTRE-TEMPORADAS §6):
     el receptor puede quedarse en propiedad al cedido que le convenció
     pagando el precio preacordado que la oferta transportaba congelado.
     Reglas cerradas del diseño:
     · la ventana vive AL CERRAR la temporada (copas incluidas) — la
       opción de la era se ejercía en el verano del fin del préstamo (el
       86% medido arranca en 0-1 años), mismo marco que las salientes;
     · ejercer es el fichaje de verano de la casa con la gramática
       existente sin una coma: el precio descuenta budget Y money como
       sign() — sin descuento de empleados porque el precio es
       preacordado contractual, no negociación—, ledger factual, contrato
       con contractEndFor y wage marketWage del momento, y la marca de
       cesión se borra EN CALIENTE: la transición no se toca porque el
       jugador ya es uno más de la plantilla runtime — la composición lo
       absorbe por mine/qid exactamente como un fichaje del mercado (el
       propietario lo pierde, sin digest de identidad: ese canal es del
       que VUELVE al mundo);
     · no hay tirada del jugador: la opción de la era precomprometía la
       voluntad en el contrato de cesión — el chico ya eligió venir;
     · no ejercer es el default pasivo del principio rector: ignorar es
       dejar volver al cedido — el mundo de hoy sin una línea tocada;
     · sin opción en la oferta no hay compra en v1: la cesión seca existe
       y acaba en junio (el dueño que no negocia la salida es textura
       real — la mitad de las ofertas por puerta hash |copt|). */
  /* La ventana viva: los cedidos en curso con opción, con la escasez
     visible precalculada como el mercado (botón deshabilitado cuando no
     alcanza — la planificación ES la textura medida del diseño). */
  function loanOptOffers() {
    if (!S || !(S.ev >= EVENTS.length)) return [];
    return (S.squad || [])
      .filter(p => p && p.loanFrom && typeof p.loanOpt === 'number' && isFinite(p.loanOpt) && p.loanOpt > 0)
      .map(p => ({
        id: p.id, name: p.name, pos: p.pos, med: p.med, age: p.age,
        optPrice: p.loanOpt, fromName: p.loanFromName || '',
        afford: p.loanOpt <= S.budget && p.loanOpt <= S.money,
      }));
  }
  /* Ejercer la opción: el fichaje de verano sin negociación. Devuelve
     true|false como sign() — no hay 'refused': el jugador ya está en el
     vestuario y precomprometido por el contrato de cesión. */
  function loanOptExercise(id) {
    const p = player(id);
    if (!p || !p.loanFrom || typeof p.loanOpt !== 'number' || !(p.loanOpt > 0)) return false;
    if (!(S.ev >= EVENTS.length)) return false;
    const price = p.loanOpt;
    if (price > S.budget || price > S.money) return false;
    const nprice = (window.PCF && PCF.mgr && PCF.mgr.get('euros')) ? Math.round(price * PCF.moneyEraK() / 166.386 * 10) / 10 : fmt(Math.round(price * PCF.moneyEraK()));
    S.budget -= price;
    ledger('Fichaje en propiedad de {name}', { name: p.name }, -price);
    signLogAdd('in', 'fichaje', { name: p.name, club: p.loanFromName, n: price });
    delete p.loanFrom; delete p.loanFromName; delete p.loanYear; delete p.loanOpt;
    p.contractEnd = contractEndFor(p.med, p.age, p.potential || p.med, String(p.id || 'x'));
    contractSeal(p);
    p.wage = marketWage(p.med, p.age);
    addNews('{name} se queda en propiedad: el club ejerce la opción de compra y lo ficha por {n} millones.', { name: p.name, n: nprice }, 'Club');
    return true;
  }

  /* ---------- venta de jugadores (factory F-05, spec mercado-ventas) ----------
     El mercado saliente: el míster marca transferibles, los clubes de la
     liga con necesidad en la demarcación pujan por ellos (y, menos, por
     los no listados encareciendo la oferta — el cotilleado puede torcer
     el gesto). El estado vive en S.transfers = { listed:{pid→{price,
     since}}, offers:[...] }: la decisión del míster y la respuesta de
     cada oferta son hechos de la partida, no derivables — por eso son
     estado y no derivación. Reglas de la spec implementadas:
     · ventanas reales: el tick corre en la jornada de liga con la ventana
       abierta — verano durante la primera vuelta (el mismo marco que las
       cesiones entrantes) e invierno las `winterWeeks` jornadas tras el
       cierre de la primera vuelta (el mercado que syncWinterRoster
       materializa); fuera de ventana no nacen ofertas;
     · valor: marketPriceFlat del packboot — la gramática única de la
       casa, la misma cifra con que la IA tasa los traspasos del mundo;
     · oferta: valor·(0.85..1.15) para el listado, ·(1.15..1.4) para el
       no listado; cola baja «ridícula» (0.65..0.85, lowballPct%) que un
       director deportivo top filtra antes de que llegue al despacho;
     · compradores: clubes de la propia liga con necesidad medida sobre
       el índice ligero (hueco en la demarcación o el jugador mejora su
       mejor hombre del puesto), destino absurdo descartado (fuerza
       muy inferior a la media del jugador), elección ponderada por la
       escala del comprador como la ruleta del mercado de verano;
     · empleados (tabla de la spec): el secretario gobierna el error del
       precio sugerido (±5% top → ±30% vacante) y el volumen de ofertas
       que se detectan; el director filtra las ridículas y amortigua el
       enfado del cotilleado; el financiero avisa de venta infravalorada;
     · el jugador habla al aceptar: misma gramática del rechazo de
       fichaje en espejo — signPct(rep del comprador, rep del usuario,
       media) con tirada determinista por identidad+comprador+temporada;
     · al vender: el dinero entra a caja (ledger), el jugador sale de
       plantilla/once/convocatoria/entrenos/seguros/tiradores y entra en
       el índice ligero del comprador — lo reinserta syncWinterRoster
       tras cada restauración, así comparece contra ti y alimenta el
       Pichichi de su club nuevo el resto de la temporada. */
  const SALESCFG = () => (window.STAFFDEF && STAFFDEF.SALES) || {
    pct: 8, pctNoList: 2, minMedNoList: 72,
    offerLo: 0.85, offerHi: 1.15, noListLo: 1.15, noListHi: 1.4,
    lowballPct: 15, lowballLo: 0.65, lowballHi: 0.85, filterBelow: 0.85,
    expires: [2, 3], maxOpen: 4,
    sugErr: { top: 0.05, mid: 0.10, low: 0.20, vac: 0.30 },
    volume: { vac: 0.4, low: 0.7, mid: 1.0, top: 1.35 },
    anger: 5, angerTop: 2, winterWeeks: 3,
    counterAccLo: 0.95, counterAccHi: 1.10,
    counterCapLo: 1.05, counterCapHi: 1.20,
    counterCover: [0.55, 0.85],
    counterBoost: { vac: 0, low: 0.02, mid: 0.05, top: 0.08 },
    clauseK: 80, clauseFloor: 1.15,
    clausePct: 1, clauseMinMed: 78, clauseMinStr: 80,
  };
  const transfers = () => {
    if (!S.transfers || typeof S.transfers !== 'object') S.transfers = { listed: {}, offers: [], seq: 0 };
    if (!S.transfers.listed || typeof S.transfers.listed !== 'object') S.transfers.listed = {};
    if (!Array.isArray(S.transfers.offers)) S.transfers.offers = [];
    if (typeof S.transfers.seq !== 'number') S.transfers.seq = (S.transfers.offers || []).length;
    return S.transfers;
  };
  /* La tasación de un jugador propio con la gramática única de precio. */
  function saleValueOf(p) {
    const MPF = window.PCF && PCF.packboot && typeof PCF.packboot.marketPriceFlat === 'function' ? PCF.packboot.marketPriceFlat : null;
    if (MPF) return MPF(p.med || 65, loanSeedOf(p));
    return Math.max(280, Math.round((((p.med || 65) - 60) * 40 - 380) / 5) * 5);
  }
  /* Precio sugerido al ponerlo en la lista: la lectura del secretario —
     certera en el top (±5%), de despacho (±20%) en el bajo y con error
     grueso (±30%) sin nadie en el puesto. Ruido determinista por
     jugador como el de las medias ojeadas. */
  function transferSuggest(pid) {
    const p = player(pid);
    if (!p) return null;
    const cfg = SALESCFG();
    const err = (cfg.sugErr || {})[feedLevel('secretario')] || 0.2;
    const v = saleValueOf(p);
    return Math.max(5, Math.round(v * (1 + scoutNoiseOf(String(pid)) * err) / 5) * 5);
  }
  /* ¿La ventana está abierta? Verano = primera vuelta (mismo marco que
     las cesiones entrantes); invierno = las jornadas del mercado corto
     que sigue al cruce de la primera vuelta. */
  function transferWindowOpen() {
    const w = (S.results || []).length;
    return w < WINTER_ROUND || w < WINTER_ROUND + (SALESCFG().winterWeeks || 3);
  }
  /* La cláusula de rescisión del contrato (F-06, spec mercado-ventas):
     wage·k·años restantes con suelo sobre el valor de mercado — un
     juvenil de salario bajo no se rescinde por debajo de su precio.
     Deriva del contrato vivo: renovar largo sube la cláusula y dejarlo
     acabar la hunde — cero estado nuevo. null para el cedido ajeno:
     su contrato no vive aquí. */
  function clauseOf(p) {
    if (!p || p.loanFrom) return null;
    const cfg = SALESCFG();
    const y0 = parseInt(D.season, 10) || 2000;
    const end = (typeof p.contractEnd === 'number' && isFinite(p.contractEnd) && p.contractEnd > y0) ? p.contractEnd : y0 + 1;
    const bruto = wageOf(p) * (cfg.clauseK || 80) * Math.max(1, end - y0);
    return Math.max(5, Math.round(Math.max(bruto, saleValueOf(p) * (cfg.clauseFloor || 1.15)) / 5) * 5);
  }
  /* Marca/quita de la lista de transferibles. El cedido ajeno no se
     vende — no es propiedad del club (prohibición de la spec). Marcar
     captura el precio sugerido del momento (o null = «escuchar
     ofertas»): la decisión queda persistida en el save. */
  function transferList(pid) {
    const p = player(pid);
    if (!p || p.loanFrom) return false;
    const T = transfers();
    if (T.listed[pid]) return false;
    T.listed[pid] = { price: transferSuggest(pid), since: (S.results || []).length };
    return true;
  }
  function transferUnlist(pid) {
    const T = transfers();
    if (!T.listed[pid]) return false;
    delete T.listed[pid];
    return true;
  }
  const transferListed = () => Object.keys(transfers().listed);
  /* El libro de operaciones del mánager (factory F-29b, spec
     mapa-componente §F-29b): cada traspaso real queda anotado una vez,
     en el punto donde el motor confirma la operación. El país es el del
     mercado origen de la entrada (expZoneOf, la misma regla del mapa) o
     el doméstico en las operaciones que solo existen dentro de la liga
     (las ventas — saleBuyers no mira fuera — y las cesiones). */
  function signLogAdd(dir, kind, o) {
    if (!S) return;
    if (!Array.isArray(S.signLog)) S.signLog = [];
    S.signLog.push({
      dir, kind,
      name: o && o.name || '', club: o && o.club || '',
      country: o && o.country || String(D.country || ''),
      n: typeof (o && o.n) === 'number' && isFinite(o.n) ? o.n : 0,
      s: String(D.season || ''), ev: S.ev | 0,
    });
  }
  /* Lectura para el mapa: el historial de carrera (temporadas cerradas,
     viaja en career.signings) + el libro vivo de la temporada en curso. */
  function signHistory() {
    const old = (S.career && Array.isArray(S.career.signings)) ? S.career.signings : [];
    return old.concat(Array.isArray(S.signLog) ? S.signLog : []);
  }
  /* Clubes de la liga con necesidad medida en la demarcación del
     jugador: escasos de número en el puesto o con un mejor hombre al que
     superaría — el espejo comprador de la lógica de hueco del mercado
     IA. El destino de escala absurda (fuerza muy inferior a su media)
     no puja: el jugador no bajaría ahí ni el club podría pagarlo. */
  function saleBuyers(p) {
    const out = [];
    (D.teams || []).forEach(tm => {
      if (!tm || tm.id === U) return;
      const roster = (D.leaguePlayers && D.leaguePlayers[tm.id]) || [];
      let best = 0, cnt = 0;
      roster.forEach(x => { if (x && x.pos === p.pos) { cnt++; if ((x.med || 0) > best) best = x.med; } });
      const falta = cnt <= (p.pos === 'POR' ? 1 : 3) || (p.med || 65) > best - 2;
      if (!falta) return;
      if (typeof tm.strength === 'number' && tm.strength < (p.med || 65) - 16) return;
      out.push(tm);
    });
    return out;
  }
  /* Ruleta ponderada por la escala del comprador — el grande gana más a
     menudo porque puede pagarlo, igual que en el mercado de verano. */
  function salePickBuyer(list) {
    const pesos = list.map(tm => Math.max(1, (tm.strength || 55) - 45));
    const suma = pesos.reduce((a, b) => a + b, 0);
    let r = Math.random() * suma;
    for (let i = 0; i < list.length; i++) { if (r < pesos[i]) return list[i]; r -= pesos[i]; }
    return list[list.length - 1];
  }
  /* El clausulazo (F-06, spec mercado-ventas §4 y §6): un grande paga
     la cláusula de rescisión sin negociar — el club no tiene veto.
     Corre todas las semanas, también con el mercado cerrado («fuera de
     ventana solo cláusulas y cesiones»). Rareza honesta: ~1% semanal
     por jugador elegible y solo cracks (med ≥ clauseMinMed) que un
     grande (strength ≥ clauseMinStr) necesita. Uno por semana basta. */
  function clauseWeek(cfg) {
    const T = transfers();
    const week = (S.results || []).length;
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
    const minMed = num(cfg.clauseMinMed, 78), minStr = num(cfg.clauseMinStr, 80), pct = num(cfg.clausePct, 1);
    for (const p of S.squad) {
      if (!p || p.loanFrom || (p.med || 0) < minMed) continue;
      if (Math.random() * 100 >= pct) continue;
      const buyers = saleBuyers(p).filter(tm => (tm.strength || 0) >= minStr);
      if (!buyers.length) continue;
      const buyer = salePickBuyer(buyers);
      const amount = clauseOf(p);
      if (!(amount > 0)) continue;
      T.seq = (T.seq || 0) + 1;
      const o = {
        id: 'cl-' + T.seq, pid: p.id, name: p.name, short: p.short || p.name,
        pos: p.pos, med: p.med, age: p.age,
        clubId: buyer.id, clubName: buyer.name, clubStr: buyer.strength,
        amount, value: saleValueOf(p), listed: !!T.listed[p.id],
        week, expires: week, status: 'clause'
      };
      T.offers.push(o);
      saleComplete(o, p, amount, {
        ledgerKey: 'Cláusula de rescisión de {name} ({club})',
        newsKey: 'El {club} paga la cláusula de rescisión de {name}: {n} millones sin negociar — el club no podía impedirlo.',
        urg: 'urgent'
      });
      break;
    }
  }
  /* El mercado llama a la puerta una vez por jornada con la ventana
     abierta: nace una oferta por transferible (probabilidad base
     modulada por el volumen que el secretario detecta y la reputación
     del jugador) y, mucho menos, por el no listado — encarecida y con
     riesgo de enfado del cotilleado. Las ofertas caducan en 2-3 semanas
     y mueren solas si nadie las decide (default pasivo de la casa). */
  function transferWeek() {
    const T = transfers(), cfg = SALESCFG();
    const week = (S.results || []).length;
    T.offers.forEach(o => {
      if (o.status === 'open' && o.expires <= week) {
        o.status = 'expired';
        if (Array.isArray(o.log)) o.log.push({ k: 'expired', params: {} });
      }
    });
    clauseWeek(cfg);
    /* Las recompras vivas (F-28 §12/§14): el club vendedor puede
       ejecutar la suya en ventana (el clausulazo dirigido) y las
       cláusulas vencen con el calendario — el pulso corre siempre. */
    buyBackWeek();
    /* Los plazos firmados y las respuestas pendientes de la negociación
       (F-07) corren siempre — la caja comprometida no entiende de
       ventana abierta o cerrada. */
    negotiationWeek();
    /* La red de ojeadores trabaja con el mercado abierto o cerrado
       (F2-1a): la investigación acumulada no depende de la ventana.
       Las expediciones (F2-1b) consumen su cuenta atrás igual. */
    knowWeek();
    expeditionWeek();
    if (!transferWindowOpen()) return;
    /* La llamada del agente (F-28 §10): un representante ofrece a su
       jugador aunque la red no lo haya rastreado. */
    agentCallWeek();
    const open = () => T.offers.filter(o => o.status === 'open');
    if (open().length >= cfg.maxOpen) return;
    const vol = (cfg.volume || {})[feedLevel('secretario')] || 1;
    const dirTop = feedLevel('director') === 'top';
    S.squad.forEach(p => {
      if (!p || p.loanFrom || open().length >= cfg.maxOpen) return;
      if (open().some(o => o.pid === p.id)) return;
      const listed = !!T.listed[p.id];
      const repMul = p.med >= 82 ? 1.4 : p.med >= 74 ? 1.15 : p.med < 64 ? 0.6 : 1;
      const pct = (listed ? cfg.pct : (p.med >= cfg.minMedNoList ? cfg.pctNoList : 0)) * vol * repMul;
      if (!(pct > 0) || Math.random() * 100 >= pct) return;
      const buyers = saleBuyers(p);
      if (!buyers.length) return;
      const buyer = salePickBuyer(buyers);
      const valor = saleValueOf(p);
      const lowball = Math.random() * 100 < cfg.lowballPct;
      const k = !listed
        ? cfg.noListLo + Math.random() * (cfg.noListHi - cfg.noListLo)
        : lowball
          ? cfg.lowballLo + Math.random() * (cfg.lowballHi - cfg.lowballLo)
          : cfg.offerLo + Math.random() * (cfg.offerHi - cfg.offerLo);
      const amount = Math.max(5, Math.round(valor * k / 5) * 5);
      /* El director top filtra la oferta ridícula antes de que llegue al
         despacho — la mesa del míster no se llena de humo. */
      if (amount < valor * cfg.filterBelow && dirTop) return;
      T.seq = (T.seq || 0) + 1;
      const o = {
        id: 'so-' + T.seq, pid: p.id, name: p.name, short: p.short || p.name,
        pos: p.pos, med: p.med, age: p.age,
        clubId: buyer.id, clubName: buyer.name, clubStr: buyer.strength,
        amount, value: valor, listed,
        /* La voluntad del comprador (precio justo/techo de la contra) se
           siembra al nacer la oferta y queda grabada en el save — la mesa
           compartida (F-08) la lee para la estimación del secretario. */
        acc: cfg.counterAccLo + Math.random() * (cfg.counterAccHi - cfg.counterAccLo),
        cap: cfg.counterCapLo + Math.random() * (cfg.counterCapHi - cfg.counterCapLo),
        week, expires: week + cfg.expires[Math.floor(Math.random() * cfg.expires.length)],
        status: 'open',
        /* La conversación de la oferta — el modal vendedor la narra. */
        log: [{ k: 'offer', params: { club: buyer.name, name: p.name, n: moneyMillions(amount) } }]
      };
      if (o.cap < o.acc) o.cap = o.acc;
      T.offers.push(o);
      /* El cotilleo por el no listado se filtra a la prensa: el jugador
         puede torcer el gesto (moral −); un director top lo amortigua. */
      if (!listed) p.moral = clamp((p.moral == null ? 85 : p.moral) - (dirTop ? cfg.angerTop : cfg.anger), 30, 99);
      feed('secretario', listed
        ? 'El {club} ofrece {n} millones por {name}: la oferta espera en Salidas.'
        : 'El {club} pregunta por {name}, que no está en venta: ofrecen {n} millones.',
        { club: o.clubName, n: moneyMillions(o.amount), name: o.name },
        listed ? 'info' : 'warn', { open: 'salidas', arg: o.id });
      /* El financiero avisa de la venta infravalorada (tabla de la spec):
         bajo mínimos no lo ve, el medio y el top sí. */
      if (o.amount < o.value && ['mid', 'top'].includes(feedLevel('financiero'))) {
        feed('financiero', 'La oferta del {club} por {name} queda por debajo de su valor de mercado ({n} por {v} tasados).',
          { club: o.clubName, name: o.name, n: moneyMillions(o.amount), v: moneyMillions(o.value) },
          'warn', { open: 'salidas', arg: o.id });
      }
    });
  }
  /* Lectura para la superficie: abiertas primero (más nuevas arriba),
     decididas después — cada una con su chip de estado. */
  function transferOffers() {
    const T = transfers();
    return T.offers.slice().sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || b.week - a.week || String(b.id).localeCompare(String(a.id)));
  }
  /* Sacar al jugador del club: plantilla, once (hueco que repairXI
     rellena), convocatoria, entrenamientos, seguro y listas de tiro.
     Las estadísticas de temporada quedan — su producción ya es historia. */
  function removePlayer(p) {
    const id = p.id;
    S.squad = S.squad.filter(x => x.id !== id);
    if (Array.isArray(S.xi)) S.xi = S.xi.map(x => x === id ? null : x);
    if (Array.isArray(S.squad18)) S.squad18 = S.squad18.filter(x => x !== id);
    if (S.training) delete S.training[id];
    if (S.positionTraining) delete S.positionTraining[id];
    if (S.insurance) delete S.insurance[id];
    const tk = S.tactics && S.tactics.takers;
    if (tk) Object.keys(tk).forEach(k => { if (Array.isArray(tk[k])) tk[k] = tk[k].filter(x => x !== id); });
    /* F2-4: el vendido sale del brazalete y de los focos que se pudren
       — su promesa y su confianza mueren con su ficha. */
    if (Array.isArray(S.captains)) S.captains = S.captains.filter(x => x !== id);
    if (S.locker && Array.isArray(S.locker.fester)) {
      S.locker.fester = S.locker.fester
        .map(f => ({ ...f, pids: (f.pids || []).filter(x => x !== id) }))
        .filter(f => f.pids.length);
    }
  }
  /* El jugador habla antes de cualquier venta pactada: gramática del
     rechazo en espejo — destino muy inferior a la reputación del club
     le hace decir que no, una respuesta por jugador+comprador+
     temporada. true si da el sí; si no, la oferta queda 'refused' con
     noticia y feed del director. */
  function saleConsent(o, p) {
    const REP = window.PCF && PCF.evolution && PCF.evolution.reputation;
    if (!(REP && typeof o.clubStr === 'number')) return true;
    const seasonYear = parseInt(D.season, 10) || 2000;
    const roll = REP.signRoll(p.id + '|sale|' + o.clubId, seasonYear);
    const pct = REP.signPct(o.clubStr, reputationInfo().rep, p.med);
    if (roll < pct) return true;
    o.status = 'refused';
    if (Array.isArray(o.log)) o.log.push({ k: 'refused', params: { name: p.name, club: o.clubName } });
    const key = '{name} no quiere marcharse al {club}: prefiere quedarse a pelear por un puesto aquí.';
    addNews(key, { name: p.name, club: o.clubName }, 'Fichajes');
    feed('director', key, { name: p.name, club: o.clubName }, 'warn', { open: 'salidas', arg: o.id });
    return false;
  }
  /* La venta consumada (traspaso pactado o clausulazo — el clausulazo
     llega con status 'clause' ya puesto y textos propios): el dinero
     entra a caja (ledger), el jugador sale de la lista y cierra el
     resto de ofertas abiertas por él, y entra en el índice ligero del
     comprador en caliente — syncWinterRoster lo reinserta tras cada
     restauración de la base, así que un save/load no lo pierde y
     comparece contra ti el resto de la temporada. */
  function saleComplete(o, p, amount, textos) {
    const T = transfers();
    if (o.status === 'open') o.status = 'sold';
    delete T.listed[o.pid];
    T.offers.forEach(x => { if (x !== o && x.pid === o.pid && x.status === 'open') x.status = 'closed'; });
    ledger((textos && textos.ledgerKey) || 'Traspaso de {name} al {club}', { name: p.name, club: o.clubName }, amount);
    removePlayer(p);
    const dst = D.leaguePlayers && D.leaguePlayers[o.clubId];
    if (Array.isArray(dst)) {
      const mq = /Q\d+/.exec(String(o.pid || ''));
      if (!(mq && dst.some(x => x.q === mq[0]))) dst.push({ s: o.short || o.name, pos: o.pos, med: o.med, ...(mq ? { q: mq[0] } : {}), _sold: true });
    }
    signLogAdd('out', o.status === 'clause' ? 'clausula' : 'venta', { name: o.name, club: o.clubName, n: amount });
    const n = moneyMillions(amount);
    const key = (textos && textos.newsKey) || '{name} es traspasado al {club} por {n} millones.';
    addNews(key, { name: o.name, club: o.clubName, n }, 'Fichajes');
    feed('secretario', key, { name: o.name, club: o.clubName, n }, (textos && textos.urg) || 'info', { open: 'salidas', arg: o.id });
    if (Array.isArray(o.log)) o.log.push({ k: 'sold', params: { club: o.clubName, n } });
    /* El % de futura venta (F-08, spec negociacion §4): si el jugador
       llegó con un % de reventa pactado, el club origen cobra su parte
       del traspaso — asiento propio en el ledger para que la mordida se
       vea en Caja, noticia en el diario y aviso del financiero. La
       obligación se consume: se paga una vez y desaparece. */
    const so = sellOns()[o.pid];
    if (so && (so.pct | 0) > 0) {
      const pago = Math.round(amount * so.pct / 100 * 10) / 10;
      if (pago > 0) {
        ledger('Reventa de {name}: {p}% para el {origen}', { name: p.name, p: so.pct, origen: so.to }, -pago);
        const key2 = 'El {origen} se lleva {m} millones del traspaso de {name} por el {p}% de reventa pactado.';
        addNews(key2, { origen: so.to, m: moneyMillions(pago), name: p.name, p: so.pct }, 'Fichajes');
        feed('financiero', key2, { origen: so.to, m: moneyMillions(pago), name: p.name, p: so.pct }, 'info', { open: 'caja' });
        if (Array.isArray(o.log)) o.log.push({ k: 'sellon', params: { origen: so.to, n: moneyMillions(pago), p: so.pct } });
      }
      delete sellOns()[o.pid];
    }
    /* La recompra a favor (F-28 §13): la mesa vendedora dejó el derecho
       pactado — queda vivo en S.buyBack hasta su vencimiento con la
       foto del jugador vendido para poder recuperarlo. */
    if (o.buyBack) {
      const cfgBb = NEGCFG();
      const y0b = parseInt(D.season, 10) || 2000;
      const bbPrice = Math.max(5, Math.round(amount * (cfgBb.buyBackSaleK || 1.4) / 5) * 5);
      buyBacks()[o.pid] = {
        ours: true, club: o.clubName, clubId: o.clubId, price: bbPrice,
        until: y0b + (cfgBb.buyBackYears || 2),
        snap: { name: o.name, short: o.short || o.name, pos: o.pos, med: o.med, age: o.age, nat: o.nat || null, y0: y0b }
      };
      if (Array.isArray(o.log)) o.log.push({ k: 'buyback', params: { n: moneyMillions(bbPrice), y: y0b + (cfgBb.buyBackYears || 2) } });
    }
  }
  /* Aceptar la oferta: primero habla el jugador (gramática del rechazo
     en espejo — destino muy inferior a la reputación del club le hace
     decir que no, una respuesta por jugador+comprador+temporada) y solo
     si acepta se ejecuta la venta. Devuelve true|'refused'|false como
     sign()/loanToggle para que la UI narre lo que pasó. */
  function transferAccept(offerId, opts) {
    const T = transfers();
    const o = T.offers.find(x => x.id === offerId);
    if (!o || o.status !== 'open') return false;
    const p = player(o.pid);
    if (!p) { o.status = 'expired'; return false; }
    if (o.expires <= (S.results || []).length) { o.status = 'expired'; return false; }
    /* Recompra a favor (F-28 §13): la mesa puede cerrar la venta con
       cláusula — el derecho queda pactado en la oferta y lo registra
       saleComplete al consumarla. */
    if (opts && opts.buyBack) o.buyBack = true;
    if (!saleConsent(o, p)) return 'refused';
    saleComplete(o, p, o.amount);
    return true;
  }
  /* La contraoferta del míster (F-06, spec mercado-ventas): pedir más
     dinero por la misma oferta. El comprador tiene un precio «justo»
     (acc) y un techo (cap) que se fijan la primera vez que se negocia
     y quedan grabados en la oferta — su voluntad, no un azar nuevo por
     clic. Respuestas:
     · contra ≤ justo → la acepta: venta a ese precio (habla el
       jugador, como siempre);
     · justo < contra ≤ techo → mejora UNA vez cubriendo parte del
       hueco pedido y la oferta sigue abierta a la nueva cifra — «su
       última palabra»: la siguiente contra dentro del techo se acepta
       sin más regateo («mejora una vez» de la spec);
     · contra > techo → se retira y la oferta muere 'withdrawn'.
     El secretario aprieta la respuesta (counterBoost, +0% vacante →
     +8% top): el justo y el techo efectivos suben — la contra aceptada
     sale más cara. Devuelve true|'refused'|'improved'|'withdrawn'|
     false para que la UI narre lo que pasó. */
  function transferCounter(offerId, amount, opts) {
    const T = transfers(), cfg = SALESCFG();
    const o = T.offers.find(x => x.id === offerId);
    if (!o || o.status !== 'open') return false;
    const p = player(o.pid);
    if (!p) { o.status = 'expired'; return false; }
    const week = (S.results || []).length;
    if (o.expires <= week) { o.status = 'expired'; return false; }
    amount = Math.round(Number(amount));
    if (!(amount > o.amount)) return false;   // una contra no baja la puja
    /* Recompra a favor (F-28 §13): la contra puede llevar la cláusula —
       queda pactada en la oferta y viaja si el comprador mejora. */
    if (opts && opts.buyBack) o.buyBack = true;
    if (Array.isArray(o.log)) o.log.push({ k: 'counter_bid', params: { n: moneyMillions(amount) } });
    const boost = (cfg.counterBoost || {})[feedLevel('secretario')] || 0;
    /* Las ofertas nacen con su voluntad sembrada (F-08); ofertas legadas
       o fabricadas sin ella la fijan aquí — nunca un azar nuevo por clic. */
    if (typeof o.acc !== 'number') o.acc = cfg.counterAccLo + Math.random() * (cfg.counterAccHi - cfg.counterAccLo);
    if (typeof o.cap !== 'number') o.cap = cfg.counterCapLo + Math.random() * (cfg.counterCapHi - cfg.counterCapLo);
    if (o.cap < o.acc) o.cap = o.acc;
    const justo = o.value * o.acc * (1 + boost);
    const techo = o.value * o.cap * (1 + boost);
    if (amount > techo) {
      o.status = 'withdrawn';
      if (Array.isArray(o.log)) o.log.push({ k: 'withdrawn', params: { club: o.clubName } });
      feed('secretario', 'El {club} se retira tras la contra de {n} por {name}: no llega a tanto.',
        { club: o.clubName, n: moneyMillions(amount), name: o.name }, 'warn', { open: 'salidas', arg: o.id });
      return 'withdrawn';
    }
    if (amount <= justo || (o.rounds | 0) >= 1) {
      if (!saleConsent(o, p)) return 'refused';
      saleComplete(o, p, amount);
      return true;
    }
    /* La mejora única: cubre parte del hueco sin llegar a lo pedido y
       renueva su plazo — la contraoferta del club es una oferta nueva
       que espera decisión. */
    o.rounds = 1;
    const cov = cfg.counterCover || [0.55, 0.85];
    const j = cov[0] + Math.random() * (cov[1] - cov[0]);
    o.amount = Math.min(amount, Math.max(o.amount + 5, Math.round((o.amount + (amount - o.amount) * j) / 5) * 5));
    o.expires = Math.max(o.expires, week + (cfg.expires || [2])[0]);
    if (Array.isArray(o.log)) o.log.push({ k: 'improve', params: { club: o.clubName, n: moneyMillions(o.amount) } });
    feed('secretario', 'El {club} sube a {n} por {name}: dice que es su última palabra.',
      { club: o.clubName, n: moneyMillions(o.amount), name: o.name }, 'info', { open: 'salidas', arg: o.id });
    return 'improved';
  }
  function transferReject(offerId) {
    const o = transfers().offers.find(x => x.id === offerId);
    if (!o || o.status !== 'open') return false;
    o.status = 'rejected';
    if (Array.isArray(o.log)) o.log.push({ k: 'rejected', params: {} });
    return true;
  }
  /* Lectura del secretario del techo del COMPRADOR (F-08, mesa
     compartida): la misma banda de lectura que negotiationHint pero
     sobre la voluntad sembrada de la oferta — el top casi ve la cifra,
     el bajo apenas orienta y la vacante no lee nada. */
  function saleHint(o) {
    const h = (NEGCFG().ceilHint || {})[feedLevel('secretario')];
    if (!h || !o || o.status !== 'open') return null;
    const cfg = SALESCFG();
    const boost = (cfg.counterBoost || {})[feedLevel('secretario')] || 0;
    const cap = typeof o.cap === 'number' ? o.cap : ((cfg.counterCapLo + cfg.counterCapHi) / 2 || 1.1);
    const techo = o.value * cap * (1 + boost);
    return { lo: Math.max(5, Math.round(techo * h[0] / 5) * 5), hi: Math.max(5, Math.round(techo * h[1] / 5) * 5) };
  }

  /* ---------- negociación de fichajes (factory F-07, spec negociacion) ----------
     Fichar deja de ser un precio fijo: abrir la negociación sobre una
     entrada de la agenda levanta la operación en DOS tramos — el club
     (traspaso, rondas limitadas con techo oculto) y el jugador (ficha y
     años, gramática viva de sign()). Estado de verdad en S.negotiations:
     ni la voluntad del vendedor (ask/floor sembrados UNA vez al abrir,
     como el acc/cap de las ofertas de venta) ni la historia de rondas
     son derivables. Reglas de la spec implementadas:
     · rondas limitadas (3 por tramo, +1 con secretario top): agotarlas
       cierra la operación `closedWeeks` semanas — memoria de mercado;
     · el vendedor cede step = (ask0−floor)/3 aproximado por ronda de
       presión; una puja por debajo del 80% de su suelo le hace retirarse
       («sobrepuja» de la spec leída en espejo comprador);
     · clausulazo comprador: pagar la cláusula de la entrada salta el
       tramo 1 entero — el tramo 2 siempre existe;
     · comportamiento CPU: repOrigen alta (≥richStr) = club rico menos
       flexible (suelo subido); repOrigen baja (≤needStr) = club con
       necesidad de caja que acepta en cuanto la oferta cubre su suelo;
     · variables de la oferta: cantidad, plazos (hasta 3 semestres de
       liga — la caja queda comprometida en S.duePayments y golpea el
       ledger en su semana) y % de futura venta (abarata la demanda y
       queda registrado en S.futureSellOn para la reventa — el cobro
       real al revender lo cierra F-08);
     · empleados (tabla de la spec): el secretario descuenta la apertura
       (openDiscount), estrecha la horquilla de techo visible
       (negotiationHint — vacante = a ciegas) y regala una ronda; el
       director hace responder al club en el acto (sin él la respuesta
       llega la siguiente jornada — pending), desbloquea el % de futura
       venta y evita que el jugador se enfade si la operación fracasa
       tras llegar a su mesa; el financiero abarata el interés implícito
       de los plazos y avisa si las nóminas cruzan los ingresos. */
  const NEGCFG = () => (window.STAFFDEF && STAFFDEF.NEGOT) || {
    rounds: 3, roundsTopBonus: 1, expiresWeeks: 4, closedWeeks: 6,
    askLo: 1.10, askHi: 1.35, floorLo: 0.90, floorHi: 1.05,
    richStr: 78, richFloorBonus: 0.06, needStr: 62, stepJit: [0.85, 1.15],
    openDiscount: { vac: 0, low: 0.02, mid: 0.05, top: 0.10 },
    ceilHint: { low: [0.9, 1.15], mid: [0.95, 1.1], top: [1, 1.05] },
    termMax: 3, termRate: { vac: 0.10, low: 0.08, mid: 0.06, top: 0.03 },
    sellOnMax: 20, sellOnStep: 5, sellOnRelief: 0.008, sellOnNeedBonus: 0.004,
    wageFloor: 0.85, wageCounterHi: 1.15, clauseLo: 1.4, clauseHi: 1.7
  };
  const negs = () => {
    if (!Array.isArray(S.negotiations)) S.negotiations = [];
    return S.negotiations;
  };
  const dues = () => {
    if (!Array.isArray(S.duePayments)) S.duePayments = [];
    return S.duePayments;
  };
  const sellOns = () => {
    if (!S.futureSellOn || typeof S.futureSellOn !== 'object') S.futureSellOn = {};
    return S.futureSellOn;
  };
  const buyBacks = () => {
    if (!S.buyBack || typeof S.buyBack !== 'object') S.buyBack = {};
    return S.buyBack;
  };
  const agentCalls = () => {
    if (!S.agentCalls || typeof S.agentCalls !== 'object') S.agentCalls = {};
    return S.agentCalls;
  };
  /* El representante del jugador (F-28 §7, spec negociacion): nombre y
     carácter derivados del id — el mismo agente en todas las sesiones,
     sin estado nuevo. Nombres de oficio inventados (los packs no traen
     el dato real del agente y atribuir uno famoso a cada jugador sería
     inventar su biografía). */
  const AGENT_NAMES = [
    'Víctor Landeta', 'Marcos Irazábal', 'Santi Roales', 'Damián Freitas',
    'Joan Carles Vives', 'Nico Ferrante', 'Pau Sendra', 'Iván Kostov',
    'Rui Tavares', 'Lorenzo Bellini', 'Matías Arriola', 'Teo Brandán',
    'Eladio Prats', 'Cosme Baelo', 'Anxo Fidalgo', 'Yerai Cuadra',
    'Borja Santacruz', 'Nil Montoliu', 'Adrián Solsona', 'Gaspar Rei'
  ];
  function agentOf(id) {
    const key = String(id || '');
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 131 + key.charCodeAt(i)) & 0x7fffffff;
    return {
      name: AGENT_NAMES[h % AGENT_NAMES.length],
      grip: Math.round((scoutNoiseOf('agent:' + key) + 1) * 500) / 1000
    };
  }
  /* La comisión del representante tras la mesa del director deportivo
     (F-28 §8): sin él se paga la demanda entera. */
  function agentFeeEff(n) {
    const cfg = NEGCFG();
    const cut = (cfg.agentCut || {})[feedLevel('director')] || 0;
    return Math.round((n.agentFee || 0) * (1 - cut) * 10) / 10;
  }
  /* El agente y su comisión se siembran cuando la mesa entra en el
     tramo del jugador — la demanda nace del precio pactado (o de la
     cláusula). Saves legados en medio de la operación reciben la
     siembra aquí y no en el log. */
  function negSeedAgent(n) {
    if (!n.agent) n.agent = agentOf(n.tid);
    if (n.agentFee == null && (n.agreed || 0) > 0) {
      const cfg = NEGCFG();
      const g = typeof n.agent.grip === 'number' ? n.agent.grip : 0.5;
      n.agentFee = Math.round(n.agreed * ((cfg.agentFeeLo || 0.04) + g * ((cfg.agentFeeHi || 0.10) - (cfg.agentFeeLo || 0.04))) * 10) / 10;
      n.log.push({ k: 'agent', params: { agent: n.agent.name, n: moneyMillions(n.agentFee) } });
    }
  }
  function negPlayerPhase(n, precio) {
    n.phase = 'player'; n.agreed = precio; n.pending = null;
    negSeedAgent(n);
  }
  /* La entrada de mercado por id — la agenda vive en D.transfers (la
     visibilidad la filtra visibleTransfers; la negociación se abre sobre
     la entrada cruda). */
  const transferEntry = tid => (D.transfers || []).find(x => x.id === tid) || null;
  /* La negociación de un jugador: una por entrada y temporada — la
     reabierta reutiliza la ficha (la historia es la conversación). */
  const negFor = tid => negs().find(x => x.tid === tid) || null;
  /* Cláusula de compra de la entrada (F-07): no viaja en el pack — la
     gramática la deriva de la tasación con ruido fijo por jugador, como
     la estimación de medias. Pagarla salta el tramo de club entero. */
  function buyClauseOf(t) {
    const cfg = NEGCFG();
    const k = (cfg.clauseLo || 1.4) + ((scoutNoiseOf(String(t.id)) + 1) / 2) * ((cfg.clauseHi || 1.7) - (cfg.clauseLo || 1.4));
    return Math.max(5, Math.round(t.price * k / 5) * 5);
  }
  /* Lo que el % de futura venta rebaja la demanda: cada punto cedido
     descuenta una fracción de la cifra que el club pide hoy — más si
     el vendedor necesita caja. */
  function negRelief(n) {
    const cfg = NEGCFG();
    let r = clamp(n.sellOn || 0, 0, cfg.sellOnMax || 20) *
      ((cfg.sellOnRelief || 0.008) + (n.needy ? (cfg.sellOnNeedBonus || 0) : 0));
    /* La recompra ofrecida al vendedor (F-28 §11) abarata la demanda:
       el club compra la opción de recuperarlo y la valora más cuanto
       más joven es el jugador. */
    if (n.buyBack) r += (cfg.buyBackRelief || 0.05) + (n.young ? (cfg.buyBackYoungBonus || 0) : 0);
    return r;
  }
  const negAskEff = n => Math.round(n.ask * (1 - negRelief(n)));
  const negFloorEff = n => n.floor * (1 - negRelief(n));
  /* La lectura del secretario del techo oculto (tabla de la spec): el
     top estrecha la horquilla hasta casi el suelo real; el bajo apenas
     orienta; la vacante no lee nada — a ciegas. */
  function negotiationHint(n) {
    const h = (NEGCFG().ceilHint || {})[feedLevel('secretario')];
    if (!h || !n || n.status !== 'open' || n.phase !== 'club') return null;
    const f = negFloorEff(n);
    return { lo: Math.max(5, Math.round(f * h[0] / 5) * 5), hi: Math.max(5, Math.round(f * h[1] / 5) * 5) };
  }
  /* Abrir (o reabrir) la operación sobre una entrada de la agenda. La
     voluntad del vendedor — su petición y su suelo — se siembra UNA vez
     y queda grabada en la negociación: el descuento de apertura del
     secretario se aplica ahí (tabla de la spec). Devuelve la
     negociación | 'locked' | 'signed' | 'refused' | null. */
  function negotiationOpen(tid) {
    const t = transferEntry(tid);
    if (!t) return null;
    if (S.signed.includes(tid)) return 'signed';
    if (!Array.isArray(S.signRefused)) S.signRefused = [];
    if (S.signRefused.includes(tid)) return 'refused';
    const cfg = NEGCFG();
    const week = (S.results || []).length;
    let n = negFor(tid);
    if (n && n.status === 'open') return n;
    if (n && typeof n.closedUntil === 'number' && n.closedUntil > week) return 'locked';
    if (!n) {
      n = { id: 'ng-' + (negs().length + 1), tid, pid: tid, name: t.name, club: t.club };
      negs().push(n);
    }
    const rep = (typeof t.repOrigen === 'number' && isFinite(t.repOrigen)) ? t.repOrigen : 65;
    const sec = feedLevel('secretario');
    const disc = (cfg.openDiscount || {})[sec] || 0;
    let ask0 = Math.max(5, Math.round(t.price * (cfg.askLo + Math.random() * (cfg.askHi - cfg.askLo)) * (1 - disc) / 5) * 5);
    /* La llamada del agente (F-28 §10) ablanda la apertura: es él quien
       empuja la salida de su jugador. */
    if (agentCalls()[tid]) ask0 = Math.max(5, Math.round(ask0 * (1 - (cfg.agentCallDisc || 0.05)) / 5) * 5);
    let floor = t.price * (cfg.floorLo + Math.random() * (cfg.floorHi - cfg.floorLo));
    const rich = rep >= (cfg.richStr || 78);
    if (rich) floor += t.price * (cfg.richFloorBonus || 0);
    floor = Math.min(floor, ask0 * 0.97); // el suelo nunca cruza la petición
    Object.assign(n, {
      status: 'open', phase: 'club',
      rep, rich, needy: rep <= (cfg.needStr || 62),
      agent: agentOf(tid), agentFee: null,
      young: (t.age || 99) <= (cfg.buyBackYoungAge || 24),
      ask0, ask: ask0, floor: Math.max(5, Math.round(floor)),
      rounds: 0, prounds: 0,
      maxRounds: (cfg.rounds || 3) + (sec === 'top' ? (cfg.roundsTopBonus || 1) : 0),
      lastOffer: 0, terms: 1, sellOn: 0, buyBack: false, wageAsk: 0, agreed: 0, viaClause: false,
      pending: null, closedUntil: 0,
      week, expires: week + (cfg.expiresWeeks || 4),
      log: [{ k: 'open', params: { club: t.club, name: t.name } }]
    });
    return n;
  }
  /* La respuesta del club a una puja: acepta cuando la cifra cubre la
     demanda del momento (el % de futura venta la rebaja en caliente),
     cede un paso del margen si la ve cerca, o corta la conversación si
     la puja insulta o las rondas se agotan. La respuesta se narra en el
     log de la operación y en el feed del secretario. */
  function negResolve(n, bid) {
    const cfg = NEGCFG();
    const week = (S.results || []).length;
    const acepta = precio => {
      negPlayerPhase(n, precio);
      n.log.push({ k: 'accept', params: { club: n.club, n: moneyMillions(precio) } });
      feed('secretario', 'El {club} acepta los {n} millones por {name}: queda cerrar el contrato del jugador.',
        { club: n.club, n: moneyMillions(precio), name: n.name }, 'info', { open: 'negociar', arg: n.tid });
      return true;
    };
    const askEff = negAskEff(n), floorEff = negFloorEff(n);
    if (bid >= askEff) return acepta(bid);
    if (bid < floorEff * 0.80) {
      n.status = 'withdrawn'; n.pending = null; n.closedUntil = week + (cfg.closedWeeks || 6);
      n.log.push({ k: 'withdrawn', params: { club: n.club } });
      feed('secretario', 'El {club} se retira de la negociación por {name}: la oferta quedó muy lejos de lo que piden.',
        { club: n.club, name: n.name }, 'warn', { open: 'fichar' });
      return 'withdrawn';
    }
    n.rounds++;
    const jit = cfg.stepJit || [0.85, 1.15];
    const paso = (n.ask0 - n.floor) / (cfg.rounds || 3) * (jit[0] + Math.random() * (jit[1] - jit[0]));
    n.ask = Math.max(n.floor, n.ask - paso);
    const askEff2 = negAskEff(n);
    if (bid >= askEff2 || (n.needy && bid >= floorEff)) return acepta(bid);
    if (n.rounds >= n.maxRounds) {
      n.status = 'closed'; n.pending = null; n.closedUntil = week + (cfg.closedWeeks || 6);
      n.log.push({ k: 'broken', params: { club: n.club } });
      addNews('Las negociaciones entre el {u} y el {club} por {name} se rompen: no hay acuerdo en el precio.',
        { u: TEAM[U].name, club: n.club, name: n.name }, 'Fichajes');
      feed('secretario', 'Las negociaciones por {name} se rompen: el {club} no baja más y se agotaron las rondas.',
        { name: n.name, club: n.club }, 'warn', { open: 'fichar' });
      return 'closed';
    }
    n.pending = null;
    n.log.push({ k: 'counter', params: { n: moneyMillions(askEff2), r: n.rounds, m: n.maxRounds } });
    feed('secretario', 'El {club} contraoferta: pide {n} millones por {name}.',
      { club: n.club, n: moneyMillions(askEff2), name: n.name }, 'info', { open: 'negociar', arg: n.tid });
    return 'counter';
  }
  /* Oferta del tramo 1 (traspaso): cantidad + plazos + % de futura
     venta. La directiva no firma lo que el presupuesto no cubre (la
     cifra con el interés de los plazos ya incluido). Con director
     deportivo la respuesta del club llega en el acto; sin él la oferta
     queda enviada y el club contesta en la siguiente jornada — «el club
     vendedor responde antes» de la tabla de la spec. Devuelve
     true|'counter'|'withdrawn'|'closed'|'waiting'|false. */
  function negotiationOffer(negId, bid, opts) {
    const cfg = NEGCFG();
    const n = (typeof negId === 'object' && negId) ? negId : (negs().find(x => x.id === negId) || negFor(negId));
    if (!n || n.status !== 'open' || n.phase !== 'club' || n.pending) return false;
    const week = (S.results || []).length;
    if (n.expires <= week) { n.status = 'expired'; return false; }
    bid = Math.round(Number(bid));
    if (!(bid > 0)) return false;
    const o = opts || {};
    const terms = clamp(Math.round(Number(o.terms) || 1), 1, cfg.termMax || 3);
    /* El % de futura venta y la recompra solo entran en la conversación
       con director deportivo (tabla de la spec: él desbloquea las
       variables complejas — F-28 §11). */
    const sellOn = (S.staff2 && S.staff2.director)
      ? clamp(Math.round(Number(o.sellOn) || 0), 0, cfg.sellOnMax || 20)
      : 0;
    const buyBack = !!(S.staff2 && S.staff2.director && o.buyBack);
    const rate = (cfg.termRate || {})[feedLevel('financiero')] || 0;
    if (bid * (1 + rate * (terms - 1)) > S.budget) return false;
    n.terms = terms; n.sellOn = sellOn; n.buyBack = buyBack; n.lastOffer = bid;
    n.log.push({ k: 'bid', params: { n: moneyMillions(bid), bb: buyBack } });
    if (S.staff2 && S.staff2.director) return negResolve(n, bid);
    n.pending = { bid };
    n.log.push({ k: 'sent', params: {} });
    feed('secretario', 'Oferta de {n} millones por {name} enviada al {club}: sin director deportivo la respuesta tardará unos días.',
      { n: moneyMillions(bid), name: n.name, club: n.club }, 'info', { open: 'negociar', arg: n.tid });
    return 'waiting';
  }
  /* El clausulazo comprador (regla 5 de la spec): pagar la cláusula de
     la entrada salta el tramo de club entero — no hay regateo ni veto —
     y queda solo el contrato del jugador. */
  function negotiationClause(negId) {
    const n = negFor(negId) || negs().find(x => x.id === negId);
    if (!n || n.status !== 'open' || n.phase !== 'club') return false;
    const t = transferEntry(n.tid);
    if (!t) return false;
    const week = (S.results || []).length;
    if (n.expires <= week) { n.status = 'expired'; return false; }
    const price = buyClauseOf(t);
    if (price > S.budget || price > S.money) return false;
    n.viaClause = true;
    negPlayerPhase(n, price);
    n.terms = 1; n.sellOn = 0; n.buyBack = false;
    n.log.push({ k: 'clause', params: { n: moneyMillions(price) } });
    feed('secretario', 'Ejecutada la cláusula de {name} por {n} millones: el {club} no puede negociar — queda el contrato del jugador.',
      { name: n.name, n: moneyMillions(price), club: n.club }, 'info', { open: 'negociar', arg: n.tid });
    return true;
  }
  /* Tramo 2 — el contrato del jugador: ficha semanal y años. El
     representante compara con el mercado (marketWage): por debajo del
     suelo ni contesta; entre el suelo y la referencia contraoferta —
     con las mismas rondas que el tramo de club; a partir de la
     referencia el jugador decide con la gramática viva de sign()
     (reputación del proyecto contra la de su club, una respuesta por
     temporada). Devuelve true|'counter'|'refused'|false. */
  function negotiationContract(negId, wage, years, promiseRole) {
    const n = negFor(negId) || negs().find(x => x.id === negId);
    if (!n || n.status !== 'open' || n.phase !== 'player') return false;
    const t = transferEntry(n.tid);
    if (!t) { n.status = 'expired'; return false; }
    const cfg = NEGCFG();
    const week = (S.results || []).length;
    if (n.expires <= week) { n.status = 'expired'; return false; }
    wage = Math.round(Number(wage) * 10) / 10;
    years = clamp(Math.round(Number(years) || 3), 1, 6);
    if (!(wage > 0)) return false;
    /* F-28 §7-§9: la mesa del jugador la lleva su agente — save legado
       a mitad de la operación recibe aquí la siembra de la comisión. */
    negSeedAgent(n);
    /* F2-4: el rol prometido es moneda del tramo — garantizarle un
       sitio baja la ficha de referencia que exige su representante.
       F-28 §9: el agente duro la sube — su jugador no firma por la
       ficha de mercado. */
    const disc = (VCFG().promDisc || {})[promiseRole] ?? 0;
    const grip = n.agent && typeof n.agent.grip === 'number' ? n.agent.grip : 0;
    const hard = grip >= (cfg.agentHard ?? 0.66);
    const ref = marketWage(t.med, t.age) * (1 - disc) * (1 + (hard ? grip * (cfg.agentWageBump || 0.18) : 0));
    const rompe = key => {
      n.status = 'refused'; n.pending = null;
      /* Enfado del jugador si la operación fracasa sin director que lo
         gestione (tabla de la spec): no quiere saber nada esta
         temporada. */
      if (!(S.staff2 || {}).director && !S.signRefused.includes(n.tid)) S.signRefused.push(n.tid);
      addNews(key, { name: n.name, u: TEAM[U].name }, 'Fichajes');
      feed('secretario', key, { name: n.name, u: TEAM[U].name }, 'warn', { open: 'fichar' });
      return 'refused';
    };
    if (wage < ref * (cfg.wageFloor || 0.85)) {
      return rompe('{name} rechaza la oferta del {u}: la ficha propuesta ni siquiera cubre su salario actual.');
    }
    if (wage < ref) {
      n.prounds = (n.prounds || 0) + 1;
      if (n.prounds >= n.maxRounds) {
        return rompe('{name} rompe las negociaciones con el {u}: el contrato no le convence.');
      }
      const demanda = Math.round(ref * (1 + Math.random() * ((cfg.wageCounterHi || 1.15) - 1)) * 10) / 10;
      n.wageAsk = demanda;
      n.log.push({ k: 'wagecounter', params: { n: moneyMillions(demanda), r: n.prounds, m: n.maxRounds, agent: n.agent ? n.agent.name : null } });
      feed('secretario', '{agent} pide {n} millones a la semana por {name}: la ficha ofertada queda corta.',
        { agent: n.agent ? n.agent.name : 'El representante', name: n.name, n: moneyMillions(demanda) }, 'info', { open: 'negociar', arg: n.tid });
      return 'counter';
    }
    /* La voluntad del futbolista — la gramática viva de sign() sin una
       coma: reputación del destino contra la de origen, una respuesta
       por jugador y temporada. La llamada del agente (F-28 §10) es la
       excepción: el jugador se ofreció él — ya dijo que sí. */
    const REP = window.PCF && PCF.evolution && PCF.evolution.reputation;
    if (!agentCalls()[t.id] && REP && typeof t.repOrigen === 'number' && isFinite(t.repOrigen)) {
      const seasonYear = parseInt(D.season, 10) || 2000;
      const roll = REP.signRoll(t.id, seasonYear);
      const pct = REP.signPct(reputationInfo().rep, t.repOrigen, t.med);
      if (roll >= pct) {
        n.status = 'refused'; n.pending = null;
        if (!S.signRefused.includes(n.tid)) S.signRefused.push(n.tid);
        const key = '{name} no quiere fichar por el {u}: prefiere seguir en el {club}.';
        addNews(key, { name: t.name, u: TEAM[U].name, club: t.club }, 'Fichajes');
        feed('secretario', key, { name: t.name, u: TEAM[U].name, club: t.club }, 'warn', { open: 'fichar', arg: t.id });
        return 'refused';
      }
    }
    if (disc) n.promise = promiseRole;
    return signNegotiated(n, t, wage, years);
  }
  /* El cierre de la operación (spec §Datos): el precio pactado se paga
     en `terms` plazos semestrales con el interés implícito por banda
     del financiero — la caja queda comprometida en el ledger programado
     (S.duePayments) y el % de futura venta registrado en S.futureSellOn
     (el cobro real al revender lo cierra F-08). El jugador entra con el
     sueldo y los años NEGOCIADOS, no con los de mercado. */
  function signNegotiated(n, t, wage, years) {
    const cfg = NEGCFG();
    const price = n.agreed;
    const terms = n.terms || 1;
    const rate = (cfg.termRate || {})[feedLevel('financiero')] || 0;
    const total = Math.round(price * (1 + rate * (terms - 1)) * 10) / 10;
    const cuota = Math.round(total / terms * 10) / 10;
    /* La comisión del agente (F-28 §8) se paga en la firma a costa del
       presupuesto y de la caja — la operación no cierra si no cabe. */
    const fee = agentFeeEff(n);
    if (total + fee > S.budget || cuota + fee > S.money) return false;
    const week = (S.results || []).length;
    const y0 = parseInt(D.season, 10) || 2000;
    S.budget -= total + fee;
    const nprice = moneyMillions(total);
    if (terms === 1) {
      ledger('Fichaje de {name}', { name: t.name }, -cuota);
    } else {
      ledger('Fichaje de {name} · plazo {i}/{n}', { name: t.name, i: 1, n: terms }, -cuota);
      for (let i = 2; i <= terms; i++) {
        dues().push({
          week: Math.min(week + (i - 1) * WINTER_ROUND, ROUNDS),
          key: 'Plazo {i}/{n} del traspaso de {name}',
          params: { i, n: terms, name: t.name },
          amount: -cuota
        });
      }
    }
    if (fee > 0) {
      ledger('Comisión del agente de {name}', { name: t.name }, -fee);
      n.log.push({ k: 'agentfee', params: { agent: n.agent ? n.agent.name : '', n: moneyMillions(fee) } });
    }
    if (n.sellOn > 0) sellOns()['f' + t.id] = { pct: n.sellOn, to: t.club };
    /* La recompra pactada con el vendedor (F-28 §11): queda registrada
       su opción de recuperarlo a agreed·buyBackK durante buyBackYears
       temporadas. El juvenil de cantera (scout 'inferior') no entra en
       la plantilla — su derecho no se registra (no hay activo de
       primera al que agarrarse; textura documentada). */
    if (n.buyBack && t.scout !== 'inferior') {
      const bbPrice = Math.max(5, Math.round(n.agreed * (cfg.buyBackK || 1.4) / 5) * 5);
      const tmBb = (D.teams || []).find(tm => tm.name === t.club);
      buyBacks()['f' + t.id] = {
        ours: false, club: t.club, clubId: tmBb ? tmBb.id : null,
        price: bbPrice, until: y0 + (cfg.buyBackYears || 2)
      };
      n.log.push({ k: 'buyback', params: { club: t.club, n: moneyMillions(bbPrice), y: y0 + (cfg.buyBackYears || 2) } });
    }
    S.signed.push(t.id);
    signLogAdd('in', n.viaClause ? 'clausula' : 'fichaje', { name: t.name, club: t.club, country: expZoneOf(t), n: total });
    n.status = 'signed'; n.phase = 'done';
    /* Ojeo inferior: el juvenil va a la cantera, igual que en sign(). */
    if (t.scout === 'inferior') {
      if (!Array.isArray(S.youthPlus)) S.youthPlus = [];
      const yid = t.youthId || ('x-' + t.id);
      if (!youthPool().some(y => y.id === yid)) {
        S.youthPlus.push({ id: yid, name: t.name, short: t.short, pos: t.pos, age: t.age,
          potential: t.potential || 70, club: t.club });
      }
      const key = '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.';
      addNews(key, { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'Fichajes');
      feed('secretario', key, { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'info', { open: 'fichar', arg: t.id });
    } else {
      const used = new Set(S.squad.map(p => p.num));
      let num = 22;
      while (used.has(num)) num++;
      const signing = { id: 'f' + t.id, num, name: t.name, short: t.short, pos: t.pos, med: t.med,
        age: t.age, nat: t.nat, f: t.f || null, moral: 96, form: 95, injured: 0, signed: true,
        trust: VCFG().trustNew ?? 70, wage, contractEnd: y0 + years, contractTotal: years };
      /* El techo transportado del mercado entra también en la plantilla —
         la misma regla que sign(). */
      if (typeof t.potential === 'number' && isFinite(t.potential)) signing.potential = t.potential;
      /* F2-4: el rol prometido en el tramo de contrato viaja al jugador —
         la palabra empieza a contar desde la firma. */
      if (n.promise) signing.promise = { role: n.promise, pj0: 0, week0: week, breach: 0 };
      S.squad.push(signing);
      if (Array.isArray(S.squad18) && S.squad18.length < MAX_CONV) S.squad18.push('f' + t.id);
      const key = n.viaClause
        ? '¡Bombazo! {name} ficha por el {u} tras pagarse su cláusula de rescisión al {club} por {n} millones.'
        : '¡Bombazo! {name} ficha por el {u} procedente del {club} por {n} millones.';
      addNews(key, { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'Fichajes');
      feed('secretario', key, { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'info', { open: 'fichar', arg: t.id });
      careerReportXP(t);
    }
    /* El financiero avisa si la operación compromete las nóminas
       (tabla de la spec): la firma nueva cruza la línea de ingresos
       semanales. */
    const finBand = feedLevel('financiero');
    if ((finBand === 'mid' || finBand === 'top') && weeklyWages() > D.tvIncome + commercialRound()) {
      feed('financiero', 'La operación de {name} compromete las nóminas: ya superan los ingresos semanales del club.',
        { name: t.name }, 'warn', { open: 'caja' });
    }
    n.log.push({ k: 'signed', params: { n: nprice, w: moneyMillions(wage), y: years } });
    return true;
  }
  /* Abandonar la negociación: cierra la operación `closedWeeks` semanas.
     Largarse con el jugador ya en la mesa y sin director que apague el
     fuego tiene precio — se siente mareado y no quiere saber nada más
     esta temporada (tabla de la spec). */
  function negotiationWalk(negId) {
    const n = negFor(negId) || negs().find(x => x.id === negId);
    if (!n || n.status !== 'open') return false;
    const cfg = NEGCFG();
    n.status = 'closed'; n.pending = null;
    n.closedUntil = (S.results || []).length + (cfg.closedWeeks || 6);
    if (n.phase === 'player' && !(S.staff2 || {}).director && !S.signRefused.includes(n.tid)) {
      S.signRefused.push(n.tid);
      addNews('{name} se siente mareado por el {u} y cierra la puerta a un fichaje esta temporada.',
        { name: n.name, u: TEAM[U].name }, 'Fichajes');
    }
    n.log.push({ k: 'walk', params: {} });
    return true;
  }
  /* El pulso semanal de la negociación (F-07): los plazos firmados
     golpean el ledger en su semana, las respuestas pendientes del club
     llegan sin director deportivo y las operaciones vencen a su plazo.
     Corre en transferWeek ANTES del corte de ventana — el compromiso
     económico no entiende de mercado abierto o cerrado. */
  function negotiationWeek() {
    const cfg = NEGCFG();
    const week = (S.results || []).length;
    const list = dues();
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      if (d.week <= week) { ledger(d.key, d.params || {}, d.amount); list.splice(i, 1); }
    }
    negs().forEach(n => {
      if (n.status !== 'open') return;
      if (n.pending) {
        const bid = n.pending.bid;
        n.pending = null;
        negResolve(n, bid);
      }
      if (n.status === 'open' && n.expires <= week) {
        n.status = 'expired'; n.pending = null;
        n.closedUntil = week + (cfg.closedWeeks || 6);
        n.log.push({ k: 'expired', params: {} });
        feed('secretario', 'El plazo para negociar por {name} expiró: el {club} retira la operación de la mesa.',
          { name: n.name, club: n.club }, 'warn', { open: 'fichar' });
      }
    });
  }

  /* ---------- agentes y recompra (factory F-28, spec negociacion §7-§14) ---------- */

  /* La llamada del agente (F-28 §10): en ventana, un representante
     ofrece a su jugador al club aunque la red de ojeadores no lo haya
     rastreado — la entrada se revela en la agenda, la apertura sale
     rebajada (agentCallDisc en negotiationOpen) y el jugador ya dijo
     que sí. Un intento por semana; si la agenda está completa no hay
     a quién ofrecer. */
  function agentCallWeek() {
    const cfg = NEGCFG();
    if (Math.random() * 100 >= (cfg.agentCallPct || 6)) return;
    const vis = new Set(visibleTransfers().map(t => t.id));
    const ocultos = (D.transfers || []).filter(t => !vis.has(t.id)
      && !(S.signed || []).includes(t.id) && !agentCalls()[t.id]);
    if (!ocultos.length) return;
    const t = ocultos[Math.floor(Math.random() * ocultos.length)];
    agentCalls()[t.id] = (S.results || []).length;
    const ag = agentOf(t.id);
    feed('director', '{agent} te ofrece a {name} del {club}: su jugador quiere salir y el club escucha.',
      { agent: ag.name, name: t.name, club: t.club }, 'info', { open: 'fichar', arg: t.id });
  }

  /* El pulso de las recompras (F-28 §12/§14): las cláusulas vencidas por
     el calendario se limpian en silencio (un derecho que caduca no es
     noticia) y, en ventana, el club que vendió con recompra puede
     ejercerla — venta forzosa al precio pactado, sin veto: el clausulazo
     dirigido de la spec, con la narración del de F-06. La nuestra
     (ours:true) solo la ejecuta el usuario desde Salidas. */
  function buyBackWeek() {
    const cfg = NEGCFG(), T = transfers();
    const week = (S.results || []).length;
    const y0 = parseInt(D.season, 10) || 2000;
    const bb = buyBacks();
    const open = transferWindowOpen();
    for (const pid of Object.keys(bb)) {
      const b = bb[pid];
      if (!b || (b.until || 0) <= y0) { delete bb[pid]; continue; }
      if (b.ours) continue;
      const p = player(pid);
      if (!p) { delete bb[pid]; continue; }
      if (!open || Math.random() * 100 >= (cfg.buyBackCpuPct || 4)) continue;
      T.seq = (T.seq || 0) + 1;
      const tm = (D.teams || []).find(x => x.id === b.clubId || x.name === b.club);
      const o = {
        id: 'bb-' + T.seq, pid: p.id, name: p.name, short: p.short || p.name,
        pos: p.pos, med: p.med, age: p.age,
        clubId: tm ? tm.id : (b.clubId || b.club), clubName: b.club,
        clubStr: tm ? tm.strength : null,
        amount: b.price, value: saleValueOf(p), listed: !!T.listed[p.id],
        week, expires: week, status: 'open', log: []
      };
      T.offers.push(o);
      saleComplete(o, p, b.price, {
        ledgerKey: 'Recompra de {name} por el {club}',
        newsKey: 'El {club} ejecuta la cláusula de recompra de {name} por {n} millones: la operación no admitía veto.',
        urg: 'urgent'
      });
      delete bb[pid];
    }
  }

  /* Ejecutar la recompra a favor (F-28 §13): el jugador vendido con
     cláusula vuelve al precio pactado — sin veto ni nueva tirada de
     voluntad (él ya la firmó al salir). En ventana, con presupuesto y
     caja, y sacándolo del índice vivo del comprador — vuelve con la
     media actual y la edad avanzada. */
  function buyBackExercise(pid) {
    const b = buyBacks()[pid];
    if (!b || !b.ours || !b.snap) return false;
    const y0 = parseInt(D.season, 10) || 2000;
    if ((b.until || 0) <= y0) return false;
    if (!transferWindowOpen()) return false;
    if (player(pid) || b.price > S.budget || b.price > S.money) return false;
    let med = b.snap.med || 65;
    const dst = D.leaguePlayers && D.leaguePlayers[b.clubId];
    if (Array.isArray(dst)) {
      const mq = /Q\d+/.exec(String(pid || ''));
      const i = dst.findIndex(x => (mq && x.q === mq[0]) || x.s === b.snap.short || x.s === b.snap.name);
      if (i >= 0) { if (typeof dst[i].med === 'number') med = dst[i].med; dst.splice(i, 1); }
    }
    const age = (b.snap.age || 28) + Math.max(0, y0 - (b.snap.y0 || y0));
    S.budget -= b.price;
    ledger('Recompra de {name} al {club}', { name: b.snap.name, club: b.club }, -b.price);
    const used = new Set(S.squad.map(x => x.num));
    let num = 22;
    while (used.has(num)) num++;
    const back = { id: pid, num, name: b.snap.name, short: b.snap.short || b.snap.name,
      pos: b.snap.pos, med, age, nat: b.snap.nat || null, f: b.snap.f || null,
      moral: 94, form: 93, injured: 0, signed: true, trust: VCFG().trustNew ?? 70,
      wage: marketWage(med, age), contractEnd: contractEndFor(med, age, med, pid) };
    contractSeal(back);
    S.squad.push(back);
    signLogAdd('in', 'recompra', { name: b.snap.name, club: b.club, n: b.price });
    if (Array.isArray(S.squad18) && S.squad18.length < MAX_CONV) S.squad18.push(pid);
    const key = 'El {u} ejecuta la recompra de {name}: vuelve del {club} por {n} millones.';
    addNews(key, { u: TEAM[U].name, name: b.snap.name, club: b.club, n: moneyMillions(b.price) }, 'Fichajes');
    feed('director', key, { u: TEAM[U].name, name: b.snap.name, club: b.club, n: moneyMillions(b.price) }, 'info', { open: 'salidas' });
    delete buyBacks()[pid];
    return true;
  }

  /* Lectura para Salidas: los derechos vivos en las dos direcciones —
     la nuestra con su viabilidad honesta (ventana, presupuesto y caja),
     la del vendedor como aviso de que puede llevárselo. */
  function buyBackList() {
    const y0 = parseInt(D.season, 10) || 2000;
    const open = transferWindowOpen();
    return Object.keys(buyBacks()).map(pid => {
      const b = buyBacks()[pid];
      const p = player(pid);
      return {
        pid, ours: !!b.ours, club: b.club, clubId: b.clubId || null,
        price: b.price, until: b.until,
        pos: b.ours ? ((b.snap && b.snap.pos) || null) : (p ? p.pos : null),
        med: b.ours ? ((b.snap && b.snap.med != null ? b.snap.med : null)) : (p ? p.med : null),
        name: b.ours ? (b.snap ? b.snap.name : pid) : (p ? p.name : pid),
        can: !!b.ours && open && (b.until || 0) > y0 && b.price <= S.budget && b.price <= S.money
      };
    }).filter(b => (b.until || 0) > y0);
  }
  const buyBackOf = pid => buyBacks()[pid] || null;

  /* ---------- banca del club: créditos e inversiones (factory F-09) ----------
     Spec finanzas: el club pide créditos por tramos abiertos por su
     reputación (los bancos solo firman grande a los clubes grandes) y
     los devuelve en cuotas semanales automáticas por el ledger; máximo
     de créditos vivos y penalización por amortización anticipada sobre
     el capital pendiente — amortizar ahorra el interés que quedaba.
     La inversión es a plazo fijo (una por horizonte) y rescatarla antes
     devuelve el capital sin rendimiento. El financiero negocia las
     condiciones con su conocimiento vivo: credito_mejor rebaja el
     interés hasta loanRateFx puntos e inversiones_rentables sube el
     rendimiento hasta invYieldFx (consumidores loanTerms/invTerms — los
     FX huérfanos del catálogo por fin rinden); la vacante deja el
     interés máximo y cierra la inversión. La caja en negativo acumula
     `red` — semanas seguidas en números rojos, materia prima del cese
     económico de la directiva. */
  const FINCFG = () => (window.STAFFDEF && STAFFDEF.FIN) || {};
  const finance = () => {
    if (!S.finance || typeof S.finance !== 'object') S.finance = { loans: [], inv: [], seq: 0, red: 0 };
    if (!Array.isArray(S.finance.loans)) S.finance.loans = [];
    if (!Array.isArray(S.finance.inv)) S.finance.inv = [];
    if (typeof S.finance.seq !== 'number') S.finance.seq = S.finance.loans.length + S.finance.inv.length;
    if (typeof S.finance.red !== 'number') S.finance.red = 0;
    /* Serie semanal del saldo (F-34): alimenta el gráfico de la Caja.
       Vacía en legados = sin puntos que pintar, migración cero. */
    if (!Array.isArray(S.finance.hist)) S.finance.hist = [];
    /* Buckets semanales por categoría (PV-13): la hoja «Ingresos y
       gastos» los acumula en el propio ledger; vacío en legados =
       temporada sin desglose, migración cero. */
    if (!S.finance.weeks || typeof S.finance.weeks !== 'object') S.finance.weeks = {};
    return S.finance;
  };
  const loanRateNow = () => Math.max(0.05, (FINCFG().loanRate || 0.20) - (FINCFG().loanRateFx || 0) * staffFx('credito_mejor'));
  /* Los tramos con las condiciones del momento: el banco abre por
     reputación y el financiero aprieta el interés. Consumidor declarado
     del fx credito_mejor en stafftree. */
  function loanTerms() {
    const cfg = FINCFG(), rep = reputationInfo().rep, rate = loanRateNow();
    const weeks = cfg.loanWeeks || 20;
    return (cfg.tranches || []).map(tr => ({
      amount: tr.amount, needRep: tr.rep || 0,
      open: rep >= (tr.rep || 0),
      rate: Math.round(rate * 1000) / 10,
      weekly: Math.round(tr.amount * (1 + rate) / weeks * 10) / 10,
      total: Math.round(tr.amount * (1 + rate) * 10) / 10
    }));
  }
  function loanTake(amount) {
    const cfg = FINCFG(), F = finance();
    const tr = loanTerms().find(x => x.amount === amount);
    if (!tr || !tr.open || F.loans.length >= (cfg.loanMax || 2)) return false;
    F.seq++;
    F.loans.push({ id: 'cr-' + F.seq, principal: tr.amount, weekly: tr.weekly, left: cfg.loanWeeks || 20, total: tr.total, rate: tr.rate });
    ledger('Crédito bancario de {n} millones', { n: moneyMillions(tr.amount) }, tr.amount);
    feed('financiero', 'El banco concede el crédito de {n} millones: {w} cuotas semanales de {c}.',
      { n: moneyMillions(tr.amount), w: cfg.loanWeeks || 20, c: moneyMillions(tr.weekly) }, 'info', { open: 'caja' });
    return true;
  }
  /* Lo que cuesta cancelar un crédito hoy: el capital que queda más la
     penalización — se ahorra el interés de las cuotas que no correrán. */
  function loanPayoff(id) {
    const cfg = FINCFG(), ln = finance().loans.find(x => x.id === id);
    if (!ln) return null;
    const capital = Math.round(ln.principal * ln.left / (cfg.loanWeeks || 20) * 10) / 10;
    return { capital, penalty: Math.round(capital * (cfg.earlyPenalty || 0.05) * 10) / 10 };
  }
  function loanAmortize(id) {
    const F = finance(), ln = F.loans.find(x => x.id === id);
    const p = loanPayoff(id);
    if (!ln || !p) return false;
    const total = Math.round((p.capital + p.penalty) * 10) / 10;
    if (total > S.money) return false;
    F.loans.splice(F.loans.indexOf(ln), 1);
    ledger('Amortización anticipada del crédito: {n} de capital más {p} de penalización',
      { n: moneyMillions(p.capital), p: moneyMillions(p.penalty) }, -total);
    return true;
  }
  /* Los plazos de inversión con su rendimiento del momento: el
     financiero gestiona el excedente (consumidor del fx
     inversiones_rentables) y la vacante lo cierra — sin profesional el
     club no gestiona inversiones, regla honesta de la spec. */
  function invTerms() {
    const cfg = FINCFG();
    if (!S.staff2 || !S.staff2.financiero) return [];
    const bonus = (cfg.invYieldFx || 0) * staffFx('inversiones_rentables');
    return (cfg.invWeeks || []).map((w, i) => ({
      weeks: w,
      yield: Math.round((((cfg.invYield || [])[i] || 0) + bonus) * 1000) / 1000
    }));
  }
  function invMake(amount, weeks) {
    const F = finance();
    const plan = invTerms().find(p => p.weeks === weeks);
    if (!plan || !(amount > 0) || amount > S.money) return false;
    if (F.inv.some(x => x.weeks === weeks)) return false;
    F.seq++;
    F.inv.push({ id: 'iv-' + F.seq, amount: Math.round(amount * 10) / 10, weeks, y: plan.yield, ends: (S.results || []).length + weeks });
    ledger('Inversión a plazo de {n} millones ({w} semanas)', { n: moneyMillions(amount), w: weeks }, -amount);
    return true;
  }
  function invCancel(id) {
    const F = finance(), iv = F.inv.find(x => x.id === id);
    if (!iv) return false;
    F.inv.splice(F.inv.indexOf(iv), 1);
    ledger('Rescate anticipado de la inversión de {n} millones (sin rendimiento)', { n: moneyMillions(iv.amount) }, iv.amount);
    return true;
  }
  /* El pulso semanal de la banca: las cuotas golpean el ledger en la
     misma cadencia que las nóminas, las inversiones vencen devolviendo
     capital + rendimiento y la caja en negativo acumula semanas rojas
     (la racha se rompe al volver a positivo). Corre en playLiga junto
     al resto de la semana económica. */
  function financeWeek(tag, wk) {
    const F = finance(), week = (S.results || []).length;
    for (let i = F.loans.length - 1; i >= 0; i--) {
      const ln = F.loans[i];
      ledger('Cuota del crédito {tag}', { tag }, -ln.weekly, wk);
      if (--ln.left <= 0) {
        F.loans.splice(i, 1);
        feed('financiero', 'Crédito cancelado: el préstamo de {n} millones quedó pagado con la última cuota.',
          { n: moneyMillions(ln.principal) }, 'info', { open: 'caja' });
      }
    }
    for (let i = F.inv.length - 1; i >= 0; i--) {
      const iv = F.inv[i];
      if (iv.ends > week) continue;
      const dev = Math.round(iv.amount * (1 + iv.y) * 10) / 10;
      F.inv.splice(i, 1);
      ledger('Vencimiento de la inversión: {n} millones de vuelta a caja', { n: moneyMillions(dev) }, dev, wk);
      feed('financiero', 'La inversión a {w} semanas venció: {n} millones de vuelta a caja.',
        { w: iv.weeks, n: moneyMillions(dev) }, 'info', { open: 'caja' });
    }
    /* El plan de austeridad firmado en la bandeja (F2-2): el recorte de
       nóminas entra como ingreso contable cada jornada que dure. */
    if (S.dilAusterity && S.dilAusterity.left > 0) {
      S.dilAusterity.left--;
      ledger('Plan de austeridad {tag}', { tag }, Math.round(weeklyWages() * (S.dilAusterity.cut || 0) * 10) / 10, wk);
    }
    if (S.money < 0) {
      F.red++;
      feed('financiero', 'La caja está en números rojos: {n} semanas seguidas en negativo.',
        { n: F.red }, 'urgent', { open: 'caja' });
    } else F.red = 0;
    /* Punto de la curva de caja (F-34): un saldo por jornada jugada,
       tope una temporada — el gráfico de la Caja lo dibuja tal cual. */
    F.hist.push({ w: week, m: Math.round(S.money * 10) / 10 });
    if (F.hist.length > 42) F.hist.splice(0, F.hist.length - 42);
  }
  /* La previsión de caja (spec finanzas regla 3): el financiero proyecta
     el saldo a 4/8/12 semanas sumando los flujos que la jornada ya tiene
     — tele + comercial − nóminas, la taquilla estimada de los partidos
     en casa que vienen en el calendario, las cuotas vivas de los
     créditos y los vencimientos de las inversiones. Las obras no entran:
     se pagan al adjudicarse, no hay flujo de obra diferido que
     proyectar. La banda se entrega con horquilla por el oficio del
     empleado — el fx prevision la estrecha de ±30% a ±8% (consumidor
     cashForecast) — y la antelación de rojos crece con la planificación:
     de 1 semana de margen a 4. La vacante NO proyecta (null): sin
     profesional la pantalla dice «sin previsión». */
  function cashForecast() {
    if (!S.staff2 || !S.staff2.financiero) return null;
    const F = finance(), week = (S.results || []).length;
    const fx = Math.min(staffFx('prevision'), 1);
    const band = 0.30 - 0.22 * fx;
    const margin = 1 + Math.round(3 * fx);
    const rec = D.tvIncome + commercialRound() - weeklyWages();
    const gate = gateEstimate().income;
    const cuotas = F.loans.map(ln => ({ w: ln.weekly, n: ln.left }));
    const venc = F.inv.map(iv => ({ at: iv.ends - week, dev: Math.round(iv.amount * (1 + iv.y) * 10) / 10 }));
    const flow = i => {
      const r = week + i - 1;
      if (r >= SCHEDULE.length) return 0;
      let f = rec + ((SCHEDULE[r] || []).some(m => m.h === U) ? gate : 0);
      cuotas.forEach(c => { if (i <= c.n) f -= c.w; });
      venc.forEach(v => { if (v.at === i) f += v.dev; });
      return f;
    };
    let redIn = null, sum = 0, i = 0;
    const rows = [4, 8, 12].map(n => {
      while (i < n) {
        i++;
        sum += flow(i);
        if (redIn === null && S.money + sum < 0) redIn = i;
      }
      const mid = Math.round((S.money + sum) * 10) / 10;
      return { weeks: n, mid, lo: Math.round(mid * (1 - band) * 10) / 10, hi: Math.round(mid * (1 + band) * 10) / 10 };
    });
    return { band: Math.round(band * 1000) / 10, margin, redIn, rows };
  }

  /* ---------- bandeja de decisiones (factory F2-2, spec f2-bandeja) ----------
     Los paneles del desk traen dilemas con decisión, no solo avisos: cada
     jornada de liga el cuerpo técnico puede poner 0-2 decisiones sobre la
     mesa — el médico pide precaución con un jugador al borde del alta, el
     secretario trae la oferta seria por una perla, el financiero pide
     recortar la masa salarial. Cada dilema es un hecho del save:
     { id, kind, role, week, expires, status:'open|decided|expired',
       choice, outcome, advice, right, truth, impact, pid/offerId, params }.
     · 2-3 opciones con consecuencia real y diferida (moral, lesión,
       dinero, confianza de la junta) — grabada en el save;
     · la recomendación del empleado origen tiene puntería por banda: la
       verdad se siembra y su diagnóstico la lee con probabilidad acc
       (top ~80%, novato ~55% — el dilema solo se levanta cuando él ve
       el problema, así que la medida honesta es P(verdad | levantado));
       la vacante no genera dilemas;
     · frecuencia controlada (spawnPct por jornada, máx maxNew nuevos y
       maxOpen vivos) y caducidad: decidir tarde también es decidir —
       el silencio aplica el default narrado;
     · el asistente ordena la bandeja por impacto estimado con error
       por banda (nivel bajo → ordena mal; vacante → orden de llegada);
     · el alta forzada queda en el jugador (`p.dilRisk`) y se juzga
       cuando juega: recaída si la verdad era 'agravada', heroico si el
       médico se equivocó — honesto en los dos sentidos. */
  const DILCFG = () => (window.STAFFDEF && STAFFDEF.DILEMMA) || {
    spawnPct: 40, maxOpen: 3, maxNew: 2, expires: 2, histKeep: 12,
    acc: { low: 0.55, mid: 0.65, top: 0.80 },
    orderErr: { low: 0.55, mid: 0.20, top: 0.04 },
    relapsePct: 0.5, riskWeeks: 3, relapseLo: 3, relapseHi: 6,
    heroForm: 4, heroMoral: 6, relapseMoral: 6,
    pearlAge: 23, pearlRatio: 0.95,
    runwayOn: 8, runwayHard: 4,
    austWeeks: 4, austCut: 0.08, austMoral: 3,
    confHit: 3, listMoral: 4, keepMoral: 3, coolNominas: 4,
  };
  const dilemmas = () => {
    if (!Array.isArray(S.dilemmas)) S.dilemmas = [];
    if (typeof S.dilSeq !== 'number') S.dilSeq = S.dilemmas.length;
    if (!S.dilAusterity || typeof S.dilAusterity !== 'object') S.dilAusterity = { left: 0, cut: 0 };
    return S.dilemmas;
  };
  const dilemmaFor = id => dilemmas().find(d => d.id === id) || null;
  const dilemmaPending = () => dilemmas().filter(d => d.status === 'open').length;
  /* Puntería del empleado origen (tabla rol-nivel-efecto de la spec):
     null en la vacante — un puesto sin cubrir no levanta dilemas. */
  const dilAcc = role => {
    const band = feedLevel(role);
    return band === 'vac' ? null : ((DILCFG().acc || {})[band] || 0.6);
  };
  /* Su lectura de la verdad: la acierta con probabilidad acc. */
  const dilRead = (acc, truth) => Math.random() < acc ? truth : !truth;
  /* Dedupe: el pid solo tapa los vivos (una lesión nueva trae dilema
     nuevo); la oferta tapa siempre (una oferta no pregunta dos veces);
     el tipo con memoria de enfriamiento (nominas) no vuelve en cool
     jornadas desde su último cierre. */
  const dilOpenFor = pid => dilemmas().some(d => d.status === 'open' && d.pid === pid && d.kind === 'medico');
  const dilOfferSeen = oid => dilemmas().some(d => d.offerId === oid);
  const dilKindCool = (kind, cool) => {
    const week = (S.results || []).length;
    return dilemmas().some(d => d.kind === kind && d.status !== 'open' && week - (d.closedAt || d.week) < cool);
  };
  function dilPush(d) {
    const D = dilemmas();
    S.dilSeq = (S.dilSeq || 0) + 1;
    const week = (S.results || []).length;
    const rec = {
      id: 'dil-' + S.dilSeq, week, expires: week + (DILCFG().expires || 2),
      status: 'open', choice: null, outcome: null, ...d
    };
    D.unshift(rec);
    return rec;
  }
  /* El médico pide precaución con un jugador al borde del alta: forzar
     la vuelta puede acabar en recaída — o en partido heroico si el
     parte era demasiado prudente. La verdad se siembra (relapsePct) y
     el dilema solo se levanta si él ve el riesgo. */
  function mkDilMedico() {
    const acc = dilAcc('medico');
    if (acc == null) return null;
    const cands = S.squad.filter(p => p.injured === 1 && !p.dilRisk && !dilOpenFor(p.id));
    if (!cands.length) return null;
    const p = pick(cands);
    const truth = Math.random() < (DILCFG().relapsePct || 0.5) ? 'agravada' : 'ok';
    if (dilRead(acc, truth === 'agravada') !== true) return null;
    const d = dilPush({
      kind: 'medico', role: 'medico', pid: p.id, name: p.name,
      advice: 'prudencia', right: truth === 'agravada', truth,
      impact: p.med || 65,
      params: { p: p.name }
    });
    feed('medico', 'El médico desaconseja convocar a {p}: forzar su vuelta puede acabar en recaída. Decide en la bandeja.',
      { p: p.name }, 'warn', { open: 'bandeja', arg: d.id }, 'dil:' + d.id);
    return d;
  }
  /* La oferta por la perla: el secretario la trae cuando el precio es
     serio (≥ pearlRatio·valor) y el jugador aún tiene futuro (≤ pearlAge).
     Su lectura dice si merece vender (encima del valor) o retener. */
  function mkDilPerla() {
    const acc = dilAcc('secretario');
    if (acc == null) return null;
    const cfg = DILCFG();
    const o = transfers().offers.find(x => x.status === 'open' && (x.age || 99) <= cfg.pearlAge
      && x.amount >= x.value * cfg.pearlRatio && !dilOfferSeen(x.id));
    if (!o) return null;
    const truth = o.amount >= o.value ? 'buena' : 'baja';
    const advice = dilRead(acc, truth === 'buena') ? 'vender' : 'esperar';
    const right = (advice === 'vender') === (truth === 'buena');
    const d = dilPush({
      kind: 'perla', role: 'secretario', offerId: o.id, pid: o.pid, name: o.name,
      advice, right, truth,
      impact: Math.round(o.amount / 10),
      params: { p: o.name, club: o.clubName, n: moneyMillions(o.amount), v: moneyMillions(o.value) }
    });
    feed('secretario', 'El {club} ofrece {n} millones por {p}: una perla que aún puede crecer. ¿Vendes? Decide en la bandeja.',
      { club: o.clubName, n: moneyMillions(o.amount), p: o.name }, 'warn', { open: 'bandeja', arg: d.id }, 'dil:' + d.id);
    return d;
  }
  /* El financiero pide recortar la masa salarial: salta con la pista de
     caja corta (runway < runwayOn semanas de nómina) o tras números
     rojos. Sugiere al mejor pagado con relevo natural y su lectura dice
     si hace falta apretar de verdad o es ruido de despacho. */
  function mkDilNominas() {
    const acc = dilAcc('financiero');
    if (acc == null) return null;
    const cfg = DILCFG(), F = finance();
    if (dilKindCool('nominas', cfg.coolNominas || 4)) return null;
    const wages = weeklyWages();
    if (!(wages > 0)) return null;
    const runway = Math.max(0, S.money) / wages;
    const red = (F.red || 0) >= 1;
    if (!red && runway >= cfg.runwayOn) return null;
    const truth = (red || runway < cfg.runwayHard) ? 'apretar' : 'aire';
    const sugg = S.squad
      .filter(p => !p.loanFrom && S.squad.filter(q => q.pos === p.pos && !q.injured).length >= 3)
      .sort((a, b) => wageOf(b) - wageOf(a))[0] || null;
    const advice = dilRead(acc, truth === 'apretar') ? 'austeridad' : 'aguantar';
    const right = (advice === 'austeridad') === (truth === 'apretar');
    const save = Math.round(wages * cfg.austCut * cfg.austWeeks);
    const d = dilPush({
      kind: 'nominas', role: 'financiero', pid: sugg ? sugg.id : null, name: sugg ? sugg.name : null,
      advice, right, truth,
      impact: Math.round(save / 5),
      params: {
        n: Math.max(1, Math.round(runway)), p: sugg ? sugg.name : '',
        pct: Math.round(cfg.austCut * 100), w: cfg.austWeeks
      }
    });
    feed('financiero', 'El financiero pide recortar la masa salarial: a este ritmo la caja aguanta unas {n} semanas. Decide en la bandeja.',
      { n: Math.max(1, Math.round(runway)) }, 'warn', { open: 'bandeja', arg: d.id }, 'dil:' + d.id);
    return d;
  }
  /* La firma del míster: cada opción ejecuta su consecuencia real y
     deja constancia en el dilema (choice + outcome) para la historia.
     Devuelve el token del resultado para que la UI narre el toast. */
  function dilemmaDecide(id, opt) {
    const d = dilemmaFor(id), cfg = DILCFG();
    if (!d) return 'no-existe';
    if (d.status !== 'open') return 'cerrado';
    d.status = 'decided';
    d.choice = opt;
    d.closedAt = (S.results || []).length;
    if (d.kind === 'medico') {
      const p = player(d.pid);
      if (!p) { d.outcome = 'muerta'; return 'muerta'; }
      if (opt === 'forzar' && p.injured > 0) {
        p.injured = 0; p.injury = null;
        p.dilRisk = { dil: d.id, truth: d.truth, left: cfg.riskWeeks || 3 };
        d.outcome = 'forzado';
        const key = 'Fuerzas el alta de {p} contra el consejo del médico: la próxima alineación será el juicio.';
        addNews(key, { p: d.name }, 'Enfermería');
        feed('medico', key, { p: d.name }, 'warn', { open: 'bandeja', arg: d.id });
        return 'forzado';
      }
      if (opt === 'forzar' && !p.injured) { d.outcome = 'alta'; return 'alta'; }
      d.outcome = 'prudencia';
      feed('medico', '{p} sigue la recuperación pautada: el alta llegará por su cauce, sin riesgos.',
        { p: d.name }, 'info', { open: 'lesionados', arg: d.pid });
      return 'prudencia';
    }
    if (d.kind === 'perla') {
      const o = transfers().offers.find(x => x.id === d.offerId);
      if (!o || o.status !== 'open') { d.outcome = 'muerta'; return 'muerta'; }
      if (opt === 'vender') {
        const r = transferAccept(d.offerId);
        d.outcome = r === true ? 'vendida' : r === 'refused' ? 'refused' : 'muerta';
        return d.outcome;
      }
      if (opt === 'rechazar') {
        transferReject(d.offerId);
        const p = player(d.pid);
        if (p) p.moral = clamp((p.moral == null ? 85 : p.moral) + (cfg.keepMoral || 3), 30, 99);
        d.outcome = 'rechazada';
        feed('secretario', 'Rechazas la oferta del {club} por {p}: la perla se queda y lo sabe.',
          { club: o.clubName, p: d.name }, 'info', { open: 'plantilla', arg: d.pid });
        return 'rechazada';
      }
      d.outcome = 'espera';
      feed('secretario', 'La oferta del {club} por {p} sigue viva sobre la mesa: decides más tarde.',
        { club: o.clubName, p: d.name }, 'info', { open: 'salidas', arg: d.offerId });
      return 'espera';
    }
    if (d.kind === 'nominas') {
      if (opt === 'listar') {
        const p = d.pid ? player(d.pid) : null;
        if (!p) { d.outcome = 'muerta'; return 'muerta'; }
        transferList(p.id);
        p.moral = clamp((p.moral == null ? 85 : p.moral) - (cfg.listMoral || 4), 30, 99);
        d.outcome = 'listado';
        feed('secretario', '{p} sale a la venta por indicación del club: el vestuario lo nota.',
          { p: p.name }, 'warn', { open: 'salidas', arg: p.id });
        return 'listado';
      }
      if (opt === 'austeridad') {
        S.dilAusterity = { left: cfg.austWeeks || 4, cut: cfg.austCut || 0.08 };
        S.squad.forEach(p => { p.moral = clamp((p.moral == null ? 85 : p.moral) - (cfg.austMoral || 3), 30, 99); });
        d.outcome = 'austeridad';
        feed('financiero', 'Plan de austeridad en marcha: −{pct}% en nóminas durante {w} semanas. La plantilla aprieta los dientes.',
          { pct: Math.round((cfg.austCut || 0.08) * 100), w: cfg.austWeeks || 4 }, 'info', { open: 'caja' });
        return 'austeridad';
      }
      d.outcome = 'aguantado';
      boardApply(-(cfg.confHit || 3));
      feed('financiero', 'Decides aguantar sin recortes: la junta toma nota de que la advertencia quedó sin respuesta.',
        {}, 'warn', { open: 'decisiones' });
      return 'aguantado';
    }
    /* Carrera de empleados (F2-3): la demanda de subida y la oferta de
       fuera. Las dos firman contra la verdad sembrada del profesional —
       y las dos pueden llegar muertas si él ya no está. */
    if (d.kind === 'subida') {
      const emp = S.staff2 && S.staff2[d.empRole];
      if (!emp) { d.outcome = 'muerta'; return 'muerta'; }
      const ccfg = CARCFG();
      if (opt === 'subir') {
        const years = STAFF.renewalYears(emp, contractTargetYear());
        emp.salary = d.demand;
        emp.contractYears = years + 1;
        delete emp.raiseAsk; delete emp.promise;
        emp.demandAsked = false;
        emp.history.push({ ev: S.ev, type: 'subida', years: years, salary: emp.salary });
        addNews('{name} ({role}) renueva con la mejora pedida: {n} millones al año por {y} temporadas más.',
          { name: emp.name, role: empRoleName(d.empRole), n: moneyMillions(emp.salary), y: years }, 'Club');
        d.outcome = 'subida';
        return 'subida';
      }
      if (opt === 'promesa') {
        emp.promise = { until: carWeek() + (ccfg.promiseWeeks || 4), pct: d.pct, demand: d.demand, truth: d.truth };
        emp.raiseAsk = { pct: d.pct, demand: d.demand, dil: d.id };
        emp.history.push({ ev: S.ev, type: 'promesa', until: emp.promise.until });
        feed('director', 'Le prometes a {name} revisar su contrato en {n} jornadas: si la palabra cae, lo recordará.',
          { name: emp.name, n: ccfg.promiseWeeks || 4 }, 'info', { open: 'empleado', arg: d.empRole });
        d.outcome = 'prometida';
        return 'prometida';
      }
      /* mantener: la renovación estándar sigue sobre la mesa — la verdad
         decide si la acepta o anuncia la marcha al expirar. */
      delete emp.raiseAsk;
      emp.demandAsked = true;
      if (d.truth === 'acepta') {
        const years = STAFF.renewalYears(emp, contractTargetYear());
        emp.salary = STAFF.salaryOf(emp);
        emp.contractYears = years + 1;
        emp.history.push({ ev: S.ev, type: 'renovacion', years: years, salary: emp.salary });
        addNews('{name} ({role}) acepta la renovación estándar por {y} temporadas: la subida quedó en conversación.',
          { name: emp.name, role: empRoleName(d.empRole), y: years }, 'Club');
        d.outcome = 'acepta';
        return 'acepta';
      }
      emp.refusedRenew = true;
      addNews('{name} ({role}) anuncia que no renovará: mantener el sueldo le dice lo que el club piensa de su trabajo.',
        { name: emp.name, role: empRoleName(d.empRole) }, 'Club');
      feed('director', '{name} se marchará libre al terminar contrato: la demanda rechazada lo decidió.',
        { name: emp.name }, 'warn', { open: 'empleado', arg: d.empRole });
      d.outcome = 'marcha-anuncia';
      return 'marcha-anuncia';
    }
    if (d.kind === 'pesca') {
      const emp = S.staff2 && S.staff2[d.empRole];
      if (!emp) { d.outcome = 'muerta'; return 'muerta'; }
      if (opt === 'dejar') {
        carLeave(d.empRole, { cause: 'oferta', club: d.club, offer: d.offer });
        d.outcome = 'liberado';
        return 'liberado';
      }
      if (opt === 'contraofertar') {
        /* igualas la oferta — la verdad sembrada pesa menos que tu
           gesto: si ya se quería quedar, queda; si no, el bonus del
           director por banda es la segunda oportunidad honesta. */
        if (d.truth === 'se-queda' || Math.random() < ((CARCFG().retainBonus || {})[feedLevel('director')] || 0)) {
          emp.salary = Math.round(d.offer * 10) / 10;
          emp.history.push({ ev: S.ev, type: 'retenida', salary: emp.salary, club: d.club });
          addNews('{name} acepta la contraoferta y rechaza al {club}: seguirá cobrando {n} millones al año.',
            { name: emp.name, club: d.club, n: moneyMillions(emp.salary) }, 'Club');
          d.outcome = 'retenido';
          return 'retenido';
        }
        emp.salary = Math.round(d.offer * 10) / 10;
        carAnnounceExit(d.empRole, { cause: 'oferta', club: d.club, offer: d.offer, truth: d.truth });
        d.outcome = 'se-marcha';
        return 'se-marcha';
      }
      /* rechazar: la oferta muere sin respuesta salarial — la verdad
         sembrada decide si la lealtad bastaba. */
      if (d.truth === 'se-queda') {
        emp.history.push({ ev: S.ev, type: 'oferta-rechazada', club: d.club });
        const u = emp.univ || {};
        u.lealtad = clamp((u.lealtad || 50) + 3, 10, 99);
        feed('asistente', '{name} rechaza al {club} y se queda: la lealtad pudo más que la prima.',
          { name: emp.name, club: d.club }, 'info', { open: 'empleado', arg: d.empRole });
        d.outcome = 'rechazada';
        return 'rechazada';
      }
      carAnnounceExit(d.empRole, { cause: 'oferta', club: d.club, offer: d.offer, truth: d.truth });
      d.outcome = 'se-marcha';
      return 'se-marcha';
    }
    /* Vestuario (F2-4): el conflicto con sus cuatro salidas — la verdad
       'blando' perdona casi todo y la 'duro' exige oficio: mediar lee la
       banda del psicólogo más la voz del brazalete, alinear pide un
       capitán que mande de verdad, sancionar cierra con cicatriz e
       ignorar solo aplaza el estallido al fester. */
    if (d.kind === 'conflicto') {
      const vcfg = VCFG();
      const ps = (d.pids || []).map(player).filter(Boolean);
      if (!ps.length) { d.outcome = 'muerta'; return 'muerta'; }
      const names = ps.map(p => p.name);
      const capB = capLift() * (vcfg.capMedW ?? 0.2);
      const okLin = () => {
        if (d.truth === 'blando') return Math.random() < 0.75;
        return capLift() * 100 >= (vcfg.capAlign ?? 65) ? Math.random() < 0.8 : Math.random() < 0.3;
      };
      if (opt === 'mediar' || opt === 'alinear') {
        const ok = opt === 'mediar'
          ? (d.truth === 'blando' ? Math.random() < 0.9
            : Math.random() < Math.min(0.95, ((vcfg.medAcc || {})[feedLevel('psicologo')] ?? 0.35) + capB))
          : okLin();
        if (ok) {
          ps.forEach(p => {
            p.moral = clamp((p.moral == null ? 85 : p.moral) + (vcfg.medMoral ?? 5), 30, 99);
            trustAdd(p, vcfg.medTrust ?? 4);
          });
          d.outcome = opt === 'mediar' ? 'mediado' : 'alineado';
          feed('psicologo', opt === 'mediar'
            ? 'La mediación sienta: {p} se reengancha al grupo.'
            : 'El vestuario se alinea y la tensión se desinfla.',
            { p: names[0], q: names[1] || '' }, 'info', { open: 'bandeja', arg: d.id });
          return d.outcome;
        }
        confEstalla(d.sub, d.pids || [], d);
        feed('psicologo', 'La conversación no bastó: el conflicto estalla en el vestuario.',
          { p: names[0], q: names[1] || '' }, 'warn', { open: 'bandeja', arg: d.id });
        return 'estalla';
      }
      if (opt === 'sancionar') {
        ps.forEach(p => {
          p.moral = clamp((p.moral == null ? 85 : p.moral) - (vcfg.sancMoral ?? 6), 30, 99);
          trustAdd(p, -(vcfg.sancTrust ?? 5));
        });
        S.squad.forEach(p => { if (!d.pids.includes(p.id)) p.moral = clamp((p.moral == null ? 85 : p.moral) - 1, 30, 99); });
        d.outcome = 'sancionado';
        feed('psicologo', 'La sanción cierra el asunto por la vía dura: ordena el vestuario, pero deja cicatriz.',
          { p: names[0], q: names[1] || '' }, 'info', { open: 'bandeja', arg: d.id });
        return 'sancionado';
      }
      /* ignorar: nada se resuelve — el foco se pudre en el fester y
         estalla al consumirse el plazo. */
      locker().fester.push({ sub: d.sub, pids: (d.pids || []).slice(), left: vcfg.festerWeeks ?? 3 });
      d.outcome = 'ignorado';
      feed('psicologo', 'Miras para otro lado: la tensión sigue ahí y el vestuario lo sabe.',
        { p: names[0], q: names[1] || '' }, 'info', { open: 'bandeja', arg: d.id });
      return 'ignorado';
    }
    /* Prensa (F2-5): el tono de la comparecencia se firma aquí y se
       juzga con el resultado en pressConfResolve — confiado y
       provocador cargan al vestuario ya (el provocador además sube el
       volumen mediático), el prudente no firma nada y la delegación lee
       el juicio del gabinete por su banda. */
    if (d.kind === 'prensa') {
      const pcfg = PRENSACFG(), pr = press();
      let tone = opt;
      if (opt === 'delegar') {
        const band = feedLevel('comunicacion');
        if (band === 'vac') { d.status = 'open'; d.choice = null; return 'sin-delegado'; }
        const fx = d.matchEv != null ? fixtureAt(d.matchEv) : null;
        const rid = fx ? (fx.h === U ? fx.a : fx.h) : null;
        tone = rid ? pressConfBestTone(rid, band) : 'prudente';
      }
      if (!['confiado', 'prudente', 'provocador'].includes(tone)) { d.status = 'open'; d.choice = null; return 'desconocido'; }
      d.tone = tone;
      const moralHit = tone === 'confiado' ? (pcfg.confMoralConfiado ?? 2) : tone === 'provocador' ? (pcfg.confMoralProvocador ?? 3) : 0;
      if (moralHit) S.squad.forEach(p => { if (!p.intlAway) p.moral = clamp((p.moral == null ? 85 : p.moral) + moralHit, 30, 99); });
      if (tone === 'provocador') pr.heat = clamp(pr.heat + (pcfg.confHeatProvocador ?? 5), 0, 100);
      pr.conf = { ev: d.matchEv, tone, dil: d.id };
      d.outcome = 'convocada';
      const TOAST = {
        confiado: 'Comparecencia confiada: el vestuario sale reforzado y la prensa espera el partido.',
        prudente: 'Comparecencia prudente: perfil bajo, sin titulares que pagar.',
        provocador: 'El míster carga contra el {rv}: el vestuario se enciende y la prensa frota las manos.',
      };
      const tk = TOAST[tone];
      if (d.role !== 'club') feed(d.role, tk, { rv: (d.params && d.params.rv) || '' }, 'info', { open: 'bandeja', arg: d.id });
      return 'convocada-' + tone;
    }
    return 'desconocido';
  }
  /* Decidir tarde también es decidir: el dilema vencido aplica su
     default narrado — la prudencia del médico, la oferta que sigue su
     curso, la alarma del financiero apuntada como ignorada. */
  function dilemmaExpire(d) {
    const cfg = DILCFG();
    d.status = 'expired';
    d.closedAt = (S.results || []).length;
    if (d.kind === 'medico') {
      const p = player(d.pid);
      d.choice = 'prudencia';
      d.outcome = p && !p.injured ? 'alta' : 'prudencia';
      feed('medico', p && !p.injured
        ? 'El alta de {p} llegó por su cauce: la duda se resolvió sola.'
        : 'La duda sobre {p} caducó: seguirá la recuperación natural, sin forzar.',
        { p: d.name }, 'info', { open: 'lesionados', arg: d.pid });
      return;
    }
    if (d.kind === 'perla') {
      d.choice = 'esperar'; d.outcome = 'espera';
      feed('secretario', 'Sin decisión, la oferta del {club} por {p} siguió su curso.',
        { club: d.params && d.params.club, p: d.name }, 'info', { open: 'salidas', arg: d.offerId });
      return;
    }
    /* F2-3 — sin respuesta: la demanda se toma por rechazada (la
       renovación estándar sigue y la verdad habla) y la oferta sigue
       su curso sin contraoferta. */
    if (d.kind === 'subida') {
      const emp = S.staff2 && S.staff2[d.empRole];
      d.choice = 'mantener';
      if (!emp) { d.outcome = 'muerta'; return; }
      delete emp.raiseAsk;
      emp.demandAsked = true;
      if (d.truth === 'acepta') {
        const years = STAFF.renewalYears(emp, contractTargetYear());
        emp.salary = STAFF.salaryOf(emp);
        emp.contractYears = years + 1;
        emp.history.push({ ev: S.ev, type: 'renovacion', years: years, salary: emp.salary });
        d.outcome = 'acepta';
        feed('director', 'Sin respuesta a la demanda, {name} aceptó la renovación estándar: el malentendido se disolvió solo.',
          { name: emp.name }, 'info', { open: 'empleado', arg: d.empRole });
      } else {
        emp.refusedRenew = true;
        d.outcome = 'marcha-anuncia';
        feed('director', 'Sin respuesta a su demanda, {name} anuncia que no renovará: el silencio también fue una respuesta.',
          { name: emp.name }, 'warn', { open: 'empleado', arg: d.empRole });
      }
      return;
    }
    if (d.kind === 'pesca') {
      const emp = S.staff2 && S.staff2[d.empRole];
      d.choice = 'rechazar';
      if (!emp) { d.outcome = 'muerta'; return; }
      if (d.truth === 'se-queda') {
        emp.history.push({ ev: S.ev, type: 'oferta-rechazada', club: d.club });
        d.outcome = 'rechazada';
        feed('asistente', 'La oferta del {club} por {name} murió sin respuesta: él tampoco se movió.',
          { name: emp.name, club: d.club }, 'info', { open: 'empleado', arg: d.empRole });
      } else {
        carAnnounceExit(d.empRole, { cause: 'oferta', club: d.club, offer: d.offer, truth: d.truth });
        d.outcome = 'se-marcha';
      }
      return;
    }
    /* F2-5 — sin respuesta la convocatoria pasa sin comparecencia: la
       prensa anota el silencio de la previa (pressConfResolve la juzga
       con el resultado del día; si el plazo la alcanza antes, queda el
       expediente cerrado igual). */
    if (d.kind === 'prensa') {
      d.outcome = 'ausente';
      if (d.role !== 'club') feed(d.role, 'La convocatoria de prensa antes del {rv} pasó sin respuesta del banquillo.',
        { rv: (d.params && d.params.rv) || '' }, 'info', { open: 'bandeja', arg: d.id });
      return;
    }
    /* F2-4 — sin respuesta el conflicto se toma por ignorado: al fester. */
    if (d.kind === 'conflicto') {
      d.choice = 'ignorar';
      locker().fester.push({ sub: d.sub, pids: (d.pids || []).slice(), left: VCFG().festerWeeks ?? 3 });
      d.outcome = 'ignorado';
      feed('psicologo', 'El asunto de {p} caducó sin respuesta: la tensión se queda pudriéndose en el vestuario.',
        { p: d.name }, 'warn', { open: 'bandeja', arg: d.id });
      return;
    }
    d.choice = 'aguantar'; d.outcome = 'aguantado';
    boardApply(-(cfg.confHit || 3));
    feed('financiero', 'El financiero dejó de insistir: la junta apunta que su alarma quedó sin respuesta.',
      {}, 'warn', { open: 'decisiones' });
  }
  /* La semana de la bandeja (corre tras transferWeek en playLiga):
     caducan los vencidos con su default, mueren los casos resueltos por
     fuera (oferta decidida en la mesa, alta natural) y nacen 0-2 nuevos
     con el orden rotativo del turno — frecuencia controlada de la spec. */
  function dilemmaWeek() {
    const cfg = DILCFG(), D = dilemmas();
    const week = (S.results || []).length;
    D.forEach(d => {
      if (d.status !== 'open') return;
      if (d.kind === 'medico') {
        const p = player(d.pid);
        if (!p || p.injured !== 1) { dilemmaExpire(d); return; }
      }
      if (d.kind === 'perla') {
        const o = transfers().offers.find(x => x.id === d.offerId);
        if (!o || o.status !== 'open') { d.status = 'expired'; d.outcome = 'muerta'; d.closedAt = week; return; }
      }
      /* F2-4: el conflicto sin implicados vivos muere solo (venta,
         lesión larga, salida — el asunto ya no tiene dueño). */
      if (d.kind === 'conflicto') {
        if (!(d.pids || []).some(id => player(id))) { d.status = 'expired'; d.outcome = 'muerta'; d.closedAt = week; return; }
      }
      /* F2-5: la comparecencia que perdió su día (save a medio paso,
         jornada que no llegó) muere con el silencio anotado — el caso
       normal lo cierra pressConfResolve en su partido. Estricto: el
       día del partido aún está viva, la juzga la resolución. */
      if (d.kind === 'prensa' && (d.matchEv == null || d.matchEv < S.ev)) {
        d.status = 'expired'; d.outcome = 'ausente'; d.closedAt = week; return;
      }
      if (d.expires <= week) dilemmaExpire(d);
    });
    /* El historial queda acotado: abiertos + las últimas resueltas. */
    const keep = cfg.histKeep || 12;
    if (D.length > keep) {
      let drop = D.length - keep;
      for (let i = D.length - 1; i >= 0 && drop > 0; i--) {
        if (D[i].status !== 'open') { D.splice(i, 1); drop--; }
      }
    }
    let open = D.filter(d => d.status === 'open').length;
    /* F2-5: la rueda de prensa es asunto EXTERNO — la convocatoria no
       compite con la rotación de dilemas internos (la prensa invita
       cuando el partido lo pide), solo con el cupo de la mesa. */
    if (open < (cfg.maxOpen || 3) && mkDilPrensa()) open++;
    if (open >= (cfg.maxOpen || 3) || Math.random() * 100 >= (cfg.spawnPct || 40)) return;
    const makers = [mkDilMedico, mkDilPerla, mkDilNominas];
    let made = 0;
    for (let i = 0; i < makers.length; i++) {
      if (open + made >= (cfg.maxOpen || 3) || made >= (cfg.maxNew || 2)) break;
      if (makers[(i + week) % makers.length]()) made++;
    }
  }
  /* Siembra forzada de un tipo concreto (harness y contenido futuro):
     mismas reglas de elegibilidad y lectura, sin la compuerta de
     frecuencia — devuelve el dilema creado o null si el caso no procede. */
  function dilemmaSpawn(kind, arg) {
    const mk = { medico: mkDilMedico, perla: mkDilPerla, nominas: mkDilNominas, subida: mkDilSubida, pesca: mkDilPesca, conflicto: mkDilConflicto, prensa: mkDilPrensa }[kind];
    return mk ? mk(arg) : null;
  }
  /* La bandeja ordenada por el asistente (tabla rol-nivel-efecto de la
     spec): estima el impacto de cada dilema con el error de su banda —
     el top ordena casi por impacto real, el novato baraja la mesa y sin
     asistente la pila es cronológica (nadie ordena). */
  function dilemmaOrdered() {
    const band = feedLevel('asistente');
    const open = dilemmas().filter(d => d.status === 'open');
    if (band === 'vac') return open;
    const err = (DILCFG().orderErr || {})[band] || 0.2;
    return open.slice().sort((a, b) =>
      b.impact * (1 + scoutNoiseOf('dil:' + b.id) * err)
      - a.impact * (1 + scoutNoiseOf('dil:' + a.id) * err));
  }
  /* La vista completa de la bandeja: abiertos ordenados + los últimos
     cerrados con su desenlace. */
  function dilemmaList() {
    const closed = dilemmas().filter(d => d.status !== 'open')
      .sort((a, b) => (b.closedAt || 0) - (a.closedAt || 0)).slice(0, 4);
    return { open: dilemmaOrdered(), closed };
  }
  /* El juicio del alta forzada: corre tras matchInjury en el
     post-partido del usuario. El que forzó y jugó se juzga: recaída si
     el médico tenía razón, partido heroico si no. El que no salió al
     campo consume su ventana; pasado el plazo, la alarma muere en paz. */
  function dilemmaMatchCheck(r) {
    const cfg = DILCFG();
    const played = new Set(S.xi.filter(Boolean));
    ((r && r.events) || []).forEach(e => {
      if (e.type === 'sub') { if (e.pidOut) played.add(e.pidOut); if (e.pid) played.add(e.pid); }
    });
    S.squad.forEach(p => {
      if (!p || !p.dilRisk) return;
      const d = dilemmaFor(p.dilRisk.dil);
      if (played.has(p.id)) {
        const truth = p.dilRisk.truth;
        delete p.dilRisk;
        if (truth === 'agravada') {
          const weeks = randInt(cfg.relapseLo || 3, cfg.relapseHi || 6);
          p.injured = weeks;
          p.injury = { type: 'fibrilar', total: weeks };
          p.moral = clamp((p.moral == null ? 85 : p.moral) - (cfg.relapseMoral || 6), 30, 99);
          if (d) { d.outcome = 'agravada'; d.outcomeN = weeks; }
          const key = '{p} recae al forzar la vuelta: {n} semanas de baja. El médico tenía razón.';
          addNews(key, { p: p.name, n: weeks }, 'Enfermería');
          feed('medico', key, { p: p.name, n: weeks }, 'urgent', { open: 'lesionados', arg: p.id });
        } else {
          p.form = clamp(p.form + (cfg.heroForm || 4), 55, 100);
          p.moral = clamp((p.moral == null ? 85 : p.moral) + (cfg.heroMoral || 6), 30, 99);
          if (d) d.outcome = 'heroica';
          const key = '{p} sale al campo recuperado y firma un partido heroico: el médico se equivocó con el parte.';
          addNews(key, { p: p.name }, 'Enfermería');
          feed('medico', key, { p: p.name }, 'info', { open: 'lesionados', arg: p.id });
        }
      } else if (--p.dilRisk.left <= 0) {
        delete p.dilRisk;
        if (d) d.outcome = 'pasada';
        feed('medico', 'El riesgo de recaída de {p} pasó sin que jugara un minuto: el médico lo da por recuperado.',
          { p: p.name }, 'info', { open: 'lesionados', arg: p.id });
      }
    });
  }

  /* ---------- carrera de empleados (factory F2-3, spec
     f2-carrera-empleados) ----------
     MEJORA POR HACER (regla 1): `careerXP` suma experiencia universal —
     por temporada en el cargo (seasonPass en staff.js) y por logros del
     club (título → toda la estructura, en champRecord) y de oficio
     (canterano debutado → roles de cantera, en promote; informe certero
     → el ojeador que lo firmó, en sign/negResolve). Distinto del árbol:
     la investigación compra capacidades, la experiencia se gana
     trabajando — y alimenta el nivel, que alimenta el sueldo y las dos
     presiones de abajo.
     PETICIONES DE SUBIDA (regla 2): en su último año de contrato y con
     el rendimiento por encima del sueldo, el profesional negocia —
     dilema 'subida' en la bandeja: subir / mantener (la verdad
     sembrada resuelve si se queda o anuncia su marcha) / promesa de
     revisión (`emp.promise` con plazo; incumplida, la decepción habla).
     PESCA (regla 3): el profesional top con contrato corto recibe
     ofertas de clubes de la liga ponderadas por reputación — dilema
     'pesca' con la prima sobre su sueldo. La verdad sopesa prima contra
     lealtad (loyW) y profesionalidad (profW). El director deportivo es
     la contramedida de oficio: adelanta la salida anunciada
     (`emp.exitPending` con notice por banda — «avisa antes de que se
     vaya») y mejora la contraoferta (retainBonus por banda).
     CONTRAMEDIDAS (regla 4): renovar antes (contrato largo fuera del
     alcance), `emp.untouchable` (el club lo declara intransferible: no
     nacen ofertas para él) y `staffRetain` en la ventana de aviso —
     igualas la oferta y la lealtad vuelve a tirar, una sola vez.
     El financiero medio/alto estima retener vs reemplazar
     (`staffRetainCost`) y el aviso «ha recibido una oferta» llega por
     el panel del asistente (tabla rol-nivel-efecto de la spec).
     CARRERA VISIBLE (regla 5): todo queda en `emp.history` (la pestaña
     Historial de su ficha) y `careerPrevOf` deriva su trayectoria
     anterior por hash del id — cero estado, estable entre sesiones. */
  const CARCFG = () => (window.STAFFDEF && STAFFDEF.CAREER) || {
    expSeason: 2, expTitle: 3, expYouth: 2, expReport: 2,
    subidaLevel: 6, subidaGap: 1.05, demandLo: 0.10, demandHi: 0.30,
    promiseWeeks: 4, promiseLoyHit: 0.25,
    poachLevel: 7, poachContract: 2, poachPct: 22,
    poachPremLo: 1.15, poachPremHi: 1.45, poachCool: 8,
    leaveBase: 0.35, loyW: 0.55, profW: 0.15, premW: 0.8,
    retainBonus: { low: 0.05, mid: 0.12, top: 0.25 },
    notice: { low: 1, mid: 2, top: 3 }, compFee: 0.5
  };
  const carWeek = () => (S.results || []).length;
  /* El nombre del rol con prefijo '@': clave i18n que el motor de
     plantillas traduce al mostrar (misma convención que renewStaff). */
  const empRoleName = r => (window.STAFFDEF && STAFFDEF.ROLES[r]) ? '@' + STAFFDEF.ROLES[r].name : r;

  /* La experiencia por hacer: entra en univ.experiencia (techo 95,
     honesto — nadie deja de aprender del todo pero el techo es el
     techo), reevalúa el nivel y apunta el logro en el historial. */
  function careerXP(emp, pts, logro) {
    if (!emp || !emp.univ || !window.STAFF) return;
    const u = emp.univ;
    if (typeof u.experiencia === 'number' && u.experiencia < 95)
      u.experiencia = Math.round(clamp(u.experiencia + pts, 0, 95) * 10) / 10;
    emp.level = STAFF.levelOf(emp);
    if (logro) {
      if (!Array.isArray(emp.history)) emp.history = [];
      emp.history.push({ ev: S.ev, type: 'logro', ...logro });
    }
  }

  /* Informe certero (regla 1): el fichaje consumado de un jugador con
     informe guardado es el acierto de quien lo firmó — experiencia por
     hacer para su autor si sigue en el club (si se marchó, el mérito
     quedó en el papel, no en la nómina). */
  function careerReportXP(t) {
    if (!t || !S.staff2) return;
    const rep = reportOf(t.id);
    if (rep && rep.by && S.staff2[rep.by])
      careerXP(S.staff2[rep.by], CARCFG().expReport || 2, { k: 'informe', params: { p: t.name } });
  }

  /* Trayectoria anterior del profesional (regla 5): derivada por hash
     de su identidad — cero estado, la misma en cada sesión y save.
     1-2 clubes reales del mundo de la partida, sin el del usuario:
     su oficio lo llevó por ahí antes de llegar. */
  function careerPrevOf(emp) {
    if (!emp || !emp.id) return [];
    const pool = (D.teams || []).filter(t => t && t.id !== U).map(t => t.name);
    if (!pool.length) return [];
    const h = src => {
      let x = 2166136261;
      for (const c of String(src)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); }
      return x >>> 0;
    };
    const out = [pool[h(emp.id + '|p0') % pool.length]];
    if (h(emp.id + '|n') % 2 === 0 && pool.length > 1) {
      const segundo = pool[h(emp.id + '|p1') % pool.length];
      if (segundo !== out[0]) out.push(segundo);
    }
    return out;
  }

  /* La probabilidad sembrada de que un profesional se vaya con la
     oferta encima de la mesa: prima que tienta, lealtad y
     profesionalidad que frenan. La verdad se fija al nacer el dilema —
     la respuesta del míster solo decide si se entera a tiempo. */
  function carLeaveTruth(emp, prem) {
    const cfg = CARCFG();
    const u = emp.univ || {};
    const p = clamp(
      (cfg.leaveBase || 0.35)
      + ((prem || 1.15) - 1) * (cfg.premW || 0.8)
      - ((u.lealtad || 50) / 100) * (cfg.loyW || 0.55)
      - ((u.profesionalidad || 50) / 100) * (cfg.profW || 0.15),
      0.05, 0.92);
    return Math.random() < p ? 'se-va' : 'se-queda';
  }
  /* La lectura del director de la verdad sembrada (su puntería por
     banda — la misma acc que la bandeja usa para el médico): null en la
     vacante, nadie lee al profesional sin él. */
  function carDirectorRead(truthLeaves) {
    const acc = dilAcc('director');
    if (acc == null) return null;
    return dilRead(acc, truthLeaves);
  }

  /* La demanda de subida (regla 2): último año, nivel que da para
     pedir y sueldo por debajo de su valor presente — el profesional
     que creció por dentro del contrato cobra la diferencia. Una
     demanda por ciclo de contrato (demandAsked la marca; la firma la
     limpia). */
  function mkDilSubida() {
    if (!window.STAFF || !S.staff2) return null;
    const cfg = CARCFG();
    const roleId = Object.keys(S.staff2).find(r => {
      const e = S.staff2[r];
      return e && e.contractYears === 1 && !e.raiseAsk && !e.demandAsked
        && !e.exitPending && !e.promise
        && (e.level || 0) >= (cfg.subidaLevel || 6)
        && e.salary < STAFF.salaryOf(e) * (cfg.subidaGap || 1.05)
        && !dilemmas().some(d => d.status === 'open' && d.kind === 'subida' && d.empRole === r);
    });
    if (!roleId) return null;
    const emp = S.staff2[roleId];
    const pct = Math.round(((cfg.demandLo || 0.10) + Math.random() * ((cfg.demandHi || 0.30) - (cfg.demandLo || 0.10))) * 100) / 100;
    const demand = Math.round(STAFF.salaryOf(emp) * (1 + pct) * 10) / 10;
    const u = emp.univ || {};
    const stayPct = clamp(0.25 + ((u.lealtad || 50) / 100) * (cfg.loyW || 0.55) + ((u.profesionalidad || 50) / 100) * (cfg.profW || 0.15), 0.10, 0.90);
    const truth = Math.random() < stayPct ? 'acepta' : 'marcha';
    const read = carDirectorRead(truth === 'marcha');
    const advice = read == null ? null : (read ? 'subir' : 'mantener');
    const d = dilPush({
      kind: 'subida', role: roleId, empRole: roleId, name: emp.name,
      advice, right: advice == null ? null : (advice === 'subir') === (truth === 'marcha'), truth,
      impact: Math.round(demand),
      pct: pct, demand: demand,
      params: { p: emp.name, role: empRoleName(roleId), n: moneyMillions(demand), pct: Math.round(pct * 100) }
    });
    emp.raiseAsk = { pct: pct, demand: demand, dil: d.id };
    const key = '{p}, tu {role}, pide una mejora de contrato para renovar: {n} millones al año (+{pct}%). Decide en la bandeja.';
    feed(roleId, key, { p: emp.name, role: empRoleName(roleId), n: moneyMillions(demand), pct: Math.round(pct * 100) },
      'warn', { open: 'bandeja', arg: d.id }, 'dil:' + d.id);
    return d;
  }

  /* La pesca (regla 3): un club de la liga — ponderado por su
     reputación, el grande llama más a menudo — tienta al profesional
     top con contrato corto. La prima sale del bolsillo del oferente y
     la verdad se siembra contra la lealtad. La frecuencia semanal
     escala con el nivel del profesional (poachPct·fracción). */
  function carPoachBuyer() {
    const pool = (D.teams || []).filter(t => t && t.id !== U);
    if (!pool.length) return null;
    return salePickBuyer(pool);
  }
  function mkDilPesca() {
    if (!window.STAFF || !S.staff2) return null;
    const cfg = CARCFG();
    const week = carWeek();
    if (dilemmas().some(d => d.status === 'open' && d.kind === 'pesca')) return null;
    const cands = Object.keys(S.staff2).filter(r => {
      const e = S.staff2[r];
      return e && !e.untouchable && !e.exitPending
        && (e.level || 0) >= (cfg.poachLevel || 7)
        && e.contractYears <= (cfg.poachContract || 2)
        && !(e.poachCool && e.poachCool > week);
    });
    if (!cands.length) return null;
    const roleId = pick(cands);
    const emp = S.staff2[roleId];
    const buyer = carPoachBuyer();
    if (!buyer) return null;
    const rep = clamp((buyer.strength || 60) / 80, 0.4, 1.2);
    const prem = (cfg.poachPremLo || 1.15) + Math.random() * ((cfg.poachPremHi || 1.45) - (cfg.poachPremLo || 1.15)) * rep;
    const offer = Math.round(emp.salary * prem * 10) / 10;
    const truth = carLeaveTruth(emp, prem);
    const read = carDirectorRead(truth === 'se-va');
    const advice = read == null ? null : (read ? 'contraofertar' : 'rechazar');
    const d = dilPush({
      kind: 'pesca', role: 'asistente', empRole: roleId, name: emp.name,
      advice, right: advice == null ? null : (advice === 'contraofertar') === (truth === 'se-va'), truth,
      impact: Math.round(offer),
      club: buyer.name, clubId: buyer.id, offer: offer, prem: Math.round(prem * 100) / 100,
      params: { p: emp.name, role: empRoleName(roleId), club: buyer.name, n: moneyMillions(offer), w: moneyMillions(emp.salary) }
    });
    emp.poachCool = week + (cfg.poachCool || 8);
    const key = 'El {club} quiere llevarse a {p}, tu {role}: le ofrece {n} millones al año (cobra {w}). Decide en la bandeja.';
    feed('asistente', key, { club: buyer.name, p: emp.name, role: empRoleName(roleId), n: moneyMillions(offer), w: moneyMillions(emp.salary) },
      'warn', { open: 'bandeja', arg: d.id }, 'dil:' + d.id);
    if (!Array.isArray(emp.history)) emp.history = [];
    emp.history.push({ ev: S.ev, type: 'oferta', club: buyer.name, offer: offer });
    return d;
  }

  /* La salida anunciada (tabla de la spec — el director «avisa antes
     de que el empleado se vaya»): notice semanas de ventana por su
     banda para intentar la retención; la noticia de la marcha sale
     cuando se consume, no antes. */
  function carAnnounceExit(roleId, exit) {
    const emp = S.staff2 && S.staff2[roleId];
    if (!emp || emp.exitPending) return;
    const band = feedLevel('director');
    const notice = ((CARCFG().notice || {})[band]) || 1;
    emp.exitPending = { ...exit, until: carWeek() + notice };
    const key = exit.club
      ? '{name} ({role}) ha cerrado su marcha al {club}: te quedan {n} jornadas para intentar retenerlo.'
      : '{name} ({role}) se marcha: te quedan {n} jornadas para intentar retenerlo.';
    const act = { open: 'empleado', arg: roleId };
    if (S.staff2.director) feed('director', key, { name: emp.name, role: empRoleName(roleId), club: exit.club || '', n: notice }, 'urgent', act);
    else feed('asistente', key, { name: emp.name, role: empRoleName(roleId), club: exit.club || '', n: notice }, 'urgent', act);
  }

  /* La salida consumada: compensación por rescisión si se va a otro
     club (la prima del oferente paga la liberación — compFee·sueldo por
     temporada restante, mínimo media), historial, la muerte documentada
     de su investigación y la vacante. */
  function carLeave(roleId, exit) {
    const emp = S.staff2 && S.staff2[roleId];
    if (!emp) return;
    const cfg = CARCFG();
    if (exit && exit.club) {
      const comp = Math.round(Math.max(cfg.compFee || 0.5, emp.contractYears * (cfg.compFee || 0.5)) * emp.salary * 10) / 10;
      ledger('Rescisión de contrato de {name} — paga el {club}', { name: emp.name, club: exit.club }, comp);
      addNews('{name} deja el club para ser el nuevo {role} del {club}. La rescisión de su contrato ingresa {n} millones.',
        { name: emp.name, role: empRoleName(roleId), club: exit.club, n: moneyMillions(comp) }, 'Club');
    } else {
      addNews('{name} deja su puesto de {role} en el club. La marcha era anunciada.',
        { name: emp.name, role: empRoleName(roleId) }, 'Club');
    }
    if (!Array.isArray(emp.history)) emp.history = [];
    emp.history.push({ ev: S.ev, type: 'marcha', club: exit && exit.club || null, cause: exit && exit.cause || 'oferta' });
    if (emp.research) researchDeathNews(emp.name, emp.research.nodeId, emp.research.paid);
    delete S.staff2[roleId];
  }

  /* La contraoferta en la ventana de aviso (regla 4): igualas la oferta
     encima de la mesa (o su valor presente si la marcha no era por
     club) y la lealtad vuelve a tirar — una sola vez, con el bonus del
     director. Devuelve 'retenido' | 'marcha' | false (no procede). */
  function staffRetain(roleId) {
    const emp = S.staff2 && S.staff2[roleId];
    if (!emp || !emp.exitPending || emp.retainTried) return false;
    const exit = emp.exitPending;
    emp.retainTried = true;
    const offer = exit.offer || STAFF.salaryOf(emp);
    const band = feedLevel('director');
    const bonus = ((CARCFG().retainBonus || {})[band]) || 0;
    const u = emp.univ || {};
    const pStay = clamp(bonus + ((u.lealtad || 50) / 100) * (CARCFG().loyW || 0.55), 0, 0.95);
    if (Math.random() < pStay) {
      emp.salary = Math.round(offer * 10) / 10;
      delete emp.exitPending;
      emp.history.push({ ev: S.ev, type: 'retenida', salary: emp.salary, club: exit.club || null });
      addNews('{name} acepta la contraoferta y se queda: renovado a {n} millones al año.',
        { name: emp.name, n: moneyMillions(emp.salary) }, 'Club');
      return 'retenido';
    }
    emp.history.push({ ev: S.ev, type: 'retencion-fallida', club: exit.club || null });
    feed('director', '{name} no acepta la contraoferta: su marcha sigue en pie.',
      { name: emp.name }, 'warn', { open: 'empleado', arg: roleId });
    return 'marcha';
  }

  /* La estimación del financiero (tabla de la spec: medio→alto) —
     retener vs reemplazar: la demanda/oferta contra la firma de un
     candidato del mercado (media año de coste de firma + un año de
     sueldo). Banda low/vacante: no hay estimación. */
  function staffRetainCost(roleId) {
    const emp = S.staff2 && S.staff2[roleId];
    if (!emp || !window.STAFF) return null;
    const band = feedLevel('financiero');
    if (band === 'vac' || band === 'low') return null;
    const retain = emp.exitPending && emp.exitPending.offer ? emp.exitPending.offer
      : emp.raiseAsk ? emp.raiseAsk.demand : STAFF.salaryOf(emp);
    const cands = (S.staffMarket && S.staffMarket[roleId]) || [];
    const med = cands.length
      ? cands.map(c => c.salary).sort((a, b) => a - b)[Math.floor(cands.length / 2)]
      : STAFF.salaryOf(emp);
    return {
      band: band,
      retain: Math.round(retain * 10) / 10,
      replace: Math.round(med * 1.5 * 10) / 10
    };
  }

  /* Intocable (regla 4): el club declara al profesional intransferible —
     ninguna llamada de fuera le llega mientras la marca dure. Toggle
     reversible y sparse: sin marca, mundo de siempre. */
  function staffToggleUntouchable(roleId) {
    const emp = S.staff2 && S.staff2[roleId];
    if (!emp) return null;
    if (emp.untouchable) delete emp.untouchable;
    else emp.untouchable = true;
    return !!emp.untouchable;
  }

  /* La semana de la carrera (corre tras dilemmaWeek en playLiga):
     primero los vencimientos — la salida anunciada se consume y la
     promesa incumplida cobra la decepción —, después los dilemas
     obsoletos (profesional despedido, demanda ya firmada por la ficha)
     y por último los nacimientos con su frecuencia. */
  function careerWeek() {
    if (!window.STAFF || !S.staff2) return;
    const cfg = CARCFG();
    const week = carWeek();
    Object.keys(S.staff2).forEach(roleId => {
      const emp = S.staff2[roleId];
      if (!emp) return;
      if (emp.exitPending && emp.exitPending.until <= week) {
        carLeave(roleId, emp.exitPending);
        return;
      }
      if (emp.promise && emp.promise.until <= week) {
        const p = emp.promise;
        emp.promise = null;
        delete emp.raiseAsk;
        /* La promesa incumplida: si ya se quería ir, ahora lo dice; si
           no, la decepción pesa contra la lealtad (promiseLoyHit). */
        const u = emp.univ || {};
        const marcha = p.truth === 'marcha'
          || Math.random() < (cfg.promiseLoyHit || 0.25) * (1 - (u.lealtad || 50) / 100);
        emp.history.push({ ev: S.ev, type: 'promesa-incumplida' });
        if (marcha) {
          emp.refusedRenew = true;
          addNews('{name} ({role}) comunica que no renovará: la promesa de revisión se quedó en eso.',
            { name: emp.name, role: empRoleName(roleId) }, 'Club');
        } else {
          u.lealtad = Math.max(10, Math.round((u.lealtad || 50) - 5));
          feed('director', '{name} tragó con la promesa incumplida, pero no lo olvida: su lealtad se resiente.',
            { name: emp.name }, 'warn', { open: 'empleado', arg: roleId });
        }
      }
    });
    /* dilemas muertos por fuera: el profesional ya no está o su demanda
       ya se firmó por la vía de la ficha. */
    dilemmas().forEach(d => {
      if (d.status !== 'open') return;
      if (d.kind === 'subida') {
        const emp = S.staff2[d.empRole];
        if (!emp || !emp.raiseAsk || emp.contractYears !== 1) {
          d.status = 'expired'; d.closedAt = week; d.outcome = 'muerta';
        }
      }
      if (d.kind === 'pesca') {
        const emp = S.staff2[d.empRole];
        if (!emp || emp.untouchable || emp.exitPending) {
          d.status = 'expired'; d.closedAt = week; d.outcome = 'muerta';
        }
      }
    });
    mkDilSubida();
    if (Math.random() * 100 < (cfg.poachPct || 22)) mkDilPesca();
  }

  /* ---------- vestuario (factory F2-4, spec f2-vestuario) ----------
     PROMESAS DE ROL (regla 1): la palabra se da al fichar o renovar y
     vive en el jugador — `p.promise={role,pj0,week0,breach}`. Se juzga
     por el share de titularidades DESDE la palabra (pj acumulado − pj0
     sobre las jornadas pasadas) tras la gracia: dos semanas seguidas
     por debajo del umbral la rompen (moral y confianza caen) y un
     tramo sostenido por encima la cierra cumplida. `p.trust` es la
     confianza en el mánager: la rompe la promesa caída y el castigo,
     la alimenta la palabra honrada y la mediación — y es la llave de
     la renovación (por debajo de trustRenew ni la abre).
     CAPITANES (regla 2): `S.captains` es el brazalete ordenado (hasta
     capMax) que nombra el mánager. El liderazgo es verdad derivada —
     veteranía, peso específico y un carisma determinista por
     identidad — y trabaja en tres superficies honestas: pesa en el
     ambiente del grupo (lockerMood), levanta la moral al romper una
     mala racha (afterMatch) y media en los conflictos.
     CONFLICTOS (regla 3): dilemas 'conflicto' de la bandeja con verdad
     sembrada {blando|duro} — perla que quiere salir, veterano sin
     sitio, rifirrafe entre dos. El psicólogo los detecta antes de que
     estallen por banda (detAcc); el que se escapa —o no tiene a nadie
     mirando— explota sin pasar por la mesa. Cuatro resoluciones con
     precio distinto: mediar (la mano del psicólogo + la voz del
     capitán), alinear (la autoridad del grupo — en el caso duro exige
     un capitán de verdad), sancionar (cierra siempre, deja cicatriz) e
     ignorar (no cierra nada: el foco se pudre en `S.locker.fester`
     drenando moral hasta que estalla).
     AMBIENTE (regla 4): `lockerMood()` — la moral del grupo ponderada
     por los líderes — modula la forma base en userStrength, y la
     racha rota devuelve un extra por el brazalete. */
  const VCFG = () => (window.STAFFDEF && STAFFDEF.VESTUARIO) || {
    capMax: 3, capMoodW: 1.0, capMedW: 0.20, capAlign: 65, capSkid: 3,
    moodW: 0.08, streakLift: 6, skidMin: 2,
    promThr: { indispensable: 0.8, titular: 0.55, rotacion: 0.25 },
    promGrace: 4, breachMax: 2, keepWeeks: 8,
    promDisc: { rotacion: 0.04, titular: 0.08, indispensable: 0.12 },
    brokenMoral: 8, brokenTrust: 15, keepMoral: 4, keepTrust: 8,
    trustBase: 60, trustNew: 70, trustRenew: 35,
    confPct: 18, confCool: 3, confMax: 1, hardPct: 0.45,
    detAcc: { low: 0.50, mid: 0.70, top: 0.90 },
    medAcc: { low: 0.35, mid: 0.55, top: 0.80 },
    festerWeeks: 3, festerMoral: 1, burstMoral: 6, sancMoral: 6,
    sancTrust: 5, medMoral: 5, medTrust: 4,
    perlaAge: 23, perlaShare: 0.35, vetAge: 31, vetShare: 0.4,
  };
  const locker = () => {
    if (!S.locker || typeof S.locker !== 'object') S.locker = { fester: [] };
    if (!Array.isArray(S.locker.fester)) S.locker.fester = [];
    return S.locker;
  };
  const trustOf = p => (p && typeof p.trust === 'number' && isFinite(p.trust)) ? p.trust : (VCFG().trustBase ?? 60);
  const trustAdd = (p, d) => { if (p) p.trust = clamp(trustOf(p) + d, 0, 100); };

  /* Liderazgo derivado, no dato del pack: veteranía y peso específico
     con un carisma determinista por identidad — el segundo lee esta
     misma cifra al recomendar (su banda es el error de lectura). */
  function liderazgoOf(p) {
    if (!p) return 0;
    const jit = Math.round(scoutNoiseOf('cap:' + p.id) * 8);
    return clamp(Math.round(p.age * 1.6 + p.med * 0.35 + jit), 15, 98);
  }
  /* El brazalete ordenado (1.º, 2.º, 3.º). Sin clave en el save —partida
     nueva o migrada— el club trae el capitán heredado de siempre: el de
     mayor liderazgo. Una lista vacía escrita es decisión del mánager y
     se respeta. Los id muertos se podan en vivo. */
  function captains() {
    if (!Array.isArray(S.captains)) {
      const best = [...S.squad].sort((a, b) => liderazgoOf(b) - liderazgoOf(a))[0];
      S.captains = best ? [best.id] : [];
    }
    const vivos = new Set(S.squad.map(p => p.id));
    const limpios = S.captains.filter(id => vivos.has(id));
    if (limpios.length !== S.captains.length) S.captains = limpios;
    return S.captains;
  }
  const captainRank = id => captains().indexOf(id) + 1; // 0 = sin brazalete
  /* Nombrar/quitar brazalete: respuestas honestas 'on'|'off'|'tope'|false. */
  function captainToggle(id) {
    const p = player(id);
    if (!p) return false;
    const cfg = VCFG();
    if (captains().includes(id)) {
      S.captains = captains().filter(x => x !== id);
      feed('segundo', '{p} entrega el brazalete: el vestuario toma nota del cambio de mando.',
        { p: p.name }, 'info', { open: 'plantilla' });
      return 'off';
    }
    if (captains().length >= (cfg.capMax ?? 3)) return 'tope';
    S.captains = captains().concat([id]);
    feed('segundo', '{p} recibe el brazalete: pasa a ser una de las voces autorizadas del vestuario.',
      { p: p.name }, 'info', { open: 'plantilla', arg: id });
    return 'on';
  }
  /* La recomendación del segundo (tabla rol-nivel-efecto): lee el
     liderazgo real con el error de su banda — el top señala al líder de
     verdad y el novato puede confundir peso con veteranía. Vacante →
     null: nadie moja su nombre. */
  function captainAdvice() {
    const band = feedLevel('segundo');
    if (band === 'vac' || !S.squad.length) return null;
    const err = { low: 0.55, mid: 0.20, top: 0.04 }[band] || 0.2;
    const cand = S.squad
      .map(p => ({ id: p.id, est: liderazgoOf(p) * (1 + scoutNoiseOf('capadv:' + p.id) * err) }))
      .sort((a, b) => b.est - a.est)[0];
    const p = cand ? player(cand.id) : null;
    return p ? { pid: p.id, name: p.name, lid: liderazgoOf(p) } : null;
  }
  /* La voz real del brazalete en la semana: media de liderazgo de los
     capitanes vivos, ×1 si son titulares, ×0.5 si acompañan desde la
     convocatoria (la palabra llega, el ejemplo no). Escala 0-1. */
  function capLift() {
    const xi = new Set(S.xi || []);
    const cs = captains().map(player).filter(Boolean);
    if (!cs.length) return 0;
    return cs.reduce((a, p) => a + liderazgoOf(p) * (xi.has(p.id) ? 1 : 0.5), 0) / cs.length / 100;
  }
  /* El ambiente del vestuario (regla 4): media de moral de TODO el
     grupo ponderada por los líderes — el capitán cuenta
     (1 + capMoodW·liderazgo/100): su ánimo arrastra más cuanto más
     líder es. */
  function lockerMood() {
    if (!S.squad.length) return 88;
    const caps = new Set(captains());
    let sum = 0, w = 0;
    S.squad.forEach(p => {
      const pw = 1 + (caps.has(p.id) ? liderazgoOf(p) / 100 * (VCFG().capMoodW ?? 1) : 0);
      sum += (p.moral == null ? 88 : p.moral) * pw;
      w += pw;
    });
    return w ? sum / w : 88;
  }

  /* La palabra dada (regla 1): role ∈ indispensable|titular|rotacion.
     pj0/week0 congelan el contador al firmar — lo jugado antes de la
     promesa no cuenta ni a favor ni en contra. */
  function promiseOffer(pid, role) {
    const p = player(pid);
    if (!p || (VCFG().promThr || {})[role] == null) return false;
    p.promise = { role, pj0: statsOf(pid).pj || 0, week0: carWeek(), breach: 0 };
    return true;
  }
  const promiseShare = p => {
    if (!p || !p.promise) return null;
    const weeks = Math.max(1, carWeek() - (p.promise.week0 || 0));
    return ((statsOf(p.id).pj || 0) - (p.promise.pj0 || 0)) / weeks;
  };
  function promiseInfo(p) {
    if (!p || !p.promise) return null;
    const weeks = carWeek() - (p.promise.week0 || 0);
    return {
      role: p.promise.role, share: promiseShare(p),
      thr: (VCFG().promThr || {})[p.promise.role] ?? 0,
      weeks, breach: p.promise.breach || 0,
      grace: Math.max(0, (VCFG().promGrace ?? 4) - weeks),
    };
  }

  /* Candidatos a conflicto (regla 3): la perla quemada por no jugar, el
     veterano apeado del once y la pareja que choca. */
  function confCandidates() {
    const cfg = VCFG();
    const jornadas = Math.max(1, carWeek());
    const share = p => (statsOf(p.id).pj || 0) / jornadas;
    const porMed = [...S.squad].sort((a, b) => b.med - a.med);
    const perla = porMed.find(p => (p.age || 99) <= (cfg.perlaAge ?? 23) && share(p) < (cfg.perlaShare ?? 0.35) && !p.injured) || null;
    const veterano = porMed.find(p => (p.age || 0) >= (cfg.vetAge ?? 31) && share(p) < (cfg.vetShare ?? 0.4) && !p.injured) || null;
    const tit = S.squad.filter(p => share(p) >= 0.5 && !p.injured);
    let pair = null;
    if (tit.length >= 2) {
      const a = pick(tit);
      const b = pick(tit.filter(p => p.id !== a.id));
      if (b) pair = [a, b];
    }
    return { perla, veterano, pair };
  }
  /* El estallido: el conflicto no resuelto cobra moral a los implicados
     y un punto al grupo que lo respira alrededor. `d` si hay dilema se
     marca 'estalla'; la noticia la firma quien exista para contarla. */
  function confEstalla(sub, pids, d) {
    const cfg = VCFG();
    pids.map(player).filter(Boolean).forEach(p => {
      p.moral = clamp((p.moral == null ? 85 : p.moral) - (cfg.burstMoral ?? 6), 30, 99);
      trustAdd(p, -(cfg.sancTrust ?? 5));
    });
    S.squad.forEach(p => { if (!pids.includes(p.id)) p.moral = clamp((p.moral == null ? 85 : p.moral) - 1, 30, 99); });
    const names = pids.map(id => player(id)).filter(Boolean).map(p => p.name);
    const key = sub === 'enfrentamiento'
      ? 'La tensión entre {p} y {q} estalla en el vestuario: nadie lo atajó a tiempo.'
      : 'El malestar de {p} estalla en el vestuario: nadie lo atajó a tiempo.';
    addNews(key, { p: names[0], q: names[1] || '' }, 'Vestuario');
    const role = S.staff2 && S.staff2.psicologo ? 'psicologo' : S.staff2 && S.staff2.asistente ? 'asistente' : null;
    if (role) feed(role, key, { p: names[0], q: names[1] || '' }, 'warn', { open: 'bandeja' });
    if (d) d.outcome = 'estalla';
  }
  /* La siembra semanal (y forzada por harness/contenido): candidatos por
     subtipo, verdad {blando|duro} y la puerta de detección del
     psicólogo — si falla o el puesto está vacante, el conflicto estalla
     sin aviso en lugar de llegar a la bandeja. `forceSub` solo fuerza
     el asunto cuando el candidato existe. */
  function mkDilConflicto(forceSub) {
    const cfg = VCFG();
    if (dilemmas().some(d => d.kind === 'conflicto' && d.status === 'open')) return null;
    if (dilKindCool('conflicto', cfg.confCool ?? 3)) return null;
    const c = confCandidates();
    const pool = [];
    if (c.perla) pool.push('perla');
    if (c.veterano) pool.push('veterano');
    if (c.pair) pool.push('enfrentamiento');
    if (!pool.length) return null;
    const sub = (forceSub && pool.includes(forceSub)) ? forceSub : pick(pool);
    const pids = sub === 'enfrentamiento' ? c.pair.map(p => p.id) : [(sub === 'perla' ? c.perla : c.veterano).id];
    const truth = Math.random() < (cfg.hardPct ?? 0.45) ? 'duro' : 'blando';
    const band = feedLevel('psicologo');
    const det = band === 'vac' ? 0 : ((cfg.detAcc || {})[band] ?? 0);
    if (Math.random() >= det) { confEstalla(sub, pids, null); return null; }
    const names = pids.map(id => player(id)).filter(Boolean).map(p => p.name);
    const d = dilPush({
      kind: 'conflicto', sub, role: 'psicologo', pids, name: names[0],
      advice: 'mediar', truth,
      impact: Math.round(pids.reduce((a, id) => a + ((player(id) || {}).med || 60), 0) / pids.length),
      params: { p: names[0], q: names[1] || '', n: names.length }
    });
    feed('psicologo', sub === 'enfrentamiento'
      ? 'Hay tensión real entre {p} y {q}: si no se corta a tiempo, el vestuario se parte. Decide en la bandeja.'
      : sub === 'perla'
        ? '{p} está quemado con su falta de minutos y piensa en la salida — mejor atajarlo ya. Decide en la bandeja.'
        : '{p} no encaja su nueva condición de suplente y el malestar empieza a notarse. Decide en la bandeja.',
      { p: names[0], q: names[1] || '' }, 'warn', { open: 'bandeja', arg: d.id }, 'dil:' + d.id);
    return d;
  }
  /* La semana del vestuario (corre tras careerWeek en playLiga): las
     promesas se juzgan, lo ignorado se pudre y puede nacer un caso. */
  function lockerWeek() {
    const cfg = VCFG();
    const L = locker();
    /* 1) La palabra se juzga tras la gracia: el share de titularidades
       desde que se dio contra el umbral del rol prometido. */
    S.squad.forEach(p => {
      if (!p.promise) return;
      const info = promiseInfo(p);
      if (info.weeks < (cfg.promGrace ?? 4)) return;
      if (info.share < info.thr) {
        p.promise.breach = (p.promise.breach || 0) + 1;
        /* El asistente medio/alto lo ve antes de que estalle (tabla de
           la spec): una sola firma por jugador mientras siga en falta. */
        if (p.promise.breach === 1 && ['mid', 'top'].includes(feedLevel('asistente'))) {
          const rolKey = { indispensable: 'indispensable', titular: 'titular', rotacion: 'rotación' }[info.role] || info.role;
          feed('asistente', '{p} lleva {n} semanas sin el rol prometido ({r}): si la cosa sigue así, la palabra cae.',
            { p: p.name, n: p.promise.breach, r: '@' + rolKey }, 'warn',
            { open: 'plantilla', arg: p.id }, 'prom:' + p.id);
        }
        if (p.promise.breach >= (cfg.breachMax ?? 2)) {
          delete p.promise;
          p.moral = clamp((p.moral == null ? 85 : p.moral) - (cfg.brokenMoral ?? 8), 30, 99);
          trustAdd(p, -(cfg.brokenTrust ?? 15));
          const key = '{p} considera rota la promesa de minutos: la palabra dada ya no vale.';
          addNews(key, { p: p.name }, 'Vestuario');
          feed('asistente', key, { p: p.name }, 'warn', { open: 'plantilla', arg: p.id });
        }
      } else {
        p.promise.breach = 0;
        if (info.weeks >= (cfg.keepWeeks ?? 8)) {
          delete p.promise;
          p.moral = clamp((p.moral == null ? 85 : p.moral) + (cfg.keepMoral ?? 4), 30, 99);
          trustAdd(p, cfg.keepTrust ?? 8);
          const key = '{p} valora la palabra cumplida: le prometiste rol y se lo diste.';
          addNews(key, { p: p.name }, 'Vestuario');
          feed('asistente', key, { p: p.name }, 'info', { open: 'plantilla', arg: p.id });
        }
      }
    });
    /* 2) Lo ignorado se pudre en silencio: drena moral a los implicados
       cada jornada y estalla al consumirse el plazo. */
    L.fester.forEach(f => {
      f.pids.map(player).filter(Boolean).forEach(p => {
        p.moral = clamp((p.moral == null ? 85 : p.moral) - (cfg.festerMoral ?? 1), 30, 99);
      });
      f.left--;
    });
    const estallan = L.fester.filter(f => f.left <= 0);
    L.fester = L.fester.filter(f => f.left > 0);
    estallan.forEach(f => confEstalla(f.sub, f.pids, null));
    /* 3) El caso nuevo: con cupo, enfriamiento y frecuencia semanal. */
    if (Math.random() * 100 < (cfg.confPct ?? 18)) mkDilConflicto();
  }

  /* ---------- prensa y afición (factory F2-5, spec f2-prensa) ----------
     `S.press = { heat, fans, crisis, conf, lastEv }` — estado de verdad:
     el ruido mediático acumulado, el ánimo de la grada, la crisis
     declarada y la rueda de prensa viva no son derivables. Vacío en
     saves legados = temporada sin prensa medida, migración cero.
       · heat (0-100): la presión que suman los titulares — sube con
         pinchazos, goleadas en contra, derbis perdidos y polémicas;
         baja con las buenas noches y el olvido (decaimiento semanal).
         La gestión de crisis del gabinete (com_crisis) enfría la subida.
       · crisis: se declara con la presión alta Y el equipo sin ganar —
         el ruido se vuelve campaña y amplifica la caída (regla 2): la
         junta paga un extra semanal (filtrado por la comunicación
         institucional) y el vestuario otro (por el psicólogo de la
         presión, escudo del vestuario de la tabla de la spec). Solo las
         buenas noticias la cierran — sale cuando el ruido baja.
       · fans: el ánimo de la grada como multiplicador de la demanda de
         gateEstimate (regla 3). Persigue los puntos por jornada del
         tramo corregidos por la posición contra el objetivo del palco
         — la expectativa real del club, no el sentimiento plano —; la
         relación pública del club (com_publicas) amortigua la deserción.
         La taquilla del partido lee el ánimo ANTERIOR al pitido: nadie
         desierta por un resultado que aún no existe — la actualización
         corre en pressMatch, con el partido ya cobrado.
       · conf: la rueda de prensa viva { ev, tone, dil } (regla 4). */
  const PRENSACFG = () => (window.STAFFDEF && STAFFDEF.PRENSA) || {
    heatDecay: 4, crisisAt: 60, crisisOut: 38,
    heatWin: -6, heatDraw: 0, heatLoss: 7, goleadaMin: 4,
    heatGolWin: -12, heatGolLoss: 14,
    heatDerbyWin: -9, heatDerbyDraw: 2, heatDerbyLoss: 11,
    pinchazoStr: 8, heatPinchazo: 10,
    rachaMin: 4, heatRacha: -8, heatSkid: 8, heatCrisisWin: -8, heatCrisisDraw: 4,
    heatPolemica: 5, heatEstrella: -4,
    crisisBoard: 2.5, crisisMoral: 2,
    comCrisisDamp: 0.5, comInstDamp: 0.5, comPublicasDamp: 0.45, psicoDamp: 0.5,
    fanWindow: 5, fanBase: 0.85, fanRefPpg: 1.35, fanPpgW: 0.14,
    fanPosOk: 0.08, fanPosBad: 0.10, fanLearn: 0.35, fanLo: 0.6, fanHi: 1.28,
    confPct: 70, confCool: 6, confFavDiff: 6,
    confMoralConfiado: 2, confMoralProvocador: 3, confHeatProvocador: 5,
    confFx: {
      confiado: { V: { heat: -6, board: 1 }, E: { heat: 3, board: -0.5 }, D: { heat: 9, board: -1.5 } },
      prudente: { V: { heat: -3 }, E: {}, D: { heat: -4 } },
      provocador: { V: { heat: -11, board: 1.5, fans: 0.04 }, E: { heat: 4 }, D: { heat: 13, board: -2.5 } },
      ausente: { V: {}, E: { heat: 2 }, D: { heat: 6 } },
    },
  };
  function press() {
    if (!S.press || typeof S.press !== 'object') S.press = {};
    const p = S.press;
    if (typeof p.heat !== 'number' || !isFinite(p.heat)) p.heat = 0;
    if (typeof p.fans !== 'number' || !isFinite(p.fans)) p.fans = 1;
    if (typeof p.crisis !== 'boolean') p.crisis = false;
    if (typeof p.conf === 'undefined') p.conf = null;
    if (typeof p.lastEv !== 'number') p.lastEv = -1;
    return p;
  }
  /* El multiplicador que lee la taquilla (regla 3) — el ánimo de la
     grada tal como quedó la semana anterior. */
  const pressFans = () => press().fans;
  /* Jornadas consecutivas sin ganar — la racha mala que alimenta la
     crisis se lee de la forma real de la tabla. */
  function pressSkid() {
    const last = (S.table[U] && S.table[U].last) || [];
    let n = 0;
    for (let i = last.length - 1; i >= 0; i--) { if (last[i] === 'V') break; n++; }
    return n;
  }
  /* El titular del día (regla 1): la redacción elige UNA historia por
     jornada, por orden de valor de noticia — la crisis manda sobre todo,
     luego la exhibición, el derbi, el pinchazo, la racha, la polémica,
     la estrella y por fin el resultado desnudo. */
  function pressHeadline(info) {
    const cfg = PRENSACFG();
    const pr = press();
    const u = TEAM[U].name, rv = info.rival.name;
    const p = { u, rv, ug: info.ug, rg: info.rg };
    const skid = pressSkid();
    const diff = info.ug - info.rg;
    if (pr.crisis || skid >= 3) {
      return { kind: 'crisis', key: skid >= 5
        ? 'La crisis del {u} no tiene fondo: {n} jornadas sin ganar y el banquillo sigue bajo fuego.'
        : 'Crisis en el {u}: {n} jornadas sin ganar y la presión crece alrededor del banquillo.', params: { ...p, n: skid } };
    }
    if (diff >= (cfg.goleadaMin ?? 4))
      return { kind: 'goleada', key: 'Festival del {u}: paseo {ug}-{rg} sobre el {rv} en una noche de vino y rosas.', params: p };
    if (diff <= -(cfg.goleadaMin ?? 4))
      return { kind: 'goleada', key: 'Humillación para el {u}: el {rv} pasa por encima ({ug}-{rg}) y la grada se marcha silbando.', params: p };
    const rid = info.rival.id;
    if (rid && boardIsDerby(U, rid)) {
      return info.outcome === 'V'
        ? { kind: 'derbi', key: 'El {u} se queda el derbi ({ug}-{rg}): el {rv} se va con la rabia contenida.', params: p }
        : info.outcome === 'E'
          ? { kind: 'derbi', key: 'Tablas en el derbi: el {u} y el {rv} firman la paz ({ug}-{rg}) sin que nadie celebre.', params: p }
          : { kind: 'derbi', key: 'El derbi se tiñe de {rv}: el {u} cae {ug}-{rg} y la ciudad no perdona.', params: p };
    }
    const rivalStr = (info.rival && info.rival.strength) || 75;
    if (info.outcome !== 'V' && userStrength() - rivalStr >= (cfg.pinchazoStr ?? 8))
      return { kind: 'pinchazo', key: 'Pinchazo del {u}: se le escapan los puntos ante el {rv} ({ug}-{rg}) en un partido que era para ganar.', params: p };
    const last = (S.table[U] && S.table[U].last) || [];
    let racha = 0;
    for (let i = last.length - 1; i >= 0 && last[i] === 'V'; i--) racha++;
    if (racha >= (cfg.rachaMin ?? 4))
      return { kind: 'racha', key: 'El {u} no conoce el freno: {n} victorias seguidas y la afición sueña en grande.', params: { ...p, n: racha } };
    const rojo = (info.events || []).find(e => e.type === 'red' && e.pid);
    if (rojo) {
      const pl = player(rojo.pid);
      return { kind: 'polemica', key: 'Polémica tras el {ug}-{rg}: la expulsión de {p} prende el debate de la semana en torno al {u}.', params: { ...p, p: pl ? pl.short : '' } };
    }
    const msr = S.matchStats && S.matchStats[S.ev];
    const star = msr && msr.rows ? Object.entries(msr.rows).find(([, r]) => (r.g || 0) >= 2) : null;
    if (star) {
      const pl = player(star[0]);
      if (pl) return { kind: 'estrella', key: 'Otra noche de {p}: el crack del {u} responde con un doblete y acapara la portada.', params: { ...p, p: pl.short } };
    }
    return info.outcome === 'V'
      ? { kind: 'estandar', key: 'El {u} gana al {rv} ({ug}-{rg}) y suma una jornada más sin ruido.', params: p }
      : info.outcome === 'E'
        ? { kind: 'estandar', key: 'El {u} empata ante el {rv} ({ug}-{rg}): punto que sabe a poco.', params: p }
        : { kind: 'estandar', key: 'El {u} cae ante el {rv} ({ug}-{rg}) y la jornada deja deberes.', params: p };
  }
  /* El delta de presión que trae el titular (regla 2). */
  function pressHeatDelta(kind, info) {
    const cfg = PRENSACFG(), o = info.outcome;
    switch (kind) {
      /* La cobertura de crisis sigue el resultado — si no, la campaña
         jamás bajaría el termómetro y no podría cerrarse nunca: la
         victoria en crisis enfría, el empate mantiene el fuego lento y
         la derrota lo echa a galopar. */
      case 'crisis': return o === 'V' ? (cfg.heatCrisisWin ?? -8) : o === 'E' ? (cfg.heatCrisisDraw ?? 4) : (cfg.heatSkid ?? 8);
      case 'goleada': return o === 'V' ? (cfg.heatGolWin ?? -12) : (cfg.heatGolLoss ?? 14);
      case 'derbi': return o === 'V' ? (cfg.heatDerbyWin ?? -9) : o === 'E' ? (cfg.heatDerbyDraw ?? 2) : (cfg.heatDerbyLoss ?? 11);
      case 'pinchazo': return cfg.heatPinchazo ?? 10;
      case 'racha': return cfg.heatRacha ?? -8;
      case 'polemica': return cfg.heatPolemica ?? 5;
      case 'estrella': return cfg.heatEstrella ?? -4;
      default: return o === 'V' ? (cfg.heatWin ?? -6) : o === 'E' ? (cfg.heatDraw ?? 0) : (cfg.heatLoss ?? 7);
    }
  }
  /* La grada se mueve con el tramo real (regla 3): puntos por jornada de
     las últimas fanWindow más la posición contra el objetivo de la
     junta — la expectativa honesta del club. Las relaciones públicas
     (com_publicas) amortiguan la caída: el club que cuida a su gente la
     retiene mejor en las malas. */
  function pressFansWeek() {
    const pr = press(), cfg = PRENSACFG();
    const rounds = (S.results || []).slice(-(cfg.fanWindow || 5));
    let pts = 0, n = 0;
    rounds.forEach(round => {
      const m = (round || []).find(x => x && (x.h === U || x.a === U) && !x.open && x.hg != null);
      if (!m) return;
      const ug = m.h === U ? m.hg : m.ag, rg = m.h === U ? m.ag : m.hg;
      pts += ug > rg ? 3 : ug === rg ? 1 : 0; n++;
    });
    const ppg = n ? pts / n : (cfg.fanRefPpg ?? 1.35);
    const obj = board().objective || {};
    const pos = (S.results || []).length ? positionOf(U) : 8;
    const downLine = (D.teams || []).length - 2;
    let t = (cfg.fanBase ?? 0.85) + (ppg - (cfg.fanRefPpg ?? 1.35)) * (cfg.fanPpgW ?? 0.14);
    t += pos <= (obj.target || 10) ? (cfg.fanPosOk ?? 0.08) : pos >= downLine ? -(cfg.fanPosBad ?? 0.10) : 0;
    t = clamp(t, cfg.fanLo ?? 0.6, cfg.fanHi ?? 1.28);
    let learn = cfg.fanLearn ?? 0.35;
    if (t < pr.fans) learn *= 1 - Math.min(staffFx('com_publicas'), 1) * (cfg.comPublicasDamp ?? 0.45);
    pr.fans = Math.round(clamp(pr.fans + (t - pr.fans) * learn, cfg.fanLo ?? 0.6, cfg.fanHi ?? 1.3) * 1000) / 1000;
  }
  /* El ánimo de la grada en palabras — para la vista de Decisiones. */
  function pressFansMood() {
    const pr = press();
    const f = pr.fans;
    return {
      fans: f, crisis: pr.crisis, heat: pr.heat,
      key: pr.crisis ? 'en pie de guerra' : f >= 1.10 ? 'entregada' : f >= 0.98 ? 'ilusionada' : f >= 0.85 ? 'templada' : f >= 0.72 ? 'descontenta' : 'en deserción',
    };
  }
  /* La rueda de prensa (regla 4): la prensa convoca antes de los
     partidos grandes — derbi, visita de un grande, duelo directo por la
     permanencia o el banquillo ya en crisis. La invitación llega siempre
     (es asunto externo, no lectura de un empleado): el rol que la trae a
     la bandeja es el gabinete si existe, el asistente si no y «la
     prensa» si nadie la gestiona. */
  function pressConfTarget() {
    for (let i = S.ev + 1; i < EVENTS.length; i++)
      if (EVENTS[i].comp === 'liga') return i;
    return -1;
  }
  function pressConfBig(rid) {
    const pr = press();
    if (pr.crisis) return 'crisis';
    if (boardIsDerby(U, rid)) return 'derbi';
    if (!(S.results || []).length) return null;
    const posR = positionOf(rid), posU = positionOf(U);
    if (posR <= 4) return 'gigante';
    const downLine = (D.teams || []).length - 2;
    if (posU >= downLine - 2 && Math.abs(posU - posR) <= 2) return 'directo';
    return null;
  }
  /* El tono que el gabinete elegiría si se le delega: el profesional top
     lee el contexto (favorito claro → confianza; cualquier otro caso →
     prudencia — un gabinete serio no firma bravatas); el medio lo lee
     con ruido y el novato improvisa. */
  function pressConfBestTone(rid, band) {
    const cfg = PRENSACFG();
    const strDiff = userStrength() - ((TEAM[rid] && TEAM[rid].strength) || 75);
    const best = strDiff >= (cfg.confFavDiff ?? 6) ? 'confiado' : 'prudente';
    if (band === 'top') return best;
    if (band === 'mid') return Math.random() < 0.6 ? best : pick(['confiado', 'prudente', 'provocador']);
    return pick(['confiado', 'prudente', 'provocador']);
  }
  function mkDilPrensa(force) {
    const cfg = PRENSACFG();
    if (!force && Math.random() * 100 >= (cfg.confPct ?? 70)) return null;
    if (dilKindCool('prensa', cfg.confCool ?? 6)) return null;
    /* Una sola comparecencia viva: abierta o firmada pendiente de su día. */
    if (dilemmas().some(d => d.kind === 'prensa' && (d.status === 'open' || (d.status === 'decided' && !d.confDone)))) return null;
    const ti = pressConfTarget();
    if (ti < 0) return null;
    if (dilemmas().some(d => d.kind === 'prensa' && d.matchEv === ti)) return null;
    const fx = fixtureAt(ti);
    if (!fx) return null;
    const rid = fx.h === U ? fx.a : fx.h;
    const big = pressConfBig(rid);
    if (!big && !force) return null;
    const band = feedLevel('comunicacion');
    const role = band !== 'vac' ? 'comunicacion' : feedLevel('asistente') !== 'vac' ? 'asistente' : 'club';
    const d = dilPush({
      kind: 'prensa', sub: big || 'cita', role, matchEv: ti,
      advice: band !== 'vac' ? pressConfBestTone(rid, band) : null,
      truth: null, right: null,
      impact: Math.round((TEAM[rid] && TEAM[rid].strength) || 70),
      params: { rv: (TEAM[rid] && TEAM[rid].name) || '', j: (EVENTS[ti].round || 0) + 1 }
    });
    if (role !== 'club') {
      feed(role, 'La prensa convoca al míster antes del partido ante el {rv} (J{j}): el tono de la comparecencia importa. Decide en la bandeja.',
        { rv: TEAM[rid].name, j: (EVENTS[ti].round || 0) + 1 }, 'info', { open: 'bandeja', arg: d.id }, 'dil:' + d.id);
    }
    return d;
  }
  /* La resolución de la comparecencia en su día: corre al abrir
     pressMatch del evento objetivo — antes del titular, porque la rueda
     de prensa es noticia de la previa que el resultado juzga. El tono
     firmado o el silencio (dilema que llegó abierto a su día →
     'ausente') aplican su efecto por resultado. */
  function pressConfResolve(info) {
    const pr = press(), cfg = PRENSACFG();
    let tone = null, dil = null;
    if (pr.conf && pr.conf.ev === S.ev) { tone = pr.conf.tone; dil = dilemmaFor(pr.conf.dil); }
    else {
      dil = dilemmas().find(x => x.kind === 'prensa' && x.status === 'open' && x.matchEv === S.ev);
      if (dil) {
        tone = 'ausente';
        dil.status = 'expired'; dil.choice = null;
        dil.closedAt = (S.results || []).length;
      }
    }
    if (!tone) return;
    const o = info.outcome;
    const fx = ((cfg.confFx || {})[tone] || {})[o] || {};
    const u = TEAM[U].name, rv = info.rival.name;
    /* La confianza institucional amortigua el castigo del palco a la
       bravata fallida — el tono triunfante no lo modera nadie. */
    if (fx.board) boardApply(fx.board < 0 ? fx.board * (1 - Math.min(staffFx('com_institucional'), 1) * (cfg.comInstDamp ?? 0.5)) : fx.board);
    if (fx.heat) pr.heat = clamp(pr.heat + fx.heat, 0, 100);
    if (fx.fans) pr.fans = clamp(pr.fans + fx.fans, cfg.fanLo ?? 0.6, cfg.fanHi ?? 1.3);
    const NEWS = {
      'confiado:V': 'La confianza pregonada por el míster queda refrendada: el {u} ganó al {rv} como anunció en la previa.',
      'confiado:D': 'La confianza pregonada sale cara: el {u} cayó ante el {rv} tras anunciarla en sala de prensa.',
      'provocador:V': 'La bravata del míster entra en la historia: provocó al {rv} y el {u} respondió ganando.',
      'provocador:D': 'La provocación sale cara: el {u} cayó ante el {rv} y la prensa cobra la bravata palabra a palabra.',
      'ausente:D': 'El míster no dio la cara en la previa y la derrota multiplica el reproche de la sala de máquinas.',
    };
    const nkey = NEWS[tone + ':' + o];
    if (nkey) addNews(nkey, { u, rv }, 'Prensa');
    if (dil) {
      dil.confDone = true;
      dil.outcome = o === 'V' ? 'conf-ok' : o === 'E' ? 'conf-media' : 'conf-mal';
    }
    pr.conf = null;
  }
  /* El pulso de la jornada (reglas 1-3): corre tras la crónica del
     partido en liveCommit, solo en liga — la redacción del diario tiene
     su cadencia. Dedupe por evento: el partido abierto compromete una
     sola vez. */
  function pressMatch(info) {
    const pr = press(), cfg = PRENSACFG();
    if (pr.lastEv === S.ev) return;
    pr.lastEv = S.ev;
    /* 0. La rueda de prensa del partido (regla 4): el tono firmado o el
       silencio se juzgan con el resultado. */
    pressConfResolve(info);
    /* 1. El titular del día: la redacción elige la historia y el
       asistente la trae a su panel (tabla de la spec) — con el texto
       del diario, nunca con datos suyos. */
    const head = pressHeadline(info);
    addNews(head.key, head.params, 'Prensa');
    feed('asistente', head.key, head.params, head.kind === 'crisis' || info.outcome === 'D' ? 'warn' : 'info',
      { open: 'noticias' }, 'press:' + S.ev);
    /* 2. La presión acumulada: el titular mueve el termómetro y la
       gestión de crisis del gabinete enfría la subida — la relación con
       la redacción suaviza el titular, no lo borra. */
    let d = pressHeatDelta(head.kind, info);
    if (d > 0) d *= 1 - Math.min(staffFx('com_crisis'), 1) * (cfg.comCrisisDamp ?? 0.5);
    pr.heat = clamp(pr.heat + d - (cfg.heatDecay ?? 4), 0, 100);
    /* 3. La crisis (regla 2): presión alta con el equipo sin ganar — la
       campaña se declara y cobra su peaje semanal hasta que el ruido
       baja: la junta lo paga (comunicación institucional lo filtra) y
       el vestuario (el psicólogo de la presión es el escudo). */
    const last = (S.table[U] && S.table[U].last) || [];
    const skid3 = last.slice(-3).filter(r => r === 'D').length;
    if (!pr.crisis && pr.heat >= (cfg.crisisAt ?? 60) && skid3 >= 2) {
      pr.crisis = true;
      addNews('La prensa declara la crisis en el {u}: el banquillo trabaja bajo fuego.', { u: TEAM[U].name }, 'Prensa');
      feed('asistente', 'La crisis es ya mediática: la junta y el vestuario la pagarán cada jornada hasta que el ruido baje.',
        {}, 'urgent', { open: 'decisiones' }, 'crisis:' + S.results.length);
    }
    if (pr.crisis) {
      const dampI = 1 - Math.min(staffFx('com_institucional'), 1) * (cfg.comInstDamp ?? 0.5);
      const dampM = 1 - Math.min(staffFx('psico_presion'), 1) * (cfg.psicoDamp ?? 0.5);
      boardApply(-(cfg.crisisBoard ?? 2.5) * dampI);
      const hit = (cfg.crisisMoral ?? 2) * dampM;
      S.squad.forEach(p => { if (!p.intlAway) p.moral = clamp((p.moral == null ? 85 : p.moral) - hit, 40, 100); });
      if (pr.heat < (cfg.crisisOut ?? 38)) {
        pr.crisis = false;
        addNews('El ruido baja en torno al {u}: la prensa levanta el cerco del banquillo.', { u: TEAM[U].name }, 'Prensa');
      }
    }
    /* 4. La grada se mueve con el tramo real — la demanda del próximo
       partido ya lleva su nuevo ánimo. */
    pressFansWeek();
  }

  /* ---------- el recinto: obras en el tiempo y césped vivo (factory F-14,
     spec estadio) ----------
     `S.stadium = { works:[{ uid, id, kind, name, params, upId, seats,
     renova, weeksLeft, weeksTotal, merma }], debts:[{ name, weekly, left,
     weeks }], pitch, seq, capMax, pitchWarned }`. Estado de verdad: las
     obras adjudicadas con su plazo, las cuotas comprometidas y el estado
     del terreno no son derivables. Vacío en saves legados = club que
     nunca obró ni midió su césped, migración cero (normalizador).
     `S.upgrades` sigue siendo el registro de mejoras TERMINADAS — los
     saves anteriores a F-14 ya llevan ahí sus compras instantáneas con
     el appeal y la capacidad aplicados; no hay migración que hacer. */
  const STADCFG = () => (window.STAFFDEF && STAFFDEF.STADIUM) || {};
  function stadium() {
    const cfg = STADCFG();
    if (!S.stadium || typeof S.stadium !== 'object') {
      S.stadium = { works: [], debts: [], pitch: cfg.pitch0 != null ? cfg.pitch0 : 90, seq: 0, capMax: 0, pitchWarned: '' };
    }
    const st = S.stadium;
    if (!Array.isArray(st.works)) st.works = [];
    if (!Array.isArray(st.debts)) st.debts = [];
    /* F-38 (spec regla 4): el recinto crece por graderíos — zones lleva
       la fase construida de cada zona; seen los ids ya anunciados por el
       jefe de estadio (null = sin sembrar: el primer tick lo siembra en
       silencio, migración cero para saves vivos). */
    if (!st.zones || typeof st.zones !== 'object') st.zones = {};
    if (st.seen === undefined) st.seen = null;
    if (typeof st.pitch !== 'number' || !isFinite(st.pitch)) st.pitch = cfg.pitch0 != null ? cfg.pitch0 : 90;
    if (typeof st.seq !== 'number') st.seq = st.works.length;
    if (typeof st.pitchWarned !== 'string') st.pitchWarned = '';
    if (typeof st.capMax !== 'number' || !st.capMax) {
      /* Techo estructural (spec regla 4): el recinto real que el pack
         documenta si lo hay, con el margen capMul sobre el aforo —
         la grada puede crecer, el recinto no se dobla. */
      const real = (typeof D.stadiumReal === 'number' && D.stadiumReal >= 5000) ? D.stadiumReal : 0;
      const base = Math.max(real, S.capacity || D.stadiumCapacity || 30000);
      st.capMax = Math.ceil(base * (cfg.capMul || 1.2) / 500) * 500;
    }
    return st;
  }
  /* Aforo útil (spec regla 1): las obras de grada en curso merman la
     capacidad vendible mientras dura la obra — la taquilla y las
     estimaciones leen este número, no el aforo oficial. */
  function effectiveCapacity() {
    const st = stadium();
    const merma = st.works.reduce((s, w) => s + (w.kind === 'aforo' || w.kind === 'estructura' ? (w.merma || 0) : 0), 0);
    return Math.round((S.capacity || 0) * (1 - Math.min(merma, 0.5)));
  }
  /* Clasificación de obras por familia de duración (spec tabla): la
     ampliación clásica 'gradas' desaparece del catálogo — la grada crece
     por zonas y fases (F-38); la cubierta es obra estructural (su plazo
     largo y su merma de aforo); el resto de mejoras del descriptor
     siguen comprándose como obra. */
  const WORK_KIND = { parking: 'parking', parking2: 'parking', parking3: 'parking',
    cesped: 'cesped', focos: 'servicios', marcador: 'servicios', megafonia: 'servicios',
    calefaccion: 'servicios', tienda: 'servicios', museo: 'servicios',
    palcos: 'servicios', palcos2: 'servicios', restaurante: 'servicios',
    cubierta: 'estructura' };
  /* Coste del asiento escalado por reputación (spec regla 4): el club
     con nombre paga más por localidad que el modesto, dentro de la
     horquilla de la spec. */
  const seatCost = seats => {
    const cfg = STADCFG();
    const rep = reputationInfo().rep;
    const mul = clamp(1 + (rep - 70) * (cfg.seatRepStep || 0.01), cfg.seatRepMin || 0.8, cfg.seatRepMax || 1.4);
    return Math.round(seats * (cfg.seatCost || 0.15) * mul);
  };
  /* El oficio del encargado abarata la obra (obras_eficientes) y la
     gestión de mantenimiento la rebaja aún más en lo que es conservación
     pura (mantenimiento_barato → césped y parking). */
  const workCost = (base, upkeep) => {
    const cfg = STADCFG();
    let c = base * (1 - staffFx('obras_eficientes') * (cfg.costFx || 0.15));
    if (upkeep) c *= 1 - Math.min(staffFx('mantenimiento_barato'), 1) * (cfg.pitchCostFx || 0.25);
    return Math.round(c * 10) / 10;
  };
  /* Plazo de obra: el rango configurado por familia, estrechado por el
     oficio del encargado — el catálogo muestra la horquilla y la tirada
     real cae dentro al adjudicar (spec regla 1). */
  const workWeeksRange = kind => {
    const cfg = STADCFG();
    const r = (cfg.weeks && cfg.weeks[kind]) || [4, 8];
    const f = 1 - staffFx('obras_eficientes') * (cfg.durFx || 0.25);
    return [Math.max(1, Math.round(r[0] * f)), Math.max(1, Math.round(r[1] * f))];
  };
  const workWeeks = kind => { const r = workWeeksRange(kind); return randInt(r[0], r[1]); };
  const workMerma = () =>
    Math.round((STADCFG().merma || 0.10) * (1 - staffFx('obras_eficientes') * (STADCFG().mermaFx || 0.5)) * 1000) / 1000;
  /* Una obra estructural simultánea; el encargado de nivel alto
     coordina dos (spec tabla). */
  const worksMax = () =>
    feedLevel('instalaciones') === 'top' ? (STADCFG().worksMaxTop || 2) : (STADCFG().worksMax || 1);
  /* Pagar a plazos (spec tabla): lo habilita el financiero medio/alto y
     solo en obras que superan el umbral — el interesado vigila además el
     saldo y alerta cuando una obra lo compromete (en buyUpgrade). */
  const termsAllowed = item =>
    ['mid', 'top'].includes(feedLevel('financiero')) && item.cost >= (STADCFG().termMin || 40);
  /* Catálogo vivo de obras (spec reglas 4-8, F-38): la grada crece por
     ZONAS — fondos, tribuna y preferencia con sus fases secuenciales
     hasta el techo estructural — y las instalaciones del descriptor se
     ofrecen con su requisito (aforo, obra previa o palmarés): la que no
     cumple aparece bloqueada con la razón. Renovación del césped
     (repetible). La VACANTE (spec): sin instalaciones solo se ofrece la
     ampliación de zona más barata a coste máximo — trabajo de oficina
     sin quien lo gestione. */
  const ZONE_NAME = {
    norte: 'Ampliar el Fondo Norte', sur: 'Ampliar el Fondo Sur',
    tribuna: 'Ampliar la Tribuna', preferencia: 'Ampliar la Preferencia',
  };
  const upDone = id => S.upgrades.includes(id);
  /* El museo es el palmarés del club hecho visita (spec regla 6): un
     título ganado en esta carrera con este club — los del palmarés de
     otra plaza no cuelgan de estas vitrinas. */
  const clubHasTitle = () =>
    (Array.isArray(S.titles) && S.titles.length > 0)
    || !!(S.career && (S.career.palmares || []).some(p => p.club === U));
  function stadiumCatalog(all) {
    const cfg = STADCFG(), st = stadium();
    const vacant = !all && !(S.staff2 && S.staff2.instalaciones);
    const head = Math.max(0, st.capMax - (S.capacity || 0));
    const zoneMax = cfg.zoneMax || 3;
    const out = [];
    (cfg.zones || []).forEach(([zid, seats]) => {
      const lvl = st.zones[zid] || 0;
      if (lvl >= zoneMax) {
        out.push({ id: 'aforo:' + zid, kind: 'aforo', zone: zid, seats, fase: lvl, faseMax: zoneMax,
          done: true, name: ZONE_NAME[zid] || zid, desc: 'La grada crece por tramos mientras la estructura del recinto lo admite',
          cost: 0, weeks: [0, 0], merma: 0 });
        return;
      }
      if (seats > head) return; // la estructura no admite otra fase (spec regla 4)
      out.push({ id: 'aforo:' + zid, kind: 'aforo', zone: zid, seats, fase: lvl, faseMax: zoneMax, repeat: true,
        name: ZONE_NAME[zid] || zid, params: null,
        desc: 'La grada crece por tramos mientras la estructura del recinto lo admite',
        cost: workCost(seatCost(seats), false),
        weeks: workWeeksRange('aforo'),
        merma: workMerma() });
    });
    if (vacant) return out.filter(i => !i.done).sort((a, b) => a.cost - b.cost).slice(0, 1);
    out.push({ id: 'pitch', kind: 'cesped', repeat: true, renova: true,
      name: 'Renovar el césped',
      desc: 'Resiembra y drenaje nuevo: el terreno vuelve a su mejor estado',
      cost: workCost(cfg.pitchCost || 55, true), weeks: workWeeksRange('cesped'),
      merma: 0 });
    (D.stadiumUpgrades || []).forEach(u => {
      if (u.id === 'gradas') return;
      const kind = WORK_KIND[u.id] || 'servicios';
      const reqTxt = [];
      if (u.reqCap && (S.capacity || 0) < u.reqCap)
        reqTxt.push({ key: 'Requiere {n} de aforo', params: { n: fmt(u.reqCap) } });
      if (u.needs && !upDone(u.needs))
        reqTxt.push({ key: 'Requiere {name}', params: { name: '@' + ((D.stadiumUpgrades.find(x => x.id === u.needs) || {}).name || u.needs) } });
      if (u.reqTitle && !clubHasTitle())
        reqTxt.push({ key: 'Requiere un título en el palmarés' });
      out.push({ id: u.id, kind, repeat: false, upId: u.id,
        name: u.name, desc: u.desc,
        cost: workCost(u.cost, kind === 'cesped' || kind === 'parking'),
        weeks: workWeeksRange(kind),
        merma: kind === 'estructura' ? workMerma() : 0,
        locked: reqTxt.length > 0, reqTxt,
        gainWeek: u.weekly ? Math.max(1, Math.round((cfg[u.weekly] || 0) * incomeFactor())) : 0,
        gainHome: u.gate ? Math.round(cfg[u.gate] || 0) : 0,
        done: upDone(u.id) });
    });
    return out;
  }
  /* Escala del negocio del recinto (spec regla 7): los ingresos de
     tienda y museo siguen la reputación del club y la demanda de la
     división — la tienda del coloso vende más que la del modesto. */
  function incomeFactor() {
    return clamp(reputationInfo().rep / 70, 0.5, 1.8) * (D.gateDemand || 1);
  }
  /* Lo que rinde cada jornada (tienda, museo) y cada partido en casa
     (palcos, restaurante) — líneas honestas del ledger. */
  function weeklyInstallations(tag) {
    const cfg = STADCFG();
    (D.stadiumUpgrades || []).forEach(u => {
      if (!u.weekly || !upDone(u.id)) return;
      ledger(u.ledger || 'Instalaciones {tag}', { tag },
        Math.max(1, Math.round((cfg[u.weekly] || 0) * incomeFactor())));
    });
  }
  function vipGate() {
    const cfg = STADCFG();
    return Math.round((D.stadiumUpgrades || []).reduce((s, u) =>
      s + (u.gate && upDone(u.id) ? (cfg[u.gate] || 0) : 0), 0));
  }
  /* La comodidad que se nota en la puerta (spec regla 3): los niveles
     de parking suman demanda de asistencia. */
  function parkingBoost() {
    const cfg = STADCFG();
    return (D.stadiumUpgrades || []).reduce((s, u) =>
      s + (u.demand && upDone(u.id) ? (cfg[u.demand] || 0) : 0), 0);
  }
  /* Lectura para la pantalla y los harness — el estado del recinto ya
     digesto: obras con su cuenta atrás, cuotas vivas, césped, techos. */
  function stadiumState() {
    const st = stadium();
    return {
      pitch: st.pitch, works: st.works.slice(), debts: st.debts.slice(),
      zones: Object.assign({}, st.zones),
      capMax: st.capMax, capacity: S.capacity, effective: effectiveCapacity(),
      worksMax: worksMax(), vacant: !(S.staff2 && S.staff2.instalaciones),
      terms: ['mid', 'top'].includes(feedLevel('financiero')),
      real: (typeof D.stadiumReal === 'number' && D.stadiumReal >= 5000) ? D.stadiumReal : 0,
    };
  }
  /* Adjudicar la obra (spec reglas 1, 3 y tabla): el encargado propone
     plazos, obras simultáneas y coste; el financiero permite pagar a
     cuotas y alerta si compromete el saldo. La obra no aplica nada al
     firmar — el aforo, la mejora o el césped nuevo llegan cuando
     termina (workFinish en stadiumWeek). `opts.terms` solo cuenta si el
     financiero lo habilita. */
  function buyUpgrade(id, opts) {
    const st = stadium(), cfg = STADCFG();
    const item = stadiumCatalog().find(x => x.id === id);
    if (!item || item.done || item.locked) return false;
    if (st.works.length >= worksMax()) return false;
    const terms = !!(opts && opts.terms) && termsAllowed(item);
    if (!terms && item.cost > S.money) return false;
    const weeks = workWeeks(item.kind);
    const nameObj = item.upId ? '@' + item.name : { key: item.name, params: item.params || {} };
    st.works.push({
      uid: 'w' + (++st.seq), id: item.id, kind: item.kind, zone: item.zone || null,
      name: item.name, params: item.params || null, upId: item.upId || null,
      seats: item.seats || 0, renova: !!item.renova,
      weeksLeft: weeks, weeksTotal: weeks,
      merma: (item.kind === 'aforo' || item.kind === 'estructura') ? workMerma() : 0,
    });
    if (terms) {
      const n = cfg.termWeeks || 8;
      st.debts.push({ name: nameObj, weekly: Math.round(item.cost / n * 10) / 10, left: item.cost, weeks: n });
    } else {
      ledger('Obras: {name}', { name: nameObj }, -item.cost);
      const cf = cashForecast();
      if (cf && cf.rows && cf.rows[0] && cf.rows[0].lo < 0) {
        feed('financiero', 'La obra «{name}» compromete el saldo: la previsión de caja a 4 semanas queda en negativo.',
          { name: nameObj }, 'warn', { open: 'caja' });
      }
    }
    const key = 'Comienzan las obras del {stadium}: {name} — {n} semanas de plazo.';
    const params = { stadium: TEAM[U].stadium, name: nameObj, n: weeks };
    addNews(key, params, 'Club');
    feed('instalaciones', key, params, 'info', { open: 'estadio' });
    return true;
  }
  /* La obra que se cierra (spec regla 1): el aforo sube, la mejora pasa
     al registro de hechas o el césped vuelve a su mejor estado. */
  function workFinish(w) {
    const st = stadium();
    if (w.seats) S.capacity += w.seats;
    if (w.zone) st.zones[w.zone] = (st.zones[w.zone] || 0) + 1;
    if (w.upId && !S.upgrades.includes(w.upId)) S.upgrades.push(w.upId);
    if (w.renova) st.pitch = STADCFG().pitch0 != null ? STADCFG().pitch0 : 90;
    const name = w.params ? { key: w.name, params: w.params } : '@' + w.name;
    const key = w.seats
      ? 'Terminadas las obras del {stadium}: {name} — el aforo llega a {n} localidades.'
      : w.renova
        ? 'Terminadas las obras del {stadium}: {name} — el terreno vuelve a estar como nuevo.'
        : 'Terminadas las obras del {stadium}: {name}.';
    const params = { stadium: TEAM[U].stadium, name, n: fmt(S.capacity) };
    addNews(key, params, 'Club');
    feed('instalaciones', key, params, 'info', { open: 'estadio' });
  }
  /* El pulso semanal del recinto (spec regla 2): las cuotas de obra
     golpean la caja, la cuenta atrás cierra obras y el césped respira —
     recuperación natural acelerada por el encargado (cesped_recupera)
     contra el desgaste ambiental que la conservación frena
     (estadio_mejor). Avisa por el panel cuando el terreno se deteriora. */
  function stadiumWeek(tag, wk) {
    const st = stadium(), cfg = STADCFG();
    for (let i = st.debts.length - 1; i >= 0; i--) {
      const d = st.debts[i];
      const q = Math.min(d.weekly, d.left);
      d.left = Math.round((d.left - q) * 10) / 10;
      ledger('Cuota de obra: {name} {tag}', { name: d.name, tag }, -q, wk);
      if (d.left <= 0) {
        st.debts.splice(i, 1);
        feed('financiero', 'Obra saldada: {name} quedó pagada con la última cuota.',
          { name: d.name }, 'info', { open: 'caja' });
      }
    }
    const done = st.works.filter(w => --w.weeksLeft <= 0);
    st.works = st.works.filter(w => w.weeksLeft > 0);
    done.forEach(workFinish);
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const ambiente = (cfg.pitchWeekWear || 0.4) * (1 - Math.min(fxm.estadio_mejor || 0, 1) * 0.5);
    const recupera = (cfg.pitchRecover || 1.0) + (fxm.cesped_recupera || 0) * (cfg.pitchRecoverFx || 1.5);
    st.pitch = clamp(Math.round((st.pitch + recupera - ambiente) * 10) / 10, 0, 100);
    const warn = cfg.pitchWarn || 55, bad = cfg.pitchBad || 40;
    if (st.pitch < bad) {
      if (st.pitchWarned !== 'bad') {
        st.pitchWarned = 'bad';
        feed('instalaciones', 'El césped está muy deteriorado ({n}%): más lesiones y peor juego en casa — conviene renovarlo ya.',
          { n: Math.round(st.pitch) }, 'urgent', { open: 'estadio' });
      }
    } else if (st.pitch < warn) {
      if (!st.pitchWarned) {
        st.pitchWarned = 'warn';
        feed('instalaciones', 'El césped se está deteriorando ({n}%): una renovación lo devolvería a su estado.',
          { n: Math.round(st.pitch) }, 'warn', { open: 'estadio' });
      }
    } else st.pitchWarned = '';
    /* Las instalaciones que rinden (spec regla 7): tienda y museo
       ingresan en la misma cadencia que la tele y las nóminas. */
    weeklyInstallations(tag);
    /* El jefe de estadio avisa cuando una obra nueva queda a nuestro
       alcance (spec regla 6) — la semilla silenciosa evita que un save
       vivo anuncie el catálogo entero la primera vez, y sin encargado
       la memoria de lo visto sigue creciendo para que ficharlo más
       tarde no suelte un aluvión de avisos viejos. */
    const catFull = stadiumCatalog(true);
    if (!Array.isArray(st.seen)) {
      st.seen = catFull.filter(i => !i.locked && !i.done).map(i => i.id);
    } else {
      const staffOk = !!(S.staff2 && S.staff2.instalaciones);
      catFull.forEach(i => {
        if (i.locked || i.done || st.seen.includes(i.id)) return;
        st.seen.push(i.id);
        if (staffOk) {
          feed('instalaciones', 'Ya podemos construir: {name} — el estadio llegó a su requisito.',
            { name: i.upId ? '@' + i.name : { key: i.name, params: i.params || {} } },
            'info', { open: 'estadio' });
        }
      });
    }
  }
  /* Lluvia del partido (spec regla 2): determinista por evento — no se
     guarda, se deriva del hash de la fecha. El invierno (jornadas
     rainFrom-rainTo) moja más que el resto de la temporada. */
  function rainAt() {
    const cfg = STADCFG();
    const H = PCF.evolution && PCF.evolution.hash;
    if (!H) return false;
    const round = (S.results || []).length + 1;
    const cold = round >= (cfg.rainFrom || 10) && round <= (cfg.rainTo || 26);
    const pct = (cfg.rainPct || {})[cold ? 'cold' : 'warm'] || 0.2;
    return (H((D.careerId || 'x') + '|' + (D.season || '') + '|rain|' + S.ev) % 100) < pct * 100;
  }
  /* El desgaste del terreno tras cada partido en casa (spec regla 2):
     la partida misma le come al césped y la lluvia lo acelera; la
     conservación del encargado frena la caída. Corre en afterMatch, ya
     tiradas las lesiones de la fecha — el castigo es para lo que viene. */
  function stadiumMatchWear(r) {
    if (!r.userHome || r.neutral) return;
    const st = stadium(), cfg = STADCFG();
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const prot = 1 - Math.min(fxm.estadio_mejor || 0, 1) * 0.5;
    /* La calefacción del terreno (F-38, spec regla 8): el hielo y la
       lluvia ya no le comen nada al césped — el desgaste ordinario del
       partido sigue contando. */
    const lluvia = upDone('calefaccion') ? 0 : (rainAt() ? (cfg.pitchRainWear || 2) : 0);
    const wear = ((cfg.pitchHomeWear || 3) + lluvia) * prot;
    st.pitch = clamp(Math.round((st.pitch - wear) * 10) / 10, 0, 100);
  }
  /* El terreno castigado se nota en casa (spec regla 2): penalización
     leve de fuerza solo cuando el usuario es local — el césped a medida
     del encargado (cesped_superficie) la mitiga. */
  function pitchPenalty() {
    const cfg = STADCFG();
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const sup = 1 - Math.min(fxm.cesped_superficie || 0, 1) * (cfg.pitchSurfFx || 0.5);
    return (cfg.pitchStrPen || 1.5) * (1 - stadium().pitch / 100) * sup;
  }

  /* ---------- la junta: objetivo de temporada y confianza (factory F-11,
     spec directiva reglas 1, 2 y 5) ----------
     `S.board = { objective, confidence, prev, notices[], trail[],
     offTrack, rumorAt, done, warned, lowNoted, goodNoted }`. El objetivo
     lo fija el palco según la fuerza de la plantilla y el presupuesto —
     el ranking derivado de medias reales, la misma lectura que reparte
     Europa — endurecido o templado por la escalera de dificultad del
     setup (regla 5: a más dificultad, junta más exigente). La confianza
     (0-100) se mueve con los resultados contra la expectativa, la tabla
     contra el objetivo, los derbis, las rachas, la economía que la junta
     también lee (rojos de finance) y el vestuario que intuye (moral del
     once). Estado de verdad: ni la exigencia fijada ni el ánimo del
     palco son derivables — vacío en saves legados = junta que nunca se
     reunió, migración cero (se resiembra el objetivo y la confianza de
     apertura). El cese (F-12) tiene su máquina propia justo debajo:
     ultimátum y destitución por las tres causas de la spec. */
  const BOARD_CFG = () => (window.STAFFDEF && STAFFDEF.BOARD) || {};
  const BOARD_OBJ_LABEL = {
    campeon: 'Ser campeón de Liga',
    europa: 'Jugar competición europea la próxima temporada',
    copa: 'Hacer algo grande en la Copa',
    permanencia: 'La permanencia tranquila',
    nodescender: 'No descender',
    ascenso: 'El ascenso a Primera',
  };
  /* Rivalidades que el palco siente dobles: pares de fragmentos sobre el
     nombre oficial sin diacríticos. El mundo divergente no garantiza la
     otra mitad — la firma solo se aplica cuando el rival existe. */
  const DERBY_PAIRS = [
    ['real madrid', 'atletico'], ['real madrid', 'barcelona'],
    ['barcelona', 'espanyol'], ['sevilla', 'betis'],
    ['athletic', 'real sociedad'], ['celta', 'deportivo'],
    ['valencia', 'levante'], ['valencia', 'villarreal'],
    ['sevilla', 'malaga'], ['betis', 'malaga'], ['recreativo', 'malaga'],
    ['sevilla', 'recreativo'], ['betis', 'recreativo'],
    ['sporting', 'oviedo'], ['zaragoza', 'osasuna'],
    ['manchester united', 'liverpool'], ['manchester united', 'manchester city'],
    ['arsenal', 'tottenham'], ['liverpool', 'everton'],
    ['milan', 'inter'], ['juventus', 'inter'], ['juventus', 'torino'], ['roma', 'lazio'],
  ];
  const boardNorm = n => (n || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function boardIsDerby(idA, idB) {
    const a = boardNorm(TEAM[idA] && TEAM[idA].name);
    const b = boardNorm(TEAM[idB] && TEAM[idB].name);
    return DERBY_PAIRS.some(([x, y]) => (a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x)));
  }
  /* El objetivo se deriva del ranking de fuerza (1º al mejor de la liga):
     campeón para la élite, Europa para los seis primeros, la Copa como
     la alegría de la clase media, permanencia/nodescender para el
     resto — en Segunda, ascenso o salvación. La dificultad del setup
     corre la exigencia ~0.6 puestos por nivel sobre 5. Parametrizable:
     las ofertas de otros clubes (F-13) firman el objetivo que esa junta
     fijaría la próxima temporada, leído en la tabla de fuerzas de SU
     liga. */
  function objectiveFor(str, strengths, div) {
    const cfg = BOARD_CFG();
    const n = strengths.length;
    const rank = 1 + strengths.filter(x => (x || 0) > str).length;
    const demand = Math.round((mgr('difficulty', 5) - 5) * (cfg.objDemand != null ? cfg.objDemand : 0.6));
    const eff = clamp(rank - demand, 1, n);
    const downLine = n - 2;                    // última plaza que se salva (descienden 3)
    const hayCopa = !!C.copa, hayEuro = !!(C.ucl || C.uefa);
    let key, target;
    if (div > 1) {
      if (eff <= 3) { key = 'ascenso'; target = Math.min(3, downLine); }
      else if (eff <= downLine - 3) { key = 'permanencia'; target = downLine - 2; }
      else { key = 'nodescender'; target = downLine; }
    } else if (eff <= 2) { key = 'campeon'; target = 3; }
    else if (eff <= 6 && hayEuro) { key = 'europa'; target = 6; }
    else if (eff <= Math.max(10, downLine - 5) && hayCopa) { key = 'copa'; target = 12; }
    else if (eff <= downLine - 2) { key = 'permanencia'; target = downLine - 2; }
    else { key = 'nodescender'; target = downLine; }
    return { key, target, rank, label: BOARD_OBJ_LABEL[key] };
  }
  function boardObjective() {
    return objectiveFor((TEAM[U] && TEAM[U].strength) || 70, D.teams.map(t => t.strength || 0), D.div || 1);
  }
  function boardSeed() {
    const cfg = BOARD_CFG(), c0 = cfg.conf0 != null ? cfg.conf0 : 62;
    const b = {
      objective: boardObjective(), confidence: c0, prev: c0,
      notices: [], trail: [], offTrack: 0, rumorAt: -99, done: null,
      warned: false, lowNoted: false, goodNoted: false,
      ultimatum: null, fired: null, sackWarn: {},
      future: null,
    };
    /* La memoria del verano: ascender o acabar arriba llega respaldado,
       descender llega vigilado. career.history cruza la transición. */
    const h = (S.career && Array.isArray(S.career.history)) ? S.career.history[S.career.history.length - 1] : null;
    if (h && typeof h.pos === 'number') {
      const div = D.div || 1, line = (D.teams.length || 20) - 2;
      if (h.div > div) b.confidence += cfg.confPrevBad != null ? cfg.confPrevBad : -8;
      else if (h.div < div) b.confidence += cfg.confPrevGood != null ? cfg.confPrevGood : 6;
      else if (h.pos <= 6) b.confidence += 4;
      else if (h.pos > line) b.confidence += cfg.confPrevBad != null ? cfg.confPrevBad : -8;
    }
    b.confidence = clamp(Math.round(b.confidence * 10) / 10, 30, 80);
    b.prev = b.confidence;
    return b;
  }
  function board() {
    if (!S.board || typeof S.board !== 'object') { S.board = boardSeed(); return S.board; }
    const b = S.board;
    if (typeof b.confidence !== 'number' || !isFinite(b.confidence)) b.confidence = 62;
    if (typeof b.prev !== 'number') b.prev = b.confidence;
    if (!b.objective || !b.objective.key) b.objective = boardObjective();
    if (!Array.isArray(b.notices)) b.notices = [];
    if (!Array.isArray(b.trail)) b.trail = [];
    if (typeof b.offTrack !== 'number') b.offTrack = 0;
    if (typeof b.rumorAt !== 'number') b.rumorAt = -99;
    if (typeof b.done === 'undefined') b.done = null;
    if (typeof b.ultimatum === 'undefined') b.ultimatum = null;
    if (typeof b.fired === 'undefined') b.fired = null;
    if (!b.sackWarn || typeof b.sackWarn !== 'object') b.sackWarn = {};
    /* Las ofertas de verano (F-13) no se normalizan: `offers`/`offersForeign`
       vacíos significan «no generadas todavía» — el tablón se compone la
       primera vez que la pantalla del futuro lo pregunta y se guarda con
       el save; `future` guarda la firma si la hubo. */
    if (typeof b.future === 'undefined') b.future = null;
    return b;
  }
  function boardNotice(key, params) {
    const b = board();
    b.notices.unshift({ ev: S.ev, key, params: params || {} });
    const cap = BOARD_CFG().notices || 8;
    if (b.notices.length > cap) b.notices.length = cap;
  }
  /* El movimiento de la confianza con sus dos moduladores de la tabla
     «rol, nivel, efecto»: el psicólogo maduro amortigua la caída en
     rachas (la junta lee vestuario estable) y la dificultad endurece el
     castigo (0.76× a nivel 1 → 1.3× a nivel 10). */
  function boardApply(d) {
    const b = board(), cfg = BOARD_CFG();
    if (d < 0) {
      d *= 1 - Math.min(staffFx('psico_resiliencia'), 1) * (cfg.psicoCushion != null ? cfg.psicoCushion : 0.5);
      d *= clamp(1 + (mgr('difficulty', 5) - 5) * (cfg.diffDownStep || 0.06), 0.6, 1.4);
    }
    b.prev = b.confidence;
    b.confidence = clamp(Math.round((b.confidence + d) * 10) / 10, 0, 100);
  }
  /* Resultado contra la expectativa de fuerza: ganar al fuerte sube ~5,
     ganar al débil ~1; perder con el débil duele ~5 y con el fuerte ~1. */
  function boardResultDelta(outcome, rivalId) {
    const cfg = BOARD_CFG();
    const rStr = (TEAM[rivalId] && TEAM[rivalId].strength) || 75;
    const exp = clamp((userStrength() - rStr) / 8, -1, 1);
    return outcome === 'V' ? (cfg.winBase || 3) - exp * (cfg.winExp || 2)
      : outcome === 'E' ? -exp * (cfg.drawExp || 2.5)
      : -(cfg.lossBase || 3) - exp * (cfg.lossExp || 2);
  }
  function boardMatch(m, comp) {
    const b = board(), cfg = BOARD_CFG();
    const rivalId = m.h === U ? m.a : m.h;
    const ug = m.h === U ? m.hg : m.ag, rg = m.h === U ? m.ag : m.hg;
    const outcome = ug > rg ? 'V' : ug < rg ? 'D' : 'E';
    let d = boardResultDelta(outcome, rivalId);
    if (boardIsDerby(m.h, m.a)) d *= cfg.derbyMul || 1.6;
    if (comp !== 'liga') {
      /* La copa pesa entera solo si la junta la pidió; el resto de
         competiciones se lee con atenuación. */
      const relevante = (b.objective.key === 'copa' && comp === 'copa')
        || (b.objective.key === 'europa' && comp === S.euroComp);
      d *= relevante ? 1 : 0.6;
    }
    boardApply(d);
  }
  /* Estado del objetivo en la tabla: cumplido cuando el primero bajo la
     línea ya no te alcanza, fracasado cuando ni ganándolo todo llegas
     (para permanencia/nodescender: el descenso matemático; la Copa solo
     la resuelven la copa misma y un descenso matemático). */
  function boardStatus() {
    const b = board(), obj = b.objective || {};
    const played = (S.results || []).length;
    if (obj.key === 'copa') {
      const cp = S.cups && S.cups.copa;
      if (cp && cp.champion) return 'done';
      if (cp && cp.alive === false && !cp.champion) return 'failed';
    }
    if (!played) return 'ontrack';
    const n = D.teams.length, downLine = n - 2;
    const row = S.table[U], pos = positionOf(U), remain = Math.max(0, ROUNDS - played);
    const table = standings();
    const maxOf = i => (table[i] ? table[i].pts + remain * 3 : 0);
    const ptsAt = i => (table[i] ? table[i].pts : 0);
    const boundary = (obj.key === 'campeon' || obj.key === 'europa') ? obj.target : downLine;
    if (obj.key !== 'copa' && row.pts > maxOf(boundary)) return 'done';
    if (row.pts + remain * 3 < ptsAt(boundary - 1)) return 'failed';
    if (pos > boundary + 2) return 'risk';
    return 'ontrack';
  }
  /* La lectura del palco para la vista: la precisión la da el asistente
     (tabla de la spec) — top la lee al punto, medio la sitúa por decena
     y sin él el palco solo murmura. */
  function boardRead() {
    const b = board();
    const band = feedLevel('asistente');
    return {
      objective: b.objective,
      confidence: b.confidence, prev: b.prev,
      trend: b.confidence - b.prev,
      status: boardStatus(),
      pos: (S.results || []).length ? positionOf(U) : null,
      read: band === 'top' ? 'exact' : band === 'mid' ? 'range' : 'vague',
      band, notices: b.notices, done: b.done, offTrack: b.offTrack,
      ultimatum: b.ultimatum, fired: b.fired,
      disponibles: S.squad.filter(matchFit).length,
    };
  }
  /* El pulso semanal de la junta dentro del ciclo de liga: resultado de
     la jornada, tabla contra el objetivo, racha, rojos y vestuario; los
     umbrales cruzados dejan comunicado y el rumor corre por la prensa. */
  function boardWeek(um) {
    const b = board(), cfg = BOARD_CFG();
    boardMatch(um, 'liga');
    const pos = positionOf(U), obj = b.objective;
    if (pos <= obj.target) { b.offTrack = 0; boardApply(cfg.posOk != null ? cfg.posOk : 0.5); }
    else if (pos > obj.target + (cfg.posSlack != null ? cfg.posSlack : 3)) {
      b.offTrack++;
      boardApply(-(cfg.posMiss || 1.5));
      if (b.offTrack === (cfg.offTrackWarn || 3))
        boardNotice('La junta ve alejarse el objetivo de la temporada y lo traslada al mánager.');
    } else b.offTrack = 0;
    const last = (S.table[U] && S.table[U].last) || [];
    const tail = last.slice(-(cfg.streakN || 3));
    if (tail.length >= (cfg.streakN || 3)) {
      if (tail.every(r => r === 'D')) boardApply(-(cfg.streakDown || 2));
      else if (tail.every(r => r === 'V')) boardApply(cfg.streakUp || 1);
    }
    const red = (S.finance && S.finance.red) || 0;
    if (red >= (cfg.redDeepAt || 3)) boardApply(-(cfg.redDeep || 3));
    else if (red >= 1) boardApply(-(cfg.redWeek || 1.5));
    const xi = S.xi.map(player).filter(Boolean);
    const moral = xi.length ? xi.reduce((a, p) => a + (p.moral || 0), 0) / xi.length : 90;
    if (moral < (cfg.moralLow || 75)) boardApply(-(cfg.moralHit || 1));
    else if (moral > (cfg.moralHigh || 92)) boardApply(cfg.moralBonus || 0.5);
    b.trail.push(b.confidence);
    if (b.trail.length > 4) b.trail.shift();
    const warn = cfg.warnBelow || 40, low = cfg.lowBelow || 25, good = cfg.goodAbove || 80;
    if (b.confidence < warn && !b.warned) {
      b.warned = true;
      boardNotice('Comunicado de la junta: «Seguimos confiando en el proyecto, pero los resultados deben mejorar».');
    } else if (b.confidence >= warn + 8) b.warned = false;
    if (b.confidence < low && !b.lowNoted) {
      b.lowNoted = true;
      boardNotice('La junta transmite su preocupación al vestuario: exige una reacción inmediata.');
    } else if (b.confidence >= low + 8) b.lowNoted = false;
    if (b.confidence >= good && !b.goodNoted) {
      b.goodNoted = true;
      boardNotice('La junta se muestra satisfecha con el rumbo del equipo.');
    } else if (b.confidence < good - 10) b.goodNoted = false;
    const jornada = S.results.length;
    if (b.confidence < (cfg.rumorBelow || 35) && jornada - b.rumorAt >= (cfg.rumorEvery || 4)) {
      b.rumorAt = jornada;
      addNews('Corren rumores en la ciudad: la junta se reunirá para valorar el momento del banquillo.', {}, 'Club');
    }
    const st = boardStatus();
    if (st === 'done' && b.done !== 'done') {
      b.done = 'done';
      boardNotice('La junta celebra el objetivo cumplido con jornadas de sobra.');
      boardObjBonus();
    } else if (st === 'failed' && b.done !== 'failed') {
      b.done = 'failed';
      boardNotice('La junta asume que el objetivo de la temporada queda fuera de alcance.');
    }
    boardCese();
  }
  /* PV-14 — la prima por objetivo prometida en la Junta se abona al
     cumplirse la meta (mismo baremo que la prima por victoria: n
     millones por jugador del once) y el vestuario celebra el cheque
     con un empujón de moral proporcional a la promesa. */
  function boardObjBonus() {
    const n = S.bonusObj || 0;
    if (n <= 0) return;
    ledger('Primas por objetivo', {}, -n * 11);
    boardNotice('La junta abona la prima prometida por el objetivo: {n} millones repartidos en el vestuario.', { n: n * 11 });
    (S.squad || []).forEach(p => { p.moral = clamp((p.moral == null ? 85 : p.moral) + n * 2, 30, 99); });
  }
  /* Las copas también mueven el palco: el resultado con su atenuación,
     y el hito de la eliminatoria cuando la junta la pidió — la Copa del
     objetivo se gana doble y se pierde con comunicado de fracaso. */
  function boardCup(m, comp, tieResult) {
    const b = board(), cfg = BOARD_CFG();
    boardMatch(m, comp);
    boardCese();
    if (!tieResult) return;
    const relevante = (b.objective.key === 'copa' && comp === 'copa')
      || (b.objective.key === 'europa' && comp === S.euroComp);
    if (S.cups && S.cups[comp] && S.cups[comp].champion && b.done !== 'done') {
      b.done = 'done';
      boardApply(cfg.cupWin || 8);
      boardNotice('La junta celebra el objetivo cumplido: el título ya luce en la vitrina.');
      boardObjBonus();
      return;
    }
    if (tieResult.won) {
      if (relevante) {
        boardApply(cfg.cupPass || 2);
        boardNotice('La junta celebra el pase de ronda: el objetivo respira.');
      }
    } else {
      boardApply(relevante ? -(cfg.cupOut || 6) : -(cfg.cupOutSoft || 2));
      if (b.objective.key === 'copa' && comp === 'copa' && b.done !== 'failed') {
        b.done = 'failed';
        boardNotice('La junta asume que el objetivo de la temporada queda fuera de alcance.');
      }
    }
  }

  /* ---------- el cese (factory F-12, spec directiva regla 3) ----------
     El arco PCF5 (avisos de preocupación → urgencia → mensaje de cese por
     causa) convertido en estado jugable: comunicado «preocupada» cuando
     una causa entra en zona de aviso, ultimátum con plazo cuando la causa
     se consuma y destitución si el plazo muere sin revertirla. Las tres
     causas son las medidas en el original: rendimiento (confianza <20
     con el objetivo incumplido en el tramo), económico (≥4 semanas
     seguidas en números rojos — el contador de finance) y plantilla
     (<16 jugadores disponibles, la regla dura: ni lesionados ni
     sancionados cuentan). El asistente avisa antes del ultimátum según
     su banda (la tabla de la spec): top lee la zona amplia (~2 jornadas
     de margen), el medio la zona justa; bajo y vacante se enteran por el
     comunicado, como todos. Con la carrera muerta (fired) la partida
     queda para repaso — el save se conserva — pero la temporada ya no
     avanza: playNext se niega. */
  const CESE_KINDS = ['rendimiento', 'economico', 'plantilla'];
  /* Fotografía del momento para las causas y las zonas de aviso: la zona
     «justa» es el preámbulo inmediato de la causa (el comunicado de la
     junta); la «amplia» es el margen que solo lee el asistente top. */
  function boardThreats() {
    const b = board(), cfg = BOARD_CFG();
    const disp = S.squad.filter(matchFit).length;
    const red = (S.finance && S.finance.red) || 0;
    const st = boardStatus();
    const objMiss = st === 'risk' || st === 'failed' || b.offTrack > 0;
    const fireConf = cfg.fireConf != null ? cfg.fireConf : 20;
    const fireRed = cfg.fireRed || 4;
    const fireSquad = cfg.fireSquad || 16;
    const margin = cfg.warnMargin != null ? cfg.warnMargin : 10;
    const wide = cfg.warnWide != null ? cfg.warnWide : 8;
    return {
      disp, red, st, objMiss,
      tight: {
        rendimiento: b.confidence < fireConf + margin && objMiss,
        economico: red >= fireRed - 1,
        plantilla: disp <= fireSquad + 1,
      },
      wide: {
        rendimiento: b.confidence < fireConf + margin + wide && objMiss,
        economico: red >= Math.max(1, fireRed - 2),
        plantilla: disp <= fireSquad + 2,
      },
    };
  }
  /* Las causas del cese tal cual la spec, en su orden. */
  function boardCauses() {
    const b = board(), cfg = BOARD_CFG(), th = boardThreats(), out = [];
    if (b.confidence < (cfg.fireConf != null ? cfg.fireConf : 20) && th.objMiss) out.push('rendimiento');
    if (th.red >= (cfg.fireRed || 4)) out.push('economico');
    if (th.disp < (cfg.fireSquad || 16)) out.push('plantilla');
    return out;
  }
  /* El plazo del ultimátum: base por causa (la regla dura de la plantilla
     no admite esperas) acortado por la escalera de dificultad del setup —
     a nivel 10 quedan ~2 semanas; a nivel 1, holgura. */
  function ultimWeeks(kind) {
    const cfg = BOARD_CFG();
    const base = kind === 'plantilla'
      ? (cfg.ultimSquad != null ? cfg.ultimSquad : 2)
      : (cfg.ultimWeeks != null ? cfg.ultimWeeks : 4);
    const d = mgr('difficulty', 5) - 5;
    return clamp(Math.round(base - d * (cfg.diffUltimStep || 0.4)), 2, 8);
  }
  const CESE_WARN_NOTICE = {
    rendimiento: 'La junta está preocupada: el rumbo deportivo se aleja del objetivo fijado.',
    economico: 'La junta está preocupada por la cuenta: {n} semanas seguidas en números rojos.',
    plantilla: 'La junta está preocupada por la plantilla: solo {n} jugadores disponibles.',
  };
  const CESE_WARN_FEED = {
    rendimiento: 'El palco baraja un ultimátum si los resultados no cambian: la confianza está al límite.',
    economico: 'Si la cuenta sigue en rojo un par de semanas más, la junta pondrá un ultimátum.',
    plantilla: 'Con tan pocos jugadores disponibles, la junta está a un paso de exigir reacción.',
  };
  const CESE_ULT_NOTICE = {
    rendimiento: 'Ultimátum de la junta: {n} semanas para sacar al equipo del pozo o habrá cambio de banquillo.',
    economico: 'Ultimátum de la junta: {n} semanas para sacar la cuenta de los números rojos.',
    plantilla: 'Ultimátum de la junta: {n} semanas para devolver la plantilla al mínimo de jugadores disponibles.',
  };
  const CESE_FIRE_NOTICE = {
    rendimiento: 'Comunicado oficial: la junta ha decidido cesar al mánager — los resultados, lejos del objetivo, no daban para más.',
    economico: 'Comunicado oficial: la junta ha decidido cesar al mánager — la cuenta no sale y el club no puede seguir así.',
    plantilla: 'Comunicado oficial: la junta ha decidido cesar al mánager por la pésima gestión de la plantilla, que no cuenta con el número mínimo de jugadores.',
  };
  const CESE_FIRE_NEWS = {
    rendimiento: 'La junta del {team} destituye al mánager: la racha de resultados se alejó demasiado del objetivo.',
    economico: 'La junta del {team} destituye al mánager: las semanas en números rojos agotaron la paciencia del palco.',
    plantilla: 'La junta del {team} destituye al mánager: la plantilla se quedó sin el número mínimo de jugadores disponibles.',
  };
  /* La destitución: la carrera muere en el club — el save queda para
     repaso y la temporada ya no avanza; la pantalla de cese ofrece la
     salida a una carrera nueva. */
  function boardFire(kind) {
    const b = board();
    b.ultimatum = null;
    b.fired = { kind, ev: S.ev, round: (S.results || []).length };
    boardNotice(CESE_FIRE_NOTICE[kind]);
    addNews(CESE_FIRE_NEWS[kind], { team: TEAM[U].name }, 'Club');
  }
  const boardFired = () => board().fired || null;
  /* La máquina del cese, una vez por semana de calendario (jornada de
     liga y eliminatoria de copa cuentan lo mismo para el palco): con
     ultimátum vivo solo hay dos salidas — revertir la causa o morir en
     el plazo; sin él, la zona de aviso deja el comunicado «preocupada»
     una vez por episodio y el asistente con oficio avisa antes de que
     caiga el martillo. */
  function boardCese() {
    const b = board();
    if (b.fired) return;
    const th = boardThreats();
    const causes = boardCauses();
    if (b.ultimatum) {
      const u = b.ultimatum;
      if (!causes.includes(u.kind)) {
        b.ultimatum = null;
        boardNotice('La junta levanta el ultimátum: la situación se ha revertido a tiempo.');
      } else {
        u.weeks--;
        if (u.weeks <= 0) boardFire(u.kind);
      }
      return;
    }
    if (causes.length) {
      const kind = causes[0];
      b.ultimatum = { kind, weeks: ultimWeeks(kind), at: S.ev };
      boardNotice(CESE_ULT_NOTICE[kind], { n: b.ultimatum.weeks });
      addNews('La junta del {team} fija un ultimátum al banquillo: {n} semanas para revertir la situación.',
        { team: TEAM[U].name, n: b.ultimatum.weeks }, 'Club');
      return;
    }
    CESE_KINDS.forEach(kind => {
      if (th.tight[kind] && !b.sackWarn[kind]) {
        b.sackWarn[kind] = true;
        boardNotice(CESE_WARN_NOTICE[kind], { n: kind === 'plantilla' ? th.disp : th.red });
      } else if (!th.tight[kind]) b.sackWarn[kind] = false;
    });
    const band = feedLevel('asistente');
    if (band === 'top' || band === 'mid') {
      const zone = band === 'top' ? th.wide : th.tight;
      CESE_KINDS.forEach(kind => {
        if (zone[kind]) feed('asistente', CESE_WARN_FEED[kind], {}, 'warn', { open: 'decisiones' }, 'cese:' + kind);
      });
    }
  }

  /* ---------- el futuro del mánager (factory F-13, spec directiva regla 4)

     Al cerrarse la temporada el banquillo entra en el mercado: la junta
     decide si le renueva (confianza ≥ renewConf) y los clubes llaman
     según la reputación del mánager contra su fuerza — la misma
     gramática del fichaje de jugadores: el chico quiere al que está por
     encima de su estación, el grande solo llama al reputado y el
     extranjero pesa menos. El tablón es determinista por carrera
     (misma seed = mismas ofertas, tras save/load y tras «repetir
     temporada»), se compone perezoso al abrir la mesa y se graba con el
     save; la firma también viaja en él. La decisión se ejecuta en la
     transición (packboot): renovar conserva la carrera, fichar por otro
     club de la liga salta el banquillo dentro del pack, y la oferta
     extranjera arranca una rama de carrera en el SeasonPack de esa
     liga — siempre con la memoria del mánager a cuestas. */
  const packbootReady = () => !!(window.PCF && PCF.packboot && PCF.packboot.active && PCF.packboot.active());
  /* La probabilidad de llamada por distancia rep−fuerza: por encima,
     casi todo el barrio llama hasta el desvanecimiento «no vendrá»;
     por debajo, cae offerOverPen por punto — el gigante es una llamada
     de ensueño que solo una reputación alta hace posible. */
  function offerProb(d) {
    const cfg = BOARD_CFG();
    const base = cfg.offerBase != null ? cfg.offerBase : 0.55;
    const p = d >= 0
      ? base + Math.min(d, 12) * (cfg.offerSameBonus != null ? cfg.offerSameBonus : 0.01)
          - Math.max(0, d - 12) * (cfg.offerOverFade != null ? cfg.offerOverFade : 0.03)
      : base + d * (cfg.offerOverPen != null ? cfg.offerOverPen : 0.09);
    return clamp(p, cfg.offerFloor != null ? cfg.offerFloor : 0.02, cfg.offerCap != null ? cfg.offerCap : 0.75);
  }
  const offerRoll = k => {
    const H = window.PCF && PCF.evolution && typeof PCF.evolution.hash === 'function' ? PCF.evolution.hash : null;
    return H ? H(k) % 1000 / 1000 : 1;   // sin semilla no llama nadie: honesto, no silencioso
  };
  const offerSalary = str => Math.max(5, Math.round((str - 35) / 5) * 5);
  const offerSeed = () => ((D.careerId || 'x') + '|' + (D.season || '') + '|' + U);
  /* La ficha de cada oferta: id estable, club, objetivo que esa junta
     fijaría, sueldo implícito de la ficha y años de contrato. */
  function offerCard(kind, tm, str, strengths, div, extra) {
    const seed = offerSeed() + '|' + kind + '|' + tm.id;
    const obj = objectiveFor(str, strengths, div);
    return Object.assign({
      id: kind + ':' + tm.id, kind,
      teamId: tm.id, name: tm.name, short: tm.short || '',
      colors: tm.colors || null, pattern: tm.pattern || '',
      str: Math.round(str * 10) / 10,
      objective: obj, salary: offerSalary(str),
      years: 1 + (offerRoll(seed + '|yr') < 0.5 ? 0 : 1),
    }, extra || {});
  }
  /* El tablón local: la renovación (si el palco la ofrece) y las
     llamadas del resto de la liga, topadas y ordenadas de grande a
     chico. Determinista: dos mesas de la misma carrera ven lo mismo. */
  function boardOffersGen() {
    const cfg = BOARD_CFG(), b = board(), rep = reputationInfo().rep;
    const strengths = D.teams.map(t => t.strength || 0);
    const renew = [];
    if (!b.fired && b.confidence >= (cfg.renewConf != null ? cfg.renewConf : 30)) {
      const tm = TEAM[U];
      renew.push(offerCard('renew', tm, tm.strength || 70, strengths, D.div || 1));
    }
    const cap = cfg.offerMax != null ? cfg.offerMax : 4;
    const clubs = [];
    D.teams.forEach(tm => {
      if (tm.id === U) return;
      const str = tm.strength || 70;
      if (offerRoll(offerSeed() + '|l|' + tm.id) < offerProb(rep - str)) {
        clubs.push(offerCard('club', tm, str, strengths, D.div || 1));
      }
    });
    clubs.sort((x, y) => (y.str - x.str) || (x.id < y.id ? -1 : 1));
    return renew.concat(clubs.slice(0, cap));
  }
  /* Las llamadas del extranjero: el registro del mundo ya sabe qué
     ligas existen la próxima temporada — mismo sorteo por reputación,
     amortiguado offerForeignMul, y cada oferta trae la liga que la
     ficha abriría. Se mezcla una sola vez (sentinel `undefined` = aún
     no intentado; array, quizá vacío = ya mezclado). */
  function boardForeignGen(clubs) {
    const cfg = BOARD_CFG(), rep = reputationInfo().rep;
    const mul = cfg.offerForeignMul != null ? cfg.offerForeignMul : 0.6;
    const cap = cfg.offerMaxForeign != null ? cfg.offerMaxForeign : 3;
    const out = [];
    (clubs || []).forEach(c => {
      const str = c.str || 70;
      if (offerRoll(offerSeed() + '|fg|' + c.teamId) < offerProb(rep - str) * mul) {
        out.push(offerCard('foreign', { id: c.teamId, name: c.name, short: c.short, colors: c.colors, pattern: c.pattern },
          str, c.mates || [], c.tier || 1,
          { league: c.league || '', country: c.country, tier: c.tier || 1, season: c.season }));
      }
    });
    return out.sort((x, y) => (y.str - x.str) || (x.id < y.id ? -1 : 1)).slice(0, cap);
  }
  /* La mesa de ofertas, solo cuando la temporada ya se cerró y hay
     carrera continuable (las ligas de ficción sin pack no firman
     banquillos — su botón de verano no existe). Devuelve null fuera de
     temporada cerrada; si no, { list, decided, pending }. */
  function boardOffers() {
    if (!S || S.ev < EVENTS.length || !packbootReady()) return null;
    const b = board();
    if (b.fired) return null;   // la carrera murió: el cese es el término, no el mercado
    if (!Array.isArray(b.offers)) b.offers = boardOffersGen();
    const list = (b.offers || []).concat(Array.isArray(b.offersForeign) ? b.offersForeign : []);
    return { list, decided: b.future || null, pending: !b.fired && !b.future && list.length > 0 };
  }
  /* Descarga perezosa de las llamadas extranjeras: el registro del
     mundo se carga asíncrono (como en teamsel) y la mezcla se hace una
     sola vez; llamada segura desde la pantalla del futuro. */
  function boardOffersLoad() {
    const cur = boardOffers();
    if (!cur) return Promise.resolve(null);
    const b = board();
    if (typeof b.offersForeign !== 'undefined') return Promise.resolve(cur);
    const PB = window.PCF && PCF.packboot;
    if (!PB || typeof PB.foreignClubs !== 'function' || typeof PB.loadWorld !== 'function') { b.offersForeign = []; return Promise.resolve(cur); }
    return PB.loadWorld().then(() => {
      const season = PCF.evolution && PCF.evolution.pack ? PCF.evolution.pack.nextSeasonLabel(D.season) : null;
      const clubs = season ? PB.foreignClubs(season, D.country) : [];
      b.offersForeign = boardForeignGen(clubs);
      return boardOffers();
    }).catch(() => { b.offersForeign = []; return boardOffers(); });
  }
  /* La firma: guarda la oferta elegida en `b.future` — el verano se
     decide aquí y la transición (SEGUIR → comenzar) la ejecuta. */
  function boardSign(id) {
    const cur = boardOffers();
    if (!cur || cur.decided) return null;
    const o = cur.list.find(x => x.id === id);
    if (!o) return null;
    const b = board();
    b.future = o;
    const mgrName = D.userManager || 'el mánager';
    if (o.kind === 'renew') {
      boardNotice('El mánager renueva su contrato con el club para la próxima temporada.');
      addNews('El {team} anuncia la renovación de {mgr}: seguirá en el banquillo la próxima temporada.',
        { team: o.name, mgr: mgrName }, 'Club');
    } else {
      boardNotice('El mánager firma su marcha: la próxima temporada dirigirá al {club}.', { club: o.name });
      addNews(o.kind === 'foreign'
          ? '{mgr} se marcha a la {league}: el {team} le presentará la próxima temporada.'
          : '{mgr} cambia de banquillo: el {team} le presentará la próxima temporada.',
        { team: o.name, mgr: mgrName, league: o.league || '' }, 'Club');
    }
    return o;
  }
  const boardDecided = () => board().future || null;
  /* ¿La carrera puede seguir sin decisión? Si el tablón está vacío (ni
     renovación ni llamadas) no hay banquillo: el pendiente no se abre y
     la pantalla del futuro enseña el punto muerto. */
  function boardPending() {
    if (!S || S.ev < EVENTS.length || !packbootReady()) return false;
    const b = board();
    if (b.fired || b.future) return false;
    if (!Array.isArray(b.offers)) return true;      // sin generar aún: hay que preguntar
    return b.offers.length + (Array.isArray(b.offersForeign) ? b.offersForeign.length : 0) > 0;
  }

  /* ---------- enfermería: lesiones, fisio y seguros ----------
     La lesión deja de ser un flag numérico huérfano: cada baja nace con un
     TIPO con personalidad PCF (nombre, rango de semanas y coste semanal de
     tratamiento). `p.injured` sigue siendo la cuenta atrás de semanas — es
     la única fuente de disponibilidad y no hace falta tocar a quien lo lee
     (convocatoria, entrenamiento, repairXI) — y `p.injury = { type, total }`
     guarda el diagnóstico. Los guardados viejos con injured numérico se
     migran en normalizeInjuries a un tipo coherente sin subir VERSION.
     Economía de la baja: el fisio cobra `cost` millones por semana de
     tratamiento al pasar la jornada de liga (el ciclo semanal real), por el
     mismo camino de las nóminas. El MÉDICO ya bajaba la probabilidad de
     lesión en afterMatch; además ahora acelera la recuperación: cada semana
     tiene nivel×10% de probabilidad de restar una semana extra (a nivel 5,
     la mitad de las semanas rinden el doble — visible pero conservador).
     SEGURO: `state.insurance[id]` es un flag por jugador contratable desde
     la pantalla de lesionados y desde la de SEGUROS (misma póliza, mismo
     registro — las dos pantallas son dos ventanas al mismo contrato). La
     póliza cubre DOS cosas mientras dure la baja: ÍNTEGRO el coste del
     tratamiento del fisio e ÍNTEGRO el sueldo semanal del contrato (la
     aseguradora paga la nómina del lesionado asegurado). La prima es el 15%
     del sueldo con mínimo 0,3 — las estrellas cuestan más de asegurar porque
     lo que se cubre es su contrato — y se cobra cada semana, se lesione o
     no. No se puede asegurar a un jugador ya lesionado (las aseguradoras no
     cubren daños preexistentes). Las primas son actuarialmente caras a
     propósito (margen de aseguradora real): asegurar es cobertura contra el
     golpe económico de la baja larga, no un negocio.
     Recaídas por jugar lesionado: NO aplican — verificado que repairXI y
     autoPick retiran al lesionado antes de cada partido aunque el míster lo
     coloque a mano, salvo crisis sin relevos (imposible en la práctica). */
  const INJURY_TYPES = {
    sobrecarga: { name: 'Sobrecarga muscular', weeks: [1, 2], cost: 1, w: 34 },
    esguince: { name: 'Esguince de tobillo', weeks: [2, 4], cost: 2, w: 24 },
    fibrilar: { name: 'Rotura fibrilar', weeks: [3, 5], cost: 2, w: 22 },
    menisco: { name: 'Lesión de menisco', weeks: [5, 8], cost: 3, w: 13 },
    ligamentos: { name: 'Rotura de ligamentos', weeks: [8, 14], cost: 4, w: 7 }
  };

  /* Sorteo de una lesión nueva con la distribución de arriba: lo leve es
     cotidiano, la rotura de ligamentos es el cisne negro que duele de verdad. */
  function rollInjury() {
    const keys = Object.keys(INJURY_TYPES);
    const total = keys.reduce((s, k) => s + INJURY_TYPES[k].w, 0);
    let r = Math.random() * total;
    let type = keys[0];
    for (const k of keys) { r -= INJURY_TYPES[k].w; if (r <= 0) { type = k; break; } }
    const [a, b] = INJURY_TYPES[type].weeks;
    return { type, weeks: randInt(a, b) };
  }

  /* Ficha de la lesión en curso de un jugador, o null si está sano. Tolera
     guardados migrados: si el tipo falta se presenta como lesión genérica. */
  function injuryInfo(p) {
    if (!p || !p.injured) return null;
    const inj = p.injury && INJURY_TYPES[p.injury.type] ? INJURY_TYPES[p.injury.type] : null;
    const cost = inj ? inj.cost : 1;
    return {
      type: inj ? p.injury.type : 'sobrecarga',
      name: inj ? inj.name : 'Lesión',
      weeks: p.injured,
      total: (p.injury && p.injury.total) || p.injured,
      cost,
      restante: p.injured * cost
    };
  }

  /* Prima semanal del seguro: el 15% del sueldo del contrato con mínimo 0,3
     — lo que la aseguradora arriesga es el propio contrato, así que la prima
     escala con él. Son millones con decimales: el cargo semanal agrega a
     toda la plantilla asegurada en un solo asiento, así que el redondeo no
     se come el importe. */
  /* Seguros por niveles (trasplante DeepSeek 2026-12-12): la póliza tiene
     nivel 1-3 y la prima escala con la cobertura — proporcional a la ficha
     como siempre. El nivel 3 reproduce exactamente la fórmula histórica
     (15% de la ficha, mínimo 0.3M) así que las pólizas vivas no cambian de
     precio al migrar. tierOf tolera los saves binarios: true == nivel 3,
     que es la cobertura que ya tenían contratada. */
  const INS_TIERS = {
    1: { premPct: 0.06, premMin: 0.15, cover: 0.5, wageCover: false },
    2: { premPct: 0.10, premMin: 0.2, cover: 0.8, wageCover: false },
    3: { premPct: 0.15, premMin: 0.3, cover: 1.0, wageCover: true }
  };
  const insuranceTier = id => {
    const v = S.insurance && S.insurance[id];
    if (v === true) return 3;
    const n = Number(v) || 0;
    return n >= 1 && n <= 3 ? n : 0;
  };
  const insurePremium = (p, tier) => {
    const t = tier != null ? tier : insuranceTier(p.id);
    const def = INS_TIERS[t];
    if (!def) return 0;
    return Math.max(def.premMin, Math.round(wageOf(p) * def.premPct * 10) / 10);
  };

  const isInsured = id => !!(S.insurance && S.insurance[id]);

  /* Contratar o cancelar la póliza de un jugador. No se puede asegurar a un
     lesionado (la aseguradora no cubre daños preexistentes) y cancelar es
     libre. Devuelve true, 'baja' o un motivo: 'no-esta', 'lesionado'. */
  function toggleInsurance(id) {
    const p = player(id);
    if (!p) return 'no-esta';
    if (!S.insurance) S.insurance = {};
    if (insuranceTier(id)) { delete S.insurance[id]; return 'baja'; }
    if (p.injured) return 'lesionado';
    S.insurance[id] = 3;
    return true;
  }

  /* Fijar el nivel de póliza directamente (la interfaz de seguros de la
     plantilla mueve niveles con flechas): 0 cancela, 1-3 contrata o cambia.
     Mismas reglas que toggleInsurance — nada de asegurar daños preexistentes. */
  function setInsuranceTier(id, tier) {
    const p = player(id);
    if (!p) return 'no-esta';
    if (!S.insurance) S.insurance = {};
    const t = Number(tier) || 0;
    if (t <= 0) { delete S.insurance[id]; return true; }
    if (t > 3) return 'categoria';
    if (p.injured && !insuranceTier(id)) return 'lesionado';
    S.insurance[id] = t;
    return true;
  }

  /* Ciclo semanal de enfermería: corre una vez por jornada de liga, antes de
     la alineación — un jugador que completa la cuenta atrás esta semana llega
     al partido (semántica histórica del motor, conservada). Por cada jugador
     que arranca la semana lesionado se cobra el tratamiento del fisio (la
     aseguradora paga íntegro el de los asegurados), se cargan las primas de
     todas las pólizas y el médico puede acortar la baja una semana extra. */
  /* Familias de lesión para el cuerpo médico (empleados F3.2): el solape es
     a propósito — el menisco y los ligamentos son articulares Y graves, así
     que un fisio de articulares y un rehabilitador de graves trabajan los dos
     la misma baja. La clasificación es anatomía de manual sobre los tipos que
     ya existían; no se inventan tipos nuevos. */
  const INJURY_FAM = {
    sobrecarga: ['muscular'], fibrilar: ['muscular'],
    esguince: ['articular'], menisco: ['articular', 'grave'], ligamentos: ['articular', 'grave']
  };
  /* Aceleración semanal del cuerpo médico por familia, aditiva acotada (la
     gramática filial/coordinador: personas distintas trabajando la misma baja
     suman, con tope). El fisio rapida es el generalista flojo (todas las
     familias ×0.20); los especialistas aceleran la suya ×0.40. El término se
     calcula de los fx vivos — despedir o no tener el puesto creado lo apaga
     solo. Exportada para la enfermería (UI) y la verificación determinista. */
  function scopedRecovery(type) {
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const fam = INJURY_FAM[type] || [];
    let s = (fxm.fisio_rapida || 0) * 0.20;
    /* F3.7: la medicina muscular del médico (musculares_cortas, la especie
       huérfana cableada por fin) suma en la familia muscular con coef
       propio ×0.25 — el médico dirige la medicina pero no es el
       especialista de la recuperación. Personas distintas trabajando la
       misma baja suman dentro del mismo tope combinado 0.5, que no se
       mueve: el techo del conjunto es el de siempre. */
    if (fam.indexOf('muscular') >= 0) s += (fxm.fisio_muscular || 0) * 0.40 + (fxm.musculares_cortas || 0) * 0.25;
    if (fam.indexOf('articular') >= 0) s += ((fxm.fisio_articular || 0) + (fxm.articular_plus || 0) + (fxm.rehab_articular || 0)) * 0.40;
    if (fam.indexOf('grave') >= 0) s += ((fxm.fisio_avanzada || 0) + (fxm.graves_menores || 0) + (fxm.rehab_grave || 0)) * 0.40;
    return Math.min(Math.round(s * 1000) / 1000, 0.5);
  }
  /* Probabilidad de lesión post-partido (empleados F3.3, recableada F3.7):
     extraída del guion para verificación determinista. El término de NIVEL
     del médico murió en F3.7 con el resto del puente (matriz C-ANX /
     discrepancia §D-14: la prevención es oficio investigado de la rama
     med.prevencion y del fisio, nunca veteranía pelada). Gramática vigente:
       · menos_lesiones: la prevención general compone SUMANDO en el signo
         rector con coef ×0.10 — composición por máximo entre el médico y
         el fisio como en toda la línea, y el conjunto nunca lleva la
         probabilidad a cero porque presión y desgaste siempre suman.
       · control_cargas: mitiga MULTIPLICATIVAMENTE los factores de
         desgaste (presión y wear) con coef ×0.75 y tope 0.75 — el gesto
         futbolístico no se puede prevenir entero, así que ni el mejor
         control de cargas anula el precio de jugar exigido.
       · césped mejorado y presión/wear componen intactos.
     Recalibración documentada de la migración de puentes: la envolvente
     histórica del término de nivel era ±0.08 en torno al punto neutro de
     un médico nivel-6 (−0.06); la ancla de prevención típica (fx 0.5-0.7)
     reproduce −0.05/−0.07 por la vía del oficio — la calibración se
     conserva en rango y la cola penalizadora del médico novato muere con
     la gramática que la inventó. */
  function injuryChance(advWear, enCasa) {
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const drainage = S.upgrades.includes('cesped') ? 0.03 : 0;
    const cargas = Math.min((fxm.control_cargas || 0) * 0.75, 0.75);
    const tactico = (S.tactics.pressure * 0.02 + (advWear || 0) * 0.012) * (1 - cargas);
    /* El césped castigado lesiona (factory F-14, spec estadio regla 2):
       el déficit del terreno suma probabilidad solo en los partidos que
       el usuario juega como local — el césped visitante no es suyo. */
    const cesped = enCasa ? (STADCFG().pitchInj || 0.06) * (1 - stadium().pitch / 100) : 0;
    return 0.2 - (fxm.menos_lesiones || 0) * 0.10 - drainage + tactico + cesped;
  }
  /* La lesión evitada por completo (empleados F3.3): una vez sorteado el
     tipo, el trabajo preventivo de familia puede frenarla a tiempo — el
     jugador se retira con molestias y la noticia lo cuenta, en vez de
     arrancar semanas de baja. Probabilidad = fx de la familia ×0.5 con
     tope 0.5 (menisco/ligamentos casan articular Y grave pero aquí solo
     hay familia muscular/articular: valen la articular por solape). El
     máximo manda entre claves como siempre — nunca se apilan. */
  /* La consistencia del portero (empleados F3.4): el trabajo específico del
     entrenador de porteros sostiene la forma del guardameta con el desgaste
     del partido — mitigación multiplicativa acotada (el coste nunca baja de
     la mitad: la regularidad se trabaja, no se compra entera) que compone
     con EFORMA, que es trabajo individual de forma, y nunca la sustituye.
     Con fx 0 — o sin portero en la posición — devuelve exactamente 1: el
     control neutro queda bit a bit como antes. */
  function keeperFormMul(pos) {
    if (pos !== 'POR') return 1;
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    return 1 - Math.min((fxm.portero_consistencia || 0) * 0.5, 0.5);
  }

  /* La resistencia específica del preparador (empleados F3.7): el trabajo de
     capacidades sostiene la forma de todos los TITULARES con el desgaste
     del partido — el portero incluido, que también carga con los noventa
     minutos y multiplica además por su keeperFormMul de siempre (ambos
     factores componen, ninguno sustituye). Mitigación multiplicativa
     acotada con coef ×0.5 y tope 0.5, la misma doctrina que la
     consistencia del portero (la resistencia se entrena, no se compra
     entera). Es el consumidor único y honesto de resistencia_plus —
     la especie siempre prometió aguantar el partido, nunca acelerar el
     gimnasio (matriz C-ANX). Con fx 0 devuelve exactamente 1: el control
     neutro queda bit a bit como antes. */
  function enduranceFormMul() {
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    return 1 - Math.min((fxm.resistencia_plus || 0) * 0.5, 0.5);
  }

  /* La recuperación de los que NO juegan (empleados F3.7): el trabajo de
     recuperación del preparador devuelve la forma al grupo entre semana.
     Sustituye al puente de nivel muerto con la gramática calibrada: suelo 5
     del puesto vacante intacto y coef ×5 sobre el fx acotado a 1 — la
     profundidad experta llega a +5, exactamente el techo del nivel-10
     legado, sin romperlo jamás. Si otra profesión compartiera la clave
     compondría por máximo automáticamente en fxOf — la gramática de
     composición de toda la línea. */
  function formRecovery() {
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    return 5 + Math.min(fxm.forma_recupera || 0, 1) * 5;
  }

  function injuryPrevention(type) {
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const fam = INJURY_FAM[type] || [];
    let prob = 0;
    if (fam.indexOf('muscular') >= 0) prob = Math.max(prob, fxm.prevencion_muscular || 0);
    if (fam.indexOf('articular') >= 0) prob = Math.max(prob, fxm.prevencion_articular || 0);
    return Math.round(Math.min(prob * 0.5, 0.5) * 1000) / 1000;
  }
  function injuriesWeek(tag, wk) {
    if (!S.insurance) S.insurance = {};
    /* F3.7: la aceleración general de la baja ya no cuelga del NIVEL del
       médico (puente muerto) sino de gestion_medica — la organización del
       cuerpo médico investigada en su árbol, la especie huérfana cableada
       por fin. Coef ×0.5 sobre el fx: la profundidad experta (fx 1) llega
       al 0.5 que daba el nivel-5 legado, y el suelo 0 del puesto vacante o
       del médico sin formación de gestión es exactamente el del nivel 0 de
       antes — frontera inferior continua, techo nunca superado. */
    const extraMedico = (window.STAFF && S.staff2 ? (STAFF.fxOf(S.staff2).gestion_medica || 0) : 0) * 0.5;
    let tratamiento = 0, cubierto = 0, primas = 0, nominasCubiertas = 0;
    S.squad.forEach(p => {
      if (S.insurance[p.id]) primas += insurePremium(p);
      if (!p.injured) return;
      const info = injuryInfo(p);
      tratamiento += info.cost;
      const tier = insuranceTier(p.id);
      if (tier) {
        const def = INS_TIERS[tier];
        cubierto += info.cost * def.cover;
        if (def.wageCover) nominasCubiertas += wageOf(p);
      }
      /* La gestión del cuerpo médico acelera la baja en general (antes el
         nivel; F3.7 la reorganización investigada) y la recuperación por
         familia suma su término. Tope combinado 0.85: ni con el staff
         galáctico una rotura de ligamentos se trivializa. */
      const extra = Math.min(extraMedico + scopedRecovery(info.type), 0.85);
      p.injured -= 1;
      if (p.injured > 0 && Math.random() < extra) p.injured -= 1;
      if (p.injured <= 0) {
        p.injured = 0;
        p.injury = null;
        const key = '{p} recibe el alta médica y vuelve a estar disponible.';
        addNews(key, { p: p.name }, 'Enfermería');
        feed('medico', key, { p: p.name }, 'info', { open: 'lesionados', arg: p.id });
      } else if (p.injured === 1 && feedLevel('medico') === 'top') {
        /* Antelación del médico top (F-04): ve el alta una semana antes
           de que llegue — el aviso aterriza con la baja aún viva, el
           parte definitivo la semana siguiente. Firma por jugador para
           que no se repita si la cola ya lo guarda. */
        feed('medico', 'La evolución de {p} es buena: el alta puede llegar la próxima semana.',
          { p: p.name }, 'info', { open: 'lesionados', arg: p.id }, 'alta:' + p.id);
      }
    });
    if (primas > 0) ledger('Primas de seguros {tag}', { tag }, -Math.round(primas * 10) / 10, wk);
    if (tratamiento > 0) ledger('Tratamiento de lesionados {tag}', { tag }, -tratamiento, wk);
    if (cubierto > 0) ledger('La aseguradora cubre tratamientos {tag}', { tag }, cubierto, wk);
    if (nominasCubiertas > 0) ledger('La aseguradora cubre nóminas de lesionados {tag}', { tag }, Math.round(nominasCubiertas * 10) / 10, wk);
  }

  /* Migración sin subir VERSION: un injured numérico de guardado viejo pasa
     a una lesión genérica coherente con sus semanas; los altas limpian el
     diagnóstico; las pólizas huérfanas se podan. */
  function normalizeInjuries() {
    if (!S.insurance || typeof S.insurance !== 'object') S.insurance = {};
    Object.keys(S.insurance).forEach(id => { if (!S.squad.some(p => p.id === id)) delete S.insurance[id]; });
    S.squad.forEach(p => {
      if (!p.injured) { if (p.injury) p.injury = null; return; }
      if (!p.injury || !INJURY_TYPES[p.injury.type]) {
        const type = p.injured <= 2 ? 'sobrecarga' : p.injured <= 4 ? 'fibrilar' : 'menisco';
        p.injury = { type, total: Math.max(p.injured, INJURY_TYPES[type].weeks[0]) };
      }
    });
  }

  /* ---------- estadísticas de jugador por partido ----------
     Registro completo SOLO de la plantilla del usuario: los rivales conservan
     el Pichichi/Zamora ligero. El PCF7 original no era exclusivamente liguero
     —las cadenas del MANAGER.EXE muestran los filtros TODO/COPAS/LIGA y
     TEMPORADA/CARRERA—, así que este primer corte acumula TODOS los partidos
     oficiales del calendario unificado. El log por partido guarda la
     competición, así una futura pestaña Liga/Copas puede recomponerse sin
     migrar nada. POSESIÓN son minutos con el balón (como en el original:
     "Minutos de posesión", no porcentaje) y JP son las veces que el jugador
     es elegido jugador del partido ("Veces jugador del partido").
     Honestidad del modelo ligero: PJ/MJ/goles/tarjetas/expulsiones salen del
     guion real del partido (los titulares juegan el partido entero salvo
     expulsión, porque no hay sustituciones en vivo); posesión, tiros, pases,
     entradas y paradas son estimaciones consistentes —se sortean una vez al
     finalizar cada partido a partir del marcador, la fuerza rival y los
     atributos reales— y se documentan como tales en la pantalla. El rendimiento
     `perf` queda en matchStats como base de la futura CALIFICACIÓN. */
  const STAT_KEYS = ['pj', 'mj', 'poses', 'jp', 'g', 'tiros', 'pases', 'entradas', 'paradas', 'ta', 'exp'];
  const emptyStats = () => Object.fromEntries(STAT_KEYS.map(k => [k, 0]));
  function statFor(id) {
    if (!S.stats || typeof S.stats !== 'object') S.stats = {};
    if (!S.stats[id] || typeof S.stats[id] !== 'object') S.stats[id] = emptyStats();
    return S.stats[id];
  }
  const statsOf = id => ({ ...emptyStats(), ...((S.stats || {})[id] || {}) });
  const statAttr = (p, k) => (p && p.params && p.params[k] != null) ? p.params[k] : clamp(Math.round(((p && p.med) || 70) * 0.92), 40, 99);

  /* Sorteo ponderado compacto: entradas [valor, peso]. */
  function weightedPick(entries) {
    const total = entries.reduce((a, x) => a + Math.max(0, x[1]), 0);
    if (!entries.length || total <= 0) return null;
    let r = Math.random() * total;
    for (const x of entries) { r -= Math.max(0, x[1]); if (r <= 0) return x[0]; }
    return entries[entries.length - 1][0];
  }
  function allocateWeighted(total, entries, add) {
    for (let i = 0; i < total; i++) {
      const id = weightedPick(entries);
      if (id == null) break;
      add(id);
    }
  }

  /* Riesgo disciplinario: los jugadores de más contacto y con peor EN se
     acercan más a la tarjeta. La presión del equipo sube el ritmo de las
     faltas; las rojas son raras pero existen y sancionan un partido. */
  function cardWeight(p) {
    const posW = { POR: 0.25, DEF: 1.3, MED: 1, DEL: 0.62 }[p.pos] || 1;
    return posW * clamp(80 / statAttr(p, 'EN'), 0.72, 1.42);
  }

  /* Cierre estadístico de un partido del usuario. Se ejecuta una sola vez por
     partido (Liga y copas) y todo lo derivado queda persistido: no se recalcula
     al repintar pantallas ni depende del azar posterior. */
  function recordMatchStats(info, events, eventIndex) {
    if (!S.matchStats || typeof S.matchStats !== 'object') S.matchStats = {};
    /* Participantes reales del partido, no solo el once que queda al
       final: en el interactivo puede haber sustituciones y una tarjeta
       o un gol del jugador retirado siguen siendo de ese partido. Se
       reconstruye el once inicial desandando los cambios y se reparten
       los minutos por intervalos de cada participante. */
    const subs = (events || []).filter(e => e && e.type === 'sub' && e.pid && e.pidOut)
      .slice().sort((x, y) => (x.min || 0) - (y.min || 0));
    const xiIds = S.xi.filter(Boolean).slice();
    subs.slice().reverse().forEach(e => {
      const at = xiIds.indexOf(e.pid);
      if (at >= 0) xiIds[at] = e.pidOut;
    });
    const startMin = new Map(xiIds.map(id => [id, 0]));
    const endMin = new Map(xiIds.map(id => [id, 90]));
    const partIds = xiIds.slice();
    subs.forEach(e => {
      const mm = clamp(Math.floor(e.min) || 1, 1, 89);
      endMin.set(e.pidOut, mm);
      startMin.set(e.pid, mm);
      endMin.set(e.pid, 90);
      if (!partIds.includes(e.pid)) partIds.push(e.pid);
    });
    const minsOf = id => clamp((endMin.get(id) || 0) - (startMin.get(id) || 0), 1, 90);
    const xi = partIds.map(player).filter(Boolean);
    if (!xi.length) return;
    const rows = new Map(xi.map(p => [p.id, { ...emptyStats(), pj: 1, mj: minsOf(p.id), perf: 0, pasesMal: 0, entradasMal: 0, paAtt: 0, enAtt: 0 }]));
    const line = id => rows.get(id) || null;
    const minuteW = p => clamp(minsOf(p.id) / 90, 0.08, 1);

    /* Conteo real del guion: goles y disciplina narrados con jugador. */
    events.forEach(e => {
      if (!e.pid) return;
      const r = line(e.pid);
      if (!r) return;
      if (e.type === 'goal' && e.user) r.g++;
      else if (e.type === 'card') r.ta++;
      else if (e.type === 'red') {
        r.exp++;
        r.mj = clamp((Number(e.min) || 70) - (startMin.get(e.pid) || 0), 1, 90);
      }
    });

    /* Posesión estimada en minutos: primero se deriva la posesión del equipo
       de la fuerza relativa y del estilo; luego se reparte entre los once por
       demarcación y técnica. La suma de las filas es exactamente la posesión
       total del equipo — de ahí el TOTAL EQUIPO honesto del pie. */
    const diff = clamp(userStrength() - ((info.rival && info.rival.strength) || 75), -14, 14);
    const share = clamp(50 + diff * 1.15 + rand(-4, 4), 32, 68);
    const ballMin = randInt(54, 64);
    const teamPos = Math.round(ballMin * share / 100);
    const posW = p => ({ POR: 0.42, DEF: 0.82, MED: 1.42, DEL: 1 }[p.pos] || 1)
      * clamp(((statAttr(p, 'CA') + statAttr(p, 'PA') + statAttr(p, 'AG')) / 3) / 78, 0.72, 1.25)
      * rand(0.86, 1.14);
    allocateWeighted(teamPos, xi.map(p => [p.id, posW(p) * minuteW(p)]), id => { line(id).poses++; });

    /* Pases buenos: los intentos nacen de los minutos de posesión; el acierto
       sale de PA/CA/forma. Solo los buenos engordan la columna, igual que la
       lectura resumida del original (el desglose buenos/malos queda en el log). */
    const passTotal = Math.round(teamPos * rand(11.5, 14.5));
    allocateWeighted(passTotal, xi.map(p => [p.id, posW(p) * (p.pos === 'POR' ? 0.55 : 1) * minuteW(p)]), id => { line(id).paAtt++; });
    rows.forEach((r, id) => {
      const p = player(id);
      const hit = clamp(0.66 + (statAttr(p, 'PA') - 70) / 110 + (statAttr(p, 'CA') - 70) / 190 + (p.form - 90) / 260, 0.55, 0.94);
      r.pases = Math.round(r.paAtt * hit);
      r.pasesMal = Math.max(0, r.paAtt - r.pases);
    });

    /* Entradas buenas: cuanto más tiene el rival el balón, más ocasiones
       defensivas hay; las reparte EN entre defensas y medios. */
    const oppPos = Math.max(0, ballMin - teamPos);
    const tackTotal = Math.round(oppPos * rand(0.42, 0.62));
    const tackW = p => ({ POR: 0.05, DEF: 1.35, MED: 1, DEL: 0.38 }[p.pos] || 1)
      * clamp(statAttr(p, 'EN') / 78, 0.65, 1.3) * rand(0.86, 1.14);
    allocateWeighted(tackTotal, xi.map(p => [p.id, tackW(p) * minuteW(p)]), id => { line(id).enAtt++; });
    rows.forEach((r, id) => {
      const p = player(id);
      const hit = clamp(0.48 + (statAttr(p, 'EN') - 70) / 125 + (p.form - 90) / 280, 0.35, 0.86);
      r.entradas = Math.round(r.enAtt * hit);
      r.entradasMal = Math.max(0, r.enAtt - r.entradas);
    });

    /* Tiros: el volumen sale del resultado y del empuje esperado; cada goleador
       tiene siempre al menos tantos tiros como goles. */
    const golesHechos = [...rows.values()].reduce((a, r) => a + r.g, 0);
    rows.forEach(r => { r.tiros = r.g; });
    let shotTotal = clamp(Math.round(7 + info.ug * 1.7 + diff * 0.18 + rand(0, 4)), Math.max(4, golesHechos), 20);
    shotTotal = Math.max(shotTotal, golesHechos);
    const shotW = p => ({ POR: 0, DEF: 0.48, MED: 1.22, DEL: 2.35 }[p.pos] || 0)
      * clamp(statAttr(p, 'TI') / 78, 0.65, 1.32) * clamp(statAttr(p, 'FE') / 78, 0.7, 1.25) * rand(0.86, 1.14);
    allocateWeighted(shotTotal - golesHechos, xi.map(p => [p.id, shotW(p) * minuteW(p)]), id => { line(id).tiros++; });

    /* Paradas: solo porteros. Más fuerza rival y más goles encajados implican
       más trabajo; un buen PO reduce ligeramente el volumen que acaba en parada. */
    const keeper = xi.filter(p => p.pos === 'POR').sort((x, y) => minsOf(y.id) - minsOf(x.id))[0];
    if (keeper) {
      const po = statAttr(keeper, 'PO');
      const lambda = clamp(1.5 + (((info.rival && info.rival.strength) || 75) - 76) / 9 + info.rg * 0.45 - (po - 76) / 18 + rand(-0.3, 0.3), 0.2, 5.5);
      line(keeper.id).paradas = poisson(lambda);
    }

    /* Rendimiento sintético del partido: sirve para elegir al jugador del
       partido y queda guardado para la futura calificación de prensa. */
    rows.forEach((r, id) => {
      const p = player(id);
      const core = p.pos === 'POR' ? statAttr(p, 'PO')
        : p.pos === 'DEF' ? statAttr(p, 'EN') * 0.62 + statAttr(p, 'VE') * 0.38
        : p.pos === 'MED' ? statAttr(p, 'PA') * 0.48 + statAttr(p, 'AG') * 0.28 + statAttr(p, 'CA') * 0.24
        : statAttr(p, 'FE') * 0.45 + statAttr(p, 'TI') * 0.3 + statAttr(p, 'VE') * 0.25;
      let perf = 5.7 + (core - 74) / 28
        + (info.outcome === 'V' ? 0.45 : info.outcome === 'E' ? 0.1 : -0.25)
        + r.g * 1.25 + r.tiros * 0.045 + r.pases * 0.006 + r.entradas * 0.07
        - r.ta * 0.28 - r.exp * 1.4 + rand(-0.3, 0.3);
      if (p.pos === 'POR') perf += r.paradas * 0.18 - info.rg * 0.28;
      else if (p.pos === 'DEF' || p.pos === 'MED') perf -= Math.max(0, info.rg - 1) * 0.08;
      r.perf = Math.round(clamp(perf, 1, 10) * 10) / 10;
    });
    const best = [...rows.entries()].sort((a, b) => b[1].perf - a[1].perf)[0];
    if (best) best[1].jp = 1;

    /* NOTA DE PRENSA (calificación): la lectura pública del rendimiento. La
       redacción no ve los atributos internos ni las estimaciones exactas del
       modelo: juzga el relato del partido, así que la nota nace del perfil
       real ya calculado más el ruido propio de un juicio humano y se publica
       en entero, como en los paneles de la época. Se sortea UNA vez aquí y
       queda persistida — nunca se recalcula al repintar pantallas. El agregado
       de temporada vive en state.ratings[id]; el detalle sigue en el log. */
    rows.forEach((r) => {
      r.press = clamp(Math.round(r.perf + rand(-0.9, 0.9)), 1, 10);
    });
    rows.forEach((r, id) => {
      const rg = ratingFor(id);
      rg.n += 1;
      rg.sum += r.press;
      rg.last = [{ e: eventIndex, n: r.press }, ...(rg.last || [])].slice(0, 5);
      if (!rg.best || r.press >= rg.best.n) rg.best = { e: eventIndex, n: r.press };
      if (!rg.worst || r.press <= rg.worst.n) rg.worst = { e: eventIndex, n: r.press };
    });
    /* La nota de liga alimenta también el tramo del premio del mes
       (F-15): es el componente de prensa del jugador del mes — solo los
       partidos de Liga cuentan, las copas no puntúan el galardón. */
    if (info.comp === 'liga') {
      rows.forEach((r, id) => {
        const pl = player(id);
        if (!pl) return;
        const a = awardAcc(U, pl.short, pl.pos);
        a.pn++; a.ps += r.press;
      });
    }
    /* La crónica de la redacción solo sale en los extremos: elogios de 9 en
       adelante o suspenso de 3 o menos, una sola noticia por partido. */
    {
      const porNota = [...rows.entries()].map(([id, r]) => ({ id, press: r.press }));
      const elogio = porNota.sort((a, b) => b.press - a.press)[0];
      const suspenso = porNota.sort((a, b) => a.press - b.press)[0];
      if (elogio && elogio.press >= 9) {
        const pl = player(elogio.id);
        if (pl) addNews('{p} acapara los elogios de la prensa: le cae un {n} en las notas del partido.', { p: pl.name, n: elogio.press }, 'Prensa');
      } else if (suspenso && suspenso.press <= 3) {
        const pl = player(suspenso.id);
        if (pl) addNews('La prensa señala a {p}: un {n} que escuece en el vestuario.', { p: pl.name, n: suspenso.press }, 'Prensa');
      }
    }

    /* Las expulsiones tienen efecto real: un partido de sanción en el próximo
       partido oficial. El envejecimiento de la sanción ocurre en afterMatch;
       `suspendedAt` evita que la roja recién sacada se descuente en el mismo
       partido en el que se produce. */
    events.filter(e => e.type === 'red' && e.pid).forEach(e => {
      const p = player(e.pid);
      /* La sanción también es noticia del diario (PV-05): el papel lleva
         sección SANCIONES — sin la línea, la pestaña quedaba huérfana. */
      if (p) { p.suspended = 1; p.suspendedAt = eventIndex;
        addNews('{p} cumplirá un partido de sanción tras la expulsión.', { p: p.name }, 'Sanciones'); }
    });

    rows.forEach((r, id) => {
      const st = statFor(id);
      STAT_KEYS.forEach(k => { st[k] += r[k] || 0; });
    });
    /* El libro de récords (F2-6): el partido de liga cuenta al cómputo de
       carrera con la camiseta y dispara las marcas batidas. */
    historyStat(info, rows);
    S.matchStats[eventIndex] = {
      comp: info.comp, ug: info.ug, rg: info.rg,
      rows: Object.fromEntries([...rows.entries()].map(([id, r]) => {
        const clean = {};
        STAT_KEYS.forEach(k => { clean[k] = r[k] || 0; });
        clean.perf = r.perf;
        clean.press = r.press;
        clean.pasesMal = r.pasesMal;
        clean.entradasMal = r.entradasMal;
        return [id, clean];
      }))
    };
  }

  /* Agregado de temporada de la calificación de prensa. `last` es un anillo
     de las cinco notas más recientes (la primera es la última en el tiempo)
     y best/worst guardan el índice de evento para poder contar contra quién
     fue sin duplicar datos — el rival se deriva de state.played. */
  function ratingFor(id) {
    if (!S.ratings || typeof S.ratings !== 'object') S.ratings = {};
    if (!S.ratings[id] || typeof S.ratings[id] !== 'object') S.ratings[id] = { n: 0, sum: 0, last: [], best: null, worst: null };
    return S.ratings[id];
  }
  const ratingsOf = id => {
    const r = (S.ratings || {})[id] || {};
    const n = Math.max(0, Math.round(Number(r.n) || 0));
    return {
      n, sum: Number(r.sum) || 0, avg: n ? (Number(r.sum) || 0) / n : 0,
      last: Array.isArray(r.last) ? r.last : [], best: r.best || null, worst: r.worst || null
    };
  };

  /* Migración sin subir VERSION: los guardados anteriores no tienen notas —
     la prensa empieza a cubrir los partidos desde ya (honesto: no se puede
     reconstruir el juicio de partidos ya jugados sin el sorteo de su día) —
     y las fichas huérfanas se podan. */
  function normalizeRatings() {
    if (!S.ratings || typeof S.ratings !== 'object') { S.ratings = {}; return; }
    Object.keys(S.ratings).forEach(id => {
      const cur = S.ratings[id];
      if (!player(id) || !cur || typeof cur !== 'object') { delete S.ratings[id]; return; }
      S.ratings[id] = {
        n: Math.max(0, Math.round(Number(cur.n) || 0)),
        sum: Math.max(0, Number(cur.sum) || 0),
        last: (Array.isArray(cur.last) ? cur.last : []).filter(x => x && Number.isFinite(+x.n)).slice(0, 5),
        best: cur.best && Number.isFinite(+cur.best.n) ? cur.best : null,
        worst: cur.worst && Number.isFinite(+cur.worst.n) ? cur.worst : null
      };
    });
  }

  /* Migración sin subir VERSION: los guardados anteriores arrancan con los
     contadores a cero (honesto: no hay partidos que reconstruir), las fichas
     huérfanas se podan y las sanciones viejas se normalizan. */
  function normalizeStats() {
    if (!S.stats || typeof S.stats !== 'object') S.stats = {};
    Object.keys(S.stats).forEach(id => {
      const cur = S.stats[id];
      if (!player(id) || !cur || typeof cur !== 'object') { delete S.stats[id]; return; }
      const clean = emptyStats();
      STAT_KEYS.forEach(k => { clean[k] = Math.max(0, Math.round(Number(cur[k]) || 0)); });
      S.stats[id] = clean;
    });
    if (!S.matchStats || typeof S.matchStats !== 'object') S.matchStats = {};
    S.squad.forEach(p => {
      p.suspended = clamp(Math.round(Number(p.suspended) || 0), 0, 9);
      if (!p.suspended) p.suspendedAt = null;
    });
  }

  /* ---------- historia del club (factory F2-6, spec f2-historia) ----------
     El libro de récords mezcla el archivo real del pack (D.clubRecords,
     export_club_facts cf.rc — máximo goleador/más partidos/mejor
     temporada/mayor racha sin perder, todo de liga y filtrado al pasado)
     con lo que la gestión del usuario va escribiendo. Forma:
       arch    archivo tal como llegó del pack (se re-lee en cada boot —
               en la transición llega ya con la temporada jugada sumada)
       era     marcas de la era: k -> {key, name, n, season}
       tot     clave estable q:/n: -> {name, pj, g, titles}: la carrera
               EN ESTE CLUB — semilla f.ha/f.hg (liga histórica con esta
               camiseta) + lo jugado bajo el usuario (solo liga: el
               archivo es liga)
       sea     clave -> goles de liga de la temporada en curso (para bs)
       run     racha viva sin perder (todas las competiciones oficiales,
               como el archivo de la fuente)
       log     hitos anunciados: {k, name, n, prev, prevName, season}
       legends panteón de la era: {key, name, pj, g, titles, season}
     Cruza el verano por continuity.records (app.js carry → packboot) —
     las claves estables no necesitan traducción; con cambio de club el
     libro no viaja (es del club, no del mánager). Migración cero: el
     save legado sin la clave arranca el libro con la siembra del pack. */
  const REC_KEYS = { g: 'máximo goleador histórico', a: 'más partidos con el club', bs: 'mejor temporada goleadora', r: 'mayor racha sin perder' };
  const recKeyOf = p => {
    const s = String((p && p.id) || '');
    if (!/-[py]\d+$/.test(s)) { const m = /Q\d+/.exec(s); if (m) return 'q:' + m[0]; }
    return 'n:' + String((p && (p.raw || p.name)) || '').toLowerCase();
  };
  function records() {
    if (!S.records || typeof S.records !== 'object') S.records = {};
    const rc = S.records;
    /* El archivo lo dicta siempre el payload vivo: mismo dato en un
       save/load dentro de la temporada y archivo actualizado (con la
       temporada cerrada ya dentro) tras la transición. */
    rc.arch = (D.clubRecords && typeof D.clubRecords === 'object') ? D.clubRecords : null;
    if (!rc.era || typeof rc.era !== 'object') rc.era = {};
    if (!rc.tot || typeof rc.tot !== 'object') rc.tot = {};
    if (!rc.sea || typeof rc.sea !== 'object' || rc.seaSeason !== D.season) { rc.sea = {}; rc.seaSeason = D.season; }
    if (typeof rc.run !== 'number' || !isFinite(rc.run)) rc.run = 0;
    if (typeof rc.runBest !== 'number' || !isFinite(rc.runBest)) rc.runBest = 0;
    if (!Array.isArray(rc.log)) rc.log = [];
    if (!Array.isArray(rc.legends)) rc.legends = [];
    /* La siembra corre una vez: la historia real del jugador con ESTA
       camiseta (f.ha/f.hg son liga con el club del pack). Los fichados
       en la partida se excluyen — su f.ha pertenece al club vendedor. */
    if (!rc.seeded) {
      rc.seeded = true;
      S.squad.forEach(p => {
        const f = p.f || {};
        if ((!f.ha && !f.hg) || p.signed) return;
        const k = recKeyOf(p);
        const t = rc.tot[k] || (rc.tot[k] = { name: p.name, pj: 0, g: 0, titles: 0 });
        t.name = p.name;
        t.pj += Math.max(0, Math.round(Number(f.ha) || 0));
        t.g += Math.max(0, Math.round(Number(f.hg) || 0));
      });
    }
    return rc;
  }
  /* Marca batida: compara contra el máximo vigente (archivo o la propia
     era), inscribe la nueva marca y anuncia solo cuando cambia el dueño —
     el que estira su propio récord no sale en el diario cada jornada. */
  function recBeat(rc, k, val, key, name) {
    if (!(val > 0)) return;
    const arch = rc.arch || {};
    const era = rc.era[k];
    const prevN = Math.max((arch[k] && arch[k][1]) || 0, (era && era.n) || 0);
    if (val <= prevN) return;
    /* Sin marca previa (ni archivo ni era) no hay récord que batir — es
       la primera anotación de un territorio sin documentar: se escribe
       en el libro, sin noticia de «récord batido» (hueco honesto del
       archivo, no hito). */
    if (prevN <= 0) { rc.era[k] = { key, who: key, name, n: val, season: D.season }; return; }
    const prevName = era ? era.name : (arch[k] && arch[k][0]);
    if (!era || era.who !== key) {
      rc.log.push({ k, name, n: val, prev: prevN, prevName, season: D.season });
      if (rc.log.length > 40) rc.log.shift();
      addNews('{name} hace historia en el {u}: nuevo récord del club — {what} ({n}, antes {prev} de {prevName}).',
        { name, u: TEAM[U].name, what: '@' + REC_KEYS[k], n: val, prev: prevN, prevName: prevName || '—' }, 'Club');
    }
    rc.era[k] = { key, who: key, name, n: val, season: D.season };
  }
  /* Un partido de liga contado al libro: partidos y goles del jugador con
     esta camiseta y la marca de mejor temporada goleadora. Solo liga —
     el archivo es liga y la comparación tiene que ser honesta. */
  function historyStat(info, rows) {
    if (!info || info.comp !== 'liga') return;
    const rc = records();
    rows.forEach((r, id) => {
      const p = player(id);
      if (!p) return;
      const key = recKeyOf(p);
      const t = rc.tot[key] || (rc.tot[key] = { name: p.name, pj: 0, g: 0, titles: 0 });
      t.name = p.name;
      t.pj += r.pj || 0;
      t.g += r.g || 0;
      rc.sea[key] = (rc.sea[key] || 0) + (r.g || 0);
      recBeat(rc, 'a', t.pj, key, p.name);
      recBeat(rc, 'g', t.g, key, p.name);
      recBeat(rc, 'bs', rc.sea[key], key, p.name);
    });
  }
  /* La racha corre en todo partido oficial (liga y copas — el archivo de
     la fuente tampoco distingue) y sobrevive al verano en el carry: una
     racha real no sabe de temporadas. El amistoso de pretemporada no
     llega aquí (vive fuera de liveCommit oficial). */
  function historyRun(info) {
    const rc = records();
    if (info.outcome === 'D') rc.run = 0;
    else { rc.run++; if (rc.run > rc.runBest) rc.runBest = rc.run; }
    const arch = rc.arch || {};
    const target = Math.max((arch.r && arch.r[0]) || 0, (rc.era.r && rc.era.r.n) || 0);
    if (rc.run > target && target > 0 && (!rc.era.r || !rc.era.r.announced)) {
      rc.log.push({ k: 'r', name: TEAM[U].name, n: rc.run, prev: target, prevName: (arch.r && arch.r[0] > 0) ? '—' : null, season: D.season });
      if (rc.log.length > 40) rc.log.shift();
      addNews('Récord del club: el {u} encadena {n} partidos sin perder, la mayor racha de su historia.', { u: TEAM[U].name, n: rc.run }, 'Club');
    }
    if (rc.run > target) rc.era.r = { key: 'club', who: 'club', name: TEAM[U].name, n: rc.run, season: D.season, announced: true };
  }
  /* Retirada de un jugador propio en el verano (regla 2): la carrera en
     el club se evalúa contra el umbral del panteón — trayectoria larga,
     cifra de goles de época, títulos con peso o dueño de una marca de la
     era. Entrar al panteón es noticia. */
  function historyRetired(r) {
    const rc = records();
    const key = r.qid ? 'q:' + r.qid : 'n:' + String(r.raw || r.name || '').toLowerCase();
    const t = rc.tot[key];
    if (!t) return;
    const eraHolder = ['g', 'a', 'bs'].some(k => rc.era[k] && rc.era[k].who === key);
    if (!(t.pj >= 160 || t.g >= 60 || ((t.titles || 0) >= 2 && t.pj >= 80) || eraHolder)) return;
    rc.legends.push({ key, name: t.name, pj: t.pj, g: t.g, titles: t.titles || 0, season: D.season });
    addNews('{name} cuelga las botas y entra directo al panteón del {u}: {pj} partidos, {g} goles y {ti} títulos con la camiseta. LEYENDA.',
      { name: t.name, u: TEAM[U].name, pj: t.pj, g: t.g, ti: t.titles || 0 }, 'Club');
  }
  /* Etiqueta de la ficha (regla 1): el dueño vivo de una marca de la era
     lleva el chip «Récord del club»; quien ya está en el panteón, el de
     «Leyenda» (solo visible mientras siga en la plantilla — la entrada
     se acuña al retirarse, pero el carry puede traerla de vuelta si la
     transición no le cierra la carrera). */
  function recordTagOf(p) {
    const rc = records();
    const key = recKeyOf(p);
    const tags = [];
    ['g', 'a', 'bs'].forEach(k => {
      if (rc.era[k] && rc.era[k].who === key) tags.push(REC_KEYS[k]);
    });
    if (rc.legends.some(l => l.key === key)) tags.push('Leyenda');
    return tags;
  }
  /* El libro para la pantalla Club: cada marca con su dueño vigente (la
     era si batió el archivo, si no el histórico) y los dos panteones —
     el real del pack y el de la era. */
  function recordBook() {
    const rc = records();
    const arch = rc.arch || {};
    const out = { marks: [], legends: [], run: rc.run };
    const push = (k, label) => {
      const a = arch[k], e = rc.era[k];
      /* El archivo del pack no es homogéneo: en 'g'/'a'/'bs' el tercer
         slot es el qid del dueño o el año de la marca, y 'r' viaja como
         [racha, año] sin nombre. Solo se publica temporada si es un año. */
      const aSeason = v => (v != null && /^\d{4}$/.test(String(v)) ? String(v) : '');
      const aPrev = a && k === 'r' ? { name: '', n: a[0] } : a ? { name: a[0], n: a[1] } : null;
      if (e) out.marks.push({ k, label, name: e.name, n: e.n, season: e.season, era: true, prev: aPrev });
      else if (a && k === 'r') out.marks.push({ k, label, name: TEAM[U] ? TEAM[U].name : '', n: a[0], season: aSeason(a[1]), era: false, prev: null });
      else if (a) out.marks.push({ k, label, name: a[0], n: a[1], season: aSeason(a[2]), era: false, prev: null });
    };
    push('g', 'Máximo goleador'); push('a', 'Más partidos');
    push('bs', 'Mejor temporada'); push('r', 'Mayor racha sin perder');
    (arch.leg || []).forEach(l => out.legends.push({ name: l[0], pj: l[1], g: l[2], era: false }));
    rc.legends.forEach(l => out.legends.push({ name: l.name, pj: l.pj, g: l.g, era: true }));
    out.hasEra = out.marks.some(m => m.era) || rc.legends.length > 0;
    return out;
  }

  /* ---------- trasplante 3c slice 2: el motor lee el modelo rico ----------
     Cuando el save tiene dibujo propio de la pizarra (tactics.pro, v1), el
     informe NO lee ya tactics.advanced: lee el slot ACTIVO de pro y lo
     traduce a una vista con la misma forma semántica que advanced, así la
     agregación de canales —y con ella TODOS los coeficientes y clamps
     medidos en TACTICA-PARIDAD §§7-8 (c2/c3)— queda intacta. La paridad es
     estructural: mismos rangos (±2 en sliders derivados, ±24 por eje en la
     contribución firmada de flechas, mismos topes de multiplicador), mismo
     cero neutro (un dibujo recién sembrado sin tocar produce exactamente
     los valores neutros). Traducción canal a canal según el diseño
     (docs/TACTICA-TRASPLANTE-3C.md §5):
       - flechas tipadas → vectores verticales por slot (run/cut a ataque,
         back a defensa) con la rotación inversa exacta de la siembra;
         arrow_mark → marcaje individual (modo 2) de ese slot;
       - pressing ← pressureLineX continuo, anclado en los extremos y el
         neutro del viejo seguimiento por línea (0.48 ≡ bf 1 neutro,
         0.24 ≡ bf 0, 0.72 ≡ bf 3) — el viejo ball{} muere absorbido aquí;
       - width/compact/line ← geometría dibujada, medida como desviación
         respecto a la forma de la propia formación del plan (el dibujo
         recién sembrado es neutro por construcción): width = dispersión
         en anchura (y) del ataque, compact = dispersión en profundidad (x)
         de la defensa, line = altura media del bloque + línea de presión
         (arrastrar la presión en la página YA mueve el bloque ×0.78 — la
         suma es la lectura honesta del compromiso de altura);
       - carriles → focus como proyección, exactamente como antes.
     Las magnitudes de flecha NO se clampan a la escritura vieja (±30): la
     contribución firmada sigue capada a ±24 por eje en la agregación, así
     que alargar una flecha más allá del útil solo compra caos — el
     autolímite documentado del minmaxeo, ahora con la longitud real.
     Desde el paso 4 no hay fallback al modelo viejo: la migración de la
     carga garantiza pro y un null aquí cae a la vista neutra de defensa
     documentada en tacticalReport. */
  function proAdvancedView() {
    const tc = S.tactics;
    const pro = tc && tc.pro;
    if (!pro || pro.v !== 1 || !Array.isArray(pro.slots) || pro.slots.length !== 3) return null;
    const k = clamp(Number(pro.activeSlot) || 0, 0, 2);
    const ps = pro.slots[k];
    if (!ps || !Array.isArray(ps.attackPos) || ps.attackPos.length < 11
      || !Array.isArray(ps.defensePos) || ps.defensePos.length < 11) return null;
    const formName = (typeof ps.formation === 'string' && D.formations[ps.formation]) ? ps.formation : S.formation;
    const fslots = D.formations[formName];
    if (!Array.isArray(fslots) || fslots.length < 11) return null;

    /* Geometría de referencia: la misma síntesis de la siembra — vertical
       porcentual → horizontal normalizado y repliegue proporcional — así
       el dibujo sin tocar mide exactamente cero en los tres derivados. */
    const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
    const cx = v => Math.max(0.03, Math.min(0.97, v));
    const cy = v => Math.max(0.05, Math.min(0.95, v));
    const refAtk = fslots.slice(0, 11).map(sl => { const h = v2h(sl.x, sl.y); return { x: cx(h.x), y: cy(h.y) }; });
    const refDef = refAtk.map((p, i) => i === 0 ? { x: 0.05, y: 0.5 } : { x: cx(Math.max(0.14, p.x * 0.63)), y: p.y });
    const posOf = (arr, i) => {
      const p = arr[i];
      return p && typeof p.x === 'number' && typeof p.y === 'number' ? p : null;
    };
    if (!posOf(ps.attackPos, 0) || !posOf(ps.defensePos, 0)) return null;
    const mean = a => a.reduce((s, v) => s + v, 0) / (a.length || 1);
    const std = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) * (v - m)))); };
    const outAtk = ps.attackPos.slice(1, 11).map((p, i) => posOf(ps.attackPos, i + 1) || refAtk[i + 1]);
    const outDef = ps.defensePos.slice(1, 11).map((p, i) => posOf(ps.defensePos, i + 1) || refDef[i + 1]);
    const outAtkRef = refAtk.slice(1, 11);
    const outDefRef = refDef.slice(1, 11);

    /* Calibración medida sobre las 12 formaciones del juego (sonda 2026-12-11,
       valores en docs/TACTICA-TRASPLANTE-3C.md §5.2): la dispersión natural de
       anchura en ataque es 0.20-0.26 y la de profundidad en defensa 0.11-0.16;
       una unidad de slider = desviación clara y visible del dibujo, no un
       temblor de ratón. */
    const width = clamp((std(outAtk.map(p => p.y)) - std(outAtkRef.map(p => p.y))) / 0.03, -2, 2);
    const compact = clamp((std(outDef.map(p => p.x)) - std(outDefRef.map(p => p.x))) / 0.03, -2, 2);
    const px = clamp(Number(ps.pressureLineX) || 0.48, 0.24, 0.72);
    const pressNorm = clamp((px - 0.48) / 0.24, -1, 1);
    const blockDev = (mean(outDef.map(p => p.x)) - mean(outDefRef.map(p => p.x))) / 0.08;
    const line = clamp(blockDev + pressNorm, -2, 2);

    /* pressing continuo anclado en el viejo seguimiento por línea: el
       neutro de fábrica (0.48 ≡ pressure 2) da exactamente cero; los
       extremos de la línea reproducen los extremos viejos del ball (0 ≡
       bloque pasivo, 3 ≡ presión máxima). Como el modelo rico ya no tiene
       presión por línea, el bf sintético es uniforme — la agregación es
       lineal en bf y no exige enteros. */
    const pressDelta = pressNorm < 0 ? pressNorm * 0.5 : pressNorm;
    const bf = clamp(1 + pressDelta * 2, 0, 3);

    const lanes = (Array.isArray(ps.attackLanes) && ps.attackLanes.length === 3 ? ps.attackLanes : [true, true, true]).map(v => !!v);
    const runs = { attack: {}, defense: {} };
    const marking = {};
    const rawArrows = Array.isArray(ps.arrows) ? ps.arrows : [];
    const passCands = [];
    rawArrows.forEach(a => {
      if (!a || typeof a.slot !== 'number' || a.slot < 0 || a.slot > 10) return;
      const i = a.slot;
      if (a.type === 'arrow_mark') { marking[String(i)] = 2; return; }
      if (!/^arrow_(run|cut|back)$/.test(a.type || '')) return;
      /* Patrones de jugada (T1, diseño docs/TACTICA-PATRONES.md §2): un pase
         con receptor identificado Y remate dibujado es candidato a patrón de
         finalización — la candidatura es geométrica y NO depende del umbral
         de micro-flecha del vector (un pase corto en el área es jugada, no
         preferencia direccional). */
      if (a.type === 'arrow_cut' && typeof a.toSlot === 'number' && a.toSlot >= 0 && a.toSlot <= 10 && a.toSlot !== i
        && a.shotX != null && a.shotY != null) {
        passCands.push({
          passer: i, receiver: a.toSlot,
          toX: cx(Number(a.toX) || 0), toY: cy(Number(a.toY) || 0.5),
          shotX: cx(Number(a.shotX) || 0.96), shotY: cy(Number(a.shotY) || 0.5)
        });
      }
      /* El origen honesto es la posición de la fase en que se dibuja:
         desmarques desde attackPos, repliegues desde defensePos. */
      const o = posOf(a.type === 'arrow_back' ? ps.defensePos : ps.attackPos, i) || refAtk[i];
      const dxh = (Number(a.toX) || 0) - o.x;
      const dyh = (Number(a.toY) || 0) - o.y;
      /* Rotación inversa exacta de la siembra: dxh = -dy/100, dyh = dx/100. */
      const dx = dyh * 100, dy = -dxh * 100;
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return; // micro-flecha — mismo umbral que la UI vieja
      const bag = a.type === 'arrow_back' ? 'defense' : 'attack';
      /* Fase 1 (SEGUNDO-ENTRENADOR §03): un jugador puede acumular varias
         instrucciones en la misma fase — el vector resultante es la suma
         y la contribución firmada sigue capada a ±24 por eje en la
         agregación, así que apilar flechas compra caos, no efecto. */
      const acc = runs[bag][String(i)] || (runs[bag][String(i)] = { dx: 0, dy: 0 });
      acc.dx += Math.round(dx); acc.dy += Math.round(dy);
    });

    /* Encadenado y orientación de los patrones candidatos (§2 del diseño):
       la jugada es run→pass→shot completa si el receptor tiene además una
       carrera que termina cerca del punto de recepción — el desmarque
       temporiza la llegada. El canal lo manda la geometría del remate y la
       recepción: abierto → bandas, por dentro → desmarque. */
    const patterns = passCands.map(cand => {
      let chained = false;
      rawArrows.forEach(b => {
        if (!b || b.type !== 'arrow_run' || b.slot !== cand.receiver) return;
        if (Math.hypot((Number(b.toX) || 0) - cand.toX, (Number(b.toY) || 0) - cand.toY) <= 0.14) chained = true;
      });
      const wide = Math.abs(cand.toY - 0.5) > 0.17 || Math.abs(cand.shotY - 0.5) > 0.17;
      return { ...cand, chained, channel: wide ? 'lane' : 'run' };
    });

    /* Ajustes de equipo del plan activo (boardSlots): la pizarra los
       guardaba pero el motor no los leía — Fase 2 los hace llegar.
       Neutro de fábrica documentado: un plan sin tocar produce exactamente
       estos valores y el informe queda bit a bit como antes. */
    const bs = (Array.isArray(pro.boardSlots) && pro.boardSlots[k]) || {};
    const team = {
      tempo: clamp(Math.round(Number(bs.teamTempo) || 3), 1, 4),
      pressInt: clamp(Math.round(Number(bs.teamPressInt) || 3), 1, 3),
      build: clamp(Math.round(Number(bs.teamBuild) || 1), 1, 3),
      marking: typeof bs.teamMarking === 'string' ? bs.teamMarking : 'Zonal Mixto',
      block: typeof bs.teamBlock === 'string' ? bs.teamBlock : 'Medio Compacto',
      transition: typeof bs.teamTransition === 'string' ? bs.teamTransition : 'Contra Directa'
    };
    /* Comportamiento y apoyo por slot (Fase 3): la pizarra los guarda en
       playerPrefs; sin ellos, Equilibrado/Relevo Natural — el neutro. */
    const prefs = (Array.isArray(bs.playerPrefs) ? bs.playerPrefs : []).map(pref => ({
      duty: typeof (pref && pref.duty) === 'string' ? pref.duty : 'Equilibrado',
      support: typeof (pref && pref.support) === 'string' ? pref.support : 'Relevo Natural'
    }));

    return {
      width, line, compact,
      pressNorm, blockDev,
      focus: focusForLanes(lanes),
      lanes,
      ball: { POR: 0, DEF: bf, MED: bf, DEL: bf },
      runs,
      marking,
      team,
      prefs,
      patterns
    };
  }

  /* Informe táctico cuantificado. Es la pieza que evita que la pizarra sea
     decorativa: devuelve los multiplicadores que luego entran en el Poisson
     del partido y el desgaste que entra en forma/lesiones. El estado por
     defecto está calibrado como neutro; solo las decisiones del usuario
     mueven la aguja. Lee el dibujo rico de la pizarra (proAdvancedView) —
     desde el paso 4 es el único modelo que existe. */
  /* Vista neutra de defensa: con la migración forzosa pro existe siempre,
     así que un null aquí es un save corrupto que esquivó la carga — caer al
     neutro documentado, nunca al modelo viejo (que ya no existe). */
  const NEUTRAL_ADV = {
    width: 0, line: 0, compact: 0, pressNorm: 0, blockDev: 0, focus: 1, lanes: [true, true, true],
    ball: { POR: 0, DEF: 1, MED: 1, DEL: 1 }, runs: { attack: {}, defense: {} }, marking: {},
    team: { tempo: 3, pressInt: 3, build: 1, marking: 'Zonal Mixto', block: 'Medio Compacto', transition: 'Contra Directa' },
    prefs: [], patterns: []
  };
  function tacticalReport() {
    const av = proAdvancedView() || NEUTRAL_ADV;
    const slots = D.formations[S.formation] || [];
    const rows = slots.map((sl, i) => ({ sl, p: player(S.xi[i]), i }))
      .filter(r => r.p && r.sl.pos !== 'POR');
    const emptyInfluence = () => ({
      attackChannels: { run: 0, pressure: 0, lane: 0, shape: 0 },
      defenseChannels: { run: 0, pressure: 0, marking: 0 },
      attackActors: { run: [], pressure: [], lane: [] },
      defenseActors: { run: [], pressure: [], marking: [] },
      patterns: []
    });
    const neutral = {
      atkMul: 1, concedeMul: 1, wear: 0, cohesion: 100,
      attackRuns: 0, defenseRuns: 0, pressing: 0, marking: 0, chaos: 0, runLoad: 0,
      pressBlock: 0, geomPenalty: 0,
      configured: { attack: 0, defense: 0 },
      roleWearMul: 1,
      exec: 1, erosAtk: 0, erosDef: 0,
      _influence: emptyInfluence()
    };
    if (!rows.length) return neutral;

    let sumW = 0, attackRuns = 0, defenseRuns = 0, chaos = 0, runLoad = 0;
    let pressing = 0, pressLoad = 0, marking = 0, markLoad = 0;
    let attackRunPos = 0, defenseRunPos = 0, pressingPos = 0, markingPos = 0;
    /* Fase 3 (SEGUNDO-ENTRENADOR §04): rol elegido vs. inferido, duty y
       apoyo por slot. Acumuladores en bruto ponderados por w×atributo; se
       acotan y normalizan tras el bucle. */
    let instrAtk = 0, instrDef = 0, instrChaos = 0, wearInstr = 0, supEspalda = 0, rolesChanged = 0;
    const creatorCount = rows.reduce((n, r) =>
      n + (['ORG', 'ENG', 'F9'].includes(proRoleOf(r.p, r.sl)) ? 1 : 0), 0);
    const attackActors = { run: [], pressure: [], lane: [] };
    const defenseActors = { run: [], pressure: [], marking: [] };
    rows.forEach(({ sl, p, i }) => {
      const w = sl.pos === 'DEL' ? 1.05 : sl.pos === 'MED' ? 1 : 0.85;
      sumW += w;
      const prm = p.params || {};
      const med = p.med || 70;
      const attackAttr = (prm.CA || med) * 0.55 + (prm.RE || med) * 0.30 + (prm.VE || med) * 0.15;
      const defenseAttr = (prm.EN || med) * 0.55 + (prm.VE || med) * 0.30 + (prm.AG || med) * 0.15;
      const qa = clamp(attackAttr / 78, 0.78, 1.18);
      const qd = clamp(defenseAttr / 78, 0.78, 1.18);
      const readRun = phase => {
        const bag = av.runs[phase] || {};
        return bag[i] || bag[String(i)] || null;
      };
      const loadRun = (r, acc) => {
        if (!r) return acc;
        acc.mag = Math.hypot(r.dx, r.dy) / 34;
        acc.chaos += Math.max(0, acc.mag - 0.34) * w;
        acc.load += acc.mag * w;
        return acc;
      };
      const ar = readRun('attack'), dr = readRun('defense');
      const acc = { mag: 0, chaos: 0, load: 0 };
      if (ar) {
        loadRun(ar, acc);
        const signed = clamp(-ar.dy, -24, 24) / 24 * w * qa;
        attackRuns += signed;
        const positive = clamp(-ar.dy, 0, 24) / 24 * w * qa;
        attackRunPos += positive;
        if (positive > 0) attackActors.run.push({ id: p.id, slot: i, weight: positive });
      }
      if (dr) {
        loadRun(dr, acc);
        const signed = clamp(dr.dy, -24, 24) / 24 * w * qd;
        defenseRuns += signed;
        const positive = clamp(dr.dy, 0, 24) / 24 * w * qd;
        defenseRunPos += positive;
        if (positive > 0) defenseActors.run.push({ id: p.id, slot: i, weight: positive });
      }
      chaos += acc.chaos;
      runLoad += acc.load;

      const bf = clamp(Number(av.ball[sl.pos] ?? 1), 0, 3);
      const pressDelta = (bf - 1) / 2; // la referencia 1 es neutra
      pressing += pressDelta * w * qd;
      pressLoad += Math.max(0, pressDelta) * w;
      const pressPositive = Math.max(0, pressDelta) * w * qd;
      pressingPos += pressPositive;
      if (pressPositive > 0) {
        attackActors.pressure.push({ id: p.id, slot: i, weight: pressPositive });
        defenseActors.pressure.push({ id: p.id, slot: i, weight: pressPositive });
      }

      const autoMk = sl.pos === 'DEL' ? 0 : 1;
      const mk = av.marking[i] != null ? Number(av.marking[i]) : autoMk;
      const markValue = [0, 0.5, 1][mk] ?? 0.5;
      const markNeutral = autoMk === 0 ? 0 : 0.5;
      const markDelta = markValue - markNeutral;
      marking += markDelta * w * qd;
      markLoad += Math.max(0, markDelta) * w;
      const markPositive = Math.max(0, markDelta) * w * qd;
      markingPos += markPositive;
      if (markPositive > 0) defenseActors.marking.push({ id: p.id, slot: i, weight: markPositive });

      /* Fase 3: vocación del rol elegido frente al inferido — desviar al
         jugador de su naturaleza mueve los canales en su dirección pero
         erosiona la ejecución (instrChaos); sin elección explícita el
         delta es exactamente cero. */
      const pref = (av.prefs && av.prefs[i]) || {};
      const inferredRole = inferRole(p, sl);
      const chosenRole = proRoleOf(p, sl);
      if (chosenRole !== inferredRole) {
        rolesChanged += 1;
        const fxC = ROLE_FX[chosenRole] || { a: 0, d: 0 };
        const fxI = ROLE_FX[inferredRole] || { a: 0, d: 0 };
        instrAtk += (fxC.a - fxI.a) * w * qa;
        instrDef += (fxC.d - fxI.d) * w * qd;
        instrChaos += Math.hypot(fxC.a - fxI.a, fxC.d - fxI.d) * 0.10 * w;
      }
      const duty = pref.duty || 'Equilibrado';
      if (duty === 'Subir al Ataque') { instrAtk += 0.5 * w * qa; instrDef -= 0.35 * w * qd; wearInstr += 0.03 * w; }
      else if (duty === 'Quedarse Atrás') { instrDef += 0.45 * w * qd; instrAtk -= 0.3 * w * qa; }
      else if (duty === 'Libertad Total') { instrAtk += 0.4 * w * qa; instrChaos += 0.35 * w; wearInstr += 0.02 * w; }
      const sup = pref.support || 'Relevo Natural';
      if (sup === 'Apoyo al Creador' && creatorCount > 0) instrAtk += 0.35 * w * qa;
      else if (sup === 'Desmarque Espalda') { supEspalda += w * qa; instrDef -= 0.15 * w * qd; }
      else if (sup === 'Cierre de Banda') { instrDef += 0.35 * w * qd; instrAtk -= 0.15 * w * qa; }
    });

    attackRuns /= sumW;
    defenseRuns /= sumW;
    pressing /= sumW;
    marking /= sumW;
    chaos /= sumW;
    runLoad /= sumW;
    pressLoad /= sumW;
    markLoad /= sumW;
    attackRunPos /= sumW;
    defenseRunPos /= sumW;
    pressingPos /= sumW;
    markingPos /= sumW;

    /* Semántica de equipo (Fase 2, SEGUNDO-ENTRENADOR §03/§08): los seis
       ajustes de la pestaña Equipo del plan activo dejan de ser
       decorativos. Deltas acotados respecto al neutro de fábrica
       (tempo 3, pressInt 3, build Asociativa, Zonal Mixto, Medio
       Compacto, Contra Directa): con esos valores cada término es cero
       y el informe queda bit a bit como antes. Los bloques ya mueven la
       línea de presión en la pizarra (Bajo 32, Medio 50, Alto 68) — ese
       efecto geométrico ya entra por pressNorm; aquí solo va el
       residual semántico, no se duplica. Los beneficios entran por el
       mismo canal exec que el resto: una idea mal ejecutada tampoco
       se cumple. */
    const team = av.team || NEUTRAL_ADV.team;
    const teamAtk = [], teamCon = [];
    let wearTeam = 0;
    const fwds = rows.filter(r => r.sl.pos === 'DEL');
    const fwdVE = fwds.length ? fwds.reduce((s, r) => s + Number((r.p.params || {}).VE || r.p.med || 70), 0) / fwds.length : 70;
    const paceFactor = clamp((fwdVE - 68) / 24, 0, 1);
    /* Fase 3 — vocación de rol, comportamiento y apoyo: desmarque a la
       espalda solo rinde si hay piernas rápidas delante (paceFactor);
       los términos se acotan antes de entrar en la agregación y el caos
       extra erosiona cohesión/ejecución, nunca es gratis. */
    instrAtk += 0.35 * supEspalda * paceFactor;
    const instrAtkTerm = clamp(instrAtk, -4, 4) * 0.016;
    const instrDefTerm = clamp(instrDef, -4, 4) * 0.016;
    if (instrAtkTerm) teamAtk.push(instrAtkTerm);
    if (instrDefTerm) teamCon.push(-instrDefTerm);
    chaos += clamp(instrChaos / sumW, 0, 0.25);
    wearTeam += wearInstr / sumW;
    const tempoDelta = team.tempo - 3;
    if (tempoDelta) {
      teamAtk.push(0.008 * tempoDelta);
      teamCon.push(0.005 * tempoDelta);
      if (tempoDelta > 0) wearTeam += 0.02 * tempoDelta;
    }
    const buildDelta = team.build - 1;
    if (buildDelta) {
      teamAtk.push(0.006 * buildDelta * paceFactor);
      teamCon.push(0.005 * buildDelta);
    }
    const pressFx = 1 + (team.pressInt - 3) * 0.20;
    if (pressFx !== 1) { pressing *= pressFx; pressingPos *= pressFx; pressLoad *= pressFx; }
    if (team.marking === 'Al Hombre') {
      marking *= 1.15; markingPos *= 1.15; markLoad *= 1.15;
      teamCon.push(0.008); // la espalda queda vendida si el duelo se pierde
    } else if (team.marking === 'Fuera de Juego') {
      if (av.pressNorm > 0.25) { marking *= 1.15; markingPos *= 1.15; }
      else teamCon.push(0.015); // trampa sin línea alta: pases a la espalda gratis
    }
    if (team.block === 'Bloque Bajo') {
      teamCon.push(-0.010); teamAtk.push(-0.010);
    } else if (team.block === 'Presión Alta') {
      wearTeam += 0.02;
    }
    if (team.transition === 'Pausa y Control') {
      teamAtk.push(-0.008); teamCon.push(-0.008);
    } else if (team.transition === 'Balón al Espacio') {
      teamAtk.push(0.010 * paceFactor); teamCon.push(0.006);
    } else if (team.transition === 'Cobertura Escal.') {
      teamAtk.push(-0.006); teamCon.push(-0.010);
    }

    /* Patrones de jugada (T1, diseño docs/TACTICA-PATRONES.md — leerlo antes
       de tocar esto): el paso encadenado run→pass→shot con receptor deja de
       ser preferencia direccional y cobra como automatismo ensayado. La
       fuerza exige zona de recepción real (profundidad), remate por dentro,
       desmarque temporizado y los atributos del pasador (PA) y el
       finalizador (TI) que OCUPAN los slots hoy — una sustitución cambia la
       ejecución, el patrón no queda esclavizado al titular de verano.
       Reglas anti-spam: un finalizador no culmina dos jugadas a la vez
       (dedupe por receptor quedándose el más fuerte), tope por patrón 0.9
       y agregado 1.8, y cada patrón suma complejidad de coordinación al
       caos — entra en cohesión por la fórmula intacta, sin canal nuevo.
       El beneficio entra por atkPos como todo lo demás: exec lo erosiona
       con la cohesión (falla honestamente, no desaparece) y el dibujo de
       fábrica —sin flechas— produce exactamente cero. */
    const patternRows = [];
    (Array.isArray(av.patterns) ? av.patterns : []).forEach(pt => {
      if (!pt || typeof pt.passer !== 'number' || typeof pt.receiver !== 'number') return;
      const passerP = player(S.xi[pt.passer]);
      const finP = player(S.xi[pt.receiver]);
      if (!passerP || !finP) return;
      const pa = Number((passerP.params || {}).PA || passerP.med || 70);
      const ti = Number((finP.params || {}).TI || finP.med || 70);
      const depth = clamp((pt.toX - 0.55) / 0.30, 0, 1);
      if (depth <= 0) return; // recepción en campo propio: circulación, no patrón
      const centrality = clamp(1 - Math.abs(pt.shotY - 0.5) * 2.5, 0.25, 1);
      const strength = Math.min(0.9,
        depth * (0.5 + 0.5 * centrality) * (pt.chained ? 1 : 0.55)
        * clamp(pa / 78, 0.72, 1.18) * clamp(ti / 78, 0.72, 1.18));
      if (strength <= 0.01) return;
      patternRows.push({
        passerSlot: pt.passer, finisherSlot: pt.receiver,
        passerId: passerP.id, finisherId: finP.id,
        channel: pt.channel === 'lane' ? 'lane' : 'run',
        chained: !!pt.chained, strength
      });
    });
    const byFinisher = {};
    patternRows.forEach(r => {
      if (!byFinisher[r.finisherSlot] || byFinisher[r.finisherSlot].strength < r.strength) byFinisher[r.finisherSlot] = r;
    });
    const patternList = Object.values(byFinisher);
    const patternRaw = patternList.reduce((s, r) => s + r.strength, 0);
    const patternScale = patternRaw > 1.8 ? 1.8 / patternRaw : 1;
    let patternAtk = 0;
    patternList.forEach(r => {
      r.weight = r.strength * patternScale * 0.022;
      patternAtk += r.weight;
    });
    if (patternList.length) chaos += 0.008 * patternList.length;

    // Amplitud y foco se potencian o se contradicen: abrir el campo pide
    // bandas; cerrarlo da juego interior pero cede amplitud al rival.
    const widthFocus = av.focus === 2 ? av.width * 0.018 : av.focus === 1 ? av.width * 0.008 : -av.width * 0.008;
    const lanePositive = av.focus === 2 ? Math.max(0, widthFocus) : 0;
    const shapePositive = Math.max(0, av.line) * 0.017 + Math.max(0, av.compact) * 0.010 + (av.focus === 2 ? 0 : Math.max(0, widthFocus));
    // Coeficientes del canal de flechas 0,110/0,085: reajuste c3 decidido en
    // TACTICA-PARIDAD.md §7.4 tras la medición c2 (2026-12-11 tarde VIII,
    // N=4000×4 brazos sobre el mismo prepartido real). Las flechas —la pieza
    // interactiva central de la pizarra— aportaban solo +2,2pp de los +5,7%
    // del dibujo sensato mientras los sliders posicionales regalaban la mitad
    // del efecto sin dibujo ninguno: el premio al dibujo trabajado sube, el
    // coste cruzado (attackRuns×0,032 en concede, defenseRuns×0,018 en ataque)
    // se queda como estaba — no se regala potencia en bloque, se reequilibra
    // el canal interactivo frente a los sliders. Los canales de _influence
    // llevan el mismo coeficiente porque son la contribución real al
    // multiplicador: es lo que la crónica narra.
    const attackChannels = {
      run: attackRunPos * 0.110,
      pressure: pressingPos * 0.018,
      lane: lanePositive,
      shape: shapePositive
    };
    const defenseChannels = {
      run: defenseRunPos * 0.085,
      pressure: pressingPos * 0.065,
      marking: markingPos * 0.060
    };
    // "2v1 en Bandas" (Fase 2): el bloque promete superioridad en los
    // carriles — potencia el canal de bandas un 15%, sin tocar el resto.
    if (team.block === '2v1 en Bandas') attackChannels.lane *= 1.15;
    /* Los patrones cargan su canal con la MISMA unidad de multiplicador
       (son contribución real, la escala exec de más abajo los alcanza como
       a todo lo demás) y el finalizador entra en la bolsa de actores con
       peso comparable a una carrera máxima — si ya estaba por su propio
       desmarque, los pesos se suman: la jugada ensayada lo convierte en
       el endpoint probable del canal. */
    patternList.forEach(r => {
      attackChannels[r.channel] += r.weight;
      const bag = attackActors[r.channel];
      const prev = bag.find(a => a.id === r.finisherId);
      const wActor = r.strength * patternScale * 0.8;
      if (prev) prev.weight += wActor;
      else bag.push({ id: r.finisherId, slot: r.finisherSlot, weight: wActor });
    });
    /* Cohesión real (diseño docs/TACTICA-COHESION.md §2 — leerlo antes de
       tocar esto): todo lo que el dibujo PROMETE solo se cumple si el equipo
       lo ejecuta cohesionado; todo lo que el dibujo CUESTA se paga siempre
       entero. Cada término de la agregación se separa por signo en beneficio
       y coste para el usuario; los beneficios se escalan por exec(cohesion)
       — lineal, exactamente 1 en cohesión 100 y 0.70 en el suelo 55 — y los
       costes quedan intactos. El neutro de fábrica queda bit a bit: sus
       términos son todos cero y su cohesión 100. Los coeficientes de
       agregación NO se tocan ni una coma: es el canal nuevo medido de la
       línea de cohesión, no un reequilibrio. La erosión queda expuesta
       (erosAtk/erosDef, magnitudes positivas en unidades de multiplicador)
       para el teatro honesto de la crónica: las jugadas pautadas que se
       rompen con la frecuencia contrafactual exacta.
       Fórmula geométrica (diseño TACTICA-COHESION §6): presión y bloque en
       signos opuestos son un desacople de ejecución. La zona muerta 0.15
       absorbe temblores; el exceso se normaliza al recorrido útil de la
       presión (0.85) y manda el lado menos contradictorio. El dibujo de
       fábrica —y cualquier dibujo con uno de los dos lados neutro— queda
       exactamente en cero. */
    const pressBlock = (av.pressNorm * av.blockDev < 0) ? clamp(Math.min(
      Math.max(Math.abs(av.pressNorm) - 0.15, 0) / 0.85,
      Math.max(Math.abs(av.blockDev) - 0.15, 0) / 0.85
    ), 0, 1) : 0;
    const geomPenalty = pressBlock * 30;
    /* El rodaje del verano (factory F-18): la cohesión ganada en los
       amistosos entra como bono sobre la cohesión derivada del dibujo
       — el equipo ejecuta mejor lo pautado porque lo ha jugado. Sigue
       techada en 100 (no convierte un mal dibujo en bueno: lo maquilla
       mientras dura el efecto) y se erosiona jornada a jornada. */
    const chem = (S.preseason && S.preseason.chem) || 0;
    const cohesion = clamp(Math.round(100 - chaos * 85 - runLoad * 12 - geomPenalty + chem), 55, 100);
    const exec = cohesion >= 100 ? 1 : 0.70 + 0.30 * (cohesion - 55) / 45;
    let atkPos = 0, atkNeg = 0, conBen = 0, conCost = 0;
    [
      av.line * 0.017,
      av.compact * 0.010,
      widthFocus,
      attackRuns * 0.110,
      pressing * 0.018,
      -defenseRuns * 0.018,
      -marking * 0.025,
      -chaos * 0.050
    ].forEach(v => { if (v > 0) atkPos += v; else atkNeg += v; });
    teamAtk.forEach(v => { if (v > 0) atkPos += v; else atkNeg += v; });
    /* El beneficio de los patrones es siempre positivo y entra aquí — así
       exec lo erosiona exactamente como al resto de lo prometido y erosAtk
       recoge la parte que la ejecución no convierte (las rupturas narradas
       la cobran con la frecuencia contrafactual de siempre). */
    if (patternAtk > 0) atkPos += patternAtk;
    [
      av.line * 0.018,
      av.compact * 0.015,
      av.width * 0.006,
      attackRuns * 0.032,
      -defenseRuns * 0.085,
      -pressing * 0.065,
      -marking * 0.060,
      chaos * 0.045
    ].forEach(v => { if (v < 0) conBen += v; else conCost += v; });
    teamCon.forEach(v => { if (v < 0) conBen += v; else conCost += v; });
    /* Los canales de influencia son las contribuciones positivas que la
       crónica narra: se escalan por el mismo exec para que sigan siendo la
       contribución EFECTIVA al multiplicador (el sorteo ponderado es
       invariante de escala, así que la mezcla de canales no cambia — es
       honestidad de superficie, no de comportamiento). */
    Object.keys(attackChannels).forEach(k => { attackChannels[k] *= exec; });
    Object.keys(defenseChannels).forEach(k => { defenseChannels[k] *= exec; });
    const erosAtk = atkPos * (1 - exec);
    const erosDef = -conBen * (1 - exec);
    let atkMul = 1 + atkPos * exec + atkNeg;
    let concedeMul = 1 + conBen * exec + conCost;

    atkMul = clamp(atkMul, 0.86, 1.15);
    concedeMul = clamp(concedeMul, 0.84, 1.18);
    const wear = clamp(runLoad * 0.75 + pressLoad * 0.75 + markLoad * 0.45 + Math.max(0, av.line) * 0.12 + wearTeam, 0, 1.3);
    /* Metadato INFORMATIVO del slice 3: multiplicador medio de desgaste por
       rol del once — visibilidad sin amplificación, no entra en ningún
       multiplicador (la distribución individual ocurre en afterMatch). */
    const xr = proXiRoles();
    const roleWearMul = xr.length ? xr.reduce((s, x) => s + x.mul, 0) / xr.length : 1;
    return {
      atkMul, concedeMul, wear, cohesion,
      attackRuns, defenseRuns, pressing, marking, chaos, runLoad,
      pressBlock, geomPenalty,
      configured: {
        attack: Object.keys(av.runs.attack || {}).length,
        defense: Object.keys(av.runs.defense || {}).length
      },
      roleWearMul,
      exec, erosAtk, erosDef,
      /* Observabilidad Fase 2-3 (SEGUNDO-ENTRENADOR §03.11): qué aportaron
         los ajustes de equipo y las instrucciones individuales, y cuántos
         roles se desviaron de su naturaleza. */
      instr: {
        atk: Math.round(instrAtkTerm * 10000) / 10000,
        def: Math.round(instrDefTerm * 10000) / 10000,
        rolesChanged,
        patterns: patternList.length,
        patternAtk: Math.round(patternAtk * 10000) / 10000,
        teamFx: { tempo: team.tempo, pressInt: team.pressInt, build: team.build, marking: team.marking, block: team.block, transition: team.transition }
      },
      _influence: { attackChannels, defenseChannels, attackActors, defenseActors, patterns: patternList }
    };
  }

  /* ---------- trasplante 3c slice 3: roles y afinidad en el partido real ----------
     Diseño completo en docs/TACTICA-TRASPLANTE-3C.md §8 — leerlo antes de
     tocar esto. Los escalares del informe NO se tocan: los roles entran por
     dos canales NUEVOS acotados y medidos, nunca por la agregación medida:
       1. desgaste individual en afterMatch — el staminaDrain del rol efectivo
          modula SOLO el componente táctico del coste de forma (nunca el base
          fisiológico), con referencia fija 0.9 absoluta (sin normalización
          suma-cero: un equipo de corredores paga más de verdad, como en la
          página original);
       2. afinidad posicional en userStrength — jugar fuera de zona descuenta
          la media efectiva del jugador con la curva verbatim de la página.
     Catálogo portado de public/tacpro.html (el original del usuario) — los
     mismos 14 roles con el mismo staminaDrain. */
  const ROLE_DRAIN = {
    POR: 0.18, LIB: 0.30, MAR: 0.62, SAL: 0.68, CAR: 1.25, PIV: 0.85, TOD: 1.32,
    ORG: 0.78, EXA: 1.05, EXI: 1.00, ENG: 0.85, OBJ: 0.72, CAZ: 0.88, F9: 0.94
  };
  /* Comportamiento táctico por rol (Fase 3, SEGUNDO-ENTRENADOR §04/§08):
     cada rol declara su vocación ofensiva (a) y defensiva (d) en una
     escala −1..+1. El motor solo cobra la DESVIACIÓN respecto al rol que
     el jugador jugaría por naturaleza (inferRole): elegir el rol que ya
     le sale no regala nada — y forzar uno contrario erosiona cohesión.
     El drenaje físico del rol sigue en ROLE_DRAIN; esto es el efecto
     posicional, no el físico. */
  const ROLE_FX = {
    POR: { a: 0, d: 0 }, LIB: { a: 0.05, d: 0.15 },
    MAR: { a: -0.10, d: 0.60 }, SAL: { a: 0.15, d: 0.40 },
    CAR: { a: 0.45, d: -0.10 }, PIV: { a: -0.15, d: 0.70 },
    TOD: { a: 0.35, d: 0.35 }, ORG: { a: 0.55, d: 0 },
    EXA: { a: 0.60, d: -0.15 }, EXI: { a: 0.55, d: -0.10 },
    ENG: { a: 0.65, d: -0.25 }, OBJ: { a: 0.60, d: -0.10 },
    CAZ: { a: 0.60, d: -0.20 }, F9: { a: 0.50, d: -0.15 }
  };
  /* Referencia fija del multiplicador: centro práctico del catálogo y drain
     neutro de reserva que tacsim ya usaba. Un once tipo promedia drain ≈ 0.89
     (mul medio ≈ 0.99) — la paridad agregada se conserva dentro del 1% sin
     normalizar nada (§8.3.2). */
  const ROLE_DRAIN_REF = 0.9;
  /* Profundidad canónica por demarcación gruesa en el horizontal de la página
     — la misma síntesis de zona natural que la siembra del puente (app.js),
     para que lo que el usuario ve en el badge sea lo que el motor cobra. */
  const ROLE_NATX = { POR: 0.06, DEF: 0.22, MED: 0.47, DEL: 0.78 };

  /* Inferencia determinista por demarcación + params reales — la misma función
     que tipaba el laboratorio tacsim, consolidada aquí en el paso 4 (el motor
     no puede depender de un módulo de UI y la página la consume por esta vía).
     sl es la
     casilla vertical del sistema {x anchura, y profundidad}: los extremos son
     los jugadores de banda (x ≤24/≥76) y la profundidad separa pivote de
     mediapunta. Sin params cae a la lectura posicional simple vía med. */
  function inferRole(p, sl) {
    const prm = (p && p.params) || {};
    const med = (p && p.med) || 70;
    const g = k => Number(prm[k] ?? med);
    const wide = !!sl && (sl.x <= 24 || sl.x >= 76);
    const baseY = sl ? sl.y : 50;
    const pos = p && p.pos;
    if (pos === 'POR') return g('VE') >= 76 ? 'LIB' : 'POR';
    if (pos === 'DEF') {
      if (wide) return 'CAR';
      return g('PA') >= g('EN') + 4 ? 'SAL' : 'MAR';
    }
    if (pos === 'MED') {
      if (wide) return g('VE') >= g('AG') + 2 ? 'EXA' : 'EXI';
      if (baseY >= 54) {
        if (g('EN') >= g('PA') - 2) return 'PIV';
        return g('RE') >= 82 ? 'TOD' : 'PIV';
      }
      if (baseY <= 38 && g('PA') >= 78) return 'ENG';
      if (g('PA') >= 82) return 'ORG';
      return g('RE') >= 82 ? 'TOD' : 'ORG';
    }
    if (wide) return g('VE') >= g('AG') + 2 ? 'EXA' : 'EXI';
    if (g('PA') >= 82 && g('PA') >= g('TI')) return 'F9';
    return g('FE') >= g('TI') + 2 ? 'OBJ' : 'CAZ';
  }

  /* Rol efectivo: el elegido por el míster en la pizarra (pro.roles por id
     real) si es válido; si no, el inferido de sus params — que es como juega
     sin instrucción especial. La inferencia aplica también a saves sin pro:
     el rol natural es propiedad del jugador, no del dibujo. */
  function proRoleOf(p, sl) {
    const tc = S.tactics;
    const chosen = tc && tc.pro && tc.pro.roles && typeof tc.pro.roles === 'object' ? tc.pro.roles[p.id] : null;
    if (chosen && ROLE_DRAIN[chosen] != null) return chosen;
    return inferRole(p, sl);
  }

  /* Los roles del once con su drain y multiplicador de desgaste — superficie
     de consulta honesta (sondas y futura UI), sin efecto por sí misma. */
  function proXiRoles() {
    if (!S || !Array.isArray(S.xi)) return [];
    const slots = D.formations[S.formation] || [];
    const out = [];
    for (let i = 0; i < S.xi.length; i++) {
      const p = player(S.xi[i]);
      if (!p) continue;
      const role = proRoleOf(p, slots[i] || null);
      const drain = ROLE_DRAIN[role] != null ? ROLE_DRAIN[role] : ROLE_DRAIN_REF;
      out.push({ id: p.id, slot: i, role, drain, mul: drain / ROLE_DRAIN_REF });
    }
    return out;
  }

  /* Afinidad posicional del once según el dibujo del slot activo de pro —
     réplica exacta de getEffectiveRating de la página: distancia entre la
     zona natural (profundidad canónica de la demarcación + anchura real de
     la casilla del sistema) y la posición de ATAQUE dibujada. La fase de
     defensa NO se mide: el repliegue proporcional es construcción normal
     del fútbol y penalizarlo castigaría el juego correcto (§8.4). Sin pro
     no hay dibujo que medir — devuelve vacío y nadie paga nada. */
  function proXiAffinity() {
    const tc = S && S.tactics;
    const pro = tc && tc.pro;
    if (!pro || pro.v !== 1 || !Array.isArray(pro.slots) || pro.slots.length !== 3) return [];
    const k = clamp(Number(pro.activeSlot) || 0, 0, 2);
    const ps = pro.slots[k];
    if (!ps || !Array.isArray(ps.attackPos) || ps.attackPos.length < 11) return [];
    const slots = D.formations[S.formation] || [];
    const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
    const cy = v => Math.max(0.05, Math.min(0.95, v));
    const out = [];
    for (let i = 0; i < 11; i++) {
      const p = player(S.xi[i]);
      const sl = slots[i];
      const pos = ps.attackPos[i];
      if (!p || !sl || !pos || typeof pos.x !== 'number' || typeof pos.y !== 'number') continue;
      const h = v2h(sl.x, sl.y);
      const currentX = ROLE_NATX[p.pos] != null ? ROLE_NATX[p.pos] : h.x;
      const learning = S.positionTraining && S.positionTraining[p.id];
      const progress = learning ? clamp((Number(learning.pts) || 0) / 100, 0, 1) : 0;
      const fineTarget = learning && learning.fineTarget && POSITION_FINE[learning.targetFine];
      const targetX = learning && ROLE_NATX[learning.target];
      const nzX = fineTarget
        ? currentX * (1 - progress) + fineTarget.depth * progress
        : targetX == null ? currentX : currentX * (1 - progress) + targetX * progress;
      const nzY = fineTarget
        ? cy(h.y) * (1 - progress) + fineTarget.lane * progress
        : cy(h.y);
      const dist = Math.hypot(nzX - pos.x, nzY - pos.y);
      let penalty = 0, affinity = 'green';
      if (p.pos === 'POR') {
        if (pos.x > 0.16) { penalty = 35; affinity = 'red'; }
      } else {
        if (pos.x < 0.10) { penalty = 30; affinity = 'red'; }
        else if (dist > 0.35) { penalty = Math.min(18, Math.round((dist - 0.35) * 45)); affinity = 'red'; }
        else if (dist > 0.20) { penalty = Math.round((dist - 0.20) * 25); affinity = 'yellow'; }
      }
      out.push({ id: p.id, slot: i, dist: Math.round(dist * 1000) / 1000, penalty, affinity });
    }
    return out;
  }

  /* ---------- eliminatorias ---------- */
  function drawOpponent(comp, round) {
    const r = C[comp].rounds[round];
    const used = new Set(Object.values(S.cups[comp].ties).map(t => t.opp));
    let pool;
    if (comp === 'uefa' || comp === 'ucl') pool = D.uefaTeams.filter(t => (t.euro || 'uefa') === comp && t.tier === r.tier);
    else pool = r.pool === 'segunda' ? D.segundaTeams : D.teams.filter(t => t.id !== U);
    pool = pool.filter(t => !used.has(t.id));
    if (!pool.length) pool = (comp === 'uefa' || comp === 'ucl') ? D.uefaTeams.filter(t => (t.euro || 'uefa') === comp) : D.teams.filter(t => t.id !== U);
    if (!pool.length && (comp === 'uefa' || comp === 'ucl')) pool = D.uefaTeams;
    return pick(pool).id;
  }

  /* Devuelve la eliminatoria (sorteándola si hace falta) o null si ya estás eliminado. */
  function tieFor(comp, round) {
    const cup = S.cups[comp];
    if (!cup) return null;
    if (cup.ties[round]) return cup.ties[round];
    if (!cup.alive) return null;
    const prev = cup.ties[round - 1];
    if (round > 0 && (!prev || prev.winner !== U)) return null;
    const opp = drawOpponent(comp, round);
    const r = C[comp].rounds[round];
    // A partido único ante un Segunda se juega en su campo; a doble partido se sortea quién empieza en casa.
    const homeFirst = r.weeks.length === 1 ? !(r.pool === 'segunda') : Math.random() < 0.5;
    cup.ties[round] = { opp, homeFirst, legs: [], winner: null, pens: null };
    return cup.ties[round];
  }

  /* ---------- partidos de cada evento ---------- */
  function fixtureAt(i) {
    const e = EVENTS[clamp(i, 0, EVENTS.length - 1)];
    if (e.comp === 'liga') {
      const m = SCHEDULE[e.round].find(x => x.h === U || x.a === U);
      return { ...m, comp: 'liga', label: `Jornada ${e.round + 1}`, round: e.round, venue: TEAM[m.h].stadium, neutral: false, event: e };
    }
    const tie = tieFor(e.comp, e.round);
    if (!tie) return null;
    const r = C[e.comp].rounds[e.round];
    let h, a, neutral = false, venue;
    if (r.final) { h = U; a = tie.opp; neutral = true; venue = C[e.comp].finalVenue; }
    else {
      const userHome = e.leg === 0 ? tie.homeFirst : !tie.homeFirst;
      h = userHome ? U : tie.opp;
      a = userHome ? tie.opp : U;
      venue = TEAM[h].stadium;
    }
    const legTxt = e.legs > 1 ? (e.leg === 0 ? ' · ida' : ' · vuelta') : '';
    return { h, a, comp: e.comp, label: `${r.name}${legTxt}`, roundName: r.name, leg: e.leg, legs: e.legs, venue, neutral, event: e };
  }

  /* Un evento de copa se puede jugar si sigues vivo y la eliminatoria anterior está resuelta. */
  function playable(i) {
    const e = EVENTS[i];
    if (!e) return false;
    if (e.comp === 'liga') return true;
    const cup = S.cups[e.comp];
    if (!cup || !cup.alive) return false;
    if (e.round === 0) return true;
    const prev = cup.ties[e.round - 1];
    return !!prev && prev.winner === U;
  }

  const nextPlayable = from => { let i = from; while (i < EVENTS.length && !playable(i)) i++; return i; };

  /* Eventos que tiene sentido mostrar (Liga siempre; copa mientras siga viva o si ya se jugó). */
  const visible = i => !!EVENTS[i] && (EVENTS[i].comp === 'liga' || !!S.played[i] || playable(i) || (S.cups[EVENTS[i].comp].alive && i >= S.ev));

  /* ---------- simulación ---------- */
  /* Opciones de la pantalla de personalización (si no existe, valores por defecto). */
  const mgr = (k, def) => { const v = window.PCF.mgr && PCF.mgr.get(k); return v == null ? def : v; };
  const autoXI = () => { if (mgr('autoLineup', false)) autoPick(); else repairXI(); };
  function bestTicket() {
    let best = S.ticket, top = -1;
    for (let p = 1500; p <= 9000; p += 250) { const g = gateEstimate(p); if (g.income > top) { top = g.income; best = p; } }
    return best;
  }

  function userStrength() {
    const xi = S.xi.map(player).filter(Boolean);
    if (!xi.length) return 60;
    const avg = k => xi.reduce((s, p) => s + p[k], 0) / xi.length;
    const injuredInXI = xi.filter(p => p.injured).length;
    /* Afinidad posicional (trasplante 3c slice 3): la media efectiva descuenta
       la penalización por jugar fuera de zona según el dibujo de la pizarra —
       es una merma de rendimiento PERSONAL y entra por la fuerza base, nunca
       por el informe táctico (ortogonal a atkMul/concedeMul, diseño §8.4).
       Con penalty 0 en todo el once —el dibujo sembrado y cualquier dibujo
       razonable— el cálculo es exactamente el de antes. */
    const affPen = {};
    proXiAffinity().forEach(a => { if (a.penalty) affPen[a.id] = a.penalty; });
    const medAvg = xi.reduce((s, p) => s + p.med - (affPen[p.id] || 0), 0) / xi.length;
    return medAvg - 4
      + (avg('form') - 92) * 0.25
      + (avg('moral') - 88) * 0.12
      /* F2-4 — el ambiente del vestuario modula la forma base (regla 4):
         la moral agregada de TODO el grupo ponderada por los capitanes,
         un término propio y pequeño que no toca el canal del once. */
      + (lockerMood() - 88) * (VCFG().moodW ?? 0.08)
      + (level('segundo') - 3) * 0.6
      + S.tactics.pressure * 0.35
      - (11 - xi.length + injuredInXI) * 3
      + (5 - mgr('difficulty', 5)) * 0.7; // dificultad de PERSONALIZACIÓN DEL MANAGER
  }

  const strength = id => (id === U ? userStrength() : TEAM[id].strength) + rand(-2, 2);

  /* Núcleo del sorteo (F-22): frac es la fracción de partido que se
     simula y strH/strA las fuerzas ya fijadas — el partido abierto lo
     llama por tramos con fuerzas re-muestreadas del estado vivo (así
     una sustitución o un cambio de plan pesa en el tramo restante). */
  function simCore(h, a, neutral, frac, strH, strA, score = null) {
    /* El césped castigado se nota en casa (factory F-14, spec estadio
       regla 2): penalización leve de fuerza solo cuando el usuario es
       local — la superficie a medida del encargado la mitiga. */
    const penCasa = (h === U && !neutral) ? pitchPenalty() : 0;
    const r = (strH - penCasa) / strA;
    const homeAdv = neutral ? 1 : 1.1;
    const lh = 1.3 * Math.pow(r, 3) * homeAdv;
    const la = 1.2 * Math.pow(1 / r, 3) * (neutral ? 1 : 0.92);
    /* La táctica multiplica de verdad la esperanza de goles: atkMul sobre
       los nuestros y concedeMul sobre los del rival. Los factores de
       mentalidad/estilo murieron con el modelo viejo en el paso 4 (§9.6) —
       la geometría de la pizarra expresa esa intención sin doble canal. */
    if (h === U || a === U) {
      const tr = tacticalReport();
      const userHome = h === U;
      const userBase = userHome ? lh : la;
      const rivalBase = userHome ? la : lh;
      const sample = scoreAwarePoisson({
        base: lh,
        real: lh * (userHome ? tr.atkMul : tr.concedeMul)
      }, {
        base: la,
        real: la * (userHome ? tr.concedeMul : tr.atkMul)
      }, frac, score);
      const userReal = clamp(userBase * tr.atkMul, 0.15, 4) * frac;
      const rivalReal = clamp(rivalBase * tr.concedeMul, 0.15, 4) * frac;
      const userBaseL = clamp(userBase, 0.15, 4) * frac;
      const rivalBaseL = clamp(rivalBase, 0.15, 4) * frac;
      const defenseStops = userHome ? sample.stopsA : sample.stopsH;
      /* Rupturas por falta de cohesión (diseño TACTICA-COHESION §2.4): las
         jugadas pautadas que el dibujo prometía y la ejecución no convierte,
         con la frecuencia contrafactual exacta — el lambda erosionado. Sin
         erosión no hay teatro: el neutro y el coherente no inventan nada. */
      const breakdowns = tr.erosAtk > 1e-9 ? poisson(userBaseL * tr.erosAtk) : 0;
      return {
        h, a,
        hg: sample.hg,
        ag: sample.ag,
        tactical: {
          report: tr,
          attackExtra: userHome ? sample.extraH : sample.extraA,
          defenseStops,
          breakdowns,
          attackLambda: [userBaseL, userReal],
          defenseLambda: [rivalBaseL, rivalReal]
        }
      };
    }
    const sample = scoreAwarePoisson({ base: lh, real: lh }, { base: la, real: la }, frac, score);
    return { h, a, hg: sample.hg, ag: sample.ag };
  }

  function simMatch(h, a, neutral = false) {
    return simCore(h, a, neutral, 1, strength(h), strength(a));
  }

  const pushForm = (row, r) => { row.last.push(r); if (row.last.length > 5) row.last.shift(); };

  function applyResult(m) {
    const H = S.table[m.h], A = S.table[m.a];
    H.pj++; A.pj++;
    H.gf += m.hg; H.gc += m.ag; A.gf += m.ag; A.gc += m.hg;
    if (m.hg > m.ag) { H.pg++; A.pp++; H.pts += 3; pushForm(H, 'V'); pushForm(A, 'D'); }
    else if (m.hg < m.ag) { A.pg++; H.pp++; A.pts += 3; pushForm(A, 'V'); pushForm(H, 'D'); }
    else { H.pe++; A.pe++; H.pts++; A.pts++; pushForm(H, 'E'); pushForm(A, 'E'); }
  }

  function standings() {
    return D.teams
      .map(t => ({ team: t, ...S.table[t.id] }))
      .sort((x, y) => y.pts - x.pts
        || (y.gf - y.gc) - (x.gf - x.gc)
        || y.gf - x.gf
        || x.team.name.localeCompare(y.team.name));
  }

  /* PV-02 — la clasificación «a fecha de» una jornada: el selector
     ◀ n ▶ del calco PCF5 deja ver la tabla como quedó tras cada
     jornada. Rejuega los resultados ya disputados sobre una tabla
     virgen con la misma regla de desempate que standings(). j = nº de
     jornadas incluidas (j >= S.results.length ≡ standings()). */
  function standingsAt(j) {
    const acc = {};
    D.teams.forEach(t => { acc[t.id] = { pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, pts: 0, last: [] }; });
    (S.results || []).slice(0, Math.max(0, j)).forEach(ronda => (ronda || []).forEach(m => {
      const H = acc[m.h], A = acc[m.a];
      if (m.hg == null || !H || !A) return;
      H.pj++; A.pj++;
      H.gf += m.hg; H.gc += m.ag; A.gf += m.ag; A.gc += m.hg;
      if (m.hg > m.ag) { H.pg++; A.pp++; H.pts += 3; pushForm(H, 'V'); pushForm(A, 'D'); }
      else if (m.hg < m.ag) { A.pg++; H.pp++; A.pts += 3; pushForm(A, 'V'); pushForm(H, 'D'); }
      else { H.pe++; A.pe++; H.pts++; A.pts++; pushForm(H, 'E'); pushForm(A, 'E'); }
    }));
    return D.teams
      .map(t => ({ team: t, ...acc[t.id] }))
      .sort((x, y) => y.pts - x.pts
        || (y.gf - y.gc) - (x.gf - x.gc)
        || y.gf - x.gf
        || x.team.name.localeCompare(y.team.name));
  }

  /* ---------- carreras Pichichi y Zamora ----------
     Atribución persistente de goles por jugador en TODOS los partidos de
     liga. Los rivales se alimentan del índice ligero derivado del pack en
     el arranque (D.leaguePlayers); el equipo del usuario usa su plantilla
     viva, así los fichajes marcan desde que llegan. */
  const rosterFor = id => {
    if (id === U) return S.squad.map(p => ({ s: p.short, pos: p.pos, med: p.med }));
    return (D.leaguePlayers && D.leaguePlayers[id]) || null;
  };

  /* Anotación única de un gol en la carrera Pichichi (clave equipo|corto).
     `j` es la jornada 0-based: alimenta `hist` para la gráfica de evolución
     de GOLEADORES (PV-18). Las entradas de saves anteriores no tienen
     `hist` y la pantalla las dibuja sin evolución — degradación honesta. */
  function noteGoal(teamId, p, j) {
    const k = teamId + '|' + p.s;
    const st = S.pstats[k] || (S.pstats[k] = { team: teamId, name: p.s, pos: p.pos, g: 0 });
    st.g++;
    if (j != null) {
      if (!Array.isArray(st.hist)) st.hist = [];
      st.hist[j] = (st.hist[j] || 0) + 1;
    }
    awardAcc(teamId, p.s, p.pos).g++;
  }

  function attributeGoals(teamId, n, j) {
    if (!n) return;
    const roster = rosterFor(teamId);
    if (!roster || !roster.length) return;
    const weight = { POR: 0.05, DEF: 1, MED: 3, DEL: 6 };
    const pool = [];
    roster.forEach(p => {
      const w = Math.max(1, Math.round((weight[p.pos] || 1) * (0.6 + p.med / 100) * 4));
      for (let i = 0; i < w; i++) pool.push(p);
    });
    for (let i = 0; i < n; i++) noteGoal(teamId, pool[randInt(0, pool.length - 1)], j);
  }

  /* El Zamora es del portero que REALMENTE juega: en el equipo del usuario,
     el del once (la rotación existe y un suplente con dos partidos no puede
     ganar — de ahí el mínimo de la regla); en los rivales, el titular. */
  function keeperOf(teamId) {
    if (teamId === U) {
      const xiPor = S.xi.map(player).filter(Boolean).find(p => p.pos === 'POR');
      if (xiPor) return { s: xiPor.short, med: xiPor.med };
    }
    const roster = rosterFor(teamId);
    if (!roster) return null;
    let best = null;
    roster.forEach(p => { if (p.pos === 'POR' && (!best || p.med > best.med)) best = p; });
    return best;
  }

  function attributeKeeper(teamId, gc) {
    const k = keeperOf(teamId);
    if (!k) return;
    const key = teamId + '|' + k.s;
    const st = S.kstats[key] || (S.kstats[key] = { team: teamId, name: k.s, pj: 0, gc: 0 });
    st.pj++;
    st.gc += gc;
  }

  function pichichi() {
    return Object.values(S.pstats || {})
      .sort((a, b) => b.g - a.g || a.name.localeCompare(b.name))
      .slice(0, 10);
  }

  /* La tabla completa de goleadores (PV-18): la pantalla GOLEADORES de
     PCF5 lista a todos los que han marcado, no solo el top-10 del
     Pichichi resumido. Cada fila lleva su clave `k` para el COMPARA. */
  function scorers() {
    return Object.entries(S.pstats || {})
      .map(([k, st]) => ({ k, ...st }))
      .sort((a, b) => b.g - a.g || a.name.localeCompare(b.name));
  }

  /* Zamora: mejor ratio gc/pj con MÍNIMO de partidos — regla del usuario:
     un portero que no juega no es Zamora aunque tenga 0-1 goles en contra.
     El mínimo escala con la temporada (60% de las jornadas, suelo 3). */
  function zamora() {
    const jornadas = (S.results || []).length;
    const minPj = Math.max(3, Math.ceil(jornadas * 0.6));
    return {
      minPj,
      lista: Object.values(S.kstats || {})
        .map(k => ({ ...k, ratio: k.gc / k.pj }))
        .filter(k => k.pj >= minPj)
        .sort((a, b) => a.ratio - b.ratio || b.pj - a.pj)
        .slice(0, 10)
    };
  }

  const positionOf = id => standings().findIndex(r => r.team.id === id) + 1;

  /* ---------- premios del mes y del año (factory F-15, spec
     premios-ceremonias) ----------
     El cómputo vive de los mismos hechos que el resto del motor: los
     goles son los del Pichichi real (noteGoal), las notas las que la
     prensa publicó en recordMatchStats y los puntos los de la tabla —
     nada se sortea para el galardón. La opción `awards` del setup
     gobierna la publicación, no la memoria: el acumulador corre igual
     por si el usuario la enciende a mitad de temporada. Los pesos viven
     en STAFFDEF.AWARDS — configurables como toda la línea de staff. */
  const AWCFG = () => (window.STAFFDEF && STAFFDEF.AWARDS) || {
    monthLen: 4, gW: 3, wW: 1, pressW: 0.5, mgrOverW: 1,
    expTop: 2.4, expBot: 0.7, yearGW: 2, yearPosW: 0.5, pressAvgW: 0.9, medW: 0.1
  };
  const awardsOn = () => !!mgr('awards', true);
  function awards() {
    if (!S.awards || typeof S.awards !== 'object') S.awards = { monthly: [], acc: {}, yearly: null };
    if (!Array.isArray(S.awards.monthly)) S.awards.monthly = [];
    if (!S.awards.acc || typeof S.awards.acc !== 'object') S.awards.acc = {};
    if (typeof S.awards.yearly === 'undefined') S.awards.yearly = null;
    return S.awards;
  }
  function awardAcc(teamId, name, pos) {
    const k = teamId + '|' + name;
    const a = awards().acc;
    return a[k] || (a[k] = { team: teamId, name, pos: pos || 'MED', g: 0, pn: 0, ps: 0 });
  }
  /* Puntos y victorias de un equipo en la ventana de jornadas [r0, r1]
     (índices de S.results — solo Liga: las copas no puntúan). */
  function awardWindowPts(teamId, r0, r1) {
    let pj = 0, pts = 0, pg = 0;
    for (let r = Math.max(0, r0); r <= r1 && r < S.results.length; r++) {
      (S.results[r] || []).forEach(m => {
        if (m.h !== teamId && m.a !== teamId) return;
        pj++;
        const gf = m.h === teamId ? m.hg : m.ag, gc = m.h === teamId ? m.ag : m.hg;
        if (gf > gc) { pts += 3; pg++; } else if (gf === gc) pts++;
      });
    }
    return { pj, pts, pg };
  }
  /* Expectativa de puntos por partido según la fuerza de la plantilla:
     el favorito debe ganar casi todo, el colista casi nada — el premio
     premia también al banquillo que sobrerinde (regla 1 de la spec). */
  function awardExpPpg(teamId) {
    const cfg = AWCFG();
    const ord = [...D.teams].sort((a, b) => (b.strength || 0) - (a.strength || 0));
    const n = ord.length;
    const rank = Math.max(0, ord.findIndex(t => t.id === teamId));
    return cfg.expTop - rank / Math.max(1, n - 1) * (cfg.expTop - cfg.expBot);
  }
  const awardMed = (teamId, name) => {
    const roster = rosterFor(teamId) || [];
    const p = roster.find(q => q.s === name);
    return p ? p.med : 60;
  };
  /* Clasificación del tramo: cada entrada del acumulador con sus
     victorias de equipo y su nota media de prensa (solo el usuario la
     tiene — el componente vale 0 para los rivales). */
  function awardRace(r0, r1) {
    const cfg = AWCFG();
    return Object.values(awards().acc).map(a => {
      const w = awardWindowPts(a.team, r0, r1);
      return { ...a, w: w.pg, score: a.g * cfg.gW + w.pg * cfg.wW + (a.pn ? (a.ps / a.pn) * cfg.pressW : 0) };
    }).filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score || awardMed(b.team, b.name) - awardMed(a.team, a.name) || a.name.localeCompare(b.name));
  }
  function awardManagerRace(r0, r1) {
    const cfg = AWCFG();
    return D.teams.map(t => {
      const w = awardWindowPts(t.id, r0, r1);
      const ppg = w.pj ? w.pts / w.pj : 0;
      const over = Math.max(0, ppg - awardExpPpg(t.id));
      return { id: t.id, pj: w.pj, pts: w.pts, ppg, score: ppg + over * cfg.mgrOverW };
    }).filter(x => x.pj > 0)
      .sort((a, b) => b.score - a.score || b.ppg - a.ppg || a.id.localeCompare(b.id));
  }
  /* Quién firma el banquillo: el usuario pone su nombre; los rivales el
     entrenador real del pack; sin dato, el banquillo anónimo. */
  const awardManagerName = id => id === U
    ? (D.userManager || 'el mánager')
    : ((TEAM[id] && TEAM[id].coach) || 'el banquillo');
  /* El tick de liga: corre al cerrarse cada jornada, cuando el partido
     del usuario ya anotó sus goles y sus notas (playNext). Una jornada
     antes del cierre del tramo el asistente medio→alto anticipa al
     líder en su panel (tabla «rol, nivel, efecto» de la spec: la
     única superficie de staff del sistema). */
  function awardLigaWeek(e) {
    if (!awardsOn()) return;
    const cfg = AWCFG();
    const aw = awards();
    const lastLiga = e.round === ROUNDS - 1;
    /* El mes se deriva de la jornada, no del contador de publicados:
       un tramo saltado (opción apagada) no descuadra la numeración. */
    const month = Math.floor(e.round / cfg.monthLen) + 1;
    const r0 = (month - 1) * cfg.monthLen;
    const cierra = ((e.round + 1) % cfg.monthLen) === 0 || lastLiga;
    if (!cierra) {
      const restan = cfg.monthLen - ((e.round + 1) % cfg.monthLen);
      if (restan === 1 && feedLevel('asistente') !== 'vac' && feedLevel('asistente') !== 'low') {
        const lid = awardRace(r0, e.round)[0];
        if (lid && lid.team === U) {
          feed('asistente', 'El premio del mes está al caer: {p} lleva la mejor puntuación del tramo.',
            { p: lid.name }, 'info', { open: 'clasificacion' }, 'premio:' + month);
        } else if (lid) {
          feed('asistente', 'El premio del mes está al caer: {p} ({team}) lleva la mejor puntuación del tramo.',
            { p: lid.name, team: TEAM[lid.team] ? TEAM[lid.team].name : '' }, 'info', { open: 'clasificacion' }, 'premio:' + month);
        }
      }
      return;
    }
    const race = awardRace(r0, e.round);
    const win = race[0] || null;
    const mgrRace = awardManagerRace(r0, e.round);
    const mw = mgrRace[0] || null;
    aw.monthly.push({
      month, j0: r0 + 1, j1: e.round + 1,
      playerKey: win ? win.team + '|' + win.name : '',
      playerName: win ? win.name : '',
      playerTeam: win ? win.team : '',
      playerG: win ? win.g : 0, playerW: win ? win.w : 0,
      managerClub: mw ? mw.id : '',
      managerName: mw ? awardManagerName(mw.id) : ''
    });
    if (win) {
      const tm = TEAM[win.team];
      addNews('Jugador del mes {m}: {p} ({team}) — {g} goles y {w} victorias en el tramo.',
        { m: month, p: win.name, team: tm ? tm.name : win.team, g: win.g, w: win.w }, 'Premios');
    }
    if (mw) {
      const tm = TEAM[mw.id];
      addNews('Mánager del mes {m}: {m2} ({team}).',
        { m: month, m2: awardManagerName(mw.id), team: tm ? tm.name : mw.id }, 'Premios');
    }
    aw.acc = {};
    if (lastLiga) awardYear();
  }
  /* El palmarés anual al cierre de la liga (regla 2): jugador del año,
     XI ideal y mánager del año. Se computa en la última jornada y — por
     saves que cruzaron el cierre antes de la feature — de forma perezosa
     en awardsYearly(). Idempotente: una vez escrito no se rehace. */
  function awardYear() {
    const aw = awards();
    if (aw.yearly) return aw.yearly;
    const cfg = AWCFG();
    const st = standings();
    const N = st.length;
    const posOf = id => st.findIndex(r => r.team.id === id) + 1;
    /* Candidatos: el índice ligero de la liga entera más la plantilla
       del usuario — esta última con su lectura real de prensa en vez
       del proxy de media del rival (la misma honestidad del mes). */
    const cand = [];
    D.teams.forEach(t => {
      if (t.id === U) return;
      (rosterFor(t.id) || []).forEach(p => {
        const g = (S.pstats[t.id + '|' + p.s] || {}).g || 0;
        cand.push({ key: t.id + '|' + p.s, name: p.s, team: t.id, pos: p.pos, g, q: p.med * cfg.medW });
      });
    });
    S.squad.forEach(p => {
      const rg = S.ratings && S.ratings[p.id];
      const g = (S.pstats[U + '|' + p.short] || {}).g || 0;
      const nota = rg && rg.n ? rg.sum / rg.n : 0;
      cand.push({ key: U + '|' + p.short, name: p.short, team: U, pos: p.pos, g, q: nota * cfg.pressAvgW, pid: p.id });
    });
    cand.forEach(c => { c.sc = c.g * cfg.yearGW + (N + 1 - posOf(c.team)) * cfg.yearPosW + c.q; });
    const byScore = (a, b) => b.sc - a.sc || b.g - a.g || a.name.localeCompare(b.name);
    const best = cand.slice().sort(byScore)[0] || null;
    /* XI ideal 4-4-2: el portero es el Zamora del año si hay ganador;
       el resto por la puntuación de temporada. */
    const used = new Set();
    const xi = [];
    const zam = zamora().lista[0];
    if (zam) { xi.push({ name: zam.name, team: zam.team, pos: 'POR' }); used.add(zam.team + '|' + zam.name); }
    const pickN = (pos, n) => cand.filter(c => c.pos === pos && !used.has(c.key))
      .sort(byScore).slice(0, n);
    pickN('DEF', 4).concat(pickN('MED', 4), pickN('DEL', 2)).forEach(c => { xi.push({ name: c.name, team: c.team, pos: c.pos }); used.add(c.key); });
    const mw = awardManagerRace(0, ROUNDS - 1)[0] || null;
    aw.yearly = {
      player: best ? { key: best.key, name: best.name, team: best.team } : null,
      xi,
      manager: mw ? { team: mw.id, name: awardManagerName(mw.id) } : null
    };
    if (best) {
      const tm = TEAM[best.team];
      addNews('{p} ({team}) es el jugador del año de la {liga}.',
        { p: best.name, team: tm ? tm.name : best.team, liga: '@@' + (D.leagueName || 'Liga') }, 'Premios');
    }
    if (mw) {
      const tm = TEAM[mw.id];
      addNews('Mánager del año: {m} ({team}).',
        { m: awardManagerName(mw.id), team: tm ? tm.name : mw.id }, 'Premios');
    }
    return aw.yearly;
  }
  /* El palmarés del año, computado perezoso: un save que cruzó el
     cierre antes de la feature obtiene su ceremonia al pedirla — el
     cómputo es determinista sobre los hechos guardados. */
  function awardsYearly() {
    if (!awardsOn()) return null;
    if (!awards().yearly && S.results.length >= ROUNDS) awardYear();
    return awards().yearly;
  }
  const awardsMonthly = () => (awardsOn() ? awards().monthly : []);
  /* Premios de temporada de un jugador del usuario (ficha, regla 4):
     lista de {name, n} con los galardones del año en curso. */
  function awardPlayerHonours(p) {
    const out = [];
    const aw = awards();
    const key = U + '|' + p.short;
    const m = aw.monthly.filter(x => x.playerKey === key).length;
    if (m) out.push({ name: 'Jugador del mes', n: m });
    const y = aw.yearly || (awardsOn() && S.results.length >= ROUNDS ? awardYear() : null);
    if (y && y.player && y.player.key === key) out.push({ name: 'Jugador del año', n: 1 });
    if (y && y.xi.some(x => x.team === U && x.name === p.short)) out.push({ name: 'XI ideal de la temporada', n: 1 });
    return out;
  }
  /* Palmarés del club esta temporada (cierre, regla 4): los galardones
     que vuelan a la carrera con el contador agregado por tipo. */
  function awardUserHonours() {
    const out = [];
    if (!awardsOn()) return out;
    const aw = awards();
    const mP = aw.monthly.filter(x => x.playerTeam === U).length;
    const mM = aw.monthly.filter(x => x.managerClub === U).length;
    if (mP) out.push({ name: 'Jugador del mes', n: mP });
    if (mM) out.push({ name: 'Mánager del mes', n: mM });
    const y = awardsYearly();
    if (y) {
      if (y.player && y.player.team === U) out.push({ name: 'Jugador del año', n: 1 });
      if (y.manager && y.manager.team === U) out.push({ name: 'Mánager del año', n: 1 });
      const nXI = (y.xi || []).filter(x => x.team === U).length;
      if (nXI) out.push({ name: 'XI ideal de la temporada', n: nXI });
    }
    return out;
  }

  /* ---------- escena de campeón (factory F-16, spec premios-ceremonias
     regla 3) ----------
     El título es un hecho del estado: `S.titles` lo registra en el
     momento de ganarse (alirón matemático o cierre en liga, final en
     copa) con el contexto que la escena narra. La opción `champion` del
     setup gobierna la pantalla — el palmarés de la carrera y la noticia
     se escriben igual. */
  const championOn = () => !!mgr('champion', true);
  function champTitles() {
    if (!Array.isArray(S.titles)) S.titles = [];
    return S.titles;
  }
  /* El título entra también en el palmarés vivo de la carrera: la Copa
     ganada en abril ya es museo en mayo — closeSeason lo deduplica al
     cruzar el verano. Primera temporada sin career: el cierre lo escribe
     como siempre. */
  function champPalmares(t) {
    if (!S.career || !Array.isArray(S.career.palmares)) return;
    const entry = { season: D.season, comp: t.palmComp || t.comp, name: t.name, club: U };
    if (!S.career.palmares.some(p => p.season === entry.season && p.comp === entry.comp && p.name === entry.name))
      S.career.palmares.push(entry);
  }
  function champRecord(t) {
    const arr = champTitles();
    if (arr.some(x => x.comp === t.comp)) return null; // una vez por competición
    t.seen = false;
    arr.push(t);
    champPalmares(t);
    /* F2-6: el título pesa en la carrera de cada jugador del club — es
       uno de los méritos que le abren el panteón al retirarse. */
    {
      const rc = records();
      S.squad.forEach(p => {
        const k = recKeyOf(p);
        const tt = rc.tot[k] || (rc.tot[k] = { name: p.name, pj: 0, g: 0, titles: 0 });
        tt.name = p.name;
        tt.titles = (tt.titles || 0) + 1;
      });
    }
    /* F2-3: el título es logro de toda la estructura — experiencia por
       hacer con constancia en la carrera de cada profesional (regla 1). */
    if (S.staff2) Object.keys(S.staff2).forEach(r => {
      careerXP(S.staff2[r], CARCFG().expTitle || 3, { k: 'titulo', params: { comp: '@@' + (t.name || '') } });
    });
    return t;
  }
  /* La liga se gana cuando la tabla ya no puede darte alcance — el
     líder es el usuario y la renta supera los puntos en juego — o
     sencillamente al cierre si la cabeza es tuya. Corre tras cada
     jornada de liga, con el partido del usuario ya contado. */
  function champLigaCheck(e) {
    const rows = standings();
    const lead = rows[0];
    if (!lead || lead.team.id !== U) return;
    const restan = ROUNDS - e.round - 1;
    const sure = restan === 0 || !rows[1] || lead.pts > rows[1].pts + 3 * restan;
    if (!sure) return;
    const tit = champRecord({
      comp: 'liga', palmComp: (Number(D.div) || 1) === 2 ? 'liga2' : 'liga',
      name: D.leagueName || 'Liga', pts: lead.pts, round: e.round + 1, restan,
      runnerUp: rows[1] ? rows[1].team.id : null
    });
    if (tit) addNews(restan > 0
      ? '¡Alirón! El {u} se proclama campeón de la {comp} a {n} jornadas del final.'
      : '¡El {u} se proclama campeón de la {comp}!',
      { u: TEAM[U].name, comp: '@@' + tit.name, n: restan }, 'Club');
  }
  /* Lista de títulos para la vista (copia superficial — el estado es la
     verdad y la escena solo lee). */
  const championTitles = () => champTitles().map(t => ({ ...t }));
  /* Siguiente título sin ceremonia; null con la opción apagada — la
     celebración es preferencia del usuario, el título no. */
  const championPending = () => (championOn() ? (champTitles().find(t => !t.seen) || null) : null);
  function championSeen(comp) {
    const t = champTitles().find(x => x.comp === comp);
    if (t) t.seen = true;
  }

  /* ---------- convocatorias internacionales (factory F-17, spec
     internacionales) ----------
     Las fechas FIFA caen sobre jornadas de liga: en la semana previa los
     internacionales del club se marchan con su selección (estado vivo
     `p.intlAway`, no un registro paralelo) y se pierden la jornada del
     parón — y cualquier partido de copa que caiga entre medias. A la
     vuelta llegan fundidos (form −formHit), con la probabilidad pequeña
     del virus FIFA (lesión leve/moderada) y moral + por el orgullo de la
     llamada. La convocatoria la decide la evidencia real `nt` del pack
     (cap senior en los últimos capsRecent años o etapa viva); cuando el
     pack no trae internacionalidades, el filtro es reputación: media
     alta y nacionalidad potente. El estado S.intl guarda solo hechos:
     las ventanas consumidas con su lista (windows), las semanas de
     recuperación acelerada pendientes (recover) y quiénes vistieron la
     camiseta nacional esta temporada (capped — el atractivo comercial
     lo deriva de ahí). La lista de ventanas se deriva del calendario,
     nunca se guarda. La opción `callUps` gobierna el mecanismo entero:
     apagada no hay aviso, ni viaje, ni virus; encendida a mitad de
     temporada el próximo parón ya opera. */
  const INTLCFG = () => (window.STAFFDEF && STAFFDEF.INTL) || {
    windows: [[9, 2], [10, 7], [11, 11], [3, 24]],
    medMin: 79, capsRecent: 2,
    formHit: [6, 10], moralUp: 3,
    virusPct: 0.12, virusMedFx: { top: 0.5, mid: 0.75, low: 1, vac: 1 }, virusTopCap: 2,
    recoverWeeks: 2, recoverBonus: { top: 3, mid: 2, low: 1, vac: 0 },
    appealEach: 0.5, appealCap: 3,
  };
  const intlOn = () => !!mgr('callUps', true);

  /* ---------- configuración del partido (factory F-39, spec
     partido-interactivo PI-1) ----------
     Modo por defecto, velocidad, comentarios y redefinición de teclas
     del modo interactivo. Estado de verdad en el save (S.mcfg): la
     preferencia no es derivable y pertenece a la carrera — las opciones
     del navegador (SET) son otra capa. Las nueve acciones y los defectos
     (cursores + Z/X/C/Espacio/P) son los de la spec; matchCfgKey devuelve
     el conflicto para que la UI lo avise sin pisar el enlace vigente. */
  const MCFG_MODES = ['quick', 'cronica', 'viz', 'interactive'];
  const MCFG_SPEEDS = [1, 2, 4];
  const MCFG_ACTIONS = ['up', 'down', 'left', 'right', 'pass', 'shoot', 'sprint', 'change', 'pause'];
  const MCFG_DEF_KEYS = {
    up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
    pass: 'KeyZ', shoot: 'KeyX', sprint: 'KeyC', change: 'Space', pause: 'KeyP'
  };
  function matchCfg() {
    if (!S.mcfg || typeof S.mcfg !== 'object') S.mcfg = {};
    const c = S.mcfg;
    if (!MCFG_MODES.includes(c.mode)) c.mode = 'cronica';
    if (!MCFG_SPEEDS.includes(c.speed)) c.speed = 1;
    if (typeof c.comments !== 'boolean') c.comments = true;
    if (!c.keys || typeof c.keys !== 'object') c.keys = {};
    MCFG_ACTIONS.forEach(a => { if (typeof c.keys[a] !== 'string' || !c.keys[a]) c.keys[a] = MCFG_DEF_KEYS[a]; });
    return c;
  }
  function matchCfgSet(patch) {
    const c = matchCfg();
    if (patch && MCFG_MODES.includes(patch.mode)) c.mode = patch.mode;
    if (patch && MCFG_SPEEDS.includes(patch.speed)) c.speed = patch.speed;
    if (patch && typeof patch.comments === 'boolean') c.comments = patch.comments;
    return c;
  }
  /* 'ok' | 'conflict:<acción que ya la usa>' | null (acción o código
     inválido). Reasignar a su propia tecla no es conflicto. */
  function matchCfgKey(action, code) {
    const c = matchCfg();
    if (!MCFG_ACTIONS.includes(action) || typeof code !== 'string' || !code) return null;
    const other = MCFG_ACTIONS.find(a => a !== action && c.keys[a] === code);
    if (other) return 'conflict:' + other;
    c.keys[action] = code;
    return 'ok';
  }
  function matchCfgKeysReset() {
    const c = matchCfg();
    MCFG_ACTIONS.forEach(a => { c.keys[a] = MCFG_DEF_KEYS[a]; });
    return c.keys;
  }
  function intl() {
    if (!S.intl || typeof S.intl !== 'object') S.intl = { windows: [], recover: {}, capped: [] };
    if (!Array.isArray(S.intl.windows)) S.intl.windows = [];
    if (!S.intl.recover || typeof S.intl.recover !== 'object') S.intl.recover = {};
    if (!Array.isArray(S.intl.capped)) S.intl.capped = [];
    /* Los hechos se podan a la plantilla viva: el vendido o el retirado
       no arrastra ni su recuperación ni su orgullo a un estado que ya no
       le pertenece (mismo criterio que las pólizas de normalizeInjuries). */
    Object.keys(S.intl.recover).forEach(id => { if (!S.squad.some(p => p.id === id)) delete S.intl.recover[id]; });
    S.intl.capped = S.intl.capped.filter(id => S.squad.some(p => p.id === id));
    return S.intl;
  }
  /* Jornadas de liga que caen en fecha FIFA: cada [mes, día] de la
     configuración se pega a la jornada más cercana del calendario real —
     la temporada del hemisferio sur o un arranque tardío mueven la
     jornada, no la fecha. Derivación pura del EVENTS, memoizada. */
  let _intlWins = null;
  function intlWindows() {
    if (_intlWins) return _intlWins;
    const wins = [];
    (INTLCFG().windows || []).forEach(([m, d]) => {
      const yy = m >= 7 ? D.seasonStart.y : D.seasonStart.y + 1;
      const target = new Date(yy, m - 1, d);
      let best = null, bd = Infinity;
      EVENTS.forEach(e => {
        if (e.comp !== 'liga') return;
        const diff = Math.abs(e.date - target);
        if (diff < bd) { bd = diff; best = e.round; }
      });
      if (best != null && !wins.includes(best)) wins.push(best);
    });
    _intlWins = wins.sort((a, b) => a - b);
    return _intlWins;
  }
  const intlYear0 = () => {
    const m = /^\s*(\d{4})/.exec(D.season || '');
    return m ? parseInt(m[1], 10) : D.seasonStart.y;
  };
  /* Selecciones potentes para el filtro sin evidencia: reputación FIFA —
     potencias mundiales y europeas consolidadas, en las formas que los
     packs escriben la nacionalidad (ISO3 y nombres localizados, ya
     normalizados a mayúsculas sin diacríticos). */
  const INTL_STRONG = new Set(('ESP SPAIN ESPANA ARG ARGENTINA BRA BRAZIL BRASIL FRA FRANCE FRANCIA ' +
    'ALE GER GERMANY DEUTSCHLAND ALEMANIA ITA ITALY ITALIA HOL NED NETHERLANDS HOLANDA ING ENG ENGLAND INGLATERRA ' +
    'POR PORTUGAL BEL BELGIUM BELGICA URU URUGUAY CRO CROATIA CROACIA SWE SWEDEN SUECIA DEN DENMARK DINAMARCA ' +
    'NOR NORWAY NORUEGA CZE TCH SVK POL POLAND POLONIA ROM ROU RUS RUSSIA SCG YUG FRY SRB UKR UCR ' +
    'MEX MEXICO USA COL COLOMBIA CHI CHILE PAR PARAGUAY NGA NIGERIA CMR CAMEROON CAMERUN SEN SENEGAL ' +
    'JPN JAPAN JAPON KOR TUR TURKEY TURKIYE IRL IRELAND SCO SCOTLAND AUT AUSTRIA SUI SWITZERLAND GRE GREECE')
    .split(' ').map(x => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()));
  const intlNatKey = s => String(s || '').trim()
    .replace(/^(vlag( van)?|drapeau (du|des|de la|de l'|d')|bandera de|flag of)\s+/i, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+\d{4}(-\d{4})?$/, '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim();
  const intlNatStrong = p => {
    const k = intlNatKey(p.nat);
    return !!k && (INTL_STRONG.has(k) || k.split(/ +/).some(w => INTL_STRONG.has(w)));
  };
  /* Nivel internacional del jugador. La evidencia manda: con `nt` en el
     pack una cap senior reciente (o la etapa viva censurada, fin = 0) le
     convoca; sin `nt` — la cantera, los modestos, los packs sin hechos —
     vale el filtro de reputación media+selección. Quien tiene `nt` pero
     sin cap senior reciente NO es convocable: la evidencia dice que ya
     no va con la selección y eso también es verdad (Darío Silva 1997). */
  function intlPlayer(p) {
    if (!p) return false;
    const cfg = INTLCFG();
    const nt = p.nt;
    if (nt && Array.isArray(nt.t)) {
      const y0 = intlYear0();
      const senior = ti => !/-\d/.test(nt.t[ti] || '');
      if ((nt.y || []).some(r => senior(r[1]) && r[0] >= y0 - cfg.capsRecent)) return true;
      if ((nt.s || []).some(r => senior(r[2]) && r[0] <= y0 + 1 && (r[1] === 0 || r[1] >= y0 - cfg.capsRecent))) return true;
      return false;
    }
    return (p.med || 0) >= cfg.medMin && intlNatStrong(p);
  }
  /* La semana previa al parón: al cerrar la jornada anterior (o al
     cargar una partida a las puertas), los internacionales sanos se
     marchan — el aviso del asistente con la lista y la noticia del
     diario nacen en el mismo momento. Idempotente: la ventana consumida
     consta en S.intl.windows y no se repite. */
  function intlWindowCheck() {
    if (!intlOn()) return;
    const nr = (S.results || []).length;   // próxima jornada de liga
    if (nr >= ROUNDS || !intlWindows().includes(nr)) return;
    const it = intl();
    if (it.windows.some(w => w.week === nr)) return;
    const called = S.squad.filter(p => intlPlayer(p) && !p.injured && !p.intlAway);
    it.windows.push({ week: nr, pids: called.map(p => p.id) });
    if (!called.length) return;
    const cfg = INTLCFG();
    called.forEach(p => {
      p.intlAway = true;
      p.moral = clamp(p.moral + cfg.moralUp, 40, 100);
      if (!it.capped.includes(p.id)) it.capped.push(p.id);
    });
    const list = called.map(p => p.name).join(', ');
    addNews(called.length === 1
      ? 'Fecha FIFA: {p} se marcha con su selección esta semana.'
      : 'Fecha FIFA: {n} internacionales se marchan con sus selecciones: {list}.',
      { p: called[0].name, n: called.length, list }, 'Selecciones');
    feed('asistente', called.length === 1
      ? 'Fecha FIFA la próxima jornada: {p} se marcha con su selección. Planifica la convocatoria sin él.'
      : 'Fecha FIFA la próxima jornada: {n} internacionales se marchan con sus selecciones — {list}. Planifica la convocatoria sin ellos.',
      { p: called[0].name, n: called.length, list }, 'warn', { open: 'alineacion' }, 'intl:' + nr);
  }
  /* Vuelta del parón: corre tras el partido de la jornada ventana —
     los que se fueron regresan fundidos, con moral intacta (ya subió
     al marcharse) y una probabilidad pequeña de virus FIFA (lesión
     leve/moderada nunca grave; el médico rebaja probabilidad y techo). */
  function intlReturn(e) {
    if (e.comp !== 'liga' || !intl().windows.some(w => w.week === e.round)) return;
    const away = S.squad.filter(p => p.intlAway);
    if (!away.length) return;
    const cfg = INTLCFG();
    const medBand = feedLevel('medico');
    const virusPct = cfg.virusPct * (cfg.virusMedFx[medBand] != null ? cfg.virusMedFx[medBand] : 1);
    const list = away.map(p => p.name).join(', ');
    away.forEach(p => {
      delete p.intlAway;
      p.form = clamp(p.form - randInt(cfg.formHit[0], cfg.formHit[1]), 55, 100);
      intl().recover[p.id] = cfg.recoverWeeks;
      if (Math.random() < virusPct && !p.injured) {
        /* El virus FIFA es leve o moderado por definición: sobrecarga,
           esguince o fibrilar — nunca menisco ni ligamentos. */
        const vt = { sobrecarga: 34, esguince: 30, fibrilar: 22 };
        const keys = Object.keys(vt);
        const total = keys.reduce((s2, k) => s2 + vt[k], 0);
        let r = Math.random() * total, type = keys[0];
        for (const k of keys) { r -= vt[k]; if (r <= 0) { type = k; break; } }
        let w = randInt(INJURY_TYPES[type].weeks[0], INJURY_TYPES[type].weeks[1]);
        if (medBand === 'top') w = Math.min(w, cfg.virusTopCap);
        p.injured = w;
        p.injury = { type, total: w };
        const key = w === 1
          ? 'Virus FIFA: {p} vuelve lesionado del parón — {name}, 1 semana de baja.'
          : 'Virus FIFA: {p} vuelve lesionado del parón — {name}, {n} semanas de baja.';
        const params = { p: p.name, name: '@' + INJURY_TYPES[type].name, n: w };
        addNews(key, params, 'Selecciones');
        feed('medico', key, params, w >= 3 ? 'urgent' : 'warn', { open: 'lesionados', arg: p.id });
      }
    });
    addNews('Regresan del parón internacional: {list}.', { list }, 'Selecciones');
  }
  /* La recuperación acelerada post-selección corre en la cadencia de la
     jornada: recoverBonus de la banda del preparador durante
     recoverWeeks. La vacante no recupera — la plantilla se ejercita sola. */
  function intlRecoverWeek() {
    const it = intl();
    const bonus = INTLCFG().recoverBonus[feedLevel('preparador')] || 0;
    Object.keys(it.recover).forEach(id => {
      const p = player(id);
      if (!p) { delete it.recover[id]; return; }
      if (bonus > 0) p.form = clamp(p.form + bonus, 55, 100);
      if (--it.recover[id] <= 0) delete it.recover[id];
    });
  }
  /* Orgullo del club: los internacionales de la temporada mueven camisetas
     — atractivo comercial derivado de capped, techado por appealCap. */
  function intlAppeal() {
    const cfg = INTLCFG();
    return Math.min(intl().capped.length, cfg.appealCap) * cfg.appealEach;
  }

  /* Punteria de un jugador: su atributo TI real si lo trae el pack, si no
     una estimacion desde la media. Los penaltis los decide esto. */
  const shootingOf = p => {
    if (p.params && p.params.TI) return p.params.TI;
    return clamp(Math.round((p.med || 70) * 0.92), 40, 99);
  };

  /* Lista ordenada de tiradores disponibles en el once para un tipo de balon
     parado: primero los designados que esten en el campo, completada con los
     mejores por punteria. Siempre devuelve al menos a todo el once ordenado. */
  function takersInXI(kind) {
    const xi = S.xi.map(player).filter(Boolean);
    const conf = ((S.tactics || {}).takers || {})[kind] || [];
    const byId = {};
    xi.forEach(p => { byId[p.id] = p; });
    const ordered = [];
    conf.forEach(id => { if (byId[id] && !ordered.includes(byId[id])) ordered.push(byId[id]); });
    xi.slice().sort((a, b) => shootingOf(b) - shootingOf(a)).forEach(p => { if (!ordered.includes(p)) ordered.push(p); });
    return ordered;
  }

  function setTakers(kind, ids) {
    if (!S.tactics.takers) S.tactics.takers = { pen: [], fki: [], fkd: [], cki: [], ckd: [] };
    S.tactics.takers[kind] = ids.slice(0, 11);
  }

  /* matchEvents(m, seg) genera SOLO la capa de juego de un tramo
     ({min0, min1, live}): goles, firmas tácticas y rupturas en el rango.
     Es el motor del partido abierto (F-22) — la capa fija (disciplina,
     descanso, informe) se sortea aparte una vez por partido. */
  function matchEvents(m, seg) {
    const userHome = m.h === U;
    const ug = userHome ? m.hg : m.ag;
    const rg = userHome ? m.ag : m.hg;
    const rival = TEAM[userHome ? m.a : m.h];
    const xi = S.xi.map(player).filter(Boolean);
    const weight = { POR: 0, DEF: 1, MED: 3, DEL: 6 };
    const pool = xi.flatMap(p => Array(weight[p.pos]).fill(p));
    const scorer = () => pick(pool.length ? pool : xi);
    const ev = [];
    const min0 = seg.min0, min1 = seg.min1;
    // Si el tirador de penaltis designado esta en el campo, uno de los goles
    // puede narrarse como penalti transformado por el — y si no marcamos,
    // un penalti fallado cuenta parte de la historia. La punteria TI decide.
    const penList = takersInXI('pen');
    const penTaker = penList.find(p => p.pos !== 'POR') || penList[0];
    const tactical = m.tactical || null;
    const influence = tactical && tactical.report ? tactical.report._influence : null;
    const pickActor = list => {
      const row = weightedPick((list || []).map(a => [a, a.weight]));
      return row ? player(row.id) : null;
    };
    const pickChannel = channels => weightedPick(Object.entries(channels || {}).map(([key, value]) => [key, value]));
    /* Partido interactivo (PI-2): los goles del usuario no se narran
       por sorteo — los marca el míster en el campo (liveArcadeGoal los
       inyecta). El resto de sucesos (rival, tácticos, rupturas) sigue
       igual. */
    const ugDraw = seg.live && seg.live.arcade ? 0 : ug;
    const tacticalGoals = clamp(tactical ? (tactical.attackExtra || 0) : 0, 0, ugDraw);
    const baseGoals = ugDraw - tacticalGoals;
    let penIdx = -1;
    /* En el partido abierto el penalti narrado se decide UNA vez al
       abrirse (penPending) y lo transforma el primer gol de juego que
       llegue con un lanzador en el campo. */
    if (seg.live && seg.live.penPending && penTaker && baseGoals > 0) {
      penIdx = 0; seg.live.penPending = false;
    }
    for (let i = 0; i < baseGoals; i++) {
      if (i === penIdx) {
        ev.push({ min: randInt(min0, min1), type: 'goal', side: userHome ? 'h' : 'a', user: true, player: penTaker.short, pid: penTaker.id, key: '¡Gol de penalti de {p}!', params: { p: penTaker.short } });
        continue;
      }
      const p = scorer();
      ev.push({ min: randInt(min0, min1), type: 'goal', side: userHome ? 'h' : 'a', user: true, player: p.short, pid: p.id, key: '¡Gol de {p}!', params: { p: p.short } });
    }
    for (let i = 0; i < tacticalGoals; i++) {
      let channel = pickChannel(influence && influence.attackChannels) || 'shape';
      let p = null;
      if (channel === 'run') p = pickActor(influence && influence.attackActors.run);
      if (channel === 'pressure') p = pickActor(influence && influence.attackActors.pressure);
      if (channel === 'lane') p = pickActor(influence && influence.attackActors.lane);
      if ((channel === 'run' || channel === 'pressure') && !p) channel = 'shape';
      if (!p) p = scorer();
      /* Patrones de jugada (T1, docs/TACTICA-PATRONES.md §5): cuando el actor
         elegido es el finalizador de un automatismo ensayado EN ESE canal, la
         crónica lo narra como lo que es — el suceso sigue siendo del tipo de
         siempre (goal táctico run/lane) y el flag pattern es solo el metadato
         de observabilidad del §03.11. */
      const patList = (influence && influence.patterns) || [];
      const pat = p ? patList.find(r => r.finisherId === p.id && r.channel === channel) : null;
      const passer = pat ? player(pat.passerId) : null;
      const key = pat ? '¡Gol de {p}! La jugada ensayada sale como en la pizarra: {q} habilita en la zona dibujada.'
        : channel === 'run' ? '¡Gol de {p}! El desmarque dibujado rompe la primera línea.'
        : channel === 'pressure' ? '¡Gol de {p}! La presión pautada roba y castiga.'
        : channel === 'lane' ? '¡Gol de {p}! La amplitud por bandas abre la defensa.'
        : '¡Gol de {p}! La estructura del dibujo abre la defensa.';
      const evt = { min: randInt(min0, min1), type: 'goal', side: userHome ? 'h' : 'a', user: true, player: p.short, pid: p.id, tactical: channel, key, params: { p: p.short, q: passer ? passer.short : '' } };
      /* El patrón lleva además el pid del que habilita (V3: la recreación
         visual de la jugada ensayada lo necesita para dibujar el pase —
         es dato honesto del evento, asistencia del gol). */
      if (pat) { evt.pattern = true; evt.pid2 = pat.passerId; }
      ev.push(evt);
    }
    for (let i = 0; i < rg; i++) {
      ev.push({ min: randInt(min0, min1), type: 'goal', side: userHome ? 'a' : 'h', user: false, key: 'Gol del {team}', params: { team: rival.name } });
    }
    const defenseStops = Math.max(0, Math.round(tactical ? (tactical.defenseStops || 0) : 0));
    for (let i = 0; i < defenseStops; i++) {
      const channel = pickChannel(influence && influence.defenseChannels);
      if (!channel) continue;
      const actors = influence && influence.defenseActors[channel];
      const p = pickActor(actors);
      if (!p) continue;
      const key = channel === 'run' ? '{p} repliega en la trayectoria dibujada y frustra una ocasión del {team}.'
        : channel === 'pressure' ? '{p} roba en la presión pautada y frustra una ocasión del {team}.'
        : '{p} se pega al hombre y frustra una ocasión del {team}.';
      ev.push({ min: randInt(min0, min1), type: 'tactic', user: true, pid: p.id, tactical: channel, key, params: { p: p.short, team: rival.name } });
    }
    /* Rupturas de la jugada pautada por falta de cohesión (TACTICA-COHESION
       §2.4): la cara visible de la erosión. Tipo 'tactic' —lleva la clase
       visual— pero SIN campo tactical a propósito: no es una intervención
       defensiva ni un gol de canal y no puede entrar en el cómputo de
       firmas ni en la atribución por canal de los harnesses. El actor es un
       jugador con instrucción de ataque dibujada si lo hay —el que intenta
       lo pautado— y si no, un atacante cualquiera del once. */
    const breakdowns = Math.max(0, Math.round(tactical ? (tactical.breakdowns || 0) : 0));
    for (let i = 0; i < breakdowns; i++) {
      const runActors = influence && influence.attackActors.run;
      const pressActors = influence && influence.attackActors.pressure;
      const p = pickActor(runActors) || pickActor(pressActors) || scorer();
      if (!p) continue;
      ev.push({
        min: randInt(min0, min1), type: 'tactic', user: true, pid: p.id,
        key: '{p} arranca la jugada pautada pero nadie le acompaña: el equipo no se entiende.',
        params: { p: p.short }
      });
    }
    return ev.sort((a, b) => a.min - b.min);
  }

  /* Capa fija narrativa (F-22): disciplina y descanso se sortean UNA vez
     al abrirse el partido — en el modo visual no se resortean cuando el
     míster toca el once o el plan (el sorteo disciplinario quedó cerrado
     en la previa). */
  function fixedEvents(arcade) {
    const xi = S.xi.map(player).filter(Boolean);
    const ev = [{ min: 45, type: 'info', key: 'Descanso' }];
    /* PI-7: en el interactivo la disciplina no se sortea en la previa —
       nace de las entradas jugadas en el campo (liveArcadeFoul). En los
       modos no jugados sigue la capa fija de siempre. */
    if (xi.length && !arcade) {
      /* Disciplina del equipo del usuario: las amarillas se sortean por jugador
         según contacto/EN y presión, y la roja directa o por segunda amarilla
         es el cisne negro. Los contadores de la pantalla de estadísticas son
         exactamente estos eventos narrados. */
      const bag = xi.map(p => [p, cardWeight(p)]);
      const yellowCount = Math.min(3, poisson(0.5 + S.tactics.pressure * 0.16));
      const booked = new Set();
      for (let i = 0; i < yellowCount; i++) {
        const rest = bag.filter(([p]) => !booked.has(p.id));
        const p = weightedPick(rest.length ? rest : bag);
        if (!p) break;
        booked.add(p.id);
        ev.push({ min: randInt(8, 88), type: 'card', pid: p.id, key: 'Tarjeta amarilla para {p}', params: { p: p.short } });
      }
      const redChance = 0.035 + S.tactics.pressure * 0.02;
      if (Math.random() < redChance) {
        const p = weightedPick(bag);
        if (p) {
          const segunda = booked.has(p.id);
          ev.push({ min: randInt(52, 88), type: 'red', pid: p.id,
            key: segunda ? 'Segunda amarilla para {p}: ¡expulsado!' : '¡Tarjeta roja para {p}!',
            params: { p: p.short } });
        }
      }
    }
    return ev;
  }

  /* El informe del 90' (extraído para el partido abierto, F-22: en el
     modo visual se genera cuando el tramo final se simula, con la
     lectura del dibujo vigente en ese momento). */
  function informeTactico(tactical) {
    if (!tactical || !tactical.report) return null;
    const tr = tactical.report;
    if (Math.abs(tr.atkMul - 1) <= 0.004 && Math.abs(tr.concedeMul - 1) <= 0.004 && tr.wear <= 0.004 && tr.cohesion >= 100) return null;
    const pct = x => {
      const n = Math.round((x - 1) * 100);
      return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`;
    };
    return {
      min: 90, type: 'tactic', user: true,
      key: 'Informe táctico: ataque {atk}, goles encajados {concede}, cohesión {cohesion}%, ejecución {exec}, desgaste {wear}.',
      params: {
        atk: pct(tr.atkMul),
        concede: pct(tr.concedeMul),
        cohesion: tr.cohesion,
        exec: `${Math.round((tr.exec != null ? tr.exec : 1) * 100)}%`,
        wear: `${Math.round(tr.wear / 1.3 * 100)}%`
      }
    };
  }

  /* La factura semanal de personal es la SUMA REAL de los contratos de la
     plantilla más la parte semanal del cuerpo técnico. Ya no hay bulto plano
     de baseWages ni +4 por fichaje: cada jugador pesa lo que firmó. Se
     redondea a un decimal porque los contratos lo tienen. */
  /* El reparto plantilla/staff de la factura semanal (PV-13): la hoja
     «INGRESOS Y GASTOS» de PCF5 separaba SALARIO JUGADORES de SALARIO
     EMPLEADOS — el bucket del ledger desdobla el asiento único con
     esta división, misma fórmula que weeklyWages. */
  function wageSplit() {
    /* Las nóminas del staff son las de las PERSONAS contratadas (principio 4:
       quien se va deja de cobrar). El director financiero con espec. en ahorro
       recorta los costes operativos del club hasta un ~6% según su fuerza. */
    let staff;
    if (window.STAFF && S.staff2) {
      const suma = Object.values(S.staff2).reduce((s, e) => s + (e ? e.salary : 0), 0);
      const fx = STAFF.fxOf(S.staff2);
      const dto = 1 - (fx.gastos_menores || 0) * 0.06;
      staff = (suma / 38) * dto;
    } else {
      staff = D.staff.reduce((s, e) => s + e.salary, 0) / 38;
    }
    const plantilla = S.squad.reduce((s, p) => s + wageOf(p), 0);
    return { jug: plantilla, emp: staff };
  }
  function weeklyWages() {
    const w = wageSplit();
    return Math.round((w.jug + w.emp) * 10) / 10;
  }

  function gateEstimate(price = S.ticket, factor = 1, weather = false) {
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    /* El appeal de las mejoras lo infla el atractivo que el encargado le
       saca al recinto (estadio_mejor, factory F-14: fx hasta +50%).
       La comodidad del parking suma demanda propia (F-38, spec regla 3). */
    const appeal = S.upgrades.reduce((s, id) => s + (D.stadiumUpgrades.find(u => u.id === id)?.appeal || 0), 0)
      * (1 + Math.min(fxm.estadio_mejor || 0, 1) * (STADCFG().appealFx || 0.5));
    const pos = S.results.length ? positionOf(U) : 8;
    /* La demanda lleva el factor de división del payload (slice 7): en
       Segunda la grada se vacía aunque el estadio sea el mismo — el aforo
       no encoge, la gente deja de ir. Sin la clave (partidas legadas o la
       liga inventada de fábrica) el factor es 1, como siempre.
       Y la capacidad es la EFECTIVA (F-14): la grada en obras merma las
       localidades vendibles mientras dura la obra. */
    const cap = effectiveCapacity();
    /* El ánimo de la grada (F2-5, regla 3): pressFans es el multiplicador
       que la prensa y los resultados fueron escribiendo — el lleno y la
       deserción del spec. Se lee el valor ANTERIOR al partido. */
    let demand = (0.8 + appeal + parkingBoost() + (pos <= 4 ? 0.06 : pos >= 15 ? -0.08 : 0)) * factor * (D.gateDemand || 1) * pressFans();
    /* La lluvia espanta al público descubierto (F-38, spec regla 8):
       solo en la taquilla real del partido — las estimaciones de precio
       no cargan el parte meteorológico — y la cubierta la neutraliza. */
    if (weather && rainAt() && !upDone('cubierta')) demand *= (1 - (STADCFG().rainGateLoss || 0.08));
    const priceFactor = Math.pow(3500 / price, 0.75);
    const attendance = Math.round(Math.min(cap, cap * demand * priceFactor));
    return { attendance, income: attendance * price / 1e6, fill: attendance / cap };
  }

  /* Efectos comunes tras cualquier partido del usuario: forma, moral, lesiones y taquilla. */
  function afterMatch(r) {
    /* Regla 4 (F2-1a): medir al rival en el campo enseña más que cualquier
       semana de vídeo — su informe se afina de verdad. */
    if (r && r.rival && r.rival.id) {
      if (!S.know || typeof S.know !== 'object') S.know = {};
      S.know['club:' + r.rival.id] = knowOf('club:' + r.rival.id) + SCOUTCFG().rivalMatch;
    }
    const advWear = tacticalReport().wear;
    const xiSet = new Set(S.xi);
    /* F3.7: la recuperación semanal de los no titulares ya no cuelga del
       nivel del preparador (puente muerto) sino de su trabajo de
       recuperación investigado — formRecovery documentada en su función. */
    const recovery = formRecovery();
    const endMul = enduranceFormMul();
    const moralDelta = r.outcome === 'V' ? 5 + S.bonus + Math.ceil((S.bonusObj || 0) / 2) : r.outcome === 'E' ? 1 : -5;
    /* Empleados F5.6 — el psicólogo deportivo, la primera plaza de la moral
       y el vestuario. La verdad del motor, investigada antes de escribir
       una línea: la moral EXISTE por jugador y tiene consumidor real —
       alimenta la fuerza del equipo en userStrength y el orden de la
       alineación automática en score() — pero NO tiene canal autónomo de
       recuperación: solo vuelve ganando, así que la espiral de la mala
       racha es real. El psicólogo trabaja en las cuatro superficies
       honestas de esa dinámica, cada una acotada en su propio término
       (la doctrina de las familias del preparador, F3.7: no comparten
       techo porque no comparten trabajo) y leída en vivo en cada partido
       — si el empleado se va o el conocimiento no está, no hay efecto:
         · psico_metodo — la intervención semanal: el jugador que queda
           por debajo de 88 (la referencia neutra del consumidor
           userStrength, no un número inventado) recupera una fracción del
           déficit tras el partido, coef ×0.05 acotada a fx 1 — con la
           cadena experta completa es el ~5% del déficit semanal: una
           crisis profunda tarda semanas en resolverse, nunca un día,
           y la recuperación jamás sobrepasa el equilibrio (es proporcional
           al déficit: se apaga sola al acercarse). El jugador contento no
           recibe trabajo: no hay nada que curar.
         · psico_resiliencia — el golpe colectivo de la derrota se mitiga
           ×(1 − fx×0.4) antes de repartirse: el vestuario preparado se
           hunde menos, titulares y banquillo a la vez (el banquillo hereda
           la mitigación al compartir el delta — son el mismo grupo). La
           victoria y el empate no se tocan: la alegría no se modera.
         · psico_cohesion — la desconexión del que juega poco: el −1 del
           reparto al no titular se desvanece con la profundidad de la
           especie (×(1−fx), integración plena en el techo). Solo toca al
           no titular — el titular ya está integrado por definición.
         · psico_presion — la copa ante la crítica individual: el castigo
           anímico de la mala nota de prensa se mitiga ×(1 − fx×0.5). Las
           notas BUENAS no se tocan — la euforia del crack no se modera —
           y la nota en sí jamás cambia: la prensa evalúa lo que ve, el
           psicólogo trabaja cómo se digiere, no lo que se publica.
       La cadencia es la del partido — los partidos son la unidad de
       tiempo del motor, exactamente como la recuperación de forma del
       preparador en esta misma función. Con las cuatro claves a 0 el
       cálculo es bit a bit el de antes (mitigación ×1 exacta, malus −1
       entero, recuperación +0). La composición entre especies no necesita
       cap compartido: cada clave gobierna un término distinto y la moral
       queda acotada por el clamp 40-100 de siempre. */
    const psicoM = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const psicoMet = Math.min(psicoM.psico_metodo || 0, 1);
    const psicoRes = Math.min(psicoM.psico_resiliencia || 0, 1);
    const psicoCoh = Math.min(psicoM.psico_cohesion || 0, 1);
    const psicoPre = Math.min(psicoM.psico_presion || 0, 1);
    const moralDeltaFx = moralDelta < 0 ? moralDelta * (1 - psicoRes * 0.4) : moralDelta;
    /* F2-4 — el brazalete levanta la racha (reglas 2 y 4): la victoria
       que rompe una sequía de ≥skidMin jornadas sin ganar devuelve un
       extra de moral escalado por el liderazgo vivo de los capitanes
       (capLift: ×1 en el once, ×0.5 convocado). La racha se lee en los
       resultados de liga ANTERIORES a este partido — el último empujado
       es este. */
    let streakLift = 0;
    if (r.outcome === 'V') {
      let skid = 0;
      for (let j = S.results.length - 2; j >= 0; j--) {
        const um = S.results[j].find(x => x.h === U || x.a === U);
        if (!um) break;
        const ganado = (um.h === U && um.hg > um.ag) || (um.a === U && um.ag > um.hg);
        if (ganado) break;
        skid++;
      }
      if (skid >= (VCFG().skidMin ?? 2)) {
        streakLift = Math.round(capLift() * (VCFG().streakLift ?? 6) * Math.min(skid, VCFG().capSkid ?? 3));
      }
    }
    /* Desgaste por rol (trasplante 3c slice 3, diseño §8.3): el staminaDrain
       del rol efectivo modula SOLO el componente táctico del coste de forma
       — nunca el base fisiológico, que lo pagan todos los profesionales por
       igual (así el control neutro con wear 0 queda exactamente como antes).
       Referencia fija 0.9 absoluta, mul ∈ [0.20—1.47]: un once de corredores
       paga más crónicamente que uno de estáticos — el modelo absoluto de la
       página, no una redistribución suma-cero. Con mul 1 en todo el once el
       cálculo es exactamente el de antes. */
    const wearMuls = {};
    proXiRoles().forEach(x => { wearMuls[x.id] = x.mul; });
    S.squad.forEach(p => {
      /* El internacional de viaje (F-17) no vive el post-partido del club:
         ni recupera forma por banquillo ni lee la moral del vestuario —
         su ajuste llega con el regreso en intlReturn. */
      if (p.intlAway) return;
      const starter = xiSet.has(p.id);
      /* EFORMA como asignación de entrenamiento: el titular que la trabaja
         pierde bastante menos forma por partido (la recuperación semanal
         extra va en trainWeek, una vez por jornada de liga). */
      const ef = !!(S.training && S.training[p.id] && S.training[p.id].cat === 'EF');
      const roleMul = starter ? (wearMuls[p.id] || 1) : 1;
      /* F3.7: la resistencia específica del preparador mitiga el coste
         completo del partido (enduranceFormMul, ×0.5 acotada a 0.5) —
         multiplica como EFORMA y la consistencia del portero, nunca las
         sustituye. Con fx 0 el factor es 1 y el cálculo bit a bit el de
         antes. */
      p.form = clamp(starter ? p.form - (2 + S.tactics.pressure * 0.75 + advWear * 0.85 * roleMul) * (ef ? 0.55 : 1) * keeperFormMul(p.pos) * endMul : p.form + recovery, 55, 100);
      /* Efecto real de la CALIFICACIÓN de prensa: la nota mueve la moral del
         titular de forma individual, al margen del resultado colectivo — un
         crack puede salir en hombros de una derrota y un desastre personal
         escuece aunque el equipo gane. Entero para no romper el formato de
         las tablas: nota 10 → +4, 7 → +1, 5-6 → 0, 4 → −1, 1 → −4. */
      const msr = S.matchStats && S.matchStats[S.ev];
      const row = starter && msr && msr.rows ? msr.rows[p.id] : null;
      const pressRaw = row && row.press ? Math.round((row.press - 5.5) * 0.9) : 0;
      const pressDelta = pressRaw < 0 ? pressRaw * (1 - psicoPre * 0.5) : pressRaw;
      p.moral = clamp(p.moral + (starter ? moralDeltaFx : Math.round(moralDeltaFx / 2) - (1 - psicoCoh)) + pressDelta + streakLift, 40, 100);
      /* La intervención semanal del psicólogo (psico_metodo): el jugador
         que quedó bajo el equilibrio recibe su fracción del déficit —
         después del resultado y la prensa, que es cuando el trabajo de la
         semana empieza. Proporcional al déficit: se apaga sola al llegar
         al equilibrio y nunca lo sobrepasa. */
      if (p.moral < 88) p.moral = clamp(p.moral + psicoMet * 0.05 * (88 - p.moral), 40, 100);
    });

    /* El titular fundido lo firma el preparador (F-02): detección por
       partido con firma por jugador — mientras siga bajo el umbral su
       aviso no se duplica; si rueda fuera de la cola la condición viva lo
       vuelve a levantar. La calidad fija el umbral de la alarma (F-04):
       el preparador top la ve venir a 70 de forma, el mediocre solo la
       detecta cuando el jugador ya va arrastrándose a 55 — el aviso
       tardío de la spec como retraso de verdad en la pendiente. */
    const fundUmbral = { top: 70, mid: 65, low: 55 }[feedLevel('preparador')] || 65;
    S.xi.forEach(id => {
      const p = player(id);
      if (p && p.form < fundUmbral) {
        feed('preparador', '{p} está fundido: forma al {n}%. Conviene rotarle o revisar su carga.',
          { p: p.name, n: p.form }, 'warn', { open: 'entrenamiento' }, 'fund:' + p.id);
      }
    });

    S.squad.forEach(p => {
      if (p.suspended && p.suspendedAt !== S.ev) {
        p.suspended -= 1;
        if (p.suspended <= 0) {
          p.suspended = 0;
          p.suspendedAt = null;
          addNews('{p} cumple su partido de sanción y vuelve a estar disponible.', { p: p.name }, 'Secretaría');
        }
      }
    });

    /* PI-10: en el interactivo la lesión nace de la entrada jugada en el
       acto (liveArcadeInjury). La lotería genérica de desgaste sigue en
       los demás modos, pero no duplica partes en el partido jugado. */
    matchInjury(r.arcade ? 0 : injuryChance(advWear, r.userHome && !r.neutral));
    /* El juicio del alta forzada (F2-2): el jugador al que se dio el
       alta contra el parte médico se juzga al salir al campo. */
    dilemmaMatchCheck(r);

    if (r.userHome && !r.neutral) {
      if (mgr('autoFinance', false)) S.ticket = bestTicket();
      const g = gateEstimate(S.ticket, r.comp === 'liga' ? 1 : 1.1, true);
      S.lastGate = g;
      ledger('Taquilla {tag} · {n} espectadores', { tag: r.tag, n: fmt(g.attendance) }, Math.round(g.income), r.wk);
      /* Palcos y restaurante VIP (F-38, spec regla 7): la localidad
         premium rinde en cada partido en casa, con su línea propia. */
      const vip = vipGate();
      if (vip > 0) ledger('Palcos y VIP {tag}', { tag: r.tag }, vip, r.wk);
    }
    /* El partido le come al césped de casa (F-14): el castigo queda para
       las fechas que vienen — corre después de lesiones y taquilla. */
    stadiumMatchWear(r);
    if (r.outcome === 'V' && S.bonus) ledger('Primas por victoria {tag}', { tag: r.tag }, -S.bonus * 11, r.wk);
  }

  /* La lesión de partido, compartida entre liga/copa y los amistosos de
     pretemporada (F-18 — allí la probabilidad llega ya rebajada): susto
     evitado por el trabajo preventivo o baja real con parte según la
     banda del médico. */
  function matchInjury(chance) {
    if (!(chance > 0) || Math.random() >= chance) return;
    const candidates = S.xi.filter(Boolean).map(player).filter(p => p && !p.injured);
    if (!candidates.length) return;
    const p = pick(candidates);
    const inj = rollInjury();
    /* El trabajo preventivo de familia (empleados F3.3) puede frenar
       la lesión a tiempo: el jugador se retira con molestias y no
       pasa de un susto — visible por noticia, honesto en frecuencia
       (el sorteo es uno por lesión evitable). */
    if (Math.random() < injuryPrevention(inj.type)) {
      const key = 'El trabajo preventivo detecta a tiempo las molestias de {p}: no pasará de un susto.';
      addNews(key, { p: p.name }, 'Enfermería');
      feed('medico', key, { p: p.name }, 'info', { open: 'lesionados', arg: p.id });
      return;
    }
    p.injured = inj.weeks;
    p.injury = { type: inj.type, total: inj.weeks };
    const key = p.injured === 1 ? '{p} se retira lesionado: estará 1 semana de baja.' : '{p} se retira lesionado: estará {n} semanas de baja.';
    const params = { p: p.name, n: p.injured };
    addNews(key, params, 'Enfermería');
    /* Precisión del parte según la calidad del médico (F-04): el
       top da la cifra exacta del diagnóstico, el medio un rango
       honrado alrededor y el malo un parte sin cifras — el parte
       oficial del club (addNews) siempre dice la verdad. */
    const band = feedLevel('medico');
    const fkey = band === 'low' ? '{p} se retira lesionado: el parte no concreta aún las semanas de baja.'
      : band === 'mid' ? '{p} se retira lesionado: el parte habla de {a}-{b} semanas de baja.'
      : key;
    const fparams = band === 'mid' ? { p: p.name, a: p.injured, b: p.injured + 1 } : params;
    feed('medico', fkey, fparams, p.injured >= 3 ? 'urgent' : 'warn', { open: 'lesionados', arg: p.id });
  }

  /* Crónica del partido como plantilla. Los valores con forma {key, params} o texto
     prefijado con @ se traducen también al mostrarse. */
  function chronicle(r) {
    const u = TEAM[U].name, rv = r.rival.name;
    const scorers = r.events.filter(e => e.user && e.type === 'goal').map(e => e.player);
    const counts = scorers.reduce((m, n) => (m[n] = (m[n] || 0) + 1, m), {});
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    const detail = !top ? '' : { key: top[1] >= 3 ? ' con hat-trick de {p}' : top[1] === 2 ? ' con doblete de {p}' : ' con gol de {p}', params: { p: top[0] } };
    const where = r.comp === 'liga' ? '' : { key: ' ({comp}, {round})', params: { comp: '@@' + C[r.comp].name, round: r.roundLabel } };
    const p = { u, rv, ug: r.ug, rg: r.rg, detail, where };
    if (r.outcome === 'V') return { key: 'El {u} gana {ug}-{rg} al {rv}{detail}{where}.', params: p };
    if (r.outcome === 'E') return { key: 'Empate a {ug} entre el {u} y el {rv}{detail}{where}.', params: p };
    return { key: 'Tropiezo del {u} ante el {rv} ({ug}-{rg}){where}.', params: p };
  }

  /* ---------- F5.7 — el generador de consejos del asistente ----------
     El consumidor honesto de la última plaza del plan de empleados. No
     toca UN SOLO número del motor: lee hechos que YA existen, los cruza
     y los ordena por relevancia — el doc 07 cableado regla a regla:
       · NO DUPLICAR — cada detector lee un cruce que nadie superficia:
         el secretario cuenta contratos en pretemporada (hecho pasivo de
         verano), las noticias de investigación narran su propio ciclo y
         el asesor del segundo es territorio táctico. Aquí viven los
         cruces de mitad de temporada.
       · NO DECIDIR — el consejo informa, jamás actúa: ninguna renovación,
         alineación o fichaje se ejecuta desde aquí.
       · DIFERENCIAR — hecho / inferencia / advertencia va impreso en el
         propio texto (el prefijo es parte de la plantilla traducida).
     CADENCIA honesta: una pasada por jornada de liga — la unidad de
     tiempo del motor, la misma del entrenamiento y la economía. Las
     copas no disparan pasada propia: sus hechos entran en la lectura de
     la jornada siguiente.
     MEMORIA de deduplicación por SITUACIÓN (la regla del doc: no repetir
     si nada cambió): cada detector firma su situación; solo se publica
     cuando la firma cambia respecto a la última publicación (empeora,
     mejora o cambia de sujetos). Si el detector deja de disparar, la
     firma se olvida — el próximo episodio vuelve a avisar, porque ese
     episodio es noticia nueva. La memoria vive en S.advice y cruza el
     save/load como parte del estado.
     PUBLICACIÓN: los avisos se ordenan por relevancia (advertencias,
     inferencias y hechos, con la magnitud del cruce como desempate) y se
     publican en el panel de noticias con categoría 'Asistente' hasta el
     cupo que gobierna el método troncal: N = 1 + (fx≥0.40) + (fx≥0.68) —
     los umbrales son los rendimientos típicos de los nodos de fundamentos
     y avanzado del método con la calidad habitual (0.5×0.8 y 0.85×0.8):
     el recién llegado trabaja su especialidad con un aviso por semana;
     el gabinete maduro ordena tres. El informe completo de la semana
     (publicados o no) queda en S.advice.report para la ficha del
     empleado.
     UMBRALES documentados por detector (fx = la clave escalada 0-1; la
     verdad del escalado en staff.js scaleOf — el ancla de nacimiento
     rinde attr/100 y los nodos investigados magnitud×calidad):
       · vestuario V1 moral hundida: umbral = 60+round(fx·20) — el ojo
         fino lee el malestar antes (74-78 en la práctica).
       · vestuario V2 protagonismo: puerta de jornadas = 10−round(fx·4) —
         el ojo fino tarda menos en tener evidencia (6-8 jornadas).
       · plantilla P1 profundidad: el rojo (no completa el once con
         sanos) se avisa siempre; el sin-recambio exige fx≥0.55.
       · plantilla P2 minutos×contrato: horizonte 1 temporada (entra en
         último año) o 2 con fx≥0.56 — el ejemplo literal del doc 07.
       · economía E1 salarios×ingresos: margen = 0.15−fx·0.1 de
         divergencia de crecimiento en 4+ semanas — el ejemplo literal.
       · relaciones R1 contratos del cuerpo técnico: último año siempre;
         una temporada de antelación con fx≥0.56.
       · planificación PL1 calendario: margen de exigencia =
         5+round(fx·7) puntos de fuerza, 3+ partidos exigentes en los
         próximos 4 eventos — el ejemplo literal.
       · crisis C1 espiral: 3+ jornadas sin ganar y la moral media del
         once bajo 65+round(fx·8) — la espiral es real en el motor: la
         moral solo vuelve ganando.
       · cantera CT1 perla×profundidad: potencial ≥ 88−round(fx·8) en una
         demarcación sin recambio sano — el ejemplo literal. */
  function adviceScan(e) {
    if (!window.STAFF || !S.staff2) return;
    const fxm = STAFF.fxOf(S.staff2);
    const f = k => Math.min(fxm[k] || 0, 1);
    const m = f('asist_metodo'), v = f('asist_vestuario'), p = f('asist_plantilla');
    const ec = f('asist_economia'), r = f('asist_relaciones'), pl = f('asist_planificacion');
    const c = f('asist_crisis');
    if (!(m || v || p || ec || r || pl || c)) return;
    if (!S.advice) S.advice = { mem: {}, econ: null, report: null };
    const adv = S.advice;
    const jornadas = Math.max(1, (S.results || []).length);
    const shareOf = id => (statsOf(id).pj || 0) / jornadas;
    const xi = S.xi.map(player).filter(Boolean);
    const need = {};
    xi.forEach(q => { need[q.pos] = (need[q.pos] || 0) + 1; });
    const healthy = pos => S.squad.filter(q => q.pos === pos && !q.injured).length;
    const porMed = [...S.squad].sort((a, b) => b.med - a.med);
    const importantes = porMed.slice(0, 8);
    const items = [];
    const push = (det, kind, peso, sig, key, params) => {
      items.push({ det, kind, peso, sig, key, params });
    };

    /* — vestuario: la lectura humana de la plantilla — */
    if (v > 0) {
      const umbral = 60 + Math.round(v * 20);
      const hundidos = S.squad.filter(q => (q.moral || 0) < umbral).length;
      if (hundidos >= 2) {
        push('v1', 'hecho', 1 + hundidos / 10, 'n' + hundidos,
          'Hecho: {n} jugadores tienen la moral claramente baja — el vestuario empieza a resentirse.',
          { n: hundidos });
      }
      const gate = 10 - Math.round(v * 4);
      if (jornadas >= gate) {
        const cands = importantes.filter(q => shareOf(q.id) < 0.3);
        if (cands.length) {
          push('v2', 'inferencia', 2 + cands.length / 10, cands.map(q => q.id).sort().join('|'),
            cands.length === 1
              ? 'Inferencia: {name} ha perdido protagonismo esta temporada siendo de los importantes — el vestuario lo nota aunque no lo diga.'
              : 'Inferencia: {n} futbolistas importantes han perdido protagonismo esta temporada — el vestuario lo nota aunque no lo diga.',
            { n: cands.length, name: cands[0].name });
        }
      }
    }

    /* — plantilla: la lectura de los números del equipo — */
    if (p > 0) {
      /* El plural de la demarcación como clave de interfaz — la misma
         convención '@' de siempre; las cuatro filas existen en i18n. */
      const POS_PLURAL = { POR: 'porteros', DEF: 'defensas', MED: 'centrocampistas', DEL: 'delanteros' };
      ['POR', 'DEF', 'MED', 'DEL'].forEach(pos => {
        const margen = healthy(pos) - (need[pos] || 0);
        if (margen < 0) {
          push('p1', 'advertencia', 3.5, pos + ':rojo',
            'Advertencia: no hay suficientes {pos} sanos para completar el once — la demarcación está al descubierto ya.',
            { pos: '@' + POS_PLURAL[pos] });
        } else if (margen === 0 && p >= 0.55) {
          push('p1', 'advertencia', 3, pos + ':fino',
            'Advertencia: la demarcación de {pos} se queda sin recambio sano — una sola baja la deja al descubierto.',
            { pos: '@' + POS_PLURAL[pos] });
        }
      });
      if (jornadas >= 6) {
        const horizon = p >= 0.56 ? 2 : 1;
        const targetYear = contractTargetYear();
        const cands = importantes.filter(q => {
          const end = (typeof q.contractEnd === 'number' && isFinite(q.contractEnd)) ? q.contractEnd : null;
          return shareOf(q.id) < 0.3 && end != null && end - targetYear < horizon;
        });
        if (cands.length) {
          push('p2', 'inferencia', 2.5 + cands.length / 10, cands.map(q => q.id).sort().join('|') + ':h' + horizon,
            cands.length === 1
              ? 'Inferencia: {name} apenas está jugando y su contrato entra pronto en revisión — el malestar y el compromiso se cruzan.'
              : 'Inferencia: {n} jugadores importantes apenas están jugando y su contrato entra pronto en revisión — el malestar y el compromiso se cruzan.',
            { n: cands.length, name: cands[0].name });
        }
      }
    }

    /* — economía: la masa salarial contra los ingresos en tendencia — */
    if (ec > 0) {
      const wNow = weeklyWages();
      const iNow = D.tvIncome + commercialRound();
      if (!adv.econ) adv.econ = { rounds: jornadas, w: wNow, i: iNow };
      const semanas = jornadas - adv.econ.rounds;
      if (semanas >= 4 && adv.econ.w > 0 && adv.econ.i > 0) {
        const gw = wNow / adv.econ.w - 1;
        const gi = iNow / adv.econ.i - 1;
        const margenDivergencia = 0.15 - Math.min(ec, 1) * 0.1;
        if (gw - gi > margenDivergencia) {
          push('e1', 'advertencia', 3.2, 'div',
            'Advertencia: la masa salarial crece un {x}% en las últimas semanas y los ingresos recurrentes un {y}% — la brecha se abre.',
            { x: Math.round(gw * 100), y: Math.round(gi * 100) });
          /* La referencia se rebasa al avisar: el siguiente aviso será por
             una divergencia NUEVA — la regla de no repetir aplicada a una
             tendencia: te lo dije, y si sigue creciendo te lo volveré a
             decir con las cuentas nuevas. */
          adv.econ = { rounds: jornadas, w: wNow, i: iNow };
        }
      }
    }

    /* — economía: la caja comprometida por delante (F-09, spec finanzas)
       — el asistente traslada a su resumen lo que la previsión del
       financiero ya ve: la semana en que el saldo proyectado cruza el
       cero. La antelación la gobierna el planificador (1 semana de
       margen → 4 con la especie madura); sin financiero no hay
       proyección que relatar y el detector calla — regla de la tabla. — */
    if (m > 0) {
      const cf = cashForecast();
      if (cf && cf.redIn !== null && cf.redIn <= cf.margin) {
        push('e2', 'advertencia', 3.4, 'rojo:' + cf.redIn,
          'Advertencia: la previsión del financiero ve la caja comprometida en {n} semanas — toca ingresar o recortar.',
          { n: cf.redIn });
      }
    }

    /* — relaciones humanas: los contratos del propio cuerpo técnico — */
    if (r > 0) {
      const horizonY = r >= 0.56 ? 2 : 1;
      Object.keys(S.staff2).forEach(roleId => {
        const emp = S.staff2[roleId];
        if (!emp || emp.noRenew) return;
        if ((emp.contractYears || 0) < 1 || emp.contractYears > horizonY) return;
        if (emp.retireAt - emp.age <= 1) return; // se jubila antes: no hay decisión que tomar
        const rolDef = window.STAFFDEF && STAFFDEF.ROLES[roleId];
        push('r1', 'advertencia', 3.1, roleId + ':' + emp.contractYears,
          emp.contractYears === 1
            ? 'Advertencia: el contrato de {name} ({role}) termina esta temporada y no se ha decidido su renovación — si llega el verano sin decisión, el club renueva en automático con el sueldo revaluado.'
            : 'Advertencia: el contrato de {name} ({role}) entra en su último año la próxima temporada — conviene pensar su renovación con tiempo.',
          { name: emp.name, role: rolDef ? '@' + rolDef.name : roleId });
      });
    }

    /* — planificación: el calendario leído por delante — */
    if (pl > 0) {
      const margenFuerza = 5 + Math.round(pl * 7);
      const EVP = window.PCF && PCF.evolution && PCF.evolution.pack;
      const userStr = EVP ? EVP.strengthOfSquad(S.squad) : 60;
      let exigentes = 0, primero = -1;
      for (let i = e.i + 1; i < Math.min(e.i + 5, EVENTS.length); i++) {
        const ev2 = EVENTS[i];
        let opp = null;
        if (ev2.comp === 'liga') {
          const fx2 = SCHEDULE[ev2.round].find(x => x.h === U || x.a === U);
          if (fx2) opp = fx2.h === U ? fx2.a : fx2.h;
        } else {
          const cup = S.cups[ev2.comp];
          const tie = cup && cup.alive && cup.ties[ev2.round];
          if (tie && playable(i)) opp = tie.opp;
        }
        if (opp != null && TEAM[opp] && TEAM[opp].strength >= userStr - margenFuerza) {
          exigentes++;
          if (primero < 0) primero = i;
        }
      }
      if (exigentes >= 3 && primero >= 0) {
        push('pl1', 'advertencia', 3.3, 'ev' + primero,
          'Advertencia: las próximas semanas concentran {n} partidos exigentes — conviene revisar la rotación y el orden de prioridades.',
          { n: exigentes });
      }
    }

    /* — crisis: la espiral de resultados y moral — */
    if (c > 0) {
      let sinGanar = 0;
      for (let j = S.results.length - 1; j >= 0; j--) {
        const um = S.results[j].find(x => x.h === U || x.a === U);
        if (!um) break;
        const ganado = (um.h === U && um.hg > um.ag) || (um.a === U && um.ag > um.hg);
        if (ganado) break;
        sinGanar++;
      }
      const umbralMoral = 65 + Math.round(c * 8);
      const moralXI = xi.length ? xi.reduce((s2, q) => s2 + (q.moral || 0), 0) / xi.length : 99;
      if (sinGanar >= 3 && moralXI < umbralMoral) {
        push('c1', 'inferencia', 2.8, 'espiral',
          'Inferencia: los resultados y la moral del vestuario se están alimentando en espiral — la crisis se declara sola si no cambia la dinámica.',
          {});
      }
      /* La junta en caída (F-11): el gestor de crisis lee el palco antes
         de que el comunicado llegue — el anticipo que la spec pide para
         el ultimátum (la cadena de avisos del cese es F-12). */
      const b = board();
      const drop = b.trail.length >= 3 ? b.trail[0] - b.confidence : 0;
      if (b.confidence < 45 || (drop >= 8 && b.confidence < 60)) {
        push('j1', 'advertencia', 3.3, 'conf:' + Math.floor(b.confidence / 10),
          'Advertencia: la junta pierde confianza en el banquillo — el palco empieza a murmurar y la temporada se juega también ahí arriba.',
          { n: Math.round(b.confidence) });
      }
    }

    /* — cantera: el cruce transversal del método (perla×profundidad) — */
    if (m > 0) {
      const umbralPot = 88 - Math.round(m * 8);
      let mejor = null;
      youthPool().forEach(y => {
        if ((y.potential || 0) < umbralPot) return;
        if (S.squad.some(q => q.id === 'y' + y.id)) return; // ya subió: no es noticia
        const margen = healthy(y.pos) - (need[y.pos] || 0);
        if (margen >= 1) return;
        if (!mejor || y.potential > mejor.potential) mejor = y;
      });
      if (mejor) {
        push('ct1', 'hecho', 1.5, mejor.id,
          'Hecho: {name} brilla en el filial justo en la demarcación con menos fondo de la plantilla — puede ser solución y no solo futuro.',
          { name: mejor.name });
      }
    }

    /* — deduplicación, orden y publicación — */
    const activos = {};
    items.forEach(it => {
      const fp = it.det + '|' + it.sig;
      activos[it.det] = true;
      it.fresh = adv.mem[it.det] !== fp;
      it.fp = fp;
    });
    /* Las firmas de detectores que ya no disparan se olvidan: el episodio
       pasó y su próxima aparición es noticia nueva. */
    Object.keys(adv.mem).forEach(det => { if (!activos[det]) delete adv.mem[det]; });
    const pesoKind = { advertencia: 100, inferencia: 50, hecho: 0 };
    const frescos = items.filter(it => it.fresh);
    frescos.sort((a, b2) => (pesoKind[b2.kind] + b2.peso) - (pesoKind[a.kind] + a.peso));
    const cupo = 1 + (m >= 0.40 ? 1 : 0) + (m >= 0.68 ? 1 : 0);
    const publicados = frescos.slice(0, cupo);
    publicados.forEach(it => {
      addNews(it.key, it.params, 'Asistente');
      /* El finding del asesor es también aviso del segundo (F-02): la
         tarjeta táctica del desk lo lleva a la pestaña Avisos. */
      feed('segundo', it.key, it.params, it.kind === 'advertencia' ? 'warn' : 'info', { open: 'tacticas', arg: 'avisos' });
      adv.mem[it.det] = it.fp;
    });
    adv.report = {
      ev: e.i,
      items: items.map(it => ({ key: it.key, params: it.params, kind: it.kind, pub: publicados.indexOf(it) >= 0 }))
    };
  }

  /* ---------- pretemporada: amistosos + presentación (factory F-18) ----------
     Tras la transición de temporada el club se rueda antes de la J1: una
     bolsa de amistosos (el último activo es siempre la presentación en
     casa, con su precio de entrada propio) que playNext consume ANTES
     de tocar el calendario. Estado de verdad: los marcadores jugados,
     el precio y el rodaje acumulado (`chem`) no son derivables — se
     guardan; el resto (lista activa, próximo partido) se deriva.
     `chem` es un bono sobre la cohesión derivada del dibujo en
     tacticalReport y se erosiona jornada a jornada: rodaje real, no
     permanente. La opción `betweenSeasons` gobierna la fase entera:
     apagada, la siembra no ocurre y una fase a medio jugar queda
     congelada — ni marca ni avisa. Partidas legadas sin la clave =
     temporada sin pretemporada gestionada: migración cero. */
  const PRECFG = () => (window.STAFFDEF && STAFFDEF.PRESEASON) || {
    count: [3, 5], formXi: 3, formBench: 1.5,
    formMul: { top: 1.3, mid: 1.15, low: 1, vac: 0.9 },
    chemEach: 4, chemCap: 12, chemDecay: 3,
    moralV: 2, moralE: 0, moralD: -3,
    injMul: { top: 0.35, mid: 0.55, low: 0.8, vac: 0.9 },
    presFactor: 1.15, presMoralFill: 0.7, presMoralUp: 3,
  };
  const preseasonOn = () => mgr('betweenSeasons', true);
  /* La siembra corre tras el cuerpo técnico (STAFF.migrateOrInit) para
     que el aviso del calendario lo firme el segundo. Solo en temporadas
     que llegan de una transición (D.career): el primer año arranca con
     la liga ya en la puerta — el SeasonPack trae la plantilla ya
     montada para esa fecha. */
  function preseasonSeed() {
    if (!D.career || !preseasonOn()) return null;
    const cfg = PRECFG();
    const str0 = (TEAM[U] && TEAM[U].strength) || 70;
    const nMax = cfg.count[1];
    /* Rivales de nivel cercano (spec): la bolsa son los vecinos de
       fuerza del equipo en el mundo jugable — liga propia, Segunda y
       UEFA. El rival de la presentación es un nombre de gala del
       vecindario cercano; los de preparación, los más parecidos. */
    const pool = [...D.teams, ...D.segundaTeams, ...D.uefaTeams]
      .filter(t => t && t.id !== U)
      .sort((a, b) => Math.abs((a.strength || 70) - str0) - Math.abs((b.strength || 70) - str0));
    if (!pool.length) return null;
    const pres = pool[randInt(0, Math.min(4, pool.length - 1))];
    const rest = pool.filter(t => t !== pres).slice(0, nMax * 2);
    const picks = [];
    while (picks.length < nMax - 1 && rest.length) picks.push(rest.splice(randInt(0, rest.length - 1), 1)[0]);
    /* Preparación con alternancia honesta casa/fuera; la presentación
       siempre en casa — el club invita y la afición paga su entrada. */
    const friendlies = picks.map((t, i) => ({ rid: t.id, home: i % 2 === 0, played: false, pres: false }));
    friendlies.push({ rid: pres.id, home: true, played: false, pres: true });
    const pre = {
      planned: nMax,
      friendlies,
      presPrice: S.ticket,
      done: false,
      chem: 0,
    };
    feed('segundo', 'El segundo cierra la pretemporada: {n} amistosos antes de la liga y la presentación en casa como colofón.',
      { n: nMax }, 'info', { open: 'pretemporada' }, 'pre-cal');
    return pre;
  }
  /* Normalizador con adopción tolerante (legados: clave ausente = sin
     fase; presente = sanitizar para que el deshierbe no rompa). */
  function preseason() {
    if (typeof S.preseason === 'undefined') S.preseason = null;
    const pre = S.preseason;
    if (!pre) return null;
    const cfg = PRECFG();
    if (!Array.isArray(pre.friendlies)) pre.friendlies = [];
    pre.friendlies = pre.friendlies.filter(f => f && TEAM[f.rid]);
    pre.friendlies.forEach(f => {
      f.home = !!f.home; f.played = !!f.played; f.pres = !!f.pres;
      f.skip = !!f.skip;
      if (typeof f.hg !== 'number') delete f.hg;
      if (typeof f.ag !== 'number') delete f.ag;
    });
    pre.planned = clamp(Math.round(Number(pre.planned) || cfg.count[1]), cfg.count[0], cfg.count[1]);
    if (typeof pre.presPrice !== 'number' || !isFinite(pre.presPrice) || pre.presPrice <= 0) pre.presPrice = S.ticket;
    pre.done = !!pre.done;
    pre.chem = clamp(Number(pre.chem) || 0, 0, cfg.chemCap);
    return pre;
  }
  /* La fase viva: existe, no terminó y la opción la gobierna. */
  const preseasonPending = () => {
    const pre = preseason();
    return (pre && !pre.done && preseasonOn()) ? pre : null;
  };
  /* Filas del calendario pactado: los `planned-1` primeros de
     preparación más la presentación de colofón, tachadas o no (la
     tabla de la pantalla enseña también las NO JUGAR). Las entradas
     aparcadas (bolsa sobrante) nunca se juegan — honestas: son los
     rivales que no aceptaste. */
  function preseasonRows() {
    const pre = preseason();
    if (!pre) return [];
    const pres = pre.friendlies.find(f => f.pres);
    const prep = pre.friendlies.filter(f => !f.pres).slice(0, Math.max(0, pre.planned - 1));
    return pres ? prep.concat(pres) : prep;
  }
  /* Lista ACTIVA: las filas sin tachar. */
  function preseasonList() {
    return preseasonRows().filter(f => !f.skip);
  }
  /* El escudo pinchado sustituye al rival del partido marcado (spec
     IF5MANPT: «para elegir rival basta con pinchar sobre su escudo»).
     Solo partidos sin jugar; si la fila estaba tachada el rival nuevo
     la destacha, y si la fase se había cerrado a falta de vivos la
     reabre el mismo gesto. */
  function preseasonSetRival(i, rid) {
    const pre = preseason();
    if (!pre || !preseasonOn()) return false;
    const f = preseasonRows()[i];
    if (!f || f.played || !TEAM[rid] || rid === U) return false;
    f.rid = rid; f.skip = false;
    if (pre.done) pre.done = false;
    return true;
  }
  /* NO JUGAR (PCF5): conmuta el partido marcado — tachado queda fuera
     de la lista activa; destacharlo lo devuelve. Tachar el último vivo
     cierra la fase igual que «Empezar liga». */
  function preseasonDrop(i) {
    const pre = preseason();
    if (!pre || !preseasonOn()) return false;
    const f = preseasonRows()[i];
    if (!f || f.played) return false;
    f.skip = !f.skip;
    const queda = preseasonList().some(x => !x.played);
    if (pre.done && queda) pre.done = false;
    else if (!pre.done && !queda) {
      pre.done = true;
      addNews('El {u} acorta la pretemporada: la plantilla arranca la liga sin más rodaje.', { u: TEAM[U].name }, 'Pretemporada');
    }
    return true;
  }
  /* BORRAR (PCF5): borra los emparejamientos pendientes y sortea otros
     del mismo vecindario de fuerza — los jugados conservan su historia.
     También destacha: el re-sorteo deja el calendario otra vez entero. */
  function preseasonReseed() {
    const pre = preseason();
    if (!pre || !preseasonOn()) return false;
    const pendientes = preseasonRows().filter(f => !f.played);
    if (!pendientes.length) return false;
    const str0 = (TEAM[U] && TEAM[U].strength) || 70;
    const pool = [...D.teams, ...D.segundaTeams, ...D.uefaTeams]
      .filter(t => t && t.id !== U)
      .sort((a, b) => Math.abs((a.strength || 70) - str0) - Math.abs((b.strength || 70) - str0));
    if (!pool.length) return false;
    const usados = new Set(pre.friendlies.filter(f => f.played).map(f => f.rid));
    pendientes.forEach(f => {
      const cand = pool.filter(tm => !usados.has(tm.id)).slice(0, 18);
      const pick = cand[randInt(0, cand.length - 1)];
      if (pick) { f.rid = pick.id; usados.add(pick.id); }
      f.skip = false;
    });
    if (pre.done) pre.done = false;
    return true;
  }
  function preseasonNext() {
    const list = preseasonList();
    return { list, next: list.find(f => !f.played) || null, played: list.filter(f => f.played).length, total: list.length };
  }
  /* El número de amistosos se pacta antes del primer pitido: con el
     calendario ya en marcha no se desdice a un rival. */
  function preseasonPlan(n) {
    const pre = preseasonPending();
    if (!pre || pre.friendlies.some(f => f.played)) return false;
    const cfg = PRECFG();
    pre.planned = clamp(Math.round(Number(n) || cfg.count[1]), cfg.count[0], cfg.count[1]);
    return true;
  }
  /* «Empezar liga» (spec regla 6): cierra la fase con lo jugado —
     forma y cohesión quedan como quedaron; los amistosos sin jugar no
     se inventan. */
  function preseasonSkip() {
    const pre = preseasonPending();
    if (!pre) return false;
    pre.done = true;
    addNews('El {u} acorta la pretemporada: la plantilla arranca la liga sin más rodaje.', { u: TEAM[U].name }, 'Pretemporada');
    return true;
  }
  /* La estimación de la presentación la firma el financiero (spec):
     top la cifra exacta de gateEstimate con el factor de gala, medio
     una horquilla honrada, bajo/vacante sin estimación. */
  function preseasonGate() {
    const pre = preseasonPending();
    if (!pre) return null;
    const cfg = PRECFG();
    const g = gateEstimate(pre.presPrice, cfg.presFactor);
    const band = feedLevel('financiero');
    if (band === 'top') return { band, lo: g.attendance, hi: g.attendance, income: g.income, fill: g.fill };
    if (band === 'mid') {
      const lo = Math.floor(g.attendance / 500) * 500;
      return { band, lo, hi: lo + 1000, income: null, fill: null };
    }
    return { band, lo: null, hi: null, income: null, fill: null };
  }
  /* El amistoso deja su marca reducida (spec regla 3): forma y moral
     movidas, rodaje acumulado, riesgo de lesión recortado por el
     preparador — y si es la presentación, la taquilla al precio
     pactado y la moral del recibimiento. Sin puntos, sin Pichichi, sin
     sanciones: el amistoso no computa (crónica reducida). Devuelve la
     taquilla de gala para que la crónica cite la asistencia. */
  function preseasonAfter(pre, f, m, outcome, arcade) {
    const cfg = PRECFG();
    const band = feedLevel('preparador');
    const fmul = (cfg.formMul || {})[band] != null ? cfg.formMul[band] : 1;
    const moralDelta = outcome === 'V' ? cfg.moralV : outcome === 'E' ? cfg.moralE : cfg.moralD;
    const xiSet = new Set(S.xi);
    S.squad.forEach(p => {
      const starter = xiSet.has(p.id);
      p.form = clamp(p.form + (starter ? cfg.formXi : cfg.formBench) * fmul, 55, 100);
      p.moral = clamp(p.moral + (starter ? moralDelta : Math.round(moralDelta / 2)), 40, 100);
    });
    /* El rodaje: cada amistoso asienta un poco el dibujo — se gasta en
       la liga (playLiga lo erosiona). */
    pre.chem = clamp(pre.chem + cfg.chemEach, 0, cfg.chemCap);
    /* Riesgo de lesión reducido — y el preparador lo recorta aún más. */
    const imul = (cfg.injMul || {})[band] != null ? cfg.injMul[band] : 0.8;
    if (!arcade) matchInjury(injuryChance(tacticalReport().wear, f.home) * imul);
    /* Informe del segundo (spec): el medio y el alto traen la lectura
       táctica del amistoso — los findings precoces del verano. */
    const sb = feedLevel('segundo');
    if (sb === 'mid' || sb === 'top') {
      const tr = m.tacticalReport || tacticalReport();
      const exec = Math.round(((tr.exec != null ? tr.exec : 1)) * 100);
      feed('segundo', 'Lectura del amistoso: cohesión {c}%, ejecución {e}%. {note}',
        {
          c: tr.cohesion, e: exec,
          note: tr.cohesion < 90
            ? 'El dibujo aún se ejecuta con cortocircuitos: el rodaje lo asienta.'
            : 'La pizarra se ejecuta limpio.'
        }, 'info', { open: 'tacticas' });
    }
    if (!f.pres) return null;
    const g = gateEstimate(pre.presPrice, cfg.presFactor);
    S.lastGate = g;
    ledger('Taquilla {tag} · {n} espectadores', { tag: { key: 'Presentación' }, n: fmt(g.attendance) }, Math.round(g.income));
    /* La afición que llena la presentación deja moral de inicio de
       temporada (spec regla 5): no es el resultado, es el
       recibimiento. */
    if (g.fill >= cfg.presMoralFill)
      S.squad.forEach(p => { p.moral = clamp(p.moral + cfg.presMoralUp, 40, 100); });
    return g;
  }
  /* El amistoso como un partido más del pulso: autoXI, simulación
     normal (sin puntos — en el partido abierto por tramos), crónica
     reducida y lastMatch para la Moviola. Cuando la lista activa se
     agota la fase se cierra sola (spec regla 7: auto-termina). */
  /* Cierre del amistoso, compartido con el partido abierto (F-22): en el
     modo visual m llega ya decidido por tramos y events son los que el
     visor narró — el resto es idéntico. */
  function preseasonClose(pre, f, m, events, arcade) {
    f.played = true; f.hg = m.hg; f.ag = m.ag;
    const userHome = m.h === U;
    const ug = userHome ? m.hg : m.ag, rg = userHome ? m.ag : m.hg;
    const outcome = ug > rg ? 'V' : ug < rg ? 'D' : 'E';
    const rival = TEAM[f.rid];
    const gate = preseasonAfter(pre, f, m, outcome, arcade);
    /* Crónica reducida en el diario — un amistoso no es noticia de
       portada, pero el verano lo cuenta. */
    const cat = 'Pretemporada';
    if (f.pres) {
      const key = outcome === 'V'
        ? 'Presentación ante {n} espectadores: el {u} gana {ug}-{rg} al {rv} y la afición se va contenta.'
        : outcome === 'E'
          ? 'Presentación ante {n} espectadores: empate a {ug} entre el {u} y el {rv}.'
          : 'Presentación ante {n} espectadores: el {u} cae {ug}-{rg} ante el {rv}.';
      addNews(key, { n: fmt(gate.attendance), u: TEAM[U].name, rv: rival.name, ug, rg }, cat);
    } else {
      const key = outcome === 'V'
        ? 'Amistoso de preparación: el {u} gana {ug}-{rg} al {rv}.'
        : outcome === 'E'
          ? 'Amistoso de preparación: empate a {ug} entre el {u} y el {rv}.'
          : 'Amistoso de preparación: tropiezo del {u} ante el {rv} ({ug}-{rg}).';
      addNews(key, { u: TEAM[U].name, rv: rival.name, ug, rg }, cat);
    }
    /* La fase auto-termina al agotar la lista activa. */
    if (!preseasonList().some(x => !x.played)) {
      pre.done = true;
      addNews('La pretemporada concluye: la plantilla llega rodada a la J1.', {}, 'Pretemporada');
    }
    /* La Moviola y la previa leen lastMatch — el amistoso deja su
       partido grabado con la etiqueta de verano. */
    S.lastMatch = {
      i: -1, comp: 'amistoso', friendly: true, pres: !!f.pres,
      label: f.pres ? 'Presentación' : 'Amistoso',
      h: m.h, a: m.a, hg: m.hg, ag: m.ag,
      events, outcome, tie: null,
    };
    return S.lastMatch;
  }

  function playLiga(e, deferUser) {
    /* Antelación del financiero top (F-04): lee la caja DE APERTURA de la
       semana — avisa antes de que el gasto de la jornada cruce la línea
       roja, no después. Firma viva mientras la condición dure; el empleado
       medio solo la ve cuando ya está bajo mínimos y el malo ni eso con
       precisión. */
    if (S.money >= 300 && S.money < 450 && feedLevel('financiero') === 'top') {
      feed('financiero', 'La caja va justa: quedan {n} millones — conviene vigilar los gastos de las próximas semanas.',
        { n: moneyMillions(S.money) }, 'warn', { open: 'caja' }, 'caja-justa');
    }
    trainWeek();
    const tag = { key: 'J{n}', params: { n: e.round + 1 } };
    injuriesWeek(tag, e.week);
    /* La vuelta del parón (F-17): el preparador acelera la forma de los
       que regresaron de su selección, en la misma cadencia semanal. */
    intlRecoverWeek();
    autoXI();
    /* Partido abierto (F-22): con deferUser el partido del usuario queda
       sin sortear — el hueco ({h,a,open}) ocupa su sitio en la ronda y se
       rellena en commit() cuando el visor llega al 90'. Los pasos que
       dependen de su resultado (tabla, nota del líder, junta, asistente)
       van con él. */
    const uIdx = SCHEDULE[e.round].findIndex(m => m.h === U || m.a === U);
    const round = SCHEDULE[e.round].map((m, i) => (deferUser && i === uIdx) ? { h: m.h, a: m.a, open: true } : simMatch(m.h, m.a));
    const applyMatch = m => {
      applyResult(m);
      /* Los goles del equipo del usuario NO se sortean aquí: se anotan en
         playNext con los goleadores que la crónica narra de verdad — sin
         esto el Pichichi podía contradecir la crónica y la pantalla de
         Estadísticas delante del usuario en el primer partido. */
      if (m.h !== U) attributeGoals(m.h, m.hg, e.round);
      if (m.a !== U) attributeGoals(m.a, m.ag, e.round);
      attributeKeeper(m.h, m.ag); attributeKeeper(m.a, m.hg);
    };
    round.forEach(m => { if (!m.open) applyMatch(m); });
    S.results.push(round);
    const um = deferUser ? null : round[uIdx];
    /* La nota del líder se publica con la jornada cerrada — en el partido
       abierto espera al commit (la tabla sin el partido del usuario no
       es la clasificación real). */
    const leaderNote = () => {
      if (e.round >= 2) {
        const lead = standings()[0];
        addNews('El {team} lidera la clasificación con {n} puntos.', { team: lead.team.name, n: lead.pts }, 'Liga');
      }
    };
    ledger('Derechos de televisión {tag}', { tag }, D.tvIncome, e.week);
    /* El canal comercial (slice 23): derivación pura de la reputación
       viva y las estrellas de la plantilla — crece con la trayectoria,
       no se desploma con el descenso como la tele. */
    ledger('Ingresos comerciales {tag}', { tag }, commercialRound(), e.week);
    ledger('Nóminas {tag}', { tag }, -weeklyWages(), e.week);
    /* La banca del club cobra en la misma cadencia (F-09): cuotas de
       crédito, vencimientos de inversión y contador de números rojos. */
    financeWeek(tag, e.week);
    /* El recinto respira en la misma cadencia (F-14): cuotas de obra,
       cuenta atrás de plazos, césped y sus avisos por el panel. */
    stadiumWeek(tag, e.week);
    /* La semana en números la firma el financiero (F-02): balance
       negativo y caja bajo mínimos, con acceso directo a la Caja.
       La calidad gobierna la precisión (F-04): el top da la cifra
       exacta, el medio un rango honrado, el malo un aviso sin cifras. */
    const finBand = feedLevel('financiero');
    if (D.tvIncome + commercialRound() - weeklyWages() < 0) {
      const def = weeklyWages() - D.tvIncome - commercialRound();
      if (finBand === 'low') {
        feed('financiero', 'La jornada cierra en negativo y la caja se resiente.', {}, 'warn', { open: 'caja' });
      } else if (finBand === 'mid') {
        const a = Math.floor(def / 10) * 10;
        feed('financiero', 'La jornada cierra en negativo: entre {a} y {b} millones menos en caja.',
          { a: moneyMillions(a), b: moneyMillions(a + 10) }, 'warn', { open: 'caja' });
      } else {
        feed('financiero', 'La jornada cierra en negativo: {n} millones menos en caja.',
          { n: moneyMillions(def) }, 'warn', { open: 'caja' });
      }
    }
    if (S.money < 300) {
      if (finBand === 'low') {
        feed('financiero', 'Atención: la caja está bajo mínimos y los gastos no esperan.', {}, 'urgent', { open: 'caja' });
      } else if (finBand === 'mid') {
        const a = Math.floor(S.money / 50) * 50;
        feed('financiero', 'Atención: la caja está bajo mínimos — quedan entre {a} y {b} millones para afrontar los gastos.',
          { a: moneyMillions(a), b: moneyMillions(a + 50) }, 'urgent', { open: 'caja' });
      } else {
        feed('financiero', 'Atención: la caja está bajo mínimos — quedan {n} millones para afrontar los gastos.',
          { n: moneyMillions(S.money) }, 'urgent', { open: 'caja' });
      }
    }
    /* La ventana se cierra al terminar la jornada mitad: la primera vuelta
       se jugó con la composición de arranque y la segunda verá los mismos
       movimientos que la composición anual colocará en verano. */
    /* El mercado saliente llama a la puerta una vez por jornada (F-05):
       ofertas por los transferibles (y menos por los cotilleados) con
       la ventana abierta; las vencidas caducan solas. */
    transferWeek();
    /* La bandeja recoge la jornada (F2-2): caducan los dilemas vencidos
       con su default narrado y el cuerpo técnico pone los nuevos. */
    dilemmaWeek();
    /* La carrera de los empleados respira en la misma jornada (F2-3):
       salidas anunciadas que se consumen, promesas que vencen y las
       demandas/ofertas que nacen. */
    careerWeek();
    /* El vestuario en la misma cadencia (F2-4): las promesas de rol se
       juzgan, los conflictos ignorados se pudren y puede nacer un caso
       nuevo. */
    lockerWeek();
    if (e.round + 1 === WINTER_ROUND) syncWinterRoster(true);
    /* Cierre de la jornada: todo lo que lee el partido del usuario va en
       el mismo punto — hoy (playNext) o al pitido final (partido
       abierto). */
    const close = m => {
      leaderNote();
      /* La junta lee la jornada antes de que el asistente haga su pasada
         (F-11): la confianza fresca alimenta su detector de crisis. */
      boardWeek(m);
      /* F5.7: la pasada de consejo del asistente cierra la jornada — lee
         los hechos ya consolidados del partido (la moral movida, los
         minutos sumados, las bajas confirmadas) y publica en el mismo
         diario que el resto de noticias de la semana. */
      adviceScan(e);
      /* Fecha FIFA (F-17): si la próxima jornada es ventana los
         internacionales sanos se marchan ya — el aviso del asistente y el
         chip INT les acompañan toda la semana previa. */
      intlWindowCheck();
      /* El rodaje del verano se gasta (F-18): la cohesión ganada en los
         amistosos se erosiona jornada a jornada hasta la línea base. */
      if (S.preseason && S.preseason.chem > 0)
        S.preseason.chem = Math.max(0, S.preseason.chem - (PRECFG().chemDecay || 3));
    };
    if (deferUser) {
      const ufx = SCHEDULE[e.round][uIdx];
      return {
        m: null, tag, h: ufx.h, a: ufx.a,
        commit(m) {
          round[uIdx] = m;
          applyMatch(m);
          close(m);
        }
      };
    }
    close(um);
    return { m: um, tag };
  }

  function playCup(e, fx, deferUser) {
    autoXI();
    const tag = { key: '{c} {r}', params: { c: '@@' + C[e.comp].short, r: '@' + C[e.comp].rounds[e.round].name } };
    const tie = S.cups[e.comp].ties[e.round];
    if (deferUser) return { m: null, tag, tie, commit: m => { tie.legs[e.leg] = m; } };
    const m = simMatch(fx.h, fx.a, fx.neutral);
    tie.legs[e.leg] = m;
    return { m, tag, tie };
  }

  /* Resuelve la eliminatoria si era el último partido: global, penaltis, premio y noticias. */
  function resolveTie(e, tie) {
    if (e.leg !== e.legs - 1) return null;
    let ug = 0, og = 0;
    tie.legs.forEach(m => { if (m.h === U) { ug += m.hg; og += m.ag; } else { ug += m.ag; og += m.hg; } });
    let pens = null;
    if (ug === og) {
      /* Tanda real: cinco lanzamientos por equipo, cada uno con la punteria
         del tirador designado (el orden de la lista manda). La calidad de
         tus penaltieros decide eliminatorias — esto ya no es un azar plano. */
      const orden = takersInXI('pen');
      const convU = orden.length ? orden.slice(0, 5).map(p => clamp(0.55 + shootingOf(p) * 0.0032, 0.5, 0.92)) : [0.75, 0.75, 0.75, 0.75, 0.75];
      const convO = clamp(0.55 + (TEAM[tie.opp].strength / 100) * 0.28, 0.6, 0.85);
      let a = 0, b = 0;
      for (let r = 0; r < 5; r++) {
        if (Math.random() < convU[r % convU.length]) a++;
        if (Math.random() < convO) b++;
      }
      let guardiaPens = 0;
      while (a === b && guardiaPens++ < 100) { // muerte subita simplificada
        if (Math.random() < convU[randInt(0, convU.length - 1)]) a++;
        if (Math.random() < convO) b++;
      }
      if (a === b) a++; // desempate por agotamiento: no se juega infinito
      pens = [a, b]; // pens[0] = aciertos del usuario; won se deriva de pens[0] > pens[1]
    }
    const won = ug > og || (pens && pens[0] > pens[1]);
    tie.winner = won ? U : tie.opp;
    tie.pens = pens;
    const comp = C[e.comp], round = comp.rounds[e.round], rival = TEAM[tie.opp];
    const base = {
      u: TEAM[U].name, rv: rival.name, comp: '@@' + comp.name, round: '@' + round.name, venue: comp.finalVenue,
      agg: e.legs > 1 ? { key: ' (global {a}-{b})', params: { a: ug, b: og } } : '',
      pens: pens ? { key: ' en los penaltis ({a}-{b})', params: { a: pens[0], b: pens[1] } } : ''
    };
    if (won && round.final) {
      S.cups[e.comp].champion = true;
      S.cups[e.comp].alive = false;
      ledger('Premio: campeón de la {comp}', { comp: '@@' + comp.name }, comp.prize * 4);
      addNews('¡El {u} es campeón de la {comp}! Vence al {rv}{pens} en {venue}.', base, comp.short);
      /* El título copero (F-16): se registra con su final — la escena lo
         celebra en cuanto el partido cierra, sin esperar al verano. */
      champRecord({
        comp: e.comp, name: comp.name, round: round.name,
        rival: rival.name, runnerUp: tie.opp, venue: comp.finalVenue,
        agg: e.legs > 1 ? [ug, og] : null, pens
      });
    } else if (won) {
      ledger('Premio: {comp} {round} superada', { comp: '@@' + comp.short, round: '@' + round.name }, comp.prize);
      addNews('El {u} supera la ronda ({round}) de la {comp} ante el {rv}{agg}{pens}.', base, comp.short);
    } else {
      S.cups[e.comp].alive = false;
      addNews(round.final ? 'El {u} pierde la final de la {comp} ante el {rv}{pens}.' : 'El {u} queda eliminado de la {comp} ({round}) ante el {rv}{agg}{pens}.', base, comp.short);
    }
    return { won, pens, agg: e.legs > 1 ? [ug, og] : null };
  }

  /* ---------- partido abierto (F-22) ----------
     El visor no recibe el partido cerrado: playOpen() corre el pulso
     completo con el partido del usuario sin sortear y lo decide por
     tramos de ~3' con el once y el plan VIVOS — una sustitución o un
     cambio de dibujo pesa en el tramo restante (los lambdas fraccionados
     de poissonSplit hacen que los tramos sumen el partido entero). Los
     cambios de la pausa re-sortean lo dibujado aún no narrado
     (liveRetract) y al 90' —o al abandonar el modal— liveCommit()
     aplica exactamente lo que playNext() aplicaba de golpe. */
  const SEG_MIN = 3;
  const MAX_SUBS = 3; // era 2000/01: tres cambios y quien sale no vuelve
  let LIVE = null;

  function playOpen(opts) {
    if (LIVE) return LIVE;
    /* Carrera muerta (F-12): la junta cesó al mánager — la temporada se
       congela y la salida es la pantalla de cese / una carrera nueva. */
    if (S.board && S.board.fired) return null;
    /* Pretemporada (F-18): cada SEGUIR juega el amistoso que toca antes
       de tocar el calendario — la fase se consume o se salta y la J1
       llega después. */
    const pre = preseasonPending();
    let e = null, fx = null, played = null, f = null;
    if (pre) {
      f = preseasonList().find(x => !x.played);
      if (!f) { pre.done = true; return playOpen(); }
      autoXI();
    } else {
      S.ev = nextPlayable(S.ev);
      if (S.ev >= EVENTS.length) return null;
      e = EVENTS[S.ev];
      fx = fixtureAt(S.ev);
      played = e.comp === 'liga' ? playLiga(e, true) : playCup(e, fx, true);
    }
    const h = f ? (f.home ? U : f.rid) : (e.comp === 'liga' ? played.h : fx.h);
    const a = f ? (f.home ? f.rid : U) : (e.comp === 'liga' ? played.a : fx.a);
    LIVE = {
      e, fx, played, pre, f,
      h, a, neutral: f ? false : !!fx.neutral,
      userHome: h === U,
      /* La fuerza del rival queda fijada en la previa; la del usuario se
         re-muestrea en cada tramo con el estado vivo. */
      strR: strength(h === U ? a : h),
      hg: 0, ag: 0,
      drawnEnd: 1,              // primer minuto del próximo tramo por sortear
      buffer: fixedEvents(!!(opts && opts.arcade)),    // sorteados y aún no narrados (fija + juego)
      emitted: [],
      subs: [],                 // {min, outId, inId, slot}
      subOut: new Set(),        // quien salió no reingresa
      redOut: new Set(),        // expulsados: no tienen relevo reglamentario
      penPending: Math.random() < 0.3,
      informeDone: false,
      committed: false,
      /* PI-2 (F-40): en el partido interactivo los goles del usuario no
         salen del sorteo — los marca el míster jugando (liveArcadeGoal
         los inyecta al buffer). Los del rival siguen siendo del motor. */
      arcade: !!(opts && opts.arcade),
    };
    return LIVE;
  }

  /* Sortea el tramo [min0, min1) con el estado vivo y deja sus eventos
     de juego en el buffer. */
  function liveDraw(min0, min1) {
    const L = LIVE;
    const frac = (min1 - min0) / 90;
    if (!L || frac <= 0) return;
    const strU = strength(U);
    const score = { hg: L.hg, ag: L.ag };
    /* En el interactivo los goles simulados del usuario no entran al acta
       (los marca el míster jugando): tampoco pueden mover el margen que
       gobierna al rival dentro del tramo. Su marcador real ya está en
       hg/ag y contará como punto de partida del siguiente sorteo. */
    if (L.arcade) {
      if (L.userHome) score.freezeH = true;
      else score.freezeA = true;
    }
    const m = simCore(L.h, L.a, L.neutral, frac,
      L.userHome ? strU : L.strR, L.userHome ? L.strR : strU,
      score);
    if (L.arcade) { if (L.userHome) L.ag += m.ag; else L.hg += m.hg; }
    else { L.hg += m.hg; L.ag += m.ag; }
    matchEvents(m, { min0, min1, live: L }).forEach(ev => {
      ev.live = true;
      L.buffer.push(ev);
    });
  }

  function liveEnsure(upto) {
    const L = LIVE;
    if (!L) return;
    while (L.drawnEnd <= upto && L.drawnEnd <= 90) {
      const min0 = L.drawnEnd;
      const min1 = Math.min(min0 + SEG_MIN, 90);
      liveDraw(min0, min1);
      L.drawnEnd = min1 >= 90 ? 91 : min1;
    }
    /* El informe del 90' se genera con la lectura del dibujo vigente al
       cerrarse el último tramo; el penalti fallado es la otra pieza
       condicionada al marcador final (solo si el usuario no marcó). */
    if (L.drawnEnd > 90 && !L.informeDone) {
      L.informeDone = true;
      const inf = informeTactico({ report: tacticalReport() });
      if (inf) L.buffer.push(inf);
      const ugT = L.userHome ? L.hg : L.ag;
      const penList = takersInXI('pen');
      const taker = penList.find(p => p.pos !== 'POR') || penList[0];
      if (ugT === 0 && taker && Math.random() < 0.12) {
        L.buffer.push({ min: randInt(10, 85), type: 'info', pid: taker.id, key: '¡{p} falla un penalti!', params: { p: taker.short } });
      }
    }
  }

  /* El visor pide lo narrado hasta su reloj: devuelve los eventos con
     min <= upto en orden y los marca como emitidos. */
  function liveFeed(upto) {
    const L = LIVE;
    if (!L) return [];
    liveEnsure(upto);
    const out = L.buffer.filter(ev => ev.min <= upto).sort((x, y) => x.min - y.min);
    L.buffer = L.buffer.filter(ev => ev.min > upto);
    out.forEach(ev => { if (ev && ev.type === 'red' && ev.pid != null) L.redOut.add(ev.pid); });
    L.emitted.push(...out);
    return out;
  }

  /* Minuto del próximo evento pendiente (para el salto del visor):
     sortea por delante hasta que el buffer tenga algo o se acabe el
     partido. Lo sorteado por delante sigue siendo retractil — aún no se
     narró. */
  function livePeek(upto) {
    const L = LIVE;
    if (!L) return null;
    liveEnsure(upto);
    let guard = 0;
    while (!L.buffer.length && L.drawnEnd <= 90 && guard++ < 40) liveEnsure(L.drawnEnd);
    let m = null;
    L.buffer.forEach(ev => { if (m == null || ev.min < m) m = ev.min; });
    return m;
  }

  /* Los eventos pendientes ya sorteados, en orden (F-23 V3): el visor
     los espía ~2' antes para RECREAR la jugada firmada — el desmarque,
     el robo de la presión, el centro de la banda… — sin marcarlos como
     narrados. Lo sorteado por delante sigue siendo retractil (un cambio
     en pausa lo resortea, igual que con livePeek). */
  function livePeekAll(upto) {
    const L = LIVE;
    if (!L) return [];
    liveEnsure(upto);
    let guard = 0;
    while (!L.buffer.length && L.drawnEnd <= 90 && guard++ < 40) liveEnsure(L.drawnEnd);
    return L.buffer.slice().sort((x, y) => x.min - y.min);
  }

  /* Un cambio en pausa: retira del buffer los eventos de juego dibujados
     pero aún no narrados y vuelve a sortear el resto de lo dibujado con
     el once/plan ya cambiados. La capa fija (disciplina, descanso) no se
     resortea. */
  function liveRetract(upto) {
    const L = LIVE;
    if (!L) return;
    const gone = L.buffer.filter(ev => ev.live && ev.min > upto);
    if (gone.length) {
      const goneSet = new Set(gone);
      L.buffer = L.buffer.filter(ev => !goneSet.has(ev));
      gone.forEach(ev => {
        if (ev.type === 'goal') { if (ev.side === 'h') L.hg--; else L.ag--; }
        if (ev.key === '¡Gol de penalti de {p}!') L.penPending = true;
      });
    }
    const min0 = Math.floor(upto) + 1;
    const min1 = Math.min(L.drawnEnd, 90);
    if (min0 <= min1) liveDraw(min0, min1);
  }

  /* Sustitución en pausa (F-22): titular por convocado sano, tope tres,
     quien sale no vuelve. El tramo dibujado se re-sortea con el nuevo
     once (la media y la afinidad pesan desde ya). */
  function liveSub(slotIdx, inId, upto) {
    const L = LIVE;
    if (!L || L.committed) return 'cerrado';
    const outId = S.xi[slotIdx];
    const inn = player(inId);
    if (!outId || !inn || !isConvocado(inId) || !matchFit(inn) || S.xi.includes(inId)) return false;
    if (L.redOut && L.redOut.has(outId)) return 'expulsado';
    if (L.subs.length >= MAX_SUBS) return 'tope';
    if (L.subOut.has(inId)) return 'reingreso';
    S.xi[slotIdx] = inId;
    L.subOut.add(outId);
    const min = clamp(Math.floor(upto || 0), 1, 90);
    L.subs.push({ min, outId, inId, slot: slotIdx });
    liveRetract(upto);
    const out = player(outId);
    L.buffer.push({
      min, type: 'sub', user: true, pid: inId, pidOut: outId,
      key: 'Cambio: sale {o} y entra {e}.',
      params: { o: out ? out.short : '', e: inn.short }
    });
    return true;
  }

  /* Banquillo disponible para cambios: convocados sanos que no están en
     el once y no salieron ya del campo. */
  function liveBench() {
    const L = LIVE;
    if (!L) return [];
    const inXi = new Set(S.xi.filter(Boolean));
    return convocadosFit().filter(p => !inXi.has(p.id) && !L.subOut.has(p.id));
  }

  /* Cambio de plan en pausa (F-22): otro slot de la pizarra con la
     presión re-derivada con la inversa exacta de la siembra
     (0.24..0.72 → 0..4), como hace app.js al guardar la pizarra. */
  function livePlan(k, upto) {
    const L = LIVE;
    if (!L || L.committed) return false;
    const pro = S.tactics && S.tactics.pro;
    if (!pro || !Array.isArray(pro.slots) || !pro.slots[k]) return false;
    pro.activeSlot = k;
    const px = pro.slots[k].pressureLineX;
    if (typeof px === 'number' && isFinite(px))
      S.tactics.pressure = clamp(Math.round((clamp(px, 0.24, 0.72) - 0.24) / 0.48 * 4), 0, 4);
    liveRetract(upto);
    return true;
  }

  /* El consejo del segundo en la pausa (spec F-22): el top nombra al
     fundido del once, el medio habla en genérico y sin segundo no hay
     línea. PI-3: con la evidencia del tramo jugado (partido interactivo
     — posesión real y volumen de tiro de la capa arcade) las lecturas
     llevan números: la asfixia sin balón o la sequía de remate pesan
     más que el pulso. */
  function liveAdvice(stats) {
    const L = LIVE;
    if (!L) return null;
    const band = feedLevel('segundo');
    if (band === 'low' || band === 'vac') return null;
    const pct = stats && typeof stats.poss === 'number' ? Math.round(stats.poss * 100) : null;
    if (band === 'top') {
      if (stats && pct != null && pct <= 38)
        return { band, key: 'El segundo lo tiene claro: nos ahogan sin balón ({pct}% de posesión) — aprieta la salida o toca el plan.', params: { pct } };
      if (stats && stats.min >= 25 && !stats.shotsU)
        return { band, key: 'El segundo agita el brazo: ni un solo tiro en {m} minutos — hay que acabar las jugadas.', params: { m: Math.floor(stats.min) } };
      let worst = null;
      S.xi.map(player).filter(Boolean).forEach(p => { if (!worst || p.form < worst.form) worst = p; });
      if (worst && worst.form < 74 && liveBench().length)
        return { band, key: 'El segundo señala a {p}: está fundido, un cambio le vendría bien.', params: { p: worst.short } };
      return { band, key: 'El segundo no ve urgencias: el equipo aguanta con el plan actual.', params: {} };
    }
    if (stats && pct != null)
      return { band, key: 'El segundo ve opciones de refrescar el equipo: llevamos el {pct}% del balón y {s} tiros.', params: { pct, s: stats.shotsU || 0 } };
    return { band, key: 'El segundo ve opciones de refrescar el equipo si el partido lo pide.', params: {} };
  }

  /* Gol marcado JUGANDO (PI-2): el míster metió el balón en la portería
     en el partido interactivo — el gol entra al buffer como uno más
     (cuenta en marcador, crónica, Pichichi y clasificación vía
     liveCommit) y no lleva flag live: ya ocurrió en el campo, el
     resorteo de la pausa no puede deshacerlo. */
  function liveArcadeGoal(pid, min) {
    const L = LIVE;
    if (!L || L.committed || !L.arcade) return null;
    const side = L.userHome ? 'h' : 'a';
    if (side === 'h') L.hg++; else L.ag++;
    const p = player(pid);
    const ev = {
      min: clamp(Math.floor(min || 1), 1, 89), type: 'goal', side, user: true,
      player: p ? p.short : '', pid: p ? p.id : pid,
      key: '¡Gol de {p}!', params: { p: p ? p.short : '' }
    };
    L.buffer.push(ev);
    return ev;
  }

  /* Penalti nacido JUGANDO (PI-9): el lanzamiento ya ocurrió en el
     campo; aquí entra su certificado oficial. El gol del usuario conserva
     la clave de penalti para Pichichi/crónica; el del rival ligero nombra
     al equipo porque no hay persona real detrás. Los eventos no llevan
     flag live: un cambio en pausa no puede borrar un penalti ya lanzado. */
  function liveArcadePenalty(p, min) {
    const L = LIVE;
    if (!L || L.committed || !L.arcade || !p) return null;
    const mm = clamp(Math.floor(min || 1), 1, 89);
    const user = p.side === 'u';
    const side = user ? (L.userHome ? 'h' : 'a') : (L.userHome ? 'a' : 'h');
    const scorer = user && p.pid != null ? player(p.pid) : null;
    const rival = TEAM[L.userHome ? L.a : L.h];
    let ev = null;
    if (p.result === 'goal') {
      if (side === 'h') L.hg++; else L.ag++;
      ev = user
        ? {
          min: mm, type: 'goal', side, user: true,
          player: scorer ? scorer.short : '', pid: scorer ? scorer.id : p.pid,
          key: '¡Gol de penalti de {p}!', params: { p: scorer ? scorer.short : (p.name || '') }
        }
        : {
          min: mm, type: 'goal', side, user: false,
          key: 'Gol de penalti del {team}', params: { team: rival ? rival.name : '' }
        };
    } else {
      ev = user
        ? {
          min: mm, type: 'info', user: true, pid: scorer ? scorer.id : p.pid,
          key: '¡{p} falla un penalti!', params: { p: scorer ? scorer.short : (p.name || '') }
        }
        : {
          min: mm, type: 'info', user: false,
          key: 'El {team} falla un penalti.', params: { team: rival ? rival.name : '' }
        };
    }
    L.buffer.push(ev);
    return ev;
  }

  /* Gol de falta directa nacido JUGANDO (PI-13): el lanzamiento ya
     ocurrió sobre la barrera y la línea en la capa arcade; aquí solo se
     certifica en el acta. El del usuario conserva pid real para crónica,
     Pichichi y estadísticas; el del rival ligero nombra al equipo. Al no
     llevar flag live, una pausa/cambio posterior no puede resortearlo. */
  function liveArcadeFreekick(p, min) {
    const L = LIVE;
    if (!L || L.committed || !L.arcade || !p || p.result !== 'goal') return null;
    const mm = clamp(Math.floor(min || 1), 1, 89);
    const user = p.side === 'u';
    const side = user ? (L.userHome ? 'h' : 'a') : (L.userHome ? 'a' : 'h');
    if (side === 'h') L.hg++; else L.ag++;
    const scorer = user && p.pid != null ? player(p.pid) : null;
    const rival = TEAM[L.userHome ? L.a : L.h];
    const ev = user
      ? {
        min: mm, type: 'goal', side, user: true,
        player: scorer ? scorer.short : '', pid: scorer ? scorer.id : p.pid,
        key: '¡Gol de falta directa de {p}!', params: { p: scorer ? scorer.short : (p.name || '') }
      }
      : {
        min: mm, type: 'goal', side, user: false,
        key: 'Gol de falta directa del {team}', params: { team: rival ? rival.name : '' }
      };
    L.buffer.push(ev);
    return ev;
  }

  /* Falta nacida JUGANDO (PI-7): la entrada del campo narra primero la
     infracción y después, si la dureza la merece, la tarjeta. Para el
     usuario pid es real y matchStats/sanción se aplican en liveCommit;
     para el rival ligero el pid no alimenta estadísticas propias, pero la
     crónica conserva el hecho con su nombre visible. Los eventos no llevan
     flag live: ya ocurrieron y el resorteo de una pausa no puede borrarlos. */
  function liveArcadeFoul(f, min) {
    const L = LIVE;
    if (!L || L.committed || !L.arcade || !f) return null;
    const mm = clamp(Math.floor(min || 1), 1, 89);
    const out = [];
    const offender = f.offender || '';
    const victim = f.victim || '';
    if (offender) {
      out.push({
        min: mm, type: 'info', pid: f.pid != null ? f.pid : undefined,
        key: victim ? 'Falta de {p} sobre {q}.' : 'Falta de {p}.',
        params: { p: offender, q: victim }
      });
    }
    if (f.card === 'yellow' || f.card === 'red') {
      if (f.card === 'red' && f.pid != null) L.redOut.add(f.pid);
      out.push({
        min: mm, type: f.card === 'red' ? 'red' : 'card', pid: f.pid != null ? f.pid : undefined,
        key: f.card === 'red'
          ? (f.second ? 'Segunda amarilla para {p}: ¡expulsado!' : '¡Tarjeta roja para {p}!')
          : 'Tarjeta amarilla para {p}',
        params: { p: offender }
      });
    }
    L.buffer.push(...out);
    return out;
  }

  /* Lesión nacida de una entrada jugada (PI-10): la probabilidad causal
     se decidió en el campo; aquí nace el parte oficial con la misma
     distribución/prevención del sistema de enfermería. La crónica la
     recibe en el acto y, al ser interactivo, el sorteo genérico de
     post-partido queda apagado en liveCommit. */
  function liveArcadeInjury(inj, min) {
    const L = LIVE;
    if (!L || L.committed || !L.arcade || !inj) return null;
    const mm = clamp(Math.floor(min || 1), 1, 89);
    if (!inj.victimUser) {
      const rival = TEAM[L.userHome ? L.a : L.h];
      const ev = {
        min: mm, type: 'info', user: false,
        key: 'Lesión de {p} en el {team}.',
        params: { p: inj.name || '', team: rival ? rival.name : '' }
      };
      L.buffer.push(ev);
      return { visual: true, type: 'golpe', typeName: 'Lesión', weeks: 0, event: ev };
    }
    const p = player(inj.victim != null ? inj.victim : inj.pid);
    if (!p) return null;
    if (p.injured) {
      const cur = injuryInfo(p);
      return { already: true, type: cur && cur.type, typeName: cur && cur.name, weeks: p.injured };
    }
    const rolled = rollInjury();
    const prevention = injuryPrevention(rolled.type);
    if (Math.random() < prevention) {
      const key = 'El trabajo preventivo detecta a tiempo las molestias de {p}: no pasará de un susto.';
      addNews(key, { p: p.name }, 'Enfermería');
      feed('medico', key, { p: p.name }, 'info', { open: 'lesionados', arg: p.id });
      L.buffer.push({ min: mm, type: 'info', user: true, pid: p.id, key, params: { p: p.short } });
      return { prevented: true, prevention, type: rolled.type, typeName: INJURY_TYPES[rolled.type].name, weeks: 0 };
    }
    p.injured = rolled.weeks;
    p.injury = { type: rolled.type, total: rolled.weeks };
    const key = p.injured === 1 ? '{p} se retira lesionado: estará 1 semana de baja.' : '{p} se retira lesionado: estará {n} semanas de baja.';
    const params = { p: p.name, n: p.injured };
    addNews(key, params, 'Enfermería');
    const band = feedLevel('medico');
    const fkey = band === 'low' ? '{p} se retira lesionado: el parte no concreta aún las semanas de baja.'
      : band === 'mid' ? '{p} se retira lesionado: el parte habla de {a}-{b} semanas de baja.'
      : key;
    const fparams = band === 'mid' ? { p: p.name, a: p.injured, b: p.injured + 1 } : params;
    feed('medico', fkey, fparams, p.injured >= 3 ? 'urgent' : 'warn', { open: 'lesionados', arg: p.id });
    const ev = { min: mm, type: 'info', user: true, pid: p.id, key, params: { p: p.short, n: p.injured } };
    L.buffer.push(ev);
    return { applied: true, type: rolled.type, typeName: INJURY_TYPES[rolled.type].name, weeks: p.injured, event: ev };
  }

  /* Expulsados vivos del partido abierto (PI-8): copia defensiva para
     que el panel de cambios los inhabilite sin exponer el Set mutable. */
  function liveSentOff() {
    return LIVE && LIVE.redOut ? new Set(LIVE.redOut) : new Set();
  }

  /* Pitido final: compromete el partido — el pulso diferido cierra con
     el marcador decidido por tramos y la narración tal como la contó (o
     quedó por contar) el visor. */
  function liveCommit() {
    const L = LIVE;
    if (!L) return null;
    liveEnsure(90);
    L.committed = true;
    LIVE = null;
    const m = { h: L.h, a: L.a, hg: L.hg, ag: L.ag };
    const events = L.emitted.concat(L.buffer).sort((x, y) => x.min - y.min);
    if (L.f) {
      const tr = tacticalReport();
      m.tacticalReport = { cohesion: tr.cohesion, exec: tr.exec };
      preseasonClose(L.pre, L.f, m, events, L.arcade);
      return S.lastMatch;
    }
    const e = L.e, fx = L.fx, played = L.played;
    played.commit(m);
    const userHome = m.h === U;
    const ug = userHome ? m.hg : m.ag;
    const rg = userHome ? m.ag : m.hg;
    const outcome = ug > rg ? 'V' : ug < rg ? 'D' : 'E';
    const rival = TEAM[userHome ? m.a : m.h];
    /* Pichichi honesto: los goles del usuario en liga los marcan los
       goleadores que la crónica acaba de narrar (los mismos eventos que
       alimentan Estadísticas), nunca un sorteo paralelo. */
    if (e.comp === 'liga') {
      events.forEach(ev => {
        if (ev.type !== 'goal' || !ev.user || !ev.pid) return;
        const pl = player(ev.pid);
        if (pl) noteGoal(U, { s: pl.short, pos: pl.pos }, e.round);
      });
    }
    const roundLabel = e.comp === 'liga' ? '' : { key: e.legs > 1 ? (e.leg === 0 ? '{r} · ida' : '{r} · vuelta') : '{r}', params: { r: '@' + C[e.comp].rounds[e.round].name } };
    const info = { comp: e.comp, label: fx.label, roundLabel, tag: played.tag, outcome, ug, rg, userHome, neutral: fx.neutral, rival, events, wk: e.week, arcade: !!L.arcade };
    recordMatchStats(info, events, S.ev);
    /* La racha sin perder del libro (F2-6): oficial en cualquier
       competición — el archivo de la fuente tampoco distingue. */
    historyRun(info);
    afterMatch(info);
    const chr = chronicle(info);
    addNews(chr.key, chr.params, e.comp === 'liga' ? 'Crónica' : C[e.comp].short);
    /* Premios de liga (F-15): se publican aquí, no en playLiga — a esta
       altura el partido del usuario ya anotó sus goles en el Pichichi y
       sus notas en el acumulador del tramo. */
    if (e.comp === 'liga') awardLigaWeek(e);
    /* El alirón (F-16): la liga se registra como título en cuanto es
       matemáticamente seguro — la escena lo celebra antes del cierre. */
    if (e.comp === 'liga') champLigaCheck(e);
    /* Vuelta de la fecha FIFA (F-17): los internacionales regresan tras
       el partido que se perdieron — fundidos, con el virus FIFA a la
       espera de la suerte. */
    if (e.comp === 'liga') intlReturn(e);
    /* Prensa y afición (F2-5): la jornada de liga cierra su titular, su
       termómetro y su grada — con la taquilla ya cobrada a nombre del
       ánimo anterior y la rueda de prensa de la previa ya juzgada. */
    if (e.comp === 'liga') pressMatch(info);

    let tieResult = null;
    if (e.comp !== 'liga') {
      tieResult = resolveTie(e, played.tie);
      if (tieResult && tieResult.pens) {
        const [a, b] = tieResult.pens;
        events.push({ min: 90, type: 'info', key: tieResult.won ? 'Penaltis: {a}-{b}. ¡Pasamos!' : 'Penaltis: {a}-{b}. Eliminados.', params: { a, b } });
      } else if (tieResult) {
        events.push({ min: 90, type: 'info', key: tieResult.won ? 'Eliminatoria superada' : 'Eliminados de la competición' });
      }
    }

    S.played[S.ev] = { h: m.h, a: m.a, hg: m.hg, ag: m.ag, pens: tieResult?.pens || null };
    S.lastMatch = { i: S.ev, comp: e.comp, label: fx.label, h: m.h, a: m.a, hg: m.hg, ag: m.ag, events, outcome, tie: tieResult };
    /* Fuera de liga la junta solo lee el partido y el hito de la
       eliminatoria (F-11): la Copa del objetivo se gana y se pierde
       en el palco. */
    if (e.comp !== 'liga') boardCup(m, e.comp, tieResult);
    S.ev = nextPlayable(S.ev + 1);
    S.view = Math.min(S.ev, EVENTS.length - 1);
    /* Al cerrarse la temporada se abre la ventana de Decisiones (F-02):
       las cesiones ofrecidas y las opciones de compra por ejercer las
       trae el director — la decisión muere al pasar de temporada. */
    if (S.ev >= EVENTS.length) {
      const pendOut = loanOffers().filter(o => !o.accepted && !o.refused);
      const pendOpt = loanOptOffers();
      if (pendOut.length) {
        feed('director', pendOut.length === 1
          ? '{name} tiene una oferta de cesión sobre la mesa: se decide en Decisiones.'
          : '{n} jugadores tienen oferta de cesión sobre la mesa: se decide en Decisiones.',
          { n: pendOut.length, name: pendOut[0].name }, 'warn', { open: 'decisiones' });
      }
      if (pendOpt.length) {
        feed('director', pendOpt.length === 1
          ? '{name} termina su cesión con opción de compra por ejercer: se decide en Decisiones.'
          : '{n} cedidos terminan con opción de compra por ejercer: se decide en Decisiones.',
          { n: pendOpt.length, name: pendOpt[0].name }, 'warn', { open: 'decisiones' });
      }
      /* La mesa de ofertas del verano (F-13, spec directiva regla 4): el
         asistente avisa de que el banquillo entra en el mercado — la
         decisión se firma en la pantalla del futuro. */
      if (!(S.board && S.board.fired)) {
        feed('asistente', 'Las ofertas del verano están sobre la mesa: tu futuro como mánager se decide en la pantalla del palco.',
          {}, 'warn', { open: 'futuro' }, 'futuro:avisadas');
      }
    }
    return S.lastMatch;
  }

  /* El camino rápido es el mismo partido abierto jugado a toda prisa:
     abre, sortea todos los tramos y compromete — la cadencia de siempre
     con el modelo único (crónica, Resultado rápido y harnesses no cambian
     de vía). */
  function playNext() {
    if (!playOpen()) return null;
    return liveCommit();
  }

  /* Cantera viva del club: las perlas propias del payload más los juveniles
     de canteras ajenas fichados tras el ojeo inferior (S.youthPlus). */
  function youthPool() {
    return (D.youth || []).concat(Array.isArray(S.youthPlus) ? S.youthPlus : []);
  }

  /* ---------- gestión ---------- */
  function sign(id) {
    const t = D.transfers.find(x => x.id === id);
    if (!t) return false;
    const price = transferPrice(t);
    if (S.signed.includes(id) || price > S.budget || price > S.money) return false;
    if (!Array.isArray(S.signRefused)) S.signRefused = [];
    if (S.signRefused.includes(id)) return 'refused';
    /* La voluntad del futbolista (slice 15): el precio convence al club
       vendedor, no al jugador. Tirada determinista por identidad+temporada
       — una respuesta por temporada, sin granja de re-tiradas — contra el
       pct de la gramática medida: la puja entre grandes es moneda al aire,
       el mercado de cracks se cierra al chico y el proyecto coronado lo
       abre. Solo entradas con reputación de origen transportada del pack
       vivo (o del digest internacional); las que no la traen — arranque
       de fábrica, digests legados — quedan en la transacción pura de
       siempre, degradación honesta documentada. El rechazo no cobra nada
       y persiste la temporada aunque la reputación suba después. */
    const REP = window.PCF && PCF.evolution && PCF.evolution.reputation;
    if (REP && typeof t.repOrigen === 'number' && isFinite(t.repOrigen)) {
      const seasonYear = parseInt(D.season, 10) || 2000;
      const roll = REP.signRoll(t.id, seasonYear);
      const pct = REP.signPct(reputationInfo().rep, t.repOrigen, t.med);
      if (roll >= pct) {
        S.signRefused.push(id);
        const key = '{name} no quiere fichar por el {u}: prefiere seguir en el {club}.';
        addNews(key, { name: t.name, u: TEAM[U].name, club: t.club }, 'Fichajes');
        feed('secretario', key, { name: t.name, u: TEAM[U].name, club: t.club }, 'warn', { open: 'fichar', arg: id });
        return 'refused';
      }
    }
    const nprice = (window.PCF && PCF.mgr && PCF.mgr.get('euros')) ? Math.round(price * PCF.moneyEraK() / 166.386 * 10) / 10 : fmt(Math.round(price * PCF.moneyEraK()));
    S.budget -= price;
    ledger('Fichaje de {name}', { name: t.name }, -price);
    S.signed.push(id);
    signLogAdd('in', 'fichaje', { name: t.name, club: t.club, country: expZoneOf(t), n: price });

    /* Ojeo inferior (F3.3): un juvenil de cantera ajena entra en el filial,
       no directamente en el once. Usa la misma vía de promoción que las
       perlas propias y permanece como activo aunque el ojeador se marche. */
    if (t.scout === 'inferior') {
      if (!Array.isArray(S.youthPlus)) S.youthPlus = [];
      const yid = t.youthId || ('x-' + t.id);
      const yaExiste = youthPool().some(y => y.id === yid);
      if (!yaExiste) {
        S.youthPlus.push({
          id: yid, name: t.name, short: t.short, pos: t.pos, age: t.age,
          potential: t.potential || 70, club: t.club
        });
      }
      const key = '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.';
      addNews(key, { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'Fichajes');
      feed('secretario', key, { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'info', { open: 'fichar', arg: id });
      return true;
    }

    const used = new Set(S.squad.map(p => p.num));
    let num = 22;
    while (used.has(num)) num++;
    const signing = { id: 'f' + id, num, name: t.name, short: t.short, pos: t.pos, med: t.med, age: t.age, nat: t.nat, f: t.f || null, moral: 96, form: 95, injured: 0, signed: true, trust: VCFG().trustNew ?? 70, wage: marketWage(t.med, t.age), contractEnd: contractEndFor(t.med, t.age, t.potential || t.med, 'f' + id) };
    contractSeal(signing);
    /* El techo transportado del mercado entra también en la plantilla:
       sin él la vista previa de renovación de un protegido joven usaría
       pot=med mientras el verano lee su curva real del pack. */
    if (typeof t.potential === 'number' && isFinite(t.potential)) signing.potential = t.potential;
    S.squad.push(signing);
    /* El fichaje entra solo en la convocatoria si hay hueco; si está llena,
       el míster decide a quién deja fuera. */
    if (Array.isArray(S.squad18) && S.squad18.length < MAX_CONV) S.squad18.push('f' + id);
    const key = '¡Bombazo! {name} ficha por el {u} procedente del {club} por {n} millones.';
    addNews(key, { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'Fichajes');
    feed('secretario', key, { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'info', { open: 'fichar', arg: id });
    careerReportXP(t);
    return true;
  }

  /* Cantera: subir un juvenil al primer equipo. La media de debutante es
     baja y deriva del potencial oculto (rango junior 50-70, determinista por
     jugador); el dorsal sale de la numeración alta, como en la realidad.
     Empleados F3.1: el entrenador juvenil forma a las perlas antes del salto —
     la merma de debut respecto al potencial se reduce hasta +3 de media con
     un formador de élite (sus cuatro specs son sabores de la misma labor). */
  function promote(id) {
    const y = youthPool().find(x => x.id === id);
    if (!y || S.squad.some(p => p.id === 'y' + id)) return false;
    const used = new Set(S.squad.map(p => p.num));
    let num = 26;
    while (used.has(num)) num++;
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 131 + id.charCodeAt(i)) & 0x7fffffff;
    const fxm = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    /* F3.5: la clave unificada de la fusión manda con las cuatro históricas
       como defensa documentada — mismo número bit a bit que antes (las
       históricas se componían por máximo en esta misma línea). */
    const juvFx = Math.max(fxm.juvenil_metodo || 0, fxm.juv_tecnica || 0, fxm.juv_tactica || 0, fxm.juv_fisica || 0, fxm.juv_equilibrada || 0);
    const med = clamp(Math.round(y.potential * 0.75) - (4 - Math.round(juvFx * 3)) + (h % 3), 50, 70);
    const yp = {
      id: 'y' + id, num, name: y.name, short: y.short, pos: y.pos, med,
      age: y.age, moral: randInt(86, 94), form: randInt(90, 97), injured: 0, youth: true,
      trust: VCFG().trustNew ?? 70,
      potential: y.potential, wage: marketWage(med, y.age),
      contractEnd: contractEndFor(med, y.age, y.potential || med, 'y' + id)
    };
    contractSeal(yp);
    S.squad.push(yp);
    if (Array.isArray(S.squad18) && S.squad18.length < MAX_CONV) S.squad18.push('y' + id);
    addNews(y.potential >= 88
      ? '¡La perla {name} sube al primer equipo! En el filial llevan meses avisando de que es diferente.'
      : '{name} sube al primer equipo desde el filial. La cantera sigue dando frutos.',
      { name: y.name }, 'Cantera');
    /* F2-3: el debut del canterano es el logro de oficio de la cantera —
       experiencia por hacer para quienes lo formaron (regla 1). */
    if (S.staff2) ['cantera', 'coord_inferiores', 'entrenador_juvenil'].forEach(r => {
      if (S.staff2[r]) careerXP(S.staff2[r], CARCFG().expYouth || 2, { k: 'canterano', params: { p: y.name } });
    });
    return true;
  }

  /* ---------- gestión de empleados (mega-prompt 2026-12-10) ----------
     Despedir cuesta la indemnización y apaga sus efectos al instante (los
     fx se recalculan de la plantilla viva). El mercado ofrece tres
     candidatos por vacante, generados fresco cada vez que se consulta sin
     guardar — el candidato concreto se materializa al ficharlo. */
  function staffMarket(roleId) {
    if (!window.STAFF) return [];
    if (!S.staffMarket) S.staffMarket = {};
    if (!S.staffMarket[roleId]) S.staffMarket[roleId] = STAFF.genMarket(roleId);
    return S.staffMarket[roleId];
  }

  /* Renovación de empleados como decisión del míster (slice 14). El último
     año es contractYears === 1: la tarjeta muestra la duración determinista
     del verano y el sueldo revaluado a nivel presente antes de firmar. */
  function staffRenewalInfo(roleId) {
    if (!window.STAFF || !S.staff2 || !S.staff2[roleId]) return null;
    const emp = S.staff2[roleId];
    const targetYear = contractTargetYear();
    const lastYear = emp.contractYears === 1;
    const out = { targetYear, lastYear, refused: false, renewable: false, noRenew: !!emp.noRenew };
    if (!lastYear) return out;
    const years = STAFF.renewalYears(emp, targetYear);
    /* F2-3: con una demanda de subida encima de la mesa (dilema vivo o
       promesa pendiente), la firma honra la cifra pedida — eso es la
       revisión prometida; sin demanda, el revalúo estándar. */
    const salary = emp.raiseAsk ? emp.raiseAsk.demand : STAFF.salaryOf(emp);
    return {
      ...out,
      renewable: true,
      years,
      salary,
      delta: Math.round((salary - emp.salary) * 10) / 10,
      demand: !!emp.raiseAsk
    };
  }
  function renewStaff(roleId) {
    if (!window.STAFF || !S.staff2 || !S.staff2[roleId]) return false;
    const info = staffRenewalInfo(roleId);
    if (!info || !info.renewable) return false;
    const emp = S.staff2[roleId];
    /* La renovación se firma DURANTE el último año: ese año en curso sigue
       contando en contractYears y la extensión de 2-3 años empieza al
       expirarlo — el mismo calendario absoluto que contractEnd=targetYear+n
       en jugadores. En el verano, cuando el contador ya llegó a 0, la
       automática escribe solo esos 2-3 años futuros. */
    emp.contractYears = info.years + 1;
    emp.salary = info.salary;
    delete emp.noRenew;
    /* F2-3: la firma cierra la demanda y cumple la promesa pendiente —
       y si la marcha anunciada era por oferta y el nuevo sueldo iguala
       lo ofrecido, la rescisión se retira. */
    const prometida = !!emp.promise;
    delete emp.raiseAsk; delete emp.promise; delete emp.demandAsked;
    if (emp.exitPending && emp.exitPending.offer && emp.salary >= emp.exitPending.offer) delete emp.exitPending;
    if (prometida) emp.history.push({ ev: S.ev, type: 'promesa-cumplida' });
    /* La renovación firmada queda apuntada en el historial del profesional
       (F4.3) con la fecha real de la firma — el verano automático apunta la
       suya en seasonPass con ev null («entre temporadas», no hay jornada). */
    if (!Array.isArray(emp.history)) emp.history = [];
    emp.history.push({ ev: S.ev, type: 'renovacion', years: info.years, salary: info.salary });
    addNews('{name} ({role}) renueva su contrato con el club por {y} temporadas más.',
      { name: emp.name, role: '@' + (window.STAFFDEF ? STAFFDEF.ROLES[roleId].name : roleId), y: info.years }, 'Club');
    return true;
  }
  /* «No renovar» es un toggle reversible y sparse: solo existe la marca
     cuando el míster la ha activado; ausencia = mundo pasivo de siempre. */
  function toggleStaffNoRenew(roleId) {
    if (!window.STAFF || !S.staff2 || !S.staff2[roleId]) return null;
    const emp = S.staff2[roleId];
    if (emp.contractYears !== 1) return null;
    if (emp.noRenew) delete emp.noRenew;
    else emp.noRenew = true;
    return !!emp.noRenew;
  }

  /* ---------- investigación del árbol de aprendizajes (empleados F1) ----------
     El sistema de cursos planos murió con la migración al árbol (§E4): ya
     no se inscriben cursos — el dinero paga tiempo de estudio en cuotas
     semanales escaladas por la categoría económica del club (el mismo
     coeficiente que dimensiona el patrimonio del pack), nunca compra el
     aprendizaje ni salta requisitos. La pausa por falta de fondos es
     visible y noticiada, nunca silenciosa; cancelar pierde el progreso y
     todo lo pagado (decisión del usuario, doble clic armado en la ficha). */
  function econCoef() {
    return clamp((D.startMoney || 1500) / 1500, 0.75, 1.5);
  }

  /* null = investigable; si no, el motivo de staff.js o 'dinero' (la primera
     cuota tiene que ser asumible para empezar — después la pausa es honesta) */
  function canStartResearch(roleId, nodeId) {
    if (!window.STAFF || !S.staff2 || !S.staff2[roleId]) return 'incompatible';
    const emp = S.staff2[roleId];
    const why = STAFF.canStart(emp, nodeId);
    if (why) return why;
    const q = STAFF.researchQuote(emp, nodeId, econCoef());
    return q && q.weekly > S.money ? 'dinero' : null;
  }
  function startResearch(roleId, nodeId) {
    if (canStartResearch(roleId, nodeId)) return false;
    const emp = S.staff2[roleId];
    if (!STAFF.startResearch(emp, nodeId, econCoef(), S.ev)) return false;
    const node = window.STAFFTREE && STAFFTREE.nodes[nodeId];
    addNews('{name} comienza a investigar «{node}». El club destina {n} millones por semana a su formación.',
      { name: emp.name, node: node ? '@' + node.name : nodeId, n: emp.research.weeklyCost }, 'Club');
    return true;
  }
  function cancelResearch(roleId) {
    if (!window.STAFF || !S.staff2 || !S.staff2[roleId]) return false;
    const emp = S.staff2[roleId];
    const out = STAFF.cancelResearch(emp, S.ev);
    if (!out) return false;
    const node = window.STAFFTREE && STAFFTREE.nodes[out.nodeId];
    addNews('{name} abandona la investigación «{node}». Lo invertido ({n} millones) no se recupera.',
      { name: emp.name, node: node ? '@' + node.name : out.nodeId, n: out.paid }, 'Club');
    return true;
  }

  /* Semana de investigación de un empleado: cuota escalada con asiento en
     ledger, pausa visible si no hay fondos (reanuda sola cuando los hay) y
     completado con noticia. La última cuota se ajusta al céntimo. */
  /* El rol del empleado en staff2 — researchWeekFor solo recibe la ficha;
     el feed de la investigación va al panel de su puesto. */
  function researchRoleOf(e) {
    if (!S.staff2) return null;
    return Object.keys(S.staff2).find(r => S.staff2[r] === e) || null;
  }
  function researchWeekFor(e) {
    const r = e.research;
    if (!r) return;
    const node = window.STAFFTREE && STAFFTREE.nodes[r.nodeId];
    if (!node) { e.research = null; return; }
    const nname = '@' + node.name;
    const quota = r.leftWeeks <= 1 ? Math.round((r.costTotal - r.paid) * 10) / 10 : r.weeklyCost;
    if (S.money < quota) {
      if (!r.pausedByFunds) {
        r.pausedByFunds = true;
        const key = 'La investigación «{node}» de {name} se pausa por falta de fondos. El club no puede pagar la cuota semanal.';
        addNews(key, { node: nname, name: e.name }, 'Club');
        feed('financiero', key, { node: nname, name: e.name }, 'warn', { open: 'caja' });
      }
      return;
    }
    if (r.pausedByFunds) {
      r.pausedByFunds = false;
      addNews('La investigación «{node}» de {name} se reanuda tras la pausa por falta de fondos.',
        { node: nname, name: e.name }, 'Club');
    }
    ledger('Investigación: {node}', { node: nname }, -quota);
    r.paid = Math.round((r.paid + quota) * 10) / 10;
    const fin = STAFF.researchAdvance(e, S.ev);
    if (fin) {
      const key = '{name} ha completado la investigación «{node}». Lo aprendido ya rinde en su trabajo diario.';
      addNews(key, { name: e.name, node: nname }, 'Club');
      const role = researchRoleOf(e);
      feed(role, key, { name: e.name, node: nname }, 'info', { open: 'empleados', arg: role });
    }
  }

  /* Migración al árbol de aprendizajes (§E4): normalización al cargar sin
     subir VERSION — el precedente del repo. El informe trae las
     compensaciones de los cursos activos cancelados y se asientan aquí,
     que el ledger es de la liga. La noticia agregada solo sale cuando la
     partida traía de verdad algo que traducir; la reentrada idempotente
     (verano entre temporadas, saves ya migrados) es muda. */
  function migrateTreeHook() {
    if (!window.STAFF || !STAFF.migrateTreeLegacy) return;
    const rep = STAFF.migrateTreeLegacy(S, econCoef());
    if (!rep || !(rep.translated || rep.normalized)) return;
    rep.employees.forEach(re => {
      if (re.refund > 0) ledger('Compensación de formación: {name}', { name: re.name }, re.refund);
      if (re.researchRefund > 0) ledger('Compensación de investigación: {name}', { name: re.name }, re.researchRefund);
    });
    addNews('El club reorganiza la formación de su estructura deportiva: la experiencia acumulada queda reconocida en el nuevo sistema de aprendizaje.',
      {}, 'Club');
  }

  /* Muerte documentada de la investigación en la salida del empleado
     (F1.5, §E6): la investigación muere con él y la noticia lo dice con lo
     invertido que no se recupera — NUNCA hay reembolso, porque ese dinero
     se consumió semana a semana en su trabajo (distinto de la extinción
     por catálogo de F1.4, donde el club retira el plan y sí compensa).
     Vale para despido, retirada y salida libre; el arranque de temporada
     la reemite desde el payload con el trío nombre/nodo/pagado serializado.
     Con paid 0 la pérdida es el plan, no el dinero — plantilla propia que
     no finge una pérdida económica inexistente. */
  function researchDeathNews(name, nodeId, paid) {
    if (!nodeId) return;
    const node = window.STAFFTREE && STAFFTREE.nodes[nodeId];
    const nname = node ? '@' + node.name : nodeId;
    if (paid > 0) {
      addNews('La investigación «{node}» de {name} muere con su salida del club: los {n} millones invertidos no se recuperan.',
        { name: name, node: nname, n: paid }, 'Club');
    } else {
      addNews('La investigación «{node}» de {name} muere con su salida del club; aún no se había invertido en ella.',
        { name: name, node: nname }, 'Club');
    }
  }

  function fireStaff(roleId) {
    if (!window.STAFF || !S.staff2 || !S.staff2[roleId]) return false;
    const emp = S.staff2[roleId];
    const coste = STAFF.severance(emp);
    if (coste > S.money) return false;
    ledger('Indemnización: {role}', { role: '@' + (window.STAFFDEF ? STAFFDEF.ROLES[roleId].name : roleId) }, -coste);
    addNews('{name} deja de ser el {role} del club tras su despido. La indemnización asciende a {n} millones.',
      { name: emp.name, role: '@' + (window.STAFFDEF ? STAFFDEF.ROLES[roleId].name : roleId), n: coste }, 'Club');
    if (emp.research) researchDeathNews(emp.name, emp.research.nodeId, emp.research.paid);
    delete S.staff2[roleId];
    /* El mercado del puesto NO se regenera al despedir (F4.4): desde el
       comparador el usuario examina candidatos con el puesto aún ocupado
       y decide el reemplazo con esa verdad — regenerar la bolsa tras el
       despido sería una traición (los profesionales comparados
       desaparecerían justo al ejecutar la decisión). Los que viste son
       los que esperan: la bolsa solo se consume al fichar (hireStaff la
       borra, intacto). En el flujo anterior este borrado era código
       muerto — la bolsa solo se materializaba en vacante y fichar la
       consumía —; con el comparador se volvía dañino. */
    return true;
  }

  function hireStaff(roleId, idx) {
    if (!window.STAFF || !S.staff2) return false;
    if (S.staff2[roleId]) return false;
    const cands = staffMarket(roleId);
    const emp = cands[idx];
    if (!emp || emp.salary * 0.5 > S.money) return false; // firmar cuesta media año de traspaso de contrato
    const costeFirma = Math.round(emp.salary * 0.5 * 10) / 10;
    emp.look = STAFF.genLook(roleId);
    emp.contractYears = 3;
    S.staff2[roleId] = emp;
    /* El fichaje queda apuntado en el historial del profesional con su
       fecha real (F4.3): es el primer hito fechado de su cronología en el
       club — los titulares del arranque llevan en cambio la entrada honesta
       de «fichaje anterior al registro» que siembra migrateOrInit. */
    if (!Array.isArray(emp.history)) emp.history = [];
    emp.history.push({ ev: S.ev, type: 'fichaje', years: emp.contractYears });
    ledger('Fichaje de empleado: {role}', { role: '@' + (window.STAFFDEF ? STAFFDEF.ROLES[roleId].name : roleId) }, -costeFirma);
    addNews('{name} es el nuevo {role} del club. Firma por {y} temporadas.',
      { name: emp.name, role: '@' + (window.STAFFDEF ? STAFFDEF.ROLES[roleId].name : roleId), y: emp.contractYears }, 'Club');
    delete S.staffMarket[roleId];
    return true;
  }

  /* Paso de temporada para los empleados (F1.5): la misma implementación
     compartida que el offseason real de packboot — STAFF.seasonPass, una
     sola lógica de envejecer/avisos/retiradas/expiración/renovaciones en
     vez de las dos copias divergentes de antes. La producción real pasa por
     packboot en la transición; esto es la viva equivalente que invoca el
     harness, con las mismas plantillas de noticia que el diario del
     arranque. La investigación viva de quien sale queda documentada en
     noticia — nunca muere en silencio — y la de quien sigue cruza intacta
     (seasonPass no toca el árbol). */
  function staffSeasonEnd() {
    const vacio = { retired: [], warnings: [], renewed: [], exits: [] };
    if (!window.STAFF || !S.staff2 || !STAFF.seasonPass) return vacio;
    const res = STAFF.seasonPass(S.staff2, contractTargetYear());
    const roleName = r => (window.STAFFDEF && STAFFDEF.ROLES[r]) ? '@' + STAFFDEF.ROLES[r].name : r;
    res.retired.forEach(x => {
      addNews('{name} se retira del fútbol y deja vacante el puesto de {role}. Toca buscar sustituto.',
        { name: x.emp.name, role: roleName(x.role) }, 'Club');
      if (x.emp.research) researchDeathNews(x.emp.name, x.emp.research.nodeId, x.emp.research.paid);
    });
    res.warnings.forEach(x => {
      addNews(x.years === 1
        ? '{name} ({role}) se jubila al final de la próxima temporada. Hay que planificar la sucesión ya.'
        : '{name} ({role}) tiene previsto jubilarse en {y} temporadas.',
        { name: x.emp.name, role: roleName(x.role), y: x.years }, 'Club');
    });
    res.renewed.forEach(x => {
      addNews('{name} ({role}) renueva su contrato con el club por {y} temporadas más.',
        { name: x.emp.name, role: roleName(x.role), y: x.years }, 'Club');
    });
    res.exits.forEach(x => {
      addNews('{name} ({role}) no renueva su contrato y deja el club. El puesto queda vacante.',
        { name: x.emp.name, role: roleName(x.role) }, 'Club');
      if (x.emp.research) researchDeathNews(x.emp.name, x.emp.research.nodeId, x.emp.research.paid);
    });
    return res;
  }

  /* ---------- guardado ---------- */
  /* Grabación real: la partida cubre TODO el progreso de la liga porque el
     estado entero vive en S y se serializa. Para saber si hay algo sin
     grabar se compara la huella del estado actual con la de la última
     referencia (partida nueva, grabación o carga). La huella excluye lo
     que muta al mirar pantallas sin que haya nada real que perder:
       · view / unread — navegación de la cabecera y lectura del diario;
       · staffMarket   — el escaparate de candidatos se materializa al
         consultarlo; regenerarlo tras una recarga no pierde nada (las
         contrataciones sí cuentan: quedan en staff2 y en el ledger). */
  let savedFingerprint = null;
  function fingerprint() {
    const c = {};
    /* deskFeed queda fuera de la huella como view/unread/staffMarket: sus
       avisos nacen de hechos que ya ensucian la partida por sí mismos, y
       marcar leído un panel no es progreso que perder. El save serializa
       S entera igualmente — el feed persiste siempre que el hecho se grabó. */
    Object.keys(S).forEach(k => { if (k !== 'view' && k !== 'unread' && k !== 'staffMarket' && k !== 'deskFeed') c[k] = S[k]; });
    return JSON.stringify(c);
  }
  function unsavedProgress() {
    if (!S || savedFingerprint == null) return false;
    return fingerprint() !== savedFingerprint;
  }
  /* Diagnóstico de la huella: claves de primer nivel que divergen entre el
     estado vivo y la referencia grabada/cargada, con el primer índice de
     divergencia textual. Solo para harnesses y depuración. */
  function fpDiff() {
    if (!S || savedFingerprint == null) return { base: false, keys: [] };
    const vivo = fingerprint();
    if (vivo === savedFingerprint) return { base: true, keys: [] };
    const a = JSON.parse(savedFingerprint), b = JSON.parse(vivo);
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])]
      .filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
    const detalle = {};
    keys.slice(0, 6).forEach(k => {
      const sa = JSON.stringify(a[k]) || '', sb = JSON.stringify(b[k]) || '';
      let i = 0; while (i < Math.min(sa.length, sb.length) && sa[i] === sb[i]) i++;
      detalle[k] = { en: i, ref: sa.slice(Math.max(0, i - 30), i + 60), vivo: sb.slice(Math.max(0, i - 30), i + 60) };
    });
    return { base: true, keys, detalle };
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
      savedFingerprint = fingerprint();
      return true;
    } catch (e) { return false; }
  }
  /* ---------- partidas grabadas multihueco (estilo PCF) ----------
     Solo existen los huecos: nada escribe fuera de ellos. `pcf7-current`
     apunta por carrera al hueco activo (el último grabado o cargado) y es
     lo que init() restaura al arrancar; la clave antigua KEY solo se lee
     como migración de los saves pre-huecos. Los huecos de otra carrera se
     listan marcados y no se cargan: la misma regla anti-contaminación de
     careerId que load(). */
  const SLOT_COUNT = 8, SLOTS_INDEX = 'pcf7-slots', CURRENT_KEY = 'pcf7-current';
  const slotKey = n => `pcf7-slot-${n}`;
  function currentSlotMap() {
    try { const m = JSON.parse(localStorage.getItem(CURRENT_KEY)); return m && typeof m === 'object' ? m : {}; }
    catch (e) { return {}; }
  }
  function currentSlot() {
    return currentSlotMap()[D.careerId || 'null'] || null;
  }
  function setCurrentSlot(n) {
    const m = currentSlotMap(), k = D.careerId || 'null';
    if (n) m[k] = n; else delete m[k];
    try { localStorage.setItem(CURRENT_KEY, JSON.stringify(m)); } catch (e) { /* sin almacenamiento */ }
  }
  function readSlotIndex() {
    try { const ix = JSON.parse(localStorage.getItem(SLOTS_INDEX)); return ix && typeof ix === 'object' ? ix : {}; }
    catch (e) { return {}; }
  }
  function writeSlotIndex(ix) {
    try { localStorage.setItem(SLOTS_INDEX, JSON.stringify(ix)); } catch (e) { /* sin almacenamiento */ }
  }
  function slotOwnsCareer(meta) {
    return !meta.careerId || !D.careerId || meta.careerId === D.careerId;
  }
  function listSlots() {
    const ix = readSlotIndex(), out = [];
    for (let n = 1; n <= SLOT_COUNT; n++) {
      const meta = ix[n] || null;
      let blob = null;
      try { blob = JSON.parse(localStorage.getItem(slotKey(n)) || 'null'); } catch (e) { blob = null; }
      const career = blob && blob.careerId ? blob.careerId : (meta ? meta.careerId : null);
      out.push({
        n,
        empty: !blob || blob.version !== VERSION,
        name: meta && meta.name || '',
        date: meta && meta.date || '',
        club: meta && meta.club || '',
        season: meta && meta.season || '',
        jornada: meta && meta.jornada != null ? meta.jornada : null,
        manager: meta && meta.manager || '',
        mode: meta && meta.mode || '',
        careerId: career,
        own: !blob ? slotOwnsCareer({ careerId: career }) : (!blob.careerId || !D.careerId || blob.careerId === D.careerId)
      });
    }
    return out;
  }
  function saveSlot(n, name) {
    if (!S || n < 1 || n > SLOT_COUNT) return false;
    try {
      const blob = JSON.stringify(S);
      localStorage.setItem(slotKey(n), blob);
      setCurrentSlot(n);
      const ix = readSlotIndex();
      ix[n] = {
        name: String(name || '').trim() || `Partida ${n}`,
        date: new Date().toLocaleDateString('es-ES'),
        club: TEAM[U] && TEAM[U].name || '',
        season: D.season || '',
        jornada: Number.isFinite(S.ev) ? S.ev : null,
        /* Columna JUGADOR del diálogo PCF5 (PV-24): el mánager y el
           nivel se sellan en el índice para que «Cargar liga» los
           muestre sin abrir el blob. Los huecos escritos antes de la
           clave quedan a '·' — honestidad del índice legado. */
        manager: D.userManager || '',
        mode: D.promanager ? 'promanager' : 'manager',
        careerId: S.careerId || D.careerId || null
      };
      writeSlotIndex(ix);
      savedFingerprint = fingerprint();
      return true;
    } catch (e) { return false; }
  }
  function adoptLoaded(s) {
    S = s;
    if (window.STAFF) {
      /* Misma opción que en init (F-20): con «empleados contratados»
         apagada, un save legado sin staff2 adopta la plantilla vacía
         en vez de la siembra completa. */
      if (!S.staff2) {
        if (mgr('staffHired', true)) {
          const avg = S.squad.reduce((a, p) => a + p.med, 0) / Math.max(1, S.squad.length);
          STAFF.migrateOrInit(S, Math.round(avg));
        } else S.staff2 = {};
      }
      migrateTreeHook();
    }
    normalizeTactics(true);
    normalizeSquad18();
    normalizeTraining();
    normalizePositionTraining();
    normalizeInjuries();
    normalizeStats();
    normalizeWages();
    normalizeContracts();
    normalizeRatings();
    if (!Array.isArray(S.youthPlus)) S.youthPlus = [];
    if (!Array.isArray(S.signRefused)) S.signRefused = [];
    if (!Array.isArray(S.loanInRefused)) S.loanInRefused = [];
    if (!S.deskFeed || typeof S.deskFeed !== 'object') S.deskFeed = {};
    matchCfg();
    if (!S.transfers || typeof S.transfers !== 'object') S.transfers = { listed: {}, offers: [], seq: 0 };
    else {
      if (!S.transfers.listed || typeof S.transfers.listed !== 'object') S.transfers.listed = {};
      if (!Array.isArray(S.transfers.offers)) S.transfers.offers = [];
      if (typeof S.transfers.seq !== 'number') S.transfers.seq = S.transfers.offers.length;
    }
    /* Negociación de fichajes (F-07): migración cero — los saves sin la
       clave son partidas que nunca negociaron. */
    if (!Array.isArray(S.negotiations)) S.negotiations = [];
    if (!Array.isArray(S.duePayments)) S.duePayments = [];
    if (!S.futureSellOn || typeof S.futureSellOn !== 'object') S.futureSellOn = {};
    /* Agentes y recompra (F-28): migración cero — el save sin las claves
       es una temporada sin recompras firmadas ni llamadas de agentes. */
    if (!S.buyBack || typeof S.buyBack !== 'object') S.buyBack = {};
    if (!S.agentCalls || typeof S.agentCalls !== 'object') S.agentCalls = {};
    /* Incertidumbre del mercado (F2-1a): migración cero — el save sin
       la clave es una temporada sin investigación acumulada. */
    if (!S.know || typeof S.know !== 'object') S.know = {};
    if (!Array.isArray(S.scoutFocus)) S.scoutFocus = [];
    /* Expediciones (F2-1b): migración cero — el save sin la clave es
       una temporada sin viajes de ojeo. */
    if (!Array.isArray(S.expeditions)) S.expeditions = [];
    if (!Array.isArray(S.expFound)) S.expFound = [];
    if (!S.reports || typeof S.reports !== 'object') S.reports = {};
    if (!Array.isArray(S.expLog)) S.expLog = [];
    if (typeof S.expSeq !== 'number') S.expSeq = 0;
    /* Bandeja de decisiones (F2-2): migración cero — el save sin la
       clave es una temporada sin dilemas planteados todavía. */
    if (!Array.isArray(S.dilemmas)) S.dilemmas = [];
    if (typeof S.dilSeq !== 'number') S.dilSeq = 0;
    if (!S.dilAusterity || typeof S.dilAusterity !== 'object') S.dilAusterity = { left: 0, cut: 0 };
    /* El vestuario (F2-4): migración cero — el save sin las claves es un
       club con el capitán heredado de siempre (el de mayor liderazgo se
       siembra solo al leer la lista), sin promesas dadas ni focos
       pudriéndose, y la confianza en su base de arranque. */
    captains();
    locker();
    S.squad.forEach(p => {
      if (typeof p.trust !== 'number' || !isFinite(p.trust)) p.trust = VCFG().trustBase ?? 60;
    });
    /* Banca del club (F-09): migración cero — los saves sin la clave son
       partidas de un club que nunca pidió crédito ni invirtió. */
    if (!S.finance || typeof S.finance !== 'object') S.finance = { loans: [], inv: [], seq: 0, red: 0 };
    if (!Array.isArray(S.finance.loans)) S.finance.loans = [];
    if (!Array.isArray(S.finance.inv)) S.finance.inv = [];
    if (typeof S.finance.seq !== 'number') S.finance.seq = S.finance.loans.length + S.finance.inv.length;
    if (typeof S.finance.red !== 'number') S.finance.red = 0;
    /* La curva (F-34) se normaliza aquí y no al abrir Caja: la huella
       del save se estampa antes y una mutación perezosa la ensuciaría. */
    if (!Array.isArray(S.finance.hist)) S.finance.hist = [];
    if (!S.finance.weeks || typeof S.finance.weeks !== 'object') S.finance.weeks = {};
    if (!S.careerId && D.careerId) S.careerId = D.careerId;
    if (typeof S.career === 'undefined') S.career = null;
    /* La junta (F-11): migración cero — los saves sin la clave son
       partidas de una junta que nunca se reunió; se resiembra el
       objetivo y la confianza de apertura. */
    board();
    /* Prima por objetivo (PV-14): migración cero — el save sin la clave
       es una temporada sin prima prometida. */
    if (typeof S.bonusObj !== 'number' || !isFinite(S.bonusObj)) S.bonusObj = 0;
    /* El recinto (F-14): migración cero — el save sin la clave es un club
       que nunca obró ni midió su césped; el normalizador lo siembra. */
    stadium();
    /* Los premios (F-15): migración cero — el save sin la clave es una
       temporada sin palmarés de premios publicado; el acumulador del
       tramo en curso arranca vacío (la temporada se siguió jugando sin
       contar — honesto, no se inventa el mes en curso). */
    awards();
    /* Títulos (F-16): migración cero — el save sin la clave es una
       temporada sin campeonato celebrado; los ganados antes de la
       feature entran al palmarés por el cierre, como siempre. */
    champTitles();
    /* Prensa (F2-5): migración cero — el save sin la clave es una
       temporada sin ruido mediático medido; el termómetro arranca en
       cero y la grada en su demanda base. */
    press();
    /* Fechas FIFA (F-17): migración cero — el save sin la clave es una
       temporada que no vivió parones; se siembra y se poda a la plantilla.
       Si el save aterriza a las puertas de una ventana la llamada se
       marca ya (la carga por «Cargar liga» no pasa por init). */
    intl();
    intlWindowCheck();
    /* Pretemporada (F-18): migración cero — el save sin la clave es una
       temporada sin rodaje gestionado; la presente se sanitiza para que
       una fase a medio jugar sobreviva el save/load. */
    preseason();
    /* El libro de récords (F2-6): migración cero — el save sin la clave
       abre el libro con la siembra del pack y el archivo del payload. */
    records();
    syncWinterRoster(true);
    savedFingerprint = fingerprint();
  }
  function loadSlot(n) {
    try {
      const raw = localStorage.getItem(slotKey(n));
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s || s.version !== VERSION) return false;
      if (s.careerId && D.careerId && s.careerId !== D.careerId) return false;
      adoptLoaded(s);
      setCurrentSlot(n);
      return true;
    } catch (e) { return false; }
  }
  function deleteSlot(n) {
    try { localStorage.removeItem(slotKey(n)); } catch (e) { }
    const ix = readSlotIndex();
    if (ix[n]) { delete ix[n]; writeSlotIndex(ix); }
    if (currentSlot() === n) setCurrentSlot(null);
  }
  function anySlots() {
    return listSlots().some(s => !s.empty);
  }
  /* El save legado de la clave única (era pre-huecos): el diálogo lo
     muestra como «Partida anterior» para que «Cargar liga» siempre
     enseñe el selector aunque el usuario aún no haya grabado en hueco. */
  function legacySave() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.version !== VERSION) return null;
      const own = !s.careerId || !D.careerId || s.careerId === D.careerId;
      return {
        own,
        club: TEAM[U] && TEAM[U].name || '',
        season: D.season || '',
        jornada: Number.isFinite(s.ev) ? s.ev : null,
        manager: D.userManager || '',
        mode: D.promanager ? 'promanager' : 'manager'
      };
    } catch (e) { return null; }
  }
  function load() {
    try {
      /* Primero el hueco activo de esta carrera; si el marcador apunta a
         uno borrado o ajeno cae en la migración de la clave antigua. */
      const cur = currentSlot();
      if (cur && loadSlot(cur)) return true;
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s || s.version !== VERSION) return false;
      /* Anti-contaminación de carreras (slice 4): el save lleva la
         identidad de la carrera que lo escribió. Si ambos lados la
         conocen y no coinciden, este save es de una carrera muerta que
         pisó la misma clave de temporada+equipo — cargarlo resucitaría
         su dinero, sus resultados y su palmarés en la carrera viva.
         Rechazado, no borrado. Tolerante cuando falta en cualquiera de
         los dos lados: los legados pre-feature se adoptan (no se puede
         saber mejor) y quedan estampados al normalizar. */
      if (s.careerId && D.careerId && s.careerId !== D.careerId) return false;
      adoptLoaded(s);
      return true;
    } catch (e) { return false; }
  }
  function hasSave() {
    /* «Hay grabación» significa grabación CARGABLE por esta carrera: un
       save con careerId ajena existe en la clave pero load() lo
       rechazaría — ofrecerlo en «Cargar liga» o contarlo en el aviso de
       salida mentiría. Misma tolerancia que load(): sin id en alguno de
       los dos lados, el save legado cuenta. */
    try {
      if (listSlots().some(s => !s.empty && s.own)) return true;
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const s = JSON.parse(raw);
      if (!s || s.version !== VERSION) return false;
      if (s.careerId && D.careerId && s.careerId !== D.careerId) return false;
      return true;
    } catch (e) { return false; }
  }
  function deleteLegacy() {
    try { localStorage.removeItem(KEY); } catch (e) { /* sin almacenamiento */ }
  }
  function reset() {
    deleteLegacy();
    setCurrentSlot(null);
    newState();
  }
  function init() {
    /* Un partido abierto en memoria no sobrevive a un init/load: LIVE es
       efímero por diseño (F-22) y su S referenciado muere aquí. */
    LIVE = null;
    const loaded = load();
    if (!loaded) newState();
    /* Los planes A/B/C nacen aquí y no perezosamente: la cabecera de
       tácticas los lee directamente de tactics.plans y no debe encontrar
       la casilla vacía en una partida recién creada. */
    normalizeTactics(true);
    normalizePositionTraining();
    /* S.intl existe desde el arranque aunque la opción esté apagada:
       el save siempre lleva el registro (vacío) de las fechas FIFA. */
    intl();
    /* La configuración del partido (F-39) existe desde el arranque
       aunque el save sea legado: mismos defectos, huella limpia. */
    matchCfg();
    /* Si la temporada arranca (o el save aterriza) justo antes de una
       fecha FIFA, la llamada se marca ya — el parón no espera al tick. */
    intlWindowCheck();
    /* La siembra de la partida NUEVA no acaba en newState: intl nace
       aquí arriba (y la llamada de una ventana pegada al arranque marca
       ya jugadores), después del estampado que fijó :949 — mismo orden
       que curó a los planes A/B/C en su día. Sin este re-estampado toda
       carrera recién creada nacía «sucia» en la clave intl y «Salir»
       pedía confirmación sin progreso real (F-31, auditoría de cierre).
       La vía loaded no lo necesita: adoptLoaded estampa tras su propia
       siembra (:11520). */
    if (!loaded) savedFingerprint = fingerprint();
    return { loaded };
  }

  return {
    U, ROUNDS, WINTER_ROUND, TEAM, EVENTS, COMPS: C,
    get state() { return S; },
    get over() { return S.ev >= EVENTS.length; },
    init, save, load, hasSave, reset, unsavedProgress, fpDiff,
    listSlots, saveSlot, loadSlot, deleteSlot, deleteLegacy, anySlots, legacySave, currentSlot, SLOT_COUNT,
    team: id => TEAM[id],
    round: j => SCHEDULE[clamp(j, 0, ROUNDS - 1)],
    eventAt: i => EVENTS[clamp(i, 0, EVENTS.length - 1)],
    fixtureAt, playable, visible, nextPlayable, tieFor,
    standings, standingsAt, positionOf, pichichi, scorers, zamora,
    awardsOn, awards, awardsMonthly, awardsYearly,
    awardPlayerHonours, awardUserHonours,
    championOn, championTitles, championPending, championSeen,
    intlOn, intl, intlWindows, intlPlayer, intlWindowCheck, intlReturn,
    matchCfg, matchCfgSet, matchCfgKey, matchCfgKeysReset, MCFG_ACTIONS, MCFG_MODES,
    preseasonOn, preseason, preseasonPending, preseasonRows, preseasonList, preseasonNext,
    preseasonPlan, preseasonSkip, preseasonGate, preseasonSetRival, preseasonDrop, preseasonReseed,
    player, level, autoPick, setSlot, setFormation, userStrength,
    isConvocado, convocadosFit, toggleConvocado, autoConvocatoria, MAX_CONV, MIN_FIT_CONV,
    setTraining, autoTraining, trainingCount, trainTargetOf, ensureParams, MAX_TRAIN, TRAIN_CATS,
    setPositionTraining, setPositionTrainingPause, stopPositionTraining, positionTrainingOf, positionEvidenceOf, positionDefinition, positionTrainingEstimate, POSITION_TARGETS, POSITION_FINE_TARGETS,
    INJURY_TYPES, injuryInfo, insurePremium, isInsured, toggleInsurance, setInsuranceTier, insuranceTier,
    injuriesWeek, scopedRecovery, injuryChance, injuryPrevention, keeperFormMul,
    enduranceFormMul, formRecovery,
    wageOf, marketWage,
    statsOf, ratingsOf,
    lanesForFocus, focusForLanes, tacticalReport,
    proXiRoles, proXiAffinity, inferRole, proRoleOf, proAdvancedView,
    shootingOf, takersInXI, setTakers, proFactoryPositions,
    playNext, playOpen, liveFeed, livePeek, livePeekAll, liveSub, liveBench, livePlan, liveAdvice,
    liveArcadeGoal, liveArcadeFoul, liveArcadePenalty, liveArcadeFreekick, liveArcadeInjury, liveCommit, liveSentOff, liveMaxSubs: MAX_SUBS,
    liveMatch() { return LIVE; },
    gateEstimate, weeklyWages,
    sign, promote, buyUpgrade, fireStaff, hireStaff, staffMarket, staffSeasonEnd,
    stadium, stadiumState, stadiumCatalog, effectiveCapacity,
    stadiumMatchWear, rainAt,
    renewalInfo, renewPlayer, contractTargetYear, reputationInfo, commercialRound,
    loanOffers, loanToggle, userLoanList, loanInOffers, loanInAccept,
    loanOptOffers, loanOptExercise,
    transferList, transferUnlist, transferListed, transferSuggest,
    transferOffers, transferAccept, transferReject, transferWindowOpen,
    transferCounter, clauseOf, saleHint,
    saleValueOf,
    negotiationOpen, negotiationOffer, negotiationClause, negotiationContract,
    negotiationWalk, negotiationHint, negotiationFor: negFor,
    negotiations: negs, buyClauseOf,
    agentOf, agentFeeEff, agentCalls,
    buyBacks, buyBackList, buyBackExercise, buyBackOf,
    finance, loanTerms, loanTake, loanPayoff, loanAmortize,
    invTerms, invMake, invCancel, cashForecast,
    board, boardRead, boardStatus, boardIsDerby,
    boardCauses, boardCese, boardFired,
    boardOffers, boardOffersLoad, boardSign, boardDecided, boardPending,
    staffRenewalInfo, renewStaff, toggleStaffNoRenew,
    econCoef, canStartResearch, startResearch, cancelResearch, adviceScan,
    feed, deskFeed, feedUnread, feedRead, feedLevel, signHistory,
    visibleTransfers, scoutMed, scoutSpread, scoutRange, scoutRate, scoutCover, knowStage,
    scoutFocusToggle, scoutFocusCap, transferPrice, rivalScout, rivalSpread,
    rivalXI, rivalAspects,
    expeditionStart, expeditionCancel, expeditionFor, expeditionList,
    expeditionCap, expeditionDur, expeditionNeed, expeditionWeek, reportOf,
    dilemmas, dilemmaFor, dilemmaList, dilemmaOrdered, dilemmaPending,
    dilemmaDecide, dilemmaWeek, dilemmaSpawn,
    press, pressFans, pressFansMood, pressMatch, pressHeadline, pressConfBig, mkDilPrensa,
    gateEstimate,
    careerWeek, careerPrevOf, staffRetain, staffRetainCost,
    staffToggleUntouchable,
    liderazgoOf, captains, captainRank, captainToggle, captainAdvice,
    capLift, lockerMood, lockerWeek, promiseOffer, promiseInfo, trustOf,
    potReadEntry, potReadYouth,
    youthPool,
    records, recordTagOf, recordBook,
    fmt, clamp
  };
})();
