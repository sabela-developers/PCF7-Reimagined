# TÁCTICA — Especialidades del segundo entrenador (T2)

Diseño y medición de la profundidad por área del asesor táctico
(spec SEGUNDO-ENTRENADOR §04.7, tarea T2 de docs/PENDIENTE-SEGUNDO-ENTRENADOR.md).
Leer antes de tocar `analystCoverage`/`buildAdvisorCatalog`/`advisorBatchSize`/
`makeAnalystPlan` en `public/tacpro.html` o el puente del staff en
`public/js/app.js` (`seedTacPro`).

## 1. El hueco que cierra

Antes de T2 solo `analista_tactico` modulaba el comportamiento del asesor
(`analystHasSpecialty()`: una vigilancia de estrella rival en Defensa y un
+1 al tope de pasos de las jugadas construidas). Las demás especialidades
reales del juego no cambiaban nada en el catálogo — la ficha del empleado
prometía una especialidad que la conversación no reflejaba.

El spec §04.7 pide que la especialidad amplíe la profundidad en un área,
sin bloquear nunca el acceso al resto de categorías:

- Analista táctico: lectura de estructura y rival.
- Entrenador ofensivo: creación y progresión.
- Entrenador defensivo: bloque, presión y coberturas.
- Preparador: coste físico y sostenibilidad.
- Especialista en desarrollo: roles y reconversión.

## 2. Reconciliación con los ids reales (decisión de diseño)

Los arquetipos del spec no coinciden 1:1 con las especialidades que
`public/js/staffdef.js` define para el segundo entrenador
(`analista_tactico`, `ayudante`, `motivador`, `estratega`). El backlog
manda mapear las especialidades REALES a áreas del catálogo; no se crean
especialidades nuevas. El mapeo, por cercanía semántica:

| Especialidad real (staffdef) | Área del catálogo | Temas | Justificación |
|---|---|---|---|
| `analista_tactico` | **analisis** + **defensiva** | rival · defensa, dual | El spec le da «lectura de estructura y rival»: la estructura es el bloque, la presión y las coberturas propias. |
| `estratega` | **ofensiva** | ataque, jugadas, asociaciones | «Ayuda a preparar variantes tácticas»: las variantes de jugada con distintos pasadores/corredores/finalizadores son su terreno (spec §04.B). |
| `ayudante` | **desarrollo** | roles | «Ayudante de entrenamiento»: ve al jugador a diario en el entreno — quién puede rendir en otra posición o rol (spec §04.F). |
| `motivador` | — (sin área) | — | Su efecto real (`moral_plus`) ya lo consume el vestuario vía staff.js; el catálogo es táctico y no hay palanca de moral en él. El modal lo dice en honestidad, sin fingir profundidad. |
| preparador físico (staff complementario, NO el segundo) | **fisica** | energia | El spec lo trata como arquetipo propio («coste físico y sostenibilidad») y el juego tiene al preparador como profesión independiente. La voz sigue siendo la del segundo, pero la lectura fina del esfuerzo solo existe si el club tiene preparador contratado. |

`diagnostico` y `planes` quedan sin área: son la lectura base que el spec
reserva al nivel (§04.6), no a la especialidad.

Cobertura (función pura del staff, sin memoria):

```
analisis   = spec analista_tactico
defensiva  = spec analista_tactico
ofensiva   = spec estratega
desarrollo = spec ayudante
fisica     = hay preparador físico contratado (st.fitnessCoach)
```

## 3. Qué es «profundidad» (tres canales medibles)

En el área cubierta, y solo en ella:

1. **Nivel efectivo +1** (`analystEffectiveLevel(topic)`, tope 5). Las
   puertas de nivel de las tarjetas se abren antes: el especialista ve
   en su terreno lo que otro segundo vería un nivel más arriba. Aplica
   al filtro final del catálogo, a la revisión de la cola pendiente y al
   tope de pasos de `makeAnalystPlan` (el +1 de especialidad que antes
   era global del analista queda absorbido por este canal: las jugadas
   ofensivas se construyen con más detalle si el área ofensiva está
   cubierta, las de presión si lo está la defensiva — la especialización
   es real y el bonus deja de ser universal).
2. **Tanda más amplia** (`advisorBatchSize(topic)`): usa el nivel
   efectivo del tema, así el área cubierta muestra más alternativas por
   tanda sin cerrar nada al resto. La capacidad de cola (24) no se toca:
   la amplitud honesta está en el pool y en la tanda, no en inflar el
   almacén.
3. **Pool y evidencia por área**:
   - *ofensiva*: la palanca robusta es la puerta de nivel (canal 1): las
     jugadas de nivel 3 —sobrecarga, trampa, permuta— se abren un nivel
     antes, y la trampa además usa la puerta efectiva en su generación.
     Además los cortes de candidatos se amplían (pasadores 4→6,
     finalizadores 4→5, corredores 7→9) — más combinaciones DISTINTAS de
     jugada donde la plantilla es suficientemente poblada para que el
     corte muerda (en un 4-4-2 clásico los cortes base ya cubren a todos;
     la amplitud entonces la dan la puerta y la tanda, no el pool).
   - *defensiva*: presionadores 6→8 y revisiones duales más amplias.
   - *analisis*: vigilancias de estrellas rivales 3→5 cuando hay datos.
   - *desarrollo*: los umbrales de reconversión se relajan un punto
     honesto (el ayudante detecta casos frontera en el entreno) y la
     puerta de nivel 3 se abre antes por el canal 1.
   - *fisica*: dos familias exclusivas en Energía (ver §4) y evidencia
     enriquecida con las carreras reales que la pizarra ya exige.

