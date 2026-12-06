@echo off
rem Cadena completa de regeneracion de datos (medias FIFA/FC via SoFIFA).
rem Requisito previo: artifacts/sofifa/male_players_legacy.csv
rem (descarga exacta en tools/db/SOFIFA_FUENTE.md; si falta, todo cae
rem en la heuristica pero la cadena funciona igual).
cd /d "C:\Proyectos personales\PCF7-Reimagined"
rem export_positions llena la cache de CSVs de football-data la primera vez
rem (5-10 min de descarga educada); despues solo lectura local.
python tools/db/export_positions.py > tools/db/regen_calib.log 2>&1
python tools/db/youth_intake.py >> tools/db/regen_calib.log 2>&1
python tools/db/generate_attributes.py >> tools/db/regen_calib.log 2>&1
python tools/db/export_all.py >> tools/db/regen_calib.log 2>&1
python tools/db/export_game.py >> tools/db/regen_calib.log 2>&1
echo FIN >> tools/db/regen_calib.log
