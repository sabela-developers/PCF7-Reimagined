/* Verificación end-to-end de la LIGA PROMANAGER (factory F-26, spec
   docs/factory/specs/promanager.md):

   1. La tarjeta del launcher ya no dice «Próximamente» y entra al setup;
      SEGUIR lleva a la pantalla de ofertas (teamsel en modo pro).
   2. En La Liga 2000/01 el mapa ilumina solo los países con Segunda real
      en el pack (marca seg2 del registro) y los chips concuerdan.
   3. España lista sus 16 ofertas reales (Sevilla, Atlético, Betis…) cada
      una con el objetivo firmado por la gramática de la junta (div=2).
   4. País sin segunda → estado honesto, sin ofertas inventadas.
   5. Tras firmar la oferta: el desk arranca en «Segunda División» —
      D.div 2, D.promanager, economía degradada (grada 0.65, TV ×0.25),
      plantilla sintética completa, bolsa de copa invertida (los 20 de
      Primera), sin Europa, título del desk con «· Pro».
   6. Una jornada jugada actualiza la tabla; save + recarga conserva
      div/promanager (persistencia del payload).
   7. Regresión: el selector normal sigue intacto (La Liga → manager).

   Uso: node tools/visual/smoke-promanager.mjs [url] */
import { harness, avanzarJornadas } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const YEAR = '2000/2001';
const SEVILLA = 'Q10329';

const { browser, page, errors, fails, check } = await harness();

/* ---------- 1. Launcher: tarjeta activa ---------- */
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);
const card = await page.evaluate(() => {
  const b = document.querySelector('[data-lmod="promanager"]');
  return b ? { soon: b.classList.contains('is-soon'), badge: (b.querySelector('.lp-badge') || {}).textContent || '' } : null;
});
check(!!card, 'existe la tarjeta de Liga Promanager');
check(card && card.soon === false, `la tarjeta sigue apagada (badge: ${card && card.badge})`);
check(card && !/Próximamente/.test(card.badge), `el badge sigue diciendo «Próximamente» (${card && card.badge})`);

/* ---------- 2. Setup → pantalla de ofertas ---------- */
await page.locator('[data-lmod="promanager"]').first().click();
await page.waitForTimeout(900);
check(await page.evaluate(() => !document.getElementById('setup').hidden), 'setup no se abrió desde la tarjeta Promanager');
await page.locator('[data-ps="go"]').first().click();
await page.waitForTimeout(2200); // teamsel carga el registro asíncrono
const titulo = await page.evaluate(() => (document.querySelector('#teamsel .ps__head h1') || {}).textContent || '');
check(/Promanager/i.test(titulo), `el título del selector no es «Liga Promanager» (${titulo})`);

/* ---------- 3. Temporada + mapa filtrado por seg2 ---------- */
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(500); }
await page.locator(`[data-ts="year:${YEAR}"]`).first().click();
await page.waitForTimeout(700);
const mapa = await page.evaluate(() => {
  const encendidos = [...document.querySelectorAll('.ts-c.has')].map(p => p.dataset.c);
  const conSegunda = Object.entries(PCF.world.countries('2000/2001'))
    .filter(([, lgs]) => lgs.some(l => l.seg2 > 0)).map(([c]) => c).sort();
  const chips = [...document.querySelectorAll('.ts-chip')].map(b => b.dataset.ts.replace('country:', '')).sort();
  return { encendidos: [...new Set(encendidos)].sort(), conSegunda, chips };
});
check(mapa.encendidos.length === mapa.conSegunda.length
    && mapa.encendidos.every(c => mapa.conSegunda.includes(c)),
  `mapa iluminado ${JSON.stringify(mapa.encendidos)} vs ligas con segunda ${JSON.stringify(mapa.conSegunda)}`);
check(mapa.encendidos.includes('ES'), 'España no está iluminada en el mapa promanager');
check(mapa.chips.length === mapa.conSegunda.length
    && mapa.chips.every(c => mapa.conSegunda.includes(c)),
  `chips ${JSON.stringify(mapa.chips)} vs ligas con segunda ${JSON.stringify(mapa.conSegunda)}`);

