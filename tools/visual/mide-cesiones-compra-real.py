# -*- coding: utf-8 -*-
"""mide-cesiones-compra-real.py — BLOQUE A del instrumento de medición de la
   PIEZA ECONÓMICA DEL PRÉSTAMO (fees de cesión, opciones de compra y la
   recompra del grande — la pieza que los slices 16/17/20 dejaron fuera de
   v1). NO es un smoke ni toca el juego: es la sonda de evidencia REAL que
   alimenta el diseño cerrado, siguiendo el protocolo del tronco (medición
   con instrumento versionado -> diseño cerrado documentado ->
   implementación solo si la evidencia lo sostiene).

   Las preguntas de diseño que responde:

   · Q0 — ¿PUEDE esta fuente medir fees? (censo honesto de la evidencia:
     pcf7.db no tiene ni una sola columna económica — si no hay censo se
     documenta y el diseño no inventa magnitudes).
   · Q1 — LA CONVERSIÓN (la opción de compra real de la era): ¿qué fracción
     de las cesiones acaba en etapa PERMANENTE del jugador en el mismo club
     receptor? El patrón Eto'o/Mallorca: cesión 2000 (cesion=1) y etapa en
     propiedad 2000-2004 (cesion=0) — directamente observable en la
     trayectoria. Por era, por edad (el censo joven del juego, <=23) y por
     dirección (intra-primera vs bajada de división). Y la textura de la
     conversión: ¿juega el convertido (mediana de partidos en la etapa en
     propiedad) o es papel?
   · Q2 — LA CADENA (la prueba extendida): cesiones repetidas al MISMO club
     — ¿existen a magnitud, y convierten más o menos que la cesión simple?
     El destino final de los cedidos repetidos es la pregunta clave del
     relevo.
   · Q3 — LA RECOMPRA DEL GRANDE: el chico vendido en propiedad que VUELVE
     al club que lo formó dentro de 1-4 años (la textura del mecanismo —
     la fuente no distingue cláusula de refichaje simple y se documenta;
     lo que importa es si el retorno del vendido joven existe a magnitud).
   · Q4 — el volumen en La Liga: conversiones por temporada en el censo
     ESP-LL — la frecuencia de textura que el juego reproduciría.

   Fuente: tools/db/pcf7.db — la base de datos de verdad del proyecto, la
   misma semántica verificada de mide-cesiones-real.py (slice 13) y
   mide-cesiones-segunda-real.py (slice 20). La identificación de clubes
   usa club_qid con caída a club_nombre normalizado (11.5k filas sin qid,
   el 2.3% — el sesgo se documenta, no invalida las magnitudes).

   Uso: python tools/visual/mide-cesiones-compra-real.py  (lo invoca el
   propio instrumento mide-cesiones-compra.mjs; puede ejecutarse suelto)."""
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
print('BLOQUE A — la pieza económica del préstamo en la evidencia real')
print('(pcf7.db, era 1995-2014 — la familia de las mediciones 13/20)')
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

# ---------- preproceso por jugador: etapas permanentes FUSIONADAS ----------
# Las filas ces=0 en el mismo club pueden venir partidas por mitades de
# temporada (artefacto de cobertura); se fusionan en etapas continuas si
# se solapan o son adyacentes (gap <= 1 año). Las cesiones nunca se fusionan.
def etapas(q):
    """La línea temporal de etapas PERMANENTES fusionadas en orden de
       arranque: las filas consecutivas en el mismo club que se solapan o
       son adyacentes (gap <= 1 año) son una sola etapa — artefactos de
       cobertura por mitades de temporada. Dos ventanas separadas en el
       mismo club con otra etapa en medio NO se fusionan: son la vuelta
       real (la recompra visible). Las cesiones van aparte, sin fusionar."""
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
    """El club dueño durante la cesión: la etapa permanente que más se
       solapa con ella (semántica heredada de los instrumentos 13/20)."""
    y1e = y1fin(s)
    best, bo = None, 0
    for t in byPlayer[q]:
        if t['ces'] == 1 or t is s or not t['y0']: continue
        ty1 = y1fin(t)
        ov = min(y1e, ty1) - max(s['y0'], t['y0']) + 1
        if ov > bo: best, bo = t, ov
    return best

ERA = lambda y: '1995-2004' if y <= 2004 else ('2005-2014' if y <= 2014 else '2015+')

# ---------- Q0. El censo honesto: ¿puede esta fuente medir fees? ----------
print('\nQ0. Censo honesto de la fuente — columnas económicas de pcf7.db:')
cols_total = []
for t in ['club', 'plantilla', 'player', 'stats', 'trayectoria', 'medias']:
    cols = [c[1] for c in cur.execute(f'PRAGMA table_info({t})')]
    cols_total += cols
