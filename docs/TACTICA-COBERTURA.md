# TÁCTICA — Cobertura del catálogo del asesor (T5)

Medición de la cobertura del catálogo de propuestas del segundo entrenador
(spec SEGUNDO-ENTRENADOR §07.11, tarea T5 de docs/PENDIENTE-SEGUNDO-ENTRENADOR.md).
Leer antes de ampliar generadores de `buildAdvisorCatalog` en `public/tacpro.html`.

**T5 es una tarea de MEDICIÓN, no de cierre**: el objetivo 100/celda del
spec queda cuantificado por primera vez y los déficits documentados aquí y
en el propio output del instrumento. Nada de lo medido se «arregla» en esta
tarea — la ampliación de generadores es trabajo posterior (§8).

## 1. Instrumento: tools/visual/audita-asesor.mjs

Script de medición (no smoke de paso/fallo) que arranca una carrera real
La Liga 2000/01 con el Real Madrid y recorre la malla dentro de la página:

- **nivel del asesor** 0, 1, 2, 3, 4, 5;
- **los 11 temas** de ADVISOR_TOPICS;
- **8 contextos de plantilla**: formación {4-4-2, 3-5-2} × presión
  {baja 30%, alta 68%} × datos de rival {con, sin};
- **brazo auxiliar de energía**: estrés físico (4 titulares al 52-78% con
  duties ofensivos) × nivel × con/sin preparador físico — sin él el tema
  energía quedaría medido trivialmente (día 1 sin cansados = una sola
  tarjeta honesta de «buen punto»).

528 celdas de malla + 12 del brazo auxiliar. Cada celda invoca el catálogo
real vía `PCFPRO.advisorAudit(topic)` y cuenta:

- **brutas** — combinaciones válidas tras la puerta de nivel, deduplicadas
  solo de exactos;
- **mecanismos** — claves `advisorMechanismKey` distintas (la dedupe por
  mecanismo real del spec §07.8 — nunca por renombrado);
- **mechCounts** — frecuencia de combinaciones por mecanismo (densidad de
  renombrado);
- **inviables** — tarjetas con participantes fuera del once;
- **star** — cuota del jugador más repetido entre tarjetas con
  participantes (spec §07.10).

Salida: `artifacts/visual/cobertura-asesor.json` (informe completo) y
resumen por consola con el bloque de déficits explícito.

## 2. Decisiones de medición (qué se mide y qué no)

- **Staff neutro**: sin especialidad ni preparador en la malla principal —
  el nivel base es exactamente el efectivo en los 11 temas. La cobertura
  +1 de T2 queda medida en su propio harness (smoke-tacpro §T2); medirla
  aquí otra vez sería contar dos veces la misma palanca.
- **Formación = la vía real del usuario**: `PCFPRO.onApplyPredefined`
  atraviesa el puente manager (`L.setFormation` → `autoPick()`): el dibujo
  cambia Y el once se repesca — un 3-5-2 carga más medios que un 4-4-2.
  Es la lectura honesta de «formación de 3/4 defensas» en este motor: los
  jugadores conservan su demarcación innata, lo que cambia es dónde juegan
  y quiénes entran en el once.
- **Esquemas recomendados**: el undécimo tema compara los perfiles y las
  demarcaciones naturales de toda la plantilla con las diez alternativas al
  sistema activo; no escala por nivel ni por especialidad del segundo.
- **Presión alta/baja** por cirugía de snapshot (`pressureLineX` 0.30/0.68)
  — el patrón documentado de T3/T4.
- **Rival con/sin datos** por mutación viva de `opponentPlayers` y
  `awayName` (la siembra los repone en cada reseed del puente — el harness
  los restaura en cada brazo).
- **Procedencia verificada**: cada celda registra el contexto medido por
  la propia superficie (`advisorAudit.context`) y la verificación cruzada
  intención↔medida cubre formación, presión, rival Y nivel en las 528
  celdas — la primera versión del harness medía con un objeto de asistente
  huérfano tras los reseeds y la cruzada lo detectó.
- OJO operativo descubierto: la siembra del puente RECREA el objeto
  `state.assistant` en cada reseed — toda cirugía sobre él debe releer el
  objeto vivo, nunca mutar una referencia capturada.

