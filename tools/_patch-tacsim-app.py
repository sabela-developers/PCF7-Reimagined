# Parche quirurgico de app.js para la simulacion 2D de jugada (tacsim).
import io

p = 'public/js/app.js'
src = io.open(p, encoding='utf-8').read()

# ---------- 1) panel de la pestania simulacion ----------
old = """      body = `<h4>${t('Simulación de jugada')}</h4>
        <p class="note">${t('El segundo mueve la jugada completa: salida en ataque, recomposición y repliegue. Las carreras personalizadas de las pestañas anteriores son las que se ven aquí.')}</p>
        <div class="adv-timeline"><span>${t('Base')}</span><i></i><span>${t('Ataque')}</span><i></i><span>${t('Recomposición')}</span><i></i><span>${t('Defensa::fase')}</span></div>
        <button class="btn" data-action="adv-restart">${t('Reiniciar la jugada')}</button>
        <div class="adv-btnrow"><button class="btn btn--ghost" data-action="adv-reset">${t('Restablecer táctica avanzada')}</button></div>`;
"""
new = """      const meta = simMeta();
      body = `<h4>${t('Simulación de jugada')}</h4>
        <div class="tsim__board">
          <div class="tsim__matchrow">
            <span class="tsim__side">${esc((meta.me.short || meta.me.name || '').toUpperCase())}</span>
            <b class="tsim__score" data-tsim-score>0 - 0</b>
            <span class="tsim__side tsim__side--away">${esc((meta.opp.short || '').toUpperCase())}</span>
            <span class="tsim__clock" data-tsim-clock>00'</span>
          </div>
          <div class="tsim__stats">
            <span class="tsim__stat">${t('Posesión')} <b data-tsim-poss-h>50%</b>·<b data-tsim-poss-a>50%</b></span>
            <span class="tsim__possbar"><i data-tsim-poss-bar style="width:50%"></i></span>
            <span class="tsim__stat">${t('Tiros')} <b data-tsim-shots-h>0</b>·<b data-tsim-shots-a>0</b></span>
          </div>
          <div class="tsim__controls">
            <button class="btn tsim__playbtn" data-action="tsim-play" data-tsim-play>${t('Pausa')}</button>
            <div class="seg tsim__speeds">${[1, 2, 4].map(n => `<button class="${n === 1 ? 'is-on' : ''}" data-action="tsim-speed" data-arg="${n}" data-tsim-speed="${n}">×${n}</button>`).join('')}</div>
            <button class="btn" data-action="tsim-restart">${t('Reiniciar la jugada')}</button>
          </div>
        </div>
        <p class="note">${t('Laboratorio de pizarra: tus once ejecutan el dibujo (flechas, presión y marcajes) contra tu próximo rival real. No es una predicción del partido: es tu táctica en movimiento.')}</p>
        <div class="tsim__log" data-tsim-log></div>
        <div class="adv-btnrow"><button class="btn btn--ghost" data-action="adv-reset">${t('Restablecer táctica avanzada')}</button></div>`;
"""
assert old in src, 'panel sim no encontrado'
src = src.replace(old, new)

# ---------- 2) advancedTacticsHtml: canvas en vez de slots CSS ----------
old = """    const ghosts = mode === 'general' ? advGhostSlots(slots, av) : '';
    const simCss = mode === 'simulation' ? advSimulationKeyframes(slots, av) : '';
    return `<div class="adv">
      <div class="adv__tabs">${ADV_TABS.map(([k, n]) => `<button class="${advTab === k ? 'is-on' : ''}" data-action="adv-tab" data-arg="${k}">${t(n)}</button>`).join('')}</div>
      <div class="adv__main">
        <div class="adv__pitchwrap">
          <div class="pitch adv__pitch adv__pitch--${mode}" data-adv-pitch="${mode}">
            ${G.pitchLines()}${simCss}${advArrowSvg(slots, mode, av)}${ghosts}${advSlotsHtml(s, slots, mode, av)}${ball}
          </div>
          <div class="adv__legend">
            <span><i class="adv-leg adv-leg--arrow"></i>${t('movimiento ordenado')}</span>
            <span><i class="adv-leg adv-leg--ghost"></i>${t('silueta general')}</span>
            <span><i class="adv-leg adv-leg--ball"></i>${t('balón de prueba')}</span>
          </div>
        </div>
        ${advPanelHtml(s, slots)}
      </div>
    </div>`;
  }"""
