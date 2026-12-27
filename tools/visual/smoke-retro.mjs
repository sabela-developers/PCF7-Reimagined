/* Verificación de temporada retro (2000/01) + simulación de partido.
   Flujo: launcher → setup → teamsel → año 00/01 → Real Madrid → SEGUIR →
   despacho → SEGUIR (jugar partido) → capturar resultado.
   Arranque por lib-fixture (factory F-00). */
import { mkdir } from 'node:fs/promises';
import { harness, bootPartida } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const { browser, page, errors } = await harness();

await bootPartida(page, {
  url, year: '2000/2001', club: 'Real Madrid', sink: { errors },
  enTeamsel: (p) => p.screenshot({ path: `${outDir}/retro-teamsel.png` }),
});

const diag = await page.evaluate(() => ({
  booted: PCF.packboot.booted(),
  season: PCF.DATA.season,
  league: PCF.DATA.leagueName,
  userTeam: PCF.DATA.teams.find((t) => t.id === PCF.DATA.userTeam)?.name,
  teams: PCF.DATA.teams.length,
  squad: PCF.DATA.squad.map((p) => `${p.num} ${p.name} [${p.short}] (${p.pos} ${p.med})`),
  opponents: PCF.DATA.teams.slice(0, 6).map((t) => t.name),
  transfers: PCF.DATA.transfers.slice(0, 5).map((tr) => `${tr.name} [${tr.short}]`),
}));
console.log('=== ARRANQUE RETRO ===');
console.log(JSON.stringify(diag, null, 1));
await page.screenshot({ path: `${outDir}/retro-desk.png` });

// Verificación del bug 4 (nombres): shorts y formato display del Madrid 00/01
const nameChecks = await page.evaluate(() => {
  const squad = PCF.DATA.squad;
  const byName = (frag) => squad.find((p) => p.name.includes(frag) || p.short.includes(frag));
  const rc = byName('Roberto Carlos');
  const guti = byName('Guti');
  const casillas = byName('CASILLAS') || byName('Casillas');
  const raul = squad.find((p) => p.name === 'Raúl');
  const makelele = byName('Makélélé') || byName('MAKÉLÉLÉ');
  return {
    rc: rc && { name: rc.name, short: rc.short },
    guti: guti && { name: guti.name, short: guti.short },
    casillas: casillas && { name: casillas.name, short: casillas.short },
    raul: raul && { name: raul.name, short: raul.short },
    makelele: makelele && { name: makelele.name, short: makelele.short },
    shortsLenMax: Math.max(...squad.map((p) => p.short.length)),
  };
});
console.log('=== NOMBRES (bug 4) ===');
console.log(JSON.stringify(nameChecks, null, 1));
const expect = (ok, msg) => { console.log((ok ? ' PASS ' : ' FAIL ') + msg); if (!ok) errors.push('nombres: ' + msg); };
expect(nameChecks.rc && nameChecks.rc.short === 'Roberto Carlos', `short de Roberto Carlos = "${nameChecks.rc && nameChecks.rc.short}"`);
expect(nameChecks.rc && nameChecks.rc.name === 'Roberto Carlos', `display de Roberto Carlos sin mayúsculas = "${nameChecks.rc && nameChecks.rc.name}"`);
expect(nameChecks.guti && nameChecks.guti.short !== 'Hernández', `short de Guti no es "Hernández" (es "${nameChecks.guti && nameChecks.guti.short}")`);
expect(nameChecks.casillas && nameChecks.casillas.short === 'Casillas', `short de Casillas = "${nameChecks.casillas && nameChecks.casillas.short}"`);
expect(nameChecks.casillas && nameChecks.casillas.name === 'Iker Casillas', `display de Casillas = "${nameChecks.casillas && nameChecks.casillas.name}"`);
expect(nameChecks.raul && nameChecks.raul.name === 'Raúl' && nameChecks.raul.short === 'Raúl', 'monónimo Raúl intacto');
expect(nameChecks.shortsLenMax <= 18, `short más largo ${nameChecks.shortsLenMax} chars <= 18`);

// Plantilla: formato display en vivo (captura para revisar desbordes)
await page.locator('[data-open="plantilla"]').first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/retro-plantilla.png` });
// las vistas son modales: hay que cerrar una antes de abrir la siguiente
await page.keyboard.press('Escape');
await page.waitForTimeout(700);

// Alineación: shorts en las etiquetas del campo
await page.locator('[data-open="alineacion"]').first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/retro-alineacion.png` });
// volver al despacho: las vistas son modales, Escape las cierra
await page.keyboard.press('Escape');
await page.waitForTimeout(700);

// Jugar el primer partido: botón SEGUIR del despacho
const play = page.locator('#btn-play').first();
if (await play.count()) {
  await play.click();
  await page.waitForTimeout(1500);
  // la previa ofrece resultado rápido: lo usamos para verificar la simulación
  const quick = page.locator('button:has-text("RESULTADO RÁPIDO"), button:has-text("Resultado rápido")').first();
  if (await quick.count()) { await quick.click(); }
  await page.waitForTimeout(6000);
  await page.screenshot({ path: `${outDir}/retro-match.png` });
  const state = await page.evaluate(() => {
    const s = PCF.league.state;
    const lm = s.lastMatch;
    return {
      ev: s.ev,
      played: Object.keys(s.played).length,
      score: lm ? `${lm.hg}-${lm.ag}` : null,
      goals: lm ? lm.events.filter((e) => e.type === 'goal').map((e) => `${e.min}' ${e.player || e.params.team || e.params.p}`) : [],
      cards: lm ? lm.events.filter((e) => e.type === 'card').map((e) => `${e.min}' ${e.params.p}`) : [],
      money: Math.round(s.money),
    };
  });
  console.log('=== TRAS SEGUIR ===');
  console.log(JSON.stringify(state, null, 1));
} else errors.push('no está el botón SEGUIR del despacho');

console.log('=== ERRORES (' + errors.length + ') ===');
errors.slice(0, 8).forEach((e) => console.log(' ·', e));
await browser.close();
process.exit(errors.length ? 1 : 0);
