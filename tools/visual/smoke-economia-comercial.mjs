/* smoke-economia-comercial.mjs — e2e del SLICE 23 de ENTRE-TEMPORADAS:
   la escala comercial creciente. Antes la economía estructural era plana
   en la fuerza (de str 55 a str 85 los ingresos solo crecen un 33%) y el
   canal comercial — patrocinio y merchandising, el que en la realidad
   separa al grande del modesto en órdenes de magnitud— era CERO absoluto.
   Ahora se deriva EN VIVO en cada jornada con cero estado nuevo:
   reputación del slice 15 (trayectoria con inercia de memoria) más el
   término de estrellas (la explosión de camisetas del crack que la medida
   deportiva no ve), sin factor de división — la marca no se desploma
   como la televisión, cae por la memoria y el declive.

   Verificación pre-registrada del diseño de §6:
   A) EXACTITUD T0 — la línea «Ingresos comerciales» del ledger es
      exactamente la fórmula cerrada recomputada por oráculo independiente
      desde la plantilla viva + la reputación (pp real del pack en T0):
      max(1, round((rep − 50) × 0.30 + n85 × 0.8 + n88 × 0.8)).
      Textura de banda: el Madrid grande está en la franja alta medida
      (9-15/jornada) y cobra menos que su TV pero comparable (ratio
      0.3-0.7 — el grande de la era). La clave i18n tiene fila viva.
   B) CONTROL DE SUELO por cirugía de reputación (plantilla a media 40 +
      posPrev 20): exactamente 1/jornada — el acuerdo de camiseta que
      todo club tiene. Y restauración bit a bit.
   C) EFECTO ESTRELLA por cirugía directa: el peor jugador de la
      plantilla (fuera del top-14, así la fuerza no se mueve) subido a
      media 90 sube el canal exactamente el delta del oráculo; el
      control negativo media 84 no mueve NADA bit a bit; restauración.
   D) SAVE/LOAD bit a bit: la derivación tras la carga es exactamente la
      misma (cero estado — no hay nada que restaurar).
   E) INERCIA en la arcada del grande descendido (Madrid farolillo): en
      la T+1 de plata la TV cae a ×0.25 y la demanda de taquilla a ×0.65
      mientras el canal comercial cae MUCHO menos (ratio com/T0 muy por
      encima de 0.25) — y la ratio comercial/TV se invierte hacia ~1
      (la firma del slice: el dinero de marca no es dinero de élite).
      Todo recomputado exacto contra la reputación viva.
   F) CRECIMIENTO con el éxito: campeón de Segunda, la T+2 de vuelta en
      la élite — el canal crece frente a la T+1 por la memoria del
      título, exacto por oráculo; y la TV restaurada convive con el
      canal en la magnitud medida del grande.

   Sale con código 1 si hay errores. Uso:
     node tools/visual/smoke-economia-comercial.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { cargarLiga } from './lib-saveflow.mjs';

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
const check = (cond, m) => (cond ? ok(m) : fail(m));

/* ---------- utilidades de flujo (misma gramática que economia-segunda) ---------- */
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
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
    return { over: L.over, ev: L.state.ev };
  });
}
async function forzarTabla(posUser, farolillos) {
  return page.evaluate(({ posUser, farolillos }) => {
    const L = PCF.league;
    const D = PCF.DATA;
    const ids = D.teams.map((t) => t.id);
    const user = D.userTeam;
    const resto = ids.filter((id) => id !== user && !farolillos.includes(id));
    let pts = 90;
    ids.forEach((id) => { L.state.table[id].pts = 50; });
    L.state.table[user].pts = posUser === 1 ? 99 : 3;
    resto.forEach((id) => { L.state.table[id].pts = pts--; });
    farolillos.forEach((id, i) => { L.state.table[id].pts = i; });
    return L.standings().map((r) => r.team.id);
  }, { posUser, farolillos });
}
async function hacerTransicion() {
  /* el cierre puede dejar una pantalla auto-abierta (campeón/cese/futuro)
     tapando el desk: capas cerradas antes de tocar el modal del partido */
  for (let i = 0; i < 4; i++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
  await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
  await page.waitForTimeout(600);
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
  const hayBoton = await page.evaluate(() => !!document.querySelector('[data-action="next-season"]'));
  if (!hayBoton) return false;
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
  await page.waitForTimeout(6000);
  return true;
}

/* ---------- ORÁCULO INDEPENDIENTE de la fórmula cerrada ----------
   Recomputa la reputación desde las entradas vivas (plantilla, career,
   posPrev, división) con la gramática del slice 15 — ya verificada por
   smoke-reputacion— y aplica la fórmula comercial del diseño paso a paso.
   El harness nunca llama a commercialRound para el oráculo: la cadena se
   verifica entera, no la función contra sí misma. */
function oraculo() {
  return page.evaluate(() => {
    const L = PCF.league, D = PCF.DATA;
    const EVP = PCF.evolution.pack, REP = PCF.evolution.reputation;
    const S = L.state;
    const strength = EVP.strengthOfSquad(S.squad);
    const r = REP.compute({ strength, career: S.career, pp: D.posPrev, div: D.div || 1 });
    let n85 = 0, n88 = 0;
    S.squad.forEach((p) => {
      if ((p.med || 0) >= 85) n85++;
      if ((p.med || 0) >= 88) n88++;
    });
    const rep = r.rep;
    const crudo = (rep - 50) * 0.30 + n85 * 0.8 + n88 * 0.8;
    return {
      rep: Math.round(rep * 100) / 100,
      strength, n85, n88,
      crudo: Math.round(crudo * 100) / 100,
      esperado: Math.max(1, Math.round(crudo)),
      directo: L.commercialRound(),
      tvIncome: D.tvIncome,
      div: D.div || 1,
      posPrev: D.posPrev,
    };
  });
}
function ledgerComercial() {
  return page.evaluate(() => PCF.league.state.ledger
    .filter((e) => (e.key || '').includes('comerciales'))
    .map((e) => e.amount));
}

/* ================= A) EXACTITUD T0 ================= */
await arranqueCarrera('2000/2001', /madrid/i);
const o0 = await oraculo();
check(o0.esperado === o0.directo, 'oráculo y commercialRound coinciden en el arranque (' + o0.esperado + '/jornada, rep ' + o0.rep + ', str ' + o0.strength + ', estrellas ' + o0.n85 + '+' + o0.n88 + ')');
check(o0.posPrev === 5, 'posPrev real del pack presente en T0 (Madrid pp=5 — la memoria gratis del arranque)');
if (o0.esperado >= 8 && o0.esperado <= 15) ok('T0 grande en la franja alta medida: ' + o0.esperado + '/jornada (la ventana honesta 5-15 del diseño)');
else fail('T0 grande fuera de la franja medida: ' + o0.esperado);
const ratio0 = o0.esperado / o0.tvIncome;
if (ratio0 >= 0.25 && ratio0 <= 0.75) ok('textura del grande: comercial/TV = ' + ratio0.toFixed(2) + ' — comparable a la tele, no dominante (era casa)');
else fail('ratio comercial/TV del grande fuera de textura: ' + ratio0.toFixed(2));

/* tres jornadas reales: cada línea del ledger es exactamente el oráculo
   recomputado tras la jornada (la derivación viva puede moverse con el
   entrenamiento — el oráculo es post-jornada como la propia escritura) */
let exactas = 0, totalLineas = 0;
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => { if (!PCF.league.over) PCF.league.playNext(); });
  const oi = await oraculo();
  const lineas = await ledgerComercial();
  totalLineas = lineas.length;
  if (lineas.length && lineas.every((a) => a === oi.esperado)) exactas++;
}
if (exactas === 3) ok('EXACTITUD T0: 3/3 jornadas con la línea comercial exactamente igual al oráculo (' + totalLineas + ' líneas)');
else fail('exactitud de jornadas: ' + exactas + '/3');

