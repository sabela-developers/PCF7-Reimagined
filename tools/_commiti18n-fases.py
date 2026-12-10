# -*- coding: utf-8 -*-
# Construye en memoria la versión de i18n.js SOLO con mi lote (HEAD + las 2
# filas de fase «Con balón»/«Sin balón»), la escribe como blob en el object
# store y la indexa sin tocar el working tree (cero ventana de carrera con
# la sesión paralela). Las 17 filas del bloque paralelo de pizarra quedan en
# el working tree como estaban — no son mías y no entran en mi commit.
# Patrón idéntico al documentado en tools/_commiti18n.py (noche X).
import subprocess, sys, io, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

head = subprocess.run(['git', 'show', 'HEAD:public/js/i18n.js'], capture_output=True).stdout.decode('utf8')
cur = open('public/js/i18n.js', encoding='utf8').read()

# extraer mis 2 filas exactas del working tree (las que van tras la insignia)
m = re.search(r'(    "Con balón": \[[^\n]+\],\n    "Sin balón": \[[^\n]+\],\n)', cur)
if not m:
    print('no se encuentran mis 2 filas en el working tree'); sys.exit(1)
bloque = m.group(1)

# ancla: la misma fila de insignia existe en HEAD (es del simulador original)
anchor_m = re.search(r'(    "Con balón: despliegue y flechas": \[[^\n]+\],\n)', head)
if not anchor_m:
    print('ancla no encontrada en HEAD'); sys.exit(1)
anchor = anchor_m.group(1)
out = head.replace(anchor, anchor + bloque, 1)
if out == head:
    print('el reemplazo no hizo nada'); sys.exit(1)
# verificación: el resultado NO debe contener el bloque paralelo
if 'Pizarra y simulador 2D de jugada' in out:
    print('ERROR: la versión sintética contiene el bloque paralelo'); sys.exit(1)
n = out.count('"Con balón":') + out.count('"Sin balón":')
if n != 2:
    print('conteo inesperado de mis claves en la versión sintética:', n); sys.exit(1)

p = subprocess.run(['git', 'hash-object', '-w', '--stdin'], input=out.encode('utf8'), capture_output=True)
if p.returncode != 0:
    print('hash-object falló:', p.stderr.decode('utf8', 'replace')); sys.exit(1)
sha = p.stdout.decode().strip()
p2 = subprocess.run(['git', 'update-index', '--cacheinfo', '100644,' + sha + ',public/js/i18n.js'], capture_output=True)
if p2.returncode != 0:
    print('update-index falló:', p2.stderr.decode('utf8', 'replace')); sys.exit(1)
print('indexado blob', sha[:12], 'con mis 2 filas de fase; working tree intacto (bloque paralelo fuera)')
