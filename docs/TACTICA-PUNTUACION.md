# TÁCTICA — Puntuación explicable de propuestas (T4)

Diseño y verificación de la puntuación de las propuestas del asesor
(spec SEGUNDO-ENTRENADOR §07.7, §07.8, §07.13 y §07.14, tarea T4 de
docs/PENDIENTE-SEGUNDO-ENTRENADOR.md). Leer antes de tocar
`advisorScore`/`advisorRankedCandidates`/`fillAdvisorQueue`/
`advisorDetailFields` en `public/tacpro.html`.

## 1. El hueco que cierra

Antes de T4 la cola de propuestas se rellenaba en el **orden de
generación del catálogo** — el orden de los bucles `forEach` de cada
generador. La primera combinación de carril/pasador/corredor/rematador
era la primera mostrada, no la mejor. La severidad
(critical/warning/normal) era manual por generador y no ordenaba nada.
El spec §07.7 exige puntuar cada candidato con nueve criterios internos
y que la puntuación sea **explicable**: «no usar una nota única sin
desglose interno».

Lo que T4 NO hace: no cambia qué tarjetas se generan (el catálogo es el
mismo), no cambia la tanda ni la capacidad de cola (T2), no cambia los
estados (T3). Solo ordena y explica.

## 2. El modelo: nueve criterios, escala 0-2, pesos explícitos

`advisorScore(card, counts)` es una función **pura y determinista**
(spec §07.13: nada de `Math.random` — mismo contexto, mismo desglose).
Cada criterio se puntúa en escala pequeña 0/1/2 donde **más alto =
más favorable para el míster**; en los criterios de carga (coste,
riesgo, complejidad) la escala es de virtud: 2 = coste bajo / riesgo
bajo / manejo simple. El total es la suma ponderada con pesos fijos
documentados aquí — nunca una nota oculta:

| Criterio | Peso | Qué mide |
|---|---|---|
| relevance | 3 | Relevancia para el problema: ¿responde a algo que importa ahora? |
| fit | 2 | Encaje con atributos: ¿los jugadores propuestos tienen lo que la idea exige? |
| position | 1 | Encaje posicional: ¿actúan donde les es natural? |
| benefit | 2 | Beneficio táctico estimado: fuerza del efecto esperado en el motor |
| cost | 1 | Coste físico (virtud): 2 = no pide casi recorrido |
| risk | 1 | Riesgo estructural (virtud): 2 = no abre nada si sale mal |
| confidence | 2 | Confianza de los datos: cuánto sé sobre lo que sustenta la lectura |
| complexity | 1 | Complejidad para el usuario (virtud): 2 = un gesto simple |
| diversity | 2 | Diversidad respecto a lo ya mostrado (§5) |

Total máximo 30 (suma de pesos 15 × 2). Todos los valores son enteros —
los empates son exactos y se deshacen por id lexicográfico ascendente,
nunca por azar.

Los pesos siguen el orden de énfasis del propio spec: la relevancia para
el problema es su primer criterio y pesa el doble que el ajuste fino;
beneficio, encaje, confianza y diversidad pesan medio; posición, coste,
riesgo y complejidad afinan sin dominar. Si alguna vez se tocan, este
documento y el harness (que los lee de la superficie de diagnóstico, no
los copia) se actualizan en la misma tanda.

## 3. Reglas por criterio y familia

Las reglas leen el estado vivo (once, atributos, energía, ajustes,
nivel efectivo, cobertura T2, preparador físico, rival) y la propia
tarjeta (familia, acción, participantes, severidad). Nada se inventa:
cuando un criterio no aplica a una familia, queda **neutro (1)** y se
dice aquí — neutro no es ni mérito ni demérito, es honestidad sobre lo
que la propuesta no implica.

### relevance (3)

- **Avisos de diagnóstico** (`finding`): critical → 2, warning → 1.
  Son la detección del problema en sí; su relevancia es su severidad.
