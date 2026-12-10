# -*- coding: utf-8 -*-
# Anexa el diseño de F3.4 (mercado extranjero real + oj_internacional) a
# docs/EMPLEADOS-PLAN.md — documentado ANTES de implementar, como manda la tanda.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

SEC = """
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

### 6. Estado: EN IMPLEMENTACIÓN (2026-12-10 noche)

(la verificación end-to-end se anotará aquí al cerrar la pieza)
"""

path = 'docs/EMPLEADOS-PLAN.md'
src = open(path, encoding='utf-8').read()
if '## F3.4' in src:
    print('F3.4 ya estaba; no se duplica')
else:
    if not src.endswith('\n'):
        src += '\n'
    src += SEC
    open(path, 'w', encoding='utf-8').write(src)
    print('sección F3.4 anexada')
