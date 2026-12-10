# -*- coding: utf-8 -*-
# Construye en memoria la versión de i18n.js SOLO con mis filas de la tanda
# noche XIII (HEAD + la fila del homónimo «Final::ronda» + las 38 filas de
# países de la bolsa europea), la escribe como blob en el object store y la
# indexa sin tocar el working tree (cero ventana de carrera con la sesión
# paralela). Las 17 filas del bloque paralelo de pizarra quedan en el working
# tree como estaban — no son mías y no entran en mi commit. Patrón idéntico
# al de tools/_commiti18n-cronicas.py (noche XII).
import subprocess, sys, io, re
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

PAISES = ['Albania', 'Armenia', 'Austria', 'Azerbaiyán', 'Bélgica', 'Bulgaria', 'Bosnia', 'Bielorrusia',
          'Chipre', 'Chequia', 'Dinamarca', 'Gales', 'Irlanda del Norte', 'España', 'Estonia', 'Finlandia',
          'Georgia', 'Grecia', 'Croacia', 'Hungría', 'Irlanda', 'Israel', 'Kazajistán', 'Lituania',
          'Luxemburgo', 'Letonia', 'Moldavia', 'Macedonia', 'Países Bajos', 'Noruega', 'Portugal',
          'Rumanía', 'Rusia', 'Serbia', 'Eslovaquia', 'Eslovenia', 'Suecia', 'Ucrania']

head = subprocess.run(['git', 'show', 'HEAD:public/js/i18n.js'], capture_output=True).stdout.decode('utf8')
cur = open('public/js/i18n.js', encoding='utf8').read()

def extrae(clave, fuente):
    m = re.search(r'    "' + re.escape(clave) + r'": \[[^\n]+\],\n', fuente)
    return m.group(0) if m else None

# extraer mis filas exactas del working tree
fila_final = extrae('Final::ronda', cur)
if not fila_final:
    print('no se encuentra la fila «Final::ronda» en el working tree'); sys.exit(1)
filas_paises = []
for p in PAISES:
    f = extrae(p, cur)
    if not f:
        print(f'no se encuentra la fila «{p}» en el working tree'); sys.exit(1)
    filas_paises.append(f)

# anclas comprometidas en HEAD (fuera del bloque paralelo)
anchor_final_m = re.search(r'    "Final": \[[^\n]+\],\n', head)
anchor_italia_m = re.search(r'    "Italia": \[[^\n]+\],\n', head)
if not anchor_final_m or not anchor_italia_m:
    print('anclas no encontradas en HEAD'); sys.exit(1)
if 'Final::ronda' in head or '"Rusia":' in head:
    print('HEAD ya contiene las filas — nada que subir'); sys.exit(1)

out = head.replace(anchor_final_m.group(0), anchor_final_m.group(0) + fila_final, 1)
out = out.replace(anchor_italia_m.group(0), anchor_italia_m.group(0) + ''.join(filas_paises), 1)
if out == head:
    print('el reemplazo no hizo nada'); sys.exit(1)

# verificación: el resultado NO debe contener el bloque paralelo
if 'Pizarra y simulador 2D de jugada' in out:
    print('ERROR: la versión sintética contiene el bloque paralelo'); sys.exit(1)
for clave in ['Final::ronda'] + PAISES:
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
print('indexado blob', sha[:12], 'con mi fila «Final::ronda» +', len(filas_paises), 'filas de países; working tree intacto (bloque paralelo fuera)')
