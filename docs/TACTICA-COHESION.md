# TÁCTICA — LA COHESIÓN ES REAL (decisión del usuario, 2026-12-11 noche)

Documento de diseño de la línea de cohesión. La decisión la tomó el usuario
en persona (relevo noche de PENDIENTE-PANTALLAS): **la cohesión entra de
verdad en el modelo del partido** — juntar piezas coherentes rinde más y
las chapucillas tácticas se pagan. Regla de la línea, igual que en c1-c3 y
en el trasplante: diseño escrito antes del código, canal exacto decidido
con números medidos, nada a ciegas.

## 1. INVENTARIO (medido leyendo el motor y sonda `tools/_probe-cohsplit.mjs`)

### 1.1 Qué es hoy la cohesión

`tacticalReport()` de league.js deriva la cohesión del dibujo rico
(`proAdvancedView`, único modelo vivo desde el paso 4 del trasplante):

```
cohesion = clamp(round(100 − chaos·85 − runLoad·12), 55, 100)
```

- **chaos** — media ponderada del exceso de longitud de flecha por jugador:
  `max(0, mag − 0.34)·w` por flecha, `mag = hypot(dx,dy)/34` en unidades
  de la siembra (24 = flecha máxima útil). Las flechas largas —más allá de
  ~11.6 unidades— son físicamente caóticas de sostener.
- **runLoad** — media ponderada de la longitud total de flecha: cuanto más
  movimiento dibujado, más difícil de ejecutar coordinadamente, aunque no
  sea caótico.
- **Solo eso.** La geometría posicional (línea de presión vs bloque,
  amplitud vs carriles) y los cruces de flechas NO alimentan la cohesión
  hoy — son candidatos de enriquecimiento (§5).

Propiedades del inventario:
- El dibujo neutro de fábrica (sin flechas, posiciones de la formación,
  presión 0.48, carriles abiertos) da chaos = runLoad = 0 → **cohesión
  exactamente 100**. La neutralidad de fábrica ya existe por construcción.
- La cohesión NO entra en ningún sorteo del partido: aparece solo en la
  línea factual del minuto 90. El caos SÍ cuesta por dentro de los
  multiplicadores (−chaos·0.050 al ataque, +chaos·0.045 al conceder) —
  eso es el coste estructural del movimiento contradictorio, distinto del
  coste de ejecución que aquí se diseña (§2.3, no es doble contabilidad:
  uno castiga los huecos que el dibujo abre, otro la capacidad del equipo
  de ejecutar lo prometido).

### 1.2 Descomposición exacta por término del banco (sonda, modelo rico)

Medida con `_probe-cohsplit.mjs` sobre los cuatro brazos de
`mide-tactica-real` (reconstrucción validada: la suma de términos reproduce
atkMul/concedeMul con error de máquina, ~1e-16). Valores en puntos
porcentuales de multiplicador:

| brazo | cohesión | atkPos | atkNeg | atkMul | conBen | conCost | concedeMul |
|---|---|---|---|---|---|---|---|
| control | 100 | +0.00 | 0.00 | **1.0000** | 0.00 | 0.00 | **1.0000** |
| moderado | 95 | +6.62 | −0.29 | **1.0634** | −3.45 | +2.75 | **0.9930** |
| extremo | 70 | +14.08 | −1.85 | **1.1223** | −8.45 | +7.24 | **0.9879** |
| muro | 82 | +1.60 | −7.23 | **0.9437** | −12.68 | +2.41 | **0.8973** |

(atkPos = suma de términos positivos para el usuario en atkMul; atkNeg =
suma de costes; conBen = suma de beneficios defensivos —negativos en
concedeMul—; conCost = costes defensivos.)

Lecturas del inventario que mandan el diseño:
- **El extremo del modelo rico tiene cohesión 70, no 55** — una flecha por
  jugador reparte menos caos que la suma vieja. El suelo 55 solo lo alcanza
  una chapucilla aún mayor (flechas largas en casi todo el once).
- **La defensa del extremo casi se cancela sola** (beneficio −8.45 vs
  coste +7.24): la línea alta, la amplitud y el caos se comen al pressing.
  Su concedeMul 0.9879 es espejismo de valor: paga exposición real.
- **El muro no está en el clamp** (0.8973, no 0.84): el modelo rico es
  más coherente que el viejo, como documentó el trasplante.
- El moderado —el dibujo de sentido común— retiene cohesión 95: el
  dibujo de la referencia es casi ejemplar. La diferenciación
  coherente/chapucero existe y es grande (95 vs 70 vs 55).

## 2. DISEÑO DEL CANAL — LA EJECUCIÓN

### 2.1 La regla, en una frase

**Todo lo que el dibujo promete solo se cumple si el equipo lo ejecuta
cohesionado; todo lo que el dibujo cuesta se paga siempre entero.**

Implementación exacta: cada término de la agregación se separa por signo
en beneficio (positivo para el usuario) y coste, en los dos
multiplicadores. Los beneficios se escalan por el factor de ejecución
`exec(cohesion)`; los costes quedan intactos:

```
atkMul     = 1 + atkPos·exec + atkNeg
concedeMul = 1 + conBen·exec + conCost
exec(coh)  = 0.70 + 0.30·(coh − 55)/45        (lineal, coh ∈ [55,100])
```

- `exec(100) = 1` **exacto** (0.70 + 0.30·45/45): el dibujo neutro de
  fábrica —y cualquier dibujo sin geometría activa, que no promete nada—
  queda bit a bit como antes. Doble anclaje: la cohesión de fábrica es
  100 y los términos son todos cero.
