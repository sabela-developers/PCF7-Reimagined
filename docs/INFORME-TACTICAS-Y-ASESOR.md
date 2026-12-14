# Informe de Tácticas y del segundo entrenador

## Resumen

Tácticas es la pizarra avanzada integrada en el manager. Recibe el once y los
datos reales de la carrera, mantiene tres planes tácticos, permite editar el
dibujo colectivo e individual y guarda el resultado en el modelo que consulta
el motor de partidos.

El segundo entrenador presenta una asesoría local por temas. Actualmente ofrece
diagnósticos y propuestas calculadas con reglas y atributos disponibles; no
consulta una IA externa. La interfaz todavía permite escribir órdenes libres,
aunque el objetivo solicitado ahora es sustituirlas por una conversación
totalmente prefijada, clara y organizada.

Para el inventario detallado de cada control de la pizarra, el trazado de
desmarques y pases, la simulación y sus efectos reales, consulta
[Informe exhaustivo de las opciones de la pantalla Tácticas](INFORME-OPCIONES-TACTICAS.md).

## 1. Cómo llega el estado real a la pizarra

1. `app.js` monta `public/tacpro.html` dentro de la pantalla Tácticas.
2. El puente siembra el club, rival, entrenador, plantilla titular, atributos,
   retratos, banderas y estado táctico. Los identificadores locales de la
   pizarra se asocian con los IDs reales mediante `__pcfRealIds`.
3. La pizarra expone `PCFPRO` para que el manager pueda sembrar, leer y guardar
   su estado. Al preparar el modal se usa el segundo entrenador real de la
   partida, no un personaje fijo.
4. El puente compara un digest del estado y vuelca cambios a `S.tactics.pro`.
   Hay un vigilante mientras la página está montada y se fuerza el volcado antes
   de navegar y destruir el iframe.
5. Al volver a abrir, la pizarra restaura el modelo guardado. El motor de
   `league.js` consume ese mismo modelo mediante `tacticalReport()`.

Así, `S.tactics.pro` es la fuente que conecta el dibujo con la carrera. La
pizarra no debería convertirse en un segundo modelo invisible ni sobrescribir
los datos del manager con valores de demostración durante el flujo integrado.
El puente y el consumidor del modelo están en `public/js/app.js` y
`public/js/league.js`.

## 2. Qué conserva cada plan

Hay tres planes seleccionables, A, B y C. Cada uno conserva su propio slot de
tablero y puede contener:

- Formación y posiciones de los once titulares en fase ofensiva y defensiva.
- Altura/línea de presión, carriles de ataque y flechas o recorridos.
- Ajustes de equipo: tempo, anchura, construcción, marcaje, bloque, intensidad
  y transición.
- Preferencias del jugador: responsabilidad, apoyo y tamaño de las áreas por
  plan. El rol elegido se guarda por ID real de jugador y es común a los tres
  planes.
- Pasos de jugada, zonas, conversación del asesor, propuestas vistas y colas
  pendientes asociadas al plan.

También hay esquemas guardados en el estado táctico. La convocatoria y la
selección del once se administran en las pantallas del manager; Tácticas edita
el plan del once que recibe.

## 3. Cómo repercute en el partido

El motor transforma el modelo rico de la pizarra en un informe táctico:
posiciones, recorridos tipados, línea de presión, carriles y roles sí tienen
canales de consumo. No todos los controles visibles se leen directamente:
tempo, intensidad, construcción, marcaje, bloque y transición se guardan en el
tablero y algunas opciones solo influyen indirectamente al modificar posiciones
o presión. El detalle por control está en el informe exhaustivo enlazado arriba;
la lectura del partido está en `tacticalReport()` de `public/js/league.js`.

La simulación visual interna del asesor es otra cosa: anima los pasos acumulados
en la pizarra —por ejemplo, pase, carrera, tiro o presión— para que el usuario
vea el dibujo. No es una segunda simulación del partido ni cada tiro animado se
convierte automáticamente en gol. Algunos tipos de pasos tienen una
representación más directa en las flechas persistidas que otros.

## 4. Cómo funciona hoy el asesor

### Identidad y nivel

El modal usa nombre, retrato, especialidad y nivel del segundo entrenador
seleccionado en la partida. El nivel se normaliza en el rango 0–5. La
especialidad de analista táctico permite usar un poco más de contexto rival
cuando existe información real; no habilita afirmaciones sobre tendencias que
no estén en los datos.

