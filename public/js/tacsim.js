/* =========================================================================
   PC FÚTBOL 7 · REMAKE — PIZARRA Y SIMULADOR 2D DE JUGADA
   Port fiel del «Mánager Táctico 98 — Pizarra y Simulador 2D» que el usuario
   aportó en Descargas (pizarra_t_ctica_simulador_2d.html), integrado con los
   datos del juego:

   · Campo HORIZONTAL como el original: se ataca de izquierda a derecha,
     césped a franjas con viñeta, redes en las porterías y banquillos.
   · PIZARRA interactiva: arrastras tus chapas en cada fase (con balón /
     sin balón), dibujas flechas de desmarque, diagonal, repliegue y
     marcaje al hombre tirando desde la chapa, y mueves la línea de presión.
   · SIMULACIÓN en tiempo real que ejecuta lo dibujado: las flechas mandan
     en el movimiento, el marcaje pega al rival, la presión gobierna el
     robo y el desgaste. Chapas 3D con dorsal, nombre y barra de energía.
   · El once es el TUYO de verdad y el rival tu próximo oponente real.
   · Lo dibujado SE GUARDA en la táctica avanzada (runs/marking/positions):
     es el mismo dibujo que gobierna el partido y las otras pestañas.

   No es el motor del partido ni una predicción: es la pizarra en movimiento.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.tacsim = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const t = (k, p) => (PCF.i18n ? PCF.i18n.t(k, p) : k);

  let cfg = null;          // configuración vigente (participantes, kits, live)
  let dom = null;          // referencias de la vista montada
  let st = null;           // estado de la simulación
  let board = null;        // estado de la pizarra (modo, fase, herramienta)
  let raf = null;
  let lastTs = 0;
  let orphanSince = 0;

  const SPEED_STEPS = [1, 2, 4];

  /* ---------- roles del laboratorio ----------
     Catálogo portado del original: cada rol lleva su icono de chapa y su
     desgaste físico por minuto de simulación. En esta primera época el rol
     se INFIERE de la demarcación y los params reales del jugador (no hay
     selector — eso es territorio de la letra b) y gobierna el desgaste:
     es una lectura honesta del perfil, no una etiqueta decorativa. */
  const ROLES = {
    POR: { icon: '🧤', drain: 0.18 },
    LIB: { icon: '⚡', drain: 0.30 },
    MAR: { icon: '🛡️', drain: 0.62 },
    SAL: { icon: '📐', drain: 0.68 },
    CAR: { icon: '🚄', drain: 1.25 },
    PIV: { icon: '⚓', drain: 0.85 },
    TOD: { icon: '🔋', drain: 1.32 },
    ORG: { icon: '🧭', drain: 0.78 },
    EXA: { icon: '🏹', drain: 1.05 },
    EXI: { icon: '✂️', drain: 1.00 },
    ENG: { icon: '🎩', drain: 0.85 },
    OBJ: { icon: '🗼', drain: 0.72 },
    CAZ: { icon: '🎯', drain: 0.88 },
    F9:  { icon: '🔮', drain: 0.94 },
  };

  /* Inferencia determinista por demarcación + params reales. Los params del
     juego se leen como los del original: VEL≈VE, RES≈RE, DEF≈EN, PAS≈PA,
     REG≈AG, REM≈TI. baseX es la anchura vertical del sistema (0-100):
     los extremos son los jugadores de banda. Sin params (rival desconocido
     no aplica: los roles solo se pintan en tus chapas) cae a la lectura
     posicional más simple. */
  function inferRole(u) {
    const p = u.prm || {};
    const g = k => Number(p[k] ?? u.med ?? 70);
    const wide = u.baseX <= 24 || u.baseX >= 76;
    if (u.pos === 'POR') return g('VE') >= 76 ? 'LIB' : 'POR';
    if (u.pos === 'DEF') {
      if (wide) return 'CAR';
      return g('PA') >= g('EN') + 4 ? 'SAL' : 'MAR';
    }
    if (u.pos === 'MED') {
      if (wide) return g('VE') >= g('AG') + 2 ? 'EXA' : 'EXI';
      /* vertical: y=90 es la portería propia — baseY grande es mediocentro
         de contención, baseY pequeña mediapunta */
      if (u.baseY >= 54) {
        if (g('EN') >= g('PA') - 2) return 'PIV';
        return g('RE') >= 82 ? 'TOD' : 'PIV';
      }
      if (u.baseY <= 38 && g('PA') >= 78) return 'ENG';
      if (g('PA') >= 82) return 'ORG';
      return g('RE') >= 82 ? 'TOD' : 'ORG';
    }
    // DEL: los de banda leen extremo; los centrales perfil de remate/pase
    if (wide) return g('VE') >= g('AG') + 2 ? 'EXA' : 'EXI';
    if (g('PA') >= 82 && g('PA') >= g('TI')) return 'F9';
    return g('FE') >= g('TI') + 2 ? 'OBJ' : 'CAZ';
  }

  function roleOf(u) {
    if (!u.role) u.role = inferRole(u);
    return u.role;
  }

  /* ---------- coordenadas ----------
     Dentro del simulador todo es horizontal normalizado 0-1:
       x = dirección de ataque del usuario (0 portería propia, 1 la rival)
       y = anchura (0 banda superior, 1 banda inferior)
     El juego guarda las posiciones en vertical 0-100 (x anchura,
     y pequeño = ataque del usuario). La conversión es una rotación:
       hx = 1 - vy/100      hy = vx/100
     y sirve igual para los rivales porque su espejo ya viene invertido. */
  const v2h = (vx, vy) => ({ x: 1 - vy / 100, y: vx / 100 });
  const hRun2v = (dxh, dyh) => ({ dx: Math.round(dyh * 100), dy: Math.round(-dxh * 100) });

  /* ---------- construcción del estado ---------- */
  function freshSim(c) {
    const pos = positions();
    const users = c.users.map((u, i) => u && ({
      ...u, idx: i, x: pos.attack[i].x, y: pos.attack[i].y, pulse: 0, energy: 100
    }));
    const opps = c.opp.players.map((o, i) => {
      const h = v2h(o.baseX, o.baseY);
      return { ...o, idx: i, x: h.x, y: h.y, baseHx: h.x, baseHy: h.y, pulse: 0 };
    });
    const s = {
      minute: 0, scoreH: 0, scoreA: 0,
      possTicksH: 50, possTicksA: 50,
      shotsH: 0, shotsA: 0,
      bigH: 0, bigA: 0,
      possession: 'h',
      speed: 1, paused: false, finished: false,
      celebrate: 0, celebrateSide: null,
      halfNoted: false,
      users, opps,
      ball: { x: 0.5, y: 0.5, vx: 0, vy: 0, owner: null, target: null, timer: 0.6, trail: [] },
      log: [], logVer: 0,
      lastStealLog: -8,
    };
    let opener = users.findIndex(u => u && u.pos === 'MED');
    if (opener < 0) opener = users.findIndex(Boolean);
    s.ball.owner = { side: 'h', idx: Math.max(0, opener) };
    const oc = users[Math.max(0, opener)];
    if (oc) { s.ball.x = oc.x; s.ball.y = oc.y; }
    return s;
  }

  function pushLog(html, kind = 'info') {
    if (!st) return;
    st.log.unshift({ min: Math.floor(st.minute), html, kind });
    if (st.log.length > 34) st.log.pop();
    st.logVer++;
  }

  /* ---------- carriles de ataque ----------
     lanes[0] banda superior, [1] carril central, [2] banda inferior del
     horizontal. El estado de verdad vive en tactics.advanced.lanes (lo
     edita el míster en la pizarra con un clic en el tercio) y focus es su
     proyección para el partido — la sincronía la mantiene league.js. */
  function lanes() {
    const l = adv().lanes;
    return Array.isArray(l) && l.length === 3 ? l : [true, true, true];
  }
  const laneIdx = y => (y < 1 / 3 ? 0 : y < 2 / 3 ? 1 : 2);

  /* ---------- el dibujo: posiciones por fase y flechas ----------
     Vive en tactics.advanced para que el mismo dibujo gobierne el partido:
       simpos = { attack: {slot:{x,y}}, defense: {...} }  (horizontal 0-1,
                 solo lo que el míster arrastró fuera de su sitio base)
       runs.attack/defense[slot] = {dx,dy} en unidades de campo vertical
                 (lo que el motor del partido ya consume) — las flechas de
                 desmarque/diagonal/repliegue se vuelcan aquí al dibujarlas
       marking[slot] 0/1/2 — la flecha de marcaje es el individual (2)
       simarrows = { attack: {slot:{type,toX,toY}}, defense: {...} } — la
                 flecha tal cual se dibujó (tipo y punta), para repintarla
                 igual al volver y conservar la diagonal frente al desmarque
       simmark[slot] = índice del rival marcado */
  function adv() { return cfg && cfg.live ? cfg.live() : {}; }

  function positions() {
    const a = adv();
    const sp = a.simpos || {};
    const out = { attack: {}, defense: {} };
    cfg.users.forEach((u, i) => {
      if (!u) return;
      const base = v2h(u.baseX, u.baseY);
      const defBase = u.pos === 'POR'
        ? { x: base.x, y: base.y }
        : { x: clamp(base.x - 0.20, 0.05, 0.9), y: clamp(0.5 + (base.y - 0.5) * 0.82, 0.06, 0.94) };
      out.attack[i] = (sp.attack && sp.attack[i]) || base;
      out.defense[i] = (sp.defense && sp.defense[i]) || defBase;
    });
    return out;
  }

  /* flechas efectivas: las dibujadas en la pizarra (simarrows) o derivadas
     de los runs guardados en otras pestañas */
  function arrowsOf() {
    const a = adv();
    const out = { attack: {}, defense: {} };
    const pos = positions();
    ['attack', 'defense'].forEach(phase => {
      const bag = (a.simarrows && a.simarrows[phase]) || {};
      Object.keys(bag).forEach(k => { out[phase][k] = bag[k]; });
      const runs = (a.runs && a.runs[phase]) || {};
      Object.keys(runs).forEach(k => {
        if (out[phase][k] || !runs[k]) return;
        const p = pos[phase][k];
        if (!p) return;
        // del vector vertical al desplazamiento horizontal de la pizarra
        const dxh = -runs[k].dy / 100, dyh = runs[k].dx / 100;
        out[phase][k] = {
          type: phase === 'attack' ? 'run' : 'back',
          toX: clamp(p.x + dxh, 0.04, 0.96), toY: clamp(p.y + dyh, 0.06, 0.94)
        };
      });
    });
    return out;
  }

  function persist() {
    // vuelca el dibujo de la pizarra al modelo de táctica avanzada
    if (!cfg || !cfg.live) return;
    const a = cfg.live();
    if (!a.simarrows) a.simarrows = { attack: {}, defense: {} };
    if (!a.simpos) a.simpos = { attack: {}, defense: {} };
    if (PCF.league && PCF.league.saveTactics) PCF.league.saveTactics();
    else if (window.L && L.saveTactics) L.saveTactics();
  }

  function pressureX() {
    // la línea de presión se deriva del slider «línea» de la táctica (0-3):
    // cuanto más alta la línea, más lejos de tu portería sale el equipo
    const line = clamp(Number(adv().line || 0), 0, 3);
    return 0.26 + line * 0.13;
  }

  /* ---------- configuración y montaje ---------- */
  function configure(c) {
    cfg = c;
    if (!board || board.sig !== c.sig) {
      board = {
        sig: c.sig,
        mode: 'board',          // 'board' edición | 'sim' simulación
        phase: 'attack',        // fase que se edita/contempla
        tool: 'move',           // move | run | cut | back | mark
        drag: null,             // arrastre vivo
        hover: -1,
      };
      st = null;
    }
    if (!st) {
      st = freshSim(c);
      pushLog(t('Saque inicial: tus chapas ejecutan el dibujo activo contra {team}.', { team: c.opp.name }), 'info');
    }
    return st;
  }

  function mount(root) {
    dom = {
      root,
      canvas: root.querySelector('[data-tsim-canvas]'),
      clock: root.querySelector('[data-tsim-clock]'),
      score: root.querySelector('[data-tsim-score]'),
      possH: root.querySelector('[data-tsim-poss-h]'),
      possA: root.querySelector('[data-tsim-poss-a]'),
      possBar: root.querySelector('[data-tsim-poss-bar]'),
      shotsH: root.querySelector('[data-tsim-shots-h]'),
      shotsA: root.querySelector('[data-tsim-shots-a]'),
      bigH: root.querySelector('[data-tsim-big-h]'),
      bigA: root.querySelector('[data-tsim-big-a]'),
      clockLive: root.querySelector('[data-tsim-clock]'),
      log: root.querySelector('[data-tsim-log]'),
      play: root.querySelector('[data-tsim-play]'),
      speeds: [...root.querySelectorAll('[data-tsim-speed]')],
      badge: root.querySelector('[data-tsim-badge]'),
      tools: [...root.querySelectorAll('[data-tsim-tool]')],
      phases: [...root.querySelectorAll('[data-tsim-phase]')],
      modeBtns: [...root.querySelectorAll('[data-tsim-mode]')],
      boardBar: root.querySelector('[data-tsim-boardbar]'),
      simBar: root.querySelector('[data-tsim-simbar]'),
      roles: root.querySelector('[data-tsim-roles]'),
      logVer: -1,
    };
    orphanSince = 0;
    if (dom.canvas && !dom.canvas._tsimBound) {
      dom.canvas._tsimBound = true;
      dom.canvas.addEventListener('mousedown', e => pointerDown(e.clientX, e.clientY));
      window.addEventListener('mousemove', e => pointerMove(e.clientX, e.clientY));
      window.addEventListener('mouseup', pointerUp);
      dom.canvas.addEventListener('touchstart', e => {
        if (e.touches.length) { e.preventDefault(); pointerDown(e.touches[0].clientX, e.touches[0].clientY); }
      }, { passive: false });
      window.addEventListener('touchmove', e => {
        if (board && board.drag && e.touches.length) { e.preventDefault(); pointerMove(e.touches[0].clientX, e.touches[0].clientY); }
      }, { passive: false });
      window.addEventListener('touchend', pointerUp);
    }
    renderRoles();
    syncControls();
    renderLog();
    tick0();
    ensureLoop();
  }

  /* ---------- interacción de pizarra (modo board) ---------- */
  function canvasNorm(clientX, clientY) {
    const rect = dom.canvas.getBoundingClientRect();
    return {
      x: clamp((clientX - rect.left) / rect.width, 0.02, 0.98),
      y: clamp((clientY - rect.top) / rect.height, 0.03, 0.97),
    };
  }

  function hitUser(nx, ny, radius = 0.042) {
    const pos = positions()[board.phase];
    for (let i = 10; i >= 0; i--) {
      const p = pos[i];
      if (!p || !cfg.users[i]) continue;
      // el campo es más ancho que alto: el golpeo se mide con la proporción
      if (Math.hypot((p.x - nx) * 1.5, p.y - ny) <= radius) return i;
    }
    return -1;
  }

  function hitOpp(nx, ny, radius = 0.055) {
    if (!st) return null;
    for (let i = st.opps.length - 1; i >= 0; i--) {
      const o = st.opps[i];
      if (Math.hypot((o.baseHx - nx) * 1.5, o.baseHy - ny) <= radius) return o;
    }
    return null;
  }

  function pointerDown(cx, cy) {
    if (!board || board.mode !== 'board' || !dom || !dom.canvas) return;
    const { x, y } = canvasNorm(cx, cy);
    // 1. la línea de presión se arrastra en la fase sin balón
    if (board.phase === 'defense' && Math.abs(x - pressureX()) < 0.022) {
      board.drag = { type: 'pressure' };
      return;
    }
    const idx = hitUser(x, y);
    if (idx >= 0) {
      board.drag = { type: board.tool === 'move' ? 'player' : 'arrow', idx, sx: x, sy: y, cx: x, cy: y };
      return;
    }
    /* 2. clic en un carril horizontal con la herramienta de mover en la
       fase con balón: conmuta ese pasillo de ataque — el gesto del
       original. lanes es el estado de verdad y league.js resincroniza la
       orientación del ataque (focus) en el mismo gesto. */
    if (board.phase === 'attack' && board.tool === 'move') {
      const li = laneIdx(y);
      const L2 = PCF.league || window.L;
      if (L2 && L2.toggleAdvLane) {
        const on = L2.toggleAdvLane(li);
        /* persiste con la grabación normal del juego, como todo lo demás
           de tactics.advanced — no hay grabación oculta en el laboratorio */
        const names = ['Banda izquierda', 'Carril central', 'Banda derecha'];
        pushLog(on
          ? t('{lane} iluminada como pasillo preferente.', { lane: t(names[li]) })
          : t('{lane} apagada: el ataque ya no la prioriza.', { lane: t(names[li]) }), 'lane');
        if (st) st.logVer++;
      }
    }
  }

  function pointerMove(cx, cy) {
    if (!board || !dom || !dom.canvas) return;
    if (board.mode !== 'board') return;
    const { x, y } = canvasNorm(cx, cy);
    if (!board.drag) { board.hover = hitUser(x, y); return; }
    const d = board.drag;
    d.cx = x; d.cy = y;
    if (d.type === 'player') {
      const a = adv();
      if (!a.simpos) a.simpos = { attack: {}, defense: {} };
      if (!a.simpos[board.phase]) a.simpos[board.phase] = {};
      a.simpos[board.phase][d.idx] = { x: clamp(x, 0.04, 0.96), y: clamp(y, 0.06, 0.94) };
    } else if (d.type === 'pressure') {
      const line = clamp(Math.round((x - 0.26) / 0.13), 0, 3);
      if (line !== adv().line) adv().line = line;
    }
  }

  function pointerUp() {
    if (!board || !board.drag) return;
    const d = board.drag;
    board.drag = null;
    /* clic corto con la herramienta de mover (sin arrastre): selecciona la
       chapa y abre su ficha de inspección — el gesto del original. Un
       segundo clic en la misma la cierra; clic en el vacío deselecciona. */
    if (d.type === 'player') {
      const moved = Math.hypot((d.cx - d.sx) * 1.5, d.cy - d.sy);
      if (moved < 0.02) board.sel = (board.sel === d.idx) ? null : d.idx;
      else board.sel = null;
      return;
    }
    if (d.type === 'pressure' || d.type == null) {
      if (d.type == null) board.sel = null;
      return;
    }
    if (d.type !== 'arrow') return;
    const pos = positions()[board.phase][d.idx];
    if (!pos) return;
    const dist = Math.hypot((d.cx - pos.x) * 1.5, d.cy - pos.y);
    if (dist < 0.05) return; // tirón demasiado corto: no es flecha
    const a = adv();
    if (!a.simarrows) a.simarrows = { attack: {}, defense: {} };
    if (!a.simarrows[board.phase]) a.simarrows[board.phase] = {};
    if (!a.runs) a.runs = { attack: {}, defense: {} };
    if (!a.runs[board.phase]) a.runs[board.phase] = {};
    const bag = a.simarrows[board.phase];

    if (board.tool === 'mark') {
      const oppT = hitOpp(d.cx, d.cy, 0.075);
      if (!oppT) return; // el marcaje nace sobre un rival fantasma o no es nada
      bag[d.idx] = { type: 'mark', oppIdx: oppT.idx };
      if (!a.marking) a.marking = {};
      a.marking[d.idx] = 2; // marcaje individual: lo que el partido entiende
      pushLog(t('{p} fijado en marcaje al hombre sobre {o}.', { p: cfg.users[d.idx].name, o: oppT.name || ('#' + oppT.num) }), 'mark');
    } else {
      const arr = { type: board.tool, toX: clamp(d.cx, 0.04, 0.96), toY: clamp(d.cy, 0.06, 0.94) };
      bag[d.idx] = arr;
      // el partido lee el vector en unidades de campo vertical
      const v = hRun2v(arr.toX - pos.x, arr.toY - pos.y);
      a.runs[board.phase][d.idx] = v;
      const names = { run: 'Desmarque', cut: 'Diagonal', back: 'Repliegue' };
      pushLog(t('{kind} de {p} dibujado en la pizarra.', { kind: t(names[board.tool] || 'Desmarque'), p: cfg.users[d.idx].name }), 'board');
    }
    if (st) st.logVer++;
  }

  /* borrar la flecha de una chapa: clic corto con herramienta de flecha */
  function clearArrow(phase, idx) {
    const a = adv();
    if (a.simarrows && a.simarrows[phase]) delete a.simarrows[phase][idx];
    if (a.runs && a.runs[phase]) delete a.runs[phase][idx];
    if (phase === 'defense' && a.marking && a.marking[idx] === 2) delete a.marking[idx];
  }

  /* ---------- paso de simulación (horizontal: se ataca a la derecha) ---------- */
  function step(dt) {
    if (!st || board.mode !== 'sim' || st.paused || st.speed === 0 || st.finished) return;
    const sdt = dt * st.speed;
    if (st.celebrate > 0) { st.celebrate -= dt; return; }

    st.minute += sdt * 1.45;
    if (!st.halfNoted && st.minute >= 45) {
      st.halfNoted = true;
      pushLog(t('Descanso de la jugada: el dibujo se revisa en la banda.'), 'info');
    }
    if (st.minute >= 90) {
      st.minute = 90;
      st.finished = true;
      st.speed = 0;
      pushLog(t('Final de la simulación: {h} {sh}-{sa} {a}.', {
        h: cfg.userShort, sh: st.scoreH, sa: st.scoreA, a: cfg.opp.short
      }), 'end');
      if (PCF.audio && PCF.audio.fx) PCF.audio.fx.whistle();
      syncControls();
      return;
    }

    const ball = st.ball;
    const mine = st.possession === 'h';
    const pos = positions();
    const arrows = arrowsOf();
    if (mine) st.possTicksH += sdt * 10; else st.possTicksA += sdt * 10;

    /* desgaste: la presión alta cuesta piernas y el ROL marca el ritmo —
       un todoterreno o un carrilero funden mucho antes que un pivote
       posicional (staminaDrain del catálogo del original) */
    const pressFactor = 0.65 + pressureX() * 0.95;
    st.users.forEach(u => {
      if (!u) return;
      const roleDrain = (ROLES[roleOf(u)] || {}).drain ?? 0.9;
      u.energy = Math.max(12, u.energy - roleDrain * pressFactor * 0.34 * sdt);
    });

    /* tus chapas: el dibujo manda */
    st.users.forEach(u => {
      if (!u) return;
      if (u.pulse > 0) u.pulse = Math.max(0, u.pulse - dt * 3.5);
      const phase = mine ? 'attack' : 'defense';
      const base = pos[phase][u.idx] || pos.attack[u.idx];
      let tx = base.x + (ball.x - 0.5) * 0.14;
      let ty = base.y + (ball.y - 0.5) * 0.12;
      const arr = arrows[phase][u.idx];
      if (arr) {
        if (mine && (arr.type === 'run' || arr.type === 'cut')) {
          const wave = 0.58 + 0.42 * Math.sin(st.minute * 0.85 + u.idx);
          tx = tx * (1 - wave) + arr.toX * wave;
          ty = ty * (1 - wave) + arr.toY * wave;
        } else if (!mine && arr.type === 'back') {
          tx = tx * 0.32 + arr.toX * 0.68;
          ty = ty * 0.32 + arr.toY * 0.68;
        } else if (!mine && arr.type === 'mark') {
          const target = st.opps[arr.oppIdx];
          if (target) {
            tx = target.x + 0.024; // lado de gol propio (a su derecha)
            ty = target.y + (u.y > target.y ? 0.014 : -0.014);
          }
        }
      }

      if (mine && ball.owner && ball.owner.side === 'h' && ball.owner.idx === u.idx) {
        // el portador conduce hacia la portería rival (a la derecha)
        tx = Math.min(0.9, u.x + 0.042);
      }
      if (!mine && u.pos !== 'POR') {
        // presión sobre el portador según la intensidad del seguimiento
        const inten = clamp(Number((adv().ball || {})[u.pos] ?? 1), 0, 3) / 3;
        const dBall = Math.hypot((u.x - ball.x) * 1.5, u.y - ball.y);
        if (inten > 0 && dBall < 0.17 && ball.x < pressureX() + 0.12) {
          tx = ball.x + 0.015;
          ty = ball.y;
        }
      }
      tx = clamp(tx, 0.04, 0.95); ty = clamp(ty, 0.06, 0.94);
      const speedStat = ((u.ve || 70) / 84) * (0.65 + 0.35 * (u.energy / 100));
      const rate = Math.min(1, sdt * 2.4 * speedStat);
      u.x += (tx - u.x) * rate;
      u.y += (ty - u.y) * rate;
    });

    /* rivales: bloque espejo — atacan hacia la izquierda */
    st.opps.forEach(o => {
      if (o.pulse > 0) o.pulse = Math.max(0, o.pulse - dt * 3.5);
      let tx, ty;
      if (!mine) {
        tx = o.baseHx - 0.19 + (ball.x - 0.5) * 0.15;
        ty = o.baseHy + (ball.y - 0.5) * 0.18;
        if (ball.owner && ball.owner.side === 'a' && ball.owner.idx === o.idx) {
          tx = Math.max(0.1, o.x - 0.045);
        }
      } else {
        tx = o.baseHx + 0.05 + (ball.x - 0.5) * 0.12;
        ty = o.baseHy + (ball.y - 0.5) * 0.14;
        const dBall = Math.hypot((o.x - ball.x) * 1.5, o.y - ball.y);
        if (dBall < 0.14 && o.pos !== 'POR') {
          tx = tx * 0.35 + (ball.x + 0.012) * 0.65;
          ty = ty * 0.35 + ball.y * 0.65;
        }
      }
      tx = clamp(tx, 0.05, 0.96); ty = clamp(ty, 0.06, 0.94);
      const rate = Math.min(1, sdt * 2.0);
      o.x += (tx - o.x) * rate;
      o.y += (ty - o.y) * rate;
    });

    /* balón */
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();
    const ownerChip = ball.owner
      ? (ball.owner.side === 'h' ? st.users[ball.owner.idx] : st.opps[ball.owner.idx])
      : null;

    if (ownerChip) {
      ball.x = ownerChip.x + (ball.owner.side === 'h' ? 0.015 : -0.015);
      ball.y = ownerChip.y;
      ball.timer -= sdt;

      // robo en presión
      const rivals = ball.owner.side === 'h' ? st.opps : st.users;
      let presser = null, pd = 99;
      rivals.forEach(r => {
        if (!r || r.pos === 'POR') return;
        const d = Math.hypot((r.x - ball.x) * 1.5, r.y - ball.y);
        if (d < pd) { pd = d; presser = r; }
      });
      if (presser && pd < 0.034) {
        let steal;
        if (ball.owner.side === 'a') {
          const arr = (arrowsOf().defense || {})[presser.idx];
          const marked = arr && arr.type === 'mark';
          const inten = clamp(Number((adv().ball || {})[presser.pos] ?? 1), 0, 3);
          steal = (marked ? 0.16 : 0.075) + inten * 0.02 + pressureX() * 0.04;
        } else {
          steal = 0.075;
        }
        if (Math.random() < steal * sdt * 11) {
          st.possession = ball.owner.side === 'h' ? 'a' : 'h';
          ball.owner = { side: st.possession, idx: presser.idx };
          presser.pulse = 1;
          ball.timer = rnd(0.45, 0.85);
          if (st.possession === 'h' && st.minute - st.lastStealLog > 5) {
            st.lastStealLog = st.minute;
            pushLog(t('{p} recupera el balón en la presión.', { p: presser.name }), 'steal');
          }
          return;
        }
      }

      if (ball.timer <= 0) {
        if (ball.owner.side === 'h') decideUser(ownerChip);
        else decideOpp(ownerChip);
        return;
      }
    } else {
      ball.x += ball.vx * sdt * 0.52;
      ball.y += ball.vy * sdt * 0.52;
      if (ball.target) {
        const rec = ball.target.side === 'h' ? st.users[ball.target.idx] : st.opps[ball.target.idx];
        if (rec && Math.hypot((ball.x - rec.x) * 1.5, ball.y - rec.y) < 0.034) {
          ball.owner = { ...ball.target };
          ball.target = null;
          ball.timer = rnd(0.4, 0.9);
          rec.pulse = 0.6;
        }
      }
      if (ball.x < 0.02 || ball.x > 0.98 || ball.y < 0.02 || ball.y > 0.98) {
        const side = st.possession === 'h' ? 'a' : 'h';
        st.possession = side;
        const bag = side === 'h' ? st.users : st.opps;
        const def = bag.findIndex(p => p && p.pos === 'DEF');
        ball.owner = { side, idx: def >= 0 ? def : 1 };
        ball.target = null;
        ball.timer = 0.7;
      }
    }
  }

  function launchPass(tx, ty, target) {
    const ball = st.ball;
    const dx = tx - ball.x, dy = ty - ball.y;
    const dist = Math.max(0.04, Math.hypot(dx, dy));
    ball.vx = dx / dist;
    ball.vy = dy / dist;
    ball.owner = null;
    ball.target = target;
  }

  /* el carril solo manda cuando PRIORIZA: con los tres encendidos el ataque
     es mixto y no hay pasillo preferente — el bonus nace de la elección,
     no de la bombilla. Es la regla que hace que apagar un carril duela y
     que encender solo uno se note en la circulación. */
  const lanePrioriza = (lns, li) => lns[li] && !(lns[0] && lns[1] && lns[2]);

  /* pase tuyo: progresar hacia la derecha, premiar el pasillo priorizado
     y a quien tiene flecha de desmarque dibujada — la lectura fina del
     original: el carril activo manda en la circulación */

  function decideUser(holder) {
    if (holder.x > 0.77 && Math.abs(holder.y - 0.5) < 0.27) { shootUser(holder); return; }
    const lns = lanes();
    const arrows = arrowsOf().attack;
    let best = null, bestScore = -99;
    st.users.forEach(c => {
      if (!c || c.idx === holder.idx || c.pos === 'POR') return;
      const progress = (c.x - holder.x) * 0.95;
      const laneBonus = lanePrioriza(lns, laneIdx(c.y)) ? 0.32 : 0;
      const arr = arrows[c.idx];
      const arrowBonus = arr && (arr.type === 'run' || arr.type === 'cut') ? 0.28 : 0;
      const score = progress + laneBonus + arrowBonus + Math.random() * 0.32;
      if (score > bestScore) { bestScore = score; best = c; }
    });
    if (!best) return;
    holder.pulse = 1;
    launchPass(best.x, best.y, { side: 'h', idx: best.idx });
  }

  function decideOpp(holder) {
    if (holder.x < 0.23 && Math.abs(holder.y - 0.5) < 0.27) { shootOpp(holder); return; }
    let best = null, bestScore = -99;
    st.opps.forEach(c => {
      if (c.idx === holder.idx || c.pos === 'POR') return;
      const progress = (holder.x - c.x) / 0.26; // progresan hacia la izquierda
      const score = progress + Math.random() * 0.7;
      if (score > bestScore) { bestScore = score; best = c; }
    });
    if (!best) return;
    holder.pulse = 1;
    launchPass(best.x, best.y, { side: 'a', idx: best.idx });
  }

  function keeperOf(side) {
    const bag = side === 'h' ? st.users : st.opps;
    return bag.find(p => p && p.pos === 'POR') || bag.find(Boolean) || bag[0];
  }

  function shootUser(shooter) {
    const ball = st.ball;
    st.shotsH++;
    shooter.pulse = 1.2;
    const gk = keeperOf('a');
    const ti = shooter.ti || shooter.med;
    const arr = (arrowsOf().attack || {})[shooter.idx];
    /* el pasillo priorizado también manda en el remate: +0.08 del original —
       solo cuando la táctica elige pasillo, no con el campo entero abierto */
    const lns = lanes();
    const laneBonus = lanePrioriza(lns, laneIdx(shooter.y)) ? 0.08 : 0;
    const chance = clamp(0.24 + (ti - (gk.med + 4)) * 0.009 + (arr ? 0.05 : 0) + laneBonus, 0.06, 0.52);
    /* ocasión clara: la que supera con claridad lo normal (~0.31 con un
       delantero top sin dibujo). A 0.40 solo la alcanza la jugada bien
       ejecutada de pizarra — flecha y carril trabajando juntos — que es
       exactamente lo que la estadística tiene que premiar. */
    if (chance > 0.40) st.bigH++;
    ball.x = 0.985; ball.y = 0.5 + rnd(-0.04, 0.04);
    ball.owner = null; ball.target = null;
    if (Math.random() < chance) {
      st.scoreH++;
      st.celebrate = 1.7; st.celebrateSide = 'h';
      pushLog(t('¡Gol de {p}! La jugada de pizarra entra limpia.', { p: shooter.name }), 'goal');
      if (PCF.audio && PCF.audio.fx) PCF.audio.fx.goal();
      kickoff('a');
    } else {
      pushLog(Math.random() < 0.5
        ? t('Paradón de {p} al remate de {s}.', { p: gk.name || cfg.opp.short, s: shooter.name })
        : t('Remate de {p} que se marcha fuera por poco.', { p: shooter.name }), 'chance');
      giveToKeeper('a');
    }
  }

  function shootOpp(shooter) {
    const ball = st.ball;
    st.shotsA++;
    shooter.pulse = 1.2;
    const gk = keeperOf('h');
    const po = (gk && gk.med ? gk.med : 70) + 5;
    let marked = false;
    st.users.forEach(u => {
      if (!u) return;
      const arr = (arrowsOf().defense || {})[u.idx];
      if (arr && arr.type === 'mark' && Math.hypot((u.x - shooter.x) * 1.5, u.y - shooter.y) < 0.12) marked = true;
    });
    const chance = clamp(0.21 + (shooter.med - po) * 0.009 - (marked ? 0.09 : 0) - pressureX() * 0.15, 0.04, 0.48);
    /* ocasión clara rival: la base sin castigo defensivo es 0.21 — por
       encima de 0.20 significa que el delantero se plantó solo: ni tu
       marcaje ni tu presión llegaron. Es la señal defensiva que importa. */
    if (chance > 0.20) st.bigA++;
    ball.x = 0.015; ball.y = 0.5 + rnd(-0.04, 0.04);
    ball.owner = null; ball.target = null;
    if (Math.random() < chance) {
      st.scoreA++;
      st.celebrate = 1.7; st.celebrateSide = 'a';
      pushLog(t('Gol de {team}: el repliegue llega tarde.', { team: cfg.opp.name }), 'goal');
      kickoff('h');
    } else {
      pushLog(Math.random() < 0.5
        ? t('Paradón de {p}: sostiene el dibujo.', { p: gk.name })
        : t('El remate de {team} se pierde alto.', { team: cfg.opp.short }), 'save');
      giveToKeeper('h');
    }
  }

  function giveToKeeper(side) {
    const bag = side === 'h' ? st.users : st.opps;
    const gi = bag.findIndex(p => p && p.pos === 'POR');
    st.possession = side;
    st.ball.owner = { side, idx: gi >= 0 ? gi : 0 };
    st.ball.target = null;
    st.ball.timer = 0.75;
  }

  function kickoff(side) {
    const bag = side === 'h' ? st.users : st.opps;
    const mi = bag.findIndex(p => p && p.pos === 'MED');
    st.possession = side;
    st.ball.owner = { side, idx: mi >= 0 ? mi : 5 };
    st.ball.target = null;
    st.ball.timer = 0.9;
    st.ball.x = 0.5; st.ball.y = 0.5;
  }

  /* ---------- dibujo ---------- */
  function sizeCanvas() {
    const cv = dom.canvas;
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return null;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  /* el campo horizontal se proyecta con margen para líneas y redes */
  function project(w, h) {
    const padX = w * 0.036, padY = h * 0.055;
    return {
      x: nx => padX + nx * (w - padX * 2),
      y: ny => padY + ny * (h - padY * 2),
      w, h, padX, padY,
      fw: w - padX * 2, fh: h - padY * 2,
    };
  }

  function hexRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return { r: 100, g: 116, b: 139 };
    const v = parseInt(m[1], 16);
    return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
  }

  function drawNet(ctx, x, y, w, h, flash) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 15, 24, 0.45)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 0.8;
    const step = 4.5;
    ctx.beginPath();
    for (let gx = x; gx <= x + w; gx += step) { ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); }
    for (let gy = y; gy <= y + h; gy += step) { ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); }
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x, y, w, h);
    if (flash) {
      ctx.fillStyle = flash === 'h' ? 'rgba(245, 158, 11, 0.55)' : 'rgba(239, 68, 68, 0.55)';
      ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    }
    ctx.restore();
  }

  function drawDugouts(ctx, w, padY) {
    const benchW = w * 0.11, benchH = Math.max(7, padY * 0.48);
    const yTop = padY - benchH - 3;
    ctx.save();
    ctx.font = '700 8px Rajdhani, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1e3a8a'; ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(w * 0.28, yTop, benchW, benchH, 3); else ctx.rect(w * 0.28, yTop, benchW, benchH);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(219, 234, 254, 0.85)';
    ctx.fillText((cfg.userShort || 'LOCAL').toUpperCase().slice(0, 12), w * 0.28 + benchW / 2, yTop + benchH * 0.72);
    ctx.fillStyle = '#881337'; ctx.strokeStyle = '#fb7185';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(w * 0.61, yTop, benchW, benchH, 3); else ctx.rect(w * 0.61, yTop, benchW, benchH);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 228, 230, 0.85)';
    ctx.fillText((cfg.opp.short || 'RIVAL').toUpperCase().slice(0, 12), w * 0.61 + benchW / 2, yTop + benchH * 0.72);
    ctx.restore();
  }

  function drawPitch(ctx, w, h, P) {
    // césped a franjas verticales de corte bicolor + microtextura
    const stripes = 14, stripeW = w / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#155729' : '#1a6832';
      ctx.fillRect(i * stripeW, 0, stripeW + 1, h);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);

    /* carriles de ataque iluminados: en la pizarra con balón y en la
       simulación cuando atacas — el pasillo preferente brilla en verde
       hacia la portería rival con su rótulo, como en el original */
    const showLanes = board && st && lanes().some(Boolean) && (
      (board.mode === 'board' && board.phase === 'attack') ||
      (board.mode === 'sim' && st.possession === 'h' && !st.finished)
    );
    if (showLanes) {
      const lns = lanes();
      const y0 = P.y(0), laneH = (P.y(1) - P.y(0)) / 3;
      const laneTitles = [t('Banda izquierda'), t('Carril central'), t('Banda derecha')];
      lns.forEach((active, i) => {
        if (!active) return;
        const ly = y0 + i * laneH;
        const grad = ctx.createLinearGradient(P.x(0.22), 0, P.x(0.97), 0);
        grad.addColorStop(0, 'rgba(16, 185, 129, 0.02)');
        grad.addColorStop(1, 'rgba(16, 185, 129, 0.24)');
        ctx.fillStyle = grad;
        ctx.fillRect(P.x(0), ly, P.x(1) - P.x(0), laneH);
        ctx.save();
        ctx.fillStyle = 'rgba(167, 243, 208, 0.42)';
        ctx.font = `700 ${Math.max(10, Math.round(h * 0.022))}px Rajdhani, sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillText(`${laneTitles[i].toUpperCase()} ➔`, P.x(0.985), ly + Math.max(13, h * 0.026));
        ctx.restore();
      });
    }

    drawDugouts(ctx, w, P.padY);

    // líneas con sombra suave
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 2;
    const x0 = P.x(0), x1 = P.x(1), y0 = P.y(0), y1 = P.y(1);
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.beginPath();
    ctx.moveTo(w / 2, y0); ctx.lineTo(w / 2, y1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, P.fh * 0.165, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // áreas: grande y pequeña a cada lado, punto de penalti
    const penW = P.fw * 0.155, penH = P.fh * 0.56;
    const smallW = P.fw * 0.055, smallH = P.fh * 0.26;
    ctx.strokeRect(x0, (h - penH) / 2, penW, penH);
    ctx.strokeRect(x0, (h - smallH) / 2, smallW, smallH);
    ctx.beginPath(); ctx.arc(x0 + P.fw * 0.108, h / 2, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeRect(x1 - penW, (h - penH) / 2, penW, penH);
    ctx.strokeRect(x1 - smallW, (h - smallH) / 2, smallW, smallH);
    ctx.beginPath(); ctx.arc(x1 - P.fw * 0.108, h / 2, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // redes de portería con destello de gol
    const goalDepth = Math.max(10, P.padX * 0.55);
    const gh = P.fh * 0.18, gy = (h - gh) / 2;
    const flashL = st && st.celebrate > 0 && st.celebrateSide === 'a' ? 'a' : null;
    const flashR = st && st.celebrate > 0 && st.celebrateSide === 'h' ? 'h' : null;
    drawNet(ctx, x0 - goalDepth, gy, goalDepth, gh, flashL);
    drawNet(ctx, x1, gy, goalDepth, gh, flashR);

    // viñeta de estadio
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.30)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  /* chapa 3D con los colores reales del kit: brillo especular, sombra
     proyectada, dorsal grande, nombre y barra de energía */
  function drawToken(ctx, x, y, r, num, label, kit, opts = {}) {
    ctx.save();
    const c1 = hexRgb(kit.c1), c2 = hexRgb(kit.c2 || kit.c1);

    if (opts.pulse > 0) {
      ctx.strokeStyle = `rgba(250, 204, 21, ${opts.pulse * 0.85})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + (1 - opts.pulse) * 16 + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    // sombra proyectada
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 5, r * 0.96, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    if (opts.highlight) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    // cuerpo con brillo especular — rayas si el kit las tiene
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    if (opts.gk) {
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 1.5, x, y, r);
      g.addColorStop(0, '#fde047'); g.addColorStop(0.55, '#eab308'); g.addColorStop(1, '#a16207');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    } else if (kit.pattern === 'stripes') {
      for (let i = 0; i < 8; i++) {
        const cc = i % 2 ? c2 : c1;
        ctx.fillStyle = `rgb(${cc.r},${cc.g},${cc.b})`;
        ctx.fillRect(x - r + (i * r) / 4, y - r, r / 4 + 1, r * 2);
      }
    } else if (kit.pattern === 'half') {
      ctx.fillStyle = `rgb(${c1.r},${c1.g},${c1.b})`;
      ctx.fillRect(x - r, y - r, r, r * 2);
      ctx.fillStyle = `rgb(${c2.r},${c2.g},${c2.b})`;
      ctx.fillRect(x, y - r, r, r * 2);
    } else if (kit.pattern === 'band') {
      ctx.fillStyle = `rgb(${c1.r},${c1.g},${c1.b})`;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = `rgb(${c2.r},${c2.g},${c2.b})`;
      ctx.fillRect(x - r, y - r * 0.42, r * 2, r * 0.84);
    } else {
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, 1.5, x, y, r);
      g.addColorStop(0, `rgb(${Math.min(255, c1.r + 70)},${Math.min(255, c1.g + 70)},${Math.min(255, c1.b + 70)})`);
      g.addColorStop(0.55, `rgb(${c1.r},${c1.g},${c1.b})`);
      g.addColorStop(1, `rgb(${Math.max(0, c1.r - 60)},${Math.max(0, c1.g - 60)},${Math.max(0, c1.b - 60)})`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
    ctx.save();
    // anillos estilo ficha de club
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r - 3, 0, Math.PI * 2);
    ctx.stroke();
    if (opts.ghost) {
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.45;
    }
    // dorsal
    ctx.fillStyle = kit.ink || '#f8fafc';
    ctx.font = `700 ${Math.round(r * 0.86)}px Rajdhani, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 2;
    ctx.fillText(String(num), x, y + 1);
    ctx.shadowBlur = 0;

    /* badge de media real en la esquina superior derecha — la media del
       jugador de verdad, no una efectividad inventada */
    if (opts.medBadge != null && !opts.ghost) {
      const bx = x + r * 0.86, by = y - r * 0.74;
      const bw = r * 1.06, bh = r * 0.72;
      ctx.fillStyle = 'rgba(11, 17, 26, 0.92)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx - bw / 2, by - bh / 2, bw, bh, 4); else ctx.rect(bx - bw / 2, by - bh / 2, bw, bh);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 185, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = opts.medBadge >= 85 ? '#5df0a5' : opts.medBadge >= 75 ? '#f3d28e' : '#dce6f7';
      ctx.font = `800 ${Math.round(r * 0.52)}px Rajdhani, sans-serif`;
      ctx.fillText(String(opts.medBadge), bx, by + 0.5);
    }

    /* mini-icono del rol inferido en la esquina superior izquierda — el
       lenguaje del original: la chapa cuenta qué perfil está ejecutando */
    if (opts.roleIcon && !opts.ghost) {
      const rx = x - r * 0.86, ry = y - r * 0.74;
      ctx.fillStyle = 'rgba(11, 17, 26, 0.9)';
      ctx.beginPath();
      ctx.arc(rx, ry, r * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 185, 255, 0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.font = `${Math.round(r * 0.52)}px sans-serif`;
      ctx.fillText(opts.roleIcon, rx, ry + 0.5);
    }

    // nombre + barra de energía
    if (label) {
      ctx.font = '700 10px Rajdhani, Inter, sans-serif';
      const tw = Math.max(38, ctx.measureText(label).width + 10);
      const boxY = y + r + 3;
      const boxH = opts.energy !== undefined ? 17 : 14;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - tw / 2, boxY, tw, boxH, 4); else ctx.rect(x - tw / 2, boxY, tw, boxH);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(label, x, boxY + 7.5);
      if (opts.energy !== undefined) {
        const bw = tw - 8, bx = x - bw / 2, by = boxY + 12.5;
        ctx.fillStyle = '#020617';
        ctx.fillRect(bx, by, bw, 2.5);
        ctx.fillStyle = opts.energy > 65 ? '#10b981' : opts.energy > 35 ? '#f59e0b' : '#ef4444';
        ctx.fillRect(bx, by, bw * Math.max(0.08, opts.energy / 100), 2.5);
      }
    }
    ctx.restore();
  }

  /* flecha de pizarra: color por tipo, curva la diagonal, discontinua el
     marcaje — el lenguaje visual del original */
  function drawArrowShape(ctx, x1, y1, x2, y2, type) {
    ctx.save();
    let color = '#10b981', curved = false, dashed = false;
    if (type === 'cut') { color = '#a3e635'; curved = true; }
    else if (type === 'back') { color = '#38bdf8'; }
    else if (type === 'mark') { color = '#ef4444'; dashed = true; }
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 4;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 3.2;
    if (dashed) ctx.setLineDash([7, 5]);
    const midX = (x1 + x2) / 2, midY = (y1 + y2) / 2;
    const ctrlX = curved ? midX + (y2 - y1) * 0.26 : midX;
    const ctrlY = curved ? midY - (x2 - x1) * 0.26 : midY;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    if (curved) ctx.quadraticCurveTo(ctrlX, ctrlY, x2, y2);
    else ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    const angle = curved ? Math.atan2(y2 - ctrlY, x2 - ctrlX) : Math.atan2(y2 - y1, x2 - x1);
    const headLen = 11;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ---------- tarjeta de inspección de chapa (clic corto) ----------
     El panel del original portado al canvas: identidad, rol inferido,
     media, forma física y los atributos clave del puesto con sus barras.
     Se dibuja junto a la chapa, volcando hacia dentro en los bordes. */
  function drawInspectCard(ctx, P, u, pos) {
    const cx = P.x(pos.x), cy = P.y(pos.y);
    const W = Math.max(150, P.fw * 0.18), pad = 9;
    const rows = [];
    const prm = u.prm || {};
    const g = k => Math.round(Number(prm[k] ?? u.med ?? 70));
    const keyStats = u.pos === 'POR'
      ? [['VE', g('VE')], ['RE', g('RE')], ['PO', g('PO')]]
      : u.pos === 'DEF'
        ? [['EN', g('EN')], ['VE', g('VE')], ['RE', g('RE')], ['PA', g('PA')]]
        : u.pos === 'MED'
          ? [['PA', g('PA')], ['RE', g('RE')], ['AG', g('AG')], ['EN', g('EN')]]
          : [['TI', g('TI')], ['CA', g('CA')], ['VE', g('VE')], ['AG', g('AG')]];
    const lineH = 13, statH = 15;
    const H = pad * 2 + lineH * 3 + 8 + keyStats.length * statH + 6;
    let x = cx + 16, y = cy - H / 2;
    if (x + W > P.x(1) + P.fw * 0.02) x = cx - W - 16;
    y = clamp(y, P.y(0) + 4, P.y(1) - H - 4);

    ctx.save();
    ctx.fillStyle = 'rgba(7, 16, 38, 0.92)';
    ctx.strokeStyle = 'rgba(247, 201, 72, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, W, H, 8); else ctx.rect(x, y, W, H);
    ctx.fill(); ctx.stroke();

    const role = roleOf(u);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f7c948';
    ctx.font = `700 ${Math.max(11, Math.round(P.fh * 0.024))}px Rajdhani, sans-serif`;
    ctx.fillText(`#${u.num} ${u.name}`, x + pad, y + pad + lineH - 4);
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.font = `600 ${Math.max(10, Math.round(P.fh * 0.02))}px Rajdhani, sans-serif`;
    const roleName = t(ROLE_NAMES[role] || '');
    ctx.fillText(`${(ROLES[role] || {}).icon || ''} ${roleName}`, x + pad, y + pad + lineH * 2 - 4);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
    ctx.fillText(`${t('Media')} ${u.med} · ${t('Forma')} ${Math.round(u.form ?? 100)}%`, x + pad, y + pad + lineH * 3 - 4);

    /* barra de forma física */
    const barW = W - pad * 2;
    const fy = y + pad + lineH * 3 + 2;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + pad, fy, barW, 4);
    ctx.fillStyle = (u.form ?? 100) >= 85 ? '#10b981' : (u.form ?? 100) >= 70 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(x + pad, fy, barW * clamp((u.form ?? 100) / 100, 0, 1), 4);

    keyStats.forEach(([k, v], i) => {
      const sy = y + pad + lineH * 3 + 12 + i * statH;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
      ctx.font = `700 ${Math.max(9, Math.round(P.fh * 0.018))}px Rajdhani, sans-serif`;
      ctx.fillText(k, x + pad, sy + 8);
      const bx = x + pad + 26, bw = W - pad * 2 - 26 - 24;
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(bx, sy + 1, bw, 6);
      ctx.fillStyle = v >= 85 ? '#38bdf8' : v >= 70 ? '#10b981' : '#f59e0b';
      ctx.fillRect(bx, sy + 1, bw * clamp(v / 99, 0, 1), 6);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
      ctx.textAlign = 'right';
      ctx.fillText(String(v), x + W - pad, sy + 8);
      ctx.textAlign = 'left';
    });
    ctx.restore();
  }

  function draw() {
    if (!dom || !dom.canvas || !st || !board) return;
    const sized = sizeCanvas();
    if (!sized) return;
    const { ctx, w, h } = sized;
    const P = project(w, h);
    ctx.clearRect(0, 0, w, h);
    drawPitch(ctx, w, h, P);

    const rChip = Math.min(P.fw, P.fh * 1.4) * 0.026;
    const inBoard = board.mode === 'board';

    /* línea de presión discontinua: arrastrable en la pizarra sin balón y
       visible en la simulación mientras se defiende — el equipo se ve
       replegar tras ella como en el original */
    const showPressure = (inBoard && board.phase === 'defense') ||
      (!inBoard && st.possession === 'a' && !st.finished);
    if (showPressure) {
      const lx = P.x(pressureX());
      ctx.save();
      ctx.strokeStyle = inBoard ? 'rgba(248, 113, 113, 0.8)' : 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = inBoard ? 2 : 2.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(lx, P.y(0));
      ctx.lineTo(lx, P.y(1));
      ctx.stroke();
      ctx.setLineDash([]);
      if (inBoard) {
        ctx.fillStyle = 'rgba(254, 202, 202, 0.9)';
        ctx.font = '700 10px Rajdhani, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(t('LÍNEA DE PRESIÓN'), lx, P.y(0) - 5);
      }
      ctx.restore();
    }

    if (inBoard) {
      /* pizarra: rivales fantasma quietos en su dibujo base */
      st.opps.forEach(o => {
        drawToken(ctx, P.x(o.baseHx), P.y(o.baseHy), rChip, o.num, o.name || ('#' + o.num), cfg.kits.opp, { gk: o.pos === 'POR', ghost: true });
      });
      /* tus chapas en la posición de la fase editada */
      const pos = positions()[board.phase];
      st.users.forEach(u => {
        if (!u) return;
        const p = pos[u.idx] || pos[u.idx === undefined ? 0 : u.idx];
        if (!p) return;
        drawToken(ctx, P.x(p.x), P.y(p.y), rChip, u.num, u.name, cfg.kits.user, {
          gk: u.pos === 'POR', highlight: board.hover === u.idx,
          roleIcon: (ROLES[roleOf(u)] || {}).icon, medBadge: u.med,
        });
      });
      /* tarjeta de inspección de la chapa seleccionada por clic corto */
      if (board.sel != null && pos[board.sel]) {
        const su = st.users.find(u => u && u.idx === board.sel) || st.users[board.sel];
        if (su) drawInspectCard(ctx, P, su, pos[board.sel]);
      }
      /* flechas de la fase */
      const arrows = arrowsOf()[board.phase] || {};
      Object.keys(arrows).forEach(k => {
        const arr = arrows[k];
        const p = pos[k];
        if (!p) return;
        let tx = arr.toX, ty = arr.toY;
        if (arr.type === 'mark') {
          const target = st.opps[arr.oppIdx];
          if (!target) return;
          tx = target.baseHx; ty = target.baseHy;
        }
        drawArrowShape(ctx, P.x(p.x), P.y(p.y), P.x(tx), P.y(ty), arr.type);
      });
      /* el arrastre vivo: flecha en construcción */
      if (board.drag && board.drag.type === 'arrow') {
        const p = pos[board.drag.idx];
        if (p) drawArrowShape(ctx, P.x(p.x), P.y(p.y), P.x(board.drag.cx), P.y(board.drag.cy), board.tool);
      }
    } else {
      /* simulación: guías de las flechas en ejecución, estela cónica,
         chapas en movimiento y balón con sombra — el espectáculo del
         original: ves tu dibujo cobrar vida */
      const mine = st.possession === 'h';
      const liveArrows = arrowsOf();
      const guideBag = mine ? liveArrows.attack : liveArrows.defense;
      Object.keys(guideBag || {}).forEach(k => {
        const arr = guideBag[k];
        const u = st.users[k];
        if (!u) return;
        if (mine && (arr.type === 'run' || arr.type === 'cut')) {
          ctx.save();
          ctx.globalAlpha = 0.42;
          drawArrowShape(ctx, P.x(u.x), P.y(u.y), P.x(arr.toX), P.y(arr.toY), arr.type);
          ctx.restore();
        } else if (!mine && arr.type === 'mark') {
          const target = st.opps[arr.oppIdx];
          if (target) {
            ctx.save();
            ctx.globalAlpha = 0.55;
            drawArrowShape(ctx, P.x(u.x), P.y(u.y), P.x(target.x), P.y(target.y), 'mark');
            ctx.restore();
          }
        } else if (!mine && arr.type === 'back') {
          ctx.save();
          ctx.globalAlpha = 0.38;
          drawArrowShape(ctx, P.x(u.x), P.y(u.y), P.x(arr.toX), P.y(arr.toY), arr.type);
          ctx.restore();
        }
      });
      st.opps.forEach(o => {
        drawToken(ctx, P.x(o.x), P.y(o.y), rChip, o.num, o.name || ('#' + o.num), cfg.kits.opp, {
          gk: o.pos === 'POR', pulse: o.pulse,
        });
      });
      st.users.forEach(u => {
        if (!u) return;
        drawToken(ctx, P.x(u.x), P.y(u.y), rChip, u.num, u.name, cfg.kits.user, {
          gk: u.pos === 'POR', pulse: u.pulse, energy: u.energy,
          roleIcon: (ROLES[roleOf(u)] || {}).icon, medBadge: u.med,
        });
      });
      /* estela cónica del balón: el radio crece hacia la cola — la estela
         del original, mucho más legible que el rastro de puntos iguales */
      st.ball.trail.forEach((tp, i) => {
        const ratio = i / st.ball.trail.length;
        ctx.beginPath();
        ctx.arc(P.x(tp.x), P.y(tp.y), 1.5 + ratio * (rChip * 0.30), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(248,250,252,${ratio * 0.36})`;
        ctx.fill();
      });
      // balón con sombra proyectada y brillo
      const bx = P.x(st.ball.x), by = P.y(st.ball.y);
      const br = rChip * 0.34;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.beginPath();
      ctx.arc(bx + 2, by + 3.5, br, 0, Math.PI * 2);
      ctx.fill();
      const bg = ctx.createRadialGradient(bx - br * 0.4, by - br * 0.4, br * 0.2, bx, by, br);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.65, '#e2e8f0');
      bg.addColorStop(1, '#64748b');
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,.5)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // destello radial y cartel de gol con marco — el acabado TV del original
      if (st.celebrate > 0) {
        const home = st.celebrateSide === 'h';
        const fade = clamp(st.celebrate / 1.7, 0, 1);
        const a = fade * 0.30;
        const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
        g.addColorStop(0, home ? `rgba(243,210,142,${a})` : `rgba(251,113,133,${a})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);

        const bw = Math.min(w * 0.44, 340), bh = Math.max(64, h * 0.15);
        const cx = w / 2, cy = h * 0.32;
        const alpha = clamp(st.celebrate, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(8, 13, 20, 0.88)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 14); else ctx.rect(cx - bw / 2, cy - bh / 2, bw, bh);
        ctx.fill();
        ctx.strokeStyle = home ? '#f59e0b' : '#ef4444';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = home ? '#fbbf24' : '#f87171';
        ctx.font = `800 ${Math.round(bh * 0.42)}px Rajdhani, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,.65)';
        ctx.shadowBlur = 8;
        ctx.fillText(home ? t('¡GOL!') : t('Gol del rival'), cx, cy - bh * 0.14);
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `600 ${Math.max(10, Math.round(bh * 0.16))}px Rajdhani, sans-serif`;
        ctx.fillText(home ? t('La jugada de tu pizarra, ejecutada') : t('Ajusta el repliegue o el marcaje'), cx, cy + bh * 0.26);
        ctx.restore();
      }
    }
  }

  /* ---------- bucle ---------- */
  function ensureLoop() {
    if (raf == null) {
      lastTs = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  function frame(ts) {
    raf = null;
    // los refrescos del juego rehacen el innerHTML: si hay un canvas nuevo
    // nos recolgamos; si no queda ninguno en un tiempo prudencial el bucle
    // muere solo — nada de zombis de animación
    const inDom = dom && dom.canvas && document.contains(dom.canvas);
    if (!inDom) {
      const nuevo = document.querySelector('[data-tsim-canvas]');
      if (nuevo && nuevo.closest('[data-tsim]')) {
        mount(nuevo.closest('[data-tsim]'));
      } else {
        if (!orphanSince) orphanSince = ts;
        if (ts - orphanSince > 2500) { dom = null; return; }
      }
    }
    const dt = lastTs ? clamp((ts - lastTs) / 1000, 0, 0.05) : 0.016;
    lastTs = ts;
    if (dom && dom.canvas) {
      step(dt);
      draw();
      syncHud();
    }
    raf = requestAnimationFrame(frame);
  }

  /* ---------- HUD y registro ---------- */
  function syncHud() {
    if (!dom || !st) return;
    if (dom.clock) dom.clock.textContent = `${String(Math.floor(st.minute)).padStart(2, '0')}'`;
    if (dom.score) dom.score.textContent = `${st.scoreH} - ${st.scoreA}`;
    const tot = st.possTicksH + st.possTicksA;
    const ph = Math.round((st.possTicksH / tot) * 100);
    if (dom.possH) dom.possH.textContent = `${ph}%`;
    if (dom.possA) dom.possA.textContent = `${100 - ph}%`;
    if (dom.possBar) dom.possBar.style.width = `${ph}%`;
    if (dom.shotsH) dom.shotsH.textContent = st.shotsH;
    if (dom.shotsA) dom.shotsA.textContent = st.shotsA;
    if (dom.bigH) dom.bigH.textContent = st.bigH;
    if (dom.bigA) dom.bigA.textContent = st.bigA;
    /* el reloj luce EN VIVO solo cuando el tiempo corre de verdad: en la
       pizarra está congelado aunque no haya pausa — es edición, no partido */
    if (dom.clockLive) dom.clockLive.classList.toggle('is-off',
      board.mode === 'board' || st.paused || st.speed === 0 || st.finished);
    if (dom.badge) {
      const mine = st.possession === 'h';
      dom.badge.textContent = board.mode === 'board'
        ? (board.phase === 'attack' ? t('Pizarra: con balón') : t('Pizarra: sin balón'))
        : st.finished
          ? t('Simulación terminada')
          : mine ? t('Con balón: despliegue y flechas') : t('Sin balón: repliegue y presión');
      dom.badge.classList.toggle('tsim__badge--off', board.mode === 'sim' && !mine);
    }
    if (dom.logVer !== st.logVer) renderLog();
  }

  function renderLog() {
    if (!dom || !dom.log || !st) return;
    dom.logVer = st.logVer;
    dom.log.innerHTML = st.log.map(e =>
      `<div class="tsim__entry tsim__entry--${e.kind || 'info'}"><b>${String(e.min).padStart(2, '0')}'</b><span>${e.html}</span></div>`
    ).join('');
  }

  /* nombres de los roles del laboratorio — la leyenda de la pizarra cuenta
     qué perfil está ejecutando cada chapa de tu once */
  const ROLE_NAMES = {
    POR: 'Portero clásico', LIB: 'Portero líbero', MAR: 'Defensa marcador',
    SAL: 'Defensa con salida', CAR: 'Carrilero total', PIV: 'Pivote defensivo',
    TOD: 'Todoterreno', ORG: 'Organizador', EXA: 'Extremo abierto',
    EXI: 'Extremo interior', ENG: 'Enganche', OBJ: 'Hombre objetivo',
    CAZ: 'Cazagoles', F9: 'Falso 9',
  };

  function renderRoles() {
    if (!dom || !dom.roles || !st) return;
    const count = {};
    st.users.forEach(u => { if (u) count[roleOf(u)] = (count[roleOf(u)] || 0) + 1; });
    dom.roles.innerHTML = Object.keys(count).sort().map(r =>
      `<span class="tsim__role" title="${t(ROLE_NAMES[r] || r)}">${ROLES[r].icon} ${t(ROLE_NAMES[r] || r)}${count[r] > 1 ? ` ×${count[r]}` : ''}</span>`
    ).join('');
  }

  function syncControls() {
    if (!dom || !st || !board) return;
    const inSim = board.mode === 'sim';
    if (dom.play) {
      dom.play.textContent = st.paused || st.speed === 0 ? t('Reanudar') : t('Pausa');
      dom.play.classList.toggle('is-on', st.paused || st.speed === 0);
      dom.play.disabled = !!st.finished;
    }
    dom.speeds.forEach(b => {
      b.classList.toggle('is-on', !st.paused && st.speed === Number(b.getAttribute('data-tsim-speed')));
    });
    dom.tools.forEach(b => {
      b.classList.toggle('is-on', board.tool === b.getAttribute('data-tsim-tool'));
    });
    dom.phases.forEach(b => {
      b.classList.toggle('is-on', board.phase === b.getAttribute('data-tsim-phase'));
    });
    dom.modeBtns.forEach(b => {
      b.style.display = b.getAttribute('data-tsim-mode') === board.mode ? 'none' : '';
    });
    if (dom.boardBar) dom.boardBar.style.display = inSim ? 'none' : '';
    if (dom.simBar) dom.simBar.style.display = inSim ? '' : 'none';
    if (dom.log) dom.log.style.display = inSim ? '' : 'none';
  }

  function tick0() {
    if (dom && dom.canvas) { draw(); syncHud(); }
  }

  /* ---------- API ---------- */
  return {
    configure,
    mount,
    get state() { return st; },
    get board() { return board; },
    roles: ROLES,
    roleOf,
    lanes,
    setSpeed(n) {
      if (!st || st.finished) return;
      if (!SPEED_STEPS.includes(Number(n))) return;
      st.speed = Number(n);
      st.paused = false;
      syncControls();
    },
    toggle() {
      if (!st || st.finished) return;
      if (st.paused || st.speed === 0) {
        st.paused = false;
        if (!st.speed) st.speed = 1;
      } else {
        st.paused = true;
      }
      syncControls();
    },
    restart() {
      if (!cfg) return;
      const speed = st ? st.speed || 1 : 1;
      st = freshSim(cfg);
      st.speed = speed;
      pushLog(t('Saque inicial: tus chapas ejecutan el dibujo activo contra {team}.', { team: cfg.opp.name }), 'info');
      if (dom) { dom.logVer = -1; renderLog(); syncControls(); tick0(); }
    },
    setMode(mode) {
      if (!board || (mode !== 'board' && mode !== 'sim')) return;
      board.mode = mode;
      if (mode === 'sim' && st && st.finished) {
        st = freshSim(cfg);
        st.speed = 1;
      }
      if (mode === 'sim' && st && st.speed === 0 && !st.finished) st.speed = 1;
      syncControls();
      tick0();
    },
    setPhase(phase) {
      if (!board || (phase !== 'attack' && phase !== 'defense')) return;
      board.phase = phase;
      syncControls();
    },
    setTool(tool) {
      if (!board) return;
      board.tool = tool;
      syncControls();
    },
    clearArrowOf(phase, idx) { clearArrow(phase, idx); },
  };
})();
