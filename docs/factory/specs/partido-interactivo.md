# SPEC — Partido interactivo (jugable con teclado) + su configuración

Depende de: partido visual V1-V3 (F-21→F-23, visor 2D sobre los eventos
del sim). Referencia PCF5: el partido podía jugarse en modo interactivo
con el teclado, y existía una pantalla de configuración del partido con
REDEFINICIÓN DE TECLAS. El usuario echó en falta ambas cosas
(2026-12-28, sesión 41): «no encontré el partido interactivo, pantalla
de configuración de partido interactivo como la redefinición de teclas
etc». Esta spec responde a esa orden — no hay decisión pendiente.

## Reglas

1. **Pantalla de configuración del partido** (PI-1):
   - Accesible desde Opciones y desde la previa de cada partido.
   - Modo por defecto del usuario: resultado rápido / crónica / visual /
     interactivo. Velocidad por defecto. Comentarios sí/no.
   - **Redefinición de teclas**: tabla acción → tecla con captura al
     pulsar («pulsa una tecla…»), conflicto detectado y avisado,
     restaurar defectos. Acciones mínimas: arriba/abajo/izquierda/
     derecha, pase, tiro, regate/rápido, cambio de jugador, pausa.
   - Persistencia en el save (`S.mcfg.keys`/`S.mcfg.mode`…) con
     migración cero y defectos razonables (cursores + Z/X/C/Espacio/P).
2. **Modo interactivo** (PI-2):
   - Sobre el visor 2D: el usuario controla al jugador de su equipo más
     cercano al balón (cambio manual con su tecla), arcade simple estilo
     PCF5 — sin física de simulación seria: movimiento, pase a compañero
     en dirección, tiro con potencia por tiempo de pulsación.
   - El resto de jugadores los mueve la lógica del sim/formación; el
     rival lo controla la IA con la misma nitidez.
   - Pausa para cambios/táctica como en el modo visual.
3. **Integración** (PI-3): el resultado del partido interactivo es el
   resultado oficial de la jornada (mismos hooks que simMatch:
   estadísticas, lesiones, sanciones, moral, prensa). Nada de partidos
   «de mentira»: si se juega, cuenta.
4. **Visual primero** (ESTILO §0.1): la pantalla de configuración es
   visual — diagrama del teclado/campo, no un formulario de texto.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Preparador físico | medio→alto | Los jugadores controlados por IA aguantan mejor el ritmo en tramo final. |
| Segundo / asesor | bajo→alto | Sugerencias en pausa con evidencia del tramo jugado. |

## Criterios

- Harness `smoke-partido-interactivo.mjs`: configuración persiste tras
  save/load, redefinición de teclas con conflicto detectado y restaurar
  defectos, el modo interactivo arranca/pausa/termina y su resultado
  entra en la clasificación y estadísticas como uno simulado.

## PI-4 — simulación viva PCF5 (2026-12-30)

Referencia obligatoria: `PCFutbol-preserve/docs/PCF5-log.md` (2026-11-19,
«juega solo»; item F del 2026-11-11). En el PCF5 real el modo interactivo
es una **simulación viva**: sin input el partido continúa, la IA mueve a
los 21 jugadores no controlados, el indicador cambia de jugador por
auto-selección y el teclado pilota únicamente al activo. El objetivo no es
convertir el visor en un visor con teclas, sino jugar al fútbol contra la
máquina.

Reglas del slice:

1. **Cambio de jugador honesto**: `change` solo mueve el control; nunca
   teleporta ni reasigna el balón. Solo el portador controlado puede
   pasar/tirar; un activo sin balón puede presionar, desmarcarse o ser
   receptor.
2. **Auto-selección**: sin selección manual reciente, el control salta al
   jugador útil del momento — receptor al recoger un envío propio, el más
   cercano al balón suelto o al portador rival al defender — con memoria
   corta para no parpadear.
3. **Piloto automático del activo**: si no hay dirección pulsada, el
   jugador controlado sigue la jugada como en PCF5: presiona al portador
   rival, corre al balón suelto si es el mejor hombre, se ofrece en ataque
   o vuelve a su zona. Cualquier dirección pulsada toma el mando al
   instante.
4. **Atributos reales mínimos** (datos del pack, no decorados): VE gobierna
   carrera; PA velocidad/precisión del pase; TI/FE remate; EN robo y
   resistencia al regate; PO alcance del portero. Si faltan params se usa
   la media del jugador o 70 neutro.
5. **Observabilidad**: `state().arcade` expone `auto`, `manualCtl`,
   `attrs` resumidos y contadores suficientes para que el harness juegue y
   verifique la simulación viva.

Criterio jugable: con cero input el partido sigue moviéndose y el activo
presiona/persigue; con input el usuario siente control directo; cambiar de
jugador no altera la posesión. `smoke-partido-interactivo.mjs` debe probar
las tres cosas end-to-end.

## PI-5 — placa/HUD del jugador controlado (2026-12-30)

Referencia obligatoria: capturas reales del simulador de PCF5 conservadas en
la evidencia del preserve (`PCF5-log` item F: «HUD de jugador controlado
(nombre+escudo+foto en esquina)»; la captura `partido-3d.jpg` de la versión
traducida muestra el molde exacto: mini-equipación, dorsal grande, apellido
en itálica blanca con sombra, foto real en marco azul y filete inferior, en
la esquina inferior derecha del campo).

Reglas del slice:

1. **La placa sigue al activo**, no solo al portador: en interactivo cambia
   con la selección manual y con la auto-selección; en visionado sigue al
   hombre útil/portador como hasta ahora. Una sustitución repinta la placa
   con el entrante.
2. **Identidad real**: dorsal real cuando existe, nombre corto real, qid del
   jugador para buscar su foto cosechada (`media/jugadores/<qid>.webp`) y
   mini-equipación procedural con los colores del club. Si falta la foto se
   usa `img/no_player.jpg` — nunca avatar de muñeco.
3. **Calco visual PCF5**: la placa vive sobre el césped en la esquina
   inferior derecha, sin caja de formulario; composición horizontal
   equipación + dorsal + nombre + foto, texto blanco itálico grande con
   sombra negra y filete/base metálica azul. No tapa la botonera ni genera
   scroll general.
4. **Observabilidad**: el harness puede leer `.mviz__tag` con
   `.mviz__tag-photo`, `.mviz__tag-num` y `.mviz__tag-name`, comprobar que
   la foto resuelve o cae honestamente a `no_player.jpg`, y que cambiar de
   jugador repinta identidad y foto.

Criterio jugable: durante el interactivo el usuario reconoce al instante a
quién pilota como en PCF5; el cambio manual/auto se refleja sin reiniciar el
partido y las sustituciones no dejan la placa fantasma del saliente.
`smoke-partido-interactivo.mjs` debe probarlo end-to-end.


## PI-6 — regate y protección con la tecla C (2026-12-30)

Referencia obligatoria: la evidencia PCF5 ya conservada en
`PCFutbol-preserve` — el interactivo real es una simulación viva
(`PCF5-log` 2026-11-19, «juega solo»; item F: input por scancodes y HUD
del controlado) y los documentos del simulador propio exigen que el
regate combine control, regate, agilidad/equilibrio y velocidad con
orientación, espacio, rival, timing y riesgo (`04_SIMULATION_AND_PHYSICS.md`
§7; `05_PLAYER_ATTRIBUTES.md` §3/§7). En nuestro pack esas capacidades
viven en los params reales: AG = regate, VE = velocidad, CA = calidad y
EN = entradas del defensor.

Reglas del slice:

1. **La C no es solo sprint**: al pulsarla con balón y dirección nace un
   arranque de regate (una vez por enfriamiento). Mantenerla sigue
   acelerando como hasta PI-5; lo nuevo es la acción de regate/protección.
2. **Duelo contextual**: si un presionador está cerca y delante, el
   arranque se resuelve contra él. AG manda en la ejecución, VE en el
   pico de carrera, CA estabiliza bajo presión y EN del defensor cierra
   la puerta. El azar es acotado: un crack gana más, no siempre.
3. **Éxito y fracaso honestos**: el éxito supera al presionador (breve
   queda vendido) y mantiene el balón controlado; el fracaso separa el
   balón — queda suelto o expuesto, nunca teletransportado ni robado por
   decreto. Sin presión clara el arranque es una conducción protegida.
4. **Lectura visual**: el regate deja una señal corta sobre el campo
   (destello/estela pegada al jugador o balón), sin tapar el HUD ni la
   botonera y sin scroll general.
5. **Observabilidad**: `state().arcade` expone `attrs.AG`, el regate
   vivo/último resultado y contadores de arranques/duelos ganados/
   perdidos suficientes para que el harness lo juegue end-to-end.

Criterio jugable: el usuario puede encarar con flechas + C, ver el
arranque, superar a un presionador cuando la ejecución gana y sufrir la
pérdida/separación cuando fuerza un mal regate. `smoke-partido-interactivo.mjs`
debe probar disparo de la acción, efecto de atributos, éxito/fracaso y
persistencia del resto del flujo interactivo.

## PI-7 — entradas y faltas (2026-12-30)

Referencia obligatoria: la evidencia PCF5 conservada en `PCFutbol-preserve`.
El simulador propio exige entrada/interceptación contextual —distancia,
ángulo, velocidad relativa, timing, atributo defensivo y riesgo de falta—
y advierte que una entrada fallida deja al defensor fuera de la jugada
(`02_REQUIREMENTS.md` ACT-007/ACT-012, `04_SIMULATION_AND_PHYSICS.md` §7,
`05_PLAYER_ATTRIBUTES.md` Tackling/Composure/Balance). El PCF5 real tiene
faltas, tarjetas, expulsiones, lesiones y penaltis como sucesos del partido
interactivo (`PCF5-log` 2026-11-12: FALTA→CAMBIO, tarjeta roja/ama,
`img\partido\tarjeta roja/ama.bmp`, tabla de eventos con penalti según
falta fuera/dentro del área).

Reglas del slice:

1. **El robo por contacto deja de ser automático**: cuando un defensor
   llega al portador se resuelve una entrada. EN manda en la ejecución,
   VE ayuda a llegar, CA estabiliza; el portador resiste con AG/CA/VE.
   La geometría (distancia, por delante/por detrás, velocidad relativa)
   y el timing modifican el resultado dentro de cotas legibles.
2. **Entrada manual y de IA**: la C, además de sprint/regate, es la
   entrada cuando el controlado defiende cerca del portador rival. Si el
   jugador no la pulsa, el contacto sostenido acaba en una entrada de
   contención — el partido sigue «jugando solo» como en PCF5. Los
   defensores movidos por IA usan la misma resolución.
3. **Tres resultados honestos**: entrada limpia (robo), entrada fallida
   (el defensor queda vendido un instante y el atacante sigue) y falta.
   La falta detiene la jugada y reinicia la posesión del equipo perjudicado
   en el punto; no hay penaltis ni lesiones todavía en este slice.
4. **Disciplina real**: cada falta calcula su dureza por geometría y
   velocidad. Puede quedar en falta simple, amarilla, segunda amarilla o
   roja directa. En el interactivo la disciplina ya no sale del sorteo
   fijo de la previa: nace de estas entradas. Las tarjetas del usuario
   entran en la crónica oficial, matchStats y sanciones por la vía de
   `liveCommit`; las del rival quedan narradas con el nombre visible del
   jugador ligero.
5. **Lectura visual y observabilidad**: la entrada deja un destello corto
   verde/rojo/oro según limpio/fallo/falta; `state().arcade` expone
   `lastTackle` (resultado, probabilidades, geometría, infractor/víctima,
   tarjeta) y contadores de entradas ganadas/perdidas/faltas/tarjetas por
   equipo para que el harness lo juegue end-to-end.

Criterio jugable: el usuario puede defender de verdad — llegar, temporizar
la C y robar—; una entrada mala deja pasar al atacante y una entrada por
detrás a velocidad puede costar falta y tarjeta oficial. El harness debe
probar una entrada limpia, una falta controlada con su reinicio y la
persistencia del resto del flujo interactivo.

## PI-8 — expulsión real en el campo (2026-12-30)

