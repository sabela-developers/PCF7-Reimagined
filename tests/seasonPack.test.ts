import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { loadSeasonPack, type SeasonPack } from '../src/core/db/seasonPack';

const SAMPLE = resolve(__dirname, '../public/data/seasons/ESP-LL-2000-01.json');

describe('SeasonPack (datos históricos)', () => {
  it('carga y valida la estructura de una temporada exportada', () => {
    const pack = JSON.parse(readFileSync(SAMPLE, 'utf8')) as SeasonPack;
    expect(pack.league_name).toBe('La Liga');
    expect(pack.season_label).toBe('2000-01');
    expect(pack.clubs.length).toBeGreaterThanOrEqual(18);
    const squad = pack.clubs.flatMap(c => c.squad);
    expect(squad.length).toBeGreaterThan(400);
    const PF_VALID = ['GK', 'RB', 'CB', 'LB', 'RWB', 'LWB', 'CDM', 'CM', 'RM', 'LM', 'CAM', 'RW', 'LW', 'CF', 'ST'];
    let conPf = 0;
    let conPf2 = 0;
    let cubiertos = 0;
    for (const player of squad) {
      expect(['POR', 'DEF', 'MED', 'DEL']).toContain(player.position);
      const cubierto = player.pcf.attributes_source !== 'heuristica';
      if (cubierto) cubiertos++;
      // posición fina (spec ROADMAP 'Posiciones FINAS'): vocabulario FIFA
      // normalizado, coherente con la demarcación gruesa
      if (player.pf) {
        conPf++;
        expect(PF_VALID).toContain(player.pf);
        // invariante dura solo en la portería: un portero es GK y nadie de campo es GK
        if (player.position === 'POR') expect(player.pf).toBe('GK');
        else expect(player.pf).not.toBe('GK');
        // el resto de coherencia gruesa/fina es estadística (la gruesa viene de
        // Wikipedia y la fina de FIFA; roces reales permitidos) — se mide abajo
      }
      // posiciones alternativas (spec ROADMAP pf2 2026-12-06): array de hasta
      // 2 demarcaciones del mismo vocabulario, disjuntas de pf y únicas; solo
      // en jugadores con cobertura FIFA — nunca se inventan
      if (player.pf2 !== undefined) {
        conPf2++;
        expect(Array.isArray(player.pf2)).toBe(true);
        expect(player.pf2.length).toBeGreaterThanOrEqual(1);
        expect(player.pf2.length).toBeLessThanOrEqual(2);
        expect(new Set(player.pf2).size).toBe(player.pf2.length);
        for (const sec of player.pf2) {
          expect(PF_VALID).toContain(sec);
          expect(sec).not.toBe(player.pf);
        }
        expect(cubierto).toBe(true);
      }
      expect(player.pcf.media).toBeGreaterThanOrEqual(60);
      expect(player.pcf.media).toBeLessThanOrEqual(99);
      expect(Object.keys(player.pcf.params)).toHaveLength(13);
      // origen de la valoración (spec SoFIFA): real, extrapolada o heurística
      expect(['sofifa', 'sofifa_curva', 'heuristica']).toContain(player.pcf.attributes_source);
      // los params siempre van en escala 1-99 venga de donde vengan
      for (const v of Object.values(player.pcf.params)) {
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(99);
      }
    }
    // cobertura de la posición fina: la clave va en todos los jugadores del pack
    expect(conPf).toBe(squad.length);
    // coherencia gruesa/fina estadística: la gruesa viene de Wikipedia y la fina
    // de la medición FIFA más próxima — se permiten roces reales pero la gran
    // mayoría debe caer dentro de su demarcación (o en la banda para MED/DEL)
    const esperado: Record<string, string[]> = {
      POR: ['GK'],
      DEF: ['RB', 'CB', 'LB', 'RWB', 'LWB'],
      MED: ['CDM', 'CM', 'RM', 'LM', 'CAM', 'RW', 'LW'],
      DEL: ['RW', 'LW', 'CF', 'ST', 'CAM'],
    };
    const coherentes = squad.filter(p => p.pf && (esperado[p.position] ?? []).includes(p.pf)).length;
    expect(coherentes / squad.length).toBeGreaterThan(0.85);
    // cobertura pf2 en La Liga 2000/01: las fuentes retro (FIFA Index) traen
    // lista multi-posición en ~40% de las mediciones; medido 2026-12-06 tras
    // la regen — el umbral queda muy por debajo del valor real como guarda
    expect(cubiertos).toBeGreaterThan(0);
    expect(conPf2 / cubiertos).toBeGreaterThan(0.25);
  });

  it('lleva la cantera inyectada: juveniles reales pre-debut, coherentes y sin solapes', () => {
    const pack = JSON.parse(readFileSync(SAMPLE, 'utf8')) as SeasonPack;
    const seasonYear = Number(pack.season_label.slice(0, 4));
    const squadQids = new Set(pack.clubs.flatMap(c => c.squad.map(p => p.qid).filter(Boolean)));
    let total = 0;
    let clubsConCantera = 0;
    for (const club of pack.clubs) {
      expect(Array.isArray(club.youth)).toBe(true);
      expect(club.youth.length).toBeLessThanOrEqual(12);
      if (club.youth.length) clubsConCantera++;
      for (const y of club.youth) {
        total++;
        expect(typeof y.name).toBe('string');
        expect(y.name.length).toBeGreaterThan(1);
        expect(['POR', 'DEF', 'MED', 'DEL']).toContain(y.position);
        expect(y.birth_date).toMatch(/^\d{4}-\d{2}-\d{2}/);
        expect(y.age_in_season).toBeGreaterThanOrEqual(14);
        expect(y.age_in_season!).toBeLessThanOrEqual(23);
        expect(y.potential).toBeGreaterThanOrEqual(60);
        expect(y.potential).toBeLessThanOrEqual(95);
        // pre-debut: su debut histórico cae DESPUÉS de la temporada en curso
        expect(y.debut_year).toBeGreaterThan(seasonYear);
        expect(y.debut_year).toBeLessThanOrEqual(seasonYear + 3);
        // nunca solapa con una plantilla de primera de la misma liga
        expect(squadQids.has(y.qid)).toBe(false);
        // calibración 2026-12-06: el techo heurístico se acota a la evidencia de
        // nivel real de carrera — sin señal FIFA nadie supera el nivel "bueno de
        // liga" (la heurística vieja de apps inflaba mediocres hasta 85-95)
        if (y.potential_source === 'heuristica') {
          expect(y.potential).toBeLessThanOrEqual(80);
        }
      }
    }
    // La Liga 2000/01 es una liga rica en datos: la mayoría de clubes tienen filial
    expect(clubsConCantera).toBeGreaterThanOrEqual(10);
    expect(total).toBeGreaterThan(40);
  });

  it('lleva hechos de carrera filtrados al pasado (invariante anti-spoilers)', () => {
    const pack = JSON.parse(readFileSync(SAMPLE, 'utf8')) as SeasonPack;
    const y0 = Number(pack.season_label.slice(0, 4));
    let conHechos = 0;
    let total = 0;
    for (const club of pack.clubs) {
      for (const p of club.squad) {
        total++;
        if (!p.f) continue;
        conHechos++;
        const f = p.f;
        // la llegada nunca es posterior al inicio de la temporada
        if (f.j != null) expect(f.j).toBeLessThanOrEqual(y0);
        // los contadores son positivos y coherentes entre sí
        for (const k of ['ha', 'hg', 'ca', 'cg', 'pa', 'pg'] as const) {
          if (f[k] != null) {
            expect(Number.isInteger(f[k])).toBe(true);
            expect(f[k]!).toBeGreaterThan(0);
          }
        }
        // con esta camiseta nunca más que en toda la carrera
        if (f.ha != null && f.ca != null) expect(f.ca).toBeGreaterThanOrEqual(f.ha);
        if (f.hg != null && f.cg != null) expect(f.cg).toBeGreaterThanOrEqual(f.hg);
        // la procedencia solo acompaña a llegadas recientes
        if (f.pcl != null) {
          expect(typeof f.pcl).toBe('string');
          expect(f.j).toBeDefined();
          expect(y0 - f.j!).toBeLessThanOrEqual(2);
        }
      }
    }
    // La Liga 2000/01 es rica en datos: la gran mayoría tiene hechos
    expect(conHechos / total).toBeGreaterThan(0.75);
  });

  it('lleva hechos de club filtrados al pasado (invariante anti-spoilers)', () => {
    const pack = JSON.parse(readFileSync(SAMPLE, 'utf8')) as SeasonPack;
    const y0 = Number(pack.season_label.slice(0, 4));
    let conHechos = 0;
    for (const club of pack.clubs) {
      if (!club.cf) continue;
      conHechos++;
      const cf = club.cf;
      // la fundación es anterior al inicio de la temporada
      if (cf.fy != null) {
        expect(Number.isInteger(cf.fy)).toBe(true);
        expect(cf.fy).toBeLessThan(y0);
      }
      // los títulos son siempre de temporadas CERRADAS antes de la del pack:
      // el season_start es estrictamente menor que el año de inicio
      for (const [yy, comp, cat] of cf.t ?? []) {
        expect(yy).toBeLessThan(y0);
        expect(typeof comp).toBe('string');
        expect(['l1', 'l2', 'cp', 'eu', 'wc']).toContain(cat);
        // toda competición del palmarés tiene su nombre para la tabla
        expect(cf.cn?.[comp]).toBeTruthy();
      }
      // la época dorada es coherente y está en el pasado
      if (cf.gd) {
        expect(cf.gd[0]).toBeLessThanOrEqual(cf.gd[1]);
        expect(cf.gd[1]).toBeLessThan(y0);
        const dentro = (cf.t ?? []).filter(([yy, , cat]) => cat !== 'l2' && yy >= cf.gd![0] && yy <= cf.gd![1]);
        expect(dentro.length).toBeGreaterThanOrEqual(3);
      }
    }
    // La Liga 2000/01: todos los clubes tienen fundación y la mayoría palmarés
    expect(conHechos).toBeGreaterThanOrEqual(18);
    const madrid = pack.clubs.find(c => c.club_qid === 'Q8682');
    expect(madrid?.cf?.fy).toBe(1902);
    // anti-spoilers histórico: en 2000/01 el Madrid tenía 27 ligas ganadas
    // (la 2000/01 aún no se había ganado)
    const ligas = (madrid?.cf?.t ?? []).filter(([, , cat]) => cat === 'l1');
    expect(ligas).toHaveLength(27);
    const barsa = pack.clubs.find(c => c.club_qid === 'Q7156');
    expect(barsa?.cf?.fy).toBe(1899);
  });


  it('lleva la posición final de la temporada anterior (pp) para ordenar clubes', () => {
    const pack = JSON.parse(readFileSync(SAMPLE, 'utf8')) as SeasonPack;
    // La Liga 1999/2000 acabó: Deportivo campeón, Barcelona 2º, Valencia 3º.
    // En el pack 2000/01 el orden histórico arranca así (spec del usuario).
    const ppOf = (fragment: string) =>
      pack.clubs.find(c => (c.club_name ?? '').includes(fragment))?.pp;
    expect(ppOf('Coruña')).toBe(1);
    expect(ppOf('Alavés')).toBe(6);
    expect(ppOf('Barcelona')).toBe(2);
    expect(ppOf('Valencia')).toBe(3);
    // los recién ascendidos no la llevan: su puesto en segunda no vale
    for (const ascenso of ['Osasuna', 'Las Palmas', 'Villarreal']) {
      const club = pack.clubs.find(c => (c.club_name ?? '').includes(ascenso));
      expect(club).toBeDefined();
      expect(club?.pp).toBeUndefined();
    }
    // las que existen son enteros únicos dentro del rango de la liga
    const pps = pack.clubs.map(c => c.pp).filter((p): p is number => typeof p === 'number');
    expect(pps.length).toBeGreaterThanOrEqual(15);
    expect(new Set(pps).size).toBe(pps.length);
    for (const p of pps) {
      expect(Number.isInteger(p)).toBe(true);
      expect(p).toBeGreaterThanOrEqual(1);
      expect(p).toBeLessThanOrEqual(20);
    }
  });

  it('loadSeasonPack parsea la respuesta del servidor', async () => {
    const pack: SeasonPack = {
      country: 'España', country_code: 'ESP', league_name: 'La Liga',
      season_label: '2000-01', competition: 'ESP-LL', clubs: [],
    };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => pack });
    vi.stubGlobal('fetch', fetchMock);
    const loaded = await loadSeasonPack('/data/seasons/ESP-LL-2000-01.json');
    expect(loaded.league_name).toBe('La Liga');
    vi.unstubAllGlobals();
  });
});
