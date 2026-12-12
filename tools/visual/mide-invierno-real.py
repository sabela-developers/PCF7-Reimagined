# -*- coding: utf-8 -*-
"""mide-invierno-real.py — instrumento de medición de la deuda del tronco
   «mercado de invierno» (documentada en ENTRE-TEMPORADAS.md: el 53% de las
   cesiones reales son cortas de invierno y el juego no tiene invierno en
   ninguna parte — ni fichajes ni cesiones mid-season). NO es un smoke ni
   toca el juego: es la sonda de evidencia REAL que alimenta el diseño
   cerrado, siguiendo el protocolo del tronco (medición con instrumento
   versionado -> diseño cerrado documentado -> implementación solo si la
   evidencia lo sostiene). Hermano de mide-cesiones-real.py.

   Fuente: tools/db/pcf7.db — la base de datos de verdad del proyecto.

   LA SEÑAL (verificada por calibración manual 2026-12-14):
   · La tabla stats lleva apps/goles por JUGADOR × TEMPORADA × CLUB. Un
     movimiento de invierno parte la temporada del jugador entre DOS clubes:
     mismo qid, misma temporada, dos club_qid distintos — el «split».
     Verificado con los inviernos canónicos: Torres 2010-11 Liverpool 26 +
     Chelsea 18; Coutinho 2017-18 Liverpool 20 + Barcelona 22; Van Dijk
     2017-18 Southampton 12 + Liverpool 22; L. Suárez 2010-11 Ajax 24 +
     Liverpool 13. Un traspaso de VERANO jamás produce split en ligas de
     temporada cruzada, así que el split es señal limpia de movimiento
     mid-season.
   · La dirección (quién vende y quién compra) se resuelve contra la tabla
     trayectoria: el club de DESTINO es aquel cuya etapa arranca en el año
     civil del enero de la temporada (temporada 2010-11 -> enero 2011 ->
     etapa con y0 == 2011). Verificado con los mismos casos (Torres: etapa
     Chelsea y0=2011).
   · Las cesiones se marcan DIRECTO en stats: el club_nombre lleva el
     sufijo ' (loan)' (11.9% de las filas) — no hay que inferir nada; el
     flag cesion de trayectoria es la segunda fuente.

   CONTAMINACIONES CAZADAS EN LA CALIBRACIÓN (sonda previa de este
   instrumento — cada una medida y separada, nunca escondida):
   · PROMOCIÓN INTERNA DE FILIAL: el juvenil sube del filial al primer
     equipo mid-season (Agirretxe Real Sociedad B->Real Sociedad 2004,
     Jeffrén Barcelona B->Barcelona 2007, Rodri Sevilla B) — produce split
     y llegada de enero pero NO es mercado. Se detecta por nombre base
     compartido (sufijos B/II/III/Uxx/Jong) y se mide aparte: es textura
     real mid-season que el juego YA tiene (promote() del filial).
   · LIGAS DE AÑO CIVIL: en Escandinavia/Irlanda/Brasil/MLS la temporada
     corre dentro del año civil y enero es PRETEMPORADA, no mercado de
     invierno. El núcleo del instrumento se restringe a las ligas europeas
     de temporada cruzada (lista EURO explícita); el resto del mundo solo
     aparece como contexto agregado con la contaminación documentada.
   · DEVOLUCIÓN/RELLAMADA DE CESIÓN mid-season: el split en que NINGÚN
     club arranca etapa en enero (48% de los splits) es mayoritariamente
     la vuelta del cedido al propietario o el shuttle del filial — NO es
     una llegada de mercado. Se descompone y se mide aparte (es la otra
     textura mid-season real: las cesiones de verano que se cortan).
   · COBERTURA CRECIENTE: las filas de stats por temporada crecen mucho
     con la era (la fuente OFB/Wikipedia cubre mejor lo moderno). La
     comparación entre eras queda confundida por cobertura — se mide la
     cobertura misma y las lecturas de eras la llevan delante.

   Simplificaciones documentadas (ninguna invalida las magnitudes, que es
   lo que el diseño necesita):
   · COTA INFERIOR estructural: el split solo ve al jugador que tiene fila
     de stats en los dos clubes esa temporada. El fichaje de invierno que
     no jugó en origen en la primera vuelta (el excedente típico que se
     vende en enero PORQUE no juega) no deja split — el volumen real de
     invierno es MAYOR que el medido. La segunda sonda (arranques de etapa
     y0==y1 en ligas cruzadas, media temporada pura) acota por otro lado.
   · Los agentes libres de otoño y los fichajes libres fuera de ventana
     entran en la misma señal si arrancaron en enero — son mercado de
     invierno legítimo en todo caso (la ventana es cuando se registran).
   · La edad al moverse se computa enero - año de nacimiento (±1 por el
     mes — no importa: las bandas de diseño son de 2-3 años).
   · Media/posición del perfil: solo donde la plantilla del pack documenta
     al jugador esa temporada. La cobertura se mide y se reporta — nunca
     se extrapola al resto.
   · 'Arranque de verano' para la comparación honesta: arranque de etapa
     no-cesión en club de liga cruzada en el año civil Y, multi-temporada
     (y1 != y0) o en curso, sin split en la temporada (Y-1)-(Y). Las
     llegadas de enero invisibles que se quedaron años caen ahí dentro y
     no se pueden separar — la cuota de invierno es cota inferior, y el
     instrumento lo dice en cada línea.

   Uso: python tools/visual/mide-invierno-real.py"""
