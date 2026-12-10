# -*- coding: utf-8 -*-
# Inserción del lote i18n de EMPLEADOS F3.2 (cuerpo médico): nombres de los 2
# roles contratables nuevos (fisioterapeuta, especialista en rehabilitación),
# sus características nuevas, especialidades y descripciones de efecto, los 2
# cursos nuevos y la nota de la enfermería. Una sola ejecución: verifica
# duplicados antes.
# OJO reutilizos (NO se insertan): «Lesiones musculares» (especie del médico,
# misma cadena que la especie del fisio), «Recuperación»/«Prevención» (attrs)
# y «Seguimiento::medico» (acepción clínica correcta para el rehabilitador).
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
# ----- roles de la hornada -----
("Fisioterapeuta", ["Fisioterapista","Kinésithérapeute","Physiotherapeut","Fizjoterapeuta","Физиотерапевт","フィジオセラピスト","理疗师"]),
("Especialista en rehabilitación", ["Specialista in riabilitazione","Spécialiste en rééducation","Rehabilitationsspezialist","Specjalista ds. rehabilitacji","Специалист по реабилитации","リハビリテーション専門家","康复专家"]),
# ----- características nuevas -----
("Rehabilitación", ["Riabilitazione","Rééducation","Rehabilitation","Rehabilitacja","Реабилитация","リハビリテーション","康复"]),
("Tratamiento", ["Trattamento","Traitement","Behandlung","Leczenie","Лечение","治療","治疗"]),
("Recuperación funcional", ["Recupero funzionale","Récupération fonctionnelle","Funktionelle Genesung","Rehabilitacja funkcjonalna","Функциональное восстановление","機能的回復","功能性恢复"]),
("Readaptación", ["Riadattamento","Réadaptation","Readaptation","Readaptacja","Реадаптация","再適応","再适应"]),
# ----- especialidades (nombres) -----
("Recuperación rápida", ["Recupero rapido","Récupération rapide","Schnelle Genesung","Szybki powrót do zdrowia","Быстрое восстановление","迅速な回復","快速恢复"]),
("Lesiones articulares", ["Lesioni articolari","Blessures articulaires","Gelenkverletzungen","Urazy stawów","Травмы суставов","関節の怪我","关节伤病"]),
("Rehabilitación avanzada", ["Riabilitazione avanzata","Rééducation avancée","Fortgeschrittene Rehabilitation","Zaawansowana rehabilitacja","Продвинутая реабилитация","高度なリハビリテーション","高级康复"]),
("Lesiones graves", ["Lesioni gravi","Blessures graves","Schwere Verletzungen","Poważne urazy","Тяжёлые травмы","重傷","严重伤病"]),
("Recuperación articular", ["Recupero articolare","Récupération articulaire","Gelenkgenesung","Powrót do sprawności stawów","Восстановление суставов","関節の回復","关节恢复"]),
# ----- descripciones de efecto medible -----
("Las recuperaciones se acortan.", ["I recuperi si accorciano.","Les récupérations sont raccourcies.","Die Genesungszeiten verkürzen sich.","Powroty do zdrowia są krótsze.","Восстановление сокращается.","回復期間が短くなる。","恢复时间缩短。"]),
("Las lesiones musculares recuperan más rápido.", ["Le lesioni muscolari guariscono più in fretta.","Les blessures musculaires guérissent plus vite.","Muskelverletzungen heilen schneller.","Urazy mięśni goją się szybciej.","Мышечные травмы заживают быстрее.","筋肉の怪我の回復が速い。","肌肉伤病恢复更快。"]),
("Las lesiones articulares recuperan más rápido.", ["Le lesioni articolari guariscono più in fretta.","Les blessures articulaires guérissent plus vite.","Gelenkverletzungen heilen schneller.","Urazy stawów goją się szybciej.","Травмы суставов заживают быстрее.","関節の怪我の回復が速い。","关节伤病恢复更快。"]),
("Las lesiones graves acortan su rehabilitación.", ["Le lesioni gravi accorciano la loro riabilitazione.","Les blessures graves raccourcissent leur rééducation.","Schwere Verletzungen verkürzen ihre Rehabilitation.","Poważne urazy skracają swoją rehabilitację.","Тяжёлые травмы сокращают свою реабилитацию.","重傷のリハビリが短くなる。","严重伤病的康复期缩短。"]),
("Las lesiones graves recuperan antes.", ["Le lesioni gravi guariscono prima.","Les blessures graves guérissent plus tôt.","Schwere Verletzungen heilen früher aus.","Poważne urazy goją się wcześniej.","Тяжёлые травмы заживают раньше.","重傷の回復が早まる。","严重伤病更早恢复。"]),
("Las lesiones articulares acortan su recuperación.", ["Le lesioni articolari accorciano il loro recupero.","Les blessures articulaires raccourcissent leur guérison.","Gelenkverletzungen verkürzen ihre Genesung.","Urazy stawów skracają swój powrót do zdrowia.","Травмы суставов сокращают своё восстановление.","関節の怪我の回復期間が短くなる。","关节伤病的恢复期缩短。"]),
# ----- cursos de la hornada -----
("Técnicas de rehabilitación", ["Tecniche di riabilitazione","Techniques de rééducation","Rehabilitationstechniken","Techniki rehabilitacji","Методы реабилитации","リハビリテーション技術","康复技术"]),
("Readaptación deportiva", ["Readattamento sportivo","Réadaptation sportive","Sportliche Readaptation","Readaptacja sportowa","Спортивная реадаптация","スポーツ再適応","运动再适应"]),
# ----- pantalla: nota de la enfermería -----
("El fisioterapeuta y el especialista en rehabilitación, si el club cubre esos puestos en Empleados, acortan las bajas de su familia: musculares, articulares o graves. Su trabajo suma con el del médico hasta un tope — una lesión grave siempre es un contratiempo serio.", ["Il fisioterapista e lo specialista in riabilitazione, se il club copre questi ruoli in Dipendenti, accorciano le assenze della loro famiglia: muscolari, articolari o gravi. Il loro lavoro si somma a quello del medico fino a un limite — una lesione grave è sempre un contrattempo serio.","Le kinésithérapeute et le spécialiste en rééducation, si le club couvre ces postes dans Employés, raccourcissent les absences de leur famille : musculaires, articulaires ou graves. Leur travail s'ajoute à celui du médecin jusqu'à un plafond — une blessure grave reste toujours un contretemps sérieux.","Der Physiotherapeut und der Rehabilitationsspezialist verkürzen, falls der Verein diese Stellen unter Mitarbeiter besetzt, die Ausfälle ihrer Familie: muskuläre, Gelenk- oder schwere. Ihre Arbeit summiert sich mit der des Arztes bis zu einer Obergrenze — eine schwere Verletzung bleibt immer ein ernstes Ärgernis.","Fizjoterapeuta i specjalista ds. rehabilitacji, jeśli klub obsadza te stanowiska w Pracownikach, skracają absencje swojej rodziny: mięśniowe, stawowe lub poważne. Ich praca sumuje się z pracą lekarza do pewnego limitu — poważny uraz zawsze jest poważnym problemem.","Физиотерапевт и специалист по реабилитации, если клуб закрывает эти должности в разделе «Сотрудники», сокращают сроки своей семьи травм: мышечных, суставных или тяжёлых. Их работа суммируется с работой врача до предела — тяжёлая травма всегда серьёзная неприятность.","フィジオセラピストとリハビリテーション専門家は、クラブが「スタッフ」でそのポストを埋めていれば、担当する系統の離脱を短縮する：筋肉系、関節系、または重傷。彼らの働きは上限まで医師のそれと合算される—重傷は常に深刻な痛手だ。","如果俱乐部在员工页面填补了这些职位，理疗师和康复专家可以缩短其对应类型的伤停时间：肌肉、关节或重伤。他们的工作与医生的叠加，但有上限——严重伤病始终是沉重的打击。"]),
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

bloque = '    // ----- Empleados F3.2: cuerpo médico (roles, attrs, specs, efectos, cursos, enfermería) -----\n'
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
