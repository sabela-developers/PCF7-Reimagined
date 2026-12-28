/* smoke-carrera.mjs — e2e del SLICE 4 de ENTRE-TEMPORADAS: el estado de
   carrera cruza la transición. Temporada completa → cierre → T+1 con:
   · la caja arrastrada EXACTA y su entrada de ledger honesta,
   · el presupuesto escalado por la posición final (×1.5/×1.25/×1.1/×1),
   · el historial escrito con los números reales y el palmarés coherente
     con lo ganado de verdad,
   · los nombres de competición CRUDOS en la memoria (captura en alemán:
     si viajaran traducidos quedarían congelados — anti '@@'),
   · la identidad de carrera: misma id antes y después de la transición,
     save/load positivo con progreso intacto y rechazo del save con id
     manipulada (anti-contaminación, no destructivo),
   · la pantalla de cierre de la T+1 mostrando la memoria EN ALEMÁN sin
     fallback en las claves nuevas.
   OJO: el selector de temporada es un panel plegable — hay que pulsar
   [data-ts="ypanel"] antes de elegir año.
   HIGIENE 2026-12-13 (la deuda documentada desde el slice 23 en §7 y
   AGENTS.md): el oráculo del presupuesto se reconstruye contra el
   DESCRIPTOR ESTÁTICO de la composición, no contra la fuerza viva de
   DATA.teams. El diseño cerrado del slice 19 manda que la economía se
   alimente del descriptor («la escala comercial no es la medida
   deportiva y el estadio no encoge con la plantilla») y la fuerza viva
   diverge de él desde la primera transición — la lectura vieja
   condenaba el harness a un FAIL permanente sin que el motor estuviera
   mal. La reconstrucción no exige recomponer la cadena de composición
   (el temor registrado en la deuda): el descriptor se congela en la
   semilla por construcción —descMap se alimenta solo de entry.teams y
   pack.segunda, ambos inmutables en la carrera— así que es una
   constante legible del pack semilla en node. Verificado contra el
   motor: Madrid descriptor 79 → base 832 → ×1.5 campeón = 1248, el
   valor exacto que el derive produce y el oráculo viejo rechazaba. */
import { chromium } from 'playwright-core';
import { cargarLiga } from './lib-saveflow.mjs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const wr = require('../../public/data/world.json');
const packSeed = require('../../public/data/seasons/ESP-LL-2000-01.json');
const lgEntry = wr.leagues.find(l => l.pack === 'ESP-LL-2000-01');
/* la fuerza del descriptor estático exactamente como la resuelve descMap
   en packboot: entry.teams primero, pack.segunda de red — congelada en
   la semilla para toda la carrera */
function strEstaticoOf(teamId) {
  const t = (lgEntry.teams || []).find(x => x.id === teamId);
  if (t) return t.strength;
  const s = (packSeed.segunda || []).find(x => x.id === teamId);
  return (s && s.strength) || null;
}

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
const oks = [];
const ok = m => { oks.push(m); console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

/* arranque hermético: localStorage limpio antes de tocar nada */
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(900);
await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);

/* arranque de carrera real: La Liga 2000/01, Real Madrid */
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
await page.waitForTimeout(4000);

const boot = await page.evaluate(() => PCF.packboot.booted());
if (!boot || !boot.team) { done('no arranco la carrera'); }
else ok('arranque verificado');

