# -*- coding: utf-8 -*-
"""mide-yoyo-real.py — BLOQUE de evidencia REAL del instrumento de medición
   de la deuda del yo-yo estructural (tronco mundo-vivo, documentada en el
   registro del smoke-permanencia-segunda en docs/ENTRE-TEMPORADAS.md §6:
   con el usuario en Segunda, la división no observada se rota por fuerza
   estática de semilla y la élite queda congelada). NO es un smoke ni toca
   el juego: es la sonda de evidencia REAL que alimenta el diseño cerrado,
   siguiendo el protocolo del tronco (medición con instrumento versionado
   -> diseño cerrado documentado -> implementación solo si la evidencia lo
   sostiene).

   Fuente: tools/db/pcf7.db — la base de datos de verdad del proyecto. La
   tabla plantilla es el censo de qué clubes militaron en cada competición
   cada temporada: la pertenencia a Primera es evidencia directa, no
   inferida. La rotación real se mide en las tres ligas con cobertura
   completa 2000-01..2026-27 (ESP-LL, ENG-PL, ITA-SA) para no anclar el
   diseño en una sola cultura de ascensos.

   Lo que mide (todo lo que el diseño necesita decidir):
   · tenure al descenso: cuántas temporadas consecutivas llevaba en
     Primera cada club que baja — 1 = recién ascendido (yo-yo), 2-3,
     4+ = establecido. La fracción de establecidos que caen es EL número
     que la abstracción actual no puede reproducir (es cero por
     construcción) y el que el brazo candidato tiene que acercar.
   · supervivencia del ascendido: fracción de subidos que sigue en
     Primera al cabo de 1/2/3 temporadas.
   · retorno del descendido (bounce-back): fracción de bajados que
     reaparece en Primera en 1/2/3 temporadas — mide la otra textura del
     yo-yo real, la vuelta rápida del que baja siendo fuerte.
   · élite congelada real: cuántos de los 20 clubes de la temporada
     semilla (2000-01) no descendieron NUNCA en las 26 transiciones — la
     congelación existe en la realidad (los grandes), la pregunta es su
     magnitud honesta.
   · volumen de rotación: clubes distintos que pasaron por Primera en 27
     temporadas y descensos por transición.

   Simplificaciones documentadas (ninguna invalida las magnitudes):
   · No vemos Segunda: la pertenencia es solo a Primera. Un club que baja
     y no vuelve en la ventana medida queda censurado en retorno, no en
     tenure ni en supervivencia.
   · La última transición completa es 2025-26 -> 2026-27 (la 2026-27 está
     en curso: su composición es conocida, su descenso no). El tenure y la
     supervivencia miran hacia atrás y no se censuran; el retorno sí se
     censura al final de la serie (se documenta por ventana).
   · Las fusiones/desapariciones reales se leen como descenso+no retorno:
     son raras en estas tres ligas y no mueven las magnitudes.

   Uso: python tools/visual/mide-yoyo-real.py  (lo invoca el instrumento
   mide-yoyo.mjs como bloque de referencia; puede ejecutarse suelto)."""
import sqlite3
import sys
import os
from collections import defaultdict

sys.stdout.reconfigure(encoding='utf-8')

DB = os.path.join(os.path.dirname(__file__), '..', 'db', 'pcf7.db')
db = sqlite3.connect(DB)
cur = db.cursor()

COMPS = ['ESP-LL', 'ENG-PL', 'ITA-SA']

