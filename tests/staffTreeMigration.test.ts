/* Contrato de la migración al árbol de aprendizajes (F1, 2026-12-16;
   docs/PENDIENTE-EMPLEADOS §E4): invariante EFFECT-NEUTRAL medido con la
   referencia del fxOf anterior implementada aquí mismo, cirugía de legados
   extremos (nivel 10 con formación de élite activa, nivel 1 pelado, médico
   con specs huérfanos, secretario con todo cableado), compensación del
   curso activo, historial sembrado honesto, idempotencia y motor de
   investigación (una sola activa, cuota con afinidad acotada, cancelación
   con pérdida, completado con historial fechado). */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

declare global {
  interface Window {
    STAFFDEF: any;
    STAFFTREE: any;
    STAFF: any;
  }
}

function loadScript(rel: string) {
  const code = readFileSync(resolve(__dirname, '..', rel), 'utf8');
  (0, eval)(code);
}

beforeAll(() => {
  loadScript('public/js/staffdef.js');
  loadScript('public/js/stafftree.js');
  loadScript('public/js/staff.js');
});

/* Referencia del fxOf ANTERIOR al árbol (spec × característica, máximo por
   clave) implementada tal como estaba — es la vara de medir del invariante:
   lo que el save legado producía antes de migrar. */
function legacyFxOf(empleados: Record<string, any>) {
  const out: Record<string, number> = {};
  for (const emp of Object.values(empleados)) {
    if (!emp) continue;
    const def = window.STAFFDEF.ROLES[emp.role];
    if (!def) continue;
    for (const specId of [emp.spec, emp.spec2].filter(Boolean)) {
      const spec = def.specs[specId as string];
      if (!spec) continue;
      const rel = window.STAFFTREE.FX_ATTR[spec.fx] || def.attrs[0];
      const strength = emp.attrs[rel] ? emp.attrs[rel].v / 100 : 0.5;
      out[spec.fx] = Math.max(out[spec.fx] || 0, Math.round(strength * 100) / 100);
    }
  }
  return out;
}

/* Un empleado en formato LEGADO: se genera con el motor y se le despoja del
   modelo del árbol (knowledge/research/exclusiveChoices/history) — exactamente
   lo que trae un save anterior a F1. */
function legacyEmployee(role: string, spec: string, levelPatch?: number, attrsPatch?: Record<string, number>) {
  const emp = window.STAFF.genEmployee(role, 0.7);
  delete emp.knowledge;
  delete emp.research;
  delete emp.exclusiveChoices;
  delete emp.history;
  delete emp.legacy;
  emp.spec = spec;
  if (levelPatch != null) emp.level = levelPatch;
  if (attrsPatch) {
    for (const [k, v] of Object.entries(attrsPatch)) {
      if (emp.attrs[k]) emp.attrs[k].v = v;
    }
  }
  emp.courses = [];
  return emp;
}

const ECON = 1.2;

function migrar(staff2: Record<string, any>, market?: any) {
  const S: any = { staff2, ev: 7, staffMarket: market || {} };
  const report = window.STAFF.migrateTreeLegacy(S, ECON);
  return { S, report };
}

function fxConConsumidor(map: Record<string, number>) {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(map)) {
    if (window.STAFFTREE.CONSUMER_OF_FX[k]) out[k] = v;
  }
  return out;
}

