import { readFileSync } from 'node:fs';
const cat = JSON.parse(readFileSync('artifacts/i18n-catalogo.json', 'utf8'));
const noise = new Set(['La Liga', 'para fichar', 'pesetas', 'Tenemos {n} millones de {u} en caja. Las nóminas cuestan {w} por jornada.', 'Noruega', 'libres']);
const all = new Set();
for (const [k, arr] of Object.entries(cat)) {
  if (k === 'diario') continue;
  for (const x of arr) if (!noise.has(x)) all.add(x);
}
// claves estáticas de toasts/acciones de la familia (extracción por líneas)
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
// noticias de la familia (league.js addNews)
const news = [
  '{p} da un paso adelante: el trabajo específico de los entrenamientos empieza a notarse en su nivel.',
  '{p} recibe el alta médica y vuelve a estar disponible.',
  '{p} acapara los elogios de la prensa: le cae un {n} en las notas del partido.',
  'La prensa señala a {p}: un {n} que escuece en el vestuario.',
  '{p} cumple su partido de sanción y vuelve a estar disponible.',
  '{p} se retira lesionado: estará 1 semana de baja.',
  '{p} se retira lesionado: estará {n} semanas de baja.'
];
// tipos de lesión (injuryInfo .name -> t() en las filas)
const inj = ['Sobrecarga muscular', 'Esguince de tobillo', 'Rotura fibrilar', 'Lesión de menisco', 'Rotura de ligamentos'];
// categorías de noticias de la familia
const cats = ['Prensa', 'Enfermería', 'Entrenamiento', 'Secretaría'];
for (const x of [...toasts, ...news, ...inj, ...cats]) all.add(x);
// ¿cuáles ya están en T?
const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
const m = i18nSrc.match(/const T = \{([\s\S]*?)\n  \};/);
const keyRe = /^    "((?:[^"\\]|\\.)*)": \[/gm;
const inT = new Set();
let km;
while ((km = keyRe.exec(m[1])) !== null) inT.add(JSON.parse('"' + km[1] + '"'));
const final = [...all].filter(k => !inT.has(k)).sort((a, b) => a.length - b.length);
console.log('union sin ruido ni ya traducidas:', final.length);
console.log('ya en T (se omiten):', JSON.stringify([...all].filter(k => inT.has(k))));
console.log('---');
for (const k of final) console.log(JSON.stringify(k));
