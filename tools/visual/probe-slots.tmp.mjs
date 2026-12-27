import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
await page.goto('http://127.0.0.1:5194/', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);
await page.locator('[data-lmod="manager"]').first().click();
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1200);
const yp = page.locator('[data-ts="ypanel"]').first();
if (await yp.count()) await yp.click();
await page.locator('[data-ts="year:2026/2027"]').first().click().catch(()=>{});
await page.waitForTimeout(400);
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!await club.count()) club = page.locator('.ts-club').first();
await club.click();
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(6000);

// Limpiar slots previos para el test
await page.evaluate(() => { for(let i=1;i<=8;i++) window.PCF?0:0; try{localStorage.removeItem('pcf7-slots');for(let i=1;i<=8;i++)localStorage.removeItem('pcf7-slot-'+i);}catch(e){} });

// 1) «Grabar liga» → diálogo de huecos
await page.locator('.tool--save').click();
await page.waitForSelector('.saveui', { timeout: 5000 });
const dlg = await page.evaluate(() => ({
  title: document.querySelector('.saveui__hdr strong').textContent,
  rows: document.querySelectorAll('.saveui__slot').length,
  empties: document.querySelectorAll('.saveui__empty').length
}));
console.log('DLG:', JSON.stringify(dlg));

// 2) nombrar y grabar en hueco 2
await page.fill('#saveui-name', 'LIGA DE PRUEBA');
await page.locator('.saveui__slot[data-sv="2"]').click();
await page.locator('[data-sv="go-save"]').click();
await page.waitForTimeout(400);
const after = await page.evaluate(() => {
  const ix = JSON.parse(localStorage.getItem('pcf7-slots')||'{}');
  return { ix, blob: !!localStorage.getItem('pcf7-slot-2'), dlgGone: !document.querySelector('.saveui') };
});
console.log('SAVE:', JSON.stringify(after));

// 3) progreso sin grabar → mutar estado
await page.evaluate(() => { window.PCF0 = 0; });

// 4) Cargar: abrir diálogo en modo cargar y comprobar lista + foreign
await page.evaluate(() => {
  // hueco 4 = partida de otra carrera
  const fake = {version: 3, careerId: 'otra-carrera-xyz', ev: 5};
  localStorage.setItem('pcf7-slot-4', JSON.stringify(fake));
  const ix = JSON.parse(localStorage.getItem('pcf7-slots')||'{}');
  ix[4] = {name:'AJENA', date:'hoy', club:'FC Otro', season:'2026/27', jornada:5, careerId:'otra-carrera-xyz'};
  localStorage.setItem('pcf7-slots', JSON.stringify(ix));
  PCF.saveui.open({mode:'cargar'});
});
await page.waitForTimeout(400);
const load = await page.evaluate(() => ({
  foreign: [...document.querySelectorAll('.saveui__slot.is-foreign')].map(r=>r.textContent.slice(0,60)),
  disabled: [...document.querySelectorAll('.saveui__slot:disabled')].length,
  selLoadBtn: document.querySelector('[data-sv="go-load"]')?.disabled
}));
console.log('LOAD-DLG:', JSON.stringify(load));

// 5) cargar hueco 2 (propio)
await page.locator('.saveui__slot[data-sv="2"]').click();
const canLoad = await page.evaluate(() => !document.querySelector('[data-sv="go-load"]').disabled);
await page.locator('[data-sv="go-load"]').click();
await page.waitForTimeout(400);
const loaded = await page.evaluate(() => !document.querySelector('.saveui'));
console.log('LOAD:', canLoad, 'dialog-closed:', loaded);

// 6) modal de tácticas
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForFunction(() => document.querySelector('#scr-body [data-alipro]')?.shadowRoot, null, { timeout: 15000 });
await page.evaluate(() => document.querySelector('#scr-body [data-alipro]').shadowRoot.querySelector('.asst2').click());
await page.waitForFunction(() => document.querySelector('#scr-body [data-tacpro]')?.shadowRoot, null, { timeout: 15000 });
await page.waitForTimeout(1200);
const tac = await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-tacpro]').shadowRoot;
  const btn = doc.getElementById('btn-open-saved');
  const label = btn.textContent.trim();
  btn.click();
  const rows = doc.querySelectorAll('#saved-slots-list .tslot').length;
  const free = doc.querySelectorAll('#saved-slots-list .tslot.is-empty').length;
  return { label, rows, free, open: !doc.getElementById('modal-saved').classList.contains('hidden') };
});
console.log('TAC:', JSON.stringify(tac));
// grabar una táctica en hueco 1
const tac2 = await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-tacpro]').shadowRoot;
  doc.getElementById('inp-slot-name').value = '4-4-2 MURO';
  doc.querySelectorAll('#saved-slots-list .tslot')[0].click();
  doc.getElementById('btn-save-slot').click();
  const rows = [...doc.querySelectorAll('#saved-slots-list .tslot')];
  return { first: rows[0].textContent.slice(0,80), schemes: (window.PCFPRO.state.schemes||[]).length };
});
console.log('TAC-SAVE:', JSON.stringify(tac2));
await page.screenshot({ path: 'artifacts/visual/probe-slots.png' });
await browser.close();
