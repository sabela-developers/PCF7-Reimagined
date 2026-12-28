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
        /* F3.4/F3.5 — la excepción documentada de las fusiones
           effect-neutral (matrices C8/C9, §D-8): las especies de porteros,
           entrenador juvenil y coordinador de inferiores producían el MISMO
           efecto mecánico componiendo por máximo en el único consumidor de
           su plaza, así que sus nodos compat se FUNDIRON en
           `legacy.<rol>.metodo_<spec>` alimentando la clave unificada de la
           familia. La preservación bit a bit se mantiene en todo lo
           mecánico — magnitud 1.0, scaling legacyAttr, la característica
           ORIGINAL de la especie y el consumidor — y la equivalencia en el
           consumidor se pinea en staffTreeMigration.test.ts y en el fuzz. */
        const CLAVE_FUSION: Record<string, string> = {
          porteros: 'portero_metodo', entrenador_juvenil: 'juvenil_metodo', coord_inferiores: 'coord_estructura',
        };
        const fusion = CLAVE_FUSION[rid] || null;
        const idEsperado = fusion ? `legacy.${rid}.metodo_${sid}` : `legacy.${rid}.${sid}`;
        expect(id, `${rid}.${sid} en legacyMap`).toBe(idEsperado);
        const n = T.nodes[id];
        expect(n, `nodo ${id}`).toBeTruthy();
        expect(n.legacy).toBe(true);
        // preservación exacta: magnitud 1.0 y scaling legacyAttr sobre la
        // misma característica que alimentaba el efecto — en la fusión la
        // clave es la unificada, en el resto la de la propia especie
        expect(n.effects).toHaveLength(1);
        expect(n.effects[0].key).toBe(fusion || spec.fx);
        expect(n.effects[0].magnitude).toBe(1);
        expect(n.effects[0].scaling).toBe('legacyAttr');
        // el fxOf viejo caía al primer attr del rol cuando el fx no tenía
        // entrada explícita en FX_ATTR (p. ej. filial_evolucion): la misma
        // resolución exacta, nunca otra
        expect(n.effects[0].scalingAttr).toBe(T.FX_ATTR[spec.fx] || rol.attrs[0]);
        expect(n.effects[0].consumer).toBe(T.CONSUMER_OF_FX[fusion || spec.fx]);
        if (fusion) {
          // la ancla vieja muere del catálogo y su reescritura queda registrada
          expect(T.nodes[`legacy.${rid}.${sid}`], `la ancla vieja ${rid}.${sid} no existe`).toBeUndefined();
          expect(T.nodeMigrations[`legacy.${rid}.${sid}`]).toBe(idEsperado);
        }
        // los compat no se ofrecen para investigar: sin coste ni duración
        expect(n.cost).toBe(0);
        expect(n.durationWeeks).toBe(0);
      }
    }
    expect(cubiertas).toBeGreaterThanOrEqual(30);
  });

  it('las specs huérfanas NO tienen nodo compat (documentadas, no fingidas)', () => {
    const T = window.STAFFTREE;
    // médico (F3.7): solo diagnóstico sigue huérfano — no existen
    // decisiones de incertidumbre en vivo que consuman lesiones_precisas
    // (doctrina F3.3 intacta). Las otras tres especies tienen consumidor:
    // prevención cableó injuryChance en F3.3, deportiva (gestion_medica)
    // y muscular (musculares_cortas) cablearon en F3.7 con el árbol real
    // — injuriesWeek y scopedRecovery respectivamente — así que la
    // migración las ancla bit a bit como a todas las especies vivas
    expect(T.legacyMap['medico.diagnostico']).toBeUndefined();
    expect(T.nodes['legacy.medico.diagnostico']).toBeUndefined();
    expect(T.legacyMap['medico.prevencion']).toBe('legacy.medico.prevencion');
    expect(T.nodes['legacy.medico.prevencion'].effects[0].key).toBe('menos_lesiones');
    expect(T.nodes['legacy.medico.prevencion'].effects[0].consumer).toBe('injuryChance');
    expect(T.legacyMap['medico.deportiva']).toBe('legacy.medico.deportiva');
    expect(T.nodes['legacy.medico.deportiva'].effects[0].key).toBe('gestion_medica');
    expect(T.nodes['legacy.medico.deportiva'].effects[0].consumer).toBe('injuriesWeek');
    expect(T.legacyMap['medico.muscular']).toBe('legacy.medico.muscular');
    expect(T.nodes['legacy.medico.muscular'].effects[0].key).toBe('musculares_cortas');
    expect(T.nodes['legacy.medico.muscular'].effects[0].consumer).toBe('scopedRecovery');
    // preparador (F3.7): las cinco especies cablearon con el árbol real —
    // la mayor deuda de efectos del sistema viejo (matriz C-ANX) saldada.
    // Cada ancla alimenta la clave de su especie con su consumidor nuevo
    const PREP = {
      resistencia: ['resistencia_plus', 'enduranceFormMul'],
      fuerza: ['fuerza_plus', 'trainWeek'],
      velocidad: ['velocidad_plus', 'trainWeek'],
      recuperacion: ['forma_recupera', 'formRecovery'],
      integral: ['fisico_equilibrado', 'trainWeek'],
    };
    for (const [sid, [fx, consumer]] of Object.entries(PREP)) {
      expect(T.legacyMap[`preparador.${sid}`], `preparador.${sid} anclada`).toBe(`legacy.preparador.${sid}`);
      expect(T.nodes[`legacy.preparador.${sid}`].effects[0].key).toBe(fx);
      expect(T.nodes[`legacy.preparador.${sid}`].effects[0].consumer).toBe(consumer);
    }
    // segundo: solo analista_tactico tenía consumidor
    expect(T.legacyMap['segundo.analista_tactico']).toBe('legacy.segundo.analista_tactico');
    expect(T.legacyMap['segundo.motivador']).toBeUndefined();
    expect(T.legacyMap['segundo.ayudante']).toBeUndefined();
    expect(T.legacyMap['segundo.estratega']).toBeUndefined();
    // cantera (F3.5): tecnico DEJÓ de ser huérfana — el desarrollo técnico
    // de los sub-21 es un consumidor real medible en trainWeek (precedente
    // de menos_lesiones en F3.3) y su especie se ancla bit a bit. Quedan
    // dos huérfanas documentadas: calidad (regenYouth recompone el mundo
    // bit a bit desde la semilla — cablearla rompe ese contrato) y
    // eficiencia (semánticamente idéntica a evolución: cablearla sería
    // renombrar, prohibido)
    expect(T.legacyMap['cantera.tecnico']).toBe('legacy.cantera.tecnico');
    expect(T.nodes['legacy.cantera.tecnico'].effects[0].key).toBe('filial_tecnica');
    expect(T.nodes['legacy.cantera.tecnico'].effects[0].consumer).toBe('trainWeek');
    expect(T.legacyMap['cantera.descubridor']).toBeUndefined();
    expect(T.legacyMap['cantera.organizador']).toBeUndefined();
    expect(T.nodes['legacy.cantera.descubridor']).toBeUndefined();
    expect(T.nodes['legacy.cantera.organizador']).toBeUndefined();
  });

  it('los roles inertes del catálogo viejo no generan nodos compat', () => {
    const T = window.STAFFTREE;
    // comunicacion dejó la lista en F2-5 (spec f2-prensa): su especie tiene
    // consumidor real en pressMatch y genera sus tres anclas compat —
    // verificado en el bloque de la hornada más abajo. prensa sigue inerte:
    // sus fx pre_* no tienen consumidor.
    for (const rid of ['entrenador', 'contable', 'estadio', 'mantenimiento', 'cesped', 'seguridad', 'director_general', 'administracion', 'prensa', 'marketing', 'comercial', 'analista_mercado']) {
      expect(Object.keys(T.nodes).some(id => id.startsWith(`legacy.${rid}.`))).toBe(false);
    }
  });

  it('F2-5 — el director de comunicación abre con sus tres anclas compat', () => {
    const T = window.STAFFTREE;
    const anclas = {
      publicas: ['com_publicas', 'relaciones'],
      institucional: ['com_institucional', 'imagen'],
      crisis: ['com_crisis', 'crisis'],
    };
    for (const [spec, [fx, attr]] of Object.entries(anclas)) {
      const id = `legacy.comunicacion.${spec}`;
      expect(T.legacyMap[`comunicacion.${spec}`], spec).toBe(id);
      const n = T.nodes[id];
      expect(n.legacy).toBe(true);
      expect(n.role).toBe('comunicacion');
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].consumer).toBe('pressMatch');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(n.effects[0].capGroup).toBe(`com-${spec}`);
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

describe('F3.3 — el árbol real del fisioterapeuta y el rehabilitador (matriz C3)', () => {
  it('el fisio registra cuatro ramas en orden y el rehabilitador solo la compartida', () => {
    const T = window.STAFFTREE;
    expect(T.roles.fisioterapeuta.branches).toEqual(['fisio.recuperacion', 'fisio.rehabilitacion', 'fisio.prevencion', 'fisio.cargas']);
    expect(T.roles.rehabilitador.branches).toEqual(['fisio.rehabilitacion']);
    // la compartición es de catálogo: la rama declara las dos plazas
    expect(T.branches['fisio.rehabilitacion'].roles).toEqual(['fisioterapeuta', 'rehabilitador']);
    // y las ramas propias NO se registran en el hermano
    expect(T.branches['fisio.recuperacion'].roles).toEqual(['fisioterapeuta']);
    expect(T.branches['fisio.prevencion'].roles).toEqual(['fisioterapeuta']);
    expect(T.branches['fisio.cargas'].roles).toEqual(['fisioterapeuta']);
    // tamaños: 7 + 5 + 7 + 3 = 22 nodos investigables para el fisio, 5 para el rehabilitador
    expect(window.STAFF.nodesForRole('fisioterapeuta')).toHaveLength(22);
    expect(window.STAFF.nodesForRole('rehabilitador')).toHaveLength(5);
    expect(window.STAFF.nodesForRole('rehabilitador').map((n: any) => n.id)).toEqual(
      window.STAFF.nodesForRole('fisioterapeuta').filter((n: any) => n.branch === 'fisio.rehabilitacion').map((n: any) => n.id));
  });

  it('los cuatro pilotos de fisio.recuperacion quedaron intactos bit a bit', () => {
    const T = window.STAFFTREE;
    const pilotos: Record<string, [string, number, number, number, string]> = {
      'fisio.recuperacion.fundamentos': ['fisio_rapida', 0.5, 10, 5, 'recuperacion'],
      'fisio.recuperacion.muscular': ['fisio_muscular', 0.55, 12, 6, 'tratamiento'],
      'fisio.recuperacion.articular': ['fisio_articular', 0.55, 12, 6, 'rehabilitacion'],
      'fisio.recuperacion.graves': ['fisio_avanzada', 0.6, 18, 9, 'rehabilitacion'],
    };
    for (const [id, [fx, mag, coste, semanas, attr]] of Object.entries(pilotos)) {
      const n = T.nodes[id];
      expect(n, id).toBeTruthy();
      expect(n.tier).toBe('fundamentos');
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].magnitude).toBe(mag);
      expect(n.cost).toBe(coste);
      expect(n.durationWeeks).toBe(semanas);
      expect(n.affinityAttr).toBe(attr);
    }
    expect(T.nodes['fisio.recuperacion.graves'].requires.all).toEqual(['fisio.recuperacion.muscular', 'fisio.recuperacion.articular']);
  });

  it('efectos y consumidores: las claves nuevas apuntan a su consumidor cableado F3.3', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, string> = {
      fisio_rapida: 'scopedRecovery', fisio_muscular: 'scopedRecovery',
      fisio_articular: 'scopedRecovery', fisio_avanzada: 'scopedRecovery',
      rehab_articular: 'scopedRecovery', rehab_grave: 'scopedRecovery',
      menos_lesiones: 'injuryChance', control_cargas: 'injuryChance',
      prevencion_muscular: 'injuryPrevention', prevencion_articular: 'injuryPrevention',
    };
    for (const bid of T.roles.fisioterapeuta.branches) {
      for (const nid of T.branches[bid].nodes) {
        for (const fx of T.nodes[nid].effects) {
          expect(esperado[fx.key], `${nid}: consumidor de ${fx.key}`).toBeTruthy();
          expect(fx.consumer).toBe(esperado[fx.key]);
          expect(T.CONSUMER_OF_FX[fx.key]).toBe(esperado[fx.key]);
          expect(fx.magnitude).toBeGreaterThan(0);
          expect(fx.magnitude).toBeLessThanOrEqual(1);
        }
      }
    }
    expect(T.CONSUMERS).toContain('injuryChance');
    expect(T.CONSUMERS).toContain('injuryPrevention');
    // grupos de cap documentados: la recuperación comparte el suyo histórico
    // (tope 0.5 del consumidor, contrato §G2) y las prevenciones tienen los suyos
    expect(T.CAPGROUP_OF_FX.rehab_articular).toBe('recuperacion');
    expect(T.CAPGROUP_OF_FX.rehab_grave).toBe('recuperacion');
    expect(T.CAPGROUP_OF_FX.menos_lesiones).toBe('prevencion-general');
    expect(T.CAPGROUP_OF_FX.control_cargas).toBe('control-cargas');
    expect(T.CAPGROUP_OF_FX.prevencion_muscular).toBe('prevencion-familias');
  });

  it('requisitos: cadenas encadenadas, cruce entre ramas y el multi-efecto experto', () => {
    const T = window.STAFFTREE;
    // recuperación: la dirección exige el postpartido Y un apoyo especializado (any)
    expect(T.nodes['fisio.recuperacion.postpartido'].requires.all).toEqual(['fisio.recuperacion.fundamentos']);
    expect(T.nodes['fisio.recuperacion.direccion'].requires.all).toEqual(['fisio.recuperacion.postpartido']);
    expect(T.nodes['fisio.recuperacion.direccion'].requires.any).toEqual(['fisio.recuperacion.muscular_profunda', 'fisio.recuperacion.graves']);
    // rehabilitación compartida: retorno exige las dos vías intermedias y
    // la larga duración corona la cadena con DOS efectos de familia
    expect(T.nodes['fisio.rehabilitacion.retorno'].requires.all).toEqual(['fisio.rehabilitacion.prolongada', 'fisio.rehabilitacion.carga']);
    const larga = T.nodes['fisio.rehabilitacion.larga_duracion'];
    expect(larga.requires.all).toEqual(['fisio.rehabilitacion.retorno']);
    expect(larga.tier).toBe('experto');
    expect(larga.effects.map((f: any) => f.key).sort()).toEqual(['rehab_articular', 'rehab_grave']);
    // prevención: el experto exige protocolos Y una protección de familia (any)
    expect(T.nodes['fisio.prevencion.integral'].requires.all).toEqual(['fisio.prevencion.protocolos']);
    expect(T.nodes['fisio.prevencion.integral'].requires.any).toEqual(['fisio.prevencion.muscular_avanzada', 'fisio.prevencion.articular_avanzada']);
    expect(T.nodes['fisio.prevencion.integral'].tier).toBe('experto');
    // control de cargas: cadena limpia de tres eslabones
    expect(T.nodes['fisio.cargas.rotacion'].requires.all).toEqual(['fisio.cargas.esfuerzo']);
    expect(T.nodes['fisio.cargas.congestion'].requires.all).toEqual(['fisio.cargas.rotacion']);
    // escala del doc 09: fundamentos 6-8, intermedios 12-14, avanzados 20-22, experto ~40
    for (const nid of T.branches['fisio.rehabilitacion'].nodes.concat(T.branches['fisio.prevencion'].nodes, T.branches['fisio.cargas'].nodes)) {
      const n = T.nodes[nid];
      if (n.tier === 'fundamentos') expect(n.durationWeeks, nid).toBeLessThanOrEqual(9);
      if (n.tier === 'intermedio') { expect(n.durationWeeks, nid).toBeGreaterThanOrEqual(12); expect(n.durationWeeks, nid).toBeLessThanOrEqual(14); }
      if (n.tier === 'avanzado') { expect(n.durationWeeks, nid).toBeGreaterThanOrEqual(20); expect(n.durationWeeks, nid).toBeLessThanOrEqual(22); }
      if (n.tier === 'experto') expect(n.durationWeeks, nid).toBeGreaterThanOrEqual(36);
    }
    // el camino entero de la rama compartida es multi-temporada real
    const cadenaCompartida = ['articular', 'prolongada', 'carga', 'retorno', 'larga_duracion']
      .reduce((s, x) => s + T.nodes['fisio.rehabilitacion.' + x].durationWeeks, 0);
    expect(cadenaCompartida).toBeGreaterThanOrEqual(80);
  });

  it('el mosaico de afinidades de la rama compartida: cada plaza modula con las suyas', () => {
    const T = window.STAFFTREE;
    const attrsDe = (rid: string) => window.STAFFDEF.ROLES[rid].attrs;
    // «rehabilitacion» es la característica compartida exacta del oficio
    expect(attrsDe('fisioterapeuta')).toContain('rehabilitacion');
    expect(attrsDe('rehabilitador')).toContain('rehabilitacion');
    // tratamiento es fisio puro; readaptacion/recuperacion_funcional/seguimiento son del hermano
    expect(attrsDe('fisioterapeuta')).toContain('tratamiento');
    expect(attrsDe('rehabilitador')).not.toContain('tratamiento');
    for (const a of ['readaptacion', 'recuperacion_funcional', 'seguimiento']) {
      expect(attrsDe('rehabilitador')).toContain(a);
      expect(attrsDe('fisioterapeuta')).not.toContain(a);
    }
    // el reparto del catálogo: entrada y maestría compartidas, profundidad en mosaico
    expect(T.nodes['fisio.rehabilitacion.articular'].affinityAttr).toBe('rehabilitacion');
    expect(T.nodes['fisio.rehabilitacion.larga_duracion'].affinityAttr).toBe('rehabilitacion');
    expect(T.nodes['fisio.rehabilitacion.carga'].affinityAttr).toBe('tratamiento');
    expect(T.nodes['fisio.rehabilitacion.prolongada'].affinityAttr).toBe('recuperacion_funcional');
    expect(T.nodes['fisio.rehabilitacion.retorno'].affinityAttr).toBe('seguimiento');
    // medido en researchQuote: el fisio va neutro en prolongada (no tiene la
    // característica) y modula en carga (tratamiento es suyo); el hermano al revés
    const fisio = { attrs: { tratamiento: { v: 85, pot: 90, ease: 1.3 } } };
    expect(window.STAFF.researchQuote(fisio, 'fisio.rehabilitacion.prolongada', 1).mod).toBe(0);
    expect(window.STAFF.researchQuote(fisio, 'fisio.rehabilitacion.carga', 1).mod).toBeGreaterThan(0);
    const rehab = { attrs: { recuperacion_funcional: { v: 85, pot: 90, ease: 1.3 } } };
    expect(window.STAFF.researchQuote(rehab, 'fisio.rehabilitacion.carga', 1).mod).toBe(0);
    expect(window.STAFF.researchQuote(rehab, 'fisio.rehabilitacion.prolongada', 1).mod).toBeGreaterThan(0);
    // y cualquiera de los dos modula en la entrada compartida si tiene la característica
    const fisioAmbos = { attrs: { rehabilitacion: { v: 85, pot: 90, ease: 1.3 } } };
    expect(window.STAFF.researchQuote(fisioAmbos, 'fisio.rehabilitacion.articular', 1).mod).toBeGreaterThan(0);
  });

  it('anti-apilamiento por máximo: las claves crecen en profundidad y el consumidor no se mueve', () => {
    const T = window.STAFFTREE;
    // fisio_rapida: fundamentos 0.5 → postpartido 0.7 → dirección 0.85
    expect(T.nodes['fisio.recuperacion.postpartido'].effects[0].key).toBe('fisio_rapida');
    expect(T.nodes['fisio.recuperacion.direccion'].effects[0].key).toBe('fisio_rapida');
    expect(T.nodes['fisio.recuperacion.postpartido'].effects[0].magnitude).toBeGreaterThan(T.nodes['fisio.recuperacion.fundamentos'].effects[0].magnitude);
    expect(T.nodes['fisio.recuperacion.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['fisio.recuperacion.postpartido'].effects[0].magnitude);
    // menos_lesiones: 0.5 → 0.7 → 0.9 en tres eslabones
    expect(T.nodes['fisio.prevencion.sobrecargas'].effects[0].magnitude).toBe(0.5);
    expect(T.nodes['fisio.prevencion.protocolos'].effects[0].magnitude).toBe(0.7);
    expect(T.nodes['fisio.prevencion.integral'].effects[0].magnitude).toBe(0.9);
    // las familias de prevención crecen en su pareja intermedia
    expect(T.nodes['fisio.prevencion.muscular_avanzada'].effects[0].magnitude).toBeGreaterThan(T.nodes['fisio.prevencion.muscular'].effects[0].magnitude);
    // y effectsOf entrega el máximo con dos profesionales en la misma clave
    const a: any = { attrs: { rehabilitacion: { v: 90, pot: 90, ease: 1 } }, knowledge: ['fisio.rehabilitacion.articular'] };
    const b: any = { attrs: { rehabilitacion: { v: 40, pot: 50, ease: 1 } }, knowledge: ['fisio.rehabilitacion.articular'] };
    const fx = window.STAFF.effectsOf({ x: a, y: b });
    expect(fx.rehab_articular).toBeLessThanOrEqual(0.5);
    expect(fx.rehab_articular).toBeCloseTo(window.STAFF.effectsOf({ x: a }).rehab_articular, 5);
  });

  it('motor: stateOf desbloquea la cadena compartida y el cruce any de la dirección', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'fisio.rehabilitacion.retorno')).toBe('blocked');
    emp.knowledge = ['fisio.rehabilitacion.prolongada'];
    expect(window.STAFF.stateOf(emp, 'fisio.rehabilitacion.retorno')).toBe('blocked');
    emp.knowledge.push('fisio.rehabilitacion.carga');
    expect(window.STAFF.stateOf(emp, 'fisio.rehabilitacion.retorno')).toBe('available');
    // la dirección de la recuperación: all obligatorio + any flexible
    const emp2: any = { attrs: {}, knowledge: ['fisio.recuperacion.postpartido'] };
    expect(window.STAFF.stateOf(emp2, 'fisio.recuperacion.direccion')).toBe('blocked');
    emp2.knowledge.push('fisio.recuperacion.graves');
    expect(window.STAFF.stateOf(emp2, 'fisio.recuperacion.direccion')).toBe('available');
  });
});

