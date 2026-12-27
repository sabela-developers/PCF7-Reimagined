# SPEC — Mapa del mundo como componente reutilizable

Estado: `worldmap.js` + `mapdata.js` ya es compartido entre teamsel y la
Base de datos (`.dbm__canvas`, lentes `.ts-reg`, `onPick`). Esta spec
formaliza la API y sus re-usos. **No romper el uso actual.**

## API documentada (a estabilizar)

- Entrada: lista de países/regiones con iluminación, temporada, callback
  `onPick(countryOrClub)`, modo (país→club).
- Salida: selección emitida; sin efectos laterales fuera del host.
- Montaje: `PCF.worldmap.mount(host, opts)` (patrón actual); desmontaje
  limpio.
- Contrato de mínimos: las lentes, la iluminación por temporada y la
  rejilla `.ts-club` con insignia `.ts-club__pos` (ascendidos sin ella).

## Re-usos previstos

| Uso | Cómo | Estado |
|---|---|---|
| Fichar → filtrar bolsa por país/club | El mapa filtra `visibleTransfers` por origen | backlog |
| Ojeadores → asignar zona de ojeo | Cada ojeador cubre regiones; el mapa elige destino de una expedición de scouting | backlog (fase 2 #1 lo explota) |
| Base de datos | Ya lo usa | hecho |
| Teamsel | Ya lo usa | hecho (NO tocar su comportamiento) |

Otros usos propuestos (a confirmar en PREGUNTAS): investigaciones de la
cartera de fichajes por país, informes del dir. deportivo por mercado.

## Criterios

- El mapa embebido en Fichar filtra sin romper teamsel ni Base de datos
  (regresión de `smoke-posiciones` + `smoke-club`).
- Refactor mínimo: extraer a constructor con `opts` si hoy lleva globales.
