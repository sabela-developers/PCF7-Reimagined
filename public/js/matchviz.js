/* matchviz.js — visor 2D del partido (factory F-21, spec partido-visual V1;
   feed perezoso F-22 V2).

   No simula nada: REPRODUCE sobre un campo SVG los eventos que league.js
   decide. Dos vías de eventos:
   - modelo cerrado (V1): model.events completo — paridad estricta con la
     crónica: mismos eventos, mismos minutos, mismo orden.
   - partido abierto (F-22): opts.feed(upto) devuelve lo narrado hasta el
     reloj actual y opts.peek(upto) el minuto del próximo evento
     pendiente; la línea de tiempo crece con lo narrado y un cambio en
     pausa re-sortea en el motor lo que aún no se emitió.
   El reloj base es el de la crónica (BASE_TICK ms por minuto a ×1) y las
   velocidades ×1/×2/×4, la pausa y el salto al siguiente evento los
   gobierna el controlador.

   El modelo lo prepara app.js:
     { seed, userHome, events?,
       home: { name, short, colors:[c1,c2], strength, xi:[{id,pos,name}] },
       away: { ídem } }
   Los puntos del usuario se identifican por pid (los eventos user llevan
   pid real); los del rival son posiciones estimadas de D.leaguePlayers.
   El RNG es propio (mulberry32 sobre model.seed): el dibujo de cada
   partido es determinista y el harness puede verificarlo.

   API: ctl = PCF.matchviz.mount(host, model,
          { onMinute, onEvent, onFinish, feed?, peek? })
   ctl.state() → { min, speed, paused, finished, eventsDone, eventsTotal,
                   nextEventMin, tickMs }  — para la barra y el harness.
   ctl.addEvents(list) — narra eventos externos al momento (cambios).
   ctl.fork(min) — descarta lo pendiente tras un re-sorteio del motor.
   ctl.subDot(outId, inP) — el punto del saliente pasa al entrante. */
