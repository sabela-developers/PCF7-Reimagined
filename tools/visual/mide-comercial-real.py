# mide-comercial-real.py — SONDA REAL de la escala comercial creciente
# (slice 23 de entre-temporadas). No es un smoke: es el instrumento de
# medición de la textura de era ANTES de cerrar el diseño, siguiendo la
# regla permanente del tronco (medición primero, diseño después).
#
# Preguntas registradas en el relevo:
#   · ¿Hay censo honesto de ingresos comerciales en pcf7.db (tabla de
#     ingresos por club/año o cualquier columna económica)?
#   · Si no lo hay: ¿qué proxy medible existe? — la entrada del canal en
#     el juego sería la reputación/trayectoria/plantilla, así que la
#     textura que hay que medir es la de ESAS magnitudes en la era:
#       B) la concentración de estrellas por club/temporada (la curva
#          galáctica: ¿es real en el dato?),
#       C) el éxito->refuerzo: ¿los campeones crecen en media de plantilla
#          tras el título más que los que no ganan? (la cadena éxito ->
#          crecimiento comercial -> capacidad de fichar),
#       D) la inercia del grande descendido: ¿el grande conserva la
#          fuerza de su plantilla tras el paso por Segunda? (la escala
#          comercial sostiene al club cuando el deporte se hunde — la
#          propiedad central de la pieza: el canal comercial NO se
#          desploma como la televisión),
#       E) la textura del modesto que sube: los ascendidos que se
#          mantienen — ¿crece su plantilla al consolidarse? (el modesto
#          vendiendo más camisetas en el año del ascenso).
#
# Uso: python tools/visual/mide-comercial-real.py
# Salida: stdout (redirigir a artifacts/mide-comercial-real.log).

import sqlite3
from collections import defaultdict

con = sqlite3.connect('tools/db/pcf7.db')
cur = con.cursor()

print('=== mide-comercial-real — sonda de la escala comercial en la era (pcf7.db) ===')

# ---------- A) censo económico: ¿existe UNA sola columna de dinero? ----------
print('\n--- A) censo económico del esquema ---')
cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
tables = [r[0] for r in cur.fetchall()]
ECON = ('ingreso', 'income', 'revenue', 'comercial', 'commercial', 'sponsor',
        'patrocin', 'merchand', 'precio', 'price', 'traspaso', 'transfer_fee',
        'fee', 'salario', 'salary', 'wage', 'presupuesto', 'budget', 'dinero',
        'money', 'valor', 'value', 'deuda', 'debt', 'taquilla', 'gate')
hits = []
for t in tables:
    cur.execute(f'PRAGMA table_info({t})')
    cols = [c[1] for c in cur.fetchall()]
    for c in cols:
        if any(k in c.lower() for k in ECON):
            hits.append(f'{t}.{c}')
print(f'tablas censadas: {len(tables)} — columnas con nombre económico: {len(hits)}')
if hits:
    print('  columnas: ' + ', '.join(hits))
else:
    print('  CERO columnas económicas — mismo censo que el slice 21 para el fee:')
    print('  pcf7.db no sabe nada de dinero. La textura comercial NO es censable')
    print('  en la fuente; los proxies medibles son plantilla/palmarés/trayectoria.')

# ---------- datos base: fuerza de plantilla por club/temporada ESP-LL ----------
# fuerza: media del top-11 por media (el once tipo) y media de la plantilla
def fuerzas_por_temporada():
    cur.execute("""
        SELECT temporada, club_qid, media
        FROM plantilla WHERE competicion='ESP-LL' AND media IS NOT NULL
        ORDER BY temporada, club_qid, media DESC
    """)
    data = defaultdict(lambda: defaultdict(list))
    for temp, club, media in cur.fetchall():
        data[temp][club].append(media)
    return data

PL = fuerzas_por_temporada()
temporadas = sorted(PL.keys())
print(f'\ntemporadas ESP-LL censadas: {len(temporadas)} ({temporadas[0]}..{temporadas[-1]})')

def top11(medias):
    return sum(sorted(medias, reverse=True)[:11]) / 11 if medias else 0

def nombre(qid):
    cur.execute('SELECT nombre FROM club WHERE qid=?', (qid,))
    r = cur.fetchone()
    return r[0] if r else qid

