# -*- coding: utf-8 -*-
# Inserción del lote i18n PRE-PARTIDA (launcher/setup/teamsel) + MANAGER residual
# (seguros/penaltis/noticia sin Europa/ayuda pizarra/tip convocatoria) en public/js/i18n.js.
# Una sola ejecución: verifica duplicados contra T y dentro del lote antes de tocar nada.
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

# Cada fila: clave española + [it, fr, de, pl, ru, ja, zh]
ROWS = [
# ----- teamsel: selección de equipo -----
("Elige tu equipo", ["Scegli la tua squadra","Choisis ton équipe","Wähle dein Team","Wybierz swój zespół","Выберите вашу команду","チームを選んでください","选择你的球队"]),
("Región", ["Regione","Région","Region","Region","Регион","地域","地区"]),
("países", ["paesi","pays","Länder","kraje","стран","か国","个国家"]),
("Pulsa un país iluminado del mapa o elígelo aquí. Los países y los equipos cambian según la temporada.", ["Tocca un paese illuminato sulla mappa o sceglilo qui. I paesi e le squadre cambiano a seconda della stagione.","Touche un pays éclairé de la carte ou choisis-le ici. Les pays et les équipes changent selon la saison.","Tippe auf ein erleuchtetes Land der Karte oder wähle es hier. Länder und Teams wechseln je nach Saison.","Dotknij podświetlonego kraju na mapie lub wybierz go tutaj. Kraje i zespoły zmieniają się w zależności od sezonu.","Нажмите на подсвеченную страну на карте или выберите её здесь. Страны и команды меняются в зависимости от сезона.","地図で光っている国を押すか、ここで選んでください。国とチームはシーズンによって変わります。","点击地图上高亮的国家，或在这里选择。国家和球队随赛季变化。"]),
("No hay ligas para esta temporada.", ["Nessun campionato per questa stagione.","Aucun championnat pour cette saison.","Keine Ligen für diese Saison.","Brak lig w tym sezonie.","В этом сезоне нет лиг.","このシーズンのリーグはありません。","该赛季没有联赛。"]),
("Cambiar de país", ["Cambia paese","Changer de pays","Land wechseln","Zmień kraj","Сменить страну","国を変える","更换国家"]),
("Cambiar", ["Cambia","Changer","Wechseln","Zmień","Сменить","変更","更换"]),
("Equipos", ["Squadre","Équipes","Teams","Zespoły","Команды","チーム","球队"]),
("Nivel del equipo", ["Livello della squadra","Niveau de l'équipe","Stärke des Teams","Poziom zespołu","Уровень команды","チームのレベル","球队实力"]),
("Elige un equipo", ["Scegli una squadra","Choisis une équipe","Wähle ein Team","Wybierz zespół","Выберите команду","チームを選んでください","选择一支球队"]),
("Elige un país y un equipo", ["Scegli un paese e una squadra","Choisis un pays et une équipe","Wähle ein Land und ein Team","Wybierz kraj i zespół","Выберите страну и команду","国とチームを選んでください","选择一个国家和一支球队"]),
("sin ligas en {s}", ["nessun campionato nel {s}","aucun championnat en {s}","keine Ligen in der Saison {s}","brak lig w sezonie {s}","нет лиг в сезоне {s}","{s}のリーグなし","{s}赛季无联赛"]),
# ----- setup: la frase larga de la dificultad -----
("La dificultad cambia la fuerza de tu equipo en los partidos y reconfigura las ayudas automáticas: a más dificultad, menos automatismos y más responsabilidades.", ["La difficoltà cambia la forza della tua squadra nelle partite e riconfigura gli aiuti automatici: più difficoltà, meno automatismi e più responsabilità.","La difficulté change la force de ton équipe dans les matchs et reconfigure les aides automatiques : plus de difficulté, moins d'automatismes et plus de responsabilités.","Der Schwierigkeitsgrad ändert die Stärke deines Teams in den Spielen und konfiguriert die automatischen Hilfen neu: mehr Schwierigkeit bedeutet weniger Automatik und mehr Verantwortung.","Poziom trudności zmienia siłę twojego zespołu w meczach i rekonfiguruje automatyczne ułatwienia: im wyższa trudność, tym mniej automatyzmu i więcej odpowiedzialności.","Сложность меняет силу вашей команды в матчах и перенастраивает автоматические помощники: чем выше сложность, тем меньше автоматики и больше ответственности.","難易度は試合でのチームの強さを変え、自動アシストを再構成します。難易度が高いほど自動化が減り、責任が増します。","难度会改变你球队在比赛中的实力，并重新配置自动辅助：难度越高，自动化越少，责任越多。"]),
# ----- manager: noticia de temporada sin Europa -----
("El {u} disputará esta temporada la Copa del Rey. No hay fútbol europeo esta temporada en el club.", ["Il {u} giocherà questa stagione la Coppa del Re. Nessun calcio europeo questa stagione nel club.","{u} jouera cette saison la Coupe du Roi. Pas de football européen cette saison dans le club.","{u} spielt in dieser Saison in der Copa del Rey. Kein europäischer Fußball in dieser Saison im Verein.","{u} zagra w tym sezonie w Pucharze Króla. Brak europejskiego futbolu w tym sezonie w klubie.","{u} в этом сезоне сыграет в Кубке Короля. Еврокубков в этом сезоне у клуба нет.","{u}は今季、国王杯に出場する。今季クラブに欧州カップ戦はない。","{u}本赛季将参加国王杯。俱乐部本赛季没有欧洲赛事。"]),
# ----- manager: ledger de seguros y tratamientos -----
("Primas de seguros {tag}", ["Premi assicurativi {tag}","Primes d'assurance {tag}","Versicherungsprämien {tag}","Składki ubezpieczeniowe {tag}","Страховые взносы {tag}","保険料 {tag}","保险费 {tag}"]),
("Tratamiento de lesionados {tag}", ["Trattamento degli infortunati {tag}","Traitement des blessés {tag}","Behandlung der Verletzten {tag}","Leczenie kontuzjowanych {tag}","Лечение травмированных {tag}","負傷者の治療 {tag}","伤员治疗 {tag}"]),
("La aseguradora cubre tratamientos {tag}", ["L'assicurazione copre i trattamenti {tag}","L'assureur couvre les traitements {tag}","Die Versicherung übernimmt Behandlungen {tag}","Ubezpieczyciel pokrywa leczenie {tag}","Страховая покрывает лечение {tag}","保険会社が治療費を負担 {tag}","保险公司承担治疗费用 {tag}"]),
("La aseguradora cubre nóminas de lesionados {tag}", ["L'assicurazione copre gli stipendi degli infortunati {tag}","L'assureur couvre les salaires des blessés {tag}","Die Versicherung übernimmt Gehälter der Verletzten {tag}","Ubezpieczyciel pokrywa pensje kontuzjowanych {tag}","Страховая покрывает зарплату травмированных {tag}","保険会社が負傷者の給与を負担 {tag}","保险公司承担伤员薪资 {tag}"]),
# ----- manager: crónicas de penalti -----
("¡Gol de penalti de {p}!", ["Gol su rigore di {p}!","But sur penalty de {p} !","Elfmeter-Tor von {p}!","Gol z rzutu karnego — {p}!","Гол с пенальти — {p}!","{p}がPKを決めた！","{p}点球命中！"]),
("¡{p} falla un penalti!", ["{p} sbaglia un rigore!","{p} rate un penalty !","{p} verschießt einen Elfmeter!","{p} marnuje rzut karny!","{p} не реализует пенальти!","{p}がPKを外した！","{p}罚失点球！"]),
# ----- manager: ayuda del modal de predefinidas -----
("Elige el sistema de juego. Los once puntos del minicampo muestran la posición de cada jugador en el campo.", ["Scegli il sistema di gioco. Gli undici punti del minicampo mostrano la posizione di ogni giocatore in campo.","Choisis le système de jeu. Les onze points du mini-terrain montrent la position de chaque joueur sur le terrain.","Wähle das Spielsystem. Die elf Punkte des Minifelds zeigen die Position jedes Spielers auf dem Feld.","Wybierz system gry. Jedenastka punktów na miniboisku pokazuje pozycję każdego zawodnika na boisku.","Выберите игровую схему. Одиннадцать точек на миниполе показывают позицию каждого игрока на поле.","システムを選んでください。ミニピッチの11の点は各選手のポジションを示します。","选择比赛阵型。小球场上的十一个点显示每名球员在场上的位置。"]),
# ----- manager: tip de la fila Alineación (reescrito: el tope es 20 desde la convocatoria, no 18) -----
("Convocatoria de hasta 20 para el partido y once titular sobre el campo", ["Convocazione fino a 20 per la partita e undici titolare sul campo","Convocation jusqu'à 20 pour le match et onze titulaire sur le terrain","Kader von bis zu 20 für das Spiel und Startelf auf dem Feld","Powołanie do 20 na mecz i jedenastka wyjściowa na boisku","Заявка до 20 на матч и стартовый состав на поле","試合に最大20人召集、スタメンはピッチ上に","比赛征召最多20人，首发阵容在球场上"]),
]

src = open('public/js/i18n.js', encoding='utf8').read()

# claves existentes en T para no duplicar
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

bloque = '    // ----- Pre-partida (teamsel/setup) y restos del manager: seguros, penaltis, ayuda de pizarra, tip de convocatoria -----\n'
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