describe('migración al árbol — invariante effect-neutral (§E4)', () => {
  it('secretario con todo cableado: fx con consumidor idénticos bit a bit', () => {
    for (const spec of ['investigador', 'negociador', 'analista', 'descubridor']) {
      const emp = legacyEmployee('secretario', spec, 6);
      const antes = legacyFxOf({ secretario: emp });
      const { report } = migrar({ secretario: emp });
      const despues = window.STAFF.effectsOf({ secretario: emp });
      expect(report.translated).toBe(1);
      expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
      // el ancla es el nodo compat de su especialidad
      expect(emp.knowledge).toContain(`legacy.secretario.${spec}`);
      // la escalera nunca regala claves nuevas: las del después son las de antes
      expect(Object.keys(despues).sort()).toEqual(Object.keys(antes).sort());
    }
  });

  it('nivel 10 con formación de élite activa: compensación coste×left/total escalada y documentada', () => {
    const emp = legacyEmployee('secretario', 'negociador', 10);
    // formacion_elite: coste 75 base, 24 semanas — activo con 12 restantes
    emp.courses = [
      { id: 'formacion_elite', left: 12, total: 24, done: false },
      { id: 'investigacion_basica', left: 0, total: 2, done: true },
    ];
    const { S, report } = migrar({ secretario: emp });
    const esperado = Math.round(75 * ECON * (12 / 24) * 10) / 10;
    expect(report.refundTotal).toBeCloseTo(esperado, 5);
    expect(emp.legacy.coursesRefunded).toEqual([{ id: 'formacion_elite', amount: esperado }]);
    expect(emp.legacy.coursesDone).toEqual(['investigacion_basica']);
    expect(emp.courses).toBeUndefined();
    // historial: fichaje-legado honesto + migración con listas
    const tipos = emp.history.map((h: any) => h.type);
    expect(tipos).toContain('fichaje-legado');
    expect(tipos).toContain('migracion');
    expect(emp.history[0].ev).toBeNull(); // fecha desconocida declarada, no inventada
    // salario y contrato congelados: el objeto no los toca en absoluto
    expect(typeof emp.salary).toBe('number');
    // la marca es v3 desde F3.5: las fusiones de juvenil/coordinador reescriben anclas
    expect(S.staffTree.v).toBe(3);
  });

  it('nivel 1 pelado: ancla sin escalera, fx preservado exacto', () => {
    const emp = legacyEmployee('ojeador', 'coordinador', 1);
    emp.attrs.organizacion.v = 41;
    const antes = legacyFxOf({ ojeador: emp });
    migrar({ ojeador: emp });
    const despues = window.STAFF.effectsOf({ ojeador: emp });
    expect(despues.red_eficiente).toBeCloseTo(antes.red_eficiente, 10);
    // nivel 1-2: la escalera no reconoce nada
    expect(emp.knowledge).toEqual(['legacy.ojeador.coordinador']);
    expect(emp.history.filter((h: any) => h.type === 'migrado-nivel')).toHaveLength(0);
  });

  it('escalera conservadora: reconoce fundamentos del propio oficio sin fx nuevos', () => {
    // secretario analista nivel 8: su oficio es informes_precisos — la
    // escalera puede reconocer sec.mercado.fundamentos (mismo fx, capado por
    // máximo: el mapa no cambia) pero jamás investigacion/rastreo/negociacion.
    // analisis alto fijado: el ancla (0.70) domina siempre la contribución
    // máxima del fundamentos (0.5) y el reconocimiento es determinista
    const emp = legacyEmployee('secretario', 'analista', 8, { analisis: 70 });
    const antes = legacyFxOf({ secretario: emp });
    migrar({ secretario: emp });
    expect(emp.knowledge).toContain('sec.mercado.fundamentos');
    expect(emp.knowledge).not.toContain('sec.mercado.investigacion');
    expect(emp.knowledge).not.toContain('sec.mercado.rastreo');
    expect(emp.knowledge).not.toContain('sec.mercado.negociacion');
    const despues = window.STAFF.effectsOf({ secretario: emp });
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    const migradoNivel = emp.history.filter((h: any) => h.type === 'migrado-nivel');
    expect(migradoNivel.length).toBeGreaterThanOrEqual(1);
    // secretario NEGOCIADOR nivel 8: ningún nodo piloto cubre solo
    // mejores_condiciones sin regalar otra capacidad → no reconoce nada
    const emp2 = legacyEmployee('secretario', 'negociador', 8);
    migrar({ secretario: emp2 });
    expect(emp2.knowledge).toEqual(['legacy.secretario.negociador']);
  });

  it('effect-neutral con especialidad débil: la escalera jamás refuerza el máximo', () => {
    // regresión medida en smoke-staff-tree H (F3.2): analista con analisis
    // bajo pero experiencia alta — la contribución quality del fundamentos
    // (0.5·calidad) supera al ancla legada (v/100) y el máximo elevaba el
    // efecto 0.29 → 0.30, rompiendo el invariante bit a bit. Con analisis
    // 25 la contribución del fundamentos jamás llega al ancla ni en el
    // peor caso de experiencia: la escalera no reconoce nada y el fx se
    // preserva exacto — reconocer oficio nunca puede reforzarlo
    for (const experiencia of [15, 50, 95]) {
      const emp = legacyEmployee('secretario', 'analista', 8, { analisis: 25 });
      emp.univ.experiencia = experiencia;
      const antes = legacyFxOf({ secretario: emp });
      migrar({ secretario: emp });
      expect(emp.knowledge).toEqual(['legacy.secretario.analista']);
      const despues = window.STAFF.effectsOf({ secretario: emp });
      expect(despues.informes_precisos).toBeCloseTo(0.25, 10);
      expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    }
    // frontera exacta documentada: la contribución del fundamentos es
    // 0.5·(0.45+0.4·attr+0.15·exp) — con analisis 38 ni en el peor caso de
    // experiencia (0.37 redondeado) alcanza al ancla (0.38), así que el
    // reconocimiento vuelve a cualquier experiencia y el mapa no se mueve
    for (const experiencia of [15, 95]) {
      const emp = legacyEmployee('secretario', 'analista', 8, { analisis: 38 });
      emp.univ.experiencia = experiencia;
      const antes = legacyFxOf({ secretario: emp });
      migrar({ secretario: emp });
      expect(emp.knowledge).toContain('sec.mercado.fundamentos');
      const despues = window.STAFF.effectsOf({ secretario: emp });
      expect(despues.informes_precisos).toBeCloseTo(0.38, 10);
      expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    }
  });

  it('médico con specs huérfanos: documentados con motivo, nunca fingidos', () => {
    // diagnóstico sigue huérfano tras F3.3 (no hay decisiones de incertidumbre
    // en vivo que consuman lesiones_precisas): el contrato de la huérfana se
    // pinea con ella — la de prevención dejó de serlo al cablear injuryChance
    const emp = legacyEmployee('medico', 'diagnostico', 7);
    const antes = legacyFxOf({ medico: emp });
    // en el sistema anterior el fx huérfano aparecía en el mapa pero nada lo consumía
    expect(antes.lesiones_precisas).toBeGreaterThan(0);
    const { report } = migrar({ medico: emp });
    const despues = window.STAFF.effectsOf({ medico: emp });
    // no hay efecto que preservar: desaparece del mapa y queda documentado
    expect(despues.lesiones_precisas).toBeUndefined();
    expect(emp.legacy.untranslated).toEqual([
      { spec: 'diagnostico', fx: 'lesiones_precisas', reason: 'sin consumidor en el sistema anterior' },
    ]);
    expect(report.untranslated).toBe(1);
    expect(emp.knowledge).toEqual([]);
    // y el juego no cambia: las claves con consumidor (ninguna) son idénticas
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
  });

  it('médico de prevención legado: ancla bit a bit y escalera viva en su oficio (F3.7)', () => {
    // menos_lesiones cableó injuryChance en F3.3 y en F3.7 el médico tiene
    // árbol propio: la escalera reconoce la cadena de prevención con la
    // misma gramática que la del fisio (guarda estricta — la contribución
    // de cada pieza nunca supera la cobertura del ancla). Con prevencion 70
    // y experiencia 50 la calidad es 0.805 y las tres piezas quedan por
    // debajo del ancla 0.70: la cadena entera se reconoce en la pasada
    const emp = legacyEmployee('medico', 'prevencion', 8, { prevencion: 70 });
    emp.univ.experiencia = 50;
    const antes = legacyFxOf({ medico: emp });
    expect(antes.menos_lesiones).toBeCloseTo(0.70, 10);
    const { report } = migrar({ medico: emp });
    const despues = window.STAFF.effectsOf({ medico: emp });
    expect(emp.knowledge).toEqual([
      'legacy.medico.prevencion',
      'med.prevencion.fundamentos',
      'med.prevencion.vigilancia',
      'med.prevencion.cultura',
    ]);
    expect(report.untranslated).toBe(0);
    expect(emp.legacy.untranslated).toEqual([]);
    expect(despues.menos_lesiones).toBeCloseTo(0.70, 10);
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    // la cadena se reconoce como migrado-nivel, documentada en el historial
    expect(emp.history.filter((h: any) => h.type === 'migrado-nivel')).toHaveLength(3);
    // prevencionista débil: vigilancia ya superaría la cobertura del ancla
    // (0.48 > 0.40) y reconocerla reforzaría el máximo — la cadena se corta
    // en fundamentos, exactamente el precedente del fisio rapida débil
    const debil = legacyEmployee('medico', 'prevencion', 8, { prevencion: 40 });
    debil.univ.experiencia = 50;
    migrar({ medico: debil });
    expect(debil.knowledge).toEqual(['legacy.medico.prevencion', 'med.prevencion.fundamentos']);
    const fxDebil = window.STAFF.effectsOf({ medico: debil });
    expect(fxDebil.menos_lesiones).toBeCloseTo(0.40, 10);
  });

  it('médico deportiva y muscular legados: las especies cableadas en F3.7 se anclan bit a bit con su escalera', () => {
    // deportiva: gestion_medica alimenta injuriesWeek — la cadena del
    // cuerpo médico (organizacion/protocolos/direccion) se reconoce igual
    // que la de prevención; la subcadena muscular JAMÁS entra porque
    // musculares_cortas no es clave de su oficio (guarda de claves)
    const dep = legacyEmployee('medico', 'deportiva', 8, { evaluacion: 70 });
    dep.univ.experiencia = 50;
    const antesDep = legacyFxOf({ medico: dep });
    expect(antesDep.gestion_medica).toBeCloseTo(0.70, 10);
    migrar({ medico: dep });
    expect(dep.knowledge).toEqual([
      'legacy.medico.deportiva',
      'med.cuerpo.organizacion',
      'med.cuerpo.protocolos',
      'med.cuerpo.direccion',
    ]);
    const despuesDep = window.STAFF.effectsOf({ medico: dep });
    expect(despuesDep.gestion_medica).toBeCloseTo(0.70, 10);
    expect(despuesDep.musculares_cortas).toBeUndefined();
    expect(fxConConsumidor(despuesDep)).toEqual(fxConConsumidor(antesDep));
    // muscular: musculares_cortas alimenta scopedRecovery — la subcadena
    // muscular se reconoce y la de gestión queda vetada por la guarda
    const mus = legacyEmployee('medico', 'muscular', 8, { seguimiento: 70 });
    mus.univ.experiencia = 50;
    const antesMus = legacyFxOf({ medico: mus });
    expect(antesMus.musculares_cortas).toBeCloseTo(0.70, 10);
    migrar({ medico: mus });
    expect(mus.knowledge).toEqual([
      'legacy.medico.muscular',
      'med.cuerpo.muscular',
      'med.cuerpo.muscular_profunda',
    ]);
    const despuesMus = window.STAFF.effectsOf({ medico: mus });
    expect(despuesMus.musculares_cortas).toBeCloseTo(0.70, 10);
    expect(despuesMus.gestion_medica).toBeUndefined();
    expect(fxConConsumidor(despuesMus)).toEqual(fxConConsumidor(antesMus));
  });

  it('preparador legado: las cinco especies se anclan bit a bit y la escalera reconoce su oficio (F3.7)', () => {
    // integral fuerte: fisico_equilibrado alimenta el ritmo de trainWeek —
    // la cadena de cargas se reconoce entera con la guarda estricta y las
    // capacidades quedan vetadas por clave (velocidad_plus no la cubre el
    // ancla de un integral: nunca regala capacidades ajenas)
    const emp = legacyEmployee('preparador', 'integral', 8, { resistencia: 70 });
    emp.univ.experiencia = 50;
    const antes = legacyFxOf({ preparador: emp });
    expect(antes.fisico_equilibrado).toBeCloseTo(0.70, 10);
    const { report } = migrar({ preparador: emp });
    expect(report.untranslated).toBe(0);
    expect(emp.knowledge).toEqual([
      'legacy.preparador.integral',
      'prep.cargas.fundamentos',
      'prep.cargas.periodizacion',
      'prep.cargas.direccion',
    ]);
    const despues = window.STAFF.effectsOf({ preparador: emp });
    expect(despues.fisico_equilibrado).toBeCloseTo(0.70, 10);
    expect(despues.velocidad_plus).toBeUndefined();
    expect(despues.fuerza_plus).toBeUndefined();
    expect(despues.resistencia_plus).toBeUndefined();
    expect(despues.forma_recupera).toBeUndefined();
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    // velocidad fuerte: velocidad_plus cubre la cadena de velocidad; el
    // nodo integral queda vetado — exige las tres capacidades de base y
    // produciría claves que el ancla no cubre
    const vel = legacyEmployee('preparador', 'velocidad', 9, { velocidad: 75 });
    vel.univ.experiencia = 50;
    migrar({ preparador: vel });
    expect(vel.knowledge).toEqual([
      'legacy.preparador.velocidad',
      'prep.capacidades.velocidad',
      'prep.capacidades.velocidad_explosiva',
    ]);
    // recuperacion: la cadena de forma se reconoce igual
    const rec = legacyEmployee('preparador', 'recuperacion', 8, { recuperacion: 70 });
    rec.univ.experiencia = 50;
    migrar({ preparador: rec });
    expect(rec.knowledge).toEqual([
      'legacy.preparador.recuperacion',
      'prep.recuperacion.fundamentos',
      'prep.recuperacion.regeneracion',
      'prep.recuperacion.gestion_fatiga',
    ]);
    // resistencia débil: resistencia_especifica superaría el ancla y la
    // cadena se corta en la base — la guarda nunca refuerza el máximo
    const debil = legacyEmployee('preparador', 'resistencia', 8, { resistencia: 40 });
    debil.univ.experiencia = 50;
    migrar({ preparador: debil });
    expect(debil.knowledge).toEqual(['legacy.preparador.resistencia', 'prep.capacidades.resistencia']);
    const fxDebil = window.STAFF.effectsOf({ preparador: debil });
    expect(fxDebil.resistencia_plus).toBeCloseTo(0.40, 10);
  });

  it('escalera del fisio legado: reconoce la cadena de su oficio, jamás claves ajenas', () => {
    // rapida con recuperacion alta nivel 8: el ancla cubre fisio_rapida y la
    // escalera concede fundamentos Y postpartido (la cadena se reconoce en la
    // misma pasada porque el requisito acaba de quedar cubierto) — nunca la
    // dirección, cuyo any exige piezas de claves que el oficio rapida no cubre
    const emp = legacyEmployee('fisioterapeuta', 'rapida', 8, { recuperacion: 70 });
    emp.univ.experiencia = 50;
    const antes = legacyFxOf({ fisioterapeuta: emp });
    migrar({ fisioterapeuta: emp });
    expect(emp.knowledge).toEqual([
      'legacy.fisioterapeuta.rapida',
      'fisio.recuperacion.fundamentos',
      'fisio.recuperacion.postpartido',
    ]);
    const despues = window.STAFF.effectsOf({ fisioterapeuta: emp });
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    // rapida débil: el postpartido ya no entra — su contribución superaría la
    // cobertura del ancla y reconocerlo reforzaría el máximo (regresión F3.2)
    const debil = legacyEmployee('fisioterapeuta', 'rapida', 8, { recuperacion: 40 });
    debil.univ.experiencia = 50;
    migrar({ fisioterapeuta: debil });
    expect(debil.knowledge).toEqual(['legacy.fisioterapeuta.rapida', 'fisio.recuperacion.fundamentos']);
    // especialista muscular/articular/avanzada nivel alto: la escalera queda
    // INERTE — su primera pieza (el piloto de familia) exige fundamentos, que
    // no puede reconocerse porque fisio_rapida no es clave de su oficio
    for (const spec of ['muscular', 'articular', 'avanzada']) {
      const esp = legacyEmployee('fisioterapeuta', spec, 9);
      esp.univ.experiencia = 80;
      migrar({ fisioterapeuta: esp });
      expect(esp.knowledge, spec).toEqual([`legacy.fisioterapeuta.${spec}`]);
    }
  });

  it('escalera del rehabilitador legado: inerte — ninguna pieza del árbol alimenta sus claves de nacimiento', () => {
    // graves_menores/articular_plus las producen solo los nodos compat: la
    // rama compartida alimenta rehab_grave/rehab_articular, claves que el
    // rehabilitador de nacimiento NO cubre — la guarda estricta no reconoce
    // nada ni concede capacidades que el legado no tenía
    for (const spec of ['graves', 'articular']) {
      const emp = legacyEmployee('rehabilitador', spec, 10);
      emp.univ.experiencia = 90;
      const antes = legacyFxOf({ rehabilitador: emp });
      migrar({ rehabilitador: emp });
      expect(emp.knowledge, spec).toEqual([`legacy.rehabilitador.${spec}`]);
      const despues = window.STAFF.effectsOf({ rehabilitador: emp });
      expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    }
  });

  it('idempotencia: la segunda pasada no traduce ni compensa de nuevo', () => {
    const emp = legacyEmployee('secretario', 'negociador', 5);
    emp.courses = [{ id: 'negociacion_profesional', left: 2, total: 4, done: false }];
    const S: any = { staff2: { secretario: emp }, ev: 3 };
    const r1 = window.STAFF.migrateTreeLegacy(S, ECON);
    expect(r1.translated).toBe(1);
    const r2 = window.STAFF.migrateTreeLegacy(S, ECON);
    expect(r2).toBeNull();
    // y aunque la marca desaparezca (verano entre temporadas), la persona ya
    // traducida no se retraduce — la compensación no puede duplicarse
    delete S.staffTree;
    const r3 = window.STAFF.migrateTreeLegacy(S, ECON);
    expect(r3.translated).toBe(0);
    expect(r3.refundTotal).toBe(0);
  });

  it('la bolsa de candidatos persistida también se traduce', () => {
    const cand = legacyEmployee('oj_nacional', 'inferiores', 5);
    const { report } = migrar({}, { oj_nacional: [cand] });
    expect(report.translated).toBe(1);
    expect(cand.knowledge).toContain('legacy.oj_nacional.inferiores');
  });

  it('los empleados nacidos en el modelo nuevo ya traen su oficio (ancla) y no se retraducen', () => {
    const emp = window.STAFF.genEmployee('ojeador', 0.7);
    expect(Array.isArray(emp.knowledge)).toBe(true);
    const esperado = window.STAFFTREE.legacyMap[`ojeador.${emp.spec}`];
    if (esperado) expect(emp.knowledge).toContain(esperado);
    else expect(emp.knowledge).toEqual([]); // spec huérfana: sin efecto que preservar
    const S: any = { staff2: { ojeador: emp }, ev: 0 };
    const r = window.STAFF.migrateTreeLegacy(S, ECON);
    expect(r.translated).toBe(0);
  });

  it('normaliza el estado vivo contra el catálogo: nodeMigrations, ids muertos, duplicados y research', () => {
    const T = window.STAFFTREE;
    T.nodeMigrations['viejo.conocimiento'] = 'oje.red.evaluacion';
    T.nodeMigrations['viejo.research'] = 'oje.red.promesas';
    try {
      const emp = window.STAFF.genEmployee('ojeador', 0.7);
      emp.knowledge = ['oje.red.fundamentos', 'viejo.conocimiento', 'oje.red.fundamentos', 'fantasma.inexistente', 'viejo.conocimiento'];
      emp.research = {
        nodeId: 'viejo.research', totalWeeks: 6, leftWeeks: 4,
        weeklyCost: 2, costTotal: 12, paid: 4, startedEv: 1, pausedByFunds: false
      };
      const sinDestino = window.STAFF.genEmployee('fisioterapeuta', 0.7);
      sinDestino.knowledge = ['fisio.recuperacion.fundamentos'];
      sinDestino.research = {
        nodeId: 'nodo.extinto.sin.sustituto', totalWeeks: 5, leftWeeks: 3,
        weeklyCost: 3, costTotal: 15, paid: 6, startedEv: 1, pausedByFunds: false
      };
      const { report } = migrar({ ojeador: emp, fisioterapeuta: sinDestino });
      expect(report.translated).toBe(0); // no hay retraducción: esto es normalización de saves del árbol
      expect(report.normalized).toBe(2);
      expect(emp.knowledge).toEqual(['oje.red.fundamentos', 'oje.red.evaluacion']);
      expect(emp.research.nodeId).toBe('oje.red.promesas');
      expect(emp.research.paid).toBe(4); // contrato económico intacto
      expect(report.nodesMigrated).toBe(2); // una entrada migrada y su duplicado retirado
      expect(report.deadNodesRemoved).toBe(1);
      expect(report.duplicateNodesRemoved).toBe(2);
      expect(report.researchMigrated).toBe(1);
      expect(sinDestino.research).toBeNull();
      expect(report.researchRefundTotal).toBe(6);
      const cancelada = sinDestino.history.find((h: any) => h.type === 'investigacion-cancelada');
      expect(cancelada.amount).toBe(6);
      expect(cancelada.detail).toContain('sin sustituto');
    } finally {
      delete T.nodeMigrations['viejo.conocimiento'];
      delete T.nodeMigrations['viejo.research'];
    }
  });
});


