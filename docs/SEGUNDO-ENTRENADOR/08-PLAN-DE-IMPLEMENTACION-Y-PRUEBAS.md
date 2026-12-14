# 08 — Plan de implementación y pruebas

## 1. Regla de desarrollo

No rehacer toda la pantalla de golpe. Evolucionar por fases, mantener la partida funcional y verificar cada conexión.

## 2. Fase 0 — Inventario y contrato

- Revisar el código actual y confirmar IDs, nombres de campos y funciones.
- Crear mapa de controles → estado → persistencia → motor.
- Definir el modelo táctico versionado.
- Definir migración de partidas antiguas.
- Identificar campos que hoy se guardan pero no se consumen.
- Acordar qué significa “efecto real” para cada opción.

**Salida:** contrato de datos y mapa de dependencias aprobados.

## 3. Fase 1 — Coherencia pizarra/motor

- Corregir serialización de pasos.
- Conservar receptor, destino, tipo y participantes.
- Implementar repliegue real (`arrow_back` o equivalente).
- Implementar marcaje con objetivo real.
- Permitir más de una instrucción por jugador cuando el modelo lo soporte.
- Separar secuencia visual de patrón táctico persistido.
- Añadir tests de ida y vuelta: UI → estado → guardado → carga → motor.

**Salida:** ninguna herramienta aparece como táctica efectiva sin consumidor.

## 4. Fase 2 — Semántica de equipo

Implementar efectos directos para ritmo, intensidad, construcción, marcaje, bloque y transición. Cada control debe cambiar un comportamiento o modificador documentado y tener costes asociados.

**Salida:** tests controlados que demuestran diferencias sin resultados deterministas.

## 5. Fase 3 — Roles, responsabilidades y apoyos

- Definir comportamiento de los catorce roles.
- Definir responsabilidades y apoyos.
- Implementar compatibilidad posicional y coste.
- Mostrar descripción breve en la UI.
- Migrar roles antiguos sin alterar valores inesperadamente.

**Salida:** cada rol tiene efecto documentado, pruebas y coste.

## 6. Fase 4 — Diagnóstico táctico

- Detector de superioridades.
- Detector de contradicciones.
- Distancias entre líneas.
- Coberturas y exposición.
- Encaje de plantilla.
- Calidad de datos/confianza.

**Salida:** informes verificables con casos positivos y negativos.

## 7. Fase 5 — Asociaciones y reconversión

- Motor de parejas y triángulos.
- Reconversión progresiva.
- Comparador de roles y demarcaciones.
- Plan de adaptación con umbrales.
- Confirmación y reversión.

**Salida:** ningún cambio irreversible ni automático.

## 8. Fase 6 — Herramientas de pizarra

Implementar repliegues, marcajes, trampas de presión, permutas, desdoblamientos, sobrecargas y transformaciones de estructura. Conectar cada herramienta con el contrato de datos y el motor.

**Salida:** visualización, persistencia y efecto de partido coherentes.

## 9. Fase 7 — Segundo entrenador

- Eliminar campo libre como flujo principal.
- Crear categorías y preguntas prefijadas.
- Generación contextual.
- Comparación de propuestas.
- Estados de propuesta y no repetición.
- Acciones Aplicar, Ver en pizarra, Comparar, Guardar y Descartar.
- Nivel y especialidad con efecto real en profundidad y calidad.

**Salida:** conversación guiada completa, sin callejones ni propuestas falsas.

## 10. Fase 8 — Rediseño visual

- Aplicar jerarquía de tres niveles.
- Cabecera compacta.
- Navegación por categorías.
- Tarjetas resumidas.
- Panel de detalle.
- Mini-pizarra contextual.
- Scroll interno.
- Accesibilidad y estados vacíos.

**Salida:** todas las funciones siguen accesibles, con menos ruido visual.

## 11. Pruebas funcionales

### Pizarra
- Mover jugadores en ataque y defensa.
- Cambiar entre A/B/C.
- Guardar/cargar esquemas.
- Deshacer y rehacer cuando proceda.
- Crear varias rutas.
- Crear y editar marcajes/repliegues.
- Confirmar que no se pierden receptores o participantes.

### Motor
- Mismo equipo y táctica base: referencia.
- Cambiar solo presión: cambia el canal de presión y el coste físico.
- Cambiar solo anchura: cambia ocupación de carriles.
- Cambiar solo transición: cambia decisiones de salida/contra.
- Cambiar solo rol: cambia comportamiento definido y desgaste.
- Comparar equipos con distintos atributos.
- Comprobar límites y ausencia de efectos desproporcionados.

### Asesor
- Detecta alertas conocidas.
- No detecta falsas alarmas en casos equilibrados.
- No inventa rival.
- No repite propuestas idénticas.
- No muestra jugadores inexistentes.
- Cada propuesta modifica solo los campos previstos.
- Descartar no equivale a aplicar.
- Guardar no equivale a aplicar.
- Volver atrás conserva el contexto.

### Interfaz
- Todas las categorías accesibles.
- Todos los controles actuales conservados.
- Navegación por teclado.
- Scroll interno.
- Ventana estrecha.
- Sin datos, datos parciales y errores.
- Acciones con confirmación y feedback.

## 12. Pruebas combinatorias

Generar matrices de:
- Niveles del asesor.
- Perfiles de plantilla.
- Familias tácticas.
- Formaciones.
- Distribuciones de atributos.
- Energía.
- Datos de rival presentes/ausentes.

Medir:
- Propuestas válidas.
- Duplicados.
- Cobertura del catálogo.
- Relevancia.
- Conflictos.
- Tiempo de generación.
- Diferencias de efecto en motor.

## 13. Balance estadístico

Ejecutar grandes lotes de partidos simulados:
- Igualdad de equipos.
- Diferencias fuertes de calidad.
- Equipos rápidos/lentos.
- Plantillas con poca energía.
- Formaciones de tres y cuatro defensas.
- Presión alta y bloque bajo.
- Varias combinaciones de roles.

Comprobar que ninguna opción sea siempre superior y que los costes sean observables.

## 14. Criterios de aceptación global

- Ninguna opción existente desaparece.
- Ninguna opción nueva es puramente decorativa si se anuncia como táctica efectiva.
- El asesor usa datos reales del manager.
- La conversación se realiza mediante opciones prefijadas.
- El diseño es minimalista por capas, no por recorte de funciones.
- Las propuestas son diversas, explicables y reversibles.
- Partidas antiguas cargan sin pérdida.
- Tests y build pasan.
