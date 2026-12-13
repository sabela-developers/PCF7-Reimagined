/* mide-cesiones-conversion-ia.mjs — INSTRUMENTO DE MEDICIÓN de la
   CONVERSIÓN DE LAS CESIONES IA-IA DE LA COMPOSICIÓN (primera pieza de la
   cola del relevo tras el slice 24: la textura de verano invisible hoy —
   las cesiones entre clubes IA de la composición no tienen desenlace de
   compra en el club destino). NO es un smoke ni toca el juego: es la sonda
   que alimenta el diseño cerrado, siguiendo el protocolo del tronco
   (medición con instrumento versionado → diseño cerrado documentado →
   implementación solo si la evidencia lo sostiene). Si la medición dice
   que la pieza YA EMERGE por construcción, no es de magnitud o no tiene
   censo honesto, queda documentado aquí y en §6 y se pasa al siguiente
   candidato.

   Bloques en una sola corrida:
   · A — la evidencia real reutilizada de la familia (lo imprime antes el
     extractor python mide-cesiones-compra-saliente-real.py sobre pcf7.db):
     conversión joven por dirección, frecuencia por verano y textura del
     convertido. La dirección estructuralmente relevante para la cesión IA
     de la composición es intra-primera/bajada de fuerza: propietario más
     fuerte → destino más débil.
   · B — el censo vivo de la composición: cuántas cesiones IA-IA de verano
     salen temporada a temporada en el arco 2000/01→T+10 con la
     evolution.js viva (mercado de invierno real incluido), qué edad/media
     tienen, qué volumen dejan en el diario y cuántas cesiones de invierno
     existen pero no pueden convertir por construcción.
   · C — el desenlace HOY: para cada cohorte de cesiones de verano, qué
     pasa al volver en el paso siguiente — se queda en el propietario, el
     mercado lo vende a otro club, se re-cede, o el mercado lo vende
     INCIDENTALMENTE al club de cesión. La pregunta decisiva es si la
     conversión al destino ya emerge a tasa honesta o es ruido/cero.
   · D — brazos de regla candidatos, sin tocar motor: una puerta hash de
     conversión preacordada al volver, con las guardas posicionales del
     mercado y protección de reventa en el mismo verano. Se mide la tasa
     final, el volumen por verano, la distribución 0/1/2+, el precio que
     la gramática plana tasada mostraría y la textura de los convertidos.

   Uso: node tools/visual/mide-cesiones-conversion-ia.mjs  (requiere
   python en PATH — el pipeline ETL del proyecto es python, garantía de
   la casa; 'nodb' omite el bloque A). */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { loadIntlByYearRange } from './oracle-intl.mjs';

const require = createRequire(import.meta.url);

/* ---------- BLOQUE A: extractor python sobre la SQLite de verdad ---------- */
if (process.argv.includes('nodb')) console.log('(bloque A omitido — bandera nodb; la evidencia real no cambia)\n');
else {
  console.log('(bloque A vía python tools/visual/mide-cesiones-compra-saliente-real.py — evidencia reutilizable del slice 24)\n');
  execSync('python tools/visual/mide-cesiones-compra-saliente-real.py', { stdio: 'inherit' });
}

