# TRASPLANTE DE TÁCTICAS — paso 3c: persistencia de vuelta y migración al modelo rico

Documento de diseño escrito ANTES del código (regla de la línea). La decisión
de migrar el modelo de verdad HACIA el modelo rico de la página está ya
aceptada por el usuario (relevo tarde II/X: roles editables por jugador,
posiciones ataque/defensa separadas, slots completos). Aquí se fija la forma
exacta, la convivencia durante la migración, la compatibilidad con saves
vivos y el plan de verificación. 2026-12-11 (tarde XI).

---

## 1. INVENTARIO DE LOS DOS MODELOS (verificado leyendo el código)

### 1.1 Lo que `tacticalReport()` de league.js consume hoy (`tactics.advanced`)

| canal | forma | coeficientes medidos (TACTICA-PARIDAD §7-8) |
|---|---|---|
| `line` (−2..+2) | slider posicional | ±0.017/0.018 en atkMul/concedeMul + desgaste |
| `compact` (−2..+2) | slider posicional | ±0.010/0.015 |
| `width` (−2..+2) | slider posicional | modulado por focus (±0.018/0.008) y +0.006 en concede |
| `focus` (0..2) | PROYECCIÓN de lanes, nunca diverge | selecciona el peso de width |
| `lanes` [bool×3] | carriles de la pizarra vieja | vía focus |
| `ball` {POR,DEF,MED,DEL: 0..3} | seguimiento del balón por línea | pressing: ±0.018 atk / ±0.065 concede + desgaste |
| `runs.attack/defense` {slot→{dx,dy}} | vectores por slot de sistema | **0.110 atk / 0.085 concede (tras c3)**, cruzados −0.032/−0.018, caos −0.050/+0.045, desgaste |
| `marking` {slot→0/1/2} | zonal/apoyo/individual por slot | ±0.025 atk / ±0.060 concede + desgaste |

Además en la raíz de `tactics` (no en advanced): `style` (0..2),
`pressure` (0..4), `mentality` (−2..+2) — los sliders clásicos que el
informe NO lee directamente (pressure sí entraba vía siembra de la página).

Y `tactics.plans[3]` archiva por plan: formation, style, pressure,
mentality, advanced entero y **xi** (el XI manual es parte de la identidad
del plan — feature de la línea anterior, hoy sin UI alcanzable que la
invoque: `tac-plan` solo existía en tacticasClasica/tacsim).

### 1.2 El modelo rico de la página (`state` de tacpro.html, verificado)

- `state.players[11]` — fichas con `role` EDITABLE por jugador (14 roles
  ROLES con staminaDrain propio), posCode/posGroup, naturalZone, stats.
  Los roles son globales a los tres planes (la página no los multiplica
  por slot).
- `state.slots[3]` — uno por PLAN A/B/C, cada uno con:
  `formation` (etiqueta), `attackPos[11]{x,y}`, `defensePos[11]{x,y}`
  (¡posiciones separadas por fase! — el modelo viejo no tiene esto),
  `pressureLineX` (0.24..0.72 continuo), `attackLanes[3]`,
  `arrows[]` tipadas: `arrow_run`/`arrow_cut` (ofensivas, destino
  toX/toY), `arrow_back` (repliegue), `arrow_mark` (marcaje al hombre con
  `targetOpponentId`). Las flechas se guardan por `playerId` local 1-11 —
  que en nuestra siembra es el índice del slot de sistema +1.
- `state.activeSlot` — el plan visible.
- El puente 3b siembra `win.__pcfRealIds`: id local → id real del pack.
- Herramientas de edición: arrastre de chapas (re-posiciona en la fase
  visible), arrastre de la línea de presión (mueve el bloque entero),
  trazo de flechas desde chapa, toggle de carriles con clic en vacío,
  desplegable de formación (resetea posiciones al preset), borrado de
  flechas, selector de rol por jugador, conmutador de plan A/B/C.

### 1.3 Correspondencia y huecos

| modelo rico | modelo viejo | veredicto |
|---|---|---|
| attackPos/defensePos por slot | NO EXISTE (solo formación estática) | el rico cubre y supera: migrar |
| flechas tipadas por chapa | runs.attack/defense vectoriales por slot | el rico es más expresivo: migrar con traducción |
| pressureLineX continuo | `pressure` 0..4 (raíz) + `ball` por línea | pressureLineX ↔ pressure es natural (ya se usa en 3b); **`ball` no tiene equivalente** |
| attackLanes | lanes/focus | equivalente directo: migrar |
| arrow_mark con objetivo | marking 0/1/2 por slot | el rico es más fino: migrar (marcaje individual emergente por jugador) |
| roles editables por jugador | NO EXISTE | canal nuevo: migrar (slice 3 al informe) |
| — | `width`/`compact` sliders | **el rico no los tiene**: se derivan de la geometría dibujada o mueren (ver §3) |
| — | `style`/`mentality` sliders | el rico no los tiene ni los expresa: decisión en §3 |
| — | xi por plan | el rico tiene plantilla única global: decisión en §3 |

---

## 2. FORMA EXACTA DEL ESTADO NUEVO: `tactics.pro`

Se guarda dentro de `S.tactics` (viaja con el save por serialización
entera de `S`; no requiere subir VERSION — migración perezosa por
ausencia). Estructura:

```js
tactics.pro = {
  v: 1,                 // versión del bloque, por futuras migraciones
  activeSlot: 0,        // plan visible en la página al volcar (0/1/2)
  roles: {              // rol elegido por el míster, POR JUGADOR real
    [playerId]: 'CAR'   // clave = id real del pack (string); solo roles
                        // distintos del inferido se persisten? NO: se
                        // persisten TODOS los roles visibles — ver §4.3
  },
  slots: [              // índice = plan A/B/C — correspondencia exacta
    {
      formation: '4-4-2',        // etiqueta de la página (o la real del
                                 // juego si es ajena a sus presets)
      attackPos:  [{x,y}×11],    // coords horizontal normalizado de la
      defensePos: [{x,y}×11],    // página — VERBATIM, sin conversión
      pressureLineX: 0.48,
      attackLanes: [bool,bool,bool],
      arrows: [
        { slot: 7, type: 'arrow_run',  toX, toY },   // slot = índice del
        { slot: 4, type: 'arrow_back', toX, toY },   // sistema 0..10
        { slot: 5, type: 'arrow_mark', opp: 7 }      // opp = slot rival 0..10
      ]
    }, … ×3
  ],
  formSig: '4-4-2 Rombo'         // formación estructural del manager en el
                                 // momento del vuelco (coherencia §4.5)
}
```

Decisiones de clave, tomadas y justificadas:

1. **Las flechas se guardan por SLOT del sistema (0..10), no por dorsal.**
   Es la filosofía ya documentada del modelo viejo («las instrucciones son
   de la posición, no de la persona») y es la única clave coherente con
   las posiciones, que son arrays por slot. El id local de la página es
   slot+1 por construcción de la siembra, así que la traducción es trivial
   y sin pérdida. Si el míster vende al extremo, su recambio hereda el
   desmarque dibujado en esa demarcación — como en el modelo viejo.
2. **El marcaje se guarda por SLOT RIVAL (0..10), no por jugador rival.**
   El rival cambia cada semana; el objetivo concreto (`targetOpponentId`
   101+i) solo existe en partido. La semántica honesta persistida es
   «marca al que ocupe esa demarcación del espejo rival» — y la regla de
   oro se cumple: cerrar y abrir muestra el marcaje donde se dejó.
   (Semántica vieja equivalente: el marking por slot defensivo tampoco
   nombraba objetivo.)
3. **Los roles se guardan por ID REAL de jugador.** El rol en la página
   vive en la ficha de la persona (selector en su fila) — es una
   declaración sobre cómo juega ESE futbolista («Figo es Extremo
   Abierto»), no sobre la casilla. Si se vende, la entrada queda dormida
   en el mapa (coste ínfimo; no se poda en esta pieza). Los recambios
   nacen con el rol inferido de sus params, como hasta ahora.
4. **Posiciones/presión/carriles/flechas VERBATIM en coordenadas de la
   página.** No se traduce nada al guardar ni al resembrar — el modelo
   rico ES el formato de verdad. La traducción a efectos es asunto del
   motor (slice 2) y se hace leyendo este formato, no deformándolo.
5. **`formSig`**: firma ligera del contexto estructural al volcar —
   necesaria para la regla de coherencia de §4.5, no para el motor. No hay
   firma del once: los cambios de personal no invalidan nada (las
   posiciones y flechas son por slot y las hereda el ocupante nuevo; los
   roles se reconsultan por id real), así que no hace falta.

---

## 3. QUÉ SE MIGRA, QUÉ SE DERIVA Y QUÉ MUERE (decisión con criterio)

Migración honesta, canal a canal:

1. **MIGRAN con representación superior** (el rico los expresa mejor):
   - flechas por jugador con tipo → `pro.slots[k].arrows` (sustituye a
     `runs.attack/defense`: run/cut son desmarques, back es repliegue;
     la traducción vectorial la hará el motor en slice 2);
   - presión por línea real → `pressureLineX` (más fino que 0..4);
   - carriles → `attackLanes` (idéntico);
   - marcaje → `arrow_mark` individual emergente (sustituye al marking
     0/1/2: quien tiene marcaje al hombre va individual; el resto, zonal.
     El «apoyo» intermedio muere como ajuste global — el dibujo es más
     fino que esa escala);
   - posiciones ataque/defensa separadas → el canal completamente nuevo.
