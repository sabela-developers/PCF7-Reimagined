# -*- coding: utf-8 -*-
"""mide-cesiones-real.py — BLOQUE A del instrumento de medición de la deuda
   de cesiones (tronco mundo-vivo, deuda del slice 10: los <=21 no se mueven
   porque la vía real de esos movimientos es la cesión, que el juego no
   modela). NO es un smoke ni toca el juego: es la sonda de evidencia REAL
   que alimenta el diseño cerrado, siguiendo el protocolo del tronco
   (medición con instrumento versionado -> diseño cerrado documentado ->
   implementación solo si la evidencia lo sostiene).

   Fuente: tools/db/pcf7.db — la base de datos de verdad del proyecto.
   La tabla trayectoria lleva el flag cesion (1 = cesión) cosechado de las
   fichas de Wikipedia, con apps y goles de liga por etapa. Es evidencia
   directa, no inferida — mucho mejor que el patrón A->B->A de los packs.

   Semántica verificada de los datos (muestra manual 2026-12-12):
   · y0/y1 son años civiles de la etapa (2001-2002 ~ las temporadas que
     arrancan en 2001 y acaban en 2002); y1 NULL = etapa en curso.
   · Las cesiones se solapan con la etapa del club propietario (Iván Pérez:
     Deportivo 1999-2004 con Numancia 2001 y Leganés 2001-2002 en cesión
     dentro del intervalo). El club propietario se infiere por el solape.
   · apps son partidos de LIGA de la etapa entera (la tabla de carrera
     estándar de Wikipedia).

   Simplificaciones documentadas (ninguna invalida las magnitudes, que es
   lo que el diseño necesita):
   · La edad al cederse se computa y0 - año de nacimiento (+-1 por el mes —
     no importa: las bandas de diseño son de 2-3 años).
   · Etapas con y1 NULL quedan censuradas: cuentan en volumen y edad pero
     no en duración ni desenlace.
   · El "club propietario" es la etapa no-cesión del mismo jugador con
     mayor solape temporal; si no hay (casos raros de cesión desde club
     que ya lo cedió, o datos incompletos) la cesión entra igualmente en
     volumen/edad/minutos pero no en dirección ni desenlace.
   · "vuelta" = la etapa del propietario sigue viva tras el fin de la
     cesión (continuidad de propiedad, no necesariamente que juegue —
     Aganzo encadena cesiones así). "conversión" = etapa no-cesión en el
     club de destino arrancando dentro del año siguiente al fin.
   · La dirección usa la tabla plantilla como censo de clubes de primera
     división del mundo por temporada: intra-liga = mismo código de
     competición en los años del préstamo; otra-primera = cualquier otra
     competición del censo; fuera = el club cedente no aparece (divisiones
     inferiores o huecos de cobertura — el sesgo se documenta).

   Uso: python tools/visual/mide-cesiones-real.py  (lo invoca el propio
   instrumento mide-cesiones.mjs; puede ejecutarse suelto)."""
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
print('BLOQUE A — la evidencia real de las cesiones (pcf7.db, flag cesion)')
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
compDe = defaultdict(set)   # club -> comps en las que ha estado
for cq, comp, temp in cur.fetchall():
    try: y = int(str(temp)[:4])
    except (ValueError, TypeError): continue
    censo[cq].add((comp, y))
    compDe[cq].add(comp)

def enCenso(club, comp, años):
    """el club milita en la comp dada alguno de los años dados"""
    return any((comp, y) in censo.get(club, ()) for y in años)

def algunaPrimera(club, años):
    """el club aparece en el censo de primeras alguno de los años dados"""
    añosCenso = {yy for (_c, yy) in censo.get(club, ())}
    return any(y in añosCenso for y in años)

# ---------- universo ----------
loans = []
for q, sts in byPlayer.items():
    for s in sts:
        if s['ces'] == 1 and s['y0']:
            loans.append((q, s))
print(f'\nA0. Cobertura: {len(rows)} etapas, {len(byPlayer)} jugadores con trayectoria;')
print(f'    {len(loans)} etapas de cesión de {len(set(q for q,_ in loans))} jugadores distintos.')
jconces = len(set(q for q, sts in byPlayer.items() if any(s["ces"] == 1 for s in sts)))
print(f'    {jconces} jugadores cedidos alguna vez = {100*jconces/len(byPlayer):.1f}% de todos los futbolistas con trayectoria.')

ERA = lambda y: '1995-2004' if y <= 2004 else ('2005-2014' if y <= 2014 else '2015-2024')
vivas = [(q, s) for q, s in loans if 1995 <= s['y0'] <= 2024]

