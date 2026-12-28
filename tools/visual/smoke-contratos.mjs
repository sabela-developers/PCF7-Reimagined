/* smoke-contratos.mjs — e2e del SLICE 9 de ENTRE-TEMPORADAS:
   CONTRATOS DE AÑOS para jugadores (petición expresa del usuario).
   · arranque: toda la plantilla firma en bandas (veterano 1-2, estrella
     4-5, protegido 3-4, rotación 2-3) y el payload las porta;
   · ficha cableada: la alineación trasplantada pinta el año, no el guion;
   · fichaje y promoción firman su contrato propio en el acto;
   · congelado salarial: quien no expira cobra en T+1 BIT A BIT lo de T
     aunque su media evolucione — el invariante del contrato;
   · expiración por cirugía con veredicto determinista reproducible:
     — salida libre garantizada (jugador sintético con nombre elegido
       para tirada baja + perfil veterano/prescindible),
     — renovación garantizada (nombre de tirada alta: pct máximo 85 nunca
       alcanza una tirada >90) con año nuevo en banda y revalúo salarial
       EXACTO a marketWage(med, edad) de la temporada nueva;
   · noticias del verano en el diario (renovación hasta {y} + salida libre);
   · migración de legados por las DOS vías: save/load sin contractEnd y
     contractEnd borrado antes del cierre (migración de continueSeason);
   · segunda transición: el congelado persiste dos veranos — no es de un
     solo uso — y el mundo sigue jugable.
   OJO harness: las SCREEN_VIEWS tapan el desk — cerrar alineación antes
   de navegar. La navegación real es por clics DOM, no PCF.app.open. */
import { chromium } from 'playwright-core';

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
const ok = m => console.log('  PASS', m);
const fail = m => { fails.push(m); console.log('  FAIL', m); };
const check = (cond, m) => { if (cond) ok(m); else fail(m); };
function done(m) {
  console.log('  FATAL', m);
  console.log('== errores JS: ' + errors.length + ' ==');
  errors.slice(0, 8).forEach(e => console.log('  ' + e));
  process.exit(1);
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

console.log('== arranque de carrera: La Liga 2000/01, Real Madrid ==');
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
await page.locator('.ts-club', { hasText: /madrid/i }).first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5000);

/* ---- arranque: asignación en bandas ---- */
const arranque = await page.evaluate(() => {
  const L = PCF.league, CTR = PCF.evolution.contracts;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const porPayload = {};
  (payload.squad || []).forEach(p => { porPayload[p.name] = p.contractEnd || null; });
  const detalle = L.state.squad.map(p => {
    const years = (p.contractEnd || 0) - 2000;
    let banda = 'rotacion';
    if ((p.age || 25) >= 30) banda = 'veterano';
    else if (p.med >= 82) banda = 'estrella';
    else if ((p.age || 99) <= 23) banda = 'joven';
    return { id: p.id, name: p.name, med: p.med, age: p.age, contractEnd: p.contractEnd || null, years, banda, wage: p.wage };
  });
  return {
    detalle,
    payloadConContratos: (payload.squad || []).filter(p => typeof p.contractEnd === 'number').length,
    payloadTotal: (payload.squad || []).length,
    porPayload,
    yearsForTest: {
      veterano: [1, 2].includes(CTR.yearsFor(85, 33, 85, 'test')),
      estrella: [4, 5].includes(CTR.yearsFor(85, 25, 88, 'test')),
      protegido: [3, 4].includes(CTR.yearsFor(70, 20, 82, 'test')),
      rotacion: [2, 3].includes(CTR.yearsFor(74, 26, 74, 'test')),
      veteranoMandaSobreEstrella: [1, 2].includes(CTR.yearsFor(88, 31, 90, 'test')),
    },
  };
});
if (!arranque.detalle.length) done('la plantilla de arranque está vacía');

