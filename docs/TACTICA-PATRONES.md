# TÁCTICA — Patrones de jugada como suceso probabilístico (T1)

Diseño y calibración del consumidor de los pasos encadenados de la pizarra
(spec SEGUNDO-ENTRENADOR §03.9, tarea T1 de docs/PENDIENTE-SEGUNDO-ENTRENADOR.md).
Leer antes de tocar `proAdvancedView`/`tacticalReport`/`matchEvents` en
`public/js/league.js` o la serialización de `public/tacpro.html`.

## 1. El hueco que cierra

El receptor (`toSlot`) y el remate (`shotX`/`shotY`) ya viajaban en
`tactics.pro.slots[k].arrows` desde el trasplante 3c, pero el motor no los
leía: `proAdvancedView()` solo medía vectores (dx/dy) por slot. La jugada
dibujada era preferencia direccional, no patrón. Además la serialización
de la pizarra TIRABA los pasos `shot` (no tienen flecha propia), así que
las secuencias que el asesor añade —«Añade la secuencia completa al patrón
persistido»— llegaban al motor sin remate: la promesa era decorativa y
eso violaba §03.12.

## 2. Qué es un patrón (detección)

Un patrón de finalización es una flecha `arrow_cut` (pase) que tiene LAS
DOS cosas: `toSlot` (receptor identificado) y `shotX/shotY` (remate
dibujado). Sin receptor no hay finalizador; sin remate no hay patrón —
es circulación, que ya cobra por el canal de vectores de siempre.

Elementos del spec §03.9 y su traducción:

- **Condición de inicio**: no se simula; el resultado probabilístico la
  absorbe (el patrón es posibilidad, nunca coreografía).
- **Zona objetivo**: el destino del pase (`toX/toY`, marco horizontal
  normalizado: x 0.03→0.97 propia→contraria, y 0.05→0.95 banda→banda).
- **Participantes y roles**: pasador (slot de la flecha) y finalizador
  (`toSlot`). El encadenado se detecta por proximidad espacial: si el
  receptor tiene además una `arrow_run` que termina cerca del punto de
  recepción (≤0.14 en distancia normalizada), la jugada es run→pass→shot
  completa — el desmarque temporiza la llegada.
- **Requisito de atributo**: PA del pasador y TI del finalizador, leídos
  del jugador que OCUPA el slot hoy (una sustitución cambia la ejecución —
  honestidad automática, el patrón no queda esclavizado al titular de
  verano).
- **Respuesta defensiva probable / coste**: cada patrón suma complejidad
  de coordinación (caos pequeño, entra en cohesión por el canal medido de
  siempre) y el beneficio entero se escala por `exec` — la erosión por
  cohesión es la contrapartida viva: el patrón falla honestamente pero no
  desaparece.
- **Resultado probabilístico**: contribución acotada al multiplicador de
  ataque y sucesos de partido de los canales existentes — nunca gol
  garantizado.

## 3. Fuerza del patrón

```
profundidad  = clamp((toX - 0.55) / 0.30, 0, 1)     — recepción más allá del centro
centralidad  = clamp(1 - |shotY - 0.5| * 2.5, 0.25, 1) — remate por dentro
encadenado   = 1 si hay carrera temporizada, 0.55 si no
qPase        = clamp(PA pasador / 78, 0.72, 1.18)
qDefinicion  = clamp(TI finalizador / 78, 0.72, 1.18)
fuerza       = profundidad * (0.5 + 0.5 * centralidad) * encadenado * qPase * qDefinicion
```

Reglas anti-spam (el minmaxeo documentado):

- Un mismo finalizador no puede culminar dos jugadas a la vez: por
  receptor solo cuenta el patrón más fuerte.
- Tope por patrón 0.9 de fuerza y tope agregado 1.8 — dos o tres
  combinaciones bien ensayadas agotan el canal; la cuarta no compra nada.
- Caos +0.008 por patrón (coordinación fina) — entra en cohesión por la
  fórmula intacta de TACTICA-COHESION.

## 4. Consumidor en el informe

`contribución = fuerza * 0.022` por patrón, sumada al saco de beneficios
de ataque (`atkPos`, misma escala `exec` que todo lo demás) y al canal
que corresponda por geometría:

- recepción/remate abiertos (|y - 0.5| > 0.17 en cualquiera de los dos)
  → canal `lane` (bandas);
- si no → canal `run` (desmarque por dentro).

El finalizador entra en la bolsa de actores del canal con ese peso — la
bolsa `attackActors.lane` nace con este consumidor (antes el canal lane
no tenía actores y el goleador caía al sorteo genérico). Los coeficientes
de agregación, los clamps (atkMul 0.86-1.15, concedeMul 0.84-1.18) y la
fórmula de cohesión NO se tocan: el patrón es un sumando más dentro de
los topes documentados en TACTICA-PARIDAD, no un reequilibrio.

