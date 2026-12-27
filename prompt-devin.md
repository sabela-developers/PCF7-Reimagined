Quiero montar en este repositorio una "software factory" que avance sola. En esta sesión NO programes funcionalidades: audita y prepara.

CONTEXTO
- Este proyecto es un juego de gestión de fútbol: un PC Fútbol 7 adaptado a tiempos modernos que recupera su esencia.
- En "C:\Proyectos personales\PCFutbol-preserve" tengo PC Fútbol 5 decompilado y pasado a C# y Godot. Es SOLO REFERENCIA de reglas y comportamiento: no lo modifiques, y no copies código literal, gráficos, sonidos ni textos; reimplementa a partir de especificaciones.
- Lo más avanzado aquí es empleados, alineación y tácticas. Se respeta y marca el estilo visual y la arquitectura del resto.
- Fichajes, secretario técnico, etc. se adaptan a los roles de empleado y a sus investigaciones ya creados.
- Lo que creas saber del proyecto puede estar obsoleto: manda el código.

ASPECTO VISUAL
- Patrón: el menú principal de mánager, alineaciones y tácticas. Antes de diseñar, extrae de ellas colores, tipografías, tamaños y componentes a docs/factory/ESTILO.md.
- Moderno pero con la esencia de PC Fútbol y personalidad propia. Nada de iconos genéricos o artificiales, pantallas sosas o planas, ni elementos enormes para rellenar espacio.
- Base de datos: fondo verde azulado, paneles azul marino con filo dorado, tipografía ancha, fichas con relieve y mapa vistoso para elegir país y club.
- Cada pantalla nueva se entrega con una captura en docs/factory/capturas/ para que yo la apruebe. Si no puedes capturarla, indícalo.

EMPLEADOS: SU NIVEL IMPORTA
- Cada acción depende de un rol y la calidad del empleado determina su potencia: precisión de los informes, tiempo de una investigación, alcance de la búsqueda, éxito de una negociación, etc., según lo que corresponda al rol.
- Un buen secretario técnico encuentra mejores jugadores y valora con menos error que uno malo; sin empleado en el puesto, la acción queda muy limitada o no disponible.
- Respeta los roles, niveles e investigaciones que ya existen en el código. Cada spec incluye una tabla "rol, nivel, efecto" con valores configurables, y el tester comprueba que un nivel alto rinde mejor que uno bajo. Si falta una regla, pregúntala en PREGUNTAS.md.

PANTALLAS A MEDIAS Y MAPA
- Las pantallas creadas al principio del juego que están poco desarrolladas también se completan y se rediseñan con este estilo. En INVENTARIO.md lístalas como "a medias", con lo que le falta a cada una, e inclúyelas en el backlog.
- El mapa de la creación de partida (elegir equipo) se convierte en un componente reutilizable, sin romper su uso actual. Reutilízalo donde ayude a decidir, por ejemplo para seleccionar jugadores en cartera (filtrar por país o club), y propón otros usos (ojeadores, investigaciones, fichajes) en PREGUNTAS.md.

QUÉ SIGNIFICA "HECHO"
- Que una pantalla exista, abra o se pueda navegar NO significa que esté lista. Muchas se crearon al principio como versiones sencillas o de relleno.
- Solo es "hecho" si cumple todo: tiene toda la funcionalidad de su spec, usa datos reales de la partida (no de ejemplo), aplica el efecto de los empleados cuando corresponda, sigue ESTILO.md, pasa las pruebas y yo he aprobado su captura.
- Ante la duda, es "a medias". Ninguna pantalla se marca como "hecho" en la auditoría sin justificarlo en INVENTARIO.md; las que falten de mi aprobación quedan "por aprobar".

PATRÓN VISUAL OBLIGATORIO
- El 100% de la interfaz respeta el estilo del menú principal de mánager, alineaciones y tácticas. Si otra indicación de estilo de este documento choca con esas tres pantallas, mandan ellas.
- No rediseñes esas tres por tu cuenta: extrae de ellas ESTILO.md y componentes reutilizables.
- El menú principal de mánager es la pantalla estrella: máxima prioridad y máximo cuidado en el acabado.

PANELES DE EMPLEADOS DEL MENÚ PRINCIPAL
- Los empleados que se muestran abajo deben aportar valor, como en PC Fútbol 7: cada panel informa de lo que va pasando en la partida según su rol (lesiones, ofertas, informes, investigaciones terminadas, economía, etc.).
- Cada aviso lleva un acceso directo a la acción rápida o al apartado exacto del juego (al jugador, oferta o informe concreto, no solo a la sección).
- Distingue lo nuevo y lo urgente, y que se vea de un vistazo. Sin nada que contar, muestra el estado actual, nunca texto de relleno.
- La calidad del empleado influye en lo que avisa, con qué antelación y con cuánta precisión.
- Antes de programarlo, escribe la spec con una tabla "empleado, información, cuándo aparece, acceso directo". Las dudas sobre PCF7 van a PREGUNTAS.md, no te las inventes.

