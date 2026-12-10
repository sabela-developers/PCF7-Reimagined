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

  /* evolvePack(pack, runtimeSquad, userClubKey):
     Devuelve { pack, retired, summary } — el pack sintético de T+1:
     · tu club lleva TU plantilla real del final de temporada (con tus
       fichajes), evolucionada un año — los retirados se caen y se listan
     · los rivales envejecen desde su plantilla del pack original menos
       cualquier jugador que ahora es tuyo (invariante de unicidad)
     · las canteras envejecen también (debut_year intacto: el slice 2 las
       hará debutar)
     userClubKey: la clave del club en pack.clubs (club_qid) — el sel.team. */
  function evolvePack(pack, runtimeSquad, userClubKey) {
    const idx = indexPack(pack);
    const retired = [];
    const mine = new Set();

    /* 1. tu plantilla: runtime → pack, evolucionada */
    const mySquad = [];
    (runtimeSquad || []).forEach(rp => {
      const qid = qidOf(rp.id);
      const orig = (qid && idx.byQid[qid]) || idx.byName[rp.raw || rp.name] || null;
      if (qid) mine.add(qid);
      const shaped = toPackShape(rp, orig);
      const evolved = EV.evolvePlayer(shaped, rp.pos);
      if (!evolved) {
        retired.push({ name: rp.name, age: (rp.age || 30) + 1, pos: rp.pos, med: rp.med, mine: true });
        return;
      }
      mySquad.push(evolved);
    });

    /* 2. el pack evolucionado: copia profunda ligera club a club */
    const clubs = (pack.clubs || []).map(c => {
      const key = c.club_qid || c.club_wikipedia_title;
      if (key === userClubKey) {
        return { ...c, squad: mySquad, youth: evolveYouth(c.youth, mine) };
      }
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
      return { ...c, squad, youth: evolveYouth(c.youth, mine) };
    });

    return {
      pack: { ...pack, clubs },
      retired,
      summary: {
        squadSize: mySquad.length,
        retiredMine: retired.filter(r => r.mine).length,
        retiredAll: retired.length,
      },
    };
  }

  /* La cantera envejece un año; las perlas que ya son tuyas desaparecen
     de las listas (unicidad) y debut_year queda intacto — su reloj lo
     maneja el slice 2. */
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

  return { evolvePack, nextSeasonLabel, qidOf, indexPack };
})();