new = """    const ghosts = mode === 'general' ? advGhostSlots(slots, av) : '';
    const isSim = mode === 'simulation';
    /* Simulación de jugada: canvas 2D en tiempo real (tacsim.js). El resto
       de pestañas sigue con el campo DOM/SVG de edición de siempre. */
    const pitchInner = isSim
      ? '<canvas class="tsim__canvas" data-tsim-canvas></canvas>'
      : `${G.pitchLines()}${advArrowSvg(slots, mode, av)}${ghosts}${advSlotsHtml(s, slots, mode, av)}${ball}`;
    const legend = isSim
      ? `<div class="adv__legend"><span class="tsim__badge" data-tsim-badge>${t('Con balón: despliegue y flechas')}</span></div>`
      : `<div class="adv__legend">
            <span><i class="adv-leg adv-leg--arrow"></i>${t('movimiento ordenado')}</span>
            <span><i class="adv-leg adv-leg--ghost"></i>${t('silueta general')}</span>
            <span><i class="adv-leg adv-leg--ball"></i>${t('balón de prueba')}</span>
          </div>`;
    return `<div class="adv"${isSim ? ' data-tsim' : ''}>
      <div class="adv__tabs">${ADV_TABS.map(([k, n]) => `<button class="${advTab === k ? 'is-on' : ''}" data-action="adv-tab" data-arg="${k}">${t(n)}</button>`).join('')}</div>
      <div class="adv__main">
        <div class="adv__pitchwrap">
          <div class="pitch adv__pitch adv__pitch--${mode}" data-adv-pitch="${mode}">
            ${pitchInner}
          </div>
          ${legend}
        </div>
        ${advPanelHtml(s, slots)}
      </div>
    </div>`;
  }

  /* ---------- simulador 2D de jugada: construcción de participantes ----------
     El once es el del míster con sus posiciones del sistema; el rival es el
     próximo oponente real del calendario con la plantilla que el pack conoce
     (espejo de un 4-4-2 estándar atacando hacia abajo). Si el calendario se
     acabó, ejerce de sparring el mejor rival de la liga. */
  function simMeta() {
    const s = S();
    let opp = null;
    const fx = L.fixtureAt(Math.min(s.ev, L.EVENTS.length - 1));
    if (fx) {
      const id = fx.h === U ? fx.a : fx.h;
      const tm = L.team(id);
      if (tm) opp = { id, name: tm.name, short: tm.short || tm.name };
    }
    if (!opp) {
      const best = D.teams.filter(t2 => t2.id !== U).sort((a, b) => (b.strength || 0) - (a.strength || 0))[0];
      if (best) opp = { id: best.id, name: best.name, short: best.short || best.name };
    }
    if (!opp) opp = { id: 'sparring', name: t('Selección de la liga'), short: t('Selección de la liga') };
    const me = L.team(U) || { name: '', short: '', colors: ['#1e3a8a', '#f8fafc'] };
    return { opp, me };
  }

  const SIM_MIRRORED_442 = [
    { pos: 'POR', x: 50, y: 10 },
    { pos: 'DEF', x: 14, y: 30 }, { pos: 'DEF', x: 37, y: 25 }, { pos: 'DEF', x: 63, y: 25 }, { pos: 'DEF', x: 86, y: 30 },
    { pos: 'MED', x: 14, y: 55 }, { pos: 'MED', x: 38, y: 50 }, { pos: 'MED', x: 62, y: 50 }, { pos: 'MED', x: 86, y: 55 },
    { pos: 'DEL', x: 36, y: 82 }, { pos: 'DEL', x: 64, y: 82 }
  ];

  function simOppPlayers(oppId) {
    const roster = ((D.leaguePlayers || {})[oppId] || []).slice();
    const str = (L.team(oppId) || {}).strength || 70;
    const out = SIM_MIRRORED_442.map(() => null);
    const used = new Set();
    ['POR', 'DEF', 'MED', 'DEL'].forEach(pos => {
      const cands = roster.filter(pl => pl.pos === pos && !used.has(pl)).sort((a, b) => b.med - a.med);
      SIM_MIRRORED_442.forEach((slot, i) => {
        if (slot.pos !== pos || out[i]) return;
        const c = cands.shift();
        if (c) { used.add(c); out[i] = { num: i + 1, name: c.s, pos, med: c.med, baseX: slot.x, baseY: slot.y }; }
      });
    });
    const rest = roster.filter(pl => !used.has(pl)).sort((a, b) => b.med - a.med);
    SIM_MIRRORED_442.forEach((slot, i) => {
      if (out[i]) return;
      const c = rest.shift();
      /* Sin plantilla conocida el rival sale como chapas numeradas con la
         fuerza media de su equipo: nunca nombres inventados dados de verdad. */
      out[i] = c
        ? { num: i + 1, name: c.s, pos: slot.pos, med: c.med, baseX: slot.x, baseY: slot.y }
        : { num: i + 1, name: null, pos: slot.pos, med: Math.round(str), baseX: slot.x, baseY: slot.y };
    });
    return out;
  }

  function simKitOf(tm, fallback) {
    const c = (tm && tm.colors) || fallback || ['#7f1d1d', '#f8fafc'];
    return { c1: c[0] || '#7f1d1d', c2: c[1] || c[0] || '#f8fafc', pattern: (tm && tm.pattern) || 'solid', ink: '#f8fafc' };
  }

  function simConfig() {
    const s = S();
    const meta = simMeta();
    const slots = D.formations[s.formation] || [];
    const users = slots.map((sl, i) => {
      const pl = L.player(s.xi[i]);
      if (!pl) return null;
      return {
        num: pl.num, name: pl.short, pos: sl.pos, med: pl.med || 70,
        ti: (pl.params && pl.params.TI) || pl.med || 70,
        ve: (pl.params && pl.params.VE) || pl.med || 70,
        baseX: sl.x, baseY: sl.y
      };
    });
    const sig = [s.formation, s.xi.join(','), meta.opp.id].join('|');
    return {
      sig,
      users,
      opp: { ...meta.opp, players: simOppPlayers(meta.opp.id) },
      userShort: meta.me.short || meta.me.name || '',
      kits: { user: simKitOf(meta.me, ['#1e3a8a', '#f8fafc']), opp: simKitOf(L.team(meta.opp.id), ['#7f1d1d', '#f8fafc']) },
      live: () => L.advanced()
    };
  }

  /* El montaje es idempotente: configure() conserva el partido en curso si
     la firma no cambió y mount() solo recolga las referencias al DOM nuevo
     (los refrescos del juego rehacen el innerHTML). */
  function mountTacSim() {
    if (!PCF.tacsim) return;
    const root = document.querySelector('#scr-body [data-tsim]');
    if (!root) return;
    PCF.tacsim.configure(simConfig());
    PCF.tacsim.mount(root);
  }"""
