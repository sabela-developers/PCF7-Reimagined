#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Importador enriquecido v3 de OpenFootballBase.

Mejoras sobre import_openfootballbase.py:
  1. Reconstruye las plantillas de clubes SIN tabla de temporada en Wikipedia
     a partir de la tabla `career` (trayectorias jugador-club, 511K filas):
     un jugador cuya etapa cubre el ano de la temporada pertenece a esa
     plantilla. Asi ligas como Brasil/Argentina pasan de 6-11 clubes a la
     mayoria de sus participantes reales (tabla competition_club).
  2. Adjunta a cada club estadio, aforo, ciudad y colores reales (tabla club).
  3. Adjunta a cada jugador las stats de su etapa (apps/goals por ano) para
     la calibracion de medias en generate_attributes.

v3 (2026-12-06, spec "calidad de plantillas" del ROADMAP):
  4. CAP DE PLANTILLA en las tablas template de Wikipedia: esas tablas tragan
     a cualquiera con una sola aparicion (el Madrid 00/01 salia con 34 en vez
     de ~24). Se recorta con la tabla `stat_club` (apps/goals POR TEMPORADA
     y club, 950K filas) y la trayectoria `career`:
       - fuera los de 0-2 apariciones reales probadas, salvo veteranos con
         etapa larga en el club (Illgner 00/01: 0 minutos pero 91 partidos
         de liga en el Madrid; se queda como tercer portero en retirada);
       - fuera los juveniles sin etapa de primer equipo que solape la
         temporada (los Tote/Sestelo/Corrales: su ficha era del filial);
       - techo duro de TRIM_CAP jugadores por minutos reales estimados.
     Nunca se recorta por debajo de TRIM_FLOOR y nunca se deja al club con
     menos de 2 porteros si los tenia. Si NADIE en la plantilla tiene
     evidencia (liga pobre en datos), no se recorta nada.
  5. JOIN DE STATS ROBUSTO: la etapa se busca por player_qid (indice directo)
     y el club solo desempata, en vez de depender del titulo de club canonico;
     asi tambien se cubren traspasos de invierno y cesiones.
  6. career_stats usa la MEJOR evidencia disponible: los partidos de liga de
     ESA temporada (stat_club) cuando existen; si no, la media de la etapa
     que solapa; si no, el pico de carrera. Misma unidad en los tres casos
     (partidos por temporada), que es lo que espera stats_bonus aguas abajo.
  7. Dedupe de la plantilla por qid (la tabla template a veces repite filas).

v4 (2026-12-07, spec "CRITICO datos: plantillas sin porteros/medios"):
  8. FALLBACK DE POSICION por jugador: hay tablas de Wikipedia enteras sin
     columna de posicion reconocible (Norwich 13/14: las 27 filas upstream
     con position NULL) y el jugador quedaba sin demarcacion -> el default
     aguas abajo lo convertia en MED y el club salia sin porteros. La
     posicion se resuelve ahora por voto mayoritario del propio jugador en
     TODAS las tablas con posicion (squad de cualquier temporada,
     tournament_squad, selection_callup, work_loan_out), exactamente la
     posicion canonica que pedia la spec.
  9. COMPLETADO POR CARRERA integrado (el antiguo backfill_squads.py in
     situ, que se perdia cada vez que se regeneraba este fichero — el
     backfill de 2026-12-06 no sobrevivio a la regen de esa misma noche):
     tras el recorte, si la plantilla queda coja (POR<2, DEF<4, MED<3,
     DEL<2 o menos de MIN_SQUAD jugadores) se traen los jugadores cuya
     etapa en el club solapa la temporada (tabla career) y no estan ya,
     con su posicion votada. Nunca se resucitan descartados del recorte
     (salvo porteros mientras falten para TARGET_GK: el suplente real con
     0 minutos sigue siendo portero real). Los traidos llevan la marca
     `backfilled: true` para trazabilidad. Jugadores sin posicion conocida
     no se traen: mejor un hueco honesto que un dato inventado.

