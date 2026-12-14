# Informe exhaustivo de las opciones de la pantalla Tácticas

## Alcance

Este informe describe la pantalla Tácticas que se ejecuta hoy en
`public/tacpro.html`, cómo se utilizan sus controles y qué llega realmente al
partido. Distingue tres cosas que visualmente pueden parecer iguales, pero no
lo son:

1. **Dibujo y simulación de la pizarra:** sirve para diseñar y ver una secuencia.
2. **Estado guardado:** conserva el plan para volver a la pantalla o cargar la
   partida.
3. **Efecto del motor de liga:** solo algunos campos del estado táctico entran
   en el cálculo real del encuentro.

La pantalla integrada recibe la plantilla, el once, el rival y la partida del
manager a través de `PCFPRO`. Si se abre aislada, usa un equipo de demostración
y guarda los esquemas en `localStorage`; esa ruta no es el flujo normal del
manager.

## 1. Estructura de la pantalla

### Cabecera

- **Sistema:** muestra la formación y el club del plan visible.
- **Partido:** indica el rival y el encuentro actual cuando se abre desde una
  partida.
- **Media del once, energía media y media por demarcación:** son indicadores
  calculados a partir de los once titulares. No son controles tácticos.
- **Planes A, B y C:** cambian entre tres dibujos/planes. Las posiciones,
  presión, carriles, pasos y preferencias guardadas del tablero se asocian al
  plan activo. Los roles elegidos, en cambio, se guardan por jugador y son
  comunes a los tres planes.
- **Tácticas Predef. (11):** abre el catálogo de dibujos predeterminados.
- **Gestor Tácticas:** guarda, carga o borra hasta ocho esquemas personalizados.

### Columna izquierda: once titular

Muestra los once titulares recibidos del manager. Pulsar una fila selecciona al
jugador; no cambia el once ni hace una sustitución. La vista `PARÁM.` muestra
media, velocidad, resistencia, defensa, pase y regate. `CALIF.` muestra
calificación, pase, regate, remate, energía y moral. Edad, demarcación, dorsal,
bandera y nombre identifican al jugador.

La tarjeta del segundo entrenador abre el modal de asesoría. Se incluye en este
informe en el apartado 10.

### Centro: campo y simulador

El campo horizontal representa el lado propio a la izquierda y la portería
rival a la derecha. Las coordenadas son porcentajes del campo; el eje `x`
representa profundidad y `y` anchura/carril. Se puede editar la ubicación de
las fichas, crear secuencias y superponer áreas o zonas.

### Columna derecha: tres pestañas

- **Jugador:** rol, áreas de influencia, responsabilidad y apoyo del jugador
  seleccionado.
- **Equipo:** ritmo, anchura, presión, construcción, marcaje, bloque,
  transición y carriles.
- **Jugadas:** lista y edición de los pasos dibujados, plantilla rápida y
  simulación.

## 2. Fases del campo

- **Ataque:** las fichas se sitúan según sus coordenadas ofensivas.
- **Defensa:** se muestran las coordenadas defensivas. La altura de la línea de
  presión desplaza el bloque según la demarcación.
- **Dual:** deja ver el dibujo ofensivo y el defensivo a la vez. Las fichas
  numeradas fantasma y las líneas discontinuas muestran dónde repliega cada
  titular desde su posición ofensiva.

En modo Dual las fichas activas siguen siendo las ofensivas: al arrastrar una
ficha en Dual se modifica su posición de ataque. Para editar el repliegue se
selecciona la fase Defensa.

## 3. Herramientas de dibujo

### Mover ficha

1. Pulsar una chapa selecciona al jugador y abre su ficha en la pestaña
   Jugador.
2. Arrastrarla cambia su posición en la fase visible.
3. En Ataque se guardan `attackPos`; en Defensa se guardan `defensePos`.

La línea de presión también cambia el punto de partida defensivo: al subirla,
el bloque avanza en el campo; al bajarla, se retrasa. El desplazamiento se
pondera por demarcación: portero 0,12; defensa 0,55; medio 0,68 y delantero
0,78 sobre el cambio de altura.

### Desmarque

1. Elegir `+ Desmarque`.
2. Pulsar al jugador que corre.
3. Pulsar un compañero como destino o un punto libre del campo.

Si se pulsa dos veces el mismo jugador antes de elegir destino, se cancela la
selección. También se puede pulsar directamente un punto del campo: se usa el
jugador seleccionado como origen. La ruta aparece en verde. El jugador puede
desmarcarse a un espacio sin receptor.

