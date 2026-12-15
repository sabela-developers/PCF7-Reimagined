# Backlog ejecutable — Segundo Entrenador y táctica

Documento de trabajo para ejecución autónoma. Cada tarea es independiente,
incluye archivos, referencia al spec y criterio de aceptación verificable.
Ordenadas por impacto; ejecutar de arriba abajo.

**Spec de referencia:** `docs/SEGUNDO-ENTRENADOR/` (01-09).
**Estado actual:** fases 1-8 implementadas y verificadas (commit 4e2d7a9);
**T1 hecha** (patrones de jugada como suceso probabilístico — ver
`docs/TACTICA-PATRONES.md` con la medición Monte Carlo en su §7);
**T2 hecha** (especialidades del segundo entrenador por área — ver
`docs/TACTICA-ESPECIALIDADES.md` con la medición del harness en su §8);
**T3 hecha** (estados de propuesta completos — ver `docs/TACTICA-ESTADOS.md`:
mapa `analystCardState` con seis estados, firma de contexto por propuesta,
regreso contextual explicado e incompatibilidad reevaluable de guardadas);
**T4 hecha** (puntuación explicable de propuestas — ver
`docs/TACTICA-PUNTUACION.md`: nueve criterios en escala 0-2 con pesos
explícitos, selección greedy con diversidad real de mecanismos, suelo duro
de incompatibles, fila «Cómo la puntúo» en el detalle y medida de diversidad
en su §5);
**T5 hecha** (cobertura del catálogo medida — ver `docs/TACTICA-COBERTURA.md`);
**T6 hecha** (alternativas conservadora/equilibrada/agresiva — ver
`docs/TACTICA-ALTERNATIVAS.md`: marco de intensidad solo donde el gradiente
es real — presión y duty —, comparación apoyada en los criterios T4,
variantes aplicables de verdad dentro del detalle sin inflar el catálogo,
sin fabricar tres cuando solo hay una opción sensata);
**T7 hecha** (observabilidad agregada y balance — ver
`docs/TACTICA-OBSERVABILIDAD.md`);
**T8 hecha** (higiene del árbol con las decisiones del usuario — ver la
sección T8 más abajo).
**BACKLOG COMPLETO (T1-T8, 2026-12-15).**
Pizarra↔motor coherentes, asesor 100% prefijado en 10 categorías, panel de
detalle con mini-pizarra, ciclo de vida completo de propuestas persistente
por plan.

**Reglas duras (no negociables):**
- El dibujo de fábrica (plan sin tocar) debe seguir produciendo un informe
  bit a bit neutro: `atkMul=1, concedeMul=1, wear=0`. Lo verifica
  `smoke-tactica-real.mjs` (control negativo). Nunca romperlo.
- Cero literales nuevos en UI: el asesor trabaja con opciones prefijadas;
  ningún texto libre puede volver.
- Nada decorativo: toda opción visible que se anuncia como táctica debe
  tener consumidor real en el motor (spec §03.12).
- Lenguaje probabilístico, nunca promesas absolutas (spec §04.8).
- Escenario fijo 1440×900; sin scroll global en el iframe ni en el manager.

**Verificación obligatoria tras cada tarea:**
```
node tools/visual/smoke-tacpro.mjs http://127.0.0.1:<puerto>/
node tools/visual/smoke-tactica-real.mjs http://127.0.0.1:<puerto>/
node tools/visual/smoke-tactica-general.mjs http://127.0.0.1:<puerto>/
node tools/visual/smoke-alineacion-ds.mjs http://127.0.0.1:<puerto>/
npm test && npm run build && git diff --check
```
(OJO: matar vite zombis antes; usar el puerto real que imprima `npm run dev`.)

---

## T1. Patrones de jugada como suceso probabilístico del partido — spec §03.9 — **HECHA**

