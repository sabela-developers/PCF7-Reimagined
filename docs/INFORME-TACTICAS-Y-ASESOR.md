# Informe de Tácticas y del segundo entrenador

## Resumen

Tácticas es la pizarra avanzada integrada en el manager. Recibe el once y los
datos reales de la carrera, mantiene tres planes tácticos, permite editar el
dibujo colectivo e individual y guarda el resultado en el modelo que consulta
el motor de partidos.

El segundo entrenador es una asesoría local, determinista y basada en reglas.
No consulta una IA externa, no interpreta texto libre y no inventa datos que
la partida no tenga. La conversación actual está formada por una lectura
prefijada, opciones de respuesta y tarjetas de propuesta que sí pueden
modificar el plan real.

La interfaz visible se ha simplificado a cinco temas: **Avisos, Ataque,
Defensa, Esquemas y Planes A/B/C**. El catálogo interno conserva temas
avanzados para auditoría y compatibilidad —Dual, Jugadas, Roles,
Asociaciones, Rival y Energía—, pero no aparecen en la navegación normal del
asesor. Por eso este informe distingue en cada apartado lo que el usuario ve
hoy de lo que el modelo todavía puede generar internamente.

## 1. Examen rápido de idoneidad

| Criterio | Veredicto | Evidencia funcional |
| --- | --- | --- |
| Identidad real del segundo | **Apto** | Nombre, foto, especialidad y nivel llegan del staff real mediante `seedTacPro` en `public/js/app.js`. |
| Datos usados | **Apto** | Once, roles, responsabilidades, atributos, energía, posiciones, ajustes del plan y plantilla completa. No usa texto generativo ni datos ajenos a la partida. |
| Conversación sin texto libre | **Apto** | El usuario solo elige chips y tarjetas; cada opción filtra la cola y produce una respuesta del entrenador. |
| Respuestas distintas según lo elegido | **Apto** | La selección cambia `analystQuery`, refresca las propuestas y la contestación nombra cuántas quedan y cuál empezaría. |
| Claridad de la interfaz | **Apto** | Temas en la barra lateral, contexto fijo arriba, chat a la izquierda, propuestas y detalle a la derecha. En los temas básicos se muestran dos ideas por tanda; Planes muestra tres. |
| Acciones reales | **Apto** | Las propuestas aplicadas modifican el slot táctico real y disparan el commit automático de la partida. |
| Explicabilidad | **Apto** | Las tarjetas explican aviso/cambio/resultado; el detalle añade encaje, riesgo, comparación y efecto en el motor. |
| Representación visual | **Apto con matiz** | Esquemas y desajustes de zona tienen mini-pizarra en el detalle. Las jugadas también tienen mini-pizarra y vista previa punteada en el catálogo interno, aunque el tema Jugadas está oculto en la vista básica. |
| Varias jugadas compatibles | **Apto con matiz** | Las secuencias se añaden a `playSteps` y no borran las anteriores; el motor detecta patrones y limita el efecto agregado. En la vista básica actual el tema Jugadas no está expuesto. |
| Rol del segundo en las sugerencias | **Apto con matiz** | La especialidad amplía áreas cubiertas y el nivel efectivo. La especialidad no cambia el tono de la conversación visible; cambia la profundidad del catálogo y la confianza de la puntuación. |
| Saturación | **Apto** | Las tandas se paginan y Esquemas se pausa tras aplicar un sistema hasta que el usuario pida más. |
| Rival próximo | **Apto** | El asesor visible no habla del próximo rival. La preparación rival pertenece a «Ver rival» del manager; el tema interno Rival permanece oculto. |
| Persistencia | **Apto** | Chat, tema, colas, estados de tarjetas, pausa de esquemas, pasos de jugada y ajustes viajan por plan dentro del estado táctico. |
| Reversibilidad y honestidad | **Apto** | Las guardadas se revalidan; si una propuesta deja de aplicarse se muestra como incompatible y nunca se aplica en silencio. |