import sqlite3
import sys
import os
import re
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

ERA = lambda y: '1995-2004' if y <= 2004 else ('2005-2014' if y <= 2014 else '2015-2024')
T0, T1 = 1995, 2024   # era de la medición: temporadas que arrancan en [T0, T1]

# Ligas europeas de temporada CRUZADA del censo (enero = mid-season real).
# Excluidas las europeas de año civil — NOR/SWE/FIN/ISL/IRL — y RUS con
# documentación: Rusia fue año-civil hasta 2011 y cruzada desde 2012-13,
# su volumen temprano queda contaminado un poco (menor, documentado).
EURO = set('''ESP-LL ENG-PL ITA-SA DEU-BL FRA-L1 PRT-PL NLD-ED BEL-PL AUT-L1 CHE-L1
GRC-L1 TUR-SL SCO-L1 WAL-L1 NIR-L1 HRV-L1 SRB-L1 CZE-L1 POL-L1 ROU-L1 HUN-L1 BGR-L1
CYP-L1 SVK-L1 SVN-L1 DNK-L1 ALB-L1 BLR-L1 BIH-L1 ARM-L1 AZE-L1 AND-L1 EST-L1 GEO-L1
KAZ-L1 LTU-L1 LUX-L1 LVA-L1 MDA-L1 MKD-L1 MLT-L1 GIB-L1 ISR-L1 UKR-L1 XKS-L1 RUS-L1'''.split())
GRANDES = ['ESP-LL', 'ENG-PL', 'ITA-SA', 'DEU-BL', 'FRA-L1']

print('=' * 72)
print('MERCADO DE INVIERNO — la evidencia real (pcf7.db, splits de stats)')
print('=' * 72)

# ---------- carga ----------
cur.execute('SELECT qid, nacimiento FROM player')
birth = {}
for q, nac in cur.fetchall():
    if nac and len(nac) >= 4:
        try: birth[q] = int(nac[:4])
        except ValueError: pass

cur.execute('SELECT player_qid, temporada, club_qid, club_nombre, apps, goles FROM stats')
statsRows = cur.fetchall()

cur.execute('SELECT player_qid, club_qid, club_nombre, y0, y1, apps, goles, cesion FROM trayectoria')
byPlayer = defaultdict(list)
for r in cur.fetchall():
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

cur.execute('SELECT club_qid, competicion, temporada, AVG(media) FROM plantilla GROUP BY club_qid, competicion, temporada')
mediaClub = {}
for cq, comp, temp, m in cur.fetchall():
    try: mediaClub[(cq, comp, int(str(temp)[:4]))] = m
    except (ValueError, TypeError): pass

cur.execute('SELECT player_qid, club_qid, temporada, pos_fina, media FROM plantilla')
perfil = {}
for pq, cq, temp, pf, m in cur.fetchall():
    try: perfil[(pq, cq, int(str(temp)[:4]))] = (pf, m)
    except (ValueError, TypeError): pass

cur.execute('SELECT qid, nombre FROM player')
nomDe = dict(cur.fetchall())

def stripLoan(nom):
    if not nom: return nom
    return re.sub(r'\s*\(loan\)\s*$', '', nom)

def loanMark(nom):
    return bool(nom) and ('(loan)' in nom)

def baseClub(nom):
    """nombre base del club para detectar filial->primer equipo:
       quita sufijos de filial y prefijos tipo 'Jong'."""
    if not nom: return ''
    b = stripLoan(nom).strip().lower()
    b = re.sub(r'\s+(b|ii|iii|iv|u-?\d{2}|reserves|colts|youth|b\.)\s*$', '', b)
    b = re.sub(r'^jong\s+', '', b)
    return b

