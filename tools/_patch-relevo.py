# -*- coding: utf-8 -*-
# Inserta la entrada de la sesión noche XIII al principio del relevo y
# actualiza la línea de título. Una sola ejecución.
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

path = 'docs/PENDIENTE-PANTALLAS.md'
src = open(path, encoding='utf8').read()

if 'noche XIII' in src.split('\n')[0] or '## Sesion 2026-12-10 (linea i18n, noche XIII)' in src:
    print('la entrada de noche XIII ya existe — no se inserta nada')
    sys.exit(1)

titulo_viejo = src.split('\n')[0]
assert titulo_viejo.startswith('# Relevo:'), titulo_viejo
titulo_nuevo = ('# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10 noche XIII — '
  'FIN DE TEMPORADA cerrado en i18n con harness propio + dos deudas reales reparadas '
  '(homónimo «Final::ronda» y los 38 países de la bolsa europea); la línea i18n de zonas '
  'queda AGOTADA en todo el escritorio; la reescritura paralela sigue SIN COMMITEAR)')

entrada = '''## Sesion 2026-12-10 (linea i18n, noche XIII): FIN DE TEMPORADA cerrado — harness nuevo + DOS deudas reales reparadas, end-to-end

- CONTEXTO al abrir: la reescritura paralela seguía sin commitear (mtimes de
  las 20:48 en tacsim/app/styles; el mtime de i18n.js de las 21:58 era el
  propio inserto de noche XII, no un write nuevo). Arranque con prompt
  automático (usuario no disponible): no se tocó y no se preguntó. Sin
  reportes. Tanda del candidato c: la pantalla de FIN DE TEMPORADA (L.over),
  la única zona del escritorio sin harness i18n.
- INVENTARIO HONESTO PRIMERO, dos probes de una pasada:
  · tools/_probe-finstatic.py — las 34 claves estáticas de la pantalla ya
    tenían TODAS fila en T (deuda estática cero, como en zonas menores).
  · tools/_probe-fin-over.mjs — la pantalla EN VIVO (temporada entera
    acelerada por playNext, 35-40ms) descubrió la deuda que el estático no
    podía ver: el HOMÓNIMO «Final». La fila «Final» de T significa fin del
    PARTIDO («Fine»/«Fin»/«Ende»/«Koniec»/«Конец»/«終了»/«终场» — correcta
    en el reloj y la moviola) pero las rondas de copa se llaman igual en los
    datos, y el cierre pintaba «Eliminati in Fine» / «Éliminés en Fin» /
    «Ausgeschieden im Ende» — «eliminados en el FIN», roto en los 7 idiomas.
- REPARACIÓN 1 (homónimo): la ronda final pasa a ser «Final::ronda» EN LOS
  DATOS (tools/_patch-finalronda-data.py — data.js es la única fuente de
  rondas: packboot nunca redefine competitions, solo muta el nombre de liga;
  y verificado antes de parchear: rounds.name solo se pinta — fxLabel,
  roundLabelOf, copasSide, crónicas con marcador '@' y el propio cierre —,
  nunca se compara ni indexa; fx.label es write-only legacy). Su fila propia
  de T (tools/_insert-i18n-finalronda.py): Finale/Finale/Finale/Finał/Финал/
  決勝/决赛. En español y fallback se sigue mostrando «Final» (visibleKey
  recorta el sufijo). app.js NO se tocó — contaminado por la pizarra — y la
  vía de datos lo hizo innecesario. Verificado en vivo con re-probe:
  «Eliminati in Finale» / «Éliminés en Finale» / «Ausgeschieden im Finale».
- HARNESS NUEVO tools/visual/smoke-i18n-fin.mjs (patrón consolidado):
  inventario curado de 37 claves resuelto en los 7 idiomas + chequeo
  SEMÁNTICO del homónimo («Final::ronda» debe dar la acepción deportiva y
  «Final» debe SEGUIR dando la de fin de partido — el missing no puede ver
  esa regresión porque T[key] || T[visibleKey] la enmascara) + recorrido
  it/fr/de con la temporada entera acelerada: cierre abierto desde el balón
  con fallback=0/overflowX=0, positivos duros de héroe/ficha/secciones/
  acciones/trofeos, ARCO DE COPAS contrastado contra la verdad del motor
  (la ronda real de eliminación de cada copa con su traducción hardcoded —
  dinámico, nunca asume desenlace: en las corridas ejercitó campeón de copa,
  eliminado en la Final y eliminado en 1ª ronda), la clasificación final
  abriéndose desde el cierre (OJO: clasificacion es SCREEN_VIEWS, pantalla
  en #screen con cuerpo .scr__body — medirla en #modal da cero filas) y la
  cabecera en estado L.over (play-meta «Fine stagione»/«Fin de saison»/
  «Saisonende») medida tras cerrar y dejar repintar — renderInfo llega tarde
  al cambio de idioma y medirla al abrir el modal mide el idioma anterior.
- LA BATERÍA DE REGRESIÓN DESCUBRIÓ LA SEGUNDA DEUDA: smoke-i18n-zonas en
  rojo con fallback «Rusia» en previa/moviola — aleatorio según el sorteo de
  copa. CAZA CON TRAMPA DE PILA (tools/_probe-rusia.mjs — monkeypatch de
  missing.add en la página, técnica nueva documentada): la raíz es coachOf
  (app.js:70) — los clubes europeos de la bolsa UEFA no tienen entrenador
  real y la cabecera del partido pinta en su lugar el PAÍS del club con
  t(tm.country). De los 42 países posibles de la tabla COUNTRY_ES de
  packboot.js solo 8 tenían fila (los que ya eran países de liga jugable).
- REPARACIÓN 2 (países): las 38 filas que faltaban con el patrón de filas
  genéricas (tools/_insert-i18n-paises.py — vocabulario de país estándar;
  «Irlanda del Norte»/«Países Bajos»/«Bielorrusia»/«Chequia» incluidas).
  app.js sigue sin tocarse. Y el harness de zonas queda reforzado para
  siempre: su inventario incorpora los 42 países de COUNTRY_ES — la deuda
  era aleatoria en pantalla, pero la resolución directa es determinista.
- VERIFICACIÓN end-to-end, TODO en verde: smoke-i18n-fin.mjs (0 fallos),
  smoke-i18n-zonas.mjs (VERDE con el inventario ampliado a 115 claves),
  smoke-fin-temporada, smoke-copa (0 fallos — ejercita rondas con el nombre
  nuevo), smoke-retro (0 errores), smoke-i18n-competiciones (VERDE),
  npm test 18/18, npm run build, orphan=0. dead sigue en 1 (la clave vieja
  del laboratorio de pizarra, vestigio del bloque paralelo — no tocarla).
- COMMIT QUIRÚRGICO otra vez (tools/_commiti18n-noche13.py): en HEAD entran
  solo mi fila «Final::ronda» y las 38 de países; el bloque paralelo de 17
  sigue en el working tree sin commitear. data.js entra normal (no está
  contaminado). T pasa de 1395 a 1434.
- ESTADO i18n TRAS ESTA TANDA: la línea de zonas queda AGOTADA de verdad —
  todas las pantallas del escritorio Y el fin de temporada tienen harness
  propio con recorrido it/fr/de, orphan=0 y las dos últimas deudas profundas
  reparadas. Lo que queda sin medir son estados aún más raros (la crónica
  minuto a minuto a velocidad real — mismos literales que el rápido — o
  combinaciones exóticas de copas), sin valor de reparación previsible.

## Siguiente (orden de candidatos, tras noche XIII)

  a) PRIORIDAD ABSOLUTA: cualquier reporte del usuario sobre la pizarra
     nueva/simulador/scouting/potencial. Y sigue pendiente la decisión sobre
     la reescritura paralela (commitearla o descartarla) — si el usuario no
     la ha commiteado ya, preguntarle UNA SOLA VEZ cuando esté disponible;
     si arranca con el prompt automático, no tocarla.
  b) NO hacer joyas_fisicas (podada deliberadamente en F3.5). analista_mercado
     BLOQUEADO. ENTRE-TEMPORADAS PROHIBIDO (las 4 preguntas sin responder).
  c) i18n: la línea está AGOTADA en todo el escritorio (zonas + fin de
     temporada con harness, orphan=0). Ya no queda candidata de reparación
     i18n: cualquier deuda futura la descubrirán los harnesses existentes en
     la batería de regresión. Si se insiste en la línea, lo único con algo de
     valor es la crónica minuto a minuto a velocidad real (no resultado
     rápido) en it/fr/de — pero comparte literales con el camino rápido y el
     retorno es ínfimo.
  d) Si el usuario commitea la pizarra: correr la batería de regresión sobre
     HEAD integrado (smoke-tactica, smoke-i18n-tactica, alineacion, retro,
     npm test, build) — los harnesses ya están adaptados desde noche XI — y
     los lotes i18n vuelven a ser commits NORMALES (no quirúrgicos).
  e) Con la línea i18n agotada, el camino principal vuelve a ser FEATURES:
     revisar las pantallas pendientes de este documento (composición interior
     de Clasificación/Resultados, cabeceras, botón Volver) o los ladrillos de
     datos/función que marque el ROADMAP — siempre vertical slice y con
     harness end-to-end propio.


'''

resto = src[src.index('\n') + 1:]
# insertar la entrada nueva delante de la primera «## Sesion» existente
marca = '## Sesion '
i = resto.index(marca)
nuevo = titulo_nuevo + '\n' + resto[:i] + entrada + resto[i:]
open(path, 'w', encoding='utf8', newline='').write(nuevo)
print('relevo actualizado con la entrada de noche XIII')
