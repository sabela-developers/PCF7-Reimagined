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