describe('F3.4 — el árbol real del entrenador de porteros (matriz C9, decisión (b) de §D-8)', () => {
  const RAMAS = ['por.metodo', 'por.tecnica', 'por.pies', 'por.consistencia'];

  it('cuatro ramas en orden con 12 nodos investigables y la fusión compat registrada', () => {
    const T = window.STAFFTREE;
    expect(T.roles.porteros.branches).toEqual(RAMAS);
    expect(window.STAFF.nodesForRole('porteros')).toHaveLength(12);
    // tamaños por rama: método 4, técnica 3, pies 2, consistencia 3
    expect(T.branches['por.metodo'].nodes).toHaveLength(4);
    expect(T.branches['por.tecnica'].nodes).toHaveLength(3);
    expect(T.branches['por.pies'].nodes).toHaveLength(2);
    expect(T.branches['por.consistencia'].nodes).toHaveLength(3);
    // la fusión: las cuatro especies comparten la clave unificada escalando
    // cada una sobre SU característica original — bit a bit en el consumidor
    const esperado: Record<string, string> = {
      reflejos: 'reflejos', aereo: 'juego_aereo', colocacion: 'colocacion', pies: 'tecnica',
    };
    for (const [spec, attr] of Object.entries(esperado)) {
      const n = T.nodes[`legacy.porteros.metodo_${spec}`];
      expect(n, spec).toBeTruthy();
      expect(n.effects[0].key).toBe('portero_metodo');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(n.effects[0].magnitude).toBe(1);
      expect(n.effects[0].scaling).toBe('legacyAttr');
      expect(T.legacyMap[`porteros.${spec}`]).toBe(`legacy.porteros.metodo_${spec}`);
      expect(T.nodeMigrations[`legacy.porteros.${spec}`]).toBe(`legacy.porteros.metodo_${spec}`);
    }
  });

  it('efectos y consumidores: método/técnica/pies a trainWeek, consistencia a keeperFormMul', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, string> = {
      portero_metodo: 'trainWeek', portero_po: 'trainWeek',
      portero_pies: 'trainWeek', portero_consistencia: 'keeperFormMul',
    };
    const vistos = new Set<string>();
    for (const bid of RAMAS) {
      for (const nid of T.branches[bid].nodes) {
        for (const fx of T.nodes[nid].effects) {
          vistos.add(fx.key);
          expect(esperado[fx.key], `${nid}: consumidor de ${fx.key}`).toBeTruthy();
          expect(fx.consumer).toBe(esperado[fx.key]);
          expect(T.CONSUMER_OF_FX[fx.key]).toBe(esperado[fx.key]);
          expect(fx.magnitude).toBeGreaterThan(0);
          expect(fx.magnitude).toBeLessThanOrEqual(1);
        }
      }
    }
    expect([...vistos].sort()).toEqual(['portero_consistencia', 'portero_metodo', 'portero_pies', 'portero_po']);
    expect(T.CONSUMERS).toContain('keeperFormMul');
    // los capGroups documentan las dos familias de techo: la formación
    // comparte el suyo histórico y la consistencia tiene el propio
    expect(T.CAPGROUP_OF_FX.portero_metodo).toBe('porteros-entreno');
    expect(T.CAPGROUP_OF_FX.portero_po).toBe('porteros-entreno');
    expect(T.CAPGROUP_OF_FX.portero_pies).toBe('porteros-entreno');
    expect(T.CAPGROUP_OF_FX.portero_consistencia).toBe('porteros-consistencia');
  });

  it('requisitos: cadenas encadenadas y el cruce any del experto multi-rama', () => {
    const T = window.STAFFTREE;
    // método: cadena limpia de cuatro eslabones, el experto exige además una
    // especialización intermedia de cualquiera de las otras tres ramas
    expect(T.nodes['por.metodo.sesiones'].requires.all).toEqual(['por.metodo.fundamentos']);
    expect(T.nodes['por.metodo.planificacion'].requires.all).toEqual(['por.metodo.sesiones']);
    expect(T.nodes['por.metodo.direccion'].requires.all).toEqual(['por.metodo.planificacion']);
    expect(T.nodes['por.metodo.direccion'].requires.any).toEqual(['por.tecnica.colocacion', 'por.pies.distribucion', 'por.consistencia.preparacion']);
    expect(T.nodes['por.metodo.direccion'].tier).toBe('experto');
    // técnica y consistencia: cadenas de tres; pies: dos eslabones
    expect(T.nodes['por.tecnica.colocacion'].requires.all).toEqual(['por.tecnica.reflejos']);
    expect(T.nodes['por.tecnica.aereo'].requires.all).toEqual(['por.tecnica.colocacion']);
    expect(T.nodes['por.pies.distribucion'].requires.all).toEqual(['por.pies.fundamentos']);
    expect(T.nodes['por.consistencia.preparacion'].requires.all).toEqual(['por.consistencia.concentracion']);
    expect(T.nodes['por.consistencia.consistencia'].requires.all).toEqual(['por.consistencia.preparacion']);
    // las entradas de las cuatro ramas son independientes (patrón fisio):
    // la especialización no exige el tronco — el método es un camino, no un peaje
    expect(T.nodes['por.tecnica.reflejos'].requires.all).toEqual([]);
    expect(T.nodes['por.pies.fundamentos'].requires.all).toEqual([]);
    expect(T.nodes['por.consistencia.concentracion'].requires.all).toEqual([]);
    // escala del doc 09: fundamentos 5-7, intermedios 12, avanzados 20, experto 36
    for (const bid of RAMAS) {
      for (const nid of T.branches[bid].nodes) {
        const n = T.nodes[nid];
        if (n.tier === 'fundamentos') expect(n.durationWeeks, nid).toBeLessThanOrEqual(9);
        if (n.tier === 'intermedio') { expect(n.durationWeeks, nid).toBeGreaterThanOrEqual(12); expect(n.durationWeeks, nid).toBeLessThanOrEqual(14); }
        if (n.tier === 'avanzado') { expect(n.durationWeeks, nid).toBeGreaterThanOrEqual(20); expect(n.durationWeeks, nid).toBeLessThanOrEqual(22); }
        if (n.tier === 'experto') expect(n.durationWeeks, nid).toBeGreaterThanOrEqual(36);
      }
    }
    // el camino del experto es multi-temporada real: tronco + apoyo intermedio
    const camino = ['por.metodo.fundamentos', 'por.metodo.sesiones', 'por.metodo.planificacion', 'por.metodo.direccion', 'por.tecnica.reflejos', 'por.tecnica.colocacion']
      .reduce((s, id) => s + T.nodes[id].durationWeeks, 0);
    expect(camino).toBeGreaterThanOrEqual(80);
  });

  it('anti-apilamiento por máximo: la profundidad alimenta las mismas claves y el consumidor no se mueve', () => {
    const T = window.STAFFTREE;
    // método: 0.5 → 0.7 → 0.85 → 0.92 en la misma clave
    expect(T.nodes['por.metodo.sesiones'].effects[0].key).toBe('portero_metodo');
    expect(T.nodes['por.metodo.sesiones'].effects[0].magnitude).toBeGreaterThan(T.nodes['por.metodo.fundamentos'].effects[0].magnitude);
    expect(T.nodes['por.metodo.planificacion'].effects[0].magnitude).toBeGreaterThan(T.nodes['por.metodo.sesiones'].effects[0].magnitude);
    expect(T.nodes['por.metodo.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['por.metodo.planificacion'].effects[0].magnitude);
    expect(T.nodes['por.metodo.direccion'].effects[0].magnitude).toBeLessThanOrEqual(1);
    // técnica y consistencia crecen igual dentro de su clave
    expect(T.nodes['por.tecnica.aereo'].effects[0].key).toBe('portero_po');
    expect(T.nodes['por.tecnica.aereo'].effects[0].magnitude).toBeGreaterThan(T.nodes['por.tecnica.reflejos'].effects[0].magnitude);
    expect(T.nodes['por.consistencia.consistencia'].effects[0].key).toBe('portero_consistencia');
    expect(T.nodes['por.consistencia.consistencia'].effects[0].magnitude).toBeGreaterThan(T.nodes['por.consistencia.concentracion'].effects[0].magnitude);
    // effectsOf entrega el máximo con dos piezas de la misma clave: el ancla
    // fusionada y el método investigado no se apilan
    const emp: any = {
      attrs: { reflejos: { v: 80, pot: 90, ease: 1 }, tecnica: { v: 90, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['legacy.porteros.metodo_reflejos', 'por.metodo.fundamentos'],
    };
    const fx = window.STAFF.effectsOf({ porteros: emp });
    // el máximo entre el ancla (0.80) y el fundamentos (0.5×calidad): jamás la suma
    expect(fx.portero_metodo).toBeLessThanOrEqual(0.85);
    const soloAncla: any = {
      attrs: { reflejos: { v: 80, pot: 90, ease: 1 }, tecnica: { v: 90, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['legacy.porteros.metodo_reflejos'],
    };
    expect(window.STAFF.effectsOf({ porteros: soloAncla }).portero_metodo).toBeCloseTo(0.8, 5);
  });

  it('motor: stateOf desbloquea el experto solo con el tronco Y un apoyo intermedio', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'por.metodo.direccion')).toBe('blocked');
    emp.knowledge = ['por.metodo.fundamentos', 'por.metodo.sesiones', 'por.metodo.planificacion'];
    expect(window.STAFF.stateOf(emp, 'por.metodo.direccion')).toBe('blocked');
    emp.knowledge.push('por.tecnica.colocacion');
    expect(window.STAFF.stateOf(emp, 'por.metodo.direccion')).toBe('available');
    // los compat fusionados no se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.porteros.metodo_reflejos')).not.toBeNull();
  });
});


describe('F3.5 — los árboles reales de la cantera: juvenil, coordinador y director (matriz C8/C-ANX)', () => {
  it('juvenil: cuatro ramas en orden con 12 nodos y la fusión compat registrada', () => {
    const T = window.STAFFTREE;
    expect(T.roles.entrenador_juvenil.branches).toEqual(['juv.metodo', 'juv.tecnica', 'juv.fisica', 'juv.posicional']);
    expect(window.STAFF.nodesForRole('entrenador_juvenil')).toHaveLength(12);
    expect(T.branches['juv.metodo'].nodes).toHaveLength(4);
    expect(T.branches['juv.tecnica'].nodes).toHaveLength(3);
    expect(T.branches['juv.fisica'].nodes).toHaveLength(3);
    expect(T.branches['juv.posicional'].nodes).toHaveLength(2);
    // la fusión: las cuatro especies comparten juvenil_metodo escalando
    // cada una sobre SU característica original — bit a bit en promote
    const esperado: Record<string, string> = {
      tecnica: 'tecnica', tactica: 'tactica', fisica: 'desarrollo', formativa: 'desarrollo',
    };
    for (const [spec, attr] of Object.entries(esperado)) {
      const n = T.nodes[`legacy.entrenador_juvenil.metodo_${spec}`];
      expect(n, spec).toBeTruthy();
      expect(n.effects[0].key).toBe('juvenil_metodo');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(n.effects[0].magnitude).toBe(1);
      expect(n.effects[0].scaling).toBe('legacyAttr');
      expect(n.effects[0].consumer).toBe('promote');
      expect(T.legacyMap[`entrenador_juvenil.${spec}`]).toBe(`legacy.entrenador_juvenil.metodo_${spec}`);
      expect(T.nodeMigrations[`legacy.entrenador_juvenil.${spec}`]).toBe(`legacy.entrenador_juvenil.metodo_${spec}`);
    }
  });

  it('coordinador: la posicional compartida primero y el tronco de estructura, con la fusión registrada', () => {
    const T = window.STAFFTREE;
    expect(T.roles.coord_inferiores.branches).toEqual(['juv.posicional', 'coord.estructura']);
    expect(window.STAFF.nodesForRole('coord_inferiores')).toHaveLength(6);
    expect(T.branches['coord.estructura'].nodes).toHaveLength(4);
    // la rama posicional es COMPARTIDA entre las dos plazas (precedente de
    // la rehabilitación de F3.3): el mismo nodo, investigado por cualquiera
    // de los dos, rinde en el consumidor de conversión
    expect(T.branches['juv.posicional'].roles).toEqual(['entrenador_juvenil', 'coord_inferiores']);
    const esperado: Record<string, string> = {
      tecnica: 'organizacion', equipos: 'organizacion', seguimiento: 'seguimiento_juvenil',
    };
    for (const [spec, attr] of Object.entries(esperado)) {
      const n = T.nodes[`legacy.coord_inferiores.metodo_${spec}`];
      expect(n, spec).toBeTruthy();
      expect(n.effects[0].key).toBe('coord_estructura');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(n.effects[0].consumer).toBe('trainWeek');
      expect(T.legacyMap[`coord_inferiores.${spec}`]).toBe(`legacy.coord_inferiores.metodo_${spec}`);
      expect(T.nodeMigrations[`legacy.coord_inferiores.${spec}`]).toBe(`legacy.coord_inferiores.metodo_${spec}`);
    }
  });

  it('cantera: dos ramas con 7 nodos — evolución y currículum, sin fusión (las especies no eran el mismo efecto)', () => {
    const T = window.STAFFTREE;
    expect(T.roles.cantera.branches).toEqual(['cant.evolucion', 'cant.tecnica']);
    expect(window.STAFF.nodesForRole('cantera')).toHaveLength(7);
    expect(T.branches['cant.evolucion'].nodes).toHaveLength(4);
    expect(T.branches['cant.tecnica'].nodes).toHaveLength(3);
    // las dos especies cableadas conservan su nodo compat PROPIO — jamás se
    // funden: producen efectos distintos en consumidores distintos
    expect(T.legacyMap['cantera.formador']).toBe('legacy.cantera.formador');
    expect(T.nodes['legacy.cantera.formador'].effects[0].key).toBe('filial_evolucion');
    expect(T.legacyMap['cantera.tecnico']).toBe('legacy.cantera.tecnico');
    expect(T.nodes['legacy.cantera.tecnico'].effects[0].key).toBe('filial_tecnica');
    // las dos anclas escalan sobre el fallback attrs[0] del sistema anterior
    // (organizacion_cantera — ni filial_evolucion ni filial_tecnica tenían
    // entrada en FX_ATTR: la misma resolución exacta, hallazgo de F1.1)
    expect(T.nodes['legacy.cantera.formador'].effects[0].scalingAttr).toBe('organizacion_cantera');
    expect(T.nodes['legacy.cantera.tecnico'].effects[0].scalingAttr).toBe('organizacion_cantera');
    expect(T.FX_ATTR['filial_tecnica']).toBeUndefined();
    expect(T.FX_ATTR['filial_evolucion']).toBeUndefined();
  });

  it('efectos y consumidores: metodo a promote, dimensiones y posicional a trainWeek, capGroups documentados', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, string> = {
      juvenil_metodo: 'promote', juvenil_tecnica: 'trainWeek', juvenil_fisica: 'trainWeek',
      adaptacion_posicional: 'trainWeek', coord_estructura: 'trainWeek',
      filial_evolucion: 'trainWeek', filial_tecnica: 'trainWeek',
    };
    const vistos = new Set<string>();
    for (const rol of ['entrenador_juvenil', 'coord_inferiores', 'cantera']) {
      for (const bid of T.roles[rol].branches) {
        for (const nid of T.branches[bid].nodes) {
          for (const fx of T.nodes[nid].effects) {
            vistos.add(fx.key);
            expect(esperado[fx.key], `${nid}: consumidor de ${fx.key}`).toBeTruthy();
            expect(fx.consumer).toBe(esperado[fx.key]);
            expect(T.CONSUMER_OF_FX[fx.key]).toBe(esperado[fx.key]);
            expect(fx.magnitude).toBeGreaterThan(0);
            expect(fx.magnitude).toBeLessThanOrEqual(1);
          }
        }
      }
    }
    expect([...vistos].sort()).toEqual(['adaptacion_posicional', 'coord_estructura', 'filial_evolucion', 'filial_tecnica', 'juvenil_fisica', 'juvenil_metodo', 'juvenil_tecnica'].sort());
    // las familias de techo: la progresión comparte el capGroup histórico
    // (0.8 documentado en trainWeek) y el debut tiene el suyo propio
    expect(T.CAPGROUP_OF_FX.filial_evolucion).toBe('cantera-progresion');
    expect(T.CAPGROUP_OF_FX.filial_tecnica).toBe('cantera-progresion');
    expect(T.CAPGROUP_OF_FX.coord_estructura).toBe('cantera-progresion');
    expect(T.CAPGROUP_OF_FX.juvenil_tecnica).toBe('cantera-progresion');
    expect(T.CAPGROUP_OF_FX.juvenil_fisica).toBe('cantera-progresion');
    expect(T.CAPGROUP_OF_FX.adaptacion_posicional).toBe('cantera-progresion');
    expect(T.CAPGROUP_OF_FX.juvenil_metodo).toBe('juvenil-debut');
  });

  it('requisitos: cadenas encadenadas, expertos con cruce any y la posicional compartida', () => {
    const T = window.STAFFTREE;
    // método juvenil: cadena de cuatro, el experto exige un apoyo intermedio
    // de cualquiera de las tres ramas de dimensión/posicional
    expect(T.nodes['juv.metodo.sesiones'].requires.all).toEqual(['juv.metodo.fundamentos']);
    expect(T.nodes['juv.metodo.planificacion'].requires.all).toEqual(['juv.metodo.sesiones']);
    expect(T.nodes['juv.metodo.direccion'].requires.all).toEqual(['juv.metodo.planificacion']);
    expect(T.nodes['juv.metodo.direccion'].requires.any).toEqual(['juv.tecnica.perfeccionamiento', 'juv.fisica.potenciacion', 'juv.posicional.reconversion']);
    expect(T.nodes['juv.metodo.direccion'].tier).toBe('experto');
    // técnica y física: cadenas de tres eslabones
    expect(T.nodes['juv.tecnica.perfeccionamiento'].requires.all).toEqual(['juv.tecnica.fundamentos']);
    expect(T.nodes['juv.tecnica.escuela'].requires.all).toEqual(['juv.tecnica.perfeccionamiento']);
    expect(T.nodes['juv.fisica.potenciacion'].requires.all).toEqual(['juv.fisica.fundamentos']);
    expect(T.nodes['juv.fisica.maduracion'].requires.all).toEqual(['juv.fisica.potenciacion']);
    // posicional: dos eslabones
    expect(T.nodes['juv.posicional.reconversion'].requires.all).toEqual(['juv.posicional.fundamentos']);
    // las entradas de las ramas son independientes del tronco (patrón fisio)
    expect(T.nodes['juv.tecnica.fundamentos'].requires.all).toEqual([]);
    expect(T.nodes['juv.fisica.fundamentos'].requires.all).toEqual([]);
    expect(T.nodes['juv.posicional.fundamentos'].requires.all).toEqual([]);
    // estructura del coordinador: cadena de cuatro, el experto exige la
    // posicional compartida (el único cruce any entre plazas de la línea)
    expect(T.nodes['coord.estructura.transiciones'].requires.all).toEqual(['coord.estructura.fundamentos']);
    expect(T.nodes['coord.estructura.planificacion'].requires.all).toEqual(['coord.estructura.transiciones']);
    expect(T.nodes['coord.estructura.direccion'].requires.all).toEqual(['coord.estructura.planificacion']);
    expect(T.nodes['coord.estructura.direccion'].requires.any).toEqual(['juv.posicional.reconversion']);
    // cantera: evolución cadena de cuatro con el currículum como apoyo any,
    // currículum cadena de tres
    expect(T.nodes['cant.evolucion.plan'].requires.all).toEqual(['cant.evolucion.fundamentos']);
    expect(T.nodes['cant.evolucion.planificacion'].requires.all).toEqual(['cant.evolucion.plan']);
    expect(T.nodes['cant.evolucion.direccion'].requires.any).toEqual(['cant.tecnica.identidad']);
    expect(T.nodes['cant.tecnica.identidad'].requires.all).toEqual(['cant.tecnica.curriculum']);
    expect(T.nodes['cant.tecnica.sello'].requires.all).toEqual(['cant.tecnica.identidad']);
  });

  it('anti-apilamiento por máximo: la profundidad crece dentro de cada clave sin mover el consumidor', () => {
    const T = window.STAFFTREE;
    expect(T.nodes['juv.metodo.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['juv.metodo.planificacion'].effects[0].magnitude);
    expect(T.nodes['juv.metodo.direccion'].effects[0].magnitude).toBeLessThanOrEqual(1);
    expect(T.nodes['juv.tecnica.escuela'].effects[0].magnitude).toBeGreaterThan(T.nodes['juv.tecnica.perfeccionamiento'].effects[0].magnitude);
    expect(T.nodes['juv.fisica.maduracion'].effects[0].magnitude).toBeGreaterThan(T.nodes['juv.fisica.potenciacion'].effects[0].magnitude);
    expect(T.nodes['juv.posicional.reconversion'].effects[0].magnitude).toBeGreaterThan(T.nodes['juv.posicional.fundamentos'].effects[0].magnitude);
    expect(T.nodes['coord.estructura.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['coord.estructura.planificacion'].effects[0].magnitude);
    expect(T.nodes['cant.evolucion.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['cant.evolucion.planificacion'].effects[0].magnitude);
    expect(T.nodes['cant.tecnica.sello'].effects[0].magnitude).toBeGreaterThan(T.nodes['cant.tecnica.identidad'].effects[0].magnitude);
    // effectsOf entrega el máximo con dos piezas de la misma clave
    const emp: any = {
      attrs: { tecnica: { v: 80, pot: 90, ease: 1 }, desarrollo: { v: 90, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['legacy.entrenador_juvenil.metodo_tecnica', 'juv.metodo.fundamentos'],
    };
    const fx = window.STAFF.effectsOf({ entrenador_juvenil: emp });
    expect(fx.juvenil_metodo).toBeLessThanOrEqual(0.85);
    const soloAncla: any = {
      attrs: { tecnica: { v: 80, pot: 90, ease: 1 }, desarrollo: { v: 90, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['legacy.entrenador_juvenil.metodo_tecnica'],
    };
    expect(window.STAFF.effectsOf({ entrenador_juvenil: soloAncla }).juvenil_metodo).toBeCloseTo(0.8, 5);
  });

  it('motor: el experto del juvenil exige tronco Y apoyo de dimensión; el del coordinador exige la posicional compartida', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'juv.metodo.direccion')).toBe('blocked');
    emp.knowledge = ['juv.metodo.fundamentos', 'juv.metodo.sesiones', 'juv.metodo.planificacion'];
    expect(window.STAFF.stateOf(emp, 'juv.metodo.direccion')).toBe('blocked');
    emp.knowledge.push('juv.posicional.reconversion');
    expect(window.STAFF.stateOf(emp, 'juv.metodo.direccion')).toBe('available');
    const coord: any = { attrs: {}, knowledge: ['coord.estructura.fundamentos', 'coord.estructura.transiciones', 'coord.estructura.planificacion'] };
    expect(window.STAFF.stateOf(coord, 'coord.estructura.direccion')).toBe('blocked');
    coord.knowledge.push('juv.posicional.reconversion');
    expect(window.STAFF.stateOf(coord, 'coord.estructura.direccion')).toBe('available');
    // los compat fusionados no se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_juvenil.metodo_tecnica')).not.toBeNull();
    expect(window.STAFF.canStart(coord, 'legacy.coord_inferiores.metodo_tecnica')).not.toBeNull();
  });

  it('la afinidad de la posicional compartida modula por plaza: el coordinador la investiga con su evaluación, el juvenil escala neutro en reconversión', () => {
    // mosaico de afinidades del precedente F3.3: cada profesional modula con
    // las características innatas de su plaza y escala neutro en las que no
    // tiene — reconversión escala sobre evaluacion_juvenil, que solo existe
    // en la plaza del coordinador
    const coord: any = {
      role: 'coord_inferiores',
      attrs: { evaluacion_juvenil: { v: 90, pot: 99, ease: 1.4 }, organizacion: { v: 50, pot: 99, ease: 1 } },
      univ: { experiencia: 80 }, knowledge: [],
    };
    const juv: any = {
      role: 'entrenador_juvenil',
      attrs: { tactica: { v: 90, pot: 99, ease: 1.4 }, desarrollo: { v: 50, pot: 99, ease: 1 } },
      univ: { experiencia: 80 }, knowledge: [],
    };
    coord.knowledge = ['juv.posicional.reconversion'];
    juv.knowledge = ['juv.posicional.reconversion'];
    const fxCoord = window.STAFF.effectsOf({ coord_inferiores: coord });
    const fxJuv = window.STAFF.effectsOf({ entrenador_juvenil: juv });
    // el coordinador aplica con su evaluación viva; el juvenil, sin esa
    // característica en su plaza, escala neutro (0.5 de base de calidad)
    expect(fxCoord.adaptacion_posicional).toBeGreaterThan(fxJuv.adaptacion_posicional);
    expect(fxJuv.adaptacion_posicional).toBeCloseTo(Math.round(0.7 * Math.min(1, 0.45 + 0.4 * 0.5 + 0.15 * 0.8) * 100) / 100, 10);
  });
});

describe('F3.6 — el árbol real del segundo entrenador (matriz C1, contrato T2)', () => {
  it('cinco ramas en orden con 15 nodos investigables y sin fusión (las especies no eran el mismo efecto)', () => {
    const T = window.STAFFTREE;
    expect(T.roles.segundo.branches).toEqual(['seg.metodo', 'seg.ataque', 'seg.defensa', 'seg.rival', 'seg.desarrollo']);
    expect(window.STAFF.nodesForRole('segundo')).toHaveLength(15);
    expect(T.branches['seg.metodo'].nodes).toHaveLength(4);
    expect(T.branches['seg.ataque'].nodes).toHaveLength(3);
    expect(T.branches['seg.defensa'].nodes).toHaveLength(3);
    expect(T.branches['seg.rival'].nodes).toHaveLength(3);
    expect(T.branches['seg.desarrollo'].nodes).toHaveLength(2);
    // el analista táctico conserva su nodo compat PROPIO bit a bit: su fx
    // info_rival tenía consumidor real desde siempre (rivalSpread) y convive
    // con la rama del rival — no se funde con nada
    expect(T.legacyMap['segundo.analista_tactico']).toBe('legacy.segundo.analista_tactico');
    const ancla = T.nodes['legacy.segundo.analista_tactico'];
    expect(ancla.effects[0].key).toBe('info_rival');
    expect(ancla.effects[0].scaling).toBe('legacyAttr');
    expect(ancla.effects[0].scalingAttr).toBe('observacion');
    expect(ancla.effects[0].magnitude).toBe(1);
    expect(ancla.effects[0].consumer).toBe('rivalSpread');
    // las otras tres especies no generan nodo compat: sus fx eran huérfanos
    // documentados (entreno_plus/variantes/moral_plus jamás tuvieron
    // consumidor) — la migración los documenta, no los finge
    expect(T.legacyMap['segundo.ayudante']).toBeUndefined();
    expect(T.legacyMap['segundo.estratega']).toBeUndefined();
    expect(T.legacyMap['segundo.motivador']).toBeUndefined();
    // todas las ramas son exclusivas de esta plaza: no hay compartidas
    for (const bid of T.roles.segundo.branches) {
      expect(T.branches[bid].roles).toEqual(['segundo']);
    }
  });

  it('efectos y consumidores: las cinco claves asesor a seedTacPro, info_rival a rivalSpread, capGroups documentados', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, string> = {
      asesor_metodo: 'seedTacPro', asesor_ofensiva: 'seedTacPro', asesor_defensiva: 'seedTacPro',
      asesor_analisis: 'seedTacPro', asesor_desarrollo: 'seedTacPro', info_rival: 'rivalSpread',
    };
    const vistos = new Set<string>();
    for (const bid of T.roles.segundo.branches) {
      for (const nid of T.branches[bid].nodes) {
        for (const fx of T.nodes[nid].effects) {
          vistos.add(fx.key);
          expect(esperado[fx.key], `${nid}: consumidor de ${fx.key}`).toBeTruthy();
          expect(fx.consumer).toBe(esperado[fx.key]);
          expect(T.CONSUMER_OF_FX[fx.key]).toBe(esperado[fx.key]);
          expect(fx.magnitude).toBeGreaterThan(0);
          expect(fx.magnitude).toBeLessThanOrEqual(1);
        }
      }
    }
    expect([...vistos].sort()).toEqual(['asesor_analisis', 'asesor_defensiva', 'asesor_desarrollo', 'asesor_metodo', 'asesor_ofensiva', 'info_rival'].sort());
    // las cinco claves del nivel del asesor comparten su familia de techo;
    // la niebla del rival conserva la suya histórica
    expect(T.CAPGROUP_OF_FX.asesor_metodo).toBe('asesor-nivel');
    expect(T.CAPGROUP_OF_FX.asesor_ofensiva).toBe('asesor-nivel');
    expect(T.CAPGROUP_OF_FX.asesor_defensiva).toBe('asesor-nivel');
    expect(T.CAPGROUP_OF_FX.asesor_analisis).toBe('asesor-nivel');
    expect(T.CAPGROUP_OF_FX.asesor_desarrollo).toBe('asesor-nivel');
    expect(T.CAPGROUP_OF_FX.info_rival).toBe('rival-info');
    // FX_ATTR de las claves nuevas: cada una escala sobre la característica
    // de su oficio (documentado en la gramática)
    expect(T.FX_ATTR.asesor_metodo).toBe('asistencia_tactica');
    expect(T.FX_ATTR.asesor_ofensiva).toBe('asistencia_tactica');
    expect(T.FX_ATTR.asesor_defensiva).toBe('asistencia_tactica');
    expect(T.FX_ATTR.asesor_analisis).toBe('observacion');
    expect(T.FX_ATTR.asesor_desarrollo).toBe('entrenamiento');
  });

  it('requisitos: tronco de cuatro con cruce any multi-rama, cadenas de tres y la de dos, entradas independientes', () => {
    const T = window.STAFFTREE;
    // tronco del método: cadena de cuatro; la dirección exige un apoyo
    // intermedio de cualquiera de las cuatro ramas de área (el cruce any)
    expect(T.nodes['seg.metodo.modelos'].requires.all).toEqual(['seg.metodo.fundamentos']);
    expect(T.nodes['seg.metodo.lectura'].requires.all).toEqual(['seg.metodo.modelos']);
    expect(T.nodes['seg.metodo.direccion'].requires.all).toEqual(['seg.metodo.lectura']);
    expect(T.nodes['seg.metodo.direccion'].requires.any).toEqual(['seg.ataque.progresion', 'seg.defensa.presion', 'seg.rival.patrones', 'seg.desarrollo.reconversion']);
    expect(T.nodes['seg.metodo.direccion'].tier).toBe('experto');
    // áreas: cadenas de tres eslabones encadenados
    expect(T.nodes['seg.ataque.progresion'].requires.all).toEqual(['seg.ataque.fundamentos']);
    expect(T.nodes['seg.ataque.diseno'].requires.all).toEqual(['seg.ataque.progresion']);
    expect(T.nodes['seg.defensa.presion'].requires.all).toEqual(['seg.defensa.fundamentos']);
    expect(T.nodes['seg.defensa.bloque'].requires.all).toEqual(['seg.defensa.presion']);
    expect(T.nodes['seg.rival.patrones'].requires.all).toEqual(['seg.rival.fundamentos']);
    expect(T.nodes['seg.rival.adaptacion'].requires.all).toEqual(['seg.rival.patrones']);
    // desarrollo: dos eslabones
    expect(T.nodes['seg.desarrollo.reconversion'].requires.all).toEqual(['seg.desarrollo.fundamentos']);
    // las entradas de todas las ramas son independientes del tronco
    for (const nid of ['seg.metodo.fundamentos', 'seg.ataque.fundamentos', 'seg.defensa.fundamentos', 'seg.rival.fundamentos', 'seg.desarrollo.fundamentos']) {
      expect(T.nodes[nid].requires.all).toEqual([]);
    }
  });

  it('la rama del rival es multi-efecto: cada pieza alimenta info_rival Y asesor_analisis con la misma magnitud', () => {
    const T = window.STAFFTREE;
    for (const nid of T.branches['seg.rival'].nodes) {
      const fx = T.nodes[nid].effects;
      expect(fx).toHaveLength(2);
      expect(fx[0].key).toBe('info_rival');
      expect(fx[1].key).toBe('asesor_analisis');
      expect(fx[0].magnitude).toBe(fx[1].magnitude);
      expect(fx[0].scalingAttr).toBe('observacion');
      expect(fx[1].scalingAttr).toBe('observacion');
    }
    // el resto de ramas son mono-efecto sobre su clave
    for (const nid of ['seg.metodo.fundamentos', 'seg.ataque.fundamentos', 'seg.defensa.fundamentos', 'seg.desarrollo.fundamentos']) {
      expect(T.nodes[nid].effects).toHaveLength(1);
    }
  });

  it('anti-apilamiento por máximo: la profundidad crece dentro de cada clave sin mover el consumidor', () => {
    const T = window.STAFFTREE;
    expect(T.nodes['seg.metodo.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['seg.metodo.lectura'].effects[0].magnitude);
    expect(T.nodes['seg.metodo.direccion'].effects[0].magnitude).toBeLessThanOrEqual(1);
    expect(T.nodes['seg.ataque.diseno'].effects[0].magnitude).toBeGreaterThan(T.nodes['seg.ataque.progresion'].effects[0].magnitude);
    expect(T.nodes['seg.defensa.bloque'].effects[0].magnitude).toBeGreaterThan(T.nodes['seg.defensa.presion'].effects[0].magnitude);
    expect(T.nodes['seg.rival.adaptacion'].effects[0].magnitude).toBeGreaterThan(T.nodes['seg.rival.patrones'].effects[0].magnitude);
    expect(T.nodes['seg.desarrollo.reconversion'].effects[0].magnitude).toBeGreaterThan(T.nodes['seg.desarrollo.fundamentos'].effects[0].magnitude);
    // effectsOf compone por máximo con dos piezas de la misma clave: la
    // profundidad nunca se suma consigo misma
    const emp: any = {
      attrs: { asistencia_tactica: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['seg.metodo.fundamentos', 'seg.metodo.modelos'],
    };
    const fx = window.STAFF.effectsOf({ segundo: emp });
    const esperado = Math.round(0.7 * Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8) * 100) / 100;
    expect(fx.asesor_metodo).toBeCloseTo(esperado, 10);
    // la rama del rival convive con el ancla del analista por máximo en
    // info_rival: un analista de nacimiento fuerte no mejora por investigar
    // los fundamentos — la profundidad rinde cuando le supera
    const analista: any = {
      attrs: { observacion: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['legacy.segundo.analista_tactico', 'seg.rival.fundamentos'],
    };
    const fxAn = window.STAFF.effectsOf({ segundo: analista });
    expect(fxAn.info_rival).toBeCloseTo(0.8, 10); // el ancla legacyAttr manda
    expect(fxAn.asesor_analisis).toBeGreaterThan(0); // la clave nueva nace del nodo
  });

  it('motor: la dirección del método exige tronco Y apoyo intermedio de rama de área', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'seg.metodo.direccion')).toBe('blocked');
    emp.knowledge = ['seg.metodo.fundamentos', 'seg.metodo.modelos', 'seg.metodo.lectura'];
    expect(window.STAFF.stateOf(emp, 'seg.metodo.direccion')).toBe('blocked');
    emp.knowledge.push('seg.defensa.presion');
    expect(window.STAFF.stateOf(emp, 'seg.metodo.direccion')).toBe('available');
    // cualquiera de los cuatro apoyos abre el cruce any
    const otro: any = { attrs: {}, knowledge: ['seg.metodo.fundamentos', 'seg.metodo.modelos', 'seg.metodo.lectura', 'seg.desarrollo.reconversion'] };
    expect(window.STAFF.stateOf(otro, 'seg.metodo.direccion')).toBe('available');
    // el compat del analista no se ofrece para investigar
    expect(window.STAFF.canStart(emp, 'legacy.segundo.analista_tactico')).not.toBeNull();
  });

  it('la generación futura no produce motivadores (noGen) y el catálogo lo conserva para los legados', () => {
    expect(window.STAFFDEF.ROLES.segundo.specs.motivador).toBeTruthy();
    expect(window.STAFFDEF.ROLES.segundo.specs.motivador.noGen).toBe(true);
    for (let i = 0; i < 300; i++) {
      const emp = window.STAFF.genEmployee('segundo', 0.7);
      expect(emp.spec).not.toBe('motivador');
      expect(['analista_tactico', 'ayudante', 'estratega']).toContain(emp.spec);
    }
  });
});

describe('F3.7 — los árboles reales del preparador físico y el médico (matriz C-ANX, discrepancia §D-14)', () => {
  it('preparador: tres ramas en orden con 13 nodos investigables y las cinco especies ancladas', () => {
    const T = window.STAFFTREE;
    expect(T.roles.preparador.branches).toEqual(['prep.cargas', 'prep.capacidades', 'prep.recuperacion']);
    expect(window.STAFF.nodesForRole('preparador')).toHaveLength(13);
    expect(T.branches['prep.cargas'].nodes).toHaveLength(3);
    expect(T.branches['prep.capacidades'].nodes).toHaveLength(7);
    expect(T.branches['prep.recuperacion'].nodes).toHaveLength(3);
    // las cinco especies legadas tenían efecto huérfano que el árbol cablea
    // por fin: las cinco generan ancla compat bit a bit (la mayor deuda de
    // efectos del sistema anterior saldada — ninguna huérfana queda)
    for (const sid of ['resistencia', 'fuerza', 'velocidad', 'recuperacion', 'integral']) {
      const ancla = T.nodes[`legacy.preparador.${sid}`];
      expect(ancla, `ancla ${sid}`).toBeTruthy();
      expect(ancla.legacy).toBe(true);
      expect(ancla.effects[0].magnitude).toBe(1);
      expect(ancla.effects[0].scaling).toBe('legacyAttr');
    }
    // todas las ramas son exclusivas de esta plaza: no hay compartidas
    for (const bid of T.roles.preparador.branches) {
      expect(T.branches[bid].roles).toEqual(['preparador']);
    }
  });

  it('médico: dos ramas en orden con 8 nodos investigables y sin rama de diagnóstico (huérfana documentada)', () => {
    const T = window.STAFFTREE;
    expect(T.roles.medico.branches).toEqual(['med.prevencion', 'med.cuerpo']);
    expect(window.STAFF.nodesForRole('medico')).toHaveLength(8);
    expect(T.branches['med.prevencion'].nodes).toHaveLength(3);
    expect(T.branches['med.cuerpo'].nodes).toHaveLength(5);
    // la doctrina F3.3 intacta: no hay decisiones de incertidumbre en vivo
    // que consuman lesiones_precisas, así que NO existe rama de diagnóstico
    // ni nodo alguno que produzca la clave — fingirla sería decorativo
    const claves = new Set<string>();
    for (const bid of T.roles.medico.branches) {
      for (const nid of T.branches[bid].nodes) {
        T.nodes[nid].effects.forEach((fx: any) => claves.add(fx.key));
      }
    }
    expect(claves.has('lesiones_precisas')).toBe(false);
    expect([...claves].sort()).toEqual(['gestion_medica', 'menos_lesiones', 'musculares_cortas'].sort());
    for (const bid of T.roles.medico.branches) {
      expect(T.branches[bid].roles).toEqual(['medico']);
    }
  });

  it('efectos y consumidores: las siete claves cableadas apuntan a su consumidor F3.7 con capgroups documentados', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, string> = {
      fisico_equilibrado: 'trainWeek', velocidad_plus: 'trainWeek', fuerza_plus: 'trainWeek',
      resistencia_plus: 'enduranceFormMul', forma_recupera: 'formRecovery',
      gestion_medica: 'injuriesWeek', musculares_cortas: 'scopedRecovery',
    };
    const vistos = new Set<string>();
    for (const role of ['preparador', 'medico']) {
      for (const bid of T.roles[role].branches) {
        for (const nid of T.branches[bid].nodes) {
          for (const fx of T.nodes[nid].effects) {
            vistos.add(fx.key);
            expect(esperado[fx.key] || (fx.key === 'menos_lesiones' ? 'injuryChance' : ''), `${nid}: consumidor de ${fx.key}`).toBeTruthy();
            expect(fx.consumer).toBe(T.CONSUMER_OF_FX[fx.key]);
            expect(fx.magnitude).toBeGreaterThan(0);
            expect(fx.magnitude).toBeLessThanOrEqual(1);
          }
        }
      }
    }
    // las siete claves cableadas en F3.7 más la compartida de prevención
    expect(vistos.has('fisico_equilibrado')).toBe(true);
    expect(vistos.has('menos_lesiones')).toBe(true);
    // capgroups: cada familia de techo documentada — musculares_cortas
    // comparte la familia de recuperación del cuerpo médico (scopedRecovery)
    expect(T.CAPGROUP_OF_FX.fisico_equilibrado).toBe('prep-ritmo');
    expect(T.CAPGROUP_OF_FX.velocidad_plus).toBe('prep-capacidades');
    expect(T.CAPGROUP_OF_FX.fuerza_plus).toBe('prep-capacidades');
    expect(T.CAPGROUP_OF_FX.resistencia_plus).toBe('prep-resistencia');
    expect(T.CAPGROUP_OF_FX.forma_recupera).toBe('prep-forma');
    expect(T.CAPGROUP_OF_FX.gestion_medica).toBe('medicina-gestion');
    expect(T.CAPGROUP_OF_FX.musculares_cortas).toBe('recuperacion');
    // FX_ATTR: cada clave escala sobre la característica de su oficio
    expect(T.FX_ATTR.fisico_equilibrado).toBe('resistencia');
    expect(T.FX_ATTR.velocidad_plus).toBe('velocidad');
    expect(T.FX_ATTR.fuerza_plus).toBe('fuerza');
    expect(T.FX_ATTR.resistencia_plus).toBe('resistencia');
    expect(T.FX_ATTR.forma_recupera).toBe('recuperacion');
    expect(T.FX_ATTR.gestion_medica).toBe('evaluacion');
    expect(T.FX_ATTR.musculares_cortas).toBe('seguimiento');
  });

  it('requisitos: cadenas de tres encadenadas, el integral multi-requisito y la subcadena muscular paralela', () => {
    const T = window.STAFFTREE;
    // cargas: cadena de tres
    expect(T.nodes['prep.cargas.fundamentos'].requires.all).toEqual([]);
    expect(T.nodes['prep.cargas.periodizacion'].requires.all).toEqual(['prep.cargas.fundamentos']);
    expect(T.nodes['prep.cargas.direccion'].requires.all).toEqual(['prep.cargas.periodizacion']);
    // capacidades: tres cadenas paralelas de dos y el integral experto que
    // exige las TRES bases y cualquier intermedio (el multi-requisito)
    expect(T.nodes['prep.capacidades.velocidad_explosiva'].requires.all).toEqual(['prep.capacidades.velocidad']);
    expect(T.nodes['prep.capacidades.fuerza_maxima'].requires.all).toEqual(['prep.capacidades.fuerza']);
    expect(T.nodes['prep.capacidades.resistencia_especifica'].requires.all).toEqual(['prep.capacidades.resistencia']);
    expect(T.nodes['prep.capacidades.integral'].requires.all).toEqual(['prep.capacidades.velocidad', 'prep.capacidades.fuerza', 'prep.capacidades.resistencia']);
    expect(T.nodes['prep.capacidades.integral'].requires.any).toEqual(['prep.capacidades.velocidad_explosiva', 'prep.capacidades.fuerza_maxima', 'prep.capacidades.resistencia_especifica']);
    expect(T.nodes['prep.capacidades.integral'].tier).toBe('avanzado');
    // el integral es multi-efecto sobre las tres capacidades con la misma magnitud
    const fxInt = T.nodes['prep.capacidades.integral'].effects;
    expect(fxInt).toHaveLength(3);
    expect(fxInt.map((f: any) => f.key).sort()).toEqual(['fuerza_plus', 'resistencia_plus', 'velocidad_plus'].sort());
    expect(fxInt[0].magnitude).toBe(fxInt[1].magnitude);
    expect(fxInt[1].magnitude).toBe(fxInt[2].magnitude);
    // recuperación: cadena de tres
    expect(T.nodes['prep.recuperacion.regeneracion'].requires.all).toEqual(['prep.recuperacion.fundamentos']);
    expect(T.nodes['prep.recuperacion.gestion_fatiga'].requires.all).toEqual(['prep.recuperacion.regeneracion']);
    // médico: prevención en cadena de tres; el cuerpo médico con la cadena
    // de gestión y la subcadena muscular paralela e independiente
    expect(T.nodes['med.prevencion.vigilancia'].requires.all).toEqual(['med.prevencion.fundamentos']);
    expect(T.nodes['med.prevencion.cultura'].requires.all).toEqual(['med.prevencion.vigilancia']);
    expect(T.nodes['med.cuerpo.organizacion'].requires.all).toEqual([]);
    expect(T.nodes['med.cuerpo.protocolos'].requires.all).toEqual(['med.cuerpo.organizacion']);
    expect(T.nodes['med.cuerpo.direccion'].requires.all).toEqual(['med.cuerpo.protocolos']);
    expect(T.nodes['med.cuerpo.muscular'].requires.all).toEqual([]);
    expect(T.nodes['med.cuerpo.muscular_profunda'].requires.all).toEqual(['med.cuerpo.muscular']);
  });

  it('anti-apilamiento por máximo: la profundidad crece dentro de cada clave sin mover el consumidor', () => {
    const T = window.STAFFTREE;
    expect(T.nodes['prep.cargas.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['prep.cargas.periodizacion'].effects[0].magnitude);
    expect(T.nodes['prep.capacidades.velocidad_explosiva'].effects[0].magnitude).toBeGreaterThan(T.nodes['prep.capacidades.velocidad'].effects[0].magnitude);
    expect(T.nodes['prep.recuperacion.gestion_fatiga'].effects[0].magnitude).toBeGreaterThan(T.nodes['prep.recuperacion.regeneracion'].effects[0].magnitude);
    expect(T.nodes['med.prevencion.cultura'].effects[0].magnitude).toBeGreaterThan(T.nodes['med.prevencion.vigilancia'].effects[0].magnitude);
    expect(T.nodes['med.cuerpo.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['med.cuerpo.protocolos'].effects[0].magnitude);
    expect(T.nodes['med.cuerpo.muscular_profunda'].effects[0].magnitude).toBeGreaterThan(T.nodes['med.cuerpo.muscular'].effects[0].magnitude);
    // effectsOf compone por máximo con dos piezas de la misma clave: la
    // profundidad nunca se suma consigo misma
    const emp: any = {
      attrs: { resistencia: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['prep.cargas.fundamentos', 'prep.cargas.periodizacion'],
    };
    const fx = window.STAFF.effectsOf({ preparador: emp });
    const esperado = Math.round(0.7 * Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8) * 100) / 100;
    expect(fx.fisico_equilibrado).toBeCloseTo(esperado, 10);
    // la prevención del médico y la del fisio componen por máximo en la
    // misma clave compartida: dos profesionales nunca se apilan
    const medico: any = {
      attrs: { prevencion: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['med.prevencion.fundamentos'],
    };
    const fisio: any = {
      attrs: { prevencion: { v: 60, pot: 90, ease: 1 } },
      univ: { experiencia: 50 },
      knowledge: [],
    };
    const fxm = window.STAFF.effectsOf({ medico, fisioterapeuta: fisio });
    const soloMed = window.STAFF.effectsOf({ medico });
    expect(fxm.menos_lesiones).toBeCloseTo(soloMed.menos_lesiones, 10);
  });

  it('motor: el integral exige las tres bases Y un intermedio — stateOf honesto en cada frontera', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'prep.capacidades.integral')).toBe('blocked');
    // las tres bases sin intermedio: el any falta
    emp.knowledge = ['prep.capacidades.velocidad', 'prep.capacidades.fuerza', 'prep.capacidades.resistencia'];
    expect(window.STAFF.stateOf(emp, 'prep.capacidades.integral')).toBe('blocked');
    // un solo intermedio abre el cruce
    emp.knowledge.push('prep.capacidades.velocidad_explosiva');
    expect(window.STAFF.stateOf(emp, 'prep.capacidades.integral')).toBe('available');
    // con otra base en falta sigue vetado aunque el intermedio esté
    const otro: any = { attrs: {}, knowledge: ['prep.capacidades.velocidad', 'prep.capacidades.fuerza', 'prep.capacidades.velocidad_explosiva'] };
    expect(window.STAFF.stateOf(otro, 'prep.capacidades.integral')).toBe('blocked');
    // los compat de las especies no se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.preparador.integral')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.medico.deportiva')).not.toBeNull();
  });

  it('la resistencia NO tiene acelerador de gimnasio: ninguna pieza del árbol promete acelerar el entrenamiento de RE', () => {
    // decisión documentada de la matriz C-ANX: la resistencia del preparador
    // rinde en el partido (enduranceFormMul) — el consumidor único y honesto
    // de su especie — y RE queda sin acelerador de entrenamiento porque la
    // resistencia de partido y la de gimnasio son el mismo oficio con un
    // solo consumidor honesto por clave. El pino lo verifica por construcción:
    // resistencia_plus apunta a enduranceFormMul y ninguna clave de
    // entrenamiento nace de la cadena de resistencia
    const T = window.STAFFTREE;
    expect(T.CONSUMER_OF_FX.resistencia_plus).toBe('enduranceFormMul');
    for (const nid of ['prep.capacidades.resistencia', 'prep.capacidades.resistencia_especifica']) {
      const claves = T.nodes[nid].effects.map((f: any) => f.key);
      expect(claves).toEqual(['resistencia_plus']);
    }
  });
});

describe('F3.8 — los árboles reales de dirección deportiva, economía, instalaciones y análisis de rivales (matriz C-ANX)', () => {
  it('las cuatro plazas tienen UNA rama con la cadena de tres de su oficio, en la gramática de la línea', () => {
    const T = window.STAFFTREE;
    // una sola rama por plaza no es un defecto: es el inventario honesto de
    // lo que rinde hoy (rehabilitador ya era el precedente) — la regla de
    // oro prohíbe inflar el árbol con nodos decorativos
    expect(T.roles.director.branches).toEqual(['dir.mercado']);
    expect(T.roles.financiero.branches).toEqual(['fin.control']);
    expect(T.roles.instalaciones.branches).toEqual(['ins.obras']);
    expect(T.roles.analista.branches).toEqual(['ana.rival']);
    for (const rol of ['director', 'financiero', 'instalaciones', 'analista']) {
      expect(window.STAFF.nodesForRole(rol), rol).toHaveLength(3);
      expect(T.branches[T.roles[rol].branches[0]].nodes).toHaveLength(3);
      // cada rama es exclusiva de su plaza: nada de comparticiones forzadas
      expect(T.branches[T.roles[rol].branches[0]].roles).toEqual([rol]);
    }
    // la gramática exacta de la cadena de la línea: magnitudes 0.5/0.7/0.85,
    // costes 12/22/40 y 6/12/20 semanas, tiers fundamentos/intermedio/avanzado
    const CADENAS: Record<string, [string, string, string]> = {
      director: ['dir.mercado.negociacion', 'dir.mercado.representantes', 'dir.mercado.direccion'],
      financiero: ['fin.control.presupuesto', 'fin.control.eficiencia', 'fin.control.direccion'],
      instalaciones: ['ins.obras.proyectos', 'ins.obras.ejecucion', 'ins.obras.direccion'],
      analista: ['ana.rival.video', 'ana.rival.patrones', 'ana.rival.informe'],
    };
    for (const [rol, [fund, inter, avanz]] of Object.entries(CADENAS)) {
      const n1 = T.nodes[fund], n2 = T.nodes[inter], n3 = T.nodes[avanz];
      expect(n1.tier, fund).toBe('fundamentos');
      expect(n2.tier, inter).toBe('intermedio');
      expect(n3.tier, avanz).toBe('avanzado');
      expect(n1.effects[0].magnitude).toBe(0.5);
      expect(n2.effects[0].magnitude).toBe(0.7);
      expect(n3.effects[0].magnitude).toBe(0.85);
      expect([n1.cost, n2.cost, n3.cost]).toEqual([12, 22, 40]);
      expect([n1.durationWeeks, n2.durationWeeks, n3.durationWeeks]).toEqual([6, 12, 20]);
      // la cadena encadenada con requisitos reales
      expect(n1.requires.all).toEqual([]);
      expect(n2.requires.all).toEqual([fund]);
      expect(n3.requires.all).toEqual([inter]);
      expect(n1.role).toBe(rol);
      expect(n1.legacy).toBe(false);
    }
  });

  it('efectos y consumidores: cada cadena alimenta la clave de su especie con el consumidor de siempre y escala por su FX_ATTR', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, [string, string, string, string]> = {
      director: ['fichajes_mas_baratos', 'transferPrice', 'fichajes-precio', 'negociacion'],
      financiero: ['gastos_menores', 'weeklyWages', 'economia-gastos', 'control_gastos'],
      instalaciones: ['obras_eficientes', 'buyUpgrade', 'obras', 'planificacion'],
      analista: ['debilidades_rival', 'rivalSpread', 'rival-info', 'debilidades'],
    };
    for (const [rol, [fxKey, consumer, capgroup, attr]] of Object.entries(esperado)) {
      expect(T.CONSUMER_OF_FX[fxKey], `${rol}: consumidor de ${fxKey}`).toBe(consumer);
      expect(T.CAPGROUP_OF_FX[fxKey], `${rol}: capgroup de ${fxKey}`).toBe(capgroup);
      expect(T.FX_ATTR[fxKey], `${rol}: FX_ATTR de ${fxKey}`).toBe(attr);
      for (const nid of T.branches[T.roles[rol].branches[0]].nodes) {
        const n = T.nodes[nid];
        // mono-clave: la cadena alimenta LA MISMA clave que la especie de
        // nacimiento — la profundidad jamás renombra el efecto
        expect(n.effects, nid).toHaveLength(1);
        expect(n.effects[0].key, nid).toBe(fxKey);
        expect(n.effects[0].consumer, nid).toBe(consumer);
        expect(n.effects[0].scaling, nid).toBe('quality');
        // invariante de la línea: la cadena mono-clave escala sobre la misma
        // característica que alimenta el efecto (el FX_ATTR del ancla)
        expect(n.effects[0].scalingAttr, nid).toBe(attr);
      }
      // el ancla de la especie con consumidor existe bit a bit
      const specConConsumidor: Record<string, string> = {
        director: 'negociador', financiero: 'ahorro', instalaciones: 'mejoras', analista: 'rivales',
      };
      const ancla = T.nodes[`legacy.${rol}.${specConConsumidor[rol]}`];
      expect(ancla, `ancla de ${rol}`).toBeTruthy();
      expect(ancla.legacy).toBe(true);
      expect(ancla.effects[0].key).toBe(fxKey);
      expect(ancla.effects[0].magnitude).toBe(1);
      expect(ancla.effects[0].scaling).toBe('legacyAttr');
      expect(ancla.effects[0].scalingAttr).toBe(attr);
    }
  });

  it('las especies huérfanas documentadas NO generan nodo compat ni nodo investigable — no se fingen', () => {
    const T = window.STAFFTREE;
    // director: no existe hoy consumidor honesto de alertas ni de coherencia
    // de plantilla — las dos especies quedan documentadas sin ancla
    expect(T.legacyMap['director.planificador']).toBeUndefined();
    expect(T.legacyMap['director.constructor']).toBeUndefined();
    expect(T.nodes['legacy.director.planificador']).toBeUndefined();
    expect(T.nodes['legacy.director.constructor']).toBeUndefined();
    // financiero: las tres especies ya NO son huérfanas desde la
    // factory F-09 (spec finanzas): generan su nodo compat y sus claves
    // las leen loanTerms/invTerms/cashForecast de league.js
    for (const [sid, fx, consumer] of [['inversiones', 'inversiones_rentables', 'invTerms'],
      ['financiacion', 'credito_mejor', 'loanTerms'],
      ['planificador', 'prevision', 'cashForecast']]) {
      const ancla = T.nodes[T.legacyMap[`financiero.${sid}`]];
      expect(ancla, `financiero.${sid}`).toBeTruthy();
      expect(ancla.legacy).toBe(true);
      expect(ancla.effects[0].key).toBe(fx);
      expect(ancla.effects[0].consumer).toBe(consumer);
    }
    // instalaciones: las dos especies dejaron de ser huérfanas en la
    // factory F-14 (spec estadio) — el rendimiento del recinto lo lee
    // gateEstimate y la rebaja del mantenimiento el catálogo de obras,
    // con ancla compat bit a bit como el financiero en F-09
    for (const [sid, fx, consumer] of [['deportivas', 'estadio_mejor', 'gateEstimate'],
      ['recursos', 'mantenimiento_barato', 'stadiumCatalog']]) {
      const ancla = T.nodes[T.legacyMap[`instalaciones.${sid}`]];
      expect(ancla, `instalaciones.${sid}`).toBeTruthy();
      expect(ancla.legacy).toBe(true);
      expect(ancla.effects[0].key).toBe(fx);
      expect(ancla.effects[0].consumer).toBe(consumer);
    }
    // y ningún nodo INVESTIGABLE produce las claves huérfanas: fingirlas
    // sería la decoración prohibida por la regla de oro
    const huerfanas = ['alertas_plantilla', 'coherencia'];
    for (const n of Object.values<any>(T.nodes)) {
      if (n.legacy) continue;
      for (const fx of n.effects) {
        expect(huerfanas.includes(fx.key), `${n.id} produce la huérfana ${fx.key}`).toBe(false);
      }
    }
  });

  it('la decisión del analista: plaza separada, jamás clon del segundo ni renombre de su rama', () => {
    const T = window.STAFFTREE;
    // la decisión documentada de la matriz C-ANX: el analista trabaja el
    // informe/estudio del adversario (su cadena alimenta debilidades_rival)
    // y el segundo lo integra en la preparación táctica (seg.rival alimenta
    // info_rival Y asesor_analisis). Las dos claves son distintas y componen
    // complementariamente en el consumidor — ninguna sustituye a la otra
    expect(T.CONSUMER_OF_FX.debilidades_rival).toBe('rivalSpread');
    expect(T.CONSUMER_OF_FX.info_rival).toBe('rivalSpread');
    expect(T.CAPGROUP_OF_FX.debilidades_rival).toBe(T.CAPGROUP_OF_FX.info_rival);
    // el árbol del analista NO comparte la rama del segundo ni la del
    // scouting: su rama es propia y exclusiva de la plaza
    expect(T.roles.analista.branches).toEqual(['ana.rival']);
    expect(T.branches['ana.rival'].roles).toEqual(['analista']);
    expect(T.roles.segundo.branches).not.toContain('ana.rival');
    // los nodos del analista alimentan SOLO debilidades_rival — nunca la
    // clave del segundo (eso sería el renombrado prohibido)
    for (const nid of T.branches['ana.rival'].nodes) {
      const claves = T.nodes[nid].effects.map((f: any) => f.key);
      expect(claves, nid).toEqual(['debilidades_rival']);
    }
    // y los del segundo nunca producen la del analista
    for (const bid of T.roles.segundo.branches) {
      for (const nid of T.branches[bid].nodes) {
        const claves = T.nodes[nid].effects.map((f: any) => f.key);
        expect(claves.includes('debilidades_rival'), nid).toBe(false);
      }
    }
    // los textos no se reutilizan: ningún nombre ni descripción del árbol
    // del analista coincide con los del segundo
    const textosAnalista = new Set<string>();
    for (const nid of T.branches['ana.rival'].nodes) {
      textosAnalista.add(T.nodes[nid].name);
      textosAnalista.add(T.nodes[nid].desc);
    }
    for (const bid of T.roles.segundo.branches) {
      for (const nid of T.branches[bid].nodes) {
        expect(textosAnalista.has(T.nodes[nid].name), `nombre reutilizado: ${T.nodes[nid].name}`).toBe(false);
        expect(textosAnalista.has(T.nodes[nid].desc), `descripción reutilizada en ${nid}`).toBe(false);
      }
    }
  });

  it('anti-apilamiento por máximo: la profundidad crece dentro de cada clave sin mover el consumidor', () => {
    const T = window.STAFFTREE;
    // dentro de cada cadena la magnitud crece con la profundidad
    expect(T.nodes['dir.mercado.representantes'].effects[0].magnitude).toBeGreaterThan(T.nodes['dir.mercado.negociacion'].effects[0].magnitude);
    expect(T.nodes['dir.mercado.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['dir.mercado.representantes'].effects[0].magnitude);
    expect(T.nodes['fin.control.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['fin.control.eficiencia'].effects[0].magnitude);
    expect(T.nodes['ins.obras.direccion'].effects[0].magnitude).toBeGreaterThan(T.nodes['ins.obras.ejecucion'].effects[0].magnitude);
    expect(T.nodes['ana.rival.informe'].effects[0].magnitude).toBeGreaterThan(T.nodes['ana.rival.patrones'].effects[0].magnitude);
    // effectsOf compone por máximo: dos piezas de la misma cadena nunca se
    // suman — la profundidad acerca al techo, no lo rompe
    const emp: any = {
      attrs: { negociacion: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['dir.mercado.negociacion', 'dir.mercado.representantes'],
    };
    const fx = window.STAFF.effectsOf({ director: emp });
    const esperado = Math.round(0.7 * Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8) * 100) / 100;
    expect(fx.fichajes_mas_baratos).toBeCloseTo(esperado, 10);
    // el director y el secretario alimentan claves DISTINTAS que componen
    // en el consumidor: fichajes_mas_baratos y mejores_condiciones conviven
    // sin mezclarse (transferPrice las aplica con coeficientes propios)
    const fx2 = window.STAFF.effectsOf({
      director: emp,
      secretario: {
        attrs: { negociacion: { v: 80, pot: 90, ease: 1 } },
        univ: { experiencia: 80 },
        knowledge: ['sec.negociacion.cierre'],
      },
    });
    expect(fx2.fichajes_mas_baratos).toBeCloseTo(esperado, 10);
    expect(fx2.mejores_condiciones).toBeGreaterThan(0);
  });

  it('motor: la cadena se investiga en orden — stateOf honesto en cada frontera', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    // sin fundamentos el intermedio está vetado en las cuatro cadenas
    expect(window.STAFF.stateOf(emp, 'dir.mercado.representantes')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'fin.control.eficiencia')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'ins.obras.ejecucion')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'ana.rival.patrones')).toBe('blocked');
    // los fundamentos son investigables desde el arranque
    expect(window.STAFF.stateOf(emp, 'dir.mercado.negociacion')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'fin.control.presupuesto')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'ins.obras.proyectos')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'ana.rival.video')).toBe('available');
    // con el fundamentos aprendido el intermedio se abre y el avanzado sigue vetado
    emp.knowledge = ['dir.mercado.negociacion'];
    expect(window.STAFF.stateOf(emp, 'dir.mercado.representantes')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'dir.mercado.direccion')).toBe('blocked');
    emp.knowledge.push('dir.mercado.representantes');
    expect(window.STAFF.stateOf(emp, 'dir.mercado.direccion')).toBe('available');
    // los compat de las especies no se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.director.negociador')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.financiero.ahorro')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.instalaciones.mejoras')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.analista.rivales')).not.toBeNull();
  });
});

describe('F5.1 — el entrenador de pase, primer técnico de demarcación', () => {
  it('alta honesta: rol open fuera del núcleo, vacante en saves viejos y candidatos que nacen con el ancla de su especie', () => {
    const def = window.STAFFDEF.ROLES.entrenador_pase;
    expect(def).toBeTruthy();
    expect(def.open).toBe(1);
    expect(def.dept).toBe('B');
    expect(def.attrs).toEqual(['tecnica', 'vision', 'entrenamiento', 'tactica']);
    expect(Object.keys(def.specs)).toEqual(['organizador', 'pasador_vertical', 'distribuidor_largo']);
    // fuera del núcleo estructural: no nace ocupado en el arranque ni en un
    // save viejo — el puesto no existía y el alta honesta es la bolsa
    expect(window.STAFFDEF.GAME_ROLES).not.toContain('entrenador_pase');
    const S: any = {};
    window.STAFF.migrateOrInit(S, 80);
    expect(S.staff2.entrenador_pase).toBeUndefined();
    // el mercado sí lo genera: tres candidatos y cada uno conoce el ancla
    // compat de la especie con la que nace (su efecto de origen, no un regalo)
    const market = window.STAFF.genMarket('entrenador_pase');
    expect(market).toHaveLength(3);
    for (const emp of market) {
      expect(Object.keys(def.specs)).toContain(emp.spec);
      expect(emp.knowledge).toEqual([`legacy.entrenador_pase.${emp.spec}`]);
      expect(emp.salary).toBeGreaterThan(0);
    }
  });

  it('estructura: cuatro ramas propias con la gramática de la línea y el experto del método detrás de una especialización', () => {
    const T = window.STAFFTREE;
    expect(T.roles.entrenador_pase.branches).toEqual(['pase.metodo', 'pase.circulacion', 'pase.salida', 'pase.vertical']);
    for (const bid of T.roles.entrenador_pase.branches) {
      expect(T.branches[bid].roles).toEqual(['entrenador_pase']);
    }
    expect(T.branches['pase.metodo'].nodes).toEqual([
      'pase.metodo.corto', 'pase.metodo.sesiones', 'pase.metodo.planificacion', 'pase.metodo.direccion',
    ]);
    expect(T.branches['pase.circulacion'].nodes).toEqual([
      'pase.circulacion.recepcion', 'pase.circulacion.presion', 'pase.circulacion.organizador',
    ]);
    expect(T.branches['pase.salida'].nodes).toEqual([
      'pase.salida.seguridad', 'pase.salida.largo', 'pase.salida.distribuidor',
    ]);
    expect(T.branches['pase.vertical'].nodes).toEqual([
      'pase.vertical.vision', 'pase.vertical.profundidad', 'pase.vertical.creativa',
    ]);
    expect(window.STAFF.nodesForRole('entrenador_pase')).toHaveLength(13);

    const metodo = T.branches['pase.metodo'].nodes.map((nid: string) => T.nodes[nid]);
    expect(metodo.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado', 'experto']);
    expect(metodo.map((n: any) => n.cost)).toEqual([12, 22, 40, 80]);
    expect(metodo.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20, 34]);
    expect(metodo.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85, 0.92]);
    expect(T.nodes['pase.metodo.direccion'].requires.all).toEqual(['pase.metodo.planificacion']);
    expect(T.nodes['pase.metodo.direccion'].requires.any).toEqual([
      'pase.circulacion.organizador', 'pase.salida.distribuidor', 'pase.vertical.creativa',
    ]);

    for (const bid of ['pase.circulacion', 'pase.salida', 'pase.vertical']) {
      const cadena = T.branches[bid].nodes.map((nid: string) => T.nodes[nid]);
      expect(cadena.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado']);
      expect(cadena.map((n: any) => n.cost)).toEqual([12, 22, 40]);
      expect(cadena.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20]);
      expect(cadena.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85]);
      expect(cadena[0].requires.all).toEqual([]);
      expect(cadena[1].requires.all).toEqual([cadena[0].id]);
      expect(cadena[2].requires.all).toEqual([cadena[1].id]);
    }
  });

  it('efectos: cuatro claves distintas por perfil real, mismo consumidor y familia de techo compartido', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, [string, string]> = {
      pase_metodo: ['entrenamiento', 'pase.metodo'],
      pase_circulacion: ['tecnica', 'pase.circulacion'],
      pase_distribucion: ['tactica', 'pase.salida'],
      pase_vertical: ['vision', 'pase.vertical'],
    };
    for (const [fx, [attr, branch]] of Object.entries(esperado)) {
      expect(T.FX_ATTR[fx], fx).toBe(attr);
      expect(T.CONSUMER_OF_FX[fx], fx).toBe('trainWeek');
      expect(T.CAPGROUP_OF_FX[fx], fx).toBe('tecnicos-entreno');
      for (const nid of T.branches[branch].nodes) {
        const n = T.nodes[nid];
        expect(n.effects, nid).toHaveLength(1);
        expect(n.effects[0].key, nid).toBe(fx);
        expect(n.effects[0].consumer, nid).toBe('trainWeek');
        expect(n.effects[0].capGroup, nid).toBe('tecnicos-entreno');
        expect(n.effects[0].scaling, nid).toBe('quality');
        expect(n.effects[0].scalingAttr, nid).toBe(attr);
      }
    }
    // las especies NO son tres renombres: cada ancla alimenta su clave y
    // escala sobre la característica de su oficio, sin fusión effect-neutral
    const anclas: Record<string, [string, string]> = {
      organizador: ['pase_circulacion', 'tecnica'],
      pasador_vertical: ['pase_vertical', 'vision'],
      distribuidor_largo: ['pase_distribucion', 'tactica'],
    };
    for (const [spec, [fx, attr]] of Object.entries(anclas)) {
      const id = `legacy.entrenador_pase.${spec}`;
      expect(T.legacyMap[`entrenador_pase.${spec}`], spec).toBe(id);
      const n = T.nodes[id];
      expect(n.legacy).toBe(true);
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].magnitude).toBe(1);
      expect(n.effects[0].scaling).toBe('legacyAttr');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(T.nodeMigrations[id], `${id} no es una fusión`).toBeUndefined();
    }
  });

  it('anti-apilamiento interno: la misma clave compone por máximo y la profundidad no se suma consigo misma', () => {
    const emp: any = {
      attrs: { tecnica: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['pase.circulacion.recepcion', 'pase.circulacion.presion'],
    };
    const fx = window.STAFF.effectsOf({ entrenador_pase: emp });
    const scale = Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8);
    const esperado = Math.round(0.7 * scale * 100) / 100;
    expect(fx.pase_circulacion).toBeCloseTo(esperado, 10);
    const traza = window.STAFF.effectsTrace({ entrenador_pase: emp }).pase_circulacion;
    expect(traza).toHaveLength(2);
    expect(fx.pase_circulacion).toBeCloseTo(traza[0].contribution, 10);
    expect(fx.pase_circulacion).toBeLessThan(traza[0].contribution + traza[1].contribution);
  });

  it('motor: la cadena se investiga en orden y la dirección experta exige también una especialización completada', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'pase.metodo.corto')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'pase.metodo.sesiones')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'pase.circulacion.recepcion')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'pase.circulacion.presion')).toBe('blocked');
    emp.knowledge = ['pase.metodo.corto'];
    expect(window.STAFF.stateOf(emp, 'pase.metodo.sesiones')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'pase.metodo.planificacion')).toBe('blocked');
    emp.knowledge.push('pase.metodo.sesiones', 'pase.metodo.planificacion');
    // all cumplido pero any no: la dirección de la escuela no se abre sin
    // una de las tres especializaciones reales completadas
    expect(window.STAFF.stateOf(emp, 'pase.metodo.direccion')).toBe('blocked');
    emp.knowledge.push('pase.circulacion.organizador');
    expect(window.STAFF.stateOf(emp, 'pase.metodo.direccion')).toBe('available');
    // los compat del oficio nunca se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_pase.organizador')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_pase.pasador_vertical')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_pase.distribuidor_largo')).not.toBeNull();
  });
});

