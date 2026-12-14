# 07 — Motor combinatorio, calidad de propuestas y datos

## 1. Objetivo

Generar recomendaciones realmente distintas, relevantes y válidas. No cumplir una cuota creando cien variantes cosméticas de la misma sugerencia.

La exigencia de diseño es disponer de un catálogo amplio: objetivo inicial mínimo de 100 combinaciones válidas por nivel del segundo entrenador × perfil de plantilla × familia táctica, sujeto a pruebas de diversidad y utilidad. No significa mostrar cien propuestas a la vez.

## 2. Flujo de generación

1. Construir fotografía del contexto.
2. Validar integridad de datos.
3. Ejecutar detectores.
4. Generar candidatos.
5. Comprobar compatibilidad con el modelo y motor.
6. Puntuar beneficio, coste y confianza.
7. Agrupar duplicados y propuestas equivalentes.
8. Seleccionar alternativas diversas.
9. Presentar una tanda pequeña.
10. Registrar estado y contexto de cada propuesta.

## 3. Contexto normalizado

Debe incluir, cuando exista:
- Plan y formación.
- Fase de pizarra.
- Coordenadas ataque/defensa.
- Carriles, anchura, línea, bloque, presión.
- Construcción y transición.
- Roles, responsabilidades y apoyos.
- Jugadores titulares y suplentes.
- Atributos, energía, posición natural/secundaria.
- Pasos y patrones.
- Rival y datos conocidos.
- Historial de recomendaciones y decisiones.

Cada campo debe tener origen, fecha y nivel de fiabilidad.

## 4. Perfil de plantilla

No usar etiquetas vagas como “equipo ofensivo”. Construir perfiles derivados:
- Plantilla rápida/lenta.
- Calidad de pase y salida.
- Dominio de bandas.
- Capacidad de juego interior.
- Poder físico/aéreo.
- Profundidad de banquillo.
- Capacidad de presión.
- Calidad de centrales defendiendo espacio.
- Disponibilidad de creadores y finalizadores.
- Energía media y distribución del esfuerzo.

Los perfiles pueden coexistir. No reducir toda la plantilla a una sola clase.

## 5. Familias tácticas

- Posicionamiento y estructura.
- Anchura y carriles.
- Presión y bloque.
- Salida y progresión.
- Transiciones.
- Coberturas y marcajes.
- Roles y responsabilidades.
- Asociaciones.
- Patrones de jugada.
- Reconversión.
- Planes alternativos.

## 6. Matriz de combinaciones

La generación cruza:
- Nivel del asesor.
- Perfil de plantilla.
- Familia táctica.
- Problema detectado.
- Zona.
- Jugadores disponibles.
- Riesgo aceptado.
- Instrucciones actuales.
- Rival conocido.
- Historial de propuestas.

No todas las combinaciones deben producir una propuesta. Se descartan las que no tienen sentido.

## 7. Reglas de puntuación

Puntuar cada candidato según:
- Relevancia para el problema.
- Encaje con atributos.
- Encaje posicional.
- Beneficio táctico estimado.
- Coste físico.
- Riesgo estructural.
- Confianza de los datos.
- Complejidad para el usuario.
- Diversidad respecto a lo ya mostrado.

La puntuación debe ser explicable. No usar una nota única sin desglose interno.

## 8. Diversidad real

Dos propuestas son duplicadas si:
- Cambian solo el texto.
- Cambian un jugador por otro sin cambiar el mecanismo táctico.
- Modifican un valor mínimo sin efecto estratégico.
- Presentan el mismo resultado con distinto nombre.

Para contar como distintas deben variar sustancialmente la estructura, el mecanismo, los participantes, la zona, la secuencia o el coste/beneficio.

## 9. Alternativas comparables

Cuando sea posible, presentar:
- Opción conservadora.
- Opción equilibrada.
- Opción agresiva.

No forzar tres si solo hay una válida. Comparar beneficio, riesgo, jugadores y cambios concretos.

## 10. Catálogo de jugadas

Cruzar candidatos de:
- Pasadores.
- Corredores.
- Apoyos.
- Finalizadores.
- Carriles.
- Tipo de progresión.
- Alternativa de continuación.

La selección debe usar filtros de calidad, dominio, posición, energía y compatibilidad. Variar participantes cuando la diferencia sea significativa. No repetir siempre la estrella del equipo.

## 11. Objetivo de 100 combinaciones

Para cada celda de nivel × perfil × familia:
- Generar candidatos sintéticos.
- Filtrar incompatibles.
- Agrupar equivalentes.
- Medir combinaciones válidas distintas.
- Revisar que tengan efecto táctico diferente.
- Probarlas con contextos de plantilla variados.

El objetivo de 100 es un umbral de cobertura del catálogo, no una obligación de mostrar 100 ni de fabricar opciones cuando los datos no lo permiten. Si una celda no llega al mínimo, registrar el déficit y ampliar reglas; no inflar el contador.

## 12. No repetición y estado

Persistir por propuesta:
- ID estable.
- Firma de contexto.
- Familia y subfamilia.
- Jugadores implicados.
- Cambios sugeridos.
- Estado (nueva, mostrada, guardada, aplicada, descartada).
- Motivo de descarte si existe.
- Fecha y plan.
- Versión de reglas que la generó.

No marcar como vista/aplicada al añadirla a una cola interna. Registrar “mostrada” cuando realmente se presenta al usuario. Una propuesta descartada puede volver si el contexto cambia de forma material y el asesor explica qué ha cambiado.

## 13. Caché y rendimiento

- Reutilizar diagnósticos mientras el contexto no cambie.
- Invalidar por jugador, plan, instrucción, rival o energía.
- No recalcular toda la matriz tras cada clic de UI.
- Mantener generación determinista para facilitar tests.
- No depender de servicios externos para la lógica táctica básica.

## 14. Trazabilidad

Cada propuesta debe poder responder:
- ¿Qué datos la originaron?
- ¿Qué regla la generó?
- ¿Qué filtros superó?
- ¿Qué alternativas descartó?
- ¿Qué efecto espera?
- ¿Qué parte del motor la consume?
