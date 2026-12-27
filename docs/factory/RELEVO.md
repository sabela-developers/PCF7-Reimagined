# RELEVO — estado de la software factory

Actualizado: 2026-12-27 (sesión 3, tercera ejecución del ciclo).

## Estado

**F-02 HECHO** — feed de avisos por rol (`S.deskFeed` + generadores).
Spec: `docs/factory/specs/paneles-desk.md`. Intento 1/3, a la primera.

- `public/js/league.js`: modelo `S.deskFeed` (cola acotada de 8 por rol,
  aviso `{ev,key,params,urg,act:{open,arg},unread,sig?}`), helpers
  `feed/deskFeed/feedUnread/feedRead` exportados, `sig` para
  deduplicación por firma, `moneyMillions` para el n en gramática de
  época. La vacante no genera: `feed()` sale si `staff2[role]` no
  existe — nadie informa de lo que nadie ve.
- Generadores en los puntos donde nacen los hechos (~20): ofertas de
  cesión entrantes al arranque (director→decisiones), lesión nueva
  (warn/urgent ≥3 sem), susto preventivo y alta médica (médico→
  lesionados, arg=id), titular fundido form<65 con sig por jugador
  (preparador→entrenamiento), jornada en negativo y caja<300
  (financiero→caja), findings publicados del asesor (segundo→
  tacticas/avisos), cesiones salientes pendientes y opciones de compra
  al cerrar temporada (director→decisiones), fichaje rechazado/
  completado/juvenil (secretario→fichar), renovación rechazada
  (director→plantilla), loanIn/loanOut aceptados y rechazados
  (director→decisiones), investigación pausada por fondos (financiero→
  caja) y completada (al rol del empleado→empleados, vía
  `researchRoleOf`), obras de estadio (instalaciones→estadio), hitos de
  entrenamiento: posición aprendida y med+1 (preparador→entrenamiento),
  perlas del filial al arranque (cantera→filial), plantilla corta al
  cierre (director→plantilla).
- Persistencia gratis: `save()` serializa `S` entera; `adoptLoaded`
  normaliza `deskFeed` en saves legados. `deskFeed` excluido del
  `fingerprint()` (junto a view/unread/staffMarket): marcar leído no
  ensucia la partida.
- i18n: 8 claves nuevas en `public/js/i18n.js` × 7 idiomas (las que no
  coinciden con keys existentes del diario); el resto reutiliza las
  plantillas de `addNews`.
- `tools/visual/smoke-desk-feed.mjs` — `node tools/visual/
  smoke-desk-feed.mjs [url] [seed]`. Verifica: API y exports, 2 ofertas
  de cesión → director→decisiones, vacante honesto (borrando
  `staff2.medico` no genera), sig dedup, tope de cola, lesión real de
  Rufete (seed 7) → médico con jugador exacto y acceso a lesionados,
  alta médica, investigación completada → cola del rol (ojeador→
  empleados), jornada en negativo → financiero, persistencia byte-equal
  grabar→cargar. 0 fallos, 0 errores JS.
- `npm test` verde (170 tests).
- **Siguiente: F-03** — UI de paneles del desk (franja de aviso, badge,
  popover, accesos que llaman `feedRead` al abrir). Es visual: terminará
  en POR APROBAR con captura.

## Estado anterior

**F-01 HECHO** — simulador multi-temporada con detector de anomalías
(intento 1/3, a la primera tras corregir un waitForFunction).

- `tools/visual/sim-temporadas.mjs` — `node tools/visual/sim-temporadas.mjs
  [url] [N] [seed]`. Por temporada: `playNext()` hasta `L.over`
  (Math.random mulberry32 por temporada), métricas de cierre y la
  transición real `packboot.continueSeason` con el snap/carry exacto
  de app.js; tras la recarga lee `PCF.DATA.offseason` (diario del
  verano) y el índice ligero de la liga.
- Detector con umbrales documentados en el fichero: TRABADA, GOLEADA,
  MEDIA-GOLES, RUINA, INFLACION (deriva, no oscilación — la composición
  oscila ±2.5 honesta con ascensos/descensos), PLANTILLA, MERCADO,
  COMPOSICION (coherencia descenso/ascenso), CARRERA, TRANSICION,
  ERROR-JS. Exit 1 si hay anomalías.
