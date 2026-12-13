# -*- coding: utf-8 -*-
"""mide-cesiones-rendimiento-real.py — BLOQUE A del instrumento de medición
   de la EVOLUCIÓN POR RENDIMIENTO VISIBLE de las cesiones del usuario
   (tronco mundo-vivo, candidata primera de la cola del relevo del slice 25,
   documentada en §6 del slice 22: sustituir o modular el hash abstracto
   loanfx del slice 16 con la señal real de la temporada cedida cuando la
   cesión es visible en la liga jugada). NO es un smoke ni toca el juego:
   es la sonda de evidencia REAL que alimenta el diseño cerrado, siguiendo
   el protocolo del tronco.

   Preguntas de este bloque:
   · A1 — la FORMA de la señal de rendimiento en la era: distribución
     conjunta (partidos, goles) de las cesiones jóvenes de una temporada.
     Si los goles no discriminan nada en la realidad (todo el mundo 0-1),
     una gramática de goles sería ruido inventado aunque la casa ya la use
     para la composición.
   · A2 — la cadena causal que el slice 16 asumió sin medirla entera:
     ¿los minutos de la cesión predicen el nivel posterior? (apps en el
     club propietario tras la vuelta, y nivel primera alcanzado). Si ni
     siquiera los minutos predicen nada, condicionar el ajuste es teatro.
   · A3 — ¿los goles añaden señal SOBRE los minutos? Dentro de la misma
     banda de partidos, ¿el que marca tiene mejor desenlace que el que
     no? (la pregunta exacta de la pieza: qué aportaría cosechar goles
     además del proxy de uso).
   · A4 — cobertura honesta: cuántas cesiones jóvenes tienen señal
     completa en la fuente. OJO documentado: la media de plantilla es
     mixta con fallback 60 y curvas sofifa — NO es evidencia de delta
     fino y no se usa aquí; la evidencia es apps/goles/nivel, completa.

   Semántica de datos heredada de mide-cesiones-real.py (verificado allí):
   y0/y1 años civiles, cesion=1 flag directo de las fichas, apps de liga,
   el propietario es la etapa no-cesión solapada.

   Uso: python tools/visual/mide-cesiones-rendimiento-real.py  (lo invoca
   el propio instrumento mide-cesiones-rendimiento.mjs; puede ejecutarse
   suelto)."""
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

def pct(vals, q):
    vals = sorted(vals)
    if not vals: return 0.0
    i = min(len(vals) - 1, max(0, int(round(q * (len(vals) - 1)))))
    return vals[i]

print('=' * 72)
print('BLOQUE A — rendimiento de la cesión y desenlace real (pcf7.db)')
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

# posición declarada por jugador: la moda de sus filas de plantilla
cur.execute('SELECT player_qid, posicion, count(*) c FROM plantilla WHERE posicion IS NOT NULL GROUP BY player_qid, posicion')
posVotos = defaultdict(list)
for q, pos, c in cur.fetchall():
    posVotos[q].append((c, pos))
posDe = {}
for q, vs in posVotos.items():
    vs.sort(reverse=True)
    posDe[q] = vs[0][1]

def algunaPrimera(club, años):
    añosCenso = {yy for (_c, yy) in censo.get(club, ())}
    return any(y in añosCenso for y in años)

def propietarioDe(q, s):
    mejor, mejorSol = None, 0
    y1s = s['y1'] if s['y1'] else s['y0'] + 1
    for t in byPlayer[q]:
        if t is s or t['ces'] == 1 or not t['y0']:
            continue
        y1t = t['y1'] if t['y1'] else 2099
        sol = max(0, min(y1s, y1t) - max(s['y0'], t['y0']))
        if sol > mejorSol:
            mejor, mejorSol = t, sol
    return mejor

