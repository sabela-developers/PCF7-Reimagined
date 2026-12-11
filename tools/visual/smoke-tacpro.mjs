/* Verificación end-to-end del TRASPLANTE DE TÁCTICAS — pasos 3a/3b:
   la pantalla Tácticas del manager es la página original del usuario
   (public/tacpro.html) montada en iframe y sembrada con la verdad del
   manager. Comprueba:
   · arranque limpio y entrada a Tácticas sin errores JS (propios e iframe);
   · el once que pinta la página es el REAL del guardado (nombres y medias
     en el orden del sistema — no el mock Cañizares/Salgado/…);
   · los tres slots de la página siembran los planes A/B/C del manager
     (formación, línea de presión, carriles);
   · el rival es el próximo real del calendario con su plantilla del pack;
   · la cabecera/marcador TV/crónica llevan los equipos reales;
   · el sidebar se reconstruye con 11 fichas y la media del XI;
   · la barra de accesos mantiene Tiradores y Alineación alcanzables;
   · Volver cierra la pantalla y devuelve al escritorio;
   · control negativo: la página standalone degrada a su equipo de
     demostración sin errores, y el arranque del juego no se rompe.
   OJO: la página es español-fijo por deuda aceptada del trasplante.
   Uso: node tools/visual/smoke-tacpro.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
/* «Failed to load resource» no trae la URL en el texto: en vez de adivinar,
   los recursos rotos se vigilan por el listener de respuestas con URL exacta
   (el único 404 conocido y ajeno a la pieza es /favicon.ico, ruido
   preexistente del servidor vite — no hay favicon en public/). */
const broken = [];
page.on('console', (m) => {
  if (m.type() !== 'error') return;
  const t = m.text();
  if (t.includes('favicon') || t.startsWith('Failed to load resource')) return;
  errors.push(t.slice(0, 180));
});
page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon.ico')) broken.push(r.status() + ' ' + r.url().slice(0, 140)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

/* --- control negativo 1: la página standalone degrada a su demo sin errores --- */
await page.goto(url + 'tacpro.html', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {});
await page.waitForTimeout(1800);
const solo = await page.evaluate(() => ({
  pro: !!window.PCFPRO,
  players: window.PCFPRO ? window.PCFPRO.state.players.map(p => p.name) : [],
  rows: document.querySelectorAll('#squad-list > div').length,
}));
console.log('=== CONTROL NEGATIVO: tacpro.html STANDALONE ===');
console.log(JSON.stringify(solo, null, 1));
check(solo.pro, 'standalone: no existe window.PCFPRO');
check(solo.players.includes('Cañizares') && solo.players.includes('Raúl'), 'standalone: el equipo de demostración no está intacto');
check(solo.rows === 11, `standalone: la barra lateral no pinta 11 fichas (${solo.rows})`);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
else errors.push('no existe el botón de temporada 2000/2001');
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(), season: PCF.DATA.season, team: PCF.DATA.userTeam,
}));
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);

/* --- abrir Tácticas: la pantalla es el iframe con la página original --- */
await page.locator('[data-open="tacticas"]').first().click();
await page.waitForTimeout(3200);

const shell = await page.evaluate(() => ({
  iframe: !!document.querySelector('#scr-body iframe[data-tacpro]'),
  barBtns: [...document.querySelectorAll('.tacpro-bar button')].map(b => b.textContent.trim()),
  oldTable: !!document.querySelector('.tac__table'),
  volver: !!document.querySelector('.scr__back'),
}));
console.log('=== MARCO DE LA PANTALLA ===');
console.log(JSON.stringify(shell, null, 1));
check(shell.iframe, 'no se montó el iframe de la página');
check(!shell.oldTable, 'la pizarra clásica sigue visible (debe quedar detrás)');
check(shell.barBtns.length >= 2, 'la barra de accesos no tiene Tiradores/Alineación');
check(shell.volver, 'no está el botón Volver del manager');

const frame = page.frames().find(f => f.url().includes('tacpro.html'));
check(!!frame, 'playwright no ve el frame de tacpro.html');

