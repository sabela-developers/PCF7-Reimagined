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
