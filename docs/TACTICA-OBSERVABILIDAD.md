# TÁCTICA — Observabilidad agregada y balance (T7)

Medición Monte Carlo de los canales tácticos y auditoría de su consumo en
el motor de partido (spec SEGUNDO-ENTRENADOR §03.11, tarea T7 de
docs/PENDIENTE-SEGUNDO-ENTRENADOR.md). Leer antes de tocar
`tools/visual/mide-tactica-real.mjs` o interpretar equilibrio de la
pizarra. Referencias: TACTICA-PARIDAD.md (c2/c3, el banco de medición),
TACTICA-PATRONES.md (el canal de jugadas ensayadas), TACTICA-COHESION.md
(exec/erosión y penalización geométrica), TACTICA-ALTERNATIVAS.md §3
(la escalera de presión y duty).

## 1. Qué pide el spec §03.11 y qué entrega esta tarea

El spec pide dos cosas: que cada partido permita inspeccionar en modo
desarrollo qué instrucciones se leyeron, cuáles se ignoraron, qué
modificadores se aplicaron, qué coste físico se calculó y qué límites
evitaron excesos; y estadísticas agregadas de miles de partidos
sintéticos —**con equipos equilibrados y desiguales**— para comprobar
que una táctica no domina a todas las demás.

Esta tarea entrega:

1. La **auditoría canal→efecto** completa del modelo rico `tactics.pro`
   (§2): qué lee el motor de cada cosa que la pizarra guarda, qué efecto
   tiene y qué brazo de medición lo ejerce — incluyendo los canales que
   NO tienen consumidor diferencial en el partido real, documentados con
   su evidencia.
2. El **instrumento extendido** `mide-tactica-real.mjs` (§3): los cinco
   brazos históricos + los tres de patrones T1 + **seis brazos nuevos
   que aíslan las instrucciones de fase 2-3** (repliegue, marcaje
   individual, duty, support, ajustes de equipo), medidos en **dos
   escenarios** —el banco histórico de favorito moderado y el
   desplazamiento más desigual del calendario— más una **auditoría
   determinista** de los canales que no necesitan Monte Carlo.
3. Los **resultados y el análisis de balance** (§4-§6): ninguna táctica
   domina, los costes son observables, y los hallazgos quedan escritos
   con sus números — incluidos los incómodos.

T7 es observabilidad: **no se toca ningún coeficiente del motor**. Los
hallazgos de balance que sugieran reajuste quedan documentados como
trabajo posterior propuesto (§8) — rebalancear es una decisión del
usuario, no de esta tarea.

## 2. Auditoría canal→efecto del modelo rico

Inventario completo de lo que `tactics.pro` puede llevar, verificado
leyendo `proAdvancedView()`/`tacticalReport()`/`simMatch`/`afterMatch`
en `public/js/league.js` y la serialización en `public/tacpro.html`.
«Efecto» es el consumidor real en el partido; «brazo» es cómo lo ejerce
el instrumento.

