# SPEC — Afinado de la cola de goles (respuesta 14)

Fuente: decisión del usuario en `PREGUNTAS.md` 14 (2026-12-29), después de
la auditoría F-01: «afilar el motor de goles». No es una licencia para
rehacer el simulador ni para cambiar el fútbol medio; es un ajuste de la
distribución de marcadores extremos.

## Reglas

1. **La media no se persigue**: no subir ni bajar goles como objetivo.
   El cambio debe actuar sobre la cola extrema, no reescribir el partido
   normal ni la relación fuerza/resultado.
2. **Goleadas extremas más raras**: márgenes de 10+ (un 8-0 ya era
   excepcional; un 11-0 debe ser casi imposible) tienen que caer con fuerza.
3. **Tasa plausible**: la proporción de partidos con margen ≥5 debe
   acercarse al 2-4% del fútbol real. La alarma de tasa de F-01 está en
   10% y no se relaja.
4. **Sin parches de resultado final**: nada de recontar goles, borrar
   crónica ni imponer un techo duro artificial al marcador. El afinado
   tiene que entrar en el proceso vivo de ocasiones/goles (menos
   conversión cuando el marcador ya está roto, menos apetito/fragilidad
   en el tramo final o una mezcla acotada).
5. **Interactivo intacto**: el partido jugado por el usuario conserva su
   física y consecuencias; el ajuste gobierna el simulador/IA, no tapa un
   resultado jugado de verdad.
6. **Observabilidad**: la medición Monte Carlo documenta total de
   partidos, media de goles, distribución de márgenes, tasa ≥5 y máximo
   observado antes/después.

## Criterios

- Harness/medición reproducible en `tools/visual/` con suficiente muestra
  para comparar la cola antes/después.
- `tools/visual/sim-temporadas.mjs` sigue terminando sin anomalías de
  sistema (los cese legales del mánager se informan como antes).
- `npm test` y `npm run build` verdes.
- La crónica, estadísticas y clasificación siguen saliendo del mismo
  marcador oficial; no hay doble contabilidad.
