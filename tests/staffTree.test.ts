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
