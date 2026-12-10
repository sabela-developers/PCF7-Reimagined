# -*- coding: utf-8 -*-
# F3.5 — packboot.js: las entradas de mercado de profesionales de ≤21 años
# transportan el potencial REAL documentado en el pack (pcf.potencial_max),
# materia prima honesta de la lectura del ojeador juvenil. Los inferiores ya
# lo llevaban; los internacionales del digest no lo llevan en esta pieza.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

src = io.open('public/js/packboot.js', encoding='utf8').read()

ancla = """      if (inferior) {
        entry.youthId = 'x-' + qid;
        entry.potential = pot;
      }
      return entry;"""
nuevo = """      if (inferior) {
        entry.youthId = 'x-' + qid;
        entry.potential = pot;
      } else if (entry.age != null && entry.age <= 21) {
        /* F3.5: el potencial REAL del joven profesional viaja en el payload
           cuando el pack lo documenta (pcf.potencial_max del pipeline FIFA)
           — es la materia prima de la lectura del ojeador juvenil. Si un
           pack no trae el dato la entrada no lo lleva, y la lectura no sale
           en ella (honestidad de datos). */
        const potMax = m.p.pcf && m.p.pcf.potencial_max;
        if (potMax) entry.potential = Math.max(med, Math.min(99, Math.round(potMax)));
      }
      return entry;"""
if ancla not in src:
    print('no se encuentra el ancla de mkEntry'); sys.exit(1)
src = src.replace(ancla, nuevo, 1)

io.open('public/js/packboot.js', 'w', encoding='utf8', newline='').write(src)
print('packboot.js: potencial real transportado en profesionales ≤21')
