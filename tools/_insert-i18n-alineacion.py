# -*- coding: utf-8 -*-
# Inserción del lote i18n de la zona ALINEACIÓN: las 12 descripciones de
# sistemas tácticos de FORMATION_INFO (app.js), que pasan por t() con la
# descripción española completa como clave y nunca tuvieron filas en T.
# Inventario honesto medido en vivo (tools/_probe-alineacion.mjs): la zona
# alineación acumula exactamente 12 claves sin traducción en los 7 idiomas
# y ninguna más — el resto de la pantalla ya estaba cubierto por lotes
# anteriores (compartidos con táctica/plantilla). No hay homónimos: son
# frases completas únicas, sin colisión posible con otras acepciones.
# Una sola ejecución: verifica duplicados antes.
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
# ----- descripciones de FORMATION_INFO (12 sistemas) -----
("Mediocentro en rombo con media punta tras los delanteros. Muy fuerte por dentro; la amplitud depende de los laterales.",
 ["Centrocampo a rombo con trequartista dietro le punte. Molto forte dentro; l'ampiezza dipende dai terzini.",
  "Milieu en losange avec un meneur de jeu derrière les attaquants. Très fort dans l'axe; la largeur dépend des latéraux.",
  "Mittelfeld in Raute mit einem Spielmacher hinter den Stürmern. Sehr stark im Zentrum; die Breite hängt von den Außenverteidigern ab.",
  "Środek pola w rombie z rozgrywającym za napastnikami. Bardzo silny w środku; szerokość zależy od bocznych obrońców.",
  "Полузащита ромбом с атакующим полузащитником за нападающими. Очень сильна в центре; ширина зависит от крайних защитников.",
  "菱形の中盤に、前線の後ろにトップ下。中央は非常に強いが、幅はサイドバック次第。",
  "菱形中场，前腰位于前锋身后。中路非常强；宽度取决于边后卫。"]),
("El sistema más equilibrado: dos líneas de cuatro y dos puntas. Amplitud natural por las bandas.",
 ["Il sistema più equilibrato: due linee da quattro e due punte. Ampiezza naturale sulle fasce.",
  "Le système le plus équilibré : deux lignes de quatre et deux attaquants. Largeur naturelle par les ailes.",
  "Das ausgewogenste System: zwei Viererlinien und zwei Stürmer. Natürliche Breite über die Flügel.",
  "Najbardziej zrównoważony system: dwie linie po czterech i dwóch napastników. Naturalna szerokość na skrzydłach.",
  "Самая сбалансированная схема: две линии по четыре и два нападающих. Естественная ширина по флангам.",
  "最もバランスの取れたシステム：4人のラインが2列に2トップ。サイドに自然な幅が生まれる。",
  "最平衡的体系：两条四人线加两名前锋。边路自然拉开宽度。"]),
("Tres centrocampistas de apoyo y extremos abiertos junto al nueve. Estira el campo y domina por dentro.",
 ["Tre centrocampisti di appoggio e ali aperte accanto al nove. Allarga il campo e domina dentro.",
  "Trois milieux de soutien et des ailiers ouverts aux côtés du neuf. Étire le terrain et domine dans l'axe.",
  "Drei unterstützende Mittelfeldspieler und offene Flügel neben der Neun. Dehnt das Feld und dominiert im Zentrum.",
  "Trzech pomocników wspierających i otwarci skrzydłowi obok dziewiątki. Rozciąga boisko i dominuje w środku.",
  "Три опорных полузащитника и открытые вингеры рядом с девяткой. Растягивает поле и доминирует в центре.",
  "3人の中盤が支え、9番の両脇にウイングが開く。ピッチを広げ、中央を支配する。",
  "三名中场支援，边锋在九号两侧拉开。拉伸场地并统治中路。"]),