2. **SE DERIVAN de la geometría dibujada** (el slider muere, la forma
   habla — decisión de diseño, documentada para el usuario):
   - `width` ← dispersión vertical (eje y) de attackPos: abrir el campo
     ya no es un slider, es literalmente separar las chapas a las bandas;
   - `compact` ← distancia entre líneas en defensePos (verticalidad x);
   - `line` ← altura media del bloque en defensePos + pressureLineX.
   Estas derivaciones son slice 2 (el informe las calcula al leer pro);
   aquí solo queda fijado que los sliders NO sobreviven como controles:
   ninguna UI alcanzable los edita ya, y congelarlos sería mentira.
3. **MUEREN documentadamente** (ni representación ni derivación honesta):
   - `ball` {POR/DEF/MED/DEL} — el seguimiento por línea no existe en el
     modelo rico; su canal de presión lo absorbe `pressureLineX` (slice 2
     fija coeficientes; la presión alta aprieta a todas las líneas);
   - `style`/`mentality` (raíz) — la página no los expresa. NO mueren aún
     en slice 1 porque el motor los sigue teniendo congelados; su
     destino final se decide en slice 2 (candidato honesto: quedan
     absorbidos por la geometría — mentalidad ≈ altura de bloque,
     estilo ≈ longitud de las flechas — y desaparecen del informe).
4. **La cohesión cosmética** — PREGUNTA PENDIENTE DEL USUARIO, sigue sin
   respuesta y NO se decide aquí (queda anotada en PENDIENTE-PANTALLAS).
5. **El xi por plan queda DORMIDO** (ni se usa ni se destruye en esta
   migración): la página tiene plantilla única global y es hoy la única
   UI de planes. switchPlan() y el archivo/restauración de xi quedan sin
   invocador alcanzable. Decisión explícita de esta pieza: conmutar PLAN
   A/B/C en la página cambia el DIBUJO al mando, NO el personal — el once
   se edita en Alineación como siempre. Es la consecuencia directa de la
   migración aceptada al modelo rico (la página no concibe xi por plan);
   si el usuario echa de menos el xi por plan, la vía honesta sería
   enseñárselo a la página (trabajo aparte, no asumido).

---

## 4. CORTE EN SLICES JUGABLES

### Slice 1 (ESTA TANDA) — persistencia de vuelta, sin tocar el motor

**Alcance exacto:**
- Vuelco página→estado: lectura del state del iframe y escritura en
  `S.tactics.pro` con la forma de §2.
- Re-siembra desde pro cuando existe — REGLA DE ORO: cerrar Tácticas y
  volver a abrirla muestra exactamente el dibujo que el míster dejó
  (posiciones, flechas, presión, carriles, roles, plan activo).
- Persistencia en save/load por serialización entera (migración perezosa:
  saves sin pro arrancan como hasta ahora — siembra derivada del modelo
  viejo — y pro nace al primer vuelco).
- **NO se toca tacticalReport() ni el partido.** El motor sigue leyendo
  `tactics.advanced` congelado — divergencia honesta y declarada durante
  la migración (ya existía desde 3b: nada editaba advanced).

**Mecánica del vuelco** (decidida tras descartar alternativas):
- Detección de edición por **digest**: JSON compacto del estado
  serializable de la página (slots+roles+activeSlot). Son ~3 KB — coste
  despreciable. Se descarta el enganche de funciones por frágil (la
  superficie de mutación son 8+ entry points, algunos de alta frecuencia)
  y porque renderSquadUI — candidato obvio a envolver — también lo llama
  la propia siembra, lo que marcaría ediciones falsas.
- Un **intervalo de 500 ms** mientras la pantalla vive compara el digest
  de la página con el del último vuelco; al divergir, vuelca a
  `S.tactics.pro` y actualiza la referencia. La siembra fija la
  referencia inicial — sembrar NUNCA cuenta como edición (el fingerprint
  de unsavedProgress no se ensucia por mirar la pizarra).
- **Volcado al destruir**: refresh() y showScreen() rehacen el innerHTML
  sin avisar — antes de reemplazarlo, si hay iframe de la página vivo se
  vuelca en el mismo gesto. closeScreen() no destruye el documento (solo
  oculta), así que el intervalo sigue cubriéndolo; al reabrir, showScreen
  vuelve a sembrar desde pro.
- La escritura muta S.tactics → unsavedProgress() la detecta y el aviso
  de «progreso sin grabar» ya cubre el dibujo, como manda la honestidad
  del manager (dibujar ES progreso). Grabar liga lo lleva a localStorage
  sin tocar una línea del mecanismo de save.
- El sync `pro.activeSlot` → `tactics.activePlan` se escribe también
  (barato y mantiene coherente el modelo viejo de cara al slice 2), pero
  SIN ejecutar la lógica de switchPlan (no hay intercambio de xi ni de
  formación — ver §3.5).

**Regla de coherencia con cambios estructurales externos (§4.5):**
- Cambios de PERSONAL en Alineación: no invalidan nada — las posiciones
  y flechas son por slot y las hereda el ocupante nuevo; los roles se
  reconsultan por id real al sembrar; la ficha visible se resiembra siempre
  viva (nombres/medias/forma).
- Cambio de FORMACIÓN en Alineación (formationButtons sigue vivo allí):
  `setFormation` rehace el xi con autoPick y la estructura de slots
  cambia de sentido. Regla: si `formSig` diverge de `S.formation` al
  sembrar, el plan ACTIVO re-deriva sus posiciones de la formación nueva
  (la misma conversión de 3b) y conserva flechas/presión/carriles —
  exactamente lo que la propia página hace cuando cambias su desplegable
  (reset posicional, resto intacto). Los planes no activos conservan su
  dibujo entero (tienen su propia etiqueta de formación). Se actualiza
  `formSig` en el siguiente vuelco.
- Esta regla es simple, visible y honesta; el refinamiento («traducir el
  dibujo a la estructura nueva jugador a jugador») se descarta por
  inespecficiable sin decisiones de IA posicional que no competen.

### Slice 2 (siguiente tanda) — el motor lee el modelo rico

`tacticalReport()` migra a leer `tactics.pro` del plan activo:
- attackRuns/defenseRuns ← flechas tipadas traducidas a vector vertical
  (run/cut pesan en ataque con su dirección; back en defensa; el tipo
  modula: cut es más corto pero más seguro — propuesta a medir);
- pressing ← pressureLineX continuo (reemplaza pressure+ball);
- width/compact/line ← derivados de la geometría (§3.2);
- marking ← presencia de arrow_mark por slot;
- caos/desgaste ← mismas magnitudes sobre los vectores traducidos.
Verificación obligada: re-medición con mide-tactica-real.mjs adaptado,
paridad de efectos documentada (los multiplicadores deben reproducir los
brazos medidos en c3 cuando el dibujo es equivalente) y saves vivos con
dibujo viejo migrados perezosamente (traducción advanced→pro al primer
vuelco — la siembra 3b YA es esa traducción leyendo advanced).

### Slice 3 (posterior) — los roles entran al informe

El rol elegido modula el desgaste por jugador (staminaDrain del catálogo)
y la afinidad posicional (jugar fuera de zona ya penaliza en la página —
llevar ese coste al informe). Además el destino de style/mentality se
cierra aquí. Con medición propia.

### Slice 4 — retirada

tacticasClasica/tacsim/advanced mueren cuando 2+3 estén verificados.
`PCF.tacsim.roleOf` se conserva (la usa la inferencia de roles).

---

## 5. VERIFICACIÓN DEL SLICE 1

Extensión de `tools/visual/smoke-tacpro.mjs` (mismo harness, nueva sección):
1. Arranque Málaga→Madrid 2000/01 como hasta ahora — la siembra inicial
   sigue siendo la verdad del manager (control de regresión íntegro).
2. Edición dentro del iframe: mover una chapa (programático sobre el
   state + renderSquadUI, y drag real de puntero si es factible en
   canvas), trazar una flecha, mover la línea de presión, iluminar un
   carril, cambiar un rol y conmutar de plan.
3. Espera del intervalo → aserción: `S.tactics.pro` existe en el padre
   con los valores editados (lectura por PCF.league.state).
4. Salir a Tiradores y volver → la página resembrada muestra EXACTAMENTE
   el dibujo editado (posición movida, flecha, presión, carril, rol,
   plan activo) — regla de oro.
5. Grabar liga, recargar la página entera del navegador y cargar la
   liga → el dibujo sigue exacto.
6. Control de no-regresión: abrir Tácticas sin editar NADA no ensucia
   unsavedProgress (sembrar no es progreso).
7. npm test 18/18 y npm run build.

---

## 6. LIMITACIONES HONESTAS DEL SLICE 1 (se dirán en el relevo)

- La divergencia motor↔pizarra PERSISTE y se agranda visiblemente: el
  dibujo ya se conserva pero el partido aún consume `tactics.advanced`
  congelado. Es la ventana de migración documentada; slice 2 la cierra.
  No es una regresión — antes de 3c el dibujo se perdía Y el motor
  estaba congelado; ahora el dibujo se conserva y el motor sigue igual.
- El marcaje al hombre persiste contra el SLOT rival, no contra el
  jugador concreto (que cambia cada semana): «marca al mediapunta» y no
  «marca a Valerón» — consecuencia honesta del calendario vivo.
