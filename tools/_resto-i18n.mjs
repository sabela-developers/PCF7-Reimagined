// Resto por traducir: union (sonda runtime + estatica por pantallas) contra el T actual.
import { readFileSync } from 'node:fs';

const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
const m = i18nSrc.match(/const T = \{([\s\S]*?)\n  \};/);
const keyRe = /^    "((?:[^"\\]|\\.)*)": \[/gm;
const inT = new Set();
let km;
while ((km = keyRe.exec(m[1])) !== null) inT.add(JSON.parse('"' + km[1] + '"'));

// 1) catalogo runtime de la sonda
const cat = JSON.parse(readFileSync('artifacts/i18n-catalogo.json', 'utf8'));
const noise = new Set(['La Liga', 'para fichar', 'pesetas', 'Tenemos {n} millones de {u} en caja. Las nóminas cuestan {w} por jornada.', 'Noruega', 'libres']);
const all = new Set();
for (const [k, arr] of Object.entries(cat)) {
  if (k === 'diario') continue;
  for (const x of arr) if (!noise.has(x)) all.add(x);
}

// 2) estatico por lineas: solo claves dentro de los rangos de las 6 pantallas
//    + toasts de acciones de familia + titulos auxiliares
const RANGES = [
  [947, 1061], [1062, 1166], [1167, 1280], [1281, 1388], [1389, 1510], [1511, 1693]
];
const src = readFileSync('public/js/app.js', 'utf8');
const lines = src.split('\n');
lines.forEach((ln, i) => {
  const lineNo = i + 1;
  const inRange = RANGES.some(([a, b]) => lineNo >= a && lineNo <= b);
  if (!inRange) return;
  let c;
  const callRe = /\bt\(\s*'((?:[^'\\]|\\.)*)'/g;
  const atRe = /'@((?:[^'\\]|\\.)*)'/g;
  while ((c = callRe.exec(ln)) !== null) all.add(c[1].replace(/\\'/g, "'"));
  while ((c = atRe.exec(ln)) !== null) all.add(c[1]);
});
// lookups dinamicos conocidos de las pantallas
const dyn = [
  // CAT_LABEL/ATTR_LABEL entrenamiento (los no cubiertos aun)
  'General', 'Velocidad', 'Resistencia', 'Calidad', 'E. forma', 'Portero', 'Pase', 'Regate', 'Remate', 'Entradas', 'Tiro',
  'Porteros', 'Defensas', 'Centrocampistas', 'Delanteros', 'PORTEROS', 'DEFENSAS', 'MEDIOCENTROS', 'DELANTEROS',
  // estados y auxiliares
  'Lesión', 'Sanción', 'Sano', 'Estado', 'Edad', 'Media', 'Jugador', 'Mejorar', 'Nivel máximo', 'Preparador físico',
  'Fisio', 'sem. restantes', 'con primas', 'Cancelar la póliza de {p}', 'Cancelar la póliza',
  'Goles', 'Sistema', 'Moral', 'Titulares', 'Vacío'
];
for (const x of dyn) all.add(x);
// toasts de acciones de la familia (handlers fuera de los rangos de vista)
const toasts = [
  '{p} cumple un partido de sanción: no puede entrar en la convocatoria',
  '{p} está lesionado: no puede entrar en la convocatoria',
  '{p} no está en la convocatoria: intercámbialo por un convocado en la tabla',
  'No se puede colocar ahí',
  '{p} está lesionado: no puede ser convocado',
  '{p} cumple un partido de sanción: no puede ser convocado',
  'La convocatoria está completa ({n}): saca a alguien primero',
  'No puedes dejar la convocatoria con menos de {n} sanos',
  'Es titular y no hay otro convocado sano para su puesto',
  'Jugador no encontrado',
  'No se pudo cambiar la convocatoria',
  'El segundo entrenador propone los {n} mejores sanos',
  'El preparador reparte el trabajo: {n} jugadores entrenando',
  'Todos los jugadores ya tienen trabajo asignado',
  '{p} ya tiene póliza: la aseguradora cubrirá su tratamiento y su sueldo',
  'Póliza de {p} cancelada',
  'No se puede asegurar a un jugador ya lesionado',
  'No se pudo contratar la póliza',
  'Ese jugador no está en la convocatoria',
  'Ya entrenan {n} jugadores: retira a alguien primero',
  'No se pudo asignar el entrenamiento'
];
for (const x of toasts) all.add(x);
// noticias de la familia
const news = [
  '{p} da un paso adelante: el trabajo específico de los entrenamientos empieza a notarse en su nivel.',
  '{p} recibe el alta médica y vuelve a estar disponible.',
  '{p} acapara los elogios de la prensa: le cae un {n} en las notas del partido.',
  'La prensa señala a {p}: un {n} que escuece en el vestuario.',
  '{p} cumple su partido de sanción y vuelve a estar disponible.',
  '{p} se retira lesionado: estará 1 semana de baja.',
  '{p} se retira lesionado: estará {n} semanas de baja.'
];
for (const x of news) all.add(x);
// tipos de lesion
for (const x of ['Sobrecarga muscular', 'Esguince de tobillo', 'Rotura fibrilar', 'Lesión de menisco', 'Rotura de ligamentos']) all.add(x);
// categorias de noticias
for (const x of ['Prensa', 'Enfermería', 'Entrenamiento', 'Secretaría']) all.add(x);

const resto = [...all].filter(k => k && k !== '—' && !inT.has(k)).sort((a, b) => a.length - b.length);
console.log('RESTO por traducir:', resto.length);
for (const k of resto) console.log(JSON.stringify(k));
