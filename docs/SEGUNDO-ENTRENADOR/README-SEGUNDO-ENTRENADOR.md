# PCF7-Reimagined — Segundo entrenador y sistema táctico

## Objetivo del paquete

Este paquete define la evolución completa del sistema táctico y del segundo entrenador. No es una implementación de código: es la especificación funcional, visual, técnica y de pruebas que debe guiarla.

La meta es conservar la inmediatez y el espíritu de PC Fútbol 7, pero ofrecer un asesor táctico profundo, útil y comprensible. El jugador debe poder descubrir opciones avanzadas sin verse obligado a gestionar una pantalla recargada ni a escribir órdenes en lenguaje libre.

## Documentos

| Documento | Contenido |
|---|---|
| `01-AUDITORIA-Y-PRINCIPIOS.md` | Estado actual, límites conocidos y reglas que no se deben romper. |
| `02-MEJORAS-TACTICAS-PISTARRA.md` | Mejoras de pizarra, equipo, roles, movimientos y herramientas. |
| `03-MOTOR-TACTICO-Y-EFECTOS-PARTIDO.md` | Cómo convertir las órdenes en efectos reales y medibles en el motor. |
| `04-SEGUNDO-ENTRENADOR-CAPACIDADES.md` | Todo lo que debe analizar, detectar, explicar y recomendar. |
| `05-CATALOGO-DE-CONVERSACION.md` | Categorías, subcategorías, preguntas prefijadas y opciones contextuales. |
| `06-INTERFAZ-VISUAL-SEGUNDO-ENTRENADOR.md` | Diseño visual limpio, minimalista, jerarquía, navegación y estados. |
| `07-MOTOR-COMBINATORIO-Y-DATOS.md` | Generación de propuestas, filtros, calidad, diversidad y persistencia. |
| `08-PLAN-DE-IMPLEMENTACION-Y-PRUEBAS.md` | Fases de desarrollo, criterios de aceptación y batería de pruebas. |
| `09-EJEMPLOS-DE-SESIONES.md` | Ejemplos completos de conversaciones y recomendaciones. |

## Principios no negociables

1. **No perder opciones:** simplificar la presentación nunca significa eliminar controles o capacidades. Las opciones avanzadas deben estar disponibles en el nivel adecuado, mediante secciones desplegables, detalles contextuales y accesos progresivos.
2. **No saturar:** mostrar primero lo importante; revelar el detalle cuando el usuario lo pide.
3. **No inventar datos:** el asesor distingue entre información conocida, inferencia y dato no disponible.
4. **No fingir efectos:** cada propuesta declara qué parámetros modifica y qué efecto real tiene actualmente en el motor.
5. **No aplicar cambios silenciosamente:** toda modificación relevante se previsualiza y requiere confirmación.
6. **No repetir recomendaciones:** las propuestas vistas, descartadas, aplicadas o pospuestas tienen estados diferenciados.
7. **No convertirlo en Football Manager:** profundidad táctica sí; microgestión interminable y lenguaje innecesariamente técnico, no.
8. **La plantilla manda:** las propuestas deben partir de los jugadores disponibles, sus atributos, posiciones, energía y características.
9. **La táctica tiene coste:** presión, recorridos, amplitud y responsabilidades deben tener contrapartidas físicas o estructurales.
10. **La pizarra y el partido deben coincidir:** lo que se dibuja debe corresponder con el modelo que recibe el motor, o quedar claramente identificado como visualización/ensayo.

## Orden recomendado de lectura

Leer primero la auditoría; después las mejoras y el motor; luego las capacidades y conversación; finalmente la interfaz, el motor combinatorio y el plan de implementación.

## Alcance

Se mantiene la arquitectura existente descrita en la auditoría: `public/tacpro.html` como pantalla táctica, `public/js/app.js` como puente y persistencia hacia el manager, y `public/js/league.js` como consumidor del informe táctico del partido. Los nombres y estructuras finales deben verificarse contra el código vigente antes de programar.
