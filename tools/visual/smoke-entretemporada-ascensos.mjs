/* smoke-entretemporada-ascensos.mjs — e2e del SLICE 3 (segunda mitad) de
   ENTRE-TEMPORADAS: ascensos abstractos y descenso del usuario
   INNEGOCIABLE. La composición de la liga deja de ser eternamente la
   semilla: la tabla final decide quién baja y la bolsa real de Segunda
   del pack alimenta los ascensos con plantillas sintéticas honestas.
   ACTUALIZADO slice 18 (el yo-yo estructural): los ascendidos ya no son
   la cabeza de la cola FIFO — son el top-3 de la Segunda SIMULADA con el
   modelo de partido del motor; en la primera transición la simulación se
   alimenta entera de descriptores estáticos (ningún club de la bolsa
   tiene plantilla en el mundo todavía) y es reproducible bit a bit en
   node con la semilla de la casa.

   Verifica:
   A) usuario en Primera NO descendido (Madrid forzado campeón):
      · los 3 últimos de la tabla forzada salen de la liga y los 3
        primeros de la cola de Segunda (Sevilla/Tenerife/Betis por fuerza)
        entran con sus metadatos reales y nombres oficiales
      · la liga sigue teniendo 20 equipos, disjuntos con la cola
      · los ascendidos tienen plantillas sintéticas en el índice ligero
        (21 jugadores, medias en banda honesta del nivel de su fuerza)
      · la bolsa de copa rota con ellos (ya no contiene a los ascendidos
        y sí a los descendidos), el mercado no ofrece jugadores de clubes
        descendidos y las noticias de ascenso/descenso están en el diario
   B) usuario descendido (Madrid forzado farolillo): la temporada
      siguiente se juega en Segunda — 16 equipos, sin Europa, bolsa de
      copa invertida, noticia personal — y es jugable; y al quedar
      campeón de Segunda la siguiente vuelve a Primera con la noticia
      de ascenso.

   Las tablas se fuerzan con evaluate antes de cerrar (el prompt del
   slice lo permite: el descenso debe ser determinista). Sale con
   código 1 si hay errores. Uso:
     node tools/visual/smoke-entretemporada-ascensos.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';

const require = createRequire(import.meta.url);
const seed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const world = require('../../public/data/world.json');
const seedEntry = world.leagues.find((l) => l.season === '2000/2001' && l.competition === 'ESP-LL');

/* la oráculo de la Segunda simulada (slice 18): en la primera transición
   toda la bolsa es red de seguridad estática, así que la tabla simulada
   se reproduce exacta en node con los descriptores y la semilla de la
   casa — los ascendidos son su top-3, no la cabeza de la vieja cola
   FIFO. */
globalThis.window = globalThis;
eval(readFileSync('public/js/evolution.js', 'utf8'));
const EVP = globalThis.PCF.evolution.pack;
const colaInicial = (seed.segunda || [])
  .map((s, i) => ({ id: s.id, strength: s.strength || 45, i }))
  .sort((a, b) => (b.strength - a.strength) || (a.i - b.i))
  .map((s) => s.id);
const strEstaticaSegunda = (id) => (seed.segunda.find((s) => s.id === id) || {}).strength || 50;
const simT1Segunda = EVP.simDivisionTable(colaInicial, strEstaticaSegunda, 'ES|1|2000/2001|divsim|S');
const SUBEN = simT1Segunda.slice(0, 3);
const nombreSegunda = (id) => (seed.segunda.find((s) => s.id === id) || {}).name || id;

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
/* Fuerza la tabla final: el usuario queda en la posición deseada y los
   farolillos elegidos al fondo — pts únicos para que el orden sea exacto
   (el desempate no interviene). posUser: 1 = campeón, 20/16 = farolillo. */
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
  await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
  await page.waitForTimeout(600);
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
function auditoria() {
  return page.evaluate(() => {
    if (!window.PCF || !PCF.DATA || !PCF.league) return null;
    const D = PCF.DATA, L = PCF.league;
    const payload = JSON.parse(localStorage.getItem('pcf7-boot') || '{}') || {};
    return {
      season: D.season,
      div: D.div || 1,
      leagueName: D.leagueName,
      teamIds: (D.teams || []).map((t) => t.id),
      teamNames: Object.fromEntries((D.teams || []).map((t) => [t.id, t.name])),
      copaBag: (D.segundaTeams || []).map((t) => t.id),
      comp: payload.comp ? {
        primera: payload.comp.primera, segunda: payload.comp.segunda,
        div: payload.comp.div, synKeys: Object.keys(payload.comp.syn || {}),
        synSizes: Object.fromEntries(Object.entries(payload.comp.syn || {}).map(([k, v]) => [k, v.length])),
      } : null,
      indexTeams: Object.keys(D.leaguePlayers || {}),
      indexSizes: Object.fromEntries(Object.entries(D.leaguePlayers || {}).map(([k, v]) => [k, v.length])),
      indexMeds: Object.fromEntries(Object.entries(D.leaguePlayers || {}).map(([k, v]) => [k, Math.max(...v.map((p) => p.med || 0))])),
      transferClubs: [...new Set((payload.transfers || []).map((t) => t.club))],
      news: L.state.news.map((n) => ({ key: n.key, params: n.params || {}, cat: n.cat })),
      uefaTeams: (D.uefaTeams || []).length,
      euroComp: L.state.euroComp || null,
    };
  });
}