**Conclusión:** el asesor visible es idóneo para propuestas básicas y
explicables. La profundidad avanzada —jugadas ensayadas, roles, asociaciones,
energía fina o análisis rival— sigue existiendo en el catálogo interno y en
los smokes, pero está deliberadamente fuera de la navegación simplificada.
Si el examen exige que el usuario final pueda ver todas esas familias sin
herramientas de desarrollo, ese punto queda como limitación de alcance, no
como fallo de modelo.

## 2. Cómo llega el estado real a la pizarra

1. `app.js` monta `public/tacpro.html` dentro de la pantalla Tácticas.
2. El puente siembra club, once, plantilla, atributos, retratos, banderas,
   estado táctico y el segundo entrenador real de la partida. Los IDs locales
   se asocian con los reales mediante `__pcfRealIds`.
3. La pizarra expone `PCFPRO` para sembrar, leer y volcar su estado. El modal
   usa `PCFPRO.state.assistant`, no un personaje fijo.
4. `PCFPRO.onTacticalCommit` vuelca el estado y graba la carrera. Aplicar una
   recomendación hace ese commit; no exige pulsar luego Guardar.
5. Al volver a abrir Tácticas se restaura `S.tactics.pro`. El motor de
   `league.js` consume ese mismo modelo mediante `tacticalReport()`.

`S.tactics.pro` es la fuente que conecta dibujo, asesor y partido. La pizarra
no mantiene una segunda táctica paralela: lo que el asesor aplica entra en el
mismo modelo que luego se juega.

## 3. Qué conserva cada plan A/B/C

Los tres botones de cabecera —**Plan A, Plan B y Plan C**— seleccionan una
táctica guardada. No tienen una función fija (A no es «principal», B no es
«defensiva» ni C «desesperada»): son tres contenedores equivalentes. El plan
resaltado es el que se usa al jugar.

Cada slot puede conservar:

- Formación y coordenadas de ataque y defensa de los once.
- Altura/línea de presión, bloque, intensidad, carriles y transición.
- Anchura, construcción, tempo/marcaje y demás ajustes persistidos.
- Flechas, pasos de jugada y marcajes dibujados.
- Preferencias de jugador por plan; el rol elegido se guarda por ID real y es
  común a los tres planes.
- Conversación del asesor, tema activo, colas pendientes, estados de tarjetas,
  desplazamiento de tanda y pausa de Esquemas.
- Esquemas guardados y referencia al preset aplicado al plan.

Activar un plan desde la cabecera o desde una tarjeta del asesor llama a la
misma ruta real de cambio de slot y guarda la partida automáticamente.

## 4. Estructura de la pantalla del asesor

El modal `modal-analyst` está organizado como una conversación funcional, no
como una pila de cajas:

1. **Perfil y temas (izquierda).** Foto, nombre, especialidad, nivel 0–5,
   acceso al entrenamiento posicional y lista vertical de temas. Cada pestaña
   lleva una marca con el número de propuestas visibles/pendientes.
2. **Contexto (arriba).** Sistema, plan, presión y transición. Es una lectura
   fija del plan activo; no usa scroll horizontal.
3. **Conversación (centro izquierdo).** Registro de mensajes y, debajo, la
   pregunta actual con sus opciones. Es la única vía de respuesta: no hay
   cuadro de texto libre.
4. **Propuestas y detalle (derecha).** Lista corta de tarjetas y panel de
   detalle con explicación, mini-pizarra, comparación y acción.
5. **Pie.** Mensaje de estado, «Más ideas»/«Más sistemas», «Ver otros
   sistemas» cuando procede y retorno a Tácticas. Guardadas y Simular se
   ocultan en los temas básicos.

El chat conserva hasta 36 mensajes por plan. La vista muestra la lectura
inicial del tema y los dos últimos mensajes; en modo compacto enseña los dos
últimos. Las burbujas del entrenador usan su avatar y su nombre; las del
usuario van a la derecha con la marca «TÚ».

## 5. Cómo se estructura cada conversación

### 5.1 Flujo

1. **Entrar al tema.** Si ese tema aún no tiene hilo, el entrenador inserta
   una apertura prefijada. No repite la apertura cada vez que se vuelve a él.
