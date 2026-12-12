# ROADMAP

## Grabación real de partida — HECHO (2026-12-11, verificado end-to-end)

El inventario honesto midió que la grabación (L.save / TEMPORADA_99.PCF) ya
cubría casi todo el progreso real — estado entero en S serializado: jornadas,
economía, fichajes, táctica, Pichichi, copas, clasificación — y que el hueco
verdadero era de diseño: el diálogo de salida avisaba SIEMPRE aunque no
hubiera nada que perder y llamaba «provisional» a la grabación. Implementado:

- Huella de progreso en league.js (`unsavedProgress()`): compara el estado
  vivo con la referencia de la última partida nueva/grabación/carga,
  excluyendo lo que muta al mirar pantallas (view/unread/staffMarket). La
  referencia se captura tras normalizar en load() — la migración de campos
  no es progreso del usuario. `fpDiff()` queda como diagnóstico de harnesses.
- El aviso de salida solo se abre con progreso sin grabar; sin nada que
  perder la salida va directa al launcher. Textos honestos nuevos sin la
  palabra «provisional»; botón «Salir sin grabar» (las dos claves viejas
  quedan dormidas en T — la limpieza de muertas sigue aplazada).
- «Salir sin grabar» descarta DE VERDAD: revierte la memoria a la última
  grabación o a temporada recién creada (teamsel reentra conservando el
  estado en memoria — sin reversión el aviso mentiría). OJO: la acción
  canónica vive en app.js y launcher.js no debe redefinir «to-launcher»
  (Object.assign la pisaría — bug cazado por el harness).
- Trampa beforeunload: cerrar/recargar la pestaña con progreso sin grabar
  pide la confirmación nativa. La grabación sigue manual («Grabar liga»).
- Harness: tools/visual/smoke-grabacion.mjs (38/38 PASS) — arranque limpio,
  salida directa, ambas ramas del aviso, reversión real en las dos ramas,
  mutaciones profundas persistentes tras recarga (fichaje/promoción/vector
  de desmarque), diario sin ensuciar. smoke-i18n-opciones.mjs actualizado al
  contrato nuevo (ensucia de verdad con playNext antes de cada rama).

El botón de salida del manager significa «volver al menú principal» (decisión
fijada); «Pantalla de inicio» como botón separado se eliminó.

## Fase 0 — Andamiaje (1 sesión)
Repo, build TS, pantalla vacía con router de escenas, tema base.

## Fase 0.5 — Base de datos histórica (1984/85 → presente)

Antes de que "elegir equipo" sea real, la plantilla/equipos deben venir de
datos históricos, no de literales. Ver `docs/DATABASE.md`.

- Constructor canónico: `tools/db/pcfutbol_retro_db_builder_v6.py`.
- Catálogo de temporadas: `tools/db/catalog_seasons.py` →
  `temporadas_manifest.json` (84 temporadas España + Italia).
- Bloqueante actual: corte de WDQS + cobertura desigual de `P1923`.
- Tarea: importar `SeasonPack` al motor TS y sustituir `data.ts` hardcodeado.

## Fase 1 — Vertical slice jugable (objetivo: jugar ya)
1. Menú principal con estética PCF7-reimaginada (base: mockups en
   pcf5-work/mockup del otro proyecto).
2. Nueva partida: elegir equipo de la liga española 96/97 o similar.
3. Plantilla: ver jugadores con atributos.
4. Simular jornada: motor propio v0 (goles esperados Poisson bivariado +
   modificadores por táctica/moral/forma).
5. Clasificación y calendario avanzando semana a semana.
6. Guardar/cargar.

**Definición de hecho**: puedes jugar una temporada completa (rápido, sin
partido visual) y sentir tensión por el título. Todo lo demás son fases.

## Fase 2 — Promanager
Finanzas, patrocinios, obras del estadio, empleados, prima/directiva.

## Fase 3 — Partido visual
Visor 2D del partido (nuestro motor, eventos del sim). Opción de integrar un
simulador visual existente para partidos destacados — evaluar League-Soccer
solo si encaja (ojo: es 3D tiempo real, NO batch).

## Fase 4 — Mercado y mundo vivo
IA de traspasos, cantera, otras ligas en segundo plano, prensa.

## Fase 5 — Pulido y modding
Temas, editor de datos, localización.

## Spec: descripciones/perfiles (petición del usuario 2026-12-06)

Perfiles de equipos y jugadores redactados desde HECHOS (nunca parafrasear
Wikipedia: los hechos no tienen copyright, el texto sí). Requisitos:

1. **Por temporada, no genéricos**: la descripción se genera en el contexto de
   la temporada jugada. Ej. jugador en 2003/04: edad que tiene ESE año, club
   de ese momento, rendimiento reciente (apps/goles de temporadas previas,
   no futuras — sin spoilers). Ej. club: fundación, estadio, apodo, época
   dorada hasta esa fecha.
2. **Traducibles a los idiomas del motor**: generación por plantillas con
   huecos (nunca prosa libre), con las cadenas de plantilla en el i18n del
   motor (public/js/i18n.js). NOTA: el motor tiene 8 idiomas, no 9 (es + las
   traducciones it/fr/de/pl/ru/ja/zh de cada entrada; no hay inglés). Los
   hechos (números, fechas, nombres) son idioma-neutros; la plantilla se
   traduce una vez.
3. Deuda i18n pendiente: las 3 etiquetas de grupo de la personalización
   ("Ayudas automáticas" / "Responsabilidades y profundidad" / "Presentación")
   están solo en español — traducir a los 8 idiomas.
4. Imágenes (harvester webp ya especificado): fotos y escudos se guardan pero
   NO se usan en el juego mientras siga el modo anonimizado.

### IMPLEMENTADO (2026-12-06): ficha de jugador con descripción por hechos

Vertical slice completo: en Plantilla se pulsa un jugador y se abre su ficha
(dorsal, demarcación, edad DE ESA temporada, nacionalidad, media, estado,
moral/forma) con una descripción redactada por plantillas en el idioma activo.

Arquitectura (la decidida tras explorar, ver regla del spec):
- OFFLINE `tools/db/export_facts.py` inyecta en cada pack, por jugador, la
  clave `f` con hechos estructurados e idioma-neutros YA FILTRADOS AL PASADO
  de la temporada (invariante anti-spoilers por construcción): j (año de
  llegada), hg0 (canterano), ha/hg (liga con el club), ca/cg (liga en
  carrera), pa/pg (liga la temporada anterior), pcl (club de procedencia en
  llegadas recientes). Nunca viaja TEXTO en el pack: solo hechos.
- Híbrido stats+trayectoria: stat_club tiene huecos enormes en los 90
  (Roberto Carlos no tiene filas en Europa, Guardiola ninguna) — los totales
  ca/cg/ha/hg son el MÁXIMO de la suma de filas y el prorrateo de las etapas
  de la trayectoria a los años cerrados antes de la temporada. Los números
  recientes (pa/pg) solo salen de filas exactas.
- Filiales excluidos del relato senior (B/II/III/Jong/U23/Castilla/equipos C
  + raíces de familia), reutilizando la lógica de youth_intake.
- ONLINE `public/js/perfil.js` compone 1-4 frases eligiendo plantillas del
  i18n según los hechos (canterano / regreso del canterano / fichaje con
  procedencia / veterano / temporada pasada / totales / cierre de estrella
  / fallback por edad). Los clubes de procedencia se aliasean con la misma
  función del arranque (modo anonimizado consistente; CLUB_OVERRIDES de
  packboot ampliado con las variantes de nomenclatura de la tabla career:
  'Barcelona' → 'FC Barsalona' igual que 'FC Barcelona').
- packboot.derive() hace pasar f/age/nat al payload (plantilla y mercado);
  league.sign() los copia al fichar. PCF.perfil.describe() se usa también
  en el harness para medir cobertura.

Evidencia (harness `node tools/visual/smoke-ficha.mjs`, 0 errores):
- Raúl en 2000/01: "Se formó en la cantera del Real Madridejos y debutó con
  el primer equipo en 1994. La temporada pasada jugó 34 partidos de liga y
  marcó 17 goles. Con esta camiseta suma 216 partidos de liga y 101 goles."
  (edad 23, todo correcto para ESA temporada, capturas en artifacts/visual/).
- Figo 2000/01: "Llegó al Real Madridejos en 2000 procedente del FC
  Barsalona. En liga suma 301 partidos y 46 goles en su carrera." — el
  fichaje galáctico contado con hechos, sin nombrar el club real.