- `exec(55) = 0.70`: la chapucilla terminal ejecuta el 70% de lo que
  promete y paga el 100% de lo que cuesta.
- Elección del piso 0.70 con los números de §1.2: ver §2.2.

Ortogonalidad honesta: el canal TOCA atkMul/concedeMul — no es ortogonal
por construcción como la afinidad. Es la amplificación medida y
documentada que la regla de la línea permite, como en c2/c3: la
descomposición de §1.2 es exacta y el efecto queda medido en §4 antes de
cerrar. Lo que NO se toca: wear (el desgaste es coste físico, no de
ejecución), userStrength (sin canal cruzado nuevo), la fórmula de la
cohesión (los inputs caos/carga se quedan como están en este slice — el
enriquecimiento geométrico es el ladrillo siguiente, §5), los coeficientes
de agregación y los clamps, que se aplican después como siempre.

### 2.2 El efecto exacto sobre el banco (calculado, no estimado)

Con la descomposición medida de §1.2 y piso 0.70:

| brazo | exec | atkMul antes → después | concedeMul antes → después |
|---|---|---|---|
| control | 1.000 | 1.0000 → **1.0000** (bit a bit) | 1.0000 → **1.0000** |
| moderado | 0.967 | 1.0634 → **1.0612** (−0.2pp) | 0.9930 → **0.9941** |
| extremo | 0.800 | 1.1223 → **1.0941** (−2.8pp) | 0.9879 → **1.0048** |
| muro | 0.880 | 0.9437 → **0.9418** | 0.8973 → **0.9125** |

Decisión del piso, con la tabla delante:
- **El moderado apenas se mueve** (−0.2pp de ataque): el dibujo coherente
  no paga peaje — exactamente «juntar piezas coherentes rinde más».
- **El extremo pierde un cuarto de su ataque** y su defensa cambia de
  signo (0.988 → 1.005: ahora encaja MÁS que el neutro). La barbaridad
  sigue siendo la apuesta de más techo (+9.4% ataque vs +6.1% del
  moderado) pero deja de ser dominante: paga exposición real y ejecución
  rota. Eso es «las chapucillas se pagan» sin borrar la tensión
  moderado/extremo que c2 midió como buena.
- Pisos más bajos (0.55-0.65) castigarían al extremo hasta 1.08 y al
  muro hasta 0.92: se acercan peligrosamente a dominar por completo la
  variedad táctica — el dibujo ambicioso dejaría de tener sentido siempre.
  Piso 0.70 es el punto donde la chapucilla escuece de verdad y el
  abanico sigue abierto.
- **El muro pierde 1.5pp defensivos** (0.897 → 0.912): paga la dificultad
  honesta de ejecutar un repliegue total de manual (cohesión 82). Se
  documenta como lectura aceptada: el repliegue masivo largo ES difícil
  de coordinar; un muro con flechas más cortas conservaría más.

### 2.3 Por qué no es doble contabilidad con el caos

El caos ya costaba dentro de los multiplicadores (−0.050/+0.045). Ese
coste queda intacto y representa el daño estructural: movimientos largos
y cruzados abren huecos y estorban aunque el equipo ejecute bien. La
ejecución es el mecanismo distinto: aunque el dibujo no abriera huecos,
un equipo que no se entiende no convierte lo que el míster imagina. La
misma causa raíz (flechas excesivas) produce los dos efectos, como en el
fútbol real: el caos táctico a la vez desordena y esteriliza. Además la
carga de recorrido (runLoad) alimenta la cohesión sin costar nada en los
multiplicadores — no hay rescala pura.

### 2.4 La cohesión habla — decisión: rinde Y cuenta, con frecuencia honesta

El silencio ya existe y es correcto: al erosionarse el beneficio, el
Poisson de excedente produce menos goles de pizarra y la crónica causal
de c1 los narra menos — la ausencia es la primera firma. Pero una ausencia
no se lee. Pieza narrativa adicional, con el mismo estándar de honestidad
que las intervenciones defensivas de c1 (frecuencia = el lambda
contrafactual exacto):

- **Eventos de ruptura**: `poisson(baseL · erosAtk)` por partido, donde
  `erosAtk = atkPos·(1−exec)` es el beneficio de ataque que el dibujo
  prometía y la ejecución no convierte. Sin erosión, cero eventos —
  el neutro y el coherente no inventan teatro.
- Frecuencias calculadas sobre el banco (λ ≈ 2.7): moderado 0.6% de
  partidos con alguna ruptura, extremo ~7%. Raro incluso en la
  chapucilla — la ejecución rota se nota en el marcador, no en la
  machacona. Escala con lo chapucero que seas: una chapucilla terminal
  (cohesión 55, beneficios grandes) llega a verse varias veces.
- Actor honesto: sorteo ponderado entre los jugadores con flecha de
  ataque/presión dibujada (los que intentan lo pautado); si no hay, un
  atacante cualquiera del once. Tipo `'tactic'` SIN campo `tactical`
  (queda fuera del cómputo de firmas de los harnesses y de la atribución
  por canal; la clase visual `ev--tactic` se mantiene).
- Clave i18n: «{p} arranca la jugada pautada pero nadie le acompaña: el
  equipo no se entiende.» — factual, sin inventar resultado.
- La defensa erosionada NO narra eventos simétricos en este slice: el
  informe del 90' cubre el agregado y doblar canales negativos sería
  ruido. Decisión de alcance documentada.
- **La línea factual del 90' aprende la ejecución**: la plantilla del
  informe pasa a incluir «ejecución {exec}%» — es el puente explícito
  entre «cohesión 70%» y por qué el ataque cayó. Cuando exec es 100%
  la cifra es redundante pero consistente (enseña la mecánica siempre).

