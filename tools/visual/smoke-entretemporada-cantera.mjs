/* smoke-entretemporada-cantera.mjs — e2e del SLICE 2 de ENTRE-TEMPORADAS
   (cantera anual — debuts reales T+1 con noticias):

   arranque Real Madrid 2000/01 → la cantera llega con 5 juveniles →
   se ficha un inferior ajeno para el filial (youthPlus) → temporada
   completa por evaluate → transición a 2001/02 y se audita:
   · la cantera propia cruza envejecida +1 exacto (Raúl Bravo 19→20…)
   · el youthPlus fichado cruza también (+1) y NO debuta en su club de origen
   · noticia de debut propia (Raúl Bravo, debut_year 2001) en el diario
   · noticia de liga de las perlas grandes (Saviola/Thiago Motta, Barcelona)
   · noticia agregada del salto generacional
   · los debutantes rivales entran en el índice de la liga (Saviola sí,
     Iniesta NO — control negativo: su debut es 2002)
   · la ventana FILIAL muestra a los debutantes y se puede promover a
     Raúl Bravo por la interfaz real, meterlo en el once y jugar
   · persistencia tras recarga
   Sale con código 1 si hay errores. Uso: node tools/visual/smoke-entretemporada-cantera.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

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

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);

/* --- arranque de carrera real: La Liga 2000/01, Real Madrid --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
const club = page.locator('.ts-club', { hasText: /madrid/i }).first();
await club.click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(5000);

const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(),
  season: PCF.DATA.season,
  youth: (PCF.DATA.youth || []).map((y) => ({ id: y.id, name: y.name, age: y.age, debut: y.debut })),
}));
if (boot.booted && boot.season === '2000/2001') ok('arranque en La Liga 2000/2001'); else fail('no arrancó la carrera: ' + JSON.stringify(boot));
if (boot.youth.length >= 4) ok('cantera T1 con ' + boot.youth.length + ' juveniles'); else fail('cantera T1 pobre: ' + boot.youth.length);
const raulT1 = boot.youth.find((y) => /raúl bravo/i.test(y.name));
if (raulT1) ok(`Raúl Bravo en la cantera T1 con ${raulT1.age} años (debut ${raulT1.debut})`); else fail('Raúl Bravo no está en la cantera T1');

/* --- fichar un inferior ajeno para el filial (camino real de sign) ---
   Desde el slice 15 el juvenil ejerce su voluntad: se barre la bolsa por
   precio ascendente contra la misma gramática determinista que consume
   sign() y se ficha el primero que acepta. */
const fichajeInf = await page.evaluate(() => {
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const REP = PCF.evolution && PCF.evolution.reputation;
  const seasonYear = parseInt(D.season, 10) || 2000;
  const rep = L.reputationInfo ? L.reputationInfo().rep : 60;
  const acepta = (x) => {
    if (!REP || typeof x.repOrigen !== 'number' || !isFinite(x.repOrigen)) return true;
    return REP.signRoll(x.id, seasonYear) < REP.signPct(rep, x.repOrigen, x.med);
  };
  const cands = (D.transfers || []).filter((t) => t.scout === 'inferior')
    .slice().sort((a, b) => a.price - b.price);
  if (!cands.length) return { error: 'sin entrada inferior en la bolsa' };
  const inf = cands.find((t) => acepta(t) && t.price <= s.budget && t.price <= s.money);
  if (!inf) return { error: 'ningún inferior asequible acepta' };
  const okSign = L.sign(inf.id);
  const yid = inf.youthId || ('x-' + inf.id);
  return {
    okSign, id: yid, name: inf.name, club: inf.club, age: inf.age,
    enFilial: L.youthPool().some((y) => y.id === yid),
    youthPlus: (s.youthPlus || []).length,
  };
});
if (fichajeInf.okSign && fichajeInf.enFilial) ok(`inferior fichado para el filial: ${fichajeInf.name} (${fichajeInf.age} años, del ${fichajeInf.club})`);
else fail('no se pudo fichar inferior: ' + JSON.stringify(fichajeInf));

