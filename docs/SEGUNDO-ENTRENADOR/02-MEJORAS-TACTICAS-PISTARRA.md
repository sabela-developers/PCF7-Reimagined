# 02 — Mejoras tácticas de la pizarra y del sistema de equipo

## 1. Objetivo

Convertir la pizarra en una herramienta táctica completa y coherente. Debe conservar la rapidez de edición actual y añadir profundidad donde aporta decisiones visibles en el partido.

Cada mejora se clasifica como:
- **UI/visual:** puede representarse en la pizarra.
- **Modelo:** necesita nuevos datos persistidos.
- **Motor:** necesita reglas de partido que consuman esos datos.

## 2. Detector de superioridades e inferioridades

Analizar cada zona del campo y detectar:

- Superioridad numérica en banda, centro, mediapunta y zona de remate.
- Igualdad o inferioridad local.
- Jugador libre entre líneas.
- Lateral expuesto ante extremo y apoyo rival.
- Espacio a la espalda de la defensa.
- Zona congestionada con demasiados jugadores propios.
- Ausencia de apoyo cercano al poseedor.
- Distancia excesiva entre líneas.
- Ventaja por velocidad, pase, regate, fuerza o juego aéreo cuando existan esos atributos.

La lectura debe diferenciar superioridad **numérica**, **posicional** y **de perfil**. No basta con contar jugadores: un atacante lento contra dos defensores rápidos no debe producir una recomendación automática de ventaja.

La detección debe mostrar: zona, jugadores implicados, motivo, riesgo y ajuste sugerido.

## 3. Detector de contradicciones tácticas

Detectar incompatibilidades entre instrucciones:
- Línea alta con centrales lentos o con poca capacidad para defender espacio.
- Presión alta con energía insuficiente.
- Bloque bajo con línea de presión adelantada.
- Anchura abierta sin jugadores adecuados para ocupar bandas.
- Ataque por banda con carril vacío o lateral sin recorrido.
- Transición directa con ausencia de corredores.
- Salida asociativa con pocos jugadores cercanos o escasa capacidad de pase.
- Dos jugadores ocupando el mismo espacio y dejando otro vacío.
- Laterales ofensivos sin cobertura.
- Delantero aislado respecto a los medios.

No todas las contradicciones son errores. El usuario puede querer asumir un riesgo. Clasificación:
- **Incompatibilidad crítica:** la estructura se contradice de forma clara.
- **Riesgo alto:** puede funcionar, pero expone una zona.
- **Compromiso asumible:** existe coste, pero también beneficio.
- **Preferencia válida:** no debe corregirse.

El asesor explicará qué se gana y qué se sacrifica, sin imponer una táctica universal.

## 4. Roles individuales con comportamiento real

Los roles actuales deben pasar de etiquetas a perfiles con instrucciones consumibles. Se conservarán los nombres conocidos cuando sea razonable, pero se definirán:
- Zona de partida.
- Altura en ataque y defensa.
- Libertad horizontal.
- Responsabilidad de cobertura.
- Tipo de apoyo.
- Riesgo de abandonar posición.
- Exigencia física.
- Atributos relevantes.
- Posiciones compatibles.

Los catorce roles actuales deben revisarse individualmente: Portero clásico, Portero líbero, Defensa marcador, Defensa con salida, Carrilero, Pivote defensivo, Todoterreno, Organizador, Extremo abierto, Extremo interior, Enganche, Hombre objetivo, Cazagoles y Falso nueve.

No asignar comportamientos avanzados a una etiqueta sin definir su efecto. El factor de desgaste debe seguir siendo un componente, no el único comportamiento del rol.

## 5. Responsabilidades y apoyos

Convertir en instrucciones reales:
- Quedarse atrás.
- Equilibrado.
- Subir al ataque.
- Libertad total.
- Relevo natural.
- Apoyo al creador.
- Desmarque a la espalda.
- Cierre de banda.

Cada opción debe especificar cuándo actúa, qué posición modifica, qué compañero cubre el espacio y qué coste tiene. “Libertad total” no debe ser sinónimo de “Equilibrado”: debe permitir variación dentro de límites y con coste de estructura.

## 6. Sinergias y asociaciones entre jugadores

Detectar parejas y triángulos útiles:
- Lateral + extremo.
- Pivote + organizador.
- Mediapunta + delantero.
- Dos delanteros complementarios.
- Central con pase + medio que ofrece apoyo.
- Extremo que fija + interior que ataca el espacio.
- Carrilero + central exterior en línea de tres.

La sinergia debe basarse en atributos, posiciones, perfiles, movimientos y proximidad. Debe explicar la relación: quién fija, quién apoya, quién rompe, quién cubre.

La interfaz debe permitir seleccionar una pareja o triángulo y ver su conexión sobre el campo.

