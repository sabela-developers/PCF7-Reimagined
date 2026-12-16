# 01 — Arquitectura común del sistema

## Modelo conceptual
Cada empleado contiene:
- Identidad, puesto, edad profesional y experiencia.
- Rasgos innatos y afinidades.
- Conocimientos adquiridos.
- Investigación activa (máximo una).
- Historial de formación.
- Reputación profesional.
- Coste salarial y coste de contratación.
- Relaciones y sinergias con otros empleados.
- Estado contractual y disponibilidad.

## No hay nivel global 1–10
Se elimina el nivel general como medida de calidad. La progresión se expresa mediante el grafo de conocimientos. Para compatibilidad con sistemas antiguos puede existir un campo derivado de valoración, pero no debe gobernar el diseño.

La antigua idea de nivel máximo 10 se transforma en profundidad de progresión: fundamentos, especialización, avanzado, experto y maestría. Son categorías de complejidad, no niveles que suben de forma lineal.

## Grafo de aprendizajes
Cada árbol es un grafo dirigido acíclico (DAG), con:
- Nodos.
- Requisitos AND/OR.
- Coste.
- Duración base.
- Afinidades.
- Etiquetas de compatibilidad.
- Exclusividades.
- Efectos.
- Desbloqueos.
- Posibles sinergias.

Los requisitos AND exigen todos los nodos indicados. Los OR permiten cualquiera de las rutas especificadas. Evitar ciclos.

## Efectos y consumidores
Cada efecto debe declarar un consumidor real, por ejemplo:
- `match.tacticalReport`
- `match.playerTraining`
- `match.playerCondition`
- `match.injuryModel`
- `club.scouting`
- `club.transfers`
- `club.finance`
- `club.pitchCondition`
- `club.morale`
- `club.youthDevelopment`
- `club.staffManagement`

Los nombres son contratos conceptuales; al implementar hay que mapearlos a las funciones reales del repositorio. No crear efectos que solo cambien una descripción o un número sin consecuencia jugable.

## Separación de responsabilidades
- Catálogo estático: definición de puestos, árboles, nodos y reglas.
- Estado de partida: conocimientos adquiridos, investigación activa, historial y contratos.
- Motor de aprendizaje: requisitos, tiempo, costes, cancelación y finalización.
- Motor de efectos: aplica modificadores con límites y trazabilidad.
- Motor de sinergias: evalúa combinaciones y evita duplicar bonificaciones.
- UI: presenta el catálogo y las consecuencias, no contiene reglas económicas o de simulación.

## Extensibilidad
Añadir un nuevo aprendizaje debe consistir principalmente en declarar datos y un efecto ya soportado. Un nuevo tipo de efecto requiere:
1. contrato de datos;
2. consumidor;
3. límites y contrapartidas;
4. pruebas unitarias;
5. pruebas de integración;
6. explicación en UI.

## Reglas anti-exploit
- Un mismo efecto no se acumula ilimitadamente.
- Bonificaciones porcentuales deben tener límites globales.
- Duplicar empleados con el mismo conocimiento puede aumentar cobertura, no multiplicar sin límite la misma bonificación.
- El orden de evaluación debe ser determinista.
- Debe existir trazabilidad de qué empleado y qué aprendizaje causan cada efecto.
