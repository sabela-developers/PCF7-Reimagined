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
