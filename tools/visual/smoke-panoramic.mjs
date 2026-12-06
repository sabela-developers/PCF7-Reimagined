import { chromium } from 'playwright-core';
const exe = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
const m = await page.evaluate(() => {
  const st = document.querySelector('.stage, .lp');
  const r = st && st.getBoundingClientRect();
  return {
    stageW: getComputedStyle(document.documentElement).getPropertyValue('--stage-w'),
    scale: getComputedStyle(document.documentElement).getPropertyValue('--scale'),
    box: r ? { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left) } : null,
    viewport: { w: innerWidth, h: innerHeight },
  };
});
console.log('1920x1080:', JSON.stringify(m));
await page.screenshot({ path: 'artifacts/visual/panoramic-1920.png' });
// teamsel: comprobar Brasil
await page.click('[data-lmod="manager"]');
await page.waitForTimeout(800);
await page.waitForTimeout(600);
const nm = await page.$('#setup-name, input[type="text"]');
if (nm) await nm.fill('Test');
const seg = await page.$('.ps__seg button, .ps-mode button, button[data-mode]');
if (seg) await seg.click();
await page.waitForTimeout(300);
const nxt = await page.$('.ps-btn--go, [data-ps="go"]');
if (nxt) await nxt.click();
await page.waitForTimeout(2500);
const reg = await page.evaluate(() => ({
  brasil: PCF.world ? PCF.world.seasons().some(s => PCF.world.countries(s).BR) : false,
  ligas: PCF.world ? PCF.world.all().length : -1,
}));
console.log('registro:', JSON.stringify(reg));
const br = await page.evaluate(() => PCF.world.seasons().filter(s => PCF.world.countries(s).BR));
console.log('temporadas con Brasil:', JSON.stringify(br));
await page.screenshot({ path: 'artifacts/visual/panoramic-teamsel.png' });
await browser.close();
console.log('OK');
