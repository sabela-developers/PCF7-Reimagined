# -*- coding: utf-8 -*-
# Construye en memoria la versión de i18n.js SOLO con mi lote (HEAD + 12
# filas FORMATION_INFO), la escribe como blob en el object store y la
# indexa sin tocar el working tree (cero ventana de carrera con la sesión
# paralela). Las 17 filas del lote paralelo de pizarra quedan en el working
# tree como estaban — no son mías y no entran en mi commit.
import subprocess, sys, io, json
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

head = subprocess.run(['git', 'show', 'HEAD:public/js/i18n.js'], capture_output=True).stdout.decode('utf8')
cur = open('public/js/i18n.js', encoding='utf8').read()

# extraer mi bloque exacto del working tree (comment + 12 filas) tal cual quedó
import re
m = re.search(r'(    // ----- Alineación: descripciones de los 12 sistemas \(FORMATION_INFO\) -----\n(?:    ".*\n)+)', cur)
if not m:
    print('no se encuentra mi bloque en el working tree'); sys.exit(1)
bloque = m.group(1)
nfilas = len(re.findall(r'^    "', bloque, re.M))
if nfilas != 12:
    print('mi bloque no tiene 12 filas, tiene', nfilas); sys.exit(1)

anchor = '\n  };\n  /* eslint-enable max-len */'
if anchor not in head:
    print('ancla no encontrada en HEAD'); sys.exit(1)
out = head.replace(anchor, '\n' + bloque + anchor, 1)

p = subprocess.run(['git', 'hash-object', '-w', '--stdin'], input=out.encode('utf8'), capture_output=True)
if p.returncode != 0:
    print('hash-object falló:', p.stderr.decode('utf8', 'replace')); sys.exit(1)
sha = p.stdout.decode().strip()
p2 = subprocess.run(['git', 'update-index', '--cacheinfo', '100644,' + sha + ',public/js/i18n.js'], capture_output=True)
if p2.returncode != 0:
    print('update-index falló:', p2.stderr.decode('utf8', 'replace')); sys.exit(1)
print('indexado blob', sha[:12], 'con', nfilas, 'filas mías; working tree intacto')