Alarmas de integridad documentadas (solo integridad — los déficits son
dato, no fallo): inviables > 0, monotonía de nivel rota, pool vacío a
nivel 5, contexto o nivel declarado ≠ medido, errores de página.

**Resultado de integridad de la medición: 0 inviables en 528 celdas,
monotonía nivel exacta en los 11 temas, 0 alarmas, 0 errores de página.**

## 3. Resultados — tabla nivel × tema (mecanismos / brutas, rango en los 8 contextos)

| tema | n0 | n1 | n2 | n3 | n4 | n5 |
|---|---|---|---|---|---|---|
| diagnostico | 4-7 / 4-7 | = | = | = | = | = |
| ataque | 3 / 102-108 | = | = | 3 / 120-144 | = | = |
| defensa | 5 / 14 | = | 6 / 21 | = | = | = |
| dual | 1 / 5 | = | = | 1 / 9 | = | = |
| jugadas | 5 / 170-180 | = | 7 / 173-183 | 12 / 208-248 | = | = |
| roles | 3 / 3 | 5 / 8 | 6-7 / 11 | 15 / 41-42 | = | = |
| asociaciones | 6 / 6 | = | = | = | = | = |
| planes | 1 / 1 | = | = | = | = | = |
| esquemas | 10 / 10 | = | = | = | = | = |
| rival | 1 / 1 | = | 1-5 / 1-5 | 1-5 / 1-7 | = | = |
| energia | 1 / 1 | = | = | = | = | = |

(«=» = idéntico al nivel anterior en ese tema. Brazo auxiliar energía con
estrés físico: 2 mecanismos / 4 brutas sin preparador, 3 / 5 con él —
constante en nivel.)

Apertura marginal de brutas por nivel (media de los 8 contextos):

| tema | n1 | n2 | n3 | n4 | n5 |
|---|---|---|---|---|---|
| ataque | 0 | 0 | +27 | 0 | 0 |
| defensa | 0 | +7 | 0 | 0 | 0 |
| dual | 0 | 0 | +4 | 0 | 0 |
| jugadas | 0 | +3 | +50 | 0 | 0 |
| roles | +4.5 | +2 | +32 | 0 | 0 |
| rival | 0 | +2 | +1 | 0 | 0 |
| esquemas | 0 | 0 | 0 | 0 | 0 |
| resto | 0 | 0 | 0 | 0 | 0 |

## 4. Déficits documentados (bloque del propio output)

- **Mecanismos reales: 528/528 celdas por debajo del objetivo de 100** —
  el máximo medido en cualquier celda es **15** (roles n3+). Por mecanismo
  estricto el objetivo está un orden de magnitud por encima del catálogo
  actual.
- **Combinaciones brutas: 432/528 celdas por debajo de 100** — solo
  ataque y jugadas superan 100 brutas, y lo hacen en todos los niveles
  (ataque 102-144, jugadas 170-248). Las 96 celdas que cruzan el umbral
  son exactamente las de esos dos temas.
- **Niveles sin apertura propia en ningún tema: n4 y n5** — verificado en
  fuente: la puerta más alta de todo `buildAdvisorCatalog` es nivel 3
  (`grep level:` — ninguna tarjeta pide 4 ni 5). Los dos niveles altos del
  asesor **no abren ni una sola combinación** en la malla entera.
- **Densidad de renombrado** (combinaciones brutas por mecanismo, n5):
  ataque 44.0, jugadas 19.0, dual 9.0, defensa 3.5, roles 2.8, resto ≈ 1.
  Los números grandes de ataque/jugadas son permutaciones de jugadores
  sobre muy pocos mecanismos — exactamente lo que el spec §07.8 prohíbe
  contar como diversidad.

## 5. Anatomía de los mecanismos (mechCounts, contexto base 4-4-2/baja/con rival, n5)

