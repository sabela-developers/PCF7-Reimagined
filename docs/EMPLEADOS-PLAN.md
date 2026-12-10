# Sistema de empleados — plan de implementación por fases

Fuente: MEGA PROMPT del usuario (2026-12-10), guardado en la conversación.
El prompt completo manda: 31 profesiones en 8 departamentos, 5 atributos
universales + específicos por profesión, talento innato con potencial por
característica, cursos con economía escalable, experiencia automática,
especializaciones con efectos medibles, sinergias, mercado de candidatos,
despidos con indemnización, y JUBILACIÓN con avisos 5/3/2/1 años.
Reglas duras: sin empleados universales, sin mejoras infinitas, el dinero no
compra experiencia, las bonificaciones mueren con el empleado, vertical slice.

## Arquitectura acordada

- `public/js/staffdef.js` — DEFINICIONES externas al motor (lo pide el prompt):
  catálogo de profesiones (ROLE_DEF), atributos, especialidades, cursos,
  edades de jubilación, sinergias. El motor consulta, nunca hardcodea.
- `public/js/staff.js` — motor: generación de empleados/candidatos, progresión
  semanal, experiencia, cursos en curso, jubilaciones con avisos, mercado.
  Lo consume league.js (efectos semanales) y app.js (UI).
- Estado en el save: `S.staff2 = { emp: {roleId: Employee}, cursos: [], mercado: {} }`.
  Los Employee llevan por característica {v actual, potencial, aprendizaje}.
- Efectos: cada semana league.js pregunta a staff.js por los modificadores
  activos (entrenamiento, recuperación, lesiones, economía, mercado, césped).
  Las bonificaciones se calculan SIEMPRE del empleado vivo — si se va, mueren
  solas (principio 4) sin lógica extra.

## Fases

**F1 (esta sesión): el corazón jugable.** Las 8 profesiones actuales del juego
(secretario técnico, segundo entrenador, médico, financiero, ojeador, preparador
físico, director deportivo, instalaciones) convertidas en empleados de verdad:
individuos con nombre/edad/rostro, talento y potencial por característica,
especialidad con efecto real, progresión semanal hacia el potencial, jubilación
con avisos, mercado con 3 candidatos por vacante comparables, despido con
indemnización y muerte de bonificaciones. UI: pantalla de empleados por
departamentos con fichas, candidatos y alertas de jubilación. Los efectos
existentes (preparador→entrenamiento, médico/fisio→lesiones, etc.) pasan a
escalar con la calidad real del empleado en vez del nivel 1-5 plano.

**F2: formación — COMPLETADA (2026-12-10, ver apartado propio al final).**
Catálogo de cursos por profesión, duración en semanas, mejora dependiente de
talento/aprendizaje, límites de potencial, cursos de élite con requisitos.
Sin explotar acumulación.

**F3: las profesiones que faltan.** Completar el catálogo de 31 por
departamentos en orden de impacto jugable: cantera (15-17, conecta con el
filial que ya existe), scouting completo (10-14), analista táctico y
entrenador de porteros (9, 8b), cuerpo médico completo (18-20), economía
(21-23), comunicación/marketing (24-27), operaciones (28-31), dirección (1-4).

**F4: sinergias y eventos.** Pares de sinergia con tope y desaparición al
marcharse; eventos con frecuencia controlada (ofertas de otros clubes,
peticiones de subida, certificaciones).

**F5: mercado dinámico completo.** Renovaciones, contratos temporales, ofertas
externas que se llevan empleados, negociación salarial.

## Lo que NO se negocia del prompt

- Los efectos deben ser medibles en partida (principio 3): cada especialidad
  documenta qué mecánica toca y cómo se verifica.
- Nada de bonificaciones arbitrarias a resultados deportivos.
- Las jubilaciones por calendario y fecha de nacimiento, no aleatorias.


## ESTADO AL CIERRE DE LA SESIÓN 2026-12-10 (noche)

**Commiteado y verificado standalone (inerte — no enlazado en index.html,
nada del juego actual cambia):**

- `public/js/staffdef.js` — catálogo COMPLETO de las 31 profesiones: las 8
  activas de F1 en formato extenso + las 23 de F3 en tuplas compactas que
  rol() expande en runtime. 113 especialidades, cada una con su fx y su
  descripción de efecto medible. Verificado: 31 profesiones, 8+23, sintaxis OK.
- `public/js/staff.js` — motor completo verificado con node:
  genEmployee (la especialidad SALE del talento, no al revés — ningún
  universal), levelOf (NO media aritmética: 60% mejor attr + 40% segundo,
  más experiencia/profesionalidad), salaryOf (1.2·nivel^1.6 M pts/año),
  trainWeek (dv = ease·ageFactor·0.2·(1−v/pot) — verificado ~3-4 pts/temporada
  en el fuerte de un joven, estancamiento al techo), retirementNews
  (avisos 5/3/2/1, retireAt individual ±2), genMarket (3 perfiles:
  joven/hecho/elite), fxOf (fxKey→fuerza 0..1 recalculado de vivos),
  severance (0.5·añosContrato·salario, suelo medio año).

**PENDIENTE DE CALIBRAR en la integración: el salario hay que compararlo
con los salary actuales de D.staff en data.js — 21M para nivel 6 quizá sea
alto según la economía de pesetas del juego.**

### F1 — lo que queda por hacer la próxima sesión, EN ORDEN:

1. Enlazar staffdef.js + staff.js en index.html (antes de league.js).
2. `migrateOrInit` en league.js: al arrancar partida (y migrando saves
   viejos con staffLevels), generar los 8 empleados iniciales con seed
   determinista por club+temporada — el Madrid empieza con profesionales
   mejores que un Segunda (quality por reputación del club).
3. Wiring semanal en playLiga/trainWeek: llamar STAFF.trainWeek por empleado,
   y sustituir los multiplicadores planos actuales por fx vivos:
   - league.js:499 `0.7 + 0.15*level('preparador')` → escalar por fuerza de
     forma_recupera/entreno_plus del fx vivo.
   - league.js:1477 `recovery = 5 + level('preparador')` → ídem.
   - lesiones: probabilidad/duración por fx del médico (menos_lesiones,
     musculares_cortas) y del futuro fisioterapeuta.
   - economía: gastos por fx del financiero (gastos_menores).
   - mercado: nº y calidad de jugadores por fx del ojeador.
4. Envejecimiento: +1 año a cada empleado al pasar de temporada; avisos de
   jubilación como noticias del diario a 5/3/2/1; al llegar retireAt el
   empleado desaparece (sus fx mueren solos — ya es gratis por diseño).
5. UI pantalla empleados: departamentos, ficha con attrs {v/pot}, nivel,
   salario, spec + desc del efecto, aviso de jubilación; botón despedir
   (con coste de indemnización visible) y, en vacante, los 3 candidatos del
   mercado comparables. Estilo PCF: medallones/barras navy como el resto.
6. Harness tools/visual/smoke-staff.mjs: empleados generados, fx vivos
   cambian al despedir, jubilación al simular temporadas, mercado con 3
   candidatos distintos, persistencia.
7. i18n: los literales nuevos van por t() — OJO auto_devin trabaja i18n en
   paralelo; registrar claves nuevas sin pisar las suyas (ver AGENTS.md,
   alias h() y mecanismo '@').

El prompt completo del usuario está en la conversación del 2026-12-10
(mega-prompt empleados) — releer las secciones 12-16 antes de la UI del
mercado y la 20 antes de maquetar.
## Estado de la implementación

### F1 COMPLETADA y verificada (2026-12-10, commit `18387da`)

Los siete pasos de la integración están hechos y verificados end-to-end con
`tools/visual/smoke-staff.mjs` (generación, fx vivos que caen al despedir y
vuelven al fichar, indemnización, mercado de 3 candidatos, persistencia):

1. ✅ staffdef.js + staff.js enlazados en index.html
2. ✅ migrateOrInit: 9 empleados por reputación del club + migración de saves
3. ✅ trainWeek de empleados + fx vivos sustituyendo multiplicadores planos
4. ✅ Envejecimiento/jubilación cableados en staffSeasonEnd — OJO: el juego
   aún no tiene entre-temporadas, así que el disparador llegará con ella;
   los avisos sí se ven ya en las fichas
5. ✅ UI por departamentos: ficha completa (retrato, nivel /10, salario y
   contrato en pesetas de era, especialidad con efecto, top-3 attrs con
   barras valor/potencial), aviso de jubilación, despido con indemnización
   en el botón, mercado de 3 candidatos en vacante. La tira del escritorio
   muestra a las personas reales
6. ✅ Harness + verificación e2e
7. ✅ Commit `18387da` + push

### Efectos cableados en F1 (verdad mecánica)
- preparador: ritmo de entrenamiento (como antes, ahora por persona)
- médico: prevención y recuperación (ídem)
- segundo: pautas tácticas (ídem)
- financiero: control de gastos en salarios semanales
- director/secretario negociadores: fichajes más baratos (hasta -10%/-4%)
- instalaciones: obras más baratas (hasta -15%)
- cantera: menores de 21 entrenan más rápido (filial_evolucion ×0.3)
- Los botones de comprar niveles con dinero están RETIRADOS (principio 2:
  el dinero no compra experiencia)

### Deuda conocida de F1 — CERRADA en la tanda post-commit (2026-12-10 tarde)

Estado de las seis deudas tras la tanda de cierre (commit de esta sesión):

1. ~~Tarjetas de preparador/médico en entrenamiento y enfermería~~ CERRADA:
   las dos tarjetas y el modal de empleado de la tira usan staffPerson()
   (nombre/retrato reales del empleado) y L.level() employee-driven; la
   multiplicadora mostrada es la de la mecánica real. Blindado en
   smoke-staff.mjs (paso 6) con comparación contra el estado vivo.
