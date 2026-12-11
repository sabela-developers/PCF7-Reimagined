# TÁCTICA — PARIDAD CON LA PIZARRA ORIGINAL (cola del usuario, 2026-12-11 mediodía)

Documento de diseño de la línea de táctica. Referencia viva:
`C:\Users\jquin\Downloads\pizarra_t_ctica_simulador_2d.html` (~99 KB,
autocontenida). Regla del proyecto: fidelidad de espíritu, no de detalle —
el criterio es el aspecto y el nivel de espectáculo del original, nunca un
diff literal.

## 1. INVENTARIO HONESTO (medido leyendo el original entero y tacsim.js entero, y mirándolos vivos en Edge)

### Lo que YA está portado (tacsim.js, 1173 líneas)

- Campo horizontal con franjas de césped, viñeta, redes con destello de gol
  y banquillos — mismo lenguaje visual que el original.
- Chapas 3D con los kits reales (rayas/mitad/banda, tinta por luminancia),
  sombra proyectada, dorsal, nombre y barra de energía.
- Pizarra interactiva: arrastre de chapas por fase, flechas tirando desde
  la chapa (desmarque recto, diagonal curva, repliegue, marcaje discontinuo
  rojo hasta rival fantasma), línea de presión arrastrable en fase sin
  balón.
- Simulación RAF que ejecuta lo dibujado: las flechas mandan en el
  movimiento, el marcaje pega al rival, la presión gobierna robo y
  desgaste. Reloj vivo, ×1/×2/×4, pausa, reinicio, posesión y tiros.
- Estela del balón SIMPLE (existe desde el primer port: radio constante
  pequeño, alpha tenue — apenas se nota al tamaño actual).
- Lo dibujado persiste en `tactics.advanced` (simpos/simarrows/runs/
  marking) y cruza las temporadas desde el slice 6 de entre-temporadas.
- **Para la letra c) cuando llegue**: los multiplicadores YA existen —
  `tacticalReport()` produce atkMul (0.86-1.15) y concedeMul (0.84-1.18)
  que entran en el Poisson de los partidos reales del usuario
  (league.js:1710-1713) y `wear` entra en la pérdida de forma tras el
  partido (league.js:1937-1945). Las flechas ya pesan en el partido;
  la letra c) es hacerlo VISIBLE y amplificarlo con honestidad.

### Lo que falta para la paridad visual — letra a)

1. **El lienzo no es protagonista**. En el original el campo ES la
   pantalla (centro de 3 columnas, ~55% del ancho). En el juego vive en
   una columna de `minmax(390px,520px)` — medido en vivo a 1600×950:
   ~510 px de ancho, con las chapas apelotonadas y los rótulos solapados.
   Es la mayor diferencia de espectáculo con mucho.
2. **Estela cónica del balón** — el original crece el radio hacia la cola
   (2+ratio·3.5 px) y el balón lleva sombra proyectada. La nuestra es de
   radio constante y casi invisible.
3. **Carriles de ataque iluminados** — el original tiene tres tercios
   horizontales conmutables por clic (banda/carril central/banda) que se
   iluminan en verde con gradiente y rótulo «PASILLO ACTIVO ➔» tanto en
   la pizarra (fase con balón) como en la simulación (cuando atacas), y
   gobiernan el pase (+0.32) y el remate (+0.08). Nuestro laboratorio no
   tiene carriles; existe solo la «orientación del ataque» exclusiva
   (focus 0/1/2) en la pestaña General, invisible en el campo.
4. **Guías de flechas en ejecución** — el original dibuja las flechas
   atenuadas (alpha 0.42 las de ataque con balón, 0.55 el marcaje sin
   balón) mientras se ejecutan en la simulación: ves tu dibujo cobrar
   vida. En la nuestra la simulación corre a ciegas.
5. **Línea de presión visible en la simulación** — el original la dibuja
   discontinua azul mientras defiendes. La nuestra solo existe en edición.
6. **Acabado del marcador y las crónicas** — el original luce marcador
   tipo TV: puntos de color de equipo, reloj verde con punto pulsante EN
   VIVO, insignia de fase, tres estadísticas (posesión, tiros, OCASIONES
   CLARAS), crónica con etiquetas coloreadas por tipo ([ROBO], [OCASIÓN],
   [MARCAJE], [CARRIL]…) y cartel de gol con marco y subtítulo. La nuestra
   tiene una fila de texto simple, sin ocasiones, crónica plana y el gol
   como texto grande suelto.
7. **Iconos de rol en las chapas** — el original asigna a cada jugador uno
   de 14 roles (🧤⚡🛡️📐🚄⚓🔋🧭🏹✂️🎩🗼🎯🔮) visible en la esquina
   superior izquierda de la chapa, y el desgaste físico depende del rol
   (staminaDrain 0.18-1.32). La nuestra no tiene roles: desgaste grueso
   por demarcación.
8. **Badge de media en la chapa** — el original lleva la media efectiva
   en la esquina superior derecha coloreada por afinidad posicional. La
   afinidad es modelo de la letra b); en la a) va la media REAL del
   jugador en badge oscuro — información verdadera, sin inventar.

## 2. DISEÑO DE LA LETRA a) — piezas

### A1. Lienzo protagonista (CSS, solo pestaña simulación)

