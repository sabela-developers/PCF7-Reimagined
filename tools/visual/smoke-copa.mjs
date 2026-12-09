/* Verificación end-to-end de COPA y UEFA con rivales reales (ladrillo copas):
   launcher → setup → teamsel 2000/01 → Real Madrid → despacho →
   comprobar que el payload trae segundaTeams/uefaTeams reales (no los
   genéricos de data.js) → jugar evento a evento hasta la primera
   eliminatoria de UEFA (1ª ronda, semana 3-5) y la primera de Copa
   (dieciseisavos, semana 12) → el rival de copa debe ser un club REAL de
   la Segunda División 2000/01 (Atlético Madrilejos, Zevilla, Real Bettis…)
   y el de UEFA un club real de otra liga europea del registro.
   Capturas en artifacts/visual/copa-*.png. Sale con código 1 si hay errores.
   Uso: node tools/visual/smoke-copa.mjs [url] */
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));
if (!executablePath) throw new Error('No Chrome/Edge');

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });
const check = (cond, msg) => { console.log((cond ? ' PASS ' : ' FAIL ') + msg); if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
// el selector de temporada vive en un panel plegable: abrirlo primero
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
else errors.push('no existe el botón de temporada 2000/2001');
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

/* --- el payload de arranque trae las bolsas reales --- */
const boot = await page.evaluate(() => ({
  booted: PCF.packboot.booted(),
  season: PCF.DATA.season,
  segunda: (PCF.DATA.segundaTeams || []).map((t) => `${t.name} (${t.strength})`),
    uefa: (PCF.DATA.uefaTeams || []).map((t) => `${t.name} [${t.country || '?'}] ${t.euro || '?'} t${t.tier} (${t.strength})`),
}));
console.log('=== BOLSA DE COPA (segunda real 2000/01) ===');
boot.segunda.forEach((s) => console.log('  ', s));
console.log('=== BOLSAS EUROPEAS (dos pisos: ucl fuerte / uefa resto) ===');
boot.uefa.forEach((s) => console.log('  ', s));

check(boot.booted, 'packboot arrancó con payload real');
// Genéricos de data.js: 8 de segunda y 11 de UEFA con ids fijos ANK/AMI/WOB…
check(boot.segunda.length > 8, `segundaTeams trae ${boot.segunda.length} reales (genéricos serían 8)`);
check(boot.segunda.some((s) => s.includes('Atlético Madrilejos')), 'la bolsa de copa trae al Atlético Madrilejos (el Atlético real jugaba Segunda en 2000/01)');
check(boot.segunda.some((s) => s.includes('Zevilla')), 'la bolsa de copa trae al Zevilla FC (Sevilla real, Segunda 2000/01)');
check(!boot.segunda.some((s) => s.includes('Salamanca')), 'la bolsa de copa no trae genéricos de data.js (Salamanca)');
check(boot.uefa.length > 11, `uefaTeams trae ${boot.uefa.length} reales (genéricos serían 11)`);
check(!boot.uefa.some((s) => s.includes('Ankaragücü') || s.includes('Amica')), 'la bolsa de UEFA no trae genéricos de data.js (Ankaragücü/Amica)');
check(boot.uefa.some((s) => s.includes(' ucl ')) && boot.uefa.some((s) => s.includes(' uefa ')), 'la bolsa europea se reparte en dos pisos (ucl y uefa)');
check(boot.uefa.some((s) => s.includes('t0')) && boot.uefa.some((s) => s.includes('t4')), 'la bolsa europea cubre los tiers 0 y 4');

/* --- jugar evento a evento hasta la primera eliminatoria de cada copa --- */
const vistos = [];   // cronología de eventos jugados
let capUEFA = null;  // primera eliminatoria europea (la del piso del usuario)
const euroComp = await page.evaluate(() => PCF.league.state.euroComp || 'uefa');
console.log('=== el club del usuario disputa:', euroComp, '===');
check(euroComp === 'ucl', 'el Madrid (top de fuerza) disputa la Champions League');
let capCOPA = null;  // primera eliminatoria Copa
const tiro = await page.evaluate(() => { try { PCF.league.state; return true; } catch (e) { return false; } });
check(tiro, 'hay estado de liga en marcha');

for (let paso = 0; paso < 40 && (!capUEFA || !capCOPA); paso++) {
  const ev = await page.evaluate(() => {
    const L = PCF.league, s = L.state;
    const i = L.nextPlayable(s.ev);
    if (i >= L.EVENTS.length) return { fin: true };
    const fx = L.fixtureAt(i);
    if (!fx) return { fin: true };
    const U = L.U;
    const rival = L.team(fx.h === U ? fx.a : fx.h);
    return {
      i, comp: fx.comp, label: fx.label, round: fx.event.round,
      rival: rival.name, rivalId: rival.id, home: fx.h === U,
    };
  });
  if (ev.fin) { fails.push('se acabó el calendario antes de ver ambas copas'); break; }
  console.log(`--- evento ${ev.i}: ${ev.comp} ${ev.label} vs ${ev.rival}`);
  vistos.push(ev);

  // jugar el partido por la interfaz: previa → resultado rápido → continuar
  await page.locator('#btn-play').first().click();
  await page.waitForTimeout(1100);
  if ((ev.comp === 'copa' && !capCOPA) || (ev.comp === euroComp && !capUEFA)) {
    await page.screenshot({ path: `${outDir}/copa-previa-${ev.comp}.png` });
    // la previa debe nombrar al rival real
    const txt = await page.evaluate(() => document.getElementById('modal-body')?.textContent || '');
    if (!txt.includes(ev.rival)) fails.push(`la previa de ${ev.comp} no nombra al rival ${ev.rival}`);
  }
  const quick = page.locator('button:has-text("Resultado rápido")').first();
  if (!(await quick.count())) { fails.push('no está el botón de resultado rápido'); break; }
  await quick.click();
  await page.waitForTimeout(1600);

  const post = await page.evaluate((evv) => {
    const L = PCF.league, s = L.state;
    const jugado = s.played[evv.i];
    const out = { marcador: jugado ? `${jugado.hg}-${jugado.ag}` : null, ev: s.ev };
    if (evv.comp !== 'liga') {
      const tie = s.cups[evv.comp].ties[evv.round];
      if (tie) {
        const r = L.team(tie.opp);
        out.tie = {
          comp: evv.comp, round: evv.round, opp: r.name, oppId: tie.opp,
          tier: r.tier, strength: r.strength, country: r.country || null,
          league: r.league || null, winner: tie.winner, legs: tie.legs.length,
        };
      }
    }
    return out;
  }, ev);
  console.log(`    marcador ${post.marcador}`);

  if (ev.comp === euroComp && !capUEFA && post.tie) capUEFA = { ...post.tie, label: ev.label };
  if (ev.comp === 'copa' && !capCOPA && post.tie) capCOPA = { ...post.tie, label: ev.label };

  // continuar al despacho
  const cont = page.locator('#modal [data-action="close"]').first();
  if (await cont.count()) await cont.click();
  await page.waitForTimeout(700);
}

console.log('=== CRONOLOGÍA (' + vistos.length + ' eventos) ===');
vistos.forEach((v) => console.log(`  ${String(v.i).padStart(2)} ${v.comp.padEnd(5)} ${v.label.padEnd(24)} vs ${v.rival}`));
console.log('=== PRIMERA ELIMINATORIA UEFA ===');
console.log(JSON.stringify(capUEFA, null, 1));
console.log('=== PRIMERA ELIMINATORIA COPA ===');
console.log(JSON.stringify(capCOPA, null, 1));

/* --- verificación de las eliminatorias --- */
check(capUEFA, 'se llegó a la 1ª ronda europea');
if (capUEFA) {
  const enBolsa = await page.evaluate((id) => (PCF.DATA.uefaTeams || []).some((t) => t.id === id), capUEFA.oppId);
  check(enBolsa, `el rival europeo ${capUEFA.opp} está en la bolsa uefaTeams`);
  check(capUEFA.tier === 0, `la 1ª ronda europea es contra tier 0 (salió tier ${capUEFA.tier})`);
  check(capUEFA.country && capUEFA.country !== 'España', `el rival europeo es extranjero (${capUEFA.country})`);
}
check(capCOPA, 'se llegó a dieciseisavos de Copa');
if (capCOPA) {
  const enBolsa = await page.evaluate((id) => (PCF.DATA.segundaTeams || []).some((t) => t.id === id), capCOPA.oppId);
  check(enBolsa, `el rival de Copa ${capCOPA.opp} está en la bolsa segundaTeams`);
  check(capCOPA.league === 'Segunda División', `el rival de Copa es de Segunda División ("${capCOPA.league}")`);
  check(capCOPA.strength < 60, `el rival de Copa es más flojo que la media de primera (str ${capCOPA.strength})`);
  // en casa del segunda (partido único): el usuario juega fuera
  const primera = vistos.find((v) => v.comp === 'copa');
  check(primera && primera.home === false, 'el dieciseisavos a partido único se juega en casa del equipo de Segunda');
}

// captura final del despacho tras la copa
await page.screenshot({ path: `${outDir}/copa-despacho.png` });

console.log('=== ERRORES JS (' + errors.length + ') ===');
errors.slice(0, 8).forEach((e) => console.log(' ·', e));
console.log('=== FALLOS FUNCIONALES (' + fails.length + ') ===');
fails.forEach((f) => console.log(' ·', f));
await browser.close();
process.exit(errors.length + fails.length ? 1 : 0);
