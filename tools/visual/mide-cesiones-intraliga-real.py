# -*- coding: utf-8 -*-
"""mide-cesiones-intraliga-real.py — BLOQUE A del instrumento de medición de
   la v2 de cesiones INTRA-LIGA VISIBLES (tronco mundo-vivo, la pieza que el
   relevo del slice 21 pone primera en cola: los cedidos compareciendo en la
   plantilla del destino dentro de la liga jugada). NO es un smoke ni toca
   el juego: es la sonda de evidencia REAL que alimenta el diseño cerrado,
   siguiendo el protocolo del tronco.

   La pregunta de este bloque: ¿qué volumen de cesiones INTRA-DIVISIÓN tiene
   la era? — no intra-liga en abstracto (eso ya lo midió el slice 13: la
   cesión dentro de La Liga bajando un escalón), sino la que quedaría
   VISIBLE dentro de una única división jugada:
   · Q1: cesiones entre clubes que militan ambos en PRIMERA (ESP-LL) el año
     del préstamo — la textura visible de un usuario de Primera.
   · Q2: las recibidas por los 16 clubes reales de la bolsa Segunda 2000/01
     discriminando el origen: propietario EN el censo de Primera ese año
     (la bajada de escalón —invisible en una Segunda jugada si el
     propietario no comparece— pero la textura medida del slice 20) contra
     propietario FUERA del censo de primeras (la cesión entre clubes de la
     plata o inferior — el proxy honesto de la textura intra-Segunda, con
     sesgo documentado: el censo no tiene membresía de Segunda, solo de
     primeras del mundo; un propietario fuera del censo puede ser de
     Segunda, de Segunda B o un hueco de cobertura — es COTA superior del
     intra-Segunda puro y se documenta así).
   · Q3: control de era moderna en la misma forma — la cesión intra-
     división es textura creciente o menguante.

   Semántica de datos heredada de mide-cesiones-real.py (verificado allí):
   y0/y1 años civiles, cesion=1 flag directo de las fichas, apps de liga,
   el propietario es la etapa no-cesión solapada.

   Uso: python tools/visual/mide-cesiones-intraliga-real.py  (lo invoca el
   propio instrumento mide-cesiones-intraliga.mjs; puede ejecutarse suelto)."""
import sqlite3
import sys
import os
from collections import defaultdict

sys.stdout.reconfigure(encoding='utf-8')

DB = os.path.join(os.path.dirname(__file__), '..', 'db', 'pcf7.db')
db = sqlite3.connect(DB)
cur = db.cursor()

def med(vals):
    vals = sorted(vals)
    n = len(vals)
    if not n: return 0.0
    return vals[n // 2] if n % 2 else (vals[n // 2 - 1] + vals[n // 2]) / 2

print('=' * 72)
print('BLOQUE A — cesiones INTRA-DIVISIÓN en la era (pcf7.db, flag cesion)')
print('=' * 72)

# ---------- carga ----------
cur.execute('SELECT qid, nacimiento FROM player')
birth = {}
for q, nac in cur.fetchall():
    if nac and len(nac) >= 4:
        try: birth[q] = int(nac[:4])
        except ValueError: pass

cur.execute('SELECT player_qid, club_qid, club_nombre, y0, y1, apps, goles, cesion FROM trayectoria')
rows = cur.fetchall()
byPlayer = defaultdict(list)
for r in rows:
    byPlayer[r[0]].append({'club': r[1], 'cnom': r[2], 'y0': r[3], 'y1': r[4],
                           'apps': r[5] or 0, 'gol': r[6] or 0, 'ces': r[7]})

# censo de primera división del mundo: club_qid -> {(comp, añoInicio)}
cur.execute('SELECT DISTINCT club_qid, competicion, temporada FROM plantilla')
censo = defaultdict(set)
for cq, comp, temp in cur.fetchall():
    try: y = int(str(temp)[:4])
    except (ValueError, TypeError): continue
    censo[cq].add((comp, y))

def enPrimera(club, comp, años):
    """el club milita en la primera dada alguno de los años dados"""
    return any((comp, y) in censo.get(club, ()) for y in años)

def enAlgunaPrimera(club, años):
    añosCenso = {yy for (_c, yy) in censo.get(club, ())}
    return any(y in añosCenso for y in años)

# ---------- universo de cesiones ----------
loans = []
for q, sts in byPlayer.items():
    for s in sts:
        if s['ces'] == 1 and s['y0']:
            loans.append((q, s))

def propietarioDe(q, s):
    """la etapa no-cesión del mismo jugador con mayor solape temporal"""
    mejor, mejorSol = None, 0
    y1s = s['y1'] if s['y1'] else s['y0'] + 1
    for t in byPlayer[q]:
        if t is s or t['ces'] == 1 or not t['y0']:
            continue
        y1t = t['y1'] if t['y1'] else 2099
        sol = max(0, min(y1s, y1t) - max(s['y0'], t['y0']) + 1)
        if sol > mejorSol:
            mejor, mejorSol = t, sol
    return mejor

ERA = lambda y: '1995-2004' if y <= 2004 else ('2005-2014' if y <= 2014 else '2015-2024')

# ---------- Q1: intra-PRIMERA en La Liga ----------
print('\nQ1. Cesiones con AMBOS clubes en Primera (ESP-LL) el año del préstamo')
print('    — la textura visible dentro de una Primera jugada:')
q1 = defaultdict(list)   # era -> [(y0, ...)]
q1verano = defaultdict(lambda: defaultdict(int))   # era -> verano -> n
casos1 = []
for q, s in loans:
    if not (1995 <= s['y0'] <= 2024):
        continue
    años = list(range(s['y0'], (s['y1'] or s['y0'] + 1) + 1))
    if not enPrimera(s['club'], 'ESP-LL', años):
        continue
    prop = propietarioDe(q, s)
    if not prop or not enPrimera(prop['club'], 'ESP-LL', años):
        continue
    era = ERA(s['y0'])
    edad = s['y0'] - birth.get(q, s['y0'] - 22)
    q1[era].append(s)
    q1verano[era][s['y0']] += 1
    if 1999 <= s['y0'] <= 2003:
        casos1.append((q, s, prop, edad))
for era in ('1995-2004', '2005-2014', '2015-2024'):
    veranos = q1verano[era]
    if not veranos:
        print(f'  {era}: sin datos')
        continue
    n = sum(veranos.values())
    añosCubiertos = len(veranos)
    print(f'  {era}: {n} cesiones intra-Primera en {añosCubiertos} veranos con cobertura'
          f' = {n / añosCubiertos:.1f}/verano')
    porVerano = sorted(veranos.items())
    print(f'    por verano: {" ".join(f"{y}:{c}" for y, c in porVerano)}')
print('  casos era casa 1999-2003 (verificación manual de la textura):')
for q, s, prop, edad in casos1[:14]:
    cur.execute('SELECT nombre FROM player WHERE qid=?', (q,))
    nm = (cur.fetchone() or ['?'])[0]
    print(f'    {nm} ({edad}) {prop["cnom"]} -> {s["cnom"]} {s["y0"]}, {s["apps"]} partidos')

# ---------- Q2: las recibidas por la bolsa Segunda 2000/01 ----------
# los 16 clubes reales de la bolsa (identificación exacta por qid del pack)
print('\nQ2. Cesiones recibidas por los 16 clubes de la bolsa Segunda 2000/01')
print('    discriminando el origen (era 1995-2006, la ventana del slice 20):')
import json
seedPath = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'seasons', 'ESP-LL-2000-01.json')
with open(seedPath, encoding='utf-8') as f:
    seed = json.load(f)
