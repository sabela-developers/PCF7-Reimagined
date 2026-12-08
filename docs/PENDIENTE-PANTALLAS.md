# Relevo: pantallas del manager y TACTICA (sesion 2026-12-09)

## Estado commiteado y funcionando

- Capa de pantalla #screen (index.html + public/js/app.js + public/css/styles.css):
  Clasificacion y Resultados YA son pantallas propias, no modales. Al abrirse,
  .stage recibe la clase has-screen y CSS oculta topbar+desk+footer: la
  pantalla es la unica habitante del escenario. Navegacion interna por pestañas
  (swap sin cerrar), Escape / boton Volver restauran. Los modales de verdad
  (copas, fichas) siguen abriendose encima (z-index 100 > 60). SCREEN_VIEWS en
  app.js decide que secciones son pantalla; showScreen/closeScreen el ciclo.
- Flechas izquierda/derecha solo actuan en el museo de la base de datos
  (cambio de sala); retiradas de todo lo demas.
- Verificado en vivo con harness playwright (patron en tools/visual/smoke-retro.mjs:
  launcher > manager > setup > teamsel > ypanel > year:2000/2001 > club > go).

## PENDIENTE 1 - la composicion interior NO vale (queja del usuario)

El contenido es el del modal ESTIRADO: filas a todo lo ancho con huecos
muertos, copas cayendo a ancho completo en Resultados. Hay que RECOMPONER el
interior para el formato grande, no agrandar el modal. Clasificacion aguanta
mejor (tabla + lateral de copas); Resultados necesita diseño de columna de
partidos con proporcion seria y copas en lateral fijo.

## PENDIENTE 2 - cabecera chula (peticion expresa)

La cabecera de las pantallas la quiere TAN CHULA COMO LA DEL MENU PRINCIPAL
PERO NO IDENTICA. Referencia: las capturas que paso del escritorio - la
topbar del manager con escudos en bahias metalicas, barras de equipo local/
visitante, fecha en placa central con dia en rojo, La Liga / Semana 1 en
filete oro sobre navy. Traducir ese lenguaje (metal, placa, oro, versalitas)
a una cabecera de pantalla propia: mismo espiritu, composicion distinta.

## PENDIENTE 3 - el boton Volver esta mal puesto ("donde esta caca")

Actualmente vive dentro de .scr__head a la izquierda. Reposicionarlo con
intencion (el PCF original lo llevaba abajo a la derecha en boton oscuro
ovalado - ver capturas de TACTICA del usuario en el hilo).

## PENDIENTE 4 - TACTICA completa (feature grande, la prioridad)

El usuario paso 4 capturas del PC Futbol 7 original:
1. Tactica principal: tabla plantilla con No/JUGADOR/EN/VE/RE/AG/CA/ME/EF/MO/
   ROL/DEM, coloreado por linea, campo central con el once posicionado (flechas
   verdes = movimiento), panel izquierdo de categorias (PORTERO/PASE/REGATE/
   REMATE/ENTRADAS/TIRO), DESHACER/CANCELAR/CARGAR/GRABAR, presets abajo
   (NORMAL/3-3-3-1/5-4-1/4-2-4), botones derecha (PARAM/CALIF/TACTICAS PREDEF/
   DORSALES/AVANZADAS/TIRADORES/VOLVER).
2. Predefinidas: 10 minicampos visuales (3-4-3, 3-5-2, 4-3-3, 4-4-2, 5-3-2,
   5-4-1, 4-2-4, 5-2-3, 4-5-1, 3-3-3-1). Hoy solo hay 5 sistemas en
   data.js formations con coordenadas x/y - añadir los que falten.
3. Avanzadas: pestañas GENERAL/ATAQUE/DEFENSA/SEGUIMIENTO DEL BALON/
   SEGUIMIENTO POR POSICION/SIMULACION DE JUGADA, flechas de movimiento por
   jugador segun fase, checkbox Mostrar nombres.
4. Tiradores: tabla ordenable por punteria (estrellas TI), listas ordenadas
   para PENALTIS/FALTA IZQ/FALTA DER/CORNER IZQ/CORNER DER.

REQUISITO DEL USUARIO: funcional, no decorativa - los tiradores designados
deben ejecutar los balones parados del partido; sistema/presion/mentalidad ya
alimentan el motor (ver league.js tactics, setFormation, alineacion en
app.js). Construir usando la capa #screen (añadir tacticas a SCREEN_VIEWS)
y reutilizar el modal alineacion como base de interaccion.

## PENDIENTE 5 - i18n del museo

Las ~20 frases nuevas del museo no tienen traduccion a los otros 8 idiomas
(public/js/i18n.js, español como clave, orden it/fr/de/pl/ru/ja/zh). Mecanico.

## Recordatorios operativos

- Servidor correcto: http://127.0.0.1:5196/ - el usuario recarga con F5 pero la
  cache le quemo una vez: si "esta igual", Ctrl+Shift+R. No hay vites zombis.
- Antes de commitear: git status - los logs tools/db/harvest_shard*.log se
  automodifican, no commitear.
- El usuario es exigente con transiciones: UNA animacion limpia, sin flashes ni
  dobles transiciones. Y es un JUEGO, no una web: nada de dobles clics ni
  navegacion tipo browser.
