#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Simulación de la curva de precios PROPUESTA sobre los casos del diagnóstico.
Informe solamente: imprime precios nuevos y asequibilidad por club."""
import sys; sys.stdout.reconfigure(encoding="utf-8", errors="replace")
import json
from pathlib import Path

SEASONS = Path(__file__).resolve().parent.parent / "public" / "data" / "seasons"

def hash_str(s):
    h = 0
    for ch in s:
        h = (h * 131 + ord(ch)) & 0x7fffffff
    return h

def club_strength(squad):
    meds = sorted((p.get("pcf", {}).get("media", 0) for p in squad), reverse=True)
    if not meds:
        return 0.0
    top = meds[:14]
    return 2.0 * sum(top) / len(top) - 84.0

def price_new(med, h):
    base = (med - 60) * 40 - 380
    if med >= 90:
        base += (med - 89) * 60
    return max(280, round((base + (h / 100) * 120) / 5) * 5)

def report(packfile, teams):
    path = SEASONS / packfile
    pack = json.loads(path.read_text(encoding="utf-8"))
    clubs = {c.get("club_qid") or c.get("club_wikipedia_title"): c for c in pack.get("clubs", [])}
    strengths = {cid: max(52, min(95, round(club_strength(c.get("squad") or []))))
                 for cid, c in clubs.items() if len(c.get("squad") or []) >= 8}
    print(f"== {packfile} ==")
    for prefer in teams:
        cid = next((k for k, c in clubs.items() if prefer.lower() in (c.get("club_name") or "").lower()), None)
        if not cid or cid not in strengths:
            print(f"  !! {prefer} no encontrado"); continue
        strength = strengths[cid]
        budget = round(200 + strength * 8)
        market = []
        for k, c in clubs.items():
            if k == cid or k not in strengths: continue
            market.extend(c.get("squad") or [])
        market.sort(key=lambda p: -(p.get("pcf", {}).get("media") or 0))
        seen = {"POR": 0, "DEF": 0, "MED": 0, "DEL": 0}
        rows = []
        for p in market:
            if len(rows) >= 12: break
            med = round((p.get("pcf", {}).get("media")) or 60)
            if med < 68: continue
            pos = p.get("position")
            if pos not in seen or seen[pos] >= (2 if pos == "POR" else 4): continue
            seen[pos] += 1
            h = hash_str(p.get("qid") or p.get("name") or "") % 100
            rows.append((p.get("name"), med, price_new(med, h)))
        aff = sum(1 for _, _, pr in rows if pr <= budget)
        print(f"  {prefer}: strength={strength} budget={budget} asequibles={aff}/12 min={min(r[2] for r in rows)} max={max(r[2] for r in rows)}")
        for name, med, pr in rows:
            print(f"    {'OK ' if pr <= budget else '   '} med={med} price={pr:5d}  {name}")
    print()

if __name__ == "__main__":
    report("ESP-LL-2000-01.json", ["Real Madrid", "Numancia"])
    report("ESP-LL-2010-11.json", ["Real Madrid", "Hércules"])
    report("ESP-LL-2024-25.json", ["Real Madrid", "Leganés"])
