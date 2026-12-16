/* Contrato del catálogo del árbol de aprendizajes de empleados (F1,
   2026-12-16; docs/PENDIENTE-EMPLEADOS §E1): validador en limpio, capa
   compat completa y coherente bit a bit con el sistema anterior, pilotos
   investigables bien formados y ningún nodo sin consumidor real. */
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
  // los scripts del motor son clásicos: se evalúan en ámbito global como en
  // el navegador (jsdom expone window como global)
  (0, eval)(code);
}

beforeAll(() => {
  loadScript('public/js/staffdef.js');
  loadScript('public/js/stafftree.js');
  loadScript('public/js/staff.js');
});

describe('catálogo STAFFTREE (F1)', () => {
  it('el validador no encuentra ningún error', () => {
    const errs = window.STAFFTREE.validate(window.STAFFDEF);
    expect(errs).toEqual([]);
  });

  it('toda spec con consumidor de rol activo/open tiene su nodo compat bit a bit', () => {
    const T = window.STAFFTREE;
    const activos = window.STAFFDEF.GAME_ROLES;
    let cubiertas = 0;
    for (const [rid, rol] of Object.entries<any>(window.STAFFDEF.ROLES)) {
      if (!activos.includes(rid) && !rol.open) continue;
      for (const [sid, spec] of Object.entries<any>(rol.specs)) {
        if (!T.CONSUMER_OF_FX[spec.fx]) continue;
        cubiertas++;
        const id = T.legacyMap[`${rid}.${sid}`];
        expect(id, `${rid}.${sid} en legacyMap`).toBe(`legacy.${rid}.${sid}`);
        const n = T.nodes[id];
        expect(n, `nodo ${id}`).toBeTruthy();
        expect(n.legacy).toBe(true);
        // preservación exacta: mismo fx, magnitud 1.0 y scaling legacyAttr
        // sobre la misma característica que alimentaba el efecto
        expect(n.effects).toHaveLength(1);
        expect(n.effects[0].key).toBe(spec.fx);
        expect(n.effects[0].magnitude).toBe(1);
        expect(n.effects[0].scaling).toBe('legacyAttr');
        // el fxOf viejo caía al primer attr del rol cuando el fx no tenía
        // entrada explícita en FX_ATTR (p. ej. filial_evolucion): la misma
        // resolución exacta, nunca otra
        expect(n.effects[0].scalingAttr).toBe(T.FX_ATTR[spec.fx] || rol.attrs[0]);
        expect(n.effects[0].consumer).toBe(T.CONSUMER_OF_FX[spec.fx]);
        // los compat no se ofrecen para investigar: sin coste ni duración
        expect(n.cost).toBe(0);
        expect(n.durationWeeks).toBe(0);
      }
    }
    expect(cubiertas).toBeGreaterThanOrEqual(30);
  });

  it('las specs huérfanas NO tienen nodo compat (documentadas, no fingidas)', () => {
    const T = window.STAFFTREE;
    // médico: las cuatro specs eran huérfanas en el sistema anterior
    for (const sid of ['diagnostico', 'deportiva', 'prevencion', 'muscular']) {
      expect(T.legacyMap[`medico.${sid}`]).toBeUndefined();
      expect(T.nodes[`legacy.medico.${sid}`]).toBeUndefined();
    }
    // preparador: las cinco huérfanas
    for (const sid of ['resistencia', 'fuerza', 'velocidad', 'recuperacion', 'integral']) {
      expect(T.legacyMap[`preparador.${sid}`]).toBeUndefined();
    }
    // segundo: solo analista_tactico tenía consumidor
    expect(T.legacyMap['segundo.analista_tactico']).toBe('legacy.segundo.analista_tactico');
    expect(T.legacyMap['segundo.motivador']).toBeUndefined();
    expect(T.legacyMap['segundo.ayudante']).toBeUndefined();
    expect(T.legacyMap['segundo.estratega']).toBeUndefined();
  });

  it('los roles inertes del catálogo viejo no generan nodos compat', () => {
    const T = window.STAFFTREE;
    for (const rid of ['entrenador', 'contable', 'estadio', 'mantenimiento', 'cesped', 'seguridad', 'director_general', 'administracion', 'comunicacion', 'prensa', 'marketing', 'comercial', 'analista_mercado']) {
      expect(Object.keys(T.nodes).some(id => id.startsWith(`legacy.${rid}.`))).toBe(false);
    }
  });

  it('los pilotos investigables existen con requisitos, coste, duración y fx cableados', () => {
    const T = window.STAFFTREE;
    const pilotos = {
      secretario: ['sec.mercado.fundamentos', 'sec.mercado.investigacion', 'sec.mercado.rastreo', 'sec.mercado.negociacion'],
      fisioterapeuta: ['fisio.recuperacion.fundamentos', 'fisio.recuperacion.muscular', 'fisio.recuperacion.articular', 'fisio.recuperacion.graves'],
      ojeador: ['oje.red.fundamentos', 'oje.red.evaluacion', 'oje.red.promesas', 'oje.red.desconocidos'],
    };
    for (const [rol, ids] of Object.entries(pilotos)) {
      expect(ids.length).toBeGreaterThanOrEqual(2);
      expect(ids.length).toBeLessThanOrEqual(4);
      for (const id of ids) {
        const n = T.nodes[id];
        expect(n, id).toBeTruthy();
        expect(n.role).toBe(rol);
        expect(n.legacy).toBe(false);
        expect(n.tier).toBe('fundamentos');
        expect(n.cost).toBeGreaterThan(0);
        expect(n.durationWeeks).toBeGreaterThanOrEqual(1);
        expect(n.effects.length).toBeGreaterThan(0);
        for (const fx of n.effects) {
          // reusan fx keys ya cableados — ningún nodo sin consumidor real
          expect(T.CONSUMER_OF_FX[fx.key]).toBeTruthy();
          expect(fx.consumer).toBe(T.CONSUMER_OF_FX[fx.key]);
          expect(fx.scaling).not.toBe('legacyAttr');
        }
      }
    }
    // la cadena del secretario: investigacion y rastreo cuelgan de fundamentos
    expect(T.nodes['sec.mercado.investigacion'].requires.all).toContain('sec.mercado.fundamentos');
    expect(T.nodes['fisio.recuperacion.graves'].requires.all).toHaveLength(2);
    expect(T.nodes['oje.red.desconocidos'].requires.any.length).toBeGreaterThan(0);
  });

  it('las ramas piloto cuelgan de su rol en orden determinista', () => {
    const T = window.STAFFTREE;
    expect(T.roles.secretario.branches).toContain('sec.mercado');
    expect(T.roles.fisioterapeuta.branches).toContain('fisio.recuperacion');
    expect(T.roles.ojeador.branches).toContain('oje.red');
    // F3.1: la rama de mercado creció con la profundidad real (4 pilotos + 4)
    expect(T.branches['sec.mercado'].nodes).toHaveLength(8);
  });

  it('F3.1: el árbol real del secretario tiene tres ramas con tiers crecientes y todo cableado', () => {
    const T = window.STAFFTREE;
    expect(T.roles.secretario.branches).toEqual(['sec.mercado', 'sec.negociacion', 'sec.contratos']);
    expect(T.branches['sec.negociacion'].nodes).toHaveLength(3);
    expect(T.branches['sec.contratos'].nodes).toHaveLength(3);
    // los pilotos NO se tocaron: mismos ids, mismo tier y mismas magnitudes
    expect(T.nodes['sec.mercado.fundamentos'].effects[0].magnitude).toBe(0.5);
    expect(T.nodes['sec.mercado.negociacion'].tier).toBe('fundamentos');
    // tiers por profundidad: los intermedios cuestan más semanas que los fundamentos
    const tiers: Record<string, string> = {
      'sec.mercado.metodologia': 'intermedio', 'sec.mercado.red_informadores': 'intermedio',
      'sec.mercado.prospeccion': 'intermedio', 'sec.mercado.direccion_analisis': 'avanzado',
      'sec.negociacion.cierre': 'intermedio', 'sec.negociacion.variables': 'avanzado',
      'sec.negociacion.maestro': 'experto',
      'sec.contratos.gestion': 'fundamentos', 'sec.contratos.renovaciones': 'intermedio',
      'sec.contratos.clausulas': 'avanzado',
    };
    for (const [id, tier] of Object.entries(tiers)) {
      const n = T.nodes[id];
      expect(n, id).toBeTruthy();
      expect(n.tier).toBe(tier);
      expect(n.role).toBe('secretario');
      expect(n.legacy).toBe(false);
    }
    expect(T.nodes['sec.mercado.metodologia'].durationWeeks).toBeGreaterThan(T.nodes['sec.mercado.fundamentos'].durationWeeks);
    expect(T.nodes['sec.negociacion.maestro'].durationWeeks).toBeGreaterThanOrEqual(38);
    // requisitos all/any reales: el experto exige la cadena propia Y un apoyo de otra rama
    expect(T.nodes['sec.negociacion.maestro'].requires.all).toEqual(['sec.negociacion.variables']);
    expect(T.nodes['sec.negociacion.maestro'].requires.any).toEqual(['sec.mercado.direccion_analisis', 'sec.contratos.clausulas']);
    expect(T.nodes['sec.mercado.direccion_analisis'].requires.all).toHaveLength(2);
    // la profundidad alimenta las MISMAS claves con consumidor — anti-apilamiento
    // por máximo y el consumidor no se mueve
    expect(T.nodes['sec.negociacion.cierre'].effects[0].key).toBe('mejores_condiciones');
    expect(T.nodes['sec.negociacion.cierre'].effects[0].consumer).toBe('transferPrice');
    expect(T.nodes['sec.contratos.gestion'].effects[0].key).toBe('condiciones_renovacion');
    expect(T.nodes['sec.contratos.gestion'].effects[0].consumer).toBe('renewalInfo');
    expect(T.CONSUMER_OF_FX.condiciones_renovacion).toBe('renewalInfo');
    expect(T.CONSUMERS).toContain('renewalInfo');
    // ninguna magnitud supera 1 y las profundas crecen sobre los fundamentos
    expect(T.nodes['sec.negociacion.maestro'].effects[0].magnitude).toBeLessThanOrEqual(1);
    expect(T.nodes['sec.negociacion.variables'].effects[0].magnitude).toBeGreaterThan(T.nodes['sec.mercado.negociacion'].effects[0].magnitude);
  });

  it('el motor arranca con el catálogo validado y FX_ATTR unificado', () => {
    // staff.js lee FX_ATTR del catálogo: misma fuente para fxOf y para los
    // scaling de los nodos compat — no puede haber divergencia
    expect(window.STAFF.attrOfFx('informes_rapidos', window.STAFFDEF.ROLES.secretario)).toBe('investigacion');
    expect(window.STAFF.attrOfFx('fisio_muscular', window.STAFFDEF.ROLES.fisioterapeuta)).toBe('tratamiento');
    expect(window.STAFFTREE.FX_ATTR.informes_rapidos).toBe('investigacion');
  });
});