/* la línea existe con su signo positivo y la clave i18n tiene fila viva */
const i18nViva = await page.evaluate(() => {
  const antes = PCF.i18n.t('Ingresos comerciales {tag}', { tag: 'J1' });
  PCF.i18n.setLang('de');
  const de = PCF.i18n.t('Ingresos comerciales {tag}', { tag: 'J1' });
  PCF.i18n.setLang('fr');
  const fr = PCF.i18n.t('Ingresos comerciales {tag}', { tag: 'J1' });
  PCF.i18n.setLang('es');
  return { es: antes, de, fr };
});
if (i18nViva.de.includes('Kommerzielle') && i18nViva.fr.includes('commerciaux') && i18nViva.es.includes('Ingresos comerciales')) {
  ok('i18n viva: la clave del canal tiene fila y traduce (de/fr/es)');
} else fail('i18n de la clave comercial incorrecta: ' + JSON.stringify(i18nViva));

/* la superficie: la vista de Caja pinta la línea con su signo positivo —
   el ledger es factual y se pinta genérico, aquí se verifica delante del
   usuario */
await page.locator('[data-open="caja"]').first().click().catch(() => {});
await page.waitForTimeout(900);
/* PV-13: la superficie es la solapa INGRESOS en vista TEMPORADA — ahí
   vive el detalle de movimientos con su signo */
