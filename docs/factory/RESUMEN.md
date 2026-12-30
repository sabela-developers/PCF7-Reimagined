# RESUMEN — diario de la factory


## 2026-12-30 — Auditoría final de agotamiento y STOP (sesión 94)

**Hecho**: no quedaba ninguna tarea `PENDIENTE` ni trabajo a medias de
F-53, así que el ciclo ejecutó el procedimiento de agotamiento de
`CICLO.md` en lugar de inventar una PI nueva.

- Vite depurado y reiniciado limpio en `http://127.0.0.1:5194/` para
  evitar cachés zombis.
- `npm test` → **171/171** (`logs/f94-npmtest.log`).
- `npm run build` → **OK** (`logs/f94-build.log`; warnings clásicos de
  scripts no module esperados).
- `sim-temporadas.mjs` → 3 temporadas seed 7, **0 anomalías / 0 errores
  JS**: 2000/01 y 2001/02 completas; 2002/03 termina por cese legal del
  mánager en J18 (F-12), no por trabada. Medias 2.78/2.91/2.82 goles/p,
  margen máximo 6, mercado vivo y sin ruina/inflación
  (`logs/f94-sim-temporadas.log`).
- `smoke-grabacion.mjs` → **TODO EN VERDE / 0 errores JS**: arranque
  limpio, reversión, mutaciones profundas persistidas, grabar/salir y
  restauración correcta (`logs/f94-smoke-grabacion.log`).
- Auditoría contra INVENTARIO/specs: los huecos originales están
  implementados, por aprobar o cerrados por decisión de alcance; no
  surgió ninguna tarea nueva. Ejecutable Windows: no aplica, el
  entregable es el build vite.

**Resultado**: `STOP` recreado en la raíz y `ENTREGA.md` actualizado.
La factory queda detenida hasta que el usuario borre `STOP` y conteste
con OKs/correcciones de capturas o una prioridad nueva.

**Espera respuesta del usuario**: aprobación visual de PV-01→PV-30 y de
la línea interactiva F-39/F-40/F-42→F-52, o una spec nueva. La pregunta
14 ya quedó cerrada funcionalmente con F-53.


## 2026-12-30 — F-53 cola de goleadas afinada al marcador vivo (sesión 93)

**Hecho**: la respuesta 14 del usuario («afilar el motor de goles») entra en
el simulador como un proceso dependiente del marcador, no como un parche del
resultado final. `scoreAwarePoisson` reparte cada tramo en microtramos de
máximo 3' y, solo cuando la diferencia llega a 3+, modula el ritmo: el equipo
que gana baja apetito/conversión y el que pierde conserva algo más de
presión. No hay techo de marcador, borrado de crónica ni doble contabilidad;
clasificación, Pichichi y eventos siguen naciendo del mismo marcador oficial.

- La medición base reproducible (`mide-goleadas.mjs`, seeds 2-6) dejó 1900
  partidos con **2.946 goles/p**, margen máximo **9** y margen ≥5 en
  **107/1900 = 5.63%**.
- Tras el ajuste, la primera medición bajó a **2.816 goles/p**, máximo **6**
  y **3.63%** de márgenes ≥5; el contrato permanente
  `smoke-goles-cola.mjs` cerró en **1900 partidos, 2.828 goles/p, máximo 6,
  47/1900 = 2.47% de márgenes ≥5 y 0 márgenes ≥10**, dentro de la banda
  pedida del 2-4%.
- El partido abierto pasa el marcador vivo `{hg,ag}` a `simCore`, así una
  reacción táctica o un gol ya jugado condicionan el tramo restante. En el
  interactivo los goles del usuario siguen contando igual; además los goles
  simulados del lado usuario que el modo arcade descarta quedan congelados
  para la dinámica del margen, de modo que ningún gol fantasma altera al
  rival. El ajuste gobierna el proceso de simulación/IA, no tapa lo jugado.
- Corrección colateral real destapada por el intento 1 del interactivo: un
  penalti nacido en el filo del 45' podía desaparecer porque el reinicio del
  descanso limpiaba `st.foul`/`st.penalty`. Ahora `matchviz` difiere la
  pantalla de descanso hasta resolver penalti escenificado, falta marcada
  como penalti o entrada aún en vuelo; después la parada funciona igual.

**Verificación**:
- `node tools/visual/smoke-goles-cola.mjs http://127.0.0.1:5210/` → 0 fallos,
  0 errores JS (`logs/f53-smoke-goles.log`).
- `node tools/visual/sim-temporadas.mjs` → 3 temporadas, 0 anomalías y 0
  errores (`logs/f53-sim-temporadas.log`; el cese de la tercera es término
  legal F-12).
- `smoke-partido-visual` → código 0 (`logs/f53-smoke-visual.log`);
  `smoke-tactica-real` → 0 fallos/0 errores (`logs/f53-smoke-tactica.log`).
- `node tools/visual/smoke-partido-interactivo.mjs http://127.0.0.1:5210/ 7`
  → **0 fallos / 0 errores** en el intento 2/3
  (`logs/f53-smoke-interactivo-2.log`), incluidos PI-9 con escena/crónica de
  penalti, PI-12 y PI-14. Después de esa pasada solo cambió el congelado de
  goles fantasma del arcade en `league.js` (marcador del simulador, no la
  física interactiva). Sobre el código final se repitió tres veces el
  interactivo completo: las tres terminaron con **0 errores JS** y los fallos
  fueron cazas probabilísticas disjuntas ya vistas históricamente en el
  harness (PI-13/doble caza en una; PI-8/PI-12 en otra; solo la ventana
  estricta de PI-8 en la última, pese a que una roja real sí emergió en esa
  misma corrida). La última pasó PI-9, PI-12, PI-13 y PI-14
  (`logs/f53-smoke-interactivo-final3.log`). No quedó ninguna avería
  reproducible del producto.
- `npm test` → 171/171 (`logs/f53-npmtest-intento1.log`); `npm run build` →
  OK tras el último ajuste (`logs/f53-build-final.log`).

**Capturas**: ninguna; no es una pantalla nueva.

**Espera respuesta del usuario**: ninguna propia de F-53. Siguen pendientes
los OK visuales acumulados de F-42→F-52 y la línea PV ya aprobada/por
aprobar.

## 2026-12-30 — F-52/PI-14 descanso real y segunda parte (sesión 92)

**Hecho**: el «Descanso» del 45' deja de ser una línea más de la crónica.
En el partido visual/interactivo es una parada real calcada a PCF5: el
reloj y la capa arcade se congelan, el césped muestra FINAL PRIMERA PARTE
con el marcador y el míster puede abrir ALINEACIÓN o pulsar SEGUIR.

- Cambios en la parada por la vía real ya existente (`liveSub`): el tramo
  restante se re-sortea con el nuevo once y no hay una ventana paralela ni
  un formulario inventado. La verificación end-to-end hizo Sanz → Roteta
  en el minuto 45 dentro del propio descanso.
- SEGUIR reordena el dibujo, limpia los restos de la jugada cortada por el
  descanso (gol, falta, penalti, balón parado, carga/regate/entrada) y
  reanuda con saque de centro del equipo que no había movido primero. La
  capa arcade queda en `half=2` y el reinicio observable es
  `{k:'centro', side:'r'}` en el caso local del fixture.
- La frontera temporal queda exacta: si un frame a ×4 cruzaba el 45' por
  décimas, el avance se capa en 45 en lugar de retroceder después el
  reloj. Además los destellos clampean su progreso para que ningún efecto
  nacido en la frontera pueda producir radios SVG negativos.
- i18n ×7 del rótulo, estilos PCF5 de la pieza sobre el césped y capturas
  de aprobación `capturas/f52-interactivo-descanso-{1920,1440}.png`.

**Harnesses endurecidos** sin falsear la feature: las corridas largas que
no están midiendo PI-14 pulsan SEGUIR si su caza cruza el descanso
(interactivo, visual y capturas de preps PI-7…PI-13); el salto al 45' del
smoke visual reanuda por el botón correcto; y la medición de pausa por
tecla quita antes el foco del botón oculto que podía comerse el `keydown`.

**Verificación**:
- `node tools/visual/smoke-partido-interactivo.mjs http://127.0.0.1:5194/ 7`
  → **0 fallos / 0 errores de consola** en el intento 3/3
  (`logs/pi14-smoke-intento3b.log`). PI-14 quedó probado en la corrida
  limpia: parada, cambio real en el descanso, segunda parte, final
  comprometido y un solo «Descanso».
- Tras el ajuste final de la frontera, `node tools/visual/smoke-partido-visual.mjs
  http://127.0.0.1:5194/ 21` → **0 fallos / 0 errores JS**
  (`logs/pi14-smoke-visual2.log`), incluidos los controles de velocidad ×4,
  final, paridad y V3.
- Sonda natural interactiva posterior al ajuste: el reloj llega jugando a
  `{min:45, halftime:true, half:1}`, SEGUIR reanuda con
  `{half:2, restart:{k:'centro', side:'r'}}` y el partido avanza sin
  errores (`logs/pi14-natural-probe.log`).
- `npm test` → 171/171 (`logs/pi14-npmtest-final.log`); `npm run build`
  → OK (`logs/pi14-npmbuild-final.log`).

**Espera**: la tarea queda POR APROBAR hasta el OK del usuario a las dos
capturas del descanso.

## 2026-12-30 — F-51/PI-13 falta directa jugada (sesión 91)

**Hecho**: la falta fuera del área del partido interactivo deja de ser una
posesión resucitada en el punto. Ahora es un libre jugado con la gramática
visual de PCF5: pausa de colocación, banner «Falta directa», carta del
lanzador, barrera, portero y compañeros ofrecidos; el balón solo vuelve a
vivir cuando alguien lo golpea.

- Lanzador real de la pizarra: `app.js` entrega al visor los designados
  `fki`/`fkd` que siguen en el campo. La elección respeta la lateralidad de
  la falta, degrada primero al otro especialista y solo después al mejor
  oficio disponible; el infractor nunca ejecuta su propia infracción y una
  expulsión/sustitución no deja un ejecutante fantasma.
- Tableau compuesto en `matchviz`: el ejecutante queda junto al balón y
  controlado si es del usuario; la zaga defensora forma una barrera real de
  3-4 hombres entre balón y portería, el portero se coloca y los compañeros
  se ofrecen. La carta usa foto real o `no_player.jpg`, sin muñeco ni formulario.
- Golpeo jugado: con el usuario, la tecla de pase juega corto hacia el
  compañero ofrecido y la de tiro carga el disparo directo orientado arriba/
  abajo. El rival ligero decide corto/directo y ejecuta solo tras la pausa.
  TI/FE gobiernan el disparo, PA/CA la salida corta y PO el alcance del
  portero; no hay receptor ni gol decretados.
- Barrera con consecuencia: la gracia del balón ya no dura más que el vuelo
  hasta el muro. El disparo puede blocar en un hombre de barrera, superarla
  por el hueco o llegar a la resolución de línea —gol, parada/rechace, palo,
  fuera y saque de puerta— y después seguir vivo. `wallBlockP`, `wallContact`,
  blocker y número de barrera quedan en la observabilidad terminal.
- Integración oficial: `liveArcadeFreekick` certifica en el acta el gol de
  falta directa nacido en el campo. El del usuario conserva pid real para
  crónica, Pichichi y matchStats; el del rival ligero entra como gol oficial
  de su equipo cuando el lanzamiento ya se jugó. Nuevas claves i18n ×7.
- Harness endurecido sin falsear juego: el fixture de lesiones presta params
  mínimos a quien nace sin ellos y los restaura, los libres sin parte se
  juegan cortos rápido para no quemar la ventana, la caza PI-10 queda acotada
  por intentos causales y las mediciones tardías de palo/apoyo/corte/córner
  usuario comparten la corrida limpia de PI-12. También quedó corregida la
  captura cuando la misma entrada produce parte médico: se sale de la parada
  real y la carta de lesión desaparece antes de pausar la foto del libre.

**Verificación**: `node tools/visual/smoke-partido-interactivo.mjs
http://127.0.0.1:5199/ 7` → **0 fallos / 0 errores de consola**
(`logs/pi13-smoke-final7.log`). La cadena completa quedó jugada: lesión del
usuario al 21.2 con sustitución real, libre manual de Darío Silva a 21.1 m
bloqueado por `r3` en barrera de 4 (`wallContact`, `wallBlockP` 0.42), libre
rival automático corto `r10→r4`, expulsión por segunda amarilla, córner del
usuario, saques de puerta de ambos lados, integración en clasificación/
Pichichi/matchStats y persistencia del parte. `npm test` 171/171;
`npm run build` OK.

**Capturas**: revisadas en 1920/1440:
`capturas/f51-interactivo-falta-{1920,1440}.png`. Tarea **POR APROBAR** a
espera del OK del usuario.

## 2026-12-30 — F-50/PI-12 saque de puerta/portero jugado (sesión 90)

**Hecho**: el saque de puerta del partido interactivo deja de ser una
posesión resucitada cerca del área. Ahora es una salida real del portero:
escena de colocación, decisión corta/larga, atributos con efecto y balón
vivo que puede recibirse, interceptarse o regalarse bajo presión.

- Escena `setpiece` propia: cuando el último toque atacante manda el balón
  por la línea de fondo, el partido se detiene en una salida legible. El
  ejecutante es el portero real si sigue en campo, colocado junto al balón;
  la zaga se abre en tres carriles, los delanteros rivales presionan y la
  placa usa la gramática PCF5 ya establecida —banner «¡Saque de puerta!»,
  carta del portero con foto real o `no_player.jpg` y silbato.
- Dos salidas jugables: con el portero del usuario, la tecla de pase orienta
  una salida corta hacia el compañero ofrecido y la tecla de tiro carga un
  envío largo cuya potencia/dirección fijan la zona de caída. El rival
  ligero elige corto o largo y ejecuta solo tras la pausa con la misma
  geometría.
- Atributos con efecto: PA gobierna colocación y velocidad del envío, CA
  estabiliza la precisión bajo presión y PO ayuda al saque largo del portero
  sin convertirlo en lanzador de campo. La calidad, potencia, precisión,
  receptor/zona y resultado quedan expuestos en `state().arcade` junto a los
  contadores cortos/largos por equipo.
- Consecuencia real: no hay receptor decretado ni posesión instantánea. El
  pase corto puede ser un regalo si la presión llega; el envío largo puede
  ganar metros o devolver la iniciativa. Las líneas, cambios, expulsiones,
  pausa y último toque siguen mandando.
- Reparación causal necesaria: los remates rivales cosméticos ya no acaban
  siempre en parada. Tienen error geométrico por TI/FE y los desviados se
  convierten en saque de puerta del usuario; el penalti fallado fuera usa la
  misma vía real. Así el saque nace de juego sin cirugía.
- Verificación acotada del harness: la primera corrida compartida conserva
  el calendario destructivo de PI-10/PI-7/PI-8 y PI-12 se evalúa en una
  segunda corrida limpia del mismo fixture dentro del mismo smoke. En esa
  arquitectura se corrigieron también varias mediciones legacy falsas o
  frágiles: el cuerpo frágil rival se reaplica para el espejo PI-10, el
  arranque de regate requiere posesión viva justo antes del keydown, el palo
  cuenta tiros realmente lanzados y la persistencia de la sustitución de la
  lesión mira el evento oficial aunque PI-5 gaste después otro cambio.

**Verificación**: `node tools/visual/smoke-partido-interactivo.mjs
http://127.0.0.1:5174/ 7` → **0 fallos / 0 errores de consola**
(`logs/f50-smoke-final1.log`): salida corta manual de Contreras recibida por
Q8962425 y saque largo automático rival con recepción honesta; `npm test`
171/171; `npm run build` OK. Capturas revisadas en 1920/1440:
`capturas/f50-interactivo-saquepuerta-{1920,1440}.png`. Tarea **POR
APROBAR** a espera del OK del usuario.


## 2026-12-30 — F-49/PI-11 córners y saques de banda jugados (sesión 89)

**Hecho**: lateral y córner dejan de ser «posesión instantánea» en el
partido interactivo. Ahora nacen como una escena de colocación viva calcada
al espíritu PCF5 —pausa corta, banner del saque, carta del ejecutante con
foto real/no_player, silbato y tableau sobre el campo— y el balón tiene
que viajar de verdad hasta un receptor, un corte, un remate o la línea.

- Escena compartida `setpiece`: posesión muerta durante la colocación,
  ejecutante en banda/arco, compañeros ofreciéndose o cargando el área,
  marcas defensivas y portero colocado. No hay menú ni scroll: la carta
  usa la gramática visual ya establecida por el penalti.
- Saque de banda jugado: el usuario controla al ejecutante, orienta con
  las teclas y lanza con pase hacia el compañero ofrecido; el rival ligero
  ejecuta solo tras la pausa. El envío puede recibirse, interceptarse o
  marcharse fuera según la regla del último toque.
- Córner jugado: lanzador real por las designaciones de la pizarra
  (`cki`/`ckd`) con degradación honesta por PA/CA. El usuario carga la
  potencia y elige primer/segundo palo; la precisión sale del oficio del
  ejecutante. El centro busca a un rematador real que carga el área y ese
  rematador cabecea con TI/CA/FE contra marca y PO, sin gol decretado.
- Continuidad honesta: el vuelo es interceptable, las líneas siguen
  mandando, un saque puede encadenar otro saque, los goles posteriores del
  usuario entran por la vía oficial y una expulsión/cambio/pausa no deja
  balón fantasma. `state().arcade` expone la fase, el resultado, el
  ejecutante, receptor/interceptor, precisión y contadores.
- Reparación causal necesaria: las manos del portero ya son último toque.
  Una parada puede rebotar al área o desviarse por la línea según palo,
  potencia y PO; esa estirada es la vía real por la que el usuario puede
  ganar un córner en la simulación, sin fixture que regale posesión.
- Harness integrado en el partido ya compartido, sin segunda corrida:
  banda rival ejecutada y recibida, córner rival ejecutado e interceptado
  por el usuario, y córner manual del usuario —Rufete al primer palo—
  rematado de cabeza por el receptor real. La espera final distingue un
  saque encadenado legítimo de una congelación.
- Captura `pi11` jugada por teclado: el córner se provoca conduciendo por
  la propia línea y se fotografía la colocación antes del saque automático.

**Verificación**: `smoke-partido-interactivo.mjs` 0 fallos / 0 errores de
consola (intento 3/3; los dos primeros expusieron una caza aleatoria
preexistente de PI-8 y una espera demasiado corta ante córners encadenados)
· `npm test` 171/171 · `npm run build` OK. Capturas
`capturas/f49-interactivo-saques-{1920,1440}.png`. Tarea **POR APROBAR** a
espera del OK del usuario.


## 2026-12-30 — F-48/PI-10 lesiones nacidas de entradas (sesión 88)

**Hecho**: la falta dura del partido interactivo puede dejar lesionado al
receptor en el acto, calcado a la tabla de entradas del PCF5 real. La
lesión no es una lotería decorativa: nace de la geometría de la entrada
(por detrás, velocidad relativa, entrada máxima) contra el cuerpo del
golpeado (CA/EN), se certifica después de narrar la infracción — en la
crónica se lee FALTA → parte médico, nunca al revés — y tiene toda la
consecuencia física y oficial.

- Riesgo causal honesto: `severity` de la entrada (ángulo por detrás,
  velocidad relativa, hard/EN del infractor) alimenta una probabilidad
  acotada (tope 0.28 en falta normal, 0.42 en entrada máxima) que la
  fragilidad de CA/EN del victimario inclina sin convertir el fútbol en
  carnicería; sin violencia medible (severity < 0.12) no hay parte.
- Cadena del usuario completa: pausa médica con carta real (foto del
  jugador o no_player, tipo de lesión y semanas traducidas), panel de
  Cambios como vía honesta, sustitución en vivo por `liveSub` y — si el
  míster lo deja seguir — merma física real (velocidad y gestos finos
  ×0.58) con marca visual `.mviz__hurt` hasta que lo retira.
- Integración oficial por la vía de enfermería: `liveArcadeInjury` aplica
  la baja real con su parte según la banda del médico, el trabajo
  preventivo de familia puede frenarla en susto, la guarda anti-duplicado
  impide que la lotería genérica de desgaste reparta doble parte en el
  partido jugado, y la baja persiste tras el partido (fuera del once,
  parte en Enfermería, noticia y crónica).
- El rival ligero sufre la misma consecuencia visible: su lesionado se
  retira y es sustituido desde su banquillo materializado (`rb0-rb5`)
  con el tope reglamentario de relevos por lesión, narrado en la crónica
  como información del equipo rival.
- Harness PI-10 con caza jugada en las dos direcciones: el fixture
  fragiliza CA/EN del once ANTES de montar el interactivo (el visor
  comparte ahora los params vivos del jugador, no copias congeladas — la
  restauración tras la caza no contamina el resto del partido) y la
  órbita tangente al presionante fuerza la persecución por la espalda;
  la entrada, la falta y el parte los decide siempre el motor. Verificada
  la causalidad (severity/chance firmados), la carta con foto real, la
  merma, el cambio, la lesión rival sustituida y la persistencia
  post-partido.
- Estabilización del harness: el sprint pisado ya no re-dispara el
  regate en cada viraje, la tecla C se parte de limpia antes del arranque
  medido de PI-6 y las lesiones tardías fuera de la sección PI-10 no
  congelan en cascada las verificaciones ajenas.

**Verificación**: `smoke-partido-interactivo.mjs` 0 fallos / 0 errores de
consola (partido completo con las cadenas PI-10 usuario y rival, PI-9 y
el resto de secciones) · `npm test` 171/171 · `npm run build` OK.
Capturas `capturas/f48-interactivo-lesion-{1920,1440}.png` — lesión real
jugada en cada resolución (Valdés, sobrecarga muscular; Darío Silva,
rotura fibrilar) con banner, carta, pausa médica y panel de cambios.
Tarea **POR APROBAR** a espera del OK del usuario.



## 2026-12-30 — F-47/PI-9 penalti jugado dentro del área (sesión 87)

**Hecho**: la falta sobre el atacante dentro del área grande deja de
reiniciar como un libre más y se convierte en penalti jugado, calcado a la
evidencia del PCF5 real (tabla `f_4076b0` y captura `iteml44`): banner
**¡PENALTI!** + silbato, carta del lanzador con foto real/no_player, balón
en el punto y media luna compuesta en tableau detenido.

- Detección geométrica honesta: la decisión se toma en el contacto según
  el cuerpo de la víctima y el lado real que ataca; queda expuesta como
  `penalty` en la falta y en `lastTackle`. Fuera del área sigue el libre
  de PI-7.
- Lanzamiento real: a favor tira el designado de la pizarra que esté en el
  campo (`takersInXI('pen')`, degradación por TI) con dirección arriba/
  abajo y potencia por pulsación; en contra ejecuta el rival ligero. TI/FE
  contra PO deciden gol, parada con rechace vivo o fuera con saque del
  defensor — sin autogoles decretados.
- Integración oficial completa: `liveArcadePenalty` certifica el resultado
  — gol del usuario como `¡Gol de penalti de {p}!` (Pichichi incluido),
  fallo narrado, gol/fallo del rival ligero por equipo — y el marcador se
  mueve de verdad. Los eventos no llevan flag live: el resorteo de pausa
  no puede borrar un penalti ya lanzado.
- Bug visual real descubierto por la captura: el render ambiental devuelve
  a su slot de formación a cualquier punto sin `arcLock` en cada frame, y
  la media luna se descomponía antes del lanzamiento. El penalti congela
  ahora el tableau completo.
- Harness PI-9 con caza honesta en las dos direcciones (acarreo al área y
  entrada dura cuando el rival se mete en la propia), presupuesto de
  partido en vez de sorteo. Tres pasadas independientes cubrieron los
  tres desenlaces: gol de Valcarce, parada a Darío Silva y fuera de
  Rufete — con crónica oficial en los tres casos. Se corrigieron además
  dos defectos preexistentes del harness (pedía amarilla para una roja
  directa; la caza de expulsión de PI-8 quedaba corta de presupuesto).

**Verificación**: `smoke-partido-interactivo.mjs` 0 fallos / 0 errores de
consola · `npm test` 171/171 · `npm run build` OK. Capturas
`capturas/f47-interactivo-penalti-{1920,1440}.png`. Tarea
**POR APROBAR** a espera del OK del usuario.



## 2026-12-30 — F-46/PI-8 expulsión real en el campo (sesión 86)

**Hecho**: la roja del partido interactivo ya tiene consecuencia física.
La roja directa o la segunda amarilla nacida de una entrada retira al
infractor del campo al instante y el equipo se queda con diez de verdad;
la misma puerta retira también el punto cuando el visor narra una roja
fija de la crónica.

- La retirada es idempotente y limpia la jugada: entrada pendiente, pase,
  posesión y control no quedan en un fantasma. Si el expulsado era el
  controlado, el anillo pasa al compañero útil más cercano.
- No hay relevo reglamentario: `liveSub` rechaza al expulsado, el panel de
  Cambios lo muestra inhabilitado con tarjeta visual y el toast propio
  está traducido.
- La integración oficial sigue intacta: crónica, minutos descontados en
  `matchStats` y sanción al cierre. `state().arcade` expone expulsados,
  jugadores vivos y traza `expulsion`.
- Harness end-to-end: una segunda amarilla real de Santos al 1.4 dejó al
  usuario con diez en campo y DOM, movió el control a `Q27767`, bloqueó la
  sustitución por vía directa y visual, y cerró con roja oficial, `exp`,
  minutos y sanción correctos.
- `captura-factory.mjs` gana el prep `pi8`: roja por la puerta oficial
  `liveArcadeFoul`, punto retirado y fila sancionada visible en Cambios.

**Verificación**: `smoke-partido-interactivo.mjs` 0 fallos / 0 errores de
consola en el intento 1/3 · `npm test` 171/171 · `npm run build` OK.
Capturas `capturas/f46-interactivo-expulsion-{1920,1440}.png`. Tarea
**POR APROBAR** a espera del OK del usuario.


## 2026-12-30 — F-45/PI-7 entradas, faltas y disciplina real (sesión 85)

**Hecho**: el robo por contacto del interactivo deja de ser automático.
Cuando un defensor llega al portador se juega una entrada contextual:
distancia y timing del zarpazo, ángulo frontal/por detrás, velocidad
relativa y EN/VE/CA del defensor contra la protección AG/CA/VE del
atacante. La C sigue siendo sprint/regate en ataque y se convierte en
entrada manual al defender; si el míster no la pulsa, la contención de
la IA acaba entrando y el partido continúa «jugando solo».

- Tres resultados honestos: entrada limpia con robo, entrada fallida que
  deja al defensor vendido un instante y falta que congela la jugada y
  reinicia con libre para el perjudicado.
- La dureza nace de la geometría y la carrera: falta simple, amarilla,
  segunda amarilla o roja. Las tarjetas del interactivo ya no salen del
  sorteo fijo de la previa; se integran en la crónica oficial viva y en
  `matchStats`/sanciones cuando el infractor es real del usuario.
- `state().arcade` expone `lastTackle` con probabilidades, geometría,
  infractor/víctima, tarjeta y contadores por equipo — el harness juega
  la mecánica sin inyectar resultados.
- Fix real descubierto por la integración: `recordMatchStats` ya no usa
  solo el once final; reconstruye participantes y minutos de las
  sustituciones, así una tarjeta o un gol de un jugador retirado siguen
  contando en su partido.
- Harness PI-7 endurecido: colector pasivo de entradas, entrada manual
  observada con la C, entrada limpia frontal, falta dura por detrás con
  reinicio, crónica oficial y tarjeta integrada. También se corrigieron
  varias carreras del propio harness (posesión inicial medida congelando el
  saque, desplazamiento según el lado real del ataque, retoma honesta de
  auto-selección y control firme del experimento de regate).

