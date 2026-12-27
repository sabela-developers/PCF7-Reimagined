# SPEC F2-1 — Ojeadores con incertidumbre (media como rango)

Fase 2, prioridad 1 del prompt. Monta sobre la bolsa ojeada existente
(`visibleTransfers`, medias con ruido por staff) y mapa-componente.

## Reglas

1. La media de un jugador no fichable/no ojeado se ve como **rango**
   (p. ej. 72-80) en vez de número; el rango se afina con: calidad del
   ojeador, tiempo de investigación acumulado y proximidad (nacional/
   internacional/juvenil según rol).
2. Estados de conocimiento: desconocido → divisado → ojeado → informe
   completo (media real, potencial, precio, personalidad opcional).
3. Expedición de ojeo: asignar ojeador a zona (mapa) o jugador concreto
   con duración; el informe llega al terminar y queda en la ficha.
4. La incertidumbre aplica también a rivales (informe más rico cuanto
   más investigado el club).

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Ojeador (nac./int./juv.) | bajo→alto | Anchura del rango inicial (±8→±3), velocidad de afinado (×0.6→×1.4), alcance (ligas accesibles), detección de potencial oculto. |
| Jefe de ojeadores | bajo→alto | +expediciones simultáneas, informes más frecuentes, descuento de tiempo. |
| (vacante) | — | Solo rangos gruesos automáticos; sin expediciones. |

## Criterios

- Harness `smoke-ojeadores-rango.mjs`: mismo jugador da rango ancho sin
  ojeador, medio con ojeo corto, exacto con informe completo; ojeador
  top afina más rápido que base; expedición por mapa devuelve informe.
