/* =========================================================================
   PC FÚTBOL 7 · REMAKE — EVOLUCIÓN ENTRE TEMPORADAS (slice 1)
   El núcleo determinista del paso de temporada, decidido por el usuario
   (docs/ENTRE-TEMPORADAS.md §7, 2026-12-10):

   · Opción C: los futbolistas son reales y evolucionan por su curva FIFA
     real — envejecen un año, crecen hacia su techo en CRECIMIENTO, se
     mantienen en PRIME y pierden en DECLIVE. El mundo diverge solo en lo
     que el jugador toca: fichajes, resultados, clasificaciones.
   · Evolución determinista: la semilla es el qid del jugador — la misma
     carrera da el mismo año una y otra vez, sin azar salvaje de brote/bust.
   · Retiradas por modelo de edad+posición (los porteros duran más, como
     la curva real medida en el pipeline). Cuando el export de año de
     retirada histórica exista se enchufa aquí — la casilla ya esperada.
   · Invariante de unicidad: un jugador existe una sola vez en el mundo.
     Tus fichajes salen de su club de origen en el pack evolucionado.

   No toca el motor: opera sobre la forma del SeasonPack y devuelve otro
   pack sintético evolucionado que packboot deriva con la maquinaria de
   siempre.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.evolution = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* hash determinista de cadena (el qid es la semilla de la carrera) */
  const hash = s => {
    let h = 2166136261;
    for (const c of String(s || 'x')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  /* ---------- edad de retirada por modelo edad+posición ----------
     Determinista por jugador: los porteros aguantan hasta los 38-41, el
     resto entre 34 y 37 — la dispersión viene de la semilla, no del azar.
     Los extremos/laterales (los que viven de la pierna) ceden un pelo antes. */
  function retirementAge(p, pos) {
    const h = hash((p.qid || p.name) + '|ret');
    if (pos === 'POR') return 38 + (h % 4);        // 38-41
    if (pos === 'DEL') return 34 + (h % 3);        // 34-36
    return 35 + (h % 3);                           // 35-37 DEF/MED
  }

  /* ---------- paso anual de media por career_phase ----------
     CRECIMIENTO: acerca la media al techo real (potencial_max) en pasos
       de 2-4 por año mientras quede trecho — los muy jóvenes algo más.
     PRIME: meseta — deriva como mucho ±1 hacia el techo si aún no lo alcanza.
     DECLIVE: pierde 1-3 por año según la pendiente (semilla) y la edad —
       a partir de 34 la pendiente se acentúa.
     Determinista: la banda la fija el qid, nunca el azar del momento. */
  function medStep(pcf, age, pos, qid) {
    const med = Math.round(pcf.media || 65);
    const pot = Math.round(pcf.potencial_max || med);
    const h = hash((qid || '') + '|step');
    const phase = pcf.career_phase || (age <= 23 ? 'CRECIMIENTO' : age <= 30 ? 'PRIME' : 'DECLIVE');
    if (phase === 'CRECIMIENTO') {
      if (med >= pot) return 0;
      const gap = pot - med;
      const step = 2 + (h % 3) + (age <= 21 ? 1 : 0);   // 2-4, los benjamines 3-5
      return Math.min(step, gap);
    }
    if (phase === 'PRIME') {
      if (med < pot) return Math.min(1, pot - med);      // cierre suave del techo
      return 0;
    }
    // DECLIVE
    const base = 1 + (h % 2);                            // 1-2
    const late = age >= 34 ? 1 : 0;                      // la pendiente se acentúa
    return -(base + late);                               // -1..-3
  }

  /* Los params acompañan a la media: mismo signo, magnitud atenuada, y los
     físicos (VE/RE/AG) caen antes y más que los técnicos en el declive —
     la ley de los veteranos de la curva real. */
  function evolveParams(params, dm, age) {
    if (!params || !dm) return params || null;
    const out = { ...params };
    const phys = ['VE', 'RE', 'AG'];
    Object.keys(out).forEach(k => {
      const isPhys = phys.includes(k);
      const mag = dm > 0
        ? Math.ceil(dm * (isPhys ? 0.7 : 0.9))
        : Math.floor(dm * (isPhys ? 1.3 : 0.8));
      if (mag) out[k] = clamp((out[k] || 50) + mag, 20, 99);
    });
    return out;
  }

  /* Evoluciona UN jugador en forma de pack un año. Devuelve null si se
     retira — el mundo lo pierde y la noticia lo llora. */
  function evolvePlayer(p, pos) {
    const age = (p.age_in_season != null ? p.age_in_season : 30) + 1;
    if (age >= retirementAge(p, pos)) return null;
    const pcf = { ...(p.pcf || {}) };
    const qid = p.qid || p.name;
    const dm = medStep(pcf, age, pos, qid);
    const med = clamp(Math.round((pcf.media || 65) + dm), 40, 99);
    pcf.media = med;
    pcf.params = evolveParams(pcf.params, dm, age);
    // la fase se reevalúa con la edad nueva: el tiempo pasa para todos
    pcf.career_phase = age <= 23 ? 'CRECIMIENTO' : age <= 30 ? 'PRIME' : 'DECLIVE';
    return {
      ...p,
      age_in_season: age,
      pcf,
    };
  }

  return {
    hash,
    retirementAge,
    medStep,
    evolvePlayer,
  };
})();

