/* =========================================================================
   PC FÚTBOL 7 · REMAKE — ICONOS 3D
   Objetos con volumen, brillo y sombra, al estilo de los menús de 1999.
   Menú: viewBox 100×56. Utilidades: viewBox 48×48.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.icons3d = (() => {
  const lg = (id, stops, x2 = 0, y2 = 1) =>
    `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  const rg = (id, stops, cx = '35%', cy = '30%', r = '75%') =>
    `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;

  const DEFS = `
    <filter id="g3-sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="2.4" stdDeviation="1.6" flood-color="#000" flood-opacity=".6"/></filter>
    <filter id="g3-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    ${lg('g3-metal', [[0, '#f8fafc'], [.45, '#a7b4c6'], [.55, '#7c8aa0'], [1, '#3b4658']])}
    ${lg('g3-chrome', [[0, '#3b4658'], [.2, '#e9eef5'], [.35, '#ffffff'], [.55, '#8b97ab'], [.8, '#dfe6ef'], [1, '#4b5668']], 1, 0)}
    ${lg('g3-gold', [[0, '#fff3b0'], [.35, '#facc15'], [.7, '#ca8a04'], [1, '#713f12']])}
    ${lg('g3-goldH', [[0, '#a16207'], [.3, '#fde68a'], [.5, '#facc15'], [.75, '#ca8a04'], [1, '#78350f']], 1, 0)}
    ${lg('g3-silverH', [[0, '#64748b'], [.3, '#f1f5f9'], [.5, '#cbd5e1'], [.75, '#94a3b8'], [1, '#475569']], 1, 0)}
    ${lg('g3-bronzeH', [[0, '#7c2d12'], [.3, '#fdba74'], [.5, '#ea8a3c'], [.75, '#b45309'], [1, '#5a2109']], 1, 0)}
    ${lg('g3-paper', [[0, '#ffffff'], [1, '#d6dde8']])}
    ${lg('g3-red', [[0, '#fca5a5'], [.4, '#ef4444'], [1, '#7f1d1d']])}
    ${lg('g3-blue', [[0, '#93c5fd'], [.4, '#2563eb'], [1, '#172554']])}
    ${lg('g3-green', [[0, '#4ade80'], [.5, '#16a34a'], [1, '#14532d']])}
    ${lg('g3-dark', [[0, '#64748b'], [.25, '#334155'], [1, '#0b1220']])}
    ${lg('g3-wood', [[0, '#f59e0b'], [.5, '#b45309'], [1, '#5a2d0c']])}
    ${lg('g3-board', [[0, '#1f5a3a'], [1, '#0d2e1d']])}
    ${lg('g3-gloss', [[0, '#ffffff', .75], [1, '#ffffff', 0]])}
    ${lg('g3-note', [[0, '#bbf7d0'], [.5, '#4ade80'], [1, '#166534']])}
    ${lg('g3-ticket', [[0, '#fde68a'], [.5, '#f59e0b'], [1, '#b45309']])}
    ${lg('g3-floppy', [[0, '#60a5fa'], [.5, '#1d4ed8'], [1, '#0f1d4d']])}
    ${lg('g3-tvcase', [[0, '#e2e8f0'], [.5, '#94a3b8'], [1, '#334155']])}
    ${lg('g3-door', [[0, '#d97706'], [1, '#78350f']], 1, 0)}
    ${lg('g3-pitch', [[0, '#166534'], [1, '#22c55e']])}
    ${rg('g3-skin', [[0, '#fde3c8'], [.6, '#e0a77c'], [1, '#9a5b35']])}
    ${rg('g3-lens', [[0, '#bae6fd'], [.35, '#38bdf8'], [.8, '#0c4a6e'], [1, '#020617']], '38%', '35%', '70%')}
    ${rg('g3-screen', [[0, '#4ade80'], [.7, '#15803d'], [1, '#052e16']], '45%', '40%', '70%')}
    ${rg('g3-coin', [[0, '#fff7c2'], [.5, '#facc15'], [1, '#a16207']], '40%', '35%', '70%')}
    ${rg('g3-glowY', [[0, '#fef9c3', .95], [1, '#fde047', 0]], '50%', '50%', '50%')}
  `;

  /* Bloque de podio con cara superior en perspectiva. */
  const block = (x, w, top, grad, num) => `
    <polygon points="${x},${top} ${x + w},${top} ${x + w - 4},${top - 6} ${x + 4},${top - 6}" fill="url(#${grad})" opacity=".95"/>
    <polygon points="${x},${top} ${x + w},${top} ${x + w - 4},${top - 6} ${x + 4},${top - 6}" fill="#fff" opacity=".35"/>
    <rect x="${x}" y="${top}" width="${w}" height="${50 - top}" fill="url(#${grad})"/>
    <rect x="${x}" y="${top}" width="${w}" height="${50 - top}" fill="#000" opacity=".12"/>
    <text x="${x + w / 2}" y="${top + 13}" text-anchor="middle" font-family="Orbitron, monospace" font-weight="800" font-size="11" fill="#1e293b" opacity=".75">${num}</text>`;

  /* Ficha cilíndrica para la pizarra de alineación. */
  const token = (x, y, s, c = 'red') => `
    <ellipse cx="${x}" cy="${y + 2.2 * s}" rx="${3 * s}" ry="${1.3 * s}" fill="#000" opacity=".35"/>
    <rect x="${x - 3 * s}" y="${y - 1.4 * s}" width="${6 * s}" height="${2.6 * s}" fill="url(#g3-${c})"/>
    <ellipse cx="${x}" cy="${y + 1.2 * s}" rx="${3 * s}" ry="${1.3 * s}" fill="url(#g3-${c})"/>
    <ellipse cx="${x}" cy="${y - 1.4 * s}" rx="${3 * s}" ry="${1.3 * s}" fill="${c === 'red' ? '#fecaca' : '#dbeafe'}"/>`;

  /* Moneda vista de canto (pila). */
  const coin = (x, y) => `
    <path d="M${x - 12} ${y} v4 a12 3.6 0 0 0 24 0 v-4" fill="url(#g3-goldH)" stroke="#713f12" stroke-width=".6"/>
    <ellipse cx="${x}" cy="${y}" rx="12" ry="3.6" fill="url(#g3-coin)" stroke="#a16207" stroke-width=".6"/>`;

  /* Busto de figura (empleados). */
  const bust = (x, y, s, suit, tie) => `
    <path d="M${x - 11 * s} ${y + 16 * s} C${x - 11 * s} ${y + 5 * s} ${x - 6 * s} ${y + 2 * s} ${x} ${y + 2 * s} C${x + 6 * s} ${y + 2 * s} ${x + 11 * s} ${y + 5 * s} ${x + 11 * s} ${y + 16 * s} Z" fill="url(#g3-${suit})"/>
    <path d="M${x - 3 * s} ${y + 2.5 * s} L${x} ${y + 8 * s} L${x + 3 * s} ${y + 2.5 * s} Z" fill="#f8fafc"/>
    ${tie ? `<path d="M${x - 1 * s} ${y + 3.5 * s} h${2 * s} l${0.8 * s} ${6 * s} l-${1.8 * s} ${2 * s} l-${1.8 * s} -${2 * s} z" fill="url(#g3-red)"/>` : ''}
    <circle cx="${x}" cy="${y - 4 * s}" r="${5.6 * s}" fill="url(#g3-skin)"/>
    <path d="M${x - 5.6 * s} ${y - 4.5 * s} a${5.6 * s} ${5.6 * s} 0 0 1 ${11.2 * s} 0 c-${2 * s} -${2.4 * s} -${8 * s} -${2.6 * s} -${11.2 * s} 0z" fill="#3b2a1e"/>`;

  const SYMBOLS = {
    /* ---------- MENÚ (100×56) ---------- */
    'i3-results': `<g filter="url(#g3-sh)">
        <rect x="24" y="42" width="5" height="11" fill="url(#g3-dark)"/><rect x="71" y="42" width="5" height="11" fill="url(#g3-dark)"/>
        <rect x="13" y="5" width="74" height="40" rx="5" fill="url(#g3-metal)"/>
        <rect x="17" y="9" width="66" height="32" rx="3" fill="#04060c"/>
        <rect x="21" y="12" width="25" height="6" rx="1.5" fill="url(#g3-red)"/><rect x="54" y="12" width="25" height="6" rx="1.5" fill="url(#g3-blue)"/>
        <g filter="url(#g3-glow)" fill="#fde047" font-family="Orbitron, monospace" font-weight="800" font-size="17" text-anchor="middle">
          <text x="33.5" y="37">2</text><text x="66.5" y="37">1</text></g>
        <rect x="47" y="28" width="6" height="2.4" fill="#fde047"/>
        <path d="M17 9 h66 v9 q-33 5 -66 0z" fill="url(#g3-gloss)" opacity=".3"/>
        <circle cx="19.5" cy="7" r="1.1" fill="#fff" opacity=".8"/></g>`,

    'i3-table': `<g filter="url(#g3-sh)">
        ${block(14, 24, 30, 'g3-silverH', 2)}${block(62, 24, 36, 'g3-bronzeH', 3)}${block(38, 24, 20, 'g3-goldH', 1)}
        <rect x="10" y="49" width="80" height="4" rx="1" fill="url(#g3-dark)"/>
        <path d="M50 3 l2.3 4.8 5.2.6 -3.9 3.5 1.1 5.1 -4.7-2.6 -4.7 2.6 1.1-5.1 -3.9-3.5 5.2-.6z" fill="url(#g3-gold)" stroke="#713f12" stroke-width=".5"/></g>`,

    'i3-calendar': `<g filter="url(#g3-sh)">
        <path d="M24 10 h52 l4 40 h-60 z" fill="url(#g3-dark)"/>
        <rect x="27" y="10" width="46" height="38" rx="2" fill="url(#g3-paper)"/>
        <rect x="27" y="10" width="46" height="11" rx="2" fill="url(#g3-red)"/><rect x="27" y="16" width="46" height="5" fill="#b91c1c"/>
        <text x="50" y="19" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="700" font-size="7.5" letter-spacing="1.5" fill="#fff" data-i18n="AGOSTO">AGOSTO</text>
        <text x="50" y="42" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="700" font-size="21" fill="#111827">22</text>
        <rect x="35" y="5" width="4" height="9" rx="2" fill="url(#g3-chrome)"/><rect x="61" y="5" width="4" height="9" rx="2" fill="url(#g3-chrome)"/>
        <path d="M73 40 v8 h-8 z" fill="#cbd5e1"/><path d="M73 40 l-8 8 v-6 a2 2 0 0 1 2-2z" fill="#94a3b8"/></g>`,

    'i3-sign': `<g filter="url(#g3-sh)">
        <polygon points="18,14 68,6 80,46 28,52" fill="url(#g3-paper)"/>
        <g stroke="#94a3b8" stroke-width="1.3"><line x1="26" y1="18" x2="58" y2="13"/><line x1="27" y1="24" x2="66" y2="18"/><line x1="29" y1="30" x2="68" y2="24"/><line x1="30" y1="36" x2="56" y2="32"/></g>
        <rect x="24" y="12.5" width="18" height="3" transform="rotate(-9 24 12.5)" fill="#1e3a8a"/>
        <path d="M36 45 c4 -7 6 3 10 -2 s5 2 9 -4" stroke="#1d4ed8" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <g transform="rotate(38 70 26)">
          <rect x="66" y="2" width="8" height="34" rx="3" fill="url(#g3-dark)"/>
          <rect x="66" y="2" width="3" height="34" rx="1.5" fill="#fff" opacity=".25"/>
          <rect x="66" y="9" width="8" height="3" fill="url(#g3-goldH)"/>
          <rect x="72" y="4" width="1.6" height="14" rx=".8" fill="url(#g3-goldH)"/>
          <path d="M66.5 36 h7 l-3.5 10 z" fill="url(#g3-goldH)"/><line x1="70" y1="39" x2="70" y2="45" stroke="#713f12" stroke-width=".6"/>
        </g></g>`,

    'i3-staff': `<g filter="url(#g3-sh)">
        ${bust(28, 26, 1.05, 'dark', false)}${bust(72, 26, 1.05, 'dark', false)}${bust(50, 22, 1.35, 'blue', true)}
        <rect x="10" y="48" width="80" height="5" rx="1.5" fill="url(#g3-wood)"/></g>`,

    'i3-youth': `<g filter="url(#g3-sh)">
        <rect x="10" y="45" width="80" height="8" rx="2.5" fill="url(#g3-pitch)"/>
        <rect x="10" y="45" width="80" height="2.5" rx="1.2" fill="#fff" opacity=".18"/>
        <g transform="translate(48,40) scale(.58) translate(-50,-28)">
          <path d="M38 5 L45 2 C47 7 53 7 55 2 L62 5 L76 13 L70 25 L64 22 V53 H36 V22 L30 25 L24 13 Z" fill="url(#g3-green)"/>
          <path d="M45 2 C47 7 53 7 55 2" stroke="#14532d" stroke-width="2.6" fill="none"/>
          <path d="M38 5 L45 2 C47 7 53 7 55 2 L62 5 L76 13 L70 25 L64 22 V53 H36 V22 L30 25 L24 13 Z" fill="none" stroke="#052e16" stroke-width=".9"/>
        </g>
        <path d="M58 40 C64 32 68 26 70 19" stroke="#fde047" stroke-width="1.6" fill="none" stroke-dasharray="3 2.2" stroke-linecap="round"/>
        <circle cx="71" cy="12" r="10" fill="url(#g3-glowY)"/>
        <path d="M71 4.5 l2.4 5 5.5 .6 -4.1 3.6 1.1 5.4 -4.9 -2.9 -4.9 2.9 1.1 -5.4 -4.1 -3.6 5.5 -.6 z" fill="url(#g3-gold)" stroke="#713f12" stroke-width=".6"/></g>`,

    'i3-squad': `<g filter="url(#g3-sh)">
        <defs><clipPath id="g3-jersey"><path d="M38 5 L45 2 C47 7 53 7 55 2 L62 5 L76 13 L70 25 L64 22 V53 H36 V22 L30 25 L24 13 Z"/></clipPath></defs>
        <path d="M38 5 L45 2 C47 7 53 7 55 2 L62 5 L76 13 L70 25 L64 22 V53 H36 V22 L30 25 L24 13 Z" fill="#f8fafc"/>
        <g clip-path="url(#g3-jersey)">
          <g fill="url(#g3-red)"><rect x="38" y="0" width="5.5" height="56"/><rect x="47.3" y="0" width="5.5" height="56"/><rect x="56.6" y="0" width="5.5" height="56"/><rect x="20" y="0" width="12" height="56"/><rect x="68" y="0" width="12" height="56"/></g>
          <rect x="20" y="0" width="60" height="56" fill="url(#g3-shade-j)"/>
          <path d="M36 30 q14 4 28 0" stroke="#000" stroke-opacity=".15" stroke-width="2" fill="none"/>
        </g>
        <defs>${lg('g3-shade-j', [[0, '#000', .45], [.25, '#000', 0], [.6, '#fff', .15], [.8, '#000', 0], [1, '#000', .45]], 1, 0)}</defs>
        <path d="M45 2 C47 7 53 7 55 2" stroke="#1e3a8a" stroke-width="2.6" fill="none"/>
        <circle cx="57" cy="14" r="2.6" fill="url(#g3-blue)" stroke="#fff" stroke-width=".6"/>
        <path d="M38 5 L45 2 C47 7 53 7 55 2 L62 5 L76 13 L70 25 L64 22 V53 H36 V22 L30 25 L24 13 Z" fill="none" stroke="#1f2937" stroke-width=".8"/></g>`,

    'i3-lineup': `<g filter="url(#g3-sh)">
        <polygon points="8,52 92,52 78,8 22,8" fill="url(#g3-pitch)"/>
        <g fill="#fff" opacity=".07"><polygon points="8,52 22,52 31,8 22,8"/><polygon points="36,52 50,52 50,8 40,8"/><polygon points="64,52 78,52 69,8 60,8"/></g>
        <g fill="none" stroke="#f0fdf4" stroke-opacity=".85" stroke-width=".9">
          <polygon points="8,52 92,52 78,8 22,8"/><line x1="15" y1="30" x2="85" y2="30"/>
          <ellipse cx="50" cy="30" rx="10" ry="4.5"/><polygon points="33,52 67,52 64,44 36,44"/><polygon points="40,8 60,8 61,12 39,12"/></g>
        ${token(50, 47, 1.1)}${[[24, 39], [41, 41], [59, 41], [76, 39]].map(([x, y]) => token(x, y, 1)).join('')}
        ${[[33, 29], [50, 31], [67, 29], [50, 23]].map(([x, y]) => token(x, y, .85)).join('')}
        ${[[43, 15], [57, 15]].map(([x, y]) => token(x, y, .72)).join('')}</g>`,

    'i3-tactics': `<g filter="url(#g3-sh)">
        <rect x="8" y="3" width="84" height="44" rx="2.5" fill="url(#g3-wood)"/>
        <rect x="8" y="3" width="84" height="3" rx="1.5" fill="#fff" opacity=".25"/>
        <rect x="12" y="7" width="76" height="36" fill="url(#g3-board)"/>
        <g stroke="#f8fafc" stroke-opacity=".85" stroke-width="1.7" stroke-linecap="round" fill="none">
          <path d="M20 15 l5 5 m0 -5 l-5 5"/><path d="M20 31 l5 5 m0 -5 l-5 5"/><circle cx="76" cy="16" r="3.2"/><circle cx="76" cy="34" r="3.2"/><circle cx="62" cy="25" r="3.2"/></g>
        <path d="M28 19 C38 9 46 30 56 23" stroke="#fde047" stroke-width="1.6" fill="none" stroke-dasharray="3 2.2" stroke-linecap="round"/>
        <polygon points="58,22 52.5,21 55.5,26" fill="#fde047"/>
        <path d="M28 34 L52 37" stroke="#fde047" stroke-width="1.6" fill="none" stroke-linecap="round"/><polygon points="55,37.4 49.5,34.5 49.5,39.5" fill="#fde047"/>
        <rect x="24" y="47" width="52" height="4" rx="1" fill="url(#g3-wood)"/>
        <rect x="52" y="45.5" width="12" height="3" rx="1.5" fill="#f8fafc"/></g>`,

    'i3-scout': `<g filter="url(#g3-sh)">
        <rect x="45" y="17" width="10" height="9" rx="2" fill="url(#g3-chrome)"/>
        <rect x="25" y="6" width="17" height="22" rx="5" fill="url(#g3-dark)"/><rect x="58" y="6" width="17" height="22" rx="5" fill="url(#g3-dark)"/>
        <rect x="21" y="18" width="25" height="30" rx="8" fill="url(#g3-dark)"/><rect x="54" y="18" width="25" height="30" rx="8" fill="url(#g3-dark)"/>
        <rect x="23" y="20" width="5" height="26" rx="2.5" fill="#fff" opacity=".18"/><rect x="56" y="20" width="5" height="26" rx="2.5" fill="#fff" opacity=".18"/>
        <ellipse cx="33.5" cy="44" rx="11" ry="7" fill="#020617"/><ellipse cx="66.5" cy="44" rx="11" ry="7" fill="#020617"/>
        <ellipse cx="33.5" cy="44" rx="8.6" ry="5.4" fill="url(#g3-lens)"/><ellipse cx="66.5" cy="44" rx="8.6" ry="5.4" fill="url(#g3-lens)"/>
        <ellipse cx="30.5" cy="42.4" rx="2.6" ry="1.4" fill="#fff" opacity=".85"/><ellipse cx="63.5" cy="42.4" rx="2.6" ry="1.4" fill="#fff" opacity=".85"/></g>`,

    'i3-cash': `<g filter="url(#g3-sh)">
        <g transform="rotate(-8 34 30)">
          <rect x="10" y="16" width="44" height="24" rx="2" fill="url(#g3-note)" stroke="#14532d" stroke-width=".8"/>
          <rect x="10" y="13" width="44" height="24" rx="2" fill="url(#g3-note)" stroke="#14532d" stroke-width=".8"/>
          <rect x="13.5" y="16" width="37" height="18" rx="1" fill="none" stroke="#166534" stroke-width=".8"/>
          <circle cx="32" cy="25" r="6" fill="#dcfce7" stroke="#166534" stroke-width=".8"/>
          <text x="32" y="28" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="700" font-size="8" fill="#14532d">Pts</text>
          <rect x="27" y="11" width="10" height="28" fill="url(#g3-paper)" opacity=".95"/>
          <text x="32" y="27" text-anchor="middle" font-family="Orbitron, monospace" font-weight="800" font-size="4.5" fill="#7f1d1d" transform="rotate(-90 32 25)">1.000.000</text>
        </g>
        ${coin(72, 46)}${coin(72, 40)}${coin(72, 34)}${coin(72, 28)}
        <text x="72" y="30" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="700" font-size="5" fill="#713f12">PTS</text></g>`,

    'i3-decisions': `<g filter="url(#g3-sh)">
        <g transform="rotate(8 58 30)">
          <path d="M30 14 h52 v8 a4 4 0 0 0 0 8 v8 h-52 v-8 a4 4 0 0 0 0 -8 z" fill="url(#g3-blue)"/>
          <line x1="70" y1="15" x2="70" y2="37" stroke="#dbeafe" stroke-dasharray="2 2"/></g>
        <g transform="rotate(-8 44 30)">
          <path d="M14 16 h56 v8 a4 4 0 0 0 0 8 v8 h-56 v-8 a4 4 0 0 0 0 -8 z" fill="url(#g3-ticket)" stroke="#92400e" stroke-width=".7"/>
          <path d="M14 16 h56 v6 h-56 z" fill="#fff" opacity=".3"/>
          <line x1="56" y1="17" x2="56" y2="39" stroke="#92400e" stroke-dasharray="2 2"/>
          <text x="34" y="27" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="700" font-size="8" fill="#7c2d12" data-i18n="TRIBUNA">TRIBUNA</text>
          <text x="34" y="35.5" text-anchor="middle" font-family="Orbitron, monospace" font-weight="800" font-size="6.5" fill="#7f1d1d">3.500 PTS</text>
          <path d="M63 24.5 l1.5 3 3.3.4 -2.4 2.3 .6 3.3 -3-1.6 -3 1.6 .6-3.3 -2.4-2.3 3.3-.4z" fill="#7f1d1d"/></g></g>`,

    'i3-stadium': `<g filter="url(#g3-sh)">
        <circle cx="16" cy="9" r="9" fill="url(#g3-glowY)"/><circle cx="84" cy="9" r="9" fill="url(#g3-glowY)"/>
        <rect x="15" y="8" width="2" height="22" fill="url(#g3-chrome)"/><rect x="83" y="8" width="2" height="22" fill="url(#g3-chrome)"/>
        <rect x="10" y="5" width="12" height="5" rx="1" fill="#fef9c3"/><rect x="78" y="5" width="12" height="5" rx="1" fill="#fef9c3"/>
        <ellipse cx="50" cy="36" rx="44" ry="16" fill="url(#g3-metal)"/>
        <ellipse cx="50" cy="34" rx="40" ry="13" fill="url(#g3-red)"/>
        <g fill="none" stroke="#fecaca" stroke-opacity=".5" stroke-width=".7"><ellipse cx="50" cy="35" rx="35" ry="11"/><ellipse cx="50" cy="36" rx="30" ry="9"/></g>
        <ellipse cx="50" cy="37" rx="25" ry="7" fill="url(#g3-pitch)" stroke="#f0fdf4" stroke-width=".8"/>
        <line x1="50" y1="30" x2="50" y2="44" stroke="#f0fdf4" stroke-width=".7"/>
        <path d="M6 34 a44 16 0 0 1 88 0" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/></g>`,

    /* ---------- UTILIDADES (48×48) ---------- */
    'i3-exit': `<g filter="url(#g3-sh)">
        <rect x="8" y="5" width="26" height="38" rx="1.5" fill="url(#g3-dark)"/>
        <rect x="11" y="8" width="20" height="35" fill="url(#g3-glowY)"/>
        <polygon points="11,8 23,11 23,46 11,43" fill="url(#g3-door)"/>
        <polygon points="11,8 23,11 23,13 11,10" fill="#fff" opacity=".25"/>
        <circle cx="20.5" cy="28" r="1.4" fill="url(#g3-gold)"/>
        <path d="M27 24 h14 M35 18 l6 6 -6 6" stroke="#ef4444" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M27 24 h14 M35 18 l6 6 -6 6" stroke="#fecaca" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/></g>`,

    'i3-save': `<g filter="url(#g3-sh)">
        <path d="M6 5 H38 L43 10 V43 H6 Z" fill="url(#g3-floppy)" stroke="#0b1530" stroke-width=".8"/>
        <rect x="13" y="5" width="20" height="13" fill="url(#g3-chrome)"/><rect x="26" y="7" width="4.5" height="9" fill="#1e293b"/>
        <rect x="11" y="24" width="27" height="19" rx="1" fill="url(#g3-paper)"/>
        <rect x="11" y="24" width="27" height="4" fill="url(#g3-red)"/>
        <text x="24.5" y="38" text-anchor="middle" font-family="Orbitron, monospace" font-weight="800" font-size="6.5" fill="#1e3a8a">PCF7</text>
        <path d="M6 5 H38 L40 7 H6 Z" fill="#fff" opacity=".3"/></g>`,

    'i3-goals': `<g filter="url(#g3-sh)">
        <path d="M17 3 L24 10 L31 3" stroke="url(#g3-chrome)" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <rect x="3" y="10" width="42" height="31" rx="4" fill="url(#g3-tvcase)"/>
        <rect x="6" y="13" width="29" height="24" rx="5" fill="#0b1220"/>
        <rect x="8" y="15" width="25" height="20" rx="4" fill="url(#g3-screen)"/>
        <g stroke="#f0fdf4" stroke-opacity=".7" stroke-width=".7" fill="none"><rect x="13" y="18" width="15" height="9"/><line x1="16" y1="18" x2="16" y2="27"/><line x1="25" y1="18" x2="25" y2="27"/><line x1="13" y1="22.5" x2="28" y2="22.5"/></g>
        <circle cx="24" cy="25" r="3" fill="#fff" stroke="#0f172a" stroke-width=".6"/>
        <path d="M8 15 h25 v6 q-12 3 -25 0z" fill="url(#g3-gloss)" opacity=".35"/>
        <circle cx="40" cy="18" r="2.3" fill="url(#g3-dark)"/><circle cx="40" cy="25" r="2.3" fill="url(#g3-dark)"/><circle cx="40" cy="32" r="1.3" fill="#ef4444"/>
        <rect x="10" y="41" width="5" height="3" fill="url(#g3-dark)"/><rect x="33" y="41" width="5" height="3" fill="url(#g3-dark)"/></g>`,

    'i3-options': `<g filter="url(#g3-sh)">
        <polygon points="24.00,9.00 27.32,6.33 30.51,7.29 31.78,11.36 33.90,13.10 38.13,13.56 39.71,16.49 37.73,20.27 38.00,23.00 40.67,26.32 39.71,29.51 35.64,30.78 33.90,32.90 33.44,37.13 30.51,38.71 26.73,36.73 24.00,37.00 20.68,39.67 17.49,38.71 16.22,34.64 14.10,32.90 9.87,32.44 8.29,29.51 10.27,25.73 10.00,23.00 7.33,19.68 8.29,16.49 12.36,15.22 14.10,13.10 14.56,8.87 17.49,7.29 21.27,9.27" fill="url(#g3-metal)" stroke="#334155" stroke-width=".8"/>
        <circle cx="24" cy="23" r="9.5" fill="url(#g3-chrome)" stroke="#334155" stroke-width=".8"/>
        <circle cx="24" cy="23" r="5" fill="url(#g3-lens)"/>
        <circle cx="22.3" cy="21.3" r="1.6" fill="#fff" opacity=".85"/>
        <rect x="6" y="40" width="36" height="3" rx="1.5" fill="url(#g3-dark)"/>
        <rect x="6" y="40" width="22" height="3" rx="1.5" fill="url(#g3-gold)"/>
        <circle cx="28" cy="41.5" r="3" fill="url(#g3-chrome)" stroke="#334155" stroke-width=".6"/></g>`,

    'i3-news': `<g filter="url(#g3-sh)">
        <polygon points="9,9 42,6 44,40 11,43" fill="#cbd5e1"/>
        <polygon points="5,8 38,8 38,42 5,42" fill="url(#g3-paper)"/>
        <rect x="8" y="11" width="27" height="6" fill="#111827"/>
        <text x="21.5" y="16" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="700" font-size="5.5" letter-spacing="1" fill="#fff" data-i18n="DIARIO">DIARIO</text>
        <rect x="8" y="20" width="13" height="11" fill="url(#g3-red)"/>
        <g fill="#64748b"><rect x="23" y="20" width="12" height="1.7"/><rect x="23" y="23.5" width="12" height="1.7"/><rect x="23" y="27" width="9" height="1.7"/><rect x="8" y="34" width="27" height="1.7"/><rect x="8" y="37.5" width="20" height="1.7"/></g>
        <path d="M38 8 L38 42 L35 42 Z" fill="#94a3b8" opacity=".5"/></g>`,

    'i3-medic': `<g filter="url(#g3-sh)">
        <rect x="34" y="8" width="32" height="8" rx="3.5" fill="none" stroke="url(#g3-metal)" stroke-width="3.6"/>
        <rect x="24" y="15" width="52" height="33" rx="5" fill="url(#g3-paper)" stroke="#7c8aa0" stroke-width="1.2"/>
        <rect x="24" y="15" width="52" height="33" rx="5" fill="none" stroke="#fff" stroke-width=".7" opacity=".55"/>
        <rect x="24" y="29" width="52" height="2" fill="#94a3b8" opacity=".45"/>
        <path d="M46 21 h8 v6 h6 v8 h-6 v6 h-8 v-6 h-6 v-8 h6 z" fill="url(#g3-red)" stroke="#7f1d1d" stroke-width=".9"/>
        <rect x="26" y="17" width="48" height="11" rx="5" fill="url(#g3-gloss)" opacity=".5"/></g>`,

    'i3-shield': `<g filter="url(#g3-sh)">
        <path d="M50 2 L82 11 V29 C82 43 68 51 50 55 C32 51 18 43 18 29 V11 Z" fill="url(#g3-blue)" stroke="url(#g3-goldH)" stroke-width="2.6"/>
        <path d="M50 6.5 L77 14 V28.5 C77 40 66 47 50 50.5 C34 47 23 40 23 28.5 V14 Z" fill="none" stroke="#fff" stroke-width=".8" opacity=".28"/>
        <path d="M50 2 L82 11 V17 L50 8 L18 17 V11 Z" fill="#fff" opacity=".18"/>
        <path d="M37 27 l9.5 9.5 L64 19" fill="none" stroke="url(#g3-goldH)" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M37 27 l9.5 9.5 L64 19" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>
        <ellipse cx="50" cy="55" rx="20" ry="2.6" fill="#000" opacity=".3"/></g>`,

    'i3-tray': `<g filter="url(#g3-sh)">
        <polygon points="24,20 76,20 86,44 14,44" fill="url(#g3-wood)"/>
        <polygon points="24,20 76,20 73,24 27,24" fill="#3d1f08" opacity=".85"/>
        <g transform="rotate(-4 50 18)">
          <polygon points="32,8 62,6 64,24 34,26" fill="url(#g3-paper)"/>
          <g stroke="#94a3b8" stroke-width="1"><line x1="36" y1="11.5" x2="58" y2="10"/><line x1="36.5" y1="15.5" x2="59" y2="14"/><line x1="37" y1="19.5" x2="52" y2="18.5"/></g></g>
        <g transform="rotate(3 50 20)">
          <polygon points="40,10 72,8 74,28 42,30" fill="url(#g3-paper)"/>
          <g stroke="#94a3b8" stroke-width="1"><line x1="44" y1="13.5" x2="66" y2="12"/><line x1="44.5" y1="17.5" x2="67" y2="16"/><line x1="45" y1="21.5" x2="58" y2="20.8"/></g>
          <circle cx="66" cy="24" r="5" fill="url(#g3-red)" stroke="#7f1d1d" stroke-width=".7"/>
          <path d="M63.5 24 l1.8 1.8 3.4-3.8" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/></g>
        <polygon points="14,44 86,44 86,48 14,48" fill="url(#g3-wood)"/>
        <polygon points="14,44 86,44 82,40.5 18,40.5" fill="url(#g3-wood)"/>
        <rect x="14" y="47.2" width="72" height="1.2" fill="#000" opacity=".3"/>
        <rect x="30" y="42" width="40" height="3.4" rx="1.7" fill="url(#g3-goldH)" stroke="#713f12" stroke-width=".5"/>
        <rect x="14" y="44" width="72" height="2" fill="#fff" opacity=".15"/></g>`,

    /* F-39 (partido interactivo): teclado — los tres oros son Z/X/C,
       las teclas de acción por defecto. */
    'i3-keys': `<g filter="url(#g3-sh)">
        <polygon points="16,14 84,14 89,41 11,41" fill="url(#g3-metal)"/>
        <polygon points="18.5,17 81.5,17 85.6,38 14.4,38" fill="url(#g3-dark)"/>
        ${[0, 1, 2].map(r => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k =>
          `<rect x="${21.5 + k * 6.3 - r * .5}" y="${19.5 + r * 5.6}" width="5.2" height="4.2" rx="1" fill="${r === 2 && k < 3 ? 'url(#g3-gold)' : '#cbd5e1'}" opacity="${r === 2 && k < 3 ? 1 : .82}"/>`).join('')).join('')}
        <rect x="32" y="36" width="36" height="2" rx="1" fill="#cbd5e1" opacity=".7"/>
        <ellipse cx="50" cy="46" rx="27" ry="2.6" fill="#000" opacity=".3"/></g>`
  };

  const viewBox = id => id.match(/exit|save|goals|news|options/) ? '0 0 48 48' : '0 0 100 56';

  const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" class="sprite" aria-hidden="true" focusable="false"><defs>${DEFS}</defs>
    ${Object.entries(SYMBOLS).map(([id, body]) => `<symbol id="${id}" viewBox="${viewBox(id)}">${body}</symbol>`).join('\n')}
  </svg>`;

  function inject() {
    const wrap = document.createElement('div');
    wrap.innerHTML = SPRITE;
    document.body.prepend(wrap.firstElementChild);
  }

  return { inject, viewBox };
})();
