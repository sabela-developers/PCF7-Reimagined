﻿$ErrorActionPreference = 'Continue'
# =====================================================================
# PCF7-REIMAGINED — BUCLE AUTÓNOMO DE SESIONES DEVIN
# Adaptado de PCFutbol-preserve/auto_devin.ps1.
# Releva la sesión cuando el agente escribe .devin\next_prompt.txt.
# UTF-8 de punta a punta (sin esto el mojibake se propaga a los prompts).
# =====================================================================
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding  = [System.Text.Encoding]::UTF8
$OutputEncoding           = [System.Text.Encoding]::UTF8
$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repoRoot

$handoffDir     = ".devin"
$promptFile     = "$handoffDir\next_prompt.txt"
$currentRunFile = "$handoffDir\current_run.txt"
$completedFile  = "$handoffDir\COMPLETADO.txt"
$logFile        = "$handoffDir\loop.log"

if (-not (Test-Path $handoffDir)) {
    New-Item -ItemType Directory -Force -Path $handoffDir | Out-Null
}

function Log-Msg($msg, $color = "White") {
    $ts = Get-Date -Format 'HH:mm:ss'
    Write-Host "[$ts] $msg" -ForegroundColor $color
    "[$ts] $msg" | Out-File -FilePath $logFile -Append -Encoding utf8
}

Log-Msg "=== PCF7: BUCLE AUTÓNOMO (sesiones limpias relevadas) ===" "Green"