# ---------- A1 edad ----------
edades = [s['y0'] - birth[q] for q, s in vivas if q in birth]
print(f'\nA1. Edad al arrancar la cesión (n={len(edades)} con nacimiento conocido, era 1995-2024):')
for banda, lo, hi in [('<=18', 0, 18), ('19', 19, 19), ('20', 20, 20), ('21', 21, 21),
                      ('22', 22, 22), ('23', 23, 23), ('24', 24, 24), ('25', 25, 25), ('26+', 26, 99)]:
    n = len([e for e in edades if lo <= e <= hi])
    print(f'    {banda}: {100*n/len(edades):.1f}%', end='')
print()
men21 = len([e for e in edades if e <= 21]) / len(edades)
men23 = len([e for e in edades if e <= 23]) / len(edades)
print(f'    => <=21: {100*men21:.1f}% | <=23: {100*men23:.1f}% | mediana {med(edades):.0f} años')

# ---------- A2 duración ----------
# semántica verificada: la cesión «2001-2002» es UNA temporada (la temporada
# cruza dos años civiles); «2001-2001» es la corta de invierno o la de una
# temporada dentro de un año civil. temporadas = max(1, y1-y0).
dur = []
cens = 0
for q, s in vivas:
    if s['y1'] is None: cens += 1
    else: dur.append((s['y1'] - s['y0'], s['y0'] == s['y1']))
corta = len([d for d, c in dur if c])
n1 = len([d for d, c in dur if d == 1])
n2 = len([d for d, c in dur if d == 2])
n3 = len([d for d, c in dur if d >= 3])
print(f'\nA2. Duración de la cesión en temporadas (n={len(dur)}, censuradas en curso: {cens}):')
print(f'    corta de invierno (y0==y1): {100*corta/len(dur):.1f}% | 1 temporada: {100*n1/len(dur):.1f}% | 2 temporadas: {100*n2/len(dur):.1f}% | 3+: {100*n3/len(dur):.1f}%')

# ---------- A3 minutos ----------
def rate(s):
    y1e = s['y1'] if s['y1'] is not None else s['y0']
    años = max(1, y1e - s['y0'])   # «2001-2002» = UNA temporada
    return s['apps'] / años

def propietario(q, s):
    """etapa no-cesión del mismo jugador con mayor solape con la cesión"""
    y1e = s['y1'] if s['y1'] is not None else s['y0']
    best, bo = None, 0
    for t in byPlayer[q]:
        if t['ces'] == 1 or t is s or not t['y0']: continue
        ty1 = t['y1'] if t['y1'] is not None else 9999
        ov = min(y1e, ty1) - max(s['y0'], t['y0']) + 1
        if ov > bo: best, bo = t, ov
    return best

appsCed, appsCedJoven = [], []
pares = []   # (apps/año en el padre durante su etapa, apps/año en la cesión)
for q, s in vivas:
    r = rate(s)
    appsCed.append(r)
    ed = s['y0'] - birth.get(q, 0) if q in birth else None
    if ed is not None and ed <= 21: appsCedJoven.append(r)
    p = propietario(q, s)
    if p is not None:
        añosP = max(1, (p['y1'] if p['y1'] is not None else 2025) - p['y0'])
        pares.append((p['apps'] / añosP, r, ed))
print(f'\nA3. Minutos (partidos de liga por temporada):')
print(f'    DURANTE la cesión: mediana {med(appsCed):.0f} | p25 {pct(appsCed,.25):.0f} | p75 {pct(appsCed,.75):.0f} | media {sum(appsCed)/len(appsCed):.1f} (n={len(appsCed)})')
if appsCedJoven:
    print(f'    cesiones de <=21: mediana {med(appsCedJoven):.0f} | p25 {pct(appsCedJoven,.25):.0f} | p75 {pct(appsCedJoven,.75):.0f} (n={len(appsCedJoven)})')
pj = [(a, b) for a, b, ed in pares if ed is not None and ed <= 23]
if pj:
    medP = med([a for a, _ in pj]); medL = med([b for _, b in pj])
    masMin = len([1 for a, b in pj if b > a + 2]) / len(pj)
    print(f'    PAREADO <=23 con propietario solapado (n={len(pj)}): apps/año en el padre mediana {medP:.1f}')
    print(f'    vs apps/año cedido mediana {medL:.1f} — el {100*masMin:.0f}% multiplica sus minutos en la cesión.')
    print(f'    (contaminación documentada CONSERVADORA: las apps del padre cubren la etapa entera,')
    print(f'     incluidos años sin cesión — la banca real durante los años cedidos es aún peor)')