`.adv__main` en modo simulación pasa de `minmax(390px,520px) minmax(360px,1fr)`
a `minmax(600px,1fr) minmax(320px,400px)` vía clase `.adv__main--sim`: el
canvas crece al espacio real disponible (~900-1000 px de diseño a 1728).
Las demás pestañas conservan su composición — el campo vertical de edición
ya está bien como está. El aspect-ratio del canvas se mantiene 105/68.

### A2. Carriles de ataque: modelo, toggle, iluminación y gobierno en sim

Modelo honesto — UN solo estado de verdad:

- `advanced.lanes = [bool,bool,bool]` — banda superior / carril central /
  banda inferior en el horizontal del laboratorio. `normalizeTactics` lo
  completa en legados derivándolo del focus guardado:
  0 (por dentro) → [false,true,false]; 1 (mixto) → [true,true,true];
  2 (bandas) → [true,false,true].
- `focus` queda como PROYECCIÓN de lanes para el partido real (que ya lo
  consume en widthFocus y en decideUser): al conmutar un carril se
  recalcula focus derivado — centro sin bandas → 0, bandas sin centro → 2,
  cualquier otra mezcla → 1. Los botones de orientación de la pestaña
  General escriben el patrón canónico de lanes + focus. Nunca divergen:
  lanes se edita en la pizarra, focus es su resumen guardado.
- Toggle: clic en el canvas en modo pizarra + fase con balón + herramienta
  mover, cuando NO golpea chapa propia ni la línea de presión — la misma
  lectura del original. Se registra en la crónica con su etiqueta.
- Iluminación: tercio horizontal con gradiente verde hacia la portería
  rival y rótulo i18n discreto en pizarra (fase con balón) y en simulación
  (solo cuando atacas). En modo pizarra se iluminan también los carriles
  inactivos al pasar… no — como el original: solo los activos.
- Gobierno en la sim: `decideUser` premia al receptor en carril activo
  (+0.32, sustituye al focusBonus grueso dentro del laboratorio) y
  `shootUser` suma +0.08 si el tirador remata desde carril activo.

### A3. Estela cónica y sombra del balón

Port directo: radio creciente hacia la cola y sombra proyectada bajo el
balón. Pieza pequeña de dibujo.

### A4. Guías de flechas en ejecución + línea de presión en simulación

Port directo: durante la simulación se dibujan atenuadas las flechas de
desmarque/diagonal cuando atacas y el marcaje cuando defiendes (de la
chapa viva a su objetivo). La línea de presión se dibuja discontinua azul
en los momentos sin balón.

### A5. Marcador TV y crónica acabada

- `.tsim__board` rediseñado en el panel: fila de equipos con punto de
  color tomado del kit real (cfg.kits), marcador mono grande, reloj con
  punto pulsante en vivo, insignia de fase coloreada.
- Tres estadísticas: posesión (con barra), tiros y OCASIONES CLARAS nueva
  (contador bigH/bigA cuando la probabilidad de gol supera el umbral del
  original: >0.31 propia, >0.24 rival — medido en su motor).
- Crónica con etiquetas coloreadas por tipo: `pushLog(html, kind)` gana
  kind (goal/steal/chance/save/mark/lane/board/info/end) y `renderLog`
  pinta la clase CSS del minuto y la entrada.
- Cartel de gol centrado con marco redondeado, título y subtítulo
  (sustituye al texto grande suelto; se conservan el flash radial y el
  destello de la red).

### A6. Roles en las chapas: catálogo, inferencia honesta, desgaste y leyenda

- Catálogo ROLES portado del original (14 roles con icono y staminaDrain).
- Inferencia v1 por demarcación y params REALES del jugador (sin selector
  — eso es letra b): portero clásico/líbero por VE; central marcador o
  con salida por EN/PA; lateral carrilero; pivote/todoterreno/organizador
  por RE/PA/EN; extremo abierto/interior por VE/AG+TI; enganche por PA en
  mediapunta; delantero objetivo/cazagoles/falso 9 por FE/TI+VE/PA. La
  inferencia vive en tacsim.js y usa los params completos que simConfig
  ya puede pasar (se extiende el payload de users).
- El desgaste de la simulación usa el staminaDrain del rol en vez del
  valor grueso por demarcación — el consumidor real que hace el rol
  honesto dentro del laboratorio.
- La chapa lleva el icono del rol en la esquina superior izquierda y el
  badge con la media real en la superior derecha.
- Leyenda compacta bajo la barra de pizarra con los roles presentes en tu
  once (icono + nombre i18n), visible en modo edición.
- i18n: nombres de los 14 roles y las cadenas nuevas de carriles, etiquetas
  y crónica en los 7 idiomas — el bloque crece dentro de la zona táctica
  ya inventariada por smoke-i18n-tactica (habrá que ampliar su contrato).

### Lo que NO es esta tanda

- Planes tácticos A/B/C y su selector (letra b, pieza grande con UI propia).
- Selector de rol por jugador, afinidad posicional coloreada, sinergias del
  segundo entrenador y comportamientos finos por rol (letra b).
- Amplificación/visibilidad en el partido real (letra c) — el inventario de
  multiplicadores ya está hecho arriba: existen y pesan en el Poisson.
- La columna de plantilla y la ficha de jugador del original: nuestro
  laboratorio vive dentro de una pestaña con su propio panel; la ficha de
  jugador ya existe en el juego por otra vía. Fidelidad de espíritu.

## 3. VERIFICACIÓN