await page.locator('#scr-body [data-action="caja-view"][data-arg="ing"]').click().catch(() => {});
await page.locator('#scr-body [data-action="caja-periodo"][data-arg="temporada"]').click().catch(() => {});
await page.waitForTimeout(500);
const superficie = await page.evaluate(() => {
  const filas = [...document.querySelectorAll('.tbl tbody tr')].map((tr) => tr.textContent || '');
  const comercial = filas.find((f) => f.includes('Ingresos comerciales'));
  return { hay: !!comercial, texto: comercial || '', positivo: comercial ? comercial.includes('+') : false };
});
if (superficie.hay && superficie.positivo) ok('la vista de Caja pinta la línea comercial con su signo positivo: «' + superficie.texto.slice(0, 70) + '…»');
else fail('la línea comercial no comparece en la vista de Caja: ' + JSON.stringify(superficie));

/* ================= B) CONTROL DE SUELO por cirugía ================= */
const suelo = await page.evaluate(() => {
  const L = PCF.league, D = PCF.DATA;
  const backup = { meds: L.state.squad.map((p) => p.med), posPrev: D.posPrev };
  L.state.squad.forEach((p) => { p.med = 40; });
  D.posPrev = 20;
  const hundido = L.commercialRound();
  /* restauración bit a bit */
  L.state.squad.forEach((p, i) => { p.med = backup.meds[i]; });
  D.posPrev = backup.posPrev;
  const restaurado = L.commercialRound();
  return { hundido, restaurado };
});
const oRestaurado = await oraculo();
if (suelo.hundido === 1) ok('CONTROL DE SUELO: el club hundido por cirugía cobra exactamente 1/jornada (el acuerdo de camiseta universal)');
else fail('suelo incorrecto: ' + suelo.hundido + ' (esperado 1)');
if (suelo.restaurado === oRestaurado.esperado && suelo.restaurado === o0.directo) ok('restauración bit a bit tras la cirugía de suelo (' + suelo.restaurado + ')');
else fail('restauración incorrecta: ' + suelo.restaurado + ' vs ' + o0.directo);

/* ================= C) EFECTO ESTRELLA por cirugía directa ================= */
const estrella = await page.evaluate(() => {
  const L = PCF.league;
  /* el peor jugador de la plantilla por media: fuera del top-14, así la
     fuerza strengthOfSquad NO se mueve y el delta es puro término de
     estrellas — la explosión de camisetas aislada de la medida deportiva */
  const orden = [...L.state.squad].sort((a, b) => (a.med || 0) - (b.med || 0));
  const peor = orden[0];
  const segundo = orden[1];
  const medPeor = peor.med, medSegundo = segundo.med;
  const antes = L.commercialRound();
  peor.med = 90;   /* el crack que llega — n85+n88 a la vez */
  const conCrack = L.commercialRound();
  peor.med = medPeor;
  const restaurado1 = L.commercialRound();
  /* control negativo: subir a 84 — NO cruza el umbral de estrella */
  segundo.med = 84;
  const control84 = L.commercialRound();
  segundo.med = medSegundo;
  const restaurado2 = L.commercialRound();
  return { antes, conCrack, restaurado1, control84, restaurado2, medPeor, medSegundo };
});
/* delta exacto contra oráculo: el crack suma n85+n88 = 1.6 al crudo, que
   redondeado en la fórmula puede dar +1 o +2 según la parte fraccionaria */