const sinContrato = arranque.detalle.filter(p => !p.contractEnd);
check(sinContrato.length === 0, 'arranque: TODA la plantilla tiene contractEnd (' + arranque.detalle.length + ' jugadores)');
check(arranque.payloadConContratos === arranque.payloadTotal,
  'el payload de arranque porta los contratos (' + arranque.payloadConContratos + '/' + arranque.payloadTotal + ')');

let bandasMal = [];
arranque.detalle.forEach(p => {
  if (p.banda === 'veterano' && !(p.years >= 1 && p.years <= 2)) bandasMal.push(p.name + ' vet ' + p.years);
  if (p.banda === 'estrella' && !(p.years >= 4 && p.years <= 5)) bandasMal.push(p.name + ' est ' + p.years);
  if (p.banda === 'joven' && !(p.years >= 2 && p.years <= 4)) bandasMal.push(p.name + ' jov ' + p.years);
  if (p.banda === 'rotacion' && !(p.years >= 2 && p.years <= 3)) bandasMal.push(p.name + ' rot ' + p.years);
});
check(bandasMal.length === 0, 'las bandas del arranque son las del diseño (veterano 1-2, estrella 4-5, rotación 2-3)' + (bandasMal.length ? ' — MAL: ' + bandasMal.slice(0, 3).join('|') : ''));
const t = arranque.yearsForTest;
check(t.veterano && t.estrella && t.protegido && t.rotacion && t.veteranoMandaSobreEstrella, 'yearsFor reproduce las bandas del diseño y la edad manda sobre la estrella');

/* ---- ficha cableada: la alineación pinta el año, no el guion ---- */
await page.locator('[data-open="alineacion"]:visible').first().click();
await page.waitForTimeout(2500);
const ficha = await page.evaluate(() => {
  const fr = document.querySelector('[data-alipro]');
  if (!fr || !fr.contentWindow || !fr.contentWindow.PCFALI) return { montado: false };
  const A = fr.contentWindow.PCFALI;
  /* contrato post-trasplante DeepSeek (945a09f, sesión de pantallas): la
     plantilla vive en PL keyed por id de página (titulares + banquillo +
     fuera sembrados por seedAliPro), cada entrada con su campo contract —
     el viejo A.SQUAD.starters/bench/uncalled ya no existe. */
  const todos = Object.keys(A.PL || {}).map(k => A.PL[k]);
  return {
    montado: true,
    total: todos.length,
    conAnio: todos.filter(p => p.contract && p.contract !== '—').length,
    muestra: todos.slice(0, 3).map(p => p.name + ':' + p.contract),
  };
});
check(ficha.montado === true, 'iframe de alineación montado para la verificación de ficha');
check(ficha.montado && ficha.conAnio === ficha.total && ficha.total > 10,
  'la ficha pinta el AÑO de contrato en toda la plantilla, no el guion (' + ficha.conAnio + '/' + ficha.total + ' — ' + (ficha.muestra || []).join(', ') + ')');
/* cerrar la capa antes de seguir — el hit-test muere bajo #screen */
await page.keyboard.press('Escape');
await page.waitForTimeout(400);
await page.locator('[data-action="close-screen"]').first().click().catch(() => {});
await page.waitForTimeout(400);

/* ---- fichaje y promoción firman en el acto ----
   Desde el slice 15 la entrada puede decir que no (voluntad del jugador):
   el contrato que aquí se mide es el del fichaje ACEPTADO, así que se
   barre la agenda contra la misma gramática determinista que consume
   sign() — la pieza contractual no depende del azar de la primera fila. */
