# Ejecutar en la raiz del juego. Cada vuelta es una sesion nueva de Devin.
# Para parar: crea un archivo STOP o pulsa Ctrl+C.
git switch factory 2>$null
if ($LASTEXITCODE -ne 0) { git switch -c factory }
if ($LASTEXITCODE -ne 0) { exit 1 }
# Resolver devin.exe de forma autosuficiente: PATH primero, ruta de instalacion despues.
$devinCmd = Get-Command devin -ErrorAction SilentlyContinue
if ($devinCmd) {
    $devin = $devinCmd.Source
} else {
    $devin = Join-Path $env:LOCALAPPDATA "devin\cli\bin\devin.exe"
}
if (-not (Test-Path $devin)) { Write-Host "No se encuentra devin.exe ni en PATH ni en $devin"; exit 1 }
Write-Host "Usando devin: $devin"
New-Item -ItemType Directory -Force logs, docs\factory | Out-Null

$visual = @'
# PRIORIDAD ABSOLUTA (veredicto del usuario 2026-12-30)
Manda sobre cualquier otra tarea, spec o indicación de estilo anterior.

Veredicto literal del usuario tras probar el juego: «las pantallas son todas
feas e inconexas y sigo sin poder jugar en el simulador».

Dos frentes, en este orden. No se toca nada más hasta cerrarlos.

## FRENTE 1 — EL PARTIDO INTERACTIVO SE JUEGA DE VERDAD (prioridad máxima)

El usuario NO PUEDE JUGAR. Todo lo hecho en PI-1..PI-14 no vale si el modo no
se juega. Diagnóstico ya hecho con sonda real (2026-12-30): el modo arranca,
pero dentro de un modal pequeño titulado «PANEL DE CONTROL», con puntos
diminutos y marco de gestión — parece un panel administrativo, no un partido.

Reglas:
1. Reproduce el camino exacto del usuario (SEGUIR → previa → Partido
   interactivo) y verifica con teclado real que el control responde SIEMPRE:
   el foco de teclado queda capturado al entrar, las flechas nunca hacen
   scroll de página, ninguna tecla se pierde ni exige hacer clic antes.
2. El partido interactivo es una experiencia de PARTIDO, no un modal de
   gestión: pantalla completa (o casi), campo grande que llena la vista,
   presentación de partido real — marcador, reloj, equipos, nombres — con el
   formato que PC Fútbol 5 daba a sus partidos. Inspecciona en
   "C:\Proyectos personales\PCFutbol-preserve" (solo lectura) cómo presenta
   PCF5 el partido (marcador, velocidades, cambios, pausa, comentarios) y
   calca ese formato.
3. GAME FEEL: velocidad de jugadores y balón jugable (ni caracol ni pinball),
   respuesta inmediata a la tecla, física legible. Si no apetece jugarlo dos
   minutos, no está hecho. El juicio honesto de jugabilidad se escribe en el
   RELEVO de cada sesión de este frente.
4. Verificación obligatoria por slice: harness con input real de teclado
   (teclas físicas sobre la página, no cirugía de estado) + captura del
   partido en juego a docs/factory/capturas/.

## FRENTE 2 — COHERENCIA VISUAL GLOBAL (las pantallas son feas E INCONEXAS)

El calco pantalla-a-pantalla produjo un collage inconexo: cada pantalla parece
de un juego distinto. Regla madre nueva:
1. UN SOLO IDIOMA VISUAL para todo el manager: misma gramática de cabecera,
   paneles, botoneras, tablas, navegación y transiciones en TODAS las
   pantallas. Dos pantallas que parecen de juegos distintos = fallo.
2. Orden invertido al anterior: primero se define el SISTEMA — rehaz
   docs/factory/ESTILO-PCF5.md como sistema de diseño completo extraído de
   PCF5 (cabeceras, bandas, paneles, tabla, botón, tipografía, colores,
   filetes, transiciones) — y luego las pantallas se adaptan al sistema.
   El sistema se captura y se aprueba antes de aplicar en cascada.
