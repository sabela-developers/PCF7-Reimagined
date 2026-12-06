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
2. **Traducibles a los 9 idiomas del motor**: generación por plantillas con
   huecos (nunca prosa libre), con las cadenas de plantilla en los 9 idiomas
   del i18n del motor (public/js/i18n.js). Los hechos (números, fechas,
   nombres) son idioma-neutros; la plantilla se traduce una vez.
3. Deuda i18n pendiente: las 3 etiquetas de grupo de la personalización
   ("Ayudas automáticas" / "Responsabilidades y profundidad" / "Presentación")
   están solo en español — traducir a los 9 idiomas.
4. Imágenes (harvester webp ya especificado): fotos y escudos se guardan pero
   NO se usan en el juego mientras siga el modo anonimizado.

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

## Spec pendiente: escala FIFA 05/06 inflada en el extremo superior

Detectado al verificar la calidad de plantillas: FIFA05 tiene 60 jugadores >=90
(max 97, p.ej. Henry) y FIFA06 44 (max 95, p.ej. Casillas 95) vs 8 en FIFA07 y
2-4 en FIFA10-15. NO es un offset uniforme: la media es mas BAJA en los viejos
(63 vs 68) — la escala estaba estirada. Sintoma visible: Makelele 93 o Cesar 86
en el Madrid 00/01 (la curva extrapola picos inflados hacia atras).
Propuesta: remap lineal por version medido intra-jugador (mismo jugador en
versiones vecinas, mediana del delta de rating vs delta de edad esperado),
aplicado en `sofifa_import.py` al cargar FIFA Index; verificar despues con el
Madrid 00/01 (nadie salvo la estrella top por encima de ~90) y smoke-2010.
