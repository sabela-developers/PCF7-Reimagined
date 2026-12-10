# -*- coding: utf-8 -*-
"""Parche documental: cabecera de sesion noche XV en PENDIENTE-PANTALLAS.md —
cierre del spec Pichichi/Zamora (coherencia + fallback + harness reparado)."""
import io, sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
p = 'docs/PENDIENTE-PANTALLAS.md'
src = open(p, encoding='utf-8').read()
orig = src

cabecera = """## Sesion 2026-12-10 (linea base de datos, noche XIV): ESTADO REAL DE PLANTILLA vivo — leyenda continua/fichaje/ascendido/baja con datos reales, CERRADO end-to-end"""

nueva = """## Sesion 2026-12-10 (linea de pantallas, noche XV): spec PICHICHI/ZAMORA CERRADO — coherencia cronica, fallback inventada y harness reparado

- INVENTARIO HONESTO al abrir (la leccion de la sesion): el relevo de
  noche XIV listaba Pichichi/Zamora como pendiente, pero YA ESTABA HECHO
  y commiteado desde el 8 dic (7200721 — indice leaguePlayers en packboot,
  atribucion en league.js, regla Zamora dinamica, UI con pestañas) y con
  i18n saldado el 9 dic. El commit nunca se documento en este relevo y por
  eso parecia pendiente. REGLA: antes de planificar una feature del
  candidato, mirar si ya existe en git log — media sesion de trabajo
  fantasma evitada. Lo que SI estaba mal de verdad:
  1. smoke-pichichi.mjs en ROJO: el harness media #modal-body pero el
     refactor de la familia (5517482) convirtio clasificacion/resultados
     en pantallas de stage — la bateria de noche XIV no lo incluia y la
     rotura paso inadvertida.
  2. BUG DE COHERENCIA real: los goles del usuario se atribuian por sorteo
     independiente en attributeGoals MIENTRAS matchEvents narraba otros
     goleadores — el Pichichi podia contradecir la cronica y la pantalla
     de Estadisticas (que si cuenta los narrados) en el primer partido.
  3. Fallback de liga inventada sin decidir: data.js no trae leaguePlayers
     y la seccion habria mostrado solo jugadores del usuario (media verdad).
- TANDA cerrada end-to-end:
  · league.js — noteGoal extraido; playLiga ya no sortea los goles del
    equipo del usuario; playNext los anota SOLO en liga con los goleadores
    que la cronica acaba de narrar (mismos eventos que Estadisticas). Los
    rivales siguen con atribucion ponderada DEM/DEL y el Zamora con el
    portero real del once (rotacion visible).
  · app.js — trofeosLiga() no pinta si no hay D.leaguePlayers: sin
    plantillas rivales no hay carrera que contar (honestidad de cantera).
    Descartado generar sinteticos: la inventada es arranque de emergencia.
  · smoke-pichichi.mjs reescrito al contrato de pantallas: coherencia
    verificada PARTIDO A PARTIDO en la aceleracion (0 divergencias en 7;
    agregado exacto 29==29 con los marcadores), regla Zamora, pantalla en
    #scr-body, cruce de pestañas, fallback con restauracion. 23/23 PASS.
  · ROADMAP spec marcado HECHO con decisiones: descartados la pestaña
    Fases (la cubren sidebar+fichas de copa) y el selector de division
    (decoracion deshonesta — solo primera es jugable). Limite documentado:
    clave equipo|corto no agrega traspasos mid-season dentro de la liga.
- Regresion en la misma pasada, todo verde: smoke-estadisticas (TODO EN
  VERDE — comparte el flujo de partido tocado), smoke-copa (0/0), npm test
  18/18, npm run build, smoke-retro (verificar antes de cerrar el commit).

## Siguiente (orden de candidatos, tras noche XV)

  a) PRIORIDAD ABSOLUTA: cualquier reporte del usuario sobre la pizarra
     horizontal, el estado de plantilla o las carreras Pichichi/Zamora.
  b) NO hacer joyas_fisicas (podada). analista_mercado BLOQUEADO.
     ENTRE-TEMPORADAS PROHIBIDO hasta que el usuario responda las 4
     preguntas de docs/ENTRE-TEMPORADAS.md.
  c) i18n agotada en todo el escritorio — no buscar trabajo salvo
     regresion roja.
  d) CAMINO PRINCIPAL — FEATURES con harness propio e inventario honesto
     (mirar git log antes de planificar, leccion noche XV):
     1. CSS muerto tb255 (unico resto del spec ROADMAP clasificacion):
        reglas rgba(var(--tbNN),a) sin sufijo -rgb muertas en produccion.
        OJO: activarlas cambia el render — capturas antes/despues; mejor
        en sesion con el usuario por ser puramente visual.
     2. Limite conocido de las bajas: la ficha del que se fue a otra liga
        sale pobre en la temporada vista — si al usuario le chirrria,
        abrir la ficha en su ultima temporada en el club.
     3. CALIFICACION ya existe como pantalla (familia de plantilla); las
        pendientes grandes de plantilla estan todas hechas. Mirar el
        roadmap para la siguiente feature grande que no dependa de
        entre-temporadas.
     4. Europa: la clasificacion europea de la temporada siguiente por
        puesto real — bloqueada por ENTRE-TEMPORADAS.

""" + cabecera

assert cabecera in src, 'cabecera noche XIV no encontrada'
src = src.replace(cabecera, nueva, 1)

open(p, 'w', encoding='utf-8', newline='\n').write(src)
print('OK PENDIENTE-PANTALLAS.md:', len(orig), '->', len(src))
