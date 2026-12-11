# Composición panorámica integrada — diseño

Línea de trabajo: candidato 2 del plan general del usuario. Prueba de
concepto en el LAUNCHER; si convence se extiende a teamsel y al escritorio
del manager en tandas posteriores.

## Brief del usuario (literal)

«Contenido fluido que usa el ancho real de la ventana sin deformar, nada de
estadio de relleno como parche.»

## Historia: dos rechazos y su lección exacta

1. **Manager panorámico (2026-12-06)** — revertido: deformaba la
   composición.
2. **Launcher panorámico fluido 8c632ea (2026-12-09)** — el marco crecía
   bien (`--lp-w = max(1440, 900·aspect)`), pero la zona central ensanchaba
   con `clamp(1160px, 100%-300px, 1560px)` y las tarjetas, al ser
   `repeat(3, 1fr)` del ancho del grid, se estiraban con «fotos más
   cinemáticas». Veredicto del usuario: «estirado, no respeta los anchos,
   antes no pasaba». Revertido en d774885. Daño colateral: la base de datos
   también salía estirada (contaminación fuera del launcher).

La lección NO es «la panorámica no se quiere» — el usuario la vuelve a pedir
en el brief. La lección es **qué cuenta como deformar**:

- ESTIRAR (prohibido): el mismo elemento con más ancho y el mismo contenido.
  Las tarjetas larguísimas de 8c632ea son el ejemplo canónico.
- COMPONER (lo pedido): los elementos conservan su medida de diseño al
  píxel; lo que fluye es la posición de las zonas, el aire estructural y,
  cuando existe, contenido adicional real.

## La verdad matemática (medida, no opinada)

El marco base es 1440×900 (16:10) y la escala uniforme la manda el alto en
cualquier ventana panorámica. Si el launcher cubre el viewport entero, el
ancho de diseño disponible es `DW = vw/scale`:

| ventana      | scale | DW (diseño) | sobrante sobre 1440 |
|--------------|-------|-------------|---------------------|
| 1440×900     | 1.000 | 1440        | 0 (igual que hoy)   |
| 1920×1080    | 1.200 | 1600        | 160                 |
| 2560×1440    | 1.600 | 1600        | 160                 |
| 1366×768     | 0.853 | 1600        | 160                 |
| 3440×1440    | 1.600 | 2150        | 710                 |

Consecuencias honestas:

- A 16:9 el sobrante son **160 px de diseño**. No cabe ni una columna de
  tarjetas más (cada una mide ~373) ni un panel lateral digno junto a los
  raíles (130 px por lado). Cualquier «cuarta columna» o «panel» a 16:9
  exigiría achatar tarjetas o raíles: eso es deformar con otro nombre.
- El launcher tiene contenido finito y cerrado: 9 tarjetas de módulo, 5+2
  utilidades, un panel de selección, un teletipo. No hay contenido oculto
  esperando ancho. Por tanto, en el launcher el ancho real se usa
  **compositivamente** (posición y aire estructural), no con contenido
  nuevo — salvo una excepción pequeña y real: el teletipo.
- La panoja de «rellenar con contenido» sí existirá en las pantallas de
  datos (teamsel, clasificación, base de datos, escritorio), donde las
  tablas y los paneles tienen columnas e información que hoy se corta. Eso
  es la fase 2 si esta prueba de concepto convence.

## Diseño de la prueba de concepto (launcher)

1. **El launcher cubre el viewport exacto** en cualquier ventana más ancha
   que 16:10. `--lp-w = max(1440px, vw/scale)` la calcula fitStage en el
   arranque y en cada resize (misma fórmula del intento anterior — esa
   parte era correcta). Se acabaron las bandas de estadio de relleno: el
   fondo ambiental (foto interior + focos + suelo) es parte del launcher y
   llega a los bordes reales de la ventana.
2. **Nada se estira — invariante medible**: las tarjetas conservan su
   medida de diseño exacta (~373×172), la zona central `.lp__main` se
   queda en los 1160 px de siempre, los raíles en 108 px, el panel de
   selección igual. El harness mide estas medidas a cada resolución y
   cualquier desviación >1 px es fallo.
3. **El sobrante se traduce en posición**: los raíles quedan anclados a
   los bordes reales (son absolutos dentro de `.lp` — al crecer el marco
   se separan solos), la esquina idioma/opciones en la esquina real, la
   cabecera centrada en la ventana real y el pie al ancho real. Entre
   raíles y centro queda aire compositivo: la composición respira, no se
   dispara.
4. **Contenido real que hoy se corta**: el teletipo del pie trunca los
   titulares al 60 % del ancho. En panorámico el teletipo usa el ancho
   real disponible y los titulares largos del diario se leen enteros.
   (Pieza pequeña pero contenido de verdad, no relleno.)
5. **Contaminación cero**: `--lp-w` solo la consume `.lp`. El manager, el
   setup, el teamsel y la base de datos no se tocan; el modo móvil fluido
   (≤760 px / 3:4) tampoco — sus reglas siguen ganando por cascada.
6. **Por debajo de 16:10 nada cambia**: si la ventana es más estrecha o
   igual que el marco base, `DW = 1440` y la composición es bit a bit la
   actual (incluidas las bandas horizontales cuando el ancho manda — no
   son el parche que el brief señala: el parche eran las bandas LATERALES
   en pantallas panorámicas).

## Qué NO es esta tanda

- No es la recomposición del teamsel ni del escritorio (fase 2 y 3 si la
  PdC convence; ahí el ancho alimentará contenido real: columnas de tabla,
  paneles laterales, mapa más grande).
- No es quitar el estadio ambiental del launcher: la foto interior de
  `.lp__photo` es diseño del propio menú (existía también en el marco fijo
  validado), no el parche exterior.
- No es escalar menos ni tamaños fijos en píxeles reales: la escala visual
  del usuario no cambia; solo cambia el ancho del lienzo de composición.

## Verificación

- Harness nuevo `tools/visual/smoke-panoramica.mjs` (el nombre quedó libre
  al borrar el obsoleto): cobertura exacta del viewport a 1920×1080,
  2560×1440, 1366×768 y ultrawide; invariante anti-deformación (tarjetas,
  centro, raíles y panel con la misma medida de diseño a todas las
  resoluciones, ±1 px); composición bit a bit a 1440×900; móvil intacto;
  teclado vivo; teletipo usando más ancho en panorámico; 0 errores JS.
- Regresión del manager con verify-marco.mjs (stage intacto 1728+bandas a
  1920: el manager SIGUE con marco fijo, que es lo validado).
- npm test y npm run build.
