# -*- coding: utf-8 -*-
# Inserción del lote i18n de EMPLEADOS F3.3 (scouting nacional): nombre del
# rol contratable, sus 3 características nuevas, las 4 especialidades con su
# descripción de efecto medible, los 2 cursos nuevos y la plantilla de
# noticia del juvenil que entra en el filial. Una sola ejecución: verifica
# duplicados antes.
# OJO reutilizos y homónimos (NO se insertan):
# · «Detección» (attr) ya existía de la hornada F1 — misma acepción exacta.
# · «Primera división::scouting» es homónimo deliberado con contexto
#   invisible: la fila plana «Primera división» es el nombre propio de la
#   liga española (se conserva sin traducir en it/fr/de); esta acepción es
#   genérica — la primera categoría del país que se juegue — y SÍ flexiona.
# · «Cantera» (etiqueta del mercado) y «años» reutilizan filas existentes.
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
# ----- rol de la hornada -----
("Ojeador nacional", ["Osservatore nazionale","Recruteur national","Nationalscout","Skaut krajowy","Национальный скаут","国内スカウト","国内球探"]),
# ----- características nuevas -----
("Conocimiento", ["Conoscenza","Connaissance","Kenntnis","Wiedza","Знание","知識","了解"]),
("Evaluación técnica", ["Valutazione tecnica","Évaluation technique","Technische Bewertung","Ocena techniczna","Техническая оценка","技術評価","技术评估"]),
("Evaluación de potencial", ["Valutazione del potenziale","Évaluation du potentiel","Potenzialbewertung","Ocena potencjału","Оценка потенциала","潜在能力評価","潜力评估"]),
# ----- especialidades (nombres) -----
("Primera división::scouting", ["Prima divisione","Première division","Erste Liga","Pierwsza liga","Первая лига","トップディビジョン","顶级联赛"]),
("Categorías inferiores", ["Categorie inferiori","Catégories inférieures","Untere Ligen","Niższe kategorie","Низшие дивизионы","下部カテゴリー","低级别联赛"]),
("Jóvenes promesas", ["Giovani promesse","Jeunes espoirs","Junge Talente","Młode talenty","Молодые таланты","若手有望株","年轻新星"]),
("Veteranos", ["Veterani","Vétérans","Veteranen","Weterani","Ветераны","ベテラン","老将"]),
# ----- especialidades (descripción del efecto medible) -----
("Descubre el talento oculto de Primera y sus informes de la liga nacional son más fiables.", ["Scopre il talento nascosto della Prima divisione e i suoi report sul campionato nazionale sono più affidabili.","Découvre le talent caché de la première division et ses rapports sur le championnat national sont plus fiables.","Entdeckt verborgenes Talent der ersten Liga und seine Berichte über die heimische Liga sind zuverlässiger.","Odkrywa ukryte talenty pierwszej ligi, a jego raporty o lidze krajowej są dokładniejsze.","Раскрывает скрытые таланты первой лиги, а его отчёты о национальном чемпионате точнее.","トップリーグに埋もれた才能を発見し、国内リーグの報告がより正確になる。","发掘顶级联赛中隐藏的人才，其国内联赛报告更加可靠。"]),
("Descubre juveniles de canteras ajenas y afina sus informes.", ["Scopre giovani delle giovanili altrui e affina i suoi report.","Découvre les jeunes des centres de formation adverses et affine ses rapports.","Entdeckt Jugendspieler aus fremden Akademien und schärft seine Berichte.","Odkrywa młodzież z cudzych akademii i doprecyzowuje raporty.","Раскрывает воспитанников чужих академий и уточняет отчёты.","他クラブの育成組織の若手を発見し、報告を精緻化する。","发现其他俱乐部青训营的年轻球员，并细化其报告。"]),
("Detecta promesas del fútbol nacional y afina sus informes.", ["Individua promesse del calcio nazionale e affina i suoi report.","Détecte les espoirs du football national et affine ses rapports.","Entdeckt Talente des heimischen Fußballs und schärft seine Berichte.","Wykrywa talenty krajowego futbolu i doprecyzowuje raporty.","Обнаруживает таланты национального футбола и уточняет отчёты.","国内サッカーの有望株を検出し、報告を精緻化する。","发现国内足坛的新星，并细化其报告。"]),
("Encuentra oportunidades veteranas y afina sus informes.", ["Trova opportunità tra i veterani e affina i suoi report.","Trouve des opportunités parmi les vétérans et affine ses rapports.","Findet Gelegenheiten unter den Veteranen und schärft seine Berichte.","Znajduje okazje wśród weteranów i doprecyzowuje raporty.","Находит варианты среди ветеранов и уточняет отчёты.","ベテランの補強機会を見つけ、報告を精緻化する。","发掘老将中的引援机会，并细化其报告。"]),
# ----- cursos de la hornada -----
("Scouting nacional", ["Scouting nazionale","Scouting national","Nationales Scouting","Skouting krajowy","Национальный скаутинг","国内スカウティング","国内球探工作"]),
("Evaluación de promesas", ["Valutazione delle promesse","Évaluation des espoirs","Bewertung von Talenten","Ocena talentów","Оценка талантов","有望株評価","新星评估"]),
# ----- noticia: el juvenil ojeado entra en el filial -----
("{name} ficha para la cantera del {u} procedente del {club} por {n} millones.", ["{name} firma per le giovanili del {u} in arrivo dal {club} per {n} milioni.","{name} signe au centre de formation du {u} en provenance du {club} pour {n} millions.","{name} wechselt für {n} Millionen von {club} in die Jugendabteilung von {u}.","{name} przechodzi z {club} do akademii klubu {u} za {n} mln.","{name} переходит из {club} в академию клуба {u} за {n} млн.","{name}が{club}から{n}百万で{u}の育成組織に加入。","{name}以{n}百万从{club}加盟{u}的青训营。"]),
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

bloque = '    // ----- Empleados F3.3: scouting nacional (rol, attrs, specs, efectos, cursos, noticia filial) -----\n'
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
