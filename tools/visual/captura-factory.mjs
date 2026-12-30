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
         'contra' = mismo prep que 'ventas' pero abre la mesa vendedora
         (F-08) sobre la primera oferta: una contra respondida con la
         mejora narrada y el aviso del % de reventa pendiente (la
         captura de F-08: modal compartido de ventas).
         'negociar' = modal de negociación abierto sobre una entrada del
         mercado con una contraoferta ya en el historial de rondas (la
         captura de F-07: cabecera + tramo de club + conversación — y
         desde F-28 el select de recompra del vendedor).
         'agente' = negociación ya en el tramo del jugador (oferta
         aceptada): el bloque del agente con su comisión queda en la
         captura (la captura de F-28 §7-§9).
         'derechos' = una venta con recompra a favor ya pactada y un
         derecho del vendedor inyectado: Salidas abierto enseña el
         bloque «Derechos de recompra» con las dos direcciones (la
         captura de F-28 §13-§14).
         'finanzas' = crédito firmado + inversión a plazo viva y Caja
         abierta (la captura de F-09: bloque «Créditos e inversiones»
         con vivos + la banda «Previsión de caja» con vencimientos).
         'junta' = 5 jornadas sembradas + Decisiones abierto (la
         captura de F-11: bloque «La Junta» con objetivo, barra de
         confianza con lectura del asistente y comunicados).
         'cese' = 5 jornadas sembradas + cese por rendimiento en
         cirugía: SEGUIR abre la pantalla propia con el comunicado de
         la junta, el récord del mánager y la puerta a una carrera
         nueva (la captura de F-12).
         'futuro' = 5 jornadas sembradas + temporada cerrada por
         cirugía y la mesa de ofertas mezclada (renovación + llamadas
         de la liga y del extranjero): SEGUIR → fin → pantalla del
         futuro del mánager (la captura de F-13).
         'estadio' = 3 jornadas sembradas + una ampliación de grada
         adjudicada (merma en la tarjeta), cuota viva si el financiero
         la habilita y el césped castigado por cirugía: la pantalla
         llega a la captura con todas sus piezas (la captura de F-14).
         'premios' = temporada completa sembrada y SEGUIR hasta la
         pantalla de fin (la captura de F-15: la ceremonia del año —
         jugador, mánager y XI ideal — dentro del cierre).
         'campeon' = 5 jornadas + alirón matemático por cirugía de tabla
         y carrera con palmarés previo: la escena se abre sola al
         terminar el partido por la vía real (la captura de F-16:
         trofeo, titulares y el palmarés con la entrada nueva).
         'intl' = opción callUps encendida + la jornada previa al parón
         cerrada (los internacionales ya viajan) y Plantilla abierta
         con los chips INT y el estado «Con la selección» (la captura
         de F-17: las fechas FIFA vistas desde la plantilla).
             'pretemporada' = temporada simulada y transición REAL
         (continueSeason): la T+1 arranca con la pantalla de la fase
         ya auto-abierta — calendario de amistosos, pacto 3-5, precio
         de la presentación y la estimación del financiero (la
         captura de F-18).
         'mapa' = bolsa internacional al descubierto (como con un buen
         ojeador intl) y Fichar abierto con el panel del mapa
         desplegado y un país extranjero filtrando la agenda: la
         columna enseña los clubes del origen y la lista queda acotada
         (la captura de F-19: el worldmap como filtro del mercado).
         'viz' = partido visual corriendo y pausa a media parte (F-21).
         'viz2' = partido visual con el panel de cambios abierto y una
         sustitución real ya ejecutada (la captura de F-22: cambios en
         vivo durante la pausa).
         'viz3' = dibujo PRO extremo por cirugía (desmarques, repliegues
         y la jugada ensayada) + barrido de semillas in-page: partido
         visual sembrado con gol firmado y pausa DURANTE la recreación —
         la captura enseña los cheurones de la pizarra en los puntos, la
         polilínea de la jugada y el globo del canal (la captura de
         F-23).
         'rango' = un informe ya completo (media real con el badge), un
         encargo vivo («Ojeando») y el resto de la agenda en horquilla:
         Fichar abierto con las medias como rango «lo-hi» y la tarjeta
         de informes n/m (la captura de F2-1a).
         'expedicion' = ojeador internacional contratado, bolsa intl al
         descubierto y una expedición real enviada a un país extranjero:
         Fichar con el mapa desplegado y ese país elegido — la columna
         enseña «Expedición en curso» con la cuenta atrás (la captura
         de F2-1b).
         'f29-historial' = dos fichajes reales (extranjero + nacional)
         y una venta viva en el libro: Fichar con el mapa en modo
         Historial — países del libro iluminados y la columna con las
         últimas operaciones teñidas por dirección (la captura de
         F-29b).
         'f29-director' = la misma agenda destapada con el director a
         nivel top y el mercado más poblado elegido: «Lectura por
         mercados» + tarjeta de informe completa con mejor nombre y
         % del valor (la captura de F-29a).
         'bandeja' = tres dilemas vivos sobre la mesa (el médico pide
         precaución con un lesionado al borde del alta, el secretario
         trae la oferta seria por una perla y el financiero pide
         recortes con la caja corta) y la bandeja abierta: tarjetas con
         consejo marcado, coste visible, cuenta atrás y el badge de la
         fila contando pendientes (la captura de F2-2).
         'vestuario' = brazalete repartido (capitán y lugarteniente),
         psicólogo top y un enfrentamiento vivo entre dos titulares
         sembrado con la jornada jugada — la bandeja abierta enseña la
         tarjeta del conflicto con sus cuatro salidas y el coste de
         cada una (la captura de F2-4).
         'prensa' = gabinete de comunicación top contratado y campaña
         mediática viva (crisis declarada con su titular en el diario):
         la bandeja abierta enseña la convocatoria de la previa con las
         cuatro salidas y la lectura del gabinete (la captura de F2-5).
         'rival' = 6 jornadas + know[club:id] alta + segundo con la
         rama seg.rival: el informe PV-04 llega con la niebla cerrada
         (once probable, facetas, tabla de jugadores).
         'noticias' = 6 jornadas + movimientos sembrados con las claves
         reales (traspasos, cláusula, lesión, sanción): el papel
         «News extra» PV-05 abre en FICHAJES poblado como la
         referencia.
         'plantilla' = 6 jornadas + dos contratos en último año +
         transferible/lesionado/sancionado sembrados: la tabla PV-10
         por demarcaciones con la banda de estado viva (la captura de
         PV-10: cifras con las tintas del original y TOTAL amarillo).
         'promanager' = la SELECCIÓN DE OFERTAS del modo Pro: launcher →
         tarjeta Promanager → setup → ofertas de España 2000/01 con sus
         objetivos firmados y el Sevilla elegido (la captura de F-26;
         no bootea partida — la pantalla ES la captura).
         'competicion' = 18 jornadas sembradas (dieciseisavos de copa
         ya fallados y octavos con la ida disputada) + la pantalla de
         copa abierta: tira con selector de ronda, cajas IDA/VUELTA/
         TOTAL y panel PARTICIPANTES con la fila del mánager (la
         captura de PV-19).
         'pi7' = partido interactivo jugándose solo hasta la primera
         falta real de la capa de entradas: la captura coge el libre
         detenido y el destello disciplinario del contacto (F-45).
         'pi8' = expulsión viva inyectada por la puerta oficial
         liveArcadeFoul dentro del interactivo: el punto sale del campo
         y Cambios se abre con el expulsado inhabilitado/marcado (F-46).
         'pi9' = penalti real dentro del interactivo: el script acarrea
         el balón al área por teclado hasta que la contención rival
         comete la falta dentro, y la captura cae en la escena del
         lanzamiento — banner «Penalti», carta del lanzador y balón
         en el punto (F-47).
         'pi10' = lesión real nacida de una entrada: carga jugada contra
         la presión con el once físicamente frágil del fixture, y la
         captura cae en la parada médica — carta Lesión, jugador golpeado
         y panel de cambios abierto por la vía real (F-48).
         'pi11' = córner real jugado dentro del interactivo: el script
         concede la esquina conduciendo por su propia línea y la captura
         congela el tableau — banner «Córner», carta del ejecutante,
           cargas de área y balón en el arco (F-49).
         'pi12' = saque de puerta real del usuario dentro del interactivo:
         la caza pasiva deja atacar al rival y la captura congela la
         salida de portería — banner «Saque de puerta», carta del portero,
         zaga abierta y presión rival (F-50).
         'pi13' = falta directa real del usuario dentro del interactivo:
         carga jugada contra la presión sin cruzar el área y pausa en el
         tableau — banner «Falta directa», carta del lanzador designado,
         barrera, portero y compañeros ofrecidos (F-51).
         'pi14' = descanso real dentro del interactivo: salto a evento
         hasta el 45' y captura de la pantalla FINAL PRIMERA PARTE con
         marcador, ALINEACIÓN y SEGUIR sobre el césped (F-52).
         'partido' = SEGUIR → previa: el PANEL DE CONTROL PV-20 con el
         careo (ORDENADOR/TECLADO + teclas), la tira meta y los dos
         onces con fotos dentro del registro (la captura de PV-20).
         'opciones' = el diálogo OPCIONES calcado (PV-23) abierto por
         la vía real: panel único oscuro con las barras de volumen
         segmentadas, las casillas ON/OFF y todas las secciones a la
         vista (la captura de PV-23).
         'saveui' = el diálogo GRABAR LIGA calcado (PV-24): dos huecos
         escritos por la vía real para poblar la tabla LIGA|JUGADOR,
         diálogo abierto por el botón del desk y el hueco 1 elegido
         para que la caja inferior enseñe su ficha (la captura de
         PV-24). */
