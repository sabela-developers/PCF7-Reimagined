/* =========================================================================
   PC FÚTBOL 7 · REMAKE — SIMULADOR 2D DE JUGADA (chapas en canvas)
   Adaptado con criterio del «Mánager Táctico 98 — Pizarra y Simulador 2D»
   que el usuario aportó en Descargas (pizarra_t_ctica_simulador_2d.html):
   se conserva el alma del simulador en tiempo real (chapas que interpolan
   posiciones, balón con pases, robos, remates y registro de sucesos) y se
   rehace todo lo que no casa con el juego:

   · El once es el TUYO de verdad (s.xi) y el rival es tu próximo oponente
     real del calendario, con sus jugadores cuando el pack los conoce.
   · Lo que se ve es lo que dibujaste: las flechas de ataque/defensa, la
     amplitud, la altura de línea, la compacidad, el foco, el seguimiento
     del balón y los marcajes individuales gobiernan el movimiento.
   · Sin Tailwind ni dependencias: canvas 2D vanilla y la paleta del juego.
   · Campo vertical como el resto de la táctica (se ataca hacia arriba).

   No es el motor del partido ni una predicción: es la pizarra en movimiento,
   el laboratorio donde el míster ve su dibujo ejecutarse.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.tacsim = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const t = (k, p) => (PCF.i18n ? PCF.i18n.t(k, p) : k);

  /* ---------- estado ---------- */
  let st = null;          // estado vivo de la simulación (persiste entre remontajes)
  let cfg = null;         // configuración vigente (participantes, kits, acceso al modelo)
  let dom = null;         // referencias de la vista montada
  let raf = null;         // id del requestAnimationFrame en curso
  let lastTs = 0;         // sello del frame anterior
  let orphanSince = 0;    // desde cuándo no hay canvas en el DOM (para morir)

  const SPEED_STEPS = [1, 2, 4];

  /* ---------- construcción del estado ---------- */
  function freshState(c) {
    const users = c.users.map((u, i) => ({
      ...u, idx: i, x: u.baseX, y: u.baseY, pulse: 0
    }));
    const opps = c.opp.players.map((o, i) => ({
      ...o, idx: i, x: o.baseX, y: o.baseY, pulse: 0
    }));
    const s = {
      sig: c.sig,
      minute: 0, scoreH: 0, scoreA: 0,
      possTicksH: 50, possTicksA: 50,
      shotsH: 0, shotsA: 0,
      possession: 'h',
      speed: 1, paused: false, finished: false,
      celebrate: 0, celebrateSide: null,
      halfNoted: false,
      users, opps,
      ball: { x: 50, y: 50, vx: 0, vy: 0, owner: null, target: null, timer: 0.6, trail: [] },
      log: [], logVer: 0,
      lastStealLog: -8,
    };
    // saque inicial: un mediocentro tuyo mueve el balón
    let opener = users.findIndex(u => u && u.pos === 'MED');
    if (opener < 0) opener = users.findIndex(Boolean);
    s.ball.owner = { side: 'h', idx: Math.max(0, opener) };
    const oc = users[Math.max(0, opener)];
    if (oc) { s.ball.x = oc.x; s.ball.y = oc.y; }
    return s;
  }

  function pushLog(html) {
    if (!st) return;
    st.log.unshift({ min: Math.floor(st.minute), html });
    if (st.log.length > 34) st.log.pop();
    st.logVer++;
  }

  /* ---------- configuración y montaje ----------
     app.js llama a configure() cada vez que monta la pestaña: si la firma
     (formación + once + rival) cambió, la jugada empieza de nuevo; si solo
     retocaste flechas, el dibujo nuevo se lee en vivo sin reiniciar. */
  function configure(c) {
    cfg = c;
    if (!st || st.sig !== c.sig) {
      st = freshState(c);
      pushLog(t('Saque inicial: tus chapas ejecutan el dibujo activo contra {team}.', { team: c.opp.name }));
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
      log: root.querySelector('[data-tsim-log]'),
      play: root.querySelector('[data-tsim-play]'),
      speeds: [...root.querySelectorAll('[data-tsim-speed]')],
      badge: root.querySelector('[data-tsim-badge]'),
      logVer: -1,
    };
    orphanSince = 0;
    syncControls();
    renderLog();
    tick0();
    ensureLoop();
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
    // ¿sigue el canvas en el documento? los refrescos del juego rehacen el
    // innerHTML; si hay uno nuevo nos recolgamos, y si no hay ninguno en un
    // tiempo prudencial el bucle muere solo (nada de zombis de animación).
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

  /* ---------- lectura del dibujo táctico ---------- */
  const av = () => (cfg && cfg.live ? cfg.live() : {
    width: 0, line: 0, compact: 0, focus: 1,
    ball: { POR: 0, DEF: 1, MED: 1, DEL: 1 }, runs: { attack: {}, defense: {} }, marking: {}
  });

  function shapeOf(baseX, baseY) {
    const a = av();
    return {
      x: clamp(50 + (baseX - 50) * (1 + a.width * 0.07), 4, 96),
      y: clamp(baseY - a.line * 2.2 + (baseY - 50) * a.compact * 0.018, 5, 95),
    };
  }

  function runOf(phase, i) {
    const bag = (av().runs || {})[phase] || {};
    return bag[i] || bag[String(i)] || null;
  }

  /* ---------- paso de simulación ---------- */
  function step(dt) {
    if (!st || st.paused || st.speed === 0 || st.finished) return;
    const sdt = dt * st.speed;

    if (st.celebrate > 0) {
      st.celebrate -= dt; // la pausa de gol corre en tiempo real
      return;
    }

    st.minute += sdt * 1.45;
    if (!st.halfNoted && st.minute >= 45) {
      st.halfNoted = true;
      pushLog(t('Descanso de la jugada: el dibujo se revisa en la banda.'));
    }
    if (st.minute >= 90) {
      st.minute = 90;
      st.finished = true;
      st.speed = 0;
      pushLog(t('Final de la simulación: {h} {sh}-{sa} {a}.', {
        h: cfg.userShort, sh: st.scoreH, sa: st.scoreA, a: cfg.opp.short
      }));
      if (PCF.audio && PCF.audio.fx) PCF.audio.fx.whistle();
      syncControls();
      return;
    }

    const ball = st.ball;
    const mine = st.possession === 'h';
    if (mine) st.possTicksH += sdt * 10; else st.possTicksA += sdt * 10;

    /* --- chapas del usuario: el dibujo manda --- */
    st.users.forEach((u) => {
      if (!u) return;
      if (u.pulse > 0) u.pulse = Math.max(0, u.pulse - dt * 3.5);
      const shape = shapeOf(u.baseX, u.baseY);
      let tx, ty;
      if (mine) {
        const run = runOf('attack', u.idx);
        const wave = run ? 0.55 + 0.45 * Math.sin(st.minute * 0.85 + u.idx * 1.7) : 0;
        tx = shape.x + (run ? run.dx * wave : 0) + (ball.x - 50) * 0.09;
        ty = shape.y + (run ? run.dy * wave : 0) + (ball.y - u.y) * 0.05;
        if (ball.owner && ball.owner.side === 'h' && ball.owner.idx === u.idx) {
          // el portador conduce hacia la portería rival (arriba)
          const focus = av().focus;
          tx = clamp(u.x + (focus === 0 ? (50 - u.x) * 0.14 : focus === 2 ? (u.x < 50 ? -7 : 7) : 0), 5, 95);
          ty = clamp(u.y - 9, 8, 95);
        }
      } else {
        const run = runOf('defense', u.idx);
        tx = shape.x + (run ? run.dx : 0) + (ball.x - 50) * 0.07;
        ty = shape.y + (run ? run.dy : 0);
        // marcaje individual/apoyo: sombrear al rival más cercano en zona
        const mk = av().marking[u.idx] != null ? Number(av().marking[u.idx]) : (u.pos === 'DEL' ? 0 : 1);
        if (mk > 0 && u.pos !== 'POR') {
          let best = null, bd = 99;
          st.opps.forEach((o) => {
            if (o.pos === 'POR') return;
            const d = Math.hypot(o.x - tx, o.y - ty);
            if (d < bd) { bd = d; best = o; }
          });
          if (best && bd < (mk === 2 ? 26 : 16)) {
            const gx = best.x, gy = best.y + 2.6; // lado de gol propio (abajo)
            const f = mk === 2 ? 0.85 : 0.45;
            tx = tx * (1 - f) + gx * f;
            ty = ty * (1 - f) + gy * f;
          }
        }
        // presión: los de la línea del balón salen a por él según su intensidad
        const inten = clamp(Number((av().ball || {})[u.pos] ?? 1), 0, 3) / 3;
        if (inten > 0 && u.pos !== 'POR') {
          const dBall = Math.hypot(u.x - ball.x, u.y - ball.y);
          if (dBall < 21) {
            const f = inten * 0.66;
            tx = tx * (1 - f) + ball.x * f;
            ty = ty * (1 - f) + ball.y * f;
          }
        }
      }
      tx = clamp(tx, 4, 96); ty = clamp(ty, 5, 95);
      const rate = Math.min(1, sdt * (2.0 + (u.ve || 70) / 70));
      u.x += (tx - u.x) * rate;
      u.y += (ty - u.y) * rate;
    });

    /* --- chapas rivales: bloque espejo más simple --- */
    st.opps.forEach((o) => {
      if (o.pulse > 0) o.pulse = Math.max(0, o.pulse - dt * 3.5);
      let tx = o.baseX + (ball.x - 50) * 0.08;
      let ty = o.baseY;
      if (!mine) {
        // atacan hacia abajo: se adelantan un paso y los de arriba oscilan
        ty = o.baseY + 7 + (ball.y - o.y) * 0.06;
        if (o.pos === 'DEL' || o.pos === 'MED') ty += 3.2 * Math.sin(st.minute * 0.7 + o.idx * 2.1);
        if (ball.owner && ball.owner.side === 'a' && ball.owner.idx === o.idx) {
          tx = clamp(o.x + (50 - o.x) * 0.1, 5, 95);
          ty = clamp(o.y + 8, 8, 95);
        }
      } else {
        ty = o.baseY - 4 + (ball.y - o.y) * 0.05;
        // uno o dos rivales presionan al portador
        const dBall = Math.hypot(o.x - ball.x, o.y - ball.y);
        if (dBall < 15 && o.pos !== 'POR') {
          tx = tx * 0.35 + ball.x * 0.65;
          ty = ty * 0.35 + ball.y * 0.65;
        }
      }
      tx = clamp(tx, 4, 96); ty = clamp(ty, 5, 95);
      const rate = Math.min(1, sdt * 2.1);
      o.x += (tx - o.x) * rate;
      o.y += (ty - o.y) * rate;
    });

    /* --- balón --- */
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 12) ball.trail.shift();

    const ownerChip = ball.owner
      ? (ball.owner.side === 'h' ? st.users[ball.owner.idx] : st.opps[ball.owner.idx])
      : null;

    if (ownerChip) {
      ball.x = ownerChip.x;
      ball.y = ownerChip.y + (ball.owner.side === 'h' ? -1.6 : 1.6);
      ball.timer -= sdt;

      // robo en presión
      const rivals = ball.owner.side === 'h' ? st.opps : st.users;
      let presser = null, pd = 99;
      rivals.forEach((r) => {
        if (!r || r.pos === 'POR') return;
        const d = Math.hypot(r.x - ball.x, r.y - ball.y);
        if (d < pd) { pd = d; presser = r; }
      });
      if (presser && pd < 3.6) {
        let steal;
        if (ball.owner.side === 'a') {
          // le robas tú: manda tu línea adelantada y la intensidad del seguimiento
          const inten = clamp(Number((av().ball || {})[presser.pos] ?? 1), 0, 3);
          const mk = av().marking[presser.idx] != null ? Number(av().marking[presser.idx]) : (presser.pos === 'DEL' ? 0 : 1);
          steal = 0.085 + av().line * 0.022 + inten * 0.028 + (mk === 2 ? 0.05 : 0);
        } else {
          steal = 0.075;
        }
        if (Math.random() < steal * sdt * 8) {
          st.possession = ball.owner.side === 'h' ? 'a' : 'h';
          ball.owner = { side: st.possession, idx: presser.idx };
          presser.pulse = 1;
          ball.timer = rnd(0.45, 0.85);
          if (st.possession === 'h' && st.minute - st.lastStealLog > 5) {
            st.lastStealLog = st.minute;
            pushLog(t('{p} recupera el balón en la presión.', { p: presser.name }));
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
      // balón en vuelo
      ball.x += ball.vx * sdt * 52;
      ball.y += ball.vy * sdt * 52;
      if (ball.target) {
        const rec = ball.target.side === 'h' ? st.users[ball.target.idx] : st.opps[ball.target.idx];
        if (rec && Math.hypot(ball.x - rec.x, ball.y - rec.y) < 3.4) {
          ball.owner = { ...ball.target };
          ball.target = null;
          ball.timer = rnd(0.4, 0.9);
          rec.pulse = 0.6;
        }
      }
      // fuera de banda o pérdida: cambio de posesión desde atrás
      if (ball.x < 2 || ball.x > 98 || ball.y < 2 || ball.y > 98) {
        const side = st.possession === 'h' ? 'a' : 'h';
        st.possession = side;
        const bag = side === 'h' ? st.users : st.opps;
        const def = bag.findIndex(p => p && p.pos === 'DEF') >= 0 ? bag.findIndex(p => p && p.pos === 'DEF') : 1;
        ball.owner = { side, idx: def };
        ball.target = null;
        ball.timer = 0.7;
      }
    }
  }

  function launchPass(tx, ty, target) {
    const ball = st.ball;
    const dx = tx - ball.x, dy = ty - ball.y;
    const dist = Math.max(4, Math.hypot(dx, dy));
    ball.vx = dx / dist;
    ball.vy = dy / dist;
    ball.owner = null;
    ball.target = target;
  }

  /* Pase del usuario: progresar hacia arriba, premiar el foco del ataque
     (por dentro/bandas) y a quien tiene flecha de desmarque dibujada. */
  function decideUser(holder) {
    const ball = st.ball;
    if (holder.y < 27 && Math.abs(holder.x - 50) < 30) { shootUser(holder); return; }
    const focus = av().focus;
    let best = null, bestScore = -99;
    st.users.forEach((c) => {
      if (!c || c.idx === holder.idx || c.pos === 'POR') return;
      const progress = (holder.y - c.y) / 24;                 // adelantar manda
      const width = Math.abs(c.x - 50) / 50;                   // 0 centro .. 1 banda
      const focusBonus = focus === 2 ? width * 0.6 : focus === 0 ? (1 - width) * 0.5 : 0.12;
      const runBonus = runOf('attack', c.idx) ? 0.55 : 0;
      const dist = Math.hypot(c.x - holder.x, c.y - holder.y) / 90;
      const score = progress + focusBonus + runBonus + Math.random() * 0.55 - dist * 0.35;
      if (score > bestScore) { bestScore = score; best = c; }
    });
    if (!best) return;
    holder.pulse = 1;
    launchPass(best.x, best.y, { side: 'h', idx: best.idx });
  }

  function decideOpp(holder) {
    const ball = st.ball;
    if (holder.y > 73 && Math.abs(holder.x - 50) < 30) { shootOpp(holder); return; }
    let best = null, bestScore = -99;
    st.opps.forEach((c) => {
      if (c.idx === holder.idx || c.pos === 'POR') return;
      const progress = (c.y - holder.y) / 26;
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
    const chance = clamp(0.24 + (ti - (gk.med + 4)) * 0.009 + (runOf('attack', shooter.idx) ? 0.05 : 0), 0.06, 0.52);
    ball.x = 50 + rnd(-4, 4); ball.y = 2.5;
    ball.owner = null; ball.target = null;
    if (Math.random() < chance) {
      st.scoreH++;
      st.celebrate = 1.7; st.celebrateSide = 'h';
      pushLog(t('¡Gol de {p}! La jugada de pizarra entra limpia.', { p: shooter.name }));
      if (PCF.audio && PCF.audio.fx) PCF.audio.fx.goal();
      kickoff('a');
    } else {
      pushLog(Math.random() < 0.5
        ? t('Paradón de {p} al remate de {s}.', { p: gk.name || cfg.opp.short, s: shooter.name })
        : t('Remate de {p} que se marcha fuera por poco.', { p: shooter.name }));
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
    st.users.forEach((u) => {
      if (!u) return;
      const mk = av().marking[u.idx] != null ? Number(av().marking[u.idx]) : (u.pos === 'DEL' ? 0 : 1);
      if (mk === 2 && Math.hypot(u.x - shooter.x, u.y - shooter.y) < 12) marked = true;
    });
    const chance = clamp(0.21 + (shooter.med - po) * 0.009 - (marked ? 0.09 : 0) - av().line * 0.012, 0.04, 0.48);
    ball.x = 50 + rnd(-4, 4); ball.y = 97.5;
    ball.owner = null; ball.target = null;
    if (Math.random() < chance) {
      st.scoreA++;
      st.celebrate = 1.7; st.celebrateSide = 'a';
      pushLog(t('Gol de {team}: el repliegue llega tarde.', { team: cfg.opp.name }));
      kickoff('h');
    } else {
      pushLog(Math.random() < 0.5
        ? t('Paradón de {p}: sostiene el dibujo.', { p: gk.name })
        : t('El remate de {team} se pierde alto.', { team: cfg.opp.short }));
      giveToKeeper('h');
    }
  }

  function giveToKeeper(side) {
    const bag = side === 'h' ? st.users : st.opps;
    const gi = bag.findIndex(p => p.pos === 'POR');
    const idx = gi >= 0 ? gi : 0;
    st.possession = side;
    st.ball.owner = { side, idx };
    st.ball.target = null;
    st.ball.timer = 0.75;
  }

  function kickoff(side) {
    const bag = side === 'h' ? st.users : st.opps;
    const mi = bag.findIndex(p => p.pos === 'MED');
    const idx = mi >= 0 ? mi : 5;
    st.possession = side;
    st.ball.owner = { side, idx };
    st.ball.target = null;
    st.ball.timer = 0.9;
    st.ball.x = 50; st.ball.y = 50;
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

  /* El campo usa coordenadas 0-100 con un margen para las líneas y las
     etiquetas: x horizontal, y vertical (se ataca hacia arriba). */
  function project(w, h) {
    const padX = w * 0.055, padY = h * 0.045;
    return {
      x: vx => padX + (vx / 100) * (w - padX * 2),
      y: vy => padY + (vy / 100) * (h - padY * 2),
      u: (w - padX * 2) / 100, // unidad de campo en px horizontal
      padX, padY,
    };
  }

  function hexRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return { r: 100, g: 116, b: 139 };
    const v = parseInt(m[1], 16);
    return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
  }

  function drawChip(ctx, P, cx, cy, r, kit, num, opts = {}) {
    const c1 = hexRgb(kit.c1), c2 = hexRgb(kit.c2 || kit.c1);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    if (opts.gk) {
      const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
      g.addColorStop(0, '#fde047'); g.addColorStop(1, '#ca8a04');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    } else if (kit.pattern === 'stripes') {
      const bands = 4;
      for (let i = 0; i < bands * 2; i++) {
        ctx.fillStyle = i % 2 ? `rgb(${c2.r},${c2.g},${c2.b})` : `rgb(${c1.r},${c1.g},${c1.b})`;
        ctx.fillRect(cx - r + (i * r) / bands, cy - r, r / bands + 1, r * 2);
      }
    } else if (kit.pattern === 'half') {
      ctx.fillStyle = `rgb(${c1.r},${c1.g},${c1.b})`;
      ctx.fillRect(cx - r, cy - r, r, r * 2);
      ctx.fillStyle = `rgb(${c2.r},${c2.g},${c2.b})`;
      ctx.fillRect(cx, cy - r, r, r * 2);
    } else if (kit.pattern === 'band') {
      ctx.fillStyle = `rgb(${c1.r},${c1.g},${c1.b})`;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = `rgb(${c2.r},${c2.g},${c2.b})`;
      ctx.fillRect(cx - r, cy - r * 0.42, r * 2, r * 0.84);
    } else {
      const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
      g.addColorStop(0, `rgb(${Math.min(255, c1.r + 28)},${Math.min(255, c1.g + 28)},${Math.min(255, c1.b + 28)})`);
      g.addColorStop(1, `rgb(${c1.r},${c1.g},${c1.b})`);
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();

    // aro exterior: oro si tiene el balón, blanco roto en el resto
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = opts.owner ? 2.4 : 1.4;
    ctx.strokeStyle = opts.owner ? '#f3d28e' : 'rgba(255,255,255,.82)';
    ctx.stroke();
    if (opts.owner) {
      ctx.beginPath();
      ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(243,210,142,.5)';
      ctx.stroke();
    }
    // pulso de pase/remate
    if (opts.pulse > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r + 2 + (1 - opts.pulse) * 8, 0, Math.PI * 2);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = `rgba(93,240,165,${opts.pulse * 0.8})`;
      ctx.stroke();
    }

    ctx.fillStyle = kit.ink || '#f8fafc';
    ctx.font = `800 ${Math.round(r * 1.02)}px Rajdhani, Inter, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 2;
    ctx.fillText(String(num), cx, cy + 0.5);
    ctx.shadowBlur = 0;

    if (opts.label && opts.label.length) {
      ctx.font = `700 ${Math.max(8, Math.round(r * 0.72))}px Rajdhani, Inter, sans-serif`;
      const tw = ctx.measureText(opts.label).width;
      ctx.fillStyle = 'rgba(6,12,28,.72)';
      const ly = cy + r + 4;
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(cx - tw / 2 - 3, ly, tw + 6, Math.max(9, r * 0.86), 2.5);
        ctx.fill();
      } else {
        ctx.fillRect(cx - tw / 2 - 3, ly, tw + 6, Math.max(9, r * 0.86));
      }
      ctx.fillStyle = opts.labelColor || '#e8eef9';
      ctx.fillText(opts.label, cx, ly + Math.max(9, r * 0.86) / 2 + 0.5);
    }
  }

  function draw() {
    if (!dom || !dom.canvas || !st) return;
    const sized = sizeCanvas();
    if (!sized) return;
    const { ctx, w, h } = sized;
    const P = project(w, h);

    // césped a franjas horizontales (como la .pitch del juego)
    ctx.clearRect(0, 0, w, h);
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#166534' : '#14532d';
      ctx.fillRect(0, (i * h) / stripes, w, h / stripes + 1);
    }
    // viñeta
    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.34)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    // líneas del campo
    const x0 = P.x(0), x1 = P.x(100), y0 = P.y(0), y1 = P.y(100);
    ctx.strokeStyle = 'rgba(226,246,228,.78)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    // línea de medio campo y círculo
    ctx.beginPath();
    ctx.moveTo(x0, P.y(50)); ctx.lineTo(x1, P.y(50));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x(50), P.y(50), P.u * 9.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(P.x(50), P.y(50), 1.8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(226,246,228,.85)';
    ctx.fill();
    // áreas reales: arriba (rival, y=0) y abajo (propia, y=100)
    const uy = (y1 - y0) / 100;
    const area = (top, flip) => {
      const bw = P.u * 40, sw = P.u * 18;
      const bh = uy * 16.5, sh = uy * 6.5;
      const bx = P.x(50) - bw / 2, sx = P.x(50) - sw / 2;
      if (flip) {
        ctx.strokeRect(bx, y1 - bh, bw, bh);
        ctx.strokeRect(sx, y1 - sh, sw, sh);
        ctx.beginPath();
        ctx.arc(P.x(50), y1 - uy * 11, 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeRect(bx, y0, bw, bh);
        ctx.strokeRect(sx, y0, sw, sh);
        ctx.beginPath();
        ctx.arc(P.x(50), y0 + uy * 11, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    area(0, false);
    area(100, true);

    const rChip = P.u * 2.55;

    // estela del balón
    st.ball.trail.forEach((tp, i) => {
      const a = (i / st.ball.trail.length) * 0.34;
      ctx.beginPath();
      ctx.arc(P.x(tp.x), P.y(tp.y), rChip * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(248,250,252,${a})`;
      ctx.fill();
    });

    // chapas rivales
    st.opps.forEach((o) => {
      drawChip(ctx, P, P.x(o.x), P.y(o.y), rChip, cfg.kits.opp, o.num, {
        label: o.name, gk: o.pos === 'POR',
        owner: !!(st.ball.owner && st.ball.owner.side === 'a' && st.ball.owner.idx === o.idx),
        pulse: o.pulse, labelColor: '#fecaca',
      });
    });
    // tus chapas (encima: son las protagonistas)
    st.users.forEach((u) => {
      if (!u) return;
      drawChip(ctx, P, P.x(u.x), P.y(u.y), rChip, cfg.kits.user, u.num, {
        label: u.name, gk: u.pos === 'POR',
        owner: !!(st.ball.owner && st.ball.owner.side === 'h' && st.ball.owner.idx === u.idx),
        pulse: u.pulse, labelColor: '#fff0cd',
      });
    });

    // balón
    const bx = P.x(st.ball.x), by = P.y(st.ball.y);
    const br = rChip * 0.34;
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

    // destello de gol
    if (st.celebrate > 0) {
      const home = st.celebrateSide === 'h';
      const a = clamp(st.celebrate / 1.7, 0, 1) * 0.30;
      const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
      g.addColorStop(0, home ? `rgba(243,210,142,${a})` : `rgba(251,113,133,${a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.font = `800 ${Math.round(w * 0.075)}px Rajdhani, Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = home ? `rgba(255,240,205,${clamp(st.celebrate, 0, 1)})` : `rgba(254,202,202,${clamp(st.celebrate, 0, 1)})`;
      ctx.shadowColor = 'rgba(0,0,0,.65)';
      ctx.shadowBlur = 8;
      ctx.fillText(home ? t('¡GOL!') : t('Gol del rival'), w / 2, h * 0.30);
      ctx.shadowBlur = 0;
    }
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
    if (dom.badge) {
      const mine = st.possession === 'h';
      dom.badge.textContent = st.finished
        ? t('Simulación terminada')
        : mine ? t('Con balón: despliegue y flechas') : t('Sin balón: repliegue y presión');
      dom.badge.classList.toggle('tsim__badge--off', !mine);
    }
    if (dom.logVer !== st.logVer) renderLog();
  }

  function renderLog() {
    if (!dom || !dom.log || !st) return;
    dom.logVer = st.logVer;
    dom.log.innerHTML = st.log.map(e =>
      `<div class="tsim__entry"><b>${String(e.min).padStart(2, '0')}'</b><span>${e.html}</span></div>`
    ).join('');
  }

  function syncControls() {
    if (!dom || !st) return;
    if (dom.play) {
      dom.play.textContent = st.paused || st.speed === 0 ? t('Reanudar') : t('Pausa');
      dom.play.classList.toggle('is-on', st.paused || st.speed === 0);
      dom.play.disabled = !!st.finished;
    }
    dom.speeds.forEach((b) => {
      b.classList.toggle('is-on', !st.paused && st.speed === Number(b.getAttribute('data-tsim-speed')));
    });
  }

  /* ---------- API ---------- */
  function tick0() {
    // primer pintado inmediato al montar, sin esperar al próximo frame
    if (dom && dom.canvas) { draw(); syncHud(); }
  }

  return {
    configure,
    mount,
    get state() { return st; },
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
      st = freshState(cfg);
      st.speed = speed;
      pushLog(t('Saque inicial: tus chapas ejecutan el dibujo activo contra {team}.', { team: cfg.opp.name }));
      if (dom) { dom.logVer = -1; renderLog(); syncControls(); tick0(); }
    },
  };
})();
