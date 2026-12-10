# -*- coding: utf-8 -*-
# Actualiza la cabecera del relevo con la sesión noche XI (adaptación de
# harnesses al nuevo contrato de la pizarra + reparación deuda i18n de fases).
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

path = 'docs/PENDIENTE-PANTALLAS.md'
src = open(path, encoding='utf8').read()

vieja_cabecera = src.split('\n')[0]
nueva_cabecera = '# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10 noche XI — harnesses adaptados al NUEVO contrato de la pizarra; la reescritura paralela sigue SIN COMMITEAR en el working tree, sesión paralela inactiva)'
src = src.replace(vieja_cabecera, nueva_cabecera, 1)

bloque = '''## Sesion 2026-12-10 (linea verificación, noche XI): harnesses adaptados al NUEVO contrato de la pizarra, CERRADO end-to-end — la reescritura paralela sigue sin commitear

- CONTEXTO al abrir: la reescritura paralela de la pizarra (tacsim.js
  entero + app.js + styles.css + 17 filas i18n) seguía en el working tree
  sin commitear. La sesión paralela ya NO corría como proceso (sin writes
  desde las 20:48; el único devin vivo era el de esta sesión; el vite de
  5196 lo levantó ella a las 20:26). Como no se podía preguntar al usuario,
  NO se tocaron sus ficheros — la tanda fue de ADAPTACIÓN DE HARNESSES,
  territorio propio (tools/visual/), que es además la deuda técnica que el
  relevo noche X marcaba para cuando la pizarra entrase: los harnesses
  miden el working tree, y el working tree YA es la pizarra nueva.
- PROBE PRIMERO (regla del relevo): tools/_probe-tsim-nuevo.mjs midió en
  vivo el contrato nuevo antes de escribir una sola expectativa:
  · la pestaña simulación arranca en modo PIZARRA (board): reloj a 0 y
    congelado, barra de fases/herramientas visible, simbar y registro
    ocultos, el botón visible es «Simular la jugada»; el saque inicial ya
    está en el log del estado aunque no se pinte.
  · arrastre de chapa con la herramienta mover → simpos.attack[slot] en
    horizontal normalizado 0-1 (x = dirección de ataque).
  · flecha de desmarque tirando desde la chapa → simarrows.attack[slot]
    {type:'run',toX,toY} Y vuelco a runs.attack[slot] en unidades de campo
    vertical (el modelo que gobierna el partido: dy -12 hacia adelante);
    el registro anota «Desmarque de X dibujado en la pizarra.».
  · línea de presión arrastrable solo en fase sin balón: escribe av.line
    entero 0..3 (0.26 + line*0.13 en horizontal).
  · marcaje al hombre: se tira desde la chapa hasta un rival FANTASMA;
    escribe marking[slot]=2 y simarrows.defense[slot]{type:'mark',oppIdx}.
  · al simular: intercambio de visibilidades (simbar/boardbar/botones de
    modo), el reloj corre (~1.45 min/s a ×1), la chapa con flecha se
    desvía hasta 0.25 del base ejecutándola. El golpeo se mide en el
    espacio normalizado SIN padding del canvas (clientX/rect.width) — las
    posiciones de chapa se calculan replicando positions() del motor.
  · board.mode/phase/tool PERSISTEN entre remontajes del DOM mientras no
    cambie la firma formación+once+rival (lo resetea solo el cambio de
    sig) — importante para harnesses que reabren la pestaña.
- TANDA construida:
  · smoke-tactica.mjs REESCRITO en su sección de simulación: arranque en
    modo edición con reloj congelado, visibilidades de barras y botones,
    insignia «Pizarra: con balón», arrastre de chapa a simpos, flecha de
    desmarque a simarrows+runs, línea de presión 0→2, marcaje al hombre
    sobre rival fantasma, informe táctico movido por lo dibujado, cambio
    a modo sim con reloj vivo, pausa/×4/reinicio, fidelidad de la flecha
    de pizarra (desviación >0.05 normalizada), vuelta a pizarra que
    recongela, partido real y persistencia ampliada (simpos, simarrows,
    line y los marking de ambos caminos). Las secciones de las otras
    cinco pestañas quedan intactas — su contrato no cambió.
  · smoke-i18n-tactica.mjs ampliado: inventario de DOS bloques acotados
    (táctica clásica 94 claves + «Pizarra y simulador 2D de jugada» 17,
    suelo 70/15) y positivos visibles nuevos en it/fr/de dentro de la
    pestaña simulación en modo edición (herramienta mover/marcaje, fase
    con balón, insignia de pizarra, botón de simular).
  · REPARACIÓN de la deuda i18n real de la feature paralela, medida en
    vivo con tools/_probe-i18n-pizarra.mjs: exactamente 2 claves caían a
    fallback en it/fr/de — los botones de fase «Con balón»/«Sin balón»,
    que el insert paralelo de las 20:43 no cubrió. Insertadas sus filas
    (tools/_insert-i18n-fases.py) reutilizando la forma exacta ya usada
    en las insignias («Con palla»/«Senza palla»…), ancladas junto a la
    fila «Con balón: despliegue y flechas» — comprometida en HEAD y fuera
    del bloque paralelo, para que el commit quirúrgico no arrastre trabajo
    ajeno y el futuro commit del usuario sea exactamente sus +19 líneas.
- VERIFICACIÓN end-to-end, TODO en verde: smoke-tactica.mjs reescrito
  (0 errores/0 fallos a la primera), smoke-i18n-tactica.mjs ampliado
  (inventario 94+17=111 claves resueltas en los 7 idiomas; recorrido
  it/fr/de fallback=0 overflowX=0 en pizarra/tiradores/las seis pestañas,
  con los positivos de pizarra 2D visibles), smoke-i18n-alineacion,
  smoke-retro (0 errores), npm test 18/18, npm run build.
- COMMIT QUIRÚRGICO otra vez (tools/_commiti18n-fases.py, mismo patrón
  hash-object/update-index de noche X): entran solo mis 2 filas de fase;
  las 17 filas del bloque paralelo quedan en el working tree sin commitear.
  Los harnesses reescritos y los scripts de flujo sí entran en el commit.

## ALERTA VIGENTE — la reescritura paralela sigue SIN COMMITEAR (noche XI)

- No ha cambiado de estado: tacsim.js/app.js/styles.css + las 17 filas
  i18n suyas siguen siendo modificaciones del working tree. La sesión
  paralela lleva inactiva desde las 20:48. El usuario NO ha dicho aún qué
  hacer con ella: si la valida, que la commitee (el diff será limpio: solo
  sus ficheros y su bloque i18n); los harnesses YA están adaptados a su
  contrato, así que en cuanto entre en HEAD la verificación queda verde
  sin trabajo adicional. Si la descarta, hay que revertir también mis
  adaptaciones de harness (están en un commit propio, fácil de revertir)
  — aunque la parte de i18n de fases («Con balón»/«Sin balón») es inocua
  en cualquier caso: son claves nuevas que no pisa nadie.
- El backup byte-exacto sigue en %TEMP%/pcf7-wip-backup.
- OJO para futuros harnesses: el vite del usuario es el 5194 (relanzado
  esta sesión); el 5196 de la sesión paralela sigue vivo sirviendo lo
  mismo (mismo directorio).

## Siguiente (orden de candidatos, tras noche XI)

  a) PRIORIDAD ABSOLUTA: cualquier reporte del usuario sobre la pizarra
     nueva/simulador/scouting/potencial. Y sigue pendiente saber qué pasa
     con la reescritura paralela (commitearla o descartarla) — es lo
     primero que hay que preguntar cuando el usuario esté disponible.
  b) EMPLEADOS — OJO: la spec física del juvenil (joyas_fisicas) no está
     «declarada sin efecto» como decía el relevo viejo: fue PODADA
     deliberadamente en F3.5 (comentario en staffdef.js:~165: el potencial
     es UN número por jugador, no hay dimensión física proyectable separada
     y subdividir el mercado añade complejidad sin cambiar decisiones).
     NO implementarla sin que el usuario reabra la decisión — contradice
     una poda documentada.
  c) Mini-lotes i18n de zonas menores: patrón probe honesto en vivo →
     insertador → harness de zona (tools/_dead-i18n.mjs informa). OJO:
     el i18n.js del working tree sigue contaminado con el bloque paralelo;
     cualquier lote nuevo exige el mismo commit quirúrgico (poco coste,
     patrón dominado) o esperar a que el usuario commitee la pizarra.
  d) analista_mercado sigue BLOQUEADO (exige mercado de libres que no
     existe). ENTRE-TEMPORADAS sigue PROHIBIDO (sin respuesta a las 4
     preguntas de docs/ENTRE-TEMPORADAS.md).

'''

marca = '## Sesion 2026-12-10 (linea i18n, noche X)'
if marca not in src:
    print('no se encuentra la marca de inserción'); sys.exit(1)
src = src.replace(marca, bloque + marca, 1)
open(path, 'w', encoding='utf8', newline='\n').write(src)
print('relevo actualizado con la sesión noche XI')