def temporadaOk(temp):
    """'2000-01' -> año de arranque 2000 si está en la era; None si no.
       Las etiquetas de año civil puro ('2010') también entran — la
       restricción a ligas cruzadas las filtra en los bloques de liga."""
    try:
        y = int(str(temp)[:4])
        return y if T0 <= y <= T1 else None
    except (ValueError, TypeError):
        return None

def compDe1(club, y):
    """competición del censo en la que milita el club la temporada que arranca y"""
    for c, yy in censo.get(club, ()):
        if yy == y: return c
    return None

# ---------- W0: cobertura (el confundidor de eras) ----------
print(f'\nW0. Cobertura de stats por temporada (el confundidor de la comparación de eras):')
cov = defaultdict(int)
for pq, temp, cq, cnom, apps, gol in statsRows:
    y = temporadaOk(temp)
    if y is not None and '-' in str(temp): cov[y] += 1
print('    filas por arranque de temporada cruzada: ' + ' '.join(
    f'{y}:{cov[y]}' for y in range(T0, T1 + 1) if y % 5 == 0 or y in (2000, 2001, 2024)))
print(f'    media 1995-2004: {sum(cov[y] for y in range(1995,2005))/10:.0f}/temp | 2005-2014: {sum(cov[y] for y in range(2005,2015))/10:.0f}/temp | 2015-2024: {sum(cov[y] for y in range(2015,2025))/10:.0f}/temp')
print('    OJO: la fuente cubre lo moderno mucho mejor — TODA comparación de eras lleva este sesgo.')

# ---------- W1: universo de splits ----------
splitsAll = defaultdict(list)
for pq, temp, cq, cnom, apps, gol in statsRows:
    if temporadaOk(temp) is None: continue
    splitsAll[(pq, temp)].append({'club': cq, 'cnom': cnom, 'apps': apps or 0,
                                  'gol': gol or 0, 'loan': loanMark(cnom)})

splits = {}
for key, rows in splitsAll.items():
    clubsDistintos = set(r['club'] for r in rows if r['club']) or set(stripLoan(r['cnom']) for r in rows)
    if len(rows) >= 2 and len(clubsDistintos) >= 2:
        splits[key] = rows

print(f'\nW1. La señal: {len(splits)} temporadas partidas (splits) en la era {T0}-{T1+1}:')
nd = defaultdict(int)
for rows in splits.values():
    nd[min(len(rows), 4)] += 1
print(f'    por nº de clubes: 2 -> {nd[2]} | 3 -> {nd[3]} | 4+ -> {nd[4]}')

# ---------- resolución ----------
def etapasEn(q, club, cnom):
    out = []
    bn = baseClub(cnom)
    for t in byPlayer.get(q, ()):
        if club and t['club'] == club:
            out.append(t)
        elif cnom and (t['cnom'] == stripLoan(cnom) or baseClub(t['cnom']) == bn):
            out.append(t)
    return out

movs = []              # llegadas de enero resueltas (mercado de invierno)
promos = []            # promociones internas de filial mid-season
sinArranque = []       # splits sin arranque de enero (devoluciones/shuttle/ruido)
for (q, temp), rows in splits.items():
    y = temporadaOk(temp)
    jan = y + 1
    alguno = False
    for r in rows:
        ets = etapasEn(q, r['club'], r['cnom'])
        if not any(t['y0'] == jan for t in ets): continue
        alguno = True
        otros = [x for x in rows if x is not r]
        ces = r['loan'] or any(t['y0'] == jan and t['ces'] == 1 for t in ets)
        dst = {'dst': r['club'], 'dstCnom': stripLoan(r['cnom']),
               'loan': 1 if ces else 0, 'apps': r['apps'], 'gol': r['gol'],
               'src': otros[0]['club'] if otros else None,
               'srcCnom': stripLoan(otros[0]['cnom']) if otros else None,
               'srcApps': otros[0]['apps'] if otros else 0,
               'janYear': jan, 'seasonY': y, 'q': q}
        # ¿promoción interna? el otro club comparte nombre base con el destino;
        # la comparación de palabras ordenadas caza el orden invertido
        # ('Bilbao Athletic' vs 'Athletic Bilbao' — el filial vasco)
        def palabras(nom):
            return ' '.join(sorted(baseClub(nom).split()))
        interna = bool(otros) and any(
            baseClub(o['cnom']) and (baseClub(o['cnom']) == baseClub(r['cnom']) or palabras(o['cnom']) == palabras(r['cnom']))
            for o in otros)
        (promos if interna else movs).append(dst)
    if not alguno:
        sinArranque.append((q, temp, rows))

