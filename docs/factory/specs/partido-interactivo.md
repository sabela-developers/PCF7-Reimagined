# SPEC — Partido interactivo (jugable con teclado) + su configuración

Depende de: partido visual V1-V3 (F-21→F-23, visor 2D sobre los eventos
del sim). Referencia PCF5: el partido podía jugarse en modo interactivo
con el teclado, y existía una pantalla de configuración del partido con
REDEFINICIÓN DE TECLAS. El usuario echó en falta ambas cosas
(2026-12-28, sesión 41): «no encontré el partido interactivo, pantalla
de configuración de partido interactivo como la redefinición de teclas
etc». Esta spec responde a esa orden — no hay decisión pendiente.

## Reglas

1. **Pantalla de configuración del partido** (PI-1):
   - Accesible desde Opciones y desde la previa de cada partido.
   - Modo por defecto del usuario: resultado rápido / crónica / visual /
     interactivo. Velocidad por defecto. Comentarios sí/no.
   - **Redefinición de teclas**: tabla acción → tecla con captura al
     pulsar («pulsa una tecla…»), conflicto detectado y avisado,
     restaurar defectos. Acciones mínimas: arriba/abajo/izquierda/
     derecha, pase, tiro, regate/rápido, cambio de jugador, pausa.
   - Persistencia en el save (`S.mcfg.keys`/`S.mcfg.mode`…) con
     migración cero y defectos razonables (cursores + Z/X/C/Espacio/P).
2. **Modo interactivo** (PI-2):
   - Sobre el visor 2D: el usuario controla al jugador de su equipo más
     cercano al balón (cambio manual con su tecla), arcade simple estilo
     PCF5 — sin física de simulación seria: movimiento, pase a compañero
     en dirección, tiro con potencia por tiempo de pulsación.
   - El resto de jugadores los mueve la lógica del sim/formación; el
     rival lo controla la IA con la misma nitidez.
   - Pausa para cambios/táctica como en el modo visual.
3. **Integración** (PI-3): el resultado del partido interactivo es el
   resultado oficial de la jornada (mismos hooks que simMatch:
   estadísticas, lesiones, sanciones, moral, prensa). Nada de partidos
   «de mentira»: si se juega, cuenta.
4. **Visual primero** (ESTILO §0.1): la pantalla de configuración es
   visual — diagrama del teclado/campo, no un formulario de texto.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Preparador físico | medio→alto | Los jugadores controlados por IA aguantan mejor el ritmo en tramo final. |
| Segundo / asesor | bajo→alto | Sugerencias en pausa con evidencia del tramo jugado. |

## Criterios

- Harness `smoke-partido-interactivo.mjs`: configuración persiste tras
  save/load, redefinición de teclas con conflicto detectado y restaurar
  defectos, el modo interactivo arranca/pausa/termina y su resultado
  entra en la clasificación y estadísticas como uno simulado.
