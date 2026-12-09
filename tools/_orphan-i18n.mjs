// Detector de claves HUÉRFANAS de i18n: literales que el código pasa a la
// maquinaria de traducción SIN tener fila en T. Es el inverso exacto de
// tools/_dead-i18n.mjs (que detecta filas de T sin uso). INFORME SOLAMENTE
// — no falla ni se enchufa a CI: su valor es avisar al añadir interfaz con
// texto nuevo (el incidente de «Tácticas predef.»: en español t() nunca
// consulta T, así que una clave sin fila es invisible hasta que alguien
// juega en otro idioma o la sonda lo detecta).
//
// QUÉ CUBRE (extracción estática sobre el fuente crudo):
//   A) t('...'), h('...') (alias local de clasificacion, app.js), api.t('...'),
//      addNews('...') y ledger('...') — con la expresión de clave completa:
//      se recorre el argumento equilibrando paréntesis hasta la primera coma
//      de nivel superior (ahí empiezan los params) y se extraen TODOS los
//      literales de esa zona, así entran los ternarios dentro de t()
//      (t(cond ? '...' : '...'), incluso anidados) que la regex simple del
//      extractor viejo no veía.
//   B) key: '...' — las crónicas/eventos/etiquetas viajan como { key, params }
//      y se resuelven por t() al mostrarse (matchEvents, roundLabel, tags).
//   C) claves '@': el mecanismo de traducción diferida — tanto el literal
//      autocontenido '@pesetas' como la concatenación '@' + 'euros'. Los
//      marcadores '@@' (datos de pack, sin deuda por diseño) se excluyen.
//   D) atributos data-i18n / data-i18n-tip / data-i18n-label (index.html y
//      plantillas de backtick, p. ej. icons3d).
//
// CEGUERAS DOCUMENTADAS (no son falsos negativos, son fuera de alcance):
//   1) Claves pasadas por variable: t(fx.roundName), t(mapa[o]), api.t(label)
//      en database.js — los literales existen pero como datos/config o en
//      los call-sites del helper, sin atribución estática a t(). database.js
//      tiene además helpers que traducen dentro (field(label), empty(txt)):
//      sus literales se ven en las llamadas a field/empty, no en t().
//      Esta zona la cubren los harnesses vivos (fallback=0), no esta herramienta.
//   2) Las claves de CONFIGURACIÓN de data.js (nombres de ronda, roles de
//      staff, mejoras de estadio): son cadenas planas que viajan por el
//      mecanismo '@' en runtime. No se extraen para no inundar el informe
//      con datos (nombres de equipos/estadios inventados).
//   3) Claves compuestas en runtime por concatenación con variables.
//   El informe es por construcción OPTIMISTA: lo que aquí sale falta una
//   fila seguro (salvo falsos positivos puntuales, ver abajo), pero que no
//   salga nada no prueba cobertura total.
//
// FALSOS POSITIVOS posibles: un literal dentro de la zona de clave que no
// sea clave (p. ej. una expresión t(cond ? 'a' : x) donde 'a' se use como
// dato). Se revisan a mano — el volumen es bajo por construcción.
import { readFileSync, readdirSync } from 'node:fs';

const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
const m = i18nSrc.match(/const T = \{([\s\S]*?)\n  \};/);
if (!m) { console.error('no T block'); process.exit(1); }
const inT = new Set();
const keyRe = /^    "((?:[^"\\]|\\.)*)": \[/gm;
let km;
while ((km = keyRe.exec(m[1])) !== null) inT.add(JSON.parse('"' + km[1] + '"'));
console.error('claves en T:', inT.size);

const visibleKey = (k) => String(k).replace(/::[a-z0-9-]+$/i, '');
const covered = (k) => inT.has(k) || inT.has(visibleKey(k));
const hasLetters = (k) => /\p{L}/u.test(k);

/* Extrae los literales de cadena de un fragmento de código (comillas simples
   y dobles, escapes resueltos a lo bruto). */
