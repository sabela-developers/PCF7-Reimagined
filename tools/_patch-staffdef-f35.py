# -*- coding: utf-8 -*-
# F3.5 — abre oj_juvenil en staffdef.js: reshape de attrs/specs al diseño
# documentado en EMPLEADOS-PLAN §F3.5, open=1, cursos y curso nuevo.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

src = io.open('public/js/staffdef.js', encoding='utf8').read()

# 1) reshape de la declaración del rol (attrs y specs al diseño F3.5)
viejo = """    oj_juvenil: rol('C', 'Ojeador juvenil', 68, 'deteccion,potencial_eval,habilidades,proyeccion', [
        ['precoz', 'Detección precoz', 'cantera_desconocidos', 'Encuentra jóvenes desconocidos.'],
        ['potencial', 'Potencial', 'potencial_preciso', 'Estima mejor el futuro nivel.'],
        ['tecnica', 'Técnica', 'joyas_tecnicas', 'Detecta talento técnico.'],
        ['fisico', 'Físico', 'joyas_fisicas', 'Detecta grandes condiciones físicas.']
      ]),"""
nuevo = """    /* oj_juvenil (abierto en F3.5): la lectura del potencial es su producto
       propio — la dimensión FUTURO que nadie más lee (ver EMPLEADOS-PLAN
       §F3.5). evaluacion_potencial se reutiliza del nacional por misma
       acepción exacta (la declaración traía potencial_eval duplicada). */
    oj_juvenil: rol('C', 'Ojeador juvenil', 68, 'deteccion,evaluacion_potencial,habilidades,proyeccion', [
        ['precoz', 'Detección precoz', 'cantera_desconocidos', 'Descubre jóvenes y perlas de cantera antes que nadie, por orden de techo real.'],
        ['potencial', 'Potencial', 'potencial_preciso', 'Estima con precisión el techo de las perlas del filial.'],
        ['tecnica', 'Proyección técnica', 'potencial_mercado', 'Estima con precisión el techo de los jóvenes del mercado nacional.']
        /* fisico (joyas_fisicas) PODADA en F3.5: el potencial es UN número
           por jugador — no hay dimensión física proyectable separada que
           leer, y subdividir el mercado en subterritorios añade complejidad
           sin cambiar decisiones (patrón readaptacion de F3.2). El attr
           habilidades queda alimentando solo el nivel del empleado. */
      ]),"""
if viejo not in src:
    print('no se encuentra la declaración de oj_juvenil'); sys.exit(1)
src = src.replace(viejo, nuevo, 1)

# 2) apertura del puesto + cursos, junto a las hornadas anteriores
ancla = """  ROLES.oj_internacional.open = 1;
  ROLES.oj_internacional.courses = ['evaluacion_futbolistas', 'scouting_internacional', 'redes_internacionales'];
"""
suma = ancla + """
  /* Hornada F3.5 (2026-12-10): scouting juvenil — el ojeador juvenil pasa a
     ser CONTRATABLE con la lectura fina del potencial (filial y mercado
     nacional joven). Cursos: la formación del catálogo ya le cubre dos
     características (deteccion_talento y evaluacion_promesas trabajan
     deteccion y evaluacion_potencial — el mercado de formación le sirve
     parcialmente, como al nacional) y estrena el avanzado que cubre los
     dos attrs que ningún curso trabajaba: proyeccion y habilidades. */
  ROLES.oj_juvenil.open = 1;
  ROLES.oj_juvenil.courses = ['deteccion_talento', 'evaluacion_promesas', 'scouting_juvenil'];
"""
if ancla not in src:
    print('no se encuentra el ancla de hornadas'); sys.exit(1)
src = src.replace(ancla, suma, 1)

# 3) curso nuevo scouting_juvenil junto a los de F3.4
ancla2 = """    redes_internacionales: { name: 'Redes internacionales', attrs: ['oportunidades'], weeks: 4, cost: 15, tier: 'especializada' },"""
suma2 = ancla2 + """
    scouting_juvenil: { name: 'Scouting juvenil', attrs: ['proyeccion', 'habilidades'], weeks: 8, cost: 26, tier: 'avanzada' },"""
if ancla2 not in src:
    print('no se encuentra el ancla de cursos'); sys.exit(1)
src = src.replace(ancla2, suma2, 1)

io.open('public/js/staffdef.js', 'w', encoding='utf8', newline='').write(src)
print('staffdef.js: oj_juvenil reconfigurado, abierto y con cursos')
