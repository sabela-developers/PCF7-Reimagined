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
   · Tiradores y Alineación siguen alcanzables desde la pestaña General;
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

/* Desde la táctica en dos niveles (d24dd1f) la pantalla abre en GENERAL;
   este harness es el de la pizarra trasplantada y tiene que entrar por la
   pestaña AVANZADAS. La navegación a Tiradores/Alineación se hace desde
   GENERAL, que es donde la sesión paralela dejó esos accesos. */
async function openTacticasAvanzadas() {
  /* En pantallas como Tiradores conviven el acceso visible de vuelta y la
     entrada oculta del escritorio bajo la capa de pantalla: .first() puede
     resolver justo la oculta y playwright esperaría eternamente. Elegir el
     primer botón realmente visible es la navegación honesta del usuario. */
  const accesos = page.locator('[data-open="tacticas"]');
  const n = await accesos.count();
  let abierto = false;
  for (let i = 0; i < n; i++) {
    const b = accesos.nth(i);
    if (await b.isVisible()) { await b.click(); abierto = true; break; }
  }
  if (!abierto) throw new Error('no hay acceso visible a Tácticas');
  await page.waitForTimeout(700);
  const tab = page.locator('[data-action="tac-tab"][data-arg="avanzadas"]').first();
  if (await tab.count()) await tab.click();
  await page.waitForTimeout(2600);
}
async function openTacticasGeneralDesdeAvanzadas() {
  await page.locator('[data-action="tac-tab"][data-arg="general"]').first().click();
  await page.waitForTimeout(650);
}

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

/* --- abrir Tácticas → AVANZADAS: allí vive el iframe con la página original --- */
await openTacticasAvanzadas();

const shell = await page.evaluate(() => ({
  iframe: !!document.querySelector('#scr-body iframe[data-tacpro]'),
  tabs: [...document.querySelectorAll('.tac-tabs [data-action="tac-tab"]')].map(b => b.textContent.trim()),
  note: !!document.querySelector('[data-tacpro-note]'),
  oldTable: !!document.querySelector('.tac__table'),
  volver: !!document.querySelector('.scr__back'),
}));
console.log('=== MARCO DE LA PANTALLA ===');
console.log(JSON.stringify(shell, null, 1));
check(shell.iframe, 'no se montó el iframe de la página en Avanzadas');
check(!shell.oldTable, 'la pizarra clásica sigue visible (debe quedar detrás)');
check(shell.tabs.length === 2 && shell.note, 'las pestañas General/Avanzadas o la nota de siembra no están en el marco');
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
      lanes: (s.tactics.pro && s.tactics.pro.slots[(s.tactics.pro.activeSlot || 0)]
        && s.tactics.pro.slots[(s.tactics.pro.activeSlot || 0)].attackLanes.slice()) || null,
      activePlan: (s.tactics.pro && s.tactics.pro.activeSlot) || 0,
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

/* ================= PASO 3c — PERSISTENCIA DE VUELTA =================
   Edición real dentro de la página (drags de ratón sobre el canvas, clic
   en carril vacío, selector de rol, conmutador de plan) → el vigilante
   vuelca a tactics.pro → salir y volver muestra exactamente el dibujo
   dejado (regla de oro) → grabar/recargar/cargar liga lo conserva. */