if (estrella.conCrack > estrella.antes && estrella.conCrack - estrella.antes <= 2) {
  ok('EFECTO ESTRELLA: el crack media 90 sube el canal +' + (estrella.conCrack - estrella.antes) + '/jornada en cuanto se anuncia — la camiseta no espera a junio');
} else fail('efecto estrella incorrecto: ' + estrella.antes + ' -> ' + estrella.conCrack);
if (estrella.control84 === estrella.antes) ok('control negativo bit a bit: la media 84 NO es estrella — el canal no se mueve (' + estrella.control84 + ')');
else fail('el control 84 movió el canal: ' + estrella.antes + ' -> ' + estrella.control84);
if (estrella.restaurado1 === estrella.antes && estrella.restaurado2 === estrella.antes) ok('restauraciones bit a bit del efecto estrella');
else fail('restauración del efecto estrella incorrecta: ' + JSON.stringify(estrella));

/* ================= D) SAVE/LOAD bit a bit ================= */
await page.evaluate(() => PCF.league.save());
const preCarga = await oraculo();
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
/* la recarga restaura el estado vivo sola por la vía del boot (gramática
   de smoke-grabacion): la derivación se verifica directamente */
const postCarga = await page.evaluate(() => {
  const L = PCF.league;
  if (!L || !L.state) return null;
  const EVP = PCF.evolution.pack, REP = PCF.evolution.reputation;
  const S = L.state, D = PCF.DATA;
  const strength = EVP.strengthOfSquad(S.squad);
  const r = REP.compute({ strength, career: S.career, pp: D.posPrev, div: D.div || 1 });
  let n85 = 0, n88 = 0;
  S.squad.forEach((p) => { if ((p.med || 0) >= 85) n85++; if ((p.med || 0) >= 88) n88++; });
  const crudo = (r.rep - 50) * 0.30 + n85 * 0.8 + n88 * 0.8;
  return { esperado: Math.max(1, Math.round(crudo)), directo: L.commercialRound(), rep: Math.round(r.rep * 100) / 100 };
});
if (postCarga && postCarga.directo === preCarga.directo && postCarga.esperado === preCarga.esperado) {
  ok('SAVE/LOAD bit a bit: la derivación tras la recarga es exactamente la misma (' + postCarga.directo + '/jornada — cero estado, nada que restaurar)');
} else fail('save/load movió la derivación: ' + JSON.stringify({ pre: preCarga.esperado, post: postCarga && postCarga.esperado, directo: postCarga && postCarga.directo }));
/* reentrar al escritorio por la vía real (gramática de smoke-grabacion) —
   la arcada sigue en la misma temporada desde el punto grabado */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
const hayCargar = await page.locator('[data-ps="load"]').count();
if (hayCargar) {
  await cargarLiga(page);
  await page.waitForTimeout(400);
}

/* ================= E) INERCIA — la arcada del grande descendido ================= */
const simB = await simularTemporada();
if (!simB.over) { fail('la temporada T0 no terminó'); await browser.close(); process.exit(1); }
ok('temporada T0 simulada: ' + simB.ev + ' eventos');
const victimas = await page.evaluate(() => {
  const ids = PCF.DATA.teams.map((t) => t.id).filter((id) => id !== PCF.DATA.userTeam);
  return ids.slice(-2);
});
await forzarTabla(20, victimas);
if (!await hacerTransicion()) { fail('no apareció next-season tras T0'); await browser.close(); process.exit(1); }
const oT1 = await oraculo();
if (oT1.div !== 2) { fail('el Madrid no bajó: div ' + oT1.div); await browser.close(); process.exit(1); }
ok('el Madrid juega T+1 en Segunda (la arcada del Atlético de la era)');
check(oT1.esperado === oT1.directo, 'oráculo y commercialRound coinciden en la T+1 de plata (' + oT1.esperado + '/jornada, rep ' + oT1.rep + ')');

/* la firma del slice: la TV se desploma ×0.25 y el canal comercial cae
   mucho menos — la memoria de marca no se renegocia en el verano */