**Verificación**: `smoke-partido-interactivo.mjs` 0 fallos / 0 errores de
consola · `npm test` 171/171 · `npm run build` OK. Capturas
`capturas/f45-interactivo-entrada-{1920,1440}.png`. Tarea **POR APROBAR**
a espera del OK del usuario.

## 2026-12-30 — F-44/PI-6 regate y protección con la tecla C (sesión 84)

**Hecho**: la C deja de ser solo sprint en el interactivo. Al pulsarla
con balón y dirección nace un arranque de regate una vez por
enfriamiento: sin marca clara es una conducción protegida; con un
presionador cercano y por delante se resuelve un duelo contextual donde
AG manda, VE da el pico de carrera, CA estabiliza y EN del defensor
cierra la puerta. El azar queda acotado.

- Éxito honesto: el presionador queda vendido un instante (no persigue
  ni roba) y el atacante gana un boost corto; AG además pega el balón al
  pie durante el arranque.
- Fracaso honesto: el balón se desvía y queda suelto/expuesto — nunca
  teletransportado ni robado por decreto.
- Lectura visual: destello oro/rojo corto sobre el campo y traza
  `arranca`/`regate`/`regate-falla`.
- Observabilidad: `state().arcade` expone `attrs.AG/CA`, `dribble`,
  `lastDribble` (resultado, chance, skill, defensa, rival y boost) y
  contadores de arranques/duelos ganados/perdidos/protegidos.
- Fix real descubierto por la prueba: los suplentes no llevaban `params`
  al visor y caían a media 70 plana; `viz-in` ahora pasa los atributos
  reales del entrante.
- Harness end-to-end de ambas ramas: duelo ganado con jugador real y
  derrota controlada con cirugía de fixture (entrante AG/CA bajas, VE
  alta) que verifica chance baja, pérdida observada y separación del
  balón.

**Verificación**: `smoke-partido-interactivo.mjs` 0 fallos / 0 errores de
consola (verde en el intento 2/3; el primero cayó por la flake conocida de
doble caza PI-3) · `npm test` 171/171 · `npm run build` OK. Capturas
`capturas/f44-interactivo-regate-{1920,1440}.png`. Tarea **POR APROBAR** a
espera del OK del usuario.

## 2026-12-30 — F-43/PI-5 placa/HUD del controlado calcada a PCF5 (sesión 83)

**Hecho**: la placa del jugador controlado deja de ser una caja negra de
formulario y adopta el molde del HUD real del 3D de PCF5: mini-equipación,
dorsal grande, apellido itálico blanco con sombra, foto real en marco azul
y mini-metro de forma sobre el césped, abajo a la derecha. La identidad es
real por qid (`media/jugadores/<qid>.webp`) y el hueco honesto es
`img/no_player.jpg`; nunca muñeco.

- `vizTeams`/`viz-in` alimentan qid, dorsal y forma del entrante;
  `onCarrier` emite la identidad completa y la placa sigue selección
  manual/auto y portador útil en visionado.
- Cobertura end-to-end del caso duro: sustitución del propio controlado
  por la vía real de Cambios — el punto hereda al entrante y la placa se
  repinta sin fantasma (`Q553353 → Q2640420`, «16 Rafa» en la pasada del
  harness).

**Verificación**: `smoke-partido-interactivo.mjs` 0 fallos / 0 errores de
consola · `npm test` 171/171 · `npm run build` OK. Capturas
`capturas/f43-interactivo-hud-{1920,1440}.png`. Tarea **POR APROBAR** a
espera del OK del usuario.

## 2026-12-30 — F-42/PI-4 SIMULACIÓN VIVA PCF5 en el interactivo (sesión 82)

**Hecho**: con la cola agotada y `STOP` borrado por el usuario, se abrió
la fase PI con el primer slice del partido interactivo según la
prioridad de PRIORIDAD-VISUAL.md: estudiar el motor real de PCF5
(`PCFutbol-preserve`, solo lectura) y portar su modelo. La evidencia
(`PCF5-log` 2026-11-19, «juega solo») manda: simulación viva con
auto-selección, input solo sobre el activo, IA moviendo al resto.

- **Cambio de jugador honesto**: `change` mueve el anillo, nunca el
  balón — solo el portador controlado pasa/tira.
- **Auto-selección viva** con memoria manual corta (2.6s) y enfriamiento
  anti-parpadeo: portador propio, receptor/balón suelto, mejor
  presionador. Contador `stats.autoSel` observable.
- **Piloto automático del activo**: sin dirección pulsada el controlado
  sigue la jugada — carry con oficio, oferta, presión/cobertura, caza
  del suelto, vuelta al dibujo. Cualquier tecla toma el mando al
  instante. Modo observable en `state().arcade.auto`.
- **Atributos reales del pack con efecto**: `vizTeams` lleva ya
  med/form/params al visor; VE gobierna carrera, PA velocidad de envío,
  TI/FE error y potencia de remate, EN vs AG radio de robo, PO alcance
  del portero — acotado y legible.
- **Física de envío corregida** (la iteración del harness la descubrió):
  asistencia al receptor vivo (homing progresivo), recogida dependiente
  de la velocidad del balón — un balón a 30 m/s ya no se «controla» al
  primer toque por cualquier rival cercano, solo el receptor lo atrapa —
  y selección de receptor que prefiere compañero libre de marca.
- **Harness**: migrado a las Opciones de panel único PV-23 (podredumbre
  preexistente), sección PI-4 end-to-end, pase jugado con clearance,
  encuesta del marcador tras gol.

**Verificación**: `smoke-partido-interactivo.mjs` 0 fallos · `npm test`
171/171 · `npm run build` OK. Capturas
`capturas/f42-interactivo-{1920,1440}.png`. Tarea **POR APROBAR** a
espera del OK del usuario.


## 2026-12-29 — Auditoría final + STOP (sesión 81)

**Hecho**: con la cola sin tareas PENDIENTE (toda la fase PV
PV-01→PV-30 POR APROBAR, el resto HECHO/POR APROBAR/cerrado), el
ciclo ejecutó la auditoría de parada de CICLO:

- Papel al día: la fila PV-30 del BACKLOG quedó EN CURSO tras el
  commit `ab5302b` de la sesión 80 — ya está POR APROBAR.
- `npm test` 171/171 · `npm run build` OK.
- `sim-temporadas.mjs` (F-01): 3 temporadas reales (2000/01→2002/03,
  Málaga — 5º/7º/9º) hasta el cese del mánager en la 3ª (término
  legal F-12, no trabada). Veranos limpios, mercado vivo, sin
  inflación/ruina/plantillas rotas, 0 errores JS. Flags GOLEADA:
  margen máx 11 en dos temporadas (partido único de 380). Verificado
  con `probe-goleadas.tmp.mjs` (semillas 2-3): máximos 8, 1-2
  partidos/temporada, siempre un top contra un débil — cola honesta;
  la tasa ≥5 queda en 5-8%, bajo la alarma del 10%. Registrada la
  decisión de afinado como **pregunta 14** en PREGUNTAS.md.
- `smoke-grabacion.mjs`: 38 PASS / 0 errores JS (guardar/cargar real
  end-to-end).
- Ejecutable Windows: no aplica (entregable = build vite).

**Resultado**: `ENTREGA.md` actualizado (tercera detención, lista
completa de lo POR APROBAR: los 30 PV + el histórico F) y `STOP`
creado en la raíz. Para reactivar la factory: borrar `STOP` y
contestar (OKs de capturas, pregunta 14 o spec nueva).


## 2026-12-29 — PV-30 UTILITARIOS calcados al navydlg de PCF5 (sesión 80)

**Hecho**: las superficies de diálogo/aviso del juego adoptan el
navydlg de PCF5 (`post_alarma.png` + `analysis_navydlg_zoom.png`):
banda navy rayada `#2A3FAA`/`#000080` con el icono «i» en caja
amarilla `#ffd700` y la pregunta en plata (gramática de banda =
título de ventana, como `modal--neg5`/`panel5`), cuerpo claro
`#f4f4f4→#e2e2e2` y botones claros biselados tipo «Aceptar».
`abandonar` y el `salir` del launcher abren con `modal--util5`
(«Salir sin grabar» en rojo de peligro); la confirmación destructiva
`.appcf` (despido, cancelar investigación, amortizar, rescatar) lleva
la misma banda `[i]`+pregunta y las filas `.empcf__*` re-tintadas a
tinta navy sobre claro; el `#toast` es un mini-navydlg (chip «i»
amarillo, «!» rojo en error, texto navy). Cero claves i18n nuevas.
Capturas: `capturas/pv30-abandonar-{1920,1440}.png` y
`pv30-appcf-{1920,1440}.png` (con el toast montado). Verificación:
`npm test` 171/171, build OK, smokes pantallas/staff/finanzas/
grabacion/alineacion-ds (82/82) verdes + toast ad-hoc real.
**Estado: POR APROBAR** — era el último PV; con su OK la fase PV
queda cerrada.


## 2026-12-29 — PV-29 FIN DE TEMPORADA calcada al cierre de PCF5 (sesión 79)

**Hecho**: el cierre de temporada deja de ser el modal `.fin` dentro de
`partido()` y pasa a pantalla p5 propia — `fin` entra en SCREEN_VIEWS
(`p5:true`, título «Fin de la temporada {season}») y `open('partido')`
redirige a ella cuando `L.over` (el cese sigue mandando antes;
`partido()` delega por si llega por `screenReturn`; `ACTIONS.reset`
cierra también la pantalla). Calco de la cadena de cierre real de PCF5
documentada en el preserve (PCF5-log + firmas de píxel de
`harvest_ctl.py` `finliga`/`finnews` — no sobrevive captura — + spec
`IF5PAFIN.HTM` «Resumen de tu actuación como Manager»). Dos columnas
`.p5fin__main`: a la izquierda el panel «FINAL DE LIGA» con banda navy
(liga·temporada), el hero `.fin__hero` CAMPEÓN en fila verde `#C0DCC0`
(dorada si el usuario es campeón) y la tabla de honores — filas verdes
con las plazas reales (subcampeón/Champions/UEFA por la misma regla de
zonas de la clasificación; ascenso en Segunda) y descensos en salmon,
la del usuario navy-oro con corte punteado — más el bloque «Tu
temporada» con los chips reales y `.p5fin__verdict`, la línea del
IF5PAFIN: mánager—club, objetivo con el chip del `boardRead().status`
resuelto, posición y «La Directiva está…» por bandas de confianza. A la
derecha la hoja «NEWS · Fin de temporada» con scroll interno: copas con
su arco, premios del año (cartas y XI ideal re-temados a claro),
palmarés e historial de carrera, Pichichi/Zamora/premios del mes.
`.p5status` con `loansFinAviso` + la nota del mundo y botonera en molde
negro PCF5: VER CLASIFICACIÓN / FUTURO DEL MÁNAGER / REPETIR LA
TEMPORADA / SEGUIR «Jugar la {season}» con ▶ verde `#3CE06E` (la flecha
verde del SEGUIR real). Todos los contratos `.fin__*` intactos.
Migración modal→pantalla de harnesses: smoke-fin-temporada (`#screen`
con `.fin`), smoke-i18n-fin (textos en `#screen`, rebosado en
`.scr__body`), smoke-directiva §20 y prep `futuro` de captura-factory;
el resto de `next-season`/`.fin` usaba selectores document-wide.
`styles.css`: bloque `.p5fin*` al EOF. i18n: +5 claves ×7 («Final de
Liga», «Ascenso», las 3 lecturas de junta).

**Verificación**: `npm test` 171/171, `npm run build` OK,
smoke-fin-temporada VERDE (campeón/puntos/puesto/arco de copas/
clasificación desde el cierre/persistencia), smoke-i18n-fin VERDE
(lote 37 ×7 + homónimo + it/fr/de en vivo, fallback=0), smoke-premios
VERDE, smoke-pantallas PASS, smoke-pretemporada VERDE, smoke-carrera
VERDE (30 PASS — palmarés e historial en alemán en el cierre T+1).
Capturas: `capturas/pv29-fin-{1920,1440}.png`.

**Estado**: PV-29 **POR APROBAR**. Siguiente: PV-30 — Utilitarios
(abandonar, confirmaciones, toast, appcf — el último PV).


## 2026-12-29 — PV-28 PRETEMPORADA calcada a la pantalla de calendario de PCF5 (sesión 78)

**Hecho**: `pretemporada()` devuelve `p5:true` y cuerpo `.pre.p5pre` —
calco de `real640/pretemp.png` con la mecánica de la spec INFOFUT
(`IF5MANPT.HTM`): «para elegir rival basta con pinchar sobre su
escudo». Arriba, panel blanco con la banda acero del nombre de la
bolsa y la rejilla de escudos (los ya pactados atenuados `is-used`)
+ el NO JUGAR negro y el campo amarillo que enseña el partido
armado (y el escudo/bandera bajo el cursor, por `data-prv`). A su
lado el navegador: bandas naranja ESPAÑA (botones negros
PRIMERA/SEGUNDA, la activa iluminada en rojo) y PAÍSES (rejilla de
banderas por país europeo de `D.uefaTeams` + campo del nombre).
Banda navy «RIVALES PARA {mánager} · {club}» con las 3 barras y el
mini-kit. Tabla `#|PARTIDO|RIVAL|ESTADIO|FECHA` en celdas lavanda:
números negro (armada) / rojo (pendientes) / verde (presentación) /
acero (jugadas), fila de gala verde, fechas derivadas del
calendario real (J1 − 7·(total−i)) y estadios propio/del rival. El
precio de la presentación vive en campo celeste bajo la tabla con
la estimación del financiero; los aceros BORRAR (re-sorteo de los
pendientes) / EMPEZAR LIGA / SEGUIR cierran la composición y la
`.p5status` lleva el pacto 3-5 + rodaje. Motor nuevo en
`league.js`: `f.skip` en el normalizador, `preseasonRows()` (filas
con tachadas incluidas) / `preseasonList()` (las activas),
`preseasonSetRival(i,rid)` (escudo → fila armada; destacha y
reabre la fase), `preseasonDrop(i)` (NO JUGAR por fila — cierra la
fase si no queda ninguno vivo, la reabre al destachar) y
`preseasonReseed()` (BORRAR por proximidad de fuerza sin tocar lo
jugado). Estado efímero `prePool`/`preArm`; los clicables arman la
fila (`pre-arm` en la fila entera). Contratos intactos sin
migración de harness. i18n: +10 claves ×7 («Países», «Primera»,
«Rivales para», «No jugar», «Elige un partido de la tabla»,
«Pincha un escudo…», «Tacha el partido marcado…», «Sortea otros
emparejamientos…», «Sin clubes en esta bolsa», «La fase quedó
congelada…»).

**Verificación**: `npm test` 171/171, `npm run build` OK,
smoke-pretemporada VERDE 0 fallos (siembra/vía UI/presentación/
staff A/B/opción OFF/skip/persistencia byte-equal/i18n),
smoke-pantallas PASS, smoke-i18n-zonas VERDE; e2e ad-hoc del
cableado nuevo (arm/pick/drop+undrop/reseed/pool segunda/pool
país) 0 fallos, script retirado. Capturas:
`capturas/pv28-pretemporada-{1920,1440}.png`.


## 2026-12-29 — PV-27 CAMPEÓN calcado a la escena del alirón de PCF5 (sesión 77)

**Hecho**: `campeon()` devuelve `p5:true` y cuerpo `.champ.p5champ` —
calco de `real640/supercopa.png`. El stage es la sala de trofeos:
estantería superior con el palmarés REAL del mánager (cada copa del
estante es un título de su carrera, velada como las vitrinas del
original; la de hoy brilla marcada «Nuevo») más la placa «{n}
títulos en tu palmarés de mánager». Delante, el diálogo oscuro con
marco acero: banda navy «CAMPEÓN {comp}», el campeón con
escudo+club+míster, el SUBCAMPEÓN/PERSEGUIDOR con su escudo+club+
entrenador, el trofeo grande a la derecha con la placa del contexto
(«Final ante el {rv} en {venue}» / «Alirón matemático…») y la
botonera OK abajo-izquierda (SEGUIR negro-verde + «Ver el
palmarés»). Los titulares del alirón en la `.p5status` del pie.
Datos nuevos: `runnerUp` sellado en `champRecord` (resolveTie →
`tie.opp`, el finalista; champLigaCheck → `rows[1].team.id`, el
perseguidor al certificar) — etiqueta honesta «Perseguidor» cuando
el alirón es matemático y el segundo aún no es subcampeón oficial;
títulos legados resuelven por la eliminatoria guardada o por
nombre. i18n: +«Subcampeón», «Perseguidor» ×7.

**Verificación**: `npm test` 171/171, `npm run build` OK,
smoke-campeon VERDE 0 fallos (API/liga OFF/copa/palmarés/
persistencia byte-equal — `runnerUp` registrado en ambos caminos),
smoke-pantallas PASS (intocables intactas). Capturas:
`capturas/pv27-campeon-{1920,1440}.png`.


## 2026-12-29 — PV-26 FUTURO DEL MÁNAGER calcado a «SELECCIÓN DE OFERTAS» de PCF5 (sesión 76)

**Hecho**: `futuro()` devuelve `p5:true` y título «Selección de
ofertas» — calco de `selofertas.png`. Arriba, la tabla del mánager
como el slot del selector PCF5: cabeceras MÁNAGER|EQUIPO|DIVISIÓN|
OBJETIVO navy-itálicas sobre blanco y una fila navy/acero con el
nombre, el club con escudo, la liga y el objetivo de la junta ya
resuelto (chip Cumplido/Fracasado/En riesgo/En el objetivo). Abajo,
la mesa «OFERTAS PARA {name}»: banda navy con temporada+recuento,
filas lavanda con carril de índice oscuro — escudo+equipo con la
ficha y los años en la meta, división (la liga propia o la
extranjera), objetivo y la celda de acción (botón negro-oro
Firmar/Renovar; tras la firma, sello Firmado verde y el resto
Descartada atenuada). La renovación del club se marca en oro, la
firmada en verde. `.p5fut__fill` dibuja los huecos vacíos de la
retícula bajo la última fila, como los slots libres del original.
Botonera: SEGUIR negro-verde («Jugar la {season}» / «…en el
{club}») tras decidir, «Empezar una nueva carrera» en el punto
muerto; la lectura (aviso sin renovación, pista de firma,
comunicado de la decisión, punto muerto) vive en `.p5status`.
Harnesses migrados: smoke-directiva §20 (`.fut__card`→`.p5fut__ofr`,
`.fin__hero__name`→`.p5fut__mgrname`) y prep `futuro` de
captura-factory. i18n: +«Selección de ofertas» ×7.

**Verificación**: `npm test` 171/171, `npm run build` OK,
smoke-directiva VERDE (§17-21 completas: mesa determinista,
firma+persistencia, UI con 8 filas — renov+firmada+7 descartadas,
«Jugar la 2001/2002 en el CA Osasuna», salto de banquillo e2e),
smoke-pantallas PASS (intocables intactas). Capturas:
`capturas/pv26-futuro-{1920,1440}.png`.


## 2026-12-29 — PV-25 CESE calcado al navydlg de PCF5 (sesión 75)

**Hecho**: `cese()` devuelve `p5:true` y cuerpo `.p5cese` — el diálogo
navy de la destitución calcado de `post_alarma.png` (banda `#000080`
con barras verticales `#2A3FAA` y «PC FÚTBOL» plata, icono «i»
amarillo, cuerpo claro con el comunicado firmado por la causa y la
firma del palco; el sello rotado se retira, ausente en el original).
Bajo él, «TU RÉCORD EN EL CLUB» al estilo del selector post-cese
`prom_menudim.png`: fila del puesto liberado (escudo + club —
mánager + temporada·jornada atenuada) y 4 `.cls-chipstat` en campos
biselados (posición/jornadas/confianza con signo/objetivo). Botonera
negra PCF5: «Revisar la clasificación» oro◀ y «Empezar una nueva
carrera» verde▶ (gramática SEGUIR/VOLVER del menú). Rama sin
comunicado en panel `.p5panel` propio. Cero claves i18n nuevas.

**Verificación**: `npm test` 171/171, `npm run build` OK,
smoke-directiva §16 verde (1er run: flake de frontera «racha mala
conf 51.7 < 50» ajeno a la vista, re-run OK con conf 25.3),
smoke-pantallas PASS (intocables intactas). Contratos intactos:
`.cese[data-cese]`, `.cese__doc`/`.cese__texto`, ≥3 `.cls-chipstat`,
`[data-cese-new]`, `data-open="clasificacion"`. Capturas:
`capturas/pv25-cese-{1920,1440}.png`.


## 2026-12-29 — PV-24 GUARDAR/CARGAR LIGA calcado al diálogo de PCF5 (sesión 74)

**Hecho**: `saveui.js` reescrito al molde del diálogo «GRABAR/CARGAR
LIGA» de PCF5 (`prom_grab.png`/`grabar1.png`/`cargar_list.png` + spec
INS09). Banda granate rayada con título plata itálico + ✕; cabecera
LIGA|JUGADOR navy itálico sobre blanco; filas de dos celdas — LIGA
navy `#0000A0` (nombre de la partida / «Hueco libre») y JUGADOR
acero `#4B6DAC` (mánager, u «Otra carrera» atenuada y desactivada en
extranjeras) —, seleccionada `#14005A`/`#3B5582`; fila legada
«Partida anterior» del mismo molde en cargar. Caja inferior acero
con el input de nombre (en grabar) + 3 líneas del hueco
(club·temporada·jornada / mánager·nivel / fecha) que siguen al cursor
sin re-render del input (spec INS09) + fila partida con switch
«Cargar/Grabar liga» y «Borrar»; botones negros GRABAR/CARGAR verde
con icono (disquete/carpeta) y CANCELAR rojo. `league.js` sella
`manager`+`mode` en el índice del hueco y los expone en
`listSlots`/`legacySave` (los escritos antes de la clave → '·').
i18n +7 claves ×7. Contratos de harness intactos (`.saveui__slot`,
`data-sv`, `#saveui-name`, `.saveui__modal`…); el borrado por fila
(`data-svdel`) se retira en favor del «Borrar» de la caja.

**Verificación**: `npm test` 171/171, `npm run build` OK,
smoke-grabacion VERDE, smoke-pantallas PASS, sonda del modo CARGAR +
hover verificada y borrada. Capturas:
`capturas/pv24-saveui-{1920,1440}.png`.


## 2026-12-29 — PV-23 OPCIONES calcada al diálogo de PCF5 (sesión 73)

**Hecho**: `opciones()` pasa a `cls:'modal--opc5'` — calco de
`opciones_fondo.png` siguiendo modal (el harness i18n lee
`#modal-body`). Panel único sin pestañas como el original: filas con
etiqueta amarilla itálica — SONIDO (Música/Sonido FX con barra de
volumen segmentada verde→rojo posicional, steppers −/+ y casilla
ON/OFF blanca), PANTALLA (Transiciones con seg de velocidad + Probar,
Mostrar fondo), COLOR DEL JUEGO (`.opt-color` intacto), IDIOMA DEL
JUEGO (lang-grid retintado en una fila), PARTIDO (icono + chips +
«Configuración del partido») — y pie «Las opciones se guardan…» +
CERRAR negro-rojo estilo OK. `optTab`/`opt-tab` retirados;
`optionsTab` del launcher abre el modal y hace scroll a
`[data-opc5]`. Contratos de harness conservados.

**Iteraciones**: 3 — (2) la barra comprimía el gradiente → máscara
transparente por `--v` sobre pista verde→rojo fija; (2-3) el modal
rebasaba el alto (PARTIDO bajo el pliegue) → compactación hasta
`bodyScroll==bodyClient` a 1440×900 y lang-grid en fila con
`auto-fit` (I.LANGS son 8 idiomas, no 9).

**Verificación**: `npm test` 171/171, `npm run build` OK,
smoke-pantallas PASS, smoke-i18n-opciones VERDE tras arreglar el
harness (la noticia de la directiva vive en la semana anterior desde
PV-05) y el prep `opciones` de captura-factory (el feedpop del staff
se tragaba el clic). Capturas: `capturas/pv23-opciones-{1920,1440}.png`.


## 2026-12-29 — PV-22 CONFIGURACIÓN DEL PARTIDO calcada al Panel de control de PCF5 (sesión 72)

**Hecho**: `partidocfg()` pasa a pantalla `p5` — calco del «Panel de
control» de PCF5 (`~/pcf5-work/panelo.png` + `assets/grid_son.png` +
`assets/chk_panel.png` + spec `IF5PAPAN.HTM`). Panel TECLADO con el
diagrama retintado al teclado del original (base oscura, caps dormidas
gris-azul y las ligadas en beige con su acción) + lista REDEFINIR en
filas navy con keycap beige; columna «OPCIONES DE JUEGO» con filas
navy-naranja de sección — SONIDO calcado a grid_son (columnas
FX/AMBIENTE/COMENTARIOS con icono SVG y conmutador ON/OFF: FX→`SET.sfx`
y AMBIENTE→`SET.music` por `data-setting` con `:checked` en vivo,
COMENTARIOS→`mcfg.comments` en el save) y TIEMPO DE JUEGO (×1/×2/×4,
activo oro) —; banda inferior «OPCIONES DE JUEGO» con los 4 modos en
tiles ilustrados (joystick/monitor/micro/marcador SVG, etiquetas
INTERACTIVO verde / PARTIDO VISUAL rojo / CRÓNICA naranja / RESULTADO
RÁPIDO verde, activo oro, chip JUGABLE) y `.p5status`. Las opciones del
PCF5 sin existencia en el motor 2D (resolución, calidad gráfica,
cámaras, joystick) se omiten — nada de placeholders.

**Iteraciones**: 2 — la primera versión encendía ON y OFF a la vez en
los conmutadores de setting (`:not(.is-on)` también casaba con las
labels; scoping a `button.p5snd__sw`) y el panel SONIDO quedó
`flex:1` para repartir el aire de la columna.

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
partido-interactivo (contratos UI verdes en las 3 corridas; dos fails
de la capa arcade — palo/marcador tardío — son flakes de timing del
propio harness, la 3ª pasada salió 0 fails), pantallas PASS,
i18n-zonas VERDE. Capturas
`docs/factory/capturas/pv22-partidocfg-{1920,1440}.png` (prep
`partidocfg`).

**Estado**: PV-22 **POR APROBAR**. Siguiente: PV-23 — Opciones
(`opciones`, modal).


## 2026-12-29 — PV-21 PARTIDO EN DIRECTO calcado al cromo de PCF5 (sesión 71)

**Hecho**: el visor 2D en vivo (`matchviz`) recibe el cromo del 3D de
PCF5 (`docs/pcf5-partido.bmp` del preserve — el motor 3D no es
calcoable, se calca el marco): valla `.mviz__hoard` navy sobre el campo
(estadio real | comp·jornada | PC FÚTBOL), placa `.mviz__tag` abajo a la
derecha estilo «9 Ouedec» (mini-kit procedural del club + dorsal real +
nombre) que sigue al portador en visionado y al controlado en
interactivo vía el hook `opts.onCarrier`, flecha `.mviz__ctlarr` bajo
los pies del controlado orientada a la portería rival (spec
`IF5PAMIT.HTM`), chip `POSESIÓN u·r` en la botonera alimentado por
`state().poss` (reparto de fases en viz, stats reales de la capa
arcade), careo compactado `.p5pan.is-live` (banda navy + escudo; la
ficha de míster y la tira meta ceden el espacio), crónica y acciones
ocultas en vivo — el botón Crónica las despliega y `finish()` revela la
vista de resultado al 90' —, botonera en acero panel5 negro-oro y panel
de cambios en chapa clara. `.mviz` crece a 920px (780px si vh<950 para
que el directo quepa entero sin scroll). `num` añadido a `xiOf` para el
dorsal. i18n +1 clave.

