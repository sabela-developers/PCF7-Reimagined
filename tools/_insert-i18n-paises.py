# -*- coding: utf-8 -*-
# Reparación de la deuda real de PAÍSES cazada por la batería de regresión de
# la tanda de fin de temporada (ladrillo noche XIII): smoke-i18n-zonas falló
# en fr/previa y fr/moviola con fallback «Rusia». La causa raíz, atrapada con
# trampa de pila en tools/_probe-rusia.mjs (monkeypatch de missing.add — la
# deuda es aleatoria: depende de qué bolsa europea toque en el sorteo):
#
#   coachOf (app.js:70) — los clubes europeos de la bolsa UEFA no tienen
#   entrenador real y la cabecera del partido pinta en su lugar el PAÍS del
#   club con t(tm.country): «Grecia», «Rusia»… Solo 8 de los 42 países
#   posibles de la tabla COUNTRY_ES de packboot.js tenían fila en T (los que
#   ya eran países de liga jugable); los otros 38 caían a fallback cuando el
#   sorteo cruzaba al usuario con un club de ese país.
#
# app.js NO se toca: está contaminado por la reescritura paralela de la
# pizarra. La reparación es la del patrón consolidado de filas genéricas —
# los nombres de país son vocabulario traducible (como las copas), no datos
# propios, y la fila ya existente de «Italia»/«Escocia» es la vecina que
# marca convención y ancla (comprometida en HEAD, fuera del bloque paralelo).
# Una sola ejecución: verifica duplicados.
import sys, io, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