/* ================= A) ASCENSOS EN PRIMERA — usuario campeón ================= */
await arranqueCarrera('2000/2001', /madrid/i);
const bootA = await page.evaluate(() => ({ season: PCF.DATA.season, user: PCF.DATA.userTeam }));
if (bootA.season === '2000/2001') ok('arranque Madrid 2000/2001'); else fail('arranque incorrecto: ' + JSON.stringify(bootA));

const simA = await simularTemporada();
if (!simA.over) { fail('la temporada 1 no terminó'); await browser.close(); process.exit(1); }
ok('temporada 2000/01 simulada: ' + simA.ev + ' eventos');

/* farolillos forzados: los tres últimos del array de equipos que no sean
   el usuario — el descenso es determinista por construcción */
const farolillosA = await page.evaluate(() => {
  const ids = PCF.DATA.teams.map((t) => t.id).filter((id) => id !== PCF.DATA.userTeam);
  return ids.slice(-3);
});
const tablaA = await forzarTabla(1, farolillosA);
const cola3 = tablaA.slice(-3);
if (farolillosA.every((id) => cola3.includes(id))) ok('tabla forzada: los 3 farolillos elegidos cierran la clasificación');
else fail('la tabla forzada no deja a los farolillos al fondo: ' + JSON.stringify({ farolillosA, cola3 }));

if (!await hacerTransicion()) { fail('no apareció el botón next-season en T1'); await browser.close(); process.exit(1); }
const a = await auditoria();
if (!a) { fail('la T+1 no arrancó tras la recarga'); await browser.close(); process.exit(1); }

if (a.season === '2001/2002') ok('la transición arranca en 2001/2002'); else fail('season incorrecta: ' + a.season);
if (a.div === 1) ok('el usuario sigue en Primera (div 1)'); else fail('div incorrecta: ' + a.div);

/* los tres peores fuera, los tres de la tabla simulada dentro */
const fuera = farolillosA.filter((id) => !a.teamIds.includes(id));
const dentro = SUBEN.filter((id) => a.teamIds.includes(id));
if (fuera.length === 3) ok('los tres peores de la tabla quedan FUERA de la liga'); else fail('farolillos que no salieron: ' + JSON.stringify({ farolillosA, teamIds: a.teamIds }));
if (dentro.length === 3) ok('los tres primeros de la Segunda SIMULADA entran: ' + SUBEN.map(nombreSegunda).join(' · '));
else fail('ascendidos que no entraron: ' + JSON.stringify({ SUBEN, dentro }));
if (a.teamIds.length === 20) ok('la liga sigue teniendo 20 equipos'); else fail('la liga tiene ' + a.teamIds.length + ' equipos');

/* metadatos reales: el ascendido conserva el nombre oficial del Sevilla */
const sevillaId = SUBEN[0];
if ((a.teamNames[sevillaId] || '') === (seed.segunda.find((s) => s.id === sevillaId) || {}).name) {
  ok('el ascendido conserva el nombre oficial: ' + a.teamNames[sevillaId]);
} else fail('el nombre del ascendido está alterado: ' + a.teamNames[sevillaId]);

