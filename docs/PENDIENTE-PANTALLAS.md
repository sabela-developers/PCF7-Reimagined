# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10)

## Sesion 2026-12-10: ALINEACION con las TRES SECCIONES del PCF + intercambio por clic

- La tabla de alineacion tiene las tres secciones del original: ALINEADOS (11,
  separador oro), CONVOCADOS (banquillo de la convocatoria) y NO CONVOCADOS.
- INTERCAMBIO POR CLIC estilo PCF (app.js, helper swapJugadores + tac-player):
  seleccionas un jugador y pulsas otro — titular/convocado/no-convocado se
  intercambian de seccion uno a uno (el numero de convocados no varia, no
  hace falta cupo). Lesionados no pueden entrar en la convocatoria asi.
  El intercambio es universal: tambien funciona en la tabla de la pizarra.
- Aviso de "menos de once convocados sanos" corregido: contaba solo el
  banquillo tras el split de secciones; ahora mira toda la convocatoria.
- Verificado e2e (tools/_probe-swap.mjs): secciones con contadores correctos,
  Hierro<->Cesar Sanchez intercambiados en vivo, 0 errores JS.
- PENDIENTE de pulido que el usuario aun no ha visto/pedido: que al colocar
  por posicion de campo un NO convocado se pueda elegir con quien intercambiar
  (hoy se bloquea con aviso), y revisar si quiere quitar los botones +/-
  ahora que el intercambio existe (se conservan porque cubren el caso de
  convocatoria incompleta: los swaps son 1a1 y no pueden crecer el cupo).

## Historico — relevo anterior: pantallas del manager y TACTICA (actualizado 2026-12-09, noche)

## Commiteado y verificado esta sesion (tanda 3: ALINEACION con CONVOCATORIA DE 18)

- ALINEACION reescrita como PANTALLA propia dentro del stage (nunca modal),
  verificada e2e con `node tools/visual/smoke-alineacion.mjs` (0 errores JS,
  0 fallos), smoke-predefinidas y smoke-tactica en verde, npm test 15/15 y
  build ok:
  - MODELO (league.js): `state.squad18` son los convocados. Deriva por
    defecto del once + los mejores suplentes sanos hasta 18; migracion de
    guardados viejos en load() sin cambiar VERSION (como el bloque avanzado).
    Reglas: tope 18; los lesionados NO se pueden convocar, pero un convocado
    que se lesiona OCUPA sitio hasta que el mister lo saca (hay que rehacer
    la convocatoria a mano, como en la realidad); no se puede sacar a un sano
    si deja menos de 14 sanos; los fichajes y las perlas que suben entran
    solos si hay hueco, si esta llena el mister decide.
  - REGLA DE JUEGO real: solo los convocados pueden entrar en el once.
    setSlot devuelve false fuera de la convocatoria (la UI avisa con toast);
    autoPick se sirve solo de convocados (cae a la plantilla entera solo en
    arranque o crisis de menos de 11 sanos — emergencia documentada);
    repairXI (los relevos pre-partido del segundo — NO hay sustituciones
    durante el partido en el motor, constatado leyendolo: el partido se simula
    de una pieza en simMatch sin cambios en vivo) tira SOLO de convocados con
    la plantilla como salida de emergencia, y ya no puede asignar dos veces
    al mismo relevo en una pasada (bug latente corregido con el set `used`).
    Desconvocar a un titular repara su slot al momento con el mejor convocado
    sano del puesto; si no hay relevo posible la salida se rechaza.
  - UI: tabla con secciones JUGADORES CONVOCADOS / NO CONVOCADOS (separadores
    oro/navy), columnas Nº..DEM como la pizarra + boton circular +/− por
    fila para mover dentro/fuera de la convocatoria; contador n/18 con borde
    oro al completo; panel derecho con minicampo (330px), MEDIA EQUIPO con
    las 6 categorias PCF (Portero/Pase/Regate/Remate/Entradas/Tiro — el
    portero no arrastra sus numeros de campo a las demas) y la media general,
    y el selector de sistemas de minicampos reutilizado (no duplicado).
    Botones CONVOCATORIA AUTOMATICA (18 mejores sanos, minimo 2 porteros,
    repara solo los slots invalidos) y ALINEACION AUTOMATICA.
  - EDITOR UNICO: la modal vieja de alineacion (campo + banquillo) se borro —
    esta pantalla ES el editor del once. La pizarra de tacticas conserva su
    colocacion porque comparte el mismo estado y las mismas acciones (no es
    otro editor, es la misma operacion sobre el mismo xi) y hereda la regla:
    clic en un no convocado avisa y no coloca.
  - RETORNO A LA PREVIA: «Revisar alineacion» en la previa del partido abre
    la pantalla y al cerrarla se vuelve al modal del partido tal y como estaba
    (screenReturn en open()/closeScreen(); generico para cualquier pantalla
    abierta desde un modal).
  - Titulos honestos en las tablas: RE es RESISTENCIA y AG es REGATE segun el
    modelo de datos (generate_attributes.py); antes ponian Remate/Agilidad.
    Corregido en tactica y tiradores tambien.
  - Capturas: artifacts/visual/alineacion-general.png, alineacion-tope.png,
    alineacion-tras-partido.png.

