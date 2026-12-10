# -*- coding: utf-8 -*-
# F3.5 — smoke-i18n-staff.mjs: amplía el LOTE con las 11 filas nuevas, la
# plantilla de la lectura, la contratación determinista del juvenil y los
# positivos visibles en it/fr/de.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

src = io.open('tools/visual/smoke-i18n-staff.mjs', encoding='utf8').read()
fallos = []

def rep(viejo, nuevo, etiqueta):
    global src
    if viejo not in src:
        fallos.append('no se encuentra: ' + etiqueta)
        return
    src = src.replace(viejo, nuevo, 1)

# 1) LOTE: tras el bloque de F3.4
rep("""  // cursos de la hornada
  'Scouting internacional', 'Redes internacionales',
];""",
    """  // cursos de la hornada
  'Scouting internacional', 'Redes internacionales',
  // ----- Empleados F3.5: scouting juvenil -----
  // rol
  'Ojeador juvenil',
  // características («Detección»/«Evaluación de potencial» ya inventariadas)
  'Habilidades', 'Proyección',
  // especialidades (nombres)
  'Detección precoz', 'Potencial', 'Proyección técnica',
  // especialidades (descripción del efecto medible)
  'Descubre jóvenes y perlas de cantera antes que nadie, por orden de techo real.',
  'Estima con precisión el techo de las perlas del filial.',
  'Estima con precisión el techo de los jóvenes del mercado nacional.',
  // curso de la hornada
  'Scouting juvenil',
  // la lectura de potencial visible (mercado y filial, misma acepción)
  'Potencial {n}',
];""",
    'LOTE')

# 2) PLANTILLAS: la lectura interpolada de verdad
rep("""  '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.': { name: 'X', u: 'Y', club: 'Z', n: 1.5 },
};""",
    """  '{name} ficha para la cantera del {u} procedente del {club} por {n} millones.': { name: 'X', u: 'Y', club: 'Z', n: 1.5 },
  'Potencial {n}': { n: '≈82' },
};""",
    'PLANTILLAS')

# 3) contratación determinista del juvenil tras el bloque de F3.4
rep("""await page.evaluate(() => {
  PCF.league.hireStaff('oj_internacional', 0);
  const emp = PCF.league.state.staff2.oj_internacional;
  if (emp) {
    emp.spec = 'europa';
    emp.attrs.conocimiento_int.v = 99;
  }
});""",
    """await page.evaluate(() => {
  PCF.league.hireStaff('oj_internacional', 0);
  const emp = PCF.league.state.staff2.oj_internacional;
  if (emp) {
    emp.spec = 'europa';
    emp.attrs.conocimiento_int.v = 99;
  }
});

/* F3.5: el ojeador juvenil contratado con especialidad tecnica y attr
   deterministas — su ficha ejercita los positivos del scouting juvenil
   (rol, característica nueva, nombre y descripción de la especialidad de
   proyección de mercado y su curso nuevo en la ficha). */
await page.evaluate(() => {
  PCF.league.hireStaff('oj_juvenil', 0);
  const emp = PCF.league.state.staff2.oj_juvenil;
  if (emp) {
    emp.spec = 'tecnica';
    emp.attrs.proyeccion.v = 99;
  }
});""",
    'contratación')

# 4) FRAG it
rep("""    ojInt: 'Osservatore internazionale', ojIntAttr: 'Conoscenza internazionale', ojIntSpec: 'Europa',
    ojIntDesc: 'campionati europei', cursoOjInt: 'Scouting internazionale',
  },""",
    """    ojInt: 'Osservatore internazionale', ojIntAttr: 'Conoscenza internazionale', ojIntSpec: 'Europa',
    ojIntDesc: 'campionati europei', cursoOjInt: 'Scouting internazionale',
    ojJuv: 'Osservatore giovanile', ojJuvAttr: 'Proiezione', ojJuvSpec: 'Proiezione tecnica',
    ojJuvDesc: 'mercato nazionale', cursoOjJuv: 'Scouting giovanile',
  },""",
    'FRAG it')

# 5) FRAG fr
rep("""    ojInt: 'Recruteur international', ojIntAttr: 'Connaissance internationale', ojIntSpec: 'Europe',
    ojIntDesc: 'championnats européens', cursoOjInt: 'Scouting international',
  },""",
    """    ojInt: 'Recruteur international', ojIntAttr: 'Connaissance internationale', ojIntSpec: 'Europe',
    ojIntDesc: 'championnats européens', cursoOjInt: 'Scouting international',
    ojJuv: 'Recruteur junior', ojJuvAttr: 'Projection', ojJuvSpec: 'Projection technique',
    ojJuvDesc: 'marché national', cursoOjJuv: 'Scouting junior',
  },""",
    'FRAG fr')

# 6) FRAG de
rep("""    ojInt: 'Internationaler Scout', ojIntAttr: 'Internationale Kenntnis', ojIntSpec: 'Europa',
    ojIntDesc: 'europäischen Ligen', cursoOjInt: 'Internationales Scouting',
  },""",
    """    ojInt: 'Internationaler Scout', ojIntAttr: 'Internationale Kenntnis', ojIntSpec: 'Europa',
    ojIntDesc: 'europäischen Ligen', cursoOjInt: 'Internationales Scouting',
    ojJuv: 'Jugendscout', ojJuvAttr: 'Projektion', ojJuvSpec: 'Technische Projektion',
    ojJuvDesc: 'nationalen Markt', cursoOjJuv: 'Jugend-Scouting',
  },""",
    'FRAG de')

# 7) positivos visibles tras los de F3.4
rep("""  check(visibleIncludes(txt, frag.cursoOjInt), `${lang}/empleados: no se ve el curso «${frag.cursoOjInt}»`);
  check(!/\\{(name|role|n|y|course)\\}/.test(txt), `${lang}/empleados: huecos sin rellenar visibles`);""",
    """  check(visibleIncludes(txt, frag.cursoOjInt), `${lang}/empleados: no se ve el curso «${frag.cursoOjInt}»`);
  /* F3.5: el scouting juvenil — rol, característica nueva, nombre y efecto
     de la especialidad de proyección de mercado y su curso nuevo */
  check(visibleIncludes(txt, frag.ojJuv), `${lang}/empleados: no se ve el rol «${frag.ojJuv}»`);
  check(visibleIncludes(txt, frag.ojJuvAttr), `${lang}/empleados: no se ve la característica «${frag.ojJuvAttr}»`);
  check(visibleIncludes(txt, frag.ojJuvSpec), `${lang}/empleados: no se ve la especialidad «${frag.ojJuvSpec}»`);
  check(visibleIncludes(txt, frag.ojJuvDesc), `${lang}/empleados: no se ve el efecto «${frag.ojJuvDesc}»`);
  check(visibleIncludes(txt, frag.cursoOjJuv), `${lang}/empleados: no se ve el curso «${frag.cursoOjJuv}»`);
  check(!/\\{(name|role|n|y|course)\\}/.test(txt), `${lang}/empleados: huecos sin rellenar visibles`);""",
    'positivos')

if fallos:
    print('\n'.join(fallos)); sys.exit(1)
io.open('tools/visual/smoke-i18n-staff.mjs', 'w', encoding='utf8', newline='').write(src)
print('smoke-i18n-staff.mjs: LOTE + FRAG + positivos F3.5')