/* --- simular la temporada completa --- */
const played = await page.evaluate(() => {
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
if (played.over) ok('temporada completa simulada: ' + played.ev + ' eventos');
else { fail('la temporada no terminó'); await browser.close(); process.exit(1); }

/* --- transición a 2001/02 --- */
/* el cierre de temporada puede dejar una pantalla auto-abierta tapando el
   escritorio (cese/campeón/futuro): capas cerradas antes de tocar el desk */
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
if (!hayBoton) { fail('no existe el botón next-season'); await browser.close(); process.exit(1); }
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

/* === AUDITORÍA DE LA T+1 === */
const t2 = await page.evaluate(() => {
  if (!window.PCF || !PCF.DATA || !PCF.league) return null;
  const L = PCF.league, D = PCF.DATA;
  return {
    season: D.season,
    youth: (D.youth || []).map((y) => ({ id: y.id, name: y.name, age: y.age, debut: y.debut })),
    youthPlus: (L.state.youthPlus || []).map((y) => ({ id: y.id, name: y.name, age: y.age })),
    news: L.state.news.map((n) => ({ key: n.key, params: n.params || {}, cat: n.cat })),
    leaguePlayers: Object.entries(D.leaguePlayers || {}).map(([team, arr]) => ({ team, names: arr.map((p) => p.s) })),
    poolSize: L.youthPool().length,
  };
});
if (!t2) { fail('la T+1 no arrancó tras la recarga'); await browser.close(); process.exit(1); }
if (t2.season === '2001/2002') ok('la temporada nueva es 2001/2002'); else fail('season incorrecta: ' + t2.season);

/* cantera propia envejecida +1 exacto */
const esperadas = { 'Raúl Bravo': 20, 'Javier Portillo': 19, 'Valdo': 20, 'Rubén': 19, 'Borja': 20 };
const malEnvejecidos = [];
Object.entries(esperadas).forEach(([nombre, edad]) => {
  const y = t2.youth.find((x) => x.name.toLowerCase().includes(nombre.toLowerCase()));
  if (!y) malEnvejecidos.push(nombre + ' ausente');
  else if (y.age !== edad) malEnvejecidos.push(`${nombre} ${y.age}≠${edad}`);
});
if (!malEnvejecidos.length) ok('cantera propia cruza envejecida +1 exacto (5/5)'); else fail('envejecimiento de cantera: ' + malEnvejecidos.join(' | '));

/* youthPlus cruzó la transición envejecido +1 */
const yp = t2.youthPlus.find((y) => y.id === fichajeInf.id);
if (yp && yp.age === fichajeInf.age + 1) ok(`youthPlus cruza la transición: ${yp.name} ${fichajeInf.age}→${yp.age}`);
else fail('youthPlus no cruzó o edad incoherente: ' + JSON.stringify({ yp, esperado: fichajeInf.age + 1 }));

/* noticias de debut */
const newsPropia = t2.news.find((n) => n.key.includes('está listo: esta temporada puede debutar') && /raúl bravo/i.test(n.params.name || ''));
if (newsPropia) ok('noticia de debut propia en el diario (Raúl Bravo, cat ' + newsPropia.cat + ')');
else fail('no hay noticia de debut de Raúl Bravo: ' + JSON.stringify(t2.news.slice(0, 12)));
const newsPortillo = t2.news.find((n) => n.key.includes('está listo: esta temporada puede debutar') && /portillo/i.test(n.params.name || ''));
if (!newsPortillo) ok('control negativo: Portillo (debut 2002) NO se anuncia todavía'); else fail('Portillo anunciado antes de tiempo');
const newsPerlas = t2.news.filter((n) => n.key.includes('la perla más esperada de su cantera debutará'));
const nombresPerlas = newsPerlas.map((n) => (n.params.name || '') + '@' + (n.params.club || '')).join(' · ');
if (newsPerlas.length >= 1 && /saviola/i.test(nombresPerlas) && /Barcelona/.test(nombresPerlas)) ok('perlas grandes de liga anunciadas: ' + nombresPerlas);
else fail('noticias de perlas rivales incorrectas: ' + nombresPerlas);
const newsSalto = t2.news.find((n) => n.key.includes('dan el salto al fútbol profesional'));
if (newsSalto && newsSalto.params.n === 15) ok(`noticia agregada del salto generacional (n=${newsSalto.params.n})`);
else fail('noticia agregada incorrecta: ' + JSON.stringify(newsSalto || null));

/* debutantes rivales en el índice de la liga */
const todosLosNombres = t2.leaguePlayers.flatMap((x) => x.names);
if (todosLosNombres.includes('Saviola')) ok('Saviola ya está en el índice de la liga (debutó en el Barcelona)');
else fail('Saviola no aparece en leaguePlayers');
if (todosLosNombres.includes('Motta')) ok('Thiago Motta también en el índice'); else fail('Thiago Motta no aparece en leaguePlayers');
if (!todosLosNombres.includes('Iniesta')) ok('control negativo: Iniesta (debut 2002) NO está todavía en el índice');
else fail('Iniesta aparece antes de tiempo en leaguePlayers');

/* unicidad: el youthPlus no existe en la liga como profesional */
const apareceComoPro = t2.leaguePlayers.some((x) => x.names.some((nm) => fichajeInf.name.endsWith(nm) && nm.length > 4));
if (!apareceComoPro) ok(`unicidad: ${fichajeInf.name} no existe como profesional en la liga (es tuyo)`);
else fail('el youthPlus aparece también en el índice de la liga: ' + fichajeInf.name);

/* --- la ventana FILIAL muestra a los debutantes y permite promover ---
   OJO: la pantalla de pretemporada se auto-abre tras la recarga de la
   temporada nueva — hay que cerrar las capas antes de tocar el desk. */
for (let i = 0; i < 4; i++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}
await page.locator('[data-open="plantilla"]:visible').first().click();
await page.waitForTimeout(900);
await page.locator('#modal [data-open="filial"], [data-open="filial"]').first().click();
await page.waitForTimeout(1000);
const filial = await page.evaluate(() => ({
  items: document.querySelectorAll('#modal-body .item').length,
  botones: document.querySelectorAll('[data-action="promote"]').length,
  bravoBtn: !!document.querySelector('[data-action="promote"][data-arg="Q314494"]'),
}));
await page.screenshot({ path: outDir + '/entretemporada-cantera-filial-t2.png' });
if (filial.items === t2.poolSize && filial.botones === t2.poolSize) ok(`ventana FILIAL en T+1: ${filial.items} juveniles con su botón de subir`);
else fail(`filial inconsistente: items ${filial.items}, botones ${filial.botones}, pool ${t2.poolSize}`);
if (filial.bravoBtn) ok('Raúl Bravo (debutante T+1) aparece en la ventana con botón de subir'); else fail('Raúl Bravo no tiene botón en el filial');

/* --- promover al debutante T+1 por la interfaz real --- */
await page.locator('[data-action="promote"][data-arg="Q314494"]').first().click();
await page.waitForTimeout(900);
const promo = await page.evaluate(() => {
  const s = PCF.league.state;
  const j = s.squad.find((p) => p.id === 'yQ314494');
  return j ? { name: j.name, med: j.med, age: j.age, num: j.num, youth: j.youth } : null;
});
if (promo && promo.med >= 50 && promo.med <= 70) ok(`Raúl Bravo sube al primer equipo: med ${promo.med}, dorsal ${promo.num}, ${promo.age} años`);
else fail('la promoción de Raúl Bravo falló: ' + JSON.stringify(promo));

/* --- meterlo en el once y jugar un partido: Esc cierra el modal del
   filial y Volver cierra la pantalla Plantilla que tapa el desk --- */
await page.keyboard.press('Escape');
await page.locator('.scr__back').first().click().catch(() => {});
await page.waitForTimeout(500);
const xi = await page.evaluate(() => {
  const s = PCF.league.state, D = PCF.DATA;
  const j = s.squad.find((p) => p.id === 'yQ314494');
  if (!j) return null;
  if (!Array.isArray(s.squad18)) s.squad18 = [];
  if (!s.squad18.includes(j.id)) {
    if (s.squad18.length >= 18) s.squad18.pop();
    s.squad18.push(j.id);
  }
  const slots = D.formations[s.formation];
  let idx = slots.findIndex((sl) => sl.pos === j.pos);
  if (idx < 0) idx = slots.findIndex((sl) => sl.pos !== 'POR');
  s.xi[idx] = j.id;
  return { slot: idx, jugador: j.name };
});
if (xi) ok('debutante colocado en el once (slot ' + xi.slot + ')'); else fail('no se pudo meter al debutante en el once');
/* los amistosos de la pretemporada no entran en s.played: se sigue
   pulsando SEGUIR hasta la primera jornada oficial de la T+1 (tope 8) */
let match = { jugados: 0 };
for (let i = 0; i < 8 && match.jugados < 1; i++) {
  /* una pantalla auto-abierta (fin de pretemporada, cese…) o el modal del
     resultado anterior pueden tapar el desk: capas cerradas antes de
     pulsar SEGUIR, y nunca un click a ciegas contra un timeout largo */
  for (let c = 0; c < 3; c++) {
    const tapado = await page.evaluate(() => {
      const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
      return (sc && !sc.hidden) || (md && !md.hidden);
    });
    if (!tapado) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.locator('#btn-play:visible').first().click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(1200);
  const jugar = page.locator('#modal [data-action="quick"]:visible, #modal [data-action="pre-play"]:visible, #modal [data-action="kickoff"]:visible').first();
  if (await jugar.count()) await jugar.click().catch(() => {});
  await page.waitForTimeout(4500);
  match = await page.evaluate(() => {
    const s = PCF.league.state;
    return { jugados: Object.keys(s.played).length, xiContiene: s.lastMatch ? s.xi.includes('yQ314494') : false };
  });
}
if (match.jugados >= 1) ok('partido de la T+1 jugado con el debutante en el once'); else fail('no se jugó el partido de la T+1');
await page.screenshot({ path: outDir + '/entretemporada-cantera-partido.png' });

/* --- persistencia: grabar y recargar --- */
await page.evaluate(() => PCF.league.save());
await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
await page.waitForTimeout(2000);
const pers = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    season: PCF.DATA.season,
    bravo: s.squad.some((p) => p.id === 'yQ314494'),
    youthPlus: (s.youthPlus || []).length,
    jugados: Object.keys(s.played).length,
    noticiaBravo: s.news.some((n) => (n.key || '').includes('puede debutar con el primer equipo')),
  };
});
if (pers.season === '2001/2002' && pers.bravo) ok('persistencia: tras recarga sigue la T+1 y Raúl Bravo en la plantilla');
else fail('persistencia rota: ' + JSON.stringify(pers));
if (pers.youthPlus === 1) ok('persistencia: el youthPlus sigue en el filial tras recarga'); else fail('youthPlus perdido tras recarga: ' + pers.youthPlus);
if (pers.jugados >= 1) ok('persistencia: el partido jugado sobrevive'); else fail('el avance no sobrevive a la recarga');
await page.screenshot({ path: outDir + '/entretemporada-cantera-t2.png' });

console.log('\n== RESULTADO ==');
console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
fails.forEach((f) => console.log('  FAIL:', f));
errors.slice(0, 8).forEach((e) => console.log('  JS:', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
