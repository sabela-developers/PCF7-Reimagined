## RELEVO — AVISO «FUERA DE PUESTO» EN TÁCTICAS (finding:dem:*) (2026-12-19 noche)

ESTADO EN UNA LÍNEA: el asesor de Tácticas ya levanta la misma insignia
«▲/◆» que Alineación — un jugador cuya demarcación fina natural no casa
con la PLAZA del plan activo genera `finding:dem:<id>` en Avisos con
acción real de reentrenamiento posicional.

**Semilla** (`public/js/app.js`, `makePagePlayer` + slotFines):
- Por jugador del once: `slotFine` (código PCF de la plaza — réplica de
  `slotCode()` de alipro), `naturalFine` (pf/positionTraining mapeado de
  FC26→PCF con `FINE2ALI`), `secFines` (pf2 idem).
- `st.slotFines` = mapa `nombreFormación → [11 códigos]` sobre
  `D.formations` entero. OJO: el `slotFine` por jugador solo describe la
  formación de arranque — el finding resuelve por el plan ACTIVO (cada
  slot A/B/C declara su `slot.formation` propia y `onApplyPredefined`
  siempre almacena la clave de `D.formations`).

**Finding** (`public/tacpro.html`, `analystFindings`): réplica verbatim
de `fit()` de alipro — ZONA_DE gruesa, `sec` cubre la plaza, misma zona →
natural, banda contraria (MI/MD ↔ LI/LD...) añade gravedad; solo el nivel
«out» genera aviso y la guarda `affinity:` evita duplicados con el
avisado geométrico. Resolución de plaza: `planBoard.formationPreset ||
slot.formation` → match normalizado contra `slotFines` (NFD, sin
alfanuméricos — igual que `onApplyPredefined`), prefijo numérico de
reserva, y `player.slotFine` como último recurso. `kind:"retrain"` con
`demFine` (objetivo fino) → el handler asigna `positionTraining` real
(`fineTarget:true`) — flujo UI: tarjeta → «Ver detalle» → «Asignar
entrenamiento». `retrain` está en la whitelist de `advisorBasicCard`.

**Verificado en vivo**: Morientes (ST→DC) en plaza MC del Rombo → tarjeta
«Fernando Morientes figura fuera de puesto … ▲ DC→MC · 86%» → detalle →
entrenamiento asignado de verdad y cola vacía. `smoke-tacpro` PASS con la
aserción del round-trip de plan relajada a **subconjunto** (el round-trip
no puede PERDER `analystSeen`; sí puede registrar un `finding:dem:*` que
se marca «mostrada» cuando la cola de diagnóstico se re-renderiza — el
topic cae a `diagnostico` al volver porque `roles`/`dual`/`rival`/
`energia`/`asociaciones` no están en `ADVISOR_BASIC_TOPICS` y no se
restauran tras el switch — comportamiento heredado, no regresión).
Caso real medido: Munitis (MI natural, sec DC/MD) en plaza ED del 4-3-3
→ `dem:11` correcto (zona distinta + banda contraria = la «▲ MI→ED −20%»
de Alineación). `npm test` 160/160.

---

## RELEVO — GUARDADO MULTIHUECO ESTILO PCF (2026-12-19 tarde)

ESTADO EN UNA LÍNEA: la partida se graba por **huecos** (8, con nombre,
club, temporada, jornada y fecha) desde un diálogo PCF compartido, y las
tácticas tienen su propio gestor multihueco. **Ya no hay autoguardado
silencioso**: aplicar una táctica/plan del asesor volcaba el save entero
— ahora es progreso sin grabar como cualquier otro cambio.

**Modelo** (`public/js/league.js`):
- `pcf7-slot-N` = blob completo de `S`; índice `pcf7-slots` con la ficha
  visible de cada hueco. `SLOT_COUNT = 8`.
- SOLO existen los huecos: nada escribe fuera de ellos. `pcf7-current`
  (mapa por careerId) apunta al hueco activo — el último grabado o
  cargado — y es lo que `load()` restaura al arrancar; la clave antigua
  `KEY` (`pcf7-<temporada>-<club>`) solo se LEE como migración de saves
  pre-huecos, ya nadie la escribe.
- `listSlots() / saveSlot(n,name) / loadSlot(n) / deleteSlot(n) /
  anySlots()` exportadas. `loadSlot` reusa la normalización vía
  `adoptLoaded(s)` extraída de `load()`. `hasSave()` cuenta huecos
  propios o el legado; `deleteSlot` del hueco activo limpia el marcador;
  `reset()` también lo limpia. Un hueco con `careerId` ajena sale
  `own:false` → se lista «OTRA CARRERA» y no se carga (la misma regla
  anti-contaminación de `load()`; el contexto del boot no se puede
  reconstruir para una carrera distinta).

**Diálogo** (`public/js/saveui.js`, `PCF.saveui`, estilos en
`styles.css` bajo «partidas grabadas»): overlay propio (z 110), modos
grabar/cargar conmutables, 8 filas numeradas, nombre editable que
sobrevive al re-render (nameDraft), sobrescritura y borrado ARMADOS
(segundo clic confirma), Escape/cierra con captura para no cerrar la
pantalla de debajo. Montado en app.js con `{t, esc, L, Sound}`.

**Puntos de entrada**: `data-action="save"` (botón del despacho),
`save-close`/`save-exit` del aviso de abandono, y `data-ps="load"` en
setup.js («Cargar liga» **siempre abre el selector** — el save legado de
`KEY` aparece como fila propia «↩ PARTIDA ANTERIOR» (n=0, cargable por
`L.load()` y borrable por `L.deleteLegacy()`); sin legado ni huecos la
lista sale vacía). En modo cargar la preselección es el hueco activo de
la carrera (`pcf7-current` → `L.currentSlot()`), luego el primer hueco
propio, luego la fila legada. Los centinelas de armado son `-1`, no `0`
— el `0` es la fila legada y chocaba con «armado». Los ~17 harnesses que
pulsan `data-ps="load"` pasan por `tools/visual/lib-saveflow.mjs`
(`cargarLiga` hace el segundo clic en `[data-sv="go-load"]`;
`grabarEnHueco` cubre `.tool--save`/`save-exit` con su doble confirmación
de sobrescritura).

**Tácticas** (`public/tacpro.html` → regen): `btn-open-saved` pasa a
«💾 Grabar Táctica»; `modal-saved` es una rejilla de 8 huecos
(`.tslot`) con selección por índice, «Grabar aquí», «Cargar» y
«Borrar»; la sobrescritura también va armada. Los huecos viven en
`state.schemes` (dentro del save) porque las jugadas/roles referencian
jugadores reales de ESTA plantilla — una biblioteca global rompería
los ids entre carreras.

**Verificado**: probe-slots (grabar/cargar/borrar/foreign),
probe-legacy (fila legada en «Cargar liga»: `saveui-legacy.png`),
smoke-grabacion 37/37 (hilo único del guardado: grabar por UI en hueco,
mutaciones → `saveSlot(1)`, recarga → `pcf7-current` restaura, «Grabar y
salir» en hueco 2, «Salir sin grabar» revierte al hueco — `L.save()` de
los harnesses sigue escribiendo `KEY`, que el picker expone como fila
legada), smoke-tacpro PASS (3 aserciones `dirty` al contrato commit =
sin grabar), smoke-tactica-real 0 fallos (persistencia por el picker),
smoke-calificacion PASS (la pestaña Calificación volvió a `alifamTabs`
— estaba huérfana desde 8ccc68d), smoke-carrera 30/30, smoke-mercado
51/51, smoke-economia-comercial 24/24, smoke-staff-tree OK,
npm test 160/160.

**DEUDA RESUELTA (sesión siguiente):** los tres smokes de familia
rotos por el trasplante quedaron reescritos contra el marcado real del
shadow — no era solo el selector: las pantallas se RECONSTRUYERON en
alipro y el marcado viejo ya no existe (`.les`/`.seg`/`.est` muertos;
las clases `.est__*` actuales pertenecen a la pantalla Calificación,
no a Estadísticas). Verificación completa: smoke-lesionados,
smoke-seguros y smoke-estadisticas **TODO EN VERDE**; smoke-tacpro
PASS; npm test 160/160.

- **`tools/visual/lib-shadow.mjs` (nuevo)**: `shadowEval(page)` da un
  `evaluate` con `document` ligado al shadow de `[data-alipro]` con
  reserva al documento real — los `page.locator` no se tocan (el css
  de Playwright atraviesa shadow abierto).
- **Marcado nuevo verificado**: Lesionados = `.clinic--injuries` con
  `.inj-card` (severity `inj-card__severity--{leve|moderada|grave}`,
  `.inj-card__diagnosis`, `.inj-card__recovery`, `.inj-card__facts`) +
  KPIs `.clinic__kpi` + `.clinic__list--empty`; Seguros =
  `.clinic--insurance` con `.ins-card` por jugador, tier ‹/›
  `data-act="ins-prev"/"ins-next" data-v="<pageId>"` (0→1→2→3 cíclico,
  niveles INS: Sin/Básica 50%/Alta 80%/Total 100%+ficha), estados
  `.is-covered`/`.is-injured`/`.is-valuable` y botones `disabled` en
  baja; Estadísticas = `.stats` con `.stats-kpis .kpi` (incl. «Goles
  totales»), `.rank.gold .r` top-8 goleadores, `.line-bars .lb`,
  `.dist .d`, `.contract-list .c` y `.twin` (once real vs potencial).
- **BUG REAL encontrado y corregido en `dumpAliPro` (app.js ~1743)**:
  el guard de convocatoria (`!valido`: XI de 11 únicos y sanos,
  banquillo sano, ≤MAX_CONV) hacía `return` antes de escribir
  CUALQUIER diff — con un lesionado convocado, los ‹/› de Seguros,
  el entrenamiento, los dorsales y los tiradores quedaban MUDOS (el
  click escribía `S.ins`, el render→SYNC→dump se rechazaba y
  `seedAliPro` resiembraba la página). Ahora los diffs ajenos a la
  convocatoria (nums/train/tk/ins) se aplican ANTES del guard; el
  snapback solo protege `s.xi`/`s.squad18`/formación. El smoke lo
  ejercitó: cancelar póliza con lesionados en el banquillo vuelve a
  funcionar por la interfaz.
- **IDs de página**: `data-v` de los botones ins usa el id de página
  (índice en `s.squad` +1 = `aliIdMap.byReal`), no el id real —
  verificado end-to-end contratando a Total ×3 y cancelando ‹×3.

**CONFIRMACIONES POR MODAL (misma sesión):** el patrón «armer puis
re-cliquer» de saveui (armDel/armOvr) y de tacpro (armOvrTac +
borrado INMEDIATO sin confirmar — peor aún) quedó sustituido por un
mini-modal bloqueante:
- saveui.js: estado `pending={kind:'del'|'ovr', n}` → overlay
  `.saveui__modal` con «¿Borrar/Sobrescribir la partida «{name}» del
  hueco {n}?», Cancelar / Borrar|Sobrescribir (rojo para borrar);
  Esc o clic en el fondo cierra solo el modal. Claves i18n nuevas en
  i18n.js (7 idiomas) tras «Cancelar».
- tacpro.html: `modal-confirm` reutilizando `.modal-bg`/`modal-card`
  con callback `askConfirm(titulo, texto, etiqueta, cb)`; «Borrar»
  (antes borraba sin preguntar) y «Grabar aquí» sobre hueco ocupado
  pasan por él. Regenerado con `node tools/visual/regen-tacpro.mjs`.
- `lib-saveflow.grabarEnHueco` actualizado: tras «Grabar» confirma en
  `[data-sv="myes"]` si el modal aparece. Verificado en vivo (probes:
  sobrescribir/cancelar/borrar en saveui Y en tácticas) +
  smoke-grabacion 37/37. Capturas: `saveui-confirm-ovr.png`,
  `saveui-confirm-del.png`, `tacpro-confirm-del.png`.

**MISMO PATRÓN EN EMPLEADOS (sesión siguiente):** `askAppConfirm(title,
bodyHtml, yesLabel, cb)` en app.js (~linea 2936, junto a
`empArmExplain`): overlay `.appcf` fijo z:150 sobre el modal vivo con el
mismo cuerpo de filas `.empcf__row` y Volver/confirmar. Aplicado a:
- `fire-staff` — el primer clic abre «¿Despedir a {name}?» con la verdad
  del panel (indemnización, efectos perdidos, investigación en curso);
  el armado `is-armed` de despedir murió. Renew/hire SIGUEN armados.
- `cancel-research` — cancela DIRECTO sin progreso (paid=0 y
  leftWeeks=totalWeeks); con progreso pregunta «¿Cancelar la
  investigación?» nombrando nodo, semana x/y y «Se pierden los {n}
  invertidos — no hay reembolso.» (o «Se pierde el progreso
  acumulado.»).
- Esc cierra SOLO la pregunta (keydown ~5695, rama propia antes del
  modal); closeModal limpia `.appcf`. Claves i18n nuevas tras
  «Confirmar despido» (7 idiomas: ¿Despedir a {name}?, ¿Cancelar la
  investigación?, Cancelar investigación, Se pierden…, Se pierde el
  progreso acumulado., Función sin cubrir…, efecto real, efecto real
  con este profesional…).
- Tarjeta vacante: «Puesto sin crear — el club no da cobertura a esta
  función» → «Función sin cubrir — nadie trabaja en ella en el club
  todavía» (la vieja leía como si el club negara cobertura).
- ÁRBOL: `emp-tree-node` ya no hace refresh() global — repintado local
  que conserva el DOM (marcador de scroll/clase .is-sel sobrevive al
  clic). Detalle compacto: requisitos en línea como chips
  `.emptree__rq is-ok/is-miss` con `.emptree__anyh` para la puerta any,
  píldoras `.emptree__stat` (semanas·cuota·total, `~NN%` efecto real con
  la frase completa SOLO en data-tip), tipografía font-ui.
- OJO harnesses: `#modal` y `.appcf` NO se leen juntos — `textoModal` de
  smoke-i18n-staff suma la capa `.appcf`. En f3b el flujo es
  clic → `.appcf [data-appcf="yes"]` (no segundo clic).

**RE-BASE DE smoke-staff-f3b (misma sesión):** la matemática de
`scopedRecovery` ya no lee `spec`/`attrs` — los fx nacen de
`emp.knowledge` (nodos del árbol, F3.7: `effectsOf`, scaleOf quality =
0.45+0.4·attr+0.15·experiencia). Cirugía nueva: `emp.knowledge=[ids]` +
attr de escalado 100 + `univ.experiencia=100` → contribución = magnitud
de catálogo exacta. Esperados: fisio_muscular 0.75→0.30, fisio_rapida
0.5→0.10, rehab_grave 0.55→0.22, topes 0.592/0.56→0.5. El MÉDICO suma
musculares_cortas×0.25 en familia muscular — aislado con knowledge=[].
El ciclo real: fisio fundamentos+muscular_profunda = 0.40>0.3 acelera,
0.10 generalista no. La enfermería es la página clinic de alipro
(shadow, `evalScr`): identidad del médico en `.clinic__subtitle`,
`.clinic__protocol`/KPIs; la especialidad se lee en la ficha `.emp__spec`.
TRAMPA DE CIERRE: `closeModal`/`closeScreen` ocultan con transición
diferida — Esc+400ms engulle el segundo Esc en la rama modalOpen; hay
que `waitForFunction(hidden)` entre cierres, y con el foco dentro del
shadow de alipro Esc lo gestiona la página hija (desenfocar antes).

Verificado: smoke-staff / smoke-staff-tree / smoke-empleados-grid /
smoke-i18n-staff / smoke-staff-f3 / smoke-staff-f3b TODOS verdes +
npm test 170/170.

---

## RELEVO — TÁCTICAS SIN IFRAME: TRASPLANTE A SHADOW DOM VERIFICADO + RECUPERACIÓN DE tacpro.html PERDIDO (2026-12-19)

ESTADO EN UNA LÍNEA: **ya NO hay ningún iframe en el juego** —
`tacpro.html` se monta en Shadow DOM igual que `alipro.html`
(`[data-tacpro]` es un div host). Un solo `window`, un solo documento,
muerto el puente `PCFPRO` iframe→padre. SIN COMMIT, como siempre.

**RECUPERACIÓN (lo primero que pasó):** un `git checkout` borró el
`tacpro.html` del worktree (~10.4k líneas con todo el trabajo del
asesor/entrenamiento posicional/esquemas). HEAD solo tenía 8.7k líneas
y `backup-pre-filter` era de dic-4. **El archivo se recuperó de
`sessions.db` de Devin CLI** (`%APPDATA%/devin/cli/sessions.db`): la
tabla `message_nodes` → `chat_message` JSON →
`metadata.extensions['chisel/file_operations'][].prev_contents` guarda
snapshots COMPLETOS pre-edición de cada llamada a `edit`. El snapshot
de `hollow-watercress` (17 dic 07:43, 10435 líneas) contenía TODAS las
features perdidas (modal de entrenamiento posicional, purga del chat
del asesor, 6 pestañas visibles + 5 ocultas, esquemas, roles por
demarcación, PCFFlagIcons). Solo faltaba `realTarget`/`composedPath`
(handler de sonido shadow-safe), reaplicado. Patrón de rescate
reutilizable: mismo procedimiento vale para cualquier fichero editado
por Devin.

**Piezas nuevas:**
- `public/js/tacpro.js` — el script completo (~7.2k líneas) como
  `PCF.tacpro.mount(root)` + `teardown()` (AbortController +
  ResizeObserver desconectados al remontar, mismo patrón que alipro).
  Los listeners de `document` (contextmenu, keydown, click, mousedown)
  quedan intencionados con `{signal}` vía `addDocListener`.
- `public/css/tacpro.css` — 2.7k líneas retargetadas: `:root`/`body`→
  `.tac-v2`, media queries→`@container` (host con `container-type:size`),
  `100vw/vh`→`100%` (las unidades de viewport dentro del shadow miden
  el viewport REAL, no el host — todas las reglas con vh/vw eran hijas
  de `.modal-bg`). Regenerable con `tools/visual/regen-tacpro.mjs`
  desde `public/tacpro.html` (fuente de verdad).
- `public/tacpro.html` — shell standalone (mismo css/js + markup
  literal, `PCF.tacpro.mount(document)`). Sigue funcionando solo.
- `tools/visual/regen-tacpro.mjs` — generador de los dos artefactos.
  OJO: el fuente tiene una `}` suelta preexistente (los browsers la
  ignoran); el generador la tolera.

**En `app.js`:**
- `mountTacPro()` crea host + `attachShadow` + `:host{container-type:
  size}` + links a tacpro.css/manager-table.css + `PCF.tacpro.mount` +
  `seedTacPro(window)` — mismo ciclo que antes pero sin iframe. Expandos
  `contentWindow=window`/`contentDocument=shadowRoot` para harnesses.
- `syncTacProTheme` eliminada (el shadow hereda custom properties).
- `seedTacPro`/`dumpTacPro`/`readTacProBlob` operan sobre `window`;
  el vigilante de 500 ms con digest sigue (es digest-gated: el render
  demo del montaje no vuelca porque `tacProDigest` es null hasta el
  primer seed — aquí NO hizo falta el patrón SYNC-gate de alipro).
- **Fix de Escape (bug real del trasplante):** el keydown Escape es
  `composed` y cruza el shadow — el handler de `document` del manager
  llamaba `closeScreen()` a la vez que el shadow cerraba su modal (en
  el iframe el Escape nunca salía). Ahora el handler ignora Escapes con
  `e.target.closest('[data-tacpro],[data-alipro]')` — el target llega
  retargeteado al host.

**CSS de stacking (fix de modal interceptado):** `position:fixed` de un
modal dentro del shadow se ancla al `.stage` transformado (scale 1.2),
no al viewport — `.scr__bar-sub` interceptaba el botón de cerrar.
`.tac-v2.integrado{position:relative}` + `.modal-bg{position:absolute}`
hacen de `.modal-bg` el containing block en ambos modos. Y
`.integrado .tbl-player` estrecha flag/margen/foto (~10 líneas): el
layout ve ~1600px lógicos por la escala, no 1920 — "Fernando Morientes"
no cabía.

**Harnesses repuntados:** `smoke-tacpro` (fachada `frame` con
`shadowScope`: `document` ligado al shadowRoot vía expando, `locator`
a `page.locator` — Playwright atraviesa shadow abierto),
`smoke-position-training`, `audita-asesor` (misma fachada),
`smoke-tactica-general` (`doc.documentElement`→`.tac-v2`,
`manager-integrated`→`integrado`, `getBoundingClientRect`→`offsetHeight`
por el zoom ×1.2), `smoke-staff-tree` (fachada evaluate directa:
`window.PCFPRO` ya es la misma window), `smoke-alineacion-ds`
(selectores `[data-tacpro]` sin `iframe`).

**Verificado:** `smoke-tacpro` **PASS 0 fallos/0 errores**,
`smoke-position-training` **PASS** (asignación→progreso→save/load
completo), `smoke-tactica-general` TODO PASS, `smoke-alineacion-ds`
**82/82**, `audita-asesor` 528 celdas 0 errores de página,
`npm test` **140/140**.

**Añadido post-trasplante (misma sesión, bug reportado por el
usuario):** el hallazgo «Rol a revisar: X» se anunciaba en la señal
del tablero pero NO aparecía en la pestaña Avisos — `advisorBasicCard`
excluía `action.kind === "role"` de la vista básica aunque el remedio
está cableado entero («Aplicar rol recomendado», invalidación, firma).
Ahora `role` entra en la whitelist de Avisos con ramas propias en
`advisorBasicTitle`/`advisorBasicSummary`/`advisorBasicApplyResult`
(«Probar a X como Y», «X figura como A en DEM; sus atributos apuntan a
B», «X queda como B»). `phase` sigue fuera (revisión visual sin
acción). Verificado end-to-end: Makélélé EXI→PIV aplicado desde la
tarjeta, señal 2→1 AVISOS. Spec §6 actualizado.

**PENDIENTE:** nada de trasplantes — las dos pantallas ya viven en el
documento. Queda vivo el vigilante+digest (necesario: tacpro no emite
evento sync por edición) y el contrato `PCFPRO`/`PCFALI` como API de
siembra. Si algún día se reescribe la pizarra integrada de verdad, ahí
muere también eso.

---

## RELEVO — ALINEACIÓN SIN IFRAME: TRASPLANTE A SHADOW DOM VERIFICADO (2026-12-16 tarde)

ESTADO EN UNA LÍNEA: `alipro.html` ya NO es iframe — la página se monta en
un **Shadow DOM** dentro del documento del manager (`[data-alipro]` es un
div host, no un iframe). SIN COMMIT, como siempre.

**Piezas nuevas:**
- `public/js/alipro.js` — el script de la página como módulo montable:
  `PCF.alipro.mount(root)` (root = shadowRoot en el manager, `document`
  en standalone). `document.`→`doc` para el DOM de la página; los
  listeners globales de `document` (contextmenu, pointerdown, Escape,
  clases de `documentElement`) quedan intencionados, con `{signal}` de
  un AbortController por montaje (sin fugas al remontar).
- `public/css/alipro.css` — los `<style>` extraídos con retargeting:
  `:root`/`body`→`.ali-v2`, `body.integrado`→`.ali-v2.integrado`,
  gemelos `:host-context(html.no-anim/pointer-mode)`, media queries de
  tamaño→`@container` (el `:host` lleva `container-type:size` en la
  inyección de `mountAliPro`). Regenerable con
  `tools/visual/regen-alicss.mjs` desde el `alipro.html` de git.
- `public/alipro.html` — shell standalone de 22 líneas (mismo css/js,
  `PCF.alipro.mount(document)`). Sigue funcionando con su plantilla demo.

**En `app.js`:**
- `aliProFrame()` → `[data-alipro]`; `mountAliPro()` crea host div +
  `attachShadow` + `<link>` a alipro.css/manager-table.css + mount +
  seed. El host lleva expandos de compatibilidad `contentWindow=window`
  y `contentDocument=shadowRoot` para los harnesses.
- **`syncAliProTheme` eliminada entera** (~50 líneas): el shadow hereda
  las custom properties del documento padre solo. Para que las
  duraciones lleguen, `applySettings` ahora también escribe
  `--manager-transition-duration` en `:root` (antes solo la escribía el
  sync dentro del iframe).
- **`PCFALI_SYNC` se enchufa DESPUÉS del primer seed** (y se anula antes
  de `mount`): el render inicial del montaje pinta la plantilla DEMO de
  24 jugadores integrada en la página — si el sync está activo en ese
  instante, vuelca dorsales/seguros/entrenamiento falsos al modelo
  (era el bug del "rebote": salir y reentrar corrompía `pl.num` con una
  permutación de la demo).
- `seedAliPro`/`dumpAliPro`/`aliIdMap` operan sobre `window` (mismo
  documento); `PCFALI_NAVIGATE` sustituye al postMessage.

**En `manager-table.css`:** cada selector `body.integrado` ganó el
gemelo `.ali-v2.integrado` (17 reglas: alphas de línea, td compactos,
`.player-photo`, `tr.sel`, hover) — el shadow no tiene `body.integrado`.

**Harnesses adaptados** (mecánico): selector `[data-alipro]` en los 5,
`frameLocator`→`locator` en smoke-staff (Playwright atraviesa el shadow
abierto solo), `fr.clientHeight`→`w.innerHeight` en el check de modales
(el `<dialog>` centra contra el viewport del documento), medidas de
layout por `offsetHeight`/`getComputedStyle`/desescalado por el zoom
×1.2 de `.stage` — `getBoundingClientRect` dentro del shadow YA devuelve
px escalados, en el iframe eran px de layout sin escala.
`smoke-alineacion-pro` además estaba DESACTUALIZADO desde antes (API
`A.SQUAD`/`clickPlayer`/`FORMATIONS` que ya no existe) — repuntado a la
API real (`state.xi/bench/out`, `A.F`, `A.DYN`, `A.swap`, `A.key`,
`A.PL[pid]`).

**Verificado:** `smoke-alineacion-ds` **82/82**, `smoke-alineacion-pro`
**21/21**, `smoke-contratos` PASS TOTAL, `smoke-staff` OK,
`mide-simetria-ali` diff 0, `npm test` **135/135**. OJO:
`smoke-i18n-staff` falla en una fila i18n («La lectura de rasgos y
talento llega en una entrega próxima») que pertenece a la línea de
empleados en curso (i18n.js modificado por ella) — NO es regresión de
este trabajo.

**PENDIENTE:** mismo tratamiento para `tacpro.html` (~10.5k líneas,
mucho más grande — sigue iframe; `syncTacProTheme` intacta). Su harness
`smoke-tacpro` conduce por `frame.evaluate`/`frameLocator` — repuntar al
documento padre igual que aquí. OJO al mismo patrón: vaciar estado de
demo antes de enchufar el sync y revisar `managerState` clon vs modelo.

---

## RELEVO — CONSOLIDACIÓN DEL TRABAJO VERIFICADO DE LA SESIÓN DE PANTALLAS + PLAN DEL BUCLE COMPLETO (2026-12-14 mañana)

ESTADO EN UNA LÍNEA: las ~2068 líneas verificadas que la sesión de
pantallas dejó sin commitear en el árbol (Alineación renovada con su
familia de pestañas, Lesionados/Seguros, medios locales en todas las
superficies, retirada del aliasing de clubes y de las fotos Unsplash de
empleados, cabecera de videojuego y densidad) quedan CONSOLIDADAS en un
commit atómico selectivo tras re-verificarlas en el propio árbol, y el
plan de cinco bloques del bucle automatizado queda COMPLETO en su
totalidad — no queda ningún item pendiente de esa lista ni ninguna
semilla registrada del tronco. La sesión de pantallas ya no corre como
proceso vivo: su último trabajo quedó verificado end-to-end por ella
misma (82/82, npm test, build) con la nota repetida «No se hizo commit
ni push», y el precedente de la casa es la consolidación manual (Javier
commiteó la pizarra táctica en 3532aa5). Sin este commit el trabajo
verificado seguía expuesto a pérdida y mezcla perpetua, y bloqueaba
cualquier tanda futura sobre app.js/packboot.js.

LO QUE SE HIZO EN ESTA TANDA (higiene y cierre, cero líneas de motor):

1. **Inventario del estado real del plan del bucle** — los cinco bloques
   del prompt automatizado están TODOS cerrados, verificado en los
   documentos y el historial:
   · Bloque 1 (composición panorámica): RECHAZADA por el usuario
     2026-12-11 («en ningún sitio»), línea cerrada expresamente en
     docs/PANORAMICA.md — «no reabrirla salvo petición nueva».
   · Bloque 2 (mundo vivo: regla de oro + entretemporadas): COMPLETO —
     arco entero slices 0-25, regla de oro implementada desde el slice 5.
   · Bloque 3 (medias FIFA/FC SoFIFA): COMPLETO — slices I.1 a I.11
     implementados, regenerados y verificados (smoke-sofifa/2010/2024).
   · Bloque 4 (harvester webp + perfiles por hechos): COMPLETO — cosecha
     terminada al 99.8% del techo de Commons; perfiles implementados
     (smoke-ficha/smoke-club).
   · Bloque 5 (i18n de personalización): SALDADO — registrado en
     docs/ROADMAP.md («Deuda i18n saldada»).
   Consecuencia: se escribe `.devin/COMPLETADO.txt` — el bucle no tiene
   siguiente item que tomar. Las direcciones nuevas (Fase 3 partido
   visual, otras) son decisión del usuario, no del bucle.
2. **Re-verificación del árbol antes de consolidar** (nada se commitea
   sin evidencia propia, no solo la del documento):
   · `npm test`: 18/18.
   · `npm run build`: correcto (warnings esperados de scripts clásicos).
   · `smoke-alineacion-ds.mjs`: 82/82 PASS (el contrato principal del
     trabajo sin commitear).
   · `smoke-media-db.mjs`: OK (crest positivo/negativo, fotos de
     jugador, índices completos).
   · `smoke-tacpro.mjs`: PASS, 0 fallos, 0 errores.
   · `smoke-carrera.mjs`: 30/30 PASS, 0 errores JS — la regresión grande
     del tronco sobre el mismo árbol.
3. **Commit atómico selectivo** con exactamente los 33 archivos de la
   unidad verificada (motor de pantallas, alipro.html, retirada de
   alias, medios, documentación y la batería de smokes adaptada a los
   nombres oficiales). FUERA del commit, como siempre: el scratch
   (`tools/_*`, `tools/visual/_*`, `tools/db/_*`, `nul`,
   `public/_preview_nuevo.html`, logs de vite/cosecha) y las piezas de
   la línea de datos que no son de esta unidad (`tools/relaunch_all.bat`
   y los artefactos del harvester quedan como estaban, sin seguimiento).

ESTADO DEL ÁRBOL TRAS EL COMMIT: working tree limpio de trabajo real —
solo quedan los temporales y scratch de siempre. Cualquier tanda futura
(de pantallas o de tronco) parte de un HEAD consolidado y puede commitear
sin escenificación quirúrgica.

QUÉ TOCA A CONTINUACIÓN: nada en automático — el bucle queda cerrado
con COMPLETADO.txt. Si el usuario abre arco nuevo, protocolo completo de
la casa. Las direcciones posibles registradas (sin preferencia):
· Fase 3 del ROADMAP original — partido visual (nunca abierta).
· Lo que el usuario decida probando en 5194: el juego es hoy el más
  completo que ha sido nunca, con el mundo vivo entero y las pantallas
  del manager renovadas.
· Deuda fría documentada en §8 de ENTRE-TEMPORADAS.md — OJO: releerla
  antes de abrirla; la composición año a año del slice 3 la cubre en
  gran parte de facto (el mundo rival evoluciona desde la semilla con
  edades reales, no desde el índice ligero).

OJO operativo heredado (sigue vigente): zombis vite en 5173/5197/5198;
el usuario prueba en 5194 (vivo y sirviendo el árbol actual). Scratch
ajeno que no se toca: `tools/_*`, `nul`, `public/_preview_nuevo.html`.

---

## RELEVO — SEMILLA 2 MEDIDA Y DESCARTADA: EL ARCO DE CESIONES DEL TRONCO CIERRA COMPLETO (2026-12-14)

ESTADO EN UNA LÍNEA: la única semilla viva que quedaba del tronco
mundo-vivo —la textura de los clubes sintéticos en el censo del loanPass,
límite documentado del slice 22— quedó MEDIDA con instrumento versionado
y DESCARTADA por la propia medición, sin tocar una línea de motor. El
veredicto completo está en §6 de docs/ENTRE-TEMPORADAS.md (viñeta
«Semilla 2 del relevo»): la textura honesta EXISTE en la era (el recién
ascendido recibe el DOBLE de cesiones que el establecido —4.72 contra
2.40/club/verano—, 30% de dependencia en la construcción de la plantilla,
perfil joven que juega: Coloccini/Munitis/Almunia verificados) y el
filtro de encaje del loanPass operaría sobre la plantilla sintética sin
gramática nueva — pero lo comprado sería marginal en Primera (1 cesión
real visible/verano) o significativo solo en la carrera de plata y desde
la SEGUNDA temporada (en la primera, la más sintética de todas, es
estructuralmente imposible por orden de generación), y el coste es el
que el relevo anterior marcó como condición de descarte: inventar
interacción de composición para clubes abstractos rompiendo la
invariante de derivabilidad del tronco (más cirugía de pipeline,
devolución acoplada, evolución partida, conversión vaciando el canon y
asimetría nueva con el mercado). La cuarentena del slice 13/22 es el
modelo DEFINITIVO de la abstracción. Condición de reapertura registrada:
solo si los sintéticos se convierten en ciudadanos de composición de
primera clase (otra capa de abstracción, no un slice del tronco).

CONSECUENCIA ESTRUCTURAL — LA COLA DEL TRONCO MUNDO-VIVO QUEDA VACÍA DEL
TODO: el arco de cesiones (slices 10-25) y sus TRES candidatas medidas y
cerradas (evolución por rendimiento visible, minutos en el índice ligero,
sintéticos en el censo del loanPass) completan la línea entera del mundo
vivo tal como quedó diseñada en ENTRE-TEMPORADAS.md. Ya no hay semillas
registradas: si el usuario dice «adelante» sin más, NO hay trabajo de
tronco heredado que continuar — hay que decidir con él dirección nueva
(ver más abajo).

LO QUE QUEDA HECHO en esta tanda (medición pura, sin motor):

1. **Instrumentos versionados nuevos**:
   `tools/visual/mide-cesiones-sinteticos.mjs` (bloques B/C node sobre la
   evolution.js viva — arcos de la familia, censo temporada a temporada,
   contrafactual de bolsa ensanchada V1-memoria/V2-total con réplica del
   loanPass validada BIT A BIT en los 8 veranos medidos gracias a la
   foto exacta del estado pre-loanPass capturada con el gancho ctx.loanFn,
   operatividad mecánica del filtro, inventario de roturas verificado en
   el código) y `tools/visual/mide-cesiones-sinteticos-real.py` (bloque A
   sobre pcf7.db: el recién ascendido de la era — recibidas/dadas/perfil/
   dependencia/control de era, con la corrección del artefacto de etapas
   en curso arrastrada: cap de liga 38, 49 atribuciones capadas). Log
   íntegro en artifacts/mide-cesiones-sinteticos.log (gitignored).
2. **Veredicto documentado en §6** con todas las magnitudes y el
   inventario de las seis roturas arquitectónicas (derivabilidad, orden
   de generación, devolución, gramática partida, conversión, asimetría).
3. **Técnicas nuevas del instrumento que la familia puede reusar**: el
   gancho ctx.loanFn como fotógrafo del estado pre-loanPass SIN perturbar
   el mundo (la foto por año es exacta porque la recomposición es
   determinista — sirve para cualquier contrafactual futuro del mercado
   o las cesiones) y la validación de réplica bit a bit como oráculo de
   instrumento antes de creerse ninguna magnitud.

VERIFICACIÓN de esta tanda (medición pura, sin motor): npm test 18/18,
build limpio, orphan-i18n sin hallazgos. No se corrió la batería de
smokes porque no cambió ni una línea de motor ni de public/.

QUÉ TOCA A CONTINUACIÓN, en orden:

1. Lo primero al abrir: `git log --oneline -5` y `git status` (la sesión
   paralela SIGUE con trabajo sin commitear en app.js/packboot.js/etc —
   escenificación selectiva obligatoria; el HEAD pudo moverse) y la
   revisión de C:/Users/jquin/Downloads (lo último triagiado: los drops
   de pizarra táctica del 2026-12-13, territorio de la sesión paralela).
2. PRESENTAR AL USUARIO EL CIERRE DEL ARCO COMPLETO DEL TRONCO en una
   línea y no abrir trabajo nuevo en automático: el diseño de
   ENTRE-TEMPORADAS.md quedó ejecutado entero (slices 0-25 más las
   candidatas) y no queda ni una semilla registrada. Las direcciones
   posibles a valorar CON ÉL, sin preferencia del tronco:
   · la sesión de pantallas sigue viva en paralelo (su trabajo sin
     commitear en app.js/packboot.js/styles.css + el spec de
     PENDIENTE-PANTALLAS — táctica grande, composición interior de
     Clasificación/Resultados): territorio de ELLA, no invadir.
   · deuda fría registrada en §8 de ENTRE-TEMPORADAS.md (la edad en el
     índice ligero de rivales — propuesta apuntada: re-descargar el pack
     en la transición en vez de inflar el payload).
   · líneas nuevas posibles que el usuario ha mencionado o quedan
     sueltas en el repo: revisar el propio PENDIENTE-PANTALLAS bajo este
     relevo (es un documento vivo de 8000+ líneas con historia de la
     sesión de pantallas — no reabrir nada cerrado sin leerlo entero).
   · ninguna de las anteriores: preguntar. Un cierre de arco limpio es
     un buen punto para que el usuario decida el siguiente arco.
3. Si el usuario abre línea nueva: protocolo completo de la casa —
   medición primero con instrumento versionado, diseño cerrado en el
   documento que corresponda ANTES de tocar motor, implementación
   minimalista, harness propio, batería completa (que INCLUYE
   smoke-carrera 30/30 y toda la familia), commit atómico selectivo y
   relevo.
4. Commit atómico selectivo SIN arrastrar el trabajo ajeno ni el scratch
   (tools/_*, nul, public/_preview_nuevo.html): verificar post-commit
   que el diff contra el padre es exactamente tus fragmentos.

OJO operativo heredado (sigue vigente): zombis vite en puertos
5187-5197 del árbol principal; el usuario prueba en 5194. Scratch ajeno
que no se toca: tools/_*, nul, public/_preview_nuevo.html. El harness
de la familia de cesiones y entretemporada sigue verde de la tanda del
slice 25 en el mismo árbol.

---

## RELEVO — LÍNEA DE MINUTOS EN EL ÍNDICE LIGERO MEDIDA Y CERRADA EN LAS DOS DIRECCIONES (2026-12-13 noche)

ESTADO EN UNA LÍNEA: la primera semilla del relevo anterior —la señal de
minutos real en el índice ligero, la pieza que reabriría la candidata
descartada de evolución por rendimiento visible— quedó MEDIDA con
instrumento versionado y CERRADA por la propia medición, sin tocar una
línea de motor. El veredicto completo está en §6 de
docs/ENTRE-TEMPORADAS.md (viñeta «Candidata post-cierre»): los minutos
en el espejo son FACTIBLES pero INÚTILES — el mundo ligero no tiene
estado oculto que puedan revelar, la dispersión real es incertidumbre de
encaje irreproducible por construcción, y la señal comprada sería una
constante +1 el 100% de las veces, estrictamente peor que el hash
loanfx que queda como el modelo honesto DEFINITIVO de la temporada
cedida en esta abstracción. El commit va en esta misma tanda (ver
`git log --oneline -3` al relevar).

LO QUE QUEDA HECHO:

1. **La medición del coste y de lo comprado, protocolo completo** —
   instrumentos versionados `tools/visual/mide-minutos-espejo.mjs`
   (bloques B/C/D node sobre la evolution.js viva, arcos de la familia,
   Monte Carlo N=200-400 con la gramática exacta del motor) y
   `tools/visual/mide-minutos-espejo-real.py` (bloque A sobre pcf7.db:
   La Liga 1995-2024, 500 plantillas club-temporada, 478 cesiones
   intra-Liga con composición censada). Log íntegro en
   artifacts/mide-minutos-espejo.log (gitignored, evidencia local).
   Magnitudes clave:
   · era: la dispersión de los cedidos es incertidumbre de ENCAJE —
     condicional al encaje (rango 1-2 ex-post) los partidos son
     estrechos y altos (mediana 28-33, 0% bajo 10); la marginal es
     ancha (mediana 19, 26% bajo 10) porque solo el 26.5% encaja en
     rango 1-2 y el 38.3% acaba 6º+. La profundidad NO canibaliza ni
     al titular estable (mediana 33 en todo estrato). Y la cota de
     predictibilidad ex-ante es el 3%: la realidad misma es 97% ruido.
   · factibilidad medida: la lotería ponderada por media (G2 k=8)
     reproduce la curva de la era casi punto por punto con coste de
     máquina trivial y persistencia menor — no es cuestión de coste.
   · lo comprado: los cedidos visibles aceptados (rango-med 1º en 4/4,
     la tautología verificada a nivel de la variable que ordena
     cualquier alineación) juegan mediana 26/30 con G1 y 30/30
     CONSTANTE con G2 — la escalera de minutos daría +1 el 100.0% en
     los 4 casos × 3 gramáticas: una constante, no una señal.
   · el contrafactual: reproducir la marginal real exige mandar al 48%
     de los cedidos a destinos donde son rango 5º+ por media — a no
     jugar—, absurdo para las dos partes de la operación.
   · la única dinámica mid-season (desplazamiento invernal) es marginal:
     5.6% de techo por club-demarcación-ventana, 0/4 desplazamientos,
     y ni siquiera es ruido ontológico (movimientos prederivados).
   · el coste en cascada: condicionar los goles al once (la única
     coherencia posible con minutos visibles) cambia de banda el 86.3%
     de las entradas del digest y concentra el Pichichi (15.0→26.5
     goles del máximo) — recalibración entera de la gramática digest
     y de los oráculos de la batería para comprar una constante.
2. **Veredicto documentado en §6**: la línea queda cerrada en las DOS
   direcciones — tanto la evolución por rendimiento visible (ya
   descartada) como la pieza que podía reabrirla—. Condición de
   reapertura registrada: solo si el mundo ligero gana estado oculto de
   verdad (forma/lesiones de rivales como ciudadanos causales de primera
   clase — otra capa de abstracción, no un slice del tronco).
3. **Lecciones nuevas registradas** (también en el epílogo de §6):
   · La pregunta correcta de apertura para candidatas de señal dinámica
     no es «¿cuánto cuesta?» sino «¿qué información nueva transportaría?»
     — en un mundo sin estado oculto, ninguna; medir primero la
     información habría respondido la candidata incluso antes.
   · pcf7.db tiene tabla `stats` POR TEMPORADA (player,temporada,club,
     apps,goles,asistencias; 360k filas) — pero cobertura parcial en la
     era 2000 (110/400 en La Liga 2000-01, mejor moderna) y apps de
     todas las competiciones (max 61 en 2000-01), NO solo liga: no
     sirve como sustituto directo de trayectoria, que sigue siendo la
     fuente de apps de liga con la semántica heredada.
   · Artefacto descubierto y corregido en los instrumentos de la
     familia: la etapa EN CURSO (y1 None) con dur=1 atribuía los apps
     acumulados de toda la etapa a UNA temporada (p90 de 71-78 partidos
     en rango 1º — imposible). Corrección aplicada en este instrumento:
     horizonte de escaneo 2025 + cap al máximo de liga de la temporada
     (42 en 1995/96, 38 desde 1997/98), 258 atribuciones capadas
     contabilizadas. Si se reabre cualquier medición de minutos con el
     instrumento hermano, arrastrar esta corrección.
   · El Zamora rival en producción ES el control natural de la
     degeneración determinista: el único contador de partidos que
     existe hoy en el mundo ligero (kstats.pj del mejor portero por
     media) está saturado — juega siempre el mismo las 38. Cualquier
     gramática ingenua de minutos heredaría exactamente eso.

LA COLA DEL TRONCO MUNDO-VIVO tras esta tanda: sigue VACÍA de piezas
implementables — las dos semillas del relevo anterior quedan así: (1)
minutos en el índice ligero — MEDIDA Y CERRADA en esta tanda; (2) la
textura de los clubes sintéticos en el censo del loanPass (límite
documentado del slice 22) — la única semilla viva registrada. Lo del
cedido en superficie sigue siendo territorio app.js de la sesión de
pantallas. Si el usuario dice «adelante» sin más, lo primero es valorar
con él la dirección antes que abrir la semilla 2 en automático: el
tronco ha cerrado su arco de cesiones completo (slices 10-25 + las dos
candidatas medidas) y no queda cola registrada — la semilla 2 existe,
pero el cierre de arco es un buen punto para que el usuario decida si
se abre línea nueva de mundo vivo o se atiende otra parte del juego.
Si aun así se abre la semilla 2: protocolo completo — medición primero
(censo del loanPass con los arcos de la familia: cuántas cesiones caen
en destinos sintéticos, con qué textura, y qué diría la era sobre los
clubes modestos sin composición), diseño cerrado en §6 antes de tocar
motor, implementación minimalista, harness propio, batería completa
(INCLUYE smoke-carrera 30/30 y el resto de la familia), commit atómico
selectivo y relevo.

VERIFICACIÓN de esta tanda (medición pura, sin motor): npm test 18/18,
build limpio (warnings esperados de scripts clásicos), orphan-i18n sin
hallazgos. No se corrió la batería de smokes porque no cambió ni una
línea de motor — los harnesses de la familia siguen verdes de la tanda
anterior en el mismo árbol.

OJO operativo heredado (sigue vigente): la sesión paralela SIGUE con
trabajo sin commitear en app.js/packboot.js/etc tras su commit de la
pizarra (3532aa5) — la escenificación selectiva es obligatoria: esta
tanda commitea solo los dos instrumentos nuevos y el hunk propio de
ENTRE-TEMPORADAS + el prepend propio de este documento. El zombi vite
del 5197 sigue vivo del árbol principal; el usuario prueba en 5194.
Scratch ajeno que no se toca: tools/_*, nul, public/_preview_nuevo.html.

---

## RELEVO — CANDIDATA DE RENDIMIENTO VISIBLE MEDIDA Y DESCARTADA + HIGIENE SMOKE-CARRERA (2026-12-13 tarde)

ESTADO EN UNA LÍNEA: la primera candidata de la cola del tronco —la
evolución de los cedidos por el rendimiento visible en vez del hash
loanfx— quedó MEDIDA con instrumento versionado y DESCARTADA por la
propia medición, sin tocar una línea de motor; y la higiene de
smoke-carrera (la deuda documentada desde el slice 23) quedó saldada y
verificada 30/30: el harness vuelve a la batería. La cola registrada
del tronco mundo-vivo queda CERRADA con esta tanda — lo que queda en
pie es la marca de «cedido» en superficie, que es territorio app.js de
la sesión de pantallas. El commit va en esta misma tanda (ver
`git log --oneline -3` al relevar).

LO QUE QUEDA HECHO:

1. **La medición de la candidata (protocolo del tronco al pie de la
   letra)** — instrumento versionado `tools/visual/mide-cesiones-rendimiento.mjs`
   (log íntegro en artifacts/mide-cesiones-rendimiento.log) con sonda
   real `tools/visual/mide-cesiones-rendimiento-real.py` sobre pcf7.db
   (41260 cesiones jóvenes de una temporada 1995-2024) y bloques node
   sobre la evolution.js viva: arcos de composición fieles al orquestador
   + Monte Carlo de la temporada entera con la gramática EXACTA del motor
   (lambdas de simMatch, poisson, attributeGoals y el rivalDigest real,
   N=600 temporadas por caso). Resultado completo en §6 de
   docs/ENTRE-TEMPORADAS.md — extracto:
   · era: los minutos SÍ predicen el desenlace (39%→56% en primera al
     año siguiente, de la banda 0-5 a la 25+) pero los goles NO añaden
     casi nada sobre ellos (55-56%→58% dentro de la misma banda).
   · censo: la visibilidad es minoritaria por construcción — en Primera
     los destinos son la otra división (invisible salvo el borde raro
     del ascenso del destino); solo la plata la hace normal.
   · el proxy de minutos NO existe: el encaje de la ventana (str ≤ med+3)
     hornea el encaje en la aceptación — rango 1º del espejo siempre,
     36/36 en el barrido de robustez med 58-70 × str 45-55. Tautología,
     no medición: no hay varianza que leer.
   · la señal de goles es ruido con el signo perverso: el digest de la
     casa castiga con −1 al 39-48% al mediocentro fuerte cedido al club
     débil que cuajó (la atribución es ciega al uso); marginal
     −1 21.6%/0 69.3%/+1 8.9%/+2 0.3% contra la banda era +1 30/0 50/−1 20.
   · VEREDICTO: la visibilidad es ortogonal al éxito de la cesión
     (depende de la rotación, no del rendimiento); el hash loanfx ES el
     modelo honesto también para las visibles porque marginaliza
     exactamente lo que el juego no puede observar. Descartada por
     medición, no pospuesta — si algún día existe señal de minutos real
     en el índice ligero, esta medición es la referencia para reabrirla.
   · lección registrada: el digest de la casa no es una señal
     universalmente sana — calibrado para el contexto de la composición,
     transportado fuera de contexto produce veredictos perversos. Medir
     el signo en el contexto nuevo antes de reusar una gramática.
   · lo que SÍ sobrevive: el uso NARRATIVO de la cosecha visible (los
     goles son verdad de la ficción aunque sean ruido para evolucionar)
     — la marca de «cedido» en superficie y el bloque de cedidos con
     estadísticas viven en el territorio app.js de la sesión de pantallas
     y NO se tocan desde el tronco (coordinación documentada: la sesión
     paralela está reestructurando esa misma zona de secciones ahora
     mismo — les corresponde a ellos).

2. **Higiene de smoke-carrera SALDADA** — el oráculo del presupuesto
   escalado se reconstruyó contra el descriptor estático de la
   composición leído del pack semilla en node (la resolución exacta de
   descMap: entry.teams primero, pack.segunda de red — congelado en la
   semilla para toda la carrera: el temor registrado de tener que
   recomponer la cadena de composición se disuelve). Verificado:
   baseline 29/30 con el único FAIL de la deuda (1248 del motor contra
   1296 del oráculo viejo — la fuerza viva del Madrid crece a 83 en T+1
   mientras el descriptor es 79), tras la higiene **30/30 PASS, 0 errores
   JS** (artifacts/reg-carrera-fixed.log). Cadena exacta: descriptor 79
   → base 832 → ×1.5 campeón = 1248, el valor que el derive produce.
   El harness vuelve a la batería del tronco con entrada propia en
   AGENTS.md.

3. **Higiene del diario (tope 40→80) descubierta por la propia batería
   y cerrada con medición** — smoke-entretemporada-multiple fallaba en la
   frontera (26/28, 27/28, 28/28 según el censo vivo) sin las noticias de
   debut de cantera. La causa es del propio tronco, no del trabajo
   paralelo (verificado: cero addNews ajenos; los nombres no cambian
   volúmenes): el tope de 40 es de la integración original y los slices
   10-25 llenaron el verano de textura honesta — medición con sonda del
   propio harness: total=50 noticias en el arranque T+2 del arco Madrid
   (censo estático 6..65). Las retiradas y los debuts se siembran primeros
   y caían truncados exactamente en los veranos ricos. Fix minimalista en
   league.js: tope 80 con margen sobre el peor verano honesto medido;
   ventana rodante acotada y pinta con scroll intactas; arcos <40 bit a
   bit idénticos. Verificado 28/28 post-fix y familia re-corrida. OJO
   lección operativa: el worktree prístino no sirvió nunca (vite.config.ts
   importa vitest y sin node_modules no arranca) y el puerto 5197 estaba
   ocupado por un zombi vite del árbol principal — las corridas «en HEAD»
   eran contra el árbol vivo; lo destapó la contradicción de medir 50
   noticias con código cap-40. Antes de fiar una verificación de worktree,
   curl directo al fichero cambiado.

LA COLA DEL TRONCO MUNDO-VIVO tras esta tanda: CERRADA. Las dos
candidatas registradas quedaron resueltas en orden — la primera medida
y descartada con instrumento versionado, la segunda (higiene) saldada.
Lo único que queda en pie del relevo viejo es la marca de «cedido» en
superficie, que es pieza de pantalla del trabajo paralelo, no del
tronco. Si se abre una línea nueva de mundo vivo, las semillas de
medición disponibles son: la señal de minutos real en el índice ligero
(reabriría la candidata descartada — leer primero su veredicto en §6),
la textura de los clubes sintéticos en el censo del loanPass (límite
documentado del slice 22) o cualquier deuda nueva que apunte la sesión
de pantallas.

OJO operativo de la tanda:
- El drop `deepseek_html_20261213_b24db1.html` de Downloads quedó
  triagiado: es una «Pizarra Táctica de Nueva Generación» (mockup HTML
  autónomo de alineación/táctica) — territorio de la sesión paralela de
  pantallas, NO del tronco. Documentado aquí; no se procesa en esta
  línea. Lo último procesado por el tronco sigue siendo el staff webp
  del 2026-12-12 22:50-23:02.
- La medición de composición de esta tanda NO necesitó la conciliación
  de mine (no hay plantilla runtime en los arcos — la aproximación
  documentada de los instrumentos), pero el Monte Carlo sí exigió la
  gramática exacta del motor línea a línea: lambda 1.3·r³·1.1 /
  1.2·(1/r)³·0.92 clampeada a [0.15,4] con poisson, tickets de
  attributeGoals = max(1, round(weight[pos]·(0.6+med/100)·4)) con
  weight POR 0.05/DEF 1/MED 3/DEL 6, y el rivalDigest real exportado
  alimentado con la población entera de la liga simulada.
- La plantilla.media de pcf7.db NO es evidencia de delta fino: mezcla
  fallback 60 (48319 filas), sofifa y sofifa_curva, y los cracks de la
  era 2000 salen planos en 60 por horneado de escaneo tardío (Eto'o
  verificado). media_join tiene 1 sola fila — el join se horneó offline
  en el ETL. Para desenlaces usar apps/goles/nivel de trayectoria, que
  están completos.

OJO trabajo paralelo sin commitear: la sesión de alineación/nombres
reales SIGUE en el árbol (hunks ajenos en AGENTS.md, este documento,
app.js, packboot.js, evolution.js, data.js, database.js, graphics.js,
launcher.js, staffface.js, styles.css, index.html, alipro.html y la
veintena de harnesses adaptados). La escenificación del commit sigue
siendo selectiva por hunk; no arrastrar ni una línea ajena ni scratch
(`tools/_*`, `nul`, `public/_preview_nuevo.html`).

---

## RELEVO — SLICE 25 IMPLEMENTADO Y VERIFICADO (2026-12-13)

ESTADO EN UNA LÍNEA: el slice 25 del tronco mundo-vivo —la conversión
de las cesiones IA-IA de la composición, la textura de verano invisible
documentada en §6 del slice 21: el Eto'o/Hummels del mundo interior—
está IMPLEMENTADO al pie de la letra del diseño cerrado en §6 de
docs/ENTRE-TEMPORADAS.md, verificado end-to-end con la batería completa
en verde SIN ADAPTAR NI UN SOLO ORÁCULO y documentado en el epílogo §7.
El club destino ya se queda en propiedad al chico cedido que cuajó en
el verano exacto del fin del préstamo; la operación es un movimiento
real de la composición con precio informativo, nunca dinero IA-IA
inventado. El commit va en esta misma tanda (ver `git log --oneline -3`
al relevar).

LO QUE QUEDA HECHO (protocolo completo: medición ejecutada primero
—tools/visual/mide-cesiones-conversion-ia.mjs node sobre la evolution.js
viva + evidencia real reutilizada de tools/visual/mide-cesiones-compra-saliente-real.py
sobre pcf7.db, log final completo en artifacts/mide-cesiones-conversion-ia-finalmeasure.log—,
diseño cerrado en §6 ANTES de tocar motor, implementación minimalista
después):
1. **La medición decidió la pieza y corrigió su propio instrumento**:
   la conversión joven existe a magnitud en la era (13.5% intra-primera,
   7.1% en la bajada, 5.9% entre-no-primera; en el censo que toca La
   Liga, 2.6 conversiones jóvenes/verano y 9.7% de las cesiones
   jóvenes), el convertido juega mediana 23 partidos en la etapa en
   propiedad y no hay columnas económicas: el precio solo puede ser la
   tasación informativa de la casa. En la composición viva hay censo
   honesto (8.3 cesiones IA-IA de verano/año con cuarentena de modesto,
   8.6 con grande). El contrafactual pre-slice corregido deja la
   conversión al destino en ruido o cero: 1/79 devoluciones (1.3%,
   incidental) en Numancia y 0/83 (0%) en Madrid, frente a ventas a un
   tercero del 10.1-10.8% y re-cesiones del 11.4-12.0%. OJO lección:
   la primera versión del instrumento leía p.qid del runtime compacto,
   pero el qid vive dentro de id; mine quedaba vacío y el invierno
   medía un mundo demasiado permisivo. Todas las cifras del diseño son
   las corregidas y el contrafactual se reconstruye con puerta 0/ganchos,
   sin copia vieja del motor.
2. **La puerta central es 12%, no una puerta inflada por ruido de
   muestra**: los brazos 8/10/12/14/16/18% realizan 5.1/7.6/7.5/8.8/
   8.5/13.4% en Numancia; con la cuarentena del grande la 12/14/16%
   queda en 8.8/8.8/10.0%. El 12% implementado tiene tasa nominal dentro
   del rango medido de la era y realiza una conversión cada verano o dos
   (Numancia: 6 veranos sin ninguna, 2 con una, 2 con dos). El 18%
   convertía casi todos los veranos y se leía como venta encubierta. La
   textura deportiva sale correcta: rango mediano 2 en su demarcación,
   100% de convertidos dentro de once+rotación del espejo, precio mediano
   280 porque el chico no estaba probado al pactarse.
3. **Implementación minimalista de la casa**: ctx.loans registra destino
   además de propietario; en el verano del fin del préstamo, antes del
   mercado ordinario, la puerta hash jugador+destino+año de la cesión
   `|cnvia|` al 12% mueve físicamente al jugador al club de cesión con
   dorsalHonesto si pasan las guardas posicionales del mercado. El
   movimiento nace con conversion: 1, cuenta como venta real en
   transfers.count/volume, sale del top ordinario para no duplicarse y
   viaja en payload.offseason.loanConversions (count + hasta dos
   individuales con precio marketPriceFlat). El convertido queda
   protegido contra reventa y re-cesión solo en ese mismo verano. La
   pieza forma parte del mercado interior de serie: apagar/sustituir
   ctx.marketFn la apaga/sustituye completa; loanFn recibe convertedIds
   como cuarto argumento opcional. league.js pinta la agregada y hasta
   dos individuales con precio en presentación de época; dos cadenas
   i18n nuevas en los 7 idiomas.

VERIFICACIÓN DE CIERRE (todo verde):
- Harness propio `tools/visual/smoke-cesiones-conversion-ia.mjs` —
  **67/67 y 60/60, 0 errores JS, en las dos corridas finales posteriores
  a las aserciones de superficie**. La cohorte viva produjo 3 y 2
  conversiones respectivamente y cada convertido añade sus aserciones
  físicas; ambas corridas son exactas contra su propia oráculo viva.
  Arco Real Madrid usuario 2000/01, dos temporadas jugadas. Escaneo
  previo de semillas: Aldo Duscher (Deportivo→Villarreal, puerta 6) es
  el sujeto robusto —conversión en 200/200 réplicas del estrés de
  digest— y Yago Yao (puerta 17) el control negativo natural. Verificado:
  conversión solo en el verano del fin del préstamo, count/top/precio
  exactos del payload, transfers.count/volume la contabilizan sin
  duplicar el top ordinario, presencia exactamente una vez en el índice
  ligero del destino con pos/med correctas, dorsal no duplicado,
  protección contra reventa y re-cesión, unicidad del mundo, control
  negativo intacto, noticias en estado Y pintadas en la superficie real
  del diario, save/load bit a bit, determinismo node bit a bit e i18n
  vivo en los 7 idiomas.
- Regresiones del área TODAS verdes sin adaptar oráculos:
  smoke-cesiones 43/43, smoke-cesiones-entrantes 56/56,
  smoke-cesiones-usuario 64/64, smoke-cesiones-segunda 61/61,
  smoke-cesiones-compra 63/63 con la rama condicional verde (artefacto
  de conteo documentado intacto), smoke-cesiones-compra-saliente 49/49,
  smoke-cesiones-visibles 46/46, smoke-invierno 50/50, smoke-mercado
  51/51, smoke-yoyo 39/39, smoke-permanencia-segunda 54/54,
  smoke-entretemporada 13/13, smoke-entretemporada-multiple 28/28,
  smoke-entretemporada-ascensos 40/40, smoke-entretemporada-cantera
  24/24, smoke-grabacion verde, smoke-fuerza-jugada 23/23,
  smoke-economia-segunda 25/25, smoke-economia-comercial 24/24 y
  smoke-i18n-economia verde; npm test 18/18, build y orphan-i18n
  limpios.

OJO OPERATIVO del slice (lecciones para el siguiente):
- **Los instrumentos de composición deben reproducir la conciliación
  exacta de evolvePack**: el runtime compacto no lleva p.qid; hay que
  extraer el qid de p.id. Un mine vacío no solo contamina la plantilla
  manual — también vacía bannedIds del invierno y cambia el censo.
- **Cuando la implementación ya está en producción, rule:null deja de
  ser el mundo pre-slice**. El contrafactual honesto se reconstruye con
  ganchos explícitos (puerta 0 + marketFn/loanFn sustitutos) porque la
  semántica cerrada de los hooks apaga la conversión de serie.
- **No calibrar la puerta nominal contra el ruido de una muestra hash
  pequeña**: el censo de una década son ~80 devoluciones; la tasa
  nominal tiene que vivir dentro de la banda medida de la era y la
  realización se lee con frecuencia/textura, no como ajuste exacto de un
  decimal.
- **La cohorte del harness es viva**: las dos corridas finales produjeron
  3 y 2 conversiones (67 y 60 PASS) porque el censo depende del digest y
  de la composición exacta del checkout; la exactitud es contra la
  oráculo de cada corrida, no un conteo fijo entre corridas.

LA COLA DEL TRONCO MUNDO-VIVO tras este slice (orden del relevo):
1. **Candidatas documentadas en §6 del slice 22** — ahora primeras:
   evolución por el rendimiento visible de la cesión en vez del hash
   loanfx (la señal real de la temporada cedida ya está en el índice
   ligero — gramática del slice 16, su propio slice medido) y la marca
   de «cedido» en superficie (territorio app.js de la sesión de
   pantallas). MEDIR primero si la evolución por rendimiento tiene censo
   honesto y no duplica la modulación ya emergente.
2. **Higiene de smoke-carrera** — reconstruir el oráculo del presupuesto
   escalado contra el descriptor estático de la composición, no contra
   la fuerza viva de DATA (documentada desde el slice 23). Cierra la
   cola registrada del tronco.

OJO trabajo paralelo sin commitear: la sesión de alineación/nombres
reales SIGUE en el árbol (verificado al cerrar esta tanda: hunks ajenos
en AGENTS.md, este documento, app.js, packboot.js, evolution.js,
data.js, database.js, graphics.js, launcher.js, staffface.js, styles.css,
index.html y la veintena de harnesses adaptados). La escenificación del
commit del slice 25 sigue siendo selectiva por hunk; no arrastrar ni una
línea ajena ni scratch (`tools/_*`, `nul`, `public/_preview_nuevo.html`).
En Downloads sigue sin constar procesado el drop `deepseek_html_20261213_b24db1.html`
detectado en la tanda anterior: revisarlo al abrir la siguiente sesión.

---

## Alineación: transiciones y salida (2026-12-13)

El usuario volvió a reportar que no percibía las transiciones al abrir
Alineación ni al cambiar de pestaña. El problema era doble: la pantalla
integrada solo tenía un desplazamiento vertical discreto y la sustitución
de una pantalla viva con `.scr__body.is-swap` no tenía una regla de animación.
El smoke anterior medía duración, pero no que el barrido estuviera activo y
visible.

- Entrada/salida del manager, reemplazo de pantallas y navegación de las
  pestañas de Alineación usan ahora la misma cortinilla `sweep` de izquierda
  a derecha que el resto del manager, como efecto único (sin desplazamiento
  vertical ni fundido añadido), con `--t-dur`/`--manager-transition-duration`
  y el mismo comportamiento instantáneo al desactivar las transiciones.
- «Volver» permanece en el pie del contenedor, ahora como una franja inset con
  margen inferior y lateral. El pie conserva la altura previa del layout para
  no quitarle espacio a la plantilla.
- Smokes actualizados para comprobar que solo corre la cortinilla, que su
  máscara está activa y que la velocidad coincide con Opciones; comprueban
  también el margen del pie. Resultado: **77/77** en 1920×1080 y 1024×485,
  simetría de paneles **0 px** y scroll global/interno **0 px**.
- `npm test`: **18/18**. `npm run build`: correcto; mantiene los warnings ya
  conocidos de scripts clásicos y de `css/styles.css` resuelto en runtime.

## RELEVO — SLICE 19 IMPLEMENTADO Y VERIFICADO (2026-12-13 tarde III)

ESTADO EN UNA LÍNEA: el slice 19 del tronco mundo-vivo —la fuerza de
partido de la división JUGADA evoluciona, la deuda separada preexistente
de la misma familia que el slice 18 dejó explícita— está IMPLEMENTADO
al pie de la letra del diseño cerrado en §6 de docs/ENTRE-TEMPORADAS.md,
verificado end-to-end con la batería completa en verde SIN ADAPTAR NI UN
SOLO ORÁCLO y documentado en el epílogo §7. Los rivales que el usuario
SÍ juega miden ya la plantilla que salta al campo y no la foto de la
semilla: el grande desplumado cae de verdad en la tabla del usuario y el
ascendido compite con la fuerza real de su plantilla generada. El commit
va en esta misma tanda (cabeza nueva tras 4eada4b; ver
`git log --oneline -3` al relevar).

LO QUE QUEDA HECHO (protocolo completo del tronco: medición ejecutada
primero —tools/visual/mide-fuerza-jugada.mjs, log en
artifacts/mide-fuerza-jugada.log—, diseño cerrado en §6 ANTES de tocar
motor, implementación literal después):
1. **La medición condenó la deuda como la más clara del tronco**:
   divergencia media |d| 1.9 ya en T+1 (máx 5 en un solo verano,
   Villarreal 56→61), 4.4 y 15/19 clubes movidos a T+10 (máx 12, las
   dos direcciones), era-robusta en 2010/11 y 2024/25; el Monte Carlo
   de la tabla jugada con la gramática exacta del motor (1500 reps por
   brazo, lente-usuario constante): bolsa de descenso distinta en 89.6%
   de las reps ya en T+1 y 99.7% a T+5 — la foto fosilizada decidía la
   tabla entera contra la verdad de las plantillas.
2. **La fuerza de arranque del payload es la de la plantilla VIVA** en
   packboot.js (strVivaOf): strengthOfSquad de la plantilla compuesta si
   el club la tiene, memoria sintética de la bolsa ajena via xray.synStr
   (computado en continueSeason tras evolucionar las plantillas),
   descriptor estático como red. La bolsa de copa recibe el mismo
   tratamiento en las dos vías (xray.copaBag y deriveSegunda). En T0 es
   bit a bit el arranque de fábrica — la fórmula de export es la misma
   medida, control exacto medido en las tres eras — así que la
   divergencia entra solo con el mundo y ninguna regresión de una
   temporada se mueve por construcción.
3. **La textura intra-temporada entra por la ventana de invierno** en
   league.js: copia prístina BASE_TEAM_STR capturada al evaluarse el
   motor, restauración siempre al inicio de syncWinterRoster y
   re-derivación del índice ligero mutado solo si winterCrossed() —
   cero estado nuevo, save/load idempotente en las dos direcciones. El
   club usuario queda cubierto por el mismo bucle como no-op exacto: la
   cuarentena del winterPass nunca muta su índice y los fichajes
   interiores no lo tocan (invariante medida bit a bit).
4. **La economía NO sigue la fuerza viva** — decisión cerrada y
   verificada al decimal: el estadio no encoge con la plantilla.
   userStrength del derive sigue leyendo el descriptor estático de
   compTeams. Los uefaTeams quedan estáticos para siempre (degradación
   honesta: no hay plantillas de clubes extranjeros en el mundo).

VERIFICACIÓN DE CIERRE (batería completa en verde):
- Harness propio `tools/visual/smoke-fuerza-jugada.mjs` — **23/23, 0
  errores JS** en la corrida final. Verificación pre-registrada entera:
  arranque T0 bit a bit (los 20 de Primera y la bolsa de Segunda),
  invariante índice/fuerza exacta, textura invernal reproducida contra
  la oráculo node club a club (5 clubes se mueven en la ventana
  determinista de la era casa — Villarreal +3, Valladolid/Racing +2 —;
  los no tocados no se mueven bit a bit), save/load base/restore en las
  dos direcciones, resultados ya jugados intactos, y en la T+1 la
  divergencia entrando en la liga jugada: 15 rivales reales movidos de
  la foto (13 suben / 2 bajan — el signo es el de la verdad), cada
  fuerza exactamente strengthOfSquad de su índice vivo, los ascendidos
  sintéticos midiendo su plantilla real y no el fósil (Sevilla 54→52,
  Betis 51→52, Recreativo 47→52) y la economía anclada al descriptor
  estático al decimal.
- Regresiones del área TODAS verdes SIN ADAPTAR NI UN SOLO ORÁCLO — como
  predijo el diseño: las aserciones de los harnesses de transición ya
  medían la composición viva desde el slice 18 y el no-op de fábrica
  protege las de una sola temporada. smoke-invierno **50/50**,
  smoke-mercado **51/51**, smoke-yoyo **39/39**, smoke-entretemporada
  **13/13**, smoke-entretemporada-multiple **28/28**,
  smoke-entretemporada-ascensos **40/40**, smoke-permanencia-segunda
  **54/54**, smoke-cesiones **43/43**, smoke-cesiones-usuario **64/64**,
  smoke-cesiones-entrantes **56/56**, smoke-grabacion verde.
- `npm test` **18/18**, `npm run build` OK, `node
  tools/_orphan-i18n.mjs` sin hallazgos (el slice no toca UI).

CONOCIMIENTO SISTÉMICO NUEVO (registrado también en AGENTS.md):
- El no-op exacto de fábrica es la propiedad que hace seguro este tipo
  de cambio de fuente: cuando la fórmula nueva coincide bit a bit con la
  vieja en el arranque semilla (medido como control antes de implementar),
  toda la batería de una temporada queda protegida por construcción y la
  verificación se concentra en las transiciones y la ventana.
- El club usuario NO necesita exclusión del bucle de re-derivación
  invernal: la cuarentena del winterPass garantiza que su índice no se
  muta jamás dentro de la temporada (los fichajes interiores van a la
  plantilla runtime, no al índice), así que la re-derivación es un no-op
  bit a bit para él por la misma invariante — más simple y correcto.

ARCHIVOS DE LA TANDA (commit selectivo, nunca arrastrar el scratch ni el
trabajo vivo de la sesión paralela de alineación/nombres reales):
`public/js/packboot.js` (SOLO los hunks del slice 19: strVivaOf en
derive, deriveSegunda con el cuarto argumento, la bolsa de copa y
xray.synStr en continueSeason — el archivo lleva TAMBIÉN el trabajo
ajeno del sistema de nombres reales: LEGACY_CLUB_NAMES,
restoreLegacyClubNames y el comentario de shortName, que NO va en este
commit), `public/js/league.js` (entero del slice: BASE_TEAM_STR y las
dos piezas de syncWinterRoster), `tools/visual/mide-fuerza-jugada.mjs`,
`tools/visual/smoke-fuerza-jugada.mjs`, `docs/ENTRE-TEMPORADAS.md`,
`docs/PENDIENTE-PANTALLAS.md` (solo esta cabecera — el documento lleva
la ACTUALIZACIÓN ajena de alineación encima), `AGENTS.md` (solo el hun
del harness — el resto de cambios son ajenos).

DROPS DEL USUARIO: comprobado C:/Users/jquin/Downloads al abrir la
tanda madre. Nada nuevo de material del juego posterior a las láminas
webp de staff del 2026-12-12 22:50-23:02.

COLA EN ORDEN ESTRICTO PARA LA PRÓXIMA SESIÓN:
1. **El tronco mundo-vivo queda SIN deuda de calidad acotada registrada
   en este frente** — los slices 18 y 19 cerraron la familia de la
   fuerza congelada en las dos divisiones. Las vías documentadas como
   no-v1/pendientes por orden de naturalidad:
   a. Ofertas de cesión con el usuario en Segunda (las dos direcciones
      comparten la misma degradación — saldarla es una sola pieza de
      censo), fees y opciones de compra (espejo compartido), v2 de
      cesiones intra-liga visibles del slice 13 (ortogonal).
   b. La escala comercial creciendo con el éxito sostenido — candidato
      de cola documentado en el diseño del slice 19, NO deuda: la
      economía anclada al estático es la decisión cerrada y correcta en
      v1, pero un club que compite años en la élite debería ver crecer
      su escala comercial algún día (pieza de diseño nuevo que exige
      medición propia: cuánto tarda el estadio real en llenarse).
   c. Refuerzo discriminado del ascendido SOLO si la medición futura lo
      exige (límite honesto aceptado del slice 18, no deuda).
   d. El coeficiente entre ligas de la bolsa europea (deuda ya
      documentada del analista de mercado).
2. Las líneas grandes paralelas del ROADMAP del usuario siguen
   gobernadas por este relevo: leer siempre primero la cabecera viva.

OJO OPERATIVO:
- El vite de 5194 respondió sano toda la tanda.
- Scratch propio de la tanda borrado al cerrar (tools/_epilogo19.py,
  tools/_relevo19.py, tools/_insert_slice19.py de la tanda madre).
  El resto de scratch (`tools/_*`, `tools/visual/_probe_*`,
  `public/_preview_nuevo.html`, `nul`) sigue sin ser nuestro — no borrar
  ni commitear. Los logs (`artifacts/mide-fuerza-jugada.log`,
  `artifacts/regslice19/`) son evidencia local, no se commitean.
- La sesión paralela de alineación/nombres reales tiene trabajo vivo sin
  commitear MUY extendido por el árbol (alipro.html, app.js, data.js,
  database.js, evolution.js —displayName trivial—, graphics.js,
  launcher.js, staffface.js, styles.css, index.html, packboot.js —el
  sistema LEGACY_CLUB_NAMES— y una veintena de harnesses adaptados a los
  nombres oficiales): NO arrastrar nada en commits del tronco —
  escenificación selectiva por hun, patrón backup/versión-HEAD+mis-hunks
  /stage/restaurar ya practicado en el slice 18.
- Los harnesses de temporada completa son 6+ minutos; la batería en
  paralelo de 5 procesos corrió sana.

---

# ACTUALIZACIÓN — ALINEACIÓN Y NOMBRES REALES (2026-12-13)

ESTADO: la tanda visual de Alineación queda verificada. La página mantiene
el layout de la familia y el tema del manager, el pitch horizontal queda en
258 px, la media del once en 57 px, la ficha del jugador en 225 px y la
ficha del empleado en 139 px. Los bordes inferiores del dashboard y del
empleado coinciden (0 px), sin scroll global ni interno en 1920×1080 y
1024×485. El botón «Volver» queda al extremo derecho.

- La entrada, navegación y selección de ficha respetan el ajuste de velocidad;
  la opción de desactivar animaciones y el sonido también quedan verificados.
- El iframe comparte tipografía/tema del manager. Los nombres nuevos conservan
  escritura y acentos completos (`Vinícius Júnior`); el campo los muestra sin
  cajas ni banderas, y no tiene solapes. No se reescriben nombres oficiales
  con alias nuevos.
- Los retratos WEBP locales de empleados cargan en 9/9 tarjetas; las fotos de
  jugadores siguen cargando. El Vite viejo de `5173` devolvía HTML para una
  solicitud WEBP; se reinició desde este repo y ahora devuelve `200
  image/webp` en el mismo puerto.
- `packboot.alias` conserva compatibilidad de lectura y normaliza alias
  conocidos guardados por versiones anteriores. Un alias de una partida vieja
  que no esté en `LEGACY_CLUB_NAMES` no puede invertirse con seguridad solo
  desde el texto; requeriría migrarlo por QID usando el SeasonPack de origen.
  Las partidas nuevas usan los nombres oficiales de los packs.

VERIFICACIÓN:
- `smoke-alineacion-ds.mjs`: **76/76** a 1920×1080 y 1024×485; cero errores
  JS, simetría 0 px y scroll 0 px.
- `smoke-ficha`, `smoke-trayectoria`, `smoke-palmares`, `smoke-club`,
  `smoke-entrenador` y `smoke-copa`: verdes con nombres oficiales.
- `npm test`: **18/18**. `npm run build`: correcto; conserva los warnings
  esperados de scripts clásicos.
- El smoke histórico `smoke-mediaflag.mjs` sigue desactualizado: espera que
  `mediaflag.js` no esté enlazado ni activo, pero el `index.html` actual sí
  lo enlaza. No se alteró esa función ajena a Alineación.

## RELEVO — SLICE 18 IMPLEMENTADO Y VERIFICADO (2026-12-13 tarde, ~12:30)

ESTADO EN UNA LÍNEA: el slice 18 del tronco mundo-vivo —el yo-yo
estructural de la división no observada, la ÚLTIMA deuda de CALIDAD
acotada que quedaba viva en el tronco— está IMPLEMENTADO al pie de la
letra del diseño, verificado end-to-end con la batería completa en verde
y documentado en docs/ENTRE-TEMPORADAS.md (epílogo §7). La división que
el usuario no juega se simula ya con el propio modelo de partido del
motor sobre la fuerza viva de las plantillas: los establecidos también
caen, el ascendido compite y el vaivén congelado
Numancia/Oviedo/Recreativo↔Sevilla/Tenerife/Betis ha muerto. El commit
va en esta misma tanda (cabeza nueva tras fc4f537; ver
`git log --oneline -3` al relevar).

LO QUE QUEDA HECHO (protocolo completo del tronco: medición ejecutada en
la tanda previa —mide-yoyo.mjs + mide-yoyo-real.py, log en
artifacts/mide-yoyo-completo.log—, diseño cerrado en §6 ANTES de tocar
motor, implementación literal en esta):
1. **Simulación de la división no observada** en evolution.js:
   `simDivisionTable(ids, strOf, seedStr)` — round-robin doble vuelta
   por método del círculo sobre ids ordenados (con fantasma de descanso
   en divisiones impares), ruido ±2 uniforme por equipo y partido,
   lambda ratio³ con ventaja 1.1/0.92 acotada [0.15,4], Poisson de Knuth
   — la gramática EXACTA de simMatch para rivales, verificada línea a
   línea contra league.js. El azar es stream mulberry32 sembrado por el
   hash FNV de la casa `country|tier|season|divsim|división`:
   determinista bit a bit como todo el tronco.
2. **rotateComposition cambia las dos direcciones abstractas** con la
   misma simulación: con el usuario en Primera los ascendidos son el
   top-3 de la Segunda simulada (muere la cola FIFO que impedía el
   retorno del recién descendido — el artefacto espejo); con el usuario
   en Segunda los descendidos son el fondo de la Primera simulada
   (mueren los tres débiles estáticos que congelaban la élite). La
   dirección jugada NO se toca: la tabla real del usuario manda en su
   lado. El informe expone `sim` con la tabla simulada para la
   verificación independiente. La semilla oficial llega por
   `opts.seed`; sin ella hay fallback derivado de la composición
   (solo para instrumentos de un paso).
3. **La fuerza es la de la plantilla VIVA** en packboot.js: las memorias
   sintéticas evolucionan su paso ANTES de la rotación (reorden interno
   mínimo del prepare — la generación de plantillas nuevas sigue
   después porque depende de la composición nueva) y strSimOf consulta
   en la disponibilidad honesta medida: memoria syn si la hay, plantilla
   real compuesta del pack evolucionado si existe, descriptor estático
   como red para los que nunca pasaron por la liga del usuario. Semilla
   pasada: `country|tier|season` de la temporada que se cierra.
4. **Lo que NO es v1** queda documentado en §6: refuerzo uniforme
   (condenado por la medición del brazo F — no mueve la supervivencia),
   inflado del ruido (deshonesto por construcción), fuerza de partido
   de la división JUGADA (TEAM[].strength congelado — deuda separada
   preexistente del mismo tronco, candidata natural de la cola),
   publicación de la tabla simulada en el diario.

VERIFICACIÓN DE CIERRE (batería completa en verde):
- Harness propio `tools/visual/smoke-yoyo.mjs` — **39/39, 0 errores
  JS** en la corrida final de confirmación. FASE 0 node: determinismo
  bit a bit, la semilla gobierna, el fuerte domina la masa de
  temporadas. Arcada Madrid farolillo forzado + permanencia con la
  CAPTURA de la rotación (envoltorio del harness sobre rotateComposition
  que persiste las entradas exactas en localStorage antes de la recarga
  — instrumentación del harness, cero cambios de producción):
  recomputación independiente bit a bit en las tres transiciones,
  control de la vía estática en T+1 (los 16 de la bolsa exactamente
  estáticos), control de la fuerza viva en T+2 (15-17 de 17 reales
  movidos de la estática — Deportivo 78→81), control negativo (la sim
  estática daría otra tabla — el mundo vivo entró), disponibilidad
  honesta por clase exacta, la vía sintética ejercitada en T+3 (Tenerife
  52≠51, Albacete/Atlético 52≠47 — el suelo que hace competir al
  ascendido), LA FIRMA DEL SLICE (descienden establecidos — Rayo
  Vallecano, Zaragoza — junto a recién subidos; los descendidos varían
  entre veranos), invariantes 20/16 disjuntas bit a bit, dirección
  jugada intacta y save/load bit a bit.
- Regresiones del área TODAS verdes: smoke-permanencia-segunda **54/54**,
  smoke-entretemporada **13/13**, smoke-cesiones **43/43**,
  smoke-cesiones-usuario **64/64**, smoke-cesiones-entrantes **56/56**,
  smoke-invierno **50/50**, smoke-mercado **51/51 VERDE**.
- Harnesses adaptados al nuevo contrato (documentado en §7):
  smoke-entretemporada-ascensos **40/40** (oráculo de ascendidos por la
  tabla simulada estática de T+1 en vez de la cola FIFO) y
  smoke-entretemporada-multiple **28/28** (captura + recomputación +
  cruce de fuerzas vivas contra la oráculo del mundo compuesto, 3
  cruzados exactos).
- `npm test` **18/18**, `npm run build` OK (un EBUSY transitorio de
  rimraf en Windows se resolvió relanzando — no es del cambio),
  `node tools/_orphan-i18n.mjs` sin hallazgos (el slice no toca UI).

CONOCIMIENTO SISTÉMICO NUEVO (registrado también en AGENTS.md):
- La captura de la rotación por envoltorio del harness es el patrón de
  verificación de entradas no recomputables a posteriori: la oráculo
  independiente ya no puede reconstruir la fuerza viva sin duplicar la
  cadena entera de evolución + memoria syn; capturar las entradas
  exactas y recomputar en node es exactitud equivalente sin duplicación.
- La memoria syn de referencia para cualquier control es la PRE-rotación:
  la del payload nuevo incluye a los recién llegados a la liga del
  usuario, generados DESPUÉS de la rotación por diseño (flake cazada en
  la propia tanda).
- En la primera transición toda la bolsa de Segunda es red estática
  (ningún club tiene plantilla en el mundo todavía) — la oráculo simple
  estática+semilla sigue siendo exacta bit a bit AHÍ y solo ahí.

ARCHIVOS DE LA TANDA (commit selectivo, nunca arrastrar el scratch ni el
trabajo vivo de la sesión paralela de alineación):
`public/js/evolution.js`, `public/js/packboot.js`,
`tools/visual/mide-yoyo-real.py`, `tools/visual/mide-yoyo.mjs`,
`tools/visual/smoke-yoyo.mjs`,
`tools/visual/smoke-entretemporada-ascensos.mjs`,
`tools/visual/smoke-entretemporada-multiple.mjs`,
`docs/ENTRE-TEMPORADAS.md`, `docs/PENDIENTE-PANTALLAS.md`, `AGENTS.md`.
OJO: AGENTS.md lleva además cambios vivos de la sesión de alineación —
al commitear hay que escenificar SOLO el hun del slice 18 (los cambios
ajenos quedan en el árbol sin arrastrar).

DROPS DEL USUARIO: comprobado C:/Users/jquin/Downloads al abrir la
tanda. Nada nuevo de material del juego posterior a las láminas webp de
staff del 2026-12-12 22:50-23:02.

COLA EN ORDEN ESTRICTO PARA LA PRÓXIMA SESIÓN:
1. **El tronco mundo-vivo queda SIN deuda de calidad acotada viva** —
   el slice 18 era la última registrada. Las vías documentadas como
   no-v1 por orden de naturalidad:
   a. **La fuerza de partido de la división JUGADA no evoluciona**
      (TEAM[].strength congelado en el arranque — la deuda separada
      preexistente de la misma familia que el slice 18 deja explícita
      en §6 y §8: la simulación de la no observada ya usa fuerza viva
      pero los partidos que el usuario SÍ juega siguen midiendo a los
      rivales por la foto de la semilla). Es la pieza natural siguiente:
      misma familia, evidencia de la medición del 18 disponible, y su
      hueco de honestidad crece cuanto más diverge el mundo.
      Protocolo de siempre: medir primero el efecto real (cuánto
      difiere la fuerza viva de la estática en temporadas largas y qué
      haría al balance de la liga jugada), cerrar el diseño EN EL DOC,
      implementar al pie de la letra, harness propio, regresiones.
   b. Ofertas de cesión con el usuario en Segunda (las dos direcciones
      comparten la misma degradación — saldarla es una sola pieza de
      censo), fees y opciones de compra (espejo compartido), v2 de
      cesiones intra-liga visibles del slice 13 (ortogonal).
   c. Refuerzo discriminado del ascendido SOLO si la medición futura lo
      exige (el uniforme quedó condenado por el brazo F del slice 18;
      las desviaciones residuales documentadas —eternos 46.6% vs 25.9%
      real, retorno 82% en la dirección espejo, decaimiento de la fuerza
      media de la composición— son límites honestos aceptados, no
      deuda).
2. Las líneas grandes paralelas del ROADMAP del usuario siguen
   gobernadas por este relevo: leer siempre primero la cabecera viva.

OJO OPERATIVO:
- El vite de 5194 respondió sano toda la tanda (200 en / y js/evolution.js).
- Scratch sin commitear en el árbol (`tools/_*`, `tools/visual/_probe_*`,
  `public/_preview_nuevo.html`, `nul`, `tools/_bloque_yoyo.md` y
  `tools/_relevo_yoyo.md` de esta tanda): sigue sin ser nuestro — no
  borrar ni commitear. El log de la medición
  (`artifacts/mide-yoyo-completo.log`) y los de la batería
  (`artifacts/regslice18/`) son evidencia local, no se commitean.
- La sesión paralela de alineación tiene trabajo vivo sin commitear en
  el árbol (alipro.html, app.js, styles.css, data.js, graphics.js,
  launcher.js, staffface.js, smoke-alineacion-ds, mide-simetria-ali,
  smoke-media-db y parte de AGENTS.md): NO arrastrar en commits del
  tronco — escenificación selectiva por hun cuando toque AGENTS.md.
- Los harnesses de temporada completa son 6+ minutos; la batería en
  paralelo de 5 procesos corrió sana esta tanda sin estrangular el vite.

---

## RELEVO — SLICE 17 CERRADO Y COMMITEADO (2026-12-13 mañana, ~11:30)

ESTADO EN UNA LÍNEA: el slice 17 del tronco mundo-vivo —las cesiones
HACIA el usuario (recibir cedidos, pieza hermana del préstamo)— quedó
IMPLEMENTADO en la madrugada VIII por la sesión anterior, pero esa
sesión murió ANTES de commitear: el árbol quedó con el trabajo vivo
sin cerrar. Esta tanda ha sido de SALVAMENTO Y CIERRE: se reprodujo la
verificación completa sobre el código heredado (todo verde a la
primera, sin tocar una línea de motor), se saldó la deuda documental
que arrastraba (epílogo §7 de ENTRE-TEMPORADAS desactualizado desde el
slice 15, harness sin registrar en AGENTS.md, relevo sin escribir) y se
cerró en commit atómico selectivo. Con las dos piezas el préstamo queda
COMPLETO en las dos direcciones para el usuario.

LO QUE QUEDA HECHO — el slice 17 completo, diseñado medido e
implementado al pie de la letra (registro íntegro en
docs/ENTRE-TEMPORADAS.md, bloque «Slice 17» antes de §7):
1. **Gramática** en evolution.js: `loanMarket(clubs, userKey,
   usuEntries, year, excluidos)` — escalón abajo estricto (media simple
   del propietario > usuario + 1, el 93% real medido), encaje de nivel
   (med ≥ usuAvg − 3), hueco posicional (TARGET + 2), guarda de rotación
   real, puerta hash 35% `|cesof|`, selección hash `|ceso|` (NUNCA corte
   por potencial — rechazado con evidencia), tope 2 como cualquier club
   IA. Clave de identidad en el digest: `qid|<qid>`/`nm|<nombre>` suma
   en evolveStep acotada al ±2 de la casa, sin doble conteo. Veto
   invernal `loanInBanned` solo en el paso del año objetivo.
2. **Travesía** en packboot.js: bolsa congelada en `D.loanMarket` (el
   patrón exacto del mercado de fichajes — con Segunda no hay bolsa,
   degradación honesta), los cedidos entrantes se APARTAN de la
   conciliación al cerrar (reaparecen en el mundo), su ajuste real de
   minutos se inyecta en el mdigest por identidad, los qids ofrecidos
   entran banned en la ventana de invierno derivada.
3. **Ventana viva** en league.js: ofertas solo en primera vuelta
   (mueren al cruzar WINTER_ROUND sin rastro — default pasivo),
   aceptación con la voluntad del cedido (loanPct/loanRoll semilla
   `|lin-dec|`, negativa persistida sparse en `S.loanInRefused`),
   materialización en caliente por la vía de sign() adaptada (id ln-,
   marca loanFrom/loanFromName/loanYear, dorsal honesto, wage de
   mercado, SIN contractEnd — ni renovación ni cesión saliente lo ven
   por construcción), extracción del índice ligero del propietario
   re-aplicada por syncWinterRoster, normalizeContracts con la guarda
   del cedido.
4. **Superficie** en app.js: marco «Cesiones ofrecidas al club» en la
   vista de directiva con texto explicativo, ficha del jugador y botón
   de aceptación sin deshacer (la llegada es un hecho como un fichaje),
   etiqueta «Cedido» en Plantilla y «en cesión desde el {club}» en la
   ficha. 17 cadenas nuevas vivas en los 7 idiomas.

VERIFICACIÓN DE CIERRE (reproducida íntegra en esta tanda de salvamento,
batería completa en verde a la primera):
- Harness propio `tools/visual/smoke-cesiones-entrantes.mjs` — **56/56,
  0 errores JS**. Bolsa exacta contra la gramática viva recomputada en
  node, control del grande (Madrid 0 ofertas), las dos texturas sin
  cirugía (Gonzalo de los Santos acepta / Vicente rechaza — roll 97 ≥
  pct 97, la comparación estricta lo salva), materialización con todos
  los campos, extracción del índice persistente, veto invernal 21/21
  bloqueados sin matar la ventana, la vuelta con la clave de identidad
  inyectada con el ajuste EXACTO de la escalera y reaparición en la liga
  compuesta con media modulada (68→71 en la corrida de evidencia),
  save/load punto fijo en los tres momentos, i18n 7 idiomas.
- Regresiones del área TODAS verdes: smoke-cesiones-usuario **64/64**,
  smoke-cesiones **43/43**, smoke-renovaciones **64/64**,
  smoke-contratos **PASS TOTAL**, smoke-entretemporada **13/13**,
  smoke-reputacion **51/51**.
- Regresiones de seguro añadidas en esta tanda (la bolsa banned toca la
  ventana de invierno derivada y el derive alimenta todos los arranques):
  smoke-invierno **50/50**, smoke-mercado **51/51 VERDE**,
  smoke-grabacion **TODO EN VERDE**.
- `npm test` **18/18**, `npm run build` OK, `node tools/_orphan-i18n.mjs`
  sin hallazgos (1608 claves, 17 nuevas).
- Capturas de superficie en artifacts/visual/slice17-*.png.

CONOCIMIENTO SISTÉMICO NUEVO (de la implementación, registrado también
en ENTRE-TEMPORADAS y AGENTS.md):
- La inyección síncrona de packboot tiene LISTA EXPLÍCITA de claves:
  cualquier clave nueva del payload (loanMarket fue la lección) hay que
  añadirla a mano en la fase 1 o no comparece en PCF.DATA aunque el
  derive la produzca perfecta. Es la primera línea a mirar cuando un
  harness ve una clave vacía en DATA y llena en el payload.
- El veto invernal del cedido entrante NO podía ser la guarda «está en
  mine» (era falsa por construcción: el cedido se aparta de la
  conciliación precisamente para reaparecer en el mundo) — canal propio
  loanInBanned por la cadena packboot → evolvePack → evolveStep →
  candidatesIntra, solo en el paso del año objetivo (la copia superficial
  de ctx lo hereda: hay borrado explícito fuera de año).
- El save/load «bit a bit» exigible es PUNTO FIJO de la hidratación
  (doble ciclo save→load→save), no identidad del primer ciclo: load()
  inicializa defaults históricos del motor (`suspended`) en jugadores
  que aún no tienen la clave y undefined no se serializa.
- La entrada automática en convocatoria no es exigible: MAX_CONV es 20
  y el arranque va lleno — el cedido entra por la vía real del míster.

ARCHIVOS DE LA TANDA (commit selectivo, nunca arrastrar el scratch):
`public/js/evolution.js`, `public/js/packboot.js`, `public/js/league.js`,
`public/js/app.js`, `public/js/i18n.js`,
`tools/visual/mide-cesiones-entrantes.mjs`,
`tools/visual/smoke-cesiones-entrantes.mjs`,
`docs/ENTRE-TEMPORADAS.md`, `docs/PENDIENTE-PANTALLAS.md`, `AGENTS.md`.

DROPS DEL USUARIO: comprobado C:/Users/jquin/Downloads al abrir la
tanda. Nada nuevo de material del juego posterior a las láminas webp de
staff del 2026-12-12 22:50-23:02 (hay un zip CodeBridgeSender de las
00:37 que no es material del PCF7 — herramienta ajena, ignorado).

COLA EN ORDEN ESTRICTO PARA LA PRÓXIMA SESIÓN:
1. **El yo-yo estructural de división no observada** — la única deuda de
   CALIDAD acotada que queda viva en el tronco (documentada en el
   registro del smoke-permanencia-segunda y en §8 de ENTRE-TEMPORADAS).
   Con el préstamo completo en las dos direcciones, es la siguiente
   pieza según la cola heredada. Protocolo de siempre: medir primero si
   el hueco es de magnitud con instrumento versionado, cerrar el diseño
   EN EL DOC antes de tocar motor, implementar al pie de la letra,
   harness propio, regresiones del área, commit atómico.
2. Si el yo-yo resulta NO ser de magnitud tras medirlo, las vías
   documentadas como no-v1 de los slices 16/17 por orden de naturalidad:
   ofertas de cesión con el usuario en Segunda (las dos direcciones
   comparten la misma degradación — saldarla es una sola pieza de
   censo), fees y opciones de compra (espejo compartido), v2 de cesiones
   intra-liga visibles del slice 13 (ortogonal).
3. Las líneas grandes paralelas del ROADMAP del usuario (panorámica,
   medias FIFA/FC — ya saldadas en sesiones previas según los smokes
   smoke-2010/2024/sofifa— y resto de bloques) siguen gobernadas por
   este relevo: leer siempre primero la cabecera viva.

OJO OPERATIVO:
- El vite de 5194 respondió sano toda la tanda (200 en / y js/packboot.js).
- Scratch sin commitear en el árbol (`tools/_*`, `tools/visual/_probe_*`,
  `public/_preview_nuevo.html`, logs de artifacts): sigue sin ser nuestro
  — no borrar ni commitear.
- La sesión paralela de alineación sigue cerrada; si resucita, su
  territorio es alipro.html/visual de alineación.
- OJO al re-verificar harnesses de temporada completa: son 6+ minutos
  cada uno; la batería en paralelo (6 procesos) funcionó sin estrangular
  el vite.

---

## RELEVO — SLICE 16 IMPLEMENTADO Y VERIFICADO (2026-12-13 madrugada VII, ~05:45)

ESTADO EN UNA LÍNEA: el slice 16 del tronco mundo-vivo —las cesiones del
usuario (pieza 2 del diseño de cesiones)— está IMPLEMENTADO, verificado
end-to-end y documentado en docs/ENTRE-TEMPORADAS.md (registro completo
al final del bloque del slice 16, antes de §7). El cierre va en un commit
atómico de esta misma tanda (la cabeza nueva tras 0049a72; ver
`git log --oneline -3` al relevar). La sesión paralela de alineación
siguió cerrada toda la tanda: cero edits frescos suyos; no se tocó nada
de su territorio.

LO QUE QUEDA HECHO — el diseño reconciliado y cerrado en la primera
mitad de la tanda (documentado ANTES de implementar, protocolo del
tronco) y la implementación al pie de la letra en la segunda:
1. **Gramática** en evolution.js: `loanPct(repDest) = clamp(88 +
   1.5·(repDest − 50), 5, 97)` + `loanRoll` con semilla propia
   «|loan-dec|» (la voluntad del cedido — variante del consumidor de
   fichajes con la fuerza del destino; los minutos dominan, la calidad
   modula, banda 76-94% documentada); `userLoanAdj(seed, loanYear)` en
   la parte pack: hash «|loanfx|» → +1/0/−1 (0.30/0.50/0.20), nunca
   −2 ni +2 en v1 — el tratamiento de crecimiento medido del diseño.
2. **Ventana de verano** en league.js: ofertas al cerrar la temporada
   (L.over, copas incluidas) para ≤23 con share pj/jornadas < 0.30 y
   contrato vivo con margen (`contractEnd ≥ targetYear+2` — el jugador
   en último año NO es cedible: primero se renueva con la superficie
   del slice 14, luego se cede). Máximo 2 por verano ordenadas por
   potencial; un destino determinista por jugador de la bolsa real de
   Segunda (más débil que el usuario y con encaje para jugar); con el
   usuario en Segunda no hay ofertas — degradación honesta documentada.
   Estado mínimo honesto: `S.loanOut` + `S.loanRefused` por temporada,
   ausencia = nunca intervenido.
3. **Travesía** en packboot.js: el cedido evoluciona con toda la
   plantilla en el paso de cierre (la cesión no borra lo jugado) y
   DESPUÉS se desvía a `payload.userLoans` (forma derive exacta +
   metadata); no cobra del usuario — el destino cubre la ficha por
   construcción. La vuelta una temporada después: re-inyección en la
   conciliación de evolvePack con el ajuste loanfx en userAdj por id,
   id posicional re-acuñado contra colisiones internas, dorsal honesto
   reasignado si quedó ocupado, unicidad cubierta por entrar en el
   input. Vueltas en `payload.offseason.loanReturns` con textura.
4. **Superficie** en app.js: marco «Cesiones de verano» en la vista de
   directiva `decisiones()` (toggle reversible Ceder/Cedido-deshacer,
   textura «No quiere salir cedido» sin re-tirada), aviso en la
   pantalla de cierre cuando hay ofertas sin decidir, bloque «Cedidos»
   de lectura en Plantilla durante la cesión. Noticias de salida y de
   vuelta (textura del desenlace sin números). 16 cadenas nuevas vivas
   en los 7 idiomas, orphan-i18n limpio.

VERIFICACIÓN DE CIERRE (batería completa, todo verde):
- Harness propio `tools/visual/smoke-cesiones-usuario.mjs` — **64/64,
  0 errores JS**. Lo pre-registrado en el diseño: ofertas exactas
  contra recomputación independiente (con último año NO cedible y
  share alto NO cedible de controles), destinos deterministas exactos,
  negativa persistida sin re-tirada, toggle reversible, save/load bit
  a bit en ventana/cesión/vuelta, la ida sin el cedido en plantilla ni
  nómina, la vuelta con edad +2 y **medias EXACTAS contra la oráculo
  node con loanfx inyectado en los tres signos del hash** (cirugía de
  semilla con retornantes sintéticos que ejercitan el camino sin qid),
  texturas discriminadas, i18n en los 7 idiomas.
- Regresiones del área TODAS verdes: smoke-renovaciones **64/64**,
  smoke-contratos **PASS TOTAL**, smoke-entretemporada **13/13**,
  smoke-reputacion **51/51**, smoke-cesiones **43/43** (la composición
  del mundo sigue bit a bit — la re-inyección es inerte sin cesiones
  del usuario; digest intl no procede: no se tocó la lógica
  internacional).
- `npm test` **18/18**, `npm run build` OK, `node tools/_orphan-i18n.mjs`
  sin hallazgos (1591 claves, 16 nuevas).

CONOCIMIENTO SISTÉMICO NUEVO para futuras tandas del tronco:
- La ventana de cesiones es la primera superficie de decisión que vive
  SOLO al cerrar la temporada (L.over): cualquier harness que la
  ejercite debe simular la temporada completa antes (patrón
  `while (!L.over) L.playNext()` ya usado por entretemporada).
- El diario está capado a 40 entradas: verificar noticias por la clave
  más reciente, nunca por el conteo.
- Los dorsales de la semilla NO son únicos (Casillas/Ognjenović
  comparten 25 en Madrid 2000/01): la reasignación honesta del
  retornante convive con eso — los harnesses no pueden exigir
  unicidad global de dorsales en la plantilla.
- La negativa de cesión es rara en plantillas de grande (pct 76-94%):
  los harnesses que necesiten un negado deben escanear TODA la
  plantilla y aplicar cirugía de edad — documentado en la cabecera del
  harness.

ARCHIVOS DE LA TANDA (commit selectivo, nunca arrastrar el scratch):
`public/js/evolution.js`, `public/js/packboot.js`, `public/js/league.js`,
`public/js/app.js`, `public/js/i18n.js`,
`tools/visual/smoke-cesiones-usuario.mjs`,
`docs/ENTRE-TEMPORADAS.md`, `docs/PENDIENTE-PANTALLAS.md`.

DROPS DEL USUARIO: comprobado C:/Users/jquin/Downloads al abrir la
tanda. Nada nuevo posterior a las láminas webp de staff del 2026-12-12
22:50-23:02.

COLA EN ORDEN ESTRICTO PARA LA PRÓXIMA SESIÓN:
1. **Las cesiones HACIA el usuario (recibir cedidos — pieza hermana)**:
   la otra dirección del préstamo, documentada como no-v1 en el diseño
   del slice 16. Es la siguiente superficie natural del tronco: la
   gramática de voluntad está viva, la mecánica de ida y vuelta
   probada; hay que cerrar primero el diseño (quién ofrece, qué
   jugadores llegan, superficie de aceptación, opción de compra o no)
   con el protocolo de siempre — medir si el hueco es de magnitud.
   OJO: no confundir con la v2 de cesiones intra-liga visibles del
   slice 13, que es ortogonal.
2. El yo-yo estructural de división no observada sigue siendo deuda de
   calidad acotada, solo cuando la superficie anterior cierre.

OJO OPERATIVO:
- El vite de 5194 respondió sano toda la tanda (200 en / y media/staff).
- Scratch sin commitear en el árbol (`tools/_*`, `public/_preview_nuevo.html`):
  sigue sin ser nuestro — no borrar ni commitear.
- La sesión paralela de alineación sigue cerrada; si resucita, su
  territorio es alipro.html/visual de alineación — incluido el hallazgo
  de smoke-seguros del relevo del slice 15.

---

## RELEVO — SLICE 15 IMPLEMENTADO Y VERIFICADO (2026-12-13 madrugada V, ~04:45)

ESTADO EN UNA LÍNEA: el slice 15 del tronco mundo-vivo —los consumidores
reales de la reputación— está IMPLEMENTADO, verificado end-to-end y
documentado en docs/ENTRE-TEMPORADAS.md §6 (registro completo de la
implementación al final del bloque del slice, epílogo §7 actualizado).
El cierre va en un commit atómico de esta misma tanda (la cabeza nueva
tras `b10dcbe`; ver `git log --oneline -3` al relevar). La sesión
paralela de alineación siguió cerrada toda la tanda: cero edits frescos
suyos; no se tocó nada de su territorio.

LO QUE QUEDA HECHO — las seis piezas del diseño, sin desviarse de la
gramática medida:
1. **Gramática derivada** en `public/js/evolution.js`
   (`PCF.evolution.reputation`): impl/compute/signPct/signRoll/
   renewalFactor con los parámetros clavados (w=0.5, halflife 2.5,
   DELTA2=13). `strengthOfSquad` acepta la forma runtime (`.med`) con
   bit-exactitud preservada para la forma pack. `rejectsRenewal` gana
   el cuarto argumento opcional — sin factor reproduce el slice 14 bit
   a bit (verificado 200/200 semillas en el harness).
2. **Transporte sin estado nuevo**: `cs` en los 27 digests
   internacionales regenerados (réplica Python de strengthOfSquad
   validada bit a bit contra JS en 20 clubes antes de exportar);
   `repOrigen` en TODAS las entradas del derive de packboot (domésticas,
   especies de ojeo, inferiores e internacionales); `posPrev` del club
   del pack al payload síncrono. El discriminador de legados es el
   propio transporte: payloads viejos sin posPrev degradan a
   reputación = plantilla, sin migración.
3. **Consumidor de fichajes** en `sign()`: la voluntad antes de cobrar,
   tirada `|sign-dec|` por identidad+temporada, rechazo persistido en
   `signRefused` (estado de temporada como `signed`) con cortocircuito
   sin re-tirada, noticia factual, misma regla para el ojeo inferior.
   Entradas sin repOrigen (fábrica/legados): transacción pura de
   siempre.
4. **Consumidor de renovaciones**: `renewalFactor(med, rep)` en
   renewalInfo/renewPlayer. La UI NO muestra el factor — incertidumbre
   honesta del slice 14.
5. **Visibilidad**: pantalla de club nueva en el bloque Directiva (tras
   Estadio, icono i3-shield) con el prestigio y su desglose
   plantilla/memoria/títulos, microcopia honesta de los tres arranques
   y la memoria viva (palmarés + historial — la única lectura del
   pasado fuera del cierre anual). Nunca números de clubes IA. Las 14
   cadenas nuevas viven en los 7 idiomas.
6. **Harness propio `tools/visual/smoke-reputacion.mjs` — 51/51**:
   oráculo node cableada al pack real (Deportivo 80.04 / Madrid 76.09 /
   Osasuna 57.00 — el ascendido sin pp degrada a plantilla exacta),
   reputación viva T0 bit-exacta en el arranque real, mercado
   transportado en las cuatro especies, crack cerrado al chico (3%) y
   abierto al coronado (88%), entradas sintéticas barridas en los dos
   signos, inferior y legado sin repOrigen, memoria inyectada en
   runtime (coronado 82.1 / fracaso 66.6, mercado del crack 18%→81%),
   flip conductual de renovación por semilla, save/load re-derivado
   idéntico con las negativas cruzando, UI de mercado y de club, i18n
   en los 7 idiomas.

VERIFICACIÓN DE CIERRE (esta tanda SÍ tocó runtime — batería completa):
- `node tools/visual/smoke-reputacion.mjs` — **51/51, 0 errores JS**.
- Regresión obligada: smoke-renovaciones **64/64**, smoke-contratos
  **PASS TOTAL**, smoke-entretemporada **13/13**.
- Harnesses del efecto sistémico (ver abajo), re-verificados verdes:
  smoke-grabacion, smoke-staff-f33, smoke-staff-f34,
  smoke-entretemporada-cantera **24/24**, smoke-cantera-regen **24/24**.
- `npm test` **18/18**, `npm run build` OK, `node tools/_orphan-i18n.mjs`
  sin hallazgos (1575+14 claves nuevas).

ADAPTACIÓN SISTÉMICA DE HARNESSES — leer antes de escribir harnesses
que fichen: al nacer la voluntad, el mercado deja de ser un catálogo
mudo y toda entrada puede decir que no (determinista por
identidad+temporada). Los harnesses que fichaban la primera entrada
disponible se cruzaron con negativas. Patrón honesto aplicado en los
seis afectados: barrer la agenda contra la misma gramática que consume
sign() (`REP.signRoll(id, año) < REP.signPct(rep, repOrigen, med)`,
entradas sin repOrigen aceptan siempre) y fichar la entrada que ACEPTA
— la pieza medida en esos harnesses (contrato/persistencia/scouting/
regla de oro) es la del fichaje aceptado, no la voluntad. El patrón
está copiado en smoke-contratos/grabacion/mercado/staff-f33/staff-f34/
entretemporada-cantera/cantera-regen — reutilizarlo.

HALLAZGO AJENO AL SLICE: **smoke-seguros está roto en el baseline
b10dcbe sin una línea de esta tanda** (verificado empíricamente por
stash acotado: mismas 0 filas/seps y mismo timeout). La causa apuntada
es la familia unificada del trasplante de alineación (35c16ace): la
entrada Seguros monta el iframe trasplantado y la implementación propia
(la que el harness verifica: `.seg__table`, `ins-toggle`) quedó sin
superficie. Territorio de la línea de alineación — no investigado a
fondo aquí, registrado para quien la retome.

ARCHIVOS DE LA TANDA (commit selectivo, nunca arrastrar el scratch):
`public/js/evolution.js`, `public/js/packboot.js`, `public/js/league.js`,
`public/js/app.js`, `public/js/i18n.js`, `index.html`,
`tools/db/export_intl_market.py`, `tools/visual/smoke-reputacion.mjs`,
`tools/visual/smoke-contratos.mjs`, `tools/visual/smoke-grabacion.mjs`,
`tools/visual/smoke-staff-f33.mjs`, `tools/visual/smoke-staff-f34.mjs`,
`tools/visual/smoke-entretemporada-cantera.mjs`,
`tools/visual/smoke-cantera-regen.mjs`, `tools/visual/smoke-mercado.mjs`,
`AGENTS.md` (harness documentado + patrón sistémico),
`docs/ENTRE-TEMPORADAS.md`, `docs/PENDIENTE-PANTALLAS.md`.
OJO: los 27 digests de `public/data/intl/` regenerados con `cs` están
en .gitignore como el resto de la base de datos (regenerables) — NO se
commitean; lo versionado es el exportador, y cualquier entorno que
regenere con `python tools/db/export_intl_market.py` produce el `cs`
automáticamente. Los digests ya regenerados en este árbol quedan
servidos al vite local sin paso extra.

DROPS DEL USUARIO: comprobado C:/Users/jquin/Downloads al cierre. Nada
nuevo posterior a las láminas webp de staff del 2026-12-12 22:50-23:02.

COLA EN ORDEN ESTRICTO PARA LA PRÓXIMA SESIÓN:
1. **Las cesiones del/hacia el usuario (pieza 2)**: el diseño está en
   la parte del slice 13 de ENTRE-TEMPORADAS — releerlo entero y
   reconciliarlo con el slice 14 (consume el mismo estado contractual
   vivo) Y con la voluntad de reputación del slice 15 ya implementada
   (el cedido también debería mirar el destino deportivo — la gramática
   signPct/signRoll/renewalFactor está viva y es reutilizable; la
   superficie natural del préstamo con voluntad es una variante del
   consumidor de fichajes). Si la reconciliación exige re-medir, medir
   primero como hicieron los slices 14 y 15.
2. El yo-yo estructural de división no observada sigue siendo deuda de
   calidad acotada, solo cuando las superficies anteriores cierren.

OJO OPERATIVO:
- El vite de 5194 respondió sano toda la tanda (200 en / y media/staff).
- Scratch sin commitear en el árbol (`tools/_*`, `public/_preview_nuevo.html`):
  sigue sin ser nuestro — no borrar ni commitear.
- La sesión paralela de alineación sigue cerrada; si resucita, su
  territorio es alipro.html/visual de alineación — incluido el hallazgo
  de smoke-seguros de arriba.

---

## RELEVO — SLICE 14 IMPLEMENTADO Y VERIFICADO (2026-12-13 madrugada III, ~03:25)

ESTADO EN UNA LÍNEA: el slice 14 del tronco mundo-vivo —la renovación de
contratos como decisión del jugador/míster— está IMPLEMENTADO, verificado
end-to-end y documentado en docs/ENTRE-TEMPORADAS.md. El cierre va en un
commit atómico de esta misma tanda (la cabeza nueva tras `7dac2f8`; ver
`git log --oneline -3` al relevar). La sesión paralela de alineación sigue
cerrada: no hubo edits frescos suyos durante la implementación.

LO QUE QUEDA HECHO, en orden:
1. **Jugadores — renovación como decisión real.** En el último año
   (`contractEnd === targetYear`) la ficha del manager muestra «Renovar
   contrato»; antes de confirmar se ven duración exacta, año final, nuevo
   sueldo semanal y delta decimal. La respuesta del futbolista es la
   tirada determinista propia `|rnw-dec|` (base 6%, veteranía/juventud,
   acotada). Si acepta, firma EN VIVO: `contractEnd` y `wage` cambian ya
   y la nómina semanal se mueve en el acto. Si rechaza, queda
   `contractRefusal: targetYear` sparse, la ficha dice «no quiere renovar»
   y continueSeason FUERZA su salida libre aunque el veredicto pasivo
   `|ctrx|` hubiera renovado. Quien no recibe oferta sigue el veredicto
   pasivo del slice 9 bit a bit.
2. **Visibilidad pasiva.** Nueva columna «Contrato» en Plantilla con año,
   etiqueta de último año y «No renueva»; chip contractual en la ficha;
   noticia factual de pretemporada singular/plural. 19 cadenas nuevas
   internacionalizadas en los 7 idiomas vivos.
3. **Empleados.** En `contractYears === 1` la tarjeta ofrece «Renovar»
   con duración/coste exactos y «No renovar» reversible. La duración 2-3
   es ahora determinista (`hash(emp.id+'|ernw|'+targetYear)`) y común a
   manual/automática; TODA renovación revalúa sueldo al nivel presente.
   «No renovar» produce salida libre sin indemnización y el puesto queda
   vacante con su mercado de candidatos. Cierre de la subvención invisible
   medida en el diseño.
4. **Hallazgo fino cerrado — potencial 22-23.** El mercado solo
   transportaba `potential` en profesionales ≤21; un protegido de 22-23
   (control real Carles Puyol 2000/01, med 83/pot 88) podía firmar y
   previsualizar con `pot=med` mientras el verano leía su curva real del
   pack. Ahora el potencial documentado viaja en toda entrada profesional
   del mercado y `sign()` lo copia a la plantilla. La lectura del ojeador
   juvenil sigue acotada a ≤21: esto es exactitud contractual interna, no
   revelación nueva de UI.
5. **Harness propio versionado:** `tools/visual/smoke-renovaciones.mjs`
   **64/64, 0 errores JS**. Cubre control negativo fuera de último año,
   semilla runtime↔pack del sin-qid, vista previa decimal exacta, firma
   en vivo y nómina, aceptación/rechazo reproducibles, rechazo forzando
   salida libre contra veredicto renovador, no-ofertado pasivo, empleados
   manual/automática/no-renovar sin indemnización, vacante, save/load bit
   a bit, i18n vivo y el control Puyol. Lecciones añadidas a AGENTS.md:
   exitPct tiene 2% irreducible (controlar `|ctrx|`, no exigir pct 0) y
   hay que fijar age/retireAt de los empleados quirúrgicos contra flakes.

VERIFICACIÓN COMPLETA DE CIERRE:
- `node tools/visual/smoke-renovaciones.mjs http://127.0.0.1:5194/` — **64/64**.
- `node tools/visual/smoke-contratos.mjs` — **PASS TOTAL, 0 errores JS**
  (regresión del slice 9 con la versión definitiva del transporte de
  potencial).
- `node tools/visual/smoke-entretemporada.mjs` — **13/13, 0 errores JS**.
- `npm test` — **18/18**.
- `npm run build` — OK (warnings esperados de scripts clásicos).
- `node tools/_orphan-i18n.mjs` — sin hallazgos (1561 claves).
- La composición anual no cambia: el único punto de motor es respetar la
  decisión persistida dentro de continueSeason; los harnesses ejecutados
  son vía UI real, no oráculos node de composición.

ARCHIVOS DE LA TANDA (commit selectivo, nunca arrastrar el scratch):
`public/js/evolution.js`, `staff.js`, `league.js`, `packboot.js`, `app.js`,
`public/css/styles.css`, `public/js/i18n.js`,
`tools/visual/smoke-renovaciones.mjs`, `docs/ENTRE-TEMPORADAS.md`,
`docs/PENDIENTE-PANTALLAS.md`, `AGENTS.md`.

DROPS DEL USUARIO: comprobado C:/Users/jquin/Downloads al cierre. No hay
material nuevo del juego posterior a las láminas webp de staff del
2026-12-12 22:50-23:02; el zip/directorio CodeBridgeSender del 13/12 00:37
sigue siendo ajeno al juego y se ignora salvo orden expresa.

COLA EN ORDEN ESTRICTO PARA LA PRÓXIMA SESIÓN:
1. **Consumidores reales de reputación — MEDICIÓN Y DISEÑO primero, cero
   motor.** Es la siguiente candidata explícita tras cerrar el slice 14.
   Inventario ya apuntado en el prompt de esta tanda: `sign()` es
   transaccional pura sin voluntad del jugador, no existe confianza/
   directiva ni cambio de club; la reputación probablemente puede
   DERIVARSE del career sin estado nuevo («estado sin consumidor es
   mentira en reposo»). Leer primero el epílogo §7 de ENTRE-TEMPORADAS y
   hacer instrumento versionado + diseño cerrado antes de tocar nada.
2. **Después, la superficie de cesiones del/hacia el usuario (pieza 2)**:
   ya queda como la siguiente superficie de decisión del tronco porque
   consume exactamente el estado contractual vivo del slice 14
   (`contractEnd`, `wage`, rechazo/voluntad y visibilidad pasiva). El
   diseño base está cerrado en la parte del slice 13; antes de
   implementar hay que releerlo y reconciliarlo con la renovación ya
   existente.
3. El yo-yo estructural de división no observada sigue siendo deuda de
   calidad acotada, solo cuando las superficies anteriores cierren.

OJO OPERATIVO:
- El vite de 5194 estuvo sano toda la tanda. Si al relevar no responde o
  sirve media/staff como text/html, matar solo el node vite DE ESTE
  proyecto y relanzar `npx vite --port 5194 --strictPort`.
- Scratch sin commitear en el árbol (`tools/_*`, `public/_preview_nuevo.html`,
  etc.): sigue siendo de sesiones anteriores/paralela — no borrar ni
  commitear. Los artefactos de visual quedan fuera del commit salvo que se
  pida explícitamente.
- La sesión paralela de alineación cerró; si resucita, su territorio es
  alipro.html/visual de alineación. El slice 14 ya está en Plantilla/ficha/
  Empleados, así que revisar mtimes antes de tocar app.js/styles.css.

---

## RELEVO — RETRATOS FOTOGRÁFICOS DE STAFF + SESIÓN EN PARALELO ACTIVA (2026-12-13 madrugada, ~00:30-01:40)

ESTADO EN UNA LÍNEA: infra de retratos de staff COMMITEADA y verificada
(`6aaaf76`); el cableado de superficies vive en el árbol SIN COMMITEAR
porque OTRA sesión/agente está editando activamente el mismo árbol con
el repaso visual de alineación de 13 puntos (su propio mandato, abajo).
NO hacer `git checkout`/`git clean` ni tocar app.js/alipro.html/styles.css
hasta que esa sesión cierre — leer primero su sección «PENDIENTE ABIERTO
— REPASO VISUAL DE ALINEACIÓN 78D100» al final de este documento.

EL DROP DEL USUARIO: 10 láminas webp transparentes en Descargas
(2026-12-12 22:50-23:02), retículas de 30 retratos fotográficos cada una
(secretario técnico, ojeador, juveniles, psicólogo, porteros, remate,
tiro, pase, fisioterapeuta_v2 y estado_forma_v2 — las dos v2 con rótulo
integrado en cabecera). Material de staff para las superficies de
empleados: el usuario manda sobre cualquier cola, y la tanda fue el
trasplante de estas láminas.

COMMITEADO (`6aaaf76`) — infra completa, verificada:
- `tools/db/slice_staff_portraits.py` — corte por componentes conexas de
  alpha (scipy); retículas regulares 5×6 salvo fisio/forma/juveniles con
  geometría propia; reencuadre por bbox; salida 256×256 con transparencia.
- `public/media/staff/<lámina>/00..29.webp` — 300 retratos en 10 láminas
  (fisio, forma, juveniles, ojeador, pase, porteros, psicologo, remate,
  secretario, tiro), 2.8 MB. El .gitignore re-incluye SOLO staff/ — el
  resto del media cosechado sigue fuera (verificado: exactamente los 300
  se agregan, jugadores/escudos ignorados).
- `public/js/staffface.js` — módulo runtime: manifiesto SHEETS con los
  índices femeninos etiquetados a ojo sobre hojas de contacto numeradas
  (en artifacts/media/staff-contact/, no commiteadas — regenerables con
  el slicer), mapa rol→lámina y `faceFor({...emp, role})` determinista
  por hash del emp.id persistente. Femeninas solo índices fem, masculinos
  nunca fem; `instalaciones` devuelve null (fallback vector, por diseño).
  VERIFICACIÓN unitaria 7/7 + e2e en vivo: la tira del desk muestra las
  8 fotos correctas de género + instalaciones vectorial (captura en
  artifacts/visual/staff-strip-fotos.png).
- Batería de cierre VERDE: npm test 18/18, npm run build OK (warnings de
  scripts clásicos esperados), orphan-i18n sin hallazgos.

RAÍZ DEL BUG QUE VOLVÍA LOCAS LAS VERIFICACIONES — VITE ZOMBI EN 5194:
el vite que servía 5194 era un zombi con caché obsoleto de public/media:
los webp NUEVOS de media/staff caían al fallback SPA (200 text/html) y el
navegador no los decodificaba (naturalWidth 0) — el onerror de graphics.js
retiraba el <img> y parecía que el cableado no existiera. Los webp viejos
de jugadores sí servían y js/staffface.js (nuevo, fuera de media/) también
— síntoma exacto documentado en AGENTS.md. RESUELTO: zombi matado y vite
fresco en 5194 (`npx vite --port 5194 --strictPort`). LECCIÓN: antes de
dudar del código, comprobar content-type real del asset en el puerto.

LA SESIÓN EN PARALELO (sigue activa al cerrar esta): trabaja el «REPASO
VISUAL DE ALINEACIÓN 78D100» de 13 puntos (sección propia al final del
documento — la escribieron ellos). Su trabajo toca app.js (tema vivo por
MutationObserver, --t-dur, no-anim), alipro.html, styles.css, index.html,
evolution.js (fix júnior), smoke-alineacion-ds.mjs (extendido con fotos
de empleados, scroll interno permitido, pitch ≥350px, tema, animaciones)
y mide-simetria-ali.mjs. CONVERGIÓ hacia el diseño de staffface.js: su
cableado llama `window.STAFFFACE.faceFor` y está VERIFICADO funcionando
en la tira del desk y empleados. Su vite de pruebas es el 5197 (fresco).

DEUDA CONCRETA ABIERTA AL CERRAR (estado exacto):
1. MISMATCH Foto/Photo en el puente DYN de alineación: app.js
   computaDynAli produce `segundoFoto/fisioFoto/prepFoto` (con F) pero
   alipro.html seedStaff() lee `DYN.segundoPhoto/fisioPhoto/prepPhoto`
   (con Ph) → los retratos de segundo/fisio/preparador NO aparecen en el
   prepartido de alineación aunque todo lo demás está cableado. Fix de
   una línea por lado (unificar criterio; el default DYN de alipro usa
   Photo). OJO: editaban ambos archivos a la 01:36 — reconciliar solo
   cuando la sesión paralela haya cerrado o lo haya corregido ella.
2. Candidatos del mercado de empleados (empcand): comprobar si reciben
   retrato (antes no tenían ni vector; si el cableado no los cubre, es
   superficie natural pequeña de la misma línea).
3. Los cambios semánticos del harness ajeno (scroll interno permitido,
   pitch ≥350px frente al «cero scroll» y 338px documentados) hay que
   reconciliarlos con la intención del usuario cuando el repaso visual
   cierre — no revertir por cuenta propia.
4. Cuando la sesión paralela termine: commitear el cableado de fotos
   junto con (o tras) su repaso visual, verificando smoke-alineacion-ds
   extendido + sonda de alineación para el punto 1.

COLA TRAS ESTO (sin cambios): las deudas del epílogo de ENTRE-TEMPORADAS
siguen esperando superficie de UI — medición+diseño puro, cero motor, si
no hay drop nuevo del usuario en Descargas.

---

## RELEVO DEL SALVAMENTO — SESIÓN DE VERIFICACIÓN Y HIGIENE (2026-12-13 mañana)

Sesión de salvamento: la sesión de madrugada murió a las 00:29 (reinicio
del bucle) con DOS piezas completas en el árbol pero sin commitear — el
mercado de invierno implementado y la piel del manager en alineación.
Esta sesión las re-verificó enteras y las committeó por separado, más una
tanda de higiene de la panorámica. CERO líneas de motor nuevas: el
trabajo de fondo ya estaba hecho; lo que faltaba era verificación,
commit y corrección documental.

COMMITS DE LA SESIÓN:
- `9ae8b51` mercado de invierno (verificación reproducida entera:
  smoke-invierno 50/50, mide-invierno 24/24 — las mismas cifras del
  relevo de madrugada, ni una desviación).
- `fa9288f` piel del manager en alineación (smoke-alineacion-ds 30/30,
  captura visual de dorsales con fotos cosechadas en caja uniforme).
- `2eeac54` instrumento de simetría extendido (diffBordes 0, scroll 0,
  campo 338px a 1920×1080 con la piel aplicada).
- `838df35` higiene de la panorámica (harness invertido, abajo).

REGRESIÓN COMPLETA REPRODUCIDA (esta sesión, no heredada): cesiones
43/43, mercado 51/51, traspasos FAIL 0, medias-rendimiento 45/45,
economia-ia FAIL 0, cantera-regen 24/24, entretemporada-multiple 25/25,
permanencia-segunda 54/54, npm test 18/18, build verde, huérfanas i18n
sin hallazgos.

HALLAZGO DOCUMENTAL MAYOR — el prompt del bucle está DESFASADO:
- Bloque 1 (composición panorámica): MUERTO por decisión expresa del
  usuario 2026-12-11 («en ningún sitio», b61de96). El harness
  smoke-panoramica seguía verificando la feature revertida y fallaba
  15/59 en falso — INVERTIDO esta sesión: ahora guarda el marco fijo
  (67/67 PASS) y AGENTS.md/PANORAMICA.md quedaron corregidos. No reabrir
  la línea salvo petición nueva del usuario.
- Bloque 5 (i18n de etiquetas de grupo de personalización): SALDADO —
  «Ayudas automáticas»/«Responsabilidades y profundidad»/«Presentación»
  y las demás etiquetas tienen fila traducida a los 7 idiomas en T
  (verificado esta sesión; la nota de deuda del ROADMAP es histórica).
- Bloque 4 (harvester): terminado 2026-12-10 según AGENTS.md.
- Bloques 2 y 3: el tronco mundo-vivo y SoFIFA son las líneas vivas.

SIGUIENTE TANDA (en orden):
1. Releer relevos y Descargas por si el usuario dejó drop nuevo o pidió
   algo expreso — eso manda sobre cualquier cola.
2. Las deudas del epílogo de ENTRE-TEMPORADAS siguen esperando
   superficie de decisión de UI (pieza 2 de cesiones del/hacia el
   usuario, renovación de contratos como decisión, reputación sin
   consumidores, cierre de ventanas feb-sep): NO improvisarlas en motor.
   Las candidatas de la línea son tanda de MEDICIÓN Y DISEÑO pura (cero
   líneas de motor, protocolo no negociable del tronco) o piezas de
   pantallas que creen la superficie de decisión — decidir leyendo el
   epílogo del §7 de ENTRE-TEMPORADAS.
3. Mantener oracle-intl.mjs como dependencia de cualquier harness nuevo
   de composición anual: sin digest internacional la oráculo degrada a
   solo intra-liga y diverge del mundo cableado.

---

## ALINEACIÓN CON LA PIEL DEL MANAGER — TEMA DINÁMICO SINCRONIZADO, BANDERAS Y GEOMETRÍA DE AVATARES (2026-12-13 madrugada, salvada y verificada 2026-12-13 mañana)

Pieza de la línea de pantallas que la sesión interrumpida dejó completa en
el árbol pero sin commitear (el bucle reinició a las 00:29 con el harness
recién extendido). Recuperada y verificada entera en esta sesión: es la
misma familia deepseek 78d100 con la identidad visual del manager, no un
parche estético suelto.

HECHO:
- `syncAliProTheme(win)` en app.js: el iframe same-origin copia los canales
  de tema `--tb0..164-rgb`/`--th…` del documento del manager al documento
  hijo en cada siembra. El iframe se recrea con cada render de la pantalla,
  así que salir a personalización y volver re-sincroniza solo — no hace
  falta canal vivo.
- alipro.html viste la piel del manager: variables CSS alimentadas por
  `--tb*-rgb` con fallback azul oscuro propio (la página sigue funcionando
  standalone), tipografía deportiva de tres rangos (Rajdhani sport /
  Orbitron tech para números / Inter UI), bordes metálicos y acentos oro
  de la casa; `body.integrado` transparente para fundirse con el escritorio.
- Banderas comprehensivas junto al nombre en TODAS las superficies del
  jugador: chapas del campo, dorsales, tiradores (selector y detalle),
  entrenamiento, lesionados y seguros — con el fallback neutro punteado
  de siempre, nunca disfrazar de español.
- Geometría de avatares reparada: `.player-photo` como caja fija con el
  vector de fallback en absoluto y la foto cosechada encima — foto y
  vector comparten la caja nominal (32px en dorsales/tiradores) y las
  filas con/sin foto mantienen exactamente la misma altura (antes la foto
  inflaba la fila). Envoltura `.ins-player` en seguros.
- Harness extendido: `smoke-alineacion-ds.mjs` acepta ahora SMOKE_W /
  SMOKE_H / SMOKE_SHOT / SMOKE_SHOT_DIR (capturas por pestaña) y mide la
  pieza: caja de avatar 32×32 exacta, centrado texto-retrato delta 0px,
  alturas de fila uniformes con y sin foto, banderas 20/20 en dorsales y
  4/4 en tiradores, `--tb0-rgb` idéntico en iframe y manager, y Rajdhani
  como tipografía viva.

VERIFICACIÓN: smoke-alineacion-ds 30/30 PASS con cero errores JS —
incluidas las medidas de simetría 0px, scroll 0 y campo digno ≥200px del
trasplante, que la piel no rompe. npm test 18/18 y build verdes.

COORDINACIÓN: pieza de pantallas pura — no toca motor ni la línea
mundo-vivo. El resto del backlog de pantallas sigue donde estaba.

---

## MERCADO DE INVIERNO IMPLEMENTADO — VENTANA VIVA Y COMPOSICIÓN CABLEADA (2026-12-13 madrugada)

Tanda del tronco mundo-vivo: implementación completa del brazo C cerrado
en docs/ENTRE-TEMPORADAS.md §6, con la composición anual y la temporada
jugable consumiendo el MISMO paquete derivado. Territorio respetado:
evolution.js, packboot.js, league.js, i18n.js, harnesses/instrumentos de
tools/visual y docs — nada de app.js, alipro.html ni composición de
pantallas.

HECHO:
- `winterPass(clubs, year, userClubKey, ctx)` en evolution.js: puerta
  determinista por identidad+temporada, llegadas externas reales del
  digest internacional (dedupe obligatorio por qid contra el mundo),
  intra-liga minoritaria con dos claves club|short y cesiones cortas
  escalón abajo con la gramática del slice 13. Cuarentena total del club
  del usuario en las dos direcciones, escalado por era y ventana honesta
  degradada a intra-liga si falta digest. Integrada como PRIMER acto de
  `evolveStep`; el digest de envejecimiento fusiona los ajustes acotados
  de la temporada partida. Registro derivable en `ctx.winterSeen` para
  la monotonía interanual.
- packboot.js: canal del digest internacional hacia la composición
  (`intlByYear`/`intl` en ctx), argumento `winterOpts` de derive y
  `winterBanned` construido desde la plantilla real del usuario para que
  un internacional fichado por la vía del mercado no re-entre por la
  ventana. `payload.winter` y `payload.offseason.mdigest` documentan el
  paquete sin convertir el invierno en offseason.
- league.js: `BASE_LEAGUE_PLAYERS` como base immutable; al cruzar la
  jornada `ceil(ROUNDS/2)` la temporada viva re-deriva y aplica los
  mismos movimientos al índice ligero (externos insertados, intra sin
  duplicados, cesiones fuera del club de origen), con noticias factuales
  agregada + destacadas/cesión y categoría Liga. Save/load anterior
  desaplica limpio; save/load posterior reaplica bit a bit sin estado
  nuevo ni noticias duplicadas. La agenda de fichajes deja de ofrecer
  al externo una vez insertado en la liga.
- i18n: tres plantillas nuevas del invierno traducidas a los 7 idiomas
  de destino (alemán verificado vivo en el harness).
- Harness nuevo `tools/visual/smoke-invierno.mjs` e instrumento
  `tools/visual/mide-invierno.mjs`; oráculo compartido nuevo
  `tools/visual/oracle-intl.mjs`. Reparación colateral de oráculos: los
  harnesses/instrumentos de composición que llaman a evolvePack/evolveStep
  ahora pasan el digest internacional, como hace el mundo cableado —
  sin ese input degradan legítimamente a solo intra-liga y divergen del
  mundo real. `smoke-cantera-regen` lee `debutsN`/`debutsPayload` porque
  en veranos maduros el diario capado a 40 entradas puede desplazar la
  noticia agregada.

MEDICIÓN DEL PAQUETE IMPLEMENTADO (mide-invierno 24/24): era casa
65.5% externas, cesiones 48.8% agregado, escalón abajo 17/17, volúmenes
por ventana 7,6,3,8,5,15,9,8,13,12 dentro de banda; escalados 2010/11
([8,16]→14) y 2024/25 ([12,24]→14); dedupe del ancla Ivica Dragutinović
si el usuario ya lo posee, determinismo, cuarentena y monotonía.

REGRESIÓN COMPLETA VERDE:
- smoke-invierno 50/50 y mide-invierno 24/24.
- batería mundo vivo: permanencia-segunda 54/54, cesiones 43/43,
  mercado 51 PASS, traspasos FAIL 0, medias-rendimiento 45/45,
  entretemporada 13/13, multi-temporada 25/25, cantera-regen 24/24,
  ascensos 40/40, entretemporada-cantera 24/24, continuidad 31/31,
  eco-segunda 25/25, contratos PASS TOTAL, grabación TODO EN VERDE,
  filial 0 fallos, retro 0 errores, economia-ia FAIL 0 y copa 0 fallos.
- npm test 18/18 EN SOLO + npm run build verde +
  `node tools/_orphan-i18n.mjs` SIN HALLAZGOS.

COORDINACIÓN: no se tocó app.js, alipro.html ni ninguna superficie de
pantallas. Las deudas que esperan consumidor de UI siguen intactas y no
deben abrirse desde esta línea sin superficie: pieza 2 de cesiones del/
hacia el usuario, renovación de contratos como decisión del jugador
(empleados y jugadores), reputación sin consumidores y cierre de
ventanas del mercado del usuario en febrero-septiembre.

SIGUIENTE TANDA DE ESTA LÍNEA (en orden):
1. Releer primero los relevos por si la sesión de pantallas dejó una
   superficie de decisión lista o el usuario pidió algo expreso; eso
   manda sobre la cola.
2. Si existe superficie, implementar la pieza 2 de cesiones del/hacia el
   usuario siguiendo el diseño cerrado de ENTRE-TEMPORADAS.md; si no,
   no improvisarla en motor.
3. Siguientes candidatas del epílogo: decisión del jugador en renovación
   de contratos (el estado ya está) o consumidores reales de reputación,
   siempre con medición/diseño antes de tocar motor.
4. Mantener `oracle-intl.mjs` como dependencia de cualquier harness nuevo
   de composición anual: el oráculo sin digest internacional ya no es el
   mundo cableado.

---

## ALINEACIÓN DEEPSEEK 78d100 TRASPLANTADA — SIMETRÍA EXACTA Y CERO SCROLL (2026-12-14 noche III)

El usuario dejó una versión mejorada de la página en Descargas
(`deepseek_html_20261212_78d100.html`) con dos quejas de la anterior:
las columnas no terminaban a la misma altura (huecos) y había que
evitar el scroll global. Re-trasplante completo en `32eb39c` sobre la
base nueva, no parche del montaje viejo — la arquitectura interna es la
misma familia (RAW/PL/S/render/fit/swap) y la compatibilidad hizo que
el harness pasara 16/16 a la primera antes de las mejoras.

MEDIDO en el harness (tools/visual/mide-simetria-ali.mjs, versionado):
- diff de bordes inferiores de columna: 0px a 1920×1080 y 1440×900.
- scroll interno de #app en integrado: 0px (la página ya nacía con
  body overflow hidden y #app con scroll propio — ahora ni eso).
- campo 251px útiles (de los 82px del primer montaje de la versión
  anterior; la clave fue quitar la altura fija de 520px del pitch, dar
  preserveAspectRatio=none al SVG de líneas para que las chapas caigan
  siempre sobre su línea, y compactar el lateral: segundo en franja de
  una línea con la descripción en tooltip, tira de medias en una fila).
- Cómo se logró la simetría: .main align-items:stretch + el campo
  flexiona (flex:1) dentro del lateral + el banquillo flexiona dentro
  de la columna izquierda — el aire se reparte en zonas útiles y los
  dos extremos coinciden por construcción, no por ajuste manual.

LO NUEVO DE LA PÁGINA CABLEADO AL MODELO:
- Autoconvocar: delega en L.autoConvocatoria() (fitness, lesionados,
  dos porteros, MAX_CONV) vía window.PCFALI_AUTOCALL inyectado por el
  puente — nunca el sort por media de demostración de la página.
- Auto-tiradores: window.PCFALI_BEST_TK asigna al mejor por shootingOf
  real (la misma métrica única que el motor usa en balón parado).
- summary-dashboard dinámico: racha V/E/D de resultados reales, moral
  media, estado físico derivado de la forma, edad media computada,
  extranjeros contados por natCanon+UE, goles a favor/en contra de
  S.table del equipo. Fair Play y porterías a cero NO se muestran — el
  modelo no los computa y la página no miente (los dash-row son
  condicionales al dato).
- Pie de página dinámico con convocatoria real /MAX_CONV, bajas, moral,
  edad media, plazas EXT y el fisio real del club.

PORTADO DEL TRASPLANTE ANTERIOR (misma semántica, base nueva):
fit honesto por zonas sin suavizado de staff (4% secundaria / 14% fuera
fijos), Z() que entiende posiciones gruesas, 12 formaciones del motor,
banderas comprehensivas con fallback neutro punteado (nunca disfrazar
de español), fotos cosechadas sobre el avatar vectorial, primas
canónicas semanales vía window.premiumOf, copys de póliza honestos
(sin reducción de recuperación que el modelo no hace), entrenamiento
sobre TRAIN_CATS del motor con «Sin trabajo» honesto y el PREPARADOR
real presidiendo la pestaña («David Pena — Preparador físico · nivel 2
— ritmo ×1.00»), cláusula en guion honesto, avatares de staff generados
sin el «undefined» del dorsal (pseudo.num='').
OJO: la cabecera de entrenamiento usa STAFF.prep que seedStaff() puebla
con el preparador real — si falta, cae al fisio con su rol honesto.

VERIFICACIÓN: smoke-alineacion-ds.mjs extendido a 24/24 PASS con cero
errores JS — las pruebas nuevas miden simetría (diff<=2px), scroll
(<=4px), campo digno (>=200px), autoconvocar real (convocatoria completa
y dos porteros tras romper la convocatoria a propósito) y dashboard
computado. npm test 18/18. smoke-tactica-real 0 errores / 0 fallos.
OJO del harness: la medida de simetría FUERZA key('tab','alineacion')+
render() antes de medir — las demás pestañas son de ancho completo y
no tienen lateral.

PENDIENTE menor conocido: la rejilla de seguros/lesionados en 1080p
corta un poco la última fila de tarjetas (scroll interno del panel, el
mismo comportamiento de la página original — aceptable); a resoluciones
menores de 900p el campo baja de 200px — si el usuario lo juega así,
apretar más las tarjetas del lateral o dar scroll interno al panel.

## MERCADO DE INVIERNO MEDIDO Y DISEÑADO — CERO LÍNEAS DE MOTOR (2026-12-14 noche II)

Tanda de MEDICIÓN Y DISEÑO pura del tronco mundo-vivo (protocolo no
negociable: ninguna pieza de mundo se implementa sin medición y diseño
cerrado previos). La deuda documentada: el 53% de las cesiones reales
son cortas de invierno y el juego no tenía invierno en ninguna parte.
Territorio respetado: solo tools/visual/ (instrumento nuevo), docs —
ni una línea de motor ni de pantallas.

HECHO:
- Instrumento versionado `tools/visual/mide-invierno-real.py` — sonda
  de evidencia REAL sobre la SQLite de verdad. La señal es el SPLIT de
  stats (mismo jugador, misma temporada, dos clubes: Torres 2010-11
  Liverpool 26 + Chelsea 18 — el invierno parte la temporada; el verano
  jamás produce split en ligas cruzadas). Contaminaciones cazadas y
  medidas aparte, nunca escondidas: promoción interna de filial (2500
  separadas — Agirretxe/Llorente/Jeffrén subiendo mid-season, la
  textura que `promote()` ya modela), ligas de año civil excluidas del
  núcleo (en Noruega enero es pretemporada), splits sin arranque de
  enero descompuestos (45% rellamadas de cesión, 20% shuttle de filial,
  35% ruido) y cobertura creciente medida y arrastrada en toda
  comparación de eras. Validado con los inviernos canónicos en la
  muestra: Higuaín River→Madrid 2006 (23 partidos la segunda vuelta),
  Gago, Banega, Palermo, Lass Diarra, cesión Davids→Barcelona 2003.
- MEDICIÓN completa en §6 de ENTRE-TEMPORADAS.md: el invierno es un
  cuarto del movimiento real (cuota 17/24/26% por era, COTA INFERIOR —
  el excedente que no juega la primera vuelta no deja split); la cesión
  es la mitad del invierno (54%; 86.9% dura hasta final de temporada;
  conversión 13.1% como la larga); el que llega en enero JUEGA (mediana
  11 partidos); el traspaso sube de nivel y la cesión baja escalón
  (64%); volumen La Liga era 2000: 3-6 visibles/temporada escalando a
  15-29 en la moderna; composición era casa: 9% intra-liga, 91% externa
  — el mercado de invierno español de la era ES la llegada externa.
  Intra-liga puro CONDENADO por medición en la era casa (0-1 visibles/
  temporada — solo Inglaterra tiene mercado interior temprano).
- INVENTARIO honesto de superficies del motor verificado en código:
  composición anual congelada (leaguePlayers y strength estáticos las
  38 jornadas; ni los fichajes del usuario mutan el roster rival —
  duplicación preexistente documentada), mercado del usuario sin
  ventanas en absoluto (sign() siempre abierto — el cierre de ventanas
  sería pieza de UI separada), digest club|short nativo para temporada
  partida (la pieza delicada no existe — probado en slice 13), save
  solo-S con D re-inyectado (los movimientos serán re-derivables sin
  estado nuevo), calendario con enero en jornadas 19-21, noticias
  mid-season ya existentes.
- DISEÑO CERRADO documentado en §6 de ENTRE-TEMPORADAS.md ANTES de
  implementar — brazo C elegido: ventana de invierno viva con llegadas
  externas reales del digest internacional (el canal de datos ya existe
  en la arquitectura) + movimiento intra-liga + cesiones cortas,
  escalada por era, cuarentena total del usuario, una sola función pura
  `winterPass` con dos consumidores (evolveStep y la temporada viva) y
  cero estado nuevo — recomputable bit a bit como todo en la casa.
  Verificación pre-registrada para el harness de implementación.
- NO es condena: la medición SOSTIENE la pieza con el alcance medido.
  La implementación es la tanda siguiente del tronco.

REGRESIÓN: no aplica batería de mundo (cero líneas de motor) — npm test
18/18 EN solo + npm run build verdes.

COORDINACIÓN: sin cambios — no se tocó ni app.js ni nada de pantallas.
Las deudas que esperan consumidor de UI siguen intactas (pieza 2 de
cesiones del usuario, renovación de contratos como decisión, reputación
sin consumidores) y se les suma documentada: la ventana de fichajes del
usuario cerrándose en febrero-septiembre (hoy el mercado del usuario es
siempre-abierto; el cierre sería superficie de decisión de UI, no de
esta línea).

SIGUIENTE TANDA DE ESTA LÍNEA (en orden, leyendo ENTRE-TEMPORADAS.md):
1. MERCADO DE INVIERNO — IMPLEMENTACIÓN del diseño cerrado (el brazo C
   de §6): `winterPass` en evolution.js dentro de evolveStep +
   aplicación viva en la jornada ceil(ROUNDS/2) con re-derivación tras
   save/load + digest fusionado + llegadas externas del digest
   internacional + cesiones cortas intra-liga + noticias i18n + harness
   propio con la verificación pre-registrada. Pieza grande de mundo:
   puede ocupar más de una tanda — si es así, el corte honesto es
   primero la composición (evolveStep + digest, medible en node) y
   después la aplicación en vivo, nunca al revés.
2. Si hay petición expresa del usuario en este documento o en los
   relevos de pantallas, manda ella sobre cualquier cola.

---

## RAMA DE PERMANENCIA EN SEGUNDA VERIFICADA — DEUDA DE HARNESS SALDADA (2026-12-14 noche)

Tanda de VERIFICACIÓN pura del tronco mundo-vivo (deuda documentada en §7
de ENTRE-TEMPORADAS.md): la rama en la que el usuario SE QUEDA en Segunda
varias temporadas no tenía control directo de harness. CERO líneas de
motor — la rama resultó coherente por construcción (la economía de
división se deriva fresca en cada arranque desde xray.div) y no apareció
ningún bug real al ejercitarla. Territorio respetado: solo
tools/visual/, docs y AGENTS.md — ni app.js ni pantallas.

HECHO:
- Harness nuevo `tools/visual/smoke-permanencia-segunda.mjs` — **54/54
  PASS, 0 errores JS** (decisión documentada: harness propio, no
  extensión de smoke-economia-segunda, porque la rama es mundo-vivo y no
  solo economía). Arcada de una carrera Madrid 2000/01 farolillo
  forzado: dos veranos consecutivos de permanencia en mitad de tabla
  (posición 10) y vuelta campeón. Verifica: economía degradada
  SOSTENIDA exacta año a año (TV 6 =×0.25 — distingue doble degradación
  y restauración espuria —, demanda 0.65, presupuesto 416, aforo bit a
  bit, nóminas sin degradar), composición consistente (20/16 exactos,
  disjuntas, D.teams ES comp.segunda bit a bit, los 3 primeros de la
  tabla forzada suben sin él), mundo vivo con el usuario fuera (129
  traspasos IA, 21 cesiones, 68 debuts agregados del arco; diario con
  permanencia en primera persona y mercado de la élite), contratos
  cruzando veranos sin contractEnd caducado (9 renovaciones + 4
  salidas), digest-memory acumulando un año por verano y vuelta limpia
  a la élite sin cicatriz.
- HALLAZGO MEDIDO de la abstracción (documentado con números en §6 de
  ENTRE-TEMPORADAS.md, NO es bug): la rotación de la división no
  observada es un yo-yo estructural — los ascendidos llegan siempre con
  fuerza estática menor que cualquier establecido de Primera, así que
  son los tres más débiles al verano siguiente y vuelven a bajar; la
  élite queda congelada salvo el vaivén mientras el usuario está en
  Segunda. Propiedad exacta del diseño («no se simula la división que
  el usuario no juega»); su refinamiento sería pieza de mundo completa
  con protocolo de medición, nunca tanda de verificación.
- REPARACIÓN COLATERAL de harness (no motor): flake de smoke-cesiones
  cazada en la regresión — el sujeto de la cirugía de digest varía con
  la temporada aleatoria y, si llega a su techo de potencial por curva
  natural (caso medido: Álvaro Novo, pot 75 en ambas oráculos), el
  control fino «media con digest difiere de curva pura» es vacío y
  falla en falso. El filtro de selección exige ahora hueco bajo el
  techo en la oráculo pura de la T+2 (computable sin nada vivo).
  Revalidado 43/43 dos veces consecutivas (la modulación vuelve a
  morder: Xavi 87 vs 85, la cifra exacta de la verificación original).

REGRESIÓN COMPLETA VERDE: smoke-cesiones 43/43, medias-rendimiento
45/45, economia-ia verde, traspasos verde, entretemporada 13/13,
entretemporada-cantera 24/24, entretemporada-multiple 25/25,
entretemporada-ascensos 40/40, cantera-regen 24/24, continuidad 31/31,
economia-segunda 25/25, contratos PASS TOTAL, mercado 51/51, grabación
verde, filial verde, retro verde + npm test 18/18 EN solo + npm run
build + huérfanas i18n SIN HALLAZGOS.

COORDINACIÓN: sin cambios — no se tocó ni app.js ni nada de pantallas.
Las deudas que esperan consumidor de UI siguen intactas (pieza 2 de
cesiones del usuario, renovación de contratos como decisión, reputación
sin consumidores).

SIGUIENTE TANDA DE ESTA LÍNEA (en orden, leyendo ENTRE-TEMPORADAS.md):
1. MERCADO DE INVIERNO — tanda de MEDICIÓN Y DISEÑO únicamente (cero
   líneas de motor, protocolo del tronco no negociable): instrumento
   versionado en tools/visual/ que mida la realidad SQLite del mercado
   de invierno (volumen, perfiles, duración de cesiones cortas — el 53%
   de las cesiones reales son de invierno —, conversión) + inventario
   honesto de las superficies del motor que toca (arranque de temporada,
   composición anual por construcción, digest de rendimiento partido
   entre dos clubes como ya hace la cesión de verano) + diseño cerrado
   documentado en ENTRE-TEMPORADAS.md ANTES de cualquier implementación.
2. Si hay petición expresa del usuario en este documento o en los
   relevos de pantallas, manda ella sobre cualquier cola.

---

## SLICE 13 IMPLEMENTADO Y VERIFICADO — CESIONES IA INTRA-LIGA (2026-12-14, commit ef25989)

Tanda de implementación completa de la PIEZA 1 de las cesiones (IA-IA
intra-liga dentro de evolveStep), al pie de la letra del diseño cerrado y
medido del commit 8073fe3 (sección «Deuda de cesiones — MEDICIÓN EJECUTADA
Y DISEÑO CERRADO» de ENTRE-TEMPORADAS.md). La PIEZA 2 (vía del usuario) NO
se implementa: su superficie de decisión es territorio de pantallas y está
documentada como pendiente de coordinación — no se tocó app.js ni ninguna
vista.

HECHO:
- `public/js/evolution.js` — `loanPass(clubs, year, userClubKey)` con los
  parámetros cerrados exactos: candidatos 18-23 en banda vacío/rotación
  estructural de su demarcación (lectura `bandaCes` = la del instrumento,
  slots 4-4-2 ×1.5, el titular nunca), puerta hash 35% `|ces|`+año con
  orden de casación `|ceo|`, destino estrictamente más débil por media
  SIMPLE de plantilla (no strengthOfSquad — replicado lo medido) con hueco
  posicional TARGET+2 y encaje med ≥ media−3, elección por hash `|ced|`,
  topes 2+2 por club y verano, suelos posicionales del mercado protegen al
  origen, dorsal honesto al llegar. Orden cerrado dentro de evolveStep:
  envejecer con modulación → retirar → debutar → DEVOLUCIONES → mercado
  interior → CESIONES NUEVAS últimas. El registro es derivable — `ctx.loans`
  (Map id → owner) vive en el bucle de composición, NADA de estado nuevo en
  el payload; gancho `ctx.loanFn` coherente con `ctx.marketFn`. Cuarentena
  total del club del usuario en las dos direcciones; los sintéticos de
  ascensos quedan fuera estructuralmente.
- `public/js/packboot.js` — `payload.offseason.loans` (count + las DOS de
  mayor media solo si med ≥ 70, displayName'd y clubes aliaseados, sin
  precio — no hay fee en v1). `public/js/league.js` + i18n — 2 plantillas ×
  7 idiomas, categoría Liga; las devoluciones NO son noticia.
- Harness propio `tools/visual/smoke-cesiones.mjs` — 43/43: volumen
  8.4/verano a T+10 dentro de la banda pre-registrada [8,16], 100% escalón
  abajo (84/84), solo 18-23, topes respetados, unicidad intacta (excluido
  el duplicado preexistente Q10547163), determinismo bit a bit en node,
  cuarentena verificada, noticias payload+diario end-to-end, composición
  cableada bit a bit en T+1 y T+2, LA PIEZA DELICADA verificada con
  cirugía de digest: Xavi cedido al club débil recibe 25 goles EN EL
  DESTINO → ajuste +2 bajo la clave del club de cesión → en T+2 vuelve al
  propietario con la media EXACTA de la oráculo con digest (87 vs 85 curva
  pura) — el cedido modula donde jugó. i18n vivo en alemán.
- CONVERSIÓN EMERGENTE A TRASPASO medida: 14.1% (10/71 devoluciones
  vendidas por el propietario al volver) contra la referencia real 12.1% —
  emerge del mercado del slice 10, no se modela. Documentada en
  ENTRE-TEMPORADAS.md slice 13.
- REFINAMIENTO MEDIDO de invariante en smoke-economia-ia (no escondido):
  el signo absoluto del neto del tercil débil siempre fue magnitud de ruido
  (+410 pre-cesiones en 5 veranos para 7 clubes, donde UN traspaso vale
  300-2000); las cesiones lo mueven legítimamente a −780 (la conversión
  mueve dinero hacia el grande que vende al cedido devuelto) y la
  correlación fuerza↔neto queda INTACTA en r=−0.42 con y sin cesiones
  (sonda tools/_probe-econloans.mjs). El check pasa a medir lo que el
  diseño invariante exige — la DIRECCIÓN: débil estrictamente más vendedor
  que el fuerte (−780 vs −5030, margen +4250 robusto; rompe si el sesgo se
  invierte de verdad). Harness verde entero tras el refinamiento.

REGRESIÓN COMPLETA VERDE: batería del mundo vivo entera (smoke-cesiones
43/43 nuevo, medias-rendimiento 45/45, economia-ia verde, traspasos verde,
entretemporada 13/13, entretemporada-cantera 24/24,
entretemporada-multiple 25/25, entretemporada-ascensos 40/40,
cantera-regen 24/24, continuidad 31/31, economia-segunda 25/25, contratos
PASS TOTAL, mercado 51/51, grabación verde, filial verde, retro verde) +
npm test 18/18 EN solo + npm run build + huérfanas i18n SIN HALLAZGOS.

OJO APRENDIDO para harnesses futuros: la cirugía de pstats debe conservar
la forma COMPLETA de noteGoal ({team,name,pos,g}) — el render del Pichichi
en la vista partido lee p.team para el crest y una entrada a medio escribir
rompe la vista entera con un error ajeno al motor.

COORDINACIÓN: no se tocó ni app.js ni nada de pantallas — las cesiones
viven enteras en evolution/packboot/league/i18n. La sesión paralela sigue
libre. Deuda de coordinación documentada: la PIEZA 2 (cesiones del y hacia
el usuario, diseño cerrado en la misma sección de ENTRE-TEMPORADAS.md —
ofertas entrantes deterministas, destino externo-abstracto, tratamiento de
crecimiento calibrado) necesita superficie de decisión en UI; la
recomendación de la línea es el marco de decisiones de directiva. NO
implementar sin coordinación con pantallas.

SIGUIENTE TANDA DE ESTA LÍNEA (en orden, leyendo ENTRE-TEMPORADAS.md):
1. El tronco de entre-temporadas queda CON LOS 13 SLICES CERRADOS (0-13).
   La cola viva del documento manda: deudas documentadas de los slices —
   renovación de contratos como decisión del jugador (empleados y
   jugadores, el estado ya está — necesita consumidor de UI), reputación
   sin consumidores reales, la dispersión prime 0.68 vs realidad 2.4 como
   deuda de señal rival, la rama de permanencia en Segunda sin control
   directo de harness (deuda de VERIFICACIÓN, territorio propio), mercado
   de invierno (deuda del tronco — el 53% de las cesiones reales son
   cortas de invierno y el juego no tiene invierno en ninguna parte).
   NINGUNA pieza de mundo se implementa sin medición y diseño cerrado
   previos, siguiendo el protocolo del tronco.
2. Si hay petición expresa del usuario en este documento o en los relevos
   de pantallas, manda ella sobre cualquier cola.

---

## SLICE 12 IMPLEMENTADO Y VERIFICADO — EVOLUCIÓN DE MEDIAS POR RENDIMIENTO (2026-12-13 noche II)

Tanda de implementación completa del slice 12 de entre-temporadas, con los
parámetros cerrados de la medición de brazos (commit 8cc823b) aplicados al
pie de la letra. La curva FIFA manda y el rendimiento de la temporada jugada
modula — el mundo ya cuenta su crónica en las medias.

HECHO:
- `public/js/evolution.js` — el paso modulado: `evolvePlayer(p, pos, adj)`
  suma el ajuste entero al dm que alimenta evolveParams (NO post-hoc), con
  cap [−4,+5], pot techo duro, suelo 0 en CRECIMIENTO, techo +1 en DECLIVE;
  sin adj es bit a bit la curva de siempre. La gramática de nombres
  (shortName/displayName) vive aquí como verdad única — packboot delega.
  `evolveStep` consume el digest del año del paso (memoria por
  `ctx.digests`); funciones puras `rivalDigest`/`userAdjustments` (la misma
  matemática del instrumento de medición — cuantiles interpolados sobre
  TODA la población, ausencia en pstats = 0 goles, guardas y mínimos
  cerrados).
- `public/js/packboot.js` — `cosecharRendimiento()` lee el estado vivo de
  league.js en la transición (app.js NO tocado); la memoria viaja en
  `payload.mdigest` por año de paso (patrón comp); los brokes ±2 se
  construyen resolviendo contra el mundo COMPUESTO.
- `public/js/league.js` — noticias de verano de brote/estancamiento SOLO
  para los ±2 (rivales solo brotes — el suelo rival es −1), gramática
  factual de la casa, categoría Club/Liga. i18n de las 3 plantillas en los
  7 idiomas del patrón del slice 11 + cierre de la huérfana «Dorsales»
  (venía del trasplante de pantallas): `tools/_orphan-i18n.mjs` SIN
  HALLAZGOS.
- Harness propio `tools/visual/smoke-medias-rendimiento.mjs` — 45/45:
  umbrales exactos del digest en población sintética, escalera de la señal
  rica caso a caso, caps del paso, control negativo bit a bit, composición
  cableada con digest vivo extraído por evaluate (15 de 16 clubes difieren
  de la curva pura — la modulación muerde), señal rica end-to-end con
  cirugía de stats (Casillas titular +5 vs Pavón en blanco +2, ambos
  EXACTOS contra la oráculo), noticias ±2 e i18n vivo.
- Harnesses cableados actualizados al patrón del digest vivo (extracción
  por evaluate antes de cada transición, oráculo alimentada con la memoria):
  smoke-traspasos 27/27, smoke-economia-ia 26/26,
  smoke-entretemporada-multiple 25/25, smoke-mercado 51/51.
- DECISIÓN DOCUMENTADA: el −2 (desastre) SOLO existe en la señal rica del
  usuario (prensa relativa ≤ −0.9 con mínimo de partidos + modificador de
  sequía) — la evidencia lo sostiene; en el digest rival no existe. Los
  umbrales exactos de la señal rica (escalera de minutos 0.55/0.30/0.10,
  prensa relativa ±0.4/±0.9, mínimo pj ≥ max(4, ceil(jornadas×0.2))) están
  íntegros en ENTRE-TEMPORADAS.md slice 12 IMPLEMENTADO.
- INVARIANZA descubierta: los conteos de debuts de la regeneración de
  cantera son estructuralmente invariantes al digest (verificado con digest
  extremo ±2 en toda la población) — smoke-cantera-regen no necesitó
  cambios.

REGRESIÓN COMPLETA VERDE: batería del mundo vivo entera (economia-ia 26/26,
traspasos 27/27, entretemporada 13/13, entretemporada-cantera 24/24,
entretemporada-multiple 25/25, entretemporada-ascensos 40/40,
cantera-regen 24/24, continuidad 31/31, economia-segunda 25/25, contratos
PASS TOTAL, mercado 51/51, grabación verde, filial verde, retro verde) +
npm test 18/18 en solo + npm run build + huérfanas i18n sin hallazgos.
Los cambios en league.js/packboot.js no tocan nada que los harnesses de
pantallas consuman (solo la siembra de noticias de offseason y la memoria
del payload — la batería entera arranca carreras y transiciona sin un solo
error JS).

COORDINACIÓN: no se tocó ni app.js ni nada de pantallas — la cosecha vive
entera en packboot/league. La sesión paralela sigue libre para su trabajo.

SIGUIENTE TANDA DE ESTA LÍNEA (en orden, leyendo ENTRE-TEMPORADAS.md):
1. El tronco de entre-temporadas queda CON LOS 12 SLICES CERRADOS (0-12).
   La cola viva del documento manda: deudas documentadas de los slices
   (renovación de contratos como decisión del jugador — necesita UI;
   reputación sin consumidores; la dispersión prime 0.68 vs realidad 2.4
   como deuda de señal rival; cesiones de ≤21) — NINGUNA se implementa sin
   decisión de diseño medida antes, siguiendo el protocolo del tronco.
2. Si hay petición expresa del usuario en este documento o en los relevos
   de pantallas, manda ella sobre cualquier cola.

---

## SLICE 12 — MEDICIÓN DE BRAZOS EJECUTADA, PARÁMETROS CERRADOS (2026-12-12 tarde III)

Tanda de medición de brazos del slice 12 (paso obligatorio previo a la
implementación, según el relevo). Cero líneas de motor tocadas: solo el
instrumento nuevo y documentación. La implementación queda lista para
empezar en la siguiente tanda con los parámetros ya cerrados.

HECHO:
- `tools/visual/mide-medias-brazos.mjs` — instrumento versionado
  (node puro, sin navegador): bucle acoplado T+10 sobre la evolution.js
  VIVA (simular temporada con el modelo exacto de league.js replicado →
  digest por cuantiles → evolveStep real con mercado interior activo +
  modulación post-hoc exacta en medias → repetir). N=40 réplicas por
  brazo, medidas PAREADAS por semilla de temporada (mismos partidos
  entre brazos — las diffs son casi puramente la modulación). Corre en
  ~6 segundos: `node tools/visual/mide-medias-brazos.mjs [N]`.
- Brazos medidos: control (curva pura) / q5 (quintil ingenuo) / q5x
  (quintil con guarda de expectativa) / d9x (decil con guarda).
- VEREDICTO y PARÁMETROS EXACTOS cerrados en docs/ENTRE-TEMPORADAS.md
  (slice 12, al final del bloque) — leerlos íntegros antes de
  implementar. Resumen ejecutivo:
  · El quintil bajo ingenuo es inhonesto (poblado de suplentes sin
    minutos — el 31% de los MED castigados, doble castigo al pobre).
    GANADOR: q5x — quintil p80/p20 con guarda de expectativa en los
    negativos (sequía solo castigada si media ≥ mediana de la
    demarcación: el titular de la ficción; el suplente es no-señal).
  · Porteros FUERA de la modulación rival (corr ratio↔fuerza −0.91:
    la señal es del equipo, no del portero).
  · Sin −2 en rivales (suelo −1; el desastre queda para la señal rica
    del usuario).
  · Mínimos cerrados: destacado DEF3/MED4/DEL7, excelente DEF5/MED7/
    DEL11 con cuantil p97.
  · Salud verificada: inflación +0.18 (techo ±1), bucle rico-más-rico
    NO crece (−0.01±0.01 — pot es el cortafuegos), std prime 0.45→0.68
    (la banda 1.5-2.5 era inalcanzable con la gramática — recalibración
    documentada: el slice aporta causalidad, no varianza por varianza),
    concentración +0.07 share cracks top-4 (coste acotado aceptado).
  · Textura: +2 2.3% | +1 16.7% | 0 72.4% | −1 8.6%.
  · Nota verificada para la implementación: los shorts de leaguePlayers
    son únicos por club por construcción (resolveShortClashes) — la
    resolución club|short → jugador del pack es exacta.

SIGUIENTE TANDA DE ESTA LÍNEA (en orden, según el relevo del tronco):
1. IMPLEMENTACIÓN del slice 12 con los parámetros cerrados (leer el
   bloque íntegro de ENTRE-TEMPORADAS.md antes de escribir una línea):
   a. evolution.js: la modulación entra en evolvePlayer/medStep vía ctx
      del paso (NO post-hoc — el ajuste entra en el dm que alimenta
      evolveParams). Gancho ctx.digest por año, degradación honesta a
      curva pura sin digest.
   b. Cosecha del digest en la transición: app.js extrae de
      L.state.pstats/kstats con resolución exacta contra leaguePlayers
      y entrega a continueSeason — OJO: verificar antes con git
      status/log que la sesión de pantallas no tiene app.js en vuelo;
      si está en vuelo, la cosecha puede vivir entera en
      packboot/league sin tocar app.js (evaluar — de hecho league.js
      conoce S.pstats y es quien llama a packboot para la transición:
      probablemente la cosecha viva en league.js/packboot.js y app.js
      no haga falta TOCARLO en absoluto).
   c. Memoria incremental en el payload (patrón comp): digest compacto
      club|short por temporada; la composición lo consume paso a paso.
   d. Señal rica del usuario en la conciliación (minutos share, nota de
      prensa relativa a la plantilla con mínimo de partidos, goles) —
      sin memoria nueva, el efecto queda horneado en rp.med.
   e. Noticias de brote/estancamiento SOLO para ±2 con gramática
      factual + i18n de los 8 idiomas.
   f. Harness propio smoke-medias-rendimiento.mjs: oráculo en node
      alimentada con el digest extraído EN VIVO por evaluate antes de
      la transición, composición cableada bit a bit, control negativo
      (sin digest = curva pura exacta), control de la señal rica del
      usuario (canterano titular crece más que convocado sin minutos).
   g. Actualización de los harnesses de composición cableados que
      verifican medias post-transición (smoke-entretemporada,
      -multiple, -ascensos, traspasos, economia-ia, continuidad) para
      extraer el digest del juego vivo y alimentar la oráculo — mismo
      patrón en todos.
   h. Verificación completa de la batería del mundo vivo + npm test
      (en solo, no en paralelo con la batería) + build + huérfanas.

OJO de coordinación: la sesión de pantallas sigue sin actividad nueva
desde el trasplante DeepSeek (705f4be/89e85fa de esta tarde). Esta
línea no ha tocado ni app.js ni nada de frontend.

---

## SLICE 12 MEDIDO Y DISEÑADO — EVOLUCIÓN DE MEDIAS POR RENDIMIENTO (2026-12-13 noche II)

Tanda de medición+diseño del slice 12 de entre-temporadas (la pieza 1 del
tronco mundo-vivo: la curva FIFA manda sola y el rendimiento de la
temporada jugada no alimenta nada). Protocolo del tronco cumplido:
medición primero con instrumento versionado, diseño cerrado documentado
en docs/ENTRE-TEMPORADAS.md (slice 12) ANTES de tocar pipeline, cero
implementación en esta tanda — la implementación queda para la siguiente
con la evidencia ya cerrada. No se tocó ni una línea de motor: solo el
instrumento nuevo y documentación.

HECHO:
- `tools/visual/mide-medias-rendimiento.mjs` — instrumento de medición
  versionado (node puro, sin navegador): bloque A (la curva hoy en la
  semilla), bloque C (Monte Carlo N=300 del rendimiento simulado con el
  modelo exacto de league.js replicado) y bloque D (la banda honesta real:
  24853 pares jugador-temporada consecutivos sofifa/sofifa de las cinco
  grandes ligas). Reejecutable con
  `node tools/visual/mide-medias-rendimiento.mjs [N]`.
- Hallazgos clave de la medición (todos en el documento de diseño):
  · La curva ignora el rendimiento por construcción — corr(goles, delta)
    = 0.00 cuantificado. Contradicciones hoy: el 21% de los declives con
    temporada top pierde media igualmente; el 27% de los crecientes sin
    señal sube +2/+3 igualmente.
  · La realidad tiene dispersión que la curva no captura: residual
    real−curva std 2.83, el 53% de los jugadores reales se desvía ≥2 y
    el 31% ≥3. Por fases: CRECIMIENTO −0.79 (muchos jóvenes reales se
    estancan — la curva sobreestima), DECLIVE +1.57 (muchos veteranos
    aguantan — la curva decreta demasiado rápido). NO se recalibra la
    curva en este slice (es el diseño del slice 1): la modulación por
    rendimiento corrige de facto parte de ese sesgo en la dirección
    correcta.
  · La señal rival es ruidosa dentro de demarcación (un delantero medio
    oscila 3-9 goles por pura lotería del sorteo): umbrales por
    cuantiles y magnitudes pequeñas, nunca modulación lineal.
  · Inventario honesto: el usuario tiene señal rica (minutos, notas de
    prensa, goles — Liga y copas); los rivales solo goles de Liga y
    ratio de porteros; NADA cruza el verano hoy.
- Diseño cerrado (íntegro en ENTRE-TEMPORADAS.md slice 12): la curva
  manda y el rendimiento modula con entero acotado (0 el grueso, ±1
  destacado/pobre, ±2 excepcional; total anual capado [−4,+5]; pot
  techo duro intacto; el joven nunca pierde media por una mala temporada
  — se estanca; el veterano que rinde aguanta). Determinismo bit a bit
  por memoria de rendimiento en el payload (el patrón `comp` del slice
  3): digest compacto club|short por temporada cosechado en la
  transición, la composición lo consume paso a paso, la oráculo en node
  lo recibe como input más — los harnesses lo extraen del juego vivo.
  La plantilla del usuario no necesita memoria: su señal rica se consume
  en la conciliación y el efecto queda horneado en rp.med. Economía viva
  intacta: la escala se re-deriva como siempre, sin bucles (los goles
  son de la temporada cerrada, los traspasos del verano posterior).

SIGUIENTE TANDA DE ESTA LÍNEA (en orden):
1. Medición de brazos ANTES de implementar (patrón de los slices 10-11):
   `tools/visual/mide-medias-brazos.mjs` — prototipo de la modulación
   sobre la composición viva con las temporadas simuladas en node
   (simular temporada → digest → evolucionar modulado → repetir a T+10).
   Brazos: control (curva pura) vs umbrales candidatos (cuantiles y
   mínimos por demarcación). Medir: inflación de medias de la liga
   (techo ±1 contra control), dispersión resultante en prime (objetivo
   std ~1.5-2.5 — hoy 0.4, realidad 2.4), bucle rico-más-rico
   (corr med↔goles no puede crecer), concentración de talento y salud
   posicional. Con el veredicto, cerrar los parámetros exactos en el
   documento y ENTONCES implementar.
2. Implementación: ajuste en evolution.js (medStep + modulación por
   digest), cosecha del digest en app.js→continueSeason, memoria en el
   payload, señal rica del usuario en la conciliación, noticias ±2 con
   gramática factual + i18n. Harness propio smoke-medias-rendimiento.mjs
   (oráculo alimentada con el digest extraído en vivo, composición
   cableada, control negativo de carrera sin digest=curva pura).
3. Actualización de los harnesses de composición cableados (los que
   verifican medias post-transición) para alimentar la oráculo con el
   digest vivo.

OJO de coordinación: la sesión de pantallas cerró el trasplante DeepSeek
esta misma tarde (705f4be/89e85fa) — territorio de pantallas ocupado por
ella mientras siga viva. Esta línea no la ha tocado.

---

## TRASPLANTE DEEPSEEK DE ALINEACIÓN — TERMINADO Y VERIFICADO (2026-12-13, sesión de pantallas)

La página íntegra de DeepSeek (`deepseek_html_20261212_c3667f.html` en
Descargas, la que el usuario eligió: «la quiero tal cual pero adaptada a
nuestros datos dinámicos», alcance «todo funcional dentro de la página»)
ES ahora la superficie de toda la familia de plantilla. Commits:
`945a09f` (trasplante funcional) + `35c16ac` (familia unificada) + el
cierre de esta sesión (honestidad de staff, snapback de rechazos, fotos).

HECHO — arquitectura final:
- `public/alipro.html` es la página transformada. Expone `window.PCFALI`
  con PL keyed por ids sintéticos numéricos (la página coerciona con `+`),
  state (xi/bench/out/form/tk/ins/train/inj), F (las 12 formaciones del
  motor en sus mismas coordenadas — no hay transformación), DYN (cabecera/
  pie/staff computados), render, swap, fit, etc. `window.PCFALI_DYN` y
  `window.seedStaff` también expuestos.
- El puente en app.js: `seedAliPro` siembra todo (plantilla real con
  evidencia pf/pf2 para posiciones finas, stats, contratos de la línea de
  evolución, parte médico pasivo, especialistas por takersInXI, seguros
  por nivel, entrenamiento del motor, staff real); `dumpAliPro` vuelca por
  digest-polled cada 500ms (swaps validados con snapback, formación por la
  vía canónica que re-deriva la pizarra pro, dorsales, tiradores
  move-to-front en pen/fki/fkd/cki/ckd, entrenamiento por setTraining,
  seguros por setInsuranceTier). Si el motor RECHAZA una escritura
  (asegurar a un lesionado, tope de entrenamiento) la página se resiembra
  — nunca muestra un estado que el modelo no aceptó.
- Familia unificada: las entradas Alineación/Dorsales/Tiradores/
  Entrenamiento/Lesionados/Seguros/Estadísticas de la barra montan la
  MISMA página con su pestaña interna; navegar entre ellas conmuta la
  pestaña dentro del iframe vivo sin remontar (intercepción en open()).
  Las píldoras internas de la página se ocultan en modo integrado
  (`body.integrado`) — una sola fila de navegación. Las pantallas viejas
  de entrenamiento/lesionados/seguros/estadísticas están RETIRADAS.
- El editor profundo de tiradores (listas ordenadas completas — más rico
  que el modelo simple de la página) sobrevive como pantalla `tiradorespro`
  enlazada desde Tácticas.
- Modo integrado de la página: cabecera interna oculta (redundante con el
  cromo del juego), compactación moderada, suelo de 185px al campo (el
  flex lo estrangulaba a 82px), pie de convocatoria con `min-height` por
  el mismo motivo. OJO: `.foot` colapsa a altura 0 por el flex del layout
  si no se le pone suelo — comportamiento críptico documentado aquí.
- Seguros escalonados en el motor: 4 niveles (0-3), prima proporcional
  (premPct/premMin por nivel), cobertura 50/80/100%, migración por
  tolerancia en `insuranceTier` (booleano true viejo = tier 3). El texto
  de la póliza total menciona la ficha durante la baja — VERIFICAR que el
  motor la paga realmente antes de presumir de ello (pendiente abajo).
- El panel de entrenamiento muestra al PREPARADOR real (rol staff
  `preparador`) con su nivel y el ritmo exacto del motor (0.7+0.15×nivel);
  el parte médico al médico/fisio real. El segundo entrenador real con su
  trabajo honesto (analiza rival y cubre bajas — NO suaviza posiciones).
- Fotos reales cosechadas: overlay sobre el avatar generado por qid
  extraído del id runtime (regla documentada: Q\d+ salvo posicionales
  sintéticos). Funcionan donde la página usa playerAvatar.
- fit honesto por zonas: secundaria −4% / fuera −14% fijos documentados,
  la Z() entiende posiciones gruesas de nuestras formaciones.

VERIFICADO: `tools/visual/smoke-alineacion-ds.mjs` 16/16 PASS cero
errores JS (siembra, swaps, formación con re-derivación pro, dorsales,
tiradores, entrenamiento, seguros, seis pestañas, persistencia); npm test
18/18; smoke-tactica-real 0 fallos; el clic real de las flechas de póliza
vuelca al modelo (probe _probe_ins_ui.mjs).

PENDIENTE inmediato en esta línea:
1. ~~Honestidad póliza total~~ — VERIFICADO y cerrado: injuriesWeek ya
   implementa wageCover («La aseguradora cubre nóminas de lesionados» en
   el ledger para asegurados tier 3 lesionados). El texto es honesto.
2. El campo sigue compacto a resoluciones bajas (185px de suelo) — el
   diseño respira a 1080p+. Si el usuario lo quiere mayor, la palanca es
   compactar más las tarjetas fijas del aside o dar scroll interno.
3. El harness viejo smoke-alineacion-pro.mjs sigue obsoleto en el repo
   (era de la arquitectura anterior) — candidato a borrado.
4. Calificación sigue siendo pantalla propia (no es parte de la página) —
   correcto así, es del juego.
5. Lesionados con aseguradora: la página no sabe que un lesionado no
   puede asegurarse — el motor rechaza y hay snapback, pero la UX sería
   mejor deshabilitando las flechas en tarjetas de lesionados.

## ECONOMÍA VIVA DE CLUBES IA — SLICE 11 IMPLEMENTADO Y VERIFICADO (2026-12-13 noche)

El mercado interior del mundo divergente ya mueve DINERO con la dirección
histórica del fútbol — el chico vende, el grande compra — y el jugador lo
VE en las noticias del verano con precios de época. Medición primero
(`tools/visual/mide-economia-ia.mjs` — la fotografía económica del mundo —
y `tools/visual/mide-eco-sesgo.mjs` — los brazos del sesgo candidato),
diseño cerrado documentado en `docs/ENTRE-TEMPORADAS.md` (slice 11) ANTES
de codificar, implementación solo con la evidencia a favor. Harness propio:
`tools/visual/smoke-economia-ia.mjs` — **26/26 PASS, 0 errores JS** — con
el mecanismo verificado en node (calibración de la escala 20/20 exacta
contra el registro, cero suma exacta, r fuerza↔neto **−0.42** en 5 veranos
contra el −0.03 del control sin sesgo, tercil fuerte comprador neto −4290,
débil vendedor +410, los débiles ponen 2.1× más en el mercado) y el cableado
end-to-end bit a bit (count/volume/precios EXACTOS contra la oráculo en T+1
Y T+2, noticias tasadas con cifras de época exactas, control negativo del
arranque, i18n vivo).

HECHO (leer el slice 11 de ENTRE-TEMPORADAS.md antes de tocar nada de esto):
- `strengthOfSquad` en evolution.js: la escala económica de cada club se
  DERIVA de su plantilla viva (media de los 14 mejores ×2 −84, acotada
  [52,95]) — exacta contra world.json en el arranque, co-evolucionante con
  el mundo divergente. SIN estado de caja explícito (la medición lo
  condenó: superávit universal monótono = mentira contable sin textura).
- Sesgo CV en `transferMarket`: inquietud modulada por la escala del
  origen (×1.6 el colista → ×0.55 el grande — el chico escucha ofertas)
  y ruleta determinista ponderada por la escala del destino (peso s−45)
  entre los tres más necesitados — la corrección posicional del slice 10
  intacta. La escala se re-deriva en vivo tras cada movimiento del verano.
  El mercado del primer verano pasó de 37 a 44 movimientos — documentado
  y justificado por la medición; la oráculo de los harnesses ES la
  evolution.js viva, así que ambos lados del cable derivan del mismo
  código y smoke-traspasos sigue verde sin más cambio que la aserción de
  precio (ver abajo).
- Tasación en packboot: `marketPriceFlat(med, key)` extraída a gramática
  única de módulo (la MISMA fórmula plana del catálogo del usuario, sin
  el descuento del director — un solo precio de mercado en el juego).
  payload.offseason.transfers porta top-3 con `price`, count y `volume`
  total del verano.
- Noticias en league.js + 3 plantillas × 8 idiomas en i18n.js: la agregada
  lleva «…moviendo {v} millones.» y las individuales «…por {p} millones.»,
  formateadas a época con moneyEraK al sembrar (euros: ÷166.386). Fallback
  honesto a las plantillas sin precio para payloads legados.

HALLAZGO de regresión — deuda de harness cruzada SALDADA en esta tanda:
`smoke-contratos.mjs` llevaba roto desde el trasplante DeepSeek de la
alineación (945a09f, sesión de pantallas): el contrato
`A.SQUAD.starters/bench/uncalled` desapareció del iframe alipro y la
sección de ficha reventaba en excepción (no era fallo de aserción — el
harness entero moría). Reparado al contrato post-trasplante (PL keyed por
id de página, cada entrada con `contract`) — **28/28 PASS** de nuevo.
OJO para la sesión de pantallas: cuando un trasplante cambia los
internals expuestos de un iframe (PCFALI/PCFPRO/…), conviene avisar en el
relevo — los harnesses de la línea de motor los consumen.

Regresión entera en verde tras la pieza: economia-ia 26/26, traspasos,
entretemporada 13/13, entretemporada-cantera 24/24,
entretemporada-multiple 25/25, entretemporada-ascensos 40/40,
cantera-regen 24/24, continuidad 31/31, economia-segunda 25/25,
contratos 28/28, mercado 51/51, grabación, filial, retro, npm test 18/18
(en solo — en paralelo con la batería falla por contención), build,
huérfanas i18n 0.

TRONCO MUNDO-VIVO que queda (candidatos de la próxima tanda de esta
línea, en orden del relevo):
1. **Evolución de medias por rendimiento** (slice 12 — la curva FIFA
   manda sola; el rendimiento de la temporada jugada no alimenta).
   MEDICIÓN PRIMERO: cuánto ruido hay en las medias de la curva contra el
   rendimiento real; diseño cerrado documentado ANTES en
   docs/ENTRE-TEMPORADAS.md. Cuidado con el determinismo bit a bit — la
   regla de oro de la línea.
2. Deudas documentadas del tronco (no implementar sin decisión):
   cesiones (la vía real de los ≤21), mercado de invierno, ofertas IA al
   usuario, traspasos de/hacia sintéticos de ascensos, caja real de
   clubes IA visible al vender/comprar el usuario (la medición del slice
   11 condena la caja explícita como estado — pero la VISIBILIDAD de una
   escala derivada al negociar es otra pieza posible), ligas extranjeras.
3. Deuda viva del mundo base medida en la línea (ajena a los slices 10 y
   11): el colapso estructural a T+12+ de las plantillas más finas
   (minSize 8→3→1, demarcaciones vacías) por deriva retiradas/hornadas —
   la regeneración equilibra la media pero no la varianza entre clubes.

---

## SMOKE-MERCADO REESCRITO AL CONTRATO REAL — DEUDA DE HARNESS SALDADA (2026-12-13)

La única deuda roja de la batería queda CERRADA: `tools/visual/
smoke-mercado.mjs` reescrito al contrato del mercado vivo — **51 PASS,
0 fallos, 0 errores JS** en dos pasadas completas. El contrato viejo
esperaba 12 fichas de fábrica y dinero exacto de lista; el mercado real
son 32 entradas (agenda base 12 + bolsa de ojeo F1.5 12 + internacional
F3.4 8) y el precio lleva el descuento ALEATORIO del director deportivo
que `migrateOrInit` siembra en cada arranque — esa era la fuente del
flakey: la economía exacta ahora se verifica contra `transferPrice()`
del motor medido EN VIVO antes de firmar, nunca contra el precio de
lista. Lo verificado, en tres secciones:

- **A) Estructura del arranque Madrid 2000/01**: 32 entradas únicas
  (base 12 med≥68 ordenada desc con topes POR≤2/resto≤4; bolsa 12 con
  cuotas de especie EXACTAS extra 3/joven 3/raro 2/veterano 2/inferior
  2; internacional 8 — en 2000/01 todas europa porque el digest no
  documenta otras regiones y el relleno va por pura media); unicidad
  club-agnóstica de qids; cuarentena del club del usuario; clubes
  domésticos resolviendo a equipos aliaseados; banda determinista de la
  fórmula plana en las 32 entradas; el modal pinta EXACTAMENTE
  visibleTransfers (base siempre, bolsa según staff — 16-19 visibles
  según la tirada) con habilitadas==asequibles y pie «sin rastrear» con
  la cifra exacta; fichaje real por UI con economía exacta contra
  transferPrice, ledger, noticia, contractEnd y persistencia por
  «Cargar liga».
- **B) Horquilla del club pobre** (Numancia): presupuesto 616 vs 832
  del Madrid, ≥1 asequible a precio de LISTA (garantía determinista sin
  descuento), mayoría del catálogo cerrada a lista (21/32) y menos
  puertas que el rico (11 vs 24 asequibles a lista).
- **C) La PRUEBA VIVA del mercado post-mercado-interior**: transición
  a 2001/02 sin fichajes del usuario — TODA entrada doméstica real
  (t-Q*) del mercado re-derivado está en el club que la oráculo en node
  dice, con posición y media EXACTAS (22 entradas auditadas, 0
  violaciones): un traspasado NO puede salir en el mercado como si
  siguiera en su club viejo. Control explícito de movidos documentado
  como vacuo en la práctica (los movidos med 68-78 no entran en el top
  del catálogo — la pertenencia cableada es la prueba fuerte no vacua).
  Los sintéticos de ascendidos no alcanzan el mercado en T+1 (sus
  medias quedan bajo el umbral — conteo informativo).

Con esto la batería queda entera en verde y el mercado tiene
verificación viva antes de tocar economía. OJO aprendido para futuros
harnesses: el staff inicial nace en migrateOrInit con calidad aleatoria
— cualquier chequeo de dinero/visibilidad que dependa del staff debe
medir el fx EN VIVO, nunca asumir valores de fábrica.

TRONCO MUNDO-VIVO que queda (candidatos de la próxima tanda de esta
línea, en orden del relevo):
1. **Economía viva de clubes IA** (caja y presión — el mercado interior
   ya mueve fichas; ahora no mueve dinero). MEDICIÓN PRIMERO y diseño
   cerrado documentado ANTES en docs/ENTRE-TEMPORADAS.md (slice 11).
   OJO de diseño ya apuntado: el dinero de traspaso entre clubes es
   interno y cero suma — lo que el jugador VE es caja de rivales cuando
   le venden/compran, precios en las noticias del mercado interior y
   presión económica que explique las ventas (el descendido vende, el
   grande compra). Pensar en la medición de ligas reales como
   calibración antes de diseñar.
2. **Evolución de medias por rendimiento** (la curva FIFA manda sola —
   el rendimiento de la temporada jugada no alimenta). MEDICIÓN
   PRIMERO: cuánto ruido hay en las medias de la curva contra el
   rendimiento real; diseño cerrado documentado ANTES (slice 12).
   Cuidado con el determinismo bit a bit — la regla de oro de la línea.

---

## TRASPASOS IA ENTRE CLUBES — SLICE 10 IMPLEMENTADO Y VERIFICADO (2026-12-13)

El mercado interior del mundo divergente queda CERRADO end-to-end en el
commit `df972b2`: cada verano los clubes reales de la liga mueven fichas
entre ellos (37 traspasos intra-liga en el primer verano de La Liga
2000/01 — banda real medida 30-76/verano). Diseño cerrado y medición de
calibración en `docs/ENTRE-TEMPORADAS.md` (slice 10) — leerlo antes de
tocar la maquinaria del mercado IA. Harness propio:
`tools/visual/smoke-traspasos.mjs` — **25/25 PASS, 0 errores JS** — con
composición cableada bit a bit contra la oráculo en node en T+1 Y T+2
(la acumulación del mercado), cuarentena del usuario, cero suma y control
negativo del arranque.

HECHO:
- `transferMarket` en evolution.js, último acto de evolveStep: inquietud
  determinista por identidad+año (16% el corriente, 5% la estrella),
  protegidos los ≤21 y los debutantes del propio verano; casación por
  necesidad posicional + encaje de nivel (med en [avgDst−6, avgDst+8]),
  estrella solo sube, crack en prime no baja, topes y suelos por club.
- `evolvePack` devuelve `moves` (los del último verano); packboot los
  porta en `payload.offseason.transfers` (top-3 displayName'd/aliaseado
  + count, SIN precio — deuda viva documentada); league.js siembra el
  diario: agregada primero, individuales ascendentes (bombazo arriba),
  plantilla bombazo solo med≥80, 3 plantillas × 7 idiomas.
- Regresión entera en verde: entretemporada 13/13, cantera 24/24,
  multiple 25/25, ascensos 40/40, cantera-regen 24/24, continuidad 31/31,
  economia-segunda 25/25, contratos 28/28, filial, retro, grabación,
  npm test 18/18, build, huérfanas i18n 0.
- Hallazgo documentado: duplicado PREEXISTENTE en la semilla
  ESP-LL-2000-01 (Q10547163 Jonathan López en Numancia Y Valencia —
  defecto del pack de datos, ajeno al mercado; la unicidad lo absorbe).

---

## CONTRATOS DE AÑOS PARA JUGADORES — SLICE 9 IMPLEMENTADO Y VERIFICADO (2026-12-12 tarde IV)

La petición expresa encolada al final de este documento («en plantilla hay
que añadir contratos de años, ya lo haremos mejor») queda CERRADA end-to-end
en el commit `004de8a`. Diseño cerrado documentado ANTES de implementar en
`docs/ENTRE-TEMPORADAS.md` (slice 9) — leerlo antes de tocar la maquinaria
contractual. Harness propio: `tools/visual/smoke-contratos.mjs` — **28/28
PASS, 0 errores JS** — con la descripción completa de lo verificado en
AGENTS.md (sección Verificación).

HECHO:
- **Modelo**: `p.contractEnd` es el AÑO de fin absoluto (no cuenta atrás).
  Asignación determinista en el arranque por bandas (veteranos 1-2,
  estrellas 4-5 med≥82, jóvenes protegidos 3-4, rotaciones 2-3 — la edad
  manda sobre la estrella) por `PCF.evolution.contracts.yearsFor`, la
  gramática compartida que usan arranque (derive), fichajes (sign),
  promociones (promote), renovaciones y migraciones. La ficha de
  alineación YA estaba cableada y pinta el año en toda la plantilla.
- **El congelado salarial es real entre temporadas** (la mentira que se
  saldó: antes newState re-derivaba el sueldo de toda la plantilla a
  mercado cada verano). contractEnd y wage cruzan por toPackShape →
  derive → payload → newState; invariante verificado bit a bit en dos
  veranos aunque la media evolucione.
- **Verano contractual en continueSeason, tras la evolución** (la
  retirada manda sobre el contrato — nadie renueva para colgar las botas):
  veredicto determinista por identidad+año (`shouldExit` — base 6%,
  +34/+16 por veteranía, +16 prescindible, −4 estrella de la casa,
  acotado [2,85]). Renovación en banda con revalúo EXACTO a mercado (el
  wage se borra y newState lo re-deriva con la media/edad nueva — el
  coste real de renovar al crack que creció) o salida libre honesta con
  noticia en el diario, traducida a los 7 idiomas. La salida muerde ya
  en jugadores REALES sin cirugía (Bodo Illgner se marchó libre en la
  primera transición del harness — la rotación existe). El libre VUELVE
  AL MUNDO por la composición si es real con qid (abstracción
  documentada — no hay mercado de agentes libres en v1).
- **Migración sin subir VERSION por las dos vías**: save/load
  (normalizeContracts) y primera transición — los legados firman «hoy»
  entero, nunca expiran en el verano de la migración.
- **Regresión entera en verde**: entretemporada 13/13, cantera 24/24,
  continuidad 31/31, multiple 25/25, ascensos 40/40, cantera-regen 24/24,
  economia-segunda 25/25, grabación verde, alineación-pro 21/21 (sin
  regresión en territorio de la sesión de pantallas), filial y retro 0
  errores, npm test 18/18, build, huérfanas i18n 0.
- OJO harness aprendido: los nombres viajan displayName'd (apellido en
  mayúsculas) en noticias y payload.offseason — comparar insensible a
  caso. Y el caso de salida en cirugía NO puede ser un veterano 34+
  porque la retirada del verano mandaría sobre el contrato.

DEUDA VIVA que queda (documentada en el slice 9, no implementar sin
decisión): la decisión del USUARIO en renovaciones (hoy veredicto
determinista — el estado ya está para cuando la UI la quiera consumir;
es territorio de la sesión de pantallas), cláusula de rescisión (el
hueco de la ficha lee p.clause en guion), mercado de agentes libres,
descuento por último año de contrato en el mercado, contratos de clubes
IA. Y **deuda de harness preexistente descubierta en la regresión**:
`tools/visual/smoke-mercado.mjs` falla en HEAD desde antes de esta tanda
(contrato obsoleto: espera mercado de 12 fichas y bandas de precio de
fábrica, pero el mercado actual son 32 entradas con bolsa de ojeo F1.5 e
internacional F3.4; además los chequeos de dinero exacto son flakey por
el descuento aleatorio del director deportivo en transferPrice). No es
regresión de contratos — verificado corriéndolo en HEAD limpio (9 fallos
sin esta tanda). Reescribirlo es tarea de verificación de mercado, no de
pantallas.

**La siguiente tanda** vuelve al orden del tronco: con la línea SoFIFA
cerrada (I.7-I.11) y los contratos implementados, los candidatos del
tronco de mundo vivo son economía viva de clubes IA, traspasos IA entre
clubes o evolución de medias por rendimiento — todo motor/datos, sin
pantallas. Medición primero y diseño cerrado documentado antes de
implementar, como siempre. OJO: antes de elegir, comprobar si la sesión
de pantallas sigue activa (`git log --oneline -15`) — si lleva horas sin
actividad el territorio de pantallas queda libre y manda la cola de
peticiones expresas del usuario.

---

## SOFIFA: TECHO DE CANTERA CON POT REVISADO — SLICE I.10 IMPLEMENTADO Y REGENERADO (2026-12-12 tarde III)

Cierre de la ÚLTIMA pieza abierta de la línea SoFIFA: la decisión de
valores de I.10 (techo de cantera vs pico realizado de carreras
completas). La medición del candidato «pot revisado de la última versión
medida» lo SOSTUVO con matices y se implementó la unión con gate T=4.
Diseño, medición completa por estratos y trampas rechazadas en
`docs/ROADMAP.md` sección I.10-bis — leerla antes de tocar
`youth_intake.py`. Sonda versionada: `tools/db/medir_pot_revisado.py`
(+ JSON homónimo) y el barrido de diseño `medir_pot_revisado2.py`
(+ JSON homónimo), ambos versionados. Verificador reproducible:
`tools/db/verificar_pot_revisado_i10.py` — exit 0.

HECHO:
- **Medición primero, decisión por evidencia** (la regla permanente de la
  línea): el defecto NO era de cola — producción dejaba el techo por
  debajo del pico realizado en el 29.2% de P1 (primera v15-20) y el
  **54.9% de P2** (primera v5-14, la era FIFA Index: más de la mitad de
  las carreras reales eran imposibles en juego). El pot revisado de la
  última versión con margen genuino es evidencia excelente en el estrato
  severo (MAE 2.58 vs 12.10 de producción) y corrige la euforia de los
  ≤19 en sentido contrario (EA revisa a la baja a los cracks que no
  fueron). Kanté 62→90 = su pico exacto; Saliba 73→89; Laimer 68→84;
  Busquets 68→88.
- **Trampas medidas y rechazadas**: la unión libre sin gate hereda y
  amplifica la euforia preexistente (56.8% inflados en ≤19); los caps
  planos pot1+4/+7 matan el rescate severo (el rescate necesita
  exactamente los saltos grandes); el raw sin guarda de esclavitud
  arrastra el techo al ovr de fin de carrera (el 51.7%/71.5% de las
  últimas versiones de 20-23/24+ traen pot=ovr esclavizado — ese número
  no es evidencia de techo, es el cierre de desarrollo de EA).
- **Diseño cerrado — unión con gate T=4**: `pot = max(pot_prod, revisado)`
  solo cuando `revisado − prod ≥ 4`, con el revisado tomado de la última
  versión del pid con `pot > ovr` estricto (misma guarda de esclavitud
  documentada en I.9 — nunca valores inventados, la evidencia es siempre
  un pot real escrito por EA). En el barrido (n=43207): catastrófico
  36.6% → 29.9%, inflación prácticamente intacta (25.2%→26.6%), solo el
  9.9% de los techos cambia (mediana cero — cola pura por construcción)
  y en la cola tocada el 75-80% de jugadores MEJORA con mejora media de
  3.5-4.1 puntos de error en los tres estratos de edad. La unión NUNCA
  baja un techo correcto; carreras censuradas neutras por construcción
  (compatible con I.8/I.9); `estimate()` senior intacto.
- **Verificación reproducible exit 0**: población 78123, cambian 6391
  (8.2%), mediana de diff de los cambios 6 puntos, cero techos
  inventados, cero evidencia de versiones esclavizadas, contrafactual de
  la guarda activo (11219 cambiarían sin ella — la guarda importa),
  end-to-end == réplica en muestra de 300. Anclas end-to-end en verde:
  Kanté 62→90, Saliba 73→89, Laimer 68→84, Sergio Busquets 68→88;
  controles sin cambio correctos: Jon Martín 82, Comuzzo 84, Yarek 83,
  Vitor Roque 79, Modric 70, Oriol Busquets 85 (control euforia intacto).
- **Efecto real medido en producción** (réplica sobre el youth_intake
  regenerado): 16050 subidas de 133287 juveniles sofifa (12.0%), CERO
  bajadas. Ejemplos reales: Malick Thiaw 79→84, Raúl Moro 80→84.
- **Contratos intactos verificados en los packs regenerados**: Yamal
  81/95, Endrick 77/91, Güler 78/88, Vitor Roque 76/88 [sofifa],
  Lewandowski pot == media 88 (doble contrato: ni evidencia vecina ni
  pot esclavizado), cantera 2021-22: Jon Martín 82, Gonzalo García 82,
  Yarek 83, Comuzzo 84, cero juveniles heurísticos > 80.
- Regeneración completa ejecutada y verificación end-to-end en verde:
  `npm test` 18/18, `npm run build`, smoke-retro / smoke-sofifa /
  smoke-2010 / smoke-2024 / smoke-filial PASS y smoke-cantera-regen
  24/24 — los contratos censurados intactos en vivo y el mundo vivo
  de entre-temporadas sin regresión (los debuts no dependen del
  potential: la transición real→sintético sigue exacta).

**Con esto la línea SoFIFA queda CERRADA por completo** (I.7-I.11): las
tres piezas objetivas de calidad de datos y la decisión de valores de
I.10 resuelta por medición en la dirección del espíritu PCF (el juvenil
que llegó a crack PUEDE llegar en el juego) sin comprar inflación.
Deudas menores documentadas no prioritarias: canal sin-dob de I.11
(47 pares, requiere fuente externa tipo Wikidata medida primero) y los
440 pares dob+nombre_parcial del censo (homónimos probabilísticos sin
decisión segura — no implementar). La siguiente tanda es la VÍA B del
orden grande del usuario: composición panorámica de pantallas o mundo
vivo/entre-temporadas — leer la especificación «Trabajo pendiente
2026-12-09» referenciada en AGENTS.md y la cola de peticiones expresas
al final de este documento (contratos de años encolados por el usuario).

## SOFIFA: DUPLICADOS DE IDENTIDAD (IVICA OLIĆ ASCII/UNICODE) — SLICE I.11 IMPLEMENTADO Y REGENERADO (2026-12-12 noche III)

Primera deuda objetiva de la línea de medias reales, encolada desde I.9:
pids duplicados de la MISMA persona por variantes ASCII/unicode u otros
artefactos upstream fragmentaban la carrera medida y —peor— ROMPIAN el
propio join (los fragmentos empataban en todas las capas de desambiguación:
'Ivica Olić|1979-09-14' caía en `ambiguo_nombre` con 19 filas de pack a
heurística). Diseño, censo reproducible, trampas rechazadas y verificación
completa en `docs/ROADMAP.md` sección I.11 — leerla antes de tocar
`sofifa_import.py`. Sonda versionada: `tools/db/medir_identidades_duplicadas.py`
(+ JSON homónimo; el cache `..._evidencia.json` de 21 MB es regenerable y NO
está versionado). Verificador reproducible:
`tools/db/verificar_identidades_i11.py` — exit 0 — que reconstruye el
índice pre-I.11 en memoria con `PCF_NO_DUPMERGE=1` y compara contra la
predicción del censo.

HECHO:
- **Censo primero, regla medida por estratos** (`medir_identidades_duplicadas`):
  432277 pares candidatos, el espacio homónimo puro contabilizado como
  control negativo. Criterio final clase (a): dob exacta real (el `*-02-29`
  es placeholder upstream, no evidencia — misma guarda de I.9) + sin vetos
  estructurales (carreras paralelas en conflicto = gemelos; club distinto
  en misma versión) + UNA evidencia de pila: fold igual / subconjunto /
  transliteración fuerte (2 pares r1>=0.9/r2>=0.8, tokens len>=5).
  RECHAZADOS por la medición y documentados: el canal sin-dob (el monónimo
  'Cristiano' casaba con 8 Cristianos distintos), el primer token solo
  ('Kevin Nicholson'/'Kevin Henderson'), primer token + 2 tokens (dobles
  nombres compuestos tipo 'Juan Carlos'), el solape de apellidos solo
  (hermanos Romero/Mier/Braaten: gemelos futbolistas de verdad).
- **Resultado del censo**: 165 pares / 164 grupos limpios (163 de tamaño 2
  y la cadena de 3 de Júlio César Coelho de Moraes, validada hub-spoke;
  1 grupo contaminado degradado entero), 135 fragmentos complementarios
  (60 con un lado en FIFA 05: el artefacto del cambio de ids v5 es la clase
  dominante) + 30 solapados consistentes, +188 mediciones huérfanas
  reincorporadas. Anclas en verde: Olić en (a); gemelos da Silva y Romero,
  grupo dob de Vitor Roque y Nikolić×2 fuera.
- **Implementación mínima** (`_merge_duplicate_identities` al final de
  `load_index`, tras solidespoke y antes de índices/curva; recomputación
  dinámica determinista en cada carga): canónico = pid con más mediciones,
  unión de mediciones por versión, en solape intra-versión gana la más
  completa (naturalmente SoFIFA sobre FIFA Index), JAMÁS valores
  inventados. Los nombres absorbidos sobreviven como **aliases indexados
  en by_norm** — la verificación end-to-end cazó que sin aliasing 3 claves
  perdían el join ('Júnior Moraes', 'Thiago Rodrigues', 'José Correa') — y
  que la consistencia en solapados era imprescindible (sin ella se colaban
  los hermanos gemelos CJK Morisaki/Matsuda: 12 pares de más).
- **Verificación reproducible exit 0**: paridad exacta censo/implementación
  (164/165/329), conservación exacta de mediciones (324447-324400=47, los
  conflictos resueltos), cero inventadas, cero jugadores fuera de grupos
  tocados bit a bit, carrera Olić v5-v17 completa, gemelos intactos,
  barrido de las 58489 claves reales pre/post: **cero claves pierden el
  join, cero migraciones ajenas al grupo**, 59 rescatadas + 20 migraciones
  internas.
- **Efecto real medido en la regeneración** (diff del informe de join):
  `ambiguo_nombre` 3786 → **3225 (−561 filas rescatadas)**, `dob+nombre`
  +730, `sin_match` intacto — la cobertura sube por rescate, no por falsos
  positivos. Join global 299031 → **299606/382328 (78.4%)**.
- Regeneración completa ejecutada y verificación end-to-end en verde:
  `npm test` 18/18, `npm run build`, smoke-retro / smoke-sofifa /
  smoke-2010 / smoke-2024 / smoke-filial PASS y smoke-cantera-regen 24/24.
  Contratos I.9 intactos en juego: Yamal 81/**95**, Endrick 77/**91**,
  Güler 78/**88**, Vitor Roque 76/**88**, Lewandowski 88/**88** (doble
  control veterano), cantera Jon Martín **82**, Gonzalo García **82**,
  Comuzzo **84**, Yarek **83**.
- NO se tocó `public/js`: la línea es pipeline offline puro.

SIGUIENTE PASO RECOMENDADO — en orden:
1. **Si se retoma I.10** (la única decisión de valores abierta de la línea
   SoFIFA): medir el candidato «pot revisado de la última versión medida»
   con la misma validación hide-and-estimate estratificada; no escribir
   pipeline hasta que mejore MAE global y documente estratos. La ancla
   ingenua del pico realizado está CONDENADA por la medición (no reabrir).
2. Deudas objetivas menores que el censo I.11 dejó documentadas y
   cuantificadas para futuras tandas: el canal sin-dob (47 pares con
   nombre fuerte pero sin evidencia segura — solo implementable si entra
   una fuente externa de dobs tipo Wikidata) y los 440 pares (b)
   dob+nombre_parcial (homónimos probabilísticos sin decisión segura).
3. Si se cierra temporalmente la línea SoFIFA, volver al orden grande del
   usuario: composición panorámica integrada o mundo vivo/entre-temporadas.

---

## SOFIFA: RESCATE SOLIDESPOKE DE POT/DOB DE V25 — SLICE I.9 IMPLEMENTADO Y REGENERADO (2026-12-12 noche)

Tanda encolada desde I.8: los scans `artifacts/fc24plus/solidespoke_fc25.csv`
(fin de ciclo FC 24, 2024-07-08) y `solidespoke_fc25_june.csv` (fin de ciclo
FC 25, 2025-06-03) no se cargaban. Diseño, mediciones, trampas rechazadas y
verificación completa en `docs/ROADMAP.md` secciones I.9/I.10 — leerlas antes
de tocar `sofifa_import.py`. Sondas versionadas: `medir_solidespoke.py`,
`medir_sol2.py`, `medir_sol3.py` (+ JSON homónimos; reconstruyen el índice
pre-I.9 desactivando los scans en memoria). Verificador reproducible:
`tools/db/verificar_solidespoke_i9.py`.

HECHO:
- **Rescate aditivo, no importación del scan**: `_load_solidespoke()` solo
  rellena `pot` de mediciones v25 sin potencial, `dob` de pids sin fecha y
  tokens de nombre. NUNCA crea jugadores ni mediciones, nunca toca el
  `overall_rating` ni positions/club de fin de ciclo (el ovr revisado
  incorpora forma de temporada: +1.46 de media en ≤21 años; rompería el
  ancla launch-day). Preferencia junio (misma v25) y fallback julio para
  ausentes tipo Vitor Roque.
- **Guarda de esclavitud pot=ovr cazada por la verificación end-to-end**:
  EA copia pot=ovr al terminar el desarrollo (100% de veteranos 34+ en el
  scan de junio). Ese número no es evidencia de techo sino el ovr revisado
  replicado; Lewandowski llegó a fallar el control con pot 89 por su gran
  final de temporada. Solo entra margen genuino `pot > ovr_scan`; los
  veteranos quedan correctamente en `pot == media` por la maquinaria
  preexistente.
- Fills exactos verificados: **8260 junio + 2194 fallback julio = 10454**
  mediciones v25 con pot real (de 16161); **315+308=623/857** dobs
  rescatados; 0 ovr cambiados, 0 mediciones/jugadores nuevos, 0 pot fuera
  de v25 tocado, 0 dob preexistente pisado, 0 artefactos nuevos `02-29`.
- Impacto honesto en techos de cantera: **969 cambian (693 suben, 276
  bajan, diff media +2.02)**. Las bajadas son sustitución de inferencia
  vecina por evidencia medida de la propia versión (Comuzzo 86→**84**,
  Jon Martín 84→**82**); las subidas rescatan huecos estructurales
  (Vitor Roque **88**, dob 2005-02-28, scan de julio).
- Regeneración completa ya ejecutada (`tools/db/regen_calib.cmd`, log en
  `tools/db/regen_calib.log`): 1358 temporadas, join global
  **299031/382328 (78.2%)** (+133 joins netos por dob/tokens), 49822
  juveniles inyectados. En juego verificado: Yamal 81/pot **95**, Endrick
  77/**91**, Güler 78/**88**, Vitor Roque 76/**88**, Lewandowski 88/**88**
  (doble control veterano), cantera Jon Martín **82**, Gonzalo García **82**,
  Comuzzo **84**, Yarek **83**.
- Regresión en verde: `npm test` 18/18, `npm run build`, smoke-retro /
  smoke-sofifa / smoke-2010 / smoke-2024 / smoke-filial PASS y
  smoke-cantera-regen 24/24. Regresión permanente actualizada en
  `tools/visual/smoke-2024.mjs` y en la sección de verificación de AGENTS.
- NO se tocó `public/js/app.js`, `league.js` ni `styles.css`. La línea de
  cohesión sigue CERRADA.

VALIDACIÓN I.10 YA EJECUTADA, SIN IMPLEMENTAR: el ancla ingenua del pico
realizado queda CONDENADA (MAE 3.464 vs 2.847 de la curva; todos los
umbrales quirúrgicos peores). La incoherencia lógica existe (Kanté/Modric/
Busquets con techos imposibles), pero EA también era ciego ante los late
bloomers. Queda documentada como decisión de valores en ROADMAP I.10:
fidelidad EA (no tocar) vs alcanzabilidad PCF (candidato nuevo a medir:
pot revisado de la última versión, no pico desnudo). NO implementar la
ancla ingenua.

SIGUIENTE PASO RECOMENDADO — en orden:
1. **Duplicados de identidad tipo Ivica Olić (ASCII/unicode)**: pieza
   objetiva y acotada de calidad SoFIFA. Medir censo de pids duplicados de
   la misma persona, diseñar fusión por evidencia de club/dob/nombre con
   controles negativos y solo entonces implementar. Es la siguiente deuda
   de datos sin decisión de valores pendiente.
2. Si se retoma I.10, primero medir el candidato «pot revisado de la última
   versión medida» con la misma validación hide-and-estimate estratificada;
   no escribir pipeline hasta que mejore MAE global y documente estratos.
3. Si se cierra temporalmente la línea SoFIFA, volver al orden grande del
   usuario: composición panorámica integrada o mundo vivo/entre-temporadas.

---

## SOFIFA: TECHO DE CANTERA CON EVIDENCIA VECINA — SLICE I.8 IMPLEMENTADO Y REGENERADO (2026-12-12 tarde)

Tanda encolada desde I.7: los 1986 debutantes de FC25 (primera medición en
v25, filas sin pot) quedaban con techo de cantera por curva simple,
sistemáticamente conservador. Medición, validación, diseño y evidencia
completos en `docs/ROADMAP.md` sección I.8 — leerla antes de tocar
`youth_intake.py`. Sonda reproducible: `tools/db/medir_cantera_vecinos.py`
(+ JSON homónimo y `_cambios.json`); verificador end-to-end:
`tools/db/verificar_cantera_i8.py`.

HECHO:
- **La validación condenó la unión incondicional antes de escribir código**:
  habría tocado 6466 qids (Busquets 68→89, Luis Suárez 72→91 — espejismos
  por euforia EA de vecinos lejanos). El cruce distancia×completitud del
  hide-and-estimate la invalidó en todos los estratos salvo uno: carrera
  CENSURADA con vecino a distancia ≤2 mejora claro (MAE 3.18→2.54 en d1);
  carreras completas empeoran SIEMPRE (el pot EA de jóvenes queda +2.25
  por encima del pico realizado — contamina). Variante final V1 validada
  como la mejor: MAE global 3.06→2.95, sesgo −1.33→−0.71.
- **Regla implementada (mínima, en `fifa_ceiling`)**: solo cuando la
  primera medición carece de pot, la carrera está censurada (ninguna
  medición a edad ≥24) y el vecino fwd más cercano con pot está a ≤2
  versiones: `potencial = max(techo_curva, pot_vecino)`, clamp 62-95
  intacto. Monótono al alza. Controles en producción todos en cero:
  primera medición con pot, sin vecino, completas con vecino cercano y
  censuradas con vecino lejano no cambian. Heurística intacta (máx 79).
- **Impacto y verificación tras regeneración completa** (~35 min con el
  lanzador documentado): 674 qids del intake cambian (508 del caso v25,
  diff media +6.17), 950 entradas youth en packs servidos — diff exacto
  contra baseline: 950/950 correctas, 405/405 qids cubiertos, 0 cambios
  inesperados. Reconocibles en packs y EN JUEGO (smoke-2024): Comuzzo
  71→**86** (= real FC26) en la Fiorentina, Jon Martín 72→**84** en la
  Real Sociedad, Gonzalo García 73→**82** en el Real Madrid, Yarek 85.
  Efecto colateral honesto del corte top-12: 9 altas/11 bajas marginales
  (ej. el United 2019-20 ahora llena su cantera con Garnacho 85/Mainoo 84
  y el marginal de 75 cae — el slice funcionando). Regresión: npm test
  18/18, build, smoke-retro/sofifa/2010/2024/filial PASS, smoke-cantera-
  regen 24/24. Regresión permanente: aserciones I.8 en `smoke-2024.mjs`.
- **Límite estructural descubierto**: Jauregizar NO sirve como verificación
  en pack — su primera etapa senior registrada es el Bermeo FT (2019), que
  no está en el registro; entra en la cantera del Bermeo 2016-2019. Su
  techo SÍ sube a 88 en el intake; es límite preexistente de datos.
- NO se tocó `public/js/app.js`, `league.js` ni `styles.css`. La línea de
  cohesión sigue CERRADA.

HALLAZGO DE REBOTE (medido, NO implementado — candidato principal de la
siguiente tanda de datos, diseño pendiente en ROADMAP I.8 final): la era
FIFA Index infravalora carreras COMPLETAS porque la extrapolación ignora
el pico realizado medido — 851 jugadores con gap >10 (Kanté techo 62 vs
pico real 90, Busquets 68 vs 89, Mandanda 64 vs 85). El fix no es la
vecina (ruido validado) sino anclar el pico realizado; radio de explosión
grande (16913 jugadores, techos que BAJAN además de subir) y preguntas de
diseño propias — exige su propio slice con validación.

SIGUIENTE PASO RECOMENDADO — en orden:
1. **Caso Vitor Roque / cobertura upstream v25** (investigación ya
   avanzada en esta sesión, barata de cerrar): su fila v25 (pid 276589,
   dob vacío) es la única del índice pese a estar en FC24/FC26 reales.
   Resuelto el misterio del «pot oculto»: el 85 de su fila en
   fc25_ea_launch.csv es el PAC — la fuente NO tiene pot, la regla es
   correcta. Pero sí se descubrió que (a) no existe en fc24_belkin.csv ni
   en fc26_rovnez.csv — cobertura upstream real, no pid divergente (los 4
   pids con su dob 2005-02-28 son otras personas: Buchmann, Moreno,
   Mullen, Kosidis); y (b) **`artifacts/fc24plus/solidespoke_fc25.csv` y
   `solidespoke_fc25_june.csv` NO se cargan en el índice** y traen bio con
   fecha de nacimiento («born 28 February 2005») — candidato a rescatar
   los 857 solo-FC25 sin dob y quizá mediciones v25 ausentes. Medir qué
   aporta solidespoke antes de diseñar.
2. Duplicados tipo Ivica Olić (ASCII/unicode): fusión de identidades por
   evidencia de club — pieza mediana.
3. El defecto FIFA Index del pico realizado (ver HALLAZGO arriba) — pieza
   grande de la siguiente tanda de datos, con su propia validación.
4. Pieza pequeña de UI si se busca variar: i18n de `tacpro.html` con
   harness i18n (revisar antes cómo i18n.js convive con el iframe sembrado
   vía seedTacPro/PCFPRO en app.js).

---

## SOFIFA: POTENTIAL DE FC25 RESCATADO EN JUVENILES CENSURADOS — SLICE I.7 IMPLEMENTADO Y REGENERADO (2026-12-12 mañana)

Tanda de prioridad alta encolada: la deuda medida del potential de FC25
infravalorado en juveniles. Diseño completo, validación del estimador y
evidencia de implementación en `docs/ROADMAP.md` sección I.7 — leerla
antes de tocar el pipeline de medias. La sonda reproducible es
`tools/db/medir_potential_vecinos.py` (+ JSON homónimo).

HECHO:
- **Medición primero, con una lección de diseño real**: el potencial SÍ
  muerde en juego hoy — es el techo de crecimiento de `evolution.js` y se
  ANCLA AL PACK SEMILLA de la carrera (un techo mal puesto en 2024/25 es
  permanente: Endrick estaba med 77 pot 77, literalmente incapaz de crecer).
  Y la primera pasada de la sonda descartó el fix ingenuo: usar la vecina
  EN SUSTITUCIÓN del pico hubiera bajado 7343 techos correctos de la era
  FIFA Index (Koulibaly 89→77 por el pot que EA le daba en FIFA 15). El
  defecto es solo la CENSURA de carrera del juvenil de FC25 (cobertura
  terminada en v26 años antes de su pico).
- Validación hide-and-estimate no circular (escenario v25 exacto): la regla
  vieja censurada tiene MAE 4.41 (12.5 en ≤19 años); la evidencia vecina
  la deja en MAE 2.25. Implementada la regla F2 — unión de máximo acotada:
  `pot = max(pico_carrera, evidencia_vecina)` SOLO para mediciones sin pot,
  edad ≤23 y carrera censurada (ninguna medición a edad ≥24); interpolación
  fwd+bwd; la rama curva y los >23 no se tocan. Dos métodos auxiliares en
  `sofifa_import.py`, nada más — el join queda bit a bit igual (78.2%).
- Regeneración completa con `tools/db/regen_calib.cmd` vía
  `tools/db/lanza_regen.ps1` y verificación end-to-end en packs servidos:
  Endrick 77→**91** (= pot real FC26), Yamal 89→**95**, Güler 81→**88**,
  Cubarsí 82→**88**; controles: Koulibaly mantiene 89, Lewandowski 88=media,
  0/16161 divergencias sonda-vs-implementación, 0 filas cambian de media,
  0 curvas, 0 veteranos. `npm test` 18/18, `npm run build`, smoke-retro/
  sofifa/2010/2024 PASS. Regresión permanente: aserciones de potencial del
  slice añadidas a `smoke-2024.mjs` (Yamal/Endrick/Güler + control veterano).
- NO se tocó `public/js/app.js`, `league.js` ni `styles.css` (íntegro en
  pipeline offline). La línea de cohesión sigue CERRADA.

SIGUIENTE PASO RECOMENDADO — en orden de evidencia ya medida:
1. **Techo de cantera de `youth_intake.py` con evidencia vecina** — ya
   medido en esta sesión (sin implementar): 1986 jugadores tienen su
   primera medición en v25 y para 889 el techo de cantera subiría con el
   pot de v26 (diff media +5.47; Jauregizar 72→88 = real, Comuzzo 71→86 =
   real). Es la pieza donde el potencial más muerde en el espíritu PCF.
   Diseño pendiente (la lógica de techo de cantera es por curva desde la
   primera medición, distinta de estimate()); exige regenerar la cadena de
   nuevo porque youth_intake corre antes que generate_attributes — hacerlo
   en una sola tanda con cualquier otro cambio de pipeline que se acumule.
2. Pids duplicados de la misma persona (Ivica Olić ASCII/unicode): fusión
   de identidades por evidencia de club — pieza mediana. OJO: también
   explican parte de los 868 v25 sin vecinos (caso Vitor Roque: solo existe
   su fila v25 en el índice pese a estar en FC24/FC26 reales — investigar
   si es pid divergente o cobertura upstream antes de diseñar).
3. 857 jugadores solo-FC25 sin dob; errores de mes/día upstream — límites
   documentados, quizá irrescatables.
4. Si se busca pieza pequeña de UI: i18n de `tacpro.html` (hoy español
   fijo) — vertical slice con harness i18n, revisando antes cómo i18n.js
   convive con el iframe sembrado vía seedTacPro/PCFPRO en app.js.

---

## SOFIFA: INVENTARIO MEDIDO + SLICE DE LAS CAPAS DOB IMPLEMENTADO Y REGENERADO (2026-12-12 madrugada)

Tanda de prioridad alta encolada: inventario del estado de las medias
reales FIFA/FC vía SoFIFA + vertical slice. El inventario completo medido,
el diseño del slice y la evidencia de implementación quedan en
`docs/ROADMAP.md`, sección «Inventario medido del estado SoFIFA
(2026-12-12)» I.1-I.6 — leerla antes de tocar el pipeline de medias.

HECHO:
- Inventario medido de verdad (sonda `tools/db/inventario_sofifa.py` +
  JSON): cobertura por era en packs servidos, holdout honesto de la curva
  (MAE 1.63 a distancia 1, 2.67 a distancia 2), muestras reconocibles
  correctas (Messi 90/94, Ronaldo pre-fix como caso límite, Batistuta como
  límite ESTRUCTURAL: no existe en ninguna versión FIFA05+), higiene del
  pipeline sin deriva.
- El inventario descubrió dos bugs reales del join, no sospechados:
  (1) `dob_cercano` era una FÁBRICA DE FALSOS POSITIVOS — 1337/1343 joins
  con solape de 1 solo token en nombre compuesto, validación por club
  solo 5% ('Möckel' llevaba las medias de 'Panucci' en producción, ~7493
  filas contaminadas); (2) `ambiguo_nombre` abortaba la cascada antes de
  las capas de fecha que existen justo para desambiguar (Ronaldo, Cafu,
  Adriano, Edu, Muriel caían a heurística).
- Slice implementado en `tools/db/sofifa_import.py` (diseño cerrado antes
  del código en ROADMAP I.5): ambigüedad no terminal con dob + dob_cercano
  endurecido (mononimio / solape ≥2 / evidencia translit de 2 pares) +
  unescape de entidades HTML (109 nombres de FIFA Index). Regeneración
  completa de la cadena con `tools/db/regen_calib.cmd` lanzada desacoplada
  con `tools/db/lanza_regen.ps1` (nuevo; OJO: el script es `.cmd` no
  `.bat`, y el WMI crudo no propaga el cwd — usar el ps1).
- Verificado end-to-end en packs servidos por vite: Ronaldo Inter 2000/01
  74 heurística → 83 sofifa_curva; Muriel 88 heurística inflada → 80
  directa; Cafu 89, Adriano 81, Edu 77; los FP caen a heurística honesta;
  control negativo Adriano-homónimo correcto; cola heurística desinflada.
- Regresión en verde: `npm test` 18/18, `npm run build`, smoke-retro /
  smoke-sofifa / smoke-2010 / smoke-2024 PASS con valores documentados
  intactos. Join global del pipeline 298898/382328 (78.2%) — la bajada
  neta es la descontaminación buscada, documentada con números en I.6.
- NO se tocó `public/js/app.js`, `league.js` ni `styles.css` (el slice fue
  íntegramente pipeline offline). NO se reabrió la línea de cohesión.

SIGUIENTE PASO RECOMENDADO — candidatos documentados en ROADMAP I.6, en
orden de honestidad de datos:
1. **Potential de FC25 conservador en juveniles** (medido: diff media
   +3.83 vs FC26 real del mismo pid; casos tipo Nyoni 64 vs 84). El fix es
   evidente y acotado (usar el potential de la medición vecina del mismo
   pid cuando exista) pero el potencial apenas muerde en juego hasta la
   línea de entre-temporadas — valorar hacerlo entonces o como pieza
   pequeña de calidad de datos con test de contrato.
2. Pids duplicados de la misma persona (Ivica Olić ASCII/unicode): fusión
   de identidades por evidencia de club — pieza mediana.
3. 857 jugadores solo-FC25 sin dob; errores de mes/día-mes invertido
   upstream (Luis Alberto, Lima) — límites documentados, quizá
   irrescatables.
4. Si se busca pieza pequeña de UI: i18n de `tacpro.html` (hoy español
   fijo, deuda explícita) — vertical slice con harness i18n.
La línea de cohesión sigue CERRADA (bloque inferior) — no reabrirla salvo
cambio del modelo de desgaste/rotaciones o petición expresa del usuario.

---

## LÍNEA DE COHESIÓN CERRADA CON NÚMEROS — TRUEQUE ACEPTABLE, SIN COSTE ESTRUCTURAL (2026-12-11 noche V)

Tanda de cierre de la línea de cohesión. Diseño previo, inventarios completos
y decisión quedan en `docs/TACTICA-COHESION.md` §8 — leerlo antes de reabrir
esta línea.

HECHO:
- Criterio fijado ANTES de medir: no exigir que el desacople sea «malo»,
  exigir que no sea gratis ni dominante. Umbrales explícitos de beneficio
  material, coste físico material y dominancia frente a alternativas
  coherentes.
- Inventario residual medido con la sonda nueva
  `tools/_probe-exploit-residual.mjs` (Málaga-Zaragoza J1, cirugía save/load,
  N=20000 por brazo, 7 brazos). Desacople terminal: GC **−0.041 ±0.008**,
  GF +0.011 ±0.017, difG +0.052 ±0.018, pero paga **−0.61 forma/partido** y
  **+1.10 ±0.46pp** de lesión. No domina: el coherente alto mejora mucho la
  diferencia total; el muro defiende al menos igual con mucho menos coste.
  Conclusión: es una opción más de la frontera ataque/defensa/desgaste, no
  un exploit gratis.
- Inventario de marcaje medido con `tools/_probe-marking-inventory.mjs`:
  coberturas DEF/MED/DEF+MED/TODO y cruce 3×3 presión×bloque. El beneficio
  de DEF+MED es constante (−0.0220 concedeMul) en todas las celdas con
  cohesión 100 — NO crece con presión baja —, cuesta −0.0092 atkMul y +0.18
  wear; en desacople geométrico baja al 80% por la erosión ya existente.
  Marcaje en bloque bajo es futbolísticamente legítimo. Término DESCARTADO,
  sin penalización inventada.
- DECISIÓN: salida a) — se declara el trueque aceptable y **la línea
  geométrica queda cerrada sin implementar coste estructural**. No se tocó
  `public/js/league.js` ni `public/js/app.js` ni `public/css/styles.css`;
  tampoco harnesses permanentes. Las dos sondas son evidencia reproducible,
  no regresión permanente.
- Regresión del subconjunto obligatorio en verde: ambas sondas nuevas PASS,
  `tools/_probe-geocoh.mjs` PASS (control 100/1.0000/1.0000 y desacople
  70/1/30 intactos), `npm test` 18/18, `npm run build` PASS.

SIGUIENTE PASO RECOMENDADO: la línea de cohesión NO debe reabrirse salvo
cambio del modelo de desgaste/rotaciones o decisión nueva del usuario. La
siguiente prioridad alta encolada es la spec de **medias reales FIFA/FC vía
SoFIFA** en `docs/ROADMAP.md` (sección «Spec: medias reales FIFA/FC»); antes
de proponer trabajo hay que leer esa spec y lo ya verificado por
`smoke-sofifa.mjs`, `smoke-2010.mjs` y `smoke-2024.mjs`, porque parte está
hecha. Pieza pequeña pendiente si se busca algo acotado: i18n de
`tacpro.html`, hoy español fijo.

---

## COHESIÓN GEOMÉTRICA — SLICE PRESIÓN/BLOQUE CERRADO Y MEDIDO (2026-12-11 noche IV)

Tanda de auto_devin sobre la línea de cohesión. Diseño, implementación,
medición y regresión quedan en `docs/TACTICA-COHESION.md` §6-§7 — leerlo
antes de continuar la línea.

HECHO:
- La cohesión ya lee el primer desacople geométrico: presión y bloque en
  signos opuestos. Fórmula exacta: zona muerta 0.15 en `pressNorm` y
  `blockDev`, `pressBlock = min(excesoPress/0.85, excesoBlock/0.85)` solo
  si los signos se contradicen, `geomPenalty = 30·pressBlock` restado de la
  cohesión. `proAdvancedView` expone `pressNorm/blockDev`; el informe expone
  `pressBlock/geomPenalty`. No se tocó ni un coeficiente de agregación, ni
  wear, ni afinidad, ni clamps.
- Neutralidad verificada: control 100 y 1.0000/1.0000 bit a bit;
  moderado/extremo/muro tienen `pressBlock=geomPenalty=0` exactamente.
  El exploit terminal presión máxima + bloque hundido pasa de cohesión 100
  a 70 y de concedeMul 0.9233 gratis a 0.9387 ejecutado al 80%.
- Amplitud/carriles NO entra: la contradicción ya la cobra `widthFocus` y
  sería doble contabilidad. Cruces de flechas DESCARTADOS con evidencia:
  una rotación canónica 8/9 produce exactamente un cruce literal, así que
  el detector castigaría fútbol correcto. Marcaje individual sin presión
  sigue sin medir: no se decidió en este slice.
- Teatro verificado sin flechas: `smoke-tactica-real` tiene sección final
  del desacople (barrido 2500 semillas, 16 rupturas, 16/16 actores con
  presión pautada, semilla UI con ruptura al 73' y línea factual
  cohesión 70/ejecución 80). No hay tipo de evento nuevo ni metadato en save.
- Monte Carlo: quinto brazo permanente `desacople` en
  `tools/visual/mide-tactica-real.mjs`. N=1000 PASS como regresión; N=4000
  como medida: GC −0.049 ±0.017 contra control (z≈−2.9), GF +0.023 ±0.037
  (ruido), compatible con el concedeMul esperado. Sonda permanente nueva:
  `tools/_probe-geocoh.mjs`, 0 fallos; `tools/_probe-cohsplit.mjs` quedó
  actualizado y reconstruye el canal implementado con error de máquina.

⚠️ COLISIÓN DE COMMITS, no negociable al leer el historial: mientras esta
tanda se verificaba, la sesión paralela commiteó `7bd0124` (pizarra simple
arrastrable de GENERAL) y ese commit arrastró el diff ya escrito de
`public/js/league.js` — exactamente la implementación geométrica. Por tanto
el motor está en HEAD bajo un mensaje que no menciona cohesión. NO se
reescribió historia. Esta sesión no tocó `public/js/app.js` ni
`public/css/styles.css`; su commit cierra diseño, documentación, sondas y
harnesses. Además `smoke-tacpro.mjs` se adaptó a la UI en dos niveles
(entrar por AVANZADAS; Tiradores/Alineación desde GENERAL), sin tocar
producto.

REGRESIÓN VERDE de la tanda: smoke-tactica-real 0 fallos; mide-tactica-real
N=1000 y N=4000 0 fallos; mide-roles 0 fallos con ortogonalidad de afinidad
exacta (`1.0611673268736996` en ambos brazos); smoke-tacpro PASS repetido
contra el HEAD final; smoke-grabacion PASS; smoke-predefinidas PASS;
smoke-continuidad 31/31; smoke-tactica-general PASS contra el HEAD final;
`npm test` 18/18; `npm run build` PASS.

RESIDUO VIVO — la línea NO queda cerrada del todo:
1. La cohesión por sí sola no puede hacer malo el exploit: con el suelo de
   ejecución 0.70, incluso el máximo castigo deja un beneficio defensivo de
   unos −5.37pp; en cohesión 70 queda −6.13pp. El exploit ya no es gratis ni
   invisible, pero puede seguir siendo un trueque viable. Si se quiere que
   sea tácticamente malo hace falta un coste estructural explícito del hueco
   entre líneas, con diseño y Monte Carlo propios. NO subir simplemente el
   coeficiente 30: el piso de ejecución hace que apenas movería nada.
2. Marcaje individual sin presión sigue sin inventario numérico.
3. Deuda vieja: i18n de tacpro.html; selector manual de rol/consejos del
   segundo; poda cosmética de la UI táctica muerta.

SIGUIENTE PASO RECOMENDADO: cerrar la línea con números, no con intuición —
primero medir si el exploit residual domina al muro/coherente en un banco
comparativo suficientemente grande y si el marcaje sin presión tiene alguna
contradicción real; después decidir documentadamente si entra el coste
estructural del hueco o se declara el trueque aceptable y se cierra la
línea. Si esa decisión queda tomada, la prioridad alta siguiente es la spec
de medias reales FIFA/FC vía SoFIFA en `docs/ROADMAP.md`.

---

## TÁCTICA EN DOS NIVELES — TERMINADA Y VERIFICADA (2026-12-12 noche, commits d24dd1f + 7bd0124)

Petición del usuario (2026-12-11 noche): «lo que vemos ahora debería ser la
parte de avanzadas; faltaría una más normal donde poder mover simplemente
el esquema, guardar esquema y tácticas predefinidas y lo típico, presión,
etc.» — sin perder opciones, minimalista y claro a la vista. HECHO:

- GENERAL (pestaña por defecto): LA PIZARRA SIMPLE ARRASTRABLE — el campo
  vertical clásico PCF donde mueves cada jugador de posición (petición
  expresa: «te has dejado la parte del campo donde muevo cada jugador»).
  Las once chapas del once real arrastrables escriben attackPos/defensePos
  del plan activo en las coordenadas del modelo rico (vertical pintado =
  horizontal del modelo rotado 90°); conmutador Con balón/Sin balón; la
  línea dorada del bloque se ve en el campo Y se arrastra, sincronizando
  el slider en vivo — tres mandos para UN número honesto. Coherencia
  bit-exacta verificada: lo arrastrado en general aparece en la pro
  (0.92 vs 0.92). Además: rejilla de minicampos para el sistema,
  slider de presión 0-4 que ES la altura del bloque (un solo canal honesto
  con la línea arrastrable de la pizarra), enfoque de carriles, cuatro
  predefinidas (Equilibrado/Cerrojo/Contragolpe/Asedio = sistema + dibujo
  de fábrica + bloque + carriles en un gesto), esquemas guardados con
  nombre (instantánea completa del plan activo, hasta 8) y selector de
  plan A/B/C. Todo escribe el MISMO modelo vivo tactics.pro — cero estado
  duplicado. Verificado en vivo: un preset aplicado en General aparece en
  la pizarra pro de Avanzadas con su dibujo y su etiqueta.
- AVANZADAS: la pizarra pro trasplantada intacta en su pestaña.
- proFactoryPositions exportado en league.js: una sola fuente de verdad
  geométrica compartida por setFormation y la táctica simple.
- Harness: tools/visual/smoke-tactica-general.mjs — 21/21 PASS, cero
  errores JS. Regresiones en verde: npm test 18/18, smoke-tactica-real 0
  fallos tras el refactor. i18n de las cadenas nuevas en los 7 idiomas.
- OJO colisión resuelta en la sesión: auto_devin commiteó a4c4203 (la
  coherencia de setFormation que estaba sin commitear en el árbol) y
  150ad0b (COHESIÓN REAL — la decisión del usuario ya implementada) y en
  el proceso el refactor de proFactoryPositions se perdió del disco; se
  reaplicó sobre HEAD y va dentro de d24dd1f. Lección: commitear cada
  pieza de league.js en cuanto pase node --check, nunca dejarla cruda.

DEUDA VIVA de la línea de táctica tras esta sesión:
- i18n de tacpro.html a los 7 idiomas (aceptada por el usuario al querer
  la página tal cual — hoy español fijo).
- Residual viejo de la letra b): selector manual de rol (decisión de
  diseño documentada en TACTICA-PARIDAD.md §4) y consejos del segundo
  conscientes de los roles del once.
- Poda cosmética de CSS/i18n de la UI táctica muerta pre-trasplante.

---

## COLA DEL USUARIO (2026-12-11 mediodía, petición explícita): TÁCTICA — paridad completa con la pizarra original

El usuario ha encargado EXPRESAMENTE esta línea y en este orden de
prioridad ("a, b y c"). Referencia original viva:
`C:\Users\jquin\Downloads\pizarra_t_ctica_simulador_2d.html`
(~99 KB, autocontenida). **Estado tras la tarde IX: letra a) TERMINADA
y verificada; la pieza grande de la b) (planes A/B/C, incluido el XI
manual como identidad del plan en 24ff6f1) TERMINADA y verificada; la
letra c) TERMINADA EN SUS TRES PIEZAS — c1 visibilidad causal en el
partido real, c2 medición end-to-end con decisión documentada y c3
reajuste acotado del canal de flechas implementado y re-medido contra
el criterio (TACTICA-PARIDAD.md §8). La cola a+b+c queda así CERRADA
en lo implementable sin decisión del usuario. Quedan: el residual de
la b) —absorbido en gran parte por la línea del trasplante, ver la
sesión tarde IX— y la deuda de honestidad de la cohesión cosmética,
que es PREGUNTA PENDIENTE PARA EL USUARIO** — el detalle está en
docs/TACTICA-PARIDAD.md secciones 4 a 8. Lo implementado:

a) PARIDAD VISUAL TOTAL — HECHO: lienzo protagonista (~806px medidos,
   sin scroll en el stage), estela cónica + sombra del balón, carriles
   de ataque iluminados con toggle por clic y gobierno en la simulación
   (solo cuando PRIORIZAN — con los tres encendidos no hay bonus),
   guías de flechas en ejecución, línea de presión visible al defender,
   marcador TV con puntos de kit + reloj EN VIVO pulsante + ocasiones
   claras, crónica coloreada por tipo, cartel de gol con marco y
   subtítulo, 14 roles inferidos de los params reales con icono en
   chapa + badge de media + leyenda + desgaste por rol (staminaDrain).

b) planes tácticos A/B/C — HECHO: tres identidades completas (Base /
   Contra / Asedio, los nombres del original) con su formación, su
   dibujo, sus flechas y su XI manual, conmutables de un clic
   desde la cabecera de tácticas y desde la boardbar del laboratorio; el dibujo vivo se
   archiva/restaura por casilla y persiste. RESIDUAL pendiente:
   afinidad posicional en el badge, consejos del segundo conscientes
   de los roles del once (hasOpenWinger/hasTargetMan/hasFalse9 del
   original) y la decisión de diseño del selector manual de rol
   (hoy el rol se infiere — más honesto; el override sería mentira
   en reposo, documentado en TACTICA-PARIDAD.md §4).

c) LAS FLECHAS EN EL PARTIDO REAL — c1 HECHO: la crónica real ya
   muestra con honestidad causal los goles de excedente táctico, las
   intervenciones defensivas y una línea factual de informe, sin cambiar
   la distribución del motor. Verificado end-to-end con
   tools/visual/smoke-tactica-real.mjs. c2 HECHO: medición real con
   tools/visual/mide-tactica-real.mjs (N=4000×4 brazos sobre el mismo
   prepartido por cirugía save/load) — el dibujo sensato ya da +6% de
   goles (z=4.6) y el extremo +10-11%; amplificación general NO
   justificada; reajuste acotado del canal de flechas SÍ, con propuesta
   exacta y verificación en docs/TACTICA-PARIDAD.md §7.4. c3 HECHO
   (tarde IX): reajuste implementado exactamente como se decidió
   (attackRuns 0.085→0.110, defenseRuns defensivo 0.070→0.085, nada
   más) y re-medido — las cuatro exigencias del criterio pasan y las
   flechas ya son el canal individual mayoritario del dibujo sensato
   (TACTICA-PARIDAD.md §8). Deuda aparte: la cohesión del informe es
   cosmética — decidir con el usuario si entra de verdad en el modelo
   o deja de presentarse como coste.

OJO coordinación: la línea entre-temporadas sigue con auto_devin
(slice 8 CERRADO y verificado en tarde V — ver el bloque de sesión
inmediatamente debajo; lo siguiente de esa línea es la deuda viva del
relevo: renovación negociada de empleados, reputación con consumidores
o la alternativa SoFIFA). Esta cola es territorio INDEPENDIENTE
(tacsim.js/app.js táctica) — ejecutable en paralelo sin colisión casi
total, salvo app.js compartido en puntos pequeños.

## SESION 2026-12-11 (tarde IX): TÁCTICA — c3 reajuste del canal de flechas implementado y re-medido — VERIFICADO

- CONTEXTO/coordinación: HEAD `fa9a708` intacto; la línea del trasplante
  no tiene commits nuevos desde `98ab85b` (tarde II) — su paso 3 (el
  puente: montaje iframe + datos reales) sigue PENDIENTE y sin arrancar.
  Pregunta de coordinación resuelta antes de codificar: el trasplante es
  de UI/modelo de pizarra, pero el puente al motor del partido es y será
  `tacticalReport()` de league.js — en cualquiera de los dos diseños del
  paso 3c (volcar la página al estado viejo o migrar el modelo al rico),
  lo que la página dibuje acabará alimentando el mismo informe que entra
  en el Poisson. Ergo c3 sobre los coeficientes NO era trabajo muerto:
  el reequilibrio flechas↔sliders se traslada a cualquier modelo que
  alimente el informe. Ejecutado tal cual.
- IMPLEMENTADO (exactamente §7.4.2, sin una coma de más): en
  `tacticalReport()` de public/js/league.js — `attackRuns` en atkMul
  0,085→**0,110**; `defenseRuns` defensivo en concedeMul 0,070→**0,085**;
  los canales `run` de `_influence` (`attackRunPos`/`defenseRunPos`)
  movidos a los mismos coeficientes porque son la contribución real que
  la crónica narra. Inventario completo de usos de los coeficientes en
  league.js (es lo que cambió y lo que NO): NO se tocaron el coste
  cruzado (`attackRuns`×0,032 en concedeMul, `defenseRuns`×0,018 en
  atkMul — el precio del dibujo se queda como estaba), ni sliders, ni
  caos, ni wear, ni caps (0,86-1,15 / 0,84-1,18), ni presión, ni
  marcaje. No hay más apariciones de esos coeficientes en el código:
  app.js solo consume `tacticalReport()`. Comentario honesto junto a
  los coeficientes explicando el porqué (medición c2, tarde VIII).
- MEDIDO (re-medición con el mismo banco Málaga-Zaragoza J1, cirugía
  save/load, N=4000×4 brazos, mismas series de semillas — 0 errores JS,
  0 fallos de coherencia). Verificación contra el criterio de §7.4.2,
  LAS CUATRO EXIGENCIAS PASAN:
  · extremo atkMul 1,102→**1,127** — no supera 1,13 ✓ (clavado a la
    predicción ~1,125; lejos del cap 1,15). Goles +0,302→**+0,348
    ±0,038** (z=9,2); firma ofensiva 25,0→29,6%.
  · moderado 1,057→**1,064** (+0,7pp, no se infla más de +1pp ✓).
    Goles +0,171→+0,182 ±0,037 (z=4,9). Sus flechas cortas apenas
    ganan — no se regala nada al que no dibuja.
  · muro concedeMul **0,840 exacto — sigue en el clamp** ✓ (el canal
    defensivo bruto sube a +7,8pp pero el techo es el techo).
  · validación interna ratio≈atkMul en tolerancia: desvíos 0,0040 /
    0,0034 / 0,0003 (tol. 0,05) ✓. Costes de forma inalterados y
    exactamente teóricos; control neutro con 0 firmas en 4000.
  · Descomposición (sonda canales): en el moderado las flechas pasan de
    +2,2pp de +5,7% (un tercio del efecto) a **+2,9pp de +6,4% — el
    canal individual mayoritario (~45%)**, por encima de cualquier
    slider suelto. Era exactamente el defecto de equilibrio medido en
    c2. Tabla completa antes/después y lectura honesta en
    docs/TACTICA-PARIDAD.md §8 (nueva, entera).
- VERIFICADO (regresión obligatoria): smoke-tactica-real.mjs VERDE con
  RESEMBRADO AUTOMÁTICO documentado — el scan de 300 semillas por
  cirugía encontró la 110 para gol+parada sin tocar el harness, y sus
  frecuencias son coherentes con la medición (31/110 ≈ 28% ofensiva
  vs 29,6% medida: no es rotura del acoplamiento, es el mismo modelo
  con más excedente). smoke-tactica.mjs VERDE (0 errores, 0 fallos —
  el laboratorio entero con los coeficientes nuevos). npm test 18/18.
  npm run build ok. Sin claves i18n nuevas — no procedía
  smoke-i18n-tactica (no hay cadenas nuevas).
- DECISIÓN sobre el residual de la b) — NO EJECUTADO, con criterio
  documentado: las dos piezas vivas (afinidad posicional coloreada en
  el badge de las chapas; consejos del segundo conscientes de los
  roles del once con hasOpenWinger/hasTargetMan/hasFalse9) son trabajo
  sobre la superficie VIEJA (tacsim.js/pestañas) que la orden expresa
  del usuario («cambia todo tacticas por eso») va a reemplazar entera —
  la decisión del selector manual de rol ya quedó absorbida al aceptar
  el usuario los roles editables del modelo rico. Hacerlas ahora es
  trabajo muerto con alta probabilidad: quedan CONGELADAS a la espera
  del trasplante; cuando la página trasplantada esté montada, se
  reevalúa qué huecos tiene su propio sistema de roles/consejos (el
  original ya trae parte) y se implementan ahí si siguen teniendo
  sentido. Lo que sí sigue abierto de esta línea: la deuda de honestidad
  de la cohesión — PREGUNTA PENDIENTE PARA EL USUARIO: ¿la cohesión
  entra de verdad en el modelo (p. ej. modulando el excedente ofensivo)
  o deja de presentarse como coste en el informe?
- NO HECHO / SIGUIENTE: la cola a+b+c queda CERRADA en lo implementable
  sin decisión del usuario. Lo siguiente en este territorio es el paso
  3 del TRASPLANTE (montaje iframe + puente de datos), que es orden
  expresa del usuario y lleva parado desde tarde II — ver los bloques
  del trasplante al FINAL de este archivo. Mejora opcional del harness
  (no necesaria): medir un segundo partido contra rival fuerte para el
  valor real del muro.

## SESION 2026-12-11 (tarde VIII): TÁCTICA — c2 medición end-to-end del efecto real — VERIFICADO

- CONTEXTO: HEAD `7cedd53` intacto, sin commits nuevos de táctica ni de
  entre-temporadas — territorio libre. Esta sesión NO tocó el motor: la
  pieza es medición pura con decisión documentada, no amplificación.
- IMPLEMENTADO:
  · docs/TACTICA-PARIDAD.md §6 — diseño c2 documentado ANTES de
    codificar: banco Málaga-Zaragoza J1 por cirugía save/load honesta,
    brazos control/moderado/extremo, N y error esperado, métricas
    obligatorias, criterio de fallo solo-por-incoherencia.
  · tools/visual/mide-tactica-real.mjs — harness de medición nuevo:
    N=4000 partidos por brazo con las mismas series de semillas, tabla
    control/tratamiento con errores estándar, diferencias con z-scores,
    validación interna del acoplamiento (ratio empírico ≈ atkMul) y
    chequeos de coherencia simétricos en signo. Falla solo si la
    medición es incoherente; el efecto pequeño es el dato buscado.
    Añadido cuarto brazo «muro» defensivo total para conocer el techo
    defensivo del modelo antes de decidir.
  · tools/_probe-c2timing.mjs y tools/_probe-c2canales.mjs — sondas de
    calibración (0,9 ms/iteración) y de descomposición por canales.
  · docs/TACTICA-PARIDAD.md §7 — resultado real y lectura honesta con
    la decisión y la propuesta exacta de c3.
- MEDIDO (N=4000 por brazo, mismo prepartido real):
  · control neutro: 2,73-2,78 GF/p, 0,58 GC/p, 0 firmas en 4000 partidos.
  · moderado (atkMul 1,057): +0,171±0,037 goles a favor (z=4,6), coste
    −0,54 forma/p, firma ofensiva en 14,5% de partidos.
  · extremo (atkMul 1,102): +0,302±0,038 (z=8,0), −0,040±0,017 en
    contra, coste −1,10 forma/p (exactamente el teórico wear×0,85),
    firma 25,0%. Las flechas brutas +8,2pp se comen −3,3pp de caos:
    el minmaxeo se autolimita solo.
  · muro (concedeMul 0,840 CLAMP, atkMul 0,930): −0,096±0,017 goles
    encajados pero −0,181 a favor — inútil contra un rival inferior,
    herramienta contra grandes. El clamp defensivo se satura antes del
    compromiso total (~4pp de trabajo desperdiciado). Firma defensiva
    8,8% medido vs 8,9% predicho por el Poisson de exceso — la crónica
    de c1 narra con la frecuencia exacta del modelo.
  · Descomposición: en el dibujo sensato las flechas aportan solo +2,2pp
    de +5,7% — los sliders posicionales regalan la mitad del efecto.
  · Hallazgos: la cohesión es COSMÉTICA (no entra en ningún sorteo); el
    coste de desgaste REVERBERA vía userStrength (forma−92)×0,25 — la
    medición de un partido no captura esa espiral, el coste real del
    extremo es mayor que el medido.
- DECISIÓN documentada (§7.4): amplificación general NO justificada (el
  efecto ya es grande y significativo); reajuste acotado del canal de
  flechas SÍ — attackRuns 0,085→0,110 y defenseRuns defensivo
  0,070→0,085, nada más, con impacto esperado calculado (moderado
  1,057→1,063 apenas, extremo 1,102→~1,125 lejos del cap) y criterio de
  verificación por re-medición. La cohesión cosmética queda como deuda
  de honestidad para decidir con el usuario.
- VERIFICADO: mide-tactica-real.mjs VERDE (0 errores JS, 0 fallos de
  coherencia en las dos pasadas completas), smoke-tactica-real.mjs
  VERDE (firma intacta tras no tocar el motor), npm test 18/18,
  npm run build ok.
- NO HECHO / SIGUIENTE: c3 — implementar el reajuste documentado en
  §7.4 y re-medir (la siguiente pieza de la cola). Después el residual
  de la b): afinidad posicional en badge, consejos del segundo según
  roles, decisión del override manual de rol. Posible mejora del
  harness (no necesaria para c3): medir un segundo partido contra
  rival fuerte para el valor del muro.

## SESION 2026-12-11 (tarde VII): TÁCTICA — c1 visibilidad causal en el partido real — VERIFICADO

- CONTEXTO/coordinación: HEAD ya no era a7ebbd6. El usuario había
  commiteado `1978259` (relevo) y `24ff6f1` («el XI manual es parte de
  la identidad del plan»). En `24ff6f1` entró también el grueso del
  motor de c1 que estaba en el working tree (poissonSplit, metadato
  transitorio y narración causal). Esta sesión NO pisó ese trabajo:
  cerró lo que faltaba para que la pieza fuera una pieza terminada —
  harness end-to-end, i18n, estilo visual, corrección de redacción y
  documentación.
- IMPLEMENTADO/CERRADO:
  · league.js: acoplamiento de Poisson sin amplificación (`Pois(λ0)` +
    `Pois(λ1−λ0)` solo cuando hay excedente); contadores transitorios
    `attackExtra`/`defenseStops` borrados antes de persistir; canales y
    actores positivos en `_influence`; goles de desmarque/presión/
    amplitud/estructura y paradas de repliegue/presión/marcaje; informe
    factual al 90'. Corrección final: «se pega al hombre».
  · i18n.js: ocho claves nuevas completas en it/fr/de/pl/ru/ja/zh.
  · styles.css: `.ev--tactic` cian en el log del partido.
  · tools/visual/smoke-tactica-real.mjs: harness nuevo acotado de esta
    pieza (desvío documentado frente a extender la regresión grande).
- MEDICIÓN del caso de estrés (Málaga 2000/01, salida total + repliegue
  + presión máxima + marcaje individual; extremo, no recomendación):
  atkMul 1.10198 (+10,2%), concedeMul 0.96168 (−3,8%), wear 1.3 tope,
  cohesión 55. Sondeo orientativo de 300 semillas del mismo prepartido:
  firma ofensiva en ~25%, defensiva en ~4%, ambas en ~1% — visible sin
  convertir cada partido en un machaqueo de pizarra.
- VERIFICADO:
  · smoke-tactica-real.mjs VERDE, 0 errores JS y 0 fallos: control
    negativo neutro 30/30 sin líneas tácticas; semilla save/load con
    gol+parada (seed 10 en este prepartido); partido real por UI
    2-0 — gol de amplitud de Valdés 36', repliegue de Valcarce 72',
    informe «ataque +10%, goles encajados −4%, cohesión 55%, desgaste
    100%»; actor correcto cuando el canal lo exige; goles narrados =
    marcador = Pichichi; DOM traducido; clase `.ev--tactic`; grabación
    manual + recarga real por «manager → Cargar liga» conservando la
    firma; el save NO contiene `attackExtra`/`defenseStops`.
  · smoke-tactica.mjs completo VERDE tras el commit del XI manual del
    usuario: 0 errores JS, 0 fallos, simulación completa de 90',
    planes, carriles y persistencia.
  · smoke-i18n-tactica.mjs VERDE: inventario 102+46 claves, resolución
    directa sin deuda en los 7 idiomas y recorrido it/fr/de con
    fallback=0/overflowX=0.
  · npm test 18/18. npm run build ok (warnings esperados de scripts
    clásicos).
- NO HECHO / SIGUIENTE: no se amplificó nada. La siguiente pieza es c2:
  medición end-to-end del efecto actual (mismo partido con/sin dibujo,
  N simulaciones por cirugía save/load, goles esperados a favor/en
  contra, desgaste/cohesión y equilibrio del motor) y solo con ese
  número documentado decidir si se amplifica algún coeficiente. El
  residual de la b) sigue intacto: afinidad posicional en badge,
  consejos del segundo según roles y decisión de override manual de rol.

## SESION 2026-12-11 (tarde VI): TÁCTICA — paridad visual (letra a) y planes A/B/C (la grande de la b) — VERIFICADO

- CONTEXTO: sin veredicto panorámico (no se tocó) y sin commits de
  táctica de sesiones paralelas — la cola de táctica era territorio
  libre y se tomó por el orden del encargo. Sesión de continuación:
  los mensajes omitidos del hilo ya habían implementado en el working
  tree el catálogo de roles, el modelo de carriles y el modelo de
  planes en league.js; esta sesión completó la pieza visual entera,
  el cableado de toda la UI, el i18n, el harness y la verificación.
- IMPLEMENTADO (leer docs/TACTICA-PARIDAD.md §4 para los desvíos
  medidos del diseño — lanePrioriza, umbrales 0.40/0.20, lienzo 810px):
  · tacsim.js: estela cónica + sombra del balón; guías de flechas en
    ejecución durante la sim (run/cut al 42% en ataque, mark al 55%
    siguiendo al rival vivo, back al 38% en defensa); línea de presión
    discontinua celeste al defender en sim; iluminación de carriles con
    gradiente esmeralda + rótulo en pizarra y en sim al atacar; toggle
    de carril por clic en vacío (fase attack + tool move) con crónica;
    lanePrioriza (el bonus solo si el carril prioriza, no con los tres
    encendidos); desgaste por rol (staminaDrain del catálogo × presión);
    ocasiones claras bigH/bigA; badge de media real + icono de rol en
    chapa (pizarra y sim); cartel de gol con marco y subtítulo;
    crónica coloreada por kind; leyenda de roles en la boardbar.
  · league.js: lanes como estado de verdad + focus como proyección
    (lanesForFocus/focusForLanes, toggleAdvLane, setAdvFocus); planes
    A/B/C completos (normalizeTactics migra sin fricción: A «Base» con
    lo que la carrera tenía, B «Contra» 4-4-2, C «Asedio» 4-3-3;
    switchPlan archiva/restaura el dibujo entero por casilla,
    formación incluida, tiradores fuera — son personal, no identidad).
  · app.js: marcador TV (puntos de kit real, reloj vivo, tres stats),
    selector de planes en la cabecera de tácticas + selector en vivo
    en la boardbar (ya venía de los mensajes omitidos), leyenda de
    roles, handler tac-plan con toast.
  · styles.css: grid protagonista en la pestaña de simulación (canvas
    806px medidos), boardbar compacta de una fila + fila de roles —
    scroll eliminado (757=757 medido con tools/_probe-layout.mjs),
    marcador TV, crónica coloreada, selector de planes, reloj EN VIVO
    pulsante con is-off en pizarra.
  · i18n.js: +46 claves en los 7 idiomas (carriles, ocasiones, subtítulos
    de gol, 12 nombres de rol nuevos — «Pivote defensivo» y «Organizador»
    se resolvían gratis —, nota del laboratorio, planes y sus nombres
    Base/Contra/Asedio, selector en vivo).
- VERIFICADO: smoke-tactica.mjs extendido con la sección de paridad y
  la de planes — 0 fallos, 0 errores JS en dos pasadas completas
  (luma del carril medida por pixel real 83.4→78.3→83.2, roles 7
  distintos en el once, simulación entera de 90' con 14 puntos de
  estela, spread de energía por rol ~15 puntos, planes archivando y
  restaurando, persistencia tras recarga incluidos lanes/plans).
  smoke-i18n-tactica.mjs VERDE: 140 claves en 7 idiomas, fallback=0
  en el recorrido it/fr/de. npm test 18/18, npm run build ok.
  OJO: hubo un falso susto de «ROLE_NAMES duplicado» en una pasada —
  era lectura de vite en medio de ediciones concatenadas; el archivo
  final tiene una sola declaración y node --check pasa.
- INCIDENTE FLAKY corregido en el harness: la prueba de ×4 ya no mide
  ritmo contra tiempo de pared (RAF estrangulada en headless + dt capado
  + celebraciones que congelan el minuto = flaky sin señal); ahora
  verifica el cableado del estado y la evidencia end-to-end es la
  simulación completa a ×4.

## SESION 2026-12-11 (tarde V): SLICE 8 — EL ENTRENAMIENTO CRUZA EL VERANO — saldada la segunda deuda viva del tronco

- CONTEXTO: la panorámica del launcher sigue PENDIENTE DE VALIDACIÓN del
  usuario (sin veredicto en esta sesión — HEAD estaba en a1d514d sin
  commits nuevos ni ediciones en el árbol, solo el ruido preexistente).
  No se tocó. Se trabajó la deuda viva del tronco en su primer ítem del
  orden del relevo: `S.training` moría cada verano. Inventario honesto
  primero, diseño documentado en docs/ENTRE-TEMPORADAS.md (slice 8)
  ANTES de codificar — leerlo para el detalle completo (forma exacta
  {cat,pts,mp}, sin caducidad intra-temporada, consumidores reales:
  trainWeek/afterMatch-EFORMA/pantalla, autoTraining que nunca pisa).
- IMPLEMENTADO (tres piezas, la misma maquinaria del slice 6): app.js —
  el carry del cierre gana `training`; packboot.continueSeason — las
  asignaciones se traducen a claves estables con el MISMO keyById y
  viajan en `payload.continuity.training` como mapa clave→{cat,pts,mp}
  (las entradas sin vivo mueren en la captura al no tener clave);
  league.js newState — siembra remapeada con el MISMO resolveKey
  validando la categoría contra TRAIN_CATS. El progreso cruza INTACTO
  por decisión documentada: mp es desarrollo general que el propio
  juego ya conserva al cambiar de estímulo y pts es trabajo ya
  realizado — la pretemporada continúa el plan, no lo reinicia. Sin
  noticias nuevas: es continuidad silenciosa, como la táctica.
- VERIFICADO end-to-end: `tools/visual/smoke-training-continuidad.mjs`
  **18/18 PASS, 0 errores JS** — control negativo en carrera nueva,
  cirugía determinista de cierre (VE 73/1.4, EF 0/0, GEN 33/2.2, PO
  12/0.6 + corrupta XX en Solari + baja quirúrgica de Roberto Carlos),
  transición con las 4 asignaciones cruzando BIT A BIT remapeadas a los
  ids vivos, la baja caída entera, la corrupta validada fuera, consumidor
  vivo (trainWeek progresa de verdad en la primera jornada de T+1: VE
  60→61 con pts al borde — cruce aritmético inevitable, no estado en
  reposo), pantalla Entrenamiento pintando el plan por el camino real
  (Alineación → pestaña, 4 filas activas, selectores VE/EF/PO),
  autoTraining sin pisar las cruzadas y segunda transición viva (4/4
  categorías intactas en T+2 — no es de un solo uso). Regresión entera
  en verde: continuidad 29/29, entretemporada 13/13, cantera 24/24,
  multiple 25/25, ascensos 40/40, cantera-regen 24/24, economia-segunda
  25/25, grabación verde, retro y filial 0 errores, npm test 18/18,
  build.
- OJO harness aprendido: las SCREEN_VIEWS (entrenamiento, alineacion,
  tacticas…) son capas que cubren el desk — hay que cerrarlas
  ([data-action="close-screen"] o Escape) antes de navegar por el desk o
  el hit-test de playwright falla bajo la capa #screen (la segunda
  transición no arrancaba por esto). Y `PCF.app.open` NO existe — la
  navegación real es siempre por clics DOM; los evaluates con guarda de
  los harnesses viejos son no-ops decorativos.
- DEUDA VIVA que queda en el tronco (orden del relevo): (1) renovación
  de contratos de empleados como decisión del jugador (hoy automática —
  necesita consumidor de UI, no construir estado sin consumidor);
  (2) reputación con consumidores reales (ofertas de otros clubes al
  mánager, paciencia de la directiva — NO construir el estado sin
  consumidor: es mentira en reposo); (3) rama de permanencia en Segunda
  sin control directo de harness. Alternativa siempre válida: medias
  reales FIFA/FC vía SoFIFA (prioridad alta declarada del ROADMAP —
  revisar qué falta).

## SESION 2026-12-11 (tarde IV): SLICE 7 — ECONOMÍA DEGRADADA EN SEGUNDA — saldada la primera deuda viva del tronco

- CONTEXTO: la panorámica del launcher sigue PENDIENTE DE VALIDACIÓN del
  usuario (sin veredicto en esta sesión — HEAD estaba en a142192 sin
  commits nuevos ni ediciones en el árbol, solo el ruido preexistente de
  logs/probes). No se tocó. Se trabajó la deuda viva del tronco en su
  primer ítem del orden del relevo: la economía degradada en Segunda.
  Inventario honesto primero, diseño documentado en
  docs/ENTRE-TEMPORADAS.md (slice 7) ANTES de codificar — leerlo para
  el detalle completo (qué piezas dependen de la fuerza, qué significa
  Segunda en cada una y qué NO es la deuda: startMoney muerto en
  continuaciones, premios de copa ajenos a la división, econCoef de
  cursos por categoría del club).
- LA MENTIRA que se saldó: toda la economía escalaba por la fuerza del
  club y era ciega a la división — un grande descendido cobraba la
  misma televisión (~24 M/jornada), la misma bolsa de fichajes y llenaba
  la grada igual. El descenso dolía deportivamente pero no en la caja.
- IMPLEMENTADO (cuatro piezas, el payload es la verdad de la temporada):
  xray gana `div: rot.div` en continueSeason; derive degrada tvIncome
  ×0.25 y startBudget ×0.5 en Segunda, deja stadiumCapacity INTACTO (el
  estadio no encoge — es físico) y emite el nuevo `gateDemand`
  (0.65/1.0); inject lo copia a D con caída a 1 en legados; gateEstimate
  multiplica la demanda por él. Las nóminas NO se degradan — esa es la
  presión honesta: ingresos a la cuarta parte, estructura intacta.
  Sin noticias nuevas en v1: la del presupuesto ya anuncia la cifra
  degradada sola. En Primera factores 1 — bit a bit lo de siempre.
- VERIFICADO end-to-end: `tools/visual/smoke-economia-segunda.mjs`
  **25/25 PASS, 0 errores JS** — control de no-regresión en Primera
  exacto (TV 24, presupuesto de campeón 1248, capacidad 50600, demanda
  40480), descenso: TV 24→6 exacta cobrada en el ledger real (9 jornadas
  a 6 M), presupuesto 832→416 con la noticia anunciando 3.478, aforo
  bit a bit intacto, demanda ×0.65 exacta (40480→26312 al mismo precio),
  nóminas sin degradar (77.4→85.8), taquilla real de liga cayendo a
  125 M vs referencia ~142; ascenso de vuelta: restauración completa —
  la degradación no es pegajosa. Regresión entera en verde:
  entretemporada 13/13, cantera 24/24, multiple 25/25, ascensos 40/40,
  cantera-regen 24/24, continuidad 29/29, grabación verde, retro y
  filial 0 errores, npm test 18/18, build.
- OJO harness aprendido: la taquilla real solo se compara en partidos
  de LIGA (tag 'J{n}' del ledger — la copa apila ×1.1 y contamina); la
  cifra de la noticia de presupuesto viaja escalada por moneyEraK y
  formateada por locale — computar la expectativa con la fórmula del
  propio juego dentro del evaluate. Y autoFinance repricing no rompe la
  comparación porque la demanda máxima alcanzable en Segunda queda por
  debajo de la referencia de Primera en todos los caminos medidos.
- DEUDA VIVA que queda en el tronco (orden del relevo): (1) S.training
  sigue muriendo en el verano — deuda adyacente del slice 6, la cura es
  la misma maquinaria de claves estables ya construida y es pieza
  PEQUEÑA, buen candidato a tanda corta; (2) renovación de contratos de
  empleados como decisión del jugador (hoy automática — necesita
  consumidor de UI, no construir estado sin consumidor); (3) reputación
  con consumidores reales (ofertas de otros clubes, paciencia de la
  directiva — NO construir el estado sin consumidor: es mentira en
  reposo); (4) rama de permanencia en Segunda sin control directo de
  harness. Alternativa siempre válida: medias reales FIFA/FC vía SoFIFA
  (prioridad alta declarada del ROADMAP — revisar qué falta).

## SESION 2026-12-11 (tarde III): SLICE 6 — CONTINUIDAD DE EMPLEADOS Y TÁCTICA ENTRE TEMPORADAS — saldada la primera deuda viva menor del tronco

- CONTEXTO: la panorámica del launcher sigue PENDIENTE DE VALIDACIÓN del
  usuario (sin veredicto en esta sesión — HEAD estaba en 11890af sin
  commits nuevos ni ediciones en el árbol). No se tocó. Se trabajó la
  deuda viva menor del tronco entretemporadas en su primer ítem:
  continuidad de empleados y táctica. Inventario honesto primero,
  diseño documentado en docs/ENTRE-TEMPORADAS.md (slice 6) ANTES de
  codificar — leerlo para el detalle completo.
- INVENTARIO (lo que pasaba al cruzar la transición): los empleados se
  REGENERABAN aleatorios cada verano (tus contratados, cursos y
  experiencia morían en silencio — la mentira más gorda que quedaba) y
  la táctica se reiniciaba a fábrica (presión, formación, tiradores y
  todo el modelo avanzado). La maquinaria del verano ya existía
  descableada (STAFF.ageSeason nunca se invocaba en el juego real) y
  las cadenas i18n de jubilación ya estaban traducidas a los 7 idiomas.
  CAZADO además un bug latente preexistente: qidOf no anclado leía el
  qid del CLUB en los ids posicionales sintéticos ('Q8682-p7') y
  corrompía la identidad de los sintéticos fichados al cruzar dos
  transiciones — reparado con el discriminador de sufijo -pN/-yN.
- IMPLEMENTADO: `payload.continuity = { staff2, tactics, formation, xi }`
  — capturado en continueSeason (quinto parámetro carry desde app.js) y
  sembrado en newState antes del autoPick. Empleados: verano aplicado
  UNA vez en la captura (+1 año, contrato −1, jubilados fuera con
  vacante honesta, avisos 5/3/2/1) + renovación automática a 2-3 años
  del contrato expirado (abstracción honesta v1 documentada — la
  renovación negociada es deuda viva) + noticias en el diario del
  arranque. Táctica: cruce bit a bit; tiradores y once en claves
  estables (qid de jugador o nombre en minúsculas — los nombres son
  únicos en todo el mundo); el once cruza slot a slot con reparación
  de huecos (la baja se parchea con el mejor de la demarcación, no hay
  reseteo al once del segundo). Sin continuity (carreras nuevas o
  legadas): comportamiento de siempre — no se inventa pasado.
- VERIFICADO end-to-end: `tools/visual/smoke-continuidad.mjs` 29/29
  PASS, 0 errores JS — control negativo, discriminador qidOf, cirugía
  determinista de cierre, mismas personas +1 exacto con atributos
  intactos, vacante/renovación/aviso con sus noticias, táctica bit a
  bit, tiradores remapeados en orden (Pavón/Geremi/Guti), once
  conservado con el hueco de Hierro reparado por Helguera, segunda
  transición viva (no es de un solo uso). Regresión entera en verde:
  entretemporada 13/13, cantera 24/24, multiple 25/25, ascensos 40/40,
  cantera-regen 24/24, grabación verde, retro, filial, npm test 18/18,
  build, huérfanas i18n 0. OJO: npm test en paralelo con 6 harnesses
  falló un test de datos por contención (34s vs 5s) — en solo pasa
  siempre; no lanzar la batería completa de golpe con npm test dentro.
- DEUDA VIVA que queda en el tronco (orden del relevo): (1) economía
  degradada en Segunda — la economía sigue escalada por fuerza del club
  aunque juegues Segunda, límite documentado en ENTRE-TEMPORADAS.md;
  (2) S.training sigue muriendo en el verano — deuda adyacente del
  slice 6, la cura es la misma maquinaria de claves estables ya
  construida; (3) renovación de contratos de empleados como decisión
  del jugador (hoy automática); (4) reputación con consumidores reales
  (ofertas de otros clubes, paciencia de la directiva — no construir el
  estado sin consumidor); (5) rama de permanencia en Segunda sin
  control directo de harness. Alternativa siempre válida: medias reales
  FIFA/FC vía SoFIFA (prioridad alta del ROADMAP).

## SESION 2026-12-11 (tarde II): PANORÁMICA FLUIDA DEL LAUNCHER, SEGUNDA ÉPOCA — prueba de concepto TERMINADA, pendiente de validación del usuario

- TANDA: candidato 2 del usuario — composición panorámica integrada
  empezando por el launcher (item 1 del brief original): «contenido fluido
  que usa el ancho real de la ventana sin deformar, nada de estadio de
  relleno como parche». Orden expresa del usuario en el prompt de sesión,
  que prevalece sobre la prohibición que quedó escrita en AGENTS.md tras
  los dos rechazos — la regla queda actualizada.
- DISEÑO documentado ANTES de codificar en docs/PANORAMICA.md (nuevo, el
  documento de la línea): la lección exacta de los dos rechazos (estirar =
  mismo elemento con más ancho y el mismo contenido — prohibido; componer =
  elementos con su medida de diseño intacta, lo que fluye es la posición,
  el aire estructural y el contenido real cuando existe), la verdad
  matemática medida (a 16:9 el sobrante de diseño sobre el marco base son
  solo ~160 px: no cabe ni una columna de tarjetas más ni un panel digno
  junto a los raíles — el launcher tiene contenido finito y el uso del
  ancho es COMPOSITIVO; el contenido real que crecerá con el ancho vive en
  las pantallas de datos de la fase 2) y qué NO es esta tanda.
- IMPLEMENTADO (dos piezas + una de contenido real):
  · fitStage (app.js) calcula `--lp-w = max(1440px, 900·aspect)` en el
    arranque y en cada resize — misma fórmula del intento 8c632ea, que en
    eso era correcta: como la escala uniforme la manda el alto, el launcher
    cubre el viewport EXACTO en cualquier panorámica (1920×1080, 2560×1440,
    1366×768, ultrawide 3440×1440) y desaparecen las bandas de estadio de
    relleno. El manager NO se toca: su stage sigue fijo (verificado:
    1728+bandas a 1920, bit a bit como antes).
  · `.lp` usa `width: var(--lp-w, var(--stage-w))` — y NADA MÁS se ensancha:
    la diferencia con la primera época es que `.lp__main` NO lleva clamp:
    las tarjetas conservan 373×172 de diseño, el centro 1160, los raíles
    108 y el panel su medida exacta a cualquier resolución. El sobrante se
    traduce en posición (raíles y esquina a los bordes reales, cabecera
    centrada en la ventana, pie al ancho real) y aire compositivo.
  · Contenido real que antes se truncaba: el teletipo del pie deja de
    tener techo proporcional (60%) y pasa al aire real que dejan las
    teclas (`calc(100% - 430px)`) — medido con titular largo inyectado:
    alcanza 1118 px de diseño a 1920 frente a 958 a 1440.
- VERIFICADO end-to-end con harness nuevo tools/visual/smoke-panoramica.mjs
  (el nombre quedó libre al borrar el obsoleto de la primera época):
  **59/59 PASS, 0 errores JS**. Cuatro panorámicas con cobertura exacta del
  viewport; INVARIANTE ANTI-DEFORMACIÓN medida a cada resolución (tarjeta
  373×172, centro/panel 1160, raíles 108 — constantes ±1 px en unidades de
  diseño); raíles anclados a 22 px de los bordes reales; marco base bit a
  bit a 1440×900/1680×1050/1400×1000 (--lp-w en el suelo); móvil 700×900
  intacto (sin transform, 2 columnas); escritorio mediano no-fluido 900×800
  correcto desde la corrección de umbral e997d04 (no es fluido: marco
  escalado de siempre); teclado vivo y Enter abre el setup; sin desborde
  horizontal en ninguna. Regresiones en verde: verify-marco completo
  (manager intacto), smoke-engine 0 errores, npm test 18/18, npm run build.
  Capturas: artifacts/visual/panoramica-1920.png, panoramica-ultrawide.png,
  panoramica-setup-1920.png (el setup compone fluido propio, intacto).
- OJO harness/aprendizaje: getComputedStyle no resuelve calc() con
  porcentaje en max-width — medir el COMPORTAMIENTO (titular largo
  inyectado) y no la expresión. Y el modo fluido ya no se activa a 900×800
  desde e997d04 (umbral 1100→760): las aserciones de móvil van a 700×900.
- PENDIENTE DE VALIDACIÓN DEL USUARIO (probar en http://127.0.0.1:5194/ a
  varios anchos de ventana): si la composición convence, la línea sigue
  por la fase 2 — teamsel/escritorio, donde el ancho alimenta contenido
  real (columnas de tabla, paneles; leer antes docs/PANORAMICA.md). Si no
  convence, la reversa son exactamente dos piezas: el cálculo de --lp-w en
  fitStage y el width de .lp (más el teletipo si se quiere, aunque es
  inofensivo solo). AGENTS.md ya documenta la nueva realidad y la reversa.
- SIGUIENTE si no hay veredicto o en paralelo: la deuda viva menor del
  tronco entretemporadas (continuidad de empleados/táctica entre
  temporadas, economía degradada en Segunda, reputación con consumidores
  reales) o los candidatos de siempre del ROADMAP (medias reales FIFA/FC
  vía SoFIFA es prioridad alta declarada).

## SESION 2026-12-11 (tarde): SLICE 5 — REGENERACIÓN DE CANTERA A MEDIO PLAZO: el mundo ya no muere en T+3

- LA DEUDA VIVA MAYOR DEL TRONCO SALDADA. Antes el pipeline de debutantes
  reales se agotaba tras el último debut_year de la semilla (La Liga
  2000/01: nada más allá de 2003) y el mundo moría de viejo — medido en
  node: 438 profesionales en T+4 caían a 270 en T+10 con plantillas
  mínimas de 8. Diseño decidido y documentado en docs/ENTRE-TEMPORADAS.md
  §6 (slice 5) antes de codificar, con las constantes afinadas por
  medición (la primera propuesta de control por stock oscilaba en rachas;
  la ganadora es control por FLUJO: 1-2 juveniles/club/verano bajo tapa
  de stock 7 — T+15 estabiliza en 22,5 profesionales/club, medias sanas
  ~66, ~26 debuts anuales de liga).
- IMPLEMENTADO:
  · evolution.js — regenYouth: hornadas sintéticas de 14-17 años con
    debut_year al cumplir 18-19 que debutan por la MISMA maquinaria que
    los reales (transición gradual, no acantilado: medida exacta en el
    oráculo — 2002 mezcla 19 reales+2 sintéticos, 2003 18+9, 2004 ya
    100% sintéticos). Potencial anclado a la media de la casa con sesgo
    +1 (dato real: los que debutan están por encima de la media; sin el
    sesgo el mundo entraba en espiral a la baja) y perlas 84-91 una de
    cada 12 — el máximo de la liga se mantiene 88-90 a T+15. Nombres
    recombinados del pool real con unicidad contra todo el mundo vivo
    (>>> 8 sin signo, el bug ya cazado una vez). syn:true, sin qid ni
    hechos — la no-contaminación de la Base de datos es estructural.
  · Unicidad sin qid (la regla de oro completada): los reales van por
    qid desde el slice 2; los sintéticos no tienen qid — mineNames
    (nombres normalizados de plantilla+filial del usuario) los saca del
    mundo tanto en canteras como en plantillas. Verificado en node con
    el nombre display exacto (la normalización de mayúsculas era el
    riesgo de cableado) y en el mercado dos veranos.
  · Salida honesta del filial a los 23 (no 22: cinco debutantes reales
    de la semilla debutan a los 22 — medido antes de decidir): la
    cantera no es un museo, el reloj presiona al míster. Se aplica
    uniforme a todos los clubes y a los youthPlus comprados al cruzar
    la transición.
  · packboot.continueSeason: comp.syn se lee ANTES de evolucionar y sus
    nombres entran en extraTaken — las dos factorías de sintéticos
    (ascensos y cantera) no colisionan.
- VERIFICADO end-to-end con tools/visual/smoke-cantera-regen.mjs 24/24
  PASS 0 errores JS — cinco transiciones reales Madrid 2000/01→2005/06:
  T+1 exactamente 15 debuts reales y ni un sintético, mezcla exacta
  T+2/T+3 contra el oráculo (24/29), T+4 el mundo NO muere (15 debuts
  donde antes había exactamente 0), T+5 relevo sostenido (31), liga
  sana (20 equipos, mínimo 19, media 23,9), regla de oro sin qid exacta
  y sostenida, salida a los 23 sin museo y cantera viva, sin qid en
  ningún sintético. Regresión entera en verde: entretemporada 13/13,
  cantera 24/24, multiple 25/25, ascensos 40/40, filial, retro,
  npm test 18/18, build.
- OJO harness (trampas medidas): los ids posicionales de la cantera
  (Q8682-y5) empiezan con Q+dígitos — el discriminador de qid real va
  anclado (/^Q\d+$/); y el índice ligero solo lleva apellidos cortos
  que en los sintéticos salen del pool real y colisionan con reales
  vivos (Igor Jauregi) — la unicidad NUNCA se verifica por apellido
  corto, sino en la composición con el nombre display exacto y en el
  mercado.
- CONTINUACIÓN NATURAL, en orden (la línea del mundo vivo queda cerrada):
  · candidato 2 del usuario: composición panorámica integrada empezando
    por el launcher (item 1 del brief original — leer docs/ROADMAP.md
    sección correspondiente antes de tocar nada)
  · deuda viva menor del tronco: continuidad de empleados/táctica entre
    temporadas, economía degradada en Segunda, reputación con
    consumidores reales
  · los candidatos de siempre del ROADMAP cuando no haya línea viva
    (medias reales FIFA/FC vía SoFIFA es prioridad alta declarada)

## SESION 2026-12-11 (mañana II, paralela nocturna): SLICE 4 EXTENDIDO — careerId anti-contaminación, presupuesto escalado por mérito y memoria con nombres crudos

- INTEGRACIÓN LIMPIA: esta sesión arrancó antes de que la diurna
  commiteara el núcleo del slice 4 (3a33fce) y construyó sobre el mismo
  WIP compartido del árbol. La extensión es estrictamente aditiva sobre
  ese núcleo — no hay divergencia, solo piezas que faltaban.
- IMPLEMENTADO (sobre el núcleo de la diurna):
  · Nombres CRUDOS en la memoria — el núcleo capturaba compName() ya
    traducido y el palmarés quedaba congelado en el idioma de la captura
    al cambiar de lengua. Ahora palmares/history guardan el nombre del
    pack sin traducir y la vista lo pasa por tData() al pintar
    (disciplina del marcador '@@': lo persistido es dato). Verificado
    con la captura hecha EN ALEMÁN: la T+1 pinta correcto.
  · El historial ganó la liga cruda de cada temporada («2000/2001 · La
    Liga») en vez del marcador genérico «Segunda».
  · Presupuesto escalado por la posición final (la pieza del diseño §5.7
    que el núcleo no implementó): la directiva premia la temporada
    cerrada — campeón x1.5, puestos 2-4 x1.25, 5ª-8ª x1.1, resto x1.0,
    sin castigo. La tesorería arrastrada sigue exacta (decisión de la
    diurna intacta: sin inyección en la caja).
  · careerId anti-contaminación — la migración del §8 saldada: la clave
    del save lleva temporada+país+tier+equipo, así que una carrera nueva
    con el mismo equipo y temporada colisionaba con el save huérfano de
    la carrera muerta y load() lo resucitaba entero (dinero, resultados
    y palmarés ajenos). Ahora prepare() acuña una careerId por carrera
    nueva, inject() migra los payloads legados persistiéndola, viaja
    intacta en las transiciones y load()/hasSave() la verifican: id
    distinta, save rechazado y no ofrecido — no destructivo, el huérfano
    nunca carga pero no se borra. Tolerante con legados pre-feature.
  · hasSave() valida la careerId — la UI de «Cargar liga» ya no ofrece
    saves ajenos.
- VERIFICADO: smoke-carrera reescrito y ampliado 13 -> 30 aserciones,
  30/30 PASS 0 errores JS (carrera limpia sin invención de memoria,
  careerId, presupuesto base y x1.5 exactos, caja exacta cruzando,
  ledger honesto, historial real, palmarés coherente forzado, save/load
  con progreso y memoria, save manipulado con careerId ajena RECHAZADO
  con arranque limpio y restauración abierta, cierre T+1 en alemán).
  Regresión entera en verde sobre el árbol final: entretemporada 13/13,
  cantera 24/24, multiple 25/25, ascensos 40/40, grabación OK, retro OK,
  filial OK, npm test 18/18, build OK, huérfanas i18n 0.
- OJO harness: tras recargas simples el juego aterriza en el launcher,
  no en el escritorio — hay que reentrar por la vía real (manager ->
  Cargar liga) antes de medir DOM. Patrón copiado de smoke-grabacion.
- TRONCO ENTRE-TEMPORADAS CERRADO (5/5). Continuación natural, en orden:
  · la deuda viva: regeneración de cantera a medio plazo (debut_year
    reales se agotan en T+3 de la semilla — el mundo envejece sin relevo)
  · consumidores de reputación si se construye / economía degradada en
    Segunda / continuidad de empleados y táctica entre temporadas
  · y el plan general pendiente del usuario: composición panorámica
    integrada empezando por el launcher (prueba de concepto), medias
    reales FIFA/FC vía SoFIFA (prioridad alta declarada), harvester de
    imágenes y perfiles — revisar ROADMAP antes de decidir.

## SESION DIURNA 2026-12-11 (mañana): SLICE 4 CERRADO — el estado de carrera cruza las temporadas (3a33fce)

- ENTRE-TEMPORADAS COMPLETO: los 5 slices (0-4) hechos y verificados.
  La carrera continua es real: mundo vivo, ascensos/descensos, Segunda
  jugable, y ahora la memoria — dinero, palmarés e historial cruzan.
- IMPLEMENTADO: evolution.career.closeSeason (núcleo puro inmutable:
  historial por temporada con división y palmarés solo de títulos
  ganados de verdad — champion solo se marca al ganar la final, la liga
  cuenta también en Segunda con comp liga2). packboot.continueSeason
  acepta el snapshot (4º param, retrocompatible) y compone career del
  payload anterior + cierre real. inject copia D.career. league.js: la
  caja arranca arrastrada EXACTA con ledger honesto («Saldo arrastrado
  de la temporada anterior») y career en S (viaja en save/load gratis).
  app.js: snapshot real en la acción + secciones «Tu palmarés con el
  club»/«Tu historial en el club» en el cierre, solo cuando hay pasado.
  i18n: 4 claves x 7 idiomas.
- VERIFICADO: smoke-carrera 13/13 PASS 0 errores JS — Madrid campeón de
  Liga 2000/01 (93 pts), caja 5.667 M cruzando exacta, título y
  historial en la memoria, cierre de la T+1 pintando ambas secciones.
  Captura artifacts/visual/carrera-t2-cierre.png — el mundo diverge de
  verdad: Depor campeón 2001/02, final de copa y semi de Champions.
  Regresión: smoke-entretemporada 13/13, npm test 18/18.
- DECISIONES: reputación NO construida — nada la consumiría (estado sin
  consumidor es mentira en reposo). Sin inyección de directiva en la
  transición: la caja es continua y el ahorro importa. Carreras legadas
  arrancan memoria en su primera transición sin migración.
- CONTINUACIÓN NATURAL (el tronco ENTRE-TEMPORADAS está cerrado):
  · la deuda viva señalada por la noche: regeneración de cantera a medio
    plazo (los debut_year reales se agotan en T+3 de la semilla — a partir
    de ahí la cantera no se repuebla y el mundo envejece sin relevo)
  · consumidores de la reputación si se construye: ofertas de otros
    clubes al mánager, paciencia de la directiva, interés de los jugadores
  · economía de Segunda (no empeora al descender — límite honesto noche)
  · los candidatos de siempre del ROADMAP cuando no haya línea viva
- OJO: el harness smoke-carrera edita app.js en caliente no — vite sirve
  fresco en cada recarga; la verificación del cierre es post-recarga real.

## SESION NOCHE 2026-12-11 (IV): ENTRE-TEMPORADAS SLICE 3 CERRADO ENTERO — ascensos abstractos, descenso del usuario INNEGOCIABLE y Segunda jugable: la tabla final decide la composición

- Tanda del plan ENTRE-TEMPORADAS (docs/ENTRE-TEMPORADAS.md — el slice 3
  queda marcado HECHO entero ahí con el detalle completo, el diseño de la
  rotación y los límites honestos). Con esto la línea tiene cerrados los
  slices 0, 1, 2 y 3; el 4 (estado de carrera + grabación real, que
  converge con el ROADMAP) es la continuación natural.
- INVENTARIO HONESTO primero (regla de la casa), medido con node:
  · NO existen packs de Segunda en absoluto — el registro tiene 1071
    ligas y TODAS son tier 1. La única fuente es `pack.segunda`: 16
    metadatos sin plantillas, y solo en DEU/ENG/ESP/FRA/ITA (135 packs
    de 1358). Confirmado lo que decía el diseño.
  · Gap de fuerza medido 2000/01: Primera 52-79, Segunda 42-54 — el
    mejor de Segunda (Sevilla 54) queda al nivel del peor de Primera:
    el ascendido llega al fondo, honesto.
  · La tabla final (`L.state.table`/`standings()`) no se usaba para
    nada en la transición — userEuroComp va por fuerza, no por puesto.
  · Decisión de alcance tomada y documentada: la Segunda ES jugable —
    el motor no sabe en qué división juega (`D.teams` es simplemente la
    liga y el calendario se construye por tamaño), así que el coste
    marginal sobre los ascensos era la inversión de la bolsa de copa,
    la guarda anti-Europa y la rotación abstracta de la otra división.
- IMPLEMENTADO:
  · evolution.js — `initComposition` (cola inicial de Segunda por
    fuerza), `rotateComposition` (determinista dada la tabla: los 3
    últimos bajan — incluido el usuario — y los 3 primeros de la cola
    suben; los descendidos entran AL FINAL de la cola, nadie reasciende
    al verano siguiente; con el usuario en Segunda la tabla ES la
    Segunda real y el descenso de Primera es abstracción honesta por
    fuerza, documentada), `genSyntheticSquad` (21 jugadores sin qid ni
    hechos, medias en banda de la fuerza del club, nombres recombinados
    deterministas del pool real de la semilla con unicidad contra todo
    el mundo) y `evolveSynSquads` (un paso por transición + relleno
    juvenil abstracto bajo mínimos). Bug cazado en la verificación:
    `>> 8` sign-propagating producía índices negativos y nombres
    «Vladislav undefined» — corregido a `>>> 8`.
  · packboot.js — memoria `comp` en el payload (primera/segunda/div/syn,
    inicialización perezosa para carreras legadas), inyección xray en
    derive (la composición divergente entra en la maquinaria de equipos/
    mercado/índice sin reescribirla), bolsa de copa rotada (en Segunda
    invertida a los de Primera), clubes sintéticos inyectados en el pack
    evolucionado antes de derive, `D.div` al arrancar.
  · league.js — guarda de Europa por división (en Segunda no hay Europa,
    con la noticia honesta ya existente) y las noticias del verano:
    ascensos/descensos de liga, descenso propio en primera persona,
    permanencia y ascenso de vuelta. i18n: 5 plantillas × 7 idiomas.
  · app.js — la tabla final (`standings()`) viaja a la transición.
- VERIFICADO end-to-end: tools/visual/smoke-entretemporada-ascensos.mjs
  40/40 PASS 0 errores JS — tabla forzada determinista (el prompt del
  slice lo permite): Sevilla/Tenerife/Betis entran aliaseados («Zevilla
  FC») con plantillas sintéticas de 21 en el índice y medias del nivel
  honesto (techo 54-55 para fuerza 54), los 3 farolillos fuera, memoria
  disjunta y de tamaño exacto, bolsa de copa rotada, mercado sin
  jugadores de descendidos, noticias correctas en el diario. Descenso
  del Madrid forzado farolillo: Segunda real de 16 equipos jugable, sin
  Europa, copa invertida, noticia personal. Y campeón de Segunda:
  vuelta a Primera con su noticia y la memoria coherente tras la doble
  rotación. Capturas artifacts/visual/entretemporada-ascensos-*.png.
  ADEMÁS: smoke-entretemporada-multiple.mjs actualizado al invariante
  correcto (25/25): la composición ya no es la semilla pura sino
  EXACTAMENTE la rotación de las tablas capturadas, computada en node
  con la misma evolution.js — documentado en su cabecera por qué.
- REGRESIÓN completa en verde: smoke-entretemporada 13/13, smoke-
  entretemporada-cantera 24/24, smoke-filial, smoke-grabacion, smoke-
  retro, npm test 18/18, npm run build, huérfanas i18n 0.
- LÍMITES HONESTOS nuevos (documentados en ENTRE-TEMPORADAS.md): la rama
  «el usuario permanece en Segunda» no tiene control directo de harness
  (lógica simple verificada en node); el potencial de los sintéticos
  fichados se degrada al cruzar por el runtime; la economía no empeora
  en Segunda. Liga cerrada fuera de las 5 grandes: sin bolsa real de
  Segunda no hay rotación — degradación honesta documentada.
- CONTINUACIÓN NATURAL: slice 4 — estado de carrera + grabación real
  (converge con el ROADMAP: la pieza de estado persistente compartida).
  Y la deuda viva de siempre, ahora más visible: la regeneración de
  cantera a medio plazo — el pipeline de debutantes reales se agota tras
  el último debut_year de la semilla (T+3) y con ascensos el mundo
  diverge más años. ANTES de tocar el slice 4 leer ENTRE-TEMPORADAS.md
  entero y el ROADMAP: la grabación real comparte el mismo diseño de
  estado persistente.

## SESION NOCHE 2026-12-11 (III): ENTRE-TEMPORADAS SLICE 3 (1ª MITAD) CERRADA — composición multi-temporada: el mundo divergente se compone desde la semilla, la carrera no muere en el horizonte

- Tanda del plan ENTRE-TEMPORADAS (docs/ENTRE-TEMPORADAS.md — el slice 3
  primera mitad ya marcado HECHO ahí con el detalle completo y la medida
  del inventario). El latente prioritario del §8 queda SALDADO.
- INVENTARIO HONESTO confirmado en código y medido en datos antes de
  escribir: la 2ª transición buscaba el pack por la temporada en curso y
  reanclaba a la realidad — medido con los packs reales: 102 de los 412
  jugadores semilla desaparecían del mundo, 114 aparecían de la nada,
  colaban Betis/Sevilla/Tenerife (ascensos reales 2001) y expulsaban
  Racing/Numancia/Oviedo, y las medias reales pisaban la evolución
  divergente (Desio 74→68 real en vez del declive compuesto). Las edades
  de los continuantes coincidían numéricamente por accidente (+1 lineal
  en ambos mundos) — el daño era composición/medias/supervivencia.
- IMPLEMENTADO:
  · evolution.js — refactor de evolvePack en paso anual puro (evolveStep:
    envejece/retira/debuta un año con la unicidad aplicada) + bucle de
    composición n pasos sobre la semilla; la conciliación del usuario
    (runtimeSquad) UNA vez al final. Clave matemática del §8 verificada:
    monotonía exacta. Las noticias son solo las del último verano.
    Primera transición n=1 siempre → slices 1-2 bit a bit (regresión verde).
  · packboot.js — originSeason anclado en el payload (prepare lo siembra,
    continueSeason lo hereda intacto; fallback legacy = season, límite
    documentado: carreras viejas reanclan como antes, origen irrecuperable).
    El registro se consulta SOLO por la semilla — jamás por la temporada
    en curso. steps = años entre semilla y temporada nueva.
  · Cazado en la verificación: la bolsa europea vacía NO pisaba el data.js
    inventado (la guarda exigía array no vacío) — los equipos inventados
    resucitaban post-horizonte. Ahora una bolsa vacía es un DATO: Europa
    se apaga sola más allá del horizonte con guarda en userEuroComp (sin
    ella drawOpponent rompía con pick([]).id) y su noticia honesta.
- VERIFICADO end-to-end: tools/visual/smoke-entretemporada-multiple.mjs
  23/23 PASS 0 errores JS — dos transiciones completas Madrid 2000/01 →
  2002/03: composición idéntica a la semilla (20 qids; control negativo
  contra la real 2002/03 que SÍ existe en el registro), edades y medias
  del mundo compuesto exactas en el mercado (24 jugadores cruzados por
  qid contra la expectativa computada en node con la misma evolution.js,
  100%), supervivientes del usuario +2 exacto (23), Iniesta profesional
  en el índice del Barsalona con perla en su verano exacto, Portillo en
  la cantera con 20 años y noticia propia, Saviola (debut 2001) NO
  reanunciado. Y el borde del registro: La Liga 2026/27 → 2027/2028
  arranca y es jugable sin pack real de esa temporada (antes moría con
  'liga no encontrada'), Europa degradada honestamente. Capturas
  artifacts/visual/entretemporada-multiple-*.png.
- REGRESIÓN completa en verde: smoke-entretemporada 13/13, smoke-
  entretemporada-cantera 24/24 (ambos bit a bit sobre el refactor),
  smoke-filial entero, smoke-grabacion 38/38, smoke-retro, npm test
  18/18, npm run build. Huérfanas i18n: 0. Muertas: las 4 candidatas
  dormidas conocidas (informe solamente, limpieza aplazada por regla).
- CONTINUACIÓN NATURAL: slice 3 SEGUNDA MITAD — ascensos abstractos con
  el descenso del usuario INNEGOCIABLE (punto 5 del diseño: los tres
  peores reemplazados por los tres mejores de la bolsa real de Segunda
  con plantillas generadas del nivel de su fuerza — lo único inventado,
  explícito). ANTES de tocarlo: inventario de packs de Segunda por
  temporada (public/data/seasons/ESP-SD-* o lo que haya en el registro)
  y decisión de qué es jugar en Segunda. Y deuda viva derivada de la
  composición: el pipeline de debutantes reales se agota tras el último
  debut_year de la semilla (T+3) — regeneración de cantera a medio plazo.

## SESION NOCHE 2026-12-11 (II): ENTRE-TEMPORADAS SLICE 2 CERRADO — cantera anual: debuts reales en T+n con noticias, youthPlus cruzan la transición

- Tanda del plan ENTRE-TEMPORADAS (docs/ENTRE-TEMPORADAS.md, slice 2 ya
  marcado HECHO ahí con el detalle completo). INVENTARIO HONESTO primero:
  las canteras YA cruzaban la transición envejecidas +1 pero el debut_year
  era inerte — nada pasaba al llegar su año. Medido en el pack 2000/01:
  56 juveniles en la liga, 15 con debut en T+1 (Raúl Bravo en el Madrid;
  Saviola y Thiago Motta las perlas grandes del Barsalona).
- DECISIÓN DE DISEÑO documentada (era mía tomar): NO hay puerta de
  debut_year para promover — la promoción temprana es libertad what-if
  verificada por smoke-filial/staff-f3/staff-f33 y romperla era regresión
  de lo entregado. El debut muerde en el MUNDO: los rivales incorporan a
  sus debutantes reales como profesionales.
- IMPLEMENTADO:
  · evolution.js — en evolvePack, los juveniles de canteras rivales con
    debut_year alcanzado pasan de youth a la plantilla (media de debutante
    determinista por qid, misma curva base que la promoción del usuario,
    dorsal alto, techo=potencial real, fase CRECIMIENTO). Entran en el
    índice ligero de la liga, en la bolsa de ojeo joven del mercado y
    envejecen como profesionales. Tus debutantes NO suben solos: se
    quedan en el filial y se listan para noticia solo en su año exacto.
  · packboot/league/app — offseason.debuts en el payload (mine/pearls/
    count), noticias del arranque: individual por cada debutante propio
    (cat Cantera), individual de liga para perlas rivales pot≥85 (tope 3)
    y agregada del salto generacional. i18n: 3 plantillas × 7 idiomas.
    Los nombres de las noticias van en formato displayName («Raúl BRAVO»)
    como el resto del diario — la primera pasada usaba el crudo del pack
    y desentonaba.
  · youthPlus cruzan la transición (límite honesto 1 del slice 1 SALDADO):
    viajan en payload.youthPlus envejecidos +1, siembran S.youthPlus en
    la temporada nueva y sus qids entran en la unicidad — no debutan en
    su club de origen (con el slice activo se habrían duplicado: el hueco
    se volvía visible justo ahora).
- VERIFICADO end-to-end: tools/visual/smoke-entretemporada-cantera.mjs
  24/24 PASS 0 errores JS — cantera propia +1 exacto 5/5, Sergio García
  fichado de inferior cruza 17→18 sin duplicarse, noticia propia de Raúl
  Bravo, control negativo Portillo NO anunciado (debut 2002), perlas
  Saviola/Motta@FC Barsalona, agregada n=15, índice con Saviola y sin
  Iniesta, ventana FILIAL T+1 con 6 juveniles, promoción de Raúl Bravo
  por interfaz real (med 61 dorsal 26), partido con él en el once,
  persistencia tras recarga. Capturas artifacts/visual/entretemporada-
  cantera-*.png.
- REGRESIÓN completa en verde: smoke-entretemporada 13/13 (slice 1
  intacto), smoke-filial entero (la cantera de T1 no se rompió),
  smoke-grabacion 38/38, smoke-retro, npm test 18/18, npm run build.
  Huérfanas i18n: 0. Muertas: las 4 candidatas dormidas conocidas
  (limpieza aplazada por regla).
- HALLAZGO LATENTE PRIORITARIO para el slice 3 (documentado en detalle en
  docs/ENTRE-TEMPORADAS.md §8, leerlo antes de planificar): la evolución
  multi-temporada NO se compone — la segunda transición reconsulta el
  registro por la temporada en curso y reancla el mundo a la realidad
  (o mata la carrera si no hay pack de esa temporada). Se evaluó un
  parche rápido de anclaje al pack de origen y se DESCARTÓ a medias
  honestamente: sin composición año a año el mundo envejecería +1 siempre.
  El slice 3 empieza por ahí: refactor de evolvePack en paso anual +
  bucle de composición y harness de dos transiciones.
- CONTINUACIÓN NATURAL: slice 3 — primero la composición multi-temporada
  (latente de arriba), luego ascensos abstractos con el descenso del
  usuario INNEGOCIABLE (inventario de packs de Segunda pendiente) y la
  regeneración de cantera a medio plazo (pipeline se agota tras el último
  debut_year de la semilla al componer de verdad).

## SESION NOCHE 2026-12-11: GRABACIÓN REAL DE PARTIDA CERRADA — aviso solo con progreso sin grabar, reversión de verdad, trampa beforeunload

- Tanda del ROADMAP (spec «Grabación real de partida», ya marcado HECHO).
  INVENTARIO HONESTO primero (regla de la casa): probe tools/_probe-savecycle.mjs
  midió el ciclo grabar→recargar→continuar y resultó que casi TODO el estado
  ya se restauraba (eventos, resultados, economía, fichajes, táctica,
  Pichichi, copas, clasificación) — el hueco real era de DISEÑO: el aviso de
  salida se abría siempre aunque no hubiera nada que perder y el texto
  llamaba «provisional» a la grabación. Medir antes de escribir evitó
  reimplementar serialización que ya existía.
- IMPLEMENTADO:
  · league.js — huella de progreso: `unsavedProgress()` compara el estado
    vivo contra la referencia de partida nueva/grabación/carga (excluye
    view/unread/staffMarket — mutan al mirar pantallas sin nada real que
    perder). La referencia se captura TRAS normalizar en load(): la
    migración de campos no es progreso. `fpDiff()` exportado como
    diagnóstico para harnesses (claves divergentes + índice textual).
  · app.js — open('abandonar') intercepta: sin progreso la salida va
    directa al launcher sin modal. Textos honestos nuevos (rama con
    grabación «Hay progreso sin grabar desde la última grabación…», rama
    sin grabación la de siempre; «provisional» eliminada del juego). Botón
    «Salir sin grabar». Trampa beforeunload con progreso sin grabar.
    Acción to-launcher: revierte la memoria con load() o reset() — sin
    esto el aviso mentía porque teamsel reentra conservando el estado.
  · launcher.js — OJO ESTRUCTURAL PERMANENTE: la acción «to-launcher» del
    launcher se ELIMINÓ porque Object.assign(ACTIONS, LA.actions()) la
    pisaba sobre la canónica de app.js y la reversión nunca corría (bug
    cazado por el harness: la guarda daba true y la reversión no se
    ejecutaba — imposible hasta ver la acción duplicada). NO reintroducir
    acciones homónimas en launcher.js sin mirar app.js.
  · i18n.js — 2 filas nuevas × 7 idiomas (tools/_insert-i18n-grabacion.py).
    Las viejas («…provisional…» y «Volver al menú principal de todas
    formas») quedan DORMIDAS en T — limpieza de muertas aplazada por regla.
- VERIFICADO: tools/visual/smoke-grabacion.mjs 38/38 PASS 0 errores JS —
  arranque limpio, salida directa sin aviso, dirty al jugar, ambas ramas
  del aviso, reversión real en las DOS ramas (sin grabación → temporada
  nueva; con grabación → última grabación), mutaciones profundas
  persistentes tras recarga (fichaje Fran González, promoción Raúl BRAVO,
  vector de desmarque slot 5), leer el diario no ensucia. Capturas
  artifacts/visual/grabacion-*.png.
- REGRESIÓN completa en verde: smoke-i18n-opciones (actualizado al contrato
  nuevo: hay que ensuciar de verdad con playNext antes de cada rama porque
  el aviso ya no se abre en limpio — y grabar limpia la huella, hay que
  reensuciar), retro, copa, filial, cursos, i18n-staff, fin-temporada
  (harness actualizado: el botón del cierre es «Jugar la {season}» desde
  el slice 1 de entre-temporadas — rotura preexistente, no de esta tanda),
  entretemporada 13/13, npm test 18/18, npm run build. Huérfanas i18n: 0.
  Muertas: 4 candidatas (2 dormidas de esta tanda + 2 preexistentes) —
  informe solamente, limpieza aplazada.
- CONTINUACIÓN NATURAL (en orden del arranque de sesión): la ENTRE-
  TEMPORADAS sigue abierta con el slice 2 (cantera anual — debuts reales
  T+1 con noticias; los datos debut_year ya están en los packs y las
  canteras ya envejecen en la transición — ver la entrada diurna de hoy
  justo debajo). Después vendría el filtro de la regla de oro del mundo
  vivo (juvenil fichado no aparece en su club histórico) y los límites
  honestos listados en la entrada diurna.

## SESION DIURNA 2026-12-11: ENTRE-TEMPORADAS SLICE 1 CERRADO — la transición de temporada es jugable (1389cd0 + i18n)

- El usuario respondió las preguntas de diseño (grabadas en
  docs/ENTRE-TEMPORADAS.md §7): opción C, curva determinista, descenso
  INNEGOCIABLE. El slice 0 YA EXISTIA (hecho en las noches — el cierre
  rico con campeon/copas/Pichichi). Antes de planificar una feature del
  candidato: mirar git log — la leccion ya estaba escrita y aun asi casi
  caigo.
- SLICE 1 VERIFICADO end-to-end (tools/visual/smoke-entretemporada.mjs,
  13/13 PASS, 0 errores JS): temporada completa simulada por evaluate
  (72 eventos), boton «Jugar la 2001/2002» en el cierre, recarga y la
  T+1 arranca en Semana 1 con los 23 supervivientes envejecidos +1
  exacto, Sanchis retirandose a los 36 como en la historia real con su
  noticia de despedida, mercado/calendario regenerados, unicidad (nadie
  tuyo sale en el mercado), captura artifacts/visual/entretemporada-t2.png.
- Piezas: public/js/evolution.js (nucleo determinista semilla-qid:
  career_phase real CRECIMIENTO/PRIME/DECLIVE, retiradas por modelo
  edad+posicion POR 38-41 / DEF-MED 35-37 / DEL 34-36, fisicos caen
  antes que tecnicos), packboot.continueSeason (fetch del mismo pack,
  evolucion, re-derive con sel de etiqueta nueva — la composicion sale
  del entry original), noticias de offseason en league.js, botones del
  cierre en app.js. i18n: 8 claves x 7 idiomas.
- LIMITES HONESTOS conocidos (candidatos de continuacion):
  1. los juveniles fichados aun en filial (youthPlus) NO cruzan la
     transicion — se quedan en la cantera de origen sin duplicar
  2. los EMPLEADOS se regeneran frescos en la T+1 (no envejecen ni
     persisten — STAFF.migrateOrInit sobre la media nueva)
  3. si las retiradas dejan la plantilla sin POR el mercado es la unica
     salida — no hay red de seguridad
  4. el dinero/palmares/historial NO cruzan: es slice 4 (estado de
     carrera). La T+1 arranca con presupuesto nuevo de directiva
  5. composicion de la liga identica (sin ascensos/descensos): slice 3,
     donde el descenso del usuario es INNEGOCIABLE segun el usuario —
     hay que decidir que es jugar en Segunda (inventario de packs de
     Segunda por temporada pendiente)
- SIGUIENTE SLICE: el 2 (cantera anual — debuts reales T+1 con noticias)
  es el natural: los datos debut_year ya estan en los packs y las
  canteras ya envejecen en la transicion. Harness: promover la T+1 y
  comprobar que los debut_year==T+1 aparecen.
- OJO al reutilizar el harness: la navegacion al partido-final depende
  de que la vista partido se abra por defecto al pulsar SEGUIR; si el
  auto-arranque cambia, revisar el tramo intermedio.

## Sesion 2026-12-10 (linea de pantallas, noche XV): spec PICHICHI/ZAMORA CERRADO — coherencia cronica, fallback inventada y harness reparado

- INVENTARIO HONESTO al abrir (la leccion de la sesion): el relevo de
  noche XIV listaba Pichichi/Zamora como pendiente, pero YA ESTABA HECHO
  y commiteado desde el 8 dic (7200721 — indice leaguePlayers en packboot,
  atribucion en league.js, regla Zamora dinamica, UI con pestañas) y con
  i18n saldado el 9 dic. El commit nunca se documento en este relevo y por
  eso parecia pendiente. REGLA: antes de planificar una feature del
  candidato, mirar si ya existe en git log — media sesion de trabajo
  fantasma evitada. Lo que SI estaba mal de verdad:
  1. smoke-pichichi.mjs en ROJO: el harness media #modal-body pero el
     refactor de la familia (5517482) convirtio clasificacion/resultados
     en pantallas de stage — la bateria de noche XIV no lo incluia y la
     rotura paso inadvertida.
  2. BUG DE COHERENCIA real: los goles del usuario se atribuian por sorteo
     independiente en attributeGoals MIENTRAS matchEvents narraba otros
     goleadores — el Pichichi podia contradecir la cronica y la pantalla
     de Estadisticas (que si cuenta los narrados) en el primer partido.
  3. Fallback de liga inventada sin decidir: data.js no trae leaguePlayers
     y la seccion habria mostrado solo jugadores del usuario (media verdad).
- TANDA cerrada end-to-end:
  · league.js — noteGoal extraido; playLiga ya no sortea los goles del
    equipo del usuario; playNext los anota SOLO en liga con los goleadores
    que la cronica acaba de narrar (mismos eventos que Estadisticas). Los
    rivales siguen con atribucion ponderada DEM/DEL y el Zamora con el
    portero real del once (rotacion visible).
  · app.js — trofeosLiga() no pinta si no hay D.leaguePlayers: sin
    plantillas rivales no hay carrera que contar (honestidad de cantera).
    Descartado generar sinteticos: la inventada es arranque de emergencia.
  · smoke-pichichi.mjs reescrito al contrato de pantallas: coherencia
    verificada PARTIDO A PARTIDO en la aceleracion (0 divergencias en 7;
    agregado exacto 29==29 con los marcadores), regla Zamora, pantalla en
    #scr-body, cruce de pestañas, fallback con restauracion. 23/23 PASS.
  · ROADMAP spec marcado HECHO con decisiones: descartados la pestaña
    Fases (la cubren sidebar+fichas de copa) y el selector de division
    (decoracion deshonesta — solo primera es jugable). Limite documentado:
    clave equipo|corto no agrega traspasos mid-season dentro de la liga.
- Regresion en la misma pasada, todo verde: smoke-estadisticas (TODO EN
  VERDE — comparte el flujo de partido tocado), smoke-copa (0/0), npm test
  18/18, npm run build, smoke-retro (verificar antes de cerrar el commit).

## Siguiente (orden de candidatos, tras noche XV)

  a) PRIORIDAD ABSOLUTA: cualquier reporte del usuario sobre la pizarra
     horizontal, el estado de plantilla o las carreras Pichichi/Zamora.
  b) NO hacer joyas_fisicas (podada). analista_mercado BLOQUEADO.
     ENTRE-TEMPORADAS PROHIBIDO hasta que el usuario responda las 4
     preguntas de docs/ENTRE-TEMPORADAS.md.
  c) i18n agotada en todo el escritorio — no buscar trabajo salvo
     regresion roja.
  d) CAMINO PRINCIPAL — FEATURES con harness propio e inventario honesto
     (mirar git log antes de planificar, leccion noche XV):
     1. CSS muerto tb255 (unico resto del spec ROADMAP clasificacion):
        reglas rgba(var(--tbNN),a) sin sufijo -rgb muertas en produccion.
        OJO: activarlas cambia el render — capturas antes/despues; mejor
        en sesion con el usuario por ser puramente visual.
     2. Limite conocido de las bajas: la ficha del que se fue a otra liga
        sale pobre en la temporada vista — si al usuario le chirrria,
        abrir la ficha en su ultima temporada en el club.
     3. CALIFICACION ya existe como pantalla (familia de plantilla); las
        pendientes grandes de plantilla estan todas hechas. Mirar el
        roadmap para la siguiente feature grande que no dependa de
        entre-temporadas.
     4. Europa: la clasificacion europea de la temporada siguiente por
        puesto real — bloqueada por ENTRE-TEMPORADAS.

## Sesion 2026-12-10 (linea base de datos, noche XIV): ESTADO REAL DE PLANTILLA vivo — leyenda continua/fichaje/ascendido/baja con datos reales, CERRADO end-to-end

- CONTEXTO al abrir: la reescritura paralela seguia sin commitear (bloqueados
  app/tacsim/styles). Sin reportes. Tanda del candidato e en territorio
  propio: la leyenda del estado de plantilla de la Base de datos (spec
  ROADMAP 2026-12-08 — «verificado con el usuario: quiere esta leyenda
  viva»). Solo database.js y harness nuevo — ni una linea de CSS: las cuatro
  marcas db-mark ya existian para el modo ejemplo.
- A MITAD DE SESION la reescritura paralela SE COMMITEO (d613c29 la pizarra
  horizontal 2D + 4b37257 su relevo): la contaminacion del working tree
  desaparecio. Mi tanda no la rozaba (database.js/tools). Bateria de
  regresion sobre HEAD integrado corrida al cierre por el candidato d:
  smoke-tactica VERDE (0 fallos — ya mide el modelo horizontal nuevo:
  chapa arrastrada, flecha de desmarque dibujada, linea de presion,
  marcaje al hombre, simulacion 2D en vivo — la deuda que anunciaba su
  relevo parece saldada en el propio commit), smoke-i18n-tactica VERDE
  (inventario 94+17), smoke-alineacion VERDE, smoke-retro 0 errores,
  npm test 18/18, npm run build.
- INVENTARIO HONESTO PRIMERO: la leyenda se pintaba pero toda fila real
  salia «continua» (p.status solo lo genera el demo). Datos medidos antes
  de escribir ni una linea: La Liga 2010/11 — 500/500 qids, 495 con
  hechos, 473 con j; el diff del Madrid del verano 2010 es exacto (altas
  Özil/Khedira/Di Maria/Carvalho/Canales/Pedro Leon, bajas Raul/Guti/Van
  Nistelrooy/Van der Vaart/Dudek/Drenthe); ascendidos reales (hg0+j==anio+
  sin pcl): Morata, Adan, Sergi Roberto, Bartra, Illarramendi, Juanmi — 18
  en la liga. España tiene TODAS las temporadas consecutivas 2000/01 a
  2026/27, asi que el diff casi siempre es posible.
- DISEÑO (documentado en el codigo):
  · diff T-1→T de la misma liga: estaba → continua; no estaba → fichaje,
    o ascendido del filial si hg0 && j==anio && sin pcl (canterano cuya
    etapa senior empieza esta temporada y no viene de otro club).
  · las bajas del verano se cuelgan al FINAL de su columna con la marca
    roja — nunca fueron de esa plantilla, pero completan el mercado; el
    contador de cabecera solo cuenta la vigente.
  · fallback por f.j cuando no hay pack T-1 en el registro (la 2000/01 y
    los huecos de ligas menores): fichajes por año de llegada y SIN bajas
    — limite honesto: no se puede saber quien se fue sin la plantilla
    anterior.
  · sin spoilers por construccion: solo pasado de la temporada consultada
    — las bajas son del verano previo, mismo grano epistemico que los
    fichajes. Se DESCARTO marcar bajas en la vista de T-1 (usa datos del
    futuro de la temporada consultada — rompe el invariante).
  · cruce por qid estable; los ids sinteticos club-pN (jugadores sin qid)
    cruzan por nombre.
  · la carga perezosa de T-1 comparte la promesa deduplicada de
    ensureLeague con el prefetch vecino y repinta solo cuando el pack
    llega de verdad — sin bucles.
  · las bajas se pintan con su slot de T-1 (media/dorsal de su ultima
    temporada en el club). LIMITE conocido: al pinchar una baja la ficha
    abre en la temporada vista — si se fue a otra liga o se retiro sale
    pobre (raiz sin hechos de slot). Mejorable en otra tanda si el usuario
    lo echa en falta.
- VERIFICACION end-to-end: smoke-estados.mjs NUEVO verde — Madrid
  2010/11: Casillas cont, Özil/Khedira/Di Maria new, Morata/Adan up, 6
  bajas con Raul de down; contadores de columna cuadran con la vigente
  (2+8+11+5=26). Fallback 2000/01: Figo/Makelele new por j=2000,
  Casillas/Raul cont, 0 bajas. Regresion: smoke-club 0 errores, smoke-pf2
  verde, smoke-i18n-museo VERDE (la plantilla it/fr/de con las marcas no
  rompe nada — la leyenda ya estaba traducida), npm test 18/18, build.
  OJO del harness: «Raul» exige match EXACTO de nombre — Raul Albiol era
  compañero en 2010/11 y el substring choca (documentado en la cabecera
  del harness).
- COMMIT NORMAL (ya no quirurgico — la pizarra se commiteo a media
  sesion): database.js + el harness. El ruido del working tree sigue
  fuera.

## Siguiente (orden de candidatos, tras noche XIV)

  a) PRIORIDAD ABSOLUTA: cualquier reporte del usuario sobre la pizarra
     horizontal nueva o el estado de plantilla de la Base de datos.
  b) La reescritura paralela YA ESTA COMMITEADA — no queda territorio
     bloqueado: app.js/tacsim.js/styles.css vuelven a ser editables y los
     commits son todos NORMALES. La deuda que su relevo anunciaba
     (reescribir smoke-tactica al nuevo modelo) resulto estar ya saldada:
     la bateria paso verde entera sobre HEAD integrado en esta sesion.
  c) NO hacer joyas_fisicas (podada en F3.5). analista_mercado BLOQUEADO
     (exige mercado de libres). ENTRE-TEMPORADAS PROHIBIDO hasta que el
     usuario responda las 4 preguntas de docs/ENTRE-TEMPORADAS.md.
  d) i18n agotada en todo el escritorio — no buscar trabajo salvo
     regresion roja en la bateria.
  e) CAMINO PRINCIPAL: FEATURES. Pendientes con spec y territorio libre:
     · Pichichi/Zamora en Clasificacion (SPEC EN CURSO del ROADMAP, con
       regla dinamica de minimos del Zamora): exige contadores por jugador
       en league.js + indice de plantillas rivales en packboot + la UI en
       app.js (ya desbloqueado). Vertical slice grande — conviene medir
       primero que hay y partirlo con harness propio desde el primer dia.
     · ESTADISTICAS de plantilla (misma dependencia de contadores por
       partido — hacer despues de Pichichi/Zamora) y luego SEGUROS.
     · Cabeceras de pantalla y composicion interior de
       Clasificacion/Resultados (spec en este documento) — el mockup del
       usuario separa Clasificacion/Resultados/Fases en pestañas.
     · Limite conocido de las bajas: la ficha del que se fue a otra liga
       sale pobre en la temporada vista — si al usuario le chirrria, abrir
       la ficha en su ultima temporada en el club.
     Siempre vertical slice (cada feature termina jugable), con harness
     end-to-end propio e inventario honesto antes de escribir ni una
     linea.


## Pizarra horizontal 2D — COMPLETADA (2026-12-10 noche, commit d613c29)

El simulador de jugada es ahora el port fiel del Mánager Táctico 98 de
Descargas que el usuario pidió: campo horizontal (se ataca de izquierda a
derecha), pizarra interactiva con chapas arrastrables por fase, flechas de
desmarque/diagonal/repliegue/marcaje dibujadas tirando desde la chapa,
línea de presión arrastrable, chapas 3D con kit real y barra de energía,
redes y banquillos. Las flechas persisten en tactics.advanced (runs/marking/
simpos/simarrows) y gobiernan el partido. Verificado en vivo: dibujo de
flecha con ratón persistido, simulación al 48' con gol, cero errores JS.
17 claves i18n nuevas en los 7 idiomas. OJO: el harness smoke-tactica.mjs
mide la interacción de la versión vertical anterior — hay que reescribir
sus aserciones de la pestaña simulación contra el nuevo modelo (pendiente).

# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10 noche XIV — ESTADO REAL DE PLANTILLA vivo en la Base de datos con harness propio; la reescritura paralela de la pizarra YA ESTA COMMITEADA y la bateria de regresion paso verde entera sobre HEAD integrado; el camino principal vuelve a ser FEATURES)

## Sesion 2026-12-10 (linea i18n, noche XIII): FIN DE TEMPORADA cerrado — harness nuevo + DOS deudas reales reparadas, end-to-end

- CONTEXTO al abrir: la reescritura paralela seguía sin commitear (mtimes de
  las 20:48 en tacsim/app/styles; el mtime de i18n.js de las 21:58 era el
  propio inserto de noche XII, no un write nuevo). Arranque con prompt
  automático (usuario no disponible): no se tocó y no se preguntó. Sin
  reportes. Tanda del candidato c: la pantalla de FIN DE TEMPORADA (L.over),
  la única zona del escritorio sin harness i18n.
- INVENTARIO HONESTO PRIMERO, dos probes de una pasada:
  · tools/_probe-finstatic.py — las 34 claves estáticas de la pantalla ya
    tenían TODAS fila en T (deuda estática cero, como en zonas menores).
  · tools/_probe-fin-over.mjs — la pantalla EN VIVO (temporada entera
    acelerada por playNext, 35-40ms) descubrió la deuda que el estático no
    podía ver: el HOMÓNIMO «Final». La fila «Final» de T significa fin del
    PARTIDO («Fine»/«Fin»/«Ende»/«Koniec»/«Конец»/«終了»/«终场» — correcta
    en el reloj y la moviola) pero las rondas de copa se llaman igual en los
    datos, y el cierre pintaba «Eliminati in Fine» / «Éliminés en Fin» /
    «Ausgeschieden im Ende» — «eliminados en el FIN», roto en los 7 idiomas.
- REPARACIÓN 1 (homónimo): la ronda final pasa a ser «Final::ronda» EN LOS
  DATOS (tools/_patch-finalronda-data.py — data.js es la única fuente de
  rondas: packboot nunca redefine competitions, solo muta el nombre de liga;
  y verificado antes de parchear: rounds.name solo se pinta — fxLabel,
  roundLabelOf, copasSide, crónicas con marcador '@' y el propio cierre —,
  nunca se compara ni indexa; fx.label es write-only legacy). Su fila propia
  de T (tools/_insert-i18n-finalronda.py): Finale/Finale/Finale/Finał/Финал/
  決勝/决赛. En español y fallback se sigue mostrando «Final» (visibleKey
  recorta el sufijo). app.js NO se tocó — contaminado por la pizarra — y la
  vía de datos lo hizo innecesario. Verificado en vivo con re-probe:
  «Eliminati in Finale» / «Éliminés en Finale» / «Ausgeschieden im Finale».
- HARNESS NUEVO tools/visual/smoke-i18n-fin.mjs (patrón consolidado):
  inventario curado de 37 claves resuelto en los 7 idiomas + chequeo
  SEMÁNTICO del homónimo («Final::ronda» debe dar la acepción deportiva y
  «Final» debe SEGUIR dando la de fin de partido — el missing no puede ver
  esa regresión porque T[key] || T[visibleKey] la enmascara) + recorrido
  it/fr/de con la temporada entera acelerada: cierre abierto desde el balón
  con fallback=0/overflowX=0, positivos duros de héroe/ficha/secciones/
  acciones/trofeos, ARCO DE COPAS contrastado contra la verdad del motor
  (la ronda real de eliminación de cada copa con su traducción hardcoded —
  dinámico, nunca asume desenlace: en las corridas ejercitó campeón de copa,
  eliminado en la Final y eliminado en 1ª ronda), la clasificación final
  abriéndose desde el cierre (OJO: clasificacion es SCREEN_VIEWS, pantalla
  en #screen con cuerpo .scr__body — medirla en #modal da cero filas) y la
  cabecera en estado L.over (play-meta «Fine stagione»/«Fin de saison»/
  «Saisonende») medida tras cerrar y dejar repintar — renderInfo llega tarde
  al cambio de idioma y medirla al abrir el modal mide el idioma anterior.
- LA BATERÍA DE REGRESIÓN DESCUBRIÓ LA SEGUNDA DEUDA: smoke-i18n-zonas en
  rojo con fallback «Rusia» en previa/moviola — aleatorio según el sorteo de
  copa. CAZA CON TRAMPA DE PILA (tools/_probe-rusia.mjs — monkeypatch de
  missing.add en la página, técnica nueva documentada): la raíz es coachOf
  (app.js:70) — los clubes europeos de la bolsa UEFA no tienen entrenador
  real y la cabecera del partido pinta en su lugar el PAÍS del club con
  t(tm.country). De los 42 países posibles de la tabla COUNTRY_ES de
  packboot.js solo 8 tenían fila (los que ya eran países de liga jugable).
- REPARACIÓN 2 (países): las 38 filas que faltaban con el patrón de filas
  genéricas (tools/_insert-i18n-paises.py — vocabulario de país estándar;
  «Irlanda del Norte»/«Países Bajos»/«Bielorrusia»/«Chequia» incluidas).
  app.js sigue sin tocarse. Y el harness de zonas queda reforzado para
  siempre: su inventario incorpora los 42 países de COUNTRY_ES — la deuda
  era aleatoria en pantalla, pero la resolución directa es determinista.
- VERIFICACIÓN end-to-end, TODO en verde: smoke-i18n-fin.mjs (0 fallos),
  smoke-i18n-zonas.mjs (VERDE con el inventario ampliado a 115 claves),
  smoke-fin-temporada, smoke-copa (0 fallos — ejercita rondas con el nombre
  nuevo), smoke-retro (0 errores), smoke-i18n-competiciones (VERDE),
  npm test 18/18, npm run build, orphan=0. dead sigue en 1 (la clave vieja
  del laboratorio de pizarra, vestigio del bloque paralelo — no tocarla).
- COMMIT QUIRÚRGICO otra vez (tools/_commiti18n-noche13.py): en HEAD entran
  solo mi fila «Final::ronda» y las 38 de países; el bloque paralelo de 17
  sigue en el working tree sin commitear. data.js entra normal (no está
  contaminado). T pasa de 1395 a 1434.
- ESTADO i18n TRAS ESTA TANDA: la línea de zonas queda AGOTADA de verdad —
  todas las pantallas del escritorio Y el fin de temporada tienen harness
  propio con recorrido it/fr/de, orphan=0 y las dos últimas deudas profundas
  reparadas. Lo que queda sin medir son estados aún más raros (la crónica
  minuto a minuto a velocidad real — mismos literales que el rápido — o
  combinaciones exóticas de copas), sin valor de reparación previsible.

## Siguiente (orden de candidatos, tras noche XIII)

  a) PRIORIDAD ABSOLUTA: cualquier reporte del usuario sobre la pizarra
     nueva/simulador/scouting/potencial. Y sigue pendiente la decisión sobre
     la reescritura paralela (commitearla o descartarla) — si el usuario no
     la ha commiteado ya, preguntarle UNA SOLA VEZ cuando esté disponible;
     si arranca con el prompt automático, no tocarla.
  b) NO hacer joyas_fisicas (podada deliberadamente en F3.5). analista_mercado
     BLOQUEADO. ENTRE-TEMPORADAS PROHIBIDO (las 4 preguntas sin responder).
  c) i18n: la línea está AGOTADA en todo el escritorio (zonas + fin de
     temporada con harness, orphan=0). Ya no queda candidata de reparación
     i18n: cualquier deuda futura la descubrirán los harnesses existentes en
     la batería de regresión. Si se insiste en la línea, lo único con algo de
     valor es la crónica minuto a minuto a velocidad real (no resultado
     rápido) en it/fr/de — pero comparte literales con el camino rápido y el
     retorno es ínfimo.
  d) Si el usuario commitea la pizarra: correr la batería de regresión sobre
     HEAD integrado (smoke-tactica, smoke-i18n-tactica, alineacion, retro,
     npm test, build) — los harnesses ya están adaptados desde noche XI — y
     los lotes i18n vuelven a ser commits NORMALES (no quirúrgicos).
  e) Con la línea i18n agotada, el camino principal vuelve a ser FEATURES:
     revisar las pantallas pendientes de este documento (composición interior
     de Clasificación/Resultados, cabeceras, botón Volver) o los ladrillos de
     datos/función que marque el ROADMAP — siempre vertical slice y con
     harness end-to-end propio.


## Sesion 2026-12-10 (linea i18n, noche XII): ZONAS MENORES del desk cerradas — harness nuevo + deuda real de crónicas reparada, end-to-end

- CONTEXTO al abrir: sin cambios en la reescritura paralela (mtimes de las
  20:48, sin writes nuevos; sigue sin commitear y no se tocó). Sin reportes
  del usuario. Los candidatos b (podado) y d (bloqueado/prohibido) no eran
  viables: tanda del candidato c, mini-lotes i18n de zonas menores.
- INVENTARIO HONESTO PRIMERO (regla del relevo), dos probes de una pasada:
  tools/_probe-zonas-menores.mjs (primer render) y tools/_probe-zonas-profundo.mjs
  (3 jornadas reales por playNext, interacciones incluidas) midieron deuda
  CERO en calendario/decisiones/estadio/rival/noticias. tools/_orphan-i18n.mjs
  también daba cero huérfanas estáticas. Conclusión: no había mini-lote que
  reparar en primer render — la pieza era el HARNESS de cierre de las últimas
  zonas del desk sin verificación i18n permanente.
- TANDA construida: tools/visual/smoke-i18n-zonas.mjs NUEVO — calendario
  (con resultados V/E/D reales y «Por sortear», click en partido incluido),
  decisiones (cambio de prima real con repintado de la nota interpolada y
  slider de precio), estadio (botones de obras traducidos), rival (verdict
  del ojeador contra las 3 traducciones), diario con crónicas reales
  (categoría Crónica visible, fechas interpoladas, huecos rellenados) y el
  PARTIDO EN VIVO completo por interfaz en cada idioma (previa → resultado
  rápido → final con reloj/cronología/moviola real). Patrón de los hermanos:
  inventario curado (69 claves) resuelto en los 7 idiomas + recorrido it/fr/de
  con fallback=0, overflowX=0 y positivos duros extraídos de T.
- HITO DEL HARNESS: su PRIMER recorrido vivo descubrió deuda REAL que los
  probes no veían porque exige estados aún más profundos:
  · una roja en el partido jugado en italiano — «¡Tarjeta roja para {p}!»
    caía a fallback, y con ella su hermana «Segunda amarilla para {p}:
    ¡expulsado!». Inventario completo de crónicas antes de insertar
    (tools/_probe-cronicas.py): eran las ÚNICAS 2 de las 24 claves key: de
    league.js sin fila. Por eso el extractor estático no las veía: el valor
    de key: es un TERNARIO (segunda ? ... : ...) y la extracción de
    key:'...' solo cubre el literal directo — ceguera documentada nueva del
    orphan, anotada para su cabecera cuando alguien la revise.
  · la categoría «Champions» en el diario alemán — la crónica de copa usa
    el short de la competición como categoría (league.js:1915) y se pinta
    con t(n.cat); Copa del Rey/UEFA/Copa de la UEFA/Europa League/Copa ya
    tenían filas genéricas y solo «Champions» faltaba. Se insertó como fila
    genérica de competición siguiendo el patrón consolidado (short
    internacional en it/fr/de como «UEFA»; forma nativa en pl/ru/ja/zh como
    «Liga Europy»/«ヨーロッパリーグ»: Liga Mistrzów / Лига чемпионов /
    チャンピオンズリーグ / 欧冠). OJO: no se rediseñó la categoría hacia el
    marcador '@@' porque exigía tocar app.js — contaminado por la
    reescritura paralela — y la práctica consolidada del proyecto es que
    los shorts de copa son filas genéricas que flexionan en el diario.
- REPARACIÓN: tools/_insert-i18n-cronicas.py — 3 filas con las convenciones
  copiadas de las vecinas («Tarjeta amarilla», «¡Gol de {p}!», «Penaltis…»):
  espacio francés antes de » !/:«, «Platzverweis»/«удаление» como término
  nativo de expulsión, «两黄变一红» (la expresión china estándar de la
  segunda amarilla). Anclas comprometidas en HEAD (fuera del bloque
  paralelo). T pasa de 1392 a 1395.
- VERIFICACIÓN end-to-end, TODO en verde: smoke-i18n-zonas.mjs (0 fallos/0
  errores tras la reparación — la primera corrida había fallado exactamente
  en las 2 deuda, lo que valida el harness), inventario 69 claves × 7
  idiomas, smoke-retro (0 errores), smoke-copa (0 fallos — y ejercita de
  paso las crónicas de Champions del Madrid 2000/01), npm test 18/18,
  npm run build, orphan=0. dead sigue en 1: la clave vieja del laboratorio
  de pizarra, vestigio de la reescritura paralela — NO es nuestra, revive
  si el usuario descarta la pizarra y se limpia si la commitea.
- COMMIT QUIRÚRGICO otra vez (tools/_commiti18n-cronicas.py, patrón
  hash-object/update-index de noche X/XI): en HEAD entran solo las 3 filas
  nuevas; el bloque paralelo de 17 sigue en el working tree sin commitear.
- ESTADO i18n TRAS ESTA TANDA: TODAS las zonas del escritorio tienen harness
  propio (prepartida, alineación, familia de plantilla, competiciones,
  economía/mercado, staff/opciones, táctica, base de datos/museo y ahora las
  zonas menores + partido en vivo). Lo que queda sin harness i18n son estados
  profundos especiales: la pantalla de FIN DE TEMPORADA (L.over — héroe de
  campeón, tu temporada, copas, trofeosLiga) nunca se ha medido en it/fr/de,
  y la crónica minuto a minuto con velocidad real (no resultado rápido) solo
  difiere en el ritmo, no en los literales.

## Siguiente (orden de candidatos, tras noche XII)

  a) PRIORIDAD ABSOLUTA: cualquier reporte del usuario sobre la pizarra
     nueva/simulador/scouting/potencial. Y sigue pendiente la decisión sobre
     la reescritura paralela (commitearla o descartarla) — si el usuario no
     la ha commiteado ya, preguntarle UNA SOLA VEZ cuando esté disponible;
     si arranca con el prompt automático, no tocarla.
  b) NO hacer joyas_fisicas (podada deliberadamente en F3.5). analista_mercado
     BLOQUEADO. ENTRE-TEMPORADAS PROHIBIDO (las 4 preguntas sin responder).
  c) i18n: la línea de zonas está AGOTADA como reparación — todo el desk tiene
     harness y orphan=0. Lo único que queda es la pantalla de FIN DE TEMPORADA
     (sembrar L.over o jugar la temporada entera acelerada, medir héroe/ficha/
     copas/trofeos en it/fr/de) — candidata pequeña si no hay nada mejor.
     OJO: cualquier insert nuevo en i18n.js sigue exigiendo commit quirúrgico
     mientras el bloque paralelo no se commitee.
  d) Si el usuario commitea la pizarra: correr la batería de regresión sobre
     HEAD integrado (smoke-tactica, smoke-i18n-tactica, alineacion, retro,
     npm test, build) — los harnesses ya están adaptados desde noche XI.


## Sesion 2026-12-10 (linea verificación, noche XI): harnesses adaptados al NUEVO contrato de la pizarra, CERRADO end-to-end — la reescritura paralela sigue sin commitear

- CONTEXTO al abrir: la reescritura paralela de la pizarra (tacsim.js
  entero + app.js + styles.css + 17 filas i18n) seguía en el working tree
  sin commitear. La sesión paralela ya NO corría como proceso (sin writes
  desde las 20:48; el único devin vivo era el de esta sesión; el vite de
  5196 lo levantó ella a las 20:26). Como no se podía preguntar al usuario,
  NO se tocaron sus ficheros — la tanda fue de ADAPTACIÓN DE HARNESSES,
  territorio propio (tools/visual/), que es además la deuda técnica que el
  relevo noche X marcaba para cuando la pizarra entrase: los harnesses
  miden el working tree, y el working tree YA es la pizarra nueva.
- PROBE PRIMERO (regla del relevo): tools/_probe-tsim-nuevo.mjs midió en
  vivo el contrato nuevo antes de escribir una sola expectativa:
  · la pestaña simulación arranca en modo PIZARRA (board): reloj a 0 y
    congelado, barra de fases/herramientas visible, simbar y registro
    ocultos, el botón visible es «Simular la jugada»; el saque inicial ya
    está en el log del estado aunque no se pinte.
  · arrastre de chapa con la herramienta mover → simpos.attack[slot] en
    horizontal normalizado 0-1 (x = dirección de ataque).
  · flecha de desmarque tirando desde la chapa → simarrows.attack[slot]
    {type:'run',toX,toY} Y vuelco a runs.attack[slot] en unidades de campo
    vertical (el modelo que gobierna el partido: dy -12 hacia adelante);
    el registro anota «Desmarque de X dibujado en la pizarra.».
  · línea de presión arrastrable solo en fase sin balón: escribe av.line
    entero 0..3 (0.26 + line*0.13 en horizontal).
  · marcaje al hombre: se tira desde la chapa hasta un rival FANTASMA;
    escribe marking[slot]=2 y simarrows.defense[slot]{type:'mark',oppIdx}.
  · al simular: intercambio de visibilidades (simbar/boardbar/botones de
    modo), el reloj corre (~1.45 min/s a ×1), la chapa con flecha se
    desvía hasta 0.25 del base ejecutándola. El golpeo se mide en el
    espacio normalizado SIN padding del canvas (clientX/rect.width) — las
    posiciones de chapa se calculan replicando positions() del motor.
  · board.mode/phase/tool PERSISTEN entre remontajes del DOM mientras no
    cambie la firma formación+once+rival (lo resetea solo el cambio de
    sig) — importante para harnesses que reabren la pestaña.
- TANDA construida:
  · smoke-tactica.mjs REESCRITO en su sección de simulación: arranque en
    modo edición con reloj congelado, visibilidades de barras y botones,
    insignia «Pizarra: con balón», arrastre de chapa a simpos, flecha de
    desmarque a simarrows+runs, línea de presión 0→2, marcaje al hombre
    sobre rival fantasma, informe táctico movido por lo dibujado, cambio
    a modo sim con reloj vivo, pausa/×4/reinicio, fidelidad de la flecha
    de pizarra (desviación >0.05 normalizada), vuelta a pizarra que
    recongela, partido real y persistencia ampliada (simpos, simarrows,
    line y los marking de ambos caminos). Las secciones de las otras
    cinco pestañas quedan intactas — su contrato no cambió.
  · smoke-i18n-tactica.mjs ampliado: inventario de DOS bloques acotados
    (táctica clásica 94 claves + «Pizarra y simulador 2D de jugada» 17,
    suelo 70/15) y positivos visibles nuevos en it/fr/de dentro de la
    pestaña simulación en modo edición (herramienta mover/marcaje, fase
    con balón, insignia de pizarra, botón de simular).
  · REPARACIÓN de la deuda i18n real de la feature paralela, medida en
    vivo con tools/_probe-i18n-pizarra.mjs: exactamente 2 claves caían a
    fallback en it/fr/de — los botones de fase «Con balón»/«Sin balón»,
    que el insert paralelo de las 20:43 no cubrió. Insertadas sus filas
    (tools/_insert-i18n-fases.py) reutilizando la forma exacta ya usada
    en las insignias («Con palla»/«Senza palla»…), ancladas junto a la
    fila «Con balón: despliegue y flechas» — comprometida en HEAD y fuera
    del bloque paralelo, para que el commit quirúrgico no arrastre trabajo
    ajeno y el futuro commit del usuario sea exactamente sus +19 líneas.
- VERIFICACIÓN end-to-end, TODO en verde: smoke-tactica.mjs reescrito
  (0 errores/0 fallos a la primera), smoke-i18n-tactica.mjs ampliado
  (inventario 94+17=111 claves resueltas en los 7 idiomas; recorrido
  it/fr/de fallback=0 overflowX=0 en pizarra/tiradores/las seis pestañas,
  con los positivos de pizarra 2D visibles), smoke-i18n-alineacion,
  smoke-retro (0 errores), npm test 18/18, npm run build.
- COMMIT QUIRÚRGICO otra vez (tools/_commiti18n-fases.py, mismo patrón
  hash-object/update-index de noche X): entran solo mis 2 filas de fase;
  las 17 filas del bloque paralelo quedan en el working tree sin commitear.
  Los harnesses reescritos y los scripts de flujo sí entran en el commit.

## ALERTA VIGENTE — la reescritura paralela sigue SIN COMMITEAR (noche XI)

- No ha cambiado de estado: tacsim.js/app.js/styles.css + las 17 filas
  i18n suyas siguen siendo modificaciones del working tree. La sesión
  paralela lleva inactiva desde las 20:48. El usuario NO ha dicho aún qué
  hacer con ella: si la valida, que la commitee (el diff será limpio: solo
  sus ficheros y su bloque i18n); los harnesses YA están adaptados a su
  contrato, así que en cuanto entre en HEAD la verificación queda verde
  sin trabajo adicional. Si la descarta, hay que revertir también mis
  adaptaciones de harness (están en un commit propio, fácil de revertir)
  — aunque la parte de i18n de fases («Con balón»/«Sin balón») es inocua
  en cualquier caso: son claves nuevas que no pisa nadie.
- El backup byte-exacto sigue en %TEMP%/pcf7-wip-backup.
- OJO para futuros harnesses: el vite del usuario es el 5194 (relanzado
  esta sesión); el 5196 de la sesión paralela sigue vivo sirviendo lo
  mismo (mismo directorio).

## Siguiente (orden de candidatos, tras noche XI)

  a) PRIORIDAD ABSOLUTA: cualquier reporte del usuario sobre la pizarra
     nueva/simulador/scouting/potencial. Y sigue pendiente saber qué pasa
     con la reescritura paralela (commitearla o descartarla) — es lo
     primero que hay que preguntar cuando el usuario esté disponible.
  b) EMPLEADOS — OJO: la spec física del juvenil (joyas_fisicas) no está
     «declarada sin efecto» como decía el relevo viejo: fue PODADA
     deliberadamente en F3.5 (comentario en staffdef.js:~165: el potencial
     es UN número por jugador, no hay dimensión física proyectable separada
     y subdividir el mercado añade complejidad sin cambiar decisiones).
     NO implementarla sin que el usuario reabra la decisión — contradice
     una poda documentada.
  c) Mini-lotes i18n de zonas menores: patrón probe honesto en vivo →
     insertador → harness de zona (tools/_dead-i18n.mjs informa). OJO:
     el i18n.js del working tree sigue contaminado con el bloque paralelo;
     cualquier lote nuevo exige el mismo commit quirúrgico (poco coste,
     patrón dominado) o esperar a que el usuario commitee la pizarra.
  d) analista_mercado sigue BLOQUEADO (exige mercado de libres que no
     existe). ENTRE-TEMPORADAS sigue PROHIBIDO (sin respuesta a las 4
     preguntas de docs/ENTRE-TEMPORADAS.md).

## Sesion 2026-12-10 (linea i18n, noche X): mini-lote FORMATION_INFO (zona alineación) CERRADO end-to-end — y ALERTA de reescritura paralela de la pizarra en el working tree

- TANDA: las 12 descripciones de sistemas tácticos de FORMATION_INFO
  (app.js) pasan por t() con la frase española completa como clave y nunca
  tuvieron filas en T. Inventario honesto medido EN VIVO antes de tocar
  nada (tools/_probe-alineacion.mjs, probe de una pasada): la zona
  alineación acumulaba EXACTAMENTE esas 12 claves sin traducción en los 7
  idiomas y ninguna más — el resto de la pantalla (separadores, medias,
  convocatoria) ya venía cubierto de lotes anteriores. Sin homónimos ni
  reutilizos: frases completas únicas. T 1361→1373 (+12 filas, inseridor
  tools/_insert-i18n-alineacion.py).
- OJO ESTRUCTURAL descubierto al verificar: en las rejillas COMPACTAS de
  alineación y controles de táctica las descripciones se PINTAN pero quedan
  display:none por diseño (`.tac__controls .fmini__desc, .ali__systems
  .fmini__desc` en styles.css:1332) — mismo patrón que las .db-band del
  museo: las claves se resuelven al pintar y fallback=0 las cubre, pero el
  positivo visible NO sirve ahí. Su hogar visible es el modal de «Tácticas
  predefinidas» (data-action="tac-presets" desde la pizarra): ahí se ven
  las 12 traducidas. El harness mide las dos cosas en su sitio.
- VERIFICACIÓN end-to-end, TODO en verde: smoke-i18n-alineacion.mjs NUEVO
  (inventario 12/12 resuelto en los 7 idiomas; recorrido it/fr/de con
  fallback=0 y overflowX=0 en alineación, 12 descripciones pintadas en la
  rejilla y ninguna en español, modal de predefinidas con las 12 visibles y
  traducidas + nota + botón) + regresiones: smoke-i18n-tactica,
  smoke-i18n-competiciones, smoke-i18n-museo, smoke-i18n-economia,
  smoke-i18n-staff, smoke-tactica (0 errores/0 fallos), smoke-retro (0
  errores), npm test 18/18, npm run build.
- CÓMO SE VERIFICÓ (protocolo nuevo, importante): la batería NO se corrió
  sobre el working tree tal cual, porque hay una reescritura paralela en
  curso (ver abajo) que contamina smoke-tactica y smoke-i18n-tactica. Se
  hizo con swap reversible aislado: tools/_swap-wip.py store|restore copia
  los 3 ficheros ajenos byte-exacto a %TEMP%/pcf7-wip-backup, deja las
  versiones HEAD, y al restaurar solo pisa si nadie escribió encima
  (verificación SHA256; si el fichero cambió durante la batería lo deja y
  avisa). Restore verificado byte-exacto. Además se dejó un aviso
  WIP-SWAP-EN-CURSO.txt en la raíz durante la ventana (ya retirado) por si
  la sesión paralela leía el árbol. El commit de i18n.js se hizo QUIRÚRGICO
  con git hash-object + update-index (tools/_commiti18n.py): entran solo
  mis 12 filas; las 17 filas i18n del lote paralelo quedan en el working
  tree sin commitear, como corresponde.

## ALERTA — reescritura paralela de la pizarra/simulador EN CURSO en el working tree (NO es de esta sesión, NO está comiteada)

- Durante ESTA sesión (20:23-20:43) aterrizó en el working tree una
  reescritura grande del simulador hecha por otra sesión/proceso del propio
  usuario (writes por tandas automatizadas que siguen las convenciones del
  proyecto, inseridor de i18n incluido):
  · public/js/tacsim.js — REESCRITO entero (796→1173 líneas): campo
    HORIZONTAL como el «Mánager Táctico 98» de Descargas, pizarra
    interactiva con arrastre de chapas por fase (con/sin balón), flechas
    de desmarque/diagonal/repliegue/marcaje tirando desde la chapa, línea
    de presión movible, y lo dibujado SE GUARDA en tactics.advanced
    (runs/marking/positions) — es el mismo dibujo que gobierna el partido.
  · public/js/app.js (+51/-10) — barra de modo sim/pizarra, fases,
    herramientas y acciones tsim-mode/tsim-phase/tsim-tool nuevas.
  · public/css/styles.css (+17).
  · public/js/i18n.js del WORKING TREE lleva además +17 filas suyas
    («Mover», «Desmarque», «LÍNEA DE PRESIÓN», «Pizarra: con balón»…)
    insertadas a las 20:43, DESPUÉS de mi lote — conviven sin pisarse.
- Estado medido en vivo: el código PARSEA y arranca sin pageerrors; la
  feature parece funcional pero SIN commitear. Antes de que insertaran sus
  filas quedaban 15 claves sin traducir en la zona; tras su insert de las
  20:43 la deuda debería estar cubierta (no re-verificado: su feature es
  suya).
- CONSECUENCIA OBLIGADA para la próxima sesión:
  · NO commitear esos ficheros como propios ni incluirlos en tandas ajenas.
  · Si el usuario confirma que la reescritura quedó terminada y comiteada
    (por él o por su sesión), smoke-tactica.mjs verifica el diseño VIEJO
    (vertical, flechas por clic en attack/defense) y HABRÁ QUE REESCRIBIRLO
    para el nuevo contrato (pizarra arrastrable horizontal + simulador).
    smoke-i18n-tactica también necesitará inventario nuevo del bloque de
    pizarra (las claves nuevas no están en la sección acotada del harness).
  · Si el usuario NO sabe nada de esto: avisarle — tiene una reescritura
    funcional sin commitear en el árbol y convendría que la revise/grabe.
- El backup byte-exacto de su trabajo sigue en %TEMP%/pcf7-wip-backup por
  si hiciera falta (no borrar esta nota hasta que esté comiteado).

## Siguiente (orden de candidatos, tras noche X)

  a) PRIORIDAD ABSOLUTA sigue siendo cualquier reporte del usuario sobre
     el simulador/pizarra/scouting/lectura de potencial. Y ahora además:
     saber qué pasa con la reescritura paralela (¿la commitea él? ¿la
     termina su sesión?). Si queda comiteada, toca rehacer smoke-tactica
     y el bloque i18n de pizarra contra el NUEVO contrato (es trabajo de
     adaptación de harnesses, no de feature).
  b) EMPLEADOS — la spec física del juvenil (joyas_fisicas) sigue sin
     efecto: candidata natural a mini-tanda futura (joyas de atletismo en
     cantera/mercado joven). Diseño primero en EMPLEADOS-PLAN.md si se
     retoma.
  c) Mini-lotes i18n que quedan por zonas menores: seguir el patrón de
     probe honesto en vivo → insertador → harness de zona. El detector
     tools/_dead-i18n.mjs da las claves usadas sin fila (ojo: ahora mismo
     las 17 de la pizarra nueva salen como deuda hasta que su lote
     commitee).
  d) analista_mercado sigue BLOQUEADO (exige mercado de libres que no
     existe). ENTRE-TEMPORADAS sigue PROHIBIDO (sin respuesta a las 4
     preguntas de docs/ENTRE-TEMPORADAS.md).
- RUIDO CONOCIDO QUE SIGUE SIN SER TUYO (no incluir en commits):
  tools/db/harvest_shard*.log, harvest_escudos*.log, harvest_final_*.log,
  fasttrack_escudos.py, relaunch_all.bat, tools/_probe-*.mjs/.py,
  tools/vite*.log. Los _patch-*/_insert-*/_commit*/_swap-* de flujo SÍ se
  commitean como documentación.

## Sesion 2026-12-10 (linea empleados, noche IX): EMPLEADOS F3.5 — ojeador juvenil, lectura fina del potencial, CERRADO end-to-end

- TANDA: la última pieza pequeña del dept C. Inventario previo honesto:
  el potencial YA existía en los datos (las perlas del filial lo traen
  oculto y gobierna la media de debut en promote(); los profesionales de
  los packs llevan pcf.potencial_max real — Yeste 20 años pot 80) pero
  packboot NO lo transportaba al mercado y la UI solo mostraba tier
  difuso + estrellas. Diseño documentado ANTES de implementar en
  docs/EMPLEADOS-PLAN.md §F3.5 con su §7 de estado verificado.
- QUÉ SE CONSTRUYÓ:
  · packboot transporta el potencial real a las entradas joven/inferior
    del mercado doméstico (los internacionales NUNCA lo llevan — ni
    dato ni lectura, regla dura verificada).
  · Rol oj_juvenil abierto (dept C, contratable) con TRES especialidades
    de territorio disjunto: precoz (deteccion) revela las especies
    inferior+joven por cuota propia ordenadas por potencial real — el
    crack primero; tecnica (proyeccion) lectura de potencial SOLO en el
    mercado doméstico; potencial (evaluacion_potencial) lectura SOLO en
    el filial. Uno no contamina al otro. La cuarta spec fisica
    (joyas_fisicas, attr habilidades) existe pero sin efecto aún.
  · league.js potReadEntry() — fuente única para UI y harness: lectura
    exacta con fx élite (0.9), difusa ±3 a media fuerza con ruido
    determinista por id y suelo en la media real; sin empleado, ceguera
    total.
  · UI: el mercado muestra la lectura junto a la media SOLO en las
    entradas que la tienen (ni una más), y el filial el número junto a
    las estrellas gratis intactas — el usuario sin especialista ve
    exactamente lo de antes.
- VERIFICACIÓN end-to-end, toda la batería en verde: smoke-staff-f35.mjs
  NUEVO (transporte 3/3 joven + 2/2 inferior, ceguera sin empleado,
  contratación Roberto Alonso, precoz 2/2+3/3 crack primero, mercado
  exacto 87/filial exacto 85/0.5 difuso ±3, determinismo tras recarga,
  internacional ≤21 sin lectura, UI mercado 5 menciones exactas, UI
  filial 5 lecturas, despido devuelve la ceguera, persistencia) +
  regresiones: smoke-staff-f34, smoke-staff-f33, smoke-staff-f3 (cuentas
  F3.5: 18 tarjetas/9 sin crear/27 candidatos/deptC 4/tras despido 6),
  smoke-staff (bolsa 20 intacta), smoke-staff-f3b, smoke-cursos (48/46),
  smoke-filial (ventana sin lectura sin especialista), smoke-i18n-staff
  (lote 251 claves ×7 idiomas, fallback=0 en it/fr/de),
  smoke-i18n-economia, smoke-retro, npm test 18/18, npm run build.
  T 1350→1361 (11 filas; «Detección» y «Evaluación de potencial»
  REUTILIZADAS por misma acepción exacta). Drive-by: avatar del
  oj_internacional a stadium/sweater (caía al fallback de oficina).
- OJO ENTORNO: public/css/styles.css tiene cambios NO COMITEADOS del
  propio usuario (colores th1→th4/tb57→tb16 en la base de datos) — NO
  incluirlos en commits ajenos; si el usuario los valida, que se
  commiteen aparte o se descarten según diga.
- SIGUIENTE (orden de candidatos):
  a) El usuario AÚN NO HA PROBADO ni el simulador 2D, ni el scouting
     nacional/internacional, ni la lectura de potencial de esta noche:
     si reporta problemas visuales o de balance, PRIORIDAD ABSOLUTA
     sobre cualquier pieza nueva.
  b) Mini-lote i18n de FORMATION_INFO (zona alineación) — 12
     descripciones de sistemas sin filas en T; pequeño y cerrado (el
     alias local h() de clasificacion() es el patrón documentado a
     buscar; revisar si alineacion usa t() directo o variables).
  c) EMPLEADOS — la spec física del juvenil (joyas_fisicas) quedó sin
     efecto: candidata natural a mini-tanda futura (joyas de atletismo
     en cantera/mercado joven). Diseño primero si se retoma.
  d) analista_mercado sigue BLOQUEADO: exige mercado de libres que no
     existe. No empezar sin diseño previo.
  e) ENTRE-TEMPORADAS sigue PROHIBIDO: el usuario no ha respondido las
     4 preguntas de docs/ENTRE-TEMPORADAS.md.
- RUIDO CONOCIDO QUE SIGUE SIN SER TUYO (no incluir en commits):
  tools/db/harvest_shard*.log, harvest_escudos*.log, harvest_final_*.log,
  fasttrack_escudos.py, relaunch_all.bat, tools/_probe-*.mjs/.py,
  tools/vite*.log. Los _patch-*/_insert-* de flujo SÍ se commitean.

## Sesion 2026-12-10 (linea empleados, noche VIII): EMPLEADOS F3.4 — mercado extranjero real y ojeador internacional, CERRADO end-to-end

- TANDA: la pieza de más valor jugable del dept C, elegida tras demostrar
  que la excusa original del plan era superable — el registro world.json
  tiene 1.071 ligas en 27 temporadas y CADA temporada arrancable trae
  ligas extranjeras contemporáneas con plantillas y medias REALES
  (2000/01: 12 ligas europeas, Zidane 94 en la Juve; 2024/25: 53 ligas
  de todos los continentes). Diseño documentado ANTES de implementar en
  docs/EMPLEADOS-PLAN.md §F3.4 (commit 488f616).
- QUÉ SE CONSTRUYÓ:
  · Federación honesta offline: tools/db/export_intl_market.py genera los
    27 digests public/data/intl/<temporada>.json (8.550 jugadores reales
    con media ≥66, hasta 8 por liga, topes de posición, dedupe por qid,
    región horneada con la tabla ISO-3 UEFA/CONMEBOL/CAF/resto). Los
    digests están en public/data/ (gitignored como todo lo regenerable).
  · packboot mezcla una tanda internacional de 8 entradas ocultas en la
    bolsa de ojeo con cuotas-garantía europa 4 / sudamérica 2 / africa 1 /
    asia 1 — en 2000/01 las 8 son europa porque no hay otras ligas
    documentadas (relleno por pura media entre regiones presentes). Cada
    entrada lleva scout=intl_<region>, leagueCountry de SU liga, nombre
    propio de liga para la UI y el MISMO precio por media que el mercado
    doméstico (poda consciente: sin coeficiente entre ligas — eso es
    materia del analista_mercado).
  · oj_internacional contratable (dept C): cuatro especialidades
    regionales que revelan su especie por cuota propia y cierran la
    horquilla SOLO en su territorio (europa→conocimiento_int,
    sudamérica→oportunidades, africa→investigacion, asia→evaluacion).
    DECISIÓN DURA: los broad de F1.5 (red_eficiente/hallazgos/jovenes/
    raros) quedan SOLO domésticos — la única ventana al extranjero es el
    especialista. Combinación complementaria intacta.
  · El fichaje internacional entra en PLANTILLA por la vía normal (no es
    juvenil pre-debut) con noticia Bombazo y permanece como activo aunque
    el ojeador se marche. La ficha degrada honestamente (sin bio de base
    de datos — deuda anotada: carga perezosa del pack de su liga).
  · Cursos nuevos scouting_internacional (8 sem/26M) y
    redes_internacionales (4 sem/15M) + hereda evaluacion_futbolistas;
    salario base 34. ATTR_ES suma Conocimiento internacional y
    Oportunidades.
- HONESTIDAD ECONÓMICA verificada en harness: Zidane 94 cuesta 1380M y el
  presupuesto inicial de La Liga 2000/01 (~832M) no llega — sign() lo
  rechaza de verdad (patrón Mendieta). El galáctico exige vender primero.
- VERIFICACIÓN end-to-end, todo en verde: smoke-staff-f34.mjs NUEVO
  (estructura 12+20, cuotas exactas en 2000/01 y 2024/25, broad solo
  doméstico a 0.99 = 12/12 domésticas y 0/8 internacionales, beat europa
  7/8 en su territorio, horquillas complementarias, rechazo por
  presupuesto, fichaje con coste exacto, despido/persistencia, UI con
  liga de procedencia) + regresiones: smoke-staff-f33 (cuentas F3.4:
  bolsa 20, pie 18), smoke-staff-f3 (17 tarjetas/8 sin crear/24
  candidatos/deptC 3), smoke-staff (coberturas broad recalculadas sobre
  la bolsa doméstica: 11 al 90%, 5 al 45%), smoke-staff-f3b, smoke-cursos,
  smoke-i18n-staff (lote 240 claves ×7 idiomas, positivos del
  internacional en it/fr/de), smoke-i18n-economia, smoke-retro,
  npm test 18/18, npm run build. T 1339→1350 (11 filas nuevas; «Europa»
  y «África» REUTILIZADAS por misma acepción geográfica — no duplicar).
- AVISO DE ENTORNO permanente: los digests viven en public/data/intl/ —
  un vite zombi con caché vieja sirve HTML en su ruta (fallback SPA) y el
  mercado internacional desaparece SIN error visible. Síntoma: bolsa de
  20 pero 0 species intl_. Remedio: matar el vite del puerto y relanzar.
- RUIDO CONOCIDO QUE SIGUE SIN SER TUYO (no incluir en commits):
  tools/db/harvest_shard*.log, harvest_escudos*.log, harvest_final_*.log,
  fasttrack_escudos.py, relaunch_all.bat, tools/_probe-reg*.mjs,
  _probe-intl*.mjs, _probe-scrollfluido.mjs, _probe-tsim*.mjs,
  tools/vite*.log.
- SIGUIENTE (orden de candidatos):
  a) EMPLEADOS F3 — oj_juvenil: lectura fina del potencial de perlas del
     filial y de los jóvenes/inferiores del mercado. Es la pieza natural
     siguiente (la única del dept C que no exige mecánica nueva grande —
     el seguimiento temporal de perlas se decide en su tanda, puede
     acotarse a fiabilidad del potencial como se hizo con oj_nacional).
  b) analista_mercado sigue BLOQUEADO: exige mercado de libres y valor
     económico que no existen. No empezar sin diseño previo de libres.
  c) Mini-lote i18n de FORMATION_INFO (zona alineación) — pequeño y
     cerrado, buen relleno si una sesión queda corta.
  d) El usuario AÚN NO HA PROBADO ni el simulador 2D de jugada (tarde VI)
     ni el scouting nacional/internacional: si reporta problemas, esa es
     la prioridad absoluta sobre cualquier pieza nueva.
  e) ENTRE-TEMPORADAS sigue PROHIBIDO: el usuario no ha respondido las 4
     preguntas de docs/ENTRE-TEMPORADAS.md.

## Sesion 2026-12-10 (linea empleados, noche VII): EMPLEADOS F3.3 — scouting nacional (oj_nacional), CERRADO end-to-end

- TANDA: la primera pieza jugable de la gramática de scouting F3 (diseño ya
  documentado en docs/EMPLEADOS-PLAN.md §F3.3 en la sesión anterior, que se
  quedó sin commitear — va en el mismo commit). RESULTADO: el ojeador
  nacional es un puesto contratable real del dept C con efecto medible en
  mercado, fiabilidad y filial. Commit propio.
- QUÉ SE CONSTRUYÓ (una pieza, no cuatro — lo pedía la tanda):
  · La bolsa de ojeo crece de 9 a 12 entradas con CINCO especies honestas
    derivadas del pack: extra 3 / joven 3 / raro 2 / veterano 2 / inferior 2
    (los inferiores son juveniles REALES pre-debut de las canteras ajenas
    que el pack documenta — si un pack no trae cantera, la especie no
    existe; no se inventan futbolistas de Segunda). Cada entrada lleva
    leagueCountry (del registro, NUNCA del pasaporte — los formatos de
    nacionalidad históricos son inconsistentes) y leagueTier.
  · Beats del ojeador nacional: cada especialidad revela SU especie por
    cuota propia (primera→extra, inferiores→inferior, promesas→joven+
    inferior, veteranos→veterano) y cierra la horquilla de fiabilidad SOLO
    en su territorio. Los broad de F1.5 (red_eficiente/jovenes_mercado/
    mercado_raro/hallazgos) intactos: el jefe da anchura, el especialista
    profundidad. Combinación complementaria medida: beat 0.9 solo →
    horquilla 0.4; +secretario analista 0.5 → 0.2 (nunca bajo cero).
  · El juvenil inferior fichado entra en el FILIAL (S.youthPlus), no en el
    once: noticia propia, club de origen visible en la ventana Filial,
    promoción por la vía normal de las perlas (con el bonus del entrenador
    juvenil de F3.1 si existe) y permanece como activo aunque el ojeador
    se marche después.
  · Dos cursos nuevos (scouting_nacional, evaluacion_promesas) + hereda
    deteccion_talento; salario base 30; avatar stadium/sweater.
  · El mercado muestra ahora edad en todas las entradas y etiqueta Cantera
    en los inferiores — la lectura de la bolsa gana contexto real.
- HONESTIDAD DE MIGRACIÓN (documentada en el plan §4): los payloads de
  arranque antiguos no tienen las especies veterano/inferior ni la marca
  geográfica — en partidas ya arrancadas el ojeador sigue mejorando la
  fiabilidad de Primera/promesas/veteranos pero no revela especies que el
  payload nunca trajo. Preparar la liga de nuevo regenera el mercado
  completo. No se migra de mentira.
- VERIFICACIÓN end-to-end, todo en verde: smoke-staff-f33.mjs NUEVO (mercado
  12+12 con cuotas exactas, los 4 beats midiendo revelación y horquilla por
  territorio, complementaria con el broad, UI con edad/Cantera/pie «10 sin
  rastrear», fichaje al filial con coste exacto y noticia propia, despido
  que apaga el fx pero conserva el activo, promoción al primer equipo,
  partido sin roturas, persistencia tras recarga) + regresiones:
  smoke-i18n-staff VERDE (lote 227 claves ×7 idiomas, homónimos
  ::medico y ::scouting verificados sin fusionarse), smoke-i18n-economia,
  smoke-staff, smoke-staff-f3 (cuentas actualizadas: 16 tarjetas / 7 sin
  crear / 21 candidatos / dept scouting con 2 puestos), smoke-staff-f3b,
  smoke-cursos, smoke-retro, npm test 18/18, npm run build. Huérfanas y
  muertas i18n en 0 (T 1324→1339, 15 filas nuevas).
- HOMÓNIMO NUEVO DELIBERADO: «Primera división::scouting» — la fila plana
  «Primera división» es el nombre propio de la liga española (se conserva
  sin traducir en it/fr/de); la acepción del scouting es genérica (la
  primera categoría del país que se juegue) y SÍ flexiona. El harness
  verifica que NO se fusionan. No quitar el sufijo en staffdef.
- i18n nota fina: el literal dinámico del lote no lo ve el extractor
  estático — el inventario manual LOTE de smoke-i18n-staff.mjs es la red
  de seguridad (ya incluye las 15 claves nuevas). Insertador:
  tools/_insert-i18n-staff-scouting.py; parches documentados en
  tools/_patch-scouting-f33-{core,packboot,league}.py y
  tools/_patch-smoke-i18n-staff-f33.py (commiteados como documentación
  del flujo, como siempre).
- RUIDO CONOCIDO QUE SIGUE SIN SER TUYO (no incluir en commits):
  tools/db/harvest_shard*.log, harvest_escudos*.log, harvest_final_*.log,
  fasttrack_escudos.py, relaunch_all.bat, tools/_probe-reg*.mjs,
  _probe-scrollfluido.mjs, _probe-tsim*.mjs, tools/vite*.log.
- SIGUIENTE (orden de candidatos):
  a) EMPLEADOS F3 — siguiente pieza de scouting. OJO: el propio plan dice
     que oj_internacional exige MERCADO EXTRANJERO REAL (no existe — hay
     que diseñar la federación de packs/bolsa internacional primero, es
     diseño grande), oj_juvenil exige decidir el seguimiento temporal de
     perlas, y analista_mercado exige libres/valor económico que no
     existen. La pieza natural puede ser pequeña otra vez: leer §F3.3.5
     del plan antes de elegir. Si sale grande, considerar primero la
     ampliación de la especie inferior con seguimiento/informes (valor
     jugable inmediato sobre lo ya construido).
  b) Mini-lote i18n de FORMATION_INFO (zona alineación) — pequeño y
     cerrado, buen relleno si una sesión queda corta.
  c) El usuario AÚN NO HA PROBADO el simulador 2D de jugada (tarde VI):
     si reporta problemas visuales o de balance, esa es la prioridad
     absoluta sobre cualquier scouting. Ver ideas de pulido en la sesión
     tarde VI (balance 5-1 alegre, etiquetas solapadas, rival espejo
     4-4-2, sonido tras gesto).
  d) ENTRE-TEMPORADAS sigue PROHIBIDO: el usuario no ha respondido las 4
     preguntas de docs/ENTRE-TEMPORADAS.md.

## Sesion 2026-12-10 (linea tactica, tarde VI): PIZARRA 2D DE DESCARGAS INCORPORADA, CERRADO end-to-end

- TANDA: la pedida como primera tarea de la sesión — incorporar el HTML de la pizarra de Descargas a tácticas.
  RESULTADO: la pestaña «Simulación de jugada» ya no es un bucle CSS muerto:
  es un simulador 2D en tiempo real (canvas, RAF) donde TU once real ejecuta
  el dibujo contra tu próximo rival real del calendario. Commit propio.
- CRITERIO DE INTEGRACIÓN (qué se tomó y qué se rechazó del HTML de
  Descargas): se conserva el alma — chapas que interpolan posiciones en
  tiempo real, balón con pases/robos/remates, marcador, registro de sucesos,
  velocidades — y se rehizo todo lo demás: nada de Tailwind ni Google Fonts
  (canvas vanilla + paleta navy/oro del juego), nada de plantillas fijas de
  ejemplo (Cañizares/Figo inventados por aquella demo) — el once es el del
  míster con su kit real y el rival es el próximo del calendario con la
  plantilla que el pack conoce; nada de roles (el juego no los tiene) ni de
  planes A/B/C (el juego tiene UNA táctica viva). El HTML original sigue en
  Descargas como referencia; no se copió código literal, se reescribió al
  modelo del juego.
- FIDELIDAD DEL DIBUJO (lo importante): lo que se ve es lo que dibujaste.
  Las flechas de ataque oscilan con wave sinusoidal cuando atacas; las de
  defensa son posiciones de repliegue estáticas; amplitud/línea/compacidad
  deforman el bloque con la misma fórmula que la silueta de la pestaña
  General; el seguimiento del balón gobierna cuánto sale cada línea a
  presionar; el marcaje individual sombrea al rival en zona; el foco (por
  dentro/bandas) sesga el pase. Retocar una flecha en otra pestaña se ve al
  instante sin reiniciar (se lee L.advanced() en vivo cada frame; la firma
  formación+once+rival decide si hay reset).
- HONESTIDAD: el panel dice explícitamente que no es una predicción del
  partido («Laboratorio de pizarra… es tu táctica en movimiento»). Rival
  sin plantilla en el pack (copas europeas): chapas numeradas con la fuerza
  del equipo, NUNCA nombres inventados; el registro usa el nombre del club.
- CICLO DE VIDA: un único RAF que se recuelga solo tras los refrescos de
  innerHTML (el juego rehace el DOM en cada acción) y muere a los 2.5 s de
  no encontrar canvas (salir de tácticas). Los controles (pausa/velocidad/
  reinicio) NO refrescan la pantalla: actúan directo sobre el motor.
  mountTacSim() se invoca al final de refresh() y showScreen() en app.js.
- Rival: fixtureAt(s.ev) — el próximo partido real (liga o copa); si el
  calendario se acabó, sparring con el mejor rival de la liga. Kits con la
  misma tinta por luminancia que las chapas DOM (Madrid blanco → número
  oscuro). Goleada de evidencia en el probe: RMC 5-1 REA a los 90' con
  descanso, 27 entradas de registro con nombres reales («Paradón de Esteban
  al remate de Raúl»).
- VERIFICACIÓN end-to-end, todo en verde: smoke-tactica VERDE (canvas,
  rival correcto del calendario, reloj vivo, movimiento, pausa que congela,
  ×4 que acelera, reinicio a cero exacto, desviación de la chapa con
  desmarque >20 unidades ejecutando su flecha), smoke-i18n-tactica VERDE
  (fallback=0 y overflowX=0 en it/fr/de recorriendo las 6 pestañas;
  inventario 92 claves × 7 idiomas), smoke-retro VERDE, npm test 18/18,
  npm run build ok, probe de partido completo hasta el 90' sin errores JS.
- i18n: 21 filas nuevas (insertador tools/_insert-i18n-tacsim.py) y poda de
  las 3 filas muertas de la simulación CSS (dead-i18n=0). T pasa a 1324.
- Poda de código muerto: advSimulationKeyframes, la rama sim de advArrowSvg/
  advSlotsHtml, advFallbackRun y la acción adv-restart.
- PROBES nuevos (borrables cuando alguien limpie): tools/_probe-tsim.mjs
  (kits/firma en vivo) y tools/_probe-tsim90.mjs (partido completo a ×4
  verificando finished/descanso/final).
- IDEAS DE PULIDO FUTURO si al usuario le chirria al probarlo: balance de
  goles (5-1 es alegre para un laboratorio), el portero rival podría sacar
  con más criterio, etiquetas de chapas solapadas cuando se juntan mucho,
  sonido de gol solo tras gesto del usuario (limitación del AudioContext,
  no es bug), variedad táctica del rival (hoy siempre espejo 4-4-2), y el
  botón Reanudar queda deshabilitado al terminar (reiniciar es la vía).
- SIGUIENTE (orden de candidatos, igual que antes salvo que la pizarra ya
  está cerrada):
  a) EMPLEADOS F3 — scouting completo (oj_nacional/oj_internacional/
     oj_juvenil/analista_mercado, dept C): cobertura por regiones y
     especies de la bolsa de ojeo de F1.5 — es la siguiente pieza por
     orden del plan. Diseño primero en docs/EMPLEADOS-PLAN.md: hay que
     decidir la gramática de cobertura regional ANTES de implementar.
  b) Mini-lote i18n de FORMATION_INFO (zona alineación) — pequeño y
     cerrado, buen relleno si una sesión queda corta.
  c) ENTRE-TEMPORADAS sigue PROHIBIDO: el usuario no ha respondido las 4
     preguntas de docs/ENTRE-TEMPORADAS.md.
  d) El resto de candidatos del relevo anterior sigue igual.

## Sesion 2026-12-10 (linea empleados, noche V): EMPLEADOS F3.2 — cuerpo médico completo, CERRADO end-to-end

## Sesion 2026-12-10 (linea empleados, noche V): EMPLEADOS F3.2 — cuerpo médico completo, CERRADO end-to-end

- CONTEXTO DE APERTURA: F3.1 estaba en el working tree SIN commitear — la
  sesión anterior se cerró sin el commit. Se verificó en verde (smoke-
  staff-f3, npm test, orphan/dead=0) y se commiteó primero por separado
  antes de construir encima. Commits locales SIN PUSH al cerrar esta
  sesión: c23c266 (F2) + el de F3.1 + el de esta sesión — la rama queda
  ahead 3 de origin/main; el usuario no ha pedido push.
- TANDA: la pedida — segunda hornada de EMPLEADOS F3 empezando por el
  cuerpo médico completo (fisioterapeuta y rehabilitador, dept E).
  RESULTADO: ambos roles contratables con efecto medible real, combinación
  con el médico documentada y acotada, i18n completo, harness propio en
  verde. Diseño y resultado completos en docs/EMPLEADOS-PLAN.md apartado
  «F3.2 — cuerpo médico completo» — leerlo antes de tocar esta línea.
- GRAMÁTICA DE LA MECÁNICA (documentada ANTES de implementar): aceleración
  de recuperación por FAMILIA de lesión, aditiva acotada con el médico.
  Cada rol acorta su familia según especie × attr: musculares (sobrecarga/
  fibrilar), articulares (esguince) o graves (menisco/ligamentos). La
  especie «rapida» del fisio cubre todas con coeficiente reducido (0.20 vs
  0.40). En injuriesWeek la probabilidad de semana extra de recuperación
  suma médico (hasta 0.30 por preventiva) + cuerpo médico (hasta 0.40 por
  familia) con TOPE COMBINADO 0.5 — ni multiplicación ni pisado: una
  lesión grave sigue siendo un contratiempo serio siempre.
- COLISIÓN CON EL MÉDICO RESUELTA: el médico NO se toca — sigue su
  gramática exacta (preventiva baja riesgo en partido, musculares_cortas
  acorta hasta 0.30). El cuerpo médico suma en el mismo dado con el tope;
  no hay reemplazo ni doble contabilidad. Verificado en ciclo real: azar
  0.3 con aceleración 0.5 cura 2 semanas/jornada; azar 0.6 no cura extra
  (sin el tope sería 0.76 y sí curaría — el control lo distingue).
- PODA DOCUMENTADA: la especie «sin recaídas» del rehabilitador salió del
  catálogo — no existe mecánica de recaídas en el juego y registrarla sería
  decoración (principio 3). Cerrarla exige CREAR la recaída como evento
  negativo nuevo: decisión de diseño propia, anotada en la deuda del plan.
- HOMÓNIMO: el rehabilitador usa «Seguimiento::medico» — acepción clínica
  correcta, sin contexto nuevo. Reutilizadas las filas ya existentes de
  «Recuperación», «Prevención» y «Seguimiento::medico» al ser cadenas
  idénticas.
- CURSOS: 2 nuevos en la gramática de tiers (tecnicas_rehabilitacion
  avanzado 8sem 26M — rehabilitacion+seguimiento; readaptacion_deportiva
  élite 12sem 40M — readaptacion+recuperacion). El fisio hereda el curso
  de medicina deportiva si lo tenía; catálogo total 43 cursos (smoke-
  cursos los cuenta dinámicos: 46 compatibilidades rol-curso).
- i18n: 20 claves nuevas en los 7 idiomas (insertador
  tools/_insert-i18n-staff-f3b.py — OJO: el heredoc de git-bash corrompe
  los escapes \s de python en el heredoc; el insertador usa json.dumps
  para las cadenas JS). T pasa de 1286 a 1306. orphan=0, dead=0.
- UI: la enfermería muestra tarjetas del cuerpo médico (.les__medic) bajo
  la del médico — rol, cara, especie y efecto legible de la familia — y
  una nota nueva que explica la gramática por familias, la suma con el
  médico y el tope. ATTR_ES incorpora los 4 attrs nuevos.
- VERIFICACIÓN end-to-end, todo en verde:
  · smoke-staff-f3b.mjs (NUEVO): matemática exacta de scopedRecovery
    (0.38 muscular, 0.20 rapida, 0.38 graves, tope 0.5 en solapes);
    medición en el CICLO REAL playNext con azar clavado y médico aislado
    — control/experimento fibrilar vs esguince; prueba del tope en ciclo;
    contratación con coste exacto, despido apaga solo al fisio,
    persistencia tras save+recarga.
  · smoke-i18n-staff.mjs extendido: lote 212 claves en los 7 idiomas y
    recorrido it/fr/de con el fisio contratado — fallback=0 en empleados,
    enfermería, vacante, noticias y modal; overflowX=0.
  · Regresión completa: smoke-staff VERDE, smoke-cursos VERDE,
    smoke-staff-f3 VERDE (actualizado a la bolsa de 6 puestos: 15
    tarjetas, 6 sin crear, dept E con 3 — la mecánica F3.1 intacta),
    smoke-retro VERDE, npm test 18/18, npm run build ok.
- DEUDA DESCUBIERTA (NO de esta hornada, zona alineación): las 12
  descripciones de FORMATION_INFO («Mediocentro en rombo…» etc.) NUNCA
  tuvieron fila en T — pasan por variable a t() y son invisibles al
  extractor estático. Salieron al medir fallback en la familia de
  pantallas. La medición de la enfermería se aísla por pestañas
  (entrenamiento → clear → lesionados) documentadamente. Merece mini-lote
  i18n propio en la zona alineación.
- SIGUIENTE (orden de candidatos):
  a) EMPLEADOS F3 — scouting completo (oj_nacional/oj_internacional/
     oj_juvenil/analista_mercado, dept C): cobertura por regiones y
     especies de la bolsa de ojeo de F1.5 — es la siguiente pieza por
     orden del plan y merece tanda propia por tamaño. Diseño primero en
     el plan: hay que decidir la gramática de cobertura regional antes de
     implementar.
  b) Mini-lote i18n de FORMATION_INFO (zona alineación) — pequeño y
     cerrado, buen relleno si una sesión queda corta.
  c) ENTRE-TEMPORADAS sigue PROHIBIDO: el usuario no ha respondido las 4
     preguntas de docs/ENTRE-TEMPORADAS.md. La deuda del disparador de
     staffSeasonEnd depende de ella — no cerrarla de mentira.
  d) El resto de candidatos del relevo anterior sigue igual.

## Sesion 2026-12-10 (linea empleados, noche IV): EMPLEADOS F3 — primera hornada de profesiones nuevas, CERRADA end-to-end

- TANDA: la pedida por el usuario — primera hornada de EMPLEADOS F3
  (cantera y cuerpo técnico según el orden de impacto del plan). No
  depende de ENTRE-TEMPORADAS, que sigue prohibido. RESULTADO: cuatro
  profesiones nuevas contratables con efecto medible real, bolsa de empleo
  por departamento, i18n completo y harness propio en verde. Commit propio.
  Diseño completo en docs/EMPLEADOS-PLAN.md apartado «F3 — primera
  hornada» — leerlo antes de tocar esta línea.
- DECISIÓN DE DISEÑO (documentada en el plan ANTES de implementar): bolsa
  de empleo por departamento. Los puestos nuevos aparecen como «puesto sin
  crear» en su departamento con mercado de 3 candidatos (joven/hecho/élite,
  genMarket ya valía para cualquier rol). Crear = fichar: coste de firma
  (salario×0.5) + nómina perpetua; SIN topes artificiales de plantel — la
  economía es el limitante honesto. Nadie arranca con ellos cubiertos.
- ROLES INCORPORADOS (los 4 marcados open en staffdef) y su efecto medible:
  · porteros (dept B): los porteros entrenan más rápido — multiplicador
    (1+0.35×fx) en trainWeek, verificado ratio ×1.333 exacto con azar
    clavado y control de campo ×1.000;
  · coord_inferiores (dept D): los menores de 21 entrenan más rápido —
    término aditivo (+0.25×fx) junto al filial_evolucion del director de
    cantera, verificado ratio ×1.240 exacto;
  · entrenador_juvenil (dept D): las perlas debutan más formadas — la
    merma de promote se reduce hasta +3 de media con él élite, verificado
    exacto (54→57, determinista por id);
  · analista (dept B): la valoración del rival en «Ver rival» es ahora una
    ESTIMACIÓN con niebla determinista por equipo (±4 máx) que cierran
    debilidades_rival (analista) e info_rival (segundo analista táctico —
    su spec cobra efecto real por primera vez) en combinación
    complementaria. Tabla y resultados siguen exactos (son hechos).
- COLISIONES RESUELTAS: dir_cantera retirado del catálogo F3 (duplicaba al
  rol activo cantera); specs del analista podadas a «rivales» — las otras
  dos no tenían mecánica honesta cableable y quedan documentadas para la
  siguiente hornada; attr seguimiento del coordinador renombrado a
  seguimiento_juvenil por la colisión de homónimo con «Seguimiento::medico»
  (en alemán leía «Nachsorge» — clínico).
- CURSOS: 3 nuevos siguiendo la gramática de tiers (escuela_porteros,
  analisis_video, formacion_base — avanzados 8sem 26M); entrenador juvenil
  hereda direccion_grupos; coordinador se queda con solo la élite esta
  hornada (documentado, curso candidato para la siguiente).
- i18n: 37 claves nuevas en los 7 idiomas (insertador
  tools/_insert-i18n-staff-f3.py). «Analista táctico» reutiliza la fila de
  la especialidad del segundo. T pasa de 1249 a 1286. orphan=0, dead=0.
- VERIFICACIÓN end-to-end, todo en verde:
  · smoke-staff-f3.mjs (NUEVO): bolsa completa, coste exacto, los cuatro
    efectos medidos con/sin, niebla del rival en DOM («≈n» vs exacto),
    despido apaga, persistencia tras save+recarga.
  · smoke-i18n-staff.mjs extendido: lote 192 claves en 7 idiomas y
    recorrido it/fr/de con el porteros contratado — fallback=0 overflowX=0.
  · Regresión: smoke-staff VERDE (OJO: hubo que acotar los conteos del
    mercado por rol — la bolsa infla los globales), smoke-cursos VERDE,
    smoke-retro VERDE, npm test 18/18, npm run build ok.
- DEUDA CONOCIDA de la hornada (anotada en el plan): la tira del
  escritorio sigue mostrando los 9 clásicos (decisión consciente);
  coordinador sin curso propio; las hornadas que quedan, en orden:
  médico completo, scouting completo (tanda propia), analista propio/
  estratégico, entrenador (decisión de ficción), economía/comunicación/
  operaciones/dirección.
- SIGUIENTE (orden de candidatos):
  a) EMPLEADOS F3 — segunda hornada: cuerpo médico completo
     (fisioterapeuta/rehabilitador — lesiones por tipo ya existen, es lo
     más cableable) y/o scouting según apetito; el plan §F3 tiene el
     detalle de lo que queda y por qué.
  b) ENTRE-TEMPORADAS sigue PROHIBIDO: el usuario no ha respondido las 4
     preguntas de docs/ENTRE-TEMPORADAS.md. La deuda del disparador de
     staffSeasonEnd depende de ella — no cerrarla de mentira.
  c) El resto de candidatos del relevo anterior sigue igual.

## Sesion 2026-12-10 (linea empleados, noche III): EMPLEADOS F2 — cursos de formación, CERRADO end-to-end

- TANDA: candidato a) del relevo anterior, tal cual (EMPLEADOS F2). No se
  enmarañó: la spec era implementable completa y quedó cerrada en una
  sesión. RESULTADO: los 38 cursos del catálogo son reales, inscribibles y
  verificados end-to-end. Commit propio al final de la sesión. Detalle de
  diseño completo en docs/EMPLEADOS-PLAN.md, apartado «F2 — cursos de
  formación» — leerlo antes de tocar nada de esta línea.
- QUÉ SE IMPLEMENTÓ (resumen):
  · CATÁLOGO — staffdef.js: los 7 cursos existentes + 31 nuevos que los
    roles referenciaban sin existir (38 total). Gramática: básica 1 attr
    2-3sem 5-10M, especializada 1-2 attrs 4-6sem 12-20M, avanzada 2 attrs
    8-12sem 25-35M, élite TODAS las attrs 24sem 75M minLevel 7 abierta a
    todos los roles. El boost de aprendizaje es dato externo
    (COURSE_TIERS ×1.8/2.2/2.6/3) — el motor lo consulta.
  · MECÁNICA — el curso GUÍA el crecimiento: multiplica el dv natural de
    las attrs del temario en trainWeek (nunca inyección plana); el techo
    sigue siendo el potencial individual; el aprovechamiento depende de
    ease/edad del individuo. Verificado: ratio ~1.8× vs control gemelo.
  · ECONOMÍA — coste = base × coeficiente económico del club
    (D.startMoney/1500, clamp 0.75-1.5): el grande paga más y le pesa
    igual. Cobro por adelantado con asiento ledger + noticia; sin
    reembolso: despedir en curso pierde lo pagado (principio 4).
  · ANTI-EXPLOITS — un curso por empleado; los completados NO se repiten
    (insignia con check en la ficha); élite bloqueada bajo nivel 7; el
    potencial capa todo (sin mejoras infinitas por construcción).
  · CICLO — semanas del trainWeek (una por jornada de liga, como el
    entrenamiento de jugadores). Al completarse: noticia en el diario.
  · UI — sección «Formación» en cada ficha: curso en curso con barra y
    semanas restantes, insignias de completados, filas inscribibles con
    duración/temario/coste, bloqueos visibles.
- i18n: 45 claves nuevas en los 7 idiomas (bloque «Empleados F2»,
  insertador tools/_insert-i18n-cursos.py). OJO: «Medicina deportiva» NO
  se insertó — reutiliza la fila de la especialidad del médico (misma
  cadena). T pasa de 1204 a 1249. _orphan-i18n=0, _dead-i18n=0.
- VERIFICACIÓN end-to-end, todo en verde:
  · smoke-cursos.mjs (nuevo): cobro exacto escalado, uno a la vez,
    aceleración real, techo firme, élite con requisito, ciclo de 2 jornadas
    reales con noticia interpolada, chip de completado, no-repetición,
    despido sin reembolso, persistencia tras recargar. OJO APRENDIDO: el
    juego NO tiene autosave — grabar es manual («Grabar liga»); los
    harness de persistencia deben llamar PCF.league.save() antes de
    recargar (smoke-filial ya lo hacía; smoke-staff pasaba de chiripa
    porque staff2 se regenera en migrateOrInit).
  · smoke-i18n-staff.mjs extendido: lote 155 claves en 7 idiomas y
    recorrido it/fr/de con curso en curso real — fallback=0, overflowX=0.
  · Regresión: smoke-staff VERDE, smoke-retro VERDE, npm test 18/18,
    npm run build ok.
- SIGUIENTE (orden de candidatos):
  a) EMPLEADOS F3 — las 23 profesiones que faltan del catálogo (plan §F3):
     ya están DEFINIDAS en staffdef en tuplas compactas (fase:3) pero no
     son contratables — el juego solo usa los 9 roles GAME_ROLES. Orden de
     impacto sugerido por el plan: cantera (conecta con el filial
     existente), scouting completo, analista táctico y entrenador de
     porteros, cuerpo médico completo, economía, comunicación/marketing,
     operaciones, dirección. Es mecánica + UI de contratación por vacante
     nueva (hoy no hay vacantes nuevas: habría que decidir cómo se
     incorporan — candidatos en una bolsa de empleo nueva pantalla, o
     ampliación de plantel). OJO: los roles F3 no tienen cursos en su
     lista (courses: [] — decidir si se les asignan del catálogo o se
     crean nuevos). Tampoco tienen i18n de nombres/attrs/specs (113
     especialidades — lote grande de claves).
  b) ENTRE-TEMPORADAS sigue sin respuesta del usuario a las 4 preguntas de
     docs/ENTRE-TEMPORADAS.md — no implementar transición salvo confirmación
     o decisión explícita. La deuda 4 de empleados (disparador de
     staffSeasonEnd) depende de ella;
  c) EMPLEADOS F4/F5 (sinergias, eventos, mercado laboral vivo) — después
     de F3 según plan;
  d) medios: NADA pendiente salvo recosecha futura si entran jugadores
     nuevos en los packs. NO relanzar cosechas ni vigilantes.

## Sesion 2026-12-10 (linea empleados, noche II): EMPLEADOS F1.5 — ojeo del mercado, deuda 3 CERRADA end-to-end

- TANDA: candidato a) del relevo anterior, tal cual (EMPLEADOS F1.5). No
  hizo falta el plan B (F2): la spec base del plan SÍ era implementable
  completa y no se enmarañó. RESULTADO: los ocho fx del par
  ojeador/secretario tienen mecánica real employee-driven; la deuda 3 de
  docs/EMPLEADOS-PLAN.md queda cerrada SIN matizar ninguna descripción
  (la vía mecánica cubrió todo). Commit propio al final de la sesión.
- QUÉ SE IMPLEMENTÓ (detalle completo y decisión de diseño documentada en
  docs/EMPLEADOS-PLAN.md, apartado «F1.5 — ojeo del mercado»):
  · BOLSA DE OJEO — packboot genera tras la agenda base de 12 hasta 9
    entradas `scout` por especie con cuota 3/3/3 (joven ≤21 / raro med
    58-67 / extra desborde med ≥68; la cuota evita que en ligas grandes el
    desborde ahogue a las especies que rastrean las especialidades).
    visibleTransfers() en league.js revela round(bolsa × fuerza) por fx de
    cobertura vivo con ORDEN distinto por especialidad (red_eficiente por
    media, jovenes_mercado promesas primero, mercado_raro/hallazgos raros
    primero). Vacante = 0: muere al despedir, vuelve al fichar. Saves con
    payload viejo: sin bolsa, agenda como antes (migración gratis).
  · PRECISIÓN DE MEDIAS — la media del mercado es estimación con ruido
    determinista por jugador (hash del id, ±4 máx, simétrico); la cierran
    medias_precisas (ojeador analista) e informes_precisos (secretario
    analista) en combinación complementaria; informes_rapidos la afina con
    las semanas (1/(1+0.35·fx·sem)). Con horquilla sale «Media ≈n», con
    élite exacta. El sign usa la media REAL (fichajes a ciegas con
    sorpresa en ambos sentidos — esa es la gracia).
  · Colateral deliberado: el precio de Fichar y la disponibilidad del
    botón usan transferPrice() — el descuento negociador (que ya se
    cobraba en sign desde F1) ahora se VE en la interfaz.
- UI: insignia «informe de ojeadores» en las entradas de la bolsa (borde
  discontinuo), aviso «{n} jugadores sin rastrear — un mejor ojeador
  ampliaría la agenda.» al pie cuando quedan ocultos, globo del
  secretario con la cuenta de la agenda visible. OJO FINO: el tilde «~»
  en la fuente técnica parece un signo menos («Media -88» se leía como
  media NEGATIVA) — la estimación usa «≈». Evidencia:
  artifacts/visual/staff-ojeo-mercado.png.
- data.js: la liga inventada tiene 5 entradas scout propias (Xavi/Joaquín
  jóvenes, Tiko/Idiakez raros, Javi González extra) — el fallback sin pack
  también enseña la feature.
- i18n: 7 claves nuevas en los 7 idiomas (insertador
  tools/_insert-i18n-ojeo.py): insignia, aviso y las 5 notas de la bolsa
  inventada. T pasa de 1197 a 1204. _orphan-i18n=0, _dead-i18n=0.
- VERIFICACIÓN end-to-end, todo en verde:
  · smoke-staff.mjs extendido (paso 6b + persistencia de bolsa tras
    recarga): neutro 12 items = base; coordinador 90 → 20, 45 → 16
    (escala); despedido → 12 (muere); recontratado → 20 (vuelve);
    analista 95 cierra la horquilla (0 tildes ≈); informes_rapidos afina
    con las semanas; hallazgos revela raros primero aunque sean los
    peores; bolsa=9 persiste tras recarga. OJO APRENDIDO y registrado en
    AGENTS.md: el modal de fichar intercepta las filas del menú — patrón
    Escape + clic para re-renderizar tras pinchar estado.
  · smoke-i18n-economia.mjs extendido: lote de 14 claves, recorrido
    it/fr/de con ojeador coordinador determinista pinchado, insignia y
    aviso comparados exactos interpolados contra el estado vivo — VERDE.
  · smoke-i18n-staff VERDE, smoke-retro VERDE (regresión del arranque:
    packboot es el corazón del boot de todas las ligas), npm test 18/18,
    npm run build ok.
- SIGUIENTE (orden de candidatos):
  a) EMPLEADOS F2 — cursos de formación (plan §F2): catálogo por profesión
     en staffdef (los 8 roles activos ya traen lista courses y COURSES
     tiene 7 definidos con semanas/coste/tier), duración en semanas del
     ciclo trainWeek, mejora dependiente de talento/aprendizaje con techo
     en el potencial, cursos de élite con requisito de nivel, economía
     escalable por categoría del club. NO depende de ENTRE-TEMPORADAS
     (progresa por semanas). Es mecánica + UI: exige harness e2e, npm
     test/build y su i18n. Leer la spec del mega-prompt referenciada en
     docs/EMPLEADOS-PLAN.md antes de diseñar — y las reglas duras: el
     dinero no compra experiencia (el curso guía el crecimiento, no
     inyecta puntos planos), sin mejoras infinitas, sin acumulación de
     cursos explotada;
  b) ENTRE-TEMPORADAS sigue sin respuesta del usuario a las 4 preguntas de
     docs/ENTRE-TEMPORADAS.md — no implementar transición salvo confirmación
     o decisión explícita. La deuda 4 de empleados (disparador de
     staffSeasonEnd) depende de ella;
  c) medios: NADA pendiente salvo recosecha futura si entran jugadores
     nuevos en los packs. NO relanzar cosechas ni vigilantes.

## Sesion 2026-12-10 (linea documental, noche): LIMPIEZA DE LA PANORÁMICA FLUIDA — excepción obsoleta retirada, harness borrado, CERRADO

- TANDA: candidato a) del relevo anterior, tal cual. RESULTADO: limpieza
  completa y verificada; no creció ni se enmarañó (no hizo falta el plan B
  de EMPLEADOS F1.5). Commit propio al final de la sesión.
- PIEZA 1 — AGENTS.md, sección «Marco del escenario»: retirada entera la
  «EXCEPCIÓN sancionada por el usuario» del launcher panorámico fluido
  (quedó escrita cuando la prueba de concepto 8c632ea estaba pendiente de
  validación; el usuario la rechazó —«estirado, no respeta los anchos»— y
  se revirtió en d774885, pero la excepción nunca se retiró). Las reglas
  vivas vecinas intactas y reforzadas con la realidad verificada: el
  launcher comparte el marco fijo 1440×900, la composición de ancho
  variable queda descartada por el usuario DOS veces (manager 2026-12-06
  y launcher 2026-12-09) y la prohibición de re-ensanchar cubre manager
  y launcher. «En fluido las plumas se desactivan» SE QUEDA: es el modo
  fluido móvil (media query max-width:760px / 3:4 de styles.css, vivo en
  fitStage), no la panorámica.
- PIEZA 2 — borrado tools/visual/smoke-panoramica.mjs (verificaba la
  feature revertida; estaba trackeado desde el propio commit 8c632ea).
  No tenía entrada propia en la lista de harnesses de AGENTS.md: solo la
  mencionaba la excepción retirada. Sin referencias en package.json ni en
  ningún harness del árbol.
- RECORRIDO de restos (verificado con grep en todo el repo):
  · Código vivo LIMPIO desde d774885: no queda --lp-w ni clamp fluido en
    app.js/styles.css (.lp__main fijo 1160px) y la cabecera de app.js ya
    documentaba la reversa correctamente. Nada que tocar en JS/CSS.
  · «panorámico/a» en app.js:752 y styles.css:3437 es el modal--comp de
    CLASIFICACIÓN (variante ancha del modal, feature viva del mockup
    PCF2000) — NO es la composición panorámica revertida. Se queda.
  · stadium_geo.py usa «panorama/panoramic» como vocabulario de nombres
    de foto de estadio en Commons — sin relación. Se queda.
  · responsive-shots.mjs nombra un viewport «panoramico-bajo-1024x481» —
    etiqueta genérica de responsive, viva. Se queda.
  · tools/visual/smoke-panoramic.mjs (SIN tilde, otro harness distinto):
    probe manual de la primera época panorámica (2026-12-06) que hoy mide
    geometría del marco y registra temporadas con Brasil — no verifica la
    feature revertida (se adaptó en 8788261), no aserta nada y NO lo
    referencia ningún documento. Se QUEDA por no ser de esta tanda; si
    alguien lo toca, candidato a borrado por probe huérfano.
  · Las menciones en las entradas de sesiones cerradas de este documento
    (líneas del RESUELTO, relevos de mañana II, etc.) son testimonio
    histórico: NO se reescriben, por regla.
- VERIFICACIÓN de la tanda: grep sin restos vivos (solo el testimonio
  histórico y la regla viva reforzada), harness borrado sin referencias en
  el árbol, git status selectivo. No se tocó JS de juego: sin npm
  test/build, como estaba previsto.
- SIGUIENTE (orden de candidatos):
  a) EMPLEADOS F1.5 — mecánica real de ojeador/secretario (deuda 3 de
     docs/EMPLEADOS-PLAN.md): efecto del ojeador en la calidad del
     mercado/informes y del secretario más allá del descuento negociador.
     Leer docs/EMPLEADOS-PLAN.md entero antes de diseñar; la spec de
     informes/análisis está descrita en el mega-prompt original referenciado
     allí. Es mecánica: exige harness e2e nuevo o extendido, npm test y
     npm run build. Alternativa si F1.5 se enmaraña: F2 (cursos de
     formación) como tanda propia acotada;
  b) ENTRE-TEMPORADAS sigue sin respuesta del usuario a las 4 preguntas de
     docs/ENTRE-TEMPORADAS.md — no implementar transición salvo confirmación
     o decisión explícita de asumir las respuestas recomendadas;
  c) medios: NADA pendiente salvo recosecha futura si entran jugadores
     nuevos en los packs. NO relanzar cosechas ni vigilantes.

## Sesion 2026-12-10 (linea pantallas, tarde): EMPLEADOS POST-COMMIT — deuda conocida de F1 CERRADA end-to-end

- TANDA: candidato a) del relevo anterior, tal cual. Commits propios al final
  de la sesion. RESULTADO: las deudas 1/2/5/6 de docs/EMPLEADOS-PLAN.md
  cerradas y verificadas; quedan abiertas solo la 3 (mecanica de
  ojeador/secretario, es F1.5) y la 4 (disparador de staffSeasonEnd, es
  ENTRE-TEMPORADAS — sigue prohibida).
- i18n (la deuda principal): 110 claves registradas en los 7 idiomas en el
  bloque «Empleados F1» de i18n.js — roles staffdef que viajan como '@' en
  noticias/ledger (Jefe de ojeadores, Director de cantera, Responsable de
  instalaciones), 6 departamentos, 24 caracteristicas, 22 especialidades +
  35 descripciones de efecto medible, 12 literales de pantalla y 8 plantillas
  de noticias/ledger. El detector _orphan-i18n queda en 0 (eran 20; el resto
  eran cegueras por variable que el extractor no ve). Poda fina: las 3 filas
  muertas del sistema legacy de mejora («Nivel maximo», «Mejora: {role}»,
  «Mejorar») retiradas con el procedimiento de la casa — _dead-i18n queda
  en 0. T pasa de 1090 a 1197 claves.
- HOMONIMO con contexto invisible: «seguimiento» del medico es seguimiento
  CLINICO, no el «Seguimiento» de temporada (Andamento/Suivi/Verlauf…):
  ATTR_ES mapea ahora a «Seguimiento::medico» con su propia fila. En espanol
  se lee «Seguimiento» en ambos sitios; el harness verifica que no se fusionan.
- DEUDA 1 cerrada: las tarjetas de preparador/medico de entrenamiento y
  enfermeria muestran a la PERSONA REAL (staffPerson — antes salian Carlos
  Menendez y Dr. Villalon de ficcion) y el nivel employee-driven. El modal
  de empleado de la tira (misma clase de bug, mismo arreglo pequeno) usa
  nombre/retrato/nivel/salario reales — el retrato pasa de foto unsplash de
  ficcion al procedural de la persona, coherente con el resto. OJO fino:
  lvl5() es CONTINUO (level/2) para la mecanica, pero las barras x/5 y el
  texto «Nivel n/5» se redondean con Math.round como ya hacia la tira — un
  «2.5/5» delatado por el harness de opciones en la primera pasada.
- DEUDA 2 (retireundefined) resuelta SIN DEFECTO en el codigo enviado: el
  flujo staff.js ageSeason + league.js staffSeasonEnd usa plantillas fijas
  sin concatenacion; la cadena fue artefacto de la verificacion standalone
  de la cimentacion, nunca una clave del juego. Verificado en vivo y blindado
  en smoke-staff.mjs paso 8 (retirada real + aviso a 1 ano, sin undefined
  ni huecos, el retirado desaparece).
- DEUDA 5 cerrada: accion «upgrade-staff» retirada con toda su cadena — las
  lecturas muertas de staffUpgradeCost en las tarjetas y las funciones
  upgradeStaff/staffUpgradeCost de league.js (grep en todo el repo: sin
  llamadores). Vestigio documentado: staffLevels solo se inicializa y sirve
  de fallback a level() sin staff2.
- HARNESSES: tools/visual/smoke-i18n-staff.mjs NUEVO (inventario de 110 en
  7 idiomas con plantillas interpoladas de verdad + recorrido it/fr/de por
  empleados/vacante/noticias/modal con fallback=0 y overflowX=0; los
  positivos van insensibles a caso porque las etiquetas llevan
  text-transform:uppercase). smoke-staff.mjs extendido (pasos 6 y 8 + cierre
  del modal antes de navegar + puerto por defecto 5194). smoke-i18n-opciones
  recalibrado: el pie del modal lee el nivel vivo, no staffLevels.
- VERIFICACION COMPLETA VERDE: smoke-i18n-staff, smoke-staff, smoke-i18n-
  familia, smoke-i18n-economia, smoke-i18n-opciones, smoke-alineacion;
  npm test 18/18; npm run build ok (warnings clasicos); _orphan-i18n=0,
  _dead-i18n=0. Captura i18n-staff-de.png revisada a ojo: departamentos,
  atributos, especialidades y botones en aleman, sin rebosados.
- SIGUIENTE (orden de candidatos):
  a) limpieza documental pequena pendiente: AGENTS.md conserva la excepcion
     obsoleta del «launcher panoramico fluido» aunque esa composicion fue
     revertida por rechazo del usuario (ver entrada RESUELTO al final);
     smoke-panoramica.mjs verifica la feature revertida — borrable en la
     misma tanda;
  b) EMPLEADOS F1.5 o F2 segun apetito del usuario: mecanica real de
     ojeador/secretario (deuda 3) o cursos de formacion (F2 del plan);
  c) ENTRE-TEMPORADAS sigue sin respuesta del usuario a las 4 preguntas de
     docs/ENTRE-TEMPORADAS.md — no implementar transicion salvo confirmacion
     o decision explicita de asumir las respuestas recomendadas;
  d) medios: NADA pendiente salvo recosecha futura si entran jugadores
     nuevos en packs.


## Sesion 2026-12-10 (linea datos, mañana-tarde): VERIFICACIÓN FINAL DE MEDIOS — TERMINADA, cosecha cerrada con FIN natural en los 4 shards

- TANDA: candidato a) del relevo anterior. Commit propio: `c13e6bb`
  (arreglo harvester + medidor + AGENTS.md). RESULTADO: la cosecha de medios
  está TERMINADA y verificada end-to-end. Ya no queda trabajo de fondo en
  medios salvo recosecha futura si entran jugadores nuevos en los packs.
- CIERRE DE LA COSECHA: shard3 había terminado solo con el código viejo
  (sus 99 err eran transitorios de verdad: los resolvió en pasada 2). Los
  shards 0/1/2, no: llevaban cientos de pasadas estériles (ok=0 en todas)
  reintentando 1-3 err PERMANENTES que el código viejo jamás soltaría —
  shard0 superó la pasada 500 y el proceso de escudos murió a las 04:29
  congelado en la 1666. Con el trabajo útil ya hecho se mataron (PIDs
  3948/26076/13656) y se relanzaron una sola vez con el arreglo.
- PIEZA (commit c13e6bb, tools/db/harvest_media.py): los fallos permanentes
  que no son 404/403 ya no se clasifican err infinito: 200 diminuto (<200
  bytes en respuesta completa) e imagen que PIL no decodifica son "perma"
  directos, y hay red de seguridad — un ítem con 8 pasadas erróneas pasa a
  perma en memoria (un relance futuro lo reintentaría; no se pierde nada).
  VERIFICADO en producción: cada shard relanzado cerró en exactamente 8
  pasadas con «FIN: sin trabajo aprovechable» (el ítem erróneo resistió 7
  pasadas y el tope lo pasó a perma en la 8ª). Logs de evidencia:
  tools/db/harvest_final_shard{0,1,2}.log (sin commitear, como el resto de
  logs de cosecha).
- FALLO OPERATIVO aprendido: relanzar con `cmd /c start "t" /min cmd /c "..."`
  anidado desde git-bash NO arranca (las comillas anidadas se comen el
  comando; no sale error ni cabecera en el log). Lanzar los python directos
  en segundo plano desde bash sí funciona y quedan visibles. Ojo también:
  `curl -o nul` en git-bash crea un fichero `nul` en el repo (borrado).
- REPUBLICACIÓN manual final (el vigilante viejo murió a las 04:26; a las
  ~09:15 apareció uno nuevo vivo, PID 23644 — no lanzado por esta sesión,
  quizá por el usuario; es inofensivo pero ya innecesario, se puede cerrar):
  `export_player_photos.py` → 26233 fotos publicadas (270 nuevas),
  `export_escudos.py` → 2140 escudos (0 nuevos). artifacts = publicados,
  sincronía exacta.
- VERIFICACIÓN e2e: `node tools/visual/smoke-media-db.mjs` VERDE dos veces
  (base y final): índices consistentes (26233/2140 qids con fichero real),
  Alkorta con foto que CARGA de verdad (naturalWidth>0) en plantilla y
  ficha, Lafuente sin foto cae al avatar SVG, Celta con escudo <image> al
  webp que sirve 200, Athletic sin escudo queda procedural. No hizo falta
  tocar el harness ni JS/CSS — por eso no se repitió npm test/build.
- COBERTURA FINAL (`python tools/db/medir_cobertura_media.py`, commiteado
  en esta tanda — revisado: correcto, read-only, números coherentes):
  · GLOBAL 1358 packs: jugadores 26205/53437 (49.0%) con foto, techo
    Commons 26270 → **99.8% del techo aprovechado**; escudos 471/1962
    (24.0%), techo 473 → **99.6%** (el resto es Fair use, inalcanzable).
  · La Liga 2000/01: 49.6% jugadores (204/411), techo 99.5%.
  · La Liga 2010/11: 81.6% (404/404 = 100% del techo).
  · La Liga 2024/25: 66.7% (335/335 = 100% del techo).
  · PL 2000/01: 64.3%, techo 99.7%. PL 2026/27: 92.3%, techo 100%.
  Los ~65 jugadores y 2 escudos de techo no aprovechados son los fallos
  permanentes (originales rotos/indecodificables en la propia fuente).
  La cosecha extrajo TODO lo aprovechable de Commons.
- LA PARALELA DE EMPLEADOS YA COMMITEÓ: `18387da Empleados F1: las ocho
  profesiones del club son personas` + `9d91633` su relevo. El working tree
  ya no tiene nada suyo. Su deuda i18n (los 9 literales medidos ayer:
  «Vacante», «El club presenta…», «Indemnización: {role}»…) y la revisión
  de `tools/visual/smoke-staff.mjs` quedan como TANDA SEPARADA pendiente.
- SIGUIENTE (orden de candidatos):
  a) EMPLEADOS post-commit: revisar su deuda i18n con los detectores
     (_orphan-i18n / _dead-i18n) y probar/verificar smoke-staff.mjs; la
     línea ya no escribe, se puede tocar con cuidado. Leer antes la entrada
     de relevo `9d91633` para el estado exacto de Empleados F1;
  b) limpieza documental pequeña pendiente: AGENTS.md conserva la excepción
     obsoleta del «launcher panorámico fluido» aunque esa composición fue
     revertida por rechazo del usuario (ver entrada RESUELTO al final);
  c) ENTRE-TEMPORADAS sigue sin respuesta del usuario a las 4 preguntas de
     docs/ENTRE-TEMPORADAS.md — no implementar transición salvo confirmación
     o decisión explícita de asumir las respuestas recomendadas;
  d) medios: NADA pendiente salvo recosecha futura si entran jugadores
     nuevos en packs (lanza_cosecha.cmd ya vale; el skip hace barato el
     reescaneo) — y entonces republicar con los dos exports.

## Sesion 2026-12-10 (linea pantallas, mañana): DESBORDE DE ALINEACIÓN cerrado con SCROLL ÚNICO — TERMINADO

- TANDA: candidato b) del relevo anterior. La cosecha de medios seguía viva
  al abrir (no tocaba la verificación final) y la vieja paralela de
  alineación ya no existía como sesión — auto_devin la había rotado por
  tiempo a las 08:17 — aunque su vite 5196 seguía escuchando como proceso
  huérfano. Se tomó el trabajo sin commitear de compactación que había
  dejado, se revisó contra la regla del usuario y se terminó.
- HALLAZGO CLAVE: el parche incompleto había resuelto la falta de alto a
  costa de `.ali__side{overflow-y:auto}`: exactamente el scroll lateral
  prohibido. La solución correcta NO era esa caja de scroll sino compactar
  el contenido hasta que quepa en el alto útil del escenario. Por eso el
  diff final conserva el `overflow:visible` original y solo compacta:
  cabecera/filas de media equipo (5/4px y 1px por fila), selector de
  sistema sin el margen de `.field` y con etiqueta de 12px, y las notas
  de ayuda/aviso a 11px/1.35 sin margen extra. El campo compacto y las
  12 minitácticas siguen igual de legibles; no hay deformación ni recorte.
- LIMPIEZA ACCIDENTAL IMPRESCINDIBLE: el styles.css sin commitear venía
  DUPLICADO entero (dos copias byte a byte de 5366 líneas, ya con la
  compactación en ambas) y la línea de empleados estaba añadiendo sus
  reglas nuevas detrás de la segunda copia. Se comprobó la igualdad exacta
  y se eliminó la segunda copia preservando íntegro el bloque de empleados
  (10790→5424 líneas). Esa deduplicación no entra en el commit porque el
  duplicado nunca existió en HEAD, pero evita que la paralela commitee por
  accidente ~250 KB repetidos. Si reaparece una segunda cabecera
  «PC FÚTBOL 7 · REMAKE — ESTILOS», es regresión de esta operación.
- PIEZA (commit 89edc65): smoke-alineacion.mjs ahora cubre el PEOR caso
  estructural, no solo el camino feliz: siembra suficientes lesiones para
  que queden 10 convocados sanos (aparece `.ali__warn`), repinta en ALEMÁN — la lengua
  que históricamente estira esta familia — y exige `scrollPantalla=0`,
  `scrollLateral=0` y `overflow-y` distinto de auto/scroll. Captura:
  artifacts/visual/alineacion-alerta-scroll.png.
- VERIFICACION: `node tools/visual/smoke-i18n-familia.mjs` VERDE con la
  compactación y SIN scroll lateral en it/fr/de (fallback=0 en las seis
  pantallas). `node tools/visual/smoke-alineacion.mjs` VERDE: funcionalidad
  intacta (convocatoria 20/20, tope, lesionados, mínimo 14 sanos, repairXI,
  retorno a previa y persistencia) y alerta alemana con pantalla=0,
  lateral=0, overflowY=visible. `npm test` 18/18. `npm run build` ok
  (warnings clásicos de scripts no module). Captura revisada a ojo: panel
  completo, aviso rojo visible y botón Volver sin solape.
- CONCURRENCIA REAL durante la sesión: otra línea viva está escribiendo el
  sistema de empleados mega-prompt en index.html, app.js, league.js,
  staff.js, staffdef.js y el bloque `.emp*` de styles.css (timestamps
  08:28-08:52; al final ya existía también el harness sin commitear
  `tools/visual/smoke-staff.mjs`). NO se ha tocado ni se commitea nada de
  eso. Al medir detectores, `_orphan-i18n` enseñaba 9 literales de empleados
  («Vacante», «El club presenta…», «Indemnización: {role}»…): deuda de esa
  línea viva, no regresión de esta pieza. Antes de creerse cualquier
  detector, comprobar si esa paralela ya commiteó.
- COSECHA DE MEDIOS al cerrar: viva y sana, procesos python PIDs
  3948/26076/13656/12784. A las 08:55: shard0 6400/6568 en pasada 1
  (err=4), shard1 ya en pasada 2 por 3800/6568, shard2 6200/6567 en
  pasada 1 (err=10) y shard3 6200/6567 en pasada 1 (err=99). NO lanzar
  duplicados. Al terminar cada pasada morderán los err en pasadas
  siguientes; el diseño correcto es esperar a «FIN: sin trabajo
  aprovechable» en los cuatro.
- SIGUIENTE (orden de candidatos):
  a) VERIFICACIÓN FINAL de medios cuando los cuatro shards mueran solos:
     comprobar `tail tools/db/harvest_shard*.log`, republicar a mano si el
     vigilante no vive (`python tools/db/export_player_photos.py` y
     `python tools/db/export_escudos.py`), ejecutar
     `node tools/visual/smoke-media-db.mjs` y medir cobertura con
     `python tools/db/medir_cobertura_media.py` (está sin commitear:
     revisarla y commitearla en esa tanda si vale). Pieza pequeña;
  b) la línea viva de EMPLEADOS: no interferir mientras escribe; cuando
     commitee o quede muerta, revisar su deuda i18n (los 9 literales de
     arriba) y sus harnesses;
  c) ENTRE-TEMPORADAS sigue sin respuesta del usuario a las 4 preguntas de
     docs/ENTRE-TEMPORADAS.md. La orden genérica del bucle no invalida esa
     decisión de diseño; no implementar transición salvo que el usuario la
     confirme o una sesión decida explícitamente asumir las respuestas
     recomendadas como propias;
  d) limpieza documental pendiente: AGENTS.md aún conserva la excepción de
     «launcher panorámico fluido» aunque la feature se revirtió tras el
     rechazo del usuario (ver entrada RESUELTO al final de este documento).
     Corregirlo en una tanda pequeña cuando no colisione.

## Sesion 2026-12-10 (linea datos, madrugada V): INTERNACIONALIDADES reales en la ficha de la Base de datos — TERMINADO

- TANDA: candidato c) del orden del relevo. El a) — verificación final de
  medios — sigue siendo ruido: la cosecha continuaba viva en la pasada 1
  (~72-78% por shard) al abrir. El b) — desborde de alineación — NO se
  tocó: vite 5196 VIVO al abrir y styles.css compactado sin commitear de
  la paralela (último toque 0:44; probes de la paralela hasta 0:20 — se
  considera en curso aunque lleve horas en pausa: la regla pedía vite
  5196 muerto). SIN veredicto del usuario sobre la panorámica NI
  respuestas a ENTRE-TEMPORADAS: prohibida la transición de temporada.
- HALLAZGO que tumbó el relevo anterior: las internacionalidades SÍ están
  en OpenFootballBase — la entrada anterior decía que no. En schema v39
  existen y están pobladas: stat_national (51238 filas: desglose POR AÑO
  NATURAL — player_qid/team/year/apps/goals, 8682 jugadores) y national
  (97052 filas: etapas del infobox con years_raw/caps/goals agregados,
  40330 jugadores). Medición con casos vitrina exacta: Raúl suma 102p/44g
  reales, Hierro 89/29 exactos, Figo 127/32 en su etapa, Messi U20 18/14
  exactos. Cobertura cruzada con packs: 83% de LaLiga 2000/01 con alguna
  fila, 15.6% de todos los qids de packs con desglose por año.
- DECISIONES de diseño medidas:
  · DOS GRANOS combinados: filas por año natural cuando existen
    (competition_group 'Total' con autoridad; el desglose
    Friendly+Competitive es disjunto y aditivo — medido: cero solapes;
    los grupos exóticos 'Goals'/'Apps'/'Bulgaria'/'Competition'… son
    ruido de parseo — solo 3 jugadores existen exclusivamente ahí) y
    etapas agregadas del infobox SOLO para selecciones sin desglose.
  · CENSURA anti-spoilers de la etapa en curso: los totales del infobox
    son una foto del FINAL de la carrera — mostrarlos en 2000/01 filtraría
    los 127 partidos de Figo y su retirada en 2006. La etapa que estaba
    en curso en la temporada del pack viaja con fin=0 y caps/goles=-1:
    la UI pinta «1991–» abierta y '—'. La etapa terminada antes de la
    temporada enseña sus totales finales. Filtrado año < inicio por
    construcción, mismo invariante que tr/pal.
  · países como TOKENS: ISO alpha-2 + sufijo de nivel ('ES', 'ES-21') y
    especiales de 3 letras con traducción manual (home nations
    ENG/SCO/WAL/NIR + históricos YUG/SCG/URS/CIS/TCH/DDR/FRG/ANT) — en el
    motor PCF.i18n.region() los resuelve con Intl.DisplayNames en el
    idioma activo (datos, no interfaz: no pasan por T ni anotan deuda).
    OJO medido: Intl recicla mal los códigos históricos (YU->Serbia,
    SU->Rusia, AN->Curazao, DD->Alemania unificada) — de ahí la tabla
    manual; y 'Portugal 16' del infobox significa sub-16 (parser).
  · OMISIÓN honesta: selecciones B/militares/XI-ligueros/olímpicas-no-
    U23-sueltas y concatenaciones corruptas del infobox ('FR Yugoslavia-
    Serbia and MontenegroSerbia') quedan fuera del mapa (32 nombres) —
    hueco documentado, nunca inventado. Las filas 0/0 (convocado sin
    jugar, ~7% de las de stat_national) se conservan: son verdad.
  · 'Olympic' en el nombre se trata como sub-23.
- PIEZA (commit aad6955):
  · OFFLINE export_facts.py: carga stat_national+national en la misma
    pasada duckdb (load_indexes devuelve 10-tupla) e internac_for inyecta
    "nt" por jugador: {"t":[tokens],"y":[[año,idx,pj,gol]…],"s":[[ini,fin,
    idx,caps,goles]…]} — mismo patrón de diccionarios compactos que tr/pal.
    Las regeneraciones futuras lo llevan integrado (cadena export_game).
    tools/db/medir_nt.py queda como probe de medición de la fuente.
  · i18n.js: PCF.i18n.region(code) + REGION_MANUAL de 12 entidades en los
    8 idiomas + 2 claves nuevas en T («Internacional absoluto»,
    «Internacional en categorías inferiores»).
  · packboot.js: una línea, pl.nt al slot de temporada.
  · database.js: ntRowsOf/ntTeam expanden y mezclan los dos granos
    (reciente primero, etapa en curso arriba), la pestaña Internac pinta
    la tabla real con fallback demo, el campo Internacional de Datos se
    deriva de la evidencia (absoluto/inferiores; sin evidencia queda '—'
    honesto — ausencia de datos NO prueba no-internacionalidad).
- VERIFICACION: npm test 18/18 (test nuevo con invariantes + histórico
  exacto: Raúl 1996-1999/29p/15g, Figo censurado). Harness NUEVO
  tools/visual/smoke-internac.mjs VERDE (286/411 con nt en vivo, tablas
  exactas, alemán «Spanien U21»). Regresiones en verde: smoke-trayectoria,
  smoke-ficha, smoke-palmares, smoke-i18n-museo (it/fr/de fallback=0),
  detectores dead/orphan a cero, build ok. Packs REGENERADOS completos:
  1358/1358 con nt — cobertura global medida 62% de 382k jugadores
  (LaLiga 2000/01: 70%, 2010/11: 64%, 2024/25: 71%). Coste ~+26 KB/pack.
- LÍMITES conocidos: sin cobertura de fuente el jugador muestra el empty
  honesto (antes «Sin datos» siempre). El desglose por año solo cubre
  8.7k jugadores — el resto va por etapas; las etapas de equipos con
  desglose parcial se suprimen enteras aunque el desglose no cubra todos
  los años (hueco honesto). El bloque de perfiles redactados queda
  COMPLETO con esta pieza (ya no queda ninguna pestaña vacía sistemática
  de la ficha de jugador).
- COSECHA DE MEDIOS al cerrar: viva, pasada 1 ~73-78% por shard.
  Vigilante republica_media.py vivo (PID 10668).
- SIGUIENTE (orden de candidatos):
  a) VERIFICACIÓN FINAL de medios cuando la cosecha termine o casi:
     tail de tools/db/harvest_shard*.log — si murieron solos con «FIN:
     sin trabajo aprovechable» está COMPLETA. Rerunnear
     node tools/visual/smoke-media-db.mjs y medir cobertura por temporada
     con probe duckdb (índice publicado vs qids de plantillas de un par
     de packs — techo Commons ~50%/~59%). Si el vigilante no vive,
     ejecutar a mano export_player_photos.py y export_escudos.py ANTES.
  b) el desborde de alineación (smoke-i18n-familia ROJO estructural) —
     solo si la paralela NO lo está trabajando (git log/status, styles.css
     sin tocar en horas, vite 5196 muerto). Regla de oro del usuario:
     scroll ÚNICO por pantalla; compactar el panel lateral para que quepa
     sin overflow-y:auto. Verificación: smoke-i18n-familia verde +
     capturas;
  c) enriquecimiento del desglose por año de internacionalidades con
     fuente nueva (national-football-teams.com vía player_external_id /
     Wikidata P2574): ampliaría el grano fino del 15.6% actual. Pieza
     grande de pipeline — solo si el usuario la pide;
  d) cuando el usuario responda ENTRE-TEMPORADAS: slice 1 (transición con
     hechos, segunda parte del bloque 4) — prioritario sobre todo.

## Sesion 2026-12-10 (linea datos, madrugada IV): PALMARÉS DE JUGADOR real en la ficha de la Base de datos — TERMINADO

- TANDA: candidato c) del orden del relevo. El a) — verificación final de
  medios — descartado como ruido: la cosecha seguía viva a mitad de la
  pasada 1 (~50-70% por shard) al abrir. El b) — desborde de alineación —
  sigue en manos de la paralela (styles.css sin commitear de la misma
  noche, vite 5196 vivo al abrir — no se ha tocado). SIN veredicto del
  usuario sobre la panorámica NI respuestas a ENTRE-TEMPORADAS: prohibida
  la transición de temporada, como siempre.
- DECISIÓN DE DISEÑO medida (la que el relevo dejaba pendiente): SIN
  umbral de partidos. stat_club tiene huecos sistemáticos — Roberto
  Carlos no tiene fila de LIGA en 1999/00 (sí 23 partidos copa+Champions),
  Guti/Campo/Ognjenović no tienen filas en absoluto: cualquier umbral
  excluye campeones reales. Regla de membresía: FUERTE = fila exacta de
  stat_club en el campeón esa temporada (cualquier competición) o cesión
  explícita AL campeón; DÉBIL = etapa de propiedad del infobox cubre la
  temporada, con dos vetos — (1) tiene filas exactas esa temporada y
  ninguna es del campeón (estaba en otro sitio; el traspasado a mitad de
  curso se salva porque también tiene fila en el campeón: caso Eto'o 1999
  verificado — CDR con Espanyol + CL con Madrid, cuenta la Champions);
  (2) una cesión a otro club cubre ese año. El infobox NO corta la etapa
  del propietario durante cesiones — de ahí el veto.
- PIEZA (commits 9c709f3 + 1ff3d6b):
  · OFFLINE export_facts.py inyecta "pal" por jugador:
    {"c":[clubes],"cn":{comp:nombre},"t":[[año,comp,idxClub,cat],…]} con
    cat l1/l2/cp/eu/wc (misma taxonomía que el palmarés de club) y 5º
    elemento=1 en competiciones de año natural (convención de tr).
    Filtrado al pasado por construcción (año < inicio del pack).
    La tabla winner (5642 títulos) se indexa por qid Y por raíz de nombre
    con prefijo "r:" — el winner_name oficial largo ('Clube de Regatas do
    Flamengo') no casa con el qid corto de las stats (bug cazado con
    Djalminha). load_indexes devuelve 7-tupla; las cesiones siguen EN
    career (son carrera real) y además se indexan en loans. --reanudar
    salta packs ya inyectados (escritura atómica por pack) para reanudar
    pasadas cortadas — no vale para regenerar con lógica nueva.
  · Coste medido: medio 181 B/jugador, +~35 KB/pack (335485→370922 B en
    ESP-LL-2000-01) — aceptado, carga perezosa.
  · feedDB (packboot.js): una línea, pl.pal al slot de temporada.
  · database.js: pestaña Palmarés monta la tabla real (clubes aliaseados
    con la mutación packboot.alias, nombre de competición vía
    compT/nombreComp — «Liga de Campeones» en español —, reciente primero);
    fallback a la inventada demo. Sin claves i18n nuevas (reusa las del
    palmarés de club).
- VERIFICACION: npm test 17/17 (test nuevo con invariantes + verificación
  histórica exacta: Raúl 4 títulos — ligas 1994/1996, Champions 1997/1999;
  Figo 7 incl. Barcelona; los fichajes del 2000 NO la tienen). Harness
  NUEVO tools/visual/smoke-palmares.mjs VERDE (captura impecable).
  Regresiones TODAS en verde: smoke-trayectoria (394/411 con tr),
  smoke-ficha, smoke-club, smoke-i18n-database/museo en it/fr/de con
  fallback=0, detectores i18n dead/orphan a cero, build ok. Cobertura
  medida: 208/412 jugadores con palmarés en La Liga 2000/01, spoilers=0.
  Messi 2010/11 correcto incl. FIFA-CWC 2009 categoría wc. Packs
  REGENERADOS completos: 1358 packs, 1350 con pal (los 8 sin pal son
  ligas menores/antiguas sin datos — legítimo).
  · OJO lección: el primer intento de regeneración pareció morir a los
    1011 packs pero NO había muerto — el vigilante powershell con backtick
    escapado en bash falló silenciosamente y el proceso seguía vivo.
    Antes de relanzar un proceso largo comprobar con Win32_Process de
    verdad; nunca lanzar un duplicado (colisión de escritura en packs).
- LÍMITES conocidos del slice: la pestaña Internac. sigue mostrando «Sin
  datos» para jugadores reales (las internacionalidades NO están en
  OpenFootballBase — requeriría fuente nueva). Los títulos cuentan por
  membresía de plantilla sin minutos jugados (decisión honesta ante los
  huecos de la fuente — ver arriba). El bloque de perfiles redactados
  queda completo salvo internacionalidades.
- COSECHA DE MEDIOS al cerrar: viva, pasada 1 ~70% por shard, err subiendo
  (los muerde la pasada 2 — diseño multipasada). Escudos FIN (ok=964/964).
  Vigilante republica_media.py vivo (PID 10668).
- SIGUIENTE (orden de candidatos):
  a) VERIFICACIÓN FINAL de medios cuando la cosecha termine o casi:
     tail de tools/db/harvest_shard*.log — si los procesos murieron solos
     con «FIN: sin trabajo aprovechable» está COMPLETA. Rerunnear
     node tools/visual/smoke-media-db.mjs y medir cobertura por temporada
     con probe duckdb (índice de public/media/jugadores/indice.json vs
     qids de plantillas de un par de packs, 2000/01 y 2026/27 — techo
     Commons conocido ~50%/~59%). Si el vigilante republica_media.py no
     vive, ejecutar a mano export_player_photos.py y export_escudos.py
     ANTES del harness. Pieza pequeña: dejar constancia.
  b) el desborde de alineación (smoke-i18n-familia ROJO estructural) —
     solo si la paralela NO lo está trabajando (git log/status, styles.css
     sin tocar en horas, vite 5196 muerto). Regla de oro del usuario:
     scroll ÚNICO por pantalla; compactar el panel lateral para que quepa
     sin overflow-y:auto. Verificación: smoke-i18n-familia verde + capturas;
  c) internacionalidades de jugador: NO están en OpenFootballBase —
     requeriría fuente nueva (Wikidata/national-football-teams). Solo si
     el usuario lo pide o sobra mucho tiempo;
  d) cuando el usuario responda ENTRE-TEMPORADAS: slice 1 (transición con
     potencial/retiradas/envejecimiento) — prioritario sobre todo lo demás.

## Sesion 2026-12-10 (linea datos, madrugada III): TRAYECTORIA REAL + BIO en la ficha de jugador de la Base de datos — TERMINADO

- TANDA: candidato c) del orden del relevo (perfiles redactados desde
  hechos, segunda parte del bloque 4). El a) — desborde de alineación —
  sigue en manos de la paralela: su styles.css sin commitear data de esta
  misma noche (0:44) y su vite 5196 escuchaba al abrir — no se ha tocado.
  SIN veredicto del usuario sobre la panorámica NI respuestas a las 4
  preguntas de ENTRE-TEMPORADAS: prohibida la transición de temporada.
  La cosecha de medios seguía viva al abrir (pasada 1 al ~40%), así que
  la verificación final de medios (candidato a original) queda para la
  próxima sesión — ver abajo.
- DIAGNÓSTICO PREVIO (el hueco): la ficha de jugador de la BASE DE DATOS
  era la asignatura pendiente del spec de perfiles — la bio por hechos
  solo existía en la ficha del manager (app.js) y las pestañas
  Trayectoria/Palmarés/Internac. estaban vacías para jugadores reales;
  además la Procedencia escapaba el nombre REAL del club de origen
  ('FC Barcelona' sin aliasear en pleno modo anonimizado).
- PIEZA (commit 40e7f28): trayectoria real temporada a temporada + bio
  redactada en la ficha de jugador de la base de datos.
  · OFFLINE export_facts.py inyecta la clave "tr" por jugador:
    {"c":[clubes],"d":[divisiones],"r":[[año,idxClub,idxDiv,part,gol,cal?],…]}
    ya filtrada al pasado (año < inicio de la temporada del pack —
    invariante anti-spoilers por construcción). Compone DOS fuentes
    reales: filas exactas de stat_club (autoridad por temporada) y filas
    de PRESENCIA de las etapas del infobox para los años sin estadística
    detallada (part/gol = -1 → '—' honesto, nunca se inventa; stat_club
    tiene huecos enormes en los 90 — Roberto Carlos no tiene filas en
    toda su etapa europea y sin la presencia parecería que nunca jugó
    en el Madrid). Filiales fuera (misma lógica que el relato).
    Etiqueta de temporada VERDADERA: las competiciones de año natural
    (Brasil, escandinavas) llevan un 6º elemento=1 y la UI pinta '1991'
    en vez del rango europeo impuesto — detectado de la propia etiqueta
    de la fuente, con tendencia por club para las filas de presencia.
    Compacta con diccionarios por jugador: +~77 KB/pack (314 MB total
    el directorio seasons, antes ~210 MB — coste aceptado, carga perezosa).
  · perfil.describe(p, ctx) generalizado con contexto explícito
    {year, club}: la base de datos no es la temporada ni el equipo del
    usuario. Sin ctx conserva el comportamiento del manager (regresión
    smoke-ficha en verde).
  · database.js: bloque «Su historia» en Datos (mismas plantillas i18n,
    clave nueva en los 8 idiomas), pestaña Trayectoria con las filas
    reales (clubes ALIASEADOS al pintar, división real vía compT,
    reciente primero, inventada demo solo de fallback) y Procedencia
    aliaseada para jugadores reales.
  · feedDB pasa f completa + tr al slot de temporada.
- VERIFICACION: npm test 16/16 (test nuevo del contrato: invariantes de
  tr + verificación histórica exacta — 1999/00 de Raúl = 34 partidos y
  17 goles, nada posterior a 1999), build ok, detectores dead/orphan
  i18n a cero. Harness NUEVO tools/visual/smoke-trayectoria.mjs VERDE:
  auditoría en vivo (394/411 jugadores con tr en el slot 2000/2001),
  bio de Raúl (cantera/1994/216 partidos), tabla exacta reciente primero,
  Roberto Carlos honesto ('—' en Madrid, números reales en Brasil con
  año natural), Figo con Barsalona aliaseado, alemán sin huecos.
  Regresiones smoke-ficha y smoke-club en verde. Messi 2010/11 verificado
  offline: filas exactas completas (35/34 en 2009/10).
- LÍMITES conocidos del slice: palmarés e internacionalidades de jugador
  SIGUEN vacíos (el palmarés de jugador requiere inferir membresía en
  plantillas campeonas — pieza futura ruidosa; internacionalidades no
  están en la fuente). La convención europea ey-1 pierde el último año
  natural de etapas sin filas exactas (lo cubre stat_club cuando existe).
  Filas duplicadas mismo año distinto club = verdad de traspaso/solape
  de calendarios. Aliasing de clubes de trayectoria con la mutación
  estándar ('Palmeirras', 'Interr nilan') — consistente con el resto.
- COSECHA DE MEDIOS al cerrar: viva y sana, pasada 1 al ~47-50% por shard
  (ritmo ya throttle-real 1.4-2.5/s conforme se agotan los skip).
- SIGUIENTE (orden de candidatos):
  a) VERIFICACIÓN FINAL de medios cuando la cosecha termine o casi:
     tail de tools/db/harvest_shard*.log — si los procesos murieron solos
     con «FIN: sin trabajo aprovechable» está COMPLETA. Rerunnear
     node tools/visual/smoke-media-db.mjs y medir cobertura por temporada
     con probe duckdb (índice de public/media/jugadores/indice.json vs
     qids de plantillas de un par de packs). Si el vigilante
     republica_media.py no vive, ejecutar a mano export_player_photos.py
     y export_escudos.py ANTES del harness. Pieza pequeña: dejar constancia.
  b) el desborde de alineación (smoke-i18n-familia ROJO estructural) —
     sigue siendo de la paralela mientras no se cierre; misma regla:
     si su trabajo sin commitear en styles.css lleva horas muerto al
     abrir la sesión, valorar tomarlo;
  c) palmarés de jugador por membresía en plantillas campeonas (winner de
     OpenFootballBase + presencia en la plantilla esa temporada — ruidoso:
     decidir umbral de partidos para contar el título, o listarlo sin
     umbral con honestidad de «en la plantilla»);
  d) internacionalidades de jugador: NO están en OpenFootballBase —
     requeriría fuente nueva (Wikidata P1129?/National-Football-Teams);
     valorar si merece la cosecha;
  e) cuando el usuario responda ENTRE-TEMPORADAS: slice 1 (transición con
     potencial/retiradas/envejecimiento).

## Sesion 2026-12-10 (linea datos, madrugada II): HARVESTER DE IMÁGENES WEBP — pipeline reparado de raíz, publicado y verificado e2e

- TANDA: candidato b) del orden del relevo. El a) (desborde de alineación)
  sigue en manos de la paralela: sus cambios CSS sin commitear en
  public/css/styles.css datan de esta misma noche (0:44) y apuntan a esa
  línea — no se ha tocado. SIN veredicto del usuario sobre la panorámica NI
  respuestas a las 4 preguntas de ENTRE-TEMPORADAS: prohibida la transición
  de temporada, como siempre.
- DIAGNÓSTICO (por qué la cosecha llevaba 2 días a 0.0/s sin terminar):
  · Los 5 procesos de cosecha seguían "vivos" desde el 08/12 pero a ritmo
    glacial — NO zombis congelados, sino en purgatorio de estrangulamiento.
  · Causa raíz triple: (1) throttle() era CÓDIGO MUERTO — definido y nunca
    llamado: el ritmo real era fetch+1.2s por proceso, ~2 req/s agregadas
    sostenidas durante días; (2) cada ítem costaba 3 peticiones porque la
    URL del parquet es Special:FilePath y la cadena de redirects pasa por
    el wiki (capa de aplicación, la que estrangula) antes de llegar al CDN;
    (3) al recibir 429 con Retry-After: 600 el harvester DORMÍA la
    penalización dentro de la pasada — hasta 40 minutos por ítem erróneo —
    y al reanudar reintentaba siempre los mismos err envenenados.
  · El proyecto ya conocía la mitad del problema (canon harvest_coaches/
    stadiums 2026-12-07: cdn_url + RA>120=fallo de pasada) pero nunca se
    portó a harvest_media.
- PIEZA (tools/db/harvest_media.py, reescritura mínima medida):
  · url_cdn(): deriva la miniatura DIRECTA en thumb.wikimedia.org por md5
    del nombre canónico — verificado en vivo que la cadena FilePath acaba
    en ese host y que md5(nombre) cuadra la ruta real (/1/1c/Fred_da_Silva).
    1 petición por ítem al CDN de borde, cero saltos de wiki. 404 de la
    derivación (fichero local de otro proyecto) cae al FilePath clásico;
    429/5xx NO cae al wiki (no machacar otro host cuando estrangulan).
    Anchos redondeados a estándar thumbor (330 jugadores, 250 escudos);
    svg deriva a .png. Validada con diacríticos/paréntesis 8/8 ok.
  · UN solo intento por ítem y pasada: nada de dormir backoffs ni
    Retry-After — el reintento lo hace la multipasada.
  · run() MULTIPASADA: al terminar la lista vuelve a empezar en el mismo
    proceso; los err se reintentan con la sanción ya decaída, los 404/403
    quedan en memoria "perma" sin repedir, y el proceso termina solo cuando
    una pasada no baja nada ni deja err. --limite sigue siendo una pasada.
  · throttle() 2.5s/proceso POR FIN llamado de verdad.
  · MEDIDA: de 0.0/s a 17-18/s por shard en el replay y err≈0; en la primera
    media hora tras el relanzamiento la cobertura de La Liga 2000/01 pasó de
    31/412 a crecer sostenidamente (ritmo real en fresco ~1 ítem/3s/proceso
    — la primera pasada completa debería cerrarse en horas, no en semanas).
- PIEZA 2: `tools/db/lanza_cosecha.cmd` (relanzador desacoplado commiteado:
  4 shards + escudos + vigilante; sustituye al run_harvest.cmd monolítico
  viejo y documenta el aviso de no duplicar) y `tools/db/republica_media.py`
  (vigilante que republica a public/media cada 30 min — el paso manual que
  AGENTS.md mandaba "rerunnear tras cada tanda" ya no depende de nadie).
- PUBLICADO: 9142 fotos de jugadores (1379 nuevas) y 1688 escudos (208
  nuevos) a public/media + índices regenerados; el vigilante sigue
  republicando lo que la cosecha vaya completando.
- HARNESS NUEVO tools/visual/smoke-media-db.mjs VERDE: dirigido por datos
  (lee índices + pack antes de arrancar, controles dinámicos robustos ante
  el crecimiento de cobertura) — foto cargada de verdad (naturalWidth>0) en
  fila y ficha, escudo <image> en rejilla con recurso 200, fallback SVG/
  procedural intacto en los negativos, consistencia índice↔ficheros auditada.
  Capturas artifacts/visual/media-*.png (Alkorta 2000/01 con foto real).
- VERIFICACION: npm test 15/15, npm run build, harness verde. AGENTS.md
  actualizado (sección Medios reescrita con el pipeline + entrada del harness).
- ESTADO AL CERRAR: cosecha corriendo con el código nuevo (4 shards +
  escudos + republica, lanzada 1:46). Techo Commons medido: 50% de
  jugadores 2000/01, 59% de 2026/27 — el resto NO existe en licencia libre;
  escudos Fair use (Madrid, Atlético, Sevilla, Valencia…) jamás entrarán.
  fasttrack_escudos.py sigue sin commitear (línea ajena) pero su misión
  queda absorbida por la cosecha general reparada.
- SIGUIENTE (orden de candidatos):
  a) el desborde de alineación (smoke-i18n-familia ROJO estructural) — sigue
     siendo de la paralela mientras no se cierre; si su trabajo sin commitear
     en styles.css lleva horas muerto al abrir la sesión, valorar tomarlo;
  b) cuando el usuario responda ENTRE-TEMPORADAS: slice 1 (transición con
     potencial/retiradas/envejecimiento);
  c) perfiles redactados desde hechos (segunda parte del bloque 4);
  d) al abrir la sesión: mirar tail de tools/db/harvest_shard*.log — si la
     primera pasada terminó, los procesos muerden los err transitorios en
     pasadas sucesivas; si han muerto solos (FIN: sin trabajo aprovechable)
     la cosecha está COMPLETA y solo queda disfrutarla. La republicación es
     automática mientras el vigilante viva; si no vive, ejecutar a mano
     export_player_photos.py + export_escudos.py.


## Sesion 2026-12-10 (linea mundo vivo, madrugada): SLICE 0 DE ENTRE-TEMPORADAS — cierre de temporada rico TERMINADO

- TANDA: la regresion del launcher/base de datos quedo RESUELTA por la
  sesion paralela (94c426c + d774885: la panoramica fluida de 8c632ea
  hacia crecer --lp-w y contaminaba setup/teamsel/db; revertida a marco
  fijo). Sigue SIN haber veredicto del usuario sobre la panoramica NI
  respuestas a las 4 preguntas de docs/ENTRE-TEMPORADAS.md — pero la
  propia spec dice que el slice 0 es independiente de la decision grande
  y necesario en todas las opciones, asi que se tomo ese.
- PIEZA (commit 8d3eb02): el modal de fin de temporada deja de ser tres
  lineas raquiticas con las copas hardcodeadas (['copa','uefa'] — ni
  siquiera contemplaba ucl tras «Europa en dos pisos»). Ahora:
  · Hero del campeon de Liga REAL de la simulacion (trofeo, escudo,
    puntos, curso); si es el club del usuario la composicion se vuelve
    celebratoria en oro («¡Campeones de Liga!»).
  · «Tu temporada»: posicion/puntos/diferencia/goles + balance PG/PE/PP
    en chips cls-chipstat reutilizados de clasificacion.
  · Copas y torneos DINAMICOS: se iteran las competiciones de s.cups
    filtrando las disputadas — campeon celebrado o «Eliminados en
    {round}» con la ronda traducida y el rival con escudo.
  · Pichichi y Zamora reales reutilizando SECTIONS.trofeosLiga().
  · Acciones conservadas: Ver clasificacion / Nueva temporada.
- i18n: 4 filas nuevas en T en 7 idiomas («Campeon de Liga»,
  «¡Campeones de Liga!», «Tu temporada», «Eliminados en {round}» —
  cada lengua con su preposicion adaptada: de «im», ja «{round}で敗退»…).
  PODA obligada: al sustituir el cierre viejo quedaron muertas 4 claves
  («{n}º puesto con {p} puntos», «¡campeones!», «eliminados» minusculas
  y «Clasificacion final») — eliminadas de T. Detectores orphan/dead
  a CERO los dos.
- HARNESS NUEVO tools/visual/smoke-fin-temporada.mjs VERDE: arranque
  Real Madrid 2000/01, aceleracion de la temporada completa por el
  camino real de playNext (56 partidos en ~30ms), apertura del cierre
  desde el balon y CONTRASTE del DOM contra standings()/pichichi()/
  zamora()/positionOf/s.cups — campeon, puntos, tono del hero, chips,
  filas de copas y lideres de trofeos. Clasificacion navegable desde
  el cierre y persistencia tras recarga. Captura ademas una sonda de la
  rama NO-campeon (club modesto, usuario 20º): hero neutro correcto,
  artifacts/visual/fin-temporada-nochamp.png.
- VERIFICACION: npm test 15/15, npm run build, smoke-copa VERDE (0
  errores/fallos — ejercita playNext a fondo), verify-marco limpio a
  1920 y 1440, detectores i18n a cero.
- CUIDADO al commitear: en el working tree quedan cambios AJENOS sin
  commitear en public/css/styles.css (compactacion de alineacion de la
  paralela/auto_devin: .ali__side overflow-y:auto, paddings de
  mediahead/systems/warn/hint). NO son de esta pieza — esta sesion los
  dejo fuera del commit a proposito con un parche filtrado por hunks
  (git apply --cached). OJO como ya aviso la paralela: ese overflow-y
  reintroduce scroll lateral — verificar contra la regla de scroll
  unico antes de que nadie los commitee.
- SONDAS SUELTAS sin commitear en tools/ (_probe-*.mjs): de la
  investigacion de la regresion de esta tanda. Son desechables cuando
  alguien las revise (la regresion esta cerrada).
- SIGUIENTE (orden de candidatos, el usuario no ha respondido las 4
  preguntas de ENTRE-TEMPORADAS — NO implementar transicion):
  a) el desborde de alineacion (smoke-i18n-familia ROJO estructural:
     .scr__body y .ali__side superan el alto util) — pendiente de la
     linea de pantallas, los cambios CSS sin commitear apuntan ahi;
  b) harvester de imagenes webp (bloque 4 del plan: fotos jugadores,
     escudos — hay shards de cosecha activos: tools/db/harvest_shard*.log
     y fasttrack_escudos.py sin commitear);
  c) si el usuario responde ENTRE-TEMPORADAS: slice 1 (transicion de
     temporada con potencial/retiradas/envejecimiento).

## Sesion 2026-12-10 (linea i18n, noche III): CIERRE TOTAL DE LA DEUDA HUERFANA — _orphan-i18n a CERO y zona pre-partida cerrada

- TANDA: sigue SIN haber veredicto del usuario sobre la panoramica del
  launcher NI respuestas a las 4 preguntas de docs/ENTRE-TEMPORADAS.md
  (comprobado al abrir: HEAD era 098042a, sin notas ni ediciones en el
  working tree — quinta tanda esperando lo del launcher). Segun el orden
  de candidatos se tomo el a) COMPLETO: las dos sub-piezas (manager
  pequeña + pre-partida grande) en una sola tanda.
- PIEZA, 27 filas nuevas en T (1060→1087, scripts con recuento de
  seguridad tools/_insert-i18n-prepartida.py y _insert-i18n-setup-modos.py):
  · las 12 de teamsel y la larga de setup catalogadas por el detector.
  · index.html:128 REESCRITO a «Convocatoria de hasta 20 para el partido
    y once titular sobre el campo» (el tope es 20 desde la convocatoria,
    no 18 — la frase vieja no se registro tal cual; control negativo en
    el harness: falla si la vieja resucita). OJO: el numero es estatico
    en el HTML — si L.MAX_CONV cambia hay que retocar tip y fila.
  · las 8 restantes del manager: noticia de temporada sin Europa, las 4
    del ledger de seguros/tratamientos, las 2 cronicas de penalti y la
    ayuda de la pizarra. NO las ejercita ningun harness en vivo (ninguno
    compra seguros ni espera un penalti a favor): su verificacion es la
    resolucion directa por inventario del harness nuevo, documentado en
    su cabecera.
  · HALLAZGO VIVO: las 5 etiquetas de modo de setup («Solo partidos»,
    «Pizarra y tácticas», «Equipo y fichajes», «Club y estadio», «Control
    absoluto») NO las veia el detector — ceguera por variable (t(p.tag)
    sobre la config PRESETS). Las descubrio el primer recorrido del
    harness (fallback=5 en setup). Auditoria completa de la config de
    setup.js: 55 cadenas label/tag/desc, las otras 50 ya tenian fila.
    LECCION: ante deuda nueva sin rastro en _orphan-i18n, sospechar de
    t() sobre campos de config (gr.label, o.desc, p.tag…).
- HARNESS NUEVO tools/visual/smoke-i18n-prepartida.mjs VERDE: inventario
  de 27 claves × 7 idiomas a cero y recorrido it/fr/de con contexto nuevo
  por idioma y la lengua sembrada en localStorage ANTES de la carga (el
  arranque entero ya va traducido — setLang no re-renderiza teamsel).
  fallback=0 y overflowX=0 en launcher/setup/teamsel en los tres idiomas.
  Flujo real de teamsel documentado en el harness: entra con pais
  PRESELECCIONADO (init() toma saved/current del mundo) y el estado vacio
  se alcanza pulsando [data-ts="clear"], no al aterrizar.
- VERIFICACION: npm test 15/15, npm run build, _orphan-i18n 0 (era 22),
  _dead-i18n 0 (las 27 filas nuevas las referencia codigo vivo), harness
  nuevo VERDE y smoke-i18n-opciones VERDE en 5194 como salud del arbol.
- NOTA de infraestructura: el vite de 5194 MURIO a media tanda (los
  websockets de HMR dieron ERR_CONNECTION_REFUSED y el primer intento de
  opciones salio ROJO solo por eso — 0 fallos funcionales, 26 errores de
  consola todos ws). Relanzado con npx vite --port 5194 --strictPort y
  verde a la primera. Causa de la muerte desconocida; sintoma futuro:
  ROJO con puros errores ws = mirar primero si el server sigue vivo.
- NOTA de operacion: la paralela commiteo 5af9afe a media tanda (solo 3
  lineas de public/css/styles.css — explicaciones de sistema en el modal
  de predefinidas): sin colision con esta pieza. Su vite sigue en 5196.
  Aviso reutilizable: las filas nuevas incluyen las genericas «Cambiar»,
  «Equipos» y «Región».


## Sesion 2026-12-10 (linea herramientas/diseño, noche II): DETECTOR DE HUERFANAS i18n + DISEÑO ENTRE-TEMPORADAS propuesto

- TANDA: sigue SIN haber veredicto del usuario sobre la panoramica del
  launcher (cuarta tanda: ni commits nuevos, ni notas, ni cambios en el
  working tree — comprobado en git log y git status). Segun el orden de
  candidatos del relevo anterior se tomaron las piezas a) y c), ambas sin
  colision con la paralela (que sigue en empleados: ningun commit nuevo
  desde fccbbc2 en toda la sesion).
- PIEZA 1 — `tools/_orphan-i18n.mjs` (herramienta de INFORME, no falla ni
  va a CI): el inverso del detector de muertas. Extrae los literales que el
  codigo pasa a la maquinaria de traduccion y reporta los que NO tienen fila
  en T — en español t() nunca consulta T, asi que una clave sin fila es
  invisible hasta que alguien juega en otro idioma (el incidente de
  «Tácticas predef.»). Cubre: t()/h()/api.t()/addNews()/ledger() con la
  expresion de clave completa (ternarios incluidos — solo los literales en
  posicion de rama, tras ? o :, para no tragarse los de la condicion:
  'attack'/'sfx'/'avanzadas' eran falsos positivos de la primera version y
  ya no salen), key: '...' de cronicas/eventos, el mecanismo '@' (literal
  autocontenido y concatenacion, excluidos los '@@' de datos) y los
  data-i18n de index.html/plantillas. Cegueras documentadas en la cabecera
  del propio script (claves por variable tipo t(fx.roundName) o api.t(label)
  de database.js, y la config de data.js).
- HALLAZGOS del primer informe (22 candidatas, verificadas una a una contra
  i18n.js con match exacto — TODAS reales, ninguna falsa): deuda que los
  harnesses no podian ver porque ninguno mide esas zonas en vivo.
  · EL FLUJO PRE-PARTIDA NUNCA SE CERRO en i18n: teamsel.js tiene 12 claves
    sin fila («Elige tu equipo» — ahi desde el commit de integracion
    original ee78e46 —, «Región», «países», «Cambiar», «Equipos», «Elige un
    equipo»…) y setup.js 1 (la frase larga de la dificultad — la fila viva
    con prefijo comun es otra cadena distinta). La linea i18n cerrada en su
    dia era la INTERFAZ DEL MANAGER; launcher quedo cubierto pero
    teamsel/setup no. Es tanda propia de cierre de zona: registrar filas y
    harness nuevo de pre-partida (o ampliar uno existente) — OJO: teamsel
    lo toca la paralela a menudo, pero las filas van en i18n.js y chocan
    poco.
  · league.js, 7 claves de noticias/ledger/eventos: las 4 de seguros y
    tratamientos (vinieron con be87028), «¡Gol de penalti de {p}!» y «¡{p}
    falla un penalti!» (9d51bc7) y la noticia de temporada sin Europa
    (rama else del arranque). Invisibles para los harnesses porque ninguno
    compra seguros ni espera un penalti a favor. Pieza pequeña: 7 filas.
  · app.js 2382: la frase de ayuda de la pizarra «Elige el sistema de
    juego. Los once puntos…» sin fila.
  · index.html 128: el data-i18n-tip de la fila Alineacion «Convocatoria de
    18 para el partido…» — huerfano Y ADEMAS desactualizado: el tope es 20
    desde la convocatoria (L.MAX_CONV). Cuando se cierre la zona hay que
    reescribir la frase, no registrarla tal cual.
  NADA de esto se ha reparado en esta tanda: el detector era la pieza; el
  cierre es trabajo nuevo documentado aqui (candidato fuerte de tanda
  pequeña, ver el siguiente paso).
- PIEZA 2 — `docs/ENTRE-TEMPORADAS.md`: diseño completo de mundo vivo /
  entre-temporadas, propuesto y PENDIENTE DE DECISION del usuario. Lo
  esencial: el motor es mono-temporada por captura de modulo (TEAM/
  SCHEDULE/EVENTS const en league.js) pero el patron nativo de re-arranque
  de packboot (payload + reload) es el vehiculo de la transicion sin
  refactor; el inventario de datos ya esta servido (potencial_max y
  career_phase FIFA en todos los jugadores del pack — hoy no cruzan al
  runtime —, retiradas reales en trayectoria con cobertura medida 24/24,
  debuts de cantera T+1..T+3); analisis de las tres opciones (encadenado
  historico descartado como base: el mundo ignoraria al jugador) y
  recomendacion de divergencia anclada en la realidad, con camino de 5
  slices jugables — el slice 0 (cierre de temporada rico: campeon,
  Pichichi/Zamora, copas) es independiente de la decision grande y
  necesario en todas las opciones. Las 4 preguntas que necesitan al
  usuario estan en la seccion 7 del documento.
- VERIFICACION: npm test 15/15, npm run build, _dead-i18n sigue a cero,
  smoke-i18n-opciones VERDE en 5194 (salud del arbol; la herramienta no
  toca runtime). La propia herramienta quedo validada verificando sus 22
  candidatas una a una.
- NOTA de operacion: la paralela no commiteo nada durante toda la tanda.
  Logs de cosecha y fasttrack_escudos.py siguen fuera a proposito.

## Sesion 2026-12-10 (linea i18n, noche): PODA DE LAS 32 CLAVES MUERTAS — detector a CERO, CERRADO

- TANDA: la limpieza aplazada de las claves muertas de T (candidato 2a del
  orden acordado — sigue SIN haber veredicto del usuario sobre la panoramica
  del launcher: ni commits ni notas al respecto). Verificacion una a una
  antes de borrar (herramienta `tools/_verify-dead2.mjs`): composicion por
  concatenacion/template, uso como `'@clave'` en parametros, fallback de
  homonimo `::`, menciones exactas en harnesses y la clave de una letra «P»
  a mano. Resultado: las 32 eran muertas de verdad — casi todas vestigios de
  redisenos (modal abandonar viejo, alineacion pre-convocatoria, pizarra
  vieja, launcher viejo) y dos plantillas de noticia SUSTITUIDAS por vivas:
  la de directiva con «pesetas» fija vive hoy como `...{u}...` (league.js:171)
  y la europea con «Copa de la UEFA» fija vive como `...la {ec} y la Copa...`
  (league.js:167, desde Europa en dos pisos). Falsas alarmas resueltas:
  «Volver al menu principal» solo vive en un comentario del harness de
  opciones; «Pulsa un jugador...» y «La dificultad cambia...» comparten
  prefijo con claves VIVAS distintas pero no son ellas.
- PODA: `tools/_prune-dead-i18n.mjs` (conteo exacto, aborta si algo no
  cuadra): T 1090→1058 filas y `node tools/_dead-i18n.mjs` queda en **0
  candidatas** (era 32). Por construccion no puede cambiar ningun render:
  en español t() nunca consulta T y las claves no las referenciaba nadie.
- REPARACION colateral dentro de la misma higiene i18n (el hueco inverso:
  clave VIVA sin fila): el boton `tac__predefbtn` del modal de predefinidas
  (49e426a, sesion paralela) llama a `t('Tácticas predef.')` y no tenia fila
  — smoke-i18n-tactica llevaba ROJO desde entonces con 21 fallos, todos ese
  unico literal. Se añaden las filas «Tácticas predef.» y «Tácticas
  predefinidas» (esta ultima vive en el tooltip del escritorio) y el harness
  vuelve a VERDE. Nota para la paralela: al añadir interfaz con texto nuevo
  hay que registrar la fila en T o los 7 idiomas caen al fallback español.
- VERIFICACION, todos los smoke-i18n repasados en serie contra
  http://127.0.0.1:5194/: opciones VERDE, competiciones VERDE (el primer
  intento murio con `PCF is not defined` en la recarga de packboot — raza
  transitoria conocida, reintentar antes de sospechar), museo VERDE,
  economia VERDE, tactica VERDE (tras las dos filas), familia: ver abajo.
  npm test 15/15, npm run build.
- smoke-i18n-familia QUEDA ROJO por causa AJENA a la poda, documentada con
  sonda (`tools/_probe-familia.mjs`, commiteada):
  · 15 fallos originales eran DOS cosas distintas. La primera era contrato
    del harness: las pestañas de familia llevan `text-transform:uppercase`
    desde el rediseno de cabeceras (1d7a381) e innerText las devuelve en
    mayusculas; los positivos que las buscaban en minusculas fallaban salvo
    que la palabra apareciera por casualidad en otro sitio (por eso en de
    solo fallaba «Statistiken»). Se corrige el harness a comparacion
    insensible a caso (el mismo patron que ya usaba para los h3 de
    calificacion): los 9 positivos de pestañas/pie pasan en it/fr/de.
  · La segunda es REAL y sigue abierta: **la pantalla de alineacion desborda
    el invariante de scroll unico** — `.scr__body` 1117px de contenido en
    757px de hueco (scrollPantalla=360) y `.ali__side` 1052 en 670
    (scrollLateral=382), IDENTICO en los tres idiomas (estructural, no de
    texto). No es roto sino degradado: `.scr__body` es overflow-y:auto y el
    usuario puede scrollear. Ventana de la regresion: el harness paso en
    verde en 09489ee (14:46) y la paralela afirma en 1d7a381 (18:25)
    «verificado en vivo: scroll unico en las cinco pantallas de la familia»;
    hoy falla. Sospechosos: 8c632ea (descartado — fitStage no toca el
    manager, verificado en la sonda: stage 1440×900 exacto a 1600×900),
    33c425a/49e426a (improbables por contenido) o la verificacion manual de
    18:25 en estado distinto (p. ej. menos convocados). La composicion real
    medida: la parrilla `.ali` (1fr + lateral 356px) apila en el lateral el
    minicampo (~250px de alto) mas los paneles hasta 1052px — diseño que no
    cabe en el alto util 670px. Es territorio de la linea de pantallas
    (convivir con la paralela): NO se toca en esta tanda. PROPUESTA para
    quien lo recoja: o el lateral acepta scroll interno como ya hace
    `.ali__tablewrap` (y el harness cambia su contrato a «scroll interno
    permitido») o el contenido se compacta de verdad (minicampo menor,
    paneles plegables).
- HERRAMIENTAS commiteadas: `_verify-dead2.mjs` (verificacion exacta),
  `_prune-dead-i18n.mjs` (poda con recuento de seguridad) y
  `_probe-familia.mjs` (sonda del scroll de alineacion). `_verify-dead.mjs`
  (primera version difusa) se descarto sin commitear.
- NOTA de operacion: la paralela commiteo fccbbc2 (cimentacion de empleados:
  staff.js/staffdef.js/EMPLEADOS-PLAN.md ya EN el arbol, inerte sin enlazar
  en index.html — la integracion F1 es su siguiente paso, tocara index.html
  y probablemente league.js/app.js). Nada sin commitear suyo al cerrar esta
  tanda. Logs de cosecha y fasttrack_escudos.py siguen fuera a proposito.

## Sesion 2026-12-10 (linea i18n): BASE DE DATOS + MUSEO en 7 idiomas — CERRADO

- TANDA: el i18n completo de database.js (atlas, club, plantilla, entrenador,
  jugador, museo). Sin veredicto del usuario sobre la panoramica del launcher,
  se tomo el candidato sin colision visual del orden acordado. Estimado en ~20
  frases, resultaron ser **138 claves** nuevas en T (952→1090 filas, 0 mal
  formadas): regiones del atlas, ficha del club, salas/vitrinas/hints del
  museo, plantilla, pestañas y cabeceras de entrenador/jugador, posiciones
  finas FIFA (14: Lateral derecho, Defensa central, Mediapunta…),
  «Internacional absoluto»/«No internacional», etc.
- DECISIONES de diseno registradas en AGENTS.md (entrada smoke-i18n-museo):
  · Los nombres de competicion del palmares/museo son DATOS de pack: pasan
    por `compT()` (nombreComp + tData) — «UEFA Champions League» se exhibe
    como «Liga de Campeones» en español y flexiona en los 7 idiomas; «La
    Liga» queda intacta sin anotar deuda.
  · Homonimo `Seleccion::nacional` (sufijo de contexto invisible) para la
    seleccion nacional de jugadores, sin fusionar con la «Seleccion» del
    launcher.
  · league.js: el nombre de competicion de la noticia de inicio de temporada
    viaja con marcador `'@@'` (era deuda fantasma pre-interpolacion).
  · HALLAZGO de diseno del motor: las bandas azules `.db-band` de las fichas
    son display:none en TODOS los idiomas (vestigio estructural del rediseno
    de fichas). Se resuelven al pintar (fallback=0 las cubre) pero no son
    positivos visibles — los harnesses usan las etiquetas de campo.
- VERIFICACION: harness nuevo `node tools/visual/smoke-i18n-museo.mjs` EN
  VERDE — inventario 138/138 en los 7 idiomas, regla tData, homonimo, y
  recorrido it/fr/de por atlas/club/plantilla/entrenador/jugador/museo con
  fallback=0 y overflowX=0 en todas las pantallas. Sonda empirica
  `tools/_probe-i18n-museo.mjs` a CERO en todas las secciones. Regresiones:
  smoke-club VERDE (tras actualizarlo al museo 3D, ver abajo), smoke-ficha
  VERDE, smoke-i18n-competiciones VERDE, npm test 15/15, npm run build.
- REPARACION colateral (no era de esta tanda): smoke-club.mjs llevaba ROJO
  desde el rediseno del museo 3D de la sesion paralela (commits
  f74b387..593f6c1) — la tabla `.db-table` de palmares ya no existe. Se
  actualizo al contrato nuevo: vitrinas `.museum-case` sala a sala
  (caption=competicion, count=titulos) y temporadas pinchando la vitrina de
  la Champions. Hoy verifica 54 titulos en 4 competiciones para el Madrid
  2000/01 con la Champions 1999/00 y sin spoilers.
- HERRAMIENTAS commiteadas: la sonda `_probe-i18n-museo.mjs` y el insertador
  `_insert-i18n-museo.py` (mismo criterio que las sondas anteriores).
- PENDIENTE conocido (sin cambios): la limpieza de las 31 claves muertas de T
  (`node tools/_dead-i18n.mjs`, informe solamente) sigue aplazada — hacerla en
  tanda propia con cuidado de los alias locales.
- NOTA de operacion: aparecieron en el arbol `docs/EMPLEADOS-PLAN.md` y
  `public/js/staffdef.js` — NO son de esta tanda, son de la sesion paralela
  en vivo (linea de staff/empleados): NO commitearlos ni tocarlos. Los logs
  de cosecha y fasttrack_escudos.py siguen sin commitear a proposito.

## Sesion 2026-12-09 (linea de composicion, noche): PANORAMICA FLUIDA DEL LAUNCHER — prueba de concepto TERMINADA

- CONTEXTO de la sesion (importante para futuras lecturas): al arrancar, una
  sesion en vivo paralela estaba cerrando el rediseno de cabeceras/tacticas
  en los mismos archivos (index.html/styles.css/app.js); commiteo `1d7a381`
  a las 18:25 con todo verificado (ver entrada CERRADO al final del doc).
  Esta tanda NO toco nada de eso: se tomo el item 1 del orden acordado del
  bucle (composicion panoramica integrada, launcher primero) por no colisionar.
- TANDA implementada y verificada: el launcher compone panoramico fluido.
  La idea clave que lo hace SIN DEFORMAR (la leccion del intento revertido
  de 2026-12-06): el alto de diseño es siempre 900 y la escala uniforme no
  cambia de valor — lo unico que crece es el ANCHO de diseño del marco del
  launcher con la proporcion real de la ventana:
  `--lp-w = max(1440px, 900 · aspect)` la calcula fitStage (app.js) en el
  arranque y en cada resize. Como 900·aspect hace que la razon de ancho
  coincida exactamente con la de alto, el launcher cubre el viewport EXACTO
  en cualquier panoramica (1920×1080, 2560×1440, 1366×768, ultrawide): se
  acabaron las bandas de estadio de relleno. En ventanas mas estrechas que
  el marco 16:10 el suelo 1440 deja todo exactamente como estaba.
- Reparto interior (todo en CSS, .lp/.lp__main de styles.css): los railes de
  utilidades quedan anclados a los bordes reales (ya eran absolutos dentro de
  .lp: al crecer el marco se separan solos), la zona central ensancha con
  `clamp(1160px, calc(100% - 300px), 1560px)` — 1160 como siempre en el marco
  base, ~1300 en 16:9, tope 1560 en ultrawide para que las tarjetas no se
  disparen — y las tarjetas absorben el ancho extra con fotos mas cinematicas
  (mismo texto, mismas alturas: cero deformacion). El modo fluido de movil
  no se toca (sus reglas siguen ganando por orden en la cascada).
- El MANAGER y el setup/teamsel NO se tocan: es la prueba de concepto
  acotada que pidio el bucle. Hallazgo util: el setup ya componia fluido
  por su cuenta (no tiene marco fijo), asi que la direccion es consistente.
- VERIFICACION end-to-end con harness nuevo `node tools/visual/smoke-panoramica.mjs`
  (EN VERDE): siete resoluciones — en las tres 16:9 el .lp cubre el viewport
  exacto (x=0, ancho=viewport, alto=viewport) y la zona central supera los
  1200px de diseño; en 1440×900 y 1680×1050 (16:10 exacto) la composicion es
  identica a la de siempre (main 1160); en 1400×1000 (mas estrecha) se
  mantiene el comportamiento anterior sin desbordes; en 900×800 el modo
  movil sigue intacto (sin transform, 2 columnas); teclado vivo (flecha
  mueve la seleccion) y Enter abre el setup desde Liga Manager. Cero errores
  de consola en todas. Regresion del manager con verify-marco (stage intacto
  1728+bandas a 1920, sin errores), npm test 15/15 y npm run build.
  Capturas: artifacts/visual/panoramica-1920.png, lpv1-*.png.
- DECISION PENDIENTE DEL USUARIO (probar en http://127.0.0.1:5194/ a varios
  anchos de ventana): si la panoramica del launcher convence, la misma idea
  se extiende en tandas posteriores — primero teamsel (el mundo ya es ancho
  de por si) y despues, la pieza grande, el escritorio del manager, donde el
  reto sera repartir topbar/desk/pie sin deformar (mismo principio: alto de
  diseño fijo, ancho fluido, contenido que se reparte y no se estira). Si no
  convence, se revierten solo las tres piezas de esta tanda (fitStage, .lp,
  .lp__main) sin tocar nada mas.
- NOTA de operacion: quedan en el arbol sin commitear los artefactos de la
  linea de medios paralela (fasttrack_escudos.py, logs de cosecha) — no son
  de esta tanda, no tocarlos. Los harvest_media siguen corriendo en segundo
  plano (4 shards + escudos ya FIN ok=964).

## Sesion 2026-12-09 (linea de economia, tarde V): BALANCE DEL MERCADO — diagnostico completo y decision

- ENCARGO de la tanda: investigar si el mercado inasequible del Madrid
  2000/01 (precio minimo 1.015 vs presupuesto 832) era intencionado del
  motor original o artefacto, documentar el diagnostico ANTES de tocar el
  modelo y decidir la via. El diagnostico esta cerrado y es CONCLUYENTE:
  es artefacto nuestro, no intencionado.

### DIAGNOSTICO (verificado pieza a pieza)

1. DE DONDE SALEN LOS PRECIOS: NO vienen de datos reales de epoca ni de
   Transfermarkt. Los genera packboot.js (derive) con una curva por media
   inventada en casa: `price = round(((med-60)*40 + (h/100)*120)/5)*5`,
   donde `h = hashStr(qid||name) % 100` es ruido determinista de 0 a 119.
   Para las medias tipicas del mercado (83-94) produce 960-1.405 M pts
   internos.
2. DE DONDE SALE EL PRESUPUESTO: la economia del payload escala por la
   fuerza del equipo (packboot.js): `startBudget = round(200+strength*8)`,
   `startMoney = round(400+strength*16)`. Con strength 52-95 los
   presupuestos van de 616 a 936 — SIEMPRE por debajo del precio minimo
   del mercado.
3. EL PRESUPUESTO NUNCA CRECE (league.js): `S.budget` se siembra una vez
   con D.startBudget y solo decrece al fichar. Los ingresos (TV, taquilla,
   premios) van a `S.money`, no al presupuesto. Como sign() exige
   `price <= budget && price <= money`, el mercado no es caro "al
   arranque": es PERMANENTEMENTE muerto en cualquier partida de pack —
   ningun ahorro lo abre nunca.
4. ES SISTEMATICO, no de la 2000/01: sonda `tools/_probe-mercado-balance.py`
   (replica exacta de la logica de derive) — 0/12 fichas asequibles en
   TODOS los casos medidos: Madrid/Barca/Numancia 2000/01, Madrid/Barca/
   Hercules 2010/11, Madrid/Huesca 2018/19, Madrid/Barca/Leganes 2024/25.
   Informe en artifacts/probe-mercado-balance.txt.
5. EL MOTOR ORIGINAL DE DESCARGAS SI CUADRA: comprobado en
   Descargas/pcf7-remake — el mecanismo de presupuesto fijo es HEREDADO
   (mismo codigo), pero su data.js inventado esta afinado a mano en la
   misma escala: presupuesto 920 con precios 480-1.200 — 7 de las 8
   fichas asequibles al arranque y la estrella (Mendieta, 1.200) como
   fichaje soñado inalcanzable. Ajuste de la curva de fabrica: pendiente
   ~40-46 por punto de media, la MISMA pendiente que la nuestra, pero con
   un intercepto ~380 M mas bajo (med 82 -> ~500, med 88 -> ~780). Las
   curvas convergen recien en med 89-90. Es decir: nuestro error no es la
   pendiente sino el INTERCEPTO — cada ficha cuesta ~1,5-2x lo que el
   diseno del motor espera.
6. LA COMPOSICION DEL MERCADO (los 12 mejores jugadores rivales, tope 2
   POR y 4 por posicion) NO es el problema central: el mercado de fabrica
   tambien era un catalogo de nombres grandes (med 82-89) — es el
   espiritu PCF. Observado como limitacion legitima para otra tanda: no
   hay escalon medio, asi que los clubes pobres solo acceden a las
   gargantillas baratas del catalogo de estrellas (1-4 fichas), que es
   ademas verosimil. No se toca en esta tanda.
7. moneyEraK Y LA CONVERSION A EUROS son SOLO presentacion (app.js
   fmtMoney): la simulacion corre en una escala interna plana en el
   tiempo por diseño — la inflacion de epoca se pinta, no se simula. Por
   tanto el arreglo NO debe tocar ningun factor de epoca ni el 166,386:
    vive entero dentro de la escala interna, en la curva de packboot.

### DECISION (implementada en esta misma sesion)

Rescalar la curva de precios de packboot.js a la escala interna del motor
anclada en la fabrica, sin tocar composicion, presupuestos ni epoca:

    base = (med - 60) * 40 - 380          (misma pendiente, intercepto de fabrica)
    si med >= 90: base += (med - 89) * 60 (prima de galactico)
    price = max(280, round((base + (h/100)*120)/5)*5)   (ruido determinista intacto)

- med 82 -> 500-615 (fabrica 480-520) · med 85 -> 620-735 (fabrica 700)
  med 88 -> 740-855 (fabrica 780) — calca la escala del motor.
- med 90 -> 940-1.055: en el borde del presupuesto mas rico — el fichaje
  soñado de verdad. med 91+ -> 1.040-1.400: inalcanzable (el patron
  Mendieta: la estrella intocable que da forma al catalogo).
- Suelo 280: solo muerde en ligas menores (medias 68-72), donde las
  fichas modestas quedan baratas pero nunca gratis ni negativas.
- Numeros post-fix simulados con `tools/_probe-curva-nueva.py`:
  Madrid 2000/01 pasa de 0/12 a 12/12 asequibles con presupuesto 832
  (catalogo abierto pero solo alcanza para 1-2 fichajes — la forma de
  fabrica); Numancia 1/12 (Morientes 580, la unica gargantilla a su
  alcance); Madrid 2010/11 11/12 con Messi 925 FUERA del presupuesto 880
  (el soñado inalcanzable, como Mendieta); Hercules 4/12; Leganes 1/12.
- NO se toca: la composicion del mercado, la generacion de presupuesto,
  moneyEraK, la conversion a euros, ni el mecanismo de presupuesto fijo
  (heredado y coherente: la directiva asigna la bolsa de fichajes al
  inicio de la temporada).


## Sesion 2026-12-09 (linea i18n, tarde IV): compName saldado + detector de claves muertas — cierre pequeño TERMINADO

- TANDA commiteada en cuatro piezas: `07e7351` (tData + '@@' + compName),
  `138dbc7` (harnesses sin filtro), `ede9def` (detector de claves muertas
  + sonda tData) y `385e07c` (cosmetico del separador en mercado + su sonda).
- DECISION compName TOMADA E IMPLEMENTADA (era la deuda pendiente documentada):
  los nombres de competicion son DATOS (del SeasonPack o del data.js
  generico), no cadenas de interfaz. Mecanismo nuevo en i18n.js:
  1) `tData(key, params)`: resuelve contra T exactamente como t() — los
     genericos con fila siguen flexionando por idioma («Copa del Rey» →
     «Coppa del Re», «Primera división», «UEFA»…) — pero NO anota missing
     cuando falta la fila: «La Liga» o «Premier League» son nombres propios
     y nunca son deuda. `raw(key, quiet)` lleva el flag interno.
  2) Marcador `'@@'` en parametros de plantillas persistidas (noticias y
     ledger): mismo tratamiento que tData al mostrarse. Los nombres/siglas
     de copa se siembran con '@@' en league.js; las RONDAS se quedan en '@'
     a proposito — son estructurales del data.js con fila en T, y si algun
     dia falta la fila es deuda genuina que queremos ver.
  3) `compName`/`compShort` de app.js pasan a tData. En espanol nada cambia
     (raw devuelve el fallback sin consultar T igual que antes).
  Verificado con sonda en vivo `node tools/_probe-tdata.mjs` (genéricos
  traducen, propios no registran, el control t() sigue anotando, espanol
  intacto) y por los harnesses: smoke-i18n-competiciones/economia/opciones
  ya NO filtran «La Liga» — la lista DEUDA_AJENA se elimino de los tres y
  cualquier reaparicion falla como regresion. Los tres en VERDE sin filtro.
- DETECTOR DE CLAVES MUERTAS nuevo: `node tools/_dead-i18n.mjs` — INFORME
  SOLAMENTE, no borra nada. Cruza las 952 filas de T contra el uso real:
  tokenizador propio de JS (respeta comentarios, escapes, regex literales —
  ojo `/[&<>"']/g` de esc() — y las expresiones ${...} dentro de plantillas
  backtick, que es donde viven la mitad de los t('...')) mas extraccion de
  los atributos data-i18n/-tip/-label del fuente crudo (icons3d los mete en
  SVG dentro de backticks, invisibles al tokenizador). Heuristica: una clave
  esta viva si su texto exacto aparece como literal en cualquier js salvo
  i18n.js o en index.html. Cubre de golpe t(), los alias h(), los ternarios
  dentro de t(), las plantillas de addNews/ledger y los { key: '...' }.
  Falsos negativos documentados en la cabecera de la herramienta (claves
  compuestas en runtime o pasadas por variable cuyos valores no son
  literales — no se encontro ninguno real en esta pasada).
- INFORME de la primera pasada: 31 candidatas, TODAS verificadas a mano una
  a una como vestigios reales (ningun falso negativo). Grupos:
  1) huerfanas pre-composicion de economia ya detectadas en su dia:
     `Caja {n} M`, `Caja: {n} M pts`, `{n} M pts` (el escritorio compone
     t('Caja') + fmtMoney), `{n} M/año` y `Mejorar · {n} M` (empleados
     compone t('Mejorar') + mMoney).
  2) la directiva pre-{u}: `La directiva aprueba un presupuesto de {n}
     millones de pesetas para fichajes.` — la version viva con {u} se agrego
     como fila nueva en la tanda de opciones y la vieja quedo huerfana
     (misma familia que las 5 de economia; aqui no se sustituyo porque la
     clave cambia de forma, no solo de idioma).
  3) vestigios del modal abandonar anterior al rediseno: `¿Abandonar la
     partida?`, las dos `Si empiezas una temporada nueva…`, `Consejo: usa
     GRABAR LIGA…`, `Grabar y volver`, `Empezar temporada nueva` y `Si no
     has grabado la liga…` — el modal actual usa las 12 claves de la tanda
     de opciones.
  4) vestigios de la alineacion anterior a la convocatoria: `Elige el once
     titular…`, `Cambiando a {p}…`, `Pulsa un jugador del campo y después…`,
     `Primero pulsa en el campo…`, `Once titular`, `Pizarra táctica` (el
     titulo actual compone t('Pizarra')), `Fuerza estimada del once` y `Más
     presión sube la fuerza…` (la tactica avanzada reescribio esos textos).
  5) vestigios del launcher: `Más juegos`, `Desafíos`, `Pantalla de inicio`,
     `Partida grabada en este navegador`, `Temporada nueva · 1999/2000`,
     `Módulos en preparación` — el launcher actual usa las label/desc de su
     tabla MODULES (esas si estan vivas: `t(m.label)` por variable, pero los
     literales estan en launcher.js y el detector los ve).
  6) vestigios varios: `Filial: las promesas…` y `Elige el once titular…`
     (tips de menu reescritos en index.html), `La dificultad cambia…cuesta
     ganar.` (setup.js usa una version mas larga), `G` y `P` sueltas
     (outcomeLetter usa V/E/D — las filas PG/PP ya copiaron sus valores en
     la tanda de competiciones; la `E` suelta SI esta viva via outcomeLetter).
- DECISION DE LIMPIEZA documentada (NO ejecutada, como se ordeno): borrar
  filas de T es irreversible para las traducciones ya hechas. Antes de
  borrar cualquiera de las 31 hay que considerar que las partidas grabadas
  persisten plantillas de noticias/ledger con sus claves — una partida vieja
  con la directiva pre-{u} en el diario la mostraria en espanol si la fila
  se borra. Como la grabacion es provisional por decision documentada, el
  riesgo es aceptable, pero la limpieza queda APLAZADA a una tanda propia
  que lo decida expresamente (sugerencia: hacerla junto al proximo cambio de
  VERSION de save o cuando el museo cierre su linea i18n, verificando que
  database.js no usa ninguna — el detector ya lo cruza, pero conviene
  repasarlo entonces). NO borrar nada mientras tanto.
- COSMETICO aparcado cerrado: el separador colgado «club · » del mercado con
  nota de traspaso vacia ya no se compone (app.js linea del item__sub; era
  trivial). Sonda `node tools/_probe-mercado-nota.mjs` en verde: 12 fichas
  del mercado 2000/01, 0 separadores colgados, 0 errores JS.
- REGRESIONES de la sesion, todas en verde: smoke-i18n-competiciones,
  smoke-i18n-economia (un reintento por flake de navegacion de vite, no del
  cambio), smoke-i18n-opciones, smoke-i18n-tactica, smoke-i18n-familia
  (`diario: fallback=0 []`), smoke-copa (0 errores/0 fallos — control fino:
  la interpolacion '{r}' de eliminatorias sigue resolviendo con la ronda en
  '@' y los nombres de copa en '@@' traducen igual), npm test 15/15 y npm
  run build.
- LO QUE QUEDA tras esta tanda: la linea i18n de la INTERFAZ DEL MANAGER esta
  CERRADA — extractor estatico a cero, harnesses sin ningun filtro de deuda
  ajena, nombres propios decididos y claves muertas inventariadas (limpieza
  aplazada, no olvidarla). Restan fuera de esta linea:
  1) el MUSEO (~20 frases) — pertenece a la linea del museo (Museo/
     database.js son de la paralela), NO mezclar con la interfaz.
  2) la limpieza de las 31 filas muertas, cuando se decida (ver arriba).
  3) la alternativa documentada del balance de mercado caro (precio minimo
     1.015 vs presupuesto 832 del Madrid 2000/01): no investigada en esta
     tanda porque i18n estaba libre de concurrencia — sigue disponible como
     tanda pequeña; investigar si es intencionado del motor original o
     artefacto de los precios reales antes de tocar nada.
  4) lineas grandes abiertas (leer ROADMAP antes): mercado real con
     Transfermarkt APARCADO por decision documentada; prensa/mundo vivo es
     Fase 4.

## Sesion 2026-12-09 (linea i18n): SALIR/OPCIONES/STAFF + DIRECTIVA saldados — «otras» a CERO

- TANDA commiteada en `edc8c27` (lote de 12 claves) y `092dd7f` (harness).
  El bucket «otras» del extractor estatico queda VACIO: ya no queda deuda
  i18n estatica en app.js/league.js (solo el ruido conocido: los simbolos
  «—» sin lengua, filtrados por whitelist, y `texto` — investigar de verdad
  antes de decidir, ver abajo). i18n.js queda con 952 filas bien formadas
  (`node tools/_audit-i18n.mjs`: 0 mal formadas).
- El lote: modal abandonar (`Menú principal`, `¿Volver al menú principal?`,
  las DOS frases del aviso — con y sin partida grabada —, `Grabar y salir`,
  `Volver al menú principal de todas formas`), color del juego en opciones
  (`Color del juego`, `Color principal`, la frase de recoloreo,
  `Azul por defecto`), ficha de empleado (`Nivel {n}/5`) y la noticia
  `La directiva aprueba un presupuesto de {n} millones de {u} para fichajes.`
- LECCION PERMANENTE NUEVA (misma familia que el alias h()): las dos frases
  del aviso de abandonar van en un TERNARIO dentro de t()
  (`t(L.hasSave() ? '...' : '...')`) y el extractor estatico no las ve —
  su regex exige la comilla inmediatamente tras `t(`. Antes de dar por
  cerrada la deuda estatica de una zona hay que cruzar con el harness vivo;
  de hecho el extractor decia 9 claves y el lote real fueron 12 (11 + la
  directiva, que tampoco ve porque se siembra con addNews en league.js —
  las plantillas de noticias solo se registran como missing al MOSTRARSE
  via textOf -> t(item.key)).
- SUSTITUCION DE HUERFANA (patron ya conocido): `Nivel {n}/5 · Sueldo {s}
  M pts/año` era fila muerta pre-composicion (la ficha compone las partes:
  t('Nivel {n}/5') + t('Sueldo') + fmtMoney + unitM + t('año')). Se
  reemplazo por la viva `Nivel {n}/5` reutilizando las decisiones de la
  parte de nivel de la compuesta. El harness FALLA si resucita.
- WIRING HONESTO de la directiva (league.js): la unidad se sembraba como
  palabra española congelada (`u: eu ? 'euros' : 'pesetas'`) dentro de la
  plantilla persistida — en otro idioma la unidad seguia en español. El
  motor YA tenia el mecanismo para esto: un parametro prefijado con '@'
  se traduce al mostrarse (lo usan las cronicas para los nombres de
  competicion). Ahora se siembra `u: '@' + (eu ? 'euros' : 'pesetas')` y
  la unidad se flexiona por idioma en cada render (de «Peseten», control
  positivo fino del harness). Las partidas viejas con la palabra congelada
  se quedan como estan — la grabacion es provisional por decision.
- DECISIONES de traduccion: se reutilizaron las de economia para la
  directiva (elision francesa con «en {u}» — «un budget de {n} millions
  en {u} pour recruter» —, pl/ru con «mln»/«млн» y genitivo de cantidad,
  ja/zh con el contador 百万 tras la cifra). `Volver al menú principal de
  todas formas` reutiliza la fila ya traducida de `Volver al menú
  principal` con el matiz de «aun asi» de cada lengua.
- HARNESS nuevo `node tools/visual/smoke-i18n-opciones.mjs` en VERDE:
  resolucion directa del inventario (12 claves) con missing=0 en los 7
  idiomas; recorrido real en it/fr/de por el modal abandonar en AMBAS
  ramas (la grabacion se siembra con L.save() real y se retira entre
  idiomas — si no, la rama sin-save de fr/de lee la frase con-save por
  el save persistente de la iteracion anterior, trampa resuelta y
  documentada en el propio harness), opciones (grupo color: h3, bold,
  frase de recoloreo y boton de reset comparados cadena completa contra
  t()), ficha de empleado (clic real en la staff-card del secretario,
  pie con t('Nivel {n}/5') interpolado con el nivel real del estado) y
  diario (la noticia de la directiva reconstruida INTEGRA con t() sobre
  la plantilla viva del estado y exigida en el DOM, unidad incluida).
  fallback=0 y overflowX=0 en todos los renders. Capturas en
  artifacts/visual/i18n-opciones-{it,fr,de}.png.
- OJO harness (trampas resueltas, no rehacer): 1) abandonar/opciones/
  noticias son botones .tool del escritorio, no filas .row del menu —
  el selector generico [data-open] cubre ambos; 2) en el modal abandonar
  se cancela SIEMPRE con el boton Cancelar (data-action="close"): los
  otros dos botones sacrifican la partida del harness; 3) la pestaña de
  opciones no persiste entre aperturas (arranca en pantalla, donde esta
  el color) — no hay que pulsar pestañas para esta zona.
- CONFIRMACION cruzada: smoke-i18n-familia reporta ahora `diario:
  fallback=0 []` — la directiva era su unico fallback restante y quedo
  saldado de paso.
- SEGUNDO SLICE en la misma sesion (`4ecd4a7`): se saldaron las dos
  deudas pequeñas que quedaban documentadas.
  1) El ruido `texto` del extractor era una CLAVE FANTASMA: el comentario
     de la cronica en league.js escribia el ejemplo del mecanismo con
     comillas ('@texto') y la regex `'@...'` del extractor lo capturaba.
     Se reescribio el comentario sin comillas (misma informacion).
  2) DECISION tomada sobre los «—» sin lengua: no se dejan como whitelist
     perpetua de los harnesses — raw() aprende que las cadenas SIN NINGUNA
     LETRA (simbolos, separadores, cifras) no son texto traducible y no
     las anota como deuda. La guarda va DESPUES de la resolucion contra T:
     las claves sin letras que si tienen fila (como '{r}', usada en las
     eliminatorias) se siguen resolviendo igual — verificado con
     smoke-copa en verde. El extractor estatico aprende la misma regla y
     queda en AUSENTES TOTALES: 0 — no queda deuda i18n estatica en
     app.js/league.js.
- LECCION DE INFRAESTRUCTURA (permanente, no redescubrir): vite en esta
  maquina se cuelga si se le lanzan TRES harnesses de humo en paralelo
  (los boots de packboot descargan los SeasonPacks a la vez y el servidor
  deja de responder a mitad — sintoma: overlay .pb-busy eterno, o PCF no
  definido tras navigation, o curl 000 con el proceso vivo). Maximo DOS
  harnesses en paralelo, mejor en serie. Y tras relanzar vite, los
  primeros golpes pueden colgar ~30s mientras calienta (curl 000
  transitorio con LISTENING activo): esperar, no matar por impaciencia.
- Regresiones en la misma pasada (dos rondas: tras el lote y tras la
  guarda de cadenas sin letras), todas en verde: smoke-i18n-opciones,
  smoke-i18n-economia, smoke-i18n-competiciones, smoke-i18n-tactica,
  smoke-i18n-familia, smoke-copa (0 errores/0 fallos — control fino de la
  interpolacion '{r}' de eliminatorias), npm test 15/15 y npm run build.
- INCIDENCIA de infraestructura resuelta en la sesion: el vite de 5194
  quedo colgado a mitad (proceso vivo, puerto sin responder). Se mato el
  proceso vite de ESTE proyecto y se relanzo desacoplado con Start-Process
  (patron documentado); tardo unos segundos extra en responder al primer
  curl (000 transitorio, no matar de nuevo por impaciencia). OJO: hay un
  vite en 5196 con conexiones ESTABLISHED de otros procesos — probablemente
  de la sesion paralela, NO tocar.
- LO QUE QUEDA de i18n tras esta tanda (la linea «otras» esta CERRADA —
  extractor estatico a cero):
  1) pendiente de decision (documentado, no es clave): «La Liga» y los
     nombres propios de competicion del pack pasados por compName — la
     via seria decidir si compName se salta el registro de missing para
     nombres del pack (hoy se filtra como DEUDA_AJENA en los harnesses).
  2) ideas de limpieza aparcadas: detector de claves muertas en T
     (candidatas observadas: `Caja {n} M`, `Caja: {n} M pts`); separador
     colgado «club · » en el mercado cuando la nota de traspaso viene
     vacia (cosmetico, preexistente en español).
  3) la linea i18n grande restante es el museo (~20 frases) — pertenece
     a la linea del museo, NO mezclar.
  Antes de tocar i18n.js mirar git status por concurrencia.


## Sesion 2026-12-09 (linea i18n): ECONOMIA/MERCADO/CABECERA saldados

- TANDA commiteada en `53927d1` (lote de 7 claves), `983395a` (guard de
  cadenas vacias) y `e2d38b3` (harness + reduccion de DEUDA_AJENA en
  competiciones). Las 7 claves de economia/cabecera/mercado ya estan
  traducidas a los 7 idiomas: `euros`, `pesetas`, `para fichar`, `libres`,
  `Tenemos {n} millones de {u} en caja. Las nóminas cuestan {w} por jornada.`,
  `{u} disponibles`, `Balance económico (millones de {u})`. i18n.js queda
  con 941 filas bien formadas. El extractor estatico baja de 16 a 9 en
  «otras» (quedan salir/opciones/staff).
- SUSTITUCION DE HUERFANAS (importante, patron repetible): cinco filas de
  i18n.js eran resto pre-interpolacion sin uso en el codigo — `{n} M libres`,
  `{n} M para fichar`, `pesetas disponibles`,
  `Balance económico (millones de pesetas)` y la version con pesetas fijas
  de la frase de caja. El motor compone ahora las cantidades fuera de la
  clave e interpola la unidad con {u}. Las filas viejas se REEMPLAZARON por
  las claves vivas reutilizando las decisiones de traduccion ya tomadas en
  su dia (no se tradujo de cero: se adapto lo decidido). El harness nuevo
  FALLA si una huerfana resucita. OBSERVADO fuera de scope: `Caja {n} M` y
  `Caja: {n} M pts` tambien parecen muertas (el escritorio compone
  t('Caja') + mMoney) — candidatas a limpieza futura; convendria un
  detector de claves muertas (presentes en T sin uso en el codigo), no se
  hizo en esta tanda.
- DECISIONES de traduccion documentadas:
  - UNIDADES monetarias: la simulacion corre en millones de pesetas y la
    opcion euros CONVIERTE de verdad (166,386 pts/euro); `{u}` es el NOMBRE
    de la unidad en palabras interpolado en tres contextos (frase de caja,
    pie `{u} disponibles`, titulo del Balance). it/fr conservan «pesetas»
    como prestamo invariante (uso periodistico de la epoca); de flexiona
    «Peseten» con mayuscula de sustantivo; pl/ru van en GENITIVO de cantidad
    («peset»/«песет») porque los tres contextos son de cantidad (tras
    millones/mln) y los pies se tradujeron coherentes en genitivo
    («{u} dostępnych», «{u} доступно»); ja/zh sin plural (ペセタ/比塞塔).
    euros: invariante en it/pl/ru (euro/евро), plural normal en fr (euros),
    Euro invariante en de.
  - ELISION FRANCESA (decision de fondo): «millions de {u}» es correcto con
    pesetas pero exigiria «d'euros» con euros — imposible en una plantilla
    estatica con unidad variable. Solucion documentada: reestructurar con
    «en», correcto para ambas unidades y natural en frances — la frase de
    caja queda «Nous avons {n} millions en caisse, en {u}.» y el titulo
    «Bilan financier (millions en {u})». Si algun dia se reescriben las
    plantillas con unidades distintas, hay que revisar estas dos.
  - pl/ru abrevian millones como «mln»/«млн» junto al numero, coherente con
    las traducciones ya existentes de las frases de dinero del cuerpo
    tecnico. ja/zh usan el contador 百万 tras la cifra (patron ya
    establecido: «{n}百万»), sin reescalar — el motor no rescala por locale.
  - `libres` (globo corto del secretario: el resto del presupuesto de
    fichajes): se conservaron las decisiones del registro coloquial ya
    elegido (it liberi, fr dispo, de frei, pl wolne, ru свободно, ja 残り,
    zh 可用) — distinto de `{u} disponibles` a proposito.
- BUG DE RUIDO corregido en la verificacion (`983395a`): las notas de
  traspaso del pack 2000/01 vienen vacias y el mercado pasaba t('') — la
  cadena vacia se registraba como missing en todos los idiomas y ensuciaba
  la medicion de fallback de cualquier harness que abra el mercado. raw()
  devuelve las cadenas vacias/solo-espacios tal cual sin anotarlas: no son
  claves de interfaz en ningun idioma. OJO cosmético pendiente (anotado, no
  tocado): con nota vacia el mercado pinta «club · » con separador colgado
  — preexistente en español, no es deuda i18n.
- HARNESS nuevo `node tools/visual/smoke-i18n-economia.mjs` en VERDE:
  resolucion directa del inventario (7 claves) con missing=0 en los 7
  idiomas; recorrido real en it/fr/de por caja (titulo comparado cadena
  completa contra t()), fichar (pie de presupuesto idem) y escritorio
  (cabecera para fichar, globo del secretario — `libres` SOLO aparece tras
  la primera jornada: se acelera UNA real por L.playNext() — y data-tip del
  financiero con fragmentos distintivos por idioma, la unidad interpolada
  visible y sin huecos). Cada fase se ejerce en pesetas Y en euros: el modo
  se conmuta en vivo con PCF.mgr.set('euros', true) — el preset manager
  arranca en pesetas — y se verifica que el globo ya no habla de pesetas.
  fallback=0 y overflowX=0 en todos los renders; capturas en
  artifacts/visual/i18n-economia-{it,fr,de}.png.
- OJO harness (trampas resueltas, no rehacer): 1) el repintado del
  escritorio al cerrar ventanas registra las claves de cabecera/globos
  DESPUES de la medicion del modal que lo provoco — hay que medir el
  escritorio al entrar en su revision ANTES de limpiar, si no es un agujero
  de atribucion; 2) setLang directo por evaluate no dispara renderAll: el
  primer abrir/cerrar del modal es el que repinta el escritorio en el
  idioma nuevo; 3) los positivos fuertes se hacen reconstruyendo la cadena
  esperada con el propio t() cuando la interpolacion es reproducible
  (titulo del Balance, pie de tarjeta) y con fragmentos distintivos cuando
  lleva cifras del estado (frase del financiero).
- DEUDA_AJENA de smoke-i18n-competiciones reducida a solo «La Liga»: las 7
  claves saldadas se quitaron de la lista — si reaparecen alli es regresion
  y falla. El harness de familia no filtraba ninguna de estas (solo reporta
  el diario) y sigue verde sin tocarlo.
- Regresiones en la misma pasada, todas en verde: smoke-i18n-competiciones,
  smoke-i18n-tactica, smoke-i18n-familia (el unico fallback del diario es
  la directiva, deuda restante), npm test 15/15 y npm run build.
- LO QUE QUEDA de i18n tras esta tanda: el extractor estatico baja a 9 en
  «otras» (mas los simbolos «—» sin lengua y el ruido `texto` ya conocido).
  Grupos para la siguiente sesion, EN ESTE ORDEN sugerido:
  1) salir/opciones/staff: `Menú principal`, `¿Volver al menú principal?`,
     `Grabar y salir`, `Volver al menú principal de todas formas`,
     `Color del juego`, `Color principal`, la frase de recoloreo,
     `Azul por defecto`, `Nivel {n}/5` — la pantalla de opciones y el modal
     de abandonar son el recorrido natural del harness; `Nivel {n}/5` vive
     en la ficha de empleado (clic en una staff-card del escritorio).
  2) diario vivo: `La directiva aprueba un presupuesto de {n} millones de
     {u} para fichajes.` confirmada como fallback real en el harness de
     familia — usa las mismas unidades {u} ya traducidas aqui: reutilizar
     las decisiones documentadas (elision fr incluida). `texto` en
     league/noticias probablemente es ruido o clave dinamica — investigar
     antes de traducir.
  Antes de tocar i18n.js mirar git status por concurrencia. Y recordar la
  leccion del alias: el extractor no ve `h()` — cruzar con el harness vivo.

## Sesion 2026-12-09 (linea i18n): COMPETICIONES/CLASIFICACION/RESULTADOS saldados

- TANDA commiteada en `4e30e2c` (lote inicial de 13) y `1c80b5a` (ampliacion
  documentada + harness): las 21 claves de la zona de competiciones,
  clasificacion, resultados y plantilla de liga ya estan traducidas a los 7
  idiomas (it/fr/de/pl/ru/ja/zh). i18n.js queda con 939 filas bien formadas
  (`node tools/_audit-i18n.mjs`: 0 mal formadas). El lote: franja de liga
  (`clubes`, `Jornada {n} de {m}`), lateral de copas (`Copas y torneos`,
  `Por empezar`), pestaña `Resultados / Partidos`, trofeos (`Trofeo Pichichi`,
  `Trofeo Zamora`, `GC:PJ`, `Ratio`, la nota del minimo de porteros) y
  plantilla/empleados (`año`, `Ver filial`, `Sancionado`).
- AMPLIACION DOCUMENTADA (13 → 21): el recorrido vivo destapo deuda que el
  extractor estatico NO ve — el hero y la tabla de clasificacion pasan por el
  alias local `h()` de clasificacion() (app.js:705), invisible para el extractor
  de t() literal. Las 8 claves nuevas son el corazon de la misma zona: `Jornada`,
  `Puntos`, `Diferencia`, `PG`/`PE`/`PP`, `DG` y `Diferencia de goles`.
  LECCION PERMANENTE: antes de dar por cerrada una zona i18n, buscar alias
  locales de t() en el codigo (`const h = k => t(k)` y similares) — el extractor
  estatico solo ve `t('...')` literal. Queda la duda razonable de si otras
  pantallas tienen alias parecidos (no se vio ninguno mas en app.js, pero el
  harness vivo es la unica prueba de verdad).
- DECISIONES de traduccion documentadas:
  - `GC:PJ` se COMPONE desde las siglas ya traducidas de la tabla de
    clasificacion (`GC`/`PJ` existian): it GS:G, fr BC:J, de T−:Sp, pl BS:M,
    ru ПМ:И, ja 失:試, zh 失:赛. Invariante habria sido deshonesto: las siglas
    sueltas ya cambian por idioma en la misma pantalla.
  - `PG`/`PE`/`PP` reutilizan exactamente los valores de las filas `G`/`E`/`P`
    ya traducidas (it V/N/P, fr G/N/P, de S/U/N, pl Z/R/P, ru В/Н/П, ja 勝/分/敗,
    zh 胜/平/负): la tabla queda coherente con las rachas.
  - `Ratio` va al termino natural de media por partido de cada lengua:
    it Media, fr Moyenne, de Schnitt, pl Średnia, ru Среднее, ja 平均, zh 场均.
  - Nombres propios con «Trofeo» traducido cuando es natural: it/fr conservan
    Pichichi/Zamora tras Trofeo/Trophée, de compone (Pichichi-Trophäe), pl/ru
    declinan (Trofeum Pichichiego, Трофей Саморы), ja/zh usan la forma de copa
    (ピチーチ杯, 萨莫拉奖).
- HARNESS nuevo `node tools/visual/smoke-i18n-competiciones.mjs` en VERDE:
  resolucion directa del inventario (21 claves) con missing=0 en los 7 idiomas;
  recorrido real en it/fr/de por clasificacion (hero, franja de liga dinamica
  contra t(), lateral de copas), resultados, ficha de copa (modal competicion),
  plantilla (Ver filial + chip de Sancionado sembrado por evaluate, permitido)
  y empleados (/anno·/an·/Jahr en sueldos); tras 2 jornadas reales aceleradas
  por L.playNext() el Pichichi nace y la nota del minimo de porteros se ve
  traducida; tras 5 jornadas las columnas GC:PJ/Ratio aparecen traducidas.
  fallback=0 y overflowX=0 en todos los renders (tambien aleman). Capturas en
  artifacts/visual/i18n-competiciones-{it,fr,de}.png.
- OJO harness (trampas resueltas, no rehacer): 1) los th de tabla llevan
  text-transform uppercase e innerText los devuelve transformados — comparar
  insensible a caso; 2) abrir/cerrar pantallas repinta la cabecera del
  escritorio, que tiene deuda AJENA documentada (economia: `para fichar`,
  `pesetas`, `libres`, la frase de caja con `{u}`) — el harness la filtra con
  lista explicita DEUDA_AJENA y la REPORTA en consola (ajena=N) sin fallar,
  como hizo familia con la directiva; 3) el overlay `.pb-busy` de packboot
  puede sobrevivir unos instantes al arranque e interceptar clics — hay que
  esperar a que desaparezca tras el boot; 4) competicion/plantilla/empleados
  son MODALES (#modal/#modal-body), no pantallas de stage.
- RUIDO DE DATOS investigado y documentado: `La Liga` aparece en missing
  porque compName = c => t(c.name) y los packs reales ponen el nombre propio
  de la competicion («La Liga», vendra «Premier League», «Serie A»...). No es
  una cadena de interfaz traducible — es un nombre propio del pack. DECISION
  PENDIENTE para otra tanda: si se quiere pulir, la via no es traducir cada
  nombre sino decidir si compName debe saltarse el registro de missing para
  nombres del pack (o mapear solo los genericos tipo «Primera división»).
  De momento se filtra en el harness como ruido conocido.
- Regresiones en la misma pasada, todas en verde: smoke-i18n-tactica,
  smoke-i18n-familia (sigue verde; el unico fallback del diario es la
  directiva, deuda restante), smoke-copa (0 errores/0 fallos), npm test 15/15
  y npm run build.
- LO QUE QUEDA de i18n tras esta tanda: el extractor estatico baja a 16 en
  «otras» (mas los simbolos sin lengua y el ruido `texto`/`—` ya conocidos).
  Grupos para la siguiente sesion, EN ESTE ORDEN sugerido:
  1) economia/mercado/cabecera: `euros`, `pesetas`, `para fichar`, `libres`,
     `Tenemos {n} millones de {u} en caja. Las nóminas cuestan {w} por jornada.`,
     `{u} disponibles`, `Balance económico (millones de {u})` — CONFIRMADAS en
     vivo: las repinta la cabecera al abrir/cerrar pantallas (ajena=4 en este
     harness). OJO: `{u}`/`{w}` son UNIDADES monetarias de epoca (millones de
     pesetas/euros) — pensar bien la traduccion, no es literal.
  2) salir/opciones/staff: `Menú principal`, `¿Volver al menú principal?`,
     `Grabar y salir`, `Volver al menú principal de todas formas`,
     `Color del juego`, `Color principal`, la frase de recoloreo,
     `Azul por defecto`, `Nivel {n}/5`.
  3) diario vivo: `La directiva aprueba un presupuesto de {n} millones de {u}
     para fichajes.` confirmada en el harness de familia; `texto` en
     league/noticias probablemente es ruido o clave dinamica — investigar
     antes de traducir.
  Antes de tocar i18n.js mirar git status por concurrencia. Y recordar la
  leccion del alias: el extractor no ve `h()` — cruzar con el harness vivo.

## Sesion 2026-12-10 (linea i18n): TACTICA/PIZARRA/TIRADORES saldados

- TANDA commiteada en `c89cdcf`: las 72 claves visibles de tactica avanzada,
  pizarra y tiradores ya estan traducidas a los 7 idiomas del motor
  (it/fr/de/pl/ru/ja/zh). i18n.js queda con 918 filas bien formadas
  (`node tools/_audit-i18n.mjs`: 0 mal formadas). El lote incluye pestañas,
  orientacion de flechas, informe del segundo, seguimiento del balon y por
  posicion, simulacion, pautas, leyenda, tabla base y selector de tiradores.
- CONTEXTO HOMONIMO nuevo en i18n.js: una clave puede terminar en
  `::contexto`; el sufijo nunca se muestra en español ni en el fallback, pero
  permite traducir acepciones distintas. Caso real resuelto: `Defensa::fase`
  (fase tactica, it Difesa/de Abwehr) convive con `Defensa` (posicion de
  jugador, it Difensore/de Verteidiger). No abusar: solo para homonimos
  reales; la clave visible sigue siendo el español sin el sufijo.
- Correcciones fuente en la misma pasada: «cohesion» -> «cohesión» y
  «replegar» -> «replegarse» en los textos tácticos.
- VERIFICACION end-to-end (`09489ee`): harness nuevo
  `node tools/visual/smoke-i18n-tactica.mjs` en VERDE — resolucion directa
  del inventario tactico (72 claves) con missing=0 en los 7 idiomas; recorrido
  real por pizarra, tiradores y las seis pestañas avanzadas en it/fr/de con
  fallback=0 en cada render, traducciones visibles positivamente, sin huecos
  {p}/{n}, overflowX=0 tambien en aleman y control semantico del homonimo.
  Capturas en artifacts/visual/i18n-tactica-*.png e i18n-tiradores-de.png.
- Regresiones en la misma pasada, todas en verde: smoke-tactica (0 errores,
  0 fallos), smoke-predefinidas, smoke-i18n-familia (la familia sigue en
  verde y el diario solo reporta la directiva, deuda ajena), npm test 15/15
  y npm run build.
- LO QUE QUEDA de i18n tras esta tanda: el extractor estatico baja a 29 en
  «otras» (mas los simbolos sin lengua y ruidos ya conocidos). Grupos para la
  siguiente sesion: clasificacion/resultados/copas (`clubes`,
  `Jornada {n} de {m}`, `Por empezar`, `Copas y torneos`,
  `Resultados / Partidos`, `Trofeo Pichichi`, `Trofeo Zamora`, `GC:PJ`,
  `Ratio`, minimo de porteros); cabecera/staff/economia (`euros`, `pesetas`,
  `para fichar`, `libres`, la frase de caja con `{u}`, `{u} disponibles`,
  `año`, `Ver filial`, `Sancionado`); salir/opciones (`Menú principal`,
  `Grabar y salir`, color del juego, `Nivel {n}/5`); y las lineas del diario
  ajenas a la familia — la de directiva esta confirmada en vivo:
  «La directiva aprueba un presupuesto de {n} millones de {u} para fichajes.»
  Antes de tocar i18n.js mirar git status por concurrencia.

## Sesion 2026-12-10 (linea i18n): deuda de la FAMILIA DE PLANTILLA saldada

- TANDA: las seis pantallas de la familia (Alineacion/Entrenamiento/
  Lesionados/Seguros/Estadisticas/Calificacion) escribian decenas de cadenas
  en fallback español. Se extrajeron todas las claves t() de la familia (175
  iniciales: pestañas, tablas, toasts de convocatoria y noticias de alta
  medica/prensa/sancion/entrenamiento) y se tradujeron a los 7 idiomas del
  motor (it/fr/de/pl/ru/ja/zh) en dos lotes commiteados (6a3c4ee y 25628c2).
  i18n.js queda con 846 filas bien formadas, validado con tools/_resto-i18n.mjs
  (RESTO=0 para la familia) y tools/_audit-i18n.mjs (0 filas mal formadas).
- BUG REAL encontrado y corregido en la verificacion (9e37553): carrera de
  reapertura de pantallas — el setTimeout diferido de closeScreen ocultaba
  #screen aunque la pantalla se hubiera reabierto antes de dispararse (Escape
  seguido de clic rapido): el escritorio quedaba colapsado con has-screen
  activo y NADA visible. Ahora el temporizador se guarda, se cancela al
  reabrir y el cierre diferido solo actua si is-leaving sigue presente.
  Reproducible por un usuario real con dedo rapido, no solo por el harness.
- VERIFICACION end-to-end (e10db14): harness nuevo
  node tools/visual/smoke-i18n-familia.mjs en VERDE — siembra lesiones
  tipadas/polizas/sancion tras 4 jornadas reales y recorre las SEIS pantallas
  en italiano, frances y ALEMAN (el que estira): delta de PCF.i18n.missing
  por pantalla = 0 en los tres idiomas, traducciones visibles positivamente
  (pestañas, pie TOTAL EQUIPO, parte, honestidad, tipos de lesion), sin
  huecos {p}/{n} visibles, noticias de la familia resueltas en cada idioma y
  scroll unico intacto en todos (scrollPantalla=0, scrollLateral=0 — el
  aleman NO rebosa los laterales). OJO harness: los h3 de parte/honestidad
  llevan text-transform uppercase y innerText los devuelve transformados
  (comparar insensible a caso); «menisco» en italiano se dice igual (la
  comprobacion de tipos de lesion es POSITIVA contra t(), no regex negativa);
  el diario se abre por data-open="noticias". El unico fallback reportado
  en el diario es la noticia de presupuesto de la directiva, fuera de esta
  tanda (deuda del bucket «otras»).
- Regresiones en la misma pasada, todas en verde: smoke-calificacion (0/0),
  smoke-seguros (0/0), npm test 15/15, npm run build y sonda
  tools/_probe-scrolls-cal.mjs (scroll unico en las seis).
- LO QUE QUEDA de i18n: el bucket «otras» (~125 claves) — tactica avanzada,
  pizarra, tiradores, clasificacion/resultados y lineas del diario ajenas a
  la familia (crónicas, fichajes, directiva). Mismo metodo ya herramientado:
  extract/union/resto + traduccion por lotes + ampliar el harness. Item 6/8
  de la lista de abajo.

# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10, tarde)

## Sesion 2026-12-10 (linea de pantallas): CALIFICACION de prensa jugable

- INVESTIGACION del PCF7 original (sin repetir): MANAGER.EXE confirma la
  entrada CALIFICACION en el menu de plantilla tras ESTADISTICAS y expone
  MORAL y E. DE FORMA como atributos de ficha, pero NO guarda cadenas de la
  escala de prensa (la pantalla era numerica/grafica; los textos vivirian en
  recursos no extraidos). Decision documentada: notas enteras 1-10 como los
  paneles de la epoca, derivadas del rendimiento real — el perf interno ya
  era 1-10 decimal y su fila de matchStats se persistia desde estadisticas
  pensando exactamente en esta pantalla.
- MODELO (league.js) — decisiones tomadas:
  - La nota de prensa nace en recordMatchStats (mismo pase que el resto del
    cierre, UNA vez por partido, Liga y copas): round(perf + ruido ±0,9)
    acotado 1-10. Honestidad declarada en la propia pantalla: es la lectura
    publica del rendimiento, no telemetria — la redaccion no ve los
    atributos internos; el relato visible (goles, resultado, tarjetas) ya
    esta dentro del perf. Verificado en el harness: desviacion maxima 1,5
    por construccion, ruido medio ~0 en 165 muestras y covarianza positiva
    con el perf.
  - Persistencia doble coherente con la casa: press en la fila del log
    (como perf) y agregado de temporada en `state.ratings[id]` =
    {n, sum, last(anillo de 5 con indice de evento), best, worst}. El rival
    NO se duplica: se deriva de state.played[e]. Migracion normalizeRatings
    sin subir VERSION: los guardados viejos arrancan sin notas (honesto: no
    se puede reconstruir el juicio de partidos ya jugados) y se podan
    huerfanos.
  - EFECTO REAL elegido (uno pequeño, como pedia la frontera): la MORAL
    individual. En afterMatch cada titular suma round((nota-5,5)*0,9) — de
    +4 (sobresaliente) a -4 (desastre), con zona neutra en 5-6 — al margen
    del delta colectivo del resultado: un crack sale en hombros de una
    derrota y un desastre personal escuece en victoria. Entero a proposito
    para no romper el formato de las tablas que pintan moral cruda. La
    moral ya ponderaba en score(): la racha del crack se alimenta y la del
    señalado tambien — bucle de juego, no decoracion.
  - Solo puntuan los TITULARES: los relevos son pre-partido y no hay
    sustituciones en vivo (la prensa no valora a quien no sale del
    banquillo — la pantalla lo declara en la barra de chips).
  - Noticias solo en extremos: elogio 9+ o suspenso 3-, maximo una por
    partido y con prioridad del elogio, categoria Prensa nueva. Deuda i18n
    como el resto de la tanda.
- UI: pantalla propia `calificacion` dentro del stage, sexta pestaña de la
  barra de familia tras Estadisticas (orden del PCF7: la calificacion iba
  detras). Tabla por lineas con Nº/Jugador/PJ/Media/Ultimas cinco notas en
  chips de color (oro 8+, verde 6-7, gris 5, rojo 4-)/Mejor/Peor con rival;
  filas fileteadas oro (media >=7) o rojo (<5); pie TOTAL EQUIPO con PJ y
  media literales mas el mejor y el peor del curso; panel lateral con el
  ULTIMO PARTE de la redaccion (las 11 notas del partido mas reciente con
  rival y marcador), lideres (mejor media/en racha/señalado — exigen 3
  partidos calificados para no coronar una sola tarde) y honestidad. Sin
  notas al arranque: cero honesto y pantalla util.
- INVARIANTE DE LA FAMILIA CUMPLIDO: scroll unico verificado con la sonda
  hermana tools/_probe-scrolls-cal.mjs en las SEIS pantallas
  (scrollPantalla=0, scrollLateral=0, solo scrollea la tabla). La primera
  composicion rebosaba 19px el lateral con el parte puesto; se compacto el
  parte y se fundio el tercer parrafo de honestidad (lo del banquillo ya lo
  declara la barra). Si se añade contenido al lateral hay que recomprimir.
- Fix aditivo de la familia: a estadisticas le faltaba el tag de placa y el
  visor pintaba 'undefined'; ahora lleva tag y titulo como las demas.
- Harness nuevo `node tools/visual/smoke-calificacion.mjs` en VERDE (0
  errores JS, 0 fallos): arranque vacio honesto (24 filas «sin notas», sin
  parte ni lideres), JORNADA 1 POR LA INTERFAZ con 11 notas enteras 1-10,
  moral exacta por nota verificada jugador a jugador (delta real - delta
  colectivo == delta de prensa), agregados tras el primer partido y banquillo
  sin calificar; aceleracion de 12 jornadas por playNext real: agregados ==
  suma literal del log en todos los jugadores, anillo de ultimas 5 indice a
  indice, mejor/peor contra el log, correlacion press/perf honesta, noticia
  del ultimo partido cuando hay extremo, pie == suma de filas pintadas y
  lideres coronados (Raul 7,8); persistencia tras recarga con reentrada real
  por «Cargar liga» (ratings y morales byte a byte). Capturas en
  artifacts/visual/calificacion-*.png.
- CONCURRENCIA EN LA TANDA: la paralela commiteo 4 veces durante la sesion
  (relevo, scroll unico, familia completa, lectura de entrenamiento). El pie
  serio de seguros de 265a8ee jubilo la etiqueta hibrida «SUELDO SEMANAL»
  (las sumas van bajo su columna y el coste con primas se lee aparte) y
  smoke-seguros quedo rojo por el check viejo — NO era regression del slice:
  se adapto el harness de forma aditiva (TOTAL EQUIPO + suma bajo la columna
  + 'con primas' tras asegurar) y vuelve a estar en verde. Commit temprano
  del slice (d8c96ef) antes de escribir el harness: leccion de la tanda de
  seguros aplicada.
- Regresiones en verde en la misma pasada: smoke-seguros (tras la
  adaptacion), smoke-estadisticas, smoke-lesionados, smoke-alineacion,
  smoke-entrenamiento, npm test 15/15 y npm run build.


## Sesion 2026-12-10 tarde: FAMILIA DE PLANTILLA + arranque sin flash + GITHUB

- La familia de alineacion tiene CINCO pestañas en este orden: Alineacion,
  Entrenamiento, Lesionados, Seguros, Estadisticas (alifamTabs en app.js).
  Ninguna esta en el escritorio del manager: solo se entra por Alineacion.
- SCROLL UNICO en las cinco, verificado con tools/_probe-scrolls.mjs:
  scrollPantalla=0 y scrollLateral=0 — solo scrollea la tabla. Si se añade
  contenido al lateral de alineacion hay que recomprimir (va muy justo).
- Arranque sin flash: html.js-boot (cerrojo de una via que pone launcher.js
  en mount()) oculta .app hasta que la interfaz monta. NO quitar esa clase.
- Pies sticky TOTAL EQUIPO en lesionados y seguros (clase est__total).
- GITHUB: el proyecto vive en github.com/sabela-developers/PCF7-Reimagined
  (PRIVADO, SHA-1, rama main). La autenticacion la resuelve el gestor de
  credenciales de Windows con la cuenta sabela-developers (OJO: el gh CLI
  esta logueado con OTRA cuenta — no usar gh para este repo). El historial
  se reescribio para sacar los ETL gigantes (backup en backup-pre-filter,
  borrable cuando se confie). squads_enriched.json y youth_intake.json son
  regenerables y NO se versionan, pero deben existir en disco.
- Pendiente de siempre: avanzadas de tactica con flechas ya estan; queda
  por pulir lo que el usuario vaya pidiendo en vivo.

## Ideas aparcadas (decididas con el usuario)

- TRANSFERMARKT (dcaribou/transfermarkt-scraper + dataset en Kaggle): fuente
  para traspasos reales con precios, valores de mercado por temporada e
  historial de lesiones. Valoracion: util para mercado real (la mayor mejora
  de sabor pendiente) y calibrar lesiones, pero cobertura pobre pre-2004 en
  valores y raspado directo protegido por Cloudflare (mejor el dataset
  publicado). NO raspar en directo. Join por la cascada existente (sofifa).
  DECISION 2026-12-10: aparcado de momento, retomar cuando se quiera dar
  realismo al mercado. Piezas propuestas: 1) traspasos reales de verano por
  temporada en el mercado, 2) valores 2010+ con fallback sintetico 2000-09.

# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10, tarde)

## Sesion 2026-12-10 (linea de pantallas): SEGUROS jugable (contratos por jugador)

- CONCURRENCIA REAL EN ESTA TANDA: la sesion paralela commiteo `5517482`
  (alineacion como familia de plantilla: lesionados y estadisticas cuelgan
  de una barra interna y el menu solo entra por Alineacion) y `be61f0c`
  mientras este slice estaba sin commitear en el working tree compartido, y
  BARRE la pantalla de seguros, la fila de menu, el icono y el CSS en sus
  commits — pero sin el modelo de league.js, asi que HEAD quedo roto unos
  minutos hasta el commit propio `d7ffd41` que completo el modelo. Misma
  leccion de siempre: commit temprano. Consecuencia operativa: los humos de
  lesionados/estadisticas ya no encuentran la fila de menu (ya no existe);
  ambos harnesses se adaptaron de forma aditiva con el helper abrirFamilia()
  (entrar por Alineacion y pulsar la pestana) y el filtro de la aseguradora
  de lesionados se preciso a 'cubre tratamientos' porque la cobertura nueva
  de nominas tambien casa con la regex vieja.
- MODELO (league.js) — decisiones tomadas:
  - CONTRATO por jugador en `p.wage` (millones/semana internos, un decimal),
    fijado al llegar y congelado mientras dure: entrenar y subir la media NO
    renegocia. Curva de MERCADO UNIVERSAL por media/edad — se descarto el
    reparto proporcional del baseWages del club porque calibrando con los
    packs reales inflaba plantillas cortas hasta el absurdo (un med 74 de un
    equipo de 11 fichas costaba mas que Figo; el cruce entre clubs es
    invisible en juego pero el artefacto interno no). Curva:
    max(0.3, 0.58·e^((med−60)/12)·fedad) con fedad 0.75/0.9/1/0.95/0.85 por
    tramos <21/21-23/24-30/31-32/33+. Calibracion Madrid 2000/01: plantilla
    64,6/sem frente a los 67 del baseWages viejo (deriva <4%); Figo 6,0,
    Raul 3,3, Casillas 2,1, Pavon 1,1, Illgner 0,5.
  - weeklyWages() es ahora la SUMA REAL de contratos + cuerpo tecnico; el
    +4 plano por fichaje desaparece porque cada alta trae su contrato (sign
    y promote lo firman al llegar). Migracion normalizeWages() sin subir
    VERSION: los guardados viejos firman con su media/edad actual.
  - La POLIZA amplia cobertura reutilizando `state.insurance` sin tocar su
    formato (flag por id): ademas del tratamiento integro, la aseguradora
    paga el SUELDO integro del lesionado asegurado cada semana (asiento
    propio 'La aseguradora cubre nóminas de lesionados'). Prima = 15% del
    sueldo con minimo 0,3 — escala con lo asegurado. Las lesiones solo nacen
    en partido y de titulares: la pantalla lo declara para que asegurar al
    banquillo sea decision informada.
  - Hallazgo de balance preexistente (no de esta tanda): el mercado del
    Madrid 2000/01 es inasequible al arranque (precio minimo 1.015 vs
    presupuesto 832) — el fichaje del harness se prueba por la cantera con
    promote (gratuito, mismo camino de contrato).
- UI: pantalla propia `seguros` dentro del stage. La fila de Secretaria que
  esta tanda monto quedo REINTEGRADA por la sesion paralela en la barra de
  familia de plantilla — la barra final es Alineación/Entrenamiento/
  Lesionados/Estadísticas/Seguros y en el escritorio solo se entra por
  Alineacion (decision de aquella linea, coherente con el PCF: las cinco son
  pantallas de plantilla). Icono nuevo i3-shield (escudo navy/oro con check
  — no habia ninguno de proteccion en icons3d). Tabla por lineas con
  Nº/Jugador/Edad/VE/RE/AG/CA/ME/Sueldo-sem/Estado/Seguro; pie TOTAL EQUIPO
  con SUELDO SEMANAL y COSTE SEMANAL (sueldos+primas) cuadrados como suma
  literal; chips de masa salarial, primas, asegurados n/N y cobertura en
  curso; panel lateral de honestidad (como se fijan los sueldos, que cubre
  la poliza, quien se expone). Importes con decimal real: numDec1 nuevo
  porque I.number redondea a entero (tambien corregido fmtCoste de
  lesionados). OJO harnesses: los cuatro humos de la familia (lesionados,
  estadisticas, entrenamiento, seguros) navegan con el helper abrirFamilia()
  — entrar por [data-open="alineacion"] y pulsar la pestaña — porque las
  filas de menu dejaron de existir.
- Verificado e2e con `node tools/visual/smoke-seguros.mjs` — 0 errores JS,
  0 fallos: arranque Real Madrid 2000/01 con 24 contratos coherentes en
  escala, pantalla en el stage, 4 lineas y pie cuadrado; dos polizas por la
  interfaz con prima exacta 15%; lesiones sembradas (permitido) con chip de
  cobertura; JORNADA 1 POR LA INTERFAZ: nominas −74,5 (suma de contratos,
  no el plano viejo), fisio −7, aseguradora +3 tratamiento y +3,9 sueldo
  integro de Morientes, primas −1, caja cuadrada al centimo; alta de cantera
  (Raul Bravo, 0,5/sem) subiendo la factura exactamente su sueldo; cancelacion
  por interfaz; persistencia tras recarga con reentrada real por «Cargar
  liga». Regresiones en verde en la misma pasada: smoke-lesionados,
  smoke-estadisticas, smoke-alineacion, smoke-entrenamiento, npm test 15/15
  y npm run build. Capturas en artifacts/visual/seguros-*.png.
- Deuda i18n como el resto de la tanda (cadenas nuevas caen al fallback
  espanol). PARAM/CALIF del pie original ya evaluado y descartado en su
  seccion; los atributos compactos si entran en la tabla como pedia la spec.

## Sesion 2026-12-10 (linea de pantallas): ESTADISTICAS jugable (contadores por jugador)

- INVESTIGACION del PCF7 original (sin repetir): `source.pcfsite` no expone la
  pantalla y las imagenes directas devuelven 403; se extrajo `MANAGER.EXE` de
  la imagen original a `artifacts/reference/pcf7-original/` (ruta ignorada).
  Sus cadenas confirman las columnas PARTIDOS/MINUTOS JUGADOS, POSESION como
  "Minutos de posesion del balon", JP como "Veces jugador del partido",
  GOLES/TIROS/PASES/ENTRADAS/PARADAS, TARJETAS AMARILLAS/ROJAS/EXPULSIONES,
  SEMANAS LESIONADO y el pie literal `TOTAL EQUIPO`. Tambien existian filtros
  TODO/COPAS/LIGA y TEMPORADA/CARRERA: no era una pantalla exclusivamente
  liguera. Por eso este primer corte cuenta TODOS los partidos oficiales y
  guarda la competicion en el log para poder anadir despues el filtro sin
  migracion.
- MODELO (league.js) — decisiones tomadas:
  - `state.stats[id]` agrega la temporada del jugador del usuario con claves
    `pj,mj,poses,jp,g,tiros,pases,entradas,paradas,ta,exp`. `state.matchStats`
    guarda cada partido por indice de evento (`comp`, marcador y linea por
    jugador, incluidos `perf` y pases/entradas fallados). Ese log es la materia
    prima pensada para la futura CALIFICACION: no hace falta reconstruir nada.
    Migracion `normalizeStats()` sin subir VERSION: los guardados viejos
    empiezan en cero honesto y se podan fichas huerfanas.
  - Fuentes exactas del guion: PJ del once (los relevos son pre-partido y no
    hay sustituciones en vivo), MJ=90 salvo expulsion (descuenta el minuto de
    la roja), goles y tarjetas/expulsiones narrados con `pid` en matchEvents.
    matchEvents ahora sortea amarillas ponderadas por demarcacion/EN/presion
    (no una unica tarjeta uniforme) y rojas raras directas o por segunda
    amarilla. Cada roja pone `p.suspended=1` con `suspendedAt` y el jugador
    no es convocable ni colocable en el siguiente partido oficial; la sancion
    se consume tras ese partido. Se cerraron las vias de colarlo por swap,
    setSlot, autoPick/repairXI y convocatoria.
  - Derivadas honestas, sorteadas UNA vez al cerrar el partido y persistidas:
    posesion en minutos (primero posesion de equipo por fuerza/estilo, luego
    reparto por demarcacion y tecnica; la suma de filas es exactamente la del
    equipo), tiros desde marcador/empuje con goleador >= goles, pases buenos
    desde posesion y PA/CA/forma, entradas buenas desde posesion rival y EN,
    paradas solo del portero segun fuerza rival/goles encajados/PO. JP es el
    maximo `perf` interno (resultado + atributos + acciones - disciplina);
    siempre hay uno por partido. Nada de esto se presenta como telemetria
    exacta: la propia pantalla lo declara en "Como se cuenta".
  - Sanciones por acumulacion de amarillas NO entran en este corte (el original
    las tenia, pero son otro subsistema de memoria disciplinaria); las rojas
    directas/segunda amarilla si sancionan 1 partido. El efecto en vivo de
    jugar con diez no se retrocede sobre el marcador porque la simulacion es
    de un solo paso: el efecto real implementado y verificado es la sancion.
- UI: pantalla propia `estadisticas` dentro del stage, en Secretaria tras
  Plantilla (donde se busca la ficha de rendimiento) reutilizando el icono
  existente `i3-results` — no se crea icono nuevo porque la tabla de marcador
  ya comunica esta pantalla y no habia uno especifico en icons3d. Tabla por
  lineas con toda la plantilla, columnas Nº/Jugador/PJ/MJ/POS/JP/GOL/TI/PAS/
  ENT/PAR/TA/EXP y pie TOTAL EQUIPO calculado como suma literal. Filas del
  once fileteadas, JP/oro, disciplina ambar/rojo, estados Lesion/Sancion en
  el nombre. Panel lateral con lideres y notas de honestidad. Util desde la
  jornada 1 con ceros honestos.
- Verificado e2e con `node tools/visual/smoke-estadisticas.mjs` — 0 errores
  JS, 0 fallos: arranque Real Madrid 2000/01, pantalla en el stage, 4 lineas,
  24 filas y total a cero; jornada 1 jugada POR LA INTERFAZ con 11 PJ, goles
  cuadrando contra marcador y goles narrados, amarillas/expulsiones cuadrando
  contra eventos, JP unico y derivadas con sentido; aceleracion por el camino
  real de playNext con presion asfixiante cambiada en estado (misma accion de
  tactica): salio una roja real, quedo `suspended=1`, no entro en el siguiente
  partido y la sancion se consumo; agregados exactamente iguales a la suma del
  log, JP total == partidos, TOTAL EQUIPO igual a la suma de filas pintadas y
  persistencia tras recarga con reentrada real por «Cargar liga». En verde
  ademas en esta misma pasada: smoke-lesionados, smoke-alineacion,
  smoke-entrenamiento, npm test 15/15 y npm run build. Capturas en
  artifacts/visual/estadisticas-*.png.
- OJO operativo: durante las regresiones el vite de 5194 se quedo mudo una vez
  (listener vivo sin respuesta). Se mato SOLO ese node vite del proyecto y se
  relanzo desacoplado con Start-Process usando artifacts/start-vite5194.ps1;
  la salida volvio en 1.5s. No tocar el vite de 5196 (otra sesion).

## Sesion 2026-12-10 (linea de pantallas): LESIONADOS jugable (enfermeria completa)

- MODELO (league.js) — decisiones tomadas:
  - La lesion deja de ser un flag numerico huerfano: cada baja nace con TIPO
    en `p.injury = { type, total }` y `p.injured` sigue siendo la cuenta
    atras de semanas (unica fuente de disponibilidad: convocatoria,
    entrenamiento y repairXI no se tocan). 5 tipos con personalidad PCF y
    distribucion ponderada: sobrecarga muscular (1-2 sem, 1M/sem, 34%),
    esguince de tobillo (2-4, 2M, 24%), rotura fibrilar (3-5, 2M, 22%),
    lesion de menisco (5-8, 3M, 13%) y rotura de ligamentos (8-14, 4M, 7%).
    Migracion sin subir VERSION: normalizeInjuries() convierte el injured
    numerico viejo en tipo coherente por semanas y poda polizas huerfanas.
  - ECONOMIA real de la baja: injuriesWeek() corre una vez por jornada de
    liga (el ciclo semanal, mismo sitio que trainWeek) y cobra el fisio por
    cada jugador que arranca la semana lesionado: asientos separados y
    honestos en el ledger ('Tratamiento de lesionados', 'Primas de seguros',
    'La aseguradora cubre tratamientos'). Verificado en el harness: la caja
    cuadra al centimo con la suma de asientos tras la jornada real.
  - El MEDICO hace las dos cosas (documentado): previene en el partido (ya
    lo hacia: −4 ptos de riesgo base por nivel sobre 3) y acelera la
    recuperacion — cada semana, nivel×10% de probabilidad de restar una
    semana extra (a nivel 5: la mitad de las semanas rinden doble).
    NO hay fisioterapeuta separado del PCF7: el medico gobierna la
    enfermeria entera y se mejora con upgradeStaff como siempre.
  - SEGURO ligero: `state.insurance[id]` flag por jugador con prima semanal
    segun media (0.5/1/1.5 M internos para med <80/80-87/88+). La aseguradora
    cubre INTEGRO el tratamiento del asegurado; NO se puede asegurar a un
    lesionado (no cubre danos preexistentes) y cancelar es libre. FRONTERA
    con la futura pantalla de SEGUROS: aqui solo se cubre el fisio; la
    economia de salarios por jugador y la cobertura de nominas seran de
    aquella tanda, que reutilizara state.insurance como registro de polizas
    — este modelo ya es el suyo. No se monto boton SEGUROS porque la gestion
    ya esta integrada en la tabla (contratar/cancelar por fila).
  - Recaidas por jugar lesionado: NO aplican — verificado leyendo repairXI/
    autoPick: el segundo retira al lesionado antes de cada partido aunque el
    mister lo coloque a mano (salvo crisis sin relevos, imposible en la
    practica). Documentado en el propio comentario del modelo.
  - Las noticias de lesion conservan las claves i18n existentes (no se
    pierden las 7 traducciones); el alta tiene clave nueva
    ('{p} recibe el alta medica...') — deuda i18n como el resto de la tanda.
- UI: pantalla propia `lesionados` dentro del stage, fila del bloque
  Secretaria tras Plantilla (donde el usuario la busca: el tip de Plantilla
  ya decia "lesionados") con icono nuevo i3-medic (botiquin blanco con cruz
  roja — ninguno de los 18 existentes era medico). Tabla por lineas con la
  PLANTILLA ENTERA (como el PCF7) marcando sanos/lesionados: tipo de lesion
  coloreado por gravedad, semanas restantes/total con barra verde de
  progreso de recuperacion, fisio/sem, coste restante y celda de seguro
  (boton de prima en sanos, chip oro ✓ en asegurados, — en lesionados sin
  poliza). Filas lesionadas fileteadas en rojo, aseguradas en oro. Panel
  lateral con el medico (retrato, nivel, riesgo ~12% y recuperacion 50%/sem
  reales, boton de mejora enlazado a upgradeStaff) y chips resumen:
  bajas, coste semanal del fisio y asegurados con prima total. Con plantilla
  sana la pantalla sigue siendo util (gestion de polizas y medico).
  Importes pequenos: las primas se muestran con decimal en pts (0,5 M) o en
  unidades en euros (3.005 €) porque en millones se redondearian a 0.
- Verificado e2e con `node tools/visual/smoke-lesionados.mjs` — 0 errores
  JS, 0 fallos: arranque Real Madrid 2000/01, pantalla en el stage, 4
  lineas, 24 filas, medico Villalon nivel 5; contratacion de dos polizas
  POR LA INTERFAZ con filas oro; lesiones sembradas (permitido) pintadas
  con tipo/semanas/coste; rechazo 'lesionado' al asegurar lesionado y al
  readmitirlo en la convocatoria durante la baja; JORNADA 1 JUGADA POR LA
  INTERFAZ: fisio −7 (3+4), aseguradora +3 integro del asegurado, primas
  −1.5, caja cuadrada con asientos al centimo, lesionados fuera del once
  por repairXI; aceleracion por playNext real hasta el alta con noticia,
  diagnostico limpiado y readmision en la convocatoria; persistencia tras
  recarga con reentrada real por «Cargar liga» (lesiones con tipo y
  polizas intactas). En verde ademas: smoke-alineacion, smoke-entrenamiento,
  smoke-tactica, npm test 15/15 y build ok. Capturas en
  artifacts/visual/lesionados-*.png. Dato curioso de la verificacion: el
  propio motor genero lesiones reales tipadas (fibrilar, menisco) durante
  las jornadas aceleradas — el sorteo de afterMatch funciona sin sembrar.
  OJO al harness: la reentrada tras recarga usa [data-ps="load"] (el launcher
  tapa el menu; los humos viejos no reabrian UI tras recargar y por eso no
  lo notaban).

## Sesion 2026-12-10: ALINEACION con las TRES SECCIONES del PCF + intercambio por clic

- La tabla de alineacion tiene las tres secciones del original: ALINEADOS (11,
  separador oro), CONVOCADOS (banquillo de la convocatoria) y NO CONVOCADOS.
- INTERCAMBIO POR CLIC estilo PCF (app.js, helper swapJugadores + tac-player):
  seleccionas un jugador y pulsas otro — titular/convocado/no-convocado se
  intercambian de seccion uno a uno (el numero de convocados no varia, no
  hace falta cupo). Lesionados no pueden entrar en la convocatoria asi.
  El intercambio es universal: tambien funciona en la tabla de la pizarra.
- Aviso de "menos de once convocados sanos" corregido: contaba solo el
  banquillo tras el split de secciones; ahora mira toda la convocatoria.
- Verificado e2e (tools/_probe-swap.mjs): secciones con contadores correctos,
  Hierro<->Cesar Sanchez intercambiados en vivo, 0 errores JS.
- PENDIENTE de pulido que el usuario aun no ha visto/pedido: que al colocar
  por posicion de campo un NO convocado se pueda elegir con quien intercambiar
  (hoy se bloquea con aviso), y revisar si quiere quitar los botones +/-
  ahora que el intercambio existe (se conservan porque cubren el caso de
  convocatoria incompleta: los swaps son 1a1 y no pueden crecer el cupo).

## Sesion 2026-12-09/10 (linea paralela de pantallas): ENTRENAMIENTO jugable

AVISO DE CONCURRENCIA REAL: mientras esta tanda se escribia, la otra sesion
commiteo `99790e5` (convocatoria de 20 + kit real + un solo scroll) y su
commit barrio los cambios de public/ de esta tanda que aun estaban sin
commitear en el working tree compartido. Resultado: el modelo y la pantalla
de entrenamiento quedaron DENTRO de `99790e5` mezclados con el refinado de
alineacion; el commit propio de esta tanda solo lleva la fila de menu en
index.html, los harnesses y la documentacion. Leccion operativa: commit
temprano del slice propio en cuanto pinte, no esperar al final de la tanda.
La convocatoria subio de 18 a 20 (decision del usuario): smoke-alineacion.mjs
lee ahora L.MAX_CONV en vivo en vez de numeros fijos.

- MODELO (league.js) — decisiones tomadas:
  - `state.training` por id de jugador `{ cat, pts, mp }`: UNA sola categoria
    por jugador (como en PCF7), tope TOTAL 30 entrenables (`MAX_TRAIN`).
    Migracion sin subir VERSION: normalize en load() descarta fichas huerfanas,
    categorias desconocidas y corrige tipos (patron squad18/tactics).
  - 11 categorias: GENERAL/VELOCIDAD/RESISTENCIA/CALIDAD/E.FORMA/PORTERO/
    PASE/REGATE/REMATE/ENTRADAS/TIRO. AGRESIVIDAD de la spec NO existe como
    atributo real en los packs (AG es REGATE en este fork): se dejo fuera en
    vez de inventar un parametro fantasma. CALIDAD (CA) si es entrenable
    aunque nace como convencion media-1: representa pulir la tecnica global;
    el modelo mantiene la invariante CA>=med-1 cuando la media sube.
  - PROGRESION SEMANAL REAL: playLiga llama a trainWeek() una vez por jornada
    de liga (no en copas). Ritmo base 12 pts/semana modulado por edad
    (<21 x1.6, 21-24 x1.3, 25-28 x1.0, 29-31 x0.65, 32+ x0.4), nivel del
    PREPARADOR FISICO x(0.7+0.15*nivel) — a nivel 5 inicial x1.45; NO se
    inventaron los 12 entrenadores por categoria del PCF7, el preparador es
    la cabeza unica mejorable con dinero como cualquier empleado —,
    dificultad del atributo (x1.0 <80, x0.8 en 80-89, x0.55 en 90+) y azar
    x0.8-1.2. A los 100 pts el atributo sube +1 (techo 97). Medido en el
    harness: un joven con atributo flojo sube ~1 punto cada 4-5 semanas;
    un veterano con atributo alto tarda 15+.
  - MEDIA: cada +1 de atributo suma peso-en-la-demarcacion puntos de merito
    (mp) segun POSITION_WEIGHTS del propio motor; a los 3.0 la media sube +1.
    Entrenar el atributo clave del puesto (peso 1.0-1.2) mueve la media el
    doble de rapido que uno marginal (0.4). CA queda arrastrada a >=med-1.
  - E.FORMA no sube atributos ni acumula pts: +4/semana de recuperacion de
    forma y el titular no se desgasta ese partido. Verificado con experimento
    controlado: dos suplentes a forma 70, el de E.FORMA acabo en 84 y el
    control en 80 tras una jornada real por la interfaz.
  - GENERAL retrabaja cada semana el atributo entrenable mas flojo segun los
    pesos de SU demarcacion. Los lesionados no entrenan durante la baja.
  - AUTO: porteros a PORTERO, veteranos (30+) a E.FORMA, el resto a su
    atributo clave mas flojo (peso>=0.5); solo rellena huecos, respeta lo
    asignado a mano. Cambiar de categoria reinicia los pts de esa ficha.
  - API: TRAIN_CATS, MAX_TRAIN, trainingCount, trainTargetOf(p),
    setTraining(id, cat|null) — rechazos 'tope'/'categoria' —, autoTraining().
- UI: pantalla propia `entrenamiento` dentro del stage, cuarta fila del
  bloque Pizarra con icono i3-youth reutilizado. Tabla por lineas con
  separadores PORTEROS/DEFENSAS/CENTROCAMPISTAS/DELANTEROS, columnas
  Nº/Jugador/Edad/EF/ME/Entrenando/Progreso/Trabajo: estrellas EF y ME
  sobre 5, objetivo real en curso («FE 83»), barra porcentual hacia el
  siguiente punto (+FORMA en los de E.FORMA) y desplegable compacto por
  jugador. La fila con trabajo se filetea en oro. Contador «Entrenando n/30»,
  boton AUTO y panel lateral con el preparador (retrato, barras de nivel,
  multiplicador real, boton de mejora enlazado al sistema de empleados),
  reparto por categorias y notas honestas de la mecanica.
- Verificado e2e con `node tools/visual/smoke-entrenamiento.mjs` — 0 errores
  JS, 0 fallos, dos veces: arranque Real Madrid 2000/01, 4 lineas, 24
  selects, contador 0/30, preparador x1.45; asignacion manual a Pavon;
  AUTO 24/24 con porteros PO y veteranos EF; experimento E.FORMA +4 exactos;
  24 jornadas por el camino real de playNext: 56-60 puntos de atributo
  ganados, 2-3 medias subidas (Casillas 79-80), invariante CA>=med-1 intacta;
  tope 30 ejercido con fichas sinteticas sin grabar (admite 6, rechaza el
  31); persistencia tras recarga con pts intactos. En verde ademas:
  smoke-alineacion (MAX_CONV dinamico), smoke-tactica, smoke-engine,
  npm test 15/15 y build ok. Capturas en artifacts/visual/entrenamiento-*.png.
- Endurecimiento de harnesses: networkidle se volvio flakey (cuelgue
  intermitente); smoke-alineacion y smoke-entrenamiento arrancan con
  domcontentloaded + waitForFunction de PCF.league. El vite de 5194 se cayo
  a mitad de sesion y hubo que relanzarlo desacoplado con Start-Process —
  el (npx vite &) de git-bash muere con el shell.

## Historico — relevo anterior: pantallas del manager y TACTICA (actualizado 2026-12-09, noche)

## Commiteado y verificado esta sesion (tanda 3: ALINEACION con CONVOCATORIA DE 18)

- ALINEACION reescrita como PANTALLA propia dentro del stage (nunca modal),
  verificada e2e con `node tools/visual/smoke-alineacion.mjs` (0 errores JS,
  0 fallos), smoke-predefinidas y smoke-tactica en verde, npm test 15/15 y
  build ok:
  - MODELO (league.js): `state.squad18` son los convocados. Deriva por
    defecto del once + los mejores suplentes sanos hasta 18; migracion de
    guardados viejos en load() sin cambiar VERSION (como el bloque avanzado).
    Reglas: tope 18; los lesionados NO se pueden convocar, pero un convocado
    que se lesiona OCUPA sitio hasta que el mister lo saca (hay que rehacer
    la convocatoria a mano, como en la realidad); no se puede sacar a un sano
    si deja menos de 14 sanos; los fichajes y las perlas que suben entran
    solos si hay hueco, si esta llena el mister decide.
  - REGLA DE JUEGO real: solo los convocados pueden entrar en el once.
    setSlot devuelve false fuera de la convocatoria (la UI avisa con toast);
    autoPick se sirve solo de convocados (cae a la plantilla entera solo en
    arranque o crisis de menos de 11 sanos — emergencia documentada);
    repairXI (los relevos pre-partido del segundo — NO hay sustituciones
    durante el partido en el motor, constatado leyendolo: el partido se simula
    de una pieza en simMatch sin cambios en vivo) tira SOLO de convocados con
    la plantilla como salida de emergencia, y ya no puede asignar dos veces
    al mismo relevo en una pasada (bug latente corregido con el set `used`).
    Desconvocar a un titular repara su slot al momento con el mejor convocado
    sano del puesto; si no hay relevo posible la salida se rechaza.
  - UI: tabla con secciones JUGADORES CONVOCADOS / NO CONVOCADOS (separadores
    oro/navy), columnas Nº..DEM como la pizarra + boton circular +/− por
    fila para mover dentro/fuera de la convocatoria; contador n/18 con borde
    oro al completo; panel derecho con minicampo (330px), MEDIA EQUIPO con
    las 6 categorias PCF (Portero/Pase/Regate/Remate/Entradas/Tiro — el
    portero no arrastra sus numeros de campo a las demas) y la media general,
    y el selector de sistemas de minicampos reutilizado (no duplicado).
    Botones CONVOCATORIA AUTOMATICA (18 mejores sanos, minimo 2 porteros,
    repara solo los slots invalidos) y ALINEACION AUTOMATICA.
  - EDITOR UNICO: la modal vieja de alineacion (campo + banquillo) se borro —
    esta pantalla ES el editor del once. La pizarra de tacticas conserva su
    colocacion porque comparte el mismo estado y las mismas acciones (no es
    otro editor, es la misma operacion sobre el mismo xi) y hereda la regla:
    clic en un no convocado avisa y no coloca.
  - RETORNO A LA PREVIA: «Revisar alineacion» en la previa del partido abre
    la pantalla y al cerrarla se vuelve al modal del partido tal y como estaba
    (screenReturn en open()/closeScreen(); generico para cualquier pantalla
    abierta desde un modal).
  - Titulos honestos en las tablas: RE es RESISTENCIA y AG es REGATE segun el
    modelo de datos (generate_attributes.py); antes ponian Remate/Agilidad.
    Corregido en tactica y tiradores tambien.
  - Capturas: artifacts/visual/alineacion-general.png, alineacion-tope.png,
    alineacion-tras-partido.png.

## Evaluacion PARAM/CALIF/DORSALES (decision documentada, no feature)

- PARAMETROS: en el PCF7 era el conmutador de que parametros mostraba la
  tabla. DESCARTADO por redundante: nuestra tabla ya muestra EN/VE/RE/AG/CA/
  ME/EF/MO/ROL/DEM de una pieza y las medias por categoria estan en el panel.
- MEDIA EQUIPO: ENTRA — ya implementado en el panel derecho de esta tanda
  (6 categorias + media general del once).
- CALIFICACION: las notas de prensa por jugador tras el partido. DESCARTADO
  de momento: exige rendimiento por jugador en la simulacion, que no existe —
  es exactamente la misma dependencia que la pantalla de ESTADISTICAS
  (contadores por partido). Entrara con esa linea si acaso.
- DORSALES: edicion de numeros de camiseta. DESCARTADO: cosmetico, y los
  dorsales ya se asignan sin colisiones al fichar/subir perlas.

## Commiteado y verificado esta sesion (tanda 2: PREDEFINIDAS VISUALES)

- SELECTOR DE SISTEMAS con minicampos clicables estilo PCF7, verificado e2e
  con `node tools/visual/smoke-predefinidas.mjs` (0 errores JS, 0 fallos),
  smoke-tactica en verde, npm test 15/15 y build ok:
  - `formationButtons()` ya no pinta la seg de texto: genera `.fgrid` con una
    tarjeta `.fmini` por sistema de `D.formations`. OJO: el registro real
    tiene **11 sistemas, no 10** (el fork amplio el motor original, que solo
    traia 5; la spec hablaba de 10 por el recuerdo del PCF7). Se pintan TODOS
    los del registro — quitar uno era perder gameplay — y la rejilla compone
    6+5 en dos filas en ambos contextos (alineacion ~490 px y pizarra 400 px,
    tarjetas de 72 y 57 px respectivamente).
  - Cada minicampo es SVG inline (`G.miniPitch` en graphics.js, viewBox 68x80
    como el campo grande): lineas simples, 11 puntos por coordenada x/y real
    y el portero diferenciado en oro. Sin imagenes externas.
  - Tarjeta = boton accesible (aria-pressed, nombre visible + title); la
    activa se resalta en oro (borde + halo + nombre). Mismo camino de siempre:
    `data-action="formation"` -> `L.setFormation`, selSlot reseteado, sin
    estado duplicado.
  - Convivencia con AVANZADAS verificada: la flecha de ataque del slot 7
    sobrevive al cambio 4-3-3 -> 5-3-2 y se reinterpreta contra el dibujo
    nuevo; ningun slot/flecha queda fuera del campo (advTargetOf clampea a
    [4,96]/[5,95] y advSelectedInfo corrige advSlot fuera de rango — no hizo
    falta corregir nada: los 11 sistemas tienen exactamente 11 slots).
  - Persistencia tras recarga verificada (el 5-3-2 sobrevive).
  - Capturas: artifacts/visual/predefinidas-pizarra-antes/despues.png,
    predefinidas-avanzadas-5-3-2.png, predefinidas-alineacion.png.

## Commiteado y verificado esta sesion (tanda 1)

- TACTICA AVANZADA completa, jugable y conectada a la simulacion (hash en
  `git log`; harness `tools/visual/smoke-tactica.mjs` en verde, npm test y
  build tambien):
  - Seis pestañas en la pizarra: GENERAL, ATAQUE, DEFENSA, SEGUIMIENTO DEL
    BALON, SEGUIMIENTO POR POSICION y SIMULACION DE JUGADA. La vista normal
    de la pizarra conserva Pizarra/Tiradores; la avanzada es una tercera
    solapa.
  - GENERAL: tres niveles PCF (linea de presion, amplitud, compactacion,
    -2..+2) con etiqueta explicativa instantanea.
  - ATAQUE/DEFENSA: clic en slot + clic en el campo dibuja la flecha verde
    de esa fase. El portero queda anclado a proposito (su repliegue lo
    gobierna la linea general). Los vectores se guardan por SLOT del sistema
    en `tactics.advanced.runs`; al cambiar de sistema la intencion sigue al
    homologo de linea. La pestaña GENERAL muestra ademas la silueta base
    deformada por amplitud/altura/compactacion.
  - Pautas del segundo: botones reales de plan equilibrado, salida agresiva
    y contencion (inspirados en asistente, sin perder lo manual). Sirven como
    punto de partida editable; luego cada flecha se corrige jugador a jugador.
  - SEGUIMIENTO DEL BALON: balon de prueba movible directamente sobre el
    campo; al elegir la zona donde esta se pintan los movimientos coordinados
    del bloque y cada linea (POR excluida) tiene intensidad 0..3. El valor 1
    es neutro en el informe: 0 mantiene zona y 3 persigue con desgaste real.
  - SEGUIMIENTO POR POSICION: asignacion de marcaje zonal/apoyo/individual
    por slot/jugador, con color en la camiseta y leyenda; el individual tapona
    mas pero desgasta y descoloca el ataque.
  - SIMULACION DE JUGADA: animacion canonica base → ataque → recomposicion
    → repliegue con los vectores aplicados. Sirve de comprobacion visual, no
    de motor separado.
  - Informe lateral con numeros de verdad: multiplicadores de ataque/encaje,
    desgaste, cohesion, incursiones, repliegue, presion, marcaje y caos. El
    texto dice la lectura (p.ej. «presion agotadora pero eficaz»).
  - Motor: `league.js` exporta `tacticalReport` y `simMatch` aplica atkMul /
    concedeMul a los goles esperados (los coeficientes son neutros cuando la
    tactica no esta configurada). `afterMatch` suma fatiga y riesgo de lesion
    segun el desgaste, asi que presionar mucho tambien cuesta piernas.
  - Verificado end-to-end en La Liga 2000/01 Real Madrid: vector manual,
    pautas, amplitud, seguimiento del balon, marcaje, animacion, partido
    jugado con efectos y persistencia tras recarga. 0 errores JS.

## Trabajo anterior sigue vigente

- Pantallas Clasificacion/Resultados compuestas para el formato grande
  (cabecera placa navy/oro, dos columnas, Volver ovalado).
- TACTICA base funcional: tabla con atributos reales, tiradores y tandas de
  penaltis reales. Detalle completo en commits previos.

## CONTENEDOR DE PAGINA — RESUELTO (2026-12-08)

El .app envuelve topbar+desk+footer dentro del stage; las pantallas viven en
ese mismo rectangulo. La capa #screen era hija del body y se posicionaba
contra la ventana — ese era el bug de los anchos. NUEVAS PANTALLAS: montar
dentro de .app como hijas absolutas inset 0, nunca fuera del stage.

## PANTALLAS DE PLANTILLA/ALINEACION pendientes (capturas del usuario)

El usuario paso 5 capturas del PCF7 que hay que montar (todas pantallas
propias en el contenedor, lenguaje del manager):
1. ~~ALINEACION propiamente~~ — HECHO (tanda 3, ver arriba). Unico resto
   menor anotado: el minicampo no pinta las flechas de avanzadas (se editan
   en la pizarra; meterlas aqui seria duplicar la pizarra — si al usuario lo
   echa en falta se valoran en solo lectura).
2. ~~ENTRENAMIENTO~~ — HECHO (sesion 2026-12-09/10, ver arriba). Decisiones:
   AGRESIVIDAD fuera (no existe el atributo), preparador fisico unico como
   cabeza en vez de 12 entrenadores, media por pesos de demarcacion.
3. ~~LESIONADOS~~ — HECHO (sesion 2026-12-10, ver arriba). Decisiones:
   medico unico gobernando prevencion y recuperacion (no fisioterapeuta
   separado), seguro ligero integrado en la tabla en vez de boton SEGUROS
   (la pantalla entera de SEGUROS sigue pendiente como tanda propia y
   reutilizara state.insurance).
4. ESTADISTICAS: tabla PJ/MJ/posesion/JP/goles/tiros/pases/entradas/paradas/
   tarjetas/expulsiones por jugador con TOTAL EQUIPO — requiere contadores
   por partido en el motor (hoy no existen).
5. SEGUROS: tabla por lineas con atributos, edad, sueldo mensual, seguro y
   coste; SUELDO MENSUAL/COSTE MENSUAL al pie; PARAM/CALIF. Economia de
   salarios por jugador (hoy solo hay baseWages global).

## LO QUE FALTA (proximas sesiones, en orden orientativo del usuario)

1. ~~PREDEFINIDAS VISUALES~~ — HECHO (tanda 2).
2. ~~PARAM/CALIF/DORSALES del panel derecho original~~ — EVALUADO (ver
   seccion propia: MEDIA EQUIPO entro, el resto descartado con criterio).
3. ~~ALINEACION con convocatoria de 18~~ — HECHO (tanda 3).
4. ~~ENTRENAMIENTO~~ — HECHO.
5. ~~LESIONADOS~~ — HECHO. Luego ESTADISTICAS, luego SEGUROS (en ese
   orden, una por sesion, cada una jugable; ESTADISTICAS arrastra la
   dependencia de contadores por partido que tambien alimentaria
   CALIFICACION; SEGUROS reutilizara state.insurance y su frontera ya
   esta documentada en la seccion de lesionados).
6. Refinamientos de AVANZADAS si al usuario le chirrria al probarlas:
   portero editable en repliegue, mas zonas de balon (el original llegaba a
   una matriz mucho mas fina) y i18n de las nuevas cadenas (hoy caen al
   fallback español en otros idiomas — lo mismo valen las de alineacion).
7. Afinar tabla de la pizarra si al usuario le chirrria algo (probar primero).
8. i18n del museo sigue pendiente (~20 frases x 8 idiomas, mecanico).

## Reglas operativas vigentes

- Servidor: http://127.0.0.1:5194/ — si algo "esta igual", Ctrl+Shift+R.
- git status antes de commitear: harvest_shard*.log fuera.
- Es un JUEGO: transiciones limpias unicas, nada de dobles clics, flechas solo
  en el museo.
- Al terminar cada sesion: actualizar ESTE documento.

## PRIORIDAD ALTA (sesión 2026-12-10, feedback directo del usuario): rediseño de cabeceras de pantalla y panel de tácticas

### Cabeceras de pantalla — especificación acordada
- **Referencia de calidad: la topbar del escritorio** (la que hicimos con medallones,
  barras navy insertadas, fecha centrada y cápsulas La Liga/Semana) — "este header sí
  que es bonito y ya lo hiciste en su momento. Sería algo parecido PERO SIN REPETIRSE":
  mismo lenguaje visual (metal, navy, oro, medallón con escudo), composición distinta.
- También vistosas como referencia las del PCF7 original (capturas en la conversación:
  banda metálica perforada con título centrado en oro + fecha, placas navy colgantes
  con el enfrentamiento a la izquierda y competición/semana a la derecha).
- **Restricciones duras del usuario**: la cabecera NO debe ser alta (la banda de 106px
  implementada y rechazada es demasiado; apuntar a ~80px máximo) y NO debe romper el
  scroll único de las pantallas — tras tocar alturas, verificar con
  `node tools/_probe-scrolls.mjs` que scrollPantalla=0 y scrollLateral=0 en las cinco
  pantallas de la familia y en tácticas.
- ESTADO ACTUAL: hay una versión intermedia ROTA en master (band 70px perforada,
  placas colgantes desencajadas, título descentralizado por colisión con las placas).
  NO iterar sobre ella a ciegas: rehacer la composición desde cero con la referencia
  del escritorio. El medallón+escudo y el relleno de fecha/enfrentamiento en
  showScreen (dateHtml, L.fixtureAt) sí son recuperables.
- La bandera ondeante del original NO se implementó (sin assets); valorar si aporta.

### Panel de tácticas — "parece un formulario web"
- Los sliders de presión/mentalidad son nativos y planos: necesitan acabado de juego
  (track navy inset, thumb metálico). Los seg-buttons de estilo son amarillos planos
  horribles: pasar al lenguaje navy/oro del resto del juego.
- El campo verde chillón desentona con la paleta — revisar tonalidad.
- Predefinidas: YA están en modal (botón "Tácticas predef." abre modal con la rejilla
  de minicampos, acción tac-presets en app.js) — verificar que la rejilla se ve bien
  en el modal y que al elegir sistema el modal se cierra.
- Restricción dura del usuario: en tácticas todo menos la tabla de jugadores debe ser
  FIJO y visible de golpe — un solo scroll (el de la tabla). Comprimir pitch/controles
  hasta conseguirlo y verificarlo midiendo.

### Notas de operación
- auto_devin sigue en i18n en paralelo — este rediseño es iterativo/visual, mejor en
  sesión en vivo con el usuario y sus capturas, no delegarlo entero.
- Vite se cuelga a menudo bajo la cosecha; reiniciar con npx vite --port 5196 --strictPort.


## CERRADO (sesión 2026-12-10): cabeceras de pantalla + panel de tácticas + botón Volver

Verificación: las cinco pantallas de la familia y tácticas miden scrollPantalla=0 y
scrollLateral=0 (probe _probe-scrolls.mjs / _probe-visual.mjs). Hecho:
- Cabecera compacta de 78px con el lenguaje del escritorio en composición propia:
  medallón con escudo cabalgando, barra navy principal con título oro + chip de
  temporada, barra secundaria con fecha en itálica y competición · semana. Markup en
  index.html (.scr__medal/.scr__idbars/.scr__bar-main/.scr__bar-sub), relleno en
  showScreen (dateHtml + semana vía L.eventAt).
- BUG RAÍZ cazado: la clase .seg colisionaba entre el control segmentado y la raíz
  de la pantalla de seguros (grid 1fr 320px se aplicaba a los botones de estilo y los
  desbordaba — era la causa del scroll lateral de tácticas). Seguros renombrado a .segr.
- Tácticas: lateral fijo sin scroll (campo oscuro con sombra interior, sliders con
  pista navy hundida + relleno oro --v cableado por JS y thumb de metal radial,
  seg navy/oro en una fila, notas compactas). Todo visible de golpe salvo la tabla.
- Predefinidas en modal (tac-presets) que se cierra al elegir sistema; el pie de
  modal ya no dice 'Volver al menú principal' en todos los modales sino 'Cerrar'.
- Botón Volver: cápsula navy con filete oro y esquinas asimétricas (.scr__back).
- Ideas de pulido futuro si el usuario pide más: botones de acción de tácticas
  (btn/btn--go) al lenguaje navy metálico del escritorio; valorar oscurecer un
  punto más la hierba; minicampos con la misma hierba nueva.

## Europa en dos pisos (sesión 2026-12-10): Champions League + Copa de la UEFA

Implementado y verificado en vivo con el Madrid 2000/01 (rank 1 de fuerza → ucl,
cups: copa+ucl vivas y uefa apagada, 13 eventos por competición):

- **Regla de mérito** (league.js userEuroComp): ranking por fuerza dentro de la
  liga (derivada de medias reales) — top 4 Champions, 5-6 UEFA, resto sin Europa.
  Casa con las zonas que la clasificación ya pintaba (1-4 ucl / 5-6 uefa).
  Si falta competitions.ucl (datos viejos) cae a 1-6 UEFA.
- **Bolsa europea partida** (packboot deriveUefa): mitad fuerte Champions, mitad
  floja UEFA; tiers 0-4 re-repartidos por cuantil DENTRO de cada piso porque el
  motor filtra por tier exacto por ronda. Campo `euro` en cada uefaTeam.
- **Config**: ucl clona el andamiaje de uefa (mismas semanas — el usuario solo
  juega una) con premio ×1.8. Naming por época: Copa de la UEFA pasa a Europa
  League en 2009/10+ (packboot al aplicar payload).
- **Motor parametrizado**: cups del estado y buildEvents iteran las comps de
  D.competitions dinámicamente; sorteos filtran por piso; guardas para saves
  viejos sin la copa nueva. data.js de emergencia coherente (ucl + euro marks).
- **UI**: tarjetas de copas en clasificación solo muestran las que el club
  disputa (filtro alive/champion/ties); chips de zona con nombre de época;
  comp-tag--ucl dorado. Noticias de inicio parametrizadas por competición.
- Harness smoke-copa.mjs actualizado: valida el reparto de pisos y juega la
  copa europea que corresponda al club (euroComp dinámico).

PENDIENTE de este ladrillo:
- La clasificación europea de la TEMPORADA SIGUIENTE no depende aún de tu
  posición final: al pasar de temporada habría que reevaluar el mérito por
  puesto real (ahora se evalúa por fuerza al crear el estado).
- Trofeo de Champions reutiliza el asset de UEFA — merece asset propio.
- i18n de las cadenas nuevas (auto_devin las recogerá en su ronda).
- La Champions real tenía fase de grupos; el knockout simple se mantiene por
  ahora (mismo formato que la UEFA del juego, espíritu PCF).

## Modal de predefinidas persistente + 3-2-4-1 (sesión 2026-12-10)

- El modal de tácticas predefinidas YA NO se cierra al elegir: la carta se marca
  en oro al instante (tac-presets(true) recompone sin sonido) y el usuario cierra
  cuando ha comparado. Antes se cerraba sin feedback y parecía no aplicar nada.
- Cada sistema lleva una explicación honesta de su forma y lectura táctica
  (FORMATION_INFO en app.js, vía t() para i18n). Regla del proyecto: si cambian
  las coordenadas de una formación, su explicación debe seguir siendo verdad.
- Nueva formación 3-2-4-1 en data.js: tres centrales, doble pivote, línea de
  cuatro mediapuntas y un nueve. 12 sistemas en total.
- Verificado en vivo: forma 3-2-4-1 con 11 slots, modal persistente, carta
  marcada, 12 descripciones renderizadas.

## REGRESIÓN URGENTE — menú principal y base de datos estirados (2026-12-10 noche)

Síntoma del usuario (confirmado con capturas): el launcher (menú principal) y
la base de datos salen estirados, sin respetar anchos, contenido cortado por
abajo. **Liga Manager NO lo sufre** — dentro del juego todo correcto. El
usuario confirma que es RECIENTE ("antes no pasaba"): es una regresión de
los últimos commits, NO un problema de su ventana. Descartada la teoría del
modo fluido como causa raíz (aunque el umbral de 1100→760px se corrigió en
e997d04 y conviene conservarlo, no era esto).

Pistas para la investigación (próxima sesión, hacer bisect):
1. Reproducir con `node tools/_probe-fluido.mjs` (creado esta sesión) o
   verify-marco a la ventana del usuario y comparar commits.
2. Sospechosos: los dos commits de auto_devin de i18n (a873c15, 098042a,
   9-dic noche) que tocaron i18n.js/index.html — el usuario lo notó después.
   También hay cambios SIN COMMITEAR de auto_devin en index.html e i18n.js
   en el working tree (ojo: no son míos, no pisarlos).
3. Revisar si alguna regla CSS de launcher/db se perdió o alguna clase
   colisiona (precedente: bug .seg tácticas/seguros, 10-dic).
4. La captura de referencia correcta: artifacts/visual/marco-launcher-1920.png
   (así debe verse); la rota: artifacts/visual/fluido-launcher.png.


## RESUELTO (2026-12-10, sesión siguiente) — regresión launcher/base de datos

Causa raíz: `8c632ea` "Launcher panorámico fluido" (9-dic tarde) — prueba de
concepto commiteada PENDIENTE DE VALIDACIÓN que hacía crecer el ancho del
launcher con la proporción de la ventana (--lp-w). El usuario la rechazó:
"estirado, no respeta los anchos, antes no pasaba". Revertida quirúrgicamente
en el commit de hoy (marco fijo 1440×900, bandas de estadio). Verificado en
vivo a 1920×1080 y 1024×482, launcher y base de datos correctos.

OJO pendientes:
- `tools/visual/smoke-panoramica.mjs` verificaba la feature revertida: ya no
  aplica (borrarlo o archivarlo cuando alguien lo toque).
- En el working tree quedan cambios SIN COMMITEAR de la lateral de alineación
  (compresión + `overflow-y:auto` en `.ali__side`) — no son de esta sesión,
  probablemente de auto_devin. CUIDADO: ese overflow-y:auto reintroduce
  scroll en la lateral, contra la regla del usuario de scroll único. Antes
  de commitearlos quien sea debería verificar que no violan esa regla.
- La corrección del umbral fluido (1100→760px, commit e997d04) se CONSERVA:
  era correcta independientemente (el modo móvil no debe secuestrar
  escritorios medianos).

## Relevo 2026-12-10 (mañana II) — EMPLEADOS F1 ENTREGADO

**Commit `18387da` (push hecho)**: sistema de empleados F1 completo y
verificado e2e (smoke-staff.mjs) — los 9 roles son personas con talento,
especialidad, salario de era y jubilación; pantalla por departamentos con
fichas, despido con indemnización y mercado de 3 candidatos; tira del
escritorio con nombres reales; botones de comprar niveles eliminados.
Estado exacto y deuda conocida en docs/EMPLEADOS-PLAN.md (sección Estado).

**Cosecha de fotos**: relanzada tras morir de madrugada; los 4 shards en el
tramo final (~95-98%) y el vigilante republica_media.py vivo de nuevo — las
fotos fluyen solas a public/media. Cuando los shards mueran del todo,
última pasada manual de export_player_photos.py y apagar el vigilante si
se quiere.

**Sin tocar**: `nul` y los tools/_probe-*.mjs sueltos son del flujo de
depuración — borrables cuando alguien limpie. smoke-panoramica.mjs sigue
verificando la feature revertida (borrar al tocarlo).

## Relevo 2026-12-10 (tarde) — PIZARRA TÁCTICA 2D — HECHO (d0a82aa, ver cabecera tarde VI)

**El usuario ha descargado `C:/Users/jquin/Downloads/pizarra_t_ctica_simulador_2d.html`
(98 KB, HTML autocontenido, bajado el 10-12 a las 15:21) y pide INCORPORARLO
A TÁCTICAS.** Es la primera tarea de la próxima sesión: leer el archivo,
entender qué simulador/pizarra 2D trae y fusionarlo con la pestaña Pizarra
del manager (public/js/app.js — la táctica ya tiene pizarra/avanzadas con
vectores, ver smoke-tactica.mjs). Decidir con criterio: si es una simulación
de jugada animada puede vivir en la pestaña «Simulación de jugada» de
tácticas avanzadas. Verificar en vivo tras integrar.

Ya hecho hoy: Empleados F1 completo (18387da), fix modal predefinidas +
palmarés (6093ffe). Cosecha de fotos: shards vivos, vigilante republicando
solo; cuando mueran, última pasada de export_player_photos.py.

## Relevo 2026-12-11 (tarde) — LÍNEA DE TÁCTICA: cola del usuario CERRADA en gran parte

La cola del usuario (`f95f62b`: a) paridad visual, b) planes/carriles, c) flechas
en el partido real) quedó ejecutada en colaboración auto_devin + sesión interactiva:

**HECHO y verificado** (commits `0a26d0e`, `a7ebbd6`, `8231a5f`, todo pusheado):
- **(b) Planes A/B/C completos**: tres identidades con nombre (Base / Contra /
  Asedio) — cada una guarda formación, estilo, presión, mentalidad y el estado
  avanzado entero (dibujo, flechas, carriles, marcajes). Conmutables de un clic
  desde la cabecera de tácticas Y desde la barra del simulador — en vivo sobre
  la marcha, porque el simulador lee el estado vivo. `switchPlan()` en league.js;
  autoPick solo cuando el plan no tiene XI archivado o este quedó
  inválido (vendidos/cesados). RESUELTO después: el XI manual ES parte de
  la identidad del plan — se archiva al salir y se restaura al volver
  (validado: casillas de la formación, sin duplicados, ids en plantilla).
  Verificado en vivo: edición en A sobrevive al ir y volver, B recuerda
  el suyo. La clave 'Plan {plan} al mando' ya estaba en i18n.
- **(b) Carriles**: YA EXISTÍAN completos (clic en carril, iluminación, efecto
  en pase ~0.32 y tiro ~0.08, con los tres encendidos no hay preferente). El
  inventario original de la cola era impreciso en este punto.
- **(a) Paridad visual** (la mayor parte, por auto_devin en `a7ebbd6`): estela
  cónica del balón, guías de flechas, marcador TV, crónica coloreada, cartel de
  gol, 14 roles inferidos de params con icono/badge/leyenda y desgaste físico
  por rol, carriles iluminados en simulación, boardbar compactada.
- **Tarjeta de inspección de chapa** (sesión interactiva): clic corto con la
  herramienta mover → tarjeta en canvas con nombre, rol inferido, media, forma
  y barras de atributos clave del puesto. Verificado en vivo: sel engancha,
  tarjeta pinta, 0 errores JS. ROLE_NAMES ya existía — no duplicar.
- i18n: +46 claves por auto_devin en los 7 idiomas; smoke-tactica.mjs ampliado
  y verde según su commit.

**DEUDA de la cola (lo que queda)**:
1. **(c) Flechas en el partido real — visibilidad**: ya influyen vía
   tacticalReport/tacsim, pero NO es visible para el usuario cuánto pesan en
   los partidos de liga. Encargo original: primero inventario honesto del
   efecto actual, hacerlo visible, y solo entonces amplificar.
2. Piezas del original aún no portadas (descendente de valor): barra lateral
   de plantilla con roles SELECCIONABLES (hoy el rol es inferencia fija, no
   elección del míster — decisión de diseño a tomar: ¿roles como instrucción
   manual?), panel de sinergias del segundo entrenador, barras de balance
   táctico (Equilibrio/Capacidad/Cohesión %), indicador de bloque medio %,
   tira inferior de stats en vivo (posesión/tiros/ocasiones).
3. smoke-tactica.mjs: conviene re-correrlo tras cualquier retoque — es la
   red de esta zona.

**Coordinación**: esta línea estuvo compartida en paralelo sin pisarnos —
auto_devin recogió cambios del árbol de trabajo en su commit de paridad.
Funcionó, pero ojo: quien trabaje en táctica mire `git log` reciente antes
de escribir, porque la zona está caliente.

## Relevo 2026-12-11 (tarde II) — TRASPLANTE TOTAL DE TÁCTICAS: la página original del usuario

**ORDEN EXPLÍCITA DEL USUARIO**: «QUIERO TODO COMO ESTABA en la pagina.
cambia todo tacticas por eso» — la pantalla de Tácticas entera debe SER
`Downloads/pizarra_t_ctica_simulador_2d.html`, no una paridad pieza a pieza.
La línea de paridad anterior (planes/roles/tarjeta) queda superada por esta
orden: si el trasplante se completa, tacsim.js y las pestañas de avanzadas
actuales desaparecen o quedan detrás.

**Plan de trasplante acordado (4 pasos)**:
1. ✅ HECHO — incrustar la página completa: `public/tacpro.html` es copia
   exacta del original, servida por el propio vite. Verificado standalone:
   canvas, 18 botones, panel renderizando, 0 errores JS.
2. ✅ HECHO — offline-izada: `public/vendor/tailwind-play.js` (407 KB) es el
   runtime Play CDN vendorizado; tacpro.html lo referencia local. Verificado
   con la red al CDN bloqueada: cero peticiones externas de tailwind y el
   panel pinta igual. Google Fonts sigue CDN — el proyecto YA depende de él
   en index.html, práctica aceptada.
3. 🔶 EN CURSO (LA OBRA) — el puente de datos y el montaje. a) y b)
   HECHOS y verificados 2026-12-11 (tarde X, ver el bloque al final del
   archivo); queda c) — la persistencia de vuelta con la migración al
   modelo rico ya aceptada.
   a) ✅ HECHO — Montaje: sustituir la pantalla tacticas() de app.js por un marco que
      incruste tacpro.html en iframe same-origin (acceso JS total al window
      del iframe — NO hace falta postMessage). Mantener el botón Volver y
      la cabecera del manager fuera o integrarlos con criterio.
   b) ✅ HECHO — Datos reales: el mock vive en el JS de la página — plantilla mock
      (Cañizares/Salgado/… con num/nombre/pos/rol/media/stats) y rival mock
      (At. Capital 4-3-3). El puente debe, tras cargar el iframe: reemplazar
      la plantilla por el XI real del usuario (S.squad/S.xi con params y
      medias reales), el rival por el próximo rival del calendario con su
      formación, y reconstruir el sidebar. El state de la página vive en
      `state` global del iframe; funciones clave exportadas en su window:
      renderSquadUI, applyPresetFormation, switchTacticSlot, selectPlayer.
   c) Persistencia de vuelta: lo que el usuario dibuje en la página (planes,
      flechas, presión, carriles, roles) debe volcar al estado real de
      táctica que el motor de partido consume — o directamente hacer que el
      motor lea el estado de la página si el mapeo es más honesto. DECISIÓN
      PENDIENTE importante: el modelo de la página (roles editables + planes
      con slots completos + simposiciones) es MÁS RICO que tactics.advanced
      actual — valorar migrar el modelo de verdad al de la página en vez de
      traducir al viejo.
   d) i18n: la página viene en español fijo — deuda aceptada por el usuario
      al pedirla tal cual. Traducirla a los 7 idiomas es trabajo aparte y
      posterior (documentar al cerrar).
4. ⬜ PENDIENTE — verificación: harness e2e (partida real → tácticas → la
   página con TU once y TU rival → editar → persistir → partido gobernado).
   Reciclar la navegación de smoke-tactica.mjs; las aserciones viejas de
   tacsim dejan de aplicar donde colisionen.

**OJO al puente**: la página llama a funciones globales desde onclick inline
(`selectPlayer`, `changePlayerRole`…) — todo vive en el window del iframe y
es sobreescribible/enganchable desde fuera tras la carga. El reloj RAF de la
simulación corre siempre: valorar pausarlo cuando la pantalla no está visible.

**Estado del repo al cierre de tarde II**: tacpro.html + vendor commiteados.
(Superado en tarde X: la integración 3a/3b ya está hecha — ver el bloque
final del archivo.)

## Relevo 2026-12-11 (tarde III) — queja del usuario: panorámica desbordada

**Queja exacta**: «en base de datos y las opciones antes del manager
volviste a ponerlas panoramicas». El usuario NO quiere la composición
panorámica fuera del launcher (o quizá en ningún sitio — confirmar al
arreglar mirando el launcher también).

**Diagnóstico exacto** (sin tocar nada aún):
- `fitStage()` en app.js:66 fija `--lp-w = max(1440, 900·aspect)` en el
  :root INCONDICIONALMENTE, y la regla `.stage` (styles.css:1891) usa
  `width: var(--lp-w, var(--stage-w))` para TODAS las pantallas — el
  lienzo compartido crece panorámico en base de datos, opciones, manager,
  todo. El commit 11890af se diseñó «para el launcher» pero la mecánica
  es global: el ancho sobrante llega a todas partes aunque el interior
  no lo use.
- Historia: primera época revertida por estirar tarjetas (d774885);
  segunda época fluida sin estirar (11890af) — pero con fuga de ámbito.

**Arreglo propuesto (hacerlo en la próxima sesión, con verificación
visual antes/después en launcher + base de datos + opciones + manager)**:
acotar el ancho fluido al launcher: que `--lp-w` solo aplique cuando la
pantalla activa es el launcher (clase en .stage según pantalla, o fitStage
consultando la pantalla viva, o selector :has() del root del launcher).
Resto de pantallas: `width: var(--stage-w)` fijo como antes de 11890af.
OJO: verificar primero cómo quiere el usuario el launcher mismo — su
mensaje puede leerse como rechazo total de la panorámica; en ese caso la
opción es revertir 11890af entero y dejar el diseño fijo en todo.
DECISIÓN DEL USUARIO NECESARIA antes de codificar.

**Aceptada por el usuario** («acepto la consideracion»): en el trasplante
de tácticas, migrar el modelo de verdad HACIA el modelo rico de la página
(roles editables, slots completos) en vez de traducir hacia abajo.

## Relevo 2026-12-11 (tarde X) — TRASPLANTE paso 3a+3b HECHO: la página original ya es la pantalla Tácticas, sembrada con la verdad

**Pieza cerrada y verificada**: la pantalla `tacticas()` del manager es ya la
pizarra original del usuario (`public/tacpro.html`) en un iframe same-origin,
y al cargar se siembra con el once real, los tres planes A/B/C y el próximo
rival real del calendario. El puente es **SOLO IDA** — lo que el míster
dibuje dentro de la página aún NO vuelve al modelo que el partido consume
(eso es el paso 3c, ver abajo).

**Commits de la pieza** (uno solo, tras este relevo): `public/tacpro.html`
(parches [PCF7]), `public/js/app.js`, `public/css/styles.css`,
`public/js/i18n.js`, `tools/visual/smoke-tacpro.mjs`.

**Qué se hizo exactamente**:
- tacpro.html — parches mínimos marcados `[PCF7]`: las const globales del
  mock expuestas en `window.PCFPRO` (`state`, `opponentPlayers`, `ROLES`,
  `FORMATIONS`), los nombres de equipo dinámicos leídos de `state` y los
  nodos de cabecera/marcador con ids propios (`hdr-matchline`,
  `sim-home-name`, `sim-away-name`). El resto de la página queda INTACTA —
  es la del usuario.
- app.js — `tacticas()` nueva: barra con botones a **Alineación** y
  **Tiradores** (lo que la página no cubre: el once y el balón parado
  siguen editándose ahí) + el iframe `/tacpro.html` rellenando el stage
  (`.tacpro-shell`/`.tacpro-frame` en styles.css, sin scroll doble).
  `seedTacPro(win)` tras mountTacSim (~l.816) y `mountTacPro()` (~l.1064)
  enganchado al `load` del iframe y re-enganchado en los refresh de la
  pantalla. La pizarra clásica queda entera como `tacticasClasica()` —
  NINGUNA UI la invoca ya, pero no se borra hasta el paso 4 (orden del
  propio plan).
- La siembra (seedTacPro): once real en el orden del sistema con
  conversión de coordenadas vertical→horizontal (la rotación del propio
  tacsim), posCode fino por posición en campo, rol inferido reusando
  `PCF.tacsim.roleOf`, stats VE/RE/EN/PA/AG/TI→VEL/RES/DEF/PAS/REG/REM,
  media real y energy=forma. Ids locales 1-11 con mapa de vuelta al id
  real guardado en `win.__pcfRealIds` — LO NECESITARÁ el paso 3c. Los tres
  planes del manager siembran los tres slots de la página (formación,
  posiciones, presión 0..4→0.24..0.72, carriles en el mismo orden, flechas
  de `runs.attack` traducidas con tipo inferido). Rival real: el próximo
  del calendario vía `simMeta()`/`simOppPlayers()` con ids 101-111
  conservados (la simulación los referencia fijos: portero 101), estrella
  marcada. Cabecera «Jornada N · Casa vs Fuera», marcador TV y crónica
  inicial del informe rival con los nombres reales. Sidebar reconstruido
  con renderSquadUI. El desplegable de formación se sincroniza con la real
  (si es ajena a los presets de la página se añade como opción
  deshabilitada que la nombra — honestidad).

**Bug encontrado y corregido** (documentado en el código): recién insertado
el iframe, `contentDocument` es el documento inicial vacío (about:blank) —
con readyState 'complete' — ANTES de navegar a tacpro.html. Sembrar en
cuanto «complete» era sembrar el vacío. La vía cierta es el evento `load`
del iframe + re-siembra idempotente si `PCFPRO` ya existe.

**Verificación** — `node tools/visual/smoke-tacpro.mjs` EN VERDE (0 errores
JS, 0 recursos rotos, 0 fallos): control negativo standalone con el mock
intacto; arranque Málaga→Real Madrid; marco (iframe, botones, Volver);
verdad del manager vs página sembrada (los once nombres reales con medias,
realIds con qids verdaderos, sin ningún nombre del mock ajeno — OJO:
Salgado NO vale de control porque es del Madrid real de casualidad);
slots/planes sembrados (Rombo 0.48, 4-4-2 0.36, 4-3-3 0.72); rival real
del calendario (Real Obiedo con sus nombres del pack); modo simulación
vivo (minuto avanza, canvas pintando, 11 tokens); ida y vuelta a
Tiradores; Volver destruye el iframe. npm test 18/18, npm run build ok.
OJO del harness: «Failed to load resource» no trae URL en el texto — los
recursos rotos se vigilan por listener de respuestas con URL exacta; el
único 404 conocido es /favicon.ico, ruido preexistente de vite en TODO el
proyecto (no hay favicon en public/), ajeno a esta pieza.

**Limitaciones honestas de la pieza (leer antes de seguir)**:
- SOLO IDA: la edición dentro de la página es EFÍMERA — cada refresh
  rehace el iframe y la siembra la pisa. Y al revés: como la pantalla
  clásica ya no es alcanzable, NADA edita `tactics.advanced` en esta
  pieza — el partido sigue consumiendo los últimos valores guardados
  (sliders/flechas/carriles tal como quedaron). La formación y el once
  SÍ se siguen editando con pleno efecto en Alineación, y los tiradores
  en Tiradores. Es el estado previsto del plan entre 3b y 3c, pero hay
  que decirlo entero: quien dibuje flechas en la página las pierde al
  salir, y quien quiera tocar la táctica que el partido consume hoy no
  puede. 3c es la siguiente pieza por eso.
- Semillas de laboratorio declaradas en código: `defensePos` se sintetiza
  repliegue proporcional (el modelo no guarda posiciones defensivas);
  los huecos del once se rellenan con suplentes (la página exige 11
  fichas); el marcaje individual NO se siembra (su objetivo solo existe
  en partido); `energy` es la forma, no el físico.
- i18n: la página es español-fija (deuda aceptada). La única cadena
  NUEVA del manager (aviso de control negativo sin partida) sí va en
  los 7 idiomas en i18n.js.
- RAF: no hace falta pausa — el iframe solo vive con la pantalla abierta
  y se destruye al cerrarla o repintarla; documentado en el código.

**Smokes viejos**: `smoke-tactica.mjs`, `smoke-tactica-real.mjs` y la parte
táctica de `smoke-i18n-tactica.mjs` ROMPERÁN donde aserten sobre la
pantalla vieja (pestañas General/Ataque/…, tacsim, planes de cabecera) —
es lo esperado por el propio plan (paso 4) y NO son criterio de esta
pieza. No se han corrido. OJO: el motor de partido no ha cambiado nada —
lo que rompe es la vía UI por la que esos harnesses editaban la táctica.

**Lo que queda, en orden**:
1. **Paso 3c — LA PIEZA GRANDE**: persistencia de vuelta. Lo que el míster
   dibuje en la página (posiciones, flechas, presión, carriles, roles,
   planes) debe volcar al estado real — y la decisión YA ACEPTADA por el
   usuario es migrar el modelo de verdad HACIA el modelo rico de la página
   (roles editables por jugador, posiciones ataque/defensa separadas,
   slots completos). Antes de tocar el motor: leer cómo tacticalReport()
   consume tactics.advanced y escribir el diseño del puente en un
   documento (docs/) — el mapa `win.__pcfRealIds` y la estructura de
   slots de la página son el punto de partida. Mejor no empezarla que
   dejarla a medias.
2. Paso 4 — verificación completa del trasplante (editar → persistir →
   partido gobernado) y retirada de `tacticasClasica()`/tacsim.js cuando
   ya no haga falta nada de ellos. OJO: `PCF.tacsim.roleOf` lo usa el
   puente para inferir roles — si tacsim.js se retira, esa pieza hay que
   quedársela.
3. La pregunta de la cohesión cosmética del informe (¿entra en el modelo
   o deja de presentarse como coste?) SIGUE SIN RESPUESTA del usuario —
   no decidirla en sesión.

## Relevo 2026-12-11 (tarde XI) — TRASPLANTE paso 3c SLICE 1 HECHO: la pizarra ya persiste de ida y vuelta

Commit pendiente en esta misma tanda (mirar `git log`). Diseño completo en
**docs/TACTICA-TRASPLANTE-3C.md** — leerlo antes de tocar nada de esto; el
slice 1 implementado es solo su primera pieza.

**Qué se hizo (slice 1: persistencia sin tocar el motor de partido)**:
- Nuevo bloque `tactics.pro` (v1) en el save: por cada uno de los 3 slots de
  la página se vuelcan `formation`, `attackPos[11]`, `defensePos[11]`,
  `pressureLineX`, `attackLanes[3]` y `arrows` (por SLOT de sistema, con
  tipo arrow_run/cut/back/mark y objetivo de marcaje); los roles se guardan
  por ID REAL del jugador (`win.__pcfRealIds` de vuelta), incluso los de
  jugadores que no salen en el once (merge con los roles dormidos).
- Vuelco por digest: un vigilante de ~500 ms mientras la pantalla está
  abierta compara el estado relevante de la página y solo escribe si algo
  cambió de verdad; flush explícito antes de destruir el iframe (refresh,
  cambio de pantalla, cierre) y antes de grabar. Mirar la pizarra no
  ensucia la partida; editarla sí (es progreso real).
- Re-siembra con prioridad `tactics.pro` cuando existe y cuadra (v1, 3
  slots, misma firma de formación): cerrar Tácticas y volver a abrirla
  muestra EXACTAMENTE el dibujo que el míster dejó — la regla de oro de la
  pieza. Sin `pro` (save viejo o carrera nueva) se siembra como en 3b.
- `tactics.activePlan` se sincroniza con el slot activo de la página en
  cada vuelco (los planes A/B/C viven dentro de la página ahora).
- Regla de coherencia estructural (diseño §4.5): si la formación viva del
  once cambia en Alineación, al reabrir la pizarra solo el plan ACTIVO
  re-deriva sus posiciones del esquema nuevo (conservando flechas,
  presión y carriles) y `formSig` se actualiza; los planes no activos no
  se tocan.
- BUGFIX colateral serio: las carreras nuevas nacían «sucias» desde la
  feature de planes — `newState()` fijaba la huella de referencia ANTES
  de que `normalizeTactics()` creara los planes A/B/C, así que
  `unsavedProgress()` devolvía true desde el arranque y salir al launcher
  pedía confirmación sin motivo. Ahora `newState()` normaliza antes de
  fijar la huella (en league.js, un cambio de 3 líneas + comentario).
  Esto repara de paso `smoke-grabacion.mjs`, que ya exigía arranque
  limpio y estaba roto en silencio por esto.

**Verificación (todo en verde en esta tanda)**:
- `node tools/visual/smoke-tacpro.mjs` — ampliado con la sección 3c:
  edición REAL con ratón dentro del iframe (arrastrar chapa del slot 5,
  trazar flecha arrow_run desde el slot 7, adelantar presión, apagar un
  carril, cambiar un rol, conmutar al plan C) → el vuelco llega exacto a
  `tactics.pro`; regla de oro tras salir a Tiradores y volver; y ciclo
  completo grabar → recargar página → «manager → Cargar liga» → reabrir:
  el dibujo sobrevive byte a byte. Controles neutros: ni arrancar ni
  mirar la pizarra ensucian. Coherencia estructural: cambio de formación
  a 4-4-2 en Alineación re-deriva el plan activo y preserva el resto y
  el dibujo del plan no activo.
- `node tools/visual/smoke-grabacion.mjs` — verde entero (es la red de
  regresión del bugfix de la huella).
- `npm test` 18/18 · `npm run build` ok.

**Limitaciones honestas del slice (hay que decirlas enteras)**:
- **El motor de partido NO ha cambiado**: `tacticalReport()` sigue
  consumiendo `tactics.advanced` exactamente como antes. `tactics.pro`
  persiste el dibujo pero TODAVÍA no gobierna el partido — es la mitad
  del camino de 3c. Quien dibuje una flecha nueva en la pizarra la verá
  persistir, pero el partido seguirá respondiendo a las flechas VIEJAS
  de `advanced` (que ya no se pueden editar desde ninguna UI).
- El portero (local id 0 en la página) tampoco es editable en este
  modelo — igual que en el viejo.
- Saves vivos: migración perezosa — la primera vez que se abre la pizarra
  con un save antiguo se siembra como en 3b y el primer vuelco crea el
  bloque `pro`. Nunca se rompe nada por no tenerlo.

**Lo que queda, en orden**:
1. **Paso 3c slice 2 — el motor lee el modelo rico**: migrar
   `tacticalReport()` para consumir `tactics.pro` siguiendo
   docs/TACTICA-TRASPLANTE-3C.md §5 (posiciones ataque/defensa separadas,
   flechas tipadas por slot, presión real, carriles, roles por jugador).
   OBLIGATORIO antes de tocar nada: releer docs/TACTICA-PARIDAD.md §§7-8
   (coeficientes y equilibrio medido con mide-tactica-real.mjs — el
   reajuste c3 dejó las flechas como canal principal con canales de
   presión/marcaje/caos y clamps medidos; NO improvisar coeficientes).
   Verificación causal con semilla como smoke-tactica-real/mide-tactica-real
   ANTES de retirar nada. Decidir y documentar qué pasa con los canales
   viejos que el modelo rico no cubre (width/compact/focus/ball): el
   diseño ya propone criterio — releer §5.3 antes de implementar.
2. Paso 4 — retirada de `tacticasClasica()`/tacsim.js cuando el slice 2
   esté verificado. OJO: `PCF.tacsim.roleOf` lo usa el puente para
   inferir roles iniciales — si tacsim.js se retira, esa pieza hay que
   quedársela (moverla o copiarla).
3. La pregunta de la cohesión cosmética del informe (¿entra en el modelo
   o deja de presentarse como coste?) SIGUE SIN RESPUESTA del usuario —
   no decidirla en sesión.

## Relevo 2026-12-11 (tarde XII) — TRASPLANTE paso 3c SLICE 2 HECHO: el motor de partido ya lee el modelo rico

Commit en esta misma tanda (mirar `git log`). Diseño completo y calibraciones
en **docs/TACTICA-TRASPLANTE-3C.md §7** — es la referencia obligada para
tocar el informe táctico a partir de ahora.

**Qué se hizo (slice 2: migración del consumo, la pieza que cierra el
sentido del trasplante)**:
- `proAdvancedView()` nuevo en league.js: lee el slot ACTIVO de
  `tactics.pro` y lo traduce a una vista con la misma forma semántica que
  el viejo `advanced`. `tacticalReport()` arranca con
  `proAdvancedView() || advanced()` — **ni un coeficiente ni un clamp de
  la agregación medida en c2/c3 se ha tocado**: la paridad es estructural
  por construcción. Fallback honesto intacto para saves sin pro.
- Traducción canal a canal (todo en §7.2 del diseño): flechas tipadas por
  slot → vectores con la rotación inversa exacta de la siembra (run/cut a
  ataque desde attackPos, back a defensa desde defensePos); arrow_mark →
  marcaje individual (modo 2); pressureLineX continuo → pressing anclado
  clavado en los extremos y el neutro del viejo ball (0.48≡bf1, 0.24≡bf0,
  0.72≡bf3); width/compact/line derivados de la geometría medida contra
  la forma de la propia formación del plan (el dibujo recién sembrado es
  EXACTAMENTE neutro — verificado); carriles → focus como siempre.
- `tactics.pressure` raíz se sincroniza en el vuelco (dumpTacPro) con la
  inversa exacta de la siembra: la línea de presión de la pizarra ES el
  slider ahora — sin el sync, tarjetas/desgaste base/fuerza seguirían
  leyendo un canal congelado invisible y mentiroso.
- Decisiones documentadas con números: una flecha por jugador (desmarque/
  repliegue/marcaje compiten — el caos máximo baja, el marcaje tiene
  coste de oportunidad real); magnitudes sin clamp de escritura (alargar
  más allá del útil solo compra caos, autolímite c2); run/cut sin
  diferenciación de efecto (emergente por geometría); ball{} muere
  absorbido; style/mentality congelados como deuda marginal documentada
  (su absorción sería amplificación no medida — prohibida por c2).

**Verificación (todo en verde en esta tanda)**:
- Sonda: dibujo sembrado sin tocar → informe EXACTAMENTE neutro (la
  migración no regala ni quita nada por sí misma).
- `node tools/visual/smoke-tactica-real.mjs` adaptado a la vía pro —
  VERDE entero: control negativo 30/30 sin teatro, fallback advanced en
  save sin pro, precedencia pro con advanced contradictorio, cirugía
  directa sobre tactics.pro, barrido de 1500 semillas, partido real con
  gol de amplitud firmado (Valdés 36') + repliegue con actor correcto
  (Movilla 72'), informe factual al 90', persistencia grabar/recargar/
  cargar, save sin metadatos transitorios.
- `node tools/visual/mide-tactica-real.mjs` adaptado a brazos pro (N=1000,
  0 fallos de coherencia, ratio≈atkMul validado): moderado atkMul 1.063
  (c3: 1.064) con +0.160 goles z=2.2; extremo 1.122 (c3: 1.127) con
  +0.283 z=3.9; muro 0.944/0.897 con firma defensiva 7.1%; coste de forma
  EXACTAMENTE el teórico en los cuatro brazos. Tabla completa y lectura
  de paridad en TACTICA-TRASPLANTE-3C.md §7.3 — conclusiones: el efecto
  ofensivo se reproduce al decimal (sin amplificación ni rebaja); el
  extremo/muro defienden algo menos por la restricción honesta de una
  flecha por jugador; el muro coherente del modelo rico desgasta mucho
  menos que el viejo incoherente (mejor modelo, efecto defensivo MENOR —
  no amplificación).
- Integración real compuesta (sonda tools/_probe-e2e-pro.mjs): edición en
  la página → vuelco → presión raíz sincronizada (4), informe gobernado
  por el dibujo (atkMul 1.046 con dos desmarques y presión alta).
- `node tools/visual/smoke-tacpro.mjs` VERDE íntegro (la pizarra no
  cambia en este slice), `node tools/visual/smoke-grabacion.mjs` VERDE
  íntegro, npm test 18/18, npm run build ok.

**Limitaciones honestas del slice (hay que decirlas enteras)**:
- Los roles editables por jugador se persisten pero NO entran al informe
  — son slice 3 con medición propia; hoy son cosméticos en el partido.
- La migración perezosa sigue siendo la vía: saves sin pro viven en el
  modelo viejo completo (sliders incluidos, congelados pero efectivos)
  hasta que abren la pizarra una vez. Coherente pero divergente — se
  cierra con el paso 4.
- La siembra fallback solo traduce runs.attack del modelo viejo (los
  repliegues de la era tacsim no sobreviven al primer dibujo — pérdida
  documentada ya en slice 1, marginal).
- smoke-tactica.mjs y smoke-i18n-tactica.mjs siguen rotos donde aserten
  sobre la pantalla vieja — esperado desde 3b, no son criterio.

**Lo que queda, en orden**:
1. **Paso 3c slice 3 — los roles entran al informe**: el rol elegido por
   jugador modula desgaste (staminaDrain del catálogo de la página) y
   afinidad posicional. Con medición propia (brazo adicional o sonda
   específica) y sin tocar lo medido. Decidir también aquí el destino
   final de style/mentality (§7.2.7 del diseño). OJO: leer antes
   TACTICA-TRASPLANTE-3C.md §7.4 y la cola residual de TACTICA-PARIDAD §4
   (sinergias del segundo entrenador, afinidad coloreada).
2. **Paso 4 — retirada**: tacticasClasica/tacsim.js/advanced mueren cuando
   el slice 3 esté verificado — exige decidir la migración forzosa de
   saves vivos o convivencia documentada. OJO: `PCF.tacsim.roleOf` lo usa
   el puente para inferir roles — conservarlo moviéndolo.
3. La pregunta de la cohesión cosmética del informe SIGUE SIN RESPUESTA
   del usuario — no decidirla en sesión (deuda anotada desde c2).
4. Pendiente de otras líneas: el i18n de la página tacpro (español-fija,
   deuda aceptada del trasplante). La panorámica fluida ya no es pendiente:
   fue revertida en b61de96 (marco fijo en todo el juego).

## Relevo 2026-12-11 (tarde XIII) — TRASPLANTE paso 3c SLICE 3 HECHO: los roles y la afinidad ya juegan el partido real

Commit en esta misma tanda (mirar `git log`). Diseño y resultados completos
en **docs/TACTICA-TRASPLANTE-3C.md §8** (diseño §8.1-8.7 escrito ANTES del
código, verificación §8.8 con todos los números) — referencia obligada para
cualquier cosa que toque roles o afinidad en el motor.

**Qué se hizo (slice 3: la última pieza de contenido del trasplante)**:
- **Desgaste por rol real en el partido**: el staminaDrain del catálogo de
  la página (14 roles portados verbatim a league.js, 0.18-1.32) modula el
  coste de forma individual en afterMatch — SOLO el componente táctico
  (wear·0.85·roleMul), nunca el base fisiológico. Referencia fija absoluta
  ROLE_DRAIN_REF=0.9 sin normalización suma-cero: un equipo de corredores
  paga más de verdad. Rol efectivo = elegido en la pizarra si es válido,
  si no inferido (inferencia portada de tacsim al motor — determinista,
  por demarcación+params; el paso 4 consolidará la de tacsim sobre esta).
- **Afinidad posicional real**: réplica exacta de la curva
  getEffectiveRating de la página medida contra attackPos del slot activo
  (la defensa NO se mide — el repliegue es construcción normal del fútbol).
  La penalización entra en userStrength como merma PERSONAL (med − penalty
  por jugador) — jamás por atkMul/concedeMul: ortogonal al informe por
  construcción. Sin pro nadie paga (no dibujaste, no pagas).
- **style/mentality: decisión cerrada — MUEREN CONGELADOS** (§8.5 del
  diseño, con los argumentos: mentalidad ya vive como altura de bloque en
  la línea de presión y estilo como longitud de flechas; reactivarlos sería
  doble contabilidad).
- Superficie de consulta honesta nueva: proXiRoles() y proXiAffinity()
  exportados; el informe expone roleWearMul medio como metadato
  INFORMATIVO que no entra en ningún multiplicador.
- **Ni un escalar del informe tocado** — paridad estructural intacta,
  verificada al decimal en la regresión.

**Verificación (todo en verde en esta tanda, orden estricto)**:
- Sonda Monte Carlo NUEVA `node tools/visual/mide-roles.mjs` (N=2000, 0
  fallos de coherencia, 0 errores JS): control clavado en −3.500 de coste
  exacto; extra de la inferencia 0.482 = teórico EXACTO; ratio TOD/MAR
  2.10; dispersión individual real (carrileros −4.21 vs marcajes −3.85);
  afinidad real: delantero hundido a zona roja (penalty 14) → −0.142
  goles z=−2.7 con atkMul BIT A BIT idéntico entre brazos (ortogonalidad
  exacta); afinidad cero en las cinco geometrías de regresión (peor
  distancia 0.197 del muro, bajo el umbral). Tabla completa en §8.8.
- Lección de diseño documentada en §8.8: el arrastre lateral NO es prueba
  limpia de ortogonalidad (contamina width — la posición es a la vez input
  geométrico y de afinidad); la prueba honesta es arrastre en profundidad
  pura con flecha relativa preservada.
- Regresión: smoke-tactica-real VERDE íntegro; mide-tactica-real N=1000
  con multiplicadores AL DECIMAL del slice 2 (moderado 1.0634, extremo
  1.1223, muro 0.9437/0.8973) y costes exactamente el teórico modulado
  por rol; smoke-tacpro VERDE; smoke-grabacion VERDE; npm test 18/18;
  npm run build ok.
- Hallazgo documentado: el once del Málaga promedia mul 0.9475 (el portero
  0.2 tira abajo; los diez de campo ≈1.02 — dentro del ±5% comprometido,
  con distribución individual real).

**Limitaciones honestas del slice (enteras)**:
- roleBonus de keyStats de la página (±2/−3) NO se porta: sería un tercer
  canal sin medición — candidato documentado si el usuario lo pide (§8.7).
- El coste de afinidad actúa solo sobre la media de fuerza del equipo —
  no hay canal individual visible en partido (el jugador mal dibujado no
  falla EL, el equipo rinde menos; honesto pero invisible en la crónica).
- La migración perezosa sigue viva igual que en slice 2 — se cierra en el
  paso 4.
- Los muls medios <1 del banco hacen que el once tipo pague MUY
  ligeramente más forma que antes del slice (≈2% en el campo) — decisión
  consciente documentada con el número, no amplificación oculta.

**Lo que queda, en orden**:
1. **Paso 4 — retirada de tacticasClasica/tacsim/advanced** (el trasplante
   entero queda terminado con esto): exige decidir migración forzosa de
   saves vivos o convivencia documentada. OJO: `PCF.tacsim.roleOf` lo usa
   el puente para roles de página — la inferencia ya vive en league.js
   (proRoleOf/inferRole portadas), hay que mover el acceso del puente y
   app.js antes de borrar tacsim. Los harnesses smoke-tactica.mjs y
   smoke-i18n-tactica.mjs (rotos desde 3b sobre la pantalla vieja) mueren
   con la retirada — borrarlos entonces, no antes. Leer TACTICA-TRASPLANTE-3C.md
   §4 «Slice 4» y §8.7 antes de empezar.
2. La pregunta de la cohesión cosmética del informe SIGUE SIN RESPUESTA
   del usuario — no decidirla en sesión (deuda anotada desde c2).
3. Pendiente de otras líneas: el i18n de la página tacpro (español-fija,
   deuda aceptada del trasplante).

## Relevo 2026-12-11 (noche) — decisión del usuario: LA COHESIÓN SERÁ REAL

Pregunta pendiente desde la tarde VI, respondida por el usuario en persona:
**la cohesión entra de verdad en el modelo del partido** — no se retira del
informe ni se queda cosmética. Juntar piezas coherentes rinde más y las
chapucillas tácticas se pagan. Es trabajo NUEVO a encolar tras la retirada
(paso 4) que auto_devin está ejecutando ahora mismo — no tocar el motor de
informe mientras tanto. Diseño de referencia en TACTICA-PARIDAD.md §7
(«modulando el excedente ofensivo» era la vía sugerida; el implementador
decide el canal exacto midiendo como en c1-c3, nada a ciegas).

Otras decisiones del usuario ya registradas hoy: panorámica en ningún sitio
(b61de96, ejecutada), migración al modelo rico aceptada (ejecutada en 3c),
la página original ES la Tácticas (trasplante 3a-3c commiteado).


## Relevo 2026-12-11 (noche II) — TRASPLANTE 3c CERRADO: paso 4 commiteado

El paso 4 (retirada de tacticasClasica/tacsim/advanced, diseño §9 del doc
del trasplante) queda terminado y verificado: migración forzosa en la
carga (bit-exacta en el universo real, medida en §9.8.1/§9.8.2), un solo
modelo táctico vivo (tactics.pro), API vieja demolida sin referencias
vivas, roles remapeados por clave estable en el verano, harnesses
adaptados (tacpro/grabacion/continuidad) o reescritos (predefinidas
sobre la rejilla de alineación) y los dos rotos de la pantalla vieja
borrados (smoke-tactica.mjs, smoke-i18n-tactica.mjs) con AGENTS.md al
día. Regresión íntegra en verde en el orden mandatado — paridad del
slice 3 reproducida AL DECIMAL con el control migrado de fábrica.

**Lo que queda de la línea de táctica, en orden**:
1. **LA COHESIÓN SERÁ REAL** (decisión del usuario, relevo noche): la
   cohesión entra de verdad en el modelo del partido — juntar piezas
   coherentes rinde más y las chapucillas se pagan. Trabajo NUEVO:
   diseño escrito ANTES del código en doc propio o en el del trasplante,
   canal exacto decidido midiendo como en c1-c3 (la vía sugerida era
   modular el excedente ofensivo; el implementador decide con números,
   nada a ciegas). OJO: hoy cohesion es un número derivado del dibujo
   que solo se muestra en el informe — hay que inventariar dónde se
   calcula y darle canal causal en simMatch con medición Monte Carlo
   (mide-tactica-real es el instrumento) y firma verificable en
   smoke-tactica-real.
2. El i18n de la página tacpro (español-fija, deuda aceptada del
   trasplante) — pieza pequeña, encolable detrás.

Tras cerrar la línea de táctica, el plan general del usuario sigue en
el prompt del bucle: panorámica integrada (revertida una vez — leer
docs/PANORAMICA.md antes de tocar nada), mundo vivo (regla de oro del
juvenil fichado, entre-temporadas con potencial y retiradas), medias
reales FIFA/FC vía SoFIFA (PRIORIDAD ALTA según el propio prompt —
bloque 3; OJO: smoke-2024/2010/sofifa ya verifican medias reales FC/FIFA
en los packs, revisar en ROADMAP qué falta exactamente), harvester de
imágenes terminado (solo republicar si entran jugadores nuevos) y deudas
pequeñas de i18n de personalización.

## Relevo 2026-12-11 (noche II) — SESIÓN INTERACTIVA EN TÁCTICAS: rediseño de las dos capas

El usuario en persona pide cuatro cosas (sesión interactiva, territorio
reclamado: tacticas/alineacion en app.js, tacpro.html, styles táctica):
1. SIN SCROLL en tácticas — que no parezca una web sino un juego.
2. DOS NIVELES: lo actual (página pro) pasa a ser la pestaña «Avanzadas»;
   nivel normal nuevo: mover el esquema simple, guardar esquemas, tácticas
   predefinidas, presión y «lo típico».
3. «Partido en vivo 2D» → se reencuadra como SIMULADOR DE TÁCTICAS.
4. Más minimalista y claro a la vista SIN perder opciones.

Notas de modelo para quien continúe: style/mentality YA NO EXISTEN (la
migración 3c los absorbió en geometría y los borró); pressure raíz sí vive.
Los sliders del nivel normal deben traducir al modelo rico — mentalidad ≈
altura de bloque (pressureLineX, la inversa está en league.js:158-167) y
los carriles/enfoque son verbatim. No inventar canales nuevos.


## Relevo 2026-12-11 (noche III) — LA COHESIÓN YA ES REAL: canal de ejecución commiteado

La tanda de cohesión del relevo noche queda CERRADA en su primer slice,
exactamente con el diseño de docs/TACTICA-COHESION.md (léase antes de
tocar nada de esta línea):

- **Canal implementado**: todo lo que el dibujo promete solo se cumple si
  el equipo lo ejecuta cohesionado; todo lo que cuesta se paga entero.
  Split por signo de cada término de atkMul/concedeMul, beneficios
  escalados por exec(cohesión) — lineal, exactamente 1 en cohesión 100,
  0.70 en el suelo 55 — y costes intactos. La cohesión 100 del dibujo de
  fábrica queda bit a bit (doble anclaje: sus términos son cero y exec es
  exactamente 1). Wear, userStrength, coeficientes y clamps SIN TOCAR.
- **Medido antes de cerrar**: las predicciones del diseño se reprodujeron
  con diferencia 0.0000 en los cuatro brazos (sonda _probe-cohsplit.mjs);
  Monte Carlo N=4000 con control clavado bit a bit, ratio≈atkMul dentro
  de tolerancia con los multiplicadores NUEVOS, erosión del extremo
  medible a z=7.4 y firma ofensiva del extremo bajando 29.6→23.4% (el
  silencio es la primera firma). Tabla completa en §4.1 del doc.
- **La cohesión habla**: eventos de ruptura con el lambda contrafactual
  exacto («{p} arranca la jugada pautada pero nadie le acompaña: el equipo
  no se entiende.» — 3.1% de partidos en el dibujo de estrés, raro, nunca
  machacón; actor SIEMPRE con flecha de ataque dibujada, medido 46/46),
  verificados end-to-end en smoke-tactica-real por la vía UI, y la línea
  factual del 90' enseña «ejecución NN%». OJO harness: las rupturas son
  tipo 'tactic' SIN campo tactical a propósito — fuera del cómputo de
  firmas de canal; la verificación es la sección final del smoke, después
  de la persistencia, sobre el SEGUNDO prepartido.
- **Regresión íntegra en verde en el orden mandatado**: smoke-tactica-real,
  mide-tactica-real N=1000 (aserción vieja del extremo actualizada a la
  invariante nueva: encaja MÁS que el neutro), mide-roles (ortogonalidad
  de afinidad BIT A BIT intacta: 1.0611673268736996 en ambos brazos),
  smoke-tacpro, smoke-grabacion, smoke-predefinidas, smoke-continuidad,
  npm test 18/18, npm run build.

**Lo que queda de la línea de táctica, en orden**:
1. **La fórmula geométrica de la cohesión** (ladrillo siguiente de esta
   línea, diseño YA apuntado en TACTICA-COHESION.md §5 — no hay que
   reinventarlo): la cohesión hoy solo lee flechas. Los términos
   candidatos son presión vs bloque (el exploit clásico presión máxima +
   bloque hundido sale casi gratis hoy), amplitud vs carriles y —el más
   arriesgado semánticamente— cruces de flechas. Misma disciplina:
   neutralidad de fábrica exacta, medición Monte Carlo, decisión con la
   tabla delante.
2. El i18n de la página tacpro (español-fija, deuda aceptada del
   trasplante) — pieza pequeña, encolable detrás.

Tras cerrar la línea de táctica, el plan general del usuario sigue en el
prompt del bucle: panorámica integrada (revertida una vez — leer
docs/PANORAMICA.md antes de tocar nada), mundo vivo (regla de oro del
juvenil fichado, entre-temporadas con potencial y retiradas), medias
reales FIFA/FC vía SoFIFA (PRIORIDAD ALTA según el propio prompt —
bloque 3; OJO: smoke-2024/2010/sofifa ya verifican medias reales FC/FIFA
en los packs, revisar en ROADMAP qué falta exactamente), harvester de
imágenes terminado (solo republicar si entran jugadores nuevos) y deudas
pequeñas de i18n de personalización.

---

## RELEVO 2026-12-12 tarde — TRASPLANTE DE ALINEACIÓN COMPLETO (línea pantallas)

**Commiteado y pusheado**: `0b0f437` (núcleo) + `8179499` (banderas/energía).

La pantalla de Alineación ES la página original del usuario
(`public/alipro.html`, trasplantada de «Real Unión CF · Gestión de
plantilla.html» de Descargas) montada en iframe same-origin, al alcance
que fijó: solo Alineación + Dorsales; Entrenamiento/Lesionados/Seguros/
Estadísticas/Calificación siguen siendo las nuestras en la barra de
familia intacta.

- Puente en app.js (seedAliPro/dumpAliPro/mountAliPro/flushAliPro),
  mismo patrón que el de tácticas: ids sintéticos numéricos con aliIdMap,
  siembra tras load, digest + vigilante 500 ms, validación con snapback.
- Mapeo honesto: posición fina de la evidencia `pf` del pack (FC26→PCF)
  con repliegue a la gruesa; secundarias solo de `pf2` documentada
  (packboot ahora copia pf/pf2 a la plantilla viva); rol inferido por el
  motor; stats reales; valor con la fórmula base del mercado; contrato y
  cláusula en guion honesto (no existen en el modelo); EN = forma física
  real (p.form); nacionalidades traducidas al vocabulario de banderas de
  la página con fallback neutro.
- Formaciones: las 12 reales en coordenadas verticales compartidas (sin
  conversión). Vuelco: swaps clic-clic/drag validados (11 únicos, sin
  lesionados, ≤ MAX_CONV), formación por L.setFormation (re-deriva pro),
  dorsales persistentes en el jugador real.
- Verificación: `node tools/visual/smoke-alineacion-pro.mjs` — 17/17
  PASS, cero errores JS. Regresiones verdes: npm test 18/18,
  smoke-tactica-real 0 fallos.

### Hallazgos / deuda documentada

1. **El aliaseador del motor mangles nombres**: «Málaga CF» → «nálaga CF»
   (come la primera letra), «Racing de Santander» → «Raling de
   Santanderr». Es PREEXISTENTE al trasplante (sale de L.team().name) —
   la ofuscación legal intencionada parece tener un bug de borde. No es
   línea de pantallas: revisar aliasClub en packboot/league cuando se
   toque la línea de datos.
2. La UI vieja de alineación (tac-slot, pick-slot, conv-auto…) queda como
   código muerto de render — el MODELO (xi/squad18/formation) es único y
   compartido. Retirar el resto es limpieza pendiente no urgente.
3. Valdés (y casos así) muestran bandera neutra punteada: su nacionalidad
   no viene en la evidencia del pack — es el diseño honesto, no un bug.
4. La página trae campos sin evidencia en nuestro modelo mostrados en
   guion: contrato y cláusula. Si algún día entra modelo contractual, el
   hueco está marcado en seedAliPro.
5. EN COLA del usuario: (c) visibilidad del efecto de las flechas en
   partidos — cerrada por auto_devin con Monte Carlo; i18n de la página
   de tácticas/alineación a los 7 idiomas sigue pendiente (van en español
   fijo, decisión aceptada por el usuario de momento).

### Coordinación

auto_devin sigue en la línea SoFIFA/datos (tools/db) — sin solape con
pantallas. La lección de commitear pronto se aplicó: núcleo commiteado
en cuanto pasó el harness, pulido en commit aparte.

### ENCOLADO POR PETICIÓN EXPRESA (2026-12-12 tarde II)

**Contratos de años para jugadores** — el usuario: «en plantilla hay que
añadir contratos de años, ya lo haremos mejor». Feature real, no display:
`p.contractEnd` derivado de media/edad/reputación al arrancar la carrera
(estrellas 4-5 años, rotaciones 2-3, veteranos 1-2), tick al pasar de
temporada y decisión honesta al expirar (renovación o salida libre por la
maquinaria de offseason existente). Implicaciones de economía — hacerlo
en slice propio, no dentro del trasplante de alineación. La pantalla de
alineación ya está cableada para mostrarlo: si `p.contractEnd` existe, la
ficha lo pinta; si no, guion honesto.

---

## RELEVOS 2026-12-12 (mediodía) — re-trasplante de ALINEACIÓN COMPLETO + aliaseador corregido

### Commiteado y verificado esta sesión (pusheado a origin/main)

1. **Re-trasplante de Alineación desde la versión COMPLETA** (`3ebac88`):
   la primera vez se copió la versión recortada de Descargas (34KB); la
   buena es `gesti_n_de_plantilla_pc_f_tbol_7.html` (67KB) — visualmente
   rica pero estática. Trasplante nuevo: la visual completa + interactividad
   injertada (swaps clic-clic con estado armado, arrastre HTML5, cambio de
   formación real con re-derivación del pro, autoalinear) + dorsales con la
   parrilla de camisetas SVG de la versión interactiva (petición expresa
   del usuario: «añade dorsales tambien como te pase»).
2. **Paneles sembrados con la verdad del modelo**: DATOS DEL VESTUARIO
   (capitanes por derivación cosmética documentada minutos×media — no hay
   capitanía en el motor —, pichichi/asistente por stats reales, moral
   media, sancionados reales, racha V/E/D de resultados de liga),
   RADIOGRAFÍA (valor con la fórmula del mercado, masa salarial real con
   wageOf, edad media, canteranos por prefijo 'y', internacionales por
   evidencia nt senior en últimos 3 años — packboot copia nt desde esta
   sesión —, plazas EXT no-UE computadas, asegurados del modelo de
   seguros), ESPECIALISTAS DESIGNADOS con el fallback exacto del motor
   (takersInXI — mejor puntería TI cuando no hay designación).
3. **Banderas comprehensivas** (`678aaba`): la evidencia llega salvaje
   (462 valores crudos en los packs — FIFA/ISO/nombres completos/hasta
   «Vlag van Nederland»); normalización completa en la siembra + generadores
   geométricos honestos (tricolores, cruces nórdicas). Cobertura medida en
   La Liga 2000/01: 92% con arte; el resto son jugadores SIN nacionalidad
   en la evidencia (hueco de datos, no de arte) que caen en neutra
   punteada — el fallback ya no disfraza de español.
4. **Bug del aliaseador CORREGIDO** (`89dd261`, ordenado por el usuario):
   morphWord ya no muta la primera/última letra — las erratas («nálaga»,
   «Santanderr», «billarreal», «yeida») son ahora morfología interior de
   fantasía («Málaja CF», «Raling de Santanter», «Lleita»). OJO: los
   alias se hornean en el payload de arranque — las partidas existentes
   conservan la identidad con la que se crearon; las nuevas partidas y
   las vistas que aliasean en vivo (Base de datos, perfiles) ya muestran
   la corrección.
5. **Verificación**: harness reescrito para la nueva arquitectura —
   smoke-alineacion-pro.mjs 21/21 PASS, cero errores JS; npm test 18/18.

### Encolado por petición expresa del usuario (NO empezar de prisa)

**CONTRATOS DE AÑOS para jugadores**: «en plantilla hay que añadir
contratos de años ya lo haremos mejor». Feature de diseño con implicaciones
de economía (expiración, renovaciones, coste de renovación, liberación).
Mientras tanto la ficha muestra '—' honesto en contrato; el hueco ya lee
p.contractEnd cuando el modelo lo tenga. Diseñar antes de implementar:
cómo se generan en el arranque (años restantes plausibles por edad/valor),
caducidad al fin de temporada, renovación con subida salarial, jugador
libre si expira, IA de clubes renovando.

### Notas técnicas para el siguiente

- La página alipro.html nueva expone PCFALI con: SQUAD/state/DYN/
  FORMATIONS, render, evaluateFit, getAllPlayers, trySwap, autofillXI,
  clickPlayer, setNumber, changeFormation, locOf.
- La siembra computa DYN.* entero en cada montaje — si se añaden paneles
  a la página, sembrar ahí.
- Layout: el contenido total son ~1080px (diseño original alto); a 900px
  de viewport el núcleo (tabla+campo+inicio de banquillo) entra sin scroll
  y el resto va con scroll interno del iframe — inherente al diseño.
- Los especialistas de la tarjeta reflejan el once sembrado; si se hacen
  swaps no se recalcula hasta la siguiente siembra (cosmético, asumido).

---

## PENDIENTE ABIERTO — REPASO VISUAL DE ALINEACIÓN 78D100 (2026-12-13)

El usuario revisó la pantalla en una captura de 1024×485 y señaló que el
trasplante funcional todavía no es aceptable visualmente. No cerrar esta
línea por pasar el smoke: hace falta contrastar cada punto con
`deepseek_html_20261212_78d100.html` y la pantalla de Tácticas ya existente
en el manager. Los siguientes puntos quedan pendientes, uno por uno:

1. **Paleta de Entrada/Estado y Moral**: explicar y unificar los colores que
   difieren de los demás bloques; respetar el tema dinámico del manager.
2. **Fichas sobre el campo**: rehacer su apariencia, proporción y jerarquía
   para que no parezcan las chapas actuales; conservar nombre reconocible,
   dorsal, posición y bandera sin solapamientos.
3. **Segundo entrenador**: corregir su composición, alineación y uso del
   espacio; que su retrato, nombre, función y datos queden ordenados.
4. **Media del once titular**: rediseñar el bloque y su tipografía; evitar
   la fuente/jerarquía actual que el usuario describe como fea.
5. **Transiciones del manager**: respetar la velocidad configurada al entrar
   en Alineación y al cambiar de pestaña; respetar también la opción de
   desactivar animaciones.
6. **Sonido**: leer y respetar la preferencia sonora configurada en el
   manager al entrar y al navegar; no usar un estado independiente que la
   contradiga.
7. **Simetría inferior**: medir y hacer coincidir los bordes bajos de las
   columnas en la vista real, no solo en el DOM interno del iframe.
8. **Franja inferior**: maquetar de nuevo el dashboard (Estado del equipo,
   Economía, Plantilla y Rendimiento), con alturas/espaciado legibles y sin
   cortes en 1024×485.
9. **Paneles de pestañas completas**: eliminar el bloque vacío a la derecha
   en Tiradores, Entrenamiento y demás vistas; usar el ancho disponible con
   columnas responsive útiles, sin estirar controles sin sentido.
10. **Banderas**: confirmar que se ven en las filas, fichas del campo,
    tiradores, dorsales, entrenamiento, lesionados y seguros; reparar las
    superficies donde siguen ausentes.
11. **Salida**: sustituir la X actual por el control de cierre del modal de
    Liga Manager que pidió el usuario; no inventar un botón distinto.
12. **Navegación**: restaurar la apariencia y estados de los botones
    Alineación/Dorsales/Tiradores/etc. de la página HTML suministrada, en
    vez de la barra genérica actual.
13. **Autoalinear**: quitar el azul discordante y usar el tratamiento blanco
    que corresponde al control original y a los botones vecinos.
14. **Tácticas**: el botón debe abrir la pantalla de Tácticas real del
    manager; no debe llevar a la subpantalla interna de muestra de
    `alipro.html`.
15. **Identidad de jugadores**: mostrar «Vinícius Júnior», nunca solo
    «Júnior». Causa localizada: el puente de Alineación usaba `pl.short`;
    `evolution.shortName` también reducía ese nombre al apellido. Ya se
    cambió el puente para preferir `pl.name` y se añadió `júnior/junior` al
    conjunto de nombres compuestos; está pendiente verificarlo en la partida
    y conservar el nombre completo en las fichas estrechas.
16. **Fidelidad y legibilidad**: revisar la pantalla completa contra el
    HTML descargado, preservar sus controles (incluidos los originales de
    Seguros) y evitar tanto el espacio muerto como la compresión/tipografía
    diminuta.
17. **Retratos**: mantener las fotos de empleados recortadas con alfa,
    evitar halos/cortes de cara y mantener tamaños estables con fallback
    vectorial. La integración carga 8 retratos de staff; falta comprobar
    visualmente las tarjetas y las resoluciones.
18. **Scroll**: evitar scroll global del manager; si el alto no permite
    mostrar todo, mantener el scroll dentro de la pantalla y asegurar que
    no tape ni recorte controles importantes.

### Estado de verificación al abrir este pendiente

- El último smoke completo de Alineación pasó 34/34 en un Vite recién
  iniciado en `http://127.0.0.1:5197/`: datos, 8/8 retratos de staff,
  tema/transición, 40 botones originales de seguros, simetría DOM 0px y
  scroll global 0px. Es una verificación funcional, no valida aún el
  parecido visual pedido.
- `npm test` pasó 18/18 y `npm run build` terminó correctamente antes del
  último cambio de nombres; hay que repetirlos tras cerrar la lista.
- Los tamaños 1024×768 y 1024×485 dieron simetría interna 0px y
  `scrollInterno=159px`; queda por confirmar la composición visual y el
  encaje del manager a esas alturas.
- El servidor antiguo de `localhost:5173` no servía los WEBP nuevos (los
  devolvía como `index.html`); el Vite recién arrancado en 5197 sí sirve
  `image/webp`. Reiniciar Vite antes de la comprobación final; no matar el
  proceso 5173 sin confirmar quién lo está usando.

Esta lista se mantuvo abierta hasta revisar la pantalla renderizada y repetir
los harnesses en las resoluciones acordadas. El cierre punto por punto queda
registrado al final de este documento.

---

## CIERRE DEL REPASO VISUAL DE ALINEACIÓN 78D100

Los 18 puntos de la lista anterior quedan resueltos en el código y verificados
visualmente/funcionalmente. No se usó un diff de píxeles como criterio; se
conservó la composición de la página descargada con la piel del manager.

1. **Paleta:** Entrada, Moral y los indicadores usan los canales dinámicos del
   manager; se probó el cambio de tema en caliente.
2. **Campo:** las etiquetas de jugador son texto plano, sin caja, bandera ni
   media; las banderas permanecen en las filas de la plantilla. Se usa apellido
   compacto en la pizarra y el nombre completo queda en la tabla/tooltip
   (incluido Vinícius Júnior). El smoke mide cero colisiones entre etiquetas.
3. **Segundo entrenador:** retrato WEBP local, identidad, función e indicadores
   con caja de 118 px y sin solapamientos.
4. **Media del once:** jerarquía numérica Orbitron y tipografía deportiva del
   manager.
5. **Transiciones:** velocidad configurada y modo sin animaciones verificados.
6. **Sonido:** los clics y hover respetan el ajuste global del manager.
7. **Simetría inferior:** el borde del dashboard izquierdo coincide con el de
   la ficha derecha (0 px), también al final del scroll interno. La captura
   reveló que la comprobación anterior solo comparaba las cajas de columna;
   se cambió el layout para que el contenido real comparta altura.
8. **Franja inferior:** sus secciones siguen accesibles dentro del iframe; no
   generan scroll global.
9. **Pestañas completas:** Dorsales, Tiradores, Entrenamiento, Lesionados,
   Seguros y Estadísticas usan el 100% del ancho. El detalle de Tiradores ya
   no estira un panel vacío.
10. **Banderas:** 20/20 en Dorsales, 4/4 selectores de Tiradores, 11/11 fichas
    del campo, y cobertura verificada en Entrenamiento, Lesionados y Seguros
    con una baja de prueba válida.
11. **Salida:** cierre integrado en la cabecera con el patrón modal del
    manager, no en la barra de navegación.
12. **Navegación:** conserva la barra de familia de la página y sus estados.
13. **Autoalinear:** tratamiento blanco neutro, igual a los controles vecinos.
14. **Tácticas:** abre la pantalla real del manager y monta la pizarra PCFPRO.
15. **Identidad:** la tabla mantiene «Vinícius Júnior»; el campo usa «Vini Jr.»
    cuando necesita la forma compacta.
16. **Legibilidad/fidelidad:** la tipografía de texto del iframe usa Rajdhani,
    la misma familia que la navegación del menú manager; las cifras técnicas
    mantienen Orbitron como en el manager. Revisión visual a 1920×1080 y
    1024×626; las seis pestañas también se capturaron por separado.
17. **Retratos:** los 300 WEBP del proyecto son RGBA con píxeles transparentes;
    las fotos reales del segundo entrenador y del preparador cargan desde
    `public/media/staff`, con fallback vectorial estable.
18. **Scroll:** scroll global 0 px. Quedan 240 px de scroll interno en la
    vista lógica probada, para no comprimir ni recortar la plantilla y las
    secciones inferiores.

### Verificación del cierre

- `smoke-alineacion-ds.mjs`: 49/49 PASS, cero errores JS a 1920×1080,
  1024×626 y 1024×485; columnas y paneles inferiores `diff=0px`, pestañas
  completas 100%, filas con/sin foto 52/52 px, pitch 446 px, etiquetas del
  campo sin colisión, transiciones comprobadas en ejecución (400 ms).
- `npm test`: 18/18.
- `npm run build`: terminado; Vite dejó los scripts clásicos sin bundlear
  (esperado por esta arquitectura) y `dist/` contiene `css/styles.css`,
  `alipro.html` y los WEBP de staff.
- Capturas conservadas localmente en `artifacts/visual/` para revisión. No se
  creó commit ni se hizo push.

**Nota de escala:** a 1024×485 el escenario completo del manager se reduce
para caber en el alto; la tipografía física se reduce junto con el resto de la
interfaz, igual que en las demás pantallas. La alineación mantiene scroll
global cero y el contenido largo se desplaza dentro de su propio iframe.

### Seguimiento de la captura posterior

La captura del usuario reabrió tres detalles que la verificación de columnas
no cubría: la fuente real del menú no estaba aplicada a todo el iframe, las
etiquetas del campo aún llevaban caja/bandera y se comparaban los bordes de
las columnas en vez de los dos paneles inferiores visibles. Corregido y medido:

- Fuente de contenido del iframe igual a la del menú (Rajdhani), con Orbitron
  reservado a las cifras técnicas. El cambio de pestaña anima realmente a la
  duración configurada; desactivar transiciones la cancela.
- Nombres de campo en texto plano, sin banderas ni recuadros, abreviados por
  apellido y sin solapes en las capturas.
- La cuadrícula de alineación toma altura de su contenido en vez de dejar que
  ambas columnas desborden una fila artificial de 760 px. Dashboard y ficha
  terminan al mismo nivel; el scroll adicional se queda en el iframe.
- Nuevas capturas: `artifacts/visual/alipro-feedback-1920x1080/` y
  `artifacts/visual/alipro-feedback-1024x626-v2/`.

---

## SEGUIMIENTO DE BANDERAS, ESCUDOS Y CIERRE VISUAL

Tras el último comentario del usuario, se reabrieron los detalles siguientes
y se verificaron por separado para no confundir banderas de nacionalidad con
escudos de clubes:

1. **Banderas de jugadores**: la normalización de nacionalidades acepta
   alias/localizaciones y quita diacríticos antes de resolver el código.
   Resultado en la plantilla de prueba: 19/19 nacionalidades resueltas; las
   banderas también aparecen en Dorsales, Tiradores, Entrenamiento,
   Lesionados y Seguros. No se reemplaza una nacionalidad desconocida por
   España.
2. **Escudos de clubes**: `graphics.js` resuelve el identificador desde
   `id`, `club_qid` o `qid`; si el índice de medios termina de cargar después
   del primer render, transforma el procedural de los QIDs disponibles en
   el WebP publicado. El smoke de medios comprobó Celta de Vigo
   (`Q8749`) cargado como WebP, control negativo sin imagen y respuesta
   `image/webp`; los 2140 QIDs publicados tienen un fichero válido.
3. **Límite real de cobertura**: en La Liga 2000/01 solo hay 1/20 escudos
   publicados desde Commons (Celta). Málaga (`Q8687`) no tiene asset en el
   índice; Real Madrid, Atlético, Sevilla y Valencia están sujetos a la
   limitación Fair Use documentada en `AGENTS.md`. Por tanto, el resto debe
   usar el escudo procedural de colores/siglas y no se puede afirmar que
   tenga el escudo oficial. La ampliación a un asset oficial/licenciado fuera
   de Commons queda pendiente de una fuente autorizada; no se inventan logos.
4. **Empleados**: eliminadas las nueve URLs de Unsplash de los datos base y
   restringido `G.portrait` a WebP locales de `media/staff`. Las fotos
   aportadas siguen siendo la presentación normal; si una carga falla,
   aparece iniciales, nunca la ilustración de empleado.
5. **Salida y campo**: Alineación usa el botón `Cerrar` con la clase visual
   `.btn` del manager, no el botón rojo `×`; las etiquetas del campo siguen
   sin caja ni bandera y se desplazan ligeramente hacia fuera en las plazas
   interiores para separar nombres vecinos.
6. **Verificación final**: `smoke-alineacion-ds.mjs` 57/57 a 1920×1080 y
   1024×485; `smoke-media-db.mjs` OK (índices completos, crest positivo y
   negativo, fotos de jugador); `npm test` 18/18; `npm run build` correcto.
   Geometría: simetría 0px, pitch 392px, scroll global 0px y 186px interno.
   Captura actual: `artifacts/visual/alipro-final-1920x1080.png`; captura de
   la rejilla de medios: `artifacts/visual/crest-check-2026-12-13-v1/media-rejilla.png`.

No se hizo commit ni push. Se preservaron las modificaciones y temporales
preexistentes del resto del árbol de trabajo.

---

## AJUSTE POSTERIOR: CABECERA Y DENSIDAD DE ALINEACIÓN

La captura más reciente del usuario motivó un último ajuste del encaje:

- Cabecera de videojuego con escudo, etiqueta de Plantilla, sección activa,
  sistema, nombre del club, temporada y contexto de jornada; `Volver` queda
  pegado al extremo derecho de esa cabecera.
- Para evitar el amontonamiento, la pizarra integrada muestra solo dorsales.
  Cada chapa conserva `title` y `aria-label`; el nombre completo y la bandera
  permanecen en la fila de titulares.
- La tabla muestra los 11 titulares completos. Banquillo y no convocados usan
  listas compactas en paralelo; con hasta seis no convocados, ese bloque usa
  una sola columna para conservar nombres legibles.
- Energía y moral de jugador usan la escala común de atributos; el anillo de
  Moral y el estado físico comparten el color de las demás cifras del panel.
  Se añadió también el conteo modelado de bajas al resumen de Plantilla.
- A 1920×1080: tablero horizontal de 396×240 px, scroll global/interno 0 px,
  simetría inferior 0 px y 11/11 titulares visibles. A 1024×485 se mantienen
  los mismos invariantes; el escenario fijo del manager se escala junto con
  el resto de la interfaz.
- `smoke-alineacion-ds.mjs`: 73/73 PASS en 1920×1080 y 1024×485; fotos
  locales de jugadores 5/5 detectadas, empleados 9/9, 20/20 banderas en
  Dorsales, seis columnas y cuatro filas de Entrenamiento sin scroll, tema,
  sonidos, transiciones, botones, navegación y modales centrados verificados.
- `npm test`: 18/18. `npm run build`: correcto; las advertencias sobre scripts
  clásicos y CSS en `public/` son las esperadas por la arquitectura actual.
- Capturas: `artifacts/visual/alipro-final-header/alineacion.png` y
  `artifacts/visual/alipro-final-header-1024/alineacion.png`.

No se hizo commit ni push. Los archivos y temporales no relacionados que ya
estaban modificados o sin seguimiento permanecen intactos.

---

## CIERRE — LESIONADOS Y SEGUROS (2026-12-13)

Se renovaron las dos pestañas integradas de Alineación, manteniendo el tema
azul/dorado, Rajdhani, el marco fijo del manager y la transición de cortinilla.

- **Lesionados** ahora es un parte médico pasivo: retrato del profesional,
  bajas, semanas pendientes, disponibles, coste real por jornada, gravedad,
  progreso estimado, coste y póliza vigente. Se eliminaron el presupuesto
  estático de fisioterapia y los botones mágicos de alta/tratamiento; la
  evolución sigue gobernada por el modelo al pasar jornada.
- **Seguros** conserva los controles originales anterior/siguiente y sus
  acciones persistentes. Cada jugador enseña nivel, cobertura y prima
  calculada por el modelo; los lesionados conservan la póliza, pero no pueden
  contratar ni cambiar nivel durante la baja. Se resumen asegurados, prima
  semanal y jugadores de alto valor sin cubrir.
- El smoke usa cuatro lesiones de muestra (sobrecarga, esguince, menisco y
  ligamentos) solo en el estado temporal del iframe. No las escribe en la
  partida ni cambia el modelo de una carrera real.
- Verificado a **1920×1080** y **1024×485**: `smoke-alineacion-ds.mjs`
  **82/82 PASS** en ambas; scroll global de Lesionados y Seguros **0 px**,
  roster de Seguros sin scroll interno para 20 jugadores, tarjetas sin
  recortes y sin errores JS.
- `npm test`: **18/18**. `npm run build`: correcto; warnings de scripts
  clásicos y CSS en `public/` esperados por la arquitectura.
- Capturas: `artifacts/visual/enfermeria-seguros-final/alineacion-lesionados.png`
  y `artifacts/visual/enfermeria-seguros-final/alineacion-seguros.png`.

No se hizo commit ni push. Se conservaron los cambios preexistentes ajenos a
esta tarea.

---

## TRASPLANTE VISUAL Y FUNCIONAL DE LA PIZARRA TÁCTICA

La pantalla Tácticas abre ahora directamente la pizarra avanzada del HTML de
referencia; la pestaña General sigue disponible para los accesos del manager.
La pizarra conserva su espacio de tres columnas, modos de ataque/defensa/dual,
roles, áreas, instrucciones individuales, ajustes de equipo, jugadas, balón
parado, dorsales, planes A/B/C, tácticas predefinidas, simulación y gestor de
esquemas. Su piel usa la paleta y tipografía Rajdhani/Orbitron del manager,
recibe cambios de color y velocidad en caliente, respeta `no-anim`, reproduce
el sonido de acción configurado y aplica la cortinilla izquierda→derecha tanto
al cambiar de pantalla como en sus pestañas internas.

- La siembra usa once titulares y hasta cinco suplentes reales, sus nombres
  completos, dorsales, atributos, banderas y retratos locales cuando están
  publicados; el mapa de ids sintéticos se conserva solo dentro del iframe.
  También se siembra el próximo rival con sus jugadores del pack. Sin carrera,
  el HTML standalone mantiene su respaldo de demostración.
- Los nombres completos aparecen en la lista y en las chapas; estas se
  distribuyen automáticamente para no solaparse. El titular con foto local se
  preselecciona al abrir. Las acciones de rol, posición/flechas, presión,
  carriles, plan, preset, tiradores y dorsal se traducen al estado real.
- Los esquemas guardados y preferencias adicionales del tablero viajan en
  `tactics.pro` (`schemes`/`boardSlots`), sobreviven a salir/volver y save/load.
  El motor de partido consume sus canales modelados (geometría, presión,
  carriles, flechas y roles); los demás controles de estilo conservan su valor
  para la pizarra y el simulador del propio tablero.
- Al cerrar Tácticas, el dibujo se vuelca antes del barrido y el iframe se
  desmonta al terminar la cortinilla, deteniendo su sondeo y liberando el
  observador de tema.
- `smoke-tacpro.mjs`: **PASS**, 0 fallos y 0 errores; comprueba standalone,
  datos reales, nombres sin solapes, foto, tema/transiciones, interacciones,
  esquema, tiradores, rival, navegación, scroll cero y persistencia save/load.
- Regresiones compartidas: `smoke-alineacion-ds.mjs` **82/82 PASS**; el smoke
  táctico del motor termina con **0 errores JS y 0 fallos funcionales**.
  `npm test`: **18/18**; `npm run build`: correcto, con los avisos esperados
  por scripts clásicos servidos sin bundlear.
- En 1920×1080 y 1024×485 el tablero no genera scroll global. Capturas:
  `artifacts/visual/tacpro-manager-1920x1080.png`,
  `artifacts/visual/tacpro-manager-regreso-1920x1080.png` y
  `artifacts/visual/tacpro-manager-1024x485.png`.

No se hizo commit ni push. Los demás cambios y temporales preexistentes del
árbol se conservaron.

## Corrección visual de Tácticas (2026-12-14)

La revisión posterior de la captura ajusta la pizarra para que comparta de
verdad la familia visual de Alineación. Esta entrada sustituye la descripción
anterior de la lista 11+5: Tácticas ya no sirve para editar la convocatoria.

- El puente siembra solo los once titulares y la pizarra deja de mostrar
  suplentes y flechas de intercambio. Las filas adoptan retrato local, bandera,
  demarcación coloreada, dorsal y tipografía Rajdhani/Orbitron como Alineación.
- Botones, pestañas y planes A/B/C usan el azul dinámico del manager; se quitó
  el tratamiento dorado/multicolor de estados activos. Se mantienen los
  colores semánticos POR/DEF/MED/DEL de Alineación.
- Los mensajes de jugada y los pasos admiten varias líneas; el panel derecho
  tiene scroll local cuando su contenido excede la altura disponible. La
  pantalla conserva scroll global cero y la sincronización de tema, duración,
  sonido y `no-anim`.
- Verificación: `smoke-tacpro.mjs` PASS, 0 fallos y 0 errores; scroll local
  del panel derecho y texto de simulación comprobados. `smoke-alineacion-ds.mjs`
  **82/82 PASS**, `npm test` **18/18**, `npm run build` correcto con los
  avisos habituales de scripts clásicos.
- Capturas actualizadas: `artifacts/visual/tacpro-manager-1920x1080.png` y
  `artifacts/visual/tacpro-manager-1024x485.png`.

No se hizo commit ni push. Se conservaron los cambios locales ajenos a esta
corrección.

## Tácticas: marco y tabla coherentes con Alineación (2026-12-15)

Tácticas abre directamente la pizarra PCFPRO; ya no existe el selector
General/Avanzadas ni se construye la antigua pizarra simple. La cabecera y el
pie exterior reutilizan las medidas, paleta y botón Volver de Alineación. En
el iframe integrado se ocultan la cabecera de marca y el pie duplicados para
dejar su altura al campo y a los paneles.

- La tabla de Tácticas y Alineación cargan las mismas reglas desde
  `public/css/manager-table.css`: cabecera, altura y separación de filas,
  tipografía, banderas, demarcación y estado seleccionado. La ampliación de
  atributos y los dos modos de lectura se detallan en la revisión siguiente.
- Se retiró el gráfico de balance añadido bajo el once. Las filas conservan
  los tintes POR/DEF/MED/DEL y la tira lateral de la tabla de Alineación; las
  banderas SVG se dibujan junto al nombre, sin mostrar códigos de país. La
  ficha del segundo entrenador reemplaza las tarjetas provisionales del pie
  en la revisión siguiente.
- Esta versión inicial enseñaba solo dos métricas a la vez. La revisión
  siguiente amplía ese conjunto con dos modos para conservar el nombre completo
  y la densidad común de Alineación.
- Verificación: `smoke-tacpro.mjs` PASS, 0 fallos y 0 errores;
  `smoke-tactica-general.mjs` PASS (entrada directa, marco, filas, colores y
  scroll); `smoke-alineacion-ds.mjs` **82/82 PASS**; `npm test` **18/18**;
  build correcto con los avisos esperados de scripts clásicos. Sin scroll
  global en 1920×1080 ni 1024×485.
- Capturas: `artifacts/visual/tacpro-manager-1920x1080.png`,
  `artifacts/visual/tacpro-manager-1024x485.png` y
  `artifacts/visual/tacticas-tab-unica.png`.

No se hizo commit ni push; los temporales y cambios locales ajenos quedaron
intactos.

## Tácticas: atributos, segundo entrenador y controles (2026-12-15)

Se atiende la última revisión visual del tablero. El resumen genérico bajo el
once se sustituye por la ficha real del segundo entrenador; la franja superior
de KPIs se convierte en tres tarjetas dinámicas y se retira el selector de
balón parado/dorsales, que duplicaba las pantallas Tiradores y Dorsales.

- La tabla mantiene la hoja compartida de Alineación y muestra dorsal, nombre
  completo, demarcación y edad. `PARÁM.` expone media, velocidad, resistencia,
  defensa, pase y regate; `CALIF.` expone calificación, pase, regate, remate,
  energía y moral. Seis métricas por vista mantienen legibles los nombres sin
  cambiar la densidad común de fila (30 px).
- La banda superior muestra media del once, energía media y promedios POR/DEF/
  MED/DEL, calculados con los titulares reales; desaparece el 95% de química
  que estaba fijo. Simular y parar quedan como iconos SVG con `aria-label` y
  `title`, conservando velocidad 1x/2x.
- La ficha inferior usa nombre, foto local del empleado, especialidad y nivel
  reales. Expone el efecto que ya tiene el motor: impacto del nivel en la
  fuerza base (`(nivel − 3) × 0,6`) y margen del informe rival calculado con
  las especialidades vivas del cuerpo técnico. No se añadió un bonus oculto.
- La asesoría conversacional y la generación de jugadas por nivel se detallan
  en «Asesor táctico interactivo» al final de este documento.
- Siguiente evolución posible: enriquecer el informe del rival con tendencias
  observadas durante partidos y sugerencias concretas basadas en esos hechos;
  no inventar debilidades si el modelo no tiene datos para sostenerlas.
- Al salir con Volver se fuerza el reinicio de la misma cortinilla `sweep` de
  izquierda a derecha, se reproduce el sonido del manager y el iframe se
  desmonta cuando termina. El smoke comprueba que la animación está activa.
- Verificación: `smoke-tacpro.mjs` PASS, 0 fallos/errores; `smoke-tactica-
  general.mjs` PASS; se comprueba el modo alternativo de atributos, ausencia de
  la pestaña, foto del segundo entrenador, botones accesibles, nombres sin
  recortar, KPIs dinámicos, transición al volver y scroll global 0.
- Regresiones: `smoke-alineacion-ds.mjs` **82/82 PASS**, `npm test`
  **18/18 PASS**, `npm run build` correcto con los avisos habituales de scripts
  clásicos y `git diff --check` limpio.
- Capturas actualizadas: `artifacts/visual/tacpro-manager-1920x1080.png`,
  `artifacts/visual/tacpro-manager-1024x485.png` y
  `artifacts/visual/tacpro-manager-regreso.png`.

## Tácticas: pulido de indicadores y retratos (2026-12-15)

Se suaviza la propuesta visual del encabezado y del segundo entrenador: menos
altura, tintes y bordes; jerarquía sencilla y retrato del empleado contenido.
Las fotos verticales de jugadores anclan el recorte arriba para llevar el
rostro al centro del marco, y las horizontales conservan el centrado.

- La banda interna queda en 50 px lógicos; conserva media, energía con un
  indicador fino y medias por puesto en segmentos discretos.
- La ficha del asistente reduce el retrato a 42×50 px lógicos, centrado en el
  rostro; mantiene nivel, nombre y efectos sin distintivo duplicado ni tarjetas
  recargadas.
- Smokes tácticos y Alineación revisados a 1920×1080 y 1024×485; scroll
  global 0.

## Asesor táctico interactivo (2026-12-15)

La ficha del segundo entrenador es clicable y abre un modal centrado con su
retrato WEBP real, nivel, especialidad, lectura del once y un diálogo guiado.
El modal muestra el sistema y plan activos, transición, presión, carriles,
rival y pasos ya dibujados. Ofrece órdenes rápidas y una entrada de texto para
pedir salida rápida, ataque por banda, presión, circulación, carril y jugadores
concretos.

- Las propuestas se construyen localmente, sin llamada a un modelo externo:
  usan el nivel y especialidad reales del segundo entrenador, el sistema del
  plan, los ajustes del equipo y atributos de pase, velocidad, defensa y remate
  de los titulares. El nivel determina una secuencia de 3–5 acciones; la
  especialidad «Analista táctico» mejora el detalle. Si no la tiene, el modal
  avisa y limita la explicación a una propuesta base.
- Cada orden se añade (no sustituye lo anterior) a la lista real de la pizarra:
  desmarques, pases con receptor, tiros a puerta y presión coordinada. Las
  órdenes de presión actualizan intensidad, altura y bloque; el simulador recorre
  todos los pasos acumulados y acerca visualmente al rival a la zona de presión.
- Se guarda el historial breve de conversación junto a `playSteps` en el
  `boardSlot` activo. Cambiar plan, guardar/cargar táctica y guardar/recargar
  partida conserva las acciones y el diálogo.
- Límite explícito: el asesor es una heurística determinista y revisable, no un
  chat generativo. Desmarques y pases producen flechas del modelo táctico; el
  remate y la presión por zona se conservan y simulan en la pizarra, no se
  convierten en eventos nuevos del motor de partido. La presión sí actualiza
  sus ajustes tácticos existentes.
- Verificación: `smoke-tacpro.mjs` prueba modal/foto, contexto, selección de
  jugadores por nombre, diferencia de complejidad por nivel, acciones de
  pase/desmarque/tiro/presión, simulación de los pasos acumulados y persistencia
  save/load; modales centrados en 1920×1080 y 1024×485 sin scroll global.
  `smoke-tactica-general.mjs` PASS, Alineación **82/82**, `npm test`
  **18/18**, build correcto con avisos clásicos habituales y
  `git diff --check` limpio.
- Capturas: `artifacts/visual/tacpro-analista-modal-1920x1080.png`,
  `artifacts/visual/tacpro-analista-modal-1024x485.png` y
  `artifacts/visual/tacpro-manager-regreso-1920x1080.png`.

## Asesor táctico: diagnóstico, temas y propuestas sin repetición

La interacción del segundo entrenador ya no se limita a órdenes rápidas.
El modal separa Diagnóstico, Ataque, Defensa, Dual, Jugadas y Roles; cada hilo
conserva su propia apertura y sus mensajes recientes. La tarjeta principal
indica explícitamente que abre una asesoría con órdenes y jugadas, y muestra
avisos actuales del once cuando el análisis detecta incoherencias.

- La asesoría deriva propuestas de formación, posiciones ofensivas/defensivas,
  demarcación, rol, atributos, responsabilidades, anchura, carriles, transición,
  presión, bloque, energía, pasos ya dibujados y nivel del segundo entrenador.
  Detecta roles impropios, reparto de líneas inusual, distancias entre unidades,
  superposición de pasillos, fatiga incompatible con alta intensidad, bloque y
  altura de presión discordantes, anchura opuesta a los carriles y puntas sin
  apoyo. Los avisos se distinguen de las variantes opcionales.
- El nivel 0–5 amplía la tanda de dos a seis propuestas, desbloquea alternativas
  de rol y permite secuencias más complejas. La especialidad de Analista
  táctico añade una lectura limitada a datos reales del próximo rival (nombre y
  valoración de su jugador mejor valorado); no se inventan tendencias ni
  debilidades observadas.
- Cada propuesta aplicada o descartada queda marcada por una firma semántica
  estable, guardada por plan. Una recomendación ya presentada no vuelve a
  generarse al cambiar ajustes; las colas pendientes se invalidan si cambió el
  contexto y la conversación conserva una apertura por tema más los últimos
  mensajes. Aplicar propuestas cambia carriles, presión, transición, fase,
  roles o responsabilidades, o añade pasos editables a la pizarra. Las opciones
  de rol también llegan al mapa de roles de la partida y sobreviven a guardar y
  cargar.
- La tarjeta y el modal usan texto y controles mayores, botones de aplicar y
  descartar, pestañas con teclado/ARIA, foco restaurado y scroll local en
  recomendaciones/conversación. Se conserva el escenario de manager fijo
  1440×900 y su escala uniforme; no se introdujo scroll global ni una escala
  distinta para ventanas pequeñas.
- Límite: las combinaciones son muchas y contextuales, no infinitas. La
  asesoría es heurística determinista local, no IA externa. Los remates y las
  acciones de presión se representan en la simulación de la pizarra, no como
  eventos nuevos del motor de partido.
- Verificación final: `smoke-tacpro.mjs` PASS (0 fallos/errores), cubre los seis temas, nivel,
  deduplicación, reapertura, órdenes con jugadores, diagnóstico de rol,
  aplicación y persistencia de roles, cambio de plan, accesibilidad, modal en
  ambas resoluciones y scroll global cero. `smoke-tactica-general.mjs` PASS,
  `smoke-alineacion-ds.mjs` **82/82 PASS**, `npm test` **18/18 PASS**,
  `npm run build` correcto con los avisos habituales de scripts clásicos y
  `git diff --check` limpio.
- No se hizo commit ni push. Queda como siguiente paso opcional conectar nuevos
  eventos del motor de partido si se desea que tiros y presión simulados pasen
  de representación táctica a consecuencias reales de partido.

## Transiciones de navegación unificadas

Se unifica la cortinilla de navegación para que use el mismo barrido de
izquierda a derecha y la duración exacta de Opciones, tanto al entrar como al
salir. El cambio urgente incluye el modal del asesor táctico:

- El modal mantiene `open` durante la salida; `animationend` lo oculta al
  terminar. Un temporizador de respaldo evita dejarlo abierto si el evento no
  llega. La entrada y la salida usan el `--t-dur` sincronizado por el manager.
- Al iniciar la simulación desde el modal, la acción espera a que termine la
  cortinilla. También se mantiene la devolución del foco y el cierre inmediato
  cuando `no-anim` está activo.
- Se eliminaron los multiplicadores de duración en salidas y swaps de
  pantallas, modales y pestañas; configuración/selección, Base de datos y las
  vistas internas de Alineación y Tácticas usan la misma duración. Los efectos
  pequeños de carga/hover no forman parte de la transición de navegación.
- Los smokes comprueban nombre de animación, máscara y duración del modal del
  asesor, del modal general y de la salida de Tácticas; también verifican el
  caso `no-anim`.
- Verificación: `smoke-tacpro.mjs` PASS; `smoke-tactica-general.mjs` PASS;
  `smoke-alineacion-ds.mjs` **82/82 PASS**; `smoke-engine.mjs` sin errores de
  consola ni URLs rotas; `npm test` **18/18 PASS**; `npm run build` correcto
  con los avisos habituales de scripts clásicos.
- El campo libre del asesor y la reorganización de su conversación siguen
  pendientes; este cambio solo aborda el sistema de transiciones.
- No se hizo commit ni push. Se conservaron las modificaciones y temporales
  preexistentes del árbol.

## Informe de opciones de Tácticas

Se añadió `docs/INFORME-OPCIONES-TACTICAS.md` con el inventario de la pantalla
Tácticas: fases, controles de equipo y jugador, dibujar/editar recorridos,
zonas, mapas de calor, presets, gestor, simulación, asesor, persistencia y
distinción entre estado de pizarra y efecto real en la liga. El informe está
enlazado desde `docs/INFORME-TACTICAS-Y-ASESOR.md`.

Hallazgos que conviene conservar para cualquier implementación posterior:

- La barra actual dibuja desmarques y pases; no ofrece herramienta directa para
  flecha defensiva `arrow_back` ni marcaje `arrow_mark`.
- Un paso dibujado en fase Defensa se vuelca como flecha de ataque
  (`arrow_run`/`arrow_cut`). Cada slot admite una sola flecha en el modelo de
  partido, por lo que el último paso del jugador reemplaza los anteriores al
  persistir.
- El simulador visual conserva destino, receptor y remate; el motor de liga
  recibe el vector, no el receptor ni un tiro/robo/gol. La lista animada y el
  efecto de partido no son la misma cosa.
- Varias opciones de equipo se guardan y alimentan el asesor o el simulador,
  pero no son consumidas directamente por `tacticalReport()`. Las posiciones,
  línea de presión, carriles, vectores tipados y roles sí tienen consumidores.
- El campo libre del asesor y la conversación prefijada continúan pendientes.
- Este trabajo solo documenta; no se cambió la lógica de la pantalla o del
  motor ni se hizo commit/push.

## Fases 1-2 del spec SEGUNDO-ENTRENADOR: coherencia pizarra↔motor (IMPLEMENTADO)

El usuario eligió «Motor primero (Fases 1-2)» del paquete
`artifacts/extract-segundo-entrenador/PCF7-Segundo-Entrenador-Documentacion/`,
ya copiado a `docs/SEGUNDO-ENTRENADOR/` (11 documentos). Estado: las Fases
1-2 quedan implementadas y verificadas.

### Fase 1 — serialización completa y herramientas nuevas (tacpro.html, app.js)

- Dos herramientas nuevas en la barra: `+ Repliegue` (clic jugador → zona o
  compañero; dibuja desde la posición defensiva, línea cian discontinua,
  serializa `arrow_back`) y `+ Marcaje` (clic jugador → chapa rival fantasma
  `.ghost-opp` con dorsal/nombre del rival real; línea roja discontinua,
  serializa `arrow_mark` con `targetOpponentId`).
- `snapshot()` ya no deduplica por chapa: cada paso `run|pass|back|mark`
  serializa su flecha. `arrow_cut` conserva `toPlayerId` (receptor) y
  `shotX/shotY` (remate). `_markArrows` desaparece: el marcaje es un paso
  más. `applyManagerSeed()` rehidrata los cuatro tipos con receptor y
  remate; la ida y vuelta es completa.
- `app.js`: `readTacProBlob` emite `toSlot`/`shotX/shotY` por flecha y
  `normArrows` restaura `toPlayerId`/`shotX/shotY` sin el límite de «una
  por chapa».
- Simulador: el marcador sigue a su rival fantasma y el repliegue retrae
  la chapa; pasos defensivos no mueven el balón.

### Fase 2 — ajustes de equipo con efecto real (league.js)

- `proAdvancedView()` fusiona flechas repetidas del mismo slot+fase en un
  vector sumado (contribución firmada sigue capada a ±24/eje: apilar
  compra caos, no efecto) y lee `pro.boardSlots[k]` a un objeto `team`
  con neutro de fábrica (tempo 3, pressInt 3, build Asociativa,
  Zonal Mixto, Medio Compacto, Contra Directa).
- `tacticalReport()` aplica deltas acotados por ajuste: tempo ±0,8pp atk /
  ±0,5pp con + desgaste; salida directa +atk modulado por VE de
  delanteros (paceFactor) con coste de concesión; pressInt escala canales
  de presión y carga ×0,6-1; Al Hombre ×1,15 marcaje + coste; Fuera de
  Juego solo rinde con línea alta; Bloque Bajo residual −atk/−con;
  Presión Alta +desgaste; 2v1 en Bandas ×1,15 canal de bandas; cada
  transición con su delta. Con los valores de fábrica el informe queda
  BIT A BIT igual (los bloques ya movían la línea: no se duplica efecto).
- Los beneficios pasan por el canal `exec` (cohesión) como el resto.

### Verificación

- `smoke-tacpro.mjs` PASS — incluye la sección nueva «Fases 1-2»: dibuja
  repliegue, marcaje sobre rival #7, pase con receptor y segunda
  instrucción sobre el mismo slot; verifica vuelco a `tactics.pro`
  (tipos, `opp`, `toSlot`, `shotX`, multiplicidad) y la ida y vuelta al
  volver al plan A (11 rivales fantasma reaparecen, marcaje intacto).
- `smoke-tactica-real.mjs` PASS — paridad causal intacta: control neutro
  bit a bit, migración, dibujo de estrés, rupturas de cohesión y
  desacople geométrico.
- `smoke-tactica-general.mjs` PASS; `smoke-alineacion-ds.mjs` 82/82;
  `npm test` 18/18; `npm run build` correcto; `git diff --check` limpio.
- `docs/INFORME-OPCIONES-TACTICAS.md` actualizado (§3 herramientas, §6
  tabla de consumo, §12/§13 límites reescritos).

### Pendiente (siguientes fases del spec)

- Fase 3+: roles, diagnóstico contextual, sinergias entre ajustes.
- Fase del asesor: eliminar el campo de texto libre, conversación 100%
  prefijada por las 10 categorías (Diagnóstico, Ataque, Defensa, Dual,
  Jugadas, Roles, Asociaciones, Planes A/B/C, Rival, Energía), UI
  minimalista por capas con tarjetas resumen + panel detalle con
  mini-pizarra, acciones Aplicar/Ver en pizarra/Comparar/Guardar/Descartar.
- Receptor/remate viajan en el modelo pero aún no crean sucesos de
  partido (decisión pendiente del spec §03: queda como dato de jugada).
- No se hizo commit ni push; se conservaron las modificaciones
  preexistentes del árbol.

## Fase 3 del spec SEGUNDO-ENTRENADOR: roles, comportamiento y apoyo (IMPLEMENTADO)

- `league.js`: nuevo `ROLE_FX` (vocación ofensiva/defensiva por cada uno de
  los 14 roles). El motor cobra solo la DESVIACIÓN del rol elegido frente
  al inferido (`inferRole`): elegir el rol natural no regala efecto y
  forzar uno contrario empuja canales en su dirección pero erosiona
  cohesión (caos). ~±1 pp por jugador desviado, acotado.
- `league.js`: `proAdvancedView()` lee `boardSlots[k].playerPrefs` como
  `prefs` (duty/support por slot); `tacticalReport()` consume duty
  (Subir al Ataque / Quedarse Atrás / Libertad Total) y support (Apoyo al
  Creador solo si hay ORG/ENG/F9 efectivos, Desmarque Espalda modulado
  por paceFactor, Cierre de Banda) con efectos acotados y costes.
  Neutro: Equilibrado/Relevo Natural y rol inferido → informe bit a bit.
- `league.js`: el informe expone `instr` (atk/def/rolesChanged/teamFx)
  para observabilidad (§03.11 del spec).
- `tacpro.html`: `PRO_ROLES` ganó `desc` y la ficha muestra la
  descripción breve del rol seleccionado (`#role-desc`).
- BUG REAL corregido: el botón de apoyo (`#support-grid`) nunca asignaba
  `p.support` — el apoyo era cosmético y no persistía.
- `smoke-tacpro.mjs`: nuevas aserciones — descripción de rol presente,
  duty/support persisten en `playerPrefs`, el motor lee `prefs` del plan
  activo, `instr` mueve canales y los multiplicadores/cohesión quedan en
  límites.
- Verificación: `smoke-tacpro` PASS; `smoke-tactica-real` PASS (control
  neutro bit a bit 1/1/0); `npm test` 18/18; build OK; `diff --check`
  limpio.

### Pendiente (siguientes fases)

- Fase 4: diagnóstico táctico — superioridades, contradicciones,
  distancias entre líneas, coberturas, encaje de plantilla, confianza de
  datos (hoy el asesor cubre una parte en su pestaña Diagnóstico).
- Fase 5: asociaciones (parejas/triángulos), reconversión progresiva,
  comparador de roles.
- Fase 6: herramientas extra de pizarra (trampas, permutas, desdobles,
  sobrecargas).
- Fases 7-8: asesor 100% prefijado sin campo libre + rediseño visual en
  capas con mini-pizarra.
- Receptor/remate como suceso de partido sigue abierto (spec §03.9:
  patrón probabilístico, no coreografía).
- No se hizo commit ni push; se conservaron los temporales preexistentes.

## Fase 4 del spec SEGUNDO-ENTRENADOR: diagnóstico táctico (IMPLEMENTADO)

- `tacpro.html` `analystFindings()`: cinco detectores nuevos sobre el
  estado real del plan — trampa de fuera de juego sin línea alta,
  exposición en transición (pocos jugadores con apoyo defensivo y
  transición directa), encaje posicional (jugador fuera de su
  `naturalZone` según el puente del manager), cobertura de marcaje (modo
  Al Hombre sin flechas `arrow_mark`) y confianza del dato rival
  (honestidad explícita cuando no hay informe real del oponente).
- Superficie de diagnóstico expuesta en `PCFPRO` para el harness;
  `smoke-tacpro.mjs` verifica detección contextual.

## Fases 5-8 del spec SEGUNDO-ENTRENADOR: asesor guiado (IMPLEMENTADO)

- `tacpro.html`: la conversación con el analista ya NO admite texto
  libre — se eliminaron `#analyst-order-form`, `normalizeAnalystOrder`,
  `parseAnalystOrder` y `submitAnalystOrder`. La interacción es 100%
  prefijada: categoría → pregunta guía → chips de opciones
  contextuales (`#analyst-options`, `analyst-option-chip`) → tarjetas
  resumen → panel de detalle (`#analyst-detail`) con mini-pizarra
  (`#analyst-mini-board`) y acciones Aplicar / Ver en pizarra /
  Comparar / Guardar / Descartar.
- 10 categorías: Diagnóstico, Ataque, Defensa, Dual, Jugadas, Roles,
  Asociaciones, Planes A/B/C, Rival, Energía (`analyst-topic-*`).
- `advisorCard` extendido: tags, players, evidence, benefit, risk,
  motor. `buildAdvisorCatalog` ganó generadores de asociaciones
  (parejas/triángulos por proximidad y roles), comparador de planes
  A/B/C, rival (estado honesto "sin datos" cuando falta informe),
  energía (rotaciones y gestión de esfuerzo) y reconversión posicional
  con datos (Fase 5).
- `makeAnalystPlan` ganó intents: salida, enlace, trampa,
  desdoblamiento, sobrecarga, centro; jugadas ganó combos
  counter/finish.
- `executeAdvisorAction` ganó kinds: mark (rivales fantasma OPP_COORDS),
  permuta, reconversion, plan, none.
- Estado nuevo `analystSelected/analystOption/analystSaved/
  analystDismissed` integrado en pushHistory/applyUndo y persistido por
  plan en snapshot()/applyManagerSeed().
- Bugs corregidos: lectura de formación desde `state.slots` (no
  boardSlots) en la comparativa de planes; doble-toggle de tarjeta por
  bubbling de "Ver detalle"; accesos a `card.action` blindados para
  avisos sin acción.
- `smoke-tacpro.mjs` migrado al flujo guiado: 10 temas, chips de
  opción, detalle con mini-pizarra y comparador, aplicación por panel
  de detalle; la espera del plan activo usa waitForFunction sobre el
  estado del puente (no tiempo fijo).
- Verificación: `smoke-tacpro` PASS.

### Pendiente

- **Backlog ejecutable en `docs/PENDIENTE-SEGUNDO-ENTRENADOR.md`** —
  8 tareas ordenadas (T1-T8) con archivos, spec y criterio de
  aceptación: patrón de jugada probabilístico (§03.9), especialidades
  por área (§04.7), estados mostrada/rechazada (§04.9), puntuación
  explicable (§07.7), cobertura del catálogo (§07.11), alternativas
  min/eq/max (§07.9), observabilidad agregada (§03.11) e higiene del
  árbol.
- Todo commiteado y subido: `origin/main` en `4e2d7a9`.

## Rediseño conversacional del modal del asesor (2026-12-15 noche)

Queja del usuario: al elegir una opción la conversación no cambiaba, las
cajas eran pequeñas y el chat era plano. Diagnóstico real medido: el chat
vivía colapsado en un `<details>` al fondo (opción → mensaje oculto, el
entrenador no contestaba nunca), y dentro del workspace el contexto (77px)
+ la nav envuelta en varias filas (95px) + el footer (41px) dejaban solo
369px al área principal — chat real de 130px.

Cambios en `tacpro.html`:

- Los 10 temas pasan a una rejilla compacta de dos columnas en la barra
  lateral bajo el perfil; no se envuelven en una nav horizontal larga.
- `.analyst-workspace` pasa a 3 filas: contexto / main / footer. El
  contexto se reparte en rejilla y no tiene scroll horizontal.
- `.analyst-talk` reparte chat/respuesta en `1.25fr/.75fr` fijos — el
  chat ya no puede ser aplastado por la caja de opciones; las opciones
  se desplazan dentro de su zona (`.analyst-options` overflow-y).
- Cada clic en chip produce: burbuja de usuario (verde, derecha, meta
  "TÚ") + respuesta contextual del entrenador `analystOptionReply()`
  (reconoce la elección, dice cuántas propuestas quedan y nombra la
  primera). "Más propuestas" también deja respuesta.
- Burbujas con avatar real del entrenador (`analystAvatar` = foto de
  `analystPerson()`), esquinas asimétricas, sombra; cuando un mensaje
  no lleva meta propio firma con el nombre real (no "SEGUNDO
  ENTRENADOR" genérico).
- Bugs visuales corregidos: la mini-pizarra `.advisor-mini-pitch` con
  `aspect-ratio` desbordaba su fila de grid y el texto de evidencia se
  pintaba encima — altura fija 168px centrada; el footer decía "1
  elecciones" — plurales correctos.
- Modal 880px/95vh (antes 820/92vh), resultados reparten lista/detalle
  con más espacio para el detalle y scroll vertical visible.
- CSS muerto detectado: `.analyst-reading*` ya no tiene elemento.

El feedback posterior del usuario detectó que el contexto horizontal
seguía siendo inaceptable, la revisión del plan parecía inerte y el
detalle se cortaba. La corrección actual añade:

- Contexto en cuatro celdas (sistema, plan, presión y transición), sin
  scroll horizontal; rejilla adaptativa para ventanas compactas.
- Las categorías muestran el tamaño de la tanda (máximo 7, `+` si hay
  más para pedir) en vez de alarmar con contadores de hasta 99.
- Handler directo de «Ver detalle», sin doble selección. Al seleccionar
  una propuesta se actualiza el panel y el entrenador la explica en el
  chat. El registro visible se limita a los mensajes recientes para no
  mostrar burbujas partidas.
- «Revisar coherencia del plan» abre Diagnóstico y selecciona un aviso;
  si no hay avisos, el entrenador lo explica. «Abrir diagnóstico» hace
  lo mismo sin aplicar cambios.
- Botón «Entrenar otra demarcación» en Tácticas: asigna un trabajo
  persistente por jugador; el progreso semanal reduce gradualmente la
  penalización posicional y al 100% la demarcación pasa a principal.
  Las posiciones naturales/secundarias se identifican desde `pf`/`pf2`;
  sin evidencia se permite el aprendizaje, pero progresa más despacio.
  Persiste en save/load y cruza el verano por clave estable. La evidencia
  original `pf`/`pf2` se conserva; la posición aprendida se refleja como
  principal y la original sigue visible como secundaria.
- Las propuestas de reconversión del asesor usan el mismo entrenamiento;
  ya no cambian el dibujo de golpe ni prometen una reversión con Deshacer.

Verificación: `smoke-tacpro` PASS (0 fallos, 0 errores; selección explicada,
badges de tanda acotados, cero overflow horizontal y revisión del plan),
`smoke-position-training` PASS (secundaria real → familiaridad semanal →
merma 12→0 → primaria; save/load), `smoke-tactica-general` PASS,
`smoke-tactica-real` PASS, `smoke-pf2` PASS, `npm test` 18/18 y build OK.
Capturas medidas a 1920×1080 y 1024×480: el contexto no desborda y el panel
de entrenamiento compacto cabe completo. Los warnings de scripts clásicos
y CSS runtime del build son los ya conocidos. Implementación subida a
`origin/main` en `af7c8c0`.

## Correcciones de demarcación, diagnóstico y cabecera (2026-12-15)

El feedback posterior encontró que la reconversión seguía siendo difícil de
encontrar y solo ofrecía las zonas generales DEF/MED/DEL; por eso no se podía
convertir, por ejemplo, una secundaria `CDM` en principal si la primaria era
`CB`. También faltaba una acción de jugador al abrir diagnósticos, el regreso
desde detalle no limpiaba el estado visual de selección y la ficha mostraba
código de nacionalidad junto a la bandera.

- El selector «Entrenar posición» está ahora siempre visible en la cabecera de
  Tácticas y preselecciona al jugador actualmente seleccionado. El formulario
  incluye toda la plantilla (no solo el once) y posiciones finas documentadas:
  `RB/CB/LB/RWB/LWB`, `CDM/CM/RM/LM/CAM` y `RW/LW/CF/ST`.
- Las posiciones `pf`/`pf2` se comparan por código fino. La selección diferencia
  posiciones con evidencia real de destinos sin evidencia; no inventa `pf2`.
  El progreso sigue siendo semanal; cambiar el destino antes de completar
  reasigna el trabajo. Al 100% la posición fina aprendida pasa a principal, la
  original se conserva como dato y la familiaridad reduce la merma real.
- El estado conserva `targetFine`, grupo, principal fina y evidencia. La carga
  acepta saves legados DEF/MED/DEL y `packboot` migra los campos finos al cruzar
  temporada.
- El aviso «juega lejos de su zona» identifica al jugador, permite cambiar su
  rol desde el detalle y ofrece «Acercar a su zona» como acción distinta. «Editar
  jugador en pizarra» selecciona su ficha para el resto de controles. La ficha
  ya no deshabilita el selector de rol si el rol previo falta o es desconocido.
- «Volver a propuestas» quita `.has-selection` y restaura la lista sin aplicar
  ni descartar. La bandera del jugador se renderiza con el SVG compartido, sin
  el código ISO visible.
- La franja de KPI/planes/acciones de Tácticas adopta la referencia del usuario:
  paneles compactos, valores destacados, bordes azules y botones en una sola
  línea; conserva el marco fijo del manager y no añade scroll horizontal.

Verificación de esta tanda: `smoke-tacpro` PASS (incluye volver a propuestas,
selector de rol desconocido, diagnóstico de zona, cambio de rol y acción de
acercamiento; cero overflow a 1920 y 1024), `smoke-position-training` PASS
(secundaria real CB→CDM, 10→2 de merma observada, promoción fina y save/load),
`smoke-tactica-general` PASS, `smoke-tactica-real` PASS, `smoke-pf2` PASS,
`npm test` 18/18, `npm run build` OK y `git diff --check` limpio. Los avisos
esperados de scripts clásicos/CSS en build no cambian. Este lote queda sin
commit ni push.

## Reajuste del asesor compacto (2026-12-15)

Feedback: el bloque de opciones se veía caótico, el panel derecho dejaba un
gran hueco bajo la primera tarjeta y «Ver detalle» no ofrecía una vuelta clara.
Se conserva la conversación guiada: sin campo libre ni textos nuevos de
propuesta; se elimina la frase «Vamos por partes».

- En la lista, las propuestas usan todo el alto disponible y el panel de
  detalle vacío desaparece. Al abrir una propuesta, el detalle ocupa el área
  completa y «Volver a propuestas» queda pegado arriba durante el scroll.
- Cuando solo hay una propuesta, la tarjeta muestra también un resumen de
  evidencia, beneficio, coste y efecto, usando los mismos datos del detalle;
  así no queda una tarjeta pequeña perdida en un panel grande.
- En la conversación compacta, las opciones pasan a una cuadrícula ordenada
  de botones rectangulares, con más espacio para leer y sin scroll horizontal.
  Se da algo más de ancho a propuestas que al chat en el modo compacto.

Verificación: `smoke-tacpro` PASS, incluyendo lista/detalle/regreso en vista
compacta, botón de vuelta pegajoso y ausencia de desbordamiento a 1024×485 y
1024×640. Captura actual: `artifacts/visual/tacpro-analista-reorganizado-1024x640.png`.
Este ajuste sigue sin commit ni push.

## Demarcación de ocupación en el detalle (2026-12-15)

El usuario aclara que el editor del diagnóstico debe elegir una demarcación a
ocupar, no un rol táctico. El detalle muestra ahora ese selector y conserva por
separado la acción directa de acercar al jugador a su zona natural.

- Las opciones vienen de las definiciones finas del motor (`POSITION_FINE`):
  etiqueta y código, profundidad y carril. No se mantiene un catálogo paralelo
  ni se deduce la primaria a partir de una opción elegida.
- «Aplicar demarcación» cambia la ubicación ofensiva de la ficha en la pizarra;
  no cambia el rol ni convierte esa demarcación en principal. Para eso sigue
  existiendo el entrenamiento semanal.
- El selector se preselecciona por la demarcación geométricamente más cercana a
  la ubicación táctica actual. Cambiar de opción no muta nada hasta aplicarla.
- Se conservan la cuadrícula compacta de opciones y el detalle con regreso
  pegajoso. No se añaden textos de conversación; se mantiene el flujo guiado y
  desaparece «Vamos por partes».

Verificación: `smoke-tacpro` PASS (0 fallos, 0 errores). El selector contiene
exactamente las definiciones del motor; elegir `CDM` mueve la ficha a su
profundidad/carril sin cambiar rol ni posición principal; «Acercar a su zona»
sigue reduciendo la distancia; regreso desde detalle y vistas compactas pasan.
Capturas: `artifacts/visual/tacpro-analista-demarcacion-detalle.png` y
`artifacts/visual/tacpro-analista-reorganizado-1024x640.png`.

## Recomendaciones en tandas breves (2026-12-15)

Se simplifica lo que aparece de entrada, sin quitar los temas ni las jugadas
avanzadas: el asesor enseña dos o tres recomendaciones como máximo y deja las
siguientes detrás de «Más propuestas». El detalle conserva la explicación
completa; las tarjetas usan un resumen de una sola frase.

- El tamaño visible de tanda se limita a tres (dos en niveles iniciales).
  «Más propuestas» revela el siguiente grupo, sin apilar de golpe toda la cola.
- Al elegir una opción prefijada, se limpia la selección anterior, la cola se
  ajusta al filtro y se completa con alternativas que sí encajan. La respuesta
  del entrenador habla del grupo visible, no de propuestas ocultas.
- Se retiran los grupos de criterio que no alteraban la cola. Los filtros
  restantes se aplican al catálogo real antes de mostrar tarjetas.
- Las tarjetas resumen usan el beneficio o la primera frase existente del
  diagnóstico, con tope de longitud; evidencia, riesgos y efectos siguen en el
  detalle. No se añaden mensajes de asesor ni opciones libres.

Verificación: `smoke-tacpro` PASS (0 fallos): el filtro «Ruptura al espacio»
solo deja secuencias de ruptura, la respuesta cambia, la primera tanda no
supera tres, «Más propuestas» muestra otra tanda y las acciones siguen
aplicándose. `npm test` 18/18, `npm run build` OK y `git diff --check` limpio.
Los avisos de scripts clásicos y `css/styles.css` no encontrado son los
esperados del build actual. No hay commit ni push.

## Conversación compacta y esquemas de plantilla (2026-12-15)

El asesor vuelve a mostrar la conversación como eje visual, con las opciones
en una cuadrícula que cabe en la altura disponible. La propuesta del usuario
de no necesitar scroll se aplica al bloque de opciones en tamaños compactos;
el formulario de entrenamiento también cabe completo y no queda bajo el pie.

- Se añade el tema «Esquemas», con filtros por equilibrio, control, ataque o
  seguridad. El sistema activo se excluye; las alternativas del catálogo se
  comparan con la plantilla completa:
  cuenta las demarcaciones naturales disponibles y agrega la calidad de los
  perfiles para los puestos compatibles. La explicación muestra cobertura y
  distribución DEF/MED/DEL; no recomienda el esquema activo.
- Las opciones siguen siendo prefijadas; elegir una produce una respuesta
  contextual y actualiza la cola. Se mantienen jugadas y presión avanzadas
  bajo demanda, sin ampliar la tanda inicial de dos o tres propuestas.
- La vista previa del detalle dibuja el once con las coordenadas del sistema
  recomendado. «Aplicar esquema» usa la misma ruta real que el selector de
  sistemas (`PCFPRO.onApplyPredefined` → `L.setFormation`), guarda la identidad
  del preset por plan y cambia las posiciones del modelo. El id del preset,
  la formación activa y los perfiles de toda la plantilla forman parte del
  contexto: al cambiar sistema o plantilla se genera una cola nueva.
- El detalle compara el sistema actual con el propuesto y explica el encaje.
  No ofrece una acción de «ver en pizarra» que cierre el asesor ni cambia el
  plan al abrir el detalle. Se retiran filas repetidas del título/beneficio y
  la mini-pizarra completa queda visible en el detalle compacto.
- Las tarjetas reparten el alto disponible de la columna de propuestas. La
  cuadrícula de opciones no necesita scroll vertical ni horizontal a 1024×485
  ni 1024×546; en modo de entrenamiento se oculta la pregunta redundante, se
  colocan los selectores en dos columnas y se mantienen visibles las acciones.

Verificación: `smoke-tacpro` PASS (0 fallos), incluido el flujo de recomendar,
previsualizar y aplicar un esquema, comprobar las coordenadas y la formación
del motor, y exigir una nueva lista; prueba de opciones sin scroll a 1024×485
y 1024×546. `smoke-position-training`
PASS: asignación, avance semanal, promoción fina y save/load; compara la merma
antes/después en la misma coordenada de pizarra. `audita-asesor.mjs`: 528 celdas,
0 inviables, 0 alarmas, 0 errores; Esquemas devuelve 10 alternativas en todos
los niveles. `npm test` 18/18, build OK y `git diff --check` limpio. Capturas:
`artifacts/visual/tacpro-analista-sin-scroll-1024x485.png`,
`artifacts/visual/tacpro-analista-sin-scroll-1024x546.png`,
`artifacts/visual/tacpro-analista-esquemas-1024x546.png` y
`artifacts/visual/tacpro-analista-esquema-detalle-1024x546.png`. Sin commit ni
push.

## Asesor simplificado y demarcación visible (2026-12-15)

La vista inicial del Segundo entrenador queda reducida a cinco temas que se
entienden a simple vista: Avisos, Ataque, Defensa, Esquemas y Planes A/B/C.
Las categorías avanzadas dejan de ocupar la navegación y las propuestas
básicas enseñan dos ideas como máximo; el tema de planes muestra sus tres
tarjetas juntas. Guardar, descartar y simular no compiten con la acción
principal en los temas básicos.

- Las tarjetas usan una acción por idea y resumen con vocabulario común. Las
  propuestas de ataque/defensa modifican anchura, salida, carril, bloque o
  presión del plan real al aplicarlas; no generan jugadas avanzadas por
  defecto. «Más ideas» sigue disponible cuando queda otra tanda.
- Plan A/B/C se explica como tres tácticas guardadas sin función prefijada:
  el plan resaltado es el que se usará al jugar. Cada tarjeta enseña esquema,
  bloque, salida y jugadas guardadas. Activar otra opción llama al cambio real
  de slot y actualiza las recomendaciones del tema actual. Los botones de la
  cabecera dicen «Plan A», «Plan B» y «Plan C»; seleccionar cualquiera guarda
  automáticamente la partida. Aplicar una recomendación de plan muestra la
  confirmación en el plan que acaba de activarse, no en el anterior.
- Aplicar una recomendación del asesor sincroniza la pizarra con el manager y
  graba la partida automáticamente. El manager muestra su aviso de guardado;
  no hace falta pulsar después «Guardar» para conservar ese cambio.
- El detalle de «Acercar a [jugador] a su zona» dibuja la posición actual en
  naranja, la zona natural en verde y el trayecto entre ambas; el número de
  puntos queda en el gráfico y en la explicación. La banda de métricas ahora
  es una sola franja y las cuatro estadísticas de la ficha del jugador se
  mantienen en una línea.
- El asesor y la ficha del segundo entrenador dejan de mostrar lectura,
  confianza o comentarios del próximo rival; ese análisis queda en «Ver
  rival» del menú Manager. El arranque de Tácticas ya no inserta el informe
  rival en el registro de la pizarra, y los mensajes antiguos del asesor se
  limpian al cargar si mencionan al rival actual o pertenecen a un tema oculto.
- La navegación oculta usa tanto el atributo `hidden` como una regla CSS
  explícita; las pestañas avanzadas ya no reaparecen por la regla de `display`
  del botón.
- La ficha del jugador en Tácticas incluye «Demarcación a ocupar». El selector
  usa las definiciones del motor y modifica solo su ubicación táctica en el
  plan; no cambia el rol ni la posición principal. «Entrenar posición» sigue
  siendo el camino gradual para convertir una secundaria en principal.

Verificación:

- `smoke-tacpro`: PASS, 0 fallos y 0 errores. Cuenta pestañas realmente
  visibles, inserta un chat legado con el rival para probar que se elimina y
  comprueba que el registro táctico no muestra el informe. También valida la
  aplicación real de presión/ataque/esquema/plan, el texto de A/B/C, el
  guardado automático y la actualización del chat al activar un plan, los
  botones manuales Plan A/B/C, el gráfico actual→zona natural, el selector de
  demarcaciones del motor, el acceso al entrenamiento y el regreso desde
  detalle. Los viewports 1024×485, 1024×546 y 1024×640 no presentan scroll en
  las opciones.
- `smoke-position-training`: PASS. Un jugador con secundaria `CDM` progresa
  durante 15 jornadas, pasa de `CB` a principal `CDM`, reduce la merma del
  motor y conserva el estado en save/load.
- `audita-asesor.mjs`: 528 celdas, 0 inviables, 0 alarmas y 0 errores de
  página.
- `npm test`: 18/18; `npm run build`: correcto; `git diff --check`: limpio.
  El build mantiene los avisos esperados por scripts clásicos y la hoja
  `css/styles.css` resuelta en runtime.

Capturas actualizadas en `artifacts/visual/`: `tacpro-analista-sin-scroll-1024x485.png`,
`tacpro-analista-sin-scroll-1024x546.png`,
`tacpro-analista-esquemas-1024x546.png`,
`tacpro-analista-demarcacion-detalle.png` y
`tacpro-manager-1024x485.png`. Sin commit ni push.

## Esquemas bajo demanda y menos ruido (2026-12-15)

El usuario señaló que la lista de sistemas saturaba la vista y que, al aplicar
uno, no quería recibir más alternativas sin pedirlas.

- La lista de recomendaciones básicas muestra dos tarjetas por tanda. «Más
  ideas» avanza a la tanda siguiente en vez de acumular tarjetas anteriores.
  En Esquemas el botón se llama «Más sistemas» y cada página muestra como
  máximo dos opciones.
- Al aplicar un sistema, Esquemas queda en pausa para ese plan táctico. La
  vista mantiene una tarjeta compacta con el sistema activo y no ofrece otros
  hasta que se pulsa «Ver otros sistemas» o se elige otro filtro de estilo.
  La pausa se conserva en el estado del slot y sobrevive a guardar/cargar y a
  cambiar de plan.
- Las respuestas repetidas de chat que acompañaban cada clic en «Más ideas»
  se eliminaron. También se limpian esas burbujas antiguas al abrir una
  partida; el cambio de página ya hace evidente que llegó otra tanda.

Verificación: `smoke-tacpro` PASS (0 fallos y 0 errores): máximo dos sistemas
por tanda, sin apilado ni burbuja repetida; aplicar guarda el sistema y pausa
las sugerencias; «Ver otros sistemas» las reactiva solo tras el clic. Capturas:
`artifacts/visual/tacpro-analista-esquemas-1024x546.png` y
`artifacts/visual/tacpro-analista-esquemas-pausado-1024x546.png`. Sin commit ni
push.

## Informe de idoneidad del asesor actualizado (2026-12-15)

`docs/INFORME-TACTICAS-Y-ASESOR.md` quedó reescrito como referencia de
idoneidad del Segundo entrenador. Documenta la conversación por temas y
opciones, los tipos de respuesta, las acciones reales de cada tarjeta, la
puntuación y persistencia, la influencia de nivel/especialidad, la diferencia
entre superficie visible y catálogo interno, las mini-pizarras/vista previa y
la acumulación de jugadas compatibles.

- El informe distingue expresamente los cinco temas básicos visibles —Avisos,
  Ataque, Defensa, Esquemas y Planes A/B/C— de las familias internas ocultas
  —Dual, Jugadas, Roles, Asociaciones, Rival y Energía—. La capacidad de
  acumular jugadas queda documentada como capacidad interna verificada, no
  como flujo expuesto en la vista simplificada.
- Se citan como evidencia visual `tacpro-analista-esquemas-1024x546.png`,
  `tacpro-analista-esquema-detalle-1024x546.png`,
  `tacpro-analista-demarcacion-detalle.png`,
  `tacpro-analista-jugada-detalle.png` y
  `tacpro-analista-esquemas-pausado-1024x546.png`; todas existen en
  `artifacts/visual/`.
- No se tocó código para esta actualización documental. `git diff --check` del
  informe está limpio. Sin commit ni push.

## Mapa de demarcaciones en los desplegables (2026-12-15)

Los tres selectores de demarcación muestran ahora una mini-pizarra de
referencia (el típico esquema del campo) que se actualiza al cambiar la
opción elegida:

- «Demarcación a ocupar» en la ficha del jugador: el mapa queda bajo el
  selector y marca la posición actual del jugador en naranja y la elegida
  con aro verde + código.
- «Ajuste rápido» del detalle del asesor: mismo mapa bajo el selector.
- «Nueva posición principal» en Entrenar posición: marca en naranja la
  posición principal actual (según su fine registrada) frente al destino
  elegido.

Implementación: `POSITION_FINE_SPOTS` espeja la geometría `POSITION_FINE`
del motor (league.js depth/lane·100) y `positionMapSvg()` reutiliza el
estilo de las mini-pizarras del asesor. Sin texto libre nuevo.

Verificación: `smoke-tacpro` PASS (0 fallos/0 errores); captura
`artifacts/visual/tacpro-demarcacion-mapa.png`. Sin commit ni push.

## Resumen de trabajos posicionales (2026-12-15)

El panel «Entrenar posición» del asesor abre ahora con una sección
«Trabajos posicionales en curso»: cada fila muestra el jugador, la ruta
`principal → destino` (códigos finos), barra de progreso y porcentaje — o
«Principal» en verde cuando el trabajo ya se completó. Pulsar una fila
selecciona ese jugador en el formulario para ver su nota y su mapa.

- Los datos salen del estado real: `PCFPRO.positionTrainingOf(id)` (o el
  `positionTraining` sembrado por jugador), que ya distingue progreso,
  completado, evidencia y `primaryFine`. Las filas completadas se quedan
  abajo; el registro `S.positionTraining` se conserva tras el 100%.
- La mini-pizarra del panel ahora ocupa todo el ancho (naranja = principal
  actual, aro verde = destino elegido), igual que los otros dos
  desplegables de demarcación.

Verificación: `smoke-position-training` PASS completo (asignación,
evidencia secundaria, progreso por jornadas, promoción `CB → CDM`,
save/load); `smoke-tacpro` PASS previo con el mapa nuevo; sintaxis y
`git diff --check` limpios. Captura:
`artifacts/visual/tacpro-trabajos-posicionales.png`. Sin commit ni push.

## Estimación de media en entrenamiento + tema Jugadas (2026-12-15, tarde)

**Estimación de merma y ritmo** — el panel «Entrenar posición» responde
ahora a la pregunta del míster: cuánta media pierde el jugador si ocupa la
demarcación hoy, qué media recupera al completar y cuántas jornadas faltan
con el preparador actual.

- `L.positionTrainingEstimate(id, target)` (league.js) replica la
  geometría de `proXiAffinity`: devuelve `penalty`, `dist`,
  `effectiveMed`, `med`, `weekly`, `weeks`, `prepLevel`, `prepName`,
  `injured` y `evidence`. El nivel del preparador gobierna la VELOCIDAD
  (ritmo semanal vía `prep = 0.7 + 0.15·level`), nunca el techo — al
  100% la media es siempre la plena. Lesionado → trabajo pausado.
- Puente `pro.positionTrainingEstimate` en app.js (pageId→realId).
- Nota con borde dorado bajo el formulario + distintivo `−X` en cada
  fila de «Trabajos posicionales» solo cuando hay merma real.

**Tema Jugadas resucitado como básico** — el asesor vuelve a ofrecer
jugadas: tab visible junto a los cinco temas base, opciones prefijadas
«Ver todas / Salida desde atrás / Progresión por banda / Combinación
interior / Ruptura al espacio / Centro y remate / Jugadas avanzadas»
(desborde, superioridad, trampa, presión y permuta solo bajo el filtro
avanzado). Título amigable `advisorSequenceTitle` («Progresión por banda
izquierda · Darío Silva»), detalle con mini-pizarra de flechas,
comparación «Pasos en pizarra → +N» y filas Qué ensaya / Participan /
Dónde queda / Efecto en el motor / Cómo la puntúo. Aplicar empuja los
pasos a `playSteps` — varias jugadas compatibles se acumulan, no se
borran.

**Contratos del smoke actualizados** (smoke-tacpro.mjs): los temas
visibles pasan de 5 a 6 (jugadas incluida); «Más propuestas» verifica la
tanda deslizante (ids nuevas, ≤3) en vez de la cola acumulativa del
modelo avanzado; T4 compara el título del detalle contra el título
MOSTRADO en la tarjeta (los temas básicos simplifican el título interno).

Nota de depuración: el `state.assistant === null` que bloqueaba la
sonda anterior era un falso negativo por timing — el probe evaluaba el
iframe antes de que terminara `seedTacPro`. Con
`waitForFunction(!card.hidden)` la siembra está completa y el asesor
abre normal.

Verificación en vivo (carrera Real Madrid 2000/01): tab Jugadas visible,
3 tarjetas reales, aplicar → 4 pasos nuevos en `playSteps` y
autoguardado «Liga grabada»; estimación «En Pivote defensivo: ya podría
ocuparla sin merma (media 74). Con X (nivel 2) tardaría ~30 jornadas»;
asignar crea la fila «Txomin Larrainzar CB → CDM 0%».
`smoke-tacpro` PASS · `smoke-position-training` PASS · `npm test` 18/18
· `git diff --check` limpio. Capturas: `artifacts/visual/probe-jugadas*.png`,
`probe-estimate*.png`. Sin commit ni push.

## Pantalla dedicada de desarrollo posicional (2026-12-13)

El entrenamiento de demarcaciones sale del modal del asesor y pasa a ser
una pantalla propia `modal-training` («DESARROLLO POSICIONAL»), del
mismo tamaño y patrón que `modal-analyst`.

**Layout:**
- Izquierda (`#training-roster`): toda la plantilla de campo. Cada fila
  `#num`, nombre, MED destacada en dorado y estado — sin trabajo:
  principal actual; con trabajo: ruta `CB → CDM` + barra + `%`
  («lesionado» pausado, «Principal» en verde al completar). Cabecera
  «Plantilla · N trabajos activos». Clic selecciona.
- Derecha: `.training-hero` (foto con fallback de iniciales, bandera,
  nombre, `dem · rol · principal actual`, MED destacada, sello
  «Lesionado») y `.training-stage` a dos columnas:
  - `#training-map`: `positionMapSvg` ahora interactivo — cada
    demarcación del motor es clicable (`amp-hit` r=6.5 transparente con
    `data-code`, teclado Enter/Espacio, `aria-label`). Naranja =
    principal actual, aro verde + código = destino, atenuadas = sin
    evidencia (`options.dimmed`), `options.evidence` marca las demás.
    Con `onPick` el svg lleva `is-interactive` y los elementos no
    clicables pierden `pointer-events` para que el aro de destino no
    tape el clic.
  - `.training-detail`: «Destino elegido» + título `label (code)`,
    badge de evidencia (natural registrada / secundaria real / sin
    evidencia), nota `is-estimate` (merma hoy, media plena al completar,
    ~jornadas con el preparador actual), estado del trabajo + barra,
    `#training-assign` (dorado, «Asignar/Continuar entrenamiento») y
    `#training-feedback` inline (verde ok / rojo error).

**Cableado:**
- `#btn-position-training` (barra) y `#analyst-position-training`
  (perfil del asesor) llaman a `openTrainingModal(selectedPlayerId)` —
  ya no depende de que haya segundo entrenador (antes la plaza vacante
  impedía entrenar).
- El flag `analystPositionTraining`, `enterPositionTrainingMode`,
  `renderPositionTrainingOptions` y el CSS `.analyst-position-mode` /
  `.analyst-training-job*` desaparecen — una sola superficie, sin
  duplicidad.
- `finishModalClose` restaura foco a `trainingReturnFocus`; el handler
  de Escape/Tab se generalizó al último `.modal-bg.open` (vale para
  todos los modales).
- Estado: `trainingPlayerId`, `trainingTarget`, `trainingReturnFocus`.
  Selección por defecto del destino: trabajo activo > mejor evidencia
  (secundaria > registrada > primera). Clic en la demarcación actual →
  feedback «ya es su principal».

**Contratos de smoke actualizados:** ambos usan `#modal-training.open`,
`.training-row[data-player]`, `#training-map .amp-hit[data-code]` y
`#training-assign`. OJO: `SVGElement` no tiene `.click()` — en
`evaluate` hay que usar `dispatchEvent` o el locator de Playwright. Tras
cerrar el modal hay que esperar `!#modal-training.open` (animación de
barrido) y abrir el asesor con `#assistant-card` antes de
`selectAdvisorTopic` (antes venía abierto por el botón de entrenar).

Verificado en vivo (carrera 2000/01): 18 filas, 14 demarcaciones
clicables, selección Fernando Sanz → CDM muestra «Secundaria real del
jugador» + «ya podría ocuparla sin merma (media 75)… ~15 jornadas»,
asignar crea `CB → CDM 0%` y la fila de plantilla refleja la ruta.
`smoke-tacpro` PASS · `smoke-position-training` PASS · `npm test` 18/18
· `npm run build` ok · `git diff --check` limpio. Captura:
`artifacts/visual/tacpro-pantalla-entrenamiento.png`. Sin commit ni push.

## Desarrollo posicional: selector + factores + pausa (sesión siguiente)

Dos iteraciones más sobre la pantalla `modal-training` «DESARROLLO
POSICIONAL»:

1. **Pausa/reanudar real.** `setPositionTraining` guarda `paused:false`;
   nuevo `L.pausePositionTraining(id, paused)` (exportado ~4648, puente
   `pro.pausePositionTraining` en app.js ~784). `trainWeek` (~1783)
   salta los `item.paused`; `normalizePositionTraining` y el save/load
   propagan el flag. Botón en la pantalla alterna «Pausar
   entrenamiento»/«Continuar entrenamiento» solo con trabajo activo;
   la fila muestra `· pausado` y el detalle la nota correspondiente.
   Verificado: pausado → pts congelados a través de jornadas; reanudado
   → 0→15 pts en 3 jornadas; `persisted:true`.

2. **Selector explícito de demarcación + estadísticas.** El detalle del
   destino sustituye la antigua nota `.is-estimate` por:
   - `<select id="training-target-select">` con las 14 demarcaciones
     etiquetadas con su evidencia («· secundaria real», «· sin
     evidencia»…), sincronizado en ambos sentidos con los clics del
     mapa (`trainingTarget`).
   - Bloque `.training-stats` con tres números grandes: **Media hoy**
     (media efectiva en el destino ya, con la merma de hoy), **Media al
     completar** (la plena al 100%, manda solo el jugador) y
     **Jornadas estimadas** con el preparador actual.
   - Bloque `.training-factors` «Cómo influye»: evidencia (primaria
     1.25×, secundaria 1×, sin evidencia 0.75× del ritmo), distancia
     entre demarcación natural y destino (merma 18/30 o escalada),
     nivel del preparador (acelera, nunca cambia el techo) y edad.
   Todo viene de `L.positionTrainingEstimate` (penalty, dist,
   effectiveMed, med, weekly, weeks, prepLevel, prepName, evidence) —
   misma geometría que `proXiAffinity`. CSS ~1480.
   Captura: `artifacts/visual/tacpro-entrenamiento-detalle.png`.

Verificado en vivo: Fernando Sanz → CDM muestra «75 hoy / 75 al
completar / ~15 jornadas», factores «es secundaria real… dentro de su
zona (sin merma)… Emilio Marin (nivel 2) marca el ritmo». Flujo
asignar→pausar→reanudar re-verificado tras el cambio. `smoke-tacpro`
PASS · `smoke-position-training` PASS · `npm test` 18/18 ·
`git diff --check` limpio. Sin commit ni push.

## Desarrollo posicional: cambio de destino + fotos (misma sesión, tarde)

Dos arreglos sobre `modal-training`:

1. **Bug real: con trabajo activo no se podía cambiar el destino.** La
   preselección pisaba `trainingTarget` con `status.target` en CADA
   render — pinchar otra demarcación (campo o desplegable) repintaba y
   volvía al destino del trabajo. Ahora solo se auto-elige si la
   selección actual no es válida (al cambiar de jugador); con trabajo
   activo se preselecciona su destino una vez y el míster puede mirar
   otro libremente.
2. **Cambio de destino en mitad de un trabajo.** `switchJob` = trabajo
   activo/pausado hacia otro destino. El botón dice «Empezar
   entrenamiento» (el setter del motor ya reemplaza el registro con
   pts:0), aviso `.is-warn` naranja: «empezar este trabajo abandona el
   de X — se perderá el N% acumulado», y el feedback confirma lo
   perdido. Mismo destino sigue siendo Pausar/Continuar; completado,
   «Ya es su posición principal».
3. **Fotos en la plantilla.** Helper `makeFace(who, cls)` compartido
   (foto real vía `makeAvatar`, iniciales si no la hay): `.training-face`
   en el hero y `.training-row-face` (26×32, ocupa las dos filas de la
   celda) en cada fila de la lista.

Verificado en vivo: Fernando Sanz con trabajo CDM activo → clic en RB
del campo → select=RB, aviso naranja «se perderá el 0% acumulado»,
botón «Empezar entrenamiento» → nuevo trabajo RB 0% y feedback con lo
perdido; 18 filas con cara (7 con foto real, resto iniciales).
`smoke-tacpro` PASS · `smoke-position-training` PASS · `npm test` 18/18
· `git diff --check` limpio. Captura:
`artifacts/visual/tacpro-entrenamiento-switch.png`. Sin commit ni push.

## Desarrollo posicional: cancelar + roles + camisetas (misma sesión, noche)

Tres mejoras más sobre `modal-training` y la tabla de Tácticas:

1. **Cancelar trabajo.** Nuevo `L.stopPositionTraining(id)` (borra el
   registro; rechaza 'sin-trabajo'/'completado' — un trabajo terminado
   ya fijó la principal), exportado y puente `pro.stopPositionTraining`.
   Botón «Cancelar trabajo» junto a Pausar/Continuar cuando el destino
   elegido es el del trabajo activo (`sameJob`): doble clic — el primero
   arma la confirmación («¿Seguro? Se perderá el N% — pulsa otra vez»),
   el segundo ejecuta y el feedback confirma lo perdido. El aviso de
   cambio de destino distingue 0% («todavía estaba al 0%»).

2. **Modelo de roles honesto.** `p.pf` = histórico (nunca se toca);
   al completar un trabajo fino, el principal anterior pasa a `pf2`
   (secundaria registrada real) y el destino sale de pf2. Puente añade
   `historicalFine` y pf2 sube a 4 entradas. Ficha: chips — principal
   en naranja («· principal e histórico» si coincide), histórico en
   gris punteado cuando difiere, secundarias en azul. Filas de la
   plantilla: `· +N` cuando tiene más demarcaciones registradas.
   Verificado en vivo (17 jornadas): CB→CDM completa → pf2 [CDM] pasa a
   [CB], pf sigue CB, principal CDM.

3. **Camiseta con dorsal** (`shirtNum`, ~3309): SVG de camiseta con el
   número dentro, solo en `modal-training` (filas de la plantilla y
   hero junto a la foto). La tabla de Tácticas se REVIRTIÓ a número
   plano a petición del usuario («en tácticas déjalo como estaba»).
   Los pines del campo se quedan como marcadores circulares (no son
   dorsales, son posiciones).

Verificado: cancelar arma→confirma→borra (status null, feedback con %),
29 camisetas renderizadas, chips correctos. `smoke-tacpro` PASS ·
`smoke-position-training` PASS · `npm test` 18/18 · `git diff --check`
limpio. Captura: `artifacts/visual/tacpro-entrenamiento-roles.png`.
Sin commit ni push.

4. **Canonización de nacionalidades** (sesión: «fede valverde no tiene
   bandera»). Los SeasonPacks traen `nationality` en formatos salvajes
   (906 valores distintos): trigramas FIFA (`JAP`, `PRY`), nombres en
   EN/ES/FR/NL/TR (`Uruguay`, `Drapeau du Mexique`, `Vlag van Estland`,
   `Çekya`), prefijos «bandera de», emoji y sufijos de era de bandera
   (`HND 1949-2022`). Ampliado `ALI_NAT_MAP` (app.js ~1317) con todas
   las variantes observadas de países con bandera dibujada y `natCanon`
   (~1374) ahora quita el prefijo de idioma, el sufijo de años y
   resuelve compuestos por primera parte reconocida («Chile Argentina»
   → CHI). OJO: `natCanon` alimenta también el cómputo de extranjeros
   (`ALI_EU`/EXT ~1690) — un «LTU» sin mapear contaba como no-UE.
   Resultado de la auditoría (sonda temporal, borrada): de 906 valores
   solo quedan sin bandera ~406, todos países SIN arte dibujado en
   `flag-icons.js` (~90 banderas; SCO/WAL/NIR/KEN canonizan pero no
   tienen dibujo — el recuadro neutro punteado es la salida honesta).
   Verificado en vivo Real Madrid 2024/25: Valverde («Uruguay»→URU)
   con bandera en tabla y hero; 0 filas rotas. `smoke-tacpro` PASS ·
   `smoke-position-training` PASS · `npm test` 18/18 · diff limpio.
   Captura: `artifacts/visual/tacpro-valverde-flag.png`. Sin commit.
   Posible continuación: dibujar más banderas (SCO/WAL/NIR son las de
   mayor tracción: jugadores británicos abundan).

5. **Retirada de «Demarcación a ocupar» del panel de jugador**
   (petición directa: «yo quitaba esa opción de ahí, ya la tenemos en
   entrenar posición»). Eliminada la tarjeta `.occupation-select-card`
   de Tácticas (markup + `renderOccupationMap` + listeners + CSS) — el
   ajuste de demarcación en el plan se hace desde la pantalla
   DESARROLLO POSICIONAL o el ajuste rápido del asesor. De propina se
   arregló el bug que la motivaba: el `<label>` envolvente reenviaba
   los clics cercanos al `<select>` (también en «Rol táctico», ahora
   `.role-head`, y en el label del editor del asesor, ahora
   `.editor-label`). El ajuste rápido del asesor (solo findings de
   temas avanzados) conserva el editor y ahora ofrece también
   «Portero (GK)» — `positionMapSvg` admite `options.spots` extra
   (GK_SPOT [8,50]); `POSITION_TRAINING_LABEL.GK = 'Portero'` solo
   etiqueta, no es destino entrenable (no está en POSITION_FINE).
   Smoke actualizado: fuera aserciones del selector del panel, nuevo
   `panelSelectorRemoved`, label del rol por `.role-head span`.
   `smoke-tacpro` PASS · `smoke-position-training` PASS ·
   `npm test` 18/18 · diff limpio. Sin commit.

## Sesión 2026-12-19 (línea empleados, tarde): REJILLA RE-GEOMETRIZADA a la referencia PCF
- Cambio visual de `.empcard` (app.js ~3423-3490 + styles.css ~5790-5890):
  la tarjeta pasa a FRANJA HORIZONTAL plana (min-height 126px, display:flex):
  retrato circular (64px) sobresale por el borde IZQUIERDO a media altura
  (left:-24px + translateY(-50%); la rejilla gana padding-left 40px y
  column-gap 44px para acogerlo), pestaña de rol inclinada sigue arriba,
  y el cuerpo se parte en dos zonas — `.empcard__id` (57%): nombre+estrellas,
  especialidad, sueldo+fuerzas, acciones en tabs inclinados (clip-path
  paralelogramo en `.empg-btn`, sin border-radius) — y `.empcard__side`
  (43%): aprendizajes/chips/investigación/alertas centrados, oscuro vacío
  si no hay datos (como la zona vacía de la referencia). Vacante: misma
  geometría, side vacío.
- Cuidados: `.empcard` lleva display:flex para que `.empcard__body` (flex:1)
  estire y la tarjeta crezca con el contenido (si no, los botones desbordan
  el borde inferior). `empcard__fuerzas` son spans `.empcard__fz` nowrap por
  atributo (el wrap nunca parte «Nombre 45»).
- `smoke-empleados-grid` TODO VERDE tras el cambio. OJO si se toca la
  geometría: el smoke solo consulta clases, la semejanza la juzga el usuario.
- EXTENDIDO misma tarde: cabecera de la referencia CLONADA entera —
  `.empg-top` (banda: trofeo `L.COMPS.liga.trophy` + «Primera división» /
  `D.leagueName` / `fxLabel(fixture)` a la izquierda; próximo partido
  `L.fixtureAt(s.ev)` con escudos `G.crest` + `coachOf` (nombre del mánager
  en tu club, entrenador/Ordenador en el rival) y «VS» dorado en el centro;
  mini-calendario del mes del `event.date` con el día marcado en oro a la
  derecha) + insignia `.empg-mgr` con `D.userManager`. `.scr__head` se
  oculta solo en esta pantalla (`:has(.empg)`), como ya hacía `.scr__foot`.

## Sesión 2026-12-21: EMPLEADOS — fusión «cabecera del juego + listado pro»
- Petición directa con archivo de referencia:
  `Downloads/empleados_fusi_n_cabecera_del_juego_listado_pro.html` — la
  pantalla se rehace con esa fusión: cabecera metálica del JUEGO + listado
  pro de 3 columnas. Conserva TODO el dato dinámico y los contratos de los
  smokes (clases `.empcard__*`, `data-role`, acciones `empleado`/`renew-staff`/
  `fire-staff`, vacante `[data-open="contratar"]`).
- Marcado nuevo en `empleados()` (app.js ~3393-3560):
  · `.empg-bar` — cabecera del juego: mismo esqueleto del escritorio
    (`.team`/`.crest-bay`/`.team__name`/`.chip`/`.team__manager`/
    `.fixture`/`.datebar`/`.capsules`/`.capsule`) con los datos del evento en
    vista (`s.view`): equipos, `dateHtml`, `compName`, semana; los capsules
    son botones `data-open` (clasificacion/competicion y calendario).
    Sin ids para no duplicar los del desk. La cabecera genérica `.scr__head`
    sigue oculta solo aquí (`:has(.empg)`).
  · `.empg-strip` — franja del mánager: avatar (svg persona), tab con
    `D.userManager`, KPIs reales: Contratados ocupados/total, Masa salarial
    (`empCost`), Alertas (puestos con alerta: último año, jubilación, no
    renovará). Claves i18n nuevas: «Contratados» y «Alertas» (7 idiomas).
    Sinergias NO se pinta: la mecánica no existe (honestidad F7).
  · `.empcard` = grid `62px 1fr`: `.empcard__avatar` circular (62px, borde
    th4) + `.empcard__body` (margin-left -18px, padding-left 24px) con
    `.empcard__tab` (banda-rótulo th4→th9, clip-path) y `.empcard__box`
    (caja oscura, radius 0 10px 10px 10px) con: `.empcard__head` (name +
    branch | stars + wage), `.empcard__learn` (count + chips),
    `.empcard__fuerzas`, `.empcard__research` (data-node/restext/resbar),
    `.empcard__alerts`, `.empcard__actions` (3 botones biselados `.empg-btn`)
    y `.empcf` (confirmación armada de renovar). Vacante: `empcard--vacant`
    con `border-style:dashed` (width 0, el visible va en `.empcard__box`) y
    `opacity:.72` — los dos leídos por el smoke en el artículo.
  · `.empg-bottom` — título+meta (coste anual · N cerca de jubilarse) a la
    izquierda, CONTRATAR (dorado `--gold/--gold-d`) y VOLVER a la derecha.
- CSS en el bloque `EMPLEADOS · pantalla-rejilla` (styles.css ~5781-5980):
  todo con `--th*/--tb*`/`--gold` (0 hex sueltos, sin fuentes duras — lo
  verifica el smoke §8). `.scr:has(.empg) .scr__body{padding:0;overflow:hidden}`:
  la cabecera va a sangre y la rejilla rueda dentro de `.empg__grid` (3
  columnas, max-width 1260, 2 columnas a <=1180px).
- `refresh()` conserva también el scrollTop de `.empg__grid` (antes solo el
  de `#scr-body`, que ahora queda a 0).
- Verificación: `smoke-empleados-grid` TODO VERDE · `smoke-i18n-staff` VERDE
  (it/fr/de sin fallback, overflowX 0) · `smoke-staff-f3` OK ·
  `smoke-staff-f3b` OK · `smoke-staff` OK · `smoke-staff-tree` OK.
- Pendiente/nota: `tools/visual/export-empleados.mjs` (exportador del demo)
  asume el marcado anterior en algunos parches (`.empcard__wage b` sigue
  existiendo; `.empcard__id`/`.empcard__side` ya no). Regenerar el demo si
  se necesita.

### 2026-12-22 — Empleados clonado de `empleados_fusi_n_cabecera_del_juego_listado_pro.html`

Rediseño definitivo de la pantalla sobre la referencia HTML del usuario
(cabecera metálica del juego + listado de puestos), manteniendo datos
dinámicos, fuentes y paleta del tema. Cambios en `empleados()` (app.js
~3400-3615) y en el bloque CSS `EMPLEADOS · pantalla-rejilla`
(styles.css ~5792-6010):

- **Ficha ocupada**: insignia circular (62px) con el retrato real →
  pestaña clara (`--th4 → --th9`) con **icono del puesto** (SVG por familia
  en `empRoleIcon`, tonos de `--gold-d`/`--th3..th9`) + nombre del puesto →
  caja oscura compacta: nombre (blanco `--tb8`), `rama · Sin estudio activo`
  (o `⏳ X/Y sem`), estrellas en píldora dorada + sueldo en oro, contador de
  aprendizajes + 1 chip, **bloque de progreso** (`empcard__research` con
  nodo/semana/%/barra si hay investigación; `empcard__prog` «Progreso de
  estudio» con % del conocimiento sobre el árbol si no), alertas y 3
  botones biselados (FICHA azul · RENOVAR · DESPEDIR). `.empcard__fuerzas`
  se retiró del marcado y del CSS (no lo lee ningún smoke).
- **Vacante**: insignia circular con la **sigla del rol** (`empRoleAbbr`:
  «SEC», «2.º», «ENT»…), pestaña atenuada, y caja con el texto honesto
  (`empcard__vacantxt`, elipsis) + `＋ CONTRATAR` en oro a la derecha
  (`empcard__hire`, data-open="contratar").
- **Franja del mánager**: KPIs con dos puntos («Contratados: 9 / 25»),
  píldora «Alertas (N)» siempre dorada y aviso «Pulsa CONTRATAR o haz clic
  en un puesto para fichar.». Sinergias sigue sin pintarse (F7).
- **Pie**: `EMPLEADOS` + subtítulo dorado «Grafo de Conocimientos · N
  puestos en el club · coste anual X · N cerca de jubilarse»; botones
  `＋ CONTRATAR` y `VOLVER →`; fondo degradado para tapar la fila cortada
  por el scroll.
- Claves i18n nuevas (7 idiomas, i18n.js ~1407-1412): «Sin estudio activo»,
  «Progreso de estudio», «⏳ {x}/{y} sem», «Grafo de Conocimientos»,
  «{n} puestos en el club», «Pulsa CONTRATAR o haz clic en un puesto para
  fichar.».
- Verificación (2026-12-22): `npm test` 170/170 · `smoke-empleados-grid`
  TODO VERDE · `smoke-i18n-staff` VERDE · `smoke-staff` OK ·
  `smoke-staff-f3` OK · `smoke-staff-f3b` OK · `smoke-staff-tree` OK.
  Capturas: `artifacts/visual/empleados-grid-1920.png` y `-1440.png`.
  Demo regenerado: `C:\Users\jquin\Downloads\empleados-demo.html`.

#### 2026-12-22 (II) — el resto del cromo también clonado de la maqueta

- **Cabecera** (`empg-bar` en `empleados()`): local con «Mánager: {user}» +
  temporada (`D.season`); rival con «Ordenador / Próx.»; fecha + «· Jornada
  N» (número en rojo heredado de `.datebar__text b`, reducido con
  `.empg-jorn`); cápsulas = competición (abre clasificación/competición) y
  **caja del club** (`mMoney(s.money)`, abre `data-open="caja"`).
- **Franja**: avatar con iniciales del mánager (`CEZ`), KPI «Sinergias: 0»
  en oro con tooltip honesto existente (la mecánica no existe, F7),
  «Masa salarial» en oro y «Contratados» en acento claro.
- **Pie**: subtítulo «Grafo de Conocimientos · Sinergias · {n} puestos en
  mercado · coste anual X · N cerca de jubilarse» (las dos últimas siguen
  visibles para el smoke i18n). Clave i18n `{n} puestos en mercado` (sustituye
  a `{n} puestos en el club`); claves nuevas `Ordenador` y `Próx.` (7 idiomas).
- **Fondo**: `body:has(.empg) .backdrop` pinta el mismo degradado azul del
  `.stage` y `body:has(.empg) .stage{box-shadow:none}` → pantalla a sangre
  como la maqueta (sin estadio en los bordes); al cerrar vuelve el estadio.
- Verificación: `smoke-empleados-grid` TODO VERDE · `smoke-i18n-staff` VERDE.
  Demo regenerado en Descargas.

#### 2026-12-22 (III) — los modales de Empleados clonados de la maqueta

- **Ficha/Árbol** (`empleado()`): marco `.modal:has(.emp)` oscuro 1040×640 con
  cabecera de título dorado «FICHA Y ÁRBOL TECH — {puesto}», barra de pestañas
  numeradas con icono (`EMP_TAB_ICONS`), selector `EMPLEADO:` con píldoras de
  los contratados (`data-open="empleado"`), barra raíz (avatar, nombre, rol,
  meta, estrellas, PRESUPUESTO con la caja), Resumen en dos paneles
  («Perfil y cobertura» / «Sinergias y descubrimientos») + «Capacidades» con
  las barras, y Árboles en **tres columnas de rama** (`empTreeLayout`
  reescrito: NW 292, NH 76, columna por rama, tarjetas con estado, coste,
  título y descripción; aristas verticales dentro de columna y curvas entre
  columnas; mismos `.emptree__*` y contadores).
- **Bolsa/Contratar** (`contratar()`): modal de tres columnas de la maqueta —
  lista de puestos a la izquierda (`empg-hire__dept`), candidatos al centro
  con la conmutación Tarjetas|Comparación, y panel derecho con la ficha del
  seleccionado (`emp-hire-sel`, `emp-hire-side` «Confirmar contratación» que
  dispara el FICHAR armado de siempre). El comparador (`modal--comp:has(.empcmp)`)
  recibe la misma piel oscura.
- **Confirmación** (`.appcf`): caja oscura con borde y título dorados, botones
  VOLVER neutro y confirmar en oro.
- Claves i18n nuevas (7 idiomas): «Ficha y árbol tech», «Perfil y cobertura»,
  «Puesto», «Rama principal», «Estado actual», «Estudiando», «Sinergias
  activas», «Sinergias y descubrimientos», «Aprendizajes», «Capacidades»,
  «Contratar empleado», «Confirmar contratación», «Fichaje».
- Verificación: `npm test` 170/170 · `smoke-empleados-grid` TODO VERDE ·
  `smoke-i18n-staff` VERDE · `smoke-staff` OK · `smoke-staff-f3` OK ·
  `smoke-staff-f3b` OK · `smoke-staff-tree` OK. Demo regenerado.

#### 2026-12-22 (IV) — legibilidad de Empleados

Subida general de tipografía (bloque final de `styles.css`, «EMPLEADOS ·
LEGIBILIDAD»): rejilla (pestaña 14px, nombre 17px, rama 12px, sueldo 14px,
progreso 12px, botones 12px, vacante 12.5px), ficha (título 16px, pestañas
13px, líneas de panel 13.5px, barras 12px), árbol (estado 10.5px, nombre
13.5px, descripción 11.5px, detalle 13.5px, chips 12.5px), bolsa (dept 12px,
candidato 14.5px, panel 13px, confirmar 14px), comparador y confirmación
(13-13.5px). El árbol sube a NH=90 (tarjetas más altas) y el modal de ficha
a 680px de alto; la rama de la tarjeta ya no repite «Sin estudio activo»
(el bloque de progreso lo dice) para no truncar. Verificado: `npm test`
170/170 · `smoke-empleados-grid` TODO VERDE · `smoke-i18n-staff` VERDE.

#### 2026-12-22 (V) — coherencia estética con el resto del juego

- **Fondo del estadio**: se retira la pantalla a sangre (`body:has(.empg) .backdrop`
  y `.stage{box-shadow:none}`) y `.scr:has(.empg){background:none}` — la
  pantalla de Empleados deja ver el escenario del juego (degradado azul y,
  con «Mostrar fondo», la foto del estadio) igual que el escritorio. Un velo
  suave en franja y rejilla mantiene la lectura.
- **Marco de los modales** (ficha, bolsa, comparador): vuelve el cromo nativo
  — cabecera metálica `var(--metal)` con etiqueta dorada (`EMPLEADO` /
  `CONTRATAR`), título Rajdhani con `--outline`, cierre rojo, panel azul
  `--tb46/47/48` con borde y halo del tema, pie `--tb49` y botón nativo.
  El contenido de la maqueta (pestañas, paneles, árbol en columnas, bolsa en
  tres columnas) se conserva.
- **Confirmación `.appcf`**: panel azul del juego, título dorado y acciones
  nativas (Volver azul, confirmar en el rojo de peligro del juego).
- Verificación: `smoke-empleados-grid` TODO VERDE · `smoke-i18n-staff` VERDE.
