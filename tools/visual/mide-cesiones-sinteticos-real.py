# -*- coding: utf-8 -*-
"""mide-cesiones-sinteticos-real.py — BLOQUE A del instrumento de medición de
   la SEMILLA 2 del relevo del tronco mundo-vivo: la textura de los clubes
   SINTÉTICOS en el censo del loanPass (límite documentado del slice 22: los
   sintéticos de ascensos no existen en la composición y nunca reciben ni dan
   cesiones IA). NO es un smoke ni toca el juego: es la sonda de evidencia
   REAL que alimenta la decisión de §6, siguiendo el protocolo del tronco
   (medición con instrumento versionado → diseño cerrado o descarte medido,
   ambos resultados completos).

   La pregunta de la era: ¿qué papel tienen las cesiones en los clubes que
   en el juego serían sintéticos? El equivalente real del club sintético de
   ascensos es el RECIÉN ASCENDIDO modesto — club de la bolsa sin plantilla
   en los datos de la semilla. La hipótesis de textura que la pieza compraría:
   el recién ascendido vive del cedido (recibe más que el establecido, del
   perfil joven del grande) y apenas da (sus jóvenes no interesan arriba).
   Si la era no sostiene esa textura —o la sostiene pero en magnitudes que
   el juego ya reproduce por otra vía— no hay censo honesto que comprar.

   Medidas (todo en La Liga, censo plantilla ESP-LL completo 2000-01 a
   2026-27, 20 clubes cada temporada — verificado):
   · Q1: cesiones RECIBIDAS por club-temporada en Primera, recién ascendido
     (en el censo el año Y, ausente el Y-1) contra establecido. Temporada
     2000-01 excluida de la clasificación (no hay censo 1999-2000).
   · Q2: perfil del cedido recibido: edad de llegada y si juega (10+ apps
     de liga) en el destino, ascendido contra establecido. CORRECCIÓN
     ARRASTRADA del artefacto de etapas en curso (relevo de la línea de
     minutos): apps capados al máximo de liga de la temporada (38 en toda
     la ventana) y atribuciones capadas contabilizadas.
   · Q3: cesiones DADAS por club-temporada (el propietario es la etapa
     no-cesión solapada — semántica heredada de la familia), ascendido
     contra establecido: ¿el modesto cede a sus jóvenes o no?
   · Q4: dependencia del cedido en la construcción de la plantilla: de los
     movimientos entrantes del verano (etapas nuevas con y0=Y, cesión o no),
     qué fracción son cesiones, ascendido contra establecido. Sesgo
     documentado: las promociones de cantera propia no se distinguen de
     fichajes en trayectoria (una primera etapa es una primera etapa) —
     inflan el denominador de los dos brazos por igual.
   · Q5: control de era dentro de la ventana (2001-2008 / 2009-2016 /
     2017-2024): ¿la textura es estable o creciente?

   Uso: python tools/visual/mide-cesiones-sinteticos-real.py  (lo invoca el
   propio instrumento mide-cesiones-sinteticos.mjs; puede ejecutarse suelto)."""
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

def media(vals):
    return sum(vals) / len(vals) if vals else 0.0

print('=' * 74)
print('BLOQUE A — las cesiones del RECIÉN ASCENDIDO en la era (pcf7.db)')
print('   el equivalente real del club sintético de ascensos del juego')
print('=' * 74)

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

# censo de La Liga: temporada '2000-01' -> año civil de inicio 2000
cur.execute("SELECT DISTINCT club_qid, temporada FROM plantilla WHERE competicion='ESP-LL'")
enLiga = defaultdict(set)   # año de inicio -> set de club_qid
for cq, temp in cur.fetchall():
    try: y = int(str(temp)[:4])
    except (ValueError, TypeError): continue
    enLiga[y].add(cq)
añosCenso = sorted(enLiga)
print(f'censo ESP-LL: {añosCenso[0]}-{añosCenso[-1]}, '
      f'{len(añosCenso)} temporadas, clubes/temporada {sorted({len(v) for v in enLiga.values()})}')

# recién ascendido de la temporada Y: en el censo de Y, ausente del de Y-1
# (solo clasificable si ambos años tienen censo — la 2000-01 queda fuera)
def esAscendido(club, y):
    if y not in enLiga or (y - 1) not in enLiga:
        return None          # no clasificable
    if club not in enLiga[y]:
        return None          # no milita en Primera esa temporada
    return club not in enLiga[y - 1]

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

