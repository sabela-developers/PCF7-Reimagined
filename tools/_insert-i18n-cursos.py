# -*- coding: utf-8 -*-
# Inserción del lote i18n de EMPLEADOS F2 (cursos de formación: 38 nombres
# de curso del catálogo staffdef, literales de la sección de formación de
# la ficha del empleado y plantillas de noticias/ledger).
# Una sola ejecución: verifica duplicados antes de tocar nada.
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
# ----- cursos del catálogo staffdef (nombres) -----
("Investigación básica", ["Ricerca di base","Recherche de base","Grundlegende Recherche","Podstawy badań","Базовое исследование","基礎調査","基础调研"]),
("Investigación avanzada", ["Ricerca avanzata","Recherche avancée","Fortgeschrittene Recherche","Zaawansowane badania","Продвинутое исследование","高度調査","高级调研"]),
("Negociación profesional", ["Negoziazione professionale","Négociation professionnelle","Professionelles Verhandeln","Negocjacje zawodowe","Профессиональные переговоры","プロ交渉術","职业谈判"]),
("Análisis avanzado", ["Analisi avanzata","Analyse avancée","Erweiterte Analyse","Analiza zaawansowana","Продвинутый анализ","高度分析","高级分析"]),
("Inteligencia de mercado", ["Intelligence di mercato","Intelligence du marché","Marktintelligenz","Inteligencja rynkowa","Рыночная разведка","市場インテリジェンス","市场情报"]),
("Metodología del entrenamiento", ["Metodologia dell'allenamento","Méthodologie de l'entraînement","Trainingsmethodik","Metodologia treningu","Методология тренировок","トレーニング方法論","训练方法论"]),
("Observación de rivales", ["Osservazione degli avversari","Observation des adversaires","Gegnerbeobachtung","Obserwacja rywali","Наблюдение за соперниками","対戦相手の観察","对手观察"]),
("Dirección de grupos", ["Gestione dei gruppi","Direction de groupes","Gruppenführung","Zarządzanie grupami","Управление группами","グループ指導","团队管理"]),
("Análisis táctico", ["Analisi tattica","Analyse tactique","Taktikanalyse","Analiza taktyczna","Тактический анализ","戦術分析","战术分析"]),
("Diagnóstico de lesiones", ["Diagnosi degli infortuni","Diagnostic des blessures","Verletzungsdiagnostik","Diagnostyka urazów","Диагностика травм","怪我の診断","伤病诊断"]),
("Prevención deportiva", ["Prevenzione sportiva","Prévention sportive","Sportprävention","Prewencja sportowa","Спортивная профилактика","スポーツ予防","运动预防"]),
("Medicina muscular", ["Medicina muscolare","Médecine musculaire","Muskelmedizin","Medycyna mięśniowa","Мышечная медицина","筋肉医学","肌肉医学"]),
# «Medicina deportiva» NO se inserta: ya tiene fila como especialidad del médico
# (bloque Empleados F1) y el curso la reutiliza — misma cadena, misma traducción.
("Control presupuestario", ["Controllo di bilancio","Contrôle budgétaire","Budgetkontrolle","Kontrola budżetu","Бюджетный контроль","予算管理","预算控制"]),
("Gestión de inversiones", ["Gestione degli investimenti","Gestion des investissements","Investmentmanagement","Zarządzanie inwestycjami","Управление инвестициями","投資管理","投资管理"]),
("Economía deportiva", ["Economia dello sport","Économie du sport","Sportökonomie","Ekonomia sportu","Спортивная экономика","スポーツ経済学","体育经济"]),
("Dirección financiera", ["Direzione finanziaria","Direction financière","Finanzleitung","Zarządzanie finansami","Финансовое управление","財務管理","财务管理"]),
("Organización de ojeadores", ["Organizzazione degli osservatori","Organisation des recruteurs","Scout-Organisation","Organizacja skautów","Организация скаутов","スカウト組織","球探组织"]),
("Detección de talento", ["Individuazione del talento","Détection du talent","Talenterkennung","Wykrywanie talentu","Выявление таланта","才能発掘","人才识别"]),
("Evaluación de futbolistas", ["Valutazione dei calciatori","Évaluation des footballeurs","Spielerbewertung","Ocena piłkarzy","Оценка футболистов","選手評価","球员评估"]),
("Dirección de scouting", ["Direzione dello scouting","Direction du scouting","Scouting-Leitung","Kierowanie skautingiem","Руководство скаутингом","スカウト指揮","球探管理"]),
("Entrenamiento de la resistencia", ["Allenamento della resistenza","Entraînement de l'endurance","Ausdauertraining","Trening wytrzymałości","Тренировка выносливости","持久力トレーニング","耐力训练"]),
("Desarrollo de la fuerza", ["Sviluppo della forza","Développement de la force","Kraftentwicklung","Rozwój siły","Развитие силы","筋力開発","力量发展"]),
("Velocidad y explosividad", ["Velocità ed esplosività","Vitesse et explosivité","Schnelligkeit und Explosivität","Szybkość i eksplozywność","Скорость и взрывная сила","スピードと爆発力","速度与爆发力"]),
("Recuperación deportiva", ["Recupero sportivo","Récupération sportive","Sportliche Regeneration","Regeneracja sportowa","Спортивное восстановление","スポーツ回復","运动恢复"]),
("Preparación física", ["Preparazione fisica","Préparation physique","Körperliche Vorbereitung","Przygotowanie fizyczne","Физическая подготовка","フィジカル準備","体能训练"]),
("Planificación de cargas", ["Pianificazione dei carichi","Planification des charges","Belastungsplanung","Planowanie obciążeń","Планирование нагрузок","負荷計画","负荷规划"]),
("Dirección deportiva", ["Direzione sportiva","Direction sportive","Sportliche Leitung","Dyrekcja sportowa","Спортивное руководство","スポーツディレクション","体育管理"]),
("Análisis de mercado", ["Analisi di mercato","Analyse du marché","Marktanalyse","Analiza rynku","Анализ рынка","市場分析","市场分析"]),
("Negociación de contratos", ["Negoziazione dei contratti","Négociation des contrats","Vertragsverhandlung","Negocjacje kontraktów","Переговоры по контрактам","契約交渉","合同谈判"]),
("Planificación de plantillas", ["Pianificazione delle rose","Planification des effectifs","Kaderplanung","Planowanie kadry","Планирование состава","スカッド計画","阵容规划"]),
("Desarrollo técnico", ["Sviluppo tecnico","Développement technique","Technische Entwicklung","Rozwój techniczny","Техническое развитие","技術開発","技术发展"]),
("Formación juvenil", ["Formazione giovanile","Formation des jeunes","Jugendausbildung","Szkolenie młodzieży","Молодёжная подготовка","育成年代の指導","青年培养"]),
("Dirección de cantera", ["Direzione del vivaio","Direction du centre de formation","Leitung der Nachwuchsarbeit","Zarządzanie akademią","Руководство академией","育成部門指揮","青训管理"]),
("Gestión de instalaciones", ["Gestione degli impianti","Gestion des installations","Anlagenmanagement","Zarządzanie obiektami","Управление сооружениями","施設管理","设施管理"]),
("Mantenimiento deportivo", ["Manutenzione sportiva","Maintenance sportive","Sportanlagen-Wartung","Konserwacja sportowa","Спортивное обслуживание","スポーツ施設保守","运动维护"]),
("Administración de infraestructuras", ["Amministrazione delle infrastrutture","Administration des infrastructures","Infrastrukturverwaltung","Administracja infrastrukturą","Управление инфраструктурой","インフラ管理","基础设施管理"]),
("Formación de élite", ["Formazione d'élite","Formation d'élite","Elite-Ausbildung","Szkolenie elitarne","Элитная подготовка","エリート研修","精英培训"]),
# ----- pantalla: sección de formación de la ficha del empleado -----
("{n} semanas", ["{n} settimane","{n} semaines","{n} Wochen","{n} tygodnie","{n} недель","{n}週間","{n}周"]),
("{n} semanas restantes", ["{n} settimane restanti","{n} semaines restantes","{n} Wochen verbleibend","{n} tygodnie pozostało","осталось {n} недель","残り{n}週間","剩余{n}周"]),
("Inscribir", ["Iscrivi","Inscrire","Einschreiben","Zapisz","Записать","登録","报名"]),
("requiere nivel {n}", ["richiede livello {n}","nécessite niveau {n}","erfordert Stufe {n}","wymaga poziomu {n}","требуется уровень {n}","レベル{n}必要","需要等级{n}"]),
("todas las características", ["tutte le caratteristiche","toutes les caractéristiques","alle Eigenschaften","wszystkie cechy","все качества","全能力","所有能力"]),
# ----- noticias y asientos del diario -----
("Formación: {course}", ["Formazione: {course}","Formation : {course}","Ausbildung: {course}","Szkolenie: {course}","Обучение: {course}","研修：{course}","培训：{course}"]),
("{name} se inscribe en el curso «{course}». El club paga {n} millones por su formación.", ["{name} si iscrive al corso «{course}». Il club paga {n} milioni per la sua formazione.","{name} s'inscrit au cours «{course}». Le club paie {n} millions pour sa formation.","{name} meldet sich zum Kurs «{course}» an. Der Verein zahlt {n} Millionen für seine Ausbildung.","{name} zapisuje się na kurs «{course}». Klub płaci {n} mln za jego szkolenie.","{name} записывается на курс «{course}». Клуб платит {n} млн за его обучение.","{name}が「{course}」に登録。クラブは研修費{n}百万を支払った。","{name}报名参加「{course}」课程，俱乐部支付{n}百万培训费。"]),
("{name} ha completado el curso «{course}». Lo aprendido ya rinde en su trabajo diario.", ["{name} ha completato il corso «{course}». Quanto appreso rende già nel lavoro quotidiano.","{name} a terminé le cours «{course}». Ce qu'il a appris rapporte déjà dans son travail quotidien.","{name} hat den Kurs «{course}» abgeschlossen. Das Gelernte zahlt sich bereits im Alltag aus.","{name} ukończył kurs «{course}». Zdobyta wiedza już procentuje w codziennej pracy.","{name} завершил курс «{course}». Полученные знания уже работают в ежедневном деле.","{name}が「{course}」を修了。学びは日々の仕事に生きている。","{name}完成了「{course}」课程，所学已在日常工作中见效。"]),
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

bloque = '    // ----- Empleados F2: cursos de formación (catálogo staffdef, pantalla, noticias) -----\n'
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
