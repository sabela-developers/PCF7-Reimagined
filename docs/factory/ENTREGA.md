# ENTREGA — estado al detener la factory

Fecha: 2026-12-30 (sesión 94). Rama: `factory`.

La cola del BACKLOG vuelve a quedar sin tareas ejecutables: no hay
ninguna `PENDIENTE` ni `EN CURSO`; todo lo vivo está `HECHO` o
`POR APROBAR` a la espera de tu OK visual, y lo demás está absorbido,
cerrado o excluido por decisión. Por eso existe de nuevo el archivo
`STOP` en la raíz: la factory no arranca otro ciclo hasta que reabras
orden — aprobar/rechazar capturas o pedir una spec/prioridad nueva.
Para reactivarla basta borrar `STOP` y contestar.

Es la **cuarta detención por agotamiento**. La auditoría final exigida
por `CICLO.md` corrió entera en esta sesión, después de F-53:

- `npm test` → **171/171**, exit 0 (`logs/f94-npmtest.log`).
- `npm run build` → **OK**, exit 0 (`logs/f94-build.log`; los warnings
  de scripts clásicos no module son los esperados del motor).
- `node tools/visual/sim-temporadas.mjs http://127.0.0.1:5194/ 3 7` →
  **0 anomalías / 0 errores JS** (`logs/f94-sim-temporadas.log`).
  Temporadas reales: 2000/01 Málaga 6º (73 pts, campeón Barça),
  2001/02 Málaga 9º (61 pts, campeón Barça), 2002/03 en curso 3º
  hasta el cese legal del mánager por plantilla en J18 — término
  honesto F-12 informado por el simulador, no trabada. Medias de
  goles 2.78/2.91/2.82, margen máximo 6, mercado vivo en los veranos,
  sin ruina ni inflación.
- `node tools/visual/smoke-grabacion.mjs http://127.0.0.1:5194/` →
  **TODO EN VERDE / 0 errores JS** (`logs/f94-smoke-grabacion.log`):
  arranque limpio, reversión sin grabar, mutaciones profundas
  persistidas tras recarga, «Grabar y salir» y reversión a la última
  grabación.
- Auditoría contra `INVENTARIO.md`/specs: los huecos originales del
  inventario están cubiertos por las tareas F-03→F-53 o tienen una
  decisión explícita de alcance. Quedan fuera solo lo decidido por ti:
  filial dormido, tarjetas cosméticas del launcher sin tocar, y el
  Promanager en su versión simplificada ya implementada. No apareció
  ninguna tarea nueva.
- Ejecutable de Windows: **no aplica** — el proyecto no tiene
  empaquetado de escritorio; el entregable sigue siendo el build vite.

## Pendiente de tu aprobación (POR APROBAR)

Todo está implementado y verificado en su commit, pero «hecho» del
todo exige tu OK a las capturas en `docs/factory/capturas/`.

**Fase PV — calco visual PCF5 (`pvNN-*-{1920,1440}.png`):**

- PV-01 Resultados · PV-02 Clasificación · PV-03 Calendario ·
  PV-04 Ver rival · PV-05 Noticias · PV-06 Fichar · PV-07 Salidas ·
  PV-08 Negociación compra · PV-09 Negociación venta ·
  PV-10 Plantilla · PV-11 Ficha de jugador · PV-13 Caja ·
  PV-14 Decisiones+Junta · PV-15 Bandeja · PV-16 Estadio ·
  PV-17 Club/Info manager · PV-18 Goleadores · PV-19 Competición ·
  PV-20 Previa del partido · PV-21 Partido en directo ·
  PV-22 Configuración del partido · PV-23 Opciones ·
  PV-24 Guardar/Cargar · PV-25 Cese · PV-26 Futuro del mánager ·
  PV-27 Campeón · PV-28 Pretemporada · PV-29 Fin de temporada ·
  PV-30 Utilitarios.
- PV-12 filial: excluida (dormido por decisión). Las cuatro
  intocables —menú principal, alineación, tácticas y empleados— se
  mantienen sin tocar.

**Partido interactivo (capturas `fNN-*-{1920,1440}.png`):**

- F-39 configuración del partido — `f39-partidocfg-*`.
- F-40 modo interactivo jugable — `f40-interactivo-*`.
- F-42 simulación viva PCF5 — `f42-interactivo-*`.
- F-43 placa/HUD del jugador controlado — `f43-interactivo-hud-*`.
- F-44 regate y protección — `f44-interactivo-regate-*`.
- F-45 entradas y faltas — `f45-interactivo-entrada-*`.
- F-46 expulsión real — `f46-interactivo-expulsion-*`.
- F-47 penalti jugado — `f47-interactivo-penalti-*`.
- F-48 lesiones nacidas de entradas — `f48-interactivo-lesion-*`.
- F-49 córners y saques de banda — `f49-interactivo-saques-*`.
- F-50 saque de puerta/portero — `f50-interactivo-saquepuerta-*`.
- F-51 falta directa jugada — `f51-interactivo-falta-*`.
- F-52 descanso y segunda parte — `f52-interactivo-descanso-*`.

**HECHO sin aprobación visual propia:**