| Canal en la pizarra | Lectura del motor | Efecto en el partido real | Medición |
|---|---|---|---|
| Posiciones de ataque (`attackPos`) | `width` — desviación de la dispersión en anchura contra la forma base | `widthFocus` en atk (±0.018/±0.008 según foco) y `width×0.006` en concede | Brazos moderado/extremo/muro |
| Posiciones de defensa (`defensePos`) | `compact` (dispersión en profundidad) y `blockDev` (altura media del bloque) | atk ×0.010 y concede ×0.015 por compact; `blockDev` alimenta `line` y la penalización geométrica del desacople | Brazos muro/desacople |
| Línea de presión (`pressureLineX`) | `pressNorm` continuo → presión uniforme equivalente | atk ×0.018 y concede ×0.065 por presión; desgaste `pressLoad×0.75`; suma en `line` | Brazos moderado/extremo/muro |
| Carriles de ataque (`attackLanes`) | `focus` como proyección | Modula el signo/peso de `widthFocus` (bandas/mixto/interior) | Brazos con `lanes` (moderado/extremo/muro) |
| Flechas `arrow_run`/`arrow_cut` | vectores de ataque por slot (`runs.attack`) | atk ×0.110 (solo lo positivo), coste cruzado concede ×0.032, caos por longitud y `runLoad` → desgaste | Brazos moderado/extremo/patrón |
| Flechas `arrow_back` (repliegue) | vectores de defensa (`runs.defense`) | concede ×0.085, coste cruzado atk −0.018, caos y desgaste | **Brazo nuevo `repliegue` (aislado)** |
| Flecha `arrow_mark` | `marking[slot] = 2` (individual) — **el objetivo `opp` no se lee** | concede ×0.060, coste atk −0.025, desgaste `markLoad×0.45` | **Brazo nuevo `marcaje`** + verificación determinista del objetivo (§5.1) |
| Pase con receptor y remate (`toSlot`+`shotX/Y`) | patrones T1 encadenados run→pass→shot | contribución acotada a atk (×0.022 por fuerza), erosionada por exec, caos +0.008/patrón, actores para la crónica | Brazos patron/sinremate/patron-geo (T1) |
| `teamTempo` | delta contra neutro 3 | atk 0.008/paso, concede 0.005/paso (coste), desgaste +0.02/paso si sube | **Brazo nuevo `equipo-directa`** |
| `teamPressInt` | multiplicador de pressing ×(1±0.20/paso) | **Modulador, no canal**: con presión neutra no hay nada que escalar — inmedible en aislamiento por construcción correcta | Auditado, no ejercido (vacío por diseño) |
| `teamBuild` | delta contra Asociativa | atk 0.006/paso × paceFactor, concede 0.005/paso (coste) | **Brazo `equipo-directa`** |
| `teamMarking` | Al Hombre / Fuera de Juego | Al Hombre: marking ×1.15 + coste de espalda 0.008; Fuera de Juego: ×1.15 solo con línea alta (pressNorm>0.25), si no coste 0.015 | **Verificación determinista** (§5.2) |
| `teamBlock` | Bloque Bajo / Presión Alta / 2v1 Bandas | residuo semántico pequeño (±0.010) — la parte geométrica ya entra por la línea de presión; 2v1 potencia el canal de bandas ×1.15 | Parcial: la geometría se mide en los brazos de presión; el residuo no se aísla |
| `teamTransition` | Balón al Espacio / Pausa y Control / Cobertura | términos ±0.006-0.010 en atk/concede (espacio escala con paceFactor) | **Brazo `equipo-directa`** |
| `playerPrefs.duty` | Subir/Quedarse/Libertad contra Equilibrado | instrAtk/instrDef ±0.3-0.5×w×q por jugador (×0.016 agregado, cap ±4), caos y desgaste según la responsabilidad | **Brazos nuevos `duty-ataque`/`duty-atras`** |
| `playerPrefs.support` | Apoyo al Creador / Desmarque Espalda / Cierre de Banda | instrAtk/instrDef por jugador; espalda escala × paceFactor de los delanteros | **Brazo nuevo `apoyo-espalda`** |
| `pro.roles` (rol elegido ≠ inferido) | desviación de vocación `ROLE_FX` | instrAtk/instrDef/instrChaos por jugador desviado — canal de coste por forzar naturalezas | **Verificación determinista** (§5.3) |
| Zonas de presión (`trapZones`) | **no se leen** | **Sin consumidor**: ni el partido real ni la simulación 2D las leen — son anotación visual (ya inventariado así en 01-AUDITORIA §44, confirmado) | Hallazgo documentado, sin brazo posible |
| `teamWidth` | no se lee como ajuste | **Indirecto real**: la pizarra hornea su desplazamiento en `attackPos` (±4) y llega por el canal width — pero la componente defensiva (±3 en `defensePos`) no tiene consumidor propio | Vía geometría en brazos con amplitud |
| `playerPrefs.offW/offH/defW/defH` | no se leen | Estado de edición de la pizarra, ya horneado en las posiciones — no son un canal separado | — |

**Límites que evitan excesos** (spec §11, observables en el informe):
contribución firmada de flecha capada a ±24/eje, agregado de patrones
tope 1.8 (0.9 individual), instr cap ±4 antes de ×0.016, atkMul ∈
[0.86, 1.15], concedeMul ∈ [0.84, 1.18], wear ∈ [0, 1.3], cohesión ∈
[55, 100] con exec ∈ [0.70, 1]. La saturación del clamp defensivo ya fue
medida en TACTICA-PARIDAD §7.1 (el muro desperdicia trabajo defensivo
contra el techo); en esta medición el muro no llega al clamp por la
formación y el once actuales del banco (4-4-2 Rombo, concedeMul 0.9125).

