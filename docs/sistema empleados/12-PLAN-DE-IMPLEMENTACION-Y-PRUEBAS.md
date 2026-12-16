# 12 — Plan de implementación y pruebas

## Fase 0: auditoría del repositorio
- Localizar modelo actual de empleados, contratos, entrenamiento y simulación.
- Localizar economía, calendario y paso de semanas.
- Localizar efectos existentes de segundo entrenador y táctica.
- Identificar guardado y migraciones.
- No reemplazar sistemas existentes sin entenderlos.

## Fase 1: motor común
- Catálogo declarativo.
- Grafo de requisitos.
- Compatibilidad y exclusividades.
- Investigación única, progreso semanal y cancelación.
- Persistencia y migraciones.
- Tests del motor sin efectos de partido.

## Fase 2: efectos y puestos prioritarios
Implementar primero:
1. Segundo entrenador.
2. Asistente.
3. Fisioterapeuta.
4. Ojeador.
5. Secretario técnico.

Después:
6. Psicólogo.
7. Entrenador de juveniles.
8. Entrenador de porteros.
9. Entrenadores técnicos.
10. Cuidador del césped.

## Fase 3: sinergias
- Sinergias internas.
- Sinergias entre puestos.
- Activación/desactivación por disponibilidad.
- Prevención de acumulación duplicada.

## Fase 4: interfaz
- Lista de empleados.
- Ficha y árboles.
- Contratación y comparación.
- Formación e investigación.
- Exclusividades y sinergias.
- Alertas y explicación de efectos.

## Fase 5: contenido
- Completar árboles de cada puesto.
- Añadir maestrías.
- Añadir descubrimientos ocultos.
- Ajustar economía y tiempos.

## Pruebas obligatorias
1. No se pueden iniciar dos investigaciones simultáneas en un empleado.
2. Cancelar no devuelve dinero ni tiempo.
3. Cancelar no borra conocimientos adquiridos.
4. Un nodo no se puede adquirir sin requisitos.
5. Las exclusividades bloquean solo el alcance definido.
6. Los nodos compatibles siguen disponibles.
7. Las sinergias requieren todos los participantes.
8. La marcha de un empleado elimina sus efectos y sinergias.
9. Efectos acumulados respetan límites.
10. La investigación progresa correctamente al avanzar semanas y temporadas.
11. Las maestrías requieren varias temporadas en condiciones normales.
12. El mercado genera perfiles distintos y no solo empleados dominantes.
13. La UI explica efectos, costes y bloqueos antes de confirmar.
14. Los saves antiguos se migran sin perder datos.
15. Ningún aprendizaje activo queda sin consumidor real.

## Criterios de aceptación
- Todos los puestos están representados.
- Los árboles se pueden ampliar por datos.
- No hay habilidades decorativas.
- La economía no permite completar todo fácilmente.
- El jugador entiende por qué una rama está bloqueada.
- El sistema sigue siendo manejable y no exige microgestión semanal constante.