2. **Leer la pregunta.** Cada tema puede tener un grupo de opciones. Algunos
   temas no tienen opciones porque toda la respuesta son tarjetas (Planes).
3. **Elegir una opción.** Se añade la respuesta del usuario al chat, se cambia
   `analystQuery` y se refresca la cola de propuestas.
4. **Responder el entrenador.** Dice que anota la elección, cuántas
   propuestas quedan en la mesa y cuál empezaría. Si no queda ninguna útil, lo
   dice sin fabricar una alternativa.
5. **Abrir una tarjeta.** El chat recibe una explicación breve y el panel de
   detalle muestra el motivo, los jugadores, la vista previa y el cambio.
6. **Aplicar.** La acción muta el plan real, se registra la decisión, se
   confirma en el chat y se guarda la partida.
7. **Pedir más.** «Más ideas» avanza a la siguiente página en los temas
   básicos; en el catálogo interno avanzado aumenta la ventana visible.
   «Más sistemas» reemplaza la tanda de esquemas por otra; no acumula.

### 5.2 Tipos de mensaje que puede emitir

| Tipo | Cuándo aparece | Qué aporta |
| --- | --- | --- |
| `LECTURA INICIAL` | Primera entrada a un tema | Lectura breve del estado y pregunta de continuación. |
| `TÚ` | Al pulsar una opción | Registra exactamente la elección hecha por el usuario. |
| Respuesta a opción | Tras cada chip | Reconoce el filtro, cuenta propuestas y nombra la primera recomendación. |
| `PROPUESTA EXPLICADA` | Al abrir una tarjeta | Resume la acción y el beneficio sin saturar el chat. |
| `APLICADA A LA PIZARRA` | Tras una aplicación | Confirma qué ajuste quedó en el plan. |
| `ESQUEMA APLICADO` | Al cambiar formación | Confirma el sistema nuevo y pausa nuevas sugerencias de esquema. |
| `PLAN ACTIVO` | Al cambiar A/B/C | Dice qué plan se usará al jugar; el mensaje queda asociado al plan activado. |
| `DESCARTADA POR EL MÍSTER` | Al descartar una tarjeta | Explica que esa idea queda fuera y no volverá con el mismo contexto. |
| `GUARDADA PARA DESPUÉS` | En el catálogo interno | Mueve la tarjeta a Guardadas. |
| `INAPLICABLE` | Si una guardada caduca | Explica por qué ya no puede aplicarse; el botón queda deshabilitado. |
| `VUELVE CON CONTEXTO NUEVO` | Si una decisión vuelve porque cambió el contexto | Dice qué cambió (once, atributos, sistema, energía, ajuste o plan). |
| `VISTA EN PIZARRA` | En el catálogo interno | Marca la propuesta como líneas punteadas sin aplicarla. |
| `REVISIÓN` / `CAMBIO DE PLAN` | Si una acción falla | Da el motivo real del fallo. |
| `GUARDADO PENDIENTE` | Si el commit falla | Separa «aplicado en pizarra» de «no se pudo guardar». |
| `DESARROLLO POSICIONAL` | Al entrar en entrenamiento de demarcación | Explica que es gradual y que una secundaria puede pasar a principal. |

### 5.3 Ejemplos de respuestas concretas

El texto se compone de plantillas deterministas con los datos vivos. Estos
son los patrones reales, no diálogos generativos:

- Avisos: `Veo N avisos. Empezaré por los cambios más sencillos.`
- Ataque: nombra al medio con mejor pase y promete cambios sencillos para
  avanzar.
- Defensa: revisa presión y bloque y limita la propuesta a ajustes básicos.
- Jugadas internas: nombra al pasador, desmarcador y rematador candidatos y
  aclara que «las nuevas se suman; no borran las anteriores».
- Planes: `A, B y C son tres tácticas guardadas; no tienen una función fija.`
- Esquemas: compara las formaciones con los jugadores y enseña primero las de
  mejor encaje.
