// Sonda de deuda i18n con atribución por línea: extrae claves t('...') de los js,
// las cruza con T de i18n.js y las agrupa por pantalla según rangos de app.js.
import { readFileSync } from 'node:fs';

const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
const m = i18nSrc.match(/const T = \{([\s\S]*?)\n  \};/);
if (!m) { console.error('no T block'); process.exit(1); }
const keyRe = /^    "((?:[^"\\]|\\.)*)": \[/gm;
const inT = new Set();
let km;
while ((km = keyRe.exec(m[1])) !== null) inT.add(JSON.parse('"' + km[1] + '"'));
console.error('claves en T:', inT.size);

// Rangos de pantallas de la familia en app.js (linea de inicio de cada vista)
const RANGES = [
  ['alineacion', 947, 1061],
  ['entrenamiento', 1062, 1166],
  ['lesionados', 1167, 1280],
  ['estadisticas', 1281, 1388],
  ['seguros', 1389, 1510],
  ['calificacion', 1511, 1700]
];
function bucket(file, line) {
  if (file.endsWith('league.js')) return 'league/noticias';
  for (const [name, a, b] of RANGES) if (line >= a && line <= b) return name;
  return 'otras';
}

const files = process.argv.length > 2 ? process.argv.slice(2) : ['public/js/app.js', 'public/js/league.js'];
const groups = new Map();
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const lines = src.split('\n');
  const seen = new Set();
  lines.forEach((ln, i) => {
    const lineNo = i + 1;
    const res = [];
    let c;
    const callRe = /\bt\(\s*'((?:[^'\\]|\\.)*)'/g;
    const callRe2 = /\bt\(\s*"((?:[^"\\]|\\.)*)"/g;
    const atRe = /'@((?:[^'\\]|\\.)*)'/g;
    while ((c = callRe.exec(ln)) !== null) res.push(c[1].replace(/\\'/g, "'"));
    while ((c = callRe2.exec(ln)) !== null) res.push(c[2].replace(/\\"/g, '"'));
    while ((c = atRe.exec(ln)) !== null) res.push(c[1]);
    for (const k of res) {
      /* las cadenas sin letras no son texto traducible (misma regla que raw()) */
      if (!k || inT.has(k) || !/[\p{L}]/u.test(k)) continue;
      const sig = k + '|' + bucket(f, lineNo);
      if (seen.has(sig)) continue;
      seen.add(sig);
      const b = bucket(f, lineNo);
      if (!groups.has(b)) groups.set(b, []);
      if (!groups.get(b).some(x => x.k === k)) groups.get(b).push({ k, line: lineNo });
    }
  });
}
let total = 0;
for (const [b, arr] of groups) total += arr.length;
console.error('ausentes totales:', total);
for (const [b, arr] of [...groups.entries()].sort((x, y) => y[1].length - x[1].length)) {
  console.log(`\n### ${b} (${arr.length})`);
  for (const { k, line } of arr.sort((x, y) => x.line - y.line)) {
    console.log(`${line}\t${JSON.stringify(k)}`);
  }
}
