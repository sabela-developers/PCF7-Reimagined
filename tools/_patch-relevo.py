# -*- coding: utf-8 -*-
# Inserta la entrada de la sesión noche XII al principio del relevo y
# actualiza la línea de título. Una sola ejecución.
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

path = 'docs/PENDIENTE-PANTALLAS.md'
src = open(path, encoding='utf8').read()

if 'noche XII' in src.split('\n')[0] or '## Sesion 2026-12-10 (linea i18n, noche XII)' in src:
    print('la entrada de noche XII ya existe — no se inserta nada')
    sys.exit(1)

titulo_viejo = src.split('\n')[0]
assert titulo_viejo.startswith('# Relevo:'), titulo_viejo
titulo_nuevo = ('# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10 noche XII — '
  'zonas menores del desk cerradas en i18n con harness propio + deuda real de crónicas reparada; '
  'la reescritura paralela sigue SIN COMMITEAR en el working tree)')

entrada = '''## Sesion 2026-12-10 (linea i18n, noche XII): ZONAS MENORES del desk cerradas — harness nuevo + deuda real de crónicas reparada, end-to-end

- CONTEXTO al abrir: sin cambios en la reescritura paralela (mtimes de las
  20:48, sin writes nuevos; sigue sin commitear y no se tocó). Sin reportes
  del usuario. Los candidatos b (podado) y d (bloqueado/prohibido) no eran
  viables: tanda del candidato c, mini-lotes i18n de zonas menores.
- INVENTARIO HONESTO PRIMERO (regla del relevo), dos probes de una pasada:
  tools/_probe-zonas-menores.mjs (primer render) y tools/_probe-zonas-profundo.mjs
  (3 jornadas reales por playNext, interacciones incluidas) midieron deuda
  CERO en calendario/decisiones/estadio/rival/noticias. tools/_orphan-i18n.mjs
  también daba cero huérfanas estáticas. Conclusión: no había mini-lote que
  reparar en primer render — la pieza era el HARNESS de cierre de las últimas
  zonas del desk sin verificación i18n permanente.
- TANDA construida: tools/visual/smoke-i18n-zonas.mjs NUEVO — calendario
  (con resultados V/E/D reales y «Por sortear», click en partido incluido),
  decisiones (cambio de prima real con repintado de la nota interpolada y
  slider de precio), estadio (botones de obras traducidos), rival (verdict
  del ojeador contra las 3 traducciones), diario con crónicas reales
  (categoría Crónica visible, fechas interpoladas, huecos rellenados) y el
  PARTIDO EN VIVO completo por interfaz en cada idioma (previa → resultado
  rápido → final con reloj/cronología/moviola real). Patrón de los hermanos:
  inventario curado (69 claves) resuelto en los 7 idiomas + recorrido it/fr/de
  con fallback=0, overflowX=0 y positivos duros extraídos de T.
- HITO DEL HARNESS: su PRIMER recorrido vivo descubrió deuda REAL que los
  probes no veían porque exige estados aún más profundos:
  · una roja en el partido jugado en italiano — «¡Tarjeta roja para {p}!»
    caía a fallback, y con ella su hermana «Segunda amarilla para {p}:
    ¡expulsado!». Inventario completo de crónicas antes de insertar
    (tools/_probe-cronicas.py): eran las ÚNICAS 2 de las 24 claves key: de
    league.js sin fila. Por eso el extractor estático no las veía: el valor
    de key: es un TERNARIO (segunda ? ... : ...) y la extracción de
    key:'...' solo cubre el literal directo — ceguera documentada nueva del
    orphan, anotada para su cabecera cuando alguien la revise.
  · la categoría «Champions» en el diario alemán — la crónica de copa usa
    el short de la competición como categoría (league.js:1915) y se pinta
    con t(n.cat); Copa del Rey/UEFA/Copa de la UEFA/Europa League/Copa ya
    tenían filas genéricas y solo «Champions» faltaba. Se insertó como fila
    genérica de competición siguiendo el patrón consolidado (short
    internacional en it/fr/de como «UEFA»; forma nativa en pl/ru/ja/zh como
    «Liga Europy»/«ヨーロッパリーグ»: Liga Mistrzów / Лига чемпионов /
    チャンピオンズリーグ / 欧冠). OJO: no se rediseñó la categoría hacia el
    marcador '@@' porque exigía tocar app.js — contaminado por la
    reescritura paralela — y la práctica consolidada del proyecto es que
    los shorts de copa son filas genéricas que flexionan en el diario.
- REPARACIÓN: tools/_insert-i18n-cronicas.py — 3 filas con las convenciones
  copiadas de las vecinas («Tarjeta amarilla», «¡Gol de {p}!», «Penaltis…»):
  espacio francés antes de » !/:«, «Platzverweis»/«удаление» como término
  nativo de expulsión, «两黄变一红» (la expresión china estándar de la
  segunda amarilla). Anclas comprometidas en HEAD (fuera del bloque
  paralelo). T pasa de 1392 a 1395.
- VERIFICACIÓN end-to-end, TODO en verde: smoke-i18n-zonas.mjs (0 fallos/0
  errores tras la reparación — la primera corrida había fallado exactamente
  en las 2 deuda, lo que valida el harness), inventario 69 claves × 7
  idiomas, smoke-retro (0 errores), smoke-copa (0 fallos — y ejercita de
  paso las crónicas de Champions del Madrid 2000/01), npm test 18/18,
  npm run build, orphan=0. dead sigue en 1: la clave vieja del laboratorio
  de pizarra, vestigio de la reescritura paralela — NO es nuestra, revive
  si el usuario descarta la pizarra y se limpia si la commitea.
- COMMIT QUIRÚRGICO otra vez (tools/_commiti18n-cronicas.py, patrón
  hash-object/update-index de noche X/XI): en HEAD entran solo las 3 filas
  nuevas; el bloque paralelo de 17 sigue en el working tree sin commitear.
- ESTADO i18n TRAS ESTA TANDA: TODAS las zonas del escritorio tienen harness
  propio (prepartida, alineación, familia de plantilla, competiciones,
  economía/mercado, staff/opciones, táctica, base de datos/museo y ahora las
  zonas menores + partido en vivo). Lo que queda sin harness i18n son estados
  profundos especiales: la pantalla de FIN DE TEMPORADA (L.over — héroe de
  campeón, tu temporada, copas, trofeosLiga) nunca se ha medido en it/fr/de,
  y la crónica minuto a minuto con velocidad real (no resultado rápido) solo
  difiere en el ritmo, no en los literales.

## Siguiente (orden de candidatos, tras noche XII)

  a) PRIORIDAD ABSOLUTA: cualquier reporte del usuario sobre la pizarra
     nueva/simulador/scouting/potencial. Y sigue pendiente la decisión sobre
     la reescritura paralela (commitearla o descartarla) — si el usuario no
     la ha commiteado ya, preguntarle UNA SOLA VEZ cuando esté disponible;
     si arranca con el prompt automático, no tocarla.
  b) NO hacer joyas_fisicas (podada deliberadamente en F3.5). analista_mercado
     BLOQUEADO. ENTRE-TEMPORADAS PROHIBIDO (las 4 preguntas sin responder).
  c) i18n: la línea de zonas está AGOTADA como reparación — todo el desk tiene
     harness y orphan=0. Lo único que queda es la pantalla de FIN DE TEMPORADA
     (sembrar L.over o jugar la temporada entera acelerada, medir héroe/ficha/
     copas/trofeos en it/fr/de) — candidata pequeña si no hay nada mejor.
     OJO: cualquier insert nuevo en i18n.js sigue exigiendo commit quirúrgico
     mientras el bloque paralelo no se commitee.
  d) Si el usuario commitea la pizarra: correr la batería de regresión sobre
     HEAD integrado (smoke-tactica, smoke-i18n-tactica, alineacion, retro,
     npm test, build) — los harnesses ya están adaptados desde noche XI.

'''

out = src.replace(titulo_viejo + '\n', titulo_nuevo + '\n\n' + entrada, 1)
if out == src:
    print('el reemplazo no hizo nada')
    sys.exit(1)
open(path, 'w', encoding='utf8', newline='\n').write(out)
print('relevo actualizado con la entrada de noche XII')