/* --- arranque limpio: sin career todavía, con identidad acuñada --- */
const arr0 = await page.evaluate(() => {
  const p = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return {
    careerState: PCF.league.state.career,
    careerIdPayload: p && p.careerId,
    careerIdState: PCF.league.state.careerId,
    budget: PCF.league.state.budget,
    userTeam: PCF.DATA.userTeam,
    strength: (PCF.DATA.teams.find(t => t.id === PCF.DATA.userTeam) || {}).strength,
  };
});
if (arr0.careerState === null || arr0.careerState === undefined) ok('arranque limpio sin career (la memoria no se inventa)');
else fail('career presente en una partida nueva');
if (arr0.careerIdPayload && arr0.careerIdPayload.length > 3) ok('careerId acuñada en el arranque: ' + arr0.careerIdPayload);
else fail('sin careerId en el payload');
if (arr0.careerIdState === arr0.careerIdPayload) ok('la id está estampada en el estado vivo');
else fail('careerId del estado no casa con el payload: ' + arr0.careerIdState + ' vs ' + arr0.careerIdPayload);
const strEstatico = strEstaticoOf(arr0.userTeam);
if (strEstatico == null) fail('el club del usuario no tiene descriptor en la semilla: ' + arr0.userTeam);
const baseBudget = Math.round(200 + (strEstatico == null ? 70 : strEstatico) * 8);
if (arr0.budget === baseBudget) ok('presupuesto de la T1 al base de fuerza del descriptor (' + baseBudget + ', str ' + strEstatico + ')');
else fail('presupuesto T1 inesperado: ' + arr0.budget + ' vs base ' + baseBudget);

/* nombres CRUDOS de las competiciones de la T1 — la expectativa del
   palmarés: la memoria debe guardar exactamente estos, no su traducción */
const rawNames = await page.evaluate(() => {
  const out = { leagueName: PCF.DATA.leagueName };
  Object.keys(PCF.league.COMPS).forEach(k => { out[k] = PCF.league.COMPS[k].name; });
  return out;
});

/* temporada completa */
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
/* cierre forzado a campeón (patrón del harness de ascensos): el azar de la
   simulación no decide qué ramas del palmarés se cubren — el usuario gana
   la liga y la copa, y la captura se mide contra ESA verdad forzada */
const fin = await page.evaluate(() => {
  const L = PCF.league;
  const s = L.state;
  const ids = PCF.DATA.teams.map(t => t.id);
  const user = PCF.DATA.userTeam;
  let pts = 90;
  ids.forEach(id => { if (id !== user) s.table[id].pts = pts--; });
  s.table[user].pts = 99;
  if (s.cups && s.cups.copa) s.cups.copa.champion = true;
  const rows = L.standings();
  return {
    over: L.over, money: s.money,
    pos: L.positionOf(user),
    champion: rows[0] && rows[0].team.id === user,
    cupsWon: Object.keys(s.cups || {}).filter(k => s.cups[k] && s.cups[k].champion),
    pts: (rows.find(r => r.team.id === user) || {}).pts,
  };
});
if (!fin.over) { done('la temporada no termino'); }
if (fin.champion && fin.cupsWon.includes('copa')) ok('temporada completa — cierre forzado a campeón de liga y copa (money ' + fin.money + ', pos ' + fin.pos + ')');
else fail('el forzado de campeón no mordió: champion=' + fin.champion + ' copas=[' + fin.cupsWon.join(',') + ']');

/* la captura del cierre se hace con la interfaz EN ALEMÁN: si los nombres
   del palmarés viajaran traducidos (compName) quedarían congelados en
   alemán dentro de la memoria — el diseño manda nombres crudos + tData */
await page.evaluate(() => PCF.i18n.setLang('de'));

/* transición */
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
await page.waitForTimeout(700);
if (!await page.locator('[data-action="next-season"]').count()) {
  await page.locator('[data-open="partido"], [data-nav="partido"]').first().click().catch(() => {});
  await page.waitForTimeout(800);
}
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

/* --- T+1: la memoria cruzó --- */
const t2 = await page.evaluate(() => {
  if (!window.PCF || !PCF.league) return null;
  const s = PCF.league.state;
  const p = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return {
    season: PCF.DATA.season,
    money: s.money,
    budget: s.budget,
    career: s.career,
    careerIdPayload: p && p.careerId,
    careerIdState: s.careerId,
    strength: (PCF.DATA.teams.find(t => t.id === PCF.DATA.userTeam) || {}).strength,
    div: Number(PCF.DATA.div || 1),
    ledger0: s.ledger && s.ledger[0] ? s.ledger[0].key : null,
    ev: s.ev,
  };
});
if (!t2) { done('la T+1 no arranco'); }
if (t2.career) ok('career presente en la T+1'); else { fail('career ausente tras la transicion'); done(); }

