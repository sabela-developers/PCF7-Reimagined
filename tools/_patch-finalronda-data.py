# -*- coding: utf-8 -*-
# Reparación de la deuda REAL descubierta por el probe honesto de fin de
# temporada (tools/_probe-fin-over.mjs, ladrillo noche XIII): el homónimo
# «Final». La fila de T «Final» significa FIN del partido («Fine»/«Fin»/
# «Ende»/«Koniec»/«Конец»/«終了»/«终场») — correcta en el reloj y en la
# moviola — pero las RONDAS de copa se llaman igual en los datos, y el
# cierre de temporada pintaba «Eliminati in Fine» / «Éliminés en Fin» /
# «Ausgeschieden im Ende»: «eliminados en el FIN», semánticamente roto.
#
# La reparación usa el mecanismo de homónimos ya consolidado en el proyecto
# («Defensa::fase», «Selección::nacional», «Primera división::scouting»):
# el nombre de la ronda final en los DATOS pasa a ser «Final::ronda». El
# sufijo nunca se muestra (visibleKey lo recorta en español y fallback) y
# la fila propia de T da la acepción deportiva: Finale/Finale/Finale/Finał/
# Финал/決勝/决赛. Como T[key] || T[visibleKey], el resto de rondas no
# necesita sufijo: no colisionan con nada.
#
# ¿Por qué en los datos y no en el código? Porque TODOS los caminos de
# pintado de rondas (fxLabel, roundLabelOf, copasSide, las crónicas de
# league.js con marcador '@', el cierre de temporada) hacen t(rounds.name)
# — el dato es la única fuente (packboot nunca redefine competitions, solo
# muta el nombre de la liga; ucl está explícita aquí). Y porque app.js está
# contaminado por la reescritura paralela de la pizarra: esta vía no lo toca.
# Verificado antes de parchear: rounds.name NUNCA se usa como clave de
# objeto ni en comparaciones — solo se pinta; fx.label (que lo incrusta en
# crudo) es write-only legacy, la moviola recompone con fxLabel+t().
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

path = 'public/js/data.js'
src = open(path, encoding='utf8').read()

viejo = "name: 'Final',"
nuevo = "name: 'Final::ronda',"
n = src.count(viejo)
if n != 3:
    print(f'esperaba exactamente 3 rondas «Final» en data.js y hay {n} — no toco nada')
    sys.exit(1)
if nuevo in src:
    print('el sufijo ya estaba aplicado — no toco nada')
    sys.exit(1)

src = src.replace(viejo, nuevo)
open(path, 'w', encoding='utf8', newline='').write(src)
print('data.js: 3 rondas renombradas a «Final::ronda» (copa, uefa, ucl) — en español se sigue mostrando «Final»')