# ---------- A4 desenlace ----------
conv = vuelta = otro = 0
ejemplos = []
for q, s in vivas:
    if s['y1'] is None: continue
    y1 = s['y1']
    # conversión: etapa no-cesión en el club de destino arrancando en [y1, y1+1]
    esConv = any(t['ces'] != 1 and t['club'] == s['club'] and t['y0'] and y1 <= t['y0'] <= y1 + 1 for t in byPlayer[q] if t is not s)
    if esConv:
        conv += 1; continue
    p = propietario(q, s)
    if p is not None and (p['y1'] is None or p['y1'] > y1):
        vuelta += 1
    else:
        otro += 1
tot = conv + vuelta + otro
print(f'\nA4. Desenlace de la cesión (n={tot} con fin conocido):')
print(f'    vuelta al propietario: {100*vuelta/tot:.1f}% | conversión a traspaso: {100*conv/tot:.1f}% | otro fin: {100*otro/tot:.1f}%')

# ---------- A5 dirección ----------
intra = otraP = fuera = 0
intraEsp = 0
for q, s in vivas:
    y1e = s['y1'] if s['y1'] is not None else s['y0']
    años = list(range(s['y0'], y1e + 1))
    p = propietario(q, s)
    if p is None:
        fuera += 1; continue
    compsP = compDe.get(p['club'], set())
    compsD = compDe.get(s['club'], set())
    comunes = compsP & compsD
    esIntra = any(enCenso(s['club'], c, años) and enCenso(p['club'], c, años) for c in comunes)
    if esIntra:
        intra += 1
        if 'ESP-LL' in comunes: intraEsp += 1
    elif algunaPrimera(s['club'], años):
        otraP += 1
    else:
        fuera += 1
totd = intra + otraP + fuera
print(f'\nA5. Dirección de la cesión (n={totd} con propietario inferido):')
print(f'    intra-liga (misma competición que el propietario): {100*intra/totd:.1f}%')
print(f'    otra primera división del mundo (censo plantilla): {100*otraP/totd:.1f}%')
print(f'    fuera del censo (divisiones inferiores o sin cobertura): {100*fuera/totd:.1f}%')
print(f'    OJO: el censo cubre las primeras del mundo del juego — las cesiones a Segunda')
print(f'    caen en "fuera" por construcción del dato, no por irrelevancia.')

# ---------- A6 volumen por club de La Liga ----------
# propietarios que militan en ESP-LL en el año de la cesión
volClub = defaultdict(lambda: defaultdict(int))   # era -> club -> nº cesiones dadas
volClubIn = defaultdict(lambda: defaultdict(int))
for q, s in vivas:
    p = propietario(q, s)
    if p is None: continue
    años = [s['y0']]
    if enCenso(p['club'], 'ESP-LL', años):
        volClub[ERA(s['y0'])][p['cnom']] += 1
    if enCenso(s['club'], 'ESP-LL', años):
        volClubIn[ERA(s['y0'])][s['cnom']] += 1
print(f'\nA6. Volumen por club de La Liga y verano (cesiones DADAS por el propietario):')
for era in ['1995-2004', '2005-2014', '2015-2024']:
    d = volClub[era]
    if not d: continue
    añosEra = 10
    vals = list(d.values())
    tot = sum(vals)
    print(f'    {era}: {tot} cesiones dadas desde clubs de La Liga en {añosEra} años = {tot/añosEra:.1f}/verano en toda la liga;')
    print(f'      por club cedente: media {tot/len(vals)/añosEra:.2f}/verano | máximo {max(vals)/añosEra:.2f}/verano | clubs cedentes distintos {len(vals)}')
print(f'    (recibidas por clubs de La Liga: ', end='')
for era in ['1995-2004', '2005-2014', '2015-2024']:
    print(f'{era} {sum(volClubIn[era].values())/10:.1f}/verano', end='  ')
print(')')

# ---------- A6b volumen solo <=23 (la banda de diseño) ----------
volJov = defaultdict(int)
volJovEra = defaultdict(lambda: defaultdict(int))
for q, s in vivas:
    if q not in birth: continue
    ed = s['y0'] - birth[q]
    if ed > 23: continue
    p = propietario(q, s)
    if p is None: continue
    if enCenso(p['club'], 'ESP-LL', [s['y0']]):
        volJovEra[ERA(s['y0'])]['tot'] += 1
        volJovEra[ERA(s['y0'])]['n' + str(p['club'])] += 0  # presencia
print(f'\nA6b. El mismo volumen solo en edad <=23 (la banda del diseño):')
for era in ['1995-2004', '2005-2014', '2015-2024']:
    t = volJovEra[era]['tot']
    print(f'    {era}: {t/10:.1f} cesiones jóvenes dadas por clubs de La Liga por verano')