/* la caja arrastrada exacta */
if (t2.money === fin.money) ok('la caja cruza EXACTA: ' + fin.money);
else fail('la caja no cruza exacta: fin T1=' + fin.money + ' arranque T2=' + t2.money);
if (/arrastrado/.test(t2.ledger0 || '')) ok('ledger honesto: «' + t2.ledger0 + '»');
else fail('ledger de arranque inesperado: ' + t2.ledger0);

/* presupuesto escalado por la posición final de la T1 — oráculo contra
   el descriptor estático de la composición (la higiene de cabecera), no
   la fuerza viva de DATA.teams: la economía del derive se alimenta del
   descriptor congelado en la semilla por decisión cerrada del slice 19.
   La cadena exacta del motor: base del descriptor, degradación de
   división si la hubiera dentro del primer redondeo, y el factor de
   posición sobre ese base ya redondeado. */
const factor = fin.pos === 1 ? 1.5 : fin.pos <= 4 ? 1.25 : fin.pos <= 8 ? 1.1 : 1;
const ecoDiv = t2.div === 2 ? 0.5 : 1;
const esperadoBudget = Math.round(Math.round((200 + (strEstatico == null ? 70 : strEstatico) * 8) * ecoDiv) * factor);
if (t2.budget === esperadoBudget) ok('presupuesto escalado por posición ' + fin.pos + 'º (×' + factor + ') sobre descriptor ' + strEstatico + ': ' + t2.budget);
else fail('presupuesto sin escalar correctamente: ' + t2.budget + ' vs esperado ' + esperadoBudget + ' (pos ' + fin.pos + ', ×' + factor + ')');

/* identidad de carrera: la misma antes y después del verano */
if (t2.careerIdPayload === arr0.careerIdPayload && t2.careerIdState === arr0.careerIdPayload) ok('la careerId viaja intacta por la transición');
else fail('careerId mutó en la transición: ' + arr0.careerIdPayload + ' -> payload ' + t2.careerIdPayload + ' / estado ' + t2.careerIdState);

/* historial */
const h = t2.career.history || [];
if (h.length === 1 && h[0].season === '2000/2001') ok('historial con la T1 escrita: ' + JSON.stringify({ season: h[0].season, pos: h[0].pos, pts: h[0].pts, league: h[0].league }));
else fail('historial incorrecto: ' + JSON.stringify(h).slice(0, 140));
if (h[0] && h[0].pos === fin.pos && h[0].pts === fin.pts) ok('posicion y puntos del historial son los reales');
else fail('historial no refleja la realidad: pos ' + (h[0] && h[0].pos) + ' vs ' + fin.pos);
if (h[0] && h[0].league === rawNames.leagueName) ok('la liga del historial viaja cruda: «' + (h[0] && h[0].league) + '»');
else fail('la liga del historial no es la cruda: «' + (h[0] && h[0].league) + '» vs «' + rawNames.leagueName + '»');
if (t2.career.seasons === 1) ok('seasons=1 tras la primera transición'); else fail('seasons incorrecto: ' + t2.career.seasons);

/* palmarés coherente con lo ganado de verdad y con nombres CRUDOS */
const pal = t2.career.palmares || [];
/* F-15 regla 4: los premios del año del club cruzan al palmarés como
   entradas comp:'award' agregadas por tipo — se esperan además de los
   títulos; sus nombres son claves de interfaz (español crudo + tData),
   no nombres del pack, y quedan fuera del control de crudeza */
