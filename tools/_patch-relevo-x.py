# -*- coding: utf-8 -*-
# Inserta la sección de la sesión noche X al principio de
# docs/PENDIENTE-PANTALLAS.md y actualiza la línea de título.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

path = 'docs/PENDIENTE-PANTALLAS.md'
src = open(path, encoding='utf8').read()
lineas = src.split('\n')
assert lineas[0].startswith('# Relevo:'), 'primera línea inesperada'
assert lineas[2].startswith('## Sesion 2026-12-10 (linea empleados, noche IX)'), 'la sesión tope no es la noche IX: ' + lineas[2][:80]

titulo = '# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10 noche X — mini-lote i18n FORMATION_INFO cerrado; OJO: reescritura paralela de la pizarra en curso SIN COMMITEAR en el working tree)'

seccion = '''
## Sesion 2026-12-10 (linea i18n, noche X): mini-lote FORMATION_INFO (zona alineación) CERRADO end-to-end — y ALERTA de reescritura paralela de la pizarra en el working tree

- TANDA: las 12 descripciones de sistemas tácticos de FORMATION_INFO
  (app.js) pasan por t() con la frase española completa como clave y nunca
  tuvieron filas en T. Inventario honesto medido EN VIVO antes de tocar
  nada (tools/_probe-alineacion.mjs, probe de una pasada): la zona
  alineación acumulaba EXACTAMENTE esas 12 claves sin traducción en los 7
  idiomas y ninguna más — el resto de la pantalla (separadores, medias,
  convocatoria) ya venía cubierto de lotes anteriores. Sin homónimos ni
  reutilizos: frases completas únicas. T 1361→1373 (+12 filas, inseridor
  tools/_insert-i18n-alineacion.py).
- OJO ESTRUCTURAL descubierto al verificar: en las rejillas COMPACTAS de
  alineación y controles de táctica las descripciones se PINTAN pero quedan
  display:none por diseño (`.tac__controls .fmini__desc, .ali__systems
  .fmini__desc` en styles.css:1332) — mismo patrón que las .db-band del
  museo: las claves se resuelven al pintar y fallback=0 las cubre, pero el
  positivo visible NO sirve ahí. Su hogar visible es el modal de «Tácticas
  predefinidas» (data-action="tac-presets" desde la pizarra): ahí se ven
  las 12 traducidas. El harness mide las dos cosas en su sitio.
- VERIFICACIÓN end-to-end, TODO en verde: smoke-i18n-alineacion.mjs NUEVO
  (inventario 12/12 resuelto en los 7 idiomas; recorrido it/fr/de con
  fallback=0 y overflowX=0 en alineación, 12 descripciones pintadas en la
  rejilla y ninguna en español, modal de predefinidas con las 12 visibles y
  traducidas + nota + botón) + regresiones: smoke-i18n-tactica,
  smoke-i18n-competiciones, smoke-i18n-museo, smoke-i18n-economia,
  smoke-i18n-staff, smoke-tactica (0 errores/0 fallos), smoke-retro (0
  errores), npm test 18/18, npm run build.
- CÓMO SE VERIFICÓ (protocolo nuevo, importante): la batería NO se corrió
  sobre el working tree tal cual, porque hay una reescritura paralela en
  curso (ver abajo) que contamina smoke-tactica y smoke-i18n-tactica. Se
  hizo con swap reversible aislado: tools/_swap-wip.py store|restore copia
  los 3 ficheros ajenos byte-exacto a %TEMP%/pcf7-wip-backup, deja las
  versiones HEAD, y al restaurar solo pisa si nadie escribió encima
  (verificación SHA256; si el fichero cambió durante la batería lo deja y
  avisa). Restore verificado byte-exacto. Además se dejó un aviso
  WIP-SWAP-EN-CURSO.txt en la raíz durante la ventana (ya retirado) por si
  la sesión paralela leía el árbol. El commit de i18n.js se hizo QUIRÚRGICO
  con git hash-object + update-index (tools/_commiti18n.py): entran solo
  mis 12 filas; las 17 filas i18n del lote paralelo quedan en el working
  tree sin commitear, como corresponde.

## ALERTA — reescritura paralela de la pizarra/simulador EN CURSO en el working tree (NO es de esta sesión, NO está comiteada)

- Durante ESTA sesión (20:23-20:43) aterrizó en el working tree una
  reescritura grande del simulador hecha por otra sesión/proceso del propio
  usuario (writes por tandas automatizadas que siguen las convenciones del
  proyecto, inseridor de i18n incluido):
  · public/js/tacsim.js — REESCRITO entero (796→1173 líneas): campo
    HORIZONTAL como el «Mánager Táctico 98» de Descargas, pizarra
    interactiva con arrastre de chapas por fase (con/sin balón), flechas
    de desmarque/diagonal/repliegue/marcaje tirando desde la chapa, línea
    de presión movible, y lo dibujado SE GUARDA en tactics.advanced
    (runs/marking/positions) — es el mismo dibujo que gobierna el partido.
  · public/js/app.js (+51/-10) — barra de modo sim/pizarra, fases,
    herramientas y acciones tsim-mode/tsim-phase/tsim-tool nuevas.
  · public/css/styles.css (+17).
  · public/js/i18n.js del WORKING TREE lleva además +17 filas suyas
    («Mover», «Desmarque», «LÍNEA DE PRESIÓN», «Pizarra: con balón»…)
    insertadas a las 20:43, DESPUÉS de mi lote — conviven sin pisarse.
- Estado medido en vivo: el código PARSEA y arranca sin pageerrors; la
  feature parece funcional pero SIN commitear. Antes de que insertaran sus
  filas quedaban 15 claves sin traducir en la zona; tras su insert de las
  20:43 la deuda debería estar cubierta (no re-verificado: su feature es
  suya).
- CONSECUENCIA OBLIGADA para la próxima sesión:
  · NO commitear esos ficheros como propios ni incluirlos en tandas ajenas.
  · Si el usuario confirma que la reescritura quedó terminada y comiteada
    (por él o por su sesión), smoke-tactica.mjs verifica el diseño VIEJO
    (vertical, flechas por clic en attack/defense) y HABRÁ QUE REESCRIBIRLO
    para el nuevo contrato (pizarra arrastrable horizontal + simulador).
    smoke-i18n-tactica también necesitará inventario nuevo del bloque de
    pizarra (las claves nuevas no están en la sección acotada del harness).
  · Si el usuario NO sabe nada de esto: avisarle — tiene una reescritura
    funcional sin commitear en el árbol y convendría que la revise/grabe.
- El backup byte-exacto de su trabajo sigue en %TEMP%/pcf7-wip-backup por
  si hiciera falta (no borrar esta nota hasta que esté comiteado).

## Siguiente (orden de candidatos, tras noche X)

  a) PRIORIDAD ABSOLUTA sigue siendo cualquier reporte del usuario sobre
     el simulador/pizarra/scouting/lectura de potencial. Y ahora además:
     saber qué pasa con la reescritura paralela (¿la commitea él? ¿la
     termina su sesión?). Si queda comiteada, toca rehacer smoke-tactica
     y el bloque i18n de pizarra contra el NUEVO contrato (es trabajo de
     adaptación de harnesses, no de feature).
  b) EMPLEADOS — la spec física del juvenil (joyas_fisicas) sigue sin
     efecto: candidata natural a mini-tanda futura (joyas de atletismo en
     cantera/mercado joven). Diseño primero en EMPLEADOS-PLAN.md si se
     retoma.
  c) Mini-lotes i18n que quedan por zonas menores: seguir el patrón de
     probe honesto en vivo → insertador → harness de zona. El detector
     tools/_dead-i18n.mjs da las claves usadas sin fila (ojo: ahora mismo
     las 17 de la pizarra nueva salen como deuda hasta que su lote
     commitee).
  d) analista_mercado sigue BLOQUEADO (exige mercado de libres que no
     existe). ENTRE-TEMPORADAS sigue PROHIBIDO (sin respuesta a las 4
     preguntas de docs/ENTRE-TEMPORADAS.md).
- RUIDO CONOCIDO QUE SIGUE SIN SER TUYO (no incluir en commits):
  tools/db/harvest_shard*.log, harvest_escudos*.log, harvest_final_*.log,
  fasttrack_escudos.py, relaunch_all.bat, tools/_probe-*.mjs/.py,
  tools/vite*.log. Los _patch-*/_insert-*/_commit*/_swap-* de flujo SÍ se
  commitean como documentación.
'''

out = '\n'.join([titulo, seccion.strip('\n')] + lineas[1:])
# reconstruir: título, sección nueva, luego desde la línea 1 original en adelante
out = titulo + '\n\n' + seccion.strip('\n') + '\n\n' + '\n'.join(lineas[1:])
open(path, 'w', encoding='utf8').write(out)
print('relevo actualizado: noche X insertada')