Harness nuevo `tools/visual/smoke-tactica-paridad.mjs` que extiende la
gramática de smoke-tactica.mjs:

- Carriles: estado inicial derivado del focus, toggle por clic en el campo
  (sin chapa), persistencia en tactics.advanced.lanes, focus resincronizado,
  iluminación medida por píxeles del canvas (tercio activo más verde que el
  inactivo), gobierno medible en decideUser (bonus presente).
- Estela/roles/guías: medidos por estado del simulador y píxeles del canvas
  (iconos presentes = píxeles no-césped en la esquina de la chapa; guías =
  píxeles verdes/rojos de flecha durante la sim).
- Marcador: ocasiones claras contando tras remates, reloj vivo, insignia de
  fase, cartel de gol forzado por cirugía (chance alta) medido en píxeles.
- i18n: las claves nuevas resueltas en los 7 idiomas con fallback=0
  (extender smoke-i18n-tactica.mjs o auditoría dentro del propio harness).
- Regresión: smoke-tactica.mjs intacto en verde (su contrato no se rompe:
  las interacciones existentes no cambian), npm test, build.

## 4. ESTADO REAL TRAS LA TANDA (2026-12-11 tarde VI) — qué se implementó y con qué desvíos del diseño

**LETRA a) TERMINADA y verificada**, y con ella gran parte de la letra b)
(los planes A/B/C llegaron completos: modelo, selector en cabecera de
tácticas y selector en vivo dentro de la boardbar de la pizarra). La
verificación se hizo extendiendo el propio `smoke-tactica.mjs` (no harness
nuevo: la gramática ya era la correcta y el contrato se conserva íntegro)
— 0 fallos, 0 errores JS, con la simulación entera de 90' en cada pasada.

Desvíos deliberados respecto al diseño de la sección 2, todos medidos:

1. **Lienzo a 810 px y no más**: el alto del stage de diseño (900 px) es la
   restricción real, no el ancho. Con 880 px el boardbar quedaba bajo el
   fold (medido con sonda `tools/_probe-layout.mjs`: 92 px de scroll
   interno). Solución combinada: canvas a 810 (806 reales medidos),
   boardbar compactada a una fila de controles + la fila de roles, badge
   y leyenda adelgazadas. Resultado medido: `scrollHeight == clientHeight`
   (757 = 757) — nada queda cortado en modo pizarra.
2. **El bonus de carril solo cuando PRIORIZA** (`lanePrioriza` en
   tacsim.js): con los tres carriles encendidos el ataque es mixto y no
   hay pasillo preferente — si todo es preferente, nada lo es. El bonus
   de pase (+0.32) y remate (+0.08) exige que el carril esté encendido Y
   que no lo estén los tres. Sin esta regla el estado neutro ya daba
   bonus en todo el campo y las ocasiones claras no discriminaban.
3. **Umbrales de ocasión clara recalibrados** respecto al inventario:
   usuario >0.40 (no 0.31 — con un delantero top la chance base ya es
   ~0.31 sin dibujo ninguno; a 0.40 solo llega la jugada trabajada por
   flecha y carril, que es lo que la estadística tiene que premiar) y
   rival >0.20 (su base sin castigo defensivo es 0.21: superarla significa
   que ni tu marcaje ni tu presión llegaron — la señal defensiva honesta).
4. **Reloj EN VIVO**: la clase `is-off` se aplica también en modo pizarra
   (el reloj está congelado aunque no haya pausa — es edición, no
   partido); el punto verde pulsante solo luce con la simulación corriendo.
5. **La prueba de velocidad ×4 del harness NO mide ritmo contra tiempo de
   pared**: en headless la RAF va estrangulada con el dt del motor capado
   (≤0.05 s) y las celebraciones de gol congelan el minuto por diseño —
   cualquier medida de ritmo es flaky sin señal. Se verifica el cableado
   (speed=4, sin pausa, botón marcado) y la evidencia end-to-end es la
   simulación completa: a ×4 llega a los 90' dentro del presupuesto de
   espera, algo imposible a ×1 con esa estrangulación.

**Planes tácticos A/B/C (letra b, la pieza grande) — IMPLEMENTADOS**:
modelo en league.js (`tactics.plans[3]` + `activePlan`, migración sin
fricción: el plan A nace con lo que la carrera ya tenía dibujado y se
llama «Base»; el B es «Contra» — bloque bajo 4-4-2 — y el C «Asedio» —
presión alta 4-3-3 —, los nombres del original), `switchPlan` archiva el
dibujo vivo en su casilla y restaura el del plan elegido, formación
incluida (los tiradores NO viajan: son personal, no identidad). Selector
de un clic en la cabecera de la pantalla de tácticas (visible en pizarra
y avanzadas) y segundo selector en vivo dentro de la boardbar del
laboratorio. Verificado: conmutación, archivado/restauración de flechas
por casilla, persistencia tras recarga.

**Lo que queda de la cola**:
- b) residual: afinidad posicional coloreada en el badge de media (hoy la
  media es la real sin más), sinergias/consejos del segundo entrenador
  conscientes de los roles presentes en el once (el original aconseja
  distinto si tienes extremo abierto, hombre objetivo o falso 9 —
  `hasOpenWinger/hasTargetMan/hasFalse9` en su panel de balance), y la
  tarjeta del jugador inspeccionado con selector manual de rol (decisión
  de diseño pendiente: nuestro rol se INFIERE de los params reales del
  jugador — más honesto para un manager con jugadores reales; el
  override manual sería una mentira de las que el proyecto prohíbe).
