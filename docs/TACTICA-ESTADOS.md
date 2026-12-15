# TÁCTICA — Estados de propuesta completos (T3)

Diseño y verificación del ciclo de vida de las propuestas del asesor
(spec SEGUNDO-ENTRENADOR §04.9 y §09 sesión 7, tarea T3 de
docs/PENDIENTE-SEGUNDO-ENTRENADOR.md). Leer antes de tocar
`analystCardState`/`fillAdvisorQueue`/`recordAdvisorDecision`/
`revalidateSavedCards` en `public/tacpro.html`.

## 1. El hueco que cierra

Antes de T3, `analystSeen` era una lista plana de ids que mezclaba tres
cosas distintas: tarjetas mostradas en la cola, aplicadas y descartadas.
Consecuencias medibles:

- Una tarjeta **mostrada y no decidida** quedaba bloqueada para siempre:
  si la cola se purgaba por un cambio de contexto, la propuesta se
  perdía de verdad — el spec §04.9 manda lo contrario («no perder una
  propuesta por cerrar el modal»; una mostrada no es una descartada).
- Una tarjeta **descartada** no volvía nunca, ni aunque cambiara
  materialmente el contexto — el spec §09 sesión 7 pide exactamente ese
  regreso («la presión alta que descartaste ahora puede ser viable»).
- Una tarjeta **guardada** podía aplicarse semanas después en un contexto
  que ya no tenía nada que ver: si la acción ejecutaba, lo hacía en
  silencio; si fallaba, el usuario no sabía por qué. No existía el
  estado «rechazada por incompatibilidad».

## 2. El modelo: seis estados independientes

`analystCardState` es un mapa `id → { state, sig?, reason?, seq }`
persistido por plan dentro de `boardSlots` (mismo canal que el resto de
la conversación). La fuente de verdad es el mapa; `analystSeen` deja de
existir como variable propia y se serializa derivado (las ids
registradas) solo por compatibilidad con saves y harness anteriores.

| Estado | Cuándo | Persistido |
|---|---|---|
| `nueva` | La tarjeta existe en el catálogo pero nunca se mostró. | No: es la ausencia de registro. |
| `mostrada` | Entró en la cola pendiente de un tema. | Sí, sin firma. |
| `guardada` | El míster pulsó Guardar. | Sí, mientras esté en `analystSaved`. |
| `aplicada` | Se aplicó a la pizarra con éxito. | Sí, **con firma de contexto**. |
| `descartada` | El míster pulsó Descartar. | Sí, **con firma de contexto**. |
| `incompatible` | Una guardada cuyo ancla deja de cuadrar. | Sí, con clave de motivo. |

Reglas del ciclo:

1. Entrar en la cola marca `mostrada`, nunca `aplicada` (el spec lo
   prohíbe explícitamente).
2. Las pendientes en cola no se duplican aunque se regeneren — el filtro
   de `pendingAdvisorIds` sigue vigente.
3. Una `mostrada` no decidida **puede reaparecer** en tandas posteriores:
   no es una decisión y el spec solo prohíbe repetir descartadas. Esto
   es además la red de seguridad de «no perder por cerrar el modal»: si
   la cola se purga por un cambio de contexto, las propuestas no
   decididas vuelven a ser elegibles en vez de desaparecer para siempre.
4. `guardada` no se regenera en la cola mientras esté en la carpeta — ya
   la tienes guardada; duplicarla sería ruido.
5. `aplicada`/`descartada` bloquean la regeneración **solo mientras la
   firma de contexto coincida** (§3). Si el contexto relevante cambia
   materialmente, la combinación puede volver — marcada como regreso,
   nunca como si fuese nueva (§4). La firma archivada en la decisión
   **sobrevive al ciclo**: entrar en cola marca `mostrada` pero conserva
   la `sig` de la última decisión en la entrada, así una descartada que
   regresó y no se volvió a decidir sigue sin reaparecer si el contexto
   retorna a la situación en que se descartó — el bloqueo es de la
   combinación+situación, no del episodio.
6. `incompatible` es reevaluable: si la causa desaparece (el jugador
   vuelve al once con su rol anterior), la tarjeta vuelve a `guardada`.
   Nunca desaparece en silencio ni se aplica en silencio (§5).
7. Rotación: el mapa se acota a 2000 entradas purgando primero las
   `mostrada` más antiguas y después las decididas más antiguas; nunca
   una guardada viva.

## 3. Firma de contexto por propuesta

La firma NO es la firma global del tema (`advisorContextKey`, que sirve
para purgar la cola): es **la firma del contexto relevante de cada
propuesta** — lo que la hace válida. `advisorCardSignature(card)` la
calcula como objeto plano de claves con nombre, y se archiva en el mapa
en el momento de la decisión (aplicada/descartada). Al regenerarse la
misma combinación, se compara la firma archivada con la viva:

- **Coincide** → sigue bloqueada: es la misma situación.
- **Difiere** → el contexto cambió materialmente: la tarjeta puede volver.

Contenido por familia (solo lo que motiva la propuesta — incluir más
haría que cualquier deriva irrelevante la reviviera; incluir menos la
congelaría para siempre):

| Familia | Claves de la firma |
|---|---|
| `role` / `retrain` / `duty` (jugador clave) | `jugador` (id · en el once o no · dem · rol · duty), `atributos` (PAS/DEF/REM/VEL en cubos de 4) |
| `duty` de energía (rest/pace) | lo anterior + `energia` (cubo de 5) |
| `sequence` (jugadas, sociedades, presión orientada) | `jugadores` (quién sigue en el once), `atributos` (cubos de los involucrados), `sistema` (formación) |
| `swap` | `jugadores` + demarcaciones |
| `mark` y tarjetas de rival | `jugador` + `rival` (nombre del próximo rival) |
| `pressure` / ajustes de bloque | `titulares` (ids del once), `energia` (media en cubo de 5), `ajuste` (bloque · altura en cubo de 5 · intensidad) |
| `lane` / `width` / `transition` | `ajuste` (valor actual del parámetro que proponen cambiar) |
| `plan` | `plan` (activo + formación/bloque/pasos del plan comparado) |
| `finding` / revisión visual / info | constante — su id ya lleva la especificidad; misma anomalía es misma situación |

Dos propiedades importantes:

- **Simetría de la aplicada de bloque**: aplicas «Presión Alta» estando
  en Medio — la firma archivada describe Medio. El ajuste actual pasa a
  ser Alta, así que la firma viva ya no coincide… pero el catálogo no
  regenera la opción ya activa, así que no reaparece. Si más tarde
  vuelves manualmente a Medio, la firma viva vuelve a coincidir con la
  archivada y la decisión se mantiene. El modelo se cierra solo.
- **El ejemplo del spec §09 sesión 7 es el comportamiento natural**:
  descartas presión alta con el once cansado (`energia` media en cubo
  bajo); tras recuperar energía o rotar titulares, `titulares` o
  `energia` difieren y la combinación vuelve sola.

Límite conocido y asumido: las tarjetas de energía llevan la energía
redondeada **en el propio id** (`energia:energy:<id>:<en>`). «X con 65%»
y «X con 68%» son ids distintos, así que la segunda no hereda el bloqueo
de la primera. Es defensible honestamente — la energía es justo el
ejemplo de contexto que el spec pide recalcular — y se documenta aquí
para no «arreglarlo» después por accidente.

## 4. El regreso explica qué cambió (spec §09 sesión 7)

Una descartada/aplicada que regresa por cambio de contexto no puede
presentarse como nueva: la tarjeta entra en cola marcada
(`returning`), la cabecera la etiqueta «VUELVE · CONTEXTO NUEVO» y el
panel de detalle abre con la línea «Ya la descartaste una vez; vuelve
porque {causa}». La causa sale del diff de firmas — primera clave
distinta traducida por plantilla prefijada:

```
titulares  → "cambiaron los titulares"
jugador/es → "cambió el once en los puestos de la jugada"
atributos  → "cambiaron los atributos que la sustentaban"
energia    → "cambió la energía del grupo"
ajuste     → "cambiaste tú mismo ese ajuste desde entonces"
sistema    → "cambiaste de sistema"
rival      → "el próximo rival ya es otro"
plan       → "los planes guardados cambiaron"
```

Además, al abrir el modal con algún regreso fresco en la cola, el asesor
lo anuncia **una sola vez por apertura** en el chat («{título} vuelve a
la mesa: {causa}.») — nunca por tanda ni por tarjeta, para que el
regreso sea visible sin convertirse en spam.

## 5. Incompatibilidad de guardadas: ancla y revalidación

Las tarjetas con jugador clave (`role`/`retrain`/`duty`/`energy`) nacen
con un **ancla** — el rol, demarcación, duty y cubo de energía del
jugador en el momento de generarse, estampados en la propia tarjeta
(`card.anchor`), porque su cuerpo y su evidencia describen esa lectura
concreta. Las demás familias se revalidan contra el estado vivo directo.

`advisorCardInvalidReason(card)` devuelve `null` si la guardada sigue
aplicable o una clave de motivo prefijada:

