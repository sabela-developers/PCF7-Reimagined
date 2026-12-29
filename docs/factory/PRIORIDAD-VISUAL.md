# PRIORIDAD ABSOLUTA: CALCO VISUAL DE PC FUTBOL 5 EN MANAGER
Manda sobre cualquier otra tarea, spec o indicación de estilo anterior. La visual actual es muy mala.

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

ORDEN Y CONTROL
- Primera vez: extrae docs/factory/ESTILO-PCF5.md (guía de calco visual de PC Fútbol 5, dejando explícito que las 4 pantallas intocables no se alteran) y lista en docs/factory/VISUAL.md TODAS las pantallas de mánager con estado: pendiente, por aprobar o hecho (marca las 4 intocables como hecho/intocable).
- Una pantalla por sesión, con commit. Solo yo paso una pantalla a hecho.
- No empieces funciones nuevas ni fase 2 mientras quede alguna pendiente en VISUAL.md.