### 2.5 Lo que NO es este slice

- El enriquecimiento geométrico de la fórmula (§5) — ladrillo siguiente.
- Ningún cambio en wear, afinidad, roles, userStrength, sliders,
  coeficientes, clamps ni en la fórmula de cohesión.
- Ningún bonus por encima del neutro: la cohesión nunca REGALA nada que
  el dibujo no prometiera — el universo real no paga ni gana por defecto
  y el poder del usuario no se infla gratis (la advertencia de §7.4.1 de
  TACTICA-PARIDAD sigue vigente).

## 3. VERIFICACIÓN (diseño cerrado antes de codificar)

1. **mide-tactica-real N=4000**: la validación interna ratio≈atkMul debe
   seguir pasando con los NUEVOS multiplicadores (el acoplamiento de
   Poisson no sabe nada del canal — reproduce lo que el informe mande).
   Control clavado bit a bit (atkMul 1.0000 exacto). La diferencia
   moderado/extremo en GF debe ser medible con error estándar. El extremo
   sigue pasando sus chequeos de coherencia (atkMul 1.094 > 1.04, wear
   intacto).
2. **smoke-tactica-real**: la migración forzosa y la firma existente
   quedan íntegras; se añade la firma de ruptura — cirugía de dibujo
   chapucero + barrido de semillas hasta un partido con evento de
   ruptura, narrado por la vía UI, actor con instrucción dibujada,
   ausente en el control neutro.
3. **mide-roles**: la ortogonalidad bit a bit de la afinidad se conserva
   (la cirugía de arrastre preserva vectores y anchura → misma cohesión
   → mismo exec → multiplicadores idénticos entre brazos).
4. Regresión íntegra en orden: smoke-tactica-real, mide-tactica-real
   N=1000, mide-roles, smoke-tacpro, smoke-grabacion, smoke-predefinidas,
   smoke-continuidad, npm test 18/18, npm run build.

## 4. RESULTADO — MEDICIÓN REAL (2026-12-11 noche, implementado y verificado en verde)

Implementado exactamente lo decidido en §2, sin una coma de más: split por
signo de los términos, exec lineal con piso 0.70 y exactamente 1 en
cohesión 100, beneficios escalados y costes intactos en los dos
multiplicadores, canales de `_influence` escalados por el mismo exec
(honestidad de superficie — el sorteo ponderado es invariante de escala),
eventos de ruptura con el lambda contrafactual exacto y la línea factual
del 90' con «ejecución {exec}%». Verificación de las predicciones del
diseño con la misma sonda `_probe-cohsplit.mjs`: **los cuatro brazos
reproducen los multiplicadores predichos en §2.2 con diferencia 0.0000**
(control 1.0000/1.0000 bit a bit, moderado 1.0612/0.9941, extremo
1.0941/1.0048, muro 0.9418/0.9125). El canal hace exactamente lo que el
diseño calculó — ni más ni menos.

### 4.1 La tabla Monte Carlo (mide-tactica-real, N=4000, 0 errores JS)

| brazo | atkMul | concedeMul | cohesión | GF/p ±se | GC/p ±se | firma of. | firma def. | forma/p |
|---|---|---|---|---|---|---|---|---|
| control | 1.0000 | 1.0000 | 100% | 2.725 ±0.026 | 0.599 ±0.012 | 0% | 0% | −3.50 |
| moderado | 1.0612 | 0.9941 | 95% | 2.903 ±0.027 (**+0.178 ±0.037, z=4.8**) | 0.580 ±0.012 | 15.4% | 0.3% | −3.98 |
| extremo | 1.0941 | 1.0048 | 70% | 3.005 ±0.027 (**+0.280 ±0.038, z=7.4**) | 0.565 ±0.012 | 23.4% | 0.0% | −4.55 |
| muro | 0.9418 | 0.9125 | 82% | 2.573 ±0.025 (−0.152 ±0.036, z=−4.2) | 0.546 ±0.012 (−0.053 ±0.017) | 0% | 5.5% | −3.83 |

Validaciones internas, todas en verde:
- **Control clavado bit a bit**: atkMul/concedeMul exactamente 1, mismas
  series de semillas — el neutro no paga ni gana nada por defecto, la
  exigencia central del diseño.
- **ratio≈atkMul con los multiplicadores NUEVOS**: desvíos 0.0042 /
  0.0087 / 0.0024, dentro de la tolerancia 0.05 — el acoplamiento de
  Poisson reproduce el multiplicador erosionado: el canal existe en el
  partido real, no solo en el informe.
- **La erosión es medible con error estándar**: el extremo pierde ~0.07
  goles/partido respecto a lo que daría sin erosión (atkMul 1.1223 →
  1.0941 es −2.5% sobre λ≈2.8; el c3 medía +0.348 con el mismo dibujo y
  ahora mide +0.280, z=7.4 — la pérdida de la chapucilla está muy lejos
  del ruido) mientras el moderado conserva casi todo (+0.178 vs +0.182
  de c3 — el peaje del dibujo coherente es invisible). Esa ES la
  diferencia coherente/chapucero exigida por la tanda, medida.
- **La firma ofensiva del extremo baja 29.6% → 23.4%**: el silencio es la
  primera firma — menos goles de pizarra narrados porque la ejecución no
  convierte lo prometido. La firma defensiva del extremo desaparece
  (0.0%): con concedeMul > 1 no hay exceso defendible que narrar —
  coherente con el modelo, no un fallo.
