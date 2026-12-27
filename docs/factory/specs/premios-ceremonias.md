# SPEC — Premios y ceremonias (jugador/mánager del mes y del año, campeón)

Depende de: Pichichi/Zamora (existe), fin de temporada (existe).
Referencia PCF5: JUGADORES DEL MES, MANAGERS DEL MES, JUGADORES DEL AÑO,
MANAGERS DEL AÑO y el ceremonial del cierre.
Activa la opción setup `awards` (hoy no-live).

## Reglas

1. **Del mes**: cada 4 jornadas de liga se publican jugador del mes
   (goles+partidos ganados+notas de prensa, índice `leaguePlayers`) y
   mánager del mes (puntos/partidos + sobrepasar expectativa por fuerza
   de plantilla). Entrada en el diario con sus insignias.
2. **Del año**: al cierre, XI del año/pichichi/zamora/mánager del año +
   ceremonia en la pantalla de fin de temporada.
3. **Pantalla de campeón**: si ganas la liga (o copa/UEFA), escena propia
   antes del cierre: celebración con el trofeo real (sala de trofeos /
   `icons3d`), titulares, y actualización del palmarés de carrera.
   Opción setup `champion` (hoy no-live) la gobierna.
4. Historial: los premios quedan registrados en el palmarés de la carrera
   (ya existe estructura) y en la ficha del club/jugador si procede.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Asistente | medio→alto | Te anticipa candidatos a premio («X lleva el mejor mes») en el panel del desk. |
| (resto) | — | Sin efecto: premios son cómputo de liga, no de staff. |

## Flujo de pantalla

- Noticias: entradas de premio con sello propio.
- Fin de temporada: la pantalla de cierre gana la sección de premios del
  año antes de la transición; el campeón abre con la escena de título.
- Ficha de jugador: línea de premios ganados en la temporada.

## Datos

`S.awards = { monthly:[{month, playerPid, managerClub}], yearly:{} }`.
Contadores ya existen (Pichichi/Zamora, `leaguePlayers`, notas de prensa
1-10 del `afterMatch`).

## Criterios

- Harness `smoke-premios.mjs`: tras 8 jornadas hay 2 premios del mes
  coherentes con goles/puntos reales; al cierre aparecen premios del año;
  la opción `awards` apaga todo; campeón muestra su escena y el palmarés
  se incrementa.