- Los roles de jugadores cedidos/vendidos quedan dormidos en el mapa.
- La página sigue siendo español-fija (deuda aceptada del trasplante).

---

## 7. SLICE 2 — ESPECIFICACIÓN DEL CONSUMO (implementada 2026-12-11 tarde XII)

Esta sección es el §5 referido por el relevo: la forma exacta en que
`tacticalReport()` migra al modelo rico. Escrita en la misma tanda que el
código porque fija decisiones de calibración que el diseño original dejaba
como propuesta — todas medidas y justificadas abajo.

### 7.1 Arquitectura: vista traducida, agregación intacta

La migración NO reescribe la agregación de canales ni un solo coeficiente
de los medidos en TACTICA-PARIDAD §§7-8. Lo nuevo es `proAdvancedView()`
en league.js: lee el slot ACTIVO de `tactics.pro` y lo traduce a un objeto
con la MISMA forma semántica que el viejo `advanced` (width/line/compact/
focus/lanes/ball/runs/marking). `tacticalReport()` arranca con
`proAdvancedView() || advanced()` — el resto del informe, los multiplicadores,
los clamps (atk 0.86-1.15, concede 0.84-1.18, wear ≤1.3), el wear, la cohesión,
la descomposición de Poisson, la crónica causal y `_influence` no se tocan.
La paridad es estructural por construcción: mismos rangos de entrada,
mismos coeficientes, mismos topes.

Fallback honesto: sin `pro` válido (save legado, carrera que nunca abrió
la pizarra) el informe lee `tactics.advanced` exactamente como antes —
verificado en harness con cirugía vieja moviendo el informe y con la
precedencia comprobada al revés (advanced contradictorio ignorado cuando
hay pro).

### 7.2 Traducción canal a canal (todas las decisiones, con números)

| canal rico | traducción | calibración |
|---|---|---|
| arrow_run/cut en slot i | runs.attack[i] = rotación inversa de la siembra (dx=dyh·100, dy=−dxh·100), origen en attackPos[i] | contribución firmada capada ±24/eje en la agregación, como siempre |
| arrow_back en slot i | runs.defense[i], mismo vector, origen en defensePos[i] | idem |
| arrow_mark en slot i | marking[i] = 2 (individual) | reproduce exactamente el viejo modo 2 — incluido el delta ×2 en delanteros, semántica heredada |
| pressureLineX | pressNorm=(x−0.48)/0.24 ∈ [−1,1]; pressDelta = pressNorm si positivo, ×0.5 si negativo; bf uniforme = 1+2·pressDelta ∈ [0,3] | anclaje exacto: 0.48≡bf1 neutro, 0.24≡bf0, 0.72≡bf3 — los extremos y el cero del viejo ball{} se reproducen clavados |
| attackLanes | focus = focusForLanes(lanes), misma proyección de siempre | idéntica |
| attackPos | width = Δstd(y) del ataque (indices 1-10) ÷ 0.03, clamp ±2 | base = la propia formación del plan: el dibujo recién sembrado mide EXACTAMENTE 0 — el neutro es construcción, no esperanza |
| defensePos | compact = Δstd(x) de la defensa ÷ 0.03; line = Δmean(x) ÷ 0.08 + pressNorm, clamp ±2 | idem |

Calibración medida sobre las 12 formaciones del juego (sonda, 2026-12-11):
la dispersión natural de anchura en ataque es 0.196-0.263 (media 0.238),
la de profundidad defensiva 0.107-0.156 (media 0.129) y la altura media
del bloque 0.280-0.340 (media 0.309). Una unidad de slider equivale a
±0.03 de dispersión (abrir las bandas con dos extremos pegados a la cal
lo cubre; un temblor de ratón no) y ±0.08 de altura media de bloque
(arrastrar el bloque entero medio campo es el ±2 — gesto máximo, no casual).

Decisiones de borde, tomadas y documentadas:

1. **Arrastrar la presión en la página YA mueve el bloque entero ×0.78**
   (leído en tacpro.html): la altura del bloque y la línea de presión no
   son independientes en la realidad del dibujo. Por eso `line` suma las
   dos — es la lectura honesta del compromiso de altura, y el precio de
   la exposición (line alto → concedeMul sube) se cobra aunque la presión
   proteja por su canal. La tensión presión/exposición del viejo modelo
   sobrevive intacta.
2. **Las magnitudes de flecha NO se clampan a ±30** como hacía la
   escritura vieja: la contribución firmada sigue capada a ±24 por eje en
   la agregación, así que alargar una flecha más allá del útil solo compra
   caos — el autolímite del minmaxeo medido en c2, ahora con la longitud
   real del trazo.
3. **run y cut no se diferencian en efecto** (el «cut más corto pero más
   seguro» del diseño era propuesta a medir, no mandato): la diagonal ya
   rinde menos ataque por su menor componente frontal y paga el mismo
   caos por magnitud — diferenciación emergente suficiente en este slice.
   Queda como refinamiento medible si se echa en falta.
4. **Una flecha por jugador** (restricción dura de la página): desmarque,
   repliegue y marcaje compiten por la misma instrucción. Consecuencia
   medida: el caos máximo baja respecto al viejo doble vector (cohesión
   del dibujo salvaje ~70-77 en vez de 55) y el marcaje deja de ser un
   añadido gratis — es una elección con coste de oportunidad real. El
   desgaste máximo se alcanza igual (wear 1.3 en el extremo).
5. **`tactics.pressure` raíz se sincroniza en el vuelco** (app.js
   dumpTacPro) con la inversa exacta de la siembra (0.24..0.72 → 0..4,
   neutro 0.48≡2). Justificación: tarjetas, desgaste base y fuerza leen
   ese slider y ya no existe UI que lo edite — dejarlo congelado sería un
   canal invisible y mentiroso. La línea de presión de la pizarra ES el
   slider ahora. OJO: las cirugías de harness que escriben pro directo no
   pasan por el vuelco — miden como c2/c3 con presión raíz constante, que
   es lo comparable.
6. **`ball`{POR/DEF/MED/DEL} muere absorbido** como decidió §3.3: la
   presión selectiva por línea no existe en el modelo rico; su efecto lo
   hereda pressureLineX uniforme. Los coeficientes del canal pressing
   (0.018 atk / 0.065 concede) no se tocan.
7. **`style`/`mentality` quedan congelados** en este slice (neutros en la
   práctica total de carreras nuevas: 0/1 no mueven nada). No se absorben
   a la geometría todavía: hacerlo añadiría un canal de ±16% no medido —
   la amplificación que c2 descartó. Su destino final pertenece al slice 3
   junto a los roles, con medición propia si se reactivan. Anotado como
   deuda conocida para saves pre-trasplante con valores no neutros (caso
   marginal: la UI que los movía murió a los días de nacer).

### 7.3 Verificación del slice 2 (resultados de ESTA tanda)

Sonda inicial sobre el banco Málaga 2000/01 (valores del informe):

| dibujo | atkMul | concedeMul | wear | cohesión |
|---|---|---|---|---|
| sembrado sin tocar | **1.000 exacto** | **1.000 exacto** | 0 | 100 |
| extremo coherente pro | 1.122 | 0.933 | 1.27 | 77 |
| fallback sin pro | advanced exacto | — | — | — |

La propiedad rectora: **un dibujo recién sembrado sin tocar produce el
informe neutro exacto** — la migración no regala ni quita nada por sí
misma; solo el dibujo del míster mueve la aguja, como mandaba c1.

Re-medición Monte Carlo con `mide-tactica-real.mjs` adaptado al banco pro
(Málaga-Zaragoza J1, cirugía save/load directa sobre tactics.pro, N=1000
por brazo, mismas series de semillas; 0 errores JS, 0 fallos de coherencia)
contra la tabla c3 de TACTICA-PARIDAD §8.1:

| brazo | atkMul pro (c3) | GF extra pro (c3) | firma of. pro (c3) | firma def. pro (c3) | concedeMul pro (c3) |
|---|---|---|---|---|---|
| control | 1.000 (1.000) | 0 (0) | 0% (0%) | 0% (0%) | 1.000 (1.000) |
| moderado | 1.063 (1.064) | +0.160±0.071 z=2.2 (+0.182±0.037) | 14.8% (16.0%) | 0.6% | 0.993 (0.994) |
| extremo | 1.122 (1.127) | +0.283±0.072 z=3.9 (+0.348±0.038) | 26.4% (29.6%) | 1.0% | 0.988 (0.950) |
| muro | 0.944 (0.930) | −0.150±0.069 z=−2.2 (−0.187) | 0% (0%) | 7.1% (8.8%) | 0.897 (0.840 clamp) |

(Reproducida dos veces con variación menor de arranque — los multiplicadores
del informe son deterministas e idénticos en ambas pasadas; las medias de
goles oscilan ±0.02 por el sorteo inicial de forma/moral, como ya se
documentó en c2.)

Lectura de paridad (el criterio era orden de magnitud por canal, no copia
literal — la superficie expresiva cambió):

- **Moderado y extremo reproducen el efecto ofensivo de c3 casi al
  decimal**: atkMul 1.063/1.122 contra 1.064/1.127 medidos antes del
  trasplante. Las flechas dibujadas siguen siendo el canal interactivo
  principal exactamente como dejó c3 calibrado — no hay amplificación ni
  rebaja encubierta.