- Coste de forma medido exactamente el teórico en todos los brazos (wear
  intacto — el canal no toca el desgaste).
- Lectura honesta del GC del extremo: concedeMul 1.0048 espera +0.5%
  goles encajados y el banco mide −0.034 ±0.017 (~2σ al lado contrario)
  — ruido de Monte Carlo sin pareado exacto, documentado; la erosión
  defensiva real se lee en la comparación de multiplicadores y en el
  muro, no en este número ligado al azar.

### 4.2 La firma de ruptura end-to-end (smoke-tactica-real extendido, verde)

- Erosión activa en el dibujo de estrés: cohesión 77 → ejecución 84.7%,
  erosAtk 0.0127.
- Barrido de 1500 semillas: **46 partidos con ruptura (3.1%)** — la
  frecuencia predicha en el diseño (~3.4% para este dibujo) se confirma;
  rara, nunca machacona, y escala con lo chapucero que seas.
- **Las 46 rupturas las firman jugadores CON flecha de ataque dibujada**
  (0 falsas atribuciones) — el que intenta lo pautado es quien se queda
  solo.
- Partido real por la vía UI con la semilla sembrada: «Valdés arranca la
  jugada pautada pero nadie le acompaña: el equipo no se entiende.» al
  17', presente en el DOM con la clase visual `ev--tactic`, tipo
  `'tactic'` sin campo `tactical` — fuera del cómputo de firmas de canal,
  como manda el diseño.
- La línea factual del 90' enseña la mecánica: «Informe táctico: ataque
  +5%, goles encajados −5%, cohesión 77%, ejecución 85%, desgaste 98%.»
- Control neutro: cero eventos tipo tactic en 30 semillas — sin erosión
  no hay teatro.
- Las verificaciones c1/paso 4 del smoke (migración forzosa bit-exacta,
  gol de excedente + intervención defensiva por la vía UI, actor correcto,
  Pichichi coherente, persistencia sin metadatos transitorios) quedan
  ÍNTEGRAS en verde con el canal activo.

### 4.3 Regresión íntegra (orden mandatado, todo en verde)

1. smoke-tactica-real — verde íntegro con la sección de ruptura.
2. mide-tactica-real N=1000 — 0 fallos de coherencia (la aserción vieja
   «extremo concedeMul < 1» se actualizó a la invariante nueva del diseño:
   el extremo encaja MÁS que el neutro, documentado en el propio harness).
3. mide-roles — verde: la ortogonalidad de la afinidad se conserva BIT A
   BIT con el canal activo (atkMulNormal === atkMulDrag =
   1.0611673268736996 — la erosión es idéntica en ambos brazos porque la
   cirugía de arrastre preserva vectores y anchura → misma cohesión →
   mismo exec, exactamente como predijo §3.3).
4. smoke-tacpro, smoke-grabacion, smoke-predefinidas, smoke-continuidad —
   verdes.
5. npm test 18/18 — verde. npm run build — verde.

### 4.4 Lectura honesta del cambio

La cohesión ya no es un número cosmético: es la ejecución de lo dibujado.
El dibujo de sentido común no paga peaje visible (−0.2pp de multiplicador,
dentro del ruido de un partido), la barbaridad pierde un cuarto de su
promesa de ataque y se expone de verdad en defensa, y el muro paga la
dificultad honesta de coordinar un repliegue total. La tensión
moderado/extremo se INVIERTE parcialmente en el sentido que el usuario
pidió: el extremo sigue siendo el techo alto de ataque (+9.4% vs +6.1%)
pero ya no es dominante — paga exposición, ejecución rota y el doble de
desgaste con reverberación. El jugador lo ve en la crónica (rupturas
rarísimas cuando el dibujo es sensato, presentes cuando es chapucero) y
lo entiende en la línea factual («ejecución 85%»).

Limitaciones honestas del slice, enteras:
- La cohesión sigue leyendo SOLO flechas: la incoherencia geométrica pura
  (presión alta con bloque hundido, bandas sin amplitud) no baja la
  cohesión todavía — es el ladrillo siguiente, diseño apuntado en §5.
  Consecuencia visible: un dibujo sin flechas pero geométricamente
  contradictorio mantiene cohesión 100 y ejecuta todo.
- La erosión defensiva no narra eventos simétricos (decisión de alcance
  de §2.4) — el muro erosionado se nota en el marcador y en el informe,
  no en la crónica.
- Las rupturas son necesariamente raras en los dibujos razonables (~0.6%
  en el moderado): un jugador coherente puede no ver una en temporadas —
  correcto por diseño, pero conviene que el usuario lo sepa.
- El i18n de la página tacpro sigue siendo deuda de otra línea.

## 5. SIGUIENTE LADRILLO DE LA LÍNEA — LA FÓRMULA GEOMÉTRICA (diseño apuntado, NO implementado)

La cohesión hoy solo lee flechas. Las piezas geométricas del dibujo que
el inventario deja fuera, con la propuesta exacta apuntada para el
siguiente slice de esta línea:

- **Línea de presión vs bloque**: el exploit clásico —presión máxima con
  bloque hundido— hoy sale casi gratis (el pressing da beneficio en los
  dos multiplicadores y el `line` agregado se cancela). Término propuesto:
  cuando pressNorm y la desviación del bloque tiran en signos opuestos,
  incoherencia ∝ min(|pressNorm|, |blockDev|) con ambos |·| > 0.15 —
  penalización de cohesión a calibrar midiendo como aquí.
- **Amplitud vs carriles**: bandas abiertas (focus 2) con el ataque
  estrechado de verdad (width < 0) es una contradicción; el espejo
  (por dentro con amplitud abierta) también. focus 1 mixto no exige nada.