/* ---------- preparación node ---------- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EV = globalThis.PCF.evolution;
const EVP = EV.pack;
const seed00 = require('../../public/data/seasons/ESP-LL-2000-01.json');
const intlByYear = loadIntlByYearRange(2000, 2011);

const keyOf = c => c.club_qid || c.club_wikipedia_title;
const medOf = p => Math.round((p.pcf || {}).media || 60);
const potOf = p => Math.round((p.pcf || {}).potencial_max || medOf(p));
const ageOf = p => p.age_in_season == null ? 25 : p.age_in_season;
const idOf = p => p.qid || p.name;
const FLOOR = { POR: 1, DEF: 4, MED: 4, DEL: 2 };
const TARGET = { POR: 3, DEF: 7, MED: 8, DEL: 4 };
const SLOTS = { POR: 1, DEF: 4, MED: 4, DEL: 2 };

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) & 0x7fffffff;
  return h;
}
function marketPriceFlat(med, key) {
  const h = hashStr(String(key)) % 100;
  const base = (med - 60) * 40 - 380 + (med >= 90 ? (med - 89) * 60 : 0);
  return Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5);
}
function dorsalMedido(p, squad) {
  const usados = new Set((squad || []).map(x => x.shirt).filter(n => typeof n === 'number'));
  if (typeof p.shirt === 'number' && p.shirt > 0 && !usados.has(p.shirt)) return p;
  let libre = 1;
  while (usados.has(libre)) libre++;
  return { ...p, shirt: libre };
}
function stats(vals) {
  const a = vals.slice().sort((x, y) => x - y);
  const q = x => a.length ? a[Math.min(a.length - 1, Math.floor(x * a.length))] : 0;
  const avg = a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  return { n: a.length, avg, p10: q(.1), p25: q(.25), med: q(.5), p75: q(.75), p90: q(.9), max: a.length ? a[a.length - 1] : 0 };
}
function pct(n, d) { return d ? Math.round(1000 * n / d) / 10 : 0; }
function fmtPct(n, d) { return n + '/' + d + ' = ' + pct(n, d) + '%'; }

function proxyRuntime(club) {
  return (club.squad || []).map((p, i) => ({
    id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
    med: medOf(p), age: ageOf(p), nat: p.nationality,
    f: p.f || null, params: (p.pcf || {}).params || null,
  }));
}

/* ======================================================================
   CORRIDA DE COMPOSICIÓN VIVA — paso a paso, con mercado de invierno y
   regen, fiel al hilo de packboot. No hace falta rotar ascensos para la
   pregunta: transferMarket/loanPass viven dentro de la composición de
   clubes REALES de la semilla y son agnósticos a la división jugada; la
   cuarentena del usuario sí se respeta. Documentado, no escondido.
   rule: null para el mundo de hoy, o { rate } para el brazo de puerta
   hash de conversión. La implementación del brazo es un gancho de
   medición en marketFn: la conversión se ejecuta ANTES del mercado,
   con las guardas posicionales del mercado, protección contra reventa
   en el mismo verano y devolución del movimiento en la lista de
   traspasos — exactamente la forma que tendría la pieza minimalista.
   ====================================================================== */
