/* smoke-historia.mjs — e2e del spec F2-6 «Historia del club» (factory):
   récords vivos del club sobre el archivo real del pack.
   Málaga CF (Q8857) 2000/01 — archivo honesto: g=Catanha 49,
   a=Francis Bravo 202, panteón real de 6; sin racha ni mejor temporada
   documentadas (hueco honesto del archivo, no hueco del juego).

   Verifica:
   1. El pack alimenta el libro: D.clubRecords + recordBook() con
      las marcas reales y el panteón del club.
   2. RÉCORD BATIDO: tras forzar totales a la altura del archivo, una
      jornada de liga inscribe la marca de la era, dispara la noticia
      «hace historia» y la ficha del jugador lleva el chip
      «Récord del club».
   3. La pantalla Club muestra el Libro de récords con la marca TU ERA.
   4. SALA DE TROFEOS: un título del palmarés del mánager (carrera viva)
      marca la vitrina y el año con TU ERA en la ficha del club.
   5. LEYENDA PROPIA: un jugador con carrera de panteón que se retira en
      la transición REAL (continueSeason → pack nuevo) entra al panteón
      de la era con su noticia, y el libro cruza el verano en el carry.

   El récord se bate por cirugía de totales (tot[key] = marca del
   archivo): así una jornada ordinaria lo supera — el motor, la noticia
   y el DOM se ejercen de verdad, sin sembrar resultados. */
import { harness, bootPartida, avanzarJornadas, PRNG_SRC, FIXTURE } from './lib-fixture.mjs';

const URL = process.argv[2] || 'http://localhost:5187';
const SEED = 20260217;

const { browser, page, errors, fails, check } = await harness();