const gestion = await page.evaluate(() => {
  const L = PCF.league;
  const out = { fichaje: null, promocion: null };
  const REP = PCF.evolution && PCF.evolution.reputation;
  const seasonYear = parseInt(PCF.DATA.season, 10) || 2000;
  const rep = L.reputationInfo ? L.reputationInfo().rep : 60;
  const acepta = x => {
    if (!REP || typeof x.repOrigen !== 'number' || !isFinite(x.repOrigen)) return true;
    return REP.signRoll(x.id, seasonYear) < REP.signPct(rep, x.repOrigen, x.med);
  };
  const t = (PCF.DATA.transfers || []).find(x => x.scout !== 'inferior' && x.price <= L.state.budget && x.price <= L.state.money && acepta(x));
  if (t && L.sign(t.id) === true) {
    const f = L.state.squad.find(p => p.id === 'f' + t.id);
    if (f) out.fichaje = { name: f.name, contractEnd: f.contractEnd || null, years: (f.contractEnd || 0) - 2000, med: f.med, age: f.age };
  }
  const y = L.youthPool()[0];
  if (y && L.promote(y.id)) {
    const pr = L.state.squad.find(p => p.id === 'y' + y.id);
    if (pr) out.promocion = { name: pr.name, contractEnd: pr.contractEnd || null, years: (pr.contractEnd || 0) - 2000, age: pr.age };
  }
  return out;
});
check(gestion.fichaje && gestion.fichaje.contractEnd >= 2001 && gestion.fichaje.contractEnd <= 2005,
  'el fichaje firma su contrato en el acto (' + (gestion.fichaje ? gestion.fichaje.name + ' hasta ' + gestion.fichaje.contractEnd : 'sin fichaje') + ')');
check(gestion.promocion && gestion.promocion.contractEnd >= 2001 && gestion.promocion.contractEnd <= 2005,
  'la promoción de cantera firma su primer contrato (' + (gestion.promocion ? gestion.promocion.name + ' hasta ' + gestion.promocion.contractEnd : 'sin promoción') + ')');

/* ---- simular la temporada completa ---- */
await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
});
ok('temporada T1 simulada completa');

/* ---- cirugía determinista antes del cierre ---- */
const prep = await page.evaluate(() => {
  const L = PCF.league, S = L.state, EVH = PCF.evolution.hash;
  /* dos jugadores sintéticos con nombre elegido por tirada: el veredicto
     es determinista — hash(semilla + '|ctrx|2001') % 100 — y la semilla
     de un sin-qid es su nombre crudo. Buscamos nombres de tirada muy baja
     (salida asegurada con perfil veterano/prescindible) y muy alta
     (renovación asegurada: el pct máximo es 85, una tirada >90 renueva
     SIEMPRE). */
  const rollDe = nombre => EVH(nombre + '|ctrx|2001') % 100;
  let sale = null, queda = null;
  for (let i = 0; i < 500 && (!sale || !queda); i++) {
    const cand = 'Contratúrense Prueba' + i;
    const r = rollDe(cand);
    if (r < 5 && !sale) sale = { name: cand, roll: r };
    if (r > 92 && !queda) queda = { name: cand, roll: r };
  }
  if (!sale || !queda) return { broken: 'no se encontraron nombres de tirada extrema' };
  const usados = new Set(S.squad.map(p => p.num));
  let num = 40;
  const dorsal = () => { while (usados.has(num)) num++; return num++; };
  /* el que se marcha: 27 años (NI veterano ni joven — sin descuentos) y
     media 55, muy por debajo de la media de la plantilla: pct = 6+16 = 22,
     sobrado para una tirada <5. OJO: NO puede ser veterano de verdad —
     con 34+ la retirada del verano mandaría sobre el contrato y la
     salida libre no se produciría nunca (precedencia verificada por
     diseño). */
  S.squad.push({
    id: 'xx-salelibre', num: dorsal(), name: sale.name, short: sale.name, raw: sale.name,
    pos: 'DEF', med: 55, age: 27, nat: 'ESP', moral: 80, form: 90, injured: 0,
    wage: 1.1, contractEnd: 2001
  });
  /* el que renueva: rotación de 25 años — la tirada alta lo ata pase lo
     que pase; la renovación debe revaluar su salario a mercado */
  S.squad.push({
    id: 'xx-renueva', num: dorsal(), name: queda.name, short: queda.name, raw: queda.name,
    pos: 'MED', med: 70, age: 25, nat: 'ESP', moral: 80, form: 90, injured: 0,
    wage: 9.9, contractEnd: 2001
  });
  /* control congelado: contrato vivo más allá del verano — el salario NO
     se toca aunque la media evolucione. Joven para que la retirada no
     cruce dos transiciones. La clave es el nombre CRUDO en minúsculas —
     los ids runtime se re-acuñan en la transición. */
  const congelado = S.squad.find(p => p.pos !== 'POR' && (p.age || 30) < 27 && p.id !== 'xx-salelibre' && p.id !== 'xx-renueva');
  if (congelado) congelado.contractEnd = 2003;
  /* control migración: contractEnd borrado — la migración de
     continueSeason debe firmarle «hoy» entero en la transición */
  const migrado = S.squad.filter(p => p !== congelado && p.id !== 'xx-salelibre' && p.id !== 'xx-renueva')
    .find(p => p.pos !== 'POR' && (p.age || 30) < 30);
  if (migrado) delete migrado.contractEnd;
  return {
    sale, queda,
    congelado: congelado ? { key: String(congelado.raw || congelado.name).toLowerCase(), name: congelado.name, contractEnd: congelado.contractEnd, wage: congelado.wage, med: congelado.med } : null,
    migrado: migrado ? { key: String(migrado.raw || migrado.name).toLowerCase(), name: migrado.name, med: migrado.med, age: migrado.age } : null,
  };
});
if (prep.broken) done('cirugía rota: ' + prep.broken);
if (!prep.congelado || !prep.migrado) done('faltan controles de congelado/migración');
ok('cirugía lista: salida «' + prep.sale.name + '» (tirada ' + prep.sale.roll + '), renovación «' + prep.queda.name + '» (tirada ' + prep.queda.roll + '), congelado ' + prep.congelado.name + ', migrado ' + prep.migrado.name);