/* memoria de composición coherente y disjunta */
if (a.comp && a.comp.primera.length === 20 && a.comp.segunda.length === 16 && a.comp.div === 1) {
  const disjuntas = a.comp.primera.every((id) => !a.comp.segunda.includes(id));
  const descendidosEnCola = farolillosA.every((id) => a.comp.segunda.includes(id));
  const ascendidosFueraCola = SUBEN.every((id) => !a.comp.segunda.includes(id));
  if (disjuntas && descendidosEnCola && ascendidosFueraCola) ok('memoria de composición coherente: disjuntas, descendidos al final de la cola, ascendidos fuera');
  else fail('memoria incoherente: ' + JSON.stringify({ disjuntas, descendidosEnCola, ascendidosFueraCola }));
} else fail('payload.comp incorrecto: ' + JSON.stringify(a.comp && { p: a.comp.primera.length, s: a.comp.segunda.length, div: a.comp.div }));

/* plantillas sintéticas honestas en el índice ligero */
const synOk = SUBEN.every((id) => (a.indexSizes[id] || 0) >= 18);
if (synOk) ok('los ascendidos tienen plantilla generada en el índice (' + SUBEN.map((id) => a.indexSizes[id]).join('/') + ' jugadores)');
else fail('índice de ascendidos pobre: ' + JSON.stringify(SUBEN.map((id) => [id, a.indexSizes[id]])));
const techos = SUBEN.map((id) => a.indexMeds[id] || 0);
const fuerzaMax = Math.max(...SUBEN.map((id) => (seed.segunda.find((s) => s.id === id) || {}).strength || 0));
if (techos.every((t) => t > 0 && t <= fuerzaMax + 6)) ok('medias generadas del nivel honesto de su fuerza (techo índice ' + techos.join('/') + ' vs fuerza máx ' + fuerzaMax + ')');
else fail('medias generadas fuera de banda: ' + JSON.stringify(techos) + ' fuerza máx ' + fuerzaMax);
if (a.comp && SUBEN.every((id) => a.comp.synKeys.includes(id))) ok('las plantillas sintéticas persisten en la memoria del payload (comp.syn)');
else fail('comp.syn no memoriza a los ascendidos: ' + JSON.stringify(a.comp && a.comp.synKeys));

/* bolsa de copa rotada: sin ascendidos, con descendidos */
const bolsaSinAscendidos = SUBEN.every((id) => !a.copaBag.includes(id));
const bolsaConDescendidos = farolillosA.every((id) => a.copaBag.includes(id));
if (bolsaSinAscendidos && bolsaConDescendidos) ok('la bolsa de copa rota con el mundo: fuera ascendidos, dentro descendidos');
else fail('bolsa de copa incoherente: ' + JSON.stringify({ bolsaSinAscendidos, bolsaConDescendidos }));

/* mercado regenerado sin jugadores de clubes descendidos: se cruzan los
   nombres oficiales de los farolillos (la bolsa internacional trae
   clubes extranjeros por diseño — esos no son el control) */
const nombresOficiales = await page.evaluate((faros) => {
  /* la normalización de legado conserva los nombres oficiales */
  return faros.map((f) => PCF.packboot.alias(f.real));
}, farolillosA.map((id) => ({ id, real: (seedEntry.teams.find((t) => t.id === id) || {}).name || '' })));
const mercadoDescendidos = a.transferClubs.filter((c) => nombresOficiales.includes(c));
if (!mercadoDescendidos.length) ok('el mercado se regenera con la composición: ningún jugador de clubes descendidos');
else fail('el mercado ofrece jugadores de clubes descendidos: ' + mercadoDescendidos.slice(0, 4).join(' | '));

/* noticias de ascensos/descensos en el diario */
const newsUp = a.news.find((n) => n.key.includes('ascienden a {primera}'));
const newsDown = a.news.find((n) => n.key.includes('descienden a {segunda}'));
if (newsUp && (newsUp.params.up || '').split(',').length === 3 && /la liga/i.test(newsUp.params.primera || '')) {
  ok('noticia de ascensos en el diario: ' + newsUp.params.up + ' → ' + newsUp.params.primera);
} else fail('falta la noticia de ascensos o va mal formada: ' + JSON.stringify(newsUp || null));
if (newsDown && (newsDown.params.down || '').split(',').length === 3 && /segunda/i.test(newsDown.params.segunda || '')) {
  ok('noticia de descensos en el diario: ' + newsDown.params.down + ' → ' + newsDown.params.segunda);
} else fail('falta la noticia de descensos o va mal formada: ' + JSON.stringify(newsDown || null));