- **El extremo defiende menos que en c3** (0.988 vs 0.950): es la
  consecuencia honesta de una flecha por jugador — ya no se puede sumar
  repliegue + marcaje individual + desmarque en la misma casilla; el
  dibujo extremo coherente elige. La exposición del bloque alto (line
  positivo vía pressNorm) cobra su precio en concedeMul como siempre.
- **El muro no llega al clamp 0.84** (0.897): mismo motivo expresivo.
  Su firma defensiva 6.4% sigue siendo el canal dominante contra rivales
  flojos y su coste ofensivo (−0.14 goles, z=−2.0) es del mismo orden
  que en c3. NUEVA lectura honesta: el muro coherente del modelo rico
  (bloque bajo + poca presión) desgasta MUCHO menos que el viejo
  (wear 0.41 vs 1.30) — el viejo muro era incoherente (presión máxima
  con línea atrasada) y lo pagaba; el nuevo no se contradice y no paga
  lo que no hace. Es mejor modelo, no amplificación: su efecto defensivo
  es MENOR que el del viejo muro, no mayor.
- **El coste de forma es EXACTAMENTE el teórico en los cuatro brazos**
  (wear × 0.85: moderado −0.51, extremo −1.10, muro −0.35 medidos): el
  canal de desgaste no se tocó.
- Validación interna ratio≈atkMul dentro de tolerancia (desvíos 0.004-
  0.014 < 0.05) y control neutro con 0 firmas en 1000 partidos.

Verificación causal end-to-end con `smoke-tactica-real.mjs` adaptado a la
vía pro (cirugía directa sobre tactics.pro, nunca la UI clásica muerta):
control negativo neutro 30/30 sin teatro; fallback advanced verificado en
save sin pro; precedencia pro verificada con advanced contradictorio;
semilla save/load; partido real por la vía UI con gol de amplitud firmado
(Valdés 36') + repliegue con actor correcto (Movilla 72'); Pichichi =
marcador; línea factual al 90'; persistencia tras grabar/recargar/cargar;
save sin metadatos transitorios. Regresión íntegra de smoke-tacpro.mjs
(la pizarra no cambia en este slice), npm test 18/18, npm run build ok.

### 7.4 Lo que NO es el slice 2

- Los roles editables por jugador NO entran al informe — slice 3, con su
  medición propia. El modelo los persiste pero hoy son cosméticos en el
  partido real (igual que en la página solo afinan la simulación).
- La afinidad posicional (jugar fuera de zona) tampoco entra — misma tanda
  que los roles.
- tacticasClasica/tacsim/advanced no se retiran todavía: el fallback los
  necesita vivos para saves no migrados. La retirada es el paso 4 y exige
  antes decidir la migración forzosa o la convivencia permanente.
- La pregunta de la cohesión cosmética SIGUE SIN RESPUESTA del usuario —
  no se decide aquí (anotada en PENDIENTE-PANTALLAS).

---

## 8. SLICE 3 — DISEÑO DE LOS ROLES EN EL PARTIDO REAL (2026-12-11 tarde XIII, escrito ANTES del código)

Especificación del último contenido del trasplante antes de la retirada.
Lecturas previas obligadas y verificadas: catálogo ROLES de tacpro.html
(14 roles, staminaDrain 0.18-1.32), getEffectiveRating/updateTacticalMetricsAndAdvice
de la página, la inferencia de tacsim.js, la persistencia de slice 1 en app.js,
tacticalReport() y afterMatch() enteros de league.js, los dos harnesses de
regresión y la curva de afinidad contra las 12 formaciones del juego.

### 8.1 Lo que la página hace hoy con los roles (inventario verificado)

- staminaDrain por rol modula el desgaste INDIVIDUAL en su simulación:
  drain·pressureFactor·0.34 por tick — absoluto, no normalizado (un equipo
  de todoterrenos se funde de verdad).
- roleBonus en la media efectiva: keyStats del rol ≥84 → +2, ≥76 → 0,
  si no −3. Es un ajuste de afinidad jugador↔rol en la simulación.
- afinidad posicional: penalización de media por distancia entre la zona
  natural del jugador y la posición dibujada (verde/amarillo/rojo).
- Sinergias del segundo entrenador conscientes de roles (hasOpenWinger+
  hasTargetMan, hasFalse9+hasInsideForward, portero líbero con presión
  alta, marcaje de la estrella rival) y badge coloreado por afinidad:
  YA VIVEN EN LA PÁGINA TRASPLANTADA — la cola residual de TACTICA-PARIDAD
  §4 en esos dos puntos queda cerrada por el propio trasplante, no hay
  nada que portar. Lo que falta es exclusivamente el efecto REAL en el
  motor de partido.

### 8.2 La restricción dura: paridad de los escalares del informe

tacticalReport() queda INTACTO en sus salidas medidas (atkMul, concedeMul,
wear, cohesion, chaos y descomposiciones): ni un coeficiente, ni un clamp,
ni una fuente nueva en los canales agregados. Razón estructural: el wear
del informe es un escalar DE EQUIPO y los roles son una propiedad DE
JUGADOR — plegar los roles al escalar o bien redistribuye deshonestamente
(normalizar por la media del once convierte el esfuerzo en suma cero: un
equipo de corredores pagaría lo mismo que uno de estáticos, contradiciendo
el modelo absoluto de la página) o bien rompe la paridad medida sin ganar
nada que la distribución individual no haga mejor. «Los roles entran al
informe» se lee con honestidad como lo que dice §7.4: dejan de ser
cosméticos en el partido real. Los harnesses mide-tactica-real y
smoke-tactica-real, cuyos brazos no tocan roles, quedan como control de
regresión EXACTO del equilibrio base: los multiplicadores impresos deben
reproducir la tabla de §7.3 al decimal.

### 8.3 Canal 1 — desgaste por rol en afterMatch (individual, acotado, medido)

Modelo: el coste de forma del titular tiene hoy dos componentes — el base
fisiológico (2 + pressure·0.75, igual para todos) y el desgaste TÁCTICO
(advWear·0.85, el extra que exige el dibujo). El rol modula SOLO el
componente táctico, nunca el base:

  formLoss_i = (base + advWear·0.85·roleMul_i)·efFactor

  roleMul_i = staminaDrain(rol efectivo_i) / 0.9

Decisiones con números:

1. **Solo el componente táctico.** El base es el coste fisiológico de
   competir (concentración, impactos, desplazamientos colectivos) y lo
   pagan hasta los porteros; modularlo cambiaría la economía entera de la
   forma (un portero a mul 0.2 quedaría congelado en 100 para siempre —
   eso es otro sistema del juego, fuera del alcance). Además el control
   neutro (advWear = 0) queda EXACTAMENTE en −3.50 como antes: regresión
   clavada por construcción.
2. **Referencia fija 0.9, absoluta, no normalizada por el once.** Es el
   centro práctico del catálogo (0.9 es además el drain de reserva que
   tacsim ya usa como neutro). Un once tipo (POR+4def+4med+2del con roles
   inferidos) promedia drain ≈ 0.89 — multiplicador medio ≈ 0.99: la
   paridad agregada se conserva dentro del 1% para equipos normales sin
   normalización suma-cero, y la composición de roles pasa a ser una
   decisión de gestión real: un once cargado de TOD/CAR/EXA paga más
   forma crónica que uno de PIV/ORG/OBJ. Es el modelo absoluto de la
   página, no una redistribución.
3. **Cotas medidas:** mul ∈ [0.20 (POR) — 1.47 (TOD)]. Con wear 1.0 el
   extra por partido es +0.40 puntos de forma para un TOD respecto al
   neutro y 0.68 menos para el portero. Con el wear tope 1.3: +0.52/−0.88.
   Acotado, visible a lo largo de una temporada, nunca decisivo en un
   partido suelto — exactamente el tamaño de un canal de gestión.
4. **Rol efectivo:** pro.roles[id] si existe y es válido; si no, inferencia
   determinista por demarcación+params (la misma función que tacsim,
   portada al motor — ver §8.6). La inferencia aplica también a saves sin
   pro (el rol natural es propiedad del jugador, no del dibujo); el coste
   adicional para saves legados es el de su composición inferida, honesto
   y pequeño. El portero entra como cualquier titular: su drain bajo le
   protege del desgaste TÁCTICO (que es el esfuerzo que no corre), pero el
   base lo sigue pagando como siempre.
5. La selección de víctima de lesión NO se toca (uniforme): modularla por
   drain sería otro canal más y la medición no daría señal a estos N —
   descartado documentadamente por alcance.

### 8.4 Canal 2 — afinidad posicional: coste real por jugar fuera de zona

Qué es «fuera de zona» en el modelo (definición honesta, réplica exacta de
lo que la página pinta en sus badges — consistencia vista/efecto):

- zona natural del jugador = profundidad canónica de su demarcación gruesa
  (NATX: POR 0.06, DEF 0.22, MED 0.47, DEL 0.78) + anchura real de la
  casilla que ocupa en la estructura del once (D.formations[S.formation][i],
  convertida). Misma síntesis que la siembra del puente — lo que el usuario
  ve en el badge es lo que el motor cobra.
- posición medida = attackPos[i] del slot activo de pro (fase de ataque).
  NO se mide defensePos: el repliegue proporcional es construcción normal
  del fútbol (un delantero replegado a 0.49 estaría siempre «fuera de zona»
  y penalizaría el juego correcto) — decisión documentada; refinamiento
  posible con referencia consciente de fase si se echa en falta.
