# -*- coding: utf-8 -*-
"""Añade a public/js/i18n.js las claves de la ficha de jugador (plantillas de
descripción por hechos) y las 3 etiquetas de grupo de la personalización con
sus hints, traducidas a los 7 idiomas del motor (orden it/fr/de/pl/ru/ja/zh).
Script one-shot: idempotente, se salta las claves que ya existan."""
import sys

p = 'public/js/i18n.js'
src = open(p, encoding='utf-8').read()

rows = [
    # --- Ficha de jugador: interfaz ---
    ('Ficha de jugador', ['Scheda del giocatore', 'Fiche du joueur', 'Spielersteckbrief', 'Karta zawodnika', 'Карточка игрока', '選手データ', '球员资料']),
    ('Edad', ['Età', 'Âge', 'Alter', 'Wiek', 'Возраст', '年齢', '年龄']),
    ('Nacionalidad', ['Nazionalità', 'Nationalité', 'Nationalität', 'Narodowość', 'Гражданство', '国籍', '国籍']),
    ('Jugador no encontrado.', ['Giocatore non trovato.', 'Joueur introuvable.', 'Spieler nicht gefunden.', 'Nie znaleziono zawodnika.', 'Игрок не найден.', '選手が見つかりません。', '未找到该球员。']),
    ('Pulsa un jugador para ver su ficha.', ['Clicca un giocatore per vederne la scheda.', 'Clique sur un joueur pour voir sa fiche.', 'Klicke auf einen Spieler, um den Steckbrief zu sehen.', 'Kliknij zawodnika, by zobaczyć jego kartę.', 'Нажмите на игрока, чтобы открыть карточку.', '選手を押すとデータが見られる。', '点击球员查看资料。']),
    # --- Ficha de jugador: plantillas de descripción ---
    ('Se formó en la cantera del {club} y volvió en {year} procedente del {prev}.', ['Cresciuto nel vivaio del {club}, è tornato nel {year} dal {prev}.', 'Formé au centre de formation du {club}, il est revenu en {year} en provenance du {prev}.', 'In der Jugend des {club} ausgebildet, kehrte er {year} vom {prev} zurück.', 'Wychowanek akademii {club}, wrócił w {year} z {prev}.', 'Воспитанник академии «{club}», вернулся в {year} из «{prev}».', '{club}の下部組織出身で、{year}に{prev}から復帰した。', '出自{club}青训，于{year}年从{prev}回归。']),
    ('Se formó en la cantera del {club} y debutó con el primer equipo en {year}.', ['Cresciuto nel vivaio del {club}, ha esordito in prima squadra nel {year}.', 'Formé au centre de formation du {club}, il a débuté en équipe première en {year}.', 'In der Jugend des {club} ausgebildet, debütierte er {year} in der ersten Mannschaft.', 'Wychowanek akademii {club}, zadebiutował w pierwszej drużynie w {year}.', 'Воспитанник академии «{club}», дебютировал за основной состав в {year}.', '{club}の下部組織出身で、{year}にトップチームでデビューした。', '出自{club}青训，{year}年完成一线队首秀。']),
    ('Llegó al {club} en {year} procedente del {prev}.', ['È arrivato al {club} nel {year} dal {prev}.', 'Il a rejoint le {club} en {year} en provenance du {prev}.', 'Er kam {year} vom {prev} zum {club}.', 'Trafił do {club} w {year} z {prev}.', 'Перешёл в «{club}» в {year} из «{prev}».', '{year}に{prev}から{club}に加入した。', '他于{year}年从{prev}加盟{club}。']),
    ('Fichó por el {club} en {year}.', ['Ha firmato per il {club} nel {year}.', 'Il a signé au {club} en {year}.', 'Er wechselte {year} zum {club}.', 'Podpisał kontrakt z {club} w {year}.', 'Перешёл в «{club}» в {year}.', '{year}に{club}に加入した。', '他于{year}年签约{club}。']),
    ('Juega en el {club} desde {year}.', ['Gioca nel {club} dal {year}.', 'Il joue au {club} depuis {year}.', 'Er spielt seit {year} für den {club}.', 'Gra w {club} od {year}.', 'Выступает за «{club}» с {year}.', '{year}から{club}でプレーしている。', '自{year}年起效力于{club}。']),
    ('La temporada pasada jugó {apps} partidos de liga y marcó {goals} goles.', ['La scorsa stagione ha giocato {apps} partite di campionato e segnato {goals} gol.', 'La saison dernière, il a joué {apps} matches de championnat et marqué {goals} buts.', 'Letzte Saison bestritt er {apps} Ligaspiele und erzielte {goals} Tore.', 'W zeszłym sezonie zagrał w {apps} meczach ligowych i strzelił {goals} goli.', 'В прошлом сезоне сыграл {apps} матчей в лиге и забил {goals} голов.', '昨シーズンはリーグ戦{apps}試合に出場し、{goals}ゴールを決めた。', '上赛季他出战{apps}场联赛，打进{goals}球。']),
    ('La temporada pasada jugó {apps} partidos de liga.', ['La scorsa stagione ha giocato {apps} partite di campionato.', 'La saison dernière, il a joué {apps} matches de championnat.', 'Letzte Saison bestritt er {apps} Ligaspiele.', 'W zeszłym sezonie zagrał w {apps} meczach ligowych.', 'В прошлом сезоне сыграл {apps} матчей в лиге.', '昨シーズンはリーグ戦{apps}試合に出場した。', '上赛季他出战{apps}场联赛。']),
    ('Con esta camiseta suma {apps} partidos de liga y {goals} goles.', ['Con questa maglia somma {apps} partite di campionato e {goals} gol.', 'Sous ce maillot, il compte {apps} matches de championnat et {goals} buts.', 'In diesem Trikot hat er {apps} Ligaspiele und {goals} Tore gesammelt.', 'W tej koszulce ma {apps} meczów ligowych i {goals} goli.', 'В этой футболке он провёл {apps} матчей в лиге и забил {goals} голов.', 'このユニフォームでリーグ戦{apps}試合・{goals}ゴールを記録している。', '他身披这件球衣已在联赛出场{apps}次，打进{goals}球。']),
    ('Con esta camiseta suma {apps} partidos de liga.', ['Con questa maglia somma {apps} partite di campionato.', 'Sous ce maillot, il compte {apps} matches de championnat.', 'In diesem Trikot hat er {apps} Ligaspiele gesammelt.', 'W tej koszulce ma {apps} meczów ligowych.', 'В этой футболке он провёл {apps} матчей в лиге.', 'このユニフォームでリーグ戦{apps}試合に出場している。', '他身披这件球衣已在联赛出场{apps}次。']),
    ('En liga suma {apps} partidos y {goals} goles en su carrera.', ['In campionato somma {apps} partite e {goals} gol in carriera.', 'En championnat, il compte {apps} matches et {goals} buts dans sa carrière.', 'In der Liga kommt er in seiner Karriere auf {apps} Spiele und {goals} Tore.', 'W lidze ma w karierze {apps} meczów i {goals} goli.', 'В лиге за карьеру он провёл {apps} матчей и забил {goals} голов.', 'リーグ戦ではキャリア通算{apps}試合・{goals}ゴール。', '职业生涯联赛累计出场{apps}次，打进{goals}球。']),
    ('En liga suma {apps} partidos en su carrera.', ['In campionato somma {apps} partite in carriera.', 'En championnat, il compte {apps} matches dans sa carrière.', 'In der Liga kommt er in seiner Karriere auf {apps} Spiele.', 'W lidze ma w karierze {apps} meczów.', 'В лиге за карьеру он провёл {apps} матчей.', 'リーグ戦ではキャリア通算{apps}試合に出場。', '职业生涯联赛累计出场{apps}次。']),
    ('Con {age} años, afronta sus primeras temporadas en la élite.', ["Con {age} anni, affronta le sue prime stagioni nell'élite.", "À {age} ans, il aborde ses premières saisons dans l'élite.", 'Mit {age} Jahren steht er am Anfang seiner Karriere in der Elite.', 'Mając {age} lat, stawia pierwsze kroki w elicie.', 'В {age} лет он проводит первые сезоны в элите.', '{age}歳で、トップリーグでの最初のシーズンを迎えている。', '年仅{age}岁的他正迎来职业生涯的最初几个赛季。']),
    ('Es una de las grandes figuras del campeonato.', ['È una delle grandi stelle del campionato.', "C'est l'une des grandes figures du championnat.", 'Er ist einer der großen Stars der Liga.', 'To jedna z wielkich gwiazd ligi.', 'Одна из главных звёзд чемпионата.', 'リーグ屈指のスター選手の一人だ。', '他是联赛的顶级球星之一。']),
    ('Forma parte de la plantilla del {club} esta temporada.', ['Fa parte della rosa del {club} questa stagione.', "Il fait partie de l'effectif du {club} cette saison.", 'Er gehört diese Saison zum Kader des {club}.', 'W tym sezonie jest w kadrze {club}.', 'В этом сезоне он в составе «{club}».', '今シーズンは{club}のスカッドに名を連ねる。', '他本赛季是{club}阵容的一员。']),
    # --- Personalización: etiquetas de grupo pendientes ---
    ('Ayudas automáticas', ['Aiuti automatici', 'Aides automatiques', 'Automatische Hilfen', 'Automatyczna pomoc', 'Автопомощь', '自動アシスト', '自动辅助']),
    ('Responsabilidades y profundidad', ['Responsabilità e profondità', 'Responsabilités et profondeur', 'Verantwortung und Tiefe', 'Odpowiedzialność i głębia', 'Ответственность и глубина', '責任と深み', '职责与深度']),
    ('Presentación', ['Presentazione', 'Présentation', 'Präsentation', 'Prezentacja', 'Оформление', '演出', '画面表现']),
    ('Se apagan al subir la dificultad', ['Si disattivano salendo di difficoltà', 'Se désactivent en montant la difficulté', 'Schalten sich bei höherer Schwierigkeit ab', 'Wyłączają się przy wyższej trudności', 'Отключаются с ростом сложности', '難易度を上げるとオフになる', '提高难度后自动关闭']),
    ('Se encienden al subir la dificultad', ['Si attivano salendo di difficoltà', "S'activent en montant la difficulté", 'Schalten sich bei höherer Schwierigkeit an', 'Włączają się przy wyższej trudności', 'Включаются с ростом сложности', '難易度を上げるとオンになる', '提高难度后自动开启']),
    ('No afectan a la dificultad', ['Non influenzano la difficoltà', "N'affectent pas la difficulté", 'Beeinflussen die Schwierigkeit nicht', 'Nie wpływają na trudność', 'Не влияют на сложность', '難易度に影響しない', '不影响难度']),
]


def js_str(s):
    return '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'


lines = ['', '    // ----- Ficha de jugador: descripciones por hechos (spec perfiles) -----']
added = 0
for key, tr in rows:
    if f'"{key}": [' in src:
        print('YA EXISTE, se salta:', key[:50])
        continue
    arr = ', '.join(js_str(x) for x in tr)
    lines.append(f'    {js_str(key)}: [{arr}],')
    added += 1

block = '\n'.join(lines) + '\n'

anchor = '    "Pantalla de inicio":'
idx = src.index(anchor)
src = src[:idx] + block + src[idx:]
open(p, 'w', encoding='utf-8').write(src)
print(f'i18n.js ok — {added}/{len(rows)} claves añadidas')
sys.exit(0 if added else 1)