2. ~~Bug `retireundefined`~~ RESUELTO SIN DEFECTO EN CÓDIGO ENVIADO: el
   flujo enviado (staff.js ageSeason + league.js staffSeasonEnd) usa
   plantillas fijas sin concatenación — la cadena "retireundefined" fue un
   artefacto de la verificación standalone del motor durante la cimentación,
   nunca una clave del juego. Verificado en vivo y blindado en smoke-staff.mjs
   (paso 8): retirada real con su plantilla, aviso a 1 año con la suya,
   sin «undefined» ni huecos sin rellenar.
3. ~~ojeador y secretario (informes/análisis)~~ CERRADA en F1.5 (2026-12-10
   noche): los ocho fx del par tienen mecánica real employee-driven — ver
   el apartado «F1.5 — ojeo del mercado» más abajo. No hizo falta matizar
   ninguna descripción: la vía mecánica cubrió todas las especialidades.
4. **staffSeasonEnd sin disparador** SIGUE ABIERTA: depende de
   ENTRE-TEMPORADAS (prohibida hasta que el usuario responda las 4 preguntas).
5. ~~Acción legacy `upgrade-staff` muerta~~ RETIRADA con su cadena completa:
   la acción en app.js, las dos lecturas muertas de staffUpgradeCost en las
   tarjetas y las funciones upgradeStaff/staffUpgradeCost de league.js (sin
   llamadores en ningún sitio, verificado con grep en todo el repo). La fila
   «Mejora: {role}» PERMANECE en T a propósito: los saves viejos pueden tener
   asientos de ledger con esa plantilla y se resuelven al mostrarse.
   vestigio: `staffLevels` sigue inicializándose en partidas nuevas pero ya
   no lo lee ninguna UI (level() lo usa solo de fallback sin staff2).
6. ~~i18n~~ CERRADA: 110 claves registradas en los 7 idiomas (bloque
   «Empleados F1» de i18n.js): roles staffdef de '@', 6 departamentos, 24
   características, 22 especialidades + 35 descripciones de efecto, 12
   literales de pantalla y 8 plantillas de noticias/ledger. Verificado con
   tools/visual/smoke-i18n-staff.mjs: inventario en 7 idiomas con
   interpolación real de plantillas + recorrido it/fr/de con fallback=0 y
   overflowX=0. Detector _orphan-i18n: 0 literales sin fila (eran 20).
   OJO fino: «seguimiento» del médico es homónimo con contexto invisible
   (Seguimiento::medico) — NO se fusiona con el «Seguimiento» de temporada.

### Lo que sigue (F2 en adelante, según plan original)
Entre-temporadas real, mercado laboral vivo con rotación entre clubes,
noticias de jubilación en el diario, las 23 profesiones F3 restantes.

## F1.5 — ojeo del mercado (2026-12-10 noche, deuda 3 cerrada)

**Decisión de diseño documentada** (la tanda lo pedía): la spec de «informes»
del mega-prompt no era recuperable literalmente, pero las descripciones de
staffdef.js SÍ son implementables tal cual — se implementó la variante
mercado/calidad/precisión cubriendo los ocho fx del par sin inventar ni
matizar texto. Dos mecánicas:

**1. Bolsa de ojeo (nº y calidad de jugadores ofertados).** packboot genera
tras la agenda base de 12 hasta 9 entradas extra etiquetadas `scout` por
especie — `joven` (≤21 años), `raro` (desconocidos baratos med 58-67),
`extra` (desborde de calidad med ≥68 que los topes de posición dejaron
fuera) — con cuota 3/3/3 por especie para que en ligas grandes el desborde
no llene la bolsa y deje muertas las especialidades de rastreo. La
visibilidad la decide el fx vivo en `visibleTransfers()` (league.js):
cuántos se revelan = round(bolsa × fuerza) por cada fx de cobertura, y el
ORDEN de revelado cambia con la especialidad — red_eficiente por pura
media, jovenes_mercado promesas primero, mercado_raro y hallazgos (este
del secretario descubridor) desconocidos primero. Vacante = 0: muere al
despedir y vuelve al fichar, como todo fx. Migración gratis: saves con
payload viejo no tienen bolsa y la agenda se comporta como antes.

**2. Precisión de las medias del mercado.** La media mostrada en Fichar es
una ESTIMACIÓN con ruido determinista por jugador (hash del id, simétrico:
hay sorpresas a favor y en contra) de amplitud máxima ±4. La horquilla la
cierran el ojeador analista (medias_precisas) y el secretario analista
(informes_precisos) en combinación complementaria, y el secretario
investigador (informes_rapidos) hace que la estimación afiné sola con las
semanas (`1/(1+0.35·fx·sem)` — la información llega antes cuanto mejor
investiga). Con horquilla viva la media sale «Media ≈n»; con analista de
élite, exacta. El fichaje usa la media REAL: fichar a ciegas puede salir
mejor o peor de lo estimado — esa es la gracia.

Cambio colateral deliberado: el precio mostrado en Fichar y la
disponibilidad del botón usan ahora `transferPrice()` — el descuento
negociador de director/secretario (que ya se cobraba en sign() desde F1)
es visible en la interfaz en vez de aplicarse en silencio.

Cobertura de fx tras F1.5 — los ocho del par son reales:
- ojeador: red_eficiente, jovenes_mercado, mercado_raro (bolsa) +
  medias_precisas (precisión);
- secretario: mejores_condiciones (ya estaba, descuento), informes_precisos
  (precisión), informes_rapidos (afinado temporal), hallazgos (bolsa rara).

Verificación end-to-end en smoke-staff.mjs (paso 6b): neutro sin specs =
agenda base; coordinador 90/45 escala la cobertura; despedir al ojeador la
apaga y fichar candidato la devuelve; analista 95 cierra la horquilla;
informes_rapidos afina con las semanas; hallazgos revela raros primero
aunque sean los peores de la bolsa; la bolsa persiste en el payload tras
recarga. i18n: 7 claves nuevas en los 7 idiomas (insignia «informe de
ojeadores», aviso «{n} jugadores sin rastrear…» y las 5 notas de la bolsa
de la liga inventada), blindadas en smoke-i18n-economia.mjs con recorrido
it/fr/de y comparación exacta interpolada. OJO fino: el tilde «~» en la
fuente técnica parece un signo menos («Media -88») — por eso la estimación
usa «≈».

## F2 — cursos de formación (2026-12-10, COMPLETADA y verificada end-to-end)

**Decisión de diseño documentada** (la tanda lo pedía). La spec del
mega-prompt pedía: cursos que cuestan dinero escalado por categoría, duran
semanas, aceleran la mejora en las características del temario dependiendo
de talento/aprendizaje, con techo en el potencial individual, cursos de
élite con requisito, sin mejoras infinitas ni acumulación explotada. Cómo
se implementó, pieza a pieza:

**1. Catálogo completo (staffdef.js).** Los 7 cursos que existían se quedan
como estaban y se definieron los 31 que las listas de los roles referenciaban
sin existir — 38 en total, todos verificados contra su rol (cada curso solo
trabaja características que el rol posee). Gramática del catálogo: básica =
1 característica, 2-3 semanas, 5-10M; especializada = 1-2, 4-6 semanas,
12-20M; avanzada = 2, 8-12 semanas, 25-35M; élite = TODAS las del empleado
(attrs '*'), 24 semanas, 75M, minLevel 7 y abierta a todas las profesiones.
El impulso de aprendizaje es dato externo (COURSE_TIERS.boost ×1.8/2.2/2.6/3
por tier) — el motor lo consulta, nunca lo hardcodea.

**2. El curso GUÍA el crecimiento, no inyecta puntos.** En trainWeek el dv
natural de las características del temario se multiplica por el boost del
tier mientras dura el curso: dv = ease × ageFactor × 0.2 × (1−v/pot) ×
boost × rnd — el dinero compra tiempo de aprendizaje guiado, nunca
experiencia plana. El techo es el mismo de siempre: v nunca supera pot, así
que un curso sobre una característica ya madura no rinde (decisión real:
hay que mirar los potenciales antes de pagar). El progreso sigue dependiendo
del talento (ease) y la edad (ageFactor) del individuo — mismo curso,
distinto aprovechamiento. Verificado en harness: gemelo con curso crece
~1.8× más que el control en 20 semanas y en el techo no se crece nada.

**3. Economía escalable por categoría.** El coste mostrado y cobrado es
base × coeficiente económico del club, y el coeficiente es el mismo que
dimensiona el patrimonio inicial del pack (D.startMoney/1500, clamp
0.75-1.5): el Madrid paga ~1.1-1.2× y un modesto ~0.9× por la misma
formación — le pesa igual a cada uno. Se cobra por adelantado al inscribir
(ledger «Formación: {course}» + noticia en el diario) y NO se devuelve: si
el empleado se despide o se jubila en mitad, el curso muere con él
(principio 4) y lo pagado se pierde — verificado en harness (despido en
curso: solo se cobra indemnización, sin reembolso).

**4. Anti-exploits.** Un curso por empleado a la vez (con uno en curso la
ficha no ofrece más inscripciones y el motor rechaza la segunda); un curso
completado NO se puede repetir — lo que enseñaba ya está aprendido, y la
ficha lo muestra como insignia con check en vez de ofrecerlo de nuevo. El
requisito de nivel de la élite se comprueba al inscribir (nivel < 7 =
botón «requiere nivel 7» deshabilitado). Y el techo de potencial capa el
resto: incluso encadenando cursos distintos, nadie supera su techo
individual — no hay mejoras infinitas por construcción.

