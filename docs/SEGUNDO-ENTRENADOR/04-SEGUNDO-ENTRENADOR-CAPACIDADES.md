# 04 — Segundo entrenador: capacidades completas

## 1. Misión

El segundo entrenador es un asesor táctico integrado en la partida. Debe leer la plantilla, el plan, el estado físico, las instrucciones, la pizarra y los datos del rival que realmente existan. Su trabajo es explicar problemas, descubrir oportunidades y proponer cambios aplicables.

No es un chatbot de texto libre. La conversación se conduce mediante categorías y opciones prefijadas que se actualizan con el contexto.

## 2. Qué debe analizar

### Equipo propio
- Formación y estructuras de ataque/defensa.
- Posiciones naturales y secundarias.
- Atributos técnicos y físicos disponibles.
- Energía, forma, moral y estado cuando existan.
- Calidad por demarcación.
- Roles, responsabilidades y apoyos.
- Anchura, presión, bloque, salida y transición.
- Carriles y zonas ocupadas.
- Distancias entre líneas.
- Coberturas y exposición.
- Calidad del banquillo y alternativas.
- Carga física que implica el plan.

### Rival
Solo cuando haya información real:
- Formación y estructura.
- Jugadores conocidos y atributos disponibles.
- Zonas fuertes/débiles.
- Amenazas individuales.
- Tendencias observadas si el juego guarda historial.
- Posibles emparejamientos.
- Espacios que concede.

Si no hay datos, decir “sin información suficiente del rival”. No inventar una formación ni tendencias.

### Pizarra
- Rutas dibujadas.
- Secuencias.
- Jugadores implicados.
- Zonas de presión.
- Superioridades.
- Espacios sin ocupar.
- Compatibilidad entre dibujo y órdenes persistidas.

## 3. Diagnósticos

El asesor debe detectar, como mínimo:

1. Portero incorrecto en el once o ausencia de portero válido.
2. Jugador con rol incompatible con su perfil.
3. Energía insuficiente para el esfuerzo asignado.
4. Reparto desequilibrado de defensas, medios y delanteros.
5. Defensor lento expuesto a línea alta.
6. Distancia excesiva entre defensa y medios.
7. Delantero aislado por transición o falta de apoyos.
8. Anchura y carriles contradictorios.
9. Jugadores demasiado juntos o zonas congestionadas.
10. Huecos entre líneas.
11. Falta de cobertura de laterales/carrileros.
12. Superioridad rival en una zona.
13. Emparejamiento individual desfavorable.
14. Exceso de jugadores por delante del balón.
15. Presión no sostenible por energía.
16. Salida de balón inadecuada para los perfiles disponibles.
17. Falta de rematadores o de jugadores que ataquen el área.
18. Dependencia excesiva de un jugador.
19. Jugadores colocados en una posición secundaria con rendimiento potencial mejorable.
20. Instrucciones guardadas que la versión actual del motor aún no consume.

Cada diagnóstico debe tener severidad, evidencia, confianza y recomendación. No convertir toda diferencia en una alerta roja.

## 4. Familias de recomendaciones

### A. Diagnóstico
- Corregir desequilibrio de líneas.
- Proteger un jugador expuesto.
- Reducir distancia entre líneas.
- Ajustar presión al estado físico.
- Resolver aislamiento del delantero.
- Corregir incompatibilidad de carriles.
- Mejorar cobertura de una zona.
- Revisar emparejamiento.

### B. Ataque
- Abrir o cerrar el campo.
- Crear superioridad en banda o centro.
- Liberar un jugador entre líneas.
- Añadir apoyo al poseedor.
- Desmarque a la espalda.
- Permuta entre lateral y extremo.
- Sobrecarga de banda.
- Cambio de orientación.
- Salida asociativa o directa.
- Llegada de segunda línea.
- Asociaciones y triángulos.
- Variantes de jugada con distintos pasadores/corredores/finalizadores.

### C. Defensa
- Bajar o subir línea.
- Ajustar bloque.
- Cerrar carril interior.
- Proteger banda.
- Repliegue y coberturas.
- Marcaje individual contextual.
- Trampa de presión.
- Presión tras pérdida.
- Defender espacio a la espalda.
- Evitar que un central salga de zona.
- Ajustar altura y distancia de líneas.

### D. Dual
- Mejorar transformación ataque-defensa.
- Evitar que los laterales queden altos sin cobertura.
- Definir quién equilibra tras pérdida.
- Mantener estructura de seguridad.
- Ajustar las posiciones de repliegue.
- Coordinar presión inicial y bloque de recuperación.

