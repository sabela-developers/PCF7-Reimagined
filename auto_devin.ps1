# Ejecutar en la raiz del juego. Cada vuelta es una sesion nueva de Devin.
# Para parar: crea un archivo STOP o pulsa Ctrl+C.
git switch factory 2>$null
if ($LASTEXITCODE -ne 0) { git switch -c factory }
if ($LASTEXITCODE -ne 0) { exit 1 }
New-Item -ItemType Directory -Force logs | Out-Null

while (-not (Test-Path STOP)) {
    if (Test-Path docs\factory\CICLO.md) {
        $tarea = "Lee docs/factory/CICLO.md y docs/factory/RELEVO.md y ejecuta un ciclo."
    } else {
        $tarea = "Lee prompt-devin.md y haz lo que dice. Si ya hay trabajo de preparacion a medias, continualo."
    }
    $log = "logs\$(Get-Date -Format 'yyyyMMdd-HHmmss').log"
    devin -p $tarea --permission-mode dangerous *>&1 | Tee-Object $log

    # Error (cuota agotada, red...): esperar y reintentar
    if ($LASTEXITCODE -ne 0) { Start-Sleep -Seconds 900 } else { Start-Sleep -Seconds 30 }
}