- c) las flechas en el partido real: el inventario ya dice que pesan
  (atkMul/concedeMul/wear entran en el Poisson y en el desgaste). La
  tanda es hacerlo VISIBLE: crónica o informe del partido que nombre la
  táctica, quizá amplificar con honestidad.

## 5. DISEÑO DE LA LETRA c1 — VISIBILIDAD CAUSAL EN EL PARTIDO REAL (sin amplificar)

La primera pieza de la letra c) no amplifica nada: hace visible el efecto
que YA tiene la pizarra sin cambiar la distribución de goles del motor. La
regla de honestidad es estricta: una línea de crónica táctica solo puede
nacer de una intervención real del multiplicador en el modelo, nunca de
teatro decorativo.

### c1.1 Acoplamiento de Poisson: qué gol puede llevar firma táctica

Hoy `simMatch` multiplica la esperanza base por `atkMul` y sortea un único
Poisson. Eso cambia la probabilidad del resultado, pero no permite decir
después qué gol —si lo hay— nació del dibujo. La solución matemática es la
descomposición de Poisson, que preserva exactamente la distribución actual:

- Para el ataque del usuario se calcula primero la esperanza contrafactual
  `λ0` sin táctica avanzada (solo fuerza, campo y táctica base) y la real
  `λ1 = λ0 · atkMul`, ambas con el mismo clamp vigente.
- Si `λ1 > λ0`, se sortean por separado `Pois(λ0)` goles de fondo y
  `Pois(λ1 − λ0)` goles de excedente táctico. La suma es exactamente
  `Pois(λ1)`: ni amplificación ni rebaja. **Solo los goles del excedente
  pueden narrarse como goles de pizarra.** Si el excedente sale cero, el
  partido no lleva firma ofensiva aunque el dibujo fuese bonito.
- Si `atkMul ≤ 1` no existe excedente ofensivo atribuible; la crónica no
  inventa desmarques decisivos.

La defensa usa el mismo acoplamiento en el otro sentido. Si `λc0` es la
esperanza de gol rival sin táctica avanzada y `λc1 = λc0 · concedeMul` es
la real, cuando `λc1 < λc0` la diferencia `λc0 − λc1` es la esperanza de
peligro claro que el plan ha quitado. Se sortea ese contador como número
de **intervenciones defensivas claras**. Esas líneas no cambian el marcador
(el efecto ya está dentro del Poisson reducido) y su redacción debe decir
«frustra una ocasión», jamás «evita un gol seguro»: el contrafactual no
sabe si aquello terminaba dentro.

### c1.2 Atribución a la instrucción y al jugador correctos

No basta decir «la táctica funcionó»: la línea tiene que nombrar la
instrucción que de verdad aportó el excedente. `tacticalReport()` pasa a
exponer una lectura interna de canales positivos ya medidos en su propio
modelo:

- ataque: desmarques individuales, presión, amplitud/carriles y estructura
  (línea/distancia entre líneas);
- defensa: repliegues individuales, presión y marcaje al hombre.

Para cada gol del excedente se elige un canal con probabilidad proporcional
a su contribución positiva. Si gana el desmarque, el goleador se elige entre
los jugadores que tienen una flecha ofensiva hacia adelante —no un delantero
azaroso sin relación con el dibujo—. Si gana la presión o el marcaje, el
protagonista se elige entre quienes tienen esa instrucción activa. Cuando
un canal estructural no tiene un actor individual honesto, se usa el
goleador normal pero el texto nombra la estructura, no una flecha que no
existió.

La contabilidad del partido no cambia: los goles siguen siendo `type:
'goal'` para marcador, Pichichi y estadísticas. Las intervenciones
defensivas son eventos informativos de tipo táctico. Al cierre se añade una
línea factual de informe («ataque +x%, goles encajados −y%, cohesión z%»),
que no atribuye causalidad: simplemente expone en el partido los mismos
números que el informe del segundo ya muestra en la pantalla de tácticas.

### c1.3 Lo que NO es c1

- No se toca el rango de `atkMul`/`concedeMul` ni el desgaste. La
  amplificación sigue pendiente y exige antes una medición end-to-end con
  N simulaciones del mismo partido con/sin dibujo, documentando goles
  esperados y equilibrio del motor.
- No se narran maleficios tácticos todavía. La versión visible se limita a
  intervenciones positivas construidas con el acoplamiento; las exposiciones
  defensivas o la pérdida ofensiva requieren una discusión de redacción
  aparte para no convertir cada derrota en una sentencia falsa.
- No hay selector manual de rol ni economía nueva: territorio ajeno a esta
  pieza.

### c1.4 Verificación

La verificación final se hizo en un harness nuevo y acotado, `tools/visual/smoke-tactica-real.mjs` (desvío medido frente al primer boceto, que proponía extender `smoke-tactica.mjs`: así la regresión grande no crece y esta pieza se puede ejecutar sola):

1. auditoría del estado: `attackExtra`/`defenseStops` no existen como estado
   persistente decorativo, solo nacen en el sorteo del partido;
2. búsqueda determinista de semilla por cirugía: grabar la carrera antes del
   partido, restaurarla con `L.load()` entre sondeos y sembrar `Math.random`
   con un PRNG local hasta encontrar una pasada que produzca al menos un gol
   de excedente y una intervención defensiva; después restaurar otra vez y
   jugar por la vía real (botón SEGUIR → rápido) con esa misma semilla;
