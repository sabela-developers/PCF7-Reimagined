# -*- coding: utf-8 -*-
# Extensión de smoke-i18n-staff.mjs con la hornada F3.3 (scouting nacional):
# inventario LOTE +15 claves, contratación determinista del ojeador nacional,
# homónimo «Primera división::scouting», plantilla interpolada de la noticia
# del filial y positivos visibles en it/fr/de.
from pathlib import Path
import sys

p = Path('tools/visual/smoke-i18n-staff.mjs')
s = p.read_text(encoding='utf8')


def rep(old, new, label):
    global s
    if new in s:
        print('YA APLICADO:', label)
        return
    if old not in s:
        print('NO ENCONTRADO:', label)
        sys.exit(1)
    s = s.replace(old, new, 1)
    print('ok:', label)


rep("""  // pantalla: nota de la enfermería
  'El fisioterapeuta y el especialista en rehabilitación, si el club cubre esos puestos en Empleados, acortan las bajas de su familia: musculares, articulares o graves. Su trabajo suma con el del médico hasta un tope — una lesión grave siempre es un contratiempo serio.',
];""", """  // pantalla: nota de la enfermería
  'El fisioterapeuta y el especialista en rehabilitación, si el club cubre esos puestos en Empleados, acortan las bajas de su familia: musculares, articulares o graves. Su trabajo suma con el del médico hasta un tope — una lesión grave siempre es un contratiempo serio.',
  // ----- Empleados F3.3: scouting nacional -----
  // rol
  'Ojeador nacional',
  // características («Detección» reutiliza la fila ya inventariada arriba)
  'Conocimiento', 'Evaluación técnica', 'Evaluación de potencial',
  // especialidades (nombres) — «Primera división::scouting» es homónimo
  // deliberado: la fila plana «Primera división» es el nombre propio de la
  // liga española; esta acepción genérica sí flexiona en los 7 idiomas
  'Primera división::scouting', 'Categorías inferiores', 'Jóvenes promesas', 'Veteranos',
  // especialidades (descripción del efecto medible)
  'Descubre el talento oculto de Primera y sus informes de la liga nacional son más fiables.',
  'Descubre juveniles de canteras ajenas y afina sus informes.',
  'Detecta promesas del fútbol nacional y afina sus informes.',
  'Encuentra oportunidades veteranas y afina sus informes.',
  // cursos de la hornada
  'Scouting nacional', 'Evaluación de promesas',
  // noticia del juvenil ojeado que entra en el filial
  '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.',
];""", 'LOTE F3.3')

rep("""  '{name} ha completado el curso «{course}». Lo aprendido ya rinde en su trabajo diario.': { name: 'X', course: '@Dirección deportiva' },
};""", """  '{name} ha completado el curso «{course}». Lo aprendido ya rinde en su trabajo diario.': { name: 'X', course: '@Dirección deportiva' },
  '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.': { name: 'X', u: 'Y', club: 'Z', n: 1.5 },
};""", 'PLANTILLAS noticia filial')

rep("if (/\\{(name|role|n|y|course)\\}/.test(res)) pendientes.push(k.slice(0, 50) + ' -> ' + res.slice(0, 60));",
    "if (/\\{(name|role|n|y|u|club|course)\\}/.test(res)) pendientes.push(k.slice(0, 50) + ' -> ' + res.slice(0, 60));",
    'regex de huecos con u/club')

rep("""await page.evaluate(() => {
  PCF.league.hireStaff('fisioterapeuta', 0);
  const emp = PCF.league.state.staff2.fisioterapeuta;
  if (emp) {
    emp.spec = 'articular';
    emp.attrs.rehabilitacion.v = 99;
  }
});""", """await page.evaluate(() => {
  PCF.league.hireStaff('fisioterapeuta', 0);
  const emp = PCF.league.state.staff2.fisioterapeuta;
  if (emp) {
    emp.spec = 'articular';
    emp.attrs.rehabilitacion.v = 99;
  }
});

/* F3.3: el ojeador nacional contratado con especialidad y attr fuerte
   deterministas — su ficha ejercita los positivos del scouting nacional
   (rol, características nuevas, nombre y descripción de la especialidad
   de inferiores y sus cursos nuevos en la ficha). */
await page.evaluate(() => {
  PCF.league.hireStaff('oj_nacional', 0);
  const emp = PCF.league.state.staff2.oj_nacional;
  if (emp) {
    emp.spec = 'inferiores';
    emp.attrs.deteccion.v = 99;
  }
});""", 'contratación oj_nacional')

