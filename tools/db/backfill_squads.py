#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
OBSOLETO COMO PASO SEPARADO (2026-12-07): su logica vive integrada en
import_enriched.py v4 (completado por carrera + fallback de posicion) — se
perdia cada vez que se regeneraba squads_enriched.json desde cero y dejo
a las cinco grandes con 88 clubes-temporada rotos durante semanas. Se
conserva como herramienta de reparacion puntual in situ; NO hace falta
invocarlo en la cadena de regeneracion.

Backfill de plantillas: fusiona los jugadores que la tabla de Wikipedia se
dejo atras usando las trayectorias `career` (511K etapas jugador-club).

Origen del agujero (diagnosticado 2026-12-06): la tabla cruda `squad` de
Wikipedia viene incompleta para muchas plantillas — Las Palmas 00/01 traia 12
jugadores y CERO porteros; Norwich 13/14 solo reconstruia medios. La pagina
wiki simplemente no lista la plantilla entera en esos casos. Pero la tabla
career sabe que John Ruddy jugo 235 partidos con el Norwich 2010-2017: el
jugador existe, hay que traerlo.

Algoritmo:
  1. Indice de posicion por qid: voto mayoritario entre las tablas que la
     llevan (squad de cualquier temporada, tournament_squad, selection_callup,
     work_loan_out). GK/DF/MF/FW -> POR/DEF/MED/DEL.
  2. Para cada competition|season del enriquecido: plantilla teorica = todos
     los jugadores cuya etapa en ese club solapa el ano de la temporada
     (start_year <= y0 y end_year >= y1, admite end_year abierto).
     El club se casa por club_qid cuando el club enriquecido lo trae; si no,
     por nombre normalizado.
  3. Fusion: los jugadores de career que NO estan ya en la plantilla (por qid)
     se anaden con su posicion votada, ordenados por apps de la etapa.
     Solo se anaden si la plantilla queda coja sin ellos: siempre que falte
     POR/DEF/MED/DEL o la plantilla no llegue a 18 — y en todo caso se anaden
     los que faltan para completar 2 porteros.
  4. Jugadores sin posicion conocida se descartan salvo que sean porteros
     necesarios — mejor un hueco honesto que un dato inventado.