- **Tarjetas de energía de descanso** (`energy` con duty): jugador por
  debajo del 52% → 2 (critical en origen), resto de lecturas físicas → 1.
- **Informaciones sin acción** (`info`/`none`): 0 — no resuelven nada.
- **Resto de familias**: base 1; sube a 2 si hay un aviso activo en la
  zona del tema — la propuesta responde a un problema detectado, no es
  teoría. Mapa de zonas (coherente con `findingZone`): ataque/jugadas/
  asociaciones → `att`; defensa/dual → `def`; energía → `fis`;
  roles/planes → `mid`; rival y diagnóstico → sin zona (el rival no
  responde a avisos de tu propia pizarra).

### fit (2)

Encaje de atributos medido sobre los participantes reales, con umbrales
únicos documentados: atributo ≥ 80 → 2, ≥ 68 → 1, inferior → 0; el
criterio es la media redondeada de los participantes. La métrica que
importa depende del papel en la jugada (posición en `mentionedIds`):

| Familia | Métricas por posición de mención |
|---|---|
| sequence control/band/counter/finish | PAS del pasador · VEL del corredor · REM del finalizador |
| sequence press/trap | DEF de todos los saltadores |
| sequence overlap | VEL (1 mencionado) · PAS+VEL (pareja lateral–extremo) |
| sequence overload | PAS de todos los congregados |
| sequence exit/link | PAS de la salida (y DEF del pivote en link) |
| role | mejor atributo del perfil según demarcación (DEF: PAS/VEL · MED: DEF/PAS · DEL: REM/VEL) |
| retrain | atributo del destino (DEL: REM · DEF: DEF · MED: PAS) |
| mark | DEF del marcador |
| duty / presión / carriles / planes / fases / avisos | neutro 1 — no exigen un atributo concreto |

Es una aproximación deliberada y declarada: las secuencias comparten
estructura pasador-corredor-rematador y las parejas la adaptan; lo que
se mide es que la diferenciación sea real (la mejor combinación de
atributos puntúa más que la cuarta), no una precisión imposible.

### position (1)

- **retrain**: 0 — por definición propone salir de la demarcación
  natural; la tarjeta ya lo explica en su texto de riesgo.
- **role**: 2 si el rol propuesto pertenece a la familia natural de la
  demarcación (el generador solo propone esos, así que en la práctica
  siempre es 2 — se calcula, no se presume).
- **sequence con carril exterior** (lane 0/2): el actor clave del carril
  (el corredor en las cadenas de ataque, el primer mencionado en el
  resto) se mide por su posición viva en el dibujo: juega en ese carril
  → 2, es interior/central → 1, juega en el carril opuesto → 0.
  Carril centro o sin carril → neutro 1.
- **Resto de familias**: neutro 1 — no implican exigencia posicional.

### benefit (2)

Honestidad sobre lo medido, no beneficios fabricados:

- **sequence completa** (cualquier intent con patrón): 2 — el efecto
  del patrón está medido (T1, Monte Carlo en TACTICA-PATRONES.md §7) y
  no depende de la combinación concreta; lo que cambia entre
  combinaciones es el encaje, no el beneficio esperado.
- **pressure** (ajustes de bloque/altura/intensidad): 2 — son los
  canales más fuertes del informe táctico medido (mide-tactica-real).
- **finding**: critical → 2, warning → 1 (resolverlo vale lo que vale
  el problema).
- **retrain**: margen real de la estimación — rendimiento estimado en
  la nueva demarcación igual o mayor que la media actual → 2; hasta 4
  puntos por debajo → 1; peor → 0 (el asesor no debería ordenarla alto).
- **role / duty / mark / swap / plan / lane / width / transition**: 1 —
  refinamiento real pero acotado del modelo.
- **phase / info / none**: 0 — su propio campo motor declara «no altera
  el modelo; es una revisión visual». Beneficio táctico cero por
  definición honesta.

### cost (1) — virtud, 2 = coste bajo

