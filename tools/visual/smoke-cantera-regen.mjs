/* smoke-cantera-regen.mjs — e2e del SLICE 5 de ENTRE-TEMPORADAS:
   regeneración de cantera a medio plazo (la deuda viva del tronco).

   ANTES de este ladrillo el pipeline de debutantes reales se agotaba en
   T+3 de la semilla (La Liga 2000/01 no tiene debuts reales más allá de
   2003) y el mundo moría de viejo: medido en node, 438 profesionales en
   T+4 caían a 270 en T+10 con plantillas mínimas de 8. Ahora cada club
   repone su cantera con hornadas sintéticas honestas (sin qid ni hechos,
   nombres recombinados del pool real, `syn: true` en el pack) que
   debutan por la MISMA maquinaria que los reales — la transición
   real→sintético es gradual, no un acantilado.

   Oráculo en node con la propia evolution.js (composición exacta del
   mundo divergente con la plantilla semilla del Madrid como proxy —
   los debuts no dependen de la plantilla del usuario mientras no se
   fiche a nadie):
     2001: 15 debuts (0 sintéticos — pipeline real intacto)
     2002: 24 debuts (19 reales + 2 sintéticos de rivales + 3 propios)
     2003: 29 debuts (18 reales + 9 sintéticos de rivales + 2 propios)
     2004: 15 debuts (0 reales — el acantilado que ya no es acantilado)
     2005: 31 debuts (0 reales — relevo generacional sostenido)

   Verifica en cinco transiciones reales con el Real Madrid 2000/01:
   A) T+1: debuts exactamente 15 (control: ni un solo debut sintético
      aún — se generan a los 14-17 y no debutan el mismo verano) y la
      cantera del usuario YA tiene hornada sintética (id no-qid, 14-17).
   B) T+2/T+3: mezcla gradual exacta (24 y 29 — más que los reales
      solos, porque los sintéticos ya debutan mezclados).
   C) T+3: se ficha un inferior sintético para el filial (las canteras
      rivales en 2003 ya son 100% sintéticas — todos los debut_year
      reales han mordido) por el camino real de sign.
   D) T+4/T+5 — más allá del acantilado: el mundo NO muere (debuts > 0
      los dos veranos, 20 equipos con plantillas sanas en el índice);
      la regla de oro sin qid: el sintético fichado sigue en tu filial
      envejeciendo y NUNCA aparece en el índice de la liga (no debuta
      en su club de origen — la unicidad por nombre mordió);
      la salida honesta a los 23: en T+5 no queda ni un solo juvenil
      real de la semilla en la cantera del Madrid (todos pasaron los 23
      sin subir) y sin embargo la cantera sigue viva y joven;
      la no-contaminación estructural: ningún inferior del mercado lleva
      qid — sin qid no hay ficha en la Base de datos histórica, que
      además nunca se realimenta con el mundo divergente.

   Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-cantera-regen.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { loadIntlByYearRange } from './oracle-intl.mjs';

const require = createRequire(import.meta.url);

/* --- oráculo de debuts computado en node con la misma evolution.js --- */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EVP = globalThis.PCF.evolution.pack;
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const intlByYear = loadIntlByYearRange(2000, 2010);
const madSeed = seed.clubs.find((c) => (c.club_name || '').includes('Real Madrid'));
const MAD_QID = madSeed.club_qid;
const proxy = madSeed.squad.map((p, i) => ({
  id: p.qid || ('x' + i), num: p.shirt, name: p.name, raw: p.name, pos: p.position,
  med: Math.round((p.pcf || {}).media || 65), age: p.age_in_season, nat: p.nationality,
  f: p.f || null, params: (p.pcf || {}).params || null,
}));
const oraculo = {};
for (const year of [2001, 2002, 2003]) {
  oraculo[year] = EVP.evolvePack(seed, proxy, MAD_QID, year, [], year - 2000, { intlByYear }).summary.debutsAll;
}
/* nombres reales de las canteras de la semilla — un inferior del mercado
   cuyo nombre NO está aquí es sintético por construcción */
