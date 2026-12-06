# RECURSOS

## Arte PCF7

Pendiente: localizar CD/imagen del PCF7 — el usuario lo aporta.
Al tenerlo: analizar formato de datos (probablemente PKF evolucionado o
propio), escribir extractor en tools/extract, catalogar: fondos, botones,
escudos, fuentes, audio.

Nota legal: mismo marco que el proyecto de preservación — uso personal sobre
juego poseído. El repo no distribuye material con copyright.

## Identidad visual propia

Dirección fusionada tras las referencias aportadas el 2026-12-04:

- Base PCF7: metal azul cepillado, tipografía plateada enorme e itálica,
  parrilla de modos con iconos. Referencia local no versionada:
  `~/Descargas/Captura-de-pantalla-201.webp`.
- Acentos del mockup propio de PCF5 (`~/pcf5-work/mockup/propio.html`):
  dorado metálico, verdes de césped y ritmo visual oscuro.
- Logos Dinamic aportados por el usuario: se copian procesados a
  `public/branding/`, ignorados por git. `logo dinamic blanco.png` requiere
  chroma-key del fondo negro antes de usarse.

No se versionan ni la captura ni los logos: son referencia/recurso local, no
material distribuible del repo.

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

### Pipeline visual local del menú (2026-12-04)

- `tools/extract/extract_menu_art.py` extrae frames concretos de
  `INTROPCF.MPG` con ffmpeg, los grada en azul/oscuro con Pillow y genera
  JPEG locales en `public/pcf7-art/menu/`.
- Esa carpeta está ignorada por git: es material derivado/local, no
  distribuible. El script sí es versionable y documenta los timestamps.
- Overrides de arte aportado por el usuario: se copian fuera del repo en
  `~/pcf7-work/user-art/` y, si existen, sustituyen al frame equivalente.
  Ahora mismo: Liga Manager, Liga ProManager, Base de Datos e Instrucciones.
  Partido Amistoso se mantiene con el frame de la intro por decisión del
  usuario.
- Regenerar arte local: `python tools/extract/extract_menu_art.py`.
  Requiere ffmpeg en PATH, Pillow y el ISO extraído en `~/pcf7-work/raw/iso/`.

### Siguiente paso técnico pendiente

1. Analizar cabecera de un PKF pequeño vs el formato PCF5 (herramientas del
   proyecto PCFutbol-preserve como referencia en `tools/`). Las cabeceras
   observadas están ofuscadas/comprimidas; no son un contenedor BMP evidente.
2. Extractor `tools/extract/` adaptado para PKF.
3. Catalogar fondos/escudos/fotos de jugadores por resolución — el PCF7 iba a
   800x600 o más: mejor materia prima que el 5.


### Arte local del launcher v4 (2026-12-05)

El prototipo PCF7 actualizado aporta fotos generadas/específicas para los nueve
módulos del menú. Se copian como assets locales del proyecto en
`public/ui/launcher/modulos/` y el estadio/fondo principal en
`public/ui/launcher/`. El sprite vectorial se genera con
`tools/launcher/extract-launcher-sprites.mjs`; no se depende de Google Fonts ni
de imágenes externas en runtime.