- **Cruces de flechas**: trayectorias que se intersectan literalmente.
  OJO semántico: las rotaciones de verdad (carrilero sube, extremo cae)
  TAMBIÉN cruzan trayectorias y son fútbol coherente — este término es el
  más arriesgado de los tres y quizá no entre nunca; decidir con sonda.
- **Marcaje individual sin presión**: instrucción defensiva pasiva pero
  pegajosa — dudoso, documentar la discusión antes de tocar nada.

Cada término nuevo exige la misma disciplina: neutralidad de fábrica
exacta (todos los términos son cero en el dibujo sembrado), medición
Monte Carlo del efecto y decisión con la tabla delante.

## 6. LA FÓRMULA GEOMÉTRICA — SLICE PRESIÓN VS BLOQUE (diseño cerrado ANTES del código, 2026-12-11 noche IV)

La sesión paralela ya cerró y commiteó la táctica en dos niveles
(`d24dd1f`, relevo `82e266e`; después `7bd0124` añadió la pizarra simple
arrastrable dentro de GENERAL): ambas pestañas escriben el mismo
`tactics.pro` que gobierna el partido. Eso no cambia este diseño, pero sí
acota una interacción importante: mover solo `pressureLineX` con el bloque
de fábrica NO es una contradicción geométrica — la propia línea de presión
ya entra en `line` como compromiso de altura. El exploit que aquí se castiga
exige separar además las posiciones defensivas en la dirección contraria.
Tras `7bd0124` puede dibujarse tanto en Avanzadas como en la pizarra simple
de GENERAL (línea dorada alta + chapas defensivas retrasadas en «Sin
balón») o cargarse como esquema; no es un rincón escondido de la UI pro.

### 6.1 Inventario medido (sonda `tools/_probe-geocoh.mjs`, antes de tocar el motor)

La sonda reconstruye la geometría de referencia de `proAdvancedView` sin
modificar el juego y mide los cuatro brazos del banco más dibujos aislados.
Lecturas centrales:

| dibujo | pressNorm | blockDev | width/focus | cohesión actual | atkMul/concedeMul actual | lectura |
|---|---:|---:|---|---:|---|---|
| control | 0 | 0 | 0 / mixto | 100 | 1.0000 / 1.0000 | neutro exacto |
| moderado | +0.417 | +0.250 | +1.081 / bandas | 95 | 1.0612 / 0.9941 | signos coherentes |
| extremo | +1.000 | +0.750 | +2 / bandas | 70 | 1.0941 / 1.0048 | signos coherentes |
| muro | −0.583 | −0.916 | −2 / centro | 82 | 0.9418 / 0.9125 | signos coherentes |
| presión máxima + bloque hundido | +1.000 | −1.056 | 0 / mixto | **100** | **1.0046 / 0.9233** | exploit libre |
| versión moderada del exploit | +0.500 | −0.444 | 0 / mixto | **100** | 1.0076 / 0.9689 | exploit progresivo |
| presión baja + bloque alto | −1.000 | +1.500 | 0 / mixto | **100** | 1.0003 / 1.0387 | espejo incoherente |
| presión máxima + bloque alto | +1.000 | +1.500 | 0 / mixto | 100 | 1.0504 / 0.9766 | control coherente alto |
| presión máxima sin mover bloque | +1.000 | 0 | 0 / mixto | 100 | 1.0334 / 0.9586 | no es exploit |
| bloque hundido con presión neutra | 0 | −1.056 | 0 / mixto | 100 | 0.9712 / 0.9647 | no es exploit |

`blockDev` es la desviación media del bloque defensivo respecto al dibujo
de fábrica en las unidades del viejo slider de línea (`media x / 0.08`);
`pressNorm` es la línea de presión normalizada (−1…+1). Hoy `line` suma
ambos y se cancela en el exploit: presión máxima con bloque hundido queda
en `lineRaw −0.056`, prácticamente neutro, mientras el pressing conserva
su beneficio. Por eso la bolsa actual regala un concedeMul 0.9233 con
cohesión 100: exactamente el agujero señalado en §5.

Amplitud vs carriles, medido también:

| dibujo | width/focus | atkMul/concedeMul actual |
|---|---:|---|
| bandas con ataque estrecho | −2 / bandas | 0.9640 / 0.9880 |
| bandas con ataque abierto | +2 / bandas | 1.0360 / 1.0120 |
| por dentro con ataque abierto | +2 / centro | 0.9840 / 1.0120 |
| por dentro con ataque estrecho | −2 / centro | 1.0160 / 0.9880 |

La contradicción de amplitud NO sale gratis: `widthFocus` ya la cobra en
el multiplicador de ataque (−3.6pp en bandas-estrecho, −1.6pp en
centro-amplio). Una penalización adicional de cohesión apenas movería el
efecto (simulación con 15 puntos por contradicción terminal: concedeMul
0.9880 → 0.9901) y rozaría doble contabilidad con el coste directo. Se
documenta y NO entra en este slice.

Cruces de flechas, medido con sonda geométrica estricta: una rotación
canónica de manual en 4-4-2 Rombo —mediapunta que se suma a la espalda
del nueve y delantero que cae a recibir— produce exactamente UN cruce
literal de trayectorias (slots 8/9). Como el detector no puede distinguir
esa rotación coherente de una chapucilla, el término queda DESCARTADO por
semántica, no por pereza: penalizar cruces literales castigaría fútbol
correcto. El marcaje individual sin presión queda igualmente sin abrir;
no hay medición suficiente para decidirlo en este slice.

