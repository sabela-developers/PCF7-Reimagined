# RELEVO — estado de la software factory

Actualizado: 2026-12-27 (sesión de preparación/auditoría).

## Estado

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
