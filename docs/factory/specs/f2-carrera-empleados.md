# SPEC F2-3 — Empleados con carrera

Fase 2, prioridad 3. Monta sobre el sistema de empleados cerrado
(F1-F5.7): individuos con potencial, experiencia, mercado de candidatos.

## Reglas

1. **Mejora por hacer**: la experiencia crece por temporadas en el cargo
   y por logros (ascenso, título, canterano debutado, informe certero) —
   distinto de la investigación de árbol (ya existe).
2. **Peticiones de subida**: con rendimiento bueno el empleado negocia
   salario al renovar (evento con opciones: subir / mantener y arriesgar
   su marcha / promesa de revisión).
3. **Clubes que los pescan**: empleados top reciben ofertas de otros
   clubes (frecuencia por nivel y reputación del club interesado); el
   empleado sopesa salario vs lealtad (attr universal `lealtad` existe).
4. Contramedida: renovar antes, subir el rol a «intocable», o dejarle
   ir y recomponer (mercado de candidatos existe).
5. Carrera visible: historial del empleado en su ficha (clubes, logros).

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Director deportivo | bajo→alto | Avisa antes de que el empleado se vaya; mejora las contraofertas (retención +x%). |
| Asistente | cualquiera | El aviso «X ha recibido una oferta» llega por su panel. |
| Financiero | medio→alto | Estima el coste de retener vs reemplazar (indemnización + candidatos). |

## Criterios

- Harness `smoke-carrera-empleados.mjs`: petición de subida → negociar;
  oferta externa → se pierde o se retiene según respuesta; lealtad modula;
  historial persiste en el save.
