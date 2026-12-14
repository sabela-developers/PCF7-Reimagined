# Backlog ejecutable — Segundo Entrenador y táctica

Documento de trabajo para ejecución autónoma. Cada tarea es independiente,
incluye archivos, referencia al spec y criterio de aceptación verificable.
Ordenadas por impacto; ejecutar de arriba abajo.

**Spec de referencia:** `docs/SEGUNDO-ENTRENADOR/` (01-09).
**Estado actual:** fases 1-8 implementadas y verificadas (commit 4e2d7a9).
Pizarra↔motor coherentes, asesor 100% prefijado en 10 categorías, panel de
detalle con mini-pizarra, estados guardada/descartada, no-repetición por
`analystSeen` (tope 2000, persistente por plan).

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

## T1. Patrones de jugada como suceso probabilístico del partido — spec §03.9

**Pendiente honesto:** el receptor (`toPlayerId`/`toSlot`) y el remate
(`shotX`/`shotY`) ya viajan en `tactics.pro.slots[k].arrows` pero
`league.js` no los consume — `proAdvancedView()` solo mide vectores
(dx/dy) por slot. La jugada dibujada es hoy preferencia direccional, no
patrón.

**Qué hacer:** interpretar cada paso encadenado (run→pass→shot con
receptor) como *patrón*: condición de inicio, zona objetivo,
participantes, requisito de atributo del finalizador, resultado
probabilístico. Que alimente `tacticalReport()` de forma acotada y,
calibrado, pueda producir un suceso de partido del tipo existente
(canal `run`/`lane`) — nunca gol garantizado ni coreografía rígida.
La animación de pizarra sigue siendo solo didáctica.

**Archivos:** `public/js/league.js` (`proAdvancedView`, `tacticalReport`,
narración de eventos), `public/tacpro.html` (serialización si hace
falta enriquecer el paso), `tools/visual/smoke-tactica-real.mjs` y
`tools/visual/mide-tactica-real.mjs` (medición Monte Carlo del canal
nuevo).

**Aceptación:** un plan con jugada ensayada completa produce más
sucesos del canal asociado que el control neutro en el barrido de
semillas; el efecto queda dentro de los topes documentados; la cohesión
baja erosiona la probabilidad (patrón falla honestamente, no desaparece).

## T2. Especialidades del segundo entrenador — spec §04.7

**Pendiente:** solo `analista_tactico` modula comportamiento
(`analystHasSpecialty()` en `tacpro.html` ~4122). Las otras cuatro
especialidades del juego no añaden profundidad en su área.

**Qué hacer:** mapear cada especialidad real del staff (revisar
`public/js/staffdef.js` para los ids vigentes) a su área del catálogo:
- Ofensivo → más/profundidad en Ataque, Jugadas, Asociaciones.
- Defensivo → Defensa, Dual, marcajes y coberturas.
- Preparador → Energía, costes físicos en benefit/risk.
- Desarrollo → Roles y reconversión posicional.
Sin bloquear categorías: la especialidad mejora calidad/detalle
(más candidatos, mejor evidence), nunca cierra el acceso.

**Archivos:** `public/tacpro.html` (`analystHasSpecialty` → función por
área, `buildAdvisorCatalog`, `advisorQueueLimit`), `public/js/app.js`
(puente del staff si hace falta exponer specialtyId), smoke.

**Aceptación:** con un preparador, la categoría Energía ofrece al menos
una propuesta más o evidencia más rica que con otra especialidad, a
igualdad de contexto; el resto de categorías sigue accesible.

## T3. Estados de propuesta completos — spec §04.9

**Pendiente:** existen nueva/guardada/aplicada/descartada. Faltan:
- **Mostrada** registrada como estado propio (hoy `analystSeen` mezcla
  "vista en cola" con "rechazada implícita").
- **Rechazada por incompatibilidad**: cuando el contexto cambia y una
  propuesta guardada deja de tener sentido, debe marcarse como tal con
  explicación, no reaparecer ni aplicarse en silencio.
- Regla de repetición con cambio de contexto: una descartada puede
  volver solo si la firma de contexto cambió materialmente (spec §09:
  "salvo que cambie materialmente el contexto").

**Archivos:** `public/tacpro.html` (`analystSaved`, `analystDismissed`,
`fillAdvisorQueue`, firma de contexto por propuesta — hoy
`contextKey` global por tema).

