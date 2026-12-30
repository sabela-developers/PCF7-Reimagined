/* matchviz.js — visor 2D del partido (factory F-21, spec partido-visual V1;
   feed perezoso F-22 V2; recreación de jugadas firmadas F-23 V3).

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

   V3 (spec regla 4): las flechas del plan activo viajan en model.pro
   (deltas normalizados por slot) y se pintan pegadas a los puntos —
   cada jugador instruido recorre periódicamente su vector dibujado.
   Además los sucesos firmados (gol por canal, intervención defensiva,
   ruptura de la jugada pautada) se RECREAN: ~2.4' antes de su minuto la
   jugada se coreografía (actor, apoyos, secuencia del balón) con su
   polilínea y el globo del canal. En el partido abierto el espejo es
   opts.peekAll(upto) — el sorteo por delante sigue siendo retractil.

   API: ctl = PCF.matchviz.mount(host, model,
          { onMinute, onEvent, onFinish, feed?, peek?, peekAll?, playLabel? })
   ctl.state() → { min, speed, paused, finished, eventsDone, eventsTotal,
                   nextEventMin, tickMs, vecs, play, plays }
                   — para la barra y el harness.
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
  const PLAY_LEAD = 2.4;            // ventana de recreación antes del suceso

  /* V3: ¿el suceso lleva firma recreable? Gol por canal, gol de jugada
     ensayada (pattern), intervención defensiva (tactic con canal) y
     ruptura por cohesión (tactic sin canal — nunca el informe del 90'). */
  const signedKind = e => {
    if (!e || !e.user) return null;
    if (e.type === 'goal') {
      if (e.pattern) return 'pattern';
      return e.tactical ? 'gol-' + e.tactical : null;
    }
    if (e.type === 'tactic' && e.min < 90 && !/^Informe/.test(e.key || ''))
      return e.tactical ? 'stop-' + e.tactical : 'ruptura';
    return null;
  };

  /* Once en líneas: agrupa por posición gruesa y reparte cada línea en
     vertical alrededor del eje. El local ataca hacia la derecha (x→100)
     y el visitante se dibuja en espejo. */
  function formationDots(team, side, rnd) {
    const xi = (team.xi && team.xi.length ? team.xi : FALLBACK_XI.map(pos => ({ pos })))
      .slice(0, 11);
    const lines = { POR: [], DEF: [], MED: [], DEL: [] };
    /* El slot es el índice en el once — la clave con la que la pizarra
       PRO refiere a cada jugador (sus flechas viven por slot). */
    xi.forEach((p, i) => { (lines[p.pos] || lines.MED).push({ p, slot: i }); });
    /* Un solo portero dibujado: los POR sobrantes del roster caen a la
       línea de defensa. */
    while (lines.POR.length > 1) lines.DEF.unshift(lines.POR.pop());
    /* Si la plantilla no trae líneas reconocibles, cae al 4-4-2 honesto. */
    if (!lines.POR.length || (!lines.DEF.length && !lines.DEL.length)) {
      const flat = FALLBACK_XI.map((pos, i) => ({ p: { pos, name: xi[i] && xi[i].name }, slot: i }));
      lines.POR = flat.filter(g => g.p.pos === 'POR');
      lines.DEF = flat.filter(g => g.p.pos === 'DEF');
      lines.MED = flat.filter(g => g.p.pos === 'MED');
      lines.DEL = flat.filter(g => g.p.pos === 'DEL');
    }
    const dots = [];
    LINE_ORDER.forEach(line => {
      const players = lines[line];
      const n = players.length;
      players.forEach((g, i) => {
        const p = g.p;
        const bx = POS_X[line];
        const by = line === 'POR' ? 31 : 31 + (i - (n - 1) / 2) * (POS_SPREAD[line] || 11);
        dots.push({
          p, slot: g.slot, line, side,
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
        .map(e => `<span class="mviz__tl-ev ev--${e.type}${e.user ? ' is-user' : ''}${signedKind(e) ? ' is-signed' : ''}" style="left:${clamp(e.min, 0, 90) / 90 * 100}%" title="${e.min}'"></span>`)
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

    /* V3 (spec regla 4): las flechas del plan activo, pegadas a los
       puntos del usuario — cada jugador instruido lleva su cheurón en la
       dirección dibujada y recorre el vector periódicamente (en frame).
       Los deltas llegan normalizados (x profundidad al ataque, y anchura)
       y se escalan al campo con el espejo del lado del usuario. */
    const userSide = model.userHome ? 'h' : 'a';
    const mir = userSide === 'h' ? 1 : -1;
    const proArrows = (model.pro && model.pro.arrows) || {};
    dots.forEach(d => {
      if (d.side !== userSide || d.slot == null) return;
      const a = proArrows[String(d.slot)];
      if (!a) return;
      const vx = (a.x || 0) * 100 * mir, vy = (a.y || 0) * 62;
      const len = Math.hypot(vx, vy);
      if (len < 1.5) return;
      const cap = Math.min(len, 14) / len;
      d.vec = { x: vx * cap, y: vy * cap, kind: a.kind || 'run' };
      d.rp = rnd();                            // fase propia del recorrido
      const ux = vx / len, uy = vy / len, nl = Math.min(4.2, len * 0.5);
      const tx = ux * nl, ty = uy * nl, px = -uy * 0.9, py = ux * 0.9;
      const pth = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      pth.setAttribute('d',
        `M 0 0 L ${tx.toFixed(2)} ${ty.toFixed(2)}` +
        ` M ${tx.toFixed(2)} ${ty.toFixed(2)} L ${(tx - ux * 1.3 + px).toFixed(2)} ${(ty - uy * 1.3 + py).toFixed(2)}` +
        ` M ${tx.toFixed(2)} ${ty.toFixed(2)} L ${(tx - ux * 1.3 - px).toFixed(2)} ${(ty - uy * 1.3 - py).toFixed(2)}`);
      pth.setAttribute('class', `mviz__vec mviz__vec--${d.vec.kind}`);
      d.el.insertBefore(pth, d.el.firstChild);
    });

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
    /* PI-14: el «Descanso» del 45' es una parada real, no una línea más.
       halftime congela reloj y arcade hasta que el míster pulsa Seguir. */
    let halftime = false, halfDone = false, halfPending = false;
    const sideShift = { h: 0, a: 0 };      // empuje del equipo con posesión
    const fxList = [];                     // destellos vivos {el,born,dur}
    let emitted = 0;
    let lastTag = null;                    // PV-21: último punto plafeado

    /* PV-21: posesión real del tramo jugado — en el visor es el reparto
       de las fases ya corridas (el modelo honesto de quién lleva el
       balón); en el interactivo son los segundos reales de posesión de
       la capa arcade. Devuelve el % del usuario o null al inicio. */
    const possState = () => {
      if (arc) {
        const p = arc.state().stats.poss;      // fracción tU/(tU+tR) o null
        return p == null || min < 1 ? null : Math.round(p * 100);
      }
      if (min < 1) return null;
      let th = 0, t0 = 0;
      for (const p of phases) {
        if (p.side === 'h') th += Math.max(0, Math.min(min, p.until) - t0);
        t0 = p.until;
        if (t0 >= min) break;
      }
      const hp = th / min * 100;
      return Math.round(userSide === 'h' ? hp : 100 - hp);
    };

    /* ---------- PI-14: pantalla de descanso ----------
       PCF5 muestra FINAL PRIMERA PARTE, deja tocar la alineación y SEGUIR
       reanuda la segunda. Aquí la pieza vive sobre el césped del visor; la
       alineación/cambios reales son el panel ya existente del partido. */
    const halfEl = document.createElement('div');
    halfEl.className = 'mviz__half';
    halfEl.hidden = true;
    host.appendChild(halfEl);
    const halfT = key => window.PCF && PCF.i18n ? PCF.i18n.t(key) : key;
    const resetShape = () => {
      dots.forEach(d => {
        d.x = d.side === 'h' ? d.bx : FW - d.bx;
        d.y = d.by;
        d.vx = 0; d.vy = 0; d._px = d.x; d._py = d.y;
        d.arcLock = false;
        if (d.el) d.el.setAttribute('transform', `translate(${d.x.toFixed(2)} ${d.y.toFixed(2)})`);
      });
      sideShift.h = 0; sideShift.a = 0;
    };
    const scoreline = () => {
      let hg = 0, ag = 0;
      evs.forEach(e => { if (e && e.type === 'goal') { if (e.side === 'h') hg++; else ag++; } });
      return `${hg} - ${ag}`;
    };
    const resumeHalftime = () => {
      if (!halftime) return false;
      halftime = false;
      halfEl.hidden = true;
      halfEl.innerHTML = '';
      resetShape();
      if (arc && typeof arc.kickoff === 'function') {
        arc.half = 2;
        arc.kickoff(userSide === 'h' ? 'a' : 'h');
      }
      else {
        ball.x = 50; ball.y = 31;
        wp = { x: 50, y: 31 }; wpT = 0.8;
      }
      paused = false;
      if (opts.onHalfResume) opts.onHalfResume();
      spawnFx(50, 31, '#fde047', 0.9, 7.2, 1.1);
      return true;
    };
    const showHalftime = () => {
      if (halfDone || finished) return;
      /* Un penalti señalado antes del descanso se lanza antes de la
         parada: no se borra con el reinicio de la segunda parte. La
         entrada ya en vuelo también termina de resolverse para que una
         falta dentro no dependa del frame exacto del 45'. */
      if (arc && (arc.penalty || (arc.foul && arc.foul.penalty) || arc.pendingTackle)) {
        halfPending = true;
        return;
      }
      halfPending = false;
      halfDone = true;
      halftime = true;
      paused = true;
      halfEl.innerHTML = `<div class="mviz__halfbox">
        <b>${halfT('Final de la primera parte')}</b>
        <span class="mviz__half-score"><i>45'</i>${scoreline()}</span>
        <span class="mviz__half-actions">
          <button type="button" class="btn mviz__half-changes" data-action="viz-changes">${halfT('Alineación')}</button>
          <button type="button" class="btn btn--go mviz__half-go" data-action="mviz-half-go">${halfT('Seguir')}</button>
        </span>
      </div>`;
      halfEl.hidden = false;
      const go = halfEl.querySelector('[data-action="mviz-half-go"]');
      if (go) go.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); resumeHalftime(); });
      if (window.PCF && PCF.audio && PCF.audio.fx && PCF.audio.fx.whistle) PCF.audio.fx.whistle();
    };

    const tlHost = host.querySelector('.mviz__tl');
    const addMarker = e => {
      if (!tlHost) return;
      const s = document.createElement('span');
      s.className = `mviz__tl-ev ev--${e.type}${e.user ? ' is-user' : ''}${signedKind(e) ? ' is-signed' : ''}`;
      s.style.left = (clamp(e.min, 0, 90) / 90 * 100) + '%';
      s.title = `${e.min}'`;
      tlHost.appendChild(s);
    };

    const emitEvent = e => {
      emitted++;
      if (e.type === 'goal') { goalFlash(e); if (arc) arc.onGoal(e); }
      else if (e.type === 'card') pulse(e, '#facc15');
      else if (e.type === 'red') {
        pulse(e, '#ef4444');
        const d = e.pid != null ? pidMap.get(String(e.pid)) : null;
        if (d) sendOffDot(d, 'red');
      }
      else if (e.type === 'tactic') pulse(e, '#38bdf8');
      else if (e.type === 'sub') pulse(e, '#4ade80');
      else if (e.type === 'info') {
        spawnFx(50, 31, '#6ee7b7', 1.5, 6, 1.4);
        if (e.key === 'Descanso') showHalftime();
      }
      if (play && e === play.ev) endPlay(true);   // V3: la jugada concluye al narrarse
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

    /* PI-8: la expulsión es una consecuencia física del partido, no solo
       una línea de crónica. La retirada es idempotente porque en el
       interactivo ocurre en el instante de la entrada y el evento oficial
       llega un frame después por el feed; en el visor la roja fija usa la
       misma puerta al narrarse. */
    const sentOffs = [];
    const sendOffDot = (d, reason) => {
      if (!d || d.sentOff) return null;
      d.sentOff = true;
      const rec = {
        side: d.side, user: isUserDot(d), slot: d.slot, line: d.line,
        pid: d.p && d.p.id != null ? d.p.id : null,
        name: d.p && d.p.name ? d.p.name : '',
        reason: reason || 'red', min: Math.round(min * 10) / 10,
      };
      const ix = dots.indexOf(d);
      if (ix >= 0) dots.splice(ix, 1);
      if (rec.pid != null) pidMap.delete(String(rec.pid));
      if (d.el) d.el.remove();
      if (play && play.moves && play.moves.has(d)) endPlay(false);
      sentOffs.push(rec);
      spawnFx(d.x, d.y, '#ef4444', 1.2, 6.8, 1.1);
      if (arc && typeof arc.onSentOff === 'function') arc.onSentOff(d, rec);
      return rec;
    };

    /* ---------- V3: recreación de jugadas firmadas ----------
       PLAY_LEAD minutos antes del suceso la jugada se coreografía: los
       puntos con guion siguen su ruta interpolada, el balón su secuencia
       y una polilínea dibuja el camino — gol de canal, patrón ensayado,
       intervención defensiva o ruptura a solas. La pausa la congela
       (deriva de min) y un cambio en pausa la aborta sin registrarla:
       el motor resorteó su suceso. */
    let play = null;
    const playsDone = [];

    const interpPts = (pts, tm) => {
      if (tm <= pts[0].t) return pts[0];
      const last = pts[pts.length - 1];
      if (tm >= last.t) return last;
      for (let i = 1; i < pts.length; i++) {
        if (tm <= pts[i].t) {
          const a = pts[i - 1], b = pts[i];
          const k = clamp((tm - a.t) / Math.max(0.001, b.t - a.t), 0, 1);
          const e = k * k * (3 - 2 * k);
          return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e) };
        }
      }
      return last;
    };

    const endPlay = done => {
      if (!play) return;
      if (done) playsDone.push({
        kind: play.kind, min: play.ev.min,
        pid: play.ev.pid != null ? play.ev.pid : null,
        channel: play.ev.tactical || null, pattern: !!play.ev.pattern,
        call: play.call ? play.call.textContent : null,
        moved: Math.round(play.moved * 10) / 10,
      });
      (play.polys || []).forEach(pl => pl.remove());
      if (play.call) {
        const c = play.call;
        c.classList.add('is-done');
        setTimeout(() => c.remove(), 1600);
      }
      play = null;
      wpT = 0;                                   // el balón vuelve a su juego
    };

    const buildPlay = e => {
      const kind = signedKind(e);
      if (!kind) return;
      const side = e.side || userSide;
      const dir = side === 'h' ? 1 : -1;
      const gx = goalX(side);                            // portería atacada
      const ownGx = side === 'h' ? 1.2 : FW - 1.2;       // portería propia
      const t0 = Math.max(min, e.min - PLAY_LEAD);
      play = { ev: e, kind, moves: new Map(), ball: null, surge: 0, actor: null, polys: null, call: null, moved: 0, lastXY: null };
      const actor = e.pid != null ? pidMap.get(String(e.pid)) : null;
      play.actor = actor;
      const M = (d, pts) => { if (d) play.moves.set(d, [{ t: t0, x: d.x, y: d.y }].concat(pts)); };
      const own = () => dots.filter(d => d.side === side && d.line !== 'POR');
      const nearestRival = (x, y) => {
        let rob = null, rd = 1e9;
        dots.forEach(d => {
          if (d.side === side || d.line === 'POR') return;
          const dd = Math.hypot(d.x - x, d.y - y);
          if (dd < rd) { rd = dd; rob = d; }
        });
        return rob;
      };
      if (kind === 'gol-run' || kind === 'pattern') {
        /* Desmarque (o jugada ensayada): el finalizador arranca la
           carrera dibujada; en patrón el balón pasa por el habilitador. */
        const passer = e.pid2 != null ? pidMap.get(String(e.pid2)) : null;
        const to = { x: gx - dir * 8, y: actor ? clamp(actor.y + (rnd() - 0.5) * 8, 13, 49) : 31 };
        M(actor, [{ t: e.min - 0.15, x: to.x, y: to.y }]);
        play.ball = passer
          ? [{ t: t0, x: ball.x, y: ball.y }, { t: e.min - 1.5, x: passer.x, y: passer.y }, { t: e.min - 0.2, x: to.x - dir * 4, y: to.y }, { t: e.min, x: gx, y: 31 }]
          : [{ t: t0, x: ball.x, y: ball.y }, { t: e.min - 1.1, x: gx - dir * 34, y: 26 + rnd() * 10 }, { t: e.min - 0.15, x: to.x, y: to.y }, { t: e.min, x: gx, y: 31 }];
      } else if (kind === 'gol-pressure') {
        /* Presión pautada: los dos más próximos acosan al portador, el
           balón se roba y el actor define a la contra. */
        const rob = nearestRival(ball.x, ball.y);
        const rp = rob ? { x: rob.x, y: rob.y } : { x: ball.x, y: ball.y };
        own().filter(d => d !== actor)
          .sort((a, b) => Math.hypot(a.x - rp.x, a.y - rp.y) - Math.hypot(b.x - rp.x, b.y - rp.y))
          .slice(0, 2)
          .forEach((m, i) => M(m, [{ t: e.min - 0.9, x: rp.x + (i ? 1.7 : -1.7), y: rp.y + (i ? -1.5 : 1.5) }]));
        const to = { x: gx - dir * 10, y: 31 + (rnd() - 0.5) * 14 };
        M(actor, [{ t: e.min - 0.85, x: rp.x, y: rp.y }, { t: e.min - 0.15, x: to.x, y: to.y }]);
        play.ball = [{ t: t0, x: ball.x, y: ball.y }, { t: e.min - 0.9, x: rp.x, y: rp.y }, { t: e.min - 0.55, x: to.x - dir * 12, y: to.y }, { t: e.min, x: gx, y: 31 }];
      } else if (kind === 'gol-lane') {
        /* Amplitud: el extremo llega a la cal y centra al rematador. */
        let wing = null, wd = -1;
        own().forEach(d => { const w = Math.abs(d.by - 31); if (w > wd) { wd = w; wing = d; } });
        const flank = wing && wing.by < 31 ? 8 : 54;
        const wingTo = { x: gx - dir * 14, y: flank };
        M(wing, [{ t: e.min - 0.8, x: wingTo.x, y: wingTo.y }]);
        const to = { x: gx - dir * 7, y: 31 + (flank < 31 ? 7 : -7) };
        M(actor, [{ t: e.min - 0.2, x: to.x, y: to.y }]);
        play.ball = [{ t: t0, x: ball.x, y: ball.y }, { t: e.min - 1.2, x: wingTo.x, y: wingTo.y }, { t: e.min - 0.25, x: to.x, y: to.y }, { t: e.min, x: gx, y: 31 }];
      } else if (kind === 'gol-shape') {
        /* Estructura: el bloque entero empuja y el balón progresa. */
        play.surge = dir * 9;
        const to = { x: gx - dir * 8, y: 31 + (rnd() - 0.5) * 8 };
        M(actor, [{ t: e.min - 0.2, x: to.x, y: to.y }]);
        play.ball = [{ t: t0, x: ball.x, y: ball.y }, { t: e.min - 0.9, x: 50 + dir * 16, y: 28 + rnd() * 6 }, { t: e.min - 0.2, x: to.x, y: to.y }, { t: e.min, x: gx, y: 31 }];
      } else if (kind === 'stop-run') {
        M(actor, [{ t: e.min - 0.1, x: ownGx + dir * 12, y: actor ? actor.y : 31 }]);
      } else if (kind === 'stop-pressure') {
        const rp = { x: ball.x, y: ball.y };
        M(actor, [{ t: e.min - 0.4, x: rp.x, y: rp.y }]);
        play.ball = [{ t: t0, x: ball.x, y: ball.y }, { t: e.min - 0.3, x: rp.x - dir * 5, y: rp.y + (rnd() - 0.5) * 8 }, { t: e.min, x: rp.x - dir * 13, y: rp.y + (rnd() - 0.5) * 10 }];
      } else if (kind === 'stop-marking') {
        /* Marcaje individual: el defensor se pega al delantero rival más
           cercano a la zona de peligro. */
        const rob = nearestRival(gx - dir * 24, 31);
        M(actor, rob ? [{ t: e.min - 0.3, x: rob.x - dir * 1.4, y: rob.y }] : []);
      } else if (kind === 'ruptura') {
        /* El actor arranca la jugada pautada SOLO — nadie le acompaña
           (ni apoyos ni balón) y acaba dándose la vuelta. */
        if (actor) M(actor, [
          { t: e.min - 1.1, x: actor.x + dir * 16, y: actor.y },
          { t: e.min - 0.1, x: actor.x, y: actor.y },
        ]);
      }
      /* La polilínea de la ruta (máx. 4 guionistas; la del actor, más
         gruesa) y el globo con el nombre del canal. */
      play.polys = [...play.moves.entries()].slice(0, 4).map(([d, pts]) => {
        const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        pl.setAttribute('points', pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
        pl.setAttribute('class', 'mviz__play' + (d === actor ? ' mviz__play--main' : ''));
        gFx.appendChild(pl);
        return pl;
      });
      if (opts.playLabel) {
        const txt = opts.playLabel(e);
        if (txt) {
          const c = document.createElement('div');
          c.className = 'mviz__call mviz__call--' + kind.split('-')[0];
          c.textContent = txt;
          host.appendChild(c);
          play.call = c;
        }
      }
    };

    /* El suceso firmado más próximo dentro de la ventana — el espejo del
       partido abierto es peekAll (sorteo por delante, retractable). */
    const scanPlay = () => {
      let best = null;
      const cand = e => { if (signedKind(e) && e.min > min && e.min - min <= PLAY_LEAD && (!best || e.min < best.min)) best = e; };
      if (liveFeed) { if (opts.peekAll) opts.peekAll(min + PLAY_LEAD + 0.05).forEach(cand); }
      else { for (let i = idx; i < evs.length && evs[i].min <= min + PLAY_LEAD; i++) cand(evs[i]); }
      if (best && (!play || play.ev !== best)) { if (play) endPlay(false); buildPlay(best); }
    };
    /* ¿Sigue el suceso de la jugada en el buffer del motor? Si un cambio
       en pausa lo resorteó, la recreación aborta sin registrarla. */
    const playAlive = () => {
      if (!play) return false;
      if (liveFeed) return !opts.peekAll || opts.peekAll(min + PLAY_LEAD + 0.05).includes(play.ev);
      return evs.includes(play.ev);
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

    /* ---------- PI-2 (F-40): partido interactivo ----------
       El míster maneja con las teclas de S.mcfg al jugador más cercano
       al balón (anillo oro; 'change' cambia de hombre): cursores mueven,
       'sprint' acelera, 'pass' busca compañero en la dirección marcada y
       'shoot' carga potencia por tiempo de pulsación. La posesión es de
       verdad: el rival presiona y roba por contacto, sus pases se pueden
       interceptar y el portero para. Los goles del usuario NACEN en el
       campo — opts.arcade.onUserGoal los inyecta al motor abierto—; los
       del rival los sigue narrando el sorteo. El reloj corre más lento
       que el del visor (opts.tickMs): el partido se juega, no se repasa. */
    const TICK = (typeof opts.tickMs === 'number' && opts.tickMs > 0) ? opts.tickMs : BASE_TICK;
    const ARC_SPD = { walk: 16, sprint: 26, chase: 15, rcarry: 13, rchase: 15, pass: 34, shotMin: 40, shotMax: 62 };
    /* ---------- PI-3 (F-41): pulido de física e IA ----------
       El balón tiene líneas: saque de banda del que no tocó último,
       saque de puerta o córner en el fondo según el último toque, y el
       vuelo rápido rebota contra los cuerpos ajenos al envío (bloqueos
       e intercepciones). Los remates dirigidos besan el palo. La IA
       rival defiende a dos en su campo, se ofrece en ataque, pasa con
       progreso y el portador esquiva al presionador; los compañeros del
       usuario soportan el ritmo final según el trabajo del preparador
       (opts.arcade.fit = enduranceFormMul: 1 sin resistencia → 0.5 con
       la especie madura — sin preparador rinden al ~60% al 90'). */
    const arc = opts.arcade ? (() => {
      const keyMap = {};
      Object.entries(opts.arcade.keys || {}).forEach(([a, code]) => {
        if (a !== 'pause' && typeof code === 'string' && code) keyMap[code] = a;
      });
      const rivalSide = userSide === 'h' ? 'a' : 'h';
      const atkGoalX = goalX(userSide);          // portería que ataca el usuario
      const ownGoalX = goalX(rivalSide);         // portería que defiende
      const mates = () => dots.filter(d => d.side === userSide && d.line !== 'POR');
      const rivalsOf = () => dots.filter(d => d.side === rivalSide && d.line !== 'POR');
      const keeperOf = side => dots.find(d => d.side === side && d.line === 'POR');
      const d2b = d => Math.hypot(d.x - ball.x, d.y - ball.y);
      /* Preparador físico (tabla rol-nivel-efecto de la spec): los
         compañeros movidos por IA aguantan el ritmo en el tramo final
         según la resistencia investigada (fit = enduranceFormMul). */
      const fit = typeof opts.arcade.fit === 'number' ? clamp(opts.arcade.fit, 0.5, 1) : 1;
      const aiMulAt = m => 1 - clamp((m - 62) / 28, 0, 1) * clamp((fit - 0.5) * 0.8, 0, 0.4);
      const nearest = (list, x, y, excl) => {
        let best = null, bd = 1e9;
        list.forEach(d => { if (d === excl) return; const dd = Math.hypot(d.x - x, d.y - y); if (dd < bd) { bd = dd; best = d; } });
        return best;
      };
      /* PI-4 (simulación viva PCF5): los atributos reales del pack gobiernan
         la capa arcade. Si el rival ligero no trae params se usa su media;
         sin media, 70 neutro. Los factores están acotados: un crack se nota,
         pero el partido sigue siendo arcade legible. */
      const attrOf = (d, k) => {
        const prm = d && d.p && d.p.params;
        const v = prm && Number(prm[k]);
        if (Number.isFinite(v) && v > 0) return clamp(v, 35, 99);
        const med = d && d.p && Number(d.p.med);
        return clamp(Number.isFinite(med) && med > 0 ? med : 70, 35, 99);
      };
      /* PI-10: el lesionado que sigue en el campo no se cura por arte de
         visor — corre castigado y sus gestos finos (regate/entrada) bajan
         hasta que el míster lo retira. */
      const hurtMul = d => d && d.hurt ? 0.58 : 1;
      const veMul = d => clamp(0.84 + (attrOf(d, 'VE') - 70) / 115, 0.78, 1.18);
      const walkOf = d => ARC_SPD.walk * veMul(d) * hurtMul(d);
      const sprintOf = d => ARC_SPD.sprint * veMul(d) * hurtMul(d);
      const chaseOf = d => ARC_SPD.chase * veMul(d) * hurtMul(d);
      const passSpeedOf = d => ARC_SPD.pass * clamp(0.86 + (attrOf(d, 'PA') - 70) / 115, 0.82, 1.16);
      const shotSkillOf = d => (attrOf(d, 'TI') * 0.62 + attrOf(d, 'FE') * 0.38);
      const shotErrOf = d => clamp(1.24 - (shotSkillOf(d) - 62) / 58, 0.58, 1.32);
      const stealRadiusOf = (att, holder) => clamp(1.16 + (attrOf(att, 'EN') - 70) / 105 - (attrOf(holder, 'AG') - 70) / 150, 0.92, 1.62);
      const keeperReachOf = gk => clamp((attrOf(gk, 'PO') - 70) / 85, -0.18, 0.34);
      const dribbleSkillOf = d => (attrOf(d, 'AG') * 0.58 + attrOf(d, 'CA') * 0.22 + attrOf(d, 'VE') * 0.2) * hurtMul(d);
      const defenderSkillOf = d => attrOf(d, 'EN') * 0.72 + attrOf(d, 'VE') * 0.28;
      /* PI-7: la entrada es otro perfil contextual (Tackling/Composure del
         simulador de referencia), no el mismo número del regate. EN manda,
         VE ayuda a llegar y CA evita la entrada desesperada. */
      const tackleSkillOf = d => (attrOf(d, 'EN') * 0.68 + attrOf(d, 'VE') * 0.18 + attrOf(d, 'CA') * 0.14) * hurtMul(d);
      const protectSkillOf = d => attrOf(d, 'AG') * 0.52 + attrOf(d, 'CA') * 0.32 + attrOf(d, 'VE') * 0.16;
      const sideTag = side => side === userSide ? 'u' : 'r';
      const dotSpeed = d => Math.hypot(d.vx || 0, d.vy || 0);
      const moveTo = (d, tx, ty, step) => {
        const dx = tx - d.x, dy = ty - d.y, dd = Math.hypot(dx, dy);
        if (dd < 0.01) return;
        const k = Math.min(1, step / dd);
        d.x += dx * k; d.y += dy * k;
      };
      const homeX = d => d.side === 'h' ? d.bx : FW - d.bx;
      /* PV-21: marca del jugador activo calcada a PCF5 (IF5PAMIT) — el
         anillo lleva además una flecha bajo los pies orientada siempre
         hacia la portería rival. */
      const ctlMark = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      ctlMark.setAttribute('class', 'mviz__ctlmark');
      const ringEl = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      ringEl.setAttribute('r', '2.7');
      ringEl.setAttribute('class', 'mviz__ctlring');
      const arrEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      arrEl.setAttribute('d', `M ${mir * 2.1} 4.3 L ${-mir * 1.4} 2.9 L ${-mir * 1.4} 5.7 Z`);
      arrEl.setAttribute('class', 'mviz__ctlarr');
      ctlMark.appendChild(ringEl);
      ctlMark.appendChild(arrEl);
      const powEl = document.createElement('div');
      powEl.className = 'mviz__power';
      powEl.innerHTML = '<i></i>';
      host.appendChild(powEl);
      /* PI-9: placa del penalti sobre el césped, en la gramática suelta
         del HUD PCF5 (sin caja de formulario). */
      const penEl = document.createElement('div');
      penEl.className = 'mviz__pen';
      penEl.hidden = true;
      host.appendChild(penEl);
      /* PI-10: carta médica sobre el césped — misma gramática visual que
         el penalti de PCF5, con banner y foto real/no_player. */
      const injEl = document.createElement('div');
      injEl.className = 'mviz__pen mviz__inj';
      injEl.hidden = true;
      host.appendChild(injEl);
      /* PI-11: carta del balón parado lateral/córner — la misma pieza
         suelta PCF5 del penalti, sin convertir el campo en formulario. */
      const spEl = document.createElement('div');
      spEl.className = 'mviz__pen mviz__sp';
      spEl.hidden = true;
      host.appendChild(spEl);
      const ti = (key, params) => window.PCF && PCF.i18n ? PCF.i18n.t(key, params || {}) : key;
      const st = {
        held: {}, ctl: null, holder: null, poss: 'free',
        ballV: null, passTo: null, passFrom: null, passGr: 0, shot: null,
        charge: null, stealCd: 0, goalAnim: null, trace: [],
        lastTouch: null, restart: null,
        manualCtl: 0, selCd: 0, autoMode: null,
        dribbleCd: 0, dribble: null, lastDribble: null,
        pendingTackle: null, lastTackle: null, foul: null, books: new Map(), sentOff: [],
        penalty: null, lastPenalty: null,
        setpiece: null, lastSetpiece: null,
        injury: null, lastInjury: null,
        half: 1,
        stats: { tU: 0, tR: 0, shotsU: 0, shotsR: 0, saves: 0, palo: 0, lateral: 0, corner: 0, saque: 0, rebote: 0, stealsU: 0, stealsR: 0, autoSel: 0, dribbles: 0, dribbleWon: 0, dribbleLost: 0, dribbleFree: 0,
          tacklesU: 0, tacklesR: 0, tackleWonU: 0, tackleWonR: 0, tackleLostU: 0, tackleLostR: 0,
          foulsU: 0, foulsR: 0, yellowU: 0, yellowR: 0, redU: 0, redR: 0,
          pensU: 0, pensR: 0, penGoalsU: 0, penGoalsR: 0, penFailsU: 0, penFailsR: 0,
          lateralTakenU: 0, lateralTakenR: 0, cornerTakenU: 0, cornerTakenR: 0,
          saqueTakenU: 0, saqueTakenR: 0, saqueShortU: 0, saqueShortR: 0, saqueLongU: 0, saqueLongR: 0,
          setpieceReceivedU: 0, setpieceReceivedR: 0, setpieceInterceptU: 0, setpieceInterceptR: 0,
          cornerHeadersU: 0, cornerHeadersR: 0,
          freeTakenU: 0, freeTakenR: 0, freeShortU: 0, freeShortR: 0, freeDirectU: 0, freeDirectR: 0,
          freeBlockedU: 0, freeBlockedR: 0, freeGoalsU: 0, freeGoalsR: 0,
          injuriesU: 0, injuriesR: 0, injurySubsR: 0, maxInjurySubsR: 0 },
        ai: { pressers: 0, chasers: 0, support: false, rsupport: false, pressXY: [] },
      };
      /* Traza breve de la capa para el harness (jugada verificable). */
      const trc = s => { st.trace.push({ m: Math.round(min * 10) / 10, s }); if (st.trace.length > 40) st.trace.shift(); };
      const setCtl = d => {
        if (st.ctl && st.ctl.el) st.ctl.el.classList.remove('is-ctl');
        st.ctl = d || null;
        if (d) { d.el.classList.add('is-ctl'); d.el.insertBefore(ctlMark, d.el.firstChild); }
      };
      /* Limpieza arcade de una expulsión: el punto ya salió del array
         global; aquí se desatascan control, posesión y referencias vivas
         para que la jugada continúe sin fantasmas. */
      st.onSentOff = (d, rec) => {
        if (!d) return;
        if (st.pendingTackle && (st.pendingTackle.d === d || st.pendingTackle.h === d)) st.pendingTackle = null;
        if (st.passTo === d) st.passTo = null;
        if (st.passFrom === d) st.passFrom = null;
        clearSetpieceRefs(d);
        if (st.holder === d) {
          st.holder = null;
          st.poss = 'free';
          st.shot = null;
          st.ballV = { x: (rnd() - 0.5) * 5, y: (rnd() - 0.5) * 5 };
        }
        if (st.ctl === d) {
          const nx = nearest(mates(), d.x, d.y, null);
          setCtl(nx || null);
          st.manualCtl = 0;
          st.selCd = 0.35;
        }
        st.sentOff.push({ ...rec });
        trc('expulsion');
      };
      /* Sustitución real del usuario: el parte visual deja de estar
         «en campo» y la observabilidad lo firma como substituido. */
      st.onSubDot = (d, outId) => {
        const pid = outId != null ? String(outId) : (d && d.p && d.p.id != null ? String(d.p.id) : null);
        if (!pid) return;
        if (st.injury && String(st.injury.victim) === pid) st.injury.status = 'substituted';
        if (st.lastInjury && String(st.lastInjury.victim) === pid) st.lastInjury.status = 'substituted';
      };
      /* Respiro tras robar: 1s de gracia para el usuario, medio paso para
         el rival — el robo instantáneo sobre el recién llegado amargaba. */
      const gainU = (d, quiet) => { if (!quiet && st.poss === 'r') st.stats.stealsU++; st.poss = 'u'; st.lastTouch = 'u'; st.holder = d; st.passTo = null; st.passFrom = null; st.shot = null; st.ballV = null; st.stealCd = 1.0; if (d) setCtl(d); trc(quiet ? 'libre' : 'roba'); };
      const gainR = (d, quiet) => { if (!quiet && st.poss === 'u') st.stats.stealsR++; st.poss = 'r'; st.lastTouch = 'r'; st.holder = d; st.passTo = null; st.passFrom = null; st.shot = null; st.ballV = null; st.stealCd = 0.5; trc(quiet ? 'libre' : 'pierde'); };
      const toFree = v => { st.poss = 'free'; st.holder = null; st.passTo = null; st.shot = null; st.ballV = v || null; };
      /* Saques: la banda es del que no tocó último; en el fondo manda la
         regla — último toque atacante, saque de puerta; defensor, córner.
         ('h' defiende siempre la izquierda: ataca la meta de x=98.8.) */
      const throwIn = () => {
        st.stats.lateral++; trc('lateral');
        const side = st.lastTouch === 'u' ? rivalSide : userSide;
        /* El sello del reinicio queda — un robo instantáneo sobre el
           ejecutante no puede reescribir a quién era el saque. */
        st.restart = { k: 'lateral', side: side === userSide ? 'u' : 'r' };
        const sx = clamp(ball.x, 2.5, FW - 2.5);
        const sy = ball.y < 31 ? 1.35 : 60.65;
        if (!setupSetpiece('lateral', side, sx, sy)) {
          const d = nearest(side === userSide ? mates() : rivalsOf(), sx, 31);
          ball.x = sx; ball.y = clamp(sy, 3, 59);
          if (side === userSide) gainU(d); else gainR(d);
        }
      };
      const goalLineOut = atLeft => {
        const defSide = atLeft ? 'h' : 'a';
        const defTouched = st.lastTouch === (defSide === userSide ? 'u' : 'r');
        const possSide = defTouched ? (defSide === 'h' ? 'a' : 'h') : defSide;
        const list = possSide === userSide ? mates() : rivalsOf();
        let px, py;
        if (defTouched) { st.stats.corner++; trc('córner'); px = atLeft ? 3.5 : FW - 3.5; py = ball.y < 31 ? 3.2 : 58.8; }
        else { st.stats.saque++; trc('saque'); px = atLeft ? 7.1 : FW - 7.1; py = 31; }
        st.restart = { k: defTouched ? 'corner' : 'saque', side: possSide === userSide ? 'u' : 'r' };
        if (setupSetpiece(defTouched ? 'corner' : 'saque', possSide, px, py)) return;
        const d = nearest(list, px, py);
        ball.x = px; ball.y = py;
        if (possSide === userSide) gainU(d); else gainR(d);
      };
      const kickoff = side => {
        ball.x = 50; ball.y = 31; st.ballV = null; st.passTo = null; st.shot = null; st.stealCd = 0.8;
        /* Un centro reinicia la jugada, no solo el balón. En el saque
           inicial y tras un gol estas piezas ya están vacías; en la
           reanudación del descanso pueden existir restos de una falta,
           balón parado o celebración cortada por el 45' y no deben
           resucitar como control fantasma en la segunda parte. */
        st.passFrom = null; st.goalAnim = null; st.foul = null; st.penalty = null;
        st.setpiece = null; st.charge = null; st.pendingTackle = null; st.dribble = null;
        st.restart = { k: 'centro', side: side === userSide ? 'u' : 'r' };
        const d = nearest(dots.filter(x => x.side === side && x.line !== 'POR'), 50, 31);
        if (side === userSide) gainU(d); else gainR(d);
      };
      st.kickoff = kickoff;
      const inputDir = () => {
        const h = st.held;
        const dx = (h.right ? 1 : 0) - (h.left ? 1 : 0), dy = (h.down ? 1 : 0) - (h.up ? 1 : 0);
        if (!dx && !dy) return null;
        const n = Math.hypot(dx, dy);
        return { x: dx / n, y: dy / n };
      };
      const tryPass = () => {
        if (st.poss !== 'u' || st.holder !== st.ctl || st.shot || st.goalAnim) return;
        const dir = inputDir() || { x: mir, y: 0 };
        let best = null, bs = -1e9;
        mates().forEach(d => {
          if (d === st.ctl) return;
          const vx = d.x - st.ctl.x, vy = d.y - st.ctl.y, dd = Math.hypot(vx, vy) || 1;
          /* PI-4: el pase busca al compañero alineado PERO libre de marca —
             un envío al hombre vigilado es entregar el balón. */
          let clear = 99;
          rivalsOf().forEach(r => { clear = Math.min(clear, Math.hypot(r.x - d.x, r.y - d.y)); });
          const sc = (vx * dir.x + vy * dir.y) / dd * 2 - dd * 0.03 + Math.min(clear, 9) * 0.14;
          if (sc > bs) { bs = sc; best = d; }
        });
        if (!best) return;
        const dd = Math.hypot(best.x - ball.x, best.y - ball.y) || 1;
        /* El pasador no puede recoger su propio pase en los primeros
           metros (gracia 0.8s): un envío atrás le atravesaba y el mismo
           hombre lo recapturaba al instante. */
        st.passTo = best; st.passFrom = st.holder; st.passGr = 0.8;
        const pv = passSpeedOf(st.holder);
        st.holder = null; st.poss = 'free'; st.lastTouch = 'u';
        st.ballV = { x: (best.x - ball.x) / dd * pv, y: (best.y - ball.y) / dd * pv };
        trc('pase');
      };
      const tryDribble = () => {
        if (st.poss !== 'u' || st.holder !== st.ctl || st.shot || st.goalAnim || st.dribbleCd > 0) return;
        const dir = inputDir();
        if (!dir) return;
        st.dribbleCd = 1.05;
        st.stats.dribbles++;
        let mark = null, bestScore = -1e9, bestD = 99;
        rivalsOf().forEach(d => {
          if (d.beaten > 0) return;
          const vx = d.x - st.ctl.x, vy = d.y - st.ctl.y, dd = Math.hypot(vx, vy);
          if (dd > 5.2) return;
          const ahead = (vx * dir.x + vy * dir.y) / Math.max(dd, 0.01);
          if (dd > 2.7 && ahead < 0.05) return;
          const sc = (5.2 - dd) + ahead * 1.4;
          if (sc > bestScore) { bestScore = sc; mark = d; bestD = dd; }
        });
        const boost = clamp(1.06 + (attrOf(st.ctl, 'AG') - 70) / 330 + (attrOf(st.ctl, 'VE') - 70) / 520, 1.04, 1.2);
        if (!mark) {
          st.dribble = { t: 0.38, boost };
          st.lastDribble = { result: 'free', t: 1.5, boost: Math.round(boost * 100) / 100 };
          st.stats.dribbleFree++;
          spawnFx(st.ctl.x, st.ctl.y, '#fde047', 1.2, 4.2, 0.55);
          trc('arranca');
          return;
        }
        const skill = dribbleSkillOf(st.ctl), def = defenderSkillOf(mark);
        const chance = clamp(0.54 + (skill - def) / 72 - (bestD < 2 ? 0.08 : 0) + (bestD > 3.8 ? 0.06 : 0), 0.18, 0.86);
        const won = rnd() < chance;
        st.lastDribble = {
          result: won ? 'won' : 'lost', t: 1.8,
          chance: Math.round(chance * 100) / 100,
          skill: Math.round(skill), def: Math.round(def),
          rival: mark.p && mark.p.id != null ? mark.p.id : null,
          boost: Math.round(boost * 100) / 100,
        };
        if (won) {
          mark.beaten = 0.9;
          st.dribble = { t: 0.48, boost: boost + 0.05 };
          st.stats.dribbleWon++;
          spawnFx(st.ctl.x, st.ctl.y, '#fde047', 1.2, 5.2, 0.7);
          trc('regate');
        } else {
          const side = rnd() < 0.5 ? -1 : 1;
          const sp = 9 + attrOf(st.ctl, 'VE') / 14;
          const vx = dir.x * sp + -dir.y * side * (3 + rnd() * 4);
          const vy = dir.y * sp + dir.x * side * (3 + rnd() * 4);
          st.lastTouch = 'u';
          toFree({ x: vx, y: vy });
          st.stats.dribbleLost++;
          spawnFx(ball.x, ball.y, '#f87171', 1.0, 4.6, 0.7);
          trc('regate-falla');
        }
      };
      /* ---------- PI-7: entrada contextual, falta y disciplina ----------
         La geometría se lee en el campo real del arcade: distancia al
         portador, si el defensor entra por delante o por detrás según la
         dirección de ataque/conducción, velocidad relativa y distancia
         ideal de temporización. Las probabilidades quedan expuestas en
         lastTackle: no hay porcentaje fijo aislado. */
      const tackleGeom = (def, h) => {
        const dx = h.x - def.x, dy = h.y - def.y;
        const dist = Math.max(0.01, Math.hypot(dx, dy));
        const hs = dotSpeed(h);
        const ax = h.side === userSide ? mir : -mir;
        const vdx = hs > 0.01 ? (h.vx || 0) / hs : 0;
        /* «Por detrás» se juzga en la dirección de la jugada. La velocidad
           solo matiza el ángulo cuando el portador ya va hacia la meta que
           ataca; si está girando o reculando, no convierte una entrada por
           la espalda en frontal por un frame de transición. */
        const ad = hs > 1.4 && vdx * ax > 0.35
          ? { x: (h.vx || 0) / hs, y: (h.vy || 0) / hs }
          : { x: ax, y: 0 };
        /* vector portador→defensor proyectado en la dirección de ataque:
           positivo = el defensor está delante; negativo = entra por detrás. */
        const ahead = ((def.x - h.x) * ad.x + (def.y - h.y) * ad.y) / dist;
        const rel = Math.hypot((def.vx || 0) - (h.vx || 0), (def.vy || 0) - (h.vy || 0));
        return {
          dist, ahead,
          frontal: clamp(ahead, 0, 1), behind: clamp(-ahead, 0, 1),
          rel, holderSpeed: hs,
          timing: clamp(1 - Math.abs(dist - 1.9) / 1.8, 0, 1),
        };
      };
      const notePressGeom = (def, h) => {
        if (!def || !h) return;
        const gg = tackleGeom(def, h);
        /* En distancia degenerada el vector portador→defensor ya no
           orienta nada; el último tramo legible es la verdad de la
           entrada. No vale conservar cualquier frame: pegado al cuerpo
           la orientación rota por ruido y una persecución por la espalda
           podía quedar falsamente frontal. Se guarda el tramo más
           peligroso legible — espalda y velocidad pesan más que un
           roce frontal — hasta que el zarpazo resuelve o el defensor
           cambia de presa. */
        if (gg.dist > 1.05 && gg.dist < 6.2) {
          const risk = gg.behind * 1.7 + gg.rel / 18 + gg.frontal * 0.25;
          const old = def.pressG;
          if (!old || old.victim !== h || (old.risk || 0) < risk || gg.dist > 4.8) {
            def.pressG = {
              victim: h, frontal: gg.frontal, behind: gg.behind,
              timing: gg.timing, rel: gg.rel, dist: gg.dist, risk,
            };
          }
        }
      };
      const tacklePid = d => d && d.p && d.p.id != null ? d.p.id : null;
      const foulBookKey = d => `${d.side}:${tacklePid(d) || ('slot' + d.slot)}`;

      /* ---------- PI-9: penalti dentro del área ----------
         La tabla del simulador de PCF5 distingue falta fuera/dentro antes de
         emitir PENALTY. Aquí la geometría es la del campo lógico del visor:
         área grande 15 metros de fondo y y=16..46. El cuerpo del atacante
         manda — el balón puede ir adelantado por la conducción. */
      const penaltyBoxFor = victim => {
        const gx = victim && victim.side === userSide ? atkGoalX : ownGoalX;
        const dir = gx > FW / 2 ? 1 : -1;
        const inX = dir > 0 ? victim.x >= FW - 15 : victim.x <= 15;
        return { goalX: gx, dir, inside: inX && victim.y >= 16 && victim.y <= 46 };
      };
      const pickPenaltyTaker = (side, victim) => {
        const list = side === 'u' ? mates() : rivalsOf();
        if (!list.length) return victim || null;
        if (side === 'u') {
          const order = Array.isArray(model.penTakers) ? model.penTakers : [];
          for (const id of order) {
            const hit = list.find(d => d.p && String(d.p.id) === String(id));
            if (hit) return hit;
          }
        }
        return list.slice().sort((a, b) => shotSkillOf(b) - shotSkillOf(a))[0] || victim || null;
      };
      const hidePenaltyCard = () => { penEl.hidden = true; penEl.className = 'mviz__pen'; penEl.innerHTML = ''; };
      const showPenaltyCard = (kicker, side) => {
        penEl.innerHTML = '';
        penEl.className = 'mviz__pen' + (side === 'u' ? ' is-user' : ' is-rival');
        const banner = document.createElement('b');
        banner.className = 'mviz__pen-banner';
        banner.textContent = ti('¡Penalti!');
        const card = document.createElement('span');
        card.className = 'mviz__pen-card';
        const img = document.createElement('img');
        img.className = 'mviz__pen-photo';
        const qid = kicker && kicker.p && kicker.p.qid;
        img.src = qid ? `media/jugadores/${qid}.webp` : 'img/no_player.jpg';
        img.alt = '';
        img.onerror = () => { img.onerror = null; img.src = 'img/no_player.jpg'; };
        const name = document.createElement('span');
        name.className = 'mviz__pen-name';
        name.textContent = kicker && kicker.p && kicker.p.name ? kicker.p.name : '';
        card.appendChild(img);
        card.appendChild(name);
        penEl.appendChild(banner);
        penEl.appendChild(card);
        penEl.hidden = false;
      };
      const setupPenalty = (side, victim) => {
        const box = penaltyBoxFor(victim || { side: side === 'u' ? userSide : rivalSide, x: ball.x, y: ball.y });
        const kickSide = side === 'u' ? userSide : rivalSide;
        const defSide = side === 'u' ? rivalSide : userSide;
        const kicker = pickPenaltyTaker(side, victim);
        const keeper = keeperOf(defSide) || nearest(dots.filter(d => d.side === defSide), box.goalX, 31, null);
        if (!kicker || !keeper) return false;
        const spotX = box.goalX - box.dir * 9.3;
        dots.forEach(d => {
          if (d === kicker) {
            d.x = clamp(spotX - box.dir * 2.35, 2.5, FW - 2.5); d.y = 31;
          } else if (d === keeper) {
            d.x = clamp(box.goalX - box.dir * 1.6, 1.8, FW - 1.8); d.y = 31;
          } else if (d.line !== 'POR') {
            /* El resto queda fuera del área, repartido por la media luna
               según su slot — la composición del lanzamiento de PCF5 sin
               inventar animación ni apelotonar a los dieciocho. */
            const rank = (d.slot % 9) - 4;
            d.x = clamp(box.goalX - box.dir * (15.9 + Math.abs(rank) * 0.9), 2.5, FW - 2.5);
            d.y = clamp(31 + rank * 3.3 + (d.side === kickSide ? -0.9 : 0.9), 5, 57);
          }
          d.vx = 0; d.vy = 0; d._px = d.x; d._py = d.y;
          d.arcLock = true;
        });
        ball.x = spotX; ball.y = 31;
        st.ballV = null; st.holder = null; st.passTo = null; st.passFrom = null; st.shot = null;
        st.poss = 'dead';
        st.penalty = {
          phase: 'await', side, kicker, keeper,
          goalX: box.goalX, dir: box.dir, spotX,
          autoT: side === 'u' ? 5.2 : 1.05,
          t: 0, doneT: 0, shot: null,
        };
        st.stats[side === 'u' ? 'pensU' : 'pensR']++;
        if (side === 'u') {
          setCtl(kicker);
          st.manualCtl = 2.6;
        }
        showPenaltyCard(kicker, side);
        spawnFx(spotX, 31, '#f8fafc', 0.8, 5.8, 1.0);
        if (window.PCF && PCF.audio && PCF.audio.fx && PCF.audio.fx.whistle) PCF.audio.fx.whistle();
        trc('penalti');
        return true;
      };
      const shootPenalty = (heldSec, auto) => {
        const pen = st.penalty;
        if (!pen || pen.phase !== 'await') return false;
        const k = pen.kicker, keeper = pen.keeper;
        const pw = auto ? 0.72 + rnd() * 0.2 : clamp(heldSec / 0.9, 0.25, 1);
        let aim = 0;
        if (!auto) aim = st.held.up ? -1 : st.held.down ? 1 : 0;
        if (auto || (!aim && rnd() < 0.62)) aim = rnd() < 0.5 ? -1 : 1;
        const skill = shotSkillOf(k);
        const po = attrOf(keeper, 'PO');
        const chance = clamp(0.69 + (skill - po) / 145 + (pw - 0.7) * 0.16 + (aim ? 0.035 : -0.07), 0.18, 0.94);
        const scored = rnd() < chance;
        const saveShare = clamp(0.44 + (po - skill) / 165 + (aim ? -0.03 : 0.09), 0.18, 0.78);
        const result = scored ? 'goal' : rnd() < saveShare ? 'saved' : 'miss';
        const corner = 3.15 + rnd() * 0.75;
        let off;
        if (result === 'goal') off = aim ? aim * corner : (rnd() < 0.5 ? -1 : 1) * (1.4 + rnd() * 1.8);
        else if (result === 'saved') off = (aim || (rnd() < 0.5 ? -1 : 1)) * (1.7 + rnd() * 1.35);
        else off = (aim || (rnd() < 0.5 ? -1 : 1)) * (4.85 + rnd() * 1.35);
        const diveDir = result === 'goal' ? -Math.sign(off || aim || 1) : Math.sign(off || aim || 1);
        const sy = 31 + off;
        const diveY = clamp(31 + diveDir * (2.2 + rnd() * 1.6), 26.5, 35.5);
        const tx = pen.goalX + pen.dir * 0.9;
        const dx = tx - pen.spotX, dy = sy - 31, dd = Math.hypot(dx, dy) || 1;
        const sp = 43 + pw * 19;
        st.ballV = { x: dx / dd * sp, y: dy / dd * sp };
        pen.shot = {
          pw, aim, chance: Math.round(chance * 100) / 100,
          skill: Math.round(skill), po: Math.round(po),
          result, sy: Math.round(sy * 100) / 100, diveY: Math.round(diveY * 100) / 100,
        };
        pen.phase = 'flight';
        pen.t = 0;
        trc('penalti-tiro');
        return true;
      };
      const finishPenalty = () => {
        const pen = st.penalty;
        if (!pen || pen.phase !== 'flight' || !pen.shot) return;
        pen.phase = 'done';
        pen.doneT = 0.95;
        st.ballV = null;
        const sh = pen.shot;
        const tag = pen.side === 'u' ? 'U' : 'R';
        if (sh.result === 'goal') st.stats['penGoals' + tag]++;
        else st.stats['penFails' + tag]++;
        st.lastPenalty = {
          t: 5, side: pen.side,
          pid: tacklePid(pen.kicker), keeper: tacklePid(pen.keeper),
          result: sh.result, chance: sh.chance, power: Math.round(sh.pw * 100) / 100,
          aim: sh.aim, skill: sh.skill, po: sh.po, sy: sh.sy,
        };
        penEl.classList.add(sh.result === 'goal' ? 'is-goal' : 'is-fail');
        spawnFx(ball.x, ball.y, sh.result === 'goal' ? '#fde047' : sh.result === 'saved' ? '#60a5fa' : '#f87171', 0.9, 6.4, 1.0);
        trc(sh.result === 'goal' ? 'penalti-gol' : 'penalti-fallo');
        if (opts.arcade && typeof opts.arcade.onPenalty === 'function') {
          opts.arcade.onPenalty({
            side: pen.side, result: sh.result,
            pid: tacklePid(pen.kicker), keeper: tacklePid(pen.keeper),
            name: pen.kicker && pen.kicker.p ? pen.kicker.p.name : '',
          }, min);
        }
      };
      const closePenalty = () => {
        const pen = st.penalty;
        if (!pen) return;
        const result = pen.shot && pen.shot.result;
        const dir = pen.dir, gx = pen.goalX;
        st.penalty = null;
        hidePenaltyCard();
        if (result === 'goal') {
          /* El evento oficial que acaba de entrar al feed dispara onGoal;
             si el frame aún no lo narró, la posesión muerta evita robo. */
          st.poss = 'dead';
          return;
        }
        if (result === 'saved') {
          /* Rechace vivo: la parada devuelve el balón a la media luna y
             los jugadores ya colocados fuera del área compiten por él. */
          ball.x = clamp(gx - dir * (5.2 + rnd() * 2), 3, FW - 3);
          ball.y = clamp(31 + (rnd() - 0.5) * 7, 5, 57);
          toFree({ x: -dir * (8 + rnd() * 5), y: (rnd() - 0.5) * 8 });
          return;
        }
        /* Fuera: es un saque de puerta real del defensor. La escena usa
           la misma vía que cualquier línea de fondo; el fallback conserva
           la continuidad antigua si no queda ejecutante materializado. */
        const side = pen.side === 'u' ? 'r' : 'u';
        const kickSide = side === 'u' ? userSide : rivalSide;
        const kx = clamp(gx - dir * 5.9, 4, FW - 4);
        if (setupSetpiece('saque', kickSide, kx, 31)) return;
        const list = side === 'u' ? mates() : rivalsOf();
        ball.x = clamp(gx - dir * 12.5, 4, FW - 4); ball.y = 31;
        const d = nearest(list, ball.x, ball.y, null);
        if (side === 'u') gainU(d, true); else gainR(d, true);
      };
      const stepPenalty = dt => {
        const pen = st.penalty;
        if (!pen) return;
        /* Tableau detenido: sin este cerrojo el render ambiental devuelve
           cada punto libre a su posición de formación en unos frames y la
           media luna se deshace antes del lanzamiento. */
        dots.forEach(d => { d.arcLock = true; });
        if (pen.phase === 'await') {
          pen.autoT -= dt;
          if (pen.autoT <= 0 && (pen.side === 'r' || st.charge == null)) shootPenalty(0.78, true);
          return;
        }
        if (pen.phase === 'flight') {
          pen.t += dt;
          if (st.ballV) {
            ball.x += st.ballV.x * dt;
            ball.y += st.ballV.y * dt;
          }
          if (pen.keeper && pen.shot) {
            pen.keeper.arcLock = true;
            moveTo(pen.keeper, pen.keeper.x, pen.shot.diveY, 25 * dt);
          }
          const crossed = pen.dir > 0 ? ball.x >= pen.goalX - 0.25 : ball.x <= pen.goalX + 0.25;
          if (crossed || pen.t > 0.78) finishPenalty();
          return;
        }
        if (pen.phase === 'done') {
          pen.doneT -= dt;
          if (pen.doneT <= 0) closePenalty();
        }
      };
      /* ---------- PI-11: córner y saque de banda jugados ----------
         PCF5 trata estas paradas como colocación viva (pausa de córner,
         silbato y comentario de saques). Aquí el saque ya no resucita la
         posesión en el mismo frame: se coloca la escena, el ejecutante
         lanza con las teclas y el balón tiene que llegar de verdad. */
      const hideSetpieceCard = () => { spEl.hidden = true; spEl.className = 'mviz__pen mviz__sp'; spEl.innerHTML = ''; };
      const showSetpieceCard = (kind, taker, side) => {
        spEl.innerHTML = '';
        spEl.className = 'mviz__pen mviz__sp' + (side === 'u' ? ' is-user' : ' is-rival');
        const banner = document.createElement('b');
        banner.className = 'mviz__pen-banner';
        banner.textContent = ti(kind === 'corner' ? '¡Córner!' : kind === 'saque' ? '¡Saque de puerta!' : kind === 'falta' ? '¡Falta directa!' : '¡Saque de banda!');
        const card = document.createElement('span');
        card.className = 'mviz__pen-card';
        const img = document.createElement('img');
        img.className = 'mviz__pen-photo';
        const qid = taker && taker.p && taker.p.qid;
        img.src = qid ? `media/jugadores/${qid}.webp` : 'img/no_player.jpg';
        img.alt = '';
        img.onerror = () => { img.onerror = null; img.src = 'img/no_player.jpg'; };
        const name = document.createElement('span');
        name.className = 'mviz__pen-name';
        name.textContent = taker && taker.p && taker.p.name ? taker.p.name : '';
        card.appendChild(img);
        card.appendChild(name);
        spEl.appendChild(banner);
        spEl.appendChild(card);
        spEl.hidden = false;
      };
      const attackDirOf = side => side === 'h' ? 1 : -1;
      const outfieldOf = side => dots.filter(d => d.side === side && d.line !== 'POR');
      const setpieceSkillOf = d => attrOf(d, 'PA') * 0.64 + attrOf(d, 'CA') * 0.36;
      const goalKickSkillOf = d => attrOf(d, 'PA') * 0.52 + attrOf(d, 'CA') * 0.28 + attrOf(d, 'PO') * 0.2;
      const headerSkillOf = d => attrOf(d, 'TI') * 0.48 + attrOf(d, 'CA') * 0.3 + attrOf(d, 'FE') * 0.22;
      const freeKickSkillOf = d => attrOf(d, 'TI') * 0.46 + attrOf(d, 'FE') * 0.22 + attrOf(d, 'PA') * 0.2 + attrOf(d, 'CA') * 0.12;
      const cornerKeyFor = (side, y) => ((side === 'h' && y < 31) || (side === 'a' && y > 31)) ? 'left' : 'right';
      const pickSetpieceTaker = (kind, side, x, y) => {
        const list = outfieldOf(side);
        if (!list.length) return null;
        if (kind === 'saque') return keeperOf(side) || nearest(list, x, y, null);
        if (kind === 'lateral') return nearest(list, x, y, null);
        const ui = sideTag(side);
        if (kind === 'falta') {
          if (ui === 'u') {
            const key = cornerKeyFor(side, y);
            const ft = model.freeTakers;
            const order = Array.isArray(ft) ? ft
              : ((ft && ft[key]) || []).concat((ft && ft[key === 'left' ? 'right' : 'left']) || []);
            for (const id of order) {
              const hit = list.find(d => d.p && String(d.p.id) === String(id));
              if (hit) return hit;
            }
          }
          return list.slice().sort((a, b) => freeKickSkillOf(b) - freeKickSkillOf(a))[0];
        }
        if (ui === 'u') {
          const key = cornerKeyFor(side, y);
          const order = model.cornerTakers && model.cornerTakers[key] ? model.cornerTakers[key] : [];
          for (const id of order) {
            const hit = list.find(d => d.p && String(d.p.id) === String(id));
            if (hit) return hit;
          }
        }
        return list.slice().sort((a, b) => setpieceSkillOf(b) - setpieceSkillOf(a))[0];
      };
      const finishSetpiece = (result, extra) => {
        const sp = st.setpiece;
        if (!sp) return;
        const base = {
          kind: sp.kind, side: sp.side, result,
          taker: tacklePid(sp.taker), x: Math.round(sp.x * 10) / 10, y: Math.round(sp.y * 10) / 10,
          min: Math.round(min * 10) / 10,
        };
        st.lastSetpiece = { ...(sp.exec || {}), ...base, ...(extra || {}), t: 5.5 };
        sp.phase = 'done';
        sp.doneT = 0.72;
      };
      const clearSetpieceRefs = d => {
        const sp = st.setpiece;
        if (!sp || !d) return;
        /* Si el centro ya voló, la salida del lanzador no invalida un
           balón vivo; en la colocación sí hace falta reanudar sin fantasma. */
        if (sp.taker === d && sp.phase === 'await') finishSetpiece('cancelado', {});
        if (sp.receivers) sp.receivers = sp.receivers.filter(x => x !== d);
        if (sp.receiver === d) sp.receiver = null;
      };
      const arrangeSetpiece = sp => {
        const kickList = outfieldOf(sp.kickSide).filter(d => d !== sp.taker);
        const defList = outfieldOf(sp.defSide);
        const inward = sp.y < 31 ? 1 : -1;
        const dir = attackDirOf(sp.kickSide);
        const receivers = [];
        if (sp.kind === 'lateral') {
          const spots = [
            { x: sp.x + dir * 6.6, y: sp.y + inward * 5.4 },
            { x: sp.x + dir * 11.2, y: sp.y + inward * 1.6 },
            { x: sp.x - dir * 5.3, y: sp.y + inward * 6.3 },
          ];
          const ordered = kickList.slice().sort((a, b) => Math.hypot(a.x - sp.x, a.y - sp.y) - Math.hypot(b.x - sp.x, b.y - sp.y));
          spots.forEach((pt, i) => {
            const d = ordered[i];
            if (!d) return;
            d.x = clamp(pt.x, 2.5, FW - 2.5); d.y = clamp(pt.y, 2.5, 59.5);
            receivers.push(d);
            const mark = nearest(defList.filter(x => !x._spMark), d.x, d.y, null);
            if (mark) {
              mark._spMark = true;
              mark.x = clamp(d.x - dir * 1.35, 2.5, FW - 2.5);
              mark.y = clamp(d.y - inward * 0.75, 2.5, 59.5);
            }
          });
          sp.taker.x = clamp(sp.x - dir * 0.45, 2.5, FW - 2.5);
          sp.taker.y = clamp(sp.y + inward * 0.9, 1.8, 60.2);
        } else if (sp.kind === 'saque') {
          /* Salida de portería compuesta: el portero es el ejecutante, la
             zaga se abre en tres carriles cortos y los delanteros rivales
             quedan a distancia de presión. La portería defendida por el
             lado que saca es la que atacaría el equipo contrario. */
          const gx = goalX(sp.defSide);
          const out = attackDirOf(sp.kickSide);
          const spots = [
            { x: gx + out * 12.4, y: 23.6 },
            { x: gx + out * 12.4, y: 38.4 },
            { x: gx + out * 20.5, y: 31 },
          ];
          const pool = kickList.slice();
          spots.forEach((pt, i) => {
            let bi = -1, bs = 1e9;
            pool.forEach((d, pi) => {
              const lineBias = d.line === 'DEF' ? 0 : d.line === 'MED' ? 2.6 : 5.2;
              const sc = Math.hypot(d.x - pt.x, d.y - pt.y) + lineBias;
              if (sc < bs) { bs = sc; bi = pi; }
            });
            if (bi < 0) return;
            const d = pool.splice(bi, 1)[0];
            d.x = clamp(pt.x, 2.5, FW - 2.5); d.y = clamp(pt.y, 3.2, 58.8);
            receivers.push(d);
            const mark = nearest(defList.filter(x => !x._spMark), d.x, d.y, null);
            if (mark) {
              mark._spMark = true;
              mark.x = clamp(d.x - out * (1.7 + i * 0.25), 2.5, FW - 2.5);
              mark.y = clamp(d.y + (i === 1 ? 0.9 : i === 2 ? -0.4 : -0.9), 2.5, 59.5);
            }
          });
          const press = nearest(defList.filter(x => !x._spMark), gx + out * 25, 31, null);
          if (press) {
            press._spMark = true;
            press.x = clamp(gx + out * 23.5, 2.5, FW - 2.5);
            press.y = 31 + (press.slot % 2 ? -2.2 : 2.2);
          }
          /* El ejecutante se coloca pegado al balón, no esperando en la
             línea: la carta dice que saca él y la escena tiene que leerse
             como un golpeo real desde el área pequeña. */
          sp.taker.x = clamp(sp.x - out * 0.72, 1.8, FW - 1.8);
          sp.taker.y = 31;
          ball.x = sp.x; ball.y = sp.y;
          sp.goalX = gx; sp.goalDir = out;
        } else if (sp.kind === 'falta') {
          /* Libre directo compuesto: la trayectoria balón→portería marca
             una barrera de verdad, no una fila decorativa. El lanzador queda
             pegado al balón y tres compañeros se ofrecen en carriles
             legibles para la salida corta. */
          const gx = goalX(sp.kickSide);
          const gd = gx > FW / 2 ? 1 : -1;
          const vx0 = gx - sp.x, vy0 = 31 - sp.y;
          const vd = Math.hypot(vx0, vy0) || 1;
          const ux = vx0 / vd, uy = vy0 / vd;
          const px = -uy, py = ux;
          const wallCenter = {
            x: sp.x + ux * clamp(vd * 0.34, 5.2, 7.4),
            y: sp.y + uy * clamp(vd * 0.34, 5.2, 7.4),
          };
          const wallCount = Math.min(4, Math.max(3, defList.length));
          const wallPool = defList.slice().sort((a, b) => Math.hypot(a.x - wallCenter.x, a.y - wallCenter.y) - Math.hypot(b.x - wallCenter.x, b.y - wallCenter.y));
          sp.wall = [];
          for (let wi = 0; wi < wallCount; wi++) {
            const d = wallPool[wi];
            if (!d) break;
            const off = (wi - (wallCount - 1) / 2) * 1.55;
            d.x = clamp(wallCenter.x + px * off, 2.5, FW - 2.5);
            d.y = clamp(wallCenter.y + py * off, 2.5, 59.5);
            d._spMark = true;
            d._wallX = d.x; d._wallY = d.y;
            sp.wall.push(d);
          }
          const attackSpots = [
            { x: sp.x + ux * 8.6 + px * 4.2, y: sp.y + uy * 8.6 + py * 4.2 },
            { x: sp.x + ux * 8.6 - px * 4.2, y: sp.y + uy * 8.6 - py * 4.2 },
            { x: sp.x - ux * 4.8 + px * 2.8, y: sp.y - uy * 4.8 + py * 2.8 },
          ];
          const ordered = kickList.slice().sort((a, b) => Math.hypot(a.x - sp.x, a.y - sp.y) - Math.hypot(b.x - sp.x, b.y - sp.y));
          attackSpots.forEach((pt, i) => {
            const d = ordered[i];
            if (!d) return;
            d.x = clamp(pt.x, 2.5, FW - 2.5);
            d.y = clamp(pt.y, 2.5, 59.5);
            receivers.push(d);
          });
          sp.taker.x = clamp(sp.x - ux * 0.82, 2.2, FW - 2.2);
          sp.taker.y = clamp(sp.y - uy * 0.82, 2.2, 59.8);
          const gk = keeperOf(sp.defSide);
          if (gk) {
            gk.x = clamp(gx - gd * 1.55, 1.8, FW - 1.8);
            gk.y = clamp(31 + clamp((sp.y - 31) * 0.18, -2.2, 2.2), 26.4, 35.6);
          }
          sp.goalX = gx; sp.goalDir = gd; sp.distance = Math.round(vd * 10) / 10;
        } else {
          const gx = goalX(sp.kickSide);
          const gd = gx > FW / 2 ? 1 : -1;
          const nearY = sp.y < 31 ? 25.8 : 36.2;
          const farY = sp.y < 31 ? 36.2 : 25.8;
          const spots = [
            { x: gx - gd * 5.4, y: nearY + inward * 0.6 },
            { x: gx - gd * 8.8, y: 31 },
            { x: gx - gd * 6.2, y: farY - inward * 0.5 },
            { x: gx - gd * 12.7, y: 31 + inward * 4.6 },
          ];
          const ordered = kickList.slice().sort((a, b) => headerSkillOf(b) - headerSkillOf(a));
          spots.forEach((pt, i) => {
            const d = ordered[i];
            if (!d) return;
            d.x = clamp(pt.x, 2.5, FW - 2.5); d.y = clamp(pt.y, 3.2, 58.8);
            receivers.push(d);
            const mark = nearest(defList.filter(x => !x._spMark), d.x, d.y, null);
            if (mark) {
              mark._spMark = true;
              mark.x = clamp(d.x - gd * 1.15, 2.5, FW - 2.5);
              mark.y = clamp(d.y + (i % 2 ? -0.9 : 0.9), 2.5, 59.5);
            }
          });
          sp.taker.x = clamp(sp.x - gd * 0.85, 2.2, FW - 2.2);
          sp.taker.y = clamp(sp.y + inward * 0.35, 2.2, 59.8);
          const gk = keeperOf(sp.defSide);
          if (gk) { gk.x = clamp(gx - gd * 1.6, 1.8, FW - 1.8); gk.y = 31; }
          sp.goalX = gx; sp.goalDir = gd; sp.nearY = nearY; sp.farY = farY;
        }
        dots.forEach(d => {
          delete d._spMark;
          d.vx = 0; d.vy = 0; d._px = d.x; d._py = d.y;
          d.arcLock = true;
        });
        sp.receivers = receivers;
      };
      const setupSetpiece = (kind, kickSide, x, y) => {
        const ui = sideTag(kickSide);
        const defSide = kickSide === 'h' ? 'a' : 'h';
        const taker = pickSetpieceTaker(kind, kickSide, x, y);
        if (!taker) return false;
        ball.x = x; ball.y = y;
        st.ballV = null; st.holder = null; st.passTo = null; st.passFrom = null; st.shot = null; st.charge = null;
        st.poss = 'dead';
        const sp = {
          kind, side: ui, kickSide, defSide, taker,
          phase: 'await', autoT: ui === 'u' ? 5.4 : 1.05,
          x, y, receivers: [], receiver: null,
          flightT: 0, doneT: 0,
        };
        st.setpiece = sp;
        arrangeSetpiece(sp);
        if (ui === 'u') {
          setCtl(taker);
          st.manualCtl = 2.8;
        }
        showSetpieceCard(kind, taker, ui);
        spawnFx(x, y, '#f8fafc', 0.75, 5.4, 0.9);
        if (window.PCF && PCF.audio && PCF.audio.fx && PCF.audio.fx.whistle) PCF.audio.fx.whistle();
        trc(kind === 'corner' ? 'corner-coloca' : kind === 'saque' ? 'saque-coloca' : kind === 'falta' ? 'falta-coloca' : 'lateral-coloca');
        return true;
      };
      const launchLateral = (dir, auto) => {
        const sp = st.setpiece;
        if (!sp || sp.kind !== 'lateral' || sp.phase !== 'await') return false;
        const ad = attackDirOf(sp.kickSide);
        let want = dir || { x: ad, y: (sp.y < 31 ? 0.42 : -0.42) };
        const wl = Math.hypot(want.x, want.y) || 1;
        want = { x: want.x / wl, y: want.y / wl };
        let best = null, bs = -1e9;
        (sp.receivers || []).forEach(d => {
          const vx = d.x - ball.x, vy = d.y - ball.y, dd = Math.hypot(vx, vy) || 1;
          let clear = 99;
          outfieldOf(sp.defSide).forEach(r => { clear = Math.min(clear, Math.hypot(r.x - d.x, r.y - d.y)); });
          const sc = (vx * want.x + vy * want.y) / dd * 2.4 - dd * 0.035 + Math.min(clear, 8) * 0.13;
          if (sc > bs) { bs = sc; best = d; }
        });
        if (!best) return false;
        const dd = Math.hypot(best.x - ball.x, best.y - ball.y) || 1;
        const spped = clamp(24 + setpieceSkillOf(sp.taker) / 13, 27, 33);
        st.passTo = best; st.passFrom = sp.taker; st.passGr = 0.55;
        st.holder = null; st.poss = 'free'; st.lastTouch = sp.side;
        st.ballV = { x: (best.x - ball.x) / dd * spped, y: (best.y - ball.y) / dd * spped };
        sp.phase = 'flight'; sp.flightT = 0; sp.receiver = best;
        st.stats[sp.side === 'u' ? 'lateralTakenU' : 'lateralTakenR']++;
        finishSetpiece('lanzado', { receiver: tacklePid(best), auto: !!auto });
        sp.exec = { ...st.lastSetpiece }; delete sp.exec.t;
        /* «lanzado» es solo la crónica de la ejecución: la jugada sigue
           en vuelo hasta recepción, corte o agotamiento. */
        sp.phase = 'flight'; sp.doneT = 0;
        trc('lateral-saca');
        return true;
      };
      const launchCorner = (heldSec, auto) => {
        const sp = st.setpiece;
        if (!sp || sp.kind !== 'corner' || sp.phase !== 'await') return false;
        const pw = auto ? 0.72 + rnd() * 0.18 : clamp(heldSec / 0.9, 0.25, 1);
        let aim = 0;
        if (!auto) aim = st.held.up ? -1 : st.held.down ? 1 : 0;
        if (auto || !aim) aim = rnd() < 0.5 ? -1 : 1;
        const cornerHigh = sp.y < 31;
        const near = cornerHigh ? aim < 0 : aim > 0;
        const quality = setpieceSkillOf(sp.taker);
        const err = clamp(1.32 - (quality - 62) / 64, 0.52, 1.38);
        const gx = sp.goalX != null ? sp.goalX : goalX(sp.kickSide);
        const gd = sp.goalDir || (gx > FW / 2 ? 1 : -1);
        const tx = clamp(gx - gd * (5.4 + pw * 6.3 + (rnd() - 0.5) * 1.7 * err), 3, FW - 3);
        const ty = clamp((near ? sp.nearY : sp.farY) + (rnd() - 0.5) * 4.6 * err, 4, 58);
        let best = null, bd = 1e9;
        (sp.receivers || []).forEach(d => {
          const dd = Math.hypot(d.x - tx, d.y - ty) - headerSkillOf(d) * 0.025;
          if (dd < bd) { bd = dd; best = d; }
        });
        if (!best) return false;
        const ddx = best.x - ball.x, ddy = best.y - ball.y, dd = Math.hypot(ddx, ddy) || 1;
        const speed = clamp(29 + pw * 10 + (quality - 70) / 18, 29, 42);
        st.passTo = best; st.passFrom = sp.taker; st.passGr = 0.42;
        st.holder = null; st.poss = 'free'; st.lastTouch = sp.side;
        st.ballV = { x: ddx / dd * speed, y: ddy / dd * speed };
        sp.phase = 'flight'; sp.flightT = 0; sp.receiver = best;
        st.stats[sp.side === 'u' ? 'cornerTakenU' : 'cornerTakenR']++;
        const precision = clamp(1 - bd / 12, 0, 1);
        finishSetpiece('centrado', {
          receiver: tacklePid(best), power: Math.round(pw * 100) / 100,
          post: near ? 'near' : 'far', precision: Math.round(precision * 100) / 100,
          quality: Math.round(quality), auto: !!auto,
        });
        sp.exec = { ...st.lastSetpiece }; delete sp.exec.t;
        /* Igual que el lateral: el centro ya salió, pero el balón sigue
           disputándose en vuelo hasta que alguien lo toca. */
        sp.phase = 'flight'; sp.doneT = 0;
        trc('corner-centra');
        return true;
      };
      const launchGoalkick = (dir, auto, long, heldSec) => {
        const sp = st.setpiece;
        if (!sp || sp.kind !== 'saque' || sp.phase !== 'await') return false;
        const quality = goalKickSkillOf(sp.taker);
        const err = clamp(1.3 - (quality - 62) / 70, 0.5, 1.38);
        const out = attackDirOf(sp.kickSide);
        const pw = long ? (auto ? 0.74 + rnd() * 0.18 : clamp((heldSec || 0) / 0.9, 0.25, 1)) : 0.42;
        let best = null, tx = null, ty = null, precision = 0;
        if (!long) {
          let want = dir;
          if (!want) {
            /* La IA busca el carril más limpio; el portero con oficio no
               regala el balón al primer central vigilado. */
            let bc = -1e9;
            (sp.receivers || []).forEach(d => {
              let clear = 99;
              outfieldOf(sp.defSide).forEach(r => { clear = Math.min(clear, Math.hypot(r.x - d.x, r.y - d.y)); });
              const sc = clear - Math.abs(d.y - 31) * 0.035;
              if (sc > bc) { bc = sc; best = d; }
            });
          }
          if (want) {
            const wl = Math.hypot(want.x, want.y) || 1;
            want = { x: want.x / wl, y: want.y / wl };
            let bs = -1e9;
            (sp.receivers || []).forEach(d => {
              const vx = d.x - ball.x, vy = d.y - ball.y, dd = Math.hypot(vx, vy) || 1;
              let clear = 99;
              outfieldOf(sp.defSide).forEach(r => { clear = Math.min(clear, Math.hypot(r.x - d.x, r.y - d.y)); });
              const noise = (rnd() - 0.5) * (1.15 - quality / 110);
              const sc = (vx * want.x + vy * want.y) / dd * 2.25 - dd * 0.03 + Math.min(clear, 8) * 0.12 + noise;
              if (sc > bs) { bs = sc; best = d; }
            });
          }
          if (!best) return false;
          tx = best.x; ty = best.y;
          const nearestPress = nearest(outfieldOf(sp.defSide), best.x, best.y, null);
          const clear = nearestPress ? Math.hypot(nearestPress.x - best.x, nearestPress.y - best.y) : 9;
          precision = clamp((quality / 100) * 0.62 + clamp(clear / 8, 0, 1) * 0.38, 0, 1);
        } else {
          let aimY = dir ? dir.y : 0;
          if (auto || Math.abs(aimY) < 0.2) aimY = (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.65);
          const len = 31 + pw * 23 + (quality - 70) / 9;
          tx = clamp(sp.x + out * len, 10, FW - 10);
          ty = clamp(31 + aimY * 16 + (rnd() - 0.5) * 8.8 * err, 5, 57);
          /* El envío largo se juega a una zona: se firma al compañero más
             cercano como referencia, pero no lleva imán de receptor. Quien
             llega lo disputa de verdad. */
          best = nearest(outfieldOf(sp.kickSide), tx, ty, null);
          const distRef = best ? Math.hypot(best.x - tx, best.y - ty) : 12;
          precision = clamp(1 - distRef / 18 - (err - 0.5) * 0.16 + pw * 0.08, 0, 1);
        }
        const dx = tx - ball.x, dy = ty - ball.y, dd = Math.hypot(dx, dy) || 1;
        const speed = long
          ? clamp(39 + pw * 7 + (quality - 70) / 22, 39, 49)
          : clamp(25 + quality / 14, 27, 34);
        st.passTo = long ? null : best;
        st.passFrom = sp.taker; st.passGr = long ? 0.2 : 0.55;
        st.holder = null; st.poss = 'free'; st.lastTouch = sp.side;
        st.ballV = { x: dx / dd * speed, y: dy / dd * speed };
        sp.phase = 'flight'; sp.flightT = 0; sp.receiver = best;
        sp.target = { x: Math.round(tx * 10) / 10, y: Math.round(ty * 10) / 10 };
        const tag = sp.side === 'u' ? 'U' : 'R';
        st.stats['saqueTaken' + tag]++;
        st.stats[(long ? 'saqueLong' : 'saqueShort') + tag]++;
        finishSetpiece('sacado', {
          receiver: best ? tacklePid(best) : null,
          mode: long ? 'largo' : 'corto', power: Math.round(pw * 100) / 100,
          precision: Math.round(precision * 100) / 100,
          quality: Math.round(quality), auto: !!auto,
          targetX: Math.round(tx * 10) / 10, targetY: Math.round(ty * 10) / 10,
        });
        sp.exec = { ...st.lastSetpiece }; delete sp.exec.t;
        sp.phase = 'flight'; sp.doneT = 0;
        trc(long ? 'saque-largo' : 'saque-corto');
        return true;
      };
      /* ---------- PI-13: falta directa jugada ----------
         La falta fuera del área ya no devuelve posesión instantánea: el
         lanzador designado golpea sobre una barrera real. El disparo usa
         la física viva del visor — cuerpo de barrera, portero, palo, línea
         y rebotes— y el pase corto sigue disputándose como cualquier envío. */
      const finishFreeOutcome = (result, extra) => {
        const sp = st.setpiece;
        if (!sp || sp.kind !== 'falta') return;
        const tag = sp.side === 'u' ? 'U' : 'R';
        if (result === 'gol') st.stats['freeGoals' + tag]++;
        if (result === 'bloqueado') st.stats['freeBlocked' + tag]++;
        finishSetpiece(result, extra || {});
      };
      const launchFreePass = (dir, auto) => {
        const sp = st.setpiece;
        if (!sp || sp.kind !== 'falta' || sp.phase !== 'await') return false;
        const ad = sp.goalDir || attackDirOf(sp.kickSide);
        let want = dir || { x: ad, y: 0 };
        const wl = Math.hypot(want.x, want.y) || 1;
        want = { x: want.x / wl, y: want.y / wl };
        let best = null, bs = -1e9;
        (sp.receivers || []).forEach(d => {
          const vx = d.x - ball.x, vy = d.y - ball.y, dd = Math.hypot(vx, vy) || 1;
          let clear = 99;
          outfieldOf(sp.defSide).forEach(r => { clear = Math.min(clear, Math.hypot(r.x - d.x, r.y - d.y)); });
          const sc = (vx * want.x + vy * want.y) / dd * 2.25 - dd * 0.032 + Math.min(clear, 8) * 0.13;
          if (sc > bs) { bs = sc; best = d; }
        });
        if (!best) return false;
        const dd = Math.hypot(best.x - ball.x, best.y - ball.y) || 1;
        const quality = setpieceSkillOf(sp.taker);
        const spped = clamp(24 + quality / 13, 27, 33);
        st.passTo = best; st.passFrom = sp.taker; st.passGr = 0.52;
        st.holder = null; st.poss = 'free'; st.lastTouch = sp.side;
        st.ballV = { x: (best.x - ball.x) / dd * spped, y: (best.y - ball.y) / dd * spped };
        sp.phase = 'flight'; sp.flightT = 0; sp.receiver = best;
        st.stats[sp.side === 'u' ? 'freeTakenU' : 'freeTakenR']++;
        st.stats[sp.side === 'u' ? 'freeShortU' : 'freeShortR']++;
        const passPower = clamp(0.34 + dd / 46 + quality / 430, 0.32, 0.92);
        const passPrecision = clamp(0.48 + (quality - 55) / 105 - dd / 210 + Math.min(bs + 2, 3) * 0.025, 0.18, 0.94);
        finishSetpiece('jugado', {
          receiver: tacklePid(best), mode: 'corto', quality: Math.round(quality), auto: !!auto,
          power: Math.round(passPower * 100) / 100,
          precision: Math.round(passPrecision * 100) / 100,
          distance: sp.distance != null ? sp.distance : Math.round(Math.hypot((sp.goalX || goalX(sp.kickSide)) - sp.x, 31 - sp.y) * 10) / 10,
          wall: sp.wall ? sp.wall.length : 0,
        });
        sp.exec = { ...st.lastSetpiece }; delete sp.exec.t;
        sp.phase = 'flight'; sp.doneT = 0;
        sp.wallHold = 0.42;
        trc('falta-corta');
        return true;
      };
      const launchFreeKick = (heldSec, auto) => {
        const sp = st.setpiece;
        if (!sp || sp.kind !== 'falta' || sp.phase !== 'await') return false;
        const quality = freeKickSkillOf(sp.taker);
        const pw = auto ? 0.72 + rnd() * 0.2 : clamp(heldSec / 0.9, 0.25, 1);
        let aim = 0;
        if (!auto) aim = st.held.up ? -1 : st.held.down ? 1 : 0;
        if (auto && rnd() < 0.78) aim = rnd() < 0.5 ? -1 : 1;
        const err = clamp(1.2 - (quality - 62) / 64, 0.55, 1.34);
        const base = aim ? aim * (3.45 + rnd() * 0.65) : (rnd() - 0.5) * 3.2;
        const sy = clamp(31 + base + (rnd() - 0.5) * 2.8 * err, 23.6, 38.4);
        const gx = sp.goalX != null ? sp.goalX : goalX(sp.kickSide);
        const gd = sp.goalDir || (gx > FW / 2 ? 1 : -1);
        const keeper = keeperOf(sp.defSide);
        const dx = gx + gd * 0.75 - ball.x, dy = sy - ball.y, dd = Math.hypot(dx, dy) || 1;
        const spped = (ARC_SPD.shotMin + (ARC_SPD.shotMax - ARC_SPD.shotMin) * pw) *
          clamp(0.9 + (quality - 70) / 190, 0.86, 1.12);
        st.passTo = null; st.passFrom = sp.taker; st.passGr = 0.2;
        st.holder = null; st.poss = 'free'; st.lastTouch = sp.side;
        st.shot = {
          pw, pid: sp.taker && sp.taker.p ? sp.taker.p.id : null,
          name: sp.taker && sp.taker.p ? sp.taker.p.name : '',
          aimY: sy - 31, sy, kY: keeper ? keeper.y : 31, grace: 0.035,
          free: true, freeSide: sp.side, rival: sp.side === 'r',
        };
        st.ballV = { x: dx / dd * spped, y: dy / dd * spped };
        sp.phase = 'flight'; sp.flightT = 0; sp.receiver = null;
        st.stats[sp.side === 'u' ? 'freeTakenU' : 'freeTakenR']++;
        st.stats[sp.side === 'u' ? 'freeDirectU' : 'freeDirectR']++;
        const dist = Math.hypot(gx - sp.x, 31 - sp.y);
        /* En una vista cenital no existe «por encima» literal: la barrera
           no puede ser una pared matemática que bloquee el 100% de los
           disparos. TI/FE abren hueco y la potencia castiga el salto;
           el primer contacto decide si el cuerpo bloca o el balón lo
           supera, y después ya no se repite la ruleta en cada frame. */
        st.shot.wallBlockP = clamp(0.56 - (quality - 70) / 165 - pw * 0.1 + clamp((dist - 23) / 95, -0.08, 0.12), 0.26, 0.68);
        const precision = clamp(1 - err * 0.34 - clamp((dist - 24) / 32, 0, 1) * 0.2 + pw * 0.08, 0, 1);
        finishSetpiece('disparado', {
          mode: 'directo', power: Math.round(pw * 100) / 100,
          precision: Math.round(precision * 100) / 100,
          quality: Math.round(quality), auto: !!auto,
          distance: Math.round(dist * 10) / 10,
          wall: sp.wall ? sp.wall.length : 0,
          sy: Math.round(sy * 100) / 100,
        });
        sp.exec = { ...st.lastSetpiece }; delete sp.exec.t;
        sp.phase = 'flight'; sp.doneT = 0;
        sp.wallHold = 0.62;
        trc('falta-dispara');
        return true;
      };
      const tryCornerHeader = d => {
        const sp = st.setpiece;
        if (!sp || sp.kind !== 'corner' || d !== sp.receiver) return false;
        const gx = goalX(d.side);
        const distGoal = Math.hypot(gx - d.x, 31 - d.y);
        if (distGoal > 16.5) return false;
        const gd = gx > FW / 2 ? 1 : -1;
        const gk = keeperOf(d.side === 'h' ? 'a' : 'h');
        const marker = nearest(outfieldOf(d.side === 'h' ? 'a' : 'h'), d.x, d.y, null);
        const atk = headerSkillOf(d);
        const def = marker ? attrOf(marker, 'EN') * 0.68 + attrOf(marker, 'CA') * 0.32 : 58;
        const po = gk ? attrOf(gk, 'PO') : 70;
        const precision = st.lastSetpiece && Number.isFinite(st.lastSetpiece.precision) ? st.lastSetpiece.precision : 0.55;
        const err = clamp(1.25 - (atk - def) / 95 - precision * 0.28 + (po - 70) / 240, 0.48, 1.45);
        const sy = clamp(31 + (rnd() - 0.5) * 7.2 * err, 25.4, 36.6);
        const dx = gx + gd * 0.7 - ball.x, dy = sy - ball.y, dd = Math.hypot(dx, dy) || 1;
        const pw = clamp(0.56 + (atk - 62) / 150 + precision * 0.18, 0.55, 0.92);
        const speed = 43 + pw * 13;
        st.passTo = null; st.passFrom = null;
        st.holder = null; st.poss = 'free'; st.lastTouch = sideTag(d.side);
        st.shot = { pw, pid: d.p && d.p.id != null ? d.p.id : null, aimY: sy - 31, sy, kY: gk ? gk.y : 31, grace: 0.08, rival: sideTag(d.side) === 'r', corner: true };
        st.ballV = { x: dx / dd * speed, y: dy / dd * speed };
        st.stats[sideTag(d.side) === 'u' ? 'shotsU' : 'shotsR']++;
        st.stats[sideTag(d.side) === 'u' ? 'cornerHeadersU' : 'cornerHeadersR']++;
        finishSetpiece('remate', {
          receiver: tacklePid(d), header: Math.round(atk), marker: tacklePid(marker),
          sy: Math.round(sy * 100) / 100, power: Math.round(pw * 100) / 100,
        });
        spawnFx(d.x, d.y, '#fde047', 0.9, 5.4, 0.75);
        trc('corner-remate');
        return true;
      };
      const noteSetpieceCatch = d => {
        const sp = st.setpiece;
        if (!sp || sp.phase !== 'flight' || !d) return;
        const tag = sideTag(d.side);
        if (d === sp.receiver) {
          st.stats[tag === 'u' ? 'setpieceReceivedU' : 'setpieceReceivedR']++;
          if (!tryCornerHeader(d)) finishSetpiece('recepcion', { receiver: tacklePid(d) });
        } else if (tag !== sp.side) {
          st.stats[tag === 'u' ? 'setpieceInterceptU' : 'setpieceInterceptR']++;
          finishSetpiece('interceptado', { interceptor: tacklePid(d) });
        } else finishSetpiece('recepcion', { receiver: tacklePid(d) });
      };
      const stepSetpiece = dt => {
        const sp = st.setpiece;
        if (!sp) return;
        if (sp.phase === 'await') {
          dots.forEach(d => { d.arcLock = true; });
          sp.autoT -= dt;
          if (sp.autoT <= 0) {
            const ok = sp.kind === 'lateral' ? launchLateral(null, true)
              : sp.kind === 'saque' ? launchGoalkick(null, true, rnd() < 0.52, 0.78)
              : sp.kind === 'falta' ? ((sp.distance || 99) < 31 && rnd() < 0.68 ? launchFreeKick(0.78, true) : launchFreePass(null, true))
              : launchCorner(0.78, true);
            if (!ok) finishSetpiece('cancelado', {});
          }
          return;
        }
        if (sp.phase === 'flight') {
          sp.flightT += dt;
          if (sp.flightT > 2.35) finishSetpiece('sin-recepcion', {});
          return;
        }
        if (sp.phase === 'done') {
          sp.doneT -= dt;
          if (sp.doneT <= 0) {
            const canceled = st.lastSetpiece && st.lastSetpiece.result === 'cancelado';
            st.setpiece = null;
            hideSetpieceCard();
            /* Una expulsión/corte de la colocación nunca deja la posesión
               muerta: el balón queda suelto y la simulación lo disputa. */
            if (canceled && st.poss === 'dead') {
              st.poss = 'free';
              st.holder = null; st.passTo = null; st.passFrom = null; st.shot = null; st.ballV = null;
            }
          }
        }
      };
      /* ---------- PI-10: lesión nacida de la entrada ----------
         El riesgo se calcula en la misma geometría de la falta: no es la
         lotería genérica de post-partido. CA/EN del receptor protegen el
         cuerpo; entrada por detrás, velocidad relativa y dureza geométrica
         empujan el riesgo. */
      const hideInjuryCard = () => { injEl.hidden = true; injEl.className = 'mviz__pen mviz__inj'; injEl.innerHTML = ''; };
      const showInjuryCard = (victim, rec) => {
        injEl.innerHTML = '';
        injEl.className = 'mviz__pen mviz__inj' + (rec.victimUser ? ' is-user' : ' is-rival');
        const banner = document.createElement('b');
        banner.className = 'mviz__pen-banner';
        banner.textContent = ti('Lesión');
        const card = document.createElement('span');
        card.className = 'mviz__pen-card';
        const img = document.createElement('img');
        img.className = 'mviz__pen-photo';
        const qid = victim && victim.p && victim.p.qid;
        img.src = qid ? `media/jugadores/${qid}.webp` : 'img/no_player.jpg';
        img.alt = '';
        img.onerror = () => { img.onerror = null; img.src = 'img/no_player.jpg'; };
        const txt = document.createElement('span');
        txt.className = 'mviz__pen-name';
        txt.textContent = victim && victim.p && victim.p.name ? victim.p.name : '';
        const detail = document.createElement('small');
        const typeTxt = rec.typeName ? ti(rec.typeName) : ti('Lesión');
        detail.textContent = typeTxt + (rec.weeks ? ` · ${ti('{n} sem.', { n: rec.weeks })}` : '');
        txt.appendChild(detail);
        card.appendChild(img);
        card.appendChild(txt);
        injEl.appendChild(banner);
        injEl.appendChild(card);
        injEl.hidden = false;
      };
      const hurtMark = d => {
        if (!d || !d.el) return null;
        let x = d.el.querySelector('.mviz__hurt');
        if (!x) {
          x = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          x.setAttribute('d', 'M -2.15 -2.15 L 2.15 2.15 M 2.15 -2.15 L -2.15 2.15');
          x.setAttribute('class', 'mviz__hurt');
          d.el.appendChild(x);
        }
        return x;
      };
      const setHurt = (d, rec) => {
        if (!d) return;
        d.hurt = { since: Math.round(min * 10) / 10, type: rec.type || 'golpe', weeks: rec.weeks || 0 };
        d.beaten = Math.max(d.beaten || 0, 1.25);
        hurtMark(d);
      };
      const clearHurt = d => {
        if (!d) return;
        d.hurt = null;
        const x = d.el && d.el.querySelector('.mviz__hurt');
        if (x) x.remove();
      };
      const rivalBench = (((rivalSide === 'h' ? model.home : model.away) || {}).bench || []).slice();
      const maxRivalSubs = opts.arcade && Number.isFinite(Number(opts.arcade.maxSubs))
        ? Math.max(0, Number(opts.arcade.maxSubs)) : 5;
      let rivalInjurySubs = 0;
      st.stats.maxInjurySubsR = maxRivalSubs;
      const replaceDotPlayer = (d, np) => {
        if (!d || !np) return false;
        const old = d.p && d.p.id != null ? d.p.id : null;
        if (old != null) pidMap.delete(String(old));
        d.p = np;
        if (np.id != null) pidMap.set(String(np.id), d);
        let tt = d.el.querySelector('title');
        if (np.name) {
          if (!tt) { tt = document.createElementNS('http://www.w3.org/2000/svg', 'title'); d.el.appendChild(tt); }
          tt.textContent = np.name;
        } else if (tt) tt.remove();
        return true;
      };
      const retireHurtRival = d => {
        if (!d || sideTag(d.side) !== 'r' || !rivalBench.length || rivalInjurySubs >= maxRivalSubs) return false;
        const ix = rivalBench.findIndex(p => p.pos === d.line);
        const np = rivalBench.splice(ix >= 0 ? ix : 0, 1)[0];
        if (!np) return false;
        rivalInjurySubs++;
        clearHurt(d);
        replaceDotPlayer(d, np);
        spawnFx(d.x, d.y, '#4ade80', 1.4, 5.6, 1.0);
        trc('cambio-lesion');
        return true;
      };
      const injuryChanceFor = (victim, severity, gg, hard) => {
        const body = attrOf(victim, 'CA') * 0.62 + attrOf(victim, 'EN') * 0.38;
        /* El roce o la falta táctica insignificante no escriben parte
           médico ni en cuerpos de cristal: sin violencia medible no hay
           lesión. A partir de ese umbral la fragilidad sí inclina la balanza. */
        if ((severity || 0) < 0.12) return 0;
        /* Una falta normal deja el susto en excepción; la entrada por
           detrás a velocidad lo convierte en riesgo real. Los cuerpos
           frágiles (CA/EN bajos) sí pagan de verdad, pero ni ellos hacen
           de cada patada un parte — el fútbol tampoco es una carnicería. */
        return clamp(0.012 + severity * 0.11 + gg.behind * 0.035 + gg.rel / 420 + (hard ? 0.04 : 0) - (body - 70) / 210, 0, hard ? 0.42 : 0.28);
      };
      const rollArcadeInjury = (def, victim, gg, manual, hard, severity) => {
        const chance = injuryChanceFor(victim, severity, gg, hard);
        if (rnd() >= chance) return null;
        const victimUser = sideTag(victim.side) === 'u';
        const roll = {
          offender: tacklePid(def), victim: tacklePid(victim),
          offenderUser: sideTag(def.side) === 'u', victimUser,
          name: victim.p && victim.p.name ? victim.p.name : '',
          severity: Math.round(severity * 100) / 100,
          chance: Math.round(chance * 100) / 100,
          behind: gg.behind, rel: gg.rel, hard: !!hard, manual: !!manual,
          min: Math.round(min * 10) / 10,
        };
        const official = opts.arcade && typeof opts.arcade.onInjury === 'function'
          ? opts.arcade.onInjury({ ...roll }, min)
          : null;
        if (official && official.prevented) {
          st.lastInjury = { ...roll, ...official, t: 4.5, status: 'prevented', prevention: official.prevention || 0 };
          delete st.lastInjury.event;
          trc('lesion-evitada');
          return st.lastInjury;
        }
        if (official && official.already) return null;
        const rec = { ...roll, ...(official || {}) };
        delete rec.event;
        rec.status = 'hurt'; rec.t = 4.2;
        st.injury = rec;
        st.lastInjury = { ...rec, t: 8.5 };
        st.stats[victimUser ? 'injuriesU' : 'injuriesR']++;
        setHurt(victim, rec);
        showInjuryCard(victim, rec);
        spawnFx(victim.x, victim.y, '#f97316', 1.2, 6.6, 1.2);
        if (!victimUser && retireHurtRival(victim)) {
          rec.status = st.lastInjury.status = 'substituted';
          st.stats.injurySubsR = rivalInjurySubs;
        }
        trc('lesion');
        return rec;
      };
      const commitFoul = (def, h, g, manual, hard) => {
        const offTag = sideTag(def.side) === 'u' ? 'U' : 'R';
        const vicTag = sideTag(h.side);
        st.stats['fouls' + offTag]++;
        const severity = clamp(g.behind * 0.46 + g.rel / 34 + (hard ? 0.28 : 0) + (72 - attrOf(def, 'EN')) / 240, 0, 1);
        let card = null, second = false;
        /* Una entrada máxima por detrás y a velocidad no puede quedar
           impune la mitad de las veces: la tarjeta sigue sin ser decreto,
           pero la dureza extrema casi siempre se paga. */
        if (rnd() < clamp(0.08 + severity * 0.56 + (hard ? 0.12 : 0), 0.04, 0.78)) card = 'yellow';
        if (severity > 0.78 && rnd() < 0.16) card = 'red';
        const bk = foulBookKey(def);
        if (card === 'yellow') {
          if (st.books.get(bk) === 'yellow') { card = 'red'; second = true; }
          else st.books.set(bk, 'yellow');
        }
        if (card === 'red') st.books.set(bk, 'red');
        if (card === 'yellow') st.stats['yellow' + offTag]++;
        if (card === 'red') st.stats['red' + offTag]++;
        /* PI-9: la falta dentro del área que ataca la víctima es penalti.
           Se decide en el contacto, no en el reinicio — igual que la tabla
           del PCF5, que bifurca antes de emitir el evento. */
        const inBox = penaltyBoxFor(h);
        st.foul = {
          t: 1.05, side: vicTag,
          x: clamp(ball.x, 4, FW - 4), y: clamp(ball.y, 4, FH - 4),
          offender: def, victim: h,
          offenderPid: tacklePid(def), victimPid: tacklePid(h),
          penalty: inBox.inside,
        };
        spawnFx(ball.x, ball.y, card === 'red' ? '#ef4444' : card ? '#facc15' : '#fb923c', 1.0, card ? 6.2 : 5.2, 0.9);
        if (card === 'red') sendOffDot(def, second ? 'second' : 'red');
        trc('falta');
        if (opts.arcade && typeof opts.arcade.onFoul === 'function') {
          opts.arcade.onFoul({
            pid: tacklePid(def), offenderUser: sideTag(def.side) === 'u',
            offender: def.p && def.p.name ? def.p.name : '',
            victim: h.p && h.p.name ? h.p.name : '',
            victimUser: sideTag(h.side) === 'u',
            card, second, severity: Math.round(severity * 100) / 100,
          }, min);
        }
        /* La consecuencia física se certifica después de la infracción:
           en la crónica se lee FALTA → parte médico, nunca al revés. */
        rollArcadeInjury(def, h, g, manual, hard, severity);
        return { card, second, severity, penalty: inBox.inside };
      };
      const resolveTackle = (def, h, manual, g0) => {
        st.pendingTackle = null;
        if (!def || !h || st.holder !== h || st.poss !== sideTag(h.side)) return;
        const gl = tackleGeom(def, h);
        /* Ángulo y timing se leen al iniciar la entrada, cuando aún hay
           vector de aproximación y el míster decide el momento; en el
           contacto los cuerpos ya están superpuestos. Distancia y
           velocidad sí se resuelven en el instante final. */
        const g = g0 ? { ...gl, frontal: g0.frontal, behind: g0.behind, timing: g0.timing, rel: Math.max(gl.rel, g0.rel || 0) } : gl;
        if (def) def.pressG = null;
        const skill = tackleSkillOf(def), hold = protectSkillOf(h);
        /* La dureza es geométrica, no una etiqueta del mando: una contención
           de la IA que llega por detrás a toda velocidad es tan peligrosa
           como la entrada manual. `manual` solo queda en observabilidad. */
        const hard = !!(g.behind > 0.42 && g.rel > 7);
        let clean = clamp(0.56 + (skill - hold) / 95 + g.frontal * 0.08 - g.behind * 0.12 - g.rel * 0.006 + g.timing * 0.06, 0.16, 0.84);
        let foul = clamp(0.07 + g.behind * 0.17 + g.rel * 0.007 + (hard ? 0.24 : 0) + (72 - attrOf(def, 'EN')) / 430, 0.03, hard ? 0.86 : 0.38);
        if (clean + foul > 0.94) foul = Math.max(0.03, 0.94 - clean);
        const roll = rnd();
        const result = roll < clean ? 'clean' : roll < clean + foul ? 'foul' : 'fail';
        const tag = sideTag(def.side) === 'u' ? 'U' : 'R';
        const out = {
          result, t: 2.4, manual, hard,
          clean: Math.round(clean * 100) / 100, foul: Math.round(foul * 100) / 100,
          skill: Math.round(skill), hold: Math.round(hold),
          dist: Math.round(g.dist * 100) / 100, behind: Math.round(g.behind * 100) / 100,
          frontal: Math.round(g.frontal * 100) / 100, rel: Math.round(g.rel * 10) / 10,
          offender: tacklePid(def), victim: tacklePid(h),
          offenderUser: sideTag(def.side) === 'u', victimUser: sideTag(h.side) === 'u',
        };
        if (result === 'clean') {
          st.stats['tackleWon' + tag]++;
          spawnFx(def.x, def.y, '#4ade80', 1.0, 5.0, 0.7);
          if (sideTag(def.side) === 'u') gainU(def); else gainR(def);
          trc('entrada-limpia');
        } else if (result === 'fail') {
          st.stats['tackleLost' + tag]++;
          def.beaten = Math.max(def.beaten || 0, 0.95);
          spawnFx(def.x, def.y, '#fb923c', 1.0, 4.8, 0.7);
          trc('entrada-falla');
        } else {
          st.stats['tackleLost' + tag]++;
          def.beaten = Math.max(def.beaten || 0, 0.8);
          const disc = commitFoul(def, h, g, manual, hard);
          out.card = disc.card; out.second = disc.second; out.severity = disc.severity; out.penalty = disc.penalty;
        }
        st.lastTackle = out;
      };
      const startTackle = (def, h, manual) => {
        if (!def || !h || def === h || st.goalAnim || st.foul) return false;
        /* La C del míster tiene prioridad sobre la contención automática:
           si un compañero aún no ha resuelto su zarpazo, la entrada manual
           lo sustituye. Si no, la IA siempre robaría la agencia al usuario
           por llegar un frame antes. */
        if (st.pendingTackle) {
          if (!(manual && !st.pendingTackle.manual)) return false;
          st.pendingTackle = null;
        }
        if ((def.tackleCd || 0) > 0 || (def.beaten || 0) > 0) return false;
        if (st.holder !== h || st.poss !== sideTag(h.side)) return false;
        const g = tackleGeom(def, h);
        if (g.dist > (manual ? 5.8 : 2.55)) return false;
        /* La contención automática llega a contacto sostenido antes de
           zafar: si medimos solo ese instante los cuerpos ya están
           superpuestos y la entrada sale siempre frontal, angular 0 y
           velocidad 0 — una mentira geométrica. Por eso la IA va
           guardando el último tramo no degenerado de aproximación y la
           resolución hereda ese ángulo/velocidad de arranque. */
        const pg = !manual && def.pressG && def.pressG.victim === h ? def.pressG : null;
        const gStart = pg ? {
          frontal: pg.frontal, behind: pg.behind, timing: pg.timing,
          rel: Math.max(g.rel, pg.rel || 0),
        } : { frontal: g.frontal, behind: g.behind, timing: g.timing, rel: g.rel };
        /* La entrada automática es una decisión de contención, no un
           zarpazo en cada frame de contacto; la manual sigue siendo más
           ágil porque el riesgo lo asume el míster. */
        def.tackleCd = manual ? 1.25 : 2.4;
        const tag = sideTag(def.side) === 'u' ? 'U' : 'R';
        st.stats['tackles' + tag]++;
        def.pressT = 0;
        st.pendingTackle = { d: def, h, t: 0.14, manual: !!manual, g0: gStart };
        st.lastTackle = {
          result: 'lunge', t: 0.5, manual: !!manual,
          offender: tacklePid(def), victim: tacklePid(h),
          dist: Math.round(g.dist * 100) / 100,
        };
        trc(manual ? 'entrada-manual' : 'entrada');
        return true;
      };
      const tryTackle = () => {
        if (st.poss !== 'r' || !st.holder || !st.ctl) return false;
        return startTackle(st.ctl, st.holder, true);
      };
      const releaseShot = heldSec => {
        if (st.setpiece && st.setpiece.phase === 'await' && st.setpiece.side === 'u') {
          if (st.setpiece.kind === 'corner') launchCorner(heldSec, false);
          else if (st.setpiece.kind === 'saque') launchGoalkick(inputDir(), false, true, heldSec);
          else if (st.setpiece.kind === 'falta') launchFreeKick(heldSec, false);
          return;
        }
        if (st.penalty) {
          if (st.penalty.side === 'u' && st.penalty.phase === 'await') shootPenalty(heldSec, false);
          return;
        }
        if (st.poss !== 'u' || st.holder !== st.ctl || st.shot || st.goalAnim) return;
        const pw = clamp(heldSec / 0.9, 0.25, 1);
        /* Arriba/abajo al soltar busca el palo — con jitter honesto: el
           remate dirigido puede besar la madera o marcharse fuera. El
           portero responde al remate con su posición AL SOLTAR (kY) — un
           tiro fuerte al palo alejado es gol, un toque flojo al centro
           lo atrapa si está colocado. La estirada es cosmética. */
        const aimed = st.held.up || st.held.down;
        const err = shotErrOf(st.ctl);
        const aimY = aimed ? (st.held.up ? -3.6 : 3.6) + (rnd() - 0.5) * 1.6 * err : (rnd() - 0.5) * 4 * err;
        const rk = keeperOf(rivalSide);
        const dx = atkGoalX - ball.x, dy = (31 + aimY) - ball.y, dd = Math.hypot(dx, dy) || 1;
        const sp = (ARC_SPD.shotMin + (ARC_SPD.shotMax - ARC_SPD.shotMin) * pw) * clamp(0.9 + (shotSkillOf(st.ctl) - 70) / 190, 0.86, 1.12);
        /* grace: el balón sale del pie — los cuerpos pegados al
           rematante no lo blocan en el primer tramo del vuelo. */
        st.shot = { pw, pid: st.ctl && st.ctl.p ? st.ctl.p.id : null, aimY, sy: 31 + aimY, kY: rk ? rk.y : 31, grace: 0.22 };
        st.holder = null; st.poss = 'free'; st.lastTouch = 'u';
        st.stats.shotsU++;
        st.ballV = { x: dx / dd * sp, y: dy / dd * sp };
        trc('tiro');
      };
      const rivalPass = h => {
        /* Pase con oficio: el envío favorece al compañero libre que
           ADEMÁS gana metros hacia la meta que ataca el rival. */
        const toGoal = d => Math.hypot(ownGoalX - d.x, 31 - d.y);
        let best = null, bs = -1e9;
        rivalsOf().forEach(d => {
          if (d === h) return;
          let clear = 99;
          mates().forEach(u => { clear = Math.min(clear, Math.hypot(u.x - d.x, u.y - d.y)); });
          const sc = clear - Math.hypot(d.x - h.x, d.y - h.y) * 0.04 + (toGoal(h) - toGoal(d)) * 0.1;
          if (sc > bs) { bs = sc; best = d; }
        });
        if (!best) return;
        const dd = Math.hypot(best.x - ball.x, best.y - ball.y) || 1;
        st.passTo = best; st.passFrom = h; st.passGr = 0.8;
        st.holder = null; st.poss = 'free'; st.lastTouch = 'r';
        st.ballV = { x: (best.x - ball.x) / dd * 30, y: (best.y - ball.y) / dd * 30 };
      };
      const rivalShot = () => {
        const h = st.holder;
        const err = h ? shotErrOf(h) : 1;
        /* El remate rival también tiene verdad geométrica: TI/FE mueven el
           error y una parte honesta se marcha fuera. Antes todo acababa en
           parada por construcción y el saque de puerta del usuario casi no
           podía nacer de la jugada más habitual. */
        const base = (rnd() < 0.5 ? -1 : 1) * (1.1 + rnd() * 3.1);
        const ty = clamp(31 + base + (rnd() - 0.5) * 5.4 * err, 23, 39);
        const dx = ownGoalX - ball.x, dy = ty - ball.y, dd = Math.hypot(dx, dy) || 1;
        st.shot = { pw: 0.7, rival: true, grace: 0.22, sy: ty, onT: Math.abs(ty - 31) <= 4.4 };
        st.holder = null; st.poss = 'free'; st.lastTouch = 'r';
        st.stats.shotsR++;
        st.ballV = { x: dx / dd * 46, y: dy / dd * 46 };
        trc('tiro-riv');
      };
      const onGoal = e => {
        st.goalAnim = { x: goalX(e.side), y: 31, t: 0.9, side: e.side };
        st.holder = null; st.poss = 'dead'; st.shot = null; st.ballV = null; st.passTo = null;
        if (st.penalty) { st.penalty = null; hidePenaltyCard(); }
        if (st.setpiece) { st.setpiece = null; hideSetpieceCard(); }
      };
      /* El balón llega a la línea de meta con un tiro del usuario en
         vuelo: dentro de los palos y lejos de la estirada del portero
         es gol DE VERDAD (se inyecta al motor); si no, palo, parada o
         saque de puerta según el remate. PI-13 generaliza la misma
         resolución para el libre directo rival: si el lanzamiento ya se
         jugó en el campo, su gol también entra al acta. */
      const shotAtLine = freeSide => {
        const s = st.shot;
        if (!s) return;
        const shooterU = freeSide ? freeSide === 'u' : true;
        const gx = shooterU ? atkGoalX : ownGoalX;
        const dir = gx > FW / 2 ? 1 : -1;
        const defSide = shooterU ? rivalSide : userSide;
        const gkLine = keeperOf(defSide);
        const touchTag = shooterU ? 'r' : 'u';
        const noteFree = (result, extra) => {
          if (freeSide) finishFreeOutcome(result, extra || {});
        };
        const dev = Math.abs(s.sy - 31);
        const onT = dev <= 4.4;
        /* Palo: el remate dirigido al borde de la escuadra puede besar
           la madera — el rebote cae vivo dentro del área. */
        if (onT && dev >= 3.3 && rnd() < 0.45) {
          st.stats.palo++; trc('palo');
          noteFree('palo', { sy: Math.round(s.sy * 100) / 100 });
          toFree({ x: -dir * (10 + rnd() * 8), y: (rnd() - 0.5) * 14 });
          ball.x = clamp(gx - dir * (2.5 + rnd() * 3), 4, FW - 4);
          ball.y = clamp(s.sy, 4, 58);
          return;
        }
        const reach = 2.8 - (s.pw || 0.5) * 1.8 - Math.abs(s.aimY || 0) * 0.35 + keeperReachOf(gkLine);
        if (onT && Math.abs((s.kY != null ? s.kY : 31) - s.sy) > reach) {
          /* El portero no es un espectador binario: una estirada buena
             puede no blocar el balón pero sí tocarlo lo justo para mandarlo
             fuera. Ese guante cambia el último toque y convierte un gol
             cantado en córner, como en el fútbol real. */
          const poTip = gkLine ? attrOf(gkLine, 'PO') : 70;
          const tipP = clamp(0.045 + (poTip - 70) / 150 + (s.pw || 0.5) * 0.07 + dev / 4.4 * 0.055, 0.04, 0.32);
          if (rnd() < tipP) {
            st.stats.saves++; trc('parada');
            st.lastTouch = touchTag;
            noteFree('parada', { keeper: gkLine ? tacklePid(gkLine) : null, corner: true });
            toFree({
              x: dir * (8 + (s.pw || 0.5) * 7),
              y: (s.sy >= 31 ? 1 : -1) * (1.6 + rnd() * 4.4),
            });
            ball.x = gx - dir * 0.35;
            ball.y = clamp(s.sy, 25.2, 36.8);
            trc('parada-corner');
            return;
          }
          trc('gol');
          noteFree('gol', { keeper: gkLine ? tacklePid(gkLine) : null, sy: Math.round(s.sy * 100) / 100 });
          if (freeSide) {
            if (opts.arcade && typeof opts.arcade.onFreekick === 'function') {
              opts.arcade.onFreekick({
                side: freeSide, result: 'goal', pid: s.pid, name: s.name || '',
              }, min);
            } else if (freeSide === 'u' && opts.arcade.onUserGoal) opts.arcade.onUserGoal(s.pid, min);
          } else if (opts.arcade.onUserGoal) opts.arcade.onUserGoal(s.pid, min);
          st.shot = null; st.ballV = null;   // el emit del gol cierra la jugada
          return;
        }
        /* Fuera: se marchó por el fondo con el último toque del
           atacante — saque de puerta del defensor. */
        if (!onT) {
          trc('fuera');
          noteFree('fuera', { sy: Math.round(s.sy * 100) / 100 });
          goalLineOut(gx < FW / 2);
          return;
        }
        /* Parada del portero: sus guantes son el último toque. El rechace
           normal vuelve al área, pero una estirada al palo puede desviar
           el balón por la línea de fondo — la vía real por la que nace un
           córner del atacante. */
        st.stats.saves++; trc('parada');
        st.lastTouch = touchTag;
        const poCtl = gkLine ? (attrOf(gkLine, 'PO') - 70) / 220 : 0;
        const behindP = clamp(0.05 + dev / 4.4 * 0.17 + (s.pw || 0.5) * 0.12 - poCtl, 0.035, 0.34);
        const behind = rnd() < behindP;
        noteFree('parada', { keeper: gkLine ? tacklePid(gkLine) : null, corner: behind });
        if (behind) {
          toFree({
            x: dir * (7.5 + (s.pw || 0.5) * 7),
            y: (s.sy >= 31 ? 1 : -1) * (1.5 + rnd() * 4.5),
          });
          ball.x = gx - dir * 0.35;
          ball.y = clamp(s.sy, 25.2, 36.8);
          trc('parada-corner');
          return;
        }
        toFree({ x: -dir * (14 + rnd() * 10), y: (rnd() - 0.5) * 24 });
      };
      const keyd = e => {
        const a = keyMap[e.code];
        if (!a) return;
        if (e.target && e.target.closest && e.target.closest('input,textarea,select')) return;
        e.preventDefault();
        if (st.held[a] || paused || finished) return;
        st.held[a] = true;
        if (a === 'pass') {
          if (st.setpiece && st.setpiece.phase === 'await' && st.setpiece.side === 'u' && st.setpiece.kind === 'lateral') launchLateral(inputDir(), false);
          else if (st.setpiece && st.setpiece.phase === 'await' && st.setpiece.side === 'u' && st.setpiece.kind === 'saque') launchGoalkick(inputDir(), false, false, 0);
          else if (st.setpiece && st.setpiece.phase === 'await' && st.setpiece.side === 'u' && st.setpiece.kind === 'falta') launchFreePass(inputDir(), false);
          else tryPass();
        }
        else if (a === 'shoot') st.charge = performance.now();
        else if (a === 'sprint') { tryDribble(); tryTackle(); }
        else if (a === 'change') {
          const list = mates().sort((x, y) => d2b(x) - d2b(y));
          if (list.length) {
            const d = list[(list.indexOf(st.ctl) + 1) % list.length];
            setCtl(d);
            /* PI-4: cambiar de jugador mueve el control, nunca el balón.
               La selección manual tiene memoria corta para que
               la auto-selección no lo pise en el mismo instante. */
            st.manualCtl = 2.6;
            st.autoMode = null;
            trc('cambia');
          }
        }
      };
      const keyu = e => {
        const a = keyMap[e.code];
        if (!a) return;
        st.held[a] = false;
        if (a === 'shoot' && st.charge != null) {
          if (!paused && !finished) releaseShot((performance.now() - st.charge) / 1000);
          st.charge = null;
        }
      };
      document.addEventListener('keydown', keyd);
      document.addEventListener('keyup', keyu);
      st.off = () => {
        document.removeEventListener('keydown', keyd);
        document.removeEventListener('keyup', keyu);
      };
      kickoff(userSide);
      /* Paso por frame: input, posesión, balón y especialistas. Los
         puntos con arcLock se mueven aquí y el vaivén los respeta. */
      st.step = dt => {
        /* Velocidad viva del frame anterior — la entrada usa velocidad
           relativa real sin acoplar la simulación al render. */
        if (dt > 0) dots.forEach(d => {
          if (typeof d._px === 'number') {
            d.vx = (d.x - d._px) / dt; d.vy = (d.y - d._py) / dt;
          } else { d.vx = 0; d.vy = 0; }
          d._px = d.x; d._py = d.y;
        });
        st.stealCd = Math.max(0, st.stealCd - dt);
        st.passGr = Math.max(0, st.passGr - dt);
        st.dribbleCd = Math.max(0, st.dribbleCd - dt);
        if (st.dribble) { st.dribble.t -= dt; if (st.dribble.t <= 0) st.dribble = null; }
        if (st.lastDribble) { st.lastDribble.t -= dt; if (st.lastDribble.t <= 0) st.lastDribble = null; }
        if (st.lastTackle) { st.lastTackle.t -= dt; if (st.lastTackle.t <= 0) st.lastTackle = null; }
        if (st.lastPenalty) { st.lastPenalty.t -= dt; if (st.lastPenalty.t <= 0) st.lastPenalty = null; }
        if (st.lastSetpiece) { st.lastSetpiece.t -= dt; if (st.lastSetpiece.t <= 0) st.lastSetpiece = null; }
        if (st.injury) { st.injury.t -= dt; if (st.injury.t <= 0) { st.injury = null; hideInjuryCard(); } }
        if (st.lastInjury) { st.lastInjury.t -= dt; if (st.lastInjury.t <= 0) st.lastInjury = null; }
        dots.forEach(d => {
          if (d.beaten) d.beaten = Math.max(0, d.beaten - dt);
          if (d.tackleCd) d.tackleCd = Math.max(0, d.tackleCd - dt);
        });
        const aiMul = aiMulAt(min);
        st.ai = { pressers: 0, chasers: 0, support: false, rsupport: false, pressXY: [] };
        if (st.poss === 'u') st.stats.tU += dt;
        else if (st.poss === 'r') st.stats.tR += dt;
        powEl.classList.toggle('is-on', st.charge != null);
        if (st.charge != null) {
          const pw = clamp((performance.now() - st.charge) / 900, 0, 1);
          powEl.firstElementChild.style.width = (pw * 100).toFixed(0) + '%';
        }
        dots.forEach(d => { d.arcLock = false; });
        if (st.goalAnim) {
          const g = st.goalAnim;
          g.t -= dt;
          ball.x = lerp(ball.x, g.x, clamp(dt * 8, 0, 1));
          ball.y = lerp(ball.y, g.y, clamp(dt * 8, 0, 1));
          if (g.t <= 0) { st.goalAnim = null; kickoff(g.side === userSide ? rivalSide : userSide); }
          return;
        }
        /* Falta: el partido se detiene un instante y el equipo perjudicado
           reanuda en el punto. No hay teleporte de nadie: solo el balón se
           coloca en la falta y el hombre más cercano saca. */
        if (st.foul) {
          st.foul.t -= dt;
          ball.x = lerp(ball.x, st.foul.x, clamp(dt * 7, 0, 1));
          ball.y = lerp(ball.y, st.foul.y, clamp(dt * 7, 0, 1));
          if (st.foul.t <= 0) {
            const side = st.foul.side;
            if (st.foul.penalty && setupPenalty(side, st.foul.victim)) {
              st.foul = null;
              return;
            }
            const kickSide = side === 'u' ? userSide : rivalSide;
            st.restart = {
              k: 'libre', side,
              offender: st.foul.offenderPid != null ? st.foul.offenderPid : tacklePid(st.foul.offender),
              victim: st.foul.victimPid != null ? st.foul.victimPid : tacklePid(st.foul.victim),
            };
            const fx = clamp(st.foul.x, 3, FW - 3), fy = clamp(st.foul.y, 3, 59);
            st.foul = null;
            if (!setupSetpiece('falta', kickSide, fx, fy)) {
              const taker = nearest(side === 'u' ? mates() : rivalsOf(), ball.x, ball.y, null);
              if (side === 'u') gainU(taker, true); else gainR(taker, true);
            }
          } else return;
        }
        /* Penalti: la escena queda congelada en la media luna y el frame
           entero pertenece al lanzamiento (espera, vuelo y resolución). */
        if (st.penalty) { stepPenalty(dt); return; }
        /* Balón parado jugado: la colocación congela la escena como la
           pausa de córner documentada en PCF5; una vez lanzado, el mismo
           frame ya pertenece al balón vivo. */
        if (st.setpiece) {
          const spWasAwait = st.setpiece.phase === 'await';
          stepSetpiece(dt);
          if (spWasAwait && st.setpiece && st.setpiece.phase === 'await') return;
        }
        /* La barrera no se descompone en el primer metro del disparo:
           durante el tramo corto del salto sus hombres conservan el carril
           aunque la IA de balón suelto ya quiera salir al balón. */
        if (st.setpiece && st.setpiece.kind === 'falta' && st.setpiece.wallHold > 0) {
          st.setpiece.wallHold -= dt;
          (st.setpiece.wall || []).forEach(d => {
            if (typeof d._wallX === 'number') { d.x = d._wallX; d.y = d._wallY; }
            d.arcLock = true;
          });
        }
        const dir = inputDir();
        /* PI-4 — auto-selección viva calcada del PCF5 real: sin selección
           manual reciente el anillo busca al jugador útil (portador propio,
           receptor/balón suelto o mejor presionador). El control manual
           tiene memoria corta para que no parpadee ni pise una carrera
           empezada por el míster. */
        st.manualCtl = Math.max(0, st.manualCtl - dt);
        st.selCd = Math.max(0, st.selCd - dt);
        if (dir) st.manualCtl = Math.max(st.manualCtl, 0.9);
        if (st.manualCtl <= 0) {
          let cand = null, fx = ball.x, fy = ball.y, force = false;
          if (st.poss === 'u' && st.holder) {
            cand = st.holder; fx = st.holder.x; fy = st.holder.y; force = true;
          } else if (st.poss === 'free') {
            cand = st.passTo && st.passTo.side === userSide ? st.passTo : nearest(mates(), ball.x, ball.y, st.passGr > 0 ? st.passFrom : null);
          } else if (st.poss === 'r' && st.holder) {
            cand = nearest(mates(), st.holder.x, st.holder.y, null);
            fx = st.holder.x; fy = st.holder.y;
          }
          if (cand && cand !== st.ctl && st.selCd <= 0) {
            const dc = st.ctl ? Math.hypot(st.ctl.x - fx, st.ctl.y - fy) : 99;
            const dn = Math.hypot(cand.x - fx, cand.y - fy);
            if (force || dn + 0.8 < dc || dc > 8) {
              setCtl(cand);
              st.selCd = 0.55;
              st.stats.autoSel++;
              trc('auto');
            }
          }
        }
        /* Jugador controlado: respuesta directa al teclado. Sin dirección
           pulsada entra el piloto automático — la evidencia del PCF5 real
           («juega solo»): el partido es una simulación viva y el activo
           sigue la jugada en vez de quedarse clavado. */
        if (st.ctl) {
          st.ctl.arcLock = true;
          st.autoMode = null;
          if (dir) {
            const sp = (st.held.sprint ? sprintOf(st.ctl) : walkOf(st.ctl)) * (st.dribble ? st.dribble.boost : 1);
            st.ctl.x = clamp(st.ctl.x + dir.x * sp * dt, 2.5, 97.5);
            st.ctl.y = clamp(st.ctl.y + dir.y * sp * dt, 2.5, 59.5);
          } else {
            let tx = null, ty = null, mode = null;
            if (st.poss === 'u' && st.holder) {
              if (st.holder === st.ctl) {
                /* Conducir con oficio hacia la meta que ataca el usuario:
                   abre carril si está cerrado y endereza al centro cerca
                   del área. No chuta ni pasa solo — las acciones son del
                   míster — pero la jugada no muere por soltar el teclado. */
                const close = userSide === 'h' ? st.ctl.x > 78 : st.ctl.x < 22;
                tx = close ? atkGoalX - mir * 4 : st.ctl.x + mir * 11;
                ty = close ? 31 : clamp(st.ctl.y + Math.sin(min * 1.7 + st.ctl.slot) * 4, 7, 55);
                mode = 'carry';
              } else {
                /* Sin balón se ofrece por delante del portador, abierto
                   según su carril natural; así la auto-selección no roba
                   el sentido de la jugada ni todo el equipo persigue. */
                tx = clamp(st.holder.x + mir * (st.ctl.line === 'DEL' ? 13 : 8), 5, FW - 5);
                ty = clamp(st.ctl.by + (st.ctl.slot % 2 ? -7 : 7), 6, 56);
                mode = 'offer';
              }
            } else if (st.poss === 'r' && st.holder) {
              const h = st.holder;
              const first = nearest(mates(), h.x, h.y, null);
              if (st.ctl === first || Math.hypot(st.ctl.x - h.x, st.ctl.y - h.y) < 7) {
                tx = h.x; ty = h.y; mode = 'press';
              } else {
                /* El resto retrasse golpeando la línea del pase: punto
                   entre portador y centro de la propia meta. */
                tx = h.x + (ownGoalX - h.x) * 0.34;
                ty = h.y + (31 - h.y) * 0.42;
                mode = 'cover';
              }
            } else if (st.poss === 'free') {
              const first = nearest(mates(), ball.x, ball.y, st.passGr > 0 ? st.passFrom : null);
              if (st.ctl === first || st.ctl === st.passTo || Math.hypot(st.ctl.x - ball.x, st.ctl.y - ball.y) < 6) {
                tx = ball.x; ty = ball.y; mode = 'chase';
              }
            }
            if (tx == null) {
              /* Vuelta a la zona cuando la jugada no le pide otra cosa. */
              const push = st.poss === 'u' ? mir * 4 : st.poss === 'r' ? -mir * 3 : 0;
              tx = clamp(homeX(st.ctl) + push, 3, FW - 3);
              ty = clamp(st.ctl.by, 5, 57);
              mode = 'shape';
            }
            const dd0 = Math.hypot(tx - st.ctl.x, ty - st.ctl.y);
            if (dd0 > 0.25) {
              const mul = mode === 'press' || mode === 'chase' ? 0.92 : mode === 'carry' ? 0.72 : 0.62;
              moveTo(st.ctl, tx, ty, walkOf(st.ctl) * mul * dt);
              st.autoMode = mode;
            }
          }
        }
        /* Entrada en curso: el defensor da el último zarpazo hacia el
           portador y la resolución ocurre al contacto o al acabarse el
           timing. La distancia final es la que cuenta — llegar tarde es
           entrar peor. */
        if (st.pendingTackle) {
          const pt = st.pendingTackle;
          if (!pt.d || !pt.h || st.holder !== pt.h || st.poss !== sideTag(pt.h.side)) st.pendingTackle = null;
          else {
            pt.t -= dt;
            pt.d.arcLock = true;
            moveTo(pt.d, pt.h.x, pt.h.y, sprintOf(pt.d) * 1.04 * dt);
            if (Math.hypot(pt.d.x - pt.h.x, pt.d.y - pt.h.y) < 2.05 || pt.t <= 0) resolveTackle(pt.d, pt.h, pt.manual, pt.g0);
          }
        }
        /* Balón: pegado al portador o libre con velocidad y rozamiento.
           PI-3 — el balón tiene líneas: conducirlo fuera o dejarlo
           marchar resuelve banda y fondo según el último toque. */
        if (st.holder) {
          const lead = st.holder === st.ctl && dir ? dir : { x: st.holder.side === userSide ? mir : -mir, y: 0 };
          const leadLen = st.holder === st.ctl && st.dribble ? clamp(2.1 - attrOf(st.ctl, 'AG') / 82, 1.05, 2.05) : 1.6;
          const bx = st.holder.x + lead.x * leadLen, by = st.holder.y + lead.y * leadLen;
          if (by < 1 || by > 61) throwIn();
          else if (bx < 1) goalLineOut(true);
          else if (bx > FW - 1) goalLineOut(false);
          else { ball.x = clamp(bx, 1.5, 98.5); ball.y = clamp(by, 2, 60); }
        } else {
          if (st.ballV) {
            /* PI-4: asistencia de envío calcada al género (y al PCF5):
               el balón corrige rumbo hacia la posición VIVA del receptor
               — la simulación mueve a los compañeros y el punto de salida
               queda obsoleto al instante. El corte por cuerpos en la
               trayectoria sigue mandando: la corrección es progresiva. */
            if (st.passTo && !st.shot) {
              const sp0 = Math.hypot(st.ballV.x, st.ballV.y);
              if (sp0 > 2) {
                const hx = st.passTo.x - ball.x, hy = st.passTo.y - ball.y;
                const hd = Math.hypot(hx, hy) || 1;
                const bl = Math.min(1, dt * 3.4);
                st.ballV.x += (hx / hd * sp0 - st.ballV.x) * bl;
                st.ballV.y += (hy / hd * sp0 - st.ballV.y) * bl;
              }
            }
            ball.x += st.ballV.x * dt;
            ball.y += st.ballV.y * dt;
            const k = Math.pow(0.5, dt * (st.shot ? 0.3 : 1.5));
            st.ballV.x *= k; st.ballV.y *= k;
            /* Balón muerto: si el vuelo (pase cortado, tiro flojo) se
               para antes de llegar a nadie, vuelve a ser jugable. */
            if (Math.hypot(st.ballV.x, st.ballV.y) < 2) { st.ballV = null; st.shot = null; }
            if (st.shot && st.shot.grace) st.shot.grace -= dt;
          }
          /* Rebote: el vuelo rápido que encuentra un cuerpo del equipo
             contrario al último toque pega en él — pase interceptado,
             tiro blocado. El receptor del envío, el pasador en gracia,
             los porteros (su contacto es la parada) y la gracia del
             tiro recién salido no cuentan. */
          if (st.ballV && Math.hypot(st.ballV.x, st.ballV.y) > 20 && !(st.shot && st.shot.grace > 0)) {
            const touchSide = st.lastTouch === 'u' ? userSide : rivalSide;
            const gkU = keeperOf(userSide), gkR = keeperOf(rivalSide);
            /* Blocar un tiro cargado exige cuerpo a cuerpo — un envío
               a ras lo corta cualquier bota en la trayectoria. */
            const rad = st.shot ? 0.95 : 1.15;
            const hit = dots.find(d => d !== st.passTo && d !== st.passFrom && d !== gkU && d !== gkR &&
              d.side !== touchSide && Math.hypot(d.x - ball.x, d.y - ball.y) < rad);
            if (hit) {
              const inWall = !!(st.shot && st.shot.free && st.setpiece && st.setpiece.wall && st.setpiece.wall.includes(hit));
              let blocked = true;
              if (inWall) {
                if (st.shot.wallHeld == null) st.shot.wallHeld = rnd() < (st.shot.wallBlockP != null ? st.shot.wallBlockP : 0.5);
                blocked = st.shot.wallHeld;
                if (!blocked) {
                  /* Hueco de barrera: ese primer cuerpo queda superado y no
                     vuelve a aspirar el balón en los dos frames siguientes. */
                  st.shot.grace = Math.max(st.shot.grace || 0, 0.09);
                  trc('falta-supera-barrera');
                }
              }
              if (blocked) {
                if (st.shot && st.shot.free) {
                  finishFreeOutcome('bloqueado', {
                    blocker: tacklePid(hit), wallContact: inWall,
                    wallBlockP: st.shot.wallBlockP != null ? Math.round(st.shot.wallBlockP * 100) / 100 : null,
                  });
                }
                const ang = rnd() * 6.283;
                st.ballV = { x: Math.cos(ang) * 9, y: Math.sin(ang) * 9 };
                st.passTo = null; st.shot = null;
                st.lastTouch = hit.side === userSide ? 'u' : 'r';
                st.stats.rebote++; trc('rebote');
              }
            }
          }
          /* Fuera del balón suelto: banda siempre; fondo solo si el
             balón no es un tiro en vuelo (los tiros resuelven su línea
             en la rama de posesión — gol, palo, parada o saque). */
          if (ball.y < 1 || ball.y > 61) { st.shot = null; throwIn(); }
          else if (!st.shot && ball.x < 1) goalLineOut(true);
          else if (!st.shot && ball.x > FW - 1) goalLineOut(false);
          ball.x = clamp(ball.x, 0.5, 99.5);
          ball.y = clamp(ball.y, 1.5, 60.5);
        }
        /* Porteros: pegados a su línea, siguiendo el balón; en tiro del
           usuario el rival se estira hacia el punto de remate. */
        [userSide, rivalSide].forEach(s => {
          const gk = keeperOf(s);
          if (!gk) return;
          gk.arcLock = true;
          const gx = s === userSide ? ownGoalX : atkGoalX;
          const shotComing = st.shot && ((st.shot.rival && s === userSide) || (!st.shot.rival && s === rivalSide));
          /* Delante de su línea (no dentro de la red): el portero de la
             meta izquierda se planta a x+1.6, el de la derecha a x-1.6. */
          gk.x = lerp(gk.x, gx + (gx < FW / 2 ? 1.6 : -1.6), clamp(dt * 4, 0, 1));
          const ty = shotComing ? (st.shot.sy != null ? st.shot.sy : ball.y) : clamp(ball.y, 26, 36);
          moveTo(gk, gk.x, clamp(ty, 26, 36), (shotComing ? 30 : 8) * dt);
        });
        if (st.poss === 'u' && st.holder) {
          /* Si el míster controla a otro hombre, el portador propio NO se
             queda muerto: la IA lo conduce con oficio hacia la meta como
             en la simulación viva del original. Las acciones de finalizar
             siguen siendo del usuario; la IA solo mueve la jugada. */
          if (st.holder !== st.ctl) {
            const h0 = st.holder;
            h0.arcLock = true;
            moveTo(h0, atkGoalX - mir * 5,
              clamp(31 + Math.sin(min * 1.6 + h0.slot) * 8, 8, 54),
              ARC_SPD.rcarry * veMul(h0) * aiMul * dt);
          }
          /* Los dos rivales más próximos presionan al portador y roban
             por contacto — con la misma nitidez que el usuario. */
          const press = rivalsOf()
            .sort((a, b) => Math.hypot(a.x - st.holder.x, a.y - st.holder.y) - Math.hypot(b.x - st.holder.x, b.y - st.holder.y))
            .slice(0, 2);
          st.ai.pressers = press.length;
          st.ai.pressXY = press.map(d => [d.x, d.y]);
          press.forEach(d => {
            d.arcLock = true;
            if (!d.beaten) moveTo(d, st.holder.x, st.holder.y, ARC_SPD.rchase * veMul(d) * dt);
          });
          if (st.stealCd <= 0) press.forEach(d => {
            /* La entrada se juega contra el cuerpo del portador; medirla
               contra el balón adelantado dejaba a los rivales sin llegar
               nunca al umbral. */
            notePressGeom(d, st.holder);
            const close = !d.beaten && Math.hypot(d.x - st.holder.x, d.y - st.holder.y) < stealRadiusOf(d, st.holder);
            d.pressT = close ? (d.pressT || 0) + dt : 0;
            /* Un defensor ya superado no espera pasivamente a que el
               delantero se pase media vida pegado a él: si el tramo de
               aproximación guardado fue peligroso (espalda/velocidad),
               reacciona en décimas. Si solo es un roce frontal lento,
               sigue siendo contención paciente. Sin este reflejo el sprint
               cruzaba el radio de robo en dos frames y la entrada rival
               casi nunca existía — la lesión tampoco. */
            const risk = d.pressG && d.pressG.victim === st.holder ? (d.pressG.risk || 0) : 0;
            const react = risk > 2.05 ? 0.07 : risk > 1.25 ? 0.15 : 0.28;
            if (close && d.pressT > react) startTackle(d, st.holder, false);
          });
          /* Desmarque de apoyo (PI-3): en campo rival un compañero
             adelantado rompe hacia el área — el pase direccional tiene
             a quién buscar y la defensa un frente más que cubrir. */
          const attacking = userSide === 'h' ? ball.x > 50 : ball.x < 50;
          if (attacking) {
            const run = mates().filter(d => d !== st.ctl && d !== st.holder &&
              (userSide === 'h' ? d.x > ball.x + 3 : d.x < ball.x - 3))
              .sort((a, b) => (b.x - a.x) * mir)[0];
            if (run) {
              run.arcLock = true;
              moveTo(run, atkGoalX - mir * 10, 31 + (run.slot % 2 ? -8 : 8), chaseOf(run) * aiMul * dt);
              st.ai.support = true;
            }
          }
        } else if (st.poss === 'r' && st.holder) {
          /* El rival conduce hacia la portería del usuario, pasa si le
             cierran y dispara cerca — su portero siempre responde (los
             goles que cuentan del rival los narra el motor). PI-3: el
             presionado esquiva abriéndose al lado libre, un segundo
             defensor caza en campo propio y un compañero se ofrece a la
             espalda del ataque. */
          const h = st.holder;
          h.arcLock = true;
          const dd = Math.hypot(ownGoalX - h.x, 31 - h.y) || 1;
          const pr = nearest(mates(), h.x, h.y, null);
          const pressed = pr && Math.hypot(pr.x - h.x, pr.y - h.y) < 3.4;
          moveTo(h, ownGoalX,
            pressed ? clamp(h.y + (h.y >= pr.y ? 7 : -7), 6, 56)
              : 31 + Math.sin(min * 2.1 + h.slot) * 9,
            ARC_SPD.rcarry * veMul(h) * dt);
          const ownHalf = userSide === 'h' ? h.x < 50 : h.x > 50;
          const chasers = mates().filter(d => d !== st.ctl)
            .sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))
            .slice(0, ownHalf ? 2 : 1);
          st.ai.chasers = chasers.length;
          chasers.forEach((d, i) => { d.arcLock = true; moveTo(d, h.x, h.y, chaseOf(d) * (i ? 0.85 : 1) * aiMul * dt); });
          const rs = rivalsOf().filter(d => d !== h &&
            (userSide === 'h' ? d.x < h.x - 4 : d.x > h.x + 4))
            .sort((a, b) => Math.hypot(ownGoalX - a.x, 31 - a.y) - Math.hypot(ownGoalX - b.x, 31 - b.y))[0];
          if (rs) { rs.arcLock = true; moveTo(rs, ownGoalX + mir * 10, 31 + (rs.slot % 2 ? -8 : 8), ARC_SPD.rcarry * veMul(rs) * dt); st.ai.rsupport = true; }
          if (st.stealCd <= 0) {
            chasers.forEach(d => {
              notePressGeom(d, h);
              const close = !d.beaten && Math.hypot(d.x - h.x, d.y - h.y) < stealRadiusOf(d, h);
              d.pressT = close ? (d.pressT || 0) + dt : 0;
              if (close && d.pressT > 0.3) startTackle(d, h, false);
            });
            if (st.ctl) {
              const closeCtl = !(st.ctl.beaten > 0) && Math.hypot(st.ctl.x - h.x, st.ctl.y - h.y) < stealRadiusOf(st.ctl, h);
              st.ctl.pressT = closeCtl ? (st.ctl.pressT || 0) + dt : 0;
              /* La entrada de contención llega si el míster solo pega el
                 cuerpo; la C manual se adelanta y arriesga más. */
              /* Si el míster está dirigiendo al defensor, la contención
                 espera un poco más: la C manual tiene ventana real para
                 adelantarse. Sin input, el partido sigue «jugando solo». */
              if (closeCtl && st.ctl.pressT > (st.manualCtl > 0 ? 0.85 : 0.38)) startTackle(st.ctl, h, false);
            }
          }
          if (!st.pendingTackle && st.ctl && Math.hypot(st.ctl.x - h.x, st.ctl.y - h.y) < 4 && rnd() < dt * 1.6) rivalPass(h);
          else if (!st.pendingTackle && dd < 20 && rnd() < dt * 2.2) rivalShot();
        } else if (st.poss === 'free') {
          /* Balón suelto: el más cercano de cada equipo (y el receptor
             del pase) van a por él; el primero que lo toca se queda. */
          const excl = st.passGr > 0 ? st.passFrom : null;
          const u = nearest(mates(), ball.x, ball.y, excl);
          const r = nearest(rivalsOf(), ball.x, ball.y, excl);
          [u, r, st.passTo].forEach(d => { if (d) { d.arcLock = true; moveTo(d, ball.x, ball.y, chaseOf(d) * (d.side === userSide ? aiMul : 1) * dt); } });
          if (st.shot) {
            if (st.shot.free) {
              const freeU = st.shot.freeSide !== 'r';
              const fxGoal = freeU ? atkGoalX : ownGoalX;
              const fdir = fxGoal > FW / 2 ? 1 : -1;
              const fCross = fdir > 0 ? ball.x >= fxGoal - 0.4 : ball.x <= fxGoal + 0.4;
              if (fCross) shotAtLine(st.shot.freeSide || (freeU ? 'u' : 'r'));
            } else if (st.shot.rival) {
              /* Tiro rival cosmético: lo para el portero si lo toca, o si
                 cruza la línea (blocaje que rebota al campo). Los goles
                 que cuentan del rival los narra el motor, no la capa. */
              const gk = keeperOf(userSide);
              const rCross = userSide === 'h' ? ball.x <= ownGoalX + 0.4 : ball.x >= ownGoalX - 0.4;
              const onT = st.shot.onT !== false && Math.abs(ball.y - 31) <= 4.7;
              if (rCross && !onT) {
                trc('fuera-riv');
                goalLineOut(userSide === 'h');
              } else if ((gk && Math.hypot(gk.x - ball.x, gk.y - ball.y) < 2.2) || rCross) {
                st.stats.saves++; trc('parada');
                toFree({ x: mir * (16 + rnd() * 8), y: (rnd() - 0.5) * 20 });
                ball.x = clamp(ball.x, 4, FW - 4); ball.y = clamp(ball.y, 4, 58);
              }
            } else {
              const crossed = userSide === 'h' ? ball.x >= atkGoalX - 0.4 : ball.x <= atkGoalX + 0.4;
              if (crossed) shotAtLine();
            }
          } else {
            /* El receptor del envío atrapa con holgura — corre hacia el
               balón y lo mata de un toque, como manda la asistencia.
               Los demás NO controlan un balón rápido que les pasa
               cerca: una pelota a 30 m/s no se mata al primer toque,
               solo se bloquea (rebote) o se recoge ya mansa. */
            const pt = st.passTo;
            const spd = st.ballV ? Math.hypot(st.ballV.x, st.ballV.y) : 0;
            const pick = spd > 14 ? 0.8 : 1.9;
            if (pt && d2b(pt) < 2.6) { noteSetpieceCatch(pt); if (st.poss === 'free' && !st.shot) { if (pt.side === userSide) gainU(pt); else gainR(pt); } }
            else if (u && d2b(u) < pick) { noteSetpieceCatch(u); gainU(u); }
            else if (r && d2b(r) < pick) { noteSetpieceCatch(r); gainR(r); }
          }
        }
      };
      st.onGoal = onGoal;
      st.state = () => {
        const tt = st.stats.tU + st.stats.tR;
        return {
          ctl: st.ctl && st.ctl.p ? st.ctl.p.id : null,
          ctlXY: st.ctl ? [Math.round(st.ctl.x * 10) / 10, Math.round(st.ctl.y * 10) / 10] : null,
          holder: st.holder && st.holder.p ? st.holder.p.id : null,
          holderXY: st.holder ? [Math.round(st.holder.x * 10) / 10, Math.round(st.holder.y * 10) / 10] : null,
          poss: st.poss, charge: st.charge != null, side: userSide, half: st.half || 1,
          shot: !!st.shot, restart: st.restart,
          auto: st.autoMode, manualCtl: st.manualCtl > 0,
          dribble: st.dribble ? { t: Math.round(st.dribble.t * 100) / 100, boost: st.dribble.boost } : null,
          dribbleCd: Math.round((st.dribbleCd || 0) * 100) / 100,
          lastDribble: st.lastDribble ? { ...st.lastDribble } : null,
          tackle: st.pendingTackle ? { offender: tacklePid(st.pendingTackle.d), victim: tacklePid(st.pendingTackle.h), manual: !!st.pendingTackle.manual } : null,
          lastTackle: st.lastTackle ? { ...st.lastTackle } : null,
          foul: st.foul ? { t: Math.round(st.foul.t * 100) / 100, side: st.foul.side, penalty: !!st.foul.penalty } : null,
          penalty: st.penalty ? {
            phase: st.penalty.phase, side: st.penalty.side,
            taker: tacklePid(st.penalty.kicker), keeper: tacklePid(st.penalty.keeper),
          } : null,
          lastPenalty: st.lastPenalty ? { ...st.lastPenalty } : null,
          setpiece: st.setpiece ? {
            kind: st.setpiece.kind, phase: st.setpiece.phase, side: st.setpiece.side,
            taker: tacklePid(st.setpiece.taker), receiver: tacklePid(st.setpiece.receiver),
            x: Math.round(st.setpiece.x * 10) / 10, y: Math.round(st.setpiece.y * 10) / 10,
            distance: st.setpiece.distance != null ? Math.round(st.setpiece.distance * 10) / 10 : null,
            wall: st.setpiece.wall ? st.setpiece.wall.length : null,
          } : null,
          lastSetpiece: st.lastSetpiece ? { ...st.lastSetpiece } : null,
          injury: st.injury ? { ...st.injury } : null,
          lastInjury: st.lastInjury ? { ...st.lastInjury } : null,
          hurtU: mates().concat(keeperOf(userSide) ? [keeperOf(userSide)] : []).filter(d => !!d.hurt).map(d => tacklePid(d)),
          hurtR: rivalsOf().concat(keeperOf(rivalSide) ? [keeperOf(rivalSide)] : []).filter(d => !!d.hurt).map(d => tacklePid(d)),
          hurtDetail: mates().concat(keeperOf(userSide) ? [keeperOf(userSide)] : [], rivalsOf(), keeperOf(rivalSide) ? [keeperOf(rivalSide)] : [])
            .filter(d => d && d.hurt).map(d => ({
              id: tacklePid(d), user: sideTag(d.side) === 'u', since: d.hurt.since,
              type: d.hurt.type, weeks: d.hurt.weeks,
              speedMul: Math.round(hurtMul(d) * 100) / 100,
              walk: Math.round(walkOf(d) * 10) / 10, sprint: Math.round(sprintOf(d) * 10) / 10,
            })),
          sentOff: st.sentOff.map(x => ({ ...x })),
          playersU: mates().length + (keeperOf(userSide) ? 1 : 0),
          playersR: rivalsOf().length + (keeperOf(rivalSide) ? 1 : 0),
          outfieldU: mates().length,
          outfieldR: rivalsOf().length,
          attrs: st.ctl ? {
            VE: Math.round(attrOf(st.ctl, 'VE')), PA: Math.round(attrOf(st.ctl, 'PA')),
            TI: Math.round(attrOf(st.ctl, 'TI')), FE: Math.round(attrOf(st.ctl, 'FE')),
            EN: Math.round(attrOf(st.ctl, 'EN')), AG: Math.round(attrOf(st.ctl, 'AG')), CA: Math.round(attrOf(st.ctl, 'CA')),
          } : null,
          ball: [Math.round(ball.x * 10) / 10, Math.round(ball.y * 10) / 10],
          /* PI-3: observabilidad del pulido — fatiga del preparador,
             banderas de IA y el marcador de sucesos de la capa. */
          fit, aiMul: aiMulAt(min), aiMulAt,
          ai: { pressers: st.ai.pressers, chasers: st.ai.chasers, support: st.ai.support, rsupport: st.ai.rsupport, pressXY: st.ai.pressXY.slice() },
          stats: {
            poss: tt > 0 ? st.stats.tU / tt : null,
            shotsU: st.stats.shotsU, shotsR: st.stats.shotsR, saves: st.stats.saves,
            palo: st.stats.palo, lateral: st.stats.lateral, corner: st.stats.corner,
            saque: st.stats.saque, rebote: st.stats.rebote,
            stealsU: st.stats.stealsU, stealsR: st.stats.stealsR,
            autoSel: st.stats.autoSel,
            dribbles: st.stats.dribbles, dribbleWon: st.stats.dribbleWon,
            dribbleLost: st.stats.dribbleLost, dribbleFree: st.stats.dribbleFree,
            tacklesU: st.stats.tacklesU, tacklesR: st.stats.tacklesR,
            tackleWonU: st.stats.tackleWonU, tackleWonR: st.stats.tackleWonR,
            tackleLostU: st.stats.tackleLostU, tackleLostR: st.stats.tackleLostR,
            foulsU: st.stats.foulsU, foulsR: st.stats.foulsR,
            yellowU: st.stats.yellowU, yellowR: st.stats.yellowR,
            redU: st.stats.redU, redR: st.stats.redR,
            pensU: st.stats.pensU, pensR: st.stats.pensR,
            penGoalsU: st.stats.penGoalsU, penGoalsR: st.stats.penGoalsR,
            penFailsU: st.stats.penFailsU, penFailsR: st.stats.penFailsR,
            lateralTakenU: st.stats.lateralTakenU, lateralTakenR: st.stats.lateralTakenR,
            cornerTakenU: st.stats.cornerTakenU, cornerTakenR: st.stats.cornerTakenR,
            saqueTakenU: st.stats.saqueTakenU, saqueTakenR: st.stats.saqueTakenR,
            saqueShortU: st.stats.saqueShortU, saqueShortR: st.stats.saqueShortR,
            saqueLongU: st.stats.saqueLongU, saqueLongR: st.stats.saqueLongR,
            setpieceReceivedU: st.stats.setpieceReceivedU, setpieceReceivedR: st.stats.setpieceReceivedR,
            setpieceInterceptU: st.stats.setpieceInterceptU, setpieceInterceptR: st.stats.setpieceInterceptR,
            cornerHeadersU: st.stats.cornerHeadersU, cornerHeadersR: st.stats.cornerHeadersR,
            freeTakenU: st.stats.freeTakenU, freeTakenR: st.stats.freeTakenR,
            freeShortU: st.stats.freeShortU, freeShortR: st.stats.freeShortR,
            freeDirectU: st.stats.freeDirectU, freeDirectR: st.stats.freeDirectR,
            freeBlockedU: st.stats.freeBlockedU, freeBlockedR: st.stats.freeBlockedR,
            freeGoalsU: st.stats.freeGoalsU, freeGoalsR: st.stats.freeGoalsR,
            injuriesU: st.stats.injuriesU, injuriesR: st.stats.injuriesR,
            injurySubsR: rivalInjurySubs, maxInjurySubsR: maxRivalSubs,
          },
          trace: st.trace.slice(-12),
        };
      };
      return st;
    })() : null;

    const frame = ts => {
      if (dead) return;
      if (!host.isConnected) { ctl.stop(); return; }
      const dt = last ? Math.min(200, ts - last) : 0;
      last = ts;
      const dmin = (paused || halftime) ? 0 : dt / (TICK / speed);    // minutos de partido transcurridos
      if (dmin > 0) {
        /* El descanso es una frontera exacta: un frame grande no la cruza
           unas décimas para luego retroceder el reloj (eso dejaría efectos
           nacidos en el futuro). Se avanza hasta el 45' y ahí se detiene. */
        let nmin = min + dmin;
        if (!halfDone && min < 45 && nmin > 45) nmin = 45;
        min = Math.min(90, nmin);
        if (!arc) { wpT -= dmin; if (wpT <= 0) { nextWp(); wpT = 0.8 + rnd() * 0.9; } }
        emitDue();
        if (opts.onMinute) opts.onMinute(Math.floor(min));
        if (tlFill) tlFill.style.width = (min / 90 * 100) + '%';
      }
      /* PI-2: en el interactivo el balón y los protagonistas los mueve
         la capa arcade (congelada en pausa, igual que el reloj). */
      if (arc && !paused && !finished && !halftime) arc.step(dt / 1000);
      if (halfPending && arc && !arc.penalty && !(arc.foul && arc.foul.penalty) && !arc.pendingTackle) showHalftime();
      /* Posesión viva: el equipo con balón empuja unos metros. */
      const ph = phaseAt(phases, min);
      ['h', 'a'].forEach(s => {
        const target = ph.side === s ? 1 : 0;
        sideShift[s] = lerp(sideShift[s], target, clamp(dt / 600, 0, 1));
      });
      /* V3: vida de la jugada recreada — abortar si el motor retractó
         el suceso (cambio en pausa) o arrancar la próxima firmada que
         entra en la ventana. */
      /* PI-2: en el interactivo no hay recreación guionizada — el balón
         lo gobierna la posesión real, no la secuencia del suceso. */
      if (!arc) {
        if (play && !playAlive()) endPlay(false);
        scanPlay();
      }
      /* Balón: en jugada recreada sigue la secuencia guionizada; en el
         interactivo lo mueve la capa arcade (posesión/vuelo); si no,
         hacia el punto de mira. */
      if (play && play.ball) {
        const bp = interpPts(play.ball, min);
        ball.x = bp.x; ball.y = bp.y;
      } else if (!arc) {
        const bdx = wp.x - ball.x, bdy = wp.y - ball.y;
        const bdist = Math.hypot(bdx, bdy);
        const bstep = 30 * dmin;                             // la pausa congela también el balón
        if (bdist > 0.01) { const k = Math.min(1, bstep / bdist); ball.x += bdx * k; ball.y += bdy * k; }
      }
      ballEl.setAttribute('cx', ball.x.toFixed(2));
      ballEl.setAttribute('cy', ball.y.toFixed(2));
      /* Puntos: vaivén lento + empuje de la posesión + acercamiento al
         portador (los dos más cercanos del lado con balón). */
      let carrier = null, carrierD = 9;
      dots.forEach(d => {
        const amp = anim ? 1 : 0;
        const push = sideShift[d.side] * d.m * (d.line === 'POR' ? 1 : d.line === 'DEF' ? 4 : d.line === 'MED' ? 8 : 11);
        /* V3: el punto recorre periódicamente el vector de su flecha
           dibujada (vaivén largo derivado de min — la pausa lo congela). */
        let ox = 0, oy = 0;
        if (d.vec) {
          const ph = (min * (0.11 + d.rp * 0.06) + d.rp) % 1;
          const tri = ph < 0.5 ? ph * 2 : (1 - ph) * 2;
          ox = d.vec.x * tri * 0.85; oy = d.vec.y * tri * 0.85;
        }
        let tx = (d.side === 'h' ? d.bx : FW - d.bx) + push + amp * d.w1 * Math.cos(min * d.f1 + d.p1) + ox;
        let ty = d.by + amp * d.w2 * Math.sin(min * d.f2 + d.p2) + oy;
        const mv = play && play.moves.get(d);
        /* El empuje de bloque de la jugada de estructura. */
        if (play && play.surge && !mv && d.line !== 'POR' && d.side === (play.ev.side || userSide)) tx += play.surge;
        if (mv) { const sp = interpPts(mv, min); tx = sp.x; ty = sp.y; }
        /* PI-2: los puntos que la capa arcade tiene bajo control (el
           controlado, portadores, presión, porteros) ya se movieron en
           su paso — el vaivén ambiente no les manda. */
        if (arc && d.arcLock) {
          d.el.setAttribute('transform', `translate(${d.x.toFixed(2)} ${d.y.toFixed(2)})`);
          return;
        }
        const sm = clamp(dt / (mv ? 120 : 240), 0, 1);       // la jugada pide carrera
        d.x = lerp(d.x, tx, sm);
        d.y = lerp(d.y, ty, sm);
        const distBall = d.side === ph.side ? Math.hypot(d.x - ball.x, d.y - ball.y) : 99;
        if (distBall < carrierD) { carrierD = distBall; carrier = d; }
        d.el.setAttribute('transform', `translate(${d.x.toFixed(2)} ${d.y.toFixed(2)})`);
      });
      if (play && play.actor) {                              // camino real del protagonista
        if (play.lastXY) play.moved += Math.hypot(play.actor.x - play.lastXY.x, play.actor.y - play.lastXY.y);
        play.lastXY = { x: play.actor.x, y: play.actor.y };
      }
      if (carrier && !arc) {                                 // el portador se pega al balón
        carrier.x = lerp(carrier.x, ball.x, 0.5);
        carrier.y = lerp(carrier.y, ball.y, 0.5);
        carrier.el.setAttribute('transform', `translate(${carrier.x.toFixed(2)} ${carrier.y.toFixed(2)})`);
      }
      /* PV-21: la placa del portador (estilo «9 Ouedec» del 3D de PCF5)
         sigue al jugador activo — en el interactivo es el controlado,
         en el visionado el hombre del lado en posesión más cerca del
         balón. */
      const tagDot = arc ? arc.ctl : carrier;
      if (tagDot && tagDot !== lastTag) {
        lastTag = tagDot;
        if (opts.onCarrier) opts.onCarrier({
          name: tagDot.p ? tagDot.p.name : null,
          num: tagDot.p && tagDot.p.num != null ? tagDot.p.num : null,
          qid: tagDot.p && tagDot.p.qid ? tagDot.p.qid : null,
          form: tagDot.p && tagDot.p.form != null ? tagDot.p.form : null,
          side: tagDot.side,
          user: tagDot.side === userSide,
        });
      }
      /* Destellos. */
      for (let i = fxList.length - 1; i >= 0; i--) {
        const f = fxList[i], k = clamp((min - f.born) / f.dur, 0, 1);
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
      resumeHalf() { return resumeHalftime(); },
      setSpeed(k) { speed = clamp(Number(k) || 1, 1, 4); return speed; },
      jumpNext() {
        if (halftime) return 45;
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
        /* V3: si el punto guionizado sale del campo, la jugada recreada
           queda sin protagonista — se aborta (el motor además resorteó
           el resto del partido con liveRetract). */
        if (play && play.moves.has(d)) endPlay(false);
        pidMap.delete(String(outId));
        if (d.hurt) {
          d.hurt = null;
          const hx = d.el && d.el.querySelector('.mviz__hurt');
          if (hx) hx.remove();
        }
        if (arc && typeof arc.onSubDot === 'function') arc.onSubDot(d, outId);
        d.p = inP || { id: null, name: null };
        if (d === lastTag) lastTag = null;   // la placa se repinta con el entrante
        if (inP && inP.id != null) pidMap.set(String(inP.id), d);
        let tt = d.el.querySelector('title');
        if (inP && inP.name) {
          if (!tt) { tt = document.createElementNS('http://www.w3.org/2000/svg', 'title'); d.el.appendChild(tt); }
          tt.textContent = inP.name;
        } else if (tt) tt.remove();
        spawnFx(d.x, d.y, '#4ade80', 1.7, 6, 1.4);
        return true;
      },
      stop() {
        dead = true;
        if (raf) cancelAnimationFrame(raf); raf = 0;
        if (arc) arc.off();
        if (active === ctl) active = null;
      },
      state() {
        return {
          min, speed, paused, finished, tickMs: TICK,
          halftime, halfDone,
          eventsDone: liveFeed ? emitted : idx,
          eventsTotal: liveFeed ? emitted : evs.length,
          nextEventMin: liveFeed
            ? (opts.peek ? opts.peek(min) : null)
            : (idx < evs.length ? evs[idx].min : null),
          /* V3: flechas dibujadas y registro de jugadas recreadas —
             la evidencia verificable del harness. */
          vecs: dots.reduce((n, d) => n + (d.vec ? 1 : 0), 0),
          play: play ? { kind: play.kind, min: play.ev.min, pid: play.ev.pid != null ? play.ev.pid : null } : null,
          plays: playsDone.slice(),
          /* PI-2: observabilidad de la capa arcade para el harness. */
          arcade: arc ? arc.state() : null,
          /* PV-21: posesión real del tramo (% del usuario, null al inicio) */
          poss: possState(),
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
