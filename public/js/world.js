/* =========================================================================
   PC FÚTBOL 7 · REMAKE — MUNDO: ligas por país, división y temporada
   Aquí se registran todas las ligas disponibles. La pantalla "Elige tu equipo"
   lee este registro: los países se iluminan en el mapa según la temporada elegida.

   AÑADIR UNA LIGA (en un archivo js/ligas/loquesea.js o aquí mismo):

     PCF.world.add({
       season:  '1999/2000',          // temporada (texto "AAAA/AAAA" o "AAAA/AA")
       country: 'ES',                 // código ISO de 2 letras (ver js/mapdata.js)
       tier:    1,                    // 1 = primera división, 2 = segunda...
       name:    'Primera división',
       teams: [ { id:'ATM', name:'C. At. Madrid', short:'ATM', stadium:'Vicente Calderón',
                  strength:82, colors:['#d4142a','#f8fafc'], pattern:'stripes', coach:'...' }, ... ]
     });

   También vale PCF.world.addAll([ {...}, {...} ]) con un array (p. ej. un JSON descargado).
   pattern: solid | stripes | hoops | half | band | diagonal.   strength: 40–95 aprox.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.world = (() => {
  const D = PCF.DATA;
  const LEAGUES = [];
  const SEGUNDA0 = D.segundaTeams;
  const START_KEY = 'pcf7-inicio';
  const GO_KEY = 'pcf7-entrar';

  /* ---------- registro ---------- */
  const seasonKey = s => parseInt(String(s), 10) || 0;

  function add(l) {
    if (!l || !l.season || !l.country || !Array.isArray(l.teams) || !l.teams.length) return null;
    const tier = Number(l.tier) || 1;
    const country = String(l.country).toUpperCase();
    const idx = LEAGUES.findIndex(x => x.season === l.season && x.country === country && x.tier === tier);
    const entry = {
      season: String(l.season), country, tier, name: l.name || ('División ' + tier),
      /* Clubes reales de Segunda en el pack (factory F-26, Promanager):
         el selector de ofertas solo ilumina ligas con cobertura. */
      seg2: Number(l.seg2) || 0,
      teams: l.teams.map(tm => ({ coach: '', stadium: '', strength: 65, pattern: 'solid', colors: ['#64748b', '#f8fafc'], ...tm,
        short: tm.short || String(tm.name || tm.id).replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 3).toUpperCase() }))
    };
    if (idx >= 0) LEAGUES[idx] = entry; else LEAGUES.push(entry);
    return entry;
  }
  const addAll = arr => (Array.isArray(arr) ? arr : [arr]).forEach(add);

  const seasons = () => [...new Set(LEAGUES.map(l => l.season))].sort((a, b) => seasonKey(a) - seasonKey(b));
  const leaguesOf = (country, season) => LEAGUES.filter(l => l.country === country && l.season === season).sort((a, b) => a.tier - b.tier);
  const countries = season => {
    const out = {};
    LEAGUES.filter(l => l.season === season).forEach(l => { (out[l.country] = out[l.country] || []).push(l); });
    return out;
  };
  const find = (season, country, tier) => LEAGUES.find(l => l.season === season && l.country === country && l.tier === Number(tier));

  /* La temporada empieza el primer domingo desde el 20 de agosto. */
  function seasonStart(season) {
    const y = seasonKey(season);
    const d = new Date(y, 7, 20);
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    return { y, m: d.getMonth(), d: d.getDate() };
  }

  /* ---------- selección activa ---------- */
  const readSaved = () => { try { return JSON.parse(localStorage.getItem(START_KEY) || 'null'); } catch (e) { return null; } };
  let booted = null; // lo que está cargado ahora mismo en el motor

  /* Carga una selección en PCF.DATA. Debe ocurrir antes de que arranque el motor. */
  function apply(sel) {
    const lg = sel && find(sel.season, sel.country, sel.tier);
    if (!lg || !lg.teams.some(t => t.id === sel.team)) return false;
    D.season = lg.season;
    D.seasonStart = seasonStart(lg.season);
    D.teams = lg.teams;
    D.userTeam = sel.team;
    D.leagueName = lg.name;
    D.saveKey = isDefault(sel) ? null : ['pcf7', lg.season.replace('/', '-'), lg.country, lg.tier, sel.team].join('-');
    if (sel.name) D.userManager = sel.name;
    D.competitions.liga.name = lg.name;
    // Rivales de Copa de categoría inferior: la división de abajo del mismo país y año, si existe.
    const lower = find(lg.season, lg.country, lg.tier + 1);
    D.segundaTeams = lower ? lower.teams.map(t => ({ ...t, league: lower.name })) : (lg.country === 'ES' ? SEGUNDA0 : []);
    D.competitions.liga.short = lg.name;
    booted = { season: sel.season, country: sel.country, tier: Number(sel.tier), team: sel.team };
    return true;
  }
  const DEFAULT = () => ({ season: DEFAULT_SEASON, country: 'ES', tier: 1, team: DEFAULT_TEAM });
  const isDefault = s => s.season === DEFAULT_SEASON && s.country === 'ES' && Number(s.tier) === 1 && s.team === DEFAULT_TEAM;
  const DEFAULT_SEASON = D.season, DEFAULT_TEAM = D.userTeam, DEFAULT_NAME = D.userManager;
  const current = () => booted || (window.PCF.packboot && PCF.packboot.booted && PCF.packboot.booted()) || DEFAULT();

  /* ¿Hace falta recargar el motor para jugar con esta selección? */
  const sameGame = s => { const c = current(); return c.season === s.season && c.country === s.country && c.tier === Number(s.tier) && c.team === s.team; };

  /* Guarda la elección. Devuelve true si se puede entrar ya; false si la página se recarga. */
  function start(sel) {
    if (sel.name) D.userManager = sel.name;
    try { localStorage.setItem(START_KEY, JSON.stringify(sel)); } catch (e) { /* sin almacenamiento */ }
    if (sameGame(sel)) return true;
    if (window.PCF_EXTERNAL_DATA && window.PCF.packboot) { PCF.packboot.prepare(sel); return false; }
    try { sessionStorage.setItem(GO_KEY, '1'); } catch (e) { /* sin sesión */ }
    location.reload();
    return false;
  }
  /* Tras recargar, entra directamente al despacho. */
  function consumeAutoEnter() {
    try { if (sessionStorage.getItem(GO_KEY)) { sessionStorage.removeItem(GO_KEY); return true; } } catch (e) { /* nada */ }
    return false;
  }

  /* ---------- datos de muestra (desactivados: se usa la base de datos real) ---------- */
  if (!window.PCF_EXTERNAL_DATA) {
  const T = (id, name, stadium, strength, c1, c2, pattern = 'solid') =>
    ({ id, name, short: name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase(), stadium, strength, colors: [c1, c2], pattern });
  const W = '#f8fafc', K = '#111827', R = '#dc2626', B = '#1d4ed8', Y = '#facc15', CL = '#7f1d3a', SK = '#7dd3fc';

  // España 1999/2000: los 20 equipos del juego base.
  add({ season: D.season, country: 'ES', tier: 1, name: 'Primera división', teams: D.teams });

  // Inglaterra (muestra: sustituye estos datos por los tuyos)
  const ENG = (p, rows) => rows.map(r => ({ ...T(p + r[0], ...r.slice(1)), short: r[0] }));
  add({ season: '1999/2000', country: 'GB', tier: 1, name: 'Premier League', teams: ENG('GB-', [
    ['MUN', 'Manchester United', 'Old Trafford', 90, R, W], ['ARS', 'Arsenal', 'Highbury', 86, R, W, 'band'], ['LEE', 'Leeds United', 'Elland Road', 80, W, B],
    ['LIV', 'Liverpool', 'Anfield', 82, R, W], ['CHE', 'Chelsea', 'Stamford Bridge', 84, B, W], ['AVL', 'Aston Villa', 'Villa Park', 78, CL, SK],
    ['SUN', 'Sunderland', 'Stadium of Light', 73, R, W, 'stripes'], ['LEI', 'Leicester City', 'Filbert Street', 72, B, W], ['WHU', 'West Ham United', 'Upton Park', 75, CL, SK],
    ['TOT', 'Tottenham Hotspur', 'White Hart Lane', 77, W, '#1e3a8a'], ['NEW', 'Newcastle United', "St James' Park", 79, W, K, 'stripes'], ['MID', 'Middlesbrough', 'Riverside Stadium', 73, R, W],
    ['EVE', 'Everton', 'Goodison Park', 74, B, W], ['COV', 'Coventry City', 'Highfield Road', 70, SK, W], ['SOU', 'Southampton', 'The Dell', 71, R, W, 'stripes'],
    ['DER', 'Derby County', 'Pride Park', 71, W, K], ['BRA', 'Bradford City', 'Valley Parade', 66, CL, Y, 'stripes'], ['WIM', 'Wimbledon', 'Selhurst Park', 69, B, Y],
    ['SHW', 'Sheffield Wednesday', 'Hillsborough', 68, B, W, 'stripes'], ['WAT', 'Watford', 'Vicarage Road', 64, Y, K]
  ]) });
  add({ season: '1999/2000', country: 'GB', tier: 2, name: 'First Division', teams: ENG('GB2-', [
    ['CHA', 'Charlton Athletic', 'The Valley', 68, R, W], ['MCI', 'Manchester City', 'Maine Road', 69, SK, W], ['IPS', 'Ipswich Town', 'Portman Road', 66, B, W],
    ['BAR', 'Barnsley', 'Oakwell', 60, R, W, 'stripes'], ['BIR', 'Birmingham City', "St Andrew's", 63, B, W], ['BOL', 'Bolton Wanderers', 'Reebok Stadium', 64, W, '#1e3a8a'],
    ['WOL', 'Wolverhampton', 'Molineux', 63, Y, K], ['HUD', 'Huddersfield Town', 'McAlpine Stadium', 58, B, W, 'stripes'], ['FUL', 'Fulham', 'Craven Cottage', 62, W, K],
    ['QPR', 'Queens Park Rangers', 'Loftus Road', 60, B, W, 'hoops'], ['BLB', 'Blackburn Rovers', 'Ewood Park', 66, B, W, 'half'], ['NOR', 'Norwich City', 'Carrow Road', 60, Y, '#16a34a'],
    ['TRA', 'Tranmere Rovers', 'Prenton Park', 56, W, B], ['NFO', 'Nottingham Forest', 'City Ground', 65, R, W], ['CRY', 'Crystal Palace', 'Selhurst Park', 62, B, R, 'stripes'],
    ['SHU', 'Sheffield United', 'Bramall Lane', 63, R, W, 'stripes'], ['STO', 'Stockport County', 'Edgeley Park', 54, B, W], ['POR', 'Portsmouth', 'Fratton Park', 58, B, W],
    ['CRE', 'Crewe Alexandra', 'Gresty Road', 55, R, W], ['GRI', 'Grimsby Town', 'Blundell Park', 53, K, W, 'stripes'], ['WBA', 'West Bromwich Albion', 'The Hawthorns', 60, '#1e3a8a', W, 'stripes'],
    ['WAL', 'Walsall', 'Bescot Stadium', 52, R, W], ['PVA', 'Port Vale', 'Vale Park', 52, W, K], ['SWI', 'Swindon Town', 'County Ground', 52, R, W]
  ]) });
  add({ season: '1995/1996', country: 'GB', tier: 1, name: 'Premier League', teams: ENG('GB-', [
    ['MUN', 'Manchester United', 'Old Trafford', 88, R, W], ['NEW', 'Newcastle United', "St James' Park", 85, W, K, 'stripes'], ['LIV', 'Liverpool', 'Anfield', 83, R, W],
    ['AVL', 'Aston Villa', 'Villa Park', 78, CL, SK], ['ARS', 'Arsenal', 'Highbury', 80, R, W, 'band'], ['EVE', 'Everton', 'Goodison Park', 75, B, W],
    ['BLB', 'Blackburn Rovers', 'Ewood Park', 82, B, W, 'half'], ['TOT', 'Tottenham Hotspur', 'White Hart Lane', 77, W, '#1e3a8a'], ['NFO', 'Nottingham Forest', 'City Ground', 74, R, W],
    ['WHU', 'West Ham United', 'Upton Park', 72, CL, SK], ['CHE', 'Chelsea', 'Stamford Bridge', 76, B, W], ['MID', 'Middlesbrough', 'Ayresome Park', 70, R, W],
    ['LEE', 'Leeds United', 'Elland Road', 74, W, B], ['WIM', 'Wimbledon', 'Selhurst Park', 68, B, Y], ['SHW', 'Sheffield Wednesday', 'Hillsborough', 71, B, W, 'stripes'],
    ['COV', 'Coventry City', 'Highfield Road', 67, SK, W], ['SOU', 'Southampton', 'The Dell', 66, R, W, 'stripes'], ['MCI', 'Manchester City', 'Maine Road', 68, SK, W],
    ['QPR', 'Queens Park Rangers', 'Loftus Road', 66, B, W, 'hoops'], ['BOL', 'Bolton Wanderers', 'Burnden Park', 64, W, '#1e3a8a']
  ]) });

  }

  /* Si hay una elección guardada, se aplica antes de que arranque el motor.
     Con datos externos esto lo hace packboot.js de forma síncrona. */
  if (!window.PCF_EXTERNAL_DATA) {
    const saved = readSaved();
    if (saved && !apply(saved)) { try { localStorage.removeItem(START_KEY); } catch (e) { /* nada */ } }
  }

  /* ---------- BASE DE DATOS (clubes/jugadores/entrenadores por temporada) ----------
     PCF.world.addDB({ clubs: {...}, players: {...}, coaches: {...} })
     Los datos se fusionan por id y por temporada (merge profundo). Lo que
     falte se muestra como "—" en la interfaz. packboot alimenta esto desde
     los SeasonPacks con los hechos de carrera (export_facts). */
  const DB = { clubs: {}, players: {}, coaches: {} };
  const mergeDeep = (a, b) => {
    Object.keys(b || {}).forEach(k => {
      const v = b[k];
      if (v && typeof v === 'object' && !Array.isArray(v)) a[k] = mergeDeep(a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? a[k] : {}, v);
      else a[k] = v;
    });
    return a;
  };
  const addDB = d => { ['clubs', 'players', 'coaches'].forEach(k => mergeDeep(DB[k], (d || {})[k])); };

  return {
    add, addAll, seasons, leaguesOf, countries, find, current, start, apply, consumeAutoEnter, sameGame,
    addDB, db: () => DB,
    all: () => LEAGUES.slice(), saved: readSaved, defaultName: () => DEFAULT_NAME
  };
})();