**Lo que la observabilidad de desarrollo NO expone hoy** (inventario
honesto, no bloquea la aceptación): el informe sí publica `instr`
(atk/def agregados de duty/support/roles, patrones vivos, `teamFx` con
los ajustes leídos), `configured` (nº de instrucciones de carrera
leídas) y `_influence` (canales y actores para la crónica). No publica:
qué flechas cayeron por el umbral de micro-flecha, qué patrones
cayeron por dedupe de finalizador o por recepción en campo propio, ni
el desglose numérico de los ajustes de equipo (entran en los
multiplicadores fundidos con el resto — `teamFx` documenta QUÉ se leyó,
no cuánto aportó cada uno). Ampliarlo es trabajo posterior candidato,
no de esta tarea.

## 3. El instrumento extendido

`tools/visual/mide-tactica-real.mjs` — medición, no smoke. Misma
mecánica de siempre: un único snapshot save/load por escenario, cirugía
directa de `tactics.pro` en memoria por brazo, mismas series de semillas
mulberry32 1..N en todos los brazos (pareado aproximado, documentado en
TACTICA-PARIDAD §6), N=4000 por defecto.

**Escenarios** (spec: equilibrados y desiguales):

- **A — favorito moderado**: el banco histórico de la línea, Málaga
  2000/01 J1 en casa. OJO con el nombre heredado: la documentación
  vieja dice Zaragoza, pero el pack actual empareja al Málaga con el
  **Racing de Santander** — el instrumento imprime el rival real en su
  cabecera y eso es lo medido (control: 2.72 GF / 0.60 GC por partido).
- **B — desigual**: sondeo determinista del calendario — el
  desplazamiento de liga al rival de mayor `strength` del pack.
  Resultado: **Jornada 33, Real Madrid CF (strength 79) vs Málaga CF
  (64)**, evento 59. Control: 0.84 GF / 1.94 GC — el usuario pierde
  16-22-63. La cirugía cambia solo `state.ev`; todo lo demás (plantilla,
  forma, moral) es idéntico al escenario A — experimento controlado,
  no una carrera paralela.

**Brazos nuevos T7** (geometría de fábrica + solo la instrucción del
brazo encima — atribución limpia por aislamiento):

- `repliegue` — arrow_back de defensas (0.20) y medios (0.12), nada más.
- `marcaje` — arrow_mark con objetivo en defensas y medios.
- `duty-ataque` — duty «Subir al Ataque» en medios y delanteros.
- `duty-atras` — duty «Quedarse Atrás» en defensas y medios.
- `apoyo-espalda` — support «Desmarque Espalda» en medios y delanteros.
- `equipo-directa` — tempo 4 + salida Directa + transición Balón al
  Espacio (la combinación ofensiva coherente de los ajustes de equipo).

El constructor de blobs aprende `boardSlots` (la vía real por la que la
pizarra persiste ajustes de equipo y prefs de jugador). Los brazos que
no la ejercen no la escriben — el control neutro bit a bit queda
intacto (verificado: atkMul=1, concedeMul=1, wear=0 en la cabecera).

**Coste y decisión de N**: iteración medida en vivo ~0.9 ms (como en
c2); un brazo N=4000 cuesta ~3.7 s en el escenario A y ~2.9 s en el B.
Los 14 brazos × 2 escenarios = ~100 s de cómputo total — el coste no es
criterio para bajar N. Con N=4000 el error estándar de cada media es
~0.026 (A) / ~0.015-0.022 (B) goles y el de la diferencia ~0.037/0.03 —
los efectos de interés (0.05-0.35 goles) quedan a z 1.5-9 del ruido.
Validado con una pasada de sondeo a N=300: los desvíos ratio/atkMul
sistemáticos que aparecen a N bajo (denominador de control compartido)
colapsan a 0.0004-0.006 a N=4000, dentro de la tolerancia histórica 0.05.

## 4. Resultados Monte Carlo (N=4000 por brazo, mismas semillas)