("Tres centrales y carrileros largos como única amplitud. Mediocampo poblado detrás de dos delanteros.",
 ["Tre difensori centrali e esterni di spinta come unica ampiezza. Centrocampo affollato dietro due attaccanti.",
  "Trois centraux et des pistons comme seule largeur. Milieu dense derrière deux attaquants.",
  "Drei Innenverteidiger und lange Außenbahnspieler als einzige Breite. Dichtes Mittelfeld hinter zwei Stürmern.",
  "Trzech środkowych obrońców i boczni wahadłowi jako jedyna szerokość. Zaludniona pomoc za dwoma napastnikami.",
  "Три центральных защитника и крайние полузащитники как единственная ширина. Плотная полузащита за двумя нападающими.",
  "3センターバックに、唯一の幅を担うウイングバック。2トップの後ろに密集する中盤。",
  "三名中卫，边翼卫是唯一的宽度来源。两名前锋身后中场人员密集。"]),
("Tres centrales, doble pivote y cuatro mediapuntas tras el nueve. Dominio total entre líneas; las bandas en defensa son cosa de los centrales.",
 ["Tre centrali, due mediani e quattro trequartisti dietro il nove. Dominio totale tra le linee; in difesa le fasce sono affare dei centrali.",
  "Trois centraux, double pivot et quatre meneurs derrière le neuf. Domination totale entre les lignes; en défense, les côtés sont l'affaire des centraux.",
  "Drei Innenverteidiger, Doppelsechs und vier Spielmacher hinter der Neun. Totale Dominanz zwischen den Linien; in der Defensive sind die Flügel Sache der Innenverteidiger.",
  "Trzech środkowych obrońców, podwójny pivot i czterech rozgrywających za dziewiątką. Całkowita dominacja między liniami; w obronie skrzydła należą do stoperów.",
  "Три центральных защитника, два опорных и четыре атакующих полузащитника за девяткой. Полное доминирование между линиями; в обороне фланги — забота центральных.",
  "3CB、ダブルボランチ、9番の後ろに4人のトップ下。ライン間を完全に支配し、守備時のサイドはCBの仕事。",
  "三名中卫、双后腰，九号身后四名前腰。完全统治两线之间；防守时边路归中卫负责。"]),
("Cinco defensas con carrileros. Bloque bajo y sólido para salir a la contra con dos puntas.",
 ["Cinque difensori con esterni di spinta. Blocco basso e solido per ripartire in contropiede con due punte.",
  "Cinq défenseurs avec pistons. Bloc bas et solide pour partir en contre avec deux attaquants.",
  "Fünf Verteidiger mit Außenbahnspielern. Tiefer, solider Block für Konter mit zwei Stürmern.",
  "Pięciu obrońców z wahadłowymi. Niski, solidny blok do kontrataków z dwoma napastnikami.",
  "Пять защитников с крайними полузащитниками. Низкий и плотный блок для контратак с двумя нападающими.",
  "ウイングバックを備えた5バック。低く堅いブロックから2トップでカウンター。",
  "五后卫配边翼卫。低位稳固防守，用两名前锋打反击。"]),
("Tres centrales, cuatro medios en línea y tres atacantes. Mucho peso ofensivo en tres cuartos.",
 ["Tre centrali, quattro centrocampisti in linea e tre attaccanti. Molto peso offensivo nei tre quarti.",
  "Trois centraux, quatre milieux en ligne et trois attaquants. Beaucoup de poids offensif dans les trois quarts.",
  "Drei Innenverteidiger, vier Mittelfeldspieler in einer Linie und drei Angreifer. Viel Offensivgewicht im vorderen Drittel.",
  "Trzech stoperów, czterech pomocników w linii i trzech napastników. Duży ciężar ofensywny na trzech czwartych boiska.",
  "Три центральных, четыре полузащитника в линию и три нападающих. Большой атакующий вес на трёх четвертях поля.",
  "3CB、4人の中盤が一列、3トップ。敵陣での攻撃の比重が大きい。",
  "三名中卫、四名中场一字排开、三名攻击手。前场三区进攻权重很大。"]),
