# ESTILO — patrón visual normativo de la software factory

Extraído del menú principal de mánager (desk), Alineación y Tácticas, las
tres pantallas patrón del prompt. Si cualquier otra indicación choca con
ellas, mandan ellas. **No se rediseñan esas tres pantallas**: de ellas salen
los componentes reutilizables.

## 0. Reglas duras

1. Todo azul va en canal `rgb(var(--thN-rgb))` / `rgb(var(--tbN-rgb))` para
   que el recoloreo del tema (`themepal.js` + `applyTheme`) lo alcance.
   Dorados, semánticos (ok/amb/bad) y fotos pueden ser hex literal.
2. Marco fijo 1440×900 con escala uniforme (`--stage-w/--stage-h/--scale`).
   NADA se estira con la ventana — la composición fluida fue rechazada por
   el usuario (launcher y manager, decisión cerrada).
3. Esqueuomorfismo PCF contenido: metal, relieve `inset`, viñeta, trama CRT
   — pero sin tarrinas gigantes ni elementos enormes para rellenar hueco.
4. Nomenclatura: **BEM estricto + prefijo de módulo** (`.empg-bar`,
   `.db-reg__pos`, `.scr__bar-sub`). Estados `.is-*` / `.sel` / `.arm`.
5. Texto del juego sin selección (`user-select:none` global; inputs sí).
6. i18n obligatoria en todo texto nuevo (8 idiomas: es,it,fr,de,pl,ru,ja,zh;
   NO hay inglés). Claves con huecos `{n}`, sufijo `::contexto` permitido.
7. Cada pantalla nueva se entrega con captura en `docs/factory/capturas/`.

## 0.1 Densidad visual — norma del usuario (2026-12-28, sesión 41)

El usuario RECHAZÓ todas las capturas de la fase 1/2 con este veredicto:
«mucho texto, pocas imágenes». Reglas vinculantes desde ahora:

1. **Visualmente bonito ante todo**. Una pantalla se aprueba por lo que se
   VE, no por lo que explica. Manda la composición sobre la exhaustividad.
2. **Menos texto, más imagen**. Prohibidos los párrafos y bloques de texto
   corrido en pantallas de gestión. Lo que hoy es una frase larga pasa a:
   cifra grande, icono 3D (`icons3d.js`), barra/meter, diagrama, foto o
   escudo. Etiquetas cortas de 1-3 palabras; el detalle secundario vive en
   tooltip o en un drill-down, nunca en la vista principal.
3. **Minimalismo permitido**: mejor una pantalla con 3 elementos grandes y
   aire que una con 12 filas de texto. No rellenar hueco con texto.
4. **Referencia PCF5**: si falta criterio de composición, mirar las
   pantallas del PCFútbol 5 (proyecto PCF5-Preserve y material en
   Descargas) y ADAPTAR su composición a nuestro dialecto visual — no
   copiar hex ni medir diffs, sí copiar el reparto imagen/dato.
5. **Margen inferior sagrado**: NADA se corta contra el borde inferior del
   stage. Toda pantalla verifica que su último elemento respeta el margen
   bottom (síntoma rechazado: las `.staff-card` del desk entrecortadas).
6. **Sin «Bandeja» en el menú principal del desk** (decisión cerrada del
   usuario): las decisiones urgentes se anuncian por la franja de aviso /
   feed y se abren desde ahí, nunca como fila de menú.
7. Las capturas de aceptación se juzgan con estas reglas: si la captura
   muestra muros de texto, la tarea no pasa a POR APROBAR.


## 1. Familias de color

### Tema recoloreable (obligatorio en pantallas del manager)
- `--th1..th11-rgb`: paleta azul base (`--th1: 15 23 42`, `--th3: 2 6 23`,
  `--th4: 147 197 253`, `--th8: 37 99 235`, `--th9: 96 165 250`).
- `--tb0..tb152-rgb`: 153 canales (bloque THEME-BLUES **generado**: añadir
  canales nuevos al manifiesto `themepal.js`, no hex sueltos).
- Derivados: `--panel = rgba(th1/.85)`, `--line = rgba(th9/.35)`.

### Dorados y semánticos (hex literal)
- Oro UNIFICADO (F-30, respuesta 12): `--gold:#fde047` en TODAS las
  pantallas (desk, alipro y tacpro comparten el token), `--gold-d:#eab308`;
  los dim del oro son `rgba(253,224,71,*)`. Rampas que NO son el oro y
  se conservan: bronce esqueuomorfo `#b99553`/`rgba(185,149,83,*)` +
  `#f3d28e` + `--game-gold:#e9c477` (cromado del desk), tinte de texto
  `--gold-deep`/`--gold-hi` `#ffe7a2`, oro de trofeo `#d4af37`,
  metal de botones `#f3d787→#9f7732`.
- Dinero/positivo: `#6ee7b7`, `#4ade80`, `#34d399`. Ámbar: `#fcd34d`/`#fbbf24`.
- Peligro/rojo: `#ef4444`, `#f87171`, `#e11d48`, cierre `#be123c`.
- Acento por sección (modificador `.t-*` en `.scr`): results `#4ade80`,
  calendar `#f87171`, sign/tactics `#fbbf24`, staff `#22d3ee`,
  youth `#a3e635`, cash `#34d399`.

### Fondos base
- Desk: `.backdrop` radial navy + foto de estadio velada; `.stage` con trama
  CRT 1px + viñeta. Pantallas `.scr`: navy con rejilla táctica 34px.
- Alineación (alipro): `--tx:#edf4ff`, líneas `--POR:#e0b53a --DEF:#5b8def
  --MED:#3ecf94 --DEL:#f28c4a`, césped `#2d8a4e/#267a44`.
