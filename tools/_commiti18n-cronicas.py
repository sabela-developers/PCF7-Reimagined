# -*- coding: utf-8 -*-
# Construye en memoria la versión de i18n.js SOLO con mi lote (HEAD + las 3
# filas de crónicas/competición de la tanda de zonas menores), la escribe como
# blob en el object store y la indexa sin tocar el working tree (cero ventana
# de carrera con la sesión paralela). Las 17 filas del bloque paralelo de
# pizarra quedan en el working tree como estaban — no son mías y no entran en
# mi commit. Patrón idéntico al de tools/_commiti18n-fases.py (noche XI).
import subprocess, sys, io, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

head = subprocess.run(['git', 'show', 'HEAD:public/js/i18n.js'], capture_output=True).stdout.decode('utf8')
cur = open('public/js/i18n.js', encoding='utf8').read()

# extraer mis 3 filas exactas del working tree
def extrae(clave_regex, fuente):
    m = re.search(r'    "' + clave_regex + r'": \[[^\n]+\],\n', fuente)
    return m.group(0) if m else None

roja_wt = extrae(r'¡Tarjeta roja para \{p\}!', cur)
seg_wt = extrae(r'Segunda amarilla para \{p\}: ¡expulsado!', cur)
champ_wt = extrae(r'Champions', cur)
if not (roja_wt and seg_wt and champ_wt):
    print('no se encuentran mis 3 filas en el working tree'); sys.exit(1)

# anclas en HEAD (comprometidas, fuera del bloque paralelo)
anchor_tarj_m = re.search(r'    "Tarjeta amarilla para \{p\}": \[[^\n]+\],\n', head)
anchor_uefa_m = re.search(r'    "UEFA": \[[^\n]+\],\n', head)
if not anchor_tarj_m or not anchor_uefa_m:
    print('anclas no encontradas en HEAD'); sys.exit(1)

out = head.replace(anchor_tarj_m.group(0), anchor_tarj_m.group(0) + roja_wt + seg_wt, 1)
out = out.replace(anchor_uefa_m.group(0), anchor_uefa_m.group(0) + champ_wt, 1)
if out == head:
    print('el reemplazo no hizo nada'); sys.exit(1)

# verificación: el resultado NO debe contener el bloque paralelo
if 'Pizarra y simulador 2D de jugada' in out:
    print('ERROR: la versión sintética contiene el bloque paralelo'); sys.exit(1)
for clave in ['¡Tarjeta roja para {p}!', 'Segunda amarilla para {p}: ¡expulsado!', 'Champions']:
    # contar FILAS (clave al inicio de línea), no la cadena: las traducciones
    # de «Champions» en it/fr/de son la propia palabra y contarían de más
    n = len(re.findall(r'^    "' + re.escape(clave) + r'": \[', out, flags=re.M))
    if n != 1:
        print(f'conteo inesperado de filas de «{clave}» en la versión sintética: {n}'); sys.exit(1)

p = subprocess.run(['git', 'hash-object', '-w', '--stdin'], input=out.encode('utf8'), capture_output=True)
if p.returncode != 0:
    print('hash-object falló:', p.stderr.decode('utf8', 'replace')); sys.exit(1)
sha = p.stdout.decode().strip()
p2 = subprocess.run(['git', 'update-index', '--cacheinfo', '100644,' + sha + ',public/js/i18n.js'], capture_output=True)
if p2.returncode != 0:
    print('update-index falló:', p2.stderr.decode('utf8', 'replace')); sys.exit(1)
print('indexado blob', sha[:12], 'con mis 3 filas de crónica/competición; working tree intacto (bloque paralelo fuera)')