### Pase / tiro

1. Elegir `+ Pase / Tiro`.
2. Pulsar al pasador.
3. Pulsar un receptor o un punto libre del campo.

El tramo de pase aparece en azul discontinuo. Al crear el paso se añade una
segunda línea amarilla hacia la portería; por defecto termina en el extremo
derecho del campo. Por eso el control se llama «Pase / Tiro»: en la pizarra es
un pase seguido de un remate ensayado, no un tiro independiente elegido por el
usuario desde el toolbar.

### Codos, destino y remate

Las rutas son polilíneas de tres puntos: origen, codo y destino. No son una
flecha física que el balón vaya a obedecer en el motor de partido. Los
marcadores de color permiten retocarlas:

- **Codo azul:** arrastrarlo cambia la forma/ángulo del recorrido.
- **Destino verde:** arrastrarlo cambia el punto de llegada de la carrera o
  del pase.
- **Punto amarillo:** arrastrarlo apunta el remate a otra zona de portería.

La guía provisional que aparece al mover el ratón mientras se espera el segundo
clic ayuda a elegir destino; no crea un paso hasta hacer clic.

### Repliegue

1. Elegir `+ Repliegue`.
2. Pulsar al jugador que debe retraerse.
3. Pulsar la zona defensiva que debe cubrir (o un compañero: el destino es su
   posición defensiva).

La ruta aparece en cian discontinuo, dibujada desde la posición de defensa
del jugador. Al persistir se convierte en `arrow_back` y el motor la mide en
el canal defensivo del slot.

### Marcaje individual

1. Elegir `+ Marcaje`: aparecen once rivales fantasma (chapas azules con
   dorsal y nombre del rival real del próximo partido).
2. Pulsar al jugador que marca.
3. Pulsar la chapa rival objetivo.

El paso se dibuja como línea roja discontinua del jugador al rival, y ese
rival queda marcado visualmente. Al persistir se convierte en `arrow_mark`
con `targetOpponentId`; el motor aplica el modo de marcaje individual (2)
al slot. En la simulación, el marcador sigue a su rival.

### Zona de presión

Elegir `+ Zona Presión` y pulsar un punto del campo crea un rectángulo de
presión de tamaño fijo. Su botón `✕` lo elimina. La zona se conserva en el
tablero y puede mostrarse al cambiar de pestaña; no es un área arrastrable.

### Deshacer y limpiar

- **Deshacer** restaura una acción reciente de la pizarra; la pila guarda hasta
  25 estados. Incluye fichas, pasos y zonas, además de algunos ajustes.
- **Limpiar** borra los pasos de jugada y las zonas de presión. No restablece
  posiciones, roles ni todos los ajustes del equipo.
- En Jugadas, **Deshacer Paso** quita el último paso.
- **Vaciar Pasos** elimina la secuencia, sin borrar zonas de presión.
- Cada paso de la lista tiene su propia `✕` para eliminarlo.

El botón Deshacer no es un historial universal de todos los controles: no todos
los parámetros del equipo se incluyen en la instantánea de undo.

## 4. Superposiciones y lectura del campo

- **Áreas:** muestra rectángulos de influencia. En Ataque se dibuja el área
  ofensiva; en Defensa, la defensiva; en Dual se pueden comparar ambas. Las
  cuatro esquinas de la zona del jugador seleccionado se arrastran para
  cambiar anchura y altura.
- **Calor Ataque:** dibuja halos naranjas centrados en las posiciones
  ofensivas. El radio se deriva del tamaño del área ofensiva.
- **Calor Defensa:** dibuja halos azules a partir de las posiciones y áreas
  defensivas.
- **Carriles activos:** al abrir Equipo se resaltan las bandas seleccionadas
  como franjas del campo.
- **Línea de presión:** línea vertical visible y ajustable con el control
  inferior.
- **Pasos:** las rutas se ven al trabajar en Jugadas o al elegir Desmarque o
  Pase/Tiro.
- **Rivales en simulación:** al simular aparecen once chapas numéricas en un
  dibujo de referencia. En el manager sus etiquetas accesibles pueden
  identificar a los jugadores reales del próximo rival, pero la disposición
  visual es fija.

## 5. Pestaña Jugador

### Rol táctico del motor