if (frame) {
  /* La verdad del manager, leída en el padre para cruzarla con la página. */
  const truth = await page.evaluate(() => {
    const s = PCF.league.state;
    const xi = s.xi.slice(0, 11).map(id => {
      const p = PCF.league.player(id);
      return p ? { short: p.short, med: p.med } : null;
    });
    const ev = Math.min(s.ev, PCF.league.EVENTS.length - 1);
    const fx = PCF.league.fixtureAt(ev);
    const U = PCF.DATA.userTeam;
    const oppId = fx ? (fx.h === U ? fx.a : fx.h) : null;
    const oppTeam = oppId ? PCF.league.team(oppId) : null;
    const me = PCF.league.team(U);
    return {
      xi, formation: s.formation,
      oppName: oppTeam ? (oppTeam.short || oppTeam.name) : null,
      meName: me ? me.name : null,
      pressure: s.tactics.pressure,
      lanes: (s.tactics.advanced && s.tactics.advanced.lanes) || null,
      activePlan: s.tactics.activePlan || 0,
      leaguePlayers: oppId && PCF.DATA.leaguePlayers ? (PCF.DATA.leaguePlayers[oppId] || []).map(p => p.s) : [],
    };
  });
  console.log('=== VERDAD DEL MANAGER ===');
  console.log(JSON.stringify(truth, null, 1));

  const seeded = await frame.evaluate(() => {
    const pro = window.PCFPRO;
    if (!pro) return { pro: false };
    const st = pro.state;
    return {
      pro: true,
      players: st.players.map(p => ({ id: p.id, num: p.num, name: p.name, posCode: p.posCode, posGroup: p.posGroup, ovr: p.baseOvr, role: p.role, energy: p.energy, stats: p.stats })),
      realIds: window.__pcfRealIds || null,
      homeName: st.homeName, awayName: st.awayName,
      activeSlot: st.activeSlot,
      slots: st.slots.map(sl => ({ formation: sl.formation, pressureLineX: Math.round(sl.pressureLineX * 100) / 100, lanes: sl.attackLanes.slice(), nPos: sl.attackPos.length })),
      opp: pro.opponentPlayers.map(o => ({ id: o.id, num: o.num, name: o.name, ovr: o.ovr })),
      hdrText: (document.getElementById('hdr-matchline') || {}).textContent || '',
      simHome: (document.getElementById('sim-home-name') || {}).textContent || '',
      simAway: (document.getElementById('sim-away-name') || {}).textContent || '',
      rows: document.querySelectorAll('#squad-list > div').length,
      avg: (document.getElementById('team-avg-rating') || {}).textContent || '',
      selects: document.querySelectorAll('#squad-list select').length,
      cardName: (document.querySelector('#selected-player-card .font-bold') || {}).textContent || '',
      logFirst: (document.querySelector('#event-log > div') || {}).textContent || '',
    };
  });
  console.log('=== PÁGINA SEMBRADA ===');
  console.log(JSON.stringify({ ...seeded, players: seeded.players && seeded.players.map(p => `${p.num} ${p.name} [${p.posCode}/${p.role}] ${p.ovr} e${Math.round(p.energy)}`) }, null, 1));

  check(seeded.pro, 'el iframe no expone window.PCFPRO');
  if (seeded.pro) {
    /* 1. once real en el orden del sistema: nombres y medias exactos */
    check(seeded.players.length === 11, `la página no tiene 11 fichas (${seeded.players.length})`);
    let matches = 0, mismatches = [];
    truth.xi.forEach((xp, i) => {
      if (!xp) return;
      const pg = seeded.players[i];
      if (pg && pg.name === xp.short && pg.ovr === xp.med) matches++;
      else mismatches.push(`slot ${i}: página ${pg ? pg.name + '/' + pg.ovr : '??'} vs real ${xp.short}/${xp.med}`);
    });
    check(matches >= 9, `el once de la página no es el real (${matches}/11 coinciden) — ${mismatches.slice(0, 3).join('; ')}`);
    /* Salgado NO vale de control: es del Madrid real (el mock coincide en
       él de casualidad) — el control usa solo nombres ajenos a la plantilla. */
    const mockVals = ['Cañizares', 'Puyol', 'Sergi', 'Redondo', 'Baraja', 'Vicente'];
    check(!seeded.players.some(p => mockVals.includes(p.name)), 'quedan jugadores del mock que no son del Madrid real');
    check(seeded.players[0].posGroup === 'GK', 'la ficha 0 no es el portero (la simulación lo exige)');
    check(seeded.players.every(p => p.ovr >= 40 && p.ovr <= 99), 'hay medias fuera de rango');
    check(seeded.realIds && Object.keys(seeded.realIds).length === 11, 'no quedó el mapa de ids reales para el paso 3c');
    /* 2. stats reales de los params: algún jugador con VE conocida distinta de la estimación */
    const figo = seeded.players.find(p => /figo/i.test(p.name));
    if (figo) check(figo.stats.PAS >= 70, `los stats no vienen de params reales (PAS de Figo ${figo.stats.PAS})`);
    /* 3. planes A/B/C: formación del slot vivo y presión traducida */
    check(seeded.slots.length === 3, 'no hay tres slots de plan en la página');
    const act = seeded.slots[seeded.activeSlot];
    check(act && act.formation === truth.formation, `la formación del plan vivo (${act && act.formation}) no es la real (${truth.formation})`);
    check(act && act.nPos === 11, 'el plan vivo no tiene 11 posiciones');
    if (truth.lanes) check(act && JSON.stringify(act.lanes) === JSON.stringify(truth.lanes.map(v => !!v)), `los carriles del plan vivo (${JSON.stringify(act && act.lanes)}) no son los reales (${JSON.stringify(truth.lanes)})`);
    const expectPress = Math.round((0.24 + truth.pressure / 4 * 0.48) * 100) / 100;
    check(act && Math.abs(act.pressureLineX - expectPress) < 0.02, `la línea de presión (${act && act.pressureLineX}) no traduce la real (${truth.pressure} → ${expectPress})`);
    /* 4. rival real del calendario */
    check(seeded.opp.length === 11, `el rival no tiene 11 chapas (${seeded.opp.length})`);
    check(seeded.opp[0] && seeded.opp[0].id === 101, 'el portero rival no conserva el id 101 (la simulación lo exige)');
    const oppRealHits = seeded.opp.filter(o => truth.leaguePlayers.includes(o.name)).length;
    check(oppRealHits >= 6, `el rival no es la plantilla real del pack (${oppRealHits}/11 nombres coinciden)`);
    const mockOpp = ['Molina', 'Geli', 'Caminero', 'Valerón Jr', 'Hasselbaink', 'Juninho'];
    check(!seeded.opp.some(o => mockOpp.includes(o.name) && !truth.leaguePlayers.includes(o.name)), 'quedan nombres del rival mock');
    /* 5. identidad del partido */
    check(seeded.awayName && truth.oppName && seeded.awayName.length > 1, 'sin nombre de rival en el estado de la página');
    check(!/Real Unión|Atlético Capital/.test(seeded.hdrText), 'la cabecera sigue con los equipos del mock');
    check(seeded.hdrText.includes(seeded.homeName) || seeded.hdrText.includes('Real'), 'la cabecera no lleva el club del usuario');
    check(!/R\. UNIÓN|AT\. CAPITAL/.test(seeded.simHome + ' ' + seeded.simAway), 'el marcador TV sigue con los equipos del mock');
    /* 6. sidebar reconstruido */
    check(seeded.rows === 11, `el sidebar no pinta 11 fichas (${seeded.rows})`);
    check(seeded.selects === 11, `no hay 11 selectores de rol (${seeded.selects})`);
    check(Number(seeded.avg) >= 60 && Number(seeded.avg) <= 99, `media del XI rara: ${seeded.avg}`);
    check(seeded.cardName.length > 1, 'la ficha del seleccionado no se pintó');
    check(!/Valerón Jr|At\. Capital/.test(seeded.logFirst), 'la crónica inicial sigue siendo la del mock');
  }
  await page.screenshot({ path: `${outDir}/tacpro-pizarra.png` });

  /* --- modo simulación de la página: el canvas vive y el reloj arranca --- */
  const simTest = await frame.evaluate(() => {
    const st = window.PCFPRO.state;
    const before = { mode: st.mode, minute: st.sim.minute };
    window.setAppMode('sim');
    return { before, after: st.mode };
  });
  await page.waitForTimeout(2600);
  const simTest2 = await frame.evaluate(() => {
    const st = window.PCFPRO.state;
    return { minute: st.sim.minute, tokens: st.sim.homeTokens.length, canvas: !!document.getElementById('pitch-canvas') };
  });
  console.log('=== MODO SIMULACIÓN DE LA PÁGINA ===');
  console.log(JSON.stringify({ ...simTest, ...simTest2 }, null, 1));
  check(simTest.after === 'sim', 'el modo partido 2D no se activa');
  check(simTest2.tokens === 11, `la simulación no construye 11 chapas locales (${simTest2.tokens})`);
  check(simTest2.minute > 0, 'el reloj de la simulación no corre');
  check(simTest2.canvas, 'no existe el canvas del estadio');
  await page.screenshot({ path: `${outDir}/tacpro-sim.png` });
}

