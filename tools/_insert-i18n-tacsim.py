# Inserta las filas i18n del simulador 2D de jugada en el bloque tactico de
# i18n.js (orden it, fr, de, pl, ru, ja, zh) y poda las filas que la vieja
# simulacion CSS deja muertas. Idempotente: no duplica si ya estan.
import io, json

p = 'public/js/i18n.js'
src = io.open(p, encoding='utf-8').read()

ROWS = {
  "Saque inicial: tus chapas ejecutan el dibujo activo contra {team}.": [
    "Calcio d'inizio: le tue pedine eseguono il disegno attivo contro {team}.",
    "Coup d'envoi : tes pions exécutent le schéma actif contre {team}.",
    "Anstoß: Deine Figuren führen die aktive Aufstellung gegen {team} aus.",
    "Start: twoje pionki wykonują aktywny rysunek przeciwko {team}.",
    "Начальный удар: ваши фишки выполняют активный рисунок против {team}.",
    "キックオフ：あなたの駒が{team}相手にアクティブなフォーメーションを実行する。",
    "开球：你的棋子开始执行针对{team}的既定战术。"],
  "Descanso de la jugada: el dibujo se revisa en la banda.": [
    "Intervallo dell'azione: il disegno si rivede a bordocampo.",
    "Mi-temps de l'action : le schéma se revoit au bord du terrain.",
    "Halbzeit des Spielzugs: Die Aufstellung wird an der Seitenlinie besprochen.",
    "Przerwa w akcji: rysunek taktyczny zostaje skorygowany przy linii.",
    "Перерыв розыгрыша: схема корректируется у бровки.",
    "プレーのハーフタイム：ベンチでフォーメーションを修正する。",
    "演练中场休息：在场边调整战术板。"],
  "Final de la simulación: {h} {sh}-{sa} {a}.": [
    "Fine della simulazione: {h} {sh}-{sa} {a}.",
    "Fin de la simulation : {h} {sh}-{sa} {a}.",
    "Ende der Simulation: {h} {sh}-{sa} {a}.",
    "Koniec symulacji: {h} {sh}-{sa} {a}.",
    "Конец симуляции: {h} {sh}-{sa} {a}.",
    "シミュレーション終了：{h} {sh}-{sa} {a}。",
    "模拟结束：{h} {sh}-{sa} {a}。"],
  "{p} recupera el balón en la presión.": [
    "{p} recupera il pallone nel pressing.",
    "{p} récupère le ballon dans le pressing.",
    "{p} erobert den Ball im Pressing.",
    "{p} odbiera piłkę w pressingu.",
    "{p} отбирает мяч в прессинге.",
    "{p}がプレスでボールを奪う。",
    "{p}在逼抢中夺回球权。"],
  "¡Gol de {p}! La jugada de pizarra entra limpia.": [
    "Gol di {p}! L'azione da lavagna entra pulita.",
    "But de {p} ! L'action du tableau entre proprement.",
    "Tor durch {p}! Der Spielzug vom Brett geht sauber rein.",
    "Gol, {p}! Akcja z tablicy wchodzi czysto.",
    "Гол, {p}! Комбинация с доски входит чисто.",
    "{p}のゴール！ボードのプレーがきれいに決まった。",
    "{p}进球！战术板上的配合干净利落。"],
  "Paradón de {p} al remate de {s}.": [
    "Grande parata di {p} sul tiro di {s}.",
    "Arrêt magnifique de {p} sur la frappe de {s}.",
    "Starker Fang von {p} beim Schuss von {s}.",
    "Kapitalna interwencja {p} przy strzale {s}.",
    "Великолепный сейв {p} после удара {s}.",
    "{s}のシュートを{p}が好セーブ。",
    "{p}神勇扑出{s}的射门。"],
  "Remate de {p} que se marcha fuera por poco.": [
    "Tiro di {p} che esce di poco.",
    "Frappe de {p} qui sort de peu.",
    "Schuss von {p}, der knapp vorbeigeht.",
    "Strzał {p}, który mija bramkę o centymetry.",
    "Удар {p} — мяч проходит рядом.",
    "{p}のシュートはわずかに外れる。",
    "{p}的射门稍稍偏出。"],
  "Gol de {team}: el repliegue llega tarde.": [
    "Gol di {team}: il ripiegamento arriva tardi.",
    "But de {team} : le repli arrive tard.",
    "Tor für {team}: Der Rückzug kommt zu spät.",
    "Gol dla {team}: cofanie przychodzi za późno.",
    "Гол: {team}. Отход запоздал.",
    "{team}のゴール：戻りが遅れた。",
    "{team}进球：回撤太慢。"],
  "Paradón de {p}: sostiene el dibujo.": [
    "Paratona di {p}: regge il disegno.",
    "Arrêt décisif de {p} : le schéma tient bon.",
    "Parade von {p}: Die Formation hält.",
    "Wielka obrona {p}: rysunek się trzyma.",
    "Сейв {p}: схема держится.",
    "{p}のスーパーセーブ：フォーメーションが保たれる。",
    "{p}关键扑救：守住了战术体系。"],
  "El remate de {team} se pierde alto.": [
    "Il tiro di {team} finisce alto.",
    "La frappe de {team} passe au-dessus.",
    "Der Schuss von {team} geht darüber.",
    "Strzał {team} leci wysoko.",
    "Удар команды {team} идёт выше.",
    "{team}のシュートは上に外れる。",
    "{team}的射门高出横梁。"],
  "¡GOL!": [
    "GOL!", "BUT !", "TOR!", "GOL!", "ГОЛ!", "ゴール！", "进球！"],
  "Gol del rival": [
    "Gol avversario", "But adverse", "Gegentor", "Gol rywala", "Гол соперника", "相手のゴール", "对方进球"],
  "Simulación terminada": [
    "Simulazione terminata", "Simulation terminée", "Simulation beendet", "Symulacja zakończona",
    "Симуляция завершена", "シミュレーション終了", "模拟结束"],
  "Con balón: despliegue y flechas": [
    "Con palla: dispiegamento e frecce",
    "Avec ballon : déploiement et flèches",
    "Mit Ball: Entfaltung und Pfeile",
    "Z piłką: rozwinięcie i strzałki",
    "С мячом: развёртывание и стрелки",
    "ボール保持時：展開と矢印",
    "持球时：展开与箭头"],
  "Sin balón: repliegue y presión": [
    "Senza palla: ripiegamento e pressing",
    "Sans ballon : repli et pressing",
    "Ohne Ball: Rückzug und Pressing",
    "Bez piłki: cofanie i pressing",
    "Без мяча: отход и прессинг",
    "ボール非保持：撤退とプレス",
    "无球时：回撤与逼抢"],
  "Pausa": [
    "Pausa", "Pause", "Pause", "Pauza", "Пауза", "一時停止", "暂停"],
  "Reanudar": [
    "Riprendi", "Reprendre", "Fortsetzen", "Wznów", "Продолжить", "再開", "继续"],
  "Posesión": [
    "Possesso", "Possession", "Ballbesitz", "Posiadanie", "Владение", "ポゼッション", "控球率"],
  "Tiros": [
    "Tiri", "Tirs", "Schüsse", "Strzały", "Удары", "シュート", "射门"],
  "Laboratorio de pizarra: tus once ejecutan el dibujo (flechas, presión y marcajes) contra tu próximo rival real. No es una predicción del partido: es tu táctica en movimiento.": [
    "Laboratorio tattico: i tuoi undici eseguono il disegno (frecce, pressing e marcature) contro il tuo prossimo rivale reale. Non è una previsione della partita: è la tua tattica in movimento.",
    "Laboratoire tactique : tes onze exécutent le schéma (flèches, pressing et marquages) contre ton prochain rival réel. Ce n'est pas une prédiction du match : c'est ta tactique en mouvement.",
    "Taktiklabor: Deine Elf führt die Aufstellung (Pfeile, Pressing und Deckungen) gegen deinen nächsten echten Gegner aus. Keine Spielprognose: deine Taktik in Bewegung.",
    "Laboratorium taktyki: twoja jedenastka wykonuje rysunek (strzałki, pressing i krycie) przeciwko prawdziwemu najbliższemu rywalowi. To nie prognoza meczu: to twoja taktyka w ruchu.",
    "Тактическая лаборатория: ваша одиннадцатка выполняет рисунок (стрелки, прессинг и опеку) против вашего следующего реального соперника. Это не прогноз матча: это ваша тактика в движении.",
    "戦術ラボ：あなたの11人が次の実際の対戦相手に対してフォーメーション（矢印・プレス・マーク）を実行する。試合の予想ではなく、動く戦術だ。",
    "战术实验室：你的十一名球员针对下一个真实对手执行战术图（箭头、逼抢和盯人）。这不是比赛预测：这是你运行中的战术。"],
  "Selección de la liga": [
    "Selezione della lega", "Sélection de la ligue", "Ligaauswahl", "Reprezentacja ligi",
    "Сборная лиги", "リーグ選抜", "联赛选拔队"],
}