PASOS
1. Audita los dos proyectos (usa subagentes en paralelo). Escribe docs/factory/ESTADO.md (stack, cómo compilar y probar, qué está hecho) e INVENTARIO.md (cada sistema y pantalla de PCF5: hecho / parcial / falta / chocha con lo nuevo).
2. Escribe en docs/factory/specs/ una especificación por sistema: reglas, fórmulas, datos, flujo de pantalla y cómo encaja con los empleados.
3. Crea docs/factory/BACKLOG.md con tareas pequeñas (una sesión cada una), ordenadas por dependencias, con criterios de aceptación comprobables.
4. Crea AGENTS.md (conservando lo que ya haya) con arquitectura, estilo y reglas.
5. Define en AGENTS.md estos roles y, si tu herramienta permite subagentes, úsalos: analista (specs a partir de PCF5), programador, diseñador-ui (usa el menú principal de mánager, alineaciones y tácticas como patrón), tester y revisor (solo lectura). No hagas git push.
6. Escribe docs/factory/CICLO.md, lo que hará cada ejecución:
   - coger la primera tarea pendiente sin bloqueos
   - programador o diseñador la implementa; tester compila y prueba; revisor la compara con la spec
   - máximo 3 intentos; si falla, marcarla BLOQUEADA con el motivo y deshacer sus cambios
   - si pasa: commit en la rama "factory", actualizar BACKLOG.md y DIARIO.md
   - una sola tarea por ejecución
   - las dudas de diseño van a docs/factory/PREGUNTAS.md y se sigue con otra cosa
   - si no quedan tareas, crear un archivo STOP en la raíz
7. Enséñame el inventario, el backlog y las preguntas antes de terminar.

## CONTINUIDAD ENTRE SESIONES (inclúyelo en CICLO.md y AGENTS.md)
- Cada sesión empieza sin memoria: lee AGENTS.md, docs/factory/CICLO.md, RELEVO.md y BACKLOG.md, y revisa git status y git log.
- Mantén docs/factory/RELEVO.md actualizado después de cada paso, no solo al final: tarea en curso, qué está hecho, qué falta, el siguiente paso exacto, errores vistos e intentos. La sesión puede cortarse en cualquier momento.
- Si hay trabajo a medias, continúalo en vez de empezar otra tarea o descartarlo.
- Las tareas deben ser lo bastante pequeñas para caber en una sesión. Si una no cabe, divídela en el backlog.

## ENTREGA DEL SOFTWARE COMPLETO
- Cuando no queden tareas pendientes, haz una auditoría final contra INVENTARIO.md y las specs: juega o simula una temporada completa, comprueba guardar y cargar, y genera el ejecutable de Windows.
- Todo lo que falle o falte vuelve al BACKLOG.md como tarea nueva.
- Crea el archivo STOP solo si la auditoría pasa, o si lo único que queda está bloqueado o necesita mi respuesta. Explica cuál de los dos casos es en docs/factory/ENTREGA.md, con la lista de lo pendiente.

## CALIDAD Y CONTROL
- Crea una partida de prueba con semilla y guardado fijos, para que pruebas y capturas sean comparables.
- Crea un simulador que juegue muchas temporadas y avise de anomalías (goleadas constantes, clubes arruinados, fichajes absurdos).
- Escribe docs/factory/RESUMEN.md cada día: lo hecho, capturas y lo que espera mi respuesta.
- Si tres sesiones seguidas no avanzan, explica el motivo en RELEVO.md y crea STOP.

## FASE 2: IDEAS NUEVAS
Añádelas al BACKLOG.md detrás de todo lo de PCF5 y las pantallas a medias. No las empieces antes (las bloqueadas o pendientes de mi aprobación no frenan la fase 2). Haz spec de cada una, en este orden:
1. Ojeadores con incertidumbre: la media de un jugador se ve como un rango que se afina según la calidad del ojeador y el tiempo de investigación.
2. Bandeja de decisiones: los paneles del menú plantean dilemas (por ejemplo, arriesgar o no con un jugador que el médico desaconseja).
3. Empleados con carrera: mejoran, piden aumento y otros clubes intentan llevárselos.
4. Vestuario: promesas de minutos, capitanes y conflictos que afectan al rendimiento.
5. Prensa y afición: titulares tras cada jornada que influyen en moral y taquilla.
6. Historia del club: récords, leyendas y sala de trofeos.