- penalización = curva verbatim de la página: portero con x>0.16 → 35;
  jugador de campo con x<0.10 → 30; dist>0.35 → min(18, round((dist−0.35)·45));
  dist>0.20 → round((dist−0.20)·25); si no, 0. Sin pro no hay dibujo que
  medir: penalización cero (saves legados intactos).

Propiedad rectora verificada ANTES de codificar (sonda sobre las 12
formaciones): la casilla sembrada sin tocar mide distancia 0.02-0.21 contra
la zona natural (la profundidad canónica no coincide exactamente con la de
las casillas más exóticas) y la curva redondea TODAS a penalización 0 —
el dibujo sembrado es exactamente gratis en las 12 formaciones, incluido el
peor caso (mediapunta del 3-3-3-1 a 0.21 → round(0.25) = 0). Los dibujos
de los cuatro brazos de mide-tactica-real y del estrés de smoke-tactica-real
quedan por debajo del umbral amarillo incluso combinando la distX canónica
con el widen — la verificación empírica de esto es parte de la medición
(§8.6.5), no una suposición.

Canal de entrada: la media efectiva del jugador en **userStrength()** —
med_i − penalty_i antes de promediar. Justificación: la afinidad es una
merma de rendimiento PERSONAL (el jugador rinde peor donde no sabe jugar),
no una interacción táctica del dibujo — y userStrength es donde vive la
calidad individual. Consecuencias:

- entra en la fuerza base λ0 y por tanto es ORTOGONAL al informe: no toca
  atkMul/concedeMul ni el acoplamiento de Poisson — la validación
  ratio≈atkMul de la regresión queda intacta porque los brazos no disparan
  afinidad;
- castiga las dos direcciones con honestidad (equipo más débil = marca
  menos y encaja más), como le pasa a un equipo que alinea fuera de puesto;
- escala medida: un jugador en rojo serio (penalty 10-18) cuesta 0.9-1.6
  puntos de fuerza ≈ factor λ 0.964-0.936 (−3.6% a −6.4% de goles
  esperados por UN solo jugador muy mal colocado, con fuerza ~75).
  Acotado por construcción (solo llega ahí un arrastre deliberado o una
  improvisación extrema) y con significado futbolístico claro. Efecto
  colateral honesto y aceptado: las improvisaciones por lesiones (un
  delantero de lateral por necesidad) pasan a costar de verdad — es
  fútbol, y la magnitud es la de UN jugador sobre once;
- la misma fuerza alimenta la posesión estadística: coherente, un equipo
  con jugadores fuera de zona la pierde — sin ajuste extra.

### 8.5 Destino final de style/mentality: MUEREN CONGELADOS (decisión cerrada)

Decisión documentada y definitiva: ni absorción geométrica ni reactivación.
Argumentos con números:

- En carreras nuevas son EXACTAMENTE neutros para siempre: defaultTactics
  fija mentality 0 / style 1 y switchPlan —la única vía que los movía—
  quedó sin invocador alcanzable en 3b (los presets B/C llevan valores no
  neutros pero ya no hay UI que los conmute). El 100% de las carreras del
  modelo rico no los mueve de fábrica.
- Absorberlos (mentalidad ≈ altura de bloque, estilo ≈ longitud de flechas)
  añadiría un canal de hasta ±16% sobre λ no medido — exactamente la
  amplificación que c2 descartó con números. Además la geometría ya expresa
  lo que ellos expresaban: quien quiera «mentalidad ofensiva» adelanta el
  bloque y traza desmarques; quien quiera «estilo directo» traza flechas
  largas. Sería doble contabilidad.
- Saves legados con valores no neutros los conservan congelados (leídos en
  simMatch como hasta ahora) hasta el paso 4: allí se decide con la
  migración forzosa. Deuda marginal documentada, caso marginal real (la UI
  que los movía murió a los días de nacer).
- style sigue alimentando la posesión estadística (±4/−2) en saves que lo
  tengan — mismo destino, misma conversación del paso 4.

### 8.6 Implementación y medición obligatoria

Piezas en league.js: tabla de drains del catálogo (con procedencia),
inferencia de rol portada de tacsim (misma función determinista — el paso
4 consolidará la de tacsim sobre esta cuando se retire), rol efectivo por
jugador del once, penalización de afinidad por casilla y su aplicación en
userStrength, modulación del desgaste individual en afterMatch. Superficie
de consulta honesta para sondas y futura UI: proXiRoles() (rol efectivo,
drain y multiplicador por titular) y proXiAffinity() (distancia y penalty
por casilla). El informe expone además roleWearMul medio como metadato
INFORMATIVO (no entra en ningún multiplicador — visibilidad sin amplificación).

Medición Monte Carlo propia — sonda nueva tools/visual/mide-roles.mjs,
mismo banco Málaga-Zaragoza J1 por cirugía save/load, mismas series de
semillas:

1. control neutro: coste de forma EXACTAMENTE −3.50 medio como antes
   (canal apagado con wear 0, regresión clavada por construcción);
2. brazo inferencia: el dibujo moderado con roles:{} — coste medio dentro
   del ±5% del teórico wear·0.85 (paridad agregada aproximada documentada
   con el número real, no con la esperanza) y dispersión individual por
   rol visible (los carrileros/extremos pierden más que el pivote);
3. brazo todo-TOD: todos los roles de campo forzados a TOD (mul 1.47) —
   coste medio significativamente MAYOR que el brazo inferencia con el
   mismo dibujo (z del contraste) y portero intacto en ambos;
4. brazo todo-bajo: roles de campo forzados a MAR (mul 0.69) — coste medio
   significativamente MENOR;
5. afinidad cero en regresión: las cuatro cirugías de mide-tactica-real y
   la del estrés de smoke-tactica-real evaluadas con proXiAffinity() —
   penalty total 0 en todas (si alguna roza el umbral, se documenta y se
   cuantifica en vez de esconderse);
6. brazo afinidad: mismo dibujo moderado pero con el delantero centro
   arrastrado a lateral (zona roja, penalty ≥10) — goles esperados
   significativamente MENORES que el mismo dibujo sin el arrastre, con
   atkMul IDÉNTICO en ambos (prueba de ortogonalidad: el coste entra por
   fuerza, no por informe);
7. coherencia: signos correctos, load sin fallos, control sin deriva.

Regresión obligatoria después: mide-tactica-real (multiplicadores al
decimal de §7.3), smoke-tactica-real, smoke-tacpro, smoke-grabacion,
npm test y npm run build — todo en verde.

### 8.7 Lo que NO es el slice 3

- Los escalares del informe no se tocan (§8.2) — la frase «entran al
  informe» no significa reescribir la agregación medida.
- roleBonus de keyStats (±2/−3 en la página) NO se porta: en la página es
  un ajuste de su simulación arcade; en el motor sería un tercer canal
  nuevo sin medición propia — candidato documentado si el usuario lo pide,
  con su medición aparte.
- Selección de víctima de lesión por drain: descartada por alcance (§8.3.5).
- Sinergias del segundo y badge de afinidad: ya viven en la página — no se
  reimplementan.
- La cohesión cosmética SIGUE SIN RESPUESTA del usuario — no se decide.
- La retirada (paso 4) no empieza aquí: advanced/tacsim/tacticasClasica
  siguen vivos para el fallback.

## 8.8 Verificación del slice 3 (resultados de ESTA tanda, tarde XIII)

Medición propia `node tools/visual/mide-roles.mjs http://127.0.0.1:5194/ 2000`
(sonda Monte Carlo nueva, mismo banco Málaga-Zaragoza J1 por cirugía
save/load, mismas series de semillas que mide-tactica-real). Resultado:
**0 fallos de coherencia, 0 errores JS**.

### Corrección de diseño adoptada al medir (documentada con honestidad)

El punto 6 de §8.6 se diseñó como «delantero arrastrado a lateral». La
primera pasada de la sonda descubrió que ese arrastre NO es una prueba
limpia de ortogonalidad: mover la chapa en horizontal cambia la dispersión
horizontal de attackPos, que ES el width derivado del informe — atkMul
divergía (1.0634 vs 1.0666) no por una fuga del canal nuevo sino porque
el dibujo en sí era otro. Es la realidad honesta del modelo rico: la
posición dibujada es a la vez input geométrico del informe y input de
afinidad. La prueba correcta exige un arrastre que sea geométricamente
neutro para el informe: profundidad pura (x sola, el carril y queda en su
casilla natural — width es std de y, inalterado; línea y compacidad se
miden en defensePos, intactas) y flecha reconstruida relativa a la casilla
nueva (el vector se preserva exacto). El delantero hundido a x=0.12 queda
a distancia 0.66 de su profundidad canónica 0.78 — zona roja, penalty 14 —
sin que el informe se entere. Dato curioso del modelo verificado en la
práctica: attackPos.x no alimenta NINGÚN escalar del informe salvo como
origen de flechas, así que el coste completo de ese dibujo absurdo entra
por afinidad — exactamente el canal que este slice mide.

### Resultados

Desgaste por rol (coste medio de forma por titular y partido):

| brazo | wear | meanMul | coste medio |
|---|---|---|---|
| control neutro | 0.00 | 0.9475 | **−3.500 exacto** (regresión clavada) |
| inferencia (roles vacíos) | 0.60 | 0.9475 | −3.982 |
| todo-TOD forzado | 0.60 | 1.3515 | −4.187 |
| todo-MAR forzado | 0.60 | 0.6444 | −3.828 |

