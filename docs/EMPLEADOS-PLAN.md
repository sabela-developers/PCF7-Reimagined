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
