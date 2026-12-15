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
  await page.waitForFunction(() => !!document.querySelector('#scr-body iframe[data-tacpro]'), null, { timeout: 15000 });
  const frame = page.frames().find(item => item.url().includes('tacpro.html'));
  await frame.locator('#assistant-card').click();
  await frame.locator('#analyst-position-training').click();

  const selection = await frame.evaluate(() => {
    const targets = ['DEF', 'MED', 'DEL'];
    const players = PCFPRO.state.players.filter(item => item.posGroup !== 'GK');
    let chosen = null;
    for (const player of players) {
      const realId = window.__pcfRealIds?.[player.id];
      for (const target of targets) {
        if (!realId || target === player.primaryPosition) continue;
        const evidence = PCFPRO.positionEvidenceOf(player.id, target)?.kind || 'unsupported';
        if (evidence === 'secondary') { chosen = { player, realId, target, evidence }; break; }
      }
      if (chosen) break;
    }
    if (!chosen) {
      const player = players.find(item => item.posGroup === 'FW')
        || players.find(item => item.posGroup === 'DF');
      if (!player) return null;
      const target = player.primaryPosition === 'DEF' ? 'DEL' : 'DEF';
      chosen = {
        player, realId: window.__pcfRealIds?.[player.id], target,
        evidence: PCFPRO.positionEvidenceOf(player.id, target)?.kind || 'unsupported'
      };
    }
    return {
      pageId: chosen.player.id, posGroup: chosen.player.posGroup,
      target: chosen.target, realId: chosen.realId,
      primary: parent.PCF.league.player(chosen.realId)?.pos,
      evidence: chosen.evidence
    };
  });
  check(!!selection?.realId, 'Tácticas ofrece un jugador real y un destino válido', selection);
  if (!selection?.realId) throw new Error('sin jugador de campo en la pizarra');
  await frame.locator('#analyst-training-player').selectOption(String(selection.pageId));
  await frame.locator('#analyst-training-target').selectOption(selection.target);

  const baseline = await page.evaluate(({ realId, target }) => {
    const league = PCF.league;
    const xiIndex = league.state.xi.indexOf(realId);
    const slot = league.state.tactics.pro.slots[league.state.tactics.pro.activeSlot];
    const old = slot.attackPos[xiIndex];
    const targetX = { DEF: 0.22, MED: 0.47, DEL: 0.78 }[target];
    const currentX = { DEF: 0.22, MED: 0.47, DEL: 0.78 }[league.player(realId).pos];
    let chosenX = old?.x ?? 0.5, bestGain = 0;
    for (let step = 0; step <= 100; step++) {
      const x = step / 100;
      const before = Math.max(0, Math.round((Math.abs(currentX - x) - 0.35) * 45));
      const after = Math.max(0, Math.round((Math.abs(targetX - x) - 0.35) * 45));
      if (before - after > bestGain) { bestGain = before - after; chosenX = x; }
    }
    slot.attackPos[xiIndex] = {
      x: chosenX,
      y: old?.y ?? 0.5
    };
    league.save();
    return {
      x: chosenX,
      xiIndex,
      penalty: league.proXiAffinity().find(item => item.id === realId)?.penalty ?? null
    };
  }, selection);
  check(Number(baseline?.penalty) > 0, 'El escenario de prueba empieza con merma posicional', { baseline });

  await frame.locator('.analyst-position-training button').filter({ hasText: 'Asignar entrenamiento' }).click();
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
    const old = slot.attackPos[xiIndex];
    slot.attackPos[xiIndex] = {
      x: baseline.x,
      y: old?.y ?? 0.5
    };
    const currentPos = player.pos;
    const currentTraining = { ...league.state.positionTraining[realId] };
    player.pos = primary;
    league.state.positionTraining[realId] = { target, pts: 0, complete: false, primary };
    const baselineNow = league.proXiAffinity().find(item => item.id === realId)?.penalty ?? null;
    player.pos = currentPos;
    league.state.positionTraining[realId] = currentTraining;
    const penalty = league.proXiAffinity().find(item => item.id === realId)?.penalty ?? null;
    return { matches, status, primary: player?.pos, penalty, baselineNow, initialBaseline: baseline.penalty };
  }, { ...selection, baseline });
  check(progressed.status?.progress > 0 && progressed.penalty < progressed.baselineNow,
    'Las jornadas aumentan familiaridad y reducen la merma del motor', progressed);
  check(!progressed.status.completed || progressed.primary === selection.target,
    'Al completar el entrenamiento, el destino pasa a ser la posición principal', progressed);

  const persisted = await page.evaluate(realId => {
    const league = PCF.league;
    const expected = league.positionTrainingOf(realId);
    league.state.positionTraining[realId].pts = 0;
    const loaded = league.load();
    return { loaded, expected, actual: league.positionTrainingOf(realId), primary: league.player(realId)?.pos };
  }, selection.realId);
  check(persisted.loaded
    && persisted.actual?.target === persisted.expected?.target
    && persisted.actual?.progress === persisted.expected?.progress
    && persisted.primary === progressed.primary,
  'Save/load conserva el progreso y la posición aprendida', persisted);
} catch (error) {
  failures.push(`HARNESS: ${error.message}`);
  console.error(error);
} finally {
  await browser.close();
}

console.log(failures.length ? `FALLOS: ${failures.length}` : 'ENTRENAMIENTO POSICIONAL: PASS');
if (failures.length) process.exitCode = 1;