- **sequence**: por esfuerzo del intent — trap/press/press-band/overload
  → 0; counter/band/overlap/finish → 1; control/exit/link/cross → 2.
  Modulador honesto: si algún participante llega con energía < 68, un
  punto menos (un desmarque largo pesa más con las piernas cargadas).
- **pressure**: intensidad propuesta 3 → 0, 2 → 1, 1 → 2; si la media
  de energía del once está por debajo de 70 y la intensidad propuesta es
  media o alta, un punto menos.
- **duty**: objetivo «Subir al Ataque» → 1; «Equilibrado»/«Quedarse
  Atrás» → 2 (la propuesta existe precisamente para bajar el gasto).
- **phase / info / none**: 2 — revisión visual, coste físico nulo.
- **Resto**: neutro 1 — sin demanda física relevante en ningún sentido.

### risk (1) — virtud, 2 = riesgo bajo

- **sequence**: trap → 0 (si el primer salto falla, la espalda queda
  libre — lo dice la propia tarjeta); counter/overload/press/press-band/
  overlap → 1; control/finish/exit/link/band/cross → 2.
- **pressure**: altura propuesta ≥ 64 → 0; 45-63 → 1; < 45 → 2.
- **retrain**: 1 — adaptación reversible con coste temporal declarado.
- **duty ofensivo** (Subir al Ataque) → 1; el resto → 2.
- **mark / swap / plan / lane / width / transition**: 1 — compromiso
  estructural real pero reversible.
- **role / phase / info / none**: 2 — reversibles sin coste o visuales.

### confidence (2)

La confianza mide el DATO, no al asesor (su nivel ya abre o cierra
familias en la puerta del catálogo):

- **finding**: 2 — detección mecánica sobre la propia pizarra, sin
  inferencia.
- **Tarjetas de rival** (tema rival o acción con `rivalName`): 0 sin la
  cobertura de análisis, 1 con ella — es dato de plantilla, no tendencia
  observada; lo dice el propio texto de las tarjetas.
- **energía**: la regla general +1 si hay preparador físico (T2 — la
  evidencia de duty y carreras solo existe con él), tope 2.
- **Regla general** para las demás: nivel efectivo del tema 4-5 → 2,
  2-3 → 1, 0-1 → 0.

### complexity (1) — virtud, 2 = manejo simple

- **none / phase / info / lane / width / transition / duty / role**: 2 —
  un gesto, un parámetro, un jugador.
- **pressure / mark / plan / sequence** (salvo las de abajo): 1.
- **retrain / swap / trap / overload**: 0 — reconversión con adaptación,
  permuta de zonas o conceptos coordinados avanzados.

### diversity (2) — §5

El único criterio contextual: no depende solo de la tarjeta sino de lo
que ya está sobre la mesa. Por eso se calcula en el momento de la
selección y se estampa con el resto del desglose (§4).

## 4. Consumidor real: la ordenación de la cola (spec §03.12)

La puntuación no es decorativa: **es el orden de la cola**. La regla de
los estados (T3) sigue decidiendo QUÉ es admisible; la puntuación decide
en qué orden entra lo admisible.

Algoritmo de `fillAdvisorQueue` — selección **greedy determinista**:

1. Candidatos = `unseenAdvisorCatalog(topic)` (mismo filtro de siempre:
   no pendientes, no bloqueadas por decisión con firma viva, pasan el
   filtro de chips).
2. Semilla de diversidad: recuento de mecanismos ya presentes en la cola
   viva del tema.
3. Repetir hasta completar la tanda: puntuar cada candidato con el
   recuento actual, tomar el de mayor total (empate exacto → id
   lexicográfico ascendente), estampar su desglose en la tarjeta
   (`card.score`) y sumar su mecanismo al recuento.

El desglose estampado es **la puntuación con la que la tarjeta entró en
la mesa** — la diversidad se evalúa contra lo que había en ese momento,
no contra lo que vino después. Viaja con la tarjeta en `analystPending`
y sobrevive a save/load como parte de ella (las guardadas antiguas sin
score se repuntúan en vivo al mostrarse — mismo cálculo determinista).