/* =========================================================================
   PARTE 2 — Evolución del SeasonPack completo y reconciliación con la
   plantilla real del jugador al cerrar la temporada.
   ========================================================================= */
PCF.evolution.pack = (() => {
  const EV = PCF.evolution;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* El qid sobrevive dentro de los ids del runtime: plantilla original
     (id = qid), fichajes ('f'+'t-Q…' = 'ft-Q…'), perlas promovidas
     ('y…Q…'). Sin qid (sintéticos puros) se cruza por nombre. */
  const qidOf = id => {
    const m = /Q\d+/.exec(String(id || ''));
    return m ? m[0] : null;
  };

  /* Índice qid/nombre → jugador del pack original: de él salen la curva
     (career_phase, potencial_max), la ficha larga y la trayectoria. */
  function indexPack(pack) {
    const byQid = {}, byName = {};
    (pack.clubs || []).forEach(c => {
      (c.squad || []).forEach(p => {
        if (p.qid) byQid[p.qid] = p;
        byName[p.name] = p;
      });
      (c.youth || []).forEach(y => {
        if (y.qid && !byQid[y.qid]) byQid[y.qid] = y;
        if (!byName[y.name]) byName[y.name] = y;
      });
    });
    return { byQid, byName };
  }

  /* Convierte un jugador del runtime (tu plantilla al cerrar la temporada)
     a la forma del pack, tomando la curva del original cuando existe.
     La media base es la del runtime — incluye el crecimiento del
     entrenamiento semanal de la temporada jugada. */
  function toPackShape(rp, orig) {
    const med = clamp(Math.round(rp.med || 65), 40, 99);
    const pot = rp.potential
      ? Math.round(rp.potential)                        // perlas promovidas: su techo viaja en runtime
      : orig && orig.pcf && orig.pcf.potencial_max
        ? Math.round(orig.pcf.potencial_max)
        : orig && orig.potential
          ? Math.round(orig.potential)                  // juvenil del pack: potential directo
          : Math.max(med, med + (rp.age <= 21 ? 4 : 0));   // sin dato: techo modesto, honesto
    const phase = orig && orig.pcf && orig.pcf.career_phase
      ? orig.pcf.career_phase
      : (rp.age <= 23 ? 'CRECIMIENTO' : rp.age <= 30 ? 'PRIME' : 'DECLIVE');
    return {
      name: rp.raw || rp.name,
      qid: qidOf(rp.id) || null,
      shirt: rp.num,
      position: rp.pos,
      nationality: rp.nat || null,
      birth_date: orig ? orig.birth_date : null,
      age_in_season: rp.age,
      pcf: {
        media: med,
        potencial_max: Math.max(pot, med),
        career_phase: phase,
        params: rp.params || (orig && orig.pcf ? orig.pcf.params : null) || null,
      },
      pf: orig ? orig.pf : undefined,
      f: rp.f || (orig ? orig.f : null) || null,
      tr: orig ? orig.tr : undefined,
    };
  }

  /* Media de debutante profesional: la misma curva base que la promoción
     del filial del usuario (potencial × 0.75 con merma de debut, banda
     determinista por qid) — el mundo no debuta mejor que el jugador. */
  function debutMed(potential, qid) {
    const h = EV.hash((qid || '') + '|debut');
    return clamp(Math.round((potential || 65) * 0.75) - 4 + (h % 3), 50, 70);
  }

  /* Juvenil que se hace profesional: forma de plantilla del pack con la
     media de debutante y su techo real como potencial. La fase arranca
     en CRECIMIENTO — la curva le espera. */
  function toProShape(y, shirt) {
    const pot = Math.round(y.potential || 65);
    const med = debutMed(y.potential, y.qid || y.name);
    return {
      name: y.name, qid: y.qid || null, shirt,
      position: y.position,
      nationality: y.nationality || null,
      birth_date: y.birth_date || null,
      age_in_season: y.age_in_season,
      pcf: {
        media: med,
        potencial_max: Math.max(pot, med),
        career_phase: 'CRECIMIENTO',
        params: null,
      },
    };
  }

  /* evolveStep(pack, year, userClubKey, mine) — UN paso anual puro del
     mundo: todos los clubes envejecen un año, los que llegan a su edad de
     retirada se caen (se listan para el verano), las canteras envejecen y
     los juveniles rivales con debut_year <= year se incorporan como
     profesionales. Es el ladrillo de la composición multi-temporada
     (slice 3): como retiradas, debuts y unicidad son monótonos — ningún
     jugador vende ni vuelve —, iterar este paso n veces sobre la semilla
     es matemáticamente exacto: el mundo divergente de T+n sin persistir
     nada pesado.
     · year: año de inicio de la temporada que produce el paso (2001 para
       la 2001/02) — gobierna qué debuts muerden en este verano.
     · mine: qids del usuario (plantilla + filial comprado) — la unicidad
       se aplica en cada paso; como la remoción es monótona, el mundo
       final es idéntico a quitarla solo al final, y así los debuts del
       verano no anuncian jamás a un jugador que es tuyo.
     · el club del usuario trata su cantera con la regla de la casa: sus
       juveniles NO se autopromueven — el míster decide cuándo suben —,
       así que envejecen en el filial sin salir de él. Su plantilla del
       pack evoluciona como cualquier otra, pero es irrelevante: la
       conciliación final la reemplaza entera con la real del jugador. */
  function evolveStep(pack, year, userClubKey, mine) {
    const retired = [];
    const debuts = [];
    const clubs = (pack.clubs || []).map(c => {
      const key = c.club_qid || c.club_wikipedia_title;
      const squad = [];
      (c.squad || []).forEach(p => {
        if (p.qid && mine.has(p.qid)) return;              // ahora es tuyo: unicidad
        const evolved = EV.evolvePlayer(p, p.position);
        if (!evolved) {
          retired.push({ name: p.name, age: (p.age_in_season || 30) + 1, pos: p.position, med: Math.round((p.pcf || {}).media || 0), mine: false, club: key });
          return;
        }
        squad.push(evolved);
      });
      const youth = evolveYouth(c.youth, mine);
      if (key === userClubKey) return { ...c, squad, youth };
      /* Debuts reales (slice 2): los juveniles del rival cuyo año de debut
         histórico ya llegó se incorporan a la plantilla profesional — la
         liga se regenera con ellos como en la realidad. Los que son tuyos
         (filial o plantilla) no debutan aquí: existen una sola vez. */
      const quedan = [];
      const usados = new Set(squad.map(p => p.shirt).filter(n => typeof n === 'number'));
      let dorsal = 26; // numeración alta, como los debutantes reales
      youth.forEach(y => {
        if (y.debut_year != null && year != null && y.debut_year <= year) {
          while (usados.has(dorsal)) dorsal++;
          const pro = toProShape(y, dorsal);
          usados.add(dorsal);
          squad.push(pro);
          debuts.push({ name: y.name, qid: y.qid || null, pos: y.position, age: y.age_in_season, pot: y.potential || 0, clubKey: key, clubName: c.club_name || '' });
        } else {
          quedan.push(y);
        }
      });
      return { ...c, squad, youth: quedan };
    });
    return { pack: { ...pack, clubs }, retired, debuts };
  }

  /* evolvePack(pack, runtimeSquad, userClubKey, targetYear, youthPlus, steps):
     Devuelve { pack, retired, debuts, summary } — el pack sintético de la
     temporada nueva, COMPUESTO año a año sobre la semilla de la carrera:
     · el mundo rival es la semilla evolucionada `steps` veces (una por
       temporada transcurrida desde el arranque) — las edades, medias,
       retiradas y debuts son los del mundo divergente, no los de la
       realidad: la composición exacta de la opción C (slice 3).
     · tu club lleva TU plantilla real del final de temporada (con tus
       fichajes), evolucionada UN año — su estado ya es el divergente vivo
       y viaja por el runtime: no se compone, se concilia una vez al final.
     · las noticias son solo las del último verano: retiradas y debuts del
       último paso de la composición (los de pasos intermedios ya se
       lloraron en su transición... o no existen para el jugador porque
       el mundo no se resembró nunca).
     · targetYear: año de inicio de la temporada nueva (2002 para 2002/03).
     · youthPlus: juveniles ajenos fichados para tu filial — sus qids
       entran en la unicidad (no debutan en su club de origen ni se
       duplican) y su travesía entre temporadas la hace continueSeason.
     · steps: número de pasos anuales a componer — la distancia en años
       entre la temporada semilla de la carrera y la temporada nueva.
       En la primera transición es siempre 1 y el resultado es idéntico
       al evolvePack original de un solo paso.
     userClubKey: la clave del club en pack.clubs (club_qid) — el sel.team. */
  function evolvePack(pack, runtimeSquad, userClubKey, targetYear, youthPlus, steps) {
    const idx = indexPack(pack);
    const n = Math.max(1, steps || 1);
    const mine = new Set();
    (youthPlus || []).forEach(y => { const q = qidOf(y.id); if (q) mine.add(q); });
    (runtimeSquad || []).forEach(rp => { const q = qidOf(rp.id); if (q) mine.add(q); });

    /* 1. la composición del mundo: n pasos anuales sobre la semilla. El año
       de cada paso se cuenta hacia atrás desde el objetivo: el paso k
       produce el mundo de la temporada que arranca en (targetYear - n + k),
       así los debuts muerden en su verano exacto y envejecen como
       profesionales los veranos siguientes. */
    let world = pack;
    let lastRetired = [];
    let lastDebuts = [];
    for (let k = 1; k <= n; k++) {
      const year = targetYear - n + k;
      const step = evolveStep(world, year, userClubKey, mine);
      world = step.pack;
      lastRetired = step.retired;
      lastDebuts = step.debuts;
    }

    /* 2. la conciliación del usuario, UNA vez al final: tu plantilla
       runtime → forma de pack, evolucionada un año — los retirados se
       caen y se listan con los del último verano del mundo. */
    const retired = lastRetired.slice();
    const debuts = { mine: [], rivals: lastDebuts };
    const mySquad = [];
    (runtimeSquad || []).forEach(rp => {
      const qid = qidOf(rp.id);
      const orig = (qid && idx.byQid[qid]) || idx.byName[rp.raw || rp.name] || null;
      const shaped = toPackShape(rp, orig);
      const evolved = EV.evolvePlayer(shaped, rp.pos);
      if (!evolved) {
        retired.push({ name: rp.name, age: (rp.age || 30) + 1, pos: rp.pos, med: rp.med, mine: true });
        return;
      }
      mySquad.push(evolved);
    });

    /* 3. tu club en el mundo compuesto recibe tu plantilla real; tu
       cantera ya viene envejecida y filtrada de los pasos. Tus debutantes
       NO suben solos: se quedan en el filial a la espera de tu decisión.
       Se listan para la noticia solo en su año exacto (debut_year ==
       targetYear) — los que ya pasaron su año sin subir no se reanuncian
       cada verano. */
    const clubs = world.clubs.map(c => {
      const key = c.club_qid || c.club_wikipedia_title;
      if (key !== userClubKey) return c;
      (c.youth || []).forEach(y => {
        if (y.debut_year != null && y.debut_year === targetYear) {
          debuts.mine.push({ name: y.name, qid: y.qid || null, pos: y.position, age: y.age_in_season, pot: y.potential || 0 });
        }
      });
      return { ...c, squad: mySquad };
    });

    return {
      pack: { ...world, clubs },
      retired,
      debuts,
      summary: {
        squadSize: mySquad.length,
        retiredMine: retired.filter(r => r.mine).length,
        retiredAll: retired.length,
        debutsMine: debuts.mine.length,
        debutsAll: debuts.rivals.length + debuts.mine.length,
      },
    };
  }

  /* La cantera envejece un año; las perlas que ya son tuyas desaparecen
     de las listas (unicidad) y debut_year queda intacto — el reloj del
     debut lo lee evolvePack al repartir cantera y profesionales. */
  function evolveYouth(youth, mine) {
    return (youth || [])
      .filter(y => !(y.qid && mine.has(y.qid)))
      .map(y => ({ ...y, age_in_season: y.age_in_season != null ? y.age_in_season + 1 : y.age_in_season }));
  }

  /* La etiqueta de la temporada siguiente: '2000/2001' → '2001/2002',
     '1999/2000' → '2000/2001'. */
  function nextSeasonLabel(season) {
    const m = /(\d{4})\/(\d{4})/.exec(String(season || ''));
    if (!m) return season;
    return (Number(m[1]) + 1) + '/' + (Number(m[2]) + 1);
  }

  return { evolvePack, nextSeasonLabel, qidOf, indexPack, debutMed };
})();