3. RIQUEZA visual obligatoria (sigue feo tras la primera pasada):
   - PROFUNDIDAD: paneles con volumen (biseles, gradientes, sombras
     interiores, marcos metalizados); prohibidas cajas planas y lienzos
     vacíos. PCF5 llena cada panel de textura, brillo y detalle.
   - VIDA: fotos, escudos, camisetas, trofeos, césped, iconos con volumen —
     una pantalla de gestión sin imágenes es un fallo.
   - DENSIDAD RICA sin muros de texto: cifras grandes, metros, insignias,
     miniaturas; ni párrafos ni huecos muertos.
   - CROMO: bandas de cabecera, filetes dorados, separadores, viñetas —
     acabado «juego de verdad», no «formulario web».

## INTOCABLES (NO TOCAR: ni código, ni layout, ni estilos, ni capturas)
- Menú principal de mánager
- Alineación
- Tácticas
- Empleados
(Salvo lo imprescindible para el FRENTE 1 y las reglas transversales 1-3.)

## REGLAS TRANSVERSALES (TODAS las pantallas)
1. PROHIBIDÍSIMO el scroll general de la página. Todo son pantallas de
   videojuego: la composición cabe en el viewport. Los listados internos
   (plantilla, mercado...) SÍ pueden tener scroll propio dentro de su panel.
2. Usa TODA la altura disponible del viewport sin caer en scroll general;
   nada entrecortado.
3. NADA DE MUÑECOTES: si falta la foto real de un jugador se usa
   `public/img/no_player.jpg`. Avatares SVG tipo muñeco prohibidos.
4. Fotos en listados: cada fila de jugador muestra su FOTO (o no_player.jpg)
   y el ESCUDO de su club en chip junto a la foto (no incrustar foto dentro
   de camiseta — decisión cerrada).
5. Listados legibles: altura de fila generosa; si no caben, scroll interno
   del panel — nunca comprimir.
6. Selección de equipos tipo PCF5: escudos e imágenes, TODOS los clubes de
   TODOS los países del registro.
7. COHERENCIA DE COLOR en botones: una gramática cromática compartida; el
   botón que desentona con el global es un fallo.

## ORDEN Y CONTROL
- FRENTE 1 primero, en slices jugables; luego FRENTE 2 (sistema → cascada).
- Una pieza por sesión, con commit. Solo el usuario pasa algo a hecho.
- Las REGLAS TRANSVERSALES se verifican en cada captura: scroll general,
  muñecote, foto ausente, fila ilegible o botón incoherente → NO pasa.
- Estado de pantallas en docs/factory/VISUAL.md; relevo continuo en RELEVO.md.
'@
Set-Content -Path docs\factory\PRIORIDAD-VISUAL.md -Value $visual -Encoding UTF8

while (-not (Test-Path STOP)) {
    $base = "Lee primero docs/factory/PRIORIDAD-VISUAL.md, que manda sobre todo lo demas."
    if (Test-Path docs\factory\CICLO.md) {
        $tarea = "$base Despues lee docs/factory/CICLO.md y docs/factory/RELEVO.md y ejecuta un ciclo."
    } else {
        $tarea = "$base Despues lee prompt-devin.md y haz lo que dice. Si hay trabajo a medias, continualo."
    }
    $log = "logs\$(Get-Date -Format 'yyyyMMdd-HHmmss').log"
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Lanzando sesion de factory (log: $log) ..."
    & $devin -p $tarea --model swe-2-1-medium --permission-mode dangerous *>&1 | Tee-Object $log
    $code = $LASTEXITCODE

    # Error (cuota agotada, red...): esperar y reintentar
    if ($code -ne 0) {
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Sesion terminada con error (codigo $code). Reintento en 900 s."
        Start-Sleep -Seconds 900
    } else {
        Write-Host "[$(Get-Date -Format 'HH:mm:ss')] Sesion terminada. Siguiente en 30 s."
        Start-Sleep -Seconds 30
    }
}