**jugadas** (208 brutas / 12 mecanismos, densidad 17.3):
`band` por carril 40+40+40, `control` centro 40, `counter` 40, `finish` 40
— cinco mecanismos concentran 200 de 208 tarjetas —; overlap 2+1,
overload 1+1+1, trap 1, swap 1. Las familias avanzadas de nivel 3
(sobrecarga, trampa, permuta) son **una sola combinación cada una**: la
puerta de nivel abre la familia pero no su profundidad.

**ataque** (120 / 3, densidad 40): `band:0`, `control:1`, `band:2` — techo
estructural de 3 mecanismos: el generador solo cruza carril × modo. Es el
tema más renombrado del catálogo.

**roles** (41 / 15, densidad 2.7): el más sano — 10 roles distintos
(SAL/ORG/PIV/ENG 4 c/u, MAR/CAR/TOD/EXA/EXI/F9/OBJ 2 c/u), 2 duties y 2-3
reconversiones. La variedad de roles es real porque el mecanismo incluye
el rol destino.

**defensa** (21 / 6): `press` por carril 6+6+6 más las 3 formas de bloque.
**rival** (7 / 5): mark ×3 objetivos colapsa a UN mecanismo `mark` —
tres vigilancias de jugadores rivales distintos son «el mismo mecanismo»
para la clave aunque sean problemas distintos (caso de estudio de §6).
**dual** (9 / 1): nueve revisiones de ida y vuelta, un solo mecanismo
`phase:dual` — aquí el participante ES el contenido.
**asociaciones** (6 / 6) y **diagnostico** (4 / 4): densidad 1.0 — cada
tarjeta es su propio mecanismo; honestas pero finitas.
**energia** (malla): 1/1 correcto — día 1 sin cansados, la tarjeta honesta
de «buen punto». Brazo de estrés: `duty:Quedarse Atrás` ×3 cansados
distintos colapsan a un mecanismo (mismo caso que mark), `press` colectivo
×1, y `duty:Equilibrado` ×1 solo con preparador.

## 6. La tensión §07.8 ↔ §07.11 — cómo leer el objetivo de 100

El spec pide «mínimo 100 combinaciones válidas por celda» (§07.11) y a la
vez prohíbe contar como distintas las que «cambian un jugador por otro sin
cambiar el mecanismo táctico» (§07.8), matizando que los participantes sí
cuentan «cuando la diferencia sea significativa» (§07.10).

La medición muestra que las dos lecturas extremas son inservibles por
separado:

- **brutas** infla: ataque supera 100 con solo 3 ideas reales;
- **mecanismo estricto** desinfla: ninguna celda supera 15 y el objetivo
  sería estructuralmente imposible con la granularidad actual — el propio
  spec no puede haber querido un mínimo inalcanzable por construcción.

La lectura honesta está en medio y la señalan los casos de estudio: tres
vigilancias de tres estrellas rivales distintas, o tres descansos de tres
cansados distintos, comparten mecanismo pero **no son la misma propuesta**
— el participante cambia el problema que se resuelve y su coste/beneficio.
La ampliación futura del catálogo no debe inflar permutaciones de la misma
cadena pasador-corredor-rematador (esa densidad ya sobra y es la que el
spec prohíbe premiar), sino **más mecanismos reales y más profundidad por
mecanismo**: familias del spec §07.5 aún ausentes (transiciones,
coberturas, reconversión de planes), variantes de estructura dentro de
cada familia (no solo carril), y la resolución declarada de los casos
mark/duty/dual donde el participante es constitutivo.

## 7. Concentración de protagonista (spec §07.10) — umbral superado

El backlog fija la regla: si una celda repite al mismo jugador en más del
60% de las propuestas, corresponde añadir penalización de participante en
la puntuación (T4). Medición sobre el catálogo completo:

| tema | media | máx | celdas >60% |
|---|---|---|---|
| ataque | 60.3% | 61.8% | 24/48 |
| jugadas | 59.2% | 61.8% | 24/48 |
| roles | 20.8% | 33.3% | 0/48 |
| dual | 18.8% | 25.0% | 0/48 |
| defensa | 19.5% | 25.0% | 0/48 |
| asociaciones | 50.0% | 50.0% | 0/48 |