Propiedad demostrable que verifica el harness: los totales estampados de
una tanda son **monótonos no crecientes** en el orden de la cola, y los
empates van por id ascendente. La razón es aritmética: la diversidad
solo puede decrecer cuando el recuento crece, y el greedy toma el máximo
en cada paso — la tarjeta elegida en el paso n puntúa al menos tanto
como cualquier candidato restante en ese momento, y los restantes no
pueden mejorar después.

Rendimiento: la ordenación solo corre al rellenar la cola (cambio de
tema, «Más propuestas»), nunca por render — los contadores de los temas
usan el catálogo sin ordenar, como antes. El coste es una selección de
tanda (≤ 7 pasos × candidatos) con aritmética entera: imperceptible.

## 5. Diversidad real (spec §07.8) — mecanismo, no jugador

La clave de mecanismo (`advisorMechanismKey`) define cuándo dos
propuestas son «la misma idea con otro nombre»:

| Familia | Clave de mecanismo |
|---|---|
| sequence | `seq:{intent}:{lane}` — mismo intent por distinto carril cuenta como variación de zona (el spec la admite como eje) |
| role | `role:{rol destino}` — proponer ORG a dos jugadores es la misma idea dos veces |
| duty | `duty:{valor}` |
| retrain | `retrain:{demarcación destino}` |
| pressure | `press:{bloque}:{altura}` |
| mark / swap | `mark` / `swap` — el mecanismo es el emparejamiento/la permuta en sí |
| plan | `plan:{índice}` |
| phase / lane / width / transition | `phase:{valor}` / `lane` / `width` / `transition:{valor}` |
| finding | `finding:{id}` — cada aviso es un problema distinto por construcción; nunca se penalizan entre sí |
| info | `info:{kind}` |

Puntuación: mecanismo aún no presente en la mesa → 2; una vez → 1;
dos o más → 0. Es un gradiente de ordenación, no un filtro — el spec
pide diversidad como criterio de puntuación, no prohibición (una
segunda combinación del mismo mecanismo con encaje muy superior puede
seguir entrando si su total manda; lo que no puede es dominar la tanda
gratis).

Interacción con los chips de filtro del míster (spec §07.6): cuando hay
una preferencia explícita activa (p. ej. «Centro y remate»), el filtro
recorta el catálogo antes de puntuar y la tanda resultante es
homogénea **por diseño** — el míster pidió ese tipo. La diversidad se
mide y exige sin preferencia activa; con ella, la homogeneidad es
legítima.

Medida real (sonda en carrera viva La Liga 2000/01, Real Madrid, día 1,
estratega nivel 5, recorrido del harness: carril izquierdo apagado,
amplitud 3, tempo 4, marcaje zonal mixto, presión 58, sistema 4-3-3
predefinido — tanda de 6 sin chips de filtro): **seis mecanismos
distintos en seis tarjetas** — `banda` por la izquierda, `control` por
el centro, `banda` por la derecha, `finish`, `overlap` por un carril y
`overlap` por el otro — cuatro familias de intent distintas
(band/control/finish/overlap). El contraste con el orden de generación
anterior es estructural: el catálogo crudo arranca con combinaciones
del mismo pasador por el mismo carril (el bucle de generación las
emite contiguas), de modo que la primera tanda era un solo mecanismo
repetido con distinto corredor — exactamente el duplicado blando que
el spec §07.8 prohíbe premiar.

## 6. Incompatibles nunca por encima — suelo duro

Diseño de la inviabilidad en dos capas, declarado aquí porque el
criterio de aceptación exige medirlo:

1. **Por construcción**: el catálogo se regenera entero en cada consulta
   con el once vivo y la cola se purga cuando cambia la firma de
   contexto (que incluye los ids de los titulares). Una combinación cuyo
   participante sale del once **no se regenera**: desaparece del
   catálogo, no solo baja de puesto. Es el camino principal y el harness
   lo verifica end-to-end (cirugía de banquillo → la combinación exacta
   ya no existe en el catálogo).