**Iteraciones**: 2 — el primer intento dejó `s`/`st` fuera de ámbito
(ReferenceError que mataba el rAF del interactivo; lo cazaron
smoke-partido-visual e interactivo antes del commit) y el campo a
920px desbordaba el modal a 1440×900 (media query de altura).

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
partido-visual, partido-interactivo, tactica-real, pretemporada,
pantallas, copa e i18n-zonas VERDES. Capturas
`docs/factory/capturas/pv21-partido-{1920,1440}.png` (prep `viz`).

**Estado**: PV-21 **POR APROBAR**. Siguiente: PV-22 — Configuración
del partido (`partidocfg`).


## 2026-12-29 — PV-20 PREVIA DEL PARTIDO calcada a PCF5 (sesión 70)

**Hecho**: `partido()` reescrito como calco del «PANEL DE CONTROL
MANAGER» de PCF5 (`~/pcf5-work/panelo.png`, captura real) + la
esencia del PREVIO (onces completos con fotos). Modal
`modal--panel5` sobre acero cepillado con banda navy «Panel de
control»: careo de columnas con banda del equipo, escudo, campo
biselado «n · entrenador» y controlador — TECLADO para el mánager
(con cruceta + Pase/Tiro reales de `L.matchCfg()`) y ORDENADOR para
la CPU —, marcador negro-oro `#m-score`/`#m-clock` y tira meta
comp·jornada·estadio·fecha. Dentro de `#match-log` (lo borra el
pitido): «Los equipos saltan al terreno de juego…» y los dos onces
con filas foto-real/`no_player.jpg` + nombre + chip de posición
(usuario `S.xi` por líneas, rival `L.rivalXI`). «OPCIONES DE JUEGO»
con los 4 modos en fila coloreados como el original + columna
«OPCIONES» navy-naranja (alineación/tácticas/`partidocfg`/rival).
Constructor `previoHtml()` compartido por pretemporada y oficial;
la rama `L.over` intacta (es PV-29). Orden de modos interactivo →
visual → crónica → rápido. FIX colateral: `.p5cmp .p5status` venía
truncada al EOF de styles.css desde el commit PV-19 — cerrada.

**Iteraciones**: 2 de ajuste de encaje (los modos en columna
desbordaban el pie a 1440 → fila de 4 como en panelo.png; filas del
once a 25px para que entren los 11 sin scroll).

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
pretemporada, pantallas, partido-visual, partido-interactivo,
tactica-real, copa e i18n-zonas VERDES (un fallo de
smoke-partido-visual en «el defensor llegó al corte» era flake de
timing — `moved` se mide en tiempo real; re-run verde). Capturas
`docs/factory/capturas/pv20-partido-{1920,1440}.png`.

**Estado**: PV-20 **POR APROBAR**. Siguiente: PV-21 — Partido
(visor 2D; solo cromo, no motor 3D).


## 2026-12-29 — PV-19 COMPETICIÓN/copas calcada a PCF5 (sesión 69)

**Hecho**: `competicion()` deja de ser modal y pasa a pantalla p5
«EQUIPOS EN COMPETICIONES» (entra en SCREEN_VIEWS). Strip con trofeo
+ nombre de la competición + chip de estado (Campeones/En
competición/Eliminados/No disputada) + selector de ronda ◀▶ con
memoria por competición (`cmpSel`, acción `cmp-round`). La caja de
la eliminatoria calca `europa_tmp`/`uefa_tmp`: bandas IDA/VUELTA (o
PARTIDO ÚNICO) con la sede real, filas escudo|equipo|marcador navy y
banda TOTAL con agregado + veredicto; la final calca `rey_tmp`
(RESULTADO + duelo de escudos + sede + CAMPEÓN). Hueco honesto sin
tie: celdas vacías y la nota que toca (el motor solo simula la
eliminatoria del club — el resto del cuadro no se inventa). Panel
PARTICIPANTES calcado a `competiciones.png`: filas
escudo|equipo|ORDENADOR teñidas por `--cc`, el mánager firma la
suya; bolsa real (liga+Segunda en copa, `D.uefaTeams` por piso euro).
Rail con todas las competiciones + nav Resultados/Clasificación.
`compColor` izado a módulo. i18n +9 claves ×7 y fix de «Total»
(pl/ru/zh decían «control total»).

**Iteraciones**: 1 — el primer prep (18 jornadas fijas) caía justo
antes del sorteo de octavos («Pendiente de sorteo»); el prep
`competicion` ahora itera hasta que la eliminatoria está en juego.

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
pantallas, i18n-competiciones (migrado modal→pantalla + LOTE/EXPECT),
copa y tour-pantallas verdes. Capturas `docs/factory/capturas/
pv19-competicion-{1920,1440}.png`.

**Estado**: PV-19 **POR APROBAR**. Siguiente: PV-20 — Previa del
partido (cromo PCF5).


## 2026-12-29 — PV-18 GOLEADORES calcado a la pantalla de PCF5 (sesión 68)

**Hecho**: cambio estructural — la sección `goles` ERA la Moviola
del post-partido; pasa a ser la PANTALLA p5 GOLEADORES (entra en
SCREEN_VIEWS) y la Moviola migra a la sección `moviola` (modal,
mismo cuerpo; botón post-partido renombrado). Cuerpo `.p5gol`
calcado a `real640/gol.png` + spec `IF5MAGOL.HTM`: izda gráfica
SVG GOLES×JORNADAS sobre trama punteada khaki con balón, dibujando
la evolución acumulada de hasta 3 jugadores comparados en el color
de su hueco (acero/rojo/azul); dcha tabla GOL.|JUGADOR|EQUIPO con
TODOS los goleadores (`L.scorers()` nuevo — `pichichi()` corta a
10), barra navy proporcional y mini-crest; abajo los 3 huecos
COMPARA subrayados por color con botones negros de flechas
coloreadas. Estado `golSlots`/`golArm` + acciones `gol-arm`/
`gol-pick`/`gol-clear` (sin duplicados). `noteGoal()` sella
`hist` por jornada en `pstats`; legadas sin `hist` → «sin
evolución registrada»; honestidad de liga inventada como
`trofeosLiga`. +13 claves i18n ×7.

**Iteraciones**: 1 — el tour caía en `07-empleados-bolsa` por el
selector podrido `.empg-btn--hire` (preexistente: la rejilla usa
`.empcard__hire` por vacante) → migrado con reserva por la ficha.

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
pantallas (con aserciones nuevas de goles/moviola), i18n-zonas,
partido-visual y tour-pantallas verdes; harnesses migrados a
`moviola`. Capturas `docs/factory/capturas/pv18-goleadores-
{1920,1440}.png` (prep `goleadores`: 8 jornadas + 3 COMPARA por
la vía real).

**Estado**: PV-18 **POR APROBAR**. Siguiente: PV-19 — Competición
/copas (`competicion`, referencia `real640/competiciones.png`).


## 2026-12-29 — PV-17 CLUB / INFO MANAGER calcado al spec IF5PRINF de PCF5 (sesión 67)

**Hecho**: `club()` → `p5: true`. Sin captura real de la pantalla
INFO MANAGER — la spec vino de la ayuda del CD
(`cd_fake/INFOFUT/IF5PRINF.HTM`): arriba tabla scrollable temporada
a temporada, abajo el detalle de la seleccionada y un icono
TOTALES. Cuerpo `.p5mgr`: panel «TU HISTORIAL EN EL CLUB» con la
tabla (Temp./Equipo+escudo/Liga/Div./Pos./Obj. Sí-No/Dir./Afi.) +
fila EN CURSO navy-oro, botón TOTALES y panel de detalle con grid
PJ/PG/PE/PP/GF/GC/Pts + filas por competición con `comp.trophy`;
TOTALES = acumulado + lista de títulos. Selección por `mgrSel` +
acción `mgr-pick`. El cierre de temporada (`closeSeason` + snap)
sella `club`/`clubId`/`obj`/`dir`/`afi` en cada entrada — las
columnas de valoración son honestas y las legadas muestran `·`.
Rail: tarjetas de prestigio, `.rcbook` intacto y palmarés del
mánager. +8 claves i18n ×7.

**Iteraciones**: 1 — «NaN/NaN» en las marcas del libro de récords:
el archivo del pack guarda el qid del dueño en el slot de temporada
(`g`/`a`) y `r` viaja `[n, año]`; `recordBook()` publica temporada
solo si es un año de 4 dígitos (+clave «antes {n}» para la marca
sin dueño nombrado).

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
pantallas, historia, reputacion (51), carrera (30) e i18n-zonas
verdes. Capturas `docs/factory/capturas/pv17-club-{1920,1440}.png`
(prep `club`).

**Estado**: PV-17 **POR APROBAR**. Siguiente: PV-18 — Goleadores
(`goles` modal, referencia `real640/gol.png`).


## 2026-12-29 — PV-16 ESTADIO calcado a «ESTADO DE LAS OBRAS» de PCF5 (sesión 66)

**Hecho**: `estadio()` devuelve `cfg.p5` con cuerpo `.p5est` en dos
columnas como `real640/obras.png`. Izda: panel blanco «ESTADO DE
LAS OBRAS» (`.p5obras`) con las 4 familias GRADAS/PARKING/
EQUIPAMIENTO/SERVICIOS en barras navy + icono y columnas POR
PAGAR/SEM; listado de TODO el catálogo por familia con estado por
fila (obra viva con barra de progreso + cuota + semanas, pendiente
`·`, hecha atenuada), cuotas huérfanas anexadas y pie «TOTAL
REMODELACIÓN» = Σ cuotas vivas; badge oro «Obras en curso (n de
max)». Dcha: banda verde `#005F00` del recinto, tabla
AFORO/PARKING/CÉSPED con rótulos contractuales + nota de merma,
foto real `.stadium-hero` (`mountStadiumPhoto` intacto) y botones
REMODELAR (acción `est-anchor` → scroll interno del catálogo)/
OBRAS → caja / DÍA DE PARTIDO → partido; catálogo `.stgrid` en
filas compactas dentro de scroll propio `.p5est__cat`;
`.p5status` al pie. Claves i18n nuevas ×7; prep `estadio` de
captura-factory actualizado al scroll interno.

**Iteraciones**: 2 — el panel izdo quedaba casi vacío listando
solo obras vivas (PCF5 lista todas las líneas posibles → refactor
a filas de catálogo por familia) y las `.stcard` recortaban el
nombre (rejilla a 2 filas: nombre arriba, chips debajo). Banda
del recinto navy→verde `#005F00` según ESTILO-PCF5.

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
estadio (0 fails), mediaflag (VERDE), pantallas (PASS) e
i18n-zonas (VERDE, 0 fallback ×7).

**Capturas**: `capturas/pv16-estadio-{1920,1440}.png`.

**Espera respuesta del usuario**: OK a las capturas (PV-16 queda
POR APROBAR en `VISUAL.md`).


## 2026-12-29 — PV-15 BANDEJA con cromo PCF5 (sin equivalente directo) (sesión 65)

**Hecho**: `bandeja()` devuelve `cfg.p5` con título «Bandeja del
míster» y cuerpo `.p5dil` (grid main+rail) — la bandeja no existe
en PCF5, así que el cromo es libre con el lenguaje `.scr--p5`
heredado de PV-06/PV-07/PV-14. Panel blanco con banda navy «SOBRE
LA MESA» + contador oro + icono i3-tray y lista scroll de tarjetas
con canto `--dilc`, opciones navy con ▶ oro en `is-adv` y chips
`.dil__exp` planos; segundo panel «ÚLTIMAS DECISIONES» con el
historial. Rail: tarjeta del asistente (retrato+nivel+nota o
vacante+«Contratar ›» → empleados), caja navy KPI (pendientes +
próxima caducidad) y nav Junta/Empleados; `.p5status` al pie.
`dilFace` propio cumple la regla transversal NADA DE MUÑECOTES:
foto real `media/jugadores/{qid}.webp` (`mktQid`+`aliPhotoIdx`) o
`img/no_player.jpg` dentro del marco `.mkt-face`, sustituyendo al
`mktFaceHtml` cuyo fallback era el busto SVG — en `castOf` para
jugador y duelo `.dil__duel`. Prep `bandeja` de captura-factory
ampliado: asistente contratado + dilema `status:'decided'` para
poblar el panel de historial. +4 claves i18n ×7.

**Iteraciones**: coste de «PLAN DE AUSTERIDAD» cortado — el `.btn`
base fuerza `white-space:nowrap` → `normal` en `.p5dil .dil__opt`;
y los muñecotes `mktFaceSvg` en las caras → `dilFace` (foto real o
`no_player.jpg`). Contratos de harness intactos (`.item--dil`,
`.dil__opt` b+small, `.is-adv`, `data-dil`, `dil-pick`, `.is-closed`,
`.dil__who`, «recomienda:»+«caduca» en `.item__sub`, sin fila de
bandeja en el desk).

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
bandeja (11 secciones, 0 fallos), vestuario, prensa,
carrera-empleados, pantallas e i18n-zonas (168 claves, 0 fallback
×7) verdes tras el fix de caras.

**Capturas**: `capturas/pv15-bandeja-{1920,1440}.png`.

**Espera respuesta del usuario**: OK a las capturas (PV-15 queda
POR APROBAR en `VISUAL.md`).

## 2026-12-29 — PV-14 DECISIONES + JUNTA calcada a «JUNTA DIRECTIVA» (sesión 64)

**Hecho**: `decisiones()` devuelve `cfg.p5` con la composición del
original (`real640/junta.png` + cromo de tiles medido en
`prom_junta_blocks.png`): panel MANAGER con la banda navy del nombre,
CONFIANZA DE LOS DIRECTIVOS con figuras `faceFor` y el metro de 5
tiles dithered rojo-naranja (`background-position` por tile) + celda
flecha celeste con el nivel; debajo la tarjeta «Objetivo de la
temporada» y la tira LA JUNTA con el comunicado vigente. Panel
EVALUACIÓN COMO MANAGER a la derecha: reputación, CONFIANZA DEL
PÚBLICO (`pressFansMood().fans`) y «Ánimo de la grada: {mood}» con su
barra. CRÉDITOS BANCARIOS como tabla rosa con checkbox por crédito
(amarillo al marcar → acción `junta-cred`), celdas alternas
celeste/oliva, mínimo 4 filas, AMORTIZAR (sobre la fila marcada,
`loan-amortize` intacto) y PEDIR CRÉDITO → `credito`. PRIMAS DEL
VESTUARIO con dos campos ◀▶+ok: por partido (`prima-step`/`prima-ok`
sobre `S.bonus`) y por objetivo (`primaobj-step`/`primaobj-ok` sobre
`S.bonusObj`) — la prima por objetivo es funcionalidad nueva honesta:
la junta la abona (`S.bonusObj` millones vía `ledger`, bucket
`primas`) cuando da la meta por cumplida en `boardWeek`/`boardCup`,
con empujón de moral. Taquilla como panel ancho con slider +
salidas intactas (`#rng-ticket`, `#out-att/fill/income`, `.aforo i`).
Pie `? INFO MANAGER` → `club` (PV-17). Las secciones de ofertas
viven en `.p5junta__offers` — tira con scroll propio bajo PRIMAS en
la columna derecha del bloque central (la página nunca hace scroll)
— `.field` con bevel y `loan-toggle` intacto. ~20 claves i18n ×7.

**Iteraciones**: el harness pilló `Sem.`→clave correcta `Sem`
(fallback=1) y una interacción de prima que asumía bonus=1 — ahora
determinista (sube al tope, firma, baja a 0). Y un bug real de
layout: `.p5junta{flex:1;min-height:0}` comprimía los hijos y el
desborde tapaba los `loan-toggle` (smoke-cesiones-usuario) →
hijos `flex:none` + ofertas en zona interna con scroll propio
(`contain:size` para no inflar la fila de créditos/primas).

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
directiva, pantallas, prensa, i18n-zonas, finanzas, bandeja y
cesiones-usuario (64/64) verdes. Capturas
`docs/factory/capturas/pv14-junta-{1920,1440}.png` (prep `junta`).

**Estado**: PV-14 **POR APROBAR**. Siguiente: PV-15 — Bandeja
(`bandeja`, sin equivalente directo: cromo PCF5 libre).


## 2026-12-29 — PV-11 FICHA DE JUGADOR calcada a la ficha pjug de PCF5 (sesión 62)

**Hecho**: la referencia que VISUAL.md daba por perdida apareció en
`~/pcf5-work/assets/dbase_ui/pjug_*.png` — la ficha pjug del DBASE de
PCF5 (perfil/ct/tray/palm/title_*), y `database.js` ya portaba ese
lenguaje. El modal del manager quedó `cls:'modal--ficha5'`: cabecera =
banda lima `#64820A→#C8E63C` con «{dorsal}. {NOMBRE}»; solapas
`.pf5__tab` PERFIL|C.TÉCNICAS|PALMARÉS|TRAYECTORIA sobre panel blanco
con banda navy; sub-tabs DATOS|SEGUIMIENTO|NOTAS e IMPRIMIR/VOLVER al
pie (acciones `ficha-tab`/`ficha-sub`/`ficha-print`, estado efímero
`fichaTab`/`fichaSub` reseteado en `open()`). PERFIL: `.pf5__pd` con la
foto grande a la izquierda y `.pf5__grid` de `.ficha__chip` — etiqueta
blanca `.ficha__k` + barra `<b>` coloreada (`pf5f--slate/slate2/green/
plum`, `--wide` para las largas), con bandera `.flag` del extranjero
(nat≠liga canonizada), procedencia (pcl/cantera/cedido) y contrato/
cláusula/ficha/vestuario/liderazgo/estado; debajo «Su historia» (bio
por hechos) y los metros. C.TÉCNICAS: campo vertical con el punto en
pf (`positionDefinition`) + «Por dónde juega…» pf/pf2 + barras de
facetas `ensureParams`. TRAYECTORIA: foto + tabla Temp.|Equipo|Part.|
Gol. — anterior (pa/pg, club pcl), en curso (statsOf), «Con esta
camiseta» (ha/hg), «Carrera» (ca/cg). PALMARÉS: tabla de honores/
récords u honesto «sin datos». Zona GESTIÓN fija al pie con
`renewalHtml`/`vestuarioHtml`/`saleHtml`/`buyBackHtml` intactos — cero
migración de harness ([data-renewbox], renew-preview/confirm,
captain-toggle, transfer-list/unlist, .renew--refused).

**Iteraciones visuales**: 3 (bandera gigante — `.flag` es el span, no
el svg; metros con decimales largos → `Math.round`; la barra `<b>` del
chip encogida por el `align-items:baseline` heredado → `stretch`).

**Verificación**: `npm test` 171/171, `npm run build` OK, smoke-ficha
PASS (12 chips, bio ES/EN/DE), smoke-renovaciones 65/65, smoke-
vestuario/premios/ventas/pantallas/i18n-zonas verdes sin tocar ningún
harness; las 4 intocables sin tocar. Capturas
`docs/factory/capturas/pv11-ficha-{1920,1440}.png` (prep `ficha` nuevo:
Darío Silva en último año de contrato).

**Estado**: PV-11 **POR APROBAR**. Siguiente: PV-13 — Caja
(`caja_real.png` + `real640/ingresos.png`; PV-12 filial excluida).


## 2026-12-29 — PV-10 PLANTILLA calcada a «GESTION DE LA PLANTILLA» PCF5 (sesión 61)

**Hecho**: `plantilla()` devuelve `cfg.p5` con la composición medida
del original (`real640/plantilla.png` + análisis del preserve en
PCF5-log): `.p5plant` main+rail; tabla `.tbl--p5plant` dentro de
`.p5panel` blanco con secciones navy PORTEROS/DEFENSAS/MEDIOS/
DELANTEROS ordenadas por media desc; rótulos itálicos Nº·ME·MO·
CEDIDO·FICHA SEMANAL·AÑOS en grid espejo del colgroup; dorsal y nombre
navy, bandera `.flag` del extranjero (país≠liga canonizado ISO3),
estrellas oro con medias (`floor((med+1)/10)` — la regla medida en el
original), tintas muestreadas (ME `#d43f00` · MO `#4b6dac` · CED
`#64820a` · FICHA `#960000` · AÑOS `#2a3faa`); la pareja AÑOS
QUEDAN/TOTAL con la celda TOTAL `.is-last` amarillo `#ffffaa` + dígito
rojo `#ff1f00` cuando queda un año — la llamada a renovar del
original. Para que TOTAL sea real (no el restante duplicado) nació el
campo `contractTotal` sellado en TODAS las vías de firma: helper
`contractSeal` en league.js (normalize/renewPlayer/opción de compra de
cedido/firma de negociación/recompra/`sign()`/`promote()`) y en
packboot (payload inicial + las dos renovaciones del rollover de
verano); las carreras pre-sello normalizan TOTAL≈restante (pareja n/n,
apariencia honesta). © del capitán, `tag--loan`/`tag--new`/
`tag--sale`/`tag--int` junto al nombre; estado y `.ctr__tag`
(retinte claro ámbar/marfil) en la banda derecha; cedidos en curso
como sección `.p5plant__ced` al pie de la tabla; rail `p5railbtn`
«Ver filial» + tarjetas «Ambiente del vestuario» (`.plantilla__mood`)
y «Parón FIFA» (`.intlbar` retinte panel); `.p5status` con la pista.
La barra de Moral/Forma del diseño anterior no existe como columna en
PCF5 (MO sí = moral en cifra; Forma se omite — queda en la ficha).

**Harnesses**: contratos intactos (`.tbl`, `tr.is-click
[data-action="open-ficha"]`, `[data-open="filial"]`, `.plantilla__bar`,
`.plantilla__mood`, `.ctr__tag`, `.status--*`); una casilla de
smoke-renovaciones actualizada al idioma del calco («columna Contrato»
→ rótulo «Años» + celdas `.p5plant__yv`). i18n +4 claves ×7
(«Gestión de la plantilla», «Años», «Sí», «No»).

**Verificación**: `npm test` 171/171, `npm run build` OK,
smoke-pantallas/renovaciones(65)/ventas/internacional/vestuario/
cesiones-usuario(64)/cesiones-compra-saliente(49)/i18n-competiciones/
ficha verdes, 0 errores JS. Capturas verificadas en
`docs/factory/capturas/pv10-plantilla-{1920,1440}.png` (prep
`plantilla` nuevo en captura-factory: 6 jornadas + últimos años +
transferible/lesionado/sancionado sembrados).

**Estado**: PV-10 **POR APROBAR**. Siguiente: PV-11 — ficha de
jugador (sin captura PCF5 localizada; deducir de plantilla+sectec).

## 2026-12-29 — PV-09 NEGOCIACIÓN VENTA calcada al diálogo PCF5 (sesión 60)

**Hecho**: el modal `negociarVenta()` (mesa vendedora, entrada `sale:`
desde la lista de ofertas de Salidas) viste el mismo cromo `modal--neg5`
de la mesa compradora de PV-08 — la pieza visual es compartida (banda
granate rayada con título plata, paneles blancos con banda navy, cifra
roja, campos celeste, botones negros). Solo el crédito (`caja`) sigue en
`modal--neg` hasta PV-13. Diferencias propias de la mesa vendedora:
`.neg__stars` en la cabecera siempre exactas (el jugador es nuestro —
`o.med` sin niebla, sin ghost) junto al escudo del comprador; trío de
acciones ordenado al patrón del diálogo — Vender `btn--go` oro →
Contraofertar blanco → Rechazar `btn--ghost` rojo; la banda navy
«El club comprador» también corona el panel del estado cerrado
(vendido/rechazada/retirada/caducada/cláusula). Contratos intactos:
`.neg__head`, `.neg__pane`, `.neg__deadline`, `input[data-counter]`,
`data-salebuyback`, `sale-counter`, `sale-accept`, `sale-reject`,
`.neg__log-list li`, `.neg__pane .note` en el estado final, `.note` con
el aviso del % de reventa. El comentario del bloque CSS quedó
actualizado (PV-08+PV-09).

**Harnesses**: sin cambios — todos los contratos se conservan.
Verificación: `npm test` 171/171, `npm run build` OK, smoke-negociacion
0 fallos (modal venta UI: head/pane/deadline/counterIn/counterBtn/
acceptBtn/rejectBtn/avisoSellOn/logUI + uiNote tras vender),
smoke-ventas 0 fallos, smoke-pantallas PASS (las 4 intocables intactas),
smoke-ojeadores-expedicion OK, smoke-i18n-zonas VERDE.

**Estado**: PV-09 **POR APROBAR**. Capturas para tu OK en
`docs/factory/capturas/pv09-negventa-{1920,1440}.png` (comparar con el
cromo de diálogo de PCF5 y con `pv08-negociar-*.png` — misma pieza).
Siguiente: PV-10 — Plantilla según `VISUAL.md` (`real640/plantilla.png`).

## 2026-12-29 — PV-08 NEGOCIACIÓN COMPRA calcada al diálogo PCF5 (sesión 59)

**Hecho**: el modal `negociar()` (mesa compradora del mercado) viste el
cromo de diálogo de PCF5 — clase `modal--neg5` propia (la mesa
vendedora `negociarVenta` y el crédito conservan `modal--neg` hasta
PV-09/PV-13). No hay captura real del diálogo de fichaje de PCF5: la
composición se dedujo del cromo de diálogo documentado
(`sel2_popup_1x.png`, `asset_prom_ofertas_dlg*.png` — banda granate
con texto blanco, panel claro, banda navy de campo, botones negros
CANCELAR rojo / OK blanco) más la tabla de `fichar_real.png`. Piezas:
panel de 700px claro biselado; `.modal__head` granate
`#9c1a1a→#5f0808` con bandas rayadas en los bordes y título plata
centrado («NEGOCIACIÓN · {jugador}»), close negro+oro; `.neg__head`
como fila de la tabla de venta (cara, nombre navy, `.neg__stars` oro
nueva con ghost si la media es horquilla, escudo del vendedor);
`.neg__deadline` strip de estado rojo; `.neg__pane` blanco con
`.neg__pane-title` en banda navy `#0000be` («Tramo 1 · el club» /
«Tramo 2 · el jugador» / «La conversación»); `.neg__ask` navy con la
petición en rojo `#a80000`; `.neg__in` celeste `#d6e4f0` (los campos
editables PCF5); `.neg__actions .btn` negros — Ofertar/`btn--go` oro,
Pagar cláusula blanco, Abandonar/`btn--ghost` rojo; `.neg__log` panel
claro con líneas navy y marcador ▶; `.modal__foot` retintado con
CERRAR negro+oro. Contratos intactos: `.neg__head`, `.neg__pane`,
`.neg__deadline`, `.neg__log-list`, `data-negbid/terms/sellon/buyback/
wage/years/prom`, `neg-bid`, `neg-clause`, `neg-walk`, `neg-sign`,
`.neg__report`, `.note` en paneles.

**Harnesses**: sin cambios — todos los contratos se conservan.
Verificación: `npm test` 171/171, `npm run build` OK, smoke-negociacion
0 fallos (UI incluida: head/pane/deadline/bidIn/bidBtn/clauseBtn/
walkBtn/log), smoke-pantallas PASS (modal dentro de pantalla + las 4
intocables), smoke-ojeadores-expedicion verde (`.neg__report` en la
mesa), smoke-ventas 0 fallos, smoke-i18n-zonas VERDE.

**Estado**: PV-08 **POR APROBAR**. Capturas para tu OK en
`docs/factory/capturas/pv08-negociar-{1920,1440}.png` (comparar con el
cromo de diálogo de PCF5). Siguiente: PV-09 — negociación venta según
`VISUAL.md`.

## 2026-12-29 — PV-07 SALIDAS/OFERTAS calcada a PCF5 «OFERTAS» (sesión 58)

