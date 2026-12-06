#!/usr/bin/env python3
"""build_sqlite.py — construye tools/db/pcf7.db, la base de datos de verdad.

Spec: docs/ROADMAP.md (FUNDACIONAL: SQLite como base de datos de verdad,
decision usuario 2026-12-06). Un fichero, sin servidor. Las imagenes son
RUTAS, nunca blobs.

Fuentes:
  - public/data/seasons/*.json  -> plantilla/player/club/palmares por temporada
    (son la salida final enriquecida del pipeline: pf, pf2, media, potencial)
  - artifacts/openfootballbase/career|stat_club|winner|coach (parquet)
    -> trayectoria, stats por temporada, palmares historico, entrenadores
  - artifacts/sofifa/male_players_legacy.csv -> medias FIFA 15-23 (por pid EA)
  - tools/db/sofifa_link_report.json -> mapeo qid<->pid EA cuando existe

Uso: python tools/db/build_sqlite.py [--sin-medias]
"""

import csv
import glob
import json
import sqlite3
import sys
import time
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
DB_PATH = HERE / "pcf7.db"
SEASONS_DIR = ROOT / "public" / "data" / "seasons"
OFB = ROOT / "artifacts" / "openfootballbase"
SOFIFA_CSV = ROOT / "artifacts" / "sofifa" / "male_players_legacy.csv"
LINK_REPORT = HERE / "sofifa_link_report.json"

SCHEMA = """
PRAGMA journal_mode = MEMORY;
PRAGMA synchronous = OFF;

DROP TABLE IF EXISTS player;
DROP TABLE IF EXISTS club;
DROP TABLE IF EXISTS plantilla;
DROP TABLE IF EXISTS trayectoria;
DROP TABLE IF EXISTS stats;
DROP TABLE IF EXISTS medias;
DROP TABLE IF EXISTS palmares;
DROP TABLE IF EXISTS entrenador;
DROP TABLE IF EXISTS media_join;
DROP TABLE IF EXISTS meta;

CREATE TABLE player (
  qid TEXT PRIMARY KEY,
  nombre TEXT,
  nacimiento TEXT,
  nacionalidad TEXT
);

CREATE TABLE club (
  qid TEXT PRIMARY KEY,
  nombre TEXT,
  ciudad TEXT,
  estadio TEXT,
  aforo INTEGER,
  colores TEXT,
  wiki_title TEXT,
  fundacion INTEGER,
  apodo TEXT
);

CREATE TABLE plantilla (
  temporada TEXT NOT NULL,
  competicion TEXT NOT NULL,
  club_qid TEXT NOT NULL,
  player_qid TEXT NOT NULL,
  dorsal INTEGER,
  posicion TEXT,
  pos_fina TEXT,
  pos_fina2 TEXT,          -- json array '["RM","CDM"]' o NULL
  media INTEGER,
  potencial INTEGER,
  fuente_atributos TEXT,   -- 'sofifa'|'sofifa_curva'|'heuristica'|NULL
  PRIMARY KEY (temporada, competicion, club_qid, player_qid)
);
CREATE INDEX idx_plantilla_tc ON plantilla(temporada, competicion);
CREATE INDEX idx_plantilla_player ON plantilla(player_qid);
CREATE INDEX idx_plantilla_club ON plantilla(club_qid, temporada);

CREATE TABLE trayectoria (
  player_qid TEXT NOT NULL,
  club_qid TEXT,
  club_nombre TEXT,
  y0 INTEGER,
  y1 INTEGER,
  apps INTEGER,
  goles INTEGER,
  cesion INTEGER DEFAULT 0
);
CREATE INDEX idx_tray_player ON trayectoria(player_qid);
CREATE INDEX idx_tray_club ON trayectoria(club_qid);

CREATE TABLE stats (
  player_qid TEXT NOT NULL,
  temporada TEXT NOT NULL,   -- '2000-01'
  club_qid TEXT,
  club_nombre TEXT,
  apps INTEGER,
  goles INTEGER,
  asistencias INTEGER
);
CREATE INDEX idx_stats_player ON stats(player_qid);
CREATE INDEX idx_stats_temporada ON stats(temporada, club_qid);

CREATE TABLE medias (
  pid INTEGER NOT NULL,      -- player_id EA
  version INTEGER NOT NULL,  -- 15..23 (FIFA)
  overall INTEGER,
  potencial INTEGER,
  posiciones TEXT,           -- 'CF' o 'RM, LM, RW'
  nombre TEXT,
  dob TEXT,
  PRIMARY KEY (pid, version)
);
CREATE INDEX idx_medias_dob ON medias(dob);

CREATE TABLE media_join (    -- mapeo qid wikidata <-> pid EA (del link report)
  qid TEXT PRIMARY KEY,
  pid INTEGER,
  metodo TEXT
);

CREATE TABLE palmares (
  club_qid TEXT NOT NULL,
  ano INTEGER NOT NULL,      -- season_start del titulo
  competicion TEXT NOT NULL,
  categoria TEXT,            -- 'l1'|'l2'|'cp'|'eu'|'wc'
  UNIQUE (club_qid, ano, competicion)
);
CREATE INDEX idx_palmares_club ON palmares(club_qid);

CREATE TABLE entrenador (
  club_nombre TEXT,
  coach_qid TEXT,
  nombre TEXT,
  inicio TEXT,
  fin TEXT
);

CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT);
"""


