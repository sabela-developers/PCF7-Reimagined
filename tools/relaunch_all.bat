@echo off
cd /d "C:\Proyectos personales\PCF7-Reimagined"
set PY=C:\Users\jquin\AppData\Local\Programs\Python\Python311\python.exe
start "vite5196" /min cmd /c "npx vite --port 5196 --strictPort 1>>tools\vite5196.log 2>&1"
start "shard0" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --shard=0/4 1>>tools/db/harvest_shard0.log 2>&1"
start "shard1" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --shard=1/4 1>>tools/db/harvest_shard1.log 2>&1"
start "shard2" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --shard=2/4 1>>tools/db/harvest_shard2.log 2>&1"
start "shard3" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --shard=3/4 1>>tools/db/harvest_shard3.log 2>&1"
start "escudos" /min cmd /c "%PY% -X utf8 -u tools/db/harvest_media.py --solo=escudos 1>>artifacts/media/escudos_png.log 2>&1"