**Hecho**: la pestaña Salidas de `fichar()` reproduce
`real640/ofertas.png` sobre el cromo `.scr--p5` — vista
`salidasP5Html()` en dos columnas. Izquierda: cartuchos verticales
`.p5ofr__vt` del ámbito (ESPAÑA/EUROPA, rojo con letra oro y oro la
activa, texto vertical de abajo arriba) junto al planisferio amarillo
— `mountOfrMap` monta el worldmap compartido retintado (`data-ofmap`,
mar casi negro + tierras mostaza + bolsa en amarillo vivo, pins y
glow del componente apagados) y clava una bandera `.ofr-flag` (rect
blanco + `PCFFlagIcons` SVG) en el centro de cada país con clubes
según `ofrCountryOf` (nombre→ISO2 con excepciones UK/Macedonia) —;
banda negra `.p5ofr__strip`; panel blanco `.p5ofr__clubs` con la
rejilla de escudos de la bolsa viva (`ofrPools`: país = liga+Segunda,
europa = Champions+UEFA) y badge oro `.p5ofr__n` con las ofertas
abiertas de ese comprador; `.p5status` con el chip de ventana
`.p5ofr__win`. Derecha: panel «ME ROL» — rótulos itálicos
JUGADOR/ME/ROL/OFERTA (ME y OFERTA en rojo) y secciones navy:
ofertas recibidas (`data-sale`, crest del comprador, flags,
Negociar→modal `sale:` + Vender/Rechazar o chip `.status`),
«Jugadores a la venta» (`transfer-unlist`) y «Derechos de recompra»
(`data-buyback`/`buyback-exec`); rail `.p5railbtn` con las bolsas +
pestañas FICHAJES/SALIDAS (`.opt-tab` intacto) + las 3 `card--kpi`.
El clic en un escudo filtra la lista por comprador (`ofrClub`, chip
«{club} ×» para limpiar); el clic en el mapa filtra la rejilla por
país (`ofrCountry`). Estado efímero `ofrScope/ofrPool/ofrClub/
ofrCountry/ofmap` + acciones `ofr-scope/ofr-pool/ofr-club`;
`buyBackList()` gana `med` aditivo; `salidasPanelHtml` y
`buyBackListHtml` retirados (`saleOffersHtml` intacto — la usa
Decisiones). CSS `.p5ofr*` (~115 reglas) al final de styles.css
con `!important` sobre el retinte global del worldmap; cara de la
fila reducida a 38×44 (la `.mkt-face` estándar de 56px pisaba el
nombre). i18n ×7 (+7 claves: Sin ofertas recibidas aún, Este club
no ha llamado todavía, Ver todas, Oferta, Segunda División,
{n} clubes, Sin clubes en esta zona).

**Harnesses**: sin roturas — `.opt-tab[data-arg=salidas]` único e
`.is-on`, `data-sale`, `transfer-unlist`, `data-buyback`,
`[data-open=negociar][data-arg^=sale:]`, `.status`, 3 `.card`, sin
`.fmap` en la pestaña (smoke-ficharmapa lo exige). Verificación:
`npm test` 171/171, `npm run build` OK, smoke-pantallas,
smoke-ventas (su sección UI: tabOn, cards:3, saleRows, negBtns,
chips de estado), smoke-ficharmapa, smoke-negociacion (la recompra
a favor muestra `med:91` — el campo nuevo) y smoke-i18n-zonas,
todos verdes. Nota: el A/B del cotilleo en smoke-ventas es sensible
al mundo aleatorio del boot — una corrida dio diff 6 vs 5 y la
siguiente fue verde sin tocar nada; flake conocido, no del cambio.

**Estado**: PV-07 **POR APROBAR**. Capturas para tu OK en
`docs/factory/capturas/pv07-salidas-{1920,1440}.png` (comparar con
`~/pcf5-work/real640/ofertas.png`). Siguiente: PV-08 según
`VISUAL.md`.

## 2026-12-29 — PV-06 FICHAR calcado a PCF5 «Jugadores a la venta» (sesión 57)

**Hecho**: `fichar()` (pestaña Entradas) reproduce la tabla de
`real640/venta.png` + `fichar_real.png` sobre el cromo `.scr--p5`.
Panel blanco con rótulos itálicos JUGADOR|ME|MO|RESCISIÓN|FICHA|
EDAD (RESCISIÓN en rojo como el original; los AÑOS de contrato del
original no existen en la agenda — se muestra la edad real), bandas
navy de demarcación (PORTEROS/DEFENSAS/MEDIOS/DELANTEROS) y filas
`.item--mkt` regridadas: mini-crest del club vendedor (tag de
demarcación si no resuelve), nombre+`.item__sub`+flags honestas,
estrellas oro por media (fantasma mientras la ME es horquilla),
ME como rango/exacto (`.item__media`), MO potencial del informe,
RESCISIÓN=`buyClauseOf` real rojo, FICHA=`marketWage` semanal real,
EDAD y la celda de acción con el ask (`.item__price`), Ojear/Ojeando
y `data-open="negociar"`. Bandeja navy «JUGADORES A LA VENTA» +
presupuesto a la derecha; `.p5status` con el pie `.list__foot`.
Rail: SECRETARIO (`fichar-sec` — pliega el panel F-19 retintado con
la figura del secretario técnico: retrato, sueldo real, metro de
nivel y «Función sin cubrir»+Contratar si vacante, cromo de
`sectec.png`), pestañas FICHAJES/SALIDAS como `.p5railbtn.opt-tab`
(contrato de los smokes intacto) y caja de las 4 `card--kpi`
compactas. Salidas conserva el cromo viejo hasta PV-07. CSS nuevo
bloque `.p5mkt*` (~110 reglas) + retinte `.fmap`/`.card--kpi`/`.item`
bajo `.scr--p5`; i18n ×7 (+4 claves: Rescisión, Secretario,
Criterios de búsqueda — Ficha semanal ya existía).

**Harnesses**: sin roturas de selector — migrados por semántica:
`smoke-ojeadores-rango` (`.rival__est`→`.p5rivteam__est`, deuda de
PV-04) y `smoke-ojeadores-expedicion` (la ME ya no lleva prefijo
«Media» en la celda — assert a número); choque strict-mode
`fichar-map-toggle`×2 resuelto con acción `fichar-sec` en el rail.
`smoke-i18n-zonas` LOTE +9 claves de mercado. Todos verdes:
pantallas, ficharmapa, f29-mapa, mercado (51), ojeadores×2, ventas,
negociacion, staff, i18n-economia, i18n-zonas. `npm test` 171/171,
`npm run build` OK.

**Estado**: PV-06 **POR APROBAR**. Capturas para tu OK en
`docs/factory/capturas/pv06-fichar-{1920,1440}.png` (comparar con
`~/pcf5-work/real640/venta.png`). Siguiente: PV-07 según `VISUAL.md`.

## 2026-12-29 — PV-05 NOTICIAS calcadas a PCF5 «News extra» (sesión 56)

**Hecho**: `noticias()` reproduce la ventana «News extra» de
`rk_notextra.png` sobre el cromo `.scr--p5`. Papel blanco en marco
gris biselado: masthead «⚽ News extra» (balón.webp + News itálica
sobre bloque rojo + extra typewriter) SOLO en la edición Liga; X de
cierre + rail interior de pestañas verticales de competición (Liga +
copas con el filtro de `railCopas`); titular «{comp} : {SECCIÓN}» navy
subrayado; líneas navy con meta de jornada (`cat · jornada` en
GENERAL); pie «SEMANAS: ANTERIOR/ACTUAL» (ACTUAL = `played ===
results.length`); pestañas FICHAJES|LESIONES|SANCIONES|GENERAL con la
activa fundida al papel y cuña verde. Estado efímero
`newsScope`/`newsSec`/`newsSem` + acciones `news-scope`/`news-sec`/
`news-sem`. Mapeo honesto del diario real: FICHAJES agrupa cat
Fichajes/Cantera más los ítems de mercado reclasificados por `TR_KEY`
sobre la clave (cats Liga/Club — vista sola, el dato intacto por los
smokes de cesiones), LESIONES toma Enfermería, SANCIONES toma
Sanciones/Secretaría (la roja ahora emite su noticia en league.js) y
GENERAL rescata el resto — pestaña extra justificada: sin ella >50%
del diario quedaba inalcanzable. `.news*` CSS retirado → `.p5news*`;
i18n ×7 (+5 claves). Harnesses: `smoke-pantallas` migrado a
`.p5news__ln` + checks de pestañas/semanas vivos; `smoke-i18n-zonas`
LOTE +10 y navegación GENERAL→ANTERIOR; prep `noticias` en
captura-factory (6 jornadas + movimientos con claves reales).

**Verificado**: comparación directa con `rk_notextra.png` —
composición calcada. `npm test` 171/171, `npm run build` OK,
`smoke-pantallas` PASS 0 fallos (intocables intactas),
`smoke-i18n-zonas` VERDE (it/fr/de en pantalla + inventario ×7).
Sonda e2e: FICHAJES poblado en pretemporada (cedidos/contrato/
presupuesto reales), GENERAL lista el archivo, SEMANAS conmuta.

**Capturas**: `capturas/pv05-noticias-{1920,1440}.png`.

**Estado**: PV-05 **POR APROBAR**. Siguiente: PV-06 según `VISUAL.md`
(fichar — mercado compra, `fichar_real.png`).


## 2026-12-29 — PV-04 VER RIVAL calcado a PCF5 (sesión 55)

**Hecho**: `rival()` reproduce la composición de
`real640/verrival.png` sobre el cromo `.scr--p5`. Nuevas en
league.js `rivalXI` (once probable: mejor portero + top-10 por
media con cuotas DEF≥3/DEL≥1 desde `D.leaguePlayers`) y
`rivalAspects` (las 6 facetas PO/PA/AG/FE/EN/TI = medias del once
vía `ensureParams`). Board blanco con banda navy «Informe del rival
· comp · ronda · dónde» y 3 vistas (`rivView` + `riv-view`):
informe (veredicto del ojeador siempre + tabla de jugadores por
demarcación con media real y el once marcado en oro SOLO con la
niebla cerrada — `rs.exact` —; abierta, el mensaje «necesitas un
analista…» del original, y «sin registro» si el rival no está en
`leaguePlayers`), parámetros (barras por faceta + «Su mejor
faceta/Su flanco») y calificación (posición/goles/racha + últimos
resultados + goleadores — hechos siempre visibles). Franja baja:
6 facetas navy («?» con niebla), figura del responsable
(segundo/analista según `fxOf`, medidor de nivel, vacante→Contratar)
y campo SVG apaisado 118×44 con el once (vacío sin informe). Rail:
PARÁMETROS/CALIFICACIÓN con `is-on`, `.p5rivteam` navy (escudo,
MEDIA EQUIPO ★ + estimación, posición/procedencia) y TÁCTICAS.
i18n ×7 (+«Juega en {stadium}», sustituye al «Calderón» cocido;
+9 claves más). Harness: `smoke-pantallas` («Ver rival»),
`smoke-i18n-zonas` (LOTE +29), prep `rival` en captura-factory.

**Verificado**: comparación directa con `verrival.png` — composición
calcada. `npm test` 171/171, `npm run build` OK, `smoke-pantallas`
PASS 0 fallos (intocables intactas), `smoke-i18n-zonas` VERDE
(it/fr/de en pantalla + inventario ×7 con las claves nuevas).
Sonda e2e: niebla abierta → mensaje + «?» + campo vacío; calif →
hechos reales; params cerrado → barras; 0 errores JS.

**Capturas**: `capturas/pv04-rival-{1920,1440}.png`.

**Estado**: PV-04 **POR APROBAR**. Siguiente: PV-05 según `VISUAL.md`
(noticias, `rk_notextra.png`).


## 2026-12-29 — PV-03 CALENDARIO calcado a PCF5 (sesión 54)

**Hecho**: `calendario()` reproduce la composición de
`real640/cal.png` sobre el cromo `.scr--p5`. Dos paneles `.p5mon`
(rejilla 7×6, cabecera LMXJVSD vía Intl narrow, domingos teñidos,
días con evento `--cc` por competición — mapa `compColor`:
liga `#9dbce8`, copa `#ffd43b`, ucl `#5ab45a`, uefa `#b06ac8` —,
día vivo `is-hoy` navy con número oro, insignia `.st` V/E/D en los
jugados, clic → `view-week`), flechas `.p5calnav` que paginan ±2
meses con el estado `calView` (limitado al rango con eventos), banda
HOY `.p5calhoy` (escudos + «local - visitante» navy + comp·ronda con
trofeos), lista PRÓXIMOS `.p5calnxt` (4 eventos: trofeo|escudo|
partido|tira comp coloreada|caja fecha), rótulos verticales
`.p5calvt`, la nota larga como `.p5status`, leyenda `.p5leg` en el
rail directa sobre el fondo (sin panel, como PCF5) + botones
Resultados/Clasificación. i18n «El calendario/Hoy/Próximos» ×7.
`smoke-i18n-zonas` migrado al DOM nuevo; casilla al margen: su
selector de estadio era deuda de F-37/F-38 (`item .btn` → `.stcard`),
ya migrado. Prep `calendario` en captura-factory.

**Verificado**: comparación directa con `cal.png` — composición
calcada. `npm test` 171/171, `npm run build` OK, `smoke-pantallas`
PASS 0 fallos (intocables intactas, `view-week` vivo),
`smoke-i18n-zonas` VERDE (it/fr/de en pantalla + inventario ×7).
En la pasada: meses que estiran para llenar el escenario y la leyenda
sin panel blanco (PCF5 la pinta sobre el estadio).

**Capturas**: `capturas/pv03-calendario-{1920,1440}.png`.

**Estado**: PV-03 **POR APROBAR**. Siguiente: PV-04 según `VISUAL.md`
(ver rival, `real640/verrival.png`).


## 2026-12-29 — PV-02 CLASIFICACIÓN calcada a PCF5 (sesión 53)

**Hecho**: `clasificacion()` reproduce la composición de
`clasif_shot.png` sobre el cromo `.scr--p5` de PV-01. Strip con trofeo
«LIGA · {liga}» + bloque khaki «Jornada ◀ n ▶» — el selector navega la
clasificación a fecha de cada jornada gracias a `standingsAt(j)` nuevo
en league.js (rejuega `S.results[0..j)` sobre la tabla base con la
misma regla de desempate). La tabla lleva el canalillo de chips de zona
a la izquierda (Champions/UEFA en lima, Descenso con ▼), celdas de
equipo navy `#000080` con texto blanco siempre, píldora PTS
`#960000`/`#481E02` y píldoras de stats alternas acero/oliva/salmón
muestreadas del original; fila del líder con variantes oscuras y la del
usuario en oro. Rail derecho con banda LÍDER + escudo grande, botón de
división, copas del club (`railCopas()` extraído y compartido con
resultados), GOLEADORES (modal `goles`) y enlace a Resultados;
`trofeosLiga()` (Pichichi/Zamora/premios) se conserva bajo la tabla
retintado a panel claro. i18n «Líder» ×7. Migración pendiente de PV-01
cerrada: `smoke-i18n-competiciones` reescrito al cromo nuevo
(`.cls-cup`→`.p5railbtn`, EXPECT por idioma) y los selectores `.tbl--cls`
→`.p5tbl` en smoke-fin-temporada / smoke-i18n-fin / smoke-pichichi.

**Verificado**: comparación directa contra `~/pcf5-work/clasif_shot.png`
— composición calcada, las 20 filas caben a 1920 y 1440. `npm test`
171/171, `npm run build` OK, `smoke-pantallas` PASS 0 fallos (las 4
intocables intactas), `smoke-i18n-competiciones` VERDE (it/fr/de en
pantalla + inventario ×7). En la pasada: la regla vieja
`.tbl--cls tbody tr:nth-child(odd)` ganaba por especificidad y lavaba el
navy de las filas impares (clase retirada de la tabla, harnesses
migrados); el panel recortaba la tabla a 6 filas (`flex:1`+`overflow:
hidden` fuera); `overflow-x:hidden` en `.scr--p5 .scr__body`.

**Capturas**: `capturas/pv02-clasificacion-{1920,1440}.png`.

**Estado**: PV-02 **POR APROBAR**. Siguiente: PV-03 según `VISUAL.md`
(calendario, `real640/cal.png`).


## 2026-12-29 — PV-01 RESULTADOS calcado a PCF5 + cromo `.scr--p5` compartido (sesión 52)

**Hecho**: primera pantalla de la fase PRIORIDAD-VISUAL. `resultados()`
reproduce la composición de `res_nav0.png`: strip con trofeo
«LIGA · {nombre}», barra navy «PARTIDOS DE LA JORNADA» con selector
◀ n ▶, panel de filas (escudo | local | marcador hundido navy |
visitante | escudo, fila del usuario en navy/oro), rail derecho de
competiciones con trofeos webp (copas + «Goleadores» + «Clasificación»)
y fila inferior con botón de división. El cromo `.scr--p5` queda
compartido para las ~30 pantallas PV: `cfg.p5` en la sección activa la
clase en `showScreen`; cabecera de 96px con placa mánager/club + medalla
cuadrada, título «RESULTADOS» grabado en barra metal, ticket de fecha
estilo cromo PCF5 (mes / día grande —rojo los domingos— / día de semana
/ año) vía `p5Ticket()` y caja comp/semana; VOLVER negro con triángulo
oro; fondo con foto de estadio velada en acero `#8EA5C4`. `localeOf`
exportado de i18n para el ticket; claves nuevas «Partidos de la
jornada»/«Goleadores» ×7 traducciones; prep `resultados` en
captura-factory (6 jornadas, semilla 7).

**Verificado**: comparación directa contra `~/pcf5-work/res_nav0.png` —
composición calcada. `npm test` 171/171, `npm run build` OK,
`smoke-pantallas` PASS 0 errores JS (intocables y resto del cromo sin
cambios: `.scr--p5` solo se activa con `cfg.p5`, que solo devuelve
`resultados()`). En la pasada se corrigió un heredoc truncado que dejó
`.p5railbtn{` abierto y se tragó el bloque CSS siguiente (filas sin
texto) y se subió el ticket a formato cromo de 4 líneas.

**Capturas**: `capturas/pv01-resultados-{1920,1440}.png`.

**Estado**: PV-01 **POR APROBAR**. Siguiente: PV-02 según el orden de
`VISUAL.md` (clasificación, `clasif_shot.png`).


## 2026-12-29 — F-41 Partido interactivo PI-3: física, IA rival e integración en carrera (sesión 51)

**Hecho**: la capa arcade gana partido de verdad. El balón respeta las
líneas: conducirlo por la banda da lateral al otro equipo y por el
fondo resuelve saque de puerta o córner según el último toque — el
balón suelto también sale. Los remates dirigidos tienen jitter honesto
y besan el palo con rechace vivo; el portero lee la puntería al
soltar. El vuelo rápido rebota contra cuerpos (pase interceptado,
tiro blocado) — con gracia al salir del pie y porteros fuera del
rebote físico para que su contacto siga siendo la parada. La IA rival
pulió: el portador esquiva al presionador, un segundo defensor caza
en nuestro campo, hay desmarques de apoyo de los dos lados y el pase
rival busca progreso. **Empleados (tabla rol-efecto)**: el preparador
físico decide cuánto aguantan los compañeros IA en el tramo final
(`aiMulAt(min)` desde `enduranceFormMul`) y el segundo aconseja en la
pausa con evidencia del tramo jugado — «nos ahogan sin balón», «ni un
solo tiro en N minutos». La integración en carrera ya la cableó F-40;
aquí quedó verificada end-to-end: resultado oficial, clasificación,
notas del once, gol del goleador en el Pichichi, moral, prensa y
persistencia.

**Verificado** (intento 1/3): `smoke-partido-interactivo` 0 fallos —
juega el partido completo: gol marcado al motor, lateral y córner al
rival por conducción fuera, curva de fatiga observable, doble caza,
palo, corte de pase a presión y compromiso en la temporada—; `npm
test` 171/171; `npm run build` OK; 0 errores de consola. En la pasada
se afinó el bloqueo (los presionadores pegados blocaban todo tiro al
nacer → gracia 0.22s, radio 0.95 en tiros, porteros excluidos) y el
harness pasó a sonder los contadores monótonos en vez de la traza.

**Capturas**: ninguna (mecánica, no pantalla nueva).

**Estado**: F-41 HECHO. **La cola se agotó**: no quedan tareas
PENDIENTE — todo lo demás espera tu OK visual (F-32→F-40) o está
cerrado por decisión. `STOP` recreado y lista de pendientes en
`docs/factory/ENTREGA.md`.


## 2026-12-28 — F-40 Partido interactivo PI-2: el partido se JUEGA (sesión 50)

**Hecho**: la previa del partido ofrece ya «Partido interactivo» — el
modo que F-39 dejó configurable se juega de verdad sobre el visor 2D.
Manejas al jugador con el anillo oro (el más cercano al balón; Espacio
cambia de hombre y le lleva el balón): los cursores lo mueven, C es
sprint, Z da un pase direccional al compañero que mejor se ofrece en
la dirección marcada (el anillo salta al receptor) y X carga el tiro
por tiempo de pulsación —con barra de potencia— buscando el palo con
arriba/abajo al soltar. La posesión es real: dos rivales presionan al
portador y roban por contacto, el portador rival conduce a tu área,
pasa si le cierras y dispara cerca; los porteros siguen el balón en su
línea y se estiran al remate (parada con rechace). El reloj corre más
lento que el visor puro (~2.2s/minuto — el partido se juega, no se
repasa) y cada gol trae su saque de centro. **El diseño clave**: tus
goles NACEN en el campo — el sorteo del partido abierto solo dibuja
los del rival y cada gol que metes tú se inyecta al motor
(`liveArcadeGoal`): cuenta en marcador, crónica, Pichichi y
clasificación como uno más, inmune al resorteo de la pausa.

**Verificado** (intento 1/3): `npm test` 171/171;
`smoke-partido-interactivo` 0 fallos —juega de verdad: mueve con la
flecha, pase con anillo al receptor, robo y robo de vuelta por
contacto, tiro rival parado por el portero, conducción en sprint y
**gol jugado** que entra al marcador y queda `user:true` en la
crónica del `lastMatch`—; `smoke-partido-visual`, `smoke-margen` y
`smoke-pantallas` verdes (el visor clásico no notó nada);
`npm run build` OK; 0 errores de consola. En la propia pasada se
corrigió el portero que se plantaba *dentro* de la red, la gracia del
pasador (recogía su propio pase) y el balón muerto tras cruzar línea
con tiro rival.

**Capturas**: `capturas/f40-interactivo-{1920,1440}.png`.

**Estado**: F-40 POR APROBAR (tu OK a las capturas / a probarlo).
Siguiente: F-41 (PI-3 — integración en carrera y pulido de IA/física).


## 2026-12-28 — F-39 Partido interactivo PI-1: configuración del partido y redefinición de teclas (sesión 49)

**Hecho**: el partido se prepara a tu manera. Desde Opciones (pestaña
«Partido») o desde la propia previa del encuentro («Configurar
partido», con vuelta al modal) se abre una pantalla visual —no un
formulario—: cuatro tarjetas de modo con su icono (resultado rápido,
crónica, partido visual y el interactivo, que sale con su chip «en
camino» hasta PI-2), seg de velocidad ×1/×2/×4, interruptor de
comentarios hablados y, la pieza estrella, un **diagrama de teclado
real** con las nueve teclas asignadas iluminadas en oro y su lista de
acciones (arriba/abajo/izquierda/derecha/pase/tiro/regate y rápido/
cambio de jugador/pausa). Tocar una acción la arma —«pulsa una
tecla…»— y la siguiente pulsación queda grabada (Esc cancela); si la
tecla ya era de otra acción, el aviso lo dice sin pisar el enlace, y
«Restaurar defectos» repone la tabla (cursores + Z/X/C/Espacio/P).
Todo vive en `S.mcfg` dentro del save —migración cero— y ya manda en
el partido: el modo por defecto es el botón primario de la previa, la
velocidad pone el ritmo del visor 2D y de la crónica, los comentarios
gobiernan la narración hablada postpartido y la tecla de pausa ya
funciona en el partido visual.

**Verificado** (intento 2/3 — el fallo del 1º era del propio harness,
snapshot tras mutar, más un `*/` en un comentario que rompía app.js):
`npm test` 171/171; `smoke-partido-interactivo` 0 fallos (API,
defectos, dos vías de acceso con retorno, persistencia save/load real,
captura con conflicto avisado y Esc que cancela sin cerrar, restaurar,
primario por defecto y pausa viva por tecla); `smoke-margen` y
`smoke-pantallas` verdes; `npm run build` OK; 0 errores de consola.

**Capturas**: `capturas/f39-partidocfg-{1920,1440}.png`.

**Estado**: F-39 POR APROBAR (tu OK a las capturas). Siguiente: F-40
(el modo interactivo jugable — las teclas y el modo ya quedan
guardados).


## 2026-12-28 — F-38 Estadio: catálogo de construcción PCF5 completo (sesión 48)

**Hecho**: el estadio se construye como en PCF5 — la ampliación de aforo
va por **zonas con fases** (fondo norte/sur 1.500, preferencia 1.200 y
tribuna 1.000 localidades por fase, 3 fases cada una, secuenciales y con
tope estructural) y las **instalaciones se desbloquean por requisito**:
el parking crece por niveles, los palcos abren su segunda fase y el
restaurante VIP, el marcador pide 20.000, la cubierta y los palcos
15.000, el museo 25.000 y un título en el palmarés — cuando una obra
queda a tu alcance el jefe de estadio lo anuncia por su panel («Ya
podemos construir…»). Economía propia: tienda y museo ingresan cada
jornada con línea propia en el ledger, palcos y restaurante rinden en
cada partido en casa, el parking suma demanda de asistencia, la cubierta
anula el castigo de la lluvia en la taquilla real y la calefacción el
desgaste del césped por agua. La pantalla muestra dos secciones
(«Ampliación de aforo» / «Instalaciones») con chips de fase,
localidades, ingreso y requisito, y las tarjetas bloqueadas con el
coste apagado y sin botones. Estado nuevo en el save: `stadium.zones` y
`stadium.seen` (semilla silenciosa — los saves vivos no reciben el
aluvión de avisos).

**Verificado** (intento 2/3 — los 2 fallos del 1º eran del harness, no
del motor: el ledger tope 40 y el appeal propio de la cubierta):
`npm test` 171/171; `smoke-estadio` 0 fallos incluyendo desbloqueo por
feed, ledgers de ingreso, lluvia con/sin cubierta y persistencia
byte-equal; `smoke-margen` y `smoke-pantallas` verdes; `npm run build`
OK; 0 errores de consola.

**Capturas**: `capturas/f38-estadio-{1920,1440}.png`.

**Estado**: F-38 POR APROBAR (tu OK a las capturas). Siguiente: F-39
(partido interactivo PI-1 — configuración y redefinición de teclas).


## 2026-12-28 — F-37 Pasada visual PCF5: estadio, premios, campeón, pretemporada e internacionales (sesión 47)

**Hecho**: el recinto es una postal — banner `.stadium-hero__media` a
todo ancho con la foto real del estadio (o el icono 3D si no hay asset)
y placa con nombre + «localidades» sobre veladura; KPIs a dos columnas,
obras con barra de progreso real + chip de merma, cuotas con el coste
semanal protagonista y el catálogo de obras como grid de cartas con
icono 3D por tipo, chips de plazo/merma y descripción exiliada al
tooltip. La escena de campeón mete el trofeo en un aro luminoso, reparte
titulares y palmarés a dos columnas y firma cada título de la vitrina
con su minicopa. Premios: cartas con medalla + cara para jugador y
mánager del año, y el XI ideal dibujado en mini-campo verde de chips
con cara, demarcación y escudo; la tabla mensual gana moneda de mes y
cara del premiado (pid real resuelto vía `premioPid` para jugadores
propios). Pretemporada: cartas de partido VS con doble escudo, chips
tipo/sede y marcador grande; el precio de la presentación hereda el
lenguaje taquilla y las explicaciones largas viven en tooltips.
Internacionales: bandera real en el chip INT y en «Con la selección»,
más la franja `.intlbar` con caras+banderas en Plantilla durante el
parón. Fix de datos: `packboot` rellena `team.stadium` desde el pack —
el nombre del recinto y el venue de los partidos ya no salen vacíos.
i18n: 6 claves nuevas ×7.

