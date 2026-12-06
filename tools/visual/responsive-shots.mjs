import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);

const executablePath = chromeCandidates.find((candidate) => existsSync(candidate));
if (!executablePath) {
  throw new Error('No se encuentra Chrome/Edge. Define CHROME_PATH con el ejecutable a usar.');
}

const viewports = [
  { name: 'pcf-4x3-640x480', width: 640, height: 480, compact: true },
  { name: 'panoramico-bajo-1024x481', width: 1024, height: 481, compact: true },
  { name: 'desktop-1366x768', width: 1366, height: 768, compact: false },
  { name: 'mobile-390x844', width: 390, height: 844, mobile: true, compact: true },
  { name: 'landscape-744x500', width: 744, height: 500, compact: true },
];

const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const server = await createServer({
  logLevel: 'silent',
  server: { host: '127.0.0.1', port: 5174 },
});
await server.listen();

const browser = await chromium.launch({ executablePath, headless: true });
const failures = [];

try {
  for (const viewport of viewports) {
    const page = await browser.newPage({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      isMobile: Boolean(viewport.mobile),
      hasTouch: Boolean(viewport.mobile),
    });

    await page.goto('http://127.0.0.1:5174/', { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${outDir}/launcher-${viewport.name}.png`, fullPage: false });

    const metrics = await page.evaluate(() => {
      const rectFor = (element) => {
        if (!element) return undefined;
        const rect = element.getBoundingClientRect();
        return {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        };
      };
      const intersects = (a, b) => !!a && !!b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const launcher = document.querySelector('.scene--launcher.launcher');
      const visibleRight = Math.max(
        0,
        ...[...document.querySelectorAll('.lp__corner,.lp__head,.lp__main,.lp-rail,.lp__foot')]
          .map((element) => rectFor(element)?.right ?? 0),
      );
      return {
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        launcherScrollWidth: launcher?.scrollWidth ?? 0,
        launcherScrollHeight: launcher?.scrollHeight ?? 0,
        launcherClientHeight: launcher?.clientHeight ?? 0,
        cards: document.querySelectorAll('.lp-card').length,
        rails: document.querySelectorAll('.lp-rail').length,
        utilities: document.querySelectorAll('.lp-util').length,
        imagesBroken: [...document.querySelectorAll('.lp-card__img')].filter((image) => !image.complete || image.naturalWidth === 0).length,
        lp: rectFor(document.querySelector('.lp')),
        head: rectFor(document.querySelector('.lp__head')),
        grid: rectFor(document.querySelector('.lp__grid')),
        foot: rectFor(document.querySelector('.lp__foot')),
        panelVisible: !!document.querySelector('.lp-panel') && getComputedStyle(document.querySelector('.lp-panel')).display !== 'none',
        headOverlapsGrid: intersects(rectFor(document.querySelector('.lp__head')), rectFor(document.querySelector('.lp__grid'))),
        visibleRight,
      };
    });

    const problems = [];
    if (metrics.cards !== 9) problems.push(`tarjetas de módulo incorrectas (${metrics.cards}/9)`);
    if (metrics.rails !== 2) problems.push(`raíles incorrectos (${metrics.rails}/2)`);
    if (metrics.utilities !== 5) problems.push(`utilidades incorrectas (${metrics.utilities}/5)`);
    if (metrics.imagesBroken !== 0) problems.push(`imágenes de módulo sin cargar (${metrics.imagesBroken})`);
    if (metrics.scrollWidth > viewport.width + 1 || metrics.launcherScrollWidth > viewport.width + 1) {
      problems.push(`overflow horizontal (${Math.max(metrics.scrollWidth, metrics.launcherScrollWidth)}>${viewport.width})`);
    }
    if (metrics.visibleRight > viewport.width + 1) {
      problems.push(`contenido lateral fuera del viewport (${metrics.visibleRight.toFixed(1)}>${viewport.width})`);
    }
    if (!metrics.foot || metrics.foot.bottom < viewport.height - 1 || metrics.foot.top > viewport.height) {
      problems.push('pie/teletipo no anclado al viewport');
    }
    if (metrics.headOverlapsGrid) problems.push('cabecera solapa la rejilla');
    if (!viewport.compact) {
      if (!metrics.lp || metrics.lp.width > viewport.width + 1 || metrics.lp.height > viewport.height + 1) {
        problems.push('stage de 1440×900 no queda escalado dentro del viewport');
      }
      if (!metrics.panelVisible) problems.push('panel de selección oculto en escritorio');
    } else if (metrics.launcherScrollHeight <= metrics.launcherClientHeight + 1) {
      problems.push('la composición compacta no habilita desplazamiento interno');
    }

    if (problems.length > 0) {
      failures.push(`${viewport.name}: ${problems.join('; ')}`);
    }

    console.log(`${viewport.name}: ${problems.length === 0 ? 'OK' : problems.join('; ')}`);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}

if (failures.length > 0) {
  console.error('\nFallos responsive:\n' + failures.map((failure) => `- ${failure}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log(`\nCapturas y comprobaciones completadas en ${outDir}`);
}
