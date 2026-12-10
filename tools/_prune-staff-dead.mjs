// Poda de las 3 filas muertas del sistema legacy de mejora de empleados
// (botones retirados en F1 + acción upgrade-staff retirada en esta tanda).
// Criterio de la casa (tanda 2026-12-09): las plantillas persistidas en
// saves también se podan — el guardado es provisional y la clave española
// se muestra igual en español aunque no haya fila.
// Seguro por construcción: exige exactamente 1 ocurrencia por clave.
import { readFileSync, writeFileSync } from 'node:fs';

const DEAD = ['Nivel máximo', 'Mejora: {role}', 'Mejorar'];
const p = 'public/js/i18n.js';
let src = readFileSync(p, 'utf8');
for (const k of DEAD) {
  const pat = '\n    "' + k.replace(/"/g, '\\"') + '": [';
  const n = src.split(pat).length - 1;
  if (n !== 1) { console.error('aborto: ' + k + ' tiene ' + n + ' ocurrencias'); process.exit(1); }
  const i = src.indexOf(pat);
  const j = src.indexOf('\n', i + pat.length);
  src = src.slice(0, i) + src.slice(j);
  console.log('podada: ' + k);
}
writeFileSync(p, src);
console.log('i18n.js escrito');