function corridaConversion(userKey, years, rule) {
  const clubSeed = seed00.clubs.find(c => keyOf(c) === userKey) || seed00.clubs[0];
  const runtimeProxy = proxyRuntime(clubSeed);
  const pool = EVP.namePoolOf(seed00);
  const ctx = {
    pool,
    taken: new Set(pool.realNames),
    mineNames: new Set(runtimeProxy.map(p => String(p.name).toLowerCase())),
    loans: new Map(),
    winterSeen: new Set(),
    intlByYear,
  };
  /* El runtime compacto guarda el qid dentro de id ('Q…'), no en un
     campo qid propio. La primera versión del instrumento leía p.qid y
     dejaba mine vacío: los jugadores reales del usuario seguían dentro
     de la composición manual y, peor, no alimentaban bannedIds del
     invierno — un mundo de medición demasiado permisivo. evolvePack sí
     extrae el qid del id; aquí se reproduce exactamente esa conciliación. */
  const mine = new Set(runtimeProxy.map(p => {
    const m = /Q\d+/.exec(String(p.id || ''));
    return m ? m[0] : null;
  }).filter(Boolean));
  let mundo = JSON.parse(JSON.stringify(seed00));
  const loanHist = new Map();       // year de la cesión -> Map(id -> move)
  const outcomes = [];
  const yearStats = [];
  const conversionMoves = [];
  const doorFailures = [];
  const convertedNow = new Set();   // protegidos de reventa y re-cesión en el verano de la conversión

  function conversionGate(loan, year) {
    if (!rule) return false;
    const id = loan.qid || loan.name;
    /* La puerta representa la opción preacordada en el verano de la
       cesión: jugador+destino+año de la cesión. Se evalúa al volver,
       pero no depende de nada posterior — recomponer el mundo la
       reproduce bit a bit. rate va en porcentaje entero. */
    return EV.hash(id + '|cnvia|' + loan.to + '|' + loan.year) % 100 < rule.rate;
  }

  function marketFnFactory(year) {
    if (!rule) return null;
    return (clubsOut, yy, userClubKey, protIds) => {
      const byKey = {};
      clubsOut.forEach(c => { byKey[keyOf(c)] = c; });
      const prev = loanHist.get(year - 1) || new Map();
      const convMoves = [];
      const protectedNow = new Set();
      convertedNow.clear();
      prev.forEach(loan => {
        const id = loan.qid || loan.name;
        if (!conversionGate(loan, year)) return;
        const src = byKey[loan.from];
        const dst = byKey[loan.to];
        if (!src || !dst) return;
        const ix = (src.squad || []).findIndex(p => idOf(p) === id);
        if (ix < 0) return;   // no volvió al mundo (unicidad del usuario): honesto
        const p = src.squad[ix];
        const cntSrc = (src.squad || []).filter(x => x.position === p.position).length;
        const cntDst = (dst.squad || []).filter(x => x.position === p.position).length;
        if (cntSrc - 1 < (FLOOR[p.position] || 0)) { doorFailures.push({ year, id, cause: 'suelo-origen' }); return; }
        if (cntDst >= (TARGET[p.position] || 99) + 2) { doorFailures.push({ year, id, cause: 'hueco-destino' }); return; }
        src.squad = src.squad.filter((_, j) => j !== ix);
        const placed = dorsalMedido(p, dst.squad || []);
        dst.squad.push(placed);
        protectedNow.add(id);
        convertedNow.add(id);
        convMoves.push({
          name: p.name, qid: p.qid || null, med: medOf(p), age: ageOf(p), pos: p.position,
          from: loan.from, to: loan.to,
          fromName: src.club_name || loan.fromName || loan.from,
          toName: dst.club_name || loan.toName || loan.to,
          conversion: 1,
        });
      });
      const prot = new Set([...(protIds || []), ...protectedNow]);
      const normal = EVP.transferMarket(clubsOut, yy, userClubKey, prot);
      return convMoves.concat(normal);
    };
  }

  /* La re-cesión inmediata del convertido no es el desenlace medido de la
     era: la conversión es que el destino se queda al futbolista. El brazo
     la protege enmascarando SOLO la edad durante la llamada a loanPass —
     el jugador sigue contando en la plantilla y en los huecos, pero no es
     candidato (18-23) en ese verano. Es el modelo exacto de la protección
     minimalista que la implementación tendría que hacer explícita. */
  function loanFnFactory(year) {
    if (!rule) return null;
    return (clubsOut, yy, userClubKey) => {
      const tocados = [];
      if (convertedNow.size) {
        clubsOut.forEach(c => (c.squad || []).forEach(pl => {
          if (convertedNow.has(idOf(pl)) && (pl.age_in_season == null || pl.age_in_season <= 23)) {
            tocados.push([pl, pl.age_in_season]);
            pl.age_in_season = 24;
          }
        }));
      }
      try {
        return EVP.loanPass(clubsOut, yy, userClubKey);
      } finally {
        tocados.forEach(([pl, edad]) => { pl.age_in_season = edad; });
      }
    };
  }

  for (let k = 1; k <= years; k++) {
    const year = 2000 + k;
    const returningRegs = new Map(ctx.loans);
    const mf = marketFnFactory(year);
    const lf = loanFnFactory(year);
    if (mf) ctx.marketFn = mf; else delete ctx.marketFn;
    if (lf) ctx.loanFn = lf; else delete ctx.loanFn;
    const st = EVP.evolveStep(mundo, year, userKey, mine, ctx);
    mundo = st.pack;
    delete ctx.marketFn;
    delete ctx.loanFn;

    /* Registrar la cohorte nueva de cesiones de verano. */
    const lmap = new Map();
    (st.loanMoves || []).forEach(m => lmap.set(m.qid || m.name, { ...m, year }));
    loanHist.set(year, lmap);

    /* Desenlace de la cohorte anterior: las devoluciones efectivamente
       procesadas en este paso son returningRegs. El movimiento de
       conversión del brazo viene marcado; en el mundo de hoy contamos
       también la venta incidental al club de cesión. */
    returningRegs.forEach((reg, id) => {
      const loan = (loanHist.get(year - 1) || new Map()).get(id);
      if (!loan) return;
      const sale = (st.moves || []).find(m => (m.qid || m.name) === id && m.from === reg.owner) || null;
      const conversion = !!(sale && sale.to === loan.to);
      const reloan = (st.loanMoves || []).find(m => (m.qid || m.name) === id) || null;
      const clubNow = (mundo.clubs || []).find(c => (c.squad || []).some(p => idOf(p) === id)) || null;
      const keyNow = clubNow ? keyOf(clubNow) : null;
      const plNow = clubNow ? (clubNow.squad || []).find(p => idOf(p) === id) || null : null;
      const medNow = plNow ? medOf(plNow) : loan.med;
      let rankDest = 0;
      if (conversion && clubNow && keyNow === loan.to) {
        const orden = (clubNow.squad || []).filter(p => p.position === loan.pos).sort((a, b) => medOf(b) - medOf(a));
        rankDest = orden.findIndex(p => idOf(p) === id) + 1;
      }
      const out = {
        loanYear: loan.year, returnYear: year, id,
        name: loan.name, pos: loan.pos, age0: loan.age, med0: loan.med,
        from: loan.from, to: loan.to, fromName: loan.fromName, toName: loan.toName,
        saleTo: sale ? sale.to : null,
        conversion,
        explicit: !!(sale && sale.conversion),
        incidental: !!(sale && !sale.conversion && sale.to === loan.to),
        soldOther: !!(sale && sale.to !== loan.to),
        reloanTo: reloan ? reloan.to : null,
        reloanSame: !!(reloan && reloan.to === loan.to),
        reloanOther: !!(reloan && reloan.to !== loan.to),
        keyNow,
        medNow,
        rankDest,
        enOnceDest: rankDest > 0 && rankDest <= (SLOTS[loan.pos] || 2),
        enRotDest: rankDest > 0 && rankDest <= Math.ceil((SLOTS[loan.pos] || 2) * 1.5),
        staysOwner: keyNow === loan.from,
        inDestNow: keyNow === loan.to,
      };
      outcomes.push(out);
      if (conversion) conversionMoves.push({ ...out, price: marketPriceFlat(medNow, id) });
    });

    const wm = st.winterMoves || [];
    yearStats.push({
      year,
      summerLoans: (st.loanMoves || []).length,
      transfers: (st.moves || []).length,
      explicitConversions: (st.moves || []).filter(m => m.conversion).length,
      winterIntraLoans: wm.filter(m => m.type === 'loan').length,
      winterExternalLoans: wm.filter(m => m.type === 'xloan').length,
      winterMoves: wm.length,
    });
  }
  return { mundo, outcomes, yearStats, conversionMoves, doorFailures, ctx };
}