Marcado: los anadidos llevan `backfilled: true` para trazabilidad.
Entrada/salida: tools/db/squads_enriched.json (in situ, idempotente).
"""
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
OFB = HERE.parent.parent / 'artifacts' / 'openfootballbase'
ENRICHED = HERE / 'squads_enriched.json'

POS_MAP = {'GK': 'POR', 'DF': 'DEF', 'MF': 'MED', 'FW': 'DEL'}
MIN_SQUAD = 18
TARGET_GK = 2


def parquet(table):
    files = sorted((OFB / table).glob('*.parquet'))
    return files[0].as_posix() if files else None


def norm(s):
    s = unicodedata.normalize('NFKD', s or '')
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', '', s.lower())


def build_position_index(con):
    votes = defaultdict(Counter)
    queries = []
    if parquet('squad'):
        queries.append(f"SELECT player_qid, position FROM read_parquet('{parquet('squad')}') WHERE player_qid IS NOT NULL AND position IS NOT NULL")
    if parquet('tournament_squad'):
        queries.append(f"SELECT player_qid, position FROM read_parquet('{parquet('tournament_squad')}') WHERE player_qid IS NOT NULL AND position IS NOT NULL")
    if parquet('work_loan_out'):
        queries.append(f"SELECT player_qid, position_code AS position FROM read_parquet('{parquet('work_loan_out')}') WHERE player_qid IS NOT NULL AND position_code IS NOT NULL")
    for q in queries:
        try:
            for qid, pos in con.execute(q).fetchall():
                p = str(pos).strip().upper()[:2]
                if p in POS_MAP:
                    votes[qid][POS_MAP[p]] += 1
        except Exception as e:
            print(f'  [aviso] indice posiciones: {e}')
    return {qid: c.most_common(1)[0][0] for qid, c in votes.items() if c}


def build_career_index(con):
    """club_qid/nombre -> lista de etapas (jugador, anos, apps)."""
    f = parquet('career')
    rows = con.execute(f"""
      SELECT player_qid, player, start_year, end_year, apps, goals, club_name, club_qid
      FROM read_parquet('{f}')
      WHERE start_year IS NOT NULL
    """).fetchall()
    by_qid = defaultdict(list)
    by_name = defaultdict(list)
    for qid, player, y0, y1, apps, goals, club, cqid in rows:
        ent = dict(qid=qid, player=player, y0=y0 or 0, y1=y1 or 0,
                   apps=apps or 0, goals=goals or 0)
        if cqid:
            by_qid[cqid].append(ent)
        by_name[norm(club)].append(ent)
    return by_qid, by_name


def season_years(key):
    m = re.search(r'(\d{4})-(\d{2})\|?$', key) or re.search(r'(\d{4})-(\d{2})', key)
    if not m:
        return None, None
    y0 = int(m.group(1))
    return y0, y0 + 1


def overlap(ent, y0, y1):
    end = ent['y1'] if ent['y1'] else 9999
    return ent['y0'] <= y1 - 1 and end >= y0 + 1 or (ent['y0'] <= y0 and end >= y1)


def main():
    print('[backfill] cargando enriquecido...')
    data = json.loads(ENRICHED.read_text(encoding='utf-8'))
    seasons = data.get('seasons', {})
    con = duckdb.connect()
    print('[backfill] indice de posiciones...')
    posidx = build_position_index(con)
    # Voto interno primero: el mismo qid bien etiquetado en OTRAS temporadas
    # del propio enriquecido (cubre exactamente a los afectados: el Norwich
    # 13/14 salio con None pero el 12/13 y 14/15 traen posiciones buenas).
    internal = defaultdict(Counter)
    for blob in seasons.values():
        for club in blob.get('clubs', []):
            for pl in club.get('squad', []):
                if pl.get('position') in ('POR', 'DEF', 'MED', 'DEL') and pl.get('qid'):
                    internal[pl['qid']][pl['position']] += 1
    merged = dict(posidx)
    for qid, c in internal.items():
        if c:
            merged[qid] = c.most_common(1)[0][0]
    posidx = merged
    print(f'  posiciones conocidas: {len(posidx)} jugadores (voto interno + externo)')
    print('[backfill] indice de trayectorias...')
    by_qid, by_name = build_career_index(con)

    added_total = 0
    clubs_fixed = 0
    gk_fixed = 0
    tagged_total = [0]
    for key, blob in seasons.items():
        y0, y1 = season_years(key)
        if not y0:
            continue
        for club in blob.get('clubs', []):
            squad = club.get('squad', [])
            have_qids = {p.get('qid') for p in squad}
            # Rellena la posicion de los jugadores ya presentes si falta:
            # la extraccion dejo a miles con position None (Norwich 13/14:
            # los 25 de la plantilla). Sin esto no hay extremos ni nada.
            tagged = 0
            for pl in squad:
                if not pl.get('position') and pl.get('qid') in posidx:
                    pl['position'] = posidx[pl['qid']]
                    tagged += 1
            if tagged:
                club['squad_positions_backfilled'] = True
                tagged_total[0] += tagged
            dem = Counter(p.get('position') for p in squad)
            need = (dem.get('POR', 0) < TARGET_GK or dem.get('DEF', 0) < 4
                    or dem.get('MED', 0) < 3 or dem.get('DEL', 0) < 2
                    or len(squad) < MIN_SQUAD)
            if not need:
                continue
            cqid = club.get('club_qid')
            cands = by_qid.get(cqid, []) if cqid else []
            if not cands:
                cands = by_name.get(norm(club.get('club_name', '')), [])
            added = []
            for ent in cands:
                if ent['qid'] in have_qids or not overlap(ent, y0, y1):
                    continue
                pos = posidx.get(ent['qid'])
                if not pos:
                    continue
                added.append(dict(
                    qid=ent['qid'], name=ent['player'], position=pos,
                    backfilled=True, career_apps=ent['apps'],
                ))
                have_qids.add(ent['qid'])
            if not added:
                continue
            # prioriza lo que falta: porteros primero, luego por apps de etapa
            added.sort(key=lambda a: (a['position'] != 'POR', -(a['career_apps'] or 0)))
            had_gk = dem.get('POR', 0)
            keep = []
            gks = had_gk
            count = len(squad)
            for a in added:
                if a['position'] == 'POR' and gks >= TARGET_GK and count >= MIN_SQUAD:
                    continue
                keep.append(a)
                count += 1
                if a['position'] == 'POR':
                    gks += 1
                if count >= MIN_SQUAD + 4 and gks >= TARGET_GK:
                    break
            if keep:
                squad.extend(keep)
                club['squad'] = squad
                added_total += len(keep)
                clubs_fixed += 1
                if had_gk == 0 and any(k['position'] == 'POR' for k in keep):
                    gk_fixed += 1
    print(f'[backfill] posiciones rellenadas en jugadores presentes: {tagged_total[0]}')
    print(f'[backfill] clubes complementados: {clubs_fixed} | jugadores traidos: {added_total} | clubes que ganaron portero: {gk_fixed}')
    ENRICHED.write_text(json.dumps(data, ensure_ascii=False), encoding='utf-8')
    print('[backfill] squads_enriched.json actualizado')


if __name__ == '__main__':
    main()
