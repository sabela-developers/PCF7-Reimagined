# -*- coding: utf-8 -*-
# Anexa el diseño F3.5 (oj_juvenil) a docs/EMPLEADOS-PLAN.md — documentado
# ANTES de implementar, como manda el patrón de la línea de empleados.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

SECCION = """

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
"""

src = io.open('docs/EMPLEADOS-PLAN.md', encoding='utf8').read()
if '## F3.5 —' in src:
    print('la sección F3.5 ya existe — no se duplica'); sys.exit(0)
ancla = 'matar el vite del puerto y relanzar limpio.'
idx = src.rfind(ancla)
if idx < 0:
    print('no se encuentra el ancla final'); sys.exit(1)
fin = idx + len(ancla)
src = src[:fin] + SECCION + src[fin:]
io.open('docs/EMPLEADOS-PLAN.md', 'w', encoding='utf8', newline='').write(src)
print('sección F3.5 anexada al plan')