### 6.2 El término que sí entra: desacople presión/bloque

Fórmula exacta, en las variables ya medidas por `proAdvancedView`:

```
pressNorm = clamp((pressureLineX − 0.48) / 0.24, −1, 1)
blockDev  = (media x defensePos[1..10] − media x defenseRef[1..10]) / 0.08

si pressNorm · blockDev < 0:
    pbGap = clamp(min(
        max(|pressNorm| − 0.15, 0) / 0.85,
        max(|blockDev|  − 0.15, 0) / 0.85
    ), 0, 1)
si no:
    pbGap = 0

geomPenalty = 30 · pbGap
cohesion = clamp(round(100 − chaos·85 − runLoad·12 − geomPenalty), 55, 100)
```

Superficie de consulta exacta: `proAdvancedView` devuelve además
`pressNorm` y `blockDev` (las dos piezas que hoy van escondidas dentro de
`line`); `tacticalReport` expone `pressBlock` (0…1) y `geomPenalty`
(puntos de cohesión) como metadato informativo. No entran en wear, no
cambian la agregación y no son metadatos transitorios del save: son la
lectura honesta del dibujo, igual que chaos/runLoad.

Propiedades exigidas y cumplidas por construcción:

- **Neutralidad de fábrica exacta**: pressNorm = 0 y blockDev = 0 →
  pbGap = 0 → el control sigue bit a bit. También es cero con pressNorm 0
  o blockDev 0, así que la táctica simple de la sesión paralela no paga
  nada por mover solo la presión.
- **Zona muerta continua**: el umbral 0.15 evita castigar temblores de
  ratón, pero se descuenta del exceso en vez de activar el término de
  golpe; no hay salto discreto en 0.15.
- **Progresivo y simétrico de signo**: presión alta + bloque bajo y
  presión baja + bloque alto son las dos caras del mismo desacople. El
  factor limitante es el más pequeño de los dos — una contradicción no
  existe si uno de los lados está casi neutro.
- **Coeficiente 30 por anclaje medido, no por gusto**: el exploit terminal
  queda en cohesión 70, el mismo nivel que el extremo caótico de flechas
  del banco. La escala comparada fue:

| coeficiente terminal | exploit fuerte: cohesión/exec | concedeMul resultante |
|---:|---|---:|
| 25 | 75 / 0.8333 | 0.9361 |
| **30** | **70 / 0.8000** | **0.9387** |
| 35 | 65 / 0.7667 | 0.9412 |
| 40 | 60 / 0.7333 | 0.9438 |

25 dejaba la contradicción terminal claramente por encima del extremo de
flechas; 35-40 la hacían peor que el caos máximo medido pese a no tener
carga de movimiento. 30 es el punto de anclaje: chapucilla estructural
terminal = ejecución 80%, sin tocar el piso 0.70 ni los coeficientes del
informe.

### 6.3 Predicción exacta sobre el banco y los dibujos aislados

Con el coeficiente 30 la sonda predice (la implementación deberá
reproducir estas cifras con diferencia de máquina):

| dibujo | pbGap | penalización | cohesión antes → después | atkMul antes → después | concedeMul antes → después |
|---|---:|---:|---|---|---|
| control | 0 | 0 | 100 → **100** | 1.0000 → **1.0000** | 1.0000 → **1.0000** |
| moderado | 0 | 0 | 95 → **95** | 1.0612 → **1.0612** | 0.9941 → **0.9941** |
| extremo | 0 | 0 | 70 → **70** | 1.0941 → **1.0941** | 1.0048 → **1.0048** |
| muro | 0 | 0 | 82 → **82** | 0.9418 → **0.9418** | 0.9125 → **0.9125** |
| exploit fuerte | 1.000 | 30.00 | 100 → **70** | 1.0046 → **1.0013** | 0.9233 → **0.9387** |
| exploit moderado | 0.346 | 10.38 | 100 → **90** | 1.0076 → **1.0070** | 0.9689 → **0.9711** |
| espejo bajo/alto | 1.000 | 30.00 | 100 → **70** | 1.0003 → **0.9986** | 1.0387 → **1.0387** |
| coherente alto | 0 | 0 | 100 → **100** | 1.0504 → **1.0504** | 0.9766 → **0.9766** |

Lectura de la predicción: el exploit no queda prohibido ni convertido en
trampa absoluta — conserva parte del beneficio de presionar porque el piso
de ejecución es 0.70 —, pero deja de ejecutarlo gratis: la quinta parte de
lo prometido se erosiona ya en el dibujo terminal y cualquier flecha o
carga adicional lo acercará al suelo. Es exactamente el canal de ejecución
de §2, ahora alimentado por una incoherencia que no depende de flechas.

### 6.4 Verificación cerrada antes de codificar

1. Sonda post-implementación: las cifras de §6.3 se reproducen con
   diferencia de máquina; los cuatro brazos del banco quedan inalterados
   (penalización geométrica exactamente cero) y el control bit a bit.
2. Monte Carlo con `tools/visual/mide-tactica-real.mjs`: control clavado
   bit a bit; moderado/extremo/muro sin mover sus multiplicadores. El
   instrumento incorporará un brazo permanente del exploit presión/bloque
   para medir su efecto real en goles con error estándar — no basta la
   aritmética del informe.
3. `smoke-tactica-real`: la geometría produce teatro legible por el canal
   ya existente — ejecución 80% en la línea factual y rupturas de la
   jugada pautada sin necesidad de flechas — así que el harness debe
   añadir una sección acotada para el exploit geométrico (semillas, actor
   honesto de presión, DOM). Las secciones c1/cohesión de flechas quedan
   íntegras.