- Verificado: 5 temporadas con seed 1 y con seed 42 — 0 anomalías, 0
  errores JS. El mundo es coherente: campeones plausibles (Barça ×2,
  Madrid ×3, Depor), yo-yo histórico Sevilla/Betis, mercado vivo
  (40-48 mov./verano), plantilla del usuario mengua por no fichar
  (20→16, esperado del sim).
- OJO transición: `location.reload()` dispara el `beforeunload` del
  juego (progreso sin grabar) — el harness acepta diálogos con
  `page.on('dialog')`.
- **Siguiente: F-02** (feed de avisos por rol — spec
  `specs/paneles-desk.md`; es la petición estrella: F-02→F-04).

## Estado anterior

**F-00 HECHO** — partida de prueba fija (intento 1/3, a la primera).

- `tools/visual/lib-fixture.mjs`: `harness()`/`newHarnessPage()`
  (navegador + página + colectores errors/fails/check), `bootPartida()`
  (launcher→setup→teamsel año+club→despacho; club por QID, nombre o
  'first'; hook `enTeamsel` para capturas), `sembrar()`/
  `restaurarRandom()` (mulberry32 compartido), `avanzarJornadas()`
  (avance headless determinista), `grabarFixture()`/`cargarFixture()`
  (save documentado `{meta,state}` sin careerId → adopción tolerante).
  Fixture canónico: Málaga CF Q8857, La Liga 2000/2001.
- Harnesses refactorizados: `smoke-retro.mjs` (verde) y
  `smoke-tactica-real.mjs` (verde: 0 errores JS, 0 fallos).
- Verificación extra de la API de fixture: boot→3 jornadas semilla 7→
  grabar→recargar+boot de OTRA carrera→inyectar→`load()` adopta
  (ev=3, played=3). Sonda temporal borrada.
- Arreglo al vuelo en smoke-retro: la aserción de Casillas esperaba el
  display antiguo «Iker CASILLAS»; la regla vigente (nombres oficiales,
  2026-12-13) lo deja en «Iker Casillas». Aserción alineada.
- **Siguiente: F-01** (simulador multi-temporada con detector de
  anomalías; depende de F-00 — `avanzarJornadas`/`sembrar` ya están).

## Estado anterior

**Preparación TERMINADA** (pendiente de tu revisión y respuestas):

- `ESTADO.md` — auditoría del repo: stack, verificación, huecos.
- `INVENTARIO.md` — cada pantalla/sistema con estado honesto y las
  ausencias PCF5 completas.
- `ESTILO.md` — patrón visual extraído del desk/alineación/táctica
  (canales de tema, componentes, dialectos, shadow DOM).
- `specs/` — 13 especificaciones: paneles-desk, mercado-ventas,
  negociacion, finanzas, directiva, estadio, premios-ceremonias,
  internacionales, pretemporada, mapa-componente, partido-visual,
  filial-real + las 6 de fase 2 (f2-*).
- `BACKLOG.md` — 26+7 tareas ordenadas por dependencias con criterios.
- `CICLO.md` — el bucle de cada ejecución (arranque, una tarea, 3
  intentos, commit en `factory`, RELEVO continuo, STOP).
- `PREGUNTAS.md` — 13 preguntas de alcance/reglas/estilo.
- `AGENTS.md` — sección Factory añadida (roles, ciclo, continuidad).

## Lo siguiente (en orden)

1. **Tú**: revisar INVENTARIO/BACKLOG y responder PREGUNTAS.md
   (sobre todo: filial, promanager, tarjetas del launcher, partido
   visual, fotos de estadio, cese, modelo de ventas).
2. Factory: F-00 (partida de prueba fija) → F-01 (simulador
   multi-temporada) → F-02..F-04 (paneles de empleados del desk).

## Avisos

- Rama de trabajo: `factory` (ya activa; el commit de esta preparación
  es el primero de la línea).
- No hay tarea EN CURSO: la próxima ejecución arranca limpia por F-00.
- ENTRE-TEMPORADAS sigue vetado a rediseño profundo (pendiente de tus 4
  respuestas en docs/ENTRE-TEMPORADAS.md): la pretemporada (F-18) solo
  consume su API existente, no la reabre.
