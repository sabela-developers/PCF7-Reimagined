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

  /* Qué característica alimenta cada efecto (tabla explícita). */
  const FX_ATTR = {
    informes_rapidos: 'investigacion', mejores_condiciones: 'negociacion',
    informes_precisos: 'analisis', hallazgos: 'descubrimiento',
    info_rival: 'observacion', entreno_plus: 'entrenamiento',
    moral_plus: 'motivacion', variantes: 'asistencia_tactica',
    lesiones_precisas: 'diagnostico', gestion_medica: 'evaluacion',
    menos_lesiones: 'prevencion', musculares_cortas: 'seguimiento',
    gastos_menores: 'control_gastos', inversiones_rentables: 'inversiones',
    credito_mejor: 'financiacion', prevision: 'planificacion',
    red_eficiente: 'organizacion', mercado_raro: 'deteccion',
    jovenes_mercado: 'evaluacion', medias_precisas: 'evaluacion',
    resistencia_plus: 'resistencia', fuerza_plus: 'fuerza',
    velocidad_plus: 'velocidad', forma_recupera: 'recuperacion',
    fisico_equilibrado: 'resistencia',
    fichajes_mas_baratos: 'negociacion', alertas_plantilla: 'planificacion',
    coherencia: 'evaluacion',
    estadio_mejor: 'organizacion', mantenimiento_barato: 'recursos', obras_eficientes: 'planificacion',
    /* hornada F3.1: porteros, analista de rivales, coordinador de inferiores
       y entrenador juvenil */
    por_reflejos: 'reflejos', por_aereo: 'juego_aereo', por_colocacion: 'colocacion',
    por_pies: 'tecnica', debilidades_rival: 'debilidades',
    coord_tecnica: 'organizacion', coord_equipos: 'organizacion', coord_seguimiento: 'seguimiento_juvenil',
    juv_tecnica: 'tecnica', juv_tactica: 'tactica', juv_fisica: 'desarrollo', juv_equilibrada: 'desarrollo',
    /* hornada F3.2: cuerpo médico. fisio_avanzada comparte rehabilitacion con
       fisio_articular (en empate de potencial manda el orden de tuplas — sesgo
       inmaterial documentado en el plan); prevencion del fisio y
       readaptacion/recuperacion_funcional del rehabilitador alimentan solo el
       nivel, como interpretacion/informes del analista */
    fisio_rapida: 'recuperacion', fisio_muscular: 'tratamiento',
    fisio_articular: 'rehabilitacion', fisio_avanzada: 'rehabilitacion',
    graves_menores: 'rehabilitacion', articular_plus: 'seguimiento',
    /* hornada F3.3: scouting nacional */
    sc_primera: 'conocimiento', sc_inferiores: 'deteccion',
    sc_promesas: 'evaluacion_potencial', sc_veteranos: 'evaluacion_tecnica',
    /* hornada F3.4: scouting internacional — europa es el mercado de
       conocimiento directo, Sudamérica la tierra de las oportunidades,
       África la red de investigación profunda y Asia la evaluación fina */
    sc_europa: 'conocimiento_int', sc_sudamerica: 'oportunidades',
    sc_africa: 'investigacion', sc_asia: 'evaluacion',
    /* hornada F3.5: scouting juvenil — cobertura por deteccion, lectura del
       filial por evaluacion_potencial (compartida con el nacional) y lectura
       de mercado por proyeccion; habilidades alimenta solo el nivel */
    cantera_desconocidos: 'deteccion', potencial_preciso: 'evaluacion_potencial',
    potencial_mercado: 'proyeccion'
  };
  function attrOfFx(fx, def) {
    return FX_ATTR[fx] || def.attrs[0];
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
      hiredWeek: 0,
      courses: []
    };
    emp.level = levelOf(emp);
    emp.salary = salaryOf(emp);
    return emp;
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
    porteros: 32, analista: 34, coord_inferiores: 26, entrenador_juvenil: 28,
    fisioterapeuta: 30, rehabilitador: 28, oj_nacional: 30, oj_internacional: 34, oj_juvenil: 28 };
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

  /* ---------- cursos de formación (F2) ----------
     El curso GUÍA el crecimiento: multiplica el dv natural de las
     características que trabaja mientras dura — nunca inyecta puntos
     planos (el dinero no compra experiencia) y el techo sigue siendo el
     potencial individual (sin mejoras infinitas). Un curso por empleado;
     uno ya completado no se puede repetir (sin explotar acumulación:
     lo que el curso enseñaba ya está aprendido). */
  function activeCourse(emp) {
    return (emp.courses || []).find(c => !c.done) || null;
  }
  function courseBoost(course) {
    const tiers = DEF().COURSE_TIERS || {};
    return (tiers[course.tier] || {}).boost || 2;
  }
  function courseAttrsFor(course, emp) {
    return course.attrs[0] === '*' ? Object.keys(emp.attrs) : course.attrs;
  }
  /* Cursos compatibles con un rol: los de su lista más la formación de
     élite, abierta a todas las profesiones con requisito de nivel. */
  function coursesForRole(roleId) {
    const def = DEF().ROLES[roleId];
    if (!def) return [];
    const list = (def.courses || []).slice();
    if (!list.includes('formacion_elite') && DEF().COURSES.formacion_elite) list.push('formacion_elite');
    return list;
  }
  /* null = inscribible; si no, el motivo: 'en-curso' | 'repetido' | 'nivel' | 'incompatible' */
  function canEnroll(emp, courseId) {
    const def = DEF().ROLES[emp.role];
    const course = DEF().COURSES[courseId];
    if (!def || !course) return 'incompatible';
    if (!coursesForRole(emp.role).includes(courseId)) return 'incompatible';
    if ((emp.courses || []).some(c => c.id === courseId && c.done)) return 'repetido';
    if (activeCourse(emp)) return 'en-curso';
    if (course.minLevel && emp.level < course.minLevel) return 'nivel';
    return null;
  }
  function enroll(emp, courseId) {
    const course = DEF().COURSES[courseId];
    if (!course) return false;
    if (!emp.courses) emp.courses = [];
    emp.courses.push({ id: courseId, left: course.weeks, total: course.weeks, done: false });
    return true;
  }

  function trainWeek(emp) {
    const af = ageEase(emp.age);
    const ac = activeCourse(emp);
    const cdef = ac ? DEF().COURSES[ac.id] : null;
    const cattrs = cdef ? courseAttrsFor(cdef, emp) : null;
    const boost = cdef ? courseBoost(cdef) : 1;
    for (const [k, a] of Object.entries(emp.attrs)) {
      if (a.v >= a.pot) continue;
      const guided = cattrs && cattrs.indexOf(k) >= 0 ? boost : 1;
      const dv = a.ease * af * 0.2 * (1 - a.v / a.pot) * guided * rnd(0.7, 1.3);
      a.v = Math.round(clamp(a.v + dv, 0, a.pot) * 10) / 10;
    }
    const u = emp.univ;
    if (u.experiencia < 95) u.experiencia = Math.round((u.experiencia + 0.15 * af) * 10) / 10;
    const nl = levelOf(emp);
    if (nl !== emp.level) {
      emp.level = nl;
      emp.salary = salaryOf(emp);
    }
    /* La semana cuenta para el curso en curso; al agotarse queda completado
       y se devuelve su id para que la integración emita la noticia. */
    if (ac && cdef) {
      ac.left -= 1;
      if (ac.left <= 0) { ac.done = true; return ac.id; }
    }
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

  /* ---------- efectos vivos sobre el juego ----------
     Mapa fxKey → fuerza 0..1 según la característica que lo alimenta.
     Se recalcula de la plantilla activa: si el empleado se va, el efecto
     desaparece solo. El más fuerte manda; no se apilan en el mismo fx. */
  function fxOf(empleados) {
    const out = {};
    for (const emp of Object.values(empleados || {})) {
      if (!emp) continue;
      const def = DEF().ROLES[emp.role];
      if (!def) continue;
      for (const specId of [emp.spec, emp.spec2].filter(Boolean)) {
        const spec = def.specs[specId];
        if (!spec) continue;
        const rel = attrOfFx(spec.fx, def);
        const strength = emp.attrs[rel] ? emp.attrs[rel].v / 100 : 0.5;
        out[spec.fx] = Math.max(out[spec.fx] || 0, Math.round(strength * 100) / 100);
      }
    }
    return out;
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

  /* Los 9 roles que el juego usa hoy (data.js). F1 = uno por rol. */
  const GAME_ROLES = ['secretario', 'segundo', 'medico', 'financiero', 'ojeador', 'preparador', 'director', 'instalaciones', 'cantera'];

  /* migrateOrInit: si el save no tiene staff2, genera la plantilla inicial
     de empleados con calidad según el club. Vale para partidas nuevas y para
     saves antiguos del sistema plano (staffLevels queda obsoleto). */
  function migrateOrInit(S, teamAvg) {
    if (S.staff2) return false;
    const q = qualityOf(teamAvg);
    S.staff2 = {};
    for (const roleId of GAME_ROLES) {
      const emp = genEmployee(roleId, clamp(q + rnd(-0.12, 0.12), 0.05, 0.98));
      emp.look = genLook(roleId);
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
    porteros: { scene: 'pitch', outfit: 'tracksuit' }, analista: { scene: 'office', outfit: 'sweater' },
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
     noticias de jubilación que toca emitir (avisos 5/3/2/1 y retirada). */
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

  window.STAFF = {
    genEmployee: genEmployee, genMarket: genMarket, trainWeek: trainWeek,
    levelOf: levelOf, salaryOf: salaryOf, fxOf: fxOf,
    retirementNews: retirementNews, severance: severance, attrOfFx: attrOfFx,
    renewalYears: renewalYears,
    ageEase: ageEase, qualityOf: qualityOf, migrateOrInit: migrateOrInit,
    genLook: genLook, lvl5: lvl5, ageSeason: ageSeason, GAME_ROLES: GAME_ROLES,
    activeCourse: activeCourse, canEnroll: canEnroll, enroll: enroll,
    coursesForRole: coursesForRole, courseAttrsFor: courseAttrsFor, courseBoost: courseBoost
  };
})();
