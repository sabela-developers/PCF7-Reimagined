# SPEC — Filial real (segundo equipo con competición)

**BLOQUEADA por decisión del usuario**: el botón Filial está oculto
(`hidden data-filial-off` en index.html) y la decisión de reactivarlo es
suya (ver ROADMAP §filial y PREGUNTAS.md). Esta spec queda redactada para
el día que se autorice; no implementar antes.

## Reglas (borrador)

1. El filial compite en su categoría (Segunda B equivalente abstracta)
   con calendario propio simplificado: resultados semanales, tabla.
2. Los juveniles acumulan minutos reales → progreso más rápido y con
   lectura de nivel (en vez del potencial difuso actual solamente).
3. Subir/bajar jugadores entre primer equipo y filial con reglas
   (un juvenil puede jugar ambos; un senior baja para recuperar forma).
4. Entrenador juvenil y coord. de inferiores (roles existentes) gestionan
   el filial: su nivel mejora los resultados y el crecimiento.
5. Ojeo de filiales ajenos (ya existe base) se amplía a cesiones
   solicitudes entrantes por perlas.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Director de cantera | bajo→alto | Progreso de juveniles en filial ×1.0→×1.3; detecta perlas antes. |
| Entrenador juvenil | bajo→alto | Resultados del filial; menos lesiones de juveniles. |
| Ojeador juvenil | bajo→alto | Lectura de potencial más fina y horquilla más estrecha. |

## Criterios (cuando se autorice)

- Harness `smoke-filial-real.mjs` nuevo (el actual `smoke-filial.mjs`
  sigue cubriendo la cantera en plantilla).