describe('F3.4 — fusión effect-neutral de las cuatro especies de porteros (matriz C9)', () => {
  /* Las claves de la familia de porteros componen por máximo en el mismo
     consumidor desde siempre: la vara de medir honesta del invariante es el
     máximo de la familia canonicalizado a una sola clave — antes podían
     coexistir varias (spec y spec2 con claves distintas), después todas
     alimentan portero_metodo. El invariante se mide en el consumidor, que
     es donde el juego lee el efecto: mismo número exacto, bit a bit. */
  function canonPorteros(map: Record<string, number>) {
    const fam = ['portero_metodo', 'por_reflejos', 'por_aereo', 'por_colocacion', 'por_pies'];
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(map)) {
      if (fam.indexOf(k) < 0) out[k] = v;
    }
    let max = 0, any = false;
    for (const k of fam) {
      if (typeof map[k] === 'number') { max = Math.max(max, map[k]); any = true; }
    }
    if (any) out.portero_metodo = max;
    return out;
  }

  it('cada especie migra a su nodo fusionado con el efecto intacto bit a bit en el consumidor', () => {
    const attrsDeSpec: Record<string, string> = {
      reflejos: 'reflejos', aereo: 'juego_aereo', colocacion: 'colocacion', pies: 'tecnica',
    };
    for (const [spec, attr] of Object.entries(attrsDeSpec)) {
      const emp = legacyEmployee('porteros', spec, 2, { [attr]: 63 }); // nivel 2: escalera inerte — el test mide la fusión pura del ancla
      const antes = legacyFxOf({ porteros: emp });
      // la especie vieja existía con su clave propia en el sistema anterior
      expect(antes['por_' + spec], spec).toBeCloseTo(0.63, 10);
      migrar({ porteros: emp });
      // la ancla es el nodo FUSIONADO de su especie, nunca el id histórico
      expect(emp.knowledge, spec).toEqual([`legacy.porteros.metodo_${spec}`]);
      const despues = window.STAFF.effectsOf({ porteros: emp });
      // las claves viejas no sobreviven y la unificada carga el mismo número
      expect(despues['por_' + spec]).toBeUndefined();
      expect(despues.portero_metodo).toBeCloseTo(0.63, 10);
      expect(canonPorteros(fxConConsumidor(despues))).toEqual(canonPorteros(fxConConsumidor(antes)));
    }
  });

  it('doble especialidad (spec + spec2): las dos anclas fusionadas componen por máximo igual que antes', () => {
    const emp = legacyEmployee('porteros', 'reflejos', 2, { reflejos: 80, tecnica: 55 }); // nivel 2: escalera inerte — el test mide la fusión, no el reconocimiento
    emp.spec2 = 'pies';
    const antes = legacyFxOf({ porteros: emp });
    // antes convivían dos claves distintas con el máximo mecánico en 0.80
    expect(antes.por_reflejos).toBeCloseTo(0.8, 10);
    expect(antes.por_pies).toBeCloseTo(0.55, 10);
    migrar({ porteros: emp });
    expect(emp.knowledge.sort()).toEqual(['legacy.porteros.metodo_pies', 'legacy.porteros.metodo_reflejos'].sort());
    const despues = window.STAFF.effectsOf({ porteros: emp });
    // después hay UNA clave con el mismo máximo — las dos contribuciones
    // componen exactamente como lo hacían antes en el consumidor
    expect(despues.portero_metodo).toBeCloseTo(0.8, 10);
    const trace = window.STAFF.effectsTrace({ porteros: emp });
    expect((trace.portero_metodo || []).length).toBe(2);
    expect(canonPorteros(fxConConsumidor(despues))).toEqual(canonPorteros(fxConConsumidor(antes)));
  });

  it('escalera del método: el tronco se reconoce por la clave unificada, jamás las especializaciones', () => {
    // especialista fuerte nivel 8: reflejos 75 (ancla 0.75), tecnica 70,
    // colocacion 65, experiencia 60 — fundamentos (0.41), sesiones (0.57) y
    // planificación (0.68 con colocación) quedan por debajo del ancla y la
    // cadena se reconoce entera en la misma pasada; la dirección jamás:
    // su any exige una especialización intermedia que la escalera no puede
    // reconocer (claves nuevas, territorio F3.4 — nunca cubiertas por un legado)
    const emp = legacyEmployee('porteros', 'reflejos', 8, { reflejos: 75, tecnica: 70, colocacion: 65 });
    emp.univ.experiencia = 60;
    const antes = legacyFxOf({ porteros: emp });
    migrar({ porteros: emp });
    expect(emp.knowledge).toEqual([
      'legacy.porteros.metodo_reflejos',
      'por.metodo.fundamentos',
      'por.metodo.sesiones',
      'por.metodo.planificacion',
    ]);
    const despues = window.STAFF.effectsOf({ porteros: emp });
    expect(canonPorteros(fxConConsumidor(despues))).toEqual(canonPorteros(fxConConsumidor(antes)));
    expect(Object.keys(despues).sort()).toEqual(['portero_metodo']);
    // especialista débil nivel 8: sesiones ya superaría el ancla (0.49 > 0.45)
    // — reconocerla reforzaría el máximo, así que solo entra el fundamentos
    const debil = legacyEmployee('porteros', 'reflejos', 8, { reflejos: 45, tecnica: 45, colocacion: 45 });
    debil.univ.experiencia = 50;
    migrar({ porteros: debil });
    expect(debil.knowledge).toEqual(['legacy.porteros.metodo_reflejos', 'por.metodo.fundamentos']);
    const fxDebil = window.STAFF.effectsOf({ porteros: debil });
    expect(fxDebil.portero_metodo).toBeCloseTo(0.45, 10);
  });

  it('la reescritura de anclas corre en saves ya migrados (marca v1) sin retraducir ni compensar', () => {
    // un save migrado en la era v1: el entrenador ya tiene knowledge con los
    // ids compat HISTÓRICOS (muertos en el catálogo de F3.4) y la marca v1 —
    // la v2 recorre la normalización sin tocar la traducción
    const emp = window.STAFF.genEmployee('porteros', 0.7);
    emp.knowledge = ['legacy.porteros.reflejos', 'legacy.porteros.pies'];
    emp.research = null;
    const S: any = { staff2: { porteros: emp }, ev: 9, staffMarket: {}, staffTree: { v: 1, migratedAtEv: 2, report: {} } };
    const rep = window.STAFF.migrateTreeLegacy(S, 1.2);
    expect(rep).toBeTruthy();
    expect(rep.translated).toBe(0); // nadie se retraduce: esto es normalización pura
    expect(rep.refundTotal).toBe(0); // y no hay compensación que duplicar
    expect(rep.normalized).toBe(1);
    expect(rep.nodesMigrated).toBe(2);
    expect(emp.knowledge.sort()).toEqual(['legacy.porteros.metodo_pies', 'legacy.porteros.metodo_reflejos'].sort());
    expect(S.staffTree.v).toBe(3);
    // la segunda pasada ya no corre: la marca v3 es la frontera
    expect(window.STAFF.migrateTreeLegacy(S, 1.2)).toBeNull();
    // y un save v1 sin entrenador de porteros no se entera: nada que reescribir
    const quieto = window.STAFF.genEmployee('secretario', 0.7);
    const S2: any = { staff2: { secretario: quieto }, ev: 9, staffMarket: {}, staffTree: { v: 1, migratedAtEv: 2, report: {} } };
    const rep2 = window.STAFF.migrateTreeLegacy(S2, 1.2);
    expect(rep2.translated).toBe(0);
    expect(rep2.normalized).toBe(0);
    expect(rep2.employees).toHaveLength(0);
    expect(S2.staffTree.v).toBe(3);
  });

  it('el fx del entrenador fusionado se preserva tras la reescritura: mismo número exacto', () => {
    const emp = window.STAFF.genEmployee('porteros', 0.7);
    emp.spec = 'aereo';
    emp.attrs.juego_aereo.v = 71;
    // knowledge como la escribió la migración v1: id histórico de su especie
    emp.knowledge = ['legacy.porteros.aereo'];
    const antes = window.STAFF.effectsOf({ porteros: emp });
    // con el id muerto el efecto ya no se computa — la reescritura lo rescata
    expect(antes.portero_metodo).toBeUndefined();
    const S: any = { staff2: { porteros: emp }, ev: 9, staffMarket: {}, staffTree: { v: 1, migratedAtEv: 2, report: {} } };
    window.STAFF.migrateTreeLegacy(S, 1.2);
    const despues = window.STAFF.effectsOf({ porteros: emp });
    expect(despues.portero_metodo).toBeCloseTo(0.71, 10);
  });
});

