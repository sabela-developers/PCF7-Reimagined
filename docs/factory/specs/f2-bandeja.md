# SPEC F2-2 — Bandeja de decisiones

Fase 2, prioridad 2. Depende de: paneles-desk (usa su feed y accesos).

## Reglas

1. Los paneles del desk (o una bandeja central) plantean **dilemas con
   decisión**, no solo avisos: «el médico desaconseja convocar a X,
   ¿arriesgas?», «oferta aceptable por tu perla, ¿vendes?», «el
   financiero pide recortar nómina, ¿qué cedes?».
2. Cada dilema tiene 2-3 opciones con consecuencia real y diferida
   (moral, lesión, dinero, confianza), registrada en el save.
3. Frecuencia controlada: 0-2 dilemas por jornada, nunca spam; caducan
   (decidir tarde también es decidir).
4. Las opciones extremas tienen coste visible; ignorar tiene el coste
   por defecto narrado.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Empleado origen del dilema | bajo→alto | Recomendación más certera: el consejo del experto top acierta ~80%, el del novato ~55% (medible por Monte Carlo). |
| Asistente | bajo→alto | Ordena la bandeja por impacto real; con nivel bajo ordena mal. |

## Criterios

- Harness `smoke-bandeja.mjs`: dilema sembrado → opciones reales;
  consecuencia aplicada (p. ej. arriesgar → lesión agravada o heroica
  según semilla); caducidad decide sola; médico top vs base con
  recomendación verificable.