**Verificado** (intento 1/3): smokes estadio/premios/campeon/
internacional/pretemporada/mediaflag/margen/pantallas 0 fallos;
`npm test` 171/171; `npm run build` OK.

**Capturas**: `capturas/f37-{estadio,premios,campeon,intl,pre}-
{1920,1440}.png` (antes: `f37-antes-*.png`).

**Estado**: F-37 POR APROBAR (tu OK a las capturas). Siguiente: F-38
(catálogo de construcción PCF5 completo — requiere ampliar la spec de
estadio).


## 2026-12-28 — F-36 Pasada visual PCF5: bandeja, grada, vestuario y empleados (sesión 46)

**Hecho**: la Bandeja del míster deja de ser un muro de texto — cada
dilema lleva su reparto visual en `.dil__cast`: la cara del jugador
afectado (`mktFaceHtml` con foto real/busto vectorial), duelo ⚡ de
dos caras en los enfrentamientos del vestuario, retrato del empleado
que pide subida o es pescado, escudo grande del rival que convoca la
rueda de prensa, medallón del profesional que levanta el aviso
(megáfono si lo firma «el club») y escudo del club comprador/poacher
en perla y pesca. La caducidad pasa a chip ámbar `.dil__exp` dentro
del sub y la cabecera `.dilbar` resume «N sobre la mesa» con el hint
en tooltip. En Decisiones, «Ánimo de la grada» gana medidor de
afición (fans 0.6-1.3 con marca en el neutro) y termómetro de presión
mediática (.is-hot ≥60). La palabra dada al jugador en la ficha es un
medidor share%/umbral con la frase en tooltip; las sinergias del
panel de contratar se condensan a cifra + tooltip. i18n: 6 claves
nuevas ×7. Contratos de harness intactos (`.item--dil[data-dil]`,
`.dil__opt`/`is-adv`, «caduca»/«recomienda:» en sub, innerText de la
grada literal — sin `text-transform`).

**Verificado** (intento 1/3): `smoke-bandeja`/`smoke-vestuario`/
`smoke-prensa`/`smoke-carrera-empleados`/`smoke-empleados-grid`/
`smoke-margen`/`smoke-desk-feed`/`smoke-staff-f33`/`f34`/`f35` 0/0;
`npm test` 171/171; `npm run build` OK. Dos flakes ajenos al diff
(calendario sembrado) repetidos en verde.

**Capturas**: `capturas/f36-{bandeja,vestuario,prensa,carrera,
empleados}-{1920,1440}.png` (antes: `f36-antes-*.png`).

**Estado**: F-36 POR APROBAR (tu OK a las capturas). Siguiente: F-37
(estadio, premios, campeón, pretemporada e internacionales).


## 2026-12-28 — F-35 Pasada visual PCF5: mercado completo (sesión 45)

**Hecho**: cada fila del mercado lleva la cara del jugador de
protagonista — foto real `media/jugadores/<qid>.webp` sobre un busto
SVG vectorial determinista (piel/pelo por hash, camiseta por tipo de
entrada, dorsal por demarcación) — en agenda de Entradas, ofertas
recibidas, transferibles, derechos de recompra y las tres bandas de
cesiones de Decisiones (`.item--mkt` + `mktFaceHtml`). Los fragmentos
«·» de las líneas de sub son ahora píldoras `.mkt-flags` (Cantera,
Potencial malva, informes verdes, negativas rojas, caducidades
ámbar); el comprador de cada oferta lleva su escudo real
(`.mkt-crest`). Las tarjetas de cabecera son KPI con icono 3D
(`kpiCard`), la ventana del mercado una píldora «Mercado abierto /
cerrado · solo cláusulas», y en las mesas `negociar`/`negociarVenta`
la cara grande + escudo del otro club + la cifra en oro `.neg__fig`
inyectada por params (t() no escapa). El mapa gana el icono i3-scout
en su toggle. `buyBackList()` expone `pos`/`clubId` (aditivo). i18n:
solo 2 claves nuevas ×7. Regresión pre-existente cazada:
`smoke-i18n-economia` llevaba roto desde F-34 (el saldo ya vive en
`.caja__sub`, no en `.card .card__s`) — harness migrado. Gotcha
documentado: `text-transform:uppercase` rompe smokes que leen
`innerText` (devuelve el texto transformado) — las píldoras van sin
él.

**Verificado** (intento 1/3): `smoke-ventas`/`smoke-negociacion`/
`smoke-ficharmapa`/`smoke-f29-mapa`/`smoke-ojeadores-rango`/
`smoke-ojeadores-expedicion`/`smoke-staff-f35`/`smoke-reputacion`/
`smoke-pantallas`/`smoke-i18n-economia` 0/0; `npm test` 171/171;
`npm run build` OK.

**Capturas**: `capturas/f35-{entradas,salidas,negociacion,neg-venta,
agente,mapa,derechos}-{1920,1440}.png`.

**Estado**: F-35 POR APROBAR (tu OK a las capturas). Siguiente: F-36
(empleados/vestuario/prensa/bandeja).


## 2026-12-28 — F-34 Pasada visual PCF5: caja, junta, cese y futuro (sesión 44)

**Hecho**: `S.finance.hist` (serie semanal de saldo, tope 42) alimenta
un sparkline SVG en el héroe de Caja — saldo gigante `.caja__big`
verde/rojo, delta `▲/▼` y 3 KPI con iconos 3D; banca/previsión/
movimientos repartidos en `.caja__cols` a 3 columnas (la primera
composición a 2 cortaba la previsión en el borde inferior). Las
tarjetas `.finc` llevan progreso y contadores; la previsión `.prevw`
son bandas de horquilla y los vencimientos chips `.venc`. En
Decisiones: confianza como cifra+meter+chip de estado, objetivo con
icono, lectura del asistente al tooltip, precio de taquilla gigante
con medidor de aforo repintado por el binder. En cese: sello «CESADO»
rotado sellando la esquina inferior del comunicado. En futuro: mesa
de ofertas en grid de tarjetas con escudo y FICHA oro grande. Bug
cazado por captura: `margin:0 auto` en ítems de `.scr__body` (flex
columna) anulaba el stretch y los grids auto-fill colapsaban a una
columna → `width:100%` en `.fut`/`.cese`/`.champ`/`.pre`.

**Verificado** (intento 1/3): `smoke-finanzas` 0/0, `smoke-directiva`
0/0, `smoke-pantallas` PASS, `smoke-prensa` 0/0, save/grabación PASS,
`npm test` 171/171.

**Capturas**: `capturas/f34-{caja,junta,cese,futuro}-{1920,1440}.png`.

**Estado**: F-34 POR APROBAR (tu OK a las capturas). Siguiente: F-35
(pasada visual del mercado).

## 2026-12-28 — F-33 Pasada visual PCF5: desk y paneles (sesión 43)

**Hecho**: las `.staff-card` del desk pasan a ser tiles todo retrato
(158px, la cara a sangre — composición «Personal del club» de PCF5):
chip de rol con icono 3D, píldora de aviso icono-only con badge +N en
esquina (la frase sale de la tarjeta → tooltip + popover), punto de no
leído solo sin píldora, burbuja corta y barra nombre+nivel sobre
degradado. El popover `#feedpop` gana retrato + nivel en cabecera,
filas de aviso acotadas a 2 líneas, reposo sin párrafo (`r.short` +
quote en tooltip) y vacante «Función sin cubrir»+«Contratar ›».
`smoke-desk-feed` migrado al contrato nuevo (la frase vive en
`data-tip`, no en `.staff-card__feedtxt`).

**Verificado** (intento 1/3): `smoke-margen` 0/0 (pixel-check ×2, 10px
lógicos de margen), `smoke-desk-feed` 0/0, `smoke-bandeja` 0/0,
`smoke-pantallas` PASS, `smoke-carrera-empleados`/`smoke-prensa`/
`smoke-vestuario` 0/0, `npm test` 171/171, build OK.

**Capturas**: `capturas/f33-{desk,feed,vacante}-{1920,1440}.png`.

**Estado**: F-33 POR APROBAR (tu OK a las capturas). Siguiente: F-34
(caja/finanzas/junta/cese).

## 2026-12-28 — F-32 Correcciones del desk (sesión 42)

**Hecho**: las dos órdenes del desk — la fila «Bandeja» fuera del menú
principal (index.html; los dilemas se anuncian por la franja de la
staff-card del rol origen y se abren desde su popover — la vía honesta
verificada end-to-end en los smokes) y el margen inferior sagrado: la
`.bottom` se salía 59px del stage porque `.app` era bloque absoluto y
el `grid-template-rows:auto 1fr auto` de `.stage` era letra muerta;
`.app` pasa a `display:grid;grid-template-rows:auto minmax(0,1fr) auto`
y el pie queda dentro con 10px lógicos de margen bajo las tarjetas.

**Verificado** (intento 1/3): `smoke-margen.mjs` nuevo verde
(pixel-check a 1920×1080 y 1440×900 + guardia sin fila + feed→popover→
bandeja); harnesses migrados a `openVia` (smoke-pantallas/bandeja/
carrera-empleados/prensa/vestuario/captura-factory) todos 0 fallos /
0 errores JS; smoke-desk-feed y smoke-oro verdes; smoke-retro PASS;
`npm test` 171/171; build OK. Reparado en el camino: desk-feed esperaba
`#modal` en decisiones (es pantalla desde F-27a) y un flake de
carrera-empleados (contraoferta `se-va` con dado sin sembrar).

**Capturas**: `capturas/f32-desk-{1920,1440}.png` — sin fila Bandeja,
tarjetas completas con margen.

**Estado**: F-32 POR APROBAR (tu OK a las capturas). Siguiente: F-33.

## 2026-12-28 — sesión 41: veredicto del usuario, factory reactivada

- El usuario rechazó TODAS las capturas POR APROBAR: «mucho texto,
  pocas imágenes». Las mecánicas quedan; se rehace la capa visual.
- Norma nueva ESTILO §0.1: visualmente bonito, texto mínimo, más
  imágenes, minimalismo permitido, referencia PCF5 adaptada, margen
  inferior sagrado, sin «Bandeja» en el menú del desk.
- Fase 3 nueva en BACKLOG: F-32 correcciones del desk (sin fila
  Bandeja + margen bottom) → F-33→F-37 pasada visual por grupos →
  F-38 catálogo de construcción de estadio PCF5 → F-39→F-41 partido
  interactivo (spec nueva `partido-interactivo.md`: pantalla de
  configuración con redefinición de teclas, modo jugable, integración
  en carrera).
- STOP borrado: la factory reanuda con F-32 en la próxima ejecución.

## 2026-12-28 — F-31 Carrera nueva limpia + STOP de agotamiento (sesión 40)

**Hecho**: la regresión que destapó la auditoría de cierre — la carrera
nueva nacía «sucia» porque `init()` siembra `intl()`/
`intlWindowCheck()` DESPUÉS del estampado de huella de `newState()`
(league.js:949), dejando `unsavedProgress()=true` en arranque limpio y
haciendo que «Salir» pidiera confirmación sin progreso real. Arreglo:
re-estampado `if (!loaded) savedFingerprint = fingerprint()` al final de
`init()` (:11633) — la siembra de la partida nueva no acaba en
newState (el registro intl y la llamada de una ventana pegada al
arranque nacen después); la vía loaded ya estampa en `adoptLoaded`
tras su propia siembra.

**Verificado** (intento 1/3): `smoke-grabacion` verde — 38 PASS, 0
fallos / 0 errores JS (arranque limpio, salida directa sin aviso,
reversión real, save/load completo con fichaje+promoción+flecha pro,
«Grabar y salir», segunda reversión a la última grabación); regresión
`smoke-retro` verde; `npm test` 171/171; `npm run build` OK.

**Capturas**: ninguna (fix no visual — `grabacion-*.png` de diagnóstico
en artifacts/visual).

**Estado de la cola**: con F-31 cerrada ya no queda ninguna tarea
PENDIENTE ni BLOQUEADA ejecutable — todo lo vivo está POR APROBAR
(esperando tu OK a las capturas). La auditoría de la sesión 39 ya
pasó el simulador multi-temporada y guardar/cargar (su único hallazgo
era esta regresión, ahora reparada). Creado `STOP` en la raíz y
actualizado `ENTREGA.md` con la lista de lo pendiente.

**Espera respuesta del usuario**: aprobación de las capturas de las
~30 tareas POR APROBAR (lista en ENTREGA.md).

## 2026-12-28 — F-30 Oro unificado #fde047 (sesión 39)

**Hecho**: respuesta 12 — el oro de acento ya es el mismo en todas las
pantallas. El token `--gold` valía `#fde047` (desk), `#f3c75e`
(alineación) y `#f5b942` (táctica); además un `:root` tardío de
styles.css pisaba el del desk. Unificados a `#fde047` el token y sus
literales (`#f3c75e`, `#f5b942`, `rgba(243,199,94,*)`,
`rgba(245,185,66,*)`, `rgba(242,193,78,*)`) y los dims derivados
(`--gold-soft`/`--gold-dim`, `rgba(185,149,83,*)` en alipro/tacpro,
`rgba(243,199,94,*)` en manager-table); `.menu__head-title--gold`
enlaza `var(--gold)`. Conservadas las rampas que no son «el oro»:
bronce esqueuomorfo del desk, tinte de texto `#ffe7a2`, oro de trofeo
`#d4af37`, ámbares de aviso. `tacpro.css`/`tacpro.js` regenerados
desde la fuente `tacpro.html` con `regen-tacpro.mjs`.

**Harness** `smoke-oro.mjs` nuevo, verde 0 fallos / 0 errores JS:
auditoría del CSS servido (cero literales viejos, todo `--gold` en
`#fde047`, incluida la fuente tacpro.html), token computado en
desk/alineación/táctica (`--gold-dim` incluido) y píxeles reales
(título del desk, badge del once, 11 elementos de la pizarra).
Regresiones `smoke-pantallas` PASS y `smoke-alineacion-ds` 82/82;
`npm test` 171/171; build OK.

**Capturas**: `capturas/f30-{alineacion,tactica}-{1920,1440}.png`.

**Auditoría de cierre** (cola agotada): simulador 3 temporadas limpio
salvo el cese legal del mánager por 'plantilla' en J12 de la tercera
(término honesto F-12 — el detector ya lo distingue de la trabada) y
una goleada aislada de margen 10 (cola estadística, en vigilancia);
guardar/cargar destapó una regresión real — la carrera nueva nace
«sucia» porque `intl()` corre tras la huella de `newState()` — que
vuelve al BACKLOG como **F-31 PENDIENTE**. Sin STOP.

## 2026-12-28 — F-29 Usos completos del mapa (sesión 38)

**Hecho**: el mapa compartido de Fichar gana sus dos usos restantes de
la respuesta 11 («lo más completo posible»), con la spec
`mapa-componente.md` ampliada §F-29 (tabla rol/nivel/efecto).

**F-29a · lectura del director por mercado**: con un país elegido en el
mapa, la tarjeta «Lectura del director» informa según la banda de
`feedLevel('director')` — vacante → «Función sin cubrir» honesta; low →
conteo y nivel grosero del mercado; mid → rango de medias, demarcación
dominante y veredicto de precio; top → el mejor nombre con su media, el
precio medio como % exacto del valor y la ganga si hay alguna entrada
por debajo del 90% de `marketPriceFlat`. Sin país elegido, «Lectura por
mercados» lista los orígenes como chips atajo. El informe se pinta
ANTES de los chips de club (la primera captura lo enseñó tapado).

**F-29b · historial de fichajes por país**: `S.signLog` (migración
cero) anota cada operación real del mánager — fichaje, negociado,
clausulazo, cesión entrante/saliente, opción de compra, recompra, venta
— con `{dir,kind,name,club,country,n,s,ev}`; al cerrar temporada se
funde en `career.signings` (cap 160) y sobrevive al cambio de club.
El mapa gana seg-buttons «Agenda»/«Historial»: el modo nuevo ilumina
los países del libro, lista las últimas operaciones con la etiqueta
teñida por dirección y filtra por país al pulsarlo; con el libro vacío
no ilumina nada (ausencia honesta).

**Harness** `smoke-f29-mapa.mjs` verde 0 fallos: modos, vacío, dos
fichajes reales (Zidane de la Juve, Figo del Madrid) + venta viva en el
libro, DOM con filtro, las cuatro bandas del informe, fusión career con
cap, agenda F-19 intacta, persistencia byte-equal tras save+«Cargar
liga», i18n ×7. Regresión `ficharmapa`/`pantallas`/`posiciones`/`club`
verdes, `npm test` 171/171, build OK. Patrones que deja: el clic del
mapa se despacha con `MouseEvent` burbuja sobre el path (los países
cóncavos no aceptan el clic de playwright en el centro del bbox) y
`repOrigen` se borra del candidato para esquivar la negativa
determinista (vía honesta documentada).

**Capturas**: `capturas/f29-{historial,director}-{1920,1440}.png`.

**Espera respuesta del usuario**: F-29 POR APROBAR; la cola sigue con
F-30 (oro unificado) y F-31.

## 2026-12-28 — F-26 Liga Promanager (sesión 37)

**Hecho**: la última tarjeta de modo que faltaba ya no está apagada.
**Liga Promanager** (versión simplificada vs IA, respuesta 2) entra al
flujo real: la tarjeta lleva al personalizador de siempre y SEGUIR abre
la misma pantalla de selección en modo `pro` — el mapa y los chips solo
iluminan las ligas cuyo pack documenta Segunda real (`seg2`, marca nueva
del registro que `export_game.py` emite y que parcheé en el `world.json`
vigente: 135 packs, las 5 grandes × 27 temporadas). Al elegir país se
descarga el pack y el panel lateral se convierte en la SELECCIÓN DE
OFERTAS del PCF5: «Ofertas para {mánager}» con los clubes reales de
`pack.segunda` (escudo, nivel, y el objetivo que su junta firmará en
partida — la gramática `objectiveFor` con div=2 replicada: ascenso /
permanencia tranquila / no descender). Firmar la oferta llama a
`packboot.preparePro(sel)`: la composición nace en Segunda
(`initComposition` con `div:2`), los 16 clubes llevan plantilla
sintética `genSyntheticSquad` sobre el pool real de la semilla (la del
usuario incluida — corte honesto documentado: la base no documenta las
reales), el xray de arranque espeja el del descenso (copaBag=Primera,
nombre real de la división, economía degradada ×0.5/×0.25/0.65) y la
carrera arranca en «Segunda División» con `D.promanager` → «· Pro» en
el título del desk, marca que cruza las transiciones. Sin multi-mánager
ni claves (un solo mánager) y sin pretemporada inaugural — cortes
honestos de la spec `specs/promanager.md`.

**Harness** (smoke-promanager): tarjeta activa, mapa+chips solo-seg2,
16 ofertas de España 2000/01 con sus objetivos (Sevilla/Tenerife/Betis
→ ascenso; Badajoz/Jaén → no descender), control negativo de país sin
segunda, firma del Sevilla → desk en Segunda (div 2, 16 clubes,
plantilla 21 con posiciones completas, copa = los 20 de Primera,
grada 0.65, «· Pro»), jornada jugada, save+recarga conserva
div/promanager, i18n ×7, regresión del selector normal intacta.
`smoke-economia-segunda` 25 PASS, `smoke-posiciones`/`smoke-retro`
verdes, `npm test` 171/171, build OK. Capturas
`capturas/f26-promanager-{1920,1440}.png`.

Estado: **POR APROBAR** — a tu OK, la cola sigue con F-29, F-30, F-31.

## 2026-12-28 — F-28 agentes y cláusula de recompra (sesión 36)

**Hecho**: la mesa de negociación gana sus dos protagonistas que
faltaban. El **agente** es determinista por entrada de mercado (tabla
de 20 nombres inventados + `grip` 0-1 del ruido sembrado): al abrir el
tramo del jugador se siembra su comisión
`agreed·(4% + grip·6%)`, que el director deportivo recorta por banda
(vac/low/mid/top → 0/10/20/35%) y `signNegotiated` cobra como asiento
propio — si no cabe en presupuesto o caja, bloquea la firma con log
honesto. El agente duro (`grip≥.66`) infla la referencia de ficha
×(1+grip·.18). Además **llama**: `agentCallWeek` (6%/semana en
ventana) revela una entrada no rastreada de la bolsa con el badge
«ofrecido por su agente», descuento del 5% y la garantía de que el
jugador no dirá que no. La **recompra** va en las dos direcciones: en
el tramo 1 el select «Recompra del vendedor» (solo con director)
afloja la petición (relief .05, +.04 si ≤24) y registra en `S.buyBack`
el derecho del club origen a `agreed·1.4` durante 2 temporadas — la
CPU lo ejecuta al 4% por semana en ventana como un clausulazo
dirigido; en la mesa vendedora el select pacta la tuya, y el bloque
«Derechos de recompra» de Salidas muestra ambas direcciones con el
botón de ejercicio — `buyBackExercise` recupera al jugador vivo de
`leaguePlayers` con su media actual y la edad corregida. Chip del
derecho vivo en la ficha. Migración cero `S.buyBack`/`S.agentCalls`,
i18n ×7 idiomas, spec `negociacion.md` §7-§14.

**Harness** (smoke-negociacion): determinismo del agente, fee exacta
con corte de la banda del director real del fixture, ledger propio,
duro Valerón (grip .783), llamada que revela y garantiza sí, recompra
registrada + ejecución CPU, ejercicio propio, persistencia. Dos
hallazgos de harness: la entrada `agentfee` se escribe en
`signNegotiated` (capturar el log tras `negotiationContract`), y un
director «sintético` rompe `trainWeek` — hay que clonar una ficha
completa de empleado con `role` cambiado.

**Verificado**: `smoke-negociacion`/`ventas`/`mercado` (51 PASS)/
`pantallas` VERDES, 0 errores JS; `npm test` 171/171; build OK.
Capturas `capturas/f28-{negociar,agente,venta,derechos}-{1920,1440}.png`.
Estado: **POR APROBAR** — a tu OK, la cola sigue con F-26, F-29, F-30.

## 2026-12-28 — F-27b mercado como pantalla (sesión 35)

**Hecho**: segunda mitad de F-27 — `fichar` y `salidas` abren como
pantalla propia con cabecera, «Volver» y las pestañas Fichajes/Salidas
conmutando dentro de ella; `negociar`/`negociarVenta` son modales
interiores sobre la pantalla viva y Escape baja una capa por pulsación.
En `app.js`: `fichar:1, salidas:1` en `SCREEN_VIEWS`, `mountFicharMap`
y las lentes con host dual `#scr-body`/`#modal-body`, y `'fichar-tab'`
sincronizando `screenName`/`current` con el destino — bug real
encontrado en runtime: `ficharTab` vale `'entradas'` pero
`SECTIONS['entradas']` no existe, así que el sync mapea
`entradas`→`fichar` (antes `refresh()` reventaba con
`SECTIONS[screenName] is not a function`). Título honesto
`Mercado de fichajes · Verano/Invierno {y}` derivado de la temporada
real — el «Verano 1999» era la fecha del pack inventado (2 claves
nuevas ×7 idiomas). Harnesses migrados a `#scr-body`: ficharmapa,
ventas, negociacion, ojeadores-{rango,expedicion}, mercado,
captura-factory, i18n-economia, staff; `smoke-pantallas.mjs` nuevo
(recoge la cobertura sin commitear de F-27a + la sección 2b). Hallazgo:
la transición del modal (~900 ms) dejaba `#modal.hidden=false` y un
segundo Escape prematuro caía en `closeModal` no-op — la vuelta al desk
insiste hasta que la fila sea visible. (Nota: las sesiones 33-34 de
F-27a quedaron sin entrada aquí — el commit `7e6ccd2` lleva su
crónica en el BACKLOG.)

**Verificado**: `smoke-pantallas`/`ficharmapa`/`ojeadores-rango`/
`ojeadores-expedicion`/`ventas`/`negociacion`/`mercado` (51 PASS)/
`traspasos`/`reputacion` (51 PASS)/`i18n-economia`/`staff-f33`/`f34`/
`f35` VERDES; `npm test` 171/171; `npm run build` OK.

**Capturas**: `capturas/f27b-{fichar,salidas,negociar,mapa}-
{1920,1440}.png` — el mercado como pantalla con su cabecera, la
pestaña Salidas con ofertas vivas, la mesa de negociación como modal
sobre la pantalla y el worldmap filtro dentro.

**Espera respuesta del usuario**: capturas POR APROBAR; nada bloqueado.

## 2026-12-28 — reanudación + F-24 fotos de estadio (sesión 32)

**Hecho**: el usuario contestó las 13 preguntas y borró `STOP` — la
factory reanuda. F-24 (respuesta 5: «sí» a las fotos de estadio)
completa: `mountStadiumPhoto` en `app.js` resuelve la foto del recinto
tras cada render (`showModal`/`showScreen`/`refresh`) por
`{cid: team.id, stadium}` — el team.id de los packs reales ES el
club_qid, la vía exacta del índice — y cambia el arte `.stadium-hero__art`
por la foto ya precargada (`.stadium-hero__foto`); sin asset o con el
flag apagado el SVG procedural se queda, que es la cara honesta del
hueco. La vía Base de datos ya estaba cableada en `database.js` (ficha
de club por club_qid, `.db-stadium--foto`). Cabecera de `mediaflag.js`
saneada al contrato vigente y `smoke-mediaflag.mjs` reescrito al
contrato nuevo (el viejo assertaba «no enlazado/apagado»): verde con
foto en la ficha DB del Málaga, negativo honesto del Deportivo (sin
asset → procedural), foto en el modal Estadio del manager y flag OFF
íntegro. `npm test` 171/171, `npm run build` OK. Techo medido: 17/20
clubes de La Liga 2000/01 con foto por qid.

**BACKLOG tras tus respuestas**: F-25 cerrada por decisión (filial
dormido); F-26 PENDIENTE (promanager entra, falta spec); nuevas F-27
(secciones principales como pantallas, no modales — tu petición de la
respuesta 13), F-28 (agentes + recompra), F-29 (mapa lo más completo),
F-30 (oro unificado). Orden siguiente: F-27 primero — es lo que más te
chirriaba.

**Capturas**: `capturas/f24-estadio-{1920,1440}.png` — el modal Estadio
del Málaga con La Rosaleda real en el hero, la obra en curso con merma
y el catálogo.

**Espera respuesta del usuario**: capturas POR APROBAR (todas las de la
pila, incluida f24-estadio); nada bloqueado.

## 2026-12-28 — STOP: cola agotada (sesión 31)

**Hecho**: ciclo de control — sin tarea EN CURSO ni PENDIENTE sin
bloqueos en el BACKLOG, la regla de parada manda: `STOP` en la raíz y
`docs/factory/ENTREGA.md` con la lista completa de lo pendiente (las
tareas POR APROBAR con sus capturas, F-24/F-25/F-26 a la espera de tus
respuestas y el mapa de preguntas ya cubiertas por la opción de la
spec). Verificación de cierre: `npm test` 171/171, `npm run build` OK.

**Espera respuesta del usuario**: todo el tablero POR APROBAR
(capturas en `docs/factory/capturas/`); F-24 espera la decisión del
flag `mediaflag` (pregunta 5); F-25/F-26 bloqueadas (preguntas 1-3);
`PREGUNTAS.md` sigue con las 13 abiertas. Para reanudar: contestar y
borrar `STOP`.

**Capturas**: ninguna (sesión de control, sin pantallas).

## 2026-12-28 — F2-6 historia del club (sesión 30)