function literalsOf(frag) {
  const out = [];
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;
  let c;
  while ((c = re.exec(frag)) !== null) {
    const raw = c[1] != null ? c[1] : c[2];
    try { out.push(JSON.parse('"' + raw.replace(/\\'/g, "'").replace(/\\\\/g, '\\') + '"')); }
    catch (e) { out.push(raw); }
  }
  return out;
}

/* Recorre el fuente desde el índice i (justo tras el '(' de la llamada) y
   devuelve el texto de la expresión de clave: hasta la primera coma de nivel
   superior o el cierre del paréntesis de la llamada, respetando cadenas y
   anidamiento. */
function keyExpr(src, i) {
  let depth = 1, out = '';
  const n = src.length;
  while (i < n && depth > 0) {
    const ch = src[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const q = ch;
      out += ch; i++;
      while (i < n && src[i] !== q && src[i] !== '\n') {
        if (src[i] === '\\') { out += src[i] + (src[i + 1] || ''); i += 2; continue; }
        out += src[i]; i++;
      }
      if (src[i] === q) { out += src[i]; i++; }
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') depth++;
    if (ch === ')' || ch === ']' || ch === '}') {
      depth--;
      if (depth === 0) break;
    }
    if (ch === ',' && depth === 1) break; // aquí empiezan los params
    out += ch;
    i++;
  }
  return out;
}

const files = readdirSync('public/js')
  .filter((f) => f.endsWith('.js') && f !== 'i18n.js')
  .map((f) => 'public/js/' + f);
files.push('index.html');

// hallazgos: clave -> { file, line }
const findings = new Map();
function note(key, file, line) {
  if (!key || !hasLetters(key) || covered(key)) return;
  if (!findings.has(key)) findings.set(key, { file, line });
}

const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;

/* Literales-clave de una expresión de primer argumento: la forma directa
   (la expresión entera es un único literal) y las ramas de ternario (el
   literal inmediatamente tras cada '?' o ':'). Los literales de la CONDICIÓN
   (phase === 'attack', SET.get('sfx'), byId('opciones')) NO son claves y no
   se extraen — eran el único falso positivo de la primera versión. */
function keyLiterals(expr) {
  const tx = expr.trim();
  const direct = tx.match(/^'((?:[^'\\]|\\.)*)'$/) || tx.match(/^"((?:[^"\\]|\\.)*)"$/);
  const unesc = (raw) => {
    try { return JSON.parse('"' + raw.replace(/\\'/g, "'").replace(/\\\\/g, '\\') + '"'); }
    catch (e) { return raw; }
  };
  if (direct) return [unesc(direct[1])];
  const out = [];
  const re = /[?:]\s*'((?:[^'\\]|\\.)*)'|[?:]\s*"((?:[^"\\]|\\.)*)"/g;
  let c;
  while ((c = re.exec(tx)) !== null) {
    const lit = unesc(c[1] != null ? c[1] : c[2]);
    if (lit) out.push(lit);
  }
  return out;
}

for (const f of files) {
  const src = readFileSync(f, 'utf8');

  // A) llamadas t( / h( / addNews( / ledger( con expresión de clave completa
  const callRe = /\b(?:t|h|addNews|ledger)\(/g;
  let c;
  while ((c = callRe.exec(src)) !== null) {
    const expr = keyExpr(src, c.index + c[0].length);
    for (const lit of keyLiterals(expr)) note(lit, f, lineOf(src, c.index));
  }

  // B) key: '...' (crónicas, eventos, etiquetas { key, params })
  const keyPropRe = /\bkey:\s*'((?:[^'\\]|\\.)*)'/g;
  while ((c = keyPropRe.exec(src)) !== null) {
    note(c[1].replace(/\\'/g, "'"), f, lineOf(src, c.index));
  }

  // C) claves '@': literal autocontenido '@x' y concatenación '@' + 'x'
  const atLitRe = /'@([^'@\n][^'\n]*)'/g;
  while ((c = atLitRe.exec(src)) !== null) {
    note(c[1].replace(/\\'/g, "'"), f, lineOf(src, c.index));
  }
  /* Concatenación '@' + X: X puede ser un literal directo o un ternario
     parentizado ('@' + (eu ? 'euros' : 'pesetas')) — se captura el fragmento
     y se extraen todos sus literales. */
  const atCatRe = /'@'\s*\+\s*(\([^()]*\)|'(?:[^'\\]|\\.)*')/g;
  while ((c = atCatRe.exec(src)) !== null) {
    for (const lit of literalsOf(c[1])) note(lit, f, lineOf(src, c.index));
  }

  // D) data-i18n en html y plantillas
  const attrRe = /data-i18n(?:-tip|-label)?=["']([^"']+)["']/g;
  while ((c = attrRe.exec(src)) !== null) note(c[1], f, lineOf(src, c.index));
}

console.error('literales de interfaz sin fila en T:', findings.size);
const byFile = new Map();
for (const [k, { file, line }] of findings) {
  if (!byFile.has(file)) byFile.set(file, []);
  byFile.get(file).push({ k, line });
}
for (const [file, arr] of [...byFile.entries()].sort()) {
  console.log(`\n### ${file} (${arr.length})`);
  for (const { k, line } of arr.sort((x, y) => x.line - y.line)) {
    console.log(`${line}\t${JSON.stringify(k)}`);
  }
}
if (!findings.size) console.log('SIN HALLAZGOS: todo literal de interfaz tiene fila en T.');
