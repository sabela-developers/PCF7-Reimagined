/* Verifica el ciclo real del entrenamiento de demarcación:
   asignación desde Tácticas, progreso semanal, efecto en afinidad y save/load. */
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find(existsSync);
const url = process.argv[2] || 'http://127.0.0.1:5194/';
const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const failures = [];
const check = (condition, message, evidence = null) => {
  console.log(`${condition ? 'PASS' : 'FAIL'} ${message}${evidence ? ` ${JSON.stringify(evidence)}` : ''}`);
  if (!condition) failures.push(message);
};

try {
  page.on('pageerror', error => failures.push(`PAGEERROR: ${error.message}`));
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(700);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(700);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(1300);
  const yearPanel = page.locator('[data-ts="ypanel"]').first();
  if (await yearPanel.count()) await yearPanel.click();
  await page.locator('[data-ts="year:2000/2001"]').first().click();
  await page.waitForTimeout(400);
  let club = page.locator('[data-ts="club:Q8857"]').first();
  if (!(await club.count())) club = page.locator('.ts-club').first();
  await club.click();
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(6500);
  await page.locator('[data-open="tacticas"]').first().click();
  /* La pizarra vive en un Shadow DOM (trasplante): misma fachada que
     smoke-tacpro — document ligado al shadowRoot, css que atraviesa. */
  await page.waitForFunction(() => {
    const host = document.querySelector('#scr-body [data-tacpro]');
    return !!(host && host.contentDocument && host.contentDocument.querySelector('.tac-v2') && window.PCFPRO);
  }, null, { timeout: 15000 });
  await page.waitForTimeout(700);
  const shadowScope = (fn, arg) => page.evaluate(
    ({ src, arg }) => {
      const host = globalThis.document.querySelector('[data-tacpro]');
      const document = host.contentDocument;
      const run = eval('(' + src + ')');
      return run(arg);
    },
    { src: typeof fn === 'string' ? fn : fn.toString(), arg }
  );
  const frame = {
    evaluate: (fn, arg) => shadowScope(fn, arg),
    locator: (sel, opts) => page.locator(sel, opts),
    waitForSelector: (sel, opts) => page.waitForSelector(sel, opts),
  };
  await frame.locator('#btn-position-training').click();
  await frame.waitForSelector('#modal-training.open .training-row', { timeout: 8000 });

  const selection = await frame.evaluate(() => {
    const targets = parent.PCF.league.POSITION_FINE_TARGETS;
    const players = PCFPRO.state.players.filter(item => item.posGroup !== 'GK');
    let chosen = null;
    for (const player of players) {
      const realId = window.__pcfRealIds?.[player.id];
      for (const target of targets) {
        if (!realId || target === player.primaryFine) continue;
        const evidence = PCFPRO.positionEvidenceOf(player.id, target)?.kind || 'unsupported';
        if (evidence === 'secondary') { chosen = { player, realId, target, evidence }; break; }
      }
      if (chosen) break;
    }
    if (!chosen) {
      const player = players.find(item => item.posGroup === 'FW')
        || players.find(item => item.posGroup === 'DF')
        || players.find(item => item.posGroup !== 'GK');
      if (!player) return null;
      const target = targets.find(code => parent.PCF.league.positionDefinition(code)?.group !== player.primaryPosition);
      chosen = {
        player, realId: window.__pcfRealIds?.[player.id], target,
        evidence: PCFPRO.positionEvidenceOf(player.id, target)?.kind || 'unsupported'
      };
    }
    return {
      pageId: chosen.player.id, posGroup: chosen.player.posGroup,
      target: chosen.target, targetGroup: parent.PCF.league.positionDefinition(chosen.target)?.group,
      realId: chosen.realId, naturalZone: chosen.player.naturalZone,
      primaryFine: chosen.player.primaryFine,
      primary: parent.PCF.league.player(chosen.realId)?.pos,
      evidence: chosen.evidence
    };
  });
  check(!!selection?.realId, 'Tácticas ofrece un jugador real y un destino válido', selection);
  if (!selection?.realId) throw new Error('sin jugador de campo en la pizarra');
  await frame.locator(`.training-row[data-player="${selection.pageId}"]`).click();
  await frame.locator(`#training-map .amp-hit[data-code="${selection.target}"]`).click();

  const baseline = await page.evaluate(({ realId, target, naturalZone }) => {
    const league = PCF.league;
    const xiIndex = league.state.xi.indexOf(realId);
    const slot = league.state.tactics.pro.slots[league.state.tactics.pro.activeSlot];
    const old = slot.attackPos[xiIndex];
    const fine = league.positionDefinition(target);
    const penaltyAt = (zone, point) => {
      if (point.x < 0.10) return 30;
      const dist = Math.hypot(zone.x - point.x, zone.y - point.y);
      if (dist > 0.35) return Math.min(18, Math.round((dist - 0.35) * 45));
      if (dist > 0.20) return Math.round((dist - 0.20) * 25);
      return 0;
    };
    let chosen = { x: old?.x ?? 0.5, y: old?.y ?? 0.5 };
    let bestGain = -1;
    for (let xi = 5; xi <= 95; xi += 2) for (let yi = 8; yi <= 92; yi += 2) {
      const point = { x: xi / 100, y: yi / 100 };
      const before = penaltyAt({ x: naturalZone.x, y: naturalZone.y }, point);
      const after = penaltyAt({ x: fine.depth, y: fine.lane }, point);
      if (before - after > bestGain && before > 0) {
        bestGain = before - after;
        chosen = point;
      }
    }
    slot.attackPos[xiIndex] = chosen;
    league.save();
    return {
      ...chosen,
      xiIndex,
      penalty: league.proXiAffinity().find(item => item.id === realId)?.penalty ?? null
    };
  }, selection);
  check(Number(baseline?.penalty) > 0, 'El escenario de prueba empieza con merma posicional', { baseline });

  await frame.locator('#training-assign').click();
  const assigned = await frame.evaluate(({ pageId }) => PCFPRO.positionTrainingOf(pageId), selection);
  check(assigned?.target === selection.target && assigned.progress === 0 && !assigned.completed,
    'La asignación crea progreso persistente sin cambiar el puesto al instante', assigned);
  check(assigned?.evidence === selection.evidence,
    'El motor distingue posición natural, secundaria y destino sin evidencia', { expected: selection.evidence, actual: assigned?.evidence });

  const progressed = await page.evaluate(({ realId, target, primary, baseline }) => {
    const league = PCF.league;
    let matches = 0;
    let status = league.positionTrainingOf(realId);
    while (status && status.progress < 100 && matches < 30) {
      league.playNext();
      matches++;
      status = league.positionTrainingOf(realId);
    }
    league.save();
    const player = league.player(realId);
    let xiIndex = league.state.xi.indexOf(realId);
    if (xiIndex < 0) {
      xiIndex = baseline.xiIndex;
      league.state.xi[xiIndex] = realId;
    }
    const slot = league.state.tactics.pro.slots[league.state.tactics.pro.activeSlot];
    /* Compare before/after training at the same original board coordinate:
       league.playNext() may have changed the player's assigned slot. */
    slot.attackPos[xiIndex] = { x: baseline.x, y: baseline.y };
    const currentPos = player.pos;
    const currentTraining = { ...league.state.positionTraining[realId] };
    player.pos = primary;
    league.state.positionTraining[realId] = {
      ...currentTraining, target: currentTraining.target, targetFine: target,
      fineTarget: true, pts: 0, complete: false, primary, primaryFine: currentTraining.primaryFine
    };
    const baselineNow = league.proXiAffinity().find(item => item.id === realId)?.penalty ?? null;
    player.pos = currentPos;
    league.state.positionTraining[realId] = currentTraining;
    const penalty = league.proXiAffinity().find(item => item.id === realId)?.penalty ?? null;
    return { matches, status, primary: player?.pos, primaryFine: status?.primaryFine, penalty, baselineNow, initialBaseline: baseline.penalty };
  }, { ...selection, baseline });
  check(progressed.status?.progress > 0 && progressed.penalty < progressed.baselineNow,
    'Las jornadas aumentan familiaridad y reducen la merma del motor', progressed);
  check(!progressed.status.completed || (progressed.primary === selection.targetGroup
    && progressed.primaryFine === selection.target),
  'Al completar el entrenamiento, la demarcación fina pasa a ser la posición principal', progressed);

  const persisted = await page.evaluate(realId => {
    const league = PCF.league;
    const expected = league.positionTrainingOf(realId);
    league.state.positionTraining[realId].pts = 0;
    const loaded = league.load();
    return { loaded, expected, actual: league.positionTrainingOf(realId), primary: league.player(realId)?.pos };
  }, selection.realId);
  check(persisted.loaded
    && persisted.actual?.target === persisted.expected?.target
    && persisted.actual?.primaryFine === persisted.expected?.primaryFine
    && persisted.actual?.progress === persisted.expected?.progress
    && persisted.primary === progressed.primary,
  'Save/load conserva el progreso y la posición fina aprendida', persisted);
} catch (error) {
  failures.push(`HARNESS: ${error.message}`);
  console.error(error);
} finally {
  await browser.close();
}

console.log(failures.length ? `FALLOS: ${failures.length}` : 'ENTRENAMIENTO POSICIONAL: PASS');
if (failures.length) process.exitCode = 1;
