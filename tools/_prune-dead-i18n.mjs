// Poda de las 32 claves muertas de T verificadas una a una (tanda 2026-12-09).
// Cada fila es una línea `    "clave": [...]` dentro del bloque const T.
// Seguro por construcción: exige exactamente 1 ocurrencia por clave y aborta
// si el recuento final no cuadra — nunca escribe un resultado parcial.
import { readFileSync, writeFileSync } from 'node:fs';

const DEAD = [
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

const PATH = 'public/js/i18n.js';
const src = readFileSync(PATH, 'utf8');
const lines = src.split('\n');

const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const remove = new Set();
for (const k of DEAD) {
  const re = new RegExp('^    "' + escRe(k).replace(/"/g, '\\$&') + '": \\[');
  const hits = [];
  lines.forEach((ln, i) => { if (re.test(ln)) hits.push(i); });
  if (hits.length !== 1) {
    console.error(`ABORTO: ${JSON.stringify(k)} tiene ${hits.length} ocurrencias como fila de T (esperaba 1)`);
    process.exit(1);
  }
  remove.add(hits[0]);
}
if (remove.size !== DEAD.length) {
  console.error(`ABORTO: ${remove.size} líneas a borrar para ${DEAD.length} claves`);
  process.exit(1);
}

const out = lines.filter((_, i) => !remove.has(i)).join('\n');
// sanidad: el bloque T sigue cerrando y el recuento de filas cuadra
const rowsBefore = (src.match(/^    "(?:[^"\\]|\\.)*": \[/gm) || []).length;
const rowsAfter = (out.match(/^    "(?:[^"\\]|\\.)*": \[/gm) || []).length;
if (rowsBefore - rowsAfter !== DEAD.length) {
  console.error(`ABORTO: recuento de filas ${rowsBefore}→${rowsAfter}, esperaba -${DEAD.length}`);
  process.exit(1);
}
writeFileSync(PATH, out);
console.log(`podadas ${DEAD.length} filas muertas: T ${rowsBefore}→${rowsAfter}`);
