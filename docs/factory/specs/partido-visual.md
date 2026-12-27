# SPEC — Partido visual 2D (visor sobre el sim existente)

Depende de: motor de partido (`league.js simMatch`/`matchEvents`), la
crónica ya existente. Es la fase 3 del ROADMAP, nunca hecha. **Coste alto:
dividir en slices.**

Referencia: PCF5 tenía partido 3D interactivo/visionado/resultados. Lo
nuestro es 2D sobre los eventos del sim — sin motor físico nuevo, el visor
*anima lo que el sim ya decidió*.

## Reglas

1. El visor reproduce `matchEvents` sobre un campo 2D (canvas/SVG) con
   los 22 puntos moviéndose por zonas según el estado del partido;
   los eventos narrados ya llevan actor, canal táctico y minuto.
2. Modos: resultado rápido (hoy), crónica (hoy), **visual** (nuevo) y
   combinado visual+crónica.
3. Velocidades ×1/×2/×4 y salto a evento; pausa para cambios (la
   alineación/táctica se toca en vivo como en PCF5: CAMBIO).
4. La táctica PRO se ve: flechas de los jugadores representadas en las
   rutas de los puntos; los goles firmados por canal recrean la jugada
   (desmarque/ presión/ ruptura de cohesión).
5. NO es interactivo de momento (sin joystick); decisión en PREGUNTAS.

## Slices del backlog

- V1: campo, puntos, balón por fases de posesión, eventos puntuales
  (gol/tarjeta/cambio) sobre la línea temporal de matchEvents.
- V2: cambios en vivo durante pausa; efectos inmediatos en el sim restante.
- V3: recreación de jugadas firmadas por canal táctico.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Segundo / asesor | bajo→alto | Durante el visionado sugiere ajustes con evidencia («te están ganando la banda derecha»). |
| (resto) | — | Sin efecto. |

## Criterios

- Harness `smoke-partido-visual.mjs`: el visor reproduce los mismos
  eventos que la crónica (paridad de goles/minutos), velocidades
  funcionan, pausa+cambio aplica, firma táctica recreada.