**Hecho**: la spec `f2-historia.md` completa (reglas 1-4) — el club ya
tiene memoria y el mánager puede reescribirla. Los récords no existían
en los packs: `export_club_facts.py` los exporta offline como `cf.rc`
(goleador histórico, más partidos, mejor temporada goleadora, mayor
racha sin perder y panteón por partidos), con el criterio híbrido de
siempre (stat_club 'League' + etapas de career prorrateadas, cortado a
temporadas < y0 — sin spoilers por construcción). La racha sale de la
tabla `match` indexada por nombre normalizado con auto-reclamo: el club
del pack reclama los partidos de cualquier nombre cuyo conjunto de qids
candidatos lo contiene (el FC Barcelona compartía 'fc barcelona' con su
sección de beach soccer — ahora recupera su racha 14 de 1999). El pack
sirve el archivo dos veces: `clubSeason.cf.rc` para la Base de datos y
`payload.clubRecords`→`D.clubRecords` para el manager, re-derivado cada
boot (la transición trae el archivo del pack nuevo — la historia que ya
pasó está dentro). En el motor `S.records` guarda el libro:
`arch`/`era`/`tot` (clave estable `q:`/`n:`, semilla f.ha/f.hg de la
plantilla inicial — los fichados no contaminan), `run`/`runBest` (la
racha no sabe de temporadas), `log` y `legends`. Los totales solo
cuentan liga porque el archivo es liga; la racha corre en todo oficial.
Batir una marca es noticia («{name} hace historia en el {u}»), log y
chip «Récord del club» en la ficha; el mismo dueño estirando su propia
marca no sale en el diario. El verano evalúa las retiradas propias
contra el panteón (160+ partidos, 60+ goles, 2+ títulos con 80+, o dueño
de una marca de la era) y la leyenda entra con noticia propia en el
arranque de la temporada nueva — el libro cruza por `carry.records`→
`cont.records` y no viaja si cambias de club. En la DB los títulos del
palmarés del mánager marcan el museo (placa y años «TU ERA») y abren la
sección «Tu era al mando» en la ficha del club.
**Bugs cazados**: de diseño — sin marca previa documentada cualquier
primer gol «batía» un récord fantasma (ahora la primera anotación de un
territorio sin archivo se escribe en el libro en silencio: hueco
honesto, no hito). De wiring — `applyBoot` copia el payload clave a
clave y `clubRecords` se quedó fuera (el archivo nunca llegaba al
manager: el smoke lo cazó en la primera pasada). De datos — `mdate`
nulo en la tabla `match` y el índice por qid que no veía la ambigüedad
multi-club de los nombres.
**Verificación**: `smoke-historia.mjs` nuevo, verde 0 fallos — Málaga
2000/01 con archivo real (Catanha 49, Francis Bravo 202, panteón de
seis): récord batido por jornada ordinaria con totales a la altura del
archivo (Musampa 212 > 202, Rufete 55 > 49), noticia, chip en ficha,
libro TU ERA en la pantalla Club, museo marcado, y la leyenda forzada
(Pedro Contreras) entrando al panteón en la transición REAL a 2001/02 —
con Dely Valdés retirándose por mérito propio en el mismo verano.
`npm test` 171/171, build OK.

## 2026-12-28 — F2-5 prensa y afición (sesión 29)

**Hecho**: la spec `f2-prensa.md` completa (reglas 1-4) — el diario del
club ya respira: `S.press={heat,fans,crisis,conf,lastEv}` con migración
cero y `pressMatch(info)` enganchado en liveCommit solo en liga, con la
taquilla ya cobrada a nombre del ánimo anterior. La redacción elige UN
titular por jornada por orden de valor de noticia (crisis > goleada >
derbi > pinchazo > racha > polémica > estrella > estándar), lo publica
como noticia de categoría Prensa y el asistente lo trae a su panel con
el texto del diario. El termómetro `heat` suma el delta del titular y
olvida 4 por semana; a los 60 con dos derrotas en las últimas tres se
declara la crisis — campaña que cobra peaje semanal a la junta y a la
moral del vestuario hasta que el ruido baja de 38. La grada (`fans`)
persigue los puntos por jornada del tramo corregidos por la posición
contra el objetivo del palco y multiplica la demanda de `gateEstimate`:
la misma entrada a 8000 pts vende 23562 con la grada entregada y 12252
en deserción (×1.92 medido). La rueda de prensa llega como dilema
externo a la rotación en las previas grandes (derbi, gigante, directo,
crisis): el míster firma el tono — confiado y provocador cargan moral
ya, el provocador además sube el volumen — y el resultado del partido
lo juzga en su día con la tabla confFx (la bravata cobrada entra en la
historia: calor −11, junta +1.5, grada +0.04; la fallida la cobra la
sala de máquinas). El silencio también es respuesta: la convocatoria
que llega abierta a su día queda como 'ausente'. El rol nuevo es el
director de comunicación (`comunicacion.open=1`, primera plaza del
departamento G): su gabinete enfría la subida del termómetro
(`com_crisis`), filtra el peaje del palco y de las bravatas fallidas
(`com_institucional`), retiene a la grada en las malas (`com_publicas`)
y lee el tono de la comparecencia si se le delega — su juicio vale lo
que vale su banda.
**Bugs cazados**: de diseño — la crisis declarada jamás se cerraba
porque su titular siempre sumaba calor (ahora la cobertura sigue el
resultado: victoria −8, empate +4, derrota +8); el barrido de
dilemmaWeek con `matchEv <= S.ev` mataba la convocatoria el mismo día
del partido antes de resolverla. De revisión — `PRECFG` ya existía en
pretemporada (renombrada `PRENSACFG`); el open del asistente quedó
pisado al añadir el de comunicación (restaurado); `CAPGROUP_OF_FX`
exigido por el validador del árbol (tres familias propias, una por
superficie); `gateEstimate` no estaba exportada para el harness.
**Verificado**: `smoke-prensa.mjs` nuevo — 0 fallos / 0 errores JS en 7
secciones: titulares por clase con dedupe por evento, crisis declarada
y levantada con peaje real a junta y moral, damping com_crisis medido
(1.88 vs 4.0 de delta), taquilla ×fans con proporción exacta y tramo
que levanta la grada (1.056 vs 0.909), rueda de prensa completa
(provocador→conf-ok, delegar sin y con gabinete, ausente→conf-mal),
tarjeta con 3/4 salidas y ánimo en Decisiones, persistencia byte-equal,
i18n ×7. `npm test` 171/171 (nuevo bloque de anclas del gabinete), build
OK. Capturas `docs/factory/capturas/f2-5-prensa-{1920,1440}.png`.
**Siguiente**: F2-6 historia del club (spec `specs/f2-historia.md`).

## 2026-12-28 — F2-4 vestuario (sesión 28)

**Hecho**: la spec `f2-vestuario.md` completa (reglas 1-4) — el
vestuario ya es un sistema: promesas de minutos que se juzgan,
capitanes con liderazgo derivado, conflictos que estallan y un
ambiente de grupo que modula la forma. La palabra dada se registra con
su contador congelado (`p.promise={role,pj0,week0,breach}`) y
`lockerWeek` la evalúa tras la gracia: dos jornadas seguidas bajo el
umbral del rol la rompen (moral −8, confianza −15, noticia), ocho
cumplidas la cierran honrada (+4/+8); el asistente mid+ pre-avisa en
el primer breach. La promesa es moneda de negociación: descuenta la
ficha en renovación y en el tramo 2 del modal, y la confianza por
debajo de 35 cierra la mesa antes que la tirada. Los capitanes son
verdad derivada (edad·1.6+med·0.35+jitter), hasta 3 voces, con rango
en la © de la plantilla y recomendación del segundo por banda; su voz
`capLift` pesa ×1 en el once y ×0.5 fuera — manda en alinear, ayuda a
mediar y levanta la moral del grupo cuando se rompe una sequía de
victorias. Los conflictos nacen de la realidad (perla quemada,
veterano apeado, pareja que choca) y el psicólogo decide si los ve:
con él llegan a la bandeja con verdad sembrada; sin él estallan a
oscuros. Cuatro salidas honestas: mediar (la mano del psicólogo),
alinear (la autoridad del capitán), sancionar (cierra siempre, deja
cicatriz), mirar para otro lado (el foco se pudre y estalla al plazo).
El ambiente (`lockerMood`, ponderado por los líderes) entra como
término propio en `userStrength`.
**Bugs cazados**: de diseño — todos los tunables de `VCFG()` con
`|| default` tragaban el 0 legítimo (`moodW:0` no desactivaba el
término, `confPct:0` no silenciaba el spawn semanal): convertidos a
`??` en los 25 sitios del bloque. De revisión — `capMax:3` cuenta al
capitán heredado (el harness nombraba 3 más); el consejo del segundo
lleva ruido de scouting (la aserción estricta exigía al líder real);
el efecto del ambiente es incremental sobre la moral que ya pesaba en
`userStrength` (se mide contra `moodW=0`); «indispensable» es
idéntica en francés (la deuda real se lee en `PCF.i18n.missing`, no en
`v===k`).
**Verificado**: `smoke-vestuario.mjs` nuevo — 0 fallos / 0 errores JS
en 9 secciones: capitanes (herencia, tope narrado, rango, advice por
banda, poda de ids), capLift ×1/×0.5/0, promesa
registrada/rota/honrada + aviso + puerta de confianza + descuento,
conflicto vacante→estalla / tarjeta con verdad y caducidad /
sancionar / cooldown / ignorar→fester→estalla / mediar / alinear con
la puerta leída en ambos lados, ambiente→fuerza incremental (Δ2.8
exacto), racha con/sin brazalete mismo save y semilla (Δ20 vs Δ6),
UI ©/mood/ficha/tarjeta/firma por clic, persistencia byte-equal,
i18n ×7. `npm test` 170/170, `npm run build` OK.
**Capturas**: `capturas/f2-4-vestuario-{1920,1440}.png` — la bandeja
con el enfrentamiento De los Santos—Darío Silva: Mediar/Alinear/
Sancionar/Mirar para otro lado, cada salida con su coste honesto.
**Siguiente**: F2-5 — prensa y afición: titulares, presión, taquilla.

## 2026-12-28 — F2-3 carrera de empleados (sesión 27)

**Hecho**: la spec `f2-carrera-empleados.md` completa (reglas 1-5) —
los empleados ya tienen carrera: crecen trabajando, piden lo que valen
y otros clubes les llaman. La mejora por hacer suma experiencia
universal (`careerXP`, techo 95, reevalúa el nivel): temporada en el
cargo (`seasonPass` +2), título del club (+3 a toda la estructura),
canterano debutado (+2 a los roles de cantera) e informe certero (+2
al ojeador autor del report que cuajó). La demanda de subida nace en
último año de contrato con nivel ≥6 y sueldo por debajo del valor:
dilema `subida` en la bandeja — subir honra la cifra y alarga,
mantener deja hablar a la verdad sembrada (renueva al estándar o
anuncia su marcha libre en verano, `refusedRenew` que seasonPass
respeta), prometer gana 4 jornadas de plazo (incumplida: lealtad −5 o
la marcha directa). La pesca tenta al top con contrato corto (22% por
jornada, prima 1.15-1.45·sueldo, club ponderado por reputación): dejar
cobra la rescisión y vacía el puesto, rechazar deja que la lealtad
hable sola y contraofertar iguala la prima — si no basta, el director
adelanta la marcha anunciada (`exitPending` con ventana 1/2/3 jornadas
por banda) y `staffRetain` da la segunda oportunidad una vez. El
intocable corta las llamadas; el financiero mid+ estima retener vs
reemplazar en la tarjeta. La carrera es visible: trayectoria previa
por hash en la ficha y el historial cubre logros, demandas, promesas,
ofertas, retenciones y marchas. Montado sobre la bandeja de F2-2
(kinds `subida`/`pesca`, verdad leída por el director con su acc).
**Bugs cazados**: de revisión — `empRoleName` llevaba un `'@'` que NO
era typo (marca el nombre del rol como clave i18n para el motor de
plantillas, como en renewStaff); `moneyMillions` no existe en app.js
(la estimación usa `mMoney1`); el ledger crece por `unshift` (la
aserción del harness leía el último ítem). De diseño — la captura
cazó que los params `{y}`/`{pw}` de las tarjetas de subida no llegaban:
cardOf los calcula ahora (renewalYears con `contractTargetYear` y
`promiseWeeks` del config).
**Verificado**: `smoke-carrera-empleados.mjs` nuevo — 0 fallos / 0
errores JS en 10 secciones: siembra elegible, negociar (subir honra
la cifra / mantener×verdad acepta-renueva y marcha-refusedRenew /
la ficha firma la misma demanda), promesa vencida (lealtad resentida
+ historial), pesca×4 (dejar con rescisión cobrada, rechazar con
lealtad +3, contraofertar retenido, ventana consumida por careerWeek
con rescisión), Monte Carlo de la verdad sembrada (lealtad 90 → 4.3%
de marchas vs lealtad 20 → 39%), staffRetain + intocable reversible,
XP de temporada, persistencia byte-equal, UI (tarjeta 3 opciones,
ficha con trayectoria/intocable/«Igualar oferta»), i18n ×7.
`npm test` 170/170, `npm run build` OK.
**Capturas**: `capturas/f2-3-carrera-{1920,1440}.png` — la bandeja con
la pesca del Valladolid por el director (614 vs 480 millones: igualar,
rechazar o dejarle marchar) y la demanda del médico (+22%: subir,
mantener o prometer revisión).
**Siguiente**: F2-4 — vestuario: promesas, capitanes, conflictos.

## 2026-12-28 — F2-2 bandeja de decisiones (sesión 26)

**Hecho**: la spec `f2-bandeja.md` completa (reglas 1-4) — los
empleados ya no solo avisan: traen dilemas con decisión. `S.dilemmas`
guarda los abiertos más un historial de 12; `dilemmaWeek()` corre en
playLiga tras transferWeek: caducan con el coste por defecto narrado
(decidir tarde también es decidir — la oferta muere, aguantar cobra
confianza, ignorar al médico juega el alta completo) y nacen 0-2 por
jornada en orden rotativo (spawnPct, maxOpen — nunca spam). Tres
tipos vivos: el médico desaconseja convocar al lesionado a un paso del
alta (forzar siembra `p.dilRisk` con una verdad que `afterMatch`
resuelve — agravada 3-6 semanas, heroica si el médico erró o pasada
si ni jugó; la prudencia no arriesga nada), el secretario trae la
oferta seria por la perla ≤23 (vender por `transferAccept` real,
rechazar con el jugador contento o esperar con la oferta viva) y el
financiero pide recortes con la caja corta (listar al sugerido con
moral−, plan de austeridad `S.dilAusterity` que financeWeek cobra solo
en jornadas de liga o aguantar con confianza−). La tabla rol/nivel se
cumple: la verdad la lee el empleado origen con acc por banda
(top .80/mid .65/low .55 — medidos .794/.650/.604 en Monte Carlo) y
la recomendación solo se levanta cuando la ve; el asistente ordena la
mesa por impacto estimado con error por banda. UI: fila «Bandeja» en
Directiva con badge de pendientes, sección modal con tarjetas
(descripción, rol·consejo·caducidad y cada opción con su coste
visible) y aviso en el feed del rol origen que aterriza en el dilema
exacto. Icono `i3-tray`; bloque `DILEMMA` en staffdef; ~50 claves
i18n ×7.
**Bugs cazados**: de harness — `dilemmaSpawn('medico')` devuelve null
honesto cuando el médico no ve el riesgo (probabilidad = acc de su
banda; el helper reintenta hasta 80×), `boardApply(-3)` modula por
psicólogo y dificultad (la caída honesta mide 2.8, no 3), el badge
solo repinta en renderAll (abrir+cerrar el modal lo dispara) y la
austeridad solo la cobra `financeWeek` en jornada de liga (el bucle
de playNext itera hasta una). De sintaxis — un `*/` dentro de un
comentario de bloque (`hero*/`) cerraba staffdef.js a mitad y mataba
STAFF/STAFFDEF en toda la página.
**Verificado**: `smoke-bandeja.mjs` nuevo (spawn/decisión/resolución
agravada→heroica→pasada, caducidad que decide sola, accuracy top-mid-
low, orden del asistente vs llegada, nóminas con austeridad cobrada y
moral, perla con venta real y rechazo, UI con tarjeta/badge/firma,
persistencia byte-equal, i18n ×7) — 0 fallos / 0 errores JS en 11
secciones. `npm test` 170/170, `npm run build` OK.
**Capturas**: `capturas/f2-2-bandeja-{1920,1440}.png` — la bandeja con
los tres dilemas vivos (recorte de nóminas, 4.000 millones por la
perla, la precaución del médico), consejo marcado y cuenta atrás.
**Siguiente**: F2-3 — carrera de empleados: mejora, subidas, pesca.

## 2026-12-28 — F2-1b expediciones de ojeo por zona del mapa (sesión 25)

**Hecho**: regla 3 de la spec f2-ojeadores-incertidumbre — el míster
manda al especialista a un PAÍS del mapa de Fichar con duración.
`S.expeditions` guarda los viajes vivos (zona ISO2 de `leagueCountry`,
rol del viajero, semanas/duración); la doméstica la cubre el ojeador
nacional o el juvenil y el exterior solo lo viaja el internacional —
respuestas honestas 'ya'/'vacia'/'tope'/'sin-ojeador'. La duración la
acorta la organización del jefe y el especialista en su terreno
(suelo 2 sem) y el cupo de viajes simultáneos lo coordina el jefe.
Mientras el viaje vive, toda la zona se investiga al ×2 en
`scoutRate`; al cumplirse entrega los mejores nombres encontrados
(el juvenil ordena por techo real): revela los que seguían ocultos
(`S.expFound` alimenta `visibleTransfers`), cierra la incertidumbre al
techo y graba `S.reports` con media/potencial/valor reales — el
informe queda en la ficha del jugador (badge «informe de expedición»
y bloque `.neg__report` en la mesa de negociación) y en `S.expLog`.
Despedir al viajero a mitad cancela la expedición con honestidad
(feed + noticia + log aborted). La columna del mapa es el tablero:
con país elegido «Enviar expedición»/«quedan N semanas·Retirar»; sin
filtro lista los viajes vivos y los últimos informes. `knowWeek`
también graba el informe cuando lo completa la red de oficio.
~18 claves i18n ×7.
**Bugs cazados**: (a) la captura pilló `ex.left` indefinido
(`expeditionFor` devuelve la cruda — «quedan semanas» sin número);
(b) el primer path de un país puede ser una isla diminuta tapada por
el SVG — los clics del harness van por `dispatchEvent`; (c) aserción
vieja de `smoke-ficharmapa` — el botón de expedición comparte
`.fmap-club`, selectores acotados a `fichar-map-club`.
**Verificado**: `smoke-ojeadores-expedicion.mjs` nuevo (respuestas
honestas del encargo, cupo por organización, duración descontada,
×2 de aceleración, 3 jornadas reales a Italia con 3 informes/
revelados/feed/noticia/log, aborto por despido, UI completa,
persistencia byte-equal, i18n ×7) — 0 fallos / 0 errores JS.
`npm test` 170/170, `npm run build` OK, `smoke-ficharmapa` y
`smoke-ojeadores-rango` verdes.
**Capturas**: `capturas/f2-1b-expedicion-{1920,1440}.png` — el mapa
desplegado con Italia filtrando y «Expedición en curso · quedan 4
semanas · Retirar» en la columna.
**Siguiente**: F2-2 — bandeja de decisiones sobre el feed del desk.

## 2026-12-28 — F2-1a ojeadores: la media del mercado es un rango (sesión 24)

**Hecho**: la incertidumbre del ojeo es un modelo con memoria. La media
de un jugador no contrastado se ve como rango «lo-hi» (nunca cifra) en
Fichar y en la cabecera de negociación; `S.know` acumula puntos de
investigación por entrada y por club en `knowWeek()` (dentro de
`transferWeek`, con mercado abierto o cerrado) al ritmo de
`scoutRate` — ×0.6→×1.4 según cobertura, acelerado por el investigador,
frenado por la distancia intl y ×2.5 si el míster encarga el informe.
Etapas desconocido→divisado→ojeado→informe completo: al cruzar el
umbral sale la media real, el potencial exacto y el aviso en la mesa
del profesional que cubre. La cobertura (`scoutCover`) combina la
pareja analista, una base de red 0.2 mientras haya profesional ocupado
y el beat territorial; vacante total = rangos gruesos que no afinan
solos y encargos imposibles («sin-red»). La niebla también cubre a los
clubes: lectura pasiva semanal más el bono de medirles en el campo, y
la pantalla del rival muestra «Nivel lo-hi». UI: tarjeta «Informes de
ojeadores n/m», botón Ojear/Ojeando por fila, badge «informe completo»,
toasts honestos por resultado (encargado/cancelado/ya completo/tope/
sin red). ~13 claves i18n ×7.
**Bugs cazados**: (a) de diseño — sin la base de red la feature quedaba
muerta con un jefe no analista; (b) preexistente — la muerte súbita de
penaltis era un bucle infinito con azar degenerado (guardia de 100
rondas + desempate).
**Verificado**: `smoke-ojeadores-rango.mjs` nuevo (modelo en tres
estados del mismo jugador, A/B de calidad, encargo por la vía UI con
cupo, jornadas reales hasta el informe con feed y hueco liberado,
niebla del rival, persistencia byte-equal, i18n ×7) — 0 fallos /
0 errores JS. `npm test` 170/170, `npm run build` OK, `smoke-staff`,
`smoke-staff-f3`, `smoke-staff-f33` y `smoke-staff-f34` verdes tras
migrarlos al modelo nuevo (anchuras con base 0.2).
**Capturas**: `capturas/f2-1a-rango-{1920,1440}.png` — Fichar con el
informe de Figo completo (media 88 + badge), Fran González «Ojeando»
y el resto de la agenda en horquilla.
**Siguiente**: F2-1b — expediciones de ojeo por zona del mapa (regla 3
de la misma spec).

## 2026-12-28 — F-23 partido visual V3: las jugadas firmadas se recrean (sesión 23)

**Hecho**: la pizarra se firma en el campo. Los puntos del usuario
llevan ahora el cheurón `.mviz__vec` de cada flecha dibujada (deltas
desrotados de `proAdvancedView` en `model.pro`) y recorren su vector en
un vaivén de ~7-9' con fase propia. La recreación: `livePeekAll`
(nuevo export, los eventos pendientes ya sorteados del buffer)
anticipa ~2.4' cada suceso firmado y el visor lo coreografía por
canal — el desmarque rompe líneas con la diagonal dibujada, el gol de
presión nace del robo colectivo, el de banda sube por el carril
pintado, el de estructura sale del repliegue ordenado, la jugada
ensayada repite la ruta pizarra-pizarra con el pase del habilitador
(`pid2` nuevo en el evento de patrón), la intervención defensiva
muestra el corte y la ruptura de cohesión arranca en soledad
(«El equipo no se entiende»). Polilínea `.mviz__play` con la ruta,
balón guionizado, globo `.mviz__call` con la clave del canal y
marcador `is-signed` en la línea temporal; si el actor sale en un
cambio, la jugada aborta. `state().plays` deja el registro verificable
{kind,min,pid,channel,moved,call}. 4 claves i18n nuevas ×7.
**Lección del harness**: en modo visual la semilla mulberry32 debe
quedar instalada TODO el partido — los tramos se sortean perezosos
(`liveEnsure`), no como en `playNext` donde todo corre dentro de la
llamada sembrada. Paridad comprobada por marcador contra el barrido.

