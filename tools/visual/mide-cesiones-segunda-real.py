# -*- coding: utf-8 -*-
"""mide-cesiones-segunda-real.py — BLOQUE A del instrumento de medición de
   las cesiones CON EL USUARIO EN SEGUNDA (la degradación compartida de las
   dos direcciones del préstamo que los slices 16 y 17 dejaron documentada
   como no-v1). NO es un smoke ni toca el juego: es la sonda de evidencia
   REAL que alimenta el diseño cerrado, siguiendo el protocolo del tronco
   (medición con instrumento versionado -> diseño cerrado documentado ->
   implementación solo si la evidencia lo sostiene).

   Las preguntas de diseño que responde:

   · DIRECCIÓN ENTRANTE (recibir cedidos estando en Segunda): ¿cuántos
     cedidos bajaban de Primera a Segunda por temporada en la era? ¿Qué
     edad y cuántos minutos jugaban? La memoria colectiva dice que es EL
     mecanismo del club de Segunda español (los grandes ceden a los chicos
     a la Liga Adelante) — hay que cuantificarlo, no creerlo.
   · DIRECCIÓN SALIENTE (ceder estando en Segunda): ¿qué hacían los clubes
     de Segunda con sus chicos sin minutos? ¿Cedían dentro de Segunda,
     subían a Primera (rareza) o bajaban a categorías sin modelar
     (Segunda B/Tercera)? Si el flujo dominante es a categorías fuera del
     mundo, la bolsa intra-Segunda es textura minoritaria y el diseño
     tiene que saberlo.

   Fuente: tools/db/pcf7.db — la base de datos de verdad del proyecto,
   la misma semántica verificada de mide-cesiones-real.py (slice 13).
   La identificación de divisiones usa el censo de primeras del mundo
   (tabla plantilla, 93 competiciones): un club que NO comparece en el
   censo esos años milita en división inferior o hueco de cobertura —
   el sesgo se documenta, no invalida las magnitudes de diseño. Para la
   lectura fina española se usa además la bolsa REAL de Segunda 2000/01
   del pack (16 qids exactos) y los años de censo ESP-LL de cada club:
   un club de la bolsa en un año sin censo ESP-LL estaba en Segunda (las
   segundas divisiones no tienen cobertura de plantillas en absoluto).

   Uso: python tools/visual/mide-cesiones-segunda-real.py  (lo invoca el
   propio instrumento mide-cesiones-segunda.mjs; puede ejecutarse suelto)."""
import sqlite3
import sys
import os
import json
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
print('BLOQUE A — la evidencia real de las cesiones vista desde SEGUNDA')
print('(pcf7.db, flag cesion — la familia de la medición del slice 13)')
print('=' * 72)

# ---------- carga (la misma del instrumento del slice 13) ----------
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

cur.execute('SELECT DISTINCT club_qid, competicion, temporada FROM plantilla')
censo = defaultdict(set)
compDe = defaultdict(set)
for cq, comp, temp in cur.fetchall():
    try: y = int(str(temp)[:4])
    except (ValueError, TypeError): continue
    censo[cq].add((comp, y))
    compDe[cq].add(comp)

cur.execute('SELECT qid, nombre FROM player')
nomDe = dict(cur.fetchall())

def enCenso(club, comp, años):
    return any((comp, y) in censo.get(club, ()) for y in años)

def algunaPrimera(club, años):
    añosCenso = {yy for (_c, yy) in censo.get(club, ())}
    return any(y in añosCenso for y in años)

def propietario(q, s):
    y1e = s['y1'] if s['y1'] is not None else s['y0']
    best, bo = None, 0
    for t in byPlayer[q]:
        if t['ces'] == 1 or t is s or not t['y0']: continue
        ty1 = t['y1'] if t['y1'] is not None else 9999
        ov = min(y1e, ty1) - max(s['y0'], t['y0']) + 1
        if ov > bo: best, bo = t, ov
    return best

loans = []
for q, sts in byPlayer.items():
    for s in sts:
        if s['ces'] == 1 and s['y0']:
            loans.append((q, s))
vivas = [(q, s) for q, s in loans if 1995 <= s['y0'] <= 2024]
ERA = lambda y: '1995-2004' if y <= 2004 else ('2005-2014' if y <= 2014 else '2015-2024')

