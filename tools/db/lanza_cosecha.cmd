@echo off
rem Relanzador de la cosecha de medios (jugadores en 4 shards + escudos)
rem mas el vigilante de republicacion (republica_media.py: copia lo cosechado
rem a public/media cada 30 min, incremental e idempotente).
rem Reanudable por diseno: harvest_media.py omite lo ya descargado, asi que
rem se puede ejecutar tras cortes sin duplicar trabajo. Los procesos quedan
rem desacoplados de la consola que lanza (patron start /min del proyecto).
rem OJO: no arrancar si ya hay shards vivos (duplicar la cosecha dispara el
rem estrangulamiento de Wikimedia). Comprobar con check_procs.ps1 o mirando
rem si los logs harvest_shard*.log / escudos_png.log avanzan.
rem Uso: doble clic o "cmd /c tools\db\lanza_cosecha.cmd" — vuelve al instante.
cd /d "C:\Proyectos personales\PCF7-Reimagined"
set PY=C:\Users\jquin\AppData\Local\Programs\Python\Python311\python.exe
start "shard0" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --shard=0/4 1>>tools\db\harvest_shard0.log 2>&1"
start "shard1" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --shard=1/4 1>>tools\db\harvest_shard1.log 2>&1"
start "shard2" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --shard=2/4 1>>tools\db\harvest_shard2.log 2>&1"
start "shard3" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --shard=3/4 1>>tools\db\harvest_shard3.log 2>&1"
start "escudos" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --solo=escudos 1>>artifacts\media\escudos_png.log 2>&1"
start "republica" /min cmd /c "%PY% -X utf8 -u tools/db/republica_media.py 1>>artifacts\media\republica.log 2>&1"
