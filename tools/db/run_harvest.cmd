@echo off
cd /d "C:\Proyectos personales\PCF7-Reimagined"
python -X utf8 tools/db/harvest_media.py > tools/db/harvest.log 2>&1
echo FIN >> tools/db/harvest.log
