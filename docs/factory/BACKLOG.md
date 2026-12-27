# BACKLOG — cola de la software factory

Orden por dependencias. Una tarea = una sesión; si una no cabe se divide.
Cada tarea nombra su spec, sus dependencias y criterios comprobables.
Estados: `PENDIENTE` / `EN CURSO` / `HECHO` / `BLOQUEADA` / `POR APROBAR`
(pendiente de captura aceptada por el usuario).

## Infra de control (antes de features)

| # | Tarea | Spec | Dep | Criterios |
|---|---|---|---|---|
| ~~F-00~~ | Partida de prueba fija: fixture de save con semilla/club/jornada fijos para pruebas y capturas comparables | — | — | **HECHO** (2026-12-27): `tools/visual/lib-fixture.mjs` — `smoke-retro` y `smoke-tactica-real` la usan, ambos verdes |
| ~~F-01~~ | Simulador multi-temporada con detector de anomalías (goleadas constantes, clubes arruinados, fichajes absurdos, inflación de medias) | — | F-00 | **HECHO** (2026-12-27): `tools/visual/sim-temporadas.mjs` — 5 temporadas ×2 semillas limpias, 0 anomalías, 0 errores JS |

## Fase 1 — completar lo PCF5/lo a medias

| # | Tarea | Spec | Dep | Criterios |
|---|---|---|---|---|
| ~~F-02~~ | Feed de avisos por rol (`S.deskFeed` + generadores en los puntos donde nacen los hechos) | paneles-desk | — | **HECHO** (2026-12-27): `S.deskFeed` + `feed/deskFeed/feedUnread/feedRead`, ~20 puntos de generación, vacante honesto, `smoke-desk-feed.mjs` verde |
| F-03 | UI de paneles del desk: franja de aviso, badge, popover, accesos directos, estado en reposo | paneles-desk | F-02 | **POR APROBAR** (2026-12-27, sesión 4) — smoke verde, `npm test` 170/170; capturas en `capturas/f03-paneles-{1920,1440}.png` |
| F-04 | Paneles: efecto de calidad (antelación/precisión) y panel vacante honesto | paneles-desk | F-03 | **POR APROBAR** (2026-12-27, sesión 5): feedLevel con umbrales STAFFDEF.FEED, priorización de urgentes, antelación médico/financiero, precisión por banda, vacante «Función sin cubrir»+Contratar; smoke verde, capturas `capturas/f04-vacante-{1920,1440}.png` |
| F-05 | Venta de jugadores: marcar transferible, pestaña Salidas, ofertas entrantes IA | mercado-ventas | — | **POR APROBAR** (2026-12-27, sesión 6): `S.transfers` + `transferWeek` en playLiga con ventanas reales, ofertas IA por necesidad posicional (listadas 0.85-1.15 / no listadas 1.15-1.4 con enfado / lowball filtrable por director top), negativa del jugador por gramática en espejo, venta cobra y mete al jugador en el índice del comprador; UI pestaña Salidas en Fichar + chip en Plantilla + bloque en Decisiones; `smoke-ventas.mjs` verde (venta completa, rechazo, caducidad, refused, A/B del enfado, ventana, precisión por banda, persistencia byte-equal), `npm test` 170/170; capturas en `capturas/f05-salidas-{1920,1440}.png` |
| F-06 | Contraofertas y cláusulas de rescisión | mercado-ventas | F-05 | **POR APROBAR** (2026-12-27, sesión 7): `transferCounter` con voluntad grabada por oferta (acc 0.95-1.10 / cap 1.05-1.20 + boost del secretario), mejora única cubriendo 55-85% del hueco y retirada sobre el techo; `clauseOf` (wage·k·años, suelo valor·1.15) y `clauseWeek` en `transferWeek` ANTES del corte de ventana (fuera de ventana solo cláusulas, regla 6); clausulazo vende sin veto con feed urgente; UI: input+Contraofertar por fila en la unidad que ve el usuario (conversión eraK/€), chips «Retirada»/«Cláusula ejecutada», chip Cláusula en ficha; `smoke-ventas.mjs` verde (contra 5 casos + contra por vía UI, cláusula/cedido/clausulazo/mercado cerrado, persistencia byte-equal), `npm test` 170/170; capturas en `capturas/f06-salidas-{1920,1440}.png` |
| F-07 | Modal de negociación compartido (rondas, tramo jugador, plazos, % futura venta) | negociacion | F-05 | **POR APROBAR** (2026-12-27, sesión 8): `S.negotiations`/`duePayments`/`futureSellOn`, `negotiationWeek` en `transferWeek` antes del corte de ventana; tramo 1 club (ask/floor sembrados, 3 rondas +1 top, sobrepuja→withdrawn, agotadas→closed con veto 6 sem), tramo 2 jugador (ficha vs marketWage con gramática REP de sign), clausulazo comprador que salta el tramo 1, plazos con interés por banda del financiero en `S.duePayments`→ledger, % futura venta con director → `S.futureSellOn`; modal `SECTIONS.negociar` con cabecera/tramos/historial/plazo + botón Negociar en la fila; `smoke-negociacion.mjs` verde (aceptada ≤3 rondas con descuento, retirada por sobrepuja, clausulazo, contrato rechazado por salario bajo ±enfado, sell-on registrado y bloqueado sin director, plazos cobrados en su semana, A/B top vs base, pending sin director resuelto en jornada, expiración, UI real, persistencia), `npm test` 170/170; capturas en `capturas/f07-negociar-{1920,1440}.png` |
| F-08 | % futura venta cobrado al revender + ciclo completo | negociacion | F-06,F-07 | **POR APROBAR** (2026-12-27, sesión 9): `saleComplete` gira el % al club origen de `S.futureSellOn` (ledger negativo, noticia, feed financiero, log `sellon`, obligación consumida); ofertas con `acc`/`cap` sembrados al nacer y `o.log` narrado; `saleHint` por banda del secretario; mesa compartida en ventas: botón Negociar en la fila → `SECTIONS.negociarVenta` (oferta viva, lectura/ceguera, aviso del % pendiente con neto, contra, acciones, plazo, conversación); `smoke-negociacion.mjs` + `smoke-ventas.mjs` verdes, `npm test` 170/170; capturas en `capturas/f08-negociar-venta-{1920,1440}.png` |
| F-09 | Créditos e inversiones en Caja | finanzas | — | **POR APROBAR** (2026-12-27, sesión 10): `S.finance` + `financeWeek` en playLiga; créditos por tramos de reputación (10/25/50 M, +20% a 20 semanas, máx 2 vivos, amortización con 5% de penalización), inversiones a plazo (10/20 sem, +3/+7%, una por horizonte, rescate sin rendimiento), banda «Previsión de caja» a 4/8/12 semanas con horquilla ±30%→±8% y vencimientos, contador de números rojos y aviso del asistente «caja comprometida en N semanas»; los tres FX huérfanos del financiero cableados (credito_mejor→loanTerms, inversiones_rentables→invTerms, prevision→cashForecast — especies con nodo compat y migración anclada); UI Caja + modal de tramos + confirmaciones `.appcf`; `smoke-finanzas.mjs` verde 0 fallos (cuotas una por jornada y cierre, tope, amortización exacta, vencimiento capital+yield, rescate sin yield, vacante sin inversión ni previsión, cirugía de conocimientos 20→17.3% / +3→+4.8% / ±30→±9.1% / margen 1→4, rojos contados y rotos, persistencia byte-equal, UI real), `npm test` 170/170; capturas en `capturas/f09-finanzas-{1920,1440}.png` |
| F-10 | Previsión de caja por nivel del financiero | finanzas | F-09 | **ABSORBIDA por F-09** (2026-12-27, sesión 10): la banda de previsión es regla 3 de la misma spec `finanzas.md` — implementada en `cashForecast()` y medida en `smoke-finanzas.mjs` (horquilla ±30% base → ±9.1% con el planificador maduro, margen de rojos 1→4); queda pendiente solo del OK visual de F-09 |
| F-11 | Junta: objetivo de temporada + confianza visible | directiva | — | **POR APROBAR** (2026-12-27, sesión 11): `S.board` con `boardObjective()` por ranking de fuerza corregido por la dificultad (campeón/europa/copa/permanencia/nodescender/ascenso) y memoria del verano; `boardWeek` en playLiga mueve la confianza 0-100 por resultado vs expectativa, posición vs objetivo (offTrack), racha, derbis ×1.6, rojos del financiero y moral del once; copas con atenuación y Copa del objetivo con comunicado de fracaso; umbrales de comunicado 40/25/80 y rumor en prensa <35; `boardStatus` firma cumplido/fracasado matemático; asistente lee por banda (exacta/aproximada/murmullo) y su detector `j1` en adviceScan adelanta la crisis del palco; psicólogo amortigua caídas (`psico_resiliencia`); UI bloque «La Junta» en Decisiones + chip `#board-chip` junto al ticker; `smoke-directiva.mjs` verde 0 fallos (objetivo coherente, pulso, umbrales garantizados, dificultad endurece, racha mala real 62→28.5 con comunicados, persistencia byte-equal, UI real), `npm test` 170/170; capturas en `capturas/f11-junta-{1920,1440}.png` |
| F-12 | Cese: avisos, ultimátum, destitución (rendimiento/rojos/plantilla<16) | directiva | F-09,F-11 | **POR APROBAR** (2026-12-27, sesión 12): `boardThreats`/`boardCauses`/`boardCese` en `boardWeek`+`boardCup` — comunicado «preocupada» una vez por episodio (`sackWarn`), aviso del asistente por banda vía feed sig `cese:<kind>` (top zona amplia ≈2 jornadas, mid justa), ultimátum con plazo por causa (4 base / 2 plantilla, −0.4/nivel de dificultad, clamp 2-8), levantamiento al revertir y `boardFire` con comunicado oficial + prensa; causas de la spec: confianza<20 con objetivo incumplido, rojos≥4 (contador `S.finance.red` de F-09), disponibles `matchFit`<16; `b.fired` bloquea `playNext` (game over suave: el save queda para repaso); UI pantalla propia `cese` (héroe, comunicado con la causa firmada, récord, «Empezar una nueva carrera»→launcher) con auto-apertura y redirección de SEGUIR, chip «Ultimátum n semanas»/«Cesado» urgente, línea `data-boardult` en «La Junta»; `smoke-directiva.mjs` verde 0 fallos (cese orgánico en la racha mala, e2e rendimiento, escalonado, plantilla, persistencia, UI), `npm test` 170/170; capturas en `capturas/f12-cese-{1920,1440}.png` |
| F-13 | Ofertas de fin de temporada al mánager (renovación/cambio de club) | directiva | F-11 | **POR APROBAR** (2026-12-27, sesión 13) — Mesa del verano + pantalla «Futuro del mánager» + salto de banquillo (misma liga y extranjero) verificados e2e; capturas `f13-futuro-*.png` |
| F-14 | Estadio: obras con duración, merma de aforo, césped con efecto | estadio | — | **POR APROBAR** (2026-12-28, sesión 14) — tests 170/170, smoke-estadio verde, capturas f14-estadio-{1920,1440}.png |
| F-15 | Premios del mes y del año + historial | premios-ceremonias | — | `smoke-premios.mjs`; opción `awards` live |
| F-16 | Escena de campeón + palmarés de carrera | premios-ceremonias | F-15 | Escena al ganar; opción `champion` live; captura para aprobar |
| F-17 | Convocatorias internacionales | internacionales | — | `smoke-internacional.mjs`; opción `callUps` live |
| F-18 | Pretemporada: amistosos + presentación | pretemporada | — | `smoke-pretemporada.mjs`; consume la transición existente |
| F-19 | Mapa reutilizable en Fichar (filtro país/club) | mapa-componente | — | Fichar filtra por mapa; `smoke-posiciones`/`smoke-club` siguen verdes |
| F-20 | Limpieza setup: cada opción no-live o se activa con su feature o se retira honestamente | — | F-15..F-18 | 0 casillas decorativas sin etiqueta honesta |
| F-21 | Partido visual V1 (campo+puntos+eventos del sim) | partido-visual | — | `smoke-partido-visual.mjs` paridad de eventos |
| F-22 | Partido visual V2 (cambios en vivo) | partido-visual | F-21 | Pausa+cambio aplica al sim |
| F-23 | Partido visual V3 (recreación de jugadas firmadas) | partido-visual | F-22 | Canal táctico recreado visible |
| F-24 | Fotos de estadio en Estadio/Base de datos (flag `mediaflag` → decisión) | estadio | F-14 + respuesta usuario | Foto real donde hay asset; procedural donde no |
| F-25 | Filial real | filial-real | **respuesta usuario** | BLOQUEADA (ver spec) |
| F-26 | Promanager / tarjetas apagadas del launcher | — | **respuesta usuario** | BLOQUEADA |

