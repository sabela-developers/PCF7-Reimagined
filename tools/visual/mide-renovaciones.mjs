/* mide-renovaciones.mjs — INSTRUMENTO DE MEDICIÓN del diseño de la
   renovación de contratos como decisión del jugador (deuda viva del
   epílogo §7 de docs/ENTRE-TEMPORADAS.md — «superficie UI, no motor»).
   No es un smoke: es la sonda de calibración que mide el volumen y el
   perfil de las decisiones contractuales ANTES de cerrar el diseño de la
   superficie, siguiendo la regla permanente de la línea (medición primero,
   diseño cerrado documentado, implementación solo si la evidencia lo
   sostiene).

   Lo que mide sobre la pipeline de evolución REAL (evolveStep — envejecer
   por curva, retiradas, traspasos IA y cesiones del mundo ya vivos):

   PARTE A — jugadores de la plantilla del usuario (6 veranos):
   · cuántos contratos expiran cada verano (el VOLUMEN de decisiones que
     la superficie tendría que servir) y su perfil: titulares de la casa
     (med >= media de plantilla), jóvenes (<=24) y veteranos (>=30);
   · qué decide el veredicto determinista actual: renovaciones vs salidas
     libres, y dentro de las salidas las de FRUSTRACIÓN (jugador que el
     usuario plausiblemente querría conservar: med >= media-6 y age < 30
     — hoy se marchan sin que nadie pregunte);
   · el COSTE de renovar: delta salarial a mercado en la renovación (el
     juvenil que creció entrenando cobra su mejora — el precio honesto
     que el botón de renovar tendría que enseñar antes de firmar);
   · contraste de dos perfiles de club: Málaga (media tabla) y Real
     Madrid (estrellas + veteranos ilustres).

   Simplificaciones documentadas (no afectan al volumen, que es lo que
   diseña la superficie):
   · el hueco de cada salida/retirada se rellena con un fichaje sintético
     de media la del club -2 y 24 años, que firma por las mismas bandas y
     envejece fuera del mundo (sin evolución de media) — el mundo real
     rellenaría con fichajes/promociones de medias variadas, pero las
     decisiones que generan dependen sobre todo de la LONGITUD de su
     contrato fresco, que el modelo sí reproduce;
   · la plantilla del usuario dentro del mundo envejece por la curva real
     de evolveStep con la cuarentena de clubes de usuario ya habitual.

   PARTE B — empleados (Monte Carlo puro, 300 carreras de 8 años):
   · volumen de expiraciones de contrato por temporada en un cuerpo
     técnico de 8 puestos (arranque ri(2,4), renovación a ri(2,3) como la
     automática actual de packboot) — la carga que añadiría la misma
     superficie en la pantalla de empleados.

   Uso: node tools/visual/mide-renovaciones.mjs
*/
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const CTR = EV.contracts;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');

/* curva salarial del juego (league.js marketWage — replicada aquí bit a
   bit; si la del motor cambia, esta sonda hay que actualizarla) */
const wageAgeFactor = age => age == null ? 1 : age < 21 ? 0.75 : age < 24 ? 0.9 : age < 31 ? 1 : age < 33 ? 0.95 : 0.85;
const marketWage = (med, age) => Math.max(0.3, Math.round(0.58 * Math.exp((Math.max(40, Math.min(99, med || 65)) - 60) / 12) * wageAgeFactor(age) * 10) / 10);

const NAME_BY_ID = {};
seed.clubs.forEach(c => (c.squad || []).forEach(p => { NAME_BY_ID[p.qid || p.name] = p.name; }));
const displayish = key => NAME_BY_ID[key] || key;
const medOf = p => Math.round((p.pcf || {}).media || 60);
const idOf = p => p.qid || p.name;
const YEAR0 = 2000;
const SUMMERS = 6;