const palTitulos = pal.filter(w => w.comp !== 'award');
const palPremios = pal.filter(w => w.comp === 'award');
const esperados = (fin.champion ? 1 : 0) + fin.cupsWon.length;
if (palTitulos.length === esperados) ok('palmarés coherente: ' + palTitulos.length + ' títulos (' + palTitulos.map(w => w.name).join(', ') + ')' + (palPremios.length ? ' + ' + palPremios.length + ' galardones del año' : ''));
else fail('palmarés incoherente: ' + palTitulos.length + ' títulos vs esperados ' + esperados + ' (total con premios ' + pal.length + ')');
const rawEsperados = [];
if (fin.champion) rawEsperados.push(rawNames.leagueName || 'Liga');
fin.cupsWon.forEach(k => rawEsperados.push(rawNames[k]));
const crudoMal = palTitulos.filter(w => !rawEsperados.includes(w.name));
if (!crudoMal.length && palTitulos.length) ok('los nombres del palmarés son los CRUDOS del pack (captura en alemán superada)');
else if (!palTitulos.length) ok('sin títulos en la T1 — la crudeza no se puede medir (honesto)');
else fail('nombres no crudos en el palmarés: ' + crudoMal.map(w => w.name).join(',') + ' — esperados [' + rawEsperados.join(',') + ']');

/* --- save/load positivo: progreso y carrera intactos tras recarga --- */
await page.evaluate(() => {
  const L = PCF.league;
  /* los primeros playNext de la temporada son amistosos de pretemporada
     (no tocan S.ev): jugar hasta tres eventos de calendario reales */
  let guard = 20;
  while (!L.over && L.state.ev < 3 && guard-- > 0) L.playNext();
  L.save();
});
const preSave = await page.evaluate(() => ({ ev: PCF.league.state.ev, key: PCF.DATA.saveKey }));
if (preSave.ev > 0) ok('tres eventos jugados en la T+1 y grabación hecha (ev=' + preSave.ev + ')');
else fail('no avanzaron los eventos de la T+1');
const saveBueno = await page.evaluate(k => localStorage.getItem(k), preSave.key);
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const postLoad = await page.evaluate(() => ({
  ev: PCF.league.state.ev,
  seasons: PCF.league.state.career ? PCF.league.state.career.seasons : -1,
  hist: PCF.league.state.career ? (PCF.league.state.career.history || []).length : -1,
}));
if (postLoad.ev === preSave.ev) ok('recarga con save íntegro: progreso conservado (ev=' + postLoad.ev + ')');
else fail('el progreso no sobrevivió la recarga: ' + postLoad.ev + ' vs ' + preSave.ev);
if (postLoad.seasons === 1 && postLoad.hist === 1) ok('la memoria de carrera sobrevive al save/load');
else fail('career corrupto tras save/load: seasons=' + postLoad.seasons + ' hist=' + postLoad.hist);

/* --- anti-contaminación: un save con careerId ajena se rechaza --- */
await page.evaluate(([k, raw]) => {
  const s = JSON.parse(raw);
  s.careerId = 'cAJENA0000';
  localStorage.setItem(k, JSON.stringify(s));
}, [preSave.key, saveBueno]);
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const rechazo = await page.evaluate(() => ({
  ev: PCF.league.state.ev,
  seasons: PCF.league.state.career ? PCF.league.state.career.seasons : -1,
}));
if (rechazo.ev === 0) ok('save con careerId ajena RECHAZADO: la partida arranca limpia (ev=0)');
else fail('el save manipulado cargó: ev=' + rechazo.ev + ' — la contaminación sigue viva');
if (rechazo.seasons === 1) ok('y la memoria de carrera sigue viniendo del payload, no del save');
else fail('career inesperado tras el rechazo: seasons=' + rechazo.seasons);
/* no destructivo: el save manipulado sigue en localStorage (nadie lo borró) */
const sigueAhi = await page.evaluate(k => !!localStorage.getItem(k), preSave.key);
if (sigueAhi) ok('el rechazo no destruye el save (sigue en localStorage)'); else fail('el save manipulado desapareció — destructivo');
/* restaurar el save bueno: la vía positiva sigue abierta */
await page.evaluate(([k, raw]) => localStorage.setItem(k, raw), [preSave.key, saveBueno]);
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const restaurado = await page.evaluate(() => PCF.league.state.ev);
if (restaurado === preSave.ev) ok('restaurado el save bueno: la vía positiva sigue abierta');
else fail('la restauración no cargó: ev=' + restaurado);