## Fase 2 — ideas nuevas (specs propias en `specs/f2-*.md`)

| # | Tarea | Spec | Dep |
|---|---|---|---|
| F2-1a | Ojeadores: media como rango por calidad/tiempo | f2-ojeadores | F-19 |
| F2-1b | Expediciones de ojeo por zona del mapa | f2-ojeadores | F2-1a |
| F2-2 | Bandeja de decisiones sobre el feed del desk | f2-bandeja | F-03 |
| F2-3 | Carrera de empleados: mejora, subidas, pesca | f2-carrera-empleados | — |
| F2-4 | Vestuario: promesas, capitanes, conflictos | f2-vestuario | — |
| F2-5 | Prensa y afición: titulares, presión, taquilla | f2-prensa | F-15 |
| F2-6 | Historia del club: récords, leyendas, títulos propios | f2-historia | F-16 |

## Notas de orden

- F-02→F-04 es la petición estrella del prompt: va primero tras la infra.
- La cadena de mercado (F-05→F-08) es el hueco mayor: después de paneles.
- F-11→F-13 comparten el sistema de confianza/junta.
- Fase 2 no empieza hasta cerrar fase 1 (las bloqueadas/por aprobar no
  frenan la fase 2, según el prompt).
- Cualquier duda de diseño → `PREGUNTAS.md` y se sigue con otra tarea.
