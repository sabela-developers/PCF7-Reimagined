/* =========================================================================
   PC FÚTBOL 7 · REMAKE — PANTALLA DE INICIO
   Rejilla de módulos al estilo del menú de arranque de 1998: Historia, Base
   de datos, Seguimiento, Liga Manager… y la fila inferior de utilidades.
   Liga Manager abre el menú de gestión; el resto usa las ventanas del juego.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.launcher = (() => {
  /* ---------------------------------------------------------------------
     ICONOS 3D (viewBox 64×64). Reutilizan los degradados g3-* de icons3d.
  --------------------------------------------------------------------- */
  const shadow = (cx = 32, cy = 58, rx = 22) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="3.2" fill="#000" opacity=".4"/>`;
  const cup = (fill, star) => `
    ${shadow(32, 59, 16)}
    <g filter="url(#g3-sh)">
      <rect x="20" y="50" width="24" height="7" rx="1.5" fill="url(#g3-wood)"/>
      <rect x="22" y="51.5" width="20" height="2" fill="url(#g3-gold)" opacity=".8"/>
      <path d="M26 50 L28 42 L36 42 L38 50 Z" fill="url(#${fill})"/>
      <rect x="29.5" y="34" width="5" height="9" fill="url(#${fill})"/>
      <path d="M16 9 H48 C48 26 42 35 32 35 C22 35 16 26 16 9 Z" fill="url(#${fill})"/>
      <path d="M17 13 C8 13 8 25 20 27" fill="none" stroke="url(#${fill})" stroke-width="3.2"/>
      <path d="M47 13 C56 13 56 25 44 27" fill="none" stroke="url(#${fill})" stroke-width="3.2"/>
      <ellipse cx="32" cy="9" rx="16" ry="3" fill="#fff" opacity=".45"/>
      <path d="M21 12 C21 24 25 31 30 33" fill="none" stroke="#fff" stroke-width="2.2" opacity=".55"/>
      ${star || ''}
    </g>`;

  const ball = (cx, cy, r) => `
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#g3-paper)"/>
    <path d="M${cx} ${cy - r * .38} l${r * .36} ${r * .26} -${r * .14} ${r * .42} h-${r * .44} l-${r * .14} -${r * .42} Z" fill="#0f172a"/>
    <path d="M${cx - r * .95} ${cy - r * .1} l${r * .32} -${r * .2} ${r * .1} ${r * .36} -${r * .3} ${r * .32} Z M${cx + r * .95} ${cy - r * .1} l-${r * .32} -${r * .2} -${r * .1} ${r * .36} ${r * .3} ${r * .32} Z M${cx - r * .32} ${cy + r * .9} l${r * .1} -${r * .32} h${r * .44} l${r * .1} ${r * .32} Z" fill="#0f172a" opacity=".85"/>
    <circle cx="${cx - r * .35}" cy="${cy - r * .4}" r="${r * .35}" fill="#fff" opacity=".6"/>`;

  const SYMBOLS = {
    'l3-historia': `${shadow()}
      <g filter="url(#g3-sh)">
        <path d="M6 18 C14 14 24 14 32 19 L32 54 C24 49 14 49 6 53 Z" fill="url(#g3-wood)"/>
        <path d="M58 18 C50 14 40 14 32 19 L32 54 C40 49 50 49 58 53 Z" fill="url(#g3-wood)"/>
        <path d="M8 17 C15 13 25 13 31 18 L31 51 C25 46 15 46 8 50 Z" fill="#f5e6c4"/>
        <path d="M56 17 C49 13 39 13 33 18 L33 51 C39 46 49 46 56 50 Z" fill="#efdcb0"/>
        <g stroke="#a16207" stroke-width="1.2" opacity=".55"><path d="M12 24 C17 22 23 22 27 25 M12 29 C17 27 23 27 27 30 M12 34 C17 32 23 32 27 35 M12 39 C17 37 22 37 27 40"/></g>
        <circle cx="45" cy="29" r="7.5" fill="url(#g3-gold)"/><circle cx="45" cy="29" r="5" fill="none" stroke="#713f12" stroke-width="1"/>
        <text x="45" y="32" text-anchor="middle" font-family="Orbitron, monospace" font-weight="800" font-size="7" fill="#713f12">28</text>
        <path d="M39 41 C43 39 48 39 51 41" stroke="#a16207" stroke-width="1.2" fill="none" opacity=".55"/>
        <rect x="30.5" y="18" width="3" height="36" fill="#7c2d12" opacity=".6"/>
        <path d="M44 10 L48 10 L48 26 L46 23 L44 26 Z" fill="url(#g3-red)"/>
      </g>`,
    'l3-basedatos': `${shadow()}
      <g filter="url(#g3-sh)">
        <path d="M10 26 L54 26 L54 55 L10 55 Z" fill="url(#g3-dark)"/>
        <rect x="14" y="10" width="36" height="24" rx="2" fill="url(#g3-paper)" transform="rotate(-6 32 22)"/>
        <rect x="16" y="13" width="34" height="23" rx="2" fill="url(#g3-paper)"/>
        <rect x="18" y="16" width="9" height="11" rx="1" fill="url(#g3-blue)"/>
        <g fill="#64748b"><rect x="30" y="17" width="16" height="2"/><rect x="30" y="21.5" width="12" height="2"/><rect x="30" y="26" width="14" height="2"/><rect x="18" y="30" width="28" height="1.6"/></g>
        <path d="M8 32 L56 32 L54 56 L10 56 Z" fill="url(#g3-floppy)"/>
        <path d="M8 32 L56 32 L55 36 L9 36 Z" fill="#fff" opacity=".25"/>
        <rect x="24" y="41" width="16" height="6" rx="3" fill="url(#g3-chrome)"/>
        <rect x="26" y="43" width="12" height="2" rx="1" fill="#334155"/>
      </g>`,
    'l3-seguimiento': `${shadow()}
      <g filter="url(#g3-sh)">
        <rect x="24" y="47" width="16" height="6" fill="url(#g3-tvcase)"/>
        <rect x="16" y="53" width="32" height="4" rx="2" fill="url(#g3-tvcase)"/>
        <rect x="5" y="8" width="54" height="40" rx="4" fill="url(#g3-tvcase)"/>
        <rect x="9" y="12" width="46" height="32" rx="2" fill="url(#g3-screen)"/>
        <g stroke="#bbf7d0" stroke-width=".6" opacity=".35"><path d="M9 20 H55 M9 28 H55 M9 36 H55 M20 12 V44 M32 12 V44 M44 12 V44"/></g>
        <polyline points="11,38 19,33 26,35 33,24 40,27 47,17 53,19" fill="none" stroke="#fde047" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="47" cy="17" r="2.4" fill="#fff"/>
        <path d="M9 12 H55 L9 30 Z" fill="#fff" opacity=".12"/>
      </g>`,
    'l3-goles': `${shadow()}
      <g filter="url(#g3-sh)">
        <path d="M6 12 H58 V52 H54 V16 H10 V52 H6 Z" fill="url(#g3-paper)"/>
        <g stroke="#cbd5e1" stroke-width=".8" opacity=".8"><path d="M10 22 H54 M10 28 H54 M10 34 H54 M10 40 H54 M10 46 H54 M16 16 V52 M22 16 V52 M28 16 V52 M34 16 V52 M40 16 V52 M46 16 V52"/></g>
        ${ball(38, 38, 9)}
        <path d="M14 47 C20 46 25 44 29 41" stroke="#fde047" stroke-width="1.6" fill="none" stroke-dasharray="2 2"/>
        <rect x="12" y="19" width="20" height="11" rx="2" fill="url(#g3-red)"/>
        <text x="22" y="28" text-anchor="middle" font-family="Orbitron, monospace" font-weight="800" font-size="9" fill="#fff">100</text>
      </g>`,
    'l3-mundial': `${shadow()}
      <g filter="url(#g3-sh)">
        <rect x="22" y="50" width="20" height="6" rx="1.5" fill="url(#g3-wood)"/>
        <path d="M32 50 L32 46" stroke="url(#g3-chrome)" stroke-width="3"/>
        <circle cx="32" cy="27" r="20" fill="url(#g3-lens)"/>
        <g fill="url(#g3-green)" opacity=".95">
          <path d="M18 18 C22 13 28 14 29 19 C30 24 24 24 25 29 C26 34 20 36 17 31 C14 27 15 22 18 18 Z"/>
          <path d="M35 12 C41 11 46 15 47 19 C44 21 40 18 38 22 C36 25 40 28 38 33 C36 38 33 40 31 37 C30 32 33 27 32 23 C31 18 32 13 35 12 Z"/>
          <path d="M44 32 C48 31 50 34 48 38 C45 40 42 38 44 32 Z"/>
        </g>
        <g fill="none" stroke="#e0f2fe" stroke-width=".7" opacity=".45"><ellipse cx="32" cy="27" rx="20" ry="7"/><ellipse cx="32" cy="27" rx="9" ry="20"/><path d="M12 27 H52"/></g>
        <path d="M10 27 A22 22 0 0 1 54 27" fill="none" stroke="url(#g3-chrome)" stroke-width="2.4"/>
        <ellipse cx="25" cy="17" rx="7" ry="4" fill="#fff" opacity=".35"/>
      </g>`,
    'l3-desafio': `${shadow()}
      <g filter="url(#g3-sh)">
        <path d="M4 12 H28 V30 C28 42 20 48 16 51 C12 48 4 42 4 30 Z" fill="url(#g3-goldH)"/>
        <path d="M7 15 H25 V30 C25 39 19 44 16 46 C13 44 7 39 7 30 Z" fill="url(#g3-green)"/>
        <path d="M7 15 H25 L7 33 Z" fill="#fde047" opacity=".9"/>
        <path d="M36 12 H60 V30 C60 42 52 48 48 51 C44 48 36 42 36 30 Z" fill="url(#g3-silverH)"/>
        <path d="M39 15 H57 V30 C57 39 51 44 48 46 C45 44 39 39 39 30 Z" fill="url(#g3-blue)"/>
        <g fill="#fde047">${[0, 1, 2, 3, 4].map(i => { const a = i * 1.2566 - 1.5708; return `<circle cx="${(48 + 6 * Math.cos(a)).toFixed(1)}" cy="${(29 + 6 * Math.sin(a)).toFixed(1)}" r="1.4"/>`; }).join('')}</g>
        <circle cx="32" cy="36" r="9" fill="url(#g3-red)"/>
        <text x="32" y="40" text-anchor="middle" font-family="Orbitron, monospace" font-weight="800" font-size="9" fill="#fff">VS</text>
      </g>`,
    'l3-manager': cup('g3-goldH'),
    'l3-promanager': `${cup('g3-silverH')}
      <g filter="url(#g3-sh)"><path d="M46 30 L56 18 L56 24 L60 24 L60 12 L48 12 L52 16 L42 27 Z" fill="url(#g3-green)" stroke="#052e16" stroke-width=".6"/></g>`,
    'l3-euro': `${shadow()}
      <g filter="url(#g3-sh)">
        <circle cx="32" cy="30" r="25" fill="url(#g3-blue)"/>
        <circle cx="32" cy="30" r="25" fill="none" stroke="url(#g3-chrome)" stroke-width="2"/>
        <g fill="#fde047">${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; const x = 32 + 18 * Math.cos(a), y = 30 + 18 * Math.sin(a); return `<polygon points="${Array.from({ length: 10 }, (_, k) => { const b = k * Math.PI / 5 - Math.PI / 2; const r = k % 2 ? 1.2 : 3; return `${(x + r * Math.cos(b)).toFixed(1)},${(y + r * Math.sin(b)).toFixed(1)}`; }).join(' ')}"/>`; }).join('')}</g>
        ${ball(32, 30, 10)}
      </g>`,
    'l3-quinielas': `${shadow(32, 58, 20)}
      <g filter="url(#g3-sh)">
        <rect x="10" y="6" width="44" height="50" rx="3" fill="url(#g3-paper)" transform="rotate(-5 32 31)"/>
        <rect x="8" y="16" width="44" height="7" fill="url(#g3-red)" transform="rotate(-5 32 31)"/>
        <g transform="rotate(-5 32 31)" font-family="Orbitron, monospace" font-weight="800" font-size="6" fill="#1e293b" text-anchor="middle">
          <text x="22" y="22" fill="#fff">1</text><text x="32" y="22" fill="#fff">X</text><text x="42" y="22" fill="#fff">2</text>
          ${[0, 1, 2, 3].map(r => [0, 1, 2].map(c => `<rect x="${18 + c * 10}" y="${27 + r * 7}" width="8" height="5" fill="none" stroke="#94a3b8" stroke-width=".8"/>`).join('')).join('')}
          <path d="M19 28 L25 31 M25 28 L19 31 M39 35 L45 38 M45 35 L39 38 M29 42 L35 45 M35 42 L29 45 M19 49 L25 52 M25 49 L19 52" stroke="#dc2626" stroke-width="1.4"/>
        </g>
      </g>`,
    'l3-guia': `${shadow()}
      <g filter="url(#g3-sh)">
        <path d="M14 8 H50 V54 H14 Z" fill="url(#g3-blue)"/>
        <rect x="14" y="8" width="5" height="46" fill="#0b1e55"/>
        <path d="M50 10 L53 12 V56 L50 54 Z" fill="url(#g3-paper)"/>
        <circle cx="34" cy="29" r="12" fill="url(#g3-gold)"/>
        <text x="34" y="35" text-anchor="middle" font-family="Orbitron, monospace" font-weight="800" font-size="17" fill="#713f12">?</text>
        <rect x="22" y="45" width="24" height="3" rx="1.5" fill="#fff" opacity=".6"/>
        <path d="M19 8 H34 L19 30 Z" fill="#fff" opacity=".12"/>
      </g>`,
    'l3-creditos': `${shadow()}
      <g filter="url(#g3-sh)">
        <rect x="8" y="22" width="48" height="32" rx="2" fill="url(#g3-dark)"/>
        <g fill="#f8fafc"><rect x="12" y="27" width="40" height="2.2"/><rect x="12" y="33" width="28" height="2.2"/><rect x="12" y="39" width="34" height="2.2"/><rect x="12" y="45" width="22" height="2.2"/></g>
        <g transform="rotate(-14 8 18)">
          <rect x="6" y="10" width="50" height="10" fill="url(#g3-dark)"/>
          <g fill="#f8fafc">${[0, 1, 2, 3, 4].map(i => `<path d="M${10 + i * 10} 10 h5 l-4 10 h-5 Z"/>`).join('')}</g>
        </g>
        <circle cx="9" cy="21" r="2.6" fill="url(#g3-chrome)"/>
      </g>`
  };

  const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" class="sprite" aria-hidden="true" focusable="false">
    ${Object.entries(SYMBOLS).map(([id, body]) => `<symbol id="${id}" viewBox="0 0 64 64">${body}</symbol>`).join('\n')}</svg>`;

  /* ---------------------------------------------------------------------
     MÓDULOS
  --------------------------------------------------------------------- */
  const MODULES = [
    { id: 'historia', label: 'Historia', icon: 'l3-historia', desc: 'Campeones de Liga y Copa y el palmarés de cada club.' },
    { id: 'basedatos', label: 'Base de datos', icon: 'l3-basedatos', desc: 'Fichas de los 20 equipos de Primera: estadio, entrenador y nivel.' },
    { id: 'seguimiento', label: 'Seguimiento', icon: 'l3-seguimiento', desc: 'Cómo va tu temporada: posición, próximo partido y últimos resultados.' },
    { id: 'goles', label: 'Los 100 mejores goles', icon: 'l3-goles', soon: true, desc: 'Las jugadas más bonitas de la temporada, una a una.' },
    { id: 'mundial', label: 'Simulador mundial', icon: 'l3-mundial', soon: true, desc: 'Juega un Mundial de selecciones de principio a fin.' },
    { id: 'desafio', label: 'Desafío América-Europa', icon: 'l3-desafio', soon: true, desc: 'Los mejores clubes de América contra los de Europa.' },
    { id: 'manager', label: 'Liga Manager', icon: 'l3-manager', manager: true, desc: 'Dirige al Atlético de Madrid en la temporada 1999/2000.' },
    { id: 'promanager', label: 'Liga Promanager', icon: 'l3-promanager', pro: true, desc: 'Empieza en un equipo modesto y labra tu carrera de entrenador.' },
    { id: 'euro', label: 'Euro PCFútbol', icon: 'l3-euro', soon: true, desc: 'La Liga de Campeones y la Copa de la UEFA en primera persona.' }
  ];
  const UTILS = [
    { id: 'quinielas', label: 'Quinielas', icon: 'l3-quinielas', soon: true, desc: 'Rellena tu quiniela de la jornada y compárala con los resultados.' },
    { id: 'infofutbol', label: 'Infofútbol', icon: 'i3-news', soon: true, desc: 'Noticias y resultados del fútbol de todo el mundo.' },
    { id: 'guia', label: 'Guía rápida', icon: 'l3-guia', desc: 'Cómo se juega y atajos de teclado.' },
    { id: 'creditos', label: 'Créditos', icon: 'l3-creditos', desc: 'Quién ha hecho este remake.' },
    { id: 'opciones', label: 'Opciones', icon: 'i3-options', desc: 'Sonido, música, transiciones, fondo e idioma.' },
    { id: 'salir', label: 'Salir', icon: 'i3-exit', desc: 'Salir de PC Fútbol 7.' }
  ];
  const ALL = [...MODULES, ...UTILS];

  /* Datos históricos hasta la temporada 1998/99, la última antes de este juego. */
  const LIGA = [
    ['1998/99', 'F.C. Barcelona'], ['1997/98', 'F.C. Barcelona'], ['1996/97', 'Real Madrid'], ['1995/96', 'Atlético de Madrid'],
    ['1994/95', 'Real Madrid'], ['1993/94', 'F.C. Barcelona'], ['1992/93', 'F.C. Barcelona'], ['1991/92', 'F.C. Barcelona'],
    ['1990/91', 'F.C. Barcelona'], ['1989/90', 'Real Madrid'], ['1988/89', 'Real Madrid'], ['1987/88', 'Real Madrid'],
    ['1986/87', 'Real Madrid'], ['1985/86', 'Real Madrid'], ['1984/85', 'F.C. Barcelona'], ['1983/84', 'Athletic Club'],
    ['1982/83', 'Athletic Club'], ['1981/82', 'Real Sociedad'], ['1980/81', 'Real Sociedad'], ['1979/80', 'Real Madrid']
  ];
  const COPA = [
    ['1999', 'Valencia C.F.'], ['1998', 'F.C. Barcelona'], ['1997', 'F.C. Barcelona'], ['1996', 'Atlético de Madrid'],
    ['1995', 'R.C. Deportivo'], ['1994', 'Real Zaragoza'], ['1993', 'Real Madrid'], ['1992', 'Atlético de Madrid'],
    ['1991', 'Atlético de Madrid'], ['1990', 'F.C. Barcelona']
  ];
  const PALMARES = [
    ['Real Madrid', 27], ['F.C. Barcelona', 16], ['Atlético de Madrid', 9], ['Athletic Club', 8],
    ['Valencia C.F.', 4], ['Real Sociedad', 2], ['Real Betis', 1], ['Sevilla F.C.', 1]
  ];

  /* Color de acento de cada módulo. Cada tarjeta lleva su foto en img/modulos/. */
  const ACCENT = {
    historia: '#fbbf24', basedatos: '#60a5fa', seguimiento: '#4ade80', goles: '#f87171', mundial: '#22d3ee',
    desafio: '#a78bfa', manager: '#fde047', promanager: '#cbd5e1', euro: '#93c5fd'
  };
  const RAIL_L = ['quinielas', 'infofutbol', 'guia'];
  /* En la vista previa de un solo archivo las fotos van incrustadas en PCF_IMG. */
  const imgSrc = path => (window.PCF_IMG && window.PCF_IMG[path]) || path;
  const RAIL_R = ['creditos', 'salir'];

  let api = null, root = null, visible = true, newsTimer = null, newsIdx = 0, hovering = false;
  let sel = MODULES.findIndex(m => m.manager); // tarjeta seleccionada (teclado o ratón)
  const byId = id => ALL.find(m => m.id === id);

  /* Dato vivo bajo el nombre de cada módulo. */
  function subOf(m) {
    const { t, L, D } = api;
    const s = L.state;
    if (m.id === 'historia') return t('Último campeón: {team}', { team: LIGA[0][1] });
    if (m.id === 'basedatos') return t('{n} equipos de Primera División', { n: D.teams.length });
    if (m.id === 'seguimiento') {
      if (L.over) return t('Temporada finalizada');
      return s.results.length ? t('{n}º · {p} puntos', { n: L.positionOf(D.userTeam), p: s.table[D.userTeam].pts }) : t('Temporada sin empezar');
    }
    if (m.id === 'manager') {
      const fx = L.over ? null : L.fixtureAt(L.nextPlayable(s.ev));
      if (!fx) return t('Temporada finalizada');
      return `${L.team(fx.h).name} - ${L.team(fx.a).name} · ${api.fxLabel(fx)}`;
    }
    if (m.pro) return t('Carrera desde Segunda');
    return t('Próximamente');
  }

  const status = m => m.manager
    ? { cls: 'go', txt: api.t(Object.keys(api.L.state.played).length ? 'Continuar' : 'Jugar') }
    : m.pro ? { cls: 'go', txt: api.t('Jugar') }
    : m.soon ? { cls: 'soon', txt: api.t('Próximamente') } : { cls: 'ok', txt: api.t('Disponible') };

  function card(m, i) {
    const { t, esc } = api;
    const st = status(m);
    return `<button class="lp-card${m.manager ? ' is-main' : ''}${m.soon ? ' is-soon' : ''}${i === sel ? ' is-sel' : ''}" style="--accent:${ACCENT[m.id]}" data-lmod="${m.id}" data-idx="${i}" data-ltip="${esc(t(m.desc))}">
      <span class="lp-card__art"><img src="${imgSrc(`img/modulos/${m.id}.webp`)}" alt="" decoding="async" class="lp-card__img lp-card__img--${m.id}"></span>
      <span class="lp-badge lp-badge--${st.cls}">${esc(st.txt)}</span>
      <span class="lp-card__text">
        <span class="lp-card__label">${esc(t(m.label))}</span>
        <span class="lp-card__sub">${esc(subOf(m))}</span>
      </span>
    </button>`;
  }

  function util(m) {
    const { t, esc } = api;
    return `<button class="lp-util${m.soon ? ' is-soon' : ''}${m.id === 'salir' ? ' lp-util--exit' : ''}" data-lmod="${m.id}" data-ltip="${esc(t(m.desc))}">
      <span class="lp-util__ring"><svg aria-hidden="true" focusable="false"><use href="#${m.icon}"/></svg></span>
      <span class="lp-util__label">${esc(t(m.label))}</span>
    </button>`;
  }

  function panelHtml() {
    const { t, esc } = api;
    const m = MODULES[sel];
    const st = status(m);
    return `<span class="lp-panel__tag">${esc(t('Selección'))}</span>
      <span class="lp-panel__name"><b>${esc(t(m.label))}</b><small>${esc(subOf(m))}</small></span>
      <span class="lp-panel__desc">${esc(t(m.desc))}</span>
      <span class="lp-badge lp-badge--${st.cls} lp-badge--lg">${esc(st.txt)}</span>`;
  }

  function select(i, fromKey) {
    sel = (i + MODULES.length) % MODULES.length;
    root.querySelectorAll('.lp-card').forEach(c => c.classList.toggle('is-sel', Number(c.dataset.idx) === sel));
    const panel = root.querySelector('.lp-panel');
    if (panel) panel.innerHTML = panelHtml();
    if (fromKey) { root.querySelector(`.lp-card[data-idx="${sel}"]`).focus({ preventScroll: true }); api.Sound.hover(); }
  }

  function render() {
    if (!root) return;
    const { t, esc, I } = api;
    root.innerHTML = `
      <div class="lp">
        <div class="lp__photo" aria-hidden="true"></div>
        <div class="lp__beams" aria-hidden="true"><i></i><i></i></div>

        <div class="lp__corner">
          <button class="lp__lang" data-lmod="idioma" data-ltip="${esc(t('Idioma del juego'))}">${I.flag(I.lang)}<span>${esc((I.LANGS.find(l => l.code === I.lang) || {}).name || '')}</span></button>
          <button class="lp__gear" data-lmod="opciones" data-ltip="${esc(t(byId('opciones').desc))}" aria-label="${esc(t('Opciones'))}"><svg aria-hidden="true" focusable="false"><use href="#i3-options"/></svg></button>
        </div>

        <aside class="lp-rail lp-rail--left">
          ${RAIL_L.map(id => util(byId(id))).join('')}
        </aside>
        <aside class="lp-rail lp-rail--right">
          ${RAIL_R.map(id => util(byId(id))).join('')}
        </aside>

        <header class="lp__head">
          <h1 class="wordmark"><span class="wordmark__pc">PC</span><span class="wordmark__name">FÚTBOL</span><span class="wordmark__num">7</span></h1>
          <p class="lp__season"><span>${esc(t('Temporada 99/00'))}</span></p>
        </header>

        <main class="lp__main">
          <h2 class="lp__section">${esc(t('Modos de juego'))}</h2>
          <nav class="lp__grid" aria-label="${esc(t('Módulos'))}">${MODULES.map(card).join('')}</nav>
          <section class="lp-panel" aria-live="polite">${panelHtml()}</section>
        </main>

        <footer class="lp__foot">
          <span class="lp__keys">${esc(t('↑↓←→ navegar · Enter activar · Esc salir'))}</span>
          <span class="lp__news"><span class="ticker__tag">${esc(t('Teletipo'))}</span><span class="launcher__tip"></span></span>
        </footer>
      </div>
      <div class="launcher__off" hidden>
        <p>${esc(t('¡Gracias por jugar a PC Fútbol 7!'))}</p>
        <button class="btn" data-lmod="volver">${esc(t('Volver al juego'))}</button>
      </div>`;
    newsIdx = 0;
    setTip();
  }

  /* Teclado: flechas para moverse por la rejilla, Enter para entrar, Esc para salir. */
  function onKey(e) {
    if (!visible || PCF.setup.visible || !document.getElementById('modal').hidden) return;
    if (!root.querySelector('.launcher__off').hidden) { if (e.key === 'Enter' || e.key === 'Escape') choose('volver'); return; }
    const cols = getComputedStyle(root.querySelector('.lp__grid')).gridTemplateColumns.split(' ').length;
    const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols };
    if (moves[e.key] != null) { e.preventDefault(); select(sel + moves[e.key], true); return; }
    if (e.key === 'Enter' && document.activeElement && document.activeElement.closest('.lp-card, .lp-util, .lp__lang')) return; // el botón ya responde
    if (e.key === 'Enter') { e.preventDefault(); choose(MODULES[sel].id); return; }
    if (e.key === 'Escape') { e.preventDefault(); choose('salir'); }
  }

  /* Teletipo: titulares del diario que van rotando; la ayuda manda al pasar el ratón. */
  function headlines() {
    const news = api.L.state.news.slice(0, 6).map(n => api.textOf(n));
    return news.length ? news : [defaultTip()];
  }
  const defaultTip = () => api.t('Elige un módulo. Liga Manager te lleva al despacho del Atlético de Madrid.');

  function setTip(txt) {
    const el = root && root.querySelector('.launcher__tip');
    if (!el) return;
    if (txt) { el.textContent = txt; el.classList.remove('is-news'); return; }
    const list = headlines();
    el.textContent = list[newsIdx % list.length];
    el.classList.add('is-news');
  }

  function startNews() {
    clearInterval(newsTimer);
    newsTimer = setInterval(() => {
      if (!visible || hovering) return;
      newsIdx++;
      const el = root.querySelector('.launcher__tip');
      if (!el) return;
      el.classList.add('is-fading');
      setTimeout(() => { setTip(); el.classList.remove('is-fading'); }, 250);
    }, 5000);
  }

  let anim = null; // animación en curso: se cancela si empieza otra
  function animate(kind, done) {
    if (anim) { anim.cancel(); anim = null; }
    if (!api.SET.get('transitions')) { done && done(); return; }
    root.classList.remove('is-entering', 'is-leaving');
    void root.offsetWidth;
    root.classList.add(kind);
    api.Sound.swoosh();
    let finished = false;
    const onEnd = e => { if (e.target === root) finish(); };
    const timer = setTimeout(() => finish(), api.transitionMs() + 250);
    function finish() {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      root.removeEventListener('animationend', onEnd);
      root.classList.remove(kind);
      anim = null;
      done && done();
    }
    root.addEventListener('animationend', onEnd);
    anim = { cancel() { finished = true; clearTimeout(timer); root.removeEventListener('animationend', onEnd); root.classList.remove(kind); } };
  }

  function hide(instant) {
    if (!visible) return;
    visible = false;
    document.documentElement.classList.remove('in-launcher');
    api.renderAll();
    if (instant) { if (anim) anim.cancel(); root.hidden = true; } else animate('is-leaving', () => { root.hidden = true; });
    api.tip();
  }

  function show() {
    visible = true;
    root.hidden = false;
    document.documentElement.classList.add('in-launcher');
    render();
    root.scrollTop = 0;
    animate('is-entering');
  }

  function choose(id) {
    if (id === 'idioma') { api.Sound.click(); api.optionsTab('idioma'); return; }
    if (id === 'volver') { root.querySelector('.launcher__off').hidden = true; api.Sound.click(); return; }
    const m = byId(id);
    if (!m) return;
    api.Sound.click();
    if (m.id === 'basedatos' && PCF.database) { PCF.database.show(); return; }
    if (m.manager) { PCF.setup.show(); return; }
    if (m.pro) { PCF.setup.show('pro'); return; }
    if (m.soon) { api.open('modulo', m.id); return; }
    api.open(m.id);
  }

  function mount(a) {
    api = a;
    const wrap = document.createElement('div');
    wrap.innerHTML = SPRITE;
    document.body.prepend(wrap.firstElementChild);
    root = document.createElement('section');
    root.className = 'launcher';
    root.id = 'launcher';
    document.body.insertBefore(root, document.getElementById('modal'));
    document.documentElement.classList.add('in-launcher');
    document.documentElement.classList.add('js-boot');
    render();

    root.addEventListener('click', e => {
      const team = e.target.closest('[data-lteam]');
      if (team) { api.Sound.click(); api.open('equipo', team.dataset.lteam); return; }
      const el = e.target.closest('[data-lmod]');
      if (el) choose(el.dataset.lmod);
    });
    startNews();
    document.addEventListener('keydown', onKey);

    let last = null;
    const onPoint = e => {
      const el = e.target.closest && e.target.closest('[data-ltip]');
      if (!el) { if (last) { last = null; hovering = false; setTip(); } return; }
      if (el === last) return;
      last = el;
      hovering = true;
      setTip(el.dataset.ltip);
      if (el.dataset.idx != null) select(Number(el.dataset.idx));
      api.Sound.hover();
    };
    root.addEventListener('mouseover', onPoint);
    root.addEventListener('focusin', onPoint);
    root.addEventListener('mouseleave', () => { last = null; hovering = false; setTip(); });
  }

  /* ---------------------------------------------------------------------
     VENTANAS DE LOS MÓDULOS (se suman a las del juego)
  --------------------------------------------------------------------- */
  function sections() {
    const { t, esc, G, L, D } = api;
    const n = v => api.fmt(v);
    const ALIAS = { 'Atlético de Madrid': 'ATM' };
    const teamByName = name => D.teams.find(x => x.name === name || x.id === ALIAS[name]);
    const crestOf = name => { const tm = teamByName(name); return tm ? G.crest(tm, 'mini-crest') : '<span class="mini-crest mini-crest--blank"></span>'; };

    return {
      historia() {
        return {
          tag: t('Historia'), title: t('Historia de la Liga'),
          html: `<div class="hist">
            <section><h3 class="sub">${t('Campeones de Liga')}</h3>
              <table class="tbl"><thead><tr><th>${t('Temporada')}</th><th>${t('Campeón')}</th></tr></thead>
              <tbody>${LIGA.map(([s, c]) => `<tr class="${ALIAS[c] ? 'is-user' : ''}"><td class="num">${s}</td><td><span class="team-cell">${crestOf(c)}${esc(c)}</span></td></tr>`).join('')}</tbody></table></section>
            <div class="hist__side">
              <section><h3 class="sub">${t('Palmarés de Liga')}</h3>
                <div class="list">${PALMARES.map(([c, k], i) => `<div class="item"><span class="minute">${i + 1}</span><span class="item__main"><span class="item__title">${esc(c)}</span></span>
                  <span class="palmares"><i style="--w:${(k / 27 * 100).toFixed(0)}%"></i></span><b class="item__price">${k}</b></div>`).join('')}</div></section>
              <section><h3 class="sub">${t('Copa del Rey')}</h3>
                <table class="tbl"><thead><tr><th>${t('Año')}</th><th>${t('Campeón')}</th></tr></thead>
                <tbody>${COPA.map(([y, c]) => `<tr><td class="num">${y}</td><td><span class="team-cell">${crestOf(c)}${esc(c)}</span></td></tr>`).join('')}</tbody></table></section>
            </div></div>
            <p class="note">${t('Títulos de Liga hasta la temporada 1998/99.')}</p>`
        };
      },

      basedatos() {
        const teams = [...D.teams].sort((a, b) => a.name.localeCompare(b.name));
        return {
          tag: t('Base de datos'), title: t('Base de datos · Primera División 1999/2000'),
          html: `<p class="note">${t('Pulsa un equipo para ver su ficha.')}</p>
            <div class="db-grid">${teams.map(tm => `<button class="db-card" data-open="equipo" data-arg="${tm.id}">
              ${G.crest(tm, 'db-card__crest')}<span class="db-card__name">${esc(tm.name)}</span>
              <span class="db-card__sub">${esc(tm.stadium)}</span>${stars(tm)}</button>`).join('')}</div>`
        };
      },

      equipo(id) {
        const s = L.state;
        const tm = L.team(id);
        const row = s.table[id];
        const isUser = id === D.userTeam;
        const squad = isUser ? [...s.squad].sort((a, b) => b.med - a.med).slice(0, 11) : [];
        return {
          tag: t('Base de datos'), title: tm.name,
          html: `<div class="rival">
            <div class="rival__crest">${G.crest(tm)}</div>
            <div class="rival__info">
              <h3>${esc(tm.name)}</h3>
              <p class="muted">${t(isUser ? 'Mánager' : 'Entrenador')}: <strong>${esc(tm.coach)}</strong> · ${t('Estadio')}: <strong>${esc(tm.stadium)}</strong></p>
              ${stars(tm)}
              <div class="cards cards--3">
                ${api.card(t('Nivel'), tm.strength, t('valoración del ojeador'))}
                ${api.card(t('Posición'), s.results.length ? `${L.positionOf(id)}º` : '—', t('{n} puntos', { n: row ? row.pts : 0 }))}
                ${api.card(t('Goles'), row ? `${row.gf} / ${row.gc}` : '—', t('a favor / en contra'))}
              </div>
              ${isUser ? `<h3 class="sub">${t('Mejores jugadores')}</h3><div class="db-squad">${squad.map(p => `<span><b>${p.med}</b> ${esc(p.short)}</span>`).join('')}</div>` : ''}
              <div class="report__actions"><button class="btn btn--ghost" data-open="basedatos">‹ ${t('Volver a la base de datos')}</button></div>
            </div></div>`
        };
      },

      seguimiento() {
        const s = L.state;
        const rows = L.standings().slice(0, 6);
        const pos = s.results.length ? L.positionOf(D.userTeam) : null;
        const fx = L.over ? null : L.fixtureAt(L.nextPlayable(s.ev));
        const last = Object.values(s.played).slice(-5).reverse();
        const U = D.userTeam;
        return {
          tag: t('Seguimiento'), title: t('Seguimiento de la temporada'),
          html: `<div class="cards cards--3">
              ${api.card(t('Posición en Liga'), pos ? `${pos}º` : '—', pos ? t('{n} puntos', { n: s.table[U].pts }) : t('Aún no ha empezado'))}
              ${api.card(t('Próximo partido'), fx ? `${esc(L.team(fx.h).short)} - ${esc(L.team(fx.a).short)}` : '—', fx ? esc(t(L.COMPS[fx.comp].name)) : t('Temporada finalizada'))}
              ${api.card(t('Caja del club'), `${n(s.money)} M`, t('saldo total'))}
            </div>
            <div class="hist">
              <section><h3 class="sub">${t('Últimos resultados')}</h3>
                ${last.length ? `<div class="fixtures">${last.map(m => `<div class="fixture-row is-user"><span class="fixture-row__team">${esc(L.team(m.h).name)}</span><span class="fixture-row__score">${m.hg} - ${m.ag}</span><span class="fixture-row__team fixture-row__team--away">${esc(L.team(m.a).name)}</span></div>`).join('')}</div>`
                  : `<p class="note">${t('Todavía no has jugado ningún partido.')}</p>`}</section>
              <section><h3 class="sub">${t('Cabeza de la tabla')}</h3>
                <table class="tbl"><tbody>${rows.map((r, i) => `<tr class="${r.team.id === U ? 'is-user' : ''}"><td class="num">${i + 1}</td><td><span class="team-cell">${G.crest(r.team, 'mini-crest')}${esc(r.team.name)}</span></td><td class="num pts">${r.pts}</td></tr>`).join('')}</tbody></table></section>
            </div>
            <div class="report__actions"><button class="btn btn--go" data-action="enter-manager">${t('Ir a Liga Manager')}</button></div>`
        };
      },

      guia() {
        const items = [
          ['Liga Manager', 'Desde la pantalla de inicio entra en Liga Manager. Prepara el once en Alineación y Tácticas y pulsa SEGUIR para jugar el siguiente partido de Liga, Copa del Rey o Copa de la UEFA.'],
          ['Cuerpo técnico', 'Pasa el ratón por los empleados de la parte inferior: cada uno te avisa de lo que pasa en su área. Púlsalos para ver su informe.'],
          ['Economía', 'Las taquillas, la televisión y los premios llenan la caja; las nóminas y los fichajes la vacían. Ajusta el precio de las entradas en Decisiones.'],
          ['Grabar', 'Usa GRABAR LIGA para guardar la temporada en este navegador y seguir otro día.'],
          ['Teclado', 'Flechas izquierda y derecha: cambiar de jornada en la cabecera. Esc: cerrar la ventana abierta.'],
          ['Opciones', 'Sonido, música, transiciones, fondo del estadio e idioma del juego.']
        ];
        return {
          tag: t('Guía rápida'), title: t('Guía rápida'),
          html: `<div class="list">${items.map(([h, p]) => `<div class="item item--guide"><span class="item__main"><span class="item__title">${esc(t(h))}</span><span class="item__sub">${esc(t(p))}</span></span></div>`).join('')}</div>`
        };
      },

      creditos() {
        const rows = [
          ['Homenaje a', 'PC Fútbol 7 · Dinamic Multimedia, 1998'],
          ['Remake', 'CEZ 2020'],
          ['Programación y gráficos', 'HTML, CSS y JavaScript sin dependencias · iconos 3D en SVG'],
          ['Música y efectos', 'Sintetizados en el navegador con Web Audio'],
          ['Fotografías', 'Unsplash (licencia Unsplash)'],
          ['Tipografías', 'Inter, Orbitron y Rajdhani (Google Fonts)']
        ];
        return {
          tag: t('Créditos'), title: t('Créditos'),
          html: `<div class="credits">${rows.map(([k, v]) => `<div class="credits__row"><span>${esc(t(k))}</span><b>${esc(t(v))}</b></div>`).join('')}</div>
            <p class="note">${t('Proyecto de aficionado sin ánimo de lucro. Los escudos son genéricos y los datos son orientativos.')}</p>`
        };
      },

      modulo(id) {
        const m = ALL.find(x => x.id === id);
        return {
          tag: t('Próximamente'), title: t(m.label),
          html: `<div class="soon">
            <svg class="soon__icon" aria-hidden="true"><use href="#${m.icon}"/></svg>
            <div><p class="soon__lead">${esc(t(m.desc))}</p>
            <p class="muted">${t('Este módulo todavía no está disponible en el remake. De momento puedes jugar a Liga Manager.')}</p>
            <div class="report__actions"><button class="btn btn--go" data-action="enter-manager">${t('Ir a Liga Manager')}</button></div></div></div>`
        };
      },

      salir() {
        return {
          tag: t('Salir'), title: t('¿Salir de PC Fútbol 7?'),
          cls: 'modal--util5',
          html: `<div class="confirm"><p>${t('¿Estás seguro?')}</p>
            <div class="confirm__actions"><button class="btn" data-action="close">${t('Cancelar')}</button>
            <button class="btn btn--danger" data-action="quit">${t('Salir')}</button></div></div>`
        };
      }
    };

    function stars(tm) {
      const k = Math.max(1, Math.min(5, Math.round((tm.strength - 64) / 5)));
      return `<span class="stars" aria-label="${esc(t('Nivel {n} de {m}', { n: k, m: 5 }))}">${'★'.repeat(k)}<span>${'★'.repeat(5 - k)}</span></span>`;
    }
  }

  /* Acciones que se suman a las del juego. OJO: «to-launcher» NO se define
     aquí a propósito — Object.assign(ACTIONS, LA.actions()) en app.js pisa
     las homónimas, y la canónica (app.js) descarta el progreso sin grabar
     antes de volver; una versión simple aquí rompería «Salir sin grabar». */
  const actions = () => ({
    'enter-manager'() { api.closeModal(); PCF.setup.show(); },
    quit() {
      api.closeModal();
      api.Sound.whistle();
      root.querySelector('.launcher__off').hidden = false;
    }
  });

  return {
    mount, render, sections, actions, show, hide,
    get visible() { return visible; }
  };
})();