## Evaluacion PARAM/CALIF/DORSALES (decision documentada, no feature)

- PARAMETROS: en el PCF7 era el conmutador de que parametros mostraba la
  tabla. DESCARTADO por redundante: nuestra tabla ya muestra EN/VE/RE/AG/CA/
  ME/EF/MO/ROL/DEM de una pieza y las medias por categoria estan en el panel.
- MEDIA EQUIPO: ENTRA — ya implementado en el panel derecho de esta tanda
  (6 categorias + media general del once).
- CALIFICACION: las notas de prensa por jugador tras el partido. DESCARTADO
  de momento: exige rendimiento por jugador en la simulacion, que no existe —
  es exactamente la misma dependencia que la pantalla de ESTADISTICAS
  (contadores por partido). Entrara con esa linea si acaso.
- DORSALES: edicion de numeros de camiseta. DESCARTADO: cosmetico, y los
  dorsales ya se asignan sin colisiones al fichar/subir perlas.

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
1. ~~ALINEACION propiamente~~ — HECHO (tanda 3, ver arriba). Unico resto
   menor anotado: el minicampo no pinta las flechas de avanzadas (se editan
   en la pizarra; meterlas aqui seria duplicar la pizarra — si al usuario lo
   echa en falta se valoran en solo lectura).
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

## LO QUE FALTA (proximas sesiones, en orden orientativo del usuario)

1. ~~PREDEFINIDAS VISUALES~~ — HECHO (tanda 2).
2. ~~PARAM/CALIF/DORSALES del panel derecho original~~ — EVALUADO (ver
   seccion propia: MEDIA EQUIPO entro, el resto descartado con criterio).
3. ~~ALINEACION con convocatoria de 18~~ — HECHO (tanda 3).
4. ENTRENAMIENTO (siguiente pantalla, spec en la seccion de capturas).
5. LESIONADOS, luego ESTADISTICAS, luego SEGUROS (en ese orden, una por
   sesion, cada una jugable; ESTADISTICAS arrastra la dependencia de
   contadores por partido que tambien alimentaria CALIFICACION).
6. Refinamientos de AVANZADAS si al usuario le chirrria al probarlas:
   portero editable en repliegue, mas zonas de balon (el original llegaba a
   una matriz mucho mas fina) y i18n de las nuevas cadenas (hoy caen al
   fallback español en otros idiomas — lo mismo valen las de alineacion).
7. Afinar tabla de la pizarra si al usuario le chirrria algo (probar primero).
8. i18n del museo sigue pendiente (~20 frases x 8 idiomas, mecanico).

## Reglas operativas vigentes

- Servidor: http://127.0.0.1:5194/ — si algo "esta igual", Ctrl+Shift+R.
- git status antes de commitear: harvest_shard*.log fuera.
- Es un JUEGO: transiciones limpias unicas, nada de dobles clics, flechas solo
  en el museo.
- Al terminar cada sesion: actualizar ESTE documento.