- Opción elegida: «De acuerdo / Anotado / Me cuadra», seguido del número de
  propuestas y de la primera sugerida.
- Esquema aplicado: `Está activo en el Plan X. No te mostraré otros sistemas
  hasta que los pidas.`
- Entrenamiento posicional: explica que la demarcación no cambia de golpe y
  que la familiaridad sube jornada a jornada hasta el 100%.

El lenguaje varía por claves deterministas (`advisorPick`), no por azar libre:
la misma situación produce la misma formulación.

## 6. Temas visibles: qué dice y qué puede aplicar

| Tema | Opciones del usuario | Qué propone | Acción real al aplicar |
| --- | --- | --- | --- |
| **Avisos** | Todos / Defensa / Medio / Ataque / Estado físico | Hallazgos accionables del plan actual. En la vista básica solo entran los avisos cuyo remedio sea presión, anchura, transición, carril, posición o rol (desde 2026-12-19: el «rol a revisar» es accionable con «Aplicar rol recomendado», sobre todo tras un cambio de esquema). | Cambia el ajuste indicado, acerca al jugador a su zona natural o aplica el rol sugerido. |
| **Ataque** | Cualquiera / Sacar el balón / Jugar por banda / Jugar por dentro | Cambios básicos de anchura, transición o carril. | Modifica `teamWidth`, `teamTransition` o `attackLanes` del plan activo. |
| **Defensa** | Cualquiera / Proteger el área / Mantener el bloque / Presionar arriba / Presionar al perderla | Una postura de bloque y presión. | Modifica `teamBlock`, `pressHeight` y `teamPressInt`. |
| **Esquemas** | Mejor encaje / Más ataque / Más control / Más seguridad | Formaciones del catálogo que mejor cubre la plantilla, excluyendo la activa. | Aplica el preset real, actualiza coordenadas, guarda el `formationPreset` del slot y guarda la partida. |
| **Planes A/B/C** | Sin chips | Tres tarjetas, una por plan, con sistema, bloque, salida y jugadas guardadas. | Activa el slot elegido, refresca el contexto y guarda automáticamente. |

### 6.1 Avisos que puede detectar

La función `analystFindings()` revisa, entre otros:

- Número distinto de uno de porteros naturales.
- Rol incompatible con la demarcación o perfil del jugador.
- Energía muy baja frente a la presión elegida.
- Reparto poco habitual de defensas, medios y delanteros.
- Defensor lento detrás de una línea muy alta.
- Línea defensiva por delante del centro del campo.
- Delantero único aislado en una transición directa.
- Ningún carril habilitado o anchura incompatible con las bandas.
- Bloque, altura e intensidad que no coinciden.
- Trampa de fuera de juego sin línea alta.
- Marcaje al hombre sin asignaciones suficientes.
- Sobrecarga ofensiva sin cobertura en transición.
- Jugador lejos de su zona natural, con distancia medida.
- Pase al mismo jugador o dos jugadores casi en el mismo pasillo.

En la vista básica solo se enseñan los avisos que tienen un arreglo simple.
Los avisos de revisión visual (`phase`) o sin acción inmediata quedan fuera de
esa primera capa, aunque el catálogo completo los sigue calculando.

### 6.2 Esquemas y pausa deliberada

El encaje de formación se calcula con toda la plantilla de campo, no solo con
el once: cuenta DEF/MED/DEL, mide qué puestos naturales cubre cada sistema y
agrega una calidad por línea. El detalle muestra:

- Sistema actual frente a propuesto.
- Puestos naturales cubiertos sobre 10.
- Distribución de líneas y perfiles disponibles.
- Riesgo declarado del preset.
- Mini-pizarra con el once dibujado en la posición propuesta.

Al aplicar una formación, el asesor confirma el cambio, marca la tarjeta como
aplicada y pausa Esquemas en ese plan. La vista queda con una confirmación y
no vuelve a recomendar sistemas hasta pulsar «Ver otros sistemas» o cambiar
el filtro de estilo. La pausa es por slot y se conserva al guardar/cargar.

## 7. Catálogo interno avanzado