### 4.1 Escenario A — favorito en casa (control: 2.721 GF / 0.604 GC)

| brazo | atkMul | concede | wear | cohes | GF extra vs control | GC extra | firmaOf/Def | forma extra | pts/p |
|---|---|---|---|---|---|---|---|---|---|
| control | 1.000 | 1.000 | 0.00 | 100% | — | — | 0/0% | — | 2.57 |
| moderado | 1.061 | 0.994 | 0.60 | 95% | **+0.171 ±0.037 (z=4.6)** | −0.019 ±0.017 | 15.2/0.2% | −0.48 | 2.64 |
| extremo | 1.094 | 1.005 | 1.30 | 70% | **+0.273 ±0.038 (z=7.2)** | −0.032 ±0.017 | 23.2/0% | −1.05 | 2.65 |
| muro | 0.942 | 0.913 | 0.41 | 82% | −0.152 ±0.036 (z=−4.2) | −0.055 ±0.017 | 0/5.5% | −0.33 | 2.56 |
| desacople | 1.001 | 0.939 | 0.75 | 70% | +0.006 ±0.037 | −0.056 ±0.017 | 0.4/3.8% | −0.60 | 2.61 |
| patron | 1.025 | 1.013 | 0.18 | 82% | +0.077 ±0.037 (z=2.1) | −0.028 ±0.017 | 7.0/0% | −0.15 | 2.60 |
| sinremate | 1.008 | 1.013 | 0.18 | 83% | +0.023 ±0.037 | −0.033 ±0.017 | 2.1/0% | −0.15 | 2.58 |
| patron-geo | 1.018 | 0.960 | 0.93 | 55% | +0.058 ±0.037 | −0.037 ±0.017 | 5.2/2.6% | −0.75 | 2.61 |
| **repliegue** | 0.991 | 0.969 | 0.23 | 93% | −0.026 ±0.037 | −0.018 ±0.017 | 0/2.2% | −0.18 | 2.57 |
| **marcaje** | 0.991 | 0.978 | 0.18 | 100% | −0.026 ±0.037 | −0.014 ±0.017 | 0/1.6% | −0.14 | 2.57 |
| **duty-ataque** | 1.047 | 1.030 | 0.02 | 100% | **+0.139 ±0.037 (z=3.7)** | −0.014 ±0.017 | 12.4/0% | −0.02 | 2.61 |
| **duty-atras** | 0.966 | 0.950 | 0.00 | 100% | −0.087 ±0.036 (z=−2.4) | −0.030 ±0.017 | 0/0% | 0.00 | 2.56 |
| **apoyo-espalda** | 1.010 | 1.013 | 0.00 | 100% | +0.029 ±0.037 (z=0.8) | −0.033 ±0.017 | 2.9/0% | 0.00 | 2.58 |
| **equipo-directa** | 1.015 | 1.021 | 0.02 | 100% | +0.049 ±0.037 (z=1.3) | −0.026 ±0.017 | 4.4/0% | −0.02 | 2.59 |

### 4.2 Escenario B — visitando al Real Madrid (control: 0.844 GF / 1.942 GC)

| brazo | GF extra vs control | GC extra vs control | difG | firmaDef | pts/p | lectura |
|---|---|---|---|---|---|---|
| control | — | — | −1.10 | 0% | 0.69 | el usuario es superado |
| moderado | +0.059 ±0.021 (z=2.8) | −0.038 ±0.031 | −1.00 | 1.3% | 0.75 | ataque y defensa suman |
| extremo | +0.089 ±0.021 (z=4.2) | −0.009 ±0.031 | −1.00 | 0% | 0.76 | máximo pts, máximo coste |
| muro | −0.050 ±0.021 (z=−2.5) | **−0.174 ±0.031** | **−0.97** | 16.5% | 0.73 | mejor difG defensivo neto |
| desacople | +0.005 ±0.021 | −0.133 ±0.031 | **−0.96** | 12.4% | 0.76 | el exploit defensivo rinde |
| patron | +0.025 ±0.021 | 0.000 ±0.031 | −1.07 | 0% | 0.71 | el automatismo ayuda poco aquí |
| patron-geo | +0.019 ±0.021 | −0.100 ±0.031 | −0.98 | 8.5% | 0.75 | erosión sin apagar |
| repliegue | −0.006 ±0.021 | −0.058 ±0.031 | −1.05 | 6.3% | 0.71 | defensa real, modesta |
| marcaje | −0.006 ±0.021 | −0.045 ±0.031 | −1.06 | 4.6% | 0.70 | defensa real, modesta |
| duty-ataque | +0.041 ±0.021 (z=2.0) | +0.035 ±0.031 | −1.09 | 0% | 0.70 | **el coste aparece: neutro** |
| duty-atras | −0.028 ±0.021 | −0.099 ±0.031 | −1.03 | 0% | 0.71 | defensa sin coste físico |
| apoyo-espalda | +0.013 ±0.021 | −0.001 ±0.031 | −1.08 | 0% | 0.70 | neutro |
| equipo-directa | +0.016 ±0.021 | +0.016 ±0.031 | −1.10 | 0% | 0.70 | **neutro: se paga lo ganado** |

