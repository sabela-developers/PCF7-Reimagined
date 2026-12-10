# -*- coding: utf-8 -*-
# EMPLEADOS F3.4 — staffdef/staff/app: oj_internacional pasa a ser
# contratable con cursos y descripciones de efecto medible; FX_ATTR y
# salario base; ATTR_ES y etiqueta de liga de procedencia en el mercado.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

cambios = 0

# ---------- staffdef.js ----------
path = 'public/js/staffdef.js'
src = open(path, encoding='utf-8').read()

# 1) descripciones afiladas al efecto medible real (las del catálogo eran
#    «Cobertura de…» vagas, pre-mecánica) — mismo criterio que F3.3/F3.2
old = """    oj_internacional: rol('C', 'Ojeador internacional', 68, 'conocimiento_int,investigacion,oportunidades,evaluacion', [
        ['europa', 'Europa', 'sc_europa', 'Cobertura de mercados europeos.'],
        ['sudamerica', 'Sudamérica', 'sc_sudamerica', 'Cobertura sudamericana.'],
        ['africa', 'África', 'sc_africa', 'Cobertura africana.'],
        ['asia', 'Asia y otros', 'sc_asia', 'Cobertura de Asia y otros mercados.']
      ]),"""
new = """    oj_internacional: rol('C', 'Ojeador internacional', 68, 'conocimiento_int,investigacion,oportunidades,evaluacion', [
        ['europa', 'Europa', 'sc_europa', 'Descubre el talento de las ligas europeas y afina sus informes de esos mercados.'],
        ['sudamerica', 'Sudamérica', 'sc_sudamerica', 'Descubre el talento de las ligas sudamericanas y afina sus informes de esos mercados.'],
        ['africa', 'África', 'sc_africa', 'Descubre el talento de las ligas africanas y afina sus informes de esos mercados.'],
        ['asia', 'Asia y otros', 'sc_asia', 'Descubre el talento de Asia y otros mercados lejanos y afina sus informes.']
      ]),"""
assert src.count(old) == 1, 'rol oj_internacional no único'
src = src.replace(old, new, 1)

# 2) apertura del puesto y cursos (mismo bloque de hornadas que F3.1-F3.3)
old = """  ROLES.oj_nacional.open = 1;
  ROLES.oj_nacional.courses = ['deteccion_talento', 'scouting_nacional', 'evaluacion_promesas'];"""
new = """  ROLES.oj_nacional.open = 1;
  ROLES.oj_nacional.courses = ['deteccion_talento', 'scouting_nacional', 'evaluacion_promesas'];

  /* Hornada F3.4 (2026-12-10): scouting internacional — el ojeador
     internacional pasa a ser CONTRATABLE con el mercado extranjero real
     de la federación de packs. Cursos: hereda evaluacion_futbolistas del
     catálogo (trabaja evaluacion, que posee) y estrena dos que cubren su
     gramática: conocimiento/investigación de mercados exteriores y la
     red de oportunidades globales. */
  ROLES.oj_internacional.open = 1;
  ROLES.oj_internacional.courses = ['evaluacion_futbolistas', 'scouting_internacional', 'redes_internacionales'];"""
assert src.count(old) == 1, 'bloque F3.3 no único'
src = src.replace(old, new, 1)

# 3) cursos nuevos del catálogo
old = """    /* — hornada F3.3: scouting nacional — */
    scouting_nacional: { name: 'Scouting nacional', attrs: ['conocimiento', 'deteccion'], weeks: 8, cost: 26, tier: 'avanzada' },
    evaluacion_promesas: { name: 'Evaluación de promesas', attrs: ['evaluacion_tecnica', 'evaluacion_potencial'], weeks: 8, cost: 26, tier: 'avanzada' },"""
new = """    /* — hornada F3.3: scouting nacional — */
    scouting_nacional: { name: 'Scouting nacional', attrs: ['conocimiento', 'deteccion'], weeks: 8, cost: 26, tier: 'avanzada' },
    evaluacion_promesas: { name: 'Evaluación de promesas', attrs: ['evaluacion_tecnica', 'evaluacion_potencial'], weeks: 8, cost: 26, tier: 'avanzada' },
    /* — hornada F3.4: scouting internacional — */
    scouting_internacional: { name: 'Scouting internacional', attrs: ['conocimiento_int', 'investigacion'], weeks: 8, cost: 26, tier: 'avanzada' },
    redes_internacionales: { name: 'Redes internacionales', attrs: ['oportunidades'], weeks: 4, cost: 15, tier: 'especializada' },"""