eco = [c for c in cols_total if any(k in c.lower() for k in ['fee', 'precio', 'price', 'money', 'valor', 'coste', 'wage', 'traspaso'])]
print(f'    columnas con datos económicos en TODA la base: {eco or "NINGUNA"}')
print('    => la incidencia de fees NO es medible en esta fuente: la cesión')
print('       se registra como hecho deportivo sin rastro económico. El')
print('       diseño documenta el hueco y NO inventa magnitudes de fee.')

# ---------- Q1. LA CONVERSIÓN — la cesión que acaba en propiedad ----------
print('\nQ1. Cesiones con y0 en 1995-2012 (ventana limpia: 2+ años de')
print('    observación posterior dentro de la era) que acaban en etapa')
print('    PERMANENTE del jugador en el MISMO club receptor:')
tot = defaultdict(int)      # era -> n cesiones
conv = defaultdict(int)     # era -> n convertidas
totJ = defaultdict(int)     # era -> n cesiones jóvenes (<=23)
convJ = defaultdict(int)
appsConv = []
timing = []
ejemplos = []
dirStats = defaultdict(lambda: [0, 0])   # dirección -> [n, convertidas]
for q, sts in byPlayer.items():
    linea, cesiones = etapas(q)
    for s in cesiones:
        y = s['y0']
        if not (1995 <= y <= 2012): continue
        era = ERA(y)
        tot[era] += 1
        ed = (y - birth[q]) if q in birth else None
        joven = ed is not None and ed <= 23
        if joven: totJ[era] += 1
        # conversión: etapa permanente en el mismo club empezando en [y, y+2]
        ck = clubKey(s)
        hit = None
        for ep in linea:
            if ep['club'] == ck and y <= ep['y0'] <= y + 2:
                hit = ep
                break
        # dirección respecto al propietario
        p = propietario(q, s)
        dire = 'sin-propietario'
        if p is not None:
            añosL = list(range(y, min(y1fin(s), y + 1) + 1))
            primP = algunaPrimera(p['cq'] if p['cq'] else clubKey(p), [y]) if p['cq'] else False
            primD = algunaPrimera(s['cq'], añosL) if s['cq'] else False
            if primP and primD: dire = 'intra-primera'
            elif primP and not primD: dire = 'bajada'
            elif not primP and primD: dire = 'subida'
            else: dire = 'entre-no-primera'
        dirStats[dire][0] += 1
        if hit:
            conv[era] += 1
            if joven: convJ[era] += 1
            dirStats[dire][1] += 1
            añosDur = max(1, hit['y1'] - hit['y0'])
            appsConv.append(hit['apps'] / añosDur)
            timing.append(hit['y0'] - y)
            if joven and len(ejemplos) < 400 and p is not None:
                ejemplos.append((nomDe.get(q, q), ed, p['cn'], s['cn'], y, hit['apps'], hit['y1'] - hit['y0']))
for era in ['1995-2004', '2005-2014']:
    if tot[era]:
        print(f'    era {era}: {conv[era]}/{tot[era]} = {100*conv[era]/tot[era]:.1f}% convierten'
              f'   | jóvenes <=23: {convJ[era]}/{totJ[era]} = {100*convJ[era]/max(1,totJ[era]):.1f}%')
print(f'    dirección del flujo convertido (jóvenes y no, era completa):')
for dire, (n, c) in sorted(dirStats.items(), key=lambda kv: -kv[1][0]):
    print(f'      {dire:20s}: {c}/{n} = {100*c/max(1,n):.1f}%')
if appsConv:
    print(f'    el convertido JUEGA en la etapa en propiedad: mediana {med(appsConv):.0f} partidos/temp | p25 {pct(appsConv,.25):.0f} | p75 {pct(appsConv,.75):.0f}')
    print(f'    timing de la conversión (años desde el inicio de la cesión): mediana {med(timing):.0f} | el {100*len([t for t in timing if t <= 1])/len(timing):.0f}% arranca en 0-1 años')
print('    casos de la era (nombre, edad, propietario -> receptor, año, apps en propiedad, años de etapa):')
for e in sorted([x for x in ejemplos if x[6] >= 2], key=lambda z: -z[5])[:14]:
    print('     ', e)

