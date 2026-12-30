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
# PRIORIDAD ABSOLUTA: CALCO VISUAL DE PC FUTBOL 5 EN MANAGER
Manda sobre cualquier otra tarea, spec o indicación de estilo anterior. La visual actual es muy mala — y tras la primera pasada sigue siendo POBRE: no basta copiar la estructura, hay que alcanzar la RIQUEZA visual de PCF5.

LISTA DE EXIGENCIA VISUAL (lo que hoy hace pobres las pantallas y hay que corregir siempre):
- PROFUNDIDAD Y ACABADO: paneles con volumen (biseles, gradientes, sombras interiores, marcos metalizados), nunca cajas planas de color uniforme ni lienzos vacíos. PCF5 llena cada panel de textura, brillo y detalle.
- VIDA EN PANTALLA: fotos, escudos, camisetas, trofeos, césped, iconos con volumen — una pantalla de gestión sin imágenes es un fallo. Si dudas qué poner, mira la pantalla equivalente de PCF5 y pon lo que ella pone.
- DENSIDAD RICA, no muros de texto: mucha información visual bien repartida (cifras grandes, metros, insignias, miniaturas), ni párrafos ni huecos muertos.
- CAPA DE CROMO: cabeceras de banda, separadores, filetes dorados, viñetas — el acabado «juego de verdad», no «formulario web».

PARTIDO INTERACTIVO (jugar de verdad al fútbol contra la máquina):
- El objetivo es un modo interactivo que se JUEGA de verdad, no un visor con teclas: hay que estudiar el SIMULADOR/MOTOR DE PARTIDO de PC Fútbol 5 en "C:\Proyectos personales\PCFutbol-preserve" (solo lectura) — su match engine, la física del balón, la IA de jugadores, las animaciones y la presentación — y portar/adaptar su modelo al modo interactivo del juego actual (visor 2D + capa arcade ya existentes).
- Mismo criterio de calco que con las pantallas: primero inspeccionar cómo lo hace PCF5, luego implementar lo equivalente con datos reales, verificar jugable y capturar.

INTOCABLES (NO TOCAR NADA: ni código, ni layout, ni estilos, ni capturas):
- Menú principal de mánager
- Alineación
- Tácticas
- Empleados

REHACER (CALCO CASI IDÉNTICO A PC FUTBOL 5): todas y cada una de las demás pantallas de mánager.

POR CADA PANTALLA A REHACER
1. Inspecciona en "C:\Proyectos personales\PCFutbol-preserve" (solo lectura) la pantalla equivalente de PC Fútbol 5: composición, distribución de paneles, marcos, barras, tablas, colores, tipografía, iconos, filtros, acciones y navegación. No puede faltar ninguno.
2. Haz un calco visual lo más fiel posible (casi idéntico) a PC Fútbol 5 en estructura, proporciones, jerarquía y acabado, adaptando solo lo imprescindible para que funcione en el motor actual (resolución/escalado limpio, sin recortes ni textos rotos).
3. Mantén toda la funcionalidad real del juego: datos reales de la partida, acciones adaptadas a roles de empleado, su nivel y sus investigaciones. Nada de placeholders, paneles vacíos, textos de relleno ni iconos genéricos.
4. Haz una captura (usando los scripts en tools/visual) en docs/factory/capturas/, revísala y compárala directamente contra la referencia de PC Fútbol 5 (y verifica que las 4 intocables no han cambiado). Si se nota lejos del original o desentona, corrígela antes de cerrar.

REGLAS TRANSVERSALES (valen para TODAS las pantallas, también las intocables en lo que no altera su layout):
1. PROHIBIDÍSIMO el scroll general de la página. Todo son pantallas de videojuego: la composición cabe en el viewport. Los listados internos (plantilla, mercado, secretario...) SÍ pueden tener scroll propio dentro de su panel/tabla, pero la página en general NUNCA.
2. Usa TODA la altura disponible del viewport: ya que no hay scroll general, no desperdicies alto — las pantallas aprovechan el espacio vertical real (sin recortes ni elementos entrecortados).
3. NADA DE MUÑECOTES: los avatares SVG tipo muñeco de jugadores quedan prohibidos. Si falta la foto real de un jugador se usa `public/img/no_player.jpg` (ya está en el proyecto). Esto vale para plantilla, mercado, fichajes, ficha, alineación visual y cualquier listado.
4. Fotos visibles en los listados: en fichajes/mercado/plantilla cada fila de jugador muestra su FOTO (o no_player.jpg) y la referencia de su equipo. DECIDIDO sobre «foto dentro de camiseta»: NO incrustar la foto dentro de la camiseta (ruido visual y mala lectura a tamaño pequeño) — la foto va en su propio marco y el equipo se referencia con el ESCUDO del club (o camiseta procedural) en un chip JUNTO a la foto, tipo PCF5.
5. Listados legibles: altura de fila generosa y texto que se lee sin esfuerzo (síntoma rechazado: el listado del secretario «no se lee un carajo, no tiene apenas altura»). Si no caben las filas, scroll interno del panel — nunca comprimir la fila.
6. Selección de equipos tipo PCF5: con escudos, imágenes y vida — nada de listas planas de texto sin un solo gráfico. Deben aparecer TODOS los clubes de TODOS los países del registro, no un subconjunto. Consulta cómo lo hace PC Fútbol 5 en PCFutbol-preserve.
7. COHERENCIA DE COLOR en botones y acciones: prohibida la mezcla de colores sueltos. Los botones de una misma pantalla (ej. SECRETARIO, FICHAJES/SALIDAS) y entre pantallas comparten la misma gramática cromática del tema global: una familia para acciones principales, otra para secundarias/pestañas, semánticos solo para peligro/confirmación. Si un botón desentona con el global de la página, es un fallo.

ORDEN Y CONTROL
- Primera vez: extrae docs/factory/ESTILO-PCF5.md (guía de calco visual de PC Fútbol 5, dejando explícito que las 4 pantallas intocables no se alteran) y lista en docs/factory/VISUAL.md TODAS las pantallas de mánager con estado: pendiente, por aprobar o hecho (marca las 4 intocables como hecho/intocable).
- Una pantalla por sesión, con commit. Solo yo paso una pantalla a hecho.
- No empieces funciones nuevas ni fase 2 mientras quede alguna pendiente en VISUAL.md.
- Las REGLAS TRANSVERSALES se verifican en cada captura: si la página hace scroll general, aparece un muñecote, falta una foto, una fila es ilegible o un botón desentona, la pantalla NO pasa a por aprobar.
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