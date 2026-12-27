# RESUMEN — diario de la factory

## 2026-12-27 — F-04 calidad del empleado en el feed (sesión 5)

**Hecho**: el nivel del profesional ya manda en lo que su panel cuenta
(spec «Calidad del empleado → qué avisa»). `feedLevel(role)` bandea
top/mid/low/vac con umbrales configurables en `STAFFDEF.FEED`
({top:8, low:4}, escala 1-10). Efectos reales: priorización — el aviso
no-urgente del top entra tras el bloque de urgentes (lo importante
nunca se entierra; el base deja que lo último lo tape); antelación —
el médico top ve el alta una semana antes («el alta puede llegar la
próxima semana», sig por jugador) y el financiero top lee la caja de
APERTURA de la semana («la caja va justa» 300-450, sig vivo); el
preparador deja el umbral de fundido en 70/65/55 por banda (el aviso
tardío del bajo es retraso de verdad en la pendiente de forma);
precisión — el parte de lesión y los avisos de caja/jornada negativa
van exactos (top), con horquilla honrada (medio) o sin cifras
(bajo/genérico). El popover del puesto vacante dice «Función sin
cubrir: nadie vigila este frente del club.» con acceso directo
«Contratar ›» a la bolsa del puesto — los avisos heredados del
titular anterior se conservan.

**Verificado**: `smoke-desk-feed.mjs` verde a la 2.ª corrida — la 1.ª
cayó por ciclo de vida honesto, no por bug: las ofertas de cesión se
retiran al mercado de invierno (`loanInOffers` → [] en jornada ≥19) y
el acceso probado quedó apuntando a una oferta histórica; el harness
ahora distingue oferta viva (deep-link + feed-hl contractual) de
retirada (abre la sección). La cirugía top vs base fija attrs+univ, no
`.level` — `STAFF.trainWeek` recalcula `levelOf` cada jornada.
Sección «CALIDAD»: bandas, priorización SONDA-PRIO, alta anticipada
(2 jugadores, top sí / base no), caja justa (top sí / base no) y las
3 variantes de precisión bajo mínimos. `npm test` 170/170, build ok,
9 claves i18n ×7 idiomas. Bonus real: el médico del fixture resulta
ser banda baja — sus partes en vivo ya salen sin cifras.

**Capturas**: `docs/factory/capturas/f04-vacante-{1920,1440}.png` —
popover del segundo entrenador vacante con «Función sin cubrir» y el
acceso a Contratar (nuevo prep `vacante` en captura-factory.mjs).

**Espera respuesta del usuario**: aprobación visual de F-03 y de la
captura de F-04; `PREGUNTAS.md` sigue abierto. Lo siguiente es F-05
(venta de jugadores — spec mercado-ventas).

## 2026-12-27 — F-03 paneles del desk (sesión 4)

**Hecho**: las tarjetas de empleados del desk informan. Franja superior
con el último aviso + badge «+N», punto dorado de no leído, borde ámbar
si la cola tiene urgente vivo; clic → popover anclado al strip con la
cola completa (8, con scroll), cabecera «rol · nombre», pie «Ficha›» y
cada fila con icono i3 por familia + etiqueta de destino que ejecuta el
acceso `act:{open,arg}` con deep-link al ítem exacto (oferta en
Decisiones, jugador en Plantilla/Fichar, tarjeta de lesionado en la
clínica de alipro — shadow DOM incluido) y destello `.feed-hl` en el
destino. Abrir el popover marca leído sin repintar el strip; el puesto
vacante muestra una fila de reposo con la cita real del informe, nunca
lorem. `tools/visual/captura-factory.mjs` nuevo: capturas de aprobación
del fixture a 1920/1440 con prep configurable.

**Verificado**: `smoke-desk-feed.mjs` verde end-to-end a la 3.ª corrida
(las dos primeras cayeron por detalles del harness: `.scr__back` oculto
en Empleados → cerrar con Escape; el aviso de lesión sobrevive al alta
en cola → hay que simular hasta una lesión VIVA para probar el destino;
la simulación headless no repinta el strip → forzar `renderAll` por la
UI). La captura cazó un bug real: `<svg><use>` sin viewBox en el svg
externo renderizaba a 300 px y estrangulaba las filas — arreglado
exponiendo `icons3d.viewBox(id)` y viewBox opcional en `G.icon`.
`npm test` 170/170, sin claves i18n nuevas.

**Capturas**: `docs/factory/capturas/f03-paneles-{1920,1440}.png` —
desk con franjas activas (urgente en médico, +N en financiero y
director) y popover del médico con accesos.

**Espera respuesta del usuario**: aprobación visual de F-03;
`PREGUNTAS.md` sigue abierto. Lo siguiente es F-04 (efecto de calidad
de empleados y panel vacante honesto).

## 2026-12-27 — F-02 feed de avisos por rol (sesión 3)

**Hecho**: modelo `S.deskFeed` en `league.js` — cola acotada (8) por rol
del desk con avisos `{ev,key,params,urg,act:{open,arg},unread,sig?}`
guardados como plantilla+params (traducción al mostrar, como el
diario). API exportada `feed/deskFeed/feedUnread/feedRead`, dedup por
firma `sig` para detecciones recurrentes (jugador fundido) y vacante
honesto: un puesto sin cubrir no genera avisos. ~20 puntos de
generación en los sitios donde nacen los hechos cubriendo a los 9
roles (lesiones y altas del médico, jornada negativa/caja baja del
financiero, ofertas y cierres de mercado del director y el secretario,
findings del segundo, obras del de instalaciones, hitos del preparador,
perlas del cantero, investigación al rol que la completó). Persistencia
gratis por el save integral y `deskFeed` fuera del fingerprint para que
marcar leído no ensucie la partida. 8 claves i18n nuevas × 7 idiomas.

**Verificado**: `smoke-desk-feed.mjs` verde a la primera — lesión real
de Rufete con jugador exacto y acceso a lesionados, 2 ofertas de cesión
del arranque → director→decisiones, investigación del ojeador → su
cola→empleados, persistencia byte-equal tras grabar/cargar, vacante
honesto y dedup por sig. `npm test` 170/170.

**Capturas**: ninguna (modelo de datos; la franja/badge/popover es
F-03).

**Espera respuesta del usuario**: `PREGUNTAS.md` sigue abierto (13
preguntas); F-03 (UI de paneles) es lo siguiente y es visual — saldrá
POR APROBAR con captura.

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
