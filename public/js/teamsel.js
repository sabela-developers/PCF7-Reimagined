/* =========================================================================
   PC FÚTBOL 7 · REMAKE — ELIGE TU EQUIPO
   Mapa del mundo (países con liga iluminados según la temporada), franja de
   temporadas, división y escudo del club. Los datos salen de PCF.world.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.teamsel = (() => {
  let api = null, root = null, visible = false;
  const st = { season: '', country: '', tier: 1, team: '', name: '', region: 'mundo' };
  let paths = new Map(); // código de país -> <path>[]
  let zoomRaf = 0, view = [0, 0, 1000, 520];

  const W = () => PCF.world;
  const MAP = () => PCF.MAP;
  const REGION_LABEL = { mundo: 'Mundo', europa: 'Europa', america_norte: 'América N.', america_sur: 'América S.', africa: 'África', asia: 'Asia', oceania: 'Oceanía' };
  const nameOf = code => { const c = MAP().countries.find(x => x.id === code); return c ? c.n : code; };
  const regionOf = code => { const c = MAP().countries.find(x => x.id === code); return c ? c.r : 'mundo'; };
  const shortSeason = s => { const m = String(s).match(/^(\d{4})\D+(\d{2,4})$/); return m ? m[1].slice(2) + '/' + m[2].slice(-2) : s; };

  /* ---------- estado ---------- */
  const leagueNow = () => W().find(st.season, st.country, st.tier);
  const teamNow = () => { const lg = leagueNow(); return lg && lg.teams.find(t => t.id === st.team); };

  function init() {
    const seasons = W().seasons();
    const saved = W().saved() || W().current();
    st.name = (saved && saved.name) || W().defaultName();
    st.season = seasons.includes(saved.season) ? saved.season : (seasons[seasons.length - 1] || '');
    st.country = ''; st.tier = 1; st.team = ''; st.region = 'mundo';
    if (W().find(st.season, saved.country, saved.tier)) {
      st.country = saved.country; st.tier = Number(saved.tier);
      if (leagueNow().teams.some(t => t.id === saved.team)) st.team = saved.team;
      st.region = regionOf(st.country);
    }
  }

  function setSeason(s) {
    if (s === st.season) return;
    st.season = s;
    const ctry = W().countries(s);
    if (st.country && !ctry[st.country]) { st.country = ''; st.team = ''; st.tier = 1; }
    else if (st.country) {
      if (!W().find(s, st.country, st.tier)) st.tier = ctry[st.country][0].tier;
      const lg = leagueNow();
      if (!lg.teams.some(t => t.id === st.team)) st.team = '';
    }
  }

  function pickCountry(code) {
    const lgs = W().countries(st.season)[code];
    if (!lgs) return false;
    st.country = code;
    st.tier = lgs[0].tier;
    st.team = '';
    return true;
  }

  /* ---------- plantilla ---------- */
  function build() {
    const { t, esc } = api;
    root.innerHTML = `
      <div class="lp ps ts">
        <div class="lp__photo" aria-hidden="true"></div>
        <header class="ps__head" style="--i:0"><h1>${esc(t('Elige tu equipo'))}</h1></header>
        <div class="ts__main">
          <section class="ts__mappanel" style="--i:1">
            <div class="ts__regions" role="tablist" aria-label="${esc(t('Región'))}"></div>
            <div class="ts__map">
              <svg class="ts__svg" viewBox="${view.join(' ')}" role="group" aria-label="${esc(t('Mapa del mundo'))}"></svg>
              <p class="ts__hint" aria-live="polite"></p>
            </div>
            <div class="ts__years"></div>
          </section>
          <aside class="ts__side" style="--i:2"></aside>
        </div>
        <footer class="ts__foot" style="--i:4"></footer>
      </div>`;
    buildMap();
    renderDyn();
  }

  function buildMap() {
    const svg = root.querySelector('.ts__svg');
    paths = new Map();
    svg.innerHTML = '<g>' + MAP().countries.map(c => c.id
      ? `<path class="ts-c" data-c="${c.id}" d="${c.d}" tabindex="-1"/>`
      : `<path class="ts-land" d="${c.d}"/>`).join('') + '</g>';
    svg.querySelectorAll('[data-c]').forEach(p => {
      const k = p.dataset.c;
      if (!paths.has(k)) paths.set(k, []);
      paths.get(k).push(p);
    });
    paintMap();
  }

  function paintMap() {
    const has = W().countries(st.season);
    paths.forEach((els, code) => {
      const on = !!has[code], sel = code === st.country;
      els.forEach(p => {
        p.classList.toggle('has', on);
        p.classList.toggle('on', sel);
        if (on) { p.setAttribute('tabindex', '0'); p.setAttribute('role', 'button'); p.setAttribute('aria-label', nameOf(code)); }
        else { p.removeAttribute('tabindex'); p.removeAttribute('role'); p.removeAttribute('aria-label'); }
      });
    });
    // Los países seleccionados se dibujan encima para que su borde no quede tapado.
    const g = root.querySelector('.ts__svg g');
    (paths.get(st.country) || []).forEach(p => g.appendChild(p));
  }

  function renderDyn() {
    if (!root) return;
    const { t, esc, G } = api;
    const ctry = W().countries(st.season);
    const seasons = W().seasons();

    // regiones
    root.querySelector('.ts__regions').innerHTML = Object.keys(REGION_LABEL).map(k =>
      `<button class="ts-reg${st.region === k ? ' is-on' : ''}" data-ts="region:${k}" role="tab" aria-selected="${st.region === k}">${esc(t(REGION_LABEL[k]))}</button>`).join('');

    // temporadas
    const i = seasons.indexOf(st.season);
    const decades = {};
    seasons.forEach(s => {
      const yr = parseInt(s, 10);
      const dec = Math.floor(yr / 10) * 10;
      (decades[dec] = decades[dec] || []).push(s);
    });
    root.querySelector('.ts__years').innerHTML = `
      <span class="ts__years-label">${esc(t('Temporada'))}</span>
      <button class="ts-yr-nav" data-ts="yprev" aria-label="${esc(t('Anterior'))}"${i <= 0 ? ' disabled' : ''}>‹</button>
      <button class="ts-yr-main${st.panel ? ' is-open' : ''}" data-ts="ypanel" aria-expanded="${!!st.panel}" aria-haspopup="true">
        <b>${esc(st.season)}</b><span class="ts-yr-main__carat">▾</span>
      </button>
      <button class="ts-yr-nav" data-ts="ynext" aria-label="${esc(t('Siguiente'))}"${i >= seasons.length - 1 ? ' disabled' : ''}>›</button>
      <div class="ts-yr-panel${st.panel ? ' is-open' : ''}" role="radiogroup" aria-label="${esc(t('Temporada'))}">
        ${Object.keys(decades).sort().map(dec => `
          <div class="ts-yr-dec">
            <span class="ts-yr-dec__label">${esc(String(dec))}s</span>
            <div class="ts-yr-dec__grid">${decades[dec].map(s => {
              const n = Object.keys(W().countries(s)).length;
              return `<button class="ts-yr${s === st.season ? ' is-on' : ''}" data-ts="year:${s}" role="radio" aria-checked="${s === st.season}" title="${esc(s)} · ${n} ${esc(t('países'))}">
                <b>${esc(shortSeason(s))}</b><small>${n}</small>
              </button>`;
            }).join('')}</div>
          </div>`).join('')}
      </div>`;

    // panel lateral
    const side = root.querySelector('.ts__side');
    const lgs = ctry[st.country];
    if (!lgs) {
      const codes = Object.keys(ctry).sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'es'));
      side.innerHTML = `
        <div class="ts-empty">
          <h2>${esc(t('Elige un país'))}</h2>
          <p>${esc(t('Pulsa un país iluminado del mapa o elígelo aquí. Los países y los equipos cambian según la temporada.'))}</p>
          <div class="ts-chips">${codes.map(c => `<button class="ts-chip" data-ts="country:${c}">${esc(nameOf(c))}<small>${ctry[c].length}</small></button>`).join('') || `<span class="ts-none">${esc(t('No hay ligas para esta temporada.'))}</span>`}</div>
        </div>`;
    } else {
      const lg = leagueNow();
      side.innerHTML = `
        <div class="ts-country">
          <h2>${esc(nameOf(st.country))}</h2>
          <button class="ts-clear" data-ts="clear" aria-label="${esc(t('Cambiar de país'))}">${esc(t('Cambiar'))}</button>
        </div>
        <div class="ts-divs">${lgs.map(l => `
          <button class="ts-div${l.tier === st.tier ? ' is-on' : ''}" data-ts="tier:${l.tier}" role="radio" aria-checked="${l.tier === st.tier}">
            <span class="ts-div__tier">${l.tier}</span><span class="ts-div__name">${esc(l.name)}</span><small>${l.teams.length}</small>
          </button>`).join('')}</div>
        <div class="ts-clubs" role="radiogroup" aria-label="${esc(t('Equipos'))}">${lg.teams.map(tm => `
          <button class="ts-club${tm.id === st.team ? ' is-on' : ''}" data-ts="club:${esc(tm.id)}" role="radio" aria-checked="${tm.id === st.team}" title="${esc(tm.name)}">
            <span class="ts-club__crest">${G.crest(tm)}</span><span class="ts-club__name">${esc(tm.name)}</span>
          </button>`).join('')}</div>`;
    }

    // pie
    const tm = teamNow();
    const pips = tm ? Math.max(1, Math.min(5, Math.round((tm.strength - 40) / 10))) : 0;
    root.querySelector('.ts__foot').innerHTML = `
      <label class="ts-name"><span>${esc(t('Mánager'))}</span><input id="ts-name" type="text" maxlength="24" value="${esc(st.name)}" autocomplete="off" spellcheck="false"></label>
      <div class="ts-sum${tm ? ' is-on' : ''}">${tm ? `
        <span class="ts-sum__crest">${G.crest(tm)}</span>
        <span class="ts-sum__txt"><b>${esc(tm.name)}</b><small>${esc([tm.stadium, leagueNow().name + ' · ' + st.season].filter(Boolean).join(' · '))}</small></span>
        <span class="ts-sum__pips" title="${esc(t('Nivel del equipo'))}">${Array.from({ length: 5 }, (_, k) => `<i${k < pips ? ' class="on"' : ''}></i>`).join('')}</span>`
        : `<span class="ts-sum__none">${esc(t(st.country ? 'Elige un equipo' : 'Elige un país y un equipo'))}</span>`}
      </div>
      <div class="ps__buttons">
        <button class="ps-btn ps-btn--back" data-ts="back">${esc(t('Volver'))}</button>
        <button class="ps-btn ps-btn--go" data-ts="go"${tm ? '' : ' disabled'}>${esc(t('SEGUIR'))}</button>
      </div>`;
  }

  /* ---------- zoom del mapa ---------- */
  function setRegion(key, instant) {
    st.region = key;
    const target = MAP().regions[key] || MAP().regions.mundo;
    const svg = root.querySelector('.ts__svg');
    cancelAnimationFrame(zoomRaf);
    const from = view.slice();
    const apply = v => { view = v; svg.setAttribute('viewBox', v.map(n => +n.toFixed(2)).join(' ')); };
    if (instant || !api.SET.get('transitions')) { apply(target.slice()); return; }
    const t0 = performance.now(), dur = 650;
    const ease = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const step = now => {
      const p = Math.min(1, (now - t0) / dur), e = ease(p);
      apply(from.map((a, i) => a + (target[i] - a) * e));
      if (p < 1) zoomRaf = requestAnimationFrame(step);
    };
    zoomRaf = requestAnimationFrame(step);
  }

  /* ---------- acciones ---------- */
  function go() {
    const tm = teamNow();
    if (!tm) return;
    api.Sound.click();
    st.name = (st.name || '').trim() || W().defaultName();
    const ok = W().start({ season: st.season, country: st.country, tier: st.tier, team: st.team, name: st.name });
    if (!ok) return; // la página se recarga con la nueva liga
    PCF.launcher.hide(true);
    hide();
  }

  function act(cmd) {
    const i = cmd.indexOf(':');
    const k = i < 0 ? cmd : cmd.slice(0, i), v = i < 0 ? '' : cmd.slice(i + 1);
    const S = api.Sound;
    const seasons = W().seasons();
    if (k === 'region') { S.click(); setRegion(v); renderDyn(); return; }
    if (k === 'year') { S.click(); st.panel = false; setSeason(v); paintMap(); renderDyn(); return; }
    if (k === 'ypanel') { st.panel = !st.panel; renderDyn(); return; }
    if (k === 'yprev' || k === 'ynext') {
      const j = seasons.indexOf(st.season) + (k === 'ynext' ? 1 : -1);
      if (seasons[j]) { S.click(); setSeason(seasons[j]); paintMap(); renderDyn(); }
      return;
    }
    if (k === 'country') { if (pickCountry(v)) { S.click(); paintMap(); setRegion(regionOf(v)); renderDyn(); } return; }
    if (k === 'clear') { S.click(); st.country = ''; st.team = ''; paintMap(); setRegion('mundo'); renderDyn(); return; }
    if (k === 'tier') { S.click(); st.tier = Number(v); const lg = leagueNow(); if (!lg.teams.some(t => t.id === st.team)) st.team = ''; renderDyn(); return; }
    if (k === 'club') { S.click(); st.team = v; renderDyn(); return; }
    if (k === 'back') { S.click(); hide(); PCF.setup.show(); return; }
    if (k === 'go') { go(); }
  }

  function animate(kind, done) {
    if (!api.SET.get('transitions')) { done && done(); return; }
    root.classList.remove('is-entering', 'is-leaving');
    void root.offsetWidth;
    root.classList.add(kind);
    api.Sound.swoosh();
    let fin = false;
    const finish = () => { if (fin) return; fin = true; root.classList.remove(kind); done && done(); };
    root.addEventListener('animationend', function h(e) { if (e.target !== root) return; root.removeEventListener('animationend', h); finish(); });
    setTimeout(finish, api.transitionMs() + 250);
  }

  function show() {
    visible = true;
    root.hidden = false;
    const begin = () => {
      if (!visible) return;
      init();
      view = (MAP().regions[st.region] || MAP().regions.mundo).slice();
      build();
      root.scrollTop = 0;
      animate('is-entering');
    };
    if (window.PCF_EXTERNAL_DATA && window.PCF.packboot) {
      // El registro de ligas llega por red: pantalla de espera mientras carga.
      root.innerHTML = '<div class="lp ps ts"><div class="ts-loading"><span class="pb-busy__ball"></span><span>Cargando ligas…</span></div></div>';
      PCF.packboot.loadWorld().then(begin);
    } else begin();
  }
  function hide() {
    visible = false;
    animate('is-leaving', () => { root.hidden = true; });
  }

  function mount(a) {
    api = a;
    root = document.createElement('section');
    root.className = 'launcher setup teamsel';
    root.id = 'teamsel';
    root.hidden = true;
    document.body.insertBefore(root, document.getElementById('modal'));

    root.addEventListener('click', e => {
      const b = e.target.closest('[data-ts]');
      if (b && !b.disabled) { act(b.dataset.ts); return; }
      const p = e.target.closest('[data-c]');
      if (p) {
        if (W().countries(st.season)[p.dataset.c]) act('country:' + p.dataset.c);
        else { setHint(nameOf(p.dataset.c) + ' · ' + api.t('sin ligas en {s}', { s: st.season })); api.Sound.click(); }
      }
    });
    root.addEventListener('keydown', e => {
      const p = e.target.closest && e.target.closest('[data-c]');
      if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); p.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
    });
    root.addEventListener('input', e => { if (e.target.id === 'ts-name') st.name = e.target.value; });
    root.addEventListener('mouseover', e => {
      const p = e.target.closest && e.target.closest('[data-c]');
      if (!p) { setHint(''); return; }
      const lgs = W().countries(st.season)[p.dataset.c];
      setHint(lgs ? `${nameOf(p.dataset.c)} · ${lgs.map(l => l.name).join(' / ')}` : `${nameOf(p.dataset.c)} · ${api.t('sin ligas en {s}', { s: st.season })}`);
    });
    root.addEventListener('mouseleave', () => setHint(''));
    document.addEventListener('keydown', e => {
      if (!visible || !document.getElementById('modal').hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); act('back'); return; }
      if (e.target.tagName === 'INPUT') { if (e.key === 'Enter') { e.preventDefault(); act('go'); } return; }
      if (e.key === 'ArrowLeft') act('yprev');
      if (e.key === 'ArrowRight') act('ynext');
    });
  }

  function setHint(txt) {
    const h = root && root.querySelector('.ts__hint');
    if (h) { h.textContent = txt; h.classList.toggle('is-on', !!txt); }
  }

  return { mount, show, hide, get visible() { return visible; } };
})();