function resumenCorrida(nombre, r) {
  console.log('\n  ' + nombre);
  console.log('    verano: cesiones IA-IA por año ' + r.yearStats.map(x => x.summerLoans).join('/')
    + ' (media ' + (r.yearStats.reduce((a, x) => a + x.summerLoans, 0) / r.yearStats.length).toFixed(1) + ')');
  console.log('    mercado interior: traspasos por año ' + r.yearStats.map(x => x.transfers).join('/'));
  const winterIntra = r.yearStats.reduce((a, x) => a + x.winterIntraLoans, 0);
  const winterExt = r.yearStats.reduce((a, x) => a + x.winterExternalLoans, 0);
  console.log('    invierno: ' + winterIntra + ' cesiones intra-liga + ' + winterExt + ' externas en ' + r.yearStats.length
    + ' pasos — textura de media temporada, sin propiedad que convertir por construcción');
  const o = r.outcomes;
  const total = o.length;
  const conv = o.filter(x => x.conversion);
  const inc = o.filter(x => x.incidental);
  const explicit = o.filter(x => x.explicit);
  const soldOther = o.filter(x => x.soldOther);
  const reSame = o.filter(x => !x.conversion && !x.soldOther && x.reloanSame);
  const reOther = o.filter(x => !x.conversion && !x.soldOther && x.reloanOther);
  const stays = o.filter(x => x.staysOwner);
  const inDest = o.filter(x => x.inDestNow);
  console.log('    desenlace de ' + total + ' devoluciones medidas:');
  console.log('      conversión al club de cesión: ' + fmtPct(conv.length, total)
    + ' (explícita ' + explicit.length + ', incidental ' + inc.length + ')');
  console.log('      vendido a OTRO club: ' + fmtPct(soldOther.length, total)
    + ' | re-cedido al mismo destino: ' + fmtPct(reSame.length, total)
    + ' | re-cedido a otro: ' + fmtPct(reOther.length, total)
    + ' | sigue en el propietario tras el verano: ' + fmtPct(stays.length, total));
  console.log('      presente en el club de cesión al arrancar la temporada siguiente: ' + fmtPct(inDest.length, total)
    + ' — incluye conversión y re-cesión, no solo propiedad');
  const porCohorte = [];
  for (let y = 2001; y <= 2010; y++) {
    const co = o.filter(x => x.loanYear === y);
    if (co.length) porCohorte.push(y + ':' + co.filter(x => x.conversion).length + '/' + co.length);
  }
  console.log('      conversiones por cohorte de cesión: ' + porCohorte.join('  '));
  return { total, conv, soldOther, reSame, reOther, stays, inDest };
}

