/* Fachada de `evaluate` para las pantallas trasplantadas a Shadow DOM.
   La familia de Alineación (alineación, lesionados, seguros, estadísticas,
   dorsales, entrenamiento, tiradores, calificación) vive dentro del host
   `[data-alipro]`, cuyo expando `contentDocument` es el shadowRoot — el
   mismo patrón de compatibilidad que usó el trasplante de tacpro.

   `shadowEval(page)` devuelve un evaluate con la misma firma que
   `page.evaluate` donde `document` queda ligado al árbol del shadow con
   FALLO de reserva al documento real: `querySelector(All)`/`getElementById`
   prueban primero dentro del shadow y después en el manager, así los
   harnesses consultan `.les`/`.seg`/`.est` y a la vez `#screen`, `#modal`
   o el shell sin reescribir cada consulta.

   OJO: `element.closest()`/`document.querySelector('#screen .est')` NO
   atraviesan la frontera del shadow — para comprobar que una pantalla
   cuelga de #screen/#stage hay que medir el host, no el contenido:
   `document.querySelector('[data-alipro]').closest('#screen')`.

   Los `page.locator(...)` no hace falta tocarlos: el motor css de
   Playwright atraviesa los shadow roots abiertos por defecto.

   Uso:
     import { shadowEval } from './lib-shadow.mjs';
     const evalScr = shadowEval(page);
     const datos = await evalScr(() => ({
       filas: document.querySelectorAll('.les__table tbody td').length,
     })); */
export function shadowEval(page) {
  return (fn, arg) => page.evaluate(
    ({ src, arg }) => {
      const host = globalThis.document.querySelector('[data-alipro]');
      const root = (host && host.contentDocument) || globalThis.document;
      const doc = globalThis.document;
      const document = new Proxy(doc, {
        get(target, prop) {
          if (prop === 'querySelector') {
            return sel => root.querySelector(sel) || target.querySelector(sel);
          }
          if (prop === 'querySelectorAll') {
            return sel => {
              const r = root.querySelectorAll(sel);
              return r && r.length ? r : target.querySelectorAll(sel);
            };
          }
          if (prop === 'getElementById') {
            return id => (root.getElementById && root.getElementById(id)) || target.getElementById(id);
          }
          return Reflect.get(target, prop);
        },
      });
      const run = eval('(' + src + ')');
      return run(arg);
    },
    { src: typeof fn === 'string' ? fn : fn.toString(), arg }
  );
}