Todo lo añadido usa los canales de acción existentes (sequence/pressure/
duty/role/retrain/mark/phase/plan) — consumidores reales del motor, sin
excepción (§03.12): duty modera el desgaste (`wearInstr` en el informe),
la intensidad de presión es canal real, las secuencias alimentan el
patrón de T1.

## 4. Energía con preparador: las dos familias exclusivas

Sin preparador, la categoría Energía solo ve el jugador ya cansado
(<72%) y propone «Quedarse Atrás». Con preparador:

1. **Recorrido a medida** (`energy:pace`): población NUEVA y disjunta —
   titulares con energía 72-81% y responsabilidad ofensiva («Subir al
   Ataque»/«Libertad Total»). La ventana queda por debajo del punto fresco
   (85): un jugador entero no necesita dosificación y la tarjeta sería
   ruido. Propuesta: pasar a «Equilibrado» con la
   evidencia exacta (energía, duty actual, carreras ofensivas que la
   pizarra ya le pide). El gestor fino anticipa antes de que el jugador
   llegue roto; el cambio de duty modera su desgaste en el informe —
   consumidor real, reversible.
2. **Carga colectiva de la pizarra** (`energy:collective`): cuando la
   suma de carreras dibujadas del once llega a 6+ con intensidad de
   presión ≥2 — y la tarjeta de presión por cansancio no ha saltado ya
   (sin duplicar consejo) — avisa del coste combinado y propone bajar un
   punto la intensidad. Anticipación: no exige cansados, porque lee el
   dibujo, no solo el parte médico.

Además, con preparador las tarjetas de descanso de siempre enriquecen su
evidencia: «la pizarra ya le pide N carreras de máximo esfuerzo» cuando
el jugador tiene carreras dibujadas — evidencia real del contexto, no
adorno.

## 5. Honestidad de interfaz

El modal del asesor deja de decir «su especialidad añade contexto del
rival» para todos. Ahora compone la línea desde la cobertura real:

- analista: estructura y rival; estratega: variantes ofensivas;
  ayudante: roles y reconversión; motivador: línea honesta de que su
  terreno es el vestuario y la lectura táctica no cambia; sin espec:
  lectura base del equipo.
- con preparador contratado se añade la línea del coste de esfuerzo en
  Energía — presente o no, nunca inventado.

Todo prefijado; el míster sigue sin escribir texto libre.

## 6. Puente staff → pizarra

`seedTacPro` (app.js) siembra además `st.fitnessCoach` con nombre, nivel
(escala 0-5 de `L.level('preparador')`) y foto del preparador contratado,
o `null` si la plaza está vacante. Como `st.assistant`, no viaja al save:
se re-siembra en cada carga del iframe desde la verdad del staff.

## 7. Medición (harness smoke-tacpro.mjs)

`PCFPRO.advisorAudit(topic)` expone la amplitud cruda del catálogo para
el contexto vivo: `{ pool, batch, level, effectiveLevel, covered, ids }`
— pool = nº de tarjetas que pasan la puerta de nivel efectivo, antes de
filtros de chips y de anti-repetición. La sección T2 del harness mide a
igualdad de contexto (mismo once, mismo dibujo):

- **ofensiva**: con `estratega` nivel 2 el pool de Jugadas es estrictamente
  mayor que con `motivador` nivel 2 — las familias de nivel 3 (sobrecarga,
  trampa, permuta) solo se abren en el área cubierta—, el nivel efectivo
  es 3 vs 2 y la tanda de Ataque crece.
- **desarrollo**: con `ayudante` nivel 2 pool de Roles mayor que con
  `motivador` nivel 2 (entran las variantes de rol de nivel 3 por el
  nivel efectivo).
- **defensiva**: con `analista_tactico` nivel 1 pool de Defensa mayor
  que con `motivador` (amplitud de presionadores + nivel efectivo).
- **fisica (criterio de aceptación del backlog)**: cirugía de contexto —
  dos titulares con energía ~78 y duty ofensivo, uno cansado —: sin
  preparador la categoría Energía ofrece su pool base; con preparador el
  pool crece AL MENOS en una propuesta, aparece la familia
  `energy:pace` con evidencia de carreras/duty y el resto de categorías
  sigue accesible (pool > 0 en todas).
- **control de neutralidad del catálogo**: con `motivador` o sin
  especialidad los pools son idénticos en todos los temas — la especialidad
  sin área no infla ni desinfla nada, y el dibujo de fábrica del motor
  sigue intacto (smoke-tactica-real control negativo 1/1/0).

## 8. Lo que NO se hace (y por qué)

- No se crean especialidades nuevas en staffdef ni efectos semanales:
  el backlog manda mapear las reales.
- `motivador` no fuerza un área: fingir profundidad táctica de la moral
  sería decorativo.
- No se toca la capacidad de cola (24) ni la deduplicación anti-repetición:
  la profundidad es calidad/variedad, no almacén.
- El asesor no propone sustituciones (spec §04.10): «recorrido a medida»
  actúa sobre la responsabilidad, no sobre el once.
