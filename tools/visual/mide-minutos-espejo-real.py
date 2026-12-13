# -*- coding: utf-8 -*-
"""mide-minutos-espejo-real.py — BLOQUE A del instrumento de medición del
   COSTE DE GRAMÁTICA de los MINUTOS HONESTOS en el índice ligero / espejo
   (tronco mundo-vivo, semilla primera del relevo del 2026-12-13 tarde: la
   señal de minutos real es la pieza que reabriría la candidata descartada
   de evolución por rendimiento visible — medir primero qué coste tiene
   hacerlos visibles honestos ANTES de proponer nada). NO es un smoke ni
   toca el juego: es la sonda de evidencia REAL sobre pcf7.db, siguiendo el
   protocolo del tronco (medición con instrumento versionado → veredicto
   documentado en §6 → implementación solo si la evidencia lo sostiene).

   Preguntas de este bloque (todas sobre la era, La Liga 1995-2024):
   · A1 — la FORMA real del reparto de minutos dentro de una plantilla:
     curva de partidos por rango ex-post en la demarcación gruesa, la
     dispersión dentro de cada rango (el ruido que una gramática honesta
     tiene que reproducir) y la anchura de uso de la plantilla. Es la
     diana de calibración de cualquier gramática de alineaciones.
   · A2 — el cedido joven en esa misma métrica: en qué rango ex-post
     aterriza dentro de la demarcación del destino y —la pregunta
     asesina— CONDICIONAL a encajar (rango 1-2), ¿la distribución de sus
     partidos es estrecha y alta (entonces el espejo saturaría igual que
     el proxy descartado) o sigue abierta (entonces hay varianza honesta
     aun encajando)? La gramática de aceptación del juego hornea el
     encaje: si la realidad condicional al encaje es estrecha, los
     minutos del espejo no pueden reproducir la distribución marginal
     real de los cedidos sin romper la aceptación.
   · A3 — la causalidad de la profundidad: ¿el número de jugadores de la
     demarcación en el destino predice los partidos del cedido? Si sí,
     existe señal causal honesta ex-ante que el hash loanfx no puede
     expresar (es ruido incondicional) — aunque sea conocible en la
     aceptación. Y lo mismo para el titular estable (rango 1 cualquiera):
     ¿la profundidad canibaliza sus minutos?
   · A4 — la cota de predictibilidad ex-ante: cuánta varianza de los
     partidos del cedido explican los observables de pretemporada
     (división del destino, profundidad de la demarcación) y cuánta
     queda residual. Si casi todo es residual incluso en la realidad,
     el hash ES el modelo correcto en principio y ninguna gramática de
     espejo puede superarlo — cierre definitivo de la línea.

   Semántica de datos heredada de mide-cesiones-rendimiento-real.py:
   filas de trayectoria por etapa; cuando la etapa dura 1 año los apps
   son los de la temporada; cuando dura más, apps/dur como tasa anual
   (aproximación documentada — el censo plantilla es de primeras y las
   demarcaciones son las gruesas exactas del juego: POR/DEF/MED/DEL).

   Uso: python tools/visual/mide-minutos-espejo-real.py  (lo invoca el
   propio instrumento mide-minutos-espejo.mjs; puede ejecutarse suelto)."""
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

def media(vals):
    vals = list(vals)
    return sum(vals) / len(vals) if vals else 0.0

print('=' * 72)
print('BLOQUE A — la forma real de los minutos y su señal (pcf7.db, La Liga)')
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

# plantilla de La Liga por club-temporada: la composición de la demarcación
cur.execute("SELECT temporada, club_qid, player_qid, posicion FROM plantilla WHERE competicion='ESP-LL'")
plant = defaultdict(list)   # (temporada, club) -> [(qid, pos)]
for temp, cq, pq, pos in cur.fetchall():
    if pos in ('POR', 'DEF', 'MED', 'DEL'):
        plant[(temp, cq)].append((pq, pos))

def tempDe(y0):
    return '%d-%02d' % (y0, (y0 + 1) % 100)

# apps por temporada: fila exacta si dura 1 año; tasa si dura más.
# OJO artefacto medido y corregido en esta sesión: la etapa EN CURSO (y1
# None) con dur=1 atribuía los apps acumulados de toda la etapa a UNA
# temporada (p90 de 71-78 partidos en rango 1º — imposible en liga de 38).
# Corrección: la etapa en curso se reparte hasta el horizonte de escaneo
# 2025 y TODA atribución se capa al máximo de la liga de la temporada
# (42 en 1995/96, 38 desde 1997/98 — La Liga de 22 y de 20). El capado
# comprime la cola alta real (34-38 queda en su banda, correcto para el
# rango) y se contabiliza para la honestidad del instrumento.
SCAN = 2025
capados = [0]
def maxLiga(y0):
    return 42 if y0 in (1995, 1996) else 38