**El umbral se supera en ataque y jugadas** — el jugador más versátil del
once (el que es a la vez mejor pasador y está alto en velocidad) aparece
en ~6 de cada 10 combinaciones del catálogo. En ataque n0-n2 la cuota es
62% en los 8 contextos. No es un artefacto de la métrica: cada tarjeta
cuenta al jugador una sola vez aunque ocupe dos papeles. La mitigación no
está en el catálogo (los pools ya cortan a los N mejores por métrica —
cortar más reduciría cobertura) sino en la puntuación de T4: una
penalización de concentración de participante, análoga a la de diversidad
de mecanismo, es el consumidor correcto y queda propuesta en §8.

## 8. Lo que T5 no cierra — trabajo posterior propuesto

Medido y documentado, NO cerrado aquí (alcance de T5: medir). En orden de
impacto según la medición:

1. **Penalización de concentración de participante en la puntuación**
   (disparador §07.10 confirmado: ataque 60.3%>60%). Extensión de T4:
   noveno criterio ya existe para mecanismo — la variante es evaluar
   también la repetición del participante principal respecto a lo ya
   mostrado, con la misma filosofía de gradiente (no filtro). Incluye
   verificación en smoke-tacpro de que la tanda reduce la cuota de la
   estrella sin perder las mejores combinaciones.
2. **Niveles 4-5 sin contenido** (hueco estructural medido: nada en el
   catálogo pide más de 3). Ampliar familias avanzadas con puerta 4-5
   real — el nivel alto del asesor debería ver mecanismos que el nivel 3
   no ve (candidatos del spec §07.5: transiciones coordinadas, coberturas
   cruzadas, trampas de presión con más variantes, planes alternativos
   profundos).
3. **Profundidad de mecanismos en ataque/jugadas**: ataque tiene techo
   estructural de 3 mecanismos; las familias avanzadas de jugadas tienen
   una única combinación cada una. Más ejes reales por familia (tipo de
   progresión, estructura de apoyos, continuación alternativa — spec
   §07.10), nunca más permutaciones de jugadores.
4. **Resolución de los casos mark/duty/dual** donde el participante es
   constitutivo: la clave de mecanismo (T4) sirve para ordenar la tanda;
   para estos casos habría que revisar si la diversidad de objetivo/marcado
   debe contar como eje — decisión de diseño a documentar antes de tocar
   nada.
5. **Temas finitos por construcción** (planes 1/1 en carrera fresca,
   asociaciones 6, rival 1-7): en parte son honestos — no hay nada que
   decir de planes B/C idénticos vacíos — pero la dependencia contextual
   exacta ya está medida para cuando se amplíen.
6. **Sensibilidad de presión casi nula en conteos**: la altura de presión
   cambia contenido (las claves y la tarjeta de cautela) pero no abre ni
   cierra combinaciones; si el diseño quiere que la presión sea eje del
   perfil, hacen falta familias que dependan de ella.

T6 (alternativas conservadora/equilibrada/agresiva) y T7 (observabilidad)
siguen en el backlog en su orden; los puntos 1-2 son los candidatos
naturales a entrar como tarea nueva tras ellos o delante según impacto.

## 9. Reproducibilidad

```
node tools/visual/audita-asesor.mjs http://127.0.0.1:5194/
```

Determinista en la misma carrera semilla: la malla no usa azar y la
verificación cruzada intención↔medida (formación, presión, rival, nivel)
garantiza que la cirugía muerde. El arranque de carrera puede variar el
segundo entrenador inicial entre ejecuciones (el staff de fábrica tiene
componente aleatoria) — irrelevante para la medida porque la malla
neutraliza especialidad y fija niveles en vivo. El asistente de la corrida
documentada: Roberto Serrano nivel 2.5 motivador, rival Real Oviedo con
11 fichas. Artefacto completo: `artifacts/visual/cobertura-asesor.json`.

## Alcance visible actual

Esta auditoría conserva el catálogo técnico completo para medir regresiones
del motor. No describe lo que se presenta al usuario: la navegación del
Segundo entrenador solo muestra Avisos, Ataque, Defensa, Esquemas y Planes
A/B/C. Los temas avanzados y el catálogo de lectura rival no se exponen en ese
flujo; la preparación del rival se consulta desde «Ver rival» en Manager.
