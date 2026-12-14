# 06 — Diseño visual del segundo entrenador

## 1. Objetivo visual

La interfaz debe ser limpia, ordenada y minimalista sin perder ninguna capacidad. La complejidad vive en la estructura y en los datos; no debe aparecer toda a la vez en pantalla.

Dirección visual: panel táctico de videojuego de gestión deportiva, sobrio y moderno, con personalidad PC Fútbol. Evitar aspecto de chat genérico, dashboard corporativo, formulario interminable o ventana llena de tarjetas.

## 2. Principio: simplicidad por capas

Tres niveles de información:

- **Nivel 1 — Resumen:** qué ocurre y qué recomienda.
- **Nivel 2 — Detalle:** jugadores, zonas, motivos, ventajas y riesgos.
- **Nivel 3 — Configuración avanzada:** parámetros completos y edición precisa.

Ninguna opción se elimina. Se mueve al nivel donde resulta más útil. El detalle se despliega bajo demanda y se recuerda la última preferencia de expansión.

## 3. Distribución recomendada

Ventana de asesoría amplia, centrada, con altura controlada y scroll interno. No debe desplazar la página completa ni convertirse en una pantalla infinita.

### Cabecera compacta
- Retrato pequeño del segundo entrenador.
- Nombre, especialidad y nivel.
- Indicador discreto de contexto: Plan A · Próximo rival.
- Resumen de alertas (por ejemplo, “3 aspectos a revisar”).
- Cerrar.

No mostrar grandes barras, estadísticas decorativas ni textos repetidos.

### Navegación principal
Barra lateral estrecha o franja superior de categorías:
- Diagnóstico
- Ataque
- Defensa
- Dual
- Jugadas
- Roles
- Asociaciones
- Planes
- Rival
- Energía

Cada categoría puede llevar un contador pequeño solo si existe contenido pendiente. No llenar todo de badges.

### Área central
- Mensaje contextual breve.
- Pregunta prefijada.
- Opciones en botones compactos, agrupados por intención.
- Resultados en una lista de propuestas.

### Panel de detalle
Al seleccionar una propuesta:
- Título corto.
- Resumen en una línea.
- Evidencia.
- Jugadores implicados.
- Vista previa táctica pequeña.
- Beneficio previsto.
- Riesgo/coste.
- Efecto real en el motor.
- Acciones.

En escritorio puede ser una columna lateral; en ventanas más estrechas se abre como panel superpuesto o acordeón.

## 4. Boceto de composición

```text
┌─────────────────────────────────────────────────────────────────────┐
│ [Foto]  SEGUNDO ENTRENADOR · Nombre       NIVEL 4       [Cerrar]     │
│         Analista táctico · Plan A · Próximo rival                    │
├───────────────┬───────────────────────────────────┬─────────────────┤
│ DIAGNÓSTICO   │ He revisado el Plan A.             │ PROPUESTA       │
│ ATAQUE        │ Hay espacio a la espalda del       │                 │
│ DEFENSA       │ lateral derecho.                   │ Proteger banda  │
│ DUAL          │                                   │                 │
│ JUGADAS       │ ¿Qué quieres hacer?                │ Motivo          │
│ ROLES         │ [Proteger banda] [Atacar espacio]  │ Jugadores       │
│ ASOCIACIONES  │ [Comparar soluciones]              │ Riesgo          │
│ PLANES        │                                   │ Efecto motor    │
│ RIVAL         │ ───────────────────────────────   │                 │
│ ENERGÍA       │ 1. Ajustar cobertura ...           │ [Ver pizarra]   │
│               │ 2. Retrasar lateral ...            │ [Aplicar]       │
│               │ 3. Cambiar emparejamiento ...      │ [Descartar]     │
├───────────────┴───────────────────────────────────┴─────────────────┤
│ [Volver]  [Otra propuesta]  [Guardar para después]                  │
└─────────────────────────────────────────────────────────────────────┘
```