console.log('\n' + '='.repeat(76));
console.log('BLOQUE B/C — censo vivo y desenlace HOY de las cesiones IA-IA');
console.log('(evolution.js viva, semilla 2000/01, mercado de invierno real, T+10)');
console.log('='.repeat(76));

const NUMA = 'Q12158';
const MAD = 'Q8682';
const baseN = corridaConversion(NUMA, 11, null);
const baseM = corridaConversion(MAD, 11, null);
/* Contrafactual pre-slice en la evolution.js ya implementada: una puerta
   de rate 0 no convierte a nadie, pero el simple hecho de sustituir
   marketFn/loanFn apaga la conversión de serie por la semántica cerrada
   de los ganchos. Así se mide el mundo anterior sin mantener una copia
   vieja del motor. */
const legacyN = corridaConversion(NUMA, 11, { rate: 0 });
const legacyM = corridaConversion(MAD, 11, { rate: 0 });
const legN = resumenCorrida('CONTROL PRE-SLICE — Numancia usuario, conversión de serie apagada', legacyN);
const legM = resumenCorrida('CONTROL PRE-SLICE — Real Madrid usuario, conversión de serie apagada', legacyM);
const resN = resumenCorrida('ARCO PRINCIPAL — Numancia usuario (cuarentena de un modesto)', baseN);
const resM = resumenCorrida('SENSIBILIDAD — Real Madrid usuario (cuarentena de un grande)', baseM);

