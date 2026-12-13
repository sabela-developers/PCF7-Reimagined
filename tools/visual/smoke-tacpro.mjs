/* Smoke end-to-end de la pizarra táctica original integrada en Tácticas.
   Comprueba el modo standalone, la siembra de plantilla real, las acciones
   tácticas/modelo, el tema del manager y la persistencia tras cargar la liga.
   Uso: node tools/visual/smoke-tacpro.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(path => existsSync(path));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
const brokenMedia = [];
const fails = [];
page.on('pageerror', error => errors.push(`PAGEERROR: ${error.message}`));
page.on('console', message => {
  if (message.type() === 'error' && !message.text().includes('favicon')
    && !message.text().startsWith('Failed to load resource')) errors.push(message.text().slice(0, 180));
});
page.on('response', response => {
  if (response.status() >= 400 && response.url().includes('/media/jugadores/')) {
    brokenMedia.push(`${response.status()} ${response.url()}`);
  }
});
const check = (condition, message) => { if (!condition) fails.push(message); };
const waitForTacticsFrame = async () => {
  await page.waitForFunction(() => !!document.querySelector('#scr-body iframe[data-tacpro]'), null, { timeout: 15000 });
  await page.waitForTimeout(700);
  const frame = page.frames().find(item => item.url().includes('tacpro.html'));
  if (!frame) throw new Error('no se encontró el iframe de la pizarra');
  return frame;
};
const clickVisible = async locator => {
  for (let i = 0; i < await locator.count(); i++) {
    const candidate = locator.nth(i);
    if (await candidate.isVisible()) { await candidate.click(); return true; }
  }
  return false;
};
const openTactics = async () => {
  if (!await clickVisible(page.locator('[data-open="tacticas"]'))) throw new Error('no hay acceso visible a Tácticas');
  await page.waitForTimeout(700);
  if (!await page.locator('#scr-body iframe[data-tacpro]').count()) {
    const advanced = page.locator('[data-action="tac-tab"][data-arg="avanzadas"]').first();
    if (await advanced.count()) await advanced.click();
  }
  return waitForTacticsFrame();
};

try {
  /* Control standalone: conserva el respaldo de demostración solo fuera de una carrera. */
  await page.goto(`${url}tacpro.html`, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForFunction(() => !!window.PCFPRO, null, { timeout: 10000 });
  const standalone = await page.evaluate(() => ({
    api: !!window.PCFPRO,
    players: PCFPRO.state.players.length,
    rows: document.querySelectorAll('#squad-list > .player-row').length,
    slots: PCFPRO.state.slots.length,
    columns: getComputedStyle(document.querySelector('.main-grid')).gridTemplateColumns,
    globalScroll: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  }));
  check(standalone.api && standalone.slots === 3, 'standalone: no expone los tres planes PCFPRO');
  check(standalone.players === 16 && standalone.rows === 16, `standalone: roster incompleto (${standalone.players}/${standalone.rows})`);
  check(standalone.globalScroll <= 1, `standalone: scroll global ${standalone.globalScroll}px`);
  await page.locator('#btn-mode-calif').click();
  await page.locator('[data-phase="defense"]').click();
  await page.locator('#cmd-tabs [data-tab="team"]').click();
  await page.locator('#lane-grid [data-lane="0"]').click();
  await page.locator('#btn-sim-run').click();
  await page.waitForTimeout(250);
  const simulation = await page.evaluate(() => ({
    opponents: document.querySelectorAll('#pitch-field .sim-opp').length,
    ballVisible: getComputedStyle(document.querySelector('#sim-ball')).display !== 'none',
  }));
  check(simulation.opponents === 11, `standalone: la simulación no coloca 11 rivales (${simulation.opponents})`);
  check(simulation.ballVisible, 'standalone: la simulación no muestra el balón');
  await page.locator('#btn-sim-stop').click();
  await page.locator('#btn-open-saved').click();
  await page.locator('#inp-slot-name').fill('Smoke standalone');
  await page.locator('#btn-save-slot').click();
  const localScheme = await page.evaluate(() => localStorage.getItem('pcf7_pro_saved_slots_v2') || '');
  check(localScheme.includes('Smoke standalone'), 'standalone: no guardó un esquema local');

  /* Carrera real La Liga 2000/01, usada solo dentro del contexto aislado del smoke. */
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(700);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(700);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(1500);
  const yearPanel = page.locator('[data-ts="ypanel"]').first();
  if (await yearPanel.count()) await yearPanel.click();
  const year = page.locator('[data-ts="year:2000/2001"]').first();
  check(await year.count() > 0, 'teamsel: no aparece la temporada 2000/01');
  if (await year.count()) await year.click();
  await page.waitForTimeout(500);
  let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
  if (!await club.count()) club = page.locator('.ts-club').first();
  await club.click();
  await page.waitForTimeout(300);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(6500);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(500);

  const boot = await page.evaluate(() => ({
    ready: !!PCF.packboot.booted(),
    season: PCF.DATA.season,
    team: PCF.DATA.userTeam,
  }));
  check(boot.ready && boot.season === '2000/2001', `arranque real incorrecto (${boot.season})`);

  let frame = await openTactics();
  frame.on('pageerror', error => errors.push(`IFRAME PAGEERROR: ${error.message}`));
  const initial = await frame.evaluate(() => {
    const s = parent.PCF.league.state;
    const xi = s.xi.slice(0, 11).map(id => parent.PCF.league.player(id)).filter(Boolean);
    const roster = s.squad.map(player => parent.PCF.league.player(player.id)).filter(Boolean);
    return {
      pro: !!PCFPRO && PCFPRO.managerReady,
      players: PCFPRO.state.players.map(player => ({ ...player })),
      realIds: { ...window.__pcfRealIds },
      slotCount: PCFPRO.state.slots.length,
      slotSizes: PCFPRO.state.slots.map(slot => [slot.attackPos.length, slot.defensePos.length]),
      rivalName: PCFPRO.state.awayName,
      rivalPlayers: PCFPRO.opponentPlayers.map(player => ({ ...player })),
      xi: xi.map(player => ({ id: player.id, name: player.name, num: player.num })),
      rosterNames: roster.map(player => player.name),
      managerTheme: getComputedStyle(parent.document.documentElement).getPropertyValue('--tb0-rgb').trim(),
      iframeTheme: getComputedStyle(document.documentElement).getPropertyValue('--tb0-rgb').trim(),
      managerDuration: getComputedStyle(parent.document.documentElement).getPropertyValue('--t-dur').trim(),
      iframeDuration: getComputedStyle(document.documentElement).getPropertyValue('--t-dur').trim(),
      soundBridge: typeof PCFPRO.onSound === 'function',
    };
  });
  check(initial.pro, 'pizarra: no recibe el modelo manager');
  check(initial.players.length === 16, `pizarra: debía recibir once titulares y cinco suplentes (${initial.players.length})`);
  check(initial.slotCount === 3 && initial.slotSizes.every(size => size[0] === 11 && size[1] === 11), 'pizarra: slots A/B/C incompletos');
  check(initial.players.slice(0, 11).every((player, i) => player.name === initial.xi[i]?.name),
    'pizarra: el once no conserva nombres completos y orden del manager');
  check(initial.players.every(player => initial.rosterNames.includes(player.name)),
    'pizarra: aparece una identidad que no pertenece a la plantilla real');
  check(Object.keys(initial.realIds).length === 16, `pizarra: mapa de ids reales incompleto (${Object.keys(initial.realIds).length})`);
  check(initial.rivalPlayers.length === 11 && initial.rivalPlayers.every(player => player.name),
    'pizarra: no recibe la plantilla real del próximo rival');
  check(initial.managerTheme === initial.iframeTheme, 'tema inicial del manager no se copia al iframe');
  check(initial.managerDuration === initial.iframeDuration, 'duración de transición no se copia al iframe');
  check(initial.soundBridge, 'la pizarra no tiene puente al sonido del manager');

  const board = await frame.evaluate(() => {
    const names = PCFPRO.state.players.slice(0, 11).map(player => player.name);
    const labels = [...document.querySelectorAll('.player-pin .pin-label')].map(label => ({
      name: label.textContent,
      rect: label.getBoundingClientRect().toJSON(),
    }));
    const overlaps = [];
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
      const a = labels[i].rect, b = labels[j].rect;
      if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) overlaps.push([labels[i].name, labels[j].name]);
    }
    const photo = PCFPRO.state.players.find(player => player.photo);
    return {
      rows: document.querySelectorAll('#squad-list .player-row').length,
      fullNames: labels.length === 11 && labels.every(label => names.includes(label.name)),
      overlaps,
      photoId: photo?.id || null,
      photoUrl: photo?.photo || null,
      globalScroll: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      bodyScroll: document.body.scrollHeight - document.body.clientHeight,
      formations: PCFPRO.state.slots.map(slot => slot.formation),
    };
  });
  check(board.rows === 16, `pizarra: faltan filas (${board.rows})`);
  check(board.fullNames, 'pizarra: las chapas no muestran el nombre completo del jugador');
  check(board.overlaps.length === 0, `pizarra: se pisan nombres (${JSON.stringify(board.overlaps)})`);
  check(board.photoUrl, 'pizarra: el plantel real no aporta retratos locales');
  check(board.globalScroll <= 1 && board.bodyScroll <= 1,
    `pizarra: scroll global ${board.globalScroll}/${board.bodyScroll}px`);
  const managerScroll1920 = await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);
  check(managerScroll1920 <= 1, `manager a 1920x1080: scroll global ${managerScroll1920}px`);
  await page.screenshot({ path: `${outDir}/tacpro-manager-1920x1080.png` });

  /* Prueba de tema y modo sin animación en caliente, sin recargar el iframe. */
  const originalTheme = await page.evaluate(() => ({
    color: document.documentElement.style.getPropertyValue('--tb0-rgb'),
    duration: document.documentElement.style.getPropertyValue('--t-dur'),
    noAnim: document.documentElement.classList.contains('no-anim'),
  }));
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--tb0-rgb', '211 93 68');
    document.documentElement.style.setProperty('--t-dur', '1234ms');
    document.documentElement.classList.add('no-anim');
  });
  await page.waitForTimeout(120);
  const liveTheme = await frame.evaluate(() => ({
    color: getComputedStyle(document.documentElement).getPropertyValue('--tb0-rgb').trim(),
    duration: getComputedStyle(document.documentElement).getPropertyValue('--t-dur').trim(),
    noAnim: document.documentElement.classList.contains('no-anim'),
  }));
  check(liveTheme.color === '211 93 68', `tema dinámico no se actualiza (${liveTheme.color})`);
  check(liveTheme.duration === '1234ms', `velocidad no se actualiza (${liveTheme.duration})`);
  check(liveTheme.noAnim, 'el ajuste de animaciones desactivadas no llega al iframe');
  await page.evaluate(original => {
    const root = document.documentElement;
    if (original.color) root.style.setProperty('--tb0-rgb', original.color); else root.style.removeProperty('--tb0-rgb');
    if (original.duration) root.style.setProperty('--t-dur', original.duration); else root.style.removeProperty('--t-dur');
    root.classList.toggle('no-anim', original.noAnim);
  }, originalTheme);
  await page.waitForTimeout(100);
  await frame.locator('#cmd-tabs [data-tab="team"]').click();
  const tabTransition = await frame.locator('#tab-team').evaluate(el => ({
    name: getComputedStyle(el).animationName,
    duration: getComputedStyle(el).animationDuration,
    running: el.getAnimations().some(animation => animation.animationName === 'tacpro-sweep'),
  }));
  check(tabTransition.name === 'tacpro-sweep' && tabTransition.running,
    `pestaña interna: falta la cortinilla del manager (${JSON.stringify(tabTransition)})`);
  const transitionMs = Number.parseFloat(tabTransition.duration) * (tabTransition.duration.includes('ms') ? 1 : 1000);
  check(Math.abs(transitionMs - Number.parseFloat(initial.managerDuration) * (initial.managerDuration.includes('ms') ? .75 : 750)) < 20,
    `pestaña interna: duración no sigue Opciones (${tabTransition.duration} frente a ${initial.managerDuration})`);
  await frame.waitForTimeout(Math.min(2200, transitionMs + 50));
  const originalSound = await frame.evaluate(() => {
    const callback = PCFPRO.onSound;
    let count = 0;
    PCFPRO.onSound = () => { count++; };
    document.querySelector('#btn-mode-calif').click();
    PCFPRO.onSound = callback;
    return count;
  });
  check(originalSound > 0, 'los controles tácticos no delegan el sonido al manager');
  await frame.locator('#cmd-tabs [data-tab="player"]').click();
  await frame.waitForTimeout(Math.min(2200, transitionMs + 50));

  /* Interacciones reales del tablero: rol, flecha, presión, carril y planes. */
  await frame.locator('#squad-list .player-row').nth(1).click();
  const roleTarget = await frame.evaluate(() => ({
    localId: PCFPRO.state.players[1].id,
    realId: window.__pcfRealIds[PCFPRO.state.players[1].id],
    role: PCFPRO.state.players[1].role,
  }));
  const newRole = roleTarget.role === 'PIV' ? 'ORG' : 'PIV';
  await frame.locator('#sel-pro-role').selectOption(newRole);
  const areaWidthAfter = await frame.locator('#rng-off-w').evaluate(el => {
    el.value = String(Math.min(46, Number(el.value) + 5));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return Number(el.value);
  });
  await frame.locator('#cmd-tabs [data-tab="team"]').click();
  const laneBefore = await frame.locator('#lane-grid [data-lane="0"]').evaluate(el => el.classList.contains('active'));
  await frame.locator('#lane-grid [data-lane="0"]').click();
  await frame.locator('#s-width').evaluate(el => {
    el.value = '3';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await frame.locator('#s-tempo').evaluate(el => {
    el.value = '4';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const pressureBefore = await frame.locator('#rng-pressure').inputValue();
  const pressureAfter = await frame.locator('#rng-pressure').evaluate(el => {
    el.value = String(Math.min(80, Number(el.value) + 8));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return Number(el.value);
  });
  await frame.locator('#tool-group [data-tool="run"]').click();
  await frame.evaluate(() => {
    const down = element => {
      const rect = element.getBoundingClientRect();
      element.dispatchEvent(new MouseEvent('mousedown', {
        bubbles: true, button: 0, clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2,
      }));
    };
    down(document.querySelectorAll('#pitch-field .player-pin')[1]);
    down(document.querySelectorAll('#pitch-field .player-pin')[7]);
  });
  await frame.locator('[data-manager-plan="1"]').click();
  await page.waitForTimeout(900);
  const edited = await page.evaluate(realId => {
    const s = PCF.league.state, pro = s.tactics.pro;
    return {
      active: pro.activeSlot,
      role: pro.roles[String(realId)],
      slot0: pro.slots[0],
      boardSlot0: pro.boardSlots[0],
      dirty: PCF.league.unsavedProgress(),
    };
  }, roleTarget.realId);
  check(edited.active === 1, `pizarra: no cambió al plan B (${edited.active})`);
  check(edited.role === newRole, `pizarra: no persistió el rol por id real (${edited.role})`);
  check(edited.slot0.arrows.some(arrow => arrow.type === 'arrow_run' && arrow.slot === 1),
    'pizarra: la flecha no se volcó al slot real');
  check(edited.slot0.pressureLineX >= Number(pressureBefore) / 100
    && edited.slot0.pressureLineX <= pressureAfter / 100 + 0.01,
  `pizarra: presión fuera del rango editado (${edited.slot0.pressureLineX})`);
  check(edited.slot0.attackLanes[0] !== laneBefore, 'pizarra: no persistió el carril seleccionado');
  check(edited.boardSlot0?.teamWidth === 3 && edited.boardSlot0?.teamTempo === 4,
    'pizarra: no persistió la configuración de anchura/ritmo del equipo');
  check(edited.boardSlot0?.playerPrefs?.[1]?.offW === areaWidthAfter,
    'pizarra: no persistió el área individual del jugador');

  /* Esquema guardado en tactics.pro y asignación de balón parado al motor. */
  await frame.locator('[data-manager-plan="0"]').click();
  await frame.locator('#btn-open-saved').click();
  await frame.locator('#inp-slot-name').fill('Smoke manager');
  await frame.locator('#btn-save-slot').click();
  await frame.locator('#modal-saved [data-close="modal-saved"]').click();
  await frame.locator('#cmd-tabs [data-tab="setpiece"]').click();
  await frame.locator('#btn-auto-takers').click();
  await page.waitForTimeout(900);
  const savedAndTakers = await page.evaluate(() => {
    const s = PCF.league.state, pro = s.tactics.pro;
    const takers = s.tactics.takers || {};
    return {
      schemes: (pro.schemes || []).map(scheme => scheme.name),
      freeKick: takers.fki || [],
      corner: takers.cki || [],
      penalty: takers.pen || [],
      active: pro.activeSlot,
    };
  });
  check(savedAndTakers.schemes.includes('Smoke manager'), 'esquema de la pizarra no quedó en tactics.pro');
  check(savedAndTakers.freeKick.length && savedAndTakers.corner.length && savedAndTakers.penalty.length,
    'tiradores automáticos no escriben en el modelo del manager');
  await frame.locator('#btn-sim-run').click();
  await page.waitForTimeout(250);
  const simRival = await frame.locator('#pitch-field .sim-opp').evaluateAll(nodes => ({
    count: nodes.length,
    realNames: nodes.filter(node => node.title && !node.title.startsWith('Rival #')).length,
  }));
  check(simRival.count === 11, `simulación: número de rivales incorrecto (${simRival.count})`);
  check(simRival.realNames > 0, 'simulación: no usa las identidades del rival real');
  await frame.locator('#btn-sim-stop').click();

  /* Un preset compatible cambia la formación viva; el dibujo sigue en el plan activo. */
  const formationBeforePreset = await page.evaluate(() => PCF.league.state.formation);
  await frame.locator('#btn-open-predef').click();
  await frame.locator('#predef-menu .predef-btn').nth(1).click();
  await frame.locator('#btn-apply-predef').click();
  await page.waitForTimeout(850);
  const formationAfterPreset = await page.evaluate(() => {
    const s = PCF.league.state, pro = s.tactics.pro;
    return { formation: s.formation, planFormation: pro.slots[pro.activeSlot].formation, formSig: pro.formSig };
  });
  check(formationAfterPreset.formation !== formationBeforePreset
    || formationAfterPreset.planFormation === '4-3-3',
  `preset: no se aplicó al modelo real (${formationBeforePreset} -> ${JSON.stringify(formationAfterPreset)})`);

  /* Navegación General y entrada/salida del marco, con persistencia al resembrar. */
  await page.locator('[data-action="tac-tab"][data-arg="general"]').first().click();
  await page.waitForTimeout(700);
  check(await page.locator('#scr-body [data-open="tiradorespro"]').count() > 0, 'General perdió el acceso a Tiradores');
  await page.locator('#scr-body [data-open="tiradorespro"]').first().click();
  await page.waitForTimeout(700);
  check(await page.locator('.tir__table').count() > 0, 'Tiradores no abre desde General');
  await clickVisible(page.locator('[data-open="tacticas"]'));
  await page.waitForTimeout(700);
  const advanced = page.locator('[data-action="tac-tab"][data-arg="avanzadas"]').first();
  if (await advanced.count()) await advanced.click();
  frame = await waitForTacticsFrame();
  const rehydrated = await frame.evaluate(() => ({
    ready: PCFPRO.managerReady,
    names: PCFPRO.state.players.slice(0, 11).map(player => player.name),
    active: PCFPRO.state.activeSlot,
    formation: PCFPRO.state.slots[PCFPRO.state.activeSlot].formation,
    stepCount: PCFPRO.state.boardSlots[PCFPRO.state.activeSlot]?.playSteps?.length || 0,
  }));
  check(rehydrated.ready && rehydrated.names.length === 11, 'pizarra no rehidrata al volver desde otra pantalla');
  check(rehydrated.active === savedAndTakers.active, 'el plan activo se perdió al salir y volver');

  /* Pantalla del manager fija 1440×900: el tablero nunca crea scroll global. */
  const metrics1920 = await frame.evaluate(() => ({
    doc: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    body: document.body.scrollHeight - document.body.clientHeight,
  }));
  check(metrics1920.doc <= 1 && metrics1920.body <= 1,
    `scroll iframe a 1920x1080: ${JSON.stringify(metrics1920)}`);
  await page.screenshot({ path: `${outDir}/tacpro-manager-regreso-1920x1080.png` });
  await page.setViewportSize({ width: 1024, height: 485 });
  await page.waitForTimeout(450);
  const metricsSmall = await frame.evaluate(() => ({
    doc: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    body: document.body.scrollHeight - document.body.clientHeight,
  }));
  check(metricsSmall.doc <= 1 && metricsSmall.body <= 1,
    `scroll iframe a 1024x485: ${JSON.stringify(metricsSmall)}`);
  const managerScrollSmall = await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);
  check(managerScrollSmall <= 1, `manager a 1024x485: scroll global ${managerScrollSmall}px`);
  await page.screenshot({ path: `${outDir}/tacpro-manager-1024x485.png` });

  /* Save/load real, sin permitir que la siembra inicial marque progreso. */
  const saved = await page.evaluate(() => PCF.league.save());
  check(saved, 'la carrera no se pudo guardar');
  await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(700);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(700);
  const load = page.locator('[data-ps="load"]').first();
  check(await load.count() > 0, 'no aparece Cargar liga tras recargar');
  if (await load.count()) { await load.click(); await page.waitForTimeout(1200); }
  frame = await openTactics();
  await page.waitForTimeout(900);
  const loaded = await frame.evaluate(() => {
    const pro = parent.PCF.league.state.tactics.pro;
    return {
      active: pro.activeSlot,
      scheme: (pro.schemes || []).some(item => item.name === 'Smoke manager'),
      slot0Arrow: pro.slots[0].arrows.some(arrow => arrow.type === 'arrow_run' && arrow.slot === 1),
      boardSlot0: pro.boardSlots?.[0],
      roleKeys: Object.keys(pro.roles || {}).length,
      dirty: parent.PCF.league.unsavedProgress(),
    };
  });
  check(loaded.scheme, 'el esquema no sobrevive a save/load');
  check(loaded.slot0Arrow, 'la flecha no sobrevive a save/load');
  check(loaded.boardSlot0?.teamWidth === 3 && loaded.boardSlot0?.teamTempo === 4
    && loaded.boardSlot0?.playerPrefs?.[1]?.offW === areaWidthAfter,
  'las preferencias detalladas no sobreviven a save/load');
  check(loaded.roleKeys > 0, 'los roles no sobreviven a save/load');
  check(loaded.active === savedAndTakers.active, 'el plan activo no sobrevive a save/load');
  check(!loaded.dirty, 'la siembra después de cargar ensucia la carrera');

  const back = page.locator('.scr__back').filter({ hasText: 'Volver' }).first();
  if (await back.count()) {
    await back.click();
    await page.waitForFunction(() => document.querySelector('#screen')?.hidden, null, { timeout: 10000 });
    check(!await page.locator('#scr-body iframe[data-tacpro]').count(), 'Volver no sale de Tácticas');
  } else check(false, 'Tácticas no muestra Volver');
} catch (error) {
  errors.push(`HARNESS: ${error.stack || error.message}`);
} finally {
  await browser.close();
}

if (brokenMedia.length) {
  brokenMedia.forEach(item => errors.push(`MEDIA: ${item}`));
}
console.log(`Smoke táctico: ${fails.length || errors.length ? 'FAIL' : 'PASS'} — ${fails.length} fallos, ${errors.length} errores`);
if (fails.length) fails.forEach(message => console.error(`FAIL: ${message}`));
if (errors.length) errors.forEach(message => console.error(`ERROR: ${message}`));
if (fails.length || errors.length) process.exitCode = 1;
