# SPEC — estilo-pantallas (F-27)

Respuesta 13 del usuario (verbatim): «las capturas que me pasaste no quiero
modales como seccion principal, quiero pantallas independientes como
alineacion, tacticas etc. luego dentro de esa pantalla si podemos meter
algun modal».

## Regla

1. **Sección principal = pantalla independiente** (`.scr` con cabecera
   propia — medallón/escudo, título oro, fecha y semana — y pie con
   «Volver»). Se abre desde las filas del desk, las herramientas y los
   accesos directos.
2. **Modal = sub-flujo dentro de pantalla**: fichas de detalle, mesas de
   negociación, formularios de un paso, confirmaciones. El modal se apoya
   sobre la pantalla abierta (`.modal` z 100 > `.scr` z 60) y al cerrarlo
   la pantalla sigue donde estaba.
3. Diálogos de utilidad siguen siendo modales aunque se abran desde el
   desk: no son secciones, son avisos/formularios.

## Tabla de destinos

| Sección | Destino | Motivo |
|---|---|---|
| resultados, clasificacion, empleados, tacticas, tiradores, tiradorespro, dorsales, alineacion, entrenamiento, lesionados, estadisticas, seguros, calificacion, cese, futuro, campeon, pretemporada | pantalla | ya lo eran |
| **calendario, plantilla, rival, caja, decisiones, bandeja, estadio, noticias, club** | pantalla (F-27a) | filas/herramientas del desk |
| **fichar, salidas** | pantalla (F-27b) | fila del desk; salidas es pestaña de fichar |
| negociar, negociarVenta | modal | mesa de negociación dentro de Fichar/Salidas |
| ficha, empleado, contratar, staff | modal | ficha de detalle sobre su pantalla madre |
| credito | modal | formulario de un paso dentro de Caja |
| competicion, goles, filial | modal | detalle abierto desde dentro de una pantalla |
| opciones, abandonar | modal | diálogo de utilidad |
| partido | modal | evento en vivo (previa + visor + postpartido); no es una sección de gestión — su previa ya enlaza a las pantallas y vuelve con `screenReturn` |

## Mecánica (motor, sin duplicar vistas)

- `SCREEN_VIEWS` (app.js) decide el contenedor: pantalla → `showScreen()`
  sobre `#scr-body`; resto → `showModal()` sobre `#modal-body`. Las
  `SECTIONS` no cambian: devuelven `{tag,title,html,cls}` igual (el `cls`
  solo aplica al modal).
- `open()` ya resuelve la navegación mixta: pantalla desde modal → cierra
  el modal y recuerda `screenReturn` si no había pantalla; modal desde
  pantalla → el modal se monta encima y la pantalla queda detrás.
- Componentes vivos que hoy solo se montan en `showModal`/`refresh`
  (`mountFicharMap`) se llaman también en `showScreen`/`refresh`.
- Navegación entre pantallas es plana: `open()` sustituye el contenido;
  «Volver» devuelve al desk. No hay pila de pantallas.

## Estilo (ESTILO.md)

- Las pantallas nuevas no llevan diseño nuevo: el contenido de cada
  sección se monta tal cual en `.scr__body` — la ganancia es la cabecera
  propia y la pantalla completa, no un repintado. La cabecera `.scr__head`
  ya es genérica (tag solo para la familia de plantilla; título del
  `cfg.title`).
- Los modales dentro de pantalla conservan el cromo `.modal` estándar.

## Criterios comprobables

- Cada sección de la tabla «pantalla» abre `#screen` (cabecera con el
  título de la sección) y NO el modal; «Volver» devuelve al desk.
- Cada sección de la tabla «modal» abre `#modal` sobre la pantalla viva;
  cerrarlo devuelve el foco a la pantalla sin perder su estado.
- El flujo de mercado completo funciona: Fichar (pantalla) → Negociar
  (modal) → volver a Fichar.
- La previa del partido sigue abriendo pantallas con retorno
  (`screenReturn`): previa → Alineación → Volver → previa intacta.
- Harnesses existentes siguen verdes tras actualizar sus selectores al
  contenedor nuevo (`#scr-body` para las secciones convertidas).