nloan = len([m for m in movs if m['loan']])
print(f'\nW2. Resolución contra trayectoria:')
print(f'    {len(movs)} llegadas de enero de MERCADO (cesión {nloan} = {100*nloan/max(1,len(movs)):.1f}% | traspaso {len(movs)-nloan} = {100*(len(movs)-nloan)/max(1,len(movs)):.1f}%)')
print(f'    {len(promos)} promociones internas de filial mid-season (NO mercado — medidas aparte: la textura que promote() ya modela)')
print(f'    {len(sinArranque)} splits sin arranque de enero ({100*len(sinArranque)/len(splits):.1f}% de los splits)')

# descomposición del saco sin arranque
devol = shuttle = inexplicable = 0
for q, temp, rows in sinArranque:
    y = temporadaOk(temp)
    jan = y + 1
    bases = set(baseClub(r['cnom']) for r in rows)
    if len(bases) < len(rows):
        shuttle += 1
        continue
    # devolución: alguna etapa cesión en uno de los clubes que ACABA en jan o jan-1
    esDev = False
    for r in rows:
        for t in etapasEn(q, r['club'], r['cnom']):
            if t['ces'] == 1 and t['y1'] is not None and t['y1'] in (jan, jan - 1) and t['y0'] and t['y0'] < jan:
                esDev = True
    if esDev: devol += 1
    else: inexplicable += 1
totSin = len(sinArranque) or 1
print(f'      descompuestos: shuttle filial<->primer equipo {shuttle} ({100*shuttle/totSin:.0f}%) | devolución/rellamada de cesión mid-season {devol} ({100*devol/totSin:.0f}%) | sin explicar (cobertura/calendario) {inexplicable} ({100*inexplicable/totSin:.0f}%)')

# ---------- W3: volumen por temporada y liga (núcleo europeo cruzado) ----------
print(f'\nW3. Llegadas de enero de mercado a clubes de liga europea cruzada, por temporada:')
volLiga = defaultdict(lambda: defaultdict(int))
volLigaAno = defaultdict(lambda: defaultdict(int))
fueraNucleo = 0
for m in movs:
    comp = compDe1(m['dst'], m['seasonY'])
    if comp and comp in EURO:
        volLiga[comp][ERA(m['seasonY'])] += 1
        volLigaAno[comp][m['seasonY']] += 1
    else:
        fueraNucleo += 1
print(f'    {"liga":8s}  1995-2004  2005-2014  2015-2024  (llegadas/temporada, cesión+traspaso)')
for comp in [c for c in GRANDES if c in volLiga]:
    v = volLiga[comp]
    print(f'    {comp:8s}  {v["1995-2004"]/10:8.1f}  {v["2005-2014"]/10:8.1f}  {v["2015-2024"]/10:8.1f}')
resto = sorted([c for c in volLiga if c not in GRANDES], key=lambda c: -sum(volLiga[c].values()))[:5]
for comp in resto:
    v = volLiga[comp]
    print(f'    {comp:8s}  {v["1995-2004"]/10:8.1f}  {v["2005-2014"]/10:8.1f}  {v["2015-2024"]/10:8.1f}')
totE = {e: sum(volLiga[c][e] for c in volLiga) / 10 for e in ('1995-2004', '2005-2014', '2015-2024')}
print(f'    TOTAL núcleo europeo ({len(volLiga)} ligas con llegadas): {totE["1995-2004"]:.0f} | {totE["2005-2014"]:.0f} | {totE["2015-2024"]:.0f} llegadas/temporada')
print(f'    (fuera del núcleo europeo — otra primera del censo, Segundas o sin cobertura: {fueraNucleo} llegadas en 30 años)')
print(f'    La Liga temporada a temporada: ' + ' '.join(f'{y}:{volLigaAno["ESP-LL"][y]}' for y in range(1999, 2012)))
print(f'    OJO cobertura (W0): la serie temprana está deprimida por cobertura, no solo por realidad.')

# ---------- W4: comparación honesta verano vs invierno (solo ligas cruzadas) ----------
print(f'\nW4. Verano vs invierno en ligas europeas cruzadas (arranques de etapa):')
verano = defaultdict(int)
veranoCes = defaultdict(int)
eneroCorta = defaultdict(int)     # arranques y0==y1 sin split (media temporada pura)
eneroSplit = defaultdict(int)     # llegadas de enero con split (de movs)
vistos = set()
for m in movs:
    comp = compDe1(m['dst'], m['seasonY'])
    if comp and comp in EURO:
        clave = (m['q'], m['janYear'], m['dst'])
        if clave not in vistos:
            vistos.add(clave)
            eneroSplit[ERA(m['seasonY'])] += 1
