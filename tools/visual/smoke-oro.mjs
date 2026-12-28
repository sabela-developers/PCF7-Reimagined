/* smoke-oro.mjs — e2e del ORO UNIFICADO #fde047 (factory F-30,
   respuesta 12 del usuario a PREGUNTAS.md: unificar al oro del desk
   los tres que convivían — #fde047 desk, #f3c75e alineación,
   #f5b942 táctica).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. AUDITORÍA DEL CSS SERVIDO — ni un literal del oro viejo en las
      hojas del juego: #f3c75e, #f5b942, rgb(243,199,94),
      rgb(245,185,66), rgb(242,193,78); en styles.css el bronce
      rgb(185,149,83) es la rampa esqueuomorfa documentada (queda),
      en alipro/tacpro/manager-table era el dim del oro viejo (fuera).
      Tacpro se audita además en la fuente public/tacpro.html.
   2. TOKEN --gold — toda declaración --gold: de las hojas vale
      #fde047; computado en documentElement (desk), .ali-v2 del shadow
      [data-alipro] (alineación) y .tac-v2/.cmd-body del shadow
      [data-tacpro] (táctica).
   3. PÍXELES REALES — título del desk .menu__head-title--gold, badge
      .mb del once (alineación) y recuento de elementos renderizados
      que pintan el oro en la pizarra (táctica — la pizarra integrada
      retematiza a canales; el oro vivo queda en los que usan el
      token).

   Uso: node tools/visual/smoke-oro.mjs [url] */

import { readFileSync } from 'node:fs';
import { harness, bootPartida } from './lib-fixture.mjs';

const url = (process.argv[2] || 'http://127.0.0.1:5173/').replace(/\/?$/, '/');

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