El selector ofrece catorce perfiles, cada uno con descripción breve en la
ficha. El motor los usa de dos formas: el `staminaDrain` (tabla siguiente,
dividido entre 0,90) modula el desgaste táctico individual, y desde la
Fase 3 cada rol declara una **vocación ofensiva/defensiva** (`ROLE_FX`).
La regla del motor: solo cobra la **desviación** respecto al rol que el
jugador jugaría por naturaleza (`inferRole` por demarcación, slot y
atributos) — elegir el rol que ya le sale no regala efecto, y forzar uno
contrario empuja los canales en la dirección elegida pero erosiona la
cohesión. El efecto está acotado (~±1 pp por jugador desviado).

| Rol | Factor |
|---|---:|
| Portero clásico | 0,18 |
| Portero líbero | 0,30 |
| Defensa marcador | 0,62 |
| Defensa con salida | 0,68 |
| Carrilero | 1,25 |
| Pivote defensivo | 0,85 |
| Todoterreno | 1,32 |
| Organizador | 0,78 |
| Extremo abierto | 1,05 |
| Extremo interior | 1,00 |
| Enganche | 0,85 |
| Hombre objetivo | 0,72 |
| Cazagoles | 0,88 |
| Falso nueve | 0,94 |

Si no se asigna manualmente, el rol se infiere de la demarcación, posición del
slot y atributos. El cambio de rol se guarda por ID real del jugador y se
aplica de forma común a los planes A/B/C.

### Áreas ofensiva y defensiva

Cada área tiene dos deslizadores:

- **Ancho:** 10–46 % del campo.
- **Alto:** 12–54 %.

Las esquinas permiten ajustarlas directamente en la pizarra. Los accesos
rápidos asignan:

- **Compacta:** ataque 14×16 %, defensa 14×16 %.
- **Amplia:** ataque 36×38 %, defensa 34×36 %.
- **Restablecer:** ambas a 22×24 %.

Estas dimensiones se utilizan en las zonas, los halos y el dibujo de
influencia. No son una probabilidad de pase ni un área de acción que el motor de
partido consulte directamente.

### Comportamiento individual

- **Quedarse Atrás:** resta 5 puntos de profundidad a la posición ofensiva.
  **Efecto motor (Fase 3):** refuerza el canal defensivo del jugador con
  coste ofensivo.
- **Equilibrado:** neutro de fábrica; sin efecto ni desplazamiento.
- **Subir al Ataque:** suma 5 puntos de profundidad ofensiva. **Efecto
  motor:** empuja el canal ofensivo con coste defensivo y desgaste extra.
- **Libertad Total:** **efecto motor:** aporta ataque pero suma caos —
  erosiona cohesión y ejecución del plan.

La posición ofensiva resultante se guarda y entra además en el análisis
geométrico del partido.

### Cobertura y apoyo de zona

- **Relevo Natural:** neutro de fábrica; sin efecto.
- **Apoyo al Creador:** **efecto motor (Fase 3):** aporta ataque solo si el
  once tiene un creador efectivo (Organizador, Enganche o Falso nueve).
- **Desmarque Espalda:** desplaza la coordenada ofensiva cuatro puntos
  hacia delante. **Efecto motor:** ataque modulado por la velocidad media
  de los delanteros, con coste defensivo.
- **Cierre de Banda:** amplía cuatro puntos el ancho defensivo. **Efecto
  motor:** refuerzo defensivo con coste ofensivo.

## 6. Pestaña Equipo