let golden = null;
if (frame) {
  console.log('=== 3c: EDICIÓN DENTRO DE LA PÁGINA ===');
  await frame.evaluate(() => {
    window.setAppMode('board');
    window.setTacticPhase('attack');
    window.setBoardTool('move');
  });
  await page.waitForTimeout(300);

  /* Control de la regla de oro invertida: sembrar NO es progreso — abrir
     la pizarra y mirarla no puede ensuciar el save. */
  const cleanBefore = await page.evaluate(() => PCF.league.unsavedProgress());
  check(!cleanBefore, '3c: abrir la pizarra sin editar ya ensucia el progreso — la siembra debe ser neutra');

  /* Geometría de puntero: el canvas dentro del iframe — el rect del iframe
     en el padre más el rect del canvas en su documento (sin bordes). */
  const geom = await page.evaluate(() => {
    const fr = document.querySelector('#scr-body iframe[data-tacpro]');
    const r = fr.getBoundingClientRect();
    return { x: r.x, y: r.y };
  });
  const cbox = await frame.evaluate(() => {
    const r = document.getElementById('pitch-canvas').getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  const px = (nx, ny) => ({ x: geom.x + cbox.x + nx * cbox.w, y: geom.y + cbox.y + ny * cbox.h });
  const dragTo = async (from, to) => {
    const a = px(from.x, from.y), b = px(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) await page.mouse.move(a.x + (b.x - a.x) * i / 6, a.y + (b.y - a.y) * i / 6);
    await page.mouse.up();
    await page.waitForTimeout(150);
  };

  const before = await frame.evaluate(() => {
    const st = window.PCFPRO.state;
    const sl = st.slots[st.activeSlot];
    return {
      slot: st.activeSlot,
      pos5: { ...sl.attackPos[5] }, pos7: { ...sl.attackPos[7] },
      press: sl.pressureLineX, lanes: sl.attackLanes.slice(),
      nArrows: sl.arrows.length,
      role5: st.players[5].role,
      realId6: (window.__pcfRealIds || {})[6],
    };
  });
  console.log('estado antes de editar:', JSON.stringify(before));
  check(before.slot === 0, `3c: el plan activo inicial no es el A (${before.slot})`);

  /* 1) mover la chapa del slot 5 con drag real de ratón */
  const tgt5 = { x: before.pos5.x + 0.08, y: before.pos5.y - 0.06 };
  await dragTo(before.pos5, tgt5);
  /* 2) trazar un desmarque desde la chapa del slot 7 con la herramienta */
  await frame.locator('#tool-arrow-run').click();
  await page.waitForTimeout(120);
  const tgtArrow = { x: Math.min(0.94, before.pos7.x + 0.15), y: Math.min(0.92, before.pos7.y + 0.10) };
  await dragTo(before.pos7, tgtArrow);
  await frame.locator('#tool-move').click();
  await page.waitForTimeout(120);
  /* 3) adelantar la línea de presión en fase sin balón */
  await frame.locator('#btn-phase-def').click();
  await page.waitForTimeout(150);
  await dragTo({ x: before.press, y: 0.5 }, { x: before.press + 0.08, y: 0.5 });
  await frame.locator('#btn-phase-att').click();
  await page.waitForTimeout(150);
  /* 4) iluminar un carril con clic en vacío — el punto más alejado de
        cualquier chapa, calculado en la propia página */
  const empty = await frame.evaluate(() => {
    const st = window.PCFPRO.state;
    const pos = st.slots[st.activeSlot].attackPos;
    let best = null, bestd = -1;
    for (let gx = 0.15; gx <= 0.9; gx += 0.05) for (let gy = 0.1; gy <= 0.9; gy += 0.05) {
      let dmin = 9;
      pos.forEach(p => { const d = Math.hypot((p.x - gx) * 1.5, p.y - gy); if (d < dmin) dmin = d; });
      if (dmin > bestd) { bestd = dmin; best = { x: gx, y: gy }; }
    }
    return best;
  });
  const laneIdx = empty.y < 0.333 ? 0 : empty.y < 0.666 ? 1 : 2;
  const pEmpty = px(empty.x, empty.y);
  await page.mouse.click(pEmpty.x, pEmpty.y);
  await page.waitForTimeout(150);
  /* 5) cambiar el rol del jugador 5 con el selector real de la barra */
  const newRole = before.role5 === 'PIV' ? 'ORG' : 'PIV';
  await frame.locator('#squad-list select').nth(5).selectOption(newRole);
  await page.waitForTimeout(150);
  /* 6) conmutar al PLAN C con el botón real */
  await frame.locator('#slot-btn-2').click();
  await page.waitForTimeout(200);

  const edited = await frame.evaluate(() => {
    const st = window.PCFPRO.state;
    const sl = st.slots[0];
    return {
      pos5: { ...sl.attackPos[5] },
      arrows: sl.arrows.map(a => ({ playerId: a.playerId, type: a.type, toX: a.toX, toY: a.toY, targetOpponentId: a.targetOpponentId })),
      press: sl.pressureLineX,
      lanes: sl.attackLanes.slice(),
      role5: st.players[5].role,
      active: st.activeSlot,
    };
  });
  console.log('estado tras editar:', JSON.stringify(edited));
  check(Math.abs(edited.pos5.x - tgt5.x) < 0.03 && Math.abs(edited.pos5.y - tgt5.y) < 0.03,
    `3c: el drag de la chapa no movió attackPos[5] (${JSON.stringify(edited.pos5)} vs ${JSON.stringify(tgt5)})`);
  check(edited.arrows.some(a => a.playerId === 8 && a.type === 'arrow_run'),
    `3c: el desmarque del slot 7 no quedó trazado (${JSON.stringify(edited.arrows)})`);
  check(edited.press > before.press + 0.04, `3c: la línea de presión no se adelantó (${before.press} → ${edited.press})`);
  check(edited.lanes[laneIdx] === !before.lanes[laneIdx], `3c: el carril ${laneIdx} no se conmutó`);
  check(edited.role5 === newRole, `3c: el rol del jugador 5 no cambió (${before.role5} → ${edited.role5})`);
  check(edited.active === 2, `3c: el plan activo no conmutó a C (${edited.active})`);

  /* El vigilante de 500 ms tiene que volcar solo — espera holgada */
  await page.waitForTimeout(1100);
  const proCheck = await page.evaluate(() => {
    const s = PCF.league.state;
    const pro = s.tactics && s.tactics.pro;
    return {
      exists: !!pro, v: pro && pro.v, activeSlot: pro && pro.activeSlot,
      formSig: pro && pro.formSig,
      slot0: pro && pro.slots && pro.slots[0] ? {
        pos5: pro.slots[0].attackPos[5],
        arrows: pro.slots[0].arrows,
        press: pro.slots[0].pressureLineX,
        lanes: pro.slots[0].attackLanes,
      } : null,
      roles: pro && pro.roles,
      legacyGone: s.tactics.advanced === undefined && s.tactics.activePlan === undefined,
      dirty: PCF.league.unsavedProgress(),
    };
  });
  console.log('=== 3c: VOLCADO A tactics.pro ===');
  console.log(JSON.stringify(proCheck, null, 1));
  check(proCheck.exists && proCheck.v === 1, '3c: tactics.pro no existe tras editar');
  check(proCheck.dirty, '3c: editar la pizarra no marca progreso sin grabar — el dibujo ES progreso');
  if (proCheck.exists) {
    check(proCheck.activeSlot === 2, `3c: pro.activeSlot no es 2 (${proCheck.activeSlot})`);
    check(proCheck.legacyGone, '3c paso4: quedan campos del modelo viejo en el save (advanced/activePlan deben estar borrados)');
    check(proCheck.slot0 && Math.abs(proCheck.slot0.pos5.x - edited.pos5.x) < 0.005 && Math.abs(proCheck.slot0.pos5.y - edited.pos5.y) < 0.005,
      `3c: la posición volcada no es la editada (${JSON.stringify(proCheck.slot0 && proCheck.slot0.pos5)})`);
    check(proCheck.slot0 && proCheck.slot0.arrows.some(a => a.slot === 7 && a.type === 'arrow_run'),
      `3c: la flecha volcada no está por SLOT de sistema (${JSON.stringify(proCheck.slot0 && proCheck.slot0.arrows)})`);
    check(proCheck.slot0 && Math.abs(proCheck.slot0.press - edited.press) < 0.005, '3c: la presión volcada no es la editada');
    check(proCheck.slot0 && JSON.stringify(proCheck.slot0.lanes) === JSON.stringify(edited.lanes), '3c: los carriles volcados no son los editados');
    check(proCheck.roles && proCheck.roles[String(before.realId6)] === newRole,
      `3c: el rol no se guardó por id real (${before.realId6} → ${JSON.stringify(proCheck.roles)})`);
  }
  golden = {
    pos5: edited.pos5, press: edited.press, lanes: edited.lanes,
    arrowSlot7: true, role5: newRole, activeSlot: 2,
  };
  await page.screenshot({ path: `${outDir}/tacpro-3c-editado.png` });
}

/* --- Tiradores sigue alcanzable desde GENERAL y vuelve a la pizarra --- */
await openTacticasGeneralDesdeAvanzadas();
await page.locator('#scr-body [data-open="tiradores"]').first().click();
await page.waitForTimeout(900);
const tir = await page.evaluate(() => ({
  table: !!document.querySelector('.tir__table'),
  back: !!document.querySelector('[data-open="tacticas"]'),
}));
console.log('=== TIRADORES ===');
console.log(JSON.stringify(tir, null, 1));
check(tir.table, 'la pantalla de tiradores no se abrió desde General');
await openTacticasAvanzadas();
const backToPro = await page.evaluate(() => !!document.querySelector('#scr-body iframe[data-tacpro]'));
check(backToPro, 'volver de tiradores no recupera la página trasplantada en Avanzadas');

/* --- REGLA DE ORO 3c: la vuelta muestra exactamente el dibujo dejado --- */
if (golden) {
  const frame2 = page.frames().find(f => f.url().includes('tacpro.html'));
  check(!!frame2, '3c: playwright no ve el frame resembrado');
  if (frame2) {
    /* La siembra corre tras el load del documento nuevo — espera a que
       exista PCFPRO y la referencia esté fijada (el once real en sitio). */
    await page.waitForTimeout(1400);
    const reseed = await frame2.evaluate(() => {
      const st = window.PCFPRO && window.PCFPRO.state;
      if (!st) return { pro: false };
      const sl = st.slots[0];
      return {
        pro: true,
        pos5: { ...sl.attackPos[5] },
        arrows: sl.arrows.map(a => ({ playerId: a.playerId, type: a.type })),
        press: sl.pressureLineX,
        lanes: sl.attackLanes.slice(),
        role5: st.players[5].role,
        active: st.activeSlot,
      };
    });
    console.log('=== 3c: REGLA DE ORO TRAS SALIR Y VOLVER ===');
    console.log(JSON.stringify(reseed, null, 1));
    check(reseed.pro, '3c: el frame resembrado no expone PCFPRO');
    check(Math.abs(reseed.pos5.x - golden.pos5.x) < 0.005 && Math.abs(reseed.pos5.y - golden.pos5.y) < 0.005,
      `3c oro: la chapa movida no sobrevive a salir/volver (${JSON.stringify(reseed.pos5)} vs ${JSON.stringify(golden.pos5)})`);
    check(reseed.arrows.some(a => a.playerId === 8 && a.type === 'arrow_run'), '3c oro: la flecha no sobrevive a salir/volver');
    check(Math.abs(reseed.press - golden.press) < 0.005, `3c oro: la presión no sobrevive (${reseed.press} vs ${golden.press})`);
    check(JSON.stringify(reseed.lanes) === JSON.stringify(golden.lanes), `3c oro: los carriles no sobreviven (${JSON.stringify(reseed.lanes)})`);
    check(reseed.role5 === golden.role5, `3c oro: el rol no sobrevive (${reseed.role5} vs ${golden.role5})`);
    check(reseed.active === golden.activeSlot, `3c oro: el plan activo no sobrevive (${reseed.active})`);
    await page.screenshot({ path: `${outDir}/tacpro-3c-reglaoro.png` });

    /* --- persistencia real: grabar, recargar la página entera y volver
           por «manager → Cargar liga» — el dibujo tiene que seguir exacto --- */
    const saveOk = await page.evaluate(() => PCF.league.save());
    check(saveOk, '3c: la grabación devolvió false');
    await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(1000);
    await page.locator('[data-lmod="manager"]').first().click();
    await page.waitForTimeout(800);
    const loadBtn = page.locator('[data-ps="load"]').first();
    check(await loadBtn.count() > 0, '3c: la reentrada no ofrece «Cargar liga»');
    if (await loadBtn.count()) {
      await loadBtn.click();
      await page.waitForTimeout(1500);
    }
    await openTacticasAvanzadas();
    const frame3 = page.frames().find(f => f.url().includes('tacpro.html'));
    check(!!frame3, '3c: no hay frame tras la recarga real');
    if (frame3) {
      const reloaded = await frame3.evaluate(() => {
        const st = window.PCFPRO && window.PCFPRO.state;
        if (!st) return { pro: false };
        const sl = st.slots[0];
        return {
          pro: true,
          pos5: { ...sl.attackPos[5] },
          arrows: sl.arrows.map(a => ({ playerId: a.playerId, type: a.type })),
          press: sl.pressureLineX,
          lanes: sl.attackLanes.slice(),
          role5: st.players[5].role,
          active: st.activeSlot,
        };
      });
      console.log('=== 3c: PERSISTENCIA TRAS GRABAR/RECARGAR/CARGAR ===');
      console.log(JSON.stringify(reloaded, null, 1));
      check(reloaded.pro, '3c: el frame post-recarga no expone PCFPRO');
      check(Math.abs(reloaded.pos5.x - golden.pos5.x) < 0.005 && Math.abs(reloaded.pos5.y - golden.pos5.y) < 0.005,
        '3c save: la chapa movida no sobrevive a grabar/recargar');
      check(reloaded.arrows.some(a => a.playerId === 8 && a.type === 'arrow_run'), '3c save: la flecha no sobrevive a grabar/recargar');
      check(Math.abs(reloaded.press - golden.press) < 0.005, '3c save: la presión no sobrevive a grabar/recargar');
      check(JSON.stringify(reloaded.lanes) === JSON.stringify(golden.lanes), '3c save: los carriles no sobreviven a grabar/recargar');
      check(reloaded.role5 === golden.role5, '3c save: el rol no sobrevive a grabar/recargar');
      check(reloaded.active === golden.activeSlot, '3c save: el plan activo no sobrevive a grabar/recargar');
      /* Control neutro post-carga: la partida recién cargada está limpia y
         mirar la pizarra un rato no puede ensuciarla. */
      await page.waitForTimeout(1200);
      const cleanAfter = await page.evaluate(() => PCF.league.unsavedProgress());
      check(!cleanAfter, '3c: mirar la pizarra tras cargar ensucia el progreso — la re-siembra debe ser neutra');

      /* --- coherencia estructural (diseño §4.5): cambiar la formación en
             Alineación re-deriva las posiciones del plan ACTIVO y conserva
             flechas/presión/carriles; los planes no activos no se tocan --- */
      const forms = await page.evaluate(() => ({
        cur: PCF.league.state.formation,
        slot2label: PCF.league.state.tactics.pro && PCF.league.state.tactics.pro.slots[2]
          ? PCF.league.state.tactics.pro.slots[2].formation : null,
        avail: Object.keys(PCF.DATA.formations || {}),
      }));
      /* Hay que esquivar la formación viva Y la etiqueta del plan activo:
         si coincidieran, la regla de coherencia no re-deriva nada por
         diseño (el dibujo ya declara ser esa forma) y la prueba no mediría
         nada. */
      const newForm = forms.avail.find(f => f !== forms.cur && f !== forms.slot2label);
      check(!!newForm, '3c: no hay otra formación para la prueba de coherencia');
      if (newForm) {
        /* estado del plan activo (C) antes del cambio estructural — el array
           ENTERO de posiciones: los slots defensivos comparten geometría
           entre formaciones y uno suelto puede coincidir por diseño */
        const slot2Before = await frame3.evaluate(() => {
          const sl = window.PCFPRO.state.slots[2];
          return { press: sl.pressureLineX, lanes: sl.attackLanes.slice(), nArrows: sl.arrows.length, atk: JSON.stringify(sl.attackPos) };
        });
        /* salir a Alineación desde GENERAL y cambiar la formación de verdad */
        await openTacticasGeneralDesdeAvanzadas();
        await page.locator('#scr-body [data-open="alineacion"]').first().click();
        await page.waitForTimeout(1500);
        const fbtn = page.locator(`#scr-body [data-action="formation"][data-arg="${newForm}"]`).first();
        check(await fbtn.count() > 0, `3c: no está el botón de formación ${newForm} en Alineación`);
        if (await fbtn.count()) await fbtn.click();
        await page.waitForTimeout(1200);
        const formNow = await page.evaluate(() => PCF.league.state.formation);
        check(formNow === newForm, `3c: la formación no cambió en Alineación (${formNow})`);
        /* volver a Tácticas por el escritorio: la coherencia actúa en la siembra */
        await page.locator('.scr__back').first().click();
        await page.waitForTimeout(900);
        await openTacticasAvanzadas();
        const frame4 = page.frames().find(f => f.url().includes('tacpro.html'));
        check(!!frame4, '3c: no hay frame tras el cambio de formación');
        if (frame4) {
          const coh = await frame4.evaluate(() => {
            const st = window.PCFPRO.state;
            const a = st.slots[2], b = st.slots[0];
            return {
              form2: a.formation, atk2: JSON.stringify(a.attackPos),
              press2: a.pressureLineX, lanes2: a.attackLanes.slice(), nArrows2: a.arrows.length,
              pos5slot0: { ...b.attackPos[5] },
            };
          });
          const proCoh = await page.evaluate(() => {
            const pro = PCF.league.state.tactics.pro;
            return pro ? { formSig: pro.formSig, form2: pro.slots[2].formation } : null;
          });
          console.log('=== 3c: COHERENCIA ESTRUCTURAL TRAS CAMBIO DE FORMACIÓN ===');
          console.log(JSON.stringify({ coh, proCoh, newForm }, null, 1));
          check(coh.form2 === newForm, `3c coh: el plan activo no adopta la formación nueva (${coh.form2} vs ${newForm})`);
          check(coh.atk2 !== slot2Before.atk, '3c coh: las posiciones del plan activo no se re-derivaron del esquema nuevo');
          check(Math.abs(coh.press2 - slot2Before.press) < 0.005, '3c coh: la presión del plan activo no se conservó');
          check(JSON.stringify(coh.lanes2) === JSON.stringify(slot2Before.lanes), '3c coh: los carriles del plan activo no se conservaron');
          check(coh.nArrows2 === slot2Before.nArrows, '3c coh: las flechas del plan activo no se conservaron');
          check(Math.abs(coh.pos5slot0.x - golden.pos5.x) < 0.005 && Math.abs(coh.pos5slot0.y - golden.pos5.y) < 0.005,
            '3c coh: el plan NO activo perdió su dibujo — no debe tocarse');
          check(proCoh && proCoh.formSig === newForm, `3c coh: formSig no se actualizó en el save (${proCoh && proCoh.formSig})`);
        }
      }
    }
  }
}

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
