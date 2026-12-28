/* =========================================================================
   PC FÚTBOL 7 · REMAKE — MAPA DEL MUNDO (componente compartido)
   Lo usan "Elige tu equipo" y la Base de datos.

     const map = PCF.worldmap.create(contenedor, { onPick(code), onHover(code|null) });
     map.setLit({ ES: { title: 'España', sub: 'Primera · Segunda', n: 2 }, ... });  // países con datos
     map.setSelected('ES');   map.setRegion('europa', instantaneo);
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.worldmap = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function create(host, opts = {}) {
    const M = PCF.MAP;
    let lit = {}, selected = '', region = 'mundo';
    let view = [0, 0, M.w, M.h], raf = 0, hovered = '';
    host.classList.add('wm');
    host.innerHTML = `
      <svg class="wm__svg" viewBox="0 0 ${M.w} ${M.h}" role="group" aria-label="${esc(opts.label || 'Mapa del mundo')}">
        <defs>
          <filter id="wm-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3.2"/></filter>
          <linearGradient id="wm-lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b9bff"/><stop offset="1" stop-color="#1e55c7"/></linearGradient>
          <linearGradient id="wm-sel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd36a"/><stop offset="1" stop-color="#f08a0c"/></linearGradient>
          <linearGradient id="wm-land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16316f"/><stop offset="1" stop-color="#0c1f4d"/></linearGradient>
        </defs>
        <g class="wm__land"></g>
        <g class="wm__glow" filter="url(#wm-glow)"></g>
        <g class="wm__countries"></g>
        <g class="wm__pins"></g>
      </svg>
      <div class="wm__tip" role="status"></div>`;
    const svg = host.querySelector('.wm__svg'), land = svg.querySelector('.wm__land'), glow = svg.querySelector('.wm__glow');
    const countries = svg.querySelector('.wm__countries'), pinsG = svg.querySelector('.wm__pins'), tip = host.querySelector('.wm__tip');
    const byCode = new Map(), pins = new Map(), info = new Map();

    const mk = (tag, attrs) => { const el = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(k => el.setAttribute(k, attrs[k])); return el; };
    M.countries.forEach(c => {
      if (!c.id) { land.appendChild(mk('path', { d: c.d, class: 'wm-land' })); return; }
      const p = mk('path', { d: c.d, class: 'wm-c', 'data-c': c.id });
      countries.appendChild(p);
      if (!byCode.has(c.id)) byCode.set(c.id, []);
      byCode.get(c.id).push(p);
      info.set(c.id, c);
    });

    /* Tamaño constante en pantalla de pins y rótulos, sea cual sea el zoom. */
    const scaleK = () => { const w = svg.clientWidth || 1000; svg.style.setProperty('--k', (view[2] / w).toFixed(4)); };

    /* Ajusta la caja pedida a la proporción del contenedor para llenarlo sin franjas. */
    const fit = box => {
      const w = host.clientWidth || 1000, h = host.clientHeight || 520, a = w / h;
      let [x, y, bw, bh] = box;
      if (bw / bh < a) { const nw = bh * a; x -= (nw - bw) / 2; bw = nw; } else { const nh = bw / a; y -= (nh - bh) / 2; bh = nh; }
      return [x, y, bw, bh];
    };
    const apply = v => { view = v; svg.setAttribute('viewBox', v.map(n => +n.toFixed(2)).join(' ')); scaleK(); };

    function setRegion(key, instant) {
      region = key;
      host.classList.toggle('wm--zoom', key !== 'mundo');
      const target = fit(M.regions[key] || M.regions.mundo);
      cancelAnimationFrame(raf);
      const from = view.slice();
      const motion = !(window.PCF && PCF.SET && PCF.SET.get && !PCF.SET.get('transitions'));
      if (instant || !motion) { apply(target); return; }
      const t0 = performance.now(), dur = 700, ease = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
      const step = now => { const p = Math.min(1, (now - t0) / dur), e = ease(p); apply(from.map((a, i) => a + (target[i] - a) * e)); if (p < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }

    function paint() {
      glow.innerHTML = '';
      pinsG.innerHTML = '';
      pins.clear();
      byCode.forEach((els, code) => {
        const on = !!lit[code], sel = code === selected;
        els.forEach(p => {
          p.classList.toggle('has', on);
          p.classList.toggle('on', sel);
          if (on) { p.setAttribute('tabindex', '0'); p.setAttribute('role', 'button'); p.setAttribute('aria-label', (lit[code].title || info.get(code).n)); }
          else { p.removeAttribute('tabindex'); p.removeAttribute('role'); p.removeAttribute('aria-label'); }
          if (on) glow.appendChild(mk('path', { d: p.getAttribute('d'), class: 'wm-glow' + (sel ? ' on' : '') }));
        });
      });
      Object.keys(lit).forEach(code => {
        const c = info.get(code);
        if (!c || !c.c) return;
        const g = mk('g', { class: 'wm-pin' + (code === selected ? ' on' : ''), transform: `translate(${c.c[0]} ${c.c[1]})`, 'data-c': code });
        g.innerHTML = `<g class="wm-pin__in"><circle class="wm-pin__pulse" r="5"/><circle class="wm-pin__dot" r="3.4"/>${lit[code].n ? `<text class="wm-pin__n" y="1.2">${esc(lit[code].n)}</text>` : ''}<text class="wm-pin__lbl" x="8" y="3">${esc(lit[code].title || c.n)}</text></g>`;
        pinsG.appendChild(g); pins.set(code, g);
      });
      // El país elegido se pinta encima para que su borde no quede tapado.
      (byCode.get(selected) || []).forEach(p => countries.appendChild(p));
      if (pins.get(selected)) pinsG.appendChild(pins.get(selected));
    }

    /* ----- interacción ----- */
    const codeAt = e => { const n = e.target.closest && e.target.closest('[data-c]'); return n ? n.dataset.c : ''; };
    const showTip = (code, e) => {
      if (!code) { tip.classList.remove('is-on'); return; }
      const l = lit[code], c = info.get(code);
      const noneTxt = typeof opts.none === 'function' ? opts.none() : (opts.none || 'Sin datos');
      tip.innerHTML = `<b>${esc(l ? (l.title || c.n) : c.n)}</b><span>${esc(l ? (l.sub || '') : noneTxt)}</span>`;
      tip.classList.toggle('is-off', !l);
      tip.classList.add('is-on');
      const r = host.getBoundingClientRect();
      const x = Math.min(Math.max(e.clientX - r.left + 16, 8), r.width - tip.offsetWidth - 8);
      const y = Math.min(Math.max(e.clientY - r.top + 18, 8), r.height - tip.offsetHeight - 8);
      tip.style.transform = `translate(${x}px, ${y}px)`;
    };
    svg.addEventListener('pointermove', e => {
      const code = codeAt(e);
      if (code !== hovered) {
        hovered = code;
        byCode.forEach((els, k) => els.forEach(p => p.classList.toggle('hov', k === code && !!lit[k])));
        pins.forEach((g, k) => g.classList.toggle('hov', k === code));
        opts.onHover && opts.onHover(code || null);
      }
      showTip(code, e);
    });
    svg.addEventListener('pointerleave', () => {
      hovered = '';
      tip.classList.remove('is-on');
      byCode.forEach(els => els.forEach(p => p.classList.remove('hov')));
      pins.forEach(g => g.classList.remove('hov'));
      opts.onHover && opts.onHover(null);
    });
    svg.addEventListener('click', e => { const code = codeAt(e); if (code) opts.onPick && opts.onPick(code, !!lit[code]); });
    svg.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const code = codeAt(e); if (!code) return;
      e.preventDefault(); opts.onPick && opts.onPick(code, !!lit[code]);
    });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { if (host.clientWidth) { cancelAnimationFrame(raf); apply(fit(M.regions[region] || M.regions.mundo)); } }) : null;
    if (ro) ro.observe(host);

    apply(fit(M.regions.mundo));
    return {
      setLit: o => { lit = o || {}; paint(); },
      setSelected: c => { selected = c || ''; paint(); },
      setRegion,
      get region() { return region; }
    };
  }

  return { create };
})();
