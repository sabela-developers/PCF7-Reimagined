# -*- coding: utf-8 -*-
"""mide-cesiones-compra-saliente-real.py — BLOQUE A del instrumento de
   medición de la OPCION DE COMPRA EN LAS CESIONES SALIENTES del usuario
   (primera pieza de la cola del relevo tras el slice 23 — la dirección
   que el slice 21 dejo fuera de v1: el usuario es el PROPIETARIO que
   cede y el destino puede quedarse a la perla en verano). NO es un
   smoke ni toca el juego: es la sonda de evidencia REAL que alimenta
   el diseño cerrado, siguiendo el protocolo del tronco.

   La diferencia con el bloque A del slice 21 es la PERSPECTIVA: allí se
   midio la conversion desde el receptor (el usuario es el Mallorca);
   aqui se mide desde el PROPIETARIO (el usuario es el Madrid/Mallorca
   modesto que cede a su perla y puede perderla) — la poblacion exacta
   del slice 16 son los jovenes <=23, asi que todo el censo es joven.

   Las preguntas de diseño que responde:

   · QS1 — LA CONVERSION JOVEN POR DIRECCION: de las cesiones de <=23 de
     la era, que fraccion acaba en etapa permanente en el receptor,
     descompuesta por la direccion del flujo (intra-primera, bajada de
     division, subida, entre-no-primera). La direccion del juego es
     SIEMPRE propietario mas fuerte que el destino (la gramatica del
     slice 16 lo exige): bajada para el usuario de Primera, entre-no-
     primera/intra para el grande en plata. Si la conversion en esas
     direcciones no existe a magnitud, la pieza no tiene censo honesto.
   · QS2 — LA FRECUENCIA POR VERANO desde la perspectiva del propietario:
     cuantos jovenes cedidos pierde un club por conversion en un verano
     — la distribucion 0/1/2 que el usuario viviria (la textura no puede
     ser una exaccion de cada verano ni una rareza de museo).
   · QS3 — LA HERIDA DEL VENDEDOR: el convertido joven, ¿llega a ser
     futbolista de verdad (partidos en la etapa en propiedad, nivel de
     primera)? Es la medida de lo que el propietario pierde — el Eto'o
     del Madrid. Sin herida real no hay decision que proteger.
   · QS4 — EL VOLUMEN en el censo que toca La Liga por verano, lado
     propietario — la frecuencia de textura para calibrar la puerta.

   Fuente: tools/db/pcf7.db, misma semantica verificada de la familia
   mide-cesiones-*.py (slices 13/20/21).

   Uso: python tools/visual/mide-cesiones-compra-saliente-real.py
   (lo invoca el instrumento mide-cesiones-compra-saliente.mjs; puede
   ejecutarse suelto)."""
import sqlite3
import sys
import os
import unicodedata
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

def normNom(s):
    if not s: return ''
    s = unicodedata.normalize('NFKD', s)
    return ''.join(c for c in s if not unicodedata.combining(c)).lower().strip()

print('=' * 72)
print('BLOQUE A — la opcion de compra SALIENTE en la evidencia real')
print('(pcf7.db, era 1995-2014 — la perspectiva del PROPIETARIO que cede)')
print('=' * 72)

# ---------- carga (misma semantica que la familia) ----------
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
    byPlayer[r[0]].append({'cq': r[1], 'cn': r[2], 'y0': r[3], 'y1': r[4],
                           'apps': r[5] or 0, 'gol': r[6] or 0, 'ces': r[7]})

cur.execute('SELECT DISTINCT club_qid, competicion, temporada FROM plantilla')
censo = defaultdict(set)
for cq, comp, temp in cur.fetchall():
    try: y = int(str(temp)[:4])
    except (ValueError, TypeError): continue
    censo[cq].add((comp, y))

cur.execute('SELECT qid, nombre FROM player')
nomDe = dict(cur.fetchall())

def clubKey(s):
    return s['cq'] or ('nm:' + normNom(s['cn']))

def enCenso(clubQ, comp, años):
    return any((comp, y) in censo.get(clubQ, ()) for y in años)

def algunaPrimera(clubQ, años):
    añosCenso = {yy for (_c, yy) in censo.get(clubQ, ())}
    return any(y in añosCenso for y in años)

def y1fin(s):
    return s['y1'] if s['y1'] is not None else 2025

