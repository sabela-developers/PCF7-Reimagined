# -*- coding: utf-8 -*-
# Inserción del lote i18n de EMPLEADOS F3.1 (primera hornada de profesiones):
# nombres de los 4 roles contratables nuevos, sus características,
# especialidades y descripciones de efecto, literal de «puesto sin crear»
# y los 3 cursos nuevos. Una sola ejecución: verifica duplicados antes.
# OJO: «Analista táctico» NO se inserta — reutiliza la fila de la
# especialidad del segundo entrenador (misma cadena, bloque Empleados F1).
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
# ----- roles de la hornada -----
("Entrenador de porteros", ["Allenatore dei portieri","Entraîneur des gardiens","Torwarttrainer","Trener bramkarzy","Тренер вратарей","キーパーコーチ","守门员教练"]),
("Coordinador de inferiores", ["Coordinatore delle giovanili","Coordinateur des équipes de jeunes","Koordinator der Jugendmannschaften","Koordynator zespołów młodzieżowych","Координатор молодёжных команд","下部組織コーディネーター","梯队协调员"]),
("Entrenador juvenil", ["Allenatore giovanile","Entraîneur de jeunes","Jugendtrainer","Trener młodzieży","Тренер юношеской команды","育成年代コーチ","青年队教练"]),
# ----- características (las que coinciden con especialidades comparten fila) -----
("Reflejos", ["Riflessi","Réflexes","Reflexe","Refleks","Рефлексы","反射神経","反应"]),
("Colocación", ["Piazzamento","Placement","Positionierung","Ustawienie","Позиционирование","ポジショニング","站位"]),
("Juego aéreo", ["Gioco aereo","Jeu aérien","Luftspiel","Gra w powietrzu","Игра в воздухе","空中戦","高空球"]),
("Técnica", ["Tecnica","Technique","Technik","Technika","Техника","テクニック","技术"]),
("Análisis de partidos", ["Analisi delle partite","Analyse des matchs","Spielanalyse","Analiza meczów","Анализ матчей","試合分析","比赛分析"]),
("Debilidades", ["Debolezze","Faiblesses","Schwächen","Słabości","Слабости","弱点","弱点"]),
("Interpretación", ["Interpretazione","Interprétation","Interpretation","Interpretacja","Интерпретация","解釈","解读"]),
("Informes", ["Rapporti","Rapports","Berichte","Raporty","Отчёты","レポート","报告"]),
("Táctica", ["Tattica","Tactique","Taktik","Taktyka","Тактика","戦術","战术"]),
("Desarrollo", ["Sviluppo","Développement","Entwicklung","Rozwój","Развитие","育成","发展"]),
("Evaluación juvenil", ["Valutazione dei giovani","Évaluation des jeunes","Jugendbewertung","Ocena młodzieży","Оценка молодёжи","若手評価","青年评估"]),
# ----- especialidades (nombres propios no compartidos con attrs) -----
("Juego con los pies", ["Gioco con i piedi","Jeu aux pieds","Spiel mit den Füßen","Gra nogami","Игра ногами","足元の技術","脚下技术"]),
("Analista de rivales", ["Analista degli avversari","Analyste des adversaires","Gegneranalytiker","Analityk rywali","Аналитик соперников","対戦相手アナリスト","对手分析师"]),
("Coordinación técnica", ["Coordinamento tecnico","Coordination technique","Technische Koordination","Koordynacja techniczna","Техническая координация","技術コーディネーション","技术协调"]),
("Organización de equipos", ["Organizzazione delle squadre","Organisation des équipes","Organisation der Mannschaften","Organizacja zespołów","Организация команд","チーム編成","球队组织"]),
("Seguimiento juvenil", ["Monitoraggio dei giovani","Suivi des jeunes","Jugendbeobachtung","Monitorowanie młodzieży","Наблюдение за молодёжью","若手フォロー","青年跟踪"]),
("Física", ["Fisicità","Physique","Athletik","Fizyczność","Физическая работа","フィジカル","体能"]),
("Formativa", ["Formativa","Éducative","Ausbildung","Formacyjna","Воспитательная","育成型","全面培养"]),
# ----- descripciones de efecto medible -----
("Los porteros del club entrenan más rápido con su método.", ["I portieri del club si allenano più in fretta con il suo metodo.","Les gardiens du club s'entraînent plus vite avec sa méthode.","Die Torhüter des Vereins trainieren mit seiner Methode schneller.","Bramkarze klubu trenują szybciej jego metodą.","Вратари клуба тренируются быстрее по его методике.","クラブのキーパーは彼の方法で速く鍛えられる。","俱乐部守门员用他的方法训练进步更快。"]),
("Los porteros del club entrenan más rápido el juego aéreo.", ["I portieri del club allenano più in fretta il gioco aereo.","Les gardiens du club travaillent le jeu aérien plus vite.","Die Torhüter trainieren das Luftspiel schneller.","Bramkarze szybciej trenują grę w powietrzu.","Вратари быстрее отрабатывают игру в воздухе.","キーパーの空中戦の練習が速く進む。","守门员的高空球训练进步更快。"]),
("Los porteros del club entrenan más rápido colocación y anticipación.", ["I portieri allenano più in fretta piazzamento e anticipo.","Les gardiens travaillent plus vite placement et anticipation.","Die Torhüter trainieren Positionierung und Antizipation schneller.","Bramkarze szybciej trenują ustawienie i antycypację.","Вратари быстрее отрабатывают позиционирование и предвосхищение.","キーパーのポジショニングと予測の練習が速く進む。","守门员的站位和预判训练进步更快。"]),
("Los porteros del club entrenan más rápido el juego con los pies.", ["I portieri allenano più in fretta il gioco con i piedi.","Les gardiens travaillent plus vite le jeu aux pieds.","Die Torhüter trainieren das Spiel mit den Füßen schneller.","Bramkarze szybciej trenują grę nogami.","Вратари быстрее отрабатывают игру ногами.","キーパーの足元の練習が速く進む。","守门员的脚下技术训练进步更快。"]),
("Descubre debilidades del adversario: el informe del próximo rival es más fiable.", ["Scopre le debolezze degli avversari: il rapporto sul prossimo rivale è più affidabile.","Découvre les faiblesses de l'adversaire : le rapport sur le prochain rival est plus fiable.","Entdeckt Schwächen des Gegners: der Bericht über den nächsten Rivalen ist zuverlässiger.","Odkrywa słabości przeciwnika: raport o następnym rywalu jest dokładniejszy.","Выявляет слабости соперника: отчёт о следующем противнике точнее.","対戦相手の弱点を発見し、次の相手のレポートがより正確になる。","发现对手弱点：下一场对手的情报更可靠。"]),
("Los menores de 21 entrenan más rápido con la estructura bien coordinada.", ["Gli under 21 si allenano più in fretta con la struttura ben coordinata.","Les moins de 21 ans s'entraînent plus vite avec une structure bien coordonnée.","Die U21-Spieler trainieren mit einer gut koordinierten Struktur schneller.","Zawodnicy do lat 21 trenują szybciej przy dobrze zorganizowanej strukturze.","Игроки до 21 тренируются быстрее при слаженной структуре.","21歳未満の選手は構造が整っていると速く育つ。","21岁以下球员在协调良好的结构下训练进步更快。"]),
("Los equipos juveniles funcionan mejor y la progresión sub-21 rinde más.", ["Le squadre giovanili funzionano meglio e la progressione degli under 21 rende di più.","Les équipes de jeunes fonctionnent mieux et la progression des moins de 21 ans rapporte plus.","Die Jugendmannschaften funktionieren besser und die Entwicklung der U21 zahlt sich mehr aus.","Zespoły młodzieżowe działają lepiej, a progresja zawodników do lat 21 przynosi więcej.","Молодёжные команды работают лучше, а прогресс игроков до 21 эффективнее.","育成年代のチームがより機能し、U21の成長がより実る。","青年队运转更好，21岁以下球员的成长收益更多。"]),
("La progresión de los jóvenes se aprovecha mejor al entrenar.", ["La progressione dei giovani si sfrutta meglio in allenamento.","La progression des jeunes est mieux exploitée à l'entraînement.","Die Entwicklung der Jugendlichen wird beim Training besser genutzt.","Progresja młodych jest lepiej wykorzystywana na treningu.","Прогресс молодых эффективнее используется на тренировках.","若手の成長が練習でより活かされる。","年轻球员的成长在训练中得到更好利用。"]),
("Las perlas suben al primer equipo más formadas técnicamente.", ["Le perle salgono in prima squadra più formate tecnicamente.","Les pépites montent en équipe première mieux formées techniquement.","Die Juwelen steigen technisch besser ausgebildet in die erste Mannschaft auf.","Perły wchodzą do pierwszej drużyny lepiej ukształtowane technicznie.","Жемчужины поднимаются в первую команду более обученными технически.","逸材が技術面でより鍛えられてトップチームに上がる。","新秀升入一线队时技术更扎实。"]),
("Las perlas suben al primer equipo con mejor comprensión del juego.", ["Le perle salgono in prima squadra con migliore comprensione del gioco.","Les pépites montent en équipe première avec une meilleure compréhension du jeu.","Die Juwelen steigen mit besserem Spielverständnis in die erste Mannschaft auf.","Perły wchodzą do pierwszej drużyny z lepszym rozumieniem gry.","Жемчужины поднимаются в первую команду с лучшим пониманием игры.","逸材がより試合を理解してトップチームに上がる。","新秀升入一线队时对比赛理解更深。"]),
("Las perlas suben al primer equipo con mejor evolución física.", ["Le perle salgono in prima squadra con migliore evoluzione fisica.","Les pépites montent en équipe première avec une meilleure évolution physique.","Die Juwelen steigen mit besserer körperlicher Entwicklung in die erste Mannschaft auf.","Perły wchodzą do pierwszej drużyny z lepszym rozwojem fizycznym.","Жемчужины поднимаются в первую команду с лучшим физическим развитием.","逸材がよりフィジカル的に成長してトップチームに上がる。","新秀升入一线队时身体发育更好。"]),
("Las perlas suben al primer equipo más formadas en conjunto.", ["Le perle salgono in prima squadra più formate nel complesso.","Les pépites montent en équipe première mieux formées dans l'ensemble.","Die Juwelen steigen insgesamt besser ausgebildet in die erste Mannschaft auf.","Perły wchodzą do pierwszej drużyny lepiej ukształtowane ogólnie.","Жемчужины поднимаются в первую команду более обученными в целом.","逸材が総合的により鍛えられてトップチームに上がる。","新秀升入一线队时整体更成熟。"]),
# ----- pantalla -----
("Puesto sin crear — el club no da cobertura a esta función", ["Posizione non creata — il club non copre questa funzione","Poste non créé — le club ne couvre pas cette fonction","Position nicht geschaffen — der Verein deckt diese Funktion nicht ab","Stanowisko nieutworzone — klub nie obsadza tej funkcji","Должность не создана — клуб не закрывает эту функцию","未設置のポスト — クラブはこの職務をカバーしていない","职位未设立——俱乐部尚未覆盖这一职能"]),
# ----- cursos de la hornada -----
("Escuela de porteros", ["Scuola portieri","École des gardiens","Torwartschule","Szkoła bramkarzy","Школа вратарей","キーパースクール","守门员学校"]),
("Análisis de vídeo", ["Analisi video","Analyse vidéo","Videoanalyse","Analiza wideo","Видеоанализ","映像分析","视频分析"]),
("Formación base", ["Formazione di base","Formation de base","Grundausbildung","Szkolenie podstawowe","Базовая подготовка","基礎育成","基础培养"]),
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

bloque = '    // ----- Empleados F3.1: primera hornada de profesiones (roles, attrs, specs, efectos, pantalla, cursos) -----\n'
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
