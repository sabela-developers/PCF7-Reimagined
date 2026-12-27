/* captura-factory.mjs — capturas de aprobación de una pantalla de la
   factory sobre el fixture canónico (Málaga CF, La Liga 2000/2001) a
   1920×1080 y 1440×900 en docs/factory/capturas/.

   Uso: node tools/visual/captura-factory.mjs <slug> [url] [prep]
   slug: etiqueta del archivo (f03-paneles → f03-paneles-1920.png).
   prep: 'feed' = 5 jornadas sembradas + popover del médico abierto
         (la captura de F-03: franjas + popover con accesos).
         'vacante' = segundo entrenador borrado en staff2 + popover
         abierto (la captura de F-04: «Función sin cubrir» + Contratar).
         'ventas' = 3 transferibles marcados + jornada con pct=100 para
         que lleguen ofertas, y Fichar abierto en la pestaña Salidas
         (la captura de F-05: mercado saliente con ofertas vivas).
         'contra' = mismo prep que 'ventas' pero rellena el input de
         contraoferta de la primera oferta abierta (la captura de F-06:
         Salidas con la contraoferta a medio escribir).
         'negociar' = modal de negociación abierto sobre una entrada del
         mercado con una contraoferta ya en el historial de rondas (la
         captura de F-07: cabecera + tramo de club + conversación). */
import { launchBrowser, newHarnessPage, bootPartida, avanzarJornadas, PRNG_SRC } from './lib-fixture.mjs';
import { mkdir } from 'node:fs/promises';

const slug = process.argv[2] || 'captura';
const url = process.argv[3] || 'http://127.0.0.1:5173/';
const prep = process.argv[4] || 'feed';
const outDir = 'docs/factory/capturas';
await mkdir(outDir, { recursive: true });

const browser = await launchBrowser();
const errores = [];

