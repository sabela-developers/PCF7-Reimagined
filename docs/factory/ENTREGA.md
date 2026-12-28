# ENTREGA — estado al detener la factory

> **SUPERADO (2026-12-28, sesión 32)**: el usuario contestó las 13
> preguntas y borró `STOP` — la factory reanudó. Este documento queda
> como la foto del momento del STOP; la lista POR APROBAR sigue viva en
> BACKLOG.md/RELEVO.md y ahora incluye F-24 (`f24-estadio-{1920,1440}.png`).

Fecha: 2026-12-28 (sesión 31). Rama: `factory`.

La cola del BACKLOG quedó sin tareas ejecutables: todo lo que queda está
`POR APROBAR` (esperando tu OK visual a las capturas) o `BLOQUEADA` a la
espera de tus respuestas en `PREGUNTAS.md`. Por eso existe el archivo
`STOP` en la raíz: la factory no arranca otro ciclo hasta que reabras
orden (aprobar/rechazar capturas, contestar preguntas o pedir una spec
nueva). Para reactivarla basta borrar `STOP` y contestar.

## Pendiente de tu aprobación (POR APROBAR)

Casi todo el tablero está hecho y verificado (cada tarea con su smoke
verde, `npm test` 171/171 y build OK en su commit), pero «hecho» del
todo exige tu OK a las capturas en `docs/factory/capturas/`:

- F-03 paneles del desk — `f03-paneles-{1920,1440}.png`
- F-04 calidad de empleados / vacante — `f04-vacante-{1920,1440}.png`
- F-05 venta de jugadores — `f05-salidas-{1920,1440}.png`
- F-06 contraofertas y cláusulas — `f06-salidas-{1920,1440}.png`
- F-07 modal de negociación — `f07-negociar-{1920,1440}.png`
- F-08 mesa compartida en ventas + % futura venta —
  `f08-negociar-venta-{1920,1440}.png`
- F-09 créditos e inversiones (+F-10 absorbida) —
  `f09-finanzas-{1920,1440}.png`
- F-11 junta y confianza — `f11-junta-{1920,1440}.png`
- F-12 cese del mánager — `f12-cese-{1920,1440}.png`
- F-13 futuro del mánager en verano — `f13-futuro-*.png`
- F-14 estadio: obras y césped — `f14-estadio-{1920,1440}.png`
- F-15 premios del mes/año — `f15-premios-{1920,1440}.png`
- F-16 escena de campeón — `f16-campeon-{1920,1440}.png`
- F-17 convocatorias internacionales — `f17-internacional-{1920,1440}.png`
- F-18 pretemporada — capturas de sesión 18
- F-19 mapa-filtro en Fichar — `f19-mapa-mercado-{1920,1440}.png`
- F-20 limpieza del setup — `f20-setup-{1920,1440}.png`
- F-21/F-22/F-23 partido visual V1-V3 —
  `f21..f23-partido-visual-{1920,1440}.png`
- F2-1a rango de media del ojeador — `f2-1a-rango-{1920,1440}.png`
- F2-1b expediciones de ojeo — `f2-1b-expedicion-{1920,1440}.png`
- F2-2 bandeja de decisiones — `f2-2-bandeja-{1920,1440}.png`
- F2-3 carrera de empleados — `f2-3-carrera-{1920,1440}.png`
- F2-4 vestuario — `f2-4-vestuario-{1920,1440}.png`
- F2-5 prensa y afición — `f2-5-prensa-{1920,1440}.png`
- F2-6 historia del club — sin captura propia; si quieres evidencia,
  `verify-marco` o captura manual del libro de récords y el museo TU ERA.

Si alguna captura no te convence, dilo: la tarea vuelve a EN CURSO con
el motivo y se rehace esa parte (no se descarta el resto).

## Bloqueadas esperando tu respuesta

- **F-24 — fotos de estadio**: la cosecha patrimonial está terminada
  (~1.000 webp) y `mediaflag.js` está enlazado pero apagado. Falta tu
  decisión sobre activarlo (pregunta 5 de `PREGUNTAS.md`).
- **F-25 — filial real**: dormido por decisión tuya; hay spec propia
  (`specs/filial-real.md`). Falta saber si se reactiva como está, se
  convierte en filial real con competición o sigue dormido (pregunta 1).
- **F-26 — promanager / tarjetas del launcher**: falta decidir si entra
  una versión simplificada del promanager y qué hacer con las tarjetas
  cosméticas (preguntas 2-3).

## Preguntas abiertas que ya tienen una opción implementada

`PREGUNTAS.md` sigue con las 13 abiertas. Varias quedaron cubiertas por
la opción que marcaba la spec al implementarse la tarea — tu respuesta
puede ajustarlas sin rehacer el trabajo:

- P4 (partido visual): implementado hasta V3 (F-21→F-23).
- P6 (cese): implementado como game over suave (F-12).
- P7-P8 (venta/negociación/ofertas por no transferibles): modelo
  completo de specs mercado-ventas/negociacion (F-05→F-08).
- P9 (importes PCF5): adoptados calibrables en finanzas/estadio
  (F-09/F-14).
- P10 (pretemporada): 3-5 amistosos como PCF5 (F-18).
- P11 (usos del mapa): filtro de mercado (F-19) y expediciones (F2-1b)
  implementados; abiertos más usos.
- P12 (oro unificado): las pantallas nuevas usan el oro del desk; los
  dialectos de alineación/táctica se conservaron.
- P1-P3, P5, P13: bloquean trabajo o son abiertas.

## Estado técnico de cierre

- `npm test` 171/171, `npm run build` OK (verificado en esta sesión).
- Todos los harnesses `tools/visual/smoke-*` verdes en su commit.
- Fixture canónico: Málaga CF, La Liga 2000/2001 (`lib-fixture.mjs`).
- Simulador multi-temporada (`sim-temporadas.mjs`) disponible para la
  auditoría final de INVENTARIO cuando el tablero quede aprobado.