**Resultado:** implementada y verificada end-to-end. Diseño y medición en
`docs/TACTICA-PATRONES.md` (§7 tabla Monte Carlo N=4000/brazo):
brazo patrón atkMul 1.0250, +0.071±0.037 GF contra control (z=1.9),
firma ofensiva 7.0%, 40.3 goles de patrón/1000 partidos; brazo sinremate
(mismo dibujo sin receptor ni remate, el mundo pre-T1) atkMul 1.0081 y
0 patrones — el consumo nuevo solo nace de la jugada completa; brazo
patrón+desacople erosiona la frecuencia a 21.3/1000 sin apagarla.
Control neutro bit a bit intacto (atkMul=1, concedeMul=1, wear=0).

Piezas: `proAdvancedView()` detecta cadenas run→pass→shot con receptor;
`tacticalReport()` las consume acotado (canal del desmarque cargado,
actor del carril, coste de caos, topes 0.86-1.15 intactos);
`matchEvents()` narra el gol de jugada ensayada con flag `pattern` y
clave i18n propia traducida a los 7 idiomas; la serialización de
`tacpro.html` funde el paso `shot` en el pase que habilita al rematador,
de modo que las secuencias del asesor llegan al motor completas
(verificado en smoke-tacpro con réplica exacta de la fusión).

Verificación: smoke-tactica-real (erosión exacta ratio 0.7954 = execRatio,
actor correcto 43/43, gol de patrón narrado en partido real vía UI),
smoke-tacpro, smoke-tactica-general, smoke-alineacion-ds 82/82,
npm test 18/18, build y diff --check limpios.

## T2. Especialidades del segundo entrenador — spec §04.7 — **HECHA**

**Resultado:** implementada y verificada end-to-end. Diseño y medición en
`docs/TACTICA-ESPECIALIDADES.md`. Reconciliación spec ↔ ids reales:
`estratega`→ofensiva, `analista_tactico`→defensiva+análisis,
`ayudante`→desarrollo; el área física depende del PREPARADOR FÍSICO como
staff complementario (`st.fitnessCoach` sembrado por el puente en
`app.js`); `motivador` no finge profundidad táctica (su efecto real es la
moral). Mecánicas: nivel efectivo +1 (máx 5) en el área cubierta, tanda
+1 en los temas del área, pools más amplios, evidencia más rica y la
familia exclusiva `energia:pace` con preparador. Nada se bloquea sin
cobertura.

Medición del harness (smoke-tacpro, sección T2, a igualdad de contexto):
jugadas estratega n2 pool 208 vs motivador n2 173, con las familias de
nivel 3 (sobrecarga/trampa/permuta) solo abiertas en el área cubierta
(5 vs 0 especiales, nivel efectivo 3 vs 2, tanda de ataque 4 vs 3);
roles ayudante n2 43 vs 11; defensa analista n1 26 vs 13; energía con
preparador ofrece tarjetas de coste de esfuerzo exclusivas (pool 1→3 en
el contexto de estrés del harness) con evidencia de duty y carreras, y
el descanso base sigue accesible en ambos brazos. Neutralidad verificada:
los pools de motivador son idénticos a los de vacante (JSON exacto) y
todos los temas conservan pool > 0 con preparador.

Verificación: smoke-tacpro PASS (0 fallos), smoke-tactica-real control
neutro bit a bit intacto (atkMul=1, concedeMul=1, wear=0),
smoke-tactica-general TODO PASS, smoke-alineacion-ds 82/82, npm test
18/18, build y diff --check limpios. Sondeo adicional del modal: la
línea de calidad es honesta por especialidad (estratega/ayudante/
analista describen su área; motivador declara «no finjo profundidad
donde no la hay»).

## T3. Estados de propuesta completos — spec §04.9 — **HECHA**

**Resultado:** implementada y verificada end-to-end. Diseño completo en
`docs/TACTICA-ESTADOS.md`. `analystSeen` (lista plana que mezclaba
mostradas, aplicadas y descartadas) queda sustituido por el mapa
`analystCardState` id → `{state, sig?, reason?, seq}` con los seis
estados del spec; `analystSeen` se serializa derivado solo por
compatibilidad. Piezas:

