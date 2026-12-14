# Informe general de PCF7-Reimagined

## Resumen ejecutivo

PCF7-Reimagined es un juego web propio de gestión futbolística, inspirado en
el tono y la identidad de PC Fútbol. El jugador administra un club a lo largo
de una temporada: prepara la plantilla y la táctica, gestiona personal y
recursos, avanza el calendario, disputa competiciones y consulta los efectos
de sus decisiones.

No es una reproducción del motor original ni un servicio online. La aplicación
se ejecuta en el navegador, usa datos estáticos de temporadas y guarda el estado
de la carrera localmente.

## Arquitectura que se ejecuta

La interfaz actual está en `index.html` y `public/`: HTML, CSS y JavaScript
clásico, sin framework de interfaz. Vite sirve los archivos en desarrollo y
construye la entrada web. La documentación histórica `docs/ARQUITECTURA.md`
describe una intención anterior basada en TypeScript; la regla vigente de
`AGENTS.md` aclara que la interfaz TypeScript de escenas se abandonó y que el
frontend de `public/` es la implementación de referencia.

| Área | Responsabilidad |
| --- | --- |
| `index.html` | Marco del manager, cabecera, escritorio y navegación principal. |
| `public/js/app.js` | Render de pantallas, acciones, modales, navegación, puentes de UI y ajustes visuales. |
| `public/js/league.js` | Estado de carrera, calendario, simulación, resultados y sistemas de gestión. |
| `public/js/packboot.js` | Carga el mundo/SeasonPack elegido y prepara los datos iniciales del motor. |
| `public/js/data.js` | Datos de respaldo cuando no hay un payload válido de una temporada seleccionada. |
| `public/js/i18n.js` y recursos de idioma | Servicio de traducción y formateo del motor. |
| `public/tacpro.html` | Pizarra táctica avanzada y su lógica local de edición/visualización. |
| `tools/db/` | ETL y utilidades para generar datos de juego y medios fuera de línea. |

La aplicación del manager usa un escenario de diseño fijo de 1440×900 y escala
uniformemente para caber en otras ventanas. Ese marco es una decisión del
proyecto; no debe confundirse con una interfaz que redistribuye libremente todos
los paneles para cada anchura.

## Datos y arranque de una carrera

El flujo previsto es:

1. El launcher y la selección de temporada/equipo presentan el mundo disponible.
2. `packboot.js` carga el registro y prepara el SeasonPack elegido.
3. El payload de arranque se guarda en `localStorage` y se inyecta de forma
   síncrona antes de que `league.js` capture los datos iniciales. El orden
   importa porque el motor toma una instantánea de equipos y calendario al
   evaluarse.
4. `league.js` crea el estado de la carrera y `app.js` lo representa en el
   escritorio del manager.

El pipeline offline produce el registro de ligas, las temporadas y datos
asociados. Las salidas generadas se pueden volver a construir; no son un
servicio de datos consultado mediante una API remota mientras se juega. Si falta
un payload válido, el juego conserva un conjunto de datos de respaldo.

## Modelo y guardado

El estado vivo pertenece al motor de `league.js`. Incluye, entre otros datos,
el club y temporada, calendario, resultados, tabla, plantilla, once,
convocatoria, economía, contratos, entrenamientos, lesiones, empleados,
competiciones y táctica.

`L.save()` serializa ese estado en `localStorage`, bajo una clave derivada del
equipo/temporada o una clave de respaldo. La acción visible de grabar llama a
ese guardado manual. El texto histórico `TEMPORADA_99.PCF` es una etiqueta de
interfaz: la implementación actual de `L.save()` almacena JSON en el navegador,
no escribe por sí misma un archivo de disco ni sube una partida a un servidor.

El juego también distingue el estado de carrera del payload que sirve para
arrancar o continuar entre temporadas. `packboot.js` inyecta los datos de
arranque; `league.js` es la autoridad durante la partida.

## Ciclo de juego

El escritorio enlaza las pantallas con el mismo estado. La acción de avanzar
busca el siguiente evento jugable y llama al motor de liga. El motor calcula
el encuentro y sus consecuencias, registra resultados/estadísticas, actualiza
el estado deportivo y genera la información que muestran la crónica y las
pantallas siguientes.

La simulación es propia y probabilística. Intervienen la fuerza de los equipos,
el campo, el estado del equipo y la táctica. No es una conexión con el juego
original. La vista de partido y la narración presentan el resultado del motor;
la pizarra táctica también tiene una animación local para ensayar dibujos.
Esas dos visualizaciones no son el mismo proceso.

## Áreas del manager

El menú principal organiza el trabajo en áreas de liga, secretaría, pizarra y
directiva. Entre las pantallas y acciones visibles están:

- Liga: calendario, resultados, clasificación y competiciones.
- Secretaría: plantilla, fichajes, cuerpo técnico y evolución de temporada.
- Pizarra: Alineación, Tácticas e informe del rival.
- Directiva: caja, decisiones económicas y estadio.
- Gestión de plantilla: convocatoria, dorsales, tiradores, entrenamiento,
  lesionados, seguros y estadísticas.
- Opciones: idioma, tema, sonido, transiciones y presentación del escenario.

No todas las pantallas tienen el mismo tipo de contenedor. Algunas ocupan la
pantalla interior del manager; otras son modales; Alineación y Tácticas se
integran mediante páginas/iframes conectados al estado del manager.

## Presentación, accesibilidad y localización

El manager tiene tema configurable, tipografía compartida y ajustes de sonido
y movimiento. La opción de transiciones se representa en el árbol CSS como
`--t-dur` y `no-anim`. La implementación de los barridos no está completamente
unificada todavía: hay entradas, salidas, pestañas y modales con reglas y
duraciones distintas. El informe detallado de Tácticas documenta el caso
urgente del modal del segundo entrenador.

El motor tiene infraestructura de internacionalización. Sin embargo, la página
`public/tacpro.html` todavía contiene bastante texto español en el propio
markup y JavaScript. Ese módulo no debe darse por migrado al sistema de recursos
solo porque el manager principal sí use traducciones.

## Límites y estado conocido

- El producto es una aplicación local de navegador; no se encontró un backend
  de partidas ni una sincronización remota en el flujo descrito aquí.
- El estado guardado por `league.js` vive en `localStorage`. El pipeline de
  datos de temporada es independiente del guardado de la carrera.
- La documentación de arquitectura de TypeScript es histórica respecto a la
  interfaz actual; para cambios de frontend se deben seguir `AGENTS.md` y
  `public/`.
- Las transiciones de navegación entre pantallas, modales y pestañas ya usan
  la cortinilla izquierda→derecha y la duración configurada. Los cambios de
  estado pequeños (hover, indicadores de carga y similares) conservan sus
  animaciones locales.
- La asesoría táctica es heurística local y determinista; no es una IA remota.

## Archivos para orientarse

- Visión: `docs/VISION.md`
- Reglas vigentes: `AGENTS.md`
- Datos: `docs/DATABASE.md`
- Temporadas y arranque: `public/js/packboot.js`
- Modelo de carrera: `public/js/league.js`
- UI del manager: `public/js/app.js` e `index.html`
- Tácticas y asesor: `docs/INFORME-TACTICAS-Y-ASESOR.md`
