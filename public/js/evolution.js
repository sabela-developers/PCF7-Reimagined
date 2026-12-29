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
     retira — el mundo lo pierde y la noticia lo llora.
     adj (slice 12): el ajuste entero del rendimiento de la temporada que
     acaba de cerrarse, ya computado en la cosecha (los cuantiles NO se
     recomputan aquí — el digest es un input, determinismo bit a bit).
     Entra en el dm que alimenta evolveParams (NO post-hoc): se suma al
     delta de la curva con las reglas cerradas del diseño — cap total
     anual [−4,+5], potencial_max techo duro, en CRECIMIENTO el total
     nunca baja de 0 (el estancamiento es el borde honesto) y en DECLIVE
     nunca sube de +1 (el veterano que aguanta). Sin adj todo es bit a
     bit como siempre: la curva pura ya cumple esas cotas por dentro. */
  function evolvePlayer(p, pos, adj) {
    const age = (p.age_in_season != null ? p.age_in_season : 30) + 1;
    if (age >= retirementAge(p, pos)) return null;
    const pcf = { ...(p.pcf || {}) };
    const qid = p.qid || p.name;
    const phase = pcf.career_phase || (age <= 23 ? 'CRECIMIENTO' : age <= 30 ? 'PRIME' : 'DECLIVE');
    const dmCurve = medStep(pcf, age, pos, qid);
    let dm = dmCurve;
    if (adj) {
      dm = clamp(dmCurve + adj, -4, 5);
      if (phase === 'CRECIMIENTO') dm = Math.max(dm, 0);
      if (phase === 'DECLIVE') dm = Math.min(dm, 1);
    }
    const pot = Math.round(pcf.potencial_max || Math.round(pcf.media || 65));
    let med = Math.round(pcf.media || 65) + dm;
    if (dm > 0) med = Math.min(med, pot);
    med = clamp(med, 40, 99);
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

  /* ==================================================================
     GRAMÁTICA DE NOMBRES DE JUGADOR (trasladada aquí en el slice 12 —
     antes vivía duplicada en packboot): es la verdad única del short y
     el display porque la composición la necesita para resolver las
     claves club|short del digest de rendimiento contra las plantillas
     del pack, y las oráculos en node evalúan solo evolution.js.
     packboot delega en estas mismas funciones — una sola gramática.
     Las reglas están documentadas en packboot (comentario del bloque
     de nombres) y validadas contra plantillas reales.
     ================================================================== */
  const PARTICLES = new Set(['de', 'del', 'van', 'von', 'da', 'dos', 'di', 'la', 'le', 'el', 'der', 'den', 'ten']);
  const COMMON_SURNAMES = new Set([
    'garcía', 'fernández', 'gonzález', 'rodríguez', 'lópez', 'martínez', 'sánchez', 'pérez',
    'gómez', 'jiménez', 'ruiz', 'hernández', 'díaz', 'moreno', 'muñoz', 'álvarez', 'romero',
    'alonso', 'gutiérrez', 'navarro', 'torres', 'domínguez', 'vázquez', 'serrano', 'ramos', 'gil',
    'silva', 'santos', 'oliveira', 'souza', 'rodrigues', 'ferreira', 'alves', 'pereira', 'lima',
    'gomes', 'costa', 'ribeiro', 'martins', 'carvalho', 'lopes', 'soares', 'fernandes', 'nunes',
    'mendes', 'barbosa', 'araújo', 'conceição', 'dias'
  ]);
  const GIVEN_LAST = new Set([
    'carlos', 'roberto', 'luís', 'luis', 'josé', 'jose', 'paulo', 'marcos', 'joão', 'joao',
    'tiago', 'pedro', 'miguel', 'andré', 'andre', 'rafael', 'antonio', 'manuel', 'francisco',
    'fernando', 'alberto', 'césar', 'cesar', 'daniel', 'david', 'ricardo', 'sergio', 'sérgio',
    'rui', 'jorge', 'eduardo', 'gabriel', 'lucas', 'mateus', 'matheus', 'vinícius', 'vinicius',
    'gustavo', 'felipe', 'filipe', 'igor', 'everton', 'leandro', 'renato', 'fábio', 'fabio',
    'flávio', 'flavio', 'cláudio', 'claudio', 'rogério', 'henrique', 'diego', 'alexandre', 'bruno'
  ]);

  function analyzeName(full) {
    const words = String(full || '').trim().split(/\s+/).filter(Boolean);
    let ci = words.length - 1;
    while (ci - 1 >= 0 && PARTICLES.has(words[ci - 1].toLowerCase())) ci--;
    return { words, ci, last: (words[words.length - 1] || '').toLowerCase() };
  }

  // "Júnior" forma parte del nombre reconocible: no debe quedarse solo.
  GIVEN_LAST.add('júnior');
  GIVEN_LAST.add('junior');

  const isCompound = a => a.words.length > 1 && GIVEN_LAST.has(a.last);
  const isCommonSurname = a => a.words.length === 2 && a.ci === 1 && COMMON_SURNAMES.has(a.last);

  function shortName(full) {
    const a = analyzeName(full);
    if (!a.words.length) return '?';
    if (a.words.length === 1) return a.words[0];
    if (isCompound(a) || isCommonSurname(a)) return a.words.join(' ');
    return a.words.slice(a.ci).join(' ');
  }

  function displayName(full) {
    return String(full || '').trim() || '?';
  }

  return {
    hash,
    retirementAge,
    medStep,
    evolvePlayer,
    shortName,
    displayName,
    analyzeName,
  };
})();

/* =========================================================================
   PARTE 1.5 — CONTRATOS DE AÑOS (slice 9, petición expresa del usuario
   2026-12-12). La gramática compartida de la duración y el veredicto del
   verano, usada por packboot (arranque y transición) y por league (fichajes,
   promociones y migración de legados). Diseño cerrado en
   docs/ENTRE-TEMPORADAS.md — slice 9. Determinista por identidad: la semilla
   es el qid del jugador o su nombre — la misma carrera firma siempre el
   mismo contrato y el mismo verano decide lo mismo.
   ========================================================================= */
PCF.evolution.contracts = (() => {
  const EV = PCF.evolution;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Duración de un contrato nuevo según el jugador — las bandas de la
     petición del usuario con dispersión de un año por hash dentro de cada
     una: veteranos cortos (1-2, la política real de los clubes con los
     treintañeros), estrellas largas (4-5), jóvenes con margen de techo
     protegidos (3-4), rotaciones 2-3. La edad manda sobre la estrella:
     ni el crack de 31 firma largo. seed: cadena de identidad (qid o
     nombre) con la sal que elija el llamador — el arranque y la renovación
     no comparten tirada. */
  function yearsFor(med, age, pot, seed) {
    const h = EV.hash(String(seed || 'x') + '|ctry');
    const m = Math.round(med || 65);
    if ((age || 25) >= 30) return 1 + (h % 2);                       // 1-2
    if (m >= 82) return 4 + (h % 2);                                 // 4-5
    if ((age || 99) <= 23 && Math.round(pot || m) >= m + 3) return 3 + (h % 2);  // 3-4
    return 2 + (h % 2);                                              // 2-3
  }

  /* Probabilidad de salida libre al expirar el contrato — honesta y
     acotada. El final de ciclo del veterano es la salida más común del
     fútbol real; el prescindible no recibe oferta; la estrella de la casa
     casi siempre renueva, pero el 2% irreducible es el crack que se va
     libre aunque el club se desviva (existe en la realidad: no es cero). */
  function exitPct(med, age, squadAvg) {
    const m = Math.round(med || 65);
    const avg = Math.round(squadAvg || m);
    let pct = 6;
    if ((age || 25) >= 33) pct += 34;
    else if ((age || 25) >= 30) pct += 16;
    if (m <= avg - 8) pct += 16;
    if (m >= avg + 6) pct -= 4;
    if ((age || 99) <= 24) pct -= 3;
    return clamp(pct, 2, 85);
  }

  /* El veredicto del verano para un contrato expirado: true = se marcha
     libre, false = renueva. Determinista por identidad+año — reproducible
     desde el harness con las mismas entradas. */
  function shouldExit(seed, targetYear, med, age, squadAvg) {
    const roll = EV.hash(String(seed || 'x') + '|ctrx|' + targetYear) % 100;
    return roll < exitPct(med, age, squadAvg);
  }

  /* Probabilidad de que el JUGADOR rechace una oferta de renovación que el
     club sí le ha hecho (slice 14). Los factores club-side del veredicto
     pasivo no aplican — aquí la oferta existe por definición — y queda solo
     la voluntad del futbolista: base del que quiere aire nuevo, peso del
     veterano que quiere elegir su final y descuento del joven atado al
     proyecto. Determinista por identidad+año: una respuesta por temporada,
     sin granja de re-tiradas. */
  function refusalPct(age) {
    let pct = 6;
    if ((age || 25) >= 33) pct += 12;
    else if ((age || 25) >= 30) pct += 6;
    if ((age || 99) <= 24) pct -= 3;
    return clamp(pct, 2, 30);
  }
  /* slice 15: el pct se modula por la reputación del club con el factor
     clamp(1+(med−rep)/25, 0.5, 2) — el crack en club pequeño se quiere ir,
     el corriente en club grande se quiere quedar. El resultado queda
     redondeado y capado en 60 exactamente como midió la oráculo. Sin
     factor (llamadas legadas y gramática pura del slice 14) el producto
     es bit a bit el pct base — refusalPct ya es entero y 30·1 < 60. */
  function rejectsRenewal(seed, targetYear, age, factor) {
    const roll = EV.hash(String(seed || 'x') + '|rnw-dec|' + targetYear) % 100;
    const f = typeof factor === 'number' && isFinite(factor) ? factor : 1;
    return roll < Math.min(60, Math.round(refusalPct(age) * f));
  }

  return { yearsFor, exitPct, shouldExit, refusalPct, rejectsRenewal };
})();

/* =========================================================================
   PARTE 1.9 — REPUTACIÓN DERIVADA (slice 15, diseño cerrado en
   docs/ENTRE-TEMPORADAS.md §6 tras la medición de mide-reputacion.mjs).

   CERO estado nuevo: la reputación del club del usuario NO se persiste —
   se deriva en el momento de consumirse de la plantilla viva + la memoria
   de career (history/palmares), que ya cruzan el save/load bit a bit. La
   de los clubes IA es strengthOfSquad de su plantilla del pack vivo: su
   plantilla ES su verdad completa porque no juegan partidos con intención;
   solo el usuario diverge de la suya por la gestión del míster (la
   fantasía del juego), así que solo él necesita memoria de resultados.

   La fórmula final medida (blend w=0.5, memoria larga halflife 2.5, bonus
   de títulos):  rep = 0.5·S + 0.5·(R_hist + bonusTitulos)
   · S: strengthOfSquad de la plantilla viva (misma escala [52,95]).
   · R_hist: media ponderada temporal de la FUERZA IMPLÍCITA de las
     posiciones de career.history — la inversa de la regresión medida del
     arranque real 2000/01 (posMedia 9.0 en fuerzaMedia 64.3, pendiente
     0.45 posiciones/punto; en Segunda el mérito se devalúa DELTA2=13).
   · bonusTitulos: misma ponderación sobre el palmarés — liga +2, copa
     nacional +1.5, europea +3, liga2 +1. El campeón real supera en
     reputación a la suma de sus fichas y el techo implícito de pos 1
     no lo expresa solo.
   Arranque T0 sin career: una sola temporada de memoria real gratis — la
   pos_prev (pp) del pack cuando existe; los ascendidos sin pp arrancan en
   su plantilla (la honestidad del recién llegado). Cuando el career tiene
   entradas propias la pp ya no se usa: la memoria es SOLO de lo que el
   usuario jugó. Carreras legadas sin career y arranque de fábrica:
   reputación = plantilla, degradación honesta documentada.
   ========================================================================= */