describe('F5.2 — el entrenador de entradas, segundo técnico de demarcación', () => {
  it('alta honesta: rol open fuera del núcleo, vacante en saves viejos y candidatos que nacen con el ancla de su especie', () => {
    const def = window.STAFFDEF.ROLES.entrenador_entradas;
    expect(def).toBeTruthy();
    expect(def.open).toBe(1);
    expect(def.dept).toBe('B');
    expect(def.attrs).toEqual(['tactica', 'tecnica', 'vision', 'entrenamiento']);
    expect(Object.keys(def.specs)).toEqual(['posicional', 'agresivo', 'anticipacion']);
    // fuera del núcleo estructural: no nace ocupado en el arranque ni en un
    // save viejo — el puesto no existía y el alta honesta es la bolsa
    expect(window.STAFFDEF.GAME_ROLES).not.toContain('entrenador_entradas');
    const S: any = {};
    window.STAFF.migrateOrInit(S, 80);
    expect(S.staff2.entrenador_entradas).toBeUndefined();
    // el mercado sí lo genera: tres candidatos y cada uno conoce el ancla
    // compat de la especie con la que nace (su efecto de origen, no un regalo)
    const market = window.STAFF.genMarket('entrenador_entradas');
    expect(market).toHaveLength(3);
    for (const emp of market) {
      expect(Object.keys(def.specs)).toContain(emp.spec);
      expect(emp.knowledge).toEqual([`legacy.entrenador_entradas.${emp.spec}`]);
      expect(emp.salary).toBeGreaterThan(0);
    }
  });

  it('estructura: cuatro ramas propias con la gramática de la línea y el experto del método detrás de una especialización', () => {
    const T = window.STAFFTREE;
    expect(T.roles.entrenador_entradas.branches).toEqual(['entradas.metodo', 'entradas.posicional', 'entradas.agresivo', 'entradas.anticipacion']);
    for (const bid of T.roles.entrenador_entradas.branches) {
      expect(T.branches[bid].roles).toEqual(['entrenador_entradas']);
    }
    expect(T.branches['entradas.metodo'].nodes).toEqual([
      'entradas.metodo.temporizacion', 'entradas.metodo.sesiones', 'entradas.metodo.planificacion', 'entradas.metodo.direccion',
    ]);
    expect(T.branches['entradas.posicional'].nodes).toEqual([
      'entradas.posicional.marcaje', 'entradas.posicional.coberturas', 'entradas.posicional.zaguero',
    ]);
    expect(T.branches['entradas.agresivo'].nodes).toEqual([
      'entradas.agresivo.frontal', 'entradas.agresivo.lateral', 'entradas.agresivo.duelo',
    ]);
    expect(T.branches['entradas.anticipacion'].nodes).toEqual([
      'entradas.anticipacion.anticipar', 'entradas.anticipacion.interceptacion', 'entradas.anticipacion.maestro',
    ]);
    expect(window.STAFF.nodesForRole('entrenador_entradas')).toHaveLength(13);

    const metodo = T.branches['entradas.metodo'].nodes.map((nid: string) => T.nodes[nid]);
    expect(metodo.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado', 'experto']);
    expect(metodo.map((n: any) => n.cost)).toEqual([12, 22, 40, 80]);
    expect(metodo.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20, 34]);
    expect(metodo.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85, 0.92]);
    expect(T.nodes['entradas.metodo.direccion'].requires.all).toEqual(['entradas.metodo.planificacion']);
    expect(T.nodes['entradas.metodo.direccion'].requires.any).toEqual([
      'entradas.posicional.zaguero', 'entradas.agresivo.duelo', 'entradas.anticipacion.maestro',
    ]);

    for (const bid of ['entradas.posicional', 'entradas.agresivo', 'entradas.anticipacion']) {
      const cadena = T.branches[bid].nodes.map((nid: string) => T.nodes[nid]);
      expect(cadena.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado']);
      expect(cadena.map((n: any) => n.cost)).toEqual([12, 22, 40]);
      expect(cadena.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20]);
      expect(cadena.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85]);
      expect(cadena[0].requires.all).toEqual([]);
      expect(cadena[1].requires.all).toEqual([cadena[0].id]);
      expect(cadena[2].requires.all).toEqual([cadena[1].id]);
    }
  });

  it('efectos: cuatro claves distintas por perfil real, mismo consumidor y familia de techo compartido', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, [string, string]> = {
      entradas_metodo: ['entrenamiento', 'entradas.metodo'],
      entradas_posicional: ['tactica', 'entradas.posicional'],
      entradas_agresivo: ['tecnica', 'entradas.agresivo'],
      entradas_anticipacion: ['vision', 'entradas.anticipacion'],
    };
    for (const [fx, [attr, branch]] of Object.entries(esperado)) {
      expect(T.FX_ATTR[fx], fx).toBe(attr);
      expect(T.CONSUMER_OF_FX[fx], fx).toBe('trainWeek');
      expect(T.CAPGROUP_OF_FX[fx], fx).toBe('tecnicos-entreno');
      for (const nid of T.branches[branch].nodes) {
        const n = T.nodes[nid];
        expect(n.effects, nid).toHaveLength(1);
        expect(n.effects[0].key, nid).toBe(fx);
        expect(n.effects[0].consumer, nid).toBe('trainWeek');
        expect(n.effects[0].capGroup, nid).toBe('tecnicos-entreno');
        expect(n.effects[0].scaling, nid).toBe('quality');
        expect(n.effects[0].scalingAttr, nid).toBe(attr);
      }
    }
    // las especies NO son tres renombres: cada ancla alimenta su clave y
    // escala sobre la característica de su oficio, sin fusión effect-neutral
    const anclas: Record<string, [string, string]> = {
      posicional: ['entradas_posicional', 'tactica'],
      agresivo: ['entradas_agresivo', 'tecnica'],
      anticipacion: ['entradas_anticipacion', 'vision'],
    };
    for (const [spec, [fx, attr]] of Object.entries(anclas)) {
      const id = `legacy.entrenador_entradas.${spec}`;
      expect(T.legacyMap[`entrenador_entradas.${spec}`], spec).toBe(id);
      const n = T.nodes[id];
      expect(n.legacy).toBe(true);
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].magnitude).toBe(1);
      expect(n.effects[0].scaling).toBe('legacyAttr');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(T.nodeMigrations[id], `${id} no es una fusión`).toBeUndefined();
    }
  });

  it('anti-apilamiento interno: la misma clave compone por máximo y la profundidad no se suma consigo misma', () => {
    const emp: any = {
      attrs: { tactica: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['entradas.posicional.marcaje', 'entradas.posicional.coberturas'],
    };
    const fx = window.STAFF.effectsOf({ entrenador_entradas: emp });
    const scale = Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8);
    const esperado = Math.round(0.7 * scale * 100) / 100;
    expect(fx.entradas_posicional).toBeCloseTo(esperado, 10);
    const traza = window.STAFF.effectsTrace({ entrenador_entradas: emp }).entradas_posicional;
    expect(traza).toHaveLength(2);
    expect(fx.entradas_posicional).toBeCloseTo(traza[0].contribution, 10);
    expect(fx.entradas_posicional).toBeLessThan(traza[0].contribution + traza[1].contribution);
  });

  it('motor: la cadena se investiga en orden y la dirección experta exige también una especialización completada', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'entradas.metodo.temporizacion')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'entradas.metodo.sesiones')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'entradas.posicional.marcaje')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'entradas.posicional.coberturas')).toBe('blocked');
    emp.knowledge = ['entradas.metodo.temporizacion'];
    expect(window.STAFF.stateOf(emp, 'entradas.metodo.sesiones')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'entradas.metodo.planificacion')).toBe('blocked');
    emp.knowledge.push('entradas.metodo.sesiones', 'entradas.metodo.planificacion');
    // all cumplido pero any no: la dirección de la escuela no se abre sin
    // una de las tres especializaciones reales completadas
    expect(window.STAFF.stateOf(emp, 'entradas.metodo.direccion')).toBe('blocked');
    emp.knowledge.push('entradas.posicional.zaguero');
    expect(window.STAFF.stateOf(emp, 'entradas.metodo.direccion')).toBe('available');
    // los compat del oficio nunca se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_entradas.posicional')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_entradas.agresivo')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_entradas.anticipacion')).not.toBeNull();
  });
});

