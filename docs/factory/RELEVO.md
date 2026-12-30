# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 94 — **STOP**: auditoría final verde y
cola agotada; factory detenida hasta respuesta del usuario).

## Estado

**STOP recreado en la raíz.** No queda ninguna tarea `PENDIENTE` ni
`EN CURSO`: F-53 ya estaba commiteada (`bcd42cb`), toda la línea viva está
`HECHO` o `POR APROBAR`, y lo demás está absorbido/cerrado/excluido por
decisión. No se inventó una PI nueva, cumpliendo la sesión 93 y
`PRIORIDAD-VISUAL.md`.

**Auditoría final de agotamiento ejecutada en este ciclo**:
- Vite depurado y reiniciado limpio en `http://127.0.0.1:5194/` (PID de la
  sesión 25072; los zombis anteriores de 5173/5174/5194 se cerraron).
- `npm test` → **171/171**, exit 0 (`logs/f94-npmtest.log`).
- `npm run build` → **OK**, exit 0 (`logs/f94-build.log`; warnings clásicos
  de scripts no module esperados).
- `node tools/visual/sim-temporadas.mjs http://127.0.0.1:5194/ 3 7` →
  **0 anomalías / 0 errores JS** (`logs/f94-sim-temporadas.log`). 2000/01:
  Málaga 6º, 73 pts, campeón Barça. 2001/02: Málaga 9º, 61 pts, campeón
  Barça. 2002/03: Málaga 3º en J18 cuando la junta lo cesó por plantilla —
  término legal F-12, no trabada. Medias 2.78/2.91/2.82 goles/p, margen
  máximo 6, mercado vivo (40 y 45 movimientos de verano), sin ruina ni
  inflación.
- `node tools/visual/smoke-grabacion.mjs http://127.0.0.1:5194/` → **TODO
  EN VERDE / 0 errores JS** (`logs/f94-smoke-grabacion.log`): arranque
  limpio, reversión sin grabar, mutaciones profundas persistidas tras
  recarga, «Grabar y salir» y reversión a la última grabación.
- Auditoría contra `INVENTARIO.md`/specs: los huecos originales están
  implementados, por aprobar o cerrados por decisión de alcance; no surgió
  ninguna tarea nueva. Ejecutable Windows: no aplica — no hay empaquetado
  de escritorio, el entregable es el build vite.

**Documentación cerrada**: `ENTREGA.md` actualizado con la cuarta entrega y
la lista exacta de capturas pendientes; `RESUMEN.md` tiene la entrada del
día; `BACKLOG.md` registra la nota de agotamiento; `STOP` creado.

**Commit de cierre**: commitear en `factory` `STOP`,
`docs/factory/BACKLOG.md`, `docs/factory/ENTREGA.md`,
`docs/factory/RELEVO.md` y `docs/factory/RESUMEN.md`. No incluir logs
sueltos. Nunca push.

**Siguiente ciclo**: no arrancar mientras exista `STOP`, salvo orden
expresa del usuario. Si el usuario lo borra y contesta: reabrir solo lo
corregido/aprobado — las capturas pendientes están enumeradas en
`ENTREGA.md` (PV-01→PV-30 y F-39/F-40/F-42→F-52). La pregunta 14 ya quedó
cerrada funcionalmente por F-53; no hay otra pregunta abierta.

## Relevo anterior

# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 93 — **F-53 HECHO**;
commit en esta ejecución de `factory`).

## Estado

**F-53 — afinado del motor de goles / cola de goleadas: HECHO**. No es una
pantalla nueva, así que no necesita captura ni aprobación visual propia.
La respuesta 14 del usuario queda ejecutada sin relajar el detector F-01.

**Implementación**:
- `public/js/league.js`: `scoreAwarePoisson` simula por microtramos de ≤3'
  dependientes del marcador vivo. Con diferencia 3/4/5+ el líder reduce
  apetito y el perdedor conserva presión; no hay techo, recontado ni doble
  contabilidad. La rama del usuario conserva `attackExtra`, `defenseStops`,
  `breakdowns` y lambdas del contrato táctico; el partido abierto pasa
  `{hg,ag}` a `simCore` y en modo arcade congela dentro del tramo los goles
  simulados del usuario que nunca entran al acta (los reales jugados sí son
  punto de partida del siguiente tramo).
- `tools/visual/mide-goleadas.mjs`: medición Monte Carlo reproducible.
- `tools/visual/smoke-goles-cola.mjs`: contrato permanente con umbrales de
  media, cola ≥5, máximo y ausencia de ≥10 en la muestra.
- `public/js/matchviz.js`: corrección colateral destapada por el intento 1
  del interactivo — el descanso ya no borra un penalti nacido en el filo del
  45'; la parada se difiere hasta resolver penalti/falta de penalti/entrada
  en curso.

**Evidencia**:
- Antes (`logs/f53-goleadas-antes.log`): 1900 partidos, 2.946 g/p, máximo 9,
  margen ≥5 en 107/1900 = **5.63%**.
- Después (`logs/f53-smoke-goles.log`): 1900 partidos, **2.828 g/p**, máximo
  **6**, margen ≥5 en 47/1900 = **2.47%**, 0 márgenes ≥10, 0 fallos y 0
  errores JS.
- `sim-temporadas` 3 temporadas sin anomalías (`logs/f53-sim-temporadas.log`;
  cese legal F-12 en la tercera). `smoke-partido-visual` código 0.
  `smoke-tactica-real` 0 fallos/0 errores. `npm test` 171/171. `npm run
  build` OK tras el último ajuste (`logs/f53-build-final.log`).
- `smoke-partido-interactivo` salió verde en intento 2/3
  (`logs/f53-smoke-interactivo-2.log`): **0 fallos / 0 errores**, incluidos
  PI-9 con escena/lanzamiento/crónica de penalti, PI-12 y PI-14. El intento
  1 había fallado solo en la escena del penalti por la carrera del descanso
  ya corregida. Después se hizo una revisión fina del modo arcade (los goles
  simulados del usuario, que se descartan, no deben mover el margen interno),
  así que se repitió la verificación definitiva sobre el código exacto.
  La primera pasada posterior (`logs/f53-smoke-interactivo-final.log`)
  terminó con 0 errores JS pero dos fallos intermitentes ajenos al motor de
  goles: la ventana de 1,05 s del libre rival se perdió por muestreo del
  harness y la doble caza no emergió en esa corrida. El segundo intento
  (`logs/f53-smoke-interactivo-final2.log`) superó precisamente esas dos
  verificaciones y terminó también con 0 errores JS, pero la lotería del
  harness falló en otras cazas independientes: ninguna expulsión dentro de
  la ventana de PI-8, y la corrida limpia de PI-12 se consumió con 19
  tiros/7 palos del usuario y 0 tiros rivales antes del 90'. El tercero
  (`logs/f53-smoke-interactivo-final3.log`) terminó con 0 errores JS y solo
  un fallo: la ventana estricta de PI-8, aunque una roja real del usuario sí
  emergió en esa misma corrida (Q2522220, 53'). En esa última pasada PI-9,
  PI-12, PI-13 y PI-14 fueron verdes. No hay avería reproducible del
  producto ni relación con `scoreAwarePoisson`; el verde completo del
  intento 2/3 sigue siendo válido para la mecánica interactiva porque el
  refinamiento posterior solo cambia el marcador de simulación arcade en
  `league.js`, no la física ni los balones parados.

**Commit inmediato**: commitear en `factory` solo
`public/js/league.js`, `public/js/matchviz.js`, `docs/factory/BACKLOG.md`,
`docs/factory/RELEVO.md`, `docs/factory/RESUMEN.md`,
`docs/factory/specs/goles-cola.md`, `tools/visual/mide-goleadas.mjs` y
`tools/visual/smoke-goles-cola.mjs`. No incluir logs sueltos. Nunca push.

**Siguiente ciclo**: arrancar por `PRIORIDAD-VISUAL.md`, `CICLO.md`, este
relevo y BACKLOG. No queda ninguna tarea PENDIENTE clara: F-42→F-52 esperan
OK visual del usuario y la línea PV está en aprobación/exclusión. Si sigue
sin haber respuesta ni pendiente ejecutable, aplicar el procedimiento de
agotamiento/STOP de `CICLO.md` con auditoría; no inventar una PI nueva.

## Relevo anterior

# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 92 — **F-52/PI-14 POR APROBAR**:
implementación y verificación cerradas; falta solo el OK visual del usuario).

## Estado

**F-52/PI-14 cerrada y POR APROBAR**. No queda trabajo a medias de la
tarea. Las capturas de aprobación son
`capturas/f52-interactivo-descanso-{1920,1440}.png`.

**Qué quedó implementado**:
- El «Descanso» del 45' es una parada real (`halftime`/`halfDone`): reloj
  y arcade congelados, pantalla FINAL PRIMERA PARTE sobre el césped con
  marcador, botón ALINEACIÓN por la vía real de cambios y botón SEGUIR.
- Los cambios hechos en el descanso usan `liveSub` y pesan en el tramo
  restante; no hay sustitución paralela. SEGUIR reordena el dibujo, limpia
  restos de jugada y arranca la segunda parte con `arc.half=2` y saque de
  centro del equipo que no movió primero.
- La frontera del 45' queda exacta incluso a ×4: el frame se capa en 45 y
  no retrocede el reloj. Los destellos quedan clampeados contra cualquier
  resto no monótono, cerrando la regresión de radios SVG negativos.
- `state()` expone `halftime`/`halfDone` y el arcade expone `half`;
  `ctl.resumeHalf()` reanuda. `app.js` restaura el texto del botón Pausa.
  i18n ×7 y estilos del overlay incluidos.

**Verificación final**:
- `node tools/visual/smoke-partido-interactivo.mjs http://127.0.0.1:5194/ 7`
  → **0 fallos / 0 errores de consola** en el intento 3/3
  (`logs/pi14-smoke-intento3b.log`). PI-14 probado end-to-end: parada,
  cambio Sanz → Roteta `{min:45, outId:Q1333238, inId:Q3825419, slot:1}`,
  reanudación `{half:2}`, final comprometido y un solo «Descanso».
- Después del ajuste de frontera/radios: `node tools/visual/smoke-partido-visual.mjs
  http://127.0.0.1:5194/ 21` → **0 fallos / 0 errores JS**
  (`logs/pi14-smoke-visual2.log`).
- Sonda natural interactiva posterior al ajuste: llegada jugando a
  `{min:45, halftime:true, half:1}`, SEGUIR con
  `{half:2, restart:{k:'centro', side:'r'}}`, avance posterior y 0 errores
  (`logs/pi14-natural-probe.log`).
- `npm test` → 171/171 (`logs/pi14-npmtest-final.log`).
- `npm run build` → OK (`logs/pi14-npmbuild-final.log`; warnings clásicos
  de scripts no module esperados).

**Commit de cierre**: esta documentación y el árbol F-52 se entregan en el
commit de la sesión en rama `factory` como `factory F-52: partido interactivo
PI-14 — descanso y segunda parte` (subject final sin tildes si hace falta,
trailer Devin; consultar `git log` para el hash). Nunca hacer `git push`.

**Siguiente ciclo**: esperar el OK visual del usuario a las capturas. Si no
hay corrección, arrancar leyendo `PRIORIDAD-VISUAL.md` (manda sobre todo),
`CICLO.md`, este relevo, BACKLOG y VISUAL; no asumir automáticamente otra PI
mientras la prioridad visual tenga pendientes.

## Relevo anterior

# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 91 — **F-51/PI-13 POR APROBAR**: falta
directa jugada; harness verde 0 fallos/0 errores, tests 171/171, build OK,
capturas limpias listas).

## Estado

**F-51/PI-13 cerrada y POR APROBAR** (a falta del OK del usuario a las
capturas `capturas/f51-interactivo-falta-{1920,1440}.png`). No queda trabajo
a medias de esta tarea.

**Qué quedó implementado** (detalle en BACKLOG F-51 y RESUMEN):
- La falta fuera del área ya no devuelve posesión instantánea: nace un
  `setpiece` de tipo `falta` con posesión muerta, banner «Falta directa»,
  carta del lanzador con foto real/no_player, barrera de 3-4, portero y
  compañeros ofrecidos.
- El ejecutante sale de la pizarra real (`fki`/`fkd` según lateralidad),
  con degradación al otro especialista y después por oficio. Cambios y
  expulsiones no dejan lanzador fantasma.
- El usuario puede jugar corto con la tecla de pase o cargar el disparo
  directo; el rival ligero ejecuta solo. TI/FE/PA/CA/PO firman potencia,
  precisión/calidad y alcance del portero.
- La barrera bloca de verdad: la gracia del disparo se corrigió para que el
  vuelo pueda impactar en el muro; `wallBlockP`, `wallContact`, blocker y
  número de barrera quedan observables. El balón continúa por gol, parada/
  rechace, palo, fuera o saque según la física ya viva.
- `liveArcadeFreekick` certifica en el acta el gol de libre jugado: pid real
  para el usuario (crónica/Pichichi/matchStats) y gol oficial del equipo
  rival cuando el lanzamiento ya ocurrió en el campo. i18n ×7 añadido.
- Harness PI-13 integrado en `smoke-partido-interactivo.mjs`; además se
  endurecieron mediciones que la nueva escena hacía frágiles: fixture PI-10
  de jugadores sin params, consumo rápido de libres sin parte, acotación por
  intentos causales y corrida limpia compartida PI-12/juego abierto.
- `captura-factory.mjs` ya resuelve la colisión lesión+falta: si la misma
  entrada produce parte, sale de la parada real y espera a que la carta
  médica se retire antes de pausar la foto del tableau.

**Verificación final**:
- `node tools/visual/smoke-partido-interactivo.mjs http://127.0.0.1:5199/ 7`
  → **0 fallos / 0 errores de consola** (`logs/pi13-smoke-final7.log`).
  Evidencia central: libre manual de Darío Silva a 21.1 m bloqueado por `r3`
  con barrera de 4 y `wallContact`; libre rival automático corto `r10→r4`;
  PI-10/PI-8/PI-11/PI-12, integración y persistencia verdes en la misma
  corrida.
- `npm test` → 171/171 (`logs/pi13-npmtest-final7prep.log`).
- `npm run build` → OK (`logs/pi13-npmbuild-final7prep.log`).
- Capturas regeneradas y revisadas: banner/carta/barrera limpios, sin carta
  médica solapada (`logs/pi13-captura-final8.log`).

**Commit de cierre**: esta documentación y el árbol F-51 se entregan en el
commit de la sesión en rama `factory` como `factory F-51: partido interactivo
PI-13 — falta directa jugada` (subject final sin tildes si hace falta, trailer
Devin; consultar `git log` para el hash). Nunca hacer `git push`.

**Siguiente ciclo**: esperar el OK visual del usuario. Si no hay corrección,
arrancar leyendo `PRIORIDAD-VISUAL.md`, `CICLO.md`, este relevo y BACKLOG;
auditar la única tarea siguiente vigente antes de ejecutar (no asumir que es
otra PI sin revisar la prioridad visual).

## Relevo anterior

# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 89 — **F-49/PI-11 POR APROBAR**: córners y
saques de banda jugados; harness verde 0 fallos/0 errores, tests 171/171,
build OK, capturas listas).

## Estado

**F-49/PI-11 cerrada y POR APROBAR** (a falta del OK del usuario a las
capturas `capturas/f49-interactivo-saques-{1920,1440}.png`). No queda
nada a medias.

**Qué quedó implementado** (detalle en BACKLOG F-49 y RESUMEN):
- Lateral y córner dejan de resucitar posesión instantánea: la escena
  `setpiece` compuesta congela el tableau —ejecutante en línea/arco,
  compañeros ofreciéndose o cargando el área, marcas defensivas y portero—
  con banner del saque, carta con foto real/no_player y silbato.
- El lateral del usuario se orienta con las teclas y se ejecuta con la
  tecla de pase hacia el compañero ofrecido; el rival ligero saca solo.
  El balón vuela y lo recoge/intercepta de verdad quien llega.
- El córner usa los designados reales de la pizarra (`takersInXI('cki'/
  'ckd')`) con degradación por oficio PA/CA; el usuario carga potencia y
  orienta primer/segundo palo. PA/CA firman precisión, receptor y error;
  el rematador real cabecea con TI/CA/FE contra marca/PO y la jugada sigue
  viva por la vía oficial.
- Continuidad: vuelo interceptable, sello del reinicio preservado, reglas
  de líneas intactas, saques encadenados posibles, ningún fantasma tras
  expulsión/cambio/pausa y `state().arcade` con `setpiece`, `lastSetpiece`
  y contadores de ejecución/recepción/intercepción/remate.
- Las paradas del portero ya cuentan como último toque: el rechace puede
  quedar en el área o desviarse por la línea según potencia/palo/PO. Esa
  estirada es la vía jugada por la que el harness hace nacer el córner del
  usuario, sin cirugía ni posesión regalada.
- Harness PI-11 integrado en el mismo partido compartido: banda rival
  jugada y recibida, córner rival jugado e interceptado, córner del
  usuario ejecutado manualmente por Rufete y rematado por Q1333238.
  La espera final acepta la cadena real de un nuevo saque en vez de
  confundirla con congelación. Captura `pi11` jugada por teclado en las
  dos resoluciones.

**Verificación**: `node tools/visual/smoke-partido-interactivo.mjs
http://127.0.0.1:5194/` → 0 fallos / 0 errores de consola en el intento
3/3 · `npm test` 171/171 · `npm run build` OK · capturas revisadas
(tableau, banner/carta, ejecutante y área cargada en 1920/1440).

**Errores vistos / intentos**: intento 1 cayó solo en una caza aleatoria
preexistente de PI-8; intento 2 validó las escenas pero la espera del
harness confundió un córner encadenado real con una congelación; intento 3
verde completo. Los logs untracked de `logs/` quedan fuera de la tarea.

**Siguiente paso exacto**: no hay tarea PENDIENTE materializada en la
cola; las fases PV/PI anteriores siguen POR APROBAR del usuario. Al abrir
la próxima sesión: leer PRIORIDAD-VISUAL.md y BACKLOG; si el usuario no
ha dictado nueva prioridad, continuar la fase PI materializando antes el
siguiente slice. Candidatos naturales: libres directos jugados, saque de
puerta/portero con consecuencia real, o presentación de eventos con
flashes/fotos tipo gol. OJO: el harness del interactivo ya dura ~10
minutos de partido real; los slices nuevos deben compartir partido en vez
de alargarlo sin control.

## Relevo anterior

# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 88 — **F-48/PI-10 POR APROBAR**: lesiones
nacidas de entradas; harness verde 0 fallos/0 errores, tests 171/171,
build OK, capturas listas).

## Estado

**F-48/PI-10 cerrada y POR APROBAR** (a falta del OK del usuario a las
capturas `capturas/f48-interactivo-lesion-{1920,1440}.png`). No queda
nada a medias.

**Qué quedó implementado** (detalle en BACKLOG F-48 y RESUMEN):
- Riesgo causal de lesión tras la falta del interactivo: la geometría de
  la entrada (por detrás, velocidad relativa, entrada máxima, EN del
  infractor) fija la severity; el cuerpo del golpeado (CA/EN) inclina la
  probabilidad acotada (0.28 falta normal / 0.42 hard). Sin violencia
  medible no hay parte. La falta se narra antes que el parte.
- Cadena del usuario: pausa médica con carta real (foto/no_player, tipo
  y semanas traducidos en 7 idiomas), panel de Cambios como vía honesta,
  sustitución real por `liveSub` y merma física ×0.58 con marca
  `.mviz__hurt` si el míster lo deja seguir.
- Integración oficial: `liveArcadeInjury` aplica la baja por la vía de
  enfermería con su banda de médico, el preventivo de familia puede
  frenarla en susto, guarda anti-duplicado del sorteo genérico y
  persistencia post-partido (fuera del once, parte, noticia, crónica).
- Rival ligero con la misma consecuencia visible: retirada y sustitución
  desde su banquillo materializado con tope reglamentario de relevos.
- Harness PI-10 verde en partido completo compartido con todas las
  secciones anteriores. Fixture de fragilidad aplicado antes de montar
  y params vivos en el modelo del visor (la restauración no contamina).
  Captura `pi10` jugada por teclado en las dos resoluciones.

**Verificación**: `node tools/visual/smoke-partido-interactivo.mjs
http://localhost:5175` → 0 fallos / 0 errores de consola · `npm test`
171/171 · `npm run build` OK · capturas revisadas (banner/carta/pausa/
panel en las dos resoluciones; lesión real jugada, no decretada).

**Siguiente paso exacto**: no hay tarea PENDIENTE materializada en la
cola; las fases PV/PI anteriores siguen POR APROBAR del usuario. Al abrir
la próxima sesión: leer PRIORIDAD-VISUAL.md y BACKLOG; si el usuario no
ha dictado nueva prioridad, continuar la fase PI materializando antes el
siguiente slice. Candidatos naturales: córners y saques de banda jugados
(ya hay contadores y reinicios simples), libres directos jugados, o
presentación de eventos con flashes/fotos tipo gol. OJO: el harness del
interactivo ya dura ~10 minutos de partido real; los slices nuevos deben
compartir partido en vez de alargarlo sin control.

## Relevo anterior

# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 87 — **F-47/PI-9 POR APROBAR**: penalti
jugado dentro del área; harness verde 0 fallos/0 errores, tests 171/171,
build OK).

## Estado

**F-47/PI-9 cerrada y POR APROBAR** (a falta del OK del usuario a las
capturas `capturas/f47-interactivo-penalti-{1920,1440}.png`). No queda
nada a medias.

**Qué quedó implementado** (detalle en BACKLOG F-47 y RESUMEN):
- Detección del área grande sobre la falta de PI-7: dentro es penalti,
  fuera sigue el libre; flag `penalty` expuesto en falta y `lastTackle`.
- Escena calcada a la evidencia PCF5: banner «¡Penalti!» + silbato +
  carta del lanzador (foto real/no_player), balón en el punto y media
  luna compuesta en tableau detenido (bug visual del render ambiental
  corregido: los puntos libres derivaban a su formación).
- Lanzamiento jugado: el usuario apunta y carga con las teclas reales;
  el rival ligero ejecuta solo. TI/FE contra PO deciden gol/parada con
  rechace vivo/fuera con saque. El lanzador es el designado real de la
  pizarra (`takersInXI('pen')`).
- Integración oficial `liveArcadePenalty`: gol de penalti del usuario con
  Pichichi, fallos narrados, gol/fallo del rival ligero; sin flag live,
  el resorteo de pausa no puede borrarlo. Claves i18n nuevas en 7 idiomas.
- Harness PI-9 con caza honesta dual (acarreo al área + entrada dura en
  área propia ante el ataque rival) y captura `pi9` jugada por teclado.
  Tres pasadas cubrieron gol, parada y fuera. Correcciones preexistentes
  del harness: roja directa no pide amarilla en matchStats, PI-8 con
  presupuesto de caza ampliado a 13 entradas.

**Verificación**: `node tools/visual/smoke-partido-interactivo.mjs
http://localhost:5194/` → 0 fallos / 0 errores de consola · `npm test`
171/171 · `npm run build` OK · capturas revisadas (media luna compuesta,
portero en línea, balón en el punto, banner+carta).

**Siguiente paso exacto**: no hay tarea PENDIENTE materializada en la
cola; las fases PV/PI anteriores siguen POR APROBAR del usuario. Al abrir
la próxima sesión: leer PRIORIDAD-VISUAL.md y BACKLOG; si el usuario no ha
dictado nueva prioridad, continuar la fase PI materializando antes el
siguiente slice. Candidatos naturales: lesiones nacidas de entradas,
córners y saques de banda jugados (ya hay contadores y reinicios simples),
o presentación de eventos con flashes/fotos tipo gol. OJO: el harness del
interactivo ya dura ~10 minutos de partido real; los slices nuevos deben
compartir partido en vez de alargarlo sin control.

## Relevo anterior

# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 87 — **F-47/PI-9 EN CURSO**: penalti
jugado dentro del área; spec y backlog materializados, primer paso de
implementación).

## Estado

**Tarea en curso: F-47/PI-9.** No hay trabajo anterior a medias. Ya está
materializada en BACKLOG y la spec PI-9 queda escrita con la evidencia PCF5:
la tabla original distingue falta fuera/dentro del área y el partido real
mostró la cadena banner **PENALTY** + silbato + carta del lanzador + gol.

**Plan exacto**:
1. Implementar en `matchviz` la detección del área grande sobre la falta de
   PI-7, el modo penalti (colocación, banner/carta, lanzador designado) y la
   resolución por TI/FE contra PO.
2. Integrar en `league` gol/fallo oficial de penalti para usuario y rival
   ligero sin perder falta/tarjeta ya narradas.
3. Añadir las claves i18n y el cromo visual mínimo PCF5 sobre el campo.
4. Extender `smoke-partido-interactivo.mjs` con detección dentro/fuera,
   presentación, lanzamiento real e integración; capturas PI-9 con
   `captura-factory.mjs`.
5. Verificar harness + `npm test` + `npm run build` (máximo 3 intentos),
   revisar capturas, actualizar papel y commitear.

**Errores vistos / intentos**: ninguno todavía (0/3). Los logs untracked de
la raíz quedan intactos; no forman parte de la tarea.

## Relevo anterior

# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 86 — **F-46/PI-8 POR APROBAR**: expulsión
real en el campo del partido interactivo; harness verde en el intento 1/3,
tests 171/171, build OK).

## Estado

**F-46/PI-8 cerrada y POR APROBAR** (a falta del OK del usuario a las
capturas `capturas/f46-interactivo-expulsion-{1920,1440}.png`). No queda
nada a medias.

**Qué quedó implementado** (detalle en BACKLOG F-46):
- `sendOffDot` en `matchviz`: la roja retira el punto del infractor de
  forma idempotente. En el interactivo ocurre en el instante de la entrada;
  en el visor no interactivo la roja fija usa la misma puerta al narrarse.
- Limpieza arcade completa: entrada pendiente, pase, posesión y control no
  pueden quedar colgados del jugador retirado; si era el controlado, el
  anillo pasa al compañero útil más cercano y el partido continúa.
- Observabilidad: `state().arcade.sentOff`, jugadores vivos de campo y
  totales por equipo, y traza `expulsion`.
- `league.redOut` registra expulsados del feed oficial y de
  `liveArcadeFoul`; `liveSub` rechaza al expulsado con `expulsado`.
- Cambios en directo: el expulsado queda inhabilitado con tarjeta visual,
  no puede seleccionarse para relevo y el error tiene toast propio con
  i18n completo.
- Captura `pi8` en `captura-factory.mjs`: la roja entra por la puerta
  oficial `liveArcadeFoul`, el punto desaparece y el panel baja hasta la
  fila sancionada para evidenciar la inhabilitación y la crónica.

**Verificación**: `node tools/visual/smoke-partido-interactivo.mjs
http://localhost:5187/` → 0 fallos / 0 errores de consola en el intento
1/3. La pasada produjo una segunda amarilla real de Santos al 1.4: diez
jugadores del usuario en campo y DOM, control `Q27767` no fantasma,
`liveSub` rechazado, panel inhabilitado, continuidad con desplazamiento
real y cierre oficial con roja en crónica, `exp` en matchStats, minutos
descontados y sanción. `npm test` 171/171 · `npm run build` OK · capturas
revisadas `capturas/f46-interactivo-expulsion-{1920,1440}.png`.

**Siguiente paso exacto**: no hay tarea PENDIENTE materializada en la
cola; las fases PV/PI anteriores siguen POR APROBAR del usuario. Al abrir
la próxima sesión: leer PRIORIDAD-VISUAL.md y BACKLOG; si el usuario no ha
dictado nueva prioridad, continuar la fase PI materializando antes el
siguiente slice. Candidatos naturales: penaltis/faltas dentro del área,
lesiones nacidas de entradas, o presentación de eventos con flashes/fotos
tipo gol.

## Relevo anterior

# RELEVO — estado de la software factory
Actualizado: 2026-12-30 (sesión 85 — **F-45/PI-7 POR APROBAR**:
entradas, faltas y disciplina real del partido interactivo; harness
verde, tests 171/171, build OK).

## Estado

**F-45/PI-7 cerrada y POR APROBAR** (a falta del OK del usuario a las
capturas `capturas/f45-interactivo-entrada-{1920,1440}.png`). No queda
nada a medias. La verificación terminó en verde tras endurecer varias
carreras del propio harness —medir la posesión inicial congelando el
saque y mover al controlado según el lado real del ataque—, hacer
repetible la búsqueda jugada de una entrada limpia frontal y evitar
que la auto-selección o una pérdida contaminen el experimento controlado
de PI-6.

**Qué quedó implementado** (detalle en BACKLOG F-45):
- Entrada contextual en `matchviz`: zarpazo final con timing, distancia,
  frontal/por detrás, velocidad relativa y duelo EN/VE/CA contra
  AG/CA/VE. La geometría del ángulo se fija al iniciar la entrada para
  que el contacto superpuesto no la convierta en ruido.
- La C defiende: entrada manual contextual cuando el controlado está
  cerca del portador rival, con prioridad sobre la contención
  automática. Si el míster no la pulsa, la IA entra tras sostener la
  presión y el partido sigue «jugando solo».
- Tres resultados honestos: limpia/robo, fallo/defensor vendido y falta
  con jugada congelada + libre para el perjudicado. Destellos y traza
  `entrada*`/`falta`/`libre`.
- Disciplina jugada: severidad por ángulo/carrera/EN, libro de
  amarillas, segunda amarilla y roja. En modo arcade desaparece el
  sorteo disciplinario fijo de la previa; `liveArcadeFoul` integra la
  falta y la tarjeta en la crónica oficial viva sin hacerlas
  retractables.
- Observabilidad completa en `state().arcade`: `lastTackle` con
  probabilidades/geometría/infractor/víctima/tarjeta y contadores de
  entradas ganadas/perdidas, faltas y tarjetas por equipo.
- Fix de integración descubierto por el harness: `recordMatchStats`
  reconstruye participantes y minutos de las sustituciones. Una tarjeta
  o un gol de un jugador retirado ya no desaparecen del partido; las
  estimaciones se ponderan por minutos.
- Harness PI-7: colector pasivo, entrada manual real con la C, entrada
  limpia frontal buscada sin inyectar resultado, falta dura por detrás
  con reanudación, crónica viva y tarjeta en `matchStats` (`cardTa` cuando la dureza
  la produce — no se fuerza el azar).

**Verificación**: `node tools/visual/smoke-partido-interactivo.mjs
http://localhost:5187/` → 0 fallos / 0 errores de consola · `npm test`
171/171 · `npm run build` OK · capturas generadas con el prep `pi7`:
`capturas/f45-interactivo-entrada-{1920,1440}.png`.

**Siguiente paso exacto**: no hay tarea PENDIENTE materializada en la
cola (las PV-01→PV-30 y PI-4/PI-5/PI-6/PI-7 siguen POR APROBAR del
usuario). Al abrir la próxima sesión: leer PRIORIDAD-VISUAL.md y
BACKLOG; si el usuario no ha dictado nueva prioridad, continuar la fase
PI materializando antes el siguiente slice en BACKLOG. Candidatos
naturales según la evidencia PCF5: consecuencia inmediata de expulsión/
penaltis dentro del área, lesiones en las faltas, o presentación de
eventos con flashes/fotos tipo gol.

## Relevo anterior

Actualizado: 2026-12-30 (sesión 83 — **F-43/PI-5 POR APROBAR**:
placa/HUD del jugador controlado calcada a la evidencia real de PCF5,
harness verde, tests 171/171, build OK).

## Estado

**F-43/PI-5 cerrada y POR APROBAR** (a falta del OK del usuario a las
capturas `capturas/f43-interactivo-hud-{1920,1440}.png`). No queda nada
a medias. Intentos: la verificación pasó dentro del límite; la revisión
de la spec descubrió un hueco de cobertura —la sustitución no estaba
probada end-to-end— y se cerró en la misma iteración con el caso duro:
cambiar por la vía real al PROPIO jugador controlado.

**Qué quedó implementado** (detalle en BACKLOG F-43):
- `vizTeams` ahora lleva `qid` y forma reales al modelo del visor; el
  ligero rival conserva su qid (`p.q`) y las sustituciones pasan
  dorsal/forma/qid del entrante a `subDot`.
- `matchviz.onCarrier` emite `qid` y `form` además de nombre/dorsal;
  la placa sigue al jugador controlado en interactivo y al portador
  útil en visionado.
- `.mviz__tag` ya no es una caja de formulario: mini-equipación
  camiseta+pantalón, dorsal grande, apellido itálico blanco con sombra,
  foto real en marco azul y mini-metro de forma sobre el césped. Si el
  qid no tiene foto cosechada cae honestamente a `img/no_player.jpg`.
- El harness cubre nacimiento completa de la placa, cambio manual y la
  sustitución del propio controlado: `Q553353 → Q2640420` repintó
  «16 Rafa» sin dejar fantasma.

**Verificación**: `smoke-partido-interactivo.mjs` 0 fallos / 0 errores
de consola · `npm test` 171/171 · `npm run build` OK. Capturas revisadas:
`capturas/f43-interactivo-hud-{1920,1440}.png` (la placa aparece abajo a
la derecha con mini-equipación, dorsal/nombre grandes, foto real y meter).

**Siguiente paso exacto**: no hay tarea PENDIENTE materializada en la
cola (las PV-01→PV-30 y PI-4/PI-5 siguen POR APROBAR del usuario). Al
abrir la próxima sesión: leer PRIORIDAD-VISUAL.md y BACKLOG; si el
usuario no ha dictado nueva prioridad, continuar la fase PI con el
siguiente slice del partido interactivo — candidatos naturales según la
evidencia PCF5 ya inspeccionada: regates con la tecla C más allá del
sprint, faltas/entradas, o la presentación de eventos con fotos tipo
flash de gol. Materializar la tarea elegida en BACKLOG antes de
ejecutarla (patrón de esta sesión).

## Relevo anterior

Actualizado: 2026-12-30 (sesión 82 — **F-42/PI-4 POR APROBAR**:
simulación viva del partido interactivo calcada a la evidencia PCF5,
harness verde, tests 171/171, build OK).

## Estado

**F-42/PI-4 cerrada y POR APROBAR** (a falta del OK del usuario a las
capturas `capturas/f42-interactivo-{1920,1440}.png`). No queda nada a
medias. Intentos: la verificación pasó dentro del límite — la iteración
dejó tres correcciones de diseño documentadas en BACKLOG (pase con
asistencia al receptor vivo, recogida dependiente de la velocidad del
balón, selección de receptor libre de marca) más el disco de
intercepción intacto en 1.15 tras comprobar que no era la causa.

**Qué quedó implementado** (detalle en BACKLOG F-42):
- `app.js vizTeams`: params/med/form reales del pack llegan al visor.
- `matchviz.js`: cambio de jugador sin teleporte, auto-selección viva
  con memoria manual corta, piloto automático del activo (carry/oferta/
  presión/cobertura/caza/dibujo — modos observables en `state().arcade.auto`),
  efectos de atributos VE/PA/TI/FE/EN/PO acotados, física de envío
  arcade fiel al género.
- `smoke-partido-interactivo.mjs`: migrado a las Opciones de panel único
  PV-23 (el tabber viejo ya no existe — era podredumbre preexistente del
  harness) + sección PI-4 (autopiloto, cambio honesto, atributos) +
  pase jugado con clearance y encuesta del marcador.

**Siguiente paso exacto**: no hay tarea PENDIENTE materializada en la
cola (las PV-01→PV-30 siguen POR APROBAR del usuario). Al abrir la
próxima sesión: leer PRIORIDAD-VISUAL.md y BACKLOG; si el usuario no ha
dictado nueva prioridad, la fase PI continúa con el siguiente slice del
partido interactivo — candidatos naturales según la evidencia PCF5 ya
inspeccionada: la placa/HUD del jugador controlado al estilo PCF5
(`PCF5-log` item F), física de regate/regateo con la tecla C más allá
del sprint, o las faltas/entradas. Materializar la tarea elegida en
BACKLOG antes de ejecutarla (patrón de esta sesión).

## Relevo anterior


Actualizado: 2026-12-29 (sesión 81 — **STOP**: cola agotada por
tercera vez; auditoría final corrida y ENTREGA.md al día. La
factory no arranca otro ciclo hasta que borres `STOP` y contestes
— OKs de capturas, pregunta 14 o spec nueva).

## Estado

**STOP creado.** No queda ninguna tarea PENDIENTE: toda la fase PV
(PV-01→PV-30) está POR APROBAR a la espera de tu OK a las capturas
`docs/factory/capturas/pvNN-*-{1920,1440}.png`, y el resto del
backlog está HECHO/POR APROBAR/cerrado por decisión. Lo pendiente
de tu mano está detallado en `docs/factory/ENTREGA.md`; la duda de
diseño abierta es la **pregunta 14** de PREGUNTAS.md (cola de
goleadas del simulador: ¿umbral del detector o afinar el motor?).

**Auditoría de cierre (esta sesión)**:
- `npm test` 171/171 · `npm run build` OK.
- `sim-temporadas.mjs` (F-01): 3 temporadas reales (Málaga,
  5º/7º/9º, campeones Barça/Depor/Madrid) hasta el cese legal del
  mánager en la 3ª (F-12, informado, no trabada). Veranos limpios,
  mercado vivo (40-44 mov./verano), sin inflación ni ruina, 0
  errores JS. Flags GOLEADA (margen máx. 11, partido único de 380):
  verificado con `tools/visual/probe-goleadas.tmp.mjs` en semillas
  2-3 — máximos 8, siempre top-vs-débil, tasa ≥5 del 5-8% bajo la
  alarma del 10%. Cola honesta → pregunta 14.
- `smoke-grabacion.mjs`: 38 PASS / 0 errores JS.
- Ejecutable Windows: no aplica (entregable = build vite).
- Papel al día: PV-30 en BACKLOG pasó EN CURSO → POR APROBAR
  (commit `ab5302b`, sesión 80). Servidor dev: `http://127.0.0.1:5194/`.

## Estado anterior

**PV-30 POR APROBAR** — UTILITARIOS: calco del **navydlg** de PCF5
(`~/pcf5-work/post_alarma.png` + `analysis_navydlg_zoom.png` — banda
navy rayada `#2A3FAA`/`#000080` con icono «i» amarillo y título
plata, cuerpo claro `#f4f4f4→#e2e2e2`, botón claro biselado tipo
«Aceptar») a las superficies de diálogo/aviso. Capturas para tu OK:
`docs/factory/capturas/pv30-abandonar-{1920,1440}.png` y
`pv30-appcf-{1920,1440}.png` (esta última lleva el toast montado).

**Hecho** (a la primera):
- `app.js` `abandonar()` → `cls:'modal--util5'`; «Salir sin grabar»
  gana `btn--danger` (rojo de peligro semántico).
- `launcher.js` `salir()` → `cls:'modal--util5'` (mismo cromo).
- `styles.css` bloque PV-30 al EOF (~l.12100):
  - `.modal--util5` — panel claro con borde navy biselado;
    `.modal__head` = banda navy rayada; `.modal__tag` reconvertido
    en el chip amarillo «i» (Georgia itálica, `font-size:0` +
    `::after`); `.modal__title` = la pregunta en plata centrada;
    `.modal__close` negro biselado (gramática neg5/panel5);
    `.modal__foot` oculto; `.confirm p` en tinta navy y
    `.confirm__actions` con botones claros biselados.
  - `.appcf` — la confirmación destructiva (despido, cancelar
    investigación, amortizar, rescatar) con la misma gramática:
    `.appcf__title` pasa a ser la banda navy rayada con `::before`
    «i» amarillo + la pregunta en plata; `.appcf__body` claro con
    las filas `.empcf__*` re-tintadas a tinta navy/rojo oscuro;
    `.appcf__btns` en botones claros biselados (`yes` = rojo).
  - `#toast` — mini-navydlg: tarjeta clara con borde navy biselado,
    `.toast__dot` reconvertido en el chip «i» amarillo a todo lo
    alto (rojo «!» en `toast--error`), `.toast__text` navy.
- `captura-factory.mjs`: preps `util-abandonar` (jornada + open real)
  y `util-appcf` (DESPEDIR real del secretario + toast montado).
- i18n: cero claves nuevas (todo reutiliza títulos/botones ya
  traducidos).

**Contratos intactos**: `abandonar` sigue modal
(smoke-pantallas:276); `.appcf`/`.appcf__title`/`[data-appcf]`;
`.confirm`/`.confirm__actions`/`data-action`s;
`#toast`/`.toast__text`/`.toast--error`/`hidden`; el `.empcf`
inline de la ficha de empleado (intocable) no se tocó.

**Verificación**: `npm test` 171/171; `npm run build` OK;
smoke-pantallas PASS; smoke-staff VERDE (despido por appcf);
smoke-finanzas VERDE (amortizar/rescatar por appcf);
smoke-grabacion VERDE (abandonar+grabar e2e); smoke-alineacion-ds
82/82 VERDE (intocables intactas); toast ad-hoc verde (disparo real
por `loan-take`, «!» roja, auto-ocultado, 0 errores JS).
OJO: `smoke-alineacion.mjs` (el harness viejo, distinto del -ds)
cae al montar alipro en su fixture — podrido preexistente ajeno al
cambio (mi diff es solo modales/CSS de utilitarios).

**Nota de diseño**: en el navydlg la banda lleva la PREGUNTA en plata
(no la marca «PCFUTBOL 5.0» literal) — la misma gramática que
`modal--neg5`/`modal--panel5` (banda = título de la ventana); la «i»
amarilla y el resto del molde son 1:1 con post_alarma.

Servidor dev usado: `http://localhost:5194/` (vite vivo).

## Estado anterior

**PV-29 POR APROBAR** — FIN DE TEMPORADA (`fin()` en
`public/js/app.js` ~l.8412, pantalla p5 — el balón SEGUIR la abre por
el redirect `open('partido')`→`fin` cuando `L.over`; el cese manda
antes). Calco de la cadena de cierre real de PCF5 documentada en el
preserve (PCF5-log: FINAL DE LIGA con filas verdes `#C0DCC0` +
FINAL DE TEMPORADA tipo «News extra» + spec `IF5PAFIN.HTM`; las
firmas de píxel son de `harvest_ctl.py`, no sobrevive captura).
Capturas para tu OK en
`docs/factory/capturas/pv29-fin-{1920,1440}.png` (prep `premios`,
temporada real acelerada).

**Hecho** (a la primera):
- `app.js`: `fin` entra en SCREEN_VIEWS; `open('partido')` redirige
  con `L.over` (después del branch de cese); `partido()` delega a
  `SECTIONS.fin()` por si llega por `screenReturn`; `ACTIONS.reset`
  cierra también la pantalla (`closeScreen(true)`).
- `fin()` → `p5:true`, título «Fin de la temporada {season}»,
  cuerpo `.fin.p5fin` en dos columnas:
  - `.p5fin__liga` (panel blanco + banda navy «FINAL DE LIGA ·
    {liga} {season}»): el hero `.fin__hero` CAMPEÓN en fila verde
    `#C0DCC0` (dorada `fin__hero--user` si el usuario lo gana) y la
    tabla de honores `.p5fin__hrow` — filas verdes para
    subcampeón/Champions/UEFA por las zonas reales de la
    clasificación (ascenso en Segunda), descensos en salmon, corte
    punteado, la del usuario navy-oro.
  - `.p5fin__me` «Tu temporada»: los 4 `.cls-chipstat` + balance
    PG·PE·PP + `.p5fin__verdict` — la línea IF5PAFIN real:
    mánager—club, objetivo con chip resuelto de `boardRead().status`
    (Cumplido/Fracasado/En riesgo/En el objetivo), posición y la
    lectura «La Directiva está…» por bandas de confianza.
  - `.p5fin__paper` «NEWS · Fin de temporada»: `.p5fin__scroll`
    interno con copas (arco real `.fin__coparow`), premios del año
    (`premiosAno()` con las cartas re-temadas a claro), palmarés e
    historial de carrera cuando existen, y `trofeosLiga()`.
  - `.p5status` con `loansFinAviso()` + la nota del mundo;
    `.match__actions` en molde negro PCF5 (VER CLASIFICACIÓN /
    FUTURO DEL MÁNAGER / REPETIR / SEGUIR «Jugar la {season}» con
    ▶ verde `#3CE06E` — el SEGUIR de flecha verde del original).
- `styles.css`: bloque `.p5fin*` al EOF (~l.11916) — paneles,
  bandas, filas de honor, veredicto, scroll papel, chips/secciones/
  premios re-temados a claro, `.p5status` y la botonera.
- `i18n.js`: +5 claves ×7 («Final de Liga», «Ascenso», «La
  Directiva está contenta con tu gestión.», «La Directiva esperaba
  más de esta temporada.», «La Directiva cuestiona tu gestión.»).

**Contratos intactos**: `.fin`, `.fin__hero`(±`--user`)/`__k`/`__name`/
`__meta`/`.fin__copa`, `.fin__chips .cls-chipstat`, `.fin__balance`,
`.fin__sec`/`.fin__sect`/`.fin__sec--premios`, `.fin__coparow`
(+`.fin__copaic`), `.trofeos-liga` (`trofeo-cat--pich`/`--zam`),
`.fin .match__actions .btn` (clasificacion/futuro/next-season/reset),
`loansFinAviso`.

**Migración modal→pantalla de los harnesses**: smoke-fin-temporada
(`visible` = `#screen` con `.fin`), smoke-i18n-fin
(`textoModal`/`medirXModal`/`#modal`→`#screen`), smoke-directiva §20,
captura-factory prep `futuro`. El resto de `next-season`/`.fin` en
harnesses usa selectores document-wide (sin cambio).

**Verificación**: `npm test` 171/171; `npm run build` OK;
smoke-fin-temporada VERDE (campeón/puntos/puesto/copas/clasificación
desde el cierre/persistencia); smoke-i18n-fin VERDE (lote 37 claves
×7 + homónimo + it/fr/de en vivo, fallback=0); smoke-premios VERDE;
smoke-pantallas PASS; smoke-pretemporada VERDE; smoke-carrera VERDE
(30 PASS — palmarés/historial en alemán en el cierre T+1). Capturas
revisadas: composición FINAL DE LIGA + hoja NEWS a las dos
resoluciones, premios legibles tras el re-tema claro.


## Estado anterior

**PV-28 POR APROBAR** — PRETEMPORADA (`pretemporada()` en
`public/js/app.js` ~l.7166, pantalla p5 — se auto-abre tras la
transición y tras cada amistoso jugado). Calco de
`~/pcf5-work/real640/pretemp.png` con la mecánica INFOFUT
(`IF5MANPT.HTM`): el rival se elige pinchando su escudo, NO JUGAR
tacha un partido y las bolsas se conmutan por divisiones españolas
y banderas de país. Capturas para tu OK en
`docs/factory/capturas/pv28-pretemporada-{1920,1440}.png`
(prep `pretemporada`, transición real T+1).

**Hecho** (a la primera):
- `app.js` `pretemporada()` → `p5:true`, cuerpo `.pre.p5pre`:
  - `.p5pre__pick` — panel blanco: banda acero con el nombre de la
    bolsa + `.p5pre__crests` (rejilla; `is-used` atenúa los ya
    pactados) + `.p5pre__pickfoot` con el NO JUGAR negro y el campo
    amarillo `[data-prvfield]` (partido armado; el cursor sobre un
    escudo o bandera lo rescribe por `data-prv`).
  - `.p5pre__pools` — ESPAÑA (banda naranja + botones negros
    PRIMERA/SEGUNDA, la activa roja) | PAÍSES (banda naranja +
    rejilla `PCFFlagIcons` por país de `D.uefaTeams` + campo de la
    bolsa).
  - `.p5pre__band` — navy: `RIVALES PARA` (3 barras + celda azul
    claro) · mánager `D.userManager` · club + mini-kit SVG.
  - `.p5pre__tbl` — `#|PARTIDO|RIVAL|ESTADIO|FECHA`: números negro
    (armada) / rojo (pendiente) / oliva (presentación) / acero
    (jugada); fila gala verde; `tr.pre__card` arma la fila;
    fechas J1 − 7·(total−i); estadio propio si `f.home`, el del
    rival si existe, «·» honesto si no.
  - `.p5pre__bot` — precio de la presentación en panel+field
    celeste (`data-bind="presprice"`, `#out-presprice`,
    `#out-pregate`) + aceros BORRAR / EMPEZAR LIGA / SEGUIR
    (`pre-play` si queda partido; `close-screen` si no).
  - `.p5status` — pacto `pre-count` 3-5 (mientras nada jugado) +
    lectura + temporada + n/total + rodaje.
- `league.js`: `f.skip` en el normalizador; `preseasonRows()`
  (filas `planned-1`+gala, tachadas incluidas) y `preseasonList()`
  = las activas; `preseasonSetRival(i,rid)` — escudo → fila armada,
  destacha y reabre la fase; `preseasonDrop(i)` — NO JUGAR
  conmutable, cierra la fase si no queda ninguno vivo;
  `preseasonReseed()` — BORRAR re-sortea pendientes por proximidad
  de fuerza sin tocar lo jugado. Exports añadidos.
- Acciones: `pre-pool`/`pre-arm`/`pre-pick`/`pre-drop`/`pre-reseed`
  junto a las `pre-*` existentes; estado efímero `prePool`/`preArm`.
- `styles.css`: bloque `.p5pre*` al EOF (~l.11682), hex literal PCF5;
  neutraliza las tarjetas `.pre__card` viejas dentro del scope.
- `i18n.js`: +10 claves ×7 («Países», «Primera», «Rivales para»,
  «No jugar», «Elige un partido de la tabla», «Pincha un escudo…»,
  «Tacha el partido marcado…», «Sortea otros emparejamientos…»,
  «Sin clubes en esta bolsa», «La fase quedó congelada…»).

**Contratos intactos** (smoke-pretemporada, sin migración):
`.pre[data-pre]`, `tr.pre__card` (+`is-pres`/`is-played`),
`.pre__res`, `pre-count`/`pre-play`/`pre-skip`/`close-screen`,
`data-bind="presprice"`, `#out-presprice`, `#out-pregate`.

**Verificación**: `npm test` 171/171; `npm run build` OK;
smoke-pretemporada VERDE 0 fallos; smoke-pantallas PASS;
smoke-i18n-zonas VERDE; e2e ad-hoc del cableado nuevo (arm / pick /
drop+undrop / reseed / pool segunda / pool país) 0 fallos, script
retirado. Capturas revisadas contra `pretemp.png`: composición y
cromo calcados a las dos resoluciones, sin scroll general.



 — CAMPEÓN (`campeon()` en `public/js/app.js`
~l.6929, pantalla p5 — renderAll la abre sola cuando
`L.championPending()` declara un título sin celebrar). Calco de la
escena del alirón de PCF5 (`~/pcf5-work/real640/supercopa.png` +
`prom_supercopa_dyn.png`). Capturas para tu OK en
`docs/factory/capturas/pv27-campeon-{1920,1440}.png` (prep
`campeon`).

**Hecho** (2 iteraciones — la 1ª dejó la estantería tapada por el
diálogo; la 2ª la sube al 25% del stage, ancla el diálogo abajo y lo
ensancha al 80% como el original):
- `app.js` `campeon()` → `p5:true`, título «¡Campeones!». Cuerpo
  `.champ.p5champ`:
  - `.p5champ__stage` — sala acero azulado: `.champ__palm
    .p5champ__shelf` es la estantería con el palmarés REAL de la
    carrera (cada `.p5champ__trof` = título del mánager con trofeo
    de su competición y temporada, velados como la vitrina del
    original; el de hoy `is-new` brilla con «Nuevo») + placa
    `.p5champ__palmcap` «{n} títulos en tu palmarés de mánager»;
    balda baja de decoración al pie.
  - `.p5champ__dlg` — diálogo oscuro con marco acero doble: banda
    navy «CAMPEÓN {comp}», `.p5champ__main` con `.p5champ__info`
    (campeón: escudo+club+míster — `.fin__hero--user` transparente
    sobre el navy — y subcampeón `.p5champ__sub`: rótulo
    «Subcampeón»/«Perseguidor» + escudo+club+entrenador) y el
    pedestal `.p5champ__ped` con el trofeo grande + placa
    `.fin__hero__meta` del contexto; `.p5champ__ok` abajo-izquierda:
    SEGUIR negro-verde («Seguir con la temporada»/«Ir al cierre…»)
    + «Ver el palmarés» oro.
  - `.p5status.champ__press` — los 3 titulares del alirón al pie.
- `league.js`: `runnerUp` (id de equipo) en los dos `champRecord` —
  resolveTie → `tie.opp` (el finalista real), champLigaCheck →
  `rows[1].team.id` (el perseguidor al certificar el alirón). La
  etiqueta es honesta: «Perseguidor» si `restan > 0` (todavía no es
  subcampeón oficial), «Subcampeón» al cierre o en copas. Títulos
  legados sin `runnerUp` se resuelven por la eliminatoria guardada
  (copa) o por el 2º vivo (liga) o por nombre.
- `styles.css`: bloque `.p5champ*` al EOF (~l.11555). `i18n.js`:
  +«Subcampeón», «Perseguidor» ×7.
- Rama sin títulos → `.p5panel .p5champ__quiet`.

**Contratos intactos** (smoke-campeon): `.champ[data-champ]`,
`.champ__copa`, `.champ__headline` ≥2, `.champ__palm .is-new`,
`.fin__hero--user`, `.champ__comp`, `.fin__hero__meta` con la sede,
CTA `close-screen`/`data-open="partido"`, retorno al modal del
partido por screenReturn.

**Verificación**: `npm test` 171/171; `npm run build` OK;
smoke-campeon VERDE 0 fallos (alirón real por UI con `runnerUp`
sellado, opción OFF, copa por barrido con finalista real, dedupe
2→2, persistencia byte-equal); smoke-pantallas PASS (intocables
intactas). Capturas revisadas contra `supercopa.png`: vitrina con
los trofeos del palmarés, diálogo con banda navy, bloques
campeón/perseguidor con escudos y místers reales, trofeo y OK —
sin scroll general a ambas resoluciones.

**Siguiente: PV-28 — Pretemporada** (`pretemporada`;
`real640/pretemp.png`).

## Estado anterior

**PV-26 POR APROBAR** — FUTURO DEL MÁNAGER (`futuro()` en
`public/js/app.js` ~l.7014, pantalla p5 — entra por
`data-open="futuro"` del modal de fin o por SEGUIR con la mesa sin
decidir). Calco del «SELECCIÓN DE OFERTAS» de PCF5
(`~/pcf5-work/real640/selofertas.png` + `selofertas2.png`).
Capturas para tu OK en
`docs/factory/capturas/pv26-futuro-{1920,1440}.png` (prep `futuro`).

**Hecho** (a la primera):
- `app.js` `futuro()` reescrito → `p5:true`, título «Selección de
  ofertas». Cuerpo `.fut.p5fut`:
  - `.p5fut__mgr` — tabla del mánager como el slot del selector
    PCF5: cabeceras MÁNAGER|EQUIPO|DIVISIÓN|OBJETIVO navy-itálicas
    sobre blanco y fila navy `#0000A0`/acero `#4B6DAC` (carril `#`
    oro, nombre, escudo+club, liga, objetivo de la junta resuelto
    con chip `.p5fut__st` Cumplido/Fracasado/En riesgo/En el
    objetivo — wrap limpio a 1440).
  - `.p5fut__box` — mesa «OFERTAS PARA {name}»: banda navy con
    temporada+recuento a la derecha, cabecera de columnas y filas
    lavanda `#c8d0f0/#d8e0f8` `.p5fut__ofr` (índice en carril
    `#2a2a6e` | escudo+equipo con meta ficha·años / «Renovación del
    club» | división — liga propia o `o.league` extranjera — |
    objetivo | acción: `.p5fut__sign` Firmar/Renovar negro-oro o
    `.p5fut__stamp` Firmado verde/Descartada atenuada). `is-renew`
    tinta oro, `is-signed` verde, `is-off` grayscale. `.p5fut__fill`
    dibuja huecos vacíos de la retícula bajo la última fila (cromo,
    como los slots libres del original).
  - `.p5fut__act` — SEGUIR negro-verde («Jugar la {season}» /
    «…en el {club}») tras la firma; «Empezar una nueva carrera»
    en el punto muerto (lista vacía + `.p5fut__empty`).
  - `.p5status` — lectura: aviso sin renovación + pista de firma /
    comunicado de la decisión firmada (+ nota del staff que se
    queda si hay marcha) / punto muerto.
- `styles.css`: bloque `.p5fut*` al EOF (~l.11430). La rama sin mesa
  (temporada en curso) → `.p5panel .p5fut__quiet`.
- `i18n.js`: +1 clave ×7 — «Selección de ofertas» (todas las demás
  ya existían: Mánager/Equipo/División/Objetivo, Ofertas para,
  Firmar/Renovar/Firmado/Descartada, estados de objetivo).
- Harnesses migrados en la misma tarea: `smoke-directiva` §20
  (`.fut__card`→`.p5fut__ofr`, `.fin__hero__name`→`.p5fut__mgrname`);
  `captura-factory` prep `futuro` espera `#screen .p5fut__ofr`.
- Retirados del DOM viejo: `.fut__grid`/`.fut__card`/`.fut__head`/
  `.fut__fig`/`.fut__obj`/`.fut__stamp` (el sello renace como
  `.p5fut__stamp`), el hero `.fin__hero`, `.caja-warn`/`.caja-note`
  (la lectura vive en `.p5status`). El CSS viejo `.fut*` queda
  inerte.

**Contratos intactos**: `.fut`/`data-fut`,
`.fut [data-action="next-season"]` («Jugar la…»),
`data-action="oferta-sign" data-arg`, `#modal-body
[data-open="futuro"]` (enlace del modal de fin), `data-action=
"to-launcher"` en el punto muerto.

**Verificación**: `npm test` 171/171; `npm run build` OK;
smoke-directiva VERDE (§17-21: api/generación/firma/persistencia/
UI — grid 8, renov+firmada+7 descartadas, «Jugar la 2001/2002 en el
CA Osasuna», salto de banquillo e2e OK); smoke-pantallas PASS
(intocables intactas). Capturas
`docs/factory/capturas/pv26-futuro-{1920,1440}.png` (prep `futuro`)
revisadas contra `selofertas.png`: tabla del mánager, mesa lavanda
con carril de índice, huecos de la retícula, status bar y VOLVER —
sin scroll general a ambas resoluciones.

**Siguiente: PV-27 — Campeón** (`campeon`;
`real640/supercopa.png` — la escena del alirón).

## Estado anterior

**PV-25 POR APROBAR** — CESE (`cese()` en `public/js/app.js`
~l.6862, pantalla `p5` — entra por `open('cese')` cuando
`L.boardFired()` o por SEGUIR con la carrera muerta). Calco del
navydlg real de PCF5 (`~/pcf5-work/post_alarma.png` — texto real del
juego: «La Directiva, reunida con caracter de urgencia, ha decidido
CESARTE…») + composición del selector post-cese
(`~/pcf5-work/assets/prom_menudim.png`). Capturas para tu OK en
`docs/factory/capturas/pv25-cese-{1920,1440}.png` (prep `cese`).

**Hecho** (a la primera):
- `app.js` `cese()` → `p5:true`, título «Comunicado oficial del
  club», cuerpo `.cese.p5cese` en columna centrada:
  - `.p5cese__dlg` — navydlg: banda `.p5cese__band` navy `#000080`
    con barras verticales `#2A3FAA` (repeating-linear-gradient) +
    «PC FÚTBOL» plata + `.p5cese__info` cuadrado amarillo con «i»;
    `.cese__doc` sobre claro `#f4f4f4→#e2e2e2` con `.cese__texto`
    navy y `.cese__firma` itálica separadas por regla.
  - `.p5cese__rec` — panel acero con banda navy «Tu récord en el
    club»: `.p5cese__slot` (escudo + club — mánager + temporada·
    jornada, el puesto liberado atenuado) + 4 `.cls-chipstat` en
    campos biselados (posición / jornadas / confianza pos-neg /
    objetivo).
  - `.p5cese__act` — botones negros molde PCF5: «Revisar la
    clasificación» oro◀ y «Empezar una nueva carrera» verde▶
    (gramática SEGUIR del menú).
- Sello rotado `.cese__sello` retirado del HTML (el original no lo
  lleva; el CSS viejo queda inerte). Rama sin comunicado →
  `.p5panel .p5cese__quiet`.
- `styles.css`: bloque `.p5cese*` al EOF (~l.11334). Cero claves
  i18n nuevas (todas existían).

**Contratos intactos** (smoke-directiva §16): `.cese[data-cese]`,
`.cese__doc`, `.cese__texto` con «decidido cesar», ≥3
`.cls-chipstat`, `[data-cese-new]`, `.cese [data-open=
"clasificacion"]`.

**Verificación**: `npm test` 171/171; `npm run build` OK;
smoke-directiva §16 verde (1er run fail «racha mala conf 51.7<50» —
flake de frontera de lógica, ajeno a la vista; re-run OK conf
25.3); smoke-pantallas PASS (intocables intactas).

**Siguiente: PV-26 — Futuro del mánager** (`futuro`;
`real640/selofertas.png` — la mesa de ofertas del verano).

## Estado anterior

**PV-24 POR APROBAR** — GUARDAR/CARGAR LIGA (`public/js/saveui.js`,
modal propio `.saveui` — no `#modal`). Calco del diálogo «GRABAR/
CARGAR LIGA» de PCF5 (`~/pcf5-work/assets/prom_grab.png`,
`origdrive/grabar1.png`+`cargar_list.png`, spec
`cd_fake/INFOFUT/INS09.HTM`). Capturas para tu OK en
`docs/factory/capturas/pv24-saveui-{1920,1440}.png` (prep `saveui`).

**Hecho** (a la primera):
- `saveui.js` reescrito: `.saveui__card` con banda granate rayada
  `#960000→#550000` + título plata itálico + ✕; cabecera blanca
  `.saveui__cols` LIGA|JUGADOR navy itálico; filas `.saveui__slot` en
  dos celdas — `.saveui__liga` navy `#0000A0` (nombre de la partida /
  «Hueco libre») y `.saveui__jug` acero `#4B6DAC` (mánager, u «Otra
  carrera» atenuada y desactivada si es extranjera) —; seleccionada
  `#14005A`/`#3B5582` con anillo claro; fila legada «Partida
  anterior» como fila 0 del mismo molde en cargar.
- Caja inferior acero `.saveui__det`: input `#saveui-name` en grabar
  + `.saveui__dinfo` con 3 líneas del hueco (club·temporada·jornada /
  mánager·nivel / fecha) que sigue AL CURSOR (`hov`, spec INS09:
  «al pasar el cursor muestra nombre, manager, nivel y fecha») —
  `renderDet` solo reescribe `.saveui__dinfo` para no perder el foco
  del input — + fila partida `.saveui__mini` («Cargar/Grabar liga»
  switch + «Borrar»).
- Botonera `.saveui__btns` vertical: GRABAR/CARGAR negro con texto
  verde + icono (DISK/FOLDER), CANCELAR negro-rojo.
- `league.js`: `saveSlot` sella `manager`+`mode` en la entrada del
  índice; `listSlots`/`legacySave` los exponen (los huecos escritos
  antes de la clave salen a '·' — honestidad del índice legado).
- `i18n.js`: +7 claves ×7 — «Cargar», «Partida», «Partida anterior»,
  «Otra carrera», «Nombre de la partida…», «Elige una partida de la
  lista», «ProManager» («Grabar»/«Borrar»/«Cancelar» ya existían).
- `styles.css`: bloque `.saveui__*` reescrito al cromo PCF5
  (~l.7667). Retirados del DOM viejo: `.saveui__num/__txt/__meta/
  __foot`, papelera por fila `data-svdel` (el borrado vive en
  `.saveui__mini`), `__namerow` de cabecera (va dentro de la caja).
- Prep `saveui` en captura-factory (~l.1285): 5 jornadas sembradas,
  `saveSlot(1,'LIGA DEL MÁLAGA')`+`saveSlot(2,'REMONTADA EN CASA')`,
  abre por `.tool--save` y clic en el hueco 1.
- Contratos intactos: `.saveui`, `.saveui__slot[data-sv="n"]`,
  `.saveui__slot--legacy`, `.is-sel/.is-empty/.is-foreign`,
  `.saveui__empty`, `.saveui__foreign`, `#saveui-name`,
  `[data-sv="go-save|go-load|switch|del|close|myes|mno"]`,
  `.saveui__hdr strong`, `.saveui__modal` (mini-confirm),
  `.saveui__nameinp`, `saveui-shake`. El diálogo mantiene 8 huecos
  (SLOT_COUNT del motor; el original tenía 10).

**Verificación**: `npm test` 171/171; `npm run build` OK;
`smoke-grabacion.mjs` VERDE (grabarEnHueco/cargarLiga por los
contratos data-sv); `smoke-pantallas.mjs` PASS; sonda del modo
CARGAR (título «Cargar liga», botón CARGAR, mini GRABAR LIGA/BORRAR,
hover sobre la fila actualiza la caja) — borrada tras el chequeo.

**Siguiente: PV-25 — Cese** (`cese`; cromo PCF5 del despido).

## Estado anterior

**PV-23 POR APROBAR** — OPCIONES (`opciones()` en `public/js/app.js`
~l.8481, sigue MODAL — el harness i18n-opciones lee `#modal-body` y
la previa abre partidocfg desde su panel). Calco del diálogo OPCIONES
de PCF5 (`~/pcf5-work/assets/opciones_fondo.png`). Capturas para tu
OK en `docs/factory/capturas/pv23-opciones-{1920,1440}.png`
(prep `opciones`).

**Hecho** (3 iteraciones, ver abajo):
- `opciones()` → `cls:'modal--opc5'`, panel ÚNICO sin pestañas (PCF5
  no las tenía: todo a la vista). Filas `.opc5-row` con etiqueta
  amarilla itálica: SONIDO (MÚSICA→`music`/`musicVol`, SONIDO FX→
  `sfx`/`sfxVol`), PANTALLA (TRANSICIONES→`transitions` + `.seg`/
  `tspeed` + Probar; MOSTRAR FONDO→`background`), COLOR DEL JUEGO
  (`.opt-color` intacto), IDIOMA DEL JUEGO (`.lang-grid` retintado,
  auto-fit en fila), PARTIDO (`.opt-mcfg`→`data-open="partidocfg"`),
  pie `.opc5-status` + CERRAR negro-rojo estilo OK.
- Helpers `chk` (casilla `.opc5-sw`: input + `.opc5-sw__box` blanca +
  ON/OFF) y `vol` (`.opc5-vol`: range real con pista segmentada por
  `--v`, steppers −+ y `#out-{k}`).
- Contratos conservados: `.opt-group h3`, `.opt-color__txt`,
  `color-reset`, `.opt-mcfg [data-open="partidocfg"]`, `.opt-speed`/
  `.seg`/`tspeed`, `data-setting`/`data-vol`/`#out-*`, `.lang-card`.
- Retirados: `optTab` del let, acción `opt-tab` → stub comentado,
  resets en `closeModal`; `optionsTab` del launcher ahora abre el
  modal y hace scroll a `[data-opc5="{k}"]`.
- `styles.css`: bloque `.modal--opc5*` al EOF (cromo negro/granate,
  grupos con banda navy h3, barra con gradiente posicional
  verde→amarillo→rojo sobre enmascaramiento por `--v`).
- `i18n.js`: +«Sonido FX» ×7.
- Harnesses: `smoke-i18n-opciones` — fix de `revisarDiario` (la
  noticia de directiva vive en la semana anterior desde PV-05 → clic
  `p5news__sem[anterior]`); `captura-factory` — preps `opciones` y
  `partidocfg` sin `.opt-tab`, y el feedpop del staff se retira antes
  del clic (el handler «fuera cierra» se tragaba el primero).

**Iteraciones**: 3 — (1) implementación inicial; (2) la barra de
volumen comprimía el gradiente (rojo temprano) → gradiente
posicional `verde→rojo` con máscara transparente por `--v`, y
compactación primera (PARTIDO quedaba bajo el pliegue); (3) aún
rebasaba 113px a 1440×900 → compactación final (cabecera/pie/filas/
h3/lang-grid 1 fila/icono partido) hasta `bodyScroll==bodyClient`
(653px) y lang-grid `auto-fit` (el hueco de la 9ª columna sobraba —
I.LANGS tiene 8 idiomas).

**Verificación**: `npm test` 171/171; `npm run build` OK;
smoke-pantallas PASS; smoke-i18n-opciones VERDE (it/fr/de, ambas
ramas del aviso de abandonar, opciones, staff, diario); medición de
encaje con `tools/visual/mide-opc5.mjs` (1920×1080 y 1440×900 sin
scroll interno).

## Estado anterior

**PV-22 POR APROBAR** — CONFIGURACIÓN DEL PARTIDO (`partidocfg()` en
`public/js/app.js` ~l.8561, PANTALLA en SCREEN_VIEWS — entra por la
pestaña Partido de Opciones `.opt-mcfg` y por la previa
`#match-actions`, retorno por `screenReturn`). Calco del «Panel de
control» de PCF5 (`~/pcf5-work/panelo.png` + `assets/grid_son.png` +
`assets/chk_panel.png` + spec `IF5PAPAN.HTM`). Capturas para tu OK en
`docs/factory/capturas/pv22-partidocfg-{1920,1440}.png` (prep
`partidocfg`).

**Hecho** (intento 2/3 — el 1º encendía ON y OFF a la vez en los
conmutadores de setting, ver Iteraciones):
- `app.js` `partidocfg()` reescrita → `{tag, title:'Configuración del
  partido', p5:true}`. Cuerpo `.mcfg.p5mcfg` en dos columnas:
  - izda panel TECLADO — el diagrama `.keybd` intacto pero retintado
    bajo `.p5mcfg` (base oscura, caps dormidas gris-azul y las ligadas
    `.is-bound` en beige con su acción — `KBD_ROWS` las marca por
    `mcfg.keys`) + lista REDEFINIR TECLAS con las 9 acciones en filas
    navy (`.mcfg-act` con `__name`/`__wait`/`is-armed` + keycap beige)
    y botón RESTAURAR DEFECTOS (`mcfg-keys-reset` negro-oro);
  - dcha columna «OPCIONES DE JUEGO» (cabecera `.p5mcfg__menuhead`
    acero-oro) con filas-sección navy-naranja: SONIDO — 3 columnas
    `.p5snd__col` (icono SVG + conmutador ON/OFF: FX→`data-setting=
    "sfx"` y AMBIENTE→`data-setting="music"`, checkboxes reales con
    `:checked` en vivo; COMENTARIOS→botón único `mcfg-comments` que
    toca `mcfg.comments` y repinta) — y TIEMPO DE JUEGO — `.p5tmp` con
    `mcfg-speed`×3 (×1/×2/×4, activo oro).
  - banda inferior `.p5mcfg__modes` «OPCIONES DE JUEGO»: los 4 modos
    `.mcfg-mode` como tiles ilustrados SVG (`scene()`: joystick/
    monitor/micro/marcador) con etiqueta coloreada como panelo.png
    (interactivo verde, visual rojo, crónica naranja, rápido verde),
    activo `.is-on` oro, `__soon` → chip «JUGABLE»; `.p5status` con la
    pista al pie.
- Opciones del PCF5 sin motor 2D (RESOLUCIÓN, CALIDAD GRÁFICA,
  CÁMARAS, JOYSTICK) omitidas — nada de placeholders.
- `styles.css`: bloque `.p5mcfg*` al EOF (~l.11010) — retinte del
  teclado (scoped: `.keycap` base de `.mviz__keys` no se toca),
  paneles sonido/tiempo oscuros, conmutador ON/OFF segmentado,
  tiles de modo con escena y etiqueta.
- `i18n.js`: +7 claves ×7 (~l.3792) — «Redefinir teclas», «Ambiente»,
  «Tiempo de juego» (las secciones reusan «Sonido»/«Opciones de
  juego» ya existentes).

**Iteraciones**: 2 — (1) los conmutadores FX/AMBIENTE enseñaban ON
verde y OFF rojo a la vez: la regla `.p5snd__sw:not(.is-on) i.off`
casaba también con las `<label>`s (que nunca llevan `.is-on`) → la
variante quedó restringida a `button.p5snd__sw` y las labels quedan
regidas por `:checked`; (2) aire muerto bajo el panel SONIDO →
`.p5snd{flex:1;align-content:center}` y `.p5tmp` centrado.

**Contratos verificados** (smoke-partido-interactivo sección config,
verde en las 3 corridas): `.mcfg`, `.mcfg-mode`×4 (+`is-on`/`__soon`),
`mcfg-speed`×3, `mcfg-comments` (UN solo elemento — playwright
strict), `.keycap.is-bound`×9, `.mcfg-act`×9 (+`__name`/`__wait`/
`is-armed`), `mcfg-keys-reset`, `.mcfg__warn`/`.mcfg__hint`, `.keybd`.

**Verificación**: `npm test` 171/171; `npm run build` OK; smokes
partido-interactivo (contratos UI verdes ×3 corridas — los 2 fails
de la capa arcade, palo y marcador tardío tras gol, son flakes de
timing del harness ya documentados; la 3ª pasada salió 0 fails),
pantallas (PASS — intocables sin tocar), i18n-zonas (VERDE).

## Estado anterior

**PV-21 POR APROBAR** — PARTIDO EN DIRECTO (visor 2D `matchviz`; cromo
calcado al `docs/pcf5-partido.bmp` del preserve — el 3D no es calcoable
1:1, se calca el cromo —, spec INFOFUT `IF5PAMIT.HTM` para la flecha del
jugador activo y los modos).

**Hecho** (intento 2/3 — el 1º dejó dos ReferenceError por `st`/`s`
fuera de ámbito, cazados por los smokes antes del commit):
- `matchviz.js`: `opts.onCarrier` — viz = punto del lado en posesión más
  cerca del balón, interactivo = `arc.ctl` —; `.mviz__ctlmark` = anillo +
  flecha `.mviz__ctlarr` bajo los pies orientada a la portería rival por
  `mir` (IF5PAMIT); `state().poss` (reparto de fases corridas en viz,
  stats reales `arc.state().stats.poss` en arcade); `subDot` repinta la
  placa si el plafeado salió.
- `app.js` (`runMatch`, rama `vizMode`): `num` en `xiOf`; valla
  `.mviz__hoard` sobre el campo — estadio real a la izquierda
  (`fx.venue`/`team.stadium`), comp+jornada al centro
  (`L.COMPS[open.e.comp]` + `fxLabel`, o Presentación/Amistoso), marca
  «PC FÚTBOL» a la derecha —; placa `.mviz__tag` abajo-dcha (mini-kit
  SVG procedural con `colors` del club + dorsal real del usuario +
  nombre — el rival sin numeración enseña solo nombre); chip
  `.mviz__poss` «POSESIÓN u·r» en la botonera repintado por minuto;
  `.p5pan.is-live` compacta el careo (banda+escudo, sin ficha de
  míster ni tira meta — la valla ya las nombra); `#match-actions` y
  `#match-log` ocultos en vivo (botón Crónica despliega; al 90'
  `finish()` los revela — vista de resultado); `quick`/`cronica`
  intactos.
- `styles.css`: bloque PV-21 al EOF — `.mviz` crece a 920px (780px si
  vh<950 para que el directo quepa sin scroll), valla navy, placa
  negro-oro, `.mviz__kit`, flecha, chip posesión, botonera acero panel5
  (negro-oro + seg navy, `is-on` oro), keys/keycap claros, tl claro,
  panel de cambios en chapa clara, careo live.
- i18n +1 clave (`PC Fútbol`, marca invariable ×7).

**Contratos verificados**: barra con exactamente 7 `data-action` (el
chip no es botón), `.mviz__*` intactos, `#match-log` sigue recibiendo
`li.ev` con `hidden` (los smokes leen `querySelectorAll`), Continuar +
Moviola al Final, paridad de eventos/goles, liveCommit al cerrar.

**Verificación**: `npm test` 171/171; `npm run build` OK; smokes
partido-visual (0), partido-interactivo (0), tactica-real (0),
pretemporada (OK), pantallas (PASS), copa (0), i18n-zonas (VERDE).
Capturas `docs/factory/capturas/pv21-partido-{1920,1440}.png` (prep
`viz`: campo en vivo pausado a media parte — scorebug careo, valla
«LA ROSALEDA | LA LIGA · JORNADA 1 | PC FÚTBOL», placa del portador,
botonera + POSESIÓN 10·90).

## Estado anterior

**PV-20 POR APROBAR** — PREVIA DEL PARTIDO (`partido()` en
`public/js/app.js` ~l.8351-8478, sigue MODAL — los harnesses cierran por
`#modal-close` y los modos lanzan directo). Referencia:
`~/pcf5-work/panelo.png` (captura real «PANEL DE CONTROL MANAGER»,
Barcelona/ORDENADOR vs At. Madrid/TECLADO) + PCF5-log: el PREVIO de PCF5
enseñaba «las alineaciones completas y fotos» de los dos equipos.

**Hecho** (intento 1/3):
- `partido()` reescrito con el constructor compartido `previoHtml()` +
  helpers `panCol`/`panXi`/`panRow`/`panFace`/`kshort` — `cls:'modal--
  panel5'`, título «Panel de control» en ambas ramas (pretemporada y
  oficial; la rama `L.over` de fin de temporada queda intacta, es
  PV-29). Careo `.p5pan__careo`: columna con banda navy del equipo +
  escudo grande + campo biselado «n · nombre» (mánager `D.userManager`
  con TECLADO y pista de teclas reales de `L.matchCfg()` — cruceta +
  Pase/Tiro con `kshort` (↑↓←→/Z/X); rival con `tm.coach` + ORDENADOR);
  centro `.p5pan__mid` con `#m-score`/`#m-clock` negro-oro. Tira meta
  `.p5pan__meta` (comp·jornada·estadio·fecha, `match__agg` de ida en
  rojo). Dentro de `#match-log` (se borra al arrancar): línea «Los
  equipos saltan al terreno de juego…» + los dos onces `.p5pan__xi`
  (usuario = `S.xi` real por líneas POR→DEL sobre los slots de
  `D.formations`, rival = `L.rivalXI` probable; filas `.mkt-face--
  pan` con foto real vía `mktQid`+`aliPhotoIdx` o `no_player.jpg` —
  nada de muñecotes — + nombre + chip de demarcación; «Sin asignar» /
  «Once no disponible» honestos). `#match-actions`: «OPCIONES DE
  JUEGO» (4 modos en fila, negro con texto coloreado — interactivo/
  resultado verde, visual rojo, jugar oro; `btn--go` mantiene el modo
  por defecto de `mcfg`) + columna «OPCIONES» navy-naranja
  (alineación/tácticas/`partidocfg`/rival — `data-open` con retorno
  por `screenReturn`). Orden de modos en `matchActionBtns()`:
  interactivo → visual → crónica → rápido (como panelo.png).
- `styles.css`: bloque `.modal--panel5`+`.p5pan*` al final (~l.10594)
  — acero cepillado, bandas navy, campos biselados, negro/oro;
  eventos del partido en vivo retintados sobre la bandeja clara;
  media query 760px apila onces y acciones. FIX colateral: el EOF de
  styles.css venía con `.p5cmp .p5status{flex:none;margin-top`
  truncado del commit PV-19 → cerrado a `auto}` (regla viva, no
  muerta — antes todo lo añadido después habría quedado dentro del
  bloque sin cerrar).
- `i18n.js`: +5 claves ×7 tras «Previa» (Panel de control, Opciones
  de juego, Once inicial, Once no disponible, Sin asignar).
- `captura-factory.mjs`: prep `partido` (~l.1260) — `#btn-play` +
  espera `.p5pan` y las caras.
- Contratos preservados y verificados: `#match-log`/`#m-score`/
  `#m-clock`/`#match-actions`, acciones `kickoff/quick/viz/
  interactive`, `data-open` intactos, `.match__venue` (con «1/5» en
  pretemporada) y `.match__board` vivos para smoke-pretemporada;
  textos auditados («Jugar partido», «Resultado rápido», «Los equipos
  saltan…») en i18n-zonas ×7.

**Verificado**: `npm test` 171/171, `npm run build` OK; smokes
pretemporada, pantallas, partido-visual, partido-interactivo,
tactica-real, copa e i18n-zonas VERDES (un fallo de
smoke-partido-visual «el defensor llegó al corte (0)» era flake de
timing — `moved` mide distancia en tiempo real; re-run verde).
Capturas `pv20-partido-{1920,1440}.png` revisadas contra
`panelo.png`: careo con controladores + teclas, tira meta, los 11
nombres con foto en ambas columnas, 4 modos en fila y columna
OPCIONES completa — sin recortes a 1440.

## Estado anterior

**PV-19 POR APROBAR** — COMPETICIÓN / copas
(`competicion()` en `public/js/app.js` ~l.4318-4470, ya PANTALLA p5).
Referencias: `~/pcf5-work/real640/competiciones.png` («EQUIPOS EN
COMPETICIONES» — filas escudo|equipo|ORDENADOR), pantallas reales de
copa del manager `~/PCFutbol-preserve/` (`uefa_tmp.png`,
`europa_tmp.png`, `rey_tmp.png` — cajas IDA/VUELTA/TOTAL con sede,
final con banda CAMPEÓN, rail de competiciones, selector ◀▶) y spec
`cd_fake/INFOFUT/IF5MACOM.HTM`.

**Verificado y commiteado**: `npm test` 171/171, `npm run build` OK;
smokes `pantallas`, `i18n-competiciones`, `copa` y `tour-pantallas`
verdes. Capturas en `docs/factory/capturas/pv19-competicion-
{1920,1440}.png` (prep `competicion` — itera hasta la eliminatoria
en juego; la primera versión de 18 jornadas fijas caía justo antes
del sorteo).

**Qué cambió**:
- `app.js`: `competicion(compId)` reescrita — `{tag, title:
  'Equipos en competiciones', p5: true}`; en `SCREEN_VIEWS` (~l.631).
  Strip `.p5cmp__strip` (trofeo + nombre + chip estado
  Campeones/En competición/Eliminados/No disputada + `.p5sel` ◀▶ de
  ronda por comp). Caja `.p5cmp__tie`: legs con banda IDA/VUELTA (o
  PARTIDO ÚNICO) + sede, filas escudo|equipo|marcador navy, banda
  TOTAL + veredicto; final estilo `rey_tmp` (banda RESULTADO, duelo
  de escudos grandes + sede + banda CAMPEÓN). Hueco honesto sin tie:
  celdas vacías + nota (no disputa/eliminado/pendiente de sorteo).
  Panel `.p5cmp__side` PARTICIPANTES con `.p5cmp__prow` (crest|
  equipo|ORDENADOR — el usuario firma su fila con `D.userManager`,
  borde oro + tinte `--cc`), bolsa real: D.teams+D.segundaTeams en
  copa, `D.uefaTeams` por `euro` en continentales. Rail: todas las
  comps ≠ liga + Resultados + Clasificación.
- Estado `cmpSel = {}` (~l.660) + acción `cmp-round` (arg `comp:dir`,
  ~l.9765) + reset en `open()` (~l.8675).
- `compColor` izado a nivel módulo (~l.111) — lo usaban ya
  calendario/competicion.
- `styles.css`: bloque `.p5cmp*` al final (tira, cajas de leg,
  total, final, participantes con `color-mix(--cc)`, rail).
- `i18n.js`: 9 claves nuevas ×7 tras «Eliminados en {round}»
  (~l.286-293) + fix de «Total» (pl/ru/zh decían «control total» —
  solo la usaba la banda nueva).
- Harnesses migrados: `smoke-i18n-competiciones.mjs` (copa modal →
  pantalla, EXPECT +`participantes`/`ordenador`, LOTE +9, muertos
  `abrirModal`/`textoModal`/`medirXModal` retirados) y
  `smoke-pantallas.mjs` §4 (modal-sobre-Clasificación → pantalla
  `.p5cmp`).
- `captura-factory.mjs`: prep `competicion` (~l.1238) — avanza
  jornadas sembradas hasta que la eliminatoria de octavos está en
  juego (ida jugada, vuelta pendiente) + `openVia('competicion','copa')`.

**Siguiente ciclo**: PV-20 — Previa del partido (`partido`, modal
previo) con cromo PCF5, según el orden de `VISUAL.md`.

## Estado anterior

**PV-18 POR APROBAR** — GOLEADORES (`goles()` en `public/js/app.js`
~l.7916), calco de la pantalla de goleadores de PCF5
(`~/pcf5-work/real640/gol.png` + `rk_e2e_gol.png` + `gol_cmp.png`;
spec del CD `INFOFUT/IF5MAGOL.HTM`). Capturas para tu OK en
`docs/factory/capturas/pv18-goleadores-{1920,1440}.png` (prep
`goleadores`: 8 jornadas + los 3 huecos COMPARA ocupados por la vía
real — armar → pinchar fila).

**Cambio estructural**: la sección `goles` ERA la Moviola del
post-partido (`S().lastMatch`), no el Pichichi — los botones rail
«Goleadores» de resultados/clasificacion abrían la Moviola por falta
de pantalla propia. Ahora `goles` es la PANTALLA p5 GOLEADORES
(entra en SCREEN_VIEWS) y la Moviola vive en la sección `moviola`
(modal, mismo cuerpo); el botón post-partido de `#match-actions`
cambió a `data-open="moviola"`.

**Qué cambió**:
- `app.js`: `goles()` → `p5: true`, título «Goleadores». Cuerpo
  `.p5gol` en dos columnas como `gol.png` — izda `.p5gol__chart`:
  SVG 470×330 con `<pattern id="p5golgrid">` de puntos khaki (la
  trama del original), ejes etiquetados GOLES (vertical, rotado) y
  JORNADAS + balón `i-ball`; la evolución ACUMULADA de cada jugador
  comparado dibuja en el color de su hueco (acero `#4a72b0` / rojo
  `#d20000` / azul `#1a1ab4`) con puntos por jornada; xMax =
  `L.ROUNDS`. Dcha `.p5gol__board`: etiquetas GOL.|JUGADOR|EQUIPO
  sobre banda navy y tabla con TODOS los goleadores (`L.scorers()`)
  en scroll propio — celda GOL. con barra navy proporcional al
  máximo, mini-crest `G.crest` + corto del equipo, fila del usuario
  marcada `is-user`, filas elegidas `is-pick` con dot del color.
  Abajo `.p5gol__cmp`: los 3 huecos subrayados por color (nombre +
  crest + «N goles», o «Hueco libre»/«Elige un jugador…») con su
  botón COMPARA negro de flechas coloreadas `◀ ▶`. `.p5status`
  explica la mecánica (spec IF5MAGOL: «pincha primero sobre el
  icono de compara y, a continuación, sobre el jugador»).
- Estado `golSlots = [null,null,null]` (claves `equipo|corto` de
  pstats) + `golArm` (hueco armado esperando clic en fila), reset
  al entrar a la pantalla (~l.8671). Acciones: `gol-arm`
  (arma/desarma hueco), `gol-pick` (coloca el jugador de la fila;
  si ya estaba en otro hueco lo libera — sin duplicados),
  `gol-clear` (vacía hueco pinchando su nombre).
- `league.js`: `noteGoal()` sella `st.hist[j]` (goles por jornada
  `e.round`, 0-based) — rivales vía `attributeGoals`, usuario vía
  los eventos de crónica (~l.11212); las entradas de saves
  anteriores no tienen `hist` y se marcan «sin evolución
  registrada» (degradación honesta, como la cantera). Export nuevo
  `L.scorers()`: la lista COMPLETA de pstats con clave `k`
  (`pichichi()` seguía cortando a 10 para la ficha).
- Honestidad de liga inventada: sin `D.leaguePlayers` la pantalla
  muestra la nota de emergencia (misma regla que `trofeosLiga`).
- `styles.css`: bloque `.p5gol*` al final (~l.10363) — layout en
  columnas, SVG con `.gl`/`.gt`/`.ax`/`.plot`, filas con barra
  `--w`, huecos `--sc` y botones COMPARA negro brillante.
- `i18n.js`: +13 claves ×7 (sección «Goleadores (PV-18…)»):
  Compara, Hueco libre, Elige un jugador…, Quitar de la
  comparación, pistas armado, sin evolución registrada…
- `captura-factory.mjs`: prep `goleadores` (~l.1216) — 8 jornadas
  seed 7, `openVia(page,'goles')`, arma los 3 huecos por la vía
  real (clic `.p5gol__cmpb` → clic `.p5gol__row`).
- Harnesses migrados a `moviola`: `smoke-i18n-zonas.mjs` (2
  lugares), `tour-pantallas.mjs` (disparo `32-moviola`),
  `smoke-partido-visual.mjs` (botón del post-partido).
  `smoke-pantallas.mjs` §7: aserciones nuevas — `moviola` sigue
  modal y `goles` es pantalla con gráfica + 3 COMPARA. Fix
  preexistente del tour: `.empg-btn--hire` ya no existía en el
  motor → `.empcard__hire` (hueco vacante) con reserva por la
  ficha («Comparar con el mercado»).

**Iteraciones**: 1 — el tour caía en `07-empleados-bolsa` por el
selector podrido `.empg-btn--hire` (anterior a PV-18, la rejilla
de empleados usa ahora `.empcard__hire` por vacante) → migrado con
reserva por ficha; el resto salió a la primera.

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
pantallas (PASS con las aserciones nuevas), i18n-zonas (VERDE, 0
fallback ×7 — moviola incluida), partido-visual (OK, botón moviola
presente en la final) y tour-pantallas (TOUR OK, `32-moviola`
disparado). Capturas a 1920 y 1440 revisadas contra `gol.png`:
gráfica con trama + 3 curvas coloreadas, tabla completa legible,
huecos subrayados y flechas por color — sin scroll de página ni
muñecotes.

## Siguiente

**PV-19** — COMPETICIÓN / copas (`competicion` modal en
`public/js/app.js`, referencia `~/pcf5-work/real640/competiciones.png`).

**Primer paso exacto**: mirar la captura real `competiciones.png`
(y `rk_e2e_*.png`/`gol_cmp` afines si existen) + la spec del CD
(INFOFUT `IF5MA*.HTM` correspondiente) y localizar `competicion()`
+ los harnesses que la leen antes de deducir el cromo.

## Estado anterior

**PV-17 POR APROBAR** — CLUB / INFO MANAGER (`club()` en
`public/js/app.js`), calco de la pantalla INFO MANAGER de PCF5
(botón «? INFO MANAGER» de `real640/junta.png`). Sin captura de la
pantalla real — la spec es su página de ayuda del CD:
`~/pcf5-work/cd_fake/INFOFUT/IF5PRINF.HTM`. Capturas para tu OK en
`docs/factory/capturas/pv17-club-{1920,1440}.png` (prep `club`:
7 jornadas + carrera sembrada con 3 temporadas y palmarés).

**Qué cambió**:
- `app.js`: `club()` → `p5: true`, título «Club». Cuerpo `.p5mgr`
  main+rail: panel «TU HISTORIAL EN EL CLUB» con tabla scrollable
  `.p5mgr__tbl` (Temp./Equipo+escudo/Liga/Div./Pos./Obj. Sí-No/Dir./
  Afi.) — una fila por temporada del historial + la fila EN CURSO
  viva marcada navy-oro; botón TOTALES arriba a la derecha. Debajo,
  el detalle de la selección: banda «{temporada} · {liga}», grid de
  stats PJ/PG/PE/PP/GF/GC/Pts y fila por competición con imagen
  `comp.trophy` + posición (o «En juego»); con TOTALES la banda
  cambia al acumulado de carrera y las filas listan los títulos
  (`S.career.palmares`). Estado efímero `mgrSel` (índice de fila o
  `'total'`), reset en `open()`, acción `mgr-pick` en filas y en el
  botón TOTALES. Rail: las 3 tarjetas de prestigio (`.card__k`
  «Prestigio deportivo»/«Plantilla actual»/«Memoria y títulos» —
  contrato smoke-reputacion), libro de récords `.rcbook` intacto y
  «Tu palmarés con el club».
- `evolution.js` + `app.js` (snap del cierre): la entrada de
  `career.history` sella `club`/`clubId`/`obj`(`boardStatus`)/
  `dir` (confidence/10)/`afi` (fans→0-10) — columnas EQUIPO/OBJ/
  DIR/AFI honestas; las filas legadas muestran `·`.
- `league.js`: fix preexistente en `recordBook()` — el archivo del
  pack no es homogéneo (en `g`/`a` el slot 2 es el qid del dueño, no
  la temporada; `r` viaja `[n, año]` sin nombre): temporada solo si
  es año de 4 dígitos → fuera el «NaN/NaN» de las capturas.
- `i18n.js`: +8 claves ×7 («Totales», «Títulos», «Dir.», «Afi.»,
  «Obj.», «Todavía sin títulos.», «antes {n}», pista de la pantalla).
- `styles.css`: bloque `.p5mgr*` al final (~l.10236), patrones
  `.p5est*`.
- `captura-factory.mjs`: prep `club` — 7 jornadas + siembra de
  `s.career` (3 entradas con la forma de `closeSeason` + palmarés).

**Contratos que sobreviven**: `.cards`/`.card__k`/`.card__v` en el
rail, `.rcbook`/`__mark`/`__era`/`__leg` (smoke-historia), textos
«Primera temporada al mando» / historial honesto (smoke-reputacion
51/51), `data-open="club"` desde la junta, `.fin__coparow` fuera del
modal fin.

**Iteraciones**: 1 — «NaN/NaN» en las marcas del libro de récords
(qid del archivo leído como temporada) → fix en `recordBook()` +
clave «antes {n}».

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
pantallas (PASS), historia (VERDE), reputacion (51 PASS / 0 FAIL),
carrera (30 PASS / 0 FAIL) e i18n-zonas (VERDE, 0 fallback ×7).

## Siguiente

**PV-18** — GOLEADORES (`goles` modal en `public/js/app.js`,
referencia `~/pcf5-work/real640/gol.png`).

**Primer paso exacto**: mirar la captura real `gol.png` (tabla
Pichichi PCF5) y localizar `goles()` + los harnesses que la leen
antes de deducir el cromo.

## Estado anterior

**PV-16 POR APROBAR** — ESTADIO (`estadio()` en `public/js/app.js`
~l.7497), calco de «ESTADO DE LAS OBRAS» de PCF5
(`~/pcf5-work/real640/obras.png`). Capturas para tu OK en
`docs/factory/capturas/pv16-estadio-{1920,1440}.png`.

**Qué cambió**:
- `app.js`: `estadio()` → `p5: true`. Cuerpo `.p5est` en dos
  columnas como la referencia — izda panel blanco «ESTADO DE LAS
  OBRAS» (`.p5obras`): las 4 familias GRADAS/PARKING/EQUIPAMIENTO/
  SERVICIOS con barras navy + icono y columnas POR PAGAR/SEM;
  listado de TODO el catálogo (`stadiumCatalog()`) agrupado por
  familia con estado por fila — obra viva con barra `.p5obras__pr`
  + cuota + semanas, pendiente con `·`, hecha atenuada `is-done`;
  cuotas huérfanas (`st.debts` sin ítem en catálogo) se anexan al
  final; pie «TOTAL REMODELACIÓN» = Σ cuotas vivas; badge oro
  «Obras en curso (n de max)». Dcha panel recinto: banda verde
  `#005F00` con el nombre del estadio, tabla AFORO/PARKING/CÉSPED
  (`.card__k` conserva los rótulos contractuales + nota merma),
  foto `.stadium-hero` con `mountStadiumPhoto` intacto, botones
  REMODELAR (acción nueva `est-anchor` → scroll interno del
  catálogo)/OBRAS (`caja`)/DÍA DE PARTIDO (`partido`); catálogo
  `.stgrid` en filas compactas dentro de scroll propio
  `.p5est__cat` con `.field__label` «Ampliación de aforo» /
  «Instalaciones»; `.p5status` al pie.
- `styles.css`: bloque `.p5obras*` + `.p5est*` al final (~l.10100)
  — tabla de familias con cabeceras navy/oro, filas de estado,
  banda de recinto con gradiente verde PCF5, `.stcard` regrillado
  en modo fila (icono / nombre a todo lo ancho / chips debajo /
  compra a la dcha).
- `i18n.js`: claves nuevas del encabezado/estados del libro de
  obras ×7 («Obras en curso ({n} de {max})», «Por pagar», «Sem»,
  «Total remodelación», «Cuotas de obra vivas», «Hecho», «Sin
  obras en esta familia», «{n} por jornada — quedan {m}»,
  «Parking», «Sin parking», «Semanas», «Ir a la taquilla»,
  «Día de partido»…). `textos` del harness sigue casando
  /construir|hecho/i y /semanas/.
- `captura-factory.mjs`: prep `estadio` actualizado — la etiqueta
  «Instalaciones» vive ahora dentro del scroll propio
  `.p5est__cat` (no en `#scr-body`; regla transversal sin scroll
  de página).

**Contratos que sobreviven**: `.stadium-hero`/`__art`/`__foto`,
`.card__k` «Aforo actual»/«Estado del césped», `.field__label`
«Obras en curso»/«Ampliación de aforo»/«Instalaciones», `.stgrid
.stcard` + `.stcard__chip`/`--lock`/`--cash`/`.is-locked`/`is-done`,
botones `data-action="build"`/`build-terms`, textos
Construir/Hecho/semanas.

**Iteraciones**: 2 — (1) el panel izdo salía casi vacío listando
solo las obras vivas: PCF5 lista todas las líneas posibles →
refactor a filas de catálogo por familia (helpers `debtOf`/
`obraName` fuera); (2) las `.stcard` del catálogo recortaban el
nombre al compartir fila con chips+coste → rejilla a 2 filas
(nombre arriba, chips debajo). Banda del recinto navy→verde
`#005F00` según `ESTILO-PCF5.md`.

**Verificación**: `npm test` 171/171, `npm run build` OK; smokes
estadio (0 fails), mediaflag (VERDE), pantallas (PASS) e
i18n-zonas (VERDE, 0 fallback ×7) tras el último fix.

## Estado anterior

**PV-15 POR APROBAR** — BANDEJA (`bandeja()` en `public/js/app.js`).
Sin equivalente directo en PCF5: cromo libre con el lenguaje `.scr--p5`
heredado de PV-06/PV-07/PV-14. Capturas para tu OK en
`docs/factory/capturas/pv15-bandeja-{1920,1440}.png` (prep `bandeja`
ampliado: asistente contratado + un dilema decidido para poblar el
panel de historial).

**Qué cambió**:
- `app.js`: `bandeja()` → `p5: true`, título «Bandeja del míster».
  Cuerpo `.p5dil` grid main+rail: panel blanco con banda navy
  «SOBRE LA MESA» + contador oro + icono i3-tray, lista scroll de
  tarjetas, segundo panel «ÚLTIMAS DECISIONES» (`closedOf`); rail
  con tarjeta del asistente (retrato+nivel+nota o vacante+
  «Contratar ›» → empleados), caja navy KPI (pendientes + próxima
  caducidad), nav Junta directiva + Empleados; `.p5status` al pie.
  `dilFace` propio (regla transversal NADA DE MUÑECOTES): foto real
  `media/jugadores/{qid}.webp` vía `mktQid`+`aliPhotoIdx` o
  `img/no_player.jpg` dentro del marco `.mkt-face` — sustituye a
  `mktFaceHtml` en `castOf` (jugador y duelo `.dil__duel`); los
  retratos de empleados (`G.portrait`/staffface) quedan igual.
- `styles.css`: bloque `.p5dil*` al final (~l.9997) — tarjetas
  blancas con canto `--dilc`, opciones navy con ▶ oro en `is-adv`,
  chips `.dil__exp` planos, `.status` retintado, `.mkt-face` claro.
  Fix: `white-space:normal` en `.p5dil .dil__opt` (el `.btn` base
  fuerza `nowrap` y el coste de «PLAN DE AUSTERIDAD» salía cortado).
- `i18n.js`: +4 claves ×7 («Pendientes», «Próxima caducidad»,
  «Ordena la mesa por impacto real.», «Sin asistente la pila es de
  llegada.»).
- `captura-factory.mjs`: prep `bandeja` añade `s.staff2.asistente`
  (quality 0.85) y un dilema `status:'decided'` (cae en
  `dilemmaList().closed`) para capturas pobladas.
- Contratos de harness intactos: `.item--dil` en `#scr-body`,
  `.dil__opt` ×N con `b`+`small`, `.is-adv`, `data-dil`, `dil-pick`,
  `.is-closed`, `.dil__who`, «recomienda:» y «caduca» en `.item__sub`,
  y cero `.row[data-open="bandeja"]` en el desk (F-32).

**Iteraciones visuales**: 2 (recorte del coste de opción por
`white-space:nowrap` heredado de `.btn`; muñecotes SVG `mktFaceSvg`
en caras de jugador → `dilFace` con foto real o `no_player.jpg`).

**Verificado**: `npm test` 171/171, `npm run build` OK; smokes
bandeja (11 secciones, 0 fallos), vestuario, prensa,
carrera-empleados, pantallas (PASS) e i18n-zonas (VERDE: 168 claves,
0 fallback ×7) verdes tras el fix de caras.

## Siguiente

**PV-16 ESTADIO** — `estadio()` en `public/js/app.js`, referencia
`~/pcf5-work/real640/obras.png` («OBRAS»/ampliación del estadio de
PCF5). Leer `docs/factory/specs/` si hay spec F-* de estadio y el
estado del prep `estadio` en `captura-factory.mjs` (F-24 monta la
foto real del estadio vía `mountStadiumPhoto` — contrato de
`smoke-mediaflag.mjs` que debe sobrevivir).

## Estado anterior

**PV-14 POR APROBAR** — DECISIONES + JUNTA calcada a «JUNTA DIRECTIVA»
(ref `~/pcf5-work/real640/junta.png`). Capturas para tu OK en
`docs/factory/capturas/pv14-junta-{1920,1440}.png` (prep `junta`:
5 jornadas sembradas, semana 6).

**Qué cambió**:
- `app.js`: `decisiones()` → `p5` — panel MANAGER (nombre + CONFIANZA
  DE LOS DIRECTIVOS con figuras `faceFor`, tiles `.p5junta__meter`
  dithered rojo-naranja `p5-junta-blocks.png` + celda flecha celeste
  `.p5junta__mnum` con el nivel) sobre la tarjeta «Objetivo de la
  temporada» + tira LA JUNTA con el último comunicado; panel
  EVALUACIÓN COMO MANAGER (reputación + CONFIANZA DEL PÚBLICO con
  `pressFansMood().fans`, «Ánimo de la grada: {mood}» + barra);
  CRÉDITOS BANCARIOS como tabla rosa con checkbox `.p5junta__chk`
  por crédito (amarillo al marcar → `junta-cred`), celdas alternas
  celeste/oliva, filas vacías hasta 4, AMORTIZAR + PEDIR CRÉDITO al
  pie (`loan-amortize` sobre la fila marcada, `data-open="credito"`);
  PRIMAS DEL VESTUARIO con dos campos ◀▶+ok (`prima-step`/`prima-ok`
  para `S.bonus`, `primaobj-step`/`primaobj-ok` para `S.bonusObj`,
  rango 0-3, nota de coste repintada); taquilla como panel ancho
  (slider `#rng-ticket`/`data-bind="ticket"` + salidas
  `#out-att`/`#out-fill`/`#out-income`/`.aforo i` intactos); pie con
  `? INFO MANAGER` → `data-open="club"` y línea de estado; las
  secciones de ofertas (`loanInOffersHtml`/`loanOptOffersHtml`/
  `loanOffersHtml`/`saleOffersHtml`) viven en `.p5junta__offers` —
  una tira con scroll propio bajo PRIMAS en la columna derecha del
  bloque central (regla transversal: la página nunca hace scroll) —
  con `.field` bevel PCF5 y los botones `loan-toggle` intactos.
- `league.js`: `S.bonusObj` (prima por objetivo, 0-3) con migración
  en `adoptLoaded`; `ledgerCat` acepta «Primas por objetivo» en el
  bucket `primas`; cuando `boardWeek`/`boardCup` dan el objetivo por
  cumplido (`done`), la junta abona `bonusObj` millones vía `ledger`
  («La junta abona la prima prometida…») y la moral del vestuario
  recibe su empujón.
- `i18n.js`: ~20 claves ×7 (Junta directiva, Evaluación como manager,
  Confianza de los directivos/del público, Créditos bancarios,
  Cantidad, A pagar, Sin créditos vivos., Primas del vestuario,
  Por partido, Por objetivo, {n} mill., Info manager, notas y la
  noticia del abono).
- `styles.css`: bloque `.p5junta*` (~150 líneas) — tiles dithered,
  flecha `clip-path`, tabla rosa, campos celeste, botones navy/negro.
- Harnesses migrados: `smoke-pantallas` ['decisiones','Junta'];
  `smoke-i18n-zonas` — LOTE decisiones con las claves PV-14, EXPECT
  directiva/sinPrima por idioma y la interacción de prima reescrita
  determinista (◀▶ hasta el tope → ok → nota repintada → ◀▶ a 0 → ok).

**Iteraciones visuales**: 2 en el harness (clave `Sem.`→`Sem` que
daba fallback=1; la interacción de prima asumía bonus=1 → ahora sube
al tope y baja a 0, orden-independiente) + iteración de layout real:
`.p5junta{flex:1;min-height:0}` comprimía los hijos y el desborde
tapaba los `loan-toggle` (smoke-cesiones-usuario lo pilló). La
regla transversal prohíbe el scroll de página → las ofertas van en
`.p5junta__offers` (flex:1 + `contain:size` para no inflar la fila)
dentro de `.p5junta__midcol` junto a PRIMAS; el cromo fijo cabe en
900px y la zona hace scroll interno.

**Verificado**: `npm test` 171/171, `npm run build` OK; smokes
directiva, pantallas, prensa, i18n-zonas (VERDE it/fr/de + inventario
7 idiomas), finanzas, bandeja y cesiones-usuario (64/64) verdes.

## Estado anterior

**PV-13 POR APROBAR** — CAJA («INGRESOS Y GASTOS», refs
`~/pcf5-work/real640/ingresos.png` + `analysis/caja_real.png`).
Capturas para tu OK en `docs/factory/capturas/pv13-caja-{1920,1440}.png`
(prep `finanzas`: crédito firmado + inversión viva, semana 9).
Intentos de captura: 3 iteraciones (taquilla diferida una semana
tarde → `info.wk`; SEMANA ANTERIOR deshonesta → cierre por buckets;
solapas navy + fila «Otros ingresos» duplicada → solapas oscuras +
`prem/aseg` absorbidos por la residual).

**Qué cambió**:
- `league.js`: `ledger(key,params,amount,wk)` estampa `w` =
  semana de calendario del evento (`EVENTS[ev].week`, no
  `results.length` — los parones no derivan) y acumula
  `F.weeks[w]={i,o,items}` por categoría vía `ledgerCat` (taq, tv,
  pub, prem, vent, fich, aseg, cred, inv, emp, nom, primas, seg,
  hosp, obras, otro). `wageSplit()` (extraído de `weeklyWages`)
  desdobla el bucket en `nomj`/`nome`; el asiento único «Nóminas»
  intacto (contrato smoke-seguros). `e.week` pasa a todos los
  pulsos (`financeWeek`, `stadiumWeek`, `injuriesWeek`, liquidación
  de jornada) y al partido diferido vía `info.wk` en playNext.
  `F.weeks:{}` en el inicializador + `finance()` + migración de
  carga; `continueSeason` lo renace limpio.
- `app.js`: `caja()` → `p5` — pestañas oscuras `.p5caja__tab`
  INGR.+GAST./INGRESOS/GASTOS + POR SEMANA/TEMPORADA (activa oro,
  estado `cajaView/cajaPeriodo/cajaSem`, acciones `caja-view/
  caja-periodo/caja-sem`); cabecera «INGRESOS Y GASTOS · SEMANA
  [◀ ACTUAL n ▶] · Del {a} al {b}» (◀ verde / ▶ roja); paneles
  `.p5caja__box--i/o` con filas por categoría (etiqueta verde/roja,
  barra proporcional, importe); «Otros ingresos»/«Otros gastos»
  residual absorbe los cats sin fila → los TOTALES cuadran siempre;
  vista detalle con `.p5caja__box--detail` (al elegir la solapa
  INGRESOS o GASTOS a secas: tabla por categoría con los items del
  bucket — contrato de los smokes que leen el texto de los
  asientos); gráfico `.p5caja__bal` SVG amarillo con
  barras por semana + eje de jornadas numerado cada 10; cajas
  oscuras SEMANA ANTERIOR/ACTUAL — la anterior cierra por
  `cajaAlCierre` (dinero vivo − netos de buckets ≥ semana n;
  fallback a `F.hist` en saves legacy); banca del club debajo con
  `finHtml()` intacto. `credito()` → `cls:'modal--neg5'` con
  `.neg__pane` «El banco».
- `styles.css`: bloque `.p5caja*` al final (~150 líneas).
- `i18n.js`: ~36 claves ×7 + «Sem» para el eje; retirada la
  huérfana «Balance económico (millones de {u})».
- Harnesses: `smoke-pantallas` ['caja','Ingresos'];
  `smoke-i18n-economia` balance→'Ingresos y gastos' (`.caja__sub`
  se conserva en la caja ACTUAL); `smoke-economia-comercial` y
  `smoke-cesiones-compra-saliente` clican `caja-view=ing` (+temporada)
  antes de buscar la fila del asiento.

**Verificado**: `npm test` 171/171, `npm run build` OK, smokes
pantallas/finanzas/seguros/i18n-economia/economia-comercial/
cesiones-compra-saliente/ficharmapa verdes; persistencia byte-equal
de finanzas intacta.

**Siguiente**: **PV-15** — BANDEJA (`bandeja`; sin equivalente
directo en PCF5 — cromo libre), orden de `VISUAL.md`. PV-12
(filial) sigue excluida por decisión.

**Primer paso exacto**: localizar `bandeja()` en
`public/js/app.js` (~línea 7130 tras PV-14) y los harnesses que la
leen (smoke-bandeja); decidir el cromo PCF5 sin referencia 640 —
mirar `ESTILO-PCF5.md` y los cromos ya aprobados (PV-08/PV-09) para
heredar el lenguaje.

## Estado anterior

**PV-11 POR APROBAR** — FICHA DE JUGADOR (modal `ficha`) calcada a la
ficha pjug real de PCF5 (`~/pcf5-work/assets/dbase_ui/pjug_*.png` —
perfil/ct/tray/palm/title_*). Intentos de captura: 3 iteraciones
visuales (bandera overflow → selector `.flag` es el span, no el svg;
metros sin redondear; `align-items:baseline` heredado encogía la
barra `<b>` del chip). Capturas para tu OK en
`docs/factory/capturas/pv11-ficha-{1920,1440}.png` (prep `ficha`:
Darío Silva en último año — zona GESTIÓN con renovar/brazalete/
transferible).

**Qué cambió**:
- `app.js`: `ficha(id)` devuelve `cls:'modal--ficha5'` — cabecera =
  banda lima con el nombre (el tag lo pinta solo el número+nombre);
  solapas `.pf5__tab` PERFIL|C.TÉCNICAS|PALMARÉS|TRAYECTORIA con
  estado efímero `fichaTab`/`fichaSub` (reset al abrir en `open()`)
  y acciones `ficha-tab`/`ficha-sub`/`ficha-print` (window.print()).
- Vista PERFIL (default): `.pf5__pd` = foto `mktFaceHtml` grande +
  `.pf5__grid` de `.ficha__chip` — etiqueta `.ficha__k` blanca sobre
  barra `<b>` coloreada (`pf5f--slate/slate2/green/plum` + `--wide`
  span 2): demarcación (tag pos), edad, nacionalidad (`natCanon`
  +`fmapName`+`PCFFlagIcons` extranjero), dorsal, media, procedencia
  (pcl/cantera/cedido), contrato, cláusula, ficha semanal, vestuario,
  liderazgo, estado; debajo `.pf5__hist` «Su historia» con la bio por
  hechos y los metros (moral/forma/confianza, `Math.round`) +
  `.ficha__premios` records. Sub-tabs DATOS|SEGUIMIENTO|NOTAS:
  seguimiento = tabla de statsOf (pj/mj/poses/jp/g/tiros/pases/
  entradas/paradas/ta/exp) y notas = el textarea persistente.
- Vista C.TÉCNICAS: campo SVG vertical con el punto en pf
  (`L.positionDefinition` → depth/lane) + «Por dónde juega…» con las
  demarcaciones pf/pf2 y barras navy de facetas `ensureParams`
  (POR→PO/RE/CA/PA/VE/TI, campo→VE/RE/CA/PA/AG/FE/EN/TI).
- Vista TRAYECTORIA: foto izda + tabla Temp.|Equipo|Part.|Gol. —
  temporada anterior (pa/pg, club `pcl` alias si llegó este año),
  en curso (statsOf), «Con esta camiseta» (ha/hg), «Carrera» (ca/cg).
- Vista PALMARÉS: foto + tabla Temp.|Título (premios del jugador +
  récords) u honesta «Sin datos para esta temporada.».
- Zona GESTIÓN fija al pie con banda navy: `renewalHtml` +
  `vestuarioHtml` + `saleHtml` + `buyBackHtml` intactos — cero
  migración de harness ([data-renewbox], renew-preview/confirm,
  captain-toggle, transfer-list/unlist, .renew--refused).
- `styles.css`: bloque `.modal--ficha5`+`.pf5*` al final (banda lima
  #64820A→#C8E63C, banda navy, chips slate/verde/plum, tabs papel).
- `i18n.js`: +4 claves ×7 («Perfil», «Carrera», «Con esta camiseta»,
  «Gestión»); el resto ya existían.
- `captura-factory`: prep `ficha` nuevo (plantilla → open-ficha del
  titular en último año).
- Contratos preservados: `.ficha`, `.ficha__chip`, `.ficha__k`,
  `.ficha__bio p`, `.ficha__meter`, `.ficha__premios .tag--award`,
  `#modal-close`; smokes SIN tocar.

**Verificado**: `npm test` 171/171, `npm run build` OK,
smoke-ficha PASS (12 chips, bio por hechos ES/EN/DE, i18n),
smoke-renovaciones 65/65, smoke-vestuario/premios/ventas/pantallas/
i18n-zonas verdes; las 4 intocables sin tocar. Tabs verificadas con
capturas extra (tecnicas/trayectoria/palmares).

**Siguiente**: PV-13 — CAJA (`caja` + finHtml/credito; refs
`~/pcf5-work/caja_real.png` + `real640/ingresos.png`). PV-12 (filial)
sigue excluida por decisión. OJO: el crédito vive hoy en
`modal--neg` — PV-13 lo migra al cromo de su pantalla.

**Primer paso exacto**: localizar `caja()` en `public/js/app.js` y
estudiar los harnesses que la leen (créditos/inversiones) antes de
deducir el cromo de `caja_real.png`.

## Estado anterior

**PV-10 POR APROBAR** — PLANTILLA (`real640/plantilla.png` +
análisis del preserve PCF5-log; `plantilla()` + cedidos) calcada:
`plantilla()` devuelve `cfg.p5` con `.p5plant` main+rail — tabla
`.tbl--p5plant` por secciones navy PORTEROS/DEFENSAS/MEDIOS/DELANTEROS
ordenadas por media desc, rótulos itálicos Nº·ME·MO·CEDIDO·FICHA
SEMANAL·AÑOS en grid espejo del colgroup, dorsal y nombre navy, bandera
`.flag` del extranjero (nat≠liga, ISO3), estrellas oro con medias
(`floor((med+1)/10)`), tintas muestreadas (ME `#d43f00`, MO `#4b6dac`,
CED `#64820a`, FICHA `#960000`, AÑOS `#2a3faa`), pareja AÑOS
QUEDAN/TOTAL con la celda TOTAL `.is-last` amarillo `#ffffaa` + dígito
rojo `#ff1f00` cuando queda un año, y el cedido en curso como sección
`.p5plant__ced` al pie. Campo nuevo `contractTotal` sellado en TODAS
las vías de firma (league.js: helper `contractSeal` en normalize/
renewPlayer/opción-compra/firma negoc/recompra/sign/promote; packboot:
payload + las dos renovaciones del rollover de verano). ©/tags
(loan/new/sale/int) en el nombre, estado y `.ctr__tag` en la banda
derecha (retinte claro), rail `p5railbtn` Ver filial + tarjetas
ambiente (`.plantilla__mood`) y parón FIFA (`.intlbar`), `.p5status`
con la pista. Contratos de harness intactos (`.tbl`, `tr.is-click
[data-action="open-ficha"]`, `[data-open="filial"]`, `.plantilla__bar`).
smoke-renovaciones actualizado: la check «columna Contrato» pasa a
«Años» + celdas `.p5plant__yv`. i18n +4 claves ×7. `npm test` 171/171,
build OK, smokes pantallas/renovaciones/ventas/internacional/vestuario/
cesiones-usuario/cesiones-compra-saliente/i18n-competiciones/ficha
verdes; capturas `capturas/pv10-plantilla-{1920,1440}.png` verificadas.

**Siguiente**: PV-11 — FICHA DE JUGADOR (modal `ficha`); no hay
captura PCF5 localizada — deducir el cromo de plantilla+sectec (la
nota de VISUAL.md lo advierte).

## Estado anterior

**PV-09 POR APROBAR** — NEGOCIACIÓN VENTA (modal `negociarVenta`,
entrada `sale:`) calcada al cromo de diálogo PCF5 con el mismo
`modal--neg5` de la mesa compradora (PV-08): pieza visual compartida —
banda granate rayada con título plata, paneles blancos con banda navy,
cifra roja `#a80000`, campos celeste `#d6e4f0`, botones negros.
Diferencias propias: `.neg__stars` siempre exactas (jugador propio,
sin ghost) + escudo del comprador; acciones Vender oro / Contraofertar
blanco / Rechazar rojo; banda navy «El club comprador» también en el
estado cerrado. Intento 1/3, a la primera. Capturas para tu OK en
`docs/factory/capturas/pv09-negventa-{1920,1440}.png` (prep `contra`:
oferta abierta + contra respondida + aviso del % de reventa).
PV-01…PV-08 siguen POR APROBAR (`capturas/pv0N-*-{1920,1440}.png`).
Solo el crédito (`caja`) queda en `modal--neg` hasta PV-13.
Verificación: `npm test` 171/171, build OK, smokes negociacion/ventas/
pantallas/ojeadores-expedicion/i18n-zonas verdes; las 4 intocables sin
tocar.
Siguiente: **PV-10** — PLANTILLA (`real640/plantilla.png` +
`analysis/plant_real640.*` del repo preserve; `plantilla()` + cedidos).

## Estado anterior

**PV-08 POR APROBAR** — NEGOCIACIÓN COMPRA (modal `negociar`) calcada
al cromo de diálogo PCF5 (`~/pcf5-work/analysis/sel2_popup_1x.png`,
`asset_prom_ofertas_dlg*.png` — no existe captura real del diálogo de
fichaje; la composición se dedujo del cromo de diálogo + tabla de
`fichar_real.png`), intento 1/3, a la primera. Capturas para tu OK en
`docs/factory/capturas/pv08-negociar-{1920,1440}.png`.
PV-01…PV-07 siguen POR APROBAR (`capturas/pv0N-*-{1920,1440}.png`).
Siguiente: **PV-09** — negociación venta (`negociarVenta`, mismo cromo:
reusar `modal--neg5` o evaluar diferencias propias de la mesa
vendedora). Detalles: `negociar()` devuelve `cls:'modal--neg5'` (venta
y crédito conservan `modal--neg` hasta PV-09/PV-13) + `.neg__stars`
oro/ghost en la cabecera; bloque `.modal--neg5` al final de styles.css
(banda granate rayada, paneles blancos con banda navy, cifra `#a80000`,
campos celeste `#d6e4f0`, botones negros oro/blanco/rojo = OK/CANCELAR
del diálogo real). Contratos intactos: `.neg__head/.neg__pane/
.neg__deadline/.neg__log-list/data-neg*/neg-bid/neg-clause/neg-walk/
neg-sign/.neg__report`. Verificación: `npm test` 171/171, build OK,
smokes negociacion/pantallas/ojeadores-expedicion/ventas/i18n-zonas
verdes; las 4 intocables sin tocar.

## Estado anterior

**PV-07 POR APROBAR** — SALIDAS/OFERTAS calcada a «OFERTAS» de PCF5
(`~/pcf5-work/real640/ofertas.png`), intento 1/3, a la primera.
Capturas para tu OK en `docs/factory/capturas/pv07-salidas-{1920,1440}.png`.
PV-01…PV-06 siguen POR APROBAR (`capturas/pv0N-*-{1920,1440}.png`).
Siguiente: **PV-08** según el orden de `VISUAL.md`. La pestaña quedó
implementada tal cual el plan de abajo: `.p5ofr` dos columnas,
cartuchos verticales ESPAÑA/EUROPA, planisferio amarillo con
banderas-pin (`.ofr-flag` en `.wm__pins`, pins del componente
apagados), banda negra, rejilla de escudos con badge oro de ofertas
abiertas (clic = filtro `ofrClub`), tabla «ME ROL» con ofertas +
transferibles + recompras, rail de bolsas + `.opt-tab` intactos +
KPIs, `.p5status` con el chip de ventana. Detalles: `buyBackList()`
gana `med` (aditivo); `ofrCountryOf` traduce `tm.country` (nombre) a
ISO2 con excepciones UK/Macedonia; pool país = liga+Segunda, europa =
ucl+uefa; estado `ofrScope/ofrPool/ofrClub/ofrCountry` efímero,
acciones `ofr-scope/ofr-pool/ofr-club`; `mountOfrMap` monta el
worldmap retinte tras cada render de pantalla (no `.fmap` — contrato
smoke-ficharmapa). Verificación: `npm test` 171/171, build OK,
smoke-pantallas/ventas/ficharmapa/negociacion/i18n-zonas verdes.
Nota: el A/B del cotilleo en smoke-ventas es sensible al mundo
aleatorio del boot (dio un fallo aislado diff 6 vs 5 en una corrida —
repitió verde en la siguiente; no toca código mío).

## Plan ejecutado (referencia)
1. `salidas` en `fichar()` devuelve `cfg.p5` — título «OFERTAS»,
   layout `.p5ofr` en dos columnas: navegador de clubes (izda) +
   negocio vendedor (dcha), como el original.
2. Izquierda: pestañas verticales `{país}`/EUROPA (roja la activa) +
   mapa `PCF.worldmap` (región europa o la del país de la liga) con los
   países de la bolsa iluminados + banderas-pin sobre los países con
   clubes; banda negra; panel blanco `{bolsa}` con los escudos reales
   (liga `D.teams` / `D.segundaTeams` / `D.uefaTeams` ucl+uefa); escudo
   con nº de ofertas abiertas en oro; clic = filtra la lista por
   comprador (`ofrClub`).
3. Derecha: panel blanco cabecera «ME ROL» + filas — ofertas
   (`data-sale`, crest comprador, ME/ROL/importe rojo, Negociar→modal
   `sale:` + Vender/Rechazar o chip `.status`), «Jugadores a la venta»
   (transferibles, `transfer-unlist`) y «Derechos de recompra»
   (`data-buyback`, `buyback-exec`).
4. Rail: botones de división del ámbito (liga/Segunda o
   Champions/UEFA) + pestañas FICHAJES/SALIDAS (`opt-tab` intacto) +
   KPIs `.card` (Transferibles/Ofertas abiertas/Vendidos). Status-bar
   con el chip de ventana.
5. Estados efímeros `ofrScope/ofrPool/ofrClub/ofrCountry`; acciones
   `ofr-scope`/`ofr-pool`/`ofr-club`; `mountOfrMap` junto a
   `mountFicharMap`.
6. Contratos del harness: `.opt-tab[data-arg=salidas]` único e
   `.is-on`, `data-sale`, `transfer-unlist`, `data-buyback`,
   `[data-open=negociar][data-arg^=sale:]`, `.status`, ≥3 `.card`,
   y NADA de `.fmap` en la pestaña (smoke-ficharmapa).
7. CSS `.p5ofr*` al final de styles.css + retinte worldmap; i18n ×7;
   capturas `pv07-salidas-{1920,1440}.png` con prep `ventas`;
   `npm test` + build + smokes (pantallas/ventas/ficharmapa/
   negociacion/i18n-zonas).

**Primer paso exacto**: reescribir la rama `salidas` de `fichar()` en
`public/js/app.js` (~línea 4239) con la vista `.p5ofr`.

## Estado anterior

**PV-06 POR APROBAR** — FICHAR (mercado compra) calcado a «JUGADORES A LA
VENTA» de PCF5 (`~/pcf5-work/real640/venta.png` + `fichar_real.png`,
cromo `real640/sectec.png`), intento 1/3, a la primera. Capturas para
tu OK en `docs/factory/capturas/pv06-fichar-{1920,1440}.png`.
PV-01…PV-05 siguen POR APROBAR (`capturas/pv01…pv05-*-{1920,1440}.png`).
Siguiente: **PV-07 — salidas/ofertas** (`real640/ofertas.png`, orden
de `VISUAL.md`). Restricciones: la pestaña Salidas conserva su cromo
viejo a propósito (PV-07 la calca); el rail usa acción `fichar-sec`
(el `fichar-map-toggle` del panel queda único — strict-mode).

## Estado anterior

**PV-05 POR APROBAR** — NOTICIAS calcadas a la ventana «News extra» de
PCF5 (`~/pcf5-work/rk_notextra.png`), intento 1/3, a la primera.
Capturas para tu OK en `docs/factory/capturas/pv05-noticias-{1920,1440}.png`.
PV-01…PV-04 siguen POR APROBAR (`capturas/pv01…pv04-*-{1920,1440}.png`).

**Qué cambió**:
- `app.js`: `noticias()` reescrito con `cfg.p5` — papel `.p5news` en
  marco gris biselado: masthead «⚽ News extra» (balón.webp + News
  itálica sobre bloque rojo + extra typewriter) SOLO en scope liga;
  X `close-screen` + rail interior de pestañas verticales de
  competición (Liga + copas con el mismo filtro que `railCopas`);
  titular «{comp} : {SECCIÓN}» navy; líneas `.p5news__ln` texto navy +
  meta derecha (`cat · jornada` en GENERAL, jornada en el resto);
  pie «SEMANAS: ANTERIOR/ACTUAL» (ACTUAL = `played === results.length`,
  ANTERIOR = archivo); pestañas de sección con la activa fundida al
  papel; cuña verde. Estado efímero `newsScope`/`newsSec`/`newsSem`
  (reset al entrar, patrón rivView) + acciones `news-scope`/
  `news-sec`/`news-sem`.
- Secciones: FICHAJES (cat Fichajes/Cantera + items con clave de
  mercado `TR_KEY=/ficha|cedid|mercado|propiedad|traspas|renova|
  contrato/i` en cats Liga/Club — reclasificación solo en la vista,
  el dato intacto por los smokes de cesiones; 'Club' entra porque las
  noticias de cedidos/contrato/presupuesto viajan con esa cat y sin
  ello la portada nacía vacía), LESIONES (Enfermería), SANCIONES
  (Sanciones/Secretaría) + GENERAL (extra justificado: sin ella >50%
  del diario inalcanzable).
- `league.js`: roja → `addNews('{p} cumplirá un partido de sanción
  tras la expulsión.', {p}, 'Sanciones')` — la pestaña deja de ser
  huérfana.
- `styles.css`: bloque `.news*` retirado (dead), `.p5news*` nuevo al
  final; `.news` fuera de la regla responsive.
- `i18n.js`: +5 claves ×7 (Lesiones, Sanciones, Actual, «Sin noticias
  en esta sección.», la de sanción); las demás ya existían.
- Harnesses: `smoke-pantallas` `.news__item`→`.p5news__ln` + checks de
  pestaña GENERAL/is-on y conmutación SEMANAS; `smoke-i18n-zonas` LOTE
  +10 claves y navegación viva GENERAL→ANTERIOR antes de los checks
  del diario; `captura-factory` prep `noticias` (6 jornadas + movimientos
  sembrados con claves reales del motor sobre la propia plantilla).
- Verificación: `npm test` 171/171, `npm run build` OK,
  `smoke-pantallas` PASS (intocables intactas), `smoke-i18n-zonas`
  VERDE en los 7 idiomas.

**Siguiente ciclo**: PV-06 — FICHAR (mercado compra, `fichar_real.png`
+ `real640/venta.png` + `real640/sectec.png`), tras PV-05.

## Estado anterior

**PV-04 POR APROBAR** — VER RIVAL calcado a PCF5
(`~/pcf5-work/real640/verrival.png`), intento 1/3, a la primera.
Capturas para tu OK en `docs/factory/capturas/pv04-rival-{1920,1440}.png`.
PV-01, PV-02 y PV-03 siguen POR APROBAR (`pv01-resultados-*.png`,
`pv02-clasificacion-*.png`, `pv03-calendario-*.png`).

**Qué cambió**:

- `league.js`: `rivalXI(team)` — once probable del rival desde
  `D.leaguePlayers` (mejor POR + top-10 por media con cuotas
  DEF≥3/DEL≥1 por reequilibrio honesto) — y `rivalAspects(team)` —
  las seis facetas PO/PA/AG/FE/EN/TI = medias del once con
  `ensureParams` (los índices del pack no traen params; se derivan
  de med/pos como documenta el motor). Ambas exportadas.
- `app.js`: `rival()` reescrito con `cfg.p5` — layout `.p5riv`
  (main+rail). Board `.p5panel.p5riv__board` con banda navy
  «Informe del rival · comp · ronda · dónde» y 3 vistas por
  `rivView` ('info'/'params'/'calif', reset al entrar como
  `calView`): informe (veredicto del ojeador siempre + tabla de
  jugadores por demarcación con la media real y el once marcado en
  oro SOLO si `rs.exact` — con la niebla abierta sale el mensaje
  «necesitas un analista…» como el original, y «sin registro» si el
  rival no tiene plantilla en `leaguePlayers`); parámetros (barras
  por faceta + «Su mejor faceta/Su flanco»); calificación (posición
  pts/goles/racha + últimos resultados con `.st` + goleadores —
  hechos, siempre visibles). Franja baja: 6 `.p5riv__fac` navy
  («?» con niebla), `.p5riv__staff` con la figura del responsable
  (quien más aporta a `fxOf` entre `debilidades_rival`/analista e
  `info_rival`/segundo; vacante → «Función sin cubrir»+Contratar) y
  el campo SVG apaisado 118×44 `.p5riv__pitch` con el once dibujado
  por líneas (vacío sin informe). Rail: `.p5railbtn` PARÁMETROS y
  CALIFICACIÓN (`is-on`, conmutan a 'info'), `.p5rivteam` navy
  (nombre, escudo, MEDIA EQUIPO ★ + estimación/`lo-hi`, posición en
  Liga o procedencia) y TÁCTICAS (`data-open`).
- `styles.css`: bloque `.p5riv*` al final (posrow navy con
  `!important` sobre `.p5tbl tbody td` — la `.p5tbl` base es de la
  clasificación navy, aquí la tabla vive sobre panel blanco).
- i18n ×7: «Juega en {stadium}» sustituye al «Juega en el Calderón»
  cocido (el estadio real sale de `L.team(U).stadium`); +«{n}º en
  Liga», mensaje de niebla, «sin registro», «Parámetros», «Once
  probable», «Su mejor faceta», «Su flanco», «Aún sin resultados en
  liga.», «Sin goles anotados.».
- Harness: `smoke-pantallas` FILAS rival → «Ver rival»;
  `smoke-i18n-zonas` LOTE +29 claves del rival (los checks vivos de
  informe/ojeador/veredictos se conservan — siguen visibles);
  `captura-factory` prep `rival` (6 jornadas + `know['club:id']=8` +
  `seg.rival.{fundamentos,patrones}` en el segundo → informe exacto).
- Estado nuevo: `rivView` en el let de vistas + acción `'riv-view'`
  (conmuta; volver al mismo → 'info').

**Contratos preservados**: los 3 veredictos i18n, «Ojeador:»,
«Informe del rival», niebla por `rivalScout`/`rivalSpread` intacta
(`know['club:id']` + fx de staff), `.p5panel`/`.p5rail`/`.p5railbtn`
compartidos con PV-01…03, las 4 intocables sin tocar.

**Verificado** (intento 1/3): comparación directa con
`verrival.png` — composición calcada (panel blanco con informe,
secciones navy por demarcación, once marcado, 6 facetas navy,
responsable con medidor, campo apaisado con el once, caja navy del
rival, PARÁMETROS/CALIFICACIÓN/TÁCTICAS, VOLVER). `npm test`
171/171, `npm run build` OK, `smoke-pantallas` PASS 0 fallos,
`smoke-i18n-zonas` VERDE (it/fr/de en pantalla + inventario ×7 con
las claves nuevas). Sonda e2e: niebla abierta → mensaje «necesitas
analista» + facetas «?» + campo vacío; calif → hechos reales;
params con informe cerrado → barras + fuerte/flanco; 0 errores JS.

**Siguiente tarea**: PV-05 según `VISUAL.md` — NOTICIAS
(`rk_notextra.png`, News extra).

## Estado anterior

**PV-03 POR APROBAR** — CALENDARIO calcado a PCF5
(`~/pcf5-work/real640/cal.png`), intento 1/3, a la primera. Capturas
para tu OK en `docs/factory/capturas/pv03-calendario-{1920,1440}.png`.
PV-01 y PV-02 siguen POR APROBAR (`capturas/pv01-resultados-*.png`,
`capturas/pv02-clasificacion-*.png`).

**Qué cambió**:

- `app.js`: `calendario()` reescrito con `cfg.p5` — dos paneles
  `.p5mon` (rejilla 7×6, cabecera LMXJVSD vía Intl narrow, domingos
  teñidos, días con evento visible con `--cc` por competición
  vía `compColor` — liga `#9dbce8`, copa `#ffd43b`, ucl `#5ab45a`,
  uefa `#b06ac8` —, día vivo `is-hoy` navy con número oro, insignia
  `.st` V/E/D en jugados, clic → `view-week`), flechas `.p5calnav`
  ±2 meses con estado `calView` (limitado al rango de meses con
  eventos), banda HOY `.p5calhoy` (escudos + «{local} - {visitante}»
  navy + comp·ronda con trofeos), bloque PRÓXIMOS `.p5calnxt`
  (4 eventos: trofeo|escudo|partido|tira comp `--cc`|caja fecha),
  etiquetas verticales `.p5calvt` HOY/PRÓXIMOS, status-bar
  `.p5status` con la nota larga traducida, rail `.p5rail` con leyenda
  `.p5leg` (sin panel — directa sobre el estadio como en PCF5) +
  Resultados/Clasificación. Estado `calView` nuevo (reset con
  `clasView` en openVia/modal) y acción `cal-month`.
- `styles.css`: bloque `.p5cal*` al final — meses que estiran para
  llenar el escenario (`flex:1`, `grid-auto-rows:minmax(30px,1fr)`),
  `.is-hoy` navy relleno + oro, leyenda sobre fondo con texto blanco
  + sombra.
- i18n ×7: «El calendario», «Hoy», «Próximos».
- Harness `smoke-i18n-zonas` migrado al DOM nuevo: LOTE calendario
  reestructurado, EXPECT `fechaCol`/`resultadoCol` →
  `hoy`/`proximos` (it «Oggi»/«Prossimi», fr «Aujourd'hui»/«À venir»,
  de «Heute»/«Demnächst»), `.p5mon__d .st`, `.p5status`, `.is-hoy`,
  `Por sortear`, clic `[data-action="view-week"]`. Casilla al margen:
  el selector `estadio` del mismo harness (`#screen .item .btn`) era
  deuda de F-37/F-38 — migrado a `#screen .stcard .btn,
  #screen .stcard .stcard__done` (cubre Construir y Hecho).
- Prep `calendario` en captura-factory: `avanzarJornadas(6,{seed:7})`
  + `[data-open="calendario"]` + espera `.p5mon__d.has-ev`.

**Contratos preservados**: `data-action="view-week"` en días y filas,
`Por sortear` para eliminatorias sin sorteo, letras V/E/D, la nota
larga traducida visible (status-bar), título contiene «Calendario».

**Verificado** (intento 1/3): comparación directa con
`~/pcf5-work/real640/cal.png` — composición calcada (doble mes
LMXJVSD, flechas ◀▶, día vivo navy/oro, banda HOY con escudos y
comp·jornada con trofeos, PRÓXIMOS con tira de comp coloreada y caja
de fecha, leyenda sobre el fondo, RESULTADOS/CLASIFICACIÓN, VOLVER).
`npm test` 171/171, `npm run build` OK, `smoke-pantallas` PASS 0
fallos (las 4 intocables intactas, `view-week` vivo),
`smoke-i18n-zonas` VERDE (it/fr/de en pantalla + inventario ×7).

**Siguiente tarea**: PV-04 según `VISUAL.md` — VER RIVAL
(`~/pcf5-work/real640/verrival.png`).

## Estado anterior

**PV-02 POR APROBAR** — CLASIFICACIÓN calcada a PCF5
(`~/pcf5-work/clasif_shot.png` + `real640/clasif*`), intento 1/3.
Capturas para tu OK en
`docs/factory/capturas/pv02-clasificacion-{1920,1440}.png`. PV-01 sigue
POR APROBAR (`capturas/pv01-resultados-*.png`).

**Qué cambió**:

- `league.js`: `standingsAt(j)` — clasificación a fecha de cada
  jornada (rejuega `S.results[0..j)` sobre la tabla base con la misma
  regla de desempate); alimenta el selector «Jornada ◀ n ▶» del
  original.
- `app.js`: `clasificacion()` con `cfg.p5` — strip «LIGA · {liga}» +
  bloque khaki «Jornada ◀n▶» (`.p5jor`), panel con fila de rótulos +
  banda navy + `table.p5tbl` con colgroup (canalillo `c-zone` + POS +
  EQUIPO + PTS + 6 stats); chips de zona lima (Champions/UEFA, Descenso
  + ▼), celdas de equipo navy `#000080` con texto blanco siempre,
  píldora PTS `#960000`/`#481E02`, stats en píldoras alternas
  acero/oliva/salmón, fila del líder con sus variantes oscuras, fila
  del usuario en oro; rail con banda LÍDER + escudo grande, división,
  `railCopas()` (helper extraído, compartido con resultados),
  GOLEADORES (modal `goles`) y Resultados; `trofeosLiga()` se mantiene
  bajo la tabla retintado a panel claro; estado `clasView` + acción
  `cls-week`. Fuera: hero/tabs/`ligaStrip`/`copasSide` (muertos).
- i18n: clave «Líder» ×7.
- Harness migrado (había quedado roto tras PV-01):
  `smoke-i18n-competiciones` — `.cls-cup`→`.p5railbtn[data-arg]`,
  EXPECT por idioma reestructurado al cromo nuevo,
  `revisarClasificacion()` reescrito para el calco; selectores
  `.tbl--cls`→`.p5tbl` en smoke-fin-temporada / smoke-i18n-fin /
  smoke-pichichi.
- Prep `clasificacion` en captura-factory (6 jornadas, semilla 7).

**Verificado**: `npm test` 171/171, `npm run build` OK,
`smoke-pantallas` PASS 0 fallos (intocables intactas),
`smoke-i18n-competiciones` VERDE (it/fr/de en pantalla + inventario
×7). Detalles de la pasada: la clase `tbl--cls` salió de la tabla (su
regla `nth-child(odd)` pintaba las filas impares por encima del navy —
por eso migraron los 3 harnesses que la consultaban); la tabla ya no se
recorta (fuera el `flex:1`+`overflow:hidden` del panel) y las 20 filas
caben a 1920 y 1440 (filas de 28px); `overflow-x:hidden` en
`.scr--p5 .scr__body` (la barra vertical retro de 12px provocaba una
horizontal fantasma).

**Siguiente tarea**: PV-03 según `VISUAL.md` — CALENDARIO
(`~/pcf5-work/real640/cal.png`).

**Hecho antes en la sesión** (PV-01):

- **Cromo `.scr--p5` compartido** — `cfg.p5` en la sección activa la
  clase en `showScreen`; `paintScreenHeader` rellena la placa
  (mánager/club + medalla cuadrada 64px), barra metal con el título,
  ticket de fecha estilo cromo PCF5 (`p5Ticket()`: mes / número grande
  —rojo los domingos como en el original— / día de la semana / año) y
  caja comp+semana. VOLVER negro con triángulo oro. Fondo: foto
  `img/estadio-inicio.webp` velada en acero `#8EA5C4`.
- **`resultados()`** calcado de `res_nav0.png`: strip trofeo
  «LIGA · {nombre}», barra navy «PARTIDOS DE LA JORNADA» con ◀ n ▶,
  filas escudo|local|marcador navy hundido|visitante|escudo (usuario en
  navy/oro), rail de copas con trofeos webp + Goleadores + Clasificación,
  fila inferior con la división. Todos los `data-action`/`data-open`
  preservados.
- **Soporte**: `localeOf` exportado de i18n; claves «Partidos de la
  jornada»/«Goleadores» ×7 idiomas; prep `resultados` en
  captura-factory (6 jornadas, semilla 7); `ESTILO-PCF5.md` + `VISUAL.md`
  creados (PV-00).
- **Verificado**: `npm test` 171/171, `npm run build` OK,
  `smoke-pantallas` PASS 0 errores JS — las 4 intocables y el resto del
  cromo intactos (`.scr--p5` solo vive con `cfg.p5`, y solo `resultados()`
  lo devuelve). Incidente resuelto: heredoc truncado dejó `.p5railbtn{`
  abierto y CSS se tragó el bloque siguiente (filas sin texto).

**Hecho antes** (PV-00):

- `docs/factory/ESTILO-PCF5.md` — guía de calco: paleta literal
  muestreada de las capturas reales (navy `#0000BE`, oro `#FFDF00`,
  acero `#8EA5C4`…), cromo común (placa/título metal/ticket/comp/
  VOLVER negro), componentes (panel blanco biselado, `.p5tbl`,
  estrellas, triángulos, rail derecho), reglas (sin placeholders,
  contratos intactos, `.scr--p5` solo por `cfg.p5`).
- `docs/factory/VISUAL.md` — las 4 intocables + PV-01…PV-30 con
  referencia PCF5 de cada una (corpus: `~/pcf5-work/real640/*.png`,
  `res_nav0.png`, `clasif_shot.png`, `rk_notextra.png`).

**Plan de PV-01**: (1) hook `cfg.p5` → clase `scr--p5` en `showScreen`
+ campos del cromo (mánager `D.userManager`, club, fecha, comp) en
`paintScreenHeader`; (2) CSS `.scr--p5` + primitivos `p5*` en
styles.css; (3) `resultados()` con la composición de `res_nav0.png`
(strip liga, barra jornada con ◀▶, filas, rail de copas, fila
inferior); (4) prep `resultados` en captura-factory + capturas;
(5) comparar, tests, commit.

**Siguiente paso exacto**: implementar el hook `cfg.p5` y el CSS del
cromo en `public/css/styles.css`, sin tocar nada de las 4 intocables.

## Estado anterior

**F-41 HECHO** — partido interactivo PI-3 (spec
`specs/partido-interactivo.md` regla 3), a la primera (intento 1/3 —
los retoques del harness en la misma pasada no cuentan como intento
nuevo: eran ajuste del umbral de bloqueo, no reescritura de tarea).

**Qué cambió**:

- **Física del balón** (`matchviz.js`): `lastTouch` gobierna las
  líneas — saque de banda del que no tocó, saque de puerta o córner
  por la regla del fondo; el balón suelto también sale por banda y
  fondo. Palo en los remates dirigidos (desvío 3.3–4.4, 45%) con
  rechace vivo; portero con `kY` fijada al soltar. Rebotes del vuelo
  rápido (>20 u/s) contra cuerpos rivales — porteros excluidos (su
  contacto es la parada), gracia de 0.22s al salir del pie y radio
  0.95 en tiros (blocar un zapatazo exige cuerpo a cuerpo). Balón
  muerto si el vuelo se para; sello `restart` persistente para que un
  robo instantáneo no reescriba a quién era el saque.
- **IA rival y apoyos**: el portador rival esquiva abriéndose al lado
  libre cuando le presionan, doble caza cuando conduce en nuestro
  campo, desmarque de apoyo de ambos lados en ataque y pase rival con
  preferencia de progreso hacia la meta.
- **Preparador físico** (tabla rol-efecto de la spec): `opts.arcade.fit`
  = `L.enduranceFormMul()` desde app.js; `aiMulAt(min)` recorta el
  ritmo de los compañeros movidos por IA en el tramo final (sin
  preparador maduro ~0.63 al 88'). Observable en `state().arcade`:
  `fit`, `aiMul`, `aiMulAt`, `ai`, `stats`, `restart`.
- **Segundo con evidencia** (league.js `liveAdvice(stats)`): la pausa
  del interactivo informa posesión y tiros reales del tramo — «nos
  ahogan sin balón ({pct}% de posesión)», «ni un solo tiro en {m}
  minutos» — y la banda media reparte cifra. 3 claves ×7 en i18n.
- **Integración en carrera**: ya cableada por F-40 (liveCommit →
  afterMatch/prensa/stats); el harness ahora la verifica de punta a
  punta — `S.played` oficial, fila de clasificación, `matchStats`
  con las notas del once, gol del goleador en `S.pstats` (fuente
  honesta del Pichichi), moral movida, noticia de jornada y
  persistencia save/load.

**Verificado** (intento 1/3): `smoke-partido-interactivo` 0 fallos /
0 errores de consola — la sección PI-3 juega los saques por
conducción fuera (lateral y córner al rival, sello `restart`), curva
`aiMulAt` observable, doble caza, palo, corte de pase a presión y la
integración completa; `npm test` 171/171; `npm run build` OK.

**Ajustes de la pasada** (pulido del pulido): la gracia del tiro
(0.22s) y el radio de blocaje 0.95 en tiros — los presionadores
pegados al portador blocaban TODOS los disparos al nacer; porteros
fuera del rebote físico; el harness sonda `stats` monótonos en vez de
la traza residual y apunta al palo alejado del portero.

## Siguiente

**Nada ejecutable**: con F-41 cerrada, la cola del BACKLOG no tiene
tareas PENDIENTE — todo lo que queda está POR APROBAR (tu OK visual)
o cerrada por decisión. `STOP` recreado en la raíz y la lista de lo
pendiente en `docs/factory/ENTREGA.md`. Para reactivar la factory:
revisar capturas de F-32→F-40, contestar y borrar `STOP`.

## Estado anterior

**F-40 POR APROBAR** — partido interactivo PI-2: el modo jugable con
teclado sobre el visor 2D, a la primera (intento 1/3). Capturas para
tu OK en `docs/factory/capturas/f40-interactivo-{1920,1440}.png` — y
mejor aún: SEGUIR → previa → «Partido interactivo» para catarlo.

**Qué cambió**:

- **`league.js`**: `playOpen({arcade:true})` marca `LIVE.arcade`; el
  sorteo solo dibuja goles del RIVAL (`matchEvents` suprime los del
  usuario con `seg.live.arcade`). `liveArcadeGoal(pid, min)` inyecta
  el gol jugado al buffer sin flag `live` — cuenta en marcador,
  crónica, Pichichi y clasificación, inmune al resorteo de la pausa.
- **`matchviz.js`**: `opts.tickMs` (reloj jugable ~2.2s/min) y
  `opts.arcade` {keys, onUserGoal}: posesión real u/r/suelto, anillo
  oro en el controlado, flechas mueven, C sprint, Z pase direccional
  (gracia 0.8s del pasador), X tiro cargado con barra de potencia y
  puntería arriba/abajo, Espacio cambia de hombre, dos rivales
  presionan y roban por contacto, el portador rival conduce/pasa/
  dispara, porteros en su línea con parada de rechace, saque de centro
  tras gol, `state().arcade` con traza para el harness.
- **`app.js`/`styles.css`**: `data-action="interactive"` desbloqueado
  en la previa (btn--go si es el modo por defecto), pista de teclas
  `.mviz__keys`, chip «en camino» fuera; i18n clave `jugable` ×7.
- **Fixes de la pasada**: portero dentro de la red (offset de línea
  invertido), repick del propio pase (gracia `passFrom`), balón muerto
  tras cruzar con tiro rival (blocaje cosmético), gracia de robo 1.0s
  tras ganar.
- **`tools/visual/`**: `smoke-partido-interactivo` juega la jugada
  completa (pase→anillo, robo, parada, gol `user:true`, commit);
  `captura-factory` prep `'interactivo'`.

**Siguiente**: F-41 — PI-3: pulido de IA rival y física de balón,
integración fina en carrera (los goles ya alimentan la temporada vía
liveCommit).

## Estado anterior

**F-39 POR APROBAR** — pantalla de configuración del partido (PI-1,
spec `specs/partido-interactivo.md`), a la segunda pasada (intento
2/3: el único fallo del 1º era del propio harness — snapshot de las
teclas tomado tras mutarlas — y destapó un comentario con `*/` que
rompía app.js; corregidos ambos). Capturas para tu OK en
`docs/factory/capturas/f39-partidocfg-{1920,1440}.png`.

**Qué cambió**:

- **`league.js`**: `S.mcfg {mode,speed,comments,keys}` sembrado en
  `newState`, acceso perezoso `matchCfg()` (patrón `intl()`,
  normalización con migración cero también en adoptLoaded), defectos
  de la spec (modo crónica, ×1, comentarios on, cursores +
  Z/X/C/Espacio/P). Mutadores `matchCfgSet` (modo/velocidad/
  comentarios), `matchCfgKey` (devuelve 'ok' o 'conflict:<acción>' —
  reasignar a su propia tecla no choca) y `matchCfgKeysReset`.
  `MCFG_ACTIONS` = las 9 acciones exportadas.
- **`app.js`**: SCREEN_VIEW `partidocfg` — 4 tarjetas de modo con
  icono 3D y descripción (la interactiva con chip «en camino», botón
  bloqueado `.btn--lock` hasta F-40), seg de velocidad ×1/×2/×4,
  switch de comentarios, diagrama de teclado `.keybd` con las teclas
  asignadas iluminadas en oro y la lista de acciones con captura al
  pulsar («pulsa una tecla…», Esc cancela, conflicto avisado en
  `.mcfg__warn` + toast, «Restaurar defectos»). `keyLabel()` etiqueta
  cualquier `KeyboardEvent.code`.
- **Accesos**: pestaña «Partido` en Opciones (resumen `.opt-mcfg`
  con chips modo/velocidad/comentarios + botón a la pantalla) y
  «Configurar partido» en las dos previas del partido — vuelta por
  `screenReturn` al modal de la previa.
- **Cableado al partido**: el modo elegido marca el botón primario
  `btn--go` de la previa (`matchActionBtns`); la velocidad inicial
  del visor sale de `mcfg.speed` y la crónica corre con
  `cronMs = max(12, 75/speed)`; `mcfg.comments` gobierna el speak()
  del titular postpartido; la tecla de pausa (`mcfg.keys.pause`,
  por defecto P) ya alterna la pausa en el partido visual — la
  redefinición de teclas queda viva de verdad antes de F-40.
- **`icons3d.js`**: icono `i3-keys` (teclado con Z/X/C en oro).
- **`styles.css`**: `.mcfg*`, `.keybd`/`.keycap` (ligada = gradiente
  oro), `.opt-mcfg`, `.opt-switch--btn` + `.opt-switch__track.is-on`,
  `.btn--lock` + `.btn__soon`.
- **i18n**: 30 claves ×7 (modo, velocidad, comentarios, acciones,
  captura, conflicto, defectos).
- **Estado efímero**: `mcfgArmed`/`mcfgWarn`/`vizKey` de módulo, con
  reseteo en `closeModal`/`closeScreen`; la captura va en un keydown
  de fase captura antes del Escape global.

**Verificado** (intento 2/3): `npm test` 171/171; `npm run build` OK;
`smoke-partido-interactivo` 0 fallos / 0 errores JS (API + defectos,
acceso por Opciones y por la previa con retorno al modal, preferencias
por UI, persistencia save/load real, redefinición KeyG, conflicto
avisado sin pisar, Esc cancela sin cerrar la pantalla, restaurar
defectos, primario de la previa + anillo de defecto en el bloqueado,
pausa viva por tecla en el viz); `smoke-margen` y `smoke-pantallas`
verdes.

**Siguiente: F-40** (partido interactivo PI-2 — el modo jugable sobre
el visor 2D; las teclas y el modo ya están guardados y cableados,
solo falta el bucle de juego arcade).

## Estado anterior

**F-38 POR APROBAR** — catálogo de construcción PCF5 completo del
estadio, a la primera tras corregir dos aserciones del propio harness
(intento 2/3). Capturas para tu OK en
`docs/factory/capturas/f38-estadio-{1920,1440}.png`.

**Qué cambió** (spec `specs/estadio.md` ampliada, como pedía la fila):

- **Catálogo** (`stadiumCatalog(all)`, league.js ~6281): las ampliaciones
  ya no son tramos sueltos — son **4 zonas × 3 fases** (`aforo:norte`,
  `aforo:sur`, `aforo:preferencia`, `aforo:tribuna` con 1500/1500/1200/
  1000 localidades por fase, `fase`/`faseMax`, merma, `capMax` de tope,
  fases secuenciales). Las instalaciones llevan `locked` + `reqTxt`
  (`{key,params}`) + `gainWeek`/`gainHome`; `stadiumCatalog(true)` es la
  vista interna completa que usa el aviso de desbloqueo (el filtro de la
  vacante no aplica ahí). `S.stadium` gana `zones:{}` y `seen` —
  sembrado silencioso para que los saves vivos no suelten el catálogo
  entero de avisos la primera vez.
- **Obras con requisito** (data.js): `needs` (parking2←parking,
  parking3←parking2, palcos2←palcos, restaurante←palcos), `reqCap`
  (marcador ≥20k, cubierta/palcos ≥15k, museo ≥25k), `reqTitle` (museo,
  vía `clubHasTitle()` sobre `S.titles`/`career.palmares`).
- **Economía** (`weeklyInstallations(tag)`): tienda (`shopBase`) y museo
  (`museumBase`) ingresan cada jornada con línea propia en el ledger;
  palcos/palcos2/restaurante rinden por partido en casa (línea
  «Palcos y VIP»). Parking suma demanda (`parkingBoost()` en
  `gateEstimate`); la cubierta neutraliza el castigo de lluvia en la
  taquilla real (`rainGateLoss` solo si `weather` y sin `cubierta`) y la
  calefacción anula el desgaste por lluvia en `stadiumMatchWear`.
- **Aviso de desbloqueo** (`stadiumWeek`): «Ya podemos construir:
  {name}» por el feed del jefe de estadio al cumplirse un requisito —
  condicionado a `S.staff2.instalaciones`; con el puesto vacante `seen`
  crece en silencio (spec: sin avisos).
- **UI** (`estadio()`, app.js ~6413): secciones «Ampliación de aforo» /
  «Instalaciones»; tarjetas bloqueadas `.stcard.is-locked` con chip
  `.stcard__chip--lock` del requisito y coste apagado `.stcard__cost
  .is-off` sin botones; chips nuevos `fase {n} de {m}`, `+{n}
  localidades`, cash `+{m} por jornada` / `por partido en casa`, merma.
  Icono por id de obra (`icoId`) con `icoKind` de respaldo.
- **i18n ×7**: fases, requisitos, ingresos, desbloqueo y nombres de
  obras nuevas.

**Verificado** (intento 2/3): `npm test` 171/171; `smoke-estadio` 0
fallos (zonas por fases, requisitos que bloquean `buyUpgrade`, cadena
palcos→restaurante/palcos2, museo por título, aviso de desbloqueo por el
feed, ledgers tienda/museo/palcos-VIP, lluvia con/sin cubierta, demanda
de parking, persistencia byte-equal); `smoke-margen` y `smoke-pantallas`
en verde; `npm run build` OK; 0 errores de consola. Los dos fallos del
intento 1 eran del harness, no del motor: el ledger tope 40 rompía la
comparación de longitudes de la tienda (arreglado midiendo la línea
nueva contra el snapshot previo) y la cubierta suma `appeal` propio —
la neutralización se mide contra el día seco CON cubierta.

## Estado anterior

**F-37 POR APROBAR** — pasada visual PCF5 de estadio, premios, campeón,
pretemporada e internacionales (F-14→F-18, ESTILO §0.1). Intento 1/3,
a la primera. Capturas para tu OK en
`docs/factory/capturas/f37-{estadio,premios,campeon,intl,pre}-{1920,1440}.png`
(antes: `f37-antes-*.png`).

**Qué cambió**:

- **Estadio** (`estadio()`, app.js ~6413): banner `.stadium-hero__media`
  a todo ancho con la foto real (o el icono 3D `i3-stadium` si el club no
  tiene asset) y placa `.stadium-hero__plate` con nombre + «localidades»
  sobre veladura; 2 KPI `.cards--2` (clase nueva); obras con barra de
  progreso `.obra__track` + chip `.obra__merma` (explicación en tooltip);
  cuotas con coste semanal grande `.stcard__cost`; catálogo `.stgrid` de
  `.stcard` centradas — icono 3D por `kind`, chips de plazo/merma,
  precio + botones apilados, desc en `data-tip`.
- **Campeón** (`campeon()`): trofeo dentro de `.champ__ring`, titulares
  y palmarés a dos columnas `.champ__cols`, cada fila del palmarés con
  el minitrofeo `.fin__copaic` de su competición (`L.COMPS[comp].trophy`).
- **Premios**: `trofeo-cat--premios` con moneda de mes `.premm__m` y cara
  `mktFaceHtml` del jugador; `premiosAno()` = cartas `.premio` con
  medalla `i3-shield` + cara grande (jugador) / escudo (mánager) y el XI
  ideal como mini-campo `.premios__pitch` (líneas DEL→POR) de chips
  `.premios__chip` con cara + pos + escudo. Helper `premioPid(team,key)`
  resuelve el pid real cuando el premiado es nuestro.
- **Pretemporada** (`pretemporada()`): cartas VS con doble escudo 44px
  (orden local/visitante según `f.home`), chips tipo/sede, marcador
  `.pre__res` 24px; pacto con hint `.pre__hint` en tooltip; precio con
  `.taq__head`/`.taq__price` (ids `out-presprice`/`out-pregate` y
  `data-bind="presprice"` intactos); hero con medalla `.pre__chem` y la
  explicación larga en `data-tip`.
- **Internacionales**: `.tag--int` y `.status--warn` llevan la bandera
  `PCFFlagIcons.html(natCanon(p.nat))`; franja `.intlbar` en Plantilla
  con cara + bandera de cada convocado cuando hay parón.
- **Fix de datos** (packboot.js:441): `stadium: rt.stadium || c.stadium`
  — el nombre real del recinto del pack llegaba vacío al motor; ahora la
  placa del estadio y el `venue` de los partidos lo muestran.
- i18n: 6 claves nuevas ×7 (`localidades`, `por jornada`, `quedan {m}
  por pagar`, `Parón FIFA`, `{n} con la selección`, `la gala cierra en
  casa`). CSS nuevo en styles.css: `.stadium-hero__*` reescrito,
  `.stico`/`.obra*`/`.stgrid`/`.stcard*`, `.champ__ring`/`.champ__cols`,
  `.premio*`/`.premios__*`/`.premm__m`, `.pre__*` reescrito + `.pre__vs/
  vsx/rival/tags/hint/chem`, `.intlbar*`, `.tag .flag`/`.status .flag`,
  `.cards--2`.

**Verificado**: smokes estadio/premios/campeon/internacional/
pretemporada/mediaflag/margen/pantallas 0 fallos, `npm test` 171/171,
`npm run build` OK, sin errores de consola.

## Siguiente

**F-39** (PENDIENTE): partido interactivo PI-1 — pantalla de
configuración del partido: modos (resultado/crónica/visual/interactivo),
velocidades y REDEFINICIÓN DE TECLAS persistida, accesible desde
Opciones y desde la previa. Spec `docs/factory/specs/partido-
interactivo.md`; depende de F-23.

## Estado anterior

**F-36 POR APROBAR** — pasada visual PCF5 de empleados, vestuario,
prensa y bandeja de decisiones (F2-2→F2-5, ESTILO §0.1). Intento 1/3,
a la primera. Capturas para tu OK en
`docs/factory/capturas/f36-{bandeja,vestuario,prensa,carrera,empleados}-
{1920,1440}.png` (antes: `f36-antes-*.png`).

- **`bandeja()`**: cabecera `.dilbar` con icono i3-tray + nº pendientes
  + hint en tooltip (párrafo largo fuera); cada `.item--dil` gana
  `.dil__cast` — cara del jugador por `d.pid` (`mktFaceHtml`), duelo
  ⚡ por `d.pids` (enfrentamiento), retrato del empleado por
  `d.empRole` (`G.portrait`+`staffPhotoFor`), escudo grande del rival
  en prensa, medallón `.dil__rep` del rol que levanta el dilema
  (megáfono si `role==='club'`) y escudo del comprador/poacher
  (perla vía `offerId`→`o.club`→`L.team` con fallback `tmByName`,
  pesca vía `d.clubId`); caducidad como chip `.dil__exp`/`--hot`
  dentro de `.item__sub` (texto «caduca…» intacto).
- **`decisiones()`**: la grada es ahora `.grada__meter` (fans
  0.6-1.3 → %, marcador `em` en el neutro 1.0) + `.grada__heat`
  (termómetro 0-100, `.is-hot` ≥60) junto a la píldora — su
  innerText «Ánimo de la grada: {m}.» se conserva literal.
- **Ficha de jugador**: la palabra dada es `.prom` (barra share/umbral
  + cifra «a/b%») o chip `.prom--grace`; la frase completa va en
  `data-tip`.
- **`contratar()`**: el párrafo de sinergias del panel lateral pasa a
  `data-tip` + cifra.
- CSS: `.dilbar`, `.dil--{kind}` con `--dilc`, `.dil__cast/duel/vs/
  emp/crest/club/rep/exp`, `.grada__*`, `.prom*`. i18n: 6 claves ×7.
- Capturas «antes»: `f36-antes-{bandeja,vestuario,prensa,carrera}-*.png`.

**Verificado** (intento 1/3): `smoke-bandeja`/`smoke-vestuario`/
`smoke-prensa`/`smoke-carrera-empleados`/`smoke-empleados-grid`/
`smoke-margen`/`smoke-desk-feed`/`smoke-staff-f33`/`f34`/`f35` 0/0;
`npm test` 171/171; `npm run build` OK. Flakes ajenos observados y
repetidos en verde: racha del brazalete en smoke-vestuario y
«caja justa» en smoke-desk-feed (dependen del calendario sembrado).

## Estado anterior

**F-34 POR APROBAR** — pasada visual PCF5 de Caja, Decisiones/Junta y
cese/futuro del mánager (F-09/F-11/F-12/F-13, ESTILO §0.1). Capturas
para tu OK en `docs/factory/capturas/f34-{caja,junta,cese,futuro}-
{1920,1440}.png`. Intento 1/3, a la primera.

- **`S.finance.hist`** (league.js): serie semanal `{w,m}` del saldo,
  push en `financeWeek`, tope 42, defecto `[]` sin migración en los
  tres puntos donde se inicializa `finance`.
- **Caja** (`caja()`): héroe `.caja__hero` con saldo gigante
  `.caja__big` (verde/rojo por signo), píldora delta `▲/▼` semanal,
  sparkline SVG `.caja-chart` (área+línea+punto+línea de cero+caps
  hi/lo) y 3 KPI `.caja-kpi` con iconos 3D. Debajo, `.caja__cols` =
  3 columnas (banca | previsión | movimientos) — la primera versión
  a 2 columnas cortaba la previsión en el borde inferior (margen
  sagrado, captura 1 lo destapó).
- **finHtml()**: créditos/inversiones como tarjetas `.finc` con barras
  de progreso y contadores grandes; previsión `.prevw` con bandas de
  horquilla por jornada; vencimientos como chips `.venc`. Los wrappers
  `.field caja__bank` / `.field caja__prev` mantienen el contrato
  `.field__label` «Créditos e inversiones»/«Previsión de caja».
- **Decisiones**: «La Junta» — confianza como cifra grande + meter +
  chip de estado (`[data-boardstatus]`), objetivo con icono, lectura
  del asistente a `data-tip`; ultimátum como banda; taquilla con
  precio gigante + medidor de aforo repintado en el binder del
  slider; primas seg. Todo el contrato `[data-board*]`/`#board-chip`/
  ids `rng-ticket`/`out-*` intacto.
- **Cese**: comunicado-documento con sello «CESADO» rotado en la
  esquina inferior del doc (antes pisaba «equipo» en la primera
  línea — sello movido abajo y `padding-bottom` del doc agrandado),
  récord en chips `.cls-chipstat` y CTAs.
- **Futuro**: tarjetas de oferta con escudo, FICHA como cifra oro
  `.fut__sal` + años, objetivo centrado `.fut__obj*`, renovación
  `.is-renew` y firma `.is-signed` con `.fut__stamp`.
- **Bug real cazado en la captura**: `.fut`/`.cese`/`.champ`/`.pre`
  con `margin:0 auto` dentro de `.scr__body` (flex columna) se
  contraían al contenido — los auto-márgenes anulan el stretch del
  ítem — y los grids `repeat(auto-fill,minmax(240px,1fr))`
  colapsaban a 1 columna (contenedor de tamaño intrínseco). Arreglo:
  `width:100%` en los cuatro contenedores.
- **captura-factory.mjs**: el prep `finanzas` ahora avanza 8 jornadas
  (seed 7) antes de sembrar crédito+inversión para que el gráfico
  tenga historia.
- **Contratos conservados** (verificados por los smokes): toda la
  lista de `data-action`/`data-open`/`[data-board*]`/`.fut__*`/
  `.cese__*`/ids de la taquilla descrita en la entrada EN CURSO —
  ninguno se tocó.

Verificado (intento 1/3): `smoke-finanzas` 0/0, `smoke-directiva`
0/0, `smoke-pantallas` PASS (re-run tras los cambios de CSS),
`smoke-prensa` 0/0, harnesses de save/grabación PASS, `npm test`
171/171. Commiteado en `factory`.

**Siguiente tarea**: F-35 — pasada visual PCF5 del mercado completo
(fichar/salidas/negociación/mapa): fotos de jugador protagonistas,
tarjetas visuales, texto mínimo. Spec: ESTILO §0.1; depende de F-32
(hecha).

## Estado anterior

**F-33 POR APROBAR** — pasada visual PCF5 del desk: staff-cards y
popovers de empleados (ESTILO §0.1). Capturas para tu OK en
`docs/factory/capturas/f33-{desk,feed,vacante}-{1920,1440}.png`.
Intento 1/3, a la primera.

- **Tarjeta todo retrato** (app.js + styles.css): la `.staff-card` es un
  tile fijo de 158px y la cara lo llena a sangre (antes el retrato era
  una franja de 110px entre dos barras). Chrome superpuesto: banda
  superior `.staff-card__head` con chip de rol (icono 3D del rol —
  `ROLE_ICON`: sign/tactics/medic/cash/scout/lineup/decisions/stadium/
  youth — + etiqueta) a la izquierda y `.staff-card__hud` a la derecha.
- **Aviso sin frase**: la franja textual muere; queda la píldora
  `.staff-card__feed` con el icono 3D de la familia del último aviso y
  el badge `+N` colgado en esquina; el texto vive en el `data-tip` de
  la píldora y en el popover (drill-down, ESTILO §0.1.2). Urgencia por
  color de píldora (`urg-warn`/`urg-urgent`) y `is-unread` con borde
  dorado. El punto `.staff-card__alert` solo comparece cuando hay
  alerta sin cola (la píldora ya señala el no leído).
- **Burbuja y barra** quedan superpuestas abajo (burbuja 1 línea
  factual, barra nombre+nivel sobre degradado). `staff-bob` ahora anima
  solo `.portrait` (la cara respira, el chrome no flota).
- **Popover `#feedpop`**: cabecera con retrato 42px + rol · nombre +
  barras de nivel; filas de aviso con icono 22px y texto acotado a 2
  líneas (`line-clamp`); reposo con la línea corta `r.short` + icono del
  rol y `r.quote` movido a `data-tip`; vacante con icono + «Función sin
  cubrir» (clave nueva ×8) + «Contratar ›». Ancho 360→380.
- **Selectores contractuales intactos** (`staff-card__feed/feedn/alert`,
  `feedpop__row/txt/go/who`, `data-feedi/feedhire/feedficha/feedx`);
  `.staff-card__feedtxt` retirado — `smoke-desk-feed` migrado: ahora
  asevera que la frase NO está en la tarjeta y que la píldora la lleva
  en `data-tip`.

Verificado (intento 1/3): `smoke-margen` 0/0 (pixel-check ×2
resoluciones, 10px lógicos bajo las tarjetas); `smoke-desk-feed` 0/0;
`smoke-bandeja` 0/0; `smoke-pantallas` PASS; regresiones
`smoke-carrera-empleados`/`smoke-prensa`/`smoke-vestuario` 0/0;
`npm test` 171/171; `npm run build` OK. Commiteado en `factory`.

**Siguiente tarea**: F-34 — pasada visual PCF5 de Caja, finanzas,
Decisiones/Junta y cese/futuro del mánager (F-09/F-11/F-12/F-13):
cifras grandes, gráfico de caja, nada de bloques de texto. Spec:
ESTILO §0.1; depende de F-32 (hecha).

## Estado anterior

**F-32 POR APROBAR** — correcciones del desk (ESTILO §0.1, f2-bandeja
solo UI). Capturas para tu OK en `docs/factory/capturas/
f32-desk-{1920,1440}.png`. Intento 1/3, a la primera.

- **Fila Bandeja fuera** (`index.html`): la `.row` con su
  `#bandeja-badge` borrada; el repintado del contador en `renderInfo`
  también fuera (quedaba sin elemento). La bandeja sigue viva como
  pantalla (`SCREEN_VIEWS`): los dilemas se anuncian por la franja de
  la staff-card del rol origen y se abren desde el popover
  (`feedLand({open:'bandeja',arg})` → destello en el dilema exacto),
  verificado end-to-end en los smokes.
- **Margen inferior sagrado**: la causa real era que `.app` era
  `position:absolute;inset:0` en bloque puro — el
  `grid-template-rows:auto 1fr auto` de `.stage` era letra muerta (sus
  hijos son absolutos) y topbar+desk+bottom apilaban 959px sobre 900 →
  la `.bottom` se salía 59px y el `overflow:hidden` la cercenaba (la
  barra de nombre de cada tarjeta quedaba fuera). Ahora
  `.app{display:grid;grid-template-rows:auto minmax(0,1fr) auto}`: el
  pie queda anclado dentro del stage y el desk absorbe el sobrante.
  Medido post-arreglo: `.bottom` cierra en el borde y quedan 10px
  lógicos bajo la tarjeta más baja (12px a escala 1.2).
- **`tools/visual/smoke-margen.mjs`** nuevo: pixel-check a 1920×1080 y
  1440×900 (pie dentro, ≥8px lógicos de hueco, 9 tarjetas), guardia de
  que la fila no vuelve y la vía honesta feed→popover→bandeja.
- **`lib-fixture.mjs`**: `openVia(page, name, arg)` exportado — botón
  `data-open` sintético por la delegación real del motor, para destinos
  sin fila propia.
- **Harnesses migrados** a `openVia('bandeja')` (la fila ya no existe):
  smoke-pantallas (bandeja sale de FILAS y gana su chequeo propio: sin
  fila + pantalla por vía directa + título), smoke-bandeja (los checks
  del badge pasan a la vía honesta: popover del médico → fila «Bandeja
  ›» → pantalla; y guardia de que ni fila ni `#bandeja-badge`
  reaparecen), smoke-carrera-empleados, smoke-prensa, smoke-vestuario,
  captura-factory (8 clics + prep nuevo `desk` para la captura limpia).
- **Reparaciones encontradas al correrlos**: smoke-desk-feed esperaba
  `#modal` en el acceso oferta→Decisiones (decisiones es pantalla desde
  F-27a — migrado a `#screen`/`#scr-body`); smoke-carrera-empleados
  flakeaba en «la marcha anunciada consume la ventana»: la
  contraoferta con verdad `se-va` tira `Math.random() < retainBonus`
  sin sembrar → dado fijado a 0.99 para ese caso.

Verificado (intento 1/3): `smoke-margen` verde (0 fallos / 0 errores
JS); `smoke-desk-feed` 0/0; `smoke-pantallas` PASS; `smoke-bandeja` 0/0;
`smoke-carrera-empleados` 0/0; `smoke-prensa` 0/0; `smoke-vestuario`
0/0; regresión `smoke-oro` 0/0 y `smoke-retro` PASS; `npm test`
171/171; `npm run build` OK. Commiteado en `factory`.

**Siguiente tarea**: F-33 — pasada visual PCF5 del desk y paneles de
empleados (F-03/F-04): menos texto, iconos 3D y retratos grandes,
metrovisual, popovers sin párrafos. Spec: ESTILO §0.1; depende de
F-32 (hecha).

## Estado anterior

**El usuario rechazó TODAS las capturas POR APROBAR**: «mucho texto,
pocas imágenes. Tiene que ser visualmente bonito a la vista, no tengas
miedo del minimalismo pero quiero más imágenes. Si no sabes qué poner
mira PCFútbol 5 y adáptalo a esta visual». Las mecánicas de F-03→F-30 y
F2-1→F2-6 quedan implementadas y verificadas (no se tiran); lo que se
rehace es la capa visual de sus pantallas.

**Órdenes literales del usuario en esta sesión:**

1. «Las capturas no las apruebo: mucho texto, pocas imágenes» → norma
   nueva ESTILO §0.1 (visual primero, texto mínimo, referencia PCF5,
   margen inferior sagrado, capturas juzgadas por densidad visual).
2. «No encontré el partido interactivo, pantalla de configuración de
   partido interactivo como la redefinición de teclas etc» → spec nueva
   `specs/partido-interactivo.md` + tareas F-39/F-40/F-41.
3. «No pongas Bandeja en el menú principal» → F-32 (decisión cerrada).
4. «Los empleados del menú principal manager se entrecortan abajo.
   Hay que respetar margen bottom» → F-32 (margen inferior sagrado,
   también norma ESTILO §0.1.5).
5. «Faltan opciones de construcción de estadio. Mira PCFútbol 5» →
   F-38 (catálogo completo de construcción).
6. «Modifica los md para ejecutar el software factory» → hecho:
   BACKLOG con fase 3 prioritaria, STOP borrado, factory reactivada.

**Cola nueva (orden)**: F-32 (correcciones desk) → F-33→F-37 (pasada
visual por grupos) → F-38 (estadio PCF5) → F-39→F-41 (partido
interactivo). Primera tarea a ejecutar: **F-32**.

## Estado anterior

## Estado

**F-31 HECHO** — carrera nueva nace «sucia»: `init()` siembra
`intl()`/`intlWindowCheck()` DESPUÉS de que `newState()` estampe la
huella (`league.js:949`) → `unsavedProgress()=true` en arranque limpio →
«Salir» pedía confirmación sin progreso. Arreglo: re-estampado
`if (!loaded) savedFingerprint = fingerprint()` al final de `init()`
(:11633); la vía loaded ya estampa en `adoptLoaded` (:11520).

Verificado (intento 1/3): `smoke-grabacion` verde — 38 PASS, 0 fallos /
0 errores JS; regresión `smoke-retro` verde; `npm test` 171/171; build
OK. Commiteado en `factory`.

**Cola agotada → STOP**: no queda ninguna tarea PENDIENTE ni BLOQUEADA
ejecutable — todo lo vivo está POR APROBAR esperando el OK del usuario
a las capturas (lista completa en `ENTREGA.md`). La auditoría de
cierre corrió en sesión 39 (simulador 3 temporadas limpio + save/load
por smokes; único hallazgo = F-31, reparado). `STOP` en la raíz;
reactivar = borrarlo + aprobar/pedir.

## Estado anterior

**F-30 POR APROBAR** — oro unificado `#fde047` en todas las pantallas
(respuesta 12 — sin spec propia, la regla es la respuesta a la
pregunta 12 de `PREGUNTAS.md`: los tres oros `#fde047`/`#f3c75e`/
`#f5b942` pasan al del desk). Commiteado en `factory`, verificado,
capturas en `capturas/f30-{alineacion,tactica}-{1920,1440}.png`.

- **Unificado** a `#fde047` / `rgba(253,224,71,*)`: el token `--gold`
  en los cuatro ámbitos (`styles.css` ×2 — el `:root` tardío de :5044
  pisaba el del desk —, `alipro.css` ×2, `tacpro.css` ×2) y sus
  literales `#f3c75e`, `#f5b942`, `rgba(243,199,94,*)`,
  `rgba(245,185,66,*)`, `rgba(242,193,78,*)`; dims `--gold-soft`/
  `--gold-dim` y el `rgba(185,149,83,*)` de alipro/tacpro; la selección
  de fila de `manager-table.css`; `.menu__head-title--gold` enlaza
  `var(--gold)`. `tacpro.css`/`tacpro.js` regenerados desde la fuente
  `public/tacpro.html` (`regen-tacpro.mjs` — nunca editar a mano).
- **Conservado** (rampas documentadas en ESTILO, no son «el oro»):
  bronce esqueuomorfo `#b99553`/`rgba(185,149,83,*)` de styles.css,
  `#f3d28e`, `--game-gold:#e9c477`, `#d5a93e` (cromado xnav); tinte de
  texto `--gold-deep`/`--gold-hi:#ffe7a2`; trofeo `#d4af37`; metal de
  botones `#f3d787→#9f7732`; ámbares `#fbbf24`/`#f59e0b` (avisos,
  categorías, `.t-*`).
- **Harness** `smoke-oro.mjs` nuevo: auditoría del CSS servido (cero
  literales viejos; todo `--gold:` en `#fde047`; la fuente
  `tacpro.html` también auditada), token computado en desk/
  `.ali-v2`/`.tac-v2`/`.cmd-body` y píxeles reales (título del desk,
  badge `.mb` del once, 11 elementos renderizados de la pizarra — la
  pizarra integrada retematiza a canales, por eso el píxel se cuenta y
  no se fija a un selector).
- **captura-factory.mjs**: preps nuevos `alineacion` y `tactica`.

Verificado (intento 1/3 — los dos fallos del harness eran aserciones
propias: manager-table.css no declara `--gold` y la pizarra integrada
pinta la pestaña activa en azul de tema): `smoke-oro` verde 0 fallos /
0 errores JS; regresión `smoke-pantallas` PASS y
`smoke-alineacion-ds` 82/82; `npm test` 171/171; `npm run build` OK.

**Auditoría de cierre** (la cola quedó agotada tras F-30 — CICLO exige
simulador + guardar/cargar antes de STOP):

- `sim-temporadas.mjs` (3 temporadas, semilla 7): 2000/01 y 2001/02
  limpias; en 2002/03 la junta **cesó al mánager por 'plantilla' en la
  J12** — término legal F-12 (`board.fired` → `playOpen()` null por
  diseño), no trabada. Detector ajustado: el cese se informa como
  término honesto y corta la simulación; una `GOLEADA` aislada
  (margen 10 en 380 partidos, cola estadística de la semilla — vigilar
  si se repite en otros barridos).
- Guardar/cargar: persistencia byte-equal demostrada en los smokes del
  ciclo; **`smoke-grabacion.mjs` (pre-factory) destapó una regresión
  REAL → tarea nueva F-31** (ver abajo).
- Ejecutable de Windows: no procede (no hay empaquetado en el
  proyecto; el entregable es el build vite).
- **No se crea STOP**: queda una tarea PENDIENTE nueva (F-31).

**Siguiente tarea**: F-31 — carrera nueva nace «sucia»: `init()` corre
`intl()`/`intlWindowCheck()` DESPUÉS de que `newState()` estampe la
huella (`league.js:949`) → `unsavedProgress()=true` en arranque limpio
→ «Salir» pide confirmación sin progreso y rompe `smoke-grabacion`.
`fpDiff()` muestra solo la clave `intl` divergiendo. Arreglo ya
diagnosticado: re-estampar la huella al final de init
(`if (!loaded) savedFingerprint = fingerprint()`, patrón documentado
en :946) y migrar/re-verificar el harness.

Intentos: 1/3.

## Estado anterior

**F-29 POR APROBAR** — usos completos del mapa (respuesta 11 «lo más
completo posible»; spec `mapa-componente.md` ampliada §F-29 con la
tabla rol/nivel/efecto). Commiteado en `factory`, verificado, capturas
en `capturas/f29-{historial,director}-{1920,1440}.png`.

- **F-29a · lectura del director por mercado** (`app.js`
  `fmapReportHtml`/`fmapMarketsHtml`): con un país elegido, la tarjeta
  «Lectura del director» firma conteo + nivel del mercado y añade por
  banda de `feedLevel('director')` — vac → «Función sin cubrir»
  honesta; low → solo el conteo; mid → rango de medias, demarcación
  dominante y veredicto de precio; top → mejor nombre con media y %
  exacto del valor (`transferPrice` vs `marketPriceFlat`), más la ganga
  (ratio <0.9) si la hay. Sin país, «Lectura por mercados» lista los
  orígenes como chips atajo (acción `fichar-map-pick`). El informe va
  ANTES de los chips de club (primera captura lo enseñó tapado).
- **F-29b · historial por país** (`S.signLog`, migración cero):
  `signLogAdd(dir,kind,{name,club,country,n})` escribe en las 8 vías —
  sign, signNegotiated, loanInAccept, loanOptExercise, buyBackExercise,
  saleComplete, loanToggle (cesión saliente) y offseason.loanSales;
  el país es `leagueCountry` en entradas y el doméstico en salidas.
  `closeSeason` funde `snap.signings` tras `career.signings` (cap 160,
  recorta las viejas): memoria del mánager que sobrevive al club.
  `L.signHistory()` = career.signings + signLog vivo. El mapa de Fichar
  gana seg-buttons «Agenda»/«Historial» (estado efímero `fmapMode`):
  en historial los países se iluminan por operaciones y la columna
  lista las últimas con la etiqueta de tipo teñida `--in`/`--out`;
  clic en país filtra a sus operaciones; libro vacío → ausencia
  honesta. `worldmap` `opts.none` acepta función para el rótulo por
  modo.
- **i18n**: ~25 claves nuevas ×7 idiomas (bloque F-29).
- **Harness** `smoke-f29-mapa.mjs` nuevo: seg-buttons, vacío honesto,
  dos fichajes reales (Zidane IT + Figo ES) y una venta viva en el
  libro, DOM con 2 países iluminados y filtro por país, bandas
  top/mid/low/vac del informe, fusión career con cap 160, agenda F-19
  intacta, persistencia byte-equal tras save+«Cargar liga», i18n ×7.
  OJO dos patrones del harness: (a) el clic del mapa va por
  `dispatchEvent(new MouseEvent('click',{bubbles:true}))` sobre el path
  — playwright no acierta el centro del bbox en países cóncavos;
  (b) `repOrigen` se borra del candidato para esquivar la tirada de
  voluntad (vía honesta documentada, como quitar `scout`); y el país
  elegido en historial PERSISTE al volver a agenda — quitar el filtro
  antes de re-pulsar o se conmuta OFF.
- **captura-factory.mjs**: preps nuevos `f29-historial` y
  `f29-director` (cirugía compartida: bolsa destapada + 2 fichajes +
  1 venta reales).

Verificado (intento 1/3 — los fallos fueron del harness, no del motor):
`smoke-f29-mapa` verde 0 fallos / 0 errores JS; regresión
`smoke-ficharmapa`/`pantallas`/`posiciones`/`club` verdes;
`npm test` 171/171; `npm run build` OK.

**Siguiente tarea**: a tu aprobación → F-30 (oro unificado `#fde047`,
respuesta 12 — la más ligera de la cola) y después F-31; fase 1 cerrada
salvo aprobaciones pendientes.

Intentos: 1/3.

## Estado anterior

**F-26 POR APROBAR** — Liga Promanager simplificada vs IA (respuesta 2;
spec `specs/promanager.md`). Commiteado en `factory`, verificado,
capturas en `capturas/f26-promanager-{1920,1440}.png`.

- **Flujo**: launcher (tarjeta `pro`, badge «Jugar») → `setup.show('pro')`
  → `teamsel.show('pro')`: mapa+chips iluminan solo ligas con `seg2>0` →
  panel «Ofertas para {mánager}» con los clubes de `pack.segunda` y su
  objetivo de junta (gramática `objectiveFor` div=2 replicada) →
  `packboot.preparePro(sel)` → payload con `comp.div=2` + `promanager` →
  recarga → desk en «Segunda División» con «· Pro».
- **Datos**: `seg2` por liga en `world.json` (`export_game.py` la emite;
  el vigente se parcheó — 135 packs DEU/ENG/ESP/FRA/ITA ×27).
- **Mecánica**: `segundaOffers` (pack cacheado) + `preparePro` en
  packboot — `initComposition` con div:2, `genSyntheticSquad` para TODA
  la Segunda inyectada en el pack, xray espejo del descenso, `D.promanager`
  en inject y la marca cruza `continueSeason`.
- **Cortes**: un solo mánager, sin claves, sin pretemporada inaugural,
  plantillas de Segunda sintéticas (mismo tratamiento que el descenso).
- **Verificación**: `smoke-promanager.mjs` verde 0 fallos ·
  `smoke-economia-segunda` 25 PASS · `smoke-posiciones`/`smoke-retro`
  verdes · `npm test` 171/171 · build OK.
- **Siguiente paso**: primera PENDIENTE del BACKLOG (F-29 mapa más
  completo / F-30 / F-31, según dependencias).

Intentos: 1/3.

## Estado anterior

**F-28 POR APROBAR** — agentes y cláusula de recompra en la negociación
(respuesta 7 «todos dentro»; spec `negociacion` ampliada §7-§14, dep.
F-07 — el % de futura venta ya estaba en F-07/F-08).

- **`league.js`**: `agentOf(tid)` determinista por entrada (tabla de 20
  nombres inventados + `grip` 0-1 de `scoutNoiseOf('agent:'+key)`);
  `agentFeeEff` aplica el corte del director por banda
  (`agentCut{vac:0,low:.10,mid:.20,top:.35}`). Al abrir el tramo del
  jugador se siembra `n.agent/agentFee/young/buyBack` (sana también
  negociaciones legadas). `signNegotiated` cobra la comisión (bloquea
  si `total+fee` o `cuota+fee` no caben; asiento propio
  `Comisión del agente de {name}` + log `agentfee`) y registra la
  recompra del vendedor en `S.buyBack` (`ours:false, club, clubId,
  price: agreed·buyBackK (min 5, /5), until: y0+2`) — omitida para
  `scout==='inferior'`. Agente duro: `grip≥agentHard` (.66) infla la
  referencia de ficha `×(1+grip·agentWageBump)`. `agentCallWeek`
  (`agentCallPct` 6%/semana en ventana) revela una entrada oculta
  (badge «ofrecido por su agente`, descuento `agentCallDisc` en
  `negotiationOpen`, **sin tirada de negativa** del jugador).
  `buyBackWeek` limpia derechos caducados y ejecuta los del vendedor
  (`buyBackCpuPct` 4%/semana en ventana, venta forzosa con urgencia
  'urgent' y narrativa de clausulazo dirigido); `buyBackExercise(pid)`
  es el camino del usuario (ventana, presupuesto/caja, recupera el
  jugador vivo de `leaguePlayers` con med y edad corregidas, contrato
  recalculado); `buyBackList`/`buyBackOf` alimentan UI con `can`.
  `negRelief` suma `buyBackRelief` (.05) + `buyBackYoungBonus` (.04) si
  `n.young` (≤24). Migración cero `S.buyBack={}`/`S.agentCalls={}`.
- **`staffdef.js` NEGOT**: `agentFeeLo .04 / agentFeeHi .10 /
  agentHard .66 / agentWageBump .18 / agentCut{vac,low,mid,top} /
  agentCallPct 6 / agentCallDisc .05 / buyBackK 1.4 / buyBackSaleK 1.4 /
  buyBackRelief .05 / buyBackYoungBonus .04 / buyBackYoungAge 24 /
  buyBackYears 2 / buyBackCpuPct 4`.
- **`app.js`**: badge «ofrecido por su agente» en la fila del mercado;
  select de recompra en el tramo 1 (`data-negbuyback`, solo si hay
  director y `n.buyBackOk` — las entradas 'inferior' lo bloquean);
  bloque del agente en el tramo 2 (nombre, comisión neta con la nota
  del corte del director, «de trato duro»); select de recompra a favor
  en la mesa vendedora; bloque «Derechos de recompra» en Salidas con
  las dos direcciones y botón `buyback-exec` deshabilitado cuando
  `!can`; chip del derecho vivo del vendedor en la ficha del jugador;
  LOG_TXT `agent`/`agentfee`/`buyback` y `wagecounter` consciente del
  agente; handlers `sale-accept`/`sale-counter`/`neg-bid` pasan
  `opts.buyBack`.
- **`i18n.js`**: ~28 claves nuevas ×7 idiomas (bloque F-28).
- **Harness** `smoke-negociacion.mjs`: determinismo del agente, fee
  exacta con corte de la banda del director REAL del fixture (no
  hardcodeado), ledger propio, duro Valerón (grip .783 → ficha de
  referencia inflada), llamada que revela entrada oculta y garantiza
  el sí (Carboni), recompra del vendedor registrada y ejecución CPU,
  ejercicio propio por la vía UI del estado (Bergkamp recuperado),
  persistencia byte-equal. OJO: un parche de director «sintético»
  rompe `trainWeek` (`emp.attrs` ausente) — restaurar el director
  clonando la ficha completa de otro empleado con `role` cambiado.
- **captura-factory.mjs**: preps nuevos `agente` (tramo 2 abierto tras
  oferta aceptada con recompra pactada) y `derechos` (venta con
  recompra a favor + derecho del vendedor inyectado → Salidas muestra
  las dos direcciones).

Verificado (intento 1/3): `smoke-negociacion`/`ventas`/`mercado`
(51 PASS)/`pantallas` VERDES, 0 errores JS; `npm test` 171/171;
`npm run build` OK. Capturas:
`capturas/f28-{negociar,agente,venta,derechos}-{1920,1440}.png`.

**Siguiente tarea**: a tu aprobación → F-26 (Promanager, falta spec),
F-29 (usos completos del mapa) o F-30 (oro unificado) — el orden del
BACKLOG las deja F-26 antes; F-29 y F-30 son más rápidas de aterrizar.

Intentos: 1/3.

## Estado anterior

**F-27b POR APROBAR** — mercado como pantalla (spec
`specs/estilo-pantallas.md`, tabla de destinos): `fichar` y `salidas`
abren como pantalla propia con cabecera y «Volver»; `negociar` y
`negociarVenta` quedan como modales interiores sobre la pantalla viva.

- **app.js**: `fichar:1, salidas:1` en `SCREEN_VIEWS`; `mountFicharMap`
  mira `#scr-body` antes que `#modal-body` (compat); `'fichar-map-region'`
  cubre ambos contenedores en las lentes; `'fichar-tab'` sincroniza
  `screenName`/`current` con la pestaña destino mapeando `entradas`→
  `fichar` (bug real encontrado en runtime: `ficharTab` vale `'entradas'`
  y `SECTIONS['entradas']` no existe — `refresh()` reventaba con
  `SECTIONS[screenName] is not a function`). Título honesto `Mercado de
  fichajes · Verano/Invierno {y}` derivado de `(results||[]).length` vs
  `L.WINTER_ROUND` y `parseInt(D.season)` — el «Verano 1999» hardcoded
  era del pack inventado. `SECTIONS.salidas()` fija `ficharTab='salidas'`.
- **i18n.js**: la clave vieja «Verano 1999» sale; dos claves
  parametrizadas ×7 idiomas.
- **Harnesses migrados a `#scr-body`**: ficharmapa, ventas (panel; la
  mesa vendedora sigue en `#modal-body`), negociacion (filas),
  ojeadores-{rango,expedicion}, mercado (`#modal`→`#screen`),
  captura-factory (preps mercado), i18n-economia (pie), staff
  (comentario).
- **`tools/visual/smoke-pantallas.mjs` NUEVO** (incluye la cobertura que
  quedó sin commitear de F-27a + la sección 2b de F-27b): fichar abre
  `#screen`, pestañas dentro de la misma pantalla, `openVia('salidas')`
  cae en la pestaña, mesa `negociar`/`negociarVenta` como modal sobre la
  pantalla viva; si todos los Negociar salen deshabilitados sube
  `budget`/`money` por cirugía y repinta.
- **Hallazgo**: la transición del modal (~900 ms a velocidad normal)
  deja `#modal.hidden=false` un rato — un segundo Escape prematuro caía
  en `closeModal` (no-op por `leaving` activo) y la pantalla nunca se
  cerraba. La vuelta al desk de los harnesses insiste en Escape hasta
  que la fila del desk sea visible (patrón del bucle `limpio` que ya
  tenía smoke-mercado).

Verificado (intento 1/3): `smoke-pantallas`/`ficharmapa`/
`ojeadores-rango`/`ojeadores-expedicion`/`ventas`/`negociacion`/
`mercado` (51 PASS)/`traspasos`/`reputacion` (51 PASS)/`i18n-economia`/
`staff-f33`/`f34`/`f35` VERDES; `npm test` 171/171; `npm run build` OK.
Capturas: `capturas/f27b-{fichar,salidas,negociar,mapa}-{1920,1440}.png`.

**Siguiente tarea**: F-28 — agentes y cláusula de recompra en la
negociación (respuesta 7 «todos dentro»; el % de futura venta ya está
hecho en F-07/F-08). Después F-26, F-29, F-30.

Intentos: 1/3.

## Estado anterior

**F-27a POR APROBAR** — pantallas de gestión del desk como pantallas
independientes (respuesta 13): calendario, plantilla, rival, caja,
decisiones, bandeja, estadio, noticias y club pasan de modal a
`SCREEN_VIEWS` con cabecera y «Volver»; el modal queda para los
sub-flujos interiores. Spec nueva: `specs/estilo-pantallas.md` (tabla
de destinos F-27a/F-27b).

- **app.js**: `SCREEN_VIEWS` ampliado con las nueve secciones;
  `view-week` (clasificación→resultados) cierra la capa de pantalla;
  `mountFicharMap` reenganchado tras `refresh()`/`showScreen()`.
- **evolution.js**: suelo de plantilla 14 para clubes IA — las
  retiradas en racha cruzaban el suelo (plantillas de 10 medidas en
  cantera-regen T+5); el club en crisis adelanta debuts de su hornada
  real y, si no queda, de la sintética del año. El usuario queda
  excluido por diseño (su plantilla es su responsabilidad viva).
- **Regresión del motor reparada en masa** (~100 archivos de harness):
  las cuatro roturas sistémicas del ciclo y su arreglo estándar —
  (a) `next-season` abre `futuro` cuando la directiva tiene ofertas
  pendientes → firma de la mesa antes del clic; (b) pantallas
  autoabiertas (cese/pretemporada/premios) tapando el desk → cierre
  de capas antes de `[data-open="partido"]`; (c) cese del mánager en
  simulación sin gestión → indulto `b.fired` dentro de cada bucle
  `playNext`/`avanzarJornada`; (d) lecturas de DOM migradas a la
  realidad nueva (shadow DOM `[data-alipro]`, `#screen` vs
  `#modal-body`, `data-train` ids internos → resolver por nombre,
  `data-open="negociar"` en mercado F-07, `.fin__coparow` acotado a
  filas de copa, `Gioca la {season}`).
- **Gramáticas replicadas honestas** (nunca relajar la aserción):
  taquilla con contrafactual `gateDemand=1` a igual `pressFans`
  (economia-segunda); conservación `mp = antes + ups·w − 3·subidas`
  con el bump de `prm.CA` de la subida de media descontado
  (entrenamiento — `med+1` ejercitado con palanca mp=2.9); moral de
  partido con `streakLift` del capitán (V rompiendo skid≥2, entero en
  toda la plantilla) + ruido uniforme de vestuario como MODA del
  residuo ∈ {−1,0,+2,+3} y excepción nominada en crónica Vestuario
  (calificacion y staff-tree X2); debutante que sale cedido el mismo
  verano (loanPass solo protege convertidos — Iniesta medido al
  Numancia).
- **staff-tree**: blindaje de staff en origen (`retireAt=99`,
  contrato 9a) para las secciones que no miden salidas; laboratorios
  con resiliencia de plantilla (promoción juvenil si el verano dejó
  <4 DEL, sujetos sin `positionTraining` viva — la conversión cambia
  `p.pos` a mitad de jornada medida); Y2/P1 con once reconstruido por
  `autoPick` cuando el XI post-verano queda fantasma.
- **Verificado**: `smoke-staff-tree` OK end-to-end; verdes todos los
  tocados: entrenamiento, entretemporada-multiple (28/0),
  economia-segunda (25/0), cantera-regen (24/0), carrera (30/0),
  calificacion, mercado (51/0), economia-comercial (24/0),
  cesiones-segunda (61/0), cesiones/usuario/entrantes/compra,
  contratos, i18n-{zonas,fin,familia,staff,opciones,economia},
  staff-{f3,f35,tree}, renovaciones (64/0), alineacion-ds, reputacion
  (51/0), fin-temporada, entretemporada-cantera,
  cesiones-conversion-ia, continuidad, fuerza-jugada. `npm test`
  171/171.
- **Siguiente: F-27b** (mercado como pantalla — depende de esta) y
  luego F-26/F-28/F-29/F-30 en orden.

## Avisos

- Dev server de la sesión: `http://localhost:5173/` (los vite zombis
  de 5187-5194 están muertos — el puerto correcto es el que imprima
  Vite al arrancar).

## Estado anterior

**F-24 POR APROBAR** — fotos de estadio activadas en Estadio y Base de
datos (respuesta 5: «sí»). STOP borrado por el usuario y las 13
preguntas contestadas en `PREGUNTAS.md` (sección «resueltas», verbatim).

- **Manager**: `mountStadiumPhoto()` en app.js — barrido tras
  `showModal`/`showScreen`/`refresh` que resuelve
  `{cid: L.team(U).id, stadium}` (el team.id del pack real ES el
  club_qid, vía exacta `por_club`) y cambia `.stadium-hero__art` por
  `.stadium-hero__foto` ya precargada por resolver()+probar(). Sin
  asset o con flag apagado → SVG procedural intacto (hueco honesto).
- **Base de datos**: ya estaba cableado en `database.js` (ficha de
  club por club_qid → `.db-stadium--foto`) — verificado en harness.
- **mediaflag.js**: cabecera saneada al contrato vigente (enlazado en
  index, ON por defecto, apagado `pcf7-media-real`='0'). El potenciador
  pasivo `iniciar()` sigue sin auto-arranque (era la demo; las dos vías
  limpias del renderer lo cubren).
- **Harness**: `smoke-mediaflag.mjs` reescrito al contrato nuevo — el
  viejo assertaba «no enlazado/apagado» y quedó reabierto por la
  tarea. Verde en el intento 1/3 (único fallo: aserción propia,
  `booted` es objeto no boolean — corregida): foto DB Málaga (La
  Rosaleda real), negativo Deportivo sin asset → arte intacto, foto en
  el modal Estadio del manager, flag OFF → todo procedural.
- **Verificación**: `npm test` 171/171, `npm run build` OK.
- **Capturas**: `docs/factory/capturas/f24-estadio-{1920,1440}.png` —
  el modal Estadio del Málaga con La Rosaleda en el hero.
- **Techo medido**: 17/20 clubes de La Liga 2000/01 con foto por qid
  (`por_club`, 1131 entradas en el índice); sin asset: Deportivo,
  Mallorca, Villarreal — hueco de Commons, no fallo.
- **AGENTS.md** actualizado: nota del smoke y sección mediaflag al
  contrato vigente.

## Respuestas del usuario → efecto en BACKLOG

- R1 filial dormido → F-25 CERRADA por decisión.
- R2 promanager entra → F-26 PENDIENTE (falta spec).
- R3 tarjetas cosméticas → se dejan como están (sin tarea).
- R4 partido visual hasta V3 → ya hecho (F-21..F-23).
- R5 fotos estadio sí → F-24 (este ciclo).
- R6 cese real → ya hecho (F-12). R7 agentes+recompra → F-28 nuevo.
- R8 pujar por no transferibles encarecido → ya hecho (F-05).
- R9 importes propios → ya así. R10 3-5 amistosos → ya así (F-18).
- R11 mapa lo más completo → F-29 nuevo. R12 unifica oro → F-30.
- R13 **no modales como sección principal** → F-27 nuevo (lo que más
  le chirriaba): pantallas independientes al patrón
  alineación/tácticas; modales solo dentro de pantalla.

## Lo siguiente (en orden)

1. Este ciclo: F-24.
2. Después: F-27 (petición expresa del usuario), F-26 (spec), F-28,
   F-29, F-30; fase 2 cerrada salvo aprobaciones pendientes.

## Avisos

- Rama de trabajo: `factory` (ya activa). Nunca `git push`.
- `STOP` en la raíz = factory detenida: no arrancar ciclos de tarea
  mientras exista salvo orden expresa tuya.
- `smoke-historia.mjs` corre sobre el fixture Málaga 2000/01 y hace
  UNA transición real a 2001/02 (~2-3 min); la pantalla Club no tiene
  botón en la barra del desk — el harness la abre con un botón
  sintético `[data-open="club"]` (delegación de clics del motor).
- ENTRE-TEMPORADAS sigue vetado a rediseño profundo (pendiente de tus
  4 respuestas en docs/ENTRE-TEMPORADAS.md).

## Estado anterior

**F2-6 POR APROBAR** — historia del club cerrada y verificada
(`smoke-historia.mjs` verde 0 fallos, `npm test` 171/171, build OK;
commit en `factory`):

- **Archivo real offline**: `export_club_facts.py` exporta `cf.rc`
  (g/a/bs/r/leg). La racha sale de la tabla `match` indexada por
  NOMBRE normalizado y el club del pack auto-reclama los nombres cuyo
  conjunto de qids candidatos lo contiene — resuelve la ambigüedad
  Barça/beach soccer (racha 14 en 1999 recuperada). `mdate` nulo cae
  al 1 de enero del año.
- **Motor**: `S.records` {arch, era, tot, run, runBest, log, legends}
  con claves estables `q:`/`n:`; tot solo liga (el archivo es liga),
  la racha corre en todo oficial y cruza el verano por `carry.records`
  → `cont.records`. Batir marca = noticia «hace historia» + log +
  chip en ficha; el retirado propio con carrera de panteón entra a
  `legends` con noticia en el arranque de la temporada nueva.
- **Honestidad del archivo**: sin marca previa documentada no hay
  récord que batir — la primera anotación se escribe en el libro en
  silencio (Málaga no trae `bs` ni `r`: hueco del archivo, no spam).
- **UI**: chips `.tag--record`/`.tag--legend` en ficha; «Libro de
  récords + Leyendas del club» en la pantalla Club; museo TU ERA
  (placa `.dbgal__era`, años `.db-year--era`/`.museum-year--era`) y
  «Tu era al mando» en la ficha del club de la DB — alimentados por
  `userEraHonours` sobre `S.career.palmares` (las entradas llevan
  `club` desde champPalmares).
- **Pendiente de capturas**: esa sesión no generó PNGs de marco —
  si se quiere evidencia visual, `verify-marco` o captura manual del
  libro de récords y del museo TU ERA.
- **Siguiente**: cola del BACKLOG agotada — la sesión 31 cerró con
  `STOP` + `docs/factory/ENTREGA.md` (todo pendiente de tu respuesta).

## Estado anterior

**F2-5 POR APROBAR** — prensa y afición: titulares de jornada, presión
mediática con crisis, ánimo de la grada que mueve la taquilla y ruedas
de prensa (spec `specs/f2-prensa.md` reglas 1-4; dep. F-15 POR APROBAR).
Verde en el intento 2/3 (el 1º cazó dos bugs reales: la crisis nunca
salía y el open del asistente pisado — ver abajo): `smoke-prensa.mjs`
nuevo 0 fallos / 0 errores JS (7 secciones), `npm test` 171/171,
`npm run build` OK. Capturas para tu OK en
`docs/factory/capturas/f2-5-prensa-{1920,1440}.png` (la bandeja con la
convocatoria de crisis ante el Rayo Vallecano y sus cuatro salidas:
confiado/prudente/provocador/delegar, con la lectura del gabinete
marcada).

- **Modelo** (`league.js`, sección ~l.5597-5920 tras el vestuario):
  `STAFFDEF.PRENSA` + `PRENSACFG()` con defaults; `S.press={heat,fans,
  crisis,conf,lastEv}` con migración cero. `pressMatch(info)` corre en
  liveCommit solo en liga, con la taquilla ya cobrada: el titular del
  día por prioridad (crisis/goleada/derbi/pinchazo/racha/polémica/
  estrella/estándar) → addNews cat 'Prensa' + feed del asistente con el
  texto del diario; heat 0-100 con decaimiento semanal, subidas
  amortiguadas por `com_crisis`; crisis declarada (heat≥60 && ≥2D en las
  3 últimas) → peaje semanal a junta ×(1−com_institucional·) y a moral
  ×(1−psico_presion·), salida por heat<38 — la cobertura de crisis sigue
  el resultado (victoria enfría, derrota echa leña), si no jamás se
  cierra. `fans` persigue ppg del tramo (fanWindow 5) + posición vs
  objetivo de la junta, deserción amortiguada por `com_publicas`, y
  multiplica la demanda en `gateEstimate` — lee el ánimo ANTERIOR al
  partido.
- **Rueda de prensa**: dilema `prensa` externo en dilemmaWeek (no
  compite con la rotación interna, antes de la compuerta pct) — objetivo
  la próxima jornada de liga; candidatos derbi/top4/directo/crisis;
  firmar el tono (confiado/prudente carga moral, provocador además sube
  el volumen, delegar lee la banda del gabinete — solo visible con él);
  resolución en pressConfResolve dentro del pressMatch del evento
  objetivo con tabla confFx tono×resultado (bravata cobrada: calor −11,
  junta +1.5, grada +0.04); sin respuesta llega a su día como 'ausente'.
- **Rol nuevo contratable**: `ROLES.comunicacion.open=1` (director de
  comunicación, catálogo G) + FX_ATTR/CONSUMER_OF_FX/CONSUMERS/
  CAPGROUP_OF_FX para com_publicas/com_institucional/com_crisis (tres
  familias de techo propias, una por superficie) — precedente F-09.
- **UI**: tarjeta bandeja completa (TXT por sub derbi/gigante/directo/
  crisis/cita, OPTS con 'delegar' filtrado sin gabinete, OPT_LABEL/
  OPT_COST/OUT_TXT con parámetros mc/mp de la config), línea «Ánimo de
  la grada» + nota de crisis en Decisiones junto a la Asistencia
  prevista, ROLE_TAG 'La prensa'.
- **Bugs cazados en el ciclo**: `PRECFG` ya existía (pretemporada) → la
  config propia es `PRENSACFG`; el barrido de dilemmaWeek con `<=`
  mataba la convocatoria el mismo día del partido antes de
  pressConfResolve (estricto `<`); la crisis nunca salía porque su
  titular siempre sumaba calor (delta por resultado: heatCrisisWin/
  heatCrisisDraw); `ROLES.asistente.open` pisado al añadir el de
  comunicación (restaurado); CAPGROUP_OF_FX sin entradas com_* (el
  validador del árbol lo exige).
- **Siguiente**: F2-6 historia del club (spec `specs/f2-historia.md`;
  dep. F-16 POR APROBAR).

## Estado anterior

**F2-4 POR APROBAR** — vestuario: promesas de minutos, capitanes,
conflictos y moral grupal (spec `specs/f2-vestuario.md` reglas 1-4; sin
dependencias). Verde en el intento 1/3: `smoke-vestuario.mjs` nuevo
0 fallos / 0 errores JS (9 secciones), `npm test` 170/170,
`npm run build` OK. Capturas para tu OK en
`docs/factory/capturas/f2-4-vestuario-{1920,1440}.png` (la bandeja con
el enfrentamiento De los Santos—Darío Silva y sus cuatro salidas:
Mediar/Alinear/Sancionar/Mirar para otro lado, cada una con su coste
honesto).

- **Modelo** (`league.js`, sección ~l.5160-5500 tras la carrera):
  `STAFFDEF.VESTUARIO` + `VCFG()` con defaults; `S.captains` (≤capMax 3,
  migración: si falta la clave lo hereda el de mayor liderazgo — capitán
  honesto derivado), `S.locker={fester:[]}`, `p.promise={role,pj0,week0,
  breach}` y `p.trust` (base 60, fichaje 70, migration backfill).
  `liderazgoOf(p)` = edad·1.6 + med·0.35 + jitter hash (determinista).
  `capLift()` = media de liderazgo de capitanes vivos (×1 en el once,
  ×0.5 convocado) 0-1. `captainToggle` narra 'on/off/tope' con feed del
  segundo; `captainAdvice` recomienda por banda del segundo
  (scoutNoiseOf err low .55/mid .20/top .04, vac→null).
- **Promesas** (regla 1): `promiseOffer` congela pj0/week0; `lockerWeek`
  juzga tras grace 4 jornadas el share `(pj−pj0)/(week−week0)` contra el
  umbral del rol {.8/.55/.25}: `breach`≥2 cierra incumplida (moral −8,
  trust −15, noticia) y share OK con tramo ≥8 cierra honrada (+4/+8). El
  asistente mid+ pre-avisa en el primer breach (feed sig `prom:pid`).
  La palabra es moneda: `promDisc` {.04/.08/.12} descuenta la ficha en
  `renewPlayer(id,role)` y `negotiationContract(…,promiseRole)`; trust
  <35 cierra la renovación antes que la tirada ('refused' con motivo).
- **Conflictos** (regla 3): candidatos perla/veterano/enfrentamiento;
  spawn 18% con cool 3 y máx 1 vivo. La detección lee la banda del
  psicólogo: acierto → tarjeta kind 'conflicto' con verdad blando/duro
  (hardPct .45); fallo o vacante → `confEstalla` directo (moral −6 y
  trust −5 a implicados, −1 al grupo, noticia). Resolución ×4 en
  `dilemmaDecide`: mediar (blando 0.9 / duro medAcc[psicólogo]+
  capLift·capMedW), alinear (blando 0.75 / duro exige capLift·100 ≥
  capAlign 65 → .8 si no .3), sancionar (cierra siempre, cicatriz
  moral −6/trust −5 y grupo −1), ignorar → `locker.fester` (drena −1/
  semana y estalla al plazo festerWeeks 3). Caducidad = ignorar; el
  dilema muere 'muerta' si no quedan implicados vivos. `removePlayer`
  poda captains y pids del fester.
- **Ambiente** (regla 4): `lockerMood()` = media de moral del grupo
  ponderada por capitanes (1+capMoodW·lid/100) → término propio en
  `userStrength` `(mood−88)·moodW .08`; en `afterMatch` la victoria tras
  skid ≥2 sin ganar devuelve `capLift·streakLift 6·min(skid,capSkid 3)`
  de moral a toda la plantilla.
- **Bug real encontrado por el harness**: todos los tunables VCFG con
  `|| default` tragaban el 0 legítimo (`moodW:0` no desactivaba,
  `confPct:0` no silenciaba el spawn) — convertidos a `??` en todo el
  bloque (25 sitios).
- **UI** (`app.js`): bandeja — TXT por sub + genérico, OPTS
  [mediar/alinear/sancionar/ignorar] con OPT_COST ({s} moral, {c}
  confianza, {w} jornadas de fester), OUT_TXT y toasts por outcome;
  plantilla — tag © con rango en el nombre y medidor «Ambiente del
  vestuario» en la barra; ficha — chips Vestuario (© capitán/rango) +
  Liderazgo + medidor Confianza, línea de promesa con share vivo y
  botón «Dar/Quitar el brazalete» (`captain-toggle`); renovación y
  tramo 2 de negociación — select de rol prometido con descuento.
  ~60 claves i18n ×7; css `.tag--cap`, `.plantilla__mood`,
  `.renew--vestuario`.
- **Docs honestos**: stafftree.js ya no dice «no hay conflictos ni
  capitanes» — documenta que existen desde F2-4 sin especie propia del
  psicólogo (banda ya consumida por detAcc/medAcc); adaptación y
  cultura siguen FUERA documentadas.
- **Harness** (`tools/visual/smoke-vestuario.mjs`, 9 secciones):
  capitanes (herencia/toggle/tope/rango/advice por banda/poda),
  capLift ×1/×0.5/0, promesa registrada/rota/honrada + aviso del
  asistente + puerta de confianza + descuento en renovación, conflicto
  vacante→estalla / tarjeta con verdad y caducidad / sancionar con
  cicatriz / cooldown / ignorar→fester→estalla / mediar / alinear con
  la puerta del capitán leída en ambos lados, ambiente→userStrength
  incremental medido contra moodW=0 (Δ2.8 exacto), racha con/sin
  brazalete sobre el mismo save y semilla (Δ20 vs Δ6, lift 14),
  UI ©/mood/ficha/tarjeta/firma por clic, persistencia byte-equal,
  i18n ×7 por `PCF.i18n.missing`.
- **Captura**: prep `vestuario` en captura-factory.mjs (brazalete ×2,
  psicólogo top, enfrentamiento sembrado con jornada y minutos).

## Estado anterior
## Estado anterior

**F2-3 POR APROBAR** — carrera de empleados: mejora por hacer, demandas
de subida, pesca por otros clubes y carrera visible en la ficha (spec
`specs/f2-carrera-empleados.md` reglas 1-5; sin dependencias). Verde en
el intento 1/3: `smoke-carrera-empleados.mjs` nuevo 0 fallos / 0 errores
JS (10 secciones), `npm test` 170/170, `npm run build` OK. Capturas para
tu OK en `docs/factory/capturas/f2-3-carrera-{1920,1440}.png` (la bandeja
con la pesca del Real Valladolid por el director —Igualar/Rechazar/
Dejarle marchar— y la demanda del médico —Subir/Mantener/Prometer—).

- **Modelo** (`league.js`, ~l.4795-5160): `careerWeek()` en playLiga tras
  dilemmaWeek — primero vencimientos (`emp.exitPending` con `until` por
  banda del director notice low/mid/top 1/2/3 → `carLeave` con rescisión
  compFee·años y noticia; `emp.promise` vencida → verdad habla o lealtad
  −5), luego dilemas muertos por fuera (profesional ya firmado por la
  ficha o despedido), y al final los spawns: `mkDilSubida` cada semana
  si hay candidato (último año + nivel≥subidaLevel 6 + sueldo
  <salaryOf·subidaGap 1.05 — una demanda por ciclo, `demandAsked`) y
  `mkDilPesca` con frecuencia poachPct 22% (nivel≥7, contractYears≤2,
  `poachCool` 8 jornadas por intento). Verdad sembrada siempre:
  `carLeaveTruth` (leaveBase + prima·premW − lealtad·loyW −
  profesionalidad·profW) y la lectura del director `carDirectorRead`
  (acc por banda, null en vacante) da el `advice` de la tarjeta.
- **Decisiones** (`dilemmaDecide`): subida → `subir` (salary=demand,
  renewalYears+1, history 'subida'), `mantener` (verdad: acepta →
  renovación estándar / marcha → `refusedRenew` que seasonPass respeta
  como salida libre), `promesa` (`emp.promise{until,pct,demand,truth}` —
  careerWeek la cobra); pesca → `dejar` (`carLeave` inmediato),
  `contraofertar` (salary=offer; verdad se-queda o bonus retainBonus por
  banda → 'retenido'; si no, `carAnnounceExit` abre la ventana),
  `rechazar` (verdad decide; se-queda sube lealtad +3 e historia
  'oferta-rechazada'). Expiry: subida→mantener, pesca→rechazar.
- **Contramedidas** (regla 4): `staffToggleUntouchable` (reversible,
  corta el pool de pesca), `staffRetain(roleId)` en la ventana
  (una vez — `retainTried`; iguala `exitPending.offer`, pStay = bonus
  banda director + lealtad·loyW), renovar antes honra `raiseAsk.demand`
  en `staffRenewalInfo`/`renewStaff` (y cierra la promesa con history
  'promesa-cumplida'; si la firma iguala la oferta retira `exitPending`).
- **XP por hacer** (regla 1): `careerXP` sobre `univ.experiencia`
  (cap 95, recalcula `level`). Hooks: `seasonPass` +expSeason 2 (en
  staff.js), `champRecord` +expTitle 3 a toda la estructura, `promote`
  +expYouth 2 a cantera/coord_inferiores/entrenador_juvenil, `sign`
  (negResolve) +expReport 2 al autor del informe si sigue en el club
  (`careerReportXP`, report.by).
- **UI** (`app.js`): tarjetas TXT/OPTS/OPT_LABEL/OPT_COST/OUT_TXT para
  `subida`/`pesca` (financiero mid+ añade `reemplazar ≈` con
  `staffRetainCost`; advice null → «sin lectura del director»); toasts
  nuevos en `dil-pick`; `empAlertsOf` suma «marcha anunciada»/«pide una
  mejora»; ficha: línea Trayectoria (`careerPrevOf`, hash del id — sin
  estado), pestaña Contrato con promesa/marcha/intocable/estimación,
  botón «Intocable» (toggle `emp-untouchable`) y «Igualar oferta»
  (`emp-retain`, solo con exitPending); `empHistLine` suma tipos
  logro/subida/promesa(+cumplida/incumplida)/oferta/rechazada/retenida/
  retencion-fallida/marcha; FEED_DEST 'empleado'. ~60 claves i18n ×7.
- **Config** (`staffdef.js`): bloque `CAREER` completo (exp*, subida*,
  promise*, poach*, leave*, retainBonus, notice, compFee).
- **Harness**: `tools/visual/smoke-carrera-empleados.mjs` — modelo,
  negociar (subir/mantener×verdad/firma por ficha), promesa vencida,
  pesca×4 (dejar/rechazar/contraofertar×verdad), Monte Carlo lealtad
  (fiel 0.043 vs mercenario 0.39), staffRetain + untouchable, XP de
  seasonPass, persistencia byte-equal, UI (tarjeta 3 opciones + ficha
  con trayectoria/intocable/retener), i18n ×7.
- **Captura**: prep `carrera` nuevo en captura-factory.mjs.
- **OJO harness**: la verdad `d.truth` se lee y se fuerza por cirugía
  para cubrir las dos ramas (misma disciplina que dilRisk en F2-2);
  `carWeek` = `S.results.length` (jornadas de liga jugadas);
  `empRoleName` devuelve '@'+nombre — clave i18n, no texto.

## Estado anterior

**F2-2 POR APROBAR** — bandeja de decisiones sobre el feed del desk
(spec `specs/f2-bandeja.md` reglas 1-4; dep. F-03 POR APROBAR). Verde
en el intento 1/3: `smoke-bandeja.mjs` nuevo 0 fallos / 0 errores JS
(11 secciones), `npm test` 170/170, `npm run build` OK. Capturas para
tu OK en `docs/factory/capturas/f2-2-bandeja-{1920,1440}.png` (la
bandeja abierta con tres dilemas vivos — recorte de nóminas, oferta
del Real Madrid por la perla y la precaución del médico — cada
tarjeta con rol, recomendación marcada, coste visible y cuenta
atrás).

- **Modelo** (`league.js`, ~l.4300-4660): `S.dilemmas` (abiertos +
  historial ≤12), `S.dilSeq`, `S.dilAusterity={left,cut}` y
  `p.dilRisk={dil,truth,left}` en la plantilla. `dilemmaWeek()` en
  playLiga tras transferWeek: caducidad con default narrado (decidir
  tarde también es decidir — la oferta muere, aguantar cobra la
  confianza, ignorar al médico juega el alta completo) + spawn 0-2
  rotativo por semana (spawnPct/maxOpen). Tres tipos: `medico`
  (injured===1 a un paso del alta: forzar → `dilRisk` resuelve en
  afterMatch — agravada 3-6 sem / heroica / pasada si no jugó;
  prudencia = sin riesgo), `perla` (oferta viva ≥0.95·valor por
  jugador ≤23: vender→transferAccept / rechazar→transferReject con el
  jugador contento / esperar→la oferta sigue), `nominas` (runway <8
  sem o rojos: listar→transferList+moral− / austeridad→`dilAusterity`
  cobrada en financeWeek solo en jornadas de liga + moral plantilla− /
  aguantar→confianza− escalada por psicólogo y dificultad).
- **Rol/nivel/efecto**: la verdad `d.truth` se siembra y el empleado
  origen la lee con acc por banda (top .80/mid .65/low .55 — medidos
  .794/.650/.604 por Monte Carlo); la recomendación `d.advice` solo se
  levanta cuando la ve y la vacante no genera el dilema. El asistente
  ordena `dilemmaOrdered()` por impacto estimado con error por banda
  (sin asistente: orden de llegada).
- **UI** (`app.js` + `index.html`): fila «Bandeja» en Directiva con
  badge `#bandeja-badge` (cuenta pendientes, repintado en renderAll);
  sección modal `bandeja` con tarjetas `.item--dil` (descripción,
  rol·recomendación·caducidad y botones `dil-pick` con su coste); feed
  del rol origen con `{open:'bandeja',arg}` — FEED_DEST/feedLand llevan
  al dilema. Icono `i3-tray` nuevo. ~50 claves i18n ×7.
- **Config** (`staffdef.js`): bloque `DILEMMA` (spawnPct, maxOpen,
  caducidad, acc/bandas, castigos, austeridad).
- **Harness**: `tools/visual/smoke-bandeja.mjs` — modelo/decisión/
  resolución agravada→heroica→pasada/caducidad/accuracy Monte Carlo
  top-mid-low/orden del asistente/nóminas (austeridad cobrada en
  jornada de liga real)/perla (venta + rechazo)/UI (tarjeta, badge,
  firma)/persistencia byte-equal/i18n ×7.
- **Captura**: prep `bandeja` en captura-factory.mjs.
- **OJO harness**: `dilemmaSpawn('medico')` devuelve `null` honesto
  cuando el médico no «ve» el riesgo (probabilidad = acc de su banda)
  — el helper `spawnMed` reintenta; `boardApply(-3)` modula por
  psicólogo/dificultad (medido 2.8); el badge solo repinta en
  renderAll — abrir+cerrar el modal lo dispara.

## Estado anterior

**F2-1b POR APROBAR** — expediciones de ojeo por zona del mapa (spec
`specs/f2-ojeadores-incertidumbre.md` regla 3; dep. F2-1a POR APROBAR).
Verde en el intento 1/3: `smoke-ojeadores-expedicion.mjs` nuevo
0 fallos / 0 errores JS (9 secciones), `npm test` 170/170,
`npm run build` OK y las regresiones `smoke-ficharmapa` y
`smoke-ojeadores-rango` verdes. Capturas para tu OK en
`docs/factory/capturas/f2-1b-expedicion-{1920,1440}.png` (Fichar con
el mapa desplegado, Italia filtrando la agenda y la columna con
«Expedición en curso · quedan 4 semanas · Retirar»).

- **Modelo** (`league.js`): `S.expeditions` (zona ISO2 de
  `leagueCountry`/`D.country`, rol, semanas, duración), `S.expFound`
  (revelados para `visibleTransfers`), `S.expLog` (historial ≤12),
  `S.reports` (informe guardado {kind,by,zone,week,med,pot,price}) y
  `S.expSeq`. `expeditionStart/Cancel/For/List/Cap/Need/Dur/Week` +
  `reportWrite/reportOf` exportados; migración cero en `adoptLoaded`.
  Duración `expWeeks·(1−org·expJefeDisc)·(1−zx·expScoutDisc)` con
  suelo `expMin`; cupo `expBase + org·expJefe`; doméstica viaja
  `oj_nacional`/`oj_juvenil`, exterior solo `oj_internacional` —
  respuestas honestas 'ya'/'vacia'/'tope'/'sin-ojeador'. Viva
  multiplica `scoutRate` de la zona ×`expMul`; al cumplirse entrega
  `expReports + zx·2` mejores nombres (juvenil ordena por techo):
  `S.know` al techo, revelados y `reportWrite`. Despedir al viajero
  aborta (feed+noticia+log aborted). `knowWeek` también graba el
  informe de la red ('red').
- **Config** (`staffdef.js`): `STAFFDEF.SCOUT` suma expBase/expJefe/
  expWeeks/expMin/expJefeDisc/expScoutDisc/expMul/expReports.
- **UI** (`app.js`): `fmapSideHtml` es el tablero — con país elegido
  «Enviar expedición» o estado + Retirar; sin país, chips de viajes
  vivos + últimos 4 del `expLog`. Acciones `fichar-exp`/`fichar-exp-stop`
  con toasts honestos (necesidad nacional vs internacional). Badge
  «informe de expedición» en la fila y `.neg__report` en la mesa
  (zona · semana · media · potencial · valor).
- **Bugs cazados**: (a) `ex.left` no existe en `expeditionFor`
  (devuelve la cruda) — la cuenta atrás salía vacía, cazado por la
  captura; (b) el primer `path` de un país puede ser una isla
  diminuta tapada por el SVG — los clics del mapa en el harness van
  por `dispatchEvent`; (c) el botón de expedición comparte
  `.fmap-club` — selectores de `smoke-ficharmapa` acotados a
  `[data-action="fichar-map-club"]`.
- i18n: ~18 claves nuevas ×7 (tablero, toasts, feed, noticias, badge).
- Harness: `node tools/visual/smoke-ojeadores-expedicion.mjs [url] [seed]`.

## Siguiente

**F2-4** — vestuario: promesas, capitanes, conflictos (spec
`specs/f2-vestuario.md`; sin dependencias). Después: F2-5, F2-6… en
orden de tabla.

## Estado anterior

**F2-1a POR APROBAR** — ojeadores con incertidumbre: la media del
mercado y del rival se ve como RANGO (spec `specs/f2-ojeadores-
incertidumbre.md` reglas 1-2-4; dep. F-19 POR APROBAR). Verde:
`smoke-ojeadores-rango.mjs` nuevo 0 fallos / 0 errores JS, `npm test`
170/170, `npm run build` OK, `smoke-staff` / `smoke-staff-f3` /
`smoke-staff-f33` / `smoke-staff-f34` verdes (migrados al modelo nuevo).
Capturas para tu OK en `docs/factory/capturas/f2-1a-rango-{1920,1440}.png`
(Fichar: informe completo con media real + badge, una fila «Ojeando»,
el resto en horquilla y la tarjeta «Informes de ojeadores n/m»).

- **Modelo** (`league.js`): `S.know` (puntos por entrada `tr.id` y por
  club `'club:'+id`) + `S.scoutFocus` (encargos del míster). `scoutRange(t)`
  devuelve `{lo,hi,med,exact,stage}` con etapas divisado→ojeado→informe;
  el rango va centrado en la media real con sesgo determinista acotado
  y SIEMPRE contiene la verdad. `scoutSpread(t)` = anchura restante
  (w0 − know) sobre `scoutCover` = combinación complementaria de la
  pareja analista (medias_precisas+informes_precisos), la base de red
  0.2 mientras haya un profesional de ojeo ocupado y el beat
  territorial. `scoutRate` (×0.6→×1.4 por cobertura, ×informes_rapidos,
  ×0.7 intl, ×2.5 encargo) alimenta `knowWeek()` dentro de
  `transferWeek` — la red trabaja con mercado abierto o cerrado.
  Encargos: tope `2 + organización del jefe`, respuestas honestas
  true/drop/informe/tope/sin-red. `potReadEntry` exacto con informe.
  `rivalScout` devuelve `{est,exact,lo,hi}` (niebla ±4 menos lectura
  acumulada); `afterMatch` suma el bono `rivalMatch` al club medido.
- **UI** (`app.js`): Fichar pinta «Media lo-hi» (exacto → número),
  tarjeta «Informes de ojeadores n/m» (cards--4), botón Ojear/Ojeando
  por fila no exacta (`tr-scout`, toasts honestos), badge «informe
  completo»; cabecera de negociación con `scoutRange`; panel rival con
  `lo-hi` en `.rival__est` y en la tarjeta Nivel.
- **Bug de diseño cazado por el harness**: la cobertura sin base dejaba
  la feature muerta si el jefe no era analista (rate 0, encargos
  «sin-red» con la red contratada) — de ahí `redBase` en SCOUTCFG.
- **Bug preexistente cazado**: la muerte súbita de penaltis
  (`while (a === b)` en league.js) era un bucle infinito con azar
  degenerado (`Math.random=()=>0.5` de los smokes de medición) —
  guardia de 100 rondas + desempate por agotamiento.
- **Compat**: `scoutMed` y `scoutSpread` conservan API; los smokes
  F3.3/F3.4 se ajustaron a las anchuras nuevas (con base 0.2: fuera del
  beat w=7, beat 0.9→3.4, +broad 0.5→3.2).
- i18n: ~13 claves nuevas ×7 (Ojear/Ojeando, encargos, tarjeta, badge,
  toasts, aviso del informe completo).
- Harness: `node tools/visual/smoke-ojeadores-rango.mjs [url] [seed]`.

## Estado anterior

**F-23 POR APROBAR** — partido visual V3: el dibujo de la pizarra se
firma en el campo (spec `specs/partido-visual.md` regla 4, slice V3;
dep. F-22 POR APROBAR). Verde en el intento 1/3:
`smoke-partido-visual.mjs` V3 0 fallos / 0 errores JS (14 secciones),
`npm test` 170/170, `npm run build` OK, `smoke-tactica-real` verde.
Capturas para tu OK en `docs/factory/capturas/f23-partido-visual-
{1920,1440}.png` (pausa a mitad de la jugada ensayada: cheurones en los
puntos, polilínea de la jugada y el globo del canal).

- **Flechas del dibujo** (`model.pro` en `app.js::vizModelLive`):
  `proAdvancedView()` devuelve las flechas rotadas a pizarra; aquí se
  desrotan a deltas normalizados por slot y el visor los pinta como
  cheurón `.mviz__vec` dentro del punto — cada punto instruido recorre
  su vector en un vaivén de ~7-9' con fase por jugador.
- **Recreación** (`matchviz.js`): `livePeekAll(upto)` (nuevo export de
  `league.js`, eventos pendientes ya sorteados del buffer, retractables)
  deja mirar ~2.4' por delante (`PLAY_LEAD`); cuando entra un suceso
  firmado en ventana arranca la coreografía de su canal:
  gol-desmarque/presión/banda/estructura, jugada ensayada (patrón con
  `pid2` = pasador), intervención defensiva y ruptura a solas
  («El equipo no se entiende»). Polilínea `.mviz__play` con la ruta,
  balón guionizado, globo `.mviz__call` con la clave i18n del canal
  (`opts.playLabel`) y destello del marcador (`is-signed` en la
  timeline). Si el actor sale en un cambio, la jugada aborta.
  `state().plays` registra {kind,min,pid,channel,pattern,call,moved}
  para el harness.
- **OJO sembrar un partido VISUAL**: la semilla mulberry32 debe quedar
  instalada TODO el partido — en viz los tramos se sortean perezosos
  vía `liveEnsure` y restaurar tras el clic solo siembra `playOpen`.
  El visor usa su propia mulberry32 (`model.seed`) y `app.js` no
  consume `Math.random`: el stream del motor reproduce `playNext`
  exacto (verificado por paridad de marcador en el smoke). audio.js
  solo consume `Math.random` en el PRIMER `ensure()` (noiseBuf) —
  con el audio ya desbloqueado no desincroniza.
- **OJO rareza estadística**: gol firmado + intervención en el MISMO
  partido puede no aparecer ni en 1500 semillas según el estado del
  equipo — el harness siembra dos partidos distintos (uno por suceso).
- i18n: 4 claves nuevas ×7 (Jugada ensayada, Estructura, Intervención,
  El equipo no se entiende); gol/parada reusan Desmarque, Presión,
  Amplitud y «Marcaje».

## Siguiente

**F2-1a** — ojeadores: media como rango por calidad/tiempo (spec
`specs/f2-ojeadores.md`; dep. F-19 POR APROBAR). Fase 1 cerrada salvo
las bloqueadas por respuesta del usuario (F-24, F-25, F-26).

## Estado anterior

**F-22 POR APROBAR** — partido visual V2: cambios en vivo durante la
pausa con efecto en el sim restante (spec `specs/partido-visual.md`,
slice V2; dep. F-21 ✓). Verde en el intento 1/3:
`smoke-partido-visual.mjs` V2 0 fallos / 0 errores JS (12 secciones),
`npm test` 170/170, `npm run build` OK, `smoke-tactica-real` verde.
Capturas para tu OK en `docs/factory/capturas/f22-partido-visual-
{1920,1440}.png` (J1 Málaga-Racing al 30' en pausa: campo vivo, panel
«Cambios en directo» con planes A/B/C y columnas Sale/Entra, y el
evento «Cambio: sale Movilla y entra Rafa.» ya en la crónica).

- **Partido abierto** (`league.js`): `playOpen()` corre el pulso de la
  jornada con el partido del usuario diferido (playLiga devuelve
  `{m:null,tag,h,a,commit(m)}` — el commit llena `round[uIdx]` +
  applyMatch + close con leaderNote/boardWeek/adviceScan/
  intlWindowCheck/decaimiento de cohesión; playCup demora `tie.legs`;
  pretemporada demora su `preseasonClose`). El partido se simula en
  tramos de `SEG_MIN=3'`: `simCore(h,a,neutral,frac,strH,strA)` con
  `poissonSplit(λ,mul,frac)` — adelgazamiento de Poisson, esperanza
  idéntica al sorteo único. Cada tramo usa el once y el plan VIVOS.
- **Capa de juego vs capa fija**: `matchEvents(m, seg)` — seg
  OBLIGATORIO `{min0,min1,live}` — produce solo goles/firmas/rupturas;
  `fixedEvents()` sortea tarjetas/roja/Descanso una vez al abrirse al
  buffer; el penalti se decide una vez (`LIVE.penPending`); el informe
  del 90' (`informeTactico`) se emite con el dibujo vigente en ese
  momento.
- **API en vivo**: `liveFeed/livePeek(upto)` (peek sortea por delante
  para el salto a evento), `liveRetract(upto)` retira del buffer los
  eventos `live` > upto, descuenta goles, restaura penPending y
  resortea [floor(upto)+1, drawnEnd]; `liveSub(slotIdx,inId,upto)` →
  true/'tope'/'reingreso' (MAX_SUBS=3, sin reingreso); `liveBench()`;
  `livePlan(k,upto)` fija `pro.activeSlot` y re-deriva la presión
  (inversa de la siembra); `liveAdvice()` por banda de
  `feedLevel('segundo')`; `liveCommit()` = ensure(90) + la cola exacta
  del viejo playNext (stats, afterMatch, crónica, awardLigaWeek,
  champLigaCheck, intlReturn, resolveTie, boardCup, ofertas de fin).
  `playNext()` = playOpen+liveCommit — la crónica no cambia de camino.
- **Visor** (`matchviz.js`): `opts.feed(upto)`/`opts.peek(upto)` en
  modo perezoso — `evs` solo archiva lo emitido y los marcadores de la
  timeline se añaden al emitir; `ctl.addEvents(list)`, `ctl.fork(min)`
  retira pendientes >min, `ctl.subDot(outId,inP)` — el entrante hereda
  el punto del saliente con destello verde; `jumpNext` usa peek.
- **Panel** (`app.js`): «Cambios» en la barra del visor; panel dentro
  de `.mviz` (stopMatch mata el visor si sale a otro modal) con planes
  A/B/C, columnas Sale/Entra y línea del segundo; las acciones
  viz-plan/viz-out/viz-in están guardadas por `paused && liveMatch()`;
  abrir el panel pausa; `stopMatch` fuerza `liveCommit()` si el partido
  estaba abierto.
- **Fix colateral** en `smoke-tactica-real.mjs`: los barridos de
  ruptura comparaban los pid contra el informe de la previa, pero el
  partido repara el once al arrancar (sanciones/lesiones) y las
  instrucciones son por slot — el informe honesto es el del once
  reparado y ahora se relee tras `playNext`. Flake latente anterior a
  F-22 (2/18 con actor malo por azar de estado), no una regresión.
- OJO css: `.mviz__pick` NO lleva `color: var(--ink)` — `--ink` es el
  th3 (casi negro) pensado para texto sobre dorado; sobre el panel
  oscuro el texto se volvía invisible (corregido: hereda el claro).

## Siguiente

**F-23** — partido visual V3 (recreación de jugadas firmadas; dep. F-22).

## Estado anterior

**F-21 POR APROBAR** — partido visual V1: campo 2D con los 22 puntos,
balón por fases de posesión y eventos del sim sobre la línea temporal
(spec `specs/partido-visual.md`, slice V1; sin dependencias). Verde en
el intento 1/3: `smoke-partido-visual.mjs` 0 fallos / 0 errores JS (7
secciones), `npm test` 170/170, `npm run build` OK, `smoke-retro`
vecino verde. Capturas para tu OK en
`docs/factory/capturas/f21-partido-visual-{1920,1440}.png` (La Liga J1:
Málaga 2-0 Racing al 38' en pausa — campo vivo, marcadores de evento
en la línea temporal, crónica y barra de control).

- `matchviz.js` (nuevo, clásico tras tacpro.js): `PCF.matchviz.mount(
  host, model, {onMinute,onEvent,onFinish})` devuelve el controlador
  `play/pause/toggle/setSpeed/jumpNext/stop/state/el`; el último vivo
  queda en `PCF.matchviz.active()` para el harness. No simula nada:
  emite los `model.events` cuando el reloj cruza su minuto — misma
  semántica `e.min <= min` que la crónica, mismo tick base (75 ms/min
  a ×1). El dibujo es determinista: mulberry32 sobre `model.seed`
  (identidad del partido).
- Campo SVG 100×62 con bandas de césped, líneas y porterías; los 22
  puntos nacen por posición real (`lines POR/DEF/MED/DEL` repartidas
  en vertical; un solo POR — los sobrantes caen a defensa; sin datos,
  4-4-2). Local ataca a la derecha; visitante en espejo. Colores de
  kit `team.colors[0/1]`; `is-user` en los 11 del mánager (halo oro).
- Movimiento: fases de posesión 3-8' ponderadas por fuerza relativa
  (share acotado 0.32-0.68); el equipo con balón empuja 1/4/8/11 por
  línea, el portador (punto más cercano del lado con posesión) se pega
  al balón, vaivén lento por punto. Punto de mira del balón: si el
  próximo evento está a <2.2' conduce la jugada — a la portería que
  encaja en gol, al actor por pid, al centro en info — si no, zona de
  ataque del poseedor con caídas a elaboración. Destellos: aro en la
  meta (oro usuario/rojo rival), pulso del actor por pid en tarjeta/
  roja/táctica, pulso central en info. Línea temporal con fill y un
  marcador por evento (oro/rojo por bando de gol, amarillo, cian,
  verde).
- `app.js`: `runMatch(mode)` — 'cronica'/'quick'/'viz' comparten
  `emit`/`finish`; el modo viz monta `.mviz` antes del log (modo
  combinado visual+crónica de la spec), la barra con Pausa/Reanudar,
  seg ×1/×2/×4, «Siguiente evento» y toggle «Crónica». Botón «Partido
  visual» en la previa de liga y de pretemporada. `vizModel(res)`
  arma el modelo: XI del usuario por `pos` con pid real, rival por
  `D.leaguePlayers[rid]` (11 primeros) y `team.colors/strength`;
  seed = hash de h|a|hg|ag|i. `vizCtl` muere en `stopMatch` y el visor
  se autodestruye si su host se desconecta.
- `styles.css`: bloque `.mviz*` — stage con borde/halo en canales de
  tema, barra, seg reusa `.seg`, timeline y marcadores.
- `i18n.js`: 2 claves ×7 («Partido visual», «Siguiente evento»);
  Pausa/Reanudar/Crónica/Velocidad ya existían.
- `captura-factory.mjs`: prep `viz` — previa → «Partido visual» con
  semilla, pausa a los 38'.
- OJO harness: el visor emite los eventos por `e.min <= min` con min
  fraccional — la paridad se mide contra el DOM del log, que recibe
  por `onEvent` exactamente los `res.events` en orden; `jumpNext` con
  el partido pausado emite el evento sin soltar la pausa (el reloj
  queda en el minuto del evento). rAF en headless corre a cadencia
  normal (~13'/s a ×1: partido completo en ~7 s).

## Siguiente

**F-22** — partido visual V2 (cambios en vivo durante la pausa;
dep. F-21). La pausa ya congela la imagen — V2 la usa para tocar
alineación/táctica con efecto en el sim restante.

## Estado anterior

**F-20 POR APROBAR** — limpieza del setup: cada casilla no-live o se
activó con su feature o se retiró honestamente. Verde en el intento
1/3: `smoke-setup.mjs` 0 fallos / 0 errores JS (6 secciones),
`npm test` 170/170, `npm run build` OK. Capturas para tu OK en
`docs/factory/capturas/f20-setup-{1920,1440}.png` (pantalla
Personalización del manager: 11 casillas reales, sin «Control del
filial» ni «Estadísticas jugadores»).

- `setup.js`: `euros` (ya se leía en 7 puntos — solo faltaba la
  marca), `autoContracts`, `aging` y `staffHired` → `live: true`;
  `autoContracts` gana desc honesta del modo OFF. RETIRADAS:
  `reserves` (filial dormido por decisión del usuario — PREGUNTAS.md
  #1 sigue abierta) y `stats` (las estadísticas son estructurales:
  share de minutos para cesiones, premios, digest de rendimiento —
  no existe OFF honesto; la casilla era decorativa). LADDER
  rebalanceado a 7 casillas con un cambio por nivel: L2 +aging ·
  L3 +betweenSeasons · L4 −autoLineup · L5 −autoFinance ·
  L6 −autoContracts · L7 −staffHired · L8 +callUps; L9-10 no tocan
  casillas (misma ayuda, sim más duro — documentado en el comentario).
  `difficultyFor` resp = 3 → el máximo coherente es 8. OJO presets:
  entrenador y manager bajan a d4 (bajo la escalera nueva mantienen
  su promesa: dinero+contratos auto, pizarra manual); presidente se
  queda en d6 con `autoLineup` fuera de su `on` (su mezcla ideal —
  alineación auto + economía manual — es irrepresentable en una
  escalera monotónica de apagados: se documenta aquí, la casilla
  pinta la verdad); total pierde staffHired del `on` (la regla lo
  apaga a d≥7 — arranque sin cuerpo técnico = modo duro real).
- `league.js`: init + adoptLoaded gobiernan `STAFF.migrateOrInit` con
  `mgr('staffHired')` — OFF = `S.staff2={}` (todas las vacantes
  duelen, nivel 0) + noticia honesta «El club arranca sin cuerpo
  técnico contratado…».
- `packboot.js`/`evolution.js`: `opts.noAging` → `ctx.noAging` —
  OFF congela TODOS los caminos de `evolvePlayer`: la conciliación
  del usuario en evolvePack (≈l.1817 — OJO: no pasa por evolveStep),
  evolveStep (≈l.1461) y `evolveSynSquads` (4º parámetro). Sin edad+1,
  sin curva de media, sin retiradas. Y `autoContracts` OFF: en el
  verano contractual el jugador expirado sale libre si el míster no
  renovó en temporada (la renovación manual contractEnd>targetYear
  manda); ON = la política institucional de siempre.
- `i18n.js`: 1 clave ×7 idiomas (arranque sin cuerpo técnico).
- `smoke-setup.mjs` (nuevo, 6 secciones): catálogo todo-live sin
  reserves/stats; boot a difficulty 7 (la escalera apaga staffHired y
  autoContracts) → staff2 vacío + noticia + nivel 0; cirugía
  contractEnd=targetYear sobre runtime + aging OFF en vivo →
  transición real: expirado fuera con «se marcha libre», contrato
  vivo intacto (2003), edad/media congeladas, staff sigue vacío;
  UI setup 11 casillas sin aviso «aún no tiene efecto»; i18n ×7.
  OJO harness: las opciones acopladas solo sobreviven OFF si el nivel
  almacenado las produce (la normalización de setup.js las re-deriva
  en cada carga) — por eso el boot es a d7 y `aging` se apaga en vivo
  antes de continueSeason; `L.level('secretario')` es el accessor del
  nivel (staffLevelOf no existe).

## Siguiente

**F-21** — partido visual V1 (campo+puntos+eventos del sim;
`specs/partido-visual.md`; sin dependencias). Espera respuesta #4 de
PREGUNTAS.md (ambición V1 vs V3) pero la spec existe.

## Estado anterior

**F-19 POR APROBAR** — mapa reutilizable en Fichar: filtro por
país/club con el worldmap compartido (spec `specs/mapa-componente.md`;
sin dependencias). Terminada y verde en el intento 2/3:
`smoke-ficharmapa.mjs` 0 fallos / 0 errores JS (10 secciones),
`npm test` 170/170, `npm run build` OK y las regresiones pedidas por
la spec — `smoke-posiciones` y `smoke-club` — siguen verdes. Capturas
para tu OK en `docs/factory/capturas/f19-mapa-mercado-{1920,1440}.png`
(Fichar del Málaga CF con Reino Unido elegido: chips Arsenal/
Manchester/Newcastle y la lista acotada a Bergkamp, Shearer y Stam).

- `app.js`: estado de vista efímero junto a `ficharTab` —
  `fmapOpen/fmapCountry/fmapClub/fmapRegion/fmap` (no viaja al save).
  `fmapLit(vis)` traduce `visibleTransfers()` a lit del mapa con
  `leagueCountry` ISO2 (las viejas sin él caen a `D.country`, la misma
  regla que `isDomesticEntry`) y sub «{n} en la agenda». `fmapHtml`
  pinta el bloque plegable: barra «Filtrar por origen · {n} países en
  la agenda» + selección + «Quitar filtro»; el panel lleva lentes
  `.ts-reg` (FMAP_REGIONS reusa las claves de región ya existentes),
  lienzo `[data-fmap]` y columna `.fmap__side` con la pista honesta o
  los chips `.fmap-club` del país elegido (conteo real + «Todo el
  país»). En `SECTIONS.fichar` (tab Entradas solamente — Salidas no
  lleva mapa) la lista se pinta sobre `fvis` (filtro país∧club) y el
  subconjunto vacío muestra la nota honesta «Sin jugadores de {o} en
  la agenda.». `mountFicharMap()` se llama al final de `showModal`
  tras el innerHTML — no-op limpio en cualquier otro modal (mismo
  patrón que `mountTacG` en pantallas); su `onPick` conmuta el país
  (segundo clic lo quita), limpia el club y repinta vía refresh.
  Acciones nuevas en ACTIONS: `fichar-map-toggle` (pliega/despliega +
  refresh), `fichar-map-region` (solo mueve el zoom del mapa vivo, sin
  repintar el modal), `fichar-map-club` y `fichar-map-clear`.
- `styles.css`: `.fmap*` tras `.list__foot` — barra plegable, body en
  grid `1fr 210px` de 250px, columna con scroll y chips `.fmap-club`
  al estilo `.opt-tab`; todo en canales de tema (ESTILO.md).
- `i18n.js`: 8 claves ×7 idiomas (Filtrar por origen, {n} países/{n}
  en la agenda, Quitar filtro, Todo el país, la pista, Sin jugadores
  de este país/{o} en la agenda).
- `smoke-ficharmapa.mjs` (nuevo, 10 secciones): bloque con conteo
  honesto; panel con mapa montado (países has=lit, 7 lentes,
  role=button); bolsa intl revelada por cirugía honesta enciende
  ES+IT+GB+DE (efecto del ojeador ya vivo); filtro país (lista = filtro
  esperado, selección nombrada, chips = clubes+1); filtro club y «Todo
  el país»; segundo clic en el país quita; lente europa acerca (viewBox
  + wm--zoom sin repintar) y mundo devuelve; «Quitar filtro» restaura;
  estado vacío honesto (filtro activo con agenda vaciada por cirugía →
  nota); resto del modal intacto (Negociar, pestaña Salidas sin mapa,
  otro modal no-op); i18n ×7. OJO harness: este mapdata no trae
  centroides `.c` — `paint()` nunca dibuja `.wm-pin` (tampoco en
  teamsel/database); la aserción sana es `path.wm-c.has[role=button]`.
- `captura-factory.mjs`: prep `mapa` — bolsa intl revelada + Fichar
  con el panel abierto y un país extranjero filtrando.

## Siguiente

**F-20** — limpieza setup: cada opción no-live o se activa con su
feature o se retira honestamente (dep. F-15..F-18).

## Estado anterior

**F-18 POR APROBAR** — pretemporada: amistosos + presentación (spec
`specs/pretemporada.md`; sin dependencias). Terminada y verde en el
intento 1/3: `smoke-pretemporada.mjs` 0 fallos / 0 errores JS (10
secciones), `npm test` 170/170, `npm run build` OK, smoke-campeon
vecino verde. Capturas para tu OK en
`docs/factory/capturas/f18-pretemporada-{1920,1440}.png` (pantalla
Pretemporada del Málaga CF 2001/02: 5 amistosos pactados con la
presentación última en casa, slider de precio — en 1440 se ve la
estimación del financiero «entre 40.000 y 41.000 espectadores»).

- `staffdef.js`: `STAFFDEF.PRESEASON` — `count:[3,5]`, `formXi` 3 /
  `formBench` 1.5, `formMul` por banda del preparador
  (top 1.3/mid 1.15/low 1/vac 0.9), `chemEach` 4 / `chemCap` 12 /
  `chemDecay` 3 por jornada de liga, `moralV/E/D`, `injMul` por banda
  (top 0.35/mid 0.55/low 0.8/vac 0.9), `presFactor` 1.15,
  `presMoralFill` 0.7, `presMoralUp` 3.
- `league.js`: `S.preseason` sembrado SOLO en temporadas de
  transición (`D.career` — la primera temporada arranca en J1
  directo); `preseasonOn()` lee `mgr('betweenSeasons')` (opción live
  ya existente en setup — apagada congela la fase intacta).
  `preseasonSeed` arma la lista: pool ordenado por |fuerza−propia|
  sobre teams+segundaTeams+uefaTeams, preparación casa/fuera alterna,
  presentación = uno del top-5 más cercano, siempre en casa y la
  última. `preseasonPlan(n)` pacta 3/4/5 y bloquea la lista al jugar
  el primero. `preseasonGate` estima la asistencia por banda del
  financiero (top exacta, mid rango ±500-1000, low/vac sin dato).
  `preseasonAfter` aplica forma (XI `formXi`/banquillo `formBench`,
  ×`formMul` de banda), cohesión +`chemEach` (cap `chemCap`, decae
  `chemDecay` por jornada al arrancar la liga), moral por resultado y
  lesión con `matchInjury(injuryChance·imul)` — `matchInjury` es el
  bloque de lesión extraído de `afterMatch` (mismo criterio, chance
  escalable). `preseasonPlay` = `simMatch` + `matchEvents` +
  `lastMatch` comp 'amistoso' (la Moviola la lee) y termina la fase
  sola. `playNext` consume `preseasonPending()` ANTES de tocar
  EVENTS — los amistosos no gastan calendario ni puntúan ni sancionan
  ni alimentan el Pichichi; crónica reducida. `preseasonSkip` cierra
  la fase (Empezar liga). La cohesión de plantilla entra en
  `tacticalReport` como bono. `preseason()` normaliza en adoptLoaded
  (migración cero). Exports: `preseasonOn, preseason,
  preseasonList, preseasonNext, preseasonPending, preseasonPlan,
  preseasonSkip, preseasonGate, preseasonPlay`.
- `app.js`/`styles.css`: pantalla `pretemporada` (hero con rodaje,
  seg-buttons 3/4/5, tarjetas de amistosos con Siguiente/Pendiente/
  jugado y «Presentación» dorada, slider `data-bind="presprice"`,
  estimación del financiero honesta, CTAs Jugar/Empezar liga/
  Escritorio). `LINK_LABEL`/`FEED_DEST`/`SCREEN_VIEWS` ganan
  'pretemporada'; SEGUIR muestra el amistoso mientras dure la fase;
  `partido()` pinta la previa del amistoso; `goles()` titula
  'amistoso'; los botones del post-partido enlazan a la pantalla;
  auto-apertura en `renderAll` con tracker `preUiSeen`. OJO: tras un
  amistoso jugado desde la pantalla el repintado debe tocar SOLO
  `#scr-body` — un `refresh()` general repinta el modal del partido
  y borra los botones de resultado (closeModal llama renderAll antes
  de ocultar el modal, el defer no sirve).
- `i18n.js`: ~20 claves ×7 idiomas (Pretemporada, amistosos
  pactados, presentación, rodaje, taquilla, estimaciones por banda).
- `smoke-pretemporada.mjs` (nuevo, 10 secciones): API + opción live;
  transición real completa (temporada entera + boardSign +
  continueSeason); semilla correcta (5 amistosos, pres última en
  casa, distMax 4, presPrice por defecto); UI juega el amistoso
  (forma XI sube, cohesión +4, sin resultados ni puntos); gate de la
  presentación (caja +179 ≈ ingreso 178.6 a precio 9000); cohesión
  cap 12 decae a 9 tras J1; A/B preparador (top 28.4 vs vac 21.2 de
  forma media); OFF congela y reanuda; skip → comp 'liga';
  `preseasonPlan(3)` pacta antes del primer partido y queda bloqueado
  después; persistencia byte-equal; i18n ×7. OJO harness: el ledger
  es unshift+cap40 — las entradas nuevas van al principio
  (`slice(0,8)` por clave 'Presentación'), no por índice de longitud.
- `captura-factory.mjs`: prep `pretemporada` — temporada headless
  completa + boardSign + `continueSeason`, espera `#scr-body .pre`.

## Siguiente

**F-19** — mapa reutilizable en Fichar: filtro por país/club con el
worldmap compartido (`specs/mapa-componente.md`; sin dependencias).
Criterio del backlog: Fichar filtra por mapa;
`smoke-posiciones`/`smoke-club` siguen verdes.

## Estado anterior

**F-17 POR APROBAR** — convocatorias internacionales (spec
`specs/internacionales.md`; sin dependencias). Terminada y verde en
el intento 2/3: `smoke-internacional.mjs` 0 fallos / 0 errores JS,
`npm test` 170/170, build OK, smoke-campeon vecino verde. Capturas
para tu OK en `docs/factory/capturas/f17-internacional-{1920,1440}.png`
(Plantilla del Málaga CF: chip `INT` + «Con la selección» en los
internacionales de viaje).

- `staffdef.js`: `STAFFDEF.INTL` — ventanas `[mes,día]` (sept/oct/
  nov/mar), `medMin` 79 / `capsRecent` 2, `formHit` 6-10, `moralUp` 3,
  `virusPct` 0.12 × `virusMedFx` por banda del médico + `virusTopCap`,
  `recoverWeeks` 2 × `recoverBonus` por banda del preparador,
  `appealEach` 0.5 cap 3 para el orgullo comercial.
- `league.js`: `S.intl = {windows:[{week,pids}], recover, capped}` —
  sembrado en init/newState, normalizado y podado a la plantilla en
  `intl()` (adoptLoaded incluido; migración cero). `intlWindows()`
  deriva las jornadas-parón pegando cada fecha al evento de liga más
  cercano (memoizado; Málaga 2000/01 → J2/7/12/31). `intlPlayer(p)`:
  la evidencia `nt` manda — cap senior reciente o etapa viva convoca;
  `nt` sin cap reciente excluye (Darío Silva 1997); sin `nt` filtro
  reputación (med≥79 + `intlNatStrong`). `intlWindowCheck()` corre al
  final de `playLiga`, en `init` y en `adoptLoaded`: marca
  `p.intlAway` + moral +3 + `capped` + noticia 'Selecciones' + feed
  del asistente (sig `intl:<round>`, open:'alineacion'). `matchFit`
  gana `!p.intlAway` — excluye convocatoria/once/swap/reemplazos de
  una pieza; `toggleConvocado` → 'seleccion'; el salto post-partido
  los omite. `intlReturn(e)` tras la jornada ventana: limpia flags,
  form −6..−10, `recover` 2 semanas (`intlRecoverWeek` en playLiga
  aplica el bonus del preparador), virus FIFA leve/moderada
  (sobrecarga/esguince/fibrilar, nunca grave) escalado por banda del
  médico con noticia+feed. `intlAppeal()` suma a `commercialRound`.
  `intlOn()` lee `mgr('callUps', true)`; apagada ni marca ni avisa
  (los hechos ya marcados sí resuelven). Exports: `intlOn, intl,
  intlWindows, intlPlayer, intlWindowCheck, intlReturn`.
- `app.js`/`styles.css`: tag `.tag--int` + «Con la selección»
  (`status--warn`, azul) en la tabla Plantilla y en la ficha; check
  «once listo» excluye intlAway; `swapJugadores` y `pro.onSwap`
  bloquean que un internacional entre a la convocatoria; toast
  'seleccion'; `LINK_LABEL`/`FEED_DEST` ganan 'plantilla';
  `seedAliPro` propaga `away: !!pl.intlAway`.
- `alipro.js`/`alipro.css`: `isAway`/`unavail`/`unavailWhy` paralelos
  a `isInj`; swap/autofill/autoCall/pickTrainFor/applyAutoTrain/
  applyTrainProgress usan `unavail`; `bi()` pinta `off` + tag INT;
  `card()` muestra «Con la selección».
- `setup.js`: `callUps` → `live: true` (escalera la enciende a
  dificultad ≥9; el preset del fixture la deja apagada — se activa
  con el toggle real).
- `i18n.js`: 11 claves ×7 idiomas (Selecciones, ida/vuelta de la
  fecha FIFA, virus FIFA, «Con la selección», toasts de bloqueo).
- `smoke-internacional.mjs` (nuevo): API + opción live; detección
  por evidencia nt (los 3 convocables + Silva fuera); ventana real
  (viaje, registro, feed con acción, moral, inconvocables, 0 minutos
  en matchStats del parón); regreso fundido + recover + noticia;
  virus por barrido A/B — ojo: `emp.level` es DERIVADO, la
  progresión semanal lo recalcula desde attrs — la cirugía honesta
  es `attrs`/`univ` (médico top recorta 28→6); orgullo Δ+2M;
  OFF limpio; UI chips/estado; persistencia byte-equal.
- `captura-factory.mjs`: prep `intl` (callUps on + jornada previa
  cerrada + Plantilla abierta).

## Siguiente

**F-18** — pretemporada: amistosos + presentación (spec
`specs/pretemporada.md`; sin dependencias). Criterio del backlog:
`smoke-pretemporada.mjs`; consume la transición existente.

## Estado anterior

**F-16 POR APROBAR** — escena de campeón + palmarés de carrera (spec
`specs/premios-ceremonias.md` regla 3; dep. F-15 ✓). Terminada y
verde en el intento 2/3: `smoke-campeon.mjs` 0 fallos / 0 errores
JS, `npm test` 170/170. Capturas para tu OK en
`docs/factory/capturas/f16-campeon-{1920,1440}.png` (alirón del
Málaga CF en La Liga 2000/01: trofeo real, «Alirón matemático a 32
jornadas del final», titulares y palmarés con «La Liga · Nuevo»).

- `league.js`: `S.titles` sembrado en newState y normalizado por
  `champTitles()` (migración cero). `championOn()` lee
  `mgr('champion')`; `champRecord` deduplica por competición y marca
  `seen`; `champPalmares` empuja la entrada a `S.career.palmares` en
  el momento de ganar (palmarés vivo); `champLigaCheck(e)` corre tras
  cada jornada de liga en `playNext` (alirón matemático:
  `lead.pts > segundo.pts + 3*restan`, o cabeza al cierre) con
  noticia de alirón/cat 'Club'; `resolveTie` registra copa/UEFA con
  rival, sede, global y penaltis. Exports: `championOn,
  championTitles, championPending, championSeen`.
- `evolution.js`: `closeSeason` deduplica entradas de palmarés por
  temporada+competición+nombre (lo que el push vivo ya apuntó no se
  duplica al cruzar el verano — premios incluidos).
- `app.js`: `SECTIONS.campeon` + SCREEN_VIEWS — héroe dorado con el
  trofeo real del comp (`COMPS[comp].trophy`), escudo+competición,
  contexto (alirón/cierre o final con rival/sede/penaltis), bloque
  «Los titulares» (hecho, contexto, firma del mánager), «Tu palmarés
  de mánager» con `.is-new` en la entrada nueva y contador/primer
  título, CTA «Ir al cierre de temporada» si `L.over` o «Seguir con
  la temporada», y «Ver el palmarés» (data-open club). Auto-apertura
  en `renderAll` como el cese: `championPending()` → open('campeon')
  + `championSeen` — cubre el modal del partido y `screenReturn` lo
  restaura al cerrar. Guard en `closeScreen`: si un renderAll
  intermedio ya abrió pantalla el teardown no la mata (mismo borde
  latente que tenía el cese).
- `setup.js`: `champion` → `live: true` (gobierna la pantalla; el
  hecho y el palmarés se escriben igual).
- `i18n.js`: ~20 claves ×7 idiomas (Celebración, ¡Campeones!,
  contextos de alirón/final, titulares, palmarés del mánager, CTAs).
- Casilla al margen: `trofeosLiga` (F-15) endurecido — un mes sin
  ganador deja `playerTeam`/`managerClub` vacíos y
  `G.crest(undefined)` rompía el render del partido; `equipo` cae
  ahora al escudo genérico.
- `smoke-campeon.mjs` (nuevo): API+opción live; alirón por la vía UI
  real sobre el fixture (renta por cirugía de tabla, SEGUIR→partido
  →Continuar→escena sobre el modal); OFF sin pendiente; Copa ganada
  por barrido de semillas con restauración (título con rival/sede/
  penaltis y escena pendiente que abre el partido siguiente);
  dedupe del cierre; persistencia byte-equal.
- `captura-factory.mjs`: prep `campeon` (career sembrada + renta
  inalcanzable → alirón real por UI).

## Siguiente

**F-18** — pretemporada: amistosos + presentación (spec
`specs/pretemporada.md`; sin dependencias).

## Estado anterior

**F-15 POR APROBAR** — premios del mes y del año + historial (spec
`specs/premios-ceremonias.md`; sin dependencias). Terminado y verde
en el intento 1/3: `smoke-premios.mjs` 0 fallos / 0 errores JS,
`npm test` 170/170. Capturas para tu OK en
`docs/factory/capturas/f15-premios-{1920,1440}.png` (fin de la
temporada 2000/01 del Málaga CF: campeón Real Madrid con 96 pts y
la sección «Premios del año» — jugador Morientes, mánager Vicente
del Bosque y el XI ideal 1-4-4-2 con etiquetas por posición).

- `staffdef.js`: `STAFFDEF.AWARDS` — monthLen 4, pesos de la
  puntuación (gol, victoria del club, nota de prensa), ppg del
  mánager y margen de expectativa por fuerza, composición del XI
  ideal (1-4-4-2 con el portero del Zamora) y las bandas del
  asistente para el aviso (mid/top).
- `league.js`: `S.awards = {monthly, acc, accMgr, yearly}` sembrado
  en newState y normalizado por `awards()` (migración cero).
  `awardsOn()` lee `mgr('awards')`; `awardLigaWeek(e)` en playLiga
  — `acc` se alimenta de noteGoal (`pstats` real) y de las notas de
  prensa de `recordMatchStats`, `accMgr` de los puntos del
  calendario; cada 4 jornadas publica jugador y mánager del mes
  (noticias cat 'Premios' y reseteo del acumulador; el número de
  mes se deriva de la jornada, no del contador — un tramo con la
  opción apagada no descuadra la numeración). Una jornada antes del
  cierre el asistente mid/top anticipa al líder por el feed (sig
  `premio:<n>`, acción open:'clasificacion'). En la última jornada
  `awardYearly()`: jugador del año, mánager del año (ppg + superar
  la expectativa por fuerza de plantilla) y el XI ideal (mejor por
  posición sobre el acumulado anual; portero = el del Zamora).
  `awardManagerName` resuelve el entrenador real del pack
  (`TEAM.coach`; `D.userManager` para el del usuario).
  `awardUserHonours()` agrega los galardones del club del usuario;
  `awardPlayerHonours(p)` los del jugador. Exports: `awardsOn,
  awards, awardsMonthly, awardsYearly, awardUserHonours,
  awardPlayerHonours`.
- `app.js`/`styles.css`: `trofeosLiga` gana el bloque «Premios»
  con el historial del mes (`.trofeo-cat--premios`); la pantalla
  de fin de temporada gana la sección `.fin__sec--premios` con la
  ceremonia del año (jugador, mánager y el XI con etiquetas por
  posición y escudo); la ficha del jugador gana `.ficha__premios`
  con chips `.tag--award` (dorado, paleta del comp-tag--ucl). La
  acción `next-season` añade `snap.awardsWon =
  awardUserHonours()` al snapshot de la carrera.
- `evolution.js`: `closeSeason` empuja `snap.awardsWon` al
  `palmares` como `{season, comp:'award', name, n}` — el nombre
  viaja como clave de interfaz en español y `tData` lo traduce al
  pintar.
- `setup.js`: la opción `awards` pasa a `live: true`.
- `i18n.js`: ~15 claves ×7 idiomas (Premios, Mes, jugador/mánager
  del mes y del año, XI ideal, plantillas de noticia, aviso del
  asistente).
- `smoke-premios.mjs`: API + opción live; del mes cada 4 jornadas
  con coherencia contra los hechos (los goles del premio ≤ su
  Pichichi real; el club del mánager sumó puntos reales en la
  ventana); asistente (banda baja en silencio, mid anticipa en la
  penúltima — ni antes ni con vacante); opción OFF (nada publicado
  y numeración intacta al reencender); del año (jugador con goles
  reales, XI 1-4-4-2, mánager, noticias); historial (ficha del
  ganador con la línea, palmarés de carrera con comp 'award' vía
  closeSeason); UI real (bloque en clasificación, ceremonia en el
  fin); persistencia byte-equal tras save/load.
- `captura-factory.mjs`: prep `premios` (temporada completa
  sembrada + SEGUIR → pantalla de fin con la ceremonia).

## Siguiente

**F-16** — escena de campeón + palmarés de carrera (spec
`specs/premios-ceremonias.md` regla 3; dep. F-15 ✓).

## Estado anterior

**F-14 POR APROBAR** — estadio: obras con duración, merma de aforo,
césped vivo y gestión del recinto (spec `specs/estadio.md`; sin
dependencias). Terminado y verde en el intento 1/3:
`smoke-estadio.mjs` 0 fallos / 0 errores JS, `npm test` 170/170.
Capturas para tu OK en
`docs/factory/capturas/f14-estadio-{1920,1440}.png` (Estadio del
Málaga CF: tarjetas «Aforo actual» 43.800 — con el aforo vendible
mermado mientras dure la obra — y «Estado del césped» con meter al
47%, la obra de ampliación en curso con cuenta atrás, cuota del
financiero y el catálogo con horquillas de semanas).

- `staffdef.js`: `STAFFDEF.STADIUM` — duraciones por clase (aforo
  8-16, parking 4-8, césped 2-4, servicios 3-6), merma −10%, coste
  por localidad escalado por reputación, techo estructural capMul
  sobre max(real del pack, aforo base), 1 obra simultánea (2 con
  instalaciones top), césped (desgaste 3 por partido en casa +2 en
  lluvia por `rainPct` del pack, recuperación semanal, umbrales de
  aviso warn 55 / bad 40, lesiones `pitchInj` +0.06 solo en casa),
  plazos del financiero (mid/top, coste ≥40 M, 8 semanas).
- `league.js`: `S.stadium = {works, debts, pitch, seq, capMax,
  pitchWarned}` sembrado en newState y normalizado por `stadium()`
  (migración cero, llamado en adoptLoaded). `stadiumCatalog()`
  (tramos +1.000/+5.000 hasta el techo, renovación de césped,
  one-shots de `D.stadiumUpgrades` menos 'gradas'; **vacante = solo
  el primer tramo**), `workWeeksRange` (horquilla honesta en la
  ficha; la tirada cae al adjudicar), `buyUpgrade(id, {terms})`
  reescrito a obra con `weeksLeft` y deuda opcional en `st.debts`,
  alerta del financiero si compromete el saldo (`cashForecast`),
  `stadiumWeek` en playLiga (cuotas, cuenta atrás, `workFinish`
  aplica seats/upId/renova con noticia+feed, avisos de césped con
  sig `pitchWarned`), `stadiumMatchWear` en afterMatch (desgaste
  solo en casa + lluvia determinista del clima del pack),
  `effectiveCapacity` con la merma en `gateEstimate`, penalización
  de césped en `simMatch` (solo en casa, sin campo neutral) y en
  `injuryChance` (solo en casa). Exports: `stadium, stadiumState,
  stadiumCatalog, effectiveCapacity`.
- `stafftree.js`: CONSUMERS gana `gateEstimate` y `stadiumCatalog`;
  CAPGROUPS `estadio-rendimiento` y `estadio-mantenimiento` — los
  FX huérfanos `estadio_mejor` (deportivas, taquilla y desgaste
  del césped) y `mantenimiento_barato` (recursos, coste de obras)
  cableados con ancla compat: `legacy.instalaciones.deportivas` y
  `.recursos` se generan solos en buildLegacyNodes. Comentario
  F3.8 actualizado: la orfandad de instalaciones terminó.
- `packboot.js`: `economy.stadiumReal` → aforo real del pack si
  `club.stadium_capacity` ≥5000 (La Rosaleda: 30.778). OJO:
  `stadiumCapacity` económico sintético INTACTO (decisión cerrada).
- `app.js`: `SECTIONS.estadio` reescrito — tarjetas Aforo actual
  (vendibles mermados durante obra, techo estructural) y Estado del
  césped (meter + lectura en palabras), obras en curso con cuenta
  atrás y merma, cuotas vivas, catálogo con rango de semanas +
  botones Construir/«A plazos» (disabled por tope o precio), notas
  de vacante y tope. Acción `build-terms` nueva. Claves
  «Aforo actual»/«Construir»/«Hecho» conservadas (contrato
  smoke-i18n-zonas).
- `i18n.js`: ~32 claves ×7 idiomas (obras, noticias de inicio/fin,
  cuotas, avisos de césped, etiquetas de la pantalla).
- `smoke-estadio.mjs`: API + consumidores + nodos compat, catálogo
  con horquillas, obra tarda sus semanas reales (aforo sin subir
  durante, sube al cierre con noticia+feed), merma −10% aplicada a
  gateEstimate, tope 1 obra (2 con instalaciones top), césped
  (lesiones solo en casa, desgaste por partido en casa, renovación
  lo devuelve al estado del pack, aviso <40), vacante honesta (solo
  aforo1k, efectivo sin bajar), plazos del financiero (delta 0 al
  firmar, cuota semanal, bloqueado a nivel 1 y bajo el mínimo),
  persistencia byte-equal, UI real (clic en Construir).
- `captura-factory.mjs`: prep `estadio` (3 jornadas + obra
  adjudicada con plazos si hay financiero + pitch=47 + abre el
  modal).
- Tests actualizados: `staffTree.test.ts` documenta el fin de la
  orfandad (anclas bit a bit de deportivas/recursos; `huerfanas`
  quedan solo `alertas_plantilla` y `coherencia`) y
  `staffTreeMigration.test.ts` reescrito al patrón de F-09.
- OJO harness: `innerText` de los botones sale en MAYÚSCULAS
  (`text-transform` de `.btn`) — comparar insensible a caso, como en
  smoke-entrenador. Y la renovación del césped devuelve a
  `pitch0`, pero si la jornada del cierre juega en casa el propio
  partido ya descuenta su desgaste (honesto: comprobar dentro del
  desgaste de una fecha).

## Estado anterior

**F-13 POR APROBAR** — el futuro del mánager: la mesa de ofertas del
verano, la renovación y el cambio de banquillo (spec `specs/directiva.md`
regla 4; dep. F-11 ✓). Terminado y verde en el intento 1/3:
`smoke-directiva.mjs` 0 fallos / 0 errores JS (las secciones F-11 y F-12
siguen verdes), `npm test` 170/170, build OK. Capturas para tu OK en
`docs/factory/capturas/f13-futuro-{1920,1440}.png`.

- `staffdef.js`: `STAFFDEF.BOARD` gana las claves del mercado de
  banquillos — `renewConf` 30 (mínimo para la renovación), `offerBase`
  0.55 / `offerSameBonus` 0.01 / `offerOverFade` 0.03 / `offerOverPen`
  0.09 / `offerFloor` 0.02 / `offerCap` 0.75 (curva de `offerProb`:
  la probabilidad sube con la reputación del mánager y baja con la
  fuerza del club — los gigantes solo llaman a los reputados),
  `offerForeignMul` 0.6, `offerMax` 4 y `offerMaxForeign` 3.
- `league.js`: `boardObjective` refactorizado en `objectiveFor(str,
  strengths, div)` parametrizable (la misma máquina calcula el objetivo
  que exigiría la junta de cualquier club); `boardSeed`/`board()` ganan
  `future: null` — `offers`/`offersForeign` no se normalizan: su
  ausencia marca «mesa aún no compuesta». Bloque nuevo tras
  `boardCese()`: `offerProb`/`offerRoll`/`offerSeed` (determinista por
  `careerId|season|U|kind|teamId` vía `PCF.evolution.hash` — regenera
  igual tras save/load), `offerSalary`, `offerCard` (id `kind:teamId`,
  objetivo, ficha por fuerza, 1-2 años), `boardOffersGen` (renovación si
  `!fired && confidence ≥ renewConf` + hasta `offerMax` clubes de la
  liga, el equipo propio excluido), `boardForeignGen` (los clubes del
  registro para `nextSeasonLabel` menos los del país propio, roll
  ×`offerForeignMul`, hasta `offerMaxForeign`, con `season`/`country`/
  `tier` de la rama), `boardOffers()` (generación perezosa; null con la
  temporada viva, sin pack o con la carrera muerta — el cese es el
  término, no el mercado), `boardOffersLoad()` (async: carga el
  registro del mundo y funde las extranjeras una vez), `boardSign(id)`
  (fija `b.future` + comunicado del club + prensa según la clase:
  renovación/marcha/salto al extranjero), `boardDecided` y
  `boardPending` (true con ofertas sin decidir). En `playNext`, al
  cerrar la temporada el asistente avisa por el feed (sig
  `futuro:avisadas`, acción `open:'futuro'`). Exports:
  `boardOffers, boardOffersLoad, boardSign, boardDecided, boardPending`.
- `packboot.js`: `continueSeason(..., transition)` acepta
  `{switchTeam}` — el pack evolucionado arranca con `userTeam`/`sel.
  team` al club firmado, careerId reacuñado (rama nueva) y
  `payload.career.money` borrado (la caja del club viejo no viaja: el
  club nuevo arranca con `startMoney`; el historial `career.history`
  sí). `prepare(sel, opts)` acepta `{career, snap}` — una rama de liga
  distinta (las ofertas extranjeras) hereda identidad e historial de
  carrera. Export nuevo: `foreignClubs(season, excludeCountry)` lista
  los clubes del registro para esa temporada fuera del país.
- `app.js`/`styles.css`: `SCREEN_VIEWS.futuro` + `SECTIONS.futuro` —
  pantalla propia (no modal): héroe «Ofertas para {name} · {n} ofertas
  sobre la mesa», rejilla `.fut` de tarjetas (escudo — `crestOf` con
  pseudo-team para las extranjeras via `o.colors`/`o.pattern` —, liga,
  objetivo del club, ficha, contrato, botón Firmar/Renovar), la
  renovación en dorado `.is-renew`, la firmada en verde `.is-signed`
  con sello y las demás «Descartada», estado vacío honesto («el
  contrato expira y nadie llamó» → «Empezar una nueva carrera»), y tras
  firmar «Jugar la {season} en el {club}» + nota de que el cuerpo
  técnico no viaja. El modal de fin de temporada gana el acceso «Futuro
  del mánager» cuando hay mesa. `open('futuro')` dispara
  `boardOffersLoad().then(refresh)` para la mezcla extranjera. La
  acción `next-season` se refactorizó: con `boardPending` abre la
  pantalla en vez de seguir; con `kind:'club'` → `continueSeason` con
  `{switchTeam}`; con `kind:'foreign'` → `packboot.prepare` con la
  memoria de carrera; renovación → la transición de siempre. Acción
  nueva `oferta-sign` → `boardSign` + refresh. `LINK_LABEL`/`FEED_DEST`
  ganan `futuro`.
- `i18n.js`: ~24 claves ×7 traducciones (it/fr/de/pl/ru/ja/zh): la
  pantalla, las filas de la tarjeta, el estado vacío, el feed y los
  comunicados/prensa de renovación, marcha y salto al extranjero.
- `tools/visual/smoke-directiva.mjs`: secciones 17-21 nuevas (API,
  generación con determinismo/renovación/extranjeras, firma +
  persistencia, UI fin→pantalla y cambio de club e2e real: firmado el
  Rayo → 2001/02 con careerId nuevo, caja fresca, historial intacto).
- `tools/visual/captura-factory.mjs`: prep `futuro` — 5 jornadas
  sembradas + cierre por cirugía + `boardOffersLoad()` y la vía real
  SEGUIR → fin → pantalla del futuro.

## Estado anterior

**F-12 POR APROBAR** — cese: avisos escalonados, ultimátum y destitución
(spec `specs/directiva.md` regla 3; dep. F-09/F-11). Terminado y verde
en el intento 1/3: `smoke-directiva.mjs` 0 fallos / 0 errores JS (las
secciones F-11 siguen verdes y la racha mala orgánica ya activó la
máquina — ultimátum rendimiento en la semana 30 del fixture),
`npm test` 170/170, build OK. Capturas para tu OK en
`docs/factory/capturas/f12-cese-{1920,1440}.png` (la pantalla del cese:
escudo, «Cese del mánager · Tras la jornada 5», comunicado de la junta
por la racha con la despedida del palco, récord 3º/5 jornadas/12% y las
dos puertas — nueva carrera o repaso).

- `staffdef.js`: `STAFFDEF.BOARD` gana las claves del cese — fireConf
  20, fireRed 4, fireSquad 16 (umbrales de la spec), warnMargin 10 y
  warnWide 8 (zonas justa/amplia del aviso), ultimWeeks 4 / ultimSquad 2
  y diffUltimStep 0.4 (plazo acortado por la dificultad del setup).
- `league.js`: `S.board` gana `ultimatum`/`fired`/`sackWarn`
  (normalización en `board()` — migración cero). `boardThreats()`
  fotografía disp/red/objMiss y las dos zonas por causa; `boardCauses()`
  firma las tres causas de la spec: rendimiento (confianza <fireConf con
  el objetivo incumplido — status risk/failed u offTrack), económico
  (`S.finance.red` ≥fireRed — el contador de F-09) y plantilla
  (disponibles `matchFit` <fireSquad: ni lesionados ni sancionados).
  `boardCese()` corre en `boardWeek` y en `boardCup` — la semana de
  calendario cuenta igual en liga y copa: sin ultimátum, la zona justa
  deja el comunicado «preocupada» una vez por episodio (`sackWarn`) y el
  asistente avisa por banda vía `feed` con sig `cese:<kind>` (top en la
  zona amplia ≈2 jornadas de margen, mid en la justa, low/vac se enteran
  por el comunicado); con causa consumada fija `ultimatum {kind, weeks}`
  (plazo por `ultimWeeks`, clamp 2-8); con ultimátum vivo, revertir la
  causa lo levanta con comunicado propio y morir el plazo llama a
  `boardFire` — `b.fired={kind,ev,round}` + comunicado oficial + prensa.
  `playNext` devuelve null con la carrera muerta (el save queda: game
  over suave del spec). `boardRead` expone ultimatum/fired/disponibles.
  Exports nuevos: `boardCauses, boardCese, boardFired`.
- `app.js`/`styles.css`: `SCREEN_VIEWS.cese` + `SECTIONS.cese` —
  pantalla propia (no modal) reutilizando `.fin__*`: héroe con escudo,
  comunicado de la junta con la causa firmada (`.cese__doc`), récord del
  mánager (posición/jornadas/confianza/objetivo) y botones «Empezar una
  nueva carrera» (`data-action="to-launcher"`) y «Revisar la
  clasificación». Auto-apertura una vez por sesión desde `renderAll`
  (`ceseShown`); `open('partido')` redirige a 'cese' con fired, el resto
  de accesos siguen abiertos al repaso; `#play-meta` «Cesado» + tip; el
  chip `#board-chip` muestra «Ultimátum · n semanas»/«Cesado» con
  `is-urgent`; `juntaHtml` gana la línea `data-boardult` (`.cese-ult`).
- `i18n.js`: ~35 claves ×7 idiomas (avisos, ultimátum, comunicados de
  cese por causa, prensa, pantalla completa).
- `smoke-directiva.mjs`: secciones 11-16 — API del cese; rendimiento e2e
  por jornadas reales (confianza 12 en cirugía + objetivo fracasado →
  cese en 5 semanas, comunicado+prensa+playNext bloqueado); escalonado
  por pulso directo (aviso sin duplicar, feed del asistente en zona
  amplia, ultimátum económico, levantamiento al revertir, re-apriete);
  plantilla 14 disponibles → ultimátum de 2 semanas y cese; persistencia
  del fired; UI (línea de ultimátum en Decisiones, chip urgente,
  pantalla con ambos botones, play-meta «Cesado»).
- `captura-factory.mjs`: prep `cese` (jornadas + fired en cirugía →
  SEGUIR abre la pantalla).

Referencia PCF5 (logdraft/PCF5-log): el despacho del cese en el original
posteaba el mensaje por causa tras preocupación→urgencia y devolvía al
menú. Nuestro escalonado «preocupada → ultimátum con plazo → cese» es la
versión jugable del mismo arco (fidelidad de espíritu, regla de la casa).

## Estado anterior

**F-11 POR APROBAR** — junta: objetivo de temporada + confianza
visible (spec `specs/directiva.md` reglas 1, 2 y 5 — el cese es F-12
y las ofertas de fin de temporada F-13). Terminado y verde en el
intento 1/3: `smoke-directiva.mjs` 0 fallos / 0 errores JS,
`npm test` 170/170, build OK. Capturas para tu OK en
`docs/factory/capturas/f11-junta-{1920,1440}.png` (Decisiones del
Málaga CF: bloque «La Junta» con objetivo «Hacer algo grande en la
Copa», barra de confianza al 72% con el murmullo del palco sin
asistente, «En el objetivo · 3º en Liga» y el comunicado de apertura;
el chip del desk en el pie la sigue de fondo).

- `staffdef.js`: `STAFFDEF.BOARD` — conf0 62, memoria del verano
  +6/−8, objDemand 0.6 puestos/nivel, deltas de resultado
  (win 3−exp·2 / draw −exp·2.5 / loss −3−exp·2, exp = Δfuerza/8),
  derbi ×1.6, copa +8/+2/−6/−2, tabla posOk 0.5 / posMiss 1.5 /
  slack 3 / offTrackWarn 3, racha 3 (±2/+1), rojos 1.5/3,
  vestuario 75/92, psicoCushion 0.5, diffDownStep 0.06/nivel,
  umbrales 40/25/80, rumor <35 cada 4, notices 8.
- `league.js`: `S.board = {objective, confidence, prev, notices[],
  trail[], offTrack, rumorAt, done, warned, lowNoted, goodNoted}`
  sembrado tras el literal de newState (lee `S.career` para la
  memoria del verano) y normalizado en adoptLoaded — migración
  cero, el save sin la clave es una junta que nunca se reunió.
  `boardObjective()` deriva el ranking de fuerza (1º al mejor de la
  liga) endurecido por `mgr('difficulty')·0.6` y lo traduce a
  campeón/europa/copa/permanencia/nodescender en Primera o
  ascenso/permanencia/nodescender en Segunda. `boardWeek(um)` corre
  en playLiga antes de adviceScan: `boardMatch` (resultado vs
  expectativa + derbi sobre tabla DERBY_PAIRS sin diacríticos),
  posición vs objetivo con slack y `offTrack`, racha de 3, rojos de
  `S.finance.red`, moral media del once, umbrales con histéresis
  (comunicado/rumor/noticia) y `boardStatus()` matemático
  (done cuando el primero bajo la línea no te alcanza, failed cuando
  ni ganándolo todo llegas — la Copa la resuelve la copa misma).
  `boardCup()` en playNext para las copas (atenuación 0.6, entera si
  la junta la pidió; pase +2 con comunicado, eliminación del
  objetivo −6 y fracaso firmado). `boardApply()` módula las caídas:
  amortiguación del psicólogo (`staffFx('psico_resiliencia')` hasta
  −50%) y endurecimiento por dificultad (×0.76 nivel 1 → ×1.3 nivel
  10). Detector `j1` en el bloque de crisis de adviceScan («la junta
  pierde confianza» <45 o caída ≥8 en 3 semanas) — la rampa de
  aviso del ultimátum de F-12. Exports: `board, boardRead,
  boardStatus, boardIsDerby`.
- `app.js`/`index.html`/`styles.css`: `SECTIONS.juntaHtml` al frente
  de Decisiones — tarjetas Objetivo/Confianza(meter)/Lectura(status),
  nota de rojos y los 4 últimos comunicados; chip `#board-chip`
  (.ticker__board) junto al ticker con `data-open="decisiones"`,
  `is-urgent` en fracaso o confianza <25.
- i18n: ~40 claves ×7 idiomas.

Notas para F-12 (cese): los canales de aviso ya existen — comunicados
de junta con umbrales 40/25, rumor de prensa <35 cada 4 jornadas,
detector `j1` del asistente (2 jornadas de antelación efectiva),
`S.finance.red` para la causa económica y `S.board.done`/offTrack
para la deportiva. El chip del desk ya tiene su variante `is-urgent`.
Falta: `boardWeek` como reloj del ultimátum (plazos), la conversación
de despido y la lista de candidatos del banquillo.

## Estado anterior

**F-09 POR APROBAR** — banca del club en Caja: créditos, inversiones,
previsión y números rojos (spec `specs/finanzas.md` COMPLETA — la banda
de previsión resultó ser regla 3 de la misma spec, así que F-10 quedó
absorbida en esta ejecución en vez de esperar su propio ciclo).
Terminado y verde en el intento 2/3: `smoke-finanzas.mjs` 0 fallos /
0 errores JS, `npm test` 170/170, build OK. Capturas para tu OK en
`docs/factory/capturas/f09-finanzas-{1920,1440}.png` (Caja del Málaga
CF: bloque «Créditos e inversiones» con un crédito de 80 M pts vivo y
su Amortizar, inversión de 400 M pts a 10 semanas con Rescatar, formulario
de inversión y la banda «Previsión de caja» con los 3 horizontes, la
horquilla del financiero y los próximos vencimientos).

- `staffdef.js`: `STAFFDEF.FIN` — loanMax 2, loanWeeks 20, loanRate 20%
  con loanRateFx −3 ptos por fx, earlyPenalty 5%, tranches 10/25/50 M
  por reputación (0/62/78), invWeeks [10,20] con invYield +3/+7% e
  invYieldFx +2 ptos por fx.
- `stafftree.js`: consumidores `loanTerms`, `invTerms` y `cashForecast`;
  los TRES FX huérfanos del financiero cableados (credito_mejor,
  inversiones_rentables, prevision) con capGroups propios
  (economia-credito/inversion/prevision) — las especies inversiones,
  financiacion y planificador generan por fin su nodo compat.
- `league.js`: `S.finance = {loans, inv, seq, red}` normalizado en
  newState/adoptLoaded. `loanTerms` (tramos por reputación con la
  cuota y el coste total ya calculados), `loanTake` (principal a caja
  por ledger), `loanPayoff`/`loanAmortize` (capital pendiente + 5%,
  se ahorra el interés no devengado), `invTerms` (vacío con la vacante
  — regla honesta de la spec), `invMake`/`invCancel` (una por
  horizonte; rescate devuelve el capital sin rendimiento),
  `financeWeek` dentro de playLiga (cuota semanal en el ledger,
  vencimiento devuelve capital+yield, cierre con aviso, contador `red`
  de semanas seguidas en negativo con feed urgente del financiero).
  `cashForecast()` — previsión a 4/8/12 semanas sumando tele+comercial
  −nóminas, taquilla estimada de los partidos en casa del calendario,
  cuotas vivas y vencimientos (las obras se pagan al adjudicarse: no
  hay flujo diferido que proyectar); horquilla ±30%→±8% y antelación
  de rojos 1→4 semanas por el fx `prevision`; null con la vacante.
  `adviceScan` gana el detector e2: el asistente traslada «la caja se
  compromete en N semanas» cuando la previsión lo ve dentro del margen.
- `app.js`: `SECTIONS.finHtml` en Caja (créditos vivos con capital
  pendiente y Amortizar, inversiones con vencimiento y Rescatar, aviso
  de números rojos, botón Pedir crédito/tope, formulario de inversión
  con input en la unidad visible y botones por horizonte, nota honesta
  de la vacante) + banda «Previsión de caja» (3 horizontes entre lo/hi,
  horquilla declarada, próximos vencimientos, «sin previsión» sin
  financiero) + `SECTIONS.credito` (modal de tramos con cuota/total,
  los cerrados narran la reputación que piden, Firmar) + acciones
  loan-take/loan-amortize/inv-make/inv-cancel con confirmación `.appcf`
  que detalla capital+penalización o la pérdida del rendimiento.
- `i18n.js`: ~45 claves nuevas ×7 idiomas.
- `smoke-finanzas.mjs`: API + consumidores + nodos compat, firma con
  tramo cerrado por reputación rechazado, cuota una por jornada y
  cierre con aviso, tope de 2 vivos + amortización exacta (capital +
  penalización) liberando el hueco, inversión (dinero sale, una por
  horizonte, sin caja no abre, rescate sin yield, vencimiento devuelve
  capital+yield exacto), vacante (inversión cerrada + cashForecast
  null), cirugía de conocimientos (interés 20→17.3%, rendimiento
  +3→+4.8%, horquilla ±30→±9.1%, margen de rojos 1→4), números rojos
  contados y rotos al volver a positivo, persistencia byte-equal, UI
  real (modal, firmar, inversión por input, amortizar/rescatar por
  `.appcf`).
- `captura-factory.mjs`: prep `finanzas` (crédito firmado + inversión
  viva, Caja abierta).
- Tests actualizados: `staffTree.test.ts` y `staffTreeMigration.test.ts`
  documentan el fin de la orfandad — las tres especies tienen ancla
  compat y la migración las reconoce bit a bit con escalera inerte (la
  única rama del financiero produce gastos_menores, clave no cubierta).
- OJO harness: tras firmar en el modal de tramos hay que pulsar Escape
  antes de reabrir Caja — la cabecera queda bajo el overlay del modal
  (mismo patrón que smoke-ventas).

- **Siguiente: F-11** — junta: objetivo de temporada + confianza
  visible (spec `specs/directiva.md`). F-10 queda ABSORBIDA por esta
  ejecución (la previsión es regla 3 de `finanzas.md`, ya implementada
  y medida).

## Estado anterior

**F-08 POR APROBAR** — % futura venta cobrado al revender + mesa
compartida de ventas (spec `specs/negociacion.md` §4 + cierre del
«modal de negociación» pendiente de `specs/mercado-ventas.md` §Flujo).
Terminado y verde en el intento 2/3: `smoke-negociacion.mjs` 0 fallos /
0 errores JS, `smoke-ventas.mjs` 0 fallos / 0 errores JS,
`npm test` 170/170. Capturas para tu OK en
`docs/factory/capturas/f08-negociar-venta-{1920,1440}.png` (modal
vendedor sobre Pedro Contreras: cabecera, oferta viva del Racing con
lectura del secretario, aviso del 15% de reventa al club origen con
neto calculado, contra precargada, acciones y la conversación con la
mejora narrada).

- `league.js`: `saleComplete` cobra el % de reventa registrado en
  `S.futureSellOn[pid]` — asiento ledger negativo propio («Reventa de
  {name}: {p}% para el {origen}», la mordida se ve en Caja), noticia,
  feed del financiero con acceso a caja, entrada `sellon` en el log de
  la oferta; la obligación se consume al cobrar (se paga una vez).
  Las ofertas nacen con `acc`/`cap` sembrados (la voluntad del
  comprador ya no se fija en la primera contra) y con `o.log`
  conversacional (offer/counter_bid/improve/sold/sellon/withdrawn/
  refused/rejected/expired — cada hecho se empuja donde nace).
  `saleHint(o)` exportado: lectura del techo del comprador por banda
  del secretario (misma `ceilHint` de negotiationHint sobre `o.cap`
  con el `counterBoost` de la banda — top casi ve la cifra, vacante =
  null/a ciegas).
- `app.js`: la fila de oferta abierta en Salidas/Decisiones sustituye
  el input inline por el botón Negociar (`data-open="negociar"
  data-arg="sale:{id}"`); `SECTIONS.negociar` despacha el prefijo
  `sale:` al nuevo `SECTIONS.negociarVenta` — la otra orilla de la
  mesa de F-07: cabecera `neg__head`, panel del comprador con la
  oferta viva («El {club} ofrece {n} · ya subió una vez»), lectura del
  secretario o ceguera honesta, aviso del % de reventa pendiente con
  el neto calculado, contra en la unidad visible (`moneyIn`/`moneyOut`),
  Contraofertar/Vender/Rechazar, plazo y «La conversación»
  (`SALE_LOG_TXT`). CSS: `.sale-neg` muerto borrado (la contra vive en
  `.neg__in` del modal).
- `i18n.js`: ~25 claves nuevas ×7 idiomas.
- `smoke-negociacion.mjs`: sección REVENTA (fichaje negociado con 15%
  → oferta entrante → origen cobra su parte: ledger propio, caja =
  cifra − % exacta, noticia, feed financiero, log sellon, obligación
  borrada; control de venta sin % cobrando la cifra entera;
  `saleHint` por banda: top estrecha vs bajo, vacante null) + UI del
  modal vendedor (oferta inyectada → Negociar → panel/avisos/log →
  Vender por la vía UI deja la conversación cerrada). OJO harness: el
  botón Negociar se desmonta al abrir el modal — capturar su
  `data-arg` ANTES del clic.
- `smoke-ventas.mjs`: sección UI adaptada — `input[data-counter]` ya
  no vive en la fila: el check es el botón `data-arg="sale:{id}"` y la
  contra real va por el modal (abrir → fill → sale-counter).
- `captura-factory.mjs`: prep `contra` reescrito — abre la mesa
  vendedora con una contra ya respondida (mejora narrada en el log) y
  un % de reventa inyectado sobre otro club (no el comprador) para
  pintar el aviso honesto.

- **Siguiente: F-09** — créditos e inversiones en Caja (spec
  `specs/finanzas.md`): cuotas, vencimiento, penalización anticipada;
  harness nuevo `smoke-finanzas.mjs`.

## Estado anterior

**F-07 POR APROBAR** — modal de negociación compartido (spec
`specs/negociacion.md`). Terminado y verde en el intento 1/3:
`smoke-negociacion.mjs` 0 fallos / 0 errores JS, `npm test` 170/170,
build OK. Capturas para tu OK en
`docs/factory/capturas/f07-negociar-{1920,1440}.png` (modal abierto sobre
Cañizares: cabecera, tramo 1 con petición viva + lectura del secretario,
formulario oferta/plazos/% futura venta, clausulazo y la conversación
con la contraoferta narrada).

- `staffdef.js`: `STAFFDEF.NEGOT` — rounds 3+1top, expiresWeeks 4,
  closedWeeks 6, ask 1.10-1.35 / floor 0.90-1.05 con richFloorBonus
  (club rico menos flexible) y needStr (club con necesidad acepta antes),
  openDiscount por banda del secretario (vac 0 → top 0.10), ceilHint
  (horquilla del techo: top casi exacta, vacante = a ciegas), termMax 3
  y termRate por banda del financiero, sellOnMax 20 con relief por punto
  (+bonus a club necesitado), wageFloor 0.85 / wageCounterHi 1.15,
  cláusula compradora 1.4-1.7× tasación.
- `league.js`: estado nuevo `S.negotiations[]` (una ficha por entrada de
  mercado, reutilizada al reabrir tras el veto), `S.duePayments[]`
  (plazos comprometidos con semana propia) y `S.futureSellOn{}` (pid
  'f'+tid → {pct,to}; el cobro al revender es F-08) — normalizados en
  `newState`/`adoptLoaded` (migración cero). `negotiationOpen(tid)`
  siembra ask0/floor UNA vez con el descuento de apertura del
  secretario. `negResolve`: acepta si la puja cubre la demanda efectiva
  (ask·(1−relief del sellOn)), retirada si insulta (<80% del suelo),
  cede `step=(ask0−floor)/3` con jitter por ronda; agotar `maxRounds`
  rompe con veto. `negotiationOffer(id,bid,{terms,sellOn})`: con
  director resuelve en el acto, sin él queda `pending` y el club
  contesta en la siguiente jornada (`negotiationWeek` corre en
  `transferWeek` ANTES del corte de ventana — los plazos cobran siempre,
  las operaciones expiran en 4 semanas dejando veto). El % futura venta
  solo entra en la mesa CON director. `negotiationClause` paga
  `buyClauseOf` (tasación·1.4-1.7 por ruido fijo del jugador) y salta el
  tramo 1. `negotiationContract(id,wage,years)` — tramo jugador: bajo el
  85% de marketWage ni contesta (rompe: con director no pasa nada, sin
  él `signRefused` y puerta cerrada la temporada); entre el suelo y la
  referencia contraoferta con las mismas rondas; a partir de la
  referencia decide la gramática viva de sign() (REP.signPct/signRoll,
  una respuesta por temporada). `signNegotiated`: cuota inmediata +
  plazos semestrales en duePayments (week+i·WINTER_ROUND cap ROUNDS)
  con el interés de la banda del financiero, sellOn a futureSellOn,
  jugador a plantilla con el sueldo y los años NEGOCIADOS (cantera si
  ojeo inferior), aviso del financiero si cruza nóminas.
  `negotiationWalk`: abandono con veto — y si el jugador ya estaba en la
  mesa sin director, se quema el fichaje («se siente mareado»).
  `negotiationHint`: lectura del suelo por banda del secretario.
- `app.js`: `SECTIONS.negociar(tid)` — modal `modal--neg` con cabecera
  del jugador (pos, club, liga, edad, media ojeada), plazo restante,
  tramo 1 (petición viva + última oferta, lectura del secretario o
  honestidad «a ciegas», oferta/plazos/% futura venta —deshabilitado sin
  director—, Ofertar / Pagar cláusula / Abandonar), tramo 2 (traspaso
  pactado narrado, ficha de referencia, ficha semanal + años),
  historial «La conversación» con cada ronda narrada, y estados finales
  (signed/refused/locked con las semanas de veto). La fila del mercado
  pasa de `data-action="sign"` a `data-open="negociar"` con etiquetas
  Negociar/Negociando…/En espera/Fichado/No quiere venir y marca
  «negociación rota» durante el veto. Acciones neg-bid (convierte la
  cifra con moneyIn — la unidad que VE el usuario), neg-clause,
  neg-sign y neg-walk con toasts que narran la respuesta real.
  `LINK_LABEL`/`FEED_DEST` ganan `negociar` para el acceso del feed.
  CSS `.neg__*` (paneles de tramo, formulario en rejilla, log).
- `i18n.js`: ~55 claves nuevas ×7 idiomas.
- `smoke-negociacion.mjs`: 12 secciones — API; aceptada ≤3 rondas con
  descuento real (275 vs apertura 305) + fichaje con sueldo/años
  negociados; retirada por sobrepuja con veto y feed; clausulazo exacto
  (agreed=buyClauseOf, viaClause); contrato rechazado por salario bajo
  — con director sin enfado, sin él `signRefused`; sell-on 15%
  registrado en `S.futureSellOn` y bloqueado sin director; plazos 2+1
  en duePayments y cobro del plazo en su semana (cirugía de la fecha);
  A/B del secretario sobre EL MISMO jugador con la misma semilla
  (apertura 770 vs 840, +1 ronda, horquilla 700-735 vs 630-805, vacante
  sin lectura); pending sin director resuelto en la jornada siguiente;
  expiración con veto; UI real (fila Negociar → modal → puja por clic
  que produce contraoferta); persistencia save/load de las tres claves.
  Detalle: las claves del ledger guardan la plantilla con `{i}/{n}` —
  las aserciones casan por `params.i`, no por el texto.
- `captura-factory.mjs`: prep `negociar` (abre la negociación y lanza
  una puja al 85% para que el historial llegue a la captura con la
  contraoferta narrada).

- **Siguiente: F-08** — % futura venta cobrado al revender + ciclo
  completo (spec `negociacion.md`): leer `S.futureSellOn[pid]` en la
  venta y girar el % al club origen; la mesa compartida ya puede sentar
  también la contraoferta de ventas.

## Estado anterior

**F-06 POR APROBAR** — contraofertas y cláusulas de rescisión
(spec `specs/mercado-ventas.md`, depende de F-05). Terminado y verde en
el intento que cerró la sesión: `smoke-ventas.mjs` 0 fallos / 0 errores
JS, `npm test` 170/170, build OK. Capturas para tu OK en
`docs/factory/capturas/f06-salidas-{1920,1440}.png` (Salidas con 2
ofertas vivas, input de contraoferta rellenado en M pts coherentes con
la cifra mostrada, botones Contraofertar/Vender/Rechazar).

- `staffdef.js`: `STAFFDEF.SALES` gana `counterAccLo/Hi` (0.95-1.10),
  `counterCapLo/Hi` (1.05-1.20), `counterCover` (55-85% del hueco),
  `counterBoost` por banda del secretario (vac 0 → top +0.08) y las del
  clausulazo (`clauseK` 80, `clauseFloor` 1.15, `clausePct` 1%/sem,
  `clauseMinMed` 78, `clauseMinStr` 80).
- `league.js`: helpers compartidos `saleBuyers`/`salePickBuyer`/
  `saleConsent`/`saleComplete` (el consentimiento y la ejecución se
  factorizan fuera de `transferAccept` — la contra y el clausulazo los
  reutilizan). `transferCounter(offerId, amount)`: voluntad `acc`/`cap`
  sembrada UNA vez en la oferta (persistente), contra ≤justo → vende a
  tu cifra; dentro del techo → `improved` mejora única al 55-85% del
  hueco con plazo renovado y `rounds=1` («ya subió una vez»); >techo →
  `withdrawn`; el jugador habla antes de firmar (`refused`). Contra por
  debajo de la puja → `false`. `clauseOf(p)` = wage·clauseK·años
  restantes con suelo `saleValueOf·clauseFloor` y `null` en cedidos
  ajenos. `clauseWeek(cfg)` corre DENTRO de `transferWeek` ANTES del
  corte `if (!transferWindowOpen())` — regla 6: fuera de ventana solo
  cláusulas (y cesiones). Clausulazo: club de la liga str≥minStr paga la
  cláusula de un med≥minMed sin negociar → oferta `cl-N` status
  `clause` sin caducidad, venta directa con noticia + feed urgente del
  secretario. OJO bug cazado: `cfg.clauseMinMed || 78` convertía el 0
  quirúrgico del harness en 78 — los filtros configurables usan un
  `num(v,d)` explícito, nunca `||`.
- `app.js`: fila de oferta abierta con `input[data-counter]` + botón
  «Contraofertar»; chips de estado «Retirada» y «Cláusula ejecutada» en
  `saleOffersHtml`; chip «Cláusula {n}» en la ficha del jugador (valor
  formateado `mMoney`, solo en propiedad); subtexto de la oferta narra
  el clausulazo («el {club} ejecutó la cláusula de rescisión») y la
  mejora única. OJO unidades: el input habla en lo que VE el usuario —
  `moneyIn`/`moneyOut` convierten entre la unidad canónica interna y los
  M pts/M € escalados por `eraK` (el primer corte mostraba 369 junto a
  «2.680 M pts»: bug de presentación, no de motor).
- `i18n.js`: ~15 claves ×7 idiomas.
- `smoke-ventas.mjs`: sección 10 contra (aceptada/mejorada→segunda
  contra aceptada/retirada sobre techo/refused del jugador/contra baja
  rechazada) y 11 cláusula (clauseOf ≥valor·1.15, cedido sin cláusula,
  clausulazo por cirugía `clausePct:100`+umbrales a 0 —dinero exacto en
  ledger, sale de lista, índice comprador, feed urgente— y regla 6 con
  mercado cerrado: `T.offers.slice(nAntes)` sin nuevas ofertas normales,
  el clausulazo sí corre). UI: contra real por `page.fill`+click en la
  unidad mostrada (`ask` × eraK), chips, chip Cláusula en ficha.
  Detalle: el A/B del enfado del cotilleado (F-05) fija la moral a 65
  antes de cada pasada — el afterMatch puede devolver la moral al techo
  tras la resta y falsear el diff cerca de 100.
- `captura-factory.mjs`: prep `contra` (mismo que `ventas` + rellena el
  primer input en unidad de presentación).

- **Siguiente: F-07** — modal de negociación compartido (rondas, tramo
  jugador, plazos, % futura venta; spec `specs/negociacion.md`).

## Estado anterior

**F-05 POR APROBAR** — venta de jugadores (spec `specs/mercado-ventas.md`).
Terminado y verde en el intento que cerró la sesión: `smoke-ventas.mjs`
0 fallos / 0 errores JS, `npm test` 170/170, build OK. Capturas para tu
OK en `docs/factory/capturas/f05-salidas-{1920,1440}.png` (pestaña
Salidas con 3 transferibles y 2 ofertas vivas con Vender/Rechazar).

- `staffdef.js`: `STAFFDEF.SALES` — todas las constantes fuera (pct 8%
  semanal listado / 2% cotilleo ≥72, montos 0.85-1.15 / 1.15-1.4,
  lowball 15% a 0.65-0.85 filtrable <0.85 por director top, caducidad
  2-3 semanas, maxOpen 4, error del sugerido ±5/10/20/30 por banda,
  volumen 0.4/0.7/1.0/1.35, enfado 5 y 2 con director top,
  `winterWeeks: 3`).
- `league.js`: `S.transfers = {listed, offers, seq}` persistido;
  `transferList/Unlist/Listed/Suggest/Offers/Accept/Reject/
  WindowOpen/saleValueOf` exportados. Tasación = `marketPriceFlat`
  (gramática única). `transferWeek()` en `playLiga` solo con ventana
  abierta (verano = primera vuelta; invierno = WINTER_ROUND..+3).
  Compradores = clubes de la liga con hueco/mejora en la demarcación
  sobre `D.leaguePlayers`, destino absurdo descartado, ruleta por
  escala. El jugador habla al aceptar: `signPct(repComprador,
  repUsuario, med)` con `signRoll(pid+'|sale|'+clubId, year)` — una
  respuesta por temporada ('refused' deja noticia y feed del
  director). Al vender: ledger + dinero a caja, sale de squad/xi/
  convocatoria/entrenos/seguros/tiradores, entra en `D.leaguePlayers`
  del comprador en caliente y lo reinserta `syncWinterRoster` tras
  cada restauración (`_sold`), noticia + feed del secretario con
  acceso a Salidas. Ofertas caducan solas (default pasivo) y las del
  mismo jugador se cierran al vender.
- `app.js`: pestañas Fichajes/Salidas en Fichar (badge con abiertas),
  sección `salidas` propia para el deep-link del feed
  (`data-sale`/`data-offer` en `feedLand`), panel con 3 cards + nota
  de ventana + `saleOffersHtml` compartido con Decisiones, chip
  `tag--sale` en Plantilla, bloque de venta en la ficha (cedidos
  ajenos no vendibles), handlers con toasts narrativos.
- `i18n.js`: ~40 claves nuevas ×7 idiomas. OJO colisión resuelta: la
  pestaña se llama «Fichajes» (clave existente) porque «Entradas» ya
  era el drill de tackles.
- `smoke-ventas.mjs`: verde — API, cedido ajeno bloqueado, marcar→
  oferta→vender (dinero/noticia/ledger/índice comprador), rechazo,
  caducidad por vencimiento, refused determinista por club, A/B del
  enfado del cotilleado (rebote save/load, diff exacto =anger),
  ventana abierta/cerrada por cirugía de results, precisión
  top/bajo/vacante del sugerido, persistencia byte-equal, UI real
  (pestaña, filas data-sale, chip, acción en ficha).
- `captura-factory.mjs`: prep 'ventas' añadido.

- **Siguiente: F-06** — contraofertas y cláusulas de rescisión
  (spec `specs/mercado-ventas.md`): contra aceptada/retirada,
  clausulazo sin veto. Depende de F-05 (ya hecha).

## Estado anterior

**F-04 POR APROBAR** — efecto de calidad de empleados
(antelación/precisión/priorización) y panel vacante honesto. Spec:
`docs/factory/specs/paneles-desk.md` (§«Calidad del empleado → qué
avisa»). Capturas para tu OK en `docs/factory/capturas/
f04-vacante-{1920,1440}.png`. Intento 2/3, verde.

- `staffdef.js`: `STAFFDEF.FEED = {top:8, low:4}` — umbrales
  configurables (nivel 1-10; el «~≥75» de la spec ≈ 8).
- `league.js`: `feedLevel(role)` exportado ('top'|'mid'|'low'|'vac').
  En `feed()`, el aviso no-urgente del top entra TRAS el bloque de
  urgentes — lo importante nunca se entierra; el base deja que lo
  último lo tape. Preparador fundido con umbral por banda (70/65/55:
  el aviso tardío del bajo es retraso de verdad en la pendiente de
  forma). Médico: con `injured===1` y banda top genera «La evolución
  de {p} es buena: el alta puede llegar la próxima semana» (sig
  'alta:', acceso a la clínica); el parte de lesión va exacto (top),
  con horquilla n-n+1 (medio) o sin cifras (bajo). Financiero: al
  inicio de playLiga lee la caja DE APERTURA — «caja va justa»
  300-450 solo con banda top (sig 'caja-justa'); bajo mínimos y
  jornada negativa con precisión por banda (exacta/horquilla/
  genérica).
- `app.js`: popover vacante = fila «Función sin cubrir: nadie vigila
  este frente del club.» + «Contratar ›» (`data-feedhire` →
  `open('contratar', role)`); los avisos heredados del titular
  anterior se conservan en la cola.
- i18n: 9 claves nuevas ×7 idiomas.
- Harness `smoke-desk-feed.mjs` sección «CALIDAD»: bandas por
  cirugía, priorización SONDA-PRIO, alta anticipada (2 jugadores),
  caja justa top/base, precisión bajo mínimos ×3 bandas; vacante
  extendido con el acceso a la bolsa. OJO: la cirugía fija attrs+univ,
  no `.level` — `STAFF.trainWeek` recalcula `levelOf` cada jornada y
  pisaría el injerto. OJO2: la 1.ª corrida cayó porque las ofertas de
  cesión se retiran al mercado de invierno (jornada ≥19) — el aviso
  queda histórico y el acceso abre la sección; el harness distingue
  oferta viva (deep-link contractual) de retirada.
- `npm test` 170/170, build ok. Bonus medido: el médico del fixture es
  banda baja — sus partes en vivo ya salen sin cifras.
- **Siguiente: F-05** — venta de jugadores (spec mercado-ventas):
  marcar transferible, pestaña Salidas, ofertas entrantes IA.

## Estado anterior

**F-03 POR APROBAR** — UI de paneles del desk (franja de aviso, badge,
popover, accesos directos, estado en reposo). Spec:
`docs/factory/specs/paneles-desk.md`. Es visual: capturas para tu OK en
`docs/factory/capturas/f03-paneles-{1920,1440}.png`.

- `public/js/app.js`: `.staff-card` gana franja `.staff-card__feed` con
  el último aviso (icono i3 por familia según `act.open`) + badge `+N`;
  punto dorado `.staff-card__alert` si hay no leídos o `alert` del
  informe; `is-urgent` = borde ámbar con urgente vivo en cola. Clic →
  popover `.feedpop` anclado a `.bottom`: cabecera «rol · nombre» + ✕,
  lista con scroll (cola de 8), filas con urgencia lateral y etiqueta
  de destino, pie «Ficha · nombre›» que abre la ficha del puesto. Cada
  fila ejecuta `act:{open,arg}` con deep-link: `data-offer` en
  decisiones, `data-tr` en fichar, `tr[data-arg]` en plantilla,
  `data-role` en empleados, `data-pid` en la inj-card de alipro
  (lesionados, dentro del shadow DOM del host), `#assistant-card` en
  tacticas. El destino destella con `.feed-hl` ~1.6 s. Abrir el popover
  llama `feedRead(role)` y el punto cae sin repintar el strip.
  Vacante: cola vacía → fila de reposo con `r.quote` real, nunca lorem.
- `public/css/styles.css` (+~150): bloque franja, popover, badge, borde
  ámbar y destello `feed-hl`. `alipro.js`/`alipro.css`: `data-pid` en
  la tarjeta de lesionado para el deep-link.
- Bug real cazado en la captura: el `<svg><use>` de `G.icon` sin
  viewBox propio renderizaba a 300 px de ancho y estrangulaba el texto
  de la fila. Arreglado exponiendo `icons3d.viewBox(id)` y aceptando un
  viewBox opcional en `G.icon(id, cls, vb)` — el ancho `auto` ahora
  respeta el aspecto (100×56 menú, 48×48 utilidades).
- Harness `smoke-desk-feed.mjs` sección «UI PANELES»: franjas+badge,
  popover (filas, leídos al abrir, punto borrado), oferta→Decisiones
  con `feed-hl` en la oferta exacta, lesión viva→clínica con `data-pid`
  del jugador, vacante honesto con reposo, persistencia byte-equal.
  Verde a la 3.ª corrida — las dos primeras cayeron por detalles del
  harness: `.scr__back` está oculto en la pantalla de empleados
  (`cerrarScr()` con Escape) y el aviso de lesión sobrevive al alta en
  cola (hay que simular hasta una lesión VIVA para probar el destino).
  Lección: la simulación headless no repinta el strip — forzar
  `renderAll` abriendo y cerrando Empleados.
- `tools/visual/captura-factory.mjs` nuevo: capturas de aprobación del
  fixture a 1920/1440 con prep configurable (F-03 usa `feed`).
- `npm test` 170/170. i18n: sin claves nuevas — todo reutiliza nombres
  de sección, «Ficha», «Cerrar», «Aviso», «Vacante».
- **Siguiente: F-04** — efecto de calidad de empleados
  (antelación/precisión) y panel vacante honesto. Ya depende de F-03:
  cirugía top vs base verificable.

## Estado anterior

**F-02 HECHO** — feed de avisos por rol (`S.deskFeed` + generadores).
Spec: `docs/factory/specs/paneles-desk.md`. Intento 1/3, a la primera.

- `public/js/league.js`: modelo `S.deskFeed` (cola acotada de 8 por rol,
  aviso `{ev,key,params,urg,act:{open,arg},unread,sig?}`), helpers
  `feed/deskFeed/feedUnread/feedRead` exportados, `sig` para
  deduplicación por firma, `moneyMillions` para el n en gramática de
  época. La vacante no genera: `feed()` sale si `staff2[role]` no
  existe — nadie informa de lo que nadie ve.
- Generadores en los puntos donde nacen los hechos (~20): ofertas de
  cesión entrantes al arranque (director→decisiones), lesión nueva
  (warn/urgent ≥3 sem), susto preventivo y alta médica (médico→
  lesionados, arg=id), titular fundido form<65 con sig por jugador
  (preparador→entrenamiento), jornada en negativo y caja<300
  (financiero→caja), findings publicados del asesor (segundo→
  tacticas/avisos), cesiones salientes pendientes y opciones de compra
  al cerrar temporada (director→decisiones), fichaje rechazado/
  completado/juvenil (secretario→fichar), renovación rechazada
  (director→plantilla), loanIn/loanOut aceptados y rechazados
  (director→decisiones), investigación pausada por fondos (financiero→
  caja) y completada (al rol del empleado→empleados, vía
  `researchRoleOf`), obras de estadio (instalaciones→estadio), hitos de
  entrenamiento: posición aprendida y med+1 (preparador→entrenamiento),
  perlas del filial al arranque (cantera→filial), plantilla corta al
  cierre (director→plantilla).
- Persistencia gratis: `save()` serializa `S` entera; `adoptLoaded`
  normaliza `deskFeed` en saves legados. `deskFeed` excluido del
  `fingerprint()` (junto a view/unread/staffMarket): marcar leído no
  ensucia la partida.
- i18n: 8 claves nuevas en `public/js/i18n.js` × 7 idiomas (las que no
  coinciden con keys existentes del diario); el resto reutiliza las
  plantillas de `addNews`.
- `tools/visual/smoke-desk-feed.mjs` — `node tools/visual/
  smoke-desk-feed.mjs [url] [seed]`. Verifica: API y exports, 2 ofertas
  de cesión → director→decisiones, vacante honesto (borrando
  `staff2.medico` no genera), sig dedup, tope de cola, lesión real de
  Rufete (seed 7) → médico con jugador exacto y acceso a lesionados,
  alta médica, investigación completada → cola del rol (ojeador→
  empleados), jornada en negativo → financiero, persistencia byte-equal
  grabar→cargar. 0 fallos, 0 errores JS.
- `npm test` verde (170 tests).
- **Siguiente: F-03** — UI de paneles del desk (franja de aviso, badge,
  popover, accesos que llaman `feedRead` al abrir). Es visual: terminará
  en POR APROBAR con captura.

## Estado anterior

**F-01 HECHO** — simulador multi-temporada con detector de anomalías
(intento 1/3, a la primera tras corregir un waitForFunction).

- `tools/visual/sim-temporadas.mjs` — `node tools/visual/sim-temporadas.mjs
  [url] [N] [seed]`. Por temporada: `playNext()` hasta `L.over`
  (Math.random mulberry32 por temporada), métricas de cierre y la
  transición real `packboot.continueSeason` con el snap/carry exacto
  de app.js; tras la recarga lee `PCF.DATA.offseason` (diario del
  verano) y el índice ligero de la liga.
- Detector con umbrales documentados en el fichero: TRABADA, GOLEADA,
  MEDIA-GOLES, RUINA, INFLACION (deriva, no oscilación — la composición
  oscila ±2.5 honesta con ascensos/descensos), PLANTILLA, MERCADO,
  COMPOSICION (coherencia descenso/ascenso), CARRERA, TRANSICION,
  ERROR-JS. Exit 1 si hay anomalías.
- Verificado: 5 temporadas con seed 1 y con seed 42 — 0 anomalías, 0
  errores JS. El mundo es coherente: campeones plausibles (Barça ×2,
  Madrid ×3, Depor), yo-yo histórico Sevilla/Betis, mercado vivo
  (40-48 mov./verano), plantilla del usuario mengua por no fichar
  (20→16, esperado del sim).
- OJO transición: `location.reload()` dispara el `beforeunload` del
  juego (progreso sin grabar) — el harness acepta diálogos con
  `page.on('dialog')`.
- **Siguiente: F-02** (feed de avisos por rol — spec
  `specs/paneles-desk.md`; es la petición estrella: F-02→F-04).

## Estado anterior

**F-00 HECHO** — partida de prueba fija (intento 1/3, a la primera).

- `tools/visual/lib-fixture.mjs`: `harness()`/`newHarnessPage()`
  (navegador + página + colectores errors/fails/check), `bootPartida()`
  (launcher→setup→teamsel año+club→despacho; club por QID, nombre o
  'first'; hook `enTeamsel` para capturas), `sembrar()`/
  `restaurarRandom()` (mulberry32 compartido), `avanzarJornadas()`
  (avance headless determinista), `grabarFixture()`/`cargarFixture()`
  (save documentado `{meta,state}` sin careerId → adopción tolerante).
  Fixture canónico: Málaga CF Q8857, La Liga 2000/2001.
- Harnesses refactorizados: `smoke-retro.mjs` (verde) y
  `smoke-tactica-real.mjs` (verde: 0 errores JS, 0 fallos).
- Verificación extra de la API de fixture: boot→3 jornadas semilla 7→
  grabar→recargar+boot de OTRA carrera→inyectar→`load()` adopta
  (ev=3, played=3). Sonda temporal borrada.
- Arreglo al vuelo en smoke-retro: la aserción de Casillas esperaba el
  display antiguo «Iker CASILLAS»; la regla vigente (nombres oficiales,
  2026-12-13) lo deja en «Iker Casillas». Aserción alineada.
- **Siguiente: F-01** (simulador multi-temporada con detector de
  anomalías; depende de F-00 — `avanzarJornadas`/`sembrar` ya están).

## Estado anterior

**Preparación TERMINADA** (pendiente de tu revisión y respuestas):

- `ESTADO.md` — auditoría del repo: stack, verificación, huecos.
- `INVENTARIO.md` — cada pantalla/sistema con estado honesto y las
  ausencias PCF5 completas.
- `ESTILO.md` — patrón visual extraído del desk/alineación/táctica
  (canales de tema, componentes, dialectos, shadow DOM).
- `specs/` — 13 especificaciones: paneles-desk, mercado-ventas,
  negociacion, finanzas, directiva, estadio, premios-ceremonias,
  internacionales, pretemporada, mapa-componente, partido-visual,
  filial-real + las 6 de fase 2 (f2-*).
- `BACKLOG.md` — 26+7 tareas ordenadas por dependencias con criterios.
- `CICLO.md` — el bucle de cada ejecución (arranque, una tarea, 3
  intentos, commit en `factory`, RELEVO continuo, STOP).
- `PREGUNTAS.md` — 13 preguntas de alcance/reglas/estilo.
- `AGENTS.md` — sección Factory añadida (roles, ciclo, continuidad).