Referencia obligatoria: la evidencia PCF5 conservada en `PCFutbol-preserve`.
El partido original tiene tarjetas y expulsiones como sucesos vivos —no solo
una línea de crónica— y la gestión posterior distingue al titular sancionado
(`PCF5-log` 2026-11-12: `tarjeta roja/ama.bmp`; 2026-11-13/16: titular
sancionado y obligación de corregir la alineación). En nuestro PI-7 la roja ya
nace jugada de las entradas; este slice cierra su consecuencia inmediata.

Reglas del slice:

1. **El expulsado abandona el campo al instante**: una roja directa o una
   segunda amarilla retira el punto del infractor durante el resto del
   partido. En el interactivo el equipo se queda con un jugador menos de
   verdad; en el visor no interactivo la misma honestidad visual se aplica
   cuando la crónica emite la roja fija sorteada.
2. **Sin reemplazo reglamentario**: el expulsado no puede ser sustituido ni
   reingresar. El panel de cambios lo muestra inhabilitado —no ofrece un
   relevo imposible— y `liveSub` lo rechaza también por la vía directa.
3. **Continuidad de la jugada**: si el expulsado era el controlado, el anillo
   pasa al compañero útil más cercano; si tenía relación con el balón, la
   posesión queda coherente (el balón no desaparece con él). Los demás
   jugadores conservan sus puestos: jugar con diez es el castigo.
4. **Integración oficial intacta**: el evento sigue entrando en crónica,
   `matchStats` descuenta minutos desde la expulsión y la sanción de un
   partido se aplica en el cierre por la vía ya existente. Las rojas del
   rival ligero solo retiran su punto y quedan narradas con nombre visible.
5. **Observabilidad**: `state().arcade` expone los expulsados, el número de
   jugadores de campo vivos por equipo y la traza `expulsion`, suficiente
   para que el harness verifique la consecuencia sin inspeccionar pixels.

Criterio jugable: una segunda amarilla o roja nacida de una entrada real deja
al equipo con diez en el campo, el control no queda en un fantasma, el panel
de cambios no permite reemplazar al expulsado y el resto del partido continúa
jugándose. `smoke-partido-interactivo.mjs` debe probarlo end-to-end.


## PI-9 — penalti jugado dentro del área (2026-12-30)

Referencia obligatoria: la evidencia PCF5 conservada en `PCFutbol-preserve`.
La tabla del simulador original distingue la falta fuera/dentro del área desde
`f_407db0`; dentro emite el suceso PENALTY (`PCF5-log` 2026-11-13). La captura
real `iteml44` documenta la cadena completa: banner **PENALTY**, silbato,
carta del lanzador y después gol o continuación (`snap_0162_M00_12`,
`snap_0172_M00_13`; SFX `PEN15205`). En nuestro PI-7 la falta ya nace de la
entrada, pero toda falta reinicia igual: este slice separa el área y convierte
la infracción en un lanzamiento real.

Reglas del slice:

1. **Geometría honesta del área**: una falta cometida sobre el atacante
   dentro del área grande (según el campo lógico del visor y el lado real
   que ataca) es penalti. Fuera del área sigue el libre/reanudación de PI-7.
   La decisión usa el punto de la infracción y queda expuesta en
   `lastTackle`/`foul` como `penalty`.
2. **Presentación PCF5**: el partido se detiene, suena el silbato del
   partido, aparece una placa/banner «Penalti» con la carta del lanzador
   (nombre y foto real o `no_player.jpg` — nunca muñeco) y el balón se
   coloca en el punto de penalti. No hay scroll general ni cromo de
   formulario.
3. **Lanzamiento jugado del usuario**: si el penalti es a favor, el
   lanzador es el designado real de la pizarra que esté en el campo (o el
   mejor por TI en la degradación honesta), queda controlado y el míster
   lanza con dirección arriba/abajo y potencia por pulsación de tiro. TI/FE
   gobiernan la ejecución y PO del portero la parada. Gol, parada/rechace
   o fuera son resultados posibles; no hay autogol decretado.
