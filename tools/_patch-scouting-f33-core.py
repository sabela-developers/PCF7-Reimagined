# -*- coding: utf-8 -*-
# Parche núcleo de EMPLEADOS F3.3 — staffdef/staff/app para el ojeador nacional.
from pathlib import Path
import sys


def replace_once(path, old, new, label):
    p = Path(path)
    s = p.read_text(encoding='utf8')
    if new in s:
        print('YA APLICADO:', label)
        return
    if old not in s:
        print('NO ENCONTRADO:', label)
        sys.exit(1)
    p.write_text(s.replace(old, new, 1), encoding='utf8')
    print('ok:', label)


replace_once('public/js/staffdef.js', """    oj_nacional: rol('C', 'Ojeador nacional', 68, 'conocimiento,deteccion,evaluacion_tecnica,evaluacion_potencial', [
        ['primera', 'Primera división', 'sc_primera', 'Mejor cobertura de Primera.'],
        ['inferiores', 'Categorías inferiores', 'sc_inferiores', 'Mejor cobertura de categorías inferiores.'],
        ['promesas', 'Jóvenes promesas', 'sc_promesas', 'Detecta más promesas nacionales.'],
        ['veteranos', 'Veteranos', 'sc_veteranos', 'Encuentra oportunidades veteranas.']
      ]),""", """    oj_nacional: rol('C', 'Ojeador nacional', 68, 'conocimiento,deteccion,evaluacion_tecnica,evaluacion_potencial', [
        /* «Primera división::scouting» es homónimo deliberado: la fila plana
           «Primera división» es el nombre propio de la liga española y esta
           acepción es genérica (la primera categoría del país que se juegue). */
        ['primera', 'Primera división::scouting', 'sc_primera', 'Revela el desborde de Primera y sus informes de la liga nacional son más fiables.'],
        ['inferiores', 'Categorías inferiores', 'sc_inferiores', 'Revela juveniles de canteras ajenas y afina sus informes.'],
        ['promesas', 'Jóvenes promesas', 'sc_promesas', 'Detecta promesas del fútbol nacional y afina sus informes.'],
        ['veteranos', 'Veteranos', 'sc_veteranos', 'Encuentra oportunidades veteranas y afina sus informes.']
      ]),""", 'staffdef specs oj_nacional')

replace_once('public/js/staffdef.js', """  ROLES.fisioterapeuta.open = 1;
  ROLES.fisioterapeuta.courses = ['recuperacion_deportiva', 'tecnicas_rehabilitacion'];
  ROLES.rehabilitador.open = 1;
  ROLES.rehabilitador.courses = ['readaptacion_deportiva'];
""", """  ROLES.fisioterapeuta.open = 1;
  ROLES.fisioterapeuta.courses = ['recuperacion_deportiva', 'tecnicas_rehabilitacion'];
  ROLES.rehabilitador.open = 1;
  ROLES.rehabilitador.courses = ['readaptacion_deportiva'];

  /* Hornada F3.3 (2026-12-10): scouting nacional — el ojeador nacional pasa
     a ser CONTRATABLE. Cursos: hereda deteccion_talento del catálogo (trabaja
     deteccion, que posee) y estrena dos avanzados que cubren el resto de su
     gramática: conocimiento/detección territorial y evaluación de proyección. */
  ROLES.oj_nacional.open = 1;
  ROLES.oj_nacional.courses = ['deteccion_talento', 'scouting_nacional', 'evaluacion_promesas'];
""", 'staffdef open oj_nacional')

replace_once('public/js/staffdef.js', """    /* — hornada F3.2: cuerpo médico — */
    tecnicas_rehabilitacion: { name: 'Técnicas de rehabilitación', attrs: ['rehabilitacion', 'tratamiento'], weeks: 8, cost: 26, tier: 'avanzada' },
    readaptacion_deportiva: { name: 'Readaptación deportiva', attrs: ['readaptacion', 'recuperacion_funcional'], weeks: 8, cost: 26, tier: 'avanzada' },
""", """    /* — hornada F3.2: cuerpo médico — */
    tecnicas_rehabilitacion: { name: 'Técnicas de rehabilitación', attrs: ['rehabilitacion', 'tratamiento'], weeks: 8, cost: 26, tier: 'avanzada' },
    readaptacion_deportiva: { name: 'Readaptación deportiva', attrs: ['readaptacion', 'recuperacion_funcional'], weeks: 8, cost: 26, tier: 'avanzada' },
    /* — hornada F3.3: scouting nacional — */
    scouting_nacional: { name: 'Scouting nacional', attrs: ['conocimiento', 'deteccion'], weeks: 8, cost: 26, tier: 'avanzada' },
    evaluacion_promesas: { name: 'Evaluación de promesas', attrs: ['evaluacion_tecnica', 'evaluacion_potencial'], weeks: 8, cost: 26, tier: 'avanzada' },
""", 'staffdef cursos scouting')