**Aceptación:** guardar una propuesta, cambiar el rol del jugador clave
y reabrir: la guardada aparece como inaplicable con motivo; una
descartada solo vuelve si el contexto relevante cambió.

## T4. Puntuación explicable de propuestas — spec §07.7

**Pendiente:** las tarjetas tienen evidence/benefit/risk/motor en texto,
pero no hay desglose de puntuación. El spec pide que la selección sea
explicable con criterios internos (relevancia, encaje de atributos,
encaje posicional, beneficio, coste físico, riesgo, confianza del dato,
complejidad, diversidad).

**Qué hacer:** dotar a `advisorCard` de un `score` con desglose
(`{relevance, fit, position, benefit, cost, risk, confidence, complexity,
diversity}`), usarlo para ordenar la cola en vez del orden de
generación, y mostrar el desglose top-3 en el panel de detalle como
texto breve ("Encaje alto · coste físico medio · confianza plena").

**Archivos:** `public/tacpro.html` (`advisorCard`, `fillAdvisorQueue`,
panel `#analyst-detail`).

**Aceptación:** dos propuestas del mismo tema con distinto orden se
explican por el desglose visible; ninguna propuesta incompatible (sin
jugadores válidos) supera a una compatible.

## T5. Cobertura del catálogo — spec §07.11 (objetivo 100/celda)

**Pendiente:** no existe medición de cuántas combinaciones válidas y
distintas produce el catálogo por celda nivel × perfil × familia.

**Qué hacer:** harness de auditoría (script `tools/`) que itere
nivel 0-5 × temas × contextos de plantilla variados (formaciones 3/4
defensas, presión alta/baja, con y sin datos de rival), invoque el
catálogo vía `PCFPRO` y cuente combinaciones válidas deduplicadas por
firma. Registrar déficits por celda sin inflar el contador.

**Archivos:** nuevo `tools/visual/audita-asesor.mjs` (o similar),
`public/tacpro.html` (exponer catálogo crudo si hace falta en `PCFPRO`).

**Aceptación:** el informe muestra por celda nº de combinaciones
distintas por mecanismo real (no por renombrado — spec §07.8);
deficits documentados en el propio output.

## T6. Alternativas conservadora/equilibrada/agresiva — spec §07.9

**Pendiente parcial:** existe el patrón `{v:"min"/"eq"/"max"}` en al
menos un generador (~línea 5137 de `tacpro.html`). Auditar que toda
propuesta aplicable a gradiente lo ofrezca y que no se fuercen tres
cuando solo hay una válida.

**Aceptación:** en Ataque/Defensa/Jugadas, cuando existen variantes de
intensidad reales se muestran comparables; cuando solo hay una opción
sensata no aparecen alternativas fabricadas.

## T7. Observabilidad agregada y balance — spec §03.11

**Pendiente parcial:** `instr` existe en `tacticalReport()`;
`mide-tactica-real.mjs` mide brazos fijos. Falta extender la medición a
los canales nuevos (marcaje con objetivo, repliegue, duty/support,
patrón de jugada de T1) y confirmar que ninguna táctica domina a todas.

**Aceptación:** tabla Monte Carlo con brazos incluyendo las
instrucciones nuevas; ningún brazo gana siempre; costes observables.

## T8. Higiene del árbol

269 archivos untracked acumulados (`tools/_*`, `_probe*`, `_shot*`,
`nul`, `*.err`, `*_out.txt`, `_preview_nuevo.html`, baselines/JSONs de
medición). Decidir con el usuario: añadir patrón a `.gitignore`
(`tools/_*`, `public/_*`, `nul`, `*.err`, `*_out.txt`) o borrarlos.
No hacer push de ninguno.

---

## Fuera de alcance / decisiones abiertas

- **Receptor/remate ya viajando** queda subsumido por T1 (es su
  consumidor).
- **Tamaño tipográfico global**: el escenario fijo 1440×900 es decisión
  del proyecto; solo cabe aumentar fuentes internas del modal si el
  usuario lo pide, sin tocar el marco.
- **No repetir siempre a la estrella** (§07.10): verificar en T5 que la
  medición muestra variedad de participantes; si una celda repite al
  mismo jugador en >60% de propuestas, añadir penalización de
  diversidad en T4.
