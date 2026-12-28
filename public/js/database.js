/* =========================================================================
   PC FÚTBOL 7 · REMAKE — BASE DE DATOS
   Club → ficha del club → plantilla → ficha de jugador / entrenador.
   Todo depende de la TEMPORADA elegida arriba a la derecha: plantilla, edad,
   descripción técnica, trayectoria, palmarés y estadísticas cambian con ella.
   Datos reales: PCF.world.addDB({...}) (formato en js/world.js).
   Sin datos reales, se usan DATOS DE EJEMPLO inventados (interruptor en la barra).
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.database = (() => {
  let api = null, root = null, visible = false;
  const st = { season: '', country: 'ES', tier: 1, view: 'clubs', club: '', player: '', coach: '', page: 'datos', demo: true };

  /* Fotos reales de jugadores: indice de qids publicado por
     tools/db/export_player_photos.py. Se carga una vez; al llegar repinta
     si la pantalla esta visible para que aparezcan sin recargar. */
  let FOTOS = null;
  fetch('media/jugadores/indice.json').then(r => (r.ok ? r.json() : null)).then(idx => {
    if (idx && idx.qids) { FOTOS = new Set(idx.qids); if (typeof visible !== 'undefined' && visible) render(); }
  }).catch(() => { /* sin fotos publicadas: se queda el avatar SVG */ });
  const DEMO_KEY = 'pcf7-db-ejemplo';
  const NOTE_KEY = 'pcf7-db-notas-';
  const W = () => PCF.world;
  const D = () => PCF.DATA;
  const yearOf = s => parseInt(s, 10) || 0;
  /* Temporada anterior en formato de registro ('2010/2011' -> '2009/2010'). */
  const prevSeasonKey = sk => {
    const m = String(sk).match(/^(\d{4})\/(\d{4})$/);
    return m ? `${+m[1] - 1}/${+m[2] - 1}` : null;
  };
  const shortSeason = s => { const m = String(s).match(/^(\d{4})\D+(\d{2,4})$/); return m ? m[1].slice(2) + '/' + m[2].slice(-2) : s; };
  const POS_NAME = { POR: 'Portero', DEF: 'Defensa', MED: 'Centrocampista', DEL: 'Delantero' };
  /* Posiciones finas FIFA (clave pf del pack): nombre localizable y arquetipo
     de flechas. Si el jugador tiene varias (pf2) se muestran todas. */
  const PF_NAME = {
    GK: 'Portero', RB: 'Lateral derecho', CB: 'Defensa central', LB: 'Lateral izquierdo',
    RWB: 'Carrilero derecho', LWB: 'Carrilero izquierdo', CDM: 'Pivote defensivo',
    CM: 'Mediocentro', RM: 'Interior derecho', LM: 'Interior izquierdo', CAM: 'Mediapunta',
    RW: 'Extremo derecho', LW: 'Extremo izquierdo', CF: 'Segundo delantero', ST: 'Delantero centro'
  };
  const PF_ARCH = {
    GK: 'portero', RB: 'lateralR', LB: 'lateralL', RWB: 'lateralR', LWB: 'lateralL',
    CB: 'central', CDM: 'pivote', CM: 'interior', RM: 'extremoR', LM: 'extremoL',
    CAM: 'mediapunta', RW: 'extremoR', LW: 'extremoL', CF: 'delantero', ST: 'delantero'
  };
  /* Lista de posiciones finas del jugador: pf (+pf2 cuando el pipeline la
     traiga). Acepta string o array por compatibilidad. */
  const pfList = pl => {
    const out = [];
    [pl && pl.pf, pl && pl.pf2].flat().forEach(x => {
      (Array.isArray(x) ? x : [x]).forEach(v => { if (v && !out.includes(v)) out.push(v); });
    });
    return out;
  };
  const POS_COL = { POR: '#84cc16', DEF: '#f97316', MED: '#ef4444', DEL: '#b91c1c' };
  /* Chips de demarcación estilo FIFA: color por grupo (portero amarillo,
     defensa azul, medio verde, ataque rojo). La principal va maciza y las
     secundarias translúcidas — se lee de un vistazo dónde es dueño y dónde
     solo apaña. */
  const PF_GROUP = {
    GK: 'gk', RB: 'df', CB: 'df', LB: 'df', RWB: 'df', LWB: 'df',
    CDM: 'md', CM: 'md', RM: 'md', LM: 'md', CAM: 'md',
    RW: 'at', LW: 'at', CF: 'at', ST: 'at'
  };
  const pfChips = pl => {
    const list = pfList(pl);
    if (!list.length) return E(api.t(POS_NAME[pl.pos] || '—')).toUpperCase();
    const chips = list.map((x, i) =>
      `<span class="dbpos dbpos--${PF_GROUP[x] || 'md'}${i ? ' dbpos--alt' : ''}" title="${E(api.t(PF_NAME[x] || x))}">${E(api.t(PF_NAME[x] || x)).toUpperCase()}</span>`
    ).join('');
    if (list.length < 2) return chips;
    const g = PF_GROUP[list[0]] || 'md';
    return chips + `<span class="dbpos-legend"><span><i class="lg-p lg-${g}"></i>${E(api.t('Principal'))}</span><span><i class="lg-s"></i>${E(api.t('Secundaria'))}</span></span>`;
  };

  /* ---------- generador de datos de EJEMPLO (inventados, deterministas) ---------- */
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = hash(seed); return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const FIRST = ['Álvaro', 'Borja', 'Carlos', 'David', 'Emilio', 'Fabián', 'Gonzalo', 'Héctor', 'Íñigo', 'Jorge', 'Kike', 'Luis', 'Mario', 'Nacho', 'Óscar', 'Pablo', 'Raúl', 'Sergio', 'Tomás', 'Unai', 'Víctor', 'Xavi'];
  const LAST = ['Alcaraz', 'Bermejo', 'Calvo', 'Duarte', 'Esteban', 'Fuentes', 'Gallardo', 'Herrero', 'Ibáñez', 'Jurado', 'Lozano', 'Marín', 'Nieto', 'Ochoa', 'Prieto', 'Quesada', 'Riaño', 'Soto', 'Tejero', 'Urrutia', 'Vidal', 'Zamora'];
  const PLACES = ['Santander', 'Valencia', 'Sevilla', 'Bilbao', 'Zaragoza', 'Vigo', 'Málaga', 'Gijón', 'Murcia', 'Valladolid'];
  const SLOTS = [['POR', 1], ['POR', 13], ['DEF', 2], ['DEF', 3], ['DEF', 4], ['DEF', 5], ['DEF', 12], ['DEF', 15], ['MED', 6], ['MED', 8], ['MED', 10], ['MED', 11], ['MED', 14], ['MED', 18], ['DEL', 7], ['DEL', 9], ['DEL', 19], ['DEL', 20]];
  const FORMS = ['4-4-2 Rombo', '4-3-3', '5-3-2', '4-4-2', '3-4-3'];
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const ex = txt => `${txt}`; // marca de texto de ejemplo

  const teamOf = (id, season) => {
    const lg = W().find(season, st.country, st.tier);
    return (lg && lg.teams.find(t => t.id === id)) || (D().teams || []).find(t => t.id === id) || { id, name: id, short: id, colors: ['#64748b', '#f8fafc'], pattern: 'solid' };
  };

  function demoPlayer(clubId, idx, season) {
    const r = rng(clubId + ':p' + idx);
    const [pos, num] = SLOTS[idx];
    const realD = clubId === D().userTeam && season === D().season ? D().squad.find(p => p.pos === pos && p.num === num) : null;
    const birthYear = 1962 + Math.floor(r() * 17), month = 1 + Math.floor(r() * 12), day = 1 + Math.floor(r() * 28);
    const f = pick(r, FIRST), l1 = pick(r, LAST), l2 = pick(r, LAST);
    const name = realD ? realD.name : `${f} ${l1.toUpperCase()} ${l2}`;
    return { id: `${clubId}-d${idx}`, demo: true, name, short: realD ? realD.short : l1, pos, num, birthYear, month, day,
      place: pick(r, PLACES), height: 168 + Math.floor(r() * 26), weight: 64 + Math.floor(r() * 24), debut: birthYear + 18 + Math.floor(r() * 3), r };
  }

  function demoSquadIds(clubId, season) {
    const y = yearOf(season);
    return SLOTS.map((_, i) => demoPlayer(clubId, i, season)).filter(p => y - p.birthYear >= 18 && y - p.birthYear <= 38).map(p => p.id);
  }

  function fromDemo(id, season) {
    const m = /^(.+)-d(\d+)$/.exec(id);
    if (!m) return null;
    const clubId = m[1], i = Number(m[2]), y = yearOf(season);
    const p = demoPlayer(clubId, i, season);
    const rs = rng(id + season);
    const career = [];
    for (let yy = p.debut; yy <= y; yy++) {
      const rr = rng(id + 'c' + yy);
      career.push({ season: `${yy}/${yy + 1}`, team: yy < y - 2 && rr() < .5 ? pick(rr, ['Rayo Alcobendas', 'C.D. Norte', 'Real Unión B', 'Atlético Sur']) : teamOf(clubId, season).name, div: pick(rr, ['1', '1', '2', '2B']), pj: 6 + Math.floor(rr() * 30), gol: p.pos === 'POR' ? 0 : Math.floor(rr() * (p.pos === 'DEL' ? 18 : 6)) });
    }
    const pj = 8 + Math.floor(rs() * 30), tit = Math.min(pj, Math.floor(pj * (.5 + rs() * .5)));
    const zone = { POR: [50, 92], DEF: [pick(rs, [22, 50, 78]), 74], MED: [pick(rs, [30, 50, 70]), 50], DEL: [pick(rs, [35, 50, 65]), 22] }[p.pos];
    return {
      id, demo: true, name: p.name, short: p.short, pos: p.pos, num: p.num, club: clubId,
      born: { date: `${p.birthYear}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`, place: `${p.place} (España)` },
      nationality: 'España', international: i % 5 === 0 ? 'Internacional absoluto' : 'No internacional', from: i % 3 === 0 ? 'Cantera' : `${pick(p.r, PLACES)} (${String(y - 1 - Math.floor(p.r() * 3)).slice(2)})`,
      height: (p.height / 100).toFixed(2).replace('.', ',') + ' m.', weight: p.weight + ' kg.',
      career, honours: p.r() < .5 ? [{ season: p.debut + 4, title: 'Título de ejemplo', club: teamOf(clubId, season).name }] : [],
      caps: i % 5 === 0 ? [{ season: `${y}/${y + 1}`, team: 'Selección de ejemplo', pj: 3 + Math.floor(rs() * 8), gol: p.pos === 'DEL' ? 2 : 0 }] : [],
      trivia: [{ from: p.debut + '/' + (p.debut + 1), text: ex('Anécdota de ejemplo de sus primeros años como profesional.') }, { from: `${y}/${y + 1}`, text: ex(`Anécdota de ejemplo de la temporada ${season}.`) }],
      status: rs() < .12 ? 'new' : rs() < .06 ? 'up' : rs() < .05 ? 'down' : 'cont',
      tecnicas: ex(`Texto de ejemplo (${season}). Aquí va la descripción técnica del jugador en esa temporada: sus cualidades, cómo se mueve por el campo y en qué debe mejorar.`),
      zone, stats: { pj, tit, min: tit * 85 + (pj - tit) * 22, gol: p.pos === 'POR' ? 0 : Math.floor(rs() * (p.pos === 'DEL' ? 20 : 7)), asi: Math.floor(rs() * 9), ama: Math.floor(rs() * 11), roj: Math.floor(rs() * 3), media: (5.4 + rs() * 2.8).toFixed(1).replace('.', ',') }
    };
  }

  function demoCoach(clubId, season) {
    const r = rng(clubId + ':coach');
    const y = yearOf(season), rs = rng(clubId + 'c' + season);
    const name = `${pick(r, FIRST)} ${pick(r, LAST).toUpperCase()} ${pick(r, LAST)}`;
    const w = 8 + Math.floor(rs() * 16), d = 6 + Math.floor(rs() * 10), l = 38 - w - d;
    return {
      id: `${clubId}-dc`, demo: true, name, club: clubId, born: { date: `${y - 40 - Math.floor(r() * 18)}-03-12`, place: `${pick(r, PLACES)} (España)` }, nationality: 'España',
      sistemas: ex(`Texto de ejemplo (${season}). Suele utilizar un ${pick(rs, FORMS)}. Aquí se describe el estilo de juego del entrenador esa temporada: presión, contragolpe, juego por bandas…`),
      declaraciones: [ex(`Declaración de ejemplo de la temporada ${season}.`), ex('Otra declaración de ejemplo.')],
      trivia: [{ from: y - 10, text: ex('Anécdota de ejemplo de su etapa como jugador.') }, { from: y, text: ex(`Anécdota de ejemplo de la temporada ${season}.`) }],
      honours: [{ season: y - 3, title: 'Ascenso de ejemplo', club: teamOf(clubId, season).name }],
      last: { pj: 38, g: w, e: d, p: l, pos: 1 + Math.floor(rs() * 12) },
      career: { player: [{ season: `${y - 24}/${y - 23}`, team: 'C.D. Norte', div: '2B', pj: 20, gol: 3 }, { season: `${y - 20}/${y - 19}`, team: 'Real Unión B', div: '2', pj: 31, gol: 1 }],
        coach: [{ season: `${y - 4}/${y - 3}`, team: 'C.D. Norte', div: '2B', pos: 4, com: 'Ascenso de ejemplo.' }, { season: `${y - 1}/${y}`, team: teamOf(clubId, season).name, div: '1', pos: 9, com: '—' }] }
    };
  }

  /* ---------- acceso a datos: reales primero, ejemplo después ---------- */
  const realClub = (id, season) => { const c = W().db().clubs[id]; return c ? { ...c, ...(c.seasons && c.seasons[season]) } : null; };

  function clubInfo(id, season) {
    const tm = teamOf(id, season), rc = realClub(id, season) || {};
    const r = rng(id), y = yearOf(season), rs = rng(id + season);
    const demo = st.demo && !rc.president;
    const d = D();
    return {
      id, team: tm, name: rc.name || tm.name, demo,
      president: rc.president || (demo ? `${pick(r, FIRST)} ${pick(r, LAST)}` : ''), founded: rc.founded || (demo ? 1900 + Math.floor(r() * 25) : ''),
      budget: rc.budget || (demo ? `${1500 + Math.floor(rs() * 4200)} m.` : ''), members: rc.members || (demo ? `${(8 + Math.floor(rs() * 40)) * 1000}`.replace(/(\d)(\d{3})$/, '$1.$2') : ''),
      sponsor: rc.sponsor || (demo ? 'PATROCINADOR DE EJEMPLO' : ''),
      stadium: rc.stadium || tm.stadium || '', capacity: rc.capacity || (id === d.userTeam && season === d.season ? d.stadiumCapacity : (demo ? 14000 + Math.floor(rs() * 60000) : '')),
      stadiumFounded: rc.stadiumFounded || (demo ? 1920 + Math.floor(r() * 60) : ''), pitch: rc.pitch || (demo ? `${100 + Math.floor(rs() * 6)}x${66 + Math.floor(rs() * 4)}` : ''),
      nick: rc.nick || '', cf: rc.cf || null,
      honours: honoursOf(rc.cf, season), rc, y
    };
  }

  /* Conserva los nombres oficiales de trayectoria y procedencia; packboot
     solo normaliza alias que quedaron guardados en partidas antiguas. */
  const aliasClubName = n => (PCF.packboot && PCF.packboot.alias ? PCF.packboot.alias(n) : n);
  const fmtSeason = yy => (PCF.perfil && PCF.perfil.seasonFmt ? PCF.perfil.seasonFmt(yy) : String(yy));

  /* Trayectoria real del jugador (hechos tr inyectados por export_facts,
     ya filtrados al pasado de la temporada del pack): resuelve las filas
     compactas [año, idxClub, idxDiv, partidos, goles] contra los
     diccionarios del propio jugador. -1 = dato desconocido: se muestra
     '—' y nunca se inventa. Reciente primero, como el palmarés. */
  function trRowsOf(p) {
    const tr = p.tr;
    if (!tr || !Array.isArray(tr.r) || !Array.isArray(tr.c)) return [];
    return tr.r.map(([y, ci, di, a, g, cal]) => ({
      y, cal: !!cal, team: aliasClubName(tr.c[ci] || ''),
      div: di >= 0 && Array.isArray(tr.d) ? (tr.d[di] || '') : '',
      pj: a >= 0 ? a : '—', gol: g >= 0 ? g : '—'
    })).sort((a, b) => b.y - a.y);
  }

  /* Palmarés real del jugador por membresía en plantillas campeonas
     (hechos pal inyectados por export_facts, ya filtrados al pasado de la
     temporada del pack): títulos de club ganados por plantillas en las que
     el jugador estaba — sin umbral de partidos, stat_club tiene huecos
     sistemáticos y la membresía es la verdad disponible. Resuelve las
     filas compactas [año, comp, idxClub, cat, cal?] contra los diccionarios
     del propio jugador; nombres oficiales, reciente primero. */
  function palRowsOf(p) {
    const pal = p.pal;
    if (!pal || !Array.isArray(pal.t) || !Array.isArray(pal.c)) return [];
    const cn = pal.cn || {};
    return pal.t.map(([y, comp, ci, cat, cal]) => ({
      y, cal: !!cal,
      season: cal ? String(y) : fmtSeason(y),
      title: cn[comp] || comp, comp, kind: cat,
      club: aliasClubName(pal.c[ci] || '')
    })).sort((a, b) => b.y - a.y);
  }

  /* Nombre de selección nacional desde el token compacto del pack
     ('ES', 'PT-21', 'ENG'…): ISO alpha-2 vía Intl.DisplayNames en el idioma
     activo y tokens especiales con traducción manual, ambos en
     PCF.i18n.region; el sufijo de categoría juvenil es universal (U21). */
  const ntTeam = tok => {
    const m = /^([A-Z]{2,3})(?:-(\d{1,2}))?$/.exec(tok || '');
    if (!m) return tok || '';
    const nm = PCF.i18n && PCF.i18n.region ? PCF.i18n.region(m[1]) : m[1];
    return m[2] ? `${nm} U${m[2]}` : nm;
  };

  /* Internacionalidades reales del jugador (hechos nt inyectados por
     export_facts, ya filtrados al pasado de la temporada del pack). Dos
     granos en la misma tabla: filas por año natural [año, idx, part, gol]
     y etapas del infobox para selecciones sin desglose [ini, fin, idx,
     caps, goles] — la etapa en curso llega censurada (fin=0, números -1)
     porque sus totales reales filtrarían el futuro; se pinta abierta y
     con '—'. Reciente primero, con la etapa en curso arriba del todo. */
  function ntRowsOf(p) {
    const nt = p.nt;
    if (!nt || !Array.isArray(nt.t)) return [];
    const rows = [];
    (nt.y || []).forEach(([y, ti, a, g]) => {
      const tok = nt.t[ti] || '';
      rows.push({ k: y, season: String(y), team: ntTeam(tok), pj: a, gol: g, senior: !/-\d/.test(tok) });
    });
    (nt.s || []).forEach(([sy, ey, ti, c, g]) => {
      const tok = nt.t[ti] || '';
      rows.push({
        k: ey || 9999, season: ey ? (sy === ey ? String(sy) : `${sy}–${ey}`) : `${sy}–`,
        team: ntTeam(tok), pj: c >= 0 ? c : '—', gol: g >= 0 ? g : '—', senior: !/-\d/.test(tok)
      });
    });
    return rows.sort((a, b) => b.k - a.k || a.season.localeCompare(b.season));
  }

  /* Títulos ganados por el mánager en la partida viva (F2-6, spec
     f2-historia regla 3): el palmarés de la carrera filtrado a ESTE
     club — las entradas sin sello `club` (carreras legadas) se atribuyen
     al club actual del usuario, la lectura honesta del caso común. Solo
     se consulta sobre el club propio en la temporada en juego: la era
     no existe en otras temporadas del archivo. */
  function userEraHonours(clubId, season) {
    const d = D();
    const lg = PCF.league && PCF.league.state;
    if (!d || clubId !== d.userTeam || season !== d.season) return [];
    const palm = lg && lg.career && Array.isArray(lg.career.palmares) ? lg.career.palmares : [];
    return palm.filter(w => !w.club || w.club === clubId)
      .map(w => {
        const y = parseInt(w.season, 10) || 0;
        const kind = w.comp === 'liga' ? 'l1' : w.comp === 'liga2' ? 'l2'
          : w.comp === 'ucl' || w.comp === 'uefa' ? 'eu' : 'cp';
        const comp = w.comp === 'ucl' ? 'UEFA-CL' : w.comp === 'uefa' ? 'UEFA-EL' : '';
        return { season: fmtSeason(y), title: w.name, comp, kind, era: true };
      });
  }

  /* Palmarés real del club (hechos cf del pack, ya filtrados al pasado de
     la temporada): temporada + nombre de la competición, reciente primero. */
  function honoursOf(cf, season) {
    if (!cf || !Array.isArray(cf.t)) return [];
    const cn = cf.cn || {};
    const fmt = PCF.perfil && PCF.perfil.seasonFmt ? PCF.perfil.seasonFmt : (yy => String(yy));
    // Sin spoilers: el palmares se corta en la temporada consultada — en la
    // 2000/01 no puede salir la Champions de 2006. El año del titulo es el de
    // su consecucion; cuenta si es <= el ano final de la temporada vista.
    let cut = null;
    const m = /^(\d{4})/.exec(season || '');
    if (m) cut = parseInt(m[1], 10) + 1;
    return cf.t.filter(w => cut == null || w[0] <= cut)
      .map(w => ({ season: fmt(w[0]), title: cn[w[1]] || w[1], comp: w[1], kind: w[2] })).reverse();
  }

  /* Aforo con el formato de miles del idioma activo (llega en crudo). */
  function fmtCap(v) {
    const n = Number(v);
    if (!n) return '';
    return PCF.i18n && PCF.i18n.number ? PCF.i18n.number(n) : String(n);
  }

  function squadOf(clubId, season) {
    const rc = realClub(clubId, season);
    if (rc && rc.squad && rc.squad.length) return rc.squad.map(id => playerInfo(id, season)).filter(Boolean);
    if (!st.demo) return [];
    return demoSquadIds(clubId, season).map(id => playerInfo(id, season));
  }

  function playerInfo(id, season) {
    const real = W().db().players[id];
    const dem = fromDemo(id, season);
    if (!real && !dem) return null;
    const base = dem || { id, name: id, short: id, pos: 'MED', club: st.club, career: [], honours: [], caps: [], trivia: [], stats: null };
    const ps = (real && real.seasons && real.seasons[season]) || {};
    const o = { ...base, ...(real || {}), ...ps, stats: ps.stats || (real ? null : base.stats), demo: !real && !!dem };
    if (real && !real.born && dem) o.demo = true;
    return o;
  }

  function coachInfo(clubId, season) {
    const rc = realClub(clubId, season) || {};
    const real = rc.coach && W().db().coaches[rc.coach];
    if (real) { const cs = (real.seasons && real.seasons[season]) || {}; return { id: rc.coach, club: clubId, ...real, ...cs, demo: false }; }
    if (st.demo) return demoCoach(clubId, season);
    const tm = teamOf(clubId, season);
    return { id: clubId + '-c', club: clubId, name: tm.coach || '—', demo: false, trivia: [], honours: [], career: { player: [], coach: [] }, declaraciones: [] };
  }

  /* ---------- utilidades de pintado ---------- */
  const E = s => api.esc(s == null ? '' : String(s));
  const val = v => (v === undefined || v === null || v === '' ? '—' : E(v));
  const ageAt = (born, season) => {
    if (!born || !born.date) return '';
    const [by, bm, bd] = born.date.split('-').map(Number);
    const y = yearOf(season), ref = new Date(y, 7, 22);
    let a = ref.getFullYear() - by;
    if (ref < new Date(ref.getFullYear(), bm - 1, bd)) a--;
    return a;
  };
  const dateEs = d => { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${Number(dd)}/${Number(m)}/${y}`; };
  const field = (label, value, cls = '', style = '') => `<div class="dbf ${cls}"${style ? ` style="${style}"` : ''}><span class="dbf__l">${E(api.t(label))}</span><span class="dbf__v">${value}</span></div>`;

  const avatar = (tm, pos, id, big) => {
    const r = rng(id || 'x'), skin = pick(r, ['#f2c9a0', '#e0ac7f', '#c68a5f', '#8d5a3b']), hair = pick(r, ['#1f1a17', '#3b2a1e', '#6b4a2b', '#b8893b', '#111']);
    const c1 = (tm.colors && tm.colors[0]) || '#64748b', c2 = (tm.colors && tm.colors[1]) || '#f8fafc';
    const gk = pos === 'POR';
    return `<svg viewBox="0 0 64 72" class="db-av${big ? ' db-av--big' : ''}" aria-hidden="true">
      <path d="M6 72c0-16 12-24 26-24s26 8 26 24z" fill="${gk ? '#38bdf8' : c1}"/><path d="M26 49l6 8 6-8" fill="none" stroke="${gk ? '#0c4a6e' : c2}" stroke-width="3"/>
      <rect x="27" y="38" width="10" height="12" rx="4" fill="${skin}"/><ellipse cx="32" cy="29" rx="12" ry="14" fill="${skin}"/>
      <path d="M20 27c0-12 7-16 13-16 8 0 12 6 11 16-3-5-7-7-12-7-5 0-9 2-12 7z" fill="${hair}"/></svg>`;
  };

  /* Avatar con foto real cuando existe: la foto va montada sobre el SVG
     y se retira si falla la carga, dejando el arte como fallback. */
  const avatarFoto = (tm, pos, id, big) => {
    const svg = avatar(tm, pos, id, big);
    if (!FOTOS || !FOTOS.has(id)) return svg;
    return `<span class="db-avwrap">${svg}<img class="db-avfoto" src="media/jugadores/${E(id)}.webp" alt="" onerror="this.remove()"></span>`;
  };

  const stadiumArt = tm => {
    const c = (tm.colors && tm.colors[0]) || '#2563eb';
    return `<svg viewBox="0 0 320 210" class="db-stadium" aria-hidden="true">
      <rect width="320" height="210" fill="#0d1f3f"/>
      <ellipse cx="160" cy="110" rx="146" ry="88" fill="#1b2d52"/><ellipse cx="160" cy="110" rx="130" ry="76" fill="${c}" opacity=".85"/>
      <ellipse cx="160" cy="110" rx="108" ry="58" fill="#d7dde8"/><ellipse cx="160" cy="110" rx="96" ry="48" fill="#2f8f3a"/>
      <g stroke="#ffffff" stroke-opacity=".7" stroke-width="1.2" fill="none"><rect x="92" y="82" width="136" height="56" rx="2"/><line x1="160" y1="82" x2="160" y2="138"/><circle cx="160" cy="110" r="10"/></g>
      <g fill="#fff" opacity=".18"><rect x="20" y="22" width="280" height="4"/><rect x="20" y="186" width="280" height="4"/></g></svg>`;
  };

  /* Por donde juega: zona de influencia + flechas de desplazamiento segun
     el arquetipo. El dorsal clasico aporta la lateralidad (2/3 laterales,
     7/11 extremos, 10 mediapunta) — en la era retro el numero era el puesto. */
  const archOf = (pos, num, id) => {
    const n = Number(num) || 0;
    const side = (hash(id || 'x') % 2) ? 1 : -1;  // zurdo/diestro determinista
    if (pos === 'POR') return 'portero';
    if (pos === 'DEF') return (n === 2 || n === 3) ? 'lateral' + (n === 2 ? 'R' : 'L') : 'central';
    if (pos === 'MED') {
      if (n === 7 || n === 11) return 'extremo' + (n === 7 ? 'R' : 'L');
      if (n === 10) return 'mediapunta';
      if (n === 4 || n === 5 || n === 6) return 'pivote';
      return 'interior';
    }
    return 'delantero';
  };
  /* Flechas en coordenadas del viewBox 100x150 (ataque hacia arriba).
     Cada entrada: [x1,y1,x2,y2] relativa al punto base del arquetipo. */
  /* Cada flecha: [ox, oy, ex, ey] relativa al punto base — origenes
     escalonados y angulos muy abiertos para que se lean en miniatura. */
  const ARROWS = {
    portero:    { base: [50, 133], z: [50, 92], arrows: [[-6, -6, -14, -40], [6, -6, 14, -40]], wide: false },
    central:    { base: [50, 111], z: [50, 74], arrows: [[-5, 0, -20, -22], [5, 0, 20, -22], [0, -4, 0, -30]], wide: false },
    lateralR:   { base: [78, 105], z: [74, 70], arrows: [[0, 0, -2, -52], [-2, 0, -20, -30], [0, 4, 0, 16]], wide: true },
    lateralL:   { base: [22, 105], z: [26, 70], arrows: [[0, 0, 2, -52], [2, 0, 20, -30], [0, 4, 0, 16]], wide: true },
    pivote:     { base: [50, 93], z: [50, 62], arrows: [[-5, 0, -24, -8], [5, 0, 24, -8], [0, -3, 0, -18]], wide: false },
    interior:   { base: [50, 78], z: [50, 52], arrows: [[-5, 0, -26, -18], [5, 0, 26, -18], [0, -4, 0, -38], [0, 4, 0, 14]], wide: false },
    mediapunta: { base: [50, 62], z: [50, 41], arrows: [[-5, 0, -18, -24], [5, 0, 18, -24], [0, -4, 0, -36]], wide: false },
    extremoR:   { base: [79, 68], z: [76, 45], arrows: [[0, 0, -3, -48], [-2, 2, -24, -22], [-1, 4, -8, 10]], wide: true },
    extremoL:   { base: [21, 68], z: [24, 45], arrows: [[0, 0, 3, -48], [2, 2, 24, -22], [1, 4, 8, 10]], wide: true },
    delantero:  { base: [50, 40], z: [50, 27], arrows: [[-5, 0, -18, -14], [5, 0, 18, -14], [0, -4, 0, -26], [0, 4, 0, 16]], wide: false }
  };
    /* Campo multiposición: la principal (pfs[0]) se pinta viva — punto del
       jugador, halo y flechas brillantes — y las secundarias por debajo, más
       tenues y con marcador hueco. Arquetipos repetidos (RM/RW → extremoR)
       se dibujan una sola vez. */
    const pitchArt = (zone, pos, num, id, pfs) => {
    const list = (Array.isArray(pfs) ? pfs : [pfs]).filter(Boolean);
    const keys = [];
    list.forEach(pf => { const k = PF_ARCH[pf]; if (k && !keys.includes(k)) keys.push(k); });
    if (!keys.length) keys.push(archOf(pos, num, id));
    const layer = (archKey, prim) => {
      const arch = ARROWS[archKey] || ARROWS.interior;
      const [bx, by] = arch.base;
      const arrows = arch.arrows.map(([ox, oy, ex, ey]) =>
        `<line x1="${bx + ox}" y1="${by + oy}" x2="${bx + ex}" y2="${by + ey}" class="db-arrow${arch.wide ? ' db-arrow--wide' : ''}${prim ? '' : ' db-arrow--alt'}"/>`
      ).join('');
      const dx = prim && zone ? zone[0] : bx;
      const dy = prim && zone ? zone[1] * 1.5 : by;
      const dot = prim
        ? `<circle cx="${dx}" cy="${dy}" r="11" fill="#fde047" opacity=".16"/><circle cx="${dx}" cy="${dy}" r="5.5" fill="#fff" stroke="#111" stroke-width="1.2"/>`
        : `<circle cx="${bx}" cy="${by}" r="3.6" fill="none" stroke="#fde047" stroke-width="1.6" opacity=".8"/>`;
      return { arrows, dot, bx, by };
    };
    const secs = keys.slice(1).map(k => layer(k, false));
    const prim = layer(keys[0], true);
    return `<svg viewBox="0 0 100 150" class="db-pitch" aria-hidden="true">
      <defs>
        <marker id="db-head" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="4.6" markerHeight="4.6" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 z" fill="#fde047"/></marker>
        <marker id="db-head2" viewBox="0 0 8 8" refX="6.5" refY="4" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 L8 4 L0 8 z" fill="#b7a83a"/></marker>
        <radialGradient id="db-light" cx="50%" cy="30%" r="80%"><stop offset="0%" stop-color="#fff" stop-opacity=".13"/><stop offset="55%" stop-color="#fff" stop-opacity=".02"/><stop offset="100%" stop-color="#000" stop-opacity=".16"/></radialGradient>
      </defs>
      <rect width="100" height="150" fill="#2f8f3a"/><g fill="#000" opacity=".08">${[0, 2, 4, 6, 8].map(i => `<rect y="${i * 16.6}" width="100" height="16.6"/>`).join('')}</g>
      <rect width="100" height="150" fill="url(#db-light)"/>
      <g stroke="#fff" stroke-width="1" fill="none" opacity=".9"><rect x="2" y="2" width="96" height="146"/><line x1="2" y1="75" x2="98" y2="75"/><circle cx="50" cy="75" r="11"/>
      <rect x="26" y="2" width="48" height="22"/><rect x="38" y="2" width="24" height="8"/><rect x="26" y="126" width="48" height="22"/><rect x="38" y="140" width="24" height="8"/></g>
      ${secs.map(s => s.arrows + s.dot).join('')}
      ${prim.arrows}${prim.dot}</svg>`;
  };

  /* Cabecera azul con título y rayas, como en las fichas clásicas. */
  const band = title => `<div class="db-band"><span>${E(title)}</span><i></i><i></i><i></i><i></i><i></i></div>`;
  const empty = txt => `<p class="db-empty">${E(api.t(txt))}</p>`;
  const table = (heads, rows, cls = '') => `<div class="db-tablewrap"><table class="db-table ${cls}"><thead><tr>${heads.map(h => `<th>${E(api.t(h))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c === '' || c == null ? '—' : E(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const bullets = list => (list && list.length ? `<ul class="db-bullets">${list.map(x => `<li>${E(x)}</li>`).join('')}</ul>` : empty('Sin datos para esta temporada.'));

  /* ---------- vistas ---------- */
  /* Selección de club con el mapa compartido del motor (worldmap.js, mismo
     componente que "Elige tu equipo"): canvas a la izquierda con lentes de
     continente, y a la derecha país, divisiones y escudos. Los clubes se
     ordenan por la posición de la temporada anterior cuando el dato existe
     (pos_prev vía pipeline) — los ascendidos al final sin número. */
  const REGIONS = { mundo: 'Mundo', europa: 'Europa', america_norte: 'América N.', america_sur: 'América S.', africa: 'África', asia: 'Asia', oceania: 'Oceanía' };
  let map = null;
  const nameOf = code => ((PCF.MAP && PCF.MAP.countries.find(x => x.id === code)) || {}).n || code;
  const regionOf = code => ((PCF.MAP && PCF.MAP.countries.find(x => x.id === code)) || {}).r || 'mundo';

  const posPrevDb = tm => {
    const rc = realClub(tm.id, st.season);
    return rc && typeof rc.pos_prev === 'number' ? rc.pos_prev : 999;
  };

  /* Lado derecho de la selección de club: país, divisiones y escudos. */
  function clubsSide() {
    const { t, G } = api;
    const countries = W().countries(st.season);
    const lgs = countries[st.country] || [];
    if (!lgs.length) return `<div class="ts-empty"><h2>${E(t('Elige un país'))}</h2><p>${E(t('Pulsa un país iluminado del mapa para ver sus clubes en esta temporada.'))}</p></div>`;
    if (!W().find(st.season, st.country, st.tier)) st.tier = lgs[0].tier;
    const lg = W().find(st.season, st.country, st.tier);
    const teams = lg ? lg.teams.slice().sort((a, b) => posPrevDb(a) - posPrevDb(b)) : [];
    return `<div class="ts-country"><h2>${E(nameOf(st.country))}</h2></div>
      <div class="ts-divs">${lgs.map(l => `<button class="ts-div${l.tier === st.tier ? ' is-on' : ''}" data-db="tier:${l.tier}"><span class="ts-div__tier">${l.tier}</span><span class="ts-div__name">${E(l.name)}</span><small>${l.teams.length}</small></button>`).join('')}</div>
      <div class="ts-clubs">${teams.map(tm => {
        const pp = posPrevDb(tm);
        return `<button class="ts-club" data-db="club:${E(tm.id)}" title="${E(tm.name)}"><span class="ts-club__crest">${G.crest(tm)}</span><span class="ts-club__name">${pp < 900 ? `<b class="ts-club__pos">${pp}</b> ` : ''}${E(tm.name)}</span></button>`;
      }).join('')}</div>`;
  }

  function viewClubs() {
    const { t } = api;
    // Sin secuestro de pais: si el pais elegido no tiene liga esta temporada
    // se muestra el estado honesto de clubsSide ('elige un pais') y el mapa
    // con los paises iluminados — antes se cambiaba st.country al primero
    // disponible en pleno render, y la cadena de renders posterior dejaba la
    // pantalla de carga echada para siempre esperando un pack que nadie pidio.
    return `<div class="dbm">
      <section class="dbm__map"><div class="ts__regions">${Object.keys(REGIONS).map(k => `<button class="ts-reg${st.region === k ? ' is-on' : ''}" data-db="region:${k}">${E(t(REGIONS[k]))}</button>`).join('')}</div><div class="dbm__canvas"></div></section>
      <aside class="dbm__side">${clubsSide()}</aside></div>`;
  }

  /* Repinta el panel lateral del mapa con la subida suave al ritmo
     configurado — las rutas rapidas no pasan por render() completo. */
  const swapSide = (sinAnim) => {
    const side = root.querySelector('.dbm__side');
    if (!side) return false;
    side.innerHTML = clubsSide();
    if (!sinAnim && api.SET.get('transitions')) {
      side.classList.remove('dbm-swap');
      void side.offsetWidth;
      side.classList.add('dbm-swap');
    }
    return true;
  };

  function mountMap() {
    const host = root.querySelector('.dbm__canvas');
    if (!host || !PCF.worldmap) { map = null; return; }
    const has = W().countries(st.season), lit = {};
    Object.keys(has).forEach(c => { lit[c] = { title: nameOf(c), sub: has[c].map(l => l.name).join(' · '), n: has[c].length }; });
    map = PCF.worldmap.create(host, { label: api.t('Mapa del mundo'), none: api.t('Sin ligas en esta temporada'), onPick: (code, isLit) => { if (isLit) act('country:' + code); else api.Sound.click(); } });
    map.setLit(lit); map.setSelected(st.country); map.setRegion(st.region || 'europa', true);
  }

  function viewClub() {
    const { t, G } = api;
    const c = clubInfo(st.club, st.season);
    // La historia del club solo usa hechos REALES (nunca los datos de
    // ejemplo del interruptor demo, que solo rellenan campos de la ficha).
    const rcf = c.rc || {};
    const bio = PCF.perfil && PCF.perfil.describeClub
      ? PCF.perfil.describeClub({ founded: rcf.founded, nick: rcf.nick, stadium: rcf.stadium, capacity: rcf.capacity, cf: rcf.cf })
      : [];
    /* F2-6 regla 4: el palmarés del mánager con el club en la ficha —
       la misma cuenta que engorda el museo con la marca TU ERA. */
    const era = userEraHonours(st.club, st.season);
    const eraTxt = era.length
      ? era.map(w => `${E(compT(w.title))} <small>(${E(w.season)})</small>`).join(' · ')
      : '';
    return `
      <div class="db-clubgrid">
        <header class="db-club-hero">
          <span class="db-club-hero__crest">${G.crest(c.team)}</span>
          <div>
            <small>${E(t('Ficha del club'))} · ${E(st.club.toUpperCase())}</small>
            <h1>${E(c.name)}</h1>
            <p>${E(t('identidad · estadio · historia · competición'))}</p>
          </div>
          <div class="db-club-hero__actions">
            <button data-db="squad">${E(t('Ver plantilla'))}</button>
            <button data-db="honours">${E(t('Sala de trofeos'))}</button>
          </div>
        </header>
        <section class="dbp dbp--stadium">
          <div class="db-stadium-wrap">${stadiumArt(c.team)}</div>
          <div class="db-stadium-fields">
            ${field('Estadio', val(c.stadium), 'c-green')}${field('Aforo', c.capacity ? fmtCap(c.capacity) + ' ' + E(t('espectadores')) : '—', 'c-green')}
            ${field('Fundación', val(c.stadiumFounded), 'c-green')}${field('Dimensiones', val(c.pitch), 'c-green')}
          </div>
        </section>
        <section class="dbp dbp--info">
          ${field('Nombre', val(c.name), 'c-indigo wide')}
          <div class="db-two">${field('Presidente', val(c.president), 'c-blue')}${field('Fundación', val(c.founded), 'c-blue2')}</div>
          <div class="db-two">${field('Presupuesto', val(c.budget), 'c-slate')}${field('Socios', val(c.members), 'c-slate2')}</div>
          ${field('Patrocinador', val(c.sponsor), 'c-plum wide')}
        </section>
        <aside class="db-side">
          <div class="db-side__crest">${G.crest(c.team)}</div>
          <button class="db-btn" data-db="squad">${E(t('Plantilla'))}</button>
          <button class="db-btn" data-db="honours">${E(t('Palmarés'))}</button>
          <button class="db-btn db-btn--flat" data-db="print">${E(t('Imprimir'))}</button>
          <button class="db-btn db-btn--back" data-db="back">${E(t('Volver'))}</button>
        </aside>
        ${bio.length ? `<section class="dbp dbp--bio"><h3 class="db-bio__title">${E(t('Historia del club'))}</h3>${bio.map(sent => `<p>${sent}</p>`).join('')}</section>` : ''}
        ${eraTxt ? `<section class="dbp dbp--era"><h3 class="db-bio__title">${E(t('Tu era al mando'))}</h3><p>${t('{n} títulos ganados con este club', { n: era.length })}: ${eraTxt}</p></section>` : ''}
      </div>`;
  }

  /* Trofeo procedural por tipo de competicion (2026-12-08): siluetas
     geometricas con metal dorado/plata/bronce segun prestigio — sin
     assets externos, el mismo espiritu que los escudos procedurales. */
  function trophySvg(kind, comp) {
    const metal = comp === 'UEFA-CL' || kind === 'wc' ? 'gold'
      : kind === 'l1' ? 'gold' : kind === 'cp' || comp === 'UEFA-EL' ? 'silver' : 'bronze';
    const grad = {
      gold: ['#fde68a', '#f59e0b', '#92400e'], silver: ['#f1f5f9', '#94a3b8', '#475569'],
      bronze: ['#fdba74', '#b45309', '#78350f']
    }[metal];
    const gid = `tg-${kind}-${comp}`.replace(/[^a-z0-9-]/gi, '');
    const defs = `<defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${grad[0]}"/><stop offset=".5" stop-color="${grad[1]}"/><stop offset="1" stop-color="${grad[2]}"/>
    </linearGradient></defs>`;
    const fill = `url(#${gid})`;
    let body = '';
    if (comp === 'UEFA-CL') {
      // la orejona: copa ancha con asas grandes altas
      body = `<path d="M22 14 h36 v6 c0 14 -8 22 -18 22 s-18 -8 -18 -22 z" fill="${fill}"/>
        <path d="M22 16 C10 16 8 8 12 4 C15 2 18 4 17 7 C16 10 15 12 22 12 Z" fill="${fill}"/>
        <path d="M58 16 C70 16 72 8 68 4 C65 2 62 4 63 7 C64 10 65 12 58 12 Z" fill="${fill}"/>
        <rect x="34" y="42" width="12" height="5" fill="${fill}"/><rect x="28" y="47" width="24" height="4" rx="1.5" fill="${fill}"/>`;
    } else if (kind === 'wc') {
      // globo sobre pedestal: el mundial de clubes
      body = `<circle cx="40" cy="20" r="13" fill="${fill}"/>
        <path d="M27 20 h26 M40 7 c-6 6 -6 20 0 26 M40 7 c6 6 6 20 0 26" stroke="rgba(0,0,0,.28)" stroke-width="1.6" fill="none"/>
        <rect x="33" y="33" width="14" height="6" fill="${fill}"/><rect x="28" y="39" width="24" height="9" rx="1.5" fill="${fill}"/><rect x="24" y="48" width="32" height="4" rx="1.5" fill="${fill}"/>`;
    } else if (kind === 'cp' || comp === 'UEFA-EL' || comp === 'UEFA-CWC') {
      // copa clasica con asas y pie alto
      body = `<path d="M24 8 h32 v5 c0 13 -7 21 -16 21 s-16 -8 -16 -21 z" fill="${fill}"/>
        <path d="M24 11 C15 11 13 17 17 21 C19 23 22 22 24 20" fill="none" stroke="${fill}" stroke-width="2.6"/>
        <path d="M56 11 C65 11 67 17 63 21 C61 23 58 22 56 20" fill="none" stroke="${fill}" stroke-width="2.6"/>
        <rect x="37" y="34" width="6" height="8" fill="${fill}"/><rect x="30" y="42" width="20" height="4" rx="1.5" fill="${fill}"/><rect x="26" y="46" width="28" height="4" rx="1.5" fill="${fill}"/>`;
    } else {
      // liga / supercopa: trofeo alto de cuerpo cilindrico
      body = `<path d="M28 6 h24 v22 c0 8 -5 14 -12 14 s-12 -6 -12 -14 z" fill="${fill}"/>
        <ellipse cx="40" cy="6" rx="12" ry="3" fill="${grad[0]}"/>
        <rect x="36" y="42" width="8" height="5" fill="${fill}"/><rect x="29" y="47" width="22" height="4" rx="1.5" fill="${fill}"/>`;
    }
    return `<svg viewBox="0 0 80 56" class="db-trophy db-trophy--${metal}" aria-hidden="true">${defs}${body}</svg>`;
  }

  /* Sala de trofeos inmersiva (2026-12-08, peticion del usuario): el
     palmares como el ala de un museo — nichos de vitrina iluminados con
     foco calido, marco de madera y laton, y dentro los trofeos FISICAMENTE
     repetidos por titulo (14 Champions = 14 orejonas en fila), con fotos
     reales cosechadas de Commons y cadena de fallback al SVG procedural.
     Debajo, el historial detallado por competicion. */
  function trophyImg(g) {
    const foto = `media/trofeos/${E(g.comp)}.webp`;
    const gen = `media/trofeos/GEN-${E(g.kind)}.webp`;
    // cadena: foto de la competicion -> generico del tipo -> nada (svg)
    return `<img class="db-sala__timg" src="${foto}" alt="" loading="eager"
      onerror="if(!this.dataset.g){this.dataset.g=1;this.src='${gen}'}else{this.outerHTML=''}" data-comp="${E(g.comp)}">`;
  }

  /* ═══ LA GALERÍA — sala de trofeos (2026-12-08, v3 muro de museo) ═══
     Reconstruccion completa tras el veredicto del usuario ("horrible"):
     fuera el tunel CSS 3D (techo visual bajo: fotos planas en perspectiva
     barata). Dentro el muro de museo DE FRENTE — vitrinas grandes con los
     trofeos a tamaño hero, conos de luz calida, reflejo de cada pieza en el
     cristal del estante, brillos de vidrio, paralaje sutil con el raton y
     recorrido horizontal fluido con inercia. Clic en vitrina: se centra
     sola y despliega la placa de años. Debajo, el historial clasico. */
  function trophyImg(g) {
    const foto = `media/trofeos/${E(g.comp)}.webp`;
    const gen = `media/trofeos/GEN-${E(g.kind)}.webp`;
    return `<img class="dbgal__timg" src="${foto}" alt="" loading="eager"
      onload="this.closest('.dbgal__pieza').classList.add('foto-ok')"
      onerror="if(!this.dataset.g){this.dataset.g=1;this.src='${gen}'}else{this.remove()}">`;
  }

    const NOMBRE_COMP = {
      'UEFA Champions League': 'Liga de Campeones', 'European Cup': 'Copa de Europa',
      'UEFA Europa League': 'Europa League', 'UEFA Cup': 'Copa de la UEFA',
      "UEFA Super Cup": "Supercopa de Europa", "UEFA Cup Winners' Cup": "Recopa de Europa",
      'FIFA Club World Cup': 'Mundial de Clubes', 'Intercontinental Cup': 'Copa Intercontinental',
      'La Liga': 'La Liga', 'Copa del Rey': 'Copa del Rey',
    };
  const nombreComp = x => NOMBRE_COMP[x] || x;
  /* Nombres de competicion del palmares: son DATOS del pack (nombres propios).
     Pasan por tData — flexionan con fila generica en T («Copa del Rey») pero
     no se anotan como deuda cuando no la tienen («La Liga», «Premier League»),
     la misma decision que compName del manager. */
  const compT = x => (PCF.i18n && PCF.i18n.tData ? PCF.i18n.tData(nombreComp(x)) : nombreComp(x));

  function viewHonours() {
    const { G } = api;
    const c = clubInfo(st.club, st.season);
    const tm = teamOf(st.club, st.season);
    const hon = c.honours || [];
    const eraHon = userEraHonours(st.club, st.season);
    if (!hon.length && !eraHon.length) {
      return `${band(api.t('Palmarés'))}<div class="dbp dbp--page">${empty('Sin datos para esta temporada.')}
        <div class="db-actions"><button class="db-btn db-btn--back" data-db="back">${E(api.t('Volver'))}</button></div></div>`;
    }
    const grupos = new Map();
    for (const h of hon) {
      const key = h.comp || h.title;
      if (!grupos.has(key)) grupos.set(key, { title: h.title, comp: h.comp || '', kind: h.kind || 'cp', years: [] });
      grupos.get(key).years.push(h.season);
    }
    /* TU ERA (F2-6): los títulos de la carrera viva se suman al museo del
       club propio marcados — cada año de la era viaja en eraYears para
       llevar la señal a la vitrina, la placa y el historial. El destino
       se resuelve por competición, por nombre y como última red por la
       vitrina única de su categoría (el título ganado no crea una sala
       duplicada por una diferencia de rótulo). */
    for (const eh of eraHon) {
      let g = eh.comp ? [...grupos.values()].find(x => x.comp === eh.comp) : null;
      if (!g) g = [...grupos.values()].find(x => x.title === eh.title) || null;
      if (!g) {
        const delTipo = [...grupos.values()].filter(x => x.kind === eh.kind);
        if (delTipo.length === 1) g = delTipo[0];
      }
      if (!g) {
        g = { title: eh.title, comp: eh.comp || '', kind: eh.kind || 'cp', years: [] };
        grupos.set('era:' + eh.title + ':' + eh.kind, g);
      }
      if (!g.eraYears) g.eraYears = new Set();
      if (!g.years.includes(eh.season)) g.years.push(eh.season);
      g.years.sort();
      g.eraYears.add(eh.season);
    }
    const peso = g => (g.comp === 'UEFA-CL' ? 0 : g.kind === 'wc' ? 1 : g.kind === 'l1' ? 2
      : g.comp === 'UEFA-EL' ? 3 : g.kind === 'eu' ? 4 : g.kind === 'cp' ? 5 : 6);
    const ordenados = [...grupos.values()].sort((a, b) => peso(a) - peso(b) || b.years.length - a.years.length);
    const euTotal = hon.filter(h => h.kind === 'eu' || h.kind === 'wc').length;

    // — comisariado de vitrinas: nº de estantes segun la coleccion y
    //   tamaño hero de cada pieza; la vitrina crece en ancho con la
    //   abundancia (31 copas = vitrina grande de verdad) —
    const ALT_INT = 400;
    const vitrinaHtml = (g, idx) => {
      const n = g.years.length;
      const nEst = n <= 5 ? 1 : n <= 12 ? 2 : 3;
      const porEst = Math.ceil(n / nEst);
      const altoPieza = Math.floor(ALT_INT / nEst) - 34;
      const anchoSlot = Math.round(altoPieza * 0.62) + 16;
      const anchoCaja = Math.max(470, porEst * anchoSlot + 96);
      // reparto cronologico por filas
      const filas = [];
      for (let i = 0; i < nEst; i++) filas.push(g.years.slice(i * porEst, (i + 1) * porEst));
      const estantesHtml = filas.map(fila => `<div class="dbgal__estante">
          <div class="dbgal__fila">${fila.map(() =>
            `<span class="dbgal__pieza" style="--th:${altoPieza}px">${trophyImg(g)}${trophySvg(g.kind, g.comp)}</span>`).join('')}</div>
          <div class="dbgal__tabla"></div>
        </div>`).join('');
      return `<div class="dbgal__vitrina" data-g="${idx}" style="--cw:${anchoCaja}px" tabindex="0" role="button" aria-label="${E(g.title)}">
        <div class="dbgal__caja-v">
          <div class="dbgal__tercio"></div>
          <div class="dbgal__haz"></div>
          <div class="dbgal__estantes">${estantesHtml}</div>
          <div class="dbgal__cristal-v"></div>
        </div>
        <div class="dbgal__placa-v"><span class="dbgal__placa-n">${E(compT(g.title))}${g.eraYears ? ` <b class="dbgal__era">${E(api.t('TU ERA'))}</b>` : ''}</span><b class="dbgal__placa-c">${n}</b></div>
      </div>`;
    };

    const meta = ordenados.map(g => ({ title: g.title, n: g.years.length, years: g.years, kind: g.kind || '', comp: g.comp || '', eraYears: g.eraYears ? [...g.eraYears] : [] }));
    const historial = ordenados.map(g => `<article class="db-tcard db-tcard--${g.kind}">
        <h4 class="db-tcard__name">${E(compT(g.title))}<b class="db-tcard__n2">${g.years.length}</b></h4>
        <div class="db-tcard__years">${g.years.map(y => `<span${g.eraYears && g.eraYears.has(y) ? ` class="db-year--era" title="${E(api.t('TU ERA'))}"` : ''}>${E(y)}</span>`).join('')}</div>
      </article>`).join('');
    const escudo = tm && G.crest ? G.crest(tm) : '';

    return `${band(api.t('Palmarés'))}
      <div class="db-vitrina">
        <div class="dbgal" id="dbgal" data-meta='${JSON.stringify(meta).replace(/'/g, '&#39;')}'>
          <span class="museum-crest-src" hidden>${escudo}</span><div class="dbgal__scene" id="dbgal-scene">
            <div class="dbgal__pared" id="dbgal-pared"></div>
            <div class="dbgal__cinta" id="dbgal-cinta">
              <div class="dbgal__entrada">
                <div class="dbgal__ent-esc">${escudo}</div>
                <b class="dbgal__ent-n">${hon.length}</b>
                <span class="dbgal__ent-t">${E(api.t('títulos'))}</span>
                <p class="dbgal__ent-r">${grupos.size} ${E(api.t('competiciones'))}${euTotal ? ` · ${euTotal} ${E(api.t('internacionales'))}` : ''}</p>
                <span class="dbgal__ent-flecha">⟶</span>
              </div>
              ${ordenados.map((g, i) => vitrinaHtml(g, i)).join('')}
            </div>
            <div class="dbgal__suelo"></div>
            <div class="dbgal__vineta"></div>
          </div>
          <div class="dbgal__hud">
            <span class="dbgal__hint">${E(api.t('Arrastra o usa la rueda para recorrer la sala · toca una vitrina para acercarte'))}</span>
            <span class="dbgal__controles">
              <button class="dbgal__ctl" data-gal="prev">‹</button>
              <button class="dbgal__ctl" data-gal="next">›</button>
            </span>
          </div>
          <div class="dbgal__panel" id="dbgal-panel" hidden></div>
        </div>

        <h3 class="db-vitrina__histt">${E(api.t('Historial'))}</h3>
        <div class="db-vitrina__grid">${historial}</div>
        <div class="db-actions"><button class="db-btn db-btn--back" data-db="back">${E(api.t('Volver'))}</button></div>
      </div>`;
  }

  /* Recorrido de la galeria: scroll horizontal con inercia (lerp en rAF),
     arrastre con puntero, rueda, botones salto-a-vitrina, paralaje de capas
     con el raton y apertura de la placa de años al centrar una vitrina. */
  /* El museo de los campeones (port del mockup 2026-12-08): salas por
     ambito de la competicion — continental / nacional / mundial — con
     vitrinas de cristal, panel de pieza seleccionada, chips de temporadas
     y ficha ampliada. Lee los datos del data-meta de la galeria original
     y las imagenes de las vitrinas ya renderizadas. */
  function mountMuseo() {
    const caja = root.querySelector('#dbgal');
    if (!caja) { mountGaleria(); return; }
    const t = api.t;
    let data = [];
    try { data = JSON.parse(caja.dataset.meta || '[]'); } catch (e) { data = []; }
    if (!data.length) { mountGaleria(); return; }
    // Las ligas de division inferior (l2, l3...) no cuelgan en el museo:
    // ascensos y campeonatos de segunda quedan en el historial de abajo como
    // dato, pero no inflan la vitrina ni el total de trofeos del club.
    const entries = data.map((d, i) => ({ ...d, domIdx: i }))
      .filter(d => !/^l[2-9]/.test(d.kind || ''));
    entries.forEach(d => { d.title = compT(d.title); });
    data = entries;

    const esCont = g => g.kind === 'eu' || /^UEFA/.test(g.comp || '');
    const SALAS = [
      { id: 'cont', nombre: t('Galería continental'), eyebrow: t('Sala I · Gloria continental'),
        desc: t('Las noches internacionales que hicieron historia: la máxima competición, las supercopas y los grandes títulos del continente.'),
        test: esCont },
      { id: 'nac', nombre: t('Salón nacional'), eyebrow: t('Sala II · Dominio nacional'),
        desc: t('La regularidad de una temporada completa y la emoción de las grandes finales del fútbol nacional.'),
        test: g => g.kind !== 'wc' && !esCont(g) },
      { id: 'world', nombre: t('Sala de los Campeones'), eyebrow: t('Sala III · Conquista mundial'),
        desc: t('El club frente al mundo. Una exposición dedicada a los títulos que cruzaron fronteras.'),
        test: g => g.kind === 'wc' },
    ];
    const descKind = {
      wc: t('El escenario mundial: el club frente a los mejores equipos de cada continente.'),
      eu: t('La cima del fútbol continental. Cada copa representa una generación, una final y una noche que permanece para siempre.'),
      l1: t('La prueba de la regularidad. Una temporada entera convertida en un año para el recuerdo.'),
      cp: t('La competición del KO: finales, sorpresas y tardes que forman parte de la identidad del club.'),
    };
    const descOf = d => descKind[d.kind] || (esCont(d) ? descKind.eu : descKind.cp);
    const clubName = (clubInfo(st.club, st.season) || {}).name || '';
    const total = data.reduce((a, d) => a + (Number(d.n) || 0), 0);

    const escudoMuseo = ((caja.querySelector('.museum-crest-src') || document.querySelector('.museum-crest-src') || {}).innerHTML) || '';
    const museum = document.createElement('section');
    museum.id = 'db-museum';
    museum.innerHTML = `<header class="museum-top"><span class="museum-crest">${escudoMuseo}</span><div class="museum-headtxt"><div class="museum-kicker">${E(t('Museo oficial · Archivo histórico'))}</div><h1 class="museum-title">${E(t('El museo de los campeones'))}</h1><div class="museum-sub">${E(t('Colección histórica de {club} · Títulos, temporadas y leyendas', { club: clubName }))}</div></div><div class="museum-total"><strong>${total}</strong><span>${E(t('trofeos en la historia'))}</span></div></header>
    <nav class="museum-rooms" aria-label="${E(t('Salas del museo'))}"></nav>
    <div class="museum-body"><div class="museum-hall"><div class="museum-architecture"><span></span><span></span><span></span></div><div class="museum-room-sign"></div><div class="museum-gallery"></div><button type="button" class="museum-nav museum-nav--prev" data-m="prev" aria-label="${E(t('Vitrina anterior'))}"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14.8 4.5 7.3 12l7.5 7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button type="button" class="museum-nav museum-nav--next" data-m="next" aria-label="${E(t('Vitrina siguiente'))}"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m9.2 4.5 7.5 7.5-7.5 7.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
    <aside class="museum-info"><h2 data-m="name">${E(t('Elige una vitrina'))}</h2><div class="museum-info-count"><span data-m="count">—</span> <small>${E(t('títulos'))}</small></div><p data-m="desc">${E(t('Selecciona una vitrina para descubrir sus temporadas y recorrer la historia del club.'))}</p><div class="museum-info-label">${E(t('Temporadas conquistadas'))}</div><div class="museum-years" data-m="years"></div><button type="button" class="museum-zoom" data-m="zoom">${E(t('Ficha del trofeo'))}</button><div class="museum-info-foot">${E(t('Archivo histórico · Exposición permanente'))}</div></aside></div>
    <footer class="museum-controls"><div class="museum-hint">◈ ${E(t('Arrastra la sala o pulsa ← → para cambiar de sala · las flechas de la sala recorren las vitrinas · clic en la vitrina para su ficha'))}</div><button type="button" class="db-btn db-btn--back museum-back" data-db="back">${E(t('Volver'))}</button></footer>`;
    const detail = document.createElement('div');
    detail.className = 'museum-detail';
    detail.setAttribute('role', 'dialog');
    detail.setAttribute('aria-modal', 'true');
    detail.innerHTML = `<div class="museum-detail-card"><button type="button" class="museum-detail-close" aria-label="${E(t('Cerrar'))}">×</button><div class="museum-detail-art"></div><div class="museum-detail-copy"><small>${E(t('Archivo histórico · Pieza de colección'))}</small><h2 data-m="dname"></h2><div class="museum-detail-stat" data-m="dstat"></div><p data-m="ddesc"></p><div class="museum-detail-years" data-m="dyears"></div></div></div>`;
    museum.querySelector('.museum-body').append(detail);
    // el museo lleva su propio Volver en el pie: la fila de acciones de
    // fuera sobra (quedaba bajo el pliegue y parecia que no habia boton)
    const acciones = root.querySelector('.db-actions');
    if (acciones) acciones.remove();
    caja.replaceWith(museum);

    const q = s => museum.querySelector(s);
    const nav = q('.museum-rooms'), gallery = q('.museum-gallery');
    const rooms = SALAS.map(sala => ({ ...sala, idxs: data.map((d, i) => sala.test(d) ? i : -1).filter(i => i >= 0) }))
      .filter(sala => sala.idxs.length);
    if (!rooms.length) rooms.push({ ...SALAS[1], idxs: [] });
    if (data.length) rooms.push({ id: 'todo', nombre: t('Museo completo'),
      eyebrow: t('La colección entera'),
      desc: t('Todas las piezas del club reunidas en una sola sala, de la primera a la última.'),
      idxs: data.map((d, i) => i) });
    let roomIndex = 0, active = 0;

    const cards = new Map();
    data.forEach((d, i) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'museum-case';
      card.dataset.index = i;
      card.innerHTML = `<span class="museum-light"></span><span class="museum-glass"></span><span class="museum-count">${d.n}×</span><span class="museum-trophy"></span><span class="museum-plinth"></span><span class="museum-caption">${E(d.title)}</span>`;
      // cadena de fallback igual que la galeria: foto de la competicion ->
      // generico del tipo -> copa vectorial grande (nunca un emoji minusculo)
      const zona = card.querySelector('.museum-trophy');
      const copaFallback = () => { zona.innerHTML = '<span class="fallback-cup">🏆</span>'; };
      if (d.comp || d.kind) {
        const im = document.createElement('img');
        im.alt = '';
        im.src = `media/trofeos/${d.comp}.webp`;
        im.onerror = () => {
          if (!im.dataset.g) { im.dataset.g = '1'; im.src = `media/trofeos/GEN-${d.kind || 'cp'}.webp`; }
          else copaFallback();
        };
        zona.append(im);
      } else copaFallback();
      // interaccion de juego, nada de doble clic: un clic selecciona la
      // vitrina; clic en la vitrina ya seleccionada abre la ficha ampliada
      card.addEventListener('click', () => {
        const idxs = rooms[roomIndex].idxs;
        const real = idxs[active];
        if (Number(card.dataset.index) === real) openDetail();
        else select(i);
      });
      cards.set(i, card);
    });

    function select(i) {
      const idxs = rooms[roomIndex].idxs;
      if (!idxs.length) return;
      const pos = idxs.indexOf(i);
      active = pos < 0 ? 0 : pos;
      const real = idxs[active], d = data[real];
      gallery.querySelectorAll('.museum-case').forEach(c => c.classList.toggle('selected', Number(c.dataset.index) === real));
      q('[data-m="name"]').textContent = d.title;
      q('[data-m="count"]').textContent = d.n;
      q('[data-m="desc"]').textContent = descOf(d);
      const years = q('[data-m="years"]');
      years.replaceChildren(...(d.years || []).map(y => {
        const el = document.createElement('span');
        el.textContent = y;
        if ((d.eraYears || []).includes(y)) { el.className = 'museum-year--era'; el.title = t('TU ERA'); }
        return el;
      }));
      q('[data-m="prev"]').disabled = idxs.length < 2;
      q('[data-m="next"]').disabled = idxs.length < 2;
    }

    function renderRoom(i, dir) {
      roomIndex = (i + rooms.length) % rooms.length;
      const room = rooms[roomIndex];
      nav.replaceChildren();
      rooms.forEach((r, j) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'museum-room-tab' + (j === roomIndex ? ' active' : '');
        b.textContent = r.nombre;
        b.addEventListener('click', () => renderRoom(j, j > roomIndex ? 1 : -1));
        nav.append(b);
      });
      q('.museum-room-sign').textContent = room.eyebrow + '  /  ' + room.desc;
      if (!room.idxs.length) {
        gallery.replaceChildren();
        const vacio = document.createElement('div');
        vacio.className = 'museum-empty';
        vacio.textContent = t('Sin trofeos de museo por ahora — los ascensos y ligas de división inferior figuran en el historial, y la vitrina espera a escribirse temporada a temporada.');
        gallery.append(vacio);
        q('[data-m="name"]').textContent = t('Sala en preparación');
        q('[data-m="count"]').textContent = '—';
        q('[data-m="desc"]').textContent = t('Esta sala todavía no tiene piezas catalogadas.');
        q('[data-m="years"]').replaceChildren();
      } else {
        gallery.classList.toggle('museum-gallery--multi', room.idxs.length > 3);
        gallery.replaceChildren(...room.idxs.map(ix => cards.get(ix)));
        select(room.idxs[0]);
      if (dir) gallery.animate([
        { opacity: 0, transform: TX_BASE + ' translateX(' + (dir * 52) + 'px)' },
        { opacity: 1, transform: TX_BASE + ' translateX(0)' },
      ], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      // cascada pausada: cada vitrina se alza y se enciende pieza a pieza
      gallery.querySelectorAll('.museum-case').forEach((c, i) => c.animate([
        { opacity: 0, transform: 'translateY(18px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: 460, delay: 110 + i * 80, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
      }
    }

    function openDetail() {
      const idxs = rooms[roomIndex].idxs;
      if (!idxs.length) return;
      const real = idxs[active], d = data[real];
      const art = detail.querySelector('.museum-detail-art');
      art.replaceChildren();
      if (d.comp || d.kind) {
        const img = document.createElement('img');
        img.src = `media/trofeos/${d.comp}.webp`; img.alt = d.title;
        img.onerror = () => {
          if (!img.dataset.g) { img.dataset.g = '1'; img.src = `media/trofeos/GEN-${d.kind || 'cp'}.webp`; }
          else { img.remove(); art.innerHTML = '<span class="fallback-cup">🏆</span>'; }
        };
        art.append(img);
      } else art.innerHTML = '<span class="fallback-cup">🏆</span>';
      detail.querySelector('[data-m="dname"]').textContent = d.title;
      detail.querySelector('[data-m="dstat"]').textContent = d.n + ' ' + t('títulos');
      detail.querySelector('[data-m="ddesc"]').textContent = descOf(d);
      detail.querySelector('[data-m="dyears"]').replaceChildren(...(d.years || []).map(y => { const el = document.createElement('span'); el.textContent = y; return el; }));
      detail.classList.add('open');
    }
    const closeDetail = () => detail.classList.remove('open');
    museum.querySelectorAll('.museum-nav').forEach(b => b.addEventListener('pointerdown', e => e.stopPropagation()));
    q('[data-m="zoom"]').addEventListener('click', openDetail);
    detail.querySelector('.museum-detail-close').addEventListener('click', closeDetail);
    detail.addEventListener('click', e => { if (e.target === detail) closeDetail(); });
    const alTeclear = e => {
      if (!document.body.contains(museum)) { document.removeEventListener('keydown', alTeclear); return; }
      if (e.key === 'Escape') closeDetail();
      // Es un juego, no una web: las flechas cambian de SALA como el arrastre,
      // no de pieza. Con la ficha ampliada abierta no cambian nada de fondo.
      if (detail.classList.contains('open')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); renderRoom(roomIndex + 1, 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); renderRoom(roomIndex - 1, -1); }
    };
    document.addEventListener('keydown', alTeclear);
    q('[data-m="prev"]').addEventListener('click', () => { const ix = rooms[roomIndex].idxs; select(ix[(active - 1 + ix.length) % ix.length]); });
    const hall = museum.querySelector('.museum-hall');
    const TX_BASE = 'perspective(900px) rotateX(1.5deg)';
    let arrastreX = null, arrastreY = null;
    const sueltaGaleria = () => { gallery.style.transform = ''; gallery.style.opacity = ''; };
    // El arrastre nativo de imagenes del navegador cancelaba el gesto al
    // empezar sobre la foto de un trofeo (pointercancel) — comportamiento
    // erratico segun donde empezaras. Se corta de raiz.
    hall.addEventListener('dragstart', e => e.preventDefault());
    hall.addEventListener('pointerdown', e => { arrastreX = e.clientX; arrastreY = e.clientY; });
    // la captura del puntero espera a que el gesto sea arrastre de verdad:
    // capturar en el pointerdown secuestraba el click y las vitrinas no se
    // podian seleccionar pinchando en ellas.
    const capturaSiArrastre = e => {
      if (arrastreX == null) return;
      if (Math.abs(e.clientX - arrastreX) > 8) {
        try { hall.setPointerCapture(e.pointerId); } catch (err) {}
        hall.removeEventListener('pointermove', capturaSiArrastre);
      }
    };
    hall.addEventListener('pointerdown', () => hall.addEventListener('pointermove', capturaSiArrastre));
    hall.addEventListener('pointerup', () => hall.removeEventListener('pointermove', capturaSiArrastre));
    hall.addEventListener('pointermove', e => {
      if (arrastreX == null) return;
      const dx = e.clientX - arrastreX;
      gallery.style.transform = TX_BASE + ' translateX(' + dx + 'px)';
      gallery.style.opacity = String(1 - Math.min(Math.abs(dx) / 480, .5));
    });
    hall.addEventListener('pointerup', e => {
      if (arrastreX == null) return;
      const dx = e.clientX - arrastreX, dy = e.clientY - arrastreY;
      arrastreX = null;
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const dir = dx < 0 ? 1 : -1;
        const salida = gallery.animate([
          { transform: TX_BASE + ' translateX(' + dx + 'px)', opacity: 1 - Math.min(Math.abs(dx) / 480, .5) },
          { transform: TX_BASE + ' translateX(' + (dx + (dx < 0 ? -170 : 170)) + 'px)', opacity: 0 },
        ], { duration: 170, easing: 'ease-in', fill: 'forwards' });
        salida.onfinish = () => { salida.cancel(); sueltaGaleria(); renderRoom((roomIndex + dir + rooms.length) % rooms.length, dir); };
      } else {
        const vuelta = gallery.animate([
          { transform: TX_BASE + ' translateX(' + dx + 'px)', opacity: 1 - Math.min(Math.abs(dx) / 480, .5) },
          { transform: TX_BASE + ' translateX(0)', opacity: 1 },
        ], { duration: 280, easing: 'cubic-bezier(.2,.9,.3,1.25)' });
        vuelta.onfinish = sueltaGaleria;
      }
    });
    hall.addEventListener('pointercancel', () => { arrastreX = null; sueltaGaleria(); });
    q('[data-m="next"]').addEventListener('click', () => { const ix = rooms[roomIndex].idxs; select(ix[(active + 1) % ix.length]); });
    museum.tabIndex = -1;
    renderRoom(0);
    museum.focus({ preventScroll: true });
  }

  function mountGaleria() {
    const caja = root.querySelector('#dbgal');
    const scene = root.querySelector('#dbgal-scene');
    const cinta = root.querySelector('#dbgal-cinta');
    const pared = root.querySelector('#dbgal-pared');
    if (!caja || !scene || !cinta) return;
    let meta = [];
    try { meta = JSON.parse(caja.dataset.meta || '[]'); } catch (e) { meta = []; }
    const panel = root.querySelector('#dbgal-panel');

    let target = 0, cur = 0, parX = 0, parTarget = 0;
    const maxScroll = () => Math.max(0, cinta.scrollWidth - scene.clientWidth + 60);
    const clampT = v => Math.max(-maxScroll(), Math.min(0, v));

    const tick = () => {
      if (!document.body.contains(caja)) return;
      cur += (target - cur) * 0.11;
      parX += (parTarget - parX) * 0.07;
      if (Math.abs(target - cur) < 0.15) cur = target;
      cinta.style.transform = `translate3d(${(cur + parX * 14).toFixed(1)}px,0,0)`;
      pared.style.transform = `translate3d(${(cur * 0.22 + parX * 26).toFixed(1)}px,0,0)`;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    scene.addEventListener('pointermove', e => {
      const r = scene.getBoundingClientRect();
      parTarget = ((e.clientX - r.left) / r.width - 0.5) * 2;
    });
    scene.addEventListener('pointerleave', () => { parTarget = 0; });

    let drag = null, moved = 0;
    scene.addEventListener('pointerdown', e => {
      drag = { x: e.clientX }; moved = 0;
      scene.setPointerCapture(e.pointerId);
    });
    scene.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      moved += Math.abs(dx);
      target = clampT(target + dx);
      drag = { x: e.clientX };
    });
    const suelta = () => { drag = null; };
    scene.addEventListener('pointerup', suelta);
    scene.addEventListener('pointercancel', suelta);

    scene.addEventListener('wheel', e => {
      target = clampT(target - (e.deltaY + e.deltaX) * 1.1);
      e.preventDefault();
    }, { passive: false });

    const vitrinas = () => [...caja.querySelectorAll('.dbgal__vitrina')];
    const centrar = el => {
      target = clampT(-(el.offsetLeft - scene.clientWidth / 2 + el.offsetWidth / 2));
    };
    const salto = dir => {
      const lista = vitrinas();
      if (!lista.length) return;
      const centro = -target + scene.clientWidth / 2;
      let mejor = 0, mejorD = 1e9;
      lista.forEach((el, i) => {
        const c = el.offsetLeft + el.offsetWidth / 2;
        const d = Math.abs(c - centro);
        if (d < mejorD) { mejorD = d; mejor = i; }
      });
      const sig = Math.max(0, Math.min(lista.length - 1, mejor + dir));
      centrar(lista[sig]);
    };

    function abrePanel(idx) {
      const m = meta[idx];
      if (!m || !panel) return;
      panel.innerHTML = `<button class="dbgal__pcerrar" data-gal="cerrar" aria-label="cerrar">✕</button>
        <h4>${E(compT(m.title))}</h4><b class="dbgal__pn">${m.n}</b>
        <div class="dbgal__pyears">${m.years.map(y => `<span>${E(y)}</span>`).join('')}</div>`;
      panel.hidden = false;
    }
    const cierraPanel = () => { if (panel) panel.hidden = true; };

    caja.addEventListener('click', e => {
      if (e.target.closest('[data-gal="cerrar"]')) { cierraPanel(); return; }
      const ctl = e.target.closest('[data-gal]');
      if (ctl) {
        const k = ctl.dataset.gal;
        if (k === 'next') salto(1);
        else if (k === 'prev') salto(-1);
        return;
      }
      if (moved > 8) return;
      const vit = e.target.closest('.dbgal__vitrina');
      if (vit) { centrar(vit); abrePanel(+vit.dataset.g); }
    });

    document.addEventListener('keydown', function teclas(e) {
      if (!document.body.contains(caja)) { document.removeEventListener('keydown', teclas); return; }
      if (e.target.closest('textarea, input')) return;
      if (e.key === 'Escape') cierraPanel();
    });
  }

  function viewSquad() {
    const { t, G } = api;
    const tm = teamOf(st.club, st.season), squad = squadOf(st.club, st.season), coach = coachInfo(st.club, st.season);
    // Estado REAL de plantilla (spec ROADMAP 2026-12-08: la leyenda
    // continúa/fichaje/ascendido/baja viva — antes solo vivía en los datos
    // de ejemplo). Con plantilla real se deriva del diff de plantillas
    // T-1 → T de la misma liga; cuando el pack de la temporada anterior
    // no existe en el registro (la 2000/01 o los huecos de ligas menores)
    // se cae al año de llegada f.j de los hechos. Sin spoilers por
    // construcción: solo se mira al pasado de la temporada consultada —
    // las bajas son las del verano previo, del mismo grano epistémico
    // que los fichajes.
    const y0s = yearOf(st.season);
    const rcReal = realClub(st.club, st.season);
    let bajas = [];
    if (rcReal && rcReal.squad && rcReal.squad.length) {
      const prevKey = prevSeasonKey(st.season);
      const cdb = W().db().clubs[st.club];
      const prevSlot = cdb && cdb.seasons && prevKey ? cdb.seasons[prevKey] : null;
      const prevIds = prevSlot && prevSlot.squad && prevSlot.squad.length ? prevSlot.squad : null;
      // Clave de cruce entre temporadas: el qid es estable; los ids
      // sintéticos (club-pN) cambian de índice cada temporada y cruzan
      // por nombre (misma persona, mismo literal en ambos packs).
      const keyOf = pl => (pl.id && !/-p\d+$/.test(pl.id)) ? pl.id : 'n:' + String(pl.name || '').toLowerCase();
      const marca = (pl, estaba) => {
        if (estaba) return 'cont';
        const f = pl.f || {};
        return (f.hg0 && f.j === y0s && !f.pcl) ? 'up' : 'new';
      };
      if (prevIds) {
        const prevPls = prevIds.map(id => playerInfo(id, prevKey)).filter(Boolean);
        const prevKeys = new Set(prevPls.map(keyOf));
        const curKeys = new Set(squad.map(keyOf));
        squad.forEach(pl => { pl.status = marca(pl, prevKeys.has(keyOf(pl))); });
        bajas = prevPls.filter(pp => !curKeys.has(keyOf(pp)));
        bajas.forEach(pp => { pp.status = 'down'; });
      } else {
        // Sin diff posible: regla del año de llegada. Las bajas no se
        // pueden saber sin la plantilla de T-1 — límite honesto.
        squad.forEach(pl => {
          const f = pl.f || {};
          pl.status = (typeof f.j === 'number' && f.j >= y0s) ? marca(pl, false) : 'cont';
        });
        // La carga perezosa de T-1 corre paralela al prefetch vecino: si
        // alimenta datos nuevos se repinta para que aparezcan las bajas
        // (y el diff afina las marcas). Sin bucle: solo se repinta cuando
        // de verdad llega un pack (fed > 0) y el contexto sigue siendo
        // el de la plantilla que lo pidió.
        if (prevKey && PCF.packboot && PCF.packboot.ensureLeague) {
          const ctx = st.season + '|' + st.country + '|' + st.tier + '|' + st.club;
          PCF.packboot.ensureLeague(prevKey, st.country, st.tier).then(fed => {
            if (!fed || !visible) return;
            if ((st.season + '|' + st.country + '|' + st.tier + '|' + st.club) !== ctx) return;
            render();
          });
        }
      }
    }
    // Rediseño 2026-12-08: filas ricas — dorsal, edad y chip de media con
    // escala de color; el entrenador deja de flotar suelto y corona la
    // vista como cartel ancho de cristal alineado con las columnas.
    const medChip = p => {
      const m = +p.med || 0;
      if (!m) return '';
      const tier = m >= 85 ? 'elite' : m >= 78 ? 'alta' : m >= 70 ? 'media' : 'base';
      return `<span class="db-pl__med db-pl__med--${tier}" title="${E(t('Media'))}">${m}</span>`;
    };
    const subLine = p => {
      const bits = [];
      if (p.num) bits.push(`<em class="db-pl__num">#${E(String(p.num))}</em>`);
      const age = ageAt(p.born, st.season);
      if (age !== '' && age != null) bits.push(`${age} ${E(t('años'))}`);
      return bits.length ? `<span class="db-pl__sub">${bits.join(' · ')}</span>` : '';
    };
    const row = p => `<button class="db-pl" data-db="player:${E(p.id)}">
        <span class="db-pl__ava">${avatarFoto(tm, p.pos, p.id)}</span>
        <span class="db-pl__tx"><span class="db-pl__n">${E(p.name)}</span>${subLine(p)}</span>
        <i class="db-mark db-mark--${E(p.status || 'cont')}"></i>${medChip(p)}
      </button>`;
    const col = (pos, label, cls) => {
      const jugadores = squad.filter(p => p.pos === pos);
      // Las bajas del verano se cuelgan al final de su columna con la
      // marca roja: nunca fueron de ESTA plantilla, pero completan el
      // movimiento del mercado (el contador de la cabecera solo cuenta
      // la plantilla vigente).
      const bj = bajas.filter(p => p.pos === pos);
      const rows = jugadores.map(row).join('') + bj.map(row).join('');
      return `<section class="db-col ${cls}"><h3 style="--c:${POS_COL[pos]}"><span>${E(t(label))}</span><b>${jugadores.length}</b></h3><div class="db-col__rows">${rows || `<p class="db-empty db-empty--s">${E(t('Sin jugadores.'))}</p>`}</div></section>`;
    };
    return `
      <button class="db-coachcard" data-db="coach"><span class="db-coachcard__lab">${E(t('Entrenador'))}</span><span class="db-coachcard__n">${E(coach.name || '—')}</span><span class="db-coachcard__go">›</span></button>
      ${squad.length ? `<div class="dbq">${col('POR', 'Porteros', 'g-por')}${col('DEF', 'Defensas', 'g-def')}${col('MED', 'Medios', 'g-med')}${col('DEL', 'Delanteros', 'g-del')}</div>
      <div class="db-legend"><span><i class="db-mark db-mark--cont"></i>${E(t('Continúa'))}</span><span><i class="db-mark db-mark--new"></i>${E(t('Nuevo fichaje'))}</span><span><i class="db-mark db-mark--up"></i>${E(t('Ascendido del filial'))}</span><span><i class="db-mark db-mark--down"></i>${E(t('Baja en el equipo'))}</span></div>`
        : `<div class="dbp dbp--page">${empty('No hay plantilla para esta temporada. Activa los datos de ejemplo o importa tus datos.')}</div>`}
      <div class="db-actions"><button class="db-btn db-btn--flat" data-db="print">${E(t('Imprimir'))}</button><button class="db-btn db-btn--back" data-db="back">${E(t('Volver'))}</button></div>`;
  }

  const PLAYER_TABS = [['tecnicas', 'C.Técnicas'], ['palmares', 'Palmarés'], ['trayectoria', 'Trayectoria'], ['internac', 'Internac.'], ['anecdotario', 'Anecdotario'], ['anterior', 'Temp. anterior']];
  const PLAYER_SUB = [['datos', 'Datos'], ['notas', 'Notas'], ['seguimiento', 'Seguimiento']];
  const COACH_TABS = [['sistemas', 'Sistemas habituales'], ['palmares', 'Palmarés'], ['anecdotario', 'Anecdotario'], ['ultima', 'Última temporada'], ['trayectoria', 'Trayectoria']];
  const COACH_SUB = [['otros', 'Otros'], ['notas', 'Notas'], ['declaraciones', 'Declaraciones']];

  const tabs = (list, active, kind, p) => `<nav class="db-tabs db-tabs--${kind}" role="tablist">${list.map(([k, l]) => `<button role="tab" class="db-tab${k === active ? ' is-on' : ''}${p.has && p.has[k] === false ? ' is-empty' : ''}" data-db="page:${k}" aria-selected="${k === active}">${E(api.t(l))}</button>`).join('')}</nav>`;
  const notesBox = id => { let v = ''; try { v = localStorage.getItem(NOTE_KEY + id) || ''; } catch (e) { /* sin almacenamiento */ } return `<textarea class="db-notes" id="db-notes" data-note="${E(id)}" placeholder="${E(api.t('Escribe aquí tus notas…'))}" spellcheck="false">${E(v)}</textarea>`; };
  const datesUpTo = (list, season, key = 'season') => (list || []).filter(x => yearOf(x[key]) <= yearOf(season));

  function viewPlayer() {
    const { t } = api;
    const p = playerInfo(st.player, st.season);
    if (!p) return empty('Sin datos.');
    const tm = teamOf(st.club, st.season);
    const age = ageAt(p.born, st.season);
    const seasons = W().seasons(), idx = seasons.indexOf(st.season), prev = seasons[idx - 1];
    const prevP = prev ? playerInfo(st.player, prev) : null;
    const career = datesUpTo(p.career, st.season), caps = datesUpTo(p.caps, st.season);
    const trivia = (p.trivia || []).filter(x => yearOf(x.from) <= yearOf(st.season)).map(x => x.text);
    const trRows = trRowsOf(p);
    // Prioridad al palmarés REAL por membresía en plantillas campeonas
    // (hechos pal del pack); los títulos inventados del interruptor demo
    // solo se usan cuando no hay datos reales — mismo patrón que la
    // trayectoria.
    const palRows = palRowsOf(p);
    const honours = palRows.length ? palRows : datesUpTo(p.honours, st.season);
    // Internacionalidades REALES (hechos nt del pack); las inventadas del
    // interruptor demo solo se usan cuando no hay datos reales — mismo
    // patrón que la trayectoria y el palmarés.
    const ntRows = ntRowsOf(p);
    const has = { tecnicas: !!p.tecnicas, palmares: honours.length > 0, trayectoria: career.length > 0 || trRows.length > 0, internac: ntRows.length > 0 || caps.length > 0, anecdotario: trivia.length > 0, anterior: !!(prevP && prevP.stats) };
    // Bio redactada por hechos reales (spec perfiles): las plantillas i18n
    // se componen en el contexto de la temporada y el club CONSULTADOS —
    // la base de datos no es la temporada ni el equipo del usuario.
    const bio = (!p.demo && p.f && PCF.perfil && PCF.perfil.describe)
      ? PCF.perfil.describe({ ...p, age: age === '' ? null : age }, { year: yearOf(st.season), club: tm.name })
      : [];
    const pg = st.page;
    let body = '';
    if (pg === 'datos') {
      body = `${band(t('Datos personales'))}<div class="db-pd">
        <figure class="db-photo">${avatarFoto(tm, p.pos, p.id, true)}<figcaption>${pfChips(p)}</figcaption></figure>
        <div class="db-pd__grid">
          ${field('Lugar de nacimiento', val(p.born && p.born.place), 'c-slate wide')}${field('Fecha', val(dateEs(p.born && p.born.date)), 'c-slate2')}
          ${field('Edad', age === '' ? '—' : `${age} ${E(t('años'))}`, 'c-slate')}${field('Nacionalidad', val(p.nationality), 'c-slate')}${field('Internacional', !p.demo && ntRows.length ? E(t(ntRows.some(r => r.senior) ? 'Internacional absoluto' : 'Internacional en categorías inferiores')) : val(p.international), 'c-slate2')}
          ${field('Procedencia', val(!p.demo && p.from ? aliasClubName(p.from) : p.from), 'c-green wide3')}
          ${field('Altura', val(p.height), 'c-plum')}${field('Peso', val(p.weight), 'c-plum')}${field('Dorsal', val(p.num), 'c-plum')}
        </div></div>${bio.length ? `<section class="dbp dbp--bio dbp--pbio"><h3 class="db-bio__title">${E(t('Su historia'))}</h3>${bio.map(sent => `<p>${sent}</p>`).join('')}</section>` : ''}`;
    } else if (pg === 'tecnicas') {
      body = `${band(t('Características técnicas'))}<div class="db-tec"><figure class="db-tec__pitch">${pitchArt(p.zone, p.pos, p.num, p.id, pfList(p))}<figcaption>${E(t('Por dónde juega'))}</figcaption></figure><div class="db-text">${p.tecnicas ? `<p>${E(p.tecnicas)}</p>` : empty('Sin datos para esta temporada.')}</div></div>`;
    } else if (pg === 'palmares') {
      body = `${band(t('Palmarés'))}${honours.length ? table(['Año', 'Título', 'Club'], honours.map(h => [h.season, compT(h.title), h.club])) : empty('Sin datos para esta temporada.')}`;
    } else if (pg === 'trayectoria') {
      // Prioridad a la trayectoria REAL (hechos tr del pack); la inventada
      // del interruptor demo solo se usa cuando no hay datos reales.
      const rows = trRows.length
        ? trRows.map(r => [r.cal ? String(r.y) : fmtSeason(r.y), r.team, r.div ? compT(r.div) : '—', r.pj, r.gol])
        : career.map(c => [c.season, c.team, c.div, c.pj, c.gol]);
      body = `${band(t('Trayectoria'))}${rows.length ? table(['Temp.', 'Equipo', 'División', 'Part.', 'Gol.'], rows) : empty('Sin datos para esta temporada.')}`;
    } else if (pg === 'internac') {
      const rows = ntRows.length
        ? ntRows.map(r => [r.season, r.team, r.pj, r.gol])
        : caps.map(c => [c.season, c.team, c.pj, c.gol]);
      body = `${band(t('Internacionalidades'))}${rows.length ? table(['Temp.', 'Selección::nacional', 'Part.', 'Gol.'], rows) : empty('Sin datos para esta temporada.')}`;
    } else if (pg === 'anecdotario') {
      body = `${band(t('Anecdotario'))}${bullets(trivia)}`;
    } else if (pg === 'anterior') {
      const s = prevP && prevP.stats;
      body = `${band(`${t('Temporada anterior')} · ${prev || '—'}`)}${s ? statsTable(s) : empty('Sin datos de la temporada anterior.')}`;
    } else if (pg === 'notas') {
      body = `${band(t('Notas'))}${notesBox(p.id)}`;
    } else if (pg === 'seguimiento') {
      body = `${band(`${t('Seguimiento')} · ${st.season}`)}${p.stats ? statsTable(p.stats) : empty('Sin datos para esta temporada.')}`;
    }
    return `${tabs(PLAYER_TABS, PLAYER_TABS.some(x => x[0] === pg) ? pg : '', 'top', { has })}
      <div class="dbp dbp--page">${body}</div>
      ${tabs(PLAYER_SUB, PLAYER_SUB.some(x => x[0] === pg) ? pg : '', 'sub', {})}
      <div class="db-actions"><button class="db-btn db-btn--flat" data-db="page:notas">${E(t('Notas'))}</button><button class="db-btn db-btn--flat" data-db="print">${E(t('Imprimir'))}</button><button class="db-btn db-btn--back" data-db="back">${E(t('Volver'))}</button></div>`;
  }

  function statsTable(s) {
    return table(['Partidos', 'Titular', 'Minutos', 'Goles', 'Asist.', 'Amarillas', 'Rojas', 'Media'], [[s.pj, s.tit, s.min, s.gol, s.asi, s.ama, s.roj, s.media]], 'db-table--stats');
  }

  function viewCoach() {
    const { t } = api;
    const c = coachInfo(st.club, st.season);
    const y = st.season;
    const honours = datesUpTo(c.honours, y), trivia = (c.trivia || []).filter(x => yearOf(x.from) <= yearOf(y)).map(x => x.text);
    const cp = (c.career && c.career.player) || [], cc = (c.career && c.career.coach) || [];
    const seasons = W().seasons(), idx = seasons.indexOf(st.season);
    const has = { sistemas: !!c.sistemas, palmares: honours.length > 0, anecdotario: trivia.length > 0, ultima: !!c.last, trayectoria: cp.length + cc.length > 0 };
    const pg = st.page;
    let body = '';
    if (pg === 'sistemas') body = `${band(t('Sistemas habituales'))}<div class="db-text db-text--full">${c.sistemas ? `<p>${E(c.sistemas)}</p>` : empty('Sin datos para esta temporada.')}</div>`;
    else if (pg === 'palmares') body = `${band(t('Palmarés'))}${honours.length ? table(['Año', 'Título', 'Club'], honours.map(h => [h.season, compT(h.title), h.club])) : empty('Sin datos para esta temporada.')}`;
    else if (pg === 'anecdotario') body = `${band(t('Anecdotario'))}${bullets(trivia)}`;
    else if (pg === 'ultima') body = `${band(`${t('Temporada')} ${y}`)}${c.last ? table(['Partidos', 'Ganados', 'Empatados', 'Perdidos', 'Posición'], [[c.last.pj, c.last.g, c.last.e, c.last.p, c.last.pos ? c.last.pos + 'º' : '—']]) : empty('Sin datos para esta temporada.')}`;
    else if (pg === 'trayectoria') body = `${band(t('Trayectoria'))}<h4 class="db-h4">${E(t('Trayectoria como jugador'))}</h4>${cp.length ? table(['Temp.', 'Equipo', 'División', 'Part.', 'Gol.'], datesUpTo(cp, y).map(r => [r.season, r.team, r.div, r.pj, r.gol])) : empty('Sin datos.')}<h4 class="db-h4">${E(t('Trayectoria como entrenador'))}</h4>${cc.length ? table(['Temp.', 'Equipo', 'Div.', 'Pos.', 'Comentario'], datesUpTo(cc, y).map(r => [r.season, r.team, r.div, r.pos, r.com])) : empty('Sin datos.')}`;
    else if (pg === 'notas') body = `${band(t('Notas'))}${notesBox(c.id)}`;
    else if (pg === 'declaraciones') body = `${band(`${t('Declaraciones')} · ${y}`)}${bullets(c.declaraciones)}`;
    else body = `${band(t('Datos personales'))}<div class="db-pd db-pd--coach"><div class="db-pd__grid">
        ${field('Lugar de nacimiento', val(c.born && c.born.place), 'c-slate wide')}${field('Fecha', val(dateEs(c.born && c.born.date)), 'c-slate2')}
        ${field('Edad', ageAt(c.born, y) === '' ? '—' : `${ageAt(c.born, y)} ${E(t('años'))}`, 'c-slate')}${field('Nacionalidad', val(c.nationality), 'c-slate')}${field('Club', val(teamOf(st.club, y).name), 'c-green')}</div></div>`;
    void idx;
    return `${tabs(COACH_TABS, COACH_TABS.some(x => x[0] === pg) ? pg : '', 'top', { has })}
      <div class="dbp dbp--page">${body}</div>
      ${tabs(COACH_SUB, COACH_SUB.some(x => x[0] === pg) ? pg : 'otros', 'sub', {})}
      <div class="db-actions"><button class="db-btn db-btn--flat" data-db="page:notas">${E(t('Notas'))}</button><button class="db-btn db-btn--flat" data-db="print">${E(t('Imprimir'))}</button><button class="db-btn db-btn--back" data-db="back">${E(t('Volver'))}</button></div>`;
  }

  /* ---------- pintado general ---------- */
  function titleOf() {
    const { t } = api;
    if (st.view === 'clubs') return t('Base de datos');
    const c = clubInfo(st.club, st.season);
    if (st.view === 'club') return c.name;
    if (st.view === 'honours') return `${c.team.name} · ${t('Palmarés')}`;
    if (st.view === 'squad') return c.team.name;
    if (st.view === 'player') { const p = playerInfo(st.player, st.season); return p ? p.name : c.team.name; }
    if (st.view === 'coach') return coachInfo(st.club, st.season).name;
    return t('Base de datos');
  }

  function render() {
    const { t, G } = api;
    const seasons = W().seasons(), i = seasons.indexOf(st.season);
    const tm = st.club ? teamOf(st.club, st.season) : null;
    // Puerta de carga honesta: si el pack del contexto (temporada+pais+division)
    // sigue en vuelo, no se pinta NADA parcial — ni 'sin datos' prematuros ni
    // inventados de relleno. Solo la pantalla de carga hasta que llegue.
    const esperandoPack = PCF.packboot && PCF.packboot.leagueReady && !PCF.packboot.leagueReady(st.season, st.country, st.tier);
    const body = esperandoPack ? '' : ({ clubs: viewClubs, club: viewClub, honours: viewHonours, squad: viewSquad, player: viewPlayer, coach: viewCoach })[st.view]();
    const demoOn = st.demo;
    root.querySelector('.db').innerHTML = `
      <header class="ps__head db-head" style="--i:0"><h1>${E(titleOf())}</h1>${tm ? `<span class="db-head__crest">${G.crest(tm)}</span>` : ''}</header>
      <div class="db-bar">
        ${st.view === 'clubs' ? `<button class="db-exit" data-db="back" title="${E(t('Menú principal'))}">‹ ${E(t('Menú principal'))}</button>` : ''}
        <div class="db-crumbs">${crumbs()}</div>
        <button class="db-demo${demoOn ? ' is-on' : ''}" data-db="demo" aria-pressed="${demoOn}" title="${E(t('Datos de ejemplo inventados para probar la pantalla'))}">${E(t('Datos de ejemplo'))}: <b>${E(t(demoOn ? 'sí' : 'no'))}</b></button>
        <div class="db-season" role="group" aria-label="${E(t('Temporada'))}">
          <button class="ts-yr-nav" data-db="yprev"${i <= 0 ? ' disabled' : ''} aria-label="${E(t('Anterior'))}">‹</button>
          <button class="db-season__label db-season__jump" data-db="ypanel" title="${E(t('Elegir temporada'))}"><small>${E(t('Temporada'))}</small><b>${E(st.season)}</b></button>
          <button class="ts-yr-nav" data-db="ynext"${i >= seasons.length - 1 ? ' disabled' : ''} aria-label="${E(t('Siguiente'))}">›</button>
          ${st.ypanel ? seasonPanel() : ''}
        </div>
      </div>
      <main class="db-main db-main--${st.view}" id="db-main">${body}</main>
      <div class="db-loading" id="db-loading" role="status" aria-label="${E(t('Cargando'))}">
        <div class="db-loading__frame">
          <span class="db-loading__tag">${E(t('Base de datos'))}</span>
          <div class="db-loading__main"><span class="db-loading__ball"></span><b>${E(t('Cargando datos'))}</b></div>
          <div class="db-loading__bar"><span></span></div>
        </div>
      </div>`;
    // Toda llegada de contenido entra con la subida suave al ritmo elegido —
    // incluida la recarga perezosa del pack, que antes pisaba la animacion
    // en curso con un corte seco (por eso no se veian las transiciones).
    const mm = root.querySelector('#db-main');
    if (mm && api.SET.get('transitions')) {
      mm.classList.remove('db-swap');
      void mm.offsetWidth;
      mm.classList.add('db-swap');
    }
    // El mapa de selección es un componente vivo (worldmap): se monta tras
    // pintar la vista de clubes y se guarda en `map` para las rutas rápidas.
    if (st.view === 'clubs') mountMap();
    else map = null;
    if (st.view === 'honours') mountMuseo();
    // Puerta de carga estilo juego: la cortina cubre el contenido hasta que
    // todos los recursos visibles estan en memoria. Cada render arranca un
    // ciclo con su generacion; si el usuario navega antes de tiempo, los
    // cierres viejos no levantan la cortina de la vista nueva.
    const mm0 = root.querySelector('#db-main');
    const cortina = root.querySelector('#db-loading');
    const gen = (render.gen = (render.gen || 0) + 1);
    // Con la puerta cerrada (pack en vuelo) la pantalla de carga ES la
    // pantalla: visible al instante y sin ciclo de imagenes — detras no hay
    // nada que esperar, y el propio render de la llegada del pack la
    // sustituira. Antes se levantaba sola en milisegundos porque la lista
    // de precargas estaba vacia, y el hueco de 'sin datos' quedaba a la vista.
    if (esperandoPack) {
      if (cortina) cortina.classList.add('is-in');
      return;
    }
    const pendientes = [];
    // Foto real del estadio (mediaflag): resolver + precargar en memoria
    // antes de inyectar — la sustitucion ya se hace con la imagen lista.
    if (st.view === 'club' && window.PCFMediaFlag && PCFMediaFlag.resolver) {
      const wrap = root.querySelector('.db-stadium-wrap');
      if (wrap && !wrap.dataset.foto) {
        const stadiumName = (clubInfo(st.club, st.season) || {}).stadium || '';
        const vista = st.club + '|' + st.season;
        pendientes.push(PCFMediaFlag.resolver({ cid: st.club, stadium: stadiumName }).then(url => {
          if (!url) return;
          return precarga(url).then(() => {
            if (wrap.isConnected && st.view === 'club' && (st.club + '|' + st.season) === vista) {
              wrap.innerHTML = `<img class="db-stadium db-stadium--foto" src="${E(url)}" alt="">`;
              wrap.dataset.foto = '1';
            }
          });
        }).catch(() => {}));
      }
    }
    // Precarga de todas las imagenes pintadas (escudos, fotos de jugadores):
    // las de memoria comparten cache con el DOM y aparecen instantaneas.
    if (mm0) mm0.querySelectorAll('img[src]').forEach(img => {
      if (img.complete) return;  // ya resuelta (cache o rota): no hay nada que esperar
      pendientes.push(new Promise(res => {
        img.addEventListener('load', res, { once: true });
        img.addEventListener('error', res, { once: true });
      }));
    });
    // Solo se hace visible si la carga tarda de verdad: en los cambios
    // instantaneos (pestanas, contenido en cache) ni parpadea — asi lo
    // que se percibe es el barrido a la velocidad elegida, no un flash.
    const mostrar = setTimeout(() => {
      if (cortina && cortina.isConnected && render.gen === gen && !levantar.hecha) cortina.classList.add('is-in');
    }, 200);
    const levantar = () => {
      if (!cortina || !cortina.isConnected || render.gen !== gen) return;
      levantar.hecha = true;
      clearTimeout(mostrar);
      cortina.classList.remove('is-in');
      cortina.classList.add('is-out');
      const tdur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--t-dur')) || 700;
      setTimeout(() => cortina.remove(), tdur * 0.4 + 60);
    };
    // Red de seguridad: jamas bloquear la pantalla mas alla de 6s aunque la red se cuelgue.
    Promise.race([Promise.all(pendientes), new Promise(r => setTimeout(r, 6000))]).then(levantar);
    // Prefetch vecinos: con la vista asentada, las temporadas anterior y
    // siguiente de la misma liga se traen en reposo. ensureLeague deduplica,
    // asi que repetir no cuesta nada — y el paso de ano, que antes pagaba la
    // descarga entera en el momento del clic, se vuelve instantaneo.
    if (PCF.packboot && PCF.packboot.ensureLeague && st.country) {
      clearTimeout(render._pf);
      const tmp = st.season, pais = st.country, div = st.tier;
      render._pf = setTimeout(() => {
        if (st.season !== tmp || st.country !== pais) return;  // ya se movio: no gastar en contexto viejo
        const ss = W().seasons(), ii = ss.indexOf(tmp);
        [ii - 1, ii + 1].forEach(j => {
          if (j >= 0 && j < ss.length) PCF.packboot.ensureLeague(ss[j], pais, div);
        });
      }, 900);
    }
  }

  /* Precarga una imagen en memoria; resuelve tambien en error para que un
     fichero roto no deje la cortina echada para siempre. */
  function precarga(src) {
    return new Promise(res => {
      const im = new Image();
      im.onload = im.onerror = () => res();
      im.src = src;
    });
  }

  /* Panel de salto directo: décadas como columna y años en rejilla —
     emparentado con el teamsel pero con trazado propio de archivo. */
  function seasonPanel() {
    const { t } = api;
    const seasons = W().seasons();
    const decades = {};
    seasons.forEach(s => { const d = s.slice(0, 3) + '0'; (decades[d] = decades[d] || []).push(s); });
    const acts = Object.keys(decades).sort();
    const dact = st.ypanelDecade && decades[st.ypanelDecade] ? st.ypanelDecade : acts[acts.length - 1];
    st.ypanelDecade = dact;
    return `<div class="db-ypanel" role="dialog" aria-label="${E(t('Elegir temporada'))}">
      <div class="db-ypanel__decades">${acts.map(d => `<button class="db-ypd${d === dact ? ' is-on' : ''}" data-db="ydecade:${d}">${E(d)}s</button>`).join('')}</div>
      <div class="db-ypanel__years">${decades[dact].map(s => `<button class="db-ypy${s === st.season ? ' is-on' : ''}" data-db="yjump:${E(s)}">${E(s)}</button>`).join('')}</div>
    </div>`;
  }

  function crumbs() {
    const { t } = api;
    const parts = [[t('Base de datos'), 'clubs']];
    if (st.club) parts.push([teamOf(st.club, st.season).name, 'club']);
    if (['squad', 'player', 'coach'].includes(st.view)) parts.push([t('Plantilla'), 'squad']);
    if (st.view === 'player') parts.push([(playerInfo(st.player, st.season) || {}).short || '', null]);
    if (st.view === 'coach') parts.push([t('Entrenador'), null]);
    if (st.view === 'honours') parts.push([t('Palmarés'), null]);
    return parts.map(([l, v], k) => (v && k < parts.length - 1 ? `<button data-db="goto:${v}">${E(l)}</button>` : `<span>${E(l)}</span>`)).join('<i>›</i>');
  }

  /* ---------- navegación ---------- */
  const PARENT = { club: 'clubs', honours: 'club', squad: 'club', player: 'squad', coach: 'squad' };

  /* Guarda de presencia (spec UX: navegar de año dentro de una ficha):
     si al cambiar de temporada el club no está en la liga, se vuelve al
     listado; si el jugador no estaba en el club esa temporada, se sale de
     su ficha a la plantilla. Solo decide cuando el pack real está cargado
     (slot de temporada presente): durante la carga perezosa no se expulsa
     a nadie por falso negativo. */
  const guardPresence = () => {
    if (st.club) {
      const lg = W().find(st.season, st.country, st.tier);
      const cdb = W().db().clubs[st.club];
      if (!lg || !lg.teams.some(t => t.id === st.club)) { st.club = ''; st.view = 'clubs'; return; }
      if (st.view === 'player' && cdb && cdb.seasons && cdb.seasons[st.season]) {
        const inSquad = (cdb.seasons[st.season].squad || []).includes(st.player);
        if (!inSquad) { st.view = 'squad'; st.page = 'datos'; }
      }
    }
  };

  function setSeason(s) {
    if (!s || s === st.season) return;
    api.Sound.click();
    st.season = s;
    ensureFed();
    guardPresence();
    render();
  }
  const step = d => { const ss = W().seasons(), j = ss.indexOf(st.season) + d; if (ss[j]) setSeason(ss[j]); };

  /* Carga perezosa de datos reales: al cambiar de liga/temporada se pide
     el pack correspondiente y, si alimenta datos nuevos, se repinta. */
  let fedReq = 0;
  let fedTimer = 0;
  const ensureFed = () => {
    if (!PCF.packboot || !PCF.packboot.ensureLeague) return;
    const ticket = ++fedReq;
    // Anti-rebote: el contexto se anota al instante pero la descarga espera
    // a que el usuario se asiente. Los pasos intermedios no cuestan nada.
    const season = st.season, country = st.country, tier = st.tier;
    // Si la puerta ya estaba abierta al hacer clic (pack alimentado — cada vez
    // mas comun con el prefetch vecino), la resolucion no aporta nada: el
    // primer render ya pinto el contenido completo y un segundo render solo
    // reinicia la transicion a mitad — el doble arranque que se percibia.
    const yaListo = PCF.packboot.leagueReady ? PCF.packboot.leagueReady(season, country, tier) : false;
    clearTimeout(fedTimer);
    fedTimer = setTimeout(() => {
      PCF.packboot.ensureLeague(season, country, tier).then(fed => {
        if (!fed && yaListo) return;
      // Sin chequeo de ticket: render() siempre lee el estado ACTUAL, asi que
      // un render de mas es inofensivo — pero uno de menos dejaba la cortina
      // echada para siempre cuando cualquier clic intermedio invalidaba el
      // ticket de la cadena que traia el pack. Cada llegada repinta.
        if (visible) {
          guardPresence();
          // En la vista de clubes el pack solo alimenta el lateral: refresco
          // quirurgico en vez de render completo (que demolia el mapa y
          // relanzaba la animacion de entrada — la doble transicion).
          if (!(st.view === 'clubs' && map && root.querySelector('.dbm__side') && swapSide())) render();
        }
      });
    }, 260);
  };

  function act(cmd) {
    const i = cmd.indexOf(':'), k = i < 0 ? cmd : cmd.slice(0, i), v = i < 0 ? '' : cmd.slice(i + 1);
    const S = api.Sound;
    if (k === 'ypanel') { st.ypanel = !st.ypanel; S.click(); render(); return; }
    if (k === 'yprev') return step(-1);
    if (k === 'ynext') return step(1);
    S.click();
    if (k === 'region') {
      st.region = v;
      root.querySelectorAll('.dbm .ts-reg').forEach(b => b.classList.toggle('is-on', b.dataset.db === 'region:' + v));
      if (map) { map.setRegion(v); return; }
      render(); return;
    }
    if (k === 'country') {
      const regionAntes = st.region;
      st.country = v; const l = W().countries(st.season)[v]; st.tier = l ? l[0].tier : 1;
      st.region = regionOf(v);
      if (map) {
        map.setSelected(v);
        // el zoom del atlas solo cuando el pais salta de region — reencuadrar
        // la misma vista producia una doble transicion solapada con el panel
        if (st.region !== regionAntes) map.setRegion(st.region);
        root.querySelectorAll('.dbm .ts-reg').forEach(b => b.classList.toggle('is-on', b.dataset.db === 'region:' + st.region));
        const packListo = PCF.packboot && PCF.packboot.leagueReady ? PCF.packboot.leagueReady(st.season, st.country, st.tier) : true;
        swapSide(!packListo);
        ensureFed();
        return;
      }
    }
    else if (k === 'tier') {
      st.tier = Number(v);
      if (map && st.view === 'clubs') {
        if (swapSide()) { ensureFed(); return; }
      }
    }
    else if (k === 'ydecade') { st.ypanelDecade = v; render(); return; }
    else if (k === 'yjump') { st.ypanel = false; setSeason(v); return; }
    else if (k === 'club') { st.club = v; st.view = 'club'; }
    else if (k === 'squad') st.view = 'squad';
    else if (k === 'honours') st.view = 'honours';
    else if (k === 'player') { st.player = v; st.view = 'player'; st.page = 'datos'; }
    else if (k === 'coach') { st.view = 'coach'; st.page = 'otros'; }
    else if (k === 'page') st.page = v;
    else if (k === 'goto') { st.view = v; if (v === 'clubs') st.club = ''; st.page = 'datos'; }
    else if (k === 'demo') { st.demo = !st.demo; try { localStorage.setItem(DEMO_KEY, st.demo ? '1' : '0'); } catch (e) { /* nada */ } if (!st.demo && st.view === 'player' && !playerInfo(st.player, st.season)) st.view = 'squad'; }
    else if (k === 'print') { window.print(); return; }
    else if (k === 'back') { if (st.view === 'clubs') { hide(); return; } st.view = PARENT[st.view] || 'clubs'; st.page = st.view === 'player' ? 'datos' : st.page; if (st.view === 'clubs') st.club = ''; }
    ensureFed();
    render();
    const m = root.querySelector('#db-main');
    if (m) m.scrollTop = 0;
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
    try { st.demo = localStorage.getItem(DEMO_KEY) !== '0'; } catch (e) { st.demo = true; }
    const seasons = W().seasons();
    const cur = W().current();
    // Peticion del usuario: la base de datos abre siempre en la ULTIMA
    // temporada disponible, no en la del manager en curso.
    st.season = seasons[seasons.length - 1];
    st.country = cur.country || 'ES'; st.tier = Number(cur.tier) || 1;
    // Peticion del usuario: la base de datos arranca siempre en España.
    if ((W().countries(st.season) || {}).ES) { st.country = 'ES'; st.tier = 1; }
    // Peticion del usuario: la entrada es siempre identica, sin memoria de
    // la visita anterior — ultima temporada, Espana, atlas en Europa, sin
    // paneles ni zoom ni ficha abierta.
    st.view = 'clubs'; st.club = ''; st.page = 'datos'; st.player = '';
    st.ypanel = false; st.region = 'europa';
    if (!seasons.length && PCF.packboot && PCF.packboot.loadWorld) {
      PCF.packboot.loadWorld().then(() => {
        if (!visible) return;
        const ss = W().seasons(), c2 = W().current();
        st.season = ss[ss.length - 1];
        st.country = c2.country || 'ES'; st.tier = Number(c2.tier) || 1;
        if ((W().countries(st.season) || {}).ES) { st.country = 'ES'; st.tier = 1; }
        ensureFed();
        render();
      });
    }
    ensureFed();
    render();
    animate('is-entering');
  }
  function hide() { visible = false; animate('is-leaving', () => { root.hidden = true; }); }

  function mount(a) {
    api = a;
    root = document.createElement('section');
    root.className = 'launcher setup dbscreen';
    root.id = 'dbscreen';
    root.hidden = true;
    root.innerHTML = '<div class="lp ps db"></div>';
    document.body.insertBefore(root, document.getElementById('modal'));
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-db]');
      if (b && !b.disabled) act(b.dataset.db);
    });
    root.addEventListener('input', e => {
      if (e.target.id !== 'db-notes') return;
      try { localStorage.setItem(NOTE_KEY + e.target.dataset.note, e.target.value); } catch (er) { /* nada */ }
    });
    let wheelAt = 0;
    root.addEventListener('wheel', e => {
      if (!e.target.closest || !e.target.closest('.db-season')) return;
      e.preventDefault();
      const now = performance.now(); if (now - wheelAt < 140) return; wheelAt = now;
      step(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    document.addEventListener('keydown', e => {
      if (!visible || !document.getElementById('modal').hidden) return;
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      if (e.key === 'Escape') { e.preventDefault(); act('back'); }
    });
  }

  return { mount, show, hide, get visible() { return visible; } };
})();