# ---------- universo: cesiones jóvenes de UNA temporada, 1995-2024 ----------
# la unidad honesta del juego: una temporada de verano, edad <=23 al arrancar
uni = []
for q, sts in byPlayer.items():
    if q not in birth:
        continue
    for s in sts:
        if s['ces'] != 1 or not s['y0']:
            continue
        if not (1995 <= s['y0'] <= 2024):
            continue
        edad = s['y0'] - birth[q]
        if edad > 23 or edad < 15:
            continue
        y1s = s['y1'] if s['y1'] else s['y0'] + 1
        dur = max(1, y1s - s['y0'])
        if dur != 1:
            continue   # la unidad del juego es la cesión de una temporada
        prop = propietarioDe(q, s)
        uni.append({'q': q, 's': s, 'edad': edad, 'prop': prop})

print(f'\nA0. Universo: {len(uni)} cesiones jóvenes (<=23) de UNA temporada 1995-2024')
print(f'    de {len(set(u["q"] for u in uni))} jugadores distintos.')

# ---------- A1: la forma de la señal — distribución conjunta apps×goles ----------
print('\nA1. LA FORMA DE LA SEÑAL en la temporada cedida (toda posición):')
apps = [u['s']['apps'] for u in uni]
gols = [u['s']['gol'] for u in uni]
print(f'    partidos: mediana {med(apps):.0f} | p25 {pct(apps, 0.25):.0f} | p75 {pct(apps, 0.75):.0f} | p90 {pct(apps, 0.90):.0f}')
print(f'    goles:    mediana {med(gols):.0f} | media {sum(gols)/len(gols):.2f} | p75 {pct(gols, 0.75):.0f} | p90 {pct(gols, 0.90):.0f} | máx {max(gols)}')
bandasG = [(0, 0), (1, 2), (3, 5), (6, 9), (10, 99)]
print('    distribución de goles (todas las posiciones — mezcla defensas y delanteros):')
for lo, hi in bandasG:
    n = sum(1 for g in gols if lo <= g <= hi)
    print(f'      {lo}-{hi if hi < 99 else "+"}: {n} ({100*n/len(gols):.1f}%)')
# discriminado por posición declarada (la señal de goles es posicional por naturaleza)
print('    goles por posición declarada (moda de plantilla; n parcial documentado):')
for pos in ['POR', 'DEF', 'MED', 'DEL']:
    sub = [u for u in uni if posDe.get(u['q']) == pos]
    if len(sub) < 50:
        print(f'      {pos}: n={len(sub)} — insuficiente')
        continue
    gg = [u['s']['gol'] for u in sub]
    aa = [u['s']['apps'] for u in sub]
    print(f'      {pos}: n={len(sub)} | partidos med {med(aa):.0f} | goles med {med(gg):.0f} media {sum(gg)/len(gg):.2f} p75 {pct(gg, 0.75):.0f} p90 {pct(gg, 0.90):.0f} | 0 goles: {100*sum(1 for g in gg if g==0)/len(gg):.0f}%')
sinpos = sum(1 for u in uni if u['q'] not in posDe)
print(f'    (sin posición declarada en censo: {sinpos} = {100*sinpos/len(uni):.1f}% — el jugador')
print('     nunca compareció en una primera del censo; sesgo hacia cesiones modestas)')

# ---------- desenlace posterior: minutos y nivel tras la vuelta ----------
def desenlace2(u):
    q, s = u['q'], u['s']
    y1s = s['y1'] if s['y1'] else s['y0'] + 1
    acc = {'a1p': 0.0, 'a1n': 0.0, 'a2p': 0.0, 'a2n': 0.0, 'prop': 0.0}
    for t in byPlayer[q]:
        if t is s or not t['y0']:
            continue
        y1t = t['y1'] if t['y1'] else 2099
        dur = max(1, (t['y1'] if t['y1'] else y1s + 2) - t['y0'])
        porAno = (t['apps'] or 0) / dur
        for yy, kk in ((y1s, '1'), (y1s + 1, '2')):
            if t['y0'] <= yy < y1t:
                if algunaPrimera(t['club'], [yy]):
                    acc['a' + kk + 'p'] += porAno
                if t['ces'] != 1:
                    acc['a' + kk + 'n'] += porAno
                if u['prop'] and t['club'] == u['prop']['club'] and t['ces'] != 1:
                    acc['prop'] += porAno
    return acc