4. **Penalti rival**: si la falta la comete el usuario dentro de su área,
   el rival ligero ejecuta el lanzamiento con la misma resolución de
   puntería/parada y la jugada continúa. El gol o el fallo entra en la
   crónica oficial; el gol del rival cuenta de verdad en el marcador.
5. **Integración oficial**: gol de penalti del usuario entra como gol
   oficial de su lanzador (`¡Gol de penalti de {p}!`, Pichichi incluido);
   el fallo queda narrado. La infracción y cualquier tarjeta de PI-7
   siguen su cadena oficial sin desaparecer. El resorteo de pausa no puede
   borrar un penalti ya lanzado.
6. **Observabilidad**: `state().arcade` expone `penalty` vivo/último
   resultado (lado, lanzador, portero, probabilidad, potencia, dirección,
   resultado), contadores de penaltis y traza `penalti`/`penalti-gol`/
   `penalti-fallo` suficiente para que el harness lo juegue end-to-end.

Criterio jugable: una entrada faltosa dentro del área produce el lanzamiento
—no un libre—; a favor el usuario apunta y carga el remate, en contra el
rival lo ejecuta; gol/parada/fuera y la crónica oficial coinciden.
`smoke-partido-interactivo.mjs` debe probar la detección dentro/fuera, la
presentación, un lanzamiento real y la integración en marcador/crónica.

## PI-10 — lesiones nacidas de entradas (2026-12-30)

Referencia obligatoria: la evidencia PCF5 conservada en `PCFutbol-preserve`.
El original documenta la cadena FALTA→CAMBIO como suceso del partido —la
pantalla de sustitución aparece por lesión/expulsión— y conserva SFX de
LESION junto a las tarjetas (`PCF5-log` 2026-11-09/12/13: overlay de cambio
intermitente según lesión/expulsión; 2026-11-12: «Lesión ya vista»; sfx
`Pen*/Les*`). En nuestro PI-7 la falta ya nace de la entrada, pero el golpe
solo produce libre/penalti y disciplina: este slice convierte la dureza en
riesgo físico real.

Reglas del slice:

1. **Riesgo causal, no lotería suelta**: solo las faltas jugadas pueden
   lesionar en el interactivo. La probabilidad crece con severidad,
   entrada dura/por detrás y velocidad relativa; CA/EN del receptor y la
   prevención médica existente mitigan. Una entrada limpia o un simple
   contacto nunca producen parte.
2. **Consecuencia inmediata en el campo**: el lesionado queda caído o
   visiblemente mermado (ritmo castigado y sin entrada/regate completo)
   hasta que el míster lo sustituye. Si el lesionado es rival ligero, la
   IA lo retira por un suplente visible cuando lo tiene; si no, sufre la
   misma merma. No hay teleporte de balón ni curación mágica.
3. **Parada médica y cambio honesto**: la jugada se detiene tras la falta,
   aparece una placa/carta de lesión con foto real o `no_player.jpg` y, si
   es jugador del usuario, el partido queda pausado con el panel de
   cambios disponible. El relevo usa la vía real `liveSub` — mismo tope,
   mismos inhabilitados, sin sustituciones extra reglamentarias.
4. **Integración oficial**: si el lesionado es del usuario, la baja nace
   en el acto con tipo/semanas reales del sistema de enfermería (misma
   distribución y prevención por familia), entra en noticias/feed del
   médico y queda en crónica del partido. El sorteo genérico post-partido
   no puede volver a lesionar al mismo jugador en esa jornada.
5. **Observabilidad**: `state().arcade` expone `injury`/`lastInjury`
   (víctima, infractor, severidad, probabilidad, tipo/semanas si el parte
   ya existe, lado, estado) y contadores por equipo suficientes para que
   el harness lo juegue end-to-end.

Criterio jugable: una entrada faltosa dura puede producir la lesión; el
partido se para, la carta identifica al jugador, el usuario puede sustituir
por la vía real y el parte aparece en enfermería/crónica; un jugador que
sigue golpeado corre peor. `smoke-partido-interactivo.mjs` debe probar la
probabilidad causal, la presentación, la sustitución real y la persistencia
oficial.


## PI-11 — córners y saques de banda jugados (2026-12-30)