| Control | Valores | Comportamiento en la pantalla | Efecto real conocido |
|---|---|---|---|
| Ritmo de Pase | Lento, Moderado, Alto, Vertiginoso | Cambia la velocidad de reproducción de la pizarra. | **Sí (Fase 2):** el motor lee `teamTempo` por plan; cada paso sobre el neutro (3) añade ±0,8 pp de ataque y ±0,5 pp de concesión, con desgaste extra si sube. |
| Anchura del Equipo | Cerrada por Dentro, Equilibrada, Abierta en Bandas | Desplaza jugadores exteriores ±4 puntos en Ataque y ±3 en Defensa por nivel. | Indirecto: las posiciones resultantes sí se guardan y el motor calcula la geometría con ellas. |
| Intensidad Presión | Baja, Media, Tras Pérdida | Ajusta el acercamiento de los rivales durante la animación de presión. | **Sí (Fase 2):** escala los canales de presión y su desgaste ×0,6/×0,8/×1 según el nivel respecto al neutro 3. |
| Salida de Balón | Asociativa, Mixta, Directa | Informa las propuestas contextuales del asesor. | **Sí (Fase 2):** cada paso sobre Asociativa añade ataque modulado por la velocidad media de los delanteros y un coste fijo de concesión. |
| Tipo de Marcaje | Marcaje Zonal, Zonal Mixto, Al Hombre, Fuera de Juego | Cambia la presentación del rival en la simulación. Fuera de Juego sube la línea al menos a 64 %. | **Sí (Fase 2):** Al Hombre potencia el canal de marcaje ×1,15 con coste de concesión; la trampa solo rinde con línea alta y sin ella penaliza. |
| Trabajo de Bandas y Bloque | Bloque Bajo, Medio Compacto, Presión Alta, 2v1 en Bandas | Bajo establece la línea en 32 %, medio en 50 %, alto en 68 %. 2v1 abre la anchura al máximo. | **Sí (Fase 2):** la línea sigue siendo el efecto principal; Bloque Bajo añade residual defensivo/ofensivo, Presión Alta suma desgaste y 2v1 en Bandas potencia el canal de bandas ×1,15. |
| Transición tras Robo | Contra Directa, Pausa y Control, Balón al Espacio, Cobertura Escal. | Contra Directa fija el tempo en 4; Pausa y Control lo fija en 2. También orienta al asesor. | **Sí (Fase 2):** cada etiqueta tiene un delta acotado de ataque/concesión; Contra Directa es el neutro de fábrica. |
| Enfoque de Ataque | Izquierda, Centro, Derecha, combinaciones | Cada botón activa/desactiva un carril y muestra la franja correspondiente. | Sí: los tres carriles se proyectan a un foco táctico que influye en el canal de anchura/ataque. |

La altura de la línea se controla además con `Línea de Presión Proporcional`,
20–80 % en pantalla. En el modelo persistido se limita a 24–72 %. Al sincronizar
el manager, esa línea se convierte también al parámetro clásico de presión
0–4. El motor recibe la línea continua, no el texto «bloque alto» o «presión
tras pérdida».

Si se desactivan los tres carriles, el texto dice «Sin preferencia». En el
motor, la combinación se proyecta como foco mixto; no representa «no atacar».

Al rehidratar una partida hay tres diferencias de etiquetas respecto a las
que aparecen mientras se arrastra el control:

- Tempo: `Muy bajo/Bajo/Alto/Muy alto` frente a
  `Lento/Moderado/Alto/Vertiginoso`.
- Anchura: `Estrecha/Equilibrada/Ancha` frente a
  `Cerrada por Dentro/Equilibrada/Abierta en Bandas`.
- Intensidad: `Baja/Tras Pérdida/Muy alta` frente a `Baja/Media/Tras Pérdida`.

Es una discrepancia de texto para el mismo valor numérico, no un cambio
automático de táctica.

## 7. Pestaña Jugadas y simulación

### Lista de pasos

La lista mantiene el orden en que se agregan los movimientos y nombra jugador,
destino y tipo. Puede incluir pasos de pase, desmarque, tiro y presión
coordinada, incluidos los creados por el asesor. Es posible borrar el último,
eliminar un paso concreto o vaciar la secuencia completa.

### Plantilla Rápida

Crea dos pasos de muestra, basados en el once actual:

1. Un delantero corre a una zona adelantada.
2. Un medio le pasa el balón y la trayectoria incluye un remate.

Es un atajo editable, no una recomendación que calcule rival, huecos ni
atributos antes de dibujar. El asesor táctico es el que genera propuestas
contextuales.

### Simular

El botón `▶` y **Simular** reproducen los pasos acumulados. Si no hay ninguno,
se utiliza una secuencia base de circulación, pase al espacio y tiro, escogida
con jugadores del once. El balón recorre las rutas; las fichas avanzan; las
marcas de presión pueden acercar al rival. El selector de velocidad alterna
entre 1× y 2× y el botón cuadrado detiene la animación.

Es una representación visual determinista, no un partido: no hay resolución
de acierto, robo, fuera de juego, gol ni consecuencias estadísticas. El
resultado de la animación no se escribe como resultado del encuentro.

## 8. Tácticas predefinidas

El modal muestra un mini-campo y, para cada sistema, su descripción, puntos
fuertes, riesgos, perfiles ideales y momento de uso.

