/* =========================================================================
   PC FÚTBOL 7 · REMAKE — GRÁFICOS VECTORIALES
   Iconos de sección, escudos, trofeos y retratos de fallback.
   Los escudos/fotos publicados se cargan localmente desde public/media.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.gfx = (() => {
  let uid = 0;
  const nextId = p => `${p}${++uid}`;

  /* Escudos reales cosechados de Wikimedia (tools/db/export_escudos.py):
     indice de qids con foto publicada. Se carga una vez al arrancar; los
     renders posteriores usan la foto, y sin foto queda el escudo
     procedural de siempre. */
  const ESCUDOS = new Set();
  function upgradePublishedCrests() {
    document.querySelectorAll('svg[data-crest-qid]:not([data-crest-real])').forEach(svg => {
      const qid = svg.getAttribute('data-crest-qid');
      if (!ESCUDOS.has(qid)) return;
      const image = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      image.setAttribute('href', `media/escudos/${qid}.webp`);
      image.setAttribute('x', '4');
      image.setAttribute('y', '4');
      image.setAttribute('width', '92');
      image.setAttribute('height', '106');
      image.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.replaceChildren(image);
      svg.setAttribute('data-crest-real', '');
    });
  }
  fetch('media/escudos/indice.json').then(r => (r.ok ? r.json() : null)).then(idx => {
    if (idx && Array.isArray(idx.qids)) idx.qids.forEach(q => ESCUDOS.add(q));
    upgradePublishedCrests();
  }).catch(() => { /* sin índice publicado: se conserva el escudo procedural */ });

  function shade(hex, pct) {
    const n = parseInt(hex.slice(1), 16);
    const f = pct / 100;
    const adj = c => Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f);
    return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(c => adj(c).toString(16).padStart(2, '0')).join('');
  }

  /* Generador pseudoaleatorio con semilla, para que el público no "baile". */
  function seeded(seed) {
    let s = seed;
    return () => (s = (s * 9301 + 49297) % 233280) / 233280;
  }

  /* ---------------------------------------------------------------------
     SPRITE DE ICONOS
  --------------------------------------------------------------------- */
  const SPRITE = `
<svg xmlns="http://www.w3.org/2000/svg" class="sprite" aria-hidden="true" focusable="false">
  <defs>
  </defs>

  <symbol id="i-chev-right" viewBox="0 0 20 20"><path fill="currentColor" d="M7.3 14.7a1 1 0 0 1 0-1.4L10.6 10 7.3 6.7a1 1 0 0 1 1.4-1.4l4 4a1 1 0 0 1 0 1.4l-4 4a1 1 0 0 1-1.4 0z"/></symbol>
  <symbol id="i-chev-left" viewBox="0 0 20 20"><path fill="currentColor" d="M12.7 5.3a1 1 0 0 1 0 1.4L9.4 10l3.3 3.3a1 1 0 0 1-1.4 1.4l-4-4a1 1 0 0 1 0-1.4l4-4a1 1 0 0 1 1.4 0z"/></symbol>
  <symbol id="i-play" viewBox="0 0 24 24"><path fill="currentColor" d="M8.5 5.8v12.4a.8.8 0 0 0 1.2.7l9.8-6.2a.8.8 0 0 0 0-1.4L9.7 5.1a.8.8 0 0 0-1.2.7z"/></symbol>
  <symbol id="i-speaker" viewBox="0 0 20 20"><path fill="currentColor" d="M3 8h3l4-3v10l-4-3H3z"/><path d="M13 7c1.5 1.5 1.5 4.5 0 6M15.5 5c2.8 2.8 2.8 7.2 0 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></symbol>

  <symbol id="i-results" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 7v6"/><path d="M6.5 8.5h2.5v3H6.5zM15 8.5h2.5v3H15z"/><path d="M9 20h6M12 16v4"/></symbol>
  <symbol id="i-table" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 20.5h17"/><path d="M4.5 20.5V13h5v7.5M9.5 20.5V7h5v13.5M14.5 20.5V15.5h5v5"/><path d="M12 3.5l.8 1.4 1.5.2-1.1 1 .3 1.5-1.5-.7-1.5.7.3-1.5-1.1-1 1.5-.2z" stroke-width="1.2"/></symbol>
  <symbol id="i-calendar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2"/></symbol>
  <symbol id="i-sign" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 12h6"/><path d="M8 17.5c1.4-2 2.4.8 3.8-.6s2.2.6 3.7-1"/></symbol>
  <symbol id="i-staff" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14c2.6.2 4.5 2.4 4.5 5"/></symbol>
  <symbol id="i-squad" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 4 5.5 2.5 10l3 1.2V21h13v-9.8l3-1.2L20 5.5 16 3c-.6 1.6-2.2 2.5-4 2.5S8.6 4.6 8 3z"/><path d="M11 11h2v6"/></symbol>
  <symbol id="i-lineup" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="16" rx="1.5"/><path d="M12 4v16"/><circle cx="12" cy="12" r="2.6"/><path d="M2.5 9h3v6h-3M21.5 9h-3v6h3"/></symbol>
  <symbol id="i-tactics" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6.5" r="2"/><path d="M16 4.5l3.5 3.5M19.5 4.5 16 8"/><path d="M6 9v2.5a4.5 4.5 0 0 0 4.5 4.5H18" stroke-dasharray="2.2 2.2"/><path d="M15.5 13.5 18 16l-2.5 2.5"/></symbol>
  <symbol id="i-scout" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="6.5" cy="15.5" r="3.5"/><circle cx="17.5" cy="15.5" r="3.5"/><path d="M10 15.5h4"/><path d="M3.8 13.2 6 6h3l1 6M20.2 13.2 18 6h-3l-1 6"/></symbol>
  <symbol id="i-cash" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/></symbol>
  <symbol id="i-decisions" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z"/><path d="M15.5 7v10" stroke-dasharray="1.8 1.8"/><path d="M7 10.5h5M7 13.5h3.5"/></symbol>
  <symbol id="i-stadium" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="15.5" rx="9" ry="4"/><path d="M3 15.5V11c0-2.2 4-4 9-4s9 1.8 9 4v4.5"/><ellipse cx="12" cy="15.5" rx="4.5" ry="1.7"/><path d="M5 3v4.5M19 3v4.5M3.5 3h3M17.5 3h3"/></symbol>
  <symbol id="i-exit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/></symbol>
  <symbol id="i-save" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h11l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 1-2z"/><path d="M8 3v5h7V3M7 21v-7h10v7"/></symbol>
  <symbol id="i-goals" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="13" rx="2"/><path d="M8 21h8"/><path d="M10 9l5 2.5-5 2.5z"/></symbol>
  <symbol id="i-news" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h13v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v10a2 2 0 0 1-2 2"/><path d="M7 9h7M7 13h7M7 17h4"/></symbol>
  <symbol id="i-ball" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5l3.8 2.8-1.5 4.4H9.7l-1.5-4.4z"/><path d="M12 3v4.5M15.8 10.3l4.5-1.4M14.3 14.7l2.8 3.8M9.7 14.7l-2.8 3.8M8.2 10.3 3.7 8.9"/></symbol>
</svg>`;

  function injectSprite() {
    const wrap = document.createElement('div');
    wrap.innerHTML = SPRITE.trim();
    document.body.prepend(wrap.firstElementChild);
  }

  const icon = (id, cls = '', vb = '') =>
    `<svg class="${cls}"${vb ? ` viewBox="${vb}"` : ''} aria-hidden="true" focusable="false"><use href="#${id}"></use></svg>`;

  /* ---------------------------------------------------------------------
     ESCUDOS GENÉRICOS (colores del club + siglas)
  --------------------------------------------------------------------- */
  function crest(t, cls = '') {
    const ids = [t && t.id, t && t.club_qid, t && t.qid]
      .map(id => String(id || '').trim().toUpperCase()).filter(id => /^Q\d+$/.test(id));
    const qid = ids.find(id => ESCUDOS.has(id)) || ids[0] || '';
    // Escudo real: va en <image> dentro del propio SVG para que TODOS los
    // selectores y dimensionados existentes (svg) sigan aplicando igual.
    if (qid && ESCUDOS.has(qid)) {
      return `<svg viewBox="0 0 100 114" class="${cls}" data-crest-qid="${qid}" data-crest-real aria-hidden="true" focusable="false"><image href="media/escudos/${qid}.webp" x="4" y="4" width="92" height="106" preserveAspectRatio="xMidYMid meet"/></svg>`;
    }
    const id = nextId('cr');
    const [c1, c2] = t.colors;
    const shield = 'M10 8 H90 V58 C90 86 50 106 50 106 C50 106 10 86 10 58 Z';
    let pat;
    switch (t.pattern) {
      case 'stripes':
        pat = `<rect width="100" height="114" fill="${c2}"/>` + [10, 42, 74].map(x => `<rect x="${x}" width="16" height="114" fill="${c1}"/>`).join('');
        break;
      case 'hoops':
        pat = `<rect width="100" height="114" fill="${c2}"/>` + [8, 36, 76].map(y => `<rect y="${y}" width="100" height="14" fill="${c1}"/>`).join('');
        break;
      case 'half':
        pat = `<rect width="50" height="114" fill="${c1}"/><rect x="50" width="50" height="114" fill="${c2}"/>`;
        break;
      case 'diagonal':
        pat = `<rect width="100" height="114" fill="${c2}"/><polygon points="68,0 94,0 32,114 6,114" fill="${c1}"/>`;
        break;
      case 'band':
        pat = `<rect width="100" height="114" fill="${c1}"/><rect y="72" width="100" height="14" fill="${c2}"/><rect y="20" width="100" height="6" fill="${c2}"/>`;
        break;
      default:
        pat = `<rect width="100" height="114" fill="${c1}"/><path d="M18 14 H82 V58 C82 80 50 96 50 96 C50 96 18 80 18 58 Z" fill="none" stroke="${c2}" stroke-width="3"/>`;
    }
    const rim = t.id === PCF.DATA.userTeam ? '#facc15' : '#e2e8f0';
    return `<svg viewBox="0 0 100 114" class="${cls}" data-crest-qid="${qid}" aria-hidden="true" focusable="false">
      <defs><clipPath id="${id}"><path d="${shield}"/></clipPath></defs>
      <path d="${shield}" fill="#0f172a" stroke="#0f172a" stroke-width="9" stroke-linejoin="round"/>
      <g clip-path="url(#${id})">
        ${pat}
        <rect y="44" width="100" height="20" fill="#0b1226" opacity=".88"/>
        <text x="50" y="59.5" text-anchor="middle" font-family="Rajdhani, sans-serif" font-weight="700" font-size="17" letter-spacing="1.5" fill="#fff">${t.short}</text>
        <path d="M10 8 H90 V34 Q50 44 10 34 Z" fill="#fff" opacity=".18"/>
      </g>
      <path d="${shield}" fill="none" stroke="${rim}" stroke-width="4" stroke-linejoin="round"/>
    </svg>`;
  }

  /* ---------------------------------------------------------------------
     AVATARES VECTORIALES DE FALLBACK (JUGADORES)
  --------------------------------------------------------------------- */
  function grad(id, stops) {
    return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  }

  function crowd(seed, y0, y1, colors) {
    const r = seeded(seed);
    let s = '';
    for (let y = y0; y <= y1; y += 5) {
      for (let x = 2 + (y % 2) * 3; x < 150; x += 6.5) {
        s += `<circle cx="${(x + r() * 2).toFixed(1)}" cy="${(y + r() * 1.5).toFixed(1)}" r="2.1" fill="${colors[Math.floor(r() * colors.length)]}"/>`;
      }
    }
    return s;
  }

  function scene(kind, id) {
    const bg = `<rect width="150" height="100" fill="url(#${id}bg)"/>`;
    switch (kind) {
      case 'clinic':
        return {
          defs: grad(`${id}bg`, [[0, '#e6f2f6'], [1, '#a9c8d3']]),
          body: bg + `<rect x="16" y="14" width="22" height="22" rx="3" fill="#fff"/><rect x="24" y="17" width="6" height="16" fill="#dc2626"/><rect x="19" y="22" width="16" height="6" fill="#dc2626"/>
            <rect x="108" y="16" width="32" height="56" rx="2" fill="#f8fafc" stroke="#94a3b8"/><line x1="108" y1="34" x2="140" y2="34" stroke="#94a3b8"/><line x1="108" y1="52" x2="140" y2="52" stroke="#94a3b8"/>
            <rect x="113" y="25" width="5" height="9" rx="1" fill="#60a5fa"/><rect x="121" y="27" width="5" height="7" rx="1" fill="#f59e0b"/><rect x="129" y="24" width="5" height="10" rx="1" fill="#34d399"/>
            <rect x="114" y="43" width="7" height="9" rx="1" fill="#e2e8f0"/><rect x="124" y="45" width="9" height="7" rx="1" fill="#fca5a5"/>`
        };
      case 'pitch':
        return {
          defs: grad(`${id}bg`, [[0, '#5b9cf0'], [0.38, '#bcd8f7'], [0.39, '#2f3d55'], [0.6, '#2f3d55'], [0.61, '#1f9d4c'], [1, '#157a3a']]),
          body: bg + crowd(7, 42, 58, ['#f8fafc', '#dc2626', '#fbbf24', '#60a5fa', '#e5e7eb', '#dc2626'])
            + `<rect y="61" width="150" height="39" fill="#1f9d4c"/>` + [0, 30, 60, 90, 120].map(x => `<rect x="${x}" y="61" width="15" height="39" fill="#22a855"/>`).join('')
            + `<line x1="0" y1="72" x2="150" y2="72" stroke="#ecfdf5" stroke-opacity=".6" stroke-width="1.2"/>`
        };
      case 'stadium':
        return {
          defs: grad(`${id}bg`, [[0, '#0b1a45'], [0.5, '#1f3b84'], [0.51, '#7f1d1d'], [1, '#450a0a']]),
          body: bg + [56, 64, 72, 80, 88, 96].map((y, i) => `<rect y="${y}" width="150" height="4" fill="${i % 2 ? '#b91c1c' : '#f1f5f9'}" opacity="${i % 2 ? 1 : 0.55}"/>`).join('')
            + `<circle cx="20" cy="12" r="16" fill="#fef9c3" opacity=".18"/><circle cx="130" cy="12" r="16" fill="#fef9c3" opacity=".18"/>
               <rect x="12" y="6" width="16" height="8" rx="1.5" fill="#fef9c3"/><rect x="19" y="14" width="2" height="38" fill="#94a3b8"/>
               <rect x="122" y="6" width="16" height="8" rx="1.5" fill="#fef9c3"/><rect x="129" y="14" width="2" height="38" fill="#94a3b8"/>`
        };
      case 'gym':
        return {
          defs: grad(`${id}bg`, [[0, '#4b5563'], [1, '#1f2937']]),
          body: bg + `<g stroke="#b7791f" stroke-width="2.2">${[8, 34].map(x => `<line x1="${x}" y1="6" x2="${x}" y2="100"/>`).join('')}${[14, 24, 34, 44, 54, 64, 74].map(y => `<line x1="8" y1="${y}" x2="34" y2="${y}"/>`).join('')}</g>
            <circle cx="124" cy="22" r="11" fill="#f8fafc" stroke="#111827" stroke-width="2"/><path d="M124 15 V22 L129 25" stroke="#111827" stroke-width="1.6" fill="none"/>
            <rect x="104" y="58" width="40" height="3" fill="#9ca3af"/><rect x="104" y="54" width="6" height="11" rx="1" fill="#111827"/><rect x="138" y="54" width="6" height="11" rx="1" fill="#111827"/>`
        };
      default: // office
        return {
          defs: grad(`${id}bg`, [[0, '#3a5a8c'], [1, '#1b2d4f']]),
          body: bg + `<rect x="104" y="10" width="36" height="46" rx="2" fill="#9ccaf2"/>
            <g stroke="#5b7fae" stroke-width="1.4">${[16, 22, 28, 34, 40, 46, 52].map(y => `<line x1="104" y1="${y}" x2="140" y2="${y}"/>`).join('')}</g>
            <rect x="104" y="10" width="36" height="46" rx="2" fill="none" stroke="#e2e8f0" stroke-width="2"/>
            <rect x="8" y="34" width="34" height="3" fill="#7c5a3a"/>
            <rect x="11" y="22" width="5" height="12" fill="#b91c1c"/><rect x="17" y="25" width="4" height="9" fill="#1d4ed8"/>
            <rect x="22" y="20" width="6" height="14" fill="#f59e0b"/><path d="M32 34 h8 l-1 -3 h-2 v-4 a3 3 0 0 0 2 -3 h-6 a3 3 0 0 0 2 3 v4 h-2z" fill="#e5e7eb"/>`
        };
    }
  }

  const HAIR = {
    short: '<path d="M59.5 42 C58 26 66 21.5 75 21.5 C85 21.5 92 26 90.5 42 C89 35 86 31 80 30 C74 32.5 66 32 62.5 30.5 C60.5 33.5 60 37 59.5 42 Z"/>',
    side: '<path d="M59 41 C57 25 68 20.5 77 21 C87 21.5 93 28 91 41 C89.5 33 85 29.5 78 29.5 C72 30 66 31.5 62 30 C60 33 59.5 37 59 41 Z"/>',
    bald: '<path d="M59.6 47 C59 40 59.5 35.5 61.5 33 L63.2 46 Z"/><path d="M90.4 47 C91 40 90.5 35.5 88.5 33 L86.8 46 Z"/>',
    buzz: '<path d="M60 40 C59 27 67 23.5 75 23.5 C83 23.5 91 27 90 40 C88 33 83 30 75 30 C67 30 62 33 60 40 Z" opacity=".85"/>',
    long: '<path d="M59 45 C56 24 94 24 91 45 C88.5 35 82 30 73 31.5 C66 33 61.5 38 59 45 Z"/>',
    curly: '<path d="M59.5 42 C58 28 66 23 75 23 C84 23 92 28 90.5 42 C88 34 82 31 75 31 C68 31 62 34 59.5 42 Z"/>'
      + [[60, 36], [62, 29], [67, 24.5], [73, 22.5], [79, 22.5], [85, 25], [89, 30], [90.5, 37]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('')
  };

  function avatar(look, tight = false) {
    const id = nextId('av');
    const L = look;
    const skin = L.skin, skinD = shade(skin, -16), hair = L.hairColor;
    const acc = new Set(L.acc || []);
    const out = L.color, outD = shade(out, -22), outL = shade(out, 25);
    const sc = scene(L.scene, id);

    const back = L.hair === 'long' ? `<path d="M55 46 C52 22 98 22 95 46 L99 82 C88 90 62 90 51 82 Z" fill="${hair}"/>` : '';
    const torso = `<path d="M20 100 C22 80 45 70 75 70 C105 70 128 80 130 100 Z" fill="${out}"/>`;
    const neck = `<path d="M67 56 H83 V71 C79 75 71 75 67 71 Z" fill="${skinD}"/>`;

    let outfit = '';
    switch (L.outfit) {
      case 'suit':
        outfit = `<path d="M63 71 L75 93 L87 71 Z" fill="#f1f5f9"/>
          <path d="M72.5 74 H77.5 L79.5 90 L75 95 L70.5 90 Z" fill="${L.tie || '#b91c1c'}"/>
          <path d="M62 71 L72 87 L66 89 L56 76 Z" fill="${outD}"/><path d="M88 71 L78 87 L84 89 L94 76 Z" fill="${outD}"/>
          <path d="M75 94 V100" stroke="${outD}" stroke-width="1.5"/>
          <circle cx="101" cy="85" r="3" fill="#d4142a" stroke="#f8fafc" stroke-width="1"/>`;
        break;
      case 'tracksuit':
        outfit = `<path d="M62 70 C66 77 84 77 88 70 L88 74 C84 81 66 81 62 74 Z" fill="${outL}"/>
          <path d="M75 79 V100" stroke="${outD}" stroke-width="2"/>
          <path d="M33 87 L50 75 M117 87 L100 75" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/>
          <circle cx="98" cy="86" r="3" fill="#f8fafc"/>`;
        break;
      case 'coat':
        outfit = `<path d="M64 71 L75 88 L86 71 Z" fill="#93c5fd"/>
          <path d="M62 71 L72 92 L66 100 L58 100 L55 76 Z" fill="#e2e8f0"/><path d="M88 71 L78 92 L84 100 L92 100 L95 76 Z" fill="#e2e8f0"/>
          <path d="M75 88 V100" stroke="#cbd5e1" stroke-width="1.5"/><rect x="98" y="84" width="10" height="2" fill="#64748b"/>`;
        break;
      case 'polo':
        outfit = `<path d="M63 70 L70 79 L75 73 L80 79 L87 70 Z" fill="${outL}"/>
          <path d="M75 73 V86" stroke="${outD}" stroke-width="1.5"/><circle cx="75" cy="78" r="1" fill="${outD}"/><circle cx="75" cy="83" r="1" fill="${outD}"/>
          <path d="M23 93 H127" stroke="#e5e7eb" stroke-width="3" opacity=".85"/>`;
        break;
      case 'sweater':
        outfit = `<path d="M66 70 L71 77 L75 72 L79 77 L84 70 Z" fill="#e2e8f0"/>
          <path d="M63 70 C66 78 84 78 87 70" fill="none" stroke="${outD}" stroke-width="3"/>`;
        break;
      default:
        outfit = '';
    }

    const head = `<ellipse cx="60.5" cy="45" rx="3.2" ry="5" fill="${skin}"/><ellipse cx="89.5" cy="45" rx="3.2" ry="5" fill="${skin}"/>
      <ellipse cx="75" cy="43" rx="15" ry="18" fill="${skin}"/>`;

    const brow = shade(hair, L.hair === 'bald' ? -20 : -10);
    let face = '';
    if (acc.has('beard')) face += `<path d="M60 46 C61 60 68 62.5 75 62.5 C82 62.5 89 60 90 46 C88 54 84 58.5 75 59 C66 58.5 62 54 60 46 Z" fill="${hair}"/>`;
    face += `<path d="M66 38.5 L72 37.5 M78 37.5 L84 38.5" stroke="${brow}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="69" cy="44.5" r="1.7" fill="#1f2937"/><circle cx="81" cy="44.5" r="1.7" fill="#1f2937"/>
      <path d="M75 46 C74 49.5 73 51.5 75.5 52" fill="none" stroke="${skinD}" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M70 55.5 Q75 59 80 55.5" fill="none" stroke="#7f1d1d" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="65.5" cy="50" rx="2.6" ry="1.5" fill="#f87171" opacity=".2"/><ellipse cx="84.5" cy="50" rx="2.6" ry="1.5" fill="#f87171" opacity=".2"/>`;
    if (acc.has('mustache')) face += `<path d="M69 53.5 C72 51.5 74 52 75 53 C76 52 78 51.5 81 53.5 C78 55.2 76 54.6 75 54 C74 54.6 72 55.2 69 53.5 Z" fill="${hair}"/>`;

    const hairFront = acc.has('helmet') ? '' : `<g fill="${hair}">${HAIR[L.hair] || HAIR.short}</g>`;

    let gear = '';
    if (acc.has('glasses')) gear += `<g fill="#fff" fill-opacity=".15" stroke="#111827" stroke-width="1.4"><rect x="63.5" y="41" width="10" height="7.5" rx="2.6"/><rect x="76.5" y="41" width="10" height="7.5" rx="2.6"/></g><path d="M73.5 44.5 H76.5" stroke="#111827" stroke-width="1.4"/>`;
    if (acc.has('stethoscope')) gear += `<path d="M65 73 C60 86 64 95 71 96" fill="none" stroke="#334155" stroke-width="2.5"/><path d="M85 73 C90 84 88 92 82 95" fill="none" stroke="#334155" stroke-width="2.5"/><circle cx="72" cy="96" r="3.4" fill="#94a3b8" stroke="#334155" stroke-width="1.5"/>`;
    if (acc.has('whistle')) gear += `<path d="M67 73 C68 84 72 89 75 90 C78 89 82 84 83 73" fill="none" stroke="#facc15" stroke-width="1.3"/><rect x="72" y="89" width="9" height="5" rx="2.2" fill="#cbd5e1" stroke="#475569" stroke-width=".8"/>`;
    if (acc.has('cap')) gear += `<path d="M59 39 C58 22 92 22 91 39 Z" fill="#1d4ed8"/><path d="M60 38 C70 36 92 36 100 39.5 C93 41.5 70 41 60 40 Z" fill="#1e3a8a"/><circle cx="75" cy="24.5" r="1.6" fill="#1e3a8a"/>`;
    if (acc.has('helmet')) gear += `<path d="M57.5 39 C57 19 93 19 92.5 39 Z" fill="#facc15"/><rect x="54" y="37" width="42" height="4.5" rx="2" fill="#eab308"/><path d="M75 21 V37" stroke="#eab308" stroke-width="3"/>`;
    if (acc.has('headset')) gear += `<path d="M58.5 44 C58 17 92 17 91.5 44" fill="none" stroke="#111827" stroke-width="2.8"/><rect x="54.5" y="39" width="7" height="12" rx="3" fill="#111827"/><rect x="88.5" y="39" width="7" height="12" rx="3" fill="#111827"/><path d="M58 50 C59 58 64 60.5 69 59.5" fill="none" stroke="#111827" stroke-width="2"/><circle cx="69.5" cy="59.5" r="1.8" fill="#111827"/>`;

    return `<svg viewBox="${tight ? '27 12 96 70' : '0 0 150 100'}" preserveAspectRatio="xMidYMid slice" class="avatar" aria-hidden="true" focusable="false">
      <defs>${sc.defs}</defs>${sc.body}${back}${torso}${neck}${outfit}${head}${face}${hairFront}${gear}
    </svg>`;
  }

  /* Líneas del campo para la pantalla de alineación (vertical). */
  const pitchLines = () => `<svg class="pitch__lines" viewBox="0 0 68 80" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <g fill="none" stroke="#ecfdf5" stroke-opacity=".7" stroke-width=".5">
      <rect x="2" y="2" width="64" height="76"/><line x1="2" y1="40" x2="66" y2="40"/><circle cx="34" cy="40" r="7"/>
      <rect x="16" y="2" width="36" height="13"/><rect x="16" y="65" width="36" height="13"/>
      <rect x="26" y="2" width="16" height="5"/><rect x="26" y="73" width="16" height="5"/>
    </g><circle cx="34" cy="40" r=".7" fill="#ecfdf5"/>
  </svg>`;

  /* Minicampo del selector de sistemas: las mismas proporciones del pitch
     grande (viewBox 68×80) con líneas simplificadas y los once puntos por
     coordenada x/y. El portero va en oro para leerse de un vistazo. */
  const miniPitch = slots => {
    const dots = slots.map(sl => {
      const gk = sl.pos === 'POR';
      return `<circle cx="${(sl.x * 0.68).toFixed(2)}" cy="${(sl.y * 0.8).toFixed(2)}" r="${gk ? 2.7 : 2.2}" class="fmini__dot${gk ? ' fmini__dot--gk' : ''}"/>`;
    }).join('');
    return `<svg class="fmini__pitch" viewBox="0 0 68 80" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
      <g class="fmini__lines" fill="none" stroke-width=".7">
        <rect x="3" y="3" width="62" height="74"/><line x1="3" y1="40" x2="65" y2="40"/><circle cx="34" cy="40" r="6"/>
        <rect x="17" y="3" width="34" height="11"/><rect x="17" y="66" width="34" height="11"/>
      </g><circle cx="34" cy="40" r=".8" class="fmini__linespot"/>${dots}
    </svg>`;
  };

  /* Los empleados usan las caras aportadas; sin foto, solo iniciales, nunca siluetas. */
  function portrait(e, tight = false) {
    const initials = String(e.name || '').trim().split(/\s+/).slice(0, 2)
      .map(part => part.charAt(0)).join('').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/gi, '').toUpperCase() || '?';
    const photo = typeof e.photo === 'string' && /^media\/staff\/[a-z0-9_-]+\/\d{2}\.webp$/i.test(e.photo)
      ? e.photo : '';
    const img = photo
      ? `<img class="portrait__photo" src="${photo}" alt="" loading="lazy" decoding="async" onerror="this.parentElement.classList.remove('portrait--photo');this.remove()">`
      : '';
    return `<span class="portrait${photo ? ' portrait--photo' : ''}"><span class="portrait__initials" aria-hidden="true">${initials}</span>${img}</span>`;
  }


  /* Flecha curva en órbita alrededor del balón, como en el botón SEGUIR de PC Fútbol 7.
     Devuelve dos capas: la cola, que pasa POR DETRÁS del balón, y la parte delantera
     con la punta, que pasa POR DELANTE y proyecta su sombra sobre él. */
  function swoosh() {
    const id = nextId('sw');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cx = 50, cy = 57, rx = 43, ry = 23, tilt = -14 * Math.PI / 180;
    const pt = deg => {
      const t = deg * Math.PI / 180;
      const x = rx * Math.cos(t), y = ry * Math.sin(t);
      return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)];
    };
    const f = ([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`;
    // Banda entre dos ángulos con grosor variable w(u)
    function band(a0, a1, w0, w1, n = 36) {
      const L = [], R = [];
      for (let k = 0; k <= n; k++) {
        const u = k / n, deg = a0 + (a1 - a0) * u;
        const [x, y] = pt(deg), [x2, y2] = pt(deg + Math.sign(a1 - a0) * 0.5);
        let tx = x2 - x, ty = y2 - y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        const w = w0 + (w1 - w0) * Math.pow(u, 0.75);
        L.push([x - ty * w / 2, y + tx * w / 2]);
        R.push([x + ty * w / 2, y - tx * w / 2]);
      }
      return { L, R };
    }
    // Cola trasera: de arriba a la izquierda (detrás del balón) hasta el borde izquierdo
    const back = band(255, 178, 0.4, 1.2, 24);
    const dBack = `M${back.L.map(f).join(' L')} L${back.R.reverse().map(f).join(' L')} Z`;
    // Parte delantera: rodea el balón por debajo y acaba en punta hacia la derecha
    const A1 = -12;
    const front = band(178, A1, 1.2, 9.7);
    const [ex, ey] = pt(A1), [fx, fy] = pt(A1 - 0.5);
    let tx = fx - ex, ty = fy - ey; const l = Math.hypot(tx, ty); tx /= l; ty /= l;
    const half = 9.5, len = 13;
    const tip = [ex + tx * len, ey + ty * len];
    const bl = [ex - ty * half, ey + tx * half], br = [ex + ty * half, ey - tx * half];
    const dFront = `M${front.L.map(f).join(' L')} L${f(bl)} L${f(tip)} L${f(br)} L${front.R.slice().reverse().map(f).join(' L')} Z`;
    const hl = `M${front.L.slice(8).map(([x, y]) => f([x, y + .9])).join(' L')}`;
    const shine = reduce ? '' : '<animateTransform attributeName="gradientTransform" type="translate" values="-1 0;1.3 0" dur="1.8s" repeatCount="indefinite"/>';

    const backSvg = `<svg class="play-swoosh play-swoosh--back" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs><linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b45309"/><stop offset="1" stop-color="#7c2d12"/></linearGradient></defs>
      <path d="${dBack}" fill="url(#${id}b)" stroke="#5a1f0a" stroke-width=".7" stroke-linejoin="round"/>
    </svg>`;

    const frontSvg = `<svg class="play-swoosh play-swoosh--front" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2=".4">
          <stop offset="0" stop-color="#fde68a"/><stop offset=".45" stop-color="#f59e0b"/><stop offset="1" stop-color="#c2410c"/>
        </linearGradient>
        <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>${shine}
        </linearGradient>
        <clipPath id="${id}c"><circle cx="50" cy="50" r="33.3"/></clipPath>
        <filter id="${id}bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.8"/></filter>
        <filter id="${id}f" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="1.4" stdDeviation="1" flood-color="#000" flood-opacity=".6"/></filter>
      </defs>
      <!-- sombra que la flecha proyecta sobre el balón -->
      <g clip-path="url(#${id}c)"><path d="${dFront}" transform="translate(0 -4.5)" fill="#000" opacity=".42" filter="url(#${id}bl)"/></g>
      <g filter="url(#${id}f)">
        <path d="${dFront}" fill="url(#${id}g)" stroke="#7c2d12" stroke-width="1" stroke-linejoin="round"/>
        <path d="${dFront}" fill="url(#${id}s)" opacity=".7"/>
        <path d="${hl}" fill="none" stroke="#fff7d6" stroke-opacity=".75" stroke-width="1" stroke-linecap="round"/>
      </g>
    </svg>`;
    return { back: backSvg, front: frontSvg };
  }

  return { injectSprite, icon, crest, avatar, portrait, pitchLines, miniPitch, swoosh };
})();
