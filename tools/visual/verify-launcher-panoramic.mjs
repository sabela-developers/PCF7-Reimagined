import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((candidate) => existsSync(candidate));
if (!executablePath) throw new Error('No se encuentra Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const viewports = [
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1440x900', width: 1440, height: 900 },
];

const browser = await chromium.launch({ executablePath, headless: true });
const failures = [];
const summaries = [];

const intersects = (a, b) => !!a && !!b && a.left < b.right - .5 && a.right > b.left + .5 && a.top < b.bottom - .5 && a.bottom > b.top + .5;
const nearly = (a, b, tolerance = 1.5) => Math.abs(a - b) <= tolerance;
const fmt = (value) => Number.isFinite(value) ? value.toFixed(1) : '—';

try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: 1 });
    const errors = [];
    const badUrls = [];
    page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('response', (response) => { if (response.status() >= 400) badUrls.push(response.status() + ' ' + response.url().slice(0, 140)); });
    page.on('requestfailed', (request) => badUrls.push('FAIL ' + request.url().slice(0, 140)));

    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(1200);

    const screenshot = `${outDir}/launcher-panoramico-${viewport.name}.png`;
    await page.screenshot({ path: screenshot });

    const metrics = await page.evaluate(() => {
      const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
      const stageW = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stage-w')) || 0;
      const rectFor = (selector) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
          logicalWidth: r.width / scale,
          logicalHeight: r.height / scale,
        };
      };
      const card = document.querySelector('.lp-card');
      const art = document.querySelector('.lp-card__art');
      const gridStyle = getComputedStyle(document.querySelector('.lp__grid'));
      const footStyle = getComputedStyle(document.querySelector('.lp__foot'));
      return {
        viewport: { width: innerWidth, height: innerHeight },
        scale,
        stageW,
        lpDisplay: getComputedStyle(document.querySelector('.lp--home')).display,
        gridColumns: gridStyle.gridTemplateColumns,
        gridGap: gridStyle.gap,
        gridAutoRows: gridStyle.gridAutoRows,
        footDisplay: footStyle.display,
        rects: {
          lp: rectFor('.lp--home'),
          head: rectFor('.lp__head'),
          main: rectFor('.lp__main'),
          grid: rectFor('.lp__grid'),
          firstCard: rectFor('.lp-card'),
          firstArt: rectFor('.lp-card__art'),
          panel: rectFor('.lp-panel'),
          railLeft: rectFor('.lp-rail--left'),
          railRight: rectFor('.lp-rail--right'),
          foot: rectFor('.lp__foot'),
          news: rectFor('.lp__news'),
        },
        cardCount: document.querySelectorAll('.lp-card').length,
        railCount: document.querySelectorAll('.lp-rail').length,
        imagesBroken: [...document.querySelectorAll('.lp-card__img')].filter((image) => !image.complete || image.naturalWidth === 0).length,
        cardBox: card ? { width: card.getBoundingClientRect().width / scale, height: card.getBoundingClientRect().height / scale } : null,
        artHeight: art ? art.getBoundingClientRect().height / scale : 0,
      };
    });

    const problems = [];
    const r = metrics.rects;
    const expectedScale = viewport.width / viewport.height >= 1440 / 900
      ? viewport.height / 900
      : Math.min(viewport.width / 1440, viewport.height / 900);
    const expectedStageW = viewport.width / viewport.height >= 1440 / 900
      ? Math.min(viewport.width / expectedScale, 2100)
      : 1440;

    if (!nearly(metrics.scale, expectedScale, .02)) problems.push(`scale ${metrics.scale} != ${expectedScale.toFixed(4)}`);
    if (!nearly(metrics.stageW, expectedStageW, 2)) problems.push(`stage-w ${metrics.stageW} != ${expectedStageW.toFixed(1)}`);
    if (!r.lp || !nearly(r.lp.width, viewport.width, 2)) problems.push(`launcher no llena el ancho (${r.lp?.width}/${viewport.width})`);
    if (!r.lp || r.lp.left < -1 || r.lp.right > viewport.width + 1) problems.push('launcher desborda horizontalmente');
    if (!r.lp || r.lp.top < -1 || r.lp.bottom > viewport.height + 1) problems.push('launcher desborda verticalmente');
    if (metrics.cardCount !== 9) problems.push(`tarjetas ${metrics.cardCount}/9`);
    if (metrics.railCount !== 2) problems.push(`raíles ${metrics.railCount}/2`);
    if (metrics.imagesBroken !== 0) problems.push(`imágenes rotas ${metrics.imagesBroken}`);
    if (metrics.lpDisplay !== 'grid') problems.push(`composición sin grid (${metrics.lpDisplay})`);
    if (intersects(r.head, r.main)) problems.push('cabecera solapa zona central');
    if (intersects(r.railLeft, r.main) || intersects(r.railRight, r.main)) problems.push('raíles solapan la rejilla');
    if (intersects(r.panel, r.foot)) problems.push('panel solapa el pie');
    if (!r.panel || !r.foot || r.panel.bottom > r.foot.top + 1) problems.push('panel llega hasta el teletipo');
    if (!r.news || r.news.logicalWidth < 500) problems.push(`teletipo estrecho (${r.news?.logicalWidth?.toFixed(1)})`);
    if (errors.length) problems.push(`errores consola: ${errors[0].slice(0, 100)}`);
    if (badUrls.length) problems.push(`URLs rotas: ${badUrls[0]}`);

    summaries.push({ viewport: viewport.name, screenshot, metrics, errors, badUrls, problems });
    if (problems.length) failures.push(`${viewport.name}: ${problems.join('; ')}`);
    console.log(`${viewport.name}: ${problems.length ? 'FALLO — ' + problems.join('; ') : 'OK'}`);
    console.log(`  stage=${metrics.stageW}px scale=${metrics.scale} main=${fmt(r.main?.logicalWidth)}px grid=${fmt(r.grid?.logicalWidth)}px card=${fmt(metrics.cardBox?.width)}x${fmt(metrics.cardBox?.height)} news=${fmt(r.news?.logicalWidth)}px`);
    await page.close();
  }

  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(900);
    const measure = () => page.evaluate(() => {
      const scale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--scale')) || 1;
      const lp = document.querySelector('.lp--home').getBoundingClientRect();
      const grid = document.querySelector('.lp__grid').getBoundingClientRect();
      return {
        stageW: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stage-w')) || 0,
        lpWidth: lp.width,
        gridWidth: grid.width / scale,
        viewportWidth: innerWidth,
      };
    });
    const initial = await measure();
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.waitForTimeout(500);
    const wideResize = await measure();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(500);
    const backResize = await measure();
    await page.close();

    const resizeProblems = [];
    if (!nearly(wideResize.stageW, 1600, 2)) resizeProblems.push(`stage-w tras ensanchar ${wideResize.stageW}`);
    if (!nearly(wideResize.lpWidth, 1920, 2)) resizeProblems.push(`launcher tras ensanchar ${wideResize.lpWidth}px`);
    if (wideResize.gridWidth - initial.gridWidth < 80) resizeProblems.push(`la rejilla no recompone al ensanchar (+${fmt(wideResize.gridWidth - initial.gridWidth)}px)`);
    if (!nearly(backResize.gridWidth, initial.gridWidth, 2)) resizeProblems.push('no vuelve a la composición 1440 al reducir');
    if (errors.length) resizeProblems.push(`errores consola: ${errors[0].slice(0, 100)}`);
    if (resizeProblems.length) failures.push(`resize dinámico: ${resizeProblems.join('; ')}`);
    console.log(`resize dinámico: ${resizeProblems.length ? 'FALLO — ' + resizeProblems.join('; ') : 'OK'} (grid ${fmt(initial.gridWidth)} → ${fmt(wideResize.gridWidth)} → ${fmt(backResize.gridWidth)}px)`);
  }
} finally {
  await browser.close();
}

const wide = summaries.find((summary) => summary.viewport === '1920x1080');
const base = summaries.find((summary) => summary.viewport === '1440x900');
if (wide && base && wide.metrics.rects.grid && base.metrics.rects.grid) {
  const gain = wide.metrics.rects.grid.logicalWidth - base.metrics.rects.grid.logicalWidth;
  console.log(`ganancia lógica de la rejilla en 16:9: ${fmt(gain)}px`);
  if (gain < 80) {
    failures.push(`la rejilla apenas crece en panorámica (${fmt(gain)}px)`);
  }
}

if (failures.length) {
  console.error('\nFallos de composición panorámica:\n' + failures.map((failure) => `- ${failure}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log(`\nComposición panorámica verificada. Capturas en ${outDir}`);
}