### 4.3 Matriz de dominancia (puntos esperados por partido, 3V+E)

| brazo | pts A | pts B | difG A | difG B | forma extra/p |
|---|---|---|---|---|---|
| control | 2.57 | 0.69 | +2.12 | −1.10 | — |
| moderado | 2.64 | 0.75 | +2.31 | −1.00 | −0.48 |
| extremo | 2.65 | 0.76 | +2.42 | −1.00 | −1.05 |
| muro | 2.56 | 0.73 | +2.02 | −0.97 | −0.33 |
| desacople | 2.61 | 0.76 | +2.18 | −0.96 | −0.60 |
| patron | 2.60 | 0.71 | +2.22 | −1.07 | −0.15 |
| patron-geo | 2.61 | 0.75 | +2.21 | −0.98 | −0.75 |
| repliegue | 2.57 | 0.71 | +2.11 | −1.05 | −0.18 |
| marcaje | 2.57 | 0.70 | +2.10 | −1.06 | −0.14 |
| duty-ataque | 2.61 | 0.70 | +2.27 | −1.09 | −0.02 |
| duty-atras | 2.56 | 0.71 | +2.06 | −1.03 | 0.00 |
| apoyo-espalda | 2.58 | 0.70 | +2.18 | −1.08 | 0.00 |
| equipo-directa | 2.59 | 0.70 | +2.19 | −1.10 | −0.02 |

Validación interna: la razón empírica de medias reproduce atkMul con
desvíos 0.0004-0.006 en ambos escenarios (tolerancia 0.05) — el
acoplamiento de Poisson hace exactamente lo que el modelo declara. El
coste de forma reproduce el teórico (wear×0.85: moderado 0.48≈0.51,
extremo 1.05≈1.10 con la modulación de rol). Lesiones: solo el extremo
separa del ruido (+2.3pp, consistente con el +1.6pp teórico de wear
1.3); el resto es indistinguible a este N — limitación ya documentada
en TACTICA-PARIDAD §6.4, confirmada.

## 5. Auditoría determinista de canales

Tres comprobaciones de una lectura (sin Monte Carlo — el informe es
determinista e independiente del rival):

### 5.1 El objetivo del marcaje no se consume en el partido real

Mismo dibujo de marcaje individual en defensas y medios, una vez con
objetivos plausibles y otra con todos marcando al portero (absurdo):
**el informe es idéntico bit a bit** (atkMul 0.99083645…, concedeMul
0.97800748…, wear 0.17526…, marking 0.36654… — los 10 campos iguales).
El motor real solo lee el MODO del marcaje (zonal/individual); el
objetivo concreto vive únicamente en la simulación 2D de la pizarra.
No es un bug nuevo: es la caracterización honesta del estado actual —
el harness la fija como invariante para que, si algún día se implementa
marcaje por objetivo en el partido real, la medición obligue a
actualizar este documento. Relación con §03.12: el objetivo no es
decorativo en el producto porque sí gobierna la sim 2D; su ausencia en
el partido real es un límite documentado, candidato a trabajo posterior.

### 5.2 La trampa de fuera de juego cobra su condicional

