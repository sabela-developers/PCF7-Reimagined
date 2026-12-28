/* lib-fixture.mjs — partida de prueba FIJA para los harnesses (factory F-00).
   Centraliza lo que cada smoke repetía a mano:
     - resolución del ejecutable Chrome/Edge y página con colectores
       (errors de consola/pageerror + fails de aserciones + check()).
     - bootPartida(): launcher → setup → teamsel (año + club) → recarga
       con payload; devuelve el diagnóstico de arranque.
     - sembrar()/restaurarRandom(): Math.random determinista (mulberry32,
       el mismo que ya usaba smoke-tactica-real) para partidas
       reproducibles y capturas comparables.
     - avanzarJornadas(): N jornadas headless con una única semilla —
       la «jornada fija» del fixture.
     - grabarFixture()/cargarFixture(): save documentado.
       Formato del archivo: { meta:{season,team,club,ev,jornada,fecha},
       state:<S serializado SIN careerId> }. El careerId se elimina al
       grabar para que cualquier carrera adopte el fixture (load() es
       tolerante cuando falta en el save); adoptLoaded() lo estampa con
       la carrera viva. La inyección escribe la clave legada y limpia el
       marcador de hueco actual, así load() cae siempre en el fixture.
   Uso típico:
     const { page, errors, fails, check } = await harness();
     const boot = await bootPartida(page, { url });
     await avanzarJornadas(page, 3, { seed: 7 });
   Fixture canónico de la línea: Málaga CF (Q8857), La Liga 2000/2001. */
import { existsSync } from 'node:fs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

export const FIXTURE = Object.freeze({ year: '2000/2001', club: 'Q8857', clubName: 'Málaga' });

export const PRNG_SRC = `var mulberry32 = a => function () {
  a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};`;

export function findBrowser() {
  const exe = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ].filter(Boolean).find((c) => existsSync(c));
  if (!exe) throw new Error('No Chrome/Edge');
  return exe;
}

export async function launchBrowser(opts = {}) {
  return chromium.launch({ executablePath: findBrowser(), headless: opts.headless !== false });
}

/* Página con el set de colectores estándar: errors (console/pageerror),
   fails (aserciones) y check(cond, msg). viewport 1600×900 por defecto,
   el marco habitual de los smokes. */
export async function newHarnessPage(browser, { width = 1600, height = 900 } = {}) {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [], fails = [];
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180));
  });
  const check = (cond, msg) => { if (!cond) fails.push(msg); };
  return { page, errors, fails, check };
}

/* Atajo de una línea: navegador + página + colectores. */
export async function harness(opts = {}) {
  const browser = await launchBrowser(opts);
  const hp = await newHarnessPage(browser, opts);
  return { browser, ...hp };
}

/* Abrir una pantalla/sección por la delegación de clics real del motor:
   botón sintético data-open — la misma vía que usa un menú. Vale para
   destinos sin fila propia en el desk (la bandeja, que se abre desde el
   feed, o cualquier pantalla interior). */
export async function openVia(page, name, arg = null) {
  await page.evaluate(([n, a]) => {
    const b = document.createElement('button');
    b.dataset.open = n; if (a) b.dataset.arg = a;
    document.body.appendChild(b); b.click(); b.remove();
  }, [name, arg]);
  await page.waitForTimeout(500);
}

/* Boot completo hasta el despacho: launcher → Liga Manager → setup →
   teamsel → temporada → club → SEGUIR → recarga con payload.
   year: etiqueta de temporada ('2000/2001') o null para la que venga.
   club: 'first' | QID ('Q8857' → [data-ts="club:Q8857"]) | texto del
   nombre (hasText). enTeamsel(page), si se pasa, corre tras elegir la
   temporada y antes del club (para capturas del selector). Devuelve el
   diagnóstico post-arranque; los problemas de navegación van a
   sink.errors si se pasa. */