- Extra de la inferencia medido 0.482 = teórico wear·0.85·meanMul 0.482
  EXACTO (la pérdida de forma es aritmética determinista — la igualdad
  exacta es la prueba de coherencia de la implementación).
- Ratio TOD/MAR 2.10 — el canal discrimina con fuerza.
- Dispersión individual real: los dos carrileros (mul 1.389, los mayores)
  pierden 4.206 de media; los dos marcajes (mul 0.689, los menores)
  pierden 3.850. La distribución es por jugador, no un factor plano.
- Portero intacto en todos los brazos (su mul 0.2 nunca se fuerza).
- Paridad agregada documentada con el número real, no la esperanza: el
  once del Málaga promedia mul 0.9475 (el portero 0.2 tira abajo; los
  diez de campo promedian ≈1.02 — el campo SÍ paga de media un 2% más
  que antes, dentro del ±5% comprometido, y la distribución individual
  es la verdad del rol).

Afinidad posicional:

- **Regresión: penalty total 0 en las cinco geometrías** — las cuatro
  cirugías de mide-tactica-real (moderado/extremo/muro + sembrado) y el
  estrés de smoke-tactica-real. La peor distancia medida es 0.197 (muro),
  por debajo del umbral 0.20 de la curva con redondeo. Sin pro: affLen 0 —
  nadie paga lo que no dibujó. El dibujo sembrado sin tocar sigue siendo
  exactamente neutro.
- **Efecto real**: delantero hundido a zona roja (penalty 14, distancia
  0.66) → goles esperados 2.8805 → 2.739, **ΔGF −0.142 ± 0.053 (z=−2.7)**
  con N=2000. Significativo y del signo correcto.
- **Ortogonalidad exacta**: atkMul idéntico bit a bit en los dos brazos
  (1.0633755465281551 = 1.0633755465281551) — el coste entra por fuerza
  (userStrength 71.816 → 70.544, exactamente penalty/11 = −1.27), jamás
  por el informe.

Roles inferidos en el banco (verificación de la portación): POR (mul 0.2),
CAR ×2 laterales (1.389), MAR ×2 centrales (0.689), PIV, EXI, ENG, CAZ — el
mapa esperado del 4-4-2 Rombo del Málaga.

Regresión obligatoria tras la medición — TODO EN VERDE en esta tanda,
en orden y nunca npm test en paralelo con playwright:

1. smoke-tactica-real: VERDE íntegro (0 fallos funcionales, 0 errores JS)
   — control negativo 30/30, fallback advanced, precedencia pro, barrido
   de semillas, firma causal con actor correcto y persistencia intactos:
   los brazos del harness no usan roles y quedan como control del
   equilibrio base, como exigía el diseño.
2. mide-tactica-real N=1000: 0 fallos de coherencia — los multiplicadores
   se reproducen AL DECIMAL del slice 2 (moderado atkMul 1.0634,
   extremo 1.1223, muro 0.9437/0.8973): ni un escalar del informe se
   movió. Los costes de forma de la tabla son ahora exactamente el
   teórico modulado por el mul medio inferido del banco (0.9475):
   control −3.50 clavado, moderado −3.98 (= 3.5+0.60·0.85·0.9475),
   extremo −4.55, muro −3.83 — la integración del canal es aritmética
   exacta, no aproximada.
3. smoke-tacpro: VERDE íntegro (la pizarra no se tocó en este slice).
4. smoke-grabacion: VERDE íntegro.
5. npm test 18/18. 6. npm run build ok.


---

## 9. PASO 4 — RETIRADA: diseño de la demolición controlada (2026-12-11 tarde XIV, escrito ANTES del código)

Cierre del trasplante entero. No es un slice de contenido: es demolición de
canales muertos con el inventario verificado en código, no de memoria. Ni un
coeficiente del informe se toca — la agregación medida en c2/c3 queda intacta
como en los slices 2 y 3.

### 9.1 Inventario verificado (grep + lectura de cadenas de llamada)

**VIVO de verdad** (no se toca salvo rewiring señalado):
- `simMeta()`/`simOppPlayers()`/`SIM_MIRRORED_442` de app.js — los usa la
  siembra del rival de tacpro (app.js 1156-1157). NO son del laboratorio
  viejo aunque nacieran con él.
- `roleOfPage` (app.js 975-981) — usa `PCF.tacsim.roleOf` para los roles de
  la página. EXCEPCIÓN VIVA: se rewira a `L.inferRole` del motor (misma
  función determinista portada en slice 3) ANTES de borrar tacsim.js.
- `formationButtons()` — vive en alineacion (app.js 1890). Los estilos
  `.tac-row`/`.slot` compartidos con alineacion/lesionados/etc. siguen.
- `tactics.pressure` raíz — canal VIVO (tarjetas, desgaste base, fuerza,
  lesiones: league.js 2148/2385/2394/2485/2509) sincronizado desde
  pressureLineX en el vuelco. No muere: es la lectura raíz de la línea de
  presión de la pizarra.
- `focusForLanes`/`lanesForFocus` — uso interno del motor y de la migración.

**MUERTO demostrado** (la cadena de llamada no arranca de ninguna UI viva):
- `tacticasClasica()` (app.js 2552-2636) — ninguna UI la invoca: la pantalla
  `tacticas()` monta el iframe tacpro desde 3b. Con ella mueren:
  `advancedTacticsHtml`, `advPanelHtml`, `advReportHtml`, `advArrowSvg`,
  `advGhostSlots`, `advSlotsHtml`, `advRange`, `advSelectedInfo`, `advRunOf`,
  `advTargetOf`, `advAutoMark`, `ADV_TABS`, `ADV_MARKS`, `ADV_FOCUS`,
  `STYLES`/`PRESS`/`MENT` (solo las usaba ella y el onBind muerto).
- El simulador 2D del laboratorio viejo: `PCF.tacsim` entero (tacsim.js,
  1528 líneas), `mountTacSim`/`simConfig`/`simKitOf` de app.js — `mountTacSim`
  se sigue llamando en showScreen/refresh pero es no-op demostrado: el nodo
  `[data-tsim]` solo existía dentro de advancedTacticsHtml. Acciones muertas:
  `tsim-play/speed/restart/mode/phase/tool`, `adv-tab/slot/focus/mark/preset/
  clear-run/clear-runs/reset`, `tac-mode`, `tac-plan` (su botón solo vivía en
  la cabecera clásica y en la boardbar del laboratorio), `tac-presets` (su
  botón solo vivía en tacticasClasica; la rejilla de formaciones sigue viva
  en alineacion por otro camino) y la acción `style`. El handler de clic de
  `[data-adv-pitch]` del listener global y las ramas `adv-*`/`pressure`/
  `mentality` de onBind. Variables de estado `tacMode`/`advTab`/`advSlot`/
  `advBall` (selSlot queda: lo usa alineacion).
- La API de escritura del modelo viejo en league.js: `setAdvRun`,
  `clearAdvRun`, `presetAdvRuns`, `setAdvMark`, `toggleAdvLane`,
  `setAdvFocus`, `resetAdvanced`, `switchPlan` y el accesor `advanced` —
  solo las invocaban las acciones muertas y los harnesses (que se adaptan).
- `tactics.advanced`, `tactics.plans`, `tactics.activePlan`, `tactics.style`,
  `tactics.mentality` como campos de estado (ver la migración, §9.2-9.4).
  ball{} ya estaba absorbido desde slice 2; aquí muere el residuo entero.

### 9.2 LA DECISIÓN CENTRAL: migración forzosa en la carga, no convivencia

Decidido: **migración forzosa**. En la carga del save (y en el arranque de
toda carrera nueva) el estado entra al modelo rico sin necesidad de abrir la
pizarra: si `tactics.pro` no existe o no es válido, se siembra desde el
modelo viejo con la traducción inversa de §9.3 y los campos legados se
borran del estado. Un solo modelo vivo para siempre.

Criterio honesto de la decisión, con números:
- La convivencia documentada permanente costaría dos modelos vivos para
  siempre: el fallback `proAdvancedView() || advanced()` no moriría nunca,
  `tactics.advanced` seguiría serializándose en cada save y la pregunta
  «¿cuál manda en este save?» sería permanente. Es exactamente la clase de
  canal invisible que la línea ha eliminado en cada paso.
- El 100% de las carreras reales tiene el advanced de fábrica (neutro):
  la única UI que lo movió murió a los días de nacer (3b) y lleva días
  inalcanzable. Para ese universo la migración es BIT-EXACTA: el dibujo
  sembrado sin tocar produce el informe neutro exacto (propiedad verificada
  en slice 2) y el advanced neutro también — delta cero demostrable.
- Los saves exóticos (advanced no neutro) solo existen en cirugías de
  harness y en carreras de los pocos días pre-3b. Para ellos la traducción
  inversa de §9.3 reproduce el informe casi al decimal; el delta residual
  se mide y se documenta canal a canal en §9.8 — no se esconde.
- La migración ejecuta en la carga lo que la vía perezosa habría hecho al
  abrir la pizarra, con una traducción MEJOR que la del puente 3b en un
  punto medible (§9.3.6): las flechas de ataque hacia atrás ya no cambian
  de canal. Coherente con la decisión de slice 2 (ball{} absorbido por
  pressureLineX) y con §8.5 (style/mentality muertos — su cierre definitivo
  es §9.6).