Mismo equipo con marcaje «Fuera de Juego»: con línea alta (0.66,
pressNorm 0.75) concedeMul **0.969** — el marcaje potenciado ×1.15
supera al neutro; con línea baja (0.30) concedeMul **1.024** — la
trampa sin línea paga su coste de espalda gratis (+0.015), exactamente
el diseño. El condicional existe y se observa en la dirección correcta
en ambas caras.

### 5.3 Forzar roles erosiona cohesión de verdad

Once con roles cruzados groseros (delanteros de marcadores, defensas de
cazagoles, medios de hombre objetivo): 10 roles desviados, caos 0.060,
**cohesión 95** — la desviación de naturaleza cuesta ejecución por el
canal medido de siempre, sin necesidad de tocar una flecha. instrAtk
+0.012 residual de las vocaciones forzadas. El canal de roles de la
fase 3 está vivo y es observable.

## 6. Análisis de balance: ninguna táctica domina y los costes se ven

### 6.1 La respuesta a la aceptación

**Ningún brazo gana siempre.** La evidencia es cruzada:

- **El mejor brazo depende del escenario y de la métrica.** En A mandan
  en puntos extremo (2.65) y moderado (2.64); en B empatan extremo y
  desacople (0.76) con moderado detrás (0.75). En diferencia de goles
  del escenario B el mejor es el muro/desacople (−0.97/−0.96 contra
  −1.00 del extremo). En eficiencia por coste, duty-ataque es el mejor
  de A (+0.139 GF por −0.02 de forma) y en B cae al pelotón (+0.018 pts
  extra, contra +0.039 en A).
- **Las instrucciones ofensivas y defensivas hacen el viaje inverso —
  la evidencia cruzada más limpia.** En A el fondo de la tabla son los
  brazos defensivos (repliegue 0.000, marcaje −0.002, duty-atras −0.006,
  muro −0.010 pts extra: su defensa no se valora contra un rival de
  λ 0.6 y el ataque que ceden sí se nota). En B el fondo son los brazos
  de instrucción ofensiva (equipo-directa +0.012, apoyo-espalda +0.018,
  duty-ataque +0.018: su coste de conceder aparece cuando el rival
  tiene λ 1.9) mientras los defensivos trepan al centro (muro +0.042,
  duty-atras +0.027, repliegue +0.022). Ninguna familia es buena en las
  dos casas: es exactamente la firma de no-dominancia que el spec pide.
- **equipo-directa no sale del ruido positivo en ningún escenario**
  (+0.016/+0.012 pts extra): su trueque es estructural — en B se paga
  lo ganado casi al céntimo (+0.016 GF contra +0.015 GC).
- **Nadie sale gratis.** Todo brazo no trivial paga algo observable:
  forma (extremo −1.05/p, desacople −0.60, moderado −0.48), cohesión
  (extremo 70%, patron-geo 55%, desacople 70%), exposición defensiva
  medida en goles (duty-ataque y equipo-directa en B), o ataque cedido
  (muro −0.152 GF en A, z=−4.2).

### 6.2 La lectura incómoda (hallazgos de balance, documentados sin tocar)

1. **El canal duty está barato.** +4.7% de ataque por wear 0.02 y un
  coste defensivo que solo se nota contra rivales fuertes. La fuente:
  `Subir al Ataque` acumula +0.5×w×q por jugador en instrAtk y el cap
  ±4 con ×0.016 da hasta +6.4% teórico, mientras su único coste físico
  es 0.03×w por jugador — una fracción del que paga cualquier flecha.
  No domina (en B es neutro y no crea ni amplitud ni patrones ni
  presión), pero en su nicho es la opción más eficiente de la tabla.
  Candidato a revisión de costes si el usuario lo decide — medido, no
  reajustado aquí.
2. **El desacople geométrico no es una trampa perdedora en un partido
  aislado.** Presión máxima con bloque hundido paga cohesión 70/exec
  0.80 y aun así concedeMul 0.939 — en B empata en puntos con el mejor
  brazo. La erosión se come el 20% de lo prometido y las rupturas se
  narran, pero el verdadero contrapeso vuelve a ser el desgaste crónico
  (−0.60 forma/partido), no la ejecución. Es coherente con el diseño
  (la penalización geométrica se calibró como erosión, no como
  imposibilidad) y queda medido: el exploit no es dominante pero
  tampoco es perdedor — su precio real es la reverberación física.
