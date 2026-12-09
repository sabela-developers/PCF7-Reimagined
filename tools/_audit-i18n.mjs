// Auditoría de i18n.js: sintaxis ejecutable y filas de T con exactamente 7 traducciones.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = readFileSync('public/js/i18n.js', 'utf8');
const g = {};
g.window = g; // como en el navegador: window.X es global
try {
  vm.createContext(g);
  vm.runInContext(src, g);
  if (!g.PCF || !g.PCF.i18n) throw new Error('PCF.i18n no quedó definido');
  console.log('ejecución OK');
} catch (e) {
  console.error('ERROR EJECUCIÓN:', e.message);
  process.exit(1);
}
const m = src.match(/const T = \{([\s\S]*?)\n  \};/)[1];
const re = /^    "((?:[^"\\]|\\.)*)": \[(.*)\],?$/gm;
let bad = 0, total = 0, c;
while ((c = re.exec(m)) !== null) {
  total++;
  const items = c[2].split(/", "/).length;
  if (items !== 7) { bad++; console.log('fila con ' + items + ' items:', c[1].slice(0, 70)); }
}
console.log('filas T:', total, '- mal formadas:', bad);
process.exit(bad ? 1 : 0);
