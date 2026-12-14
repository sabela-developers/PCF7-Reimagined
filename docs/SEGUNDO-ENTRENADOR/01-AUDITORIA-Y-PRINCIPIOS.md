# 01 — Auditoría de partida y principios de diseño

## 1. Qué existe actualmente

La pantalla táctica trabaja con tres capas que deben mantenerse separadas:

- **Pizarra:** edición visual del dibujo, zonas, recorridos y secuencias.
- **Persistencia:** datos guardados por plan y por jugador.
- **Motor de liga:** subconjunto de datos que `tacticalReport()` interpreta para calcular efectos acotados en el encuentro.

La pantalla se integra con el manager mediante `PCFPRO`; el estado táctico se conserva en `S.tactics.pro`. `public/tacpro.html` contiene la interfaz, los controles, el simulador y el modal del asesor. `public/js/app.js` realiza la integración y la correspondencia de jugadores. `public/js/league.js` calcula el informe táctico y sus consecuencias.

## 2. Estructura funcional existente

- Tres planes: A, B y C.
- Posiciones ofensivas y defensivas por plan.
- Fases de visualización: Ataque, Defensa y Dual.
- Once titular seleccionable.
- Pestañas Jugador, Equipo y Jugadas.
- Once sistemas predefinidos y gestor de hasta ocho esquemas personalizados.
- Herramientas de mover ficha, desmarque, pase/tiro, edición de codo/destino/remate, zona de presión, deshacer y limpiar.
- Superposiciones de áreas, calor, carriles y línea de presión.
- Roles individuales, responsabilidad y apoyo.
- Modal de segundo entrenador con seis temas: Diagnóstico, Ataque, Defensa, Dual, Jugadas y Roles.

## 3. Qué consume actualmente el motor

Según la auditoría del código aportada:

| Elemento | Situación actual |
|---|---|
| Formación y posiciones ataque/defensa | Sí; intervienen en geometría, compactación y efectos acotados. |
| Línea de presión | Sí; influye en presión, bloque y desgaste. |
| Carriles activos | Sí; se proyectan a un foco interior/mixto/bandas. |
| Flechas tipadas persistidas | Sí; se traducen en vectores por slot, con posibles costes de caos/cohesión/desgaste. |
| Rol individual | Principalmente modula el desgaste táctico. |
| Posición ofensiva | Se compara con la zona natural/slot; una desviación extrema puede penalizar la media efectiva. |
| `teamTempo` | Guardado, no leído directamente como regla independiente. |
| `teamPressInt` | Guardado, no leído directamente por `tacticalReport()`. |
| `teamBuild` | Guardado, sin efecto directo independiente conocido. |
| `teamMarking` | La etiqueta no es consumida directamente; algunos valores fuerzan cambios indirectos de línea. |
| `teamBlock` | Influencia indirecta cuando modifica línea o anchura. |
| `teamTransition` | Guardado; no hay regla directa por cada etiqueta. |
| Áreas, calor y zonas de presión dibujadas | Visualización/estado; no son por sí mismas reglas de partido. |
| Pasos de pase, tiro y presión de la animación | No se resuelven como sucesos reales del partido. |
| Receptor exacto y línea de remate | Se pierden en la conversión actual a vectores. |
| Apoyos por etiqueta | Algunos desplazan geometría; no todos tienen efecto autónomo. |

**Regla de documentación:** cualquier desarrollo futuro debe actualizar esta tabla y sus pruebas. No se debe anunciar una mejora como efectiva hasta que exista un consumidor verificable en el motor.

## 4. Límites de serialización que hay que corregir

1. Los pasos `run` y `pass` se convierten en `arrow_run` y `arrow_cut`; se conserva el vector, pero no necesariamente receptor ni línea final del remate.
2. El motor conoce `arrow_back` y `arrow_mark`, pero la interfaz actual no ofrece una edición visual completa y coherente para ambos.
3. Los pasos dibujados en fase Defensa no se convierten automáticamente en una orden real de repliegue.
4. El modelo actual admite como máximo una flecha por slot; si hay varias, puede prevalecer la última.
5. La animación puede enseñar una secuencia más rica que los datos que finalmente llegan al motor.
6. La simulación de pizarra no calcula acierto, robo, fuera de juego, gol ni estadísticas de partido.

La solución no es ocultar estas diferencias: hay que ampliar el modelo para conservar las instrucciones relevantes, validar su compatibilidad y traducirlas a reglas del motor.

## 5. Roles y preferencias actuales

Hay catorce perfiles de rol, pero hoy son principalmente etiquetas y factores de desgaste. Responsabilidades como Quedarse Atrás, Equilibrado, Subir al Ataque y Libertad Total no tienen todas una semántica táctica independiente. Apoyos como Apoyo al Creador o Relevo Natural tampoco deben tratarse como comportamientos ejecutados si solo están guardados.

La evolución debe convertirlos en instrucciones explícitas, sin romper partidas antiguas ni atribuirles efectos retroactivos no existentes.

## 6. Principios para evolucionar sin romper

- Mantener planes A/B/C y roles compartidos por jugador salvo que se decida expresamente otra cosa.
- Mantener compatibilidad con partidas guardadas antiguas mediante migraciones con valores por defecto.
- No borrar controles actuales: reorganizarlos y darles efectos reales.
- Distinguir instrucción, visualización y resultado simulado.
- Evitar que dos controles distintos modifiquen silenciosamente el mismo parámetro de manera contradictoria.
- Toda opción debe tener descripción breve, efecto, coste y compatibilidad.
- Las propuestas del asesor deben utilizar exactamente las mismas acciones que la pizarra y el motor pueden representar.

## 7. Glosario

- **Plan:** conjunto táctico A, B o C.
- **Fase:** vista o estructura de Ataque, Defensa o Dual.
- **Instrucción:** dato táctico persistido que el motor sabe interpretar.
- **Visualización:** ayuda gráfica que no implica efecto en el partido.
- **Propuesta:** cambio recomendado que aún no se ha aplicado.
- **Sinergia:** complementariedad entre dos o más jugadores o movimientos.
- **Superioridad:** ventaja local de número, espacio, perfil o estructura.
- **Reconversión:** adaptación progresiva de un jugador a una demarcación nueva.