3. comprobar en DOM que la crónica muestra las líneas tácticas traducidas,
   que el gol sigue contando como gol (Pichichi/estadísticas no divergen) y
   que la línea final de informe aparece;
4. control negativo: con la táctica neutra no puede aparecer ninguna línea
   de pizarra en una repetición razonable de sondeos.

Regresión obligatoria: `smoke-i18n-tactica.mjs` (si crece el inventario),
`npm test` y `npm run build`.

### c1.5 Resultado implementado y medido (2026-12-11 tarde VII)

Implementación cerrada en `league.js` — el grueso entró en el commit del
usuario `24ff6f1` junto al XI manual de los planes, y esta sesión cerró la
verificación, el i18n, el estilo visual y una corrección de redacción:

- `poissonSplit(lambda, mul)` separa fondo y excedente sin tocar la
  distribución; `simMatch` guarda ese conteo solo como metadato transitorio
  `m.tactical` y `playNext` lo borra después de narrar, antes de cualquier
  grabación.
- `tacticalReport()` expone `_influence` con canales positivos y actores
  reales por instrucción; la crónica elige canal proporcionalmente y cae a
  estructura cuando no hay actor honesto.
- Los goles de excedente siguen siendo `type: 'goal'` (marcador, Pichichi y
  estadísticas); las intervenciones defensivas son `type: 'tactic'`; la
  línea de informe al minuto 90 usa los multiplicadores reales del partido.
- Ocho claves nuevas traducidas a los siete idiomas y clase visual
  `.ev--tactic` cian para la firma en el log.

Medición del caso de estrés del harness (Málaga 2000/01, salida total +
repliegue + presión máxima + marcaje individual; caso extremo, no
recomendación de juego): `atkMul = 1.10198` (+10,2%),
`concedeMul = 0.96168` (−3,8%), `wear = 1.3` (tope) y `cohesion = 55`.
La semilla determinista elegida produce el 2-0 con gol de amplitud de
Valdés (36'), repliegue de Valcarce que frustra una ocasión (72') y el
informe factual de cierre. En sondeos orientativos de 300 semillas del
mismo prepartido aparecieron firmas ofensivas en ~25% de pasadas,
defensivas en ~4% y ambas en ~1%: la visibilidad es real pero no un
partido enmachacado — exactamente lo que pide la honestidad del modelo.

Verificación en verde: `smoke-tactica-real.mjs` (control negativo neutro
30/30 sin teatro, semilla save/load, partido real por UI, actor correcto,
Pichichi=marcador, DOM traducido, persistencia tras recarga real y save sin
`attackExtra`/`defenseStops`), `smoke-tactica.mjs` completo,
`smoke-i18n-tactica.mjs` (102+46 claves, fallback=0 en it/fr/de y
resolución directa en los 7 idiomas), `npm test` 18/18 y `npm run build`.

## 6. DISEÑO c2 — MEDICIÓN DEL EFECTO ACTUAL (documentado antes de codificar, 2026-12-11 tarde VIII)

La pieza c2 no amplifica nada: mide end-to-end lo que el dibujo ya hace en
el partido real para decidir c3 con el número delante. Diseño cerrado antes
de escribir el harness:

### c2.1 Banco de medición: mismo prepartido, cirugía save/load

- Mismo partido con y sin dibujo: Málaga 2000/01, **Jornada 1 en casa
  contra el Real Zaragoza** (el arranque que smoke-tactica-real.mjs deja
  resuelto). Un único prepartido real, no carreras distintas.
- Vía honesta de snapshot: `L.save()` una sola vez con la táctica neutra
  de fábrica; cada iteración hace `L.load()` y aplica el dibujo del brazo
  EN MEMORIA antes de sembrar y jugar. `playNext()` no graba (verificado
  leyendo el motor: solo `switchPlan` y las acciones de gestión llaman a
  save(), nunca el ciclo del partido), así que el snapshot sobrevive a
  todos los sondeos. Nada de metadatos transitorios toca el save.
- Calibración medida con `tools/_probe-c2timing.mjs`: **0,9 ms por
  iteración** load+playNext (jornada completa de fondo incluida). El coste
  no es criterio de diseño a estos números.

### c2.2 Brazos

1. **Control**: táctica avanzada neutra de fábrica (atkMul = concedeMul = 1,
   wear 0). Es la referencia contrafactual.
2. **Moderado realista**: el dibujo de sentido común de un míster que
   ataca sin romper el equipo — width 1 / line 1 / compact 0 / bandas
   (focus 2, lanes [true,false,true]), presión selectiva (DEF 1, MED 2,
   DEL 2), desmarques solo de medios (-8) y delanteros (-14), repliegues
   de defensas y medios (+8), marcaje zonal sin tocar. No está optimizado:
   está pensado como lo que dibujaría un jugador razonable.
3. **Extremo de estrés**: el mismo dibujo de c1 (salida total -24,
   repliegue +24, presión máxima, marcaje individual, width 2) para
   comparar con el sondeo de 300 semillas de la tarde VII. Es la esquina
   del modelo, no una recomendación.

Las mismas series de semillas mulberry32(seed) 1..N siembran los tres
brazos. El consumo de aleatoriedad diverge entre brazos (el acoplamiento
de Poisson sortea más variables en el tratamiento), así que el pareado es
aproximado: la comparación es Monte Carlo de distribuciones, no pareada
exacta — documentado y aceptado por diseño.

