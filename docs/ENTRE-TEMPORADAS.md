# Diseño: ENTRE-TEMPORADAS y mundo vivo (propuesta 2026-12-10, pendiente de decisión del usuario)

Documento de diseño pedido por el plan de trabajo (candidato «mundo vivo /
entre-temporadas» del relevo). NO hay nada implementado: es la propuesta que
el usuario debe validar o corregir antes de escribir una línea. Todo lo que se
afirma del código y los datos está verificado en la fecha de arriba; las
referencias son a los ficheros vivos.

## 1. Por qué ahora

El juego es hoy **mono-temporada por construcción**: se elige liga y equipo,
se juega la temporada completa (liga + copa + Europa, ya verificado con
harnesses) y al terminar no hay nada: una pantalla estática con el puesto
final y un botón «Nueva temporada» que **borra la partida** (`data-action=
"reset"` en la vista `partido()` de app.js). La fantasía PCF es carrera
continua — fichar, criar cantera, envejecer con tu plantilla — y el proyecto
ya tiene en los datos la mitad de lo necesario sin descargar nada nuevo.
Además la grabación real de partida (ROADMAP, pendiente) y esta feature
comparten la misma pieza de estado persistente: conviene decidir esto antes.

## 2. Lo que hay hoy (verificado en el código)

- **El motor es mono-temporada por captura de módulo**: `league.js` evalúa
  una sola vez `TEAM` (índice de equipos), `SCHEDULE` (calendario round-robin)
  y `EVENTS` (liga + copas) como `const` de módulo a partir de `PCF.DATA`
  (league.js:14-17). No existe transición: `L.over` es un callejón sin salida.
- **El patrón nativo de re-arranque ya existe**: packboot.prepare() deriva un
  payload, lo guarda en `localStorage['pcf7-boot']` y hace `location.reload()`
  — al re-evaluarse, league.js nace con calendario y equipos nuevos **sin
  tocar una línea de su interior**. Cualquier diseño de transición debería
  montarse en este patrón y no en una refactorización del motor.
- **Mundo vivo intra-temporada ya existe**: entrenamiento semanal con
  multiplicador por edad (1.6 a los ≤18 → 0.25 a los 30+, league.js:517),
  techo de crecimiento por `potential` SOLO para juveniles subidos (l.527 —
  los seniors no llevan potencial al runtime, ver abajo), lesiones con tipo,
  forma y moral, mercado de 12 fichajes fijo en el arranque.
- **La cantera real ya está en los packs pensando en esto**: `youth` trae
  debutantes reales pre-debut con `debut_year` (T+1..T+3) y `potential` —
  datos hoy inertes porque nunca hay T+1 (y el filial está DORMIDO por
  decisión del usuario: no reactivarlo; la mecánica de debut entre temporadas
  no es el filial, no colisiona).
- **Fin de temporada raquítico** (app.js vista partido con L.over): puesto y
  puntos, copas ganadas/perdidas en una línea, y el reset. No hay campeón de
  liga, ni Pichichi/Zamora de la temporada (la maquinaria existe y se muestra
  en clasificación: `L.pichichi()/L.zamora()`), ni palmarés de la carrera,
  ni ceremonia ninguna.

## 3. Inventario de datos disponibles (verificado)

- **Potencial real FIFA por jugador**: `pcf.potencial_max` en TODOS los
  jugadores del pack (no solo cantera). Ej. Madrid 00/01: Raúl media 82 →
  potmax 85, Salgado 78 → 80. HOY NO cruza al runtime: packboot.derive() no
  lo mapea al payload. Puente pequeño.
- **Fase de carrera**: `pcf.career_phase` ∈ CRECIMIENTO/PRIME/DECLIVE (en La
  Liga 00/01: 139/238/35). Derivada de la curva real FIFA del jugador — es la
  pendiente de evolución ya calculada offline.
- **Edad real en la temporada** (`age_in_season`) y fecha de nacimiento.
- **Retiradas reales**: SQLite `trayectoria(player_qid, club, y0, y1, …)` —
  el último y1 es la temporada de retirada histórica. Cobertura medida en
  una plantilla de la época: 24/24. HOY no viaja en los packs: haría falta
  una exportación pequeña (un año por jugador, p. ej. en `f.ret`) filtrada
  con el mismo criterio anti-spoilers de siempre — para la temporada T solo
  importa si la retirada llega en T+1..T+n conforme avanza la carrera.
- **Continuidad de packs**: La Liga tiene packs sin huecos 2000/01→2026/27
  (27 temporadas); 1358 packs en total. Relevante solo para la opción A.
- **Segunda división**: `segundaTeams` son solo metadatos (sin plantillas).
  Ascensos/descensos con plantillas reales NO son posibles con lo servido.