Referencia obligatoria: la evidencia PCF5 conservada en `PCFutbol-preserve`.
El original trata las paradas de balón parado como escenas de colocación —la
pausa de colocación de un córner quedó documentada en el propio partido— y su
comentario sonoro tiene familia de SAQUES junto a faltas, penaltis y goles
(`PCF5-log` 2026-11-24: silbato en saque/parada y pausa de colocación del
córner; 2026-11-11/13: `SFX\COMENT` con saques y goles). En nuestro PI-3 ya
existe la regla honesta de líneas y contadores, pero el saque resucita la
posesión en el mismo frame: este slice convierte lateral y córner en jugadas
reales.

Reglas del slice:

1. **Escena de colocación**: lateral y córner detienen el partido un instante
   y componen el tableau sobre el campo lógico: ejecutante en la línea/esquina,
   compañeros ofreciéndose o cargando el área, defensores y portero colocados.
   Aparece una placa calcada a la gramática PCF5 del penalti —banner del saque
   y carta del ejecutante con foto real o `no_player.jpg`; nunca muñeco ni
   formulario.
2. **Lateral jugado**: si saca el usuario, el ejecutante queda controlado y el
   míster orienta con las teclas; el pase lanza el saque hacia el compañero
   ofrecido en esa dirección. El rival ligero ejecuta solo tras la pausa. El
   balón no se materializa controlado: vuela, puede ser interceptado y lo
   recoge de verdad quien llega.
3. **Córner jugado**: el lanzador real por oficio de balón parado (PA/CA, con
   degradación honesta) saca desde el arco. El usuario carga y orienta al
   primer/segundo palo; PA/CA gobiernan la precisión. El centro busca a un
   rematador real cargando el área y queda vivo —recepción, despeje, rebote o
   continuación; si después nace un gol del usuario entra por la vía oficial
   ya existente. El rival ligero centra y remata con la misma geometría, sin
   goles decretados. Para que el córner del usuario exista de verdad en la
   simulación, los guantes del portero cuentan como último toque: una parada
   puede rebotar al área o desviarse por la línea según potencia, palo y PO.
4. **Continuidad y reglas**: el sello del reinicio no cambia por un robo de
   proximidad durante la colocación. No hay scroll general, la pausa médica o
   de cambios no puede dejar un saque fantasma y las líneas siguen resolviendo
   si el centro se marcha.
5. **Observabilidad**: `state().arcade` expone `setpiece` vivo/último resultado
   (tipo, lado, ejecutante, receptor/rematador, precisión, resultado y fase) y
   contadores de saques ejecutados/interceptados suficientes para que el
   harness lo juegue end-to-end.

Criterio jugable: sacar una banda o un córner ya no equivale a «posesión
instantánea»: el usuario ve la colocación, ejecuta con sus teclas y el balón
tiene que llegar de verdad; el rival hace lo mismo. `smoke-partido-interactivo.mjs`
debe probar una banda jugada, un córner jugado, la presentación y la
persistencia del resto del flujo interactivo sin alargar el partido con una
segunda corrida.

## PI-12 — saque de puerta/portero con consecuencia real (2026-12-30)

Referencia obligatoria: la evidencia PCF5 conservada en `PCFutbol-preserve`.
El original distingue balón en juego, detenido, fuera y reinicio
(`docs/simulador propio/ArcadeFootballEngine_Documentacion/02_REQUIREMENTS.md`,
SIM-006) y trata las paradas como escenas jugadas, no como teletransporte de
posesión; el propio PCF5 tiene comentario/silbato de saques y pausa de
colocación en balón parado (`PCF5-log` 2026-11-24). En nuestro PI-3/PI-11 la
línea ya distingue córner y saque de puerta, pero el saque de puerta sigue
materializando la posesión cerca del área: este slice lo convierte en una
salida real del portero.

Reglas del slice:

1. **El portero saca de verdad**: cuando el último toque atacante manda el
   balón por la línea de fondo, el partido compone una escena de saque de
   puerta. El ejecutante es el portero real del equipo defensor si sigue en
   campo; el balón queda en el área pequeña/frontal corta y los jugadores se
   colocan en una salida legible (centrales/carrileros ofrecidos, delanteros
   rivales presionando). Placa calcada a la gramática PCF5 —banner «Saque de
   puerta» y carta del portero con foto real o `no_player.jpg`.
