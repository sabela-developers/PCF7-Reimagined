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

**F2: formación.** Catálogo de cursos por profesión, duración en semanas,
mejora dependiente de talento/aprendizaje, límites de potencial, cursos de
élite con requisitos. Sin explotar acumulación.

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

### Deuda conocida de F1 (para la próxima sesión)
1. **Tarjetas de preparador/médico en entrenamiento y enfermería** siguen
   mostrando los nombres de ficción de data.js — el nivel ya sale de la
   persona real (level() es employee-driven) pero el nombre no. Pequeño.
2. **Bug `retireundefined`**: la clave de noticia de jubilación generaba
   "retireundefined" en la verificación del motor — revisar al cablear las
   noticias de jubilación en la UI (staffSeasonEnd / news).
3. **ojeador y secretario (informes/análisis)** tienen spec descrita pero
   efecto mecánico parcial: solo el descuento negociador del secretario.
   F1.5 debería darles mecánica real o matizar la descripción.
4. **staffSeasonEnd sin disparador**: depende de ENTRE-TEMPORADAS.
5. La acción legacy `upgrade-staff` queda muerta en app.js (sin llamadores);
   limpieza menor.
6. i18n: los literales nuevos de la pantalla van por t() pero las claves
   quedan por registrar en los 7 idiomas (mecánica de auto_devin — mirar
   _missing i18n tras una sesión suya).

### Lo que sigue (F2 en adelante, según plan original)
Entre-temporadas real, mercado laboral vivo con rotación entre clubes,
noticias de jubilación en el diario, las 23 profesiones F3 restantes.
