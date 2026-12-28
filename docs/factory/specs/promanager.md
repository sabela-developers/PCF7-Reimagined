# SPEC — promanager (F-26)

Respuesta 2 del usuario (verbatim): «Entra en el factory» — a la pregunta
«¿Entra en la factory (versión simplificada vs IA/caliente) o se apaga la
tarjeta?». La respuesta 3 deja las demás tarjetas cosméticas como están.

Referencia PCF5 (docs/PCF5-log.md, item K): LIGA PROMANAGER era el modo
carrera «desde abajo» del PCF — parrilla de hasta 8 mánagers con clave,
«OFERTAS PARA <nombre>» con ~10 clubes modestos (2ªB, objetivo «No
descender»), pretemporada y el mismo menú de manager. Nuestra tarjeta del
launcher ya lo dice: «Empieza en un equipo modesto y labra tu carrera de
entrenador».

## Versión simplificada (alcance cerrado)

Un mánager contra la IA — misma gramática de carrera que Liga Manager, pero
la carrera NACE en la segunda división real del país elegido:

1. **Ofertas**: la pantalla muestra los clubes de Segunda del pack
   (`pack.segunda` — clubes reales con identidad completa: nombre,
   colores, escudo, nivel) como «Ofertas para {mánager}», cada una con el
   objetivo que su junta exigirá (gramática `objectiveFor` con div=2).
2. **Segunda jugable de fábrica**: el motor ya soporta la división por la
   vía del descenso (`xray` + `comp.div=2`): economía degradada
   (presupuesto ×0.5, TV ×0.25, demanda de grada 0.65), sin Europa, Copa
   contra los clubes de Primera (bolsa invertida), mercado de la propia
   división + tanda internacional + cesiones desde Primera.
3. **Carrera hacia arriba** (ya existe, no se reescribe): el ascenso real
   de la rotación del verano (top-3 de la tabla jugada sube; el usuario
   no se baja de Segunda — no hay tercera división), las ofertas de
   banquillo del verano (F-13) y el palmarés `liga2` ya firmado.

**Cortes honestos documentados** (fidelidad de espíritu, no de detalle):

- Sin parrilla multi-mánager ni claves de acceso: un solo mánager.
- Las plantillas de Segunda son sintéticas (`genSyntheticSquad`): los
  clubes conservan su identidad real pero la base no documenta sus
  plantillas — mismo tratamiento que reciben ya en la vía del descenso,
  explícito en evolution.js («lo único inventado del mundo, explícito»).
- Sin pretemporada inaugural: como el arranque T0 de Liga Manager.

## Regla

1. La tarjeta `promanager` del launcher deja de ser `soon` y entra al
   flujo: setup → «Ofertas» → SEGUIR → carrera en Segunda.
2. Solo se ofrecen países cuya liga documenta Segunda esa temporada
   (marca `seg2` del registro, generada por `export_game.py`). País o
   temporada sin cobertura → estado honesto vacío, nunca ofertas
   inventadas.
3. Cada oferta firma el objetivo real que la junta exigirá en partida
   (`objectiveFor`, div=2, demanda por dificultad): ascenso / permanencia
   / no descender.
4. El arranque es una carrera normal del motor desde entonces: guardar,
   cargar, mercado, empleados, junta, ascensos y descensos.
5. El modo queda marcado (`D.promanager` → «· Pro» en el título del desk)
   para que el jugador distinga la carrera Pro de la Manager.

## Mecánica

- **`export_game.py`**: cada entrada del registro lleva `seg2` (nº de
  clubes de `pack.segunda`). El `world.json` vigente se parchea con el
  mismo criterio (los packs no cambian).
- **`world.js`**: `add()` conserva `seg2` en la entrada (teamsel lo filtra
  solo en modo pro — el selector normal no se toca).
