// Verificación EXACTA de las candidatas: uso exacto en código, composición
// por concatenación, fallback de homónimos :: y menciones en harnesses.
import { readFileSync, readdirSync } from 'node:fs';

const dead = [
  "Caja: {n} M pts",
  "Filial: las promesas de la cantera, listas para subir al primer equipo",
  "Elige el once titular y haz cambios sobre el campo",
  "Volver al menú principal",
  "{n} M pts",
  "Caja {n} M",
  "P",
  "{n} M/año",
  "Mejorar · {n} M",
  "Once titular",
  "Cambiando a {p}: elige un suplente o pulsa otro titular para intercambiarlos.",
  "Pulsa un jugador del campo y después un suplente (u otro titular) para cambiarlos.",
  "Pizarra táctica",
  "Fuerza estimada del once",
  "Más presión sube la fuerza, pero cansa al equipo y aumenta el riesgo de lesión.",
  "¿Abandonar la partida?",
  "Si empiezas una temporada nueva perderás la liga actual.",
  "Si empiezas una temporada nueva perderás la liga actual y la partida grabada.",
  "Consejo: usa GRABAR LIGA para continuar otro día exactamente donde lo dejaste.",
  "Grabar y volver",
  "Empezar temporada nueva",
  "Primero pulsa en el campo al jugador que quieres cambiar",
  "El {u} disputará esta temporada la Copa de la UEFA y la Copa del Rey.",
  "La directiva aprueba un presupuesto de {n} millones de pesetas para fichajes.",
  "La dificultad cambia la fuerza de tu equipo en los partidos: a más dificultad, más cuesta ganar.",
  "Más juegos",
  "Desafíos",
  "Partida grabada en este navegador",
  "Temporada nueva · 1999/2000",
  "Módulos en preparación",
  "Si no has grabado la liga, perderás los partidos jugados desde la última vez.",
  "Pantalla de inicio"
];

const jsFiles = readdirSync('public/js').filter(f => f.endsWith('.js') && f !== 'i18n.js').map(f => 'public/js/' + f);
jsFiles.push('index.html');
const src = jsFiles.map(f => [f, readFileSync(f, 'utf8')]);
const harnesses = readdirSync('tools/visual').filter(f => f.endsWith('.mjs')).map(f => 'tools/visual/' + f);
const hsrc = harnesses.map(f => [f, readFileSync(f, 'utf8')]);

const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

for (const k of dead) {
  const out = [];
  // 1) composición por concatenación: 'prefijo' + variable, o template con ${}
  if (k.length > 12) {
    const seg = k.slice(0, 14);
    const reCat = new RegExp("['`]" + escRe(seg) + "[^'\"`]*['`]\\s*\\+", 'g');
    const reTpl = new RegExp(escRe(seg) + "[^`]*\\$\\{", 'g');
    for (const [f, s] of src) {
      let m;
      if ((m = reCat.exec(s))) out.push(`posible concatenación en ${f}: …${s.slice(Math.max(0, m.index - 20), m.index + 90).replace(/\n/g, ' ')}…`);
      if ((m = reTpl.exec(s)) && !s.includes(k)) out.push(`posible template compuesto en ${f}: …${s.slice(Math.max(0, m.index - 20), m.index + 90).replace(/\n/g, ' ')}…`);
    }
  }
  // 2) menciones exactas en harnesses (claves de >3 chars)
  if (k.length > 3) {
    for (const [f, s] of hsrc) if (s.includes(k)) out.push(`HARNESS exacto: ${f}`);
  }
  // 3) fallback de homónimo: ¿t('X::...') con base X?
  const reHom = new RegExp("t\\(['\"`]" + escRe(k) + "::", 'g');
  for (const [f, s] of src) if (reHom.test(s)) out.push(`FALLBACK homónimo en ${f}`);
  console.log((out.length ? 'REVISAR' : 'muerta  ') + '\t' + JSON.stringify(k));
  for (const o of out) console.log('    ' + o);
}

// 4) la clave "P" a mano
console.log('\n--- análisis de "P" como clave ---');
for (const [f, s] of src) {
  const re = /t\(\s*'P'\s*[,)]|t\(\s*"P"\s*[,)]/g;
  let m;
  while ((m = re.exec(s))) console.log(`t('P') en ${f}: …${s.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\n/g, ' ')}…`);
}
// ¿mapas donde 'P' sea un valor que luego se pasa a t()?
for (const [f, s] of src) {
  const re = /[:=]\s*'P'[,}\]]/g;
  let m;
  while ((m = re.exec(s))) console.log(`valor 'P' en ${f}: …${s.slice(Math.max(0, m.index - 70), m.index + 50).replace(/\n/g, ' ')}…`);
}
