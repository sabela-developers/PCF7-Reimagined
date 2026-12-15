# TÁCTICA — Alternativas conservadora/equilibrada/agresiva (T6)

Diseño y verificación del marco de alternativas de intensidad del asesor
(spec SEGUNDO-ENTRENADOR §07.9, tarea T6 de
docs/PENDIENTE-SEGUNDO-ENTRENADOR.md). Leer antes de tocar
`ADVISOR_PRESSURE_LADDER`/`advisorAlternatives`/`applyAdvisorVariant`
en `public/tacpro.html`.

## 1. El hueco que cierra

El patrón `{v:"min"/"eq"/"max"}` que el backlog atribuía a un generador
(~línea 5137) **no existía en ningún generador**: estaba en
`advisorOptions` como grupo de chips «¿Cómo lo resolvemos?» del tema
diagnóstico (Cambio mínimo / Equilibrado / Más agresivo) — y
`advisorFilter` jamás leyó `q.solve`. Los chips eran decorativos puros:
se podían pulsar, quedaban marcados y no cambiaban nada. La regla dura
de la línea (nada decorativo, spec §03.12) los condenaba: o consumidor
real o fuera.

Además, las tres formas de bloque de defensa (Bloque Bajo / Medio
Compacto / Presión Alta) se presentaban como tarjetas independientes que
competían entre sí en la cola sin marco comparativo — exactamente lo que
el spec §07.9 no quiere: son la misma idea en tres dosis.

## 2. La auditoría: qué familias tienen gradiente real

La decisión central de T6 es **dónde existe el gradiente de verdad**.
Una alternativa de intensidad solo es honesta si moverla cambia algo que
el motor consume (spec §07.8: tres renombrados que solo cambian un
número sin efecto estratégico distinto no son alternativas válidas).

| Familia | ¿Gradiente real? | Por qué |
|---|---|---|
| **Presión/bloque** | Sí | `block`, `height` e `intensity` llegan al estado táctico y los consume `league.js` en `proAdvancedView()`/`tacticalReport()`: `pressNorm`, bloques altos/medios/bajos, desgaste por intensidad, penalización geométrica del desacople. Es el caso claro del spec. |
| **Responsabilidad (duty)** | Sí | `Quedarse Atrás`/`Equilibrado`/`Subir al Ataque` son ordinales por construcción y modifican balance ataque/defensa, caos y desgaste en el informe. `Libertad Total` existe como estado posible pero no como propuesta (nadie la recomienda: es un extremo que el míster elige, no una receta del asesor). |
| **Secuencias de jugada** | No | Son pasos aditivos de pizarra (patrones T1), no ajustes excluyentes. `control`, `counter`, `band`, `trap` no son dosis de una misma idea: son mecanismos distintos que ya compiten por diversidad en la cola T4. Presentarlos como variantes sería renombrado. |
| **Ritmo, anchura, marcaje…** | No en T6 | Canales reales del motor, pero sin propuestas catálogo que los gradúen hoy. Si entran, el marco está abierto (§6). |
| **2v1 en Bandas** | Excluido | Su acción es una presión con foco en carriles — una variante de foco, no un peldaño conservador/agresivo de la escalera de bloque. |

Conclusión medida: **solo presión y duty reciben marco en T6**. El
resto de familias no muestra alternativas — y eso es exactamente el
comportamiento correcto según la aceptación («cuando solo hay una opción
sensata no aparecen alternativas fabricadas»).

## 3. El modelo: escalera canónica única, filtrada por contexto

### 3.1 Escalera de presión

`ADVISOR_PRESSURE_LADDER` es ahora la **única fuente** de la escalera:

```
Bloque Bajo     altura 34  intensidad 1  intención «Proteger la espalda»
Medio Compacto  altura 50  intensidad 2  intención «Replegar y cerrar el centro»
Presión Alta    altura 68  intensidad 3  intención «Saltar tras pérdida»
```