/* Literales del oro viejo, tolerantes a espacios y a rgb()/rgba(). */
const VIEJOS = [
  { id: '#f3c75e', re: /#f3c75e/i },
  { id: '#f5b942', re: /#f5b942/i },
  { id: 'rgb(243,199,94)', re: /rgba?\(243,\s*199,\s*94/i },
  { id: 'rgb(245,185,66)', re: /rgba?\(245,\s*185,\s*66/i },
  { id: 'rgb(242,193,78)', re: /rgba?\(242,\s*193,\s*78/i },
];
const BRONCE = /rgba?\(185,\s*149,\s*83/i; // rampa esqueuomorfa del desk: solo prohibida fuera de styles.css

const audit = (nombre, css, { bronce = false, defgold = false } = {}) => {
  for (const { id, re } of VIEJOS) {
    check(!re.test(css), `${nombre}: sigue el oro viejo ${id}`);
  }
  if (!bronce) check(!BRONCE.test(css), `${nombre}: sigue el bronce del oro viejo rgb(185,149,83)`);
  const defs = [...css.matchAll(/--gold\s*:\s*([^;]+);/g)].map((m) => m[1].trim().toLowerCase());
  if (defgold) check(defs.length > 0, `${nombre}: no hay declaraciones --gold`);
  const malas = defs.filter((v) => v !== '#fde047');
  check(malas.length === 0, `${nombre}: --gold fuera de #fde047 → ${malas.join(', ')}`);
};

/* ---------- 1. AUDITORÍA DEL CSS SERVIDO ---------- */
console.log('=== 1. AUDITORÍA DEL CSS SERVIDO ===');
for (const [nombre, ruta, opts] of [
  ['styles.css', 'css/styles.css', { bronce: true, defgold: true }],
  ['alipro.css', 'css/alipro.css', { defgold: true }],
  ['manager-table.css', 'css/manager-table.css', {}],
  ['tacpro.css', 'css/tacpro.css', { defgold: true }],
]) {
  const res = await fetch(url + ruta);
  check(res.ok, `${nombre}: no se sirvió (${res.status})`);
  if (res.ok) audit(nombre, await res.text(), opts);
}
/* La fuente de verdad de la pizarra también queda limpia. */
audit('tacpro.html (fuente)', readFileSync('public/tacpro.html', 'utf8'), { defgold: true });

/* ---------- arranque ---------- */
const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

const closeScreen = async () => {
  const back = page.locator('.scr__back');
  if (await back.count()) { await back.first().click(); await page.waitForTimeout(900); }
};

/* ---------- 2-3. TOKENS + PÍXELES ---------- */
console.log('\n=== 2-3. TOKENS --gold COMPUTADOS + PÍXELES ===');

/* Desk: token en :root y título en oro real. */
const desk = await page.evaluate(() => ({
  gold: getComputedStyle(document.documentElement).getPropertyValue('--gold').trim(),
  title: getComputedStyle(document.querySelector('.menu__head-title--gold') || document.body).color,
}));
check(desk.gold === '#fde047', `desk: --gold computado es ${desk.gold}`);
check(desk.title === 'rgb(253, 224, 71)', `desk: título --gold pinta ${desk.title}`);

/* Alineación: pantalla en shadow [data-alipro]. */
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(900);
const ali = await page.evaluate(() => {
  const root = document.querySelector('[data-alipro]')?.contentDocument;
  if (!root) return null;
  const v2 = root.querySelector('.ali-v2');
  const mb = root.querySelector('.mb');
  return {
    gold: v2 ? getComputedStyle(v2).getPropertyValue('--gold').trim() : null,
    soft: v2 ? getComputedStyle(v2).getPropertyValue('--gold-soft').trim() : null,
    mbBorder: mb ? getComputedStyle(mb).borderColor : null,
    mbBg: mb ? getComputedStyle(mb).backgroundColor : null,
    mbColor: mb ? getComputedStyle(mb).color : null,
  };
});
check(!!ali, 'alineación: no se montó el shadow [data-alipro]');
if (ali) {
  check(ali.gold === '#fde047', `alineación: --gold computado es ${ali.gold}`);
  check(ali.soft === 'rgba(253,224,71,.18)', `alineación: --gold-soft es ${ali.soft}`);
  check(ali.mbBorder === 'rgb(253, 224, 71)', `alineación: borde del badge .mb es ${ali.mbBorder}`);
  check(ali.mbBg === 'rgba(253, 224, 71, 0.18)', `alineación: fondo del badge .mb es ${ali.mbBg}`);
  /* --gold-deep #ffe7a2: tinte de texto oro documentado (se conserva). */
  check(ali.mbColor === 'rgb(255, 231, 162)', `alineación: texto del badge .mb es ${ali.mbColor}`);
}
await closeScreen();

/* Táctica: pantalla en shadow [data-tacpro]. */
await page.locator('[data-open="tacticas"]:visible').first().click();
await page.waitForTimeout(1200);
const tac = await page.evaluate(() => {
  const root = document.querySelector('[data-tacpro]')?.contentDocument;
  if (!root) return null;
  const v2 = root.querySelector('.tac-v2');
  const cmd = root.querySelector('.cmd-body');
  /* Píxel honesto: la pizarra integrada retematiza muchos elementos a
     canales de tema — contar los elementos RENDERIZADOS que pintan el
     oro unificado en color/borde/fondo (la prueba es que el token
     llega al píxel, no que un selector concreto sobreviva al tema). */
  let oro = 0, muestra = '';
  for (const el of root.querySelectorAll('*')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    if (cs.color === 'rgb(253, 224, 71)' || cs.borderColor === 'rgb(253, 224, 71)' || cs.backgroundColor === 'rgb(253, 224, 71)') {
      oro++; if (!muestra) muestra = String(el.className?.baseVal ?? el.className).slice(0, 40);
    }
  }
  return {
    gold: v2 ? getComputedStyle(v2).getPropertyValue('--gold').trim() : null,
    cmdGold: cmd ? getComputedStyle(cmd).getPropertyValue('--gold').trim() : null,
    cmdDim: cmd ? getComputedStyle(cmd).getPropertyValue('--gold-dim').trim() : null,
    oro, muestra,
  };
});
check(!!tac, 'táctica: no se montó el shadow [data-tacpro]');
if (tac) {
  check(tac.gold === '#fde047', `táctica: --gold de .tac-v2 es ${tac.gold}`);
  check(tac.cmdGold === '#fde047', `táctica: --gold de .cmd-body es ${tac.cmdGold}`);
  check(tac.cmdDim === 'rgba(253, 224, 71, .18)' || tac.cmdDim === 'rgba(253, 224, 71, 0.18)', `táctica: --gold-dim de .cmd-body es ${tac.cmdDim}`);
  check(tac.oro > 0, `táctica: ningún elemento renderizado pinta el oro unificado`);
  console.log(`  táctica: ${tac.oro} elementos pintan oro (p.ej. "${tac.muestra}")`);
}
await closeScreen();

/* ---------- resumen ---------- */
console.log('\n=== RESUMEN ===');
console.log(`fallos de aserción: ${fails.length}`);
fails.forEach((f) => console.log('  - ' + f));
console.log(`errores JS de consola/pageerror: ${errors.length}`);
errors.slice(0, 10).forEach((e) => console.log('  - ' + e));

await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