/* ---- transición — la página recarga sola ---- */
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}

await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
await page.waitForTimeout(800);
/* la directiva pregunta por el banquillo antes de viajar (F-13): con la
   mesa sin decidir, next-season solo abre la pantalla del futuro — se
   firma la renovación por la vía API, misma decisión que el usuario */
await page.evaluate(async () => {
  const L = PCF.league;
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
  if (L.boardPending && L.boardPending()) {
    const of = await L.boardOffersLoad();
    const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
    if (renov) L.boardSign(renov.id);
  }
});
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(5000);

/* ---- auditoría de T+1 ---- */
const t2 = await page.evaluate((prep) => {
  if (!window.PCF || !PCF.league) return null;
  const L = PCF.league, S = L.state;
  const porNombre = {};
  S.squad.forEach(p => { porNombre[String(p.raw || p.name).toLowerCase()] = p; });
  const sale = porNombre[prep.sale.name.toLowerCase()] || null;
  const queda = porNombre[prep.queda.name.toLowerCase()] || null;
  const congelado = porNombre[prep.congelado.key] || null;
  const migrado = porNombre[prep.migrado.key] || null;
  return {
    season: PCF.DATA.season,
    salePresente: !!sale,
    queda: queda ? { contractEnd: queda.contractEnd || null, wage: queda.wage, med: queda.med, age: queda.age, esperado: L.marketWage(queda.med, queda.age) } : null,
    congelado: congelado ? { contractEnd: congelado.contractEnd || null, wage: congelado.wage, med: congelado.med } : null,
    migrado: migrado ? { contractEnd: migrado.contractEnd || null } : null,
    sinContrato: S.squad.filter(p => !(typeof p.contractEnd === 'number')).length,
    news: S.news.map(n => n.key + '|' + JSON.stringify(n.params || {})).join('\n'),
    payload: (() => {
      const pl = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
      return {
        contracts: pl && pl.offseason && pl.offseason.contracts ? pl.offseason.contracts : null,
        squadSinWage: (pl && pl.squad ? pl.squad : []).filter(p => !(typeof p.wage === 'number')).length,
      };
    })(),
  };
}, prep);
if (!t2) done('la T+1 no arrancó tras la recarga');
check(t2.season === '2001/2002', 'la temporada nueva es 2001/2002');