describe('F3.2 — el árbol real del ojeo compartido por las cuatro plazas (matriz C4)', () => {
  const PLAZAS = ['ojeador', 'oj_nacional', 'oj_internacional', 'oj_juvenil'];
  const RAMAS = ['oje.red', 'oje.analisis', 'oje.seguimiento', 'oje.potencial', 'oje.nacional', 'oje.internacional'];

  it('las cuatro plazas registran las mismas seis ramas en el mismo orden y los mismos 26 nodos', () => {
    const T = window.STAFFTREE;
    for (const rid of PLAZAS) {
      expect(T.roles[rid], rid).toBeTruthy();
      expect(T.roles[rid].branches).toEqual(RAMAS);
    }
    const referencia = window.STAFF.nodesForRole('ojeador').map((n: any) => n.id);
    expect(referencia).toHaveLength(26);
    for (const rid of PLAZAS.slice(1)) {
      expect(window.STAFF.nodesForRole(rid).map((n: any) => n.id)).toEqual(referencia);
    }
    // la compartición es de catálogo: la rama declara su lista de plazas
    for (const bid of RAMAS) {
      expect(T.branches[bid].roles).toEqual(PLAZAS);
    }
  });

  it('los cuatro pilotos de oje.red se preservaron bit a bit (ids, tier, magnitudes, requisitos)', () => {
    const T = window.STAFFTREE;
    const pilotos: Record<string, [string, number, number, number]> = {
      'oje.red.fundamentos': ['red_eficiente', 0.5, 10, 5],
      'oje.red.evaluacion': ['medias_precisas', 0.5, 12, 6],
      'oje.red.promesas': ['jovenes_mercado', 0.5, 14, 7],
      'oje.red.desconocidos': ['mercado_raro', 0.5, 16, 8],
    };
    for (const [id, [fx, mag, coste, semanas]] of Object.entries(pilotos)) {
      const n = T.nodes[id];
      expect(n, id).toBeTruthy();
      expect(n.tier).toBe('fundamentos');
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].magnitude).toBe(mag);
      expect(n.cost).toBe(coste);
      expect(n.durationWeeks).toBe(semanas);
    }
    expect(T.nodes['oje.red.desconocidos'].requires.any).toEqual(['oje.red.evaluacion', 'oje.red.promesas']);
  });

  it('el mosaico de afinidades C4 emerge de las características innatas, sin mecánica nueva', () => {
    const T = window.STAFFTREE;
    const attrsDe = (rid: string) => window.STAFFDEF.ROLES[rid].attrs;
    // características exclusivas de UNA plaza dentro del oficio: quien las
    // tiene modula fuerte en su territorio, el resto va neutro
    const exclusivas: Record<string, string> = {
      organizacion: 'ojeador', planificacion: 'ojeador',
      conocimiento: 'oj_nacional', evaluacion_tecnica: 'oj_nacional',
      conocimiento_int: 'oj_internacional', oportunidades: 'oj_internacional', investigacion: 'oj_internacional',
      proyeccion: 'oj_juvenil',
    };
    for (const [attr, duenio] of Object.entries(exclusivas)) {
      for (const rid of PLAZAS) {
        if (rid === duenio) expect(attrsDe(rid), `${attr} en ${rid}`).toContain(attr);
        else expect(attrsDe(rid), `${attr} ausente de ${rid}`).not.toContain(attr);
      }
    }
    // el validador acepta la unión: todo affinityAttr del árbol existe en al
    // menos una plaza — y hay nodos fuertes para cada una de las cuatro
    for (const bid of RAMAS) {
      for (const nid of T.branches[bid].nodes) {
        const n = T.nodes[nid];
        if (!n.affinityAttr) continue;
        const enAlguna = PLAZAS.some(rid => attrsDe(rid).indexOf(n.affinityAttr) >= 0);
        expect(enAlguna, `${nid}: ${n.affinityAttr} en alguna plaza`).toBe(true);
      }
    }
    expect(T.nodes['oje.internacional.europa'].affinityAttr).toBe('conocimiento_int');
    expect(T.nodes['oje.potencial.proyeccion'].affinityAttr).toBe('proyeccion');
    expect(T.nodes['oje.nacional.veteranos'].affinityAttr).toBe('evaluacion_tecnica');
    expect(T.nodes['oje.red.coordinacion'].affinityAttr).toBe('organizacion');
  });

  it('la neutralidad/afinidad se mide en researchQuote: sin la característica mod 0, con ella menos semanas', () => {
    // un nacional investigando mercado europeo: no tiene conocimiento_int,
    // va neutro — el coste en semanas es exactamente el del catálogo
    const nacional = { attrs: { conocimiento: { v: 80, pot: 85, ease: 1.2 } } };
    const qNeutro = window.STAFF.researchQuote(nacional, 'oje.internacional.europa', 1);
    expect(qNeutro.mod).toBe(0);
    expect(qNeutro.weeks).toBe(window.STAFFTREE.nodes['oje.internacional.europa'].durationWeeks);
    // un internacional con la característica de su territorio: modula y acorta
    const internacional = { attrs: { conocimiento_int: { v: 85, pot: 90, ease: 1.3 } } };
    const qAfin = window.STAFF.researchQuote(internacional, 'oje.internacional.europa', 1);
    expect(qAfin.mod).toBeGreaterThan(0);
    expect(qAfin.weeks).toBeLessThan(qNeutro.weeks);
    expect(qAfin.total).toBeLessThan(qNeutro.total);
    // el mismo internacional en la rama del jefe (organizacion): neutro —
    // cada profesional es fuerte en unas ramas y neutro en otras
    const qCruzado = window.STAFF.researchQuote(internacional, 'oje.red.coordinacion', 1);
    expect(qCruzado.mod).toBe(0);
  });

  it('efectos y consumidores: toda clave apunta a su consumidor cableado del pipeline F1.5-F3.5', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, string> = {
      red_eficiente: 'visibleTransfers', mercado_raro: 'visibleTransfers', jovenes_mercado: 'visibleTransfers',
      sc_primera: 'visibleTransfers', sc_inferiores: 'visibleTransfers', sc_promesas: 'visibleTransfers',
      sc_veteranos: 'visibleTransfers', sc_europa: 'visibleTransfers', sc_sudamerica: 'visibleTransfers',
      sc_africa: 'visibleTransfers', sc_asia: 'visibleTransfers', cantera_desconocidos: 'visibleTransfers',
      medias_precisas: 'scoutSpread', informes_rapidos: 'scoutSpread',
      potencial_mercado: 'potReadEntry', potencial_preciso: 'potReadYouth',
    };
    const vistos = new Set<string>();
    for (const bid of RAMAS) {
      for (const nid of T.branches[bid].nodes) {
        for (const fx of T.nodes[nid].effects) {
          vistos.add(fx.key);
          expect(esperado[fx.key], `${nid}: consumidor de ${fx.key}`).toBeTruthy();
          expect(fx.consumer).toBe(esperado[fx.key]);
          expect(fx.magnitude).toBeGreaterThan(0);
          expect(fx.magnitude).toBeLessThanOrEqual(1);
        }
      }
    }
    // el árbol cubre las cuatro familias de beats territoriales y las broad
    for (const clave of ['sc_primera', 'sc_inferiores', 'sc_promesas', 'sc_veteranos', 'sc_europa', 'sc_sudamerica', 'sc_africa', 'sc_asia']) {
      expect(vistos).toContain(clave);
    }
  });

  it('anti-apilamiento por máximo: la profundidad alimenta las mismas claves con magnitud creciente', () => {
    const T = window.STAFFTREE;
    // red_eficiente: fundamentos 0.5 → coordinación 0.7 → dirección 0.85
    expect(T.nodes['oje.red.coordinacion'].effects[0].key).toBe('red_eficiente');
    expect(T.nodes['oje.red.direccion'].effects[0].key).toBe('red_eficiente');
    expect(T.nodes['oje.red.coordinacion'].effects[0].magnitude).toBeGreaterThan(T.nodes['oje.red.fundamentos'].effects[0].magnitude);
    expect(T.nodes['oje.red.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['oje.red.coordinacion'].effects[0].magnitude);
    // sc_primera: la pieza territorial 0.55 y el dominio multi-efecto 0.85
    expect(T.nodes['oje.nacional.primera'].effects[0].magnitude).toBe(0.55);
    const dominio = T.nodes['oje.nacional.dominio'];
    expect(dominio.effects).toHaveLength(4);
    expect(dominio.effects.map((f: any) => f.key).sort()).toEqual(['sc_inferiores', 'sc_primera', 'sc_promesas', 'sc_veteranos']);
    for (const fx of dominio.effects) expect(fx.magnitude).toBe(0.85);
    const global = T.nodes['oje.internacional.red_global'];
    expect(global.effects).toHaveLength(4);
    expect(global.effects.map((f: any) => f.key).sort()).toEqual(['sc_africa', 'sc_asia', 'sc_europa', 'sc_sudamerica']);
    // incertidumbre de proyección cierra las dos lecturas de potencial a la vez
    const incert = T.nodes['oje.potencial.incertidumbre'];
    expect(incert.effects.map((f: any) => f.key).sort()).toEqual(['potencial_mercado', 'potencial_preciso']);
    // informes_rapidos llega más hondo por el ojeo (0.85) que por el secretario (0.7):
    // el seguimiento de jugadores ES su trabajo diario — y no se apilan, manda el máximo
    expect(T.nodes['oje.seguimiento.historico'].effects[0].magnitude).toBe(0.85);
    expect(T.nodes['oje.seguimiento.historico'].effects[0].magnitude).toBeGreaterThan(T.nodes['sec.mercado.red_informadores'].effects[0].magnitude);
  });

  it('requisitos: dominios multi-pieza, cadena de potencial y cruce entre ramas', () => {
    const T = window.STAFFTREE;
    expect(T.nodes['oje.nacional.dominio'].requires.all).toEqual(['oje.nacional.primera', 'oje.nacional.inferiores', 'oje.nacional.promesas', 'oje.nacional.veteranos']);
    expect(T.nodes['oje.internacional.red_global'].requires.all).toEqual(['oje.internacional.europa', 'oje.internacional.sudamerica', 'oje.internacional.africa', 'oje.internacional.asia']);
    expect(T.nodes['oje.potencial.incertidumbre'].requires.all).toEqual(['oje.potencial.margen', 'oje.potencial.lectura_filial']);
    expect(T.nodes['oje.potencial.proyeccion'].requires.all).toEqual(['oje.potencial.deteccion']);
    // la rama de análisis cuelga de la evaluación de la red (cruce entre ramas)
    expect(T.nodes['oje.analisis.metodologia'].requires.all).toEqual(['oje.red.evaluacion']);
    // las piezas territoriales son fundamentos independientes: sin requisitos
    for (const pieza of ['oje.nacional.primera', 'oje.nacional.inferiores', 'oje.nacional.promesas', 'oje.nacional.veteranos', 'oje.internacional.europa', 'oje.internacional.sudamerica', 'oje.internacional.africa', 'oje.internacional.asia', 'oje.potencial.deteccion', 'oje.seguimiento.periodicos']) {
      expect(T.nodes[pieza].requires.all, pieza).toHaveLength(0);
      expect(T.nodes[pieza].requires.any, pieza).toHaveLength(0);
    }
    // escala coste/duración del doc 09: intermedios ~12 semanas, avanzados ~20+
    expect(T.nodes['oje.red.coordinacion'].durationWeeks).toBe(12);
    expect(T.nodes['oje.nacional.dominio'].durationWeeks).toBeGreaterThanOrEqual(20);
    expect(T.nodes['oje.internacional.red_global'].durationWeeks).toBeGreaterThanOrEqual(20);
    // el camino entero de una territorial es multi-temporada: 4×8 + 22 = 54 semanas
    const semanasTerritorial = 4 * T.nodes['oje.nacional.primera'].durationWeeks + T.nodes['oje.nacional.dominio'].durationWeeks;
    expect(semanasTerritorial).toBeGreaterThanOrEqual(52);
  });

  it('motor: stateOf desbloquea el dominio solo con las cuatro piezas en knowledge', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'oje.nacional.dominio')).toBe('blocked');
    emp.knowledge = ['oje.nacional.primera', 'oje.nacional.inferiores', 'oje.nacional.promesas'];
    expect(window.STAFF.stateOf(emp, 'oje.nacional.dominio')).toBe('blocked');
    emp.knowledge.push('oje.nacional.veteranos');
    expect(window.STAFF.stateOf(emp, 'oje.nacional.dominio')).toBe('available');
    expect(window.STAFF.canStart(emp, 'oje.nacional.dominio')).toBeNull();
  });

  it('los efectos se acumulan por máximo con effectsOf, nunca se apilan', () => {
    // dos empleados del club cubren la misma clave con magnitudes distintas:
    // el motor entrega el máximo, no la suma — la regla anti-exploit vigente
    const emp1: any = { attrs: { conocimiento: { v: 90, pot: 90, ease: 1 } }, knowledge: ['oje.nacional.primera'] };
    const emp2: any = { attrs: { conocimiento: { v: 40, pot: 50, ease: 1 } }, knowledge: ['oje.nacional.primera'] };
    const fx = window.STAFF.effectsOf({ a: emp1, b: emp2 });
    expect(fx.sc_primera).toBeLessThanOrEqual(0.55);
    const fx1 = window.STAFF.effectsOf({ a: emp1 });
    expect(fx.sc_primera).toBeCloseTo(fx1.sc_primera, 5);
    // el mismo empleado con la pieza y el dominio: manda el dominio (0.85), no la suma
    const emp3: any = { attrs: { conocimiento: { v: 100, pot: 100, ease: 1 } }, knowledge: ['oje.nacional.primera', 'oje.nacional.dominio'] };
    const fx3 = window.STAFF.effectsOf({ c: emp3 });
    expect(fx3.sc_primera).toBeLessThanOrEqual(0.85);
    expect(fx3.sc_primera).toBeGreaterThan(0.55);
  });
});