import { launchBrowser, newHarnessPage, bootPartida, avanzarJornadas, openVia, PRNG_SRC } from './lib-fixture.mjs';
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

  if (prep === 'promanager') {
    /* La pantalla de ofertas ES la captura: no hay partida que bootear. */
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(1000);
    await page.locator('[data-lmod="promanager"]').first().click();
    await page.waitForTimeout(900);
    await page.locator('[data-ps="go"]').first().click();
    await page.waitForTimeout(2200);
    const ypanel = page.locator('[data-ts="ypanel"]').first();
    if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(500); }
    await page.locator('[data-ts="year:2000/2001"]').first().click();
    await page.waitForTimeout(700);
    await page.locator('[data-ts="country:ES"]').first().click();
    await page.waitForSelector('.ts__side .ts-club', { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(500);
    /* el Sevilla elegido para que el pie enseñe el resumen completo */
    const sev = page.locator('[data-ts="club:Q10329"]').first();
    if (await sev.count()) { await sev.click(); await page.waitForTimeout(400); }
    await page.screenshot({ path: `${outDir}/${slug}-${tag}.png` });
    console.log(`[${tag}] ${outDir}/${slug}-${tag}.png`);
    if (errors.length) console.log(`[${tag}] errores: ${errors.join(' | ')}`);
    await page.close();
    continue;
  }

  const boot = await bootPartida(page, { url, sink: { errors } });
  if (!boot.booted) { console.log(`[${tag}] no arrancó el pack`); await page.close(); continue; }

  /* Las capturas de piezas arcade anteriores a PI-14 no están midiendo el
     descanso. Si una caza larga cruza el 45', el míster pulsa SEGUIR para
     que la escena buscada no quede tapada por la pantalla del descanso. */
  if (['pi7', 'pi8', 'pi9', 'pi10', 'pi11', 'pi12', 'pi13'].includes(prep)) {
    await page.evaluate(() => {
      clearInterval(window.__capHalfAuto);
      window.__capHalfAuto = setInterval(() => {
        const b = document.querySelector('.mviz__half-go');
        if (b) b.click();
      }, 140);
    });
  }

  if (prep === 'desk') {
    /* desk limpio con las franjas pobladas (F-32): jornadas para que el
       feed tenga avisos reales y un re-render del strip, sin abrir nada */
    await avanzarJornadas(page, 5, { seed: 7 });
    await page.click('[data-open="empleados"]');
    await page.waitForSelector('#screen:not([hidden])', { timeout: 10000 });
    const back = page.locator('.scr__foot .scr__back:visible');
    if (await back.count()) await back.first().click();
    else await page.keyboard.press('Escape');
    await page.waitForSelector('#screen', { state: 'hidden', timeout: 10000 });
    /* quitar foco y hover de la fila usada para el repaint: el ratón
       virtual sigue encima y la captura la pintaría resaltada. El
       trofeo (pointer-events:none) es suelo seguro en cualquier escala */
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    const tb = await page.locator('.trophy').boundingBox();
    if (tb) await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
    await page.waitForTimeout(400);
  }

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
    await page.waitForSelector('#scr-body .opt-tab[data-arg="salidas"]', { timeout: 10000 });
    await page.click('.opt-tab[data-arg="salidas"]');
    await page.waitForTimeout(500);
    if (prep === 'contra') {
      /* la primera oferta abierta con una contra ya respondida: la
         mejora queda narrada en el log de la mesa vendedora y un % de
         reventa inyectado pinta el aviso honesto de la obligación */
      const oid = await page.evaluate(() => {
        const L = PCF.league, s = L.state;
        const o = (s.transfers.offers || []).find(x => x.status === 'open');
        if (!o) return null;
        o.acc = 1.0; o.cap = 1.25;
        const pedida = Math.max(o.amount + 5, Math.round(o.value * 1.1 / 5) * 5);
        if (pedida <= o.value * o.cap) L.transferCounter(o.id, pedida);
        const origen = ((PCF.DATA || {}).teams || []).find(tm => tm && tm.id !== L.U && tm.name !== o.clubName);
        (s.futureSellOn || (s.futureSellOn = {}))[o.pid] = { pct: 15, to: origen ? origen.name : 'su antiguo club' };
        return o.id;
      });
      if (oid) {
        await page.click(`#scr-body [data-open="negociar"][data-arg="sale:${oid}"]`);
        await page.waitForSelector('#modal-body .neg__pane', { timeout: 8000 });
        await page.waitForTimeout(400);
      }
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
    await page.waitForSelector('#scr-body [data-open="negociar"]', { timeout: 10000 });
    const tid = await page.evaluate(() => {
      const n = (PCF.league.state.negotiations || []).find(x => x.status === 'open');
      return n ? n.tid : null;
    });
    if (tid) {
      await page.click(`#scr-body [data-open="negociar"][data-arg="${tid}"]`);
      await page.waitForSelector('#modal-body .neg__pane', { timeout: 8000 });
      await page.waitForTimeout(400);
    }
  }

  if (prep === 'agente') {
    /* tramo del jugador ya en la mesa (F-28): la oferta aceptada lleva
       la negociación a phase 'player' con el agente y su comisión
       sembrados — el modal se abre en el tramo 2 */
    await page.evaluate(([src]) => {
      eval(src);
      const L = PCF.league, s = L.state;
      s.budget = Math.max(s.budget, 4000);
      s.money = Math.max(s.money, 4000);
      const t = (PCF.DATA.transfers || []).find(x => !(s.signed || []).includes(x.id)
        && x.scout !== 'inferior'
        && x.price * 1.6 <= s.budget && (typeof x.repOrigen !== 'number' || x.repOrigen < 78));
      if (!t) return;
      const real = Math.random;
      Math.random = mulberry32(7);
      try {
        const n = L.negotiationOpen(t.id);
        if (n && n.status === 'open') L.negotiationOffer(n.id, n.ask, { terms: 1, sellOn: 0, buyBack: true });
      } finally { Math.random = real; }
    }, [PRNG_SRC]);
    await page.click('[data-open="fichar"]');
    await page.waitForSelector('#scr-body [data-open="negociar"]', { timeout: 10000 });
    const tid = await page.evaluate(() => {
      const n = (PCF.league.state.negotiations || []).find(x => x.status === 'open' && x.phase === 'player');
      return n ? n.tid : null;
    });
    if (tid) {
      await page.click(`#scr-body [data-open="negociar"][data-arg="${tid}"]`);
      await page.waitForSelector('#modal-body .neg__pane--player', { timeout: 8000 });
      await page.waitForTimeout(400);
    }
  }

  if (prep === 'derechos') {
    /* «Derechos de recompra» en Salidas (F-28): una venta con la
       cláusula a favor ya pactada por la vía real (oferta + aceptación
       con buyBack — clubStr nulo hace el sí del jugador honesto) y un
       derecho del vendedor inyectado sobre otro jugador de plantilla
       para que el bloque enseñe las dos direcciones */
    await page.evaluate(() => {
      const L = PCF.league, s = L.state, T = s.transfers;
      s.budget = Math.max(s.budget, 4000);
      s.money = Math.max(s.money, 4000);
      const vendido = s.squad.filter(p => !p.loanFrom).sort((a, b) => (b.med || 0) - (a.med || 0))[0];
      const retenido = s.squad.find(p => !p.loanFrom && p.id !== vendido.id);
      const club = ((PCF.DATA || {}).teams || []).find(tm => tm && tm.id !== L.U);
      if (vendido && club) {
        T.seq = (T.seq || 0) + 1;
        const valor = L.saleValueOf(vendido);
        T.offers.push({ id: 'cap-' + T.seq, pid: vendido.id, name: vendido.name,
          short: vendido.short || vendido.name, pos: vendido.pos, med: vendido.med, age: vendido.age,
          clubId: club.id, clubName: club.name, clubStr: null,
          amount: Math.round(valor * 1.1 / 5) * 5, value: valor, listed: false,
          week: (s.results || []).length, expires: (s.results || []).length + 4, status: 'open', log: [] });
        L.transferAccept('cap-' + T.seq, { buyBack: true });
      }
      if (retenido && club) {
        const y0 = parseInt(PCF.DATA.season, 10) || 2000;
        (s.buyBack || (s.buyBack = {}))[retenido.id] = {
          ours: false, club: club.name, clubId: club.id,
          price: Math.round(L.saleValueOf(retenido) * 1.4 / 5) * 5, until: y0 + 2 };
      }
    });
    await page.click('[data-open="fichar"]');
    await page.waitForSelector('#scr-body .opt-tab[data-arg="salidas"]', { timeout: 10000 });
    await page.click('.opt-tab[data-arg="salidas"]');
    await page.waitForSelector('#scr-body [data-buyback]', { timeout: 8000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'finanzas') {
    /* la banca en movimiento: un crédito firmado del tramo abierto por
       reputación y una inversión a plazo — la Caja llega a la captura
       con vivos, cuotas, vencimiento y la banda de previsión llena.
       Ocho jornadas primero para que la curva de caja tenga historia. */
    await avanzarJornadas(page, 8, { seed: 7 });
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      const abierto = L.loanTerms().find(tr => tr.open);
      if (abierto) L.loanTake(abierto.amount);
      const plan = L.invTerms()[0];
      if (plan) L.invMake(Math.min(50, Math.floor(s.money / 10)), plan.weeks);
    });
    await page.click('[data-open="caja"]');
    await page.waitForSelector('#scr-body .tbl', { timeout: 10000 });
    await page.waitForTimeout(500);
  }

  if (prep === 'junta') {
    /* cinco jornadas para que la confianza se mueva y haya comunicados
       de apoyo/crítica según el rumbo, y Decisiones con «La Junta»
       abierto al completo */
    await avanzarJornadas(page, 5, { seed: 11 });
    await page.click('[data-open="decisiones"]');
    await page.waitForSelector('#scr-body [data-board]', { timeout: 10000 });
    await page.waitForTimeout(500);
  }

  if (prep === 'cese') {
    /* cinco jornadas para un récord con historia y la destitución por
       rendimiento ya consumada: SEGUIR ya no juega, abre la pantalla
       del cese con el comunicado firmado por la causa */
    await avanzarJornadas(page, 5, { seed: 11 });
    await page.evaluate(() => {
      const L = PCF.league, s = L.state, b = L.board();
      b.confidence = 12; b.prev = 18; b.offTrack = 3;
      b.fired = { kind: 'rendimiento', ev: s.ev, round: (s.results || []).length };
    });
    await page.click('#btn-play');
    await page.waitForSelector('.cese', { timeout: 10000 });
    await page.waitForTimeout(500);
  }

  if (prep === 'futuro') {
    /* cinco jornadas para el historial de la temporada y el cierre por
       cirugía: la mesa se compone de verdad (renovación + llamadas de
       la liga + las extranjeras tras cargar el registro) y se abre por
       la vía real — SEGUIR → pantalla de fin → «Futuro del mánager». */
    await avanzarJornadas(page, 5, { seed: 11 });
    await page.evaluate(async () => {
      const L = PCF.league, s = L.state, b = L.board();
      b.fired = null; b.ultimatum = null; b.sackWarn = {};
      b.confidence = 55; b.prev = 55;
      s.ev = L.EVENTS.length;
      await L.boardOffersLoad();
    });
    await page.click('#btn-play');
    /* PV-29: el cierre es pantalla — el enlace a la mesa vive en
       #screen .fin, no en el modal. */
    await page.waitForSelector('#screen .fin [data-open="futuro"]', { timeout: 10000 });
    await page.click('#screen .fin [data-open="futuro"]');
    await page.waitForSelector('#screen .p5fut__ofr', { timeout: 10000 });
    await page.waitForTimeout(600);
  }

  if (prep === 'estadio') {
    /* el recinto en movimiento: una ampliación de grada adjudicada
       (la merma se lee en la tarjeta), cuota de obra viva si el
       financiero medio/alto la habilita y el césped castigado para
       que la lectura del terreno salga de la franja buena */
    await avanzarJornadas(page, 3, { seed: 7 });
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      s.money = Math.max(s.money, 5000);
      if (s.staff2 && s.staff2.financiero) s.staff2.financiero.level = Math.max(s.staff2.financiero.level, 6);
      if (!L.stadium().works.length) L.buyUpgrade('aforo:norte', { terms: true }) || L.buyUpgrade('aforo:sur', { terms: true }) || L.buyUpgrade('aforo:tribuna');
      L.stadium().pitch = 47;
    });
    await page.click('[data-open="estadio"]');
    await page.waitForSelector('#scr-body .stadium-hero', { timeout: 10000 });
    /* PV-16: el catálogo vive en el scroll propio de .p5est__cat —
       «Instalaciones» centrada deja ver la fila de zonas arriba y las
       tarjetas con requisito/ingresos debajo. */
    await page.evaluate(() => {
      const cat = document.querySelector('#scr-body .p5est__cat');
      const lbl = cat && [...cat.querySelectorAll('.field__label')]
        .find(l => l.textContent.trim().toLowerCase().startsWith('instalaciones'));
      if (lbl) lbl.scrollIntoView({ block: 'center' });
      else if (cat) cat.scrollTop = cat.scrollHeight;
    });
    await page.waitForTimeout(500);
  }

  if (prep === 'premios') {
    /* temporada completa sembrada: SEGUIR abre la pantalla de fin con
       la ceremonia del año ya publicada (jugador, mánager y XI ideal) */
    await page.evaluate(([src]) => {
      eval(src);
      const L = PCF.league;
      const real = Math.random;
      Math.random = mulberry32(607);
      try { let g = 0; while (g++ < 200) {
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    } }
      finally { Math.random = real; }
    }, [PRNG_SRC]);
    await page.click('#btn-play');
    await page.waitForSelector('.fin__sec--premios', { timeout: 10000 });
    await page.waitForTimeout(600);
  }

  if (prep === 'campeon') {
    /* cinco jornadas para una temporada con historia y el alirón por
       cirugía de tabla (renta inalcanzable): SEGUIR → Resultado rápido
       abre la escena de campeón sola al terminar el partido — trofeo
       real, titulares y el palmarés de la carrera con la fila nueva */
    await avanzarJornadas(page, 5, { seed: 7 });
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      s.career = {
        seasons: 2,
        history: [
          { season: '1998/99', div: 1, league: PCF.DATA.leagueName, pos: 4, pts: 62, pg: 17, pe: 11, pp: 8, gf: 50, gc: 33 },
          { season: '1999/2000', div: 1, league: PCF.DATA.leagueName, pos: 2, pts: 71, pg: 20, pe: 11, pp: 7, gf: 61, gc: 38 },
        ],
        palmares: [{ season: '1998/99', comp: 'copa', name: 'Copa del Rey' }],
      };
      s.table[L.U].pts = 160;
      let g = 0;
      while (g++ < 12 && L.eventAt(L.state.ev).comp !== 'liga') L.playNext();
    });
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="quick"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="quick"]');
    await page.waitForSelector('#scr-body .champ', { timeout: 10000 });
    await page.waitForTimeout(600);
  }

  if (prep === 'intl') {
    /* Fecha FIFA a la vista: la opción encendida (la escalera la apaga
       bajo dificultad 9), la jornada previa al parón cerrada — los
       internacionales ya viajan — y Plantilla abierta con chips INT
       y el estado «Con la selección». */
    await page.evaluate(([src]) => {
      eval(src);
      const L = PCF.league, s = L.state;
      PCF.mgr.set('callUps', true);
      const real = Math.random;
      Math.random = mulberry32(11);
      try { let g = 0; while (s.results.length < 2 && g++ < 12) L.playNext(); }
      finally { Math.random = real; }
    }, [PRNG_SRC]);
    await page.click('[data-open="plantilla"]');
    await page.waitForSelector('#scr-body .tag--int', { timeout: 10000 });
    await page.waitForTimeout(500);
  }

  if (prep === 'mapa') {
    /* el filtro del mercado vivo: la bolsa intl revelada (la cirugía
       honesta del smoke — la agenda existe, solo la tapa el scout),
       el panel desplegado y un país extranjero elegido para que la
       captura enseñe la selección, los chips de club y la lista
       acotada */
    await page.evaluate(() => {
      (PCF.DATA.transfers || []).forEach(tr => {
        if (tr.scout && String(tr.scout).indexOf('intl_') === 0) delete tr.scout;
      });
    });
    await page.click('[data-open="fichar"]');
    await page.waitForSelector('#scr-body .fmap', { timeout: 10000 });
    await page.click('#scr-body [data-action="fichar-map-toggle"]');
    await page.waitForSelector('#scr-body .fmap__panel .wm__svg', { timeout: 8000 });
    const fmapCode = await page.evaluate(() => {
      const foraneo = [...document.querySelectorAll('#scr-body .fmap path.wm-c.has')]
        .map(p => p.dataset.c).find(c => c !== String(PCF.DATA.country));
      return foraneo || String(PCF.DATA.country || 'ES');
    });
    await page.locator(`#scr-body .fmap path.wm-c[data-c="${fmapCode}"]`).first().click();
    await page.waitForTimeout(600);
  }

  if (prep === 'viz') {
    /* El visor 2D en juego (F-21): SEGUIR → «Partido visual» con la
       semilla fija, partido corriendo a ×1 y pausa a media parte — la
       captura enseña el campo vivo, la línea temporal con marcadores
       de evento, la crónica y la barra de control. */
    await page.evaluate(([src, s]) => { eval(src); Math.random = mulberry32(s); }, [PRNG_SRC, 21]);
    await page.locator('#btn-play').first().click();
    await page.waitForTimeout(900);
    await page.locator('[data-action="viz"]').first().click();
    await page.waitForFunction(() => {
      const v = PCF.matchviz.active();
      return v && v.state().min >= 38;
    }, { timeout: 20000 }).catch(() => {});
    await page.locator('[data-action="viz-pause"]').first().click().catch(() => {});
    await page.waitForTimeout(400);
  }

  if (prep === 'viz2') {
    /* El visor 2D con cambios en vivo (F-22): mismo arranque que 'viz'
       y además el panel de cambios abierto con una sustitución real ya
       ejecutada — la captura enseña el panel dentro del .mviz, el
       evento «Cambio: sale … entra …» en la crónica y el punto heredado. */
    await page.evaluate(([src, s]) => { eval(src); Math.random = mulberry32(s); }, [PRNG_SRC, 22]);
    await page.locator('#btn-play').first().click();
    await page.waitForTimeout(900);
    await page.locator('[data-action="viz"]').first().click();
    await page.waitForFunction(() => {
      const v = PCF.matchviz.active();
      return v && v.state().min >= 30;
    }, { timeout: 20000 }).catch(() => {});
    await page.locator('[data-action="viz-pause"]').first().click().catch(() => {});
    await page.waitForTimeout(250);
    await page.locator('[data-action="viz-changes"]').first().click();
    await page.waitForTimeout(250);
    await page.locator('.mviz__panel [data-action="viz-out"]').nth(5).click();
    await page.waitForTimeout(200);
    await page.locator('.mviz__panel [data-action="viz-in"]').first().click();
    await page.waitForTimeout(400);
  }

  if (prep === 'viz3') {
    /* F-23: firma del dibujo en el visor. Cirugía PRO extrema + patrón
       encadenado (mismo dibujo del smoke V3), barrido de semillas para
       localizar un partido con gol firmado —preferiblemente el
       ensayado— y el partido visual pausado a mitad de la coreografía:
       cheurones, polilínea y globo congelados en el fotograma. */
    const found = await page.evaluate((src) => {
      eval(src);
      const L = PCF.league;
      const pos = L.proFactoryPositions(L.state.formation);
      const cx = v => Math.max(0.03, Math.min(0.97, v));
      const fslots = PCF.DATA.formations[L.state.formation] || [];
      const xiPos = L.state.xi.map((id, i) => { const p = L.player(id); return p ? { i, pos: p.pos } : null; });
      const medI = xiPos.findIndex(x => x && x.pos === 'MED');
      const delI = xiPos.findIndex(x => x && x.pos === 'DEL');
      const arrows = [];
      fslots.forEach((sl, i) => {
        if (i === 0) return;
        if (sl.pos === 'DEL') arrows.push({ slot: i, type: 'arrow_run', toX: cx(pos.attackPos[i].x + 0.24), toY: pos.attackPos[i].y });
        else arrows.push({ slot: i, type: 'arrow_back', toX: cx(pos.defensePos[i].x - 0.24), toY: pos.defensePos[i].y });
      });
      if (medI >= 0 && delI >= 0) {
        const delP = pos.attackPos[delI];
        const zone = { x: cx(delP.x + 0.18), y: 0.5 };
        arrows.push({ slot: delI, type: 'arrow_run', toX: zone.x, toY: zone.y });
        arrows.push({ slot: medI, type: 'arrow_cut', toX: zone.x, toY: zone.y, toSlot: delI, shotX: 0.96, shotY: 0.5 });
      }
      const mkSlot = () => ({
        formation: L.state.formation,
        attackPos: pos.attackPos.map(p => ({ x: p.x, y: p.y })),
        defensePos: pos.defensePos.map(p => ({ x: p.x, y: p.y })),
        pressureLineX: 0.72, attackLanes: [true, false, true],
        arrows: arrows.map(a => ({ ...a })),
      });
      const s0 = mkSlot();
      L.state.tactics.pro = { v: 1, activeSlot: 0, roles: {}, slots: [s0, mkSlot(), mkSlot()], formSig: L.state.formation };
      L.save();
      const real = Math.random;
      let hit = null;
      for (let seed = 1; seed <= 3000 && !hit; seed++) {
        L.load();
        Math.random = mulberry32(seed);
        const m = L.playNext();
        const tg = (m ? m.events : []).find(e => e.type === 'goal' && e.user && e.tactical);
        if (tg && tg.pattern) hit = { seed, min: tg.min };
      }
      if (!hit) for (let seed = 1; seed <= 3000 && !hit; seed++) {
        L.load();
        Math.random = mulberry32(seed);
        const m = L.playNext();
        const tg = (m ? m.events : []).find(e => e.type === 'goal' && e.user && e.tactical);
        if (tg) hit = { seed, min: tg.min };
      }
      L.load();
      Math.random = real;
      return hit;
    }, PRNG_SRC);
    console.log(`[${tag}] viz3 seed=${found ? found.seed : '—'} min=${found ? found.min : '—'}`);
    if (found) {
      await page.locator('#btn-play').first().click();
      await page.waitForTimeout(900);
      await page.evaluate(([src, s]) => {
        eval(src);
        Math.random = mulberry32(s); /* queda instalada todo el partido */
        document.querySelector('[data-action="viz"]').click();
      }, [PRNG_SRC, found.seed]);
      /* Pausa a mitad de la jugada (la coreografía arranca ~2.4' antes
         del minuto del gol y vive hasta que el evento emite). */
      await page.waitForFunction((edge) => {
        const v = PCF.matchviz.active();
        return v && v.state().play && v.state().min >= edge;
      }, found.min - 1.9, { timeout: 30000 }).catch(() => {});
      await page.locator('[data-action="viz-pause"]').first().click().catch(() => {});
      await page.waitForTimeout(350);
    }
  }

  if (prep === 'rango') {
    /* F2-1a (media como rango): la agenda llega con los tres estados a
       la vista — un informe completo (media real + badge), un encargo
       en curso etiquetado «Ojeando» y el resto en horquilla honesta. */
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      const vis = L.visibleTransfers();
      s.know = s.know || {};
      if (vis[0]) s.know[vis[0].id] = 99;
      if (vis[1]) { s.know[vis[1].id] = 2; L.scoutFocusToggle(vis[1].id); }
      if (vis[2]) s.know[vis[2].id] = 3;
    });
    await page.click('[data-open="fichar"]');
    await page.waitForSelector('#scr-body .list .item[data-tr]', { timeout: 10000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'expedicion') {
    /* F2-1b (expedición de ojeo por zona): ojeador internacional en la
       plantilla si faltara, la bolsa intl al descubierto para que el
       país esté iluminado en el mapa y una expedición real enviada —
       la captura enseña la columna con «Expedición en curso» y su
       cuenta atrás. */
    const zona = await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      if (!s.staff2.oj_internacional) s.staff2.oj_internacional = STAFF.genEmployee('oj_internacional', 0.85);
      (PCF.DATA.transfers || []).forEach(tr => {
        if (tr.scout && String(tr.scout).indexOf('intl_') === 0) delete tr.scout;
      });
      const ext = [...new Set((PCF.DATA.transfers || []).map(tr => String(tr.leagueCountry || '')))]
        .find(c => c && c !== String(PCF.DATA.country));
      if (ext) L.expeditionStart(ext);
      return ext || String(PCF.DATA.country || 'ES');
    });
    await page.click('[data-open="fichar"]');
    await page.waitForSelector('#scr-body .fmap', { timeout: 10000 });
    await page.click('#scr-body [data-action="fichar-map-toggle"]');
    await page.waitForSelector('#scr-body .fmap__panel .wm__svg', { timeout: 8000 });
    await page.locator(`#scr-body .fmap path.wm-c[data-c="${zona}"]`).first().click();
    await page.waitForTimeout(600);
  }

  if (prep === 'f29-historial' || prep === 'f29-director') {
    /* F-29 (usos completos del mapa): cirugía honesta compartida — la
       bolsa intl destapada, dos fichajes reales (extranjero + nacional)
       y una venta real por la vía viva para que el libro signLog tenga
       países y direcciones variadas. repOrigen se quita de los dos
       candidatos para esquivar la tirada de voluntad (degradación
       honesta documentada del motor). */
    await page.evaluate((dirTop) => {
      const L = PCF.league, D = PCF.DATA, s = L.state;
      s.budget = 99999; s.money = 99999;
      (D.transfers || []).forEach(tr => { if (tr.scout) delete tr.scout; });
      const vis = L.visibleTransfers();
      const intl = vis.find(tr => tr.leagueCountry && String(tr.leagueCountry) !== String(D.country));
      const dom = vis.find(tr => !tr.leagueCountry || String(tr.leagueCountry) === String(D.country));
      [intl, dom].forEach(tr => { if (tr) delete tr.repOrigen; });
      [intl, dom].filter(Boolean).forEach(tr => L.sign(tr.id));
      const cand = (s.squad || []).filter(p => p && !p.loanFrom && !p.youth).slice(0, 12);
      outer:
      for (const p of cand) {
        for (const tm of (D.teams || [])) {
          if (!tm || tm.id === D.userTeam) continue;
          const o = {
            id: 'so-f29-' + p.id, pid: p.id, name: p.name, short: p.short || p.name,
            pos: p.pos, med: p.med, age: p.age, nat: p.nat || null,
            clubId: tm.id, clubName: tm.name, clubStr: 99,
            amount: Math.max(5, Math.round((p.med || 65) * 2)), value: p.med || 65, listed: true,
            week: 0, expires: 99, status: 'open', log: []
          };
          s.transfers.offers.push(o);
          if (L.transferAccept(o.id) === true) break outer;
          s.transfers.offers = s.transfers.offers.filter(x => x !== o);
        }
      }
      if (dirTop && s.staff2 && s.staff2.director) s.staff2.director.level = 10;
    }, prep === 'f29-director');
    await page.click('[data-open="fichar"]');
    await page.waitForSelector('#scr-body .fmap', { timeout: 10000 });
    await page.click('#scr-body [data-action="fichar-map-toggle"]');
    await page.waitForSelector('#scr-body .fmap__panel .wm__svg', { timeout: 8000 });
    if (prep === 'f29-historial') {
      /* modo Historial: países del libro iluminados y la columna con
         las últimas operaciones teñidas por dirección. */
      await page.click('#scr-body [data-action="fichar-map-mode"][data-arg="historial"]');
      await page.waitForTimeout(600);
    } else {
      /* modo Agenda con el mercado más poblado elegido y el director
         a nivel top: la «Lectura por mercados» + la tarjeta de
         informe completa (mejor nombre, % del valor, ganga si la hay). */
      const code = await page.evaluate(() => {
        const D = PCF.DATA, L = PCF.league;
        const por = {};
        L.visibleTransfers().forEach(tr => {
          const c = String(tr.leagueCountry || D.country || '');
          por[c] = (por[c] || 0) + 1;
        });
        return Object.keys(por).sort((a, b) => por[b] - por[a])[0];
      });
      await page.evaluate(c => {
        const p = document.querySelector(`#scr-body .fmap path.wm-c[data-c="${c}"]`);
        if (p) p.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, code);
      await page.waitForTimeout(600);
    }
  }

  if (prep === 'empleados') {
    /* F-36: la rejilla de empleados tras unas jornadas (retratos, KPIs,
       vacantes) — la captura de contexto de la pasada visual. */
    await avanzarJornadas(page, 3, { seed: 7 });
    await openVia(page, 'empleados');
    await page.waitForSelector('#scr-body .empg', { timeout: 10000 });
    await page.waitForTimeout(500);
  }

  if (prep === 'bandeja') {
    /* F2-2 (bandeja de decisiones): los tres roles en la plantilla y un
       dilema vivo de cada tipo — el médico con un lesionado a una
       jornada del alta, el secretario con la oferta seria por una perla
       y el financiero con la caja corta — y la bandeja abierta con sus
       tarjetas. El badge de la fila necesita un repintado real: cerrar
       el modal dispara renderAll y se reabre para la foto. */
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      s.dilemmas = []; s.dilSeq = 0;
      s.staff2 = s.staff2 || {};
      s.staff2.medico = s.staff2.medico || STAFF.genEmployee('medico', 0.85);
      s.staff2.secretario = s.staff2.secretario || STAFF.genEmployee('secretario', 0.85);
      s.staff2.financiero = s.staff2.financiero || STAFF.genEmployee('financiero', 0.85);
      s.staff2.asistente = s.staff2.asistente || STAFF.genEmployee('asistente', 0.85);
      /* médico: lesionado a una semana del alta, único candidato */
      const p = s.squad.find(x => !x.injured && !x.dilRisk);
      p.injured = 1; p.injury = { type: 'sobrecarga', total: 1 };
      s.squad.forEach(x => { if (x !== p && x.injured === 1) x.injured = 0; });
      for (let i = 0; i < 80 && !L.dilemmaPending(); i++) L.dilemmaSpawn('medico');
      /* perla: oferta seria por el jugador más joven vendible */
      const joven = s.squad.filter(x => x !== p && x.age <= 23 && !x.loanFrom)
        .sort((a, b) => a.age - b.age)[0] || s.squad[1];
      const T = s.transfers, week = (s.results || []).length;
      T.seq = (T.seq || 0) + 1;
      T.offers.unshift({
        id: 'of-cap-dil', pid: joven.id, name: joven.name, pos: joven.pos,
        age: Math.min(joven.age, 22), club: 'cap-club', clubName: 'Real Madrid CF',
        amount: 500, value: 400, week, expires: week + 4, status: 'open'
      });
      L.dilemmaSpawn('perla');
      /* nominas: la pista de caja corta */
      const F = s.finance || (s.finance = { loans: [], inv: [], seq: 0, red: 1 });
      F.red = 1; s.money = 50;
      L.dilemmaSpawn('nominas');
      /* PV-15: un asunto ya cerrado para que el panel «Últimas
         decisiones» llegue a la captura con su fila y su sello. */
      (s.dilemmas || []).push({
        id: 'dil-cap-old', kind: 'medico', role: 'medico', week: 0,
        expires: 2, status: 'decided', choice: 'prudencia', outcome: 'alta',
        impact: 55, pid: p.id, params: { p: p.name }
      });
    });
    await openVia(page, 'bandeja');
    await page.waitForSelector('#scr-body .item--dil', { timeout: 10000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await openVia(page, 'bandeja');
    await page.waitForSelector('#scr-body .item--dil', { timeout: 10000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'carrera') {
    /* F2-3 (carrera de empleados): una demanda de subida y una oferta de
       fuera vivas sobre la mesa — el profesional que creció por dentro
       del contrato pide su mejora y el grande de la liga intenta la
       pesca del otro — con la bandeja abierta mostrando las tarjetas. */
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      s.dilemmas = []; s.dilSeq = 0;
      s.staff2 = s.staff2 || {};
      const prep = (roleId, quality) => {
        const e = s.staff2[roleId] = s.staff2[roleId] || STAFF.genEmployee(roleId, quality);
        delete e.raiseAsk; delete e.demandAsked; delete e.promise;
        delete e.exitPending; delete e.untouchable; e.poachCool = 0;
        return e;
      };
      /* subida: último año, nivel alto, sueldo viejo */
      const e1 = prep('medico', 0.85);
      e1.contractYears = 1; e1.level = 8;
      e1.salary = Math.round(STAFF.salaryOf(e1) * 0.6 * 10) / 10;
      L.dilemmaSpawn('subida');
      /* pesca: top con contrato corto — el resto del staff se saca del
         pool con contratos largos para que el candidato sea él */
      const e2 = prep('director', 0.9);
      e2.level = 9; e2.contractYears = 2;
      Object.keys(s.staff2).forEach(r => {
        if (r !== 'director' && s.staff2[r]) s.staff2[r].contractYears = 5;
      });
      L.dilemmaSpawn('pesca');
    });
    await openVia(page, 'bandeja');
    await page.waitForSelector('#scr-body .item--dil', { timeout: 10000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await openVia(page, 'bandeja');
    await page.waitForSelector('#scr-body .item--dil', { timeout: 10000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'vestuario') {
    /* F2-4 (vestuario): el brazalete repartido por liderazgo real, el
       psicólogo top para que el foco llegue a la mesa y un
       enfrentamiento entre titulares vivo — cinco jornadas sembradas
       para que la pareja tenga share suficiente — y la bandeja abierta
       con la tarjeta de cuatro salidas. */
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      s.dilemmas = []; s.dilSeq = 0;
      s.staff2 = s.staff2 || {};
      s.staff2.psicologo = s.staff2.psicologo || STAFF.genEmployee('psicologo', 0.9);
      s.staff2.psicologo.level = 9;
      /* brazalete por liderazgo derivado */
      const porLid = [...s.squad].sort((a, b) => L.liderazgoOf(b) - L.liderazgoOf(a));
      s.captains = porLid.slice(0, 2).map(p => p.id);
      /* jornada y minutos: la pareja titular choca */
      const rival = L.U === 0 ? 1 : 0;
      for (let i = 0; i < 5; i++) s.results.push([{ h: L.U, a: rival, hg: 1, ag: 0 }]);
      s.stats = s.stats || {};
      s.squad.forEach(p => { s.stats[p.id] = { pj: 4 }; });
      for (let i = 0; i < 120 && !L.dilemmaPending(); i++) L.dilemmaSpawn('conflicto', 'enfrentamiento');
    });
    await openVia(page, 'bandeja');
    await page.waitForSelector('#scr-body .item--dil', { timeout: 10000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await openVia(page, 'bandeja');
    await page.waitForSelector('#scr-body .item--dil', { timeout: 10000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'prensa') {
    /* F2-5 (prensa y afición): el gabinete contratado, el ruido ya en
       campaña (crisis declarada con su titular en el diario) y la
       comparecencia del míster exigida antes del próximo partido — la
       bandeja abierta enseña la tarjeta con sus cuatro salidas y el
       consejo del gabinete marcado. */
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      s.dilemmas = []; s.dilSeq = 0;
      s.staff2 = s.staff2 || {};
      const emp = s.staff2.comunicacion = s.staff2.comunicacion || STAFF.genEmployee('comunicacion', 0.9);
      emp.level = 9;
      if (!emp.knowledge || !emp.knowledge.length)
        emp.knowledge = [STAFFTREE.legacyMap['comunicacion.crisis']];
      /* la campaña ya corre: calor alto y el diario lo anota */
      s.press = { heat: 68, fans: 0.91, crisis: true, conf: null, lastEv: -1 };
      s.table[L.U].last = ['D', 'D', 'E'];
      const rival = Object.keys(L.TEAM).find(k => k !== L.U && L.TEAM[k].name && !L.boardIsDerby(L.U, k));
      s.news = s.news || [];
      s.news.unshift({ played: (s.results || []).length, key: 'La prensa declara la crisis en el {u}: el banquillo trabaja bajo fuego.', params: { u: L.TEAM[L.U].name }, cat: 'Prensa' });
      s.news.unshift({ played: (s.results || []).length, key: 'Crisis en el {u}: {n} jornadas sin ganar y la presión crece alrededor del banquillo.', params: { u: L.TEAM[L.U].name, n: 3 }, cat: 'Prensa' });
      L.dilemmaSpawn('prensa', true);
    });
    await openVia(page, 'bandeja');
    await page.waitForSelector('#scr-body .item--dil', { timeout: 10000 });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await openVia(page, 'bandeja');
    await page.waitForSelector('#scr-body .item--dil', { timeout: 10000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'pretemporada') {
    /* La fase solo existe tras la transición (F-18): temporada entera
       headless, firma de la mesa de ofertas y continueSeason real — la
       T+1 recarga y la pantalla se abre sola con el calendario. */
    const nextLabel = await page.evaluate(([src, s]) => {
      eval(src);
      Math.random = mulberry32(s);
      const L = PCF.league, D = PCF.DATA, st = L.state;
      let guard = 400;
      while (!L.over && guard-- > 0) L.playNext();
      const of = L.boardOffers && L.boardOffers();
      if (of && of.list && of.list.length)
        L.boardSign((of.list.find(o => o.kind === 'renew') || of.list[0]).id);
      const rows = L.standings();
      const me = rows.find(r => r.team.id === L.U) || { pts: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0 };
      const snap = {
        season: D.season, div: Number(D.div) || 1, money: st.money, pos: L.positionOf(L.U),
        pts: me.pts, pg: me.pg, pe: me.pe, pp: me.pp, gf: me.gf, gc: me.gc,
        leagueChampion: !!(rows[0] && rows[0].team.id === L.U), leagueName: D.leagueName || '',
        cupsWon: Object.keys(st.cups || {}).filter(k => st.cups[k] && st.cups[k].champion)
          .map(k => ({ id: k, name: (L.COMPS[k] || {}).name || k })),
      };
      const carry = {
        staff2: st.staff2 || null, tactics: st.tactics || null,
        formation: st.formation || null, xi: Array.isArray(st.xi) ? st.xi.slice() : null,
        training: st.training || null, positionTraining: st.positionTraining || null,
        loanOut: Array.isArray(st.loanOut) ? st.loanOut.slice() : null,
      };
      const next = PCF.evolution.pack.nextSeasonLabel(D.season);
      PCF.packboot.continueSeason(st.squad, st.youthPlus, rows.map(r => r.team.id), snap, carry);
      return next;
    }, [PRNG_SRC, 18]);
    await page.waitForFunction(
      (label) => window.PCF && PCF.DATA && PCF.DATA.season === label
        && PCF.league && PCF.league.state && PCF.league.state.preseason,
      nextLabel, { timeout: 90000 }).catch(() => {});
    await page.waitForSelector('#scr-body .pre', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(600);
  }

  if (prep === 'alineacion' || prep === 'tactica') {
    /* F-30: el oro unificado #fde047 sobre las dos pantallas que
       convivían con el suyo (#f3c75e / #f5b942). */
    await page.locator(`[data-open="${prep === 'alineacion' ? 'alineacion' : 'tacticas'}"]`).first().click();
    await page.waitForSelector(
      prep === 'alineacion' ? '#scr-body [data-alipro]' : '#scr-body [data-tacpro]',
      { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(1200);
  }

  if (prep === 'opciones') {
    /* PV-23: el diálogo OPCIONES calcado — se abre por la vía real del
       escritorio (el modal enseña todas las secciones a la vez). OJO:
       si el feedpop del staff quedó abierto, el primer clic solo lo
       cierra (el handler "fuera cierra" se traga el clic) — se retira
       antes de pulsar OPCIONES. */
    await page.evaluate(() => document.querySelector('#feedpop')?.remove());
    await page.locator('[data-open="opciones"]:visible').first().click({ timeout: 8000 });
    await page.waitForSelector('#modal-body .opc5 .opc5-vol input[type="range"]', { timeout: 10000 });
    await page.waitForTimeout(700);
  }

  if (prep === 'partidocfg') {
    /* F-39/PV-23: la pantalla de configuración del partido (PI-1)
       abierta por la vía real — Opciones → Configuración del partido
       (el calco ya no tiene pestañas: el botón está a la vista). */
    await page.evaluate(() => {
      const b = document.createElement('button');
      b.dataset.open = 'opciones';
      document.body.appendChild(b); b.click(); b.remove();
    });
    await page.waitForSelector('.opt-mcfg [data-open="partidocfg"]', { timeout: 8000 });
    await page.locator('.opt-mcfg [data-open="partidocfg"]').click();
    await page.waitForSelector('#scr-body .mcfg', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(900);
  }

  if (prep === 'resultados') {
    /* PV-01: la pantalla de resultados con varias jornadas reales
       jugadas — la tabla llena y la del usuario resaltada. */
    await avanzarJornadas(page, 6, { seed: 7 });
    await page.click('[data-open="resultados"]');
    await page.waitForSelector('#scr-body .p5res__list .p5res__row', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(500);
  }

  if (prep === 'clasificacion') {
    /* PV-02: la tabla tras varias jornadas reales — zonas pobladas,
       líder definido en el rail y la fila del usuario en oro. */
    await avanzarJornadas(page, 6, { seed: 7 });
    await page.click('[data-open="clasificacion"]');
    await page.waitForSelector('#scr-body .p5tbl tbody tr', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(500);
  }

  if (prep === 'calendario') {
    /* PV-03: el calendario tras varias jornadas reales — meses con
       días teñidos por competición, insignias V/E/D en los jugados,
       banda HOY y la lista de próximos viva. */
    await avanzarJornadas(page, 6, { seed: 7 });
    await page.locator('.row[data-open="calendario"]').first().click();
    await page.waitForSelector('#scr-body .p5cal .p5mon__d.has-ev', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(500);
  }

  if (prep === 'rival') {
    /* PV-04: el informe con la niebla cerrada — seis jornadas reales
       para que la calificación tenga historia (últimos resultados,
       posición, racha), el conocimiento del club rival ya alto por la
       vía honesta (know[club:id] — la regla 4 de la investigación) y el
       segundo con la rama seg.rival viva para que la figura del
       responsable enseñe su medidor. */
    await avanzarJornadas(page, 6, { seed: 7 });
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      const j = L.fixtureAt(s.view) ? s.view : s.ev;
      const fx = L.fixtureAt(j);
      if (fx) {
        const rid = fx.h === L.U ? fx.a : fx.h;
        s.know = s.know || {};
        s.know['club:' + rid] = 8;
      }
      if (s.staff2 && s.staff2.segundo) {
        const e = s.staff2.segundo;
        e.knowledge = (e.knowledge || []).filter(k => String(k).indexOf('seg.rival') !== 0);
        e.knowledge.push('seg.rival.fundamentos', 'seg.rival.patrones');
        e.level = Math.max(e.level || 1, 8);
      }
    });
    await page.click('[data-open="rival"]');
    await page.waitForSelector('#scr-body .p5riv', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(500);
  }

  if (prep === 'noticias') {
    /* PV-05: el papel «News extra» tras varias jornadas reales — el
       diario ya lleva crónicas y prensa de verdad; se siembran además
       movimientos con las claves reales del motor (jugadores de la
       propia plantilla) para que las pestañas FICHAJES/LESIONES/
       SANCIONES salgan pobladas — en agosto honesto van vacías, como
       en la captura de referencia. */
    await avanzarJornadas(page, 6, { seed: 7 });
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      const played = s.results.length;
      const propio = pos => (s.squad.find(p => p.pos === pos) || s.squad[0] || {}).name || 'Jugador';
      const rid = Object.keys(L.TEAM).find(k => k !== L.U && L.TEAM[k].name);
      const rival = L.TEAM[rid];
      [
        { key: '{name} es traspasado al {club} por {n} millones.', params: { name: propio('DEL'), club: rival.name, n: 31 }, cat: 'Fichajes' },
        { key: '{name} es traspasado al {club} por {n} millones.', params: { name: propio('MED'), club: rival.name, n: 18 }, cat: 'Fichajes' },
        { key: 'El {club} paga la cláusula de rescisión de {name}: {n} millones sin negociar — el club no podía impedirlo.', params: { club: rival.name, name: propio('DEF'), n: 24 }, cat: 'Fichajes' },
        { key: '{p} se retira lesionado: estará {n} semanas de baja.', params: { p: propio('DEF'), n: 4 }, cat: 'Enfermería' },
        { key: '{p} cumplirá un partido de sanción tras la expulsión.', params: { p: propio('MED') }, cat: 'Sanciones' },
      ].forEach(n => s.news.unshift({ played, ...n }));
    });
    await page.locator('[data-open="noticias"]').first().click();
    await page.waitForSelector('#scr-body .p5news__ln', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(500);
  }

  if (prep === 'fichar') {
    /* PV-06: «JUGADORES A LA VENTA» con los tres estados de ojeo a la
       vista — un informe completo (ME/MO exactas), un encargo en curso
       («Ojeando») y el resto en horquilla honesta; la tabla se agrupa
       por demarcación como en la pantalla original. */
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      const vis = L.visibleTransfers();
      s.know = s.know || {};
      /* Los estados se siembran por demarcación (la tabla los agrupa
         así): primer portero y primer defensa con informe completo,
         segundo portero con ojeo en curso — al abrir se ven las tres
         lecturas sin hacer scroll. */
      const por = vis.filter(t => t.pos === 'POR'), def = vis.filter(t => t.pos === 'DEF');
      if (por[0]) s.know[por[0].id] = 99;
      if (por[1]) { s.know[por[1].id] = 2; L.scoutFocusToggle(por[1].id); }
      if (def[0]) s.know[def[0].id] = 99;
      if (def[1]) s.know[def[1].id] = 3;
    });
    await page.click('[data-open="fichar"]');
    await page.waitForSelector('#scr-body .p5mkt .item[data-tr]', { timeout: 10000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'plantilla') {
    /* PV-10: GESTION DE LA PLANTILLA tras varias jornadas reales — la
       tabla por demarcaciones llega poblada y con la banda de estado
       viva: dos contratos en su último año (celda TOTAL amarilla con
       dígito rojo y tag «Último año»), un transferible por la vía real
       (transferList), un lesionado y un sancionado sembrados, y los
       titulares marcados. */
    await avanzarJornadas(page, 6, { seed: 7 });
    await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      const y1 = L.contractTargetYear();
      const cortos = [s.squad.find(p => p.pos === 'DEF'), s.squad.find(p => p.pos === 'DEL')];
      cortos.filter(Boolean).forEach(p => { p.contractEnd = y1; p.contractTotal = 3; });
      const ven = s.squad.find(p => p.pos === 'MED' && p.contractEnd > y1);
      if (ven) L.transferList(ven.id);
      const inj = s.squad.find(p => p.pos === 'DEF' && !s.xi.includes(p.id));
      if (inj) inj.injured = 3;
      const san = s.squad.find(p => p.pos === 'DEL' && !s.xi.includes(p.id) && !p.injured && p.contractEnd > y1);
      if (san) { san.suspended = 1; san.suspendedAt = s.ev; }
    });
    await page.locator('[data-open="plantilla"]').first().click();
    await page.waitForSelector('#scr-body .p5plant .tbl--p5plant tr.is-click', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(500);
  }

  if (prep === 'ficha') {
    /* PV-11: la ficha pjug del mánager — mismo semillero que 'plantilla'
       (6 jornadas, cortos, transferible/lesionado/sancionado) y se abre
       la ficha de un titular en último año de contrato: el panel DATOS
       llega poblado (foto, campos-color, bio, metros) y la zona GESTIÓN
       enseña la renovación viva. */
    await avanzarJornadas(page, 6, { seed: 7 });
    const pid = await page.evaluate(() => {
      const L = PCF.league, s = L.state;
      const y1 = L.contractTargetYear();
      const cortos = [s.squad.find(p => p.pos === 'DEF'), s.squad.find(p => p.pos === 'DEL')];
      cortos.filter(Boolean).forEach(p => { p.contractEnd = y1; p.contractTotal = 3; });
      const ven = s.squad.find(p => p.pos === 'MED' && p.contractEnd > y1);
      if (ven) L.transferList(ven.id);
      const inj = s.squad.find(p => p.pos === 'DEF' && !s.xi.includes(p.id));
      if (inj) inj.injured = 3;
      const san = s.squad.find(p => p.pos === 'DEL' && !s.xi.includes(p.id) && !p.injured && p.contractEnd > y1);
      if (san) { san.suspended = 1; san.suspendedAt = s.ev; }
      const pro = s.squad.find(p => s.xi.includes(p.id) && p.pos === 'DEL' && p.contractEnd === y1)
        || s.squad.find(p => s.xi.includes(p.id));
      if (pro) { pro.contractEnd = y1; pro.contractTotal = 3; }
      return pro && pro.id;
    });
    await page.locator('[data-open="plantilla"]').first().click();
    await page.waitForSelector('#scr-body .p5plant .tbl--p5plant tr.is-click', { timeout: 10000 }).catch(() => {});
    await page.locator(`#scr-body tr[data-action="open-ficha"][data-arg="${pid}"]`).first().click();
    await page.waitForSelector('#modal-body .ficha.pf5', { timeout: 8000 });
    await page.waitForTimeout(500);
  }

  if (prep === 'interactivo') {
    /* F-40: el partido JUGABLE por la vía real — SEGUIR → previa →
       «Partido interactivo». La captura coge la jugada en marcha:
       el anillo oro sobre el controlado, la pista de teclas abajo y
       un pase ya dado al compañero de banda. */
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="interactive"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="interactive"]');
    await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
    await page.waitForTimeout(800);
    /* PI-6: la captura se toma DURANTE el arranque — el destello del
       regate vive menos de un segundo; soltar la tecla antes lo dejaba
       fuera de la foto. */
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('c');
    await page.waitForTimeout(360);
  }

  if (prep === 'pi7') {
    /* F-45: la evidencia visual de PI-7 no es un panel sino la propia
       entrada. El partido corre sin input (la simulación viva) y la
       captura cae durante la falta — balón parado, equipos recompuestos
       y destello de infracción todavía en pantalla. */
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="interactive"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="interactive"]');
    await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
    let foul = null;
    for (let i = 0; i < 120 && !foul; i++) {
      await page.waitForTimeout(140);
      foul = await page.evaluate(() => {
        const a = PCF.matchviz.active() && PCF.matchviz.active().state().arcade;
        return a && a.foul ? { foul: a.foul, lastTackle: a.lastTackle } : null;
      });
    }
    if (!foul) console.log(`[${tag}] aviso: no hubo falta observable en la ventana de captura`);
    else console.log(`[${tag}] falta capturada: ${JSON.stringify(foul.lastTackle || {})}`);
  }

  if (prep === 'pi10') {
    /* F-48: la captura no dibuja una lesión — juega la carga que la
       provoca. El fixture fragiliza CA/EN del once (la especie física
       que manda la spec) para que la ventana no dependa del azar de una
       plantilla concreta; la entrada, la falta, el parte y la pausa son
       los del motor. */
    /* La fragilización debe ocurrir antes de montar: el visor copia los
       params del once en su modelo y una cirugía posterior no llega a la capa. */
    await page.evaluate(() => {
      const L = PCF.league;
      L.state.xi.forEach(id => {
        const p = L.player(id);
        if (p && p.params) { p.params.CA = 35; p.params.EN = 35; p.params.AG = 95; p.params.VE = 90; }
      });
    });
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="interactive"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="interactive"]');
    await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
    const full = () => page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state());
    const arc = async () => (await full() || {}).arcade;
    const steer = async (tx, ty, ms = 150) => {
      const a = await arc();
      if (!a || !a.ctlXY) return;
      const dx = tx - a.ctlXY[0], dy = ty - a.ctlXY[1];
      const ks = [];
      if (dx > 0.9) ks.push('ArrowRight'); else if (dx < -0.9) ks.push('ArrowLeft');
      if (dy > 0.9) ks.push('ArrowDown'); else if (dy < -0.9) ks.push('ArrowUp');
      for (const k of ks) await page.keyboard.down(k);
      await page.waitForTimeout(ms);
      for (const k of ks.reverse()) await page.keyboard.up(k);
    };
    const recover = async () => {
      const a = await arc();
      if (!a || !a.ctlXY || !a.ball) return;
      await steer(a.ball[0], a.ball[1], 220);
    };
    let inj = null;
    const t0 = Date.now();
    /* Misma caza jugada del harness: sprint pisado, llegada al último
       tercio y órbita corta del presionante. La entrada/falta/parte los
       decide el motor; el guion solo conduce. */
    await page.keyboard.up('c').catch(() => {});
    await page.keyboard.down('c').catch(() => {});
    for (let cycle = 0; cycle < 420 && !inj && Date.now() - t0 < 125000; cycle++) {
      const fs = await full();
      const a = fs && fs.arcade;
      if (!a) break;
      if (a.lastInjury && a.lastInjury.victimUser && a.lastInjury.status === 'hurt') { inj = a.lastInjury; break; }
      if (fs.paused) {
        await page.locator('[data-action="viz-pause"]').first().click().catch(() => {});
        await page.waitForTimeout(130);
        continue;
      }
      if (a.poss === 'u') {
        if (a.ctl !== a.holder) {
          await page.keyboard.press('Space');
          await page.waitForTimeout(90);
          continue;
        }
        const press = (a.ai && a.ai.pressXY || []).map(p => ({ p, d: Math.hypot(p[0] - a.ctlXY[0], p[1] - a.ctlXY[1]) }))
          .sort((x, y) => x.d - y.d);
        const pr = press.length ? press[0] : null;
        const fwd = a.side === 'h' ? 1 : -1;
        const attackX = fwd > 0 ? a.ctlXY[0] : 100 - a.ctlXY[0];
        if (attackX < 69) await steer(fwd > 0 ? 78 : 22, 31, 170);
        else if (pr && pr.d < 5.6) {
          const rx = a.ctlXY[0] - pr.p[0], ry = a.ctlXY[1] - pr.p[1];
          const rd = Math.hypot(rx, ry) || 1;
          const nx = rx / rd, ny = ry / rd;
          const spin = Math.floor(cycle / 5) % 2 ? 1 : -1;
          const tx = pr.p[0] + nx * 1.15 - ny * 3.4 * spin;
          const ty = pr.p[1] + ny * 1.15 + nx * 3.4 * spin;
          await steer(Math.max(3, Math.min(97, tx)), Math.max(3, Math.min(59, ty)), 105);
        } else if (pr) await steer(pr.p[0], pr.p[1], 135);
        else await page.waitForTimeout(150);
      } else if (a.poss === 'r' || a.poss === 'free') await recover();
      else await page.waitForTimeout(170);
    }
    await page.keyboard.up('c').catch(() => {});
    if (!inj) console.log(`[${tag}] aviso: no hubo lesión observable en la ventana de captura`);
    else {
      await page.waitForTimeout(650);
      console.log(`[${tag}] lesión capturada: ${inj.name || inj.victim} (${inj.typeName || 'lesión'})`);
    }
  }

  if (prep === 'pi12') {
    /* F-50: la escena se caza jugando, no por cirugía. El controlado se
       retira cuando el rival posee para no apagar el ataque; al nacer el
       saque se pausa en la espera, con el portero ya controlado y la
       composición de salida visible. */
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="interactive"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="interactive"]');
    await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
    await page.evaluate(() => { const c = PCF.matchviz.active(); if (c) c.setSpeed(4); });
    const arc = () => page.evaluate(() => {
      const mv = PCF.matchviz.active && PCF.matchviz.active();
      const st = mv && mv.state && mv.state();
      return st && st.arcade ? { finished: !!st.finished, min: st.min, ...st.arcade } : null;
    });
    const a0 = await arc();
    const back = a0 && a0.side === 'h' ? 'ArrowLeft' : 'ArrowRight';
    let backing = false;
    const setBacking = async on => {
      if (on === backing) return;
      backing = on;
      if (on) { await page.keyboard.down(back); await page.keyboard.down('ArrowDown'); }
      else { await page.keyboard.up(back); await page.keyboard.up('ArrowDown'); }
    };
    let hit = null, phase = 'entrega';
    for (let z = 0; z < 3; z++) {
      await page.keyboard.down(back);
      await page.keyboard.press('z');
      await page.waitForTimeout(150);
      await page.keyboard.up(back);
    }
    for (let i = 0; i < 240 && !hit; i++) {
      await page.waitForTimeout(80);
      const a = await arc();
      if (!a || a.finished) break;
      if (phase === 'entrega' && a.poss === 'r') { phase = 'retirada'; await setBacking(true); }
      if (a.setpiece && a.setpiece.kind === 'saque' && a.setpiece.side === 'u' && a.setpiece.phase === 'await') { hit = a; break; }
    }
    await setBacking(false);
    if (!hit) console.log(`[${tag}] aviso: no nació saque de puerta del usuario en la ventana de captura`);
    else {
      await page.evaluate(() => { const mv = PCF.matchviz.active(); if (mv) { mv.setSpeed(1); mv.pause(); } });
      await page.waitForFunction(() => {
        const img = document.querySelector('.mviz__sp img.mviz__pen-photo');
        return !img || (img.complete && img.naturalWidth > 0);
      }, { timeout: 1800 }).catch(() => {});
      await page.waitForTimeout(240);
      console.log(`[${tag}] saque capturado: ${JSON.stringify(hit.setpiece || {})}`);
    }
  }

  if (prep === 'pi14') {
    /* F-52: el descanso se alcanza por la vía del propio visor (salto al
       siguiente evento), no por cirugía del reloj. La captura queda en
       la parada real: rótulo PCF5, marcador, ALINEACIÓN y SEGUIR. */
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="interactive"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="interactive"]');
    await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
    const hit = await page.evaluate(() => {
      const c = PCF.matchviz.active();
      if (!c) return null;
      for (let i = 0; i < 90 && !c.state().halftime && !c.state().finished; i++) {
        const nm = c.jumpNext();
        if (nm == null) break;
      }
      const s = c.state();
      return { halftime: !!s.halftime, min: s.min, paused: !!s.paused };
    });
    if (!hit || !hit.halftime) console.log(`[${tag}] aviso: el salto no alcanzó el descanso (${JSON.stringify(hit)})`);
    else {
      await page.waitForTimeout(450);
      console.log(`[${tag}] descanso capturado: ${JSON.stringify(hit)}`);
    }
  }

  if (prep === 'pi13') {
    /* F-51: la falta se caza conduciendo de verdad contra la presión,
       acotada a la frontal para que no se convierta en penalti. Cuando
       la infracción cae fuera, se espera el tableau del libre y se
       pausa antes del golpeo automático: barrera, carta y ofrecidos. */
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="interactive"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="interactive"]');
    await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
    const full = () => page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state());
    const arc = async () => (await full() || {}).arcade;
    const steer = async (tx, ty, ms = 145) => {
      const a = await arc();
      if (!a || !a.ctlXY) return;
      const dx = tx - a.ctlXY[0], dy = ty - a.ctlXY[1];
      const ks = [];
      if (dx > 0.9) ks.push('ArrowRight'); else if (dx < -0.9) ks.push('ArrowLeft');
      if (dy > 0.9) ks.push('ArrowDown'); else if (dy < -0.9) ks.push('ArrowUp');
      for (const k of ks) await page.keyboard.down(k);
      await page.waitForTimeout(ms);
      for (const k of ks.reverse()) await page.keyboard.up(k);
    };
    const recoverBall = async () => {
      const a = await arc();
      if (a && a.ctlXY && a.ball) await steer(a.ball[0], a.ball[1], 210);
    };
    let hit = null;
    const t0 = Date.now();
    await page.keyboard.up('c').catch(() => {});
    await page.keyboard.down('c').catch(() => {});
    for (let cycle = 0; cycle < 300 && !hit && Date.now() - t0 < 100000; cycle++) {
      const fs = await full();
      const a = fs && fs.arcade;
      if (!a) break;
      if (a.setpiece && a.setpiece.kind === 'falta' && a.setpiece.side === 'u' && a.setpiece.phase === 'await') { hit = a; break; }
      if (fs.paused) {
        /* Una lesión coyuntural no puede tapar la pieza que se está
           capturando: se cierra primero el panel real y después se reanuda. */
        if (await page.locator('.mviz__panel:not([hidden])').count()) {
          await page.locator('[data-action="viz-changes"]').first().click().catch(() => {});
          await page.waitForTimeout(100);
        }
        await page.locator('[data-action="viz-pause"]').first().click().catch(() => {});
        await page.waitForTimeout(130);
        continue;
      }
      if (a.penalty || (a.setpiece && !(a.setpiece.kind === 'falta' && a.setpiece.side === 'u'))) {
        await page.waitForTimeout(170);
        continue;
      }
      if (a.poss === 'u') {
        if (a.ctl !== a.holder) {
          await page.keyboard.press('Space');
          await page.waitForTimeout(90);
          continue;
        }
        const press = (a.ai && a.ai.pressXY || []).map(p => ({ p, d: Math.hypot(p[0] - a.ctlXY[0], p[1] - a.ctlXY[1]) }))
          .sort((x, y) => x.d - y.d);
        const pr = press.length ? press[0] : null;
        const fwd = a.side === 'h' ? 1 : -1;
        const attackX = fwd > 0 ? a.ctlXY[0] : 100 - a.ctlXY[0];
        if (attackX > 78) await steer(fwd > 0 ? 74 : 26, 31, 135);
        else if (attackX < 65) await steer(fwd > 0 ? 73 : 27, 31, 165);
        else if (pr && pr.d < 5.5) {
          const rx = a.ctlXY[0] - pr.p[0], ry = a.ctlXY[1] - pr.p[1];
          const rd = Math.hypot(rx, ry) || 1;
          const nx = rx / rd, ny = ry / rd;
          const spin = Math.floor(cycle / 5) % 2 ? 1 : -1;
          const tx0 = pr.p[0] + nx * 1.15 - ny * 3.2 * spin;
          const ty = pr.p[1] + ny * 1.15 + nx * 3.2 * spin;
          const tx = fwd > 0 ? Math.min(78, tx0) : Math.max(22, tx0);
          await steer(Math.max(3, Math.min(97, tx)), Math.max(3, Math.min(59, ty)), 105);
        } else if (pr) {
          const tx = fwd > 0 ? Math.min(78, pr.p[0]) : Math.max(22, pr.p[0]);
          await steer(tx, pr.p[1], 125);
        } else await page.waitForTimeout(145);
      } else if (a.poss === 'r' || a.poss === 'free') await recoverBall();
      else await page.waitForTimeout(165);
    }
    await page.keyboard.up('c').catch(() => {});
    if (!hit) console.log(`[${tag}] aviso: no nació falta directa del usuario en la ventana de captura`);
    else {
      /* La falta capturada suele ser la misma entrada que produce el parte.
         Si esa lesión pausó el partido hay que salir primero de la parada
         real; si no, el reloj arcade no corre y la carta médica nunca se
         retira. Después dejamos respirar esos segundos iniciales para que la
         foto documente el libre —barrera y lanzador—, no dos cartas
         pisándose. El margen sigue siendo amplio antes del saque automático
         del usuario (4.2 s de carta frente a 5.4 s de espera del libre). */
      const injPaused = await page.evaluate(() => {
        const mv = PCF.matchviz.active();
        return !!(mv && mv.state && mv.state().paused);
      });
      if (injPaused) {
        if (await page.locator('.mviz__panel:not([hidden])').count()) {
          await page.locator('[data-action="viz-changes"]').first().click().catch(() => {});
          await page.waitForTimeout(100);
        }
        await page.locator('[data-action="viz-pause"]').first().click().catch(() => {});
        await page.waitForTimeout(140);
      }
      await page.waitForFunction(() => {
        const inj = document.querySelector('.mviz__inj');
        return !inj || inj.hidden || !inj.textContent.trim();
      }, { timeout: 4300 }).catch(() => {});
      await page.evaluate(() => { const mv = PCF.matchviz.active(); if (mv && !mv.state().paused) mv.pause(); });
      await page.waitForFunction(() => {
        const img = document.querySelector('.mviz__sp img.mviz__pen-photo');
        return !img || (img.complete && img.naturalWidth > 0);
      }, { timeout: 1800 }).catch(() => {});
      await page.waitForTimeout(240);
      console.log(`[${tag}] falta capturada: ${JSON.stringify(hit.setpiece || {})}`);
    }
  }

  if (prep === 'pi11') {
    /* F-49: la colocación del córner se provoca jugando, no por cirugía:
       conducir sobre la propia línea respeta la regla del último toque.
       Al montarse la escena se pausa el partido — la foto conserva el
       tableau en vez de depender del segundo escaso del saque automático. */
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="interactive"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="interactive"]');
    await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
    const arc = () => page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state().arcade);
    const a0 = await arc();
    const back = a0 && a0.side === 'h' ? 'ArrowLeft' : 'ArrowRight';
    await page.keyboard.down('c');
    await page.keyboard.down(back);
    let hit = null;
    for (let i = 0; i < 90 && !hit; i++) {
      await page.waitForTimeout(150);
      const a = await arc();
      if (a && a.stats && a.stats.corner > 0 && a.setpiece && a.setpiece.kind === 'corner') hit = a;
    }
    await page.keyboard.up(back);
    await page.keyboard.up('c');
    if (!hit) console.log(`[${tag}] aviso: no se concedió córner en la ventana de captura`);
    else {
      await page.evaluate(() => { const mv = PCF.matchviz.active(); if (mv) mv.pause(); });
      await page.waitForTimeout(220);
      console.log(`[${tag}] córner capturado: ${JSON.stringify(hit.setpiece || {})}`);
    }
  }

  if (prep === 'pi9') {
    /* F-47: la escena del penalti no se decreta — se juega. El script
       conduce al controlado hacia el área contraria con las flechas y
       fuerza el contacto con el regate; la contención automática rival
       entra con su azar contextual y, cuando la falta nace dentro, el
       visor monta el lanzamiento. La captura cae en la espera: banner,
       carta del lanzador, balón en el punto y la media luna compuesta. */
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="interactive"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="interactive"]');
    await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
    const arc = () => page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state().arcade);
    const steer = async (tx, ty, ms = 150) => {
      const a = await arc();
      if (!a || !a.ctlXY) return;
      const dx = tx - a.ctlXY[0], dy = ty - a.ctlXY[1];
      const ks = [];
      if (dx > 0.9) ks.push('ArrowRight'); else if (dx < -0.9) ks.push('ArrowLeft');
      if (dy > 0.9) ks.push('ArrowDown'); else if (dy < -0.9) ks.push('ArrowUp');
      for (const k of ks) await page.keyboard.down(k);
      await page.waitForTimeout(ms);
      for (const k of ks.reverse()) await page.keyboard.up(k);
    };
    let pen = null;
    for (let attempt = 0; attempt < 12 && !pen; attempt++) {
      let a = await arc();
      if (!a) break;
      const f = a.side === 'h' ? 1 : -1;
      const gx = f > 0 ? 93 : 7;
      for (let step = 0; step < 44 && !pen; step++) {
        a = await arc();
        if (!a) break;
        if (a.penalty) { pen = a; break; }
        if (a.foul && a.foul.penalty) break;      // la escena llega al soltar la falta
        if (a.poss !== 'u') {
          /* Sin balón el jugador real presiona: el controlado va al
             balón/portador y el robo por contacto hace el resto. La
             celebración ('dead') se deja pasar. */
          if ((a.poss === 'r' || a.poss === 'free') && a.ctlXY) await steer(a.ball[0], a.ball[1], 150);
          else await page.waitForTimeout(160);
          continue;
        }
        const inBox = (f > 0 ? a.ctlXY[0] : 100 - a.ctlXY[0]) >= 84.5 && a.ctlXY[1] >= 16.5 && a.ctlXY[1] <= 45.5;
        if (inBox) {
          const pr = a.ai && (a.ai.pressXY || []).length
            ? a.ai.pressXY.map(pp => ({ pp, d: Math.hypot(pp[0] - a.ctlXY[0], pp[1] - a.ctlXY[1]) })).sort((x, y) => x.d - y.d)[0]
            : null;
          if (pr && pr.d < 4.6) {
            const kk = gx - a.ctlXY[0] > 0 ? 'ArrowRight' : 'ArrowLeft';
            await page.keyboard.down(kk);
            await page.keyboard.down('c');
            await page.waitForTimeout(170);
            await page.keyboard.up('c');
            await page.keyboard.up(kk);
          } else await steer(gx, 31, 150);
          await page.waitForTimeout(120);
        } else await steer(gx, 31, 150);
      }
    }
    if (!pen) {
      for (let i = 0; i < 30 && !pen; i++) {
        await page.waitForTimeout(160);
        const a = await arc();
        if (a && a.penalty) pen = a;
      }
    }
    if (!pen) console.log(`[${tag}] aviso: no hubo penalti en la ventana de captura`);
    else {
      /* La escena estable de la espera: ni el vuelo ni la resolución —
         el rótulo y la carta son la evidencia. */
      await page.waitForTimeout(650);
      console.log(`[${tag}] penalti capturado: lado ${pen.penalty.side}, lanzador ${pen.penalty.taker}`);
    }
  }

  if (prep === 'pi8') {
    /* F-46: captura de la consecuencia, no del sorteo. Se usa la misma
       puerta oficial que recibe la capa arcade (liveArcadeFoul → feed
       vivo); cuando la roja emite, el visor retira al jugador y el panel
       de cambios lo enseña inhabilitado con su tarjeta. */
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body [data-action="interactive"]', { timeout: 10000 });
    await page.click('#modal-body [data-action="interactive"]');
    await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
    await page.waitForTimeout(500);
    const red = await page.evaluate(() => {
      const L = PCF.league;
      const mv = PCF.matchviz.active();
      const a = mv && mv.state().arcade;
      const pid = a && a.ctl;
      const p = pid != null ? L.player(pid) : null;
      if (!p) return null;
      L.liveArcadeFoul({
        pid: p.id, offenderUser: true, offender: p.short,
        victim: 'Míchel', victimUser: false,
        card: 'red', second: false, severity: 0.91,
      }, mv.state().min);
      return { pid: p.id, name: p.short };
    });
    if (!red) console.log(`[${tag}] aviso: sin controlado para la roja de captura`);
    else {
      await page.waitForFunction(pid => {
        const a = PCF.matchviz.active() && PCF.matchviz.active().state().arcade;
        return a && (a.sentOff || []).some(x => String(x.pid) === String(pid));
      }, red.pid, { timeout: 7000 }).catch(() => {});
      await page.waitForTimeout(300);
      await page.locator('[data-action="viz-changes"]').first().click();
      await page.waitForSelector('.mviz__panel:not([hidden]) .mviz__redcard', { timeout: 5000 }).catch(() => {});
      /* El panel crece bajo el campo y el modal es scrollable: la captura
         baja hasta la fila sancionada para que se lea la tarjeta y la
         inhabilitación, conservando encima el borde del campo con diez. */
      await page.evaluate(() => {
        const rc = document.querySelector('.mviz__redcard');
        if (rc) rc.scrollIntoView({ block: 'center' });
      });
      await page.waitForTimeout(350);
      console.log(`[${tag}] expulsión capturada: ${red.name} (${red.pid})`);
    }
  }

  if (prep === 'club') {
    /* PV-17: INFO MANAGER — siete jornadas para la fila «en curso» con
       números y valoraciones movidas, y la carrera sembrada con la
       misma forma que cierra closeSeason (club/clubId/obj/dir/afi
       sellados desde PV-17): dos temporadas atrás + títulos para que
       el detalle y el palmarés lleguen pobladas. */
    await avanzarJornadas(page, 7, { seed: 11 });
    await page.evaluate(() => {
      const L = PCF.league, s = L.state, D = PCF.DATA;
      const tm = L.team(L.U);
      s.career = {
        seasons: 3,
        history: [
          { season: '1997/1998', div: 1, league: D.leagueName || 'La Liga', club: tm.name, clubId: L.U,
            pos: 9, pts: 51, pg: 13, pe: 12, pp: 13, gf: 41, gc: 45, obj: 'failed', dir: 4, afi: 5 },
          { season: '1998/1999', div: 1, league: D.leagueName || 'La Liga', club: tm.name, clubId: L.U,
            pos: 4, pts: 65, pg: 19, pe: 8, pp: 11, gf: 55, gc: 39, obj: 'done', dir: 7, afi: 8 },
          { season: '1999/2000', div: 1, league: D.leagueName || 'La Liga', club: tm.name, clubId: L.U,
            pos: 10, pts: 49, pg: 13, pe: 10, pp: 15, gf: 44, gc: 50, obj: 'done', dir: 6, afi: 5 },
        ],
        palmares: [
          { season: '1998/1999', comp: 'copa', name: 'Copa del Rey' },
          { season: '1999/2000', comp: 'award', name: 'Mejor entrenador', n: 1 },
        ],
        signings: [],
      };
    });
    await openVia(page, 'club');
    await page.waitForSelector('#scr-body .p5mgr__r', { timeout: 10000 });
    await page.waitForTimeout(500);
  }

  if (prep === 'goleadores') {
    /* PV-18: la tabla del Pichichi tras ocho jornadas reales y los tres
       huecos COMPARA ocupados por la vía real (armar → pinchar fila)
       para que la gráfica dibuje las tres evoluciones coloreadas. */
    await avanzarJornadas(page, 8, { seed: 7 });
    await openVia(page, 'goles');
    await page.waitForSelector('#scr-body .p5gol__row', { timeout: 10000 });
    for (let i = 0; i < 3; i++) {
      await page.locator(`#scr-body .p5gol__cs:nth-child(${i + 1}) .p5gol__cmpb`).first().click();
      await page.waitForTimeout(250);
      await page.locator('#scr-body .p5gol__row').nth(i).click();
      await page.waitForTimeout(250);
    }
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.waitForTimeout(400);
  }

  if (prep === 'competicion') {
    /* PV-19: la pantalla de copa con la eliminatoria EN JUEGO — se
       avanza hasta que la ronda de octavos (ronda 1) tenga la ida
       jugada y la vuelta pendiente (las cajas IDA/VUELTA/TOTAL se ven
       con marcador real). Si el club cae antes, la captura queda
       honesta: la ronda fatal con el veredicto Eliminados. */
    await avanzarJornadas(page, 16, { seed: 7 });
    for (let i = 0; i < 12; i++) {
      const st = await page.evaluate(() => {
        const c = PCF.league.state.cups && PCF.league.state.cups.copa;
        const t1 = c && c.ties && c.ties[1];
        const lg = t1 && t1.legs ? t1.legs.length : 0;
        return { alive: !!(c && c.alive), drawn: !!t1, legs: lg, done: !!(t1 && t1.winner) };
      });
      if ((st.legs >= 1 && !st.done) || (!st.alive && st.drawn)) break;
      await avanzarJornadas(page, 1, { seed: 7 });
    }
    await openVia(page, 'competicion', 'copa');
    await page.waitForSelector('#scr-body .p5cmp', { timeout: 10000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'saveui') {
    /* PV-24: el diálogo GRABAR LIGA calcado — dos huecos ya escritos
       por la vía real (saveSlot con nombres distintos) para que la
       tabla LIGA|JUGADOR enseñe partidas pobladas junto a los huecos
       libres; el diálogo se abre por el botón real del desk y se
       elige el hueco 1 para que la caja inferior muestre su ficha. */
    await avanzarJornadas(page, 5, { seed: 7 });
    await page.evaluate(() => {
      PCF.league.saveSlot(1, 'LIGA DEL MÁLAGA');
      PCF.league.saveSlot(2, 'REMONTADA EN CASA');
    });
    await page.locator('.tool--save').first().click();
    await page.waitForSelector('.saveui .saveui__slot', { timeout: 8000 });
    await page.locator('.saveui__slot[data-sv="1"]').click();
    await page.waitForTimeout(400);
  }

  if (prep === 'partido') {
    /* PV-20: SEGUIR abre la previa del primer partido — el PANEL DE
       CONTROL con el careo de controladores, la tira meta y los dos
       onces (fotos reales cuando el índice las tiene) dentro del
       registro que el pitido borra. */
    await page.click('#btn-play');
    await page.waitForSelector('#modal-body .p5pan', { timeout: 10000 });
    await page.waitForSelector('#modal-body .p5pan__xi .mkt-face__img', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(600);
  }

  if (prep === 'util-abandonar') {
    /* PV-30: el navydlg de «¿Volver al menú principal?» — una jornada
       jugada para que haya progreso sin grabar y el modal abra por la
       vía real (sin progreso open('abandonar') vuelve directo). */
    await avanzarJornadas(page, 1, { seed: 7 });
    await openVia(page, 'abandonar');
    await page.waitForSelector('.modal--util5 .confirm__actions', { timeout: 8000 });
    await page.waitForTimeout(400);
  }

  if (prep === 'util-appcf') {
    /* PV-30: la confirmación destructiva calcada — DESPEDIR del
       secretario por la vía real (la tarjeta de empleados es
       intocable; lo que se captura es la capa .appcf encima) y un
       toast de aviso montado en la esquina para ver el mini-navydlg
       en la misma toma. */
    await openVia(page, 'empleados');
    await page.waitForSelector('.empcard[data-role="secretario"] [data-action="fire-staff"]', { timeout: 10000 });
    await page.locator('.empcard[data-role="secretario"] [data-action="fire-staff"]').first().click();
    await page.waitForSelector('.appcf [data-appcf="yes"]', { timeout: 8000 });
    await page.evaluate(() => {
      const el = document.getElementById('toast');
      el.querySelector('.toast__text').textContent = 'Póliza de Rufete cancelada';
      el.hidden = false;
    });
    await page.waitForTimeout(400);
  }

  await page.screenshot({ path: `${outDir}/${slug}-${tag}.png` });
  console.log(`[${tag}] → ${outDir}/${slug}-${tag}.png`);
  errores.push(...errors.map(e => `[${tag}] ${e}`));
  await page.close();
}

await browser.close();
if (errores.length) { console.log('ERRORES:'); errores.forEach(e => console.log(' -', e)); process.exit(1); }
console.log('OK');