# ---------- B) la curva galáctica: concentración de estrellas ----------
print('\n--- B) concentración de estrellas (media>=85 / >=88) por club/temporada ---')
print('¿La era galáctica es real en el dato? Serie del Madrid y el Barça + ranking por temporada.')
grandes = {}
cur.execute("SELECT DISTINCT club_qid FROM plantilla WHERE competicion='ESP-LL'")
for (q,) in cur.fetchall():
    n = nombre(q)
    if 'Real Madrid' in n:
        grandes['Real Madrid'] = q
    elif 'Barcelona' in n:
        grandes['Barcelona'] = q
    elif 'tico de Madrid' in n:
        grandes['Atletico'] = q
    elif 'Valencia' in n:
        grandes['Valencia'] = q

print('temporada | ' + ' | '.join(f'{n} 85+/88+' for n in grandes))
for temp in temporadas:
    row = [temp]
    for n, q in grandes.items():
        meds = PL[temp].get(q, [])
        e85 = sum(1 for m in meds if m >= 85)
        e88 = sum(1 for m in meds if m >= 88)
        row.append(f'{e85}/{e88}' if meds else '—')
    print(' | '.join(row))
# concentración de la liga: cuántos 85+ hay en total y en cuántos clubes
print('\nconcentración de la élite de medias por temporada:')
print('temporada | total 85+ | clubes con 85+ | % en top2 clubes')
for temp in temporadas:
    por_club = defaultdict(int)
    for q, meds in PL[temp].items():
        por_club[q] = sum(1 for m in meds if m >= 85)
    total = sum(por_club.values())
    con_algo = sum(1 for v in por_club.values() if v > 0)
    top2 = sum(sorted(por_club.values(), reverse=True)[:2])
    pct = round(100 * top2 / total) if total else 0
    print(f'{temp} | {total} | {con_algo} | {pct}%')

# ---------- C) éxito -> refuerzo: la media crece tras ganar ----------
print('\n--- C) éxito->refuerzo: delta de fuerza top-11 tras título de liga vs sin título ---')
# palmarés de liga española por año (año de la temporada que termina: 2001 = 2000-01)
cur.execute("SELECT club_qid, ano, competicion FROM palmares WHERE competicion IN ('ESP-LL','UEFA-CL')")
titulos = defaultdict(list)   # (ano) -> [(club, comp)]
for q, a, comp in cur.fetchall():
    titulos[a].append((q, comp))

def temp_de_ano(ano):
    return f'{ano}-{str(ano + 1)[-2:]}'

# para cada campeón de liga: fuerza en el año del título y dos temporadas después
print('campeón (liga) | título | fuerza top11 ese año | +1 temp | +2 temp | delta+2')
deltas_campeon = []
deltas_restotop = []
for temp in temporadas:
    ano = int(temp[:4]) + 1   # año en que termina/entrega la temporada
    for q, comp in titulos.get(ano, []):
        if comp != 'ESP-LL':
            continue
        if q not in PL[temp]:
            continue
        f0 = top11(PL[temp][q])
        t1 = temp_de_ano(ano)      # temporada siguiente
        t2 = temp_de_ano(ano + 1)  # dos después
        f1 = top11(PL.get(t1, {}).get(q, [])) if q in PL.get(t1, {}) else None
        f2 = top11(PL.get(t2, {}).get(q, [])) if q in PL.get(t2, {}) else None
        d2 = round(f2 - f0, 2) if f2 else None
        if d2 is not None:
            deltas_campeon.append(d2)
        print(f'{nombre(q)} | {temp} | {f0:.1f} | {f1 if f1 else "—"} | {f2 if f2 else "—"} | {d2 if d2 is not None else "—"}')
# control: los clubes del top4 sin título en las mismas temporadas
print('\ncontrol — clubes top4 por fuerza SIN título de liga esa temporada: delta+2 medio')
for temp in temporadas[:len(temporadas) - 2]:
    ano = int(temp[:4]) + 1
    campeones = {q for q, comp in titulos.get(ano, []) if comp == 'ESP-LL'}
    fuerzas = sorted(((top11(m), q) for q, m in PL[temp].items()), reverse=True)
    t2 = temp_de_ano(ano + 1)
    for f0, q in fuerzas[:4]:
        if q in campeones or q not in PL.get(t2, {}):
            continue
        deltas_restotop.append(top11(PL[t2][q]) - f0)
if deltas_campeon and deltas_restotop:
    print(f'delta+2 medio campeones: {sum(deltas_campeon)/len(deltas_campeon):+.2f} (n={len(deltas_campeon)})')
    print(f'delta+2 medio top4 sin título: {sum(deltas_restotop)/len(deltas_restotop):+.2f} (n={len(deltas_restotop)})')

