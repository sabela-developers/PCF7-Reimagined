# SPEC — Convocatorias internacionales

Depende de: lesiones/forma (existen). Activa la opción setup `callUps`
(hoy no-live). Referencia PCF5: los internacionales se iban con su
selección y volvían cansados o lesionados.

## Reglas

1. En las fechas FIFA de la temporada (configurables: sept/oct/nov/mar
   + torneo final de junio si la temporada lo cubre), los jugadores de
   nivel internacional (media alta y nacionalidad con selección fuerte
   — lista por reputación FIFA histórica aproximada) son convocados.
2. Convocado = se pierde la jornada de liga que toque (o llega fundido:
   forma −, fatiga +); pequeña probabilidad de «virus FIFA»: vuelve
   lesionado (tipo leve/moderado).
3. Noticia al diario por cada convocatoria; orgullo de club (moral + del
   jugador, appeal +).
4. Sin selección jugable: es un evento de disponibilidad, no un modo.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Médico | bajo→alto | Reduce probabilidad y gravedad del virus FIFA (revisión previa). |
| Preparador | bajo→alto | Recuperación de fatiga post-selección más rápida. |
| Asistente | cualquiera | Aviso en el panel del desk la semana previa («X internacionales») con lista y jugadores afectados. |

## Flujo de pantalla

- Aviso previo en el panel del asistente (spec paneles-desk) con acceso
  a la lista de convocados.
- En Plantilla/convocatoria de la jornada afectada, chip `INT` sobre el
  jugador no disponible.
- Diario con la lista al producirse.

## Datos

`S.intl = { windows:[{week, pids[]}] }`; fatiga/lesión por los canales
existentes.

## Criterios

- Harness `smoke-internacional.mjs`: en la semana ventana los
  internacionales no son convocables o vuelven fundidos; virus FIFA
  posible con semilla; médico top lo reduce; opción `callUps` apagada =
  nada ocurre.
