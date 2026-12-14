# 05 — Catálogo de conversación prefijada

## 1. Regla principal

Eliminar el campo de texto libre como vía principal de órdenes. El usuario conversa eligiendo opciones. El asesor responde con lenguaje natural breve y ofrece nuevas opciones prefijadas.

No se trata de convertir el sistema en un formulario largo. Cada paso debe tener pocas opciones relevantes, adaptadas al contexto actual.

## 2. Entrada

La conversación abre con:
- Retrato y nombre del segundo entrenador.
- Nivel y especialidad.
- Plan activo y rival si está disponible.
- Resumen de alertas.
- Una frase contextual breve.
- Categorías principales.

Ejemplo: “He revisado el Plan A. Veo espacio a la espalda de tu lateral derecho y poca cobertura. ¿Qué quieres revisar?”

## 3. Categorías principales

1. Diagnóstico.
2. Ataque.
3. Defensa.
4. Ataque y defensa (Dual).
5. Jugadas.
6. Roles y jugadores.
7. Asociaciones.
8. Planes A/B/C.
9. Rival.
10. Energía y riesgo.

Las categorías que no tengan información aplicable pueden aparecer desactivadas con explicación, no desaparecer sin motivo.

## 4. Subcategorías y preguntas

### Diagnóstico
- ¿Qué problema es más importante?
  - Ver todos los avisos.
  - Revisar la defensa.
  - Revisar el centro del campo.
  - Revisar el ataque.
  - Revisar el estado físico.
- ¿Cómo quieres resolverlo?
  - Cambio mínimo.
  - Ajuste equilibrado.
  - Solución más agresiva.
  - Comparar alternativas.

### Ataque
- ¿Qué quieres mejorar?
  - Salida de balón.
  - Progresión por bandas.
  - Juego interior.
  - Llegada al área.
  - Rupturas a la espalda.
  - Apoyo al delantero.
- ¿Qué riesgo aceptamos?
  - Bajo.
  - Medio.
  - Alto.
- ¿Qué zona priorizamos?
  - Izquierda.
  - Centro.
  - Derecha.
  - Cambiar de lado.
  - Sin preferencia.

### Defensa
- ¿Qué quieres proteger?
  - Espalda de la defensa.
  - Centro.
  - Bandas.
  - Área.
  - Segunda jugada.
- ¿Cómo defendemos?
  - Bloque bajo.
  - Bloque medio.
  - Presión alta.
  - Presión tras pérdida.
  - Repliegue y contraataque.
- ¿Qué intensidad podemos sostener?
  - Conservadora.
  - Equilibrada.
  - Agresiva.

### Dual
- ¿Qué transición quieres corregir?
  - Ataque a defensa.
  - Defensa a ataque.
  - Ambas.
- ¿Qué estructura priorizamos?
  - Mantener seguridad.
  - Liberar laterales.
  - Cerrar el centro.
  - Preparar contraataque.

### Jugadas
- ¿Qué tipo de jugada ensayamos?
  - Salida desde atrás.
  - Progresión por banda.
  - Combinación interior.
  - Ruptura al espacio.
  - Centro y remate.
  - Llegada de segunda línea.
  - Presión coordinada.
- ¿Quién debe participar?
  - Recomiéndame los mejores.
  - Elegir pasador.
  - Elegir corredor.
  - Elegir rematador.
  - Cambiar participantes.
- ¿Quieres una alternativa?
  - Sí, otra ruta.
  - Sí, otros jugadores.
  - No, esta me vale.

### Roles y jugadores
- ¿Qué quieres revisar?
  - Roles actuales.
  - Responsabilidades.
  - Apoyos.
  - Posición secundaria.
  - Reconversión.
  - Jugador concreto.
- ¿Qué criterio priorizamos?
  - Rendimiento inmediato.
  - Equilibrio del equipo.
  - Desarrollo a medio plazo.
  - Menor desgaste.

### Asociaciones
- ¿Qué asociación buscamos?
  - Lateral y extremo.
  - Pivote y organizador.
  - Mediapunta y delantero.
  - Pareja de delanteros.
  - Central y medio de salida.
  - Recomiéndame una.
- ¿Qué queremos conseguir?
  - Crear superioridad.
  - Liberar espacio.
  - Proteger una zona.
  - Llegar al área.

### Planes A/B/C
- ¿Qué comparamos?
  - Plan A con B.
  - Plan A con C.
  - Los tres planes.
  - Plan actual contra propuesta.
- ¿Qué criterio importa más?
  - Equilibrio.
  - Ataque.
  - Defensa.
  - Energía.
  - Encaje con plantilla.

### Rival
- ¿Qué quieres preparar?
  - Frenar a su jugador más peligroso.
  - Atacar su zona débil.
  - Evitar su presión.
  - Protegernos de sus contras.
  - Comparar nuestros emparejamientos.
- Si no hay datos: “Todavía no tengo información fiable suficiente del rival. Puedo analizar nuestro equipo y preparar un plan general.”

### Energía y riesgo
- ¿Qué quieres priorizar?
  - Llegar frescos al final.
  - Mantener presión.
  - Repartir esfuerzos.
  - Reducir recorridos.
  - Preparar alternativas desde el banquillo.

## 5. Opciones contextuales

Las opciones no son un menú rígido. Se filtran con:
- Plan activo.
- Fase seleccionada.
- Jugadores disponibles.
- Atributos y posiciones.
- Datos del rival.
- Instrucciones ya aplicadas.
- Nivel y especialidad.
- Propuestas vistas o descartadas.

Ejemplos:
- Si no hay extremos, no ofrecer “doblar por banda con extremo” como primera opción.
- Si no hay datos del rival, no preguntar qué jugador rival marcar.
- Si el usuario está en fase Defensa, priorizar opciones defensivas.
- Si ya hay tres jugadores sobrecargando una banda, ofrecer equilibrio o cambio de orientación.
- Si un jugador está agotado, evitar recomendarle una función de máximo recorrido sin advertencia.

## 6. Navegación sin callejones

En cada respuesta ofrecer:
- Volver a categorías.
- Ver otra alternativa.
- Cambiar criterio.
- Ver explicación.
- Aplicar.
- Ver en pizarra.
- Guardar para después.

No obligar a recorrer todos los pasos. El usuario puede salir o volver atrás en cualquier momento.

## 7. Conversación compuesta

Permitir preguntas de varios pasos solo cuando aporten valor. Ejemplo:
1. “¿Quieres crear superioridad en banda o por dentro?”
2. “¿Qué carril?”
3. “¿Priorizamos al lateral o al extremo?”
4. Presentar dos o tres propuestas completas.

Evitar pedir al usuario información que el juego ya conoce.

## 8. Respuesta del asesor

Plantilla de respuesta:
- Una frase natural de lectura.
- Una evidencia concreta.
- Una o varias propuestas comparables.
- Riesgo/coste.
- Acciones.

El asesor puede tener personalidad y variar el tono, pero nunca cambiar la conclusión técnica por una frase decorativa.

## 9. Campo de texto libre

El campo actual debe retirarse de la experiencia normal. Si se mantiene una caja opcional en el futuro, debe ser secundaria, no necesaria para completar ninguna acción y no debe interpretar órdenes mediante coincidencias de palabras. La especificación funcional es conversación guiada prefijada.