## 7. Reconversión posicional progresiva

El asesor debe detectar cuándo una demarcación secundaria puede convertirse en principal o cuándo conviene iniciar un aprendizaje.

Ejemplo ilustrativo: un jugador con atributos adecuados y dominio secundario de lateral derecho puede ser una alternativa excelente en esa posición, aunque su demarcación original sea otra. No se codificarán excepciones por nombre de jugador.

Datos necesarios:
- Demarcación principal y secundarias.
- Dominio actual por posición.
- Atributos relevantes para la nueva posición.
- Calidad estimada en la posición.
- Edad/experiencia si el juego dispone de ellas.
- Tiempo de adaptación.
- Riesgo de rendimiento durante el aprendizaje.

Estados: no apto, posible como emergencia, adaptación recomendable, dominio funcional, dominio consolidado. La reconversión requiere confirmación del usuario y no borra la posición original.

## 8. Herramientas nuevas de pizarra

### 8.1 Repliegue y coberturas
Dibujar rutas defensivas explícitas, asignar quién cubre a quién y marcar la zona que se protege. Deben persistirse como instrucciones defensivas reales, no como una flecha de ataque reutilizada.

### 8.2 Marcaje individual
Permitir seleccionar marcador y objetivo rival. Mostrar el emparejamiento, la zona de seguimiento, las condiciones de intercambio y el coste de perseguir al rival fuera de zona.

### 8.3 Trampas de presión
Definir zona de activación, orientación de la presión, jugadores que saltan, líneas de pase que se cierran y zona a la que se intenta conducir al rival. La trampa debe poder fallar si el rival supera la presión.

### 8.4 Desdoblamientos y permutas
Dibujar intercambios entre lateral/extremo, interior/extremo o delanteros. Debe quedar claro quién ocupa el espacio liberado y quién cubre la espalda.

### 8.5 Sobrecargas de zona
Seleccionar un carril o sector y definir cuántos jugadores se concentran, quién mantiene amplitud y qué zona queda expuesta.

### 8.6 Transformación entre fases
Permitir que un equipo tenga estructuras diferentes en ataque y defensa, y visualizar la transición entre ambas. Ejemplos de concepto: 4-3-3 que defiende 4-1-4-1; 3-2-4-1 con balón y 4-4-2 sin balón. Son ejemplos de diseño, no formaciones obligatorias.

## 9. Compatibilidad táctica de plantilla

Crear un índice explicable de adecuación de la plantilla al plan. No será una nota misteriosa ni una predicción exacta del resultado.

Desgloses:
- Adecuación de posiciones.
- Atributos clave.
- Energía y exigencia física.
- Coberturas.
- Asociaciones.
- Riesgo de contradicciones.
- Profundidad de banquillo para sostener el plan.

Mostrar fortalezas, carencias y los tres cambios de mayor impacto. El índice debe indicar la muestra utilizada y no penalizar datos desconocidos como si fueran malos.

## 10. Ajustes de equipo con semántica real

Cada control debe tener definición funcional y un efecto verificable:
- Ritmo de pase: velocidad de circulación/decisión, no solo velocidad de animación.
- Anchura: distribución real de posiciones y ocupación de carriles.
- Intensidad de presión: frecuencia y agresividad de acciones de presión, con coste físico y riesgo de ser superado.
- Salida de balón: asociativa, mixta o directa, con selección de apoyos y riesgo.
- Marcaje: zonal, mixto, individual o línea adelantada; distinguir marcaje de fuera de juego.
- Bloque: bajo, medio o alto/compacto; coordinarlo con la línea.
- Transición: contra directa, pausa y control, balón al espacio o cobertura escalonada.
- Enfoque: izquierda, centro, derecha o combinaciones; debe afectar a la distribución de ataques, no solo al resaltado.

No introducir un control si el motor no tiene una regla o un efecto derivado claramente definido.

## 11. Secuencias y jugadas

Una jugada debe conservar:
- Iniciador.
- Pasador.
- Receptor.
- Corredor.
- Destino.
- Tipo de movimiento.
- Línea de continuación.
- Rematador.
- Condiciones para ejecutarla.
- Alternativa si se cierra la primera ruta.

La pizarra puede animar la secuencia completa; el motor de partido debe traducirla a patrones y probabilidades, no prometer que cada pase dibujado se ejecutará exactamente.

## 12. Reglas de usabilidad

- No llenar el campo con todas las capas a la vez.
- Activar una superposición por vez por defecto.
- Leyenda persistente y discreta.
- Mostrar detalles al seleccionar jugador/zona.
- Acciones con deshacer.
- Confirmación antes de aplicar cambios a varios jugadores.
- Vista previa antes/después.
- Poder volver al estado previo del plan.