/* la temporada nueva es jugable */
const jugableA = await page.evaluate(() => {
  const L = PCF.league;
  let n = 0;
  for (let i = 0; i < 6 && !L.over; i++) {
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); n++;
  }
  return { n };
});
if (jugableA.n >= 5) ok('la temporada con ascendidos es jugable (' + jugableA.n + ' eventos sin romperse)');
else fail('la T+1 no se puede jugar: ' + JSON.stringify(jugableA));
await page.screenshot({ path: outDir + '/entretemporada-ascensos-primera.png' });

/* ================= B) DESCENSO DEL USUARIO — Segunda jugable ================= */
await page.evaluate(() => localStorage.clear());
await arranqueCarrera('2000/2001', /madrid/i);
const simB = await simularTemporada();
if (!simB.over) { fail('la temporada B no terminó'); await browser.close(); process.exit(1); }
ok('temporada B simulada: ' + simB.ev + ' eventos');

/* el Madrid queda farolillo: innegociable, tiene que bajar */
const victimasB = await page.evaluate(() => {
  const ids = PCF.DATA.teams.map((t) => t.id).filter((id) => id !== PCF.DATA.userTeam);
  return ids.slice(-2); // solo dos farolillos más: el usuario es el tercero
});
await forzarTabla(20, victimasB);
if (!await hacerTransicion()) { fail('no apareció el botón next-season en B'); await browser.close(); process.exit(1); }
const b = await auditoria();
if (!b) { fail('la temporada de Segunda no arrancó'); await browser.close(); process.exit(1); }

if (b.season === '2001/2002') ok('la transición del descenso arranca en 2001/2002'); else fail('season B incorrecta: ' + b.season);
if (b.div === 2) ok('EL DESCENSO ES REAL: el usuario juega la temporada en Segunda (div 2)');
else fail('el usuario no bajó: div ' + b.div);
if (/segunda/i.test(b.leagueName || '')) ok('la liga se llama por su nombre real: ' + b.leagueName);
else fail('leagueName no es Segunda: ' + b.leagueName);
if (b.teamIds.length === 16) ok('la Segunda tiene sus 16 equipos de la bolsa real');
else fail('la Segunda tiene ' + b.teamIds.length + ' equipos');
if (b.teamIds.includes(bootA.user)) ok('el club del usuario está en la Segunda que juega');
else fail('el usuario no está en su propia liga');
const ascendidosNoEstan = SUBEN.every((id) => !b.teamIds.includes(id));
if (ascendidosNoEstan) ok('los que ascendieron a Primera NO están en la Segunda (rotaron de verdad)');
else fail('la rotación deja ascendidos en Segunda');
const victimasPresentes = victimasB.filter((id) => b.teamIds.includes(id));
if (victimasPresentes.length === 2) ok('los otros dos descendidos reales bajan con el usuario (plantillas reales en la liga)');
else fail('los compañeros de descenso no están: ' + JSON.stringify(victimasPresentes));

/* sin Europa y bolsa de copa invertida */
if (!b.euroComp) ok('sin Europa desde Segunda: la plaza continental no se gana por fuerza');
else fail('el usuario tiene Europa en Segunda: ' + b.euroComp);
const newsNoEuropa = b.news.find((n) => (n.key || '').includes('No hay fútbol europeo'));
if (newsNoEuropa) ok('el diario lo dice honestamente: no hay fútbol europeo esta temporada');
else fail('falta la noticia honesta de la ausencia europea');
if (b.copaBag.length === 20) ok('la bolsa de copa se invierte: los 20 de Primera son los rivales ajenos');
else fail('bolsa invertida incorrecta: ' + b.copaBag.length + ' equipos');

/* noticia personal del descenso */
const newsDescenso = b.news.find((n) => n.key.includes('consuma el descenso'));
if (newsDescenso && /segunda/i.test(newsDescenso.params.segunda || '')) ok('noticia personal del descenso en el diario, categoría ' + newsDescenso.cat);
else fail('falta la noticia personal del descenso: ' + JSON.stringify(newsDescenso || null));

