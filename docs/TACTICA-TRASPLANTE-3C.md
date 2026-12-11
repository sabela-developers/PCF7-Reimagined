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
