// Detector de claves muertas de i18n: cruza las filas de T contra el uso real
// en el código. INFORME SOLAMENTE — no borra nada (borrar filas de T es
// irreversible para las traducciones ya hechas: verificar una a una).
//
// HEURÍSTICA (y sus límites documentados):
// - Se extraen los literales de cadena ('...' y "..." con escapes) de todos
//   los public/js excepto i18n.js, más index.html, con un tokenizador pequeño
//   que respeta comentarios, escapes y plantillas de backtick (las expresiones
//   ${...} se tokenizan como código: los t('...') dentro de template literals
//   se ven). Una clave se da por viva si su texto exacto aparece como literal
//   en cualquier sitio: esto cubre de golpe t('...'), los alias locales (h(),
//   invisible al extractor de deuda), los ternarios dentro de t(), las
//   plantillas sembradas en addNews/ledger, los { key: '...' } de crónicas y
//   los '@' + '...' concatenados.
// - FALSOS POSITIVOS de vida (clave reportada viva estando muerta): un literal
//   idéntico usado con otro fin (clase CSS, dato) que coincide con la clave.
//   Raro, pero posible — verificar a mano antes de borrar.
// - FALSOS NEGATIVOS de vida (clave reportada muerta estando viva):
//   1) claves compuestas en runtime (prefijo + variable) — el literal no
//      existe en fuente; 2) claves pasadas por variable cuyos valores no
//      aparecen como literales (vienen de datos); 3) claves cortas de una
//      letra usadas por variable (t(mapa[o])): el literal del mapa sí se ve,
//      pero si se construyen fuera de un literal, no.
//   El informe marca con [plantilla] las que llevan huecos {...} para
//   revisarlas con más cuidado.
import { readFileSync, readdirSync } from 'node:fs';

const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
const m = i18nSrc.match(/const T = \{([\s\S]*?)\n  \};/);
if (!m) { console.error('no T block'); process.exit(1); }
const keys = [];
const keyLine = new Map();
m[1].split('\n').forEach((ln, i) => {
  const km = ln.match(/^    "((?:[^"\\]|\\.)*)": \[/);
  if (km) { const k = JSON.parse('"' + km[1] + '"'); keys.push(k); keyLine.set(k, i + 1); }
});
console.error('claves en T:', keys.length);

/* Tokenizador pequeño de JS: recorre el fuente y devuelve los literales de
   cadena simples/dobles (el contenido, con escapes resueltos a lo bruto).
   Las plantillas `...` se atraviesan: su texto no es literal de interfaz,
   pero las expresiones ${...} se tokenizan en modo código. */
function stringLiterals(src) {
  const out = [];
  // pila de contextos: 'code' o { tpl: true } para volver a plantilla al cerrar }
  const stack = ['code'];
  let i = 0;
  const n = src.length;
  const unescape = (s) => {
    try { return JSON.parse('"' + s.replace(/\\'/g, "'").replace(/\\\\/g, '\\') + '"'); }
    catch (e) { return s; }
  };
  /* Una '/' abre regex si el carácter significativo anterior es un operador
     o apertura (tras identificador/')'/']' es división). Limitación conocida:
     tras return/typeof un regex se leería como división — no se da en este
     código y a lo sumo esconde literales dentro de ese regex concreto. */
  let lastSig = '';
  const regexOpeners = '([{=,:;!&|?+-*%^~<>';
  while (i < n) {
    const top = stack[stack.length - 1];
    const ch = src[i];
    if (top === 'tpl') {
      if (ch === '\\') { i += 2; continue; }
      if (ch === '`') { stack.pop(); i++; continue; }
      if (ch === '$' && src[i + 1] === '{') { stack.push('code'); i += 2; continue; }
      i++; continue;
    }
    // modo código
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (ch === '/' && src[i + 1] === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
    if (ch === '/' && regexOpeners.includes(lastSig)) {
      // regex literal: hasta la '/' final respetando clases [...] y escapes
      let j = i + 1, inClass = false;
      while (j < n) {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === '[') inClass = true;
        else if (src[j] === ']') inClass = false;
        else if (src[j] === '/' && !inClass) break;
        else if (src[j] === '\n') break;
        j++;
      }
      i = j + 1;
      while (i < n && /[a-z]/.test(src[i])) i++; // flags
      lastSig = '/';
      continue;
    }
    if (ch === "'" || ch === '"') {
      const q = ch;
      let j = i + 1, raw = '';
      while (j < n && src[j] !== q && src[j] !== '\n') {
        if (src[j] === '\\') { raw += src[j] + (src[j + 1] || ''); j += 2; continue; }
        raw += src[j]; j++;
      }
      if (src[j] === q) out.push(unescape(raw));
      i = j + 1;
      lastSig = q;
      continue;
    }
    if (ch === '`') { stack.push('tpl'); i++; lastSig = '`'; continue; }
    if (ch === '{') { stack.push('brace'); i++; lastSig = '{'; continue; }
    if (ch === '}') {
      // cerramos un brace; si el contexto bajo él es el inicio de una
      // expresión de plantilla, hay que desapilar hasta volver a tpl
      if (top === 'brace') stack.pop();
      else if (top === 'code' && stack.length > 1) stack.pop();
      i++; lastSig = '}'; continue;
    }
    lastSig = ch;
    i++;
  }
  return out;
}

const files = readdirSync('public/js').filter((f) => f.endsWith('.js') && f !== 'i18n.js').map((f) => 'public/js/' + f);
files.push('index.html');
const used = new Set();
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  /* Las claves también se referencian por atributos data-i18n / data-i18n-tip
     / data-i18n-label (app.js las aplica con t(el.dataset...)): viven dentro
     del TEXTO de las plantillas de backtick (SVG de icons3d) y en index.html,
     fuera del alcance del tokenizador — se extraen aparte del fuente crudo. */
  const attrRe = /data-i18n(?:-tip|-label)?=["']([^"']+)["']/g;
  let a;
  while ((a = attrRe.exec(src)) !== null) used.add(a[1]);
  if (f === 'index.html') {
    const litRe = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;
    let c;
    while ((c = litRe.exec(src)) !== null) used.add(c[1] != null ? c[1] : c[2]);
    continue;
  }
  for (const lit of stringLiterals(src)) used.add(lit);
}

const dead = keys.filter((k) => !used.has(k));
console.error('literales distintos en el código:', used.size);
console.error('claves sin literal en el código (candidatas a muertas):', dead.length);
for (const k of dead) {
  const plantilla = /\{[a-zA-Z]+\}/.test(k) ? ' [plantilla]' : '';
  console.log(`T+${keyLine.get(k)}\t${JSON.stringify(k)}${plantilla}`);
}