### c2.3 N y error esperado

N = **4000 partidos por brazo** (12000 iteraciones ≈ 11 s medidos de
cómputo; el arranque del harness cuesta más que la medición entera). Con
λ ≈ 2 el error estándar de cada media es ~0,019 goles y el de la
diferencia entre brazos ~0,027: el efecto extremo esperado (~0,2
goles/partido) queda a z ≈ 7 del ruido y el moderado (~0,1) a z ≈ 3-4.
El harness imprime los errores estándar junto a cada media — la
sensibilidad se documenta con números, no de palabra.

### c2.4 Métricas obligatorias

- Goles del usuario por partido y goles encajados (media ± error), más la
  diferencia de goles esperada por brazo.
- Frecuencia de partidos con al menos una firma ofensiva (gol de
  excedente) y con al menos una firma defensiva (intervención).
- atkMul / concedeMul / wear / cohesion del informe por brazo
  (deterministas: una lectura basta, pero se imprimen en la tabla).
- Coste: pérdida neta de forma media de los titulares por partido
  (post-partido frente al snapshot base) y frecuencia de partidos con
  lesión. La forma es casi determinista; la lesión es azarosa y su señal
  esperada (+1,6 pp con wear 1,3) está en el borde del error a este N —
  se reporta con honestidad aunque no sea concluyente.
- Coherencia interna del acoplamiento: la razón empírica
  media_brazo/media_control debe reproducir atkMul del brazo (sin clamps
  activos en este partido). Si diverge, la medición misma es sospechosa.

### c2.5 Hallazgo de inventario que condiciona la lectura

La **cohesión es hoy un número solo informativo**: no entra en ningún
sorteo del partido real (verificado leyendo el motor — aparece en el
informe del segundo y en la línea factual, en nada más). El caos SÍ cuesta
de verdad a través de los propios multiplicadores (−chaos·0,050 al ataque,
+chaos·0,045 al conceder). Lectura honesta para c3: si la medición muestra
que el dibujo bueno paga poco, la palanca no es inflar coeficientes a
ciegas — hay que mirar también si la cohesión merece entrar en el modelo
o si el desgaste basta como contrapeso.

### c2.6 Criterio de fallo del harness

`tools/visual/mide-tactica-real.mjs` imprime la tabla control/moderado/
extremo y falla SOLO si la medición es incoherente: tratamiento con
atkMul neutro, wear nulo en el extremo, signo del efecto significativamente
opuesto al multiplicador (intervalo del 95% entero al lado contrario de
cero) o `L.load()` fallando en alguna iteración. Que el efecto sea
pequeño NO es fallo: es exactamente el dato que buscamos.

### c2.7 Lo que NO es c2

No se toca ningún coeficiente de `tacticalReport()` ni del acoplamiento.
La amplificación honesta acotada es la pieza c3 y exige esta medición
cerrada y documentada con la propuesta exacta de cambio y su impacto
esperado antes de implementarse.

## 7. RESULTADO c2 — MEDICIÓN REAL (2026-12-11 tarde VIII, harness verde)

Medición ejecutada con `tools/visual/mide-tactica-real.mjs` (0 errores JS,
0 fallos de coherencia). Mismo prepartido real por cirugía save/load:
Málaga 2000/01, Jornada 1 en casa contra el Real Zaragoza, N=4000
partidos por brazo, mismas series de semillas. ~3 s de cómputo por brazo
(0,9 ms la iteración, calibrado con sonda). OJO reproducibilidad: el
arranque de la carrera sortea forma/moral iniciales de la plantilla, así
que las cifras absolutas oscilan ligeramente entre ejecuciones (λ0 ≈
2,7-2,8 goles); las relativas son estables — las comparaciones internas
de cada pasada comparten exactamente el mismo estado base.

### 7.1 La tabla real

| brazo | atkMul | concedeMul | wear | cohesión | GF/partido | GC/partido | firma of. | firma def. | forma/p | lesión/p | V-E-D |
|---|---|---|---|---|---|---|---|---|---|---|---|
| control | 1.000 | 1.000 | 0.00 | 100% | 2.73-2.78 | 0.58 | 0% | 0% | −3.50 | ~28% | ~83-12-6% |
| moderado | 1.057 | 0.9975 | 0.64 | 94% | **+0.171 ±0.037** (z=4.6) | −0.017 ±0.017 | 14.5% | 0.1% | −0.54 extra | +0.5pp | ~86-10-5% |
| extremo | 1.102 | 0.962 | 1.30 | 55% | **+0.302 ±0.038** (z=8.0) | −0.040 ±0.017 | 25.0% | 2.6% | −1.10 extra | +1.7pp | ~86-9-5% |
| muro | 0.930 | **0.840 (clamp)** | 1.30 | 60% | −0.181 ±0.036 (z=−5.0) | **−0.096 ±0.017** | 0% | 8.8% | −1.10 extra | +2.3pp | ~81-13-6% |

Descomposición por canales del informe (sonda `tools/_probe-c2canales.mjs`):

- **moderado** (+5,7% ataque): flechas ofensivas +2,2pp, presión +0,5pp,
  amplitud/bandas +1,8pp, estructura (línea) +1,7pp. **Las flechas —la
  pieza interactiva central— son un tercio del efecto; los sliders
  posicionales regalan la mitad sin dibujo ninguno.**