console.log('\n  Lectura estructural del censo:');
console.log('    · loanPass es el único canal de cesiones IA-IA de VERANO: mueve de');
console.log('      verdad al jugador dentro de los clubes reales de la composición.');
console.log('    · las cesiones de invierno son sombra de media temporada y vuelven');
console.log('      dentro del mismo paso: no tienen ventana de conversión propia.');
console.log('    · los sintéticos de ascensos no existen dentro de la composición:');
console.log('      quedan fuera del censo por construcción, no por omisión.');
console.log('    · el mercado interior IA tasado en packboot es solo presentación:');
console.log('      marketPriceFlat alimenta noticias/volumen; ningún club IA tiene');
console.log('      caja ni se mueve dinero real. Una conversación honesta de dinero');
console.log('      IA-IA tiene que seguir exactamente esa misma gramática.');

console.log('\n' + '='.repeat(76));
console.log('BLOQUE D — brazos de puerta de conversión candidatos');
console.log('='.repeat(76));

const arms = [8, 10, 12, 14, 16, 18].map(rate => ({ rate, r: corridaConversion(NUMA, 11, { rate }) }));
arms.forEach(({ rate, r }) => {
  const o = r.outcomes;
  const total = o.length;
  const conv = o.filter(x => x.conversion);
  const inc = o.filter(x => x.incidental);
  const exp = o.filter(x => x.explicit);
  const soldOther = o.filter(x => x.soldOther);
  console.log('\n  BRAZO puerta ' + rate + '% — resultado compuesto en el mundo recomputado:');
  console.log('    conversión total: ' + fmtPct(conv.length, total)
    + ' (explícita ' + fmtPct(exp.length, total) + ', incidental residual ' + fmtPct(inc.length, total) + ')'
    + ' | ventas a otro club ' + fmtPct(soldOther.length, total));
  const porAno = [];
  for (let y = 2001; y <= 2010; y++) {
    const co = o.filter(x => x.loanYear === y);
    if (co.length) porAno.push({ y, conv: co.filter(x => x.conversion).length, n: co.length });
  }
  console.log('    cohortes: ' + porAno.map(x => x.y + ':' + x.conv + '/' + x.n).join('  '));
  const dist = { 0: 0, 1: 0, 2: 0, 3: 0 };
  porAno.forEach(x => { dist[Math.min(3, x.conv)]++; });
  console.log('    veranos con 0/1/2/3+ conversiones: ' + dist[0] + '/' + dist[1] + '/' + dist[2] + '/' + dist[3]
    + ' — la textura debe ser mayoritariamente 0-1 por verano de liga, no una exacción');
  const meds = stats(conv.map(x => x.med0));
  const edades = stats(conv.map(x => x.age0));
  const precios = stats(r.conversionMoves.map(x => x.price));
  const medsNow = stats(conv.map(x => x.medNow || x.med0));
  const ranks = stats(conv.map(x => x.rankDest || 0));
  const once = conv.filter(x => x.enOnceDest).length;
  const rot = conv.filter(x => x.enRotDest).length;
  console.log('    convertidos: n ' + conv.length + ' | med inicial mediana ' + meds.med + ' (p10 ' + meds.p10 + ', p90 ' + meds.p90 + ')'
    + ' | med al convertir mediana ' + medsNow.med + ' | edad mediana ' + edades.med + ' | precio tasado mediana ' + precios.med + ' (p90 ' + precios.p90 + ')');
  console.log('    textura de minutos en el destino: rango mediano en su demarcación ' + ranks.med
    + ' | entraría en el once del espejo ' + fmtPct(once, conv.length) + ' | once+rotación ' + fmtPct(rot, conv.length)
    + ' — la era dice que el convertido JUEGA; la guarda de cesión ya exigía encaje para jugar');
  console.log('    volumen de mercado interior por año: ' + r.yearStats.map(x => x.transfers).join('/')
    + ' | conversiones explícitas contadas como traspaso: ' + r.yearStats.map(x => x.explicitConversions).join('/'));
  if (r.doorFailures.length) {
    const causes = {};
    r.doorFailures.forEach(x => { causes[x.cause] = (causes[x.cause] || 0) + 1; });
    console.log('    puertas que no ejecutan por guardas del mercado: ' + JSON.stringify(causes));
  } else {
    console.log('    puertas que no ejecutan por guardas del mercado: ninguna en este arco');
  }
  const inmediatos = conv.filter(x => x.reloanTo);
  if (inmediatos.length) console.log('    OJO: convertidos re-cedidos en el mismo verano por la gramática actual: ' + inmediatos.length
    + ' — si la magnitud importa, la implementación necesita protección de re-cesión');
});