### Contexto que lee

La asesoría consulta el plan activo, sistema, fase, posiciones ofensivas y
defensivas, carriles, anchura, tempo, construcción, presión, bloque, transición,
roles, responsabilidades, atributos de los titulares, energía y pasos ya
dibujados. Puede consultar el próximo rival y su jugador de mayor valoración
si el puente proporciona esos datos.

### Temas disponibles

| Tema | Qué intenta analizar o proponer |
| --- | --- |
| Diagnóstico | Anomalías del once o del plan y ajustes concretos. |
| Ataque | Combinaciones de progresión, amplitud, apoyos y finalización. |
| Defensa | Presión por zona y alternativas de altura, intensidad y bloque. |
| Dual | Relación entre posiciones con balón y al replegar. |
| Jugadas | Secuencias con pasador, corredor, carril y finalizador. |
| Roles | Roles alternativos y responsabilidades según puesto y atributos. |

### Diagnósticos existentes

Entre las comprobaciones actuales están:

- Número y perfil de porteros en el once táctico.
- Rol que no corresponde a la demarcación o al perfil del jugador.
- Energía baja ante el esfuerzo táctico elegido.
- Reparto poco habitual de defensas, medios y delanteros.
- Defensor lento expuesto detrás de una línea alta.
- Línea defensiva adelantada respecto al centro del campo.
- Único delantero separado de sus apoyos durante una transición directa.
- Ningún carril habilitado o contradicción entre anchura y bandas buscadas.
- Ocupación o concentración de jugadores en zonas próximas.
- Diferencias entre altura de presión y bloque defensivo.

Los avisos tienen prioridad y explicación; las variantes que no responden a un
problema se presentan como propuestas. No todos los hallazgos son predicciones
del rival: son lecturas del estado que el juego conoce.

### Generación y nivel

El catálogo es local y basado en reglas. Ordena a los jugadores por atributos y
genera firmas estables para las propuestas. La tanda visible depende del nivel:
actualmente va de dos a seis propuestas. Las jugadas complejas y algunos roles
alternativos requieren más nivel.

En Jugadas, el catálogo cruza hasta cuatro pasadores, siete corredores, cuatro
finalizadores y los tres carriles. Esto permite combinaciones distintas de
jugadores y rutas, sujetas a la disponibilidad del once y a evitar algunas
combinaciones del mismo jugador. La presentación actual entrega las opciones
por tandas de tarjetas; no es una conversación limpia de comparación de
alternativas ni garantiza que cada tanda represente estilos de ataque
radicalmente distintos.

La cola pendiente tiene un tope de 24 opciones por tema y la tanda depende del
nivel. Al añadir una propuesta a la cola, su firma ya se incorpora al registro
de vistas; por tanto, puede no volver a aparecer aunque el usuario aún no la
haya aplicado. El registro se limita a los últimos 2.000 IDs por plan. No es un
catálogo infinito y ese límite debe tenerse en cuenta al prometer deduplicación
absoluta.

## 5. Conversación: comportamiento actual y cambio solicitado

### Comportamiento actual

- El segundo entrenador abre el modal desde la ficha de la pantalla principal.
- El modal tiene pestañas de tema, lectura actual, tarjetas de asesoría,
  conversación, controles de «Más propuestas» y simulación.
- Cada tema tiene su hilo. El estado guarda mensajes recientes y una apertura
  por tema; la vista enseña una parte del historial para no dejar crecer el
  panel indefinidamente.
- Las tarjetas se pueden aplicar o descartar. Aplicar una secuencia la añade a
  los pasos existentes; aplicar otros consejos cambia parámetros, fase, rol,
  carriles o responsabilidades.
- La simulación usa los pasos acumulados, no solo la última orden.
- El modal ya incluye semántica de diálogo, pestañas ARIA, navegación con
  teclado, cierre con Escape y devolución del foco al botón del entrenador.

### Campo libre que todavía existe

El modal aún tiene un campo donde se puede escribir una orden. Un parser local
busca palabras asociadas a presión, bandas, carriles, remates, contraataques,
desmarques y nombres de jugadores titulares; luego elige una plantilla de
acciones. No interpreta lenguaje libre como una IA: frases fuera de sus reglas
pueden acabar en una secuencia genérica.