### E. Jugadas
- Crear jugada de salida.
- Crear progresión por banda.
- Crear combinación interior.
- Crear ruptura al espacio.
- Crear centro y remate.
- Crear llegada de segunda línea.
- Crear presión coordinada.
- Proponer alternativa si la ruta principal queda cerrada.
- Variar los participantes para no depender siempre de los mismos.

### F. Roles
- Cambiar rol según atributos.
- Ajustar responsabilidad.
- Asignar apoyo.
- Proponer reconversión posicional.
- Identificar jugador para una función nueva.
- Comparar dos roles y explicar diferencias.

### G. Sinergias
- Parejas y triángulos.
- Sociedades por banda.
- Conexión entre creador y finalizador.
- Cobertura entre lateral y extremo.
- Complementariedad de delanteros.
- Asociación de salida entre central y pivote.

### H. Plan y rival
- Comparar A/B/C.
- Proponer plan alternativo.
- Contrarrestar una amenaza rival conocida.
- Identificar qué plan encaja mejor con la plantilla.
- Preparar cambios contextuales si el rival modifica su estructura.

### I. Preparación física y gestión de riesgo
- Reducir esfuerzo a jugadores fatigados.
- Repartir recorridos.
- Identificar suplente compatible.
- Evitar que una táctica exija esfuerzos que la plantilla no puede sostener.

## 5. Reconversión posicional

La recomendación debe incluir:
- Posición actual.
- Nueva posición propuesta.
- Motivo basado en atributos y dominio.
- Calidad estimada en la nueva posición.
- Pérdida temporal esperada durante adaptación.
- Tiempo o hitos de aprendizaje si el sistema de progresión los soporta.
- Nivel de riesgo.
- Plan de adaptación gradual.
- Alternativa de mantenerlo en su puesto.

No hay excepciones por nombre. El ejemplo de un centrocampista que puede rendir como lateral debe resolverse mediante datos, no por una regla nominal.

## 6. Nivel del segundo entrenador

La escala de nivel real del juego debe consultarse antes de implementarlo. Si se confirma la escala 0–5:
- **Nivel 0:** avisos sencillos y lectura básica.
- **Nivel 1:** problemas evidentes y ajustes directos.
- **Nivel 2:** combina atributos, posiciones y estructura.
- **Nivel 3:** detecta superioridades, coberturas y asociaciones.
- **Nivel 4:** propone secuencias alternativas y contramedidas.
- **Nivel 5:** análisis contextual amplio, escenarios y recomendaciones compuestas.

El nivel afecta a:
- Profundidad de diagnóstico.
- Calidad de filtros.
- Número de alternativas mostradas.
- Capacidad de combinar variables.
- Detección de problemas menos evidentes.
- Anticipación de consecuencias.

El nivel no debe convertir al asesor en omnisciente: un nivel alto no inventa datos ausentes.

## 7. Especialidades

La especialidad puede ampliar la profundidad en un área:
- Analista táctico: lectura de estructura y rival.
- Entrenador ofensivo: creación y progresión.
- Entrenador defensivo: bloque, presión y coberturas.
- Preparador: coste físico y sostenibilidad.
- Especialista en desarrollo: roles y reconversión.

La especialidad no debe bloquear el acceso a funciones básicas; debe mejorar calidad y detalle.

## 8. Forma de explicar una recomendación

Toda propuesta incluye:
1. **Qué he visto.**
2. **Por qué importa.**
3. **Qué propongo cambiar.**
4. **Quién participa.**
5. **Qué mejora puede aportar.**
6. **Qué riesgo o coste tiene.**
7. **Qué elementos del partido modificará realmente.**
8. **Botones:** Aplicar, Ver en pizarra, Comparar, Descartar.

No usar promesas absolutas (“marcarás”, “ganarás”). Usar lenguaje probabilístico y concreto.

## 9. No repetición y aprendizaje de la sesión

Estados independientes:
- Nueva.
- Mostrada.
- Guardada para después.
- Aplicada.
- Descartada.
- Rechazada por incompatibilidad.

No marcar una propuesta como aplicada al añadirla a la cola. No perder una propuesta por cerrar el modal. Permitir recuperar recomendaciones guardadas. Si se descarta, no repetir la misma combinación en la misma situación salvo que cambie materialmente el contexto.

## 10. Límites

- No realiza sustituciones automáticamente.
- No cambia el once sin confirmación.
- No cambia de plan activo sin confirmación.
- No inventa datos del rival.
- No simula una jugada como si fuese el resultado del partido.
- No aplica reconversiones irreversibles.
- No oculta los costes de una propuesta.