window.PCF = window.PCF || {};
PCF.matchviz = (() => {
  const FW = 100, FH = 62;            // campo lógico (largo × ancho)
  const BASE_TICK = 75;               // ms/minuto a ×1 — el de la crónica
  const POS_X = { POR: 5.5, DEF: 21, MED: 43, DEL: 64 };
  const POS_SPREAD = { DEF: 11.5, MED: 10.5, DEL: 15 };
  const LINE_ORDER = ['POR', 'DEF', 'MED', 'DEL'];
  const FALLBACK_XI = ['POR', 'DEF', 'DEF', 'DEF', 'DEF', 'MED', 'MED', 'MED', 'MED', 'DEL', 'DEL'];

  const mulberry32 = a => function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  /* Once en líneas: agrupa por posición gruesa y reparte cada línea en
     vertical alrededor del eje. El local ataca hacia la derecha (x→100)
     y el visitante se dibuja en espejo. */
  function formationDots(team, side, rnd) {
    const xi = (team.xi && team.xi.length ? team.xi : FALLBACK_XI.map(pos => ({ pos })))
      .slice(0, 11);
    const lines = { POR: [], DEF: [], MED: [], DEL: [] };
    xi.forEach(p => { (lines[p.pos] || lines.MED).push(p); });
    /* Un solo portero dibujado: los POR sobrantes del roster caen a la
       línea de defensa. */
    while (lines.POR.length > 1) lines.DEF.unshift(lines.POR.pop());
    /* Si la plantilla no trae líneas reconocibles, cae al 4-4-2 honesto. */
    if (!lines.POR.length || (!lines.DEF.length && !lines.DEL.length)) {
      const flat = FALLBACK_XI.map((pos, i) => ({ pos, name: xi[i] && xi[i].name }));
      lines.POR = flat.filter(p => p.pos === 'POR');
      lines.DEF = flat.filter(p => p.pos === 'DEF');
      lines.MED = flat.filter(p => p.pos === 'MED');
      lines.DEL = flat.filter(p => p.pos === 'DEL');
    }
    const dots = [];
    LINE_ORDER.forEach(line => {
      const players = lines[line];
      const n = players.length;
      players.forEach((p, i) => {
        const bx = POS_X[line];
        const by = line === 'POR' ? 31 : 31 + (i - (n - 1) / 2) * (POS_SPREAD[line] || 11);
        dots.push({
          p, line, side,
          bx, by,                       // posición base (coordenadas del local)
          x: 0, y: 0,                   // posición viva
          w1: 1.4 + rnd() * 1.6,        // amplitud del vaivén
          w2: 1.2 + rnd() * 1.4,
          f1: 0.25 + rnd() * 0.35,      // frecuencias lentas (por minuto)
          f2: 0.2 + rnd() * 0.3,
          p1: rnd() * 6.28, p2: rnd() * 6.28,
        });
      });
    });
    return dots;
  }

  /* Fases de posesión: reparten los 90' en tramos de 3-8' con el lado
     ponderado por la fuerza relativa (acotada: no hay monopolios). */
  function buildPhases(model, rnd) {
    const sh = model.home.strength || 70, sa = model.away.strength || 70;
    const share = clamp(sh / (sh + sa), 0.32, 0.68);
    const phases = [];
    let t = 0, side = rnd() < share ? 'h' : 'a';
    while (t < 90) {
      const dur = 3 + rnd() * 5;
      phases.push({ side, until: Math.min(90, t + dur) });
      t += dur;
      if (rnd() < (side === 'h' ? 1 - share : share)) side = side === 'h' ? 'a' : 'h';
    }
    return phases;
  }
  const phaseAt = (phases, min) => phases.find(p => min < p.until) || phases[phases.length - 1];

  function pitchSvg() {
    const L = [];                                  // líneas blancas
    L.push(`<rect x="2" y="2" width="96" height="58" fill="none" stroke-width=".45"/>`);
    L.push(`<line x1="50" y1="2" x2="50" y2="60" stroke-width=".45"/>`);
    L.push(`<circle cx="50" cy="31" r="7.2" fill="none" stroke-width=".45"/>`);
    L.push(`<circle cx="50" cy="31" r=".8" stroke="none" class="mviz__mark"/>`);
    [[2, 1], [98, -1]].forEach(([x, s]) => {       // áreas en ambos fondos
      L.push(`<rect x="${s > 0 ? x : x - 13}" y="16" width="13" height="30" fill="none" stroke-width=".45"/>`);
      L.push(`<rect x="${s > 0 ? x : x - 5}" y="24" width="5" height="14" fill="none" stroke-width=".45"/>`);
      L.push(`<circle cx="${x + s * 8.5}" cy="31" r=".8" stroke="none" class="mviz__mark"/>`);
      L.push(`<path d="M ${x + s * 13} 26.5 A 7.2 7.2 0 0 1 ${x + s * 13} 35.5" fill="none" stroke-width=".45"/>`);
      L.push(`<rect x="${s > 0 ? 0.4 : 98}" y="27" width="1.6" height="8" fill="none" stroke-width=".45"/>`);
    });
    return `<svg class="mviz__svg" viewBox="0 0 ${FW} ${FH}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect x="0" y="0" width="${FW}" height="${FH}" fill="#2d8a4e"/>
      ${Array.from({ length: 8 }, (_, i) => `<rect x="${i * 12.5}" y="0" width="6.25" height="${FH}" fill="#267a44" opacity=".55"/>`).join('')}
      <g stroke="#e8f5e9" opacity=".55" fill="none">${L.join('')}</g>
      <g class="mviz__fxl"></g><g class="mviz__dots"></g><circle class="mviz__ball" r=".95" cx="50" cy="31"/>
    </svg>`;
  }

  function mount(host, model, opts = {}) {
    const rnd = mulberry32((model.seed >>> 0) || 1);
    host.innerHTML = pitchSvg() +
      `<div class="mviz__tl"><div class="mviz__tl-fill"></div>${(model.events || [])
        .map(e => `<span class="mviz__tl-ev ev--${e.type}${e.user ? ' is-user' : ''}" style="left:${clamp(e.min, 0, 90) / 90 * 100}%" title="${e.min}'"></span>`)
        .join('')}</div>`;
    const svg = host.querySelector('.mviz__svg');
    const gDots = host.querySelector('.mviz__dots');
    const gFx = host.querySelector('.mviz__fxl');
    const ballEl = host.querySelector('.mviz__ball');
    const tlFill = host.querySelector('.mviz__tl-fill');

    const dots = formationDots(model.home, 'h', rnd).concat(formationDots(model.away, 'a', rnd));
    const isUserDot = d => model.userHome ? d.side === 'h' : d.side === 'a';
    dots.forEach(d => {
      const team = d.side === 'h' ? model.home : model.away;
      const cols = team.colors || ['#ffffff', '#1e293b'];
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'mviz__pl' + (isUserDot(d) ? ' is-user' : ''));
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('r', '1.7');
      c.setAttribute('fill', cols[0] || '#ffffff');
      c.setAttribute('stroke', cols[1] || '#1e293b');
      c.setAttribute('stroke-width', '.45');
      g.appendChild(c);
      if (d.p && d.p.name) {
        const tt = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        tt.textContent = d.p.name;
        g.appendChild(tt);
      }
      gDots.appendChild(g);
      d.el = g;
      /* Acomodo inicial: cada punto nace en su puesto. */
      const m = d.side === 'h' ? 1 : -1;
      d.x = d.side === 'h' ? d.bx : FW - d.bx;
      d.y = d.by;
      g.setAttribute('transform', `translate(${d.x} ${d.y})`);
      d.m = m;
    });
    const pidMap = new Map();
    dots.forEach(d => { if (d.p && d.p.id != null) pidMap.set(String(d.p.id), d); });

    /* Partido abierto (F-22): con opts.feed los eventos llegan perezosos
       según el reloj — evs solo archiva lo ya narrado y la línea de
       tiempo crece con cada evento emitido. */
    const liveFeed = typeof opts.feed === 'function';
    const evs = liveFeed ? [] : (model.events || []).slice().sort((a, b) => a.min - b.min);
    const phases = buildPhases(model, rnd);
    const anim = !document.documentElement.classList.contains('no-anim');

    let min = 0, idx = 0, speed = 1, paused = false, finished = false;
    let raf = 0, last = 0, dead = false;
    let ball = { x: 50, y: 31 }, wp = { x: 50, y: 31 }, wpT = 0;
    const sideShift = { h: 0, a: 0 };      // empuje del equipo con posesión
    const fxList = [];                     // destellos vivos {el,born,dur}
    let emitted = 0;

    const tlHost = host.querySelector('.mviz__tl');
    const addMarker = e => {
      if (!tlHost) return;
      const s = document.createElement('span');
      s.className = `mviz__tl-ev ev--${e.type}${e.user ? ' is-user' : ''}`;
      s.style.left = (clamp(e.min, 0, 90) / 90 * 100) + '%';
      s.title = `${e.min}'`;
      tlHost.appendChild(s);
    };

    const emitEvent = e => {
      emitted++;
      if (e.type === 'goal') goalFlash(e);
      else if (e.type === 'card') pulse(e, '#facc15');
      else if (e.type === 'red') pulse(e, '#ef4444');
      else if (e.type === 'tactic') pulse(e, '#38bdf8');
      else if (e.type === 'sub') pulse(e, '#4ade80');
      else if (e.type === 'info') spawnFx(50, 31, '#6ee7b7', 1.5, 6, 1.4);
      if (opts.onEvent) opts.onEvent(e);
    };
    const emitDue = () => {
      if (liveFeed) {
        /* Todo lo que el motor entrega es debido ya (feed solo devuelve
           min <= upto) — se narra en orden y gana su marca en la línea. */
        opts.feed(min).forEach(e => { addMarker(e); evs.push(e); emitEvent(e); });
        idx = evs.length;
        return;
      }
      while (idx < evs.length && evs[idx].min <= min) emitEvent(evs[idx++]);
    };
    const spawnFx = (x, y, color, r0, r1, dur) => {
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', x); c.setAttribute('cy', y);
      c.setAttribute('fill', 'none'); c.setAttribute('stroke', color);
      c.setAttribute('stroke-width', '.7');
      gFx.appendChild(c);
      fxList.push({ el: c, born: min, r0, r1, dur });
    };
    const goalX = side => side === 'h' ? FW - 1.2 : 1.2;   // meta que encaja
    const goalFlash = e => spawnFx(goalX(e.side), 31, e.user ? '#fde047' : '#f87171', 1, 7, 1.6);
    const pulse = (e, color) => {
      const d = e.pid != null ? pidMap.get(String(e.pid)) : null;
      if (d) spawnFx(d.x, d.y, color, 1.7, 5, 1.4);
      else spawnFx(ball.x, ball.y, color, 1.4, 4, 1.2);
    };

    /* Punto de mira del balón: si el próximo evento está cerca el balón
       conduce la jugada (al área si es gol, al actor si lleva pid, al
       centro en las pausas); si no, fase de posesión normal. En el
       partido abierto no hay eventos por delante que espiar — el balón
       juega siempre la posesión de fase. */
    const nextWp = () => {
      const e = liveFeed ? null : evs[idx];
      if (e && e.min - min < 2.2) {
        if (e.type === 'goal') { wp = { x: goalX(e.side), y: 31 + (rnd() - 0.5) * 5 }; return; }
        const d = e.pid != null ? pidMap.get(String(e.pid)) : null;
        if (d) { wp = { x: d.x, y: d.y }; return; }
        wp = { x: 50, y: 31 }; return;
      }
      const ph = phaseAt(phases, min);
      const atk = ph.side === 'h';
      if (rnd() < 0.22) wp = { x: 42 + rnd() * 16, y: 14 + rnd() * 34 };           // elaboración atrás
      else if (atk) wp = { x: 58 + rnd() * 32, y: 9 + rnd() * 44 };                // campo rival (local)
      else wp = { x: 42 - rnd() * 32, y: 9 + rnd() * 44 };
    };
    nextWp();

    const frame = ts => {
      if (dead) return;
      if (!host.isConnected) { ctl.stop(); return; }
      const dt = last ? Math.min(200, ts - last) : 0;
      last = ts;
      const dmin = paused ? 0 : dt / (BASE_TICK / speed);    // minutos de partido transcurridos
      if (dmin > 0) {
        min = Math.min(90, min + dmin);
        wpT -= dmin;
        if (wpT <= 0) { nextWp(); wpT = 0.8 + rnd() * 0.9; }
        emitDue();
        if (opts.onMinute) opts.onMinute(Math.floor(min));
        if (tlFill) tlFill.style.width = (min / 90 * 100) + '%';
      }
      /* Posesión viva: el equipo con balón empuja unos metros. */
      const ph = phaseAt(phases, min);
      ['h', 'a'].forEach(s => {
        const target = ph.side === s ? 1 : 0;
        sideShift[s] = lerp(sideShift[s], target, clamp(dt / 600, 0, 1));
      });
      /* Balón hacia el punto de mira. */
      const bdx = wp.x - ball.x, bdy = wp.y - ball.y;
      const bdist = Math.hypot(bdx, bdy);
      const bstep = 30 * dmin;                               // la pausa congela también el balón
      if (bdist > 0.01) { const k = Math.min(1, bstep / bdist); ball.x += bdx * k; ball.y += bdy * k; }
      ballEl.setAttribute('cx', ball.x.toFixed(2));
      ballEl.setAttribute('cy', ball.y.toFixed(2));
      /* Puntos: vaivén lento + empuje de la posesión + acercamiento al
         portador (los dos más cercanos del lado con balón). */
      let carrier = null, carrierD = 9;
      dots.forEach(d => {
        const amp = anim ? 1 : 0;
        const push = sideShift[d.side] * d.m * (d.line === 'POR' ? 1 : d.line === 'DEF' ? 4 : d.line === 'MED' ? 8 : 11);
        const tx = (d.side === 'h' ? d.bx : FW - d.bx) + push + amp * d.w1 * Math.cos(min * d.f1 + d.p1);
        const ty = d.by + amp * d.w2 * Math.sin(min * d.f2 + d.p2);
        d.x = lerp(d.x, tx, clamp(dt / 240, 0, 1));
        d.y = lerp(d.y, ty, clamp(dt / 240, 0, 1));
        const distBall = d.side === ph.side ? Math.hypot(d.x - ball.x, d.y - ball.y) : 99;
        if (distBall < carrierD) { carrierD = distBall; carrier = d; }
        d.el.setAttribute('transform', `translate(${d.x.toFixed(2)} ${d.y.toFixed(2)})`);
      });
      if (carrier) {                                         // el portador se pega al balón
        carrier.x = lerp(carrier.x, ball.x, 0.5);
        carrier.y = lerp(carrier.y, ball.y, 0.5);
        carrier.el.setAttribute('transform', `translate(${carrier.x.toFixed(2)} ${carrier.y.toFixed(2)})`);
      }
      /* Destellos. */
      for (let i = fxList.length - 1; i >= 0; i--) {
        const f = fxList[i], k = (min - f.born) / f.dur;
        if (k >= 1) { f.el.remove(); fxList.splice(i, 1); continue; }
        f.el.setAttribute('r', lerp(f.r0, f.r1, k).toFixed(2));
        f.el.setAttribute('opacity', (1 - k).toFixed(2));
      }
      if (min >= 90 && !finished) {
        finished = true;
        if (opts.onFinish) opts.onFinish();
        return;                                            // sin rAF: el dibujo queda quieto
      }
      raf = requestAnimationFrame(frame);
    };

    const ctl = {
      play() { if (!paused || finished) return; paused = false; },
      pause() { paused = true; },
      toggle() { if (!finished) paused = !paused; return paused; },
      setSpeed(k) { speed = clamp(Number(k) || 1, 1, 4); return speed; },
      jumpNext() {
        const nm = liveFeed
          ? (opts.peek ? opts.peek(min) : null)
          : (idx < evs.length ? evs[idx].min : null);
        if (nm == null) { min = 90; }
        else min = Math.max(min, nm);
        emitDue();
        if (opts.onMinute) opts.onMinute(Math.floor(min));
        if (tlFill) tlFill.style.width = (min / 90 * 100) + '%';
        return nm;
      },
      /* F-22: un cambio en pausa re-sortea en el motor lo aún no
         narrado — aquí solo hay que soltar lo pendiente local. */
      fork(min2) {
        for (let i = evs.length - 1; i >= 0; i--) if (evs[i].min > min2) evs.splice(i, 1);
        idx = Math.min(idx, evs.length);
      },
      /* F-22: narra eventos externos al momento (cambios del míster) y
         les planta su marca en la línea de tiempo. */
      addEvents(list) { (list || []).forEach(e => { addMarker(e); emitEvent(e); }); },
      /* F-22: el punto del que sale lo hereda el que entra. */
      subDot(outId, inP) {
        const d = outId != null ? pidMap.get(String(outId)) : null;
        if (!d) return false;
        pidMap.delete(String(outId));
        d.p = inP || { id: null, name: null };
        if (inP && inP.id != null) pidMap.set(String(inP.id), d);
        let tt = d.el.querySelector('title');
        if (inP && inP.name) {
          if (!tt) { tt = document.createElementNS('http://www.w3.org/2000/svg', 'title'); d.el.appendChild(tt); }
          tt.textContent = inP.name;
        } else if (tt) tt.remove();
        spawnFx(d.x, d.y, '#4ade80', 1.7, 6, 1.4);
        return true;
      },
      stop() { dead = true; if (raf) cancelAnimationFrame(raf); raf = 0; if (active === ctl) active = null; },
      state() {
        return {
          min, speed, paused, finished, tickMs: BASE_TICK,
          eventsDone: liveFeed ? emitted : idx,
          eventsTotal: liveFeed ? emitted : evs.length,
          nextEventMin: liveFeed
            ? (opts.peek ? opts.peek(min) : null)
            : (idx < evs.length ? evs[idx].min : null),
        };
      },
      el: host,
    };
    active = ctl;
    raf = requestAnimationFrame(frame);
    return ctl;
  }

  let active = null;
  return { mount, active: () => active, BASE_TICK };
})();