describe('F3.5 — fusiones effect-neutral de juvenil y coordinador + cableado de la especie tecnico (matriz C8/C-ANX)', () => {
  /* Las familias componen por máximo en el mismo consumidor desde siempre —
     la vara de medir honesta del invariante es el máximo canonicalizado a
     la clave unificada, exactamente como en porteros: antes podían coexistir
     varias claves (spec y spec2), después todas alimentan la unificada. */
  function canonJuvenil(map: Record<string, number>) {
    const fam = ['juvenil_metodo', 'juv_tecnica', 'juv_tactica', 'juv_fisica', 'juv_equilibrada'];
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(map)) {
      if (fam.indexOf(k) < 0) out[k] = v;
    }
    let max = 0, any = false;
    for (const k of fam) {
      if (typeof map[k] === 'number') { max = Math.max(max, map[k]); any = true; }
    }
    if (any) out.juvenil_metodo = max;
    return out;
  }
  function canonCoord(map: Record<string, number>) {
    const fam = ['coord_estructura', 'coord_tecnica', 'coord_equipos', 'coord_seguimiento'];
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(map)) {
      if (fam.indexOf(k) < 0) out[k] = v;
    }
    let max = 0, any = false;
    for (const k of fam) {
      if (typeof map[k] === 'number') { max = Math.max(max, map[k]); any = true; }
    }
    if (any) out.coord_estructura = max;
    return out;
  }

  it('entrenador_juvenil: cada especie migra a su nodo fusionado con el efecto intacto bit a bit en promote', () => {
    const attrsDeSpec: Record<string, string> = {
      tecnica: 'tecnica', tactica: 'tactica', fisica: 'desarrollo', formativa: 'desarrollo',
    };
    for (const [spec, attr] of Object.entries(attrsDeSpec)) {
      const emp = legacyEmployee('entrenador_juvenil', spec, 2, { [attr]: 63 }); // nivel 2: escalera inerte — fusión pura del ancla
      const antes = legacyFxOf({ entrenador_juvenil: emp });
      expect(antes[window.STAFFDEF.ROLES.entrenador_juvenil.specs[spec].fx], spec).toBeCloseTo(0.63, 10);
      migrar({ entrenador_juvenil: emp });
      expect(emp.knowledge, spec).toEqual([`legacy.entrenador_juvenil.metodo_${spec}`]);
      const despues = window.STAFF.effectsOf({ entrenador_juvenil: emp });
      // las claves viejas no sobreviven y la unificada carga el mismo número
      expect(despues.juv_tecnica).toBeUndefined();
      expect(despues.juv_tactica).toBeUndefined();
      expect(despues.juv_fisica).toBeUndefined();
      expect(despues.juv_equilibrada).toBeUndefined();
      expect(despues.juvenil_metodo).toBeCloseTo(0.63, 10);
      expect(canonJuvenil(fxConConsumidor(despues))).toEqual(canonJuvenil(fxConConsumidor(antes)));
    }
  });

  it('entrenador_juvenil doble especie (tecnica + formativa): las dos anclas fusionadas componen por máximo igual que antes', () => {
    const emp = legacyEmployee('entrenador_juvenil', 'tecnica', 2, { tecnica: 80, desarrollo: 55 }); // nivel 2: escalera inerte
    emp.spec2 = 'formativa';
    const antes = legacyFxOf({ entrenador_juvenil: emp });
    expect(antes.juv_tecnica).toBeCloseTo(0.8, 10);
    expect(antes.juv_equilibrada).toBeCloseTo(0.55, 10);
    migrar({ entrenador_juvenil: emp });
    expect(emp.knowledge.sort()).toEqual(['legacy.entrenador_juvenil.metodo_formativa', 'legacy.entrenador_juvenil.metodo_tecnica'].sort());
    const despues = window.STAFF.effectsOf({ entrenador_juvenil: emp });
    expect(despues.juvenil_metodo).toBeCloseTo(0.8, 10);
    const trace = window.STAFF.effectsTrace({ entrenador_juvenil: emp });
    expect((trace.juvenil_metodo || []).length).toBe(2);
    expect(canonJuvenil(fxConConsumidor(despues))).toEqual(canonJuvenil(fxConConsumidor(antes)));
  });

  it('escalera del juvenil: el tronco del método se reconoce por la clave unificada, jamás las ramas de dimensión', () => {
    // especialista fuerte nivel 8: tecnica 75 (ancla 0.75), desarrollo 75,
    // tactica 65, experiencia 60 — fundamentos (0.42), sesiones (0.59) y
    // planificación (0.68 con táctica) quedan por debajo del ancla y la
    // cadena se reconoce entera en la misma pasada; la dirección jamás:
    // su any exige un apoyo intermedio de rama de dimensión (claves nuevas,
    // territorio F3.5 — nunca cubierto por un legado)
    const emp = legacyEmployee('entrenador_juvenil', 'tecnica', 8, { tecnica: 75, desarrollo: 75, tactica: 65 });
    emp.univ.experiencia = 60;
    const antes = legacyFxOf({ entrenador_juvenil: emp });
    migrar({ entrenador_juvenil: emp });
    expect(emp.knowledge).toEqual([
      'legacy.entrenador_juvenil.metodo_tecnica',
      'juv.metodo.fundamentos',
      'juv.metodo.sesiones',
      'juv.metodo.planificacion',
    ]);
    const despues = window.STAFF.effectsOf({ entrenador_juvenil: emp });
    expect(canonJuvenil(fxConConsumidor(despues))).toEqual(canonJuvenil(fxConConsumidor(antes)));
    expect(Object.keys(despues).sort()).toEqual(['juvenil_metodo']);
    // especialista débil nivel 8: sesiones ya superaría el ancla — solo fundamentos
    const debil = legacyEmployee('entrenador_juvenil', 'tecnica', 8, { tecnica: 45, desarrollo: 45, tactica: 45 });
    debil.univ.experiencia = 50;
    migrar({ entrenador_juvenil: debil });
    expect(debil.knowledge).toEqual(['legacy.entrenador_juvenil.metodo_tecnica', 'juv.metodo.fundamentos']);
    const fxDebil = window.STAFF.effectsOf({ entrenador_juvenil: debil });
    expect(fxDebil.juvenil_metodo).toBeCloseTo(0.45, 10);
  });

  it('coord_inferiores: cada especie migra a su nodo fusionado con el efecto intacto bit a bit en trainWeek', () => {
    const attrsDeSpec: Record<string, string> = {
      tecnica: 'organizacion', equipos: 'organizacion', seguimiento: 'seguimiento_juvenil',
    };
    for (const [spec, attr] of Object.entries(attrsDeSpec)) {
      const emp = legacyEmployee('coord_inferiores', spec, 2, { [attr]: 63 }); // nivel 2: escalera inerte
      const antes = legacyFxOf({ coord_inferiores: emp });
      expect(antes['coord_' + spec], spec).toBeCloseTo(0.63, 10);
      migrar({ coord_inferiores: emp });
      expect(emp.knowledge, spec).toEqual([`legacy.coord_inferiores.metodo_${spec}`]);
      const despues = window.STAFF.effectsOf({ coord_inferiores: emp });
      expect(despues.coord_tecnica).toBeUndefined();
      expect(despues.coord_equipos).toBeUndefined();
      expect(despues.coord_seguimiento).toBeUndefined();
      expect(despues.coord_estructura).toBeCloseTo(0.63, 10);
      expect(canonCoord(fxConConsumidor(despues))).toEqual(canonCoord(fxConConsumidor(antes)));
    }
  });

  it('coord_inferiores doble especie (tecnica + seguimiento): máximo exacto en la clave unificada', () => {
    const emp = legacyEmployee('coord_inferiores', 'tecnica', 2, { organizacion: 80, seguimiento_juvenil: 55 }); // nivel 2: escalera inerte
    emp.spec2 = 'seguimiento';
    const antes = legacyFxOf({ coord_inferiores: emp });
    expect(antes.coord_tecnica).toBeCloseTo(0.8, 10);
    expect(antes.coord_seguimiento).toBeCloseTo(0.55, 10);
    migrar({ coord_inferiores: emp });
    expect(emp.knowledge.sort()).toEqual(['legacy.coord_inferiores.metodo_seguimiento', 'legacy.coord_inferiores.metodo_tecnica'].sort());
    const despues = window.STAFF.effectsOf({ coord_inferiores: emp });
    expect(despues.coord_estructura).toBeCloseTo(0.8, 10);
    expect(canonCoord(fxConConsumidor(despues))).toEqual(canonCoord(fxConConsumidor(antes)));
  });

  it('escalera del coordinador: el tronco de la estructura se reconoce por la clave unificada', () => {
    // fuerte nivel 8: seguimiento 75 (ancla), organizacion 75, planificacion
    // 65, experiencia 60 — fundamentos (0.42), transiciones (0.59) y
    // planificación (0.68) entran; la dirección jamás (0.76 > 0.75 y su any
    // exige la posicional compartida — clave nueva)
    const emp = legacyEmployee('coord_inferiores', 'seguimiento', 8, { seguimiento_juvenil: 75, organizacion: 75, planificacion: 65 });
    emp.univ.experiencia = 60;
    const antes = legacyFxOf({ coord_inferiores: emp });
    migrar({ coord_inferiores: emp });
    expect(emp.knowledge).toEqual([
      'legacy.coord_inferiores.metodo_seguimiento',
      'coord.estructura.fundamentos',
      'coord.estructura.transiciones',
      'coord.estructura.planificacion',
    ]);
    const despues = window.STAFF.effectsOf({ coord_inferiores: emp });
    expect(canonCoord(fxConConsumidor(despues))).toEqual(canonCoord(fxConConsumidor(antes)));
    expect(Object.keys(despues).sort()).toEqual(['coord_estructura']);
  });

  it('cantera: la especie tecnico se ancla bit a bit con filial_tecnica cableada (precedente medico.prevencion)', () => {
    // en el sistema anterior el fx se producía escalando sobre el fallback
    // attrs[0] (organizacion_cantera — filial_tecnica no tenía entrada en
    // FX_ATTR) aunque nada lo consumiera; ahora que tiene consumidor real la
    // migración lo preserva con exactamente esa resolución
    const emp = legacyEmployee('cantera', 'tecnico', 2, { organizacion_cantera: 68 }); // nivel 2: escalera inerte
    const antes = legacyFxOf({ cantera: emp });
    expect(antes.filial_tecnica).toBeCloseTo(0.68, 10);
    migrar({ cantera: emp });
    expect(emp.knowledge).toEqual(['legacy.cantera.tecnico']);
    const despues = window.STAFF.effectsOf({ cantera: emp });
    expect(despues.filial_tecnica).toBeCloseTo(0.68, 10);
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
  });

  it('cantera: descubridor y organizador siguen huérfanos documentados — no se fingen', () => {
    for (const spec of ['descubridor', 'organizador']) {
      const emp = legacyEmployee('cantera', spec, 2);
      migrar({ cantera: emp });
      // sin ancla: no hay efecto honesto que preservar — composición para
      // calidad (territorio bit a bit del mundo) y eficiencia es el mismo
      // efecto que evolución con otro nombre (renombrar, prohibido)
      expect(emp.knowledge).toEqual([]);
      expect(emp.legacy.untranslated).toHaveLength(1);
      expect(emp.legacy.untranslated[0].spec).toBe(spec);
      expect(emp.legacy.untranslated[0].reason).toContain('sin consumidor');
    }
  });

  it('escalera de la cantera: formador reconoce el tronco de evolución y tecnico el de currículum, con guarda estricta', () => {
    // formador fuerte nivel 8: organizacion_cantera 80 (ancla 0.80 — el
    // fallback attrs[0] documentado de filial_evolucion), formacion 75,
    // planificacion_juvenil 65, experiencia 60 — fundamentos (0.42), plan
    // (0.56) y planificación (0.68 con org) entran; la dirección jamás
    const emp = legacyEmployee('cantera', 'formador', 8, { organizacion_cantera: 80, formacion: 75, planificacion_juvenil: 65 });
    emp.univ.experiencia = 60;
    const antes = legacyFxOf({ cantera: emp });
    migrar({ cantera: emp });
    expect(emp.knowledge).toEqual([
      'legacy.cantera.formador',
      'cant.evolucion.fundamentos',
      'cant.evolucion.plan',
      'cant.evolucion.planificacion',
    ]);
    const despues = window.STAFF.effectsOf({ cantera: emp });
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    expect(Object.keys(despues).sort()).toEqual(['filial_evolucion']);
    // tecnico fuerte nivel 8: la rama de currículum se reconoce ENTERA por
    // filial_tecnica — con formacion 78 las tres piezas quedan por debajo
    // del ancla 0.80 (curriculum 0.43, identidad 0.60, sello 0.68) y las
    // tres entran en la misma pasada (tres piezas a nivel 8)
    const tec = legacyEmployee('cantera', 'tecnico', 8, { organizacion_cantera: 80, formacion: 78 });
    tec.univ.experiencia = 60;
    migrar({ cantera: tec });
    expect(tec.knowledge).toEqual([
      'legacy.cantera.tecnico',
      'cant.tecnica.curriculum',
      'cant.tecnica.identidad',
      'cant.tecnica.sello',
    ]);
    const fxTec = window.STAFF.effectsOf({ cantera: tec });
    expect(fxTec.filial_tecnica).toBeCloseTo(0.8, 10);
    // tecnico débil nivel 8: identidad ya superaría el ancla — solo curriculum
    const debil = legacyEmployee('cantera', 'tecnico', 8, { organizacion_cantera: 50, formacion: 50 });
    debil.univ.experiencia = 50;
    migrar({ cantera: debil });
    expect(debil.knowledge).toEqual(['legacy.cantera.tecnico', 'cant.tecnica.curriculum']);
    const fxDebil = window.STAFF.effectsOf({ cantera: debil });
    expect(fxDebil.filial_tecnica).toBeCloseTo(0.5, 10);
  });

  it('la reescritura de anclas corre en saves v1/v2 sin retraducir ni compensar (marca v3)', () => {
    // save migrado en la era v2: juvenil y coordinador ya traducidos con los
    // ids compat HISTÓRICOS (muertos en el catálogo de F3.5) — la v3 recorre
    // la normalización sin tocar la traducción
    const juv = window.STAFF.genEmployee('entrenador_juvenil', 0.7);
    juv.spec = 'fisica';
    juv.attrs.desarrollo.v = 71;
    juv.knowledge = ['legacy.entrenador_juvenil.fisica'];
    juv.research = null;
    const coord = window.STAFF.genEmployee('coord_inferiores', 0.7);
    coord.knowledge = ['legacy.coord_inferiores.equipos'];
    coord.research = null;
    const S: any = { staff2: { entrenador_juvenil: juv, coord_inferiores: coord }, ev: 9, staffMarket: {}, staffTree: { v: 2, migratedAtEv: 2, report: {} } };
    const rep = window.STAFF.migrateTreeLegacy(S, 1.2);
    expect(rep).toBeTruthy();
    expect(rep.translated).toBe(0); // nadie se retraduce: normalización pura
    expect(rep.refundTotal).toBe(0);
    expect(rep.nodesMigrated).toBe(2);
    expect(juv.knowledge).toEqual(['legacy.entrenador_juvenil.metodo_fisica']);
    expect(coord.knowledge).toEqual(['legacy.coord_inferiores.metodo_equipos']);
    expect(S.staffTree.v).toBe(3);
    // el efecto rescatado es el número exacto de siempre
    const despues = window.STAFF.effectsOf({ entrenador_juvenil: juv });
    expect(despues.juvenil_metodo).toBeCloseTo(0.71, 10);
    // la segunda pasada ya no corre: la marca v3 es la frontera
    expect(window.STAFF.migrateTreeLegacy(S, 1.2)).toBeNull();
  });

  it('la especie tecnico NO se reancla retroactivamente en quien ya estaba traducido (contrato del momento)', () => {
    // director tecnico ya traducido en la era v2: su especie era huérfana
    // entonces y quedó documentada — la v3 cablea el consumidor pero la
    // traducción es reconocimiento del momento, nunca retroactivo
    const emp = window.STAFF.genEmployee('cantera', 0.7);
    emp.spec = 'tecnico';
    emp.knowledge = []; // traducido sin ancla: la especie no tenía consumidor
    emp.legacy = { spec: 'tecnico', level: 5, coursesDone: [], untranslated: [{ spec: 'tecnico', fx: 'filial_tecnica', reason: 'sin consumidor en el sistema anterior' }] };
    emp.research = null;
    const S: any = { staff2: { cantera: emp }, ev: 9, staffMarket: {}, staffTree: { v: 2, migratedAtEv: 2, report: {} } };
    const rep = window.STAFF.migrateTreeLegacy(S, 1.2);
    expect(rep.translated).toBe(0);
    expect(emp.knowledge).toEqual([]); // jamás regalado a posteriori
    const despues = window.STAFF.effectsOf({ cantera: emp });
    expect(despues.filial_tecnica).toBeUndefined();
  });
});