/* plantillas sintéticas para los clubes de Segunda sin datos reales */
const synCountB = b.comp ? b.comp.synKeys.length : 0;
if (synCountB >= 13) ok('los clubes de Segunda sin datos reciben plantilla sintética (' + synCountB + ' generadas)');
else fail('pocas plantillas sintéticas en Segunda: ' + synCountB);
const clubesRealesEnSegunda = victimasB.concat([bootA.user]);
const indiceHonesto = b.teamIds.every((id) => (b.indexSizes[id] || 0) >= 11);
if (indiceHonesto) ok('el índice ligero cubre a toda la Segunda (reales y sintéticos)');
else fail('huecos en el índice de Segunda: ' + JSON.stringify(b.indexSizes));

/* la Segunda es jugable */
const jugableB = await page.evaluate(() => {
  const L = PCF.league;
  let n = 0;
  for (let i = 0; i < 8 && !L.over; i++) {
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); n++;
  }
  return { n };
});
if (jugableB.n >= 7) ok('la Segunda es jugable (' + jugableB.n + ' eventos sin romperse)');
else fail('la Segunda no se puede jugar: ' + JSON.stringify(jugableB));
await page.screenshot({ path: outDir + '/entretemporada-ascensos-segunda.png' });

/* ================= C) EL ASCENSO DEVUELVE A PRIMERA ================= */
const simC = await simularTemporada();
if (!simC.over) { fail('la temporada en Segunda no terminó'); await browser.close(); process.exit(1); }
ok('temporada en Segunda simulada: ' + simC.ev + ' eventos');
await page.evaluate(() => {
  /* campeón forzado de Segunda: el usuario primero con pts únicos */
  const L = PCF.league;
  const D = PCF.DATA;
  const ids = D.teams.map((t) => t.id);
  let pts = 90;
  ids.forEach((id) => { L.state.table[id].pts = pts--; });
  L.state.table[D.userTeam].pts = 99;
});
if (!await hacerTransicion()) { fail('no apareció el botón next-season tras Segunda'); await browser.close(); process.exit(1); }
const c = await auditoria();
if (!c) { fail('la vuelta a Primera no arrancó'); await browser.close(); process.exit(1); }
if (c.season === '2002/2003') ok('la vuelta arranca en 2002/2003'); else fail('season C incorrecta: ' + c.season);
if (c.div === 1) ok('EL ASCENSO DEVUELVE A PRIMERA: el usuario vuelve a la élite (div 1)');
else fail('el usuario no volvió: div ' + c.div);
if (c.teamIds.length === 20 && c.teamIds.includes(bootA.user)) ok('la élite vuelve a tener 20 equipos con el usuario dentro');
else fail('composición de vuelta incorrecta: ' + c.teamIds.length);
const newsAscenso = c.news.find((n) => n.key.includes('es equipo de {primera}'));
if (newsAscenso && /la liga/i.test(newsAscenso.params.primera || '')) ok('noticia de ascenso en el diario: el club es de ' + newsAscenso.params.primera);
else fail('falta la noticia de ascenso: ' + JSON.stringify(newsAscenso || null));
/* la memoria sigue disjunta tras la doble rotación */
if (c.comp) {
  const disjuntas = c.comp.primera.every((id) => !c.comp.segunda.includes(id));
  const tamaños = c.comp.primera.length === 20 && c.comp.segunda.length === 16;
  if (disjuntas && tamaños) ok('la memoria de composición sobrevive a la doble rotación: disjunta y de tamaño exacto');
  else fail('memoria corrupta tras la vuelta: ' + JSON.stringify({ disjuntas, p: c.comp.primera.length, s: c.comp.segunda.length }));
} else fail('sin comp tras la vuelta');
const jugableC = await page.evaluate(() => {
  const L = PCF.league;
  let n = 0;
  for (let i = 0; i < 6 && !L.over; i++) {
    const b = L.board && L.board();
    if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
    L.playNext(); n++;
  }
  return { n };
});
if (jugableC.n >= 5) ok('la Primera de vuelta es jugable (' + jugableC.n + ' eventos sin romperse)');
else fail('la vuelta no se puede jugar: ' + JSON.stringify(jugableC));
await page.screenshot({ path: outDir + '/entretemporada-ascensos-vuelta.png' });

console.log('\n== RESULTADO ==');
console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
fails.forEach((f) => console.log('  FAIL:', f));
errors.slice(0, 8).forEach((e) => console.log('  JS:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
