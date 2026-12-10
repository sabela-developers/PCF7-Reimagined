# -*- coding: utf-8 -*-
# Swap temporal y REVERSIBLE de los ficheros WIP del usuario (reescritura de
# la pizarra/simulador que está en curso en el working tree, NO comiteada) a
# sus versiones HEAD, para aislar la batería de regresiones de una tanda
# ajena. Protocolo:
#   store   — copia byte-exacta de los 3 ficheros a %TEMP%/pcf7-wip-backup
#             con sus hashes SHA256 y deja las versiones HEAD en su sitio.
#   restore — SOLO restaura si el fichero actual sigue siendo byte-idéntico
#             a la versión HEAD que se colocó (nadie lo tocó durante la
#             batería). Si cambió, NO lo pisa: lo deja y avisa (el escritor
#             paralelo habrá escrito encima y su contenido es más nuevo).
# Tras restaurar verifica que el hash final coincide con el backup original.
import sys, os, json, hashlib, subprocess, shutil, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

FILES = ['public/js/tacsim.js', 'public/js/app.js', 'public/css/styles.css']
BAK = os.path.join(os.environ.get('TEMP', '.'), 'pcf7-wip-backup')

def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()

mode = sys.argv[1] if len(sys.argv) > 1 else ''
if mode == 'store':
    os.makedirs(BAK, exist_ok=True)
    meta = {}
    for f in FILES:
        dst = os.path.join(BAK, f.replace('/', '__'))
        shutil.copyfile(f, dst)
        meta[f] = {'backup': sha(dst)}
    # colocar versiones HEAD
    for f in FILES:
        blob = subprocess.run(['git', 'show', 'HEAD:' + f], capture_output=True).stdout
        if not blob:
            print('FALLO: git show no devolvió', f); sys.exit(1)
        with open(f, 'wb') as out:
            out.write(blob)
        meta[f]['head'] = sha(f)
    with open(os.path.join(BAK, 'meta.json'), 'w', encoding='utf8') as fh:
        json.dump(meta, fh, indent=1)
    print('STORE ok: backups byte-exactos en', BAK)
    for f in FILES:
        print(' ', f, 'wip=', meta[f]['backup'][:12], 'head=', meta[f]['head'][:12])
elif mode == 'restore':
    meta = json.load(open(os.path.join(BAK, 'meta.json'), encoding='utf8'))
    problemas = []
    for f in FILES:
        now = sha(f)
        if now != meta[f]['head']:
            problemas.append(f + ' CAMBIÓ durante la batería — NO se pisa (alguien escribió encima)')
            continue
        src = os.path.join(BAK, f.replace('/', '__'))
        shutil.copyfile(src, f)
        if sha(f) != meta[f]['backup']:
            problemas.append(f + ' restaurado pero el hash no coincide (imposible): revisar')
        else:
            print('restaurado byte-exacto:', f)
    if problemas:
        print('PROBLEMAS:')
        for p in problemas:
            print(' !!', p)
        sys.exit(1)
    print('RESTORE ok: los 3 ficheros WIP del usuario están de vuelta byte-exactos')
else:
    print('uso: python tools/_swap-wip.py store|restore')
    sys.exit(1)