# dirección de las cesiones jóvenes de La Liga: intra vs fuera
ij = oj = fj = 0
for q, s in vivas:
    if q not in birth or s['y0'] - birth[q] > 23: continue
    p = propietario(q, s)
    if p is None or not enCenso(p['club'], 'ESP-LL', [s['y0']]): continue
    años = list(range(s['y0'], (s['y1'] if s['y1'] is not None else s['y0']) + 1))
    if enCenso(s['club'], 'ESP-LL', años): ij += 1
    elif algunaPrimera(s['club'], años): oj += 1
    else: fj += 1
if ij + oj + fj:
    print(f'    dirección de esas cesiones jóvenes: intra-La-Liga {100*ij/(ij+oj+fj):.0f}% | otra primera {100*oj/(ij+oj+fj):.0f}% | fuera del censo {100*fj/(ij+oj+fj):.0f}% (n={ij+oj+fj})')

# ---------- A6c dirección de fuerza intra-La-Liga (el destino es escalón abajo) ----------
cur.execute('SELECT club_qid, temporada, AVG(media) FROM plantilla WHERE competicion="ESP-LL" GROUP BY club_qid, temporada')
mediaClub = {}
for cq, temp, m in cur.fetchall(): mediaClub[(cq, str(temp)[:4])] = m
gaps = []
ejemplos = []
cur.execute('SELECT qid, nombre FROM player')
nomDe = dict(cur.fetchall())
for q, s in vivas:
    if q not in birth: continue
    ed = s['y0'] - birth[q]
    if ed > 23 or not (1998 <= s['y0'] <= 2014): continue
    p = propietario(q, s)
    if p is None: continue
    y = str(s['y0'])
    mp = mediaClub.get((p['club'], y)); md = mediaClub.get((s['club'], y))
    if mp and md:
        gaps.append(mp - md)
        if len(ejemplos) < 12 and 2000 <= s['y0'] <= 2005 and mp - md > 2:
            ejemplos.append((nomDe.get(q, q), ed, p['cnom'], s['cnom'], s['y0'], s['apps'], round(mp - md, 1)))
if gaps:
    print(f'\nA6c. Dirección de fuerza de las cesiones intra-La-Liga jóvenes (n={len(gaps)}):')
    print(f'    gap de media padre−destino: media {sum(gaps)/len(gaps):.1f} | a club más débil (>1): {100*len([g for g in gaps if g > 1])/len(gaps):.0f}%')
    print(f'    | similar ±1: {100*len([g for g in gaps if abs(g) <= 1])/len(gaps):.0f}% | a club más fuerte: {100*len([g for g in gaps if g < -1])/len(gaps):.0f}%')
    print('    casos de la era 2000 (nombre, edad, padre -> destino, año, apps, gap):')
    for e in ejemplos[:8]: print('     ', e)

# ---------- A7 movimientos jóvenes: cesión vs traspaso ----------
print(f'\nA7. Los arranques de etapa en edad joven (excluida la primera etapa de la carrera):')
for banda, lo, hi in [('<=19', 0, 19), ('20-21', 20, 21), ('22-23', 22, 23), ('24-26', 24, 26), ('27+', 27, 99)]:
    nc = np = 0
    for q, sts in byPlayer.items():
        if q not in birth: continue
        sts2 = sorted([t for t in sts if t['y0']], key=lambda t: t['y0'])
        if len(sts2) < 2: continue
        for t in sts2[1:]:
            ed = t['y0'] - birth[q]
            if lo <= ed <= hi and 1995 <= t['y0'] <= 2024:
                if t['ces'] == 1: nc += 1
                else: np += 1
    if nc + np:
        print(f'    {banda}: cesión {100*nc/(nc+np):.0f}% de los arranques ({nc} cesiones vs {np} traspasos/salidas)')

# ---------- A8 serie por era ----------
print(f'\nA8. Cesiones arrancadas por año (tendencia de era):')
serie = defaultdict(int)
for q, s in loans:
    if 1995 <= s['y0'] <= 2024: serie[s['y0']] += 1
for y in sorted(serie):
    if y % 5 == 0 or y in (2000, 2024):
        print(f'    {y}: {serie[y]}', end='')
print()
mediaEr1 = sum(v for y, v in serie.items() if 2000 <= y <= 2004) / 5
mediaEr3 = sum(v for y, v in serie.items() if 2015 <= y <= 2019) / 5
print(f'    media 2000-2004: {mediaEr1:.0f}/año | media 2015-2019: {mediaEr3:.0f}/año (ratio {mediaEr3/mediaEr1:.2f})')
print('\nFIN BLOQUE A')