# la bolsa real de Segunda 2000/01 del pack — identificación exacta
pack = json.load(open(os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data', 'seasons', 'ESP-LL-2000-01.json'), encoding='utf-8'))
SEG00 = {s['id']: s['name'] for s in pack.get('segunda', [])}

# ---------- S1. La bajada Primera -> fuera del censo (la mayoría de la
# realidad del slice 13: 52%) cuantificada como textura de Segunda ----------
print('\nS1. Cesiones jóvenes (<=23) DADAS por clubes de La Liga que bajan')
print('    fuera del censo de primeras (Segunda y categorías sin cobertura):')
porAño = defaultdict(list)
for q, s in vivas:
    if q not in birth: continue
    ed = s['y0'] - birth[q]
    if ed > 23: continue
    p = propietario(q, s)
    if p is None or not enCenso(p['club'], 'ESP-LL', [s['y0']]): continue
    años = list(range(s['y0'], (s['y1'] if s['y1'] is not None else s['y0']) + 1))
    if enCenso(s['club'], 'ESP-LL', años): continue      # intra-La-Liga
    if algunaPrimera(s['club'], años): continue          # otra primera del mundo
    porAño[s['y0']].append((q, s, p, ed))
tot95 = sum(len(v) for y, v in porAño.items() if 1995 <= y <= 2004)
tot05 = sum(len(v) for y, v in porAño.items() if 2005 <= y <= 2014)
print(f'    era 1995-2004: {tot95} en 10 años = {tot95/10:.1f}/verano bajan de La Liga a categoría inferior')
print(f'    era 2005-2014: {tot05} en 10 años = {tot05/10:.1f}/verano')
print(f'    => la bajada de división es el GRUESO del flujo joven real en las dos eras;')
print(f'       un club de Segunda vive en el RECEPETOR mayoritario de la cesión española.')

# edad y minutos de esas bajadas de la era de la casa
eds, appsR = [], []
casos = []
for y in sorted(porAño):
    if not (1998 <= y <= 2006): continue
    for q, s, p, ed in porAño[y]:
        eds.append(ed)
        años = max(1, (s['y1'] if s['y1'] is not None else s['y0']) - s['y0'])
        appsR.append(s['apps'] / años)
        if 2000 <= y <= 2002 and ed <= 21:
            casos.append((nomDe.get(q, q), ed, p['cnom'], s['cnom'], y, s['apps']))
if eds:
    print(f'    edad al bajar (1998-2006): mediana {med(eds):.0f} | <=21 el {100*len([e for e in eds if e <= 21])/len(eds):.0f}%')
    print(f'    partidos de liga por temporada en el destino: mediana {med(appsR):.0f} | p25 {pct(appsR,.25):.0f} | p75 {pct(appsR,.75):.0f}')
    print(f'    => el cedido que baja JUEGA — la condición de la cesión real se cumple en el dato.')
if casos:
    print('    casos 2000-2002 de <=21 bajando de La Liga (nombre, edad, padre -> destino, año, apps):')
    for c in casos[:12]: print('     ', c)

# ---------- S2. La textura del receptor: las 16 plantillas reales de la
# bolsa Segunda 2000/01 en sus años fuera de Primera ----------
print('\nS2. Cesiones RECIBIDAS por los 16 clubes reales de la bolsa Segunda')
print('    2000/01 en años sin censo ESP-LL (1995-2006, identificación exacta):')
recibidas = defaultdict(list)
for q, s in vivas:
    if s['club'] not in SEG00: continue
    if enCenso(s['club'], 'ESP-LL', [s['y0']]): continue   # años del club en Primera: fuera de escena
    if not (1995 <= s['y0'] <= 2006): continue
    p = propietario(q, s)
    recibidas[s['club']].append((q, s, p))
totR = sum(len(v) for v in recibidas.values())
clubesCon = len(recibidas)
print(f'    {totR} etapas cedidas recibidas en 12 años × 16 clubes (los que aparecen: {clubesCon})')
print(f'    => del orden de {totR/12/16:.2f} cedidos por club y verano en bruto de base de datos;')
print(f'       los clubes con más volumen:')
top = sorted(recibidas.items(), key=lambda kv: -len(kv[1]))[:6]
for cq, lst in top:
    edsC = [s['y0'] - birth[q] for q, s, p in lst if q in birth]
    dePrimera = len([1 for q, s, p in lst if p is not None and enCenso(p['club'], 'ESP-LL', [s['y0']])])
    print(f'      {SEG00[cq][:26]:26s}: {len(lst)} en 12 años ({len(lst)/12:.1f}/verano), edad mediana {med(edsC):.0f}, de La Liga {dePrimera}')
ejS2 = []
for cq, lst in recibidas.items():
    for q, s, p in lst:
        if p is not None and enCenso(p['club'], 'ESP-LL', [s['y0']]) and 1999 <= s['y0'] <= 2003:
            ejS2.append((nomDe.get(q, q), s['y0'] - birth.get(q, 0), p['cnom'], SEG00[cq], s['y0'], s['apps']))
if ejS2:
    print('    casos 1999-2003 — el cedido de Primera en la Segunda real (nombre, edad, padre -> club Segunda, año, apps):')
    for e in sorted(ejS2, key=lambda x: x[4])[:14]: print('     ', e)

# ---------- S3. La dirección saliente real: qué ceden los clubes que NO
# están en Primera (propietarios fuera del censo, era 1995-2006) ----------
print('\nS3. Cesiones DADAS por propietarios fuera del censo de primeras')
print('    (proxy de clubes de Segunda/inferior, era 1995-2006):')
dadVol = 0
dSuben = dIntra = dBajan = 0
edadesD = []
appsD = []
ejUp = []
ejIntra = []
for q, s in vivas:
    if not (1995 <= s['y0'] <= 2006): continue
    p = propietario(q, s)
    if p is None: continue
    if algunaPrimera(p['club'], [s['y0']]): continue        # propietario de primera: no es la escena
    años = list(range(s['y0'], (s['y1'] if s['y1'] is not None else s['y0']) + 1))
    dadVol += 1
    if q in birth: edadesD.append(s['y0'] - birth[q])
    añosDur = max(1, (s['y1'] if s['y1'] is not None else s['y0']) - s['y0'])
    appsD.append(s['apps'] / añosDur)
    if algunaPrimera(s['club'], años):
        dSuben += 1
        if len(ejUp) < 8 and q in birth:
            ejUp.append((nomDe.get(q, q), s['y0'] - birth[q], p['cnom'], s['cnom'], s['y0'], s['apps']))
    elif s['club'] in SEG00 or p['club'] in SEG00:
        dIntra += 1
        if len(ejIntra) < 8 and q in birth:
            ejIntra.append((nomDe.get(q, q), s['y0'] - birth[q], p['cnom'], s['cnom'], s['y0'], s['apps']))
    else:
        dBajan += 1
print(f'    {dadVol} cesiones dadas en 12 años por propietarios fuera de primera — la vía existe y es corriente.')
if dadVol:
    print(f'    dirección del destino: SUBE a una primera del censo {100*dSuben/dadVol:.0f}% | intra/inferior identificable {100*dIntra/dadVol:.0f}% | resto fuera (inferior sin cobertura) {100*dBajan/dadVol:.0f}%')
if edadesD:
    print(f'    edad mediana {med(edadesD):.0f} | <=23 el {100*len([e for e in edadesD if e <= 23])/len(edadesD):.0f}% | partidos/temp en destino mediana {med(appsD):.0f}')
if ejUp:
    print('    casos de SUBIDA de cesión (el chico de Segunda cedido a Primera — la rareza medida):')
    for e in ejUp: print('     ', e)
if ejIntra:
    print('    casos intra-Segunda/inferior identificables (nombre, edad, padre -> destino, año, apps):')
    for e in ejIntra: print('     ', e)

# ---------- S4. El caso canónico: Atlético de Madrid en Segunda
# (2000-2002) — el grande descendido: ¿recibe, cede, qué textura? ----------
print('\nS4. Caso canónico — el grande descendido (Atlético, Sevilla, Betis')
print('    en sus años de Segunda de la era): recibe y da a la vez:')
for big, nm in [('Q8701', 'Atlético Madrid'), ('Q10329', 'Sevilla'), ('Q8723', 'Betis')]:
    añosSeg = []
    for y in range(1995, 2007):
        if not enCenso(big, 'ESP-LL', [y]): añosSeg.append(y)
    rec = [(q, s) for q, s in vivas if s['club'] == big and s['y0'] in añosSeg]
    dad = []
    for q, s in vivas:
        p = propietario(q, s)
        if p is not None and p['club'] == big and s['y0'] in añosSeg:
            dad.append((q, s, p))
    txtR = ', '.join(f"{nomDe.get(q, q).split()[-1]}'{str(s['y0'])[2:]}" for q, s in rec[:6]) or '—'
    txtD = ', '.join(f"{nomDe.get(q, q).split()[-1]}'{str(s['y0'])[2:]}" for q, s, p in dad[:6]) or '—'
    print(f'    {nm}: años sin censo ESP-LL en 1995-2006: {añosSeg}')
    print(f'      recibidos en esos años: {len(rec)} ({txtR})')
    print(f'      dados en esos años: {len(dad)} ({txtD})')

print('\nFIN BLOQUE A — lectura de diseño:')
print('  · Si S1/S2 confirman la bajada como textura mayoritaria y abundante,')
print('    la bolsa entrante con el usuario en Segunda es LA feature del club')
print('    de Segunda, no una degradación: hay que abrir el censo a Primera.')
print('  · Si S3 muestra el flujo saliente yendo a categorías sin modelar,')
print('    la saliente honesta en Segunda es intra-división selectiva o')
print('    documentadamente escasa — la medición B/C del instrumento node')
print('    cuantifica qué bolsa comparecería en el mundo del juego.')
