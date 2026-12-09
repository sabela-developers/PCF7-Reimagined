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
    estadio_mejor: 'organizacion', mantenimiento_barato: 'recursos', obras_eficientes: 'planificacion'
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

  /* Salario en M pts/año: base por nivel con curva suave. */
  function salaryOf(emp) {
    const base = 1.2 * Math.pow(emp.level, 1.6);
    return Math.round(base * 10) / 10;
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

  function trainWeek(emp) {
    const af = ageEase(emp.age);
    for (const a of Object.values(emp.attrs)) {
      if (a.v >= a.pot) continue;
      const dv = a.ease * af * 0.2 * (1 - a.v / a.pot) * rnd(0.7, 1.3);
      a.v = Math.round(clamp(a.v + dv, 0, a.pot) * 10) / 10;
    }
    const u = emp.univ;
    if (u.experiencia < 95) u.experiencia = Math.round((u.experiencia + 0.15 * af) * 10) / 10;
    const nl = levelOf(emp);
    if (nl !== emp.level) {
      emp.level = nl;
      emp.salary = salaryOf(emp);
    }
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

  window.STAFF = {
    genEmployee: genEmployee, genMarket: genMarket, trainWeek: trainWeek,
    levelOf: levelOf, salaryOf: salaryOf, fxOf: fxOf,
    retirementNews: retirementNews, severance: severance, attrOfFx: attrOfFx,
    ageEase: ageEase
  };
})();
