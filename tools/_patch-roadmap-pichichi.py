# -*- coding: utf-8 -*-
"""Parche documental: marca el spec Pichichi/Zamora como HECHO en ROADMAP.md,
con las decisiones tomadas y lo descartado con criterio."""
import io, sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
p = 'docs/ROADMAP.md'
src = open(p, encoding='utf-8').read()
orig = src

ancla = """- Fallback liga inventada (datos de ejemplo): generar nombres sintéticos
  estables sembrados por id de equipo, o simplemente ocultar la sección
  si no hay datos — decidir en implementación; prioridad a ligas reales.
- No olvidar: tras esta feature, REVISAR CSS muerto tb255 (arriba)."""
nuevo = """- Fallback liga inventada (datos de ejemplo): generar nombres sintéticos
  estables sembrados por id de equipo, o simplemente ocultar la sección
  si no hay datos — decidir en implementación; prioridad a ligas reales.
- No olvidar: tras esta feature, REVISAR CSS muerto tb255 (arriba).

HECHO (2026-12-08 noche, commit 7200721 — índice + atribución + regla Zamora
+ UI + pestañas cruzadas; CERRADO del todo 2026-12-10 noche XV):
- El índice ligero vive en packboot.derive (leaguePlayers: corto/pos/media
  por equipo, ~12 KB) y viaja en el payload; league.js acumula S.pstats
  (Pichichi) y S.kstats (Zamora) en todos los partidos de liga.
- REGLA ZAMORA dinámica implementada: mínimo ceil(jornadas×0.6) con suelo 3
  — un portero sin minutos nunca lidera aunque tenga 0 goles en contra.
- UI: las dos carreras "en ese momento" bajo la tabla de clasificación
  (top 5 con escudo, líder marcado) y pestañas cruzadas
  Clasificación | Resultados/Partidos entre las dos pantallas.
- COHERENCIA narración↔Pichichi (noche XV): los goles del equipo del
  usuario en liga los anotan los goleadores que la crónica narra de verdad
  (los mismos eventos que alimentan Estadísticas), nunca un sorteo paralelo
  — antes el azar independiente podía contradecir la crónica en el primer
  partido. Verificado partido a partido en el harness.
- FALLBACK liga inventada DECIDIDO (noche XV): la sección NO se pinta si
  no hay leaguePlayers — el Pichichi es de la liga entera y sin plantillas
  rivales solo acumularía goles del usuario (media verdad rota). Descartado
  generar goleadores sintéticos: la liga inventada es solo el arranque de
  emergencia y el juego real siempre arranca de un pack — inventar 400
  futbolistas ficticios para un modo residual sería superficie falsa.
- Límite documentado: la clave equipo|corto no agrega los goles de un
  jugador traspasado entre clubes de la liga a mitad de temporada (aparece
  dos veces, una por club). leaguePlayers no trae qid y los rivales no
  fichan en este modelo — solo afecta a ventas del usuario dentro de la
  liga; si al usuario le chirría, cruzar por nombre+posición.
- DESCARTADO del mockup con criterio (espíritu, no letra): la tercera
  pestaña «Fases Finales/Trofeos» la cubren el sidebar COPAS Y TORNEOS y
  la ficha de cada competición; el selector de división (1ª/2ª/2ªB) sería
  decoración deshonesta — solo la primera es jugable y la 2ª existe solo
  como bolsa de copa sin clasificación.
- Harness: tools/visual/smoke-pichichi.mjs (reescrito en noche XV al
  contrato de pantallas — el refactor de la familia convirtió los modales
  en pantallas de stage y el harness original medía #modal-body).
- PENDIENTE del spec: solo la revisión del CSS muerto tb255 (punto 4)."""
assert ancla in src, 'ancla del spec no encontrada'
src = src.replace(ancla, nuevo, 1)

open(p, 'w', encoding='utf-8', newline='\n').write(src)
print('OK ROADMAP.md:', len(orig), '->', len(src))