const seedYouthNames = new Set(seed.clubs.flatMap((c) => (c.youth || []).map((y) => y.name.toLowerCase())));
const seedYouthMadrid = madSeed.youth.map((y) => y.name.toLowerCase());

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const launch = executablePath ? { executablePath, headless: true } : { channel: 'msedge', headless: true };
const browser = await chromium.launch(launch);
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
const fails = [];
const oks = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push('console: ' + m.text().slice(0, 160)); });
const ok = (m) => { oks.push(m); console.log('  PASS', m); };
const fail = (m) => { fails.push(m); console.log('  FAIL', m); };

/* ---------- utilidades de flujo ---------- */
async function arranqueCarrera(year, clubRe) {
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1200);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(600);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(1500);
  const ypanel = page.locator('[data-ts="ypanel"]');
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
  const yr = page.locator('[data-ts="year:' + year + '"]').first();
  if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
  await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
  await page.locator('.ts-club', { hasText: clubRe }).first().click();
  await page.waitForTimeout(300);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(5000);
}
async function simularTemporada() {
  return page.evaluate(() => {
    const L = PCF.league;
    let guard = 400;
    while (!L.over && guard-- > 0) {
      /* la junta puede cesar al mánager en una simulación sin gestión
         (racha mala de resultados): el harness mide la cantera, no el
         palco — indulto con el reseteo del spec de directiva y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
    const fx = !L.over && L.fixtureAt ? L.fixtureAt(L.state.ev) : null;
    return { over: L.over, ev: L.state.ev, results: (L.state.results || []).length,
      fired: !!(L.state.board && L.state.board.fired),
      pending: L.preseasonPending ? L.preseasonPending() : null,
      fixture: fx ? { comp: fx.comp, h: fx.h, a: fx.a } : null,
      dilemmas: L.dilemmaPending ? L.dilemmaPending() : null };
  });
}
async function hacerTransicion() {
  /* una pantalla auto-abierta (pretemporada del arranque, cese, futuro…)
     tapa el escritorio y el data-open no se alcanza: capas cerradas antes */
  for (let ci = 0; ci < 4; ci++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
  /* el indulto y la mesa ANTES de abrir el partido: con el mánager cesado
     tras el último evento la vista no ofrece next-season (el cese no
     tiene botón de transición) y la directiva con ofertas pendientes
     (F-13) abre la pantalla del futuro en vez de transicionar — las dos
     decisiones se toman por la vía API, mismas que las del usuario */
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
  await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
  await page.waitForTimeout(600);
  await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
  await page.waitForTimeout(800);
  const hayBoton = await page.evaluate(() => !!document.querySelector('[data-action="next-season"]'));
  if (!hayBoton) return false;
  await Promise.all([
    page.waitForLoadState('domcontentloaded'),
    page.locator('[data-action="next-season"]').first().click(),
  ]).catch(() => {});
  await page.waitForTimeout(6000);
  return true;
}
async function auditar() {
  return page.evaluate(() => {
    if (!window.PCF || !PCF.DATA || !PCF.league) return null;
    const D = PCF.DATA, L = PCF.league;
    const salto = L.state.news.find((n) => (n.key || '').includes('dan el salto al fútbol profesional'));
    return {
      season: D.season,
      userTeam: D.userTeam,
      youth: (D.youth || []).map((y) => ({ id: y.id, name: y.name, age: y.age, debut: y.debut })),
      youthPlus: (L.state.youthPlus || []).map((y) => ({ id: y.id, name: y.name, age: y.age })),
      debutsN: salto ? salto.params.n : null,
      debutsPayload: (D.offseason && D.offseason.debuts && typeof D.offseason.debuts.count === 'number') ? D.offseason.debuts.count : null,
      inferiors: (D.transfers || []).filter((t) => t.scout === 'inferior')
        .map((t) => ({ id: t.id, youthId: t.youthId, name: t.name, age: t.age, price: t.price })),
      leagueSizes: Object.entries(D.leaguePlayers || {}).map(([team, arr]) => ({ team, n: arr.length })),
    };
  });
}

/* En los veranos maduros el diario de arranque puede superar su cap de 40
   entradas (mercado + cesiones + contratos + brotes + ascensos). La verdad
   contractual es payload.offseason.debuts.count; si la agregada quedó
   desplazada del diario visible, el harness la lee ahí sin perdonar una
   cifra distinta cuando la noticia sí está presente. */
const debutCount = t => t && (t.debutsN != null ? t.debutsN : t.debutsPayload);

/* ================= ARRANQUE: MADRID 2000/01 ================= */
await arranqueCarrera('2000/2001', /madrid/i);
const boot = await page.evaluate(() => ({ season: PCF.DATA.season }));
if (boot.season === '2000/2001') ok('arranque Madrid 2000/2001'); else { fail('no arrancó: ' + JSON.stringify(boot)); await browser.close(); process.exit(1); }

/* ================= T+1: PIPELINE REAL INTACTO + HORNADA YA SEMBRADA ================= */
let sim = await simularTemporada();
if (!sim.over) { console.log('  DIAG temporada atascada:', JSON.stringify(sim)); fail('la temporada 1 no terminó'); await browser.close(); process.exit(1); }
if (!await hacerTransicion()) { fail('sin botón next-season en T1'); await browser.close(); process.exit(1); }
const t1 = await auditar();
if (!t1) { fail('la T+1 no arrancó'); await browser.close(); process.exit(1); }
if (t1.season === '2001/2002') ok('T+1 arranca en 2001/2002'); else fail('season T+1 incorrecta: ' + t1.season);
if (debutCount(t1) === oraculo[2001]) ok(`T+1: debuts del verano exactamente ${oraculo[2001]} — ni un solo sintético debuta aún (el pipeline real queda intacto)`);
else fail(`T+1 debuts ${debutCount(t1)} ≠ oráculo ${oraculo[2001]} — un sintético debutó el mismo verano de su generación o el cableado rompió el pipeline real`);
const synSembrados = t1.youth.filter((y) => !/^Q\d+$/.test(y.id) && y.age != null && y.age <= 17);
if (t1.youth.length > 5 && synSembrados.length >= 1) ok(`la cantera del usuario YA recibe hornada en T+1: ${t1.youth.length} juveniles, ${synSembrados.length} sintéticos de 14-17 (id ${synSembrados[0].id})`);
else fail('la hornada sintética no llega a la cantera del usuario en T+1: ' + JSON.stringify(t1.youth));
if (t1.youth.some((y) => /raúl bravo/i.test(y.name))) ok('control: los reales de la semilla siguen en la cantera — la hornada se MEZCLA, no reemplaza');
else fail('los juveniles reales desaparecieron de la cantera en T+1');

/* ================= T+2: MEZCLA GRADUAL EXACTA ================= */
sim = await simularTemporada();
if (!sim.over) { console.log('  DIAG temporada atascada:', JSON.stringify(sim)); fail('la T+1 no terminó'); await browser.close(); process.exit(1); }
if (!await hacerTransicion()) { fail('sin botón next-season en T+1'); await browser.close(); process.exit(1); }
const t2 = await auditar();
if (t2 && t2.season === '2002/2003') ok('T+2 arranca en 2002/2003'); else fail('season T+2 incorrecta: ' + (t2 && t2.season));
if (t2 && debutCount(t2) === oraculo[2002]) ok(`T+2: mezcla gradual exacta — ${oraculo[2002]} debuts (los reales de 2002 más los primeros sintéticos, sin acantilado)`);
else fail(`T+2 debuts ${t2 && debutCount(t2)} ≠ oráculo ${oraculo[2002]}`);

/* ================= T+3: PICO DE MEZCLA + FICHAJE SINTÉTICO PARA EL FILIAL ================= */
sim = await simularTemporada();
if (!sim.over) { console.log('  DIAG temporada atascada:', JSON.stringify(sim)); fail('la T+2 no terminó'); await browser.close(); process.exit(1); }
if (!await hacerTransicion()) { fail('sin botón next-season en T+2'); await browser.close(); process.exit(1); }
const t3 = await auditar();
if (t3 && t3.season === '2003/2004') ok('T+3 arranca en 2003/2004'); else fail('season T+3 incorrecta: ' + (t3 && t3.season));
if (t3 && debutCount(t3) === oraculo[2003]) ok(`T+3: mezcla en su pico exacta — ${oraculo[2003]} debuts (reales tardíos y sintéticos ya casi a la par)`);
else fail(`T+3 debuts ${t3 && debutCount(t3)} ≠ oráculo ${oraculo[2003]}`);

/* En 2003 las canteras rivales son ya 100% sintéticas (todo debut_year
   real ha mordido): cualquier inferior del mercado lo es. Se elige el
   más veterano (su debut llega antes — la regla de oro se prueba en
   ventana) y se ficha por el camino real de sign. */
let elegido = t3.inferiors
  .filter((inf) => !seedYouthNames.has(inf.name.toLowerCase()))
  .sort((a, b) => (b.age || 0) - (a.age || 0))[0];
if (elegido) ok(`inferior sintético localizado en la bolsa de T+3: ${elegido.name} (${elegido.age} años) — su nombre no existe en la semilla`);
else fail('no hay inferior sintético en la bolsa de T+3: ' + JSON.stringify(t3.inferiors));
if (t3.inferiors.length && t3.inferiors.every((inf) => !seedYouthNames.has(inf.name.toLowerCase()))) ok('control del inventario: en T+3 TODOS los inferiores de la bolsa son sintéticos — las canteras reales se han consumido enteras');
/* Desde el slice 15 el juvenil también ejerce su voluntad (misma regla que
   los profesionales): si el más veterano dice que no, se baja por la lista
   de veteranos contra la misma gramática determinista que consume sign()
   — la regla de oro se sigue probando en ventana con el aceptado más
   veterano posible. */
const fichaje = await page.evaluate((cands) => {
  if (!cands || !cands.length) return { error: 'sin elegido' };
  const L = PCF.league, D = PCF.DATA;
  const REP = PCF.evolution && PCF.evolution.reputation;
  const seasonYear = parseInt(D.season, 10) || 2003;
  const rep = L.reputationInfo ? L.reputationInfo().rep : 60;
  const acepta = (x) => {
    if (!REP || typeof x.repOrigen !== 'number' || !isFinite(x.repOrigen)) return true;
    return REP.signRoll(x.id, seasonYear) < REP.signPct(rep, x.repOrigen, x.med);
  };
  let firmado = null;
  for (const c of cands) {
    const t = (D.transfers || []).find((x) => x.id === c.id);
    if (t && acepta(t) && L.sign(t.id) === true) { firmado = t; break; }
  }
  if (!firmado) return { error: 'ningún inferior de la bolsa acepta' };
  return {
    okSign: true,
    elegido: { id: firmado.id, youthId: firmado.youthId, name: firmado.name, age: firmado.age, price: firmado.price },
    enFilial: L.youthPool().some((y) => y.id === (firmado.youthId || ('x-' + firmado.id))),
  };
}, t3.inferiors.filter((inf) => !seedYouthNames.has(inf.name.toLowerCase())).sort((a, b) => (b.age || 0) - (a.age || 0)));
if (fichaje.elegido) elegido = fichaje.elegido;
if (fichaje.okSign && fichaje.enFilial) ok(`sintético fichado para el filial por el camino real: ${elegido.name}`);
else fail('no se pudo fichar al sintético: ' + JSON.stringify(fichaje));

/* ================= T+4: EL MUNDO NO MUERE EN EL ACANTILADO ================= */
sim = await simularTemporada();
if (!sim.over) { console.log('  DIAG temporada atascada:', JSON.stringify(sim)); fail('la T+3 no terminó'); await browser.close(); process.exit(1); }
if (!await hacerTransicion()) { fail('sin botón next-season en T+3'); await browser.close(); process.exit(1); }
const t4 = await auditar();
if (t4 && t4.season === '2004/2005') ok('T+4 arranca en 2004/2005 — la primera temporada sin ni un solo debut real posible');
else fail('season T+4 incorrecta: ' + (t4 && t4.season));
if (t4 && t4.debutsN != null && t4.debutsN >= 10) ok(`EL MUNDO NO MUERE: ${t4.debutsN} debuts en el verano del acantilado (antes eran exactamente 0) — todos sintéticos, mismo mecanismo`);
else fail('el mundo sigue muriendo en el acantilado: debuts T+4 = ' + (t4 && t4.debutsN));
/* la regla de oro sin qid, primera parte: el fichado cruza envejecido */
const yp4 = t4.youthPlus.find((y) => y.id === (elegido.youthId || ('x-' + elegido.id)));
if (yp4 && yp4.age === elegido.age + 1) ok(`el sintético fichado cruza a T+4 en tu filial (${elegido.age}→${yp4.age})`);
else fail('el sintético fichado no cruzó la transición: ' + JSON.stringify({ yp4, youthPlus: t4.youthPlus }));
/* ...y no existe dos veces en el mundo. OJO: el índice ligero de la liga
   solo lleva apellidos cortos y los apellidos sintéticos salen del pool
   real — colisionan con jugadores reales vivos por construcción (medido:
   Igor Jauregi, real de la semilla, falsea cualquier control por apellido).
   La verificación exacta se hace en node con la propia evolution.js y el
   NOMBRE DISPLAY exacto que viajó en el youthPlus real del harness — cubre
   la normalización de mayúsculas, que es el riesgo de cableado vivo —,
   y el detector e2e es el mercado: si la unicidad no mordiera, el jugador
   seguiría en la cantera de su club y, siendo de los de mayor potencial
   de la bolsa (por eso era visible), reaparecería en el mercado inferior
   de T+4 o T+5. */
const nombreExacto = elegido.name;
const youthPlusTest = [{ id: 'x-test', name: nombreExacto, pos: 'MED', age: elegido.age, potential: 70 }];
const mundoT4 = EVP.evolvePack(seed, proxy, MAD_QID, 2004, youthPlusTest, 4, { intlByYear });
let duplicadoT4 = false;
mundoT4.pack.clubs.forEach((c) => {
  (c.youth || []).forEach((y) => { if (y.name.toLowerCase() === nombreExacto.toLowerCase()) duplicadoT4 = 'cantera'; });
  (c.squad || []).forEach((p2) => { if (p2.name.toLowerCase() === nombreExacto.toLowerCase()) duplicadoT4 = 'plantilla'; });
});
/* control negativo: sin el fichaje SÍ existe en el mundo compuesto */
const mundoT4b = EVP.evolvePack(seed, proxy, MAD_QID, 2004, [], 4, { intlByYear });
let presenteT4b = false;
mundoT4b.pack.clubs.forEach((c) => {
  (c.youth || []).forEach((y) => { if (y.name.toLowerCase() === nombreExacto.toLowerCase()) presenteT4b = true; });
  (c.squad || []).forEach((p2) => { if (p2.name.toLowerCase() === nombreExacto.toLowerCase()) presenteT4b = true; });
});
if (!duplicadoT4) ok('regla de oro exacta en la composición (node): con su nombre display en youthPlus, ' + nombreExacto + ' no existe en ningún club del mundo T+4');
else fail('la unicidad sin qid no mordió en node: sigue en ' + duplicadoT4 + ' de su club');
if (presenteT4b) ok('control negativo del oráculo: sin el fichaje el mismo jugador SÍ existiría en el mundo T+4 — el test discrimina');
else fail('el control negativo no discrimina: el jugador no está en el mundo ni sin ficharlo (¿no era de este mundo?)');
const enMercado4 = t4.inferiors.some((inf) => inf.name.toLowerCase() === nombreExacto.toLowerCase());
if (!enMercado4) ok('detector e2e (1/2): no reaparece en el mercado inferior de T+4 — no sigue en la cantera de su club');
else fail('el sintético fichado reapareció en el mercado inferior de T+4: la unicidad no mordió en el cableado real');

/* ================= T+5: RELEVO SOSTENIDO, SALIDA A LOS 23, NO-CONTAMINACIÓN ================= */
sim = await simularTemporada();
if (!sim.over) { console.log('  DIAG temporada atascada:', JSON.stringify(sim)); fail('la T+4 no terminó'); await browser.close(); process.exit(1); }
if (!await hacerTransicion()) { fail('sin botón next-season en T+4'); await browser.close(); process.exit(1); }
const t5 = await auditar();
if (t5 && t5.season === '2005/2006') ok('T+5 arranca en 2005/2006'); else fail('season T+5 incorrecta: ' + (t5 && t5.season));
if (t5 && t5.debutsN != null && t5.debutsN >= 10) ok(`relevo sostenido: ${t5.debutsN} debuts también en el segundo verano post-acantilado — el pipeline ya no se agota`);
else fail('el relevo no se sostiene en T+5: debuts = ' + (t5 && t5.debutsN));

/* salud de la liga compuesta: 20 equipos con plantillas sanas en el índice
   (antes de la regeneración el mínimo caía a 8 en T+10 y bajando). El club
   del usuario se mide aparte y queda FUERA del mínimo: una plantilla sin
   gestionar cinco veranos adelgaza por retirada honesta — el suelo de 14
   del compuesto cubre solo a los clubes IA, la del usuario es decisión
   viva del míster */
if (t5) {
  const sizesIA = t5.leagueSizes.filter((x) => x.team !== t5.userTeam).map((x) => x.n);
  const sizeUser = (t5.leagueSizes.find((x) => x.team === t5.userTeam) || {}).n;
  const min = Math.min(...sizesIA), avg = sizesIA.reduce((a, b) => a + b, 0) / sizesIA.length;
  if (sizesIA.length === 19 && min >= 13 && avg >= 18) ok(`liga sana en T+5: 19 clubes IA con plantilla mínima ${min}, media ${avg.toFixed(1)} — el Madrid sin gestionar queda en ${sizeUser} por su propia cuenta (sin regeneración el fondo caía a 8 y bajando)`);
  else fail('liga enferma en T+5: ' + JSON.stringify({ clubesIA: sizesIA.length, min, avg: avg.toFixed(1), usuario: sizeUser }));
}

/* regla de oro, segunda parte: su ventana de debut ha pasado con certeza
   (generado a los 17 como muy tarde en el verano de T+3, debut a los
   18-19 = T+4/T+5) y sigue sin existir como profesional */
const yp5 = t5.youthPlus.find((y) => y.id === (elegido.youthId || ('x-' + elegido.id)));
const enMercado5 = t5.inferiors.some((inf) => inf.name.toLowerCase() === nombreExacto.toLowerCase());
if (yp5 && !enMercado5) ok(`regla de oro sostenida (2/2): ${elegido.name} sigue en tu filial a los ${yp5.age} y jamás reapareció en el mercado — no existe dos veces en el mundo`);
else fail('regla de oro rota en T+5: ' + JSON.stringify({ enFilial: !!yp5, enMercado: enMercado5 }));

/* la salida honesta a los 23: ni un solo real de la semilla queda en la
   cantera del Madrid (los cinco pasaron de los 23 sin subir) y sin
   embargo la cantera sigue viva y joven — el filial no es un museo */
const realesVivos = t5.youth.filter((y) => seedYouthMadrid.some((nm) => y.name.toLowerCase().includes(nm) || nm.includes(y.name.toLowerCase())));
const viejos = t5.youth.filter((y) => y.age != null && y.age >= 23);
const jovenes = t5.youth.filter((y) => y.age != null && y.age <= 19);
if (!realesVivos.length && !viejos.length && t5.youth.length >= 4 && jovenes.length >= 2) {
  ok(`salida honesta a los 23 + cantera viva: 0 reales de la semilla, 0 museo (nadie con 23+), ${t5.youth.length} juveniles de los que ${jovenes.length} tienen 19 o menos`);
} else {
  fail('cantera T+5 incorrecta: ' + JSON.stringify({ reales: realesVivos.map((y) => y.name + '@' + y.age), viejos: viejos.map((y) => y.name + '@' + y.age), total: t5.youth.length, jovenes: jovenes.length }));
}

/* no-contaminación estructural: los sintéticos no llevan qid jamás — sin
   qid no hay ficha en la Base de datos histórica (que además nunca se
   realimenta con el mundo divergente: continueSeason no toca feedDB) */
const inferiorsConQid = t5.inferiors.filter((inf) => /^t-y-Q\d+/.test(inf.id));
const youthConQid = t5.youth.filter((y) => /^Q\d+$/.test(y.id));
if (!inferiorsConQid.length && !youthConQid.length) ok('no-contaminación estructural: en T+5 ningún juvenil sintético (propio ni de la bolsa) lleva qid — sin qid no hay ficha posible en la Base de datos histórica');
else fail('un sintético lleva qid — riesgo de contaminación del archivo: ' + JSON.stringify({ inferiorsConQid, youthConQid: youthConQid.map((y) => y.id) }));

await page.screenshot({ path: outDir + '/cantera-regen-t5.png' });

console.log('\n== RESULTADO ==');
console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
fails.forEach((f) => console.log('  FAIL:', f));
errors.slice(0, 8).forEach((e) => console.log('  JS:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
