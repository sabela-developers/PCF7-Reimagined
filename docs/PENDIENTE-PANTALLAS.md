# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-08)

## Commiteado y verificado esta sesion

- Pantallas Clasificacion/Resultados COMPUESTAS para el formato grande:
  partidos en dos columnas centradas, copas en lateral fijo, cabecera chula
  estilo topbar (placa navy filete oro + capsulas liga/temporada), Volver
  ovalado oscuro abajo a la derecha. (commit pendiente de hash, ver log)
- TACTICA como pantalla propia y funcional (7504dcb):
  - Pizarra: tabla plantilla EN/VE/RE/AG/CA/ME/EF/MO con atributos REALES del
    pack (packboot ya pasa pcf.params al runtime), filas tintadas por linea,
    once en oro, campo con slots, 10 sistemas, presion/mentalidad/estilo.
  - Interaccion: clic jugador tabla -> clic slot del campo lo coloca (pick-slot
    entiende la seleccion 'p'+id); slot<->slot intercambia como en alineacion.
  - Tiradores: 5 tipos de balon parado (pen/fki/fkd/cki/ckd), lista ordenada
    con estrellas por TI real, alta/baja/reordenar, orden automatico por
    punteria si no hay configuracion.
  - FUNCIONAL en el motor: tandas de penaltis de copa lanzamiento a
    lanzamiento con conversion por TI de cada tirador (0.55 + TI*0.0032),
    narrativa de penaltis en partidos con el nombre del especialista.
  - league.js exporta shootingOf/takersInXI/setTakers. data.js tiene ya las
    10 formaciones clasicas con coordenadas.

## LO QUE FALTA de la tactica (proxima sesion, en orden)

1. AVANZADAS — la pieza grande que queda: pestañas GENERAL/ATAQUE/DEFENSA/
   SEGUIMIENTO DEL BALON/SEGUIMIENTO POR POSICION/SIMULACION DE JUGADA con las
   flechas verdes de movimiento por jugador segun fase (capturas del usuario
   en el hilo anterior). Modelo nuevo en tactics: por slot, vectores de
   movimiento por fase; debe pesar en la simulacion (no decorativo).
2. PREDEFINIDAS VISUALES — el selector de sistema actual es una seg de botones
   de texto; el PCF7 lo muestra como 10 minicampos clicables. Los datos ya
   estan (D.formations), es pintar minipitches SVG.
3. PARAM/CALIF/DORSALES del panel derecho original — secundario, evaluar.
4. Afinar tabla de la pizarra si al usuario le chirrria algo (probar primero).
5. i18n del museo sigue pendiente (~20 frases x 8 idiomas, mecanico).

## Reglas operativas vigentes

- Servidor: http://127.0.0.1:5196/ — si algo "esta igual", Ctrl+Shift+R.
- git status antes de commitear: harvest_shard*.log fuera.
- Es un JUEGO: transiciones limpias unicas, nada de dobles clics, flechas solo
  en el museo.
- Al terminar cada sesion: actualizar ESTE documento.