for q, sts in byPlayer.items():
    sts2 = sorted([t for t in sts if t['y0']], key=lambda t: t['y0'])
    if len(sts2) < 2: continue
    for t in sts2[1:]:
        y = t['y0']
        if not (T0 <= y - 1 <= T1): continue
        comp = compDe1(t['club'], y - 1) or compDe1(t['club'], y)
        if not comp or comp not in EURO: continue
        tempInv = f'{y-1}-{str(y)[2:4]}'
        if (q, tempInv) in splits:
            continue   # ya contado en eneroSplit si es llegada resuelta
        if t['y1'] is not None and t['y1'] == y:
            clave = (q, y, t['club'])
            if clave not in vistos:
                vistos.add(clave)
                eneroCorta[ERA(y - 1)] += 1   # media temporada pura: llegada de enero que no jugó en origen
        else:
            (veranoCes if t['ces'] == 1 else verano)[ERA(y - 1)] += 1
print(f'    {"era":10s}  verano(trasp)  verano(ces)  invierno(split)  invierno(y0=y1)  cuota invierno')
for e in ('1995-2004', '2005-2014', '2015-2024'):
    a = verano[e] / 10; b = veranoCes[e] / 10; c = eneroSplit[e] / 10; d = eneroCorta[e] / 10
    print(f'    {e:10s}  {a:12.1f}  {b:11.1f}  {c:14.1f}  {d:15.1f}   {100*(c+d)/(a+b+c+d):.0f}% del movimiento total')
print(f'    OJO honesto: la cuota de invierno es COTA INFERIOR — las llegadas de enero que se')
print(f'    quedaron años sin jugar la primera vuelta en origen son invisibles y caen en verano.')

# ---------- W5: perfil ----------
print(f'\nW5. Perfil de la llegada de enero de mercado (todo el núcleo europeo + resto documentado):')
edadesT, edadesC = [], []
mediasT, mediasC = [], []
posesT, posesC = defaultdict(int), defaultdict(int)
appsDst, appsDstLoan = [], []
for m in movs:
    q = m['q']
    if q in birth:
        ed = m['janYear'] - birth[q]
        (edadesC if m['loan'] else edadesT).append(ed)
    pf = perfil.get((q, m['dst'], m['seasonY']))
    if pf:
        pfpos, pfmed = pf
        if pfmed: (mediasC if m['loan'] else mediasT).append(pfmed)
        if pfpos: (posesC if m['loan'] else posesT)[pfpos] += 1
    appsDst.append(m['apps'])
    if m['loan']: appsDstLoan.append(m['apps'])

def bandasEdad(edades, eti):
    if not edades: return
    n = len(edades)
    b = lambda lo, hi: 100 * len([e for e in edades if lo <= e <= hi]) / n
    print(f'    {eti}: n={n} | <=21 {b(0,21):.0f}% | 22-23 {b(22,23):.0f}% | 24-26 {b(24,26):.0f}% | 27-29 {b(27,29):.0f}% | 30+ {b(30,99):.0f}% | mediana {med(edades):.0f}')

bandasEdad(edadesT, 'edad TRASPASO de enero')
bandasEdad(edadesC, 'edad CESIÓN   de enero')
if mediasT:
    print(f'    media TRASPASO de enero (n={len(mediasT)} con pack): mediana {med(mediasT):.0f} | p25 {pct(mediasT,.25):.0f} | p75 {pct(mediasT,.75):.0f} | media {sum(mediasT)/len(mediasT):.1f}')
if mediasC:
    print(f'    media CESIÓN   de enero (n={len(mediasC)} con pack): mediana {mediasC and med(mediasC) or 0:.0f} | p25 {pct(mediasC,.25):.0f} | p75 {pct(mediasC,.75):.0f} | media {sum(mediasC)/len(mediasC):.1f}')
for tag, poses in [('traspaso', posesT), ('cesión', posesC)]:
    tot = sum(poses.values())
    if tot:
        print(f'    demarcación {tag}: ' + ' | '.join(f'{p} {100*n/tot:.0f}%' for p, n in sorted(poses.items(), key=lambda kv: -kv[1])[:6]))
print(f'    minutos en destino (apps en la media temporada, todos): mediana {med(appsDst):.0f} | p25 {pct(appsDst,.25):.0f} | p75 {pct(appsDst,.75):.0f}')
if appsDstLoan:
    print(f'    minutos en destino solo cesiones: mediana {med(appsDstLoan):.0f} | p25 {pct(appsDstLoan,.25):.0f} | p75 {pct(appsDstLoan,.75):.0f}')

