/* Smoke end-to-end de la pizarra táctica original integrada en Tácticas.
   Comprueba el modo standalone, la siembra de plantilla real, las acciones
   tácticas/modelo, el tema del manager y la persistencia tras cargar la liga.
   Uso: node tools/visual/smoke-tacpro.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { cargarLiga } from './lib-saveflow.mjs';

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
const durationMs = value => {
  const amount = Number.parseFloat(value);
  return Number.isFinite(amount) ? amount * (value.includes('ms') ? 1 : 1000) : 0;
};
const waitForTacticsFrame = async () => {
  await page.waitForFunction(() => !!document.querySelector('#scr-body [data-tacpro]'), null, { timeout: 15000 });
  /* y a que el shadow esté montado de verdad (markup + PCFPRO listo) */
  await page.waitForFunction(() => {
    const host = document.querySelector('#scr-body [data-tacpro]');
    return !!(host && host.contentDocument && host.contentDocument.querySelector('.tac-v2') && window.PCFPRO);
  }, null, { timeout: 15000 });
  await page.waitForTimeout(700);
  /* La pizarra vive en un Shadow DOM del documento del manager: esta fachada
     traduce la superficie de Frame que el harness usaba contra el iframe.
     · evaluate/waitForFunction corren en el documento padre, pero `document`
       queda ligado al shadowRoot (contentDocument es el expando de
       compatibilidad que pone mountTacPro) — window es el mismo de siempre.
     · locator va directo a page: el css de Playwright atraviesa los shadow
       roots abiertos sin ayuda. */
  /* OJO: el eval debe ser DIRECTO para que la función evaluada capture el
     `document` local (el shadowRoot); (0, eval) es indirecto y ejecutaría en
     el ámbito global, donde document es el del manager y .tac-v2 no existe */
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
    waitForFunction: (fn, arg, opts) => page.waitForFunction(
      ({ src, arg }) => {
        const host = globalThis.document.querySelector('[data-tacpro]');
        const document = host.contentDocument;
        const run = eval('(' + src + ')');
        return run(arg);
      },
      { src: typeof fn === 'string' ? fn : fn.toString(), arg }, opts),
    locator: (sel, opts) => page.locator(sel, opts),
    waitForTimeout: ms => page.waitForTimeout(ms),
    on: () => {},
  };
  return frame;
};
const clickVisible = async locator => {
  for (let i = 0; i < await locator.count(); i++) {
    const candidate = locator.nth(i);
    if (await candidate.isVisible()) { await candidate.click(); return true; }
  }
  return false;
};
const selectAdvisorTopic = async (frame, topic) => {
  const tab = frame.locator(`[data-advisor-topic="${topic}"]`);
  if (await tab.isVisible()) await tab.click();
  else await tab.evaluate(button => button.click());
};
const openTactics = async () => {
  if (!await clickVisible(page.locator('[data-open="tacticas"]'))) throw new Error('no hay acceso visible a Tácticas');
  await page.waitForTimeout(700);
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
  check(standalone.players === 11 && standalone.rows === 11, `standalone: debe mostrar solo el once titular (${standalone.players}/${standalone.rows})`);
  const standaloneLineupControls = await page.evaluate(() => ({
    benches: document.querySelectorAll('#squad-list .bench-row, #squad-list .bench-divider').length,
    swapButtons: document.querySelectorAll('#squad-list .swap-btn').length,
  }));
  check(standaloneLineupControls.benches === 0 && standaloneLineupControls.swapButtons === 0,
    'standalone: la pizarra todavía expone suplentes o botones de alineación');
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
      positionPlayers: PCFPRO.state.positionPlayers?.length || 0,
      eventLog: document.getElementById('event-log')?.innerText || '',
      managerTheme: getComputedStyle(parent.document.documentElement).getPropertyValue('--tb0-rgb').trim(),
      iframeTheme: getComputedStyle(document.querySelector('.tac-v2')).getPropertyValue('--tb0-rgb').trim(),
      managerDuration: getComputedStyle(parent.document.documentElement).getPropertyValue('--t-dur').trim(),
      iframeDuration: getComputedStyle(document.querySelector('.tac-v2')).getPropertyValue('--t-dur').trim(),
      heroFlag: {
        svg: !!document.querySelector('#hero-flag .flag svg'),
        text: document.getElementById('hero-flag')?.textContent?.trim() || '',
        label: document.querySelector('#hero-flag .flag')?.getAttribute('aria-label') || '',
      },
      topbar: (() => {
        const bar = document.querySelector('.top-bar');
        return bar ? { client: bar.clientWidth, scroll: bar.scrollWidth } : null;
      })(),
      plans: [...document.querySelectorAll('#manager-plan-switch [data-manager-plan]')].map(button => ({
        text: button.textContent.trim(),
        label: button.getAttribute('aria-label'),
        selected: button.getAttribute('aria-pressed') === 'true',
      })),
      heroStats: (() => {
        const stats = [...document.querySelectorAll('.mini-stat-pills .m-stat')].map(node => node.getBoundingClientRect());
        return {
          display: getComputedStyle(document.querySelector('.mini-stat-pills')).display,
          count: stats.length,
          inline: stats.length === 4 && stats.every(rect => Math.abs(rect.top - stats[0].top) < 2)
            && stats[3].right <= document.querySelector('.mini-stat-pills').getBoundingClientRect().right + 1,
        };
      })(),
      soundBridge: typeof PCFPRO.onSound === 'function',
    };
  });
  check(initial.pro, 'pizarra: no recibe el modelo manager');
  check(initial.players.length === 11, `pizarra: debía recibir solo el once titular (${initial.players.length})`);
  check(initial.slotCount === 3 && initial.slotSizes.every(size => size[0] === 11 && size[1] === 11), 'pizarra: slots A/B/C incompletos');
  check(initial.players.slice(0, 11).every((player, i) => player.name === initial.xi[i]?.name),
    'pizarra: el once no conserva nombres completos y orden del manager');
  check(initial.players.every(player => initial.rosterNames.includes(player.name)),
    'pizarra: aparece una identidad que no pertenece a la plantilla real');
  check(Object.keys(initial.realIds).length >= initial.positionPlayers
    && initial.positionPlayers === initial.rosterNames.length,
  `pizarra: el selector de desarrollo no recibe toda la plantilla (${initial.positionPlayers}/${initial.rosterNames.length})`);
  check(initial.rivalPlayers.length === 11 && initial.rivalPlayers.every(player => player.name),
    'pizarra: no recibe la plantilla real del próximo rival');
  check(!/informe rival|próximo partido|próximo rival/i.test(initial.eventLog),
    `Tácticas muestra preparación rival fuera de «Ver rival» (${initial.eventLog})`);
  check(initial.managerTheme === initial.iframeTheme, 'tema inicial del manager no se copia al iframe');
  check(initial.managerDuration === initial.iframeDuration, 'duración de transición no se copia al iframe');
  check(initial.heroFlag.svg && !initial.heroFlag.text && !!initial.heroFlag.label,
    `ficha: la nacionalidad debe ser solo la bandera (${JSON.stringify(initial.heroFlag)})`);
  check(initial.topbar && initial.topbar.scroll <= initial.topbar.client + 1,
    `cabecera táctica con desbordamiento horizontal (${JSON.stringify(initial.topbar)})`);
  check(initial.plans.length === 3 && initial.plans.map(plan => plan.text).join('|') === 'Plan A|Plan B|Plan C'
    && initial.plans.some(plan => plan.selected) && initial.plans.every(plan => plan.label.includes('Plan')),
  `los tres planes no son visibles/seleccionables (${JSON.stringify(initial.plans)})`);
  check(initial.heroStats.display === 'flex' && initial.heroStats.count === 4 && initial.heroStats.inline,
    `la ficha apila las métricas del jugador en vez de agruparlas (${JSON.stringify(initial.heroStats)})`);
  const invalidRoleSelector = await frame.evaluate(() => {
    const player = PCFPRO.state.players.find(item => item.dem === 'MED');
    if (!player) return null;
    const current = player.role;
    player.role = 'ROL_INEXISTENTE';
    document.querySelector(`#squad-list tr[data-pid="${player.id}"]`)?.click();
    const result = {
      disabled: document.getElementById('sel-pro-role')?.disabled,
      value: document.getElementById('sel-pro-role')?.value,
      options: [...(document.getElementById('sel-pro-role')?.options || [])].map(o => o.value)
    };
    player.role = current;
    document.querySelector(`#squad-list tr[data-pid="${player.id}"]`)?.click();
    return result;
  });
  /* Desde el filtro por demarcación, el selector solo ofrece los roles de la
     línea del jugador (MED → PIV/TOD/ORG/ENG) y el fallback de un rol corrupto
     es la sugerencia natural — nunca un valor fuera de la lista. */
  check(invalidRoleSelector && !invalidRoleSelector.disabled
    && invalidRoleSelector.options.length === 4
    && invalidRoleSelector.options.includes(invalidRoleSelector.value)
    && invalidRoleSelector.options.every(o => ['PIV', 'TOD', 'ORG', 'ENG'].includes(o)),
    `Un rol ausente debe permitir asignar uno válido (${JSON.stringify(invalidRoleSelector)})`);
  check(initial.soundBridge, 'la pizarra no tiene puente al sonido del manager');
  await frame.waitForFunction(() => {
    const photo = document.getElementById('assistant-photo');
    return !!document.getElementById('assistant-name')?.textContent
      && (!photo?.src || photo.complete);
  }, null, { timeout: 10000 });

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
      benchRows: document.querySelectorAll('#squad-list .bench-row, #squad-list .bench-divider').length,
      swapButtons: document.querySelectorAll('#squad-list .swap-btn').length,
      rowFont: getComputedStyle(document.querySelector('#squad-list .player-row')).fontFamily,
      rowPhotoSlots: document.querySelectorAll('#squad-list .player-photo').length,
      flags: {
        total: document.querySelectorAll('#squad-list .tbl-player .flag').length,
        svg: document.querySelectorAll('#squad-list .tbl-player .flag svg').length,
        unknown: document.querySelectorAll('#squad-list .tbl-player .flag--unknown').length,
        codeText: [...document.querySelectorAll('#squad-list .tbl-player .flag')]
          .filter(flag => /^[A-Z]{2,3}$/.test(flag.textContent.trim())).length,
      },
      tableClass: document.querySelector('#squad-list').closest('table')?.classList.contains('tbl') || false,
      tableHeaderCells: document.querySelectorAll('.squad-table thead th').length,
      tableHeaders: [...document.querySelectorAll('.squad-table thead th')].map(th => th.textContent.trim()),
      rowNameOverflow: [...document.querySelectorAll('#squad-list .player-name strong')]
        .filter(name => name.scrollWidth > name.clientWidth + 1)
        .map(name => name.textContent),
      cmdTabs: [...document.querySelectorAll('#cmd-tabs .ctab')].map(tab => tab.textContent.trim()),
      hasSetPieceTab: !!document.querySelector('#cmd-tabs [data-tab="setpiece"], #tab-setpiece'),
      iconControls: ['btn-sim-run', 'btn-sim-stop'].map(id => {
        const button = document.getElementById(id);
        return {
          aria: button?.getAttribute('aria-label') || '',
          icon: !!button?.querySelector('svg'),
          text: button?.textContent.trim() || '',
        };
      }),
      assistant: (() => {
        const card = document.getElementById('assistant-card');
        const photo = document.getElementById('assistant-photo');
        return {
          visible: !!card && !card.hidden,
          name: document.getElementById('assistant-name')?.textContent.trim() || '',
          level: document.getElementById('assistant-level-value')?.textContent.trim() || '',
          photoLoaded: !!photo && photo.naturalWidth > 0,
          photoUrl: photo?.currentSrc || '',
          strength: document.getElementById('assistant-strength')?.textContent.trim() || '',
          text: card?.textContent || '',
          height: card?.getBoundingClientRect().height || 0,
          nameFont: parseFloat(getComputedStyle(document.getElementById('assistant-name')).fontSize) || 0,
          detailFont: parseFloat(getComputedStyle(document.getElementById('assistant-specialty')).fontSize) || 0,
          signal: document.getElementById('assistant-signal')?.innerText || '',
          cta: document.querySelector('.assistant-open-cta')?.innerText || '',
        };
      })(),
      kpis: {
        energy: document.getElementById('kpi-energy')?.textContent.trim() || '',
        lineValues: [...document.querySelectorAll('[data-kpi-dem]')].map(node => node.textContent.trim()),
        staticChemistry: !!document.getElementById('kpi-chem'),
      },
      positionalColor: getComputedStyle(document.querySelector('#squad-list .player-row td:first-child'), '::before').backgroundColor,
      rowColors: ['por', 'def', 'med', 'del'].map(pos => {
        const row = document.querySelector(`#squad-list .player-row.pos-${pos}`);
        return row ? getComputedStyle(row).backgroundColor : null;
      }),
      demPillColors: ['por', 'def', 'med', 'del'].map(pos => {
        const pill = document.querySelector(`#squad-list .player-row.pos-${pos} .dem.natural`);
        return pill ? getComputedStyle(pill).backgroundColor : null;
      }),
      rightPanel: (() => {
        const pane = document.querySelector('#tab-player');
        return {
          active: pane?.classList.contains('active') || false,
          display: pane ? getComputedStyle(pane).display : 'missing',
          height: pane?.getBoundingClientRect().height || 0,
          scrollHeight: pane?.scrollHeight || 0,
          text: (pane?.innerText || '').trim().slice(0, 70),
        };
      })(),
      fullNames: labels.length === 11 && labels.every(label => names.includes(label.name)),
      overlaps,
      photoId: photo?.id || null,
      photoUrl: photo?.photo || null,
      globalScroll: (() => { const v = document.querySelector('.tac-v2'); return v ? v.scrollHeight - v.clientHeight : 99; })(),
      bodyScroll: (() => { const s = document.querySelector('.app-shell'); return s ? s.scrollHeight - s.clientHeight : 99; })(),
      formations: PCFPRO.state.slots.map(slot => slot.formation),
    };
  });
  check(board.rows === 11, `pizarra: debería mostrar 11 filas titulares (${board.rows})`);
  check(board.benchRows === 0 && board.swapButtons === 0, 'pizarra: aparecen suplentes o flechas para cambiar la alineación');
  check(board.rowFont.toLowerCase().includes('rajdhani'), `pizarra: filas usan una fuente distinta a Alineación (${board.rowFont})`);
  check(board.rowPhotoSlots === 11, `pizarra: las filas no reservan el mismo hueco para los retratos (${board.rowPhotoSlots})`);
  check(board.flags.total === 11 && board.flags.svg === 11 && board.flags.codeText === 0,
    `pizarra: las filas deben mostrar banderas dibujadas, no códigos (${JSON.stringify(board.flags)})`);
  check(board.tableClass && board.tableHeaderCells === 10
    && ['ED', 'MED', 'VEL', 'RES', 'DEF', 'PAS', 'REG'].every(header => board.tableHeaders.includes(header)),
  `pizarra: faltan atributos respecto a Alineación (${JSON.stringify(board.tableHeaders)})`);
  check(board.rowNameOverflow.length === 0,
    `pizarra: se recortan nombres en la tabla (${JSON.stringify(board.rowNameOverflow)})`);
  await frame.locator('#btn-mode-calif').click();
  const califHeaders = await frame.locator('.squad-table thead th').allTextContents();
  check(['CAL', 'PAS', 'REG', 'REM', 'EN', 'MO'].every(header => califHeaders.map(value => value.trim()).includes(header)),
    `pizarra: el modo de calificación no muestra el segundo grupo de atributos (${JSON.stringify(califHeaders)})`);
  await frame.locator('#btn-mode-param').click();
  check(board.cmdTabs.length === 3 && !board.hasSetPieceTab,
    `pizarra: la pestaña Balón P./Nº se retiró (${JSON.stringify(board.cmdTabs)})`);
  check(board.iconControls.every(control => control.icon && !control.text && control.aria),
    `simular/parar deben ser iconos accesibles sin texto (${JSON.stringify(board.iconControls)})`);
  check(board.assistant.visible && board.assistant.name && board.assistant.level
    && board.assistant.photoLoaded && board.assistant.height >= 110
    && !/próximo rival|lectura del rival/i.test(board.assistant.text),
  `pizarra: ficha real del segundo entrenador con retrato y nivel (${JSON.stringify(board.assistant)})`);
  check(board.assistant.nameFont >= 24 && board.assistant.detailFont >= 14
    && board.assistant.signal && board.assistant.cta.includes('ABRIR ASESORÍA'),
  `pizarra: ficha del segundo entrenador demasiado pequeña o sin indicación de interacción (${JSON.stringify(board.assistant)})`);
  check(!board.kpis.staticChemistry && board.kpis.energy.endsWith('%')
    && board.kpis.lineValues.length === 4,
  `pizarra: franja superior con métricas dinámicas por demarcación (${JSON.stringify(board.kpis)})`);
  check(board.positionalColor !== 'rgba(0, 0, 0, 0)' && new Set(board.rowColors).size === 4
    && new Set(board.demPillColors).size === 1,
  `pizarra: colores de demarcación o etiqueta no coherentes con Alineación (${JSON.stringify({
    stripe: board.positionalColor, rows: board.rowColors, tags: board.demPillColors,
  })})`);
  check(board.rightPanel.active && board.rightPanel.height > 100 && board.rightPanel.text,
    `pizarra: el panel lateral debe llenar su altura y mostrar contenido (${JSON.stringify(board.rightPanel)})`);
  check(board.fullNames, 'pizarra: las chapas no muestran el nombre completo del jugador');
  check(board.overlaps.length === 0, `pizarra: se pisan nombres (${JSON.stringify(board.overlaps)})`);
  check(board.photoUrl, 'pizarra: el plantel real no aporta retratos locales');
  check(board.globalScroll <= 1 && board.bodyScroll <= 1,
    `pizarra: scroll global ${board.globalScroll}/${board.bodyScroll}px`);
  await frame.locator('#cmd-tabs [data-tab="team"]').click();
  const lowerPanel = await frame.evaluate(() => {
    const panel = document.querySelector('#tab-team');
    const extra = Array.from({ length: 8 }, () => {
      const card = parent.document.createElement('div');
      card.className = 'setting-card';
      card.textContent = 'Sonda de desplazamiento local';
      return card;
    });
    extra.forEach(card => panel.appendChild(card));
    const result = {
      overflowY: getComputedStyle(panel).overflowY,
      clientHeight: panel.clientHeight,
      scrollHeight: panel.scrollHeight,
    };
    panel.scrollTop = panel.scrollHeight;
    result.scrollTop = panel.scrollTop;
    extra.forEach(card => card.remove());
    panel.scrollTop = 0;
    return result;
  });
  check(lowerPanel.overflowY === 'auto' && lowerPanel.scrollHeight > lowerPanel.clientHeight && lowerPanel.scrollTop > 0,
    `pizarra: el panel derecho no permite scroll local (${JSON.stringify(lowerPanel)})`);
  await frame.locator('#cmd-tabs [data-tab="player"]').click();
  await frame.waitForTimeout(900);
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
    color: getComputedStyle(document.querySelector('.tac-v2')).getPropertyValue('--tb0-rgb').trim(),
    duration: getComputedStyle(document.querySelector('.tac-v2')).getPropertyValue('--t-dur').trim(),
    noAnim: parent.document.documentElement.classList.contains('no-anim'),
  }));
  check(liveTheme.color === '211 93 68', `tema dinámico no se actualiza (${liveTheme.color})`);
  check(liveTheme.duration === '1234ms', `velocidad no se actualiza (${liveTheme.duration})`);
  check(liveTheme.noAnim, 'el ajuste de animaciones desactivadas no llega al iframe');
  await frame.locator('#assistant-card').click();
  const disabledModalEntry = await frame.evaluate(() => {
    const modal = document.getElementById('modal-analyst');
    return {
      open: modal.classList.contains('open'),
      entering: modal.classList.contains('is-entering'),
      running: modal.getAnimations().some(animation => animation.animationName === 'tacpro-sweep'),
    };
  });
  check(disabledModalEntry.open && !disabledModalEntry.entering && !disabledModalEntry.running,
    `analista: la opción sin animaciones no se respeta al abrir (${JSON.stringify(disabledModalEntry)})`);
  await frame.locator('[data-close="modal-analyst"]').first().click();
  const disabledModalExit = await frame.evaluate(() => document.getElementById('modal-analyst')?.classList.contains('open'));
  check(!disabledModalExit, 'analista: la opción sin animaciones no se respeta al cerrar');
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
  check(Math.abs(transitionMs - durationMs(initial.managerDuration)) < 20,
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
  await frame.locator('#btn-sim-run').click();
  await frame.waitForTimeout(80);
  const simText = await frame.locator('#sim-banner').evaluate(el => ({
    whiteSpace: getComputedStyle(el).whiteSpace,
    clientWidth: el.clientWidth,
    scrollWidth: el.scrollWidth,
    text: el.textContent,
  }));
  check(simText.whiteSpace === 'normal' && simText.scrollWidth <= simText.clientWidth,
    `simulación: el texto se corta (${JSON.stringify(simText)})`);
  await frame.locator('#btn-sim-stop').click();

  /* Interacciones reales del tablero: rol, flecha, presión, carril y planes. */
  await frame.locator('#squad-list .player-row').nth(1).click();
  const roleTarget = await frame.evaluate(() => {
    const sel = document.getElementById('sel-pro-role');
    return {
      localId: PCFPRO.state.players[1].id,
      realId: window.__pcfRealIds[PCFPRO.state.players[1].id],
      role: PCFPRO.state.players[1].role,
      value: sel?.value,
      options: sel ? [...sel.options].map(o => o.value) : []
    };
  });
  /* El selector va filtrado por demarcación: elegir otra opción REAL de las
     que ofrece, no un código ciego que ya no existe para esta posición. */
  const newRole = roleTarget.options.find(o => o !== roleTarget.value) || roleTarget.options[0];
  await frame.locator('#sel-pro-role').selectOption(newRole);
  const roleDesc = await frame.locator('#role-desc').textContent();
  check(typeof roleDesc === 'string' && roleDesc.length > 10, 'roles: falta la descripción breve del rol en la ficha');
  await frame.locator('#duty-grid [data-duty="Subir al Ataque"]').click();
  await frame.locator('#support-grid [data-sup="Cierre de Banda"]').click();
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

  /* Fase 4 — diagnóstico: la trampa de fuera de juego con línea baja debe
     disparar un aviso crítico; al corregir la combinación desaparece. */
  await frame.locator('[data-mk="Fuera de Juego"]').click();
  const diagTrap = await frame.evaluate(() => {
    const el = document.getElementById('rng-pressure');
    el.value = '30';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return PCFPRO.analystFindings().map(f => f.id);
  });
  check(Array.isArray(diagTrap) && diagTrap.some(id => id.includes('marking:trap-low-line')),
    `diagnóstico: no detecta la trampa de fuera de juego sin línea alta (${JSON.stringify(diagTrap && diagTrap.slice(0, 6))})`);
  await frame.locator('[data-mk="Al Hombre"]').click();
  const diagMark = await frame.evaluate(() => PCFPRO.analystFindings().map(f => f.id));
  check(diagMark.some(id => id.includes('mark:coverage')),
    'diagnóstico: no avisa del marcaje al hombre sin asignaciones');
  await frame.locator('[data-mk="Zonal Mixto"]').click();
  await frame.locator('#rng-pressure').evaluate(el => {
    el.value = '50';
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

  /* Fases 1-2 (SEGUNDO-ENTRENADOR §03): repliegue real, marcaje con
     objetivo rival, pase con receptor+remate y varias instrucciones por
     chapa — todo debe sobrevivir el vuelco pizarra→tactics.pro. */
  await frame.evaluate(() => {
    const pitch = document.getElementById('pitch-field');
    const down = element => {
      const rect = element.getBoundingClientRect();
      element.dispatchEvent(new MouseEvent('mousedown', {
        bubbles: true, button: 0, clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2,
      }));
    };
    const clickPitch = (fx, fy) => {
      const rect = pitch.getBoundingClientRect();
      pitch.dispatchEvent(new MouseEvent('click', {
        bubbles: true, clientX: rect.left + rect.width * fx, clientY: rect.top + rect.height * fy,
      }));
    };
    const tool = t => document.querySelector(`#tool-group [data-tool="${t}"]`).click();
    tool('back');
    down(document.querySelectorAll('#pitch-field .player-pin')[8]);
    clickPitch(0.30, 0.62);
    tool('mark');
    down(document.querySelectorAll('#pitch-field .player-pin')[4]);
    down(document.querySelectorAll('#pitch-field .ghost-opp')[6]);
    tool('pass');
    down(document.querySelectorAll('#pitch-field .player-pin')[5]);
    down(document.querySelectorAll('#pitch-field .player-pin')[9]);
    tool('run');
    down(document.querySelectorAll('#pitch-field .player-pin')[1]);
    clickPitch(0.55, 0.30);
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
  check(edited.slot0.arrows.some(arrow => arrow.type === 'arrow_back'),
    'pizarra: el repliegue no se volcó al slot real');
  check(edited.slot0.arrows.some(arrow => arrow.type === 'arrow_mark' && arrow.opp === 6),
    'pizarra: el marcaje con objetivo rival no se volcó al slot real');
  check(edited.slot0.arrows.some(arrow => arrow.type === 'arrow_cut' && arrow.toSlot === 9 && arrow.shotX != null),
    'pizarra: el pase perdió el receptor o el remate al volcarse');
  check(edited.slot0.arrows.filter(arrow => arrow.slot === 1).length >= 2,
    'pizarra: no persisten varias instrucciones sobre la misma chapa');
  check(edited.slot0.pressureLineX >= Number(pressureBefore) / 100
    && edited.slot0.pressureLineX <= pressureAfter / 100 + 0.01,
  `pizarra: presión fuera del rango editado (${edited.slot0.pressureLineX})`);
  check(edited.slot0.attackLanes[0] !== laneBefore, 'pizarra: no persistió el carril seleccionado');
  check(edited.boardSlot0?.teamWidth === 3 && edited.boardSlot0?.teamTempo === 4,
    'pizarra: no persistió la configuración de anchura/ritmo del equipo');
  check(edited.boardSlot0?.playerPrefs?.[1]?.offW === areaWidthAfter,
    'pizarra: no persistió el área individual del jugador');
  check(edited.boardSlot0?.playerPrefs?.[1]?.duty === 'Subir al Ataque'
    && edited.boardSlot0?.playerPrefs?.[1]?.support === 'Cierre de Banda',
    'pizarra: no persistieron comportamiento y apoyo del jugador');

  /* Esquema guardado en tactics.pro; tiradores y dorsales pertenecen a sus
     pantallas de gestión y ya no duplican controles dentro de Tácticas. */
  await frame.locator('[data-manager-plan="0"]').click();
  /* El plan activo cruza al manager por el puente con su propio ritmo:
     esperar el estado real, no un tiempo fijo. */
  await page.waitForFunction(() => PCF.league.state.tactics.pro.activeSlot === 0, null, { timeout: 8000 });
  const roundTrip = await frame.evaluate(() => {
    const snap = PCFPRO.snapshot();
    const slot = snap.slots[0];
    return {
      back: slot.arrows.filter(a => a.type === 'arrow_back').length,
      mark: slot.arrows.filter(a => a.type === 'arrow_mark').length,
      cutWithReceiver: slot.arrows.filter(a => a.type === 'arrow_cut' && a.toPlayerId).length,
      slot1: slot.arrows.filter(a => (a.playerId - 1) === 1).length,
      ghosts: document.querySelectorAll('#pitch-field .ghost-opp').length,
      ghostsMarked: document.querySelectorAll('#pitch-field .ghost-opp.mark-target').length,
    };
  });
  check(roundTrip.back === 1 && roundTrip.mark === 1 && roundTrip.cutWithReceiver >= 1,
    `ida y vuelta: el plan perdió instrucciones al resembrarse (${JSON.stringify(roundTrip)})`);
  check(roundTrip.slot1 >= 2, 'ida y vuelta: no sobrevivieron las instrucciones múltiples por chapa');
  check(roundTrip.ghosts === 11 && roundTrip.ghostsMarked >= 1,
    `ida y vuelta: los rivales fantasma no reaparecen con el marcaje (${JSON.stringify(roundTrip)})`);

  /* Fase 3 — consumo del motor: con el plan A activo, tacticalReport debe
     leer duty/support del slot y exponer el metadato de instrucciones con
     efecto acotado (Subir al Ataque empuja el canal ofensivo). */
  const engineFx = await page.evaluate(() => {
    const rep = PCF.league.tacticalReport();
    const av = PCF.league.proAdvancedView();
    return {
      instr: rep.instr,
      atkMul: rep.atkMul, concedeMul: rep.concedeMul, wear: rep.wear, cohesion: rep.cohesion,
      prefDuty: av.prefs && av.prefs[1] ? av.prefs[1].duty : null,
      prefSupport: av.prefs && av.prefs[1] ? av.prefs[1].support : null,
    };
  });
  check(engineFx.prefDuty === 'Subir al Ataque' && engineFx.prefSupport === 'Cierre de Banda',
    `motor: no lee comportamiento/apoyo del plan activo (${JSON.stringify(engineFx)})`);
  check(engineFx.instr && (Math.abs(engineFx.instr.atk) > 0 || Math.abs(engineFx.instr.def) > 0),
    `motor: las instrucciones individuales no empujan ningún canal (${JSON.stringify(engineFx.instr)})`);
  check(engineFx.atkMul >= 0.86 && engineFx.atkMul <= 1.15
    && engineFx.concedeMul >= 0.84 && engineFx.concedeMul <= 1.18,
    `motor: multiplicadores fuera de los límites documentados (${engineFx.atkMul}/${engineFx.concedeMul})`);
  check(engineFx.cohesion >= 55 && engineFx.cohesion <= 100,
    `motor: cohesión fuera de rango (${engineFx.cohesion})`);
  await frame.locator('#btn-open-saved').click();
  await frame.locator('#inp-slot-name').fill('Smoke manager');
  await frame.locator('#btn-save-slot').click();
  await frame.locator('#modal-saved [data-close="modal-saved"]').click();
  await frame.waitForFunction(() => !document.getElementById('modal-saved')?.classList.contains('open'));
  const savedAndTakers = await page.evaluate(() => {
    const s = PCF.league.state, pro = s.tactics.pro;
    return {
      schemes: (pro.schemes || []).map(scheme => scheme.name),
      active: pro.activeSlot,
    };
  });
  check(savedAndTakers.schemes.includes('Smoke manager'), 'esquema de la pizarra no quedó en tactics.pro');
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

  /* Salir y volver al único tablero, con persistencia al resembrar. */
  await page.locator('.scr__back').click();
  await page.waitForTimeout(700);
  frame = await openTactics();
  const rehydrated = await frame.evaluate(() => ({
    ready: PCFPRO.managerReady,
    names: PCFPRO.state.players.slice(0, 11).map(player => player.name),
    active: PCFPRO.state.activeSlot,
    formation: PCFPRO.state.slots[PCFPRO.state.activeSlot].formation,
    stepCount: PCFPRO.state.boardSlots[PCFPRO.state.activeSlot]?.playSteps?.length || 0,
  }));
  check(rehydrated.ready && rehydrated.names.length === 11, 'pizarra no rehidrata al volver desde otra pantalla');
  check(rehydrated.active === savedAndTakers.active, 'el plan activo se perdió al salir y volver');

  /* El analista conversa con el míster, convierte órdenes en pasos reales y
     la simulación recorre la secuencia acumulada del plan activo. */
  const chatMigration = await frame.evaluate(() => {
    const active = PCFPRO.state.activeSlot;
    const board = PCFPRO.state.boardSlots[active];
    const opponent = PCFPRO.state.awayName || 'Málaga CF';
    board.analystChat = [
      { role: 'assistant', topic: 'diagnostico', text: `El próximo rival es ${opponent}.` },
      { role: 'assistant', topic: 'rival', text: `Informe del rival: ${opponent}.` },
      { role: 'assistant', topic: 'ataque', text: 'Podemos abrir el equipo por las bandas.' },
      { role: 'assistant', topic: 'esquemas', text: 'Aquí tienes 2 ideas sencillas más.' },
    ];
    PCFPRO.applyManagerSeed();
    return board.analystChat.map(item => ({ topic: item.topic, text: item.text }));
  });
  check(chatMigration.length === 1 && chatMigration[0].topic === 'ataque'
    && !/rival|oponente|adversario|m[aá]laga|ideas sencillas más/i.test(JSON.stringify(chatMigration)),
  `analista: no limpia del historial los comentarios del rival y las respuestas repetidas (${JSON.stringify(chatMigration)})`);
  await frame.locator('#assistant-card').click();
  await frame.waitForFunction(() => document.querySelector('#modal-analyst')?.classList.contains('open'));
  const analystEntryTransition = await frame.evaluate(() => {
    const modal = document.getElementById('modal-analyst');
    const duration = getComputedStyle(modal).animationDuration;
    return {
      entering: modal.classList.contains('is-entering'),
      name: getComputedStyle(modal).animationName,
      duration,
      running: modal.getAnimations().some(animation => animation.animationName === 'tacpro-sweep'),
    };
  });
  check(analystEntryTransition.entering && analystEntryTransition.name === 'tacpro-sweep'
    && analystEntryTransition.running
    && Math.abs(durationMs(analystEntryTransition.duration) - durationMs(initial.managerDuration)) < 20,
  `analista: entrada sin cortinilla o con duración distinta (${JSON.stringify({ analystEntryTransition, configured: initial.managerDuration })})`);
  await frame.waitForFunction(() => {
    const photo = document.getElementById('analyst-modal-photo');
    return !!photo?.src && photo.complete;
  }, null, { timeout: 10000 });
  const analystDialog = await frame.evaluate(() => ({
    dialog: document.querySelector('#analyst-dialog')?.getAttribute('aria-modal') === 'true',
    name: document.getElementById('analyst-modal-name')?.textContent.trim() || '',
    face: document.getElementById('analyst-modal-photo')?.naturalWidth > 0,
    context: document.getElementById('analyst-context')?.innerText || '',
    question: document.getElementById('analyst-question')?.innerText || '',
    options: document.querySelectorAll('#analyst-options .analyst-option-chip').length,
    greeting: document.querySelectorAll('#analyst-chat-log .analyst-message').length,
    chat: document.getElementById('analyst-chat-log')?.textContent || '',
    quality: document.getElementById('analyst-modal-quality')?.textContent || '',
    opponent: PCFPRO.state.awayName || '',
    topics: [...document.querySelectorAll('[data-advisor-topic]')]
      .filter(button => {
        const rect = button.getBoundingClientRect();
        return !button.hidden && getComputedStyle(button).display !== 'none'
          && rect.width > 0 && rect.height > 0;
      })
      .map(button => ({
        id: button.dataset.advisorTopic,
        selected: button.getAttribute('aria-selected') === 'true',
        height: button.getBoundingClientRect().height,
        badge: button.querySelector('small')?.textContent || '',
      })),
    advice: document.querySelectorAll('#analyst-advice-list .analyst-advice-card').length,
    summaryLength: Math.max(0, ...[...document.querySelectorAll('#analyst-advice-list .analyst-advice-card p')]
      .map(paragraph => paragraph.textContent.length)),
    adviceFont: parseFloat(getComputedStyle(document.querySelector('#analyst-advice-list .analyst-advice-card p') || document.querySelector('.tac-v2')).fontSize),
    bodyFont: parseFloat(getComputedStyle(document.querySelector('#analyst-chat-log .analyst-message') || document.querySelector('.tac-v2')).fontSize),
    actionHeight: document.querySelector('#analyst-advice-list [data-advisor-open]')?.getBoundingClientRect().height || 0,
    freeInput: !!document.getElementById('analyst-order'),
  }));
  check(analystDialog.dialog && analystDialog.name && analystDialog.face,
    `analista: modal accesible sin nombre/foto real (${JSON.stringify(analystDialog)})`);
  check(analystDialog.context.includes('Sistema') && analystDialog.context.includes('Transición')
    && analystDialog.question.length > 12 && analystDialog.options > 0
    && analystDialog.greeting > 0 && !analystDialog.freeInput
    && !/rival|oponente|adversario|próximo partido/i.test(analystDialog.chat + analystDialog.quality)
    && !(analystDialog.opponent
      && analystDialog.chat.toLocaleLowerCase('es').includes(analystDialog.opponent.toLocaleLowerCase('es'))),
  `analista: no lee el once, faltan opciones prefijadas o sigue el campo libre (${JSON.stringify(analystDialog)})`);
  check(analystDialog.topics.length === 6 && analystDialog.topics.every(topic => topic.height >= 30)
    && analystDialog.topics.every(topic => /^\d+\+?$/.test(topic.badge) && Number.parseInt(topic.badge, 10) <= 3)
    && ['diagnostico', 'ataque', 'defensa', 'planes', 'esquemas', 'jugadas'].every(id => analystDialog.topics.some(topic => topic.id === id))
    && !analystDialog.topics.some(topic => topic.id === 'rival')
    && analystDialog.advice > 0 && analystDialog.advice <= 3 && analystDialog.summaryLength <= 145
    && analystDialog.adviceFont >= 12 && analystDialog.bodyFont >= 13
    && analystDialog.actionHeight >= 30,
  `analista: tanda excesiva, temas incompletos, resumen largo o baja legibilidad (${JSON.stringify(analystDialog)})`);
  await page.screenshot({ path: `${outDir}/tacpro-analista-modal-1920x1080.png` });
  /* La jugada que traiga el save se conserva para restaurarla antes del
     save/load final: las pruebas de exclusividad la vacían a propósito,
     pero la persistencia sigue verificando pasos y flechas reales. */
  const savedPlayBackup = await frame.evaluate(() => {
    const snap = PCFPRO.snapshot();
    const idx = (snap.boardSlots || []).findIndex(board => (board?.playSteps || []).length > 0);
    const slot = idx >= 0 ? idx : snap.activeSlot;
    return {
      slot,
      steps: JSON.parse(JSON.stringify(snap.boardSlots?.[slot]?.playSteps || [])),
      arrows: JSON.parse(JSON.stringify(snap.slots?.[slot]?.arrows || [])),
    };
  });
  /* Exclusividad: la partida puede traer una jugada activa guardada en el
     save — con la pizarra ocupada el tema Jugadas no ofrece secuencias.
     Se vacía para que la tanda de propuestas exista. */
  await frame.evaluate(() => document.getElementById('btn-clear-steps-only')?.click());
  await selectAdvisorTopic(frame, 'jugadas');
  const initialRecommendationBatch = await frame.evaluate(() => ({
    ids: [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')].map(button => button.dataset.advisorOpen),
    messages: document.querySelectorAll('#analyst-chat-log .analyst-message').length,
  }));
  if (await frame.locator('#analyst-more').isEnabled()) await frame.locator('#analyst-more').click();
  const expandedRecommendationBatch = await frame.evaluate(() => ({
    ids: [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')].map(button => button.dataset.advisorOpen),
    messages: document.querySelectorAll('#analyst-chat-log .analyst-message').length,
  }));
  /* Tandas básicas: la ventana deslizante muestra una tanda NUEVA de hasta
     tres propuestas, sin crecer la lista ni ensuciar el chat. */
  check(initialRecommendationBatch.ids.length > 0 && initialRecommendationBatch.ids.length <= 3
    && expandedRecommendationBatch.ids.length > 0 && expandedRecommendationBatch.ids.length <= 3
    && expandedRecommendationBatch.ids.some(id => !initialRecommendationBatch.ids.includes(id))
    && expandedRecommendationBatch.messages === initialRecommendationBatch.messages,
  `analista: «Más propuestas» no revela otra tanda corta (${JSON.stringify({ initialRecommendationBatch, expandedRecommendationBatch })})`);
  const beforeReopen = {
    ids: initialRecommendationBatch.ids,
    messages: expandedRecommendationBatch.messages,
  };
  await frame.locator('[data-close="modal-analyst"]').first().click();
  const analystExitTransition = await frame.evaluate(() => {
    const modal = document.getElementById('modal-analyst');
    const duration = getComputedStyle(modal).animationDuration;
    return {
      open: modal.classList.contains('open'),
      leaving: modal.classList.contains('is-leaving'),
      name: getComputedStyle(modal).animationName,
      duration,
      running: modal.getAnimations().some(animation => animation.animationName === 'tacpro-sweep'),
    };
  });
  check(analystExitTransition.open && analystExitTransition.leaving
    && analystExitTransition.name === 'tacpro-sweep'
    && analystExitTransition.running
    && Math.abs(durationMs(analystExitTransition.duration) - durationMs(initial.managerDuration)) < 20,
  `analista: salida sin cortinilla o con duración distinta (${JSON.stringify({ analystExitTransition, configured: initial.managerDuration })})`);
  await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
  await frame.locator('#assistant-card').click();
  const afterReopen = await frame.evaluate(() => ({
    ids: [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')].map(button => button.dataset.advisorOpen),
    messages: document.querySelectorAll('#analyst-chat-log .analyst-message').length,
  }));
  check(JSON.stringify(beforeReopen) === JSON.stringify(afterReopen),
    `analista: reabrir duplica o sustituye consejos/conversación (${JSON.stringify({ beforeReopen, afterReopen })})`);
  await frame.evaluate(() => {
    PCFPRO.state.assistant.level = 1;
    PCFPRO.state.assistant.specialtyId = 'analista_tactico';
    PCFPRO.state.assistant.hasTacticalAnalyst = true;
  });
  await selectAdvisorTopic(frame, 'ataque');
  const lowBefore = await frame.evaluate(() => ({
    steps: PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.playSteps?.length || 0,
    cards: document.querySelectorAll('#analyst-advice-list .analyst-advice-card').length,
    ids: [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')].map(button => button.dataset.advisorOpen),
  }));
  const appliedAttackId = await frame.locator('#analyst-advice-list [data-advisor-open]').first().getAttribute('data-advisor-open');
  const appliedAttackAction = await frame.evaluate(id => {
    const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
    return (board?.analystPending?.ataque || []).find(item => item.id === id)?.action || null;
  }, appliedAttackId);
  await frame.locator('#analyst-advice-list [data-advisor-open]').first().click();
  await frame.locator('#analyst-detail [data-advisor-apply]').click();
  const lowAfter = await frame.evaluate(() => ({
    steps: PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.playSteps?.length || 0,
    board: PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot],
    seen: PCFPRO.state.boardSlots[PCFPRO.state.activeSlot]?.analystSeen || [],
  }));
  const lowDelta = lowAfter.steps - lowBefore.steps;
  if (await frame.locator('#analyst-more').isEnabled()) await frame.locator('#analyst-more').click();
  /* T3: la no-repetición exacta es sobre DECIDIDAS (aplicada/descartada)
     con el mismo contexto — las mostradas no decididas pueden reaparecer
     tras una purga de contexto sin violar el spec §04.9 (no se pierden
     propuestas). Lo que nunca vale es duplicar en cola ni resucitar la
     combinación aplicada mientras su firma no cambie. */
  const nonRepeat = await frame.evaluate(appliedId => {
    const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
    const current = (board?.analystPending?.ataque || []).map(item => item.id);
    return {
      unique: new Set(current).size === current.length,
      appliedNotResurfaced: !current.includes(appliedId),
      hasShownHistory: Array.isArray(board?.analystSeen) && board.analystSeen.length > 0,
    };
  }, appliedAttackId);
  await frame.evaluate(() => { PCFPRO.state.assistant.level = 5; });
  await selectAdvisorTopic(frame, 'defensa');
  const highBefore = await frame.evaluate(() => ({
    steps: PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.playSteps?.length || 0,
    cards: document.querySelectorAll('#analyst-advice-list .analyst-advice-card').length,
  }));
  /* El asesor mantiene dos sugerencias básicas con independencia del nivel;
     la presión propuesta sí cambia el modelo al aplicarla. */
  let pressCardId = null;
  for (let i = 0; i < 5 && !pressCardId; i++) {
    pressCardId = await frame.evaluate(() => {
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const visibleIds = [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')]
        .map(button => button.dataset.advisorOpen);
      const card = visibleIds.map(id => (board?.analystPending?.defensa || []).find(item => item.id === id))
        .find(item => item?.action?.kind === 'pressure');
      return card ? card.id : null;
    });
    if (pressCardId) break;
    const moreBtn = frame.locator('#analyst-more');
    if (await moreBtn.isDisabled()) break;
    await moreBtn.click();
    await frame.waitForTimeout(150);
  }
  const pressureAction = pressCardId && await frame.evaluate(id => {
    const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
    return (board?.analystPending?.defensa || []).find(item => item.id === id)?.action || null;
  }, pressCardId);
  if (pressCardId) await frame.locator(`#analyst-advice-list [data-advisor-open="${pressCardId}"]`).first().click();
  else await frame.locator('#analyst-advice-list [data-advisor-open]').first().click();
  await frame.locator('#analyst-detail [data-advisor-apply]').click();
  const analystPlans = await frame.evaluate(({ beforeSteps, attackAction }) => {
    const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
    const slot = PCFPRO.state.slots[PCFPRO.state.activeSlot];
    const attackChanged = attackAction?.kind === 'width' ? board.teamWidth === attackAction.value
      : attackAction?.kind === 'transition' ? board.teamTransition === attackAction.value
        : attackAction?.kind === 'lane' ? board.attackLanes?.[attackAction.lane] === true : false;
    return {
      before: beforeSteps.initialSteps,
      lowDelta: beforeSteps.lowDelta,
      highDelta: (board?.playSteps?.length || 0) - beforeSteps.highSteps,
      attackChanged,
      types: (board?.playSteps || []).map(step => step.type),
      realIds: (board?.playSteps || []).every(step => PCFPRO.state.players.some(player => player.id === step.fromId)),
      pressure: board?.teamPressInt,
      block: board?.teamBlock,
      height: slot?.pressureLineX,
      chat: board?.analystChat || [],
      topicHistory: (board?.analystChat || []).some(item => item.topic === 'ataque')
        && (board?.analystChat || []).some(item => item.topic === 'defensa'),
    };
  }, {
    beforeSteps: { initialSteps: lowBefore.steps, lowDelta, highSteps: highBefore.steps },
    attackAction: appliedAttackAction
  });
  check(lowBefore.cards === 2 && highBefore.cards === 2,
    `analista: la tanda básica cambia según el nivel (${JSON.stringify({ low: lowBefore.cards, high: highBefore.cards })})`);
  check(analystPlans.attackChanged && analystPlans.lowDelta === 0
    && analystPlans.pressure === pressureAction?.intensity
    && analystPlans.block === pressureAction?.block
    && Math.abs(analystPlans.height - pressureAction?.height / 100) < .01,
  `analista: la recomendación básica no cambia el modelo táctico (${JSON.stringify({ analystPlans, pressureAction })})`);
  check(analystPlans.realIds,
    `analista: las jugadas existentes apuntan a jugadores que no están en el once (${JSON.stringify(analystPlans)})`);
  check(analystPlans.chat.some(item => item.role === 'assistant') && analystPlans.topicHistory
    && nonRepeat.unique && nonRepeat.appliedNotResurfaced && nonRepeat.hasShownHistory,
  `analista: consejo repetido o conversación sin tema/persistencia (${JSON.stringify({ analystPlans, nonRepeat })})`);
  await selectAdvisorTopic(frame, 'roles');
  let roleProposal = await frame.evaluate(() => {
    const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
    const visibleIds = [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')]
      .map(button => button.dataset.advisorOpen);
    const card = visibleIds.map(id => (board?.analystPending?.roles || []).find(item => item.id === id))
      .find(item => item?.action?.kind === 'role');
    const player = card && PCFPRO.state.players.find(item => item.id === card.action.playerId);
    return card ? { id: card.id, playerId: card.action.playerId, role: card.action.role, name: player?.name || '' } : null;
  });
  for (let i = 0; i < 5 && !roleProposal; i++) {
    const more = frame.locator('#analyst-more');
    if (await more.isDisabled()) break;
    await more.click();
    roleProposal = await frame.evaluate(() => {
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const visibleIds = [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')]
        .map(button => button.dataset.advisorOpen);
      const card = visibleIds.map(id => (board?.analystPending?.roles || []).find(item => item.id === id))
        .find(item => item?.action?.kind === 'role');
      const player = card && PCFPRO.state.players.find(item => item.id === card.action.playerId);
      return card ? { id: card.id, playerId: card.action.playerId, role: card.action.role, name: player?.name || '' } : null;
    });
  }
  if (roleProposal) {
    const roleCardIndex = await frame.locator('#analyst-advice-list [data-advisor-open]')
      .evaluateAll((buttons, id) => buttons.findIndex(button => button.dataset.advisorOpen === id), roleProposal.id);
    if (roleCardIndex >= 0) {
      await frame.locator('#analyst-advice-list [data-advisor-open]').nth(roleCardIndex).click();
      await frame.locator('#analyst-detail [data-advisor-apply]').click();
    }
  }
  const roleApplied = roleProposal && await frame.evaluate(({ playerId, role }) =>
    PCFPRO.snapshot().players.find(player => player.id === playerId)?.role === role, roleProposal);
  check(!!roleProposal && roleApplied,
    `analista: la recomendación de rol no se aplica al jugador (${JSON.stringify(roleProposal)})`);
  const beforePlanSwitch = await frame.evaluate(() => {
    const active = PCFPRO.state.activeSlot;
    const board = PCFPRO.snapshot().boardSlots[active];
    return { active, seen: board.analystSeen.length, seenIds: board.analystSeen.slice(), steps: board.playSteps.length, topic: board.analystTopic };
  });
  await frame.evaluate(active => {
    PCFPRO.switchPlan((active + 1) % 3);
    PCFPRO.switchPlan(active);
  }, beforePlanSwitch.active);
  const afterPlanSwitch = await frame.evaluate(() => {
    const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
    return { seen: board.analystSeen.length, seenIds: board.analystSeen.slice(), steps: board.playSteps.length, topic: board.analystTopic };
  });
  /* El round-trip no puede PERDER registro; sí puede aparecer una tarjeta
     nueva (p.ej. finding:dem:* de fuera de puesto) que se registra la
     primera vez que la cola de diagnóstico se renderiza — el topic cae a
     «diagnostico» al volver y ahí se marca como mostrada. */
  check(afterPlanSwitch.seen >= beforePlanSwitch.seen
    && beforePlanSwitch.seenIds.every(id => afterPlanSwitch.seenIds.includes(id))
    && beforePlanSwitch.steps === afterPlanSwitch.steps
    && ['diagnostico', 'ataque', 'defensa', 'esquemas', 'planes', 'jugadas'].includes(afterPlanSwitch.topic),
  `analista: el estado no persiste o queda seleccionado un tema oculto (${JSON.stringify({ beforePlanSwitch, afterPlanSwitch })})`);
  const simAllLabel = await frame.locator('#analyst-simulate').textContent();
  const simExpectedSteps = analystPlans.before + analystPlans.lowDelta + analystPlans.highDelta;
  check(simExpectedSteps > 0 ? simAllLabel.includes(String(simExpectedSteps)) : simAllLabel.trim() === 'Simular secuencia',
    `analista: el botón no ofrece simular todos los pasos (${simAllLabel})`);
  /* Conversación prefijada: elegir tipo de jugada por chips y aplicar una
     propuesta concreta debe reflejar los jugadores reales en la pizarra. */
  await selectAdvisorTopic(frame, 'jugadas');
  const previousAdvisorReply = await frame.evaluate(() => {
    const messages = [...document.querySelectorAll('#analyst-chat-log .analyst-message')];
    return messages.reverse().find(message => !message.classList.contains('analyst-message--user'))?.textContent || '';
  });
  await frame.locator('#analyst-options .analyst-option-chip', { hasText: 'Ruptura al espacio' }).first().click();
  const namedChoice = await frame.evaluate(() => ({
    cards: document.querySelectorAll('#analyst-advice-list .analyst-advice-card').length,
    userMsg: [...document.querySelectorAll('#analyst-chat-log .analyst-message--user')].pop()?.textContent || '',
    assistantMsg: [...document.querySelectorAll('#analyst-chat-log .analyst-message')]
      .reverse().find(message => !message.classList.contains('analyst-message--user'))?.textContent || '',
    intents: [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')].map(button => {
      const card = (PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.analystPending?.jugadas || [])
        .find(item => item.id === button.dataset.advisorOpen);
      return card?.action?.intent || '';
    }),
    stepsBefore: PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.playSteps?.length || 0,
  }));
  await frame.locator('#analyst-advice-list [data-advisor-open]').first().click();
  const namedDetail = await frame.evaluate(() => ({
    title: document.querySelector('#analyst-detail h3')?.textContent || '',
    miniPitch: !!document.querySelector('#analyst-detail .advisor-mini-pitch'),
    rows: document.querySelectorAll('#analyst-detail .analyst-detail-row').length,
    compare: document.querySelectorAll('#analyst-detail .analyst-compare-row').length,
  }));
  await frame.locator('#modal-analyst').screenshot({ path: `${outDir}/tacpro-analista-jugada-detalle.png` });
  await frame.locator('#analyst-detail [data-advisor-apply]').click();
  const namedOrder = await frame.evaluate(before => ({
    feed: document.getElementById('step-feed')?.innerText || '',
    count: PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.playSteps?.length || 0,
    before,
  }), namedChoice.stepsBefore);
  check(namedChoice.cards > 0 && namedChoice.cards <= 3 && namedChoice.intents.length === namedChoice.cards
    && namedChoice.intents.every(intent => intent === 'counter')
    && namedChoice.userMsg.includes('Ruptura') && namedChoice.assistantMsg !== previousAdvisorReply
    && namedDetail.title.length > 4 && namedDetail.miniPitch
    && namedDetail.rows >= 5 && namedDetail.compare > 0
    && namedOrder.count > namedOrder.before && /[A-ZÁÉÍÓÚ]/.test(namedOrder.feed),
  `analista: opción prefijada no genera jugada con jugadores reales ni detalle completo (${JSON.stringify({ namedChoice, namedDetail, namedOrder })})`);

  /* Exclusividad de la jugada activa: con pasos en la pizarra el tema
     Jugadas no ofrece ninguna secuencia — son excluyentes — y el estado
     vacío lo explica con su mensaje propio. */
  await selectAdvisorTopic(frame, 'diagnostico');
  await selectAdvisorTopic(frame, 'jugadas');
  const occupiedState = await frame.evaluate(() => ({
    cards: document.querySelectorAll('#analyst-advice-list [data-advisor-open]').length,
    empty: document.querySelector('#analyst-advice-list .analyst-empty')?.textContent || ''
  }));
  check(occupiedState.cards === 0 && occupiedState.empty.includes('jugada activa'),
    `jugadas: con una jugada activa se siguen ofreciendo secuencias excluyentes (${JSON.stringify(occupiedState)})`);

  /* Fusión de patrones T1 (docs/TACTICA-PATRONES.md §6): las secuencias del
     asesor llevan el remate en un paso shot separado del pase; el vuelco a
     tactics.pro debe fundirlo en el último pase que habilita al rematador,
     o el motor nunca vería la jugada ensayada completa. Se aplica «Centro y
     remate» (cadena pase→rematador→tiro) y se exige que cada pareja
     pase+remate serialice el shotX en la flecha del pase.
     Con la exclusividad de jugadas, la pizarra tiene que vaciarse antes de
     ensayar la siguiente — «Vaciar Pasos» libera la activa y las propuestas
     de secuencia vuelven a la cola. */
  await frame.evaluate(() => document.getElementById('btn-clear-steps-only')?.click());
  await frame.waitForFunction(() =>
    (PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.playSteps || []).length === 0);
  await frame.locator('#analyst-options .analyst-option-chip', { hasText: 'Centro y remate' }).first().click();
  await frame.locator('#analyst-advice-list [data-advisor-open]').first().click();
  await frame.locator('#analyst-detail [data-advisor-apply]').click();
  const mergeProbe = await frame.evaluate(() => {
    const snap = PCFPRO.snapshot();
    const active = snap.activeSlot;
    const xi = PCFPRO.state.players.filter(p => !p.bench).slice(0, 11);
    const slotOf = id => xi.findIndex(p => p.id === id) + 1;
    const steps = snap.boardSlots[active]?.playSteps || [];
    const arrows = snap.slots[active]?.arrows || [];
    /* réplica de la fusión del snapshot: último pase por receptor */
    const lastPassTo = new Map();
    const feeding = new Map();
    steps.forEach(st => {
      if (st.type === 'pass' && st.toId != null) lastPassTo.set(st.toId, st);
      else if (st.type === 'shot' && st.fromId != null) {
        const feeder = lastPassTo.get(st.fromId);
        if (feeder && !feeding.has(feeder)) feeding.set(feeder, st);
      }
    });
    const mergedProofs = [];
    const missing = [];
    feeding.forEach((shot, pass) => {
      const arrow = arrows.find(a => a.type === 'arrow_cut'
        && a.playerId === slotOf(pass.fromId) && a.toPlayerId === slotOf(pass.toId));
      if (arrow && arrow.shotX != null && pass.shotX == null) mergedProofs.push({ shooter: pass.toId });
      if (!arrow || arrow.shotX == null) {
        missing.push({ hasArrow: !!arrow, arrowShot: arrow ? arrow.shotX : null, passInline: pass.shotX != null });
      }
    });
    return {
      shots: steps.filter(st => st.type === 'shot').length,
      feedingPairs: feeding.size,
      mergedProofs: mergedProofs.length,
      missing,
    };
  });
  check(mergeProbe.shots > 0 && mergeProbe.feedingPairs > 0
    && mergeProbe.mergedProofs > 0 && mergeProbe.missing.length === 0,
  `asesor: el remate no se funde en el pase que habilita al rematador (${JSON.stringify(mergeProbe)})`);
  /* La jugada aplicada también se conserva: en el save/load final se
     restaura junto a la original del save (la exclusividad impide que
     coexistan en la pizarra, pero el contrato de persistencia prueba la
     acumulación histórica). */
  const appliedPlayBackup = await frame.evaluate(() => {
    const snap = PCFPRO.snapshot();
    return {
      steps: JSON.parse(JSON.stringify(snap.boardSlots?.[snap.activeSlot]?.playSteps || [])),
    };
  });
  await frame.locator('[data-close="modal-analyst"]').first().click();
  await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
  await frame.locator('#cmd-tabs [data-tab="player"]').click();
  const defender = frame.locator('#squad-list .player-row.pos-def').first();
  const defenderName = await defender.locator('.player-name strong').textContent();
  const defenderPageId = await defender.getAttribute('data-pid');
  const anomalyRealId = await frame.evaluate(id => window.__pcfRealIds?.[id] || null, defenderPageId);
  await defender.click();
  /* Cirugía de estado: el selector filtrado ya no ofrece CAZ a un DEF — la
     incoherencia rol/demarcación se inyecta directo en el modelo y se
     re-renderiza pulsando la fila (el valor queda marcado «fuera de
     posición» en el select, que es justo lo que se verifica después). */
  await frame.evaluate(id => {
    const player = PCFPRO.state.players.find(x => String(x.id) === String(id));
    if (!player) return;
    player.role = 'CAZ';
    player.roleName = 'Cazagoles';
    document.querySelector(`#squad-list tr[data-pid="${id}"]`)?.click();
  }, defenderPageId);
  await frame.locator('#assistant-card').click();
  await selectAdvisorTopic(frame, 'diagnostico');
  const anomaly = await frame.locator('#analyst-advice-list').innerText();
  const roleControl = await frame.evaluate(() => ({
    label: document.querySelector('.role-select-card .role-head span')?.textContent || '',
    value: document.getElementById('sel-pro-role')?.value || ''
  }));
  check(!anomaly.includes('Rol a revisar') && roleControl.label.includes('Rol táctico del motor')
    && roleControl.value === 'CAZ',
  `analista: la recomendación básica confunde rol táctico y demarcación (${JSON.stringify({ anomaly: anomaly.slice(0, 260), roleControl, defenderName })})`);
  await selectAdvisorTopic(frame, 'jugadas');
  await frame.locator('#analyst-simulate').click();
  await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open')
    && document.getElementById('sim-banner')?.textContent.includes('Jugada Ensayada'), null, { timeout: 10000 });
  const analystSim = await frame.evaluate(() => ({
    closed: !document.getElementById('modal-analyst').classList.contains('open'),
    banner: document.getElementById('sim-banner')?.textContent || '',
    opponents: document.querySelectorAll('#pitch-field .sim-opp').length,
  }));
  check(analystSim.closed && analystSim.banner.includes('Jugada Ensayada') && analystSim.opponents === 11,
    `analista: no simula la secuencia completa con el rival (${JSON.stringify(analystSim)})`);
  await frame.locator('#btn-sim-stop').click();
  await page.waitForTimeout(700);

  /* T2 — Especialidades del segundo entrenador por área
     (docs/TACTICA-ESPECIALIDADES.md §7): la amplitud del catálogo se mide
     con PCFPRO.advisorAudit a igualdad de contexto, cambiando solo la
     especialidad/preparador en vivo. Control de neutralidad: sin área
     (motivador o sin espec) los pools son idénticos en los 11 temas. */
  const specMeasure = await frame.evaluate(() => {
    const audit = topic => PCFPRO.advisorAudit(topic);
    const topics = ['diagnostico', 'ataque', 'defensa', 'dual', 'jugadas', 'roles', 'asociaciones', 'planes', 'esquemas', 'rival', 'energia'];
    const assistant = PCFPRO.state.assistant;
    const original = {
      spec: assistant.specialtyId, legacy: assistant.hasTacticalAnalyst,
      level: assistant.level, fitness: PCFPRO.state.fitnessCoach,
      specName: assistant.specialty,
    };
    const players = PCFPRO.state.players.filter(p => !p.bench).slice(0, 11);
    const surgery = [];
    const setSpec = (spec, level) => {
      assistant.specialtyId = spec;
      assistant.hasTacticalAnalyst = false;
      assistant.specialty = '';
      assistant.level = level;
    };
    const out = {};
    /* ofensiva: estratega vs motivador a nivel 2 — la palanca robusta es
       la puerta de nivel efectivo (las jugadas de nivel 3: sobrecarga,
       trampa, permuta, se abren solo en el área cubierta); el widening de
       pool depende de lo poblada que esté la plantilla y no se exige. */
    PCFPRO.state.fitnessCoach = null;
    setSpec('estratega', 2);
    out.jugadasEstratega = audit('jugadas');
    out.ataqueEstratega = audit('ataque');
    setSpec('motivador', 2);
    out.jugadasMotivador = audit('jugadas');
    out.ataqueMotivador = audit('ataque');
    /* desarrollo: ayudante vs motivador a nivel 2 */
    setSpec('ayudante', 2);
    out.rolesAyudante = audit('roles');
    setSpec('motivador', 2);
    out.rolesMotivador = audit('roles');
    /* defensiva: analista vs motivador a nivel 1 */
    setSpec('analista_tactico', 1);
    out.defensaAnalista = audit('defensa');
    setSpec('motivador', 1);
    out.defensaMotivador = audit('defensa');
    /* física: cirugía de contexto — dos titulares al 76-78% con duty
       ofensivo y uno cansado al 65%; medir con y sin preparador */
    const xi = players.filter(p => p.dem === 'MED' || p.dem === 'DEL');
    out.tiredId = xi[2] ? xi[2].id : null;
    [xi[0], xi[1], xi[2]].filter(Boolean).forEach((p, i) => {
      surgery.push({ p, en: p.en, duty: p.duty });
      if (i < 2) { p.en = 78 - i * 2; p.duty = i ? 'Libertad Total' : 'Subir al Ataque'; }
      else { p.en = 65; }
    });
    setSpec('motivador', 3);
    PCFPRO.state.fitnessCoach = null;
    out.energiaSin = audit('energia');
    PCFPRO.state.fitnessCoach = { name: 'Preparador Prueba', level: 3, role: 'Preparador físico' };
    out.energiaCon = audit('energia');
    out.otrosAccesibles = Object.fromEntries(topics.filter(t => t !== 'energia')
      .map(t => [t, audit(t).pool]));
    /* control de neutralidad: sin especialidad vs motivador, idéntico */
    PCFPRO.state.fitnessCoach = null;
    setSpec('', 3);
    out.neutroVacio = Object.fromEntries(topics.map(t => [t, audit(t).pool]));
    setSpec('motivador', 3);
    out.neutroMotivador = Object.fromEntries(topics.map(t => [t, audit(t).pool]));
    /* restaurar */
    surgery.forEach(({ p, en, duty }) => { p.en = en; p.duty = duty; });
    assistant.specialtyId = original.spec;
    assistant.hasTacticalAnalyst = original.legacy;
    assistant.specialty = original.specName;
    assistant.level = original.level;
    PCFPRO.state.fitnessCoach = original.fitness;
    return out;
  });
  check(specMeasure.jugadasEstratega.covered && !specMeasure.jugadasMotivador.covered
    && specMeasure.jugadasEstratega.pool > specMeasure.jugadasMotivador.pool
    && specMeasure.jugadasEstratega.effectiveLevel === 3 && specMeasure.jugadasMotivador.effectiveLevel === 2
    && specMeasure.jugadasEstratega.ids.some(id => id.includes('overload') || id.includes('trap') || id.includes('swap'))
    && !specMeasure.jugadasMotivador.ids.some(id => id.includes('overload') || id.includes('trap') || id.includes('swap'))
    && specMeasure.ataqueEstratega.batch > specMeasure.ataqueMotivador.batch,
  `T2 ofensiva: estratega no abre las jugadas de nivel 3 ni amplía la tanda (${JSON.stringify({
    estratega: { pool: specMeasure.jugadasEstratega.pool, eff: specMeasure.jugadasEstratega.effectiveLevel, batch: specMeasure.ataqueEstratega.batch },
    motivador: { pool: specMeasure.jugadasMotivador.pool, eff: specMeasure.jugadasMotivador.effectiveLevel, batch: specMeasure.ataqueMotivador.batch },
  })})`);
  check(specMeasure.rolesAyudante.covered && specMeasure.rolesAyudante.pool > specMeasure.rolesMotivador.pool
    && specMeasure.rolesAyudante.effectiveLevel === 3 && specMeasure.rolesMotivador.effectiveLevel === 2,
  `T2 desarrollo: ayudante nivel 2 no abre la puerta de roles (${JSON.stringify({
    ayudante: { pool: specMeasure.rolesAyudante.pool, eff: specMeasure.rolesAyudante.effectiveLevel },
    motivador: { pool: specMeasure.rolesMotivador.pool, eff: specMeasure.rolesMotivador.effectiveLevel },
  })})`);
  check(specMeasure.defensaAnalista.covered && specMeasure.defensaAnalista.pool > specMeasure.defensaMotivador.pool,
  `T2 defensiva: analista nivel 1 no amplía defensa (${JSON.stringify({
    analista: { pool: specMeasure.defensaAnalista.pool, eff: specMeasure.defensaAnalista.effectiveLevel },
    motivador: { pool: specMeasure.defensaMotivador.pool, eff: specMeasure.defensaMotivador.effectiveLevel },
  })})`);
  const paceCards = specMeasure.energiaCon.ids.filter(id => id.includes('energy:pace'));
  const restCardId = `energia:energy:${specMeasure.tiredId}:65`;
  check(specMeasure.energiaCon.covered && !specMeasure.energiaSin.covered
    && specMeasure.energiaCon.pool > specMeasure.energiaSin.pool
    && paceCards.length >= 2 && !specMeasure.energiaSin.ids.some(id => id.includes('energy:pace'))
    && specMeasure.energiaCon.ids.includes(restCardId) && specMeasure.energiaSin.ids.includes(restCardId)
    && paceCards.some(id => {
      const sample = specMeasure.energiaCon.evidenceSample.find(item => item.id === id);
      return sample && /duty|carrera/.test(sample.evidence);
    }),
  `T2 física: el preparador no amplía Energía con recorrido a medida ni evidencia rica (${JSON.stringify({
    sin: specMeasure.energiaSin.pool, con: specMeasure.energiaCon.pool,
    pace: paceCards.length, rest: restCardId, conIds: specMeasure.energiaCon.ids,
    sample: specMeasure.energiaCon.evidenceSample,
  })})`);
  check(Object.values(specMeasure.otrosAccesibles).every(pool => pool > 0),
  `T2 física: con preparador alguna categoría quedó inaccesible (${JSON.stringify(specMeasure.otrosAccesibles)})`);
  check(JSON.stringify(specMeasure.neutroVacio) === JSON.stringify(specMeasure.neutroMotivador),
  `T2 neutralidad: motivador o vacante deberían dar pools idénticos (${JSON.stringify({
    vacio: specMeasure.neutroVacio, motivador: specMeasure.neutroMotivador,
  })})`);

  /* T3 — Estados de propuesta completos (docs/TACTICA-ESTADOS.md §7):
     guardada que se vuelve inaplicable con motivo al cambiar el contexto
     del jugador clave (y se reactiva al revertir), descartada que solo
     regresa cuando la firma de contexto cambia materialmente, y control
     de migración de save legado sin analystCardState. */
  const t3 = { failures: 0 };
  const t3Level = await frame.evaluate(() => {
    const level = PCFPRO.state.assistant?.level ?? 0;
    PCFPRO.state.assistant.level = 5;
    return level;
  });
  const t3SurgeryRole = async (playerId, excludeRoles) => frame.evaluate(({ playerId, excludeRoles }) => {
    const player = PCFPRO.state.players.find(item => item.id === playerId);
    if (!player) return null;
    const byDem = { DEF: ['SAL', 'MAR', 'CAR'], MED: ['PIV', 'ORG', 'TOD', 'ENG'], DEL: ['CAZ', 'EXA', 'EXI', 'F9', 'OBJ'], POR: ['POR'] };
    const original = { role: player.role, dem: player.dem, duty: player.duty, roleName: player.roleName };
    const next = (byDem[player.dem] || []).find(role => role !== player.role && !excludeRoles.includes(role));
    if (!next) return null;
    player.role = next;
    player.roleName = PCFPRO.ROLES[next] ? PCFPRO.ROLES[next].name : next;
    return { original, next };
  }, { playerId, excludeRoles });
  const t3Restore = async (playerId, original) => frame.evaluate(({ playerId, original }) => {
    const player = PCFPRO.state.players.find(item => item.id === playerId);
    if (player && original) {
      player.role = original.role;
      player.roleName = original.roleName;
      player.dem = original.dem;
      player.duty = original.duty;
    }
  }, { playerId, original });
  const t3CloseModal = async () => {
    await frame.locator('[data-close="modal-analyst"]').first().click();
    await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
  };
  try {
    /* — Guardar una tarjeta de rol vía UI — */
    await frame.locator('#assistant-card').click();
    await frame.waitForFunction(() => document.querySelector('#modal-analyst')?.classList.contains('open'));
    await selectAdvisorTopic(frame, 'roles');
    await frame.waitForTimeout(250);
    const savedPick = await frame.evaluate(() => {
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const card = (board?.analystPending?.roles || []).find(item => item.action?.kind === 'role');
      return card ? { id: card.id, playerId: card.action.playerId, role: card.action.role } : null;
    });
    check(!!savedPick, 'T3: no hay tarjeta de rol en la cola para guardar');
    if (savedPick) {
      await frame.locator(`#analyst-advice-list [data-advisor-open="${savedPick.id}"]`).first().click();
      await frame.locator('#analyst-detail .analyst-detail-actions button', { hasText: 'Guardar' }).first().click();
      const afterSave = await frame.evaluate(() => ({
        saved: PCFPRO.advisorSavedIds(),
        states: PCFPRO.advisorCardStates(),
      }));
      check(afterSave.saved.includes(savedPick.id) && afterSave.states[savedPick.id]?.state === 'guardada',
        `T3: la tarjeta no queda guardada con estado propio (${JSON.stringify({ id: savedPick.id, saved: afterSave.saved, state: afterSave.states[savedPick.id] })})`);

      /* — Cirugía: cambiar el rol del jugador clave y reabrir — */
      const surgeryA = await t3SurgeryRole(savedPick.playerId, [savedPick.role]);
      check(!!surgeryA, 'T3: la cirugía de rol no encontró alternativa');
      await t3CloseModal();
      await frame.locator('#assistant-card').click();
      await frame.waitForFunction(() => document.querySelector('#modal-analyst')?.classList.contains('open'));
      await frame.locator('#analyst-saved').click();
      await frame.waitForTimeout(200);
      const incompatDom = await frame.evaluate(id => {
        const card = [...document.querySelectorAll('#analyst-advice-list .analyst-advice-card')]
          .find(item => item.querySelector('[data-advisor-open]')?.dataset.advisorOpen === id);
        return card ? {
          incompatible: card.classList.contains('is-incompatible'),
          label: card.querySelector('header span:last-child')?.textContent || '',
        } : null;
      }, savedPick.id);
      check(incompatDom && incompatDom.incompatible && incompatDom.label === 'INAPLICABLE',
        `T3: la guardada no se muestra inaplicable tras cambiar el rol (${JSON.stringify(incompatDom)})`);
      await frame.locator(`#analyst-advice-list [data-advisor-open="${savedPick.id}"]`).first().click();
      const incompatDetail = await frame.evaluate(() => ({
        stateRow: [...document.querySelectorAll('#analyst-detail .analyst-detail-row')]
          .map(row => row.textContent).find(text => text.includes('ya no aplica')) || '',
        applyDisabled: document.querySelector('#analyst-detail [data-advisor-apply]')?.disabled,
        reason: (() => {
          const id = document.querySelector('#analyst-detail [data-advisor-apply]')?.dataset.advisorApply;
          return id ? PCFPRO.advisorInvalidReason(id) : null;
        })(),
        states: PCFPRO.advisorCardStates(),
      }));
      check(incompatDetail.stateRow.length > 10 && /rol|demarcación/.test(incompatDetail.stateRow)
        && incompatDetail.applyDisabled === true
        && incompatDetail.reason?.key === 'role'
        && incompatDetail.states[savedPick.id]?.state === 'incompatible',
      `T3: detalle sin motivo de incompatibilidad o aplicar activo (${JSON.stringify(incompatDetail)})`);

      /* — Reactivación honesta: revertir la cirugía devuelve la guardada — */
      if (surgeryA) await t3Restore(savedPick.playerId, surgeryA.original);
      await frame.locator('#analyst-saved').click();
      await frame.waitForTimeout(150);
      await frame.locator('#analyst-saved').click();
      await frame.waitForTimeout(200);
      const reactivated = await frame.evaluate(id => {
        const card = [...document.querySelectorAll('#analyst-advice-list .analyst-advice-card')]
          .find(item => item.querySelector('[data-advisor-open]')?.dataset.advisorOpen === id);
        return {
          stillIncompatible: card ? card.classList.contains('is-incompatible') : null,
          state: PCFPRO.advisorCardStates()[id]?.state || null,
        };
      }, savedPick.id);
      check(reactivated.stillIncompatible === false && reactivated.state === 'guardada',
        `T3: la guardada no se reactiva al revertir el contexto (${JSON.stringify(reactivated)})`);

      /* — Limpieza: descartarla desde el detalle — */
      await frame.locator(`#analyst-advice-list [data-advisor-open="${savedPick.id}"]`).first().click();
      await frame.locator('#analyst-detail .analyst-detail-actions button', { hasText: 'Descartar' }).first().click();
    }

    /* — Descartada: misma firma bloquea, firma cambiada deja volver — */
    await selectAdvisorTopic(frame, 'roles');
    await frame.waitForTimeout(250);
    const dismissPick = await frame.evaluate(excludeId => {
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const card = (board?.analystPending?.roles || []).find(item => item.action?.kind === 'role' && item.id !== excludeId);
      return card ? { id: card.id, playerId: card.action.playerId, role: card.action.role } : null;
    }, savedPick ? savedPick.id : '');
    check(!!dismissPick, 'T3: no hay segunda tarjeta de rol para el brazo de descarte');
    let surgeryB = null;
    if (dismissPick) {
      await frame.locator(`#analyst-advice-list [data-advisor-open="${dismissPick.id}"]`).first().click();
      await frame.locator('#analyst-detail .analyst-detail-actions button', { hasText: 'Descartar' }).first().click();
      const afterDismiss = await frame.evaluate(id => ({
        entry: PCFPRO.advisorCardStates()[id] || null,
        unseen: PCFPRO.advisorUnseen('roles'),
        id,
      }), dismissPick.id);
      check(afterDismiss.entry?.state === 'descartada' && afterDismiss.entry?.sig && typeof afterDismiss.entry.sig === 'object'
        && !afterDismiss.unseen.includes(dismissPick.id) && afterDismiss.unseen.length > 0,
      `T3: la descartada no queda bloqueada en la misma situación (${JSON.stringify({
        state: afterDismiss.entry?.state, sig: !!afterDismiss.entry?.sig,
        enUnseen: afterDismiss.unseen.includes(dismissPick.id), pool: afterDismiss.unseen.length,
      })})`);

      /* cambio material de contexto: el jugador clave cambia de rol — la
         misma combinación puede volver, marcada como regreso con causa */
      surgeryB = await t3SurgeryRole(dismissPick.playerId, [dismissPick.role]);
      check(!!surgeryB, 'T3: la cirugía de contexto del descarte no encontró alternativa');
      const unblocked = await frame.evaluate(id => ({
        unseen: PCFPRO.advisorUnseen('roles'),
        id,
      }), dismissPick.id);
      check(unblocked.unseen.includes(dismissPick.id),
        'T3: la descartada no vuelve a ser admisible tras cambiar el contexto relevante');
      /* rellenar cola: purgada por el propio cambio de contexto, la tarjeta
         debe entrar con marca de regreso y causa prefijada */
      await selectAdvisorTopic(frame, 'ataque');
      await frame.waitForTimeout(150);
      await selectAdvisorTopic(frame, 'roles');
      await frame.waitForTimeout(250);
      for (let i = 0; i < 5; i++) {
        const found = await frame.evaluate(id =>
          (PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.analystPending?.roles || [])
            .some(item => item.id === id), dismissPick.id);
        if (found) break;
        const more = frame.locator('#analyst-more');
        if (await more.isDisabled()) break;
        await more.click();
        await frame.waitForTimeout(120);
      }
      const returningCheck = await frame.evaluate(id => {
        const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
        const pending = board?.analystPending?.roles || [];
        const card = pending.find(item => item.id === id);
        const dom = [...document.querySelectorAll('#analyst-advice-list .analyst-advice-card')]
          .find(item => item.querySelector('[data-advisor-open]')?.dataset.advisorOpen === id);
        return {
          inQueue: !!card,
          returning: card?.returning === true,
          cause: card?.returnCause || '',
          domLabel: dom ? dom.querySelector('header span:last-child')?.textContent || '' : '',
          unique: new Set(pending.map(item => item.id)).size === pending.length,
        };
      }, dismissPick.id);
      check(returningCheck.inQueue && returningCheck.returning && returningCheck.cause.length > 4
        && returningCheck.domLabel.includes('VUELVE') && returningCheck.unique,
      `T3: el regreso no entra marcado con causa o se duplica en cola (${JSON.stringify(returningCheck)})`);

      /* — Control de save legado: snapshot sin analystCardState —
         las pendientes se vacían en la copia inyectada para que
         advisorUnseen mida solo el bloqueo heredado, no la cola viva. */
      const legacy = await frame.evaluate(id => {
        const active = PCFPRO.state.activeSlot;
        const snap = PCFPRO.snapshot();
        delete snap.boardSlots[active].analystCardState;
        snap.boardSlots[active].analystPending = {};
        if (!snap.boardSlots[active].analystSeen.includes(id)) snap.boardSlots[active].analystSeen.push(id);
        snap.boardSlots[active].analystSeen.push('tema:legado:sintetica');
        PCFPRO.applyManagerSeed();
        return {
          entry: PCFPRO.advisorCardStates()[id] || null,
          synthetic: PCFPRO.advisorCardStates()['tema:legado:sintetica'] || null,
          unseen: PCFPRO.advisorUnseen('roles'),
          id,
          alive: !!PCFPRO.state.players.length,
        };
      }, dismissPick.id);
      check(legacy.alive && legacy.entry?.state === 'descartada' && legacy.entry?.legacy === true
        && legacy.synthetic?.state === 'descartada' && legacy.synthetic?.legacy === true,
      `T3: la migración de save legado no importa como descartada heredada (${JSON.stringify({ entry: legacy.entry, synthetic: legacy.synthetic })})`);
      check(!legacy.unseen.includes(dismissPick.id),
        'T3: el bloqueo heredado legado debe ser permanente aunque el contexto cambie');
      if (surgeryB) await t3Restore(dismissPick.playerId, surgeryB.original);
    }
    if (await frame.evaluate(() => document.getElementById('modal-analyst')?.classList.contains('open'))) {
      await t3CloseModal();
    }
  } catch (error) {
    fails.push(`T3 harness: ${error.message}`);
    try {
      if (await frame.evaluate(() => document.getElementById('modal-analyst')?.classList.contains('open'))) {
        await t3CloseModal();
      }
    } catch { /* cierre best-effort: el fallo primario ya quedó registrado */ }
  }
  await frame.evaluate(level => { PCFPRO.state.assistant.level = level; }, t3Level);

  /* T4 — Puntuación explicable de propuestas (docs/TACTICA-PUNTUACION.md §9):
     la cola entra ordenada por el desglose estampado (total desc, id asc),
     la fila «Cómo la puntúo» nombra los criterios de mayor contribución,
     ninguna inviable supera a una viable (capa regeneración + suelo duro),
     la superficie de diagnóstico es determinista y la primera tanda no
     está dominada por un único mecanismo. */
  const t4Context = await frame.evaluate(() => {
    const original = {
      level: PCFPRO.state.assistant?.level ?? 0,
      spec: PCFPRO.state.assistant?.specialtyId || '',
    };
    PCFPRO.state.assistant.level = 5;
    PCFPRO.state.assistant.specialtyId = 'estratega';
    return original;
  });
  try {
    /* Las secciones anteriores del recorrido dejan chips de filtro
       activos en jugadas («Centro y remate»): con una preferencia
       explícita del míster la homogeneidad de la tanda es legítima —
       el filtro manda sobre la variedad (T4 §5). La medición honesta
       de diversidad se hace con la preferencia limpia: cirugía de
       reseed (mismo patrón que el control legado de T3) que vacía las
       colas y los chips sin tocar nada más del contexto. */
    await frame.evaluate(() => {
      const snap = PCFPRO.snapshot();
      const active = snap.activeSlot;
      snap.boardSlots[active].analystQuery = {};
      snap.boardSlots[active].analystPending = {};
      PCFPRO.applyManagerSeed();
    });
    await frame.locator('#assistant-card').click();
    await frame.waitForFunction(() => document.querySelector('#modal-analyst')?.classList.contains('open'));
    /* El reseed repuebla la pizarra desde slot.arrows (la jugada
       persistida vuelve): con exclusividad hay que vaciarla antes de
       abrir Jugadas o la tanda llegará sin secuencias. */
    await frame.evaluate(() => document.getElementById('btn-clear-steps-only')?.click());
    await selectAdvisorTopic(frame, 'jugadas');
    await frame.waitForTimeout(300);

    /* 1. Orden explicable: desglose completo estampado, total consistente
       con los pesos vivos, monotonía (total desc, id asc) par a par. */
    const t4order = await frame.evaluate(() => {
      const spec = PCFPRO.advisorScoreSpec();
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const items = board?.analystPending?.jugadas || [];
      const weighted = score => spec.order.reduce((acc, key) => acc + (score[key] || 0) * spec.weights[key], 0);
      return {
        count: items.length,
        rows: items.map(item => ({
          id: item.id,
          total: item.score?.total,
          hasAll: !!(item.score && spec.order.every(key => typeof item.score[key] === 'number')),
          sumOk: !!(item.score && weighted(item.score) === item.score.total),
          viable: item.score?.viable,
          parts: spec.order.map(key => item.score?.[key]),
          mechanism: `${item.action?.intent || item.action?.kind}:${item.action?.lane ?? 'x'}`,
        })),
      };
    });
    check(t4order.count >= 4 && t4order.rows.every(row => row.hasAll && row.sumOk && row.viable === true),
      `T4: la tanda no lleva el desglose completo y consistente (${JSON.stringify(t4order.rows.slice(0, 3))})`);
    let orderedPairwise = true;
    for (let i = 0; i + 1 < t4order.rows.length; i++) {
      const a = t4order.rows[i], b = t4order.rows[i + 1];
      if (!(a.total > b.total || (a.total === b.total && a.id < b.id))) orderedPairwise = false;
    }
    check(orderedPairwise,
      `T4: la tanda no está ordenada por (total desc, id asc) (${JSON.stringify(t4order.rows.map(row => [row.total, row.id.slice(0, 40)]))})`);
    check(t4order.rows.length >= 2 && t4order.rows[0].parts.some((value, index) => value !== t4order.rows[1].parts[index]),
      `T4: las dos primeras pendientes no se distinguen por el desglose (${JSON.stringify(t4order.rows.slice(0, 2).map(row => row.parts))})`);

    /* 5. Diversidad de mecanismos en la primera tanda: variedad real de
       intents/carril, no un único mecanismo repetido con otro jugador. */
    const distinctMechs = new Set(t4order.rows.map(row => row.mechanism));
    check(t4order.count < 5 || distinctMechs.size >= 3,
      `T4: la primera tanda está dominada por un mecanismo repetido (${JSON.stringify([...distinctMechs])} en ${t4order.count})`);

    /* 2. Fila visible: «Cómo la puntúo» en texto prefijado, sin números,
       nombrando exactamente los criterios de mayor contribución del
       desglose estampado — recomputado con la spec viva del motor. */
    const t4detail = await frame.evaluate(() => {
      const spec = PCFPRO.advisorScoreSpec();
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const first = (board?.analystPending?.jugadas || [])[0];
      if (!first) return { missing: true };
      /* El detalle muestra el título PRESENTADO en la tarjeta (los temas
         básicos simplifican el título interno del catálogo), no el crudo. */
      const cardTitle = document.querySelector(`#analyst-advice-list [data-advisor-open="${first.id}"]`)
        ?.closest('.analyst-advice-card')?.querySelector('h3')?.textContent || '';
      document.querySelector(`#analyst-advice-list [data-advisor-open="${first.id}"]`)?.click();
      const selectedTitle = document.querySelector('#analyst-detail .analyst-detail-head h3')?.textContent || '';
      const explained = [...document.querySelectorAll('#analyst-chat-log .analyst-message')]
        .some(message => message.querySelector('.analyst-message-meta')?.textContent === 'PROPUESTA EXPLICADA');
      const row = [...document.querySelectorAll('#analyst-detail .analyst-detail-row')]
        .find(item => item.querySelector('b')?.textContent === 'Cómo la puntúo');
      const shown = row?.querySelector('span')?.textContent || '';
      const contributions = spec.order.map((key, order) => ({
        key, order,
        contribution: ((first.score[key] || 0) - 1) * spec.weights[key],
        value: first.score[key] || 0,
      })).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution) || a.order - b.order);
      const expected = contributions.slice(0, 3).map(item => spec.labels[item.key][item.value]).join(' · ');
      return {
        shown, expected, segments: shown.split(' · ').filter(Boolean).length,
        hasDigits: /\d/.test(shown), selectedTitle, expectedTitle: cardTitle, explained
      };
    });
    check(!t4detail.missing && t4detail.shown.length > 8 && t4detail.segments >= 2 && !t4detail.hasDigits
      && t4detail.selectedTitle === t4detail.expectedTitle && t4detail.explained
      && t4detail.shown === t4detail.expected,
    `T4: «Ver detalle» no abre ni explica la propuesta (${JSON.stringify(t4detail)})`);
    await frame.locator('#analyst-detail button').filter({ hasText: 'Volver a propuestas' }).click();
    const returnedToProposals = await frame.evaluate(() => {
      const list = document.getElementById('analyst-advice-list');
      const results = document.querySelector('.analyst-results');
      return {
        visible: !!list && getComputedStyle(list).display !== 'none',
        selection: !!results?.classList.contains('has-selection'),
        cards: list?.querySelectorAll('.analyst-advice-card').length || 0
      };
    });
    check(returnedToProposals.visible && !returnedToProposals.selection && returnedToProposals.cards > 0,
      `«Volver a propuestas» no restaura la lista (${JSON.stringify(returnedToProposals)})`);

    /* 3. Brazo incompatible: cirugía que saca del once a un participante
       de la primera tarjeta de secuencia. Capa 1: la combinación exacta
       no se regenera en el catálogo. Capa 2: la tarjeta revalidada queda
       no viable con el suelo duro por debajo de cualquier viable. */
    const t4arm = await frame.evaluate(() => {
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const first = (board?.analystPending?.jugadas || []).find(item => item.action?.kind === 'sequence'
        && Array.isArray(item.action.mentionedIds) && item.action.mentionedIds.length);
      if (!first) return { missing: true };
      const participant = first.action.mentionedIds[0];
      return {
        id: first.id,
        participant,
        cardCopy: JSON.parse(JSON.stringify({ ...first, score: undefined })),
      };
    });
    if (t4arm && !t4arm.missing) {
      const t4invalid = await frame.evaluate(({ participant, cardCopy, id }) => {
        const player = PCFPRO.state.players.find(item => item.id === participant);
        if (!player) return { missingPlayer: true };
        const benchBefore = player.bench;
        try {
          player.bench = true;
          const catalog = PCFPRO.advisorAudit('jugadas').ids;
          const gone = !catalog.includes(id);
          const rescored = PCFPRO.advisorScoreCard(cardCopy);
          const viableTotals = catalog.slice(0, 60).map(cardId => PCFPRO.advisorScore(cardId))
            .filter(score => score && score.viable).map(score => score.total);
          const minViable = viableTotals.length ? Math.min(...viableTotals) : null;
          return {
            gone, rescoredTotal: rescored?.total, rescoredViable: rescored?.viable,
            minViable, viableCount: viableTotals.length,
          };
        } finally {
          player.bench = benchBefore;
        }
      }, { participant: t4arm.participant, cardCopy: t4arm.cardCopy, id: t4arm.id });
      check(t4invalid.gone === true,
        `T4: la combinación con participante fuera del once sigue regenerándose (${JSON.stringify(t4invalid)})`);
      check(t4invalid.rescoredViable === false && t4invalid.minViable != null
        && t4invalid.rescoredTotal < t4invalid.minViable && t4invalid.rescoredTotal < 0,
      `T4: la inviable supera a alguna compatible tras el suelo duro (${JSON.stringify(t4invalid)})`);
    } else {
      check(false, 'T4: no hay tarjeta de secuencia en la tanda para el brazo incompatible');
    }

    /* 4. Determinismo: mismo contexto, mismo desglose bit a bit; la cola
       no cambia de orden al rerenderizar en el mismo contexto. */
    const t4determinism = await frame.evaluate(() => {
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const first = (board?.analystPending?.jugadas || [])[0];
      if (!first) return { missing: true };
      const a = PCFPRO.advisorScore(first.id);
      const b = PCFPRO.advisorScore(first.id);
      return {
        sameScore: JSON.stringify(a) === JSON.stringify(b),
        live: a,
      };
    });
    check(!t4determinism.missing && t4determinism.sameScore,
      `T4: la puntuación no es determinista en el mismo contexto (${JSON.stringify(t4determinism)})`);

    /* rerender real por tema de ida y vuelta: el orden de la cola vivo no
       se reordena solo (solo entra si falta capacidad y por el final). */
    const t4idsBefore = await frame.evaluate(() =>
      (PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.analystPending?.jugadas || []).map(item => item.id));
    await selectAdvisorTopic(frame, 'ataque');
    await frame.waitForTimeout(150);
    await selectAdvisorTopic(frame, 'jugadas');
    await frame.waitForTimeout(250);
    const t4idsAfter = await frame.evaluate(() =>
      (PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot]?.analystPending?.jugadas || []).map(item => item.id));
    check(JSON.stringify(t4idsBefore) === JSON.stringify(t4idsAfter),
      `T4: la cola viva cambió de orden al rerenderizar en el mismo contexto (${JSON.stringify({ before: t4idsBefore, after: t4idsAfter })})`);

    if (await frame.evaluate(() => document.getElementById('modal-analyst')?.classList.contains('open'))) {
      await frame.locator('[data-close="modal-analyst"]').first().click();
      await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
    }
  } catch (error) {
    fails.push(`T4 harness: ${error.message}`);
    try {
      if (await frame.evaluate(() => document.getElementById('modal-analyst')?.classList.contains('open'))) {
        await frame.locator('[data-close="modal-analyst"]').first().click();
        await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
      }
    } catch { /* cierre best-effort: el fallo primario ya quedó registrado */ }
  }
  await frame.evaluate(({ level, spec }) => {
    PCFPRO.state.assistant.level = level;
    PCFPRO.state.assistant.specialtyId = spec;
  }, t4Context);

  /* T6 — Alternativas conservadora/equilibrada/agresiva
     (docs/TACTICA-ALTERNATIVAS.md, spec §07.9): el marco de intensidad
     existe solo donde el gradiente es real en el motor (presión, duty),
     las variantes se comparan con el vocabulario explicable de T4, se
     aplican de verdad por la vía de la propuesta, y no se fabrican tres
     cuando solo hay una opción sensata (controles negativos de
     secuencias y de duty sin alternativa). */
  const t6Context = await frame.evaluate(() => {
    const original = {
      level: PCFPRO.state.assistant?.level ?? 0,
      spec: PCFPRO.state.assistant?.specialtyId || '',
    };
    PCFPRO.state.assistant.level = 5;
    PCFPRO.state.assistant.specialtyId = 'estratega';
    /* Contexto fijado por cirugía de reseed (patrón documentado de T3-T5):
       bloque Medio Compacto, línea 50%, intensidad 2 — así la forma Medio
       queda no-op y la escalera canónica tiene contenido verificable. */
    const snap = PCFPRO.snapshot();
    const active = snap.activeSlot;
    snap.boardSlots[active].teamBlock = 'Medio Compacto';
    snap.boardSlots[active].teamPressInt = 2;
    if (snap.slots && snap.slots[active]) snap.slots[active].pressureLineX = 0.5;
    snap.boardSlots[active].analystQuery = {};
    snap.boardSlots[active].analystPending = {};
    snap.boardSlots[active].analystCardState = {};
    snap.boardSlots[active].analystSeen = [];
    PCFPRO.applyManagerSeed();
    return original;
  });
  try {
    await frame.locator('#assistant-card').click();
    await frame.waitForFunction(() => document.querySelector('#modal-analyst')?.classList.contains('open'));
    await selectAdvisorTopic(frame, 'defensa');
    await frame.waitForTimeout(300);

    /* 1. Lógica de la escalera estructural: la tarjeta de forma Bloque
       Bajo ofrece exactamente dos filas (la propuesta conservadora y la
       variante agresiva — la equilibrada ya es el ajuste actual y no se
       fabrica como alternativa vacía). */
    const t6shape = await frame.evaluate(() => {
      const audit = PCFPRO.advisorAudit('defensa');
      const lowId = 'defensa:shape:Bloque Bajo:34';
      const highId = 'defensa:shape:Presión Alta:68';
      const samePoint = (a, cur) => a && cur && a.block === cur.block
        && Math.abs((a.height || 50) - cur.pressHeight) < 8
        && (a.intensity || 2) === cur.intensity;
      const read = id => {
        const alts = PCFPRO.advisorAlternatives(id);
        return alts ? {
          axis: alts.axis,
          rows: alts.rows.map(row => ({
            stance: row.stance, own: row.own, main: row.main, compare: row.compare,
            aggression: row.aggression,
            noop: samePoint(row.action, audit.context),
            action: { block: row.action.block, height: row.action.height, intensity: row.action.intensity },
          })),
        } : null;
      };
      return {
        context: audit.context,
        hasLow: audit.ids.includes(lowId),
        hasHigh: audit.ids.includes(highId),
        low: read(lowId),
        high: read(highId),
      };
    });
    const t6compareRe = /^Coste físico (alto|medio|bajo) · Riesgo (alto|medio|bajo)$/;
    const t6stancesOk = rows => rows.every(row => ['Conservadora', 'Equilibrada', 'Más agresiva'].includes(row.stance));
    const t6sortedOk = rows => rows.every((row, index) => index === 0 || rows[index - 1].aggression <= row.aggression);
    check(t6shape.context.block === 'Medio Compacto' && t6shape.context.pressHeight === 50 && t6shape.context.intensity === 2,
      `T6: la cirugía de contexto no fijó el escenario (${JSON.stringify(t6shape.context)})`);
    check(t6shape.hasLow && t6shape.hasHigh,
      `T6: las formas de bloque Bajo/Alta no están en el catálogo de defensa (${JSON.stringify({ low: t6shape.hasLow, high: t6shape.hasHigh })})`);
    check(!!t6shape.low && t6shape.low.axis === 'pressure'
      && t6shape.low.rows.length === 2
      && t6shape.low.rows[0].own === true && t6shape.low.rows[0].stance === 'Conservadora'
      && t6shape.low.rows[1].own === false && t6shape.low.rows[1].stance === 'Más agresiva'
      && t6shape.low.rows[1].action.block === 'Presión Alta'
      && t6shape.low.rows.every(row => !row.noop)
      && t6shape.low.rows.every(row => t6compareRe.test(row.compare))
      && t6shape.low.rows[0].compare !== t6shape.low.rows[1].compare
      && t6stancesOk(t6shape.low.rows) && t6sortedOk(t6shape.low.rows),
    `T6: la escalera del Bloque Bajo no es la esperada (${JSON.stringify(t6shape.low)})`);
    check(!!t6shape.high && t6shape.high.rows.length === 2
      && t6shape.high.rows[0].own === false && t6shape.high.rows[0].stance === 'Conservadora'
      && t6shape.high.rows[1].own === true && t6shape.high.rows[1].stance === 'Más agresiva',
    `T6: la escalera de la Presión Alta no es la esperada (${JSON.stringify(t6shape.high)})`);

    /* 2. La interfaz visible mantiene una sola acción básica; el catálogo
       conserva las alternativas de motor para auditoría, pero no abruma
       el detalle con varias intensidades. */
    const visibleT6Shape = () => frame.evaluate(() => {
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const visibleIds = [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')]
        .map(button => button.dataset.advisorOpen);
      return visibleIds.find(id => (board?.analystPending?.defensa || [])
        .some(item => item.id === id && item.action?.kind === 'pressure')) || null;
    });
    let t6shapeInQueue = await visibleT6Shape();
    for (let attempt = 0; attempt < 6 && !t6shapeInQueue; attempt++) {
      const more = frame.locator('#analyst-more');
      if (!await more.count() || await more.isDisabled()) break;
      await more.click();
      await frame.waitForTimeout(250);
      t6shapeInQueue = await visibleT6Shape();
    }
    check(!!t6shapeInQueue, 'T6: ninguna forma de bloque llegó a la cola de defensa');
    let t6dom = { missing: true };
    if (t6shapeInQueue) {
      t6dom = await frame.evaluate(id => {
        document.querySelector(`#analyst-advice-list [data-advisor-open="${id}"]`)?.click();
        const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
        const card = (board?.analystPending?.defensa || []).find(item => item.id === id);
        return {
          missing: !card,
          action: card?.action?.kind || '',
          detail: document.getElementById('analyst-detail')?.textContent || '',
          apply: document.querySelector('#analyst-detail [data-advisor-apply]')?.textContent || '',
          hasAdvancedOptions: !!document.querySelector('#analyst-detail .analyst-alts'),
          alternativesStillMeasured: (PCFPRO.advisorAlternatives(id) || { rows: [] }).rows.length > 0,
        };
      }, t6shapeInQueue);
      check(!t6dom.missing && t6dom.action === 'pressure'
        && t6dom.apply === 'Aplicar cambio' && !t6dom.hasAdvancedOptions
        && t6dom.alternativesStillMeasured,
      `T6: la pantalla básica expone demasiadas acciones o pierde el modelo (${JSON.stringify(t6dom)})`);
    }

    /* 4. Control negativo de secuencias: ni la superficie devuelve filas
       ni el detalle fabrica el bloque — las secuencias son patrones
       aditivos sin eje de intensidad excluyente (spec §07.8/§07.9).
       Con la exclusividad, medir sobre pizarra vacía: si no, el tema
       jugadas no muestra propuestas de secuencia en cola. */
    await frame.evaluate(() => document.getElementById('btn-clear-steps-only')?.click());
    await selectAdvisorTopic(frame, 'jugadas');
    await frame.waitForTimeout(300);
    const t6seq = await frame.evaluate(() => {
      const audit = PCFPRO.advisorAudit('jugadas');
      const seqId = audit.detail.find(item => item.kind === 'sequence')?.id || null;
      if (!seqId) return { missing: true };
      const surfaceNull = PCFPRO.advisorAlternatives(seqId) === null;
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      const pending = (board?.analystPending?.jugadas || []).find(item => item.action?.kind === 'sequence');
      let domRows = -1;
      if (pending) {
        document.querySelector(`#analyst-advice-list [data-advisor-open="${pending.id}"]`)?.click();
        domRows = document.querySelectorAll('#analyst-detail .analyst-alts .analyst-alt-row').length;
      }
      return { seqId, surfaceNull, domRows, hadPending: !!pending };
    });
    check(!t6seq.missing && t6seq.surfaceNull === true && t6seq.hadPending && t6seq.domRows === 0,
      `T6: las secuencias fabrican alternativas de intensidad (${JSON.stringify(t6seq)})`);

    /* 5. No forzar tres: la escalera de duty en energía solo ofrece lo
       sensato. Con el jugador cansado en «Subir al Ataque» la propuesta
       conservadora tiene exactamente una alternativa (la equilibrada);
       con el jugador en «Equilibrado» no hay alternativa sensata y el
       marco no existe. */
    const t6duty = await frame.evaluate(() => {
      const xi = PCFPRO.state.players.filter(p => !p.bench && (p.dem === 'MED' || p.dem === 'DEL'));
      const attackers = xi[0], mids = xi[1];
      if (!attackers || !mids) return { missing: true };
      const surgery = [
        { p: attackers, en: attackers.en, duty: attackers.duty },
        { p: mids, en: mids.en, duty: mids.duty },
      ];
      try {
        attackers.en = 65; attackers.duty = 'Subir al Ataque';
        mids.en = 60; mids.duty = 'Equilibrado';
        const readDuty = id => {
          const alts = PCFPRO.advisorAlternatives(id);
          return alts ? alts.rows.map(row => ({ stance: row.stance, own: row.own, main: row.main })) : null;
        };
        return {
          surgery,
          restId: `energia:energy:${attackers.id}:65`,
          restEqId: `energia:energy:${mids.id}:60`,
          audit: PCFPRO.advisorAudit('energia').ids,
          attacking: readDuty(`energia:energy:${attackers.id}:65`),
          balanced: readDuty(`energia:energy:${mids.id}:60`),
        };
      } catch (error) {
        surgery.forEach(({ p, en, duty }) => { p.en = en; p.duty = duty; });
        return { failed: error.message };
      }
    });
    check(Array.isArray(t6duty.audit) && t6duty.audit.includes(t6duty.restId) && t6duty.audit.includes(t6duty.restEqId),
      `T6: las cartas de descanso de la cirugía no están en el catálogo (${JSON.stringify({ rest: t6duty.restId, eq: t6duty.restEqId })})`);
    check(Array.isArray(t6duty.attacking) && t6duty.attacking.length === 2
      && t6duty.attacking[0].own === true && t6duty.attacking[0].stance === 'Conservadora'
      && t6duty.attacking[1].own === false && t6duty.attacking[1].stance === 'Equilibrada'
      && !t6duty.attacking.some(row => row.stance === 'Más agresiva'),
    `T6: el descanso desde «Subir al Ataque» no ofrece exactamente la alternativa equilibrada (${JSON.stringify(t6duty.attacking)})`);
    check(t6duty.balanced === null,
      `T6: el descanso desde «Equilibrado» fabrica alternativas sin sentido (${JSON.stringify(t6duty.balanced)})`);
    /* restaurar la cirugía física sobre el estado vivo */
    await frame.evaluate(data => {
      data.forEach(({ id, en, duty }) => {
        const player = PCFPRO.state.players.find(item => item.id === id);
        if (player) { player.en = en; player.duty = duty; }
      });
    }, (t6duty.surgery || []).map(({ p, en, duty }) => ({ id: p.id, en, duty })));

    /* 6. Los chips decorativos «¿Cómo lo resolvemos?» ya no existen en
       diagnóstico: su consumidor real es el marco por propuesta. */
    await selectAdvisorTopic(frame, 'diagnostico');
    await frame.waitForTimeout(250);
    const t6chips = await frame.evaluate(() =>
      [...document.querySelectorAll('#analyst-options .analyst-option-chip')].map(chip => chip.textContent));
    check(!t6chips.some(text => ['Cambio mínimo', 'Más agresivo'].includes(text)),
      `T6: los chips decorativos min/eq/max siguen en diagnóstico (${JSON.stringify(t6chips)})`);
    const contextOverflow = await frame.evaluate(() => {
      const context = document.getElementById('analyst-context');
      return context ? context.scrollWidth > context.clientWidth : true;
    });
    check(!contextOverflow, 'El contexto del asesor vuelve a necesitar scroll horizontal');

    const outOfZoneSetup = await frame.evaluate(() => {
      const player = PCFPRO.state.players.find(item => item.dem === 'MED' && item.naturalZone)
        || PCFPRO.state.players.find(item => item.dem !== 'POR' && item.naturalZone);
      if (!player) return null;
      player.offX = 94;
      player.offY = 92;
      return {
        id: player.id,
        name: player.name,
        role: player.role,
        primaryPosition: player.primaryPosition,
        primaryFine: player.primaryFine
      };
    });
    await selectAdvisorTopic(frame, 'diagnostico');
    const affinityCardId = outOfZoneSetup && await frame.evaluate(id => {
      const board = PCFPRO.snapshot().boardSlots[PCFPRO.state.activeSlot];
      return (board?.analystPending?.diagnostico || []).find(item =>
        item.action?.kind === 'position' && Number(item.action.playerId) === Number(id))?.id || null;
    }, outOfZoneSetup.id);
    let affinityCard = affinityCardId
      ? frame.locator(`#analyst-advice-list [data-advisor-open="${affinityCardId}"]`).first()
      : frame.locator('#analyst-advice-list [data-advisor-open]').filter({ hasText: 'Acercar a' }).first();
    for (let attempt = 0; attempt < 8 && await affinityCard.count() === 0; attempt++) {
      const more = frame.locator('#analyst-more');
      if (!await more.isEnabled()) break;
      await more.click();
      await frame.waitForTimeout(80);
    }
    const affinityAvailable = !!outOfZoneSetup && !!affinityCardId && await affinityCard.count() > 0;
    if (affinityAvailable) await affinityCard.click();
    const affinityDetail = await frame.evaluate(() => ({
      title: document.querySelector('#analyst-detail .analyst-detail-head h3')?.textContent || '',
      panelSelectorRemoved: !document.getElementById('sel-player-occupation'),
      action: document.querySelector('#analyst-detail [data-advisor-apply]')?.textContent || '',
      detailOpen: !!document.querySelector('#analyst-detail [data-advisor-apply]'),
      positionVisual: (() => {
        const svg = document.querySelector('#analyst-detail [data-position-visual]');
        return {
          playerId: Number(svg?.getAttribute('data-position-visual')) || null,
          role: svg?.getAttribute('role') || '',
          label: svg?.getAttribute('aria-label') || '',
          guide: !!svg?.querySelector('.amp-position-guide'),
          current: !!svg?.querySelector('.amp-position-current'),
          target: !!svg?.querySelector('.amp-position-target'),
          distance: svg?.querySelector('.amp-position-label')?.textContent || '',
          legend: document.querySelector('#analyst-detail .analyst-position-legend')?.innerText || ''
        };
      })()
    }));
    check(affinityAvailable && affinityDetail.panelSelectorRemoved
      && affinityDetail.action.includes('Acercar a su zona')
      && affinityDetail.positionVisual.playerId === Number(outOfZoneSetup.id)
      && affinityDetail.positionVisual.role === 'img'
      && affinityDetail.positionVisual.guide && affinityDetail.positionVisual.current
      && affinityDetail.positionVisual.target && affinityDetail.positionVisual.distance.includes('DISTANCIA')
      && affinityDetail.positionVisual.legend.includes('Zona natural'),
    `La ficha no separa demarcación/rol o falta la vista de distancia (${JSON.stringify({ outOfZoneSetup, affinityDetail })})`);
    if (affinityAvailable) {
      await page.screenshot({ path: `${outDir}/tacpro-analista-demarcacion-detalle.png` });
    }
    if (affinityAvailable) {
      const distanceBefore = await frame.evaluate(id => {
        const player = PCFPRO.state.players.find(item => Number(item.id) === Number(id));
        const dutyOffset = player.duty === 'Subir al Ataque' ? 5 : player.duty === 'Quedarse Atrás' ? -5 : 0;
        const widthOffset = (Number(PCFPRO.snapshot().boardSlots?.[PCFPRO.state.activeSlot || 0]?.teamWidth) || 2) - 2;
        const offX = Math.max(5, Math.min(94, player.offX + dutyOffset));
        const offY = Math.max(8, Math.min(92, player.offY + widthOffset * (player.y < 50 ? -4 : player.y > 50 ? 4 : 0)));
        return Math.hypot(player.naturalZone.x * 100 - offX, (player.naturalZone.y * 100 - offY) * .72);
      }, outOfZoneSetup.id);
      await frame.locator('#analyst-detail [data-advisor-apply]').click();
      const distanceAfter = await frame.evaluate(id => {
        const player = PCFPRO.state.players.find(item => Number(item.id) === Number(id));
        const dutyOffset = player.duty === 'Subir al Ataque' ? 5 : player.duty === 'Quedarse Atrás' ? -5 : 0;
        const widthOffset = (Number(PCFPRO.snapshot().boardSlots?.[PCFPRO.state.activeSlot || 0]?.teamWidth) || 2) - 2;
        const offX = Math.max(5, Math.min(94, player.offX + dutyOffset));
        const offY = Math.max(8, Math.min(92, player.offY + widthOffset * (player.y < 50 ? -4 : player.y > 50 ? 4 : 0)));
        return {
          distance: Math.hypot(player.naturalZone.x * 100 - offX, (player.naturalZone.y * 100 - offY) * .72),
          offX: player.offX, offY: player.offY, naturalZone: player.naturalZone
        };
      }, outOfZoneSetup.id);
      check(distanceAfter.distance < distanceBefore,
        `La acción de zona no acerca al jugador (${distanceBefore} -> ${JSON.stringify(distanceAfter)})`);
    }

    if (await frame.evaluate(() => document.getElementById('modal-analyst')?.classList.contains('open'))) {
      await frame.locator('[data-close="modal-analyst"]').first().click();
      await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
    }

    await frame.locator('#btn-position-training').click();
    const positionFormReady = await frame.evaluate(() =>
      !!document.querySelector('#modal-training.open')
      && document.querySelectorAll('#training-roster .training-row').length > 11
      && document.querySelectorAll('#training-map .amp-hit').length >= 13
      && !!document.querySelector('#training-assign'));
    check(positionFormReady, 'El acceso directo no muestra la plantilla completa y las demarcaciones finas');
    if (positionFormReady) {
      const trainingChoice = await frame.evaluate(() => {
        const players = PCFPRO.state.positionPlayers || [];
        const codes = [...document.querySelectorAll('#training-map .amp-hit')].map(dot => dot.dataset.code);
        for (const player of players) {
          if (player.dem === 'POR' || player.posGroup === 'GK') continue;
          const status = PCFPRO.positionTrainingOf?.(player.id);
          const currentFine = status?.primaryFine || player.primaryFine;
          const target = codes.find(code => code !== currentFine);
          if (target) return { playerId: Number(player.id), target, currentFine };
        }
        return null;
      });
      if (trainingChoice) {
        await frame.locator(`.training-row[data-player="${trainingChoice.playerId}"]`).click();
        await frame.locator(`#training-map .amp-hit[data-code="${trainingChoice.target}"]`).click();
      }
      await frame.locator('#training-assign').click();
      const positionTrainingState = await frame.evaluate(({ playerId, target }) => {
        const status = PCFPRO.positionTrainingOf && PCFPRO.positionTrainingOf(playerId);
        return { playerId, target, status };
      }, trainingChoice || {});
      check(!!trainingChoice && positionTrainingState.status?.target === positionTrainingState.target
        && Number(positionTrainingState.status?.progress) === 0
        && !positionTrainingState.status?.completed,
      `La asignación no inicia entrenamiento persistente (${JSON.stringify(positionTrainingState)})`);
    }
    await frame.locator('#modal-training .modal-close, #modal-training [data-close="modal-training"]').first().click();
    await frame.waitForFunction(() => !document.querySelector('#modal-training.open'), null, { timeout: 8000 });
    await frame.locator('#assistant-card').click();
    await frame.waitForFunction(() => document.getElementById('modal-analyst')?.classList.contains('open'), null, { timeout: 8000 });
    await selectAdvisorTopic(frame, 'planes');
    const planOverview = await frame.evaluate(() => ({
      question: document.getElementById('analyst-question')?.textContent || '',
      cards: [...document.querySelectorAll('#analyst-advice-list .analyst-advice-card')].map(card => ({
        id: card.querySelector('[data-advisor-open]')?.dataset.advisorOpen || '',
        title: card.querySelector('h3')?.textContent || '',
        text: card.textContent || ''
      })),
      active: PCFPRO.state.activeSlot
    }));
    const targetPlan = (planOverview.active + 1) % 3;
    const targetName = ['A', 'B', 'C'][targetPlan];
    const planCard = frame.locator('#analyst-advice-list .analyst-advice-card').filter({ hasText: `Usar Plan ${targetName}` }).first();
    const planExplanation = planOverview.question.includes('A, B y C guardan tácticas distintas')
      && planOverview.cards.length === 3
      && planOverview.cards.some(card => card.title.includes(`Plan ${['A', 'B', 'C'][planOverview.active]}`)
        && card.title.includes('activo'));
    if (await planCard.count()) {
      await planCard.locator('[data-advisor-open]').click();
      const detailText = await frame.locator('#analyst-detail').innerText();
      const applyLabel = await frame.locator('#analyst-detail [data-advisor-apply]').textContent();
      await frame.locator('#analyst-detail [data-advisor-apply]').click();
      const activeAfterPlan = await frame.evaluate(() => ({
        index: PCFPRO.state.activeSlot,
        selectedButton: [...document.querySelectorAll('[data-manager-plan]')]
          .find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.managerPlan,
        chat: document.getElementById('analyst-chat-log')?.innerText || '',
        persistedSlot: parent.PCF.league.state.tactics.pro.activeSlot,
        dirty: parent.PCF.league.unsavedProgress(),
      }));
      /* Multihueco: activar un plan vuelca a S pero NO graba — es
         progreso sin grabar (dirty) hasta «Grabar liga». */
      check(activeAfterPlan.index === targetPlan && Number(activeAfterPlan.selectedButton) === targetPlan
        && activeAfterPlan.persistedSlot === targetPlan && activeAfterPlan.dirty === true
        && activeAfterPlan.chat.includes(`Plan ${targetName} activado`)
        && /tácticas guardadas/.test(detailText)
        && applyLabel === `Usar Plan ${targetName}`,
      `No se entiende o activa el Plan ${targetName} (${JSON.stringify({ detailText, applyLabel, activeAfterPlan })})`);
      await frame.locator('[data-close="modal-analyst"]').first().click();
      await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
      await frame.locator(`[data-manager-plan="${planOverview.active}"]`).click();
      const manualPlanSelection = await frame.evaluate(() => ({
        active: PCFPRO.state.activeSlot,
        selected: [...document.querySelectorAll('[data-manager-plan]')]
          .find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.managerPlan,
        persisted: parent.PCF.league.state.tactics.pro.activeSlot,
      }));
      check(manualPlanSelection.active === planOverview.active
        && Number(manualPlanSelection.selected) === planOverview.active
        && manualPlanSelection.persisted === planOverview.active,
      `Los botones Plan A/B/C no cambian el plan de uso (${JSON.stringify(manualPlanSelection)})`);
    } else {
      check(false, `No aparece el Plan ${targetName} para cambiar`);
    }
    check(planExplanation && !/próximo rival/i.test(planOverview.question + planOverview.cards.map(card => card.text).join(' ')),
      `Planes A/B/C no se explican de forma sencilla (${JSON.stringify(planOverview)})`);
    await frame.evaluate(active => PCFPRO.switchPlan(active), planOverview.active);

    if (await frame.evaluate(() => document.getElementById('modal-analyst')?.classList.contains('open'))) {
      await frame.locator('[data-close="modal-analyst"]').first().click();
      await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
    }
  } catch (error) {
    fails.push(`T6 harness: ${error.message}`);
    try {
      if (await frame.evaluate(() => document.getElementById('modal-analyst')?.classList.contains('open'))) {
        await frame.locator('[data-close="modal-analyst"]').first().click();
        await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
      }
    } catch { /* cierre best-effort: el fallo primario ya quedó registrado */ }
  }
  await frame.evaluate(({ level, spec }) => {
    PCFPRO.state.assistant.level = level;
    PCFPRO.state.assistant.specialtyId = spec;
  }, t6Context);

  /* Pantalla del manager fija 1440×900: el tablero nunca crea scroll global. */
  const metrics1920 = await frame.evaluate(() => ({
    doc: (v => v.scrollHeight - v.clientHeight)(document.querySelector('.tac-v2')),
    body: (v => v.scrollHeight - v.clientHeight)(document.querySelector('.app-shell')),
  }));
  check(metrics1920.doc <= 1 && metrics1920.body <= 1,
    `scroll del tablero a 1920x1080: ${JSON.stringify(metrics1920)}`);
  await page.screenshot({ path: `${outDir}/tacpro-manager-regreso-1920x1080.png` });
  await page.setViewportSize({ width: 1024, height: 485 });
  await page.waitForTimeout(450);
  await frame.evaluate(() => {
    const snapshot = PCFPRO.snapshot();
    const board = snapshot.boardSlots[snapshot.activeSlot];
    board.analystQuery = { ...(board.analystQuery || {}), diagnostico: {} };
    board.analystPending = { ...(board.analystPending || {}), diagnostico: [] };
    PCFPRO.applyManagerSeed();
  });
  const compactTopbar = await frame.evaluate(() => {
    const bar = document.querySelector('.top-bar');
    return bar ? { client: bar.clientWidth, scroll: bar.scrollWidth } : null;
  });
  check(compactTopbar && compactTopbar.scroll <= compactTopbar.client + 1,
    `cabecera compacta con desbordamiento horizontal (${JSON.stringify(compactTopbar)})`);
  await frame.locator('#assistant-card').click();
  await frame.waitForFunction(() => {
    const modal = document.getElementById('modal-analyst');
    return modal?.classList.contains('open') && !modal.classList.contains('is-entering');
  });
  const compactAnalystModal = await frame.evaluate(() => {
    const modal = document.getElementById('analyst-dialog');
    const rect = modal.getBoundingClientRect();
    return {
      open: document.getElementById('modal-analyst').classList.contains('open'),
      rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
      viewport: { width: parent.document.documentElement.clientWidth, height: parent.document.documentElement.clientHeight },
      scroll: (v => v.scrollHeight - v.clientHeight)(document.querySelector('.tac-v2')),
    };
  });
  check(compactAnalystModal.open && compactAnalystModal.rect.left >= 0
    && compactAnalystModal.rect.top >= 0
    && compactAnalystModal.rect.right <= compactAnalystModal.viewport.width + 1
    && compactAnalystModal.rect.bottom <= compactAnalystModal.viewport.height + 1
    && compactAnalystModal.scroll <= 1,
  `analista: modal compacto centrado/sin scroll (${JSON.stringify(compactAnalystModal)})`);
  await selectAdvisorTopic(frame, 'esquemas');
  const compactProposalList = await frame.evaluate(() => {
    const results = document.querySelector('.analyst-results');
    const list = document.getElementById('analyst-advice-list');
    const detail = document.getElementById('analyst-detail');
    return {
      rows: list?.querySelectorAll('.analyst-advice-card').length || 0,
      resultsHeight: results?.clientHeight || 0,
      listHeight: list?.clientHeight || 0,
      detailDisplay: detail ? getComputedStyle(detail).display : 'missing',
      horizontalOverflow: !!results && results.scrollWidth > results.clientWidth + 1
    };
  });
  check(compactProposalList.rows > 0
    && compactProposalList.listHeight >= compactProposalList.resultsHeight - 2
    && compactProposalList.detailDisplay === 'none'
    && !compactProposalList.horizontalOverflow,
  `analista compacto: la lista no aprovecha el panel (${JSON.stringify(compactProposalList)})`);
  const compactCard = frame.locator('#analyst-advice-list [data-advisor-open]').first();
  if (await compactCard.count()) await compactCard.click();
  const compactDetail = await frame.evaluate(() => {
    const results = document.querySelector('.analyst-results');
    const list = document.getElementById('analyst-advice-list');
    const detail = document.getElementById('analyst-detail');
    const back = detail?.querySelector('[data-advisor-back]');
    return {
      selected: !!results?.classList.contains('has-selection'),
      listDisplay: list ? getComputedStyle(list).display : 'missing',
      detailHeight: detail?.clientHeight || 0,
      resultsHeight: results?.clientHeight || 0,
      backPosition: back ? getComputedStyle(back).position : 'missing',
      backVisible: !!back && back.getBoundingClientRect().height > 0
    };
  });
  check(compactDetail.selected && compactDetail.listDisplay === 'none'
    && compactDetail.detailHeight >= compactDetail.resultsHeight - 2
    && compactDetail.backPosition === 'sticky' && compactDetail.backVisible,
  `analista compacto: el detalle no tiene salida visible (${JSON.stringify(compactDetail)})`);
  await page.screenshot({ path: `${outDir}/tacpro-analista-detalle-compacto-1024x485.png` });
  await frame.locator('#analyst-detail [data-advisor-back]').click();
  const compactReturned = await frame.evaluate(() => {
    const results = document.querySelector('.analyst-results');
    const list = document.getElementById('analyst-advice-list');
    const detail = document.getElementById('analyst-detail');
    return {
      selected: !!results?.classList.contains('has-selection'),
      listDisplay: list ? getComputedStyle(list).display : 'missing',
      detailDisplay: detail ? getComputedStyle(detail).display : 'missing',
      cards: list?.querySelectorAll('.analyst-advice-card').length || 0
    };
  });
  check(!compactReturned.selected && compactReturned.listDisplay !== 'none'
    && compactReturned.detailDisplay === 'none' && compactReturned.cards > 0,
  `analista compacto: no se puede volver a propuestas sin actuar (${JSON.stringify(compactReturned)})`);
  await page.screenshot({ path: `${outDir}/tacpro-analista-reorganizado-1024x485.png` });
  await page.screenshot({ path: `${outDir}/tacpro-analista-modal-1024x485.png` });
  await frame.locator('[data-advisor-topic="diagnostico"]').focus();
  await frame.locator('[data-advisor-topic="diagnostico"]').press('ArrowRight');
  const keyboardTopic = await frame.evaluate(() => ({
    selected: document.querySelector('[data-advisor-topic="ataque"]')?.getAttribute('aria-selected'),
    panelLabel: document.getElementById('analyst-advice-list')?.getAttribute('aria-labelledby'),
  }));
  check(keyboardTopic.selected === 'true' && keyboardTopic.panelLabel === 'advisor-tab-ataque',
    `analista: navegación de temas por teclado/ARIA incorrecta (${JSON.stringify(keyboardTopic)})`);
  await frame.locator('#analyst-dialog').press('Escape');
  await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
  const restoredFocus = await frame.evaluate(() => document.activeElement?.id);
  check(restoredFocus === 'assistant-card', `analista: foco no vuelve a la tarjeta (${restoredFocus})`);
  const metricsSmall = await frame.evaluate(() => ({
    doc: (v => v.scrollHeight - v.clientHeight)(document.querySelector('.tac-v2')),
    body: (v => v.scrollHeight - v.clientHeight)(document.querySelector('.app-shell')),
  }));
  check(metricsSmall.doc <= 1 && metricsSmall.body <= 1,
    `scroll del tablero a 1024x485: ${JSON.stringify(metricsSmall)}`);
  const managerScrollSmall = await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);
  check(managerScrollSmall <= 1, `manager a 1024x485: scroll global ${managerScrollSmall}px`);
  await page.screenshot({ path: `${outDir}/tacpro-manager-1024x485.png` });
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.waitForTimeout(350);
  await frame.locator('#assistant-card').click();
  await frame.waitForFunction(() => {
    const modal = document.getElementById('modal-analyst');
    return modal?.classList.contains('open') && !modal.classList.contains('is-entering');
  });
  await selectAdvisorTopic(frame, 'diagnostico');
  const compact640 = await frame.evaluate(() => {
    const modal = document.getElementById('analyst-dialog');
    const results = document.querySelector('.analyst-results');
    const options = document.getElementById('analyst-options');
    const list = document.getElementById('analyst-advice-list');
    return {
      width: modal?.getBoundingClientRect().width || 0,
      height: modal?.getBoundingClientRect().height || 0,
      cards: list?.querySelectorAll('.analyst-advice-card').length || 0,
      resultsOverflow: !!results && results.scrollWidth > results.clientWidth + 1,
      optionsOverflow: !!options && options.scrollWidth > options.clientWidth + 1,
      optionsScroll: !!options && options.scrollHeight > options.clientHeight + 1,
      pageOverflow: (v => v.scrollWidth > v.clientWidth + 1)(document.querySelector('.tac-v2'))
    };
  });
  check(compact640.width > 0 && compact640.height > 0 && compact640.cards > 0
    && !compact640.resultsOverflow && !compact640.optionsOverflow && !compact640.optionsScroll && !compact640.pageOverflow,
  `asesor 1024x640: layout compacto desbordado o sin propuestas (${JSON.stringify(compact640)})`);
  await page.screenshot({ path: `${outDir}/tacpro-analista-reorganizado-1024x640.png` });

  await page.setViewportSize({ width: 1024, height: 485 });
  await page.waitForTimeout(250);
  await selectAdvisorTopic(frame, 'jugadas');
  const compact485 = await frame.evaluate(() => {
    const host = document.getElementById('analyst-options');
    const box = host?.getBoundingClientRect();
    const chips = [...(host?.querySelectorAll('.analyst-option-chip') || [])];
    return {
      width: box?.width || 0,
      height: box?.height || 0,
      horizontalScroll: (host?.scrollWidth || 0) - (host?.clientWidth || 0),
      verticalScroll: (host?.scrollHeight || 0) - (host?.clientHeight || 0),
      allVisible: !!box && chips.length > 0 && chips.every(chip => {
        const rect = chip.getBoundingClientRect();
        return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1;
      }),
      chipCount: chips.length,
    };
  });
  check(compact485.width > 0 && compact485.height > 0
    && compact485.horizontalScroll <= 1 && compact485.verticalScroll <= 1 && compact485.allVisible,
  `asesor 1024x485: las opciones necesitan scroll o quedan cortadas (${JSON.stringify(compact485)})`);
  await page.screenshot({ path: `${outDir}/tacpro-analista-sin-scroll-1024x485.png` });

  await page.setViewportSize({ width: 1024, height: 546 });
  await page.waitForTimeout(250);
  await selectAdvisorTopic(frame, 'jugadas');
  const compact546 = await frame.evaluate(() => {
    const host = document.getElementById('analyst-options');
    const box = host?.getBoundingClientRect();
    const chips = [...(host?.querySelectorAll('.analyst-option-chip') || [])];
    return {
      width: box?.width || 0,
      height: box?.height || 0,
      horizontalScroll: (host?.scrollWidth || 0) - (host?.clientWidth || 0),
      verticalScroll: (host?.scrollHeight || 0) - (host?.clientHeight || 0),
      allVisible: !!box && chips.length > 0 && chips.every(chip => {
        const rect = chip.getBoundingClientRect();
        return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1;
      }),
      chipCount: chips.length,
    };
  });
  check(compact546.width > 0 && compact546.height > 0
    && compact546.horizontalScroll <= 1 && compact546.verticalScroll <= 1 && compact546.allVisible,
  `asesor 1024x546: las opciones necesitan scroll o quedan cortadas (${JSON.stringify(compact546)})`);
  await page.screenshot({ path: `${outDir}/tacpro-analista-sin-scroll-1024x546.png` });

  await selectAdvisorTopic(frame, 'esquemas');
  const formationSuggestions = await frame.evaluate(() => {
    const state = PCFPRO.snapshot();
    const index = state.activeSlot;
    const board = state.boardSlots[index] || {};
    const current = board.formationPreset || state.slots[index]?.formation;
    const queue = board.analystPending?.esquemas || [];
    const visibleIds = [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')]
      .map(button => button.dataset.advisorOpen);
    const visible = queue.filter(card => visibleIds.includes(card.id));
    return {
      current,
      visibleIds,
      chatMessages: document.querySelectorAll('#analyst-chat-log .analyst-message').length,
      cards: visible.map(card => ({
        id: card.id, title: card.title, kind: card.action?.kind, value: card.action?.value,
        fit: card.action?.fitScore, filled: card.action?.filled,
      })),
      allFormationActions: visible.length > 0 && visible.every(card => card.action?.kind === 'formation'),
      differentFromCurrent: visible.every(card => card.action?.value !== current),
    };
  });
  check(formationSuggestions.allFormationActions && formationSuggestions.differentFromCurrent
    && formationSuggestions.cards.length <= 2
    && formationSuggestions.cards.every(card => Number.isFinite(card.fit) && card.fit >= 0 && card.fit <= 100
      && card.filled >= 0 && card.filled <= 10),
  `asesor: no recomienda esquemas según la plantilla (${JSON.stringify(formationSuggestions)})`);
  await page.screenshot({ path: `${outDir}/tacpro-analista-esquemas-1024x546.png` });
  const firstFormationIds = formationSuggestions.visibleIds;
  if (await frame.locator('#analyst-more').isEnabled()) await frame.locator('#analyst-more').click();
  const nextFormationBatch = await frame.evaluate(() => ({
    ids: [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')].map(button => button.dataset.advisorOpen),
    label: document.getElementById('analyst-more')?.textContent.trim() || '',
    messages: document.querySelectorAll('#analyst-chat-log .analyst-message').length,
  }));
  check(nextFormationBatch.ids.length > 0 && nextFormationBatch.ids.length <= 2
    && nextFormationBatch.ids.every(id => !firstFormationIds.includes(id))
    && nextFormationBatch.label === 'Más sistemas'
    && nextFormationBatch.messages === formationSuggestions.chatMessages,
  `asesor: las propuestas de esquema se apilan o saturan el chat (${JSON.stringify({ formationSuggestions, nextFormationBatch })})`);
  await selectAdvisorTopic(frame, 'esquemas');
  const formationTarget = formationSuggestions.cards[0]?.value;
  const formationCardId = formationSuggestions.cards[0]?.id;
  const formationPresetBefore = formationSuggestions.current;
  if (formationTarget && formationCardId) {
    await frame.locator(`#analyst-advice-list [data-advisor-open="${formationCardId}"]`).click();
    const formationDetail = await frame.evaluate(() => ({
      miniPitch: !!document.querySelector('#analyst-detail .advisor-mini-pitch'),
      compare: document.querySelector('#analyst-detail .analyst-compare')?.innerText || '',
      apply: document.querySelector('#analyst-detail [data-advisor-apply]')?.textContent || '',
    }));
    check(formationDetail.miniPitch && formationDetail.compare.includes('Sistema')
      && formationDetail.apply.includes('esquema'),
    `asesor: detalle de esquema sin previsualización/aplicación (${JSON.stringify(formationDetail)})`);
    await page.screenshot({ path: `${outDir}/tacpro-analista-esquema-detalle-1024x546.png` });
    await frame.locator('#analyst-detail [data-advisor-apply]').click();
    await frame.waitForFunction(target => {
      const state = PCFPRO.state;
      return state.boardSlots?.[state.activeSlot]?.formationPreset === target;
    }, formationTarget, { timeout: 10000 });
  }
  const formationApplied = await frame.evaluate(({ presetBefore, idsBefore }) => {
    const state = PCFPRO.snapshot();
    const index = state.activeSlot;
    const board = state.boardSlots[index] || {};
    const current = board.formationPreset || state.slots[index]?.formation;
    const target = board.formationPreset;
    const queue = board.analystPending?.esquemas || [];
    const visibleIds = [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')]
      .map(button => button.dataset.advisorOpen);
    const visible = queue.filter(card => visibleIds.includes(card.id));
    const expected = PCFPRO.FORMATIONS[target]?.[0];
    const actual = state.slots[index]?.attackPos || [];
    const actualFormation = state.slots[index]?.formation;
    const leagueFormation = parent.PCF?.league?.state?.formation;
    const expectedShape = String(target || "").match(/^\d+(?:-\d+)+/)?.[0] || "";
    const positionsMatch = Array.isArray(expected) && expected.length >= 22
      && actual.length >= 11 && actual.every((pos, slot) =>
        Math.abs(pos.x - expected[slot * 2] / 100) < .001
        && Math.abs(pos.y - expected[slot * 2 + 1] / 100) < .001);
    return {
      before: presetBefore, target, current, positionsMatch,
      actualFormation, leagueFormation,
      modelFormationMatches: !!expectedShape && actualFormation === leagueFormation
        && String(actualFormation).replace(/\D/g, '').startsWith(expectedShape.replace(/\D/g, '')),
      listChanged: visible.map(card => card.id).join('|') !== idsBefore.join('|'),
      targetNotRecommendedAgain: visible.every(card => card.action?.value !== target),
      visible: visible.map(card => card.title),
      paused: board.analystPausedTopics?.esquemas === true,
      emptyText: document.querySelector('#analyst-advice-list .analyst-scheme-applied')?.textContent || '',
      moreText: document.getElementById('analyst-more')?.textContent.trim() || '',
      moreEnabled: !document.getElementById('analyst-more')?.disabled,
      persistedFormation: parent.PCF.league.state.tactics.pro.boardSlots?.[index]?.formationPreset || '',
      dirty: parent.PCF.league.unsavedProgress(),
      chatCount: document.querySelectorAll('#analyst-chat-log .analyst-message').length,
    };
  }, { presetBefore: formationPresetBefore, idsBefore: formationSuggestions.visibleIds });
  check(formationTarget && formationApplied.target === formationTarget
    && formationApplied.before !== formationApplied.target && formationApplied.positionsMatch
    && formationApplied.modelFormationMatches
    && formationApplied.targetNotRecommendedAgain && formationApplied.listChanged
    && formationApplied.visible.length === 0 && formationApplied.paused
    && formationApplied.emptyText.includes('No te mostraré otros sistemas')
    && formationApplied.moreText === 'Ver otros sistemas' && formationApplied.moreEnabled
    && formationApplied.persistedFormation === formationTarget && formationApplied.dirty === true,
  `asesor: aplicar esquema no cambia el plan ni recalcula recomendaciones (${JSON.stringify(formationApplied)})`);
  if (formationTarget) {
    const pauseReseeded = await frame.evaluate(() => {
      const selected = PCFPRO.state.activeSlot;
      PCFPRO.switchPlan((selected + 1) % 3);
      PCFPRO.switchPlan(selected);
      PCFPRO.applyManagerSeed();
      const state = PCFPRO.snapshot();
      const board = state.boardSlots[state.activeSlot] || {};
      return {
        active: state.activeSlot,
        savedActive: parent.PCF.league.state.tactics.pro.activeSlot,
        paused: board.analystPausedTopics?.esquemas === true,
        cards: document.querySelectorAll('#analyst-advice-list [data-advisor-open]').length,
        status: document.querySelector('#analyst-advice-list .analyst-scheme-applied')?.textContent || '',
        dirty: parent.PCF.league.unsavedProgress(),
      };
    });
    check(pauseReseeded.active === pauseReseeded.savedActive
      && pauseReseeded.paused && pauseReseeded.cards === 0
      && pauseReseeded.status.includes('ESQUEMA APLICADO') && pauseReseeded.dirty === true,
    `asesor: la pausa desaparece al resembrar el plan (${JSON.stringify(pauseReseeded)})`);
    await page.screenshot({ path: `${outDir}/tacpro-analista-esquemas-pausado-1024x546.png` });
    const chatCountBeforeAsk = formationApplied.chatCount;
    await frame.locator('#analyst-more').click();
    const askedForSystems = await frame.evaluate(() => {
      const state = PCFPRO.snapshot();
      const index = state.activeSlot;
      const queue = state.boardSlots[index]?.analystPending?.esquemas || [];
      const ids = [...document.querySelectorAll('#analyst-advice-list [data-advisor-open]')].map(button => button.dataset.advisorOpen);
      const visible = queue.filter(card => ids.includes(card.id));
      return {
        paused: state.boardSlots[index]?.analystPausedTopics?.esquemas === true,
        ids, count: visible.length, onlyOtherSystems: visible.every(card => card.action?.kind === 'formation'
          && card.action.value !== state.boardSlots[index]?.formationPreset),
        messages: document.querySelectorAll('#analyst-chat-log .analyst-message').length,
      };
    });
    check(!askedForSystems.paused && askedForSystems.count > 0 && askedForSystems.count <= 2
      && askedForSystems.onlyOtherSystems && askedForSystems.messages === chatCountBeforeAsk,
    `asesor: «Ver otros sistemas» no abre una tanda bajo demanda (${JSON.stringify(askedForSystems)})`);
  }

  await frame.locator('[data-close="modal-analyst"]').first().click();
  await frame.waitForFunction(() => !document.getElementById('modal-analyst')?.classList.contains('open'));
  await page.setViewportSize({ width: 1024, height: 485 });

  /* La exclusividad deja la pizarra vacía al final del recorrido del
     asesor (los tests la vacían a propósito). Para las pruebas de
     persistencia se restaura la jugada original del save más la aplicada
     por el harness — mismo par arrows/playSteps/arrowsSig que escribe
     snapshot() — y se compromete de nuevo con snapshot(). */
  await frame.evaluate(({ backup, applied }) => {
    const steps = [...backup.steps, ...applied.steps];
    const idx = backup.slot;
    if (!steps.length || !backup.arrows.length || !PCFPRO.state.slots?.[idx] || !PCFPRO.state.boardSlots?.[idx]) return;
    PCFPRO.snapshot();
    const prior = PCFPRO.state.activeSlot;
    PCFPRO.state.slots[idx].arrows = JSON.parse(JSON.stringify(backup.arrows));
    PCFPRO.state.boardSlots[idx].playSteps = steps;
    PCFPRO.state.boardSlots[idx].arrowsSig = JSON.stringify(PCFPRO.state.slots[idx].arrows);
    PCFPRO.state.activeSlot = idx;
    PCFPRO.applyManagerSeed();
    PCFPRO.snapshot();
    PCFPRO.state.activeSlot = prior;
    PCFPRO.applyManagerSeed();
    /* El iframe vive sobre un clon (managerState): el vuelco a
       tactics.pro lo hace dumpTacPro vía onStateChange — sin llamarlo la
       restauración dependería de que el vigilante de 500ms pasara antes
       del save. */
    if (typeof PCFPRO.onStateChange === 'function') PCFPRO.onStateChange();
  }, { backup: savedPlayBackup, applied: appliedPlayBackup });
  /* Save/load real, sin permitir que la siembra inicial marque progreso. */
  const savedBoard0 = await page.evaluate(() => {
    const pro = PCF.league.state.tactics.pro;
    return {
      block: pro.boardSlots?.[0]?.teamBlock,
      press: pro.boardSlots?.[0]?.teamPressInt,
      height: pro.slots?.[0]?.pressureLineX,
      chatLength: pro.boardSlots?.[0]?.analystChat?.length || 0,
      stepLength: pro.boardSlots?.[0]?.playSteps?.length || 0,
    };
  });
  const saved = await page.evaluate(() => PCF.league.save());
  check(saved, 'la carrera no se pudo guardar');
  await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(700);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(700);
  const load = page.locator('[data-ps="load"]').first();
  check(await load.count() > 0, 'no aparece Cargar liga tras recargar');
  if (await load.count()) { await cargarLiga(page); }
  frame = await openTactics();
  await page.waitForTimeout(900);
  const loaded = await frame.evaluate(() => {
    const pro = parent.PCF.league.state.tactics.pro;
    return {
      active: pro.activeSlot,
      scheme: (pro.schemes || []).some(item => item.name === 'Smoke manager'),
      slot0Arrow: pro.slots[0].arrows.some(arrow => arrow.type === 'arrow_run' && arrow.slot === 1),
      proSlots0: pro.slots[0],
      boardSlot0: pro.boardSlots?.[0],
      roles: pro.roles || {},
      advisorSeen: pro.boardSlots?.[0]?.analystSeen?.length || 0,
      advisorStateKeys: Object.keys(pro.boardSlots?.[0]?.analystCardState || {}).length,
      advisorStateValues: Object.values(pro.boardSlots?.[0]?.analystCardState || {}).map(entry => entry.state),
      advisorPendingTopics: Object.keys(pro.boardSlots?.[0]?.analystPending || {}),
      advisorChatTopics: [...new Set((pro.boardSlots?.[0]?.analystChat || []).map(item => item.topic).filter(Boolean))],
      roleKeys: Object.keys(pro.roles || {}).length,
      dirty: parent.PCF.league.unsavedProgress(),
    };
  });
  check(loaded.scheme, 'el esquema no sobrevive a save/load');
  check(loaded.slot0Arrow, 'la flecha no sobrevive a save/load');
  check(anomalyRealId != null && loaded.roles?.[anomalyRealId] === 'CAZ',
    `el rol recomendado no persiste sobre el jugador real (${anomalyRealId}: ${loaded.roles?.[anomalyRealId]})`);
  check(loaded.boardSlot0?.teamWidth === 3 && loaded.boardSlot0?.teamTempo === 4
    && loaded.boardSlot0?.playerPrefs?.[1]?.offW === areaWidthAfter,
  'las preferencias detalladas no sobreviven a save/load');
  check(loaded.boardSlot0?.analystChat?.length > 0
    && loaded.boardSlot0?.playSteps?.length > 0
    && loaded.boardSlot0?.analystChat?.length === savedBoard0.chatLength
    && loaded.boardSlot0?.playSteps?.length === savedBoard0.stepLength
    && loaded.boardSlot0?.teamPressInt === savedBoard0.press
    && loaded.boardSlot0?.teamBlock === savedBoard0.block
    && Math.abs(loaded.proSlots0?.pressureLineX - savedBoard0.height) < .01,
  'la conversación y el cambio básico de defensa no sobreviven a save/load');
  check(loaded.advisorSeen > 0 && loaded.advisorPendingTopics.includes('ataque')
    && loaded.advisorChatTopics.includes('defensa') && loaded.advisorChatTopics.includes('planes'),
  `analista: temas y control anti-repetición no sobreviven a save/load (${JSON.stringify({
    seen: loaded.advisorSeen, topics: loaded.advisorPendingTopics, chat: loaded.advisorChatTopics,
  })})`);
  check(loaded.advisorStateKeys > 0 && loaded.advisorStateValues.includes('aplicada'),
  `T3: el mapa de estados por propuesta no sobrevive a save/load (${JSON.stringify({
    keys: loaded.advisorStateKeys, values: loaded.advisorStateValues,
  })})`);
  check(loaded.roleKeys > 0, 'los roles no sobreviven a save/load');
  check(loaded.active === savedAndTakers.active, 'el plan activo no sobrevive a save/load');
  check(!loaded.dirty, 'la siembra después de cargar ensucia la carrera');

  const back = page.locator('.scr__back').filter({ hasText: 'Volver' }).first();
  if (await back.count()) {
    await back.click();
    const curtain = await page.locator('#screen').evaluate(element => ({
      leaving: element.classList.contains('is-leaving'),
      animation: getComputedStyle(element).animationName,
      duration: getComputedStyle(element).animationDuration,
      mask: getComputedStyle(element).maskImage,
      running: element.getAnimations().some(animation => animation.animationName === 'sweep'),
    }));
    check(curtain.leaving && curtain.animation === 'sweep' && curtain.running && curtain.mask !== 'none'
      && Math.abs(durationMs(curtain.duration) - durationMs(initial.managerDuration)) < 20,
    `Volver no ejecuta la cortinilla configurada (${JSON.stringify({ curtain, configured: initial.managerDuration })})`);
    await page.screenshot({ path: `${outDir}/tacpro-manager-regreso.png` });
    await page.waitForFunction(() => document.querySelector('#screen')?.hidden, null, { timeout: 10000 });
    check(!await page.locator('#scr-body [data-tacpro]').count(), 'Volver no sale de Tácticas');
  } else check(false, 'Tácticas no muestra Volver');

  await page.locator('[data-open="opciones"]').first().click();
  await page.waitForFunction(() => {
    const modal = document.getElementById('modal');
    return modal && !modal.hidden && modal.classList.contains('is-entering');
  });
  const managerModalEnter = await page.locator('#modal').evaluate(element => ({
    animation: getComputedStyle(element).animationName,
    duration: getComputedStyle(element).animationDuration,
    mask: getComputedStyle(element).maskImage,
  }));
  check(managerModalEnter.animation === 'sweep' && managerModalEnter.mask !== 'none'
    && Math.abs(durationMs(managerModalEnter.duration) - durationMs(initial.managerDuration)) < 20,
  `modal general: entrada no coincide con la cortinilla configurada (${JSON.stringify({ managerModalEnter, configured: initial.managerDuration })})`);
  await page.waitForFunction(() => !document.getElementById('modal')?.classList.contains('is-entering'));
  await page.locator('#modal-close').click();
  const managerModalExit = await page.locator('#modal').evaluate(element => ({
    leaving: element.classList.contains('is-leaving'),
    animation: getComputedStyle(element).animationName,
    duration: getComputedStyle(element).animationDuration,
    mask: getComputedStyle(element).maskImage,
  }));
  check(managerModalExit.leaving && managerModalExit.animation === 'sweep' && managerModalExit.mask !== 'none'
    && Math.abs(durationMs(managerModalExit.duration) - durationMs(initial.managerDuration)) < 20,
  `modal general: salida no coincide con la cortinilla configurada (${JSON.stringify({ managerModalExit, configured: initial.managerDuration })})`);
  await page.waitForFunction(() => document.getElementById('modal')?.hidden);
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
