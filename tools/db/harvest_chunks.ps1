# Tandas cortas con timeout DURO: cada python vive como mucho 240s; si se
# congela se mata y la siguiente tanda arranca limpia. Reanudable: el
# harvester salta lo ya descargado. Beacon en chunk.beacon para seguimiento.
Set-Location "C:\Proyectos personales\PCF7-Reimagined"
Add-Content tools\db\chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] arranque driver"
for ($i = 1; $i -le 130; $i++) {
  Set-Content tools\db\chunk.beacon "tanda $i $((Get-Date).ToString('HH:mm:ss'))"
  $p = Start-Process python -ArgumentList '-X','utf8','tools\db\harvest_media.py','--limite','250' -PassThru -WindowStyle Hidden -RedirectStandardOutput tools\db\chunk_out.log -RedirectStandardError tools\db\chunk_err.log
  $ok = Wait-Process -Id $p.Id -Timeout 240 -ErrorAction SilentlyContinue
  if (-not $ok -or (Get-Process -Id $p.Id -ErrorAction SilentlyContinue)) {
    Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    Add-Content tools\db\chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] tanda $i matada por timeout"
  }
  $n = (Get-ChildItem artifacts\media\jugadores -ErrorAction SilentlyContinue).Count
  Add-Content tools\db\chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] tanda $i fin: $n fotos"
  Start-Sleep -Seconds 2
}
Add-Content tools\db\chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] driver terminado"
