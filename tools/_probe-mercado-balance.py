#!/usr/bin/env python3
import sys; sys.stdout.reconfigure(encoding="utf-8", errors="replace")
# -*- coding: utf-8 -*-
"""Sonda de diagnóstico del balance mercado/presupuesto (tanda balance).

Replica EXACTAMENTE la lógica de packboot.js (derive): mercado = los 12
mejores jugadores de los equipos rivales (media desc, med>=68, tope 2 POR
y 4 por demás posiciones), precio = round(((med-60)*40 + (h/100)*120)/5)*5
con h = hashStr(qid||name)%100; y la economía escalada por fuerza:
startMoney = 400+strength*16, startBudget = 200+strength*8.

INFORME SOLAMENTE — no toca nada.
"""
import json
import sys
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

POS_ORDER = {"POR": 0, "DEF": 1, "MED": 2, "DEL": 3}

def derive(pack, team_id):
    clubs = {c.get("club_qid") or c.get("club_wikipedia_title"): c for c in pack.get("clubs", [])}
    strengths = {}
    for cid, c in clubs.items():
        squad = c.get("squad") or []
        if len(squad) >= 8:
            strengths[cid] = max(52, min(95, round(club_strength(squad))))
    if team_id not in strengths:
        return None
    strength = strengths[team_id]
    budget = round(200 + strength * 8)
    money = round(400 + strength * 16)
    # mercado
    market = []
    for cid, c in clubs.items():
        if cid == team_id or cid not in strengths:
            continue
        for p in c.get("squad") or []:
            market.append(p)
    market.sort(key=lambda p: -(p.get("pcf", {}).get("media") or 0))
    seen = {"POR": 0, "DEF": 0, "MED": 0, "DEL": 0}
    transfers = []
    for p in market:
        if len(transfers) >= 12:
            break
        med = round((p.get("pcf", {}).get("media")) or 60)
        if med < 68:
            continue
        pos = p.get("position")
        if pos not in seen:
            continue
        if seen[pos] >= (2 if pos == "POR" else 4):
            continue
        seen[pos] += 1
        h = hash_str(p.get("qid") or p.get("name") or "") % 100
        price = round(((med - 60) * 40 + (h / 100) * 120) / 5) * 5
        transfers.append({"name": p.get("name"), "med": med, "price": price})
    return {
        "strength": strength, "budget": budget, "money": money,
        "prices": [(t["name"], t["med"], t["price"]) for t in transfers],
        "min": min((t["price"] for t in transfers), default=0),
        "max": max((t["price"] for t in transfers), default=0),
        "affordable": sum(1 for t in transfers if t["price"] <= budget),
    }

def pick_team(pack, prefer):
    """Elige club por nombre parcial (case-insensitive)."""
    for c in pack.get("clubs", []):
        cid = c.get("club_qid") or c.get("club_wikipedia_title")
        nm = (c.get("club_name") or "").lower()
        if prefer.lower() in nm:
            return cid, c.get("club_name")
    return None, None

def report(packfile, teams):
    path = SEASONS / packfile
    if not path.exists():
        print(f"  !! {packfile} no existe")
        return
    pack = json.loads(path.read_text(encoding="utf-8"))
    print(f"== {packfile} ({pack.get('league_name') or pack.get('competition')}) ==")
    for prefer in teams:
        cid, nm = pick_team(pack, prefer)
        if not cid:
            print(f"  !! club '{prefer}' no encontrado")
            continue
        r = derive(pack, cid)
        print(f"  {nm}: strength={r['strength']} money={r['money']} budget={r['budget']}")
        print(f"    mercado: min={r['min']} max={r['max']} asequibles={r['affordable']}/12")
        for name, med, price in r["prices"]:
            marca = "OK " if price <= r["budget"] else "   "
            print(f"    {marca} med={med} price={price:5d}  {name}")
    print()

if __name__ == "__main__":
    report("ESP-LL-2000-01.json", ["Real Madrid", "Numancia", "Barcelona"])
    report("ESP-LL-2010-11.json", ["Real Madrid", "Barcelona", "Hércules"])
    report("ESP-LL-2018-19.json", ["Real Madrid", "Barcelona", "Huesca"])
    report("ESP-LL-2024-25.json", ["Real Madrid", "Barcelona", "Leganés"])
