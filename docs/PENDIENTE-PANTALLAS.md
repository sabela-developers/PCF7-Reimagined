# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-09, tarde)

## Commiteado y verificado esta sesion (tanda 2: PREDEFINIDAS VISUALES)

- SELECTOR DE SISTEMAS con minicampos clicables estilo PCF7, verificado e2e
  con `node tools/visual/smoke-predefinidas.mjs` (0 errores JS, 0 fallos),
  smoke-tactica en verde, npm test 15/15 y build ok:
  - `formationButtons()` ya no pinta la seg de texto: genera `.fgrid` con una
    tarjeta `.fmini` por sistema de `D.formations`. OJO: el registro real
    tiene **11 sistemas, no 10** (el fork amplio el motor original, que solo
    traia 5; la spec hablaba de 10 por el recuerdo del PCF7). Se pintan TODOS
    los del registro — quitar uno era perder gameplay — y la rejilla compone
    6+5 en dos filas en ambos contextos (alineacion ~490 px y pizarra 400 px,
    tarjetas de 72 y 57 px respectivamente).
  - Cada minicampo es SVG inline (`G.miniPitch` en graphics.js, viewBox 68x80
    como el campo grande): lineas simples, 11 puntos por coordenada x/y real
    y el portero diferenciado en oro. Sin imagenes externas.
  - Tarjeta = boton accesible (aria-pressed, nombre visible + title); la
    activa se resalta en oro (borde + halo + nombre). Mismo camino de siempre:
    `data-action="formation"` -> `L.setFormation`, selSlot reseteado, sin
    estado duplicado.
  - Convivencia con AVANZADAS verificada: la flecha de ataque del slot 7
    sobrevive al cambio 4-3-3 -> 5-3-2 y se reinterpreta contra el dibujo
    nuevo; ningun slot/flecha queda fuera del campo (advTargetOf clampea a
    [4,96]/[5,95] y advSelectedInfo corrige advSlot fuera de rango — no hizo
    falta corregir nada: los 11 sistemas tienen exactamente 11 slots).
  - Persistencia tras recarga verificada (el 5-3-2 sobrevive).
  - Capturas: artifacts/visual/predefinidas-pizarra-antes/despues.png,
    predefinidas-avanzadas-5-3-2.png, predefinidas-alineacion.png.

## Commiteado y verificado esta sesion (tanda 1)

- TACTICA AVANZADA completa, jugable y conectada a la simulacion (hash en
  `git log`; harness `tools/visual/smoke-tactica.mjs` en verde, npm test y
  build tambien):
  - Seis pestañas en la pizarra: GENERAL, ATAQUE, DEFENSA, SEGUIMIENTO DEL
    BALON, SEGUIMIENTO POR POSICION y SIMULACION DE JUGADA. La vista normal
    de la pizarra conserva Pizarra/Tiradores; la avanzada es una tercera
    solapa.
  - GENERAL: tres niveles PCF (linea de presion, amplitud, compactacion,
    -2..+2) con etiqueta explicativa instantanea.
  - ATAQUE/DEFENSA: clic en slot + clic en el campo dibuja la flecha verde
    de esa fase. El portero queda anclado a proposito (su repliegue lo
    gobierna la linea general). Los vectores se guardan por SLOT del sistema
    en `tactics.advanced.runs`; al cambiar de sistema la intencion sigue al
    homologo de linea. La pestaña GENERAL muestra ademas la silueta base
    deformada por amplitud/altura/compactacion.
  - Pautas del segundo: botones reales de plan equilibrado, salida agresiva
    y contencion (inspirados en asistente, sin perder lo manual). Sirven como
    punto de partida editable; luego cada flecha se corrige jugador a jugador.
  - SEGUIMIENTO DEL BALON: balon de prueba movible directamente sobre el
    campo; al elegir la zona donde esta se pintan los movimientos coordinados
    del bloque y cada linea (POR excluida) tiene intensidad 0..3. El valor 1
    es neutro en el informe: 0 mantiene zona y 3 persigue con desgaste real.
  - SEGUIMIENTO POR POSICION: asignacion de marcaje zonal/apoyo/individual
    por slot/jugador, con color en la camiseta y leyenda; el individual tapona
    mas pero desgasta y descoloca el ataque.
  - SIMULACION DE JUGADA: animacion canonica base → ataque → recomposicion
    → repliegue con los vectores aplicados. Sirve de comprobacion visual, no
    de motor separado.
  - Informe lateral con numeros de verdad: multiplicadores de ataque/encaje,
    desgaste, cohesion, incursiones, repliegue, presion, marcaje y caos. El
    texto dice la lectura (p.ej. «presion agotadora pero eficaz»).
  - Motor: `league.js` exporta `tacticalReport` y `simMatch` aplica atkMul /
    concedeMul a los goles esperados (los coeficientes son neutros cuando la
    tactica no esta configurada). `afterMatch` suma fatiga y riesgo de lesion
    segun el desgaste, asi que presionar mucho tambien cuesta piernas.
  - Verificado end-to-end en La Liga 2000/01 Real Madrid: vector manual,
    pautas, amplitud, seguimiento del balon, marcaje, animacion, partido
    jugado con efectos y persistencia tras recarga. 0 errores JS.