2. **Dos salidas jugables**: si el portero es del usuario queda controlado.
   La tecla de pase orienta una salida corta hacia el compañero ofrecido; la
   tecla de tiro carga un envío largo cuya potencia y dirección deciden la
   zona de caída. El rival ligero elige y ejecuta solo tras la pausa, con la
   misma geometría.
3. **Atributos con efecto**: PA gobierna velocidad/colocación del envío, CA
   estabiliza la precisión bajo presión y PO ayuda al saque largo del portero
   sin convertirlo en lanzador de campo. El error queda acotado y observable;
   no hay receptor decretado ni posesión instantánea.
4. **Consecuencia real**: el balón vuela y puede ser interceptado, bloqueado
   o recogido por quien llega. Un mal saque corto bajo presión puede ser un
   regalo; un envío largo puede ganar metros o devolver la iniciativa al
   rival. Las líneas, la continuidad, expulsiones/cambios/pausa y la regla de
   último toque siguen intactas.
5. **Observabilidad**: `state().arcade` expone el `setpiece`/`lastSetpiece`
   de tipo `saque` (portero, receptor/zona, potencia, precisión, resultado,
   si fue corto/largo y manual/auto) y contadores suficientes para que el
   harness lo juegue end-to-end.

Criterio jugable: un tiro desviado ya no equivale a «posesión instantánea del
defensor»: el usuario ve al portero colocado, decide salir corta o larga con
sus teclas y sufre/disfruta la consecuencia del balón vivo; el rival hace lo
mismo. `smoke-partido-interactivo.mjs` debe probar una salida manual corta o
larga, una salida rival automática, la intercepción/recepción honesta y la
persistencia del resto del flujo interactivo. La verificación vive en el mismo
harness; cuando la cascada destructiva de PI-10/PI-7/PI-8 acopla el resultado,
PI-12 puede usar una segunda corrida limpia del mismo fixture para no convertir
la prueba en una lotería de expulsiones ajenas.


## PI-13 — falta directa jugada (2026-12-30)

Referencia obligatoria: la evidencia PCF5 conservada en `PCFutbol-preserve`.
La tabla del simulador original distingue la falta fuera/dentro del área antes
de emitir el suceso (`PCF5-log` 2026-11-13: ids 5/7 según `[ebp+0x195c]` desde
`f_407db0`), y la falta jugada del interactivo tiene presentación propia con
tarjeta y foto («FALTA — Simeone 14», `iteml20`; estado operativo en
`docs/PCF5.md`). En nuestro PI-7/PI-9 la infracción ya nace de la entrada y el
penalti ya es un lanzamiento real, pero la falta fuera del área sigue devolviendo
posesión instantánea: este slice convierte el libre directo en una jugada de
verdad, adaptando esa gramática al visor 2D.

Reglas del slice:

1. **Reinicio honesto**: una falta fuera del área detiene el partido y compone
   una escena de libre directo en el punto de la infracción. El lanzador es el
   designado real de la pizarra que siga en el campo (`fki`/`fkd` según
   la lateralidad de la falta, con degradación primero al otro designado y
   después por oficio PA/TI/CA); si es del usuario queda controlado. El
   infractor no puede ejecutar su propia falta y el balón queda muerto hasta
   el golpeo.
2. **Barrera y tableau**: la zaga defensora forma una barrera real entre balón
   y portería, con portero colocado y compañeros ofreciéndose alrededor. La
   presentación usa la gramática PCF5 de la falta/penalti —banner «Falta
   directa» y carta del lanzador con foto real o `no_player.jpg`; nunca
   muñeco ni caja de formulario.
3. **Golpeo jugado**: si saca el usuario, el tiro cargado golpea directo a
   puerta con dirección arriba/abajo; la tecla de pase juega en corto hacia
   el compañero ofrecido. El rival ligero elige y ejecuta solo tras la pausa.
   TI/FE firman potencia y error del disparo, PA/CA la salida en corto y PO el
   alcance del portero. No hay gol ni receptor decretados.