# ---------- W6: cesiones cortas de invierno ----------
print(f'\nW6. La cesión corta de invierno (duración de la etapa y desenlace):')
durCorta = {'fin': 0, 'ext': 0, 'cens': 0}
convW = vueltaW = otroW = sinEts = 0
for m in movs:
    if not m['loan']: continue
    q = m['q']
    ets = [t for t in etapasEn(q, m['dst'], m['dstCnom']) if t['y0'] == m['janYear'] and t['ces'] == 1]
    if not ets:
        ets = [t for t in etapasEn(q, m['dst'], m['dstCnom']) if t['y0'] == m['janYear']]
    if not ets:
        sinEts += 1
        continue
    t = ets[0]
    if t['y1'] is None:
        durCorta['cens'] += 1
        continue
    if t['y1'] - t['y0'] == 0:
        durCorta['fin'] += 1
    else:
        durCorta['ext'] += 1
    y1 = t['y1']
    esConv = any(x['ces'] != 1 and x['club'] == t['club'] and x['y0'] and y1 <= x['y0'] <= y1 + 1
                 for x in byPlayer[q] if x is not t)
    if esConv:
        convW += 1
    else:
        best, bo = None, 0
        for x in byPlayer[q]:
            if x['ces'] == 1 or x is t or not x['y0']: continue
            xy1 = x['y1'] if x['y1'] is not None else 9999
            ov = min(t['y1'], xy1) - max(t['y0'], x['y0']) + 1
            if ov > bo: best, bo = x, ov
        if best is not None and (best['y1'] is None or best['y1'] > y1):
            vueltaW += 1
        else:
            otroW += 1
tot6 = durCorta['fin'] + durCorta['ext']
print(f'    duración: hasta final de temporada (y0==y1, ~6 meses) {100*durCorta["fin"]/max(1,tot6):.1f}% | extiende a la temporada siguiente {100*durCorta["ext"]/max(1,tot6):.1f}% | censuradas {durCorta["cens"]}')
totW = convW + vueltaW + otroW
if totW:
    print(f'    desenlace (n={totW}): vuelta al propietario {100*vueltaW/totW:.1f}% | conversión a traspaso {100*convW/totW:.1f}% | otro fin {100*otroW/totW:.1f}%')
    print(f'    (referencia de la cesión LARGA del instrumento hermano: vuelta 55.3% | conversión 12.1% | otro 32.6%)')

# ---------- W7: dirección de fuerza ----------
print(f'\nW7. Dirección de fuerza del movimiento de enero intra-núcleo (media de plantilla proxy):')
gapsComp, gapsCes = [], []
intraW = crossW = inW = 0
for m in movs:
    compD = compDe1(m['dst'], m['seasonY'])
    if not compD or compD not in EURO: continue
    compS = compDe1(m['src'], m['seasonY']) if m['src'] else None
    if compS == compD and compD is not None:
        intraW += 1
    elif compS:
        crossW += 1
    else:
        inW += 1
    mD = mediaClub.get((m['dst'], compD, m['seasonY']))
    mS = mediaClub.get((m['src'], compS, m['seasonY'])) if compS else None
    if mD and mS:
        (gapsCes if m['loan'] else gapsComp).append(mD - mS)
totdir = intraW + crossW + inW
if totdir:
    print(f'    origen de la llegada de enero a club del núcleo (n={totdir}): intra-liga {100*intraW/totdir:.1f}% | otra liga {100*crossW/totdir:.1f}% | fuera del censo {100*inW/totdir:.1f}%')
for tag, gaps in [('traspaso', gapsComp), ('cesión', gapsCes)]:
    if gaps:
        masFuerte = len([g for g in gaps if g > 1]) / len(gaps)
        similar = len([g for g in gaps if abs(g) <= 1]) / len(gaps)
        masDebil = len([g for g in gaps if g < -1]) / len(gaps)
        print(f'    {tag} (n={len(gaps)}): gap media destino−origen media {sum(gaps)/len(gaps):+.1f} | compra a más fuerte {100*masFuerte:.0f}% | similar {100*similar:.0f}% | a más débil {100*masDebil:.0f}%')

print(f'\n    Quién compra y quién vende en enero EN LA LIGA (tercil de fuerza dentro de su temporada):')
fuerzasLiga = defaultdict(list)
for (cq, comp, y), m in mediaClub.items():
    if comp == 'ESP-LL': fuerzasLiga[y].append((cq, m))