def etapas(q):
    sts = sorted(byPlayer[q], key=lambda s: (s['y0'] or 9999, s['ces']))
    linea = []
    for s in sts:
        if s['ces'] != 0 or not s['y0']: continue
        k = clubKey(s)
        fin = y1fin(s)
        if linea and linea[-1]['club'] == k and s['y0'] <= linea[-1]['y1'] + 1:
            linea[-1]['y1'] = max(linea[-1]['y1'], fin)
            linea[-1]['apps'] += s['apps']
        else:
            linea.append({'club': k, 'cn': s['cn'], 'cq': s['cq'], 'y0': s['y0'], 'y1': fin, 'apps': s['apps']})
    cesiones = [s for s in sts if s['ces'] == 1 and s['y0']]
    return linea, cesiones

def propietario(q, s):
    y1e = y1fin(s)
    best, bo = None, 0
    for t in byPlayer[q]:
        if t['ces'] == 1 or t is s or not t['y0']: continue
        ty1 = y1fin(t)
        ov = min(y1e, ty1) - max(s['y0'], t['y0']) + 1
        if ov > bo: best, bo = t, ov
    return best

ERA = lambda y: '1995-2004' if y <= 2004 else ('2005-2014' if y <= 2014 else '2015+')

# ---------- QS1. La conversion joven por direccion ----------
print('\nQS1. Cesiones de jugadores <=23 con y0 en 1995-2012 que acaban en')
print('     etapa PERMANENTE en el receptor, por direccion del flujo:')
totJ = defaultdict(int)
convJ = defaultdict(int)
dirJ = defaultdict(lambda: [0, 0])
appsConv = []
appsConvPrim = []
ejemplos = []
conversiones = []   # para QS2/QS3: (propietario key, año, jugador, datos)
for q, sts in byPlayer.items():
    if q not in birth: continue
    linea, cesiones = etapas(q)
    for s in cesiones:
        y = s['y0']
        if not (1995 <= y <= 2012): continue
        ed = y - birth[q]
        if ed > 23: continue
        era = ERA(y)
        totJ[era] += 1
        ck = clubKey(s)
        hit = None
        for ep in linea:
            if ep['club'] == ck and y <= ep['y0'] <= y + 2:
                hit = ep
                break
        p = propietario(q, s)
        dire = 'sin-propietario'
        if p is not None:
            añosL = list(range(y, min(y1fin(s), y + 1) + 1))
            primP = algunaPrimera(p['cq'], [y]) if p['cq'] else False
            primD = algunaPrimera(s['cq'], añosL) if s['cq'] else False
            if primP and primD: dire = 'intra-primera'
            elif primP and not primD: dire = 'bajada'
            elif not primP and primD: dire = 'subida'
            else: dire = 'entre-no-primera'
        dirJ[dire][0] += 1
        if hit:
            convJ[era] += 1
            dirJ[dire][1] += 1
            añosDur = max(1, hit['y1'] - hit['y0'])
            appsPorTemp = hit['apps'] / añosDur
            appsConv.append(appsPorTemp)
            # nivel de primera en la etapa convertida: el club receptor
            # comparece en el censo de primera de ALGUNA liga durante la etapa
            primEtapa = hit['cq'] and algunaPrimera(hit['cq'], list(range(hit['y0'], min(hit['y1'], hit['y0'] + 2))))
            if primEtapa: appsConvPrim.append(appsPorTemp)
            if p is not None:
                ejemplos.append((nomDe.get(q, q), ed, p['cn'], s['cn'], y, hit['apps'], hit['y1'] - hit['y0'], dire))
                conversiones.append({'prop': p['cq'] or ('nm:' + normNom(p['cn'])), 'propN': p['cn'],
                                     'y': y, 'q': q, 'ed': ed, 'dire': dire,
                                     'appsPorTemp': appsPorTemp, 'prim': bool(primEtapa),
                                     'recepN': s['cn']})
for era in ['1995-2004', '2005-2014']:
    if totJ[era]:
        print(f'     era {era}: {convJ[era]}/{totJ[era]} = {100*convJ[era]/totJ[era]:.1f}% de las cesiones jovenes convierten')
print('     direccion del flujo (solo jovenes <=23 — la poblacion del juego):')
for dire, (n, c) in sorted(dirJ.items(), key=lambda kv: -kv[1][0]):
    print(f'       {dire:18s}: {c}/{n} = {100*c/max(1,n):.1f}%')

# ---------- QS2. La frecuencia por verano desde el propietario ----------
print('\nQS2. Propietarios que pierden jovenes cedidos por conversion en un')
print('     mismo verano — distribucion 0/1/2+ (la textura que el usuario')
print('     viviria: el verano que te compran a la perla cedida):')
porPropAño = defaultdict(list)
for cv in conversiones:
    porPropAño[(cv['prop'], cv['y'])].append(cv)