assert old in src, 'advancedTacticsHtml no encontrado'
src = src.replace(old, new)

# ---------- 3) limpieza: keyframes CSS muertos y ramas sim ----------
old = """  function advSimulationKeyframes(slots, av) {
    const frames = slots.map((sl, i) => {
      if (sl.pos === 'POR') return '';
      const ar = advRunOf(av, 'attack', i) || advFallbackRun(sl, 'attack', av);
      const dr = advRunOf(av, 'defense', i) || advFallbackRun(sl, 'defense', av);
      const a = advTargetOf(sl, ar), d = advTargetOf(sl, dr);
      return `@keyframes advsim-${i}{
        0%,12%{left:${sl.x}%;top:${sl.y}%}
        32%,45%{left:${a.x}%;top:${a.y}%}
        60%{left:${sl.x}%;top:${sl.y}%}
        80%,88%{left:${d.x}%;top:${d.y}%}
        100%{left:${sl.x}%;top:${sl.y}%}
      }`;
    }).join('');
    return frames ? `<style>${frames}</style>` : '';
  }

"""
assert old in src, 'advSimulationKeyframes no encontrado'
src = src.replace(old, '')

old = """      } else if (mode === 'simulation') {
        run = advRunOf(av, 'attack', i);
      }"""
assert old in src, 'rama simulation de advArrowSvg no encontrada'
src = src.replace(old, '')