4. Regresión mandatada en orden: smoke-tactica-real, mide-tactica-real
   N=1000, mide-roles, smoke-tacpro, smoke-grabacion, smoke-predefinidas,
   smoke-continuidad, smoke-tactica-general (nuevo harness de la sesión
   paralela, por convivencia con GENERAL), npm test 18/18 y npm run build.

## 7. IMPLEMENTACIÓN Y MEDICIÓN — SLICE PRESIÓN/BLOQUE CERRADO (2026-12-11 noche IV)

### 7.1 Qué quedó implementado exactamente

- `proAdvancedView()` expone `pressNorm` y `blockDev` como piezas
  independientes; `line` sigue siendo exactamente la misma suma clampeada
  de antes — no se movió ni un coeficiente de agregación.
- `tacticalReport()` calcula `pressBlock` con la fórmula de §6.2 y descuenta
  `geomPenalty = 30·pressBlock` de la cohesión. `chaos`, `runLoad`, `wear`,
  la afinidad, los coeficientes del informe y los clamps quedan intactos.
- El informe expone `pressBlock` (0…1) y `geomPenalty` (puntos de cohesión)
  solo como lectura auditable del dibujo. El neutro de fábrica y cualquier
  dibujo con presión o bloque neutros quedan en cero.
- El canal de teatro no necesitó maquinaria nueva: la erosión ya existente
  produce rupturas y la línea factual enseña cohesión/ejecución. Lo nuevo
  verificado es que eso ocurre también sin una sola flecha dibujada, con
  actores honestos tomados de la presión pautada.

Nota de arqueología de commits, importante para no leer mal el historial:
mientras esta tanda se verificaba, la sesión paralela commiteó `7bd0124`
(la pizarra simple arrastrable) y ese commit arrastró consigo el diff ya
escrito de `public/js/league.js` — exactamente la implementación geométrica
de esta sección. No se reescribe historia: el motor quedó por tanto
commiteado bajo la etiqueta de la sesión paralela, y la presente tanda se
cierra con su diseño, sondas, harnesses y medición. Esta sesión NO tocó
`public/js/app.js` ni `public/css/styles.css`.

### 7.2 Verificación exacta con sonda

`node tools/_probe-geocoh.mjs` queda convertido en verificación permanente
de las predicciones de §6.3 — no es solo inventario. Resultado: **0 errores
JS, 0 fallos de verificación**. La geometría independiente reconstruida por
la sonda coincide con `proAdvancedView` sin desviación en todos los dibujos.

Lecturas centrales post-implementación:

| dibujo | pressBlock/penalización | cohesión | atkMul/concedeMul | veredicto |
|---|---:|---:|---:|---|
| control | 0 / 0 | **100** | **1.0000 / 1.0000** | neutro bit a bit |
| moderado | 0 / 0 | **95** | **1.0612 / 0.9941** | brazo histórico intacto |
| extremo | 0 / 0 | **70** | **1.0941 / 1.0048-1.0049** | brazo histórico intacto |
| muro | 0 / 0 | **82** | **0.9418 / 0.9125** | brazo histórico intacto |
| exploit fuerte | **1.000 / 30.00** | **70** | **1.0013 / 0.9387** | predicción exacta |
| exploit moderado | **0.346 / 10.37** | **90** | **1.0070 / 0.9711** | progresivo |
| presión baja + bloque alto | **1.000 / 30.00** | **70** | **0.9986 / 1.0387** | espejo castigado |
| presión alta + bloque alto | 0 / 0 | **100** | **1.0504 / 0.9766** | coherente sin castigo |
| presión alta sin mover bloque | 0 / 0 | **100** | **1.0334 / 0.9586** | no es exploit |
| bloque hundido con presión neutra | 0 / 0 | **100** | **0.9712 / 0.9647** | no es exploit |

El detector estricto de cruces sigue mostrando exactamente un cruce en la
rotación canónica 8/9, así que la decisión de descartar ese término queda
sostenida por evidencia. Las contradicciones de amplitud/carriles conservan
su coste directo de `widthFocus` y no reciben doble castigo. Además,
`tools/_probe-cohsplit.mjs` quedó actualizado al canal ya implementado y
reconstruye los cuatro multiplicadores históricos con error de máquina
(beneficio escalado por `exec`, coste intacto; 0 fallos).

### 7.3 Teatro end-to-end sin flechas

`node tools/visual/smoke-tactica-real.mjs` quedó ampliado con una sección
final aislada: fábrica + `pressureLineX 0.72` + bloque defensivo 0.12 más
hundido, sin flechas y con los tres carriles neutros. Resultado del pase:
**0 errores JS, 0 fallos funcionales**.

Medición del dibujo geométrico en el harness:

- cohesión **70**, `pressBlock 1`, penalización **30** y ejecución **80%**;
- `erosAtk 0.003287`, `configuredAttack 0`, cero actores de desmarque y 10
  actores de presión — la ruptura existe por presión colectiva, no por una
  flecha escondida;
- barrido de 2500 semillas sobre el mismo prepartido: **16 partidos con
  ruptura** (0.64%, rara honesta, no machacona), primera semilla 97, y
  **16/16** rupturas firmadas por un jugador con presión pautada;
- partido jugado por la vía UI con esa semilla: ruptura al 73' firmada por
  Valdés, presente en el DOM, y línea factual al 90':
  «ataque 0%, goles encajados −6%, cohesión 70%, ejecución 80%, desgaste
  58%»;