| Clave | Motivo mostrado | Causa |
|---|---|---|
| `gone` | «{name} ya no está en el once titular: la idea nació de su concurso.» | Jugador clave fuera del once (sequence/swap/mark/role/duty/retrain) |
| `role` | «{name} ya no juega con el rol o la demarcación que motivó la lectura.» | El ancla de rol/dem dejó de cuadrar |
| `done` | «El cambio ya está en la pizarra: aplicarlo de nuevo no sumaría nada.» | El rol/duty/demarcación/bloque/carril/anchura/transición/plan propuesto ya está puesto; o el aviso de diagnóstico ya no existe |
| `energy` | «{name} ya no está en la energía que motivó la propuesta.» | rest: energía ≥ 72; pace: fuera de la ventana 72-81 |
| `rival` | «El próximo rival ya es otro: esta preparación era para aquel partido.» | El rival del calendario cambió (tarjetas de marcaje/preparación) |

`revalidateSavedCards()` recorre `analystSaved` al abrir el modal, al
entrar en la vista Guardadas y tras cada aplicación: actualiza el estado
(`guardada` ↔ `incompatible`) y la clave de motivo. En la vista:

- La tarjeta incompatible se muestra **atenuada** (clase
  `is-incompatible`), con la etiqueta «INAPLICABLE» en la cabecera.
- El detalle abre con la fila «Por qué ya no aplica» y el motivo.
- Los botones Aplicar y Ver en pizarra quedan deshabilitados; solo queda
  Descartar (y la reactivación automática si la causa desaparece).
- `applyAdvisorCard` tiene guardia interna: aunque se invoque por otra
  vía, una incompatible no se aplica — mensaje honesto, nunca silencio.

Lo que NO invalida: cambios irrelevantes para la propuesta (la energía
de otro jugador, el sistema si la tarjeta no depende de él). Una
guardada sigue aplicable aunque el contexto mejore — la incompatibilidad
es solo la pérdida de sentido, nunca la mejora.

## 6. Migración de saves legados

`applyManagerSeed` tolera snapshots sin `analystCardState`:

- Si el save es anterior a T3, las ids de `analystSeen` se importan como
  `{ state: "descartada", sig: null, legacy: true }`.
- `sig: null` es **bloqueo heredado permanente**: no sabemos en qué
  contexto se decidieron, así que conservamos exactamente el
  comportamiento que el usuario vivía (no reaparecen nunca). Solo las
  decisiones tomadas con T3 disfrutan del regreso contextual. Decisión
  deliberada y documentada aquí — la alternativa (firma nula = no
  bloquear) habría hecho reaparecer de golpe todo lo descartado en
  partidas viejas.
- `analystSeen` se sigue escribiendo en el snapshot (derivado del mapa)
  para que los harness y los saves anteriores encuentren el campo.

## 7. Verificación (smoke-tacpro.mjs, sección T3)

Medido end-to-end en carrera real La Liga 2000/01:

1. **Guardada → incompatible**: se guarda vía UI una tarjeta de rol de
   un jugador concreto; cirugía de demarcación/rol sobre
   `PCFPRO.state.players`; al reabrir el modal la tarjeta aparece en
   Guardadas atenuada, con etiqueta INAPLICABLE, motivo visible y botón
   de aplicar deshabilitado. Revertida la cirugía, la revalidación la
   devuelve a `guardada` — la incompatibilidad es honesta y reversible.
2. **Descartada con misma firma**: se descarta vía UI una tarjeta de
   rol; `advisorUnseen('roles')` no la admite mientras el contexto no
   cambie. Tras cirugía de rol sobre el jugador clave (cambio material),
   la combinación vuelve a ser admisible y entra marcada como regreso
   con causa prefijada.
3. **No duplicación**: la cola pendiente nunca contiene dos veces el
   mismo id aunque las mostradas no decididas puedan regenerarse.
4. **Control de save legado**: snapshot sin `analystCardState` y con
   `analystSeen` heredado — la migración no rompe la semilla, importa
   como `descartada`+`legacy` y el bloqueo heredado es permanente aunque
   el contexto cambie.
5. Controles intactos: neutralidad bit a bit del motor
   (smoke-tactica-real 1/1/0), smoke-tactica-general,
   smoke-alineacion-ds 82/82, npm test 18/18.

## 8. Lo que NO se hace (y por qué)

- No se etiquetan visualmente `nueva`/`mostrada` en la cola: es su
  estado natural y la etiqueta sería ruido; los estados son un modelo
  persistido, no un adorno (spec §03.12).
- No se normaliza el id de las tarjetas de energía (§3): la energía en
  el id es la especificidad honesta de la propuesta.
- No hay mensaje de chat por cada incompatible: la tarjeta atenuada con
  su motivo ya lo explica en el sitio donde se decide; un aviso por
  tarjeta sería spam. El único anuncio conversacional es el regreso, una
  vez por apertura (§4).
- Las `aplicada` siguen la misma regla de firma que las `descartada`:
  el spec solo exige el regreso para descartadas, pero congelar las
  aplicadas para siempre impediría reproponer una idea deshecha cuando
  el contexto ya es otro — mismo mecanismo, sin código extra.