assert src.count(old) == 1, 'cursos F3.3 no únicos'
src = src.replace(old, new, 1)
open(path, 'w', encoding='utf-8').write(src)
cambios += 1
print('staffdef.js parcheado')

# ---------- staff.js ----------
path = 'public/js/staff.js'
src = open(path, encoding='utf-8').read()

old = """    /* hornada F3.3: scouting nacional */
    sc_primera: 'conocimiento', sc_inferiores: 'deteccion',
    sc_promesas: 'evaluacion_potencial', sc_veteranos: 'evaluacion_tecnica'
  };"""
new = """    /* hornada F3.3: scouting nacional */
    sc_primera: 'conocimiento', sc_inferiores: 'deteccion',
    sc_promesas: 'evaluacion_potencial', sc_veteranos: 'evaluacion_tecnica',
    /* hornada F3.4: scouting internacional — europa es el mercado de
       conocimiento directo, Sudamérica la tierra de las oportunidades,
       África la red de investigación profunda y Asia la evaluación fina */
    sc_europa: 'conocimiento_int', sc_sudamerica: 'oportunidades',
    sc_africa: 'investigacion', sc_asia: 'evaluacion'
  };"""
assert src.count(old) == 1, 'FX_ATTR F3.3 no único'
src = src.replace(old, new, 1)

old = "fisioterapeuta: 30, rehabilitador: 28, oj_nacional: 30 };"
new = "fisioterapeuta: 30, rehabilitador: 28, oj_nacional: 30, oj_internacional: 34 };"
assert src.count(old) == 1, 'SALARY4 no único'
src = src.replace(old, new, 1)
open(path, 'w', encoding='utf-8').write(src)
cambios += 1
print('staff.js parcheado')

# ---------- app.js ----------
path = 'public/js/app.js'
src = open(path, encoding='utf-8').read()

# 4) ATTR_ES: las dos características nuevas del rol
old = """        /* hornada F3.3: scouting nacional (deteccion ya está mapeada arriba) */
        conocimiento: 'Conocimiento', evaluacion_tecnica: 'Evaluación técnica',
        evaluacion_potencial: 'Evaluación de potencial' };"""
new = """        /* hornada F3.3: scouting nacional (deteccion ya está mapeada arriba) */
        conocimiento: 'Conocimiento', evaluacion_tecnica: 'Evaluación técnica',
        evaluacion_potencial: 'Evaluación de potencial',
        /* hornada F3.4: scouting internacional (investigacion/evaluacion ya mapeadas) */
        conocimiento_int: 'Conocimiento internacional', oportunidades: 'Oportunidades' };"""
assert src.count(old) == 1, 'ATTR_ES F3.3 no único'
src = src.replace(old, new, 1)

# 5) mercado: la liga de procedencia de los internacionales en la línea
#    secundaria — nombre propio real SIN pasar por t() (misma política que
#    compT/museo: los nombres de competición no se traducen ni anotan deuda)
old = """              <div class="item__sub">${esc(tr.club)}${tr.age != null ? ` · ${tr.age} ${esc(t('años'))}` : ''}${tr.scout === 'inferior' ? ` · ${esc(t('Cantera'))}` : ''}${tr.note && tr.note.trim() ? ` · ${esc(t(tr.note))}` : ''}${tr.scout ? ` · <b class="item__scouttag">${esc(t('informe de ojeadores'))}</b>` : ''}</div></div>"""
new = """              <div class="item__sub">${esc(tr.club)}${tr.league ? ` · ${esc(tr.league)}` : ''}${tr.age != null ? ` · ${tr.age} ${esc(t('años'))}` : ''}${tr.scout === 'inferior' ? ` · ${esc(t('Cantera'))}` : ''}${tr.note && tr.note.trim() ? ` · ${esc(t(tr.note))}` : ''}${tr.scout ? ` · <b class="item__scouttag">${esc(t('informe de ojeadores'))}</b>` : ''}</div></div>"""
assert src.count(old) == 1, 'línea de mercado no única'
src = src.replace(old, new, 1)
open(path, 'w', encoding='utf-8').write(src)
cambios += 1
print('app.js parcheado')

print('total ficheros parcheados:', cambios)