# (clave, [it, fr, de, pl, ru, ja, zh]) — los 38 países de COUNTRY_ES sin fila.
ROWS = [
    ('Albania',          ['Albania', 'Albanie', 'Albanien', 'Albania', 'Албания', 'アルバニア', '阿尔巴尼亚']),
    ('Armenia',          ['Armenia', 'Arménie', 'Armenien', 'Armenia', 'Армения', 'アルメニア', '亚美尼亚']),
    ('Austria',          ['Austria', 'Autriche', 'Österreich', 'Austria', 'Австрия', 'オーストリア', '奥地利']),
    ('Azerbaiyán',       ['Azerbaigian', 'Azerbaïdjan', 'Aserbaidschan', 'Azerbejdżan', 'Азербайджан', 'アゼルバイジャン', '阿塞拜疆']),
    ('Bélgica',          ['Belgio', 'Belgique', 'Belgien', 'Belgia', 'Бельгия', 'ベルギー', '比利时']),
    ('Bulgaria',         ['Bulgaria', 'Bulgarie', 'Bulgarien', 'Bułgaria', 'Болгария', 'ブルガリア', '保加利亚']),
    ('Bosnia',           ['Bosnia', 'Bosnie', 'Bosnien', 'Bośnia', 'Босния', 'ボスニア', '波黑']),
    ('Bielorrusia',      ['Bielorussia', 'Biélorussie', 'Belarus', 'Białoruś', 'Беларусь', 'ベラルーシ', '白俄罗斯']),
    ('Chipre',           ['Cipro', 'Chypre', 'Zypern', 'Cypr', 'Кипр', 'キプロス', '塞浦路斯']),
    ('Chequia',          ['Repubblica Ceca', 'Tchéquie', 'Tschechien', 'Czechy', 'Чехия', 'チェコ', '捷克']),
    ('Dinamarca',        ['Danimarca', 'Danemark', 'Dänemark', 'Dania', 'Дания', 'デンマーク', '丹麦']),
    ('Gales',            ['Galles', 'Pays de Galles', 'Wales', 'Walia', 'Уэльс', 'ウェールズ', '威尔士']),
    ('Irlanda del Norte', ['Irlanda del Nord', 'Irlande du Nord', 'Nordirland', 'Irlandia Północna', 'Северная Ирландия', '北アイルランド', '北爱尔兰']),
    ('España',           ['Spagna', 'Espagne', 'Spanien', 'Hiszpania', 'Испания', 'スペイン', '西班牙']),
    ('Estonia',          ['Estonia', 'Estonie', 'Estland', 'Estonia', 'Эстония', 'エストニア', '爱沙尼亚']),
    ('Finlandia',        ['Finlandia', 'Finlande', 'Finnland', 'Finlandia', 'Финляндия', 'フィンランド', '芬兰']),
    ('Georgia',          ['Georgia', 'Géorgie', 'Georgien', 'Gruzja', 'Грузия', 'ジョージア', '格鲁吉亚']),
    ('Grecia',           ['Grecia', 'Grèce', 'Griechenland', 'Grecja', 'Греция', 'ギリシャ', '希腊']),
    ('Croacia',          ['Croazia', 'Croatie', 'Kroatien', 'Chorwacja', 'Хорватия', 'クロアチア', '克罗地亚']),
    ('Hungría',          ['Ungheria', 'Hongrie', 'Ungarn', 'Węgry', 'Венгрия', 'ハンガリー', '匈牙利']),
    ('Irlanda',          ['Irlanda', 'Irlande', 'Irland', 'Irlandia', 'Ирландия', 'アイルランド', '爱尔兰']),
    ('Israel',           ['Israele', 'Israël', 'Israel', 'Izrael', 'Израиль', 'イスラエル', '以色列']),
    ('Kazajistán',       ['Kazakistan', 'Kazakhstan', 'Kasachstan', 'Kazachstan', 'Казахстан', 'カザフスタン', '哈萨克斯坦']),
    ('Lituania',         ['Lituania', 'Lituanie', 'Litauen', 'Litwa', 'Литва', 'リトアニア', '立陶宛']),
    ('Luxemburgo',       ['Lussemburgo', 'Luxembourg', 'Luxemburg', 'Luksemburg', 'Люксембург', 'ルクセンブルク', '卢森堡']),
    ('Letonia',          ['Lettonia', 'Lettonie', 'Lettland', 'Łotwa', 'Латвия', 'ラトビア', '拉脱维亚']),
    ('Moldavia',         ['Moldavia', 'Moldavie', 'Moldau', 'Mołdawia', 'Молдова', 'モルドバ', '摩尔多瓦']),
    ('Macedonia',        ['Macedonia', 'Macédoine', 'Mazedonien', 'Macedonia', 'Македония', 'マケドニア', '马其顿']),
    ('Países Bajos',     ['Paesi Bassi', 'Pays-Bas', 'Niederlande', 'Holandia', 'Нидерланды', 'オランダ', '荷兰']),
    ('Noruega',          ['Norvegia', 'Norvège', 'Norwegen', 'Norwegia', 'Норвегия', 'ノルウェー', '挪威']),
    ('Portugal',         ['Portogallo', 'Portugal', 'Portugal', 'Portugalia', 'Португалия', 'ポルトガル', '葡萄牙']),
    ('Rumanía',          ['Romania', 'Roumanie', 'Rumänien', 'Rumunia', 'Румыния', 'ルーマニア', '罗马尼亚']),
    ('Rusia',            ['Russia', 'Russie', 'Russland', 'Rosja', 'Россия', 'ロシア', '俄罗斯']),
    ('Serbia',           ['Serbia', 'Serbie', 'Serbien', 'Serbia', 'Сербия', 'セルビア', '塞尔维亚']),
    ('Eslovaquia',       ['Slovacchia', 'Slovaquie', 'Slowakei', 'Słowacja', 'Словакия', 'スロバキア', '斯洛伐克']),
    ('Eslovenia',        ['Slovenia', 'Slovénie', 'Slowenien', 'Słowenia', 'Словения', 'スロベニア', '斯洛文尼亚']),
    ('Suecia',           ['Svezia', 'Suède', 'Schweden', 'Szwecja', 'Швеция', 'スウェーデン', '瑞典']),
    ('Ucrania',          ['Ucraina', 'Ukraine', 'Ukraine', 'Ukraina', 'Украина', 'ウクライナ', '乌克兰']),
]

ANCLA = '    "Italia": '

path = 'public/js/i18n.js'
src = open(path, encoding='utf8').read()

for clave, _ in ROWS:
    if re.search(r'^    "' + re.escape(clave) + r'": \[', src, flags=re.M):
        print(f'la clave «{clave}» ya tiene fila — no se inserta nada')
        sys.exit(1)

def fmt(clave, vals):
    inner = ', '.join('"' + v.replace('\\', '\\\\').replace('"', '\\"') + '"' for v in vals)
    return f'    "{clave}": [{inner}],'

ancla = None
for line in src.split('\n'):
    if line.startswith(ANCLA):
        ancla = line
        break
if not ancla:
    print('no se encuentra el ancla «Italia» en el working tree')
    sys.exit(1)

bloque = '\n' + '\n'.join(fmt(c, v) for c, v in ROWS)
src = src.replace(ancla, ancla + bloque, 1)
open(path, 'w', encoding='utf8', newline='').write(src)
print(f'insertadas {len(ROWS)} filas de países tras la fila «Italia» (working tree; el commit quirúrgico las sube a HEAD solas)')