describe('motor de investigación (§E2)', () => {
  it('una sola activa, requisitos y estados honestos', () => {
    const emp = window.STAFF.genEmployee('secretario', 0.7);
    // sin fundamentos no se puede investigar la segunda capa
    expect(window.STAFF.stateOf(emp, 'sec.mercado.investigacion')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'sec.mercado.fundamentos')).toBe('available');
    expect(window.STAFF.canStart(emp, 'sec.mercado.fundamentos')).toBeNull();
    expect(window.STAFF.startResearch(emp, 'sec.mercado.fundamentos', ECON, 3)).toBe(true);
    // una sola activa: el propio nodo es in-progress…
    expect(window.STAFF.canStart(emp, 'sec.mercado.fundamentos')).toBe('in-progress');
    expect(emp.research.leftWeeks).toBe(emp.research.totalWeeks);
    // …y cualquier OTRO nodo investigable queda vetado mientras haya una
    // activa (invariante dura del doc 03): la vía honesta es cancelar primero
    emp.knowledge.push('sec.mercado.fundamentos');
    emp.research.nodeId = 'sec.mercado.investigacion';
    expect(window.STAFF.stateOf(emp, 'sec.mercado.rastreo')).toBe('available');
    expect(window.STAFF.canStart(emp, 'sec.mercado.rastreo')).toBe('in-progress');
    expect(window.STAFF.startResearch(emp, 'sec.mercado.rastreo', ECON, 4)).toBe(false);
    expect(emp.research.nodeId).toBe('sec.mercado.investigacion');
    // los compat no se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.secretario.analista')).not.toBeNull();
  });

  it('la afinidad modula las semanas acotada al ±25% y el dinero nunca las reduce', () => {
    const emp = window.STAFF.genEmployee('secretario', 0.7);
    emp.attrs.analisis = { v: 50, pot: 99, ease: 1.4 };
    const qMax = window.STAFF.researchQuote(emp, 'sec.mercado.fundamentos', 1);
    emp.attrs.analisis = { v: 50, pot: 40, ease: 0.6 };
    const qMin = window.STAFF.researchQuote(emp, 'sec.mercado.fundamentos', 1);
    expect(qMax.mod).toBeCloseTo(0.25, 5);
    expect(qMin.mod).toBeCloseTo(-0.25, 5);
    expect(qMax.weeks).toBeLessThan(qMin.weeks);
    // la cuota semanal no depende de la afinidad: el tiempo es el dinero
    expect(qMax.weekly).toBeCloseTo(qMin.weekly, 5);
    expect(qMax.total).toBeLessThan(qMin.total);
  });

  it('completar entrega el nodo con historial fechado y desbloquea la cadena', () => {
    const emp = window.STAFF.genEmployee('secretario', 0.7);
    window.STAFF.startResearch(emp, 'sec.mercado.fundamentos', ECON, 3);
    let fin = null;
    for (let i = 0; i < 20 && !fin; i++) fin = window.STAFF.researchAdvance(emp, 4 + i);
    expect(fin).toBe('sec.mercado.fundamentos');
    expect(emp.knowledge).toContain('sec.mercado.fundamentos');
    expect(emp.research).toBeNull();
    expect(window.STAFF.stateOf(emp, 'sec.mercado.investigacion')).toBe('available');
    const aprendizaje = emp.history.find((h: any) => h.type === 'aprendizaje');
    expect(aprendizaje.nodeId).toBe('sec.mercado.fundamentos');
    expect(typeof aprendizaje.ev).toBe('number');
    // nunca se desaprende: completado no se puede volver a investigar
    expect(window.STAFF.canStart(emp, 'sec.mercado.fundamentos')).toBe('acquired');
    // y el efecto aparece en vivo en el mapa
    const fx = window.STAFF.effectsOf({ secretario: emp });
    expect(fx.informes_precisos).toBeGreaterThan(0);
    const trace = window.STAFF.effectsTrace({ secretario: emp });
    expect(trace.informes_precisos.some((t: any) => t.node === 'sec.mercado.fundamentos')).toBe(true);
  });

  it('cancelar pierde progreso y lo pagado, y el nodo vuelve a estar disponible', () => {
    const emp = window.STAFF.genEmployee('secretario', 0.7);
    window.STAFF.startResearch(emp, 'sec.mercado.fundamentos', ECON, 3);
    emp.research.paid = 6.5;
    window.STAFF.researchAdvance(emp, 4);
    const out = window.STAFF.cancelResearch(emp, 5);
    expect(out.nodeId).toBe('sec.mercado.fundamentos');
    expect(out.paid).toBe(6.5);
    expect(emp.research).toBeNull();
    expect(emp.knowledge).not.toContain('sec.mercado.fundamentos');
    expect(window.STAFF.canStart(emp, 'sec.mercado.fundamentos')).toBeNull();
    const cancelada = emp.history.find((h: any) => h.type === 'investigacion-cancelada');
    expect(cancelada.amount).toBe(6.5);
  });

  it('la magnitud de un nodo investigado escala por calidad, nunca por legacyAttr', () => {
    const emp = window.STAFF.genEmployee('secretario', 0.7);
    emp.knowledge = [];
    window.STAFF.startResearch(emp, 'sec.mercado.fundamentos', ECON, 0);
    let fin = null;
    for (let i = 0; i < 20 && !fin; i++) fin = window.STAFF.researchAdvance(emp, i);
    const fx = window.STAFF.effectsOf({ secretario: emp });
    // quality = 0.45+0.4·attr+0.15·experiencia acotado — magnitud 0.5 × quality
    const a = emp.attrs.analisis;
    const esperado = Math.round(0.5 * Math.min(1, 0.45 + 0.4 * (a.v / 100) + 0.15 * (emp.univ.experiencia / 100)) * 100) / 100;
    expect(fx.informes_precisos).toBeCloseTo(esperado, 5);
    expect(fx.informes_precisos).toBeLessThanOrEqual(0.5);
  });
});

