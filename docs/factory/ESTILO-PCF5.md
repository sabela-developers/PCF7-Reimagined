# ESTILO-PCF5 — guía de calco visual de PC Fútbol 5 (1996)

Documento normativo de la línea **PRIORIDAD-VISUAL** (2026-12-29). Manda
sobre `ESTILO.md` en todo lo que toca a las pantallas a rehacer: ya no se
«adapta el dialecto», se **calca PC Fútbol 5 casi idéntico** en estructura,
proporciones, jerarquía y acabado, adaptando solo lo imprescindible para
que funcione en nuestro stage (1440×900, 16:10, frente al 640×480 4:3 del
original).

**INTOCABLES** (no se altera nada: ni código, ni layout, ni estilos, ni
capturas — el chrome `.scr--p5` NO se aplica a ninguna):

- Menú principal de mánager (el desk)
- Alineación (toda la familia alipro: alineacion, dorsales, tiradores,
  entrenamiento, lesionados, seguros, estadisticas, calificacion)
- Tácticas (tacpro + tiradorespro)
- Empleados (empleados + ficha de empleado + contratar)

## 0. Referencias

Corpus real de capturas PCF5 (640×480):

- `~/pcf5-work/real640/*.png` — menumgr, clasif(comienzo), cal,
  competiciones, gol, ingresos, jovenes, junta, obras, ofertas,
  personal1/2, plantilla, pretemp, sectec, selofertas, supercopa, venta,
  verrival.
- `~/pcf5-work/clasif_shot.png` — CLASIFICACIÓN semanal real.
- `~/pcf5-work/res_nav0.png` — RESULTADOS real.
- `~/pcf5-work/rk_notextra.png` — «News extra» (noticias).
- `C:\Proyectos personales\PCFutbol-preserve\analysis\` — plant_real640,
  caja_real, fichar_real, empleados_real, personal*, pretemp*, alin.

## 1. Paleta literal PCF5 (muestreada de las capturas)

El calco usa **hex literal** — la paleta PCF5 era fija, no recoloreable.
Los canales `--th*/--tb*` NO se usan dentro de `.scr--p5` (el tema del
usuario sigue aplicando al resto: desk, alineación, tácticas…).

| Rol | Hex | Muestra |
|---|---|---|
| Fondo estadio (acero azulado) | `#8EA5C4` base, `#A0B4C8`, `#78media` | foto velada azul-gris |
| Acero claro (placa, marcos) | `#B4C8DC` | (180,200,220) |
| Acero oscuro (placa fondo) | `#506478` / `#3C5064` | (80,100,120) |
| Barra de título | `#7593BB` → `#5C7EAE` | gradiente metal |
| Texto título | `#F0F0F0` plata | bisel claro |
| **Navy puro** | `#0000BE` / `#000080` / `#0000DC` | secciones, botones, celdas |
| Navy tinta (texto sobre claro) | `#1A2A5A` | rótulos en paneles blancos |
| Panel claro | `#FFFFFF` / `#F0F0F0` | filas alternas |
| **Oro** | `#FFDF00` / `#FFDF55` / `#D4BF00` / `#D49F00` | texto de botón, marcadores |
| Oliva comp | `#555F00` fondo, `#7F9F55` texto | caja competición |
| Verde menú | `#64820A` → `#C8E63C` | gradiente lima |
| Rojo mercado/granate | `#800000` | botones MERCADO |
| Naranja finanzas | `#B56909` → `#C97802` | botones FINANZAS |
| Azul entrenador | `#0000BE` → `#0000DC` | botones ENTRENADOR |
| Verde estadio | `#005F00` | panel recinto (obras) |
| Rojo vivo | `#D20000` | HOY, domingos, racha negativa |
| Metro confianza | `#D23F00`/`#D20000`/`#AA3F00` | gradiente rojo-naranja |
| Verde fila resultado | `#D9E7F5` tintes | PJ/PS/PE/PP/CF/GD celdas |
| Checkbox | `#D8A0B0` rosa | marcas PCF5 |
| Campo editable | `#D6E4F0` celeste | inputs con flechas ◀▶ |

Fecha-ticket: fondo `#FFF`, texto navy `#2A5FAA`, número de día rojo
`#FF0000`, borde dentado (perforación de ticket).

## 2. Cromo común de pantalla (`.scr--p5`)

Toda pantalla manager PCF5 compone:

```
┌────────────────────────────────────────────────────────────────┐
│ [PLACA mgr/club/crest] [═══ TÍTULO METAL ═══] [ticket] [comp]    │ ~14%
├────────────────────────────────────────────────────────────────┤
│                                                                │
│                     CUERPO (paneles blancos)                   │
│                                                                │
│                                            [▶ ACCIÓN] [◀ VOLVER]│
└────────────────────────────────────────────────────────────────┘
```

- **Fondo**: foto de estadio velada en acero azulado (la misma base en
  todas las pantallas; la foto real del club si existe, genérica si no).
- **Placa** (arriba-izquierda): caja metálica acero → nombre del mánager
  (caps, navy) sobre nombre del club; escudo del club a la derecha en
  marco metálico hundido.
- **Barra de título**: banda metal `#7593BB→#5C7EAE` con textura, título
  centrado en mayúsculas plata con relieve (`text-shadow` bisel), borde
  biselado. En PCF5 el título describe la pantalla: RESULTADOS,
  CLASIFICACIÓN, EL CALENDARIO, GESTIÓN DE LA PLANTILLA, JUGADORES A LA
  VENTA, PERSONAL DEL CLUB, INGRESOS Y GASTOS, JUNTA DIRECTIVA,
  ESTADIO, VER RIVAL, GOLEADORES, OFERTAS, JÓVENES PROMESAS,
  SECRETARIO TÉCNICO, PRETEMPORADA.
