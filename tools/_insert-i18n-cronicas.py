# -*- coding: utf-8 -*-
# Reparación de la deuda i18n REAL descubierta por el harness nuevo de zonas
# menores (tools/visual/smoke-i18n-zonas.mjs, ladrillo noche XII) en su primer
# recorrido vivo — ningún probe la había visto porque exige estados profundos:
# una roja en el partido jugado por la interfaz («¡Tarjeta roja para {p}!»,
# y con ella su hermana de segunda amarilla) y una crónica de Champions en el
# diario (la categoría de la crónica de copa es el short de la competición,
# league.js:1915, y se pinta con t(n.cat) — «Champions» no tenía fila).
#
# Inventario honesto completo antes de insertar (tools/_probe-cronicas.py):
# de las 24 claves key: de league.js solo estas 2 de tarjetas carecían de
# fila; de los shorts de competición posibles como categoría solo «Champions»/
# «Champions League» no tenían (Copa del Rey, Copa de la UEFA, UEFA, Europa
# League y Copa ya flexionan con filas genéricas — «Champions» sigue ese
# mismo patrón consolidado: el short internacional en it/fr/de como «UEFA»,
# y la forma nativa en pl/ru/ja/zh como «Liga Europy»/«ヨーロッパリーグ»).
#
# Convenciones copiadas de las filas vecinas («Tarjeta amarilla para {p}»,
# «¡Gol de {p}!», «Penaltis…¡Pasamos!»): espacio francés antes de » !/:「,
# signo final japonés/chino, «удаление»/«Platzverweis» como término nativo de
# expulsión. «两黄变一红» es LA expresión china estándar de la segunda amarilla.
#
# Anclas comprometidas en HEAD (fuera del bloque paralelo) para que el commit
# quirúrgico no arrastre trabajo ajeno. Una sola ejecución: verifica duplicados.
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

# (clave, [it, fr, de, pl, ru, ja, zh], ancla tras la que insertar)
ROWS = [
    ('¡Tarjeta roja para {p}!',
     ['Cartellino rosso per {p}!', 'Carton rouge pour {p} !', 'Rote Karte für {p}!',
      'Czerwona kartka dla {p}!', 'Красная карточка: {p}!', '{p}にレッドカード！', '{p}吃到红牌！'],
     '    "Tarjeta amarilla para {p}"'),
    ('Segunda amarilla para {p}: ¡expulsado!',
     ['Secondo cartellino giallo per {p}: espulso!', 'Second carton jaune pour {p} : expulsé !',
      'Zweite Gelbe Karte für {p}: Platzverweis!', 'Druga żółta kartka dla {p}: wyrzucenie!',
      'Вторая жёлтая карточка: {p} — удаление!', '{p}に2枚目のイエローカードで退場！', '{p}两黄变一红被罚下！'],
     '    "Tarjeta amarilla para {p}"'),
    ('Champions',
     ['Champions', 'Champions', 'Champions', 'Liga Mistrzów', 'Лига чемпионов', 'チャンピオンズリーグ', '欧冠'],
     '    "UEFA"'),
]

path = 'public/js/i18n.js'
src = open(path, encoding='utf8').read()

for clave, _, _ in ROWS:
    if f'"{clave}"' in src:
        print(f'la clave «{clave}» ya tiene fila — no se inserta nada')
        sys.exit(1)

def fmt(clave, vals):
    inner = ', '.join('"' + v.replace('\\', '\\\\').replace('"', '\\"') + '"' for v in vals)
    return f'    "{clave}": [{inner}],'

def ancla_linea(prefijo):
    for line in src.split('\n'):
        if line.startswith(prefijo):
            return line
    return None

out = src
# las tarjetas se insertan juntas tras la amarilla: primero se compone el bloque
tarjetas = [(c, v, a) for c, v, a in ROWS if 'amarilla' in c or 'roja' in c]
otras = [(c, v, a) for c, v, a in ROWS if not ('amarilla' in c or 'roja' in c)]

anchor_tarj = ancla_linea('    "Tarjeta amarilla para {p}"')
if not anchor_tarj:
    print('no se encuentra la fila ancla «Tarjeta amarilla para {p}»')
    sys.exit(1)
bloque_t = '\n'.join(fmt(c, v) for c, v, _ in tarjetas)
out = out.replace(anchor_tarj, anchor_tarj + '\n' + bloque_t, 1)

for clave, vals, anchor_prefix in otras:
    anchor = ancla_linea(anchor_prefix)
    if not anchor:
        print(f'no se encuentra la fila ancla {anchor_prefix!r}')
        sys.exit(1)
    out = out.replace(anchor, anchor + '\n' + fmt(clave, vals), 1)

if out == src:
    print('el reemplazo no hizo nada')
    sys.exit(1)
open(path, 'w', encoding='utf8', newline='\n').write(out)
print('insertadas 3 filas (tarjeta roja / segunda amarilla / Champions) junto a sus anclas')
