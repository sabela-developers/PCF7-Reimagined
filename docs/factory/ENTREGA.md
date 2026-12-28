> ⚠️ SUPERSEDED (2026-12-28, sesión 41): el usuario RECHAZÓ todas las
> capturas listadas abajo («mucho texto, pocas imágenes»). Nada de lo
> POR APROBAR quedó aprobado — la fase 3 del BACKLOG rehace la capa
> visual por grupos de pantallas (F-32→F-37). Este documento queda como
> histórico del cierre de la fase 1/2.

# ENTREGA — estado al detener la factory

Fecha: 2026-12-28 (sesión 40). Rama: `factory`.

La cola del BACKLOG quedó sin tareas ejecutables: con F-31 reparada,
todo lo que queda está `POR APROBAR` (esperando tu OK visual a las
capturas) o cerrada por decisión. Por eso existe el archivo `STOP` en
la raíz: la factory no arranca otro ciclo hasta que reabras orden
(aprobar/rechazar capturas, contestar preguntas o pedir una spec
nueva). Para reactivarla basta borrar `STOP` y contestar.

La auditoría de cierre ya corrió en la sesión 39: simulador
multi-temporada limpio (salvo un cese legal del mánager — término
honesto F-12, no trabada — y una goleada aislada de cola estadística),
guardar/cargar verificado por los smokes, ejecutable de Windows no
aplica (el entregable es el build vite). Su única regresión real —
la carrera «sucia» — era F-31, ya reparada y verificada.

## Pendiente de tu aprobación (POR APROBAR)

Todo está hecho y verificado (cada tarea con su smoke verde,
`npm test` 171/171 y build OK en su commit), pero «hecho» del todo
exige tu OK a las capturas en `docs/factory/capturas/`:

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
- F-18 pretemporada — `f18-pretemporada-{1920,1440}.png`
- F-19 mapa-filtro en Fichar — `f19-mapa-mercado-{1920,1440}.png`
- F-20 limpieza del setup — `f20-setup-{1920,1440}.png`
- F-21/F-22/F-23 partido visual V1-V3 —
  `f21..f23-partido-visual-{1920,1440}.png`
- F-24 fotos de estadio — `f24-estadio-{1920,1440}.png`
- F-26 Liga Promanager — `f26-promanager-{1920,1440}.png`
- F-27a secciones del desk como pantallas — sin captura propia (es
  estructura; cualquier captura de pantalla la enseña)
- F-27b mercado como pantalla —
  `f27b-{fichar,salidas,negociar,mapa}-{1920,1440}.png`
- F-28 agentes y recompra —
  `f28-{negociar,agente,venta,derechos}-{1920,1440}.png`
- F-29 mapa: lectura del director + historial —
  `f29-{historial,director}-{1920,1440}.png`
- F-30 oro unificado `#fde047` —
  `f30-{alineacion,tactica}-{1920,1440}.png`
- F2-1a rango de media del ojeador — `f2-1a-rango-{1920,1440}.png`
- F2-1b expediciones de ojeo — `f2-1b-expedicion-{1920,1440}.png`
- F2-2 bandeja de decisiones — `f2-2-bandeja-{1920,1440}.png`
- F2-3 carrera de empleados — `f2-3-carrera-{1920,1440}.png`
- F2-4 vestuario — `f2-4-vestuario-{1920,1440}.png`
- F2-5 prensa y afición — `f2-5-prensa-{1920,1440}.png`
- F2-6 historia del club — sin captura propia; si quieres evidencia,
  captura del libro de récords y el museo TU ERA.

Si alguna captura no te convence, dilo: la tarea vuelve a EN CURSO con
el motivo y se rehace esa parte (no se descarta el resto).

## Cerradas por decisión / absorbidas

- **F-25 — filial real**: dormido por decisión tuya (respuesta 1) —
  no reabrir sin orden.
- **F-10** absorbida por F-09; **F-27** dividida en F-27a/F-27b;
  **F-31** (regresión de huella) reparada esta sesión — HECHO.

## Estado técnico de cierre

- `npm test` 171/171, `npm run build` OK (verificado en esta sesión).
- `smoke-grabacion` verde tras el fix F-31 (38 PASS, 0 errores JS).
- Fixture canónico: Málaga CF, La Liga 2000/2001 (`lib-fixture.mjs`).
- Simulador multi-temporada (`sim-temporadas.mjs`) corrió la auditoría
  de cierre (sesión 39): 3 temporadas, detector de anomalías, único
  hallazgo = F-31 (reparado).