El generador de formas de defensa la consume directamente — antes tenía
su propio array local con los mismos valores, duplicado. Una escalera,
dos consumidores (catálogo y alternativas), cero divergencia posible.

Para una propuesta de presión, `advisorPressureAlternatives` construye
las filas así:

1. Toma los peldaños de la escalera que **no son no-op** respecto al
   ajuste actual (misma tolerancia que el generador: mismo bloque,
   diferencia de altura menor que 8 puntos y misma intensidad).
2. La propia propuesta ocupa su peldaño si es canónica; si es una
   combinación fuera de escalera (un hallazgo de diagnóstico, una
   modulación de intensidad), se inserta en orden con su etiqueta
   canónica o sin ella.
3. **Las tarjetas de modulación de intensidad** (rival que ataca con
   pausa, cansancio colectivo) no rebotan a la escalera completa: su
   idea es graduar el esfuerzo, así que sus alternativas son la misma
   combinación bloque/línea con la intensidad en 1-3 — nunca en la
   dirección contraria a la que la tarjeta corrige (una carta de
   cansancio no ofrece subir el ritmo que está agotando al equipo).
4. Las filas se ordenan por un índice interno de agresividad
   (bloque × altura × intensidad) que **nunca se muestra**: ordena, no
   informa.
5. Las posturas se etiquetan con el vocabulario fijo: la menos agresiva
   es `Conservadora`, la más agresiva `Más agresiva` y las intermedias
   `Equilibrada`. No hay números en la UI.

### 3.2 Escalera de duty

`ADVISOR_DUTY_LADDER` ordena `Quedarse Atrás`/`Equilibrado`/
`Subir al Ataque`. Para una propuesta de duty:

1. Se descarta el duty actual del jugador (no-op) y el de la propia
   propuesta (la fila propia lo representa).
2. En el tema **energía** hay filtro de dirección: una carta de
   descanso que propone `Quedarse Atrás` a un jugador en
   `Subir al Ataque` ofrece exactamente una alternativa (`Equilibrado`);
   si el jugador ya está `Equilibrado` **no hay alternativa sensata** y
   el marco no aparece — control negativo de «no forzar tres».

### 3.3 La comparación apoyada en T4

Cada fila muestra una línea comparativa derivada de los criterios T4
ya explicables — mismo instrumento, mismas etiquetas:

```
Coste físico alto · Riesgo alto        (Presión Alta)
Coste físico bajo · Riesgo bajo        (Bloque Bajo)
```

`advisorAltCompare` evalúa el coste y el riesgo de la acción de cada
fila con `advisorCostScore`/`advisorRiskScore` sondeando la tarjeta con
esa acción, y los traduce por las mismas etiquetas de la fila «Cómo la
puntúo». Cero números crudos; el míster compara en el vocabulario que
ya conoce.

**Límite medido y asumido:** la granularidad de T4 para duty distingue
`Subir al Ataque` (coste/riesgo medios) del resto, pero no separa
`Quedarse Atrás` de `Equilibrado` — en la escalera de energía, donde el
filtro de dirección excluye precisamente el peldaño alto, las filas
pueden compartir la misma línea comparativa. La comparación descansa
entonces en el cambio concreto (la responsabilidad nombrada, que el
míster conoce de la pizarra) y en el orden de la escalera. Afinar el
coste físico por duty en T4 es trabajo de la línea de puntuación, no de
este marco — inventar aquí un descriptor paralelo sería duplicar criterio.

## 4. La aplicación: una decisión, la dosis elegida

Las variantes **no son tarjetas nuevas**: no entran en el catálogo, no
compiten en la cola, no alteran la dedupe ni la diversidad T4 ni la
medición de cobertura T5. Viven dentro del detalle de la propuesta.

`applyAdvisorVariant` comparte con `applyAdvisorCard` la vía completa
(`applyAdvisorActionFlow`):

- la misma guarda de incompatibilidad T3 (una guardada incompatible no
  se aplica en silencio ni por la vía de la variante),