PCF.evolution.reputation = (() => {
  const EV = PCF.evolution;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* Parámetros clavados por la medición (no retocar sin volver a medir):
     w=0.5 — la memoria manda la mitad (K1: separación de 13.8 puntos entre
     mérito y fracaso con la misma plantilla; con w=0.3 apenas se siente);
     halflife 2.5 — la temporada pasada pesa 24%, las últimas tres el 56%,
     ni instantánea ni geológica; DELTA2=13 — la devaluación real de
     Segunda por la diferencia de medias entre divisiones. */
  const HALFLIFE = 2.5, W = 0.5, DELTA2 = 13;

  /* Fuerza implícita de una posición: qué fuerza tendría el equipo que
     rinde esa posición — la pieza central del modelo. En Primera pos 1
     rinde ~82.1 (techo implícito: el campeón sostenido no puede superarlo
     por posición — de ahí el bonus de títulos) y pos 20 ~39.9. */
  function impl(pos, div) {
    return 64.3 + (9 - pos) / 0.45 - (div === 2 ? DELTA2 : 0);
  }

  /* compute({ strength, career, pp, div }) → reputación derivada con su
     desglose para la visibilidad honesta:
       · strength — strengthOfSquad de la plantilla VIVA del usuario.
       · career — el objeto persistido { history, palmares } o null.
       · pp — pos_prev real del pack en el arranque (solo se consulta sin
         memoria propia); div — la división de esa primera temporada.
     Devuelve { rep, S, rhist, bonus, memory } — memory=false en el
     arranque T0 (rhist lleva entonces la implícita de la pp, o null si
     ni siquiera hay pp: rep = plantilla a pelo). */
  function compute(opts) {
    const S = typeof opts.strength === 'number' ? opts.strength : 60;
    const career = opts.career && typeof opts.career === 'object' ? opts.career : null;
    const history = (career && Array.isArray(career.history)) ? career.history : [];
    const palmares = (career && Array.isArray(career.palmares)) ? career.palmares : [];
    const lambda = Math.LN2 / HALFLIFE;
    const t = history.length;
    let acc = 0, accB = 0, wsum = 0;
    history.forEach((h, i) => {
      if (!h || typeof h.pos !== 'number') return;
      const w = Math.exp(-lambda * (t - 1 - i));
      acc += w * impl(h.pos, h.div);
      let bb = 0;
      palmares.forEach(palm => {
        if (!palm || palm.season !== h.season) return;
        if (palm.comp === 'ucl' || palm.comp === 'uefa') bb += 3;
        else if (palm.comp === 'liga') bb += 2;
        else if (palm.comp === 'liga2') bb += 1;
        else bb += 1.5;   // copa nacional y cualquier otro título documentado
      });
      accB += w * bb;
      wsum += w;
    });
    if (wsum > 0) {
      const rhist = acc / wsum;
      const bonus = accB / wsum;
      return { rep: W * S + (1 - W) * (rhist + bonus), S, rhist, bonus, memory: true };
    }
    /* T0: sin memoria propia todavía. La pp del pack es una sola temporada
       de memoria real — gratis, sin estado nuevo. */
    if (typeof opts.pp === 'number' && isFinite(opts.pp)) {
      const im = impl(opts.pp, opts.div || 1);
      return { rep: 0.5 * S + 0.5 * im, S, rhist: im, bonus: 0, memory: false };
    }
    return { rep: S, S, rhist: null, bonus: 0, memory: false };
  }

  /* Consumidor de fichajes: probabilidad de que el jugador acepte venir.
     pct = clamp(50 + 4·(repUsu − repOrigen) + 2·max(0, med − repOrigen), 3, 97)
     — la puja entre grandes es moneda al aire (el Figo de verdad lo hizo),
     el mercado de cracks se cierra al chico y se abre al proyecto coronado;
     el término de nivel es la inquietud del que se siente grande para su
     club. Probabilístico, nunca prohibición: el 3% irreducible es el
     fichaje imposible que aun así se da (existe en la realidad). */
  function signPct(repUsu, repOrigen, med) {
    const nivel = med > repOrigen ? 2 * (med - repOrigen) : 0;
    return clamp(50 + 4 * (repUsu - repOrigen) + nivel, 3, 97);
  }
  /* La tirada determinista por identidad+temporada — una respuesta por
     temporada y jugador, sin granja de re-tiradas (misma disciplina que
     |rnw-dec|). seasonYear es el año de inicio de la temporada en curso. */
  function signRoll(seed, seasonYear) {
    return EV.hash(String(seed || 'x') + '|sign-dec|' + seasonYear) % 100;
  }

  /* Consumidor de cesiones (slice 16): la voluntad del cedido, variante
     del consumidor de fichajes con la fuerza del club destino como
     entrada. NO se trasplanta la forma literal de signPct porque la
     cesión no es un fichaje: el jugador no cambia de club para siempre
     y su alternativa no es «seguir como estaba» sino «seguir sin jugar»
     — la oferta solo existe con share < 0.30 y la medición real certifica
     que el 93% de las cesiones intra-liga BAJA escalón y se aceptan: los
     minutos dominan cualquier cálculo de prestigio (Eto'o al Mallorca,
     David Silva al Celta). Base alta del que quiere jugar, modulada por
     la calidad del destino centrada en la Segunda media (50). La fuerza
     del club del usuario no entra: caer desde un grande pesa menos que
     no jugar nunca, y en el grande las opciones de abrirse paso son
     menores — las dos direcciones del argumento se cancelan (juicio de
     diseño documentado en ENTRE-TEMPORADAS §6, no medible: las cesiones
     rechazadas no dejan rastro en el dato). */
  function loanPct(repDest) {
    return clamp(88 + 1.5 * (repDest - 50), 5, 97);
  }
  /* La tirada determinista por identidad+temporada — una respuesta por
     jugador y temporada, sin granja de re-tiradas (la disciplina de
     |sign-dec|/|rnw-dec|). seasonYear es el año de inicio de la
     temporada que se cierra cuando la oferta comparece. */
  function loanRoll(seed, seasonYear) {
    return EV.hash(String(seed || 'x') + '|loan-dec|' + seasonYear) % 100;
  }

  /* Consumidor de renovaciones: factor sobre el refusalPct del slice 14.
     clamp(1 + (med − rep)/25, 0.5, 2) — el crack en club pequeño se quiere
     ir (×2 techo), el corriente en club grande se quiere quedar (×0.5). */
  function renewalFactor(med, rep) {
    return clamp(1 + (med - rep) / 25, 0.5, 2);
  }

  return { impl, compute, signPct, signRoll, loanPct, loanRoll, renewalFactor, HALFLIFE, DELTA2 };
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
     ('y…Q…'). Sin qid (sintéticos puros) se cruza por nombre.
     OJO al discriminador posicional (bug cazado en el inventario del
     slice 6): los ids sintéticos del derive son 'Q8682-p7' / 'Q8682-y3'
     — club qid + sufijo posicional — y la extracción ingenua leía el
     qid del CLUB como si fuera del jugador: al cruzar la segunda
     transición, toPackShape escribía ese qid falso en la forma de pack
     y la identidad del sintético se corrompía (con varios del mismo
     club, colisión total). Los posicionales terminan en '-pN'/'-yN';
     las formas con qid de jugador (pura, ft-Q…, yQ…) jamás llevan ese
     sufijo — el filtro es exacto. */
  const qidOf = id => {
    const s = String(id || '');
    if (/-[py]\d+$/.test(s)) return null;
    const m = /Q\d+/.exec(s);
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
    const shaped = {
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
    /* Contratos de años (slice 9): el año de fin y el salario congelado
       cruzan la transición en la forma de pack. El que viene sin ellos
       (nunca debería en una carrera viva; legados en primera transición)
       los recibe del veredicto del verano en continueSeason o de la
       migración — aquí solo se transporta lo que existe, nunca se inventa. */
    if (typeof rp.contractEnd === 'number' && isFinite(rp.contractEnd)) shaped.contractEnd = rp.contractEnd;
    if (typeof rp.wage === 'number' && isFinite(rp.wage) && rp.wage > 0) shaped.wage = rp.wage;
    /* La negativa de renovación (slice 14) también cruza: el verano la
       respeta aunque el veredicto pasivo hubiera renovado. */
    if (typeof rp.contractRefusal === 'number' && isFinite(rp.contractRefusal)) shaped.contractRefusal = rp.contractRefusal;
    return shaped;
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
     en CRECIMIENTO — la curva le espera. El marcador sintético (slice 5)
     sobrevive al salto: el debutante inventado sigue siendo auditable
     como tal durante toda su carrera en el mundo divergente. */
  function toProShape(y, shirt) {
    const pot = Math.round(y.potential || 65);
    const med = debutMed(y.potential, y.qid || y.name);
    return {
      name: y.name, qid: y.qid || null, shirt,
      position: y.position,
      nationality: y.nationality || null,
      birth_date: y.birth_date || null,
      age_in_season: y.age_in_season,
      syn: y.syn ? true : undefined,
      pcf: {
        media: med,
        potencial_max: Math.max(pot, med),
        career_phase: 'CRECIMIENTO',
        params: null,
      },
    };
  }

  /* ==================================================================
     MERCADO INTERIOR DE LA LIGA (slice 10) — los traspasos IA entre
     clubes. Diseño cerrado en docs/ENTRE-TEMPORADAS.md (slice 10) tras
     la medición de calibración en node: ritmo real 30-76 movimientos
     intra-liga por verano en los packs consecutivos; las variantes
     rechazadas y la salud del mundo medidas están documentadas ahí.
     Determinista total: semillas = identidad del jugador + año + claves
     de club — la misma carrera vive el mismo mercado y es reproducible
     bit a bit en node. Cero suma por construcción: redistribuye, no
     crea ni destruye.
     ================================================================== */

  /* transferMarket(clubs, year, userClubKey, protIds) — UN verano de
     mercado interior sobre los clubes reales del paso. Muta las
     plantillas in situ (los objetos son las copias frescas del paso) y
     devuelve la lista de movimientos realizados para las noticias.
     · clubs: array de clubes en forma de pack tras envejecer/retirar/
       debutar — se juzga con la plantilla tal cual queda el verano.
     · userClubKey: el club del usuario, en cuarentena (ni origen ni
       destino — su plantilla compuesta es irrelevante y un jugador
       traspasado HACIA ella se desvanecería en la conciliación).
     · protIds: qids/nombres protegidos del verano (los debutantes — un
       jugador no debuta y sale en el mismo verano). Los ≤21 tampoco se
       mueven: la vía real de esos movimientos es la cesión, que el juego
       no modela en v1. */
  /* La escala económica del club derivada de su plantilla viva (slice 11):
     la fórmula de export replicada — media de los 14 mejores ×2 −84,
     acotada [52, 95]. Exacta contra el registro world.json en el arranque
     (verificado club a club en la medición) y co-evolucionante con el mundo
     divergente: sin estado nuevo, sin contabilidad inventada. El mercado no
     toca dinero — lo inclina: el chico vende más (el precio le transforma)
     y el grande compra más (puede pagarlo). Diseño y medición en
     docs/ENTRE-TEMPORADAS.md, slice 11. */
  /* slice 15: la lectura admite también jugadores en forma de runtime
     (`.med` en vez de `.pcf.media`) — es la entrada de la reputación del
     club del usuario sobre su plantilla viva. Bit a bit idéntica en la
     forma de pack de siempre: el fallback solo se alcanza cuando falta
     pcf.media, que en el pack nunca falta. */
  function strengthOfSquad(squad) {
    const meds = (squad || []).map(p => Math.round((p.pcf || {}).media || p.med || 60)).sort((a, b) => b - a);
    if (!meds.length) return 52;
    const top = meds.slice(0, 14);
    const avg = top.reduce((a, b) => a + b, 0) / top.length;
    return Math.max(52, Math.min(95, Math.round(2.0 * avg - 84.0)));
  }

  function transferMarket(clubs, year, userClubKey, protIds) {
    const keyOf = c => c.club_qid || c.club_wikipedia_title;
    const medOf = p => Math.round((p.pcf || {}).media || 60);
    const idOf = p => p.qid || p.name;
    /* parámetros cerrados por medición (ver el slice 10 del documento) */
    const FLOOR = { POR: 1, DEF: 4, MED: 4, DEL: 2 };   // nunca vendes al último portero
    const TARGET = { POR: 3, DEF: 7, MED: 8, DEL: 4 };  // techo de compra = objetivo+2
    /* sesgo económico cerrado por medición (slice 11, brazo CV): la
       inquietud se modula por la escala del origen — de ×1.6 en el colista
       (s52, escucha ofertas: vender le transforma) a ×0.55 en el grande
       (s80, retiene a los suyos) — y la elección entre los tres destinos
       más necesitados se pondera por la escala del comprador (peso s−45:
       el grande gana la ruleta ~5 veces más que el colista, no siempre).
       Probabilístico, nunca una prohibición: la asequibilidad contable
       medida congelaría el mercado. */
    const fEco = s => Math.max(0.5, Math.min(1.7, 1.6 - (s - 52) * (1.05 / 28)));
    const pesoDst = s => Math.max(1, s - 45);
    const estado = new Map();
    clubs.forEach(c => {
      const key = keyOf(c);
      const cnt = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
      (c.squad || []).forEach(p => { cnt[p.position] = (cnt[p.position] || 0) + 1; });
      const avg = c.squad && c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
      estado.set(key, { c, avg, cnt, size: (c.squad || []).length, inn: 0, out: 0, s: strengthOfSquad(c.squad) });
    });
    /* los inquietos del verano: tirada determinista por identidad+año —
       16% el jugador corriente, 5% la estrella, modulada por la escala
       del club. Orden de casación determinista por hash. */
    const cand = [];
    clubs.forEach(c => {
      const key = keyOf(c);
      if (key === userClubKey) return;
      const st = estado.get(key);
      (c.squad || []).forEach(p => {
        if ((p.age_in_season || 30) <= 21) return;
        if (protIds && protIds.has(idOf(p))) return;
        const med = medOf(p);
        const h = EV.hash(idOf(p) + '|trf|' + year) % 100;
        if (h < (med >= 82 ? 5 : 16) * fEco(st ? st.s : 60)) cand.push({ p, from: key, med, ord: EV.hash(idOf(p) + '|tro|' + year) });
      });
    });
    cand.sort((a, b) => a.ord - b.ord);
    const moves = [];
    const idxClubs = clubs.filter(c => keyOf(c) !== userClubKey).map(c => keyOf(c));
    cand.forEach(cd => {
      const src = estado.get(cd.from);
      if (!src) return;
      if (src.out >= 3) return;
      if (src.size - 1 < 14) return;
      if ((src.cnt[cd.p.position] || 0) - 1 < (FLOOR[cd.p.position] || 0)) return;
      const esEstrella = cd.med >= 82;
      const encaja = d => {
        if (d.inn >= 3) return false;
        if ((d.cnt[cd.p.position] || 0) >= (TARGET[cd.p.position] || 99) + 2) return false;
        /* la estrella solo sube estricto — el Figo es el evento raro */
        if (esEstrella) return d.avg > src.avg;
        if (!(cd.med >= d.avg - 6 && cd.med <= d.avg + 8)) return false;
        /* el crack en prime no baja — quien está por encima de la media
           de la casa solo sale lateral o hacia arriba; el flujo hacia
           abajo es el de los descartes y los veteranos en declive */
        if (cd.med > src.avg + 2) return d.avg >= src.avg - 1;
        return true;
      };
      const destinos = idxClubs
        .filter(k => k !== cd.from)
        .map(k => estado.get(k))
        .filter(d => d && encaja(d))
        .sort((a, b) => ((a.cnt[cd.p.position] || 0) - (b.cnt[cd.p.position] || 0))
          || ((EV.hash(idOf(cd.p) + '|trd|' + year + '|' + keyOf(a.c)) % 1000) - (EV.hash(idOf(cd.p) + '|trd|' + year + '|' + keyOf(b.c)) % 1000)));
      if (!destinos.length) return;
      /* la necesidad manda: los tres más escasos de la demarcación que
         encajan en nivel — y entre ellos la ruleta determinista ponderada
         por la escala económica del destino (slice 11): el grande gana más
         a menudo porque puede pagarlo, el chico vende más porque el dinero
         le transforma. La misma semilla de siempre recorre los pesos —
         reproducible bit a bit; la preselección por necesidad conserva la
         corrección posicional medida en el slice 10. */
      const tres = destinos.slice(0, 3);
      let dst;
      {
        const pesos = tres.map(d => pesoDst(d.s));
        const suma = pesos.reduce((a, b) => a + b, 0);
        let r = (EV.hash(idOf(cd.p) + '|trp|' + year) % 1000) / 1000 * suma;
        dst = tres[tres.length - 1];
        for (let i = 0; i < tres.length; i++) {
          if (r < pesos[i]) { dst = tres[i]; break; }
          r -= pesos[i];
        }
      }
      src.c.squad = src.c.squad.filter(x => x !== cd.p);
      /* dorsal honesto: si el número está ocupado en el destino recibe
         el menor libre — nadie lleva un dorsal duplicado */
      const usados = new Set(dst.c.squad.map(x => x.shirt).filter(n => typeof n === 'number'));
      if (usados.has(cd.p.shirt)) {
        let libre = 1;
        while (usados.has(libre)) libre++;
        cd.p = { ...cd.p, shirt: libre };
      }
      dst.c.squad.push(cd.p);
      src.out++; dst.inn++;
      src.size--; dst.size++;
      src.cnt[cd.p.position]--; dst.cnt[cd.p.position]++;
      /* la escala se re-deriva en vivo tras cada movimiento del verano:
         comprar al crack te hace más grande en la misma ventana y venderlo
         te achica — la ruleta y la inquietud del resto del mercado lo
         sienten (determinista: la recomputación es pura de la plantilla). */
      dst.s = strengthOfSquad(dst.c.squad);
      src.s = strengthOfSquad(src.c.squad);
      moves.push({
        name: cd.p.name, qid: cd.p.qid || null, med: cd.med, age: cd.p.age_in_season, pos: cd.p.position,
        from: cd.from, to: keyOf(dst.c),
        fromName: src.c.club_name || cd.from, toName: dst.c.club_name || keyOf(dst.c),
      });
    });
    return moves;
  }

  /* ==================================================================
     CESIONES IA INTRA-LIGA (slice 13) — la vía de minutos de los ≤23.
     Diseño cerrado en docs/ENTRE-TEMPORADAS.md («Deuda de cesiones —
     MEDICIÓN EJECUTADA Y DISEÑO CERRADO») tras la medición completa:
     evidencia real de la SQLite (64.7% de los futbolistas con
     trayectoria fueron cedidos alguna vez; la cesión es el movimiento
     del jugador joven por definición), presión estructural de las
     semillas (un tercio de las perlas 2000/01 arranca en vacío
     estructural) y brazos del prototipo medidos en el bucle de
     composición (mide-cesiones.mjs, bloque D — brazo ganador con
     rotación candidata, techo posicional target+2 y margen de nivel 3:
     9.5/verano, en la banda intra-liga real madura 9-15).
     Los parámetros de abajo son EXACTAMENTE los del brazo ganador
     medido — no retocar sin volver a medir. Determinista total por
     identidad+año, como el mercado: la composición multi-temporada
     sigue siendo exacta bit a bit y el registro de cedidos NO viaja en
     ningún payload — se recomputa solo en cada recomposición (vive
     dentro del bucle de composición, hilo por ctx.loans).
     ================================================================== */

  /* Lectura estructural de la demarcación (la misma del instrumento de
     medición, bloque B/D): rank por media dentro de la posición contra
     los slots del sistema 4-4-2 y la profundidad de rotación ×1.5.
     titular — el que juega: no se cede nunca.
     rotación — el que rota: también se cede (la realidad lo hace con
       los jóvenes; brazo medido, sin él el volumen se estrangula).
     vacío — banquillo profundo: el caldo honesto de la cesión. */
  const SLOTS_CES = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
  const ROT_CES = 1.5;
  function bandaCes(p, grupo, medOf) {
    const orden = grupo.slice().sort((a, b) => medOf(b) - medOf(a));
    const rank = orden.indexOf(p) + 1;
    const slots = SLOTS_CES[p.position] || 2;
    if (rank <= slots) return 'titular';
    if (rank <= Math.ceil(slots * ROT_CES)) return 'rotación';
    return 'vacío';
  }

  /* Dorsal honesto al llegar a una plantilla (la regla del mercado):
     si el número está ocupado recibe el menor libre — nadie lleva un
     dorsal duplicado. Devuelve el jugador, copiado si hubo que reasignar. */
  function dorsalHonesto(p, squad) {
    const usados = new Set((squad || []).map(x => x.shirt).filter(n => typeof n === 'number'));
    if (typeof p.shirt === 'number' && p.shirt > 0 && !usados.has(p.shirt)) return p;
    let libre = 1;
    while (usados.has(libre)) libre++;
    return { ...p, shirt: libre };
  }

  /* loanPass(clubs, year, userClubKey, protIds) — UN verano de cesiones nuevas,
     último acto del paso (tras el mercado: la jerarquía real — el club
     primero vende al que no quiere y solo cede al que no cabe y no se
     vendió). Muta las plantillas in situ como transferMarket y devuelve
     los movimientos para el registro y las noticias.
     Parámetros cerrados del brazo ganador (medidos, no mover):
       · candidatos 18-23 en banda vacío O rotación de su demarcación;
         el titular nunca. Puerta hash 35% por identidad+año.
       · destino estrictamente más débil: media SIMPLE de plantilla <
         origen − 1 (el 93% real baja un escalón — la media simple del
         instrumento, NO strengthOfSquad).
       · hueco posicional destino: conteo de la demarcación < TARGET
         del mercado + 2 (la cesión es talento gratis un año: el destino
         acepta más allá de su planificación ideal).
       · encaje de nivel para JUGAR: med del cedido ≥ media destino − 3.
       · elección por hash entre los válidos — variedad sin azar.
       · topes 2 salientes y 2 entrantes por club y verano; los suelos
         posicionales del mercado protegen al propietario.
       · cuarentena total del club del usuario: ni origen ni destino —
         su plantilla compuesta es irrelevante tras la conciliación y la
         vía del usuario es la pieza 2 (territorio de pantallas). Los
         clubes sintéticos de ascensos quedan fuera estructuralmente:
         no existen dentro de la composición (viven en el payload).
       protIds es opcional y solo muerde en el verano de una conversión
       IA-IA: el convertido no puede salir re-cedido en la misma ventana
       en que el destino lo compra (slice 25). */
  function loanPass(clubs, year, userClubKey, protIds) {
    const keyOf = c => c.club_qid || c.club_wikipedia_title;
    const medOf = p => Math.round((p.pcf || {}).media || 60);
    const idOf = p => p.qid || p.name;
    const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
    const FLOOR = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
    const TARGET = { POR: 3, DEF: 7, MED: 8, DEL: 4 };
    const estado = new Map();
    clubs.forEach(c => {
      const cnt = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
      (c.squad || []).forEach(p => { cnt[p.position] = (cnt[p.position] || 0) + 1; });
      const avg = c.squad && c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
      estado.set(keyOf(c), { c, avg, cnt, inn: 0, out: 0 });
    });
    const cand = [];
    clubs.forEach(c => {
      const key = keyOf(c);
      if (key === userClubKey) return;                       // cuarentena del usuario como origen
      const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
      (c.squad || []).forEach(p => (grupos[p.position] || []).push(p));
      (c.squad || []).forEach(p => {
        const edad = ageOf(p);
        if (edad < 18 || edad > 23) return;
        if (protIds && protIds.has(idOf(p))) return;       // convertido este verano: el destino se lo queda en propiedad
        if (bandaCes(p, grupos[p.position] || [], medOf) === 'titular') return;   // el que juega no se cede
        const h = EV.hash(idOf(p) + '|ces|' + year) % 100;
        if (h < 35) cand.push({ p, from: key, med: medOf(p), ord: EV.hash(idOf(p) + '|ceo|' + year) });
      });
    });
    cand.sort((a, b) => a.ord - b.ord);
    const moves = [];
    const keys = clubs.map(c => keyOf(c)).filter(k => k !== userClubKey);   // cuarentena como destino
    cand.forEach(cd => {
      const src = estado.get(cd.from);
      if (!src || src.out >= 2) return;
      if ((src.cnt[cd.p.position] || 0) - 1 < (FLOOR[cd.p.position] || 0)) return;
      const destinos = keys
        .filter(k => k !== cd.from)
        .map(k => estado.get(k))
        .filter(d => d && d.inn < 2)
        .filter(d => d.avg < src.avg - 1)                        // escalón abajo estricto (93% real)
        .filter(d => (d.cnt[cd.p.position] || 0) < (TARGET[cd.p.position] || 99) + 2)
        .filter(d => cd.med >= d.avg - 3)                        // llega para jugar
        .sort((a, b) => (EV.hash(idOf(cd.p) + '|ced|' + year + '|' + keyOf(a.c)) % 1000) - (EV.hash(idOf(cd.p) + '|ced|' + year + '|' + keyOf(b.c)) % 1000));
      if (!destinos.length) return;
      const dst = destinos[0];
      src.c.squad = src.c.squad.filter(x => x !== cd.p);
      cd.p = dorsalHonesto(cd.p, dst.c.squad);
      dst.c.squad.push(cd.p);
      src.out++; dst.inn++;
      src.cnt[cd.p.position]--; dst.cnt[cd.p.position]++;
      moves.push({
        name: cd.p.name, qid: cd.p.qid || null, med: cd.med, age: ageOf(cd.p), pos: cd.p.position,
        from: cd.from, to: keyOf(dst.c),
        fromName: src.c.club_name || cd.from, toName: dst.c.club_name || keyOf(dst.c),
      });
    });
    return moves;
  }

  /* loanMarket(clubs, userKey, usuEntries, year, excluidos) — la BOLSA DE
     CESIONES HACIA EL USUARIO (slice 17, pieza hermana del préstamo — la
     gramática medida del brazo D del instrumento
     tools/visual/mide-cesiones-entrantes.mjs, cerrada en
     docs/ENTRE-TEMPORADAS.md §6). Canal propio de ofertas: la cuarentena
     del loanPass compuesto queda íntegra — esto no es la composición
     decidiendo por el usuario, es la pretemporada del mundo ofreciendo y
     el usuario aceptando o dejando morir.

     · clubs: los clubes REALES de la liga en forma de pack (los sintéticos
       de ascensos no existen en la composición — cuarentena espejo del
       slice 10/13: se filtran por club_wikipedia_title).
     · usuEntries: la plantilla del arranque del usuario en entradas
       normalizadas {pos, med} — el encaje se evalúa con la planificación
       del verano, congelada como el mercado de fichajes.
     · excluidos: Set de ids (qid o nombre) de los cedidos que el loanPass
       compuesto ya movió este verano — nada de doblecesión aunque el
       usuario sea más débil que el club destino.
     Devuelve hasta 2 ofertas con todo lo transportable para materializar
     sin recomputar en runtime — o [] cuando no hay nada honesto que
     ofrecer (el grande vive la otra dirección; veranos vacíos reales).

     Gramática cerrada (medida):
     · candidato: 18-23 años en banda vacío O rotación estructural de su
       demarcación (la lectura bandaCes del loanPass) en un club real con
       media simple de plantilla > media simple del usuario + 1 — el
       escalón abajo dominante del 93% real, espejo exacto del slice 13;
     · encaje para JUGAR: med del candidato ≥ media simple del usuario − 3;
     · hueco posicional: conteo de la demarcación en el usuario < TARGET
       del mercado + 2;
     · guarda de rotación real: el candidato entraría en titular/rotación
       de la demarcación del usuario por media — la condición de la cesión
       real (el propietario solo cede donde el chico juega). En el
       instrumento esta guarda era código muerto por un indexOf sobre
       objeto ausente; aquí se implementa correcta — solo puede restar
       ofertas absurdas, que era su propósito medido;
     · puerta hash individual 35% por identidad+año con semilla propia
       `|cesof|` (la disciplina del loanPass del mundo, sin colisión de
       espacios) y selección por hash `|ceso|` entre los válidos — la
       variedad sin azar: nunca el corte por potencial (rechazado con
       evidencia: las mismas dos perlas garantizadas cada verano serían
       cheat y ruido predecible);
     · máximo 2 ofertas por verano — el tope entrante del mundo: el
       usuario no recibe más cedidos que cualquier club IA de la
       composición. La saturación del chico es paridad medida, no cheat:
       los débiles IA reciben hasta 2 entrantes por construcción del
       loanPass y la bolsa se genera sobre el remanente post-loanPass. */
  function loanMarket(clubs, userKey, usuEntries, year, excluidos) {
    const keyOf = c => c.club_qid || c.club_wikipedia_title;
    const medOf = p => Math.round((p.pcf || {}).media || 60);
    const potOf = p => Math.round((p.pcf || {}).potencial_max || medOf(p));
    const idOf = p => p.qid || p.name;
    const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
    const TARGET = { POR: 3, DEF: 7, MED: 8, DEL: 4 };
    const excl = excluidos instanceof Set ? excluidos : new Set(excluidos || []);
    const usu = (usuEntries || []).filter(e => e && typeof e.med === 'number');
    if (!usu.length) return [];
    const usuAvg = usu.reduce((a, e) => a + e.med, 0) / usu.length;
    const cntUsu = {};
    usu.forEach(e => { cntUsu[e.pos] = (cntUsu[e.pos] || 0) + 1; });
    /* Rank hipotético del candidato en la demarcación del usuario: a
       cuántos supera por media (los empates quedan por delante — la
       lectura generosa del «entraría en la rotación»). */
    const rankEnUsuario = (med, pos) => {
      let mayores = 0;
      usu.forEach(e => { if (e.pos === pos && e.med > med) mayores++; });
      return mayores + 1;
    };
    let candidatos = [];
    (clubs || []).forEach(c => {
      if (!c.club_wikipedia_title) return;                 // sintético de ascensos: no existe en la composición
      const key = keyOf(c);
      if (key === userKey) return;                         // uno no se cede a sí mismo
      const orgAvg = c.squad && c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
      if (!(orgAvg > usuAvg + 1)) return;                  // escalón abajo estricto — el grande cede, no recibe
      const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
      (c.squad || []).forEach(p => (grupos[p.position] || []).push(p));
      (c.squad || []).forEach(p => {
        const edad = ageOf(p);
        if (edad < 18 || edad > 23) return;
        if (bandaCes(p, grupos[p.position] || [], medOf) === 'titular') return;   // el que juega no se ofrece
        const med = medOf(p);
        if (med < usuAvg - 3) return;                      // llega para jugar
        if ((cntUsu[p.position] || 0) >= (TARGET[p.position] || 99) + 2) return;  // hueco posicional
        const slots = SLOTS_CES[p.position] || 2;
        if (rankEnUsuario(med, p.position) > Math.ceil(slots * ROT_CES)) return;  // la condición real: tiene que jugar
        const id = idOf(p);
        if (excl.has(id)) return;                          // ya cedido por el loanPass compuesto: no hay doblecesión
        if (EV.hash(id + '|cesof|' + year) % 100 >= 35) return;   // la puerta del mundo
        candidatos.push({ p, club: c, key, med, ord: EV.hash(id + '|ceso|' + year) });
      });
    });
    candidatos.sort((a, b) => a.ord - b.ord);
    return candidatos.slice(0, 2).map(cd => ({
      qid: cd.p.qid || null,
      name: cd.p.name,
      pos: cd.p.position,
      med: cd.med,
      age: ageOf(cd.p),
      pot: potOf(cd.p),
      nat: cd.p.nationality || null,
      f: cd.p.f || null,
      from: cd.key,
      fromName: cd.club.club_name || cd.key,
      repOrigen: strengthOfSquad(cd.club.squad),
    }));
  }

  /* ==================================================================
     MERCADO DE INVIERNO (brazo C del diseño cerrado en
     docs/ENTRE-TEMPORADAS.md §6, medición W). Una ventana por temporada,
     función pura de la composición de arranque: mismo mundo → mismos
     movimientos, bit a bit. La gramática es la de transferMarket/loanPass
     trasplantada a enero: puertas hash por identidad+año, cuarentena total
     del usuario, dorsal honesto y suelos posicionales. Las llegadas
     externas se alimentan del digest internacional real cuando existe;
     sin digest la ventana degrada a intra-liga sin ruido ni huecos.
     Tipos devueltos:
       · xtransfer — llegada externa permanente: entra en la composición.
       · xloan     — llegada externa cedida hasta final de temporada: textura
                     viva; no cambia la colocación de verano.
       · transfer  — traspaso intra-liga permanente: muta la composición.
       · loan      — cesión intra-liga de invierno: sale y vuelve dentro de
                     la misma temporada; no muta la colocación de verano.
     El parámetro year es el AÑO DE INICIO de la temporada cuya ventana se
     juega (2000 para enero de la 2000/01). evolveStep, cuyo year rotula la
     temporada producida, la invoca con year−1 como primer acto del paso.
     ================================================================== */

  /* Digest internacional de la temporada pedida. ctx.intlByYear lleva la
     memoria por año de inicio ('2000' o 2000); ctx.intl vale para las
     oráculos de un solo paso cuando su season coincide o es informal. */
  function intlForWinter(ctx, year) {
    if (!ctx) return null;
    const y = Number(year);
    const by = ctx.intlByYear || null;
    let x = by ? (by[y] || by[String(y)] || null) : null;
    if (!x && ctx.intl) {
      const one = ctx.intl;
      const sy = parseInt((one && one.season) || '', 10);
      if (!sy || sy === y) x = one;
    }
    if (!x) return null;
    if (Array.isArray(x)) return { players: x };
    return Array.isArray(x.players) ? x : null;
  }

  function winterPass(clubs, year, userClubKey, ctx) {
    const keyOf = c => c.club_qid || c.club_wikipedia_title;
    const medOf = p => Math.round((p.pcf || {}).media || 60);
    const idOf = p => p.qid || p.name;
    const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
    if (!Array.isArray(clubs) || clubs.length < 2 || year == null) return [];
    const y0 = Number(year) || 0;
    const reales = clubs.filter(c => (c.squad || []).length);
    if (reales.length < 2) return [];

    const FLOOR = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
    const TARGET = { POR: 3, DEF: 7, MED: 8, DEL: 4 };
    const estado = new Map();
    reales.forEach(c => {
      const key = keyOf(c);
      const avg = c.squad.length ? c.squad.reduce((a, p) => a + medOf(p), 0) / c.squad.length : 60;
      estado.set(key, { c, avg, shadow: c.squad.slice(), inn: 0, out: 0 });
    });
    const keys = reales.map(c => keyOf(c)).filter(k => k !== userClubKey);
    if (keys.length < 2) return [];
    const keySet = new Set(keys);
    const worldSeed = keys.slice().sort().join('|') + '|' + ((ctx && ctx.competition) || '');

    /* Volumen escalado por era — bandas pre-registradas de la medición.
       La cifra exacta dentro de la banda es hash de liga+año: estable sin
       convertirse en un tope plano. Inglaterra corre un punto más alta. */
    let lo, hi;
    if (y0 <= 2004) { lo = 3; hi = 8; }
    else if (y0 <= 2014) { lo = 8; hi = 16; }
    else { lo = 12; hi = 24; }
    const compTag = String((ctx && ctx.competition) || '');
    const countryTag = String((ctx && ctx.country) || '').toLowerCase();
    if (compTag.indexOf('ENG') === 0 || countryTag.includes('inglaterra') || countryTag.includes('england')) { lo += 1; hi += 1; }
    let target = lo + (EV.hash(worldSeed + '|wvol|' + y0) % (hi - lo + 1));
    target = Math.min(target, keys.length * 2);

    /* Composición medida: externas el grueso, cesiones alrededor de la
       mitad. Las cuotas son objetivos de mezcla, no camisa de fuerza: si
       una especie no tiene candidatos honestos, la ventana se rellena con
       la otra corriente antes que inventar movimientos imposibles. */
    const loanTarget = Math.max(1, Math.round(target * (0.47 + (EV.hash(worldSeed + '|wlo|' + y0) % 9) / 100)));
    const extShare = y0 <= 2004 ? 0.68 : y0 <= 2014 ? 0.62 : 0.56;
    let extTarget = Math.round(target * extShare);
    extTarget = Math.max(1, Math.min(target - 1, extTarget));
    let intraTarget = target - extTarget;
    let intraLoanTarget = 0;
    if (intraTarget > 0 && loanTarget > 0) {
      intraLoanTarget = Math.round(loanTarget * intraTarget / target);
      if (loanTarget > 1) intraLoanTarget = Math.max(1, intraLoanTarget);
      intraLoanTarget = Math.min(intraTarget, intraLoanTarget);
    }
    let extLoanTarget = Math.max(0, Math.min(extTarget, loanTarget - intraLoanTarget));
    let extTransferTarget = extTarget - extLoanTarget;
    let intraTransferTarget = intraTarget - intraLoanTarget;

    const intl = intlForWinter(ctx, y0);
    const worldQids = new Set();
    reales.forEach(c => {
      (c.squad || []).forEach(p => { if (p.qid) worldQids.add(p.qid); });
      (c.youth || []).forEach(p => { if (p.qid) worldQids.add(p.qid); });
    });
    ((ctx && ctx.bannedIds) || []).forEach(q => worldQids.add(q));
    /* Monotonía sin estado persistido: ctx.winterSeen es el registro
       DERIVABLE de externos que ya pisaron la liga en pasos anteriores de
       esta misma composición (como ctx.loans para las cesiones de verano).
       El cedido externo vuelve fuera en verano, pero no puede reentrar —
       entra una sola vez, como un debutante. */
    ((ctx && ctx.winterSeen) || []).forEach(q => worldQids.add(q));
    if (!intl || !(intl.players || []).length) {
      /* Control negativo honesto: sin digest no hay llegada externa; la
         ventana sigue siendo intra-liga y de cesiones, nunca inventa un
         futbolista extranjero. */
      intraTarget += extTarget;
      intraTransferTarget += extTransferTarget;
      intraLoanTarget += extLoanTarget;
      extTarget = extTransferTarget = extLoanTarget = 0;
    }

    const used = new Set();
    const moves = [];
    const countPos = (st, pos) => st.shadow.reduce((a, p) => a + (p.position === pos ? 1 : 0), 0);
    const strongKeys = (() => {
      const orden = keys.map(k => estado.get(k)).sort((a, b) => b.avg - a.avg);
      return new Set(orden.slice(0, Math.max(1, Math.ceil(orden.length * 0.6))).map(st => keyOf(st.c)));
    })();
    const quitaSombra = (st, p) => {
      const ix = st.shadow.indexOf(p);
      if (ix >= 0) st.shadow.splice(ix, 1);
    };
    const meteSombra = (st, p) => { st.shadow.push(p); };

    /* Elección de destino con vacante posicional, sesgo a club fuerte y
       ruleta determinista ponderada por fuerza — la gramática del verano
       traducida a una ventana corta. extraFilter recibe el estado destino. */
    function chooseDestination(p, fromKey, salt, extraFilter, preferStrong) {
      const id = idOf(p);
      const base = keys
        .filter(k => k !== fromKey)
        .map(k => estado.get(k))
        .filter(st => st && keySet.has(keyOf(st.c)))
        .filter(st => st.inn < 2)
        .filter(st => countPos(st, p.position) < (TARGET[p.position] || 99) + 2)
        .filter(st => !extraFilter || extraFilter(st));
      if (!base.length) return null;
      const fuertes = preferStrong ? base.filter(st => strongKeys.has(keyOf(st.c))) : [];
      const pool = (preferStrong && fuertes.length) ? fuertes : base;
      pool.sort((a, b) => (countPos(a, p.position) - countPos(b, p.position))
        || ((EV.hash(id + salt + y0 + '|' + keyOf(a.c)) % 1000) - (EV.hash(id + salt + y0 + '|' + keyOf(b.c)) % 1000)));
      const tres = pool.slice(0, 3);
      const pesos = tres.map(st => Math.max(1, strengthOfSquad(st.c.squad) - 45));
      const suma = pesos.reduce((a, b) => a + b, 0);
      let r = (EV.hash(id + salt + 'p|' + y0) % 1000) / 1000 * suma;
      for (let i = 0; i < tres.length; i++) {
        if (r < pesos[i]) return tres[i];
        r -= pesos[i];
      }
      return tres[tres.length - 1];
    }

    /* Llegada externa real. La media/edad/posición son las del digest; el
       potencial sigue la guarda modesta de la casa para un profesional sin
       curva documentada (+4 solo hasta los 21, como toPackShape): el chico
       no nace muerto y el veterano no recibe futuro inventado. */
    function externalShape(x) {
      const med = clamp(Math.round(x.med || 66), 40, 99);
      const age = x.age == null ? 25 : x.age;
      return {
        name: x.n, qid: x.q || null, shirt: 0, position: x.pos,
        nationality: x.nat || null, birth_date: null, age_in_season: age,
        pcf: {
          media: med,
          potencial_max: Math.max(med, med + (age <= 21 ? 4 : 0)),
          career_phase: age <= 23 ? 'CRECIMIENTO' : age <= 30 ? 'PRIME' : 'DECLIVE',
          params: null,
        },
      };
    }

    const intlCand = ((intl && intl.players) || [])
      .filter(x => x && x.q && x.n && x.pos)
      .filter(x => x.comp !== ((ctx && ctx.competition) || ''))
      .filter(x => !worldQids.has(x.q))
      .map(x => ({ x, id: x.q, med: Math.round(x.med || 66), age: x.age == null ? 25 : x.age, ord: EV.hash(x.q + '|wxo|' + y0) }))
      .sort((a, b) => a.ord - b.ord);

    function addExternal(kind, count) {
      let made = 0;
      if (!count) return 0;
      for (const cd of intlCand) {
        if (made >= count) break;
        if (used.has(cd.id) || worldQids.has(cd.id)) continue;
        if (kind === 'loan') {
          if (cd.age > 25) continue;
          if (cd.med > 87 && (EV.hash(cd.id + '|wxlg|' + y0) % 100) >= 8) continue;  // la cesión del crack generacional es rareza, no norma
        }
        const shape = externalShape(cd.x);
        const dst = chooseDestination(shape, null, '|wxd|', null, true);
        if (!dst) continue;
        used.add(cd.id);
        dst.inn++;
        const loan = kind === 'loan';
        let placed = shape;
        if (!loan) {
          placed = dorsalHonesto(shape, dst.shadow);
          dst.c.squad.push(placed);             // permanente: sí cambia la colocación de verano
          meteSombra(dst, placed);
        } else {
          meteSombra(dst, shape);               // cedido: ocupa la ventana, vuelve fuera en verano
        }
        moves.push({
          type: loan ? 'xloan' : 'xtransfer', loan,
          name: cd.x.n, short: EV.shortName(cd.x.n), qid: cd.x.q || null,
          med: cd.med, age: cd.age, pos: cd.x.pos,
          from: cd.x.club || '', fromKey: null, to: keyOf(dst.c),
          fromName: cd.x.club || '', toName: dst.c.club_name || keyOf(dst.c),
        });
        made++;
      }
      return made;
    }

    /* Candidatos intra-liga frescos sobre la sombra de la ventana: el que
       ya se movió en enero no se mueve dos veces y las llegadas ocupan su
       vacante aunque sean cedidas. */
    /* ctx.loanInBanned (slice 17): los cedidos que el usuario tuvo en su
       club esta temporada eran intocables en enero — la cesión es
       innegociable hasta junio y el mundo no puede inventarse su venta. */
    const loanInBanned = (ctx && ctx.loanInBanned) || null;
    function candidatesIntra(permanent) {
      const cand = [];
      keys.forEach(key => {
        const st = estado.get(key);
        const grupos = { POR: [], DEF: [], MED: [], DEL: [] };
        st.shadow.forEach(p => (grupos[p.position] || []).push(p));
        st.shadow.forEach(p => {
          const id = idOf(p);
          if (!id || used.has(id)) return;
          if (loanInBanned && loanInBanned.has(id)) return;
          const edad = ageOf(p);
          if (permanent) {
            if (edad <= 21) return;                       // la vía del joven es la cesión
            if (bandaCes(p, grupos[p.position] || [], medOf) === 'titular') return;
            const h = EV.hash(id + '|wtr|' + y0) % 100;
            if (h < 45) cand.push({ p, from: key, med: medOf(p), ord: EV.hash(id + '|wto|' + y0) });
          } else {
            if (edad < 18 || edad > 23) return;
            if (bandaCes(p, grupos[p.position] || [], medOf) === 'titular') return;
            const h = EV.hash(id + '|ces|' + y0) % 100;   // misma puerta de la cesión de verano
            if (h < 35) cand.push({ p, from: key, med: medOf(p), ord: EV.hash(id + '|ceo|' + y0) });
          }
        });
      });
      return cand.sort((a, b) => a.ord - b.ord);
    }

    function addIntraTransfers(count) {
      let made = 0;
      if (!count) return 0;
      const cand = candidatesIntra(true);
      for (const cd of cand) {
        if (made >= count) break;
        const id = idOf(cd.p);
        if (used.has(id)) continue;
        const src = estado.get(cd.from);
        if (!src || src.out >= 2) continue;
        if (src.shadow.length - 1 < 14) continue;
        if (countPos(src, cd.p.position) - 1 < (FLOOR[cd.p.position] || 0)) continue;
        const dst = chooseDestination(cd.p, cd.from, '|wtd|', d => {
          if (d.inn >= 2) return false;
          if (!(cd.med >= d.avg - 6 && cd.med <= d.avg + 8)) return false;
          if (cd.med > src.avg + 2) return d.avg >= src.avg - 1;
          return true;
        }, true);
        if (!dst) continue;
        used.add(id);
        src.out++; dst.inn++;
        quitaSombra(src, cd.p);
        src.c.squad = src.c.squad.filter(x => x !== cd.p);
        const placed = dorsalHonesto(cd.p, dst.shadow);
        dst.c.squad.push(placed);
        meteSombra(dst, placed);
        moves.push({
          type: 'transfer', loan: false,
          name: cd.p.name, short: EV.shortName(cd.p.name), qid: cd.p.qid || null,
          med: cd.med, age: ageOf(cd.p), pos: cd.p.position,
          from: cd.from, to: keyOf(dst.c),
          fromName: src.c.club_name || cd.from, toName: dst.c.club_name || keyOf(dst.c),
        });
        made++;
      }
      return made;
    }

    function addIntraLoans(count) {
      let made = 0;
      if (!count) return 0;
      const cand = candidatesIntra(false);
      for (const cd of cand) {
        if (made >= count) break;
        const id = idOf(cd.p);
        if (used.has(id)) continue;
        const src = estado.get(cd.from);
        if (!src || src.out >= 2) continue;
        if (countPos(src, cd.p.position) - 1 < (FLOOR[cd.p.position] || 0)) continue;
        const dst = chooseDestination(cd.p, cd.from, '|wld|', d =>
          d.avg < src.avg - 1 && cd.med >= d.avg - 3, false);
        if (!dst) continue;
        used.add(id);
        src.out++; dst.inn++;
        quitaSombra(src, cd.p);
        const placed = dorsalHonesto(cd.p, dst.shadow);
        meteSombra(dst, placed);                 // solo sombra: en verano vuelve al propietario
        moves.push({
          type: 'loan', loan: true,
          name: cd.p.name, short: EV.shortName(cd.p.name), qid: cd.p.qid || null,
          med: cd.med, age: ageOf(cd.p), pos: cd.p.position,
          from: cd.from, to: keyOf(dst.c),
          fromName: src.c.club_name || cd.from, toName: dst.c.club_name || keyOf(dst.c),
        });
        made++;
      }
      return made;
    }

    /* Orden de la ventana: las llegadas externas se anuncian primero (son
       el grueso y ocupan vacantes), después el mercado interior vende y al
       final la cesión recoge a los jóvenes sin minutos — la jerarquía del
       verano en pequeño. Los rellenos solo cubren especies sin candidatos
       honestos; nunca superan la cifra hash de la liga. */
    let hechas = 0;
    hechas += addExternal('loan', extLoanTarget);
    hechas += addExternal('transfer', extTransferTarget);
    hechas += addIntraTransfers(intraTransferTarget);
    hechas += addIntraLoans(intraLoanTarget);
    let falta = target - hechas;
    /* Relleno con memoria de la mezcla: si lo que faltó fue una cesión,
       la ventana intenta primero otra cesión (externa o intra); si lo que
       faltó fue fondo intra-liga, intenta el interior antes de inflar las
       externas. Solo cuando esa vía se seca cubre el volumen con la otra. */
    const cubre = (especie, cuantas) => {
      let n = 0;
      if (especie === 'loan') n = addExternal('loan', cuantas) || 0;
      if (especie === 'loan' && n < cuantas) n += addIntraLoans(cuantas - n);
      if (especie === 'transfer') n = addIntraTransfers(cuantas) || 0;
      if (especie === 'transfer' && n < cuantas) n += addExternal('transfer', cuantas - n);
      return n;
    };
    while (falta > 0) {
      const loansNow = moves.filter(m => m.loan).length;
      const extNow = moves.filter(m => m.type === 'xtransfer' || m.type === 'xloan').length;
      const especie = loansNow < loanTarget ? 'loan' : (extNow < extTarget ? 'transfer' : (loansNow / Math.max(1, moves.length) < 0.5 ? 'loan' : 'transfer'));
      const n = cubre(especie, falta);
      if (!n) {
        const otra = cubre(especie === 'loan' ? 'transfer' : 'loan', falta);
        if (!otra) break;
        hechas += otra; falta -= otra;
      } else {
        hechas += n; falta -= n;
      }
    }

    return moves.map((m, i) => ({ ...m, wid: 'w' + y0 + '-' + i }));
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
       conciliación final la reemplaza entera con la real del jugador.
     · ctx (slice 5): { pool, taken, mineNames } — el contexto de la
       regeneración de cantera y la unicidad sin qid. mineNames lleva los
       nombres normalizados (minúsculas) de la plantilla y el filial del
       usuario: los jugadores SIN qid cuyo nombre está ahí son tuyos y
       salen del mundo (la regla de oro completada — los reales van por
       qid; el filtro por nombre solo muerde en sintéticos, que no tienen
       qid por construcción, así que no hay falsos positivos). Sin ctx el
       paso es el de los slices 1-3 (retrocompatible con los harnesses
       que lo ejercitan por evolvePack, que siempre lo construye).
     · ctx.digests (slice 12): memoria de rendimiento por año de paso —
       { año: { 'clubqid|short': ajuste } } con el ajuste entero YA
       computado en la cosecha de cada transición (los cuantiles no se
       recomputan nunca aquí: el digest es input, determinismo bit a
       bit). El paso de año Y consume digests[Y]: la modulación muerde
       en el envejecimiento, ANTES del mercado, cuando el jugador aún
       está en el club de la temporada jugada. La resolución reproduce
       la gramática shortName del motor sobre los nombres raw del pack —
       exacta porque los shorts de la liga viva se derivan con la misma
       gramática; las claves que no reconcilian (traspasados al usuario
       a mitad de temporada, legados) se caen honestas: sin señal, sin
       ajuste. Sin digest para el año: curva pura, exactamente el
       comportamiento de siempre.
     · ctx.loans (slice 13; con destino desde el slice 25): Map vivo del
       registro de cedidos — id (qid||name) → { owner, to }. Lo crea
       evolvePack vacío al abrir la
       composición y el paso lo muta en sitio: las devoluciones lo
       vacían tras la modulación (antes del mercado) y las cesiones
       nuevas lo rellenan como último acto. Es derivable, nunca
       persistido: la recomposición lo reconstruye idéntico. Sin la
       clave el paso usa un registro local (instrumentos de un paso) y
       lo devuelve en el resultado para quien quiera hilarlo a mano.
       ctx.loanFn === null apaga las cesiones nuevas; una función las
       sustituye — gancho de medición coherente con ctx.marketFn. */
  function evolveStep(pack, year, userClubKey, mine, ctx) {
    const retired = [];
    const debuts = [];
    const mineNames = (ctx && ctx.mineNames) || null;
    const digestYear = (ctx && ctx.digests && year != null) ? (ctx.digests[year] || ctx.digests[String(year)] || null) : null;
    const esMio = (p) => {
      if (p.qid) return mine.has(p.qid);
      return !!(mineNames && mineNames.has(String(p.name || '').toLowerCase()));
    };
    /* PRIMER ACTO del paso: la ventana de enero de la temporada que se
       acaba de jugar. El year del paso rotula la temporada producida, así
       que la ventana consume year−1. Se aplica sobre copias superficiales
       (plantillas clonadas) antes de envejecer: el traspasado de invierno
       envejece ya en el club donde cerró la temporada y el cedido de
       invierno queda en el propietario — sale y vuelve dentro de la misma
       temporada. La copia protege la pureza: el pack input jamás se muta. */
    const baseClubs = (pack.clubs || []).map(c => ({ ...c, squad: (c.squad || []).slice(), youth: (c.youth || []).slice() }));
    const winterCtx = { ...(ctx || {}) };
    if (!winterCtx.competition && pack.competition) winterCtx.competition = pack.competition;
    if (!winterCtx.country && pack.country) winterCtx.country = pack.country;
    if (mine) winterCtx.bannedIds = mine;
    /* El veto del cedido entrante (slice 17) solo muerde en la ventana de
       la temporada que el usuario jugó con él — el paso que produce el
       año objetivo de la composición. La copia superficial de ctx lo
       hereda en todos los pasos: fuera del año exacto se borra, porque en
       las temporadas intermedias el jugador era libre de verdad. */
    if (ctx && ctx.loanInBanned && year != null && year === ctx.loanInBannedYear) {
      winterCtx.loanInBanned = ctx.loanInBanned;
    } else {
      delete winterCtx.loanInBanned;
    }
    const winterSeen = (ctx && ctx.winterSeen) || new Set();
    winterCtx.winterSeen = winterSeen;
    const winterMoves = (year == null || (ctx && ctx.winterFn === null)) ? []
      : (ctx && typeof ctx.winterFn === 'function')
        ? ctx.winterFn(baseClubs, year - 1, userClubKey, winterCtx)
        : winterPass(baseClubs, year - 1, userClubKey, winterCtx);
    (winterMoves || []).forEach(m => {
      if ((m.type === 'xtransfer' || m.type === 'xloan') && m.qid) winterSeen.add(m.qid);
      /* La llegada externa permanente pasa a formar parte del mundo: su
         nombre entra en la unicidad compartida de la regeneración para
         que una hornada sintética no lo reencarne sin qid años después. */
      if (m.type === 'xtransfer' && ctx && ctx.taken && m.name) ctx.taken.add(String(m.name).toLowerCase());
    });
    /* Digest fusionado del movido intra-liga: la temporada jugada deja dos
       claves club|short. La modulación suma ambas y acota al ±2 de la casa
       — una media temporada buena y otra mala se compensan, dos buenas no
       inflan por encima del tope. El cedido de invierno también fusiona:
       envejece en el propietario pero su rendimiento se repartió entre los
       dos clubes. */
    const winterClubKeys = new Map();
    (winterMoves || []).forEach(m => {
      const id = m.qid || m.name;
      if (!id) return;
      const lista = [];
      if ((m.type === 'transfer' || m.type === 'loan') && m.from) lista.push(m.from);
      if (m.to) lista.push(m.to);
      winterClubKeys.set(id, [...new Set(lista)]);
    });
    const clubs = baseClubs.map(c => {
      const key = c.club_qid || c.club_wikipedia_title;
      const squad = [];
      (c.squad || []).forEach(p => {
        if (esMio(p)) return;                              // ahora es tuyo: unicidad
        let adj = 0;
        if (digestYear) {
          const short = EV.shortName(p.name);
          const extra = winterClubKeys.get(p.qid || p.name);
          if (extra && extra.length) {
            const claves = new Set([key].concat(extra));
            claves.forEach(k => { adj += (digestYear[k + '|' + short] || 0); });
          } else {
            adj = digestYear[key + '|' + short] || 0;
          }
          /* Clave de identidad (slice 17): el cedido del usuario vuelve al
             mundo con el horneado de su temporada cedida — la señal rica
             que la escalera del usuario cosechó con sus minutos reales,
             inyectada por packboot en el digest del año como `qid|<qid>`
             (o `nm|<nombre>` para los sin qid). La suma acota al ±2 de la
             casa tras combinar con la lectura de club — no hay doble
             conteo: el cedido no jugó en ningún club IA esa temporada y
             no tiene clave club|short de su año. Y la clave no depende del
             club: si el mercado compuesto lo movió, el horneado le llega
             igual — esté donde esté, su temporada cedida cuenta. */
          const idKey = p.qid ? ('qid|' + p.qid) : ('nm|' + String(p.name || '').toLowerCase());
          adj = clamp(adj + (digestYear[idKey] || 0), -2, 2);
        }
        /* ctx.noAging (F-20): jugador congelado — sin edad+1, sin curva
           y sin retirada posible. */
        const evolved = (ctx && ctx.noAging) ? p : EV.evolvePlayer(p, p.position, adj);
        if (!evolved) {
          retired.push({ name: p.name, age: (p.age_in_season || 30) + 1, pos: p.position, med: Math.round((p.pcf || {}).media || 0), mine: false, club: key });
          return;
        }
        squad.push(evolved);
      });
      const youth = evolveYouth(c.youth, mine, mineNames);
      /* La cantera se repone en todos los clubes — también en el del
         usuario: el filial es la vía de cantera del juego y sin hornadas
         nuevas se secaría en T+3 igual que la de los rivales. */
      const repone = (quedan) => {
        if (!ctx || !ctx.pool) return quedan;
        const mediaRef = squad.length
          ? squad.reduce((a, p) => a + Math.round((p.pcf || {}).media || 60), 0) / squad.length
          : 60;
        return quedan.concat(regenYouth(key, year, mediaRef, quedan.length, ctx.pool, ctx.taken));
      };
      if (key === userClubKey) return { ...c, squad, youth: repone(youth) };
      /* Debuts (slice 2 reales, slice 5 también sintéticos — la misma
         maquinaria): los juveniles del rival cuyo año de debut ya llegó
         se incorporan a la plantilla profesional. Los que son tuyos
         (filial o plantilla) no debutan aquí: existen una sola vez. */
      const quedan = [];
      const usados = new Set(squad.map(p => p.shirt).filter(n => typeof n === 'number'));
      let dorsal = 26; // numeración alta, como los debutantes reales
      const subePro = (y, precoz) => {
        while (usados.has(dorsal)) dorsal++;
        const pro = toProShape(y, dorsal);
        usados.add(dorsal);
        squad.push(pro);
        debuts.push({ name: y.name, qid: y.qid || null, pos: y.position, age: y.age_in_season, pot: y.potential || 0, clubKey: key, clubName: c.club_name || '', early: precoz || undefined });
      };
      youth.forEach(y => {
        if (y.debut_year != null && year != null && y.debut_year <= year) subePro(y);
        else quedan.push(y);
      });
      /* Suelo de plantilla (salud del mundo): el mercado ya prohíbe al
         vendedor bajar de 14, pero las retiradas en racha sobre una
         plantilla vieja pueden cruzar el suelo sin remedio de mercado.
         La textura honesta del club en crisis es adelantar a sus
         canteranos — el chaval más maduro de la hornada salta su
         debut_year cuando no queda otra. Solo clubes IA: la plantilla
         del usuario es su responsabilidad viva, no del compuesto. */
      if (squad.length < 14) {
        quedan.sort((a, b) => (a.debut_year || 99) - (b.debut_year || 99)
          || (b.age_in_season || 0) - (a.age_in_season || 0));
        while (squad.length < 14 && quedan.length) subePro(quedan.shift(), true);
        /* y si la cantera también está vacía, el fondo real del mundo:
           el club saca juveniles de su hornada sintética del año antes
           de tiempo — la misma gramática de regen, anticipada */
        let intentos = 0;
        while (squad.length < 14 && intentos++ < 8 && ctx && ctx.pool) {
          const mediaRef = squad.length
            ? squad.reduce((a, p) => a + Math.round((p.pcf || {}).media || 60), 0) / squad.length
            : 60;
          const hornada = regenYouth(key, year, mediaRef, 0, ctx.pool, ctx.taken)
            .sort((a, b) => (b.age_in_season || 0) - (a.age_in_season || 0));
          if (!hornada.length) break;
          hornada.forEach(y => { if (squad.length < 14) subePro(y, true); });
        }
      }
      return { ...c, squad, youth: repone(quedan) };
    });
    /* Devoluciones de cedidos (slice 13) — el orden cerrado del paso:
       envejecer con modulación → retirar → debutar → DEVOLUCIONES →
       mercado interior → cesiones nuevas. La devolución DESPUÉS de la
       modulación es la pieza delicada: el digest se resuelve por clave
       club|short cuando el jugador aún está en el club donde jugó la
       temporada (arriba, en el envejecimiento) — el cedido modula en el
       destino y vuelve al propietario en el punto exacto del verano en
       que la conversión y el mercado deciden su futuro. El registro vive
       en ctx.loans (hilo de la composición — derivable, nunca persistido:
       como todo es determinista bit a bit, las cesiones de cada paso se
       recomputan solas en cada recomposición). Duración UNA temporada:
       lo cedido en el paso anterior vuelve en este. */
    const loans = (ctx && ctx.loans) || new Map();
    const returnedLoans = [];
    if (loans.size) {
      const porKey = {};
      clubs.forEach(c => { porKey[c.club_qid || c.club_wikipedia_title] = c; });
      clubs.forEach(c => {
        const key = c.club_qid || c.club_wikipedia_title;
        let tocado = false;
        const quedan = [];
        (c.squad || []).forEach(p => {
          const id = p.qid || p.name;
          const reg = loans.get(id);
          if (!reg) { quedan.push(p); return; }
          returnedLoans.push({ id, owner: reg.owner, to: reg.to || null });
          if (reg.owner === key) { loans.delete(id); quedan.push(p); return; }  // ya en casa (defensivo): entrada limpia
          const owner = porKey[reg.owner];
          if (owner) owner.squad.push(dorsalHonesto(p, owner.squad));
          /* si el propietario no existiera (imposible en la composición —
             los clubes semilla son eternos) el jugador se cae con la
             entrada: honesto, no inventado. */
          loans.delete(id);
          tocado = true;
        });
        if (tocado) c.squad = quedan;
      });
      /* Entradas huérfanas: el cedido que el usuario fichó a mitad de
         temporada ya no está en ninguna plantilla del mundo (la unicidad
         lo sacó en el envejecimiento de arriba) — el registro lo olvida
         sin ruido: es del usuario ahora, como cualquier fichaje. */
      loans.forEach((reg, id) => { loans.delete(id); });
    }
    /* El mercado interior del verano (slice 10): penúltimo acto del paso
       — los traspasos se juzgan con las plantillas tal cual quedan tras
       envejecer, retirar, debutar y recibir de vuelta a los cedidos. Los
       debutantes del propio verano están protegidos (nadie debuta y sale
       en el mismo verano) y el club del usuario queda en cuarentena.
       Determinista y cero suma: la composición multi-temporada sigue
       siendo exacta — iterar el paso n veces reproduce el mismo mercado
       bit a bit. */
    const clubsOut = clubs;
    /* Conversiones de las cesiones IA-IA (slice 25): el destino se queda
       en propiedad al chico que cuajó, en el verano exacto del fin del
       préstamo. Es el primer acto del mercado de verano —antes del
       traspaso ordinario— y forma parte del mercado interior de serie:
       los ganchos de medición que apagan o sustituyen ese mercado lo
       apagan/sustituyen completo. La puerta es jugador+destino+año de
       la cesión, determinista y derivable: nada viaja al payload. */
    const conversionMoves = [];
    const convertedIds = new Set();
    const defaultMarket = !(ctx && (ctx.marketFn === null || typeof ctx.marketFn === 'function'));
    if (defaultMarket && year != null && returnedLoans.length) {
      const porKey = {};
      clubsOut.forEach(c => { porKey[c.club_qid || c.club_wikipedia_title] = c; });
      const FLOORC = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
      const TARGETC = { POR: 3, DEF: 7, MED: 8, DEL: 4 };
      returnedLoans.forEach(r => {
        if (!r.to || r.to === r.owner) return;
        if (EV.hash(r.id + '|cnvia|' + r.to + '|' + (year - 1)) % 100 >= 12) return;
        const src = porKey[r.owner];
        const dst = porKey[r.to];
        if (!src || !dst) return;
        const ix = (src.squad || []).findIndex(p => (p.qid || p.name) === r.id);
        if (ix < 0) return;   // la unicidad del usuario manda: no hay conversión fuera del mundo
        const p = src.squad[ix];
        const cntSrc = (src.squad || []).filter(x => x.position === p.position).length;
        const cntDst = (dst.squad || []).filter(x => x.position === p.position).length;
        if (cntSrc - 1 < (FLOORC[p.position] || 0)) return;
        if (cntDst >= (TARGETC[p.position] || 99) + 2) return;
        src.squad = src.squad.filter((_, j) => j !== ix);
        const placed = dorsalHonesto(p, dst.squad || []);
        dst.squad.push(placed);
        convertedIds.add(r.id);
        conversionMoves.push({
          name: p.name, qid: p.qid || null, med: Math.round((p.pcf || {}).media || 60), age: p.age_in_season, pos: p.position,
          from: r.owner, to: r.to,
          fromName: src.club_name || r.owner, toName: dst.club_name || r.to,
          conversion: 1,
        });
      });
    }
    const protIds = new Set(debuts.map(d => d.qid || d.name));
    convertedIds.forEach(id => protIds.add(id));
    /* Gancho de medición (instrumentación de la línea, sin efecto en el
       juego): ctx.marketFn === null apaga el mercado del paso y una
       función lo sustituye — los instrumentos de tools/visual/ miden
       variantes del mercado interior sobre la evolución viva sin tocar
       el motor. Sin la clave (siempre en el juego) corre el de serie. */
    const marketMoves = (ctx && ctx.marketFn === null) ? []
      : (ctx && typeof ctx.marketFn === 'function')
        ? ctx.marketFn(clubsOut, year, userClubKey, protIds)
        : transferMarket(clubsOut, year, userClubKey, protIds);
    const moves = defaultMarket ? conversionMoves.concat(marketMoves) : marketMoves;
    /* Las cesiones nuevas del verano (slice 13): ÚLTIMO acto del paso —
       el mercado se queda primero con los vendibles y la cesión recoge
       al que no cabe y no se vendió, la jerarquía real. Los movimientos
       alimentan el registro de la composición con su propietario: en el
       paso siguiente vuelven tras la modulación, aquí mismo arriba.
       Gancho de medición coherente con la casa: ctx.loanFn === null
       apaga las cesiones y una función las sustituye — los instrumentos
       miden sin tocar el motor. */
    const loanMoves = (ctx && ctx.loanFn === null) ? []
      : (ctx && typeof ctx.loanFn === 'function')
        ? ctx.loanFn(clubsOut, year, userClubKey, convertedIds)
        : loanPass(clubsOut, year, userClubKey, convertedIds);
    loanMoves.forEach(m => loans.set(m.qid || m.name, { owner: m.from, to: m.to }));
    return { pack: { ...pack, clubs: clubsOut }, retired, debuts, winterMoves, moves, loanMoves, loans };
  }

  /* ==================================================================
     REGENERACIÓN DE CANTERA (slice 5) — la deuda viva del tronco.
     El pipeline de debutantes reales se agota en T+3 de la semilla: sin
     relevo el mundo moría de viejo (medido: 438 profesionales en T+4 →
     270 en T+10, plantillas mínimas de 8). La regeneración es orgánica:
     hornadas de juveniles sintéticos de 14-17 años con su debut_year ya
     asignado (al cumplir 18-19), que debutan por la misma maquinaria
     que los reales — la transición real→sintético es gradual, no un
     acantilado. El diseño completo está en docs/ENTRE-TEMPORADAS.md §6.
     ================================================================== */

  /* Hornada anual de un club: flujo fijo de 1-2 juveniles por verano
     mientras la cantera no llegue a la tapa de stock (7). El control por
     flujo — y no por stock objetivo — lo decidió la medición en node
     (2026-12-11): el control por stock oscilaba en rachas (años sin
     debuts seguidos de avalanchas de 33) porque la hornada tardaba años
     en madurar, mientras que el flujo fijo estabiliza el mundo a largo
     plazo: T+15 mide 22,5 profesionales por club, medias sanas y ~26
     debuts anuales de liga — el ritmo real de la semilla era ~19. Los
     nombres se recombinan del pool real de la semilla con unicidad
     contra todo el mundo vivo (el `taken` compartido de la composición
     entera). Determinista por club+año+índice: el mismo mundo genera la
     misma hornada. OJO: el desplazamiento para el apellido es `>>> 8`
     (sin signo) — con `>>` el índice podía salir negativo (bug ya
     cazado una vez en genSyntheticSquad). */
  function regenYouth(key, year, mediaRef, stock, pool, taken) {
    const need = stock < 7 ? 1 + (EV.hash(key + '|ycnt|' + year) % 2) : 0;
    const out = [];
    if (!need || !pool.first.length || !pool.last.length) return out;
    for (let i = 0; i < need; i++) {
      const h = EV.hash(key + '|yrg|' + year + '|' + i);
      let name = '';
      for (let salt = 0; salt < 20 && !name; salt++) {
        const hn = EV.hash(key + '|ynm|' + year + '|' + i + '|' + salt);
        const cand = pool.first[hn % pool.first.length] + ' ' + pool.last[(hn >>> 8) % pool.last.length];
        if (!taken.has(cand.toLowerCase())) name = cand;
      }
      if (!name) name = pool.first[(h + i) % pool.first.length] + ' ' + pool.last[(h + i * 7) % pool.last.length] + 'zo';
      taken.add(name.toLowerCase());
      const age = 14 + (h % 4);                                  // 14-17
      /* debut al cumplir 18-19: un juvenil de 17 puede saltar ya el verano
         siguiente; uno de 14 madura cuatro o cinco años — la mezcla con los
         reales es gradual desde el primer verano. */
      const debutIn = Math.max(1, (18 - age) + ((h >>> 4) % 2));
      /* potencial anclado a la media de la casa con dispersión; ~1 de cada
         12 es perla (84-91) — el mundo sigue produciendo estrellas propias
         cuando los galácticos reales se retiran. El desfase medio queda en
         +1 sobre la media de la casa (medido: el potencial de los
         debutantes reales de la semilla supera la media de la liga — por
         eso debutan); sin ese sesgo la calidad del mundo entraba en
         espiral degenerativa a la baja en una década. El suelo 52 es el
         fondo honesto de un juvenil que acabará debutando: el debutMed
         recorta a banda 50-70 de todas formas. */
      const pearl = (h % 12) === 0;
      const base = Math.round(mediaRef) - 5 + ((h >>> 3) % 13);  // media-5 .. media+7
      const pot = pearl ? 84 + ((h >>> 5) % 8) : clamp(base, 52, 88);
      const pos = ['POR', 'DEF', 'DEF', 'DEF', 'MED', 'MED', 'MED', 'MED', 'DEL', 'DEL'][(h >>> 2) % 10];
      const nat = ((h >>> 6) % 5 === 4 && pool.resto.length) ? pool.resto[(h >>> 6) % pool.resto.length] : pool.topNat;
      out.push({
        name, qid: null, position: pos,
        nationality: nat, birth_date: null,
        age_in_season: age,
        debut_year: year + debutIn,
        potential: pot,
        potential_source: 'syn',
        syn: true,
      });
    }
    return out;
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
  function evolvePack(pack, runtimeSquad, userClubKey, targetYear, youthPlus, steps, opts) {
    const idx = indexPack(pack);
    const n = Math.max(1, steps || 1);
    const mine = new Set();
    (youthPlus || []).forEach(y => { const q = qidOf(y.id); if (q) mine.add(q); });
    (runtimeSquad || []).forEach(rp => { const q = qidOf(rp.id); if (q) mine.add(q); });

    /* El contexto de la regeneración (slice 5): pool de nombres de la
       semilla, unicidad contra todo el mundo vivo y los nombres del
       usuario para la unicidad sin qid. El `taken` se siembra con los
       nombres reales de la semilla (namePoolOf ya los recoge todos) más
       la plantilla y el filial del usuario más los extraTaken que pasa
       continueSeason (las plantillas sintéticas de ascensos — las dos
       factorías de nombres inventados no pueden colisionar). */
    const mineNames = new Set();
    (youthPlus || []).forEach(y => { if (y && y.name) mineNames.add(String(y.name).toLowerCase()); });
    (runtimeSquad || []).forEach(rp => mineNames.add(String(rp.raw || rp.name || '').toLowerCase()));
    const pool = namePoolOf(pack);
    const taken = new Set(pool.realNames);
    mineNames.forEach(nm => taken.add(nm));
    ((opts && opts.extraTaken) || []).forEach(nm => taken.add(String(nm || '').toLowerCase()));
    const ctx = { pool, taken, mineNames };
    /* Slice 12 — memoria de rendimiento: opts.digests es { año: entradas }
       con el ajuste entero ya cosechado en cada transición; el paso k usa
       el digest del año que le corresponde (se lee dentro de evolveStep).
       opts.userAdj lleva los ajustes de la señal rica del usuario por id
       de runtime: la conciliación los aplica una sola vez al final y el
       efecto queda horneado en la media — sin memoria nueva, como el
       entrenamiento del slice 8. Carreras legadas sin digest: curva pura
       bit a bit, exactamente el comportamiento de siempre. */
    if (opts && opts.digests) ctx.digests = opts.digests;
    /* F-20 — opción «envejecimiento de los jugadores»: apagada, el paso
       anual NO toca a nadie (evolveStep salta evolvePlayer entero: ni
       edad+1, ni curva de media, ni retiradas — el mundo queda
       congelado como lo dejó la temporada cerrada). */
    if (opts && opts.noAging) ctx.noAging = true;
    /* Slice 17 — veto invernal del cedido entrante: los jugadores que el
       usuario tuvo cedidos en la temporada que se cierra eran INTOCABLES
       en la ventana de enero de esa temporada (la cesión es innegociable
       hasta junio). En el mundo compuesto nunca salieron del propietario
       — la cesión al usuario es canal fuera del mundo — y sin el veto la
       ventana de enero simulada podría venderlos o recederlos: un
       movimiento imposible en la realidad de la partida. El veto solo
       muerde en el paso que produce targetYear (la ventana de la
       temporada jugada): en pasos intermedios de una recomposición el
       jugador era libre de verdad. */
    if (opts && opts.loanInBanned && opts.loanInBanned.length) {
      ctx.loanInBanned = new Set(opts.loanInBanned);
      ctx.loanInBannedYear = targetYear;
    }
    /* Mercado de invierno — el digest internacional entra como input,
       como los digests de rendimiento: opts.intlByYear = { año: digest }
       (packboot lo descarga fuera; evolution.js jamás hace fetch). */
    if (opts && opts.intlByYear) ctx.intlByYear = opts.intlByYear;
    if (opts && opts.intl) ctx.intl = opts.intl;
    if (opts && Object.prototype.hasOwnProperty.call(opts, 'winterFn')) ctx.winterFn = opts.winterFn;
    const userAdj = (opts && opts.userAdj) || null;
    /* Slice 13 — el registro de cedidos es DERIVABLE, no memoria: arranca
       vacío en cada composición y se rellena solo, idéntico, paso a paso
       (todo es determinista bit a bit). Vive aquí, en el hilo de la
       composición — NADA de estado nuevo en el payload para las cesiones
       IA. La recomposición de n pasos reproduce las cesiones de cada
       verano exactamente, como reproduce el mercado. */
    ctx.loans = new Map();
    /* Registro derivable de externos de invierno ya entrados en la
       composición (slice invierno): se reconstruye solo en cada
       recomposición, como ctx.loans. No viaja al payload. */
    ctx.winterSeen = new Set();

    /* 1. la composición del mundo: n pasos anuales sobre la semilla. El año
       de cada paso se cuenta hacia atrás desde el objetivo: el paso k
       produce el mundo de la temporada que arranca en (targetYear - n + k),
       así los debuts muerden en su verano exacto y envejecen como
       profesionales los veranos siguientes. */
    let world = pack;
    let lastRetired = [];
    let lastDebuts = [];
    let lastMoves = [];
    let lastLoans = [];
    let lastWinter = [];
    for (let k = 1; k <= n; k++) {
      const year = targetYear - n + k;
      const step = evolveStep(world, year, userClubKey, mine, ctx);
      world = step.pack;
      lastRetired = step.retired;
      lastDebuts = step.debuts;
      lastMoves = step.moves || [];
      lastLoans = step.loanMoves || [];
      lastWinter = step.winterMoves || [];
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
      /* ctx.noAging (F-20): la plantilla del usuario también se congela
         — esta conciliación no pasa por evolveStep. */
      const evolved = (ctx && ctx.noAging) ? shaped : EV.evolvePlayer(shaped, rp.pos, userAdj ? (userAdj[rp.id] || 0) : 0);
      if (!evolved) {
        retired.push({ name: rp.name, age: (rp.age || 30) + 1, pos: rp.pos, med: rp.med, mine: true, qid: qidOf(rp.id) || null, raw: rp.raw || null });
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
      moves: lastMoves,
      loans: lastLoans,
      winter: lastWinter,
      winterSeen: [...ctx.winterSeen],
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
     de las listas (unicidad — los reales por qid, los sintéticos por
     nombre: no tienen qid por construcción) y debut_year queda intacto —
     el reloj del debut lo lee evolveStep al repartir cantera y
     profesionales. Salida honesta del filial (slice 5): quien cumple 23
     años sin haber subido abandona la cantera — la formación no es un
     museo. El corte a los 23 no amputa ningún debut real de la semilla
     (el debut real más tardío medido es a los 22) y en los rivales
     apenas muerde porque su debut_year siempre llega antes. */
  function evolveYouth(youth, mine, mineNames) {
    return (youth || [])
      .filter(y => {
        if (y.qid) return !mine.has(y.qid);
        return !(mineNames && mineNames.has(String(y.name || '').toLowerCase()));
      })
      .map(y => ({ ...y, age_in_season: y.age_in_season != null ? y.age_in_season + 1 : y.age_in_season }))
      .filter(y => y.age_in_season == null || y.age_in_season < 23);
  }

  /* La etiqueta de la temporada siguiente: '2000/2001' → '2001/2002',
     '1999/2000' → '2000/2001'. */
  function nextSeasonLabel(season) {
    const m = /(\d{4})\/(\d{4})/.exec(String(season || ''));
    if (!m) return season;
    return (Number(m[1]) + 1) + '/' + (Number(m[2]) + 1);
  }

  /* ==================================================================
     COMPOSICIÓN DE LA LIGA — memoria y rotación (slice 3, segunda mitad)
     El diseño completo está en docs/ENTRE-TEMPORADAS.md §6: la verdad
     divergente de qué clubes están en cada división NO se puede
     recomputar (depende de los resultados del jugador), así que viaja
     en el payload como memoria incremental.
     ================================================================== */

  /* Composición inicial de una carrera: Primera es la del registro
     semilla y la cola de Segunda arranca ordenada por mérito abstracto
     (fuerza descendente; el empate lo rompe el orden del pack). Las
     carreras legadas sin comp arrancan igual — su liga ERA la semilla. */
  function initComposition(entry, pack) {
    const segunda = (pack.segunda || [])
      .map((s, i) => ({ id: s.id, strength: s.strength || 45, i }))
      .sort((a, b) => (b.strength - a.strength) || (a.i - b.i))
      .map(s => s.id);
    return {
      primera: (entry.teams || []).map(t => t.id),
      segunda,
      div: 1,
      syn: {},
    };
  }

  /* ==================================================================
     SIMULACIÓN DE LA DIVISIÓN NO OBSERVADA (slice 18 — el yo-yo
     estructural, diseño cerrado en docs/ENTRE-TEMPORADAS.md §6 tras la
     medición de mide-yoyo.mjs). La división que el usuario no juega se
     simula con el propio modelo de partido del motor — la gramática
     EXACTA de simMatch para rivales: ruido ±2 uniforme por equipo y
     partido, lambda ratio³ con ventaja de campo 1.1/0.92 acotada
     [0.15, 4], Poisson. Esa es la honestidad de la abstracción: la
     división no observada no tiene ni más ni menos ruido del que la
     simulación jugada produce en la observada. El azar es un stream
     mulberry32 sembrado por el hash de la casa — determinista como
     todo el tronco: la misma carrera produce la misma tabla siempre.
     ================================================================== */

  /* stream mulberry32 — el azar determinista de la casa: misma semilla,
     misma secuencia, en cualquier plataforma (aritmética ieee754). */
  function rngStream(seedStr) {
    let a = EV.hash(seedStr) >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function poissonRng(lambda, rng) {
    const L = Math.exp(-lambda);
    let k = 0, p = 1;
    do { k++; p *= rng(); } while (p > L);
    return k - 1;
  }

  /* simDivisionTable(ids, strOf, seedStr) — una temporada completa de la
     división abstracta. ids se ordenan antes del round-robin (el
     emparejamiento es estable e independiente del orden de llegada);
     strOf es id -> fuerza; la tabla se ordena como standings(): puntos,
     diferencia de goles, goles a favor, clave alfabética del id.
     Devuelve los ids ordenados por la tabla final (1º primero). */
  function simDivisionTable(ids, strOf, seedStr) {
    const orden = ids.slice().sort();
    const n = orden.length;
    if (n < 2) return orden;
    const rng = rngStream(seedStr);
    const pts = {}, gf = {}, gc = {};
    orden.forEach(id => { pts[id] = 0; gf[id] = 0; gc[id] = 0; });
    /* round-robin doble vuelta por el método del círculo — el orden de
       las rondas no importa estadísticamente, la estructura sí (cada
       pareja, casa y fuera); la alternancia de casa reproduce la del
       instrumento de medición. */
    const equipos = orden.slice();
    /* división impar: el fantasma de descanso del método del círculo —
       quien empareja con él no juega la ronda (las divisiones de la casa
       son pares — 20/16 — pero la función es general). */
    const BYE = '·bye·';
    if (equipos.length % 2) equipos.push(BYE);
    const m = equipos.length;
    for (let vuelta = 0; vuelta < 2; vuelta++) {
      for (let r = 0; r < m - 1; r++) {
        for (let i = 0; i < m / 2; i++) {
          const a = equipos[i], b = equipos[m - 1 - i];
          if (a === BYE || b === BYE) continue;
          const localPrimera = (r % 2 === 0) ? (i % 2 === 0) : (i % 2 === 1);
          const par = localPrimera ? [a, b] : [b, a];
          const h = vuelta === 0 ? par[0] : par[1];
          const aw = vuelta === 0 ? par[1] : par[0];
          /* el partido exacto del motor para rivales: ruido ±2 por
             equipo, ratio al cubo, ventaja de campo, Poisson acotado */
          const sh = (strOf(h) || 50) + (rng() * 4 - 2);
          const sa = (strOf(aw) || 50) + (rng() * 4 - 2);
          const rr = sh / sa;
          const lh = clamp(1.3 * Math.pow(rr, 3) * 1.1, 0.15, 4);
          const la = clamp(1.2 * Math.pow(1 / rr, 3) * 0.92, 0.15, 4);
          const hg = poissonRng(lh, rng);
          const ag = poissonRng(la, rng);
          gf[h] += hg; gc[h] += ag; gf[aw] += ag; gc[aw] += hg;
          if (hg > ag) pts[h] += 3; else if (hg < ag) pts[aw] += 3; else { pts[h]++; pts[aw]++; }
        }
        equipos.splice(1, 0, equipos.pop());
      }
    }
    return orden.slice().sort((x, y) =>
      (pts[y] - pts[x]) || ((gf[y] - gc[y]) - (gf[x] - gc[x])) || (gf[y] - gf[x]) || String(x).localeCompare(String(y)));
  }

  /* rotateComposition(comp, tableOrder, userTeam, strengthOf, opts) — la
     rotación del verano, determinista dada la tabla final:
     · comp: { primera, segunda, div, syn } de la temporada que se cierra.
     · tableOrder: ids ordenados por la clasificación final (1º primero)
       de la división que jugó el usuario — la tabla REAL jugada.
     · strengthOf: id -> fuerza VIVA (la plantilla compuesta donde existe,
       la estática como red), para la simulación de la otra división.
     · opts.seed (slice 18): semilla de la simulación — packboot pasa
       `country|tier|season` de la temporada que se cierra y aquí se
       completa con la división simulada. Sin ella se deriva de la
       propia composición (determinista igualmente — red de los
       instrumentos de un paso).
     Devuelve la composición nueva y el informe del movimiento:
     { primera, segunda, div, closed, down, up, userRelegated,
       userPromoted, sim } — down/up son los ids que bajan de la élite /
     suben a ella; sim lleva la tabla simulada de la división no
     observada para la verificación independiente (null en liga
     cerrada). Liga cerrada (sin bolsa real de Segunda): no rota nada.
     La dirección de la división JUGADA no se toca: la tabla real del
     usuario sigue mandando en su lado, innegociable. */
  function rotateComposition(comp, tableOrder, userTeam, strengthOf, opts) {
    const out = {
      primera: comp.primera.slice(), segunda: comp.segunda.slice(), div: comp.div || 1,
      closed: false, down: [], up: [], userRelegated: false, userPromoted: false, sim: null,
    };
    if (!comp.segunda.length) { out.closed = true; return out; }
    const take = (arr, ids) => arr.filter(id => !ids.includes(id));
    const seedBase = (opts && opts.seed) || ('comp|' + comp.primera.join(',') + '|' + comp.segunda.join(','));
    if (out.div === 1) {
      const inPrimera = new Set(comp.primera);
      const table = (tableOrder || []).filter(id => inPrimera.has(id));
      const down = table.slice(-3);
      /* Los ascendidos de Segunda son los tres primeros de la tabla
         SIMULADA de la división no observada (slice 18) — la cabeza de
         cola FIFO del diseño original moría aquí: el recién descendido
         no podía volver en años, el artefacto espejo del yo-yo. */
      const tablaSeg = simDivisionTable(comp.segunda, strengthOf, seedBase + '|divsim|S');
      const up = tablaSeg.slice(0, 3);
      if (!down.length || !up.length) { out.closed = true; return out; }
      out.sim = { division: 'segunda', table: tablaSeg };
      out.primera = take(comp.primera, down).concat(up);
      out.segunda = take(comp.segunda, up).concat(down);
      out.down = down; out.up = up;
      out.userRelegated = down.includes(userTeam);
      out.div = out.userRelegated ? 2 : 1;
    } else {
      /* El usuario juega Segunda: su tabla ES la Segunda real. Los
         ascendidos son los tres primeros de verdad. Los descendidos de
         Primera son los tres últimos de la tabla SIMULADA de la división
         no observada (slice 18) — el yo-yo estructural de la fuerza
         estática muere aquí: los establecidos también caen, como en la
         realidad medida. */
      const inSegunda = new Set(comp.segunda);
      const table = (tableOrder || []).filter(id => inSegunda.has(id));
      const up = table.slice(0, 3);
      const tablaPri = simDivisionTable(comp.primera, strengthOf, seedBase + '|divsim|P');
      const down = tablaPri.slice(-3);
      if (!up.length || !down.length) { out.closed = true; return out; }
      out.sim = { division: 'primera', table: tablaPri };
      out.primera = take(comp.primera, down).concat(up);
      out.segunda = take(comp.segunda, up).concat(down);
      out.down = down; out.up = up;
      out.userPromoted = up.includes(userTeam);
      out.div = out.userPromoted ? 1 : 2;
    }
    return out;
  }

  /* ==================================================================
     PLANTILLAS SINTÉTICAS — lo único inventado del mundo, explícito.
     Los clubes de Segunda no tienen plantillas reales en los datos
     (no existen packs de Segunda), así que cuando uno entra en la liga
     del usuario se genera la suya: jugadores sin qid ni hechos, con
     nombres recombinados del pool real de la semilla y medias en banda
     alrededor de la fuerza del club. Determinista por club: la misma
     carrera genera la misma plantilla.
     ================================================================== */

  /* Pool de textura lingüística de la semilla: nombres de pila y
     apellidos reales de la liga (solo fichas de dos o más palabras —
     los monónimos no aportan apellido), más la distribución de
     nacionalidades para el acento de las ligas cosmopolitas. */
  function namePoolOf(pack) {
    const first = [], last = [], nats = {}, realNames = new Set();
    (pack.clubs || []).forEach(c => {
      (c.squad || []).forEach(p => {
        const w = String(p.name || '').trim().split(/\s+/).filter(Boolean);
        if (w.length >= 2) {
          first.push(w[0]);
          last.push(w[w.length - 1]);
        }
        realNames.add(String(p.name || '').toLowerCase());
        const nat = p.nationality;
        if (nat && String(nat).length === 3) nats[nat] = (nats[nat] || 0) + 1;
      });
      (c.youth || []).forEach(y => {
        const w = String(y.name || '').trim().split(/\s+/).filter(Boolean);
        if (w.length >= 2) { first.push(w[0]); last.push(w[w.length - 1]); }
        realNames.add(String(y.name || '').toLowerCase());
      });
    });
    /* Nacionalidades: la mayoritaria de la liga domina con mucho (las
       segundas divisiones son de cantera local), con un pequeño acento
       foráneo — el 80% más común y el resto según la distribución real. */
    const ranking = Object.entries(nats).sort((a, b) => b[1] - a[1]);
    const topNat = ranking.length ? ranking[0][0] : 'ESP';
    const resto = ranking.slice(1, 8).map(([nat]) => nat);
    return { first, last, topNat, resto, realNames };
  }

  /* Genera UNA plantilla sintética en forma de pack para un club de
     fuerza dada. taken: conjunto de nombres prohibidos (minúsculas) —
     los reales de la semilla y los ya usados por otros sintéticos; se
     actualiza con los nombres nuevos (unicidad de verdad).
     21 jugadores: 3 POR, 7 DEF, 7 MED, 4 DEL. Las medias van en banda
     alrededor de la fuerza del club: el grueso fuerza-9..+1, dos o tres
     cracks un peldaño por encima — el ascendido llega al fondo de la
     tabla, que es lo que el gap de fuerza real dice de la Segunda. */
  function genSyntheticSquad(teamKey, strength, pool, taken) {
    const h0 = EV.hash(teamKey + '|syn');
    const positions = [
      'POR', 'POR', 'POR',
      'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF',
      'MED', 'MED', 'MED', 'MED', 'MED', 'MED', 'MED',
      'DEL', 'DEL', 'DEL', 'DEL',
    ];
    const squad = [];
    const cracks = new Set([positions.length - 1, 9 + (h0 % 5)]); // un delantero y un mediocampista llevan el cartel
    positions.forEach((pos, i) => {
      const h = EV.hash(teamKey + '|syn|' + i);
      /* nombre recombinado con unicidad; si choca, sal de más iteración */
      let name = '';
      for (let salt = 0; salt < 20 && !name; salt++) {
        const hn = EV.hash(teamKey + '|nm|' + i + '|' + salt);
        const fn = pool.first[hn % pool.first.length];
        const ln = pool.last[(hn >>> 8) % pool.last.length];
        const cand = fn + ' ' + ln;
        if (!taken.has(cand.toLowerCase())) name = cand;
      }
      if (!name) name = pool.first[(h0 + i) % pool.first.length] + ' ' + pool.last[(h0 + i * 7) % pool.last.length] + 'zo';
      taken.add(name.toLowerCase());
      const crack = cracks.has(i) ? 3 + (h % 3) : 0;      // +3..+5 los cracks
      const med = clamp((strength || 45) - 9 + (h % 11) + crack, 40, 99);
      /* edades: grueso 20-32, los cuatro últimos del dorsal son el fondo
         joven de la plantilla (18-22) con margen de techo. */
      const young = i >= positions.length - 4 && !cracks.has(i);
      const age = young ? 18 + (h % 5) : 20 + (h % 13);
      const pot = med + (age <= 23 ? 2 + (h % 5) : 0);
      const nat = (h % 5 === 4 && pool.resto.length) ? pool.resto[h % pool.resto.length] : pool.topNat;
      squad.push({
        name, qid: null, shirt: i + 1, position: pos,
        nationality: nat, birth_date: null, age_in_season: age,
        pcf: {
          media: med,
          potencial_max: Math.max(med, Math.min(99, pot)),
          career_phase: age <= 23 ? 'CRECIMIENTO' : age <= 30 ? 'PRIME' : 'DECLIVE',
          params: null,
        },
      });
    });
    return squad;
  }

  /* Paso anual de las plantillas sintéticas memorizadas: envejecen como
     todos (la memoria es incremental — un paso por transición, esté el
     club en la liga del usuario o en la cola), los retirados se caen y
     el equipo se rellena con juveniles abstractos para no morir de
     plantilla — la cantera inventada de los clubes sin datos, acotada
     a mantener el juego vivo. Devuelve cuántos se retiraron (para el
     saldo agregado del verano). */
  /* 4º parámetro noAging (F-20): la misma opción congela también la
     memoria sintética de la otra división. */
  function evolveSynSquads(syn, pool, taken, noAging) {
    let retired = 0;
    Object.keys(syn || {}).forEach(teamKey => {
      const squad = [];
      (syn[teamKey] || []).forEach(p => {
        const evolved = noAging ? p : EV.evolvePlayer(p, p.position);
        if (evolved) squad.push(evolved);
        else retired++;
      });
      /* relleno abstracto: juveniles de 18-21 por debajo de la media del
         equipo — sin ellos la plantilla moriría por retirada en pocas
         temporadas. Misma gramática de nombres, dorsales altos libres. */
      const medias = squad.map(p => Math.round((p.pcf || {}).media || 50));
      const mediaRef = medias.length ? medias.reduce((a, b) => a + b, 0) / medias.length : 45;
      const usados = new Set(squad.map(p => p.shirt).filter(n => typeof n === 'number'));
      let dorsal = 26;
      let salt = squad.length;
      while (squad.length < 20) {
        const h = EV.hash(teamKey + '|ref|' + salt);
        let name = '';
        for (let s2 = 0; s2 < 20 && !name; s2++) {
          const hn = EV.hash(teamKey + '|rfn|' + salt + '|' + s2);
          const cand = pool.first[hn % pool.first.length] + ' ' + pool.last[(hn >>> 8) % pool.last.length];
          if (!taken.has(cand.toLowerCase())) name = cand;
        }
        if (!name) name = pool.first[(h + salt) % pool.first.length] + ' ' + pool.last[(h + salt * 3) % pool.last.length] + 'zo';
        taken.add(name.toLowerCase());
        while (usados.has(dorsal)) dorsal++;
        const pos = ['DEF', 'MED', 'MED', 'DEL'][h % 4];
        const med = clamp(Math.round(mediaRef) - 8 + (h % 7), 40, 99);
        const age = 18 + (h % 4);
        squad.push({
          name, qid: null, shirt: dorsal, position: pos,
          nationality: pool.topNat, birth_date: null, age_in_season: age,
          pcf: {
            media: med,
            potencial_max: Math.max(med, Math.min(99, med + 3 + (h % 4))),
            career_phase: 'CRECIMIENTO',
            params: null,
          },
        });
        usados.add(dorsal);
        salt++;
      }
      syn[teamKey] = squad;
    });
    return retired;
  }

  /* ==================================================================
     COSECHA DEL RENDIMIENTO (slice 12) — las funciones puras que leen
     la temporada que acaba de cerrarse y la convierten en ajustes
     enteros de evolución. Son puras de sus entradas para que la oráculo
     en node las reproduzca bit a bit: el juego las alimenta desde el
     estado vivo en la transición y los harnesses extraen las mismas
     entradas por evaluate. Diseño y parámetros cerrados por la medición
     de brazos en docs/ENTRE-TEMPORADAS.md (slice 12) — no mover sin
     volver a medir.
     ================================================================== */

  /* Cuantil interpolado — la misma matemática exacta del instrumento de
     medición (mide-medias-brazos): el digest de producción reproduce lo
     medido, no una aproximación nueva. */
  const pctInt = (xs, q) => {
    if (!xs.length) return 0;
    const s = xs.slice().sort((a, b) => a - b);
    const i = clamp((q / 100) * (s.length - 1), 0, s.length - 1);
    const lo = Math.floor(i), hi = Math.ceil(i);
    return s[lo] + (s[hi] - s[lo]) * (i - lo);
  };

  /* Parámetros cerrados del brazo ganador q5x: umbrales autoadaptativos
     por cuantiles de la demarcación sobre TODA la población de la
     temporada simulada (ceros incluidos), con mínimos absolutos de
     honestidad, excelencia rarísima en el extremo p97, negativos solo en
     MED/DEL con guarda de expectativa (la sequía solo es señal si la
     media está en la mitad alta de la demarcación — el suplente sin
     goles es no-temporada, inhonesto castigarla), porteros fuera y suelo
     rival −1 (el −2 queda para la señal rica del usuario). */
  const PAR_RIVAL = {
    qHi: 80, qLo: 20, qEx: 97,
    minHi: { DEF: 3, MED: 4, DEL: 7 },
    minEx: { DEF: 5, MED: 7, DEL: 11 },
  };

  /* Índice ligero preparado para la cosecha del digest. La ventana de
     invierno muta el roster visible de la segunda vuelta: al cerrar la
     temporada el movido intra-liga solo aparece en el destino, pero la
     temporada real la jugó partida y la gramática del digest exige las
     dos claves club|short. Esta función devuelve una copia con el movido
     presente también en su origen; es derivación pura del payload estático
     de invierno, nunca estado nuevo. */
  function leaguePlayersForDigest(leaguePlayers, winterMoves) {
    const lp = JSON.parse(JSON.stringify(leaguePlayers || {}));
    (Array.isArray(winterMoves) ? winterMoves : []).forEach(m => {
      if (!m || (m.type !== 'transfer' && m.type !== 'loan')) return;
      const src = lp[m.from];
      if (!Array.isArray(src)) return;
      if (!src.some(x => x.s === m.s && x.pos === m.pos)) {
        src.push({ s: m.s, pos: m.pos, med: m.med, ...(m.qid ? { q: m.qid } : {}) });
      }
    });
    return lp;
  }

  /* rivalDigest(input) — el digest de UNA temporada cerrada, jugadores
     de campo de los clubes rivales de la liga jugada. input:
       · teams: ids de los equipos de la liga viva (la división jugada)
       · leaguePlayers: { teamId: [{ s, pos, med }] } — el índice ligero
       · pstats: { 'teamId|short': { g, ... } } — la carrera Pichichi
       · userTeam: id del club del usuario (excluido del digest: su
         plantilla recibe la señal rica en la conciliación)
       · userSquad: [{ short, pos, med }] — la plantilla viva del
         usuario, solo para la POBLACIÓN de los cuantiles (la liga que
         se jugó incluye al usuario — la autoadaptación es honesta)
     Devuelve { 'clubqid|short': ajuste } solo con ajustes ≠ 0 (digest
     compacto). Los sintéticos de ascensos entran en la población si
     están en la liga (son parte de la realidad jugada) pero sus claves
     nunca se consumen: su evolución va por otra vía — las entradas que
     les caigan son inertes, documentado en el diseño. */
  function rivalDigest(input) {
    const teams = (input && input.teams) || [];
    const leaguePlayers = (input && input.leaguePlayers) || {};
    const pstats = (input && input.pstats) || {};
    const userTeam = input && input.userTeam;
    const pobl = { DEF: [], MED: [], DEL: [] };
    const meds = { DEF: [], MED: [], DEL: [] };
    const filas = [];   // { team, short, pos, med, g }
    const meter = (team, s, pos, med) => {
      if (pos === 'POR' || !pobl[pos]) return;
      const g = ((pstats[team + '|' + s]) || {}).g || 0;
      pobl[pos].push(g);
      meds[pos].push(Math.round(med || 60));
      filas.push({ team, short: s, pos, med: Math.round(med || 60), g });
    };
    teams.forEach(t => {
      if (t === userTeam) {
        ((input && input.userSquad) || []).forEach(p => meter(t, p.short, p.pos, p.med));
        return;
      }
      (leaguePlayers[t] || []).forEach(pl => meter(t, pl.s, pl.pos, pl.med));
    });
    const umb = {};
    ['DEF', 'MED', 'DEL'].forEach(pos => {
      umb[pos] = {
        hi: pctInt(pobl[pos], PAR_RIVAL.qHi),
        lo: pctInt(pobl[pos], PAR_RIVAL.qLo),
        ex: pctInt(pobl[pos], PAR_RIVAL.qEx),
        mediana: pctInt(meds[pos], 50),
      };
    });
    const digest = {};
    filas.forEach(f => {
      if (f.team === userTeam) return;
      const u = umb[f.pos];
      let adj = 0;
      if (f.g >= Math.max(u.ex, PAR_RIVAL.minEx[f.pos])) adj = 2;
      else if (f.g >= Math.max(u.hi, PAR_RIVAL.minHi[f.pos])) adj = 1;
      else if ((f.pos === 'MED' || f.pos === 'DEL') && f.g <= u.lo && f.med >= u.mediana) adj = -1;
      if (adj) digest[f.team + '|' + f.short] = adj;
    });
    return digest;
  }

  /* userAdjustments(input) — la señal rica de la plantilla del usuario.
     input:
       · squad: [{ id, pos, age, pj, g, notaN, notaSum }] — pj/g de las
         stats de temporada y notaN/notaSum del agregado de prensa
       · jornadas: jornadas de liga jugadas (el denominador de la casa —
         las copas suman uso en el numerador: «cuánto te usa el míster»)
     Devuelve { id: ajuste } con ajustes ≠ 0.
     Reglas cerradas en la implementación (documentadas en el slice — la
     medición de brazos era rival; estas son decisión de diseño con las
     mismas caps y bandas):
       · mínimo de partidos para la señal de RENDIMIENTO (prensa/goles):
         pj ≥ max(4, ceil(jornadas × 0.2)) — sin él no hay juicio: la
         lesión larga es no-temporada, no fracaso.
       · CRECIMIENTO (≤23): mandan los minutos — share pj/jornadas.
         La escalera es causalidad de desarrollo, no veredicto de
         rendimiento, así que muerde incluso sin el mínimo: un año en
         blanco frena al joven en la realidad igual que aquí (y el suelo
         0 del paso garantiza que nunca PIERDE media por ello):
           share ≥ 0.55 → +1; sube a +2 si la prensa relativa ≥ +0.5 o
             los goles llegan al mínimo de excelencia de la demarcación
             (la explosión con evidencia — rarísima);
           0.30–0.55 → 0 (rotación: la curva sola);
           0.10–0.30 → −1 (poco uso: desarrollo frenado);
           < 0.10 → −2 (año en blanco — nunca punitivo: el suelo de la
             fase lo deja en estancamiento, no en pérdida).
       · PRIME/DECLIVE: manda la nota de prensa relativa a la plantilla
         (autoadaptativa a la fuerza del equipo — el 6.4 del Numancia
         vale lo que el 6.4 del Madrid), con el mínimo de partidos:
           notaRel ≥ +0.9 → +2; ≥ +0.4 → +1; ≤ −0.9 → −2; ≤ −0.4 → −1.
           Goles como modificador: ≥ mínimo de excelencia sube un paso;
           sequía total (0 goles) en MED/DEL con nota negativa baja un
           paso. Cap final [−2,+2]. El −2 (desastre) SOLO existe aquí
           porque la evidencia lo sostiene: prensa y números de acuerdo,
           con minutos suficientes — decisión documentada en el slice.
           Sin prensa agregada en toda la plantilla (saves legados sin
           notas): degradación honesta, solo el modificador de goles.
       · Porteros del usuario SÍ modulados aquí (la nota de prensa es
         lectura individual, no la señal gc/pj contaminada del equipo —
         el veto de porteros es solo para el digest rival). */
  function userAdjustments(input) {
    const squad = (input && input.squad) || [];
    const jornadas = Math.max(1, (input && input.jornadas) || 1);
    const minPj = Math.max(4, Math.ceil(jornadas * 0.2));
    const notaDe = x => (x.notaN > 0 ? x.notaSum / x.notaN : null);
    const pool = squad.filter(x => (x.pj || 0) >= minPj && notaDe(x) != null).map(notaDe);
    const ref = pool.length ? pool.reduce((a, b) => a + b, 0) / pool.length : null;
    const out = {};
    squad.forEach(x => {
      const pj = x.pj || 0;
      const g = x.g || 0;
      const pos = x.pos;
      const age = x.age == null ? 25 : x.age;
      const nota = notaDe(x);
      const notaRel = (nota != null && ref != null) ? nota - ref : null;
      let adj = 0;
      if (age <= 23) {
        /* CRECIMIENTO: la escalera de minutos — causalidad de desarrollo */
        const share = pj / jornadas;
        if (share >= 0.55) {
          adj = 1;
          const excepcional = (notaRel != null && notaRel >= 0.5) || (PAR_RIVAL.minEx[pos] != null && g >= PAR_RIVAL.minEx[pos]);
          if (excepcional) adj = 2;
        } else if (share >= 0.30) adj = 0;
        else if (share >= 0.10) adj = -1;
        else adj = -2;
      } else {
        /* PRIME/DECLIVE: la prensa relativa manda, con mínimo de partidos */
        if (pj < minPj) adj = 0;
        else if (notaRel == null) {
          /* sin evidencia de prensa: solo los goles objetivos hablan */
          adj = (PAR_RIVAL.minEx[pos] != null && g >= PAR_RIVAL.minEx[pos]) ? 1 : 0;
        } else {
          if (notaRel >= 0.9) adj = 2;
          else if (notaRel >= 0.4) adj = 1;
          else if (notaRel <= -0.9) adj = -2;
          else if (notaRel <= -0.4) adj = -1;
          if (PAR_RIVAL.minEx[pos] != null && g >= PAR_RIVAL.minEx[pos]) adj += 1;
          else if ((pos === 'MED' || pos === 'DEL') && g === 0 && adj < 0) adj -= 1;
          adj = Math.max(-2, Math.min(2, adj));
        }
      }
      if (adj) out[x.id] = adj;
    });
    return out;
  }

  /* userLoanAdj(seed, loanYear) — el ajuste de crecimiento de UNA
     temporada de cesión del usuario (slice 16), determinista por
     identidad+temporada de cesión con los parámetros medidos del diseño
     cerrado en ENTRE-TEMPORADAS §6: +1 con p=0.30 (el cuartil alto real:
     22 partidos, escalón +1), 0 con p=0.50 (la mediana: 13 partidos,
     rotación — la curva sola), −1 con p=0.20 (la cesión que falla
     existe: p25 juega 6 o menos). Nunca −2 (una cesión nunca es un año
     en blanco — el fit de la oferta garantiza minutos) ni +2 en v1 (la
     explosión exige evidencia de excelencia que la abstracción externa
     no ve — límite documentado). Se consume inyectado en el userAdj de
     la conciliación al volver: el efecto queda horneado en la media por
     la misma gramática del slice 12, sin memoria nueva. */
  function userLoanAdj(seed, loanYear) {
    const roll = EV.hash(String(seed || 'x') + '|loanfx|' + loanYear) % 100;
    return roll < 30 ? 1 : roll < 80 ? 0 : -1;
  }

  return {
    evolvePack, evolveStep, transferMarket, loanPass, loanMarket, winterPass, strengthOfSquad, nextSeasonLabel, qidOf, indexPack, debutMed,
    initComposition, rotateComposition, simDivisionTable, rngStream, namePoolOf, genSyntheticSquad, evolveSynSquads,
    regenYouth, leaguePlayersForDigest, rivalDigest, userAdjustments, userLoanAdj,
  };
})();

/* =========================================================================
   PARTE 3 — ESTADO DE CARRERA (slice 4): el objeto que cruza las
   temporadas. Vive en el payload de arranque (lo siembra la transición,
   lo hereda cada boot) y se actualiza UNA vez por cierre con lo que de
   verdad pasó la temporada. Dinero, palmarés e historial — la memoria
   de la carrera. La reputación NO está: nada la consumiría aún y el
   estado sin consumidor es mentira en reposo (inventario honesto).
   ========================================================================= */
PCF.evolution.career = (() => {

  /* Forma del objeto:
     {
       seasons: nº de temporadas cerradas con el club,
       palmares: [{ season, comp, name }] en orden cronológico,
       history:  [{ season, div, league, pos, pts, pg, pe, pp, gf, gc }] idem,
       money:    la caja al cerrar la última temporada — semilla de la
                 siguiente; durante la temporada la verdad viva es S.money.
     }
     Los `name`/`league` son los nombres CRUDOS del pack — la vista los
     pasa por tData() al pintar. Guardarlos ya traducidos congelaría el
     palmarés en el idioma de la captura: lo persistido es dato, la
     traducción es del momento de mostrar (disciplina del marcador '@@').

     closeSeason(prev, snap): una temporada más. snap lo arma la vista de
     cierre desde el estado real del motor:
       { season, div, money, pos, pts, pg, pe, pp, gf, gc,
         leagueChampion, leagueName, cupsWon: [{ id, name }] }
     Carreras legadas (payload sin career): prev es null y la memoria
     arranca con la primera transición — sin migración, honesto. */
  function closeSeason(prev, snap) {
    const c = prev && typeof prev === 'object'
      ? { seasons: prev.seasons || 0, palmares: [...(prev.palmares || [])], history: [...(prev.history || [])], signings: [...(prev.signings || [])] }
      : { seasons: 0, palmares: [], history: [], signings: [] };
    c.seasons += 1;
    /* El libro de operaciones del mánager (factory F-29b): las entradas
       de la temporada cerrada viajan en snap.signings y se funden con
       las de carrera — memoria del mánager, no del club, así que cruza
       también el cambio de banquillo. Tope 160: se caen las más viejas. */
    if (Array.isArray(snap.signings) && snap.signings.length) {
      c.signings = c.signings.concat(snap.signings).slice(-160);
    }
    c.history.push({
      season: snap.season,
      div: snap.div || 1,
      league: snap.leagueName || '',
      /* PV-17 (INFO MANAGER): el equipo, el objetivo y las
         valoraciones de directivos/afición se sellan en la entrada —
         las filas legadas no los traen y el calco los muestra '·'. */
      club: snap.club || '', clubId: snap.clubId || null,
      pos: snap.pos, pts: snap.pts,
      pg: snap.pg, pe: snap.pe, pp: snap.pp,
      gf: snap.gf, gc: snap.gc,
      obj: snap.obj || null,
      dir: typeof snap.dir === 'number' ? snap.dir : null,
      afi: typeof snap.afi === 'number' ? snap.afi : null,
    });
    /* Los títulos ya pueden haber entrado en el palmarés vivo al
       ganarse (F-16: champRecord escribe en S.career en el momento del
       alirón o de la final) — el cierre deduplica por temporada,
       competición y nombre antes de apuntar. */
    const pushPalm = (entry) => {
      if (!c.palmares.some(p => p.season === entry.season && p.comp === entry.comp && p.name === entry.name))
        c.palmares.push(entry);
    };
    if (snap.leagueChampion) {
      pushPalm({ season: snap.season, comp: snap.div === 2 ? 'liga2' : 'liga', name: snap.leagueName || 'Liga' });
    }
    (snap.cupsWon || []).forEach(w => {
      pushPalm({ season: snap.season, comp: w.id, name: w.name });
    });
    /* Los premios de la temporada (F-15): galardones de liga del club —
       {name} es clave de interfaz (español crudo, la vista lo traduce
       con tData) y n el contador agregado por tipo. */
    (snap.awardsWon || []).forEach(a => {
      pushPalm({ season: snap.season, comp: 'award', name: a.name, n: a.n || 1 });
    });
    c.money = snap.money;
    return c;
  }

  return { closeSeason };
})();
