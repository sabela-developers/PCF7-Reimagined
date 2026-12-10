# -*- coding: utf-8 -*-
"""Parche: fallback honesto de la liga inventada en trofeosLiga() (app.js).

Sin plantillas rivales no hay carrera que contar: el Pichichi/Zamora son
de la liga entera. La liga inventada de emergencia (data.js) no trae
jugadores ajenos (no hay D.leaguePlayers), así que la sección no se pinta
— misma regla de honestidad que la cantera: si el dato no existe, la
especie no existe. Descartado generar goleadores sintéticos: la liga
inventada es solo el arranque de emergencia y el juego real siempre
arranca de un pack; inventar 400 futbolistas ficticios para un modo
residual sería superficie falsa sin beneficio.
"""
import io, sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
p = 'public/js/app.js'
src = open(p, encoding='utf-8').read()
orig = src

old = """    /* Carreras Pichichi y Zamora en el momento de la jornada — el Zamora
       exige el mínimo de partidos de la regla (lo decide el motor). */
    trofeosLiga() {
      const pich = L.pichichi ? L.pichichi() : [];"""
new = """    /* Carreras Pichichi y Zamora en el momento de la jornada — el Zamora
       exige el mínimo de partidos de la regla (lo decide el motor).
       FALLBACK liga inventada (data.js de emergencia): sin plantillas
       rivales no hay carrera que contar — el Pichichi es de la liga
       entera y sin D.leaguePlayers solo se acumularían los goles del
       usuario, una media verdad rota. La sección no se pinta, misma
       regla de honestidad que la cantera: si el dato no existe, la
       especie no existe. (Descartado generar goleadores sintéticos: la
       liga inventada es solo el arranque de emergencia — el juego real
       siempre arranca de un pack.) */
    trofeosLiga() {
      if (!D.leaguePlayers || !Object.keys(D.leaguePlayers).length) return '';
      const pich = L.pichichi ? L.pichichi() : [];"""
assert old in src, 'cabecera de trofeosLiga no encontrada'
src = src.replace(old, new, 1)

open(p, 'w', encoding='utf-8', newline='\n').write(src)
print('OK app.js parcheado:', len(orig), '->', len(src))