print('\nA2. ¿LOS MINUTOS PREDICEN EL DESENLACE? — desenlace a 2 años por banda de')
print('    partidos en la cesión (apps post año1/año2 en primera del censo y en')
print('    cualquier club; apps en el propietario = reintegración real):')
bandasA = [(0, 5), (6, 13), (14, 24), (25, 60)]
cab = '    banda partidos | n | appsP1 med | appsN1 med | appsProp1 med | % juega algo año1'
print(cab)
resBandas = {}
for lo, hi in bandasA:
    sub = [u for u in uni if lo <= u['s']['apps'] <= hi]
    if len(sub) < 30:
        print(f'      {lo}-{hi}: n={len(sub)} insuficiente')
        continue
    stats = []
    for u in sub:
        d = desenlace2(u)
        stats.append(d)
    mP1 = med([d['a1p'] for d in stats])
    mN1 = med([d['a1n'] for d in stats])
    mProp = med([d['prop'] for d in stats])
    juega = 100 * sum(1 for d in stats if d['a1p'] + d['a1n'] > 0) / len(stats)
    prim = 100 * sum(1 for d in stats if d['a1p'] > 0) / len(stats)
    resBandas[(lo, hi)] = {'n': len(sub), 'mP1': mP1, 'mN1': mN1, 'mProp': mProp, 'juega': juega, 'prim': prim}
    print(f'      {lo}-{hi}: n={len(sub)} | primera {mP1:.1f} | total {mN1:.1f} | prop {mProp:.1f} | algo {juega:.0f}% | en primera {prim:.0f}%')

print('\n    lectura de control — la misma tabla discrimina la banda 0-5 de la 25+:')
print('    si no hay gradiente, condicionar por uso es teatro y la pieza muere aquí.')

# ---------- A3: ¿los goles añaden señal sobre los minutos? ----------
print('\nA3. DENTRO DE LA MISMA BANDA DE PARTIDOS, ¿los goles discriminan el')
print('    desenlace? (solo MED/DEL con posición declarada — el gol es señal')
print('    de atacante; en DEF/POR no puede serlo y se documenta):')
for pos in ['MED', 'DEL']:
    sub = [u for u in uni if posDe.get(u['q']) == pos and 10 <= u['s']['apps'] <= 60]
    if len(sub) < 60:
        print(f'    {pos}: n={len(sub)} insuficiente en banda 10+ partidos')
        continue
    print(f'    {pos} con 10+ partidos (n={len(sub)}):')
    for lo, hi, et in [(0, 0, '0 goles'), (1, 3, '1-3'), (4, 99, '4+')]:
        ss = [u for u in sub if lo <= u['s']['gol'] <= hi]
        if len(ss) < 25:
            print(f'      {et}: n={len(ss)} insuficiente')
            continue
        stats = [desenlace2(u) for u in ss]
        mP1 = med([d['a1p'] for d in stats])
        mProp = med([d['prop'] for d in stats])
        prim = 100 * sum(1 for d in stats if d['a1p'] > 0) / len(stats)
        print(f'      {et}: n={len(ss)} | primera año1 med {mP1:.1f} | prop {mProp:.1f} | en primera {prim:.0f}%')

# ---------- A4: cobertura honesta ----------
print('\nA4. COBERTURA Y LÍMITES de esta evidencia:')
conProp = sum(1 for u in uni if u['prop'])
print(f'    propietario resuelto por solape: {conProp}/{len(uni)} ({100*conProp/len(uni):.1f}%)')
print('    la media de plantilla NO se usa: mezcla de fallback 60, sofifa y curva')
print('    — no es evidencia de delta fino fiable (verificado: Eto\'o 60 plano')
print('    2000-2009 por horneado de escaneo tardío; solo versiones 15+ existen).')
print('    la evidencia de nivel usa el censo de primeras por club-año; las')
print('    divisiones inferiores quedan como "no primera", no como hueco.')

print('\nFIN BLOQUE A — las magnitudes alimentan el diseño cerrado en')
print('docs/ENTRE-TEMPORADAS.md ANTES de tocar motor.')