/* salida libre: fuera de la plantilla, noticia en el diario y constancia
   en el payload. OJO: los nombres viajan por displayName (apellido en
   mayúsculas) — las comparaciones son insensibles a caso. */
const newsLow = t2.news.toLowerCase();
check(t2.salePresente === false, 'la salida libre abandonó la plantilla («' + prep.sale.name + '» no está)');
check(t2.news.includes('se marcha libre al terminar contrato') && newsLow.includes(prep.sale.name.toLowerCase()),
  'noticia de salida libre en el diario con su nombre');
check(t2.payload.contracts && (t2.payload.contracts.exits || []).some(x => String(x.name).toLowerCase() === prep.sale.name.toLowerCase()),
  'el payload offseason.contracts documenta la salida');

/* renovación: año nuevo en banda de rotación (2-3 → 2003/2004) y revalúo exacto a mercado */
if (!t2.queda) fail('el renovado no está en la plantilla de T+1');
else {
  check(t2.queda.contractEnd === 2003 || t2.queda.contractEnd === 2004,
    'la renovación firma año nuevo en banda de rotación (hasta ' + t2.queda.contractEnd + ')');
  check(Math.abs(t2.queda.wage - t2.queda.esperado) < 0.001,
    'el revalúo salarial es EXACTO a marketWage de la temporada nueva (' + t2.queda.wage + ' == ' + t2.queda.esperado + ', venía de 9.9 congelados falsos)');
  check(t2.queda.wage !== 9.9, 'el salario viejo NO sobrevive a la renovación — el congelado muere al firmar');
}
check(t2.news.includes('renueva su contrato con el club hasta') && newsLow.includes(prep.queda.name.toLowerCase()),
  'noticia de renovación en el diario con su nombre');
check(t2.payload.contracts && (t2.payload.contracts.renewed || []).some(x => String(x.name).toLowerCase() === prep.queda.name.toLowerCase()),
  'el payload offseason.contracts documenta la renovación');

/* congelado: bit a bit aunque la media evolucione */
if (!t2.congelado) fail('el control congelado no está en T+1 (¿retirada?)');
else {
  check(t2.congelado.contractEnd === prep.congelado.contractEnd,
    'el contrato vivo cruza con su año intacto (' + t2.congelado.contractEnd + ')');
  check(Math.abs(t2.congelado.wage - prep.congelado.wage) < 0.001,
    'INVARIANTE del congelado: cobra BIT A BIT lo de T (' + t2.congelado.wage + ' == ' + prep.congelado.wage + ') aunque la media evolucionó ' + prep.congelado.med + ' -> ' + t2.congelado.med);
}

/* migración de continueSeason: firmado «hoy» entero, nunca expirado ya */
if (!t2.migrado) fail('el control migrado no está en T+1');
else check(typeof t2.migrado.contractEnd === 'number' && t2.migrado.contractEnd > 2001,
  'la migración de continueSeason firma «hoy» entero (hasta ' + t2.migrado.contractEnd + '), nunca expirado en el mismo verano');
check(t2.sinContrato === 0, 'TODA la plantilla de T+1 tiene contrato (sin huecos: ' + t2.sinContrato + ')');

/* migración save/load de legados: borrado en vivo + grabar + cargar */
const migLoad = await page.evaluate(() => {
  const L = PCF.league, S = L.state;
  const p = S.squad.find(x => x.pos !== 'POR');
  if (!p) return { broken: 'sin jugador' };
  delete p.contractEnd;
  const nombre = p.raw || p.name;
  if (!L.save()) return { broken: 'save falló' };
  if (!L.load()) return { broken: 'load falló' };
  const q = PCF.league.state.squad.find(x => (x.raw || x.name) === nombre);
  return { nombre, contractEnd: q ? q.contractEnd || null : null };
});
check(migLoad.contractEnd != null && migLoad.contractEnd > 2001,
  'la migración save/load firma al legado sin contractEnd (' + (migLoad.nombre || '?') + ' hasta ' + migLoad.contractEnd + ')');