### 9.3 La traducción inversa exacta: `proFromLegacy()` en league.js

Función nueva del motor, pura de datos (sin DOM): recibe
formation/pressure/advanced/plans/activePlan legados y devuelve el blob
`tactics.pro` v1 completo. Es la inversa medible de `proAdvancedView()`.

1. **Tres slots**: el slot `activePlan` se siembra desde la RAÍZ viva
   (formation/pressure/advanced del save — es el dibujo que el informe
   leía); los otros dos desde `plans[k]` si existen o desde los presets de
   fábrica (Contra: 4-4-2, pressure 1, line −1, compact −1, carril central;
   Asedio: 4-3-3, pressure 4, line +2, compact +1, tres carriles). Los
   presets eran el contenido de fábrica de plans B/C — aquí se transladan
   como constantes de la migración, con la misma intención declarada.
2. **Posiciones**: misma síntesis de siempre (vertical→horizontal,
   repliegue proporcional ×0.63, portero fijo). ENCIMA, la inversa
   geométrica de los sliders — la pieza que hace la migración casi
   bit-exacta en los canales de forma:
   - width w → escala las desviaciones en y de attackPos (campo, 1..10)
     para que la std medida sea refStd + w·0.03 (la calibración de §7.2);
   - compact c → igual sobre la std en x de defensePos;
   - line L → desplaza la media en x de defensePos en (L − pressNorm)·0.08,
     porque la línea del informe suma geometría + pressNorm (§7.2.1) y
     pressNorm ya viene de pressureLineX — hay que descontarlo o se
     contaría dos veces.
   Pinzas finales a rango de página; el residuo de pinzado en dibujos
   extremos se documenta en el delta.
3. **pressureLineX**: si ball{} es no-neutro (alguna línea DEF/MED/DEL ≠1)
   se siembra de la media de ball con la inversa exacta del anclaje de
   proAdvancedView (bf≥1: px=0.48+(bf−1)/2·0.24; bf<1: px=0.48+(bf−1)·0.24)
   — el canal que el informe leía de verdad manda. Si ball{} es neutro se
   siembra de pressure raíz (0..4 → 0.24..0.72) — que reproduce bf=1
   exacto en el default (pressure 2 ≡ 0.48) y conserva la intención de
   presión de los presets. pressure raíz NO se toca en la migración: sigue
   gobernando tarjetas/desgaste/fuerza con su valor legado y se
   re-sincroniza con la línea en el primer vuelco real de la pizarra, como
   manda slice 2.
4. **Flechas**: runs.attack → arrow_run/arrow_cut por ángulo (SIEMPRE bolsa
   de ataque — ver 9.3.6), runs.defense → arrow_back (bolsa de defensa),
   vectores verbatim con la rotación horizontal y origen en la posición de
   su fase: el vector medido por proAdvancedView es exactamente el legado.
   Una flecha por jugador: en conflicto (mismo slot con varias) gana la de
   mayor magnitud y a empate la de ataque; el marcaje es la última
   prioridad. Conflicto inexistente en la práctica — regla documentada.
5. **Marcaje**: solo el modo 2 (individual) migra, como arrow_mark al slot
   espejo rival — los modos 0/1 son zonal/apoyo, ya muertos como ajuste
   desde slice 2 (el zonal es el default; el apoyo no tiene representación).
6. **Corrección de fidelidad respecto al puente 3b (documentada)**: el
   puente tipaba por DIRECCIÓN — un desmarque de ataque hacia atrás
   («venir a recibir») se convertía en arrow_back y saltaba de la bolsa de
   ataque a la de defensa, cambiando de canal. La migración tipa por BOLSA
   DE ORIGEN: lo que era attack sigue en attack aunque apunte hacia atrás.
   Mejora de fidelidad marginal, medible en el delta; el dibujo en la página
   es el mismo trazo con distinta etiqueta.
7. **roles {} y formSig**: roles vacío (inferencia, como siempre);
   formSig = formation viva del save. activeSlot = activePlan legado.
8. Tras construir pro se BORRAN del estado: `advanced`, `plans`,
   `activePlan`, `style`, `mentality` (sus lecturas mueren en §9.6) —
   un solo modelo en el save. `pressure`/`takers` quedan. La migración es
   idempotente (misma entrada → mismo blob) y corre antes de la huella de
   grabación, como toda normalización: no ensucia unsavedProgress.

### 9.4 Lo que se borra exactamente

- `public/js/tacsim.js` entero y su `<script>` en index.html (línea 32).
- `tacticasClasica()` y toda la maquinaria adv*/tsim* de app.js listada en
  §9.1, con sus acciones, handlers, constantes y variables de estado.
- `mountTacSim`/`simConfig`/`simKitOf` y sus dos llamadas en
  showScreen/refresh (simMeta/simOppPlayers/SIM_MIRRORED_442 QUEDAN — los
  usa la siembra del rival).
- La siembra fallback del puente (rama `else` de seedTacPro con seedSlot):
  tras la migración pro existe siempre — la restauración verbatim es el
  único camino. `L.advanced()`/`avLive` dejan de leerse ahí.
- En league.js: la API vieja de escritura (§9.1), el accesor `advanced`,
  la normalización de advanced/plans de normalizeTactics, el fallback
  `|| advanced()` de tacticalReport. `proAdvancedView()` null (save
  corrupto que esquivara la migración — imposible en uso real) cae a una
  vista neutra constante de defensa, nunca al modelo viejo.
- Las lecturas de style/mentality en simMatch y posesión (§9.6).
- Harnesses: `smoke-tactica.mjs` y `smoke-i18n-tactica.mjs` (rotos desde
  3b, mandatado) y `smoke-predefinidas.mjs` (roto desde 3b: exige
  `.tac__table` en tácticas) — este último se REESCRIBE mínimo sobre la
  rejilla viva de alineacion en vez de borrarse (ver §9.7).
- CSS: las clases `.tsim__*`/`.adv-*` huérfanas quedan como residuo pasivo
  documentado — coste funcional cero y su poda arriesga pantallas vivas
  (`.tac-row` se comparte con alineacion/lesionados). Decisión de alcance:
  la demolición es de canales y lógica, no de cosmética pasiva. Las claves
  i18n de la UI muerta quedan igualmente como datos inertes.

### 9.5 Lo que se rewira

- `roleOfPage` del puente: de `PCF.tacsim.roleOf` a `L.inferRole(pl, sl)`
  del motor — misma función determinista, adaptación de firma trivial
  (params/baseX/baseY ↔ objeto jugador + casilla). Sin cambio observable:
  la portación de slice 3 es verbatim.
- Continuidad de temporada (packboot): `pro.roles` se remapea por clave
  estable como los tiradores — las claves son ids de runtime que cambian
  en la transición y hoy el rol elegido moría en verano en silencio.
  Pieza pequeña de la misma cirugía de canales, verificada en
  smoke-continuidad adaptado.

### 9.6 style/mentality: cierre definitivo del canal (ejecuta la decisión cerrada de §8.5)

Las lecturas mueren: `estilo` de la posesión estadística (league.js 1367)
y los factores `atk`/`def` de simMatch (2161-2162). Números del cierre:
los defaults son EXACTAMENTE neutros (mentality 0 → factores 1; style 1 →
posesión ±0), así que el 100% de las carreras reales mide delta cero bit a
bit — verificable con los harnesses al decimal. Los saves exóticos con
valores no neutros (solo pre-3b con switchPlan vivo) pierden un canal de
hasta ±8%/±6% en λ y ±4 en posesión: deuda marginal documentada en §8.5
que se cierra aquí — la geometría ya expresa esa intención y mantener el
canal sería doble contabilidad invisible. Los campos se borran del estado
en la migración.

### 9.7 Destino de cada harness

- `smoke-tactica.mjs` y `smoke-i18n-tactica.mjs`: BORRADOS (rotos desde 3b
  sobre la pantalla vieja, mandatado). Se actualizan sus menciones en
  AGENTS.md. Sus claves i18n quedan cubiertas por los inventarios genéricos.
- `smoke-predefinidas.mjs`: REESCRITO mínimo sobre la rejilla viva de
  alineacion (boot → alineacion → anatomía de la rejilla, cambio a 4-3-3
  con rejilla+estado coherentes, persistencia tras recarga). Lo que
  asertaba sobre la pizarra clásica muere con ella; la cobertura del
  minicampo de alineacion ya existía parcialmente en smoke-alineacion.
- `smoke-tactica-real.mjs`: la sección fallback/precedencia muere (ya no
  hay advanced que contradecir) y se reemplaza por la verificación de
  MIGRACIÓN permanente: cirugía de save legado exótico en memoria (advanced
  exótico sin pro), save+load, y aserciones — pro válido construido,
  campos legados borrados, informe no neutro del signo correcto, pressure
  raíz intacto. El resto del harness queda igual (todo era cirugía pro).
- `mide-tactica-real.mjs` y `mide-roles.mjs`: el brazo control deja de
  borrar pro — mide el dibujo migrado de fábrica, que es exactamente
  neutro (mismos números, semántica honesta post-retirada).
- `smoke-tacpro.mjs`: `truth.lanes` se lee de pro.slots en vez de advanced.
- `smoke-grabacion.mjs`: la sonda de persistencia de vector migra a una
  flecha pro (misma función: mutación profunda que debe cruzar la recarga).
