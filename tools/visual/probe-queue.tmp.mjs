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
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForFunction(() => { const h=document.querySelector('#scr-body [data-alipro]'); return h && h.shadowRoot && window.PCFALI; }, null, { timeout: 15000 });
await page.evaluate(() => { const A = window.PCFALI; A.S.form='3-2-4-1'; A.autofill(true); A.render(); });
await page.waitForTimeout(500);
await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-alipro]').shadowRoot;
  doc.querySelector('.asst2').click();
});
await page.waitForFunction(() => { const h=document.querySelector('#scr-body [data-tacpro]'); return h && h.shadowRoot && window.PCFPRO && h.shadowRoot.querySelector('.tac-v2'); }, null, { timeout: 15000 });
await page.waitForTimeout(1500);
// abrir el asesor (pestaña Avisos) y volcar la cola real
await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-tacpro]').shadowRoot;
  const btn = doc.querySelector('#btn-assistant, [data-open-advisor], .assistant-open, #asst-open');
  if (btn) btn.click();
});
await page.waitForTimeout(1200);
const out = await page.evaluate(() => {
  const doc = document.querySelector('#scr-body [data-tacpro]').shadowRoot;
  // badge "Avisos N" en la barra de temas
  const topics = [...doc.querySelectorAll('[data-advisor-topic]')].map(b => `${b.dataset.advisorTopic}:${b.textContent.trim()}`);
  // tarjetas visibles en la cola
  const cards = [...doc.querySelectorAll('.analyst-card, .adv-card, [data-card-id]')].map(c => (c.dataset.cardId || c.textContent).slice(0, 80));
  const badges = [...doc.querySelectorAll('.analyst-topic-tab')].map(b => b.outerHTML.replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim().slice(0,40));
  return { topics, cards: cards.slice(0,10), badges };
});
console.log('TOPICS:', JSON.stringify(out.topics));
console.log('BADGES:', JSON.stringify(out.badges));
console.log('CARDS:', JSON.stringify(out.cards));
await browser.close();