describe('F5.3 — el entrenador de remate, tercer técnico de demarcación', () => {
  it('alta honesta: rol open fuera del núcleo, vacante en saves viejos y candidatos que nacen con el ancla de su especie', () => {
    const def = window.STAFFDEF.ROLES.entrenador_remate;
    expect(def).toBeTruthy();
    expect(def.open).toBe(1);
    expect(def.dept).toBe('B');
    expect(def.attrs).toEqual(['tecnica', 'vision', 'tactica', 'entrenamiento']);
    expect(Object.keys(def.specs)).toEqual(['cazagoles', 'aereo', 'movimientos']);
    // fuera del núcleo estructural: no nace ocupado en el arranque ni en un
    // save viejo — el puesto no existía y el alta honesta es la bolsa
    expect(window.STAFFDEF.GAME_ROLES).not.toContain('entrenador_remate');
    const S: any = {};
    window.STAFF.migrateOrInit(S, 80);
    expect(S.staff2.entrenador_remate).toBeUndefined();
    // el mercado sí lo genera: tres candidatos y cada uno conoce el ancla
    // compat de la especie con la que nace (su efecto de origen, no un regalo)
    const market = window.STAFF.genMarket('entrenador_remate');
    expect(market).toHaveLength(3);
    for (const emp of market) {
      expect(Object.keys(def.specs)).toContain(emp.spec);
      expect(emp.knowledge).toEqual([`legacy.entrenador_remate.${emp.spec}`]);
      expect(emp.salary).toBeGreaterThan(0);
    }
  });

  it('estructura: cuatro ramas propias con la gramática de la línea y el experto del método detrás de una especialización', () => {
    const T = window.STAFFTREE;
    expect(T.roles.entrenador_remate.branches).toEqual(['remate.metodo', 'remate.cazador', 'remate.aereo', 'remate.movimientos']);
    for (const bid of T.roles.entrenador_remate.branches) {
      expect(T.branches[bid].roles).toEqual(['entrenador_remate']);
    }
    expect(T.branches['remate.metodo'].nodes).toEqual([
      'remate.metodo.presion', 'remate.metodo.sesiones', 'remate.metodo.planificacion', 'remate.metodo.direccion',
    ]);
    expect(T.branches['remate.cazador'].nodes).toEqual([
      'remate.cazador.untoque', 'remate.cazador.posicionamiento', 'remate.cazador.instinto',
    ]);
    expect(T.branches['remate.aereo'].nodes).toEqual([
      'remate.aereo.cabeza', 'remate.aereo.palos', 'remate.aereo.sincronizacion',
    ]);
    expect(T.branches['remate.movimientos'].nodes).toEqual([
      'remate.movimientos.desmarques', 'remate.movimientos.carrera', 'remate.movimientos.angulos',
    ]);
    expect(window.STAFF.nodesForRole('entrenador_remate')).toHaveLength(13);

    const metodo = T.branches['remate.metodo'].nodes.map((nid: string) => T.nodes[nid]);
    expect(metodo.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado', 'experto']);
    expect(metodo.map((n: any) => n.cost)).toEqual([12, 22, 40, 80]);
    expect(metodo.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20, 34]);
    expect(metodo.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85, 0.92]);
    expect(T.nodes['remate.metodo.direccion'].requires.all).toEqual(['remate.metodo.planificacion']);
    expect(T.nodes['remate.metodo.direccion'].requires.any).toEqual([
      'remate.cazador.instinto', 'remate.aereo.sincronizacion', 'remate.movimientos.angulos',
    ]);

    for (const bid of ['remate.cazador', 'remate.aereo', 'remate.movimientos']) {
      const cadena = T.branches[bid].nodes.map((nid: string) => T.nodes[nid]);
      expect(cadena.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado']);
      expect(cadena.map((n: any) => n.cost)).toEqual([12, 22, 40]);
      expect(cadena.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20]);
      expect(cadena.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85]);
      expect(cadena[0].requires.all).toEqual([]);
      expect(cadena[1].requires.all).toEqual([cadena[0].id]);
      expect(cadena[2].requires.all).toEqual([cadena[1].id]);
    }
  });

  it('efectos: cuatro claves distintas por perfil real, mismo consumidor y familia de techo compartido', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, [string, string]> = {
      remate_metodo: ['entrenamiento', 'remate.metodo'],
      remate_cazador: ['vision', 'remate.cazador'],
      remate_aereo: ['tecnica', 'remate.aereo'],
      remate_movimientos: ['tactica', 'remate.movimientos'],
    };
    for (const [fx, [attr, branch]] of Object.entries(esperado)) {
      expect(T.FX_ATTR[fx], fx).toBe(attr);
      expect(T.CONSUMER_OF_FX[fx], fx).toBe('trainWeek');
      expect(T.CAPGROUP_OF_FX[fx], fx).toBe('tecnicos-entreno');
      for (const nid of T.branches[branch].nodes) {
        const n = T.nodes[nid];
        expect(n.effects, nid).toHaveLength(1);
        expect(n.effects[0].key, nid).toBe(fx);
        expect(n.effects[0].consumer, nid).toBe('trainWeek');
        expect(n.effects[0].capGroup, nid).toBe('tecnicos-entreno');
        expect(n.effects[0].scaling, nid).toBe('quality');
        expect(n.effects[0].scalingAttr, nid).toBe(attr);
      }
    }
    // las especies NO son tres renombres: cada ancla alimenta su clave y
    // escala sobre la característica de su oficio, sin fusión effect-neutral
    const anclas: Record<string, [string, string]> = {
      cazagoles: ['remate_cazador', 'vision'],
      aereo: ['remate_aereo', 'tecnica'],
      movimientos: ['remate_movimientos', 'tactica'],
    };
    for (const [spec, [fx, attr]] of Object.entries(anclas)) {
      const id = `legacy.entrenador_remate.${spec}`;
      expect(T.legacyMap[`entrenador_remate.${spec}`], spec).toBe(id);
      const n = T.nodes[id];
      expect(n.legacy).toBe(true);
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].magnitude).toBe(1);
      expect(n.effects[0].scaling).toBe('legacyAttr');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(T.nodeMigrations[id], `${id} no es una fusión`).toBeUndefined();
    }
  });

  it('anti-apilamiento interno: la misma clave compone por máximo y la profundidad no se suma consigo misma', () => {
    const emp: any = {
      attrs: { vision: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['remate.cazador.untoque', 'remate.cazador.posicionamiento'],
    };
    const fx = window.STAFF.effectsOf({ entrenador_remate: emp });
    const scale = Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8);
    const esperado = Math.round(0.7 * scale * 100) / 100;
    expect(fx.remate_cazador).toBeCloseTo(esperado, 10);
    const traza = window.STAFF.effectsTrace({ entrenador_remate: emp }).remate_cazador;
    expect(traza).toHaveLength(2);
    expect(fx.remate_cazador).toBeCloseTo(traza[0].contribution, 10);
    expect(fx.remate_cazador).toBeLessThan(traza[0].contribution + traza[1].contribution);
  });

  it('motor: la cadena se investiga en orden y la dirección experta exige también una especialización completada', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'remate.metodo.presion')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'remate.metodo.sesiones')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'remate.cazador.untoque')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'remate.cazador.posicionamiento')).toBe('blocked');
    emp.knowledge = ['remate.metodo.presion'];
    expect(window.STAFF.stateOf(emp, 'remate.metodo.sesiones')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'remate.metodo.planificacion')).toBe('blocked');
    emp.knowledge.push('remate.metodo.sesiones', 'remate.metodo.planificacion');
    // all cumplido pero any no: la dirección de la escuela no se abre sin
    // una de las tres especializaciones reales completadas
    expect(window.STAFF.stateOf(emp, 'remate.metodo.direccion')).toBe('blocked');
    emp.knowledge.push('remate.aereo.sincronizacion');
    expect(window.STAFF.stateOf(emp, 'remate.metodo.direccion')).toBe('available');
    // los compat del oficio nunca se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_remate.cazagoles')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_remate.aereo')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_remate.movimientos')).not.toBeNull();
  });
});

