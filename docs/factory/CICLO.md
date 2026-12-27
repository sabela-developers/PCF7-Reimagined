# CICLO — qué hace cada ejecución de la factory

## Arranque de sesión (siempre, sin memoria)

1. Lee `AGENTS.md` (reglas del proyecto + sección de la factory),
   `docs/factory/CICLO.md`, `docs/factory/RELEVO.md` y
   `docs/factory/BACKLOG.md`. Revisa `git status` y `git log` de la rama
   `factory`.
2. Si RELEVO marca una tarea EN CURSO a medias: **continúala** en vez de
   empezar otra (nunca descartes trabajo a medias sin motivo registrado).
3. Si no hay tarea en curso: coge la **primera tarea PENDIENTE sin
   bloqueos** del BACKLOG (orden de la tabla).

## Ejecución de la tarea (una sola por ejecución)

1. Marca la tarea EN CURSO en BACKLOG y escribe RELEVO (tarea, plan,
   primer paso).
2. Lee la spec correspondiente en `docs/factory/specs/` (si falta o una
   regla no está: escribe la duda en `PREGUNTAS.md`, NO te la inventes, y
   sigue con otra tarea).
3. Roles (ver AGENTS.md §Factory): el **programador** (o **diseñador-ui**
   si es pantalla, usando ESTILO.md) implementa; el **tester** compila y
   corre su harness; el **revisor** compara contra la spec y ESTILO.
4. **Vertical slice obligatorio**: la tarea termina en algo jugable con
   datos reales de la partida — nunca pantallas huecas ni breadth-first.
5. Cada feature lleva su harness `tools/visual/smoke-*.mjs` y sus claves
   i18n en los 8 idiomas. Efecto de empleado donde corresponda, con la
   tabla «rol, nivel, efecto» de la spec.
6. **Máximo 3 intentos** de hacer pasar la verificación. Si falla:
   marca la tarea `BLOQUEADA` con el motivo en BACKLOG y RELEVO, deshaz
   sus cambios (`git checkout` de los ficheros tocados) y continúa con
   la siguiente tarea.
7. Si pasa: commit en la rama `factory` (formato del proyecto, nunca
   `git push`), captura a `docs/factory/capturas/` si es pantalla, y
   marca la tarea `POR APROBAR` (a falta del OK del usuario a la captura)
   o `HECHO` si no es visual.
8. Actualiza BACKLOG.md, RELEVO.md y RESUMEN.md (entrada del día) y
   termina — **una sola tarea por ejecución**.

## RELEVO.md (regla continua)

Mantenlo actualizado **después de cada paso**, no solo al final: tarea en
curso, qué está hecho, qué falta, el siguiente paso exacto, errores vistos
e intentos (n/3). La sesión puede cortarse en cualquier momento.

## Parada y control

- Si no quedan tareas PENDIENTE: crea el archivo `STOP` en la raíz.
- Antes de crear STOP por agotamiento: auditoría final contra
  INVENTARIO.md y las specs — juega/simula una temporada completa con el
  simulador (F-01), comprueba guardar/cargar, y genera el ejecutable de
  Windows si procede. Lo que falle vuelve al BACKLOG como tarea nueva.
  STOP solo si la auditoría pasa, o si lo único que queda está BLOQUEADO
  o espera respuesta del usuario — en ese caso explica cuál en
  `docs/factory/ENTREGA.md` con la lista de lo pendiente.
- Si tres sesiones seguidas no avanzan: explica el motivo en RELEVO.md y
  crea STOP.
- `RESUMEN.md` cada día trabajado: lo hecho, capturas y lo que espera
  respuesta del usuario.

## Reglas de siempre (del proyecto)

- Español en docs y conversación. Nunca `git push`.
- No medir diffs contra el PCF original como criterio de aceptación:
  fidelidad de espíritu.
- Windows: procesos largos desacoplados por WMI (patrón PCF5).
- Parches del motor (PCF_EXTERNAL_DATA/packboot): reaplicar si se portan
  mejoras del usuario desde Descargas.
- Filial oculto, línea panorámica cerrada, ENTRE-TEMPORADAS según
  pendiente de respuestas: no reabrir sin orden del usuario.