4. **Consecuencia real**: el disparo puede ser gol, parada/rechace, palo,
   fuera/saque de puerta o bloqueo de barrera; el balón sigue vivo según las
   reglas ya existentes. El gol del usuario entra por la vía oficial de gol
   jugado; si el rival ligero convierte, también entra como gol oficial de su
   equipo porque el lanzamiento ya ocurrió en el campo. La falta, tarjeta,
   lesión y expulsión de PI-7/PI-8/PI-10 siguen intactas.
5. **Observabilidad**: `state().arcade` expone `setpiece`/`lastSetpiece` de
   tipo `falta` (lanzador, punto, modo, potencia, precisión/calidad, resultado,
   barrera/portero relevante) y contadores de faltas directas ejecutadas,
   bloqueadas y goles suficientes para que el harness lo juegue end-to-end.

Criterio jugable: una entrada faltosa fuera del área ya no equivale a posesión
instantánea: el usuario ve barrera y carta, puede pasar en corto o cargar el
disparo, y el resultado nace de la geometría; el rival hace lo mismo. El
harness debe probar una falta manual del usuario, la presentación, la barrera,
la resolución honesta y una ejecución rival automática. La prueba puede vivir
en la corrida limpia final compartida con PI-12 para no alargar el harness con
otro partido completo.


## PI-14 — descanso real y segunda parte (2026-12-30)

Referencia obligatoria: la evidencia PCF5 conservada en `PCFutbol-preserve`.
El original interrumpe el partido con la pantalla **FINAL PRIMERA PARTE**,
permite entrar en ALINEACIÓN y hacer un cambio real antes de volver, y el
botón SEGUIR reanuda la segunda parte (`docs/PCF5-100.md`, item de
sustitución en partido: editor de alineación desde la pantalla del descanso,
intercambio verificado y «SEGUIR reanuda la 2ª parte»). Además el interactivo
arranca con un saque de centro (`docs/PCF5-log.md`, 2026-11-19). En nuestro
motor la crónica ya emite el evento fijo «Descanso» al 45', pero el visor lo
trata como una línea más y el interactivo sigue corriendo: este slice convierte
ese minuto en una pausa jugable.

Reglas del slice:

1. **Parada real al 45'**: cuando se narra «Descanso» el reloj y la capa
   arcade quedan congelados. No es una línea informativa más: el balón deja
   de moverse y el estado expone el descanso hasta reanudar.
2. **Pantalla de descanso con gramática PCF5**: sobre el césped aparece el
   rótulo «Final de la primera parte», marcador del momento si lo da la
   presentación exterior, botón «Seguir» y acceso visible a Cambios. Nada de
   formulario ni texto de relleno; la pieza usa el mismo acabado de banda/
   carta del partido.
3. **Cambios en el descanso**: el panel de cambios ya existente puede
   abrirse durante la parada y una sustitución hecha ahí usa la vía real
   `liveSub` — mismo tope, mismos inhabilitados, sin cupo extra. La
   reanudación no puede resucitar al jugador retirado ni dejar un control
   fantasma.
4. **Segunda parte desde el centro**: al seguir, los jugadores vuelven a su
   dibujo y el balón nace en el centro con saque del equipo que no movió
   primero en nuestro modelo. En el interactivo la posesión inicial de la
   segunda parte es real y controlable; no hay teleporte posterior ni doble
   descanso.
5. **Observabilidad**: `state()` expone `halftime` y, en arcade,
   `half`/contadores suficientes para saber si el partido está en la pausa,
   si ya se reanudó y quién sacó. El harness debe verificar congelación,
   presentación, cambio real durante el descanso, saque de centro de la
   segunda parte y continuación limpia hasta el final.

Criterio jugable: al llegar al 45' el partido se detiene de verdad; el míster
puede hacer un cambio por la vía real o seguir, y la segunda parte arranca
desde el centro sin romper marcador, crónica, expulsados ni lesionados.
`smoke-partido-interactivo.mjs` debe probarlo end-to-end en una corrida
limpia compartida, sin alargar innecesariamente la cascada destructiva.
