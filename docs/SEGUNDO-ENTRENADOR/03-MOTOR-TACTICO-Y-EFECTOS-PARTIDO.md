# 03 — Modelo táctico y efectos reales en el motor de partido

## 1. Objetivo

Cerrar la brecha entre lo que se dibuja, lo que se guarda y lo que el motor utiliza. La interfaz nunca debe afirmar que una orden afecta al partido si no existe una regla que la consuma.

## 2. Contrato de datos

Diseñar un modelo táctico versionado. Como mínimo debe distinguir:

- `schemaVersion`.
- `activePlanId` (A/B/C).
- `plans`: formación, posiciones de ataque/defensa, línea, carriles, ajustes de equipo, zonas, secuencias y órdenes.
- `playerInstructions`: roles, responsabilidades, apoyos, marcajes y reconversiones.
- `teamInstructions`: ritmo, anchura, presión, salida, marcaje, bloque, transición y enfoque.
- `patterns`: jugadas/automatismos con participantes y condiciones.
- `metadata`: origen de la recomendación, fecha/versión y estado de aplicación.

Los nombres son una propuesta de contrato; antes de implementarlos deben contrastarse con el modelo real del repositorio. No duplicar campos si ya existe un equivalente.

## 3. Tipos de instrucción

Separar expresamente:
1. **Posicional:** posición de partida y ocupación de zona.
2. **Movimiento:** carrera, apoyo, ruptura, repliegue, permuta.
3. **Relacional:** cubrir, marcar, relevar, asociarse.
4. **Colectiva:** presión, bloque, anchura, salida, transición.
5. **Patrón:** secuencia coordinada con varios jugadores.
6. **Visual:** capas, calor, zonas decorativas o guía de edición sin efecto directo.

Cada instrucción debe declarar:
- Parámetros.
- Condiciones.
- Jugadores/slots implicados.
- Prioridad.
- Compatibilidad.
- Coste/riesgo.
- Consumidor del motor.
- Método de cálculo.
- Pruebas que la validan.

## 4. Resolución de conflictos

Cuando dos instrucciones compitan:
1. Reglas de seguridad estructural (por ejemplo, no dejar sin cobertura una zona crítica por una orden contradictoria).
2. Instrucciones explícitas del usuario.
3. Plan colectivo.
4. Rol individual.
5. Preferencias y comportamientos contextuales.

La prioridad debe ser configurable y explicable. El sistema no debe borrar una instrucción: debe resolverla para el cálculo y avisar del conflicto en el diagnóstico.

## 5. Efectos de partido

El motor debe convertir la táctica en modificadores acotados sobre oportunidades y comportamiento, no en resultados garantizados.

Canales potenciales:
- Calidad de salida y progresión.
- Probabilidad de superar primera presión.
- Ocupación de zonas y generación de superioridades.
- Frecuencia/calidad de llegadas.
- Calidad de último pase.
- Protección de transición defensiva.
- Recuperación y presión.
- Exposición a balones a la espalda.
- Defensa de centros y segundas jugadas.
- Desgaste físico y pérdida de eficacia.
- Cohesión y riesgo de desorganización.

Los valores concretos, pesos y fórmulas deben calibrarse con simulaciones y tests; no se fijan aquí cifras arbitrarias.

## 6. Costes y contrapartidas

Toda instrucción potente debe tener contrapartida plausible:
- Presión alta: más recuperaciones potenciales, más gasto y más espacio a la espalda.
- Anchura extrema: más amplitud, más distancia entre jugadores y mayor necesidad de coberturas.
- Muchos jugadores por delante del balón: más presencia ofensiva, mayor riesgo de transición.
- Marcaje individual agresivo: reduce libertad de un rival, pero puede arrastrar al defensor fuera de zona.
- Libertad total: creatividad, pero menor disciplina posicional.
- Carrileros: profundidad y amplitud, con coste de recorrido.
- Salida directa: menos pases de riesgo bajo presión, pero más disputa y necesidad de apoyos.

No usar costes universales idénticos: dependen de atributos, energía, rol, nivel y contexto.

## 7. Reglas por jugador

El motor debe combinar:
- Atributos relevantes.
- Posición natural y dominio.
- Rol e instrucciones.
- Energía/forma cuando estén disponibles.
- Ubicación respecto a compañeros y rivales.
- Calidad de decisión/ejecución si existe en el modelo.

Evitar que una instrucción multiplique sin límite una habilidad. Los efectos deben estar acotados y ser auditables.

## 8. Motor de superioridades

Calcular ventajas por sectores:
- Número de jugadores disponibles.
- Distancia entre apoyos.
- Espacios libres.
- Perfiles individuales.
- Orientación corporal/posición si el motor dispone de ella.
- Capacidad de progresar hacia zona peligrosa.
- Cobertura ante pérdida.

El resultado debe alimentar el informe táctico y, de forma calibrada, los canales de ataque/defensa.

## 9. Patrones de jugada

No resolver la jugada dibujada como una secuencia rígida garantizada. Interpretarla como patrón:
- Condición de inicio.
- Zona objetivo.
- Participantes y roles.
- Opción principal.
- Alternativa.
- Requisitos de atributo.
- Respuesta defensiva probable.
- Resultado probabilístico.

La animación de pizarra sigue siendo una visualización didáctica. El partido utiliza el patrón como preferencia o posibilidad, sujeto a contexto y ejecución.

## 10. Migración de partidas

- Leer el esquema antiguo sin perder posiciones, roles ni ajustes.
- Añadir `schemaVersion`.
- Asignar valores neutros a instrucciones nuevas.
- No activar automáticamente comportamientos nuevos que cambien una táctica antigua.
- Mantener una ruta de guardado y carga compatible.
- Registrar advertencias de migración en desarrollo, no mostrarlas al usuario como errores técnicos.

## 11. Observabilidad y balance

Cada partido debe permitir inspeccionar en modo desarrollo:
- Qué instrucciones se leyeron.
- Qué instrucciones fueron ignoradas por incompatibilidad.
- Qué modificadores se aplicaron.
- Qué coste físico se calculó.
- Qué zonas o patrones influyeron.
- Qué límites evitaron efectos excesivos.

Añadir estadísticas agregadas para comprobar que una táctica no domina todas las demás. Evaluar miles de partidos sintéticos con equipos equilibrados y desiguales.

## 12. Condición de terminado

Una opción táctica no se considera implementada porque aparezca en pantalla o se guarde. Debe tener:
1. Dato persistido.
2. Validación.
3. Consumidor en el motor.
4. Efecto observable en pruebas controladas.
5. Coste/riesgo cuando corresponda.
6. Descripción fiel en interfaz y asesor.
