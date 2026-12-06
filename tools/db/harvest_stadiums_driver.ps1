# Driver desacoplado de la cosecha de estadios (patron harvest_chunks.ps1):
# tandas cortas con timeout DURO — si una se congela por estrangulamiento de
# Wikimedia se mata y la siguiente arranca limpia. Reanudable por diseño
# (el harvester salta lo ya descargado y la cache negativa). Beacon para
# seguimiento en estadios.beacon.
Set-Location "C:\Proyectos personales\PCF7-Reimagined"
Add-Content tools\db\estadios_chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] arranque driver estadios"
for ($i = 1; $i -le 40; $i++) {
  Set-Content tools\db\estadios.beacon "tanda $i $((Get-Date).ToString('HH:mm:ss'))"
  $p = Start-Process python -ArgumentList '-X','utf8','tools\db\harvest_stadiums.py' -PassThru -WindowStyle Hidden -RedirectStandardOutput tools\db\estadios_out.log -RedirectStandardError tools\db\estadios_err.log
  $ok = Wait-Process -Id $p.Id -Timeout 420 -ErrorAction SilentlyContinue
  if (-not $ok -or (Get-Process -Id $p.Id -ErrorAction SilentlyContinue)) {
    Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    Add-Content tools\db\estadios_chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] tanda $i matada por timeout"
  }
  $n = (Get-ChildItem public\media\estadios\*.webp -ErrorAction SilentlyContinue).Count
  Add-Content tools\db\estadios_chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] tanda $i fin: $n fotos"
  if ($n -ge 1550) { break }
  Start-Sleep -Seconds 2
}
Add-Content tools\db\estadios_chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] driver terminado"
