# ROADMAP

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

PENDIENTE del spec: descripciones de EQUIPOS (fundación, estadio, apodo,
época dorada hasta la fecha de la temporada) — requiere extraer hechos de
club (año de fundación y apodos no están en OpenFootballBase: evaluar
Wikidata P571/P1449 u otra fuente) y decidir dónde vive la ficha de equipo
(cabecera/estadio/ver-rival).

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

## Siguiente item pendiente

Descripciones de EQUIPOS (segunda mitad del spec de perfiles, ya implementada
la de jugadores): fundación, estadio, apodo, época dorada hasta la fecha de
la temporada — mismas reglas: hechos estructurados offline filtrados al
pasado, plantillas i18n online en los 8 idiomas. Otros candidatos visibles:
calibración del ratio de apps heurístico de la cantera (infla juveniles
mediocres sin potential SoFIFA), copa/UEFA con rivales reales en vez de los
genéricos del motor, estadios/entrenadores históricos.