- **extremo** (+10,2%): flechas +8,2pp brutas pero el caos se come −3,3pp
  y el repliegue/marcaje cuestan otros −2,7pp al ataque. El minmaxeo se
  autolimita solo: diseño emergente bueno, no defecto.
- **muro** (defensa): suma bruta ≈ 0,78 pero el clamp 0,84 se queda con
  ~4pp de trabajo defensivo desperdiciado — el techo defensivo se satura
  antes del compromiso total. Concede −16% real a costa de −7% de ataque.

### 7.2 Validación interna de la medición

- La razón empírica de medias reproduce atkMul dentro de ±0,009 en los
  cuatro brazos (tolerancia 0,05): el acoplamiento de Poisson hace
  exactamente lo que el modelo declara.
- El coste de forma medido es EXACTAMENTE el teórico (wear × 0,85:
  moderado 0,64×0,85=0,54; extremo/muro 1,3×0,85=1,10).
- Las frecuencias de firma defensiva son la lectura directa del Poisson
  de exceso: muro 8,8% medido vs 8,9% predicho (1−exp(−0,16×0,58));
  extremo 2,6% vs 2,2%. La crónica causal de c1 narra con la frecuencia
  exacta que el modelo produce — ni teatro de más ni silencio de menos.
- Control negativo perfecto: 0 firmas en 4000 partidos neutros.

### 7.3 Lectura honesta

**¿El dibujo mueve bastante la aguja?** SÍ, ya hoy. El dibujo de sentido
común da +6% de goles (z=4,6 — no es ruido) y la barbaridad +10-11%. En
términos futbolísticos es un efecto grande: extrapolando con honestidad
(este partido tiene λ alto por ser casa contra un rival inferior; contra
la media de rivales λ≈1,4) el moderado vale ~+0,08 goles/partido ≈ **+3
goles por temporada** y el extremo ~+5. Lo que NO se puede extrapolar de
este partido: el valor del muro, inútil contra el Zaragoza (−0,18 goles
de ataque por −0,10 de defensa) pero potencialmente decisivo contra un
grande — medir un segundo partido contra rival fuerte queda como mejora
posible del harness, no hace falta para la decisión.

**¿Cuánto cuesta?** Menos de lo que parece en el informe y más de lo que
se ve en un partido:

- El coste de forma por partido es pequeño (−0,5/−1,1 puntos) PERO
  REVERBERA: `userStrength()` descuenta (forma−92)×0,25, así que el
  desgaste crónico de una táctica cara baja la fuerza — y por tanto el λ
  — de los partidos siguientes. La medición de un partido no captura esa
  espiral: el coste real del extremo es MAYOR que el medido aquí. Es el
  contrapeso verdadero del modelo, no la cohesión.
- Las lesiones suben +1,7-2,3pp por partido con wear 1,3 (~+0,7-0,9
  partidos con lesión extra por temporada) — real pero modesto.
- **La cohesión es cosmética**: 55% en el extremo no cuesta nada más allá
  del caos ya descontado en los multiplicadores. El jugador lee un
  castigo que no existe — agujero de honestidad documentado en §6.5.

**Compresión moderado↔extremo**: solo +4,5pp de ataque separan el dibujo
sensato de la barbaridad, y la barbaridad paga el doble de desgaste con
reverberación. Conclusión de equilibrio: el dibujo sensato captura la
mayor parte del valor — exactamente lo que un manager bien calibrado
debería producir.

### 7.4 DECISIÓN y propuesta exacta para c3

1. **Amplificación general: NO justificada.** Los multiplicadores actuales
   ya producen efectos grandes y significativos; inflarlos en bloque
   regalaría poder al usuario sin contrapeso (los multiplicadores solo se
   aplican a su equipo) y rompería la tensión moderado/extremo que el
   modelo ya tiene bien resuelta.
2. **Reajuste acotado y dirigido: SÍ justificado — el canal de las
   flechas.** Es la pieza interactiva central del laboratorio y hoy es el
   contribuyente más débil del dibujo sensato (+2,2pp de +5,7%): los
   sliders de línea/amplitud regalan más que las flechas que el jugador
   dibuja con mimo. Propuesta exacta para c3 (no implementada en esta
   tanda):
   - `attackRuns` en atkMul: coeficiente 0,085 → **0,110** (+29%).
   - `defenseRuns` en concedeMul: coeficiente 0,070 → **0,085** (+21%).
   - Nada más: sliders, caos, wear, caps y presión se quedan como están.
   - Impacto esperado calculado sobre los canales medidos: moderado
     atkMul 1,057 → ~1,063 (sus flechas son cortas: apenas cambia, y eso
     es correcto — no regala nada); extremo 1,102 → ~1,125 (sigue lejos
     del cap 1,15 y pagando su caos); el beneficiado real es el dibujo
     de flechas largas y trabajadas, que es lo que la fantasía de la
     pizarra promete. En defensa: el muro ya está en el clamp (no gana
     nada — correcto, el techo es el techo) y los repliegues moderados
     pasan de −1,7pp a −2,1pp de concede.
   - Verificación de c3: re-medir con `mide-tactica-real.mjs` y exigir
     que el extremo no supere atkMul ~1,13, que el moderado no se infle
     más de +1pp y que `smoke-tactica-real.mjs` siga verde con la misma
     semilla o una resembrada documentada.
