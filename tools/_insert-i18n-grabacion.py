# -*- coding: utf-8 -*-
# Filas i18n de la GRABACIÓN REAL (ladrillo 2026-12-11): el aviso de salida
# solo se abre cuando hay progreso sin grabar y su frase honesta distingue
# partida grabada (lo avanzado desde la última grabación) de nunca grabada
# (la fila vieja «No hay ninguna partida grabada…» sigue viva). El botón de
# confirmar la salida pasa a llamarse «Salir sin grabar» — más claro sobre
# la consecuencia que el viejo «Volver al menú principal de todas formas»,
# que queda dormido en T a la espera de la limpieza aplazada de muertas.
# Decisiones de traducción:
#   · «progreso sin grabar» — it «progresso non salvato», fr «progression
#     non sauvegardée», de «ungespeicherter Fortschritt», pl «niezapisane
#     postępy», ru «несохранённый прогресс», ja «未保存の進行», zh «未保存的进度».
#   · el botón es la acción de salir SIN grabar a secas, imperativo de la
#     misma familia que «Grabar y salir» ya asentada en cada lengua.
# Una sola ejecución: verifica duplicados.
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

FILAS = [
    ('Hay progreso sin grabar desde la última grabación: si sales sin grabar, lo perderás.',
     ["C'è progresso non salvato dall'ultimo salvataggio: se esci senza salvare, lo perderai.",
      "Il y a de la progression non sauvegardée depuis la dernière sauvegarde : si tu quittes sans sauvegarder, tu la perdras.",
      "Es gibt ungespeicherten Fortschritt seit dem letzten Speichern: Wenn du ohne Speichern gehst, verlierst du ihn.",
      "Są niezapisane postępy od ostatniego zapisu: jeśli wyjdziesz bez zapisywania, stracisz je.",
      "С последнего сохранения есть несохранённый прогресс: если выйти без сохранения, он будет потерян.",
      "前回のセーブ以降に未保存の進行がある：保存せずに終了すると失われる。",
      "自上次保存以来有未保存的进度：如果不保存就退出，进度将丢失。"]),
    ('Salir sin grabar',
     ["Esci senza salvare", "Quitter sans sauvegarder", "Ohne Speichern beenden",
      "Wyjdź bez zapisywania", "Выйти без сохранения", "保存せずに終了", "不保存退出"]),
]
ANCLA = '    "Volver al menú principal de todas formas": ['

path = 'public/js/i18n.js'
src = open(path, encoding='utf8').read()

for clave, _ in FILAS:
    if f'"{clave}"' in src:
        print(f'la clave «{clave}» ya tiene fila — no se inserta nada')
        sys.exit(1)

ancla = None
for line in src.split('\n'):
    if line.startswith(ANCLA):
        ancla = line
        break
if not ancla:
    print('no se encuentra el ancla en el working tree')
    sys.exit(1)

nuevas = []
for clave, vals in FILAS:
    inner = ', '.join('"' + v.replace('"', '\\"') + '"' for v in vals)
    nuevas.append(f'    "{clave}": [{inner}],')

src = src.replace(ancla, ancla + '\n' + '\n'.join(nuevas), 1)
open(path, 'w', encoding='utf8', newline='').write(src)
print(f'insertadas {len(FILAS)} filas de grabación real tras «Volver al menú principal de todas formas»')