def appsEnTemporada(q, club, y0):
    acc = 0.0
    for t in byPlayer.get(q, []):
        if t['club'] != club or not t['y0']:
            continue
        y1t = t['y1'] if t['y1'] else SCAN + 1
        if not (t['y0'] <= y0 < y1t):
            continue
        dur = max(1, y1t - t['y0'])
        acc += (t['apps'] or 0) / dur
    cap = maxLiga(y0)
    if acc > cap:
        capados[0] += 1
        acc = float(cap)
    return acc

# ---------- A1: la forma del reparto dentro de la plantilla ----------
print('\nA1. LA FORMA REAL DEL REPARTO — curva de partidos por rango ex-post')
print('    dentro de la demarcación gruesa (La Liga 1995-2024, toda plantilla):')
curva = defaultdict(lambda: defaultdict(list))   # pos -> rango -> [apps]
anchura = defaultdict(list)                      # pos -> [n jugadores 10+ apps por plantilla]
usoTotal = []                                    # jugadores con 1+ partido por plantilla
nSquad = 0
for (temp, cq), jugadores in sorted(plant.items()):
    try: y0 = int(temp[:4])
    except ValueError: continue
    if not (1995 <= y0 <= 2024):
        continue
    nSquad += 1
    porPos = defaultdict(list)
    for pq, pos in jugadores:
        porPos[pos].append((appsEnTemporada(pq, cq, y0), pq))
    usados = 0
    for pos, lst in porPos.items():
        lst.sort(reverse=True)
        for i, (ap, pq) in enumerate(lst):
            curva[pos][i + 1].append(ap)
            if ap >= 1: usados += 1
        anchura[pos].append(sum(1 for ap, _ in lst if ap >= 10))
    usoTotal.append(usados)

print('    rango | DEF med(p10-p90) | MED med(p10-p90) | DEL med(p10-p90) | POR med(p10-p90)')
for r in range(1, 8):
    celdas = []
    for pos in ('DEF', 'MED', 'DEL', 'POR'):
        v = curva[pos].get(r, [])
        if v:
            celdas.append('%4.0f (%2.0f-%2.0f)' % (med(v), pct(v, 0.10), pct(v, 0.90)))
        else:
            celdas.append('     —')
    print('      %dº  | %s' % (r, ' | '.join(celdas)))

print('\n    dispersión DENTRO del rango (el ruido que la gramática debe reproducir):')
for pos in ('DEF', 'MED', 'DEL'):
    for r in (1, 2, 3, 4):
        v = curva[pos].get(r, [])
        if v:
            print('      %s rango %dº: mediana %4.1f | p10 %4.1f | p25 %4.1f | p75 %4.1f | p90 %4.1f | n=%d'
                  % (pos, r, med(v), pct(v, 0.10), pct(v, 0.25), pct(v, 0.75), pct(v, 0.90), len(v)))

print('\n    el techo del titular — distribución de apps del rango 1º (hist. de bandas):')
for pos in ('POR', 'DEF', 'MED', 'DEL'):
    v = curva[pos].get(1, [])
    if not v: continue
    bandas = [(0, 15), (16, 24), (25, 29), (30, 33), (34, 38), (39, 45)]
    hist = ' | '.join('%d-%d: %.0f%%' % (lo, hi, 100 * sum(1 for x in v if lo <= x <= hi) / len(v)) for lo, hi in bandas)
    print('      %s: %s' % (pos, hist))

print('\n    anchura de uso de la plantilla (jugadores con 10+ partidos por club-temp):')
for pos in ('POR', 'DEF', 'MED', 'DEL'):
    v = anchura[pos]
    print('      %s: mediana %.0f | p25 %.0f | p75 %.0f' % (pos, med(v), pct(v, 0.25), pct(v, 0.75)))
print('    jugadores con 1+ partido por plantilla: mediana %.0f | p10 %.0f | p90 %.0f | n plantillas %d'
      % (med(usoTotal), pct(usoTotal, 0.10), pct(usoTotal, 0.90), nSquad))

# ---------- universo de cesiones jóvenes (idéntico al instrumento hermano) ----------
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
        if max(1, y1s - s['y0']) != 1:
            continue
        uni.append({'q': q, 's': s, 'edad': edad, 'prop': propietarioDe(q, s)})

print('\n' + '=' * 72)
print('A2. EL CEDIDO JOVEN EN LA MÉTRICA DE RANGOS — ¿dónde aterriza y qué')
print('    pasa CONDICIONAL a encajar? (universo: %d cesiones de una temp.)' % len(uni))