export async function bootPartida(page, { url, year = FIXTURE.year, club = FIXTURE.club, sink = null, enTeamsel = null } = {}) {
  const err = (m) => { if (sink && sink.errors) sink.errors.push(m); };
  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(900);
  await page.locator('[data-lmod="manager"]').first().click();
  await page.waitForTimeout(800);
  await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
  await page.waitForTimeout(1800);
  const ypanel = page.locator('[data-ts="ypanel"]').first();
  if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(500); }
  if (year) {
    const yr = page.locator(`[data-ts="year:${year}"]`).first();
    if (await yr.count()) { await yr.click(); await page.waitForTimeout(800); }
    else err(`no existe el botón de temporada ${year}`);
  }
  if (enTeamsel) await enTeamsel(page);
  let c;
  if (club === 'first' || club == null) c = page.locator('.ts-club').first();
  else if (/^Q\d+$/.test(club)) c = page.locator(`[data-ts="club:${club}"]`).first();
  else c = page.locator('.ts-club', { hasText: club }).first();
  if (!(await c.count())) c = page.locator('.ts-club').first();
  await c.click();
  await page.waitForTimeout(450);
  await page.locator('[data-ts="go"]').first().click();
  await page.waitForTimeout(7000);
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1000);
  return page.evaluate(() => ({
    booted: PCF.packboot.booted(), season: PCF.DATA.season, team: PCF.DATA.userTeam,
    league: PCF.DATA.leagueName, ev: PCF.league.state.ev, careerId: PCF.DATA.careerId || null,
  }));
}

/* Math.random determinista en la página: a partir de la llamada todo el
   sim usa la serie mulberry32(seed). Llamar justo antes del gesto que se
   quiere reproducir (clic de «Resultado rápido», playNext…). */
export async function sembrar(page, seed) {
  await page.evaluate(([src, s]) => {
    eval(src); // define mulberry32 en la página
    if (!window.__realRandom) window.__realRandom = Math.random;
    Math.random = mulberry32(s);
  }, [PRNG_SRC, seed]);
}

export async function restaurarRandom(page) {
  await page.evaluate(() => { if (window.__realRandom) { Math.random = window.__realRandom; delete window.__realRandom; } });
}

/* Avance determinista de N jornadas por la vía del sim (no la UI): una
   única semilla alimenta los N playNext seguidos, así (seed, n) fija el
   estado de la liga jornada a jornada. Devuelve marcador, goles y ev. */
export async function avanzarJornadas(page, n, { seed = 1 } = {}) {
  return page.evaluate(([src, s, count]) => {
    eval(src);
    const L = PCF.league;
    const realRandom = Math.random;
    Math.random = mulberry32(s);
    const jornadas = [];
    for (let i = 0; i < count; i++) {
      const m = L.playNext();
      if (!m) { jornadas.push(null); break; }
      jornadas.push({
        h: m.h, a: m.a, sh: m.sh, sa: m.sa,
        events: (m.events || []).length,
      });
    }
    Math.random = realRandom;
    return { ev: L.state.ev, jornadas };
  }, [PRNG_SRC, seed, n]);
}

/* Graba la partida viva como fixture documentado: {meta, state} sin
   careerId (adopción tolerante por cualquier carrera al cargar). */
export async function grabarFixture(page, file) {
  const fx = await page.evaluate(() => {
    const L = PCF.league, D = PCF.DATA;
    const s = JSON.parse(JSON.stringify(L.state));
    delete s.careerId;
    const team = (D.teams || []).find((t) => t.id === D.userTeam);
    return {
      meta: {
        season: D.season, team: D.userTeam, club: team ? team.name : '',
        league: D.leagueName, ev: L.state.ev,
        fecha: new Date().toISOString().slice(0, 10),
      },
      state: s,
    };
  });
  await mkdir(file.replace(/[\\/][^\\/]+$/, '') || '.', { recursive: true });
  await writeFile(file, JSON.stringify(fx), 'utf8');
  return fx.meta;
}

/* Inyecta un fixture grabado: limpia el marcador de hueco actual, escribe
   el estado en la clave legada de la temporada viva y pasa por load() —
   el mismo camino de migración que un save real (adoptLoaded estampa la
   carrera). Devuelve true si load() lo aceptó. */
export async function cargarFixture(page, file) {
  const fx = JSON.parse(await readFile(file, 'utf8'));
  const state = fx.state || fx; // tolerante con un S desnudo
  return page.evaluate((s) => {
    delete s.careerId;
    const key = PCF.DATA.saveKey || 'pcf7-temporada-99';
    try { localStorage.removeItem('pcf7-current'); } catch (e) {}
    localStorage.setItem(key, JSON.stringify(s));
    return PCF.league.load();
  }, state);
}