## Trabajo anterior sigue vigente

- Pantallas Clasificacion/Resultados compuestas para el formato grande
  (cabecera placa navy/oro, dos columnas, Volver ovalado).
- TACTICA base funcional: tabla con atributos reales, tiradores y tandas de
  penaltis reales. Detalle completo en commits previos.

## CONTENEDOR DE PAGINA — RESUELTO (2026-12-08)

El .app envuelve topbar+desk+footer dentro del stage; las pantallas viven en
ese mismo rectangulo. La capa #screen era hija del body y se posicionaba
contra la ventana — ese era el bug de los anchos. NUEVAS PANTALLAS: montar
dentro de .app como hijas absolutas inset 0, nunca fuera del stage.

## PANTALLAS DE PLANTILLA/ALINEACION pendientes (capturas del usuario)

El usuario paso 5 capturas del PCF7 que hay que montar (todas pantallas
propias en el contenedor, lenguaje del manager):
1. ALINEACION propiamente: tabla con EN..MO+ROL+DEM, secciones JUGADORES
   CONVOCADOS y NO CONVOCADOS (convocatoria de 18 para el partido — concepto
   nuevo), panel derecho PARAMETROS/CALIFICACION/MEDIA EQUIPO, categorias
   PORTERO/PASE/REGATE/REMATE/ENTRADAS/TIRO, ENTRENAMIENTO/LESIONADOS/
   ESTADISTICAS/VOLVER y minicampo con flechas.
2. ENTRENAMIENTO: tabla por lineas (POR/DEF/MED/DEL) con estrellas EF y ME,
   asignacion de entrenamiento por atributo (GENERAL/VELOCIDAD/RESISTENCIA/
   AGRESIVIDAD/CALIDAD/E.FORMA/PORTERO/PASE/REGATE/REMATE/ENTRADAS/TIRO),
   entrenadores actuales por categoria con nivel, tope TOTAL 30 jugadores
   entrenables, boton AUTO. Sistema nuevo de progresion semanal.
3. LESIONADOS: tabla por lineas con tipo de lesion, semanas, precio del
   fisio, seguro y coste; fisioterapeuta con estrellas; boton SEGUROS.
   (hoy la lesion es solo un flag — hay que darle tipo/duracion/coste).
4. ESTADISTICAS: tabla PJ/MJ/posesion/JP/goles/tiros/pases/entradas/paradas/
   tarjetas/expulsiones por jugador con TOTAL EQUIPO — requiere contadores
   por partido en el motor (hoy no existen).
5. SEGUROS: tabla por lineas con atributos, edad, sueldo mensual, seguro y
   coste; SUELDO MENSUAL/COSTE MENSUAL al pie; PARAM/CALIF. Economia de
   salarios por jugador (hoy solo hay baseWages global).

## LO QUE FALTA de la tactica (proxima sesion, en orden)

1. ~~PREDEFINIDAS VISUALES~~ — HECHO (tanda 2, ver arriba).
2. PARAM/CALIF/DORSALES del panel derecho original — secundario, evaluar.
3. Refinamientos de AVANZADAS si al usuario le chirrria al probarlas:
   portero editable en repliegue, mas zonas de balon (el original llegaba a
   una matriz mucho mas fina) y i18n de las nuevas cadenas (hoy caen al
   fallback español en otros idiomas).
4. Afinar tabla de la pizarra si al usuario le chirrria algo (probar primero).
5. i18n del museo sigue pendiente (~20 frases x 8 idiomas, mecanico).

## Reglas operativas vigentes

- Servidor: http://127.0.0.1:5194/ — si algo "esta igual", Ctrl+Shift+R.
- git status antes de commitear: harvest_shard*.log fuera.
- Es un JUEGO: transiciones limpias unicas, nada de dobles clics, flechas solo
  en el museo.
- Al terminar cada sesion: actualizar ESTE documento.