rep("""/* El homónimo NO se fusiona: ::medico es seguimiento clínico, la fila plana
   «Seguimiento» sigue siendo la de la temporada. */
const homonimo = await page.evaluate(() => {
  const out = {};
  for (const lang of ['it', 'fr', 'de']) {
    PCF.i18n.setLang(lang);
    out[lang] = { medico: PCF.i18n.t('Seguimiento::medico'), temporada: PCF.i18n.t('Seguimiento') };
  }
  PCF.i18n.setLang('es');
  PCF.i18n.missing.clear();
  return out;
});""", """/* Los homónimos NO se fusionan: ::medico es seguimiento clínico y la fila
   plana «Seguimiento» la de la temporada; «Primera división» plana es el
   nombre propio de la liga española (se conserva) y ::scouting la primera
   categoría genérica (flexiona). */
const homonimo = await page.evaluate(() => {
  const out = {};
  for (const lang of ['it', 'fr', 'de']) {
    PCF.i18n.setLang(lang);
    out[lang] = {
      medico: PCF.i18n.t('Seguimiento::medico'), temporada: PCF.i18n.t('Seguimiento'),
      primeraScout: PCF.i18n.t('Primera división::scouting'), primeraLiga: PCF.i18n.t('Primera división')
    };
  }
  PCF.i18n.setLang('es');
  PCF.i18n.missing.clear();
  return out;
});""", 'homónimo scouting')

rep("""for (const lang of ['it', 'fr', 'de']) {
  check(homonimo[lang].medico !== homonimo[lang].temporada,
    `${lang}: el homónimo Seguimiento se fusionó (medico=temporada=«${homonimo[lang].medico}»)`);
}
console.log('homónimo ::medico vs plano:', JSON.stringify(homonimo));""", """for (const lang of ['it', 'fr', 'de']) {
  check(homonimo[lang].medico !== homonimo[lang].temporada,
    `${lang}: el homónimo Seguimiento se fusionó (medico=temporada=«${homonimo[lang].medico}»)`);
  check(homonimo[lang].primeraScout !== homonimo[lang].primeraLiga,
    `${lang}: el homónimo Primera división se fusionó (scout=liga=«${homonimo[lang].primeraScout}»)`);
}
console.log('homónimos ::medico y ::scouting vs planos:', JSON.stringify(homonimo));""", 'checks homónimos')

rep("""    fisio: 'Fisioterapista', fisioAttr: 'Riabilitazione', fisioSpec: 'Lesioni articolari',
    fisioDesc: 'articolari guariscono', cursoFisio: 'Tecniche di riabilitazione',
    notaEnf: 'accorciano le assenze',
  },""", """    fisio: 'Fisioterapista', fisioAttr: 'Riabilitazione', fisioSpec: 'Lesioni articolari',
    fisioDesc: 'articolari guariscono', cursoFisio: 'Tecniche di riabilitazione',
    notaEnf: 'accorciano le assenze',
    ojNac: 'Osservatore nazionale', ojAttr: 'Conoscenza', ojSpec: 'Categorie inferiori',
    ojDesc: 'giovanili altrui', cursoOj: 'Scouting nazionale',
  },""", 'FRAG it')

rep("""    fisio: 'Kinésithérapeute', fisioAttr: 'Rééducation', fisioSpec: 'Blessures articulaires',
    fisioDesc: 'articulaires guérissent', cursoFisio: 'Techniques de rééducation',
    notaEnf: 'raccourcissent les absences',
  },""", """    fisio: 'Kinésithérapeute', fisioAttr: 'Rééducation', fisioSpec: 'Blessures articulaires',
    fisioDesc: 'articulaires guérissent', cursoFisio: 'Techniques de rééducation',
    notaEnf: 'raccourcissent les absences',
    ojNac: 'Recruteur national', ojAttr: 'Connaissance', ojSpec: 'Catégories inférieures',
    ojDesc: 'centres de formation adverses', cursoOj: 'Scouting national',
  },""", 'FRAG fr')