describe('F3.6 — migración de las especies del segundo entrenador (matriz C1)', () => {
  it('analista_tactico: ancla bit a bit con info_rival (consumidor real desde siempre), sin fusión', () => {
    const emp = legacyEmployee('segundo', 'analista_tactico', 2, { observacion: 63 }); // nivel 2: escalera inerte
    const antes = legacyFxOf({ segundo: emp });
    expect(antes.info_rival).toBeCloseTo(0.63, 10);
    migrar({ segundo: emp });
    expect(emp.knowledge).toEqual(['legacy.segundo.analista_tactico']);
    const despues = window.STAFF.effectsOf({ segundo: emp });
    expect(despues.info_rival).toBeCloseTo(0.63, 10);
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
  });

  it('la escalera de nivel es INERTE en este árbol por construcción: ni el analista de élite reconoce piezas', () => {
    // analista nivel 10 con todo fuerte: observacion 90 (ancla 0.90),
    // asistencia/entrenamiento 85, experiencia 90. En las plazas anteriores
    // la escalera reconocía los fundamentos por debajo del ancla — aquí
    // JAMÁS: cada nodo del árbol produce una clave asesor_* que no existía
    // en el sistema anterior, y la guarda estricta exige TODOS los efectos
    // cubiertos en clave y magnitud. Incluso las piezas de seg.rival — que
    // sí producen info_rival — llevan asesor_analisis de compañera y quedan
    // vetadas por ella. El oficio del legado vive en su ancla y en la vía
    // spec de la cobertura; la profundidad del árbol es territorio de
    // investigación, nunca de regalo retroactivo (precedente F3.2-F3.5).
    const emp = legacyEmployee('segundo', 'analista_tactico', 10, { observacion: 90, asistencia_tactica: 85, entrenamiento: 85 });
    emp.univ.experiencia = 90;
    const antes = legacyFxOf({ segundo: emp });
    migrar({ segundo: emp });
    expect(emp.knowledge).toEqual(['legacy.segundo.analista_tactico']);
    const despues = window.STAFF.effectsOf({ segundo: emp });
    expect(despues.asesor_metodo).toBeUndefined();
    expect(despues.asesor_analisis).toBeUndefined();
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    // la traza lo confirma: info_rival la produce solo el ancla
    const trace = window.STAFF.effectsTrace({ segundo: emp });
    expect((trace.info_rival || []).length).toBe(1);
    expect(trace.info_rival[0].node).toBe('legacy.segundo.analista_tactico');
  });

  it('ayudante y estratega: huérfanos documentados sin ancla — su efecto real era la cobertura, que viaja en el spec', () => {
    for (const spec of ['ayudante', 'estratega']) {
      const emp = legacyEmployee('segundo', spec, 6);
      const antes = legacyFxOf({ segundo: emp });
      // en el sistema anterior su fx (entreno_plus/variantes) se producía
      // pero NADA lo consumía — fxConConsumidor lo filtra en los dos lados
      expect(fxConConsumidor(antes)).toEqual({});
      migrar({ segundo: emp });
      expect(emp.knowledge).toEqual([]);
      expect(emp.legacy.untranslated).toHaveLength(1);
      expect(emp.legacy.untranslated[0].spec).toBe(spec);
      expect(emp.legacy.untranslated[0].reason).toContain('sin consumidor');
      // la continuidad de cobertura del asesor: el spec sobrevive a la
      // migración como identidad de origen — la vía de siempre sigue leyendo
      // emp.spec en tacpro (ayudante→desarrollo, estratega→ofensiva)
      expect(emp.spec).toBe(spec);
      const despues = window.STAFF.effectsOf({ segundo: emp });
      expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    }
  });

  it('motivador: huérfano documentado como los demás — nunca tuvo efecto alguno que preservar', () => {
    const emp = legacyEmployee('segundo', 'motivador', 7);
    migrar({ segundo: emp });
    expect(emp.knowledge).toEqual([]);
    expect(emp.legacy.untranslated).toHaveLength(1);
    expect(emp.legacy.untranslated[0].spec).toBe('motivador');
    expect(emp.legacy.untranslated[0].fx).toBe('moral_plus');
    expect(emp.spec).toBe('motivador'); // la ficha legada sigue diciendo lo que era
  });

  it('el fichaje nuevo de analista nace con su ancla sembrada y produce info_rival desde el primer día', () => {
    // seedBirthTree: el profesional llega sabiendo su oficio — mismo efecto
    // que en el sistema anterior, ni una gota más de profundidad
    for (let i = 0; i < 60; i++) {
      const emp = window.STAFF.genEmployee('segundo', 0.8);
      if (emp.spec !== 'analista_tactico') continue;
      expect(emp.knowledge).toEqual(['legacy.segundo.analista_tactico']);
      const fx = window.STAFF.effectsOf({ segundo: emp });
      expect(fx.info_rival).toBeCloseTo(emp.attrs.observacion.v / 100, 10);
      // y jamás nace con claves asesor_*: esas son solo de investigación
      expect(fx.asesor_metodo).toBeUndefined();
      expect(fx.asesor_analisis).toBeUndefined();
      return; // un caso basta: el camino es determinista por construcción
    }
    throw new Error('la generación no produjo ningún analista en 60 intentos — sospechoso');
  });

  it('los fichajes nuevos de ayudante/estratega nacen sin conocimiento: su especie nunca tuvo efecto que sembrar', () => {
    const vistos: Record<string, boolean> = {};
    for (let i = 0; i < 200 && !(vistos.ayudante && vistos.estratega); i++) {
      const emp = window.STAFF.genEmployee('segundo', 0.6);
      if (emp.spec === 'ayudante' || emp.spec === 'estratega') {
        vistos[emp.spec] = true;
        expect(emp.knowledge).toEqual([]);
        const fx = window.STAFF.effectsOf({ segundo: emp });
        expect(Object.keys(fx)).toEqual([]);
      }
    }
    expect(vistos.ayudante).toBe(true);
    expect(vistos.estratega).toBe(true);
  });
});