**Esto no coincide con el requisito nuevo.** La interacción debe pasar a
opciones prefijadas que cambien según el tema, el plan, los jugadores y el nivel.
Las opciones deben conducir la conversación y las jugadas sin pedir texto libre.
Además, los textos visibles de Tácticas están escritos en buena parte dentro de
`tacpro.html`; no están completamente migrados a recursos de idioma.

### Propuesta de organización, sin perder funciones

La simplificación puede mantener todas las capacidades con una secuencia de
interacción más pequeña:

1. Elegir un tema.
2. Ver una lectura breve y un conjunto corto de opciones prefijadas.
3. Elegir objetivo, carril, jugador o estilo cuando corresponda; mostrar solo
   las selecciones válidas para el once y el plan activos.
4. Presentar alternativas comparables con el efecto previsto y los jugadores
   implicados.
5. Aplicar, descartar o añadir a la pizarra; conservar la opción de simular la
   secuencia acumulada.

La conversación debería mostrar únicamente el paso actual y las decisiones
relevantes. El contexto completo puede quedar en un resumen plegable para
reducir el amontonamiento sin eliminar datos ni controles.

### Requisito específico para Jugadas

El usuario quiere varias jugadas alternativas con jugadores distintos. Para
que la capacidad del catálogo sea útil, cada propuesta debería mostrar de forma
compacta:

- Nombre de la ruta y carril.
- Pasador, corredor/apoyo y finalizador reales.
- Pasos que se añadirían a la pizarra.
- Una alternativa de continuación si se cierra la primera ruta.

Las alternativas deben ser comparables antes de añadirlas. No basta con
multiplicar tarjetas casi idénticas ni con esconder las diferencias en el texto
largo de una recomendación. El nivel del entrenador puede ampliar el número de
opciones, los perfiles implicados y los apoyos de una secuencia.

## 6. Persistencia y límites funcionales

Por plan se guardan la conversación, el tema activo, los IDs vistos, las colas
pendientes y los pasos de jugada. El puente traduce roles y acciones de la
pizarra a IDs reales y `league.js` conserva el modelo táctico de la carrera.

La asesoría es heurística determinista local, no un modelo generativo. Puede
proponer variantes derivadas de los datos que tiene, pero no debe fingir
observación, conocimiento externo ni posibilidades que no haya modelado.

## 7. Transiciones

La navegación entre pantallas, modales y vistas internas comparte ahora el
mismo contrato:

- Efecto de cortinilla de izquierda a derecha para entrada y salida.
- Duración tomada de la velocidad configurada en Opciones (`--t-dur`), sin
  multiplicadores distintos para salidas o cambios de pestaña.
- `no-anim` desactiva las cortinillas y hace que los cierres sean inmediatos.

En Tácticas, el puente del manager sincroniza `--t-dur` y `no-anim` con el
iframe. El modal del asesor añade los estados `is-entering` e `is-leaving`;
durante el cierre conserva el fondo visible hasta recibir `animationend` y
retira el modal después. La simulación iniciada desde el botón del modal espera
a que termine la salida. Hay un temporizador de respaldo por si el navegador no
emite el evento de animación.

Las transiciones de navegación también se alinean en el manager, el launcher,
la configuración, la selección de equipo, las pestañas de Alineación y Tácticas
y los intercambios internos de la Base de datos. Los efectos pequeños que no
son navegación —por ejemplo, hover o el indicador de carga— mantienen su
comportamiento local.

## 8. Rutas de implementación

- UI y estado del asesor: `public/tacpro.html`
- Siembra, IDs reales y persistencia del puente: `public/js/app.js`
- Lectura de táctica y consecuencias en los partidos: `public/js/league.js`
- Cortinilla de pantallas y modales generales: `public/css/styles.css` y
  `public/js/app.js`
- Relevo de pantallas: `docs/PENDIENTE-PANTALLAS.md`

## 9. Verificación conocida

En el relevo de la última sesión quedó anotado:

- `smoke-tacpro.mjs`: PASS, sin fallos ni errores.
- `smoke-tactica-general.mjs`: PASS.
- `smoke-alineacion-ds.mjs`: 82/82 PASS.
- `npm test`: 18/18 PASS.
- `npm run build`: correcto, con avisos esperados de scripts clásicos y CSS
  legado.

Este informe documenta el estado existente y los requisitos pendientes. Las
transiciones de navegación ya se unificaron; el campo libre del asesor sigue
pendiente de sustituirse por conversación prefijada.