Estas familias siguen implementadas y auditables (`ADVISOR_TOPICS`, smokes y
`audita-asesor`), pero sus pestañas están ocultas en la interfaz básica. Por
tanto, forman parte de «todo lo que puede hacer» aunque hoy no formen parte
del recorrido visible.

| Tema interno | Qué puede proponer |
| --- | --- |
| **Dual** | Distancia entre posición ofensiva y defensiva de cada jugador; cambiar la fase real de la pizarra a ataque, defensa o dual para revisarla. |
| **Jugadas** | Secuencias `exit`, `band`, `control`, `counter`, `finish`, `cross`, `overlap`, `link`, `press`, `press-band`, `trap`, `overload` y permutas. Se dibujan como pasos de pase/carrera/tiro/presión. |
| **Roles** | Roles alternativos compatibles con DEF/MED/DEL, responsabilidades (`duty`) y reconversión posicional. |
| **Asociaciones** | Parejas o triángulos reales: lateral-extremo, pivote-organizador, creador-delantero, pareja de delanteros y central-medio de salida. |
| **Rival** | Marcajes o preparación con datos de plantilla rival. Está oculto por diseño; la superficie visible no debe hablar del próximo rival. |
| **Energía** | Cambios de responsabilidad o presión por cansancio y, con preparador físico, anticipación de carga y lectura de carreras dibujadas. |

En estos temas internos sí aparecen controles avanzados que la vista básica
oculta: Guardadas, Simular secuencia, vista en pizarra, descarte y
alternativas de intensidad.

## 8. Qué hace cada tipo de acción

| `action.kind` | Efecto real |
| --- | --- |
| `sequence` | Llama a `makeAnalystPlan`, genera pasos `press`, `pass`, `run` y `shot`, los añade a `playSteps`, activa el panel de jugadas y redibuja. Las presiones también suben bloque/intensidad/altura según nivel efectivo. |
| `pressure` | Modifica bloque, altura e intensidad. |
| `lane` | Deja un único carril de ataque prioritario. |
| `width` | Cambia anchura entre estrecha, equilibrada y ancha. |
| `transition` | Cambia la transición ofensiva. |
| `phase` | Cambia la fase visual entre ataque, defensa y dual. |
| `review` | Abre Avisos y señala el primer hallazgo disponible. |
| `role` | Cambia el rol del jugador, solo si es válido para su demarcación. |
| `position` | Mueve la posición ofensiva hacia su zona natural, con distancia antes/después. |
| `duty` | Cambia responsabilidad entre Quedarse Atrás, Equilibrado y Subir al Ataque. |
| `mark` | Añade un marcaje concreto a un objetivo rival como paso persistente. |
| `swap` | Intercambia las zonas ofensivas y defensivas de dos jugadores. |
| `retrain` | Asigna entrenamiento posicional persistente; el cambio de posición principal llega al completar el progreso. |
| `formation` | Aplica un preset de sistema al plan activo mediante la misma ruta del selector manual. |
| `plan` | Cambia el slot activo A/B/C. |
| `none` | Solo lectura; no toca la pizarra. |

Las acciones tienen push de historial salvo `retrain`, que entra por la vía de
la carrera. Si una aplicación falla, el chat informa del motivo y no registra
una aplicación ficticia.

## 9. Cómo se ordenan y recuerdan las propuestas

### 9.1 Puntuación explicable

Cada tarjeta se ordena con una puntuación determinista de nueve criterios en
escala 0–2. En coste, riesgo y complejidad, 2 significa «menor carga», no más
efecto. Los pesos son:

- relevancia ×3;
- encaje de atributos ×2;
- encaje posicional ×1;
- beneficio ×2;
- coste ×1;
- riesgo ×1;
- confianza ×2;
- complejidad ×1;
- diversidad ×2.

Una tarjeta con un participante fuera del once recibe una penalización dura
de -100. El desempate es por ID ascendente; no hay sorteo. El detalle muestra
los tres criterios más determinantes como texto, nunca la nota cruda.

### 9.2 Diversidad y deduplicación