| Sistema | Idea que representa | Riesgo que indica el catálogo |
|---|---|---|
| 4-4-2 Clásico | Dos líneas de cuatro y dos puntas; equilibrio y cobertura. | Inferioridad ante tres medios interiores. |
| 4-3-3 Ofensivo | Extremos abiertos, ariete e interiores llegadores. | Espacio a la espalda de los laterales. |
| 4-2-3-1 Equilibrado | Doble pivote y tres jugadores creativos detrás del punta. | Punta aislado sin apoyo rápido. |
| 3-5-2 Carrileros | Tres centrales, carrileros y superioridad interior. | Alto desgaste de carrileros. |
| 4-1-4-1 Contención | Pivote ancla y medios que cierran pasillos. | Menos rematadores de inicio. |
| 4-4-2 Rombo | Asociación interior y dos puntas. | Exige recorrido a los laterales. |
| 5-3-2 Cerrojo | Cinco atrás y salida directa a la contra. | Posesión y presión más bajas. |
| 3-4-3 Total | Tres defensas, cuatro medios y tres atacantes. | Vulnerable a balones largos a la espalda. |
| 4-2-4 Ultraofensivo | Cuatro atacantes y doble pivote. | Inferioridad en el centro del campo. |
| 3-2-4-1 Posicional | Base 3+2 y cuatro mediaspuntas detrás de un punta. | Exige precisión de pase bajo presión. |
| 3-6-1 Control Total | Seis centrocampistas y un delantero de referencia. | Menos apoyos directos en el área rival. |

**Aplicar Sistema a la Pizarra** actualiza la formación del plan activo y
recoloca las posiciones en ataque y defensa. El manager intenta asociar el
sistema seleccionado con una de sus formaciones. No equivale a cambiar
jugadores uno por uno ni a aplicar automáticamente todos los ajustes de
Equipo.

## 9. Gestor de esquemas

- Admite hasta ocho esquemas guardados; se les puede dar un nombre.
- El esquema conserva formación, posiciones, altura de presión, carriles,
  flechas, parámetros de ese tablero, pasos, zonas y preferencias.
- **Cargar Táctica** restaura el esquema seleccionado sobre el plan activo.
- **Borrar Seleccionada** elimina únicamente el esquema elegido.
- En el manager, los esquemas se guardan dentro de `S.tactics.pro`; al abrir la
  página fuera del manager se usa `localStorage`.
- Los cambios ordinarios de la pizarra se conservan por plan y se vuelcan al
  modelo del manager, además de guardarse con la partida.

## 10. Segundo entrenador

La tarjeta del segundo entrenador abre un diálogo con retrato, nivel,
especialidad, lectura del equipo y propuestas. Los seis temas visibles son:
Diagnóstico, Ataque, Defensa, Dual, Jugadas y Roles. Puede proponer aplicar o
descartar recomendaciones, pedir más propuestas y simular una secuencia.

La cantidad y complejidad de recomendaciones crece con el nivel. El asesor
usa el plan, jugadores, atributos y ajustes disponibles; es lógica local, no
un servicio de IA externo. **La versión actual aún muestra un campo de texto
libre**, aunque el requisito solicitado es que toda la conversación sea
prefijada. El informe complementario de Tácticas y del asesor detalla esa
parte.

Las acciones que la pizarra representa no se convierten por ello en sucesos
del motor de liga. Por ejemplo, la presión recomendada puede modificar altura
e intensidad visibles y dejar un paso ilustrativo; el efecto de partido
proviene de la línea de presión soportada por el modelo, no de reproducir un
robo de balón dibujado.

## 11. Qué afecta realmente al partido

El manager envía el estado a `S.tactics.pro`; `league.js` lee el plan activo
para construir `tacticalReport()`. Los principales canales que sí tienen
consumidor son:

| Dato del plan | Lectura en el motor | Resultado posible |
|---|---|---|
| Formación y posiciones de ataque/defensa | Se comparan con la estructura de referencia y se derivan anchura, altura/posición del bloque y compactación. | Ajustes limitados en el multiplicador ofensivo y en los goles esperados del rival. |
| Línea de presión | Se traduce a presión continua y al parámetro de presión del manager. También desplaza el bloque defensivo. | Presión, concesión de ocasiones y desgaste; valores mayores pueden aumentar el coste físico. |
| Carriles activos | Se proyectan a foco interior/mixto/bandas. | El foco puede potenciar o contradecir la anchura dibujada. |
| Flechas tipadas persistidas | Se convierten en vectores de recorrido por slot. | Aportan canales de ataque/defensa, pero también caos, pérdida de cohesión y desgaste si el recorrido es excesivo. |
| Rol por jugador | El rol elegido o inferido aporta su factor de desgaste. | Modula el componente táctico de la pérdida de forma posterior al partido. |
| Posición ofensiva del jugador | Se compara con la zona natural y el slot ocupado. | Una desviación extrema puede reducir la media efectiva del jugador. La retirada defensiva no recibe esa penalización. |