**5. Ritmo real.** El curso avanza con el ciclo trainWeek (una semana por
jornada de liga, como el entrenamiento de jugadores — las semanas de copa
sin liga no cuentan, matiz heredado del modelo de entrenamiento). Al
agotarse las semanas queda completado y llega la noticia al diario
(«{name} ha completado el curso…»). Verificado en harness con jornadas
reales: tras 2 jornadas el curso de 2 semanas termina, la noticia sale
interpolada y el atributo creció por el camino real.

**UI (app.js):** sección «Formación» en cada ficha de empleado: curso en
curso con barra de progreso y semanas restantes, insignias de completados,
y filas inscribibles con duración, temario (características traducidas) y
coste escalado; bloqueos visibles (nivel insuficiente / dinero). Estado en
el save: emp.courses = [{id,left,total,done}] — migra gratis (los empleados
de saves viejos no tienen el campo y se inicializa perezoso).

**i18n:** 45 claves nuevas en los 7 idiomas (bloque «Empleados F2»,
insertador tools/_insert-i18n-cursos.py): 37 nombres de curso («Medicina
deportiva» reutiliza la fila de la especialidad — misma cadena, no se
duplica), 5 literales de pantalla y 3 plantillas de noticias/ledger. T pasa
de 1204 a 1249. _orphan-i18n=0, _dead-i18n=0.

**Verificación end-to-end, todo en verde:**
- tools/visual/smoke-cursos.mjs (nuevo): catálogo coherente en vivo, cobro
  exacto escalado + asiento + noticia, curso activo en UI con semanas
  restantes, uno a la vez, mecánica (aceleración ~1.8×, techo firme, sin
  inyección plana), élite con requisito, ciclo real de 2 jornadas con
  noticia interpolada, chip de completado y no-repetición, despido en curso
  sin reembolso, persistencia tras recargar.
- smoke-i18n-staff.mjs extendido: lote de 155 claves en 7 idiomas y
  recorrido it/fr/de con curso en curso real — fallback=0, overflowX=0,
  positivos visibles (catálogo, inscribir, duraciones, semanas restantes).
- Regresión: smoke-staff VERDE, smoke-retro VERDE, npm test 18/18,
  npm run build ok.

## F3 — primera hornada de profesiones nuevas (2026-12-10 noche, CERRADO end-to-end)

**Decisión de diseño documentada ANTES de implementar (lo pedía la tanda):
cómo se incorporan roles nuevos a un club que ya tiene sus 9 puestos.**

### El modelo: bolsa de empleo por departamento (opción a), sin topes artificiales

Se eligió la **bolsa de empleo** sobre las vacantes orgánicas, en su variante
mínima verificable fiel al mega-prompt:

- El organigrama del club NO es fijo: cada departamento muestra sus puestos
  ocupados/vacantes (los 9 de siempre) y los **puestos sin crear** de la
  hornada. Un puesto sin crear es una vacante estructural: el club no da
  cobertura a esa función y puede cubrirla contratando.
- Crear el puesto = fichar a uno de los 3 candidatos del mercado laboral
  (joven/hecho/élite — `genMarket` ya vale para cualquier rol desde F1).
  Coste de incorporación: la media año de traspaso de contrato que ya se
  cobra al fichar en vacante + el salario anual que entra en las nóminas
  semanales para siempre. NO hay coste extra de «creación»: la decisión
  económica real es el salario perpetuo, no el pellizco inicial.
- **Sin tope de plantel ni por departamento**: el mega-prompt no los
  menciona y la economía es el limitante honesto (cada profesional cuesta
  su nómina semana tras semana; los buenos cuestan mucho). Un club modesto
  no puede permitirse el organigrama de un grande — esa es la diferencia
  real, no un número mágico de casillas.
- Un puesto por rol (estructural: `staff2` se indexa por roleId y los fx
  no se apilan en el mismo efecto — dos entrenadores de porteros no
  multiplicarían nada).
- Nadie arranca con estos puestos cubiertos: ni el Madrid. Ampliar el
  organigrama es una decisión del míster con su coste — el vertical slice
  empieza con el club como estaba en F1 y crece si el usuario invierte.

### Colisiones resueltas

1. **`dir_cantera` duplicado**: el catálogo F3 traía `dir_cantera` con el
   mismo nombre («Director de cantera»), attrs y specs que el rol activo
   `cantera` de F1. RETIRADO del catálogo por redundante — nunca se llegó
   a instanciar, no hay saves afectados.
2. **analista vs `info_rival` del segundo**: el fx `info_rival` del spec
   analista_tactico del segundo entrenador existía en staffdef pero NUNCA
   se cableó (grep: ninguna lectura en league.js/app.js — era decorativo).
   Esta hornada cablea la mecánica UNA VEZ para los dos: la precisión del
   informe del rival se alimenta de `debilidades_rival` (analista de
   rivales) y `info_rival` (segundo analista táctico) en combinación
   complementaria — la misma gramática que medias_precisas/
   informes_precisos del mercado en F1.5. No se pisa: se comparte, y el
   spec del segundo cobra efecto real por primera vez.

### Roles de la hornada y su efecto medible (principio 3)

Cuatro roles, todos con mecánica reutilizada de la existente:

1. **porteros** — Entrenador de porteros (dept B). Sus cuatro specs
   (reflejos/aéreo/colocación/pies) son sabores del mismo oficio: los
   porteros del club (pos POR) entrenan más rápido en trainWeek —
   multiplicador `(1 + 0.35 × fx)` sobre los puntos semanales. Medible:
   ratio de puntos de entrenamiento de un portero con/sin entrenador.
2. **entrenador_juvenil** — Entrenador juvenil (dept D). Sus specs juv_*
   son sabores de formación de la cantera: los juveniles llegan más
   formados — al subir una perla (promote) la merma de debut respecto al
   potencial se reduce hasta +3 de media con un formador de élite.
   Medible y determinista: la media de debut es función cerrada del id.
3. **coord_inferiores** — Coordinador de inferiores (dept D). Sus specs
   coord_* organizan la progresión: los menores de 21 entrenan más rápido
   — mismo cajón que `filial_evolucion` del director de cantera (ya
   cableado) en término aditivo acotado `(+0.25 × fx)`: director y
   coordinador suman porque son personas distintas haciendo trabajo
   distinto, y cada bonificación muere con su empleado (principio 4).
   Medible: ratio de puntos de entrenamiento de un sub-21 con/sin.
4. **analista** — Analista táctico (dept B). Spec podada a **rivales**
   únicamente esta hornada: `defectos_propios` y `ajustes` se quedan
   fuera DOCUMENTADAS para la siguiente — no tienen mecánica honesta
   cableable hoy (el equipo propio ya es transparente para el míster y
   «proponer ajustes» sin efecto sería decorativo). El spec rivales
   cablea la **precisión del informe del rival**: la valoración del
   rival en la pantalla «Ver rival» es una estimación con ruido
   determinista por equipo (±4 máx, misma gramática que las medias del
   mercado en F1.5) que cierran `debilidades_rival` e `info_rival` en
   combinación complementaria. Con análisis pobre las estrellas y el
   veredicto pueden mentir; con élite son exactos. Medible: estimación
   mostrada vs fuerza real del equipo.

### Cursos de la hornada

Regla F2: un curso solo trabaja características que el rol posee. Ningún
curso del catálogo trabaja las attrs de porteros/analista/coord, y del
entrenador juvenil solo `direccion_grupos` (motivacion). Tres cursos
nuevos siguiendo la gramática de tiers:

- `escuela_porteros` (avanzada: reflejos+colocacion, 8 sem, 26M) — porteros.
- `analisis_video` (avanzada: debilidades+analisis_partidos, 8 sem, 26M) —
  analista; cubre la attr que alimenta su fx.
- `formacion_base` (avanzada: tecnica+desarrollo, 8 sem, 26M) —
  entrenador_juvenil, que además hereda `direccion_grupos` del catálogo.

`coord_inferiores` se queda esta hornada con la formación de élite como
única vía (abierta a todos con nivel 7) — documentado: ningún curso
existente trabaja sus características y el cupo de cursos nuevos lo
ocupaban los tres roles sin ninguna alternativa; `coordinacion_cantera`
(organizacion+evaluacion_juvenil) es candidato de la siguiente hornada.

### Lo que NO entra en esta hornada (queda para las siguientes, en orden)

- scouting completo (oj_nacional/oj_internacional/oj_juvenil/analista_mercado):
  cablear cobertura por regiones y especies de la bolsa — grande, merece
  tanda propia;
- cuerpo médico completo (fisioterapeuta/rehabilitador): lesiones por tipo
  ya existen — cableable, siguiente hornada natural;
- entrenador (primer entrenador): delicado — es el rol del propio míster
  en la ficción del juego, hay que pensar qué significa;
- economía/comunicación/operaciones/dirección: sin mecánica cableable aún
  (ingresos comerciales, eventos, matchday…) — necesitan mecánica nueva;
- defectos_propios y ajustes del analista (ver arriba);
- curso coordinacion_cantera para coord_inferiores.

### Resultado de la verificación end-to-end (cierre de la hornada)

Todo en verde en la misma sesión:

- **smoke-staff-f3.mjs** (harness nuevo, tools/visual/): arranque con los 9
  roles base y ninguno de la hornada; la pantalla muestra 13 tarjetas (9 + 4
  puestos sin crear en sus departamentos: cuerpo técnico con 4, cantera con
  3) con mercado de 3 candidatos por puesto; contratar cobra la firma exacta
  (salario×0.5 con asiento en ledger y noticia); medición mecánica exacta
  con azar clavado:
  · porteros (reflejos 95): ratio de entrenamiento del portero ×1.333
    (esperado 1+0.95×0.35=1.3325) y control de campo ×1.000 — no contamina;
  · coord_inferiores (seguimiento juvenil 96): ratio sub-21 ×1.240
    (esperado 1+0.96×0.25) con el término del director aislado;
  · entrenador_juvenil de élite: la perla debuta +3 de media exactos
    (54→57 con pot 75), determinista por id;
  · analista: niebla ±4 con 20/20 equipos desviados en control; con
    debilidades 95 la horquilla cierra a 0.2 y el informe es exacto en los
    20 equipos — y la vía compartida del segundo (info_rival) también,
    verificada por separado;
  · la pantalla «Ver rival» muestra «≈n» bajo niebla y la cifra exacta con
    analista de élite, coherente con el estado en ambos casos;
  · despedir al entrenador de porteros apaga su fx y devuelve el puesto a
    «sin crear» con mercado; persistencia tras save + recarga.
