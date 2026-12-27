# RESUMEN — diario de la factory

## 2026-12-27 — F-01 simulador multi-temporada (sesión 2)

**Hecho**: `tools/visual/sim-temporadas.mjs` — juega N temporadas
headless de la carrera del fixture (Málaga, La Liga 2000/2001):
`playNext()` hasta `L.over` con semilla por temporada, cierre con la
transición real del juego (`packboot.continueSeason` + recarga), y
detector de anomalías con umbrales documentados (goleadas, media de
goles, ruina, inflación de medias por deriva acumulada, plantilla rota,
mercado muerto/absurdo, incoherencia de composición, carrera,
transición, errores JS). Verificado 5 temporadas ×2 semillas: 0
anomalías, 0 errores — el mundo envejeció limpio con campeones
plausibles, yo-yo histórico y mercado vivo.

**Hallazgo**: el `beforeunload` del juego frena la recarga de
`continueSeason` en headless — hay que aceptar diálogos en la página
del harness (`page.on('dialog', d => d.accept())`).

**Capturas**: ninguna (instrumento de medida, sin pantallas).

**Espera respuesta del usuario**: `PREGUNTAS.md` sigue abierto (13
preguntas); F-02→F-04 (feed/paneles del desk) es lo siguiente.

## 2026-12-27 — F-00 partida de prueba fija (sesión 1)

**Hecho**: `tools/visual/lib-fixture.mjs` — navegador y página con
colectores compartidos, boot de partida fija (temporada+club), siembra
determinista mulberry32, avance de jornadas headless y fixture de save
exportable/inyectable (sin careerId, adopción tolerante entre carreras).
`smoke-retro.mjs` y `smoke-tactica-real.mjs` refactorizados para usarla;
ambos verdes. Casilla al margen: aserción obsoleta de smoke-retro
(«Iker CASILLAS») actualizada al nombre oficial («Iker Casillas»).

**Capturas**: ninguna nueva (tarea de infra, sin pantallas).

**Espera respuesta del usuario**: `PREGUNTAS.md` sigue abierto (13
preguntas); nada de F-00 depende de ellas.

## 2026-12-27 — Preparación (sesión 0)

**Hecho**: auditoría completa de los dos proyectos y toda la documentación
de la factoría creada (`ESTADO.md`, `INVENTARIO.md`, `ESTILO.md`, `specs/`
×13, `BACKLOG.md`, `CICLO.md`, `PREGUNTAS.md`, `RELEVO.md`, esta entrada;
sección Factory en `AGENTS.md`).

**Hallazgo principal**: el proyecto está mucho más avanzado de lo que el
prompt suponía — carrera multi-temporada, mercado IA, empleados con árbol
de conocimientos (línea cerrada), táctica PRO causal, copas reales,
economía viva. Los huecos reales: venta/ofertas/negociación, paneles del
desk que informen, finanzas de crédito/inversión, junta con cese, premios,
internacionales, pretemporada, partido visual y los módulos cosméticos
del launcher.

**Espera respuesta del usuario**: `PREGUNTAS.md` (13 preguntas) +
aprobación del inventario y el backlog.

**Capturas**: ninguna (sesión documental, sin pantallas nuevas).