`advisorMechanismKey` evita que la cola se llene de la misma idea con otro
jugador. Las secuencias se diferencian por intención y carril; los roles por
tipo de rol; las formaciones por preset. La firma contextual de cada decisión
solo guarda lo que motivó la tarjeta: jugadores, atributos relevantes,
sistema, energía o ajuste.

Si una tarjeta aplicada o descartada vuelve a generarse en la misma situación,
se bloquea. Si cambia el contexto relevante, puede regresar etiquetada como
«VUELVE · CONTEXTO NUEVO» y explicando la causa.

### 9.3 Cola, tandas y guardadas

- La cola pendiente tiene tope de 24 tarjetas por tema y contexto.
- La tanda interna depende del nivel efectivo: `2 + nivel×0.8`, tope 7.
- En la vista básica la ventana se reduce a dos tarjetas; Planes usa tres.
- Las guardadas también tienen tope 24 y se revalidan al abrir la carpeta o
  tras aplicar algo que pueda cambiar su sentido.
- Las incompatibles se atenúan y explican el motivo; no se aplican por otra
  vía.

## 10. Cómo influyen nivel, rol y especialidad del segundo

### 10.1 Nivel

`analystLevel()` toma el nivel real del segundo y lo normaliza a 0–5 con pasos
de 0,5. Afecta a:

- tamaño interno de tanda (`advisorBatchSize`);
- puerta de nivel de las tarjetas (`card.level`);
- confianza de la puntuación;
- número de pasos de las jugadas (`makeAnalystPlan`): 3 pasos en niveles
  bajos, 4 desde nivel efectivo 2 y 5 desde nivel efectivo 4;
- calidad de la presión aplicada por una jugada de presión: el especialista
  puede dejarla en intensidad y altura más coordinadas.

El nivel no inventa nuevas frases ni mejora un jugador; amplía la profundidad
de lo que el asesor se atreve a construir.

### 10.2 Especialidad del segundo

La especialidad real se mapea a áreas del catálogo. En el área cubierta el
nivel efectivo sube +1, con tope 5. Nunca bloquea los temas fuera del área.

| Especialidad real | Área cubierta | Temas que profundiza |
| --- | --- | --- |
| `analista_tactico` | `analisis` + `defensiva` | Defensa, Dual y el Rival interno. |
| `estratega` | `ofensiva` | Ataque, Jugadas y Asociaciones internas. |
| `ayudante` | `desarrollo` | Roles y reconversión interna. |
| `motivador` | ninguna | Mantiene la lectura base; su efecto real es vestuario, no catálogo táctico. |
| Preparador físico | `fisica` | Energía interna; depende del empleado contratado, no del segundo. |

Efectos concretos de la cobertura:

- abre tarjetas de nivel superior un punto antes;
- aumenta la tanda interna;
- amplía pools: ataque pasa de 4/4/7 a 6/5/9 entre pasadores, finalizadores y
  corredores; defensa de 6 a 8 presionadores; rival de 3 a 5 referencias;
- en desarrollo relaja los umbrales de reconversión;
- en física enseña evidencia de carreras dibujadas y familias de anticipación;
- aumenta la confianza de la puntuación;
- permite construir jugadas de su área con un paso adicional cuando el nivel
  efectivo lo alcanza.

**Matiz importante de la vista actual:** la especialidad no cambia el texto
de cortesía del modal. La nota visible dice simplemente que ofrece propuestas
sencillas; la diferencia está en qué entra al catálogo, cómo se puntúa y cuán
detallada es una jugada. Como los temas avanzados están ocultos, buena parte
de esa profundidad solo es medible por auditoría o por el catálogo interno.

### 10.3 Rol táctico del jugador

No hay que confundir el rol del segundo con el rol del jugador. Las tarjetas
internas `role` solo proponen roles de la familia de la demarcación:

- DEF: marcador, defensa con salida, carrilero;
- MED: pivote, todoterreno, organizador, enganche;
- DEL: extremo abierto/interior, hombre objetivo, cazagoles, falso nueve;
- POR: portero clásico o líbero.