- **smoke-i18n-staff.mjs** extendido: lote 192 claves (37 nuevas de la
  hornada: roles, attrs, specs con efecto, literal de la bolsa y los 3
  cursos) en los 7 idiomas; recorrido it/fr/de con el entrenador de
  porteros contratado — positivos visibles de rol/attr/efecto/curso y del
  puesto sin crear, fallback=0, overflowX=0. T pasa de 1249 a 1286;
  _orphan-i18n=0, _dead-i18n=0.
- Regresión: smoke-staff VERDE (selectores de mercado acotados por rol —
  la bolsa inflaba los conteos globales), smoke-cursos VERDE, smoke-retro
  VERDE, npm test 18/18, npm run build ok.

### Hallazgo de homónimo resuelto en la hornada

El atributo `seguimiento` del coordinador de inferiores heredaba la acepción
clínica «Seguimiento::medico» del médico (en alemán, «Nachsorge» — semántica
equivocada para un seguimiento de juveniles). El attr se renombró a
`seguimiento_juvenil` y comparte fila con la especialidad del mismo nombre —
mismo criterio de contexto invisible que el homónimo del médico. El médico y
el rehabilitador (futura hornada) siguen con el attr `seguimiento` clínico.

### Deuda que queda abierta (siguientes hornadas, en orden sugerido)

1. cuerpo médico completo (fisioterapeuta/rehabilitador) — cableable ya;
2. scouting completo (4 roles del dept C) — cobertura por regiones/especies
   de la bolsa, merece tanda propia por tamaño;
3. defectos_propios/ajustes del analista — requieren mecánica honesta nueva
   (el equipo propio hoy es transparente);
4. entrenador (primer entrenador) — decisión de ficción pendiente;
5. economía/comunicación/operaciones/dirección — necesitan mecánica nueva
   de club (comercial, eventos, matchday);
6. curso coordinacion_cantera (organizacion+evaluacion_juvenil) para el
   coordinador de inferiores, que esta hornada solo tiene la élite;
7. la tira superior del escritorio sigue mostrando los 9 roles clásicos —
   decisión consciente: es el organigrama «de toda la vida» del club; los
   roles nuevos viven en la pantalla de empleados. Si el usuario quiere
   verlos en el escritorio, es una mini-tanda de diseño propia.

## F3.2 — segunda hornada: cuerpo médico (2026-12-10, diseño documentado ANTES de implementar)

**Decisión de diseño documentada (lo pedía la tanda): cómo aceleran las
recuperaciones el fisioterapeuta y el especialista en rehabilitación sin
pisar al médico, qué se poda y por qué.**

### La gramática: aceleración por familia de lesión, aditiva acotada

Los cinco tipos de lesión del juego se clasifican en familias honestas
(anatomía de manual, sin inventar tipos nuevos):

- **musculares**: sobrecarga, fibrilar — el músculo;
- **articulares**: esguince, menisco, ligamentos — tobillo y rodilla, las
  tres son lesiones de articulación;
- **graves**: menisco, ligamentos — las largas (5+ semanas posibles).

El solape es a propósito: el menisco es articular Y grave, así que un
fisio de articulares y un rehabilitador de graves ayudan los dos en la
misma baja — como en un club real.

La mecánica cableada es la que ya existía en `injuriesWeek`: cada semana
la baja descuenta 1 y hay una tirada de probabilidad de descontar una
semana extra. Hoy esa tirada es solo del médico (`nivel×10%`, genérica
para todo tipo — NO se toca: ni su prevención en partido ni su
aceleración general). La hornada suma un término propio por familia:

```
scoped(tipo) = min( fisio_rapida×0.20                     (todos los tipos)
                  + fisio_muscular×0.40    [si muscular]
                  + (fisio_articular + articular_plus)×0.40   [si articular]
                  + (fisio_avanzada + graves_menores)×0.40    [si grave]
                  , 0.50 )
extra = min( nivel(médico)×0.10 + scoped(tipo), 0.85 )
```

Combinación **aditiva acotada** (la gramática filial/coordinador, no la
complementaria — son personas distintas trabajando en la misma baja, no
dos fuentes cerrando la misma niebla): cada fx aporta el suyo, el tope
0.50 del término scoped castiga la redundancia de solapados y el tope
0.85 total garantiza que una rotura de ligamentos nunca se trivializa —
ni con el cuerpo médico galáctico se cura en dos semanas. Cada fx muere
con su empleado (principio 4, gratis por diseño: fxOf se recalcula de
vivos). Magnitudes calibradas: especialista de élite (attr 95) acelera su
familia un 38% por semana — visible en una baja larga sin romper la
economía de seguros (el coste de tratamiento baja con la duración, que ya
era la dinámica del médico).

**Por qué no se pisa al médico**: su aceleración genérica por nivel sigue
exactamente igual y la prevención en partido es solo suya (los roles
nuevos no tocan probabilidad de lesión — sus especies no lo prometen).
Colisión documentada: el médico tiene especies que mencionan duración
(`musculares_cortas`) cuyo efecto real en F1 es el nivel profesional —
diseño heredado de las 8 clásicas (la especialidad declara dónde está el
talento y el nivel arrastra el efecto); en los roles nuevos la
especialidad ACOTA el efecto por familia. Convivencia intencionada, no
regresión: el médico de élite sigue siendo la pieza más valiosa de la
enfermería (prevención + aceleración general).

### Specs: qué entra, qué se afila y qué se poda

**fisioterapeuta** (attrs: recuperacion, rehabilitacion, tratamiento,
prevencion — la última alimenta solo el nivel, como `interpretacion` del
analista: ninguna especie promete prevención y no se inventa el efecto):

- `rapida` → fisio_rapida (attr recuperacion): TODAS las familias, al
  ×0.20 — el generalista más flojo. Su descripción ya era exacta.
- `muscular` → fisio_muscular (attr tratamiento): familia muscular ×0.40.
  Descripción afilada de «Especialista en musculares.» (no declaraba
  efecto) a «Las lesiones musculares recuperan más rápido.» — el efecto
  real. El NOMBRE de la especie no cambia y reutiliza la fila i18n del
  especie homónima del médico («Lesiones musculares»).
- `articular` → fisio_articular (attr rehabilitacion): articular ×0.40.
  Descripción afilada igual.
- `avanzada` → fisio_avanzada (attr rehabilitacion — comparte attr con
  articular; en empate de potencial manda el orden de tuplas, sesgo
  aceptado e inmaterial: ambas especies son honestas): familia GRAVE
  ×0.40. Lectura honesta documentada: «rehabilitación de alto nivel» en
  fútbol son los procesos largos (una sobrecarga «recupera», un ligamento
  «se rehabilita») — la descripción se afila a «Las lesiones graves
  acortan su rehabilitación.». Solapa con graves_menores del
  rehabilitador a propósito: club grande = ambos, con el tope.

**rehabilitador** (attrs: rehabilitacion, seguimiento — clínico, acepción
correcta del homónimo «Seguimiento::medico», NO confundir con
seguimiento_juvenil —, recuperacion_funcional, readaptacion):

- `graves` → graves_menores (attr rehabilitacion): grave ×0.40. Su
  descripción ya era exacta.
- `articular` → articular_plus (attr seguimiento — el seguimiento clínico
  de la recuperación articular): articular ×0.40. Descripción afilada a
  «Las lesiones articulares acortan su recuperación.».
- `readaptacion` (sin_recaidas) — **PODADA esta hornada**: «Menos
  recaídas tras la vuelta» no es cableable honesta hoy porque las
  recaídas NO EXISTEN como mecánica en el juego (verificado: el propio
  comentario de injuriesWeek documenta que no aplican). Cablearla exige
  CREAR la mecánica de recaídas — un evento negativo nuevo para todas las
  partidas con su calibrado (frecuencia, ventana, si afecta a la IA) que
  merece decisión de diseño propia, no una improvisación dentro de una
  hornada de empleados. Mismo criterio que defectos_propios/ajustes del
  analista en F3.1. La especie queda fuera del catálogo con este
  documento como rastro; los attrs readaptacion/recuperacion_funcional
  permanecen (definen el perfil del oficio y alimentan el nivel) y el
  curso nuevo los trabaja — cuando la recaída exista como mecánica, la
  especie vuelve con efecto real.

### Cursos de la hornada (gramática F2: solo attrs que el rol posee)

- fisioterapeuta: hereda `recuperacion_deportiva` del catálogo (attrs
  recuperacion, que posee — curso de la órbita del preparador, natural
  para un fisio) + curso nuevo `tecnicas_rehabilitacion` (avanzada:
  rehabilitacion+tratamiento, 8sem 26M) + élite.
- rehabilitador: curso nuevo `readaptacion_deportiva` (avanzada:
  readaptacion+recuperacion_funcional, 8sem 26M — trabaja los dos attrs
  que ningún fx consume directamente, vía de mejora honesta del nivel) +
  élite.

### UI e i18n

- Enfermería: la nota explicativa vieja decía «No hay fisioterapeuta
  separado como en el PCF7 original — decisión documentada» (comentario)
  y el médico «gobierna la enfermería entera»: se actualiza el comentario
  y se añade una nota visible de la gramática nueva + bloque compacto con
  los cuerpos médicos contratados y el efecto de su especie. La nota
  existente sobre lesiones/seguro no se toca (sigue siendo verdad — sus
  claves i18n no mueren).