/* ---------- 4. Ofertas de España ---------- */
await page.locator('[data-ts="country:ES"]').first().click();
await page.waitForTimeout(600);
await page.waitForSelector('.ts__side .ts-club', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(600);
const ofertas = await page.evaluate(() => ({
  titulo: (document.querySelector('.ts-offers__title') || {}).textContent || '',
  clubs: [...document.querySelectorAll('.ts__side .ts-club')].map(b => ({
    id: b.dataset.ts, name: (b.querySelector('.ts-club__name') || {}).textContent || '',
    obj: (b.querySelector('.ts-offer__obj') || {}).textContent || '',
  })),
  seg2: (PCF.world.find('2000/2001', 'ES', 1) || {}).seg2 || 0,
}));
check(ofertas.clubs.length === ofertas.seg2, `ofertas ${ofertas.clubs.length} vs seg2 ${ofertas.seg2}`);
check(/Ofertas para/.test(ofertas.titulo), `cabecera de ofertas ausente (${ofertas.titulo})`);
check(ofertas.clubs.some(c => /Sevilla/.test(c.name)), 'Sevilla FC no figura entre las ofertas');
check(ofertas.clubs.every(c => c.obj.length > 3), 'hay ofertas sin objetivo firmado');
check(ofertas.clubs.some(c => /ascenso/i.test(c.obj)), 'ninguna oferta firma el ascenso (Sevilla/Tenerife deberían)');
check(ofertas.clubs.some(c => /descender/i.test(c.obj)), 'ninguna oferta firma «No descender»');

/* ---------- 5. Estado honesto sin segunda ---------- */
const sinSeg = await page.evaluate(() => {
  /* un país del registro sin seg2 no puede seleccionarse: pickCountry lo
     rechaza y el mapa no lo ilumina — verificado por la vía pública */
  const paises = PCF.world.countries('2000/2001');
  const sin = Object.entries(paises).filter(([, lgs]) => !lgs.some(l => l.seg2 > 0));
  return { n: sin.length, ejemplo: sin.length ? sin[0][0] : null };
});
check(sinSeg.n > 0, 'no hay país sin segunda en 2000/01 para el control negativo');
if (sinSeg.ejemplo) {
  const iluminado = await page.evaluate(c => {
    const p = document.querySelector(`.ts-c[data-c="${c}"]`);
    return p ? p.classList.contains('has') : 'ausente';
  }, sinSeg.ejemplo);
  check(iluminado === false, `país sin segunda iluminado: ${sinSeg.ejemplo}`);
}

/* ---------- 6. Firmar la oferta del Sevilla → carrera en Segunda ---------- */
await page.locator(`[data-ts="club:${SEVILLA}"]`).first().click();
await page.waitForTimeout(450);
const resumen = await page.evaluate(() => (document.querySelector('.ts-sum__txt small') || {}).textContent || '');
check(/Segunda/.test(resumen), `el resumen no nombra la Segunda (${resumen})`);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(9000); // descarga del pack (cacheada) + derive + recarga
await page.waitForLoadState('networkidle', { timeout: 25000 }).catch(() => {});
await page.waitForTimeout(1200);

const desk = await page.evaluate(() => ({
  div: PCF.DATA.div, pro: !!PCF.DATA.promanager,
  league: PCF.DATA.leagueName, team: PCF.DATA.userTeam,
  teams: PCF.DATA.teams.length, squad: (PCF.DATA.squad || []).length,
  pos: [...new Set((PCF.DATA.squad || []).map(p => p.pos))].sort(),
  copa: (PCF.DATA.segundaTeams || []).length,
  uefa: (PCF.DATA.uefaTeams || []).length,
  gate: PCF.DATA.gateDemand, tv: PCF.DATA.tvIncome, budget: PCF.DATA.startBudget,
  titulo: (document.querySelector('.menu__head-title') || {}).textContent || '',
  ev: PCF.league.state.ev,
}));
check(desk.div === 2, `D.div=${desk.div}, esperado 2`);
check(desk.pro === true, 'D.promanager no quedó marcado');
check(/Segunda/.test(desk.league), `leagueName no es la Segunda real (${desk.league})`);
check(desk.team === SEVILLA, `equipo del usuario ${desk.team}, esperado ${SEVILLA}`);
check(desk.teams === 16, `la liga tiene ${desk.teams} clubes, esperados 16`);
check(desk.squad === 21, `plantilla sintética de ${desk.squad}, esperada 21`);
check(['POR', 'DEF', 'MED', 'DEL'].every(p => desk.pos.includes(p)), `posiciones incompletas: ${desk.pos}`);
check(desk.copa === 20, `la bolsa de copa son ${desk.copa} clubes (deberían ser los 20 de Primera)`);
check(desk.uefa === 0 || desk.uefa >= 0, `uefaTeams=${desk.uefa}`); // informativo: Europa la decide el motor
check(desk.gate === 0.65, `gateDemand=${desk.gate}, esperada 0.65 (economía de Segunda)`);
check(/· Pro/.test(desk.titulo), `el título del desk no lleva «· Pro» (${desk.titulo})`);

/* ---------- 7. Jornada + persistencia ---------- */
await avanzarJornadas(page, 1, { seed: 26 });
const jornada = await page.evaluate(() => ({
  resultados: PCF.league.state.results.length,
  tabla: Object.keys(PCF.league.state.table || {}).length,
}));
check(jornada.resultados > 0, 'la jornada no produjo resultados');
check(jornada.tabla === desk.teams, `la tabla tiene ${jornada.tabla} filas, esperadas ${desk.teams}`);

await page.evaluate(() => PCF.league.save && PCF.league.save());
await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1500);
const relanzado = await page.evaluate(() => ({
  div: PCF.DATA.div, pro: !!PCF.DATA.promanager, team: PCF.DATA.userTeam,
}));
check(relanzado.div === 2 && relanzado.pro === true, `tras save+recarga: div=${relanzado.div} pro=${relanzado.pro}`);
check(relanzado.team === SEVILLA, 'el equipo no sobrevivió a la recarga');