- la regresión de rupturas por flechas de la noche III quedó intacta en la
  misma pasada (46/1500 partidos con ruptura, 46/46 actores correctos).

El texto reutiliza «arranca la jugada pautada» porque la presión alta es
también una jugada colectiva pautada; el actor correcto y la línea factual
hacen legible la causa. No se inventó un tipo nuevo de evento ni se metió
metadato transitorio en el save.

### 7.4 Monte Carlo del exploit

`tools/visual/mide-tactica-real.mjs` incorpora ahora el quinto brazo
permanente `desacople` (presión máxima + bloque hundido). Los cuatro brazos
históricos tienen `pressBlock = geomPenalty = 0` exactamente y el control
sigue clavado en 1.0000/1.0000 con cohesión 100.

Regresión mandatada N=1000 por brazo, Málaga-Zaragoza J1:

- desacople: atkMul **1.0013**, concedeMul **0.9387**, wear 0.75, cohesión
  70%;
- diferencia contra control: GF **+0.037 ±0.072** y GC
  **−0.044 ±0.034**. La dirección defensiva es la esperada, todavía sin
  significación limpia a este N.

Medición complementaria N=4000 por brazo (mismo instrumento, para
documentar el efecto con error estándar útil):

| brazo | GF/partido | GC/partido | diferencia GF vs control | diferencia GC vs control |
|---|---:|---:|---:|---:|
| control | 2.673 ±0.026 | 0.606 ±0.012 | — | — |
| desacople | 2.696 ±0.026 | 0.557 ±0.012 | **+0.023 ±0.037 (z=0.6)** | **−0.049 ±0.017 (z≈−2.9)** |

La reducción esperada por el multiplicador sobre el lambda de control era
aproximadamente −0.037 goles (`0.606·(1−0.9387)`); la medida −0.049 ±0.017
es compatible con esa magnitud dentro del Monte Carlo aproximadamente
pareado documentado por el harness. El efecto ofensivo directo es ruido
compatible con cero, como debe ser: el exploit ya no promete casi nada en
ataque una vez erosionado. El coste físico sí existe por la presión
(wear 0.75; lesiones 26.5% vs 25.3% del control en esta pasada).

### 7.5 Decisión honesta sobre el residual del exploit

El slice cierra el agujero que venía en el encargo: **la contradicción ya
no se ejecuta gratis con cohesión 100**. No afirma otra cosa.

Límite estructural medido antes de cerrar: como el suelo de ejecución es
0.70, el canal de cohesión nunca puede quitar más del 30% de un beneficio.
El beneficio defensivo original del exploit terminal era unos −7.67pp en
`concedeMul`; en cohesión 70 queda en −6.13pp (0.9387) y ni siquiera en el
suelo absoluto bajaría de −5.37pp (0.9463). Por tanto la cohesión —incluso
perfectamente calibrada— NO puede convertir el exploit en mala idea por sí
sola: solo lo grava, lo desgasta y lo hace visible.

Con la medición encima de la mesa, la decisión de este slice es no añadir
un coste directo improvisado: eso sería un canal estructural nuevo en la
agregación (hueco entre líneas), no una penalización de cohesión, y exigiría
otro diseño con coeficiente, contrafactual y Monte Carlo propios. Queda
documentado como residuo vivo: presión máxima + bloque hundido puede seguir
siendo un trueque viable, pero ya no es gratis ni invisible. Si el usuario
quiere que sea tácticamente malo, el siguiente ladrillo debe ser ese coste
estructural explícito — no volver a subir el coeficiente 30, que apenas
movería el resultado por el piso de ejecución.

### 7.6 Regresión de cierre

En orden durante la tanda, en el puerto `http://127.0.0.1:5194/`. La
colisión de la sesión paralela queda explicada al final: los harnesses
sensibles a GENERAL se repitieron ya contra el HEAD final `80d1994`.

1. `node tools/visual/smoke-tactica-real.mjs` — PASS, 0 errores/0 fallos.
2. `node tools/visual/mide-tactica-real.mjs http://127.0.0.1:5194/ 1000` —
   PASS, 0 errores/0 fallos de coherencia.
3. Medición complementaria `mide-tactica-real` N=4000 — PASS.
4. `node tools/visual/mide-roles.mjs` — PASS, 0 fallos; ortogonalidad de
   afinidad exacta: `atkMul 1.0611673268736996` con y sin arrastre, efecto
   del arrastre −0.141 ±0.052 goles.
5. `node tools/visual/smoke-tacpro.mjs` — PASS contra el HEAD final. El
   harness se adaptó a la táctica en dos niveles: entra por AVANZADAS y usa
   GENERAL para los accesos de Tiradores/Alineación; no se cambió producto.
6. `node tools/visual/smoke-grabacion.mjs` — PASS íntegro.
7. `node tools/visual/smoke-predefinidas.mjs` — PASS íntegro.
8. `node tools/visual/smoke-continuidad.mjs` — PASS, 31/31.
9. `node tools/visual/smoke-tactica-general.mjs` — PASS contra el HEAD
   final, incluida la pizarra simple arrastrable de `7bd0124`.
10. `npm test` — **18/18 PASS**.
11. `npm run build` — PASS (warnings esperados de scripts clásicos).

Colisión cronológica documentada: `7bd0124`/`80d1994` aterrizaron a mitad
de la regresión. Los harnesses sensibles a la nueva pestaña GENERAL se
repitieron contra el HEAD final (`smoke-tactica-general` y `smoke-tacpro`);
los harnesses de motor no cambian su resultado porque el diff de league.js
que entró en `7bd0124` es exactamente el que ya habían medido.
