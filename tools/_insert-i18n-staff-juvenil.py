# -*- coding: utf-8 -*-
# Inserción del lote i18n de EMPLEADOS F3.5 (scouting juvenil): nombre del
# rol contratable, sus 2 características nuevas, las especialidades con su
# descripción de efecto medible, el curso nuevo y la fila de la lectura de
# potencial (una sola para mercado y filial — misma acepción exacta).
# Una sola ejecución: verifica duplicados antes.
# OJO reutilizos (NO se insertan — misma acepción exacta, verificado):
# · «Detección» y «Evaluación de potencial» ya existen como filas de attrs
#   (F1 y F3.3) — el juvenil comparte esas características.
# · «Técnica»/«Física» existen como attrs de porteros/preparador y NO se
#   reutilizan: acepción distinta (capacidad técnica propia vs lectura de
#   mercado). La especialidad de mercado se llama «Proyección técnica».
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
# ----- rol de la hornada -----
("Ojeador juvenil", ["Osservatore giovanile","Recruteur junior","Jugendscout","Skaut młodzieżowy","Скаут молодёжи","ユーススカウト","青年球探"]),
# ----- características nuevas -----
("Habilidades", ["Abilità","Capacités","Fähigkeiten","Zdolności","Навыки","能力","能力"]),
("Proyección", ["Proiezione","Projection","Projektion","Projekcja","Прогноз","プロジェクション","预测"]),
# ----- especialidades (nombres) -----
("Detección precoz", ["Rilevamento precoce","Détection précoce","Früherkennung","Wczesne wykrywanie","Раннее обнаружение","早期発見","早期发现"]),
("Potencial", ["Potenziale","Potentiel","Potenzial","Potencjał","Потенциал","ポテンシャル","潜力"]),
("Proyección técnica", ["Proiezione tecnica","Projection technique","Technische Projektion","Projekcja techniczna","Технический прогноз","技術予測","技术预测"]),
# ----- especialidades (descripción del efecto medible) -----
("Descubre jóvenes y perlas de cantera antes que nadie, por orden de techo real.", ["Scopre giovani e perle del vivaio prima di chiunque altro, in ordine di vero potenziale.","Découvre les jeunes et les pépites des centres de formation avant tout le monde, par ordre de potentiel réel.","Entdeckt Jungspieler und Nachwuchsjuwelen vor allen anderen, geordnet nach ihrem wahren Potenzial.","Odkrywa młodych i perły akademii przed innymi, w kolejności realnego potencjału.","Обнаруживает молодых и жемчужины академий раньше всех, в порядке реального потенциала.","若手と育成の逸材を誰よりも早く、真の上限順に発掘する。","比任何人都更早发现青年球员和青训瑰宝，按真实上限排序。"]),
("Estima con precisión el techo de las perlas del filial.", ["Stima con precisione il potenziale delle perle della Primavera.","Estime avec précision le potentiel des pépites de la réserve.","Schätzt das Potenzial der Reservejuwelen präzise ein.","Szacuje z precyzją potencjał perełek rezerw.","Точно оценивает потенциал жемчужин дубля.","ユースの逸材の上限を正確に見積もる。","精确评估梯队明珠的潜力上限。"]),
("Estima con precisión el techo de los jóvenes del mercado nacional.", ["Stima con precisione il potenziale dei giovani del mercato nazionale.","Estime avec précision le potentiel des jeunes du marché national.","Schätzt das Potenzial der Jungspieler auf dem nationalen Markt präzise ein.","Szacuje z precyzją potencjał młodych na rynku krajowym.","Точно оценивает потенциал молодых игроков национального рынка.","国内市場の若手の上限を正確に見積もる。","精确评估国内市场青年球员的潜力上限。"]),
# ----- curso de la hornada -----
("Scouting juvenil", ["Scouting giovanile","Scouting junior","Jugend-Scouting","Skouting młodzieżowy","Скаутинг молодёжи","ユーススカウティング","青年球探工作"]),
# ----- la lectura de potencial visible (mercado y filial, misma acepción) -----
("Potencial {n}", ["Potenziale {n}","Potentiel {n}","Potenzial {n}","Potencjał {n}","Потенциал {n}","ポテンシャル{n}","潜力{n}"]),
]

src = open('public/js/i18n.js', encoding='utf8').read()

m = re.search(r'const T = \{([\s\S]*?)\n  \};', src)
existing = set()
for km in re.finditer(r'^    "((?:[^"\\]|\\.)*)": \[', m.group(1), re.M):
    existing.add(json.loads('"' + km.group(1) + '"'))

dups = [k for k, _ in ROWS if k in existing]
if dups:
    print('DUPLICADOS, no se inserta nada:', dups)
    sys.exit(1)
seen = set()
for k, _ in ROWS:
    if k in seen:
        print('repetida en el lote:', k); sys.exit(1)
    seen.add(k)

def jsstr(s):
    return json.dumps(s, ensure_ascii=False)

bloque = '    // ----- Empleados F3.5: scouting juvenil (rol, attrs, specs, curso, lectura de potencial) -----\n'
lineas = []
for k, tr in ROWS:
    if len(tr) != 7:
        print('fila sin 7 traducciones:', k); sys.exit(1)
    lineas.append('    ' + jsstr(k) + ': [' + ', '.join(jsstr(x) for x in tr) + '],')
bloque += '\n'.join(lineas) + '\n'

anchor = '\n  };\n  /* eslint-enable max-len */'
if anchor not in src:
    print('no se encuentra el ancla de cierre de T'); sys.exit(1)
src = src.replace(anchor, '\n' + bloque + anchor, 1)
open('public/js/i18n.js', 'w', encoding='utf8').write(src)
print('insertadas', len(ROWS), 'filas; T tenia', len(existing))