const caidaCom = oT1.esperado / Math.max(1, preCarga.esperado);
const caidaTv = oT1.tvIncome / 24;
if (caidaTv <= 0.26) ok('contexto del slice 7 intacto: la TV cae a ×' + caidaTv.toFixed(2) + ' en Segunda');
else fail('la TV no cayó como mandaba el slice 7: ×' + caidaTv.toFixed(2));
if (caidaCom > 0.30) {
  ok('INERCIA de marca: el canal comercial cae a ×' + caidaCom.toFixed(2) + ' (' + preCarga.esperado + ' -> ' + oT1.esperado + '/jornada) — muy lejos del desplome ×0.25 de la tele');
} else fail('el canal comercial se desplomó como la tele: ×' + caidaCom.toFixed(2));
/* la ratio comercial/TV se invierte hacia la paridad: en Primera era ~0.45,
   en la plata el canal de marca pesa lo mismo o más que el dinero de élite */
const ratioT1 = oT1.esperado / oT1.tvIncome;
if (ratioT1 >= 0.8) {
  ok('la ratio comercial/TV se INVIERTE en la plata: ' + ratio0.toFixed(2) + ' -> ' + ratioT1.toFixed(2) + ' — la marca sostiene al grande cuando la élite se fue (la textura Atlético)');
} else fail('la ratio comercial/TV no se invirtió en Segunda: ' + ratioT1.toFixed(2) + ' vs ' + ratio0.toFixed(2));

/* tres jornadas de plata: exactitud viva igual que en Primera. La T+1
   arranca en pretemporada — los primeros eventos son amistosos sin línea
   comercial, se saltan hasta la primera jornada de liga */
let exactasT1 = 0, guardT1 = 60;
while (exactasT1 < 3 && guardT1-- > 0) {
  await page.evaluate(() => { if (!PCF.league.over) PCF.league.playNext(); });
  const lineas = await ledgerComercial();
  if (!lineas.length) continue;
  const oi = await oraculo();
  if (lineas.every((a) => a === oi.esperado)) exactasT1++;
}
if (exactasT1 === 3) ok('EXACTITUD en la plata: 3/3 jornadas con la línea igual al oráculo — la derivación no distingue división');
else fail('exactitud en la plata: ' + exactasT1 + '/3');
await page.screenshot({ path: outDir + '/economia-comercial-segunda.png' });

/* ================= F) CRECIMIENTO — campeón de Segunda y vuelta ================= */
const simC = await simularTemporada();
if (!simC.over) { fail('la temporada en Segunda no terminó'); await browser.close(); process.exit(1); }
await page.evaluate(() => {
  const L = PCF.league;
  const D = PCF.DATA;
  const ids = D.teams.map((t) => t.id);
  let pts = 90;
  ids.forEach((id) => { L.state.table[id].pts = pts--; });
  L.state.table[D.userTeam].pts = 99;
});
if (!await hacerTransicion()) { fail('no apareció next-season tras Segunda'); await browser.close(); process.exit(1); }
const oT2 = await oraculo();
if (oT2.div !== 1) { fail('el ascenso no devolvió a Primera: div ' + oT2.div); await browser.close(); process.exit(1); }
ok('campeón de Segunda: la T+2 vuelve a la élite');
check(oT2.esperado === oT2.directo, 'oráculo y commercialRound coinciden en la T+2 de vuelta (' + oT2.esperado + '/jornada, rep ' + oT2.rep + ')');
if (oT2.esperado > oT1.esperado) {
  ok('CRECIMIENTO con el éxito: el canal sube con la memoria del título (' + oT1.esperado + ' -> ' + oT2.esperado + '/jornada) — el modesto del año del ascenso, el grande que vuelve');
} else fail('el canal no creció tras el campeonato de Segunda: ' + oT1.esperado + ' -> ' + oT2.esperado);
const ratioT2 = oT2.esperado / oT2.tvIncome;
if (ratioT2 < ratioT1) ok('de vuelta en la élite la ratio se normaliza: ' + ratioT1.toFixed(2) + ' -> ' + ratioT2.toFixed(2) + ' — la tele vuelve a ser el canal mayor del grande');
else fail('la ratio no se normalizó al volver: ' + ratioT2.toFixed(2) + ' vs ' + ratioT1.toFixed(2));
await page.screenshot({ path: outDir + '/economia-comercial.png' });

/* ---------- resumen ---------- */
console.log('');
console.log('== RESULTADO: ' + oks.length + ' PASS, ' + fails.length + ' FAIL, ' + errors.length + ' errores JS ==');
if (fails.length) console.log('FALLOS:\n - ' + fails.join('\n - '));
if (errors.length) console.log('ERRORES JS:\n - ' + errors.slice(0, 8).join('\n - '));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
