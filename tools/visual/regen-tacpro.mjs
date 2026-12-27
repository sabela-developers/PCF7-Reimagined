#!/usr/bin/env node
/* Regenera los artefactos montables de la pizarra PRO desde la fuente de
   verdad public/tacpro.html:
     · public/css/tacpro.css — los tres <style> unidos y retargetados
     · public/js/tacpro.js   — markup como MARKUP + script envuelto en
       PCF.tacpro.mount(root) (root = shadowRoot en el manager,
       document en el standalone)
   Reglas de retargeting (mismas que en alipro):
     :root/body/html → .tac-v2 (contenedor del shadow; standalone lleva
       la clase en <body> desde mount())
     html.manager-integrated → .tac-v2.integrado
     html.no-anim / .no-anim → gemelos :host-context()
     @media → @container (:host lleva container-type:size en mountTacPro)
     document.getElementById/querySelector(All)/activeElement → doc
     window.addEventListener('resize') → ResizeObserver sobre el host
     los listeners globales de document (contextmenu/keydown/click/
     mousedown) se mantienen en document pero con {signal} para morir
     con el montaje, no quedar duplicados al remontar */
import { readFileSync, writeFileSync } from 'node:fs';

/* La fuente de verdad es public/tacpro.html — la página original completa
   y standalone a la vez (en el manager no se usa el HTML: mount() inyecta
   MARKUP + tacpro.css en el shadow) */
const SRC = 'public/tacpro.html';
const html = readFileSync(SRC, 'utf8');
const lines = html.split('\n');

/* --- 1) estilos: los tres bloques <style> por orden de aparición --- */
const styleRanges = [];
{
  const re = /<style[^>]*>|<\/style>/g;
  let open = null;
  for (const m of html.matchAll(re)) {
    const ln = html.slice(0, m.index).split('\n').length;
    if (m[0].startsWith('<style')) open = ln;
    else if (open !== null) { styleRanges.push([open + 1, ln - 1]); open = null; }
  }
}
let css = styleRanges.map(([a, b]) => lines.slice(a - 1, b).join('\n')).join('\n');

css = css
  // :root y la pareja html,body pasan al contenedor .tac-v2 (en standalone
  // es <body class="tac-v2">, así que se conservan los selectores originales)
  .replace(/(^|[},]\s*):root(\s*{)/g, '$1.tac-v2$2')
  .replace(/html\.manager-integrated/g, '.tac-v2.integrado')
  .replace(/html\.no-anim\b/g, ':host-context(html.no-anim)')
  .replace(/(^|[},]\s*)\.no-anim(\s+\*)/g, '$1html.no-anim$2, :host-context(html.no-anim) $2')
  .replace(/(^|[},]\s*)html,(\s*)body/g, '$1html,$2body, .tac-v2')
  .replace(/(^|[},]\s*)body(\s*[{,])/g, '$1body, .tac-v2$2')
  .replace(/\.tac-v2, \.tac-v2/g, '.tac-v2')
  // el shell dentro del shadow se mide contra el host, no el viewport
  .replace(/@media/g, '@container')
  .replace(/width: 100vw/g, 'width: 100%')
  .replace(/height: 100vh/g, 'height: 100%');
css = `/* GENERADO por tools/visual/regen-tacpro.mjs desde public/tacpro.html — no editar a mano. */\n` + css;
writeFileSync('public/css/tacpro.css', css);

/* --- 2) markup: el innerHTML de <body> sin los <script> --- */
const bodyOpen = lines.findIndex(l => /<body>/.test(l));
const firstScript = lines.findIndex((l, i) => i > bodyOpen && /<script[\s>]/.test(l));
const markupLines = lines.slice(bodyOpen + 1, firstScript);
const markup = markupLines.join('\n').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

/* --- 3) script: el <script> inline envuelto en mount(root) --- */
const scriptOpen = lines.findIndex((l, i) => i > bodyOpen && /^\s*<script>\s*$/.test(l));
const scriptClose = lines.findIndex((l, i) => i > scriptOpen && /<\/script>/.test(l));
let js = lines.slice(scriptOpen + 1, scriptClose).join('\n');
// el script vive en una IIFE '(function(){ ... })()' — se conserva tal cual
// y solo se retargetan los accesos de DOM a doc/hostEl del ámbito mount
js = js
  .replace(/document\.getElementById/g, 'doc.getElementById')
  .replace(/document\.querySelectorAll/g, 'doc.querySelectorAll')
  .replace(/document\.querySelector/g, 'doc.querySelector')
  .replace(/document\.activeElement/g, 'doc.activeElement')
  // los listeners globales mueren con el montaje (AbortController)
  .replace(/document\.addEventListener\(/g, 'addDocListener(')
  .replace(/window\.addEventListener\("resize", renderPitch\);/,
    'if (hostEl && typeof ResizeObserver !== \'undefined\') { hostObserver = new ResizeObserver(() => renderPitch()); hostObserver.observe(hostEl); }\n      else window.addEventListener("resize", renderPitch, { signal: unbind.signal });')
  // el modo compacto del asesor se mide contra el host, no el viewport
  .replace(/let width = window\.innerWidth;\s*\n\s*let height = window\.innerHeight;/,
    'let width = hostEl ? hostEl.clientWidth : window.innerWidth;\n        let height = hostEl ? hostEl.clientHeight : window.innerHeight;');

const out = `/* GENERADO por tools/visual/regen-tacpro.mjs desde public/tacpro.html — no editar a mano.
   La pizarra PRO montable: PCF.tacpro.mount(root) — root es el shadowRoot
   del host en el manager ([data-tacpro]) o document en el standalone. */
window.PCF = window.PCF || {};
PCF.tacpro = (() => {
  /* teardown: desata los listeners globales (document/window con {signal})
     y el ResizeObserver del host al remontar — sin él cada montaje fugaría
     listeners vivos al documento padre */
  let teardown = null;
  let hostObserver = null;
  const MARKUP = \`${markup}\`;
  function mount(root) {
    if (teardown) { try { teardown(); } catch (e) {} teardown = null; }
    const isDoc = root && root.nodeType === 9;
    const doc = root;
    const unbind = new AbortController();
    teardown = () => { unbind.abort(); try { hostObserver && hostObserver.disconnect(); } catch (e) {} hostObserver = null; };
    const addDocListener = (type, fn, opts) =>
      document.addEventListener(type, fn, { ...(opts && typeof opts === 'object' ? opts : {}), signal: unbind.signal });
    let hostEl = null;
    if (!isDoc) {
      root.innerHTML = '<div class="tac-v2 integrado">' + MARKUP + '</div>';
      hostEl = root.host;
    } else {
      if (root.body) root.body.classList.add('tac-v2');
      hostEl = root.documentElement;
    }
${js}
  }
  return { mount };
})();
`;
writeFileSync('public/js/tacpro.js', out);
console.log('OK: css', css.split('\n').length, 'líneas | markup', markupLines.length, '| js', js.split('\n').length);
console.log('container queries:', (css.match(/@container/g) || []).length, '| media restantes:', (css.match(/@media/g) || []).length);
let depth = 0, maxDepth = 0;
for (const ch of css) { if (ch === '{') depth++; if (ch === '}') depth--; }
console.log('css brace depth final:', depth);
