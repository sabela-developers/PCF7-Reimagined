/* Extrae los iconos SVG del prototipo v4 en un módulo TypeScript autocontenido.
   Se ejecuta como herramienta de port, no en runtime. Solo conserva los símbolos
   que usa la pantalla de inicio; el texto periodístico se neutraliza porque la
   traducción pertenece al sistema i18n, no al arte vectorial. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const root = process.cwd();
const reference = join(root, 'artifacts/reference/pcf7-remake-v4/pcf7/js');

class FakeElement {
  constructor() {
    this.innerHTML = '';
    this.className = '';
    this.id = '';
    this.hidden = false;
    this.scrollTop = 0;
    this.dataset = {};
    this.classList = {
      add: () => undefined,
      remove: () => undefined,
      contains: () => false,
    };
  }

  get firstElementChild() {
    return this.innerHTML;
  }

  querySelector() {
    return new FakeElement();
  }

  addEventListener() {}
  removeEventListener() {}
  insertAdjacentHTML() {}
}

const prepended = [];
const documentFake = {
  createElement: () => new FakeElement(),
  getElementById: () => null,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  documentElement: { classList: { add: () => undefined, remove: () => undefined } },
  body: {
    prepend(node) { prepended.push(node); },
    insertBefore: () => undefined,
  },
};

const context = vm.createContext({
  document: documentFake,
  setInterval: () => 1,
  clearInterval: () => undefined,
  setTimeout: () => 1,
  clearTimeout: () => undefined,
});
context.window = context;

for (const file of ['icons3d.js', 'launcher.js']) {
  vm.runInContext(readFileSync(join(reference, file), 'utf8'), context, { filename: file });
}

context.PCF.icons3d.inject();

const api = {
  t: value => value,
  esc: value => String(value),
  fmt: value => String(value),
  G: {},
  L: {
    state: { news: [], played: {}, results: [], table: {} },
    over: false,
    fixtureAt: () => null,
    nextPlayable: () => null,
    positionOf: () => 1,
    team: () => ({ name: '', short: '' }),
  },
  D: { teams: [], userTeam: 'ATM' },
  I: { lang: 'es', LANGS: [{ code: 'es', name: 'Español' }], flag: () => '' },
  SET: { get: () => false },
  Sound: { hover: () => undefined, click: () => undefined, swoosh: () => undefined },
  card: () => '',
  open: () => undefined,
  closeModal: () => undefined,
  renderAll: () => undefined,
  tip: () => undefined,
  transitionMs: () => 0,
  fxLabel: () => '',
  textOf: () => '',
  optionsTab: () => undefined,
};
context.PCF.launcher.mount(api);

if (prepended.length < 2) {
  throw new Error(`se esperaban 2 sprites capturados, recibidos ${prepended.length}`);
}
const [iconsSprite, launcherSprite] = prepended;

const defsMatch = iconsSprite.match(/<defs>([\s\S]*?)<\/defs>/);
if (!defsMatch) throw new Error('no se encontraron los degradados g3');

function symbolFrom(sprite, id) {
  const startToken = `<symbol id="${id}"`;
  const start = sprite.indexOf(startToken);
  if (start < 0) throw new Error(`falta el símbolo ${id}`);
  const end = sprite.indexOf('</symbol>', start);
  if (end < 0) throw new Error(`símbolo sin cierre: ${id}`);
  return sprite.slice(start, end + '</symbol>'.length);
}

const utilitySymbols = ['i3-news', 'i3-options', 'i3-exit']
  .map(id => symbolFrom(iconsSprite, id))
  .join('\n')
  .replace(/<text[^>]*>DIARIO<\/text>/, '');

const launcherInner = launcherSprite
  .replace(/^<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '');

const combined = `<svg xmlns="http://www.w3.org/2000/svg" class="sprite" width="0" height="0" style="position:absolute;overflow:hidden" aria-hidden="true" focusable="false"><defs>${defsMatch[1]}</defs>\n${utilitySymbols}\n${launcherInner}</svg>`;

const output = `/* Generado por tools/launcher/extract-launcher-sprites.mjs.\n   Arte vectorial local del prototipo v4; no editar a mano. */\nexport const LAUNCHER_SPRITE = ${JSON.stringify(combined)};\n`;
writeFileSync(join(root, 'src/ui/screens/main-menu/generated/launcherSprite.ts'), output, 'utf8');
console.log(`sprite launcher generado (${combined.length} bytes)`);