- F-41 integración/física del interactivo en carrera.
- F-53 afinado del motor de goles: la respuesta 14 ya quedó ejecutada;
  el contrato permanente cerró en 1900 partidos con 2.828 goles/p,
  máximo 6, 2.47% de márgenes ≥5 y cero márgenes ≥10.

**Pendiente histórico que sigue esperando el mismo OK visual:** las
capturas de fases 1/2 y F-32→F-38 listadas en el histórico. Muchas
fueron reemplazadas por el calco PV posterior, pero no se marcan
`hecho` sin tu veredicto.

Si alguna captura no te convence, dilo: la tarea vuelve a EN CURSO
con el motivo y se rehace esa parte. No hay ninguna pregunta funcional
abierta: la pregunta 14 quedó contestada y ejecutada en F-53.

---

## Histórico — segunda entrega (sesión 51)

Fecha: 2026-12-29 (sesión 51). Rama: `factory`.

La cola del BACKLOG vuelve a quedar sin tareas ejecutables: con F-41
cerrada, todo lo que queda está `POR APROBAR` (esperando tu OK visual
a las capturas) o cerrada por decisión. Por eso existe el archivo
`STOP` en la raíz: la factory no arranca otro ciclo hasta que reabras
orden (aprobar/rechazar capturas, contestar preguntas o pedir una spec
nueva). Para reactivarla basta borrar `STOP` y contestar.

Esta es la segunda detención por agotamiento. La auditoría de cierre
de la sesión 39 sigue vigente en su parte mecánica (simulador
multi-temporada limpio, save/load por los smokes, ejecutable de
Windows no aplica — el entregable es el build vite); desde entonces el
trabajo fue capa visual (F-32→F-37) + funcional (F-38→F-41), cada
pieza con su harness verde en el commit.

## Pendiente de tu aprobación (POR APROBAR)

Todo está hecho y verificado (cada tarea con su smoke verde,
`npm test` 171/171 y build OK en su commit), pero «hecho» del todo
exige tu OK a las capturas en `docs/factory/capturas/`:

**La refacción visual PCF5 (respuesta al veredicto «mucho texto,
pocas imágenes»):**

- F-32 correcciones del desk — `f32-desk-{1920,1440}.png`
- F-33 desk y paneles de empleados —
  `f33-{desk,feed,vacante}-{1920,1440}.png`
- F-34 caja, junta, cese y futuro —
  `f34-{caja,junta,cese,futuro}-{1920,1440}.png`
- F-35 mercado completo — `capturas/f35-*.png`
- F-36 empleados, vestuario, prensa y bandeja —
  `f36-{bandeja,vestuario,prensa,carrera,empleados}-{1920,1440}.png`
- F-37 estadio, premios, campeón, pretemporada, internacionales —
  `f37-{estadio,premios,campeon,intl,pre}-{1920,1440}.png`
- F-38 estadio: catálogo de construcción completo —
  `f38-estadio-{1920,1440}.png`

**El partido interactivo:**

- F-39 pantalla de configuración del partido —
  `f39-partidocfg-{1920,1440}.png`
- F-40 modo interactivo jugable — `f40-interactivo-{1920,1440}.png`
  (y mejor que la captura: SEGUIR → previa → «Partido interactivo»)

**HECHO sin captura (no visual):**

- F-41 PI-3: física del balón, IA rival, fatiga del preparador y
  consejo del segundo con evidencia; integración en carrera
  verificada end-to-end por el harness.

Y la lista que quedó pendiente de la primera entrega sigue pendiente
(aquellas capturas fueron todas rechazadas y rehechas por la fase 3 —
salvo las tareas sin relevo visual propio, que el listado histórico de
abajo detalla; las capturas vigentes son las de F-32→F-40).

Si alguna captura no te convence, dilo: la tarea vuelve a EN CURSO con
el motivo y se rehace esa parte (no se descarta el resto).

## Estado técnico de cierre

- `npm test` 171/171, `npm run build` OK (verificado en esta sesión).
- `smoke-partido-interactivo` 0 fallos / 0 errores de consola —
  la jugada completa: pase con anillo, gol jugado al motor, saques
  de banda y esquina por regla del último toque, palo, rebotes,
  doble caza, curva de fatiga `aiMulAt`, consejo del segundo e
  integración en carrera tras el commit.
- Fixture canónico: Málaga CF, La Liga 2000/2001 (`lib-fixture.mjs`).

---

## Histórico — primera entrega (supersedida)

> ⚠️ SUPERSEDED (2026-12-28, sesión 41): el usuario RECHAZÓ todas las
> capturas listadas abajo («mucho texto, pocas imágenes»). Nada de lo
> POR APROBAR quedó aprobado — la fase 3 del BACKLOG rehace la capa
> visual por grupos de pantallas (F-32→F-37). Este documento queda como
> histórico del cierre de la fase 1/2.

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

### Pendiente de aprobación (histórico, fases 1/2)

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

### Cerradas por decisión / absorbidas (histórico)

- **F-25 — filial real**: dormido por decisión tuya (respuesta 1) —
  no reabrir sin orden.
- **F-10** absorbida por F-09; **F-27** dividida en F-27a/F-27b;
  **F-31** (regresión de huella) reparada — HECHO.