/* --- Tiradores sigue alcanzable desde la barra y vuelve a la pizarra --- */
await page.locator('.tacpro-bar [data-open="tiradores"]').first().click();
await page.waitForTimeout(900);
const tir = await page.evaluate(() => ({
  table: !!document.querySelector('.tir__table'),
  back: !!document.querySelector('[data-open="tacticas"]'),
}));
console.log('=== TIRADORES ===');
console.log(JSON.stringify(tir, null, 1));
check(tir.table, 'la pantalla de tiradores no se abrió desde la barra');
await page.locator('#scr-body [data-open="tacticas"], .tir [data-open="tacticas"]').first().click();
await page.waitForTimeout(2600);
const backToPro = await page.evaluate(() => !!document.querySelector('#scr-body iframe[data-tacpro]'));
check(backToPro, 'volver de tiradores no recupera la página trasplantada');

/* --- Volver cierra la pantalla y devuelve al escritorio --- */
await page.locator('.scr__back').first().click();
await page.waitForTimeout(1200);
const desk = await page.evaluate(() => ({
  screenHidden: document.getElementById('screen').hidden || !document.querySelector('#screen:not([hidden])'),
  iframeGone: !document.querySelector('#scr-body iframe[data-tacpro]') || document.getElementById('screen').hidden,
}));
console.log('=== VOLVER ===');
console.log(JSON.stringify(desk, null, 1));
check(desk.screenHidden, 'el botón Volver no cerró la pantalla');

console.log('\n=== RESULTADO ===');
console.log('errores JS:', errors.length ? errors : 'ninguno');
console.log('recursos rotos:', broken.length ? broken : 'ninguno');
broken.forEach((b) => fails.push('recurso roto: ' + b));
console.log('fallos:', fails.length ? fails : 'ninguno');
await browser.close();
process.exit(errors.length || fails.length ? 1 : 0);