- **Ticket de fecha**: cartulina blanca con borde dentado; mes (navy),
  número grande (rojo si domingo, navy si no), día de semana + año.
- **Caja de competición**: panel oliva `#555F00`; competición y fase en
  texto verde `#7F9F55`/blanco («Superc. Esp. / Ida»).
- **VOLVER**: botón **negro** abajo-derecha, texto oro `#FFDF00`,
  icono flecha amarilla a la izquierda. Es el `.scr__back` restilizado —
  el contrato `data-action="close-screen"` no cambia.
- **Botones de acción** (SECRETARIO, OFERTAS, CONTRATAR, REMODELAR,
  PARÁMETROS, BUSCAR, SEGUIR…): mismo molde negro+oro, con icono 3D
  propio o triángulo, en la columna derecha o la fila inferior.
- **Botones de navegación de sección** (RESULTADOS/CLASIFICACIÓN en
  calendario; 1ª/2ª/2ªB divisiones): botones navy `#0000BE` con texto
  blanco/oro; el activo con texto rojo/dorado encendido.

## 3. Componentes PCF5

- **Panel blanco** `.p5panel`: gradiente `#FFF→#F0F0F0`, borde biselado
  gris-acero 2px, esquinas casi rectas (radius 2-4px). Cabeceras de
  panel: banda navy `#000080` con texto blanco/dorado en caps.
- **Tabla** `.p5tbl`: filas alternas `#FFF`/`#F0F0F0`, tinta navy,
  cabeceras de columna navy en caps sobre blanco con regla de corte;
  separadores finos `#C8C8C8`. Filas de sección (PORTEROS, DEFENSAS,
  MEDIOS, DELANTEROS): etiqueta navy `#0000BE` en caps dentro de la
  tabla. **Fila del usuario**: fondo navy con texto oro `#FFDF00`.
- **Estrellas**: ★ oro `#FFDF00` con media estrella recortada (media
  = fracción de estrella, PCF5 marca medias con la punta).
- **Marcadores de fila**: triángulo amarillo `#FFDF00` ▲/▼ a la derecha
  de la fila seleccionable/activa.
- **Selector de jornada/semana**: `◀ [n] ▶` — número oro/rojo grande en
  caja navy, flechas en recuadros.
- **Metros de nivel/confianza**: barra horizontal en marco negro con
  relleno degradado (rojo-naranja confianza, azul/violeta habilidad,
  verde césped) y cifra.
- **Rail derecho** `.p5rail`: columna de botones de acceso/navegación
  (ancho ~18-22% del cuerpo) — competiciones con icono de trofeo,
  acciones de la pantalla, nav de sección.
- **Fila inferior** `.p5row--bottom`: división/competición + VOLVER.
- **Checkboxes**: cuadrado rosa `#D8A0B0` con borde; marca al activo.
- **Campos con flechas**: caja celeste `#D6E4F0` con ◀▶ en recuadros
  (edad, precio, dorsal…).
- **Status bar**: tira larga blanca con borde en el pie del cuerpo para
  mensajes de la pantalla (vacía si no hay nada que decir — es cromo,
  no placeholder).
- **Figuras**: retratos de empleado/figuritas junto a los paneles que
  les pertenecen (nuestro `staffface.js` cumple el papel de los
  muñecos pre-renderizados de PCF5).

## 4. Tipografía

PCF5 usa una sans condensada propia (estilo Microgramma/Compacta). La
más cercana ya cargada es **Rajdhani** (`--font-sport`) — se mantiene:
mayúsculas, peso 600-700, tracking corto `.02-.06em`. Titulares plata
con bisel; tinta navy `#1A2A5A` en paneles claros; oro en botones;
números de tabla en la misma fuente (PCF5 no diferencia mono).

Sin inglés en el juego: i18n ×8 (es,it,fr,de,pl,ru,ja,zh) para todo
texto nuevo, igual que siempre.

## 5. Reglas del calco

1. **Fidelidad de composición**: misma zona de placa/título/ticket,
   mismo rail derecho cuando existe, mismo pie con VOLVER. No medir
   diffs píxel a píxel; sí comparar lado a lado la captura contra la
   referencia real antes de cerrar.
2. **Sin placeholders**: si un elemento PCF5 no tiene dato real en el
   motor, se omite (no se pinta hueco ni botón apagado inventado). La
   estructura se adapta: PCF5 mostraba 4 divisiones de botones — si el
   mundo solo tiene 1ª, se muestra 1ª.
3. **Funcionalidad intacta**: `data-action`/`data-open`/ids de contrato
   se conservan o los harnesses se migran en la misma tarea. Todo dato
   es el real de la partida.
4. **Escalado limpio**: el stage sigue fijo 1440×900. Las proporciones
   PCF5 (cabecera ~14%, rail derecho ~20%, tabla protagonista) se
   trasladan al ancho 16:10 — nada de estirar el 4:3.
5. **Una pantalla por sesión con commit**; capturas
   `docs/factory/capturas/pvNN-<pantalla>-{1920,1440}.png`.
6. **Las 4 intocables no se tocan**: `.scr--p5` solo se activa por
   `cfg.p5` de la sección clonada; el resto del `.scr` queda igual.
7. ESTILO.md §0 sigue vigente donde no choque (marco fijo, BEM,
   `user-select`, i18n, sin librerías de iconos genéricas); §0.1
   («menos texto más imagen») queda subsumida por el calco: PCF5 ya era
   denso en datos y escaso en párrafos.