describe('F3.8 — migración de dirección deportiva, economía, instalaciones y análisis de rivales', () => {
  it('director negociador legado: ancla bit a bit y la escalera reconoce la cadena de mercado con guarda estricta', () => {
    // negociacion 70, experiencia 50 → calidad 0.805: las tres piezas de la
    // cadena (0.40/0.56/0.68 de contribución) quedan por debajo del ancla
    // 0.70 y se reconocen en la misma pasada — el efecto no se mueve ni un
    // decimal porque el máximo lo manda el ancla
    const emp = legacyEmployee('director', 'negociador', 8, { negociacion: 70 });
    emp.univ.experiencia = 50;
    const antes = legacyFxOf({ director: emp });
    expect(antes.fichajes_mas_baratos).toBeCloseTo(0.70, 10);
    const { report } = migrar({ director: emp });
    expect(report.untranslated).toBe(0);
    expect(emp.knowledge).toEqual([
      'legacy.director.negociador',
      'dir.mercado.negociacion',
      'dir.mercado.representantes',
      'dir.mercado.direccion',
    ]);
    const despues = window.STAFF.effectsOf({ director: emp });
    expect(despues.fichajes_mas_baratos).toBeCloseTo(0.70, 10);
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    expect(emp.history.filter((h: any) => h.type === 'migrado-nivel')).toHaveLength(3);
    // negociador débil: la contribución de representantes (0.56) superaría
    // la cobertura del ancla (0.40) — la cadena se corta exactamente en el
    // fundamentos, que empata al ancla en la frontera (0.40 ≤ 0.40)
    const debil = legacyEmployee('director', 'negociador', 8, { negociacion: 40 });
    debil.univ.experiencia = 50;
    migrar({ director: debil });
    expect(debil.knowledge).toEqual(['legacy.director.negociador', 'dir.mercado.negociacion']);
    const fxDebil = window.STAFF.effectsOf({ director: debil });
    expect(fxDebil.fichajes_mas_baratos).toBeCloseTo(0.40, 10);
    // negociador nivel medio (5-6): la escalera concede solo dos piezas —
    // la cadena se reconoce en orden, nunca salta al avanzado
    const medio = legacyEmployee('director', 'negociador', 5, { negociacion: 70 });
    medio.univ.experiencia = 50;
    migrar({ director: medio });
    expect(medio.knowledge).toEqual([
      'legacy.director.negociador',
      'dir.mercado.negociacion',
      'dir.mercado.representantes',
    ]);
  });

  it('director planificador/constructor legados: huérfanos documentados sin ancla y escalera inerte', () => {
    // alertas_plantilla y coherencia no tienen consumidor honesto hoy: el
    // legado se documenta, no se finge — y como fichajes_mas_baratos no es
    // clave de su oficio, la guarda de claves veta la cadena de mercado
    for (const spec of ['planificador', 'constructor']) {
      const emp = legacyEmployee('director', spec, 9);
      emp.univ.experiencia = 90;
      const antes = legacyFxOf({ director: emp });
      expect(fxConConsumidor(antes)).toEqual({});
      migrar({ director: emp });
      expect(emp.knowledge, spec).toEqual([]);
      expect(emp.legacy.untranslated, spec).toHaveLength(1);
      expect(emp.legacy.untranslated[0].spec).toBe(spec);
      expect(emp.legacy.untranslated[0].reason).toContain('sin consumidor');
      expect(emp.history.filter((h: any) => h.type === 'migrado-nivel')).toHaveLength(0);
      const despues = window.STAFF.effectsOf({ director: emp });
      expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    }
  });

  it('financiero ahorro legado: ancla bit a bit con gastos_menores y la escalera reconoce la cadena de control', () => {
    const emp = legacyEmployee('financiero', 'ahorro', 8, { control_gastos: 70 });
    emp.univ.experiencia = 50;
    const antes = legacyFxOf({ financiero: emp });
    expect(antes.gastos_menores).toBeCloseTo(0.70, 10);
    migrar({ financiero: emp });
    expect(emp.knowledge).toEqual([
      'legacy.financiero.ahorro',
      'fin.control.presupuesto',
      'fin.control.eficiencia',
      'fin.control.direccion',
    ]);
    const despues = window.STAFF.effectsOf({ financiero: emp });
    expect(despues.gastos_menores).toBeCloseTo(0.70, 10);
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    // ahorro débil: la cadena se corta en el fundamentos como en el director
    const debil = legacyEmployee('financiero', 'ahorro', 8, { control_gastos: 40 });
    debil.univ.experiencia = 50;
    migrar({ financiero: debil });
    expect(debil.knowledge).toEqual(['legacy.financiero.ahorro', 'fin.control.presupuesto']);
    const fxDebil = window.STAFF.effectsOf({ financiero: debil });
    expect(fxDebil.gastos_menores).toBeCloseTo(0.40, 10);
  });

  it('financiero inversiones/financiacion/planificador legados: ancla bit a bit con su fx — la economía nueva los cableó en F-09', () => {
    // las tres especies tenían su fx huérfano hasta que la spec finanzas
    // les dio consumidor honesto (loanTerms/invTerms/cashForecast): ya no
    // se documentan como untranslated, se anclan como el ahorro — la
    // escalera sigue inerte porque su única rama produce gastos_menores,
    // clave que el ancla no cubre
    const fxDe = { inversiones: 'inversiones_rentables', financiacion: 'credito_mejor', planificador: 'prevision' } as Record<string, string>;
    for (const spec of ['inversiones', 'financiacion', 'planificador']) {
      const emp = legacyEmployee('financiero', spec, 9);
      emp.univ.experiencia = 90;
      const antes = legacyFxOf({ financiero: emp });
      expect(antes[fxDe[spec]]).toBeGreaterThan(0);
      migrar({ financiero: emp });
      expect(emp.knowledge, spec).toEqual([`legacy.financiero.${spec}`]);
      expect(emp.legacy.untranslated, spec).toHaveLength(0);
      const despues = window.STAFF.effectsOf({ financiero: emp });
      expect(despues[fxDe[spec]]).toBeCloseTo(antes[fxDe[spec]], 10);
      expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
      // escalera inerte: gastos_menores no es clave de su oficio
      expect(emp.history.filter((h: any) => h.type === 'migrado-nivel')).toHaveLength(0);
    }
  });

  it('instalaciones mejoras legado: ancla bit a bit con obras_eficientes y la escalera reconoce la cadena de obras', () => {
    const emp = legacyEmployee('instalaciones', 'mejoras', 8, { planificacion: 70 });
    emp.univ.experiencia = 50;
    const antes = legacyFxOf({ instalaciones: emp });
    expect(antes.obras_eficientes).toBeCloseTo(0.70, 10);
    migrar({ instalaciones: emp });
    expect(emp.knowledge).toEqual([
      'legacy.instalaciones.mejoras',
      'ins.obras.proyectos',
      'ins.obras.ejecucion',
      'ins.obras.direccion',
    ]);
    const despues = window.STAFF.effectsOf({ instalaciones: emp });
    expect(despues.obras_eficientes).toBeCloseTo(0.70, 10);
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    // débil: la cadena se corta en el fundamentos
    const debil = legacyEmployee('instalaciones', 'mejoras', 8, { planificacion: 40 });
    debil.univ.experiencia = 50;
    migrar({ instalaciones: debil });
    expect(debil.knowledge).toEqual(['legacy.instalaciones.mejoras', 'ins.obras.proyectos']);
    const fxDebil = window.STAFF.effectsOf({ instalaciones: debil });
    expect(fxDebil.obras_eficientes).toBeCloseTo(0.40, 10);
  });

  it('instalaciones deportivas/recursos legados: anclados bit a bit desde F-14 y la escalera sigue inerte', () => {
    // la factory F-14 (spec estadio) les dio consumidor honesto:
    // estadio_mejor lo lee la taquilla (gateEstimate) y el mantenimiento
    // barato el catálogo de obras (stadiumCatalog) — como el financiero
    // en F-09, ya no se documentan como untranslated: se anclan bit a bit.
    // La escalera sigue inerte porque la única rama de la plaza produce
    // obras_eficientes, clave que ninguna de las dos anclas cubre.
    const fxDe = { deportivas: 'estadio_mejor', recursos: 'mantenimiento_barato' } as Record<string, string>;
    const attrDe = { deportivas: 'organizacion', recursos: 'recursos' } as Record<string, string>;
    for (const spec of ['deportivas', 'recursos']) {
      const emp = legacyEmployee('instalaciones', spec, 9, { [attrDe[spec]]: 70 });
      emp.univ.experiencia = 90;
      const antes = legacyFxOf({ instalaciones: emp });
      expect(antes[fxDe[spec]]).toBeGreaterThan(0);
      migrar({ instalaciones: emp });
      expect(emp.knowledge, spec).toEqual([`legacy.instalaciones.${spec}`]);
      expect(emp.legacy.untranslated, spec).toHaveLength(0);
      const despues = window.STAFF.effectsOf({ instalaciones: emp });
      expect(despues[fxDe[spec]]).toBeCloseTo(antes[fxDe[spec]], 10);
      expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
      // escalera inerte: obras_eficientes no es clave de su oficio
      expect(emp.history.filter((h: any) => h.type === 'migrado-nivel')).toHaveLength(0);
    }
  });

  it('analista rivales legado: ancla bit a bit con debilidades_rival y la escalera reconoce la cadena del estudio', () => {
    // el analista es rol open pero la migración es la misma vía genérica:
    // su única especie tiene consumidor real desde siempre (rivalSpread)
    const emp = legacyEmployee('analista', 'rivales', 8, { debilidades: 70 });
    emp.univ.experiencia = 50;
    const antes = legacyFxOf({ analista: emp });
    expect(antes.debilidades_rival).toBeCloseTo(0.70, 10);
    migrar({ analista: emp });
    expect(emp.knowledge).toEqual([
      'legacy.analista.rivales',
      'ana.rival.video',
      'ana.rival.patrones',
      'ana.rival.informe',
    ]);
    const despues = window.STAFF.effectsOf({ analista: emp });
    expect(despues.debilidades_rival).toBeCloseTo(0.70, 10);
    expect(fxConConsumidor(despues)).toEqual(fxConConsumidor(antes));
    // y jamás reconoce ni produce la clave del segundo: info_rival es la
    // integración táctica del estudio, no el oficio del analista
    expect(despues.info_rival).toBeUndefined();
    // débil: la cadena se corta en el videoanálisis
    const debil = legacyEmployee('analista', 'rivales', 8, { debilidades: 40 });
    debil.univ.experiencia = 50;
    migrar({ analista: debil });
    expect(debil.knowledge).toEqual(['legacy.analista.rivales', 'ana.rival.video']);
    const fxDebil = window.STAFF.effectsOf({ analista: debil });
    expect(fxDebil.debilidades_rival).toBeCloseTo(0.40, 10);
  });

  it('el fichaje nuevo de analista nace con su ancla sembrada y produce debilidades_rival desde el primer día', () => {
    // la especie rivales es la única del puesto: la generación es
    // determinista — todo analista nuevo llega sabiendo su oficio
    const emp = window.STAFF.genEmployee('analista', 0.8);
    expect(emp.spec).toBe('rivales');
    expect(emp.knowledge).toEqual(['legacy.analista.rivales']);
    const fx = window.STAFF.effectsOf({ analista: emp });
    expect(fx.debilidades_rival).toBeCloseTo(emp.attrs.debilidades.v / 100, 10);
    expect(fx.info_rival).toBeUndefined();
  });
});
