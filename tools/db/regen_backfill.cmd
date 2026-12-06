@echo off
rem Regeneracion obligatoria tras el backfill de plantillas (ROADMAP):
rem generate_attributes -> export_all -> export_game. Las inyecciones de
rem youth/facts/clubfacts/coaches/rivals/positions van en la propia cadena.
cd /d "C:\Proyectos personales\PCF7-Reimagined"
echo INICIO %time% > tools\db\regen_backfill.log
python -X utf8 tools/db/generate_attributes.py >> tools/db/regen_backfill.log 2>&1
echo FIN_ATTRS %time% >> tools\db\regen_backfill.log
python -X utf8 tools/db/export_all.py >> tools/db/regen_backfill.log 2>&1
echo FIN_EXPORTALL %time% >> tools\db\regen_backfill.log
python -X utf8 tools/db/export_game.py >> tools/db/regen_backfill.log 2>&1
echo FIN %time% >> tools\db\regen_backfill.log
