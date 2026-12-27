import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 200)); });
await page.goto(process.env.SMOKE_URL || 'http://127.0.0.1:5194/', { waitUntil: 'networkidle', timeout: 30000 });
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(1500);
const probe = await page.evaluate(() => {
  const out = { PCF: !!window.PCF, alipro: !!(window.PCF && PCF.alipro), mount: !!(window.PCF && PCF.alipro && PCF.alipro.mount) };
  try { window.open ? null : null; } catch (e) {}
  const btn = document.querySelector('[data-open="alineacion"],[data-nav="alineacion"],[data-view="alineacion"]');
  out.btn = !!btn;
  return out;
});
console.log('PROBE1', JSON.stringify(probe));
// abrir alineación como el harness
await page.evaluate(() => { const b = document.querySelector('[data-open="alineacion"]'); if (b) b.click(); });
await page.waitForTimeout(1200);
const p2 = await page.evaluate(() => {
  const host = document.querySelector('#scr-body [data-alipro], #modal-body [data-alipro]');
  return {
    host: !!host,
    shadow: !!(host && host.shadowRoot),
    shadowKids: host && host.shadowRoot ? host.shadowRoot.children.length : -1,
    PCFALI: !!window.PCFALI,
    PL: window.PCFALI && window.PCFALI.PL ? Object.keys(window.PCFALI.PL).length : -1,
    cw: host ? !!host.contentWindow : null,
    scrHtml: document.getElementById('scr-body') ? document.getElementById('scr-body').innerHTML.slice(0, 400) : 'sin scr-body'
  };
});
console.log('PROBE2', JSON.stringify(p2, null, 1));
console.log('ERRORES', errs.slice(0, 8).join('\n'));
await browser.close();
