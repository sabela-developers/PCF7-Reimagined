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
     describe(p) -> array de frases traducidas y seguras para HTML.

     p: objeto de jugador del estado { pos, age, med, f } donde f puede
     traer: j (año de llegada), hg0 (canterano), ha/hg (liga con el club),
     ca/cg (liga en carrera), pa/pg (liga la temporada pasada), pcl
     (club de procedencia, nombre real).
  --------------------------------------------------------------------- */
  function describe(p) {
    const f = p.f || {};
    const y0 = seasonYear();
    const club = esc(clubName());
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

  return { describe, seasonYear };
})();