describe('F5.4 — el entrenador de regate, cuarto técnico de demarcación', () => {
  it('alta honesta: rol open fuera del núcleo, vacante en saves viejos y candidatos que nacen con el ancla de su especie', () => {
    const def = window.STAFFDEF.ROLES.entrenador_regate;
    expect(def).toBeTruthy();
    expect(def.open).toBe(1);
    expect(def.dept).toBe('B');
    expect(def.attrs).toEqual(['tecnica', 'tactica', 'vision', 'entrenamiento']);
    expect(Object.keys(def.specs)).toEqual(['desequilibrante', 'conductor', 'reducidos']);
    // fuera del núcleo estructural: no nace ocupado en el arranque ni en un
    // save viejo — el puesto no existía y el alta honesta es la bolsa
    expect(window.STAFFDEF.GAME_ROLES).not.toContain('entrenador_regate');
    const S: any = {};
    window.STAFF.migrateOrInit(S, 80);
    expect(S.staff2.entrenador_regate).toBeUndefined();
    // el mercado sí lo genera: tres candidatos y cada uno conoce el ancla
    // compat de la especie con la que nace (su efecto de origen, no un regalo)
    const market = window.STAFF.genMarket('entrenador_regate');
    expect(market).toHaveLength(3);
    for (const emp of market) {
      expect(Object.keys(def.specs)).toContain(emp.spec);
      expect(emp.knowledge).toEqual([`legacy.entrenador_regate.${emp.spec}`]);
      expect(emp.salary).toBeGreaterThan(0);
    }
  });

  it('estructura: cuatro ramas propias con la gramática de la línea y el experto del método detrás de una especialización', () => {
    const T = window.STAFFTREE;
    expect(T.roles.entrenador_regate.branches).toEqual(['regate.metodo', 'regate.desequilibrante', 'regate.conductor', 'regate.reducidos']);
    for (const bid of T.roles.entrenador_regate.branches) {
      expect(T.branches[bid].roles).toEqual(['entrenador_regate']);
    }
    expect(T.branches['regate.metodo'].nodes).toEqual([
      'regate.metodo.control', 'regate.metodo.sesiones', 'regate.metodo.planificacion', 'regate.metodo.direccion',
    ]);
    expect(T.branches['regate.desequilibrante'].nodes).toEqual([
      'regate.desequilibrante.fintas', 'regate.desequilibrante.unocontrauno', 'regate.desequilibrante.desborde',
    ]);
    expect(T.branches['regate.conductor'].nodes).toEqual([
      'regate.conductor.proteccion', 'regate.conductor.salida', 'regate.conductor.transicion',
    ]);
    expect(T.branches['regate.reducidos'].nodes).toEqual([
      'regate.reducidos.corto', 'regate.reducidos.giros', 'regate.reducidos.creatividad',
    ]);
    expect(window.STAFF.nodesForRole('entrenador_regate')).toHaveLength(13);

    const metodo = T.branches['regate.metodo'].nodes.map((nid: string) => T.nodes[nid]);
    expect(metodo.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado', 'experto']);
    expect(metodo.map((n: any) => n.cost)).toEqual([12, 22, 40, 80]);
    expect(metodo.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20, 34]);
    expect(metodo.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85, 0.92]);
    expect(T.nodes['regate.metodo.direccion'].requires.all).toEqual(['regate.metodo.planificacion']);
    expect(T.nodes['regate.metodo.direccion'].requires.any).toEqual([
      'regate.desequilibrante.desborde', 'regate.conductor.transicion', 'regate.reducidos.creatividad',
    ]);

    for (const bid of ['regate.desequilibrante', 'regate.conductor', 'regate.reducidos']) {
      const cadena = T.branches[bid].nodes.map((nid: string) => T.nodes[nid]);
      expect(cadena.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado']);
      expect(cadena.map((n: any) => n.cost)).toEqual([12, 22, 40]);
      expect(cadena.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20]);
      expect(cadena.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85]);
      expect(cadena[0].requires.all).toEqual([]);
      expect(cadena[1].requires.all).toEqual([cadena[0].id]);
      expect(cadena[2].requires.all).toEqual([cadena[1].id]);
    }
  });

  it('efectos: cuatro claves distintas por perfil real, mismo consumidor y familia de techo compartido', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, [string, string]> = {
      regate_metodo: ['entrenamiento', 'regate.metodo'],
      regate_desequilibrante: ['tecnica', 'regate.desequilibrante'],
      regate_conductor: ['tactica', 'regate.conductor'],
      regate_reducidos: ['vision', 'regate.reducidos'],
    };
    for (const [fx, [attr, branch]] of Object.entries(esperado)) {
      expect(T.FX_ATTR[fx], fx).toBe(attr);
      expect(T.CONSUMER_OF_FX[fx], fx).toBe('trainWeek');
      expect(T.CAPGROUP_OF_FX[fx], fx).toBe('tecnicos-entreno');
      for (const nid of T.branches[branch].nodes) {
        const n = T.nodes[nid];
        expect(n.effects, nid).toHaveLength(1);
        expect(n.effects[0].key, nid).toBe(fx);
        expect(n.effects[0].consumer, nid).toBe('trainWeek');
        expect(n.effects[0].capGroup, nid).toBe('tecnicos-entreno');
        expect(n.effects[0].scaling, nid).toBe('quality');
        expect(n.effects[0].scalingAttr, nid).toBe(attr);
      }
    }
    // las especies NO son tres renombres: cada ancla alimenta su clave y
    // escala sobre la característica de su oficio, sin fusión effect-neutral
    const anclas: Record<string, [string, string]> = {
      desequilibrante: ['regate_desequilibrante', 'tecnica'],
      conductor: ['regate_conductor', 'tactica'],
      reducidos: ['regate_reducidos', 'vision'],
    };
    for (const [spec, [fx, attr]] of Object.entries(anclas)) {
      const id = `legacy.entrenador_regate.${spec}`;
      expect(T.legacyMap[`entrenador_regate.${spec}`], spec).toBe(id);
      const n = T.nodes[id];
      expect(n.legacy).toBe(true);
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].magnitude).toBe(1);
      expect(n.effects[0].scaling).toBe('legacyAttr');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(T.nodeMigrations[id], `${id} no es una fusión`).toBeUndefined();
    }
  });

  it('anti-apilamiento interno: la misma clave compone por máximo y la profundidad no se suma consigo misma', () => {
    const emp: any = {
      attrs: { tecnica: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['regate.desequilibrante.fintas', 'regate.desequilibrante.unocontrauno'],
    };
    const fx = window.STAFF.effectsOf({ entrenador_regate: emp });
    const scale = Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8);
    const esperado = Math.round(0.7 * scale * 100) / 100;
    expect(fx.regate_desequilibrante).toBeCloseTo(esperado, 10);
    const traza = window.STAFF.effectsTrace({ entrenador_regate: emp }).regate_desequilibrante;
    expect(traza).toHaveLength(2);
    expect(fx.regate_desequilibrante).toBeCloseTo(traza[0].contribution, 10);
    expect(fx.regate_desequilibrante).toBeLessThan(traza[0].contribution + traza[1].contribution);
  });

  it('motor: la cadena se investiga en orden y la dirección experta exige también una especialización completada', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'regate.metodo.control')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'regate.metodo.sesiones')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'regate.desequilibrante.fintas')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'regate.desequilibrante.unocontrauno')).toBe('blocked');
    emp.knowledge = ['regate.metodo.control'];
    expect(window.STAFF.stateOf(emp, 'regate.metodo.sesiones')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'regate.metodo.planificacion')).toBe('blocked');
    emp.knowledge.push('regate.metodo.sesiones', 'regate.metodo.planificacion');
    // all cumplido pero any no: la dirección de la escuela no se abre sin
    // una de las tres especializaciones reales completadas
    expect(window.STAFF.stateOf(emp, 'regate.metodo.direccion')).toBe('blocked');
    emp.knowledge.push('regate.conductor.transicion');
    expect(window.STAFF.stateOf(emp, 'regate.metodo.direccion')).toBe('available');
    // los compat del oficio nunca se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_regate.desequilibrante')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_regate.conductor')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_regate.reducidos')).not.toBeNull();
  });
});

