# VISUAL — estado del calco PCF5 por pantalla de mánager

Línea **PRIORIDAD-VISUAL** (2026-12-29): cada pantalla de mánager se
rehace como calco casi idéntico de PC Fútbol 5 según `ESTILO-PCF5.md`.
Una pantalla por sesión con commit; **solo el usuario** pasa una
pantalla a `hecho` tras ver la captura.

Estados: `pendiente` / `por aprobar` (captura entregada, falta OK) /
`hecho` (OK del usuario) / `intocable` (no se toca nunca) /
`excluida` (fuera por decisión del usuario).

## Intocables (NO TOCAR NADA)

| Pantalla | Dónde | Estado |
|---|---|---|
| Menú principal de mánager (desk) | index.html `.desk` | intocable |
| Alineación + familia (dorsales, tiradores, entrenamiento, lesionados, seguros, estadísticas, calificación) | `alipro.js` shadow + `aliProShell` | intocable |
| Tácticas (+ tiradorespro) | `tacpro.js` shadow | intocable |
| Empleados (+ ficha empleado, contratar) | `staff.js`/`app.js` | intocable |

## Pantallas a rehacer (calco PCF5)

Orden: menú PCF5 (RESULTADOS→ESTADIO), luego modales y ceremonias.
Ref = captura real PCF5 en `~/pcf5-work/` o el repo preserve.