- el mismo `pushHistory` (la acción de la variante es deshacerable),
- la misma ejecución por `executeAdvisorAction` con los valores
  **concretos de la variante** — la presión se aplica de verdad por el
  canal real (`setAdvisorPressure`),
- la decisión se registra **sobre la tarjeta**: la idea aplicada es la
  suya, en la dosis elegida — el ciclo de vida T3 (firma de contexto,
  regreso, incompatibilidad) no cambia,
- el chat nombra la opción: «Opción más agresiva: …» — prefijado y
  determinista, cero texto libre,
- `revalidateSavedCards` igual que en cualquier aplicación.

## 5. Lo que no es

- **No infla el catálogo**: la cobertura T5 no cambia; las variantes no
  son mecanismos nuevos.
- **No rompe la diversidad T4**: la clave `press:${block}:${height}`
  sigue separando las formas como mecanismos distintos en la cola, que
  es lo correcto — son decisiones estructurales excluyentes entre sí.
  El marco de alternativas no compite con eso: lo complementa dentro
  del detalle.
- **No fuerza tres**: una propuesta cuya dosis es la única sensata no
  muestra el bloque. El caso canónico verificado: ajuste actual Medio
  50/2, tarjeta de forma Bajo — exactamente dos filas (la propuesta y la
  agresiva); la equilibrada no se fabrica porque ya es el ajuste actual.
- **No toca el dibujo de fábrica**: el control neutro bit a bit sigue
  intacto — las alternativas viven en el asesor, no en el informe.

## 6. Cómo extenderlo

El dispatcher `advisorAlternatives(card)` devuelve `null` por defecto.
Una familia nueva con gradiente real en el motor se incorpora así:

1. Definir su escalera canónica (ordenada de menos a más agresiva).
2. Escribir su constructor de filas con las mismas reglas: filtrar
   no-ops contra el ajuste actual, insertar la propuesta en orden,
   respetar la dirección cuando la tarjeta corrige un exceso.
3. Nada más: la UI, la aplicación y la comparación T4 son compartidas.

Si el gradiente no existe en el motor, la respuesta correcta es `null`
— y documentar por qué, no fabricarlo.

## 7. Verificación (harness)

Sección T6 de `tools/visual/smoke-tacpro.mjs`, todo sobre el escenario
fijado por cirugía de reseed (bloque Medio, línea 50%, intensidad 2,
asistente nivel 5 estratega):

1. **Escalera estructural**: la tarjeta `defensa:shape:Bloque Bajo:34`
   tiene exactamente dos filas — propuesta `Conservadora` y variante
   `Más agresiva` (Presión Alta 68/3) — ordenadas por agresividad, sin
   no-ops contra el ajuste actual, con comparación coste/riesgo en el
   formato exacto y distinta entre filas. La de `Presión Alta` es la
   imagen especular (la propuesta es la agresiva).
2. **DOM**: el detalle muestra «Alternativas de intensidad» con las
   mismas filas que la superficie de diagnóstico, una marcada «la
   propuesta» y un botón Aplicar por variante.
3. **Aplicación real**: pulsar el botón de la variante cambia de verdad
   bloque/altura/intensidad a los valores de la variante (no los de la
   propuesta), marca la tarjeta `aplicada` y el chat nombra la opción.
4. **Control negativo de secuencias**: ninguna tarjeta `sequence`
   devuelve alternativas ni fabrica el bloque en el detalle.
5. **No forzar tres (duty)**: descanso desde `Subir al Ataque` —
   exactamente una alternativa equilibrada; descanso desde
   `Equilibrado` — el marco no existe.
6. **Chips retirados**: diagnóstico ya no muestra «Cambio mínimo» ni
   «Más agresivo».

Superficie de diagnóstico: `PCFPRO.advisorAlternatives(id)` devuelve las
filas (postura, acción concreta, comparación, orden interno) o `null` —
determinista y de solo lectura, misma vía de resolución que el detalle.
