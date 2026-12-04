# RECURSOS

## Arte PCF7

Pendiente: localizar CD/imagen del PCF7 — el usuario lo aporta.
Al tenerlo: analizar formato de datos (probablemente PKF evolucionado o
propio), escribir extractor en tools/extract, catalogar: fondos, botones,
escudos, fuentes, audio.

Nota legal: mismo marco que el proyecto de preservación — uso personal sobre
juego poseído. El repo no distribuye material con copyright.

## Identidad visual propia

Mockups existentes en `~/pcf5-work/mockup/` (proyecto PCF5): propio.html es la
dirección aprobada — menú verde oscuro, metálicos dorado/plata, itálicas.

## Tipografías

PCF7 usa itálicas bold condensadas. Candidatas libres: Barlow Condensed
(italic black), Archivo Black Italic, Fira Sans Extra Condensed. Elegir al
montar el tema.

## Audio

Efectos de UI: sintetizar o librerías libres (freesound.org CC0). Música: por
decidir — lo del 96 era CD audio; hoy ambient synth propio encajaría.

## INVENTARIO REAL PCF7 (extraído 2026-12-04)

Origen: `~/Descargas/pcf7.rar` (548 MB) → `PCF7.iso` → extraído en
`~/pcf7-work/raw/iso/` (658 MB, NO versionado — material con copyright).

### Estructura del CD

- **114 ficheros PKF distribuidos** — a diferencia del PCF5 (un PKF monolítico
  de 301 MB), el PCF7 reparte los datos en muchos PKF pequeños. El formato
  probablemente evolucionó del mismo contenedor: primera tarea técnica es
  comprobar si el extractor del PCF5 sirve o hay que adaptarlo.
- **102 MPG** — vídeos (intros/celebraciones; material de ambiente reutilizable).
- **36 FNT** — fuentes propias del juego: candidatas a recrear/renderizar.
- **25 GIF** — elementos web-era del 98.
- Directorios clave: `DBDAT/` (BIGFOTO, TEXTURAS — fotos grandes y texturas),
  `SIMULDAT/` (datos del simulador), `TACTICS/`, `SONIDOS/`, `SFX/`,
  `RCDBASE/` (probablemente la base de datos), `VIDEOS/`, `CURSORES/`.
- `DBASEWIN.EXE` presente — misma familia arquitectónica que PCF5
  (multi-proceso manager/dbasewin/infosurf).
- DLL/DRV/VXD son DirectX de sistema — ignorar.

### Siguiente paso técnico (sesión 1 del proyecto)

1. Analizar cabecera de un PKF pequeño vs el formato PCF5 (herramientas del
   proyecto PCFutbol-preserve como referencia en `tools/`).
2. Extractor `tools/extract/` adaptado.
3. Catalogar fondos/escudos/fotos de jugadores por resolución — el PCF7 iba a
   800x600 o más: mejor materia prima que el 5.
