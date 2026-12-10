# -*- coding: utf-8 -*-
# Fila i18n del homónimo «Final::ronda» (la acepción deportiva de la ronda
# final de copa), pareja del parche de datos de tools/_patch-finalronda-data.py
# — la deuda real la descubrió el probe tools/_probe-fin-over.mjs: el cierre
# de temporada pintaba «Eliminati in Fine» / «Éliminés en Fin» /
# «Ausgeschieden im Ende» (el FIN del partido) donde debía decir la FINAL
# deportiva. Traducciones: «Finale» es el término estándar en it/fr/de del
# partido por el título (en alemán convive con «Endspiel», pero «Finale» es
# la forma asentada en el fútbol); «Finał»/«Финал»/«決勝»/«决赛» son las
# formas nativas. La acepción de fin de partido sigue en la fila «Final» a
# secas, que no se toca (la usan el reloj del partido y la moviola).
#
# Ancla comprometida en HEAD (línea «Final» de toda la vida, fuera del bloque
# paralelo de la pizarra) para que el commit quirúrgico no arrastre trabajo
# ajeno. Una sola ejecución: verifica duplicados.
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

CLAVE = 'Final::ronda'
VALS = ['Finale', 'Finale', 'Finale', 'Finał', 'Финал', '決勝', '决赛']
ANCLA = '    "Final": ['

path = 'public/js/i18n.js'
src = open(path, encoding='utf8').read()

if f'"{CLAVE}"' in src:
    print(f'la clave «{CLAVE}» ya tiene fila — no se inserta nada')
    sys.exit(1)

inner = ', '.join('"' + v.replace('\\', '\\\\').replace('"', '\\"') + '"' for v in VALS)
fila = f'    "{CLAVE}": [{inner}],'

ancla = None
for line in src.split('\n'):
    if line.startswith(ANCLA):
        ancla = line
        break
if not ancla:
    print('no se encuentra el ancla «Final» en el working tree')
    sys.exit(1)

src = src.replace(ancla, ancla + '\n' + fila, 1)
open(path, 'w', encoding='utf8', newline='').write(src)
print(f'insertada «{CLAVE}» tras la fila «Final» (working tree; el commit quirúrgico la sube a HEAD sola)')
