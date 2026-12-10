# -*- coding: utf-8 -*-
# F3.5 — staff.js: FX_ATTR del ojeador juvenil, salario base 28 y avatar.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

src = io.open('public/js/staff.js', encoding='utf8').read()

# 1) FX_ATTR: las tres especialidades activas de F3.5
ancla = """    sc_europa: 'conocimiento_int', sc_sudamerica: 'oportunidades',
    sc_africa: 'investigacion', sc_asia: 'evaluacion'
  };"""
nuevo = """    sc_europa: 'conocimiento_int', sc_sudamerica: 'oportunidades',
    sc_africa: 'investigacion', sc_asia: 'evaluacion',
    /* hornada F3.5: scouting juvenil — cobertura por deteccion, lectura del
       filial por evaluacion_potencial (compartida con el nacional) y lectura
       de mercado por proyeccion; habilidades alimenta solo el nivel */
    cantera_desconocidos: 'deteccion', potencial_preciso: 'evaluacion_potencial',
    potencial_mercado: 'proyeccion'
  };"""
if ancla not in src:
    print('no se encuentra el ancla FX_ATTR'); sys.exit(1)
src = src.replace(ancla, nuevo, 1)

# 2) salario base 28 (nicho más estrecho que el nacional 30)
ancla2 = "fisioterapeuta: 30, rehabilitador: 28, oj_nacional: 30, oj_internacional: 34 };"
nuevo2 = "fisioterapeuta: 30, rehabilitador: 28, oj_nacional: 30, oj_internacional: 34, oj_juvenil: 28 };"
if ancla2 not in src:
    print('no se encuentra el ancla SALARY4'); sys.exit(1)
src = src.replace(ancla2, nuevo2, 1)

# 3) avatar: el cazatalentos vive en el campo como los demás ojeadores
ancla3 = "    oj_nacional: { scene: 'stadium', outfit: 'sweater' }"
nuevo3 = "    oj_nacional: { scene: 'stadium', outfit: 'sweater' }, oj_internacional: { scene: 'stadium', outfit: 'sweater' },\n    oj_juvenil: { scene: 'stadium', outfit: 'sweater' }"
if ancla3 not in src:
    print('no se encuentra el ancla ROLE_LOOK'); sys.exit(1)
src = src.replace(ancla3, nuevo3, 1)

io.open('public/js/staff.js', 'w', encoding='utf8', newline='').write(src)
print('staff.js: FX_ATTR + salario + avatar de F3.5')
