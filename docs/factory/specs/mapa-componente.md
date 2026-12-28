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
| Fichar → filtrar bolsa por país/club | El mapa filtra `visibleTransfers` por origen | hecho (F-19) |
| Ojeadores → asignar zona de ojeo | Cada ojeador cubre regiones; el mapa elige destino de una expedición de scouting | hecho (F2-1b) |
| Base de datos | Ya lo usa | hecho |
| Teamsel | Ya lo usa | hecho (NO tocar su comportamiento) |
| Fichar → informe del director por mercado | §F-29a | backlog |
| Fichar → historial de fichajes por país | §F-29b | backlog |

## §F-29 — usos completos del mapa (respuesta 11 «lo más completo posible»)

El mapa de Fichar gana dos usos nuevos sin tocar los que ya tiene: un
modo «Historial» del propio panel y la lectura que el director deportivo
hace de cada mercado iluminado.

### F-29a · Lectura del director deportivo por mercado

En la columna `.fmap__side`, con país elegido, aparece la tarjeta
`.fmap__report` — el informe que el director deportivo firma de ese
mercado sobre la agenda viva (`visibleTransfers` del origen). Sin país
elegido, la vista lista una línea por mercado iluminado (n en agenda ·
palabra de nivel; con director top además el mejor nombre).

Tabla «rol, nivel, efecto» (banda = `feedLevel('director')`):

| Banda | Contenido del informe |
|---|---|
| `vac` | Sin informe: «Director deportivo: función sin cubrir — el mercado no tiene lectura.» (ausencia honesta, patrón F-04) |
| `low` | n jugadores + nivel grosero del mercado (media media <66 «modesto», <76 «medio», ≥76 «potente»); no distingue nombres ni precios |
| `mid` | + rango de medias (mín–máx), demarcación dominante y veredicto de precio cualitativo («inflado» si precio/valor medio >1.15, «con gangas» si <0.9, «en precio» si no) |
| `top` | + nombre del mejor (nombre+media), índice de precio exacto en % y la ganga detectada (nombre del mejor ratio precio/valor ≥10% por debajo del valor) |

El valor de referencia es `packboot.marketPriceFlat(med, id)` — la misma
gramática con que la IA tasa los traspasos del mundo; el precio
comparado es `t.price` (la base que pide el club, antes del descuento
del director — medir el mercado con el precio ya rebajado sería
circular).

### F-29b · Historial de fichajes por país

El mapa lleva dos modos conmutables (seg-buttons «Agenda»/«Historial»
en el panel, estado efímero — no viaja al save):

- **Agenda**: el comportamiento de F-19 intacto (filtro por país→club,
  expediciones, informe del director).
- **Historial**: los países se iluminan por el número de operaciones
  del mánager; la columna muestra el historial — sin país, las últimas
  operaciones; con país, las de ese origen (nombre, tipo, club,
  importe y temporada).

El libro (`S.signLog`, migración cero, `L.signHistory()` para leer)
apunta cada operación real del mánager:
`{dir:'in'|'out', kind:'fichaje'|'cesion'|'venta'|'recompra'|'clausula',
name, club, country, n (importe), s (etiqueta de temporada), ev}`.

Vías que escriben el libro (todas las que mueven a un jugador de
verdad, no simuladas ni de la IA):

| Vía | dir | kind | País |
|---|---|---|---|
| `sign()` / `signNegotiated()` | in | `fichaje` (`clausula` si `viaClause`) | `leagueCountry` de la entrada (o `D.country` doméstico) |
| `loanInAccept()` | in | `cesion` | doméstico (las cesiones entrantes son de liga) |
| `loanOptExercise()` | in | `fichaje` | doméstico |
| `buyBackExercise()` | in | `recompra` | doméstico (los derechos solo nacen de ventas de liga) |
| `saleComplete()` | out | `venta` (`clausula` si la oferta era `clause`) | doméstico (`saleBuyers` solo puja dentro de la liga) |
| `loanToggle()` aceptada | out | `cesion` | doméstico |
| `D.offseason.loanSales` al boot | out | `venta` (opción ejercida por el destino) | doméstico |

La promoción de cantera no entra (no es operación de mercado). El libro
es del mánager: cruza el verano y el cambio de club por
`snap.signings` → `closeSeason` → `career.signings` (cap 160, se caen
las más viejas — memoria de carrera, no archivo del club).

### Criterios F-29

- El modo Historial ilumina los países con operaciones reales y la
  columna lista solo las del país elegido.
- El informe del director respeta la tabla de bandas (vacante honesto;
  el top nombra al mejor y a la ganga).
- Regresión intacta: agenda/expediciones (smoke-ficharmapa,
  smoke-ojeadores-expedicion), teamsel y Base de datos
  (smoke-posiciones, smoke-club).
- El historial cruza el verano por career y sobrevive save/load.

## Criterios

- El mapa embebido en Fichar filtra sin romper teamsel ni Base de datos
  (regresión de `smoke-posiciones` + `smoke-club`).
- Refactor mínimo: extraer a constructor con `opts` si hoy lleva globales.