# posición declarada del cedido: moda en plantilla (del instrumento hermano)
cur.execute('SELECT player_qid, posicion, count(*) c FROM plantilla WHERE posicion IS NOT NULL GROUP BY player_qid, posicion')
posVotos = defaultdict(list)
for q, pos, c in cur.fetchall():
    posVotos[q].append((c, pos))
posDe = {}
for q, vs in posVotos.items():
    vs.sort(reverse=True)
    posDe[q] = vs[0][1]

# solo cesiones a clubes de La Liga con plantilla censada y posición conocida
casos = []
sinCenso = 0
for u in uni:
    s = u['s']
    pos = posDe.get(u['q'])
    if pos not in ('DEF', 'MED', 'DEL'):
        continue
    clave = (tempDe(s['y0']), s['club'])
    if clave not in plant:
        sinCenso += 1
        continue
    grupo = []
    for pq, ppos in plant[clave]:
        if ppos == pos:
            grupo.append((appsEnTemporada(pq, s['club'], s['y0']), pq))
    if len(grupo) < 2:
        continue
    grupo.sort(reverse=True)
    appsCed = s['apps']
    # rango ex-post: posición del cedido en el orden por apps de su demarcación
    rango = 1 + sum(1 for ap, pq in grupo if pq != u['q'] and ap > appsCed)
    prof = len(grupo) + (0 if any(pq == u['q'] for _, pq in grupo) else 1)
    casos.append({'u': u, 'apps': appsCed, 'rango': rango, 'prof': prof, 'pos': pos,
                  'primera': True})

print('    con plantilla de destino censada y posición: %d cesiones intra-Liga' % len(casos))
print('    (fuera por destino no censado —segunda u otras ligas—: %d; restricción' % sinCenso)
print('     documentada: el rango ex-post solo existe donde hay composición)')

if casos:
    print('\n    distribución del RANGO ex-post del cedido en su demarcación:')
    for r in (1, 2, 3, 4, 5):
        n = sum(1 for c in casos if c['rango'] == r)
        print('      rango %dº: %d (%.1f%%)' % (r, n, 100 * n / len(casos)))
    n6 = sum(1 for c in casos if c['rango'] >= 6)
    print('      rango 6º+: %d (%.1f%%)' % (n6, 100 * n6 / len(casos)))

    print('\n    LA PREGUNTA ASESINA — partidos del cedido CONDICIONAL al rango ex-post')
    print('    (si el rango 1-2 es estrecho y alta, encajar hornea los minutos y el')
    print('     espejo no puede reproducir la marginal real sin romper la aceptación):')
    for lo, hi, et in ((1, 1, 'rango 1º'), (2, 2, 'rango 2º'), (3, 4, 'rango 3º-4º'), (5, 99, 'rango 5º+')):
        sub = [c['apps'] for c in casos if lo <= c['rango'] <= hi]
        if len(sub) < 20:
            print('      %s: n=%d insuficiente' % (et, len(sub)))
            continue
        print('      %s: n=%d | mediana %.0f | p10 %.0f | p25 %.0f | p75 %.0f | p90 %.0f | <10 partidos %.0f%%'
              % (et, len(sub), med(sub), pct(sub, 0.10), pct(sub, 0.25), pct(sub, 0.75), pct(sub, 0.90),
                 100 * sum(1 for x in sub if x < 10) / len(sub)))
    todos = [c['apps'] for c in casos]
    print('      MARGINAL (toda la muestra): mediana %.0f | p10 %.0f | p90 %.0f | <10 %.0f%%'
          % (med(todos), pct(todos, 0.10), pct(todos, 0.90), 100 * sum(1 for x in todos if x < 10) / len(todos)))