La acción `position` mueve la ficha a su zona natural sin cambiar rol ni
posición principal. El selector «Demarcación a ocupar» de la ficha mueve la
posición táctica del plan; tampoco cambia el rol ni la posición principal.
«Entrenar posición» es la vía gradual para convertir una demarcación en
principal.

## 11. Representación visual de las propuestas

### 11.1 Canales visuales

1. **Mini-pizarra del detalle (`advisorMiniPitch`)**
   - Jugadores implicados en amarillo y con nombre abreviado.
   - En formaciones muestra el once en las coordenadas del sistema propuesto.
   - En jugadas dibuja líneas discontinuas por tipo:
     - carrera: verde;
     - pase: cian;
     - tiro: amarillo;
     - presión: naranja;
     - repliegue: cian;
     - marcaje: rojo.
   - En posición muestra el punto actual en naranja, la zona natural en verde,
     una línea de guía y la distancia en puntos.

2. **Vista previa en la pizarra grande (`viewAdvisorOnBoard`)**
   - En el catálogo interno marca la jugada propuesta con flechas punteadas
     sin aplicarla.
   - Para presión/marcaje abre la fase defensiva; para secuencias, permutas y
     posición abre la ofensiva.
   - La vista previa no muta el plan; al aplicar se convierte en pasos reales.

3. **Pasos persistidos y simulación**
   - Las jugadas aplicadas se añaden a `playSteps`, aparecen en la lista de
     jugadas y pueden simularse.
   - La simulación visual muestra el dibujo; no es una predicción del partido.
   - En el partido real el motor convierte las secuencias completas en
     patrones con peso limitado.

### 11.2 Capturas de referencia

Vista básica de Esquemas con dos propuestas por tanda:

![Lista de esquemas recomendados](../artifacts/visual/tacpro-analista-esquemas-1024x546.png)

Detalle de una formación con mini-pizarra y comparación:

![Detalle de esquema con mini-pizarra](../artifacts/visual/tacpro-analista-esquema-detalle-1024x546.png)

Detalle de posición fuera de zona con actual, natural y distancia:

![Detalle visual de posición](../artifacts/visual/tacpro-analista-demarcacion-detalle.png)

Detalle interno de una jugada con flechas de la secuencia. El tema Jugadas no
está expuesto en la navegación básica; esta captura procede del catálogo
interno auditado por el harness:

![Detalle interno de una jugada](../artifacts/visual/tacpro-analista-jugada-detalle.png)

Confirmación tras aplicar un sistema y pausa de nuevas propuestas:

![Esquemas en pausa tras aplicar](../artifacts/visual/tacpro-analista-esquemas-pausado-1024x546.png)

## 12. Varias jugadas compatibles entre sí

Las propuestas de tipo `sequence` no son una alternativa excluyente de una
misma idea. Cada una describe un mecanismo distinto —ruptura al espacio,
centro y remate, salida desde atrás, desdoblamiento, sobrecarga, trampa,
presión— y, si el usuario las aplica, `playSteps` acumula los pasos:

- aplicar una jugada no borra las anteriores;
- las respuestas filtradas cambian qué secuencias entran a la mesa;
- se pueden añadir varias si son compatibles (por ejemplo, una ruptura por
  banda y una conexión creador–rematador);
- cada tarjeta lleva su intención, carril y jugadores reales;
- los pasos quedan editables y forman parte del plan guardado;
- la simulación los ejecuta como una pizarra acumulada.

El motor evita que la acumulación se convierta en ventaja infinita:

- por finalizador solo cuenta el patrón más fuerte;
- cada patrón tiene fuerza acotada;
- el beneficio agregado tiene tope;
- cada patrón suma algo de caos de coordinación, que erosiona la ejecución;
- un tiro sin pase que lo alimente o un receptor no identificado no cuenta
  como patrón completo.

Por tanto, el asesor puede proponer varias jugadas compatibles y el resultado
es acumulativo pero no multiplicativo. En la interfaz simplificada actual el
tema Jugadas no se muestra, pero la capacidad sigue implementada y verificada
en el catálogo interno.