- **Plantillas rivales en runtime**: solo el índice ligero `leaguePlayers`
  (short/pos/med) para Pichichi/Zamora — suficiente para envejecerlas en
  abstracto, no para fichar de ellas con detalle.

## 4. Las tres opciones

### A. Encadenado histórico (la realidad manda)

Al cerrar la temporada se descarga el pack T+1 real y se re-arranca: las
plantillas son las reales de ese año, los fichajes de la realidad suceden,
los ascendidos/descendidos son los verdaderos.

- A favor: cero invención, máximo aprovechamiento del activo diferencial del
  proyecto (los datos), mundo denso sin esfuerzo generativo.
- En contra, y es grave: **el mundo ignora al jugador**. Ganes la liga o
  desciendas, la liga T+1 es la real. Tu plantilla es pisada por la real:
  tus fichajes desaparecen o se duplican (¿Figo está en tu equipo porque lo
  fichaste tú en 2001 o porque el pack dice que seguía?). La posición que
  lograste no tiene efecto alguno. Es la base de datos histórica jugable,
  no un manager de carrera.
- Veredicto del análisis: como modo principal rompe la fantasía PCF. Como
  mucho sería un «modo rewind» separado algún día. **Descartada como base.**

### B. Divergencia pura (what-if generativo)

El mundo evoluciona desde el arranque: todos envejecen +1 cada verano, los
atributos siguen la curva real (potencial_max/career_phase), las retiradas
llegan en su año histórico cuando se conoce y por modelo de edad cuando no,
la cantera debuta en su año real, el mercado se regenera con los jugadores
evolucionados, ascensos/descensos por resultados.

- A favor: la fantasía clásica completa; coherencia total con lo que hace el
  jugador; no depende de huecos de datos para nada crítico.
- En contra: hay que inventar lo que la realidad no necesitó (plantillas de
  los ascendidos de Segunda, regeneración del mercado, cantera de rivales),
  y pasadas unas temporadas el mundo se aleja de cualquier ancla real.
- Riesgo técnico principal: el volumen de estado evolucionado (toda la liga)
  hay que persistirlo y migrarlo — pero el índice ligero ya demuestra que el
  tamaño es manejable.

### C. Divergencia anclada en la realidad (recomendada)

Es B con una disciplina: **los futbolistas son reales y su evolución es la
real, pero el mundo del juego diverge según tus resultados**. Los jugadores
no se inventan casi nunca: envejecen por su curva FIFA real, se retiran en
su año histórico, y los relevos generacionales son los debutantes reales de
la cantera de cada club (el dato `youth` ya existe con ese fin). Lo que
diverge es lo que el jugador toca: resultados, clasificaciones, campeones,
fichajes, tus decisiones.

- A favor: la fantasía PCF completa sobre fútbol real — el espíritu del
  proyecto (no un clon de PCF, fidelidad de espíritu) y su activo único. El
  contenido generativo se reduce al mínimo honesto (ascensos: ver abajo).
- En contra: mismo coste de estado persistente que B; hay decisiones de
  diseño finas (mercado, ascensos) que tomar con cuidado.

**Recomendación: C**, con una precisión importante: nada de esto borra la
opción de «una temporada y fin» — el reseteo seguirá existiendo para quien
quiera jugar sueltas.

## 5. Piezas de diseño que hay que decidir (con propuesta)

1. **Evolución de atributos**: med → techo potencial_max siguiendo
   career_phase. Propuesta: crecimiento anual determinista por jugador
   (semilla qid) dentro de una banda, sin azar salvaje — las curvas FIFA ya
   son la realidad medida; el motor no debe ser más volátil que los datos.
   Los veteranos en DECLIVE pierden 1-3 puntos/año según la pendiente real.
2. **Retiradas**: año histórico cuando existe (export nuevo `f.ret`),
   modelo de edad+posición cuando no (porteros más tarde, como la curva GK
   ya medida). Ceremonia: noticia de despedida en el diario, el jugador sale
   de la plantilla en la transición. Sin sustitutos automáticos: el mercado
   y la cantera son la respuesta del jugador.
3. **Debuts de cantera**: cada verano, los juveniles reales del club con
   debut_year == T+1 pasan a estar disponibles (noticia «el filial anuncia»).
   No es reactivar el filial: es la incorporación anual, no una pantalla.
   Los de rivales entran en el índice ligero de la liga.
4. **Mercado**: regenerar cada verano con el criterio actual (top por
   posición, tope 12) sobre la liga evolucionada. Diseño fino pendiente: si
   un jugador fichado por el usuario sigue en su plantilla, no puede salir
   también en el mercado (invariante de unicidad — el jugador existe una
   sola vez en el mundo).