("El sistema más cerrado: cinco defensas, cuatro medios y un solo delantero para aguantar el resultado.",
 ["Il sistema più chiuso: cinque difensori, quattro centrocampisti e un solo attaccante per tenere il risultato.",
  "Le système le plus fermé : cinq défenseurs, quatre milieux et un seul attaquant pour tenir le résultat.",
  "Das geschlossenste System: fünf Verteidiger, vier Mittelfeldspieler und ein einziger Stürmer, um das Ergebnis zu halten.",
  "Najbardziej zamknięty system: pięciu obrońców, czterech pomocników i jeden napastnik, by utrzymać wynik.",
  "Самая закрытая схема: пять защитников, четыре полузащитника и один нападающий, чтобы удержать счёт.",
  "最も閉じたシステム：5バック、4人の中盤、1トップでリードを守り切る。",
  "最封闭的体系：五名后卫、四名中场，只留一名前锋守住比分。"]),
("Cuatro delanteros con solo dos medios de enlace. Muchísimo poder de fuego a costa del centro del campo.",
 ["Quattro attaccanti con solo due centrocampisti di raccordo. Tantissima potenza di fuoco a scapito del centrocampo.",
  "Quatre attaquants avec seulement deux milieux de liaison. Énorme puissance de feu au détriment du milieu.",
  "Vier Stürmer mit nur zwei verbindenden Mittelfeldspielern. Enorme Feuerkraft auf Kosten des Mittelfelds.",
  "Czterech napastników z tylko dwoma pomocnikami wiążącymi grę. Ogromna siła ognia kosztem środka pola.",
  "Четыре нападающих и всего два связующих полузащитника. Огромная огневая мощь в ущерб центру поля.",
  "4人の攻撃陣に、つなぎ役の中盤はわずか2人。中央を犠牲にした強大な破壊力。",
  "四名前锋，只有两名衔接型中场。火力极强，代价是中场空虚。"]),
("Cinco defensas y tres atacantes con extremos. Bloque bajo que sale con velocidad por las bandas.",
 ["Cinque difensori e tre attaccanti con ali. Blocco basso che riparte veloce sulle fasce.",
  "Cinq défenseurs et trois attaquants avec ailiers. Bloc bas qui sort vite par les côtés.",
  "Fünf Verteidiger und drei Angreifer mit Flügeln. Tiefer Block, der schnell über die Seiten ausbricht.",
  "Pięciu obrońców i trzech napastników ze skrzydłowymi. Niski blok wychodzący szybko bokami.",
  "Пять защитников и три нападающих с вингерами. Низкий блок, вырывающийся вперёд по флангам.",
  "5バックに、ウイングを備えた3トップ。低いブロックからサイドを高速で突く。",
  "五后卫加三名带边锋的攻击手。低位防守，靠边路飞速推进。"]),
("Cinco centrocampistas alrededor de un único delantero. Control del centro y paciencia para llegar.",
 ["Cinque centrocampisti attorno a un unico attaccante. Controllo del centro e pazienza per arrivare.",
  "Cinq milieux autour d'un unique attaquant. Contrôle du centre et patience pour arriver.",
  "Fünf Mittelfeldspieler um einen einzigen Stürmer. Kontrolle im Zentrum und Geduld beim Aufbau.",
  "Pięciu pomocników wokół jednego napastnika. Kontrola środka i cierpliwość w ataku.",
  "Пять полузащитников вокруг единственного нападающего. Контроль центра и терпение в атаке.",
  "孤高の1トップを5人の中盤が囲む。中央の支配と、積み上げる忍耐力。",
  "五名中场围绕唯一的前锋。控制中路，耐心渗透。"]),
("Tres centrales y dos líneas de tres en el centro con un media punta tras el nueve.",
 ["Tre centrali e due linee da tre a centrocampo con un trequartista dietro il nove.",
  "Trois centraux et deux lignes de trois au milieu avec un meneur derrière le neuf.",
  "Drei Innenverteidiger und zwei Dreierreihen im Mittelfeld mit einem Spielmacher hinter der Neun.",
  "Trzech stoperów i dwie linie po trzech w środku z rozgrywającym za dziewiątką.",
  "Три центральных и две линии по три в центре с атакующим полузащитником за девяткой.",
  "3CB、中盤に3人のラインが2列、9番の後ろにトップ下。",
  "三名中卫，中场两条三人线，九号身后一名前腰。"]),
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

bloque = '    // ----- Alineación: descripciones de los 12 sistemas (FORMATION_INFO) -----\n'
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