CAP_LIGA = 38   # 20 clubes en toda la ventana del censo (1997/98 en adelante)

# ---------- universo: cesiones con destino en Primera, veranos 2001-2024 ----------
llegadas = []   # (q, s, prop, edad, clubAsc) — una por cesión a club de Primera
for q, sts in byPlayer.items():
    for s in sts:
        if s['ces'] != 1 or not s['y0']:
            continue
        y = s['y0']
        if not (2001 <= y <= 2024):
            continue
        asc = esAscendido(s['club'], y)
        if asc is None:
            continue
        prop = propietarioDe(q, s)
        edad = y - birth.get(q, y - 22)
        capado = 1 if s['apps'] > CAP_LIGA else 0
        llegadas.append({'q': q, 's': s, 'prop': prop, 'edad': edad, 'asc': asc, 'y': y,
                         'appsCap': min(s['apps'], CAP_LIGA), 'capado': capado})

nCap = sum(l['capado'] for l in llegadas)
print(f'\ncesiones con destino en Primera 2001-2024 clasificables: {len(llegadas)}'
      f' (apps capados al máximo de liga 38 en {nCap} — corrección del artefacto de etapas en curso)')

# ---------- Q1: recibidas por club-temporada, ascendido vs establecido ----------
print('\nQ1. Cesiones RECIBIDAS por club-temporada en Primera:')
recAsc = defaultdict(int)   # (club,y) -> n
recEst = defaultdict(int)
clubesAsc = set()
clubesEst = set()
for l in llegadas:
    key = (l['s']['club'], l['y'])
    if l['asc']:
        recAsc[key] += 1
        clubesAsc.add(key)
    else:
        recEst[key] += 1
        clubesEst.add(key)
# denominadores: TODAS las club-temporada de Primera clasificables, reciban o no
todasAsc, todasEst = set(), set()
for y in range(2001, 2025):
    for club in enLiga.get(y, ()):
        asc = esAscendido(club, y)
        if asc is True: todasAsc.add((club, y))
        elif asc is False: todasEst.add((club, y))
nAscCes = sum(recAsc.values())
nEstCes = sum(recEst.values())
print(f'  recién ascendidos: {len(todasAsc)} club-temporada, {nAscCes} cesiones recibidas'
      f' = {nAscCes / max(1, len(todasAsc)):.2f}/club/verano')
print(f'  establecidos:      {len(todasEst)} club-temporada, {nEstCes} cesiones recibidas'
      f' = {nEstCes / max(1, len(todasEst)):.2f}/club/verano')
distAsc = sorted(recAsc.values())
distEst = sorted(recEst.values())
print(f'  mediana por club-temporada CON cesiones: ascendido {med(distAsc):.1f}, establecido {med(distEst):.1f}')
ceroAsc = sum(1 for k in todasAsc if recAsc[k] == 0)
ceroEst = sum(1 for k in todasEst if recEst[k] == 0)
print(f'  club-temporada SIN ninguna cesión recibida: ascendidos {ceroAsc}/{len(todasAsc)}'
      f' ({100 * ceroAsc / max(1, len(todasAsc)):.0f}%), establecidos {ceroEst}/{len(todasEst)}'
      f' ({100 * ceroEst / max(1, len(todasEst)):.0f}%)')

# ---------- Q2: perfil del cedido recibido ----------
print('\nQ2. Perfil del cedido recibido (edad de llegada, si juega 10+ apps de liga):')
for etiqueta, filtro in (('ascendido', True), ('establecido', False)):
    ls = [l for l in llegadas if l['asc'] == filtro]
    if not ls: continue
    edades = [l['edad'] for l in ls]
    juegan = sum(1 for l in ls if l['appsCap'] >= 10)
    jovenes = sum(1 for l in ls if 18 <= l['edad'] <= 23)
    print(f'  {etiqueta}: n={len(ls)} | edad mediana {med(edades):.0f} (media {media(edades):.1f}),'
          f' {100 * jovenes / len(ls):.0f}% en banda 18-23 | juegan 10+: {100 * juegan / len(ls):.0f}%'
          f' | apps mediana {med([l["appsCap"] for l in ls]):.0f}')

