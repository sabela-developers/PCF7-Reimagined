# Port de la pantalla Manager desde prototipo ZIP

Estado al 2026-12-05, tras recibir el **ZIP actualizado** con idiomas, audio y
transiciones.


## Actualización v4 del launcher (2026-12-05)

El ZIP `pcf7-remake.zip` recibido posteriormente no modifica `league.js` ni
`data.js`; sus cambios son una nueva versión de la pantalla principal. Se ha
integrado como escena TypeScript real, no como iframe:

- 536 cadenas importadas a los nueve locales;
- fotos locales por módulo en `public/ui/launcher/modulos/`;
- tarjetas `.lp-card`, raíles laterales, panel de selección, insignias de estado
  y navegación circular con flechas/Enter/Escape;
- tipografías y sprite vectorial locales, sin Google Fonts;
- datos vivos del motor TypeScript en Historia, Base de datos, Seguimiento y
  Liga Manager;
- pruebas responsive propias en `tools/visual/responsive-shots.mjs`.

El archivo `motor_v2_fitcoach.zip` también presente en Descargas se analizó y
**no se integró**: pertenece a un producto de fitness/entrenamiento (FitCoach,
máquinas Concept2/FTMS y retos de gimnasio), no a PCF7.

Los datos históricos provisionales usados por el launcher viven ahora en
`src/core/manager/historyData.ts` y forman parte explícita de la deuda
`entity.*`; no son literales del shell visual.

## Qué contiene la referencia v2

El prototipo está extraído solo como referencia en
`artifacts/reference/pcf7-remake-v2/pcf7/` (directorio ignorado por git).
No es un mockup: es una mini-app completa.

- `index.html` — estructura exacta de cabecera, escritorio, menús, footer, modal y toast.
- `css/styles.css` — visual completo, diseñado a stage 1440×900 escalado y responsive.
- `js/data.js` — equipos, plantilla, empleados, fichajes y competiciones.
- `js/league.js` — Liga/Copa/UEFA/economía/guardado.
- `js/graphics.js` + `icons3d.js` — escudos, avatares e iconos generados.
- `js/audio.js` — opciones, efectos y música sintetizada por Web Audio.
- `js/i18n.js` — memoria de traducciones a es/it/fr/de/pl/ru/ja/zh.
- `js/app.js` — interfaz completa, ventanas, partido, transiciones y tooltips.

## Qué ya está desacoplado e integrado en el sistema real

### Recursos i18n

Se importaron **437 cadenas** del prototipo a los recursos del proyecto:

- `tools/i18n/import_manager_legacy.py`
- salida: claves `manager.*` en los nueve `src/i18n/locales/*.json`
- mapa de migración: `tools/i18n/manager-key-map.json`
- inglés completado como borrador automático, pendiente de revisión editorial

La decisión del prototipo de usar el español visible como clave **no** se ha
copiado. Las claves del proyecto son semánticas y estables.

### Audio

`src/core/audio/AudioService.ts` porta la idea de `audio.js` a un servicio
TypeScript inyectable:

- efectos `hover/click/save/goal/whistle/swoosh`;
- música de menú sintetizada por Web Audio, sin archivos;
- volúmenes y activación desde `UiSettings`;
- desbloqueo tras el primer gesto del usuario, como exige el navegador.

El menú principal ya emite hover/click y el router reproduce `swoosh` en
transiciones de escena.

### Transiciones

`src/ui/transitions.ts` implementa el barrido de escena con balón usando el asset
genérico `public/ui/balon.webp`. La velocidad se configura en Opciones:

- muy lenta / lenta / normal / rápida;
- `reducedMotion` o `transitions=false` desactivan completamente el efecto;
- el router limpia el overlay con temporizador de seguridad.

### Opciones persistentes

`src/core/settings.ts` ahora cubre:

- idioma;
- movimiento reducido;
- scanlines;
- brillo metálico;
- fondo de estadio;
- efectos y volumen;
- música y volumen;
- transiciones y velocidad.

La pantalla de Opciones ya expone esos controles y guarda los cambios al instante.

## Reescritura semántica del prototipo

`tools/i18n/rewrite-manager-literals.mjs` genera copias de análisis en
`artifacts/reference/pcf7-remake-v2-semantic/` sustituyendo las cadenas españolas
por claves semánticas:

- `app.js`: 339 sustituciones
- `data.js`: 145 sustituciones
- `league.js`: 72 sustituciones

Esas copias no son runtime final. Sirven para medir y reducir la deuda real del
port. El inventario residual queda en tres categorías:

1. **Nombres propios** — equipos, jugadores, entrenadores, estadios y ciudades.
   Deben pasar a recursos por entidad con la estrategia de `docs/I18N.md`.
2. **Texto traducible residual** — roles, notas, obras, rondas y descripciones.
   Ya existen muchas traducciones importadas; falta cambiar el modelo para usar IDs/claves.
3. **Composición gramatical prohibida** — `4-4-2 Rombo`, fragmentos `ida/vuelta` y
   concatenaciones de frases. Hay que reemplazarlas por plantillas completas por locale.

## Estado actual de integración visual

`ManagerScene` sigue usando temporalmente `public/legacy-manager/` en iframe como
capa de compatibilidad visual. La copia servida se ha actualizado a v2 para no
mezclar versiones, pero esto **no cuenta como port final**:

- el iframe no comparte lifecycle limpio con el router;
- su settings/i18n interno está acoplado a `window.PCF`;
- conserva dependencias externas y literales en markup legado;
- incumple la regla de cero literales mientras no se rehaga el DOM.

La visual exacta del prototipo es la referencia de aceptación, pero la pantalla
final debe ser una escena TypeScript encapsulada alimentada por los recursos y
servicios anteriores.

## Pantalla intermedia "Personalización del manager" (v6)

Incorporada como escena TypeScript real entre el launcher y el despacho:

- `src/ui/screens/manager-setup/managerSetupScene.ts`
- `src/core/managerSetup.ts` (modelo: predefinidos, opciones, dificultad, info)
- `src/ui/screens/manager-setup/generated/setupIcons.ts` (iconos 3D extraídos)
- Claves i18n `manager.setup.*` en los 9 idiomas (importador en
  `tools/i18n/import_setup_strings.py`)
- Flujo: `Liga Manager` → `manager-setup` → `SEGUIR` → `manager`; `Volver` → menú.
- La configuración persiste en `localStorage['pcf7-manager']` (forma compatible
  con el prototipo v6) para que una copia legacy del Manager pueda leerla.

## Verificación actual

- `npm run build` correcto.
- `npm test`: 48/48.
- `npm run audit:literals`: shell verde.
- `npm run audit:literals:strict`: falla deliberadamente por la deuda documentada
  del Manager; esa métrica debe converger a cero antes de dar el port por terminado.

## Siguiente orden de trabajo

1. Separar entidades de datos: equipos/jugadores/estadios/personas como IDs +
   recursos `entity.*`, sin usar texto visible como identificador.
2. Migrar `league.js` v2 al motor TypeScript reemplazando `Math.random()` por RNG
   sembrado y devolviendo eventos con `{key,params}`.
3. Rehacer el DOM del Manager sin iframe usando el markup de referencia y las
   claves `manager.*`.
4. Portar ventanas/modales/partido en directo como subcomponentes encapsulados.
5. Eliminar `public/legacy-manager/` cuando la escena real alcance paridad visual.