replace_once('public/js/staff.js', """    fisio_rapida: 'recuperacion', fisio_muscular: 'tratamiento',
    fisio_articular: 'rehabilitacion', fisio_avanzada: 'rehabilitacion',
    graves_menores: 'rehabilitacion', articular_plus: 'seguimiento'
""", """    fisio_rapida: 'recuperacion', fisio_muscular: 'tratamiento',
    fisio_articular: 'rehabilitacion', fisio_avanzada: 'rehabilitacion',
    graves_menores: 'rehabilitacion', articular_plus: 'seguimiento',
    /* hornada F3.3: scouting nacional */
    sc_primera: 'conocimiento', sc_inferiores: 'deteccion',
    sc_promesas: 'evaluacion_potencial', sc_veteranos: 'evaluacion_tecnica'
""", 'staff FX_ATTR scouting')

replace_once('public/js/staff.js', """    porteros: 32, analista: 34, coord_inferiores: 26, entrenador_juvenil: 28,
    fisioterapeuta: 30, rehabilitador: 28 };
""", """    porteros: 32, analista: 34, coord_inferiores: 26, entrenador_juvenil: 28,
    fisioterapeuta: 30, rehabilitador: 28, oj_nacional: 30 };
""", 'staff salario oj_nacional')

replace_once('public/js/staff.js', """    fisioterapeuta: { scene: 'clinic', outfit: 'coat' }, rehabilitador: { scene: 'gym', outfit: 'tracksuit' }
""", """    fisioterapeuta: { scene: 'clinic', outfit: 'coat' }, rehabilitador: { scene: 'gym', outfit: 'tracksuit' },
    oj_nacional: { scene: 'stadium', outfit: 'sweater' }
""", 'staff look oj_nacional')

replace_once('public/js/app.js', """        rehabilitacion: 'Rehabilitación', tratamiento: 'Tratamiento',
        recuperacion_funcional: 'Recuperación funcional', readaptacion: 'Readaptación' };
""", """        rehabilitacion: 'Rehabilitación', tratamiento: 'Tratamiento',
        recuperacion_funcional: 'Recuperación funcional', readaptacion: 'Readaptación',
        /* hornada F3.3: scouting nacional (deteccion ya está mapeada arriba) */
        conocimiento: 'Conocimiento', evaluacion_tecnica: 'Evaluación técnica',
        evaluacion_potencial: 'Evaluación de potencial' };
""", 'app ATTR_ES scouting')

replace_once('public/js/app.js', """              <div class="item__sub">${esc(tr.club)}${tr.note && tr.note.trim() ? ` · ${esc(t(tr.note))}` : ''}${tr.scout ? ` · <b class="item__scouttag">${esc(t('informe de ojeadores'))}</b>` : ''}</div></div>
""", """              <div class="item__sub">${esc(tr.club)}${tr.age != null ? ` · ${tr.age} ${esc(t('años'))}` : ''}${tr.scout === 'inferior' ? ` · ${esc(t('Cantera'))}` : ''}${tr.note && tr.note.trim() ? ` · ${esc(t(tr.note))}` : ''}${tr.scout ? ` · <b class="item__scouttag">${esc(t('informe de ojeadores'))}</b>` : ''}</div></div>
""", 'app mercado edad/cantera')

replace_once('public/js/app.js', """  const youthList = () => {
    const s = S();
    return (D.youth || []).filter(y => !s.squad.some(p => p.id === 'y' + y.id));
  };
""", """  const youthList = () => {
    const s = S();
    const pool = L.youthPool ? L.youthPool() : (D.youth || []);
    return pool.filter(y => !s.squad.some(p => p.id === 'y' + y.id));
  };
""", 'app filial youthPool')

print('parche núcleo scouting F3.3 aplicado')