3. **El control neutro no gana nunca en puntos dentro del partido
  aislado** — y es lo correcto: si hacer algo sensato no mejorara a no
  hacer nada, la pizarra sería decorativa. Lo que la tabla muestra es
  que el moderado captura casi todo el valor del extremo en A (2.64 vs
  2.65) por menos de la mitad de su coste físico — la tensión
  sensato/barbaridad que c2/c3 ya midieron se conserva con los canales
  nuevos.
4. **El apoyo «Desmarque Espalda» rinde poco con estos delanteros**:
  instrAtk +0.010 — el paceFactor de los delanteros del Málaga 2000/01
  limita el canal. No es un canal muerto: es dependiente de atributos
  por diseño, y la medición lo confirma en la dirección honesta (poco
  con piernas medias, más con piernas rápidas — el paceFactor gobierna).

### 6.3 La limitación estructural de la medición (heredada, vigente)

El Monte Carlo mide UN partido aislado. El coste crónico del desgaste
—la forma baja reverbera en `userStrength()` y deprime el λ de los
partidos siguientes— está fuera de la ventana de medición, así que la
tabla favorece estructuralmente a las tácticas caras. Ya documentado en
TACTICA-PARIDAD §7.3 como el contrapeso verdadero del modelo: las
lecturas de puntos de esta tabla son el límite optimista de cada brazo,
y la comparación entre brazos del mismo coste físico es la comparación
limpia. Medir la reverberación exigiría simular rachas de partidos
encadenados con recuperación — trabajo posterior candidato, fuera de
T7.

## 7. Verificación del instrumento

Pasada completa 2026-12-15, N=4000 × 14 brazos × 2 escenarios (~100 s
de cómputo): **0 errores JS, 0 fallos de coherencia**. Los invariantes
verificados en cada pasada: control neutro bit a bit (atkMul=1,
concedeMul=1, wear=0, 0 firmas), extremo/muro/moderado dentro de sus
cotas históricas, cohesión geométrica cero en los brazos coherentes y
terminal 70/pressBlock 1/penalty 30/exec 0.8 en el desacople, patrones
T1 con su frecuencia honesta y sinremate intacto, signos empíricos
nunca significativamente opuestos al multiplicador, razón≈atkMul en
ambos escenarios, más las coherencias nuevas de cada canal aislado
(repliegue defiende y cuesta ataque, marcaje defiende y desgasta, duty
de ataque sube instr y expone, duty de atrás defiende sin desgaste,
espalda paga su coste constitutivo, equipo directo trueca ataque por
defensa) y las tres auditorías deterministas de §5.

Uso: `node tools/visual/mide-tactica-real.mjs <url> [N]` — imprime las
dos tablas, las diferencias contra control por escenario, la matriz de
dominancia y la auditoría determinista. No es un smoke: no forma parte
de la batería de verificación continua, es el instrumento de medida de
la línea.

## 8. Trabajo posterior propuesto (no es T7)

- **Reverberación del desgaste**: medir rachas encadenadas (N partidos
  seguidos con recuperación y userStrength vivo) para cerrar la
  limitación de §6.3 — la ventana de un partido favorece a las tácticas
  caras y es la frontera actual de honestidad del banco.
- **Coste del canal duty**: si el usuario lo decide, reajustar el
  desgaste de `Subir al Ataque`/`Libertad Total` a la luz de §6.2.1 —
  hoy es la opción más eficiente de la tabla en su nicho.
- **Observabilidad de lo ignorado**: exponer en `instr` las flechas
  caídas por micro-flecha, los patrones descartados por dedupe o por
  recepción improductiva y el desglose numérico de los ajustes de
  equipo — hoy solo se publica qué se leyó, no qué se ignoró ni cuánto
  aportó cada ajuste (§2, último bloque).
- **Marcaje por objetivo en el partido real**: el objetivo solo gobierna
  la sim 2D; la invariante de §5.1 obligará a actualizar este documento
  si se implementa.
- **Zonas de presión (`trapZones`)**: sin consumidor en partido ni sim
  — o reciben consumidor honesto o conviene dejar de presentarlas como
  herramienta táctica. Ya inventariado en 01-AUDITORIA; aquí queda
  confirmado con la lectura del motor.