dist = defaultdict(int)
for k, lst in porPropAño.items():
    dist[min(len(lst), 3)] += 1
nPares = len(porPropAño)
print(f'     pares propietario-verano con al menos una conversion: {nPares}')
for n in sorted(dist):
    print(f'       {n if n < 3 else "3+"} conversiones: {dist[n]} ({100*dist[n]/max(1,nPares):.0f}%)')
print(f'     conversiones totales medidas: {len(conversiones)} en {nPares} veranos-propietario')
print('     => si el usuario cede 1-2 jovenes por verano y la tasa joven es')
print('        la de QS1, la frecuencia honesta del ejercicio es RARA por')
print('        construccion: la mayoria de los veranos nadie ejerce nada —')
print('        la textura es el verano excepcional, no la exaccion anual.')

# ---------- QS3. La herida del vendedor ----------
print('\nQS3. La herida del vendedor — lo que el propietario pierde:')
if appsConv:
    print(f'     partidos/temporada del convertido en la etapa en propiedad: mediana {med(appsConv):.0f} | p25 {pct(appsConv,.25):.0f} | p75 {pct(appsConv,.75):.0f}')
    titulares = len([a for a in appsConv if a >= 20])
    print(f'     convertidos que rinden 20+ partidos/temp (titular real): {titulares}/{len(appsConv)} = {100*titulares/len(appsConv):.0f}%')
if appsConvPrim:
    print(f'     de los convertidos en club de primera ({len(appsConvPrim)}): mediana {med(appsConvPrim):.0f} partidos/temp')
heridaGrande = [cv for cv in conversiones if cv['appsPorTemp'] >= 20 and cv['prim']]
print(f'     la herida plena (titular de primera perdido): {len(heridaGrande)}/{len(conversiones)} = {100*len(heridaGrande)/max(1,len(conversiones)):.0f}% de las conversiones')
print('     casos de la era en la direccion del juego (propietario fuerte ->')
print('     destino debil: bajada o intra), ordenados por apps en propiedad:')
casosDir = [e for e in ejemplos if e[7] in ('bajada', 'intra-primera', 'entre-no-primera') and e[6] >= 2]
for e in sorted(casosDir, key=lambda z: -z[5])[:14]:
    print('      ', e[:7])

# ---------- QS4. El volumen que toca La Liga, lado propietario ----------
print('\nQS4. Volumen por verano en el censo que toca La Liga, desde el')
print('     propietario (la frecuencia de textura del mundo del juego):')
porAño = defaultdict(int)
cesAño = defaultdict(int)
for q, sts in byPlayer.items():
    if q not in birth: continue
    linea, cesiones = etapas(q)
    for s in cesiones:
        y = s['y0']
        if not (1995 <= y <= 2012): continue
        if y - birth[q] > 23: continue
        if not s['cq']: continue
        p = propietario(q, s)
        tocaLL = enCenso(s['cq'], 'ESP-LL', [y]) or (p is not None and p['cq'] and enCenso(p['cq'], 'ESP-LL', [y]))
        if not tocaLL: continue
        cesAño[y] += 1
        ck = clubKey(s)
        if any(ep['club'] == ck and y <= ep['y0'] <= y + 2 for ep in linea):
            porAño[y] += 1
tC = sum(cesAño[y] for y in range(1995, 2013))
tV = sum(porAño[y] for y in range(1995, 2013))
print(f'     cesiones jovenes tocando La Liga 1995-2012: {tC} ({tC/18:.1f}/verano); convertidas: {tV} ({tV/18:.1f}/verano, {100*tV/max(1,tC):.1f}%)')

print('\nFIN BLOQUE A — lectura de diseño:')
print('  · QS1 decide si la conversion en la direccion del juego (propietario')
print('    fuerte -> destino debil) existe a magnitud o es rareza — sin censo')
print('    honesto en esa direccion la pieza se documenta y se salta.')
print('  · QS2 da la frecuencia por verano: la textura honesta del ejercicio.')
print('  · QS3 mide la herida: si el convertido no rinde, la pieza no tiene')
print('    decision que proteger; si rinde de titular, la proteccion del')
print('    usuario es el centro del diseño.')
print('  · QS4 calibra la puerta hash del ejercicio para que el mundo tenga')
print('    la frecuencia de la era sin convertir la cesion en trampa.')