- `smoke-continuidad.mjs`: la cirugía y las aserciones de táctica se
  reescriben en formato pro (flechas/pressureLineX/carriles cruzan el
  verano bit a bit; las de mentality/style/advanced mueren con los campos)
  + verificación del remapeo de roles.

### 9.8 Verificación y medición del delta

Medición del delta de migración (sonda de desarrollo, documentada aquí
misma en resultados): estado legado exótico con TODOS los canales movidos
(width/line/compact no cero, ball no uniforme, runs en ambas fases,
marking, pressure no default) → informe con el fallback vivo (estado
intermedio del paso) → migración → informe pro. Tabla canal a canal con el
delta real. Después la regresión end-to-end en este orden, nunca npm test
en paralelo con playwright: smoke-tactica-real, mide-tactica-real N=1000
(los multiplicadores deben reproducirse AL DECIMAL del slice 3 — control
de paridad), mide-roles, smoke-tacpro, smoke-grabacion, npm test 18/18,
npm run build. Más la verificación de no-referencias: grep de cada símbolo
borrado sin resultados vivos.

### 9.9 Lo que NO es el paso 4

- Ni un coeficiente/clamp del informe se toca. Ni la agregación, ni la
  afinidad, ni los drenajes de rol del slice 3.
- La pregunta de la cohesión cosmética SIGUE SIN RESPUESTA del usuario.
- El i18n de tacpro sigue siendo deuda aceptada.
- La poda cosmética de CSS/i18n de la UI muerta queda fuera (residuo
  pasivo documentado, §9.4).
- La mejora visual de los presets B/C no se inventa: su identidad geométrica
  es la consecuencia automática de traducir sus sliders de fábrica, no un
  trabajo nuevo de diseño.


### 9.8.1 RESULTADOS de la medición del delta (sonda `_probe-migracion.mjs`, 2026-12-11 tarde XIV, Málaga 2000/01)

**Migración de fábrica (el 100% de las carreras reales): BIT-EXACTA.**
Carrera recién nacida: pro válido desde el arranque, campos legados
borrados, pressure raíz intacto (2), slots B/C con las formaciones de
preset (4-4-2/4-3-3) y sus líneas de presión correctas (0.36/0.72) —
y el informe sale EXACTAMENTE neutro: atkMul = 1 y concedeMul = 1 en
comparación estricta de flotante, wear 0, cohesion 100. Delta cero
demostrado, no estimado.

**Migración exótica (cirugía con TODOS los canales movidos: width 2,
line 1, compact −1, ball {DEF 2, MED 3, DEL 1}, cinco vectores en dos
fases, dos marcajes individuales, pressure 3, style/mentality no
neutros):**

Fidelidad geométrica de la vista canal a canal:
- line 1 → 1.0 EXACTO y compact −1 → −1.0 EXACTO (la inversa con
  descuento de pressNorm funciona al decimal de flotante).
- width 2 → 1.89: residual de pinzado — abrir al máximo lleva a los
  extremos contra el borde vertical de la página (cy ∈ [0.05, 0.95]) y
  la dispersión recortada mide algo menos. Es inherente al modelo
  físico: en la página tampoco se puede dibujar fuera del campo.
- ball media 2 → bf 2.0 EXACTO; focus/carriles verbatim; marcajes
  verbatim; vectores verbatim EXCEPTO el del punta más adelantado
  ({dx 8, dy −18} → dy −14): la flecha se pincha contra el borde de
  ataque (toX ∈ [0.03, 0.97]) — mismo límite físico de la página, no
  un defecto de la traducción.

Delta del informe (post − pre) sobre ese save exótico extremo:
- pressing −0.103 de canal: el viejo ball{} era POR LÍNEA (medios a 3,
  delanteros a 1) y el modelo rico es uniforme por construcción — la
  absorción de ball{} decidida y documentada en slice 2. La migración
  reproduce la MEDIA exacta; la pérdida neta es la imposibilidad
  estructural ya aceptada, no un error de traducción.
- attackRuns −0.019, chaos −0.012, runLoad −0.012, cohesion +1,
  wear −0.084: todo desciende de la flecha pinchada del punta y del
  pressing uniforme — mismas dos causas raíz.
- Neto sobre λ: atkMul 1.0584 → 1.0530 (−0.5%), concedeMul 0.9727 →
  0.9776 (+0.5%). Sub-porcentual en el save más exótico construible;
  cero bit a bit en cualquier carrera real. defenseRuns y marking
  quedaron bit-exactos.

Decisión confirmada por los números: la migración forzosa es la cierre
correcto — un solo modelo vivo, el universo real intacto al decimal de
flotante y el exótico reproducido con deltas sub-porcentuales cuyas dos
causas (límite físico de la página, absorción de ball{}) son decisiones
de diseño ya tomadas y documentadas, no defectos.


### 9.8.2 RESULTADOS de la regresión end-to-end del paso 4 (2026-12-11 noche, ejecutada en orden, nunca npm test en paralelo con playwright)

1. **smoke-tactica-real: VERDE** (0 errores JS, 0 fallos). La verificación
   permanente de migración mide en vivo lo documentado en §9.8.1 al
   decimal: save legado exótico → pro válido, campos legados borrados,
   pressure raíz intacto (3), width migrado 1.89 (el pinzado físico
   documentado), vector verbatim, informe no neutro del signo correcto
   (atkMul 1.065). Control negativo neutro sin teatro, firma causal en
   partido real y persistencia intactos.
2. **mide-tactica-real N=1000: VERDE** — control de paridad del slice 3
   reproducido AL DECIMAL con el control migrado de fábrica (ya sin
   borrado de pro): moderado atkMul 1.0634, extremo 1.1223, muro
   0.9437/0.8973 — y el control clavado en 1.0000/1.0000, wear 0.00,
   cohesión 100%: la migración de fábrica es bit-exacta en producción,
   no solo en la sonda.
3. **mide-roles: VERDE** — control de desgaste clavado en −3.500, extra
   de inferencia medido 0.482 = teórico 0.482 (exacto), ratio TOD/MAR
   2.10, dispersión individual real, afinidad del delantero arrastrado
   −0.144 goles (z=−2.7) con atkMul bit a bit idéntico entre brazos.
4. **smoke-tacpro: VERDE íntegro** — adaptado al paso 4 (truth.lanes se
   lee de pro.slots; la aserción de tactics.activePlan muere con el
   campo y se reemplaza por legacyGone: advanced/activePlan borrados
   del save). La pizarra siembra los tres planes migrados (A 0.48,
   B 4-4-2/0.36, C 4-3-3/0.72 — los presets de fábrica traducidos),
   vuelco, regla de oro, persistencia y coherencia estructural intactos.
5. **smoke-grabacion: VERDE íntegro** — la sonda de persistencia profunda
   es ahora una flecha pro ({slot 7, arrow_run}) sembrada por cirugía
   directa: cruza grabar+recargar bit a bit.
6. **smoke-predefinidas: VERDE** — reescrito mínimo sobre la rejilla viva
   de alineación (la pizarra clásica murió con la retirada): anatomía de
   la rejilla (12 sistemas registrados contra D.formations, 11 puntos y
   portero oro por tarjeta, dos filas, oro y aria-pressed exactos),
   anatomía del campo grande, cambio real a 4-3-3 con reseteo de la
   selección pick-slot y persistencia tras recarga.
7. **smoke-continuidad: VERDE íntegro (31 PASS, 0 FAIL)** — cirugía y
   aserciones reescritas en formato pro: flechas/línea de presión/
   carriles de los slots A y B cruzan el verano bit a bit, los campos
   del modelo viejo NO renacen en T+1, el rol elegido (Pavón → TOD)
   cruza remapeado por clave estable (id estable por qid: remap
   identidad verificado en la aserción del jugador) y la táctica sigue
   siendo la tuya en T+2.
8. **npm test 18/18** y **npm run build** ok (los warnings de scripts
   clásicos son los esperados de siempre; tacsim.js ya no aparece en la
   lista de index.html).
9. **Verificación de no-referencias**: grep de cada símbolo borrado
   (setAdvRun/clearAdvRun/presetAdvRuns/setAdvMark/toggleAdvLane/
   setAdvFocus/resetAdvanced/switchPlan/tacticasClasica/advancedTacticsHtml/
   mountTacSim/simConfig/simKitOf/tacMode/advTab/advSlot/advBall/PCF.tacsim)
   sin resultados vivos en public/js, index.html ni los harnesses vivos.

**HARNESS BORRADOS** con la retirada (rotos desde 3b sobre la pantalla
vieja, como mandataba el diseño): smoke-tactica.mjs y
smoke-i18n-tactica.mjs. Sus menciones en AGENTS.md quedaron actualizadas
en la misma tanda (entradas borradas; smoke-tactica-real, predefinidas y
continuidad reescritas en su descripción).

**EL TRASPLANTE QUEDA CERRADO CON ESTE PASO.** Un solo modelo táctico
vivo en todo el juego (tactics.pro), migración forzosa bit-exacta para
el universo real, API vieja demolida sin referencias, la página original
del usuario es la pantalla Tácticas de ida y vuelta, y la firma causal
medida intacta al decimal. Deuda viva que hereda la cola (no es de este
paso): la cohesión será REAL por decisión del usuario (relevo noche —
modular el excedente ofensivo, medir como en c1-c3, nada a ciegas) y el
i18n de tacpro (deuda aceptada).
