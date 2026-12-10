/* =========================================================================
   PC FÚTBOL 7 · REMAKE — PERFILES DE JUGADOR (spec descripciones ROADMAP)

   Redacta la descripción de un jugador EN EL CONTEXTO DE LA TEMPORADA
   jugada, componiendo plantillas del i18n con hechos estructurados que
   llegan en el SeasonPack (clave "f", inyectada offline por export_facts.py
   ya filtrada al pasado: aquí NUNCA puede colarse un spoiler).

   Los hechos son idioma-neutros (años, partidos, goles, nombres de club);
   las plantillas se traducen una sola vez en i18n.js. Los nombres de club
   reales se aliasean con la misma función del arranque para mantener el
   modo anonimizado en el que vive el juego.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.perfil = (() => {
  const t = (k, p) => PCF.i18n.t(k, p);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const alias = name => (PCF.packboot && PCF.packboot.alias ? PCF.packboot.alias(name) : name);

  /* Año de inicio de la temporada en curso ('2000/2001' -> 2000). */
  function seasonYear() {
    const y = parseInt(PCF.DATA.season, 10);
    return Number.isFinite(y) ? y : 2000;
  }

  /* Nombre visible del club del jugador (ya aliaseado en el arranque). */
  function clubName() {
    const tm = PCF.league && PCF.league.team ? PCF.league.team(PCF.DATA.userTeam) : null;
    return (tm && tm.name) || '';
  }

  /* ---------------------------------------------------------------------
     describe(p, ctx) -> array de frases traducidas y seguras para HTML.

     p: objeto de jugador del estado { pos, age, med, f } donde f puede
     traer: j (año de llegada), hg0 (canterano), ha/hg (liga con el club),
     ca/cg (liga en carrera), pa/pg (liga la temporada pasada), pcl
     (club de procedencia, nombre real).
     ctx: contexto de la descripción { year, club } — año de inicio de la
     temporada y nombre visible del club. Sin ctx se usa la temporada y el
     club del usuario (ficha del manager); la Base de datos pasa el suyo
     porque consulta cualquier temporada y cualquier club.
  --------------------------------------------------------------------- */
  function describe(p, ctx) {
    const f = p.f || {};
    const y0 = (ctx && Number.isFinite(ctx.year)) ? ctx.year : seasonYear();
    const club = esc((ctx && ctx.club) || clubName());
    const prev = f.pcl ? esc(alias(f.pcl)) : null;
    const out = [];

    // 1) Origen y llegada: una sola frase, la más específica posible.
    if (f.hg0 && prev && f.j) {
      out.push(t('Se formó en la cantera del {club} y volvió en {year} procedente del {prev}.', { club, year: f.j, prev }));
    } else if (f.hg0 && f.j) {
      out.push(t('Se formó en la cantera del {club} y debutó con el primer equipo en {year}.', { club, year: f.j }));
    } else if (f.j && prev) {
      out.push(t('Llegó al {club} en {year} procedente del {prev}.', { club, year: f.j, prev }));
    } else if (f.j && y0 - f.j <= 2) {
      out.push(t('Fichó por el {club} en {year}.', { club, year: f.j }));
    } else if (f.j) {
      out.push(t('Juega en el {club} desde {year}.', { club, year: f.j }));
    }

    // 2) Rendimiento reciente: la temporada inmediatamente anterior.
    if (f.pa) {
      out.push(f.pg
        ? t('La temporada pasada jugó {apps} partidos de liga y marcó {goals} goles.', { apps: f.pa, goals: f.pg })
        : t('La temporada pasada jugó {apps} partidos de liga.', { apps: f.pa }));
    }

    // 3) Totales: con esta camiseta si son relevantes; si no, la carrera.
    //    Si el jugador es de un solo club (ha == ca) solo se cuenta una vez.
    if (f.ha >= 40) {
      out.push(f.hg >= 5
        ? t('Con esta camiseta suma {apps} partidos de liga y {goals} goles.', { apps: f.ha, goals: f.hg })
        : t('Con esta camiseta suma {apps} partidos de liga.', { apps: f.ha }));
    }
    if (f.ca >= 80 && f.ca > (f.ha || 0)) {
      out.push(f.cg >= 10
        ? t('En liga suma {apps} partidos y {goals} goles en su carrera.', { apps: f.ca, goals: f.cg })
        : t('En liga suma {apps} partidos en su carrera.', { apps: f.ca }));
    }

    // 4) Cierre de cartel para las grandes medias del campeonato.
    if (p.med >= 86) {
      out.push(t('Es una de las grandes figuras del campeonato.'));
    }

    // 5) Sin hechos de carrera: cierre honesto según la edad.
    if (!out.length) {
      if (p.age != null && p.age <= 22) {
        out.push(t('Con {age} años, afronta sus primeras temporadas en la élite.', { age: p.age }));
      } else {
        out.push(t('Forma parte de la plantilla del {club} esta temporada.', { club }));
      }
    }
    return out;
  }

  /* Temporada corta: 1998 -> '1998/99' (los palmarés se guardan por año
     de inicio; la edición 1998/99 es la que arrancó en 1998). */
  const seasonFmt = y => `${y}/${String((y + 1) % 100).padStart(2, '0')}`;

  /* ---------------------------------------------------------------------
     describeClub(info) -> array de frases (spec descripciones de EQUIPOS).

     info: { founded, nick, stadium, capacity, cf } donde cf llega en el
     SeasonPack filtrado al pasado: cf.t = [[año, comp, cat], …] con
     cat l1/l2/cp/eu/wc, cf.gd = [y1, y2] época dorada y cf.cn los nombres
     de las competiciones. La ciudad no se usa: la fuente la mezcla en
     varios idiomas y a veces trae la sede social (límite del ROADMAP).
  --------------------------------------------------------------------- */
  function describeClub(info) {
    const cf = (info && info.cf) || {};
    const wins = Array.isArray(cf.t) ? cf.t : [];
    const out = [];

    // 1) Fundación y apodo.
    if (info.founded) {
      out.push(t('Se fundó en {year}.', { year: info.founded }));
    }
    if (info.nick) {
      out.push(t('Se le conoce como «{nick}».', { nick: esc(info.nick) }));
    }

    // 2) Estadio (el aforo llega en crudo y se formatea con el locale
    //    del idioma activo).
    if (info.stadium) {
      const capNum = Number(info.capacity) || 0;
      out.push(capNum
        ? t('Juega como local en el {stadium}, con capacidad para {n} espectadores.', { stadium: esc(info.stadium), n: PCF.i18n.number(capNum) })
        : t('Juega como local en el {stadium}.', { stadium: esc(info.stadium) }));
    }

    // 3) Palmarés por categorías (los títulos de Segunda no alimentan la
    //    prosa: van solo a la tabla de palmarés).
    const count = cat => wins.filter(w => w[2] === cat).length;
    const l1 = count('l1'), cp = count('cp'), eu = count('eu'), wc = count('wc');
    if (l1 > 0) {
      const last = Math.max(...wins.filter(w => w[2] === 'l1').map(w => w[0]));
      out.push(l1 === 1
        ? t('Ganó la liga en {season}.', { season: seasonFmt(last) })
        : t('Ha ganado la liga {n} veces, la última en {season}.', { n: l1, season: seasonFmt(last) }));
    }
    if (cp > 0) {
      out.push(cp === 1
        ? t('Suma una copa nacional.')
        : t('Suma {n} copas nacionales.', { n: cp }));
    }
    if (eu > 0) {
      out.push(eu === 1
        ? t('En Europa ha ganado un título.')
        : t('En Europa ha ganado {n} títulos.', { n: eu }));
    }
    if (wc > 0) {
      out.push(wc === 1
        ? t('Ha ganado un título mundial.')
        : t('Ha ganado {n} títulos mundiales.', { n: wc }));
    }

    // 4) Época dorada: la ventana ya viene calculada; el número de
    //    títulos grandes dentro de ella se reconta aquí.
    if (Array.isArray(cf.gd) && cf.gd.length === 2) {
      const [y1, y2] = cf.gd;
      const n = wins.filter(w => w[2] !== 'l2' && w[0] >= y1 && w[0] <= y2).length;
      out.push(t('Su época dorada fueron los años {y1} a {y2}, con {n} títulos.', { y1, y2, n }));
    }
    return out;
  }

  return { describe, describeClub, seasonYear, seasonFmt };
})();