describe('F5.5 — el entrenador de tiro, quinto y último técnico de demarcación', () => {
  it('alta honesta: rol open fuera del núcleo, vacante en saves viejos y candidatos que nacen con el ancla de su especie', () => {
    const def = window.STAFFDEF.ROLES.entrenador_tiro;
    expect(def).toBeTruthy();
    expect(def.open).toBe(1);
    expect(def.dept).toBe('B');
    expect(def.attrs).toEqual(['tecnica', 'fuerza', 'vision', 'entrenamiento']);
    expect(Object.keys(def.specs)).toEqual(['larga_distancia', 'precision', 'balon_parado']);
    // fuera del núcleo estructural: no nace ocupado en el arranque ni en un
    // save viejo — el puesto no existía y el alta honesta es la bolsa
    expect(window.STAFFDEF.GAME_ROLES).not.toContain('entrenador_tiro');
    const S: any = {};
    window.STAFF.migrateOrInit(S, 80);
    expect(S.staff2.entrenador_tiro).toBeUndefined();
    // el mercado sí lo genera: tres candidatos y cada uno conoce el ancla
    // compat de la especie con la que nace (su efecto de origen, no un regalo)
    const market = window.STAFF.genMarket('entrenador_tiro');
    expect(market).toHaveLength(3);
    for (const emp of market) {
      expect(Object.keys(def.specs)).toContain(emp.spec);
      expect(emp.knowledge).toEqual([`legacy.entrenador_tiro.${emp.spec}`]);
      expect(emp.salary).toBeGreaterThan(0);
    }
  });

  it('estructura: cuatro ramas propias con la gramática de la línea y el experto del método detrás de una especialización', () => {
    const T = window.STAFFTREE;
    expect(T.roles.entrenador_tiro.branches).toEqual(['tiro.metodo', 'tiro.lejana', 'tiro.precision', 'tiro.parado']);
    for (const bid of T.roles.entrenador_tiro.branches) {
      expect(T.branches[bid].roles).toEqual(['entrenador_tiro']);
    }
    expect(T.branches['tiro.metodo'].nodes).toEqual([
      'tiro.metodo.golpeo', 'tiro.metodo.sesiones', 'tiro.metodo.planificacion', 'tiro.metodo.direccion',
    ]);
    expect(T.branches['tiro.lejana'].nodes).toEqual([
      'tiro.lejana.potencia', 'tiro.lejana.lejano', 'tiro.lejana.primeras',
    ]);
    expect(T.branches['tiro.precision'].nodes).toEqual([
      'tiro.precision.colocado', 'tiro.precision.presion', 'tiro.precision.piernas',
    ]);
    expect(T.branches['tiro.parado'].nodes).toEqual([
      'tiro.parado.efecto', 'tiro.parado.faltas', 'tiro.parado.penaltis',
    ]);
    expect(window.STAFF.nodesForRole('entrenador_tiro')).toHaveLength(13);

    const metodo = T.branches['tiro.metodo'].nodes.map((nid: string) => T.nodes[nid]);
    expect(metodo.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado', 'experto']);
    expect(metodo.map((n: any) => n.cost)).toEqual([12, 22, 40, 80]);
    expect(metodo.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20, 34]);
    expect(metodo.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85, 0.92]);
    expect(T.nodes['tiro.metodo.direccion'].requires.all).toEqual(['tiro.metodo.planificacion']);
    expect(T.nodes['tiro.metodo.direccion'].requires.any).toEqual([
      'tiro.lejana.primeras', 'tiro.precision.piernas', 'tiro.parado.penaltis',
    ]);

    for (const bid of ['tiro.lejana', 'tiro.precision', 'tiro.parado']) {
      const cadena = T.branches[bid].nodes.map((nid: string) => T.nodes[nid]);
      expect(cadena.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado']);
      expect(cadena.map((n: any) => n.cost)).toEqual([12, 22, 40]);
      expect(cadena.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20]);
      expect(cadena.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85]);
      expect(cadena[0].requires.all).toEqual([]);
      expect(cadena[1].requires.all).toEqual([cadena[0].id]);
      expect(cadena[2].requires.all).toEqual([cadena[1].id]);
    }
  });

  it('efectos: cuatro claves distintas por perfil real, mismo consumidor y familia de techo compartido', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, [string, string]> = {
      tiro_metodo: ['entrenamiento', 'tiro.metodo'],
      tiro_lejana: ['fuerza', 'tiro.lejana'],
      tiro_precision: ['vision', 'tiro.precision'],
      tiro_parado: ['tecnica', 'tiro.parado'],
    };
    for (const [fx, [attr, branch]] of Object.entries(esperado)) {
      expect(T.FX_ATTR[fx], fx).toBe(attr);
      expect(T.CONSUMER_OF_FX[fx], fx).toBe('trainWeek');
      expect(T.CAPGROUP_OF_FX[fx], fx).toBe('tecnicos-entreno');
      for (const nid of T.branches[branch].nodes) {
        const n = T.nodes[nid];
        expect(n.effects, nid).toHaveLength(1);
        expect(n.effects[0].key, nid).toBe(fx);
        expect(n.effects[0].consumer, nid).toBe('trainWeek');
        expect(n.effects[0].capGroup, nid).toBe('tecnicos-entreno');
        expect(n.effects[0].scaling, nid).toBe('quality');
        expect(n.effects[0].scalingAttr, nid).toBe(attr);
      }
    }
    // las especies NO son tres renombres: cada ancla alimenta su clave y
    // escala sobre la característica de su oficio, sin fusión effect-neutral
    const anclas: Record<string, [string, string]> = {
      larga_distancia: ['tiro_lejana', 'fuerza'],
      precision: ['tiro_precision', 'vision'],
      balon_parado: ['tiro_parado', 'tecnica'],
    };
    for (const [spec, [fx, attr]] of Object.entries(anclas)) {
      const id = `legacy.entrenador_tiro.${spec}`;
      expect(T.legacyMap[`entrenador_tiro.${spec}`], spec).toBe(id);
      const n = T.nodes[id];
      expect(n.legacy).toBe(true);
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].magnitude).toBe(1);
      expect(n.effects[0].scaling).toBe('legacyAttr');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(T.nodeMigrations[id], `${id} no es una fusión`).toBeUndefined();
    }
  });

  it('anti-apilamiento interno: la misma clave compone por máximo y la profundidad no se suma consigo misma', () => {
    const emp: any = {
      attrs: { fuerza: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['tiro.lejana.potencia', 'tiro.lejana.lejano'],
    };
    const fx = window.STAFF.effectsOf({ entrenador_tiro: emp });
    const scale = Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8);
    const esperado = Math.round(0.7 * scale * 100) / 100;
    expect(fx.tiro_lejana).toBeCloseTo(esperado, 10);
    const traza = window.STAFF.effectsTrace({ entrenador_tiro: emp }).tiro_lejana;
    expect(traza).toHaveLength(2);
    expect(fx.tiro_lejana).toBeCloseTo(traza[0].contribution, 10);
    expect(fx.tiro_lejana).toBeLessThan(traza[0].contribution + traza[1].contribution);
  });

  it('motor: la cadena se investiga en orden y la dirección experta exige también una especialización completada', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'tiro.metodo.golpeo')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'tiro.metodo.sesiones')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'tiro.lejana.potencia')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'tiro.lejana.lejano')).toBe('blocked');
    emp.knowledge = ['tiro.metodo.golpeo'];
    expect(window.STAFF.stateOf(emp, 'tiro.metodo.sesiones')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'tiro.metodo.planificacion')).toBe('blocked');
    emp.knowledge.push('tiro.metodo.sesiones', 'tiro.metodo.planificacion');
    // all cumplido pero any no: la dirección de la escuela no se abre sin
    // una de las tres especializaciones reales completadas
    expect(window.STAFF.stateOf(emp, 'tiro.metodo.direccion')).toBe('blocked');
    emp.knowledge.push('tiro.parado.penaltis');
    expect(window.STAFF.stateOf(emp, 'tiro.metodo.direccion')).toBe('available');
    // los compat del oficio nunca se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_tiro.larga_distancia')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_tiro.precision')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.entrenador_tiro.balon_parado')).not.toBeNull();
  });
});