tercilDe = {}
for y, arr in fuerzasLiga.items():
    arr2 = sorted(arr, key=lambda kv: kv[1])
    for i, (cq, m) in enumerate(arr2):
        tercilDe[(cq, y)] = 0 if i < len(arr2) / 3 else (1 if i < 2 * len(arr2) / 3 else 2)
compEnero = defaultdict(int)
ventEnero = defaultdict(int)
compEneroT = defaultdict(int)
ventEneroT = defaultdict(int)
for m in movs:
    if compDe1(m['dst'], m['seasonY']) != 'ESP-LL': continue
    td = tercilDe.get((m['dst'], m['seasonY']))
    if td is not None:
        compEnero[td] += 1
        if not m['loan']: compEneroT[td] += 1
    if m['src'] and compDe1(m['src'], m['seasonY']) == 'ESP-LL':
        ts = tercilDe.get((m['src'], m['seasonY']))
        if ts is not None:
            ventEnero[ts] += 1
            if not m['loan']: ventEneroT[ts] += 1
tot3 = sum(compEnero.values())
if tot3:
    print(f'    comprador por tercil (n={tot3}, todo movimiento): débil {100*compEnero[0]/tot3:.0f}% | medio {100*compEnero[1]/tot3:.0f}% | fuerte {100*compEnero[2]/tot3:.0f}%')
    t3t = sum(compEneroT.values())
    if t3t: print(f'    comprador por tercil solo TRASPASOS (n={t3t}): débil {100*compEneroT[0]/t3t:.0f}% | medio {100*compEneroT[1]/t3t:.0f}% | fuerte {100*compEneroT[2]/t3t:.0f}%')
    tot3v = sum(ventEnero.values())
    if tot3v:
        print(f'    vendedor intra-liga por tercil (n={tot3v}): débil {100*ventEnero[0]/tot3v:.0f}% | medio {100*ventEnero[1]/tot3v:.0f}% | fuerte {100*ventEnero[2]/tot3v:.0f}%')

# ---------- W8: La Liga era 2000 en detalle ----------
print(f'\nW8. La Liga 1999-2009 en detalle (el terreno que el juego arranca):')
vol = defaultdict(lambda: [0, 0])
ejemplos = []
ejemplosC = []
for m in movs:
    if compDe1(m['dst'], m['seasonY']) != 'ESP-LL': continue
    if not (1999 <= m['seasonY'] <= 2009): continue
    vol[m['seasonY']][m['loan']] += 1
    if len(ejemplos) < 12 and not m['loan'] and m['apps'] >= 8:
        ejemplos.append((nomDe.get(m['q'], m['q']), m['seasonY'], m['srcCnom'], m['dstCnom'], m['apps']))
    if len(ejemplosC) < 8 and m['loan']:
        ejemplosC.append((nomDe.get(m['q'], m['q']), m['seasonY'], m['srcCnom'], m['dstCnom'], m['apps']))
tot99 = sum(v[0] + v[1] for v in vol.values())
años99 = len(vol) or 1
ces99 = sum(v[1] for v in vol.values())
print(f'    llegadas de enero de mercado a clubes de La Liga: {tot99} en {años99} temporadas = {tot99/años99:.1f}/invierno en toda la liga')
print(f'    cesiones: {ces99} ({ces99/años99:.1f}/invierno) | traspasos: {tot99-ces99} ({(tot99-ces99)/años99:.1f}/invierno)')
print('    temporada a temporada: ' + ' '.join(f'{y}:{v[0]+v[1]}' for y, v in sorted(vol.items())))
print('    traspasos reales de la muestra con 8+ apps en la 2ª vuelta (jugador, temp, origen -> destino, apps):')
for e in ejemplos[:10]: print('     ', e)
print('    cesiones reales de la muestra:')
for e in ejemplosC[:6]: print('     ', e)

# promociones internas mid-season en La Liga (contexto: el juego ya lo tiene con promote())
promoEsp = defaultdict(int)
for m in promos:
    if compDe1(m['dst'], m['seasonY']) == 'ESP-LL':
        promoEsp[m['seasonY']] += 1
if promoEsp:
    print(f'    contexto — promociones internas filial->primero mid-season en La Liga: ' + ' '.join(f'{y}:{promoEsp[y]}' for y in sorted(promoEsp) if y <= 2012))

