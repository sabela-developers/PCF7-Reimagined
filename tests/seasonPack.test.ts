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
    for (const player of squad) {
      expect(['POR', 'DEF', 'MED', 'DEL']).toContain(player.position);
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