5. **Ascensos/descensos**: la pieza más fea en datos. Propuesta honesta de
   alcance: en la primera versión NO hay descenso del usuario — los tres
   peores de la liga son reemplazados por los tres mejores de la bolsa real
   de Segunda (metadatos existentes), con plantillas generadas del nivel de
   su fuerza (es lo único inventado, explícito y acotado). El descenso del
   usuario como consecuencia real es una fase posterior que exige decidir
   qué es jugar en Segunda (¿otro pack? ¿misma liga abstracta?).
6. **Copas y Europa**: el arranque nuevo repesca bolsas por fuerza como ya
   hace deriveUefa/deriveSegunda — la composición diverge sola porque la
   fuerza evoluciona. Sin trabajo extra de diseño en v1.
7. **Economía**: presupuesto nuevo de directiva según posición/palmarés de
   la temporada cerrada (el mecanismo de la noticia de inicio ya existe).
   Contratos: wage anual re-negociado en abstracto (revalorización por
   crecimiento de media), sin pantalla nueva en v1.
8. **Estado de carrera**: objeto separado del save de temporada —
   dinero/palmarés/estadísticas históricas/reputación — que viaja entre
   arranques. Es LA misma pieza que necesita la grabación real pendiente
   del ROADMAP: hacerlas juntas o al menos con el mismo diseño.

## 6. Camino por slices jugables (vertical slice mandatorio)

- **Slice 0 — Cierre de temporada** (independiente de la decisión grande,
  necesario en todas las opciones): pantalla de fin de temporada rica —
  campeón de liga, tu trayectoria, Pichichi y Zamora reales de la simulación
  (la maquinaria existe), campeones de copa/Europa, resumen del año —
  sustituyendo el callejón actual. Verificable en harness simulando la
  temporada completa por evaluate (rápido) y contrastando con standings().
  Es pequeño, jugable y no toca nada de la paralela.
- **Slice 1 — Transición mínima jugable**: al pulsar «Nueva temporada» en la
  pantalla del slice 0, en vez de borrar: envejecer plantilla e índice de
  liga +1 año (atributos por career_phase, retiradas históricas de tu
  plantilla), re-derivar payload y re-arrancar MISMA liga (sin ascensos aún,
  composición de equipos idéntica). El mercado se regenera. Se juega la
  segunda temporada completa. YA ES JUGABLE y es la prueba de fuego del
  patrón de re-arranque.
- **Slice 2 — Cantera anual**: debuts reales en T+n con noticias.
- **Slice 3 — Ascensos abstractos** (punto 5) y descenso del usuario decidido.
- **Slice 4 — Estado de carrera + grabación real** (converge con el ROADMAP).

Cada slice es una tanda o dos, con harness propio en tools/visual/.

## 7. Decisiones del usuario (RESPONDIDAS 2026-12-10 noche)

1. **Dirección: OPCIÓN C confirmada** — futbolistas reales con evolución
   por curva real, el mundo diverge por los resultados del jugador.
2. **Descenso del usuario: INNEGOCIABLE desde el primer slice de
   ascensos** — si queda en zona de descenso, baja a Segunda. OJO: esto
   amplía el alcance del slice 3 — hay que decidir qué es jugar en
   Segunda (¿pack real de Segunda de esa temporada si existe en el
   registro? ¿liga abstracta generada?). Inventario de disponibilidad de
   packs de Segunda pendiente antes del slice 3 — los slices 0-2 no
   dependen de esta decisión.
3. **Evolución: determinista por curva real** — crecimiento anual
   predecible por jugador dentro de banda, sin azar salvaje de brote/bust.
4. Cuándo encajarlo respecto a la grabación real (comparten estado de
   carrera): recomendación, slice 0 y 1 no dependen de ella; el 4 sí.
   (Sin respuesta explícita — se asume la recomendación salvo corrección.)

ENTRE-TEMPORADAS DESBLOQUEADO — en construcción desde 2026-12-11
(slice 0 en curso por la sesión diurna).

## 8. Riesgos y límites conocidos

- **El save mono-temporada y la grabación provisional**: la transición
  invalida la clave actual (lleva la temporada en el nombre). Migración a
  diseñar en slice 1 — no subestimarla, es la pieza con más probabilidad de
  bug sutil.
- **El índice ligero de rivales no tiene edad**: envejecer med de rivales
  exige añadir edad/potencial al índice ligero en el derive (crece un poco,
  documentado en su comentario) o re-descargar el pack en la transición
  (gratis: está en el servidor, y feedDB ya lo hace para la base de datos).
  Propuesta: re-descargar y evolucionar desde el pack, no inflar el payload.
- **Nombres/alias**: el aliasing de clubes es determinista, así que el mundo
  evolucionado sigue hablando igual; los jugadores generados para ascensos
  (slice 3) necesitarán nombres — pendiente, no bloquea los slices 0-2.
- **Colisiones**: todo esto es league.js/packboot/app.js en zonas que la
  paralela no toca para empleados (su F1 es staff); aun así, protocolo
  habitual de revisar git log antes de editar.