3. **La cohesión cosmética queda como deuda de honestidad separada** (no
   es c3): o entra de verdad en el modelo (p. ej. modulando el excedente
   ofensivo) o el informe deja de presentarla como coste. Decisión de
   diseño que conviene tomar con el usuario — las dos salidas son
   legítimas y cambian lo que el jugador lee.

## 8. RESULTADO c3 — REAJUSTE DEL CANAL DE FLECHAS, MEDIDO (2026-12-11 tarde IX, harness verde)

Implementado exactamente lo decidido en §7.4.2, sin una coma de más:
`attackRuns` en atkMul 0,085→**0,110** y `defenseRuns` defensivo en
concedeMul 0,070→**0,085**, con los canales `run` de `_influence`
movidos al mismo coeficiente (son la contribución real que la crónica
narra). Nada más tocado: el coste cruzado (`attackRuns`×0,032 en
concede, `defenseRuns`×0,018 en ataque), sliders, caos, wear, caps y
presión quedan como estaban. Re-medición con el mismo banco
(Málaga-Zaragoza J1, cirugía save/load, N=4000 por brazo, mismas series
de semillas): 0 errores JS, 0 fallos de coherencia.

### 8.1 La tabla c3 (después) contra la tabla c2 (antes)

| brazo | atkMul antes→después | GF extra antes→después | firma of. antes→después | concedeMul | coste forma |
|---|---|---|---|---|---|
| control | 1.000 → 1.000 | 0 → 0 | 0% → 0% | 1.000 | −3.50 (inalterado) |
| moderado | 1.057 → **1.064** | +0.171±0.037 → **+0.182±0.037** (z=4.9) | 14.5% → 16.0% | 0.994 | −0.54 (inalterado) |
| extremo | 1.102 → **1.127** | +0.302±0.038 → **+0.348±0.038** (z=9.2) | 25.0% → 29.6% | 0.950 | −1.10 (inalterado) |
| muro | 0.930 → 0.930 | −0.181 → −0.187 | 0% | **0.840 (clamp, inalterado)** | −1.10 (inalterado) |

### 8.2 Verificación contra el criterio de §7.4.2 — LAS CUATRO EXIGENCIAS PASAN

1. **El extremo no supera atkMul ~1,13**: medido 1,1268 — clavado a la
   predicción (~1,125) y lejos del cap 1,15. ✓
2. **El moderado no se infla más de +1pp**: 1,057→1,064 (+0,7pp;
   esperado ~1,063). Sus flechas cortas apenas ganan — no se regala
   nada al que no dibuja. ✓
3. **El muro sigue en el clamp 0,84**: concedeMul 0,8400 exacto; el
   techo defensivo es el techo y el reajuste no lo mueve. ✓
4. **Validación interna ratio≈atkMul en tolerancia**: desvíos 0,0040 /
   0,0034 / 0,0003 (tolerancia 0,05) — el acoplamiento de Poisson sigue
   haciendo exactamente lo que el modelo declara. ✓

Además: coste de forma medido EXACTAMENTE el teórico en todos los
brazos (inalterado — wear no se tocó) y control neutro con 0 firmas en
4000 partidos.

### 8.3 Descomposición por canales después del reajuste (sonda)

- **moderado** (+6,4% ataque): flechas ofensivas **+2,9pp** (antes
  +2,2pp), presión +0,5pp, amplitud/bandas +1,8pp, estructura +1,7pp.
  Las flechas pasan de un tercio del efecto a ser **el canal individual
  mayoritario (~45%)**: la pieza interactiva central de la pizarra por
  fin pesa más que cualquier slider suelto, que era el defecto de
  equilibrio que c2 había medido. Los sliders en bloque (línea+
  amplitud+presión ≈ +4,0pp) siguen regalando más que nada — pero ya
  no eclipsan al dibujo, que es lo que el jugador trabaja.
- **extremo** (+12,7%): flechas brutas +10,6pp (antes +8,2pp) y el caos
  se come −3,3pp igual que antes; el minmaxeo gana más pero sigue
  autolimitado y pagando el doble de desgaste con reverberación vía
  userStrength — la tensión moderado/extremo se conserva: +6,3pp de
  ataque separan sensato de barbaridad (antes +4,5pp), y la barbaridad
  sigue sin ser dominante porque su coste real reverbera.
- **muro**: canal run bruto +7,8pp pero el clamp 0,84 sigue quedándose
  con el exceso — saturación documentada en §7.1, correcta por diseño.

### 8.4 Lectura honesta del cambio

El reajuste hace lo que se pidió y nada más: el dibujo de flechas
largas y trabajadas —la fantasía de la pizarra— es el beneficiado
(+4,6pp de ataque en el extremo, +0,7pp en el moderado), el que no
dibuja no gana casi nada (los sliders no se tocaron) y el coste de
forma/lesiones no se movió. El efecto total del extremo (+0,35 goles
por partido en este banco de λ alto) es grande pero va atado al coste
real que reverbera vía forma: no es poder gratis. La frecuencia de la
crónica causal sube con el excedente (25→30% en el extremo) — visible
sin machaqueo, y sigue siendo la lectura exacta del Poisson, no teatro.

Pendiente documentado que NO es c3: la cohesión cosmética (deuda de
honestidad para decidir con el usuario, §7.4.3) y la mejora opcional
del harness con un segundo partido contra rival fuerte para medir el
valor real del muro.