# ---------- Q3: cesiones DADAS por club-temporada ----------
print('\nQ3. Cesiones DADAS (propietario en Primera, cualquier destino):')
dadAsc = defaultdict(int)
dadEst = defaultdict(int)
sinPropQ3 = 0
for q, sts in byPlayer.items():
    for s in sts:
        if s['ces'] != 1 or not s['y0'] or not (2001 <= s['y0'] <= 2024):
            continue
        prop = propietarioDe(q, s)
        if not prop:
            sinPropQ3 += 1
            continue
        asc = esAscendido(prop['club'], s['y0'])
        if asc is True: dadAsc[(prop['club'], s['y0'])] += 1
        elif asc is False: dadEst[(prop['club'], s['y0'])] += 1
nDadAsc = sum(dadAsc.values())
nDadEst = sum(dadEst.values())
print(f'  recién ascendidos: {nDadAsc} cesiones dadas = {nDadAsc / max(1, len(todasAsc)):.2f}/club/verano')
print(f'  establecidos:      {nDadEst} cesiones dadas = {nDadEst / max(1, len(todasEst)):.2f}/club/verano')
print(f'  cesiones sin propietario identificable en la ventana: {sinPropQ3}')
# perfil del cedido QUE SALE del establecido: ¿es el joven 18-23 de la gramática del juego?
edadesDad = []
for q, sts in byPlayer.items():
    for s in sts:
        if s['ces'] != 1 or not s['y0'] or not (2001 <= s['y0'] <= 2024):
            continue
        prop = propietarioDe(q, s)
        if not prop or esAscendido(prop['club'], s['y0']) is not False:
            continue
        edadesDad.append(s['y0'] - birth.get(q, s['y0'] - 22))
if edadesDad:
    jov = sum(1 for e in edadesDad if 18 <= e <= 23)
    print(f'  perfil del que sale cedido del establecido: edad mediana {med(edadesDad):.0f},'
          f' {100 * jov / len(edadesDad):.0f}% en banda 18-23 (la gramática 18-23 del loanPass)')

# ---------- Q4: dependencia del cedido en la construcción de la plantilla ----------
print('\nQ4. Dependencia: fracción de los movimientos entrantes del verano que son cesiones')
print('    (etapas nuevas con y0=Y en el club; sesgo cantera documentado en cabecera):')
def entrantes(club, y):
    """primeras etapas o etapas que arrancan en Y en el club (llegadas del verano)"""
    n = 0
    for q, sts in byPlayer.items():
        for s in sts:
            if s['club'] == club and s['y0'] == y:
                n += 1
    return n
depAsc, depEst = [], []
for key in sorted(todasAsc):
    ent = entrantes(key[0], key[1])
    if ent: depAsc.append(recAsc[key] / ent)
for key in sorted(todasEst):
    ent = entrantes(key[0], key[1])
    if ent: depEst.append(recEst[key] / ent)
print(f'  recién ascendidos: dependencia mediana {100 * med(depAsc):.0f}% (media {100 * media(depAsc):.0f}%), n={len(depAsc)}')
print(f'  establecidos:      dependencia mediana {100 * med(depEst):.0f}% (media {100 * media(depEst):.0f}%), n={len(depEst)}')

# ---------- Q5: control de era ----------
print('\nQ5. Control de era de la dependencia y el volumen recibido:')
for etiqueta, y0, y1 in (('2001-2008', 2001, 2008), ('2009-2016', 2009, 2016), ('2017-2024', 2017, 2024)):
    aA = [k for k in todasAsc if y0 <= k[1] <= y1]
    aE = [k for k in todasEst if y0 <= k[1] <= y1]
    rA = sum(recAsc[k] for k in aA)
    rE = sum(recEst[k] for k in aE)
    print(f'  {etiqueta}: ascendido {rA / max(1, len(aA)):.2f}/club/verano (n={len(aA)}),'
          f' establecido {rE / max(1, len(aE)):.2f}/club/verano (n={len(aE)})')

# ---------- casos de verificación manual ----------
print('\ncasos de la era casa (verificación manual de la textura — ascendidos 2001-2004):')
casos = [l for l in llegadas if l['asc'] and 2001 <= l['y'] <= 2004]
casos.sort(key=lambda l: (l['y'], -l['appsCap']))
for l in casos[:14]:
    cur.execute('SELECT nombre FROM player WHERE qid=?', (l['q'],))
    nm = (cur.fetchone() or ['?'])[0]
    propNom = l['prop']['cnom'] if l['prop'] else '?'
    print(f"  {nm} ({l['edad']}) {propNom} -> {l['s']['cnom']} {l['y']}, {l['appsCap']} partidos")

print('\nFIN BLOQUE A — los bloques B/C los imprime el instrumento node.')