- **Firma de contexto por propuesta** (`advisorCardSignature`): solo lo
  que motiva cada tarjeta (jugador clave con dem/rol/duty + cubos de
  atributos, titulares, energía en cubos, sistema, rival, ajuste…). Se
  archiva al decidir y **sobrevive al ciclo mostrada**: una descartada
  no reaparece en la situación en que se descartó aunque el usuario no
  la decidiera en un regreso intermedio.
- **Regreso contextual** (spec §09 sesión 7): si la firma difiere, la
  combinación puede volver — marcada «VUELVE · CONTEXTO NUEVO» con causa
  prefijada del diff de firmas y anuncio único en el chat al abrir.
- **Incompatibilidad de guardadas**: ancla de rol/demarcación en las
  tarjetas de jugador clave; `revalidateSavedCards()` al abrir el modal,
  al entrar en Guardadas y tras cada aplicación. La incompatible se
  muestra atenuada con motivo prefijado («X ya no juega con el rol…»),
  botones apagados y guardia interna en `applyAdvisorCard` — nunca se
  aplica ni desaparece en silencio; reversible si la causa desaparece.
- **Mostradas no decididas** pueden reaparecer (el spec solo prohíbe
  repetir descartadas) — red de seguridad de «no perder por cerrar».
- **Migración legado**: saves pre-T3 importan `analystSeen` como
  `descartada`+`legacy` con `sig: null` — bloqueo heredado permanente,
  exactamente el comportamiento que el usuario vivía.

Verificación (smoke-tacpro sección T3): guardada que se vuelve
inaplicable con motivo al cambiar el rol del jugador clave y se
reactiva al revertir; descartada bloqueada en la misma situación y
regreso marcado con causa tras cirugía de contexto; control de save
legado migrado sin romper; el mapa de estados sobrevive a save/load
real. Control neutro bit a bit intacto, los 4 smokes en verde,
npm test 18/18, build y diff --check limpios.

## T4. Puntuación explicable de propuestas — spec §07.7 — **HECHA**

**Resultado:** implementada y verificada end-to-end. Diseño, pesos,
reglas por familia, suelo de incompatibles y medida de diversidad en
`docs/TACTICA-PUNTUACION.md`. Cada tarjeta recibe al entrar en cola el
desglose estampado de los nueve criterios (escala 0-2, total ponderado
explícito, flag `viable`); la tanda se selecciona greedy por (total
descendente, id ascendente) con la diversidad evaluada contra lo ya
mostrado; las inviables quedan bajo suelo duro (−100) por debajo de
cualquier viable y además no se regeneran si el participante sale del
once (capa 1 verificada). El detalle muestra la fila «Cómo la puntúo»
con los tres criterios de mayor contribución en texto prefijado, sin
números. Medida de diversidad real: seis mecanismos distintos en la
tanda de seis de jugadas (cuatro familias de intent), frente al orden
de generación anterior que arrancaba con el mismo mecanismo repetido.
Superficie de diagnóstico `PCFPRO.advisorScore/advisorScoreCard/
advisorScoreSpec` con semántica documentada (estampada en cola, viva en
catálogo). Harness: sección T4 de smoke-tacpro con cinco brazos (orden
par a par y consistencia del total, fila visible recomputada contra la
spec viva, incompatible por cirugía en dos capas, determinismo bit a
bit, diversidad) — PASS completo; tactica-real 0/0 con control neutro
intacto, general PASS, alineacion-ds 82/82, npm test 18/18.

## T5. Cobertura del catálogo — spec §07.11 (objetivo 100/celda) — **HECHA**