- i18n: solo las claves de los roles incorporados; «Lesiones musculares»,
  «Recuperación», «Prevención» y «Seguimiento::medico» reutilizan filas
  existentes.

### Resultado de la verificación end-to-end (cierre de la hornada F3.2)

Todo en verde en la misma sesión:

- **smoke-staff-f3b.mjs** (harness nuevo, tools/visual/): arranque con los
  dos roles open y ninguno contratado; sin_recaidas podada del catálogo;
  dept Servicios médicos con 3 puestos (médico + 2 sin crear) y mercado de
  3 candidatos por puesto; contratar cobra la firma exacta con asiento y
  noticia. Matemática exacta de scopedRecovery: fisio muscular 95 → 0.38
  en fibrilar/sobrecarga y 0 en articulares/graves; fisio rapida 100 →
  0.20 en todas; rehab graves 95 → 0.38 en ligamentos/menisco y 0 fuera;
  solape fisio avanzada + rehab graves → 0.5 acotado (no 0.76); solape
  articular de la pareja → 0.5. Medición en el CICLO REAL (playNext) con
  azar clavado y médico aislado: control sin fx — fibrilar 4→2 y esguince
  3→1 en 2 jornadas; experimento fisio muscular 95 — fibrilar curado
  (4→0) y esguince sin acelerar (3→1, control negativo de familia);
  prueba del tope en ciclo — con aceleración 0.5 y azar 0.3 ligamentos
  8→4, con azar 0.6 NO hay aceleración (8→6: sin el tope sería 4). La
  enfermería muestra las dos tarjetas del cuerpo médico con el efecto de
  su especialidad y la nota de la gramática. Despedir al fisio apaga su
  fx (scoped 0) sin apagar al rehabilitador, y el puesto vuelve a sin
  crear con mercado. Persistencia tras save + recarga.
- **smoke-i18n-staff.mjs** extendido: lote 212 claves (20 nuevas de la
  hornada) en los 7 idiomas; recorrido it/fr/de con el fisio contratado —
  positivos visibles de rol/attr/especie/curso en empleados y de la nota
  y la tarjeta médica en la enfermería, fallback=0, overflowX=0. T pasa
  de 1286 a 1306; _orphan-i18n=0, _dead-i18n=0.
- Regresión: smoke-staff VERDE, smoke-cursos VERDE (43 cursos — el
  catálogo suma los 2 nuevos y las compatibilidades se cuentan dinámicas),
  smoke-retro VERDE, npm test 18/18, npm run build ok. smoke-staff-f3
  actualizado a la bolsa de 6 puestos (conteos de mundo: 15 tarjetas, 6
  sin crear, dept E con 3) — la mecánica de F3.1 se verifica intacta.

### Deuda descubierta (NO de esta hornada, anotada para su zona)

Las descripciones de FORMATION_INFO de la alineación (12 cadenas de los
sistemas: «Mediocentro en rombo…», «El sistema más equilibrado…») NUNCA
tuvieron fila en T — pasan por variable a t() y son invisibles al
extractor estático, así que orphan-i18n no las delata. Salieron al medir
fallback en la familia de pantallas de la alineación. La medición de la
enfermería en smoke-i18n-staff se aísla por pestañas documentadamente;
la deuda es de la zona alineación y merece su propio mini-lote i18n.

### Deuda que queda abierta tras F3.2 (siguientes hornadas, en orden sugerido)

1. scouting completo (oj_nacional/oj_internacional/oj_juvenil/
   analista_mercado, dept C) — cobertura por regiones/especies de la
   bolsa de ojeo de F1.5; merece tanda propia por tamaño;
2. defectos_propios/ajustes del analista — requieren mecánica honesta
   nueva (el equipo propio hoy es transparente);
3. sin_recaidas del rehabilitador — requiere CREAR la mecánica de
   recaídas (evento negativo nuevo, decisión de diseño propia);
4. entrenador (primer entrenador) — decisión de ficción pendiente;
5. economía/comunicación/operaciones/dirección — necesitan mecánica
   nueva de club (comercial, eventos, matchday);
6. curso coordinacion_cantera (organizacion+evaluacion_juvenil) para el
   coordinador de inferiores;
7. la tira superior del escritorio sigue mostrando los 9 roles clásicos
   — decisión consciente documentada en F3.1;
8. FORMATION_INFO sin filas en T — deuda i18n de la zona alineación
   (descubierta en esta hornada, ver arriba).

## F3.3 — scouting: gramática de cobertura regional y primera pieza `oj_nacional`

**Diseño documentado ANTES de implementar (lo pedía la tanda).** El scouting
no se cablea como «más porcentaje» abstracto: tiene que producir dos cosas
medibles — **cobertura** (qué jugadores ocultos de la bolsa llegan a la
agenda) y **fiabilidad** (cuánto miente la media estimada de cada jugador).
La primera pieza implementable completa es `oj_nacional`; los otros tres
roles del departamento C quedan cerrados hasta que exista su fuente de datos
honesta.

### 1. La cobertura es geográfica por COMPETICIÓN, no por pasaporte

Un jugador se cubre donde juega, no por su nacionalidad: un brasileño en La
Liga pertenece a la cobertura del fútbol español; un español en la
Bundesliga pertenece a la cobertura alemana. Motivo de datos y de ficción:
los packs traen el pasaporte en formatos históricos inconsistentes
(`ESP`/`Spain`, `NED`/`NED` frente a `NLD`, `GER` frente a `DEU`, Yugoslavia
como `FRY`/`SCG`/nombre largo), así que el pasaporte queda como dato
biográfico pero NO alimenta mecánicas. La clave geográfica mecánica es el
`country` de la liga del SeasonPack, estable y del propio registro.

Gramática de regiones para las hornadas siguientes:

- **País propio** — la competición del pack arrancado. Es el territorio del
  ojeador nacional.
- **Europa** — países UEFA del registro; territorio del especialista Europa.
- **Sudamérica**, **África**, **Asia y otros** — los tres grandes bloques del
  catálogo internacional. Cuando exista mercado exterior, cada entrada
  llevará su país de competición y una tabla ISO→región decidirá el bloque;
  nunca se inferirá por apellidos ni por pasaporte.

Hoy el mercado solo contiene jugadores de la liga arrancada. Por tanto NO se
abren `oj_internacional` ni `analista_mercado` en esta pieza: sin bolsa
extranjera/libres/valores de contrato serían decoración. Tampoco se abre
`oj_juvenil`: su producto propio es la fiabilidad del potencial de perlas, y
merece una tanda que trabaje el filial/cazatalentos con más profundidad. La
gramática queda escrita aquí para que esas hornadas no improvisen.

### 2. Especies de la bolsa de ojeo

La agenda base sigue siendo la de oficio: los 12 mejores profesionales de la
liga que cualquier secretaría conoce. La bolsa oculta crece de 9 a un máximo
de 12 entradas y pasa a tener cinco especies honestas, todas derivadas de
datos reales del pack:

- `extra` — desborde de calidad de Primera (media ≥68 que los topes de
  posición dejaron fuera de la agenda base). Cuota 3.
- `joven` — profesionales de Primera de ≤21 años. Cuota 3.
- `raro` — desconocidos baratos de Primera (media 58-67). Cuota 2.
- `veterano` — oportunidades veteranas de Primera (30+ años y media ≤72; las
  estrellas veteranas no son «oportunidades», son calidad/base). Cuota 2.
- `inferior` — juveniles reales pre-debut de las canteras ajenas que el pack
  ya trae (`youth` por club). Cuota 2. Si un pack no tiene cantera documentada
  no se inventa nadie: la especie simplemente no existe en esa liga.

Los profesionales conservan la fórmula de precio del mercado. Los juveniles
de cantera llevan una media de partida coherente con la gramática de debut
ya existente (`potential×~0.72`, techo bajo) y un precio orientado por
potencial: el crack generacional cuesta aunque hoy no rinda; el potencial no
se muestra como número en la interfaz.

### 3. Producto mecánico del ojeador nacional

`oj_nacional` es un puesto sin crear del departamento C. Sus cuatro
especialidades son coberturas dentro del fútbol nacional, no four icons
sin efecto:

- `primera` (attr conocimiento): revela `extra` de Primera y, sobre todo,
  cierra la niebla de TODOS los profesionales de Primera del país — es el
  experto en la competición que se ve cada semana.
- `inferiores` (attr deteccion): revela `inferior` (canteras ajenas) y
  cierra su niebla.
- `promesas` (attr evaluacion_potencial): revela `joven` e `inferior` y
  cierra la niebla de los jugadores de ≤21 años y de las perlas de cantera.
- `veteranos` (attr evaluacion_tecnica): revela `veterano` y cierra la
  niebla de los jugadores de 30+ años.

La cobertura se calcula por especie: fuerza `fx` revela
`round(nº_de_la_especie × fx)` entradas, ordenadas por criterio de la
especialidad (calidad en Primera/veteranos, precocidad y potencial en
promesas/inferiores). La unión es lo visible; no se apilan duplicados. Los fx
broad de F1.5 (`red_eficiente`, `jovenes_mercado`, `mercado_raro`,
`hallazgos`) NO se tocan en esta pieza: siguen revelando la bolsa como red
generalista. El solape es intencionado — el jefe de ojeadores da anchura y
el especialista da profundidad/fiabilidad; son compras distintas.

La fiabilidad es por jugador, no global: la media estimada mantiene el ruido
determinista ±4 de F1.5, la pareja ojeador analista/secretario analista la
cierra para todo el mercado como antes, y el especialista nacional la cierra
solo en su territorio. Combinación complementaria:

