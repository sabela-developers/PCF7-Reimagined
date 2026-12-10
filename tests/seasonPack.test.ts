import { readdirSync, readFileSync } from 'node:fs';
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
      // posición fina (spec ROADMAP 'Posiciones FINAS' + 'Honestidad de
      // posiciones' 2026-12-07): vocabulario FIFA normalizado, coherente con
      // la demarcación gruesa, y SOLO con evidencia FIFA real — la clave ya
      // no se rellena con el puesto base de la demarcación
      if (player.pf) {
        conPf++;
        expect(PF_VALID).toContain(player.pf);
        // invariante duro de honestidad: pf implica medición FIFA real del
        // jugador (sofifa directa o curva); sin evidencia la clave no existe
        expect(cubierto).toBe(true);
        // invariante dura solo en la portería: un portero es GK y nadie de campo es GK
        if (player.position === 'POR') expect(player.pf).toBe('GK');
        else expect(player.pf).not.toBe('GK');
        // el resto de coherencia gruesa/fina es estadística (la gruesa viene de
        // Wikipedia y la fina de FIFA; roces reales permitidos) — se mide abajo
      }
      // la implicación es unidireccional: un cubierto puede quedarse sin pf si
      // su medición trae posiciones de ruido (caso raro), pero un heurístico
      // NUNCA lleva posición fina inventada — la cara dura de la honestidad
      if (!cubierto) expect(player.pf).toBeUndefined();
      // posiciones alternativas (spec ROADMAP pf2 2026-12-06, tope ampliado a
      // 3 el 2026-12-07: máximo real de FC26, caso Diomande LM,RM,ST,LW):
      // array de demarcaciones del mismo vocabulario, disjuntas de pf y
      // únicas; solo en jugadores con primaria evidenciada — nunca se inventan
      if (player.pf2 !== undefined) {
        conPf2++;
        expect(Array.isArray(player.pf2)).toBe(true);
        expect(player.pf2.length).toBeGreaterThanOrEqual(1);
        expect(player.pf2.length).toBeLessThanOrEqual(3);
        expect(new Set(player.pf2).size).toBe(player.pf2.length);
        for (const sec of player.pf2) {
          expect(PF_VALID).toContain(sec);
          expect(sec).not.toBe(player.pf);
        }
        expect(cubierto).toBe(true);
        // las alternativas no existen sin primaria: pf2 implica pf
        expect(player.pf).toBeTruthy();
      }
      // suelo de la media según origen: las medias FIFA nunca bajan de 60;
      // la heurística recalibrada por liga-temporada (puente trans-liga
      // 2026-12-06) puede llegar al suelo 56 en ligas débiles — honesto:
      // un suplente sin minutos de una liga menor no es un 65 encubierto
      const suelo = player.pcf.attributes_source === 'heuristica' ? 56 : 60;
      expect(player.pcf.media).toBeGreaterThanOrEqual(suelo);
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
    // cobertura de la posición fina tras la honestidad (spec 2026-12-07): la
    // clave ya NO va en todos — solo en los evidenciados. Medido post-regen
    // en La Liga 2000/01: 298/401 con pf (los 102 heurísticos se quedan sin
    // ella) y el 99.7% de los cubiertos trae posición válida — solo 1
    // medición con posiciones de ruido pierde la fina; el umbral queda muy
    // por debajo del valor real como guarda
    expect(conPf).toBeLessThan(squad.length);
    expect(conPf).toBeGreaterThan(0);
    expect(conPf / cubiertos).toBeGreaterThan(0.9);
    // coherencia gruesa/fina estadística SOLO sobre los evidenciados: la gruesa
    // viene de Wikipedia y la fina de la medición FIFA más próxima — se
    // permiten roces reales pero la gran mayoría debe caer dentro de su
    // demarcación (o en la banda para MED/DEL). Antes de la honestidad este
    // ratio lo inflaban los fallback (todo fallback cae en su lista por
    // construcción); ahora mide de verdad el roce Wikipedia/FIFA — medido
    // 88.6% post-regen en este pack, umbral con margen como guarda
    const esperado: Record<string, string[]> = {
      POR: ['GK'],
      DEF: ['RB', 'CB', 'LB', 'RWB', 'LWB'],
      MED: ['CDM', 'CM', 'RM', 'LM', 'CAM', 'RW', 'LW'],
      DEL: ['RW', 'LW', 'CF', 'ST', 'CAM'],
    };
    const coherentes = squad.filter(p => p.pf && (esperado[p.position] ?? []).includes(p.pf)).length;
    expect(coherentes / conPf).toBeGreaterThan(0.8);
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

  it('lleva trayectoria real filtrada al pasado (invariante anti-spoilers)', () => {
    const pack = JSON.parse(readFileSync(SAMPLE, 'utf8')) as SeasonPack;
    const y0 = Number(pack.season_label.slice(0, 4));
    let conTr = 0;
    let total = 0;
    for (const club of pack.clubs) {
      for (const p of club.squad) {
        total++;
        if (!p.tr) continue;
        conTr++;
        const { c, d, r } = p.tr;
        expect(Array.isArray(c)).toBe(true);
        expect(Array.isArray(r)).toBe(true);
        expect(r.length).toBeGreaterThan(0);
        let prevY = -1;
        for (const [yy, ci, di, apps, gol] of r) {
          // anti-spoilers por construcción: la fila es de una temporada
          // estrictamente anterior a la del pack
          expect(yy).toBeLessThan(y0);
          // orden cronológico ascendente
          expect(yy).toBeGreaterThanOrEqual(prevY);
          prevY = yy;
          // índices dentro de los diccionarios
          expect(c[ci]).toBeTruthy();
          if (di >= 0) expect(d[di]).toBeTruthy();
          // partidos/goles: reales y no negativos, o -1 (desconocido honesto)
          expect(apps).toBeGreaterThanOrEqual(-1);
          expect(gol).toBeGreaterThanOrEqual(-1);
          // los desconocidos viajan en pareja: nunca medio dato inventado
          expect(apps >= 0).toBe(gol >= 0);
        }
      }
    }
    // La Liga 2000/01: casi toda la plantilla tiene trayectoria que contar
    expect(conTr / total).toBeGreaterThan(0.85);
    // verificación histórica exacta: Raúl en 2000/01 — 1999/00 Real Madrid
    // 34 partidos y 17 goles de liga, y nada posterior a 1999/00
    const madrid = pack.clubs.find(c => c.club_qid === 'Q8682');
    const raul = madrid?.squad.find(p => p.qid === 'Q11576');
    expect(raul?.tr).toBeDefined();
    const filas = (raul!.tr!.r).map(([yy, ci, di, apps, gol]) => ({
      yy, club: raul!.tr!.c[ci], div: di >= 0 ? raul!.tr!.d[di] : '', apps, gol
    }));
    const ultima = filas[filas.length - 1];
    expect(ultima.yy).toBe(1999);
    expect(ultima.club).toBe('Real Madrid');
    expect(ultima.apps).toBe(34);
    expect(ultima.gol).toBe(17);
    expect(filas.every(f => f.yy <= 1999)).toBe(true);
  });

  it('lleva palmarés de jugador por membresía en plantillas campeonas (anti-spoilers)', () => {
    const pack = JSON.parse(readFileSync(SAMPLE, 'utf8')) as SeasonPack;
    const y0 = Number(pack.season_label.slice(0, 4));
    let conPal = 0;
    let total = 0;
    for (const club of pack.clubs) {
      for (const p of club.squad) {
        total++;
        if (!p.pal) continue;
        conPal++;
        const { c, cn, t } = p.pal;
        expect(Array.isArray(c)).toBe(true);
        expect(Array.isArray(t)).toBe(true);
        expect(t.length).toBeGreaterThan(0);
        let prevY = -1;
        for (const [yy, comp, ci, cat] of t) {
          // anti-spoilers por construcción: título de temporada estrictamente
          // anterior a la del pack
          expect(yy).toBeLessThan(y0);
          // orden cronológico ascendente
          expect(yy).toBeGreaterThanOrEqual(prevY);
          prevY = yy;
          // índice dentro del diccionario de clubes y categoría válida
          expect(c[ci]).toBeTruthy();
          expect(['l1', 'l2', 'cp', 'eu', 'wc']).toContain(cat);
          // toda competición del palmarés tiene su nombre para la tabla
          expect(cn[comp]).toBeTruthy();
        }
      }
    }
    // La Liga 2000/01: una buena parte de la plantilla ya había ganado algo
    expect(conPal / total).toBeGreaterThan(0.35);
    // verificación histórica exacta: Raúl en 2000/01 — ligas 1994/95 y
    // 1996/97 y Champions 1997/98 y 1999/00 con el Real Madrid, nada más
    const madrid = pack.clubs.find(c => c.club_qid === 'Q8682');
    const raul = madrid?.squad.find(p => p.qid === 'Q11576');
    expect(raul?.pal).toBeDefined();
    const filas = raul!.pal!.t.map(([yy, comp, ci]) => ({ yy, comp, club: raul!.pal!.c[ci] }));
    expect(filas).toEqual([
      { yy: 1994, comp: 'ESP-LL', club: 'Real Madrid' },
      { yy: 1996, comp: 'ESP-LL', club: 'Real Madrid' },
      { yy: 1997, comp: 'UEFA-CL', club: 'Real Madrid' },
      { yy: 1999, comp: 'UEFA-CL', club: 'Real Madrid' },
    ]);
    // Figo, recién llegado del Barça: las ligas 1997/98 y 1998/99 cuentan
    // (estaba en la plantilla culé) pero la Champions 1999/00 del Madrid NO
    // (fichó en verano de 2000) — el anti-anacronismo de la membresía
    const figo = madrid?.squad.find(p => p.qid === 'Q483145');
    expect(figo?.pal).toBeDefined();
    const figoComps = figo!.pal!.t.map(([yy, comp]) => `${yy}:${comp}`);
    expect(figoComps).toContain('1997:ESP-LL');
    expect(figoComps).toContain('1998:ESP-LL');
    expect(figoComps).not.toContain('1999:UEFA-CL');
  });

  it('lleva internacionalidades reales filtradas al pasado (invariante anti-spoilers)', () => {
    const pack = JSON.parse(readFileSync(SAMPLE, 'utf8')) as SeasonPack;
    const y0 = Number(pack.season_label.slice(0, 4));
    let conNt = 0;
    let total = 0;
    for (const club of pack.clubs) {
      for (const p of club.squad) {
        total++;
        if (!p.nt) continue;
        conNt++;
        const { t, y, s } = p.nt;
        expect(Array.isArray(t)).toBe(true);
        let prevY = -1;
        for (const [yy, ti] of y) {
          // anti-spoilers por construcción: año natural estrictamente
          // anterior al inicio de la temporada del pack
          expect(yy).toBeLessThan(y0);
          expect(yy).toBeGreaterThanOrEqual(prevY);
          prevY = yy;
          expect(t[ti]).toBeTruthy();
        }
        for (const [sy, ey, ti, caps] of s) {
          // la etapa ya había empezado; si estaba en curso llega censurada
          // (fin=0 y números desconocidos) para no filtrar el futuro
          expect(sy).toBeLessThan(y0);
          if (ey === 0) expect(caps).toBe(-1);
          else expect(ey).toBeLessThan(y0);
          expect(t[ti]).toBeTruthy();
        }
        // tokens compactos: ISO alpha-2 o especial de 3 letras, nivel -NN
        for (const tok of t) expect(tok).toMatch(/^[A-Z]{2,3}(-\d{1,2})?$/);
        // las filas por año y las etapas no duplican selección: un equipo
        // con desglose por año no trae etapa del infobox
        const tokY = new Set(y.map(([, ti]) => t[ti]));
        for (const [, , ti] of s) expect(tokY.has(t[ti])).toBe(false);
      }
    }
    // La Liga 2000/01: la mayoría de los jugadores pasó por alguna selección
    expect(conNt / total).toBeGreaterThan(0.5);
    // verificación histórica exacta: Raúl en 2000/01 — España 1996-1999
    // (29 partidos, 15 goles) y nada posterior; la absoluta no repite etapa
    const madrid = pack.clubs.find(c => c.club_qid === 'Q8682');
    const raul = madrid?.squad.find(p => p.qid === 'Q11576');
    expect(raul?.nt).toBeDefined();
    const anos = raul!.nt!.y.map(([yy]) => yy);
    expect(anos).toEqual([1996, 1997, 1998, 1999]);
    const caps = raul!.nt!.y.reduce((a, [, , pj]) => a + pj, 0);
    const goles = raul!.nt!.y.reduce((a, [, , , g]) => a + g, 0);
    expect(caps).toBe(29);
    expect(goles).toBe(15);
    // Figo: sin desglose por año en la fuente — las juveniles cerradas
    // enseñan sus totales y la absoluta en curso llega censurada: ni el
    // año de retirada ni los 127 partidos finales se filtran en 2000/01
    const figo = madrid?.squad.find(p => p.qid === 'Q483145');
    expect(figo?.nt).toBeDefined();
    const senior = figo!.nt!.s.filter(([, , ti]) => figo!.nt!.t[ti] === 'PT');
    expect(senior).toHaveLength(1);
    const [sy, ey, , capsS] = senior[0];
    expect(sy).toBe(1991);
    expect(ey).toBe(0);
    expect(capsS).toBe(-1);
    // anti-spoilers global: ninguna fila por año del pack alcanza el 2000
    const maxY = Math.max(...figo!.nt!.y.map(([yy]) => yy), 0);
    expect(maxY).toBeLessThan(2000);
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


  it('recalibra la heurística por nivel de liga (puente trans-liga 2026-12-06)', () => {
    // Diseño y mediciones en artifacts/analysis/puente_transliga_diseno.md:
    // la heurística v6 inflaba +12-17 en ligas sin cobertura FIFA (titulares
    // del CSKA 2000/01 a 94 por encima de la Juventus real). La corrección
    // resta de la base heurística el shift medido con los anclas de la propia
    // liga-temporada. Invariantes medibles en los packs:
    const rus = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/RUS-L1-2000-01.json'), 'utf8'),
    ) as SeasonPack;
    const ukr = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/UKR-L1-2000-01.json'), 'utf8'),
    ) as SeasonPack;
    const esp = JSON.parse(readFileSync(SAMPLE, 'utf8')) as SeasonPack;

    const mediana = (xs: number[]) => {
      const s = [...xs].sort((a, b) => a - b);
      return s.length ? s[Math.floor(s.length / 2)] : 0;
    };
    const split = (pack: SeasonPack) => {
      const heur: number[] = [];
      const anclas: number[] = [];
      for (const p of pack.clubs.flatMap(c => c.squad)) {
        if (p.pcf.attributes_source === 'heuristica') heur.push(p.pcf.media);
        else anclas.push(p.pcf.media);
      }
      return { heur, anclas };
    };

    for (const [nombre, pack] of [['RUS-L1 2000/01', rus], ['ESP-LL 2000/01', esp],
                                  ['UKR-L1 2000/01', ukr]] as const) {
      const { heur, anclas } = split(pack);
      expect(heur.length).toBeGreaterThan(10);
      expect(anclas.length).toBeGreaterThan(10);
      // 1. los heurísticos son la población SIN evidencia: su mediana no puede
      //    superar a la de los jugadores con medición real (con margen pequeño)
      expect(mediana(heur)).toBeLessThanOrEqual(mediana(anclas) + 4);
      // 2. el mejor heurístico no puede superar al mejor jugador con
      //    evidencia real de su propia liga (margen +3 por colas finas)
      expect(Math.max(...heur)).toBeLessThanOrEqual(Math.max(...anclas) + 3);
    }

    // 3. criterio de aceptación de la spec: el top heurístico de RUS-L1
    //    2000/01 baja de [94,94,94,92,92] al rango de ligas medias europeas
    //    (≤83) y ningún heurístico sin evidencia alcanza el territorio estrella
    const heurRus = split(rus).heur;
    const top5 = [...heurRus].sort((a, b) => b - a).slice(0, 5);
    expect(Math.max(...heurRus)).toBeLessThanOrEqual(83);
    expect(top5.every(m => m < 88)).toBe(true);
    // 4. la corrección no aplana la liga: sigue habiendo spread interno real
    //    (titulares 70+ y suplentes/juveniles en el suelo)
    expect(top5[0]).toBeGreaterThanOrEqual(72);
    // 5. en La Liga los titulares heurísticos retro (retirados pre-FIFA como
    //    Overmars) quedan por debajo de las estrellas reales medidas
    const heurEsp = split(esp).heur;
    const anclasEsp = split(esp).anclas;
    expect(Math.max(...heurEsp)).toBeLessThanOrEqual(Math.max(...anclasEsp));
  });

  it('rescata estrellas transliteradas al join FIFA (dob+translit 2026-12-06)', () => {
    // Las romanizaciones cirílicas/eslavas divergentes no comparten tokens
    // exactos ('Andrij Ševčenko' vs 'Andriy Shevchenko') y caían en la
    // heurística pese a tener mediciones FIFA reales. La capa dob+translit
    // de la cascada (dob exacta + dos pares de tokens disjuntos con
    // similitud alta, medición y control negativo en
    // artifacts/analysis/translit_medir2_out.json) las rescata:
    const ita = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/ITA-SA-2000-01.json'), 'utf8'),
    ) as SeasonPack;
    const milan = ita.clubs.find(c => (c.club_name ?? '').includes('Milan'));
    expect(milan).toBeDefined();
    // localizar por fecha de nacimiento: el nombre viene en unicode eslavo
    // y no conviene atarlo a una grafía concreta (es justo lo que varía)
    const sheva = milan?.squad.find(p => p.birth_date?.startsWith('1976-09-29'));
    expect(sheva).toBeDefined();
    // contrato nuclear: ya NO es heurístico — tiene medición real FIFA
    expect(['sofifa', 'sofifa_curva']).toContain(sheva?.pcf.attributes_source);
    // estrella real de la época: rango de estrella, no de inflado heurístico
    // ni de mediocre (estimación multi-medición por curva a los 24 años;
    // medido 84 en la regen de la spec, margen ±4 por revisiones de curva)
    expect(sheva?.pcf.media).toBeGreaterThanOrEqual(80);
    expect(sheva?.pcf.media).toBeLessThanOrEqual(92);
    // el potencial no baja de la media (convención global del pack)
    expect(sheva?.pcf.potencial_max).toBeGreaterThanOrEqual(sheva?.pcf.media ?? 99);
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

  it('pp: ningún superviviente se queda sin posición en las ligas football-data (join 2026-12-07)', () => {
    // Spec ROADMAP 'Calidad del join de posiciones': el cruce de nombres de
    // football-data con los clubes del pack es por temporada objetivo (la
    // ambigüedad entre entidades de épocas distintas desaparece por
    // construcción) con alias multivalor para las identidades que cambian
    // de entidad (Belenenses/B-SAD, Excelsior/Excel Mouscron, OFTAŞ/Hacettepe,
    // formatos antiguos HT/AT de los CSV griegos 2000-2005 incluidos).
    // Invariante duro medible sin depender del join: un club presente en dos
    // packs consecutivos de la misma competición SOBREVIVIÓ en primera, así
    // que la posición de la temporada anterior es un hecho que debe viajar.
    // Medido 2026-12-07: 0 violaciones en las 11 ligas con cobertura.
    const FD_COMPS = ['ESP-LL', 'ENG-PL', 'ITA-SA', 'DEU-BL', 'FRA-L1', 'NLD-ED',
                      'BEL-PL', 'PRT-PL', 'TUR-SL', 'GRC-L1', 'SCO-L1'];
    const dir = resolve(__dirname, '../public/data/seasons');
    const prevLabel = (label: string) => {
      const y0 = Number(label.slice(0, 4));
      return `${y0 - 1}-${String(y0 % 100).padStart(2, '0')}`;
    };
    const violaciones: string[] = [];
    for (const comp of FD_COMPS) {
      const packs = new Map<string, SeasonPack>();
      for (const label of readdirSync(dir).map(f => f.replace('.json', ''))) {
        const stem = label.startsWith(`${comp}-`) ? label : null;
        if (!stem) continue;
        const season = stem.slice(comp.length + 1);
        packs.set(season, JSON.parse(readFileSync(resolve(dir, `${stem}.json`), 'utf8')) as SeasonPack);
      }
      for (const [label, pack] of packs) {
        const prev = packs.get(prevLabel(label));
        if (!prev) continue;
        const prevQids = new Set(prev.clubs.map(c => c.club_qid).filter(Boolean));
        for (const club of pack.clubs) {
          if (club.club_qid && prevQids.has(club.club_qid) && club.pp == null) {
            violaciones.push(`${comp} ${label}: ${club.club_name}`);
          }
        }
      }
    }
    expect(violaciones).toEqual([]);
  });

  it('pp: regresión del parser HT/AT — las temporadas griegas 2000-2005 llevan posiciones', () => {
    // Los CSV de football-data de Grecia anteriores a 2005/06 usan columnas
    // HT/AT en vez de HomeTeam/AwayTeam y el parser leía 0 partidos: media
    // década de la liga griega sin posiciones (Olympiacos sin su pp=1 pese
    // a su racha de campeonatos 1997-2003). La tabla calculada de 2000/01:
    // Olympiacos campeón, Panathinaikos 2º y AEK 3º — así debe arrancar el
    // pack 2001/02.
    const grc = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/GRC-L1-2001-02.json'), 'utf8'),
    ) as SeasonPack;
    const ppOf = (fragment: string) =>
      grc.clubs.find(c => (c.club_name ?? '').includes(fragment))?.pp;
    expect(ppOf('Olympiacos')).toBe(1);
    expect(ppOf('Panathinaikos')).toBe(2);
    expect(ppOf('AEK')).toBe(3);
    // el resto de supervivientes del pack también la llevan (el pack solo
    // cubre 8 de los 16 clubes reales: los huecos de numeración son ruido
    // correcto de cobertura, no del join)
    for (const club of grc.clubs) {
      expect(typeof club.pp).toBe('number');
    }
  });

  it('pp: regresión de alias multivalor por época (B-SAD, Hacettepe, Beveren)', () => {
    // Identidades que cambian de entidad según la era: el nombre de
    // football-data es el mismo pero el club real es otro. Los candidatos
    // del alias se prueban en orden y gana el que existe en el pack —
    // como las dos entidades nunca coexisten en una temporada, el join es
    // correcto en ambas épocas (spec y diseño en export_positions.py).
    const prt = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/PRT-PL-2019-20.json'), 'utf8'),
    ) as SeasonPack;
    // 'Belenenses' de football-data en 2018/19 es la SAD escindida (B-SAD
    // en el pack), no el C.F. Os Belenenses original: pp=9 en 2019/20
    const bsad = prt.clubs.find(c => c.club_name === 'B-SAD');
    expect(bsad).toBeDefined();
    expect(typeof bsad?.pp).toBe('number');
    // Gençlerbirliği OFTAŞ ('Oftasspor' en 2007/08) se renombró Hacettepe:
    // mismo club, la posición viaja al pack 2008/09
    const tur = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/TUR-SL-2008-09.json'), 'utf8'),
    ) as SeasonPack;
    const hacettepe = tur.clubs.find(c => (c.club_name ?? '').includes('Hacettepe'));
    expect(hacettepe).toBeDefined();
    expect(hacettepe?.pp).toBe(11);
    // Waasland-Beveren nunca existe en los packs (su hueco lo ocupa SK
    // Beveren por ruido upstream): en la ficción del pack el slot es de
    // Beveren y la posición es consistente con ella
    const bel = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/BEL-PL-2013-14.json'), 'utf8'),
    ) as SeasonPack;
    const beveren = bel.clubs.find(c => (c.club_name ?? '').includes('Beveren'));
    expect(beveren).toBeDefined();
    expect(beveren?.pp).toBe(13);
  });

  it('equilibrio posicional big5: cero plantillas mono-demarcación y porteros cubiertos (spec CRITICO 2026-12-06)', () => {
    // Cierre del CRITICO 'plantillas sin porteros/medios' (import_enriched v4,
    // 2026-12-07): la posición se resuelve por voto de carrera cuando la fila
    // falta o contradice con fuerza la evidencia, y el completado por carrera
    // integrado trae los jugadores que la tabla wiki se dejó atrás.
    // Invariantes duros (fallos de mecanismo, nunca honestos):
    //   1. ninguna plantilla mono-demarcación en las cinco grandes (el patrón
    //      Norwich 13/14: los 25 jugadores como MED).
    //   2. ninguna demarcación de campo vacía en ningún club big5.
    // Guardas estadísticas medidas post-regen end-to-end (los huecos de
    // cobertura pre-2007 son estructurales y honestos — el portero suplente
    // de Numancia 00/01 o el Regnault del Sedan no existen en OpenFootballBase;
    // no se exige lo imposible pero tampoco se permite empeorar):
    //   3. ≥97% de clubes big5 con al menos 2 porteros (medido ~99%).
    //   4. a lo sumo 1 club big5 sin ningún portero (Sedan 00/01, documentado).
    const BIG5 = ['ENG-PL', 'ESP-LL', 'ITA-SA', 'DEU-BL', 'FRA-L1'];
    const dir = resolve(__dirname, '../public/data/seasons');
    let total = 0;
    let conDosPorteros = 0;
    let sinPortero = 0;
    const mono: string[] = [];
    const lineaVacia: string[] = [];
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      if (!BIG5.some(b => f.startsWith(`${b}-`))) continue;
      const pack = JSON.parse(readFileSync(resolve(dir, f), 'utf8')) as SeasonPack;
      for (const club of pack.clubs) {
        const sq = club.squad ?? [];
        if (!sq.length) continue;
        total++;
        const conteo: Record<string, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
        for (const p of sq) conteo[p.position] = (conteo[p.position] ?? 0) + 1;
        if (conteo.POR >= 2) conDosPorteros++;
        if (conteo.POR === 0) sinPortero++;
        const presentes = ['POR', 'DEF', 'MED', 'DEL'].filter(d => (conteo[d] ?? 0) > 0);
        if (presentes.length <= 1) mono.push(`${f} ${club.club_name}`);
        for (const d of ['DEF', 'MED', 'DEL']) {
          if ((conteo[d] ?? 0) === 0) lineaVacia.push(`${f} ${club.club_name} ${d}=0`);
        }
      }
    }
    expect(total).toBeGreaterThan(2000);
    expect(mono).toEqual([]);
    expect(lineaVacia).toEqual([]);
    expect(conDosPorteros / total).toBeGreaterThan(0.97);
    expect(sinPortero).toBeLessThanOrEqual(1);
  }, 30000);

  it('equilibrio posicional: Norwich 13/14 con Ruddy y Bunn en POR (caso de la spec)', () => {
    // La tabla wiki del Norwich 13/14 salió upstream sin columna de posición
    // reconocible en las 27 filas: el voto de carrera rescata a todos.
    const pack = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/ENG-PL-2013-14.json'), 'utf8'),
    ) as SeasonPack;
    const norwich = pack.clubs.find(c => (c.club_name ?? '').includes('Norwich'));
    expect(norwich).toBeDefined();
    const sq = norwich!.squad;
    const porteros = sq.filter(p => p.position === 'POR').map(p => p.name);
    expect(porteros).toContain('John Ruddy');
    expect(porteros).toContain('Mark Bunn');
    const conteo: Record<string, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    for (const p of sq) conteo[p.position] = (conteo[p.position] ?? 0) + 1;
    expect(conteo.POR).toBeGreaterThanOrEqual(2);
    expect(conteo.DEF).toBeGreaterThanOrEqual(4);
    expect(conteo.MED).toBeGreaterThanOrEqual(4);
    expect(conteo.DEL).toBeGreaterThanOrEqual(2);
  });

  it('equilibrio posicional: Las Palmas 00/01 con portero real verificado (Cicović)', () => {
    // El titular histórico era Nacho González, pero no existe en
    // OpenFootballBase (límite documentado en ROADMAP: no se inventa).
    // Željko Cicović sí está en los datos y es históricamente correcto:
    // fue el suplente real esa temporada (9 partidos, en el club 1997-2004 —
    // verificado contra national-football-teams/transfermarkt/fbref).
    const pack = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/ESP-LL-2000-01.json'), 'utf8'),
    ) as SeasonPack;
    const palmas = pack.clubs.find(c => (c.club_wikipedia_title ?? '').includes('Palmas'));
    expect(palmas).toBeDefined();
    const porteros = palmas!.squad.filter(p => p.position === 'POR');
    expect(porteros.length).toBeGreaterThanOrEqual(1);
    expect(porteros.map(p => p.name)).toContain('Željko Cicović');
  });

  it('etapas en curso: las estrellas que siguen en activo no desaparecen de su club (fix end_year 2026-12-07)', () => {
    // end_year NULL en career significa etapa EN CURSO, no acabada: antes se
    // truncaba a un año y Aspas constaba como retirado en 2016 — el recorte lo
    // eliminaba del Celta aun jugando 27 partidos esa temporada.
    const pack = JSON.parse(
      readFileSync(resolve(__dirname, '../public/data/seasons/ESP-LL-2018-19.json'), 'utf8'),
    ) as SeasonPack;
    const celta = pack.clubs.find(c => (c.club_name ?? '').includes('Celta'));
    expect(celta).toBeDefined();
    const aspas = celta!.squad.find(p => p.name === 'Iago Aspas');
    expect(aspas).toBeDefined();
    expect(aspas?.position).toBe('DEL');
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
