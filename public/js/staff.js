/* =========================================================================
   STAFF — motor del sistema de empleados (mega-prompt 2026-12-10)
   Principios duros: talento innato por característica {v,pot,ease}; el dinero
   no compra experiencia; efectos medibles; las bonificaciones mueren con el
   empleado (fx se recalcula siempre de la plantilla viva).
   ========================================================================= */
(function () {
  const DEF = () => window.STAFFDEF;

  const NOMBRES = ['Carlos','Javier','Miguel','Antonio','Jose','Manuel','Francisco','David','Juan','Pedro','Luis','Fernando','Rafael','Andres','Eduardo','Sergio','Alberto','Ramon','Enrique','Victor','Ignacio','Roberto','Emilio','Oscar','Alvaro','Gonzalo','Julio','Cesar','Marcos','Pablo','Elena','Carmen','Marta','Isabel','Lucia','Ana','Teresa','Rosa','Pilar','Silvia'];
  const APELLIDOS = ['Mendez','Garcia','Fernandez','Lopez','Martinez','Sanchez','Perez','Gomez','Ruiz','Diaz','Moreno','Munoz','Alvarez','Romero','Alonso','Navarro','Torres','Vazquez','Serrano','Ramos','Gil','Ortega','Delgado','Castro','Ortiz','Rubio','Marin','Sanz','Nunez','Iglesias','Medina','Cortes','Garrido','Castillo','Santos','Lozano','Guerrero','Cano','Prieto','Calvo','Gallego','Vidal','Campos','Herrera','Pena','Leon','Marquez','Cabrera','Flores','Vargas'];

  const rnd = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.round(rnd(a, b));
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Qué característica alimenta cada efecto: la tabla vive en el catálogo
     del árbol (stafftree.js, cargado antes) desde F1 — es dato de diseño,
     y los nodos compat de migración escalan sobre exactamente la misma
     característica para preservar el efecto bit a bit. */
  const FX_ATTR = () => (window.STAFFTREE ? window.STAFFTREE.FX_ATTR : {});
  function attrOfFx(fx, def) {
    return FX_ATTR()[fx] || def.attrs[0];
  }

  /* ---------- generación de individuos ----------
     quality 0..1 orienta el punto de partida; la especialidad sale de la
     característica con más potencial — ningún empleado es universal. */
  function genEmployee(roleId, quality) {
    if (quality === undefined) quality = 0.5;
    const def = DEF().ROLES[roleId];
    if (!def) throw new Error('rol desconocido: ' + roleId);
    const attrs = {};
    for (const a of def.attrs) {
      const pot = clamp(Math.round(rnd(55, 70) + quality * rnd(15, 30)), 40, 99);
      const start = clamp(Math.round(pot * rnd(0.45, 0.75) * (0.7 + quality * 0.5)), 25, pot);
      attrs[a] = { v: start, pot: pot, ease: Math.round(rnd(0.6, 1.4) * 100) / 100 };
    }
    let bestSpec = null, bestScore = -1;
    for (const entry of Object.entries(def.specs)) {
      /* F3.6 — las especies marcadas noGen salen de la generación futura
         (matriz C1: el motivador del segundo nunca tuvo efecto — la
         motivación es territorio del psicólogo/asistente, documentado, no
         se inventa). Siguen en el catálogo para la ficha de los legados
         vivos y su continuidad de cobertura, pero ningún profesional nuevo
         nace ya con ellas. */
      if (entry[1].noGen) continue;
      const rel = attrOfFx(entry[1].fx, def);
      const score = attrs[rel] ? attrs[rel].pot : 50;
      if (score > bestScore) { bestScore = score; bestSpec = entry[0]; }
    }
    const potencial = clamp(Math.round(rnd(45, 60) + quality * rnd(20, 35)), 30, 99);
    const age = ri(30, 58 - Math.round(quality * 8));
    const emp = {
      id: 'emp' + Math.random().toString(36).slice(2, 9),
      role: roleId,
      name: pick(NOMBRES) + ' ' + pick(APELLIDOS),
      age: age,
      univ: {
        profesionalidad: ri(45, 70) + Math.round(quality * 20),
        experiencia: clamp(Math.round((age - 25) * 1.6 + rnd(-8, 8)), 15, 95),
        liderazgo: ri(35, 80),
        potencial: potencial,
        lealtad: ri(40, 90)
      },
      attrs: attrs,
      spec: bestSpec,
      spec2: null,
      salary: 0,
      contractYears: ri(2, 4),
      retireAt: def.retire + ri(-2, 2),
      hiredWeek: 0
    };
    emp.level = levelOf(emp);
    emp.salary = salaryOf(emp);
    seedBirthTree(emp);
    return emp;
  }

  /* ---------- estado del árbol de aprendizajes (F1) ----------
     knowledge/research/exclusiveChoices/history son el estado vivo del
     empleado en el modelo destino (docs/PENDIENTE-EMPLEADOS §E1). `spec`
     queda como dato de identidad de origen: ya no produce efectos por sí
     mismo — los efectos nacen de los nodos adquiridos (D10). */

  /* Alta de un nodo en el conocimiento con cierre de requisitos: la base
     implícita queda reconocida por orden (la vía any se cierra por la
     primera opción — determinista). */
  function pushKnowledge(emp, nodeId) {
    if (!window.STAFFTREE) return;
    if (!Array.isArray(emp.knowledge)) emp.knowledge = [];
    if (emp.knowledge.includes(nodeId)) return;
    const n = window.STAFFTREE.nodes[nodeId];
    if (!n) return;
    ((n.requires && n.requires.all) || []).forEach(r => pushKnowledge(emp, r));
    const any = (n.requires && n.requires.any) || [];
    if (any.length && !any.some(r => emp.knowledge.includes(r))) pushKnowledge(emp, any[0]);
    if (!emp.knowledge.includes(nodeId)) emp.knowledge.push(nodeId);
  }

  /* El profesional llega al club sabiendo su oficio: el nodo compat de su
     especialidad de origen — exactamente el mismo efecto que producía en
     el sistema anterior. Lo que el modelo no regala en el alta es
     profundidad extra de árbol: esa es la escalera, exclusiva de la
     traducción de legados (§E4) — un fichaje nuevo empieza su camino de
     investigación desde su oficio, no desde la cumbre. */
  function seedBirthTree(emp) {
    emp.knowledge = [];
    emp.research = null;
    emp.exclusiveChoices = [];
    emp.history = [];
    if (!window.STAFFTREE) return;
    const anchor = window.STAFFTREE.legacyMap[emp.role + '.' + emp.spec];
    if (anchor) pushKnowledge(emp, anchor);
  }

  /* ---------- nivel profesional: NO media aritmética ----------
     Pesan las dos mejores características (el talento manda), la experiencia
     y la profesionalidad. Un especialista con una sola fortaleza enorme puede
     ser élite sin ser bueno en todo. */
  function levelOf(emp) {
    const vals = Object.values(emp.attrs).map(a => a.v).sort((x, y) => y - x);
    const top = vals[0] * 0.6 + (vals[1] || vals[0]) * 0.4;
    const score = top * 0.7 + emp.univ.experiencia * 0.18 + emp.univ.profesionalidad * 0.12;
    return clamp(Math.round(score / 10), 1, 10);
  }

  /* Salario en M pts/año anclado a la economía del juego: el sueldo de
     referencia de cada rol es el de un profesional de nivel 4 (los valores
     históricos de data.js: 28-60M). Joven de nivel 1 ≈ 12% del ancla (barato,
     apuesta de futuro); élite de nivel 10 ≈ 4× el ancla (casi nadie puede
     mantenerlo mucho tiempo — decisión real, como pide el prompt). */
  const SALARY4 = { secretario: 48, segundo: 42, medico: 45, financiero: 52, ojeador: 35, preparador: 38, director: 60, instalaciones: 28, cantera: 30,
    porteros: 32, entrenador_pase: 32, entrenador_entradas: 32, entrenador_remate: 32, entrenador_regate: 32, entrenador_tiro: 32, psicologo: 32, asistente: 32, analista: 34, coord_inferiores: 26, entrenador_juvenil: 28,
    fisioterapeuta: 30, rehabilitador: 28, oj_nacional: 30, oj_internacional: 34, oj_juvenil: 28,
    comunicacion: 34 };
  function salaryOf(emp) {
    const anchor = SALARY4[emp.role] || 40;
    return Math.round(anchor * Math.pow(emp.level / 4, 1.5) * 10) / 10;
  }

  /* ---------- progresión semanal ----------
     dv = ease × ageFactor × 0.2 × (1 − v/pot): un joven con talento crece
     ~4 pts/temporada en su fuerte y se estanca al acercarse a su techo. */
  function ageEase(age) {
    if (age < 30) return 1;
    if (age < 40) return 0.85;
    if (age < 50) return 0.6;
    if (age < 58) return 0.35;
    return 0.15;
  }

  /* ---------- progresión semanal ----------
     El crecimiento pasivo de aptitudes se conserva como maduración
     profesional (§D10): modula la CALIDAD de aplicación de los
     conocimientos vía scaling, nunca otorga capacidades por sí solo —
     los efectos nacen de nodos adquiridos. El sistema de cursos murió con
     la migración al árbol (F1): lo que enseñaban ya rindió en su día semana
     a semana y el activo se compensó; STAFFDEF.COURSES solo vive como dato
     de referencia para esa compensación.
     El nivel sigue derivándose en vivo como VALORACIÓN profesional para
     los consumidores de transición (§E5), pero el revalúo automático del
     salario desaparece: el contrato en curso es sagrado y la valoración
     nueva solo se negocia en renovaciones (§E4.7). */
  function trainWeek(emp) {
    const af = ageEase(emp.age);
    for (const [k, a] of Object.entries(emp.attrs)) {
      if (a.v >= a.pot) continue;
      const dv = a.ease * af * 0.2 * (1 - a.v / a.pot) * rnd(0.7, 1.3);
      a.v = Math.round(clamp(a.v + dv, 0, a.pot) * 10) / 10;
    }
    const u = emp.univ;
    if (u.experiencia < 95) u.experiencia = Math.round((u.experiencia + 0.15 * af) * 10) / 10;
    emp.level = levelOf(emp);
    return null;
  }

  /* ---------- jubilación por calendario ----------
     Avisos a 5/3/2/1 años; edad individual ±2 por profesión. */
  function retirementNews(emp) {
    const yearsLeft = emp.retireAt - emp.age;
    return { yearsLeft: yearsLeft, warn: [5, 3, 2, 1].indexOf(yearsLeft) >= 0 ? yearsLeft : 0, retires: yearsLeft <= 0 };
  }

  /* ---------- mercado de candidatos ----------
     Tres perfiles por vacante: el joven de potencial (barato hoy), el
     profesional hecho (caro, techo cercano) y —raro— la élite consolidada. */
  function genMarket(roleId) {
    const a = genEmployee(roleId, rnd(0.2, 0.45)); a.tag = 'joven';
    const b = genEmployee(roleId, rnd(0.5, 0.75)); b.tag = 'hecho';
    const c = genEmployee(roleId, rnd(0.75, 0.95)); c.tag = Math.random() < 0.3 ? 'elite' : 'hecho';
    /* el look vectorial nace con el candidato y viaja en el mercado
       persistido — su retrato es estable entre sesiones como el del
       empleado contratado, y la foto de STAFFFACE lo cubre en cuanto
       la lámina del rol existe */
    [a, b, c].forEach(x => { if (!x.look) x.look = genLook(roleId); });
    return [a, b, c];
  }

  /* ---------- efectos vivos sobre el juego (motor tipado, §E3) ----------
     Mapa fxKey → fuerza 0..1 calculado de los NODOS adquiridos por la
     plantilla activa. Se recalcula siempre en vivo: si el empleado se va,
     el efecto desaparece solo. El más fuerte manda por clave; no se apilan
     en el mismo fx — la combinación entre claves la hace el consumidor con
     su propio tope, como en el sistema anterior.
     scaling:
       · legacyAttr — attr.v/100: SOLO nodos compat de migración (la
         preservación bit a bit del efecto legado);
       · quality — 0.45 + 0.4·attr + 0.15·experiencia acotado a 1: la calidad
         de aplicación del profesional para los nodos investigados;
       · flat — magnitud fija. */
  /* scaleOf queda exportado (F4.2): el detalle del árbol muestra el efecto
     REAL del aprendizaje con este profesional — la fracción de la magnitud
     de catálogo que rinde según su característica de escalado y su
     experiencia — en vez de una cifra cruda sin significado fuera del
     consumidor. Misma verdad, mismo cálculo: jamás duplicado fuera. */
  function scaleOf(fx, emp) {
    if (fx.scaling === 'flat') return 1;
    const a = emp.attrs && emp.attrs[fx.scalingAttr];
    if (fx.scaling === 'legacyAttr') return a ? a.v / 100 : 0.5;
    const av = a ? a.v / 100 : 0.5;
    const ex = (emp.univ && typeof emp.univ.experiencia === 'number' ? emp.univ.experiencia : 50) / 100;
    return clamp(0.45 + 0.4 * av + 0.15 * ex, 0, 1);
  }
  function contribOf(fx, emp) {
    return Math.round(fx.magnitude * scaleOf(fx, emp) * 100) / 100;
  }
  function effectsOf(empleados) {
    const out = {};
    const T = window.STAFFTREE;
    if (!T) return out;
    for (const emp of Object.values(empleados || {})) {
      if (!emp) continue;
      for (const nid of emp.knowledge || []) {
        const n = T.nodes[nid];
        if (!n) continue;
        for (const fx of n.effects) {
          out[fx.key] = Math.max(out[fx.key] || 0, contribOf(fx, emp));
        }
      }
    }
    return out;
  }
  /* Trazabilidad («qué empleado/nodo produce qué», regla anti-exploit del
     doc 01): por fx key, la lista de contribuciones ordenada de mayor a
     menor. La usa el diagnóstico y la verifican los harness. */
  function effectsTrace(empleados) {
    const out = {};
    const T = window.STAFFTREE;
    if (!T) return out;
    for (const emp of Object.values(empleados || {})) {
      if (!emp) continue;
      for (const nid of emp.knowledge || []) {
        const n = T.nodes[nid];
        if (!n) continue;
        for (const fx of n.effects) {
          (out[fx.key] = out[fx.key] || []).push({
            emp: emp.id, name: emp.name, role: emp.role, node: nid,
            contribution: contribOf(fx, emp), scaling: fx.scaling
          });
        }
      }
    }
    Object.values(out).forEach(list => list.sort((a, b) => b.contribution - a.contribution));
    return out;
  }
  /* fxOf queda como adaptador de compatibilidad con la firma histórica
     (fxKey → 0..1): los consumidores no se reescriben de golpe. Internamente
     todo nace del árbol. */
  function fxOf(empleados) {
    return effectsOf(empleados);
  }

  /* ---------- motor de investigación (§E2) ----------
     Una sola investigación activa por empleado; cancelar pierde progreso y
     dinero pagado; nunca se desaprende lo completado. La parte económica
     (cuotas semanales con asiento en ledger, pausa por fondos) la orquesta
     league.js — aquí va el estado puro. */

  /* Nodos investigables del rol en orden determinista de catálogo (ramas en
     orden declarado, nodos en orden de rama). Los compat no se ofrecen. */
  function nodesForRole(roleId) {
    const T = window.STAFFTREE;
    if (!T || !T.roles[roleId]) return [];
    const out = [];
    T.roles[roleId].branches.forEach(bid => {
      (T.branches[bid] ? T.branches[bid].nodes : []).forEach(nid => {
        const n = T.nodes[nid];
        if (n && !n.legacy) out.push(n);
      });
    });
    return out;
  }
  function knowsNode(emp, nodeId) {
    return (emp.knowledge || []).indexOf(nodeId) >= 0;
  }
  function reqsMet(emp, node) {
    const k = emp.knowledge || [];
    const all = (node.requires && node.requires.all) || [];
    const any = (node.requires && node.requires.any) || [];
    if (!all.every(x => k.indexOf(x) >= 0)) return false;
    if (any.length && !any.some(x => k.indexOf(x) >= 0)) return false;
    return true;
  }
  /* Exclusividad por grados (doc 04): adquirir un nodo de un grupo excluye
     a sus rivales del mismo grupo; los fundamentos compartidos siguen
     abiertos. La maquinaria nació lista en F1 y estrena su primer uso real
     en F5.7 con las parejas excluyentes del asistente. */
  function isExcluded(emp, node) {
    if (!node.exclusiveGroup) return false;
    if (knowsNode(emp, node.id)) return false;
    if ((emp.exclusiveChoices || []).indexOf(node.exclusiveGroup) < 0) return false;
    /* F5.7 — semántica fijada con el primer uso real de la gramática (las
       parejas excluyentes del asistente): la exclusividad es CONTRA LA RAMA
       RIVAL, nunca contra la propia trayectoria. Si el compromiso del grupo
       nació en la misma rama que este nodo — algún nodo conocido del grupo
       vive en ella — la cadena propia sigue abierta: sin esta exención el
       propio avanzado se autoexcluiría en el momento de completar el
       intermedio que compromete el grupo, y la maestría sería inalcanzable
       por construcción. La gramática no tenía uso vivo antes de F5.7
       (ningún nodo real la declaraba), así que exclusiveChoices está vacío
       en todas las partidas reales y la semántica se fija sin migración. */
    const T = window.STAFFTREE;
    const compromisoEnRama = (emp.knowledge || []).some(nid => {
      const kn = T && T.nodes[nid];
      return kn && kn.exclusiveGroup === node.exclusiveGroup && kn.branch === node.branch;
    });
    return !compromisoEnRama;
  }
  /* acquired|available|blocked|excluded|in-progress|legacy|unknown */
  function stateOf(emp, nodeId) {
    const T = window.STAFFTREE;
    const n = T && T.nodes[nodeId];
    if (!n) return 'unknown';
    if (knowsNode(emp, nodeId)) return 'acquired';
    if (emp.research && emp.research.nodeId === nodeId) return 'in-progress';
    if (n.legacy) return 'legacy';
    if (isExcluded(emp, n)) return 'excluded';
    if (!reqsMet(emp, n)) return 'blocked';
    return 'available';
  }
  /* null = investigable ahora; si no, el motivo de estado. Una sola
     investigación activa por empleado es invariante dura (doc 03): con otra
     en curso el motivo es 'in-progress' — la vía honesta es cancelar la
     activa (con pérdida) y empezar la nueva, nunca dos a la vez. */
  function canStart(emp, nodeId) {
    if (!window.STAFFTREE || !window.STAFFTREE.nodes[nodeId]) return 'unknown';
    if (emp.research && emp.research.nodeId !== nodeId) return 'in-progress';
    const st = stateOf(emp, nodeId);
    return st === 'available' ? null : st;
  }
  /* Afinidad innata (§E2/D9): pot/ease de la característica de afinidad del
     nodo sesgan el tiempo de investigación ±25%. El dinero NUNCA reduce
     semanas; como el coste se paga por cuota semanal, menos semanas es
     también menos coste total — el tiempo es el dinero, no un atajo. */
  function affinityMod(emp, node) {
    const a = emp.attrs && emp.attrs[node.affinityAttr];
    if (!a) return 0;
    return clamp((a.ease - 1) * 0.5 + (a.pot - 70) / 200, -0.25, 0.25);
  }
  /* Presupuesto de una investigación antes de invertir (lo mismo que verá
     el jugador en la ficha): semanas moduladas, cuota semanal escalada por
     econCoef y coste total derivado. */
  function researchQuote(emp, nodeId, econCoef) {
    const T = window.STAFFTREE;
    const n = T && T.nodes[nodeId];
    if (!n || n.legacy) return null;
    const mod = affinityMod(emp, n);
    const weeks = Math.max(1, Math.round(n.durationWeeks * (1 - mod)));
    const weekly = Math.max(0.1, Math.round(n.cost * (econCoef || 1) / n.durationWeeks * 10) / 10);
    return { weeks: weeks, weekly: weekly, total: Math.round(weekly * weeks * 10) / 10, mod: mod };
  }
  function startResearch(emp, nodeId, econCoef, ev) {
    if (canStart(emp, nodeId)) return false;
    const q = researchQuote(emp, nodeId, econCoef);
    if (!q) return false;
    emp.research = {
      nodeId: nodeId, totalWeeks: q.weeks, leftWeeks: q.weeks,
      weeklyCost: q.weekly, costTotal: q.total, paid: 0,
      startedEv: ev == null ? 0 : ev, pausedByFunds: false
    };
    if (!Array.isArray(emp.history)) emp.history = [];
    emp.history.push({ ev: emp.research.startedEv, type: 'investigacion-iniciada', nodeId: nodeId });
    return true;
  }
  /* Cancelar: se pierde el progreso y todo lo pagado; el nodo queda
     disponible de nuevo desde cero. Devuelve lo perdido para la noticia. */
  function cancelResearch(emp, ev) {
    const r = emp.research;
    if (!r) return null;
    emp.research = null;
    if (!Array.isArray(emp.history)) emp.history = [];
    emp.history.push({ ev: ev == null ? 0 : ev, type: 'investigacion-cancelada', nodeId: r.nodeId, amount: r.paid });
    return { nodeId: r.nodeId, paid: r.paid, weeksDone: r.totalWeeks - r.leftWeeks };
  }
  /* Avance de una semana YA PAGADA (el cobro y la pausa son de league.js).
     Al completarse: el nodo entra en knowledge con historial fechado, el
     grupo exclusivo queda elegido si lo tiene, y se devuelve el nodeId. */
  function researchAdvance(emp, ev) {
    const r = emp.research;
    if (!r) return null;
    r.leftWeeks -= 1;
    if (r.leftWeeks > 0) return null;
    const nodeId = r.nodeId;
    emp.research = null;
    pushKnowledge(emp, nodeId);
    const T = window.STAFFTREE;
    const n = T && T.nodes[nodeId];
    if (n && n.exclusiveGroup) {
      if (!Array.isArray(emp.exclusiveChoices)) emp.exclusiveChoices = [];
      if (emp.exclusiveChoices.indexOf(n.exclusiveGroup) < 0) emp.exclusiveChoices.push(n.exclusiveGroup);
    }
    if (!Array.isArray(emp.history)) emp.history = [];
    emp.history.push({ ev: ev == null ? 0 : ev, type: 'aprendizaje', nodeId: nodeId });
    return nodeId;
  }

  /* ---------- migración de saves legados al árbol (§E4) ----------
     Invariante de aceptación: EFFECT-NEUTRAL. La ancla de especialidad
     preserva bit a bit el efecto que el empleado producía; la escalera de
     nivel reconoce profundidad SOLO en el propio oficio (guarda estricta:
     todos los efectos del nodo reconocido ya los cubre el ancla — jamás
     regala capacidades nuevas); las specs huérfanas no tenían efecto que
     preservar y se documentan en vez de fingirse; los cursos completados
     ya rindieron en aptitudes y el activo se cancela compensado. */

  /* Escalera de nivel, conservadora y determinista: nivel 1-2 nada;
     3-4 una pieza; 5-6 dos; 7-8 tres; 9-10 cuatro. En F1 el catálogo real
     solo tiene fundamentos piloto — la profundidad adicional espera a los
     árboles completos de F3 y así queda documentado en el informe. */
  function escaleraCount(level) {
    if (level >= 9) return 4;
    if (level >= 7) return 3;
    if (level >= 5) return 2;
    if (level >= 3) return 1;
    return 0;
  }
  function escaleraGrant(emp, nMax) {
    const T = window.STAFFTREE;
    const granted = [];
    if (!T || !T.roles[emp.role] || nMax <= 0) return granted;
    /* cobertura viva por clave: la contribución máxima que el conocimiento
       ya presente produce en ESTE profesional. La guarda exige las dos cosas
       — clave ya cubierta (nunca capacidades nuevas) y contribución que no
       supera lo cubierto (nunca refuerzo encubierto: effectsOf manda por
       máximo y una pieza reconocida por encima del ancla legada elevaría el
       efecto, rompiendo el invariante bit a bit con una especialidad débil
       pero experiencia alta — medido en smoke-staff-tree H con analisis 29:
       informes_precisos 0.29 saltaba a 0.30). Como la pieza concedida nunca
       supera la cobertura, el mapa no cambia al conceder y no hace falta
       recomputarlo dentro del bucle. */
    const cobertura = {};
    (emp.knowledge || []).forEach(nid => {
      const n = T.nodes[nid];
      if (n) n.effects.forEach(fx => {
        cobertura[fx.key] = Math.max(typeof cobertura[fx.key] === 'number' ? cobertura[fx.key] : 0, contribOf(fx, emp));
      });
    });
    for (const bid of T.roles[emp.role].branches) {
      if (granted.length >= nMax) break;
      for (const nid of T.branches[bid].nodes) {
        if (granted.length >= nMax) break;
        const n = T.nodes[nid];
        if (!n || n.legacy) continue;
        if (emp.knowledge.indexOf(nid) >= 0) continue;
        // guarda de effect-neutral estricta: todos los efectos del nodo ya
        // los cubre el conocimiento presente en clave Y en magnitud — la
        // escalera reconoce oficio, nunca regala capacidades ni refuerza
        if (!n.effects.every(fx => typeof cobertura[fx.key] === 'number')) continue;
        if (!n.effects.every(fx => contribOf(fx, emp) <= cobertura[fx.key] + 1e-9)) continue;
        if (!reqsMet(emp, n)) continue;
        emp.knowledge.push(nid);
        granted.push(nid);
      }
    }
    return granted;
  }

  /* Normalización de un empleado YA en el modelo del árbol al cargar contra
     un catálogo nuevo (doc 11: registro de nodos eliminados o sustituidos).
     No es la traducción de legados — no reconoce ni regala nada: reescribe
     ids sustituidos por nodeMigrations, retira ids muertos, deduplica y
     resuelve la investigación viva. La investigación migrada conserva su
     contrato económico exacto (semanas/cuotas/pagado); la que apunta a un
     nodo extinto no puede completarse jamás, así que se cancela devolviendo
     lo pagado — una cancelación forzada por el catálogo no puede costarle
     al jugador el trabajo ya financiado. No cierra requisitos a posteriori:
     hacerlo otorgaría conocimiento nuevo y rompería la economía de efectos. */
  function migrateNodeId(nodeId) {
    const T = window.STAFFTREE;
    let cur = nodeId, guard = 0;
    while (T && T.nodeMigrations && T.nodeMigrations[cur] && guard++ < 20) {
      cur = T.nodeMigrations[cur];
    }
    return cur;
  }
  function normalizeTreeEmployee(emp, ev) {
    const rep = {
      migratedNodes: [], deadNodes: [], duplicateNodes: 0,
      researchMigrated: null, researchCancelled: null, researchRefund: 0
    };
    const T = window.STAFFTREE;
    if (!emp || !T) return rep;
    if (Array.isArray(emp.knowledge)) {
      const seen = {};
      const clean = [];
      emp.knowledge.forEach(orig => {
        const nid = migrateNodeId(orig);
        if (!T.nodes[nid]) { rep.deadNodes.push(orig); return; }
        if (nid !== orig) rep.migratedNodes.push({ from: orig, to: nid });
        if (seen[nid]) { rep.duplicateNodes++; return; }
        seen[nid] = true;
        clean.push(nid);
      });
      emp.knowledge = clean;
    }
    const r = emp.research;
    if (r && r.nodeId) {
      const from = r.nodeId;
      const nid = migrateNodeId(from);
      if (!Array.isArray(emp.history)) emp.history = [];
      if (T.nodes[nid]) {
        if (nid !== from) {
          r.nodeId = nid;
          rep.researchMigrated = { from: from, to: nid };
          emp.history.push({
            ev: ev == null ? 0 : ev, type: 'investigacion-migrada', nodeId: nid,
            detail: 'el nodo ' + from + ' fue sustituido en el catálogo'
          });
        }
      } else {
        const refund = Math.round((Number(r.paid) || 0) * 10) / 10;
        rep.researchCancelled = { nodeId: from, refund: refund };
        rep.researchRefund = refund;
        emp.research = null;
        emp.history.push({
          ev: ev == null ? 0 : ev, type: 'investigacion-cancelada', nodeId: from,
          amount: refund, detail: 'el nodo desapareció del catálogo sin sustituto registrado'
        });
      }
    }
    return rep;
  }
  function normalizationTouched(rep) {
    return !!(rep.migratedNodes.length || rep.deadNodes.length || rep.duplicateNodes ||
      rep.researchMigrated || rep.researchCancelled);
  }

  /* Traducción de UN empleado legado (spec/cursos, sin knowledge). Devuelve
     el informe parcial o null si el empleado ya está en el modelo del árbol
     (idempotencia por persona: knowledge array presente = traducido). */
  function translateLegacyEmployee(emp, econCoef, ev) {
    if (!emp || Array.isArray(emp.knowledge)) return null;
    const T = window.STAFFTREE;
    const def = DEF().ROLES[emp.role];
    const rep = { role: emp.role, name: emp.name, anchor: null, escalera: [], untranslated: [], coursesDone: [], refund: 0 };
    emp.knowledge = [];
    if (typeof emp.research === 'undefined') emp.research = null;
    if (!Array.isArray(emp.exclusiveChoices)) emp.exclusiveChoices = [];
    /* la primera entrada es la verdad cronológica más vieja: su fichaje
       es anterior al registro del club — la misma semilla honesta que
       migrateOrInit pone a la plantilla inicial (F4.3), aquí por delante
       de los eventos de reconocimiento que la traducción apunta después */
    emp.history = [{ ev: null, type: 'fichaje-legado', detail: 'fichaje anterior al registro del club' }];
    emp.legacy = { spec: emp.spec || null, level: emp.level, coursesDone: [], untranslated: [] };

    /* 1. ancla de especialidad con cierre de requisitos: preserva
       EXACTAMENTE el efecto que el empleado producía (mismo fx, mismo attr
     de scaling, magnitud 1.0). Las specs huérfanas no se convierten:
       no hay efecto que preservar — se documentan con motivo. */
    [emp.spec, emp.spec2].filter(Boolean).forEach(specId => {
      const spec = def && def.specs && def.specs[specId];
      const nodeId = T && T.legacyMap[emp.role + '.' + specId];
      if (spec && nodeId) {
        pushKnowledge(emp, nodeId);
        if (!rep.anchor) rep.anchor = nodeId;
      } else {
        const motivo = !spec ? 'especialidad desconocida en el catálogo' : 'sin consumidor en el sistema anterior';
        emp.legacy.untranslated.push({ spec: specId, fx: spec ? spec.fx : null, reason: motivo });
        rep.untranslated.push(specId);
      }
    });

    /* 2. escalera de nivel (guarda de effect-neutral arriba) con entrada de
       historial honesta por pieza reconocida */
    const piezas = escaleraGrant(emp, escaleraCount(emp.level));
    rep.escalera = piezas.slice();
    piezas.forEach(nid => {
      emp.history.push({
        ev: ev, type: 'migrado-nivel', nodeId: nid,
        detail: 'nivel ' + emp.level + ' del sistema anterior reconocido como fundamentos del propio oficio'
      });
    });

    /* 3. cursos: los completados ya rindieron en aptitudes (documentado, no
       traducido a nodos); el activo se cancela compensando coste×left/total
       re-estimado con el econCoef vigente — aproximación documentada, el
       importe exacto pagado no se guardaba. */
    (emp.courses || []).forEach(c => {
      const cdef = DEF().COURSES && DEF().COURSES[c.id];
      if (c.done) {
        emp.legacy.coursesDone.push(c.id);
        rep.coursesDone.push(c.id);
      } else if (cdef && c.total > 0) {
        const refund = Math.round(cdef.cost * (econCoef || 1) * (c.left / c.total) * 10) / 10;
        rep.refund = Math.round((rep.refund + refund) * 10) / 10;
        if (!emp.legacy.coursesRefunded) emp.legacy.coursesRefunded = [];
        emp.legacy.coursesRefunded.push({ id: c.id, amount: refund });
      }
    });
    delete emp.courses;

    /* 4. historial sembrado honesto: fichaje de fecha desconocida (así se
       dice, nunca se inventan fechas) y la migración con sus listas */
    emp.history.unshift(
      { ev: null, type: 'fichaje-legado', detail: 'fichaje anterior al registro del club' },
      { ev: ev, type: 'migracion', detail: {
        anchor: rep.anchor, escalera: rep.escalera.slice(),
        untranslated: rep.untranslated.slice(), coursesDone: rep.coursesDone.slice(),
        refund: rep.refund
      } }
    );
    /* 5. salario y contrato: congelados tal cual — no se tocan aquí. */
    return rep;
  }

  /* Versión de la migración del árbol. v1: la traducción inicial de F1.
     v2 (F3.4): la reescritura de anclas de la fusión effect-neutral del
     entrenador de porteros — los saves ya migrados con v1 recorren de nuevo
     la migración para que la NORMALIZACIÓN reescriba sus
     `legacy.porteros.<spec>` muertos a los nodos fusionados vivos; la
     traducción por persona se salta sola por idempotencia (la escalera de
     nivel es reconocimiento del momento de la traducción, nunca retroactiva
     — precedente vigente desde F3.2: los árboles nuevos no regalan
     profundidad a profesionales ya traducidos).
     v3 (F3.5): el mismo recorrido para las fusiones del entrenador juvenil
     y el coordinador de inferiores — los `legacy.entrenador_juvenil.<spec>`
     y `legacy.coord_inferiores.<spec>` de los saves v1/v2 se reescriben a
     sus nodos metodo_<spec> fusionados vivos. La especie tecnico de la
     cantera cableada en esta tanda NO se reancla retroactivamente: quien ya
     estaba traducido la conserva documentada en legacy.untranslated (la
     traducción es reconocimiento del momento, nunca retroactiva); los
     directores tecnico que migren por primera vez sí la anclan bit a bit. */
  const TREE_MIGRATION_VERSION = 3;

  /* Migración global idempotente (S.staffTree.v es la marca; la persona ya
     traducida se salta sola, así el verano entre temporadas — que reconstruye
     el estado sin la marca — no duplica nada). La compensación económica NO
     se aplica aquí: se devuelve en el informe y la asienta league.js, que es
     quien posee el ledger. Cubre staff2 y la bolsa de candidatos persistida. */
  function migrateTreeLegacy(S, econCoef) {
    if (!S || !S.staff2 || !window.STAFFTREE) return null;
    if (S.staffTree && S.staffTree.v >= TREE_MIGRATION_VERSION) return null;
    const ev = typeof S.ev === 'number' ? S.ev : 0;
    const report = {
      employees: [], translated: 0, untranslated: 0, escaleraNodes: 0,
      coursesCompensated: 0, refundTotal: 0,
      normalized: 0, nodesMigrated: 0, deadNodesRemoved: 0, duplicateNodesRemoved: 0,
      researchMigrated: 0, researchCancelled: 0, researchRefundTotal: 0
    };
    const process = emp => {
      const rep = translateLegacyEmployee(emp, econCoef, ev);
      const norm = normalizeTreeEmployee(emp, ev);
      if (!rep && !normalizationTouched(norm)) return;
      const out = rep || {
        role: emp.role, name: emp.name, anchor: null, escalera: [],
        untranslated: [], coursesDone: [], refund: 0
      };
      out.normalization = norm;
      out.researchRefund = norm.researchRefund;
      report.employees.push(out);
      if (rep) {
        report.translated++;
        report.untranslated += rep.untranslated.length;
        report.escaleraNodes += rep.escalera.length;
        if (rep.refund > 0) {
          report.coursesCompensated++;
          report.refundTotal = Math.round((report.refundTotal + rep.refund) * 10) / 10;
        }
      }
      if (normalizationTouched(norm)) report.normalized++;
      report.nodesMigrated += norm.migratedNodes.length;
      report.deadNodesRemoved += norm.deadNodes.length;
      report.duplicateNodesRemoved += norm.duplicateNodes;
      if (norm.researchMigrated) report.researchMigrated++;
      if (norm.researchCancelled) {
        report.researchCancelled++;
        report.researchRefundTotal = Math.round((report.researchRefundTotal + norm.researchRefund) * 10) / 10;
      }
    };
    Object.values(S.staff2).forEach(emp => { if (emp) process(emp); });
    if (S.staffMarket) Object.values(S.staffMarket).forEach(list => {
      (list || []).forEach(emp => { if (emp) process(emp); });
    });
    S.staffTree = { v: TREE_MIGRATION_VERSION, migratedAtEv: ev, report: report };
    return report;
  }

  /* Indemnización por despido: medio año de salario por cada año de contrato
     que quedaba, con suelo de medio año. Duele, como debe. */
  function severance(emp) {
    return Math.round(Math.max(0.5, emp.contractYears * 0.5) * emp.salary * 10) / 10;
  }

  /* Duración de una renovación de empleado (slice 14): 2-3 años,
     determinista por identidad del profesional y verano de la firma. La
     automática y la manual comparten tirada — la vista previa es la verdad
     y el default pasivo deja de depender de Math.random. */
  function renewalYears(emp, year) {
    const src = String((emp && emp.id) || 'emp') + '|ernw|' + String(year || 0);
    const h = window.PCF && PCF.evolution && PCF.evolution.hash
      ? PCF.evolution.hash(src)
      : (() => { let x = 2166136261; for (const c of src) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; })();
    return 2 + (h % 2);
  }

  /* ---------- integración con el juego ---------- */

  /* Calidad de plantel del club a partir de la media de la plantilla:
     un grande (media ~82) genera profesionales de quality ~0.73; un modesto
     (media ~68) de ~0.27. Los clubes grandes parten con mejor estructura. */
  function qualityOf(teamAvg) {
    return clamp((teamAvg - 60) / 30, 0.1, 0.95);
  }

  /* Los 9 roles que el juego usa hoy (data.js): la lista vive en el
     catálogo (STAFFDEF.GAME_ROLES) desde F1 del árbol — aquí se reexporta
     para no romper consumidores. */
  const GAME_ROLES = (DEF().GAME_ROLES || []).slice();

  /* migrateOrInit: si el save no tiene staff2, genera la plantilla inicial
     de empleados con calidad según el club. Vale para partidas nuevas y para
     saves antiguos del sistema plano (staffLevels queda obsoleto).
     El historial de cada titular arranca con la misma entrada honesta que
     la migración de legados siembra en los saves traducidos: su fichaje es
     anterior al registro del club — es la verdad (ya formaban parte de la
     estructura cuando empieza la partida) y la fecha se desconoce, nunca
     se inventa una. Los fichajes posteriores sí quedan fechados en el
     historial (hireStaff/renewStaff de league.js, F4.3). */
  function migrateOrInit(S, teamAvg) {
    if (S.staff2) return false;
    const q = qualityOf(teamAvg);
    S.staff2 = {};
    for (const roleId of GAME_ROLES) {
      const emp = genEmployee(roleId, clamp(q + rnd(-0.12, 0.12), 0.05, 0.98));
      emp.look = genLook(roleId);
      emp.history.push({ ev: null, type: 'fichaje-legado', detail: 'fichaje anterior al registro del club' });
      S.staff2[roleId] = emp;
    }
    return true;
  }

  /* Avatar procedural por empleado: la escena y el oficio son del rol (se
     reconoce al profesional), piel/pelo/ropa varían por persona. */
  const ROLE_LOOK = {
    secretario: { scene: 'office', outfit: 'suit' }, segundo: { scene: 'pitch', outfit: 'tracksuit' },
    medico: { scene: 'clinic', outfit: 'coat' }, financiero: { scene: 'office', outfit: 'suit' },
    ojeador: { scene: 'stadium', outfit: 'sweater' }, preparador: { scene: 'gym', outfit: 'tracksuit' },
    director: { scene: 'office', outfit: 'suit' }, instalaciones: { scene: 'stadium', outfit: 'polo' },
    cantera: { scene: 'pitch', outfit: 'tracksuit' },
    porteros: { scene: 'pitch', outfit: 'tracksuit' }, entrenador_pase: { scene: 'pitch', outfit: 'tracksuit' }, entrenador_entradas: { scene: 'pitch', outfit: 'tracksuit' }, entrenador_remate: { scene: 'pitch', outfit: 'tracksuit' }, entrenador_regate: { scene: 'pitch', outfit: 'tracksuit' }, entrenador_tiro: { scene: 'pitch', outfit: 'tracksuit' },
    /* F5.6: el psicólogo trabaja en el despacho junto al vestuario, no en
       el césped — la lectura honesta del oficio (entrevistas y consulta),
       el mismo look de oficina técnica del analista. */
    psicologo: { scene: 'office', outfit: 'sweater' },
    analista: { scene: 'office', outfit: 'sweater' },
    coord_inferiores: { scene: 'pitch', outfit: 'tracksuit' }, entrenador_juvenil: { scene: 'pitch', outfit: 'tracksuit' },
    fisioterapeuta: { scene: 'clinic', outfit: 'coat' }, rehabilitador: { scene: 'gym', outfit: 'tracksuit' },
    oj_nacional: { scene: 'stadium', outfit: 'sweater' }, oj_internacional: { scene: 'stadium', outfit: 'sweater' },
    oj_juvenil: { scene: 'stadium', outfit: 'sweater' }
  };
  const SKINS = ['#e8b48f', '#d39b76', '#f1c6a6', '#c98d68', '#b97a56', '#e0a882'];
  const HAIRS = ['short', 'side', 'buzz', 'bald'];
  const HAIRCOLORS = ['#4a2f1d', '#1f1a17', '#5a3420', '#2b2118', '#3b2a1e', '#9ca3af', '#b8bcc4'];
  const OUTFITCOLORS = ['#1e2f5c', '#1d4e35', '#111827', '#4b5563', '#78350f', '#7f1d1d'];
  function genLook(roleId) {
    const base = ROLE_LOOK[roleId] || { scene: 'office', outfit: 'suit' };
    return {
      scene: base.scene, outfit: base.outfit,
      skin: pick(SKINS), hair: pick(HAIRS), hairColor: pick(HAIRCOLORS),
      color: pick(OUTFITCOLORS)
    };
  }

  /* lvl5: la escala 1-5 equivalente para los puntos de efecto que ya existían
     (calibrados en el sistema viejo). 0 sin empleado — peor que el peor
     profesional, porque el puesto vacante duele. */
  function lvl5(emp) {
    return emp ? emp.level / 2 : 0;
  }

  /* Envejecimiento al pasar de temporada: +1 año, contrato -1, y las
     noticias de jubilación que toca emitir (avisos 5/3/2/1 y retirada).
     No toca knowledge/research/history: los aprendizajes nunca se oxidan
     y la investigación viva cruza el verano con su empleado (§E6). */
  function ageSeason(empleados) {
    const news = [];
    for (const [roleId, emp] of Object.entries(empleados || {})) {
      if (!emp) continue;
      emp.age += 1;
      if (emp.contractYears > 0) emp.contractYears -= 1;
      const r = retirementNews(emp);
      if (r.retires) news.push({ type: 'retire', role: roleId, emp });
      else if (r.warn) news.push({ type: 'warn', years: r.yearsLeft, role: roleId, emp });
    }
    return news;
  }

  /* Paso de temporada COMPARTIDO del banquillo (§E6, F1.5): una sola
     implementación del verano de los empleados — la usa el offseason real
     de packboot (que serializa el informe para el diario del arranque) y
     el staffSeasonEnd de league.js (que emite las noticias en vivo con las
     mismas plantillas). Envejecer +1 / contrato −1 / retirada al llegar a
     la edad / avisos 5/3/2/1 / expiración: salida libre si el míster marcó
     «no renovar» o renovación automática de 2-3 años (la misma tirada
     determinista de la vista previa manual) con revalúo al nivel presente.
     Lo que NO toca es el árbol: knowledge/research/history cruzan intactos
     — la investigación sigue su curso en la temporada nueva y el verano no
     consume sus semanas (el reloj de la investigación es el calendario de
     liga y en el verano no hay jornadas). Las entradas de retirada y
     salida libre traen el emp vivo: su research sigue accesible para que
     el emisor documente la muerte de la investigación en noticia — lo
     invertido no se reembolsa porque se consumió semana a semana en su
     trabajo (distinto de la extinción por catálogo, donde el club retira
     el plan y sí compensa).
     F2-3 (spec f2-carrera-empleados, regla 1): la temporada en el cargo
     suma oficio — expSeason puntos de experiencia universal al cruzar el
     verano (además de la maduración semanal de trainWeek). Y la negativa
     a renovar del propio profesional (refusedRenew — su decisión tras la
     negociación de subida, no la del míster) se honra como la marca del
     usuario: salida libre al expirar. */
  function seasonPass(empleados, year) {
    const out = { retired: [], warnings: [], renewed: [], exits: [] };
    if (!empleados) return out;
    const expSeason = (DEF().CAREER && DEF().CAREER.expSeason) || 0;
    ageSeason(empleados).forEach(n => {
      if (n.type === 'retire') {
        out.retired.push({ role: n.role, emp: n.emp });
        delete empleados[n.role];
      } else {
        out.warnings.push({ role: n.role, emp: n.emp, years: n.years });
      }
    });
    Object.keys(empleados).forEach(role => {
      const emp = empleados[role];
      if (!emp) return;
      if (expSeason > 0 && emp.univ && typeof emp.univ.experiencia === 'number' && emp.univ.experiencia < 95) {
        emp.univ.experiencia = Math.round(clamp(emp.univ.experiencia + expSeason, 0, 95) * 10) / 10;
        emp.level = levelOf(emp);
      }
      if (emp.contractYears > 0) return;
      if (emp.noRenew || emp.refusedRenew) {
        out.exits.push({ role: role, emp: emp });
        delete empleados[role];
        return;
      }
      emp.contractYears = renewalYears(emp, year);
      emp.salary = salaryOf(emp);
      delete emp.noRenew;
      /* La renovación automática queda apuntada en el historial del
         profesional (F4.3): ocurre en el verano, fuera del calendario de
         jornadas — ev null es la verdad, la pestaña Historial lo lee como
         «entre temporadas» en vez de inventarle una fecha. */
      if (!Array.isArray(emp.history)) emp.history = [];
      emp.history.push({ ev: null, type: 'renovacion', years: emp.contractYears, salary: emp.salary, auto: true });
      out.renewed.push({ role: role, emp: emp, years: emp.contractYears });
    });
    return out;
  }

  window.STAFF = {
    genEmployee: genEmployee, genMarket: genMarket, trainWeek: trainWeek,
    levelOf: levelOf, salaryOf: salaryOf, fxOf: fxOf,
    retirementNews: retirementNews, severance: severance, attrOfFx: attrOfFx,
    renewalYears: renewalYears,
    ageEase: ageEase, qualityOf: qualityOf, migrateOrInit: migrateOrInit,
    genLook: genLook, lvl5: lvl5, ageSeason: ageSeason, seasonPass: seasonPass, GAME_ROLES: GAME_ROLES,
    /* árbol de aprendizajes (F1): motor de efectos tipados, motor de
       investigación y migración effect-neutral de legados */
    effectsOf: effectsOf, effectsTrace: effectsTrace, scaleOf: scaleOf,
    /* affinityMod queda exportado (F4.3): la pestaña Rasgos y talento
       muestra la afinidad innata del profesional con cada característica
       — la misma modulación ±25% de semanas que aplica researchQuote,
       nunca una copia del cálculo */
    affinityMod: affinityMod,
    nodesForRole: nodesForRole, stateOf: stateOf, canStart: canStart,
    researchQuote: researchQuote, startResearch: startResearch,
    cancelResearch: cancelResearch, researchAdvance: researchAdvance,
    migrateTreeLegacy: migrateTreeLegacy
  };

  /* El catálogo del árbol se valida al arrancar (y en tests): si una
     edición futura rompe referencias, ciclos o consumidores, el error sale
     en consola en cuanto carga el motor — nunca en silencio. */
  if (window.STAFFTREE) {
    const errsCat = window.STAFFTREE.validate(window.STAFFDEF);
    if (errsCat.length) console.error('STAFFTREE inválido:\n- ' + errsCat.join('\n- '));
  }
})();