function simulaClub(clubName) {
  const club0 = seed.clubs.find(c => (c.club_name || '').includes(clubName));
  if (!club0) throw new Error('club no hallado: ' + clubName);
  const userKey = club0.club_qid;

  /* mundo vivo con la pipeline real — cuarentena del usuario como en el
     juego (ni traspasos ni cesiones IA tocan su plantilla; el envejecer
     y las retiradas sí, como en la vida) */
  const pool = EVP.namePoolOf(seed);
  const taken = new Set(pool.realNames);
  const ctx = { pool, taken, mineNames: new Set(), winterFn: null };
  let world = JSON.parse(JSON.stringify(seed));

  /* libreta contractual del usuario, al margen del mundo: arranque por
     las bandas del slice 9 exactamente como derive (y0 + yearsFor) */
  const libro = new Map(); // key -> {contractEnd, wage, synthetic}
  const init = world.clubs.find(c => (c.club_qid || c.club_wikipedia_title) === userKey);
  init.squad.forEach(p => {
    const med = medOf(p), age = p.age_in_season, pot = Math.round((p.pcf || {}).potencial_max || med);
    libro.set(idOf(p), {
      contractEnd: YEAR0 + CTR.yearsFor(med, age, pot, idOf(p)),
      wage: marketWage(med, age),
      synthetic: false
    });
  });

  const out = [];
  let synN = 0;
  for (let k = 1; k <= SUMMERS; k++) {
    const year = YEAR0 + k;
    const st = EVP.evolveStep(world, year, userKey, new Set(), ctx);
    world = st.pack;
    const club = world.clubs.find(c => (c.club_qid || c.club_wikipedia_title) === userKey);
    if (!club) throw new Error('el club usuario salió del mundo');

    /* purga de la libreta: quien ya no está en la plantilla (retirados —
       la retirada manda sobre el contrato) deja de comparecer */
    const vivos = new Set(club.squad.map(idOf));
    let retirados = 0;
    for (const key of [...libro.keys()]) {
      if (!vivos.has(key) && !libro.get(key).synthetic) { libro.delete(key); retirados++; }
    }

    const meds = club.squad.map(medOf);
    const squadAvg = meds.length ? meds.reduce((a, b) => a + b, 0) / meds.length : 65;

    /* los sintéticos envejecen fuera del mundo (edad en la libreta) */
    for (const [key, e] of libro) if (e.synthetic) e.age = (e.age || 24) + 1;

    /* comparecencia contractual del verano: expira contractEnd <= year */
    const expiran = [], renovados = [], salidas = [], salidasFrust = [];
    let sumDelta = 0, maxDelta = -99, nDelta = 0;
    club.squad.forEach(p => {
      const key = idOf(p);
      const e = libro.get(key);
      if (!e) return; // entrado al mundo sin ficha (no debería en la cuarentena)
      const med = medOf(p), age = p.age_in_season;
      const pot = Math.round((p.pcf || {}).potencial_max || med);
      if (e.contractEnd > year) return; // contrato vivo
      expiran.push({ key, med, age });
      if (CTR.shouldExit(key, year, med, age, squadAvg)) {
        salidas.push({ key, med, age, name: displayish(key) });
        if (med >= squadAvg - 6 && age < 30) salidasFrust.push({ key, med, age, name: displayish(key) });
        libro.delete(key); // se marcha libre — el hueco se rellena abajo
      } else {
        const years = CTR.yearsFor(med, age, pot, key + '|rnw|' + year);
        const wNew = marketWage(med, age);
        const d = Math.round((wNew - e.wage) * 10) / 10;
        sumDelta += d; if (d > maxDelta) maxDelta = d; nDelta++;
        renovados.push({ key, med, age, years, d });
        e.contractEnd = year + years;
        e.wage = wNew;
      }
    });

    /* relleno honesto del hueco: fichaje sintético con contrato fresco
       por las mismas bandas (el usuario real ficharía o promovería —
       lo que importa para la medida es la longitud del contrato nuevo) */
    let repuestos = 0;
    for (let i = 0; i < salidas.length + retirados; i++) {
      const key = 'syn' + (++synN) + '|' + clubName;
      const medRep = Math.round(squadAvg - 2), ageRep = 24;
      libro.set(key, {
        contractEnd: year + CTR.yearsFor(medRep, ageRep, medRep + 3, key),
        wage: marketWage(medRep, ageRep),
        synthetic: true, age: ageRep, med: medRep
      });
      repuestos++;
    }
    /* los sintéticos también comparecen al verano (los añado al cómputo
       de expiraciones desde el verano siguiente — viven solo en libreta) */
    for (const [key, e] of libro) {
      if (!e.synthetic) continue;
      if (e._medido === year) continue;
      if (e.contractEnd <= year) {
        expiran.push({ key, med: e.med, age: e.age, syn: true });
        if (CTR.shouldExit(key, year, e.med, e.age, squadAvg)) {
          salidas.push({ key, med: e.med, age: e.age });
          libro.delete(key);
        } else {
          const years = CTR.yearsFor(e.med, e.age, e.med, key + '|rnw|' + year);
          e.contractEnd = year + years;
          renovados.push({ key, med: e.med, age: e.age, years, d: 0 });
        }
      }
    }

    out.push({
      year,
      size: club.squad.length + repuestos,
      retirados,
      frustNames: salidasFrust.map(x => x.name + ' (' + x.med + ', ' + x.age + ')'),
      renovTop: renovados.slice().sort((a, b) => b.d - a.d)[0] || null,
      expirados: expiran.length,
      clave: expiran.filter(x => x.med >= squadAvg).length,
      jovenes: expiran.filter(x => x.age <= 24).length,
      veteranos: expiran.filter(x => x.age >= 30).length,
      renovados: renovados.length,
      salidas: salidas.length,
      salidasFrust: salidasFrust.length,
      deltaMedio: nDelta ? Math.round(sumDelta / nDelta * 100) / 100 : 0,
      deltaMax: nDelta ? maxDelta : 0,
      squadAvg: Math.round(squadAvg * 10) / 10
    });
  }
  return out;
}

