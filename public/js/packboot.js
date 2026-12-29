/* =========================================================================
   PC FÚTBOL 7 · REMAKE — PUENTE DE DATOS DINÁMICOS (packboot)

   Conecta el motor con la base de datos generada offline (SeasonPacks):
   · Fase síncrona (al evaluarse este script, antes que league.js): inyecta
     el payload de arranque guardado en localStorage dentro de PCF.DATA.
   · Fase asíncrona: carga data/world.json (registro de ligas) para la
     pantalla "Elige tu equipo" y, al confirmar la selección, descarga el
     SeasonPack, deriva el payload y recarga la página — el mismo patrón
     que el motor ya usa para cambiar de liga.

   El payload contiene solo lo que el motor necesita para arrancar:
   equipos de la liga, plantilla del usuario, mercado de fichajes y economía.
   ========================================================================= */
window.PCF = window.PCF || {};
window.PCF_EXTERNAL_DATA = 1; // world.js: no registrar datos de muestra

PCF.packboot = (() => {
  /* Los packs y la interfaz usan los nombres propios de su fuente. El mapa
     solo migra partidas antiguas cuyo payload ya guardó los alias anteriores. */
  const LEGACY_CLUB_NAMES = Object.freeze({
    'Málaja CF': 'Málaga CF',
    'Real Madridejos': 'Real Madrid CF',
    'FC Barsalona': 'FC Barcelona',
    'Barsalona': 'Barcelona',
    'Atlético Madrilejos': 'Atlético de Madrid',
    'Zevilla FC': 'Sevilla FC',
    'Valencina CF': 'Valencia CF',
    'Athletic Basain': 'Athletic Club',
    'Real Donosti': 'Real Sociedad',
    'Villarrial CF': 'Villarreal CF',
    'Real Bettis': 'Real Betis',
    'Numanlia': 'Numancia',
    'Palmeirras': 'Palmeiras',
    'Interr nilan': 'Inter Milan',
  });
  function aliasClub(name) {
    return LEGACY_CLUB_NAMES[name] || name;
  }
  function restoreLegacyClubNames(value) {
    if (Array.isArray(value)) return value.map(restoreLegacyClubNames);
    if (!value || typeof value !== 'object') return typeof value === 'string' ? aliasClub(value) : value;
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, restoreLegacyClubNames(child)]));
  }


  const BOOT_KEY = 'pcf7-boot';
  const D = PCF.DATA;
  let worldPromise = null;
  let REG = null; // ligas del registro indexadas por "season|country|tier"

  /* ---------------------------------------------------------------------
     FASE 1 — INYECCIÓN SÍNCRONA (se ejecuta al cargar el script)
  --------------------------------------------------------------------- */
  function readPayload() {
    try { return JSON.parse(localStorage.getItem(BOOT_KEY) || 'null'); } catch (e) { return null; }
  }

  function inject() {
    const p = readPayload();
    if (!p || !Array.isArray(p.teams) || p.teams.length < 2) return null;
    if (!p.teams.some(t => t.id === p.team)) return null;

    D.season = p.season;
    if (p.country) D.country = p.country;
    if (p.seasonStart) D.seasonStart = p.seasonStart;
    D.teams = restoreLegacyClubNames(p.teams);
    D.userTeam = p.team;
    D.leagueName = p.leagueName || '';
    if (p.manager) D.userManager = p.manager;
    if (p.squad && p.squad.length) D.squad = restoreLegacyClubNames(p.squad);
    if (p.transfers && p.transfers.length) D.transfers = restoreLegacyClubNames(p.transfers);
    if (p.economy) {
      D.startMoney = p.economy.startMoney;
      D.startBudget = p.economy.startBudget;
      D.baseWages = p.economy.baseWages;
      D.tvIncome = p.economy.tvIncome;
      D.stadiumCapacity = p.economy.stadiumCapacity;
      /* Factor de demanda de taquilla (slice 7): en Segunda la grada se
         vacía aunque el aforo no encoja. Payloads legados sin la clave:
         demanda intacta, como siempre. */
      D.gateDemand = typeof p.economy.gateDemand === 'number' ? p.economy.gateDemand : 1;
      /* Aforo real del recinto del pack (factory F-14): solo alimenta el
         techo estructural de las ampliaciones — el stadiumCapacity
         económico sigue intacto por decisión cerrada (smoke-fuerza-jugada). */
      D.stadiumReal = (typeof p.economy.stadiumReal === 'number' && p.economy.stadiumReal >= 5000)
        ? p.economy.stadiumReal : 0;
    }
    D.youth = Array.isArray(p.youth) ? p.youth : [];
    if (Array.isArray(p.youthPlus) && p.youthPlus.length) D.youthPlus = p.youthPlus;
    if (p.offseason) D.offseason = p.offseason;
    if (p.career) D.career = p.career;
    /* La continuidad del banquillo y la pizarra (slice 6): empleados
       envejecidos, táctica, formación y once en claves estables — los
       siembra newState al nacer la temporada. Solo existe en carreras
       con transición; sin la clave, regeneración y once automático de
       siempre. */
    if (p.continuity) D.continuity = p.continuity;
    if (p.leaguePlayers && Object.keys(p.leaguePlayers).length) D.leaguePlayers = p.leaguePlayers;
    /* La ventana de invierno pre-derivada (mercado de invierno): datos
       estáticos de la temporada, no estado. league.js los aplica al cruzar
       la mitad del calendario y los re-deriva igual tras cada load. */
    if (p.winter) D.winter = p.winter;
    /* Las bolsas se pisan siempre que el payload las trae, incluso vacías:
       una bolsa vacía es un DATO del mundo (post-horizonte no hay clubes
       reales de otras ligas y Europa se apaga honestamente), no ausencia
       de dato — con la guarda de "no vacío" resucitaban los equipos
       inventados del data.js de emergencia. Los payloads legados sin la
       clave siguen cayendo al default como hasta ahora. */
    if (Array.isArray(p.segundaTeams)) D.segundaTeams = p.segundaTeams;
    /* Los cedidos del usuario en curso (slice 16): la forma derive más
       la metadata de la cesión — lectura en Plantilla, sin interacción. */
    if (Array.isArray(p.userLoans)) D.userLoans = p.userLoans;
    /* La bolsa de cesiones hacia el usuario (slice 17; censo de las dos
       divisiones desde el slice 20 — en Segunda los propietarios de
       Primera son el escalón arriba exacto): las ofertas de la
       pretemporada, congeladas como el mercado de fichajes. Vacía es dato
       honesto (el grande no recibe — nadie supera su escalón); ausencia
       en payloads legados = la feature no existía, sin bolsa inventada. */
    if (Array.isArray(p.loanMarket)) D.loanMarket = p.loanMarket;
    if (Array.isArray(p.uefaTeams)) D.uefaTeams = p.uefaTeams;
    /* La división que juega el usuario esta temporada (slice 3 segunda
       mitad): 1 es la élite, 2 es el descenso. Sin la clave — arranques
       nuevos y carreras legadas — siempre es la élite. */
    D.div = (p.comp && Number(p.comp.div)) || 1;
    /* Liga Promanager (factory F-26): la carrera nació de una oferta de
       Segunda — marca de modo para la interfaz («· Pro» en el desk). */
    if (p.promanager) D.promanager = true;
    /* pos_prev real del arranque (slice 15): dato derivado del pack vivo,
       no estado — la reputación T0 lo consulta solo sin memoria de career.
       Ausente en payloads legados y ascendidos: rep = plantilla, honesto. */
    D.posPrev = typeof p.posPrev === 'number' ? p.posPrev : null;
    /* Libro de récords del club (F2-6): archivo real del pack, derivado
       cada boot. Ausente en packs sin el dato = null, sin récords que
       batir (hueco honesto del archivo). */
    D.clubRecords = (p.clubRecords && typeof p.clubRecords === 'object') ? p.clubRecords : null;
    if (D.competitions && D.competitions.liga) {
      D.competitions.liga.name = D.leagueName || D.competitions.liga.name;
      D.competitions.liga.short = D.competitions.liga.name;
      /* Europa en dos pisos: la Champions hereda el andamiaje de la UEFA
         (rondas, semanas) con su nombre y premio propios. La Copa de la UEFA
         pasó a llamarse Europa League en 2009/10 — el nombre sigue la época. */
      const uefaCfg = D.competitions.uefa;
      if (uefaCfg && !D.competitions.ucl) {
        const y0 = parseInt(D.season, 10) || 2000;
        if (y0 >= 2009) { uefaCfg.name = 'Europa League'; uefaCfg.short = 'Europa League'; }
        D.competitions.ucl = JSON.parse(JSON.stringify(uefaCfg));
        Object.assign(D.competitions.ucl, {
          id: 'ucl', name: 'Champions League', short: 'Champions',
          prize: Math.round((uefaCfg.prize || 250) * 1.8),
          finalVenue: 'Estadio olímpico'
        });
      }
    }
    // Cada partida guarda en su propia clave para no mezclar ligas.
    D.saveKey = ['pcf7', String(p.season).replace(/\//g, '-'), p.country, p.tier, p.team].join('-');
    /* careerId (slice 4): la identidad de la carrera contra la
       contaminación de saves — la clave de grabación colisiona entre una
       carrera muerta y una nueva con mismo equipo y temporada. Los
       payloads legados no la traen: se acuña aquí y se persiste en el
       propio payload (migración no destructiva — el save legado se
       adopta porque no se puede saber mejor). */
    if (!p.careerId) {
      p.careerId = mintCareerId();
      try { localStorage.setItem(BOOT_KEY, JSON.stringify(p)); } catch (e) { /* sin persistencia: vive en memoria */ }
    }
    D.careerId = p.careerId;
    /* originSeason: la temporada semilla de la carrera — el ancla de la
       composición divergente (slice 3). Las partidas arrancadas antes de
       su existencia no lo traen: el fallback es la temporada del propio
       payload (límite documentado — esas carreras legadas reanclan como
       el comportamiento antiguo, no hay forma de reconstruir su origen). */
    return { season: p.season, country: p.country, tier: Number(p.tier), team: p.team, originSeason: p.originSeason || p.season, careerId: p.careerId };
  }

  /* Id de carrera: único por carrera nacida, sin semántica — solo sirve
     para distinguir el save de una carrera del de otra que pisa la misma
     clave. Tiempo + azar en base36, sobra para un solo navegador. */
  function mintCareerId() {
    return 'c' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  }

  const booted = inject();

  /* ---------------------------------------------------------------------
     FASE 2 — REGISTRO DE LIGAS (asíncrono, para "Elige tu equipo")
  --------------------------------------------------------------------- */
  let worldReady = false;
  function loadWorld() {
    if (worldPromise) return worldPromise;
    worldPromise = fetch('data/world.json')
      .then(r => { if (!r.ok) throw new Error('world.json ' + r.status); return r.json(); })
      .then(data => {
        REG = {};
        (data.leagues || []).forEach(lg => {
          PCF.world.add({
            season: lg.season, country: lg.country, tier: lg.tier, name: lg.name, seg2: lg.seg2,
            teams: lg.teams.map(tm => ({
              id: tm.id, name: aliasClub(tm.name), short: tm.short, strength: tm.strength,
              colors: tm.colors, pattern: tm.pattern, stadium: tm.stadium || '', coach: ''
            }))
          });
          REG[lg.season + '|' + lg.country + '|' + lg.tier] = lg;
        });
        worldReady = true;
        return data;
      })
      .catch(err => { console.error('[packboot] no se pudo cargar world.json', err); REG = {}; worldReady = true; return null; });
    return worldPromise;
  }

  /* ---------------------------------------------------------------------
     DERIVACIÓN DEL PAYLOAD desde un SeasonPack
  --------------------------------------------------------------------- */
  const POS_ORDER = { POR: 0, DEF: 1, MED: 2, DEL: 3 };

  /* ---------------------------------------------------------------------
     NOMBRES DE JUGADOR

     El título de Wikipedia ya ES el nombre común del jugador: no se recorta
     a ciegas. Dos piezas por jugador:
       · short   — crónicas, once y banquillo (hueco estrecho).
       · display — plantilla/mercado/noticias, estilo "Zinedine ZIDANE"
                   (apellido en mayúsculas) salvo monónimos y compuestos.

     Reglas del short (validadas contra plantillas reales):
       1. Monónimo ("Raúl", "Sávio"): se queda.
       2. Compuesto con nombre de pila al final ("Roberto Carlos", "João
          Paulo", "Sergi Roberto"): cortar dejaría un nombre de pila sin
          identidad ("Carlos") — se usa el nombre común completo.
       3. Apellido demasiado común para identificar en nombres de dos
          palabras ("Guti Hernández", "Dani Alves", "Xabi Alonso"): en la
          prensa estos jugadores van por nombre completo o apodo — se usa
          el nombre común completo.
       4. Resto: apellido con partículas ("van Persie", "dos Santos").
       5. Colisión dentro de la plantilla: los implicados pasan al nombre
          común completo (hermanos, homonimias de clan).
     El fallo de las reglas 2-3 siempre cae hacia el nombre completo, que
     nunca es incorrecto — solo más largo.
  --------------------------------------------------------------------- */
  /* La forma corta solo resuelve claves internas del digest; los textos que
     ve el usuario conservan el nombre completo y la capitalización de origen. */
  const shortName = (PCF.evolution && PCF.evolution.shortName) || (n => String(n || '?'));
  const displayName = (PCF.evolution && PCF.evolution.displayName) || (n => String(n || '?'));

  /* Deshace colisiones de short dentro de una plantilla: los implicados
     pasan al nombre común completo (raw, sin el formato de mayúsculas). */
  function resolveShortClashes(players) {
    const count = {};
    players.forEach(p => { const k = p.short.toLowerCase(); count[k] = (count[k] || 0) + 1; });
    players.forEach(p => {
      if (count[p.short.toLowerCase()] > 1 && p.short !== p.raw) p.short = p.raw;
      delete p.raw;
    });
    return players;
  }

  function hashStr(s) {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) & 0x7fffffff;
    return h;
  }

  /* El precio plano de mercado de un profesional — la gramática única del
     juego (escala interna; la inflación de época es solo presentación vía
     moneyEraK). Lo usa el catálogo de fichajes del usuario y la tasación
     de los traspasos IA del mercado interior (slice 11): un solo precio de
     mercado, así el usuario contrasta lo que él paga con lo que pagan
     otros. Sin el descuento del director deportivo — ese es del usuario,
     no del mercado. */
  function marketPriceFlat(med, key) {
    const h = hashStr(String(key)) % 100;
    const base = (med - 60) * 40 - 380 + (med >= 90 ? (med - 89) * 60 : 0);
    return Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5);
  }

  function seasonStartOf(season) {
    const y = parseInt(String(season), 10) || 2000;
    const d = new Date(y, 7, 20); // primer domingo desde el 20 de agosto
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    return { y, m: d.getMonth(), d: d.getDate() };
  }

  /* ---------------------------------------------------------------------
     RIVALES DE COPA Y UEFA (ladrillo copas reales)

     Copa: el pack trae la clave `segunda` con los clubes que jugaban de
     verdad en la segunda división del país esa temporada (export_rivals,
     club_season de OpenFootballBase; solo ESP/ENG/ITA/FRA/DEU tienen datos).
     Sin datos, el fondo de la tabla de la propia liga — clubes reales del
     país y momento, que es lo que importa en las primeras rondas.

     UEFA: los mejores clubes reales de las otras ligas europeas de la
     misma temporada, derivados del propio registro (world.json ya está
     cargado en prepare; no cuesta un byte extra). El tier 0-4 se reparte
     por cuantil de fuerza: las primeras rondas tocan campeones de ligas
     menores y las rondas finales a los grandes — espíritu, no clasificación
     exacta. La liga del usuario queda fuera: a esos ya se les ve cada
     semana en liga y copa.
  --------------------------------------------------------------------- */
  const UEFA_ISO3 = new Set([
    'ALB', 'ARM', 'AUT', 'AZE', 'BEL', 'BGR', 'BIH', 'BLR', 'CHE', 'CYP', 'CZE',
    'DEU', 'DNK', 'ENG', 'SCO', 'WAL', 'NIR', 'ESP', 'EST', 'FIN', 'FRA', 'GEO',
    'GRC', 'HRV', 'HUN', 'IRL', 'ISR', 'ITA', 'KAZ', 'LTU', 'LUX', 'LVA', 'MDA',
    'MKD', 'NLD', 'NOR', 'POL', 'PRT', 'ROU', 'RUS', 'SRB', 'SVK', 'SVN', 'SWE',
    'TUR', 'UKR'
  ]);
  // ISO-3 -> nombre del país en español (clave del i18n del motor).
  const COUNTRY_ES = {
    ALB: 'Albania', ARM: 'Armenia', AUT: 'Austria', AZE: 'Azerbaiyán',
    BEL: 'Bélgica', BGR: 'Bulgaria', BIH: 'Bosnia', BLR: 'Bielorrusia',
    CHE: 'Suiza', CYP: 'Chipre', CZE: 'Chequia', DEU: 'Alemania',
    DNK: 'Dinamarca', ENG: 'Inglaterra', SCO: 'Escocia', WAL: 'Gales',
    NIR: 'Irlanda del Norte', ESP: 'España', EST: 'Estonia', FIN: 'Finlandia',
    FRA: 'Francia', GEO: 'Georgia', GRC: 'Grecia', HRV: 'Croacia',
    HUN: 'Hungría', IRL: 'Irlanda', ISR: 'Israel', ITA: 'Italia',
    KAZ: 'Kazajistán', LTU: 'Lituania', LUX: 'Luxemburgo', LVA: 'Letonia',
    MDA: 'Moldavia', MKD: 'Macedonia', NLD: 'Países Bajos', NOR: 'Noruega',
    POL: 'Polonia', PRT: 'Portugal', ROU: 'Rumanía', RUS: 'Rusia',
    SRB: 'Serbia', SVK: 'Eslovaquia', SVN: 'Eslovenia', SWE: 'Suecia',
    TUR: 'Turquía', UKR: 'Ucrania'
  };

  function deriveSegunda(pack, sel, entry, strVivaOf) {
    /* strVivaOf (slice 19): la misma disponibilidad honesta del derive —
       en la bolsa sin plantilla del mundo cae al descriptor bit a bit
       como siempre; en la de liga cerrada (el fondo de la propia tabla)
       los clubes reales miden su plantilla evolucionada. */
    const strOf = (id, fallback) => (typeof strVivaOf === 'function' ? strVivaOf(id, fallback) : fallback);
    if (Array.isArray(pack.segunda) && pack.segunda.length) {
      return pack.segunda.map(r => ({
        id: r.id, name: aliasClub(r.name), short: r.short, strength: strOf(r.id, r.strength),
        colors: r.colors, pattern: r.pattern, league: r.league || '', coach: '', stadium: ''
      }));
    }
    // Sin datos de segunda: el fondo de la tabla de la propia liga (nunca
    // el equipo del usuario, que no puede sortearse contra sí mismo).
    return entry.teams
      .filter(t => t.id !== sel.team)
      .sort((a, b) => a.strength - b.strength)
      .slice(0, 8)
      .map(t => ({
        id: t.id, name: aliasClub(t.name), short: t.short, strength: strOf(t.id, t.strength),
        colors: t.colors, pattern: t.pattern, league: entry.name || '', coach: '', stadium: ''
      }));
  }

  function deriveUefa(sel) {
    if (!REG) return [];
    const ownKey = sel.season + '|' + sel.country + '|' + Number(sel.tier);
    const perLeague = [];
    Object.keys(REG).forEach(k => {
      if (k === ownKey) return;
      const lg = REG[k];
      if (!lg || lg.season !== sel.season) return;
      const iso3 = String(lg.competition || '').split('-')[0];
      if (!UEFA_ISO3.has(iso3)) return;
      const top = (lg.teams || []).slice().sort((a, b) => b.strength - a.strength);
      if (top.length) perLeague.push({ iso3, top });
    });
    // Con pocas ligas cabe el top 3 de cada una; con muchas basta el top 2
    // (y así el payload no crece sin necesidad).
    const take = perLeague.length <= 15 ? 3 : 2;
    const seen = new Set();
    const list = [];
    perLeague.forEach(({ iso3, top }) => {
      top.slice(0, take).forEach(tm => {
        if (!tm.id || seen.has(tm.id)) return;
        seen.add(tm.id);
        list.push({
          id: tm.id, name: aliasClub(tm.name), short: tm.short, strength: tm.strength,
          colors: tm.colors, pattern: tm.pattern, stadium: '', coach: '',
          country: COUNTRY_ES[iso3] || iso3
        });
      });
    });
    list.sort((a, b) => b.strength - a.strength || a.name.localeCompare(b.name));
    /* Dos pisos europeos reales: la mitad fuerte de la bolsa es Champions
       League y la otra mitad la Copa de la UEFA. Los tiers se reparten por
       cuantil DENTRO de cada piso (4 = favoritos de rondas finales,
       0 = minnows de primera ronda) porque el motor filtra por tier exacto
       en cada ronda y necesita bolsa en todos. */
    const corte = Math.ceil(list.length / 2);
    ['ucl', 'uefa'].forEach((euro, gi) => {
      const grupo = list.slice(gi === 0 ? 0 : corte, gi === 0 ? corte : undefined);
      grupo.forEach((tm, i) => {
        const q = i / Math.max(1, grupo.length);
        tm.euro = euro;
        tm.tier = q < 0.2 ? 4 : q < 0.4 ? 3 : q < 0.6 ? 2 : q < 0.8 ? 1 : 0;
      });
    });
    return list;
  }

  /* xray (opcional): la composición divergente de la liga cuando la
     memoria de la carrera ya no es la del registro (slice 3, segunda
     mitad). Lleva teams (descriptores con la misma forma que los del
     registro), leagueName (la división que se juega: 'Segunda División'
     cuando el usuario descendió) y copaBag (los descriptores de la bolsa
     ajena de copa — invertida en Segunda). Sin xray todo es como siempre:
     el registro manda. La maquinaria de mercado/índice/economía no se
     reescribe: solo se le inyecta OTRA lista de equipos. */
  function derive(pack, sel, entry, intl, xray, winterOpts, loanOpts) {
    const clubs = {};
    (pack.clubs || []).forEach(c => { clubs[c.club_qid || c.club_wikipedia_title] = c; });

    /* Fuerza VIVA de arranque (slice 19 — la división jugada evoluciona,
       diseño cerrado en ENTRE-TEMPORADAS §6): la fuerza de partido del
       payload es la de la plantilla que de verdad salta al campo — la
       misma medida strengthOfSquad de los slices 11/15/18, misma escala
       [52,95]. Disponibilidad honesta en el orden del slice 18: plantilla
       compuesta del pack → memoria sintética de la bolsa ajena (viaja en
       xray.synStr) → descriptor estático como red. En T0 es bit a bit la
       del descriptor (la fórmula de export es la misma — control medido
       en las tres eras), así que el arranque de fábrica no se mueve y la
       divergencia entra solo con el mundo. La economía NO se alimenta de
       ella (userStrength sigue leyendo el descriptor intacto de
       compTeams — decisión cerrada: la escala comercial no es la medida
       deportiva y el estadio no encoge con la plantilla). */
    const EVPS = PCF.evolution && PCF.evolution.pack;
    const strVivaOf = (id, fallback) => {
      const c = clubs[id];
      if (c && Array.isArray(c.squad) && c.squad.length
          && EVPS && typeof EVPS.strengthOfSquad === 'function') {
        return EVPS.strengthOfSquad(c.squad);
      }
      const synStr = xray && xray.synStr;
      if (synStr && typeof synStr[id] === 'number' && isFinite(synStr[id])) return synStr[id];
      return fallback;
    };

    // Equipos: el registro es la fuente autorizada (pares, ordenados, con kit)
    // — salvo que la carrera traiga su propia verdad divergente.
    const compTeams = (xray && xray.teams) || entry.teams;
    const teams = compTeams.map(rt => {
      const c = clubs[rt.id];
      return {
        id: rt.id, name: aliasClub(rt.name), short: rt.short,
        /* Entrenador real de la temporada (factory F-15): el pack lo trae
           como {q,n} y el premio de mánager lo firma con nombre propio. */
        coach: (c && c.ch && c.ch.n) || '', stadium: rt.stadium || (c && c.stadium) || '',
        strength: strVivaOf(rt.id, rt.strength), colors: rt.colors, pattern: rt.pattern
      };
    });

    // Plantilla del equipo elegido: jugadores reales con dorsal, posición y media.
    const club = clubs[sel.team];
    const squadRaw = (club && club.squad) || [];
    /* Contratos de años (slice 9): en el arranque de la carrera cada
       jugador firma con las bandas de media/edad/potencial (determinista
       por identidad — la misma carrera firma los mismos contratos). En las
       transiciones el contrato ya viene en la forma de pack y MANDA: no se
       recalcula, es la verdad viva de la carrera. El salario congelado
       viaja igual: solo se copia lo que existe. */
    const CTR = PCF.evolution && PCF.evolution.contracts;
    const y0ctr = parseInt(sel.season, 10) || 2000;
    const squad = resolveShortClashes(squadRaw
      .map((p, i) => {
        const med = Math.max(40, Math.min(99, Math.round((p.pcf && p.pcf.media) || 65)));
        const entry = {
          id: p.qid || (sel.team + '-p' + i),
          num: p.shirt || (i + 1),
          name: displayName(p.name),
          short: shortName(p.name),
          raw: p.name,
          pos: p.position,
          med,
          age: p.age_in_season,
          nat: p.nationality,
          pf: p.pf || null,
          pf2: Array.isArray(p.pf2) ? p.pf2.slice() : null,
          nt: p.nt || null,
          f: p.f || null,
          params: (p.pcf && p.pcf.params) || null
        };
        if (typeof p.contractEnd === 'number' && isFinite(p.contractEnd)) {
          entry.contractEnd = p.contractEnd;
        } else if (CTR) {
          const pot = (p.pcf && p.pcf.potencial_max) || med;
          entry.contractEnd = y0ctr + CTR.yearsFor(med, entry.age, pot, p.qid || p.name);
        }
        /* La duración firmada (TOTAL de la pareja QUEDAN/TOTAL de la
           plantilla) viaja con el contrato; sin sello transportado la
           aproximación honesta es el restante (pareja n/n). */
        if (typeof entry.contractEnd === 'number' && isFinite(entry.contractEnd)) {
          entry.contractTotal = (typeof p.contractTotal === 'number' && isFinite(p.contractTotal) && p.contractTotal > 0)
            ? p.contractTotal : Math.max(1, entry.contractEnd - y0ctr);
        }
        if (typeof p.wage === 'number' && isFinite(p.wage) && p.wage > 0) entry.wage = p.wage;
        /* El techo real viaja como dato derivado (no como revelación de UI):
           la vista previa de renovación del slice 14 necesita la misma
           entrada `pot` que tendrá la gramática del verano en la forma de
           pack, o los contratos de los protegidos jóvenes no serían exactos. */
        const potMax = (p.pcf && p.pcf.potencial_max);
        if (typeof potMax === 'number' && isFinite(potMax)) entry.potential = Math.max(med, Math.min(99, Math.round(potMax)));
        return entry;
      })
      .sort((a, b) => (POS_ORDER[a.pos] - POS_ORDER[b.pos]) || (b.med - a.med) || (a.num - b.num)));

    // Mercado de fichajes: los mejores jugadores de los otros equipos.
    const userStrength = (compTeams.find(t => t.id === sel.team) || {}).strength || 70;
    /* Reputación de origen (slice 15): la fuerza de la plantilla del club
       vendedor en el pack vivo, transportada en cada entrada del mercado.
       El derive se regenera cada boot — no es estado nuevo, es derivación
       cableada como la del slice 11, y co-evoluciona con el mundo: el club
       que vende al crack se achica en la ventana siguiente y el que lo
       compra se hace grande. */
    const EVPB = PCF.evolution && PCF.evolution.pack;
    const strengthOf = EVPB && typeof EVPB.strengthOfSquad === 'function'
      ? c => EVPB.strengthOfSquad(c.squad)
      : () => null;
    const market = [];
    const inferiorMarket = [];
    compTeams.forEach(rt => {
      if (rt.id === sel.team) return;
      const c = clubs[rt.id];
      if (!c) return;
      const cs = strengthOf(c);
      c.squad.forEach(p => market.push({ p, clubName: rt.name, cs }));
      /* Categorías inferiores reales: los juveniles pre-debut que el pack
         documenta en las canteras ajenas. No se inventan futbolistas de
         Segunda — si el pack no trae cantera, la especie inferior no existe.
         La cantera se juzga con la fuerza del club que la cría: la misma
         regla que un fichaje, sin trato especial (documentado en §6). */
      (c.youth || []).forEach(y => inferiorMarket.push({ p: y, clubName: rt.name, inferior: true, cs }));
    });
    market.sort((a, b) => ((b.p.pcf && b.p.pcf.media) || 0) - ((a.p.pcf && a.p.pcf.media) || 0));
    const seenPos = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    const transfers = [];
    const keyOf = m => (m.p.qid || (m.clubName + '|' + m.p.name));
    const clampMarket = (v, a, b) => Math.max(a, Math.min(b, v));
    const medOf = m => {
      if (m.inferior) {
        const h = hashStr(m.p.qid || m.p.name) % 3;
        return clampMarket(Math.round((m.p.potential || 65) * 0.72) + h, 45, 62);
      }
      return Math.round((m.p.pcf && m.p.pcf.media) || 60);
    };
    /* Precio en la escala interna plana del motor (la inflación de época
       es solo presentación vía moneyEraK). Ancla de fábrica: el data.js
       inventado afina a mano med 82 -> ~500 y med 88 -> ~780 con la
       misma pendiente de 40/punto pero intercepto -380 — sin ese
       intercepto la curva quedaba ~1,5-2x por encima del presupuesto
       (200+strength*8, que nunca crece) y el mercado nacía muerto en
       todas las ligas. La prima de galáctico a partir de 90 deja a las
       grandes estrellas en el borde o fuera del alcance — el patrón
       Mendieta del catálogo de fábrica (1.200 vs presupuesto 920). El
       suelo 280 solo muerde en ligas menores: fichas modestas baratas,
       nunca gratis. Los juveniles de cantera tienen curva propia por
       potencial: el crack generacional cuesta aunque hoy tenga media baja. */
    const mkEntry = (m) => {
      const inferior = !!m.inferior;
      const med = medOf(m);
      const h = hashStr(m.p.qid || m.p.name) % 100;
      const qid = m.p.qid || ((inferior ? 'inf' : 'pro') + transfers.length);
      const pot = inferior ? Math.round(m.p.potential || 65) : 0;
      const price = inferior
        ? Math.max(180, Math.round((120 + (pot - 60) * 12 + (h / 100) * 50) / 5) * 5)
        : marketPriceFlat(med, m.p.qid || m.p.name);
      const entry = {
        id: (inferior ? 't-y-' : 't-') + qid,
        name: displayName(m.p.name),
        short: shortName(m.p.name),
        pos: m.p.position,
        med,
        club: aliasClub(m.clubName),
        price,
        note: '',
        age: m.p.age_in_season,
        nat: inferior ? null : m.p.nationality,
        f: inferior ? null : (m.p.f || null),
        leagueCountry: sel.country,
        leagueTier: inferior ? 'inferiores' : 'primera'
      };
      /* La reputación de origen solo viaja cuando es dato real del pack
         vivo — sin ella la entrada no tiene voluntad medible y queda la
         transacción pura de siempre (arranque de fábrica, degradación
         honesta documentada). */
      if (typeof m.cs === 'number' && isFinite(m.cs)) entry.repOrigen = m.cs;
      if (inferior) {
        entry.youthId = 'x-' + qid;
        entry.potential = pot;
      } else {
        /* F3.5 + slice 14: el potencial REAL viaja siempre que el pack lo
           documenta. La lectura del ojeador juvenil sigue acotada a ≤21 en
           potReadEntry; aquí además es la entrada exacta de la gramática
           contractual (un protegido de 22-23 años como Puyol no puede
           firmar/previewar con pot=med por un recorte de transporte). */
        const potMax = m.p.pcf && m.p.pcf.potencial_max;
        if (typeof potMax === 'number' && isFinite(potMax)) entry.potential = Math.max(med, Math.min(99, Math.round(potMax)));
      }
      return entry;
    };
    const inBase = new Set();
    for (const m of market) {
      if (transfers.length >= 12) break;
      const med = medOf(m);
      if (med < 68) continue;
      if (seenPos[m.p.position] >= (m.p.position === 'POR' ? 2 : 4)) continue;
      seenPos[m.p.position]++;
      inBase.add(keyOf(m));
      transfers.push(mkEntry(m));
    }
    /* Bolsa de ojeo (empleados F1.5 + gramática F3.3): más allá de la agenda
       base, la red puede rastrear jugadores que el club no conoce de oficio.
       Especies honestas derivadas del pack: extra (desborde de calidad de
       Primera), joven (≤21), raro (desconocido barato), veterano (30+ no
       estrella) e inferior (juvenil real pre-debut de una cantera ajena).
       packboot solo la PONE en el payload; qué parte se ve la decide el fx
       vivo en league.js (visibleTransfers). Cuotas por especie para que el
       desborde de calidad de las ligas grandes no se coma la bolsa. */
    const speciesOf = m => {
      if (m.inferior) return 'inferior';
      const med = medOf(m);
      const age = m.p.age_in_season;
      if (age != null && age <= 21) return 'joven';
      if (age != null && age >= 30 && med <= 72) return 'veterano';
      if (med >= 68) return 'extra';
      return 'raro';
    };
    const porEspecie = { extra: [], raro: [], joven: [], veterano: [], inferior: [] };
    for (const m of market) {
      if (inBase.has(keyOf(m))) continue;
      if (medOf(m) < 58) continue;
      porEspecie[speciesOf(m)].push(m);
    }
    for (const m of inferiorMarket) {
      if (inBase.has(keyOf(m))) continue;
      if (medOf(m) < 48) continue;
      porEspecie.inferior.push(m);
    }
    const byMed = (a, b) => medOf(b) - medOf(a);
    const byYoung = (a, b) => ((a.p.age_in_season == null ? 99 : a.p.age_in_season) - (b.p.age_in_season == null ? 99 : b.p.age_in_season)) || byMed(a, b);
    const byPot = (a, b) => ((b.p.potential || medOf(b)) - (a.p.potential || medOf(a))) || byYoung(a, b);
    porEspecie.extra.sort(byMed);
    porEspecie.raro.sort(byMed);
    porEspecie.veterano.sort(byMed);
    porEspecie.joven.sort(byYoung);
    porEspecie.inferior.sort(byPot);
    const bolsaSel = [];
    for (const [kind, cuota] of [['extra', 3], ['joven', 3], ['raro', 2], ['veterano', 2], ['inferior', 2]]) {
      porEspecie[kind].slice(0, cuota).forEach(m => { bolsaSel.push(m); inBase.add(keyOf(m)); });
    }
    const resto = market.concat(inferiorMarket)
      .filter(m => !inBase.has(keyOf(m)))
      .filter(m => m.inferior ? medOf(m) >= 48 : medOf(m) >= 58)
      .sort((a, b) => byMed(a, b) || byYoung(a, b));
    for (const m of resto) {
      if (bolsaSel.length >= 12) break;
      bolsaSel.push(m);
      inBase.add(keyOf(m));
    }
    for (const m of bolsaSel) {
      const entry = mkEntry(m);
      entry.scout = speciesOf(m);
      transfers.push(entry);
    }

    /* Bolsa internacional (empleados F3.4): la tanda extranjera del mercado
       se deriva del digest offline de la temporada (export_intl_market), no
       de packs enteros — 8 entradas ocultas con cuotas-garantía por región
       (europa 4 / sudamérica 2 / áfrica 1 / asia 1) y relleno por media si
       una región no tiene ligas documentadas en esa temporada. La liga
       arrancada se filtra entera (al domesticado ya lo cubre el mercado
       doméstico) y se dedupea por qid contra las plantillas domésticas:
       un traspaso de invierno no puede salir dos veces. Precio: la misma
       fórmula plana por media que el mercado doméstico — el coeficiente
       entre ligas es deuda documentada del analista_mercado. */
    const intlPool = ((intl && intl.players) || [])
      .filter(x => x.comp !== entry.competition);
    if (intlPool.length) {
      const qidsDomesticos = new Set();
      compTeams.forEach(rt => {
        const c = clubs[rt.id];
        if (!c) return;
        (c.squad || []).forEach(p => { if (p.qid) qidsDomesticos.add(p.qid); });
      });
      const porRegion = { europa: [], sudamerica: [], africa: [], asia: [] };
      intlPool.forEach(x => {
        if (qidsDomesticos.has(x.q)) return;
        if (porRegion[x.reg]) porRegion[x.reg].push(x);
      });
      Object.values(porRegion).forEach(arr => arr.sort((a, b) => b.med - a.med));
      const capsPos = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
      const cabePos = x => capsPos[x.pos] < (x.pos === 'POR' ? 2 : 4);
      const intlSel = [];
      const enSeleccion = new Set();
      const meterIntl = x => { intlSel.push(x); enSeleccion.add(x.q); capsPos[x.pos]++; };
      for (const [reg, cuota] of [['europa', 4], ['sudamerica', 2], ['africa', 1], ['asia', 1]]) {
        let n = 0;
        for (const x of porRegion[reg]) {
          if (n >= cuota || intlSel.length >= 8) break;
          if (!cabePos(x)) continue;
          meterIntl(x); n++;
        }
      }
      /* Relleno por pura media entre las regiones presentes — la misma
         gramática del «resto» de la bolsa doméstica. */
      const restoIntl = intlPool
        .filter(x => !enSeleccion.has(x.q) && !qidsDomesticos.has(x.q))
        .sort((a, b) => b.med - a.med);
      for (const x of restoIntl) {
        if (intlSel.length >= 8) break;
        if (!cabePos(x)) continue;
        meterIntl(x);
      }
      for (const x of intlSel) {
        const h = hashStr(x.q) % 100;
        const base = (x.med - 60) * 40 - 380 + (x.med >= 90 ? (x.med - 89) * 60 : 0);
        const entry = {
          id: 't-' + x.q,
          name: displayName(x.n),
          short: shortName(x.n),
          pos: x.pos,
          med: x.med,
          club: aliasClub(x.club),
          price: Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5),
          note: '',
          age: x.age,
          nat: x.nat || null,
          f: null,
          leagueCountry: x.ctry,
          leagueTier: 'primera',
          league: x.lg,
          region: x.reg,
          scout: 'intl_' + x.reg
        };
        /* Reputación de origen de la tanda extranjera (slice 15): el digest
           la hornea offline como cs con la misma fórmula de strengthOfSquad
           — dato congelado de la temporada, exactamente como la media o la
           edad que ya viajan en el digest. Digests legados sin cs: la
           entrada queda sin voluntad medible, transacción pura de siempre. */
        if (typeof x.cs === 'number' && isFinite(x.cs)) entry.repOrigen = x.cs;
        transfers.push(entry);
      }
    }

    // Cantera del club: juveniles reales antes de su debut histórico (mundo vivo).
    // El potencial viaja oculto: la interfaz solo muestra una valoración difusa.
    const youth = ((club && club.youth) || []).map((y, i) => ({
      id: y.qid || (sel.team + '-y' + i),
      name: displayName(y.name),
      short: shortName(y.name),
      pos: y.position,
      age: y.age_in_season,
      potential: y.potential,
      debut: y.debut_year
    }));

    // Economía escalada por la fuerza del equipo (en millones, escala del motor).
    // Slice 7 — degradación de división: la televisión y la bolsa de fichajes
    // son dinero de la élite; en Segunda se desploman (×0.25 / ×0.5) aunque la
    // fuerza del club no cambie. El aforo NO se degrada — el estadio es físico
    // y no encoge; lo que cae es la demanda (gateDemand: la grada se vacía).
    // Las nóminas tampoco se degradan: esa presión es la honestidad del
    // descenso. En la élite los factores son 1 — bit a bit lo de siempre.
    const divEco = (xray && Number(xray.div)) || 1;
    const segundaEco = divEco === 2;
    const economy = {
      startMoney: Math.round(400 + userStrength * 16),
      startBudget: Math.round((200 + userStrength * 8) * (segundaEco ? 0.5 : 1)),
      baseWages: Math.round(20 + userStrength * 0.6),
      tvIncome: Math.max(1, Math.round((8 + userStrength * 0.2) * (segundaEco ? 0.25 : 1))),
      stadiumCapacity: Math.round((15000 + userStrength * 450) / 100) * 100,
      gateDemand: segundaEco ? 0.65 : 1,
      /* El aforo REAL del recinto documentado por el pack (factory F-14,
         spec estadio regla 4): techo estructural de las ampliaciones.
         La cifra económica queda intacta — ancla estática del descriptor.
         Datos dudosos del pack (aforos truncados tipo «22») se filtran:
         sin dato cuerdo no hay techo real, cae el margen estructural. */
      stadiumReal: (club && Number(club.stadium_capacity) >= 5000)
        ? Math.round(Number(club.stadium_capacity)) : 0
    };

    // Índice ligero de jugadores de TODA la liga para las carreras
    // Pichichi/Zamora: por equipo, dorsal-corto, posición y media (el peso
    // goleador se deriva en el motor). Solo campos mínimos para no inflar
    // el payload (~12 KB por liga de 20).
    const leaguePlayers = {};
    compTeams.forEach(rt => {
      const c = clubs[rt.id];
      if (!c || !Array.isArray(c.squad) || !c.squad.length) return;
      leaguePlayers[rt.id] = c.squad.map(pl => ({
        s: shortName(pl.name),
        pos: pl.position,
        med: Math.max(40, Math.min(99, Math.round((pl.pcf && pl.pcf.media) || 60))),
        ...(pl.qid ? { q: pl.qid } : {})
      }));
    });

    /* --------------------------------------------------------------
       BOLSA DE CESIONES HACIA EL USUARIO (slice 17): las ofertas de la
       pretemporada — canal propio del préstamo en la otra dirección.
       Se deriva aquí con la gramática medida de evolution.js sobre el
       mundo compuesto fresco y la plantilla del arranque, y viaja
       congelada en el payload como el mercado de fichajes: la evaluación
       del encaje es la planificación del verano, antes de los fichajes
       del usuario. Cada entrada transporta todo lo necesario para
       materializar en caliente sin recomputar nada en runtime. Con el
       usuario en Segunda la bolsa se deriva igual (slice 20 — la
       degradación documentada del slice 17 era backwards: la bajada de
       división es el grueso del flujo joven real medido en pcf7.db).
       El censo ya son todos los clubes reales del pack — las dos
       divisiones conviven en la composición— y el filtro de escalón
       hace el trabajo solo: los propietarios de Primera están un
       escalón arriba exacto por construcción. Textura honesta emergente:
       el grande descendido no recibe ofertas porque ningún club real
       supera su media — el prestamista no es receptor, como el Atlético
       real en sus años de plata. La exclusión de los
       cedidos que el loanPass compuesto ya movió este verano llega por
       argumento en las transiciones (en el arranque T0 no hay
       composición: nada que excluir). */
    let loanMarket = null;
    const EVLM = PCF.evolution && PCF.evolution.pack;
    if (EVLM && typeof EVLM.loanMarket === 'function') {
      const loanYear = parseInt(sel.season, 10) || null;
      const excl = new Set(((loanOpts && loanOpts.excluidos) || []).filter(Boolean));
      const usuEntries = (squad || []).map(pl => ({ pos: pl.pos, med: pl.med }));
      const clubesReales = (pack.clubs || []).filter(c => c.club_wikipedia_title);
      const bolsa = EVLM.loanMarket(clubesReales, sel.team, usuEntries, loanYear, excl);
      if (bolsa.length) {
        loanMarket = bolsa.map(o => {
          const entrada = {
            id: 'lm-' + (o.qid || String(o.name).toLowerCase()),
            qid: o.qid || null,
            name: displayName(o.name),
            raw: o.name,
            short: shortName(o.name),
            pos: o.pos,
            med: o.med,
            age: o.age,
            potential: o.pot,
            nat: o.nat || null,
            f: o.f || null,
            from: o.from,
            fromName: aliasClub(o.fromName || ''),
            repOrigen: o.repOrigen,
          };
          /* La opción de compra (slice 21 — diseño cerrado en
             ENTRE-TEMPORADAS §6): la mitad de las ofertas por puerta hash
             de identidad+año con semilla propia |copt| transporta el
             precio preacordado congelado — marketPriceFlat a la media de
             HOY, la gramática plana de la casa: la opción de la era era
             modesta porque el chico no estaba probado, y lo que compra
             es exclusividad sobre un jugador que nunca sale al mercado.
             La bolsa de evolution.js queda intacta como gramática de
             composición: el precio es de la capa económica, que es esta. */
          if (PCF.evolution && typeof PCF.evolution.hash === 'function') {
            const optSeed = o.qid || String(o.name || '').toLowerCase();
            if (PCF.evolution.hash(optSeed + '|copt|' + loanYear) % 100 < 50) {
              entrada.optPrice = marketPriceFlat(o.med, o.qid || o.name);
            }
          }
          return entrada;
        });
      }
    }

    /* Mercado de invierno: la temporada viva no recomputa nada ni guarda
       estado nuevo. packboot deriva aquí la misma ventana pura que la
       composición aplicará al cerrarla, y league.js solo la materializa al
       cruzar la mitad del calendario. La copia es superficial porque
       winterPass nunca edita jugadores in situ (dorsalHonesto copia al
       reasignar); las plantillas sintéticas de ascensos quedan fuera por
       construcción — no existen dentro de la composición. */
    let winter = null;
    const EVPW = PCF.evolution && PCF.evolution.pack;
    if (EVPW && typeof EVPW.winterPass === 'function') {
      const winterYear = parseInt(sel.season, 10) || null;
      const realClubs = (pack.clubs || [])
        .filter(c => c.club_wikipedia_title)
        .map(c => ({ ...c, squad: (c.squad || []).slice(), youth: (c.youth || []).slice() }));
      /* El dedupe del jugador del usuario es parte del contrato: un
         internacional fichado por la vía del mercado no puede entrar de
         nuevo en el mundo por la ventana. La composición recibe esos qids
         como bannedIds; aquí se derivan del payload vivo que se está
         construyendo, sin estado adicional. Los ofrecidos de la bolsa de
         cesiones entran también: el club que negocia la cesión de verano
         no mueve al chico en enero — consistencia visible gratis (los no
         aceptados quedan quietos igualmente: nadie nota la ausencia de un
         movimiento). */
      const winterBanned = new Set((squad || []).map(pl => {
        const mq = /Q\d+/.exec(String((pl && pl.id) || ''));
        return mq ? mq[0] : null;
      }).filter(Boolean));
      (loanMarket || []).forEach(o => { if (o.qid) winterBanned.add(o.qid); });
      const wmoves = EVPW.winterPass(realClubs, winterYear, sel.team, {
        intl: (winterOpts && winterOpts.intl) || null,
        competition: entry.competition,
        country: sel.country,
        bannedIds: winterBanned,
        winterSeen: new Set((winterOpts && winterOpts.seen) || []),
      }) || [];
      winter = {
        seasonYear: winterYear,
        moves: wmoves.map(m => ({
          id: m.wid, type: m.type, loan: !!m.loan,
          qid: m.qid || null, name: displayName(m.name), s: m.short,
          pos: m.pos, med: m.med, age: m.age,
          from: (m.type === 'transfer' || m.type === 'loan') ? m.from : null,
          to: m.to,
          fromName: aliasClub(m.fromName || ''), toName: aliasClub(m.toName || ''),
        })),
      };
    }

    const out = {
      season: sel.season,
      seasonStart: seasonStartOf(sel.season),
      country: sel.country,
      tier: Number(sel.tier),
      team: sel.team,
      manager: sel.name || '',
      leagueName: (xray && xray.leagueName) || entry.name,
      teams,
      squad,
      transfers,
      economy,
      youth,
      leaguePlayers,
      segundaTeams: (xray && xray.copaBag)
        ? xray.copaBag.map(t => ({
            id: t.id, name: aliasClub(t.name), short: t.short, strength: strVivaOf(t.id, t.strength),
            colors: t.colors, pattern: t.pattern, league: t.league || '', coach: '', stadium: ''
          }))
        : deriveSegunda(pack, sel, entry, strVivaOf),
      uefaTeams: deriveUefa(sel)
    };
    if (winter) out.winter = winter;
    if (loanMarket) out.loanMarket = loanMarket;
    /* pos_prev real del club elegido (slice 15): la única memoria del
       arranque T0 — una temporada de verdad gratis, sin estado nuevo.
       El derive la regenera cada boot desde el pack vivo y la reputación
       solo la consulta mientras el career no tiene entradas propias;
       los ascendidos no la tienen (la honestidad del recién llegado:
       su prestigio inicial es su plantilla a pelo). */
    if (club && typeof club.pp === 'number') out.posPrev = club.pp;
    /* Libro de récords del club del usuario (factory F2-6): el archivo
       real filtrado al pasado viaja en cf.rc y se re-deriva cada boot
       (en las transiciones llega el del pack NUEVO — el archivo se
       actualiza con la historia que ya pasó). El motor lo siembra en
       S.records; ausente en packs sin el dato = sin récords que batir. */
    if (club && club.cf && club.cf.rc) out.clubRecords = club.cf.rc;
    return out;
  }

  /* ---------------------------------------------------------------------
     PREPARE: descarga el pack, guarda el payload y recarga.
  --------------------------------------------------------------------- */
  let busyEl = null;
  function busy(on) {
    if (on) {
      if (busyEl) return;
      busyEl = document.createElement('div');
      busyEl.className = 'pb-busy';
      busyEl.innerHTML = '<div class="pb-busy__card"><span class="pb-busy__ball"></span><span>Cargando la liga…</span></div>';
      document.body.appendChild(busyEl);
    } else if (busyEl) {
      busyEl.remove();
      busyEl = null;
    }
  }

  async function prepare(sel, opts) {
    busy(true);
    try {
      await loadWorld();
      const entry = REG && REG[sel.season + '|' + sel.country + '|' + Number(sel.tier)];
      if (!entry) throw new Error('liga no encontrada en el registro');
      const res = await fetch('data/seasons/' + entry.pack + '.json');
      if (!res.ok) throw new Error('pack ' + res.status);
      const pack = await res.json();
      /* Digest internacional de la temporada (F3.4): descarga tolerante —
         si no existe para esta temporada el mercado simplemente no tiene
         tanda extranjera, igual que una liga sin cantera no tiene inferiores. */
      const intl = await fetchIntlSeason(sel.season);
      feedDB(pack, entry.season);
      fedPacks[sel.season + '|' + sel.country + '|' + Number(sel.tier)] = true;
      const payload = derive(pack, sel, entry, intl, null, { intl, seen: [] });
      /* La carrera nace aquí: la temporada semilla queda anclada en el
         payload — la composición divergente de las transiciones futuras
         se computa siempre desde ESTE pack (slice 3). Y con ella nace
         su identidad (slice 4): el save de esta carrera no lo cargará
         ninguna otra que pise la misma clave de temporada+equipo. */
      payload.originSeason = sel.season;
      /* Rama de carrera desde una oferta extranjera (factory F-13, spec
         directiva regla 4): el cierre real de la temporada viaja en la
         memoria del mánager con la misma gramática del verano — la caja
         no, que es la tesorería del club nuevo. El save anterior queda
         intacto en su slot: la rama abre otra llave de temporada+equipo. */
      if (opts && opts.snap && PCF.evolution && PCF.evolution.career) {
        payload.career = PCF.evolution.career.closeSeason(opts.career || null, opts.snap);
        delete payload.career.money;
      }
      payload.careerId = mintCareerId();
      try {
        localStorage.setItem(BOOT_KEY, JSON.stringify(payload));
        sessionStorage.setItem('pcf7-entrar', '1');
      } catch (e) { /* almacenamiento lleno o deshabilitado */ }
      location.reload();
      return true;
    } catch (err) {
      console.error('[packboot] no se pudo preparar la liga', err);
      busy(false);
      return false;
    }
  }

  /* ---------------------------------------------------------------------
     LIGA PROMANAGER (factory F-26, spec specs/promanager.md)

     Carrera «desde abajo»: la pantalla de ofertas lista los clubes reales
     de Segunda del pack y la carrera NACE en la segunda división — la
     misma vía xray del descenso, pero en T0. Cortes honestos del diseño:
     un solo mánager (sin parrilla ni claves) y plantillas sintéticas para
     los clubes de Segunda (la base no documenta las reales — mismo
     tratamiento que reciben ya en la vía del descenso).
  --------------------------------------------------------------------- */

  /* Pack por liga, con caché: la pantalla de ofertas lo descarga al
     elegir país y preparePro lo reutiliza al firmar. */
  const packCache = {};
  function fetchPack(entry) {
    if (!entry || !entry.pack) return Promise.resolve(null);
    if (!packCache[entry.pack]) {
      packCache[entry.pack] = fetch('data/seasons/' + entry.pack + '.json')
        .then(r => { if (!r.ok) throw new Error('pack ' + r.status); return r.json(); })
        .catch(err => { console.error('[packboot] no se pudo descargar el pack', err); return null; });
    }
    return packCache[entry.pack];
  }

  /* Clubes de Segunda de una liga del registro (las ofertas). Devuelve
     { entry, league, teams } — league es el nombre real de la división
     del metadato ('Segunda División', 'Championship'). null si la liga
     no documenta segunda división: la pantalla muestra el estado
     honesto, nunca ofertas inventadas. */
  async function segundaOffers(season, country) {
    await loadWorld();
    const entry = REG && REG[season + '|' + country + '|1'];
    if (!entry || !(Number(entry.seg2) > 0)) return null;
    const pack = await fetchPack(entry);
    if (!pack || !Array.isArray(pack.segunda) || !pack.segunda.length) return null;
    return {
      entry, teams: pack.segunda,
      league: ((pack.segunda[0] || {}).league) || (entry.name || ''),
    };
  }

  /* preparePro(sel): nace la carrera en Segunda. sel = {season, country,
     team, name} — team es el id de la oferta firmada, tier siempre 1 (la
     liga semilla del pack). */
  async function preparePro(sel) {
    busy(true);
    try {
      const offers = await segundaOffers(sel.season, sel.country);
      if (!offers) throw new Error('la liga no trae segunda división');
      const entry = offers.entry;
      if (!offers.teams.some(t => t.id === sel.team)) throw new Error('oferta no válida');
      const pack = await fetchPack(entry);
      const selTier = { ...sel, tier: 1 };
      const intl = await fetchIntlSeason(sel.season);
      feedDB(pack, entry.season);
      fedPacks[sel.season + '|' + sel.country + '|1'] = true;

      const EVP = PCF.evolution && PCF.evolution.pack;
      const descMap = {};
      (entry.teams || []).forEach(t => { descMap[t.id] = t; });
      (pack.segunda || []).forEach(s => { if (!descMap[s.id]) descMap[s.id] = s; });
      const strengthOf = id => (descMap[id] || {}).strength || 50;

      /* La composición nace en Segunda: misma memoria que la rotación
         del verano lee después (payload.comp) — Primera son los clubes
         del registro, Segunda los del metadato, div:2. */
      const comp = EVP.initComposition(entry, pack);
      comp.div = 2;

      /* TODOS los clubes de Segunda llevan plantilla sintética (la del
         usuario incluida): se generan sobre el pool real de la semilla
         y se inyectan en el pack para que derive las trate con la
         maquinaria de siempre — mercado, índice ligero y Pichichi. */
      const pool = EVP.namePoolOf(pack);
      const taken = new Set(pool.realNames);
      const syn = {};
      comp.segunda.forEach(id => { syn[id] = EVP.genSyntheticSquad(id, strengthOf(id), pool, taken); });
      const packPro = { ...pack, clubs: (pack.clubs || []).concat(comp.segunda.map(id => ({
        club_qid: id,
        club_name: (descMap[id] || {}).name || id,
        club_wikipedia_title: '',
        stadium: '', stadium_capacity: 0, colors_hex: '', city: '',
        squad: syn[id],
        youth: [],
      }))) };
      const synStr = {};
      comp.segunda.forEach(id => { synStr[id] = EVP.strengthOfSquad(syn[id]); });

      /* El xray de arranque espejo del descenso: la liga jugada son los
         clubes de Segunda, la bolsa de copa los de Primera, la economía
         se degrada con div:2 y el nombre es el real del metadato. */
      const xray = {
        teams: comp.segunda.map(id => descMap[id]).filter(Boolean),
        div: 2,
        leagueName: offers.league,
        copaBag: comp.primera.map(id => descMap[id]).filter(Boolean),
        synStr,
      };
      const payload = derive(packPro, selTier, entry, intl, xray, { intl, seen: [] });
      comp.syn = syn;
      payload.comp = comp;
      payload.promanager = true;
      payload.originSeason = sel.season;
      payload.careerId = mintCareerId();
      try {
        localStorage.setItem(BOOT_KEY, JSON.stringify(payload));
        sessionStorage.setItem('pcf7-entrar', '1');
      } catch (e) { /* almacenamiento lleno o deshabilitado */ }
      location.reload();
      return true;
    } catch (err) {
      console.error('[packboot] no se pudo preparar la liga promanager', err);
      busy(false);
      return false;
    }
  }

  /* ---------------------------------------------------------------------
     PUENTE BASE DE DATOS — SeasonPack → PCF.world.addDB

     Alimenta las pantallas de Base de datos con lo que el pack ya trae:
     clubes (estadio, aforo, ciudad, plantilla por temporada) y jugadores
     (nombre completo/short, dorsal, posición, nacimiento, nacionalidad y
     los hechos de carrera inyectados por export_facts). Los packs se
     cargan perezosamente: cada liga/temporada se alimenta una sola vez.
  --------------------------------------------------------------------- */
  const fedPacks = {};

  /* Clubes de las OTRAS ligas del registro para una temporada dada
     (factory F-13 — las ofertas extranjeras al mánager): lista plana
     {teamId, name, short, str, league, country, tier, season, colors,
     pattern, mates} donde `mates` es la tabla de fuerzas de su liga —
     league.js la necesita para firmar el objetivo que esa junta
     fijaría. Devuelve [] hasta que el registro esté cargado. */
  function foreignClubs(seasonKey, ownCountry) {
    if (!REG) return [];
    const out = [];
    Object.keys(REG).forEach(k => {
      const e = REG[k];
      if (!e || e.season !== seasonKey || e.country === ownCountry) return;
      const mates = (e.teams || []).map(tm => tm.strength || 70);
      (e.teams || []).forEach(tm => out.push({
        teamId: tm.id, name: tm.name, short: tm.short, str: tm.strength || 70,
        colors: tm.colors || null, pattern: tm.pattern || '',
        league: e.name || '', country: e.country, tier: Number(e.tier) || 1,
        season: seasonKey, mates,
      }));
    });
    return out;
  }

  const prevSeasonKey = sk => {
    const m = String(sk).match(/^(\d{4})\/(\d{4})$/);
    return m ? `${+m[1] - 1}/${+m[2] - 1}` : null;
  };

  function feedDB(pack, seasonKey) {
    if (!pack || !PCF.world.addDB) return 0;
    const clubs = {}, players = {};
    const prevKey = prevSeasonKey(seasonKey);
    (pack.clubs || []).forEach(c => {
      const cid = c.club_qid || c.club_wikipedia_title;
      if (!cid) return;
      const squadIds = [];
      (c.squad || []).forEach((pl, i) => {
        const pid = pl.qid || (cid + '-p' + i);
        squadIds.push(pid);
        const f = pl.f || {};
        const seasonSlot = {
          num: pl.shirt || (i + 1), club: cid,
          med: Math.max(40, Math.min(99, Math.round((pl.pcf && pl.pcf.media) || 0))) || undefined
        };
        if (pl.pf) seasonSlot.pf = pl.pf;
        if (pl.pf2) seasonSlot.pf2 = pl.pf2;
        if (f.pcl) seasonSlot.from = f.pcl;
        // Hechos de carrera completos y trayectoria temporada a temporada
        // (export_facts), ya filtrados al pasado de ESTA temporada: la bio
        // redactada y la tabla de trayectoria de la ficha se componen online.
        if (pl.f) seasonSlot.f = pl.f;
        if (pl.tr) seasonSlot.tr = pl.tr;
        // Palmarés por membresía en plantillas campeonas (mismo filtrado
        // anti-spoilers): la pestaña Palmarés de la ficha lo expande.
        if (pl.pal) seasonSlot.pal = pl.pal;
        // Internacionalidades reales (stat_national por año + etapas del
        // infobox censuradas si estaban en curso): pestaña Internac.
        if (pl.nt) seasonSlot.nt = pl.nt;
        const entry = {
          id: pid, name: displayName(pl.name), short: shortName(pl.name), pos: pl.position,
          pf: pl.pf || undefined, pf2: pl.pf2 || undefined,
          nationality: pl.nationality, seasons: { [seasonKey]: seasonSlot }
        };
        if (pl.birth_date) entry.born = { date: pl.birth_date };
        // Los partidos/goles de la temporada anterior se cuelgan de la
        // temporada a la que pertenecen (seccion "Temp. anterior").
        if (prevKey && f.pa) {
          entry.seasons[prevKey] = { stats: { pj: f.pa, gol: f.pg || 0 } };
        }
        players[pid] = entry;
      });
      const cf = c.cf || {};
      const clubSeason = { squad: squadIds };
      // Entrenador real de la temporada (export_coaches): el qid enlaza con
      // la coleccion de entrenadores alimentada abajo.
      if (c.ch && c.ch.q) clubSeason.coach = c.ch.q;
      if (typeof c.pp === "number") clubSeason.pos_prev = c.pp;
      // Hechos de club filtrados al pasado (spec descripciones de equipos):
      // palmarés y época dorada dependen de la temporada, así que viajan
      // en el slot de temporada; fundación y apodo son inmutables y van
      // en la raíz. El aforo pasa en crudo y se formatea al pintar (i18n).
      if (cf.t || cf.gd || cf.rc) clubSeason.cf = { t: cf.t, gd: cf.gd, cn: cf.cn, rc: cf.rc };
      const clubEntry = {
        id: cid, name: aliasClub(c.club_name),
        stadium: c.stadium || '', capacity: c.stadium_capacity ? Number(c.stadium_capacity) : '',
        seasons: { [seasonKey]: clubSeason }
      };
      // Solo con valor: un '' pisaría el dato bueno de otra temporada en el
      // merge profundo de la base de datos.
      if (cf.fy) clubEntry.founded = cf.fy;
      if (cf.nick) clubEntry.nick = cf.nick;
      clubs[cid] = clubEntry;
    });
    // Entrenadores: la ficha usa born/nationality de la etapa inyectada.
    const coaches = {};
    (pack.clubs || []).forEach(c => {
      if (!c.ch || !c.ch.q) return;
      coaches[c.ch.q] = {
        id: c.ch.q, name: c.ch.n,
        born: c.ch.bd ? { date: c.ch.bd, place: c.ch.bp || '' } : undefined,
        nationality: c.ch.fl || '',
        career: { player: [], coach: [] }, honours: [], trivia: [], declaraciones: []
      };
    });
    PCF.world.addDB({ clubs, players, coaches });
    return Object.keys(players).length;
  }

  /* Carga perezosa: garantiza que la liga season|country|tier esta
     alimentada en la base de datos. Devuelve promesa con true si alimento. */
  /* readyPacks: el pack ya NO esta en vuelo (alimento o fallo) — la base de
     datos lo usa para saber si mostrar la pantalla de carga en vez de
     contenido parcial ('sin datos' prematuro). */
  const readyPacks = {};
  /* Promesas en vuelo por pack: la deduplicacion devuelve LA MISMA promesa,
     no una vacia — antes un contexto pedido primero por el prefetch vecino
     hacia que el clic del usuario recibiera Promise.resolve(false) inmediata,
     repintara en seco y, cuando la descarga real completaba, nadie volvia a
     repintar: la cortina se quedaba echada para siempre. */
  const inflightPacks = {};
  function leagueReady(season, country, tier) {
    // Mientras el propio registro esta en vuelo nada es "listo": sin esta
    // puerta la primera pintada se hacia a registro vacio y el usuario veia
    // el hueco de 'sin datos' hasta que llegaba el mundo. En cuanto la
    // peticion termina (exito o fracaso) worldReady queda puesto y manda
    // la regla normal: solo se espera a los packs que existen de verdad.
    if (worldPromise && !worldReady) return false;
    const key = season + '|' + country + '|' + Number(tier);
    if (!REG || !REG[key]) return true;  // sin pack real para este contexto: nada que esperar
    return !!readyPacks[key];
  }
  function ensureLeague(season, country, tier) {
    const key = season + '|' + country + '|' + Number(tier);
    if (inflightPacks[key]) return inflightPacks[key];
    if (fedPacks[key]) return Promise.resolve(false);
    const go = (worldPromise ? Promise.resolve(worldPromise) : loadWorld()).then(() => {
      const entry = REG && REG[key];
      if (!entry) return false;
      fedPacks[key] = true;  // marca antes del fetch: reintentos solo tras recargar
      return fetch('data/seasons/' + entry.pack + '.json')
        .then(r => { if (!r.ok) throw new Error('pack ' + r.status); return r.json(); })
        .then(pack => { const n = feedDB(pack, entry.season); readyPacks[key] = true; return n > 0; })
        .catch(err => { console.error('[packboot] dbfeed fallo para ' + key, err); delete fedPacks[key]; readyPacks[key] = true; return false; });
    });
    inflightPacks[key] = go;
    go.finally(() => { delete inflightPacks[key]; });
    return go;
  }

  /* Digest internacional por temporada. Los ficheros se llaman
     2000-01.json para la 2000/2001; la descarga es tolerante porque el
     horizonte documentado termina en 2026/27 y el mundo sigue después. */
  function intlFileKey(season) {
    return String(season).slice(0, 4) + '-' + String(season).slice(-2);
  }
  async function fetchIntlSeason(season) {
    try {
      const ri = await fetch('data/intl/' + intlFileKey(season) + '.json');
      return ri.ok ? await ri.json() : null;
    } catch (e) { return null; }
  }
  /* Rango por AÑO DE INICIO, inclusive. La composición de invierno consume
     el digest real de cada temporada intermedia y la temporada viva nueva
     necesita el suyo para pre-derivar la misma ventana. Nada se inventa
     donde falta fichero: ese año degrada a solo intra-liga. */
  async function fetchIntlRange(yearA, yearB) {
    const out = {};
    const a = Number(yearA), b = Number(yearB);
    if (!isFinite(a) || !isFinite(b) || b < a) return out;
    await Promise.all(Array.from({ length: b - a + 1 }, (_, i) => a + i).map(async y => {
      const x = await fetchIntlSeason(y + '/' + (y + 1));
      if (x) out[y] = x;
    }));
    return out;
  }

  /* Cosecha del rendimiento de la temporada que se cierra (slice 12):
     lee el estado vivo de league.js (pstats, stats, ratings, plantilla)
     y lo convierte con las funciones puras de evolution.js en el digest
     rival por club|short y los ajustes de la señal rica del usuario por
     id de runtime. Devuelve null fuera de partida de pack o sin liga
     viva — degradación honesta a curva pura. */
  function cosecharRendimiento() {
    if (!window.PCF || !PCF.league || !PCF.league.state || !PCF.evolution || !PCF.evolution.pack) return null;
    const S = PCF.league.state;
    const D = PCF.DATA || {};
    const teams = (D.teams || []).map(t => t.id);
    if (!teams.length) return null;
    const EVP2 = PCF.evolution.pack;
    /* El índice ligero al cerrar la temporada ya está mutado por la
       ventana: la gramática de la cosecha vive en evolution.js y devuelve
       al movido intra-liga también a su origen — misma persona, dos claves
       club|short, exactamente la realidad jugada. */
    const lpDigest = EVP2.leaguePlayersForDigest
      ? EVP2.leaguePlayersForDigest(D.leaguePlayers || {}, D.winter && D.winter.moves)
      : JSON.parse(JSON.stringify(D.leaguePlayers || {}));
    const rival = EVP2.rivalDigest({
      teams,
      leaguePlayers: lpDigest,
      pstats: S.pstats || {},
      userTeam: PCF.league.U,
      userSquad: (S.squad || []).map(p => ({ short: p.short, pos: p.pos, med: p.med })),
    });
    const jornadas = (S.results || []).length;
    const user = EVP2.userAdjustments({
      jornadas,
      squad: (S.squad || []).map(p => {
        const st = (S.stats || {})[p.id] || {};
        const rt = (S.ratings || {})[p.id] || {};
        return { id: p.id, pos: p.pos, age: p.age, pj: st.pj || 0, g: st.g || 0, notaN: rt.n || 0, notaSum: rt.sum || 0 };
      }),
    });
    return { rival, user };
  }

  /* ---------------------------------------------------------------------
     CONTINUESEASON — transición entre temporadas (slice 1 de
     entre-temporadas): el pack original se evoluciona un año con la
     plantilla real del jugador al mando y se re-deriva el payload con la
     maquinaria de siempre. El mundo diverge solo en lo que el jugador
     toca; la base de datos histórica NO se realimenta con el pack
     sintético (es ficción divergente, no archivo — feedDB queda fuera).
     runtimeSquad: L.state.squad al cerrar la temporada.
     carry (slice 6/8): { staff2, tactics, formation, xi, training } — la
     verdad del banquillo, la pizarra y el plan de trabajo que cruza el
     verano con el club.
     --------------------------------------------------------------------- */
  /* opts.switchTeam (factory F-13, spec directiva regla 4): el mánager
     firmó por otro club de la misma liga — la carrera salta de
     banquillo dentro del pack. La plantilla runtime se reconcilia con
     su club de origen (se queda), el payload nace con el club nuevo
     (sel.team), la caja y el staff del club viejo no viajan y la
     identidad de carrera se reacuña: es una rama nueva. */
  async function continueSeason(runtimeSquad, youthPlus, tableOrder, snap, carry, opts) {
    const switchTeam = (opts && opts.switchTeam) || null;
    busy(true);
    try {
      if (!booted) throw new Error('sin partida de pack activa');
      await loadWorld();
      const EVP = PCF.evolution.pack;
      /* El pack a evolucionar es el de la temporada SEMILLA de la carrera,
         no el de la temporada que se cierra (slice 3): el mundo divergente
         se compone año a año desde el origen. El registro jamás se
         consulta por la temporada en curso — la carrera no muere cuando
         no existe pack real de la temporada siguiente (post-2026/27 o
         ligas con pocos packs), porque la semilla siempre está: es la
         liga de la que arrancó la partida. */
      const origin = booted.originSeason || booted.season;
      const entry = REG && REG[origin + '|' + booted.country + '|' + Number(booted.tier)];
      if (!entry) throw new Error('liga semilla no encontrada en el registro');
      const res = await fetch('data/seasons/' + entry.pack + '.json');
      if (!res.ok) throw new Error('pack ' + res.status);
      const pack = await res.json();
      const intl = await fetchIntlSeason(booted.season);

      const nextSeason = PCF.evolution.pack.nextSeasonLabel(booted.season);
      const targetYear = parseInt(nextSeason, 10) || null;
      /* Los pasos de la composición: la distancia en años entre la semilla
         y la temporada nueva. Primera transición: origin == booted.season
         y steps es 1 — idéntico a lo verificado en los slices 1-2. */
      const originYear = parseInt(origin, 10) || targetYear;
      const steps = Math.max(1, (targetYear || originYear + 1) - originYear);
      /* Digest internacional por año para la composición de invierno:
         originYear..targetYear−1 alimentan las ventanas ya cerradas que
         evolveStep aplica al principio de cada paso; targetYear alimenta
         la ventana de la temporada viva que arranca ahora. Es input, como
         mdigest: evolution.js nunca descarga nada. */
      const intlByYear = await fetchIntlRange(originYear, targetYear);
      /* La memoria de composición se necesita ANTES de evolucionar: los
         nombres de las plantillas sintéticas de ascensos entran en la
         unicidad de la regeneración de cantera (slice 5) — las dos
         factorías de nombres inventados no pueden colisionar. */
      const prevPayload = readPayload() || {};
      const compPrev = (prevPayload.comp && Array.isArray(prevPayload.comp.primera) && prevPayload.comp.primera.length)
        ? prevPayload.comp
        : EVP.initComposition(entry, pack);
      const extraTaken = [];
      Object.values(compPrev.syn || {}).forEach(sq => (sq || []).forEach(p => { if (p && p.name) extraTaken.push(p.name); }));

      /* --------------------------------------------------------------
         COSECHA DEL RENDIMIENTO (slice 12): la temporada que acaba de
         cerrarse se convierte en ajustes enteros de evolución ANTES de
         componer — los cuantiles se computan aquí, con la temporada
         viva, nunca en la composición (determinismo bit a bit: el
         digest es input). La memoria viaja en el payload por año de
         paso, patrón comp del slice 3: la temporada cerrada la consume
         el paso de año targetYear (el último de esta composición); las
         de temporadas anteriores ya están en la memoria con su año.
         Carreras legadas sin memoria: los pasos sin digest son curva
         pura, exactamente el comportamiento de hoy. Vive aquí entero —
         app.js no se toca: league.js expone el estado y packboot es
         quien orquesta la transición.
         -------------------------------------------------------------- */
      const cosecha = cosecharRendimiento();
      const mdigest = { ...(prevPayload.mdigest || {}) };
      if (cosecha && targetYear) mdigest[targetYear] = cosecha.rival;
      /* --------------------------------------------------------------
         VUELTA DE LOS CEDIDOS ENTRANTES (slice 17): los jugadores que
         llegaron cedidos en caliente esta temporada (marca loanFrom en
         el squad runtime — la verdad única, cero estado paralelo) vuelven
         al mundo. Se APARTAN del input de la conciliación ANTES de
         evolvePack: su qid/nombre sale de mine y el jugador REAPARECE en
         la composición — la vía arquitectónica de siempre para quien
         deja de ser tuyo. Y el desarrollo real del año cedido NO se
         pierde: el ajuste que la escalera del usuario ya cosechó por id
         se inyecta en el digest del año bajo clave de identidad
         (qid|<qid> o nm|<nombre>) — evolveStep lo consume en el paso que
         produce la temporada del regreso, esté donde esté el jugador.
         El timing es exacto y no hay doble conteo: el cedido no jugó en
         ningún club IA esta temporada. La noticia de vuelta viaja en el
         offseason con la textura del desenlace — sin números, la media
         se ve en el mercado y la base de datos. */
      const loanInReturning = [];
      const loanInBannedIds = [];
      const squadSinCedidos = [];
      (runtimeSquad || []).forEach(rp => {
        if (!rp || !rp.loanFrom) { squadSinCedidos.push(rp); return; }
        const mq = /Q\d+/.exec(String(rp.id || ''));
        const idKey = mq ? ('qid|' + mq[0]) : ('nm|' + String(rp.raw || rp.name || '').toLowerCase());
        /* Veto invernal de la composición (slice 17): el id del MUNDO
           (qid pelado o nombre exacto del pack — el que idOf produce en
           las plantillas compuestas). En la ventana de enero de la
           temporada que se cierra este jugador era intocable: estaba
           cedido en el club del usuario y la cesión es innegociable
           hasta junio. */
        loanInBannedIds.push(mq ? mq[0] : String(rp.raw || rp.name || ''));
        const adj = (cosecha && cosecha.user && typeof cosecha.user[rp.id] === 'number') ? cosecha.user[rp.id] : 0;
        if (adj && targetYear && mdigest[targetYear]) mdigest[targetYear][idKey] = adj;
        loanInReturning.push({ name: rp.name, fromName: rp.loanFromName || '', adj });
        /* higiene: el ajuste del cedido no debe quedar en el userAdj de la
           conciliación — ya no está en el input y nadie lo consultaría, pero
           la memoria limpia es la memoria honesta (la cosecha es un objeto
           fresco de esta llamada: mutarlo aquí es seguro). */
        if (cosecha && cosecha.user) delete cosecha.user[rp.id];
      });
      runtimeSquad = squadSinCedidos;
      /* --------------------------------------------------------------
         VUELTA DE CESIONES DEL USUARIO (slice 16): los cedidos del payload
         anterior regresan AHORA — la cesión duraba UNA temporada. Se
         re-inyectan en la conciliación de evolvePack como un jugador más
         de la plantilla runtime: la misma gramática de siempre
         (toPackShape con su curva real del índice + evolvePlayer) con el
         ajuste de la cesión inyectado en el userAdj por id — la entrada
         exacta del diseño medido: hash(seed|loanfx|añoDeLaCesión) →
         +1/0/−1 (0.30/0.50/0.20), nunca −2 ni +2 en v1. Higiene cerrada
         en el diseño: el id posicional se re-acuña para no colisionar
         con los ids runtime vivos dentro de la conciliación (los qid son
         únicos por unicidad y se conservan — el qid alimenta la curva);
         el dorsal se reasigna honesto si su número quedó ocupado; y al
         entrar en el input quedan cubiertos por mine/mineNames/taken en
         TODA la recomposición de n pasos — la unicidad no los puede
         reencarnar en una hornada sintética mientras estaban fuera. */
      const EVP3 = PCF.evolution.pack;
      const keyOfPl = entry => {
        const m = /-[py]\d+$/.test(String((entry && entry.id) || '')) ? null : /Q\d+/.exec(String((entry && entry.id) || ''));
        return (m && m[0]) ? 'q:' + m[0] : 'n:' + String((entry && (entry.raw || entry.name)) || '').toLowerCase();
      };
      const prevLoans = Array.isArray(prevPayload.userLoans) ? prevPayload.userLoans : [];
      let squadInput = runtimeSquad || [];
      let userAdjMerged = cosecha ? { ...cosecha.user } : null;
      const returning = [];
      const loanSales = [];
      if (prevLoans.length) {
        const usedNums = new Set((runtimeSquad || []).map(pl => pl.num));
        prevLoans.forEach((e, i) => {
          if (!e || typeof e !== 'object') return;
          const cp = { ...e };
          delete cp.loanTo; delete cp.loanToName; delete cp.loanToStr; delete cp.loanYear; delete cp.loanOpt;
          const mq = /-[py]\d+$/.test(String(cp.id || '')) ? null : /Q\d+/.exec(String(cp.id || ''));
          const qid = mq ? mq[0] : null;
          const loanYear = (typeof e.loanYear === 'number' && isFinite(e.loanYear)) ? e.loanYear : ((targetYear || 2002) - 1);
          const seed = qid || String(cp.raw || cp.name || 'x');
          const adj = EVP3.userLoanAdj ? EVP3.userLoanAdj(seed, loanYear) : 0;
          /* ----------------------------------------------------------
             EL EJERCICIO DE LA OPCIÓN DE COMPRA SALIENTE (slice 24 —
             diseño cerrado en ENTRE-TEMPORADAS §6): el destino se
             queda en propiedad al cedido que cuajó, en el verano del
             fin del préstamo — el marco medido de la era (el 86% de
             las conversiones arranca en 0-1 años). Regla cerrada por
             la medición: loanfx = +1 (los minutos le sentaron bien —
             la evidencia de la era: el convertido JUEGA) Y la puerta
             del destino hash(seed + '|optex|' + añoDeLaCesión) < 40
             (su voluntad y sus medios, deterministas, espacio de
             tirada propio). Compuesta con la puerta de existencia de
             la opción reproduce el 7.1% medido de la era en la
             dirección de bajada sin un parámetro ajustado. El
             ejercicio es la absorción espejo de la compra entrante del
             slice 21: el jugador NO se re-injecta en la conciliación —
             deja de ser del usuario por la vía arquitectónica de
             siempre (fuera del input, fuera de mine)— y la venta viaja
             al arranque en offseason.loanSales: el dinero aplica en
             league.js, no aquí — la composición no sabe nada de
             dinero. No ejercer es el default pasivo exacto: la vuelta
             de siempre sin una coma tocada. */
          const opt = (typeof e.loanOpt === 'number' && isFinite(e.loanOpt) && e.loanOpt > 0) ? e.loanOpt : 0;
          if (opt && adj === 1 && PCF.evolution && typeof PCF.evolution.hash === 'function'
              && PCF.evolution.hash(seed + '|optex|' + loanYear) % 100 < 40) {
            loanSales.push({ name: e.name, toName: e.loanToName || '', price: opt });
            return;
          }
          if (!qid) cp.id = 'lr' + (targetYear || 0) + '-' + i;
          if (usedNums.has(cp.num)) { let nn = 23; while (usedNums.has(nn)) nn++; cp.num = nn; }
          usedNums.add(cp.num);
          if (!userAdjMerged) userAdjMerged = {};
          userAdjMerged[cp.id] = adj;
          returning.push({ key: keyOfPl(e), adj, toName: e.loanToName || '' });
          squadInput = squadInput.concat([cp]);
        });
      }
      /* Opción «envejecimiento» (F-20): apagada, el paso anual no toca
         a nadie — ni edad ni medias ni retiradas, en la liga real y en
         la memoria sintética de la otra división. */
      const noAging = !!(window.PCF && PCF.mgr && PCF.mgr.get('aging') === false);
      const evolved = PCF.evolution.pack.evolvePack(pack, squadInput, booted.team, targetYear, youthPlus, steps, {
        extraTaken,
        digests: Object.keys(mdigest).length ? mdigest : null,
        userAdj: userAdjMerged,
        intlByYear,
        loanInBanned: loanInBannedIds,
        noAging,
      });

      /* --------------------------------------------------------------
         ROTACIÓN DE LA COMPOSICIÓN (slice 3, segunda mitad; slice 18 —
         el yo-yo estructural): la tabla final decide los tres
         descendidos de la élite — incluido el usuario, innegociable —
         y la división no observada se simula con el propio modelo de
         partido del motor sobre la fuerza viva de las plantillas (la
         cola FIFO y la fuerza estática del diseño original murieron en
         el slice 18, medición y diseño en ENTRE-TEMPORADAS §6). La
         memoria viaja en el payload: no se puede recomputar porque
         depende de los resultados del jugador. Liga sin bolsa real de
         Segunda: cerrada, composición eterna (degradación honesta).
         -------------------------------------------------------------- */
      /* Descriptores de club: el registro para los de la élite semilla,
         los metadatos reales de pack.segunda para la bolsa — nunca se
         inventan clubes, solo plantillas. */
      const descMap = {};
      (entry.teams || []).forEach(t => { descMap[t.id] = t; });
      (pack.segunda || []).forEach(s => { if (!descMap[s.id]) descMap[s.id] = s; });
      const strengthOf = id => (descMap[id] || {}).strength || 50;

      /* Plantillas sintéticas: la memoria es incremental — las existentes
         envejecen UN paso aquí (no se recomponen, a diferencia del mundo
         real) y los clubes que entran en la liga sin plantilla real la
         generan después de la rotación. Unicidad: los sintéticos fichados
         por el usuario existen una sola vez — salen de su club de origen
         por nombre. El paso de envejecimiento va ANTES de la rotación
         desde el slice 18: la simulación de la división no observada se
         alimenta de la fuerza viva de estas plantillas, así que tiene que
         ser la del verano exacto y no la de la temporada cerrada. */
      const syn = JSON.parse(JSON.stringify(compPrev.syn || {}));
      const pool = EVP.namePoolOf(pack);
      const taken = new Set(pool.realNames);
      (runtimeSquad || []).forEach(p => taken.add(String(p.raw || p.name || '').toLowerCase()));
      Object.values(syn).forEach(sq => (sq || []).forEach(p => taken.add(String(p.name).toLowerCase())));
      const mineNames = new Set((runtimeSquad || []).map(p => String(p.raw || p.name || '').toLowerCase()));
      Object.keys(syn).forEach(k => {
        syn[k] = (syn[k] || []).filter(p => !mineNames.has(String(p.name).toLowerCase()));
      });
      const synRetired = EVP.evolveSynSquads(syn, pool, taken, noAging);

      /* La fuerza VIVA para la rotación (slice 18 — el yo-yo estructural,
         diseño cerrado en ENTRE-TEMPORADAS §6): la simulación de la
         división no observada se juega con la plantilla real compuesta
         donde existe (todos los clubes semilla, estén en la división que
         estén), con la plantilla sintética memorizada donde la hay (los
         clubes de Segunda que han pasado por la liga del usuario) y con
         el descriptor estático como red de seguridad — la disponibilidad
         honesta de la evidencia, medida en el instrumento. */
      const liveSquads = {};
      ((evolved && evolved.pack && evolved.pack.clubs) || []).forEach(c => {
        liveSquads[c.club_qid || c.club_wikipedia_title] = c.squad;
      });
      const strSimOf = id => {
        if (syn[id] && syn[id].length) return EVP.strengthOfSquad(syn[id]);
        const sq = liveSquads[id];
        if (sq && sq.length) return EVP.strengthOfSquad(sq);
        return strengthOf(id);
      };
      const rot = EVP.rotateComposition(compPrev, tableOrder || [], switchTeam || booted.team, strSimOf, {
        seed: String(booted.country || '') + '|' + String(booted.tier || 1) + '|' + String(booted.season || ''),
      });
      /* La liga que juega el usuario la temporada nueva. */
      const leagueIds = rot.div === 1 ? rot.primera : rot.segunda;

      const realClubIds = new Set((entry.teams || []).map(t => t.id));
      leagueIds.forEach(id => {
        if (realClubIds.has(id)) return;              // club real: plantilla del pack compuesto
        if (syn[id] && syn[id].length) return;        // ya memorizada de una estancia anterior
        syn[id] = EVP.genSyntheticSquad(id, strengthOf(id), pool, taken);
      });
      /* Los clubes sintéticos de la liga se inyectan en el pack evolucionado
         como clubes más: derive los trata con la maquinaria de siempre —
         mercado, índice ligero y Pichichi incluidos. */
      const inLeague = new Set(leagueIds);
      const synClubs = Object.keys(syn)
        .filter(id => inLeague.has(id) && !realClubIds.has(id))
        .map(id => ({
          club_qid: id,
          club_name: (descMap[id] || {}).name || id,
          club_wikipedia_title: '',
          stadium: '', stadium_capacity: 0, colors_hex: '', city: '',
          squad: syn[id],
          youth: [],
        }));

      /* --------------------------------------------------------------
         CONTRATOS DE AÑOS (slice 9): el verano decide los contratos
         expirados de tu plantilla — renovación con revalúo salarial a
         mercado o salida libre honesta. Se juzga DESPUÉS de la evolución:
         los retirados ni comparecen (la retirada manda sobre el contrato —
         nadie renueva para colgar las botas a la semana) y el veredicto se
         toma con el jugador tal cual llega al verano. Determinista por
         identidad+año: la misma carrera vive el mismo verano contractual.
         La migración de legados firma «hoy» entero — nunca expira en el
         mismo verano de la migración, no se inventa pasado.
         -------------------------------------------------------------- */
      const CTR2 = PCF.evolution.contracts;
      /* F-20: «renovación de contratos automática» — por defecto ON
         (la política institucional de siempre); solo la casilla
         apagada explícitamente deja salir libres a los expirados. */
      const autoCtr = !(window.PCF && PCF.mgr && PCF.mgr.get('autoContracts') === false);
      let contractNews = null;
      const clubsConContratos = (evolved.pack.clubs || []).map(c => {
        const key = c.club_qid || c.club_wikipedia_title;
        if (key !== booted.team || !CTR2 || !targetYear) return c;
        const meds = (c.squad || []).map(p => Math.round((p.pcf || {}).media || 60));
        const squadAvg = meds.length ? meds.reduce((a, b) => a + b, 0) / meds.length : 65;
        const kept = [];
        const renewed = [], exits = [];
        (c.squad || []).forEach(p => {
          const med = Math.round((p.pcf || {}).media || 65);
          const age = p.age_in_season;
          const pot = Math.round((p.pcf || {}).potencial_max || med);
          const seed = p.qid || p.name;
          if (!(typeof p.contractEnd === 'number' && isFinite(p.contractEnd))) {
            const years0 = CTR2.yearsFor(med, age, pot, seed + '|' + targetYear);
            kept.push({ ...p, contractEnd: targetYear + years0, contractTotal: years0 });
            return;
          }
          if (p.contractEnd > targetYear) { kept.push(p); return; }  // contrato vivo: congelado bit a bit
          /* F-20 — opción «renovación automática»: apagada, el club NO
             renueva por política — el contrato expirado sale libre
             salvo que el míster lo renovara a mano durante la
             temporada (contractEnd > targetYear arriba). */
          if (!autoCtr) {
            exits.push({ name: displayName(p.name), age });
            return;                                                  // sin renovación automática: libre
          }
          /* Slice 14: la negativa del jugador manda sobre el veredicto
             pasivo — si rechazó la oferta durante la temporada, el verano
             lo deja marchar libre aunque la política institucional del club
             hubiera renovado su contrato. */
          if (p.contractRefusal === targetYear || CTR2.shouldExit(seed, targetYear, med, age, squadAvg)) {
            exits.push({ name: displayName(p.name), age });
            return;                                                  // salida libre honesta
          }
          /* Renovación: duración por las mismas bandas y revalúo a mercado —
             el wage congelado se borra y newState lo re-deriva de la curva
             con la media/edad nueva: el coste real de renovar a quien mejora
             y la rebaja honesta del veterano en declive. */
          const years = CTR2.yearsFor(med, age, pot, seed + '|rnw|' + targetYear);
          const np = { ...p, contractEnd: targetYear + years, contractTotal: years };
          delete np.wage;
          renewed.push({ name: displayName(p.name), y: targetYear + years });
          kept.push(np);
        });
        if (renewed.length || exits.length) contractNews = { renewed, exits };
        return { ...c, squad: kept };
      });
      const packFinal = { ...evolved.pack, clubs: clubsConContratos.concat(synClubs) };

      /* sel lleva la etiqueta NUEVA de temporada: derive la usa solo para
         rotular (season, seasonStart, saveKey). La composición de la liga
         sale de la memoria divergente cuando rota — el xray inyecta los
         equipos en la maquinaria de derive sin reescribirla. */
      const sel = {
        season: nextSeason,
        country: booted.country,
        tier: booted.tier,
        team: switchTeam || booted.team,
        name: (PCF.DATA && (PCF.DATA.userManager || PCF.DATA.manager)) || ''
      };
      const segundaName = ((pack.segunda || [])[0] || {}).league || '';
      /* La fuerza viva de la memoria sintética para el derive (slice 19):
         los sintéticos de la OTRA división no están inyectados en el pack
         (solo entran los de la liga del usuario) y sin este mapa la bolsa
         ajena de copa caería al descriptor fósil de la semilla. Se computa
         tras la generación de las plantillas nuevas: la medida es la del
         verano exacto, como en la rotación del slice 18. */
      const synStr = {};
      Object.keys(syn).forEach(id => {
        if (syn[id] && syn[id].length) synStr[id] = EVP.strengthOfSquad(syn[id]);
      });
      const xray = rot.closed ? null : {
        teams: leagueIds.map(id => descMap[id]).filter(Boolean),
        /* La división de la temporada NUEVA (tras la rotación): la economía
           de derive se degrada con ella — el ascendido cobra ya como club
           de la élite y el descendido como lo que es (slice 7). */
        div: rot.div,
        /* El nombre de la liga sigue la división: la élite es la del
           registro ('La Liga', 'Premier League'); el descenso lleva el
           nombre real del metadato ('Segunda División', 'Championship'). */
        leagueName: rot.div === 1 ? entry.name : (segundaName || entry.name),
        /* La bolsa de copa son los clubes de la OTRA división: en la
           élite es la cola de Segunda viva (rota con los ascensos); en
           Segunda se invierte — los clubes de Primera son los rivales
           ajenos de la copa, la abstracción espejo de la de siempre. */
        copaBag: (rot.div === 1 ? rot.segunda : rot.primera).map(id => descMap[id]).filter(Boolean),
        synStr,
      };
      const payload = derive(packFinal, sel, entry, intl, xray, {
        intl: intlByYear[targetYear] || null,
        seen: evolved.winterSeen || [],
      }, {
        /* Los cedidos que el loanPass compuesto movió este verano: la bolsa
           entrante no puede re-ofrecerlos aunque el usuario sea más débil
           que el club destino — no hay doblecesión (slice 17). */
        excluidos: (evolved.loans || []).map(m => m.qid || m.name).filter(Boolean),
      });
      /* --------------------------------------------------------------
         CESIONES DEL USUARIO (slice 16) — desvío de salida y noticia de
         vuelta, las dos post-derive:
         · SALIDA: los aceptados de la ventana (carry.loanOut, claves
           estables qid/nombre — la decisión no es derivable porque la
           bolsa rota con los ascensos) se apartan del squad del payload
           a payload.userLoans con la forma derive EXACTA más la metadata
           de la cesión — misma forma, cero invención. Ya evolucionaron
           con toda la plantilla en el paso de cierre: su temporada
           cerrada cuenta lo que contaba (la cesión no borra lo jugado).
           Fuera de la plantilla no cobran del usuario — el destino
           cubre la ficha, la economía queda sola por construcción. La
           ventana de invierno no necesita guarda extra: se derivó con
           ellos todavía en el squad, así que su qid ya está en
           bannedIds (el internacional fichado y luego cedido no puede
           re-entrar por la ventana). Limpieza honesta: la entrada sin
           vivo en la plantilla se cae sin ruido.
         · VUELTA: los retornantes re-inyectados arriba se buscan en el
           squad nuevo por la misma clave estable y se anuncian con la
           textura del desenlace (sin números — la media se ve en la
           plantilla). Si no comparecen (defensivo: jamás debería, no
           hay retirada a esas edades) no hay noticia — honesto.
         -------------------------------------------------------------- */
      let loanRetNews = null;
      if (returning.length) {
        const porClave = {};
        (payload.squad || []).forEach(entry => { porClave[keyOfPl(entry)] = entry; });
        const lr = [];
        returning.forEach(r => {
          const hit = porClave[r.key];
          if (!hit) return;
          lr.push({ name: hit.name, toName: r.toName, adj: r.adj });
        });
        if (lr.length) loanRetNews = lr;
      }
      const loanOutArr = (carry && Array.isArray(carry.loanOut)) ? carry.loanOut : [];
      /* Cambio de club (F-13): las cesiones del banquillo anterior se
         quedan en ese club — no viajan con el mánager. */
      if (loanOutArr.length && Array.isArray(payload.squad) && !switchTeam) {
        const metaOut = {};
        loanOutArr.forEach(x => { if (x && x.key) metaOut[x.key] = x; });
        const keptSq = [], diverted = [];
        payload.squad.forEach(entry => {
          const mk = metaOut[keyOfPl(entry)];
          if (mk) {
            diverted.push({
              ...entry,
              loanTo: mk.to || null,
              loanToName: mk.toName || '',
              loanToStr: (typeof mk.toStr === 'number' && isFinite(mk.toStr)) ? mk.toStr : 0,
              loanYear: (typeof mk.year === 'number' && isFinite(mk.year)) ? mk.year : targetYear,
              /* La opción de compra saliente (slice 24) viaja en la
                 misma marca de la cesión — el precio preacordado
                 congelado en la aceptación, horneado en el payload:
                 save/load gratis, cero estado paralelo. */
              ...(typeof mk.loanOpt === 'number' && isFinite(mk.loanOpt) && mk.loanOpt > 0 ? { loanOpt: mk.loanOpt } : {}),
            });
          } else keptSq.push(entry);
        });
        if (diverted.length) {
          payload.squad = keptSq;
          payload.userLoans = diverted;
          /* ----------------------------------------------------------
             CESIONES INTRA-LIGA VISIBLES (slice 22 — diseño cerrado en
             ENTRE-TEMPORADAS §6, la v2 documentada del slice 13): el
             cedido del usuario comparece en la plantilla del destino
             dentro de la liga jugada. La vía es el índice ligero y solo
             él: si el loanTo es clave del leaguePlayers de la temporada
             nueva —el destino está en la liga que el usuario va a
             jugar— se añade la entrada ligera exacta de la casa con la
             media ya evolucionada del paso de cierre. División-ciega
             por construcción: en Primera los destinos son la bolsa de
             copa (la otra división — nunca clave del índice) y esto es
             no-op sin guardas; si la rotación sacó al destino de la
             liga del usuario tampoco hay inyección — degradación
             honesta documentada. Todo lo demás emerge solo: la
             atribución posición×media del Pichichi, el espejo 4-4-2 del
             partido y la limpieza de la vuelta por la rederivación
             natural de la siguiente transición. No es fichable — el
             mercado se deriva de las plantillas compuestas/sintéticas,
             nunca del índice ligero— y la unicidad queda intacta (vive
             en userLoans, fuera de la composición por el mecanismo mine
             de siempre). Horneado en el payload: save/load bit a bit y
             la restauración invernal lo preservan gratis, sin estado
             nuevo. La medición (tools/visual/mide-cesiones-intraliga)
             verificó que la mitad IA de la visibilidad ya emerge por
             construcción desde el slice 13 — esto es la mitad del
             usuario, la que no llegaba. */
          if (payload.leaguePlayers) {
            const miLp = payload.leaguePlayers[booted.team];
            diverted.forEach(dv => {
              const mq = /-[py]\d+$/.test(String(dv.id || '')) ? null : /Q\d+/.exec(String(dv.id || ''));
              const medLig = Math.max(40, Math.min(99, Math.round(dv.med || 60)));
              /* La otra mitad de la misma higiene: el cedido NO juega en
                 el club del usuario durante la cesión — sale de su
                 entrada del índice (el derive lo construyó con la
                 plantilla aún sin desviar, porque el desvío es post-
                 derive por construcción del slice 16). Espejo exacto de
                 la extracción del propietario del slice 17: una liga,
                 un club. */
              if (Array.isArray(miLp)) {
                const idx = miLp.findIndex(x => (mq && x.q === mq[0])
                  || (x.s === dv.short && x.pos === dv.pos && x.med === medLig));
                if (idx >= 0) miLp.splice(idx, 1);
              }
              const dstLp = payload.leaguePlayers[dv.loanTo];
              if (!Array.isArray(dstLp)) return;
              dstLp.push({
                s: dv.short,
                pos: dv.pos,
                med: medLig,
                ...(mq ? { q: mq[0] } : {})
              });
            });
          }
        }
      }
      /* La verdad divergente viaja en el payload: la composición de la
         próxima transición parte de aquí, no del registro. */
      payload.comp = { primera: rot.primera, segunda: rot.segunda, div: rot.div, syn };
      /* La memoria de rendimiento (slice 12) viaja igual: los digest de
         las temporadas cerradas, por año de paso. Solo se persiste si
         hay algo — arranques sin cosecha (o sin liga viva) no la llevan
         y la composición degrada a curva pura. */
      if (Object.keys(mdigest).length) payload.mdigest = mdigest;
      /* Las retiradas y los debuts del verano viajan en el payload:
         league.js los convierte en noticias del arranque — el mundo llora
         a sus veteranos y anuncia a sus perlas. Los debutantes propios se
         anuncian uno a uno; de los rivales solo las perlas grandes (el
         resto es la cifra agregada del salto generacional). */
      /* El ancla de la carrera viaja intacta a la temporada nueva: sin
         ella la siguiente transición no sabría desde qué pack componer. */
      payload.originSeason = origin;
      /* La marca Promanager (F-26) también viaja: la carrera nació de
         una oferta de Segunda aunque el mánager ya juegue la élite. */
      if (prevPayload.promanager) payload.promanager = true;
      const db = evolved.debuts || { mine: [], rivals: [] };
      payload.offseason = {
        from: booted.season,
        retired: evolved.retired.filter(r => r.mine).map(r => ({ name: r.name, age: r.age, pos: r.pos, qid: r.qid || null, raw: r.raw || null })),
        retiredAll: evolved.summary.retiredAll + synRetired,
        debuts: {
          mine: db.mine.map(d => ({ name: displayName(d.name), age: d.age, pos: d.pos })),
          pearls: db.rivals.filter(d => d.pot >= 85).slice(0, 3).map(d => ({ name: displayName(d.name), club: aliasClub(d.clubName) })),
          count: db.rivals.length + db.mine.length
        }
      };
      /* Las vueltas de las cesiones del usuario (slice 16) viajan con el
         diario del verano: league.js las anuncia al arrancar con la
         textura del desenlace. */
      if (loanRetNews) payload.offseason.loanReturns = loanRetNews;
      /* Las vueltas de las cesiones ENTRANTES (slice 17): el cedido que
         cuajó y el que se pudrió vuelven a su club — textura del desenlace
         sin números, espejo de la gramática saliente. */
      if (loanInReturning.length) payload.offseason.loanInReturns = loanInReturning;
      /* Las ventas por opción de compra de los cedidos del usuario
         (slice 24): el destino ejerció en el verano del fin del
         préstamo — el diario del arranque lo anuncia con su precio y
         league.js aplica el ingreso en la caja y la bolsa de fichajes.
         La composición no sabe nada de dinero: aquí solo viaja el
         hecho factual. */
      if (loanSales.length) payload.offseason.loanSales = loanSales;
      /* El mercado interior del verano (slices 10-11): los traspasos IA
         entre clubes para el diario del arranque — los tres de mayor media
         individuales y la cifra agregada del mercado. Nombres completos y
         nombres oficiales de club. CON precio
         desde el slice 11: cada movimiento se tasa con la fórmula plana
         única del juego (la misma que el catálogo del usuario, sin el
         descuento del director — el usuario contrasta lo que él paga con
         lo que pagan otros) y la agregada lleva el volumen total del
         verano. evolution.js mueve las fichas; aquí se tasan — la
         separación limpia. */
      const iaMoves = evolved.moves || [];
      if (iaMoves.length) {
        const tasados = iaMoves.map(m => ({ m, price: marketPriceFlat(m.med, m.qid || m.name) }));
        const volumen = tasados.reduce((a, x) => a + x.price, 0);
        const ordenados = tasados.slice().sort((a, b) => (b.m.med - a.m.med) || String(a.m.name).localeCompare(String(b.m.name)));
        /* Las conversiones de cesiones IA-IA (slice 25) cuentan en el
           volumen porque son ventas reales, pero salen del top ordinario:
           tienen su propia redacción en loanConversions y no se duplican. */
        const ordenadosMercado = ordenados.filter(x => !x.m.conversion);
        payload.offseason.transfers = {
          top: ordenadosMercado.slice(0, 3).map(x => ({ name: displayName(x.m.name), from: aliasClub(x.m.fromName || ''), to: aliasClub(x.m.toName || ''), med: x.m.med, price: x.price })),
          count: iaMoves.length,
          volume: volumen,
        };
      }
      /* Las cesiones del verano (slice 13): la línea agregada del volumen
         más las DOS de mayor media individuales, solo si med ≥ 70 — el
         Eto'o al Mallorca de la ficción. Las devoluciones NO son noticia
         (la norma silenciosa, como en la realidad). Nombres completos y
         nombres oficiales de club, patrón exacto de los traspasos del slice 10.
         Sin precio: la cesión es talento gratis un año, no hay fee en v1. */
      const iaLoans = evolved.loans || [];
      if (iaLoans.length) {
        const ordenadasL = iaLoans.slice().sort((a, b) => (b.med - a.med) || String(a.name).localeCompare(String(b.name)));
        payload.offseason.loans = {
          top: ordenadasL.slice(0, 2).filter(x => x.med >= 70).map(x => ({ name: displayName(x.name), from: aliasClub(x.fromName || ''), to: aliasClub(x.toName || ''), med: x.med })),
          count: iaLoans.length,
        };
      }
      /* Las conversiones de cesiones IA-IA (slice 25): el destino se
         queda en propiedad al chico que cuajó. Son ventas reales —ya
         cuentan en transfers.count/volume— pero viajan aquí con su
         redacción propia para no inflar el payload ni duplicar el top
         ordinario del mercado. Precio tasado con la gramática plana:
         presentación informativa, nunca dinero real de clubes IA. */
      const iaConversions = iaMoves.filter(m => m.conversion);
      if (iaConversions.length) {
        const ordenadasC = iaConversions.slice().sort((a, b) => (b.med - a.med) || String(a.name).localeCompare(String(b.name)));
        payload.offseason.loanConversions = {
          top: ordenadasC.slice(0, 2).map(x => ({
            name: displayName(x.name), from: aliasClub(x.fromName || ''), to: aliasClub(x.toName || ''), med: x.med,
            price: marketPriceFlat(x.med, x.qid || x.name),
          })),
          count: iaConversions.length,
        };
      }
      /* Las noticias de brote y estancamiento (slice 12): SOLO los ±2 —
         el grueso silencioso se nota en las medias del mercado y de la
         base de datos, no en el diario. Rivales: solo el +2 existe (el
         suelo rival es −1 por diseño — la señal de goles no sostiene el
         desastre). Usuario: los dos signos, de la señal rica. La
         resolución del nombre se hace contra el mundo COMPUESTO (no la
         semilla): el jugador está donde la composición lo dejó — si el
         mercado lo movió este verano se busca en toda la liga; si se
         retiró, no hay noticia de brote (la retirada ya lo cuenta todo).
         Caídas honestas: sin nombre, sin noticia. */
      if (cosecha) {
        const brokes = [];
        const clubesComp = {};
        (packFinal.clubs || []).forEach(c => { clubesComp[c.club_qid || c.club_wikipedia_title] = c; });
        Object.keys(cosecha.rival || {}).forEach(clave => {
          if (cosecha.rival[clave] !== 2) return;
          const pipe = clave.indexOf('|');
          const clubKey = clave.slice(0, pipe);
          const short = clave.slice(pipe + 1);
          const enClub = c => ((c && c.squad) || []).find(pl => shortName(pl.name) === short) || null;
          let pl = enClub(clubesComp[clubKey]);
          if (!pl) {
            for (const k2 of Object.keys(clubesComp)) {
              pl = enClub(clubesComp[k2]);
              if (pl) break;
            }
          }
          if (!pl) return;   // retirado o caído de la composición: honesto, sin noticia
          const clubNombre = (clubesComp[clubKey] && clubesComp[clubKey].club_name) || (descMap[clubKey] || {}).name || clubKey;
          brokes.push({ name: displayName(pl.name), club: aliasClub(clubNombre), kind: 'brote', mine: false });
        });
        Object.keys(cosecha.user || {}).forEach(id => {
          const adj = cosecha.user[id];
          if (adj !== 2 && adj !== -2) return;
          const rp = (runtimeSquad || []).find(p => p.id === id);
          if (!rp) return;
          brokes.push({ name: rp.name, kind: adj === 2 ? 'brote' : 'estancamiento', mine: true });
        });
        if (brokes.length) payload.offseason.brokes = brokes;
      }
      /* El verano contractual (slice 9): renovaciones y salidas libres para
         el diario del arranque — league.js las convierte en noticias. */
      if (contractNews) payload.offseason.contracts = contractNews;
      /* Los movimientos del verano (ascensos/descensos) para el diario del
         arranque, con los nombres oficiales. */
      if (!rot.closed && (rot.down.length || rot.up.length)) {
        const nameOf = id => aliasClub((descMap[id] || {}).name || id);
        payload.offseason.moves = {
          down: rot.down.map(nameOf),
          up: rot.up.map(nameOf),
          userRelegated: rot.userRelegated,
          userPromoted: rot.userPromoted,
          userStaysDown: compPrev.div === 2 && rot.div === 2,
          primera: entry.name || '',
          segunda: segundaName,
        };
      }
      /* Los juveniles ajenos fichados para el filial cruzan la transición
         con el usuario (envejecidos un año): son un activo comprado, no
         vuelven a su club de origen — la unicidad ya los sacó de allí.
         La salida honesta del filial (slice 5) se aplica también aquí:
         quien cumple 23 sin subir al primer equipo abandona la cantera —
         la misma regla que la cantera propia, sin excepciones por haber
         costado dinero (tuvieron hasta nueve años de margen para subir). */
      if (!switchTeam && Array.isArray(youthPlus) && youthPlus.length) {
        payload.youthPlus = youthPlus.map(y => ({
          id: y.id, name: y.name, short: y.short, pos: y.pos,
          age: y.age != null ? y.age + 1 : y.age,
          potential: y.potential, club: y.club
        })).filter(y => y.age == null || y.age < 23);
      }
      /* --------------------------------------------------------------
         CONTINUIDAD DE EMPLEADOS Y TÁCTICA (slice 6): el banquillo y la
         pizarra cruzan el verano con el club. El verano de los empleados
         se aplica UNA vez aquí — el payload es la verdad ya cerrada de
         la temporada nueva: envejecer +1, contrato −1, jubilados fuera
         (vacante honesta) y avisos 5/3/2/1 para el diario del arranque.
         Los tiradores y el once NO viajan por id runtime (inestable
         entre temporadas: los fichajes se re-acuñan de 'ft-Q…' a 'Q…'
         y los sintéticos llevan posicional) sino por clave estable:
         qid de jugador si lo hay, nombre en minúsculas si no — los
         nombres son únicos en todo el mundo por la unicidad del slice 5.
         -------------------------------------------------------------- */
      /* Cambio de club (F-13): del banquillo anterior solo viaja lo que
         es del mánager — la pizarra y su dibujo. El staff es del club,
         el once y los planes por jugador no tienen vivo en la plantilla
         nueva (sus claves se caerían solas, pero no mandamos el ruido). */
      const carryFx = switchTeam
        ? (carry && typeof carry === 'object' ? { tactics: carry.tactics, formation: carry.formation } : null)
        : carry;
      if (carryFx && typeof carryFx === 'object') {
        const qidOfRt = PCF.evolution.pack.qidOf;
        const keyOf = p => {
          const q = qidOfRt(p.id);
          return q ? 'q:' + q : 'n:' + String(p.raw || p.name || '').toLowerCase();
        };
        const keyById = {};
        (runtimeSquad || []).forEach(p => { keyById[p.id] = keyOf(p); });
        const cont = {};
        if (carryFx.staff2 && window.STAFF) {
          const st = JSON.parse(JSON.stringify(carryFx.staff2));
          const stNews = { retired: [], warnings: [], renewed: [], exits: [] };
          /* El verano del banquillo es la implementación compartida
             STAFF.seasonPass (F1.5) — la misma que staffSeasonEnd de
             league.js, una sola lógica en vez de las dos copias de antes:
             envejecer +1, contrato −1, jubilados fuera (vacante honesta),
             avisos 5/3/2/1, expiración con salida libre por «no renovar»
             o renovación automática determinista (la misma tirada que la
             vista previa manual) con revalúo al nivel presente.
             El árbol cruza intacto: la investigación viva del que sigue
             no pierde ni una semana en el verano; la del que sale muere
             con él y viaja en el informe (nodo + lo invertido) para que
             el arranque la documente en el diario — nunca en silencio.
             Sin reembolso: lo pagado se consumió semana a semana en su
             trabajo. */
          const res = STAFF.seasonPass(st, targetYear);
          const salida = x => {
            const e = { name: x.emp.name, role: x.role };
            if (x.emp.research) e.research = { node: x.emp.research.nodeId, paid: x.emp.research.paid };
            return e;
          };
          res.retired.forEach(x => stNews.retired.push(salida(x)));
          res.warnings.forEach(x => stNews.warnings.push({ name: x.emp.name, role: x.role, years: x.years }));
          res.renewed.forEach(x => stNews.renewed.push({ name: x.emp.name, role: x.role, years: x.years }));
          res.exits.forEach(x => stNews.exits.push(salida(x)));
          cont.staff2 = st;
          payload.offseason.staff = stNews;
        }
        if (carryFx.tactics) {
          const tc = JSON.parse(JSON.stringify(carryFx.tactics));
          const remap = ids => (Array.isArray(ids) ? ids : [])
            .map(id => keyById[id] || null).filter(Boolean);
          if (tc.takers && typeof tc.takers === 'object') {
            Object.keys(tc.takers).forEach(k => { tc.takers[k] = remap(tc.takers[k]); });
          }
          /* Los roles elegidos en la pizarra (pro.roles) también viajan por
             clave estable: las claves del mapa son ids de runtime que se
             re-acuñan en la transición y sin remap el rol moría en verano
             en silencio (trasplante 3c paso 4). */
          if (tc.pro && tc.pro.roles && typeof tc.pro.roles === 'object') {
            const nr = {};
            Object.keys(tc.pro.roles).forEach(id => {
              const k2 = keyById[id];
              if (k2) nr[k2] = tc.pro.roles[id];
            });
            tc.pro.roles = nr;
          }
          cont.tactics = tc;
        }
        if (carryFx.formation) cont.formation = String(carryFx.formation);
        if (Array.isArray(carryFx.xi)) {
          cont.xi = carryFx.xi.map(id => (id && keyById[id]) || null);
        }
        /* El plan de entrenamiento cruza el verano (slice 8): las
           asignaciones por jugador viajan en las mismas claves estables
           que tiradores y once — la entrada completa ({cat, pts, mp})
           cruza intacta: el trabajo acumulado no se evapora en el
           verano (la pretemporada continúa el plan, no lo reinicia).
           Las entradas sin vivo — retirados, vendidos — se caen solas
           al no tener clave en la plantilla runtime. */
        if (carryFx.training && typeof carryFx.training === 'object') {
          const tr = {};
          Object.keys(carryFx.training).forEach(id => {
            const k = keyById[id];
            const e = carryFx.training[id];
            if (!k || !e || typeof e !== 'object' || typeof e.cat !== 'string') return;
            tr[k] = { cat: e.cat, pts: Number(e.pts) || 0, mp: Number(e.mp) || 0 };
          });
          if (Object.keys(tr).length) cont.training = tr;
        }
        if (carryFx.positionTraining && typeof carryFx.positionTraining === 'object') {
          const positionTraining = {};
          const groups = ['DEF', 'MED', 'DEL'];
          const fineGroups = {
            RB: 'DEF', CB: 'DEF', LB: 'DEF', RWB: 'DEF', LWB: 'DEF',
            CDM: 'MED', CM: 'MED', RM: 'MED', LM: 'MED', CAM: 'MED',
            RW: 'DEL', LW: 'DEL', CF: 'DEL', ST: 'DEL'
          };
          const defaults = { DEF: 'CB', MED: 'CM', DEL: 'ST' };
          Object.keys(carryFx.positionTraining).forEach(id => {
            const k = keyById[id];
            const e = carryFx.positionTraining[id];
            if (!k || !e) return;
            const savedTarget = String(e.target || '').trim().toUpperCase();
            const legacy = groups.includes(savedTarget);
            const targetFine = fineGroups[e.targetFine] ? e.targetFine
              : legacy ? defaults[savedTarget]
                : (fineGroups[savedTarget] ? savedTarget : null);
            const target = legacy ? savedTarget : (fineGroups[targetFine] || null);
            if (!target || !targetFine) return;
            positionTraining[k] = {
              target,
              targetFine,
              fineTarget: typeof e.fineTarget === 'boolean' ? e.fineTarget : !legacy,
              pts: Math.max(0, Math.min(100, Number(e.pts) || 0)),
              complete: !!e.complete,
              primary: groups.includes(e.primary) ? e.primary : (e.complete ? target : null),
              primaryFine: fineGroups[e.primaryFine] ? e.primaryFine
                : (e.complete && !legacy ? targetFine : null),
              evidence: ['primary', 'secondary', 'unsupported'].includes(e.evidence) ? e.evidence : null
            };
          });
          if (Object.keys(positionTraining).length) cont.positionTraining = positionTraining;
        }
        /* El libro de récords del club (F2-6): ya viaja en claves
           estables (q:/n:) — no necesita traducción contra la plantilla
           nueva. Con switchTeam el carryFx quedó en táctica/formación:
           el libro no sigue al mánager, es del club. */
        if (carryFx.records && typeof carryFx.records === 'object') cont.records = carryFx.records;
        if (Object.keys(cont).length) payload.continuity = cont;
      }
      /* Estado de carrera (slice 4): la memoria que cruza las temporadas.
         Se compone del career del payload anterior más el cierre real de
         la temporada que acaba de jugarse — sin el snapshot no hay career
         (transición invocada a pelo: degradación honesta). La identidad
         de la carrera viaja intacta: es la misma carrera, no una nueva. */
      if (snap && PCF.evolution.career) {
        payload.career = PCF.evolution.career.closeSeason(prevPayload.career || null, snap);
        /* Cambio de club (F-13): la memoria de la carrera viaja, la caja
           no — la tesorería es del club nuevo (nueva rama de carrera). */
        if (switchTeam) delete payload.career.money;
      }
      payload.careerId = switchTeam
        ? mintCareerId()
        : (prevPayload.careerId || (booted && booted.careerId) || mintCareerId());
      /* La directiva premia la temporada cerrada: el presupuesto de
         fichajes nuevo escala sobre el base de la fuerza según la
         posición final (campeón ×1.5, puestos 2-4 ×1.25, de la 5ª a la
         8ª ×1.1, el resto ×1.0 — sin castigo: la tesorería arrastrada ya
         refleja la temporada). Sin snapshot no hay mérito medible y el
         presupuesto queda en el base. */
      if (snap && payload.economy && typeof payload.economy.startBudget === 'number' && !switchTeam) {
        const factor = snap.pos === 1 ? 1.5 : snap.pos <= 4 ? 1.25 : snap.pos <= 8 ? 1.1 : 1;
        payload.economy.startBudget = Math.round(payload.economy.startBudget * factor);
      }
      try {
        localStorage.setItem(BOOT_KEY, JSON.stringify(payload));
        sessionStorage.setItem('pcf7-entrar', '1');
      } catch (e) { /* almacenamiento lleno o deshabilitado */ }
      location.reload();
      return true;
    } catch (err) {
      console.error('[packboot] no se pudo cerrar la temporada', err);
      busy(false);
      return false;
    }
  }

  return {
    loadWorld, prepare, preparePro, segundaOffers, ensureLeague, leagueReady,
    continueSeason, foreignClubs,
    feedDB,
    alias: aliasClub,
    /* La gramática plana de precios de la casa expuesta para la capa
       runtime (slice 24): la opción de compra saliente se tasa en la
       ventana de league.js con la misma fórmula exacta que la entrante
       y el mercado — cero réplicas en el motor. */
    marketPriceFlat,
    booted: () => booted,
    active: () => !!booted
  };
})();