def med(vals):
    vals = sorted(vals)
    n = len(vals)
    if not n: return 0.0
    return vals[n // 2] if n % 2 else (vals[n // 2 - 1] + vals[n // 2]) / 2

print('=' * 74)
print('EVIDENCIA REAL — la rotación de Primera en 27 temporadas (pcf7.db)')
print('=' * 74)

agregado = defaultdict(list)   # métrica -> valores por liga, para el agregado

for comp in COMPS:
    # censo: temporada -> conjunto de clubes en Primera
    cur.execute('SELECT DISTINCT temporada, club_qid FROM plantilla WHERE competicion=?', (comp,))
    por_temp = defaultdict(set)
    for temp, qid in cur.fetchall():
        por_temp[temp].add(qid)
    temps = sorted(por_temp.keys())
    nombres = {}
    cur.execute('SELECT qid, nombre FROM club')
    for q, n in cur.fetchall():
        nombres[q] = n

    print()
    print('-' * 74)
    print('%s — %d temporadas (%s .. %s), %d clubes distintos en Primera'
          % (comp, len(temps), temps[0], temps[-1],
             len(set().union(*por_temp.values()))))
    print('-' * 74)

    # transiciones completas: t -> t+1 con ambas composiciones conocidas
    tenures = []          # tenure de cada club descendido
    detalle_desc = []     # (temporada, club, tenure) para textura
    caidos = defaultdict(int)   # club -> veces que descendió
    for i in range(len(temps) - 1):
        t, tn = temps[i], temps[i + 1]
        bajan = por_temp[t] - por_temp[tn]
        for club in bajan:
            # tenure: temporadas consecutivas en Primera hasta t inclusive
            ten = 1
            j = i - 1
            while j >= 0 and club in por_temp[temps[j]]:
                ten += 1
                j -= 1
            tenures.append(ten)
            caidos[club] += 1
            detalle_desc.append((t, club, ten))

    n_desc = len(tenures)
    t1 = sum(1 for x in tenures if x == 1)
    t23 = sum(1 for x in tenures if x in (2, 3))
    t4 = sum(1 for x in tenures if x >= 4)
    print('descensos medidos: %d en %d transiciones (%.2f por verano)'
          % (n_desc, len(temps) - 1, n_desc / (len(temps) - 1)))
    print('tenure al descenso: media %.2f, mediana %.1f' % (sum(tenures) / n_desc, med(tenures)))
    print('  tenure 1 (yo-yo recién ascendido): %d de %d = %.1f%%' % (t1, n_desc, 100 * t1 / n_desc))
    print('  tenure 2-3 (asentado corto):       %d de %d = %.1f%%' % (t23, n_desc, 100 * t23 / n_desc))
    print('  tenure 4+ (ESTABLECIDO):           %d de %d = %.1f%%' % (t4, n_desc, 100 * t4 / n_desc))
    agregado['t1'].append(t1 / n_desc)
    agregado['t23'].append(t23 / n_desc)
    agregado['t4'].append(t4 / n_desc)
    agregado['tenure_media'].append(sum(tenures) / n_desc)

    # supervivencia del ascendido: los que entran nuevos en t, ¿siguen en t+1/t+2/t+3?
    sup = {1: [], 2: [], 3: []}
    for i in range(1, len(temps)):
        t = temps[i]
        nuevos = por_temp[t] - por_temp[temps[i - 1]]
        for club in nuevos:
            for k in (1, 2, 3):
                if i + k < len(temps):
                    sup[k].append(1 if club in por_temp[temps[i + k]] else 0)
    for k in (1, 2, 3):
        if sup[k]:
            v = sum(sup[k]) / len(sup[k])
            print('supervivencia del ascendido a %d temporada(s): %.1f%% (n=%d)' % (k, 100 * v, len(sup[k])))
            agregado['sup%d' % k].append(v)

    # retorno del descendido: en la transición i el club baja (está en
    # temps[i], no en temps[i+1] — la primera temporada fuera es i+1 por
    # construcción). Bounce-back inmediato = reaparece en temps[i+2] (una
    # sola temporada en Segunda); retorno en ≤2/≤3 años fuera = reaparece
    # en cualquiera de las ventanas siguientes. Censurado al final de la
    # serie: cada ventana solo computa los descensos con horizonte
    # suficiente (se documenta la n de cada una).
    ret = {1: [], 2: [], 3: []}
    for i in range(len(temps) - 1):
        t, tn = temps[i], temps[i + 1]
        bajan = por_temp[t] - por_temp[tn]
        for club in bajan:
            for k in (1, 2, 3):
                # horizonte necesario: temps[i+1+k] existe
                if i + 1 + k < len(temps):
                    vuelve = any(club in por_temp[temps[i + 2 + off]] for off in range(k))
                    ret[k].append(1 if vuelve else 0)
    for k in (1, 2, 3):
        if ret[k]:
            v = sum(ret[k]) / len(ret[k])
            print('retorno del descendido a los %d año(s):      %.1f%% (n=%d)' % (k, 100 * v, len(ret[k])))
            agregado['ret%d' % k].append(v)

    # élite congelada real: clubes de la semilla 2000-01 que no bajaron nunca
    semilla = por_temp[temps[0]]
    eternos = [c for c in semilla if caidos[c] == 0 and all(c in por_temp[t] for t in temps)]
    print('élite sin un solo descenso en 27 temporadas: %d de %d de la semilla -> %s'
          % (len(eternos), len(semilla), ', '.join(sorted(nombres.get(c, c) for c in eternos)) or '(ninguno)'))
    agregado['eternos'].append(len(eternos) / len(semilla))

    # textura: los descensos de ESTABLECIDOS (tenure 4+) de las primeras temporadas,
    # la prueba de que la élite real sí rota
    ejemplos = [(t, nombres.get(c, c), ten) for (t, c, ten) in detalle_desc if ten >= 4][:8]
    print('textura de establecidos caídos (muestra): ' + '; '.join('%s %s (tenure %d)' % e for e in ejemplos))

print()
print('=' * 74)
print('AGREGADO DE LAS TRES LIGAS (la referencia del diseño, no de una sola cultura)')
print('=' * 74)
def agg(key, fmt='%.1f%%'):
    vals = agregado[key]
    return fmt % (100 * sum(vals) / len(vals))
print('fracción de descendidos con tenure 1 (yo-yo):     %s' % agg('t1'))
print('fracción de descendidos con tenure 2-3:           %s' % agg('t23'))
print('fracción de descendidos ESTABLECIDOS (tenure 4+): %s' % agg('t4'))
print('tenure medio al descenso: %.2f temporadas' % (sum(agregado['tenure_media']) / len(agregado['tenure_media'])))
print('supervivencia del ascendido: 1a %s · 2a %s · 3a %s' % (agg('sup1'), agg('sup2'), agg('sup3')))
print('retorno del descendido:     1a %s · 2a %s · 3a %s' % (agg('ret1'), agg('ret2'), agg('ret3')))
print('fracción de la semilla sin un solo descenso:      %s' % agg('eternos'))
print()
print('LECTURA PARA EL DISEÑO: la abstracción actual produce tenure-1 en el')
print('100%% de los descensos de la división no observada y élite eterna en el')
print('100%% de la semilla. La realidad tiene una fracción mayoritaria de')
print('establecidos cayendo cada verano — el hueco de magnitud existe si esas')
print('fracciones son grandes, y el brazo candidato se mide por cuánto las acerca.')