Magnitud esperada: una jugada ensayada completa con buenos ejecutores
(fuerza ~0.8-1.0) vale +1,8-2,2% de esperanza de gol; el dibujo de
fábrica —sin flechas— produce exactamente cero y el informe neutro queda
bit a bit (los saves legados migrados tampoco traen receptor ni remate:
cero patrones, invariante de migración intacta).

## 5. Suceso de partido

Los goles de excedente siguen sorteando canal por peso como siempre
(TACTICA-PARIDAD §9.4). Cuando el actor elegido es el finalizador de un
patrón en ese canal, la crónica lo narra como jugada ensayada — tipo de
suceso existente (`goal` con `tactical` run/lane), con `pattern: true`
de metadato de observabilidad (§03.11) y el pasador en los parámetros:

> «¡Gol de {p}! La jugada ensayada sale como en la pizarra: {q} habilita
> en la zona dibujada.»

La erosión por cohesión es la de siempre: `exec` escala el beneficio y el
lambda erosionado alimenta las rupturas narradas — el finalizador de un
patrón encadenado es actor de carrera, así que las rupturas le firman a
él cuando le toca fallar. Nada de esto es un canal nuevo: es la misma
máquina, alimentada con peso honesto.

## 6. Serialización enriquecida (tacpro.html)

Los pasos `shot` siguen sin flecha propia, pero en `snapshot()` cada paso
de remate alimenta el ÚLTIMO pase anterior cuyo receptor es el rematador:
si ese pase no traía remate propio (los dibujados a mano sí lo traen),
hereda `shotX/shotY` del paso shot. Así las secuencias del asesor —que
terminan en un paso `shot`— llegan al motor como patrón completo y la
promesa «Añade la secuencia completa al patrón persistido» deja de ser
decorativa.

## 7. Medición (Monte Carlo 2026-12-15, N=4000 por brazo, Málaga-Zaragoza J1)

Brazos nuevos en `mide-tactica-real.mjs` sobre el mismo prepartido de la
línea: `patron` (fábrica + jugada ensayada completa por dentro), `sinremate`
(las MISMAS flechas sin receptor ni remate — el mundo pre-T1, aislamiento
del automatismo) y `patron-geo` (patrón + desacople geométrico — la erosión).

| brazo | atkMul | concede | cohes | GF/p | dif vs control | firmaOf | goles patrón/1000 |
|---|---|---|---|---|---|---|---|
| control | 1.0000 | 1.0000 | 100% | 2.676 ±0.026 | — | 0.0% | 0.0 |
| patron | 1.0250 | 1.0133 | 82% | 2.748 ±0.026 | **+0.071 ±0.037 (z=1.9)** | 7.0% | 40.3 |
| sinremate | 1.0081 | 1.0129 | 83% | 2.696 ±0.026 | +0.020 ±0.037 (z=0.5) | 2.1% | 0.0 |
| patron-geo | 1.0178 | 0.9596 | 55% | 2.729 ±0.026 | +0.053 ±0.037 (z=1.4) | 5.1% | 21.3 |

Lecturas:

- **El automatismo aporta +1,7pp de atkMul sobre la preferencia
  direccional** (1.0250 vs 1.0081 de las mismas flechas sin receptor ni
  remate) y triplica la firma ofensiva (7.0% vs 2.1%). El efecto empírico
  reproduce el informe (ratio 1.0265 vs atkMul 1.0250, desvío 0.0015) —
  el acoplamiento no amplifica ni regala.
- **Frecuencia honesta**: ~40 goles de jugada ensayada por 1000 partidos
  con UNA combinación ensayada — visible sin ser machacona. El control
  neutro sigue en cero bit a bit y `sinremate` no produce ni detecta
  ningún patrón: el mundo anterior queda intacto.
- **La erosión baja la probabilidad sin apagarla**: con el desacople
  geométrico encima (cohesión 55, ejecución 0.70) la frecuencia cae de
  40.3 a 21.3 por 1000 y atkMul de 1.0250 a 1.0178 — el patrón falla
  honestamente, no desaparece. La verificación analítica del smoke fija
  además la proporción exacta: el peso del canal se erosiona en el ratio
  del exec (0.7954 = 0.70/0.88 medido bit a bit).
- **Costes observables**: concedeMul 1.0133 (la exposición de comprometer
  gente en la combinación), caos de coordinación y desgaste de las
  carreras por los canales medidos de siempre. Todo dentro de los topes
  documentados (atkMul 0.86-1.15): una combinación no domina, un repertorio
  completo (tope agregado 1.8) no puede pasar de ~+4% antes de erosión.
- z=1.9 en el diferencial de goles: significativo al 95% solo por el
  margen. Es la magnitud buscada — una jugada ensayada es UNA pieza del
  dibujo, no un martillo.