rep("""    fisio: 'Physiotherapeut', fisioAttr: 'Rehabilitation', fisioSpec: 'Gelenkverletzungen',
    fisioDesc: 'Gelenkverletzungen heilen schneller', cursoFisio: 'Rehabilitationstechniken',
    notaEnf: 'die Ausfälle ihrer Familie',
  },""", """    fisio: 'Physiotherapeut', fisioAttr: 'Rehabilitation', fisioSpec: 'Gelenkverletzungen',
    fisioDesc: 'Gelenkverletzungen heilen schneller', cursoFisio: 'Rehabilitationstechniken',
    notaEnf: 'die Ausfälle ihrer Familie',
    ojNac: 'Nationalscout', ojAttr: 'Kenntnis', ojSpec: 'Untere Ligen',
    ojDesc: 'fremden Akademien', cursoOj: 'Nationales Scouting',
  },""", 'FRAG de')

rep("""  check(visibleIncludes(txt, frag.cursoFisio), `${lang}/empleados: no se ve el curso «${frag.cursoFisio}»`);
  check(!/\\{(name|role|n|y|course)\\}/.test(txt), `${lang}/empleados: huecos sin rellenar visibles`);""", """  check(visibleIncludes(txt, frag.cursoFisio), `${lang}/empleados: no se ve el curso «${frag.cursoFisio}»`);
  /* F3.3: el scouting nacional — rol, característica nueva, nombre y efecto
     de la especialidad de inferiores del ojeador contratado y su curso */
  check(visibleIncludes(txt, frag.ojNac), `${lang}/empleados: no se ve el rol «${frag.ojNac}»`);
  check(visibleIncludes(txt, frag.ojAttr), `${lang}/empleados: no se ve la característica «${frag.ojAttr}»`);
  check(visibleIncludes(txt, frag.ojSpec), `${lang}/empleados: no se ve la especialidad «${frag.ojSpec}»`);
  check(visibleIncludes(txt, frag.ojDesc), `${lang}/empleados: no se ve el efecto «${frag.ojDesc}»`);
  check(visibleIncludes(txt, frag.cursoOj), `${lang}/empleados: no se ve el curso «${frag.cursoOj}»`);
  check(!/\\{(name|role|n|y|course)\\}/.test(txt), `${lang}/empleados: huecos sin rellenar visibles`);""", 'positivos F3.3 empleados')

rep("""   EXTENDIDO F3.2 (2026-12-10): el lote suma las 20 claves del cuerpo médico
   (fisioterapeuta/rehabilitador) y el recorrido contrata al fisio con spec y
   attr deterministas — positivos de rol/attr/especialidad/curso en empleados
   y de la nota y la tarjeta médica en la enfermería (lesionados).""",
    """   EXTENDIDO F3.2 (2026-12-10): el lote suma las 20 claves del cuerpo médico
   (fisioterapeuta/rehabilitador) y el recorrido contrata al fisio con spec y
   attr deterministas — positivos de rol/attr/especialidad/curso en empleados
   y de la nota y la tarjeta médica en la enfermería (lesionados).
   EXTENDIDO F3.3 (2026-12-10): el lote suma las 15 claves del scouting
   nacional (ojeador nacional) y el recorrido contrata al ojeador con spec
   inferiores y attr deterministas — positivos de rol/attr/especialidad/
   curso en empleados, más el homónimo «Primera división::scouting» (no se
   fusiona con el nombre propio de la liga) y la plantilla interpolada de
   la noticia del juvenil que entra en el filial.""", 'cabecera F3.3')

rep("""  /* los 4 puestos sin crear de la hornada muestran siempre su mercado (12
     tarjetas): la cuenta de la vacante del preparador se mide por rol */""",
    """  /* los puestos sin crear de las hornadas muestran siempre su mercado: la
     cuenta de la vacante del preparador se mide por rol */""", 'comentario vacantes')

p.write_text(s, encoding='utf8')
print('smoke-i18n-staff.mjs extendido con F3.3')