for (const [w, h, tag] of [[1920, 1080, '1920'], [1440, 900, '1440']]) {
  const { page, errors } = await newHarnessPage(browser, { width: w, height: h });
  const boot = await bootPartida(page, { url, sink: { errors } });
  if (!boot.booted) { console.log(`[${tag}] no arrancó el pack`); await page.close(); continue; }

  if (prep === 'feed') {
    /* jornadas para poblar el feed (lesión, caja, ofertas de arranque)
       y un re-render del strip para pintar las franjas */
    await avanzarJornadas(page, 5, { seed: 7 });
    await page.click('[data-open="empleados"]');
    await page.waitForSelector('#screen:not([hidden])', { timeout: 10000 });
    const back = page.locator('.scr__foot .scr__back:visible');
    if (await back.count()) await back.first().click();
    else await page.keyboard.press('Escape');
    await page.waitForSelector('#screen', { state: 'hidden', timeout: 10000 });
    await page.waitForTimeout(300);
    /* popover del médico: si no tiene cola tras las jornadas cae al
       director, que siempre lleva las ofertas de cesión del arranque */
    const rol = await page.evaluate(() =>
      PCF.league.deskFeed('medico').length ? 'medico' : 'director');
    await page.click(`[data-staff="${rol}"]`);
    await page.waitForSelector('#feedpop:not([hidden])', { timeout: 5000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'vacante') {
    /* puesto sin cubrir por cirugía y re-render del strip */
    await page.evaluate(() => { delete PCF.league.state.staff2.segundo; });
    await page.click('[data-open="empleados"]');
    await page.waitForSelector('#screen:not([hidden])', { timeout: 10000 });
    const back = page.locator('.scr__foot .scr__back:visible');
    if (await back.count()) await back.first().click();
    else await page.keyboard.press('Escape');
    await page.waitForSelector('#screen', { state: 'hidden', timeout: 10000 });
    await page.waitForTimeout(300);
    await page.click('[data-staff="segundo"]');
    await page.waitForSelector('#feedpop:not([hidden])', { timeout: 5000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'ventas' || prep === 'contra') {
    /* tres transferibles + jornada con probabilidad forzada para que el
       mercado conteste en la captura (cirugía de configuración, no de
       azar — la semilla fija la partida como en los smokes) */
    await page.evaluate(([src]) => {
      eval(src);
      const L = PCF.league, s = L.state;
      const libres = s.squad.filter(p => !p.loanFrom).slice(0, 3);
      libres.forEach(p => L.transferList(p.id));
      const sales = STAFFDEF.SALES, bak = sales.pct;
      sales.pct = 100;
      const real = Math.random;
      Math.random = mulberry32(7);
      try {
        const r0 = (s.results || []).length;
        let n = 0;
        while (n < 15 && (s.results || []).length === r0) { if (!L.playNext()) break; n++; }
      } finally { sales.pct = bak; Math.random = real; }
    }, [PRNG_SRC]);
    await page.click('[data-open="fichar"]');
    await page.waitForSelector('#modal-body .opt-tab[data-arg="salidas"]', { timeout: 10000 });
    await page.click('.opt-tab[data-arg="salidas"]');
    await page.waitForTimeout(500);
    if (prep === 'contra') {
      /* la primera oferta abierta con su contraoferta a medio teclear:
         el input propone por encima de la cifra recibida */
      const inp = page.locator('input[data-counter]').first();
      if (await inp.count()) {
        const oid = await inp.getAttribute('data-counter');
        const pedida = await page.evaluate(id => {
          const o = PCF.league.state.transfers.offers.find(x => x.id === id);
          const eu = PCF.mgr && PCF.mgr.get('euros');
          const k = PCF.moneyEraK ? PCF.moneyEraK() : 1;
          const v = Math.round(o.amount * 1.15 / 5) * 5;
          return eu ? Math.round(v * k / 166.386 * 10) / 10 : Math.round(v * k);
        }, oid);
        if (pedida) await inp.fill(String(pedida));
      }
      await page.waitForTimeout(250);
    }
  }

  if (prep === 'negociar') {
    /* abre la negociación de una entrada asequible y lanza una puja por
       debajo de la petición: el historial llega a la captura con la
       contraoferta narrada */
    await page.evaluate(([src]) => {
      eval(src);
      const L = PCF.league, s = L.state;
      s.budget = Math.max(s.budget, 4000);
      s.money = Math.max(s.money, 4000);
      const t = (PCF.DATA.transfers || []).find(x => !(s.signed || []).includes(x.id)
        && x.price * 1.4 <= s.budget && (typeof x.repOrigen !== 'number' || x.repOrigen < 78));
      if (!t) return;
      const real = Math.random;
      Math.random = mulberry32(7);
      try {
        const n = L.negotiationOpen(t.id);
        if (n && n.status === 'open') L.negotiationOffer(n.id, Math.round(n.ask * 0.85), { terms: 1, sellOn: 0 });
      } finally { Math.random = real; }
    }, [PRNG_SRC]);
    await page.click('[data-open="fichar"]');
    await page.waitForSelector('#modal-body [data-open="negociar"]', { timeout: 10000 });
    const tid = await page.evaluate(() => {
      const n = (PCF.league.state.negotiations || []).find(x => x.status === 'open');
      return n ? n.tid : null;
    });
    if (tid) {
      await page.click(`#modal-body [data-open="negociar"][data-arg="${tid}"]`);
      await page.waitForSelector('#modal-body .neg__pane', { timeout: 8000 });
      await page.waitForTimeout(400);
    }
  }

  await page.screenshot({ path: `${outDir}/${slug}-${tag}.png` });
  console.log(`[${tag}] → ${outDir}/${slug}-${tag}.png`);
  errores.push(...errors.map(e => `[${tag}] ${e}`));
  await page.close();
}

await browser.close();
if (errores.length) { console.log('ERRORES:'); errores.forEach(e => console.log(' -', e)); process.exit(1); }
console.log('OK');
