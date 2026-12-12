/* oracle-intl.mjs — carga del digest internacional real para las oráculos
   node de los harnesses. El canal es el MISMO que packboot inyecta en el
   navegador (public/data/intl/<temporada>.json): sin él la composición de
   las oráculos degrada a solo intra-liga y diverge legítimamente del mundo
   cableado, que sí recibe el digest desde la implementación del mercado
   de invierno. Uso:
     import { loadIntlByYearRange } from './oracle-intl.mjs';
     const intlByYear = loadIntlByYearRange(2000, 2001);   // inclusive
     ... evolvePack(..., { intlByYear }) */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export function seasonLabel(year) {
  return year + '-' + String((year + 1) % 100).padStart(2, '0');
}

export function loadIntlSeason(year) {
  try {
    return require('../../public/data/intl/' + seasonLabel(year) + '.json');
  } catch {
    return null;
  }
}

export function loadIntlByYearRange(yearA, yearB) {
  const a = Math.min(yearA, yearB), b = Math.max(yearA, yearB);
  const out = {};
  for (let y = a; y <= b; y++) {
    const intl = loadIntlSeason(y);
    if (intl) out[y] = intl;
  }
  return out;
}