Salida: tools/db/squads_enriched.json
"""

import json
import re
from collections import Counter, defaultdict
from pathlib import Path

import duckdb

HERE = Path(__file__).resolve().parent
DATA = HERE.parent.parent / "artifacts" / "openfootballbase"
OUT = HERE / "squads_enriched.json"

POS_MAP = {"GK": "POR", "DF": "DEF", "MF": "MED", "FW": "DEL"}
MIN_RECON_PLAYERS = 11   # club reconstruido minimo viable
MAX_SQUAD = 26           # techo de plantilla reconstruida
TRIM_CAP = 26            # techo de plantilla template tras el recorte
TRIM_FLOOR = 18          # nunca recortar por debajo de esto
VETERAN_STINT_APPS = 25  # apps en la etapa del club que acreditan veterano
DROP_SEASON_APPS = 2     # 0-2 apariciones reales probadas -> fuera
DROP_STINT_APY = 3.0     # media de la etapa solapada por debajo -> relleno
MIN_SQUAD = 18           # suelo de plantilla para el completado por carrera
TARGET_GK = 2            # porteros minimos que debe tener el club
HORIZON_OPEN_STINT = 2027  # fin de la ultima temporada del juego: techo de las etapas en curso

# Parches de datos curados que se fusionan con la extraccion upstream.
# squads_ita_gap.json: Serie A 2000/01 y 2001/02 (spec 'Gap datos' ROADMAP),
# producido por import_ita_gap.py — scrape cacheado de las paginas de
# temporada por club en enwiki + filas ITA-L1 upstream reetiquetadas.
GAP_FILE = HERE / "squads_ita_gap.json"


def norm_season(season: str) -> str:
    return season.replace("/", "-")


def season_years(label: str):
    """'2010-11' -> (2010, 2011); '2018' -> (2018, 2018)."""
    parts = label.split("-")
    y0 = int(parts[0])
    if len(parts) == 2:
        return y0, y0 + 1
    return y0, y0


def norm_text(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def main() -> None:
    con = duckdb.connect()
    g = lambda t: (DATA / t / "*.parquet").as_posix()

    print("[enrich] cargando tablas...")
    squads = con.execute(f"""
        SELECT s.season, s.competition, s.club, s.player, s.player_qid,
               s.shirt_number, s.position, s.nationality
        FROM read_parquet('{g('squad')}', union_by_name=true) s
        JOIN read_parquet('{g('competition')}') comp ON comp.code = s.competition
        WHERE comp.level = 1
    """).fetchall()

    # Indice de posiciones por jugador con voto en TODAS las tablas que la
    # llevan (mismo vocabulario GK/DF/MF/FW en las cuatro): asi un jugador
    # cuya unica temporada con tabla rota quedo en NULL se rescata por sus
    # otras temporadas, convocatorias o cesiones.
    positions = con.execute(f"""
        SELECT player_qid, position, COUNT(*) AS n
        FROM (
            SELECT player_qid, position FROM read_parquet('{g('squad')}', union_by_name=true)
            UNION ALL
            SELECT player_qid, position FROM read_parquet('{g('tournament_squad')}', union_by_name=true)
            UNION ALL
            SELECT player_qid, position FROM read_parquet('{g('selection_callup')}', union_by_name=true)
            UNION ALL
            SELECT player_qid, position_code AS position FROM read_parquet('{g('work_loan_out')}', union_by_name=true)
        )
        WHERE position IS NOT NULL AND player_qid IS NOT NULL
        GROUP BY player_qid, position
    """).fetchall()

    careers = con.execute(f"""
        SELECT player_qid, player, club_name, club_qid, start_year, end_year, apps, goals, loan
        FROM read_parquet('{g('career')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND start_year IS NOT NULL
    """).fetchall()

    participants = con.execute(f"""
        SELECT season, competition, club FROM read_parquet('{g('competition_club')}', union_by_name=true)
    """).fetchall()

    clubs_meta = con.execute(f"""
        SELECT wikipedia_title, name_en, stadium, stadium_capacity, colors_hex, city, wikidata_qid
        FROM read_parquet('{g('club')}', union_by_name=true)
    """).fetchall()

    births = con.execute(f"""
        SELECT player_qid, birth_date FROM read_parquet('{g('birth')}', union_by_name=true)
    """).fetchall()

    comp_rows = con.execute(f"""
        SELECT code, name_en, country_code FROM read_parquet('{g('competition')}')
        WHERE level = 1
    """).fetchall()

    stat_rows = con.execute(f"""
        SELECT player_qid, club, club_link, club_qid, season, competition_group, apps, goals
        FROM read_parquet('{g('stat_club')}', union_by_name=true)
        WHERE player_qid IS NOT NULL AND season IS NOT NULL
    """).fetchall()

    print("[enrich] indexando...")
    pos_by_qid = defaultdict(Counter)
    for qid, pos, n in positions:
        pos_by_qid[qid][pos] += n

    def canon_pos(pos_raw, qid):
        """Posicion gruesa del jugador: la de su fila si es reconocible; si
        no, el voto mayoritario de su carrera en las tablas con posicion.

        Hay tablas de temporada con ruido de extraccion: delanteros puros
        etiquetados MF (Klasnic FW 12 vs MF 1 en el Nantes 08/09, Djordjevic
        FW 14 vs MF 2). Cuando el voto mayoritario del propio jugador
        contradice la fila con fuerza (>=3 votos y al menos el doble que la
        posicion de la fila), manda el voto: es la evidencia consensuada de
        toda su carrera frente a una fila aislada."""
        p = POS_MAP.get(pos_raw or "", None)
        hist = pos_by_qid.get(qid) if qid else None
        if not hist:
            return p
        best = POS_MAP.get(hist.most_common(1)[0][0], None)
        if p is None:
            return best
        best_n = hist.most_common(1)[0][1]
        row_n = hist.get(pos_raw, 0)
        if best and best != p and best_n >= 3 and best_n >= 2 * max(row_n, 1):
            return best
        return p

    birth_by_qid = {q: str(b)[:10] if b else None for q, b in births}
    club_by_title = {t: {"name_en": n, "stadium": st, "capacity": cap, "colors": col, "city": ci, "qid": q}
                     for t, n, st, cap, col, ci, q in clubs_meta}
    comp_info = {c: {"name": n, "country": cc} for c, n, cc in comp_rows}

    # Trayectoria indexada por jugador (join robusto: el club solo desempata)
    # y por club (para reconstruir plantillas ausentes sin barrer todo).
    career_by_qid = defaultdict(list)
    career_by_clubqid = defaultdict(list)
    career_peak = {}
    for qid, player, club_name, club_qid, sy, ey, apps, goals, loan in careers:
        # end_year NULL = etapa EN CURSO (el infobox de Wikipedia lista
        # '2015–' sin cierre). Antes se truncaba a un ano (ey = sy+1) y el
        # jugador constaba como retirado al siguiente: Iago Aspas (Celta
        # 2015–hoy) desaparecia de las plantillas desde la 16/17 porque ni
        # el solape ni el recorte encontraban etapa viva. Se extiende al
        # horizonte de datos (fin de la ultima temporada del juego).
        end = ey if ey is not None else HORIZON_OPEN_STINT
        span = max(1, end - sy + 1)
        apy = (apps or 0) / span if apps else 0
        gpy = (goals or 0) / span if goals else 0
        cur = career_peak.get(qid)
        if cur is None or apy > cur["_apy"]:
            career_peak[qid] = {"_apy": apy,
                                "apps_per_year": round(apy, 1) if apps else None,
                                "goals_per_year": round(gpy, 1) if goals else None}
        stint_row = {"qid": qid, "player": player, "club_name": club_name, "club_qid": club_qid,
                     "sy": sy, "ey": end, "apps": apps, "goals": goals,
                     "loan": bool(loan)}
        career_by_qid[qid].append(stint_row)
        if club_qid:
            career_by_clubqid[club_qid].append(stint_row)

    # Stats por temporada: (qid, ano de inicio) -> filas. El ano se extrae del
    # inicio de la etiqueta ('2000–01' y '2000' -> 2000); dentro del mismo ano
    # y grupo se conserva el MAXIMO por club para no duplicar ruido de formato.
    stat_by_qid_year = defaultdict(dict)  # (qid,year)[(club_key,group)] = row
    for qid, club, club_link, club_qid, season, cgroup, apps, goals in stat_rows:
        m = re.match(r"(\d{4})", season or "")
        if not m:
            continue
        year = int(m.group(1))
        key = (qid, year)
        ckey = (club_qid or norm_text(club_link or club), cgroup or "?")
        slot = stat_by_qid_year[key]
        row = {"club": club, "club_link": club_link, "club_qid": club_qid,
               "group": cgroup or "", "apps": apps or 0, "goals": goals or 0}
        if ckey not in slot or row["apps"] > slot[ckey]["apps"]:
            slot[ckey] = row

    def season_rows(qid, y0):
        return list(stat_by_qid_year.get((qid, y0), {}).values())

    def stints_of(qid):
        return career_by_qid.get(qid, [])

    def overlapping_stints(qid, y0, y1):
        return [st for st in stints_of(qid) if st["sy"] <= y1 and st["ey"] >= y0]

    def stint_calc(st):
        span = max(1, st["ey"] - st["sy"] + 1)
        return {
            "apps_per_year": round((st["apps"] or 0) / span, 1) if st["apps"] else None,
            "goals_per_year": round((st["goals"] or 0) / span, 1) if st["goals"] else None,
        }

    def evidence(qid, club_qid, club_title, y0, y1):
        """Mejor evidencia de minutos del jugador en el club ESA temporada.

        Devuelve filas de stat_club en el club, etapa solapada en el club,
        etapas solapadas en cualquier club y el calculo de stats final."""
        rows = season_rows(qid, y0) if qid else []
        at_club = []
        if rows:
            if club_qid:
                at_club = [r for r in rows if r["club_qid"] == club_qid]
            if not at_club:
                want = {norm_text(club_title)}
                meta = club_by_title.get(club_title) or {}
                if meta.get("name_en"):
                    want.add(norm_text(meta["name_en"]))
                at_club = [r for r in rows
                           if norm_text(r["club_link"]) in want or norm_text(r["club"]) in want]
        league = [r for r in at_club if r["group"] == "League"]
        total = sum(r["apps"] for r in at_club) if at_club else None
        league_apps = sum(r["apps"] for r in league) if league else None
        league_goals = sum(r["goals"] for r in league) if league else None

        overlaps = overlapping_stints(qid, y0, y1) if qid else []
        at_club_stints = [st for st in overlaps if club_qid and st["club_qid"] == club_qid]
        if not at_club_stints and overlaps:
            want = norm_text(club_title)
            at_club_stints = [st for st in overlaps if norm_text(st["club_name"]) and
                              (norm_text(st["club_name"]) in want or want in norm_text(st["club_name"]))]
        stint = at_club_stints[0] if at_club_stints else None
        stint_apy = None
        if stint:
            calc = stint_calc(stint)
            stint_apy = calc["apps_per_year"]

        veteran = bool(stint and (stint.get("apps") or 0) >= VETERAN_STINT_APPS)
        if not veteran and stint_apy is not None and stint_apy >= 4:
            veteran = True

        # Stats finales: liga real de la temporada > etapa en el club >
        # cualquier etapa solapada (traspaso/cesion) > pico de carrera.
        stats = None
        if league_apps is not None:
            stats = {"apps_per_year": float(league_apps),
                     "goals_per_year": float(league_goals or 0) if league else None}
        elif stint:
            stats = stint_calc(stint)
        elif overlaps:
            stats = stint_calc(max(overlaps, key=lambda st: st.get("apps") or 0))
        else:
            peak = career_peak.get(qid)
            if peak:
                stats = {"apps_per_year": peak["apps_per_year"],
                         "goals_per_year": peak["goals_per_year"]}

        signal = float(total) if total is not None else (stint_apy or 0.0)
        return {
            "season_total": total,
            "league_apps": league_apps,
            "stint_overlap_club": stint is not None,
            "stint_apy": stint_apy,
            "veteran": veteran,
            "stats": stats,
            "signal": signal,
        }

    def trim_squad(squad, club_qid, club_title, y0, y1):
        """Recorta la plantilla template a jugadores de rotacion real.

        Devuelve (plantilla recortada, n_descartados). Reglas:
          - evidencia de temporada en el club con 0-2 apps y sin galones -> fuera;
          - sin filas en el club y sin etapa de primer equipo solapada -> fuera
            (juveniles del filial, cedidos fuera, errores de la tabla);
          - etapa solapada con media < DROP_STINT_APY y sin galones -> fuera;
          - techo TRIM_CAP por senal de minutos.
        Protecciones: suelo TRIM_FLOOR, al menos 2 porteros si los habia, y
        si nadie tiene evidencia no se toca nada (liga pobre en datos)."""
        evs = [evidence(p.get("qid"), club_qid, club_title, y0, y1) for p in squad]
        if not any(ev["season_total"] is not None or ev["stint_overlap_club"] for ev in evs):
            return squad, 0, evs

        drops = []
        for i, ev in enumerate(evs):
            drop = False
            if ev["season_total"] is not None:
                if ev["season_total"] <= DROP_SEASON_APPS and not ev["veteran"]:
                    drop = True
            elif not ev["stint_overlap_club"]:
                drop = True
            elif ev["stint_apy"] is not None and ev["stint_apy"] < DROP_STINT_APY and not ev["veteran"]:
                drop = True
            if drop:
                drops.append((ev["signal"], i))

        keep = list(range(len(squad)))
        for _s, i in sorted(drops):
            if len(keep) - 1 < TRIM_FLOOR:
                break
            keep.remove(i)

        # Techo duro por senal de minutos (empate: dorsal bajo primero).
        if len(keep) > TRIM_CAP:
            ranked = sorted(keep, key=lambda i: (-evs[i]["signal"], squad[i].get("shirt") or 99))
            keep = sorted(ranked[:TRIM_CAP])

        # Proteccion de porteros: nunca menos de 2 si los habia.
        gks_kept = [i for i in keep if squad[i].get("position") == "POR"]
        gks_all = [i for i in range(len(squad)) if squad[i].get("position") == "POR"]
        if len(gks_kept) < 2 and len(gks_all) >= 2:
            missing = [i for i in gks_all if i not in keep]
            missing.sort(key=lambda i: -evs[i]["signal"])
            for gi in missing[: 2 - len(gks_kept)]:
                non_gk = [i for i in keep if squad[i].get("position") != "POR"]
                if non_gk:
                    worst = min(non_gk, key=lambda i: evs[i]["signal"])
                    keep.remove(worst)
                keep.append(gi)

        order = sorted(keep)
        return [squad[i] for i in order], len(squad) - len(keep), [evs[i] for i in order]

    seasons = {}
    for season, comp, club, player, qid, shirt, pos, nat in squads:
        key = f"{comp}|{norm_season(season)}"
        entry = seasons.setdefault(key, {"clubs": {}})
        centry = entry["clubs"].setdefault(club, {"squad": []})
        centry["squad"].append({
            "name": player, "qid": qid or None, "shirt": shirt,
            "position": canon_pos(pos, qid),
            "nationality": nat or None,
            "birth_date": birth_by_qid.get(qid),
            "career_stats": None,
        })

    part_by_season = defaultdict(list)
    for season, comp, club in participants:
        part_by_season[f"{comp}|{norm_season(season)}"].append(club)

    # Fusion del parche curado (Serie A 2000/01-2001/02): squads scrapeadas
    # de enwiki o reetiquetadas del upstream, y participantes reales para
    # que la reconstruccion por career cubra los clubes sin pagina.
    if GAP_FILE.exists():
        try:
            gap = json.loads(GAP_FILE.read_text(encoding="utf-8"))
        except Exception:
            gap = None
        if gap:
            for label, sdata in (gap.get("seasons") or {}).items():
                comp = "ITA-SA"
                key = f"{comp}|{label}"
                entry = seasons.setdefault(key, {"clubs": {}})
                n_inj = 0
                for club_title, squad in (sdata.get("squads") or {}).items():
                    centry = entry["clubs"].setdefault(club_title, {"squad": []})
                    if centry["squad"]:
                        continue  # el upstream real manda si ya existe
                    for p in squad:
                        centry["squad"].append({
                            "name": p.get("name"), "qid": p.get("qid") or None,
                            "shirt": p.get("shirt"),
                            "position": canon_pos(p.get("position"), p.get("qid")),
                            "nationality": p.get("nationality") or None,
                            "birth_date": birth_by_qid.get(p.get("qid")),
                            "career_stats": None,
                        })
                        n_inj += 1
                for club_title in (sdata.get("participants") or []):
                    if club_title not in part_by_season[key]:
                        part_by_season[key].append(club_title)
                print(f"[enrich] gap {key}: {len(sdata.get('squads') or {})} clubes, "
                      f"{n_inj} jugadores inyectados, "
                      f"{len(sdata.get('participants') or [])} participantes")
    else:
        print("[enrich] sin squads_ita_gap.json — Serie A 2000/01-2001/02 ausentes")

    print("[enrich] reconstruyendo clubes ausentes, recortando y anexando stats...")
    n_recon_clubs = 0
    n_stats = 0
    n_trimmed = 0
    n_bf_clubs = 0
    n_bf_added = 0
    n_bf_gk = 0
    out_seasons = {}
    for key, entry in seasons.items():
        comp, label = key.split("|", 1)
        y0, y1 = season_years(label)
        info = comp_info.get(comp, {})
        out_clubs = {}
        real_titles = set(entry["clubs"].keys())

        for club_title, centry in entry["clubs"].items():
            meta = club_by_title.get(club_title, {})
            club_qid = meta.get("qid")
            # Dedupe por qid (o por nombre si no hay qid): la tabla template
            # a veces repite al mismo jugador.
            seen_dedupe = set()
            deduped = []
            for p in centry["squad"]:
                dkey = p.get("qid") or ("name:" + (p.get("name") or ""))
                if dkey in seen_dedupe:
                    continue
                seen_dedupe.add(dkey)
                deduped.append(p)
            centry["squad"] = deduped

            trimmed, n_out, evs = trim_squad(deduped, club_qid, club_title, y0, y1)
            n_trimmed += n_out
            final_squad = []
            for p, ev in zip(trimmed, evs):
                if p["qid"] and ev["stats"]:
                    p["career_stats"] = ev["stats"]
                    n_stats += 1
                final_squad.append(p)

            # Completado por carrera (v4): si la plantilla queda coja se
            # traen los jugadores cuya etapa en el club cubre la temporada
            # completa (sy <= y0 y ey >= y1; conservador: sin fichajes de
            # invierno). Nunca se resucitan descartados del recorte salvo
            # porteros mientras falten para TARGET_GK, y nadie sin posicion
            # conocida entra: mejor hueco honesto que dato inventado.
            dem = Counter(p.get("position") for p in final_squad)
            need = (dem.get("POR", 0) < TARGET_GK or dem.get("DEF", 0) < 4
                    or dem.get("MED", 0) < 3 or dem.get("DEL", 0) < 2
                    or len(final_squad) < MIN_SQUAD)
            if need and club_qid:
                have = {p.get("qid") for p in final_squad}
                dropped = {p.get("qid") for p in deduped if p.get("qid")} - have
                cands = []
                for st in career_by_clubqid.get(club_qid, []):
                    q = st["qid"]
                    if not q or q in have:
                        continue
                    if not (st["sy"] <= y0 and st["ey"] >= y1):
                        continue
                    pos = canon_pos(None, q)
                    if not pos:
                        continue
                    cands.append({"qid": q, "name": st["player"], "position": pos,
                                  "apps": st.get("apps") or 0, "dropped": q in dropped})
                cands.sort(key=lambda c: (c["position"] != "POR", -c["apps"]))
                count = len(final_squad)
                gks = dem.get("POR", 0)
                added_here = 0
                for c in cands:
                    if count >= MIN_SQUAD + 4 and gks >= TARGET_GK:
                        break
                    if c["position"] == "POR" and gks >= TARGET_GK and count >= MIN_SQUAD:
                        continue
                    if c["dropped"] and not (c["position"] == "POR" and gks < TARGET_GK):
                        continue
                    ev = evidence(c["qid"], club_qid, club_title, y0, y1)
                    final_squad.append({
                        "name": c["name"], "qid": c["qid"], "shirt": None,
                        "position": c["position"], "nationality": None,
                        "birth_date": birth_by_qid.get(c["qid"]),
                        "career_stats": ev["stats"], "backfilled": True,
                    })
                    if ev["stats"]:
                        n_stats += 1
                    count += 1
                    added_here += 1
                    n_bf_added += 1
                    if c["position"] == "POR":
                        gks += 1
                        if dem.get("POR", 0) == 0 and gks == 1:
                            n_bf_gk += 1
                if added_here:
                    n_bf_clubs += 1
            centry["squad"] = final_squad
            centry["club_name"] = meta.get("name_en") or club_title
            centry["club_qid"] = club_qid
            centry["club_wikipedia_title"] = club_title
            centry["stadium"] = meta.get("stadium")
            centry["stadium_capacity"] = meta.get("capacity")
            centry["colors_hex"] = meta.get("colors")
            centry["city"] = meta.get("city")
            out_clubs[club_title] = centry

        for club_title in part_by_season.get(key, []):
            if club_title in real_titles:
                continue
            meta = club_by_title.get(club_title, {})
            club_qid = meta.get("qid")
            cands = []
            for st in career_by_clubqid.get(club_qid or "", []):
                # Solape laxo deliberado en la RECONSTRUCCION: end_year es el
                # ano en que termino la ultima temporada del jugador, asi que
                # esto admite ±1 temporada en los bordes de etapa (ruido real:
                # Juanfran aparece en el Osasuna 11/12 habiendose ido en 2011).
                # Se acepta porque la alternativa es peor: en ligas menores el
                # career solo cubre unos pocos jugadores por epoca y el solape
                # estricto dejo 622 liga-temporadas bajo el minimo de clubes
                # (medido 2026-12-07) — la reconstruccion es inherente aproximada
                # y va marcada `reconstructed: true` para su consumo honesto.
                # En cambio el COMPLETADO de plantillas reales (arriba) si usa
                # solape estricto: sobre evidencia real no se acepta ruido.
                if st["sy"] <= y1 and st["ey"] >= y0:
                    span = max(1, st["ey"] - st["sy"] + 1)
                    cands.append({
                        "qid": st["qid"], "name": st["player"],
                        "apps": (st["apps"] or 0) / span,
                        "goals": (st["goals"] or 0) / span,
                        "loan": st["loan"],
                        # nucleo de epoca: solape estricto — el jugador estaba
                        # en el club durante la temporada entera. Entra primero;
                        # los bordes laxos solo rellenan lo que falta.
                        "core": bool(st["sy"] <= y0 and st["ey"] >= y1),
                    })
            seen = {}
            for c in cands:
                if c["qid"] not in seen or c["apps"] > seen[c["qid"]]["apps"]:
                    seen[c["qid"]] = c
            if len(seen) < MIN_RECON_PLAYERS:
                continue
            ordered = sorted(seen.values(), key=lambda c: (not c["core"], c["loan"], -c["apps"]))
            # Proteccion de porteros en el cap: los suplentes reales tienen
            # pocos partidos por ano y el techo de MAX_SQUAD se los comia
            # (Osasuna 11/12 salia con un solo portero teniendo tres en
            # career). Los dos primeros entran siempre; el resto compite por
            # apps como cualquier jugador de campo.
            gks = [c for c in ordered if canon_pos(None, c["qid"]) == "POR"]
            nongk = [c for c in ordered if canon_pos(None, c["qid"]) != "POR"]
            base = gks[:TARGET_GK]
            resto = gks[TARGET_GK:] + nongk
            resto.sort(key=lambda c: (not c["core"], c["loan"], -c["apps"]))
            cands = (base + resto)[:MAX_SQUAD]
            squad = []
            n = len(cands)
            order = sorted(cands, key=lambda c: -c["apps"])
            comp_plan = (["POR"] * 2 + ["DEF"] * round(n * .34)
                         + ["MED"] * round(n * .36) + ["DEL"] * round(n * .24))
            di = 0
            for i, c in enumerate(order):
                position = canon_pos(None, c["qid"])
                if not position:
                    position = comp_plan[min(di, len(comp_plan) - 1)]
                    di += 1
                ev = evidence(c["qid"], club_qid, club_title, y0, y1)
                squad.append({
                    "name": c["name"], "qid": c["qid"], "shirt": i + 1,
                    "position": position, "nationality": None,
                    "birth_date": birth_by_qid.get(c["qid"]),
                    "career_stats": ev["stats"],
                })
                if ev["stats"]:
                    n_stats += 1
            out_clubs[club_title] = {
                "club_name": meta.get("name_en") or club_title,
                "club_qid": club_qid,
                "club_wikipedia_title": club_title,
                "stadium": meta.get("stadium"),
                "stadium_capacity": meta.get("capacity"),
                "colors_hex": meta.get("colors"),
                "city": meta.get("city"),
                "squad": squad,
                "reconstructed": True,
            }
            n_recon_clubs += 1

        out_seasons[key] = {
            "country": info.get("country") or comp,
            "country_code": info.get("country"),
            "league_name": info.get("name") or comp,
            "season_label": label,
            "competition": comp,
            "clubs": sorted(out_clubs.values(), key=lambda c: c["club_name"] or ""),
        }

    payload = {"schema_version": 2, "source": "openfootballbase+career+clubs", "seasons": out_seasons}
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total_clubs = sum(len(s["clubs"]) for s in out_seasons.values())
    total_players = sum(len(c["squad"]) for s in out_seasons.values() for c in s["clubs"])
    print(f"[enrich] {len(out_seasons)} temporadas, {total_clubs} clubes "
          f"({n_recon_clubs} reconstruidos), {total_players} jugadores, "
          f"{n_stats} con stats de carrera, {n_trimmed} descartados en el recorte")
    print(f"[enrich] completado por carrera: {n_bf_clubs} clubes complementados, "
          f"{n_bf_added} jugadores traidos, {n_bf_gk} clubes que ganaron portero")
    print(f"[enrich] OK -> {OUT}")


if __name__ == "__main__":
    main()