```
precisión = 1 − (1−precisión_general) × (1−precisión_del_beat)
horquilla = 4 × (1−precisión) / (1 + 0.35×informes_rapidos×semanas)
```

Así un especialista en Primera de élite deja las medias de la liga nacional
casi exactas aunque no haya analista de mercado, pero no sabe más que nadie
de una perla de cantera; y al revés. `scoutSpread()` sin argumento conserva
la horquilla base para el harness/heredados; `scoutSpread(entry)` es la
horquilla real de ese jugador.

### 4. El juvenil ojeado entra por la cantera, no por el once

Un `inferior` fichado NO aparece directamente en la plantilla de primera con
15 años: pasa a `S.youthPlus` y se muestra en la ventana Filial como una
incorporación externa. Desde ahí usa la vía ya existente: impresión difusa
por estrellas y «Subir al primer equipo» con la misma fórmula de debut que
las perlas propias (incluido el efecto del entrenador juvenil de F3.1). El
fichaje es un activo adquirido: queda aunque el ojeador se marche después
(las bonificaciones mueren con el empleado; los jugadores fichados, no).

Limitación honesta de migración: los payloads de arranque antiguos no tienen
las especies `veterano`/`inferior` ni la marca geográfica. En partidas ya
arrancadas el ojeador nacional sigue mejorando la fiabilidad de Primera/
promesas/veteranos, pero no puede revelar especies que el payload nunca
trajo; preparar la liga de nuevo regenera el mercado completo. No se migra
de mentira.

### 5. Lo que queda fuera de esta pieza (anotado para las siguientes)

- `oj_internacional`: exige mercado extranjero real. Diseñar entonces la
  federación de packs/bolsa internacional y la tabla ISO→región; no se
  simula con nacionales «de fuera» que ya juegan en la liga.
- `oj_juvenil`: lectura fina del potencial y detección global de perlas;
  necesita decidir si la cantera ajena tiene seguimiento temporal/informes.
- `analista_mercado`: gangas, libres y valor económico; hoy no existen
  libres ni valor de mercado separado del precio pedido.
- Rebalanceo del solape broad/especialista si las partidas reales muestran
  que el jefe coordinador trivializa la bolsa de 12.

### 6. Estado: IMPLEMENTADO y verificado end-to-end (2026-12-10 noche)

Pieza `oj_nacional` cerrada y jugable:

- **staffdef/staff**: rol abierto (puesto sin crear del dept C, no entra en
  GAME_ROLES), salario base 30, avatar stadium/sweater, cuatro specs con
  descripciones de efecto medible y cursos `deteccion_talento` (heredado) +
  `scouting_nacional`/`evaluacion_promesas` (nuevos, avanzados 8 sem/26M).
  `FX_ATTR` mapea sc_primera→conocimiento, sc_inferiores→deteccion,
  sc_promesas→evaluacion_potencial, sc_veteranos→evaluacion_tecnica.
- **packboot**: la bolsa crece de 9 a 12 con cuotas por especie
  (extra 3 / joven 3 / raro 2 / veterano 2 / inferior 2 — el resto rellena
  si un pack no tiene cantera); cada entrada lleva `leagueCountry` (del
  registro, no del pasaporte) y `leagueTier` primera/inferiores. Los
  inferiores son juveniles REALES pre-debut de canteras ajenas del pack,
  con media de partida potential×~0.72 (45-62) y precio por potencial.
- **league**: `SCOUT_BEATS` — cada spec revela su especie por cuota propia
  (primera→extra, inferiores→inferior, promesas→joven+inferior, veteranos→
  veterano) con criterio de lectura propio; los broad de F1.5 intactos.
  `scoutSpread(entry)` es por jugador: la pareja analista cierra para todo
  el mercado y el beat solo en su territorio, combinación complementaria
  verificada (beat 0.9 solo → horquilla 0.4; +secretario analista 0.5 →
  0.2, nunca por debajo de la exactitud). Fichar un `inferior` lo mete en
  `S.youthPlus` (filial, no once) con su club de origen; promociona por la
  vía normal (`youthPool()`); el activo sobrevive al despido del ojeador.
- **app**: mercado muestra edad y etiqueta Cantera en inferiores; filial
  muestra el club de origen de la incorporación externa; ATTR_ES suma
  conocimiento/evaluacion_tecnica/evaluacion_potencial.
- **i18n**: 15 filas nuevas (T 1324→1339), homónimo deliberado
  «Primera división::scouting» (la fila plana es el nombre propio de la
  liga española y se conserva; la acepción genérica flexiona). Huérfanas 0,
  muertas 0.
- **verificación**: smoke-staff-f33.mjs nuevo verde end-to-end (mercado
  12+12, beats exactos, complementaria, UI, fichaje al filial, despido,
  promoción, partido, persistencia); regresiones verdes: smoke-i18n-staff
  (lote 227 claves, homónimos), smoke-i18n-economia, smoke-staff,
  smoke-staff-f3 (cuentas de la bolsa 16 tarjetas/7 sin crear/21 cands),
  smoke-staff-f3b, smoke-cursos, smoke-retro, npm test 18/18, npm run build.

Pendiente para las siguientes hornadas (en orden del plan): `oj_internacional`
(exige mercado extranjero real — diseñar la federación de packs primero),
`oj_juvenil` (lectura fina de potencial/perlas) y `analista_mercado` (gangas,
libres, valor económico). La gramática de regiones del §1 ya está escrita
para no improvisarlas.


## F3.4 — mercado extranjero real y `oj_internacional` (2026-12-10 noche, diseño documentado ANTES de implementar)

**Decisión de la sesión (lo pedía la tanda):** de las tres piezas pendientes
del dept C se implementa `oj_internacional`, porque la excusa original del
plan («exige mercado extranjero real que no existe») resultó ser superable:
el registro world.json tiene 1.071 ligas jugables en 27 temporadas y CADA
temporada arrancable trae ligas extranjeras contemporáneas reales (2000/01:
12 ligas europeas con plantillas y medias verdaderas — Zidane 94 en la
Juve, Nedvěd 90 en la Lazio; 2024/25: 53 ligas de todos los continentes).
El mercado extranjero honesto NO necesita inventar nada: necesita una
federación de packs. `oj_juvenil` y `analista_mercado` quedan en cola en
ese orden.

### 1. La federación: digest internacional offline por temporada

Descargar los packs extranjeros enteros en el navegador es inaceptable
(~150 KB × 12-65 ligas por temporada). La vía honesta es la de siempre del
proyecto: ETL offline. `tools/db/export_intl_market.py` recorre el registro
world.json (la fuente autorizada — la misma que `deriveUefa`, nunca los
packs sueltos del directorio que no son jugables) y genera un digest
compacto por temporada: `public/data/intl/<season-key>.json`
(`2000-01.json`, mismo esquema de nombre que los packs).

Por cada liga de la temporada, del pack: hasta 8 profesionales con
media ≥66, tope 3 por posición (POR 2), ordenados por media. Campos
compactos por jugador: `q` (qid), `n` (nombre), `pos`, `med`, `age`,
`nat`, `club` y `cid` (nombre real y qid del club), `lg` (nombre propio
de la liga), `ctry` (country ISO-2 del registro — el mismo tipo que el
`leagueCountry` doméstico), `iso3` (prefijo de competition) y `reg`
(región horneada offline). Sin `f`/trayectoria/palmarés: el fichaje
internacional no tiene base de datos biográfica en la liga arrancada
(degradación honesta — la ficha muestra lo que el club sabe de él, que
es lo de mercado; si se quiere bio completa algún día, la vía es la
carga perezosa del pack de su liga, deuda anotada). Dedupe por qid en
toda la temporada: un traspaso de invierno no puede aparecer dos veces.

La tabla ISO-3→región vive SOLO en el exportador (el navegador no infiere
geografía): `europa` = la misma lista UEFA que ya usa packboot para las
copas (ISR/KAZ dentro, como en la realidad); `sudamerica` = CONMEBOL;
`africa` = CAF; `asia` = el resto (AFC + CONCACAF + Oceanía — la especie
se llama «Asia y otros» precisamente por esto). La región se hornea en el
digest porque es dato geográfico estable, no decisión de juego.

### 2. La bolsa internacional en packboot

`prepare()` descarga el digest de la temporada junto al pack, con
tolerancia a 404: sin digest no hay internacionales (honesto, igual que
la especie `inferior` sin cantera). La bolsa de ojeo crece con una tanda
internacional de 8 entradas ocultas, cuotas-garantía por región:
**europa 4 / sudamérica 2 / áfrica 1 / asia 1**. Si una región no tiene
ligas documentadas en esa temporada (2000/01 no tiene Sudamérica: la
primera liga sudamericana del registro es 2010/11), sus huecos se
rellenan por pura media entre las regiones presentes — la misma gramática
del «resto» de la bolsa doméstica. Topes de posición globales en la
tanda: POR 2, resto 4 (espejo de la agenda base). La competición
arrancada se filtra entera: ningún jugador de la liga del usuario entra
por la vía internacional (ya lo cubre el mercado doméstico).

Cada entrada internacional lleva: `scout` = `intl_<region>` (tag de
especie-beat, combinable con la gramática F3.3 sin romperla),
`leagueCountry` = ISO-2 de SU liga (nunca el doméstico — la cobertura es
por competición), `leagueTier` primera, `league` = nombre propio de la
liga para la UI y `region` para la horquilla territorial. Precio: la
MISMA fórmula por media que el mercado doméstico, prima de galáctico
incluida. PODA CONSCIENTE documentada: no hay coeficiente entre ligas en
esta pieza — la escala plana interna ya abstrae el dinero y el valor
económico fino es la deuda del `analista_mercado`, que no existe sin
mercado de libres. Mejor una pieza honesta pequeña que un coeficiente
inventado.

### 3. Producto mecánico del ojeador internacional

