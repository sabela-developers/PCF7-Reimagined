# -*- coding: utf-8 -*-
# Inserción de las 5 etiquetas de modo de setup.js (tag de PRESETS) — la ceguera
# por variable del detector de huérfanas (t(p.tag)) las ocultaba; las descubrió
# el recorrido vivo de smoke-i18n-prepartida.mjs (2026-12-09 noche III).
import re, sys, json, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
("Solo partidos", ["Solo partite","Matchs seulement","Nur Spiele","Tylko mecze","Только матчи","試合のみ","仅比赛"]),
("Pizarra y tácticas", ["Lavagna e tattiche","Tableau et tactiques","Tafel und Taktiken","Tablica i taktyki","Доска и тактика","作戦ボードと戦術","战术板与战术"]),
("Equipo y fichajes", ["Squadra e mercato","Équipe et recrutement","Team und Transfers","Zespół i transfery","Команда и трансферы","チームと補強","球队与转会"]),
("Club y estadio", ["Club e stadio","Club et stade","Verein und Stadion","Klub i stadion","Клуб и стадион","クラブとスタジアム","俱乐部与球场"]),
("Control absoluto", ["Controllo assoluto","Contrôle absolu","Absolute Kontrolle","Pełna kontrola","Полный контроль","完全な支配","完全掌控"]),
]

src = open('public/js/i18n.js', encoding='utf8').read()
m = re.search(r'const T = \{([\s\S]*?)\n  \};', src)
existing = set()
for km in re.finditer(r'^    "((?:[^"\\]|\\.)*)": \[', m.group(1), re.M):
    existing.add(json.loads('"' + km.group(1) + '"'))
dups = [k for k, _ in ROWS if k in existing]
if dups:
    print('DUPLICADOS, no se inserta nada:', dups); sys.exit(1)

def jsstr(s):
    return '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'

lineas = []
for k, tr in ROWS:
    if len(tr) != 7:
        print('fila sin 7 traducciones:', k); sys.exit(1)
    lineas.append('    ' + jsstr(k) + ': [' + ', '.join(jsstr(x) for x in tr) + '],')
bloque = '    // ----- setup: etiquetas de los cinco modos (descubiertas por el harness vivo; t(p.tag) es ceguera del detector) -----\n' + '\n'.join(lineas) + '\n'

anchor = '\n  };\n  /* eslint-enable max-len */'
if anchor not in src:
    print('no se encuentra el ancla'); sys.exit(1)
src = src.replace(anchor, '\n' + bloque + anchor, 1)
open('public/js/i18n.js', 'w', encoding='utf8').write(src)
print('insertadas', len(ROWS), 'filas de modos de setup')