- **`packboot.js`**:
  - `segundaOffers(season, country)` → descarga el pack (caché por clave)
    y devuelve `{ teams, league }` de `pack.segunda` + el nombre real de
    la división del metadato.
  - `preparePro(sel)` — como `prepare` pero con la composición nacida en
    Segunda: `comp = initComposition(entry, pack)` con `div:2` y
    `syn` = `genSyntheticSquad` para TODOS los clubes de `comp.segunda`
    (usuario incluido) sobre `namePoolOf`; los synClubs se inyectan en el
    pack (misma forma que la transición); `xray = { teams: segunda,
    div: 2, leagueName: metadato real, copaBag: clubes de Primera,
    synStr }`; `derive` normal; `payload.comp = comp` (la rotación del
    verano rota desde esta memoria), `payload.promanager = true`,
    `originSeason` + `careerId` como siempre; BOOT_KEY + recarga.
  - `inject()`: `D.promanager = !!p.promanager`.
- **`setup.js`**: `show(dest)` recuerda el destino; SEGUIR lleva a
  `teamsel.show('pro')` o al teamsel de siempre.
- **`teamsel.js`** (modo pro, misma pantalla — no se duplica el selector):
  - Título «Liga Promanager»; el mapa ilumina solo países con `seg2 > 0`
    en la temporada elegida.
  - Al elegir país se descarga el pack (spinner honesto) y el panel
    lateral muestra «Ofertas para {mánager}»: rejilla `.ts-club` con
    escudo, nombre, pips de nivel y el objetivo firmado. Sin selector de
    división (siempre Segunda).
  - Pie igual que teamsel (nombre, resumen, Volver/SEGUIR); SEGUIR llama
    a `preparePro` — la página recarga con la carrera en Segunda.
- **`launcher.js`**: la tarjeta pierde `soon`, badge «Jugar» y entra a
  `PCF.setup.show('pro')`.
- **`app.js`**: el `menu__head-title` añade «· Pro» cuando `D.promanager`.

## Efecto de empleados (tabla «rol, nivel, efecto»)

La tarea no añade mecánica nueva con dependencia de empleados: los que ya
gobiernan la partida (ojeadores en el mercado, director en negociaciones,
segundo en alineación, financiero en economía) aplican igual en Segunda —
la degradación de la división es la del `xray` existente. Sin fila nueva.

## Criterios comprobables (harness `smoke-promanager.mjs`)

- La tarjeta del launcher ya no dice «Próximamente» y abre el setup;
  SEGUIR lleva a la pantalla de ofertas (modo pro).
- En La Liga 2000/01 el mapa ilumina solo los países con `seg2` (ES, GB,
  FR, IT, DE); España muestra las 16 ofertas reales (Sevilla, Atlético,
  Betis…) cada una con su objetivo firmado por la gramática.
- País sin segunda (p. ej. BE) → estado honesto, SEGUIR deshabilitado.
- Tras elegir oferta y SEGUIR: el desk arranca en «Segunda División»,
  `D.div === 2`, `D.promanager`, economía degradada (presupuesto/TV/grada
  menores que el equivalente de Primera) y el título del desk con «· Pro».
- La plantilla del usuario existe (21 sintéticos, posiciones completas),
  la bolsa de copa son los 20 de Primera y no hay rondas europeas.
- Una jornada jugada actualiza tabla y resultados; save+load conserva
  `div`/`promanager` (persistencia byte-equal donde aplique).
- Regresión: `smoke-engine` (teamsel normal intacto), `smoke-retro`,
  `smoke-posiciones`, `npm test`, `npm run build`.

## i18n

Claves nuevas ×7 idiomas: «Ofertas para {name}», «Elige una oferta»,
«Esta liga no tiene Segunda División en el juego», «Cargando ofertas…»,
«Carrera desde Segunda» (sub de la tarjeta). Los objetivos reusan las
claves de junta ya existentes («El ascenso a Primera», «La permanencia
tranquila», «No descender»).