| # | Pantalla | Sección/es | Referencia PCF5 | Estado |
|---|---|---|---|---|
| PV-01 | Resultados | `resultados` | `res_nav0.png` | POR APROBAR (2026-12-29, sesión 52) — `capturas/pv01-resultados-{1920,1440}.png` |
| PV-02 | Clasificación | `clasificacion` (+trofeosLiga) | `clasif_shot.png` | POR APROBAR (2026-12-29, sesión 53) — `capturas/pv02-clasificacion-{1920,1440}.png` |
| PV-03 | Calendario | `calendario` | `real640/cal.png` | POR APROBAR (2026-12-29, sesión 54) — `capturas/pv03-calendario-{1920,1440}.png` |
| PV-04 | Ver rival | `rival` | `real640/verrival.png` | POR APROBAR (2026-12-29, sesión 55) — `capturas/pv04-rival-{1920,1440}.png` |
| PV-05 | Noticias | `noticias` | `rk_notextra.png` (News extra) | POR APROBAR (2026-12-29, sesión 56) — `capturas/pv05-noticias-{1920,1440}.png` |
| PV-06 | Fichar (mercado compra) | `fichar` | `fichar_real.png`, `real640/venta.png`, `real640/sectec.png` | **POR APROBAR** (sesión 57): tabla por demarcaciones ME/MO/RESCISIÓN/FICHA/EDAD, rail SECRETARIO+pestañas, capturas `pv06-fichar-{1920,1440}.png` |
| PV-07 | Salidas / ofertas | `salidas` | `real640/ofertas.png` | **POR APROBAR** (sesión 58): navegador de clubes (pestañas verticales, planisferio amarillo con banderas-pin, banda negra, rejilla de escudos) + panel «ME ROL» con ofertas/transferibles/recompras + rail de bolsas; capturas `pv07-salidas-{1920,1440}.png` |
| PV-08 | Negociación compra | `negociar` (modal) | cromo tabla PCF5 (`sel2_popup_1x.png`, `asset_prom_ofertas_dlg*.png`) | **POR APROBAR** (sesión 59): cromo `modal--neg5` — banda granate rayada con título plata, paneles blancos con título navy, cifra roja, campos celeste, botones negros (Ofertar oro / cláusula blanco / Abandonar rojo); capturas `pv08-negociar-{1920,1440}.png` |
| PV-09 | Negociación venta | `negociarVenta` (modal) | cromo tabla PCF5 | **POR APROBAR** (sesión 60): reusa `modal--neg5` de PV-08, estrellas exactas + escudo comprador, Vender oro/Contraofertar blanco/Rechazar rojo; capturas `pv09-negventa-{1920,1440}.png` |
| PV-10 | Plantilla | `plantilla` (+cedidos) | `real640/plantilla.png` | **POR APROBAR** (sesión 61): tabla por secciones navy con las tintas muestreadas, estrellas con medias, pareja AÑOS quedan/total (`contractTotal` nuevo sellado en todas las firmas), banderas de extranjero, rail filial+ambiente+parón; capturas `pv10-plantilla-{1920,1440}.png` |
| PV-11 | Ficha de jugador | `ficha` (modal) | `dbase_ui/pjug_*.png` (perfil/ct/tray/palm) | **POR APROBAR** (sesión 62): `modal--ficha5` — banda lima con el nombre, solapas PERFIL/C.TÉCNICAS/PALMARÉS/TRAYECTORIA, chips etiqueta/barra coloreada, campo+facetas, trayectoria honesta, zona GESTIÓN fija con las acciones intactas; capturas `pv11-ficha-{1920,1440}.png` |
| PV-12 | Jóvenes promesas / filial | `filial` (oculto) | `real640/jovenes.png` | excluida (filial dormido por decisión) |
| PV-13 | Caja | `caja` (+finHtml, credito) | `caja_real.png`, `real640/ingresos.png` | **POR APROBAR** (sesión 63): «INGRESOS Y GASTOS» calcado — pestañas INGR.+GAST./INGRESOS/GASTOS + POR SEMANA/TEMPORADA, selector de semana con rango de fechas, paneles de categorías con barras, balance por semana con eje de jornadas, cajas SEMANA ANTERIOR/ACTUAL; `ledger()` estampa semana+categoría en `F.weeks`; `credito()` a `modal--neg5`; capturas `pv13-caja-{1920,1440}.png` |
| PV-14 | Decisiones + Junta | `decisiones` (+juntaHtml) | `real640/junta.png` | **POR APROBAR** (sesión 64): «JUNTA DIRECTIVA» calcada — paneles MANAGER + EVALUACIÓN COMO MANAGER, confianzas directivos/público con tiles dithered rojo-naranja + celda flecha, CRÉDITOS con checkboxes rosa, PRIMAS por partido/objetivo con ◀▶+ok (`S.bonusObj` nuevo, pagado por la junta al cumplir la meta), taquilla, ? INFO MANAGER → `club`; capturas `pv14-junta-{1920,1440}.png` |
| PV-15 | Bandeja | `bandeja` | sin equivalente directo (cromo PCF5) | **POR APROBAR** (sesión 65): cromo libre `.scr--p5` — panel blanco «SOBRE LA MESA» con contador oro e icono i3-tray, tarjetas con canto `--dilc` y opciones navy con ▶ oro en `is-adv`, panel «ÚLTIMAS DECISIONES», rail con tarjeta del asistente (retrato+nivel o vacante+Contratar) + KPI navy (pendientes/próxima caducidad) + nav Junta/Empleados; caras sin muñecotes (`dilFace` propio: foto real o `no_player.jpg`); capturas `pv15-bandeja-{1920,1440}.png` |
| PV-16 | Estadio | `estadio` | `real640/obras.png` | **POR APROBAR** (sesión 66): «ESTADO DE LAS OBRAS» calcado — panel izda blanco con las 4 familias (GRADAS/PARKING/EQUIPAMIENTO/SERVICIOS) en barras navy con icono y columnas POR PAGAR/SEM, TODO el catálogo listado con estado por fila (cuota viva / pendiente / hecho atenuado), TOTAL REMODELACIÓN al pie; panel dcha con banda verde `#005F00` del recinto, tabla AFORO/PARKING/CÉSPED, foto real `.stadium-hero` y botones REMODELAR (scroll al catálogo)/OBRAS/DÍA DE PARTIDO; catálogo `.stgrid` en filas compactas dentro de scroll propio `.p5est__cat`; capturas `pv16-estadio-{1920,1440}.png` |
| PV-17 | Club / Info manager | `club` | botón INFO MANAGER de `real640/junta.png` + spec `cd_fake/INFOFUT/IF5PRINF.HTM` | **POR APROBAR** (sesión 67): «TU HISTORIAL EN EL CLUB» calcado del spec IF5PRINF — tabla scrollable arriba (Temp./Equipo+escudo/Liga/Div./Pos./Obj. Sí-No/Dir./Afi., fila EN CURSO navy-oro) + detalle abajo al pinchar temporada (PJ/PG/PE/PP/GF/GC/Pts + filas por competición con trofeo `comp.trophy`) + selección TOTALES (acumulado de carrera + lista de títulos); entrada de historial sellada con club/clubId/obj/dir/afi en el cierre (`evolution.closeSeason` + snap `app.js`, legadas muestran `·`); rail con las 3 tarjetas de prestigio, `.rcbook` intacto y palmarés del mánager; fix preexistente del archivo del pack (qid leído como temporada → «NaN/NaN» en las marcas g/a y forma `[n,año]` de `r`); estado `mgrSel` + acción `mgr-pick`, i18n +8 claves ×7; `npm test` 171/171, build OK, smokes pantallas/historia/reputacion(51)/carrera/i18n-zonas verdes; capturas `pv17-club-{1920,1440}.png` |
| PV-18 | Goleadores | `goles` (modal) | `real640/gol.png` | **POR APROBAR** (sesión 68): `goles` pasa de Moviola-modal a pantalla p5 GOLEADORES (la Moviola migra a `moviola`, botón post-partido renombrado); gráfica SVG izquierda GOLES×JORNADAS sobre trama punteada khaki con balón y ejes etiquetados (xMax = `L.ROUNDS`), tabla derecha GOL.\|JUGADOR\|EQUIPO con TODOS los goleadores (`L.scorers()`, banda navy proporcional al máximo, mini-crest); 3 huecos COMPARA coloreados acero/rojo/azul (`golSlots`/`golArm`, acciones `gol-arm`/`gol-pick`/`gol-clear`, sin duplicados entre huecos); `pstats` gana `hist` por jornada sellado en `noteGoal` (rivales vía `attributeGoals`, usuario vía crónica) — legadas sin `hist` «sin evolución registrada»; honestidad de liga inventada como `trofeosLiga`; i18n +13 claves ×7; harnesses migrados (smoke-i18n-zonas, smoke-partido-visual, tour-pantallas + fix podrido `.empg-btn--hire`→`.empcard__hire`, smoke-pantallas con aserciones nuevas); `npm test` 171/171, build OK, 4 smokes verdes; capturas `pv18-goleadores-{1920,1440}.png` |
| PV-19 | Competición (copas) | `competicion` (modal) | `real640/competiciones.png` | **POR APROBAR** (sesión 69): `competicion` pasa de modal a pantalla p5 «EQUIPOS EN COMPETICIONES» — strip con trofeo + nombre + chip de estado (Campeones/En competición/Eliminados/No disputada) + selector de ronda ◀▶ por competición (`cmpSel`, acción `cmp-round`); cuerpo con la caja de la eliminatoria calcada a `europa_tmp`/`uefa_tmp` (bandas IDA/VUELTA — o PARTIDO ÚNICO — con la sede real, filas escudo\|equipo\|marcador navy, banda TOTAL con agregado + veredicto Superada/Eliminados/En juego; la final calca `rey_tmp`: banda RESULTADO, duelo de escudos grandes + sede neutral y banda CAMPEÓN oro-navy); hueco honesto cuando no hay tie (celdas vacías + «El club no disputa…»/«Eliminados en {ronda}»/«Pendiente de sorteo» — el cuadro del resto de clubes no se inventa); panel PARTICIPANTES calcado a `competiciones.png` (filas escudo\|equipo\|ORDENADOR teñidas por `--cc`, el mánager firma su fila con `D.userManager` en navy-oro; bolsa real liga+Segunda en copa, `D.uefaTeams` por `euro` en continentales); rail con todas las competiciones + nav Resultados/Clasificación; `compColor` izado a nivel módulo; i18n +9 claves ×7 y fix de «Total» (pl/ru/zh decían «control total»); harnesses migrados (smoke-i18n-competiciones modal→pantalla + LOTE/EXPECT, smoke-pantallas §4); prep `competicion` en captura-factory (avanza hasta la eliminatoria en juego); `npm test` 171/171, build OK, smokes pantallas/i18n-competiciones/copa/tour verdes; capturas `pv19-competicion-{1920,1440}.png` |
| PV-20 | Previa del partido | `partido` (modal previo) | `~/pcf5-work/panelo.png` («PANEL DE CONTROL MANAGER» real) | **POR APROBAR** (sesión 70): modal `modal--panel5` sobre acero cepillado — banda navy «PANEL DE CONTROL»; careo `.p5pan__careo` con banda de equipo, campo biselado «n · entrenador» y controlador ORDENADOR/TECLADO + pista de teclas reales de `L.matchCfg()` (cruceta + Pase/Tiro); marcador negro-oro `#m-score`/`#m-clock` central; tira meta comp·jornada·estadio·fecha (+ ida en rojo); dentro de `#match-log` (se borra al arrancar) la línea «Los equipos saltan al terreno de juego…» y los dos onces `.p5pan__xi` con filas foto-real/`no_player.jpg` + nombre + chip pos (usuario `S.xi` por líneas sobre `D.formations`, rival `L.rivalXI` probable; «Sin asignar»/«Once no disponible» honestos); `#match-actions` «OPCIONES DE JUEGO» con los 4 modos en fila (interactivo/resultado verde, visual rojo, jugar oro — orden como panelo.png) + columna «OPCIONES» navy-naranja (alineación/tácticas/`partidocfg`/rival por `screenReturn`); constructor `previoHtml()` compartido por las ramas pretemporada y oficial (la rama `L.over` intacta → PV-29); `styles.css` bloque `.p5pan*` + fix de EOF truncado `.p5cmp .p5status`; i18n +5 ×7; prep `partido` en captura-factory; contratos de harness (`#match-log`, `#m-score`, `#m-clock`, `#match-actions`, acciones de modo, `.match__venue` «1/5», `.match__board`) verificados; `npm test` 171/171, build OK, smokes pretemporada/pantallas/partido-visual/partido-interactivo/tactica-real/copa/i18n-zonas verdes; capturas `pv20-partido-{1920,1440}.png` |
| PV-21 | Partido (visor 2D/interactivo) | matchviz | `docs/pcf5-partido.bmp` (3D; adaptar marcador/controles) | **POR APROBAR** (sesión 71): cromo del directo calcado — campo `.mviz` a 920px (780px si vh<950); valla `.mviz__hoard` navy sobre el campo (estadio real | comp·jornada | PC FÚTBOL); placa `.mviz__tag` abajo-dcha (mini-kit procedural + dorsal real del usuario + nombre — hook `onCarrier`: portador en viz, controlado en interactivo); flecha `.mviz__ctlarr` bajo el controlado a la meta rival (IF5PAMIT); chip `POSESIÓN u·r` en la botonera (`state().poss`: fases en viz, stats arcade); `.p5pan.is-live` compacta el careo a banda+escudo (sin ficha de míster ni tira meta); `#match-actions` y `#match-log` ocultos en vivo — botón Crónica despliega y `finish()` revela la vista de resultado —; botonera acero panel5 negro-oro; panel de cambios en chapa clara; i18n +1 (`PC Fútbol`); `npm test` 171/171, build OK, 7 smokes verdes; capturas `pv21-partido-{1920,1440}.png` |
| PV-22 | Configuración del partido | `partidocfg` | cromo PCF5 | pendiente |
| PV-23 | Opciones | `opciones` (modal) | cromo PCF5 | pendiente |
| PV-24 | Guardar/Cargar liga | `saveui.js` (modal) | diálogo PCF5 (`s_cargar.png`) | pendiente |
| PV-25 | Cese | `cese` | cromo PCF5 | pendiente |
| PV-26 | Futuro del mánager | `futuro` | `real640/selofertas.png` | pendiente |
| PV-27 | Campeón | `campeon` | `real640/supercopa.png` | pendiente |
| PV-28 | Pretemporada | `pretemporada` | `real640/pretemp.png` | pendiente |
| PV-29 | Fin de temporada | `partido` → `.fin` | cromo PCF5 | pendiente |
| PV-30 | Utilitarios (abandonar, confirmaciones, toast, appcf) | varios | diálogo PCF5 | pendiente |

## Notas

- Las pantallas `hecho` de fases anteriores (F-32→F-38, capturas `f3*`/
  `f4*`) siguen `por aprobar` en sus filas del BACKLOG; esta tabla manda
  para el calco — aunque el usuario las aprobara, el rediseño PCF5 las
  reemplaza igualmente salvo las 4 intocables.
- La ficha de jugador (PV-11) parecía sin captura PCF5; la referencia
  real apareció en `~/pcf5-work/assets/dbase_ui/pjug_*.png` (la ficha
  pjug del DBASE: banda lima + solapas + panel blanco). Regla útil:
  antes de deducir un cromo, revisar `assets/dbase_ui/` y
  `assets/` del pcf5-work.
- El partido 3D de PCF5 (PV-21) no es calcoable 1:1 con nuestro visor 2D:
  se calca el cromo (marcador, barras, botonera), no el motor de juego.