describe('F5.6 — el psicólogo deportivo, la primera plaza de la moral y el vestuario', () => {
  it('alta honesta: rol open fuera del núcleo, vacante en saves viejos y candidatos que nacen con el ancla de su especie', () => {
    const def = window.STAFFDEF.ROLES.psicologo;
    expect(def).toBeTruthy();
    expect(def.open).toBe(1);
    expect(def.dept).toBe('B');
    expect(def.attrs).toEqual(['comunicacion', 'empatia', 'observacion', 'motivacion']);
    expect(Object.keys(def.specs)).toEqual(['resiliencia', 'cohesion', 'presion']);
    // fuera del núcleo estructural: no nace ocupado en el arranque ni en un
    // save viejo — el puesto no existía y el alta honesta es la bolsa
    expect(window.STAFFDEF.GAME_ROLES).not.toContain('psicologo');
    const S: any = {};
    window.STAFF.migrateOrInit(S, 80);
    expect(S.staff2.psicologo).toBeUndefined();
    // el mercado sí lo genera: tres candidatos y cada uno conoce el ancla
    // compat de la especie con la que nace (su efecto de origen, no un regalo)
    const market = window.STAFF.genMarket('psicologo');
    expect(market).toHaveLength(3);
    for (const emp of market) {
      expect(Object.keys(def.specs)).toContain(emp.spec);
      expect(emp.knowledge).toEqual([`legacy.psicologo.${emp.spec}`]);
      expect(emp.salary).toBeGreaterThan(0);
    }
  });

  it('estructura: cuatro ramas propias con la gramática de la línea y el experto del método detrás de una especialización', () => {
    const T = window.STAFFTREE;
    expect(T.roles.psicologo.branches).toEqual(['psico.metodo', 'psico.resiliencia', 'psico.cohesion', 'psico.presion']);
    for (const bid of T.roles.psicologo.branches) {
      expect(T.branches[bid].roles).toEqual(['psicologo']);
    }
    expect(T.branches['psico.metodo'].nodes).toEqual([
      'psico.metodo.entrevistas', 'psico.metodo.planes', 'psico.metodo.programa', 'psico.metodo.direccion',
    ]);
    expect(T.branches['psico.resiliencia'].nodes).toEqual([
      'psico.resiliencia.emocional', 'psico.resiliencia.rachas', 'psico.resiliencia.eliminacion',
    ]);
    expect(T.branches['psico.cohesion'].nodes).toEqual([
      'psico.cohesion.integracion', 'psico.cohesion.convivencia', 'psico.cohesion.unidad',
    ]);
    expect(T.branches['psico.presion'].nodes).toEqual([
      'psico.presion.error', 'psico.presion.externa', 'psico.presion.decisivos',
    ]);
    expect(window.STAFF.nodesForRole('psicologo')).toHaveLength(13);

    const metodo = T.branches['psico.metodo'].nodes.map((nid: string) => T.nodes[nid]);
    expect(metodo.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado', 'experto']);
    expect(metodo.map((n: any) => n.cost)).toEqual([12, 22, 40, 80]);
    expect(metodo.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20, 34]);
    expect(metodo.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85, 0.92]);
    expect(T.nodes['psico.metodo.direccion'].requires.all).toEqual(['psico.metodo.programa']);
    expect(T.nodes['psico.metodo.direccion'].requires.any).toEqual([
      'psico.resiliencia.eliminacion', 'psico.cohesion.unidad', 'psico.presion.decisivos',
    ]);

    for (const bid of ['psico.resiliencia', 'psico.cohesion', 'psico.presion']) {
      const cadena = T.branches[bid].nodes.map((nid: string) => T.nodes[nid]);
      expect(cadena.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado']);
      expect(cadena.map((n: any) => n.cost)).toEqual([12, 22, 40]);
      expect(cadena.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20]);
      expect(cadena.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85]);
      expect(cadena[0].requires.all).toEqual([]);
      expect(cadena[1].requires.all).toEqual([cadena[0].id]);
      expect(cadena[2].requires.all).toEqual([cadena[1].id]);
    }
  });

  it('efectos: cuatro claves distintas por superficie real, mismo consumidor afterMatch y familias de techo propias', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, [string, string, string]> = {
      psico_metodo: ['comunicacion', 'psico.metodo', 'psico-recuperacion'],
      psico_resiliencia: ['motivacion', 'psico.resiliencia', 'psico-resiliencia'],
      psico_cohesion: ['empatia', 'psico.cohesion', 'psico-cohesion'],
      psico_presion: ['observacion', 'psico.presion', 'psico-presion'],
    };
    for (const [fx, [attr, branch, cap]] of Object.entries(esperado)) {
      expect(T.FX_ATTR[fx], fx).toBe(attr);
      expect(T.CONSUMER_OF_FX[fx], fx).toBe('afterMatch');
      expect(T.CAPGROUP_OF_FX[fx], fx).toBe(cap);
      for (const nid of T.branches[branch].nodes) {
        const n = T.nodes[nid];
        expect(n.effects, nid).toHaveLength(1);
        expect(n.effects[0].key, nid).toBe(fx);
        expect(n.effects[0].consumer, nid).toBe('afterMatch');
        expect(n.effects[0].capGroup, nid).toBe(cap);
        expect(n.effects[0].scaling, nid).toBe('quality');
        expect(n.effects[0].scalingAttr, nid).toBe(attr);
      }
    }
    // las especies NO son tres renombres: cada ancla alimenta su clave y
    // escala sobre la característica de su oficio, sin fusión effect-neutral
    const anclas: Record<string, [string, string]> = {
      resiliencia: ['psico_resiliencia', 'motivacion'],
      cohesion: ['psico_cohesion', 'empatia'],
      presion: ['psico_presion', 'observacion'],
    };
    for (const [spec, [fx, attr]] of Object.entries(anclas)) {
      const id = `legacy.psicologo.${spec}`;
      expect(T.legacyMap[`psicologo.${spec}`], spec).toBe(id);
      const n = T.nodes[id];
      expect(n.legacy).toBe(true);
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].magnitude).toBe(1);
      expect(n.effects[0].scaling).toBe('legacyAttr');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(T.nodeMigrations[id], `${id} no es una fusión`).toBeUndefined();
    }
  });

  it('anti-apilamiento interno: la misma clave compone por máximo y la profundidad no se suma consigo misma', () => {
    const emp: any = {
      attrs: { motivacion: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['psico.resiliencia.emocional', 'psico.resiliencia.rachas'],
    };
    const fx = window.STAFF.effectsOf({ psicologo: emp });
    const scale = Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8);
    const esperado = Math.round(0.7 * scale * 100) / 100;
    expect(fx.psico_resiliencia).toBeCloseTo(esperado, 10);
    const traza = window.STAFF.effectsTrace({ psicologo: emp }).psico_resiliencia;
    expect(traza).toHaveLength(2);
    expect(fx.psico_resiliencia).toBeCloseTo(traza[0].contribution, 10);
    expect(fx.psico_resiliencia).toBeLessThan(traza[0].contribution + traza[1].contribution);
  });

  it('motor: la cadena se investiga en orden y la dirección experta exige también una especialización completada', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'psico.metodo.entrevistas')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'psico.metodo.planes')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'psico.resiliencia.emocional')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'psico.resiliencia.rachas')).toBe('blocked');
    emp.knowledge = ['psico.metodo.entrevistas'];
    expect(window.STAFF.stateOf(emp, 'psico.metodo.planes')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'psico.metodo.programa')).toBe('blocked');
    emp.knowledge.push('psico.metodo.planes', 'psico.metodo.programa');
    // all cumplido pero any no: la dirección del área no se abre sin una
    // de las tres especializaciones reales completadas
    expect(window.STAFF.stateOf(emp, 'psico.metodo.direccion')).toBe('blocked');
    emp.knowledge.push('psico.cohesion.unidad');
    expect(window.STAFF.stateOf(emp, 'psico.metodo.direccion')).toBe('available');
    // los compat del oficio nunca se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.psicologo.resiliencia')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.psicologo.cohesion')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.psicologo.presion')).not.toBeNull();
  });
});