/* Sensibilidad del brazo central con la cuarentena del grande: la tasa no
   debe depender del club usuario — solo cambia qué clubes están vetados. */
[12, 14, 16].forEach(rate => {
  const sens = corridaConversion(MAD, 11, { rate });
  const so = sens.outcomes;
  const scon = so.filter(x => x.conversion);
  const partes = [];
  for (let y = 2001; y <= 2010; y++) {
    const co = so.filter(x => x.loanYear === y);
    if (co.length) partes.push(y + ':' + co.filter(x => x.conversion).length + '/' + co.length);
  }
  console.log('\n  SENSIBILIDAD brazo ' + rate + '% con Real Madrid usuario: conversión total '
    + fmtPct(scon.length, so.length) + ' | ventas a otro club ' + fmtPct(so.filter(x => x.soldOther).length, so.length)
    + ' | cohortes ' + partes.join('  '));
});

/* Reproducibilidad del instrumento: la composición es determinista por
   construcción, así que la firma del brazo central tiene que ser idéntica
   en dos corridas. Es control de sanidad del gancho, no aserción nueva. */
{
  const a = corridaConversion(NUMA, 11, { rate: 12 });
  const b = corridaConversion(NUMA, 11, { rate: 12 });
  const firma = r => JSON.stringify(r.outcomes.map(x => [x.id, x.loanYear, x.conversion, x.saleTo, x.reloanTo, x.keyNow]));
  console.log('\n  reproducibilidad node del brazo 12%: ' + (firma(a) === firma(b) ? 'bit a bit idéntica' : 'DIVERGE — error del instrumento'));
}

console.log('\n' + '='.repeat(76));
console.log('CASOS PARA LEER LA TEXTURA — mundo de hoy y brazo central');
console.log('='.repeat(76));
function imprimeCasos(o, n, titulo) {
  console.log('\n  ' + titulo);
  o.filter(x => x.conversion).slice(0, n).forEach(x => {
    console.log('   · ' + x.name + ' (' + x.pos + ', med ' + x.med0 + ', ' + x.age0 + ' años) '
      + x.fromName + ' → ' + x.toName + ' — cesión ' + x.loanYear + ', conversión ' + x.returnYear
      + (x.incidental ? ' [incidental del mercado]' : ' [puerta explícita]'));
  });
}
imprimirCasos(baseN.outcomes, 8, 'conversiones incidentales del mundo de hoy (Numancia):');
function imprimirCasos(outcomes, n, titulo) { imprimeCasos(outcomes, n, titulo); }
if (arms.length) imprimeCasos(arms[2].r.outcomes, 10, 'conversiones del brazo 12% (muestra):');

console.log('\nFIN MEDICIÓN — lectura de diseño:');
console.log('  · Si el mundo de hoy ya convierte al destino a tasa honesta, la pieza');
console.log('    queda descartada por EMERGE y se documenta el salto.');
console.log('  · Si la conversión al destino es cero/ruido pero el censo de cesiones');
console.log('    sostiene ~1 conversión por verano a las tasas de la era, el diseño');
console.log('    debe ser un movimiento real de composición contado por la gramática');
console.log('    de traspasos ya existente — sin canal de dinero IA nuevo.');
console.log('  · La distribución 0/1/2+ por verano y las guardas/re-cesiones deciden');
console.log('    los parámetros exactos ANTES de cerrar §6.');