El informe produce multiplicadores acotados de ataque y concesión y un valor
de desgaste; la propia simulación de liga sigue siendo aleatoria. Una táctica
mejora o empeora probabilidades, no garantiza un marcador.

## 12. Qué se guarda o se representa, pero no tiene efecto directo

Los campos siguientes pueden ser importantes para la lectura del usuario o
para ver la jugada, pero la versión actual de `tacticalReport()` no los
consume como reglas independientes:

- Tamaño de las áreas de influencia, calor, zonas de presión dibujadas y
  movimiento de rivales durante la reproducción.
- Receptor exacto del pase y línea final del tiro: desde la Fase 1 viajan
  en el modelo (`toPlayerId`, `shotX/shotY`) y sobreviven la ida y vuelta,
  pero el motor los conserva como datos de la jugada — no son todavía
  sucesos de partido (un pase al receptor no crea por sí solo una ocasión).
- Nombres de comportamiento y apoyo, salvo las pequeñas transformaciones de
  posición/anchura indicadas en la pestaña Jugador.

Esto separa el ensayo visual de las instrucciones que el motor de liga sabe
resolver.

## 13. Cómo se traducen las flechas (tras las Fases 1-2)

Hay una diferencia importante entre el dibujo y el modelo de partido, aunque
las Fases 1-2 (motor primero, spec SEGUNDO-ENTRENADOR §03) han cerrado la
mayor parte de la brecha:

1. **En la pizarra**, las herramientas crean `run` (desmarque), `pass`
   (pase con tramo de remate), `back` (repliegue) y `mark` (marcaje
   individual sobre un rival fantasma). El recorrido puede ir a un
   compañero o a una coordenada.
2. **Al simular**, se anima la lista completa de pasos: el marcador sigue
   al rival y el repliegue retrae la chapa.
3. **Al persistir para la liga**, `run`→`arrow_run`, `pass`→`arrow_cut`,
   `back`→`arrow_back` y `mark`→`arrow_mark` con `targetOpponentId`. Las
   flechas conservan ahora el receptor (`toPlayerId`) y el remate
   (`shotX/shotY`), y **ya no hay límite de una por chapa**: un jugador
   puede acumular varias instrucciones.
4. El motor reconoce los cuatro tipos: los repliegues se miden desde la
   posición defensiva del slot, el marcaje fija el modo individual (2)
   sobre ese slot y las flechas repetidas de una misma fase se **suman en
   un único vector** cuya contribución sigue capada a ±24 por eje — apilar
   flechas compra caos y desgaste, no efecto gratis.
5. Al cargar, cada flecha recupera su tipo, receptor y remate; la ida y
   vuelta es completa y está cubierta por el smoke (`smoke-tacpro.mjs`,
   sección «Fases 1-2»).
6. El dibujo presenta los recorridos con color, trazo y puntos de edición;
   no todas las rutas llevan una punta de flecha SVG. La dirección se
   entiende por origen y destino.

En consecuencia, «dibujar una jugada» persiste todo el detalle táctico en
el modelo. El límite honesto que queda: un pase al receptor no crea por sí
solo una ocasión o un gol — el motor consume vectores, no coreografía.

## 14. Mapa del código

- `public/tacpro.html`: estructura, controles, edición del campo, simulador,
  planes locales, catálogos y modal del asesor (controles:
  `1978-2455`; herramientas y handlers: `2917-3817`; estado/serialización:
  `5260-5520`).
- `public/js/app.js`: siembra del manager, correspondencia entre IDs locales y
  reales, recepción de cambios y persistencia en `S.tactics.pro`
  (`526-1035`).
- `public/js/league.js`: interpretación de posiciones, presión, carriles,
  vectores y roles; cálculo de `tacticalReport()`, desgaste y afinidad
  (`2550-3020`).
- `docs/INFORME-TACTICAS-Y-ASESOR.md`: funcionamiento de la conversación y
  contexto del segundo entrenador.
- `docs/TACTICA-TRASPLANTE-3C.md`: diseño y detalles del modelo que enlaza la
  pizarra con la liga.

Este documento es una auditoría de comportamiento del código existente. No
añade herramientas de flecha ni cambia la lógica de partido.