**Resultado:** medición implementada y documentada. Instrumento nuevo
`tools/visual/audita-asesor.mjs` (medición, no smoke): 480 celdas
(nivel 0-5 × 10 temas × formación {4-4-2, 3-5-2 por la vía real del
puente — `autoPick` repesca el once — × presión {30/68%} × rival
{con/sin datos}) más brazo auxiliar de energía con estrés físico ×
preparador. Superficie `advisorAudit` extendida con `detail` (mecanismo
real, participantes, viabilidad) y `context` (procedencia verificable).
Análisis completo en `docs/TACTICA-COBERTURA.md`:

- Integridad limpia: 0 inviables en 480 celdas, monotonía de nivel
  exacta, verificación cruzada intención↔medida (formación, presión,
  rival Y nivel) en todas las celdas, 0 errores de página.
- DÉFICITS (bloque del propio output): mecanismos reales 480/480 celdas
  por debajo del objetivo 100 — máximo medido 15 (roles n3+); brutas
  384/480 por debajo — solo ataque/jugadas las superan pero con densidad
  de renombrado 44/19 combinaciones por mecanismo.
- Hallazgos estructurales: niveles 4-5 sin apertura propia en ningún
  tema (techo de puerta del catálogo es 3, verificado en fuente);
  ataque con techo estructural de 3 mecanismos; las familias avanzadas
  de nivel 3 (sobrecarga/trampa/permuta) tienen una sola combinación
  cada una; casos mark/duty/dual donde el participante es constitutivo
  pero colapsa a un mecanismo.
- §07.10 confirmado: ataque repite a la estrella en 60.3% media (máx
  61.8%, 24/48 celdas >60%) y jugadas 59.2% — el disparador del backlog
  para la penalización de participante en T4 queda DOCUMENTADO como
  tarea posterior propuesta (no cerrado en T5, que era medición).
- OJO operativo descubierto: la siembra del puente RECREA el objeto
  `state.assistant` en cada reseed — la cirugía debe releer el objeto
  vivo (la primera versión del harness medía con una referencia
  huérfana y la verificación cruzada lo detectó).

Verificación: los 4 smokes en verde, npm test 18/18, build y diff
--check limpios. El instrumento queda para re-medir tras cualquier
ampliación de generadores: `node tools/visual/audita-asesor.mjs <url>`.

## T6. Alternativas conservadora/equilibrada/agresiva — spec §07.9 — **HECHA**

**Resultado:** implementada y verificada end-to-end. Diseño completo en
`docs/TACTICA-ALTERNATIVAS.md`. Hallazgo de la auditoría inicial: el
patrón `{v:"min"/"eq"/"max"}` no estaba en ningún generador — era un
grupo de chips de diagnóstico sin consumidor en `advisorFilter`
(decorativo puro, retirado; su vía honesta es el marco por propuesta).
La decisión central, medida contra el motor: solo **presión** (bloque/
altura/intensidad consumidos por `league.js`) y **duty** (ordinal con
efecto en balance/caos/desgaste) tienen gradiente real; las secuencias
son patrones aditivos sin eje excluyente y no reciben variantes — su
diversidad ya compite en la cola T4. Marco implementado:

- `ADVISOR_PRESSURE_LADDER` única fuente de la escalera (el generador
  de formas de defensa la consume directamente — antes duplicaba los
  valores) y `advisorAlternatives` como dispatcher por familia.
- Filas filtradas por contexto: no-ops contra el ajuste actual fuera
  (misma tolerancia que el generador), la propia propuesta insertada en
  orden con insignia «la propuesta», modulaciones de intensidad sin
  rebote a la escalera estructural y sin cruzar la dirección que la
  tarjeta corrige, duty de energía sin alternativas contra el descanso.
  Nunca se fuerzan tres.
- Comparación visible apoyada en T4: coste/riesgo de cada variante con
  las mismas etiquetas explicables, sin números en UI; las posturas se
  ordenan por un índice interno que nunca se muestra.
- Las variantes no son tarjetas: no entran en catálogo/cola, no alteran
  dedupe/diversidad T4 ni cobertura T5. `applyAdvisorVariant` comparte
  con la propuesta la vía completa (guarda T3, deshacer, ejecución por
  el canal real con los valores de la variante, ciclo de vida sobre la
  tarjeta, chat prefijado «Opción …», revalidación de guardadas).
- Superficie de diagnóstico `PCFPRO.advisorAlternatives(id)` para el
  harness — determinista y de solo lectura.

Harness: sección T6 de smoke-tacpro con seis brazos — escalera
estructural exacta en el escenario fijado por cirugía (dos filas sin la
equilibrada que ya es el ajuste actual, orden, formato de comparación,
imagen especular en la forma agresiva), DOM del detalle espejo de la
superficie, aplicación real de la variante con sus valores concretos y
registro correcto, control negativo de secuencias sin marco, no forzar
tres en duty (descanso desde «Subir al Ataque» ofrece exactamente la
equilibrada; desde «Equilibrado» no existe el bloque), chips retirados.
PASS completo en dos pasadas; tactica-real 0/0 con control neutro bit a
bit intacto, general PASS, alineacion-ds 82/82, npm test 18/18, build y
diff --check limpios.

## T7. Observabilidad agregada y balance — spec §03.11 — **HECHA**

**Resultado:** medición extendida y documentada en
`docs/TACTICA-OBSERVABILIDAD.md`. Piezas:

- **Auditoría canal→efecto completa** del modelo rico (§2 del doc):
  cada canal de `tactics.pro` con su consumidor real, su efecto y el
  brazo que lo ejerce — incluidos los canales sin consumidor
  diferencial confirmados con evidencia (el objetivo del `arrow_mark`
  no se lee en el partido real — mismo informe bit a bit con objetivos
  absurdos; `trapZones` sin consumidor ni en partido ni en sim;
  `teamWidth` indirecto por geometría; `teamPressInt` modulador vacío
  por construcción con presión neutra) y lo que la observabilidad de
  desarrollo no expone hoy (instrucciones ignoradas, desglose numérico
  de ajustes de equipo).
- **Instrumento extendido** `mide-tactica-real.mjs`: seis brazos nuevos
  que aíslan las instrucciones de fase 2-3 (repliegue, marcaje
  individual con objetivo, duty-ataque/duty-atras, apoyo-espalda,
  equipo-directa — geometría de fábrica + solo la instrucción del
  brazo), constructor de blobs con `boardSlots` por la vía real, y el
  **segundo escenario desigual** que el spec exige: sondeo determinista
  del calendario → Jornada 33, Real Madrid (79) vs Málaga (64), misma
  plantilla y estado base — solo cambia rival y sede. OJO: la doc
  histórica dice Zaragoza pero el pack actual empareja J1 con Racing
  de Santander — el instrumento imprime el rival real.
- **Resultado Monte Carlo** (N=4000 × 14 brazos × 2 escenarios, ~100 s,
  0 errores, 0 fallos de coherencia): **ninguna táctica domina** — la
  evidencia cruzada es que los brazos defensivos son el fondo de la
  tabla en el escenario de favorito (repliegue 0.000, marcaje −0.002,
  duty-atras −0.006, muro −0.010 pts extra) y los de instrucción
  ofensiva son el fondo en el desigual (equipo-directa +0.012,
  apoyo-espalda/duty-ataque +0.018) mientras los defensivos trepan
  (muro +0.042, mejor difG −0.97). Costes observables en todos los
  brazos: forma (extremo −1.05/p), cohesión (patron-geo 55%),
  exposición medida en goles (duty-ataque en B) o ataque cedido (muro
  −0.152 GF en A). Razón empírica≈atkMul con desvíos 0.0004-0.006 en
  ambos escenarios.
- **Hallazgos de balance documentados sin retocar el motor** (T7 es
  observabilidad): el canal duty está barato en su nicho (+4.7% ataque
  por wear 0.02 — candidato a revisión de costes si el usuario lo
  decide); el desacople geométrico no es perdedor en partido aislado
  (su precio real es la reverberación crónica); espalda rinde poco con
  los delanteros del Málaga (paceFactor honesto); la ventana de un
  partido favorece estructuralmente a las tácticas caras — limitación
  heredada de c2, vigente, con la medición de rachas encadenadas como
  trabajo posterior propuesto.
- **Auditoría determinista** (sin Monte Carlo): trampa de fuera de
  juego cobra su condicional en las dos caras (concedeMul 0.969 con
  línea alta, 1.024 sin ella); roles forzados erosionan cohesión de
  verdad (10 desviados → cohesión 95).

Verificación: los 4 smokes en verde, npm test 18/18, build y diff
--check limpios. El instrumento queda como la medida permanente de la
línea: `node tools/visual/mide-tactica-real.mjs <url> [N]`.

## T8. Higiene del árbol — **HECHA**

**Resultado:** ejecutada con las decisiones del usuario (2026-12-15,
commit `0251059`). El inventario real era de 318 entradas untracked
(~360 ficheros individuales), no 269. Decisiones tomadas por el usuario
tras presentar el análisis por categorías:

- **Borrado físico** del scratch untracked: ~279 sondas de una pasada en
  `tools/_*` / `tools/visual/_*` / duplicados `_medir_*.py`, el arte
  intermedio `tools/_drop_check/` (21 MB), `nul`, `public/_preview_nuevo.html`
  y los logs untracked de vite/harvest/smoke. OJO: los **89 scripts
  históricos trackeados** bajo `tools/_*` (utilidades i18n/parches de
  sesiones antiguas) no se tocaron — el borrado fue solo de untracked,
  construido con `git ls-files --others`.
- **`.gitignore` ampliado** con bloques comentados: `nul`, patrones de
  scratch (`tools/_*`, `tools/visual/_*`, `tools/db/_*` — no afectan a
  los trackeados históricos), logs de ruido recurrente (vite, harvest en
  curso — NO un `*.log` amplio porque hay logs `.log` trackeados que son
  evidencia deliberada), `public/_*` y la cache regenerable de 21 MB
  `medir_identidades_duplicadas_evidencia.json` (conservada en disco).
- **Commiteada evidencia pequeña** siguiendo el precedente del repo:
  `medir_cantera_vecinos_out.txt`, `inventario_sofifa_out.txt` y
  `verificar_cantera_i9_prediccion.json` (~180 KB en total).
- **Commiteadas las dos capturas baseline irreproducibles** que son
  ENTRADA de los verificadores trackeados `verificar_cantera_i8.py` /
  `verificar_cantera_i9.py` (`_baseline_youth_preregen.json` +
  `_baseline_i9_youth_flat.json`, 6.3 MB — con excepciones explícitas
  en el gitignore). El resto de baselines (~11.7 MB, solo leídos por
  scratch) quedan en disco gitignored junto a sus scripts generadores.
- **Untrackeados 6 `.pyc`** de `tools/db/__pycache__/` que estaban
  commiteados pese a la regla `__pycache__/` del gitignore (siguen en
  disco y en la historia; higiene de índice sin pérdida).

Matiz descubierto en la verificación del inventario: los docs citan los
scripts y JSONs trackeados (`medir_cantera_vecinos.py` + JSON homónimo),
no los volcados `_out.txt` — estos últimos son redundantes pero el
usuario decidió commitearlos por el precedente. Aceptación cumplida:
`git status` queda con **0 entradas** untracked.

Verificación: smoke-tacpro PASS, smoke-tactica-real 0 fallos/0 errores,
smoke-tactica-general TODO PASS, smoke-alineacion-ds 82/82, npm test
18/18, build y diff --check limpios.

---

## Fuera de alcance / decisiones abiertas

- **Receptor/remate ya viajando** queda subsumido por T1 (es su
  consumidor).
- **Tamaño tipográfico global**: el escenario fijo 1440×900 es decisión
  del proyecto; solo cabe aumentar fuentes internas del modal si el
  usuario lo pide, sin tocar el marco.
- **No repetir siempre a la estrella** (§07.10): MEDIDO en T5 — el
  umbral se supera (ataque 60.3% media, 24/48 celdas >60%; jugadas
  59.2%). Corresponde añadir penalización de concentración de
  participante en la puntuación de T4: candidata a tarea nueva (ver
  docs/TACTICA-COBERTURA.md §8, con el resto de trabajo posterior
  propuesto: niveles 4-5 sin contenido, profundidad de mecanismos,
  resolución de mark/duty/dual).