# ---------- A3: la causalidad de la profundidad ----------
print('\n' + '=' * 72)
print('A3. LA PROFUNDIDAD DE LA DEMARCACIÓN — ¿señal causal ex-ante?')
if casos:
    print('    partidos del cedido por PROFUNDIDAD de la demarcación en el destino')
    print('    (n de jugadores del grupo incluido él — observable de pretemporada):')
    for lo, hi, et in ((2, 4, 'grupo 2-4 (escaso)'), (5, 6, 'grupo 5-6'), (7, 8, 'grupo 7-8'), (9, 99, 'grupo 9+ (montonera)')):
        sub = [c['apps'] for c in casos if lo <= c['prof'] <= hi]
        if len(sub) < 20:
            print('      %s: n=%d insuficiente' % (et, len(sub)))
            continue
        print('      %s: n=%d | mediana %.0f | p25 %.0f | p75 %.0f | media %.1f'
              % (et, len(sub), med(sub), pct(sub, 0.25), pct(sub, 0.75), media(sub)))

    print('\n    lo mismo pero SOLO los que encajaron (rango ex-post 1-2): ¿la profundidad')
    print('    canibaliza incluso al que juega? — la rotación honesta de los buenos:')
    for lo, hi, et in ((2, 4, 'grupo 2-4'), (5, 6, 'grupo 5-6'), (7, 99, 'grupo 7+')):
        sub = [c['apps'] for c in casos if lo <= c['prof'] <= hi and c['rango'] <= 2]
        if len(sub) < 15:
            print('      %s: n=%d insuficiente' % (et, len(sub)))
            continue
        print('      %s: n=%d | mediana %.0f | p25 %.0f | p75 %.0f | media %.1f'
              % (et, len(sub), med(sub), pct(sub, 0.25), pct(sub, 0.75), media(sub)))

# la profundidad sobre el titular estable (rango 1 ex-post, toda la plantilla)
print('\n    control del titular estable — apps del rango 1º por profundidad del grupo')
print('    (población entera de plantillas de La Liga, no solo cedidos):')
profTit = defaultdict(list)
for (temp, cq), jugadores in sorted(plant.items()):
    try: y0 = int(temp[:4])
    except ValueError: continue
    if not (1995 <= y0 <= 2024):
        continue
    porPos = defaultdict(list)
    for pq, pos in jugadores:
        if pos in ('DEF', 'MED', 'DEL'):
            porPos[pos].append((appsEnTemporada(pq, cq, y0), pq))
    for pos, lst in porPos.items():
        lst.sort(reverse=True)
        if lst:
            profTit[len(lst)].append(lst[0][0])
gruposProf = sorted(profTit.keys())
for lo, hi, et in ((3, 4, 'grupo 3-4'), (5, 6, 'grupo 5-6'), (7, 8, 'grupo 7-8'), (9, 99, 'grupo 9+')):
    v = []
    for g in gruposProf:
        if lo <= g <= hi:
            v.extend(profTit[g])
    if v:
        print('      %s: n=%d | rango-1 mediana %.0f | p10 %.0f | p90 %.0f | media %.1f'
              % (et, len(v), med(v), pct(v, 0.10), pct(v, 0.90), media(v)))

# ---------- A4: cota de predictibilidad ex-ante ----------
print('\n' + '=' * 72)
print('A4. LA COTA DE PREDICTIBILIDAD — varianza explicada por observables de')
print('    pretemporada contra varianza residual (descomposición por estratos):')
if casos:
    todos = [c['apps'] for c in casos]
    mediaTot = media(todos)
    varTot = media([(x - mediaTot) ** 2 for x in todos])
    # estratos ex-ante: profundidad del grupo × posición (lo observable sin jugar)
    estratos = defaultdict(list)
    for c in casos:
        pr = '2-4' if c['prof'] <= 4 else '5-6' if c['prof'] <= 6 else '7+'
        estratos[(c['pos'], pr)].append(c['apps'])
    varRes = 0.0
    nTot = len(todos)
    for k, v in estratos.items():
        if len(v) < 2:
            continue
        m = media(v)
        varRes += sum((x - m) ** 2 for x in v)
    varRes /= nTot
    print('    varianza total de apps del cedido: %.1f (desv. típica %.1f partidos)'
          % (varTot, varTot ** 0.5))
    print('    varianza residual intra-estrato (posición × profundidad): %.1f' % varRes)
    print('    fracción explicada por los observables: %.0f%% — residual %.0f%%'
          % (100 * (1 - varRes / varTot), 100 * varRes / varTot))
    print('    lectura: si la residual es casi toda, incluso la realidad con información')
    print('    perfecta de pretemporada no predice los minutos — el hash loanfx es el')
    print('    modelo correcto EN PRINCIPIO y la gramática de espejo no puede superarlo;')
    print('    si lo explicado es sustancial, existe señal causal que el hash no expresa.')

print('\n    (honestidad del instrumento: %d atribuciones de jugador-temporada capadas' % capados[0])
print('     al máximo de liga — etapas en curso o plurianuales cuya tasa excedía el')
print('     calendario; la mediana de los rangos altos es robusta al capado porque')
print('     todo el exceso vivía por encima del propio cap, y las cesiones medidas')
print('     son filas exactas de una temporada, nunca tasas).')

print('\nFIN BLOQUE A — las magnitudes alimentan el veredicto en')
print('docs/ENTRE-TEMPORADAS.md junto a los bloques node del instrumento.')
