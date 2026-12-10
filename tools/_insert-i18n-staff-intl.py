# -*- coding: utf-8 -*-
# Inserción del lote i18n de EMPLEADOS F3.4 (scouting internacional): nombre
# del rol contratable, sus 2 características nuevas, las especialidades de
# región con su descripción de efecto medible y los 2 cursos nuevos.
# Una sola ejecución: verifica duplicados antes.
# OJO reutilizos (NO se insertan — misma acepción exacta, verificado):
# · «Europa» y «África» ya existen como filas de T con la acepción geográfica
#   del continente — el territorio de scouting ES el continente, traducción
#   idéntica. «Sudamérica» y «Asia y otros» no existían: filas nuevas.
# · «Investigación»/«Evaluación» (attrs) ya existían de la hornada F1.
# · la noticia de fichaje reutiliza la plantilla «¡Bombazo!…» existente.
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
# ----- rol de la hornada -----
("Ojeador internacional", ["Osservatore internazionale","Recruteur international","Internationaler Scout","Skaut międzynarodowy","Международный скаут","国際スカウト","国际球探"]),
# ----- características nuevas -----
("Conocimiento internacional", ["Conoscenza internazionale","Connaissance internationale","Internationale Kenntnis","Wiedza międzynarodowa","Международное знание","国際知識","国际了解"]),
("Oportunidades", ["Opportunità","Opportunités","Gelegenheiten","Okazje","Возможности","チャンス","机会"]),
# ----- especialidades de región (nombres nuevos; Europa/África reutilizados) -----
("Sudamérica", ["Sudamerica","Amérique du Sud","Südamerika","Ameryka Południowa","Южная Америка","南米","南美"]),
("Asia y otros", ["Asia e altri","Asie et autres","Asien und andere","Azja i inne","Азия и другие","アジア他","亚洲及其他"]),
# ----- especialidades (descripción del efecto medible) -----
("Descubre el talento de las ligas europeas y afina sus informes de esos mercados.", ["Scopre il talento dei campionati europei e affina i suoi report su quei mercati.","Découvre le talent des championnats européens et affine ses rapports sur ces marchés.","Entdeckt Talent in den europäischen Ligen und schärft seine Berichte über diese Märkte.","Odkrywa talenty w ligach europejskich i doprecyzowuje raporty o tych rynkach.","Раскрывает таланты европейских лиг и уточняет отчёты об этих рынках.","欧州リーグの才能を発見し、それらの市場の報告を精緻化する。","发掘欧洲联赛的人才，并细化这些市场的报告。"]),
("Descubre el talento de las ligas sudamericanas y afina sus informes de esos mercados.", ["Scopre il talento dei campionati sudamericani e affina i suoi report su quei mercati.","Découvre le talent des championnats sud-américains et affine ses rapports sur ces marchés.","Entdeckt Talent in den südamerikanischen Ligen und schärft seine Berichte über diese Märkte.","Odkrywa talenty w ligach południowoamerykańskich i doprecyzowuje raporty o tych rynkach.","Раскрывает таланты южноамериканских лиг и уточняет отчёты об этих рынках.","南米リーグの才能を発見し、それらの市場の報告を精緻化する。","发掘南美联赛的人才，并细化这些市场的报告。"]),
("Descubre el talento de las ligas africanas y afina sus informes de esos mercados.", ["Scopre il talento dei campionati africani e affina i suoi report su quei mercati.","Découvre le talent des championnats africains et affine ses rapports sur ces marchés.","Entdeckt Talent in den afrikanischen Ligen und schärft seine Berichte über diese Märkte.","Odkrywa talenty w ligach afrykańskich i doprecyzowuje raporty o tych rynkach.","Раскрывает таланты африканских лиг и уточняет отчёты об этих рынках.","アフリカのリーグの才能を発見し、それらの市場の報告を精緻化する。","发掘非洲联赛的人才，并细化这些市场的报告。"]),
("Descubre el talento de Asia y otros mercados lejanos y afina sus informes.", ["Scopre il talento dell'Asia e di altri mercati lontani e affina i suoi report.","Découvre le talent de l'Asie et d'autres marchés lointains et affine ses rapports.","Entdeckt Talent in Asien und anderen fernen Märkten und schärft seine Berichte.","Odkrywa talenty w Azji i na innych odległych rynkach oraz doprecyzowuje raporty.","Раскрывает таланты Азии и других дальних рынков и уточняет отчёты.","アジアやその他の遠隔市場の才能を発見し、報告を精緻化する。","发掘亚洲及其他遥远市场的人才，并细化报告。"]),
# ----- cursos de la hornada -----
("Scouting internacional", ["Scouting internazionale","Scouting international","Internationales Scouting","Skouting międzynarodowy","Международный скаутинг","国際スカウティング","国际球探工作"]),
("Redes internacionales", ["Reti internazionali","Réseaux internationaux","Internationale Netzwerke","Sieci międzynarodowe","Международные сети","国際ネットワーク","国际网络"]),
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

bloque = '    // ----- Empleados F3.4: scouting internacional (rol, attrs, regiones, efectos, cursos) -----\n'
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