## 5. Tarjetas de propuesta

Cada propuesta debe ser compacta:
- Número o icono de categoría.
- Título de 3–6 palabras.
- Una línea de explicación.
- Etiqueta de riesgo solo cuando sea relevante.
- Indicador de jugadores implicados.
- Acción “Ver detalle”.

No mostrar todos los datos en cada tarjeta. No repetir título, resumen y explicación con el mismo texto.

## 6. Jerarquía y color

Paleta sugerida:
- Fondo azul carbón/grafito.
- Superficies ligeramente más claras.
- Texto principal claro y texto secundario gris.
- Color de acento dorado PCF para selección y acción principal.
- Verde para mejora potencial o ataque.
- Azul/cian para información y organización.
- Ámbar para riesgo moderado.
- Rojo solo para incompatibilidad seria.

El color nunca debe ser la única forma de transmitir estado. Añadir icono o texto.

## 7. Tipografía y densidad

- Títulos cortos.
- Texto de cuerpo legible.
- Evitar mayúsculas sostenidas en párrafos.
- Etiquetas pequeñas solo para metadatos.
- Espaciado consistente.
- No meter tablas grandes dentro de tarjetas.
- No usar texto de 8–9 px para información esencial.

## 8. Cómo conservar todas las opciones sin saturar

- Categorías estables: no esconder funciones porque no sean frecuentes.
- Subcategorías desplegables.
- “Más ajustes” para parámetros expertos.
- Búsqueda no textual opcional por categorías, no como sustituto de la conversación guiada.
- Filtros de jugador, zona y plan.
- Detalle bajo demanda.
- Sección “Todas las opciones” accesible desde cada familia.
- Panel de comparación para alternativas.
- La interfaz recuerda el último nivel de detalle elegido.

## 9. Visualización táctica

La mini-pizarra debe ser contextual:
- Resaltar solo jugadores y zona implicados.
- Atenuar el resto.
- Mostrar antes/después con un conmutador.
- Permitir “Abrir en pizarra” para edición completa.
- No representar como movimiento real aquello que sea solo un vector ilustrativo.
- Diferenciar visualmente ataque, defensa, cobertura y marcaje.

## 10. Acciones y confirmaciones

- **Aplicar:** aplica la propuesta al plan indicado y muestra confirmación.
- **Ver en pizarra:** abre el plan con los cambios en previsualización, aún sin aplicar.
- **Comparar:** muestra antes/después y, si procede, alternativas.
- **Guardar:** conserva la propuesta.
- **Descartar:** la oculta y registra la decisión.
- **Deshacer:** permite volver al estado previo.

Aplicar una recomendación compuesta debe mostrar exactamente qué jugadores y parámetros cambiarán.

## 11. Estados visuales

- Cargando análisis: mensaje breve, sin animación invasiva.
- Sin alertas: “No veo problemas importantes en este plan”.
- Datos insuficientes: explicar qué falta.
- Sin propuestas nuevas: ofrecer cambiar categoría o revisar propuestas guardadas.
- Propuesta aplicada: mostrar qué cambió.
- Propuesta incompatible: explicar por qué y ofrecer alternativa.
- Error de sincronización: no fingir que se guardó.

## 12. Accesibilidad y control

- Navegación por teclado.
- Foco visible.
- Contraste suficiente.
- Botones con etiquetas comprensibles.
- Áreas clicables cómodas.
- No depender exclusivamente del color.
- Animaciones breves y desactivables.
- Scroll dentro de paneles, no de toda la pantalla.

## 13. Lo que debe evitarse

- Chat de burbujas que ocupa toda la ventana.
- Campo de texto libre como elemento principal.
- Diez tarjetas grandes simultáneas.
- Scroll interminable.
- Mostrar todos los parámetros expertos al abrir.
- Repetir el nivel del entrenador en cada bloque.
- Indicadores sin significado real.
- Botones que aparentan aplicar cambios pero solo modifican el dibujo.