2. **Defensa en profundidad**: `advisorScore` comprueba la viabilidad de
   los participantes (todas las tarjetas con jugadores: sequence, swap,
   mark, role, duty, retrain). Si alguno no está en el once vivo, la
   tarjeta se marca `viable: false` y su total recibe un suelo duro de
   −100 — como el máximo posible es 30, ninguna inviable puede superar
   a ninguna viable en ningún contexto. Se verifica a nivel de unidad
   sondeando la función con la tarjeta revalidada tras la cirugía.

Las guardadas incompatibles no entran aquí: su gobierno es el de T3
(se muestran atenuadas con motivo, nunca se ordenan porque la carpeta no
es una cola).

## 7. El desglose visible — «Cómo la puntúo»

El spec exige explicabilidad sin volcar nueve números en crudo. El panel
de detalle gana una fila prefijada **«Cómo la puntúo»** con los **tres
criterios de mayor contribución** a la decisión, traducidos a texto por
plantilla fija criterio×nivel (cero composición libre):

- Contribución de cada criterio = `(puntuación − 1) × peso` — centrada
  en el neutro: lo que empuja la tarjeta hacia arriba (positivo) o la
  sostiene abajo (negativo) es lo que explica el orden.
- Selección: los tres de mayor |contribución|; empate → orden fijo del
  spec. Si todos fueran neutros (caso degenerado), los tres primeros en
  orden del spec.
- Textos (índice = puntuación 0/1/2; en coste/riesgo/complejidad el
  texto describe la realidad, no la virtud — «Coste físico alto» cuando
  la puntuación es 0):

| Criterio | 0 | 1 | 2 |
|---|---|---|---|
| relevance | Relevancia baja | Relevancia media | Relevancia alta |
| fit | Encaje bajo | Encaje medio | Encaje alto |
| position | Encaje posicional bajo | Encaje posicional medio | Encaje posicional alto |
| benefit | Beneficio bajo | Beneficio medio | Beneficio alto |
| cost | Coste físico alto | Coste físico medio | Coste físico bajo |
| risk | Riesgo alto | Riesgo medio | Riesgo bajo |
| confidence | Confianza baja | Confianza media | Confianza plena |
| complexity | Manejo complejo | Manejo medio | Manejo simple |
| diversity | Variedad baja | Variedad media | Variedad alta |

Ejemplo honesto de lectura: una jugada ensayable con los mejores
atributos puede mostrar «Encaje alto · Beneficio alto · Confianza
plena»; la misma jugada repetida con otros nombres, cuando ya hay una
sobre la mesa, mostrará «Variedad baja» entre sus tres — y eso explica
por qué ha entrado detrás.

Por qué tres y no nueve: tres es el máximo que cabe en una línea
legible del panel sin scroll; el resto del desglose completo está
disponible en la superficie de diagnóstico para quien audite. Por qué
los de mayor contribución y no los tres primeros fijos: el orden se
explica por lo que varía entre propuestas, no por lo que todas
comparten.

## 8. Superficie de diagnóstico (harness)

Siguiendo el patrón de T2/T3 (`advisorAudit`, `advisorCardStates`):

- `PCFPRO.advisorScore(id)` — desglose **prospectivo** de una tarjeta:
  cómo puntuaría si entrase en la mesa ahora mismo, con el recuento de
  diversidad del instante de la llamada. Determinista: mismo contexto,
  mismo resultado bit a bit.
- `PCFPRO.advisorScoreCard(card)` — la misma función prospectiva sobre
  un objeto de tarjeta arbitrario (sonda de unidad para el suelo de
  incompatibles).
- `PCFPRO.advisorScoreSpec()` — pesos, orden de criterios y textos
  prefijados, para que el harness recompute la fila visible esperada sin
  copiar constantes que puedan derivar.