old = """      const sim = mode === 'simulation' && sl.pos !== 'POR';
      const fixed = sl.pos === 'POR';
      return `<button type="button" class="slot adv-slot${fixed ? ' slot--gk adv-slot--fixed' : ''}${i === advSlot ? ' is-selected' : ''}${mode === 'position' ? ` adv-slot--m${mk}` : ''}${sim ? ' adv-slot--sim' : ''}"
          style="left:${sl.x}%;top:${sl.y}%${sim ? `;animation-name:advsim-${i}` : ''}" ${fixed ? `aria-disabled="true" title="${esc(t('El portero mantiene su posición en este modelo'))}"` : `data-action="adv-slot" data-arg="${i}"`}>"""
new = """      const fixed = sl.pos === 'POR';
      return `<button type="button" class="slot adv-slot${fixed ? ' slot--gk adv-slot--fixed' : ''}${i === advSlot ? ' is-selected' : ''}${mode === 'position' ? ` adv-slot--m${mk}` : ''}"
          style="left:${sl.x}%;top:${sl.y}%" ${fixed ? `aria-disabled="true" title="${esc(t('El portero mantiene su posición en este modelo'))}"` : `data-action="adv-slot" data-arg="${i}"`}>"""
assert old in src, 'advSlotsHtml rama sim no encontrada'
src = src.replace(old, new)

# ---------- 4) acciones del simulador (sin refresh: el canvas vive) ----------
old = """    'adv-restart': () => { Sound.click(); refresh(); },
"""
new = """    'adv-restart': () => { Sound.click(); refresh(); },
    'tsim-play': () => {
      Sound.click();
      if (PCF.tacsim) PCF.tacsim.toggle();
    },
    'tsim-speed': (arg) => {
      Sound.click();
      if (PCF.tacsim) PCF.tacsim.setSpeed(Number(arg));
    },
    'tsim-restart': () => {
      Sound.click();
      if (PCF.tacsim) PCF.tacsim.restart();
    },
"""
assert old in src, 'acciones adv-restart no encontradas'
src = src.replace(old, new)

# ---------- 5) montaje tras cada render de pantalla ----------
old = """      $('#scr-title').textContent = cfg.title;
      body.innerHTML = cfg.html;
      body.scrollTop = st;
    }
"""
new = """      $('#scr-title').textContent = cfg.title;
      body.innerHTML = cfg.html;
      body.scrollTop = st;
      mountTacSim();
    }
"""
assert old in src, 'refresh screen no encontrado'
src = src.replace(old, new)

old = """    if (SET.get('transitions')) {
      if (primera) {
        sc.classList.remove('is-entering'); void sc.offsetWidth; sc.classList.add('is-entering');
        Sound.swoosh();
      } else {
        body.classList.remove('is-swap'); void body.offsetWidth; body.classList.add('is-swap');
      }
    }
  }
"""
new = """    if (SET.get('transitions')) {
      if (primera) {
        sc.classList.remove('is-entering'); void sc.offsetWidth; sc.classList.add('is-entering');
        Sound.swoosh();
      } else {
        body.classList.remove('is-swap'); void body.offsetWidth; body.classList.add('is-swap');
      }
    }
    mountTacSim();
  }
"""
assert old in src, 'showScreen final no encontrado'
src = src.replace(old, new)

io.open(p, 'w', encoding='utf-8', newline='\n').write(src)
print('ok app.js')