/* las recargas simples aterrizan en el launcher: reentrar al escritorio
   por la vía real (manager → Cargar liga) antes de medir DOM */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
if (await page.locator('[data-ps="load"]').count()) {
  await cargarLiga(page);
  await page.waitForTimeout(400);
} else {
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(1400);
}
const enDesk = await page.evaluate(() => !!document.querySelector('#btn-play'));
if (enDesk) ok('reentrada al escritorio tras la recarga'); else fail('no se reentró al escritorio — las medidas de DOM serán ruido');

/* --- cierre de la T+1: la pantalla muestra la memoria EN ALEMÁN --- */
const fin2 = await page.evaluate(() => {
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
  return { over: L.over, money: L.state.money };
});
if (fin2.over) ok('segunda temporada tambien completa');
/* el idioma vive en runtime y no cruza recargas: se repone el alemán
   aquí, antes de pintar — la captura en alemán ya se midió en la T1 */
await page.evaluate(() => PCF.i18n.setLang('de'));
/* el cierre puede quedar ya pintado tras la simulación o tapado por otra
   pantalla auto-abierta: capas cerradas primero y luego la vía real */
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}
await page.locator('[data-open="partido"]').first().click().catch(() => {});
await page.waitForTimeout(900);
if (!await page.locator('.fin').count()) {
  await page.locator('#btn-play').first().click().catch(() => {});
  await page.waitForTimeout(900);
}
const mem2 = await page.evaluate(() => ({
  palmDe: document.body.innerHTML.includes('Deine Titel mit dem Verein'),
  histDe: document.body.innerHTML.includes('Deine Bilanz beim Verein'),
  palmEs: document.body.innerHTML.includes('Tu palmarés con el club'),
  histEs: document.body.innerHTML.includes('Tu historial en el club'),
  filas: document.querySelectorAll('.fin__coparow').length,
  t1enHistorial: document.body.innerHTML.includes('2000/2001'),
  missing: [...PCF.i18n.missing].filter(k => /palmarés con el club|historial en el club|Saldo arrastrado/.test(k)),
}));
if (mem2.histDe) ok('el historial se pinta EN ALEMÁN en el cierre de la T+1 (' + mem2.filas + ' filas)');
else fail('el historial no se pinta en alemán — ¿fallback español? histEs=' + mem2.histEs);
if (mem2.histEs || mem2.palmEs) fail('las secciones de carrera quedaron en español con la interfaz alemana');
if (mem2.t1enHistorial) ok('la T1 (2000/2001) visible en el historial del cierre');
else fail('la T1 no aparece en el historial pintado');
if (esperados > 0) {
  if (mem2.palmDe) ok('el palmarés se pinta EN ALEMÁN también');
  else fail('había títulos pero el palmarés no se pinta en alemán');
} else ok('sin títulos en la T1: sin palmarés que mostrar — honesto');
if (!mem2.missing.length) ok('fallback=0 en las claves nuevas del slice');
else fail('deuda i18n en las claves nuevas: ' + mem2.missing.join(' | '));

await page.screenshot({ path: 'artifacts/visual/carrera-t2-cierre.png' });
done();

function done(msg) {
  if (msg) fail(msg);
  console.log('\n== RESULTADO ==');
  console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
  fails.forEach(f => console.log('  FAIL:', f));
  errors.slice(0, 6).forEach(e => console.log('  JS:', e));
  browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
}