## 13. Demarcación ocupada y entrenamiento posicional

Hay tres cosas distintas:

1. **Demarcación a ocupar en el plan.** El selector de la ficha mueve la
   posición táctica del jugador a las coordenadas de una demarcación concreta
   del motor (`RB`, `CB`, `LB`, `RWB`, `LWB`, `CDM`, `CM`, `RM`, `LM`, `CAM`,
   `RW`, `LW`, `CF`, `ST`). No cambia su rol ni su posición principal.
2. **Acercar a su zona.** Es una acción del asesor que aproxima su posición
   ofensiva a la zona natural calculada por la pizarra.
3. **Entrenar para hacerla principal.** Es un plan semanal de la carrera. Se
   elige jugador y destino; la evidencia distingue posición natural,
   secundaria real y destino sin evidencia. El progreso semanal depende de
   edad, preparador, filial y evidencia. Al 100% la posición destino pasa a
   ser principal y la original queda conservada como referencia/secundaria.

Un portero no puede reconvertirse a posición de campo. Las posiciones sin
evidencia pueden aprenderse, pero progresan más despacio.

## 14. Efecto en el partido

El motor transforma el modelo rico de la pizarra en `tacticalReport()`:

- posiciones, recorridos tipados, línea de presión, carriles, roles y pasos
  de jugada tienen canales reales;
- bloque, altura e intensidad mueven presión, desgaste y penalización
  geométrica;
- las responsabilidades (`duty`) mueven desgaste y balance;
- los patrones completos de jugada aportan una contribución acotada al ataque;
- la cohesión y la ejecución erosionan lo que el dibujo promete;
- no hay gol garantizado ni canal independiente que multiplique el efecto.

La simulación visual interna solo anima los pasos acumulados para revisar el
dibujo. El efecto competitivo real depende del informe y de la ejecución en
`league.js`.

## 15. Persistencia y límites funcionales

- Por plan se guardan conversación, tema activo, IDs vistos, colas, pausa de
  Esquemas, desplazamientos de página y pasos de jugada.
- El registro de estados se limita a los últimos 2.000 IDs por plan.
- La asesoría es heurística local: no debe fingir observación de partidos,
  debilidades rivales ni conocimiento externo.
- El tema Rival y los mensajes que hablen del próximo rival quedan fuera de
  la navegación visible. Ese análisis pertenece a «Ver rival» del manager.
- Las tarjetas incompatibles no se borran en silencio; muestran por qué ya no
  aplican.
- Los temas avanzados ocultos siguen existiendo como contrato técnico y
  cobertura de pruebas, no como flujo visible.

## 16. Rutas de implementación

- UI, catálogo, conversación, puntuación, acciones y visualización:
  `public/tacpro.html`
- Siembra del staff y puente al manager: `public/js/app.js`
- Entrenamiento posicional y consumo táctico del partido:
  `public/js/league.js`
- Especialidades del staff: `public/js/staffdef.js`
- Diseño de patrones, puntuación, especialidades y alternativas:
  `docs/TACTICA-PATRONES.md`, `docs/TACTICA-PUNTUACION.md`,
  `docs/TACTICA-ESPECIALIDADES.md`, `docs/TACTICA-ALTERNATIVAS.md`
- Relevo operativo y capturas: `docs/PENDIENTE-PANTALLAS.md`

## 17. Verificación conocida

- `node tools/visual/smoke-tacpro.mjs http://127.0.0.1:5194/`: PASS, incluida
  la captura de detalle interno de jugada.
- `node tools/visual/audita-asesor.mjs`: 528 celdas auditadas, 0 inviables,
  0 alarmas y 0 errores.
- `node tools/visual/smoke-position-training.mjs`: PASS, promoción gradual de
  demarcación fina y persistencia save/load.
- `npm test`: 18/18.
- `npm run build`: correcto, con los avisos conocidos de scripts clásicos y
  CSS servido en runtime.

Estado actualizado tras la simplificación del asesor y las recomendaciones de
esquema bajo demanda. No se han hecho cambios de motor para esta documentación.