try {
  const boot = await bootPartida(page, { url: URL });
  console.log('arranque:', JSON.stringify(boot));
  check(boot.season === FIXTURE.year, `temporada ${boot.season} ≠ ${FIXTURE.year}`);

  /* ---------- 1. el pack alimenta el libro ---------- */
  const alimento = await page.evaluate(() => {
    const D = PCF.DATA, L = PCF.league;
    const cr = D.clubRecords || null;
    const rb = L.recordBook ? L.recordBook() : null;
    const rc = L.records ? L.records() : null;
    return {
      cr, rb,
      totSeeded: rc ? Object.values(rc.tot || {}).filter(t => t.pj > 0).length : -1,
      eraVacia: rc ? Object.keys(rc.era || {}).length : -1,
    };
  });
  check(alimento.cr && alimento.cr.g && alimento.cr.g[0] === 'Catanha' && alimento.cr.g[1] === 49,
    `archivo goleador inesperado: ${JSON.stringify(alimento.cr && alimento.cr.g)}`);
  check(alimento.cr && alimento.cr.a && alimento.cr.a[0] === 'Francis Bravo' && alimento.cr.a[1] === 202,
    `archivo partidos inesperado: ${JSON.stringify(alimento.cr && alimento.cr.a)}`);
  check(alimento.cr && Array.isArray(alimento.cr.leg) && alimento.cr.leg.length >= 5,
    `panteón real incompleto: ${JSON.stringify(alimento.cr && alimento.cr.leg)}`);
  check(alimento.rb && alimento.rb.marks.length >= 2 && alimento.rb.legends.length >= 5,
    `recordBook vacío: ${JSON.stringify(alimento.rb)}`);
  check(alimento.totSeeded > 0, 'tot sin siembra f.ha/f.hg');
  check(alimento.eraVacia === 0, 'era sucia en el arranque');

  /* ---------- 2. récord batido por jornada ordinaria ---------- */
  /* Cirugía de totales: TODA la plantilla queda a un paso del archivo
     (pj=202 → el siguiente partido da 203 > Francis Bravo; g=49 → el
     siguiente gol da 50 > Catanha). La marca se bate jugando, no por
     escritura directa. */
  await page.evaluate(() => {
    const L = PCF.league;
    const rc = L.records();
    const keyOf = (p) => {
      const s = String(p.id || '');
      if (!/-[py]\d+$/.test(s)) { const m = /Q\d+/.exec(s); if (m) return 'q:' + m[0]; }
      return 'n:' + String(p.raw || p.name || '').toLowerCase();
    };
    L.state.squad.forEach(p => {
      const k = keyOf(p);
      const t = rc.tot[k] || (rc.tot[k] = { name: p.name, pj: 0, g: 0, titles: 0 });
      t.name = p.name; t.pj = 202; t.g = 49;
    });
  });
  const liga = await avanzarJornadas(page, 10, { seed: SEED });
  console.log('jornadas:', JSON.stringify(liga.jornadas.map(j => j && [j.sh, j.sa])));

  const batido = await page.evaluate(() => {
    const L = PCF.league;
    const rc = L.records();
    const news = (L.state.news || []).map(n => n.key);
    return {
      eraA: rc.era.a || null, eraG: rc.era.g || null, eraR: rc.era.r || null,
      log: rc.log, haceHistoria: news.filter(k => k.includes('hace historia')),
      tag: rc.era.a ? L.recordTagOf(L.state.squad.find(p => {
        const s = String(p.id || '');
        const m = /Q\d+/.exec(s);
        return rc.era.a.who === (m ? 'q:' + m[0] : 'n:' + String(p.raw || p.name || '').toLowerCase());
      }) || {}) : null,
      holderId: (() => {
        const p = L.state.squad.find(p => {
          const s = String(p.id || '');
          const m = /Q\d+/.exec(s);
          return rc.era.a && rc.era.a.who === (m ? 'q:' + m[0] : 'n:' + String(p.raw || p.name || '').toLowerCase());
        });
        return p ? p.id : null;
      })(),
    };
  });
  console.log('era:', JSON.stringify({ a: batido.eraA, g: batido.eraG }));
  check(batido.eraA && batido.eraA.n >= 203, `marca de partidos sin batir: ${JSON.stringify(batido.eraA)}`);
  check(batido.eraG && batido.eraG.n >= 50, `marca goleadora sin batir (¿0 goles en 10 jornadas?): ${JSON.stringify(batido.eraG)}`);
  check(batido.haceHistoria.length >= 1, 'sin noticia «hace historia»');
  check(batido.log.length >= 1 && batido.log[0].prev === 202, `log sin el récord contado: ${JSON.stringify(batido.log)}`);
  check(Array.isArray(batido.tag) && batido.tag.length >= 1, `ficha sin etiqueta de récord: ${JSON.stringify(batido.tag)}`);

  /* Ficha del dueño de la marca: chip «Récord del club» en el DOM. */
  if (batido.holderId) {
    await page.locator('[data-open="plantilla"]').first().click();
    await page.waitForTimeout(600);
    const row = page.locator(`[data-action="open-ficha"][data-arg="${batido.holderId}"]`).first();
    if (await row.count()) {
      await row.click();
      await page.waitForTimeout(700);
      check(await page.locator('.tag--record').count() >= 1, 'ficha sin chip .tag--record');
    } else check(false, `fila del dueño ${batido.holderId} no encontrada en Plantilla`);
  } else check(false, 'sin dueño de la marca era.a');

  /* ---------- 3. Libro de récords en la pantalla Club ---------- */
  /* La pantalla Club no tiene botón propio en la barra del desk (se
     llega desde la celebración de título): el data-open es delegado al
     documento, así que un botón sintético abre la misma vista. */
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.setAttribute('data-open', 'club');
    document.body.appendChild(b);
    b.click();
    b.remove();
  });
  await page.waitForTimeout(700);
  const libro = await page.evaluate(() => ({
    rcbook: document.querySelectorAll('.rcbook').length,
    marks: document.querySelectorAll('.rcbook__mark').length,
    era: document.querySelectorAll('.rcbook__era').length,
    leyendas: document.querySelectorAll('.rcbook__leg').length,
  }));
  check(libro.rcbook >= 1 && libro.marks >= 2, `libro sin pintar: ${JSON.stringify(libro)}`);
  check(libro.era >= 1, 'libro sin marca TU ERA');
  check(libro.leyendas >= 1, 'libro sin panteón');

  /* ---------- 4. sala de trofeos: TU ERA ---------- */
  /* Palmarés del mánager: se siembra una liga de la carrera viva (la
     entrada real la crea champRecord al ganar; aquí se inscribe la misma
     forma {season, comp, name, club} que la UI consume). */
  await page.evaluate(() => {
    const L = PCF.league, D = PCF.DATA;
    const st = L.state;
    st.career = st.career || {};
    st.career.palmares = Array.isArray(st.career.palmares) ? st.career.palmares : [];
    st.career.palmares.push({ season: D.season, comp: 'liga', name: 'La Liga', club: D.userTeam });
  });
  /* La pantalla Club quedó abierta encima: se cierra antes de abrir la
     base de datos (Escape = closeScreen del motor). */
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (PCF.database) PCF.database.show(); });
  await page.waitForTimeout(1500);
  // La base de datos abre en la última temporada: se navega atrás hasta 2000/2001.
  const dbSeason = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
  let dbY = await dbSeason();
  for (let i = 0; i < 40 && dbY !== '2000/2001'; i++) {
    const yp = page.locator('[data-db="yprev"]').first();
    if (!(await yp.count())) break;
    await yp.click();
    await page.waitForTimeout(700);
    dbY = await dbSeason();
  }
  check(dbY === '2000/2001', `la DB no llegó a 2000/2001 (${dbY})`);
  await page.locator('[data-db="club:Q8857"]').first().click();
  await page.waitForTimeout(900);
  check(await page.locator('.dbp--era').count() >= 1, 'ficha del club sin «Tu era al mando»');
  await page.locator('[data-db="honours"]').first().click();
  await page.waitForTimeout(1000);
  const museo = await page.evaluate(() => ({
    eraPlaca: document.querySelectorAll('.dbgal__era').length,
    eraYear: document.querySelectorAll('.db-year--era').length,
    museumYear: document.querySelectorAll('.museum-year--era').length,
  }));
  check(museo.eraPlaca + museo.eraYear + museo.museumYear >= 1, `museo sin marca TU ERA: ${JSON.stringify(museo)}`);
  await page.evaluate(() => { if (PCF.database && PCF.database.hide) PCF.database.hide(); });

  /* ---------- 5. leyenda propia en la transición REAL ---------- */
  const leyenda = await page.evaluate(() => {
    const L = PCF.league;
    const rc = L.records();
    /* Un canterano de la casa con carrera de panteón: se elige al
       primero de la plantilla, se le da el registro que merece una
       leyenda y la edad que cierra su carrera este verano. */
    const p = L.state.squad[0];
    const s = String(p.id || '');
    const m = /Q\d+/.exec(s);
    const key = (!/-[py]\d+$/.test(s) && m) ? 'q:' + m[0] : 'n:' + String(p.raw || p.name || '').toLowerCase();
    rc.tot[key] = { name: p.name, pj: 300, g: 90, titles: 3 };
    p.age = 60; // retirada segura: toPackShape la traduce y supera cualquier retirementAge
    return { key, name: p.name };
  });
  console.log('leyenda forzada:', JSON.stringify(leyenda));

  const next = await page.evaluate(([src, s]) => {
    eval(src);
    Math.random = mulberry32(s);
    const L = PCF.league, D = PCF.DATA, st = L.state;
    const rows = L.standings();
    const me = rows.find(r => r.team.id === L.U) || { pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 };
    const snap = {
      season: D.season, div: Number(D.div) || 1, money: st.money,
      pos: L.positionOf(L.U),
      pts: me.pts, pg: me.pg, pe: me.pe, pp: me.pp, gf: me.gf, gc: me.gc,
      leagueChampion: !!(rows[0] && rows[0].team.id === L.U),
      leagueName: D.leagueName || '',
      cupsWon: Object.keys(st.cups || {}).filter(k => st.cups[k] && st.cups[k].champion)
        .map(k => ({ id: k, name: (L.COMPS[k] || {}).name || k })),
    };
    const carry = {
      staff2: st.staff2 || null, tactics: st.tactics || null,
      formation: st.formation || null, xi: Array.isArray(st.xi) ? st.xi.slice() : null,
      training: st.training || null, positionTraining: st.positionTraining || null,
      loanOut: Array.isArray(st.loanOut) ? st.loanOut.slice() : null,
      records: st.records || null,
    };
    const tablaFinal = rows.map(r => r.team.id);
    const nextSeason = PCF.evolution.pack.nextSeasonLabel(D.season);
    PCF.packboot.continueSeason(st.squad, st.youthPlus, tablaFinal, snap, carry)
      .then(ok => { window.__histTransOk = ok; })
      .catch(() => { window.__histTransOk = false; });
    return nextSeason;
  }, [PRNG_SRC, SEED + 7]);
  console.log('transición a', next);
  const transOk = await page.waitForFunction(
    (label) => window.PCF && PCF.DATA && PCF.DATA.season === label
      && PCF.packboot && PCF.packboot.booted && PCF.packboot.booted()
      && PCF.league && PCF.league.state && typeof PCF.league.state.ev === 'number',
    next, { timeout: 120000 }).then(() => true).catch(() => false);
  check(transOk, `la transición a ${next} no llegó`);

  const post = await page.evaluate(() => {
    const L = PCF.league;
    const rc = L.records();
    const news = (L.state.news || []).map(n => n.key);
    return {
      season: PCF.DATA.season,
      legends: rc.legends,
      panteon: news.filter(k => k.includes('panteón')),
      eraA: rc.era.a || null,
      runIntacto: typeof rc.run === 'number',
    };
  });
  console.log('post-transición:', JSON.stringify({ season: post.season, legends: post.legends, eraA: post.eraA }));
  check(post.legends.some(l => l.name === leyenda.name), `${leyenda.name} no entró al panteón: ${JSON.stringify(post.legends)}`);
  check(post.panteon.length >= 1, 'sin noticia de entrada al panteón');
  check(post.eraA && post.eraA.n >= 203, `la marca de la era no cruzó el verano: ${JSON.stringify(post.eraA)}`);

  /* ---------- veredicto ---------- */
} finally {
  await browser.close();
}

console.log('---- RESULTADO ----');
if (errors.length) { console.log('ERRORES DE PÁGINA:'); errors.forEach(e => console.log(' ·', e)); }
if (fails.length) { console.log('ASERCIONES FALLIDAS:'); fails.forEach(f => console.log(' ·', f)); }
if (!fails.length && !errors.length) console.log('SMOKE-HISTORIA: VERDE');
else { console.log('SMOKE-HISTORIA: ROJO'); process.exit(1); }
