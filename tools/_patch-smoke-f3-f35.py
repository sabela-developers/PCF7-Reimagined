# -*- coding: utf-8 -*-
# F3.5 — smoke-staff-f3.mjs: la bolsa de empleo crece con el ojeador juvenil
# (18 tarjetas / 9 sin crear / 27 candidatos / deptC 4 / tras despido 6).
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

src = io.open('tools/visual/smoke-staff-f3.mjs', encoding='utf8').read()
fallos = []

def rep(viejo, nuevo, etiqueta):
    global src
    if viejo not in src:
        fallos.append('no se encuentra: ' + etiqueta)
        return
    src = src.replace(viejo, nuevo, 1)

# 1) lista de roles open ordenada suma oj_juvenil
rep("'analista,coord_inferiores,entrenador_juvenil,fisioterapeuta,oj_internacional,oj_nacional,porteros,rehabilitador'",
    "'analista,coord_inferiores,entrenador_juvenil,fisioterapeuta,oj_internacional,oj_juvenil,oj_nacional,porteros,rehabilitador'",
    'lista open')

# 2) cuentas de la bolsa de empleo
rep("""/* F3.2+F3.3+F3.4: la bolsa suma los 2 puestos del cuerpo médico, el ojeador
   nacional y el internacional — 8 sin crear en total */
check(pantalla.tarjetas === 17, `17 tarjetas (9 base + 8 sin crear): ${pantalla.tarjetas}`);
check(pantalla.sinCrear === 8, `8 puestos sin crear: ${pantalla.sinCrear}`);
check(pantalla.cands === 24, `mercado de 3 candidatos por puesto sin crear: ${pantalla.cands}`);""",
    """/* F3.2+F3.3+F3.4+F3.5: la bolsa suma los 2 puestos del cuerpo médico, el
   ojeador nacional, el internacional y el juvenil — 9 sin crear en total */
check(pantalla.tarjetas === 18, `18 tarjetas (9 base + 9 sin crear): ${pantalla.tarjetas}`);
check(pantalla.sinCrear === 9, `9 puestos sin crear: ${pantalla.sinCrear}`);
check(pantalla.cands === 27, `mercado de 3 candidatos por puesto sin crear: ${pantalla.cands}`);""",
    'cuentas bolsa')

# 3) dept scouting con 4 puestos
rep("check(deptC && deptC[1] === 3, `dept scouting con 3 puestos (ojeador+nacional+internacional): ${deptC && deptC[1]}`);",
    "check(deptC && deptC[1] === 4, `dept scouting con 4 puestos (ojeador+nacional+internacional+juvenil): ${deptC && deptC[1]}`);",
    'deptC')

# 4) tras contratar a porteros quedan 8 sin crear
rep("check(contratado.sinCrear === 7, `el puesto deja de estar sin crear (quedan 7): ${contratado.sinCrear}`);",
    "check(contratado.sinCrear === 8, `el puesto deja de estar sin crear (quedan 8): ${contratado.sinCrear}`);",
    'sinCrear tras contratar')

# 5) tras el despido vuelve a 6
rep("check(apagado.sinCrear === 5, `el puesto vuelve a sin crear: ${apagado.sinCrear}`);",
    "check(apagado.sinCrear === 6, `el puesto vuelve a sin crear: ${apagado.sinCrear}`);",
    'sinCrear tras despido')

if fallos:
    print('\n'.join(fallos)); sys.exit(1)
io.open('tools/visual/smoke-staff-f3.mjs', 'w', encoding='utf8', newline='').write(src)
print('smoke-staff-f3.mjs: cuentas F3.5 aplicadas')