`oj_internacional` (ya declarado en el catálogo F3, cerrado hasta hoy)
pasa a ser CONTRATABLE. Sus cuatro especialidades son coberturas
regionales del catálogo internacional, con la misma gramática de beats
que el nacional:

- `europa` (attr conocimiento_int): revela `intl_europa` por cuota propia
  y cierra la horquilla de fiabilidad de esos jugadores.
- `sudamerica` (attr oportunidades): revela `intl_sudamerica` y cierra
  su niebla — la tierra de las oportunidades infravaloradas.
- `africa` (attr investigacion): revela `intl_africa` y cierra su niebla
  — el mercado que exige red de investigación profunda.
- `asia` (attr evaluacion): revela `intl_asia` y cierra su niebla — los
  mercados lejanos se leen con evaluación fina.

DECISIÓN DE DISEÑO DURA (la que da valor al puesto): los fx broad de
F1.5 (`red_eficiente`, `jovenes_mercado`, `mercado_raro`, `hallazgos`)
cubren SOLO el mercado doméstico — la red generalista del club es
nacional (prensa y contactos de la liga que se juega). La única ventana
al extranjero es el especialista internacional. En partidas viejas no
cambia nada (todo su mercado era doméstico); en las nuevas, contratar al
jefe de ojeadores ya no asoma ni una entrada extranjera. El solape
broad/especialista del mercado doméstico se conserva intacto.

La horquilla de fiabilidad sigue la gramática F3.3 sin excepciones: la
pareja analista de F1.5 la cierra en TODO el mercado (también en
internacionales — analizan vídeo y datos de cualquier liga), el beat
regional cierra solo en su territorio y la combinación es complementaria
(`1−(1−a)(1−b)`), nunca por debajo de la exactitud. El fichaje
internacional es un profesional: entra en la plantilla por la vía normal
(no en el filial — no es un juvenil pre-debut) y queda como activo aunque
el ojeador se marche.

Migración honesta (misma política que F3.3): los payloads de arranque
antiguos no tienen la tanda internacional; en partidas ya arrancadas el
ojeador internacional puede contratarse pero no revela nada que el
payload nunca trajo. Preparar la liga de nuevo regenera el mercado
completo. No se migra de mentira.

### 4. UI, i18n y cursos

- El mercado muestra la liga de procedencia de los internacionales en la
  línea secundaria (`club · Serie A`): nombre propio, SIN pasar por t()
  — los nombres de competición reales no se traducen ni anotan deuda
  (misma política que compT/museo). Los domésticos no cambian.
- ATTR_ES suma `conocimiento_int` («Conocimiento internacional») y
  `oportunidades` («Oportunidades»); `investigacion`/`evaluacion` ya
  estaban mapeados. FX_ATTR: sc_europa→conocimiento_int,
  sc_sudamerica→oportunidades, sc_africa→investigacion, sc_asia→evaluacion.
- Reutilizos i18n por misma acepción exacta (NO se insertan): «Europa» y
  «África» ya existen como filas de T con la misma acepción geográfica —
  el territorio de scouting ES el continente. «Sudamérica» y «Asia y
  otros» son filas nuevas. Las descripciones de efecto de los cuatro
  beats se afilan al efecto medible real (las del catálogo eran
  «Cobertura de…» vagas, pre-mecánica).
- Cursos: hereda `evaluacion_futbolistas` del catálogo (trabaja
  evaluacion, que posee) y estrena `scouting_internacional` (avanzada,
  8 sem/26M, conocimiento_int+investigacion) y `redes_internacionales`
  (especializada, 4 sem/15M, oportunidades). Salario base 34 — la red
  internacional es más cara que la nacional (30), en línea con analista.
- Noticia de fichaje: la plantilla «¡Bombazo!…» existente ya nombra al
  club de origen — no hace falta literal nuevo.

### 5. Lo que queda fuera de esta pieza (anotado para las siguientes)

- Coeficiente de precio entre ligas y valor económico fino: es la materia
  del `analista_mercado` (tercera pieza de la cola), no de esta.
- Base de datos biográfica de internacionales fichados (bio, trayectoria,
  palmarés): exigiría la carga perezosa del pack de su liga en la ficha.
  Deuda anotada — hoy la ficha muestra lo de mercado, honestamente.
- `oj_juvenil` (segunda pieza de la cola): lectura fina del potencial de
  perlas del filial y de los jóvenes/inferiores del mercado — el
  seguimiento temporal de perlas se decide en su tanda.
- Rebalanceo de cuotas regionales si las partidas reales muestran que
  4/2/1/1 desatiende regiones con muchas ligas (2024/25: 53 ligas).

### 6. Estado: IMPLEMENTADO Y VERIFICADO (2026-12-10 noche VIII)

Pieza cerrada end-to-end. Verificación (toda la batería en verde):

- `tools/visual/smoke-staff-f34.mjs` (nuevo): mercado 12+20 en La Liga
  2000/01, cuotas por región exactas (2000/01: las 8 europa porque no hay
  otras ligas; 2024/25: europa 4/sudamérica 2/africa 1/asia 1 medido),
  broad solo doméstico (ojeador a 0.99 revela 12/12 domésticas y 0/8
  internacionales), beat europa del empleado 7/8 en su territorio,
  horquillas por territorio y combinación complementaria, honestidad
  económica (Zidane 94 = 1380M supera el presupuesto inicial ~832M y
  `sign()` lo rechaza — patrón Mendieta), fichaje con coste exacto que
  entra en PLANTILLA con noticia Bombazo, despido apaga fx y el activo
  permanece, UI con liga de procedencia y pie de sin-rastrear correcto.
- Regresiones: smoke-staff-f33 (cuentas F3.4: bolsa 20, pie 18,
  geografía solo doméstica), smoke-staff-f3 (17 tarjetas/8 sin crear/24
  candidatos/deptC 3/tras despedir 5 sin crear), smoke-staff (coberturas
  broad recalculadas sobre la bolsa doméstica: 11 al 90%, 5 al 45%),
  smoke-staff-f3b, smoke-cursos, smoke-i18n-economia, smoke-retro —
  todos verdes. smoke-i18n-staff: lote 240 claves en 7 idiomas con
  fallback=0 y positivos del internacional en it/fr/de. npm test 18/18,
  npm run build OK.
- Datos: `tools/db/export_intl_market.py` genera los 27 digests
  `public/data/intl/<temporada>.json` (8.550 jugadores reales con media;
  2000/01: Zidane 94 Juve, Bergkamp 91 Arsenal, Shearer 90 Newcastle).
  i18n: T 1339→1350 con insertador (`tools/_insert-i18n-staff-intl.py`);
  «Europa»/«África» reutilizadas por misma acepción geográfica exacta.

AVISO DE ENTORNO permanente para esta pieza: los digests viven en
public/data/intl/ — un vite zombi con caché vieja sirve HTML en su ruta
(fallback SPA) y el mercado internacional desaparece sin error visible.
Síntoma: mercado con 20 de bolsa pero 0 intl_ en las species. Remedio:
matar el vite del puerto y relanzar limpio.

## F3.5 — `oj_juvenil`: lectura fina del potencial (2026-12-10 noche IX, diseño documentado ANTES de implementar)

**Decisión de la sesión (lo pedía la tanda):** la última pieza pequeña del
departamento C. Inventario previo verificado contra los datos reales — el
diseño honesto parte de lo que el juego YA sabe:

### 0. Inventario: qué sabe hoy el juego del potencial (verificado en pack)

- **El potencial es un dato REAL en los packs**, no una abstracción:
  · las perlas de cantera (`youth` por club) llevan `potential` con fuente
    documentada (`potential_source: sofifa`) — La Liga 2000/01: 56 perlas
    reales pre-debut, potenciales 62-89, media 73,8;
  · TODOS los profesionales llevan `pcf.potencial_max` (412/412 en La Liga
    2000/01, fuente sofifa_curva/heurística): el joven lo tiene por encima
    de su media (Yeste 20 años: media 72, techo 80) y el veterano lo tiene
    consumido (potencial_max == media). Es dato real del pipeline FIFA.
- **El potencial ya manda en mecánica**: fija la media de debut de las
  perlas (×0,75, promote()) y es el TECHO del entrenamiento de las perlas
  promovidas (`p.potential` capa el crecimiento; el resto de la plantilla
  no tiene techo transportado — deuda anotada abajo, fuera de esta pieza).
- **Lo que ve el usuario HOY**: en el filial, estrellas difusas GRATIS y
  exactas por tramo (88+ 5★, 80+ 4★, 72+ 3★, resto 2★) — son las
  impresiones del director de cantera, que es empleado base. En el mercado,
  NADA: el inferior se ficha a ciegas cuando su precio lo manda el
  potencial (med = potencial×~0,72 — un avispado puede sospechar por la
  media, y esa coherencia se conserva: la lectura confirma lo que la media
  insinúa), y del joven profesional no se sabe si su techo es 74 u 88.
  Tras el fichaje/la promoción, el techo vuelve a la invisibilidad.
- **No hay evolución temporal de perlas en el filial** (el potencial es
  estático durante la temporada): los «informes semanales de progreso»
  no tendrían nada honesto que reportar. PODADO del alcance — si algún
  día la cantera se vuelve dinámica, el seguimiento será su propia tanda.

### 1. El producto: la dimensión FUTURO, que nadie más lee

La gramática de scouting ya cubre el PRESENTE: las medias estimadas las
afinan la pareja analista (F1.5) y los beats territoriales del nacional/
internacional (F3.3/F3.4). El `oj_juvenil` NO toca esa gramática — su
producto propio y exclusivo es la **lectura del potencial**: cuánto puede
llegar a ser, no cuánto es. Sin solape de producto con el nacional (él
afina medias de joven/inferior; el juvenil lee techos — son compras
distintas que se complementan: uno te dice lo que rinde hoy, otro lo que
puede llegar a rendir).