# ---------- Q2. LA CADENA — cesiones repetidas al mismo club ----------
print('\nQ2. Cesiones repetidas al MISMO club (la prueba extendida) y su')
print('    destino final — la pregunta clave del relevo:')
jugConCadena = 0
jugConCesion = 0
cadenaConvierte = 0
simpleConvierte = 0
nCadenas = 0
nSimples = 0
ejCadena = []
for q, sts in byPlayer.items():
    linea, cesiones = etapas(q)
    cesEra = [s for s in cesiones if 1995 <= s['y0'] <= 2012]
    if not cesEra: continue
    jugConCesion += 1
    porClub = defaultdict(int)
    for s in cesEra: porClub[clubKey(s)] += 1
    tieneCadena = any(v >= 2 for v in porClub.values())
    if tieneCadena: jugConCadena += 1
    # destino final por jugador: ¿acabó en propiedad en el club de la cadena?
    for ck, nces in porClub.items():
        hit = any(ep['club'] == ck for ep in linea)
        if nces >= 2:
            nCadenas += 1
            if hit: cadenaConvierte += 1
        else:
            nSimples += 1
            if hit: simpleConvierte += 1
        if nces >= 2 and hit and len(ejCadena) < 10:
            ep = [e for e in linea if e['club'] == ck][0]
            nomClub = ep['cn']
            p0 = propietario(q, cesEra[0])
            ejCadena.append((nomDe.get(q, q), nces, p0['cn'] if p0 else '?', nomClub, cesEra[0]['y0'], ep['apps']))
print(f'    jugadores con alguna cesión en la era: {jugConCesion}; con cadena al mismo club: {jugConCadena} ({100*jugConCadena/jugConCesion:.1f}%)')
print(f'    conversión tras CADENA: {cadenaConvierte}/{nCadenas} = {100*cadenaConvierte/max(1,nCadenas):.1f}%  | tras cesión simple: {simpleConvierte}/{nSimples} = {100*simpleConvierte/max(1,nSimples):.1f}%')
if ejCadena:
    print('    casos de cadena convertida (nombre, n cesiones, propietario -> receptor, año 1ª, apps en propiedad):')
    for e in ejCadena: print('     ', e)

# ---------- Q3. LA RECOMPRA — el vendido joven que vuelve ----------
print('\nQ3. El chico vendido EN PROPIEDAD por un club de primera que VUELVE')
print('    al mismo club dentro de 1-4 años (la textura recompra; la fuente')
print('    no distingue cláusula de refichaje — se documenta):')
salidas = 0
vueltas = 0
ejRec = []
for q, sts in byPlayer.items():
    linea, cesiones = etapas(q)
    if len(linea) < 3: continue     # hace falta A -> B -> A
    for i in range(len(linea) - 2):
        a = linea[i]
        finA = a['y1']
        if finA >= 2025: continue
        ed = (finA - birth[q]) if q in birth else None
        if ed is None or ed > 23: continue
        if not a['cq'] or not algunaPrimera(a['cq'], [finA - 1, finA]): continue
        # la salida: otra etapa en otro club arranca dentro de [finA-1, finA+1]
        b = linea[i + 1]
        if b['club'] == a['club']: continue
        if not (finA - 1 <= b['y0'] <= finA + 1): continue
        if not (1995 <= finA <= 2014): continue
        salidas += 1
        # la vuelta: una etapa posterior en A arrancando dentro de [finA+1, finA+4]
        vuelta = None
        for ep in linea[i + 2:]:
            if ep['club'] == a['club'] and finA + 1 <= ep['y0'] <= finA + 4:
                vuelta = ep
                break
        if vuelta:
            vueltas += 1
            if len(ejRec) < 14:
                ejRec.append((nomDe.get(q, q), ed, a['cn'], b['cn'], finA, vuelta['y0']))
print(f'    salidas en propiedad de <=23 desde club de primera (era): {salidas}')
print(f'    vuelven al club de origen en 1-4 años: {vueltas} = {100*vueltas/max(1,salidas):.1f}%')
if ejRec:
    print('    casos (nombre, edad al salir, origen -> destino, año salida, año vuelta):')
    for e in ejRec: print('     ', e)

# ---------- Q4. El volumen en La Liga — la frecuencia de textura ----------
print('\nQ4. Volumen de conversiones tocando el censo ESP-LL por temporada')
print('    (la frecuencia que el juego reproduciría en su mundo):')
porAño = defaultdict(int)
cesAño = defaultdict(int)
for q, sts in byPlayer.items():
    linea, cesiones = etapas(q)
    for s in cesiones:
        y = s['y0']
        if not (1995 <= y <= 2012): continue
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
print(f'    cesiones tocando La Liga 1995-2012: {tC} ({tC/18:.1f}/verano); convertidas: {tV} ({tV/18:.1f}/verano, {100*tV/max(1,tC):.1f}%)')

print('\nFIN BLOQUE A — lectura de diseño:')
print('  · Q0 decide si el fee simple puede tener gramática de magnitud real')
print('    medida o queda documentado como hueco de fuente (no inventar).')
print('  · Q1/Q2 deciden si la opción de compra es mecanismo de la era a')
print('    magnitud (la conversión existe y el convertido juega) o rareza.')
print('  · Q3 decide si la recompra del grande es textura de la era o no.')
print('  · Q4 da la frecuencia de textura para calibrar la presencia en el')
print('    mundo del juego sin saturar la economía viva.')
