# -*- coding: utf-8 -*-
# Inserción del lote i18n de EMPLEADOS F1.5 (ojeo del mercado: insignia,
# aviso de bolsa sin rastrear y notas de la bolsa en la liga inventada).
# Una sola ejecución: verifica duplicados antes de tocar nada.
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
# ----- ojeo del mercado: insignia y aviso de la bolsa -----
("informe de ojeadores", ["rapporto degli osservatori","rapport des recruteurs","Scouting-Bericht","raport skautów","отчёт скаутов","スカウトレポート","球探报告"]),
("{n} jugadores sin rastrear — un mejor ojeador ampliaría la agenda.", ["{n} giocatori non tracciati — un osservatore migliore amplierebbe la lista.","{n} joueurs non suivis — un meilleur recruteur élargirait la liste.","{n} Spieler nicht beobachtet — ein besserer Scout würde die Liste erweitern.","{n} zawodników bez obserwacji — lepszy skaut poszerzyłby listę.","{n} игроков вне наблюдения — более сильный скаут расширил бы список.","{n}人の選手が未追跡 — より良いスカウトならリストが広がります。","{n}名球员未被追踪——更好的球探会扩大名单。"]),
# ----- notas de la bolsa de ojeo (liga inventada data.js) -----
("Promesa con criterio del mediocampo culé", ["Promessa di criterio del centrocampo blaugrana","Promesse avec du discernement au milieu culé","Verständiges Mittelfeld-Talent der Blaugrana","Obiecujący rozgrywający środka Barcy","Перспективный распасовщик центра поля «Барсы»","バルサ中盤の賢い逸材","巴萨中场有头脑的新秀"]),
("Extremo vertical de la cantera bética", ["Esterno verticale del vivaio bético","Ailier vertical du centre de formation bétique","Vertikaler Flügel aus der Betis-Schmiede","Pionowy skrzydłowy z akademii Betisu","Вертикальный вингер из академии «Бетиса»","ベティス下部組織出身の縦に速いウイング","贝蒂斯青训的纵向边锋"]),
("Interior trabajador, tiro lejano", ["Mezzala operaia, tiro da lontano","Milieu travailleur, frappe lointaine","Arbeitswilliger Halbspieler, Weitschuss","Pracowity pomocnik, strzał z dystansu","Трудолюбивый полузащитник, дальний удар","汗かき役のインサイドハーフ、遠目のシュート","勤勉的中前卫，远射出色"]),
("Mediapunta técnico sin explotar", ["Trequartista tecnico inespresso","Meneur technique encore inexprimé","Technischer Spielmacher ohne Durchbruch","Techniczny rozgrywający niewykorzystany","Техничный плеймейкер без раскрытия","未完のテクニカルなトップ下","尚未兑现的技术型前腰"]),
("Central serio de la cantera racinguista", ["Centrale serio del vivaio del Racing","Défenseur central sérieux du centre de formation du Racing","Solider Innenverteidiger aus der Racing-Schmiede","Solidny środkowy obrońca z akademii Racingu","Надёжный центральный защитник из академии «Расинга»","ラシン下部組織の堅実なセンターバック","桑坦德青训的稳健中卫"]),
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
    return '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'

bloque = '    // ----- Empleados F1.5: ojeo del mercado (insignia, aviso de bolsa, notas data.js) -----\n'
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