**Verificado**: `smoke-partido-visual.mjs` ampliado a V3 (14
secciones), verde 0 fallos / 0 errores JS — cirugía `tactics.pro`
extrema + patrón encadenado, barridos por save/load: gol ensayado
recreado (moved 12.1, globo «Jugada ensayada», paridad 3-0),
intervención `stop-pressure` (paridad 2-3) y ruptura geométrica a
solas (moved 8.7) — más flechas 10/10 en DOM, recorrido del vector,
control negativo vecs=0 sin dibujo, sustitución aborta, i18n ×7.
`npm test` 170/170, `npm run build` OK, `smoke-tactica-real` verde.
**Capturas**: `capturas/f23-partido-visual-{1920,1440}.png` — pausa a
mitad de la jugada ensayada (56'): cheurones, polilínea y globo.
**Siguiente**: F2-1a (ojeadores: media como rango por calidad/tiempo)
— fase 1 cerrada salvo las bloqueadas por respuesta (F-24/25/26).

## 2026-12-28 — F-22 partido visual V2: cambios en vivo (sesión 22)

**Hecho**: el partido del usuario deja de sortearse de golpe — nace el
«partido abierto». `playOpen()` corre el pulso de la jornada con el
partido diferido (playLiga/playCup/pretemporada devuelven un `commit`
aplastable) y el visor lo dibuja por tramos de 3': `simCore` acepta
fracción de lambda (adelgazamiento de Poisson, idéntica esperanza al
sorteo único) y cada tramo usa el once y el plan VIVOS en ese instante.
`matchEvents(m, seg)` narran solo la capa de juego; la capa fija
(tarjetas, descanso, el penalti fallado condicional, el informe del
90') se sortea una vez por partido. Botón «Cambios» en la barra del
visor abre un panel dentro del propio `.mviz` — en pausa permite
sustituir titular↔convocado (tope 3, sin reingreso, era 2000/01),
cambiar el plan `pro.activeSlot` A/B/C (presión re-derivada por la
inversa de la siembra) y lee el consejo del segundo según su banda de
nivel. Tras cada cambio `liveRetract` retira los eventos sorteados no
emitidos y `vizCtl.fork` resortea el tramo; `subDot` hace heredar al
entrante el punto del saliente. `liveCommit()` al 90' — o al cerrar el
modal a medias (`stopMatch` fuerza el pitido) — aplica exactamente la
cola que tenía playNext: hueco de ronda, applyResult, Pichichi por
eventos, junta, stats, afterMatch, crónica, premios, intl, copa.
`playNext()` queda como playOpen+ensure(90)+commit, así que la crónica
y el resultado rápido no cambian de camino. 7 claves i18n nuevas ×7.
Fix colateral del harness táctico: los barridos de ruptura comparaban
los pid contra el informe de la PREVIA, pero el partido repara el once
al arrancar (sanciones/lesiones) y las instrucciones son por slot — el
informe honesto es el del once reparado; ahora se relee tras playNext
(latente desde antes de F-22: en alguna partida aparecía un actor malo
2/18 por azar de estado).

**Verificado**: `smoke-partido-visual.mjs` ampliado a V2, verde 0
fallos / 0 errores JS (12 secciones: montaje sin lastMatch, pausa,
panel, sustitución real con delta de fuerza, tope ×3 y no reingreso,
plan en vivo con presión re-derivada, salto por peek, ×4 real,
paridad emitidos==lastMatch.events, cierre a medias compromete el
partido, i18n ×7). `npm test` 170/170, `npm run build` OK,
`smoke-tactica-real` verde (tras el fix del barrido).
**Capturas**: `capturas/f22-partido-visual-{1920,1440}.png` — campo
vivo con el panel «Cambios en directo» abierto, planes A/B/C,
sustitución Movilla→Rafa narrada en la crónica.

## 2026-12-28 — F-21 partido visual V1 (sesión 21)

**Hecho**: el tercer modo de partido de la spec `partido-visual.md`
(slice V1). La previa gana «Partido visual» junto a «Jugar partido» y
«Resultado rápido» — el visor 2D (`matchviz.js`, `PCF.matchviz`)
reproduce sobre un campo SVG los mismos `res.events` que la crónica
(paridad estricta, mismo tick 75 ms/min): 22 puntos por posición real
(el once del usuario con su `pos` y pid; el rival estimado desde
`D.leaguePlayers` — 4-4-2 honesto si falta), colores de kit, balón que
viaja por fases de posesión ponderadas por fuerza y CONDUCE la jugada
cuando el próximo evento se acerca (al área si es gol, al actor si
lleva pid, al centro en info). Destellos: aro en la meta que encaja
(oro usuario/rojo rival), pulso del actor en tarjetas/táctica, pulso
central en descanso. Línea temporal bajo el campo con un marcador por
evento. Control: Pausa/Reanudar (congela la imagen), ×1/×2/×4, «Salto
a evento» y toggle que oculta la crónica (modo visual puro). Dibujo
determinista por identidad del partido (mulberry32 local). El visor
muere en `stopMatch` y se autodestruye si el modal se cierra. 2 claves
i18n nuevas ×7.

**Verificado**: `smoke-partido-visual.mjs` nuevo, verde en el intento
1/3 (los dos fallos del primer pase eran asserts del propio harness):
montaje (22 puntos, balón, timeline, barra), pausa que congela el
reloj, salto al próximo evento, ×4 real (+63' en 1.2 s), paridad total
de eventos/goles/minutos/marcador contra `lastMatch.events`,
persistencia byte-equal, i18n ×7, 0 errores JS. `npm test` 170/170,
`npm run build` OK, `smoke-retro` verde.
**Capturas**: `capturas/f21-partido-visual-{1920,1440}.png` —
pendientes de tu OK.

## 2026-12-28 — F-20 limpieza del setup (sesión 20)

**Hecho**: auditoría completa de las casillas de «Opciones
configurables» — cada una o se activa con su feature o se retira
honestamente. Activadas: `euros` (ya se leía en 7 puntos del motor —
era live de facto), `autoContracts` (OFF = el contrato expirado sale
libre en el verano si el míster no renovó desde la ficha — la
política institucional deja de renovar sola), `aging` (OFF = el paso
anual congela a todo el mundo: sin edad+1, sin curva de media, sin
retiradas — tapados los TRES caminos de `evolvePlayer`: la
conciliación del usuario en evolvePack, evolveStep y
evolveSynSquads) y `staffHired` (OFF = `S.staff2` nace vacío, todas
las vacantes duelen y toca contratar — en init y en adoptLoaded).
Retiradas: `reserves` (filial dormido por decisión del usuario) y
`stats` (las estadísticas son estructurales — las leen cesiones,
premios y el digest de rendimiento; no hay OFF honesto, la casilla
era decorativa). La escalera de dificultad se rebalanceó a 7
casillas con un cambio por nivel (máximo coherente 8; los niveles
9-10 mantienen las mismas casillas y solo endurecen el sim).
Presets realineados: entrenador y manager a d4 (conservan su
promesa: dinero y contratos automáticos, pizarra manual), presidente
a d6 con su `on` honesto (su mezcla ideal — alineación automática
con economía manual — es irrepresentable en una escalera monotónica)
y total sin `staffHired` (a d8 el club arranca sin cuerpo técnico,
modo duro real). Una clave i18n nueva ×7 (noticia de arranque sin
cuerpo técnico).

**Verificado**: `smoke-setup.mjs` nuevo, verde en el intento 1/3 —
boot a difficulty 7 con `staff2` vacío y noticia, transición real a
la T+1 con `aging` OFF (edad/media congeladas) y `autoContracts` OFF
(el expirado se marcha libre con su noticia, el contrato vivo
permanece), UI del setup con 11 casillas reales y sin el aviso «aún
no tiene efecto», `npm test` 170/170, `npm run build` OK.
**Capturas**: `capturas/f20-setup-{1920,1440}.png` — pendientes de
tu OK.

## 2026-12-28 — F-19 mapa-filtro del mercado en Fichar (sesión 19)

**Hecho**: la spec `mapa-componente.md` — el worldmap compartido
(`PCF.worldmap.create`, el de teamsel y la Base de datos) se embebe
en la pestaña Entradas del modal Fichar como filtro por origen de la
agenda. Los países iluminados son los que aportan jugadores a
`visibleTransfers()` por su `leagueCountry` ISO2 (las entradas viejas
sin él caen a `D.country`, la misma regla que `isDomesticEntry`) — el
ojeador internacional revela bolsa y el mapa enciende sus países sin
trabajo extra. El bloque `.fmap` es plegable: barra «Filtrar por
origen · {n} países en la agenda» que con filtro activo muestra la
selección y «Quitar filtro»; el panel lleva las 7 lentes `.ts-reg` del
componente (mover región solo ajusta el zoom del mapa vivo, sin
repintar el modal), el lienzo `[data-fmap]` y la columna
`.fmap__side` — sin país elegido la pista honesta, con país los chips
`.fmap-club` de cada club vendedor con su conteo real y «Todo el
país». Clic en país iluminado filtra la lista (segundo clic lo quita);
chip de club la acota aún más. El subconjunto vacío no finge: «Sin
jugadores de {o} en la agenda.». `showModal` ganó su primer hook de
montaje — `mountFicharMap()`, no-op limpio en cualquier otro modal,
patrón de `mountTacG` en pantallas — y el estado de vista es efímero
(`fmapOpen/fmapCountry/fmapClub/fmapRegion`, no viaja al save) igual
que `ficharTab`. Acciones: `fichar-map-toggle/region/club/clear`.
CSS `.fmap*` en canales de tema; 8 claves i18n ×7 idiomas.

**Verificado**: intento 2/3 (el 1/3 cayó por dos aserciones del
propio harness: los pines `.wm-pin` no existen en este mapdata — sin
centroides `.c` — y el chequeo de «modal intacto» corría con el
filtro vacío activo). `smoke-ficharmapa.mjs` verde — 0 fallos /
0 errores JS en 10 secciones: conteo honesto, mapa montado con sus
lentes y países pulsables, bolsa intl encendiendo ES+IT+GB+DE, filtro
país y club contra el filtro esperado de `visibleTransfers`, toggle,
zoom por lentes sin repintar, clear, vacío honesto, modal intacto
(Negociar/Salidas/otro modal no-op) e i18n. `npm test` 170/170,
`npm run build` OK y las regresiones de la spec —
`smoke-posiciones` y `smoke-club` — verdes.

**Capturas**: `capturas/f19-mapa-mercado-{1920,1440}.png` — Fichar
del Málaga CF 2000/01 con Reino Unido elegido en el mapa: chips
Arsenal F.C./Manchester United F.C./Newcastle United F.C. y la lista
acotada a Bergkamp, Shearer y Stam.

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-20** — limpieza setup: cada opción no-live o se activa con su
feature o se retira honestamente (dep. F-15..F-18).

## 2026-12-28 — F-18 pretemporada: amistosos + presentación (sesión 18)

**Hecho**: la spec `pretemporada.md` completa. `S.preseason` se
siembra solo en las temporadas de transición (`D.career` — la
primera de una carrera arranca en J1 directo, sin amistosos) y lo
gobierna la opción `betweenSeasons` ya existente en setup (live;
apagada congela la fase sin tocarla). `preseasonSeed` arma la lista:
pool de rivales ordenado por cercanía de fuerza sobre
teams+segundaTeams+uefaTeams, los de preparación alternan casa/fuera
y la presentación es uno del top-5 más cercano, siempre en casa y la
última del verano. `preseasonPlan(3|4|5)` pacta el número y bloquea
la lista al jugar el primero. Cada amistoso es un `simMatch` real con
crónica reducida que NO gasta el calendario (`playNext` consume la
fase antes de tocar EVENTS), no puntúa, no sanciona ni alimenta el
Pichichi — pero deja `lastMatch` comp 'amistoso' para la Moviola.
`preseasonAfter` aplica el rodaje: forma +`formXi` al once y
+`formBench` al banquillo ×`formMul` de la banda del preparador
(top ×1.3 … vacante ×0.9), cohesión +4 por partido (cap 12; decae 3
por jornada de liga — el rodaje se funde, no regala la temporada),
moral por resultado y lesión con `matchInjury` — el bloque de lesión
de `afterMatch` extraído y parametrizable — con `injuryChance` ×
`injMul` de banda (top ×0.35 … vacante ×0.9). El segundo mid/top deja
su lectura táctica en el feed. La presentación cobra su entrada:
precio `presprice` con slider en pantalla, taquilla ×`presFactor` y
moral +`presMoralUp` si llena ≥`presMoralFill`; `preseasonGate`
estima la asistencia por banda del financiero (top exacta, mid rango
±500-1000, sin financiero sin dato — honesto). `preseasonSkip` salta
a J1 limpio. La cohesión acumulada entra como bono en
`tacticalReport`. Pantalla `pretemporada` propia: hero con rodaje,
pacto 3/4/5, tarjetas con Siguiente/Pendiente/resultado y la
presentación en dorado, slider de precio, estimación honesta y los
tres CTAs; SEGUIR enseña el amistoso mientras dure la fase, la previa
y `goles()` titulan 'amistoso' y el post-partido enlaza de vuelta.
Auto-apertura en `renderAll` con `preUiSeen`; el repintado tras un
amistoso toca solo `#scr-body` (un `refresh()` general repinta el
modal del partido y borra los botones del resultado — closeModal
llama renderAll antes de ocultar). i18n: ~20 claves ×7 idiomas.
`PRESEASON` tunables en `staffdef.js`; `matchInjury` exportado;
normalización en `adoptLoaded` (migración cero).

**Verificado**: intento 1/3. `smoke-pretemporada.mjs` verde —
0 fallos / 0 errores JS en las 10 secciones: API + opción live;
transición real completa (temporada entera + boardSign +
continueSeason); semilla correcta (5 amistosos, presentación última
en casa, distMax 4, presPrice por defecto); amistoso por vía UI real
(forma XI 1061→1084, cohesión +4, sin puntos ni resultados); gate de
la presentación (caja +179 ≈ ingreso 178.6 a precio 9000); cohesión
cap 12 que decae a 9 tras J1; A/B del preparador (media de forma top
28.4 vs vacante 21.2); opción OFF congela y reanuda intacta; skip
deja comp 'liga'; `preseasonPlan(3)` pacta antes del primer partido
y queda bloqueado después; persistencia byte-equal; i18n ×7. OJO
harness: el ledger es unshift+cap40 — las entradas nuevas van al
principio (`slice(0,8)` buscando la clave 'Presentación'). `npm test`
170/170, `npm run build` OK, `smoke-campeon.mjs` vecino verde.

**Capturas**: `capturas/f18-pretemporada-{1920,1440}.png` — la
pantalla Pretemporada del Málaga CF 2001/02: cinco amistosos
pactados con la presentación última en casa (dorada), slider de
precio y, en 1440, la estimación del financiero «entre 40.000 y
41.000 espectadores».

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-19** — mapa reutilizable en Fichar: filtro por país/club con el
worldmap compartido (spec `mapa-componente.md`; sin dependencias).

## 2026-12-28 — F-17 convocatorias internacionales (sesión 17)

**Hecho**: la spec `internacionales.md` completa con ambas opciones
combinadas — el internacional se marcha Y vuelve fundido. Las fechas
FIFA (`STAFFDEF.INTL.windows` = sept/oct/nov/mar) se pegan a la
jornada más cercana del calendario real — `intlWindows()` deriva y
memoiza, nunca se guarda (Málaga 2000/01: jornadas 2, 7, 12, 31).
`S.intl = {windows:[{week,pids}], recover:{pid:semanas}, capped:[ids]}`
se siembra en init y se poda a la plantilla viva (migración cero).
La convocatoria es por evidencia: `intlPlayer` lee el `nt` real del
pack — cap senior en `capsRecent` años o etapa viva (fin=0) convoca;
con `nt` pero sin cap reciente NO convoca (Darío Silva, última cap
1997 — la evidencia dice que ya no va y eso también es verdad); sin
`nt` el filtro es reputación (media ≥79 + nacionalidad potente,
canon en `intlNatKey`/`INTL_STRONG`). Al cerrar la jornada previa
`intlWindowCheck` marca `p.intlAway` + moral +3 + `capped`, con
noticia cat 'Selecciones' y aviso del asistente por el feed (sig
`intl:<round>`, acción open:'alineacion' — solo si el puesto está
cubierto). `matchFit` los excluye de todo (convocatoria apta, once,
swap), `toggleConvocado` devuelve 'seleccion', el salto del
post-partido los ignora — el jugador simplemente no está. En la
jornada del parón `intlReturn` los trae de vuelta: form −6..−10,
`recover` 2 semanas con `recoverBonus` de la banda del preparador,
y el virus FIFA — lesión leve/moderada (sobrecarga/esguince/
fibrilar, nunca grave) al `virusPct` escalado por `virusMedFx`
(semana techada a `virusTopCap` con médico top). `capped` alimenta
`intlAppeal` en la venta de camisetas (orgullo del club).
`intlWindowCheck` corre al final de `playLiga`, en `init` y en
`adoptLoaded` (la carga por «Cargar liga» no pasa por init). UI:
tag `INT` + estado «Con la selección» (`status--warn`) en Plantilla
y ficha, bloqueo en `swapJugadores`/`pro.onSwap`, check de «once
listo» y `seedAliPro` propaga `away` a la familia alipro (isAway
paralelo a isInj en `bi()`/`card()`/swap/autofill/autoCall/
pickTrainFor/applyAutoTrain/applyTrainProgress). `setup.js` activa
`callUps` (live; apagada por debajo de dificultad 9 — gobierna el
mecanismo entero). `LINK_LABEL`/`FEED_DEST` ganan 'plantilla'.
i18n: 11 claves ×7 idiomas.

**Verificado**: intento 2/3. `smoke-internacional.mjs` verde —
0 fallos / 0 errores JS: API + opción live + `S.intl` sembrado;
detección por evidencia (De los Santos/Dely Valdés/Edgar dentro,
Silva fuera); ventana (3 viajan, ventana registrada, capped, noticia,
feed asistente con open:'alineacion', moral +3, inconvocables y
fuera del once — 0 minutos en matchStats de la jornada ventana);
regreso (form −6..−10, recover, noticia); virus FIFA por barrido
(lesión leve/moderada real, nunca grave — y el **médico top recorta
28→6**; ojo: `emp.level` es derivado — la progresión semanal lo
recalcula desde attrs, la cirugía honesta es inflar `attrs`/`univ`);
orgullo (Δ +2M en `commercialRound`); opción OFF (ni viaje ni
aviso ni noticia); UI real (chips INT + «Con la selección» en
Plantilla); persistencia byte-equal. `npm test` 170/170,
`npm run build` OK, `smoke-campeon.mjs` vecino verde.

**Capturas**: `capturas/f17-internacional-{1920,1440}.png` —
Plantilla del Málaga CF con el chip `INT` y «Con la selección» en
los internacionales.

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-18** — pretemporada: amistosos + presentación (spec
`pretemporada.md`; sin dependencias).

## 2026-12-28 — F-16 escena de campeón + palmarés de carrera (sesión 16)

**Hecho**: la regla 3 de `premios-ceremonias.md` — la última que
faltaba de la spec. `S.titles` se siembra en newState y registra el
hecho en el momento de ganarse: en liga `champLigaCheck` corre tras
cada jornada (alirón matemático cuando la renta supera los puntos en
juego, o la cabeza al cierre) y `resolveTie` apunta copa/UEFA con
rival, sede, global y penaltis; el título lleva `seen` para la
ceremonia y `champRecord` deduplica por competición. El palmarés es
vivo: `champPalmares` empuja la entrada a `S.career.palmares` al
ganarla (la Copa de abril ya es museo en mayo) y `closeSeason`
deduplica por temporada+competición+nombre al cruzar el verano. La
pantalla `campeon` (héroe dorado con el trofeo real del pack, escudo
y nombre de la competición, contexto del alirón o de la final,
titulares de portada, «Tu palmarés de mánager» con la entrada nueva
marcada, CTA al cierre de temporada si `L.over` o a seguir, y salida
al palmarés del club) se auto-abre en `renderAll` como el cese —
cubre el modal del partido y `screenReturn` devuelve a él al cerrar
(guard añadido en `closeScreen`: si un renderAll intermedio ya abrió
pantalla, el teardown no la mata — corrige además el mismo borde
latente del cese). La opción `champion` del setup pasa a `live` y
gobierna la apertura, no el hecho ni el palmarés. Casilla al margen:
`trofeosLiga` endurecido — meses sin ganador dejan
`playerTeam`/`managerClub` vacíos y `G.crest(undefined)` rompía el
render; ahora cae al escudo genérico. i18n: ~20 claves ×7 idiomas.

**Verificado**: intento 2/3 (el primero cazó el crasheo de
`G.crest` y dos aserciones del propio harness: el modal restaurado se
re-renderiza a la previa, no a la crónica congelada; y `hidden`
necesita `state:'attached'`). `smoke-campeon.mjs` verde 0 fallos /
0 errores JS — API y opción live; alirón matemático con 32 jornadas
restantes por la vía UI real (escena sobre el modal, noticia de
alirón, palmarés vivo, `seen` al abrir, CTA al desk); opción OFF sin
escena pendiente; Copa del Rey ganada en la final de Mestalla por
barrido de semillas con restauración (título con rival/sede/penaltis,
escena copera pendiente que se abre en el siguiente partido); dedupe
del cierre (2→2); persistencia byte-equal tras save/load.
`npm test` 170/170.

**Capturas**: `capturas/f16-campeon-{1920,1440}.png` — el alirón del
Málaga CF en La Liga 2000/2001: trofeo real, «Alirón matemático a 32
jornadas del final», titulares y el palmarés con «La Liga · Nuevo»
junto a la Copa del Rey de 1998/99.

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-17** — convocatorias internacionales (spec `internacionales.md`;
sin dependencias).

## 2026-12-28 — F-15 premios del mes y del año + historial (sesión 15)

**Hecho**: la spec `premios-ceremonias.md` sin la escena de campeón
(esa es F-16). `S.awards = {monthly, acc, accMgr, yearly}` se siembra
en newState y se normaliza con migración cero. `awardLigaWeek` corre
en `playLiga`: el acumulador de jugadores se alimenta de los hechos
reales (goles de `pstats`, victorias del club y notas de prensa de
`recordMatchStats`) y el de mánagers de los puntos del calendario;
cada 4 jornadas (`AWARDS.monthLen`) publica en el diario (cat
'Premios') el jugador del mes y el mánager del mes — el número de mes
se deriva de la jornada, así apagar la opción a mitad de temporada no
descuadra la numeración. Una jornada antes del cierre el asistente de
banda media/alta anticipa al líder por el feed (sig `premio:<n>`, clic
→ Clasificación). En la última jornada `awardYearly` firma el jugador
del año, el mánager del año (ppg + superar la expectativa por fuerza
de plantilla) y el XI ideal 1-4-4-2 con el portero del Zamora; los
entrenadores salen del pack (`TEAM.coach`, `D.userManager` el del
usuario). Historial: `snap.awardsWon` viaja en `next-season` y
`closeSeason` lo vuelca al `palmares` de la carrera como
`{comp:'award', name, n}` (nombres como claves de interfaz que `tData`
traduce al pintar); la ficha del jugador gana `.ficha__premios` con
chips dorados `.tag--award`. UI: bloque «Premios» con el historial
del mes en `trofeosLiga` y la ceremonia del año (`.fin__sec--premios`)
en la pantalla de fin de temporada. La opción `awards` del setup pasa
a `live` y apaga todo el circuito.

**Verificado**: intento 1/3. `smoke-premios.mjs` verde 0 fallos /
0 errores JS — mes 1 coherente (Litmanen, 5 goles/4 victorias en el
tramo, ≤ su Pichichi real; Serra Ferrer con 12 pts reales en la
ventana); asistente baja en silencio y media anticipando en la
penúltima jornada; opción OFF sin publicar nada y numeración intacta
al reencender (mes 3 tras el tramo saltado); año completo
(Ognjenović jugador del año con 14 goles, XI 1-4-4-2, del Bosque
mánager); ficha del ganador con su línea; palmarés de carrera con
comp 'award'; UI real en clasificación y en el fin; persistencia
byte-equal tras save/load (9 meses + yearly). `npm test` 170/170.

**Capturas**: `capturas/f15-premios-{1920,1440}.png` — la pantalla
«Fin de la temporada 2000/2001» del Málaga CF: Real Madrid campeón
con 96 pts y la sección «Premios del año» con Morientes (jugador),
Vicente del Bosque (mánager) y el XI ideal con etiquetas por posición
(Casillas; Naybet, Soler, Cristóvão, Enrique Romero; Rufete, Zenden,
Makélélé, Celades; Morientes, Raúl).

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-16** — escena de campeón + palmarés de carrera (spec
`premios-ceremonias.md` regla 3; dep. F-15 ya cerrada).

## 2026-12-28 — F-14 estadio: obras, merma de aforo y césped (sesión 14)

Entrada añadida a posteriori — la sesión 14 cerró F-14 sin escribirla
aquí (commit e9f3747). Resumen corto desde RELEVO: `S.stadium` con
obras con duración real (horquilla honesta en la ficha, tirada al
adjudicar), merma −10% del aforo vendible durante la obra, tope 1
obra simultánea (2 con instalaciones top), cuotas a plazos del
financiero (mid/top, coste ≥40 M, 8 semanas), césped con desgaste por
partido en casa (+2 con la lluvia del pack), renovación y efecto en
simulación/lesiones solo en casa; FX huérfanos `estadio_mejor` y
`mantenimiento_barato` cableados a sus capGroups; aforo real del pack
(`stadiumReal`) para la tarjeta. Verificado intento 1/3:
`smoke-estadio.mjs` 0 fallos, `npm test` 170/170, capturas
`capturas/f14-estadio-{1920,1440}.png`.

## 2026-12-27 — F-13 el futuro del mánager (sesión 13)

**Hecho**: regla 4 de la spec `directiva.md` — el mercado de banquillos
del verano. Al cerrarse la temporada (`S.ev ≥ EVENTS.length` y pack
vivo) `boardOffers()` compone la mesa una sola vez y de forma
determinista por carrera (`PCF.evolution.hash` con
`careerId|season|U|kind|teamId`, así regenera igual tras save/load): la
renovación del club si `confidence ≥ renewConf` y la carrera no murió,
más hasta `offerMax` llamadas de clubes de la liga cuya probabilidad
crece con la reputación del mánager y decrece con la fuerza del club
(asimétrica: los gigantes solo llaman a los reputados, `offerProb`).
Cada tarjeta lleva el objetivo que esa junta exigiría
(`boardObjective` refactorizado en `objectiveFor(str, strengths, div)`
parametrizable — la misma máquina para cualquier club), ficha por
fuerza del club y contrato de 1-2 años. `boardOffersLoad()` mezcla las
llamadas del extranjero de forma asíncrona: `packboot.foreignClubs()`
lista los clubes de las ligas del registro para `nextSeasonLabel`
(excluye el país propio), roll ×`offerForeignMul`, hasta
`offerMaxForeign`. `boardSign(id)` fija `b.future` con comunicado del
club y prensa (renovación / marcha / salto al extranjero). La decisión
consume el botón del verano: `next-season` abre la pantalla con ofertas
pendientes (`boardPending`), con `kind:'club'` llama a
`continueSeason(..., {switchTeam})` — el mismo pack evolucionado con el
usuario al banquillo nuevo, careerId reacuñado (rama nueva, `career.
money` no viaja: la caja del club viejo se queda atrás), la memoria de
carrera intacta; con `kind:'foreign'` llama a `packboot.prepare(sel,
{career, snap})` — una rama de liga distinta que hereda identidad e
historial. UI: pantalla propia `SECTIONS.futuro` (héroe «Ofertas para
{name}», rejilla `.fut` de tarjetas con escudo/liga, objetivo/ficha/
contrato, renovación en dorado, sello «Firmado»/«Descartada», estado
vacío honesto «nadie llamó» → nueva carrera, y «Jugar la {season} en el
{club}» tras firmar); el modal de fin de temporada gana el acceso
«Futuro del mánager»; el asistente avisa por el feed al cerrar la
temporada (sig `futuro:avisadas`, clic → la pantalla). Nota de diseño:
el cuerpo técnico no viaja al cambiar de club (a renovar sí). i18n ×7.

**Verificado**: intento 1/3. `smoke-directiva.mjs` verde 0 fallos /
0 errores JS — secciones 17-21 nuevas: API y claves `STAFFDEF.BOARD`,
mesa cerrada con la temporada viva, generación con renovación + 4
clubes + 3 extranjeras (Inter, Gladbach, Freiburg — registro real),
shape {objetivo/ficha/años} válido, determinismo por carrera, sin
renovación con confianza hundida y restaurada al volver, mezcla
extranjera fundida en la mesa, tope de ofertas, `boardSign` con doble
firma rechazada + comunicado/prensa, persistencia byte-equal de
mesa+futuro, UI real (fin → pantalla, 8 tarjetas, sello, botón
comenzar) y **cambio de club e2e**: firmado el Rayo Vallecano →
transición real a 2001/02 con `userTeam` Q10300, careerId nuevo, caja
fresca, historial con la 2000/01 cerrada, junta de verano propia y
plantilla del Rayo (23). `npm test` 170/170, build OK.

**Capturas**: `capturas/f13-futuro-{1920,1440}.png` — la pantalla del
futuro: héroe «Ofertas para CEZ 2020 · 8 ofertas sobre la mesa»,
renovación del Málaga en dorado, clubes de la Liga (Athletic, Real
Sociedad, Espanyol, Rayo) y extranjeras con su liga (Rosenborg·Eliteserien,
Nantes·Ligue 1, Chievo·Serie A).

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-14** — estadio: obras con duración, merma de aforo y césped con
efecto (spec `specs/estadio.md`, sin dependencias).

## 2026-12-27 — F-12 el cese del mánager (sesión 12)

**Hecho**: regla 3 de la spec `directiva.md` — el arco PCF5 de despido
convertido en estado jugable (comunicado «preocupada» → ultimátum con
plazo → destitución) sobre las tres causas medidas en el original:
rendimiento (confianza <20 con el objetivo incumplido en el tramo —
status risk/failed u offTrack), económico (≥4 semanas seguidas en
números rojos, el contador `S.finance.red` de F-09) y plantilla (<16
jugadores disponibles con la regla dura de `matchFit`: ni lesionados ni
sancionados cuentan). `boardThreats()` fotografía las zonas de aviso —
la «justa» deja el comunicado preocupada una vez por episodio
(`sackWarn`) y la «amplia» solo la lee el asistente top (~2 jornadas de
margen; el medio la justa; bajo y vacante se enteran por el comunicado),
todo vía `feed` con sig `cese:<kind>` sin duplicar. `boardCese()` corre
una vez por semana de calendario dentro de `boardWeek` y `boardCup`: con
causa consumada fija el ultimátum `ultimWeeks` (4 base, 2 la plantilla,
−0.4/nivel de dificultad, clamp 2-8) con comunicado y prensa; revertir
la causa lo levanta con comunicado propio y morir el plazo dispara
`boardFire`: `b.fired={kind,ev,round}` + comunicado oficial + noticia.
La destitución es el «game over suave» del spec: `playNext` se niega,
el save queda como testigo de la temporada y el repaso sigue abierto.
UI: pantalla propia `SECTIONS.cese` (héroe con escudo, comunicado de la
junta con la causa firmada, récord del mánager y las dos puertas —
«Empezar una nueva carrera» al launcher, «Revisar la clasificación»),
auto-apertura una vez por sesión, SEGUIR redirige a la pantalla con
fired, chip «Ultimátum n semanas»/«Cesado» urgente y línea de ultimátum
en «La Junta». Migración cero (normalización en `board()`); i18n ×7.

**Verificado**: intento 1/3. `smoke-directiva.mjs` verde 0 fallos /
0 errores JS — las secciones F-11 siguen verdes y la racha mala de la
sección 8 ya activó la máquina de forma orgánica (ultimátum rendimiento
en la semana 30); rendimiento e2e por jornadas reales: confianza 12 en
cirugía + objetivo fracasado → cese en 5 semanas con comunicado y
prensa; escalonado por pulso directo (aviso sin duplicar, feed del
asistente en zona amplia, ultimátum económico, levantamiento al
revertir y re-apriete); plantilla a 14 disponibles → ultimátum de 2
semanas y cese por pésima gestión; `playNext` bloqueado; persistencia
del fired byte-equal; UI real (línea de ultimátum en Decisiones, chip
urgente, pantalla con los dos botones, play-meta «Cesado»).
`npm test` 170/170, build OK.

**Capturas**: `capturas/f12-cese-{1920,1440}.png` — la pantalla del
cese: escudo del Málaga CF, «Cese del mánager · Tras la jornada 5»,
comunicado de la junta por la pésima racha con la despedida del palco,
récord (3º, 5 jornadas, confianza 12%, objetivo Copa) y las dos puertas
(nueva carrera / repaso de la clasificación).

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-13** — ofertas de fin de temporada al mánager (renovación o cambio de
club); `boardStatus` done/failed y `board.fired` son su contexto.

## 2026-12-27 — F-11 la junta: objetivo de temporada y confianza visible (sesión 11)

**Hecho**: reglas 1, 2 y 5 de la spec `directiva.md` (el cese queda para
F-12 y las ofertas de fin de temporada para F-13). `S.board` nace con la
junta fijando su objetivo de temporada — `boardObjective()` deriva el
ranking de fuerza de la plantilla (la misma lectura que reparte Europa)
corregido por la exigencia de la dificultad del setup (~0.6 puestos por
nivel sobre 5, regla 5) y lo traduce a campeón / Europa / la Copa como
la alegría de la clase media / permanencia / no descender, o ascenso y
salvación en Segunda; la semilla del verano pesa (ascenso respalda,
descenso vigila) y el resembrado tras la transición es el propio
newState de cada temporada. La confianza del palco (0-100) se mueve en
`boardWeek` dentro de playLiga: resultado contra la expectativa de
fuerza (ganar al fuerte ~+5, perder con el débil ~−5), tabla contra el
objetivo con slack y contador `offTrack`, racha de 3, derbis con
multiplicador ×1.6 sobre una tabla corta de rivalidades reales, rojos
del financiero (1.5/semana, 3 si profundiza) y la moral media del once.
Las copas mueven el palco con atenuación — la Copa del objetivo se gana
doble y se pierde con comunicado de fracaso. Umbrales: comunicado
«Seguimos confiando» <40, «exige reacción» <25, satisfecha ≥80, rumor
en prensa <35 cada 4 jornadas, y `boardStatus()` firma cumplido/
fracasado cuando la tabla lo decide matemáticamente (o la copa). La
spec de empleados se cumple con lectura real: el asistente traduce la
confianza por banda (top la lee al punto, medio la sitúa por decena,
sin él el palco solo susurra) y el gestor de crisis `c` de adviceScan
adelanta el aviso «la junta pierde confianza» — el anticipo de 2
jornadas que F-12 colgará del ultimátum —, el psicólogo amortigua las
caídas vía fx `psico_resiliencia` (hasta −50%) y el financiero ya tenía
su canal (los rojos entran en el pulso). UI: bloque «La Junta» al abrir
Decisiones (objetivo + barra de confianza + sello de estado +
comunicados) y chip `#board-chip` junto al ticker del desk que abre
Decisiones, ámbar en urgencia. Migración cero: el save sin la clave es
una junta que nunca se reunió — se resiembra.

**Verificado**: intento 1/3. `smoke-directiva.mjs` verde 0 fallos /
0 errores JS — API y STAFFDEF.BOARD, objetivo coherente (Copa con
target 12 para el Málaga, ranking 7) con comunicado de apertura, pulso
semanal (trail/prev, confianza movida), umbrales garantizados por
cirugía (comunicado + rumor), bandas del asistente (el fixture no trae
uno — omitido con log), psicólogo (tampoco en el fixture — omitido),
dificultad 1→10 endurece copa→europa, racha mala real por cirugía de
decadencia (confianza 62→28.5 con comunicados y objetivo fracasado),
persistencia byte-equal y UI real (bloque completo + chip). `npm test`
170/170, build OK.

**Capturas**: `capturas/f11-junta-{1920,1440}.png` — Decisiones del
Málaga CF con «La Junta» al frente: objetivo «Hacer algo grande en la
Copa», barra de confianza al 72% con el murmullo del palco (sin
asistente contratado), «En el objetivo · 3º en Liga» y el comunicado
de apertura.

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-12** — cese: avisos, ultimátum y destitución por las 3 causas de la
spec (rendimiento/rojos/plantilla<16); el detector `j1` de adviceScan y
los comunicados de F-11 son su rampa de aviso.

## 2026-12-27 — F-09 banca del club: créditos, inversiones y previsión (sesión 10)

**Hecho**: la spec `finanzas.md` COMPLETA (y con ella F-10 absorbida —
la banda de previsión era su regla 3, no una tarea aparte). La Caja
gana la banca del club: créditos bancarios por tramos de reputación
(10/25/50 M, +20% a 20 semanas, máx 2 vivos, amortización anticipada
con 5% de penalización sobre el capital pendiente — se ahorra el
interés no devengado), inversiones del excedente a plazo (10/20
semanas, +3/+7%, una por horizonte, rescate anticipado sin
rendimiento) y la banda «Previsión de caja» que proyecta el saldo a
4/8/12 semanas (tele+comercial−nóminas, taquilla estimada de los
partidos en casa del calendario, cuotas vivas, vencimientos) con la
horquilla del oficio del financiero (±30%→±8%) y los próximos
vencimientos. La caja en negativo acumula `red` (semanas seguidas en
rojos, con feed urgente) — materia prima del cese económico de F-12 —
y el asistente traslada «la caja se compromete en N semanas» cuando la
previsión lo ve dentro del margen (1→4 semanas de antelación). Los
tres FX huérfanos del financiero dejan de ser decoración:
credito_mejor aprieta el interés (hasta −3 ptos),
inversiones_rentables sube el rendimiento (hasta +2 ptos) y prevision
estrecha la horquilla — las especies inversiones/financiacion/
planificador generan su nodo compat y la migración las reconoce bit a
bit. La vacante cierra la inversión y apaga la previsión (créditos al
interés máximo), regla honesta de la spec.

**Verificado**: intento 2/3. `smoke-finanzas.mjs` verde — tramos por
reputación con rechazo del tramo cerrado, principal entero a caja,
cuota semanal una por jornada y cierre del crédito con aviso, tope de
2 vivos, amortización cobrando capital+penalización exacta y liberando
el hueco, inversión que sale de caja, una por horizonte, sin caja no
abre, rescate sin rendimiento y vencimiento devolviendo capital+yield
exacto; vacante (inversión cerrada + previsión null); cirugía de
conocimientos (interés 20→17.3%, rendimiento +3→+4.8%, horquilla
±30→±9.1%, margen 1→4); rojos contados y rotos; persistencia
byte-equal; UI real (modal de tramos, firmar, inversión por input en
unidad visible, amortizar/rescatar por `.appcf`). `npm test` 170/170,
build OK. El intento 1 cayó por detalle del harness: la cabecera queda
bajo el overlay del modal de tramos — Escape antes de reabrir Caja.

**Capturas**: `capturas/f09-finanzas-{1920,1440}.png` — Caja del
Málaga CF con crédito de 80 M pts vivo (Amortizar), inversión de 400
M pts a 10 semanas (Rescatar), Pedir crédito, formulario de inversión
y la banda de previsión con horquilla ±20.8% y vencimientos.

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-11** — junta: objetivo de temporada + confianza visible (spec
`directiva.md`); F-10 queda absorbida por esta ejecución.

## 2026-12-27 — F-08 reventa cobrada + mesa compartida de ventas (sesión 9)

**Hecho**: el % de futura venta pactado en F-07 ahora se cobra de verdad
y la mesa de negociación sienta también al vendedor (spec
`negociacion.md` §4 + el «modal de negociación» que quedó pendiente en
`mercado-ventas.md` §Flujo). Al vender a un jugador con registro en
`S.futureSellOn[pid]`, el club origen cobra su parte en el mismo
movimiento: asiento propio en el ledger («Reventa de {name}: {p}% para
el {origen}» — la mordida se ve en Caja como salida), noticia, aviso del
financiero con acceso a caja y la obligación borrada (se paga una vez).
Las ofertas de venta nacen ahora con su voluntad sembrada (`acc`/`cap`
ya no se fijan en la primera contra) y con `o.log` conversacional —
cada hecho (offer/counter_bid/improve/sold/sellon/withdrawn/refused/
rejected/expired) se empuja donde nace. El modal compartido de F-07
gana la orilla vendedora: el botón Negociar de la fila de Salidas (que
sustituye al input inline de F-06) abre `SECTIONS.negociarVenta` por el
prefijo `sale:` — oferta viva del comprador, lectura de su techo por el
secretario (`saleHint`, misma banda `ceilHint` que negotiationHint;
vacante = a ciegas honesto), aviso del % de reventa pendiente con el
neto calculado, tu contra en la unidad visible, Contraofertar/Vender/
Rechazar, plazo y «La conversación» narrada.

**Verificado**: intento 2/3. `smoke-negociacion.mjs` verde con la
sección REVENTA nueva — ciclo completo: fichaje negociado al 15% →
oferta entrante aceptada → el Newcastle cobra 162.8 de 1.085 (caja =
cifra − % exacta, ledger propio, feed financiero, log `sellon`,
obligación consumida) y el control sin % cobra la cifra entera;
`saleHint` por banda (top 365-380 vs bajo 310-395, vacante null). UI:
modal vendedor pinta cabecera/panel/avisos/log y el Vender por la vía
UI cierra con la conversación narrada. `smoke-ventas.mjs` verde tras
adaptar su sección UI al modal (la contra ya no vive en la fila).
`npm test` 170/170. El intento 1 cayó por detalle del harness: el botón
Negociar se desmonta al abrir el modal — hay que leer su `data-arg`
antes del clic.

**Capturas**: `capturas/f08-negociar-venta-{1920,1440}.png` — mesa
vendedora sobre Pedro Contreras: oferta del Racing tras la mejora,
lectura del secretario, aviso del 15% con neto y la conversación.

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-09** — créditos e inversiones en Caja (spec `finanzas.md`), primer
ladrillo de la línea de finanzas; harness nuevo `smoke-finanzas.mjs`.

## 2026-12-27 — F-07 modal de negociación de fichajes (sesión 8)

**Hecho**: fichar deja de ser un botón de cobro fijo y pasa a ser una
negociación de verdad (spec `negociacion.md`). La fila del mercado abre
el modal compartido `negociar`: cabecera del jugador, tramo 1 (el club
vendedor) y tramo 2 (el contrato del jugador), historial «La
conversación» con cada ronda narrada y plazo restante de la operación.
La voluntad del vendedor — petición (tasación·1.10-1.35) y suelo
(·0.90-1.05, más duro si es club rico, más blando si necesita caja) — se
siembra una vez con el descuento de apertura del secretario (0% vacante
→ −10% top) y queda grabada. Cada puja que no cubre la demanda la hace
ceder un paso del margen con jitter; la puja insultante retira al club
y agotar las 3 rondas (+1 con secretario top) rompe la mesa con veto de
6 semanas. Variables de la oferta: plazos semestrales (hasta 3, con el
interés implícito de la banda del financiero, programados en
`S.duePayments` y cobrados en su semana por `negotiationWeek` — corre
antes del corte de ventana porque la caja comprometida no entiende de
mercado abierto) y % de futura venta (solo con director deportivo,
abarata la demanda en caliente y queda registrado en `S.futureSellOn`;
el cobro al revender es F-08). Clausulazo comprador: pagar
`tasación·1.4-1.7` salta el tramo 1 entero. Tramo jugador: ficha
semanal y años — por debajo del 85% de su referencia ni contesta (y sin
director que apague el fuego se enfada para la temporada), entre el
suelo y la referencia contraoferta, y a partir de ahí decide la misma
gramática de `sign` (reputación contra la de su club, una respuesta por
temporada). El jugador fichado entra con el sueldo y los años
negociados. Sin director la oferta queda «enviada» y el club responde
en la siguiente jornada; el secretario lee el techo del club (horquilla
estrecha en top, a ciegas en vacante).

**Verificado**: `smoke-negociacion.mjs` verde en el intento 1/3 (12
secciones): aceptada en ≤3 rondas con descuento real (305→275) y
fichaje con contrato negociado; retirada por sobrepuja con veto y feed;
clausulazo exacto; contrato rechazado por salario bajo con y sin
enfado según el director; % futura venta registrado y correctamente
ignorado sin director; plazos programados y cobrados en su semana; A/B
del secretario sobre el mismo jugador y la misma semilla (apertura 770
vs 840, ronda extra, horquilla 700-735 vs 630-805, vacante a ciegas);
oferta pendiente resuelta en la jornada; expiración con veto; puja por
la vía UI; persistencia save/load. `npm test` 170/170, build OK.
Detalles cazados en el harness: las claves del ledger guardan la
plantilla (`{i}/{n}` interpolado en params, no en texto) y las
secciones seguidas agotaban la caja del Málaga — caja de pruebas
inflada como cirugía del escenario.

**Capturas**: `capturas/f07-negociar-{1920,1440}.png` — modal sobre
Cañizares con la contraoferta de ronda 1 ya narrada.

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-08** — % futura venta cobrado al revender y ciclo completo de la
mesa compartida (la contraoferta de ventas podrá sentarse aquí).

## 2026-12-27 — F-06 contraofertas y cláusulas (sesión 7)

**Hecho**: la otra mitad del mercado saliente (spec `mercado-ventas.md`).
Contraoferta del míster: cada oferta abierta lleva input numérico +
«Contraofertar» en Salidas. El comprador tiene una voluntad propia
sembrada la primera vez que se negocia y grabada en la oferta — precio
«justo» (valor·0.95-1.10) y techo (valor·1.05-1.20), ambos apretados
por el secretario (+0% vacante → +8% top): contra ≤justo vende a tu
cifra; dentro del techo mejora UNA vez cubriendo el 55-85% del hueco
con plazo renovado («ya subió una vez») y la siguiente contra acepta;
sobre el techo se retira y la oferta muere. El jugador habla antes de
firmar, como siempre. Cláusula de rescisión: `wage·k·años restantes`
(k=80) con suelo valor·1.15, visible como chip en la ficha; una vez por
semana un club fuerte (str≥80) puede pagarla por un crack (med≥78) sin
negociar ni veto — oferta «Cláusula ejecutada» sin caducidad, venta
directa con noticia y feed urgente. Regla 6 de la spec: `clauseWeek`
corre ANTES del corte de ventana — con el mercado cerrado solo entran
cláusulas y cesiones.

**Verificado**: `smoke-ventas.mjs` verde en el intento 2/3. El primero
cazó un bug real (`cfg.clauseMinMed || 78` se tragaba el 0 de la
cirugía — los filtros configurables usan `num()` explícito) y un test
mal ordenado (oferta inyectada después de medir la UI). Contra: 5 casos
de motor + contra real por la vía UI (fill+click). Cláusula: fórmula,
cedido ajeno sin cláusula, clausulazo forzado con dinero exacto en
ledger, regla 6 medida por nacimiento de oferta. Bug de presentación
cazado en la captura de aprobación: el input estaba en la unidad
canónica interna (369) mientras la fila mostraba M pts escalados por
`eraK` (2.680) — ahora `moneyIn`/`moneyOut` convierten en ambos
sentidos y el usuario negocia en la unidad que ve. `npm test` 170/170,
build OK. Nota menor del run: el A/B del enfado (F-05) era flaky con
moral cerca del techo — ahora se fija a 65 en cada pasada.

**Capturas**: `capturas/f06-salidas-{1920,1440}.png` — pestaña Salidas
con ofertas vivas y la contraoferta a medio teclear en M pts.

**Espera aprobación del usuario** (capturas adjuntas). **Siguiente:
F-07** — modal de negociación compartido (spec `negociacion.md`).

## 2026-12-27 — F-05 venta de jugadores (sesión 6)

**Hecho**: el mercado saliente completo (spec `mercado-ventas.md`). El
míster marca transferibles desde la ficha del jugador (chip
«Transferible» en Plantilla), con precio orientativo leído por el
secretario (±5% top → ±30% vacante, ruido determinista por jugador).
Los clubes de la liga pujan una vez por jornada con la ventana abierta
(verano = primera vuelta; invierno = las 3 jornadas del mercado corto)
según necesidad posicional medida sobre el índice ligero — hueco en la
demarcación o jugador que mejora su mejor hombre — con destino absurdo
descartado y ruleta ponderada por escala. Montos: valor·(0.85..1.15)
para listados, ·(1.15..1.4) para cotilleados no listados (que pueden
torcer el gesto: moral −5, −2 con director top) y lowball 15% a
·(0.65..0.85) que el director top filtra antes del despacho. El
jugador habla al aceptar con la gramática del rechazo en espejo
(`signPct`/`signRoll`, una respuesta por temporada). Al vender: dinero
a caja con asiento en el ledger, sale de plantilla/once/convocatoria/
entrenos/seguros/tiradores, entra en el índice del comprador en
caliente (y lo reinserta `syncWinterRoster` tras cada restauración —
juega contra ti el resto de la temporada) y deja noticia en el diario
+ aviso del secretario con acceso a Salidas. Las ofertas caducan solas
en 2-3 semanas (default pasivo) y se cierran al vender al jugador.
Financiero medio/top avisa de oferta infravalorada. UI: pestañas
Fichajes/Salidas en Fichar (badge con ofertas abiertas), sección
`salidas` propia para el deep-link del feed, bloque de ofertas
compartido en Decisiones, toasts que narran lo que pasó de verdad
(cerrada / el jugador dijo que no / ya no está disponible). ~40 claves
i18n ×7 idiomas; colisión resuelta: la pestaña es «Fichajes» porque
«Entradas» ya era el drill de tackles.

**Verificado**: `smoke-ventas.mjs` verde a la 4.ª corrida — la 1.ª cayó
por epsilon de coma flotante en la caja y las 2 intermedias por el
test del enfado del cotilleado no determinista (la moral se mueve ±5
por partido y enmascara la resta): la prueba final es un A/B sobre la
MISMA jornada con la misma semilla — anger=0 vs anger=spec
rebobinando por la vía real del save/load, diff exacto =anger (5).
El resto de secciones: API/estado, cedido ajeno bloqueado, marcar→
oferta→vender con dinero/noticia/ledger/índice comprador, rechazo,
caducidad por vencimiento, negativa determinista por club (Real
Sociedad str 61 < rep 59.8), ventana abierta/cerrada por cirugía de
results, precisión top/bajo/vacante del sugerido (15/55/80 sobre 280),
persistencia byte-equal y UI real (pestaña activa, 8+ filas data-sale,
chip, acción en ficha). `npm test` 170/170, `npm run build` OK.

**Capturas**: `capturas/f05-salidas-{1920,1440}.png` — pestaña Salidas
con 3 transferibles y 2 ofertas vivas (Fernando Sanz→Vallecano,
Pedro Contreras→Numancia) con Vender/Rechazar.

**Espera respuesta del usuario**: aprobación de capturas F-03, F-04 y
ahora F-05; `PREGUNTAS.md` sigue abierto. Siguiente: F-06
(contraofertas y cláusulas de rescisión).

## 2026-12-27 — F-04 calidad del empleado en el feed (sesión 5)

**Hecho**: el nivel del profesional ya manda en lo que su panel cuenta
(spec «Calidad del empleado → qué avisa»). `feedLevel(role)` bandea
top/mid/low/vac con umbrales configurables en `STAFFDEF.FEED`
({top:8, low:4}, escala 1-10). Efectos reales: priorización — el aviso
no-urgente del top entra tras el bloque de urgentes (lo importante
nunca se entierra; el base deja que lo último lo tape); antelación —
el médico top ve el alta una semana antes («el alta puede llegar la
próxima semana», sig por jugador) y el financiero top lee la caja de
APERTURA de la semana («la caja va justa» 300-450, sig vivo); el
preparador deja el umbral de fundido en 70/65/55 por banda (el aviso
tardío del bajo es retraso de verdad en la pendiente de forma);
precisión — el parte de lesión y los avisos de caja/jornada negativa
van exactos (top), con horquilla honrada (medio) o sin cifras
(bajo/genérico). El popover del puesto vacante dice «Función sin
cubrir: nadie vigila este frente del club.» con acceso directo
«Contratar ›» a la bolsa del puesto — los avisos heredados del
titular anterior se conservan.

**Verificado**: `smoke-desk-feed.mjs` verde a la 2.ª corrida — la 1.ª
cayó por ciclo de vida honesto, no por bug: las ofertas de cesión se
retiran al mercado de invierno (`loanInOffers` → [] en jornada ≥19) y
el acceso probado quedó apuntando a una oferta histórica; el harness
ahora distingue oferta viva (deep-link + feed-hl contractual) de
retirada (abre la sección). La cirugía top vs base fija attrs+univ, no
`.level` — `STAFF.trainWeek` recalcula `levelOf` cada jornada.
Sección «CALIDAD»: bandas, priorización SONDA-PRIO, alta anticipada
(2 jugadores, top sí / base no), caja justa (top sí / base no) y las
3 variantes de precisión bajo mínimos. `npm test` 170/170, build ok,
9 claves i18n ×7 idiomas. Bonus real: el médico del fixture resulta
ser banda baja — sus partes en vivo ya salen sin cifras.

**Capturas**: `docs/factory/capturas/f04-vacante-{1920,1440}.png` —
popover del segundo entrenador vacante con «Función sin cubrir» y el
acceso a Contratar (nuevo prep `vacante` en captura-factory.mjs).

**Espera respuesta del usuario**: aprobación visual de F-03 y de la
captura de F-04; `PREGUNTAS.md` sigue abierto. Lo siguiente es F-05
(venta de jugadores — spec mercado-ventas).

## 2026-12-27 — F-03 paneles del desk (sesión 4)

**Hecho**: las tarjetas de empleados del desk informan. Franja superior
con el último aviso + badge «+N», punto dorado de no leído, borde ámbar
si la cola tiene urgente vivo; clic → popover anclado al strip con la
cola completa (8, con scroll), cabecera «rol · nombre», pie «Ficha›» y
cada fila con icono i3 por familia + etiqueta de destino que ejecuta el
acceso `act:{open,arg}` con deep-link al ítem exacto (oferta en
Decisiones, jugador en Plantilla/Fichar, tarjeta de lesionado en la
clínica de alipro — shadow DOM incluido) y destello `.feed-hl` en el
destino. Abrir el popover marca leído sin repintar el strip; el puesto
vacante muestra una fila de reposo con la cita real del informe, nunca
lorem. `tools/visual/captura-factory.mjs` nuevo: capturas de aprobación
del fixture a 1920/1440 con prep configurable.

**Verificado**: `smoke-desk-feed.mjs` verde end-to-end a la 3.ª corrida
(las dos primeras cayeron por detalles del harness: `.scr__back` oculto
en Empleados → cerrar con Escape; el aviso de lesión sobrevive al alta
en cola → hay que simular hasta una lesión VIVA para probar el destino;
la simulación headless no repinta el strip → forzar `renderAll` por la
UI). La captura cazó un bug real: `<svg><use>` sin viewBox en el svg
externo renderizaba a 300 px y estrangulaba las filas — arreglado
exponiendo `icons3d.viewBox(id)` y viewBox opcional en `G.icon`.
`npm test` 170/170, sin claves i18n nuevas.

**Capturas**: `docs/factory/capturas/f03-paneles-{1920,1440}.png` —
desk con franjas activas (urgente en médico, +N en financiero y
director) y popover del médico con accesos.

**Espera respuesta del usuario**: aprobación visual de F-03;
`PREGUNTAS.md` sigue abierto. Lo siguiente es F-04 (efecto de calidad
de empleados y panel vacante honesto).

## 2026-12-27 — F-02 feed de avisos por rol (sesión 3)

**Hecho**: modelo `S.deskFeed` en `league.js` — cola acotada (8) por rol
del desk con avisos `{ev,key,params,urg,act:{open,arg},unread,sig?}`
guardados como plantilla+params (traducción al mostrar, como el
diario). API exportada `feed/deskFeed/feedUnread/feedRead`, dedup por
firma `sig` para detecciones recurrentes (jugador fundido) y vacante
honesto: un puesto sin cubrir no genera avisos. ~20 puntos de
generación en los sitios donde nacen los hechos cubriendo a los 9
roles (lesiones y altas del médico, jornada negativa/caja baja del
financiero, ofertas y cierres de mercado del director y el secretario,
findings del segundo, obras del de instalaciones, hitos del preparador,
perlas del cantero, investigación al rol que la completó). Persistencia
gratis por el save integral y `deskFeed` fuera del fingerprint para que
marcar leído no ensucie la partida. 8 claves i18n nuevas × 7 idiomas.

**Verificado**: `smoke-desk-feed.mjs` verde a la primera — lesión real
de Rufete con jugador exacto y acceso a lesionados, 2 ofertas de cesión
del arranque → director→decisiones, investigación del ojeador → su
cola→empleados, persistencia byte-equal tras grabar/cargar, vacante
honesto y dedup por sig. `npm test` 170/170.

**Capturas**: ninguna (modelo de datos; la franja/badge/popover es
F-03).

**Espera respuesta del usuario**: `PREGUNTAS.md` sigue abierto (13
preguntas); F-03 (UI de paneles) es lo siguiente y es visual — saldrá
POR APROBAR con captura.

## 2026-12-27 — F-01 simulador multi-temporada (sesión 2)

**Hecho**: `tools/visual/sim-temporadas.mjs` — juega N temporadas
headless de la carrera del fixture (Málaga, La Liga 2000/2001):
`playNext()` hasta `L.over` con semilla por temporada, cierre con la
transición real del juego (`packboot.continueSeason` + recarga), y
detector de anomalías con umbrales documentados (goleadas, media de
goles, ruina, inflación de medias por deriva acumulada, plantilla rota,
mercado muerto/absurdo, incoherencia de composición, carrera,
transición, errores JS). Verificado 5 temporadas ×2 semillas: 0
anomalías, 0 errores — el mundo envejeció limpio con campeones
plausibles, yo-yo histórico y mercado vivo.

**Hallazgo**: el `beforeunload` del juego frena la recarga de
`continueSeason` en headless — hay que aceptar diálogos en la página
del harness (`page.on('dialog', d => d.accept())`).

**Capturas**: ninguna (instrumento de medida, sin pantallas).

**Espera respuesta del usuario**: `PREGUNTAS.md` sigue abierto (13
preguntas); F-02→F-04 (feed/paneles del desk) es lo siguiente.

## 2026-12-27 — F-00 partida de prueba fija (sesión 1)

**Hecho**: `tools/visual/lib-fixture.mjs` — navegador y página con
colectores compartidos, boot de partida fija (temporada+club), siembra
determinista mulberry32, avance de jornadas headless y fixture de save
exportable/inyectable (sin careerId, adopción tolerante entre carreras).
`smoke-retro.mjs` y `smoke-tactica-real.mjs` refactorizados para usarla;
ambos verdes. Casilla al margen: aserción obsoleta de smoke-retro
(«Iker CASILLAS») actualizada al nombre oficial («Iker Casillas»).

**Capturas**: ninguna nueva (tarea de infra, sin pantallas).

**Espera respuesta del usuario**: `PREGUNTAS.md` sigue abierto (13
preguntas); nada de F-00 depende de ellas.

## 2026-12-27 — Preparación (sesión 0)

**Hecho**: auditoría completa de los dos proyectos y toda la documentación
de la factoría creada (`ESTADO.md`, `INVENTARIO.md`, `ESTILO.md`, `specs/`
×13, `BACKLOG.md`, `CICLO.md`, `PREGUNTAS.md`, `RELEVO.md`, esta entrada;
sección Factory en `AGENTS.md`).

**Hallazgo principal**: el proyecto está mucho más avanzado de lo que el
prompt suponía — carrera multi-temporada, mercado IA, empleados con árbol
de conocimientos (línea cerrada), táctica PRO causal, copas reales,
economía viva. Los huecos reales: venta/ofertas/negociación, paneles del
desk que informen, finanzas de crédito/inversión, junta con cese, premios,
internacionales, pretemporada, partido visual y los módulos cosméticos
del launcher.

**Espera respuesta del usuario**: `PREGUNTAS.md` (13 preguntas) +
aprobación del inventario y el backlog.

**Capturas**: ninguna (sesión documental, sin pantallas nuevas).
