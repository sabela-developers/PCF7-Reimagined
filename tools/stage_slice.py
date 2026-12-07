# -*- coding: utf-8 -*-
"""Staging selectivo del slice de perfiles: versiones solo-con-mis-cambios
de styles.css y packboot.js (mezclados con la sesion paralela database.js).
Se stagea la version recortada y se restaura el arbol de trabajo intacto.
One-shot de sesion; no forma parte del pipeline."""
import subprocess
import sys


def strip_css(s):
    marker = '/* Personalización: bloques con sentido'
    i = s.find(marker)
    assert i > 0, 'marker css no encontrado'
    head = s[:i].rstrip() + '\n'
    return head


def strip_packboot(s):
    s = s.replace("      feedDB(pack, entry.season);\n      fedPacks[sel.season + '|' + sel.country + '|' + Number(sel.tier)] = true;\n", '')
    start = s.find('     PUENTE BASE DE DATOS')
    assert start > 0, 'inicio puente DB no encontrado'
    # retroceder al inicio del comentario de seccion (las dos lineas de guiones)
    start = s.rfind('  /*', 0, start)
    assert start > 0, 'comentario de seccion no encontrado'
    end = s.find('  return {', start)
    assert end > start, 'return no encontrado'
    s = s[:start] + s[end:]
    s = s.replace('    loadWorld, prepare, ensureLeague,\n    feedDB,\n    alias: aliasClub,',
                  '    loadWorld, prepare,\n    alias: aliasClub,')
    return s


ops = [
    ('public/css/styles.css', strip_css, '.ficha__head', ['.db-grid']),
    ('public/js/packboot.js', strip_packboot, 'alias: aliasClub', ['feedDB', 'ensureLeague']),
]

for path, fn, must, banned in ops:
    cur = open(path, encoding='utf-8').read()
    backup = cur
    stripped = fn(cur)
    assert stripped != cur, f'{path}: strip sin efecto'
    assert must in stripped, f'{path}: falta {must}'
    for b in banned:
        if path.endswith('.css') and b == '.db-grid':
            assert stripped.count(b) <= 1, f'{path}: .db-grid duplicado (tail ajeno)'
        else:
            assert b not in stripped, f'{path}: sigue presente {b}'
    open(path, 'w', encoding='utf-8').write(stripped)
    if path.endswith('.js'):
        r = subprocess.run(['node', '--check', path], capture_output=True, text=True)
        if r.returncode != 0:
            open(path, 'w', encoding='utf-8').write(backup)
            print(f'{path}: SINTAXIS ROTA tras strip, restaurado')
            print(r.stderr[:400])
            sys.exit(1)
    subprocess.run(['git', 'add', path], check=True)
    open(path, 'w', encoding='utf-8').write(backup)
    print(f'{path}: staged solo-mio, arbol restaurado')

print('OK')