while ($true) {
    if (Test-Path $completedFile) {
        Log-Msg "[COMPLETADO]: COMPLETADO.txt detectado. Finalizando." "Green"
        break
    }

    if ((Test-Path $promptFile) -and (-not [string]::IsNullOrWhiteSpace((Get-Content $promptFile -Raw -Encoding UTF8)))) {
        $rawTask = (Get-Content $promptFile -Raw -Encoding UTF8).Trim()
        Remove-Item $promptFile -Force -ErrorAction SilentlyContinue
        $baseTask = "CONTINÚA EL PLAN SIN PEDIR CONFIRMACIÓN:`n$rawTask"
    } else {
        $baseTask = @"
CONTINÚA EL PLAN SIN PEDIR CONFIRMACIÓN: Lee AGENTS.md y el historial de commits reciente
para recuperar el contexto. El proyecto es PCF7-Reimagined: el motor de referencia en public/
es el frontend del juego, alimentado con datos reales vía packboot.js (ver docs y commits).
Bloques pendientes en orden acordado con el usuario:
1. Composición panorámica integrada (launcher primero como prueba de concepto: contenido
   fluido que usa el ancho real sin deformar; nada de estadio de relleno como parche).
2. Mundo vivo: HECHO el filial con debutantes reales (ventana FILIAL en el desk,
   juveniles reales pre-debut, subida al primer equipo jugable). Pendiente: regla de
   oro (juvenil fichado no aparece en su club histórico), entre-temporadas con
   potencial y retiradas históricas.
3. PRIORIDAD ALTA: medias reales FIFA/FC via SoFIFA (spec completa en docs/ROADMAP.md,
   seccion "Spec: medias reales FIFA/FC"). Sustituye la calibracion heuristica: datasets
   de Kaggle ya scrapeados, overall/potencial/atributos reales por temporada.
4. Harvester de imágenes webp (fotos jugadores, escudos) + perfiles redactados desde hechos.
5. Deudas pequeñas: i18n de las etiquetas de grupo de personalización.
Toma el siguiente item pendiente, impleméntalo y verifícalo end-to-end.
"@
    }

    $prompt = @"
$baseTask

REGLAS OBLIGATORIAS:
- Español en docs y conversación. El usuario prueba en http://127.0.0.1:5194/ (vite dev server).
- Ejecuta una tanda atómica completa, verifica end-to-end (hay harness playwright en
  tools/visual/) y haz commit. Nada a medias: mejor una pieza pequeña terminada.
- ANTES de terminar tu turno, escribe obligatoriamente el siguiente paso detallado en
  .devin\next_prompt.txt (o crea .devin\COMPLETADO.txt SOLO si el plan está terminado
  y verificado por completo).
- Cuando hayas guardado .devin\next_prompt.txt (o COMPLETADO.txt), termina tu respuesta
  inmediatamente sin quedarte esperando más instrucciones.
- Si el puerto 5194 no responde, arranca vite con: npx vite --port 5194 --strictPort
  (en segundo plano) y usa ese puerto. Hay vite zombis en 5190-5193 con código viejo:
  puedes matarlos si molestan, pero NUNCA procesos node de otros proyectos (FitCoach…).
"@

    $prompt | Out-File -FilePath $currentRunFile -Encoding utf8

    # Limpieza quirúrgica: SOLO procesos cuya línea de comandos pertenece a
    # ESTE proyecto. Nunca por nombre a secas (node/python corren en otros
    # proyectos del usuario; 'devin' a secas mataría el IDE Devin Desktop).
    Log-Msg "Limpiando procesos huérfanos del proyecto..." "DarkGray"
    Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -match 'PCF7-Reimagined' -and $_.CommandLine -match 'pipeline|import_enriched|generate_attributes' } |
        ForEach-Object { try { & taskkill /F /T /PID $_.ProcessId 2>&1 | Out-Null } catch { } }

    $model = "swe-2-1-max"
    if (Test-Path ".devin\model.txt") {
        $m = (Get-Content ".devin\model.txt" -Raw -Encoding UTF8 -ErrorAction SilentlyContinue).Trim()
        if ($m.Length -gt 0) { $model = $m }
    }

    Log-Msg "Lanzando sesión limpia de Devin (modelo: $model)..." "Cyan"

    $t0 = Get-Date
    $cmdline = "/c npx -y devin --model `"$model`" --permission-mode dangerous --respect-workspace-trust false --prompt-file `"$currentRunFile`""
    $p = Start-Process -FilePath "cmd.exe" -ArgumentList $cmdline -PassThru -NoNewWindow
    $code = -1
    $timeoutMin = 240
    $handoffDetectedAt = $null
    try {
        while (-not $p.HasExited) {
            Start-Sleep -Seconds 2
            $elapsed = ((Get-Date) - $t0).TotalMinutes
            if ($elapsed -ge $timeoutMin) {
                Log-Msg "Sesión excedió $timeoutMin min — se mata para rotar." "Yellow"
                & taskkill /F /T /PID $p.Id 2>&1 | Out-Null
                break
            }
            if (Test-Path $completedFile) {
                Log-Msg "COMPLETADO.txt detectado durante la sesión." "Green"
                Start-Sleep -Seconds 3
                & taskkill /F /T /PID $p.Id 2>&1 | Out-Null
                break
            }
            if (Test-Path $promptFile) {
                if ($null -eq $handoffDetectedAt) {
                    $handoffDetectedAt = Get-Date
                    Log-Msg "Relevo detectado en .devin\next_prompt.txt. Cerrando en 10s..." "DarkCyan"
                } elseif (((Get-Date) - $handoffDetectedAt).TotalSeconds -ge 10) {
                    Log-Msg "Rotando a la siguiente tanda..." "Yellow"
                    & taskkill /F /T /PID $p.Id 2>&1 | Out-Null
                    break
                }
            }
        }
        if ($p.HasExited) { $code = $p.ExitCode }
    } catch {
        Log-Msg "EXCEPCIÓN esperando sesión: $($_.Exception.Message)" "Red"
    }
    $mins = [int]((Get-Date) - $t0).TotalMinutes
    Log-Msg "Sesión cerrada (exit $code, $mins min)." "Yellow"

    # Matar solo sesiones CLI de devin del bucle que queden esperando input
    # (jamás por nombre a secas: mataría el IDE Devin Desktop).
    Get-CimInstance Win32_Process -Filter "Name='devin.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -match 'prompt-file|permission-mode' } |
        ForEach-Object {
            try { & taskkill /F /T /PID $_.ProcessId 2>&1 | Out-Null } catch { }
        }

    $lastCommit = (& git log -1 --oneline 2>$null)
    Log-Msg "Ciclo cerrado. Último commit: $lastCommit — siguiente iteración en 3s..." "Yellow"
    $estado = @"
# Estado del bucle autónomo — $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')

Último ciclo cerrado. Últimos commits:

``````
$((& git log -5 --oneline 2>$null) -join "`n")
``````

Cambios sin commitear: $((& git status --short 2>$null | Measure-Object).Count) ficheros.
Ver historial completo: git log --oneline
Ver qué hace ahora: .devin\current_run.txt (prompt del ciclo en marcha)
"@
    $estado | Out-File -FilePath ".devin\estado.md" -Encoding utf8 -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 3
}
