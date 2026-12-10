# -*- coding: utf-8 -*-
# Reparación de la deuda i18n REAL de la reescritura paralela de la pizarra:
# los botones de fase «Con balón» / «Sin balón» (tsim-phase en app.js) pasan
# por t() y nunca tuvieron fila en T — el insert de las 20:43 cubrió las 17
# claves grandes pero no estas dos. Medido en vivo con
# tools/_probe-i18n-pizarra.mjs: exactamente estas 2 claves caían a fallback
# en it/fr/de y ninguna más (herramientas, insignia, modos y registro ya
# traducen). Las traducciones reutilizan la misma forma ya usada en las
# insignias «Con balón: despliegue y flechas» / «Sin balón: repliegue y
# presión» y en «Pizarra: con/sin balón» — misma acepción exacta.
# Se insertan junto a esas filas (ancla comprometida en HEAD, fuera del
# bloque paralelo) para que el commit quirúrgico no arrastre trabajo ajeno.
# Una sola ejecución: verifica duplicados antes.
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

ROWS = [
    ('Con balón', ['Con palla', 'Avec ballon', 'Mit Ball', 'Z piłką', 'С мячом', 'ボール保持', '持球']),
    ('Sin balón', ['Senza palla', 'Sans ballon', 'Ohne Ball', 'Bez piłki', 'Без мяча', 'ボールなし', '无球']),
]

path = 'public/js/i18n.js'
src = open(path, encoding='utf8').read()

for clave, _ in ROWS:
    if f'"{clave}"' in src:
        print(f'la clave «{clave}» ya tiene fila — no se inserta nada')
        sys.exit(1)

anchor = None
for line in src.split('\n'):
    if line.startswith('    "Con balón: despliegue y flechas"'):
        anchor = line
        break
if not anchor:
    print('no se encuentra la fila ancla «Con balón: despliegue y flechas»')
    sys.exit(1)

def fmt(clave, vals):
    inner = ', '.join('"' + v.replace('\\', '\\\\').replace('"', '\\"') + '"' for v in vals)
    return f'    "{clave}": [{inner}],'

bloque = fmt(*ROWS[0]) + '\n' + fmt(*ROWS[1])
out = src.replace(anchor, anchor + '\n' + bloque, 1)
if out == src:
    print('el reemplazo no hizo nada')
    sys.exit(1)
open(path, 'w', encoding='utf8', newline='\n').write(out)
print('insertadas 2 filas (Con balón / Sin balón) tras la insignia de despliegue')