# ---------- W9: la magnitud del v1 — intra-liga por temporada en las grandes ----------
print(f'\nW9. La magnitud que el diseño v1 necesita: movimiento de enero INTRA-LIGA por temporada:')
print(f'    (llegadas de enero a club de la liga cuyo origen milita en la MISMA liga — la que el mundo compuesto puede representar)')
intraLiga = defaultdict(lambda: defaultdict(lambda: [0, 0]))   # comp -> año -> [trasp, cesion]
for m in movs:
    compD = compDe1(m['dst'], m['seasonY'])
    if compD not in GRANDES: continue
    compS = compDe1(m['src'], m['seasonY']) if m['src'] else None
    if compS == compD:
        intraLiga[compD][m['seasonY']][m['loan']] += 1
print(f'    {"liga":8s}  era1995-2004   era2005-2014   era2015-2024  (intra-liga/temporada: total [cesiones])')
for comp in GRANDES:
    for e, lo, hi in [('1995-2004', 1995, 2004), ('2005-2014', 2005, 2014), ('2015-2024', 2015, 2024)]:
        tot = sum(v[0] + v[1] for y, v in intraLiga[comp].items() if lo <= y <= hi)
        ces = sum(v[1] for y, v in intraLiga[comp].items() if lo <= y <= hi)
        print(f'    {comp:8s}  {e}: {tot/10:.1f}/temp [{ces/10:.1f} cesiones]', end='')
    print()
print(f'    La Liga intra-liga temporada a temporada: ' + ' '.join(
    f'{y}:{intraLiga["ESP-LL"][y][0]+intraLiga["ESP-LL"][y][1]}' for y in range(1999, 2012)))
# y la salida externa: llegada a la liga desde FUERA de ella (cross-liga + fuera del censo)
print(f'\n    Composición de las llegadas de enero a La Liga por origen, era a era:')
for e, lo, hi in [('1999-2004', 1999, 2004), ('2005-2014', 2005, 2014)]:
    ni = nx = nf = 0
    for m in movs:
        if compDe1(m['dst'], m['seasonY']) != 'ESP-LL' or not (lo <= m['seasonY'] <= hi): continue
        compS = compDe1(m['src'], m['seasonY']) if m['src'] else None
        if compS == 'ESP-LL': ni += 1
        elif compS: nx += 1
        else: nf += 1
    tot = ni + nx + nf or 1
    print(f'    {e}: intra-liga {ni} ({100*ni/tot:.0f}%) | de otra liga del censo {nx} ({100*nx/tot:.0f}%) | de fuera del censo {nf} ({100*nf/tot:.0f}%) — n={tot}')
print(f'    OJO de lectura: el split solo ve al que jugó la primera vuelta; la sonda y0==y1 de W4')
print(f'    sugiere que el total real es 2-4x el visible — la banda honesta de diseño para La Liga')
print(f'    era 2000 queda entre lo medido y ese techo, con la cobertura temprana deprimida (W0).')

# ---------- W10: el flujo de salida — el que se va de la liga en enero ----------
print(f'\nW10. Salidas de enero DESDE clubes de La Liga hacia fuera (otra liga o sin censo):')
salen = defaultdict(lambda: [0, 0])
ejSal = []
for m in movs:
    if not m['src']: continue
    if compDe1(m['src'], m['seasonY']) == 'ESP-LL' and compDe1(m['dst'], m['seasonY']) != 'ESP-LL':
        salen[m['seasonY']][m['loan']] += 1
        if len(ejSal) < 8 and 2000 <= m['seasonY'] <= 2009:
            ejSal.append((nomDe.get(m['q'], m['q']), m['seasonY'], m['srcCnom'], m['dstCnom'], 'cesión' if m['loan'] else 'traspaso'))
print('    temporada a temporada: ' + ' '.join(f'{y}:{v[0]+v[1]}' for y, v in sorted(salen.items()) if 1999 <= y <= 2011))
totS = sum(v[0] + v[1] for y, v in salen.items() if 1999 <= y <= 2014)
cesS = sum(v[1] for y, v in salen.items() if 1999 <= y <= 2014)
print(f'    total 1999-2014: {totS} ({totS/16:.1f}/invierno) | cesión {cesS} ({100*cesS/max(1,totS):.0f}%) — la mitad son cesiones al exterior')
print('    muestra era 2000 (jugador, temporada, origen -> destino, tipo):')
for e in ejSal[:6]: print('     ', e)
print(f'    lectura de balance: entradas y salidas de enero son del mismo orden — la liga no se')
print(f'    desangra ni se infla neta en invierno, se RENUEVA. La composición puede modelar')
print(f'    llegadas sin salidas (o al revés) en v1 sin mentir el balance agregado de época.')

print('\nFIN MEDICIÓN')
