# ROADMAP

## Fase 0 — Andamiaje (1 sesión)
Repo, build TS, pantalla vacía con router de escenas, tema base.

## Fase 0.5 — Base de datos histórica (1984/85 → presente)

Antes de que "elegir equipo" sea real, la plantilla/equipos deben venir de
datos históricos, no de literales. Ver `docs/DATABASE.md`.

- Constructor canónico: `tools/db/pcfutbol_retro_db_builder_v6.py`.
- Catálogo de temporadas: `tools/db/catalog_seasons.py` →
  `temporadas_manifest.json` (84 temporadas España + Italia).
- Bloqueante actual: corte de WDQS + cobertura desigual de `P1923`.
- Tarea: importar `SeasonPack` al motor TS y sustituir `data.ts` hardcodeado.

## Fase 1 — Vertical slice jugable (objetivo: jugar ya)
1. Menú principal con estética PCF7-reimaginada (base: mockups en
   pcf5-work/mockup del otro proyecto).
2. Nueva partida: elegir equipo de la liga española 96/97 o similar.
3. Plantilla: ver jugadores con atributos.
4. Simular jornada: motor propio v0 (goles esperados Poisson bivariado +
   modificadores por táctica/moral/forma).
5. Clasificación y calendario avanzando semana a semana.
6. Guardar/cargar.

**Definición de hecho**: puedes jugar una temporada completa (rápido, sin
partido visual) y sentir tensión por el título. Todo lo demás son fases.

## Fase 2 — Promanager
Finanzas, patrocinios, obras del estadio, empleados, prima/directiva.

## Fase 3 — Partido visual
Visor 2D del partido (nuestro motor, eventos del sim). Opción de integrar un
simulador visual existente para partidos destacados — evaluar League-Soccer
solo si encaja (ojo: es 3D tiempo real, NO batch).

## Fase 4 — Mercado y mundo vivo
IA de traspasos, cantera, otras ligas en segundo plano, prensa.

## Fase 5 — Pulido y modding
Temas, editor de datos, localización.