def norm_temporada(season_label: str, fname: str) -> str:
    """'2000/01' o el propio nombre de fichero -> '2000-01'."""
    if season_label and "/" in season_label:
        return season_label.replace("/", "-")
    # del nombre de fichero ITA-SA-2000-01.json
    parts = fname.rsplit("-", 2)
    if len(parts) >= 3:
        return parts[-2] + "-" + parts[-1].split(".")[0]
    return season_label or fname


def build(sin_medias: bool = False) -> None:
    t0 = time.time()
    if DB_PATH.exists():
        DB_PATH.unlink()
    con = sqlite3.connect(DB_PATH)
    con.executescript(SCHEMA)
    cur = con.cursor()

    # ---- 1. packs: plantilla, player, club, palmares -----------------------
    packs = sorted(SEASONS_DIR.glob("*.json"))
    print(f"[1/5] packs: {len(packs)}")
    players: dict[str, tuple] = {}
    clubs: dict[str, tuple] = {}
    n_plantilla = 0
    n_palmares = 0
    batch_pl = []
    batch_pa = []
    for pth in packs:
        try:
            pack = json.loads(pth.read_text(encoding="utf-8"))
        except Exception as e:
            print(f"  ! pack ilegible {pth.name}: {e}")
            continue
        comp = pack.get("competition") or ""
        temp = norm_temporada(pack.get("season_label") or "", pth.stem)
        for c in pack.get("clubs", []):
            cq = c.get("club_qid")
            if not cq:
                continue
            if cq not in clubs:
                cf = c.get("cf") or {}
                clubs[cq] = (
                    cq, c.get("club_name"), c.get("city"), c.get("stadium"),
                    c.get("stadium_capacity"),
                    json.dumps(c.get("colors_hex")) if c.get("colors_hex") else None,
                    c.get("club_wikipedia_title"),
                    cf.get("fy"), cf.get("nick"),
                )
            for t in (c.get("cf") or {}).get("t") or []:
                if len(t) >= 3:
                    batch_pa.append((cq, t[0], t[1], t[2]))
                    n_palmares += 1
            for p in c.get("squad", []):
                q = p.get("qid")
                if not q:
                    continue
                if q not in players:
                    players[q] = (q, p.get("name"), p.get("birth_date"), p.get("nationality"))
                pcf = p.get("pcf") or {}
                pf2 = p.get("pf2")
                batch_pl.append((
                    temp, comp, cq, q, p.get("shirt"), p.get("position"),
                    p.get("pf"), json.dumps(pf2) if pf2 else None,
                    pcf.get("media"), pcf.get("potencial_max"),
                    pcf.get("attributes_source"),
                ))
                n_plantilla += 1
    cur.executemany("INSERT OR IGNORE INTO player VALUES (?,?,?,?)", players.values())
    cur.executemany("INSERT OR IGNORE INTO club VALUES (?,?,?,?,?,?,?,?,?)", clubs.values())
    cur.executemany("INSERT OR REPLACE INTO plantilla VALUES (?,?,?,?,?,?,?,?,?,?,?)", batch_pl)
    cur.executemany("INSERT OR IGNORE INTO palmares VALUES (?,?,?,?)", batch_pa)
    con.commit()
    print(f"      plantilla: {n_plantilla} filas | players: {len(players)} | clubs: {len(clubs)} | palmares: {n_palmares}")

    # ---- 2. parquet OFB: trayectoria + stats --------------------------------
    print("[2/5] parquet OFB (trayectoria, stats)")
    import duckdb
    dq = duckdb.connect()
    career_g = sorted(glob.glob(str(OFB / "career" / "*.parquet")))
    if career_g:
        rows = dq.execute(
            f"SELECT player_qid, club_qid, club_name, start_year, end_year, apps, goals, loan"
            f" FROM read_parquet('{Path(career_g[0]).as_posix()}') WHERE player_qid IS NOT NULL"
        ).fetchall()
        cur.executemany(
            "INSERT INTO trayectoria VALUES (?,?,?,?,?,?,?,?)",
            [(r[0], r[1], r[2], r[3], r[4], r[5], r[6], 1 if r[7] else 0) for r in rows],
        )
        con.commit()
        print(f"      trayectoria: {len(rows)} filas")
    stat_g = sorted(glob.glob(str(OFB / "stat_club" / "*.parquet")))
    n_stats = 0
    for f in stat_g:
        # agregado por etapas multiples (seq 1/2 mismo club-temporada) y
        # temporada normalizada: la fuente usa guion largo '2018-19' (U+2013)
        rows = dq.execute(
            f"SELECT player_qid, REPLACE(CAST(season AS VARCHAR), '–', '-') AS temp,"
            f" club_qid, ANY_VALUE(club), SUM(apps), SUM(goals), SUM(assists)"
            f" FROM read_parquet('{Path(f).as_posix()}') WHERE player_qid IS NOT NULL"
            f" GROUP BY player_qid, temp, club_qid"
        ).fetchall()
        cur.executemany(
            "INSERT INTO stats VALUES (?,?,?,?,?,?,?)",
            [(r[0], r[1], r[2], r[3], r[4], r[5], r[6]) for r in rows],
        )
        n_stats += len(rows)
    con.commit()
    print(f"      stats: {n_stats} filas")

    # ---- 3. entrenadores -----------------------------------------------------
    print("[3/5] entrenadores")
    coach_g = sorted(glob.glob(str(OFB / "coach" / "*.parquet")))
    if coach_g:
        rows = dq.execute(
            f"SELECT club, coach_qid, coach_name, start_date, end_date"
            f" FROM read_parquet('{Path(coach_g[0]).as_posix()}')"
        ).fetchall()
        cur.executemany("INSERT INTO entrenador VALUES (?,?,?,?,?)", rows)
        con.commit()
        print(f"      entrenador: {len(rows)} filas")

    # ---- 4. medias SoFIFA + join --------------------------------------------
    if not sin_medias and SOFIFA_CSV.exists():
        print("[4/5] medias SoFIFA (FIFA 15-23)")
        n_med = 0
        with open(SOFIFA_CSV, encoding="utf-8") as fh:
            rdr = csv.DictReader(fh)
            batch = []
            for row in rdr:
                try:
                    batch.append((
                        int(row["player_id"]), int(row["fifa_version"]),
                        int(float(row["overall"])) if row.get("overall") else None,
                        int(float(row["potential"])) if row.get("potential") else None,
                        row.get("player_positions"), row.get("long_name") or row.get("short_name"),
                        row.get("dob"),
                    ))
                except (ValueError, KeyError):
                    continue
                if len(batch) >= 5000:
                    cur.executemany("INSERT OR REPLACE INTO medias VALUES (?,?,?,?,?,?,?)", batch)
                    n_med += len(batch)
                    batch = []
            if batch:
                cur.executemany("INSERT OR REPLACE INTO medias VALUES (?,?,?,?,?,?,?)", batch)
                n_med += len(batch)
        con.commit()
        print(f"      medias: {n_med} filas")
        if LINK_REPORT.exists():
            try:
                rep = json.loads(LINK_REPORT.read_text(encoding="utf-8"))
                joins = rep.get("joins") or rep
                batch = []
                if isinstance(joins, dict):
                    for q, v in joins.items():
                        if isinstance(v, dict) and v.get("pid"):
                            batch.append((q, v["pid"], v.get("metodo") or v.get("method")))
                        elif isinstance(v, int):
                            batch.append((q, v, None))
                if batch:
                    cur.executemany("INSERT OR REPLACE INTO media_join VALUES (?,?,?)", batch)
                    con.commit()
                    print(f"      media_join: {len(batch)} mapeos")
            except Exception as e:
                print(f"      ! link report ilegible: {e}")
    else:
        print("[4/5] medias omitidas")

    # ---- 5. meta + verificacion ----------------------------------------------
    print("[5/5] meta y verificacion")
    cur.execute("INSERT INTO meta VALUES ('built', datetime('now'))")
    cur.execute("INSERT INTO meta VALUES ('fuente', 'packs+ofb+sofifa')")
    con.commit()
    n_ct = cur.execute("SELECT COUNT(DISTINCT temporada || '|' || competicion) FROM plantilla").fetchone()[0]
    n_pl = cur.execute("SELECT COUNT(*) FROM plantilla").fetchone()[0]
    n_p = cur.execute("SELECT COUNT(*) FROM player").fetchone()[0]
    n_c = cur.execute("SELECT COUNT(*) FROM club").fetchone()[0]
    print(f"  competiciones-temporada distintas: {n_ct} (objetivo 1356)")
    print(f"  plantilla: {n_pl} | players: {n_p} | clubs: {n_c}")
    con.close()
    print(f"OK en {time.time() - t0:.0f}s -> {DB_PATH}")


if __name__ == "__main__":
    build(sin_medias="--sin-medias" in sys.argv)