/* ---------- PARTE A ---------- */
console.log('PARTE A — decisiones contractuales de la plantilla del usuario, 6 veranos, pipeline real');
for (const nombre of ['Málaga', 'Real Madrid']) {
  const rows = simulaClub(nombre);
  console.log('\n== ' + nombre + ' ==');
  console.log('verano, tamaño, expiran, deClave(med>=avg), joven24, vet30, renuevan, salenLibres, salenFrustración, costeMedioRenov, costeMáxRenov, mediaPlantilla');
  rows.forEach(r => {
    console.log([r.year, r.size, r.expirados, r.clave, r.jovenes, r.veteranos, r.renovados, r.salidas, r.salidasFrust, r.deltaMedio, r.deltaMax, r.squadAvg].join(', '));
    if (r.frustNames.length) console.log('   frustración: ' + r.frustNames.join(' | '));
    if (r.renovTop && r.renovTop.d >= 0.8) console.log('   renovación más cara: ' + displayish(r.renovTop.key) + ' +' + r.renovTop.d + '/sem');
  });
  const tot = rows.reduce((a, r) => ({ ex: a.ex + r.expirados, sa: a.sa + r.salidas, fr: a.fr + r.salidasFrust }), { ex: 0, sa: 0, fr: 0 });
  console.log(`TOTAL ${nombre}: ${tot.ex} expiraciones en 6 veranos (${(tot.ex / 6).toFixed(1)}/año), ${tot.sa} salidas libres automáticas de las cuales ${tot.fr} de frustración`);
}

/* ---------- PARTE B — empleados, Monte Carlo ---------- */
console.log('\nPARTE B — expiraciones de contrato de empleados por temporada (300 carreras × 8 años, 8 puestos)');
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const volPorAno = Array.from({ length: 8 }, () => []);
for (let run = 0; run < 300; run++) {
  const emps = Array.from({ length: 8 }, () => ri(2, 4));
  for (let y = 0; y < 8; y++) {
    let exp = 0;
    for (let i = 0; i < emps.length; i++) {
      emps[i] -= 1;
      if (emps[i] <= 0) { exp++; emps[i] = ri(2, 3); } // renovación automática actual a 2-3
    }
    volPorAno[y].push(exp);
  }
}
console.log('año de carrera, media de expiraciones, p90');
volPorAno.forEach((arr, y) => {
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const p90 = arr.slice().sort((a, b) => a - b)[Math.floor(arr.length * 0.9)];
  console.log(`${y + 1}, ${mean.toFixed(2)}, ${p90}`);
});
const totalMean = volPorAno.flat().reduce((a, b) => a + b, 0) / volPorAno.flat().length;
console.log('media global por temporada:', totalMean.toFixed(2));