La lectura es una estimación con niebla, en la gramática de siempre:

```
horquilla = 6 × (1 − fx_del_territorio)     — el futuro es más incierto
estimación  = potencial_real + ruido_det    que el presente (medias: 4)
              (hash del id, misma mecánica  exacta cuando horquilla < 1
               que scoutNoiseOf)            con especialista de élite
```

En el mercado la estimación nunca baja de la media real del jugador (el
techo honesto es ≥ la media en todos los packs: nadie proyecta por debajo
de lo que ya es). Ruido determinista: la misma lectura tras recargar.

### 2. Territorios y especialidades (gramática F3.3 exacta)

Tres especialidades activas + una podada, cada una con efecto medible:

- **`precoz`** — «Detección precoz» (attr `deteccion`, fx
  `cantera_desconocidos`): COBERTURA. Revela entradas `inferior` y `joven`
  del mercado doméstico por cuota propia (`round(n × fx)` por especie),
  ordenadas por **potencial real** — su red peina los campos de categorías
  inferiores y encuentra al crack antes que al mediano. Solape intencionado
  con `sc_promesas`/`sc_inferiores` del nacional (mismo patrón documentado
  en F3.3: compras distintas — el nacional cubre la competición entera,
  el juvenil solo la cantera profunda) y con el broad `jovenes_mercado`.
- **`potencial`** — «Potencial» (attr `evaluacion_potencial` — REUTILIZADA
  del nacional por misma acepción exacta, la declaración traía
  `potencial_eval` duplicada; fx `potencial_preciso`): territorio FILIAL
  propio. Abre la estimación numérica del potencial de las perlas de casa
  (propias y fichadas — las ve entrenar cada semana) y la cierra con su
  fuerza. Las estrellas gratis se conservan intactas: son el trabajo del
  director de cantera base; el especialista añade el NÚMERO.
- **`tecnica`** — «Proyección técnica» (attr `proyeccion`, fx
  `potencial_mercado` — renombrado del declarado `joyas_tecnicas`, nunca
  cableado: la clave interna debe decir lo que hace; el nombre visible se
  afila del vago «Técnica»): territorio MERCADO doméstico. Abre y cierra
  la lectura de potencial de las entradas del mercado doméstico de ≤21
  años (cualquier especie, incluida la agenda base — la lectura es cuestión
  de EDAD, no de cobertura) y de la especie `inferior` (pre-debut: su techo
  es la única pregunta que importa). Justificación honesta: el talento ya
  visible en competición se proyecta viendo jugar; no hace falta infiltrar
  canteras para leer al que ya debutó.
- **`fisico`** — PODADA (documentado, patrón readaptación de F3.2): el
  potencial es UN número por jugador; «detectar grandes condiciones
  físicas» no tiene dimensión mecánica separada que leer (no hay
  atributos físicos proyectables en juveniles), y subdividir el mercado
  en subterritorios joven/inferior añade complejidad sin cambiar ninguna
  decisión. La cuarta característica `habilidades` queda alimentando solo
  el nivel del empleado (precedente: interpretacion/informes del analista,
  prevencion del fisio).

Combinaciones de plantilla viva (spec+spec2): potencial+tecnica lee en
todas partes; precoz+tecnica es el cazatalentos de mercado puro;
precoz+potencial revela y lee la cantera pero no sabe del mercado. La
diversidad de la bolsa de candidatos importa de verdad.

### 3. Lo que NO hace (fronteras honestas de la pieza)

- **Internacionales sin lectura**: el digest no transporta potencial y la
  red juvenil es doméstica, igual que la broad (decisión F3.4). La lectura
  fina del extranjero sería materia de combinar especialistas — deuda.
- **Sin efecto post-fichaje en entrenamiento**: transportar el techo real
  a los jugadores fichados/plantilla entera cambiaría el balance global
  del entrenamiento (hoy solo las perlas promovidas tienen techo) — es
  otra tanda con su propio diseño de balance. Aquí la lectura es APOYO A
  LA DECISIÓN: a quién fichar, a quién subir primero, por quién pagar el
  precio del crack. Lo mismo que la media estimada de F1.5: su valor
  expira al fichar, y es correcto.
- **Sin informes semanales**: la cantera es estática en temporada; nada
  honesto que reportar (ver §0).

### 4. Transporte honesto del dato (packboot)

`mkEntry` suma `potential` en las entradas de profesionales de ≤21 años
cuando el pack documenta `pcf.potencial_max` (los inferiores ya lo
llevaban). Si el dato no existe en un pack, la entrada no lo lleva y la
lectura simplemente no sale en ella — honestidad de datos, como siempre.
Los internacionales del digest no lo llevan nunca en esta pieza.

Migración honesta (misma política que F3.3/F3.4): los payloads de arranque
antiguos no transportan el potencial de los profesionales jóvenes — en
partidas ya arrancadas la lectura de mercado solo sale donde el payload
trae dato (los inferiores sí lo traían); preparar la liga de nuevo
regenera el mercado completo. El filial no se ve afectado (su potencial
siempre estuvo en el payload). No se migra de mentira.

### 5. UI, i18n, cursos y ficha de empleado

- **Mercado**: las entradas con lectura muestran `Potencial ≈82` /
  `Potencial 82` (exacta) en la línea secundaria, junto a la media —
  misma convención de horquilla que las medias. Solo donde el fx de
  mercado vive y hay dato transportado.
- **Filial**: cada perla suma la misma lectura junto a las estrellas
  cuando el fx de filial vive. Las estrellas no se tocan.
- **Una sola fila i18n** `Potencial {n}` sirve a ambas pantallas (misma
  acepción exacta — la interpolación lleva el ≈ como en `Media {n}`).
- ATTR_ES suma `habilidades` («Habilidades») y `proyeccion` («Proyección»);
  `deteccion`/`evaluacion_potencial` ya mapeados. FX_ATTR:
  cantera_desconocidos→deteccion, potencial_preciso→evaluacion_potencial,
  potencial_mercado→proyeccion.
- **Cursos** (gramática de cobertura completa de attrs): hereda
  `deteccion_talento` (deteccion) y `evaluacion_promesas`
  (evaluacion_potencial) del catálogo — el mercado de formación ya le
  sirve parcialmente, como al nacional — y estrena `scouting_juvenil`
  (avanzada, 8 sem/26M) trabajando `proyeccion`+`habilidades`, los dos
  attrs que ningún curso cubre. Salario base 28 (nicho más estrecho que
  el nacional 30, en línea con entrenador_juvenil). Avatar stadium/sweater.
- Reutilizos i18n verificados antes de insertar: «Detección» y
  «Evaluación de potencial» (attrs, filas existentes); «Potencial» y
  «Detección precoz»/«Proyección técnica»/«Habilidades»/«Proyección» no
  existen como filas — van nuevas. OJO: «Técnica»/«Física» existen como
  attrs de porteros/preparador — NO se tocan ni se reutilizan para specs
  (acepción distinta: capacidad técnica vs lectura de mercado).

### 6. Lo que queda fuera (anotado para las siguientes)

- Techo de entrenamiento global por potencial real (plantilla y fichajes):
  cambio de balance general que exige diseño propio — la lectura de esta
  pieza es la mitad informativa de esa futura mecánica.
- Lectura de potencial de internacionales: exigiría transportar el dato
  en el digest Y decidir la combinación de especialistas (juvenil +
  internacional) — deuda conjunta de F3.4/F3.5.
- Seguimiento temporal de perlas: requiere cantera dinámica (evolución
  real en temporada), que no existe — su propia tanda la decide.
- `analista_mercado` sigue BLOQUEADO: exige mercado de libres y valor
  económico separado del precio pedido. No empezar sin diseño previo.

### 7. Estado: IMPLEMENTADO Y VERIFICADO (2026-12-10 noche IX)

Pieza cerrada end-to-end. Verificación (toda la batería en verde):

- `tools/visual/smoke-staff-f35.mjs` (nuevo): transporte del potencial real
  (3/3 joven + 2/2 inferior en La Liga 2000/01, internacionales sin dato),
  ceguera total sin especialista, contratación con coste exacto y attrs
  del rol, beat precoz (cuota propia inferior+joven, los revelados son
  EXACTAMENTE los de más potencial real — el crack primero), territorios
  disjuntos (tecnica→solo mercado, potencial→solo filial), exactitud de
  élite y horquilla ±3 a fuerza 0.5, suelo en la media real, ruido
  determinista tras recarga, internacionales ≤21 sin lectura aunque el
  beat esté a tope, UI mercado con menciones exactas = entradas con
  lectura (ni una más), UI filial con el número junto a las estrellas
  gratis intactas, despido apagando los dos territorios y persistencia.
- Regresiones: smoke-staff-f34, smoke-staff-f33, smoke-staff-f3 (cuentas
  F3.5: 18 tarjetas/9 sin crear/27 candidatos/deptC 4/tras despido 6),
  smoke-staff (bolsa 20 intacta), smoke-staff-f3b, smoke-cursos (48
  cursos/46 compatibilidades), smoke-filial (ventana sin lectura sin
  especialista — el gratis no cambia), smoke-i18n-economia, smoke-retro,
  npm test 18/18, npm run build — todos verdes. smoke-i18n-staff: lote
  251 claves en 7 idiomas con fallback=0 y positivos del juvenil en
  it/fr/de. i18n: T 1350→1361 con insertador
  (`tools/_insert-i18n-staff-juvenil.py`); «Detección» y «Evaluación de
  potencial» reutilizadas por misma acepción exacta.
- Drive-by menor documentado: el avatar del ojeador internacional pasa a
  stadium/sweater como el resto de ojeadores (caía al fallback de oficina
  por descuido de F3.4).