# ---------- D) la inercia del grande descendido ----------
print('\n--- D) inercia del grande descendido: fuerza antes del descenso vs al volver ---')
# casos: clubes que salen de ESP-LL y vuelven 1-2 temporadas después
print('club | última temp en Primera | top11 al bajar | retorno | top11 al volver | delta | años fuera')
casos = []
for q in {q for temp in PL.values() for q in temp}:
    en_liga = [t for t in temporadas if q in PL[t]]
    if len(en_liga) < 2:
        continue
    # detectar huecos: temporadas en las que no está y luego vuelve
    for i, t in enumerate(en_liga[:-1]):
        nxt = en_liga[i + 1]
        ano_t = int(t[:4])
        ano_n = int(nxt[:4])
        gap = ano_n - ano_t
        if gap >= 2:  # bajó al acabar t y volvió en nxt (gap-1 años fuera)
            f_baja = top11(PL[t][q])
            f_vuelve = top11(PL[nxt][q])
            casos.append((nombre(q), t, f_baja, nxt, f_vuelve, f_vuelve - f_baja, gap - 1))
casos.sort(key=lambda c: c[1])
for nom, t, fb, nv, fv, d, fuera in casos:
    print(f'{nom} | {t} | {fb:.1f} | {nv} | {fv:.1f} | {d:+.1f} | {fuera}')
# separar grandes (fuerza al bajar >= media de la liga) de modestos
media_liga = {t: sum(top11(m) for m in PL[t].values()) / len(PL[t]) for t in temporadas}
grandes_d = [c for c in casos if c[2] >= media_liga[c[1]]]
modestos_d = [c for c in casos if c[2] < media_liga[c[1]]]
if grandes_d:
    print(f'\nque bajaron con plantilla >= media de liga ({len(grandes_d)}): delta medio al volver {sum(c[5] for c in grandes_d)/len(grandes_d):+.2f}')
if modestos_d:
    print(f'que bajaron con plantilla < media de liga ({len(modestos_d)}): delta medio al volver {sum(c[5] for c in modestos_d)/len(modestos_d):+.2f}')
print('(delta pequeño en el grande = la plantilla SOBREVIVE al descenso: la escala')
print(' comercial sostiene la estructura cuando la televisión ya se fue — la inercia)')
# el caso canónico: Atlético 2000
print('\nel caso canónico de la era — Atlético de Madrid (descenso 2000, vuelta 2002):')
for temp in ('1999-00', '2000-01', '2002-03', '2003-04'):
    for q in PL.get(temp, {}):
        if 'tico de Madrid' in nombre(q):
            meds = sorted(PL[temp][q], reverse=True)
            print(f'  {temp}: top11 {top11(meds):.1f}, plantilla media {sum(meds)/len(meds):.1f}, n85+ {sum(1 for m in meds if m >= 85)}, max {meds[0]}')

# ---------- E) el modesto que se consolida ----------
print('\n--- E) el modesto en el año del ascenso: ¿crece la plantilla al consolidarse? ---')
# recién ascendidos: primera temporada en el censo tras no estar la anterior
print('club | asciende en | top11 año ascenso | +1 | +2 | delta+2 (los que se mantienen)')
deltas_mod = []
for q in {q for temp in PL.values() for q in temp}:
    en_liga = sorted(t for t in temporadas if q in PL[t])
    if not en_liga:
        continue
    primero = en_liga[0]
    if primero == temporadas[0]:
        continue  # no sabemos si era ascendido en el corte inicial
    idx = temporadas.index(primero)
    if idx == 0:
        continue
    f0 = top11(PL[primero][q])
    t1 = temporadas[idx + 1] if idx + 1 < len(temporadas) else None
    t2 = temporadas[idx + 2] if idx + 2 < len(temporadas) else None
    f1 = top11(PL[t1][q]) if t1 and q in PL.get(t1, {}) else None
    f2 = top11(PL[t2][q]) if t2 and q in PL.get(t2, {}) else None
    if f2 is not None:  # se mantuvo dos años: el consolidado
        deltas_mod.append(f2 - f0)
        print(f'{nombre(q)} | {primero} | {f0:.1f} | {f1 if f1 else "—"} | {f2:.1f} | {f2 - f0:+.1f}')
if deltas_mod:
    print(f'\ndelta+2 medio del ascendido que se consolida: {sum(deltas_mod)/len(deltas_mod):+.2f} (n={len(deltas_mod)})')
    print('(positivo y sostenido = el modesto que sube CRECE: el año del ascenso')
    print(' multiplica su capacidad — la textura del canal comercial del emergente)')

print('\n=== fin de la sonda — las conclusiones se cierran en §6 de ENTRE-TEMPORADAS ===')
