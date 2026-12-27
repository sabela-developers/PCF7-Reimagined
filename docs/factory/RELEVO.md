# RELEVO — estado de la software factory

Actualizado: 2026-12-27 (sesión 2, primera ejecución del ciclo).

## Estado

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
