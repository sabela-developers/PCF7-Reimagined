# SPEC — Pretemporada (amistosos + partido de presentación)

Depende de: entre-temporadas (implementado en `evolution.js`).
Referencia PCF5: 5 amistosos (4 Preparación + Presentación con precio de
entrada configurable) antes de la J1.

## Reglas

1. Tras la transición de temporada, antes de la J1, hay ventana de
   pretemporada con 3-5 amistosos configurables (rivales de nivel
   cercano del pack/índice ligero).
2. Cada amistoso: simulación normal sin puntos; sirve para rodar (forma
   +, cohesión +, debutar fichajes) con riesgo de lesión reducido.
3. **Presentación**: último amistoso en casa con precio de entrada
   configurable (misma mecánica del precio de Decisiones) → taquilla y
   moral de inicio de temporada.
4. Saltársela es posible (botón «Empezar liga») a costa de forma/cohesión
   iniciales neutras.
5. Duración total acotada: pretemporada = fase intermedia, no bucle
   infinito; termina sola al completar el calendario de amistosos.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Preparador | bajo→alto | Cada amistoso rinde más forma física (×1.0→×1.3); menos riesgo de lesión. |
| Segundo | bajo→alto | El informe post-amistoso trae lectura táctica útil (findings precoces del asesor). |
| Financiero | bajo→alto | Estima mejor la asistencia de la presentación al fijar precio. |

## Flujo de pantalla

- Tras la transición: pantalla «Pretemporada» con el calendario de
  amistosos, configuración del precio de la presentación y SEGUIR que
  juega cada amistoso con su crónica reducida.
- Termina con la vuelta al desk en J1.

## Datos

`S.preseason = { friendlies:[{rival, played, score}], presPrice,
done }`. Se resuelve dentro de la transición existente (no reabrir la
línea de entre-temporadas prohibida: este slice solo consume su API).

## Criterios

- Harness `smoke-pretemporada.mjs`: la temporada nueva arranca en
  pretemporada, los amistosos se juegan con forma/cohesión movidas,
  presentación cobra taquilla según precio, «Empezar liga» llega a J1.