describe('F5.7 — el asistente del mánager, la última plaza y la primera de consejo', () => {
  it('alta honesta: rol open fuera del núcleo, vacante en saves viejos y candidatos que nacen con el ancla de su especie', () => {
    const def = window.STAFFDEF.ROLES.asistente;
    expect(def).toBeTruthy();
    expect(def.open).toBe(1);
    expect(def.dept).toBe('B');
    expect(def.attrs).toEqual(['observacion', 'analisis', 'comunicacion', 'planificacion']);
    expect(Object.keys(def.specs)).toEqual([
      'gestor_vestuario', 'analista_global', 'consejero_economico',
      'relaciones_humanas', 'planificador', 'gestor_crisis',
    ]);
    // fuera del núcleo estructural: no nace ocupado en el arranque ni en un
    // save viejo — el puesto no existía y el alta honesta es la bolsa
    expect(window.STAFFDEF.GAME_ROLES).not.toContain('asistente');
    const S: any = {};
    window.STAFF.migrateOrInit(S, 80);
    expect(S.staff2.asistente).toBeUndefined();
    const market = window.STAFF.genMarket('asistente');
    expect(market).toHaveLength(3);
    for (const emp of market) {
      expect(Object.keys(def.specs)).toContain(emp.spec);
      expect(emp.knowledge).toEqual([`legacy.asistente.${emp.spec}`]);
      expect(emp.salary).toBeGreaterThan(0);
    }
  });

  it('estructura: siete ramas propias — troncal de método en cadena de cuatro y seis especializaciones en tres parejas', () => {
    const T = window.STAFFTREE;
    expect(T.roles.asistente.branches).toEqual([
      'asist.metodo', 'asist.vestuario', 'asist.plantilla', 'asist.economia',
      'asist.relaciones', 'asist.planificacion', 'asist.crisis',
    ]);
    for (const bid of T.roles.asistente.branches) {
      expect(T.branches[bid].roles).toEqual(['asistente']);
    }
    expect(T.branches['asist.metodo'].nodes).toEqual([
      'asist.metodo.cuaderno', 'asist.metodo.cruces', 'asist.metodo.informe', 'asist.metodo.gabinete',
    ]);
    expect(window.STAFF.nodesForRole('asistente')).toHaveLength(22);

    const metodo = T.branches['asist.metodo'].nodes.map((nid: string) => T.nodes[nid]);
    expect(metodo.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado', 'experto']);
    expect(metodo.map((n: any) => n.cost)).toEqual([12, 22, 40, 80]);
    expect(metodo.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20, 34]);
    expect(metodo.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85, 0.92]);
    // la dirección del gabinete exige la cadena completa y una de las seis
    // especializaciones terminadas — la doble condición de los troncales
    expect(T.nodes['asist.metodo.gabinete'].requires.all).toEqual(['asist.metodo.informe']);
    expect(T.nodes['asist.metodo.gabinete'].requires.any).toEqual([
      'asist.vestuario.gestion', 'asist.plantilla.diseno', 'asist.economia.vigilancia',
      'asist.relaciones.consejo', 'asist.planificacion.plan', 'asist.crisis.gestion',
    ]);

    for (const bid of ['asist.vestuario', 'asist.plantilla', 'asist.economia', 'asist.relaciones', 'asist.planificacion', 'asist.crisis']) {
      const cadena = T.branches[bid].nodes.map((nid: string) => T.nodes[nid]);
      expect(cadena, bid).toHaveLength(3);
      expect(cadena.map((n: any) => n.tier)).toEqual(['fundamentos', 'intermedio', 'avanzado']);
      expect(cadena.map((n: any) => n.cost)).toEqual([12, 22, 40]);
      expect(cadena.map((n: any) => n.durationWeeks)).toEqual([6, 12, 20]);
      expect(cadena.map((n: any) => n.effects[0].magnitude)).toEqual([0.5, 0.7, 0.85]);
      expect(cadena[0].requires.all).toEqual([]);
      expect(cadena[1].requires.all).toEqual([cadena[0].id]);
      expect(cadena[2].requires.all).toEqual([cadena[1].id]);
    }
  });

  it('efectos: siete claves distintas por familia de detectores, mismo consumidor adviceScan y anclas sin fusión', () => {
    const T = window.STAFFTREE;
    const esperado: Record<string, [string, string, string]> = {
      asist_metodo: ['comunicacion', 'asist.metodo', 'asist-metodo'],
      asist_vestuario: ['observacion', 'asist.vestuario', 'asist-vestuario'],
      asist_plantilla: ['analisis', 'asist.plantilla', 'asist-plantilla'],
      asist_economia: ['analisis', 'asist.economia', 'asist-economia'],
      asist_relaciones: ['comunicacion', 'asist.relaciones', 'asist-relaciones'],
      asist_planificacion: ['planificacion', 'asist.planificacion', 'asist-planificacion'],
      asist_crisis: ['observacion', 'asist.crisis', 'asist-crisis'],
    };
    for (const [fx, [attr, branch, cap]] of Object.entries(esperado)) {
      expect(T.FX_ATTR[fx], fx).toBe(attr);
      expect(T.CONSUMER_OF_FX[fx], fx).toBe('adviceScan');
      expect(T.CAPGROUP_OF_FX[fx], fx).toBe(cap);
      for (const nid of T.branches[branch].nodes) {
        const n = T.nodes[nid];
        expect(n.effects, nid).toHaveLength(1);
        expect(n.effects[0].key, nid).toBe(fx);
        expect(n.effects[0].consumer, nid).toBe('adviceScan');
        expect(n.effects[0].capGroup, nid).toBe(cap);
        expect(n.effects[0].scaling, nid).toBe('quality');
        expect(n.effects[0].scalingAttr, nid).toBe(attr);
      }
    }
    // las seis especies no son renombres: cada ancla alimenta la clave de su
    // familia de detectores escalando sobre la característica de su oficio
    const anclas: Record<string, [string, string]> = {
      gestor_vestuario: ['asist_vestuario', 'observacion'],
      analista_global: ['asist_plantilla', 'analisis'],
      consejero_economico: ['asist_economia', 'analisis'],
      relaciones_humanas: ['asist_relaciones', 'comunicacion'],
      planificador: ['asist_planificacion', 'planificacion'],
      gestor_crisis: ['asist_crisis', 'observacion'],
    };
    for (const [spec, [fx, attr]] of Object.entries(anclas)) {
      const id = `legacy.asistente.${spec}`;
      expect(T.legacyMap[`asistente.${spec}`], spec).toBe(id);
      const n = T.nodes[id];
      expect(n.legacy).toBe(true);
      expect(n.effects[0].key).toBe(fx);
      expect(n.effects[0].magnitude).toBe(1);
      expect(n.effects[0].scaling).toBe('legacyAttr');
      expect(n.effects[0].scalingAttr).toBe(attr);
      expect(T.nodeMigrations[id], `${id} no es una fusión`).toBeUndefined();
    }
    // la misma clave compone por máximo: la profundidad no se suma consigo misma
    const emp: any = {
      attrs: { observacion: { v: 80, pot: 90, ease: 1 } },
      univ: { experiencia: 80 },
      knowledge: ['asist.vestuario.lectura', 'asist.vestuario.pulsos'],
    };
    const fx = window.STAFF.effectsOf({ asistente: emp });
    const scale = Math.min(1, 0.45 + 0.4 * 0.8 + 0.15 * 0.8);
    expect(fx.asist_vestuario).toBeCloseTo(Math.round(0.7 * scale * 100) / 100, 10);
    const traza = window.STAFF.effectsTrace({ asistente: emp }).asist_vestuario;
    expect(traza).toHaveLength(2);
    expect(fx.asist_vestuario).toBeLessThan(traza[0].contribution + traza[1].contribution);
  });

  it('exclusividad end-to-end: completar el intermedio compromete el grupo, excluye al rival y respeta la propia rama y los fundamentos', () => {
    const T = window.STAFFTREE;
    // la gramática vive exactamente en los nodos del compromiso (intermedio)
    // y la maestría (avanzado) de las seis especializaciones, en tres parejas
    const parejas: Record<string, [string, string]> = {
      'asist-g1': ['asist.vestuario', 'asist.plantilla'],
      'asist-g2': ['asist.economia', 'asist.relaciones'],
      'asist-g3': ['asist.planificacion', 'asist.crisis'],
    };
    for (const [grupo, [ramaA, ramaB]] of Object.entries(parejas)) {
      for (const rama of [ramaA, ramaB]) {
        const [fund, inter, avanz] = T.branches[rama].nodes.map((nid: string) => T.nodes[nid]);
        // el builder normaliza la ausencia a null: el fundamentos nunca
        // lleva grupo — la exclusividad muerde en el compromiso, no antes
        expect(fund.exclusiveGroup, fund.id).toBeFalsy();
        expect(inter.exclusiveGroup, inter.id).toBe(grupo);
        expect(inter.exclusiveScope, inter.id).toBe('especializacion');
        expect(avanz.exclusiveGroup, avanz.id).toBe(grupo);
        expect(avanz.exclusiveScope, avanz.id).toBe('especializacion');
      }
    }
    // el recorrido honesto: fundamentos de ambas ramas abiertos siempre
    const emp: any = { attrs: {}, knowledge: ['asist.vestuario.lectura', 'asist.plantilla.fondos'], exclusiveChoices: [] };
    expect(window.STAFF.stateOf(emp, 'asist.vestuario.pulsos')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'asist.plantilla.minutos')).toBe('available');
    // completar el intermedio del vestuario compromete asist-g1 — por la vía
    // real de researchAdvance: la última semana de la investigación escribe
    // el grupo en exclusiveChoices del profesional
    emp.research = { nodeId: 'asist.vestuario.pulsos', leftWeeks: 1, totalWeeks: 12, paid: 0 };
    window.STAFF.researchAdvance(emp, 5);
    expect(emp.exclusiveChoices).toEqual(['asist-g1']);
    expect(emp.knowledge).toContain('asist.vestuario.pulsos');
    // la rama rival queda excluida en su compromiso y su maestría…
    expect(window.STAFF.stateOf(emp, 'asist.plantilla.minutos')).toBe('excluded');
    expect(window.STAFF.stateOf(emp, 'asist.plantilla.diseno')).toBe('excluded');
    // …pero los fundamentos rivales siguen abiertos (doc 04)…
    expect(window.STAFF.stateOf(emp, 'asist.plantilla.fondos')).toBe('acquired');
    const emp2: any = { attrs: {}, knowledge: ['asist.vestuario.lectura', 'asist.vestuario.pulsos'], exclusiveChoices: ['asist-g1'] };
    expect(window.STAFF.stateOf(emp2, 'asist.plantilla.fondos')).toBe('available');
    // …y la propia cadena NO se autoexcluye: el avanzado de la rama del
    // compromiso sigue abierto — la semántica de rama propia de F5.7
    expect(window.STAFF.stateOf(emp2, 'asist.vestuario.gestion')).toBe('available');
    // las otras parejas no se ven afectadas: cada grupo vive su elección
    expect(window.STAFF.stateOf(emp2, 'asist.economia.masa')).not.toBe('excluded');
    expect(window.STAFF.stateOf(emp2, 'asist.crisis.espiral')).not.toBe('excluded');
  });

  it('motor: la cadena se investiga en orden, la dirección del gabinete exige especialización y los compat no se investigan', () => {
    const emp: any = { attrs: {}, knowledge: [] };
    expect(window.STAFF.stateOf(emp, 'asist.metodo.cuaderno')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'asist.metodo.cruces')).toBe('blocked');
    expect(window.STAFF.stateOf(emp, 'asist.vestuario.lectura')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'asist.vestuario.pulsos')).toBe('blocked');
    emp.knowledge = ['asist.metodo.cuaderno'];
    expect(window.STAFF.stateOf(emp, 'asist.metodo.cruces')).toBe('available');
    expect(window.STAFF.stateOf(emp, 'asist.metodo.informe')).toBe('blocked');
    emp.knowledge.push('asist.metodo.cruces', 'asist.metodo.informe');
    // all cumplido pero any no: el gabinete no se abre sin una especialización
    expect(window.STAFF.stateOf(emp, 'asist.metodo.gabinete')).toBe('blocked');
    emp.knowledge.push('asist.crisis.gestion');
    expect(window.STAFF.stateOf(emp, 'asist.metodo.gabinete')).toBe('available');
    // los compat del oficio nunca se ofrecen para investigar
    expect(window.STAFF.canStart(emp, 'legacy.asistente.gestor_vestuario')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.asistente.analista_global')).not.toBeNull();
    expect(window.STAFF.canStart(emp, 'legacy.asistente.gestor_crisis')).not.toBeNull();
  });
});