bag = {s['id']: s['name'] for s in seed.get('segunda', [])}
print(f'    bolsa: {len(bag)} clubes')
recibidasPrimera = defaultdict(int)   # verano -> n (propietario EN primera)
recibidasFuera = defaultdict(int)     # verano -> n (propietario FUERA del censo)
sinProp = 0
ejemplosIntra = []
for q, s in loans:
    if s['club'] not in bag:
        continue
    if not (1995 <= s['y0'] <= 2006):
        continue
    años = list(range(s['y0'], (s['y1'] or s['y0'] + 1) + 1))
    prop = propietarioDe(q, s)
    if not prop:
        sinProp += 1
        continue
    if enAlgunaPrimera(prop['club'], años):
        recibidasPrimera[s['y0']] += 1
    else:
        recibidasFuera[s['y0']] += 1
        edad = s['y0'] - birth.get(q, s['y0'] - 22)
        ejemplosIntra.append((q, s, prop, edad))
veranos = sorted(set(recibidasPrimera) | set(recibidasFuera))
nP = sum(recibidasPrimera.values())
nF = sum(recibidasFuera.values())
print(f'    propietario EN Primera: {nP} en {len(veranos)} veranos = {nP / max(1, len(veranos)):.1f}/verano'
      f' (sobre 16 clubes: {nP / max(1, len(veranos)) / 16:.2f}/club/verano)')
print(f'    propietario FUERA del censo de primeras: {nF} = {nF / max(1, len(veranos)):.1f}/verano'
      f' ({nF / max(1, len(veranos)) / 16:.2f}/club/verano) — el proxy intra-plata, COTA SUPERIOR documentada')
print(f'    sin propietario identificable: {sinProp}')
print('    casos del proxy intra-plata (verificación manual):')
for q, s, prop, edad in ejemplosIntra[:12]:
    cur.execute('SELECT nombre FROM player WHERE qid=?', (q,))
    nm = (cur.fetchone() or ['?'])[0]
    print(f'      {nm} ({edad}) {prop["cnom"]} -> {s["cnom"]} {s["y0"]}, {s["apps"]} partidos')

# ---------- Q3: control de era — la intra-Primera es creciente o no ----------
print('\nQ3. Control de era de la intra-Primera (misma medida Q1 agregada):')
for era in ('1995-2004', '2005-2014', '2015-2024'):
    veranos = q1verano[era]
    if veranos:
        n = sum(veranos.values())
        print(f'  {era}: {n / len(veranos):.1f}/verano — {sum(1 for s in q1[era] if s["apps"] >= 10)}'
              f' de {len(q1[era])} jugaron 10+ partidos en destino')

print('\nFIN BLOQUE A — el bloque B/C lo imprime el instrumento node.')
