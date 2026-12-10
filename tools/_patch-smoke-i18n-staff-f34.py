# -*- coding: utf-8 -*-
# Actualización de smoke-i18n-staff.mjs tras F3.4: el lote suma las 13 claves
# del scouting internacional (11 nuevas + Europa/África reutilizadas con la
# misma acepción geográfica), el recorrido contrata al ojeador internacional
# con spec europa y attr deterministas y los positivos FRAG crecen.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

path = 'tools/visual/smoke-i18n-staff.mjs'
src = open(path, encoding='utf-8').read()
orig = src

# 1) cabecera
old = """   Reglas finas verificadas:"""
new = """   EXTENDIDO F3.4 (2026-12-10): el lote suma las 13 claves del scouting
   internacional (11 nuevas + «Europa»/«África» reutilizadas por misma
   acepción geográfica exacta — el territorio ES el continente) y el
   recorrido contrata al ojeador internacional con spec europa — positivos
   de rol/attr/especialidad/descripción/curso en la pantalla de empleados.
   Reglas finas verificadas:"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

# 2) LOTE
old = """  // noticia del juvenil ojeado que entra en el filial
  '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.',
];"""
new = """  // noticia del juvenil ojeado que entra en el filial
  '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.',
  // ----- Empleados F3.4: scouting internacional -----
  // rol
  'Ojeador internacional',
  // características («Investigación»/«Evaluación» ya inventariadas arriba)
  'Conocimiento internacional', 'Oportunidades',
  // especialidades (nombres): «Europa» y «África» reutilizan las filas
  // geográficas por misma acepción exacta — el territorio ES el continente
  'Europa', 'África', 'Sudamérica', 'Asia y otros',
  // especialidades (descripción del efecto medible)
  'Descubre el talento de las ligas europeas y afina sus informes de esos mercados.',
  'Descubre el talento de las ligas sudamericanas y afina sus informes de esos mercados.',
  'Descubre el talento de las ligas africanas y afina sus informes de esos mercados.',
  'Descubre el talento de Asia y otros mercados lejanos y afina sus informes.',
  // cursos de la hornada
  'Scouting internacional', 'Redes internacionales',
];"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

# 3) contratación determinista en el setup
old = """await page.evaluate(() => {
  PCF.league.hireStaff('oj_nacional', 0);
  const emp = PCF.league.state.staff2.oj_nacional;
  if (emp) {
    emp.spec = 'inferiores';
    emp.attrs.deteccion.v = 99;
  }
});"""
new = """await page.evaluate(() => {
  PCF.league.hireStaff('oj_nacional', 0);
  const emp = PCF.league.state.staff2.oj_nacional;
  if (emp) {
    emp.spec = 'inferiores';
    emp.attrs.deteccion.v = 99;
  }
});

/* F3.4: el ojeador internacional contratado con especialidad europa y attr
   deterministas — su ficha ejercita los positivos del scouting internacional
   (rol, característica nueva, nombre de la especialidad de región reutilizando
   la fila geográfica, descripción del efecto y sus cursos nuevos). */
await page.evaluate(() => {
  PCF.league.hireStaff('oj_internacional', 0);
  const emp = PCF.league.state.staff2.oj_internacional;
  if (emp) {
    emp.spec = 'europa';
    emp.attrs.conocimiento_int.v = 99;
  }
});"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

# 4) FRAG por idioma
old = """    ojNac: 'Osservatore nazionale', ojAttr: 'Conoscenza', ojSpec: 'Categorie inferiori',
    ojDesc: 'giovanili altrui', cursoOj: 'Scouting nazionale',
  },"""
new = """    ojNac: 'Osservatore nazionale', ojAttr: 'Conoscenza', ojSpec: 'Categorie inferiori',
    ojDesc: 'giovanili altrui', cursoOj: 'Scouting nazionale',
    ojInt: 'Osservatore internazionale', ojIntAttr: 'Conoscenza internazionale', ojIntSpec: 'Europa',
    ojIntDesc: 'campionati europei', cursoOjInt: 'Scouting internazionale',
  },"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

old = """    ojNac: 'Recruteur national', ojAttr: 'Connaissance', ojSpec: 'Catégories inférieures',
    ojDesc: 'centres de formation adverses', cursoOj: 'Scouting national',
  },"""
new = """    ojNac: 'Recruteur national', ojAttr: 'Connaissance', ojSpec: 'Catégories inférieures',
    ojDesc: 'centres de formation adverses', cursoOj: 'Scouting national',
    ojInt: 'Recruteur international', ojIntAttr: 'Connaissance internationale', ojIntSpec: 'Europe',
    ojIntDesc: 'championnats européens', cursoOjInt: 'Scouting international',
  },"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

old = """    ojNac: 'Nationalscout', ojAttr: 'Kenntnis', ojSpec: 'Untere Ligen',
    ojDesc: 'fremden Akademien', cursoOj: 'Nationales Scouting',
  },"""
new = """    ojNac: 'Nationalscout', ojAttr: 'Kenntnis', ojSpec: 'Untere Ligen',
    ojDesc: 'fremden Akademien', cursoOj: 'Nationales Scouting',
    ojInt: 'Internationaler Scout', ojIntAttr: 'Internationale Kenntnis', ojIntSpec: 'Europa',
    ojIntDesc: 'europäischen Ligen', cursoOjInt: 'Internationales Scouting',
  },"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

# 5) positivos en la pantalla de empleados
old = """  check(visibleIncludes(txt, frag.cursoOj), `${lang}/empleados: no se ve el curso «${frag.cursoOj}»`);
  check(!/\\{(name|role|n|y|course)\\}/.test(txt), `${lang}/empleados: huecos sin rellenar visibles`);"""
new = """  check(visibleIncludes(txt, frag.cursoOj), `${lang}/empleados: no se ve el curso «${frag.cursoOj}»`);
  /* F3.4: el scouting internacional — rol, característica nueva, nombre de
     la especialidad de región (fila geográfica reutilizada), efecto y curso */
  check(visibleIncludes(txt, frag.ojInt), `${lang}/empleados: no se ve el rol «${frag.ojInt}»`);
  check(visibleIncludes(txt, frag.ojIntAttr), `${lang}/empleados: no se ve la característica «${frag.ojIntAttr}»`);
  check(visibleIncludes(txt, frag.ojIntSpec), `${lang}/empleados: no se ve la especialidad «${frag.ojIntSpec}»`);
  check(visibleIncludes(txt, frag.ojIntDesc), `${lang}/empleados: no se ve el efecto «${frag.ojIntDesc}»`);
  check(visibleIncludes(txt, frag.cursoOjInt), `${lang}/empleados: no se ve el curso «${frag.cursoOjInt}»`);
  check(!/\\{(name|role|n|y|course)\\}/.test(txt), `${lang}/empleados: huecos sin rellenar visibles`);"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

if src != orig:
    open(path, 'w', encoding='utf-8').write(src)
    print('smoke-i18n-staff.mjs actualizado a F3.4')
else:
    print('SIN CAMBIOS — revisar anclas')
    sys.exit(1)