- El desglose **estampado** (la puntuación con la que la tarjeta entró
  en la mesa) viaja en `card.score` dentro de `analystPending` en el
  snapshot — el harness lo lee de la misma vía que el resto del estado.

Semántica declarada de las dos lecturas, porque responden a preguntas
distintas: **el estampado es la referencia de verdad de la ordenación**
— la fila «Cómo la puntúo» y el orden de la cola se explican siempre
por él —; el prospectivo es un diagnóstico de contraste («¿y si entrase
ahora?») y puede divergir del estampado de forma explicable: una tarjeta
ya en la cola se cuenta a sí misma en la diversidad, y el contexto puede
haber cambiado desde que entró. Que ambas lecturas existan separadas es
precisamente lo que hace auditable la explicación (spec §07.14).

## 9. Verificación (smoke-tacpro.mjs, sección T4)

Sección nueva al final del recorrido del asesor, en carrera real La Liga
2000/01:

1. **Orden explicable**: asesor abierto en jugadas con nivel alto; toda
   tarjeta de la tanda lleva desglose estampado con los nueve criterios
   y el total igual a la suma ponderada; la tanda está ordenada por
   (total descendente, id ascendente) par a par; las dos primeras
   difieren en al menos un criterio.
2. **Fila visible**: al abrir la primera tarjeta, el detalle muestra
   «Cómo la puntúo» con al menos dos segmentos de texto prefijado y sin
   números; los criterios nombrados son exactamente los de mayor
   contribución del desglose estampado, recomputados con la spec viva.
3. **Brazo incompatible**: cirugía que saca del once a un participante
   de la primera tarjeta de secuencia → la combinación exacta ya no está
   en el catálogo (capa 1) y la tarjeta revalidada queda `viable: false`
   con total por debajo del mínimo viable del tema (capa 2).
4. **Determinismo**: dos llamadas a `advisorScore` con el mismo contexto
   devuelven el mismo desglose exacto; la cola no cambia de orden al
   rerenderizar.
5. **Diversidad**: variedad de mecanismos en la primera tanda de jugadas
   medida y documentada en §5 — la tanda no está dominada por un único
   mecanismo repetido con distinto jugador habiendo mecanismos distintos
   válidos.
6. Controles intactos: neutralidad bit a bit del dibujo de fábrica
   (smoke-tactica-real 1/1/0), smoke-tactica-general,
   smoke-alineacion-ds 82/82, npm test 18/18, build y diff limpios.

Resultado de la verificación completa: smoke-tacpro PASS con la sección
T4 entera, smoke-tactica-real 0 fallos/0 errores con el control neutro
intacto (0 eventos tácticos en 30 semillas de fábrica), general PASS,
alineacion-ds 82/82, npm test 18/18, build y diff limpios.

Nota de harness: la sección T4 limpia los chips de filtro y las colas
con un reseed de cirugía antes de medir, porque las secciones anteriores
del recorrido dejan activa la preferencia «Centro y remate» — con filtro
explícito la homogeneidad es legítima (§5) y no es lo que la medida de
diversidad examina.

## 10. Lo que NO se hace (y por qué)

- No se muestran números ni barras de puntuación en las tarjetas de la
  cola: la puntuación ordena y explica en el detalle; convertirla en
  adorno de lista sería ruido sin consumidor (spec §03.12).
- No se reordena la carpeta de guardadas: es una carpeta de decisiones
  del míster, no una cola de recomendaciones; su gobierno es T3.
- No se usa la puntuación para recalcular la severidad ni el tamaño de
  tanda: ninguna de las dos cosas lo pedía y sería inflar el alcance.
- No se finge diferenciación de beneficio entre combinaciones de la
  misma familia cuando el efecto medido no depende de la combinación
  (§3 benefit) — la diferenciación real está en encaje y diversidad.
- Los chips de filtro del usuario no modifican la puntuación: ya actúan
  como filtro previo; puntuarlas además sería contar dos veces la misma
  preferencia.