# Poda: filas de la vieja simulacion CSS que ya no usa nadie.
DEAD = [
  "El segundo mueve la jugada completa: salida en ataque, recomposición y repliegue. Las carreras personalizadas de las pestañas anteriores son las que se ven aquí.",
  "Base",
  "Recomposición",
]

def row_line(key, arr):
    vals = ', '.join(json.dumps(v, ensure_ascii=False) for v in arr)
    return '    ' + json.dumps(key, ensure_ascii=False) + ': [' + vals + '],\n'

inserted = 0
for key, arr in ROWS.items():
    probe = json.dumps(key, ensure_ascii=False) + ': ['
    if probe in src:
        continue
    line = row_line(key, arr)
    anchor = '    "Reiniciar la jugada": ['
    idx = src.find(anchor)
    assert idx >= 0, 'no se encuentra la fila ancla Reiniciar la jugada'
    end = src.find('\n', idx) + 1
    src = src[:end] + line + src[end:]
    inserted += 1

removed = 0
for key in DEAD:
    probe = '    ' + json.dumps(key, ensure_ascii=False) + ': ['
    idx = src.find(probe)
    if idx >= 0:
        end = src.find('\n', idx) + 1
        src = src[:idx] + src[end:]
        removed += 1

io.open(p, 'w', encoding='utf-8', newline='\n').write(src)
print('insertadas:', inserted, 'podadas:', removed)