- Sin spoilers: el harness extrae todos los años de la bio y exige ≤ año de
  inicio; cambio de idioma en caliente (es→de) con gramática correcta
  verificada ("In der Jugend des Real Madridejos ausgebildet, debütierte er
  1994 in der ersten Mannschaft. Letzte Saison bestritt er 34 Ligaspiele
  und erzielte 17 Tore.").
- Cobertura: 23/24 jugadores del Madrid 00/01 con bio de hechos; contrato
  en tests/seasonPack.test.ts (4/4: invariante anti-spoilers j ≤ año de
  inicio, coherencia ha ≤ ca, pcl solo en llegadas recientes).
- Deuda i18n saldada: las 3 etiquetas de grupo de la personalización y sus
  hints traducidas a los 8 idiomas.

### IMPLEMENTADO (2026-12-06): ficha de EQUIPO con descripción por hechos

Segunda mitad del spec, mismo patrón que jugadores. La ficha vive en la
pantalla Base de datos (database.js, montada en el commit paralelo 7239745):
club → historia del club + palmarés real.

Arquitectura:
- OFFLINE `tools/db/export_club_facts.py` inyecta en cada pack, por club, la
  clave `cf` con hechos estructurados YA FILTRADOS AL PASADO: fy (año de
  fundación), nick (apodo real, cobertura baja: solo unos 300 clubes de la
  fuente lo tienen — cuando no hay, no se dice nada), t (palmarés previo:
  [año, competición, categoría] con cat l1/l2/cp/eu/wc), gd (época dorada:
  ventana de 10 años con más títulos, mínimo 3; y1/y2 son el primer y último
  título DENTRO de la ventana), cn (nombre oficial de cada competición para
  rotular la tabla). Fuentes: tablas club/winner/competition de
  OpenFootballBase — NO hizo falta Wikidata: founded y nickname ya venían
  en la tabla club, y winner cubre 118 competiciones desde 1871.
- Anti-spoilers por construcción: solo títulos con season_start < año de
  inicio de la temporada (la liga 2000/01 no existe en el pack 2000/01).
  Contrato en tests/seasonPack.test.ts con verificación histórica exacta:
  Madrid 27 ligas y fundación 1902 en 2000/01, Barcelona 1899.
- ONLINE `perfil.js` describeClub() compone 1-7 frases con plantillas i18n
  (13 claves nuevas × 8 idiomas): fundación, apodo, estadio con aforo
  formateado por locale, palmarés contado por categorías (los títulos de
  Segunda NO alimentan la prosa, solo la tabla) y época dorada.
- Puente: packboot.feedDB pasa fy/nick a la raíz del club (inmutables) y
  cf.t/gd/cn al slot de temporada (cambian con ella); el aforo viaja en
  crudo y se formatea con el locale del idioma activo al pintar.
- database.js: bloque "Historia del club" a ancho completo en la ficha y
  tabla de palmarés REAL en la vista Palmarés (reciente primero). La bio
  nunca mezcla datos inventados del interruptor demo: solo hechos reales.

Evidencia (harness `node tools/visual/smoke-club.mjs`, 0 errores):
- Real Madrid 2000/01: "Se fundó en 1902. Se le conoce como «Los Blancos».
  Juega como local en el Estadio Santiago Bernabéu, con capacidad para
  83.186 espectadores. Ha ganado la liga 27 veces, la última en 1996/97.
  Suma 17 copas nacionales. En Europa ha ganado 10 títulos. Su época dorada
  fueron los años 1953 a 1962, con 13 títulos." — todo correcto a ESA fecha.
- Palmarés: 54 filas reales, Champions 1999/00 presente (ganada antes de la
  temporada), nada posterior a 1999/2000; Barcelona 1899/16 ligas correctas.
- Cambio de idioma en caliente (es→de) verificado con gramática alemana.

Límites conocidos del slice:
- La CIUDAD no se usa en la prosa: la fuente la mezcla en francés/inglés
  ('Barcelone', 'Valence') y a veces trae la sede social en vez de la ciudad
  ('Ibaigane Palace' para el Athletic). Pendiente una fuente mejor.
- El apodo tiene cobertura baja en la fuente (~300 clubes de 43k, aunque
  son los grandes: en La Liga 2000/01, 6/20). Si no hay, no se inventa.
- Supercopas nacionales cuentan como copas (categoría cp) por la
  clasificación level≥5 de la fuente.
- La época dorada en empate de densidad se resuelve a la ventana más
  antigua; es factual, no editorial.

### IMPLEMENTADO (2026-12-10): trayectoria real y bio en la ficha de jugador de la Base de datos

Tercera pieza del spec de perfiles: la ficha de jugador de la BASE DE DATOS
(la bio por hechos solo existía en la ficha del manager y la trayectoria
estaba vacía para jugadores reales).

- OFFLINE `export_facts.py` inyecta la clave `tr` por jugador: trayectoria
  senior temporada a temporada ya filtrada al pasado (anti-spoilers por
  construcción), compacta con diccionarios por jugador. Compone filas
  exactas de `stat_club` (autoridad por temporada) con filas de PRESENCIA
  de las etapas del infobox para los años sin estadística detallada — el
  dato desconocido es -1 y se muestra '—', nunca se inventa (sin ella,
  Roberto Carlos parecería no haber jugado jamás en el Madrid: stat_club
  no trae su etapa europea). Las competiciones de año natural llevan marca
  propia (6º elemento) y la UI pinta '1991' en vez del rango europeo:
  la etiqueta es un hecho de la fuente.
- ONLINE `perfil.describe(p, ctx)` acepta contexto explícito de temporada
  y club (la base de datos no es la temporada ni el equipo del usuario);
  database.js monta el bloque «Su historia» en Datos y la tabla real en
  Trayectoria (clubes aliaseados, división real, reciente primero).
  La procedencia ya no escapa el nombre real en modo anonimizado.
- Evidencia: harness `smoke-trayectoria.mjs` verde (Raúl 1999/00 = 34/17
  exactos; 394/411 jugadores con tr en el slot). Contrato en
  tests/seasonPack.test.ts con verificación histórica exacta.
- Límites: las internacionalidades de jugador siguen vacías (no están en
  la fuente). La convención europea ey-1 pierde el último año natural de
  etapas sin filas exactas.

### IMPLEMENTADO (2026-12-10): palmarés de jugador por membresía en plantillas campeonas

Cuarta pieza del spec de perfiles: la pestaña Palmarés de la ficha de
jugador de la BASE DE DATOS (vacía hasta hoy para jugadores reales).

- REGLA medida antes de implementar (casos vitrina Madrid 2000/01): los
  títulos de club los cuentan los jugadores que ESTABAN en la plantilla
  campeona esa temporada. SIN umbral de partidos — medido que stat_club
  tiene huecos sistemáticos (Roberto Carlos no tiene fila de liga en
  1999/00; Guti y Iván Campo no tienen filas en absoluto) y cualquier
  umbral excluiría campeones reales. La membresía es la evidencia
  disponible: FUERTE (fila exacta de stat_club en el campeón esa temporada
  — cualquier competición, no solo liga — o cesión explícita AL campeón) o
  DÉBIL (etapa de propiedad del infobox, que no corta cesiones) con dos
  vetos de contradicción: filas exactas solo en otro club esa temporada,
  o cesión fuera que cubre el año. Medido en el pack 2000/01: 21 vetos por
  filas ajenas y 47 por cesión de 370 candidatos por etapa — los vetos
  muerden. Eto'o cuenta la Champions 1999/00 con honestidad: la fuente
  dice que jugó 3 partidos de Champions con el Madrid esa temporada.
- OFFLINE `export_facts.py` inyecta la clave `pal` por jugador: filas
  compactas [año, comp, idxClub, cat] ya filtradas al pasado (mismo
  invariante anti-spoilers que tr), con categorías del museo (l1/l2/cp/
  eu/wc — misma función category que export_club_facts), diccionario de
  clubes y de nombres de competición por jugador. Dos detalles medidos:
  · año natural: la marca (5º elemento) se decide por la tendencia del
    club campeón medida por QID — la raíz no casa porque winner usa el
    nombre oficial largo ('Clube de Regatas do Flamengo') y stat_club el
    corto ('Flamengo');
  · el club se rotula con el nombre de la PROPIA evidencia del jugador
    (stat_club primero, career después) y no con el winner_name oficial:
    el alias de la ficha sale idéntico al de la trayectoria ('Real
    Madridejos' en ambas; con el nombre largo la mutación era otra).
- ONLINE feedDB pasa `pal` al slot de temporada y database.js expande la
  tabla con la estructura ya existente (compT traduce la competición,
  aliasClubName aliasea el club, reciente primero); la inventada demo
  queda solo de fallback. Cero claves i18n nuevas (tabla ya traducida).
- Evidencia: contrato en tests/seasonPack.test.ts con verificación
  histórica exacta (Raúl 2000/01 = exactamente ligas 1994/95 y 1996/97 +
  Champions 1997/98 y 1999/00; Figo lleva las ligas del Barça 1997/98 y
  1998/99 pero NO la Champions 1999/00 del Madrid — el anti-anacronismo).
  Harness `smoke-palmares.mjs` verde: 208/411 jugadores con palmarés en
  el slot, tabla exacta, Pavón vacío honesto sin invención, alemán sin
  huecos. Cobertura medida 208/412 en La Liga 2000/01 (~35 KB/pack).
- Límites: palmarés de SELECCIONES fuera (existe national_title en la
  fuente — pieza futura junto a las internacionalidades). La evidencia
  débil por etapas puede contar algún cedido no registrado como loan en
  el infobox (la fuente no lo sabe; honestidad disponible). La Supercopa
  de España no existe como competición en winner (no sale: la fuente).

## Spec: medias reales FIFA/FC via SoFIFA (peticion del usuario 2026-12-06, PRIORIDAD ALTA)

Sustituir la calibracion heuristica de medias por ratings reales de EA Sports:

1. Fuente preferente: datasets publicos de Kaggle ya scrapeados de SoFIFA
   ("FIFA complete player dataset" por version: FIFA 15-23, FC 24+). Descarga,
   no scraping. Si faltan versiones (FIFA 07-14), scraping directo de sofifa.com
   paginado por version como plan B.
2. Cada version FIFA/FC mapea a temporada (FIFA 07 = 2006/07 ... FC 26 = 2025/26).
   Cobertura: 2006/07 en adelante. Para 2000/01-2005/06: extrapolar hacia atras
   la primera medicion conocida del jugador (misma filosofia que el pico de
   carrera) o mantener la calibracion heuristica actual como respaldo.
3. Mapeo: overall -> media PCF; potential -> potencial oculto; pace/shooting/
   passing/dribbling/defending/physic -> VE/RE/AG/CA/FE/PA/EN con matriz por
   posicion. Join por nombre normalizado + fecha nacimiento (o club+temporada).
4. La calibracion heuristica por stats queda como fallback para jugadores sin
   cobertura FIFA (ligas menores) — combinar, no descartar.

## DECISION del usuario 2026-12-06: filial OCULTO de la interfaz

El boton Filial del despacho esta oculto (`hidden data-filial-off` en index.html),
no borrado. Los datos de cantera siguen en los packs (invisibles). El usuario
redisenara el enfoque del filial mas adelante. NO reactivarlo ni reimplementarlo
hasta nueva orden. El codigo de app.js (vista filial) queda dormido.

## PRIORIDAD MAXIMA: calidad de plantillas (feedback del usuario probando Real Madrid 2000/01)

El usuario encontro en vivo: Hierro 81 pero Corrales 82, dos porteros Sanchez,
34 jugadores en plantilla. Diagnostico ya hecho:

1. **Plantillas infladas (34 vs ~24 reales)**: la reconstruccion traga a
   cualquiera con una sola aparicion. Casos reales del Madrid 00/01: Carlos
   Sanchez (portero juvenil, sobra), Zafra (qid NO), Tote, Minambres, Ruben,
   Sergio Sestelo (1 partido), Alberto Rivera. Corregir: cap de plantilla
   (~25-28) priorizando por apps/año reales; los de 1-2 apariciones fuera.
2. **BUG stats join: apy=None en TODA la plantilla del Madrid 00/01** — ni
   Casillas ni Raul tienen career_stats en una plantilla de template (no
   reconstruida). Sintoma visible: Casillas 75 < Illgner 80 (en 00/01 Casillas
   era el titular). Por eso la escalera de bonus no mordia y la calibracion
   dependia solo de legends+club delta. Revisar stint_stats: el join por
   club_title falla para plantillas base del template (nombres de club no
   canonicos); usar club_qid como en los reconstruidos.
3. **Club delta eleva a los don nadie**: Corrales 82 porque la media top-14 del
   Madrid (cargada de leyendas v6) empuja a toda la plantilla. El delta debe
   escalar con la señal propia del jugador (multiplicativo sobre el bonus, no
   aditivo plano) o tope: nadie sin minutos reales supera al titular medio.
4. **Nombres**: mostrar nombre completo con el nombre conocido en mayusculas
   ("Zinedine ZIDANE"). Y el short de brasileños falla: sale "Carlos" en vez
   de "Roberto Carlos" — shortName() de packboot coge la ultima palabra; los
   titulos de Wikipedia YA son el nombre comun (usarlos, no recortarlos ciegos;
   para compuestos tipo "Roberto Carlos" no cortar).
5. Verificacion tras cada fix: Real Madrid 00/01 = ~24 jugadores, Casillas
   sobre Illgner, Corrales/Sestelo en 60-72, sin porteros juveniles duplicados.

### Estado 2026-12-06: bugs 1-3 IMPLEMENTADOS y verificados

- Bug 1+2 en `import_enriched.py` v3: cap con la tabla `stat_club` (apps/goles
  reales por temporada, antes ignorada) + join de trayectoria por player_qid
  (el club solo desempata; cubre traspasos de invierno y fallos de
  canonicalizacion). Cobertura de stats en plantillas template 84.5% -> 94.1%.
  Matiz sobre el diagnostico original: el join NO estaba roto para el Madrid
  (sus qids casaban); el sintoma Casillas 75 < Illgner 80 era del hueco pre-FIFA
  que tapo el ladrillo FIFA Index. El join SI fallaba en clubes con titulo no
  canonico y en traspasos: de ahi el 15% sin datos.
- Bug 3 en `generate_attributes.py`: delta multiplicativo (ver AGENTS.md).
- Verificacion en el pack final: Madrid 00/01 = 24 jugadores, Casillas 86 >
  Illgner 71, porteros Illgner/Cesar/Casillas (sin el juvenil Carlos Sanchez),
  fuera Zafra/Tote/Rivera/Sestelo/Minambres/Ruben/Corrales (todos por la regla
  de 0-2 apariciones o sin etapa de primer equipo: el criterio "60-72" quedo
  vacuo — los supervivientes de rotacion baja como Munitis 74/Celades 72 ya
  salen saneados). e2e smoke-retro en verde, npm test 3/3.
- Bug 4 (nombres) IMPLEMENTADO en `packboot.js` (misma fecha, tanda aparte):
  shortName() ya no corta a ciegas. El titulo de Wikipedia ES el nombre comun:
  mononimos intactos; compuestos con nombre de pila al final ("Roberto Carlos",
  "Joao Paulo", "Sergi Roberto") y apellidos demasiado comunes en 2 palabras
  ("Guti Hernandez", "Dani Alves", "Xabi Alonso", es+pt top) usan el nombre
  completo; el resto corta al apellido con particulas; colisiones dentro de la
  plantilla vuelven al nombre completo. Display estilo PCF en plantilla/
  mercado/noticias: "Zinedine ZIDANE" (apellido en mayusculas) salvo mononimos
  y compuestos, que se quedan tal cual. Verificado en vivo: Madrid 00/01 con
  gol de "Guti Hernandez" en cronica real, capturas plantilla/alineacion sin
  desbordes, npm test 3/3, smoke-2010 en verde. Reglas validadas antes contra
  375k jugadores de los packs (90% corte normal, 1.6% colisiones reales).

## Spec IMPLEMENTADO (2026-12-06): escala FIFA 05/06 inflada + curva GK + estimacion multi-medicion

Implementado en `sofifa_import.py` con medicion empirica previa (scripts en
artifacts/analysis/, evidencia completa en el docstring de REMAP_ESCALA):

1. **Remap de escala FIFA 05/06**: la medicion QQ de cohortes emparejados
   demostro que FIFA 07-15 comparten una unica escala (la moderna; las
   fronteras 07->08...14->15 son planas en todos los cuantiles) y que el
   estiramiento es exclusivo de FIFA05/06, que comparten el MISMO. Coeficientes
   finales: real = 0.82*(viejo-72)+72 para las versiones 5 y 6, medidos por el
   exceso de delta intra-jugador en la frontera F06->F07 sobre el baseline de
   fronteras consistentes (~0 en 72-77, -1.4 en 78-81, -2.4 en 85-87, -4.5 en
   91+). Se aplica al cargar FIFA Index a overall Y atributos detallados (la
   escala estirada es de todo el juego viejo; asi overall y categorias quedan
   consistentes). Las versiones 07-20 NO se tocan. Limite conocido: si FIFA05
   estuviera algo mas estirada que FIFA06 en la cola 94+, el error residual
   es ~1 punto.
2. **Curva de carrera especifica de porteros** (no estaba en el spec original;
   salio de la evidencia al verificar): los porteros tienen pico empirico a
   los 32-33 (vs 29 en campo) y declinan a la mitad de ritmo (~0.5/año,
   ancla post-33; Buffon 88 a los 39 en FIFA18). Sin ella las extrapolaciones
   hacia atras inflaban el pico de porteros veteranos (Cesar: mediciones
   planas 80 a los 33-35 -> con la curva GK ese 80 ES su pico).
3. **Estimacion multi-medicion** (idem): la extrapolacion ya no usa solo la
   medicion mas cercana sino el promedio de lo que implica CADA medicion en
   la edad objetivo, ponderado por 1/(distancia+1)^2. Reduce la varianza y
   amortigua las sobrevaloraciones individuales de las versiones viejas que
   ningun remap global puede corregir (Makelele 91 en FIFA05 cuando su
   consistencia moderna posterior era ~80). Limite conocido: los que maduran
   muy pronto (Raul, Owen) quedan algo infravalorados en pre-pico, porque la
   rampa media espera mejora que ellos ya habian consumado; la correccion
   fina exigiria pendientes por jugador (modelo jerarquico).

Verificacion (pack regenerado + harness en vivo, todo en verde):
- Madrid 00/01 antes -> despues: Makelele 93->86, Cesar 86->78, Casillas
  86->79 (siguiendo por encima de Illgner 71), Figo 90->88 (estrella top
  clara), Roberto Carlos 89->85, Raul 87->82, Morientes 88->83, Salgado
  84->78. Nadie por encima de 88 en toda la plantilla.
- smoke-retro / smoke-2010 / smoke-sofifa en verde; 2010/11 intacto (era de
  medicion directa: Messi 90, Cristiano 89, Xavi/Iniesta 87); npm test 3/3.
- La curva de campo se recalculo con mediciones remapeadas: declive post-29
  en -1/año (ancla) y rampa joven sin deformar.

## Spec IMPLEMENTADO (2026-12-06): cobertura directa FC 24-26 (fuente 3)

Ultima extension de cobertura del ladrillo SoFIFA: las temporadas 2023/24 en
adelante ya no se extrapolan hacia adelante desde FIFA 23 (la curva
multi-medicion derivaba al alza: Mbappe 93 curva, Courtois 90 eterno,
fichajes nuevos en heuristica pura). Fuentes y descarga exacta en
`tools/db/SOFIFA_FUENTE.md` (fuente 3, con los descartes documentados):

- FC 24: espejo HuggingFace del dataset de Stefano Leone (esquema sofifa,
  update 2 = lanzamiento). FC 25: scrape ya hecho de los ratings oficiales
  de lanzamiento de ea.com (categorias directas; sin potential ni dob — el
  potential lo estima el pico de carrera y la identidad la completa la
  fusion por pid). FC 26: dataset rovnez (CC-BY) espejado en GitHub,
  esquema sofifa exacto, snapshot de lanzamiento. Los pid de EA continuan
  estables en FC 24+ (verificado: Messi 158023, Mbappe 231747, Yamal 277643),
  asi que la fusion sigue siendo exacta por pid y las mediciones nuevas se
  integran solas en pm.meas sin tocar estimate().
- Indice fusionado resultante: 78.288 jugadores, 324.447 mediciones,
  cobertura DIRECTA continua FIFA 05 -> FC 26 (2004/05-2025/26).
  Tops de lanzamiento reconocibles en las tres versiones (FC 25: Rodri/
  Mbappe/Haaland 91; FC 26: Salah/Mbappe 91).
- Limites conocidos: FC 25 no trae potential (estimado por pico de carrera:
  Mbappe/Yamal salen conservadores ~89-91) ni dob en la propia fuente
  (residuo minimo en jugadores que solo existen en FC 25). FC 27+
  (2026/27 en adelante) sigue extrapolando desde FC 26 hasta que exista
  dataset publico.

Verificacion (pack regenerado + harness nuevo `tools/visual/smoke-2024.mjs`
en vivo en el puerto 5194, todo en verde):
- Madrid 2024/25 antes -> despues: Mbappe 93 curva -> 91 sofifa; Courtois
  90 eterno -> 89 directo; Alexander-Arnold 89 sin medida real -> 86
  directo; plantilla 22 curva + 4 heuristica -> 25 sofifa + 1 curva.
  Nadie por encima de 91. Madrid 2023/24: 24 de 26 con medicion directa
  (Vinicius 89, Bellingham 86 con pot 91). Madrid 2025/26: 25 sofifa +
  1 heuristica; Huijsen 82 con medicion real FC 26.
- Lamine Yamal 2024/25: 90 heuristica -> 81 sofifa (rating real de
  lanzamiento FC 25; en el pack servido por el propio vite).
- smoke-retro / smoke-2010 / smoke-sofifa siguen en verde (sus eras no se
  tocan); npm test 3/3; npm run build sin errores nuevos.
- Ojo al verificar en vivo: Yamal (81) NO sale en el mercado en juego aunque
  sea correcto — el mercado se limita a los 12 mejores jugadores de otros
  equipos con tope 4 por posicion y los delanteros de 84+ lo llenan
  (Lewandowski 88, Griezmann 88, Nico Williams 85, Raphinha 84). Su sanidad
  se comprueba en el pack servido (/data/seasons/ESP-LL-2024-25.json).

## Inventario medido del estado SoFIFA (2026-12-12) y diseño del slice de las capas dob

Tanda de inventario + slice. Sondas offline nuevas, reproducibles:
`tools/db/inventario_sofifa.py` (cobertura/holdout/muestras/riesgos/higiene,
volcado en `tools/db/inventario_sofifa.json`) y `tools/db/medir_join_dobcapas.py`
(comparativa de variantes de la cascada, volcado en `medir_join_dobcapas.json`).
Nada de lo medido repite el roadmap: todo sale de los packs servidos, del
índice SoFIFA cargado en memoria y de squads_enriched.json.

### I.1 Cobertura real por era medida en los packs servidos

Conteo de `pcf.attributes_source` sobre los 1358 packs
(`sofifa` = medición directa, `sofifa_curva` = extrapolada, `heuristica`):

| era | total | %directa | %curva | %heurística | big5 dir/cur/heur | resto dir/cur/heur |
|---|---:|---:|---:|---:|---|---|
| 2000/01-2003/04 | 20998 | 0.0 | 76.5 | 23.5 | 0/85.6/14.4 | 0/69.6/30.4 |
| 2004/05-2013/14 | 110549 | 49.2 | 33.7 | 17.1 | 89.3/8.8/1.9 | 37.8/40.8/21.4 |
| 2014/15-2022/23 | 167688 | 54.0 | 27.6 | 18.4 | 95.5/3.5/1.0 | 47.6/31.3/21.1 |
| 2023/24-2025/26 | 61274 | 50.9 | 27.4 | 21.7 | 94.7/3.8/1.5 | 45.0/30.6/24.4 |
| 2026/27 | 21819 | 0.0 | 58.3 | 41.7 | 0/95.4/4.6 | 0/54.2/45.8 |

La era directa big5 está cerrada (89-95% directas); el resto de ligas mezcla
curva y heurística por cobertura real del juego de EA (estructural, no bug).
La cola heurística por era llega a max 84-89 en ligas sin anclas suficientes
para techo dinámico — comportamiento documentado del puente trans-liga, no
regresión (el contrato ≤80 de tests es para la cantera, no para seniors).
Higiene del pipeline: deriva de composición squads_enriched vs packs = 0 en
la muestra (ESP/ITA 2000/01, ESP 2024/25).

### I.2 Error honesto de la extrapolación (holdout, era densa FIFA 15-23)

Se oculta cada medición real y se re-estima con la lógica exacta de
`estimate()` (multi-medición ponderada); 15596 estimaciones:
distancia 1 → MAE 1.63 (sesgo 0.0), distancia 2 → MAE 2.67 (+1.16),
distancia 3 → MAE 3.8, distancia 4+ → MAE ~3.2-3.5. Porteros igual o mejor
en dist1 (1.54) pero con cola más gruesa en distancias largas. Es la cota
honesta del error de `sofifa_curva`: las temporadas 2000/01-2003/04 (a 1-4
versiones de FIFA05) llevan un error típico de 2-4 puntos en jugadores
extrapolados — ruido aceptable y documentado, no sesgo sistemático.
La extrapolación 2026/27 (distancia 1 desde FC 26) tiene deriva media
+0.03 contra el overall FC 26 — plana, correcta.

### I.3 Muestras de jugadores reconocibles (pack servido)

Correctas y coherentes con la verificación histórica: Madrid 00/01 Raúl 82 /
Figo 88 / Casillas 79+pot92 / Roberto Carlos 85 / Makélélé 86; Buffon 84
pot91 en Parma; Maldini 90; Totti 85. Messi 90 (2010/11) / 94 (2018/19);
Cristiano 89; Xavi/Iniesta 87. Mbappé 91 / Yamal 81 pot89 / Bellingham y
Vinícius 90 (2024/25). Top 2026/27: Mbappé 92, Bellingham 91, Yamal 90 —
crecimiento joven por curva, plausible; Haaland/Donnarumma 91 en PL.
Casos límite documentados:
- **Batistuta 64 heurística en Roma 2000/01**: NO existe en ninguna versión
  FIFA05+ (se retiró en 2005 jugando en Qatar, liga no cubierta) — límite
  estructural de cobertura, no bug de join. Su media baja es el límite
  conocido de la heurística con veteranos (base por edad baja + shift de
  liga), documentada; tocar la calibración heurística global por un caso
  así sería reequilibrio por intuición.
- **Luis Alberto / Lima (Benfica)**: errores de MES o día-mes invertido en
  las fechas de nacimiento de las fuentes — la capa dob_cercano (mismo
  año-mes) no puede rescatarlos nunca. Límite upstream documentado.
- Distancias de extrapolación pre-2004 en big5: 964/1057 a distancia 4
  (lo esperado), ~90 a distancia 5-9 (riesgo medido y acotado: MAE ~3.5).

### I.4 Lo que el inventario descubrió de verdad: las capas dob del join

Tres defectos medidos, no sospechados:

1. **`dob_cercano` es una fábrica de falsos positivos (el más grave)**.
   Hoy produce 1343 joins de jugadores únicos y 1337 llegan con solape de
   UN solo token en nombre compuesto. Validación independiente por CLUB en
   ventana ±2 años: solo **5.0% de confirmación** (41 sí vs 784 no, 512 sin
   evidencia). Ejemplos flagrantes de asignación de las mediciones de OTRA
   persona: 'Christian Möckel'→'Christian Panucci', 'Marco Bode'→'Marco
   Antonio Ruíz' (Bode se retiró en 2002: ni está en FIFA05+), 'Igor
   Korneev'→'Igor Protti', 'Jorge Bermúdez'→'Jorge Almirón'. Causa
   estructural: a la capa solo llegan nombres AUSENTES del índice —
   población enriquecida en no-cubiertos reales, donde cualquier homónimo
   de pila nacido el mismo año-mes es solape único. ~1337 jugadores únicos
   / ~7493 filas jugador×temporada llevan hoy medias de otra persona en los
   packs: es veneno de datos, peor que la heurística.
2. **`ambiguo_nombre` aborta la cascada antes de las capas de fecha** —
   exactamente al revés de lo que la fecha permite hacer. 527 jugadores
   únicos con dob fallan hoy así; la reordenación rescata 116 (~878 filas)
   y son estrellas visibles de verdad: Ronaldo (Inter/Parma/Madrid, hoy 74
   heurística en 2000/01), Adriano (Parma 2001/02, 84 heurística), Cafu,
   Edu (Arsenal), Zé Roberto, Sean Davis, Luis Muriel (Atalanta: error de
   DÍA en la fuente FIFA, 16 vs 18 abril), Jonathan dos Santos, Marek Čech.
   Invariante verificado: 0 jugadores de los que unen hoy cambian de pid.
   Control negativo de la regla estricta: los rescates débiles de 1 token
   rechazados son justo los falsos ('André Luiz'→'André Gumprecht',
   'Paul Robinson'→'Paul O'Grady', 'Jorge Silva'→'Artur Jorge').
3. **Entidades HTML sin escapar en FIFA Index** (`Paul O&#39;Grady`):
   109 jugadores del scrape con tokens corruptos — inalcanzables para
   cualquier solape de tokens. Retro-era sobre todo (John O'Brien, Bruno
   N'Gotty). Fix trivial en la carga.

Descubierto y DESCARTADO documentadamente para este slice:
- **Pids duplicados** (Ivica Olić existe dos veces: ASCII v5 y unicode v6-9,
  misma dob exacta — empatan en todo y no rescata ni la reordenación):
  exigiría fusión de identidades por evidencia de club/versión; pieza
  separada si merece. Medido en inventario, no implementado.
- **FC 25 sin potential**: las 16161 mediciones v25 carecen de él; el
  pipeline estima con pico de carrera y queda sistemáticamente conservador
  (diff media +3.83 contra el potential real de FC 26 del mismo pid en los
  11659 comparables jóvenes; casos extremos tipo Nyoni 64 vs 84). Fix
  evidente (usar el potential de la medición vecina del mismo pid cuando
  exista) pero el potencial apenas es visible en juego hasta que la línea
  de entre-temporadas lo haga morder — se documenta y se implementará
  entonces, no se infla este slice.
- Errores de mes/día-mes invertido en dobs de las fuentes: irrescatables
  por diseño (Luis Alberto, Lima), límite honesto.

### I.5 Diseño del slice (cerrado ANTES del código)

Un solo cambio coherente en `sofifa_import.py`, en dos piezas independientes:

**Pieza A — reparación de las capas dob:**
1. `ambiguo_nombre` deja de ser terminal cuando hay fecha de nacimiento: la
   cascada continúa a las capas dob (cercano/translit), que son las que
   desambiguan. El motivo de fallo se conserva si nada rescata.
2. `dob_cercano` endurecido: solo se acepta el solape único si
   (a) la consulta es monónima (un token — el solape 1 ya es la máxima
   evidencia posible: Ronaldo, Cafu, Edu), o
   (b) el solape es de ≥2 tokens (Sean Davis, Marek Čech), o
   (c) el candidato supera la prueba de transliteración de la capa
   dob+translit (≥2 pares disjuntos, mejor ≥0.8 y segundo ≥0.7 — rescata
   las transliteraciones verdaderas medidas: Levchenko, los griegos
   Evangelos/Ewangelos, Vasilios/Vasilis, Hleb; y rechaza correctamente
   incluso a hermanos: Archil→Shota Arveladze NO casa porque 'archil' y
   'shota' no emparejan). Si la prueba falla, la cascada sigue (no hay
   retorno prematuro) y el jugador cae a heurística honesta.
3. Las variantes quedan medidas en la sonda: V0 actual une 41491 únicos
   (dob_cercano 1343, translit 88); V2 estricta une 40270 — transición
   +116 entran / −1337 salen. La pérdida neta de cobertura numérica es
   correcta y buscada: salen veneno, entran verdad.
**Pieza B — unescape de entidades HTML** en los nombres de FIFA Index al
cargar (y por seguridad en todas las fuentes): `&#39;` → `'`.

Verificación del slice: (1) la sonda `medir_join_dobcapas` actualizada a la
variante final reproduce los números y el invariante (0 cambios de pid en
los que unen hoy); (2) verificación offline de estrellas concretas tras el
cambio: Ronaldo 2000/01 ya no es heurística y su media entra en rango de
estrella; los FP de la muestra caen a heurística; (3) regeneración completa
con `tools/db/regen_calib.cmd` (export_positions cacheado →
generate_attributes → export_all → export_game; sin youth_intake: no cambia
el modelo de cantera) — es la única vía honesta: los shifts/techos de liga
se recalculan con los anclas nuevos y no existe exportación parcial
coherente; (4) tras la regen: npm test, npm run build y los harnesses
smoke-retro/sofifa/2010/2024 contra el vite del usuario; (5) verificación
manual en el pack servido de Ronaldo/Adriano/Muriel y de un FP de la tabla.

### I.6 IMPLEMENTADO Y VERIFICADO (2026-12-12 madrugada)

Piezas A y B implementadas en `sofifa_import.py` (la variante V3 de la sonda
es copia exacta de lo implementado y reproduce sus números al decimal).
Evidencia end-to-end tras la regeneración completa de la cadena:

- Join global del pipeline: 298898/382328 filas (78.2%) — antes ~79.8%:
  la bajada neta es la descontaminación buscada. Métodos reales medidos en
  `sofifa_link_report.json`: dob_cercano 1089 filas (antes ~7493),
  dob+translit 868, dob+nombre 277777.
- En los packs servidos por vite (verificado en vivo): Ronaldo Inter
  2000/01 pasa de heurística 74 a **83 sofifa_curva**; Cafu Roma 89,
  Adriano Parma 81, Edu Arsenal 77, Luis Muriel Atalanta 2019/20 de
  heurística inflada 88 a **80 sofifa directa**; rescate transliterado de
  la capa cercana confirmado (Levchenko).
- Controles negativos en pack real: Christian Möckel cae a heurística
  honesta 69 (ya no lleva las mediciones de Panucci); toda la muestra de
  FP (Bode, Korneev, Bermúdez, Groth…) queda en sin_match; el homónimo
  Adriano de Atalanta 2004/05 NO hereda la media del estrella del Inter
  (63 vs 88); Sheva sigue rescatado por dob+translit (83 curva, pot 87).
- Cola heurística desinflada de raíz: ITA 2019/20 max heurística 83 (el
  documentado irrescuable Luis Alberto), ENG 2010/11 max 71, ITA 2005/06
  max 79. Las infladas a 85-89 eran en gran parte fallos de join, como se
  sospechaba en el inventario.
- Entidades HTML: 0 nombres con `&#` quedan en el índice; John O'Brien y
  los 108 compañeros vuelven a ser alcanzables.
- Regresión: `npm test` 18/18, `npm run build`, smoke-retro / smoke-sofifa
  / smoke-2010 / smoke-2024 todos PASS con los valores documentados
  intactos (Messi 94 en 2018/19, 90 en 2010/11; Mbappé 91 y Yamal 81
  directo en 2024/25).
- 2 casos «cambia» medidos donde V0 asignaba un FP y V3 asigna el correcto
  transliterado (Oleksandr Jacenko ya no es Alexander Aliev sino Alexander
  Yatsenko). Límite patológico documentado: hermanos gemelos con dob
  idéntica y apellido compartido (Archil/Shota Arveladze) derrotan incluso
  la capa de fecha exacta si el gemelo correcto no está en el índice —
  preexistente, fuera del slice.
- El lanzador desacoplado queda en `tools/db/lanza_regen.ps1`
  (Start-Process + WorkingDirectory; el WMI crudo no propagaba el cwd y
  `regen_calib` es `.cmd`, no `.bat`).

Deuda documentada que NO entra en este slice (candidatos de tanda futura,
medidos en el inventario): potential de FC25 conservador en juveniles
(diff media +3.83 vs FC26 real del mismo pid; fix evidente usando la
medición vecina, pero el potencial no muerde en juego hasta la línea de
entre-temporadas), 857 jugadores solo-FC25 sin dob, pids duplicados de la
misma persona (Ivica Olić ASCII/unicode — exige fusión de identidades por
evidencia de club), errores de mes/día-mes invertido en dobs upstream
(Luis Alberto, Lima — irrescatables por diseño).

### I.7 Diseño del slice del potential de FC25 (cerrado ANTES del código, 2026-12-12 mañana) — IMPLEMENTADO Y VERIFICADO el mismo día

**Materialidad en juego medida primero** (la premisa de la deuda —«apenas
muerde»— era incorrecta a medias): el potencial es el TECHO de crecimiento
de `evolution.js` (`medStep`: fase CRECIMIENTO acerca la media a
`potencial_max` en pasos de 2-5/año) y se ANCLA AL PACK SEMILLA de la
carrera — la conciliación entre temporadas (`evolvePack`/`toPackShape`) lee
`orig.pcf.potencial_max` del pack de origen, no del pack real de la
temporada nueva: un techo mal puesto en 2024/25 es PERMANENTE en toda la
carrera. Además viaja en el mercado F3.5 (`packboot.js`: el potencial real
del joven ≤21 alimenta la lectura del ojeador y el precio de los
juveniles). Caso extremo medido en el pack servido de hoy: **Endrick 2024/25
med 77 pot 77 — literalmente no puede crecer en carrera**; su potencial
real en FC26 es 91.

**El defecto exacto, acotado por la medición** (sonda
`tools/db/medir_potential_vecinos.py`, JSON homónimo): no es «el pico de
carrera es conservador», es la CENSURA de la carrera. La regla del pico
(potential = pico de la carrera medida del propio jugador) es la correcta
del mundo-vivo cuando la carrera está medida — Koulibaly v13: pico real 89
alcanzado a los 28 en v20. La primera pasada de la sonda midió que aplicar
la vecina EN SUSTITUCIÓN del pico sería un desastre de diseño: 4937 filas
de la era FIFA Index cambiarían y 7343 BAJARÍAN techos correctos
(Koulibaly quedaría 77 por el pot que EA le daba en FIFA 15, antes de su
explosión). El defecto solo existe cuando la carrera NO está medida: el
juvenil de v25 cuya cobertura termina en v26 (edad máxima medida ~19-21,
años antes de su pico real).

**Validación hide-and-estimate no circular** (población: mediciones v15-v23
con pot real, ocultado; escenario exacto v25 = cobertura truncada en v+1):
la regla actual censurada (R0c) tiene MAE 4.41/sesgo −4.37 global y se
desploma en los jóvenes —MAE 12.5 en ≤19, 7.1 en 20-23—; la evidencia
vecina (media del pot del vecino más cercano hacia adelante y hacia atrás
cuando existen ambos —interpolación temporal, el potencial EA deriva a la
baja con el tiempo y la verdad queda en medio—) da MAE 2.25/sesgo −0.53
(≤19: 5.8). A distancia 1 del vecino el error es MAE 1.6-1.7 tanto fwd como
bwd; crece con la distancia pero sigue muy por debajo de R0c. El suelo en
el ovr propio (invariante ya existente) hace innecesario cualquier cap
adicional.

**Regla implementada (F2)** — unión de evidencias con máximo, acotada a la
censura, en la rama directa de `estimate()`:

    medición sin pot, edad ≤ 23 y CARRERA CENSURADA (ninguna medición del
        pid a edad ≥ 24 — la ventana de pico 24-29 no está medida):
            pot = max(pico_carrera_medido, evidencia_vecina)
    evidencia_vecina = media del pot real del vecino fwd y bwd más cercanos
        (o el que exista solo); sin vecinos con pot no hay cambio.
    carrera medida (alguna medición a edad ≥ 24), edad > 23 y rama curva:
        SIN CAMBIOS. La curva ya tiene su vía de upgrade por pot de la
        medición más cercana, que en 2026/27 usa el pot real de v26; y los
        >23 ya tenían pot = media propia (la validación midió que para 28+
        esa regla es casi exacta —MAE 0.1— y la vecina solo añadiría ruido).

Decisiones explícitas y sus límites:
- El umbral de censura es uniforme (24) y no distingue porteros (pico
  32-33): un portero medido a los 24-25 queda «no censurado» con pico algo
  conservador — misma dirección conservadora preexistente, sin regresión.
  Vandevoordt (POR, 22 en v25) queda correctamente rescatado: 76→86 = real.
- El cambio es MONÓTONO al alza por construcción (máximo): ningún techo
  correcto baja jamás (Koulibaly mantiene 89; control negativo estructural).
- Jugadores sin mediciones vecinas con pot (868 de v25, mayoría solo-FC25)
  no cambian: caen en la regla del pico como hasta ahora. Control medido:
  0/631 cambian.
- Impacto esperado medido en packs antes de implementar: 2538 filas
  jugador×temporada directas cambian (todas suben; 0 curva; 0 en edad ≥24):
  2221 en 2023-2025 (diff media +8.8), 224 en 2004-2013 y 93 en 2014-2022 —
  residuo correcto de carreras genuinamente censuradas fuera de la era v25
  (jugadores que salieron del juego antes de los 24). La Liga 2024/25: 98
  filas; reconocibles contra el pot REAL de FC26 del mismo pid: Endrick
  77→91 (real 91), Miley 72→86 (real 86), Nusa →88 (real 88), Vandevoordt
  76→86 (real 86), Bajcetic 73→84 (real 83, error de 1).
- `youth_intake.py` NO se toca en este slice: su techo usa extrapolación
  por curva desde la primera medición (no el pico censurado), así que el
  defecto de censura no le aplica igual. Medición preliminar del candidato
  separado (misma sesión, sin implementar): 1986 jugadores tienen su
  primera medición en v25 y para 889 de ellos el techo de cantera subiría
  con la evidencia vecina v26 (diff media +5.47; Jauregizar 72→88 = real,
  Comuzzo 71→86 = real). Material y candidato claro de la siguiente tanda,
  con su propio diseño (la cantera es donde el potencial más muerde en el
  espíritu PCF) — implementarlo exige regenerar de nuevo la cadena porque
  youth_intake corre antes que generate_attributes.

Verificación: regeneración completa con `tools/db/regen_calib.cmd` vía
`tools/db/lanza_regen.ps1` (los potenciales viajan en players_attributes
→ packs; no hay exportación parcial coherente), después: reconocibles y
controles en el pack servido (Endrick/Güler/Cubarsí 2024/25 suben;
Koulibaly 2012/13 mantiene 89; veteranos y curvas intactos), `npm test`,
`npm run build` y los cuatro smokes de datos.

**IMPLEMENTADO Y VERIFICADO (2026-12-12 mañana):** dos métodos auxiliares
(`_carrera_censurada`/`_vecino_pot`) y la unión de máximo en la rama directa
de `estimate()` en `sofifa_import.py` — nada más; el join queda bit a bit
igual (298898/382328, 78.2%). Equivalencia exacta sonda/implementación
medida antes de regenerar: 0/16161 divergencias en las filas v25 sin pot.
Evidencia end-to-end tras la regeneración completa de la cadena:

- En el pack servido por vite (verificación one-shot con línea base
  capturada pre-regen, 2703 filas de 6 packs): Endrick med 77 pot 77→**91**
  (el pot real de FC26), Yamal 89→**95** (vecino real), Güler 81→**88**,
  Cubarsí 82→**88**; 232 filas cambian de potencial, **0 filas cambian de
  media** (el slice solo toca techos), 0 cambios en edad ≥24, 0 en filas
  curva, 0 violaciones del invariante potencial ≥ media.
- Controles negativos en pack servido: Koulibaly BEL-PL 2012/13 mantiene
  pot **89** (pico de carrera medido, inerte por construcción); Lewandowski
  88=media (el veterano no gana potential de vecinas); los jóvenes sin
  vecinos con pot no cambian (medido en la sonda: 0/631).
- Regresión permanente en `smoke-2024.mjs`: aserciones de potencial de
  Yamal (~95), Endrick (~91), Güler (~87-89) y control Lewandowski
  (pot == media) sobre el pack servido — PASS en vivo.
- Regresión completa en verde: `npm test` 18/18, `npm run build`,
  smoke-retro / smoke-sofifa / smoke-2010 / smoke-2024 PASS con los valores
  documentados intactos (Messi 90 en 2010/11, Mbappé 91 media en 2024/25).
- NO se tocó `public/js/app.js`, `league.js` ni `styles.css` (el slice fue
  íntegramente pipeline offline). `youth_intake.py` tampoco: su candidato
  medido queda como siguiente pieza (ver la nota de la sección).

### I.8 Diseño del slice del techo de cantera con evidencia vecina (cerrado ANTES del código, 2026-12-12 tarde)

**Materialidad en juego medida primero** (sonda
`tools/db/medir_cantera_vecinos.py`, JSON homónimo + `_cambios.json`): de
los 1986 jugadores del índice con primera medición en v25, **505 están
realmente en las canteras de los packs** (ventana de debut T+1..T+3, edad
≤22, ligas del registro), distribuidos por temporada de cantera con pico en
2021-22 (287 entradas) y 2022-23 (226) — exactamente las eras de pack donde
sus ventanas de debut caen. En juego el techo muerde dos veces: la media de
debut del juvenil es `round(potential × 0.75) − 4 + ruido` (evolution.js
`debutMed` — Comuzzo debutaría en ~49 con techo 71 vs ~60 con techo 86, la
diferencia entre un donadie y una perla real) y el `potencial_max` ancla el
crecimiento de toda la carrera. La reproducción exacta del techo de
producción quedó verificada antes de medir nada más: **0/44333
divergencias** entre la sonda y `youth_intake.json`.

**Diferencia estructural con I.7 medida y documentada**: en
`fifa_ceiling` el ancla es SIEMPRE la primera medición del pid (mínima
versión), así que no existe medición hacia atrás — la evidencia vecina
posible es solo fwd, la más cercana con pot; la interpolación fwd+bwd de
I.7 degenera a «fwd más cercano» por construcción. Pregunta de diseño del
relevo (¿vecina más cercana a la primera medición o ponderar distancia?):
respondida con datos. El gap entre la temporada de cantera y la primera
medición es amplio (debut_year 2024±2 para el grueso, pero cola de
inclusiones tardías de EA: debut 2014 y primera medición v25) — pero el
techo es un número de escala carrera, no indexado en el tiempo, y la
validación demuestra que la calidad de la evidencia se degrada con la
distancia EN VERSIONES al ancla, no con el gap de cantera: la vecina
correcta es la más cercana a la primera medición, sin más ponderación.

**La validación condenó la unión incondicional y validó los dos gates por
separado** (hide-and-estimate no circular, población de 43226 primeras
mediciones con pot real ocultado; error contra el pot ocultado):

    cruce distancia x completitud (MAE R0 producción -> unión R2):
      censurada|d1:  3.18/-1.84 -> 2.54/+1.22   MEJORA CLARA (n=6529)
      censurada|d2:  3.43/-2.33 -> 3.20/+1.21   mejora      (n=2002)
      censurada|d3+: 3.14/-1.26 -> 3.34/+0.97   EMPEORA — cap de distancia
      completa|d1:   2.98/-1.29 -> 3.11/+2.27   EMPEORA — gate de censura
      completa|d2:   3.03/-1.46 -> 3.15/+1.59   empeora
      completa|d3+:  2.78/-1.17 -> 3.32/+1.01   empeora

    variantes finales (MAE/sesgo global): V0 producción 3.06/-1.33;
      V1 final (censura + dist<=2) 2.95/-0.71 — la mejor;
      V2 sin cap de distancia 2.96/-0.68; V3 sin gate de censura 3.00/+0.52.
      En el estrato d1 V1 deja el sesgo en -0.5 (de -1.5) y en los <=19
      años en -0.2 (de -1.3).

La lectura es la misma lección de I.7 con un matiz nuevo: el vecino lejano
contamina porque el pot EA revisado años después arrastra euforia de
career-mode (los top de la unión incondicional eran espejismos tipo N'Koulou
62->85 por vecino a dist 5), y en carreras completas la unión sistematiza
ese ruido (sesgo +2.27 en completa|d1). La unión incondicional habría
tocado 6466 qids (4965 de la era FIFA Index, +4.40 de media) — rechazada
por la evidencia. La regla final muerde en 6092 de las 43226 mediciones de
validación y mejora honesta: MAE global -0.11, sesgo a la mitad, y en el
estrato que importa (carreras censuradas jóvenes) MAE -0.64.

**Regla implementada (V1)** — en `fifa_ceiling` de `youth_intake.py`, solo
cuando la primera medición carece de pot:

    si la primera medición NO trae pot Y la carrera está CENSURADA
    (ninguna medición del pid a edad >= 24 — el mismo test uniforme de
    I.7) Y el vecino fwd más cercano con pot está a distancia <= 2
    versiones:
        pot = max(pot_produccion, pot_vecino_fwd)
    suelo 62 y techo 95 exactamente como antes (clamp posterior a la
    unión). Carreras completas, primera medición con pot, ausencia de
    vecino y vecinos lejanos: SIN CAMBIOS. La heurística no se toca.

Decisiones explícitas y sus límites:
- El gate de censura usa el mismo umbral uniforme 24 de I.7. Caso límite
  medido y aceptado: el jugador medido por primera vez a los 24-32 en v25
  (90 de los 635 del caso v25 incondicional) queda «completo» y NO se
  rescata — su extrapolación anclada en edad madura es de corto alcance y
  el defecto es menor; la dirección conservadora es la preexistente.
- La validación transfiere con honestidad: la población validada es
  first-meas-CON-pot, pero para v25 la ausencia de pot es estructural de la
  fuente (no selección por calidad), así que el proxy es representativo
  del caso que importa; para los v15-20 sin pot (91 qids) hay algo de
  selección y la confianza es menor — población pequeña.
- MONÓTONO al alza por construcción (máximo): ningún techo correcto baja.
- Controles medidos en producción, todos en cero: primera medición con pot
  0/23503; sin vecino 0/8906; completa con vecino cercano 0/3089; censurada
  con vecino lejano 0/128.
- Impacto final medido: **674 qids** del intake cambian (v25: 508, diff
  media +6.17; v15-20 sin pot: 91, +4.02; residuo FIFA Index censurado con
  vecino a dist<=2: 75, +3.33) y **950 entradas youth** en los packs
  servidos, concentradas en 2014-2022 (709) y 2023-2025 (90) — las
  temporadas donde el defecto muerde. Reconocibles contra el pot real de
  FC26 del mismo pid: Jauregizar 72->88 (=real), Comuzzo 71->86 (=real),
  Joaquin Seys 73->86 (=real). Endrick (91) y Yamal (95) no cambian — la
  extrapolación ya los rescataba por ovr alto.

**Lo que la medición descubrió de rebote y NO entra en este slice** (el
verdadero defecto de la era FIFA Index, candidato medido de la siguiente
tanda de datos): para carreras COMPLETAS first-v5-14 el techo por
extrapolación ignora el pico realizado medido — gap medio +0.90 con cola
dura de infravalorados (851 jugadores con gap >10: Kanté techo 62 vs pico
real 90, Busquets 68 vs 89, Mandanda 64 vs 85, Farfán 63 vs 84) Y cola de
sobrevalorados (8856 con gap <=0: el mediocre medio tiene techo por encima
de lo que llegó a ser). El fix correcto de esa era no es la vecina (ruido
validado) sino anclar el pico realizado cuando la carrera está medida —
filosofía consistente con la regla del pico de estimate() en I.7, pero con
radio de explosión grande (16913 jugadores, techos que BAJAN además de
subir) y preguntas de diseño propias (¿se mantiene el pot EA de la primera
medición cuando existe aunque supere al pico realizado? — la euforia EA
documentada: pot EA supera al pico real en +2.25 de media en los <=19).
Queda medido y documentado; exige su propio slice con validación.

Verificación ejecutada tras la regeneración completa de la cadena
(youth_intake corre ANTES que generate_attributes: no hay atajo), con
`tools/db/verificar_cantera_i8.py` contra la baseline pre-regen de las
49822 entradas youth servidas (22130 qids):

- **Equivalencia intake/sonda exacta**: 674/674 qids predichos tienen en
  `youth_intake.json` exactamente el techo predicho, 0/44333 divergencias
  de reproducción en el resto.
- **Diff end-to-end en packs servidos**: las **950 entradas cambiadas son
  exactamente las predichas** y al valor exacto; 405/405 qids predichos
  presentes en la baseline cambiaron de verdad (100%); 0 cambios en qids
  no predichos; 0 valores distintos del predicho. Efecto de composición
  del corte top-12 pequeño y honesto: 9 altas / 11 bajas marginales.
- **Reconocibles en packs servidos** (verificados también en juego por
  smoke-2024): Comuzzo 71->86 en la Fiorentina ITA-SA-2021-22, Jon Martín
  72->84 en la Real Sociedad y Gonzalo García (Q118869601) 73->82 en el
  Real Madrid ESP-LL-2021-22, Yarek 85 de evidencia.
- **Controles**: heurística intacta (n=49983, mediana 70, máximo 79 —
  contrato <=80), ningún juvenil heurístico >80 en ningún pack, pot dentro
  de [60,95], Endrick 91 / Yamal 95 / Lewandowski 88 intactos, join de
  plantillas idéntico al estado heredado (298898/382328, 78.2%).
- Regresión: npm test 18/18, build ok, smoke-retro/sofifa/2010/2024 PASS,
  smoke-filial PASS (invariante debut med ~ pot x 0.75 intacto: Raúl Bravo
  pot 85 -> med 61) y smoke-cantera-regen 24/24 PASS.
- Regresión permanente: aserciones de las cuatro anclas + control de
  heurística en `tools/visual/smoke-2024.mjs` (sección I.8).

Corrección honesta del plan original: **Jauregizar NO sirve como
verificación en pack servido** — su primera etapa senior registrada es el
Bermeo FT (2019), así que entra en la cantera del Bermeo 2016-2019 y ese
club no está en los packs del registro. Es un límite estructural
preexistente de datos (no regresión): su techo SÍ sube a 88 en el intake.
Las anclas reales del slice son Comuzzo / Jon Martín / Gonzalo García.

### I.9 Rescate solidespoke de pot/dob de v25 — IMPLEMENTADO Y REGENERADO (diseño cerrado ANTES del código, 2026-12-12 noche)

**Contexto**: los scans de sofifa `artifacts/fc24plus/solidespoke_fc25.csv`
(scan uniforme 2024-07-08, fin de ciclo de FC 24 — las descripciones dicen
«In the game FC 24» en el 100% de filas, medido) y
`solidespoke_fc25_june.csv` (scan uniforme 2025-06-03, fin de ciclo de
FC 25) NO se cargaban en el índice. Medición completa en
`tools/db/medir_solidespoke.py` (+ JSON homónimo) y rondas 2/3
(`medir_sol2.py` / `medir_sol3.py` con sus JSON homónimos; las tres
reconstruyen el índice pre-I.9 desactivando los scans en memoria).

**Inventario medido de la fuente**:
- Esquema propio (player_id/version-fecha/dob/positions/overall_rating/
  potential/club_name/...), NO el del espejo legacy. Una fila por jugador,
  sin duplicados relevantes (24/18702 y 39/18166).
- Scan junio: `overall_rating`, `potential`, `dob`, `positions`, club
  ÍNTEGROS en 18205/18205 filas; los atributos detallados (crossing,
  finishing...) vacíos en el 100% — el docstring viejo lo sospechaba sin
  cuantificar: el cambio de markup solo mató los atributos, no los
  agregados. Sanidad de columnas medida: **0 violaciones de pot >= ovr en
  ambos scans** (los artefactos de parseo tipo «d»/«dAttack» viven solo en
  la zona de atributos detallados, que no se importa).
- Artefacto feb-29 medido: 1.6% de las filas de cada scan traen dob
  «02-29» (23 veces la tasa natural ~0.07% — placeholder de fecha
  desconocida en sofifa). Guarda obligatoria: los dob «*-02-29» se tratan
  como ausentes. En la población de rescate no hay ninguno (0/857 medido),
  pero la guarda protege el dato si el alcance crece.

**Lo que el rescate aporta (medido)**:
- **pot de v25**: NINGUNA medición v25 del índice trae pot hoy (0/16161 —
  la fuente EA launch no lo publica, estructural). El scan de junio cubre
  13463/16161. Para la población que importa (primera medición v25 sin
  pot, 1986 jugadores — el hueco de I.7/I.8): junio rescata **1294** y el
  fallback de julio otros **374** (la clase Vitor Roque: ausentes del scan
  de junio por salir del juego a mitad de temporada — verificados uno a
  uno en muestra: jugadores reales de ligas menores sudamericanas con
  nombre/club consistentes entre scans; 205/374 tienen ≤21 años, justo
  donde el pot muerde). Total **1668/1986 (84%)**; quedan 318 sin
  cobertura.
- **dob**: los 857 pids sin dob del índice son EXACTAMENTE los solo-v25
  (medido: ningún otro patrón). La unión de ambos scans rescata **623/857
  (73%)** — 414 julio, 315 junio, solape parcial. Conflictos de dob entre
  scans dentro de la población: 1/106 (Andrew Buah) — despreciable, gana
  junio por proximidad de versión. El dob activa la capa más fuerte del
  join (dob+nombre) para esos jugadores.
- **Identidad**: enriquecimiento aditivo de tokens con full_name/name
  («Vitor Roque» → +«Vitor Hugo Roque Ferreira») — mejora la capa de
  nombre sin pisar nada.

**La validación que lo sustenta (no es un estimador, es dato medido — la
pregunta correcta es si el pot de FIN de ciclo representa al de
lanzamiento)**: drift intra-versión del pot en FC 24 medido sobre 15490
jugadores presentes en belkin (lanzamiento) y en el scan de julio (fin de
ciclo) — p50=0, p10/p90 = −2/+2, media −0.27. Por edad: ≤21 +0.12 (la
revisión al alza de los que explotan es pequeña), 22-28 −0.42 (EA revisa a
la baja a los que estancan). Conclusión: el pot de fin de ciclo es
evidencia CERCANA al de lanzamiento (la gran mayoría idénticos), con un
sesgo pequeño a la baja en veteranos — dirección conservadora, aceptable.
El drift del OVR en cambio es grande y de signo de forma (+1.46 de media
en ≤21 años junio vs lanzamiento v25, 54.6% revisados al alza): confirma
la trampa de abajo.

**Campos que ENTRAN** (carga aditiva en `sofifa_import.py`,
`_load_solidespoke`, tras fc26 y antes de construir los índices):
1. `pot` en mediciones v25 existentes con pot None — preferencia scan de
   junio (misma versión); fallback scan de julio cuando el jugador falta
   en junio (evidencia medida a distancia 1 hacia atrás, dentro del
   sobre validado d≤2 de I.8 — documentado: NO es el pot de v25 en
   sentido estricto sino la evidencia medida más cercana). Jamás se pisa
   un pot existente (hoy no hay ninguno, la guarda es a futuro).
2. `dob` en pids con dob vacío — mismo orden; guarda anti-artefacto
   02-29. Jamás se pisa un dob existente.
3. Tokens de nombre — unión aditiva desde full_name/name de ambos scans.

**Campos que NO ENTRAN — la trampa de diseño documentada explícitamente**:
1. **`overall_rating` de los scans, en ningún caso ni ningún rol**: v25
   es launch-day por diseño (coherente con las plantillas de inicio de
   temporada). El ovr de fin de ciclo incorpora la revisión de forma de
   la temporada (medido: +1.46 de media en ≤21 años, −0.35 en 29+).
   Consecuencias que se rechazan explícitamente: (a) pisar/completar el
   ovr de mediciones v25 existentes; (b) crear mediciones v25 para el
   hueco estructural (3634 jugadores medidos en v24/v26 sin v25 y
   presentes en el scan de junio — la interpolación multi-medición
   existente es más honesta que una medición de fin de ciclo); (c)
   crear mediciones v24 de fin de ciclo para las altas de mitad de
   temporada de FC 24 (el propio Vitor Roque): mismo motivo.
2. **Atributos detallados**: vacíos al 100% en junio (nada que importar);
   los de julio quedan fuera por coherencia con la decisión del ovr.
3. **Pids ausentes del índice** (698 julio / 868 junio): no se crean
   jugadores nuevos — sin mediciones importadas no hay nada que anclar y
   la cobertura de jugadores nuevos exigiría importar ovr (la trampa).
   Candidato documentado para una pieza propia si alguna vez se valida.
4. **Positions/club de los scans**: fin de ciclo, misma trampa temporal.
   Observación registrada: las positions multi-token de los scans
   («ST,RW,LW» en Vitor Roque) podrían enriquecer pf2 de la fuente v25
   (que es mono-posición por limitación de EA launch) — candidato
   medido de pieza propia, NO entra aquí.

**Interacción con I.7/I.8 medida y aceptada**: de los 868 pids que hoy
usan la unión de vecino de I.8, 792 pasan a usar el pot MEDIDO de la
propia versión — la evidencia medida suple a la inferida, que es lo
correcto epistemológicamente. El cambio medio es pequeño y de signo
honesto: pot-junio menos pot-vecino-v26 = −0.34 de media (p50=0) — la
vecina v26 arrastra un pelín de la euforia revisada documentada en I.8.
Casos ancla que cambian: Comuzzo 86→**84**, Jon Martín 84→**82** (pot
medido v25 en vez del revisado de v26). Endrick (91) y Yamal (95) NO
cambian (sus vecinas coinciden con lo medido: Yamal pot-junio = pot-v26
= 95). Vitor Roque pasa de techo por curva (~76-84 según extrapolación)
a **88 medido** (única evidencia: scan de julio — no está en el de junio
ni en FC 26). Las aserciones de smoke-2024 se actualizan a los valores
medidos con esta justificación — no es una regresión, es mejor evidencia.

**GUARDA DE ESCLAVITUD pot=ovr (2026-12-12 noche II) — la trampa de fin
de ciclo intentó colarse por el canal del pot y la verificación end-to-end
la cazó**: el control veterano de smoke-2024 falló con Lewandowski pot 89
vs media 88. La medición que lo explica: en el scan de junio **100% de
los veteranos 34+ tienen pot==ovr (1519/1519, cero excepciones)** y no
hay NI UN solo jugador de ≤21 años esclavizado — EA esclaviza pot=ovr al
terminar el desarrollo. Consecuencia: cuando el scan muestra pot==ovr, el
«pot» no es evidencia de techo sino el propio ovr DE FIN DE TEMPORADA
replicado — importarlo cuela la revisión de forma por la puerta de atrás
(Lewandowski: ovr 88 de lanzamiento, ovr revisado 89 en junio tras su
gran temporada, pot esclavizado 89; su pot real de lanzamiento era 88 por
la misma convención — v24 y v26 lo confirman: pot==ovr en ambas). Regla
implementada en `_load_solidespoke`: **solo entra el margen genuino
(pot > ovr del scan)** — la evidencia de techo del jugador en desarrollo.
Los esclavizados no se llenan: la maquinaria preexistente (pot=ovr de
estimate() para >23) ya los resuelve correctamente por la misma
convención de EA. Magnitud medida de la corrección: 6398 filas
esclavizadas en el scan de junio (0 en ≤21 años; 1844 en 22-28, 3035 en
29-32, 1519 en 33+); los fills de producción pasan de 13463+2050 a
**8260 junio + 2194 fallback julio = 10454 exactos** (el fallback de
julio crece porque un jugador esclavizado en junio puede tener margen
genuino en julio — evidencia mejor y más cercana al lanzamiento). Cobertura
de la población I.7/I.8 con la guarda: 1525/1986 (los 143 perdidos son
esclavizados que la maquinaria preexistente resuelve igual de bien).

**Verificación ejecutada** (script reproducible
`tools/db/verificar_solidespoke_i9.py`; reconstruye el estado pre-I.9 en
memoria desactivando los scans, sin baseline binaria no versionada):
- Control negativo perfecto: el ovr de TODAS las mediciones queda bit a
  bit idéntico (0 diffs), no entra ni sale ninguna medición ni jugador y
  ningún pot fuera de v25 cambia. La trampa del overall de fin de ciclo
  queda fuera por construcción y por evidencia.
- Fills exactos contra la predicción con guarda de esclavitud: **8260
  junio + 2194 fallback julio = 10454/16161** mediciones v25 con pot;
  fills dob **315+308=623/857**, ningún dob preexistente pisado y 0
  artefactos nuevos `02-29`. Reconocibles exactos: Vitor Roque dob
  2005-02-28 y pot 88 (fallback julio), Yamal 95, Güler 88, Comuzzo 84,
  Jon Martín 82.
- Impacto en techos de cantera reconstruido antes/después: **969 cambian,
  693 suben y 276 bajan, diff media +2.02**. Las bajadas no son regresión:
  son la sustitución de la inferencia vecina de I.8 por evidencia medida
  de la propia versión (Comuzzo 86→84, Jon Martín 84→82); las subidas
  rescatan el hueco estructural (Vitor Roque 87→88 por pot medido y
  centenares de jugadores sin vecina). Dirección neta al alza y contrato
  honesto documentado.
- Regeneración completa ejecutada (`tools/db/regen_calib.cmd`, log
  `tools/db/regen_calib.log`): 1358 temporadas, 382328 jugadores con
  atributos, join global **299031/382328 (78.2%)** — +133 joins netos
  frente a los 298898 pre-I.9 por dob/tokens rescatados — y 49822
  juveniles inyectados en 10996 clubes. Los packs servidos ya traen los
  valores nuevos.
- Regresión end-to-end en verde tras la regeneración: `npm test` 18/18,
  `npm run build`, `smoke-retro`, `smoke-sofifa`, `smoke-2010`,
  `smoke-2024`, `smoke-filial` y `smoke-cantera-regen` 24/24. En juego:
  Yamal media 81/pot 95, Endrick 77/91, Güler 78/88, Vitor Roque 76/88,
  Lewandowski 88/88 (doble control veterano) y cantera Jon Martín 82,
  Gonzalo García 82, Comuzzo 84, Yarek 83. Regresión permanente actualizada
  en `tools/visual/smoke-2024.mjs`.

### I.10 El defecto del pico realizado FIFA Index — VALIDACIÓN EJECUTADA (2026-12-12 noche), diseño NO cerrado: queda una decisión de valores

El hallazgo de rebote de I.8 (techos por extrapolación que ignoran el pico
realizado en carreras completas first-v5-14) exigía validación
hide-and-estimate antes de diseñar. **La validación se ejecutó en esta
tanda** (sondas `tools/db/medir_pico_realizado.py` y
`tools/db/medir_pico2.py` con sus JSON homónimos,
población de verdad: primeras mediciones v15-20 CON pot real y carrera
completa, n=15411, error contra el pot real ocultado) y **condena el fix
tal como estaba imaginado — NO IMPLEMENTAR el ancla ingenua**:

    estimador                          MAE     sesgo
    (a) producción (curva sola)        2.847   -0.674   <- la mejor
    (b) max(curva, pico realizado)     3.464   +1.273
    (c) ancla + margen EA por edad     3.651   +1.713
    quirúrgico con umbral T4..T10      3.18-3.52 (todas peores que (a))

**Por qué falla, medido y explicado — la ceguera de EA es la del propio
juego**: en el estrato severo (curva ≥10 por debajo del pico realizado,
n=645 — los Kanté/Saliba/Watkins/Laimer) el pot REAL de la primera medición
queda **−10.9 por debajo del pico realizado de media** (Saliba FIFA 19:
ovr 56 pot 62 reales; FIFA 20: pot 88. Kanté FIFA 15: pot 76; FIFA 18: 90).
EA era tan ciego ante los late bloomers como la curva: la extrapolación
reproduce fielmente lo que EA escribió. El pot real en ese estrato sigue a
la curva (+1.33 sobre ella), no al pico. Y la revisión ascendente que EA
aplicaba versión a versión (Kanté pot 76→82→85→90) no existe dentro de una
sola temporada-semilla de nuestro juego — en el FIFA real tampoco existía
dentro de una misma entrega: el pot se revisaba ENTRE entregas. Conclusión
incómoda pero honesta: **el comportamiento actual ya es EA-fiel**; el
«defecto» es la ceguera documentada del propio modelo de potencial de EA.

**El censo de la incoherencia lógica queda medido** (es real, solo que no
se arregla con el ancla): 10623 carreras completas first-v5-14 con techo
por debajo de su pico realizado (40% de la población, 1340 con gap >10 —
Kanté techo 62 vs pico 90, Modric 70 vs 91, Busquets 68 vs 89). En juego
eso hace sus carreras reales imposibles desde la cantera (potencial_max
ancla el crecimiento en evolution.js). Asimetría documentada (Q4): la vía
directa de `estimate()` YA ancla el pico realizado para ≤23
(`max(ovr, peak)` — el Kanté de plantilla senior SÍ puede llegar a 90);
solo la cantera (`fifa_ceiling`) queda por debajo — 5181 jugadores con
techo de cantera menor que el pot que ellos mismos reciben como seniors.
Es una inconsistencia interna real del sistema, independiente de la
fidelidad EA.

**Lo que queda abierto — decisión de VALORES, no de estimación** (para la
siguiente tanda de datos, NO se implementó nada aquí):
1. **Si el valor es fidelidad EA**: no hay nada que arreglar — cerrar la
   línea documentándolo. La curva es el mejor estimador medido.
2. **Si el valor es alcanzabilidad de carrera** (espíritu PCF: el juvenil
   que llegó a crack debe PODER llegar en el juego): el fix correcto NO es
   el pico realizado desnudo (sobrepasa la escala EA, sesgo +1.27) sino un
   candidato medido nuevo: **el pot REVISADO de la última versión medida
   como evidencia de techo** (Kanté v18 pot 90 = su pico real, Saliba v24
   pot 89 — EA ya hizo el trabajo de revisión; se mantiene escala EA y se
   incorpora hindsight real). Su validación está por medir — el análisis
   estratificado de esta tanda sugiere que en el estrato severo el pot
   final revisado se acerca al pico real, pero hay que medir el error
   global y en los ≤19 (euforia documentada en sentido contrario).
   Alternativa de mecánica de juego (NO de datos): potencial dinámico
   revisable en evolution.js cuando el jugador supera su techo — toca
   `public/js`, exige petición expresa del usuario.
3. En cualquier caso la cirugía debe ser de COLA, no global: el gap mediano
   es 0 (p50) y solo las colas muerden (por edad de primera medición: ≤19
   SOBREvalora +2.34 de media, 20-23 infravalora −1.18, 24+ −0.22).

**Regla permanente de esta línea**: cualquier variante futura debe pasar
la misma validación hide-and-estimate estratificada (la sonda ya existe y
es reproducible); una variante que no mejore a la curva en MAE global Y
documente su efecto por estratos no se implementa.

### I.10-bis Validación del pot revisado — MEDIDA Y DISEÑO CERRADO (2026-12-12 tarde), implementación en la misma tanda

El candidato pendiente de I.10 («el pot REVISADO de la última versión medida
como evidencia de techo») se validó con la sonda
`tools/db/medir_pot_revisado.py` (+ JSON homónimo) y el barrido de diseño
`tools/db/medir_pot_revisado2.py`. **La clave metodológica**: el candidato no
pretende estimar el pot que EA escribió en la primera medición (ese marco es
circular para él — diverge por construcción) sino el TECHO REAL de la
carrera; la verdad correcta es el **pico realizado** (marco B), con dos
fallos asimétricos medidos por separado: catastrófico (techo < pico — la
carrera real es imposible en juego) e inflación (techo > pico+3). El marco A
(vs pot inicial ocultado) queda como coste de fidelidad informativo y su
control de calibración reproduce el baseline exacto de I.10 (a_curva MAE
**2.847** — el harness está bien calibrado).

**Resultados de la medición** (P1 = primera v15-20 con pot, completas,
n=15389; P2 = primera v5-14, completas con pot en alguna v15+, n=12214 — la
población diana del defecto):

- **El defecto es mucho peor que de cola**: producción deja el techo por
  debajo del pico realizado en el **29.2% de P1 y el 54.9% de P2** — más de
  la mitad de las carreras reales de la era FIFA Index son imposibles en
  juego hoy. En el estrato severo (gap ≤ −10) la producción es catastrófica
  en el 100% (MAE 12.10).
- **El pot revisado es evidencia excelente en ese estrato**: la última
  versión con margen genuino (pot > ovr, guarda de esclavitud de I.9) da
  MAE **2.58** contra el pico en el severo (vs 12.10 de producción) — EA ya
  hizo el trabajo de revisión entre entregas. Anclas: Kanté prod 62 →
  revisado **90 = su pico exacto**, Saliba 73 → 89 (pico 87), Laimer 68 →
  84 (pico 83), Busquets 68 → 88 (pico 89).
- **Y corrige la euforia en ≤19 en sentido contrario**: el pot inicial es
  euforia documentada (MAE 5.79, sesgo +2.08, 43.6% inflado) y la revisión
  la corrige a la baja (MAE 2.57, inflación 23.5%) — EA revisa hacia abajo
  a los cracks que no fueron. El revisado es mejor estimador del techo real
  en TODOS los estratos de edad, no solo en la cola severa.
- **La trampa de esclavitud es estructural y obliga a la guarda**: el 51.7%
  (20-23) y 71.5% (24+) de las últimas versiones traen pot=ovr esclavizado;
  el raw sin guarda arrastra el techo al ovr de fin de carrera (en P2, de
  carreras acabadas en la era medida, catastrófico 73.3% — peor que
  producción). Solo vale el margen genuino.
- **Cobertura honesta**: el 83% de P1 y el 54% de P2 tienen alguna versión
  con margen genuino; el resto queda en producción actual (fallback
  idéntico a hoy — no se inventa nada).
- **La unión simple sin gate hereda la euforia**: max(prod, revisado) nunca
  baja, así que preserva la inflación preexistente y la amplifica en ≤19
  (56.8% inflados). Y los caps planos (pot1+4/+7) MATAN el rescate severo
  (MAE 6.84 — el rescate necesita exactamente los saltos grandes).
  Documentado: ni unión libre ni caps.

**Diseño cerrado — la unión con gate T=4** (barrido
`medir_pot_revisado2.py` sobre n=43207 completas v5-20): aplicar
`pot = max(pot_prod, revisado_genuino)` SOLO cuando `revisado − prod ≥ 4`.
Con T=4: MAE global 3.584 vs 3.973 de producción, catastrófico 36.6% →
**29.9%**, inflación prácticamente intacta (25.2% → 26.6%), solo el **9.9%**
de los techos cambia (mediana cero — cola pura por construcción) y en la
cola tocada el diferencial honesto es 75-80% de jugadores MEJORADOS con
mejora media de 3.5-4.1 puntos de error en los tres estratos de edad.
Umbrales mayores tiran el rescate (T=8 repara solo el 6.3% de los
incoherentes vs 18.3% con T=4); menores compran inflación sin rescate
adicional. El empeoramiento residual (15-20% de la cola, magnitud pequeña)
son techos ya correctos que suben un poco de más — el coste medido y
aceptado del trueque.

**Implementación** (mínima, en `fifa_ceiling` de `youth_intake.py`, tras la
unión vecina de I.8): última versión del pid con `pot > ovr` estricto
(misma guarda de esclavitud I.9 — nunca valores inventados, la evidencia es
siempre un pot real escrito por EA); si `revisado − pot ≥ 4`, unión de
máximo. Carreras censuradas: el revisado es su pot actual, la unión es
neutral por construcción (compatible con I.8/I.9). `estimate()` NO se toca:
la vía senior ya ancla el pico. La asimetría interna documentada en I.10-Q4
queda así resuelta en la dirección correcta: la cantera usa la misma
escala de verdad que la plantilla senior. Verificador reproducible:
`tools/db/verificar_pot_revisado_i10.py`.

### I.11 Duplicados de identidad (Ivica Olić ASCII/unicode) — IMPLEMENTADO Y VERIFICADO (2026-12-12 noche III)

**El defecto**: cada `player_id` forma un `PlayerMeasurements` independiente
y existen pids duplicados de la MISMA persona por variantes ASCII/unicode
('Ivica Olic' pid 139953 solo v5 vs 'Ivica Olić' pid 148138 v6-17, mismo
dob 1979-09-14) u otros artefactos upstream. La fragmentación empobrece la
carrera medida — y peor: **ROMPE el propio join**. Medido con el censo:
'Ivica Olić|1979-09-14' cae hoy en `ambiguo_nombre` SIN join (**19 filas
de pack** a heurística) porque los dos fragmentos tienen los mismos tokens
y empatan en todas las capas de desambiguación; la fusión deja un único
candidato y el join vuelve.

**Censo reproducible** (`tools/db/medir_identidades_duplicadas.py` + JSON
homónimo; evidencia cacheada en `..._evidencia.json` para iterar la
clasificación con `--use-cache`): 432277 pares candidatos por dob exacta
y/o nombre plegado, 28380 con evidencia de nombre extraída, el resto
(403897) es el espacio homónimo puro sin un solo token compartido —
contabilizado agregado como control negativo. Toda la clasificación es por
evidencia múltiple; los hallazgos que la moldearon, en orden:

1. **Los gemelos existen y son la trampa máxima**: Rafael/Fábio Pereira da
   Silva comparten dob, APELLIDOS y hasta club (Manchester United) — pero
   sus versiones se solapan en paralelo (v9-21 ambos). Veto estructural:
   carreras paralelas con conflicto de mediciones = dos personas.
2. **El solape de 2+ tokens no basta**: los HERMANOS Romero (Ángel/Óscar,
   gemelos futbolistas de verdad), Mier, Braaten, Vicente Robles y Johnsson
   Solberg comparten dob + ambos apellidos y tienen mediciones incluso
   consistentes por ser de nivel parecido. Lo que nunca comparten es el
   NOMBRE DE PILA — la identidad de pila (fold igual / subconjunto /
   transliteración fuerte) es exigencia universal de la clase (a).
3. **El dob `*-02-29` es un placeholder, no evidencia**: TODOS los grupos
   multi-vía falsos del primer censo se construían sobre dobs 02-29
   compartidos — son los jugadores ANONIMIZADOS de la liga brasileña
   (nombres barajados por licencia: 'Leonardo Isleras', 'Juan Pardaneos').
   Misma guarda de I.9: se trata como dob ausente.
4. **El canal sin-dob es una fábrica de falsos positivos**: el monónimo
   'Cristiano' solo-v25 sin dob casaba con OCHO Cristianos históricos
   distintos. Y con nombre multi-token la estabilidad de pids de EA en la
   era moderna hace más probable el homónimo que el duplicado ('Kayky'
   v22-23 vs v25: indistinguible). **Canal documentado y NO implementado**
   — la evidencia no sostiene una regla segura.
5. **El primer token solo tampoco basta**: 'Kevin Nicholson'/'Kevin
   Henderson', 'Mark Williams'/'Mark Wright' — dob + nombre de pila comunes
   colisionan por azar (823-1368 pares así, el estrato dominante). Tampoco
   primer token + 2 tokens: los dobles nombres compuestos ('Juan Carlos
   Gustaldo'/'Juan Carlos Villa Úsuga') no son evidencia de apellido.

**Criterio de fusión FINAL (clase a — medido por estratos)**: dob exacta
real (no artefacto 02-29) + sin vetos + UNA de estas evidencias de pila:

- **fold_equal**: nombre plegado idéntico ('Ivica Olic'/'Ivica Olić');
- **subset**: un nombre contenido en el otro ('Alejandro Sanchez' ⊂
  'Alexis Alejandro Sánchez Sánchez', 'Edu' ⊂ 'Edu Sales', monónimos
  incluidos — los auditados son la clase v5-fragmento verdadera);
- **translit fuerte**: primer token compatible + 2 pares transliterados
  r1≥0.9/r2≥0.8 con todos los tokens len≥5 ('Pablo Ricchetti'/'Pablo
  Richetti', 'Dalovic'/'Djalovic', 'Telles'/'Teles' — la relajación a
  0.7 colaba homónimos tipo 'alejandro'~'marleiro').

**Vetos estructurales** (nunca se fusiona): dob conflictiva, carreras
paralelas en conflicto (≥2 versiones solapadas con diff ovr >2 o conflicto
de clubes), club distinto en la misma versión sin coincidencia.

**Censo final verificado** (anclas en verde: Olić en (a); gemelos da Silva,
gemelos Romero, grupo dob de Vitor Roque y Nikolić×2 fuera de (a)):
- **165 pares en (a)**, 164 grupos limpios (163 de tamaño 2, 1 de tamaño
  3 — la cadena 'Júlio Moraes'/'Júlio César' ⊂ 'Júlio César Coelho de
  Moraes', validada hub-spoke: cada miembro exige evidencia (a) DIRECTA
  contra el canónico — el pid con más mediciones; un grupo multi-vía
  contaminado se degrada entero, medido: 1 grupo/2 pares).
- Arquetipos: **135 fragmentos complementarios** (60 con un lado en FIFA
  05 — el artefacto del cambio de espacio de ids de v5 es la clase
  dominante) + **30 solapados consistentes** (diff ovr ≤2 en versiones
  compartidas — divergencia de pid entre fuentes en v15-20).
- Impacto medido: 53 claves de plantilla joinan hoy a un pid afectado
  (501 filas) + **rescate de joins rotos ≥54 claves/529 filas** (cota
  inferior — Pavel Mareš 8 filas, Fernandão 5, Szilárd Németh 6, hoy en
  `ambiguo_nombre` por el empate de fragmentos). Total ~1000 filas.
- Reconocibles en (a): Ivica Olić, Igor Akinfeev, Alexis Sánchez (su v7
  en 'Alejandro Sanchez'), Landon Donovan, Răzvan Raț, Cléber Santana.

**Diseño de implementación cerrado**:
1. **Dónde**: `_merge_duplicate_identities(idx)` en `sofifa_import.py`,
   al final de `load_index()` — tras el rescate solidespoke (que aporta
   dobs/tokens) y ANTES de construir by_dob/by_norm/by_token y la curva.
   Recomputación dinámica en cada carga (determinista, sin artefacto que
   envejezca); coste acotado al canal dob (la clase (a) exige dob igual).
2. **Pid canónico**: el de más mediciones del grupo; desempate pid menor.
   Sobrevive en `idx.players`; los absorbidos se eliminan.
3. **Mediciones**: unión por versión. En versiones compartidas (las 30 del
   arquetipo consistente, diff ≤2 por construcción) gana la medición MÁS
   COMPLETA (más valores no-nulos, incluido pot — naturalmente la SoFIFA
   sobre la FIFA Index); desempate update más temprano, luego canónico.
   Jamás se inventan valores: cada medición fusionada es idéntica a una
   de las dos fuentes.
4. **Identidad**: unión de tokens; dob compartida; long/short_name del
   canónico con fallback al absorbido si falta.
5. **Validación de no-falsos-positivos** (verificador estilo I.9):
   control negativo de no-fusión (gemelos da Silva/Romero con sus carreras
   intactas, Vitor Roque intacto), ninguna medición fuera de los grupos
   tocada, ningún jugador fuera de los grupos eliminado, join global nunca
   peor, y diff antes/después en las claves de plantilla afectadas
   (reconstrucción en memoria sin regenerar).

**Implementado y verificado en esta tanda** — con DOS correcciones que la
propia verificación end-to-end cazó (patrón de la casa: el verificador
compara contra la predicción del censo, no contra el deseo):

1. **La consistencia en solapados se me escapó en la primera pasada**: el
   censo exige diff ovr ≤2 en versiones compartidas (clase b
   `solape_ambiguo` si no) y la implementación inicial la omitía — el
   verificador la detectó como exceso de volumen (176 grupos vs 164
   predichos). Los 12 pares de más eran exactamente la trampa: incluían a
   los hermanos gemelos CJK Morisaki (Koji/Kazuyuki) y Matsuda
   (Riki/Riku), personas distintas con nombre plegado casi idéntico. Con
   la regla espejo la implementación casa el censo EXACTAMENTE: 164
   grupos, 165 pids absorbidos, 329 pids afectados, 1 grupo transitivo
   degradado.
2. **El aliasing de grafías es imprescindible**: la primera pasada solo
   unía tokens y los nombres de los absorbidos desaparecían del índice
   exacto — 3 claves de plantilla PERDÍAN su join ('Júnior Moraes',
   'Thiago Rodrigues', 'José Correa': el nombre exacto ya no existía y la
   capa de subconjunto empataba con homónimos). Los nombres absorbidos
   viven ahora en `pm.aliases` y se indexan en `by_norm`; el canónico
   jamás reemplaza sus nombres (cada grafía es superficie de join).

**Resultado verificado** (`tools/db/verificar_identidades_i11.py`, exit 0,
compara en memoria contra el índice pre-I.11 reconstruido con
`PCF_NO_DUPMERGE=1`):
- conservación exacta: 324447−324400 = 47 mediciones, exactamente los
  conflictos intra-versión resueltos; **cero mediciones inventadas** (toda
  medición fusionada es idéntica a una fuente real del grupo); **cero
  jugadores fuera de los grupos tocados** bit a bit; +188 versiones
  huérfanas reincorporadas a las carreras canónicas (la predicción exacta
  del censo).
- anclas: Olić canónico 148138 con carrera completa v5-v17 sin huecos y
  su v5 (ovr 74) incorporada; gemelos da Silva y Romero intactos con sus
  carreras paralelas; Vitor Roque en su pid.
- barrido completo de las 58489 claves de plantilla pre/post: **cero
  claves pierden el join, cero migraciones ajenas al grupo**, 59 claves
  rescatadas del fallo (cota inferior predicha: 54) y 20 migraciones
  internas al canónico.
- efecto en la regeneración real (diff de `sofifa_link_report.json`
  global): **`ambiguo_nombre` 3786 → 3225 (−561 filas rescatadas)**,
  `dob+nombre` +730, `sin_match` intacto, ninguna clase de fallo empeora;
  join global 299031 → **299606/382328 (78.4%)**. La cobertura sube por
  rescate de joins rotos, no por falsos positivos — que era la exigencia
  del diseño.

## Siguiente item pendiente

Spec de perfiles COMPLETO (las dos mitades: jugadores y equipos) y
calibración del techo heurístico de la cantera IMPLEMENTADA (2026-12-06):
ya no manda el ratio de apps/año (inflaba mediocres a 85-95) sino la
evidencia de nivel real de carrera — caps absolutos validados por liga
top5, años en L1, caps sub-21, penalización por ventana FIFA sin cobertura
— con techos duros por fuerza de señal (MAE 15.7 -> 4.6 sobre los juveniles
con join; mediana heurística 86 -> 70). Detalle en AGENTS.md y
artifacts/analysis/calib_*.py.

Candidatos visibles que quedan (en orden de la lista del usuario):
copa/UEFA con rivales reales en vez de los genéricos del motor,
estadios/entrenadores históricos (coach_career/coach_profile existen en
OpenFootballBase — tercer slice natural de la base de datos tras jugadores
y equipos), integración del harvester de imágenes cuando el modo
anonimizado lo permita.

## Gap datos: Serie A 2000/01 y 2001/02 ausentes — CERRADO (commit d38aced, integrado en import_enriched v4)

Italia era la UNICA liga grande sin esas dos temporadas. Se recuperaron de
Wikipedia con `tools/db/import_ita_gap.py` (scrape cacheado en
artifacts/ita_gap/wiki de las paginas de temporada por club en en/it wiki,
parser de plantillas {{Fs player}}): `tools/db/squads_ita_gap.json` con
2000/01 = 17/18 clubes con plantilla (555 jugadores; LR Vicenza sin pagina,
lo reconstruye el career) y 2001/02 = 18/18 (618). import_enriched.py lo
integra en la fuente (lineas 87-90: ya no se pierde al regenerar, igual que
el backfill v4). Limite honesto medido de nuevo 2026-12-07
(artifacts/analysis/ita_gap_qids.md): el 0/286 del resolver lang='it' NO
fue un bug — entity_wiki.it apenas tiene 2.5k filas, casi todas de clubes
(limitacion upstream) — y la cascada it→en→fr por string identico rescato
la mayoria: en el artefacto emitido itwiki_scrape lleva 313/443 filas con
qid (71%) y enwiki_scrape 283/329 (86%). Residuo: ~83/320 titulos — red
links sin articulo en ninguna wiki, desambiguaciones incompatibles
('Phil Masinga' itwiki = 'Philemon Masinga' enwiki) y algun artefacto de
parseo. Mejora posible documentada (pageprops/wikibase_item contra itwiki,
~30-60 qids mas, mayoria secundarios): NO implementada — solo merece si la
cadena se regenera por otras razones.

Verificado 2026-12-07 en la fuente y en el pack servido:
squads_enriched.json tiene ITA-SA|2000-01 e ITA-SA|2001-02 con 18 clubes
cada una; el pack 2000/01 trae 18 clubes/423 jugadores (83% medias reales
sofifa) con la Roma de Batistuta+Totti y SIN Buffon en la Juve (correcto:
ficho en 2001/02, donde si aparece — Del Piero presente en ambas). Todos
los clubes con >=18 jugadores y 2+ porteros.

## Calidad del join de posiciones (mismo lote)

El usuario vio la numeracion de Serie A 02/03 rota: clubes con posicion
intercalados con huecos (faltaban numeros: la Roma 2a en 01/02 salia sin
numero). export_positions debe cruzar por nombre con tolerancia a variantes
(AS Roma/Roma/AS rroma tras aliasing — ojo: el alias se aplica DESPUES, el
join es con el nombre real). Verificacion: posiciones contiguas 1..N en las
cinco ligas grandes; los unicos sin numero deben ser recien ascendidos.

## CRITICO datos: plantillas sin porteros/medios — CERRADO (2026-12-07, import_enriched v4)

Diagnostico original (2026-12-06 noche): el agujero estaba en
squads_enriched.json crudo. 235 de 5200 clubes-temporada sin POR o MED.
Norwich 13/14: 25 MED y nada mas; Las Palmas 00/01 sin portero.

CIERRE verificado end-to-end (2026-12-07): el backfill in situ de aquella
noche se habia PERDIDO al regenerarse squads_enriched desde cero (pisado
la misma noche; 0 jugadores `backfilled` sobrevivian, 88 clubes-temporada
rotos en las cinco grandes). Se arreglo en la fuente, no en el pack:

1. import_enriched v4 integra el completado por carrera (ya no puede
   perderse): si la plantilla queda coja (POR<2, DEF<4, MED<3, DEL<2 o
   <18) tras el recorte, trae jugadores cuya etapa cubre la temporada
   completa (solape ESTRICTO sy<=y0 y ey>=y1 — end_year es el ano en que
   termino la ultima temporada; el laxo admitia muertos del verano previo).
   Nunca resucita descartados del recorte salvo porteros para TARGET_GK, y
   nadie entra sin posicion conocida: mejor hueco honesto que inventado.
2. Fallback de posicion por voto de carrera en TODAS las tablas (squad de
   cualquier temporada, tournament_squad, selection_callup, work_loan_out —
   mismo vocabulario GK/DF/MF/FW): el Norwich 13/14 salio upstream con las
   27 filas sin posicion y el voto rescata a todos (Ruddy/Bunn POR).
3. Regla de mayoria fuerte contra ruido de fila: delanteros puros venian
   etiquetados MF en tablas de temporada concretas (Klasnic FW 12 vs MF 1
   en el Nantes 08/09). Si el voto mayoritario tiene >=3 votos y al menos
   dobla al de la fila, manda el voto.
4. Proteccion de porteros en la RECONSTRUCCION: el cap de 26 por apps/ano
   se comia a los suplentes (Osasuna 11/12 con un portero teniendo tres en
   career). Los dos primeros entran siempre. Ademas los candidatos se
   ordenan nucleo-estricto primero: los bordes laxos solo rellenan.
   OJO: la reconstruccion sigue laxa A PROPOSITO — el estricto dejo 622
   liga-temporadas bajo el minimo de clubes en ligas menores (el career
   solo cubre unos pocos jugadores por epoca alli); la reconstruccion es
   inherentemente aproximada y va marcada `reconstructed: true`.
5. FIX end_year NULL = etapa EN CURSO (bug preexistente grave): se truncaba
   a un ano y los jugadores en activo constaban retirados al siguiente —
   Iago Aspas (Celta 2015-hoy) desaparecia de las plantillas desde 16/17
   y el recorte lo eliminaba. Horizonte 2027 (fin de la ultima temporada).

RESULTADO medido en la fuente regenerada: big5 rotos 88 -> 22 de 2626
(0.8%), y los 22 son huecos honestos de cobertura pre-2007 documentados:
porteros suplentes que simplemente no existen en OpenFootballBase (el
Regnault del Sedan no esta ni en career ni en ninguna tabla squad;
Numancia/Racing/Tenerife 00-04 iguales). Posiciones null: 713 -> 104 de
382k (las 104 sin evidencia en ninguna tabla — hueco honesto).
Casos de la spec VERIFICADOS: Norwich 13/14 POR2(Ruddy,Bunn)/DEF8/MED9/DEL6;
Las Palmas 00/01 con Željko Cicović en POR — verificado historicamente
correcto (suplente real, 9 partidos esa temporada, en el club 1997-2004;
fuentes: national-football-teams, transfermarkt, fbref). LIMITE HONESTO
documentado: el titular real era Nacho Gonzalez (30 partidos, el 'portero
goleador') pero NO EXISTE en OpenFootballBase — no se inventa.
Contrato bloqueado en tests/seasonPack.test.ts (cero mono-demarcacion y
cero lineas de campo vacias en big5, >=97% clubes con 2+ porteros, <=1
sin portero, casos Norwich/Las Palmas/Aspas).
backfill_squads.py queda obsoleto como paso (integrado en import_enriched);
se conserva como herramienta de reparacion puntual in situ.

## Posiciones FINAS por jugador (peticion usuario 2026-12-06 noche)

El usuario exige matiz: un centrocampista que juega de extremo debe salir de
extremo. Las 4 demarcaciones no bastan. Fuente: los datasets SoFIFA ya
descargados (artifacts/sofifa) traen la posicion detallada de cada jugador
por temporada (LW/RW/CAM/LB...). TAREA: enriquecer cada jugador del pack con
pos_fina (mapeo LW/RW->extremo, LB/RB->lateral, CAM->mediapunta, CM/DM/CAM
interior/medio, ST/CF->delantero centro...) cruzando por nombre+nacimiento
como ya hace la calibracion de medias. Donde no haya dato FIFA (pre-2014),
inferir del dorsal y la epoca o dejar la demarcacion gruesa. La UI de la
base de datos y las flechas de "por donde juega" consumiran pos_fina.

## PRIORIDAD USUARIO (2026-12-06 noche): descarga COMPLETA de medios

El usuario fija como prioridad descargar absolutamente todo (fotos jugadores,
escudos, estadios) para tener la bbdd completa y construir estadisticas y
relatos. Estado real diagnosticado a fondo:

- El harvester funciona PERFECTO en primer plano/secuencial (200s de
  Wikimedia, conversion webp correcta, probado repetidamente).
- Cualquier proceso DETACHADO en este Windows se congela a los minutos
  (da igual WMI, nohup, start, con o sin hilos). Causa ambiental no
  resuelta — posiblemente manejo de handles/stdout en procesos sin consola.
- harvest_media.py ahora es secuencial por proceso con --shard=K/N
  (licencias_sK.jsonl por shard) y lanza4: tools/db/launch_shards.ps1.
- TASA estimada en secuencial: ~0.5 fotos/s por proceso x4 shards = ~7K/h;
  26K fotos jugadores + escudos = ~4h de corridas en primer plano.

TAREA para cualquier sesion: lanzar los 4 shards EN PRIMER PLANO (shells
visibles del IDE o tmux-like) y vigilar contadores. NO usar WMI detached.
Cuando terminen jugadores: --solo escudos. Unificar licencias_sK.jsonl en
licencias.jsonl al final. Estadios: pendiente fuente (no hay URLs en OFB).

PRECISION 2026-12-07 (medido offline): los shards vivos se lanzaron con
`--shard=N/4` a secas (nohup en git-bash, patron probado que NO se congela
a diferencia del WMI detached — los contadores avanzan), asi que cada
proceso encadena escudos el solo al terminar sus jugadores (el bucle del
harvester procesa jugadores y luego escudos salvo --solo): NO hace falta
relanzar con --solo escudos despues, ya viene en cadena. Universo de
escudos medido: 2144 clubes con logo_commons_url en la tabla club de OFB
(el harvester NO filtra escudos por los qids del juego, cosecha la tabla
entera: ~536 por shard). Solo 473 de los 1962 clubes del juego tienen
logo en la tabla — los escudos de club casi todos tienen copyright y no
estan en Commons como libres; el hueco es estructural, no un fallo de
cosecha.

### Estadios: purga piso 1 + harvester endurecido (2026-12-07)

Tras la auditoría de FP (30 FP_CONFIRMADO/~13-15 reales, informe en
artifacts/analysis/estadios_fp_informe.md) se ejecutó el piso 1 con
`tools/db/purge_estadios.py`: borrados los 5 FP probados por doble evidencia
(gradski__lubimets←Rousse, red-bull-arena__salzbourg←Leipzig,
stadionul-municipal__botosani y __miercurea-ciuc←Sfântu Gheorghe,
stade-20-aout-1955__meridja←Alger) con su línea de licencias y anotación en
estadios_miss.json. Índice regenerado: por_club 1149→1144.
`tools/db/harvest_stadiums.py` quedó endurecido con la MISMA regla de la
auditoría factorizada en `tools/db/stadium_geo.py` (compartida): ciudad
propia en el título acepta antes de mirar ajenas; rechazo duro de ciudad
ajena del universo en posición de evidencia (paréntesis/coma/cola) salvo
metro-anidación <50 km; los nombres homónimos empíricos en los packs EXIGEN
ciudad en el título (el fallback sin ciudad solo vale para únicos);
BAD_TITLE += illustration/signage/maquette. Verificado con batería
sintética 15/15 (los 5 piso-1 + tivoli/trud piso-2 rechazados; metro
Zapopan y rival Bastia con ciudad propia aceptados). Pendiente: pisos 2
(revisión a ojo de FP_CONFIRMADO restantes) y 3 (SOSPECHOSO_ALTO).

### Estadios: piloto de recosecha de los 5 huecos piso-1 (2026-12-07, tarde)

Piloto ejecutado quitando las 5 entradas del miss una a una. Resultado:
**1 hueco rellenado con foto VERDADERA** (stadionul-municipal__miercurea-ciuc
← 'Stadionul Municipal (Miercurea Ciuc).jpg', verificada a ojo: vista
exterior del estadio correcto) y **4 misses honestos** (salzbourg, lubiméts,
botoșani, meridja — sin foto libre usable en Commons; las sondas manuales
confirman que no rankea nada correcto). Cero FP: el endurecimiento aguantó.
Dos mejoras del harvester salieron del piloto:
- **Pasada de recall por ciudad** en search_photo: si las dos pasadas
  neutras fallan, se reintenta con '"nombre" ciudad' en la query — cuando
  el nombre es homónimo, el top-12 lo acapara el homónimo dominante
  (Leipzig) y la foto verdadera nunca entra en ventana. NO afloja la
  validación (mismos tokens, misma exigencia de ciudad, mismo rechazo de
  ajenas); con ella Miercurea-Ciuc se rellenó. Límite conocido: para
  Salzbourg la foto ideal 'Red Bull Arena(Salzburg).jpg' existe pero el
  ranking de Commons la entierra tras las series de partidos cuando la
  query lleva el exónimo francés ('salzbourg'); mejora futura posible —
  endónimos en la query o gsrlimit mayor en la pasada 3.
- **Rechazo de títulos de partido sin palabra-recinto**: coló una
  coreografía de ultras como 'foto' de Salzbourg ('FC Red Bull Salzburg
  gegen Wolfsberger AC' — el equipo se llama como el estadio y los tokens
  casan). Nueva regla es_titulo_de_partido: marcador de partido (gegen/
  vs/match...) sin NINGUNA palabra-recinto (stadium/arena/camp/park...) =
  documentación del evento, fuera. Las vistas pre-partido se salvan
  ('Camp nou before ... match of 2012' menciona el recinto). Verificado a
  ojo: el webp del tifo se purgó y Salzbourg quedó en miss honesto.
La batería sintética quedó durable en tools/db/test_stadium_harvest.py
(16/16: los 5 piso-1 + tivoli/trud/sydney rechazados, metro zapopan y
rival bastia aceptados, tifos de partido rechazados, vista pre-partido
del Camp Nou aceptada, los 2 pilotos de recall aceptados). OJO: el filtro
--solo del harvester exige la forma --solo=texto (con '='); con espacio
revienta el parser. Índice regenerado: por_club 1144→1145; auditoría
1067 entradas, FP_CONFIRMADO 26 (sin cambios — es el piso 2), VERIFICADO
450→451. npm test 15/15 + smoke-mediaflag verdes tras el piloto.

### Estadios: purga piso 2 (2026-12-07, tarde — mismo día del piloto)

Revisión A OJO de los 26 FP_CONFIRMADO del informe (no a ciegas). Purgados
9 FP reales sin lectura inocente posible (ciudad ajena lejana explícita en
evidencia, homónimos cruzados o contenido ajeno):
allianz-stadion__vienne←concierto en Sydney, tivoli__aix-la-chapelle←
Innsbruck, trud-stadium__tomsk←Podolsk, stade-1er-novembre-1954__alger←
Batna, stadion-mandala__jayapura←Mandala Krida de Yogyakarta,
parc-des-sports__thonon-les-bains←BILLETE de un recinto de Shanghái,
mladost-stadium__lucani←Čakovec, stadion-mladost__krusevac←Strumica,
stadionul-tineretului__urziceni←Oradea. licencias 1067→1058, por_club
1145→1136, FP_CONFIRMADO 26→17 en la re-auditoría.
**bg-stadium__thailande ABSUELTO tras verificación manual en la ficha de
Commons**: la descripción dice que la foto ES del True BG Stadium de
Pathum Thani (Tailandia, estadio correcto) — 'Melbourne' era el equipo
visitante mostrado en la pantalla del estadio, no el lugar. Seguirá
apareciendo en FP_CONFIRMADO del informe automático (la heurística no
puede saberlo): NO PURGAR en futuras pasadas. Es foto mediocre (pantalla
nocturna) pero del sitio correcto — criterio geo, no estético.
Los 17 FP_CONFIRMADO restantes son exactamente el ruido documentado en el
informe (personas: moura/pennington/thomas/reyes/barry/papa; clubes y
rivales: palace/union/colón/bastia/zilina/madrid; metro: zapopan/belem/
birmingham; región: karnten) + bg-stadium absuelto. Conclusión del piso 2:
la lista FP_CONFIRMADO queda DRENADA de FP reales evidentes; lo que queda
en ella es ruido conocido. El siguiente frente sería SOSPECHOSO_ALTO (43,
mucho homónimo cruzado real tipo avanhard/cair/spartak/yunost/franchi —
dups evidentes entre ciudades) — piso 3, decisión aparte. Pendiente
natural: recosecha deliberada de los 9+4 huecos quitando entradas del
miss a mano, con el harvester ya endurecido + recall por ciudad (el piloto
rellenó 1 de 5; los homónimos ex-soviéticos/serbios/rumanos probablemente
den miss honesto, que es el resultado correcto).

### Estadios: recosecha piso 2 de los 9 huecos + LISTA NEGRA anti-bucle (2026-12-07, noche)

Recosecha deliberada de los 9 huecos del piso 2 con veredicto A OJO de
cada webp. Resultado: **4 verdaderos, 3 FP purgados, 2 miss honestos**.
  - VERDADEROS: allianz-stadion__vienne (aérea, se lee RAPID en la
    fachada — recall por ciudad funcionó: 'Vienna allianz stadion.jpg'
    solo entra en ventana con la ciudad en la query),
    stadion-mladost__krusevac (se lee FK NAPREDAK en las gradas),
    mladost-stadium__lucani (estadio pequeño serbio acorde al título),
    parc-des-sports__thonon-les-bains (MATIZADO, ver abajo).
  - FP PURGADOS (verificados a ojo, sin lectura inocente):
    tivoli__aix-la-chapelle ← RUINAS ROMANAS de la Villa Adriana de Tivoli
    (Italia) — el estadio de Aquisgrán se llama como el pueblo italiano;
    trud-stadium__tomsk ← Trud de SERPUJOV (título explícito);
    stadion-mandala__jayapura ← Mandala KRIDA de Yogyakarta, LA MISMA
    foto purgada horas antes en el piso 2 — el harvester endurecido la
    recosechó intacta porque su título no delata ninguna ciudad.
  - MISS HONESTOS: stade-1er-novembre-1954 Alger, tineretului Urziceni
    (no hay foto libre usable en Commons; resultado correcto).

**thonon-les-bains ABSUELTO con matiz documentado**: la foto es el Parc
des Sports de ANNECY, no un recinto de Thonon — pero es CORRECTA por
fidelidad al dato: Evian Thonon Gaillard jugó en Annecy 2010-2016 porque
el Joseph-Moynat no cumplía la norma LFP (sus 4 temporadas de Ligue 1 se
jugaron ahí — Wikipedia lo confirma, y la propia foto lleva las vallas
MANPOWER que la web del ETG citaba como tribuna del Parc des Sports).
Por eso el metro-anidación la dejó pasar: el centroide upstream de la
ciudad ES el estadio de Annecy (el club jugaba ahí — no es un bug de
plegado, es el dato). Veredicto de auditoría: SOSPECHOSO con
foreign_metro=['annecy'] — NO PURGAR en futuras pasadas (como bg-stadium).

**Agujeros estructurales descubiertos (por eso hace falta la lista negra)**:
  1. Títulos sin ninguna ciudad (Mandala krida): nada que rechazar por
     geo; el fallback de nombre único los acepta.
  2. Ciudades ajenas FUERA del universo (Serpukhov no tiene club en packs
     ni upstream): no hay token que reconocer.
  3. Estadios nombrados como una ciudad ajena (Tivoli es pueblo de
     Italia): la regla excluye los tokens del propio nombre de la
     evidencia — 'tivoli' no puede ser a la vez nombre y prueba de FP.
  4. La validación NO puede cazar estos casos sola: la última línea de
     defensa es el veredicto a ojo + lista negra para que no vuelvan.

**LISTA NEGRA de pares (anti-bucle de recosecha)**: purge_estadios.py
apunta ahora cada par (nombre|ciudad, commons_title) purgado en
artifacts/media/estadios_fp_titles.json y harvest_stadiums.py lo consulta
en pick_candidate — el mismo título nunca vuelve para ese estadio (pero
sigue siendo elegible para homónimos de otras ciudades donde sería
correcto: el veto es POR PAR). Batería test_stadium_harvest.py ampliada a
19 casos: demuestra primero el agujero (sin lista negra los 3 títulos
PASAN la validación geo) y luego el tapón, incluido el veto-por-par.
Batería 19/19, npm test 15/15, smoke-mediaflag VERDE. Auditoría tras la
recosecha: FP_CONFIRMADO 17 (solo ruido conocido + absueltos),
SOSPECHOSO_ALTO 43 (piso 3 pendiente), VERIFICADO 454.

### Estadios: purga piso 3 — triaje de los 43 SOSPECHOSO_ALTO (2026-12-07, noche)

Triaje conservador de los 43 SOSPECHOSO_ALTO con evidencia de la API de
Commons en lote (prop=coordinates|categories|imageinfo) + USO GLOBAL de
los ficheros en los artículos de Wikipedia (prop=globalusage — evidencia
decisiva nueva: qué artículos ilustran de verdad) + contexto de packs
(qué club/temporada hay detrás de cada entrada) + verificación visual.
**21 purgados, 22 absueltos/correctos documentados — frente de auditoría
de estadios CERRADO** (SOSPECHOSO_ALTO 43→22, todos ruido conocido).

Purgados por clase:
  - A) DUP CON FOTO DE TERCERA CIUDAD — FP para TODOS (14):
    central×3 homiel/jytomyr/krasnoiarsk ← la famosa ILUSTRACIÓN de Yeda
    (verificado a ojo: render arquitectónico, ni siquiera foto);
    spartak×3 babrouisk/mahiliow/naltchik ← Spartak de RYAZAN (coords
    54.63,39.74 = Ryazan);
    yunost×2 mazyr/smarhon ← Petrozavodsk (celebración del 275 aniversario
    de la ciudad en 1978 — ni vista del estadio);
    orasenesc×2 balti/ribnita ← Mioveni (desc explícita);
    3arena×2 johanneshov/stockholm ← 3Arena de DUBLÍN en un concierto de
    Girls Aloud (verificado a ojo: cantantes en escena);
    avanhard×2 loutsk/rivne ← el giro del ciclo: el uso global revela que
    ilustra los artículos de ZHOVTI VODY (Жовті Води, Dnipropetrovsk —
    exactamente las coords 48.34,33.51): NO era NI Lutsk NI Rivne, las
    dos eran FP. Foto de gradas diminutas incoherente con recintos de
    clubes de UKR-L1 — coords+visual+uso convergentes.
  - B) SINGLETON CON FOTO AJENA CONCLUYENTE (4):
    the-oval__caernarfon ← The Oval de CRICKET de Londres (test match
    England v South Africa, coords Londres);
    victoria-park__dingwall ← signage de obra de Brisbane (coords
    Brisbane — cosechado antes de meter 'signage' en BAD_TITLE);
    allianz-arena__hadera ← LA Allianz Arena de MÚNICH (featured picture
    de Richard Bartz, coords y categorías Munich, desc Bayern/1860) —
    Hapoel Hadera no juega en Baviera aunque su recinto lleve sponsor
    homónimo;
    estadio-victoria__aguascalientes ← Victoria Stadium de GIBRALTAR
    (desc explícita 'Winston Churchill Avenue, Gibraltar') — el Estadio
    Victoria de Necaxa es otro recinto.
  - C) DUP CON DUEÑO ÚNICO — purgado solo el intruso (3):
    franchi sienne ← la foto es 'Stadio Artemio Franchi, FIRENZE' (el
    Artemio Franchi de Siena es otro recinto físico; queda florence);
    cair skopje ← el uso global ata la foto a Radnički NIŠ (gradas rojas
    con cirílico; queda nis);
    banorte mexico ← el uso global ata la foto al Estadio Dorados de
    CULIACÁN (que sí se llamó Banorte en 2015-16; las entradas 'Mexico'
    son el AZTECA con el sponsor actual retroactivo — Club América, aforo
    115000; queda culiacan).

Absueltos documentados (NO PURGAR en futuras pasadas — seguirán saliendo
en el informe automático porque la heurística no puede saberlo):
  - RECINTO ÚNICO EN CIUDAD AJENA por groundshare o atribución upstream
    floja (la foto ES el recinto que el dato nombra):
    stadio-olimpico__formello = SS LAZIO 27 temporadas — upstream pone la
    ciudad del centro de entrenamiento (Formello) pero la Lazio juega en
    el Olímpico de Roma, que es lo que la foto muestra;
    prince-salman al-majma'ah/harmah = Al-Fayha y Al-Faisaly COMPARTEN el
    mismo recinto físico (Harmah está a 11 km de Majma'ah);
    thani-bin-jassim doha/umm-salal = Al-Gharafa y Umm Salal COMPARTEN
    recinto (la desc lo ata a Al Gharrafa, Al Rayyan);
    apostolos athenes/kephissia = recinto único en Atenas (Kifisia en
    Super League 2023-24; foto = mural Gate 13 sobre las puertas del
    estadio — mediocre pero del sitio correcto, criterio geo no estético);
    mika-stadium__sevan = Sevan FC jugaba en Yerevan, recinto único;
    estadio-ruminahui__quito = Independiente del Valle en Sangolquí;
    cairo-international__gizeh = Zamalek en el Cairo International;
    hang-day ha-tinh/hanoi = recinto único en Hanoi (Hồng Lĩnh Hà Tĩnh
    comparte o dato upstream flojo — la foto es el Hàng Đẫy real).
  - CORRECTOS verificados (señales débiles pero sin evidencia contraria;
    descripción/categorías afirman el recinto): streltsov moscou (visto a
    ojo: estadio real en partido), braglia modene, dinamo bucarest,
    ajinomoto chofu, dinamo-arena tbilissi, hernando-siles la-paz,
    lokomotiv sofia, banorte culiacan, cair nis, franchi florence.

Lecciones durables:
  - prop=globalusage de la API de Commons es la mejor evidencia de
    titularidad cuando el título es mudo: qué artículos de Wikipedia
    ilustra el fichero (resolvió avanhard→Zhovti Vody, cair→Niš,
    banorte→Culiacán sin ambigüedad).
  - El patrón 'dup homónimo' tiene TRES desenlaces distintos: foto de
    tercera ciudad (purgar todos), foto con dueño único (purgar intruso),
    mismo recinto físico compartido (absolver todos — Al-Gharafa/Umm
    Salal). El triaje exige evidencia por caso, no regla automática.
  - licencias 1062→1041, índice por_club 1136→1118. npm test 15/15 +
    batería 19/19 + smoke-mediaflag verdes tras la purga.

### Estadios: RECOSECHA MASIVA cerrada — auditoría completa, purga final y endurecimiento de 3 piezas (2026-12-07, madrugada)

Recosecha de los 446 pendientes terminada (FIN limpio, 0 errores de red):
**22 ok / 424 miss** en el run relanzado (+3 ok del primer run truncado =
25 webp nuevos en total). Tasa de aciertos baja y honesta: los pendientes
eran el rabo más pobre de Commons. Auditoría visual COMPLETA de los 25
(artifacts/media/recosecha_auditoria.md): **16 KEEP, 9 FP de la recosecha
+ 4 FP interurbanos de la colección principal = 13 purgados** (licencias
1066→1053, índice regenerado por_club=1131, exacto=1007).

Patrones CONFIRMADOS SISTEMÁTICOS de la recosecha (ya no anecdóticos):
  - **interurbano ex-soviético n=5/28 (18%)** — el patrón dominante real:
    los recintos de serie ex-soviéticos (Trud/Dynamo/Torpedo/Shakhtyor/
    Druzhba) existen en decenas de ciudades y Commons sirve la foto de
    cualquiera; la ciudad ajena va en CABECERA o tras 'in' del título
    ('Serpukhov Trud Stadium…', 'Shakhtyor Stadium in Partizansk',
    'Poltava Dynamo Stadium…'), donde la regla de evidencia
    (paréntesis/coma/cola) no mira, y esas ciudades no existen en el
    universo geo (no tienen club jugable) → invisibles. Purga: trud/tomsk,
    shakhtyor/karaganda, torpedo/jodzina, dynamo/makhatchkala,
    druzhba/dobritch.
  - **foto-evento n=2** — el título afirma el recinto y pasa todos los
    filtros pero el sujeto es el evento: El Campín (ceremonia nocturna
    con fuegos artificiales, recinto no identificable) y LEAG Energie
    (directivos posando por la renovación de contrato del patrocinador).
    Inatrapable por filtros titulares — la auditoría visual es la defensa.
    Contraste KEEP: planos generales de partido donde el bowl compone
    (motor-lublin, np3-arena) y la inauguración histórica de Dellagiovanna.
  - **proximidad geograph sin recinto n=2** — senderos junto al estadio
    donde el recinto NO aparece en absoluto (victoria-park Dingwall,
    mkm Hull); ambos con 'footpath' en el título, únicos 2 de la
    colección (1059) → coste retroactivo 0, cazable por BAD_TITLE.
  - **ruinas/obras sin recinto n=2** — hirnyk Kryvyi Rih (solar del
    estadio demolido), widzewa Łódź (grúas y esqueleto en construcción).
  - **AGUJERO NUEVO demostrado: la lista negra es por título-exacto y
    Commons tiene VARIOS ficheros del mismo sitio equivocado** — n=2 EN
    LA MISMA TANDA: tivoli__aix-la-chapelle se recosechó con OTRO id de
    la Villa Adriana (38082160466 vs el vetado 37427189094) y
    stadion-mandala__jayapura con 'New Mandala Krida Stadium' (vs el
    vetado 'Mandala krida stadium (Unsplash)'). Cuando el homónimo
    dominante acapara Commons, cada foto distinta del sitio equivocado
    necesita su propia entrada en la lista — la defensa sigue siendo la
    auditoría visual obligatoria de todo ok nuevo. Ambos pares tienen
    ahora 2 títulos vetados cada uno.

ENDURECIMIENTO aplicado en UN commit (evidencia completa en
recosecha_auditoria.md sección «Diseño de endurecimiento candidato»):
  - **pieza 1** BAD_TITLE += 'footpath' — coste retro demostrado 0/1059.
  - **pieza 2** lista estática ex-soviética (EXSOVIET_GENERIC en
    stadium_geo.py): cuando TODOS los sig-tokens del nombre son genéricos
    de serie (⊆ trud/central/lokomotiv/dynamo/dinamo/zvezda/avanhard/
    spartak/shakhtyor/torpedo/druzhba/olimp/…), el nombre no lleva nada
    de autodesambiguación y el título DEBE mencionar la ciudad propia
    siempre, homónimo empírico o no. Exime por construcción a los
    autodesambiguados ('Kostanay Central', 'Central Coast' — 'coast' no
    es genérico). Coste aceptado: fotos sin ciudad de estos nombres pasan
    a miss — inverificables por construcción.
  - **pieza 3** plegado de exónimos: 'y' semivocálica cuenta como vocal y
    las geminadas colapsan en _cskeleton — sin ella la pieza 2 habría
    rechazado fotos CORRECTAS demostradas ('Dinamo Stadium, Tbilisi' para
    tbilissi, 'Central Stadium, Yekaterinburg' para iekaterinbourg).
    Diff de auditoría antes/después: exactamente 4 verdicts cambian,
    TODOS a VERIFICADO (borisov/borissov, yekaterinburg, dinamo-arena
    tbilissi — era SOSPECHOSO_ALTO —, yaroslavl'), 0 regresiones.
    Controles negativos intactos (lyon/lens, santos/santa).

Batería durable 19→29 casos: +5 interurbanos literales + el literal
'Trud stadium Serpukhov' GRADUADO de la sección lista_negra a rechazo
por regla (éxito del endurecimiento: el agujero que documentaba dejó de
existir — la lista negra sigue haciendo falta para mandala/tivoli) +2
footpath +3 aceptaciones nuevas (tbilissi con plegado, control negativo
de autodesambiguados Gosford, yekaterinburg). Verificación: batería
29/29, npm test 15/15, smoke-mediaflag verde, audit_estadios sin
regresiones (VERIFICADO 466→467 neto tras la purga).

Límites residuales honestos documentados:
  - 'stadionul' (rumano: 'el estadio') no es stopword ni genérico de la
    lista → 'Stadionul Dinamo' escapa a la pieza 2; sus fotos sin ciudad
    quedan como correcto-aparentes verificados visualmente (Bucarest).
  - El agujero del homónimo dominante multi-fichero (arriba) no tiene
    solución offline: solo lista negra que crece + auditoría.
  - the-oval__caernarfon se REDIMIÓ en la recosecha: purgado en el piso
    3 con cricket de Londres, vuelve con la foto correcta del recinto
    galés ('Yr Oval, Caernarfon') — la recosecha también repara.

## FUNDACIONAL: SQLite como base de datos de verdad (decision usuario 2026-12-06)

El usuario ha pedido expresamente una BBDD real. Decision: **SQLite** (un
fichero, sin servidor, embebido en Python de serie). Los JSON de SeasonPacks
siguen siendo el formato de ENTREGA al juego (eso no cambia: la web es
estatica), pero SQLite pasa a ser la fuente de verdad de la que se genera
todo.

Pieza: tools/db/pcf7.db con tablas normalizadas, pobladas desde
squads_enriched.json + parquet de OpenFootballBase + datasets SoFIFA:
  player(qid, nombre, nombre_completo, nacimiento, altura, foto_url...)
  club(qid, nombre, fundacion, estadio, aforo, colores...)
  plantilla(temporada, competicion, club_qid, player_qid, dorsal, posicion,
            pos_fina, backfilled...)
  trayectoria(player_qid, club, y0, y1, apps, goals)
  stats(player_qid, temporada, club, apps, goals)  -- stat_club de OFB
  medias(player_qid, temporada, overall, potencial, atributos...)  -- SoFIFA
  palmares(club_qid, ano, competicion, categoria)
  entrenador(club_qid, temporada, coach_qid...)  + coach(nombre, foto...)
Indices en (temporada, competicion), player_qid, club_qid.

Motivacion (tal como se discutio): estadisticas agregadas y relatos piden
consultas tipo "todos los delanteros de los 90 con X goles" sin recorrer
73MB de JSON. Pipeline: build_sqlite.py construye/actualiza pcf7.db;
export_game.py y cia pasan a leer de ahi en vez del JSON gigante.
Verificacion: misma cuenta de clubes-temporada que squads_enriched (1356),
conteo de jugadores coherente, y consulta de ejemplo resuelta (p.ej.
delanteros Serie A 2000/01 ordenados por goles).

## Decision usuario (2026-12-06): imagenes = referencias, no blobs; webp maxima calidad

- La BBDD (SQLite) NO guarda mapas de bits: solo la RUTA/referencia al
  fichero de imagen en disco (artifacts/media/...). Nada de blobs.
- Las imagenes se almacenan en webp a MAXIMA CALIDAD practicamente sin
  perdida (lossless o q95+ segun lo que mejor comprima por tipo: fotos
  q95+, escudos con alfa lossless) — el harvester actual usa q82 lossy:
  AJUSTAR harvest_media.py antes de la corrida completa definitiva.

## UX base de datos (peticion usuario): salir de la ficha si el jugador no existe esa temporada

Navegando con las flechas de temporada DENTRO de la ficha de un jugador: si
el jugador no esta en esa temporada/club, la vista debe SALIR de la ficha
(volver a plantilla/club) en vez de quedarse con datos vacios o stale.
Mismo criterio aplicar a ficha de club si el club no esta en la liga ese año.
Junto con el formato de nombres (Lamine YAMAL), pendiente en la cola.

## UX base de datos (peticion usuario): demarcaciones multiples

En la base de datos las demarcaciones deben mostrarse bien y COMPLETAS: si
un jugador tiene varias posiciones finas (p.ej. CM y RW — SoFIFA trae
posiciones alternativas), se muestran todas, no solo la primera. Atado a la
spec de posiciones finas: el campo pf debe poder ser lista o guardar las
secundarias (pf2/pf_alt), y la ficha del jugador y las flechas del pitch
las pintan todas.

## Pipeline: posiciones alternativas (pf2) desde SoFIFA — DATO CONFIRMADO

La UI ya muestra multiples demarcaciones si llegan (pfList en database.js,
puente en packboot). CONFIRMADO en la fuente: la columna player_positions
de los CSV SoFIFA viene separada por comas con TODAS las posiciones del
jugador (Cristiano "LW, LM"; Robben "RM, LM, RW") — 76.304 de 161.583
jugadores (47%) tienen varias. Caso del usuario: Bernardo Silva debe salir
CM/CAM y tambien RW. TAREA: en generate_attributes.py parsear TODAS las
posiciones de la cadena (no solo la primera), emitir pf = primera y
pf2 = array con el resto (mismo vocabulario PF_VALID de 15, colapsando
lateralizadas como ya hace pf). Verificacion: Bernardo Silva con pf2
incluyendo RW; Robben con RM/LM/RW; jugadores de una sola sin pf2.

## Honestidad de posiciones finas: distinguir evidencia de inferencia — HECHO 2026-12-07

Resuelto en generate_attributes: pf SOLO se emite con evidencia FIFA real
(medicion directa o curva del jugador); sin cobertura la clave no viaja y la
UI muestra la demarcacion gruesa honesta (database.js ya caia a la gruesa
con pf ausente en pfChips y pitchArt — cero trabajo de frontend, el dato
nuevo era compatible con lo que ya pintaba). Se descarto pf_src porque el
fallback era funcion pura de la gruesa (ya presente en el pack): no se
perdia informacion y la opcion honesta no necesitaba tocar database.js.
pf2 solo existe con primaria evidenciada. Medicion post-regen en La Liga
2000/01: 298/401 con pf evidenciada (99.7% de los 299 cubiertos; 1 solo
cubierto se queda sin fina por ruido de posiciones), coherencia gruesa/fina
real 88.6% entre evidenciados (antes el ratio lo inflaban los fallback por
construccion). Global tras la regen: 80.0% de jugadores con pf evidenciada
— el 20% restante muestra su demarcacion gruesa en vez de un CM/CB de
manual. Contrato endurecido en tests (heuristico NUNCA lleva pf, pf2
implica pf) y smoke-pf2 con control visual de honestidad. Sigue ligado a
la descarga pendiente de FIFA 07-14 para cubrir el tramo retro 2000-2014.

## Huecos de estadios: nombres con patrocinio/errores en la fuente (peticion usuario 2026-12-07)

El usuario reporta estadios famosos sin foto. DIAGNOSTICO MEDIDO (La Liga
00/01: 3 de 20 sin mapeo) — todos son nombres de patrocinador o erratas de
la fuente OFB, no ausencia real de foto en Wikimedia:
- Deportivo: "Estadio de Abanca Riazor" -> Wikimedia lo conoce como Riazor /
  Estadio Municipal de Riazor (Abanca es patrocinador). Esta en
  estadios_miss.json como 'Estadio de Abanca Riazor|La Corogne'
- Mallorca: "Estado Mallorca Son Moix" -> ERRATA en la fuente ("Estado") +
  nombre real corto "Son Moix" (Iberostar/Visit Mallorca son patrocinios)
- Villarreal: "Estadio de la Ceramica" -> nombre historico El Madrigal

TAREA en harvest_stadiums/recosecha: cascada de variantes de nombre —
1) nombre crudo, 2) sin prefijo de patrocinio (patrones "Estadio de X" donde
   X es marca: Abanca, Allianz, Etihad, Spotify, Civitas, Estadio de + Marca),
3) nombre corto (ultimo token significativo: Riazor, Son Moix, Madrigal),
4) alias historicos curados a mano para los grandes (tabla STADIUM_ALIAS
   minima: Riazor, Son Moix, Madrigal/Ceramica, Mestalla...).
Verificacion: La Liga 00/01 con 20/20 mapeados; Riazor visible en la ficha
del Deportivo. El indice se regenera con export_stadium_index.py y la ficha
lo muestra sin tocar frontend (cableado 2026-12-07 en database.js).

AMPLIACION con evidencia decisiva (2026-12-07): la cobertura real medida en
big5 24-27 es 105/116 (90%), y los huecos NO son de patrocinio solamente —
"Estadio Manuel Martinez Valero" (Elche) y "Ciudad de Valencia" (Levante)
son nombres REALES historicos y aun asi fallaron. Verificado contra la API
de Commons: los tres tienen ficheros (File:Imagen Estadio Martinez Valero
(2018).jpg, File:Estadi Ciutat de Valencia - nocturna.jpg, File:Estadio de
Riazor.A Corunha.Galiza.jpg) usando srsearch simple namespace 6. CONCLUSION:
el buscador de la recosecha no encuentra fotos que existen — revisar la
estrategia de busqueda misma (probablemente exige titulo exacto o busca en
esquema equivocado) ademas de la cascada de variantes. El exito se mide en
recall: big5 24-27 de 90% a 98%+.

## INFORME huecos de estadios (2026-12-07): artifacts/media/estadios_informe_huecos.json

MEDICION COMPLETA sobre los 1.962 clubes del juego: mapeados 1.131 (58%),
FALTAN 831 (42%) — mucho peor que el 90% de big5: las ligas grandes estan
bien cubiertas pero cientos de clubes medianos/menores no. Categorias:
- 518 NOMBRE-REAL: el nombre es correcto y aun asi fallo la recosecha ->
  el buscador es el problema central (ver evidencia Commons srsearch arriba)
- 308 SIN-NOMBRE: el club NO TIENE nombre de estadio en los datos ->
  backfill previo desde Wikidata (propiedad estadio del club) u OFB,
  luego la misma cascada
- 5 PATROCINIO: cascada anti-patrocinio ya especificada
ESTRATEGIA en 3 frentes: (1) rehacer el buscador con srsearch namespace 6
+ puntuacion por similitud y foto exterior, midiendo recall en muestra de
20 antes de masiva; (2) backfill de nombres de estadio para los 308;
(3) cascada de variantes para patrocinio/erratas. Verificacion: informe
regenerado, faltan < 10% en big5 y < 25% global.

## Pendientes al cierre de sesión (2026-12-07)

- **Foto de Arda Güler**: el usuario pide una mejor — revisar la asignada, buscar en Wikimedia una más reciente/de frente y forzar sustitución en el almacén, republicar.
- **Recosecha de estadios**: el buscador hay que rehacerlo (507 fallidos, la última pasada solo rescató 22/446 — busca con estrategia demasiado frágil; la especificación con evidencia está en el informe de huecos y commits de esa fecha).

### Estado del buscador de estadios (2026-12-07, verificado con muestra)

El buscador rehecho (variantes sin patrocinador, queries difusas, tolerancia
a inflexiones) subio el recall de ~1/20 a 10/20 PERO con falsos positivos
graves. Las validaciones compensatorias actuales NO bastan: con ellas el
recall cae a 5/20 y los FP peores sobreviven:
- America First Field → foto del telescopio Webb ("Webb's First Deep Field":
  solapan los tokens 'first'+'field')
- Stadiumi Laçi → estadio homonimo equivocado (Adem Jashari)
- Beijing Fengtai → campo de softball (deporte equivocado)

PROHIBIDO cosechar con el buscador actual. La pieza que falta es validacion
por EVIDENCIA DEL ARCHIVO, no por tokens del nombre: las categorias de
Commons del fichero candidato deben colgar del arbol stadium/football
(o el club en cuestion), y la geo del fichero debe caer cerca de la ciudad.
Sin eso, cualquier solape de tokens cuela objetos ajenos. Implementacion
pendiente: consulta de categories del fileinfo (clcontinue para subir por
el arbol) + descarte si la evidencia contradicce (depositos, telescopios,
softball).

- **Escudos**: apenas 17/~1.900 — arrancar la cosecha cuando la de jugadores lo permita.
- **Presidentes, patrocinadores y presupuestos por temporada** (decision del usuario: HACERLO, sin evaluacion de viabilidad): pipeline de datos reales por club y ano en la Base de datos — presidentes (con fotos de Wikimedia como jugadores/estadios), patrocinadores y presupuesto del club en cada temporada. Datos por ano siempre, no solo la actual.
- **Extrapolación de cracks**: caso Diomande (66 EA pre-explosión siendo titular Leipzig + Mundial) — la curva por edad proyecta poco para jugadores con evidencia de explosión reciente; posible mejora de diseño, no bug.
- **Presupuestos en euros**: tanto en la Base de datos como en el resto del juego (la opcion euros existe en config del manager pero no cubre todo — revisar donde se muestran cantidades: fichas de jugador, clausulas, mercado, economia del club, y la propia base de datos).
- **Republicar fotos de jugadores** periódicamente: [export_player_photos] 5063 fotos publicadas (23 nuevas) -> C:\Proyectos personales\PCF7-Reimagined\public\media\jugadores (la cosecha sigue viva en 4 shards, 5.041 publicadas de ~26K objetivo).

## Rediseño integral de la Base de datos (PRIORIDAD — petición 2026-12-07)

El usuario ve TODA la base de datos fea en comparación con el resto del juego
("todo en general"). Rediseño completo EXCEPTO el mapa (ese se queda).
Dirección de diseño decidida: el mockup de clasificación que aportó el usuario
(Descargas/pc_f_tbol_2000_resultados_y_clasificaci_n.html) como lenguaje visual
de referencia — navy oscuro, acentos turquesa/dorado, tablas con zonas
coloreadas, chips, jerarquía tipográfica fuerte — adaptado a CSS propio con
variables --th*/--tb* (debe respetar el color elegido por el usuario, igual que
la pantalla de carga). Alcance: cabecera y barra de temporada/migas, rejilla de
clubes, ficha de club, plantilla, ficha de jugador. Hacerlo junto con la visual
de clasificación del mockup para que todo hable el mismo idioma.

## Palmares: sala de trofeos inmersiva (prioridad alta, peticion usuario 2026-12-08)

El usuario quiere el palmares como estar DENTRO de una sala/ala de trofeos:
vitrina/museo con los trofeos expuestos fisicamente (estanterias o repisas
con los trofeos repetidos uno por uno — 14 Champions = 14 orejonas en fila),
el total de trofeos protagonista arriba, y DEBAJO el historial detallado.
Base ya commiteada: vitrina de tarjetas con trophySvg() procedural en
database.js (viewHonours) — evolucionarla hacia la sala: perspectiva de
vitrina/madera/cristal, repeticion fisica de trofeos por titulo (no contador
abstracto), brillo/iluminacion de museo, y debajo la tabla/timeline de años.
Datos listos: cf.t = [anio, comp, kind] con cn nombres; honoursOf ya pasa
comp+kind. Tipos: l1/cp/l2/eu/wc; comps UEFA-CL/EL/SC/CWC, FIFA-CWC.

## Estado de plantilla real: continua/fichaje/ascendido/baja (peticion 2026-12-08)

La leyenda de la vista plantilla hoy solo vive en datos de ejemplo, pero los
datos REALES ya existen para derivarla sin descargar nada:
- continua/nuevo fichaje: diff de plantillas — el jugador estaba en ESTE club
  la temporada anterior? playerInfo tiene seasons[T-1] con el club por
  temporada; si estaba -> continua, si no -> nuevo fichaje.
- baja en el equipo: estaba en T-1 y ya no esta en T (para la vista de T-1
  o como marca del que se fue al llegar T).
- ascendido del filial: career con etapa filial (la maquinaria de youth_intake
  ya distingue filial de primera: Castilla/Barca B/Jong Ajax cuentan cantera
  de la matriz) + primera temporada en plantilla de primera -> ascendido.
Limite honesto: la primera temporada del juego (2000/01) no tiene T-1.
Implementar en database.js en runtime (los datos estan en el pack) o en
export_game precalculado. Verificado con el usuario: quiere esta leyenda viva.

HECHO (2026-12-10, noche XIV): leyenda viva en database.js — diff de
plantillas T-1→T de la misma liga (continua/fichaje/ascendido del filial
con hg0+j==anio+sin pcl) y bajas del verano colgadas al final de su columna
con la marca roja; fallback por año de llegada f.j cuando no hay pack T-1
en el registro (sin bajas, limite honesto). Harness: smoke-estados.mjs.
Limite conocido: la ficha de una baja que se fue a otra liga sale pobre
en la temporada vista.

## SPEC EN CURSO (2026-12-08, usuario) — Clasificación/Resultados separados + Pichichi/Zamora

Mockup actualizado: `C:/Users/jquin/Downloads/pc_f_tbol_2000_resultados_y_clasificaci_n.html`
(render de referencia en artifacts/visual/mockup2-full.png)

1. **Separar Clasificación de Resultados** — en el juego vienen juntos y el
   mockup los plantea como pestañas independientes:
   `Clasificación | Resultados/Partidos | Fases Finales/Trofeos` (fila de
   pestañas bajo el hero, con países a la izquierda y selector de división
   abajo: Liga 1ª, Liga 2ª, 2ªB I...). Sidebar derecho "COPAS Y TORNEOS".
2. **En Clasificación añadir trofeo Pichichi y Zamora "en ese momento"** —
   la carrera de goleadores y de porteros según la jornada actual.
3. **REGLA ZAMORA IMPORTANTE (énfasis del usuario)**: un portero que no
   juega no puede ser Zamora aunque tenga 0-1 goles en contra. Exigir
   mínimo de partidos (el Zamora real: ≥28 en liga de 38; proporcional en
   otras — usar ~60-70% de las jornadas disputadas como regla dinámica, o
   mínimo absoluto tipo ≥15/20 mientras la temporada avanza).
4. **Después: revisar las reglas CSS muertas** — las que usan
   `rgba(var(--tbNN),α)` sin el sufijo `-rgb` no existen en producción
   (el juego define `--tbN-rgb` espaciados vía app.js; las reglas con
   comma-vars están silenciosamente muertas y se sostiene la cascada vieja).
   Decidir: o definir los alias o migrar las reglas al formato correcto
   `rgb(var(--tbN-rgb) / α)`. OJO: activarlas cambia el render — verificar
   con capturas antes/después. tb255 nunca existió como canal: es texto
   claro (~238,244,252).

### Investigación previa (hecha, no repetir)

- Mockup nuevo: 3 pestañas independientes bajo el hero:
  `Clasificación | Resultados/Partidos | Fases Finales/Trofeos`.
  Tabla con columnas POS/CLUB/PJ/PG/PE/PP/GF/GC/DG/PTS/RACHA, zonas
  coloreadas con leyenda en chips arriba-derecha, chip TU CLUB, racha en
  cuadritos V/E/D, selector de división abajo (`Liga 1ª, Liga 2ª, 2ªB I…`),
  sidebar derecho COPAS Y TORNEOS con iconos de trofeo. El mockup NO trae
  sección Pichichi/Zamora — es añadido pedido por el usuario de viva voz.
- Motor actual (`public/js/league.js`): `simMatch` de partidos IA solo
  genera marcador (hg/ag), sin goleadores. `matchEvents` inventa goleadores
  del usuario por partido, sin persistencia. NO existe agregación de stats
  de jugador en la temporada. `S.squad` es SOLO la plantilla del usuario;
  `TEAM[]` no lleva jugadores de rivales en runtime.
- Por tanto el Pichichi real exige nueva maquinaria:
  1. cargar/generar plantillas de rivales (el SeasonPack las tiene — ver
     cómo packboot deriva equipos y si las plantillas rivales están en el
     payload; si no, persistir el índice de jugadores por club en el arranque)
  2. en `simMatch`/`applyResult` generar atribución de goles por jugador
     (pesos DEL>MED>DEF como matchEvents) para TODOS los partidos de liga
     y acumular en `S.playerStats` = { nombre/id → { goles, pj } }
  3. Zamora: portero titular de cada equipo acumula pj y gc del equipo;
     ratio gc/pj. REGLA DEL USUARIO: exigir mínimo de partidos — dinámico
     tipo `pj >= ceil(jornadasDisputadas * 0.6)` (y mínimo absoluto p.ej.
     10 en ligas largas) para que un portero sin minutos nunca sea Zamora.
  4. UI: sección en la vista de Clasificación con las dos carreras
     (Pichichi: top goleadores con equipo; Zamora: ratio con pj/gc).
- Modal actual de clasificación: `app.js` ~línea 360 `clasificacion()` —
  ya tiene hero + zonas + racha (sesión anterior). La separación consiste
  en dar a Resultados su propia vista/modal y dejar Clasificación solo
  tabla + Pichichi/Zamora + zonas.
- Export standalone de la Base de datos ya hecho en
  `C:/Users/jquin/Downloads/base-de-datos.html` (capturas reales del
  render del juego); el quirk CSS tb255 documentado abajo.

### Arquitectura decidida para las plantillas rivales (Pichichi/Zamora)

- El payload de arranque solo trae METADATOS de equipos rivales, no
  jugadores. Pero el SeasonPack descargado sí tiene las plantillas
  completas de toda la liga (`club.squad` por club, ver packboot l.352).
- DISEÑO: en `prepare()` (packboot) derivar un índice ligero de jugadores
  rivales — por equipo de liga: lista de { nombre corto, posición, peso
  goleador, esPorteroTitular } — y guardarlo en el payload o en una clave
  localStorage aparte (`pcf7-rivals`). Coste pequeño (~20 equipos × ~20
  jugadores × campos mínimos). league.js lo consume en simMatch para
  atribuir goles persistentes y en la agregación Zamora.
- Fallback liga inventada (datos de ejemplo): generar nombres sintéticos
  estables sembrados por id de equipo, o simplemente ocultar la sección
  si no hay datos — decidir en implementación; prioridad a ligas reales.
- No olvidar: tras esta feature, REVISAR CSS muerto tb255 (arriba).

HECHO (2026-12-08 noche, commit 7200721 — índice + atribución + regla Zamora
+ UI + pestañas cruzadas; CERRADO del todo 2026-12-10 noche XV):
- El índice ligero vive en packboot.derive (leaguePlayers: corto/pos/media
  por equipo, ~12 KB) y viaja en el payload; league.js acumula S.pstats
  (Pichichi) y S.kstats (Zamora) en todos los partidos de liga.
- REGLA ZAMORA dinámica implementada: mínimo ceil(jornadas×0.6) con suelo 3
  — un portero sin minutos nunca lidera aunque tenga 0 goles en contra.
- UI: las dos carreras "en ese momento" bajo la tabla de clasificación
  (top 5 con escudo, líder marcado) y pestañas cruzadas
  Clasificación | Resultados/Partidos entre las dos pantallas.
- COHERENCIA narración↔Pichichi (noche XV): los goles del equipo del
  usuario en liga los anotan los goleadores que la crónica narra de verdad
  (los mismos eventos que alimentan Estadísticas), nunca un sorteo paralelo
  — antes el azar independiente podía contradecir la crónica en el primer
  partido. Verificado partido a partido en el harness.
- FALLBACK liga inventada DECIDIDO (noche XV): la sección NO se pinta si
  no hay leaguePlayers — el Pichichi es de la liga entera y sin plantillas
  rivales solo acumularía goles del usuario (media verdad rota). Descartado
  generar goleadores sintéticos: la liga inventada es solo el arranque de
  emergencia y el juego real siempre arranca de un pack — inventar 400
  futbolistas ficticios para un modo residual sería superficie falsa.
- Límite documentado: la clave equipo|corto no agrega los goles de un
  jugador traspasado entre clubes de la liga a mitad de temporada (aparece
  dos veces, una por club). leaguePlayers no trae qid y los rivales no
  fichan en este modelo — solo afecta a ventas del usuario dentro de la
  liga; si al usuario le chirría, cruzar por nombre+posición.
- DESCARTADO del mockup con criterio (espíritu, no letra): la tercera
  pestaña «Fases Finales/Trofeos» la cubren el sidebar COPAS Y TORNEOS y
  la ficha de cada competición; el selector de división (1ª/2ª/2ªB) sería
  decoración deshonesta — solo la primera es jugable y la 2ª existe solo
  como bolsa de copa sin clasificación.
- Harness: tools/visual/smoke-pichichi.mjs (reescrito en noche XV al
  contrato de pantallas — el refactor de la familia convirtió los modales
  en pantallas de stage y el harness original medía #modal-body).
- PENDIENTE del spec: solo la revisión del CSS muerto tb255 (punto 4).
