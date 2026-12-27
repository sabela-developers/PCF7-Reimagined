# SPEC F2-4 — Vestuario (promesas, capitanes, conflictos)

Fase 2, prioridad 4. Monta sobre moral/forma existentes y el psicólogo.

## Reglas

1. **Promesas de minutos**: al fichar o renovar se puede prometer rol
   (titular/indispensable/rotación). Incumplirla baja moral del jugador
   y su confianza en el mánager; cumplirla la sube.
2. **Capitanes**: el mánager nombra capitanes (veteranía+liderazgo);
   afectan a moral del grupo en rachas y median en conflictos.
3. **Conflictos**: eventos sembrados (perla que quiere salir, veterano
   relegado, enfrentamiento entre dos); cada uno con opciones de
   resolución (mediar/alinear/sancionar/ignorar) y consecuencia.
4. Moral grupal: el ambiente del vestuario (agregado + líderes) modula la
   forma base del equipo y la recuperación de rachas.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Psicólogo | bajo→alto | Detecta el conflicto antes de que estalle; sus mediaciones triunfan más; amortigua moral negativa grupal. |
| Asistente | medio→alto | Avisa del jugador con promesa incumplida antes de que estalle. |
| Segundo | medio→alto | El capitán recomendado encaja mejor (bonus de liderazgo real). |

## Criterios

- Harness `smoke-vestuario.mjs`: promesa registrada, incumplimiento
  detectado y moral baja; conflicto sembrado → resolver por opción;
  capitán con liderazgo alto levanta mejor una racha (Monte Carlo).