/* ---- segunda transición: no es de un solo uso ---- */
await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
});
ok('temporada T+1 simulada completa');
const prep2 = await page.evaluate((prep) => {
  const S = PCF.league.state;
  const keyOf = p => String(p.raw || p.name).toLowerCase();
  const congelado = S.squad.find(p => keyOf(p) === prep.congelado.key);
  /* el congelado sigue con contrato vivo (2003 > 2002): debe cruzar otra
     vez bit a bit — es la prueba de los dos veranos */
  return {
    congelado: congelado ? { key: prep.congelado.key, contractEnd: congelado.contractEnd || null, wage: congelado.wage } : null,
    renovado: (() => {
      const q = S.squad.find(p => keyOf(p) === prep.queda.name.toLowerCase());
      return q ? { contractEnd: q.contractEnd || null, wage: q.wage } : null;
    })(),
  };
}, prep);
if (!prep2.congelado) done('el congelado no sobrevivió a T+1 (¿retirada inesperada? — revisar)');
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}
await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
await page.waitForTimeout(800);
/* la directiva pregunta por el banquillo antes de viajar (F-13): con la
   mesa sin decidir, next-season solo abre la pantalla del futuro — se
   firma la renovación por la vía API, misma decisión que el usuario */
const mesa2 = await page.evaluate(async () => {
  const L = PCF.league;
  let firmada = null;
  if (L.boardPending && L.boardPending()) {
    const of = await L.boardOffersLoad();
    const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
    if (renov) { L.boardSign(renov.id); firmada = renov.id; }
  }
  return { pend: L.boardPending ? L.boardPending() : null, firmada,
    hayBoton: !!document.querySelector('[data-action="next-season"]'),
    pantalla: (document.querySelector('#screen:not([hidden]) #scr-title') || {}).textContent || null };
});
console.log('  DIAG transición 2:', JSON.stringify(mesa2));
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(5000);

const t3 = await page.evaluate((ctx) => {
  if (!window.PCF || !PCF.league) return null;
  const S = PCF.league.state;
  const congelado = S.squad.find(p => String(p.raw || p.name).toLowerCase() === ctx.prep2.congelado.key);
  return {
    season: PCF.DATA.season,
    jugadores: S.squad.length,
    sinContrato: S.squad.filter(p => !(typeof p.contractEnd === 'number')).length,
    congelado: congelado ? { contractEnd: congelado.contractEnd || null, wage: congelado.wage } : null,
    ev: S.ev,
  };
}, { prep2 });
if (!t3) done('la T+2 no arrancó');
check(t3.season === '2002/2003', 'la tercera temporada es 2002/2003 — el mundo sigue girando');
check(t3.sinContrato === 0 && t3.jugadores > 10, 'T+2 arranca con plantilla completa contratada (' + t3.jugadores + ' jugadores)');
if (t3.congelado) {
  check(t3.congelado.contractEnd === prep.congelado.contractEnd && Math.abs(t3.congelado.wage - prep.congelado.wage) < 0.001,
    'el congelado atraviesa DOS veranos bit a bit (hasta ' + t3.congelado.contractEnd + ', wage ' + t3.congelado.wage + ')');
} else {
  /* si expiró por fin de contrato natural (2003 <= 2002 es falso — no
     debería) o retirada, no es fallo del congelado pero hay que decirlo */
  fail('el congelado no llegó a T+2 pese a tener contrato vivo hasta ' + prep.congelado.contractEnd);
}

console.log('\n== errores JS: ' + errors.length + ' ==');
errors.slice(0, 8).forEach(e => console.log('  ' + e));
console.log('== resultado: ' + (fails.length === 0 && errors.length === 0 ? 'PASS TOTAL' : 'FAILS ' + fails.length + ' / errores ' + errors.length) + ' ==');
await browser.close();
process.exit(fails.length === 0 && errors.length === 0 ? 0 : 1);