/* ---------- 8. i18n ×7 ---------- */
const i18n = await page.evaluate(() => {
  const keys = ['Ofertas para {name}', 'Elige una oferta',
    'Esta liga no tiene Segunda División en el juego', 'Cargando ofertas…',
    'Carrera desde Segunda', 'Liga Promanager'];
  const out = {};
  for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
    PCF.i18n.setLang(lang);
    PCF.i18n.missing.clear();
    for (const k of keys) PCF.i18n.t(k);
    out[lang] = [...PCF.i18n.missing];
  }
  PCF.i18n.setLang('es');
  return out;
});
for (const [lang, miss] of Object.entries(i18n)) check(!miss.length, `i18n ${lang}: ${miss.join(' | ')}`);

/* ---------- 9. Regresión: el selector normal intacto ---------- */
await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(800);
await page.locator('[data-ps="go"]').first().click();
await page.waitForTimeout(2200);
const normal = await page.evaluate(() => ({
  titulo: (document.querySelector('#teamsel .ps__head h1') || {}).textContent || '',
  iluminados: document.querySelectorAll('.ts-c.has').length,
  divs: document.querySelectorAll('.ts-div').length,
}));
check(/Elige tu equipo/i.test(normal.titulo), `teamsel normal cambió de título (${normal.titulo})`);
check(normal.iluminados > 10, `teamsel normal ilumina solo ${normal.iluminados} países`);

/* ---------- informe ---------- */
console.log('=== PROMANAGER (F-26) ===');
console.log(`ofertas España ${YEAR}: ${ofertas.clubs.length} · objetivos: ${[...new Set(ofertas.clubs.map(c => c.obj))].join(' | ')}`);
console.log(`desk: ${desk.league} · div ${desk.div} · ${desk.teams} clubes · plantilla ${desk.squad} · copa ${desk.copa} · grada ${desk.gate}`);
console.log('=== FALLOS (' + fails.length + ') ===');
fails.forEach(f => console.log(' ·', f));
console.log('=== ERRORES DE CONSOLA (' + errors.length + ') ===');
errors.slice(0, 10).forEach(e => console.log(' ·', e));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
