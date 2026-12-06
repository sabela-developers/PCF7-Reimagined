# Driver desacoplado de la cosecha de entrenadores (mismo patron que
# harvest_stadiums_driver.ps1): tandas cortas con timeout DURO — si una se
# congela por estrangulamiento de Wikimedia se mata y la siguiente arranca
# limpia. Reanudable por diseño (el harvester salta lo ya descargado y la
# cache negativa). Beacon para seguimiento en coaches.beacon.
Set-Location "C:\Proyectos personales\PCF7-Reimagined"
Add-Content tools\db\coaches_chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] arranque driver entrenadores"
for ($i = 1; $i -le 30; $i++) {
  Set-Content tools\db\coaches.beacon "tanda $i $((Get-Date).ToString('HH:mm:ss'))"
  $p = Start-Process python -ArgumentList '-X','utf8','tools\db\harvest_coaches.py' -PassThru -WindowStyle Hidden -RedirectStandardOutput tools\db\coaches_out.log -RedirectStandardError tools\db\coaches_err.log
  $ok = Wait-Process -Id $p.Id -Timeout 420 -ErrorAction SilentlyContinue
  if (-not $ok -or (Get-Process -Id $p.Id -ErrorAction SilentlyContinue)) {
    Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    Add-Content tools\db\coaches_chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] tanda $i matada por timeout"
  }
  $n = (Get-ChildItem public\media\entrenadores\*.webp -ErrorAction SilentlyContinue).Count
  Add-Content tools\db\coaches_chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] tanda $i fin: $n fotos"
  if (Test-Path tools\db\coaches_out.log) {
    $fin = Select-String -Path tools\db\coaches_out.log -Pattern 'FIN: ' -SimpleMatch -ErrorAction SilentlyContinue
    # OJO 2026-12-07: un scan que cae en la ventana de una regen de packs
    # (export_all reescribe y export_game reinyecta entrenadores despues)
    # ve "0 entrenadores unicos" y "pendientes: 0" ARTIFICIALES — el driver
    # termino en falso una vez con 698 pendientes reales. Universo 0 es
    # siempre artefacto (los packs regenerados tienen entrenadores): no
    # vale como senal de cola agotada.
    $artefacto = Select-String -Path tools\db\coaches_out.log -Pattern '[entrenadores] 0 entrenadores' -SimpleMatch -ErrorAction SilentlyContinue
    if ($fin -and -not $artefacto -and -not (Select-String -Path tools\db\coaches_out.log -Pattern 'a procesar: [1-9]' -ErrorAction SilentlyContinue)) {
      Add-Content tools\db\coaches_chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] cola agotada, driver terminado"
      break
    }
  }
  if ($n -ge 1600) { break }
  Start-Sleep -Seconds 2
}
Add-Content tools\db\coaches_chunks.log "[$((Get-Date).ToString('HH:mm:ss'))] driver terminado"