- Tácticas (tacpro): void `#050913`, panel `#0b1324`, card `#111d36`,
  acentos cyan `#38bdf8` + oro + emerald `#10b981`. OJO: hex duros — no
  recolorea; es dialecto deliberado de la pizarra.
- Base de datos: «cristal oscuro» — paneles `--tb142/--tb132` translúcidos,
  etiquetas mono, dorado solo de acento. Sí recolorea.

## 2. Tipografías

- `--font-sport` = **Rajdhani** — titulares, menús, tablas. Mayúsculas +
  `letter-spacing:.04-.15em`, peso 700. Tamaños: label de fila 29px,
  título modal 26px, nombre de equipo 30px.
- `--font-tech` = **Orbitron** — chips, KPIs, números, etiquetas (10-11px,
  uppercase, tracking .14-.15em).
- `--font-ui` = **Inter** — cuerpo (13px base).
- Puntuales: JetBrains Mono (números de tabla), Chakra Petch (cabeceras
  táctica), mono 9.5px para etiquetas de la Base de datos, Georgia itálica
  en fechas. Fallbacks por idioma `html:lang(ru|ja|zh)` ya existen.

## 3. Componentes canónicos (del desk/manager)

- **Topbar**: `--metal` (gradiente 5 paradas), escudos en `.crest-bay`
  88×88 circular metalizado, barras asimétricas `.team__name`
  (radius `4px 22px 4px 4px`, oro si `.is-user`).
- **Filas de menú `.row`** (62px): gradiente navy 3 paradas, radius 12,
  `.row__dot` 22px, `.row__thumb` 96×54 con icono 3D, `.row__label` 29px;
  hover → borde dorado + elevación.
- **Panel/tarjeta**: `--panel` + `border:1px solid var(--line)` + radius
  10-12px. Cabeceras `.menu__head` píldora hundida 26px (título tech + info).
- **Botones `.btn`**: `7px 18px`, radius 8, gradiente azul, Rajdhani 700
  15px uppercase; hover dorado. Variantes `--go`/`--danger`/`--ghost`.
- **Modal**: velo `rgba(th3/.78)+blur(6px)`; panel ≤980px radius 16 con
  borde `rgba(th9/.7)` y halo `0 0 60px rgba(th8/.55)`; cabecera `--metal`,
  `.modal__tag` dorado, `.modal__close` rojo 34×34. Confirmaciones por
  mini-modal bloqueante (`.appcf`/`.saveui__modal`), nunca doble clic armado
  en features nuevas.
- **Tabla `.tbl` del manager** (OJO: existe otra `.tbl` en
  `manager-table.css` para alipro/tacpro — no confundir): th ámbar `#fcd34d`
  uppercase 13px sobre `--tb52`, celdas navy, `.is-user` dorada, `.st--V/E/D`
  cuadritos 18px, `.zone` barrita de clasificación.
- **Chips**: `.tag` + `.pos-POR/DEF/MED/DEL`, `.chip` home/away, `.badge`
  contador dorado 22px con `bounce`, `.meter` barra 70×6.
- **Cabecera de pantalla `.scr__head`** 78px: `.scr__medal` 58px + barras
  `.scr__bar-main`/`.scr__bar-sub` asimétricas; `.scr__title` con texto
  degradado dorado `background-clip:text`.

## 4. Iconografía y medios

- `icons3d.js`: SVG propios «objetos con volumen estilo 1999» (viewBox
  100×56 menú, 48×48 utilidades; gradientes g3-*). **Prohibidos iconos
  genéricos** (emoji como icono, librerías de iconos planas).
- `staffface.js`: retratos de empleado 256px deterministas por id.
- Escudos: webp dentro del SVG del crest (`graphics.js`), procedural si
  falta (los «Fair use» nunca tendrán real — no es un fallo).
- Fotos de jugador: webp sobre avatar SVG con retirada onerror.
- Animaciones: transición por barrido `sweep` (~700ms), `twinkle`, `pulse`,
  `pop`; respetar `html.no-anim` y `prefers-reduced-motion`.

## 5. Layout del desk (referencia de composición)

Grid `auto 1fr auto`: topbar / desk / bottom. Desk =
`118px 1fr 372px 1fr`: columna de utilidades (`.tool__card` 62×46), menús
izq/der en bloques con `.menu__caption`/`.menu__head`/`.row`, trofeo central
con foco cenital. Bottom: `.ticker` + `.staff` (grid 9 de `.staff-card`:
retrato 110px, chip de rol, bubble, barra de nombre + nivel 5×9).

## 6. Shadow DOM

Alineación y Tácticas viven en hosts `[data-alipro]`/`[data-tacpro]` con
`attachShadow` + `container-type:size` (media queries como `@container`).
Las custom properties `--tb*/--th*` las heredan del documento. Sus CSS
(alipro.css, tacpro.css, manager-table.css) usan clases cortas planas
(`.card`, `.tab`, `.btn`) sin colisión. `tacpro.css` es GENERADO:
editar `public/tacpro.html` y correr `tools/visual/regen-tacpro.mjs`.

Las pantallas nuevas del manager NO necesitan shadow: van en `styles.css`
con el patrón BEM del documento. Solo una pantalla «app» de complejidad
comparable justificaría shadow propio.

## 7. Dialectos documentados (no mezclar)

1. **Manager/desk** (styles.css): esqueuomorfo, Rajdhani/Orbitron, oro
   `#fde047`, canales de tema. → pantallas nuevas de gestión.
2. **Táctico** (alipro/tacpro): app moderna plana, Inter, cyan+oro, hex
   duros. → solo dentro de esas pantallas.
3. **Base de datos**: cristal oscuro + mono 9.5px + verde azulado. → solo
   módulo Base de datos.
