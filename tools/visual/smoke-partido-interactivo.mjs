/* smoke-partido-interactivo.mjs — e2e de la CONFIGURACIÓN DEL PARTIDO
   (factory F-39, spec docs/factory/specs/partido-interactivo.md PI-1).

   Verifica sobre el fixture canónico (Málaga CF, La Liga 2000/2001):

   1. API: S.mcfg {mode,speed,comments,keys} con los defectos de la spec
      (cursores + Z/X/C/Espacio/P), matchCfg/matchCfgSet/matchCfgKey
      (ok/conflict) /matchCfgKeysReset y MCFG_ACTIONS = las nueve.
   2. ACCESOS: desde Opciones (pestaña «Partido» → botón a la pantalla)
      y desde la previa del partido (botón «Configurar partido»,
      vuelta por screenReturn).
   3. UI: 4 tarjetas de modo (interactivo con chip «en camino»), seg de
      velocidad, switch de comentarios, diagrama de teclado con las 9
      teclas asignadas iluminadas y lista de acciones.
   4. REDEFINICIÓN: armar una acción muestra «Pulsa una tecla…», la
      tecla capturada queda asignada (e.code), el conflicto se avisa sin
      pisar el enlace, Esc cancela y Restaurar defectos repone la tabla.
   5. PERSISTENCIA: save + load conserva modo/velocidad/comentarios/teclas
      (está en el save, migración cero).
   6. PREVIA: el modo por defecto marca el botón primario btn--go y el
      interactivo ya es un modo vivo (F-40 lo desbloqueó).
   7. TECLA VIVA: la pausa redefinible funciona ya en el partido visual.
   8. JUGABLE (F-40, PI-2): el interactivo monta el visor con la capa
      arcade — anillo en el jugador controlado, posesión inicial del
      usuario, movimiento con flechas, pase con cambio de jugador, tiro
      con potencia que produce un GOL REAL inyectado al motor (marcador
      + LIVE.hg/ag), pausa por tecla y pitido final que compromete el
      partido (lastMatch con el gol jugado dentro).
   8b. HUD PI-5: placa calcada a PCF5 con mini-equipación, dorsal,
      apellido itálico, foto real/no_player y meter de forma; sigue el
      cambio manual/automático del jugador controlado.

   Uso: node tools/visual/smoke-partido-interactivo.mjs [url] [seed] */

import { harness, bootPartida, sembrar } from './lib-fixture.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const SEED = parseInt(process.argv[3] || '7', 10);

const { browser, page, errors, fails, check } = await harness();
page.on('dialog', (d) => d.accept().catch(() => {}));

const boot = await bootPartida(page, { url, sink: { errors } });
console.log('=== ARRANQUE ===');
console.log(JSON.stringify(boot, null, 1));
if (!boot.booted) { console.log('FAIL: no arrancó el pack'); await browser.close(); process.exit(1); }

/* ---------- 1. API y defectos ---------- */
const api = await page.evaluate(() => {
  const L = PCF.league, c = L.matchCfg();
  const before = { mode: c.mode, speed: c.speed, comments: c.comments, keys: { ...c.keys } };
  const conflict = L.matchCfgKey('shoot', c.keys.pass);
  const own = L.matchCfgKey('shoot', c.keys.shoot);
  const ok = L.matchCfgKey('shoot', 'KeyB');
  L.matchCfgKeysReset();
  return {
    fns: ['matchCfg', 'matchCfgSet', 'matchCfgKey', 'matchCfgKeysReset'].every(k => typeof L[k] === 'function'),
    acts: Array.isArray(L.MCFG_ACTIONS) ? L.MCFG_ACTIONS.slice() : [],
    defs: before,
    conflict, own, ok,
    keysAfter: { ...L.matchCfg().keys },
  };
});
check(api.fns, 'faltan exports de la configuración del partido');
check(api.acts.length === 9 && ['up', 'down', 'left', 'right', 'pass', 'shoot', 'sprint', 'change', 'pause']
  .every(a => api.acts.includes(a)), `MCFG_ACTIONS no son las nueve de la spec: ${api.acts}`);
check(api.defs.mode === 'cronica' && api.defs.speed === 1 && api.defs.comments === true,
  `los defectos de modo/velocidad/comentarios no son los esperados: ${JSON.stringify(api.defs)}`);
const DEF = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', pass: 'KeyZ', shoot: 'KeyX', sprint: 'KeyC', change: 'Space', pause: 'KeyP' };
check(Object.entries(DEF).every(([a, k]) => api.defs.keys[a] === k && api.keysAfter[a] === k),
  'la tabla por defecto no es cursores+Z/X/C/Espacio/P o el reset no la repuso');
check(api.conflict === 'conflict:pass', `el conflicto no se detectó: ${api.conflict}`);
check(api.own === 'ok', `reasignar a su propia tecla no debería chocar: ${api.own}`);
check(api.ok === 'ok', `la asignación sana no volvió ok: ${api.ok}`);
console.log('  api:', JSON.stringify({ acts: api.acts.length, conflict: api.conflict, own: api.own }));

/* ---------- 2. Acceso desde Opciones ---------- */
await page.evaluate(() => {
  const b = document.createElement('button');
  b.dataset.open = 'opciones';
  document.body.appendChild(b); b.click(); b.remove();
});
await page.waitForTimeout(700);
/* PV-23: Opciones ya no es un tabber — es el panel único PCF5. La sección
   vive identificada y el clic del harness la alcanza con scroll propio. */
check(await page.locator('[data-opc5="partido"]').count() === 1, 'no hay sección «Partido» en Opciones');
await page.locator('[data-opc5="partido"]').scrollIntoViewIfNeeded();
await page.waitForTimeout(250);
check(await page.locator('.opt-mcfg').count() === 1, 'la sección Partido no muestra el resumen de configuración');
await page.click('.opt-mcfg [data-open="partidocfg"]');
await page.waitForTimeout(800);
check(await page.locator('#screen:not([hidden]) .mcfg').count() === 1, 'la pantalla de configuración no se abrió desde Opciones');

/* ---------- 3. UI de la pantalla ---------- */
const ui = await page.evaluate(() => ({
  modos: document.querySelectorAll('.mcfg-mode').length,
  soon: !!document.querySelector('.mcfg-mode__soon'),
  onMode: document.querySelector('.mcfg-mode.is-on')?.dataset.arg || null,
  speeds: [...document.querySelectorAll('[data-action="mcfg-speed"]')].length,
  comments: !!document.querySelector('[data-action="mcfg-comments"]'),
  bound: document.querySelectorAll('.keycap.is-bound').length,
  acts: document.querySelectorAll('.mcfg-act').length,
  reset: !!document.querySelector('[data-action="mcfg-keys-reset"]'),
}));
check(ui.modos === 4, `no hay 4 tarjetas de modo (${ui.modos})`);
check(ui.soon, 'el modo interactivo no lleva el chip «en camino»');
check(ui.onMode === 'cronica', `el modo por defecto no arranca en crónica: ${ui.onMode}`);
check(ui.speeds === 3 && ui.comments, 'faltan el seg de velocidad o el switch de comentarios');
check(ui.bound === 9, `el diagrama no ilumina las 9 teclas asignadas (${ui.bound})`);
check(ui.acts === 9 && ui.reset, 'la lista de acciones o el botón de defectos no están');
console.log('  ui:', JSON.stringify(ui));

/* ---------- 4. Cambios de preferencia por la vía UI ---------- */
await page.click('.mcfg-mode[data-arg="viz"]');
await page.waitForTimeout(400);
await page.click('[data-action="mcfg-speed"][data-arg="4"]');
await page.waitForTimeout(300);
await page.click('[data-action="mcfg-comments"]');
await page.waitForTimeout(300);
const pref = await page.evaluate(() => { const c = PCF.league.matchCfg(); return { mode: c.mode, speed: c.speed, comments: c.comments }; });
check(pref.mode === 'viz' && pref.speed === 4 && pref.comments === false,
  `los clics no movieron la preferencia: ${JSON.stringify(pref)}`);

/* ---------- 5. Persistencia save/load ---------- */
const persist = await page.evaluate(() => {
  const L = PCF.league;
  L.save();
  const ok = L.load();
  const c = L.matchCfg();
  return { ok, mode: c.mode, speed: c.speed, comments: c.comments };
});
check(persist.ok === true, 'el save no cargó de vuelta');
check(persist.mode === 'viz' && persist.speed === 4 && persist.comments === false,
  `la configuración no sobrevivió al save/load: ${JSON.stringify(persist)}`);
console.log('  persist:', JSON.stringify(persist));

/* ---------- 6. Redefinición de teclas ---------- */
await page.click('.mcfg-act[data-arg="pass"]');
await page.waitForTimeout(300);
check(await page.locator('.mcfg-act.is-armed .mcfg-act__wait').count() === 1, 'armar la acción no muestra «Pulsa una tecla…»');
await page.keyboard.press('g');
await page.waitForTimeout(300);
const redef = await page.evaluate(() => PCF.league.matchCfg().keys.pass);
check(redef === 'KeyG', `la tecla capturada no quedó asignada: ${redef}`);
check(await page.locator('.keycap.is-bound').count() === 9, 'el diagrama no sigue iluminando las 9 teclas tras redefinir');

/* conflicto: asignar a «tiro» la tecla que ya es de «pase» */
await page.click('.mcfg-act[data-arg="shoot"]');
await page.waitForTimeout(300);
await page.keyboard.press('g');
await page.waitForTimeout(300);
const confl = await page.evaluate(() => ({
  shoot: PCF.league.matchCfg().keys.shoot,
  warn: !!document.querySelector('.mcfg__warn'),
}));
check(confl.warn, 'el conflicto no se avisó en la pantalla');
check(confl.shoot === 'KeyX', `el conflicto pisó el enlace vigente: ${confl.shoot}`);

/* Esc cancela la captura sin tocar nada */
await page.click('.mcfg-act[data-arg="sprint"]');
await page.waitForTimeout(300);
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
const esc = await page.evaluate(() => ({
  sprint: PCF.league.matchCfg().keys.sprint,
  armed: document.querySelectorAll('.mcfg-act.is-armed').length,
  screen: !document.querySelector('#screen').hidden,
}));
check(esc.sprint === 'KeyC' && esc.armed === 0, `Esc no canceló limpio: ${JSON.stringify(esc)}`);
check(esc.screen === true, 'Esc cerró la pantalla en vez de cancelar la captura');

/* Restaurar defectos */
await page.click('[data-action="mcfg-keys-reset"]');
await page.waitForTimeout(300);
const resetKeys = await page.evaluate(() => PCF.league.matchCfg().keys);
check(resetKeys.pass === 'KeyZ' && resetKeys.shoot === 'KeyX' && resetKeys.pause === 'KeyP',
  'Restaurar defectos no repuso la tabla');
console.log('  teclas: redefinida KeyG, conflicto avisado, Esc cancela, defectos repuestos');

/* ---------- 7. Acceso desde la previa + primario por defecto ---------- */
await page.click('[data-action="close-screen"]');
await page.waitForTimeout(600);
await page.evaluate(() => {
  const b = document.createElement('button');
  b.dataset.open = 'partido';
  document.body.appendChild(b); b.click(); b.remove();
});
await page.waitForTimeout(700);
const previa = await page.evaluate(() => ({
  cfg: !!document.querySelector('#match-actions [data-open="partidocfg"]'),
  inter: !!document.querySelector('#match-actions [data-action="interactive"]:not([disabled])'),
  go: document.querySelector('#match-actions .btn--go')?.dataset.action || null,
}));
check(previa.cfg, 'la previa no tiene el botón «Configurar partido»');
check(previa.inter, 'la previa no muestra el modo interactivo jugable');
check(previa.go === 'viz', `el modo por defecto no marca el primario: ${previa.go}`);

/* el interactivo como modo por defecto lleva el primario btn--go */
await page.evaluate(() => PCF.league.matchCfgSet({ mode: 'interactive' }));
await page.evaluate(() => {
  const b = document.createElement('button');
  b.dataset.open = 'partido';
  document.body.appendChild(b); b.click(); b.remove();
});
await page.waitForTimeout(400);
check(await page.locator('#match-actions [data-action="interactive"].btn--go').count() === 1,
  'el interactivo elegido no lleva el primario en la previa');
await page.evaluate(() => PCF.league.matchCfgSet({ mode: 'viz' }));

/* previa → configuración → volver devuelve al modal del partido */
await page.click('#match-actions [data-open="partidocfg"]');
await page.waitForTimeout(700);
check(await page.locator('#screen:not([hidden]) .mcfg').count() === 1, 'la previa no abrió la configuración');
await page.click('[data-action="close-screen"]');
await page.waitForTimeout(700);
check(await page.locator('#modal:not([hidden]) .match__actions [data-action="viz"]').count() === 1,
  'al volver no reapareció la previa del partido');

/* ---------- 8. La tecla de pausa ya manda en el partido visual ---------- */
await sembrar(page, SEED);
/* La sección de preferencias deja la velocidad en ×4. En el visual no
   interactivo eso cruza el 45' durante la espera de montaje y PI-14
   ocupa la parada con su pantalla de descanso: aquí se mide la tecla de
   pausa en juego ordinario, no la reanudación del descanso. */
await page.evaluate(() => PCF.league.matchCfgSet({ speed: 1 }));
await page.click('#match-actions [data-action="viz"]');
await page.waitForTimeout(1600);
check(await page.locator('.mviz').count() === 1, 'el partido visual no montó el visor');
await page.keyboard.press('p');
await page.waitForTimeout(400);
const paused1 = await page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state().paused);
check(paused1 === true, 'la tecla de pausa no pausó el partido visual');
await page.keyboard.press('p');
await page.waitForTimeout(400);
const paused2 = await page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state().paused);
check(paused2 === false, 'la tecla de pausa no reanudó el partido visual');
console.log('  viz: pausa por tecla P alterna pausado', paused1, '→', paused2);
/* cerrar el modal fuerza el pitido final (liveCommit) — estado sano */
await page.keyboard.press('Escape');
await page.waitForTimeout(800);
check(await page.evaluate(() => !PCF.league.liveMatch()), 'el partido abierto no cerró al salir de la previa');

/* ---------- 9. El modo interactivo se JUEGA (F-40) ---------- */
await page.evaluate(() => PCF.league.matchCfgSet({ speed: 1 }));
/* PI-3: instantánea de carrera antes de jugar — la integración se mide
   contra ella al comprometer el partido. */
const preMatch = await page.evaluate(() => ({
  moral: Object.fromEntries(PCF.league.state.xi.map(id => [id, (PCF.league.player(id) || {}).moral || 0])),
}));
await sembrar(page, SEED);
/* Fixture físico controlado de PI-10: tiene que existir ANTES de montar
   el interactivo, porque el visor copia los params del once en su modelo.
   La especie es la de la spec — CA/EN bajos pagan más; AG/VE altas solo
   hacen que el portador llegue de verdad a la zona de contacto. Se
   restaura en cuanto termina la caza. También se cubre la vacante de
   médico: sin empleado no hay feed por diseño y esta sección prueba ese canal. */
const pi10Fixture = await page.evaluate(() => {
  const L = PCF.league;
  const attrs = {};
  L.state.xi.forEach(id => {
    const p = L.player(id);
    if (!p) return;
    /* Una parte de la plantilla 2000/01 todavía viene sin params finos:
       el motor deriva entonces todo de la media y el «cuerpo frágil» del
       laboratorio no existía (la lesión observada salía con chance ~0.22,
       no en el techo ~0.42). Igual que en el espejo rival, el fixture
       presta el objeto mínimo antes del montaje y lo retira al restaurar. */
    const had = !!p.params;
    attrs[id] = {
      had, med: p.med || 70,
      CA: had ? p.params.CA : (p.med || 70), EN: had ? p.params.EN : (p.med || 70),
      AG: had ? p.params.AG : (p.med || 70), VE: had ? p.params.VE : (p.med || 70),
    };
    if (!had) p.params = {};
    p.params.CA = 35; p.params.EN = 35; p.params.AG = 95; p.params.VE = 90;
  });
  if (!L.state.staff2) L.state.staff2 = {};
  const hadMedico = !!L.state.staff2.medico;
  const medico = L.state.staff2.medico || null;
  if (!hadMedico) L.state.staff2.medico = {
    id: 'pi10-medico-fixture', name: 'Médico fixture', level: 6,
    age: 45, knowledge: [], exclusiveChoices: [], research: null,
  };
  /* Espejo rival: el índice ligero no trae params en el pack, así que el
     fixture se los presta antes del montaje. La entrada sigue siendo real;
     solo controlamos que el receptor también tenga el cuerpo frágil que la
     spec usa para subir el riesgo. */
  const fx = L.fixtureAt(L.state.ev);
  const userT = PCF.DATA && PCF.DATA.userTeam;
  const rivalT = fx ? (fx.h === userT ? fx.a : fx.h) : null;
  const rivalParams = [];
  if (rivalT && PCF.DATA && PCF.DATA.leaguePlayers && PCF.DATA.leaguePlayers[rivalT]) {
    PCF.DATA.leaguePlayers[rivalT].slice(0, 11).forEach((pl, i) => {
      rivalParams.push({ i, med: pl.med || 70, had: !!pl.params, params: pl.params ? { ...pl.params } : null });
      pl.params = { ...(pl.params || {}), CA: 35, EN: 35 };
    });
  }
  return { attrs, hadMedico, medico, rivalT, rivalParams };
});
await page.evaluate(() => {
  const b = document.createElement('button');
  b.dataset.open = 'partido';
  document.body.appendChild(b); b.click(); b.remove();
});
await page.waitForTimeout(700);
await page.click('#match-actions [data-action="interactive"]');
await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
/* La comprobación de la posesión inicial es del saque, no de «lo que
   quede tras medio minuto de presión». Se congela nada más montar para
   verificar HUD y arranque sin que la IA pueda robar antes de tiempo. */
await page.evaluate(() => { const mv = PCF.matchviz.active(); if (mv) mv.pause(); });
check(await page.locator('.mviz').count() === 1, 'el interactivo no montó el visor');
check(await page.locator('.mviz__ctlring').count() === 1, 'no hay anillo en el jugador controlado');
check(await page.locator('.mviz__keys').count() === 1, 'falta la pista de teclas del interactivo');

/* PI-5: la placa/HUD del jugador controlado nace visible con identidad
   real — mini-equipación, dorsal, apellido, foto cosechada o no_player,
   y el meter blanco/gris de forma que enseña la captura de PCF5. */
await page.waitForFunction(() => {
  const img = document.querySelector('.mviz__tag-photo');
  return img && img.complete && img.naturalWidth > 0;
}, { timeout: 3500 }).catch(() => {});
const hud0 = await page.evaluate(() => {
  const tag = document.querySelector('.mviz__tag');
  const img = document.querySelector('.mviz__tag-photo');
  const meter = document.querySelector('.mviz__tag-meter');
  const fill = meter && meter.querySelector('i');
  const arc = PCF.matchviz.active() && PCF.matchviz.active().state().arcade;
  const pl = arc && arc.ctl != null ? PCF.league.player(arc.ctl) : null;
  const qidOf = p => {
    const sid = String(p && p.id || '');
    if (/-[py]\d+$/.test(sid)) return null;
    const mq = /Q\d+/.exec(sid);
    return mq ? mq[0] : (p && p.qid) || null;
  };
  const cs = tag ? getComputedStyle(tag) : null;
  const mr = meter && !meter.hidden && fill ? { w: fill.getBoundingClientRect().width, total: meter.getBoundingClientRect().width } : null;
  return {
    visible: !!(tag && !tag.hidden), ctl: arc && arc.ctl,
    kit: !!document.querySelector('.mviz__tag .mviz__kit'),
    num: document.querySelector('.mviz__tag-num')?.textContent.trim() || null,
    name: document.querySelector('.mviz__tag-name')?.textContent.trim() || null,
    qid: img ? img.dataset.qid || null : null,
    src: img ? img.getAttribute('src') : null,
    loaded: !!(img && img.complete && img.naturalWidth > 0),
    fontStyle: cs ? cs.fontStyle : null,
    boxed: cs ? cs.backgroundImage !== 'none' || cs.borderTopWidth !== '0px' : true,
    meter: mr, expected: pl ? { num: pl.num != null ? String(pl.num) : null, name: pl.short, qid: qidOf(pl), form: Math.round(pl.form || 0) } : null,
  };
});
check(hud0.visible && hud0.kit && hud0.num && hud0.name && hud0.qid && hud0.loaded,
  `la placa del controlado no nació completa: ${JSON.stringify(hud0)}`);
check(hud0.expected && hud0.num === hud0.expected.num && hud0.name === hud0.expected.name && hud0.qid === hud0.expected.qid,
  `la placa no refleja al jugador controlado real: ${JSON.stringify(hud0)}`);
check(hud0.src && (hud0.src.endsWith(`media/jugadores/${hud0.qid}.webp`) || hud0.src.endsWith('img/no_player.jpg')),
  `foto de la placa fuera de la cascada real/no_player: ${hud0.src}`);
check(hud0.fontStyle === 'italic' && !hud0.boxed,
  `la placa no está calcada al HUD suelto de PCF5: ${JSON.stringify({ fontStyle: hud0.fontStyle, boxed: hud0.boxed })}`);
check(hud0.meter && hud0.expected && Math.abs(hud0.meter.w / hud0.meter.total - hud0.expected.form / 100) < 0.08,
  `el meter de forma no sigue la forma real: ${JSON.stringify({ meter: hud0.meter, form: hud0.expected && hud0.expected.form })}`);
console.log('  pi5 hud inicial:', JSON.stringify({ num: hud0.num, name: hud0.name, qid: hud0.qid, src: hud0.src }));

/* PI-7: colector pasivo de entradas. El harness no tiene que adivinar
   el frame exacto: la propia página observa la observabilidad pública y
   guarda cada resolución con el contador de entradas como identidad. */
await page.evaluate(() => {
  window.__pi7Tackles = [];
  window.__pi7Seen = new Set();
  window.__pi10Injuries = [];
  window.__pi10Seen = new Set();
  clearInterval(window.__pi7Timer);
  window.__pi7Timer = setInterval(() => {
    const mv = PCF.matchviz && PCF.matchviz.active && PCF.matchviz.active();
    const full = mv && mv.state && mv.state();
    const a = full && full.arcade;
    if (!a) return;
    /* PI-14 hunde su verificación propia en una corrida limpia al final;
       en esta primera cascada destructiva el míster pulsa SEGUIR para no
       regalar medio partido de presupuesto temporal al descanso. */
    const halfGo = document.querySelector('[data-action="mviz-half-go"]');
    if (halfGo) halfGo.click();
    if (a.lastTackle && a.lastTackle.result !== 'lunge') {
      const st = a.stats || {};
      const key = [a.lastTackle.result, a.lastTackle.offender, a.lastTackle.victim, st.tacklesU || 0, st.tacklesR || 0].join('|');
      if (!window.__pi7Seen.has(key)) {
        window.__pi7Seen.add(key);
        window.__pi7Tackles.push(JSON.parse(JSON.stringify({ ...a.lastTackle,
          user: !!(a.lastTackle.offender && PCF.league.player(a.lastTackle.offender)),
          stats: { tacklesU: st.tacklesU, tacklesR: st.tacklesR, foulsU: st.foulsU, foulsR: st.foulsR } })));
      }
    }
    /* PI-10: la lesión dura menos frames que la entrada; se conserva con
       la pausa y los contadores del instante para poder juzgar la cadena
       falta→parte→cambio aunque el harness esté mirando otra jugada. */
    if (a.lastInjury) {
      const r = a.lastInjury;
      const key = ['inj', r.offender, r.victim, r.min, r.status].join('|');
      if (!window.__pi10Seen.has(key)) {
        window.__pi10Seen.add(key);
        window.__pi10Injuries.push(JSON.parse(JSON.stringify({ ...r,
          paused: !!full.paused, stats: { ...(a.stats || {}) } })));
      }
    }
  }, 70);
});
const pi7Tackles = () => page.evaluate(() => (window.__pi7Tackles || []).map(x => ({ ...x })));
const pi10Injuries = () => page.evaluate(() => (window.__pi10Injuries || []).map(x => ({ ...x })));

const a0 = await page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state());
check(a0 && a0.tickMs > 1000, `el reloj interactivo corre a velocidad de visor: ${a0 && a0.tickMs}`);
check(a0.arcade && a0.arcade.poss === 'u' && a0.arcade.ctl != null,
  `sin posesión/control inicial del usuario: ${JSON.stringify(a0.arcade)}`);

/* mover: la flecha desplaza al controlado hacia el ataque. El primer
   partido del fixture puede ser local o visitante, así que «adelante»
   depende del lado real expuesto por la capa. */
const moveK = a0.arcade.side === 'h' ? 'ArrowRight' : 'ArrowLeft';
const moveSign = a0.arcade.side === 'h' ? 1 : -1;
const x0 = a0.arcade.ctlXY[0];
await page.evaluate(() => { const mv = PCF.matchviz.active(); if (mv) mv.play(); });
await page.keyboard.down(moveK);
await page.waitForTimeout(700);
await page.keyboard.up(moveK);
const a1 = await page.evaluate(() => PCF.matchviz.active().state().arcade);
check((a1.ctlXY[0] - x0) * moveSign > 3.5,
  `el jugador controlado no avanzó con la flecha: ${x0}→${a1.ctlXY[0]} (${a0.arcade.side})`);

/* Helper: si el rival robó o el balón quedó suelto, dirige al
   controlado sobre el balón/portador hasta recuperar (robo por
   contacto) — el juego defensivo existe y el harness lo juega. */
const arcState = () => page.evaluate(() => {
  const mv = PCF.matchviz.active && PCF.matchviz.active();
  const st = mv && mv.state && mv.state();
  return st && st.arcade ? { paused: !!st.paused, finished: !!st.finished, speed: st.speed, min: st.min, ...st.arcade } : null;
});
let pi10HarnessDone = false;
const releaseLateInjuryPause = async () => {
  if (!pi10HarnessDone) return false;
  const a = await arcState();
  if (!a || !a.paused) return false;
  /* Lesiones posteriores a la verificación PI-10 son fútbol vivo, pero
     no deben congelar el resto del harness: se cierra el panel abierto
     y se reanuda. El lesionado puede seguir mermado, como manda la
     feature — la sustitución obligatoria ya se probó arriba. */
  if (await page.locator('.mviz__panel:not([hidden])').count()) {
    await page.locator('[data-action="viz-changes"]').first().click().catch(() => {});
    await page.waitForTimeout(100);
  }
  await page.locator('[data-action="viz-pause"]').first().click().catch(() => {});
  await page.waitForTimeout(140);
  return true;
};
const recover = async () => {
  for (let i = 0; i < 22; i++) {
    await releaseLateInjuryPause();
    const a = await arcState();
    if (!a) return a;
    if (a.poss === 'u') return a;
    if (a.poss === 'dead') { await page.waitForTimeout(500); continue; }   // celebración de gol o balón parado colocándose
    const dx = a.ball[0] - a.ctlXY[0], dy = a.ball[1] - a.ctlXY[1];
    const kx = dx > 2 ? 'ArrowRight' : dx < -2 ? 'ArrowLeft' : null;
    const ky = dy > 2 ? 'ArrowDown' : dy < -2 ? 'ArrowUp' : null;
    if (kx) await page.keyboard.down(kx);
    if (ky) await page.keyboard.down(ky);
    await page.waitForTimeout(320);
    if (kx) await page.keyboard.up(kx);
    if (ky) await page.keyboard.up(ky);
  }
  return arcState();
};
/* Las escenas de balón parado pueden cambiar el anillo al ejecutante y
   congelar la auto-selección mientras el partido está parado. Cuando una
   sección va a chutar/pasar necesita al PORTADOR controlado, no solo
   posesión del equipo: usa el cambio real de jugador hasta recuperarlo. */
const ensureHolderCtl = async (a0) => {
  let a = a0 || await arcState();
  for (let i = 0; i < 8 && a && a.poss === 'u' && a.ctl !== a.holder; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(120);
    a = await arcState();
  }
  return a;
};

/* ---------- 9c-0. PI-10 — lesión nacida de la entrada (F-48) ----------
   El portador se mete en la presión de verdad; solo una falta jugada
   puede producir parte. Si es del usuario, el partido se detiene y la
   salida es el panel real de cambios, no cirugía del harness. */
let pi10User = null;
let pi10Victim = null;
let pi10Sub = null;
let pi13User = null;
const pi10Steer = async (tx, ty, ms = 130) => {
  const a = await arcState();
  if (!a || !a.ctlXY) return;
  const dx = tx - a.ctlXY[0], dy = ty - a.ctlXY[1];
  const ks = [];
  if (dx > 1.0) ks.push('ArrowRight'); else if (dx < -1.0) ks.push('ArrowLeft');
  if (dy > 1.0) ks.push('ArrowDown'); else if (dy < -1.0) ks.push('ArrowUp');
  for (const k of ks) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of ks.reverse()) await page.keyboard.up(k);
};
const pi10LatestUser = async () => (await pi10Injuries())
  .filter(x => x.victimUser && x.status === 'hurt' &&
    typeof x.severity === 'number' && x.severity >= 0.3 &&
    (x.hard || x.behind > 0.35 || x.rel > 4)).slice(-1)[0] || null;
const pi10RestoreFixture = async () => page.evaluate(f => {
  const L = PCF.league;
  Object.entries(f.attrs || {}).forEach(([id, a]) => {
    const p = L.player(id);
    if (!p || !p.params) return;
    if (a.had) {
      p.params.CA = a.CA; p.params.EN = a.EN; p.params.AG = a.AG; p.params.VE = a.VE;
    } else {
      /* El visor guarda la referencia viva: primero queda equivaliendo al
         fallback de media y después desaparece del jugador oficial. */
      p.params.CA = a.med; p.params.EN = a.med; p.params.AG = a.med; p.params.VE = a.med;
      delete p.params;
    }
  });
  if (L.state.staff2) {
    if (f.hadMedico) L.state.staff2.medico = f.medico;
    else delete L.state.staff2.medico;
  }
  if (f.rivalT && PCF.DATA && PCF.DATA.leaguePlayers && PCF.DATA.leaguePlayers[f.rivalT]) {
    (f.rivalParams || []).forEach(r => {
      const pl = PCF.DATA.leaguePlayers[f.rivalT][r.i];
      if (!pl) return;
      const live = pl.params || {};
      if (r.had) {
        Object.keys(live).forEach(k => { if (!(k in (r.params || {}))) delete live[k]; });
        Object.assign(live, r.params || {});
        pl.params = live;
      } else {
        /* Sin params originales el fallback honesto es la media ligera.
           Conservamos el MISMO objeto vivo que copió el visor al montarse:
           borrar la propiedad del índice no rompe la referencia interna y
           además impediría reaplicar/retirar la fragilidad del espejo PI-10
           sin cirugía sobre el estado visual. */
        live.CA = r.med; live.EN = r.med;
        pl.params = live;
      }
    });
  }
}, pi10Fixture);
/* Helpers de balón parado compartidos por PI-12 y PI-11. Se declaran
   antes de las cazas porque ambas verificaciones los reutilizan. */
const spDom = async () => {
  await page.waitForFunction(() => {
    const img = document.querySelector('.mviz__sp img.mviz__pen-photo');
    return !img || (img.complete && img.naturalWidth > 0);
  }, { timeout: 1400 }).catch(() => {});
  return page.evaluate(() => {
    const el = document.querySelector('.mviz__sp');
    const img = el ? el.querySelector('img.mviz__pen-photo') : null;
    return {
      visible: !!(el && !el.hidden),
      text: el ? (el.textContent || '').trim() : '',
      src: img ? img.getAttribute('src') : null,
      loaded: !!(img && img.complete && img.naturalWidth > 0),
    };
  });
};
const resolveSetpiece = async (hit, kind, side, tag) => {
  check(hit && hit.setpiece && hit.setpiece.kind === kind && hit.setpiece.side === side && hit.setpiece.phase === 'await',
    `${tag}: la escena no nació en espera: ${JSON.stringify(hit && hit.setpiece)}`);
  check(hit && hit.poss === 'dead', `${tag}: la colocación no congeló la posesión: ${hit && hit.poss}`);
  const dom0 = await spDom();
  const banner = kind === 'corner' ? '¡Córner!' : kind === 'saque' ? '¡Saque de puerta!' : kind === 'falta' ? '¡Falta directa!' : '¡Saque de banda!';
  check(dom0.visible && dom0.text.indexOf(banner) === 0 && dom0.text.length > banner.length + 1,
    `${tag}: banner/carta ausente o sin ejecutante: ${JSON.stringify(dom0)}`);
  check(dom0.src && (dom0.src.indexOf('media/jugadores/') === 0 || dom0.src === 'img/no_player.jpg') && dom0.loaded,
    `${tag}: la carta no usa foto real/no_player cargada: ${JSON.stringify(dom0)}`);
  const statKey = kind === 'corner'
    ? (side === 'u' ? 'cornerTakenU' : 'cornerTakenR')
    : kind === 'saque'
      ? (side === 'u' ? 'saqueTakenU' : 'saqueTakenR')
      : kind === 'falta'
        ? (side === 'u' ? 'freeTakenU' : 'freeTakenR')
        : (side === 'u' ? 'lateralTakenU' : 'lateralTakenR');
  const n0 = hit && hit.stats ? (hit.stats[statKey] || 0) : 0;
  let exec = null;
  for (let i = 0; i < 36 && !exec; i++) {
    await page.waitForTimeout(120);
    const a = await arcState();
    if (a && a.stats && (a.stats[statKey] || 0) > n0) exec = a;
  }
  check(exec, `${tag}: el saque no se ejecutó`);
  if (!exec) return null;
  const exLast = exec.lastSetpiece || {};
  check(exec.setpiece && (exec.setpiece.phase === 'flight' || exec.setpiece.phase === 'done'),
    `${tag}: el saque ejecutado no quedó en vuelo: ${JSON.stringify(exec.setpiece)}`);
  check(exLast.kind === kind && exLast.side === side &&
    (kind === 'falta' && exLast.mode === 'directo' ? exLast.receiver == null : exLast.receiver != null),
    `${tag}: la ejecución no expone lado/receptor real: ${JSON.stringify(exLast)}`);
  if (kind === 'corner') {
    check(typeof exLast.precision === 'number' && typeof exLast.quality === 'number' &&
      (exLast.post === 'near' || exLast.post === 'far') && typeof exLast.power === 'number',
      `${tag}: el centro no expone precisión/palo/potencia PA-CA: ${JSON.stringify(exLast)}`);
  }
  if (kind === 'saque') {
    check((exLast.mode === 'corto' || exLast.mode === 'largo') && typeof exLast.precision === 'number' &&
      typeof exLast.quality === 'number' && typeof exLast.power === 'number' &&
      typeof exLast.targetX === 'number' && typeof exLast.targetY === 'number',
      `${tag}: el saque no expone modo/potencia/precisión/zona PA-CA-PO: ${JSON.stringify(exLast)}`);
  }
  if (kind === 'falta') {
    check((exLast.mode === 'corto' || exLast.mode === 'directo') && typeof exLast.quality === 'number' &&
      typeof exLast.power === 'number' && typeof exLast.distance === 'number' && typeof exLast.wall === 'number' &&
      exLast.wall >= 1,
      `${tag}: la falta no expone modo/potencia/calidad/distancia/barrera: ${JSON.stringify(exLast)}`);
    if (exLast.mode === 'directo') check(typeof exLast.precision === 'number' && typeof exLast.sy === 'number',
      `${tag}: el disparo de falta no expone precisión ni punto de remate: ${JSON.stringify(exLast)}`);
  }
  const okResults = kind === 'corner'
    ? ['recepcion', 'interceptado', 'sin-recepcion', 'remate']
    : kind === 'falta'
      ? ['recepcion', 'interceptado', 'sin-recepcion', 'gol', 'parada', 'fuera', 'palo', 'bloqueado']
      : ['recepcion', 'interceptado', 'sin-recepcion'];
  let end = null, finLive = null;
  for (let i = 0; i < 42; i++) {
    await page.waitForTimeout(120);
    const a = await arcState();
    const cur = a && a.lastSetpiece;
    /* El gol de un libre directo encadena celebración y saque de centro:
       durante esa pausa el temporizador visual de lastSetpiece puede
       caducar antes de que el partido vuelva. La resolución terminal se
       conserva en caliente al primer vistazo — es observabilidad pública,
       no cirugía— y el cierre/continuidad se sigue exigiendo después. */
    if (!finLive && cur && cur.kind === kind && cur.side === side && okResults.includes(cur.result)) {
      finLive = JSON.parse(JSON.stringify(cur));
    }
    if (a && !a.setpiece) { end = a; break; }
  }
  check(end, `${tag}: la escena no se cerró tras el vuelo`);
  const fin = finLive || (end && end.lastSetpiece) || (exec && exec.lastSetpiece) || null;
  check(fin && okResults.includes(fin.result),
    `${tag}: resultado final de vuelo incoherente: ${JSON.stringify(fin)}`);
  check(fin && (kind === 'falta' && fin.mode === 'directo' ? fin.receiver == null : fin.receiver != null) &&
    typeof fin.auto === 'boolean',
    `${tag}: la traza final perdió receptor/modo de ejecución: ${JSON.stringify(fin)}`);
  if (kind === 'corner') check(fin && typeof fin.precision === 'number' && typeof fin.post === 'string',
    `${tag}: la traza final perdió la precisión del centro: ${JSON.stringify(fin)}`);
  if (end && end.poss === 'dead') {
    for (let i = 0; i < 12 && end.poss === 'dead'; i++) {
      await page.waitForTimeout(140);
      end = await arcState() || end;
    }
  }
  check(end && end.poss !== 'dead',
    `${tag}: el partido quedó muerto tras el saque: ${JSON.stringify(end && { poss: end.poss, ball: end.ball, last: fin })}`);
  console.log(`  ${kind === 'saque' ? 'pi12' : kind === 'falta' ? 'pi13' : 'pi11'} ${tag}:`, JSON.stringify({
    taker: hit && hit.setpiece && hit.setpiece.taker,
    exec: exec && exec.stats ? { lateralU: exec.stats.lateralTakenU, lateralR: exec.stats.lateralTakenR, cornerU: exec.stats.cornerTakenU, cornerR: exec.stats.cornerTakenR, saqueU: exec.stats.saqueTakenU, saqueR: exec.stats.saqueTakenR, freeU: exec.stats.freeTakenU, freeR: exec.stats.freeTakenR } : null,
    fin, endPoss: end && end.poss,
  }));
  return { hit, exec, end, fin, dom0 };
};


/* Pruebas de juego abierto que necesitan minutos frescos. La primera
   corrida se consume con entradas, tarjetas, penaltis y faltas PI-13; en
   ella llegaban al 88' sin margen real. Se reutiliza la corrida limpia de
   PI-12 —mismo fixture, partido vivo y sin cirugía de reloj— para medir
   palo, apoyo, corte de presión y el córner del usuario. */
const runPiOpenPlayProbes = async () => {
  const fwdState = await arcState();
  const fwdProbe = fwdState && fwdState.side === 'h' ? 'ArrowRight' : 'ArrowLeft';
  /* PALO: tiros dirigidos a la escuadra — la madera escupe el balón
     vivo. Reintenta la jugada: gol, parada, fuera y palo compiten. */
  let palo = 0, supportSeen = false;
  const palo0 = ((await arcState()) || {}).stats ? (await arcState()).stats.palo : 0;
  let realShots = 0;
  for (let t = 0; t < 18 && !palo && realShots < 12; t++) {
    await recover();
    await page.keyboard.down('c'); await page.keyboard.down(fwdProbe);
    for (let i = 0; i < 18; i++) {
      await page.waitForTimeout(260);
      const a = await arcState();
      if (a && a.ai && a.ai.support) supportSeen = true;
      if (!a || a.poss !== 'u') break;
      const gl = a.side === 'h' ? 99 - a.ball[0] : a.ball[0];
      if (gl < 30) break;
    }
    await page.keyboard.up('c'); await page.keyboard.up(fwdProbe);
    const a3 = await ensureHolderCtl(await recover());
    if (!a3 || a3.poss !== 'u' || a3.ctl !== a3.holder) continue;
    const shotsBefore = a3.stats ? (a3.stats.shotsU || 0) : 0;
    const aimK = a3.ball[1] < 31 ? 'ArrowDown' : 'ArrowUp';   // palo lejano al portero
    await page.keyboard.down(aimK);
    await page.keyboard.down('x');
    await page.waitForTimeout(650);
    await page.keyboard.up('x');
    await page.keyboard.up(aimK);
    let shotCounted = false;
    for (let i = 0; i < 14 && !palo; i++) {
      await page.waitForTimeout(150);
      const a = await arcState();
      if (a && a.stats && !shotCounted && (a.stats.shotsU || 0) > shotsBefore) { shotCounted = true; realShots++; }
      if (a && a.stats && a.stats.palo > palo0) palo = a.stats.palo - palo0;
      if (a && a.poss === 'u') break;                  // resuelto: siguiente
    }
  }
  check(palo > 0, `${realShots} tiros dirigidos a la escuadra sin tocar la madera`);
  check(supportSeen, 'nunca se vio el desmarque de apoyo en ataque');

  /* PASE A PRESIÓN: el envío lanzado al cuerpo del presionador sale
     cortado — pegando en él (rebote) o interceptado en la trayectoria
     (robo). Se apunta al presionador que las banderas de IA exponen. */
  let reb = null;
  const s00 = ((await arcState()) || {}).stats || {};
  const reb0 = s00.rebote || 0, stl0 = s00.stealsR || 0;
  for (let t = 0; t < 12 && !reb; t++) {
    await recover();
    await page.waitForTimeout(1100);                   // el presionador llega
    const a = await arcState();
    if (!a || a.poss !== 'u' || !a.ai || !a.ai.pressXY || !a.ai.pressXY.length) continue;
    const d0 = a.ai.pressXY.map(p => ({ p, d: Math.hypot(p[0] - a.ball[0], p[1] - a.ball[1]) })).sort((x, y) => x.d - y.d)[0];
    if (d0.d > 6) continue;
    const dirk = Math.abs(d0.p[0] - a.ball[0]) > Math.abs(d0.p[1] - a.ball[1])
      ? (d0.p[0] > a.ball[0] ? 'ArrowRight' : 'ArrowLeft')
      : (d0.p[1] > a.ball[1] ? 'ArrowDown' : 'ArrowUp');
    await page.keyboard.down(dirk);
    await page.keyboard.press('z');
    await page.keyboard.up(dirk);
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(140);
      const a2 = await arcState();
      if (a2 && a2.stats && (a2.stats.rebote > reb0 || a2.stats.stealsR > stl0)) { reb = a2; break; }
      if (a2 && a2.poss === 'u') break;
    }
  }
  check(reb, 'pases lanzados a la presión sin corte (rebote ni robo)');

  /* PI-11 — CÓRNER DEL USUARIO jugado con las teclas. La jugada sigue
     naciendo en el campo: remate real, estirada del portero y desvío por la
     línea. El fixture físico es coyuntural y se restaura antes de cerrar el
     partido; PA/CA del lanzador NO se tocan, porque son quienes firman el centro. */
  const pi11CFixture = await page.evaluate(() => {
    const L = PCF.league;
    const attrs = {};
    L.state.xi.forEach(id => {
      const pl = L.player(id);
      if (pl && pl.params) {
        attrs[id] = { VE: pl.params.VE, AG: pl.params.AG, TI: pl.params.TI, FE: pl.params.FE };
        pl.params.VE = 96; pl.params.AG = 96; pl.params.TI = 92; pl.params.FE = 92;
      }
    });
    const fx = L.fixtureAt(L.state.ev);
    const userT = PCF.DATA && PCF.DATA.userTeam;
    const rivalT = fx ? (fx.h === userT ? fx.a : fx.h) : null;
    const rivalParams = [];
    if (rivalT && PCF.DATA && PCF.DATA.leaguePlayers && PCF.DATA.leaguePlayers[rivalT]) {
      PCF.DATA.leaguePlayers[rivalT].slice(0, 11).forEach((pl, i) => {
        rivalParams.push({ i, had: !!pl.params, params: pl.params ? { ...pl.params } : null, med: pl.med || 70 });
        pl.params = { ...(pl.params || {}), VE: 35, EN: 35, PO: 99, CA: 45 };
      });
    }
    return { attrs, rivalT, rivalParams };
  });
  const pi11CRestore = () => page.evaluate(f => {
    const L = PCF.league;
    Object.entries(f.attrs || {}).forEach(([id, a]) => {
      const pl = L.player(id);
      if (pl && pl.params) { pl.params.VE = a.VE; pl.params.AG = a.AG; pl.params.TI = a.TI; pl.params.FE = a.FE; }
    });
    if (f.rivalT && PCF.DATA && PCF.DATA.leaguePlayers && PCF.DATA.leaguePlayers[f.rivalT]) {
      (f.rivalParams || []).forEach(r => {
        const pl = PCF.DATA.leaguePlayers[f.rivalT][r.i];
        if (!pl) return;
        if (r.had) pl.params = { ...(r.params || {}) };
        else { delete pl.params; }
      });
    }
  }, pi11CFixture);
  await sembrar(page, 113);
  let corU = null;
  const corU0 = ((await arcState()) || {}).stats || {};
  for (let t = 0; t < 16 && !corU; t++) {
    await recover();
    await page.keyboard.down('c'); await page.keyboard.down(fwdProbe);
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(210);
      const a = await arcState();
      if (!a || a.poss !== 'u') break;
      const gl = a.side === 'h' ? 99 - a.ball[0] : a.ball[0];
      if (gl < 13) break;
    }
    await page.keyboard.up('c'); await page.keyboard.up(fwdProbe);
    const a3 = await ensureHolderCtl(await recover());
    if (!a3 || a3.poss !== 'u' || a3.ctl !== a3.holder) continue;
    /* Remate al palo cercano: si entra es gol legítimo; si el portero llega,
       su estirada puede mandarlo fuera y regalarnos el córner que se juega. */
    const aimK = a3.ball[1] < 31 ? 'ArrowUp' : 'ArrowDown';
    await page.keyboard.down(aimK);
    await page.keyboard.down('x');
    await page.waitForTimeout(500);
    await page.keyboard.up('x');
    await page.keyboard.up(aimK);
    for (let i = 0; i < 28; i++) {
      await page.waitForTimeout(115);
      const a = await arcState();
      if (a && a.restart && a.restart.k === 'corner' && a.restart.side === 'u' &&
          a.setpiece && a.setpiece.kind === 'corner' && a.setpiece.side === 'u') { corU = a; break; }
      if (a && a.poss === 'u' && i > 7) break;
    }
    if (!corU && t % 3 === 2) {
      const q = await arcState();
      console.log('  pi11 caza córner usuario:', JSON.stringify({ t, ball: q && q.ball, poss: q && q.poss,
        sp: q && q.setpiece, ctl: q && q.ctl, holder: q && q.holder,
        stats: q && { shots: q.stats.shotsU, saves: q.stats.saves, palo: q.stats.palo, corner: q.stats.corner, rebote: q.stats.rebote } }));
    }
  }
  check(corU, 'la caza jugada no produjo un córner del usuario nacido de una parada/desvío real');
  let pi11CorU = null;
  if (corU) {
    check(corU.poss === 'dead' && corU.setpiece.phase === 'await' && corU.setpiece.receiver == null,
      `la escena del córner usuario no quedó colocada: ${JSON.stringify({ poss: corU.poss, sp: corU.setpiece })}`);
    check(String(corU.ctl) === String(corU.setpiece.taker),
      `el ejecutante del córner no quedó controlado: ${JSON.stringify({ ctl: corU.ctl, sp: corU.setpiece })}`);
    const domU = await spDom();
    check(domU.visible && domU.text.indexOf('¡Córner!') === 0 && domU.text.length > 9 && domU.loaded,
      `la carta del córner usuario no está viva: ${JSON.stringify(domU)}`);
    const expectPost = corU.setpiece.y < 31 ? 'near' : 'near';   // arriba se orienta arriba; abajo, abajo — ambas son el palo cercano
    const aimCorner = corU.setpiece.y < 31 ? 'ArrowUp' : 'ArrowDown';
    const taken0 = corU.stats.cornerTakenU || 0;
    await page.keyboard.down(aimCorner);
    await page.keyboard.down('x');
    await page.waitForTimeout(560);
    await page.keyboard.up('x');
    await page.keyboard.up(aimCorner);
    let execU = null;
    for (let i = 0; i < 28 && !execU; i++) {
      await page.waitForTimeout(110);
      const a = await arcState();
      if (a && a.stats && (a.stats.cornerTakenU || 0) > taken0) execU = a;
    }
    check(execU, 'el córner del usuario no se ejecutó con la carga de teclas');
    if (execU) {
      const lu = execU.lastSetpiece || {};
      check(lu.kind === 'corner' && lu.side === 'u' && lu.auto === false && lu.receiver != null,
        `el centro manual no quedó firmado como ejecución del usuario: ${JSON.stringify(lu)}`);
      check(lu.post === expectPost && typeof lu.precision === 'number' && typeof lu.quality === 'number' &&
        lu.power > 0.35 && lu.power < 0.9,
        `el centro manual no respeta palo/potencia/precisión: ${JSON.stringify(lu)}`);
      let endU = null;
      let lastU = null;
      /* El remate de un córner puede encadenar otro córner real (parada al
         palo y línea). Esa cadena es continuidad buena, no una congelación:
         esperamos más que el auto-saque y guardamos la traza del centro
         original antes de que la nueva escena la sustituya. */
      for (let i = 0; i < 78; i++) {
        await releaseLateInjuryPause();
        await page.waitForTimeout(120);
        const a = await arcState();
        if (a && a.lastSetpiece && a.lastSetpiece.kind === 'corner' && a.lastSetpiece.side === 'u') lastU = a.lastSetpiece;
        if (a && !a.setpiece) { endU = a; break; }
      }
      if (endU && endU.poss === 'dead') {
        for (let i = 0; i < 12 && endU.poss === 'dead'; i++) {
          await releaseLateInjuryPause();
          await page.waitForTimeout(140);
          endU = await arcState() || endU;
        }
      }
      const finU = (endU && endU.lastSetpiece) || lastU;
      check(endU && finU && ['recepcion', 'interceptado', 'sin-recepcion', 'remate'].includes(finU.result),
        `el centro manual no tuvo continuación honesta: ${JSON.stringify({ end: endU && endU.poss, finU })}`);
      check(endU && endU.poss !== 'dead', 'el partido quedó congelado tras el córner del usuario');
      pi11CorU = { hit: corU, exec: execU, end: endU, fin: finU };
      console.log('  pi11 córner usuario:', JSON.stringify({
        taker: corU.setpiece.taker, ctl: corU.ctl, power: lu.power, post: lu.post,
        precision: lu.precision, receiver: lu.receiver, fin: finU,
        stats: endU && { ctU: endU.stats.cornerTakenU, recU: endU.stats.setpieceReceivedU, intR: endU.stats.setpieceInterceptR, headsU: endU.stats.cornerHeadersU },
      }));
    }
  }
  await pi11CRestore();
};

/* ---------- 9b-12. PI-12 — saque de puerta jugado (F-50) ----------
   Escenario limpio al final del harness. La primera corrida compartida
   conserva el presupuesto temporal de PI-10/PI-7/PI-8 —esa cascada de
   entradas y expulsiones es destructiva por diseño— y PI-12 se verifica en
   un partido nuevo del mismo fixture. Sigue siendo juego real: el rival
   ataca, el remate puede salir y el portero ejecuta con las teclas. */
const runPi12Scenario = async () => {
  await page.evaluate(() => localStorage.clear());
  const boot12 = await bootPartida(page, { url, sink: { errors } });
  check(boot12 && boot12.booted, `la corrida limpia de PI-12 no arrancó: ${JSON.stringify(boot12)}`);
  if (!boot12 || !boot12.booted) return;
  await page.evaluate(() => PCF.league.matchCfgSet({ speed: 1 }));
  await sembrar(page, SEED);
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.dataset.open = 'partido';
    document.body.appendChild(b); b.click(); b.remove();
  });
  await page.waitForTimeout(700);
  await page.click('#match-actions [data-action="interactive"]');
  await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
  console.log('  pi12: corrida limpia montada para el saque de puerta');
  /* Las cazas abiertas de esta corrida pueden cruzar el 45'. PI-12 no
     mide el descanso —eso es PI-14, en otra corrida sin este piloto— así
     que el míster pulsa SEGUIR y sigue jugando la segunda parte. */
  await page.evaluate(() => {
    clearInterval(window.__pi12HalfAuto);
    window.__pi12HalfAuto = setInterval(() => {
      const b = document.querySelector('.mviz__half-go');
      if (b) b.click();
    }, 140);
  });
  let pi12U = null, pi12R = null;
  const pi12State0 = await arcState();
  if (pi12State0 && !pi12State0.finished) {
    await runPiOpenPlayProbes();
    const back12 = pi12State0.side === 'h' ? 'ArrowLeft' : 'ArrowRight';
    const fwd12 = pi12State0.side === 'h' ? 'ArrowRight' : 'ArrowLeft';
    let backing12 = false;
    const setBacking12 = async on => {
      if (on === backing12) return;
      backing12 = on;
      if (on) { await page.keyboard.down(back12); await page.keyboard.down('ArrowDown'); }
      else { await page.keyboard.up(back12); await page.keyboard.up('ArrowDown'); }
    };
    await page.evaluate(() => { const c = PCF.matchviz.active(); if (c) c.setSpeed(4); });
    let sqU = null;
    const hunt0 = Date.now();
    /* El partido limpio empieza con posesión del usuario. El míster juega
       varios pases atrás reales desde el saque de centro; la presión rival
       decide interceptar/robar y, cuando ataca, el controlado se retira al
       carril bajo para abrir la jugada sin teletransportar ni cirujear el
       estado. La corrida aislada permite esperar sin robar minutos al resto. */
    for (let z = 0; z < 3; z++) {
      await page.keyboard.down(back12);
      await page.keyboard.press('z');
      await page.waitForTimeout(150);
      await page.keyboard.up(back12);
    }
    let huntPhase12 = 'entrega';
    for (let i = 0; i < 240 && !sqU && Date.now() - hunt0 < 22000; i++) {
      await releaseLateInjuryPause();
      const a = await arcState();
      if (!a || a.finished) break;
      if (huntPhase12 === 'entrega' && a.poss === 'r') {
        huntPhase12 = 'retirada';
        await setBacking12(true);
      }
      if (a.setpiece && a.setpiece.kind === 'saque' && a.setpiece.side === 'u' && a.setpiece.phase === 'await') { sqU = a; break; }
      await page.waitForTimeout(90);
    }
    await setBacking12(false);
    await page.evaluate(() => { const c = PCF.matchviz.active(); if (c) c.setSpeed(1); });
    if (!sqU) {
      const diag = await arcState();
      console.log('  pi12 caza usuario vacía:', JSON.stringify(diag && {
        min: diag.min, poss: diag.poss, ball: diag.ball, restart: diag.restart, sp: diag.setpiece,
        stats: diag.stats && { shotsR: diag.stats.shotsR, saves: diag.stats.saves, saque: diag.stats.saque, corner: diag.stats.corner, lateral: diag.stats.lateral },
      }));
    }
    check(sqU, 'la caza pasiva no produjo un saque de puerta del usuario nacido del ataque rival');
    if (sqU) {
      check(sqU.poss === 'dead' && sqU.restart && sqU.restart.k === 'saque' && sqU.restart.side === 'u',
        `el saque del usuario no nació detenido y con lado correcto: ${JSON.stringify({ poss: sqU.poss, restart: sqU.restart })}`);
      check(String(sqU.ctl) === String(sqU.setpiece.taker),
        `el portero del saque no quedó controlado: ${JSON.stringify({ ctl: sqU.ctl, sp: sqU.setpiece })}`);
      const keeperU = await page.evaluate(pid => {
        const p = PCF.league.player(pid);
        return p ? { pos: p.pos, name: p.short, qid: p.qid || null } : null;
      }, sqU.setpiece.taker);
      check(keeperU && keeperU.pos === 'POR',
        `el ejecutante no es el portero real del usuario: ${JSON.stringify({ taker: sqU.setpiece.taker, keeperU })}`);
      const domU12 = await spDom();
      check(domU12.visible && domU12.text.indexOf('¡Saque de puerta!') === 0 && domU12.text.length > 17 && domU12.loaded,
        `la carta del saque del usuario no está viva: ${JSON.stringify(domU12)}`);
      check(domU12.src && (domU12.src.indexOf('media/jugadores/') === 0 || domU12.src === 'img/no_player.jpg'),
        `la carta del portero no usa foto real/no_player: ${JSON.stringify(domU12)}`);
      const taken0 = sqU.stats.saqueTakenU || 0;
      await page.keyboard.down(fwd12);
      await page.keyboard.down('ArrowDown');
      await page.keyboard.press('z');
      await page.keyboard.up('ArrowDown');
      await page.keyboard.up(fwd12);
      let execU12 = null;
      for (let i = 0; i < 30 && !execU12; i++) {
        await page.waitForTimeout(105);
        const a = await arcState();
        if (a && a.stats && (a.stats.saqueTakenU || 0) > taken0) execU12 = a;
      }
      check(execU12, 'la salida corta del portero no se ejecutó con la tecla de pase');
      if (execU12) {
        const lu12 = execU12.lastSetpiece || {};
        check(lu12.kind === 'saque' && lu12.side === 'u' && lu12.auto === false && lu12.mode === 'corto' && lu12.receiver != null,
          `la salida corta no quedó firmada como manual del usuario: ${JSON.stringify(lu12)}`);
        check(typeof lu12.power === 'number' && typeof lu12.precision === 'number' && typeof lu12.quality === 'number' &&
          typeof lu12.targetX === 'number' && typeof lu12.targetY === 'number',
          `la salida corta no expone potencia/precisión/zona de PA-CA-PO: ${JSON.stringify(lu12)}`);
        const ahead = sqU.side === 'h' ? lu12.targetX > lu12.x : lu12.targetX < lu12.x;
        check(ahead, `la salida corta no progresa hacia el campo rival: ${JSON.stringify({ side: sqU.side, lu12 })}`);
        let endU12 = null;
        for (let i = 0; i < 46 && !endU12; i++) {
          await releaseLateInjuryPause();
          await page.waitForTimeout(115);
          const a = await arcState();
          if (a && !a.setpiece) endU12 = a;
        }
        if (endU12 && endU12.poss === 'dead') {
          for (let i = 0; i < 12 && endU12.poss === 'dead'; i++) {
            await releaseLateInjuryPause();
            await page.waitForTimeout(140);
            endU12 = await arcState() || endU12;
          }
        }
        const finU12 = (endU12 && endU12.lastSetpiece) || lu12;
        check(endU12 && ['recepcion', 'interceptado', 'sin-recepcion'].includes(finU12.result),
          `la salida corta no tuvo una continuación honesta: ${JSON.stringify({ end: endU12 && endU12.poss, finU12 })}`);
        check(endU12 && endU12.poss !== 'dead', 'el partido quedó congelado tras el saque del usuario');
        pi12U = { hit: sqU, exec: execU12, end: endU12, fin: finU12, keeper: keeperU };
        console.log('  pi12 saque usuario:', JSON.stringify({
          min: sqU.min, taker: sqU.setpiece.taker, keeper: keeperU, mode: lu12.mode,
          receiver: lu12.receiver, precision: lu12.precision, quality: lu12.quality,
          result: finU12.result, endPoss: endU12 && endU12.poss,
          stats: endU12 && { stU: endU12.stats.saqueTakenU, shU: endU12.stats.saqueShortU, intR: endU12.stats.setpieceInterceptR },
        }));
      }
    }

    /* Portero rival automático: conducir recto por encima de su línea de
       fondo es fuera con último toque del usuario. No hay disparo ni
       teleporte; la escena debe colocar a su portero y resolver sola. */
    let sqR = null;
    for (let t = 0; t < 8 && !sqR; t++) {
      const pre = await recover();
      if (!pre || pre.finished) break;
      const n0 = pre.stats ? (pre.stats.saque || 0) : 0;
      await page.keyboard.down('c'); await page.keyboard.down(fwd12);
      for (let i = 0; i < 72 && !sqR; i++) {
        await page.waitForTimeout(170);
        const a = await arcState();
        if (!a) break;
        if (a.setpiece && a.setpiece.kind === 'saque' && a.setpiece.side === 'r' && a.setpiece.phase === 'await' &&
            a.stats && (a.stats.saque || 0) > n0) { sqR = a; break; }
        if (a.poss === 'r') break;
      }
      await page.keyboard.up('c'); await page.keyboard.up(fwd12);
      if (!sqR) await recover();
    }
    check(sqR, 'conducir por encima de la línea contraria no produjo el saque del portero rival');
    if (sqR) {
      check(sqR.restart && sqR.restart.k === 'saque' && sqR.restart.side === 'r' && sqR.poss === 'dead',
        `el saque rival no nació con lado/posesión correctos: ${JSON.stringify({ restart: sqR.restart, poss: sqR.poss })}`);
      pi12R = await resolveSetpiece(sqR, 'saque', 'r', 'saque de puerta rival');
      if (pi12R) console.log('  pi12 saque rival:', JSON.stringify({
        taker: sqR.setpiece.taker, fin: pi12R.fin,
        stats: pi12R.end && { stR: pi12R.end.stats.saqueTakenR, shR: pi12R.end.stats.saqueShortR, loR: pi12R.end.stats.saqueLongR },
      }));
    }
  } else {
    check(false, `la corrida limpia de PI-12 no expuso un arcade jugable: ${JSON.stringify(pi12State0)}`);
  }};

/* ---------- 9b-14. PI-14 — descanso real y segunda parte ----------
   Corrida limpia: la cascada destructiva sigue jugando la primera parte
   con el míster pulsando SEGUIR, mientras aquí se verifica la parada en
   sí — overlay PCF5, cambio real por ALINEACIÓN y saque de centro de la
   segunda parte. El salto a evento es una vía honesta del propio visor:
   no cirurgía de estado ni teleporte fuera del reloj del partido. */
const runPi14Scenario = async () => {
  await page.evaluate(() => localStorage.clear());
  const boot14 = await bootPartida(page, { url, sink: { errors } });
  check(boot14 && boot14.booted, `la corrida limpia de PI-14 no arrancó: ${JSON.stringify(boot14)}`);
  if (!boot14 || !boot14.booted) return;
  await page.evaluate(() => PCF.league.matchCfgSet({ speed: 1 }));
  await sembrar(page, SEED);
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.dataset.open = 'partido';
    document.body.appendChild(b); b.click(); b.remove();
  });
  await page.waitForTimeout(700);
  await page.click('#match-actions [data-action="interactive"]');
  await page.waitForSelector('.mviz .mviz__ctlring', { timeout: 10000 });
  console.log('  pi14: corrida limpia montada para el descanso');

  const rush = await page.evaluate(() => {
    const c = PCF.matchviz.active();
    if (!c) return null;
    c.setSpeed(4);
    const jumps = [];
    for (let i = 0; i < 90 && !c.state().halftime && !c.state().finished; i++) {
      const nm = c.jumpNext();
      jumps.push(nm);
      if (nm == null) break;
    }
    const s = c.state();
    return {
      jumps: jumps.length, last: jumps.slice(-5), min: s.min,
      halftime: !!s.halftime, halfDone: !!s.halfDone, paused: !!s.paused,
      finished: !!s.finished, arcade: s.arcade ? { half: s.arcade.half, poss: s.arcade.poss, ball: s.arcade.ball } : null,
    };
  });
  check(rush && rush.halftime === true && rush.min === 45 && rush.paused === true && !rush.finished,
    `el salto a evento no dejó el partido detenido en el descanso: ${JSON.stringify(rush)}`);
  check(rush && rush.arcade && rush.arcade.half === 1,
    `el arcade no expone que la parada pertenece a la primera parte: ${JSON.stringify(rush && rush.arcade)}`);
  if (!rush || !rush.halftime) return;

  const halfDom = await page.evaluate(() => {
    const box = document.querySelector('.mviz__halfbox');
    const txt = box ? box.textContent.replace(/\s+/g, ' ').trim() : '';
    return {
      visible: !!(box && !box.closest('.mviz__half').hidden),
      txt,
      score: !!document.querySelector('.mviz__half-score'),
      align: !!document.querySelector('.mviz__half-changes'),
      go: !!document.querySelector('.mviz__half-go'),
    };
  });
  check(halfDom.visible && halfDom.txt.indexOf('Final de la primera parte') === 0 && halfDom.score && halfDom.align && halfDom.go,
    `la pantalla del descanso no tiene la gramática PCF5: ${JSON.stringify(halfDom)}`);

  const frozen0 = await arcState();
  await page.waitForTimeout(650);
  const frozen1 = await arcState();
  check(frozen0 && frozen1 && frozen0.min === frozen1.min &&
    JSON.stringify(frozen0.ball) === JSON.stringify(frozen1.ball),
    `el descanso no congeló reloj y balón: ${JSON.stringify({ frozen0, frozen1 })}`);

  /* ALINEACIÓN abre el panel real de cambios. Se hace una sustitución
     ordinaria (no lesionada ni forzada): la prueba del slice es que el
     descanso usa exactamente la misma vía liveSub del partido. */
  await page.click('.mviz__half-changes');
  await page.waitForTimeout(280);
  check(await page.locator('.mviz__panel:not([hidden])').count() === 1,
    'ALINEACIÓN no abrió el panel real de cambios durante el descanso');
  const pick14 = await page.evaluate(() => {
    const L = PCF.league;
    const bench = L.liveBench();
    for (let i = 0; i < L.state.xi.length; i++) {
      const out = L.player(L.state.xi[i]);
      if (!out || out.pos === 'POR') continue;
      const inn = bench.find(p => p.pos !== 'POR' && p.pos === out.pos) ||
        bench.find(p => p.pos !== 'POR') || bench[0];
      if (inn) return {
        i, outId: out.id, outName: out.short, inId: inn.id, inName: inn.short,
        pos: out.pos, subs: (L.liveMatch().subs || []).length,
      };
    }
    return null;
  });
  check(pick14, 'no hay una sustitución real disponible en el descanso');
  if (pick14) {
    await page.locator(`[data-action="viz-out"][data-arg="${pick14.i}"]`).first().click();
    await page.waitForTimeout(140);
    await page.locator(`[data-action="viz-in"][data-arg="${pick14.inId}"]`).first().click();
    await page.waitForTimeout(360);
    const post14 = await page.evaluate(() => {
      const L = PCF.league, lm = L.liveMatch();
      return { xi: L.state.xi.slice(), subs: lm ? (lm.subs || []).slice() : [] };
    });
    check(post14.xi[pick14.i] === pick14.inId,
      `el once no heredó el cambio del descanso: slot ${pick14.i} quedó ${post14.xi[pick14.i]} en vez de ${pick14.inId}`);
    check(post14.subs.length === pick14.subs + 1 &&
      post14.subs.some(x => String(x.outId) === String(pick14.outId) && String(x.inId) === String(pick14.inId)),
      `liveSub no registró el cambio del descanso: ${JSON.stringify(post14.subs)}`);
    console.log('  pi14 cambio descanso:', pick14.outName, '→', pick14.inName, JSON.stringify(post14.subs.slice(-1)[0]));
  }
  if (await page.locator('.mviz__panel:not([hidden])').count()) {
    await page.locator('.mviz__half-changes').first().click();
    await page.waitForTimeout(150);
  }

  await page.evaluate(() => { const c = PCF.matchviz.active(); if (c) c.setSpeed(4); });
  await page.click('.mviz__half-go');
  const ko14 = await page.evaluate(() => {
    const c = PCF.matchviz.active();
    const s = c && c.state();
    const box = document.querySelector('.mviz__halfbox');
    return s && s.arcade ? {
      halftime: !!s.halftime, paused: !!s.paused, min: s.min,
      overlayGone: !box, half: s.arcade.half, poss: s.arcade.poss,
      restart: s.arcade.restart, ball: s.arcade.ball, side: s.arcade.side,
    } : null;
  });
  check(ko14 && ko14.halftime === false && ko14.paused === false && ko14.overlayGone === true && ko14.half === 2,
    `SEGUIR no reanudó la segunda parte: ${JSON.stringify(ko14)}`);
  check(ko14 && ko14.poss === 'r' && ko14.restart && ko14.restart.k === 'centro' && ko14.restart.side === 'r' &&
    Math.abs(ko14.ball[0] - 50) < 4 && Math.abs(ko14.ball[1] - 31) < 4,
    `la segunda parte no arrancó con el saque de centro del equipo que no movió primero: ${JSON.stringify(ko14)}`);

  await page.waitForTimeout(900);
  const moving14 = await arcState();
  check(moving14 && moving14.min > 45 && moving14.half === 2 && moving14.paused === false,
    `el reloj no volvió a correr en la segunda parte: ${JSON.stringify(moving14)}`);
  if (pick14) {
    const keep14 = await page.evaluate(({ slot, inId, outId }) => {
      const L = PCF.league;
      const mv = PCF.matchviz.active();
      const arc = mv && mv.state().arcade;
      return {
        xiOk: L.state.xi[slot] === inId,
        outGone: !L.state.xi.some(id => String(id) === String(outId)),
        ctl: arc ? arc.ctl : null, half: arc ? arc.half : null,
      };
    }, { slot: pick14.i, inId: pick14.inId, outId: pick14.outId });
    check(keep14.xiOk === true && keep14.outGone === true,
      `la reanudación resucitó al saliente o perdió al entrante: ${JSON.stringify(keep14)}`);
  }

  /* Continuación limpia: no hay un segundo descanso y el partido abierto
     compromete su final por la misma vía del salto a evento. */
  const fin14 = await page.evaluate(() => {
    const c = PCF.matchviz.active();
    if (!c) return null;
    for (let i = 0; i < 100 && !c.state().finished; i++) c.jumpNext();
    const s = c.state();
    return { finished: !!s.finished, halftime: !!s.halftime, min: s.min, half: s.arcade && s.arcade.half };
  });
  await page.waitForTimeout(850);
  const off14 = await page.evaluate(() => {
    const lm = PCF.league.state.lastMatch;
    return {
      live: !!PCF.league.liveMatch(),
      descansos: lm ? lm.events.filter(e => e.key === 'Descanso').length : null,
      events: lm ? lm.events.length : null,
    };
  });
  const fin14b = await page.evaluate(() => {
    const c = PCF.matchviz.active();
    const s = c && c.state();
    return s ? { finished: !!s.finished, halftime: !!s.halftime, min: s.min, half: s.arcade && s.arcade.half } : null;
  });
  check(fin14b && fin14b.finished === true && fin14b.halftime === false && fin14b.half === 2,
    `la segunda parte no llegó limpia al final: ${JSON.stringify({ fin14, fin14b })}`);
  check(off14 && off14.live === false && off14.descansos === 1,
    `la crónica comprometida perdió o duplicó el descanso: ${JSON.stringify(off14)}`);
  console.log('  pi14 final:', JSON.stringify({ fin14, off14 }));
};
const pi10HuntStart = Date.now();
const pi10FoulsSeen = new Set();
let pi10CausalTrials = 0;
/* El sprint se mantiene pisado durante la caza. Si se toca y se suelta en
   cada viraje, el keydown re-dispara el regate de PI-6 y el jugador va
   sembrando defensores vendidos sin que la contención llegue a entrar:
   exactamente el sesgo que hacía estéril esta prueba. Con la tecla pisada
   hay velocidad relativa real y la decisión de entrar sigue siendo de la IA. */
await page.keyboard.up('c').catch(() => {});
await page.keyboard.down('c').catch(() => {});
for (let cycle = 0; cycle < 700 && !pi10User; cycle++) {
  if (Date.now() - pi10HuntStart > 320000) break;
  const a = await arcState();
  if (!a || a.finished) break;
  if (a.paused) {
    await page.waitForTimeout(150);
    pi10User = await pi10LatestUser();
    if (!pi10User) {
      /* Un susto/lesión leve no cierra la prueba: el míster decide seguir
         con el golpeado y la caza busca la entrada dura causal. */
      if (await page.locator('.mviz__panel:not([hidden])').count()) {
        await page.locator('[data-action="viz-changes"]').first().click().catch(() => {});
        await page.waitForTimeout(100);
      }
      await page.locator('[data-action="viz-pause"]').first().click().catch(() => {});
      await page.waitForTimeout(120);
    }
    continue;
  }
  /* Las faltas sin parte reanudan como libre PI-13. Si la caza espera el
     disparo automático pierde cinco segundos por intento —justo el sesgo
     que convertía una prueba estadística en lotería de calendario— así que
     el míster juega el saque corto real en cuanto la escena queda lista. */
  if (a.setpiece && a.setpiece.kind === 'falta' && a.setpiece.side === 'u' && a.setpiece.phase === 'await') {
    await page.keyboard.press('z');
    await page.waitForTimeout(140);
    continue;
  }
  if (a.poss === 'u') {
    if (a.ctl !== a.holder) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(90);
      continue;
    }
    const pressList = a.ai && (a.ai.pressXY || []).length
      ? a.ai.pressXY.map(p => ({ p, d: Math.hypot(p[0] - a.ctlXY[0], p[1] - a.ctlXY[1]) })).sort((x, y) => x.d - y.d)
      : [];
    /* Se encara siempre al presionante más cercano. Rotar objetivo cada
       pocos ciclos parecía prudente, pero en la práctica rompía el contacto
       justo antes de la entrada: la contención necesita una persecución
       sostenida de décimas para decidir limpio/fallo/falta. */
    const pr = pressList.length ? pressList[0] : null;
    /* La caza madura en el último tercio: allí la contención no viene de
       un único perseguidor a campo abierto, sino del grupo que protege el
       área. El jugador llega con sprint y luego encara esa maraña — el
       contacto sigue decidiéndolo la IA rival, nunca el harness. */
    const fwd = a.side === 'h' ? 1 : -1;
    const attackX = fwd > 0 ? a.ctlXY[0] : 100 - a.ctlXY[0];
    /* La caza de PI-10 necesita entradas duras en el último tercio, pero
       PI-13 exige que la falta causal quede FUERA del área para poder jugar
       el libre. Por eso el portador no se deja cruzar la frontal profunda:
       orbita la presión sobre el 79 normalizado (área real desde 85). */
    if (attackX > 79) {
      const edgeX = fwd > 0 ? 76 : 24;
      await pi10Steer(edgeX, 31, 150);
    } else if (attackX < 69) {
      const edgeX = fwd > 0 ? 76 : 24;
      await pi10Steer(edgeX, 31, 190);
    } else if (pr) {
      /* No buscamos el choque frontal: se supera la primera presión con
         sprint y se obliga al defensor a perseguir por la espalda, que
         es exactamente la entrada peligrosa que pide PI-10. */
      /* La carga va al cuerpo de la presión, no a un carril vacío: el
         sprint hace velocidad relativa y el defensor decide su entrada
         real. Si queda vendido, la rotación de arriba busca al siguiente
         con su propio enfriamiento. */
      const sign = a.side === 'h' ? 1 : -1;
      if (pr.d < 5.6) {
        /* La entrada automática necesita contacto sostenido; una carrera
           recta atraviesa al defensor en un par de frames y la presión se
           reinicia. Por eso el regate de la caza ORBITA al presionante:
           corre tangente a un metro escaso, cambia de lado y obliga a la
           contención a girar persiguiendo la espalda. Sigue siendo una
           conducción por teclado — la entrada y su azar son del motor. */
        const rx = a.ctlXY[0] - pr.p[0], ry = a.ctlXY[1] - pr.p[1];
        const rd = Math.hypot(rx, ry) || 1;
        const nx = rx / rd, ny = ry / rd;
        const spin = Math.floor(cycle / 5) % 2 ? 1 : -1;
        const tx0 = pr.p[0] + nx * 1.15 - ny * 3.4 * spin;
        const ty = pr.p[1] + ny * 1.15 + nx * 3.4 * spin;
        const tx = fwd > 0 ? Math.min(79, tx0) : Math.max(21, tx0);
        await pi10Steer(Math.max(3, Math.min(97, tx)), Math.max(3, Math.min(59, ty)), 105);
      } else {
        const tx = fwd > 0 ? Math.min(79, pr.p[0]) : Math.max(21, pr.p[0]);
        await pi10Steer(tx, pr.p[1], 135);
      }
    }
    else await page.waitForTimeout(150);
  } else if (a.poss === 'r' || a.poss === 'free') await recover();
  else await page.waitForTimeout(170);
  pi10User = await pi10LatestUser();
  const lastVictimTackle = (await pi7Tackles()).slice().reverse().find(tk => tk.result !== 'lunge' && tk.victimUser === true);
  if (lastVictimTackle) {
    const st = lastVictimTackle.stats || {};
    const fk = [lastVictimTackle.result, lastVictimTackle.offender, lastVictimTackle.victim, st.tacklesR].join('|');
    if (!pi10FoulsSeen.has(fk)) {
      pi10FoulsSeen.add(fk);
      if ((lastVictimTackle.severity || 0) >= 0.3 &&
          (lastVictimTackle.hard || (lastVictimTackle.behind || 0) > 0.35 || (lastVictimTackle.rel || 0) > 4)) pi10CausalTrials++;
      console.log('  pi10 entrada sobre usuario:', JSON.stringify({ result: lastVictimTackle.result, offender: lastVictimTackle.offender, victim: lastVictimTackle.victim, hard: lastVictimTackle.hard, severity: lastVictimTackle.severity, behind: lastVictimTackle.behind, rel: lastVictimTackle.rel, foulP: lastVictimTackle.foul, causalTrials: pi10CausalTrials }));
      /* Una falta dura sobre cuerpo frágil ya está en el techo del modelo
         (~42%); veinticuatro intentos independientes dejan la no-lesión
         por debajo del 0,1% incluso en la mezcla desfavorable. La prueba
         no persigue infinito: si esa racha extrema aparece, queda acotada
         como avería estadística explícita, no como timeout sordo. */
      if (pi10CausalTrials >= 24 && !pi10User) break;
    }
  }
}
await page.keyboard.up('c').catch(() => {});
const pi10HuntStats = await arcState();
if (pi10HuntStats && pi10HuntStats.stats) console.log('  pi10 caza stats:', JSON.stringify({
  tacklesR: pi10HuntStats.stats.tacklesR, foulsR: pi10HuntStats.stats.foulsR,
  injuriesU: pi10HuntStats.stats.injuriesU, injuriesR: pi10HuntStats.stats.injuriesR,
  causalTrials: pi10CausalTrials, min: Math.round((pi10HuntStats.min || 0) * 10) / 10,
}));
await pi10RestoreFixture();
check(pi10User, 'la caza jugada no produjo una lesión del usuario nacida de una falta');
if (pi10User) {
  pi10Victim = pi10User.victim;
  const aInj = await arcState();
  const victimName = await page.evaluate(pid => {
    const p = PCF.league.player(pid);
    return p ? { short: p.short, name: p.name, pos: p.pos } : null;
  }, pi10Victim);
  check(pi10User.applied === true && pi10User.type && pi10User.weeks >= 1,
    `la lesión visual no nació con parte oficial aplicado: ${JSON.stringify(pi10User)}`);
  check(pi10User.paused === true && aInj && aInj.paused === true,
    `la lesión del usuario no detuvo el partido: ${JSON.stringify({ rec: pi10User.paused, now: aInj && aInj.paused })}`);
  check(typeof pi10User.severity === 'number' && typeof pi10User.chance === 'number' &&
    typeof pi10User.behind === 'number' && typeof pi10User.rel === 'number',
    `la lesión no expone severidad/probabilidad/geometría causal: ${JSON.stringify(pi10User)}`);
  check(pi10User.severity >= 0.3 && pi10User.chance > 0.03 &&
    (pi10User.hard || pi10User.behind > 0.35 || pi10User.rel > 4),
    `la probabilidad no creció con dureza/espalda/velocidad: ${JSON.stringify(pi10User)}`);
  const causalFoul = (await pi7Tackles()).find(tk => tk.result === 'foul' &&
    String(tk.offender) === String(pi10User.offender) && String(tk.victim) === String(pi10Victim));
  check(causalFoul, `no existe la falta causal de la lesión en el registro de entradas: ${JSON.stringify(pi10User)}`);
  if (causalFoul) {
    check(causalFoul.severity != null && causalFoul.severity >= pi10User.severity - 0.05,
      `la severidad del parte no desciende de la falta jugada: ${JSON.stringify({ foul: causalFoul, inj: pi10User })}`);
    console.log('  pi10 causalidad:', JSON.stringify({ foul: causalFoul, chance: pi10User.chance, hard: pi10User.hard, rel: pi10User.rel }));
  }

  const injDom = await page.evaluate(() => {
    const el = document.querySelector('.mviz__inj');
    if (!el || el.hidden) return null;
    const img = el.querySelector('img');
    const banner = el.querySelector('.mviz__pen-banner');
    return { cls: el.className, text: el.textContent.trim(), banner: banner ? banner.textContent.trim() : null, src: img ? img.getAttribute('src') : null };
  });
  check(injDom && injDom.cls.indexOf('is-user') >= 0 && injDom.banner && injDom.banner.length >= 4,
    `la carta médica no apareció sobre el césped: ${JSON.stringify(injDom)}`);
  check(injDom && victimName && (injDom.text.indexOf(victimName.short) >= 0 || injDom.text.indexOf(pi10User.name || '') >= 0),
    `la carta no identifica al lesionado real: ${JSON.stringify({ dom: injDom, victimName, rec: pi10User.name })}`);
  check(injDom && injDom.src && (injDom.src.indexOf('media/jugadores/') === 0 || injDom.src === 'img/no_player.jpg'),
    `la carta médica no usa la cascada real/no_player: ${injDom && injDom.src}`);
  check(injDom && pi10User.typeName && injDom.text.indexOf(pi10User.typeName) >= 0,
    `la carta no muestra el tipo real del parte: ${JSON.stringify({ dom: injDom, type: pi10User.typeName })}`);
  check(await page.locator('.mviz__panel:not([hidden])').count() === 1,
    'la lesión del usuario no dejó disponible el panel real de cambios');
  console.log('  pi10 carta:', JSON.stringify(injDom));

  const hurtDetail = aInj && (aInj.hurtDetail || []).find(x => String(x.id) === String(pi10Victim));
  check(aInj && (aInj.hurtU || []).map(String).includes(String(pi10Victim)),
    `el lesionado no quedó registrado como mermado en campo: ${JSON.stringify(aInj && aInj.hurtU)}`);
  check(hurtDetail && hurtDetail.speedMul < 0.7 && hurtDetail.sprint < 18,
    `la merma no castiga la velocidad real del jugador: ${JSON.stringify(hurtDetail)}`);
  check(await page.locator('.mviz__hurt').count() >= 1, 'el lesionado no lleva marca visible en el campo');
  console.log('  pi10 merma:', JSON.stringify(hurtDetail));

  const off0 = await page.evaluate(pid => {
    const L = PCF.league, p = L.player(pid), lm = L.liveMatch();
    const all = lm ? (lm.emitted || []).concat(lm.buffer || []) : [];
    return {
      injured: p ? p.injured || 0 : null,
      injury: p ? p.injury || null : null,
      feedLevel: L.feedLevel('medico'),
      feed: L.deskFeed('medico').map(x => ({ key: x.key, params: x.params, urg: x.urg })),
      news: (L.state.news || []).slice(0, 12).map(x => ({ key: x.key, params: x.params, cat: x.cat })),
      chron: all.filter(e => String(e.pid) === String(pid)).map(e => ({ min: e.min, key: e.key, params: e.params, type: e.type })),
    };
  }, pi10Victim);
  check(off0.injured === pi10User.weeks && off0.injury && off0.injury.type === pi10User.type,
    `el parte oficial no coincide con la carta: ${JSON.stringify({ off0, rec: pi10User })}`);
  check(off0.news.some(n => n.cat === 'Enfermería' && n.key && n.key.indexOf('se retira lesionado') >= 0),
    `la lesión no entró en noticias de enfermería: ${JSON.stringify(off0.news)}`);
  check(off0.feedLevel !== 'vac' && off0.feed.some(n => n.key && n.key.indexOf('se retira lesionado') >= 0),
    `la lesión no entró en el feed del médico: ${JSON.stringify({ level: off0.feedLevel, feed: off0.feed })}`);
  check(off0.chron.some(e => e.key && e.key.indexOf('se retira lesionado') >= 0),
    `la lesión no quedó en la crónica viva: ${JSON.stringify(off0.chron)}`);

  const pick = await page.evaluate(pid => {
    const L = PCF.league;
    const i = L.state.xi.findIndex(id => String(id) === String(pid));
    const out = i >= 0 ? L.player(L.state.xi[i]) : null;
    const bench = L.liveBench();
    const inn = bench.find(p => p.pos !== 'POR' && out && p.pos === out.pos) ||
      bench.find(p => p.pos !== 'POR') || bench[0];
    return i >= 0 && inn ? { i, outId: pid, inId: inn.id, inName: inn.short, pos: inn.pos, subs: (L.liveMatch().subs || []).length } : null;
  }, pi10Victim);
  check(pick, `no hay relevo real disponible para el lesionado ${pi10Victim}`);
  if (pick) {
    await page.locator(`[data-action="viz-out"][data-arg="${pick.i}"]`).first().click();
    await page.waitForTimeout(140);
    await page.locator(`[data-action="viz-in"][data-arg="${pick.inId}"]`).first().click();
    await page.waitForTimeout(430);
    const postSub = await page.evaluate(pid => {
      const L = PCF.league, lm = L.liveMatch();
      const mv = PCF.matchviz.active();
      const arc = mv && mv.state().arcade;
      return {
        xi: L.state.xi.slice(), subs: lm ? (lm.subs || []).slice() : [],
        hurtU: arc ? arc.hurtU : [], lastInjury: arc ? arc.lastInjury : null,
        hurtDetail: arc ? arc.hurtDetail : [], marks: document.querySelectorAll('.mviz__hurt').length,
      };
    }, pi10Victim);
    check(postSub.xi[pick.i] === pick.inId,
      `el once oficial no heredó al relevo: slot ${pick.i} quedó ${postSub.xi[pick.i]} en vez de ${pick.inId}`);
    check(postSub.subs.length === pick.subs + 1 && postSub.subs.some(x => String(x.outId) === String(pi10Victim) && String(x.inId) === String(pick.inId)),
      `liveSub no registró el cambio de la lesión: ${JSON.stringify(postSub.subs)}`);
    check(!postSub.hurtU.map(String).includes(String(pi10Victim)),
      `el saliente siguió marcado como mermado tras el cambio: ${JSON.stringify(postSub.hurtU)}`);
    check(postSub.lastInjury && postSub.lastInjury.status === 'substituted',
      `la observabilidad no cerró el estado del lesionado sustituido: ${JSON.stringify(postSub.lastInjury)}`);
    check(!(postSub.hurtDetail || []).some(x => String(x.id) === String(pi10Victim)),
      `la merma del saliente no se limpió en la observabilidad: ${JSON.stringify(postSub.hurtDetail)}`);
    pi10Sub = pick;
    console.log('  pi10 cambio:', pi10Victim, '→', pick.inId, JSON.stringify(postSub.subs.slice(-1)[0]));
  }

  if (await page.locator('.mviz__panel:not([hidden])').count()) {
    await page.locator('[data-action="viz-changes"]').first().click();
    await page.waitForTimeout(130);
  }
  const pausedAfterInj = await page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state().paused);
  if (pausedAfterInj) {
    await page.locator('[data-action="viz-pause"]').first().click();
    await page.waitForTimeout(140);
  }
  const contInj = await arcState();
  check(contInj && contInj.paused === false, 'el partido no se reanudó tras la sustitución de la lesión');
  pi10HarnessDone = true;

  /* Red de seguridad honesta: si la entrada que causó el parte cayó dentro
     del área (penalti legítimo de PI-9), el harness no maquilla el azar —
     espera esa resolución y caza otra falta sobre el usuario en la frontal
     acotada. El contacto lo sigue decidiendo la IA rival. */
  const huntUserFreeScene = async (maxMs = 45000) => {
    const t0 = Date.now();
    for (let cycle = 0; cycle < 180 && Date.now() - t0 < maxMs; cycle++) {
      await releaseLateInjuryPause();
      let a = await arcState();
      if (!a) return null;
      if (a.setpiece && a.setpiece.kind === 'falta' && a.setpiece.side === 'u' && a.setpiece.phase === 'await') return a;
      if (a.penalty || a.foul || a.setpiece || a.poss === 'dead') { await page.waitForTimeout(170); continue; }
      if (a.poss !== 'u') { await recover(); continue; }
      a = await ensureHolderCtl(a);
      if (!a || a.poss !== 'u' || a.ctl !== a.holder || !a.ctlXY) { await page.waitForTimeout(140); continue; }
      const pressList = a.ai && (a.ai.pressXY || []).length
        ? a.ai.pressXY.map(p => ({ p, d: Math.hypot(p[0] - a.ctlXY[0], p[1] - a.ctlXY[1]) })).sort((x, y) => x.d - y.d)
        : [];
      const pr = pressList.length ? pressList[0] : null;
      const fwd = a.side === 'h' ? 1 : -1;
      const attackX = fwd > 0 ? a.ctlXY[0] : 100 - a.ctlXY[0];
      if (attackX > 78) {
        await pi10Steer(fwd > 0 ? 74 : 26, 31, 140);
      } else if (attackX < 65) {
        await pi10Steer(fwd > 0 ? 73 : 27, 31, 165);
      } else if (pr) {
        if (pr.d < 5.5) {
          const rx = a.ctlXY[0] - pr.p[0], ry = a.ctlXY[1] - pr.p[1];
          const rd = Math.hypot(rx, ry) || 1;
          const nx = rx / rd, ny = ry / rd;
          const spin = Math.floor(cycle / 5) % 2 ? 1 : -1;
          const tx0 = pr.p[0] + nx * 1.15 - ny * 3.2 * spin;
          const ty = pr.p[1] + ny * 1.15 + nx * 3.2 * spin;
          const tx = fwd > 0 ? Math.min(78, tx0) : Math.max(22, tx0);
          await pi10Steer(Math.max(3, Math.min(97, tx)), Math.max(3, Math.min(59, ty)), 105);
        } else {
          const tx = fwd > 0 ? Math.min(78, pr.p[0]) : Math.max(22, pr.p[0]);
          await pi10Steer(tx, pr.p[1], 125);
        }
      } else await page.waitForTimeout(140);
    }
    return null;
  };

  /* ---------- PI-13 — falta directa del USUARIO jugada con las teclas ----------
     La lesión de PI-10 nace de una falta real sobre el usuario. Cuando el
     parte ya está resuelto, la misma jugada reanuda como libre en el punto:
     aquí no se invoca ninguna función interna — se espera la escena y se
     carga/suelta X como haría el míster. La caza de PI-10 madura en el
     último tercio pero fuera del área, así que lo normal es un disparo
     directo; si una entrada concreta cae dentro, eso es penalti de PI-9 y
     la avería queda explícita en lugar de maquillarla. */
  if (contInj && contInj.paused === false) {
    let fkU = null, fkWhy = null, fkCausal = true;
    for (let i = 0; i < 34 && !fkU && !fkWhy; i++) {
      await page.waitForTimeout(110);
      const a = await arcState();
      if (!a) { fkWhy = 'sin-estado'; break; }
      if (a.setpiece && a.setpiece.kind === 'falta' && a.setpiece.side === 'u' && a.setpiece.phase === 'await') { fkU = a; break; }
      if (a.penalty) { fkWhy = 'penalti'; break; }
      if (a.setpiece && a.setpiece.kind !== 'falta') { fkWhy = 'otro-balón-parado:' + a.setpiece.kind; break; }
    }
    if (!fkU) {
      fkCausal = false;
      console.log('  pi13: la falta de la lesión no fue libre (' + (fkWhy || 'sin escena') + '); se caza otra falta fuera del área');
      fkU = await huntUserFreeScene();
    }
    check(fkU, `la falta causal de la lesión no reanudó como libre del usuario (${fkWhy || 'sin escena'})`);
    if (fkU) {
      check(fkU.restart && fkU.restart.k === 'libre' && fkU.restart.side === 'u' &&
        (!fkCausal || String(fkU.restart.victim) === String(pi10Victim)),
        `el libre del usuario perdió la causalidad de la falta: ${JSON.stringify(fkU.restart)}`);
      check(fkU.poss === 'dead' && fkU.setpiece.phase === 'await',
        `la falta del usuario no congeló la escena en espera: ${JSON.stringify({ poss: fkU.poss, sp: fkU.setpiece })}`);
      check(typeof fkU.setpiece.distance === 'number' && fkU.setpiece.distance > 5 && fkU.setpiece.wall >= 3,
        `la falta del usuario no compuso distancia/barrera reales: ${JSON.stringify(fkU.setpiece)}`);
      const fkDom = await spDom();
      check(fkDom.visible && fkDom.text.indexOf('¡Falta directa!') === 0 && fkDom.text.length > '¡Falta directa!'.length + 1,
        `la carta de falta no apareció con ejecutante: ${JSON.stringify(fkDom)}`);
      check(fkDom.src && (fkDom.src.indexOf('media/jugadores/') === 0 || fkDom.src === 'img/no_player.jpg') && fkDom.loaded,
        `la carta de falta no usa foto real/no_player cargada: ${JSON.stringify(fkDom)}`);
      const takerInfo = await page.evaluate(({ pid, side, y }) => {
        const L = PCF.league;
        const left = (side === 'h' && y < 31) || (side === 'a' && y > 31);
        const primary = L.takersInXI(left ? 'fki' : 'fkd').map(p => p && p.id).filter(id => id != null);
        const fallback = L.takersInXI(left ? 'fkd' : 'fki').map(p => p && p.id).filter(id => id != null);
        const order = primary.concat(fallback).filter((id, i, arr) => arr.indexOf(id) === i);
        const pl = pid != null ? L.player(pid) : null;
        return { pid, sideKey: left ? 'fki' : 'fkd', primary, order,
          inPrimary: primary.map(String).includes(String(pid)),
          inOrder: order.map(String).includes(String(pid)),
          name: pl ? pl.short : null };
      }, { pid: fkU.setpiece.taker, side: fkU.side, y: fkU.setpiece.y });
      check(takerInfo.pid != null && (takerInfo.primary.length ? takerInfo.inPrimary : (!takerInfo.order.length || takerInfo.inOrder)),
        `el lanzador no respeta la designación de faltas por lado: ${JSON.stringify(takerInfo)}`);

      const n0 = fkU.stats ? (fkU.stats.freeTakenU || 0) : 0;
      await page.keyboard.down('ArrowUp');
      await page.keyboard.down('x');
      await page.waitForTimeout(650);
      await page.keyboard.up('x');
      await page.keyboard.up('ArrowUp');
      let exec = null;
      for (let i = 0; i < 24 && !exec; i++) {
        await page.waitForTimeout(90);
        const a = await arcState();
        if (a && a.stats && (a.stats.freeTakenU || 0) > n0) exec = a;
      }
      check(exec, 'la falta del usuario no se ejecutó al soltar X');
      if (exec) {
        const ex = exec.lastSetpiece || {};
        check(ex.kind === 'falta' && ex.side === 'u' && ex.mode === 'directo' && ex.auto === false,
          `la ejecución manual no quedó firmada como libre directo del usuario: ${JSON.stringify(ex)}`);
        check(typeof ex.power === 'number' && ex.power > 0.45 && typeof ex.quality === 'number' &&
          typeof ex.precision === 'number' && typeof ex.distance === 'number' && ex.wall >= 3,
          `el libre directo no expone potencia/calidad/precisión/distancia/barrera: ${JSON.stringify(ex)}`);
        let outcome = null, end = null;
        for (let i = 0; i < 58 && !outcome; i++) {
          await page.waitForTimeout(110);
          const a = await arcState();
          const fin = a && a.lastSetpiece;
          if (fin && fin.kind === 'falta' && fin.side === 'u' &&
              ['gol', 'parada', 'fuera', 'palo', 'bloqueado'].includes(fin.result)) {
            outcome = fin; end = a;
          }
        }
        check(outcome, `el disparo de falta no terminó en gol/parada/fuera/palo/barrera: ${JSON.stringify(exec.lastSetpiece)}`);
        if (outcome) {
          check(end && end.stats && end.stats.freeDirectU >= 1 && end.stats.freeTakenU >= 1,
            `los contadores no firmaron el libre directo: ${JSON.stringify(end && end.stats)}`);
          if (outcome.result === 'bloqueado') check(end.stats.freeBlockedU >= 1 && outcome.blocker != null &&
            outcome.wallContact === true && typeof outcome.wall === 'number',
            `el bloqueo de barrera no quedó causado: ${JSON.stringify({ outcome, stats: end && end.stats })}`);
          if (outcome.result === 'gol') {
            check(end.stats.freeGoalsU >= 1, `el gol de falta no quedó contado en la capa: ${JSON.stringify(end && end.stats)}`);
            let official = [];
            for (let i = 0; i < 18 && !official.length; i++) {
              await page.waitForTimeout(170);
              official = await page.evaluate(() => {
                const lm = PCF.league.liveMatch();
                return lm && lm.emitted ? lm.emitted.filter(e => e.key && e.key.indexOf('Gol de falta directa') >= 0)
                  .map(e => ({ min: e.min, key: e.key, pid: e.pid, user: e.user })) : [];
              });
            }
            check(official.length >= 1, 'el gol de falta directa no entró en la crónica oficial viva');
          }
          /* Si la parada/fuera encadenó un saque de puerta, lo dejamos
             respirar por la vía automática antes de seguir la cascada. */
          let clear = end;
          for (let i = 0; i < 64; i++) {
            if (clear && !clear.setpiece && clear.poss !== 'dead') break;
            await page.waitForTimeout(120);
            clear = await arcState();
          }
          check(clear && !clear.setpiece && clear.poss !== 'dead',
            `el partido no volvió limpio tras el libre del usuario: ${JSON.stringify(clear && { poss: clear.poss, sp: clear.setpiece, last: clear.lastSetpiece })}`);
          pi13User = { hit: fkU, exec, outcome, end: clear, takerInfo, dom: fkDom };
          console.log('  pi13 falta usuario:', JSON.stringify({
            taker: fkU.setpiece.taker, distance: fkU.setpiece.distance, wall: fkU.setpiece.wall,
            power: ex.power, quality: ex.quality, precision: ex.precision,
            outcome, stats: clear && { freeU: clear.stats.freeTakenU, directU: clear.stats.freeDirectU, blockedU: clear.stats.freeBlockedU, goalsU: clear.stats.freeGoalsU },
          }));
        }
      }
    }
  }
  pi10HarnessDone = true;
}
/* Si la caza no produjo el parte, la avería ya queda registrada en fails;
   aun así el resto del partido debe seguir jugable y una lesión tardía no
   puede congelar en cascada las verificaciones ajenas. */
pi10HarnessDone = true;

/* ---------- 9c. PI-7 — entradas, falta y reanudación (F-45) ----------
   Primero se provoca una pérdida honesta llevando el balón a la presión;
   después se juega la defensa de verdad: orientar al controlado,
   temporizar la C antes del contacto y leer la resolución contextual.
   La entrada automática de contención también existe — si el míster no
   pulsa nada, el partido «juega solo» — así que el intento manual debe
   quedar firmado como tal. */
const pi7Steer = async (tx, ty, ms = 130) => {
  const a = await arcState();
  if (!a || !a.ctlXY) return;
  const dx = tx - a.ctlXY[0], dy = ty - a.ctlXY[1];
  const ks = [];
  if (dx > 1.0) ks.push('ArrowRight'); else if (dx < -1.0) ks.push('ArrowLeft');
  if (dy > 1.0) ks.push('ArrowDown'); else if (dy < -1.0) ks.push('ArrowUp');
  for (const k of ks) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of ks.reverse()) await page.keyboard.up(k);
};
const pi7WaitRival = async () => {
  for (let i = 0; i < 90; i++) {
    await releaseLateInjuryPause();
    const a = await arcState();
    if (a && a.poss === 'r' && a.holderXY) return a;
    if (a && a.poss === 'dead') { await page.waitForTimeout(420); continue; }
    /* Cedida honesta: si aún tenemos el balón, llevamos al portador
       hacia el presionador real en vez de esperar una pérdida pasiva. */
    if (a && a.poss === 'u' && a.ctl === a.holder && a.ai && (a.ai.pressXY || []).length) {
      const pr = a.ai.pressXY.map(p => ({ p, d: Math.hypot(p[0] - a.ctlXY[0], p[1] - a.ctlXY[1]) }))
        .sort((x, y) => x.d - y.d)[0];
      await pi7Steer(pr.p[0], pr.p[1], 115);
    } else await page.waitForTimeout(150);
  }
  return null;
};
const pi7Manual = async (hard, frontal) => {
  let a = await pi7WaitRival();
  if (!a) return null;
  for (let step = 0; step < 42; step++) {
    a = await arcState();
    if (!a || a.poss !== 'r' || !a.holderXY || !a.ctlXY) return null;
    const hx = a.holderXY[0], hy = a.holderXY[1];
    const dd = Math.hypot(a.ctlXY[0] - hx, a.ctlXY[1] - hy);
    const behindSign = a.side === 'h' ? 1 : -1;
    const trailing = (a.ctlXY[0] - hx) * behindSign > 0.35;
    if (dd < 5.25 && (!hard || trailing)) {
      const offender = a.ctl, before = (a.stats && a.stats.tacklesU) || 0;
      /* La dureza se fuerza por geometría y velocidad — entrar por
         detrás en carrera. No se inyecta el resultado: el azar contextual
         decide limpio/fallo/falta como en una entrada real. */
      const seen0 = (await pi7Tackles()).length;
      await page.keyboard.press('c');
      await page.waitForTimeout(290);
      const b = await arcState();
      const mine = (await pi7Tackles()).slice(seen0)
        .find(tk => tk.manual && tk.offender === offender && tk.result !== 'lunge');
      if (mine) return { tackle: mine, arcade: b, offender, before };
      if (b && b.lastTackle && b.lastTackle.manual && b.lastTackle.result !== 'lunge' &&
          (b.stats.tacklesU || 0) > before) {
        return { tackle: { ...b.lastTackle }, arcade: b, offender, before };
      }
      await page.waitForTimeout(320);
      continue;
    }
    const tx = hard ? hx + behindSign * 2.4 : frontal ? hx - behindSign * 2.4 : hx;
    await pi7Steer(tx, hy, 125);
  }
  return null;
};

let mt = null;
for (let t = 0; t < 3 && !mt; t++) mt = await pi7Manual(false);
check(mt, 'la defensa real no produjo una entrada manual observada con la C');
if (mt) {
  const lt = mt.tackle || mt.arcade.lastTackle;
  check(['clean', 'fail', 'foul'].includes(lt.result), `resultado de entrada desconocido: ${JSON.stringify(lt)}`);
  check(lt.offender === mt.offender, `la entrada manual no la firmó el controlado: ${mt.offender} vs ${lt.offender}`);
  check(typeof lt.clean === 'number' && typeof lt.foul === 'number' && typeof lt.dist === 'number' &&
    typeof lt.behind === 'number' && typeof lt.rel === 'number',
    `la entrada no expone probabilidades y geometría: ${JSON.stringify(lt)}`);
  check(lt.clean >= 0.16 && lt.clean <= 0.84 && lt.foul >= 0.03,
    `probabilidades de entrada fuera de las cotas legibles: ${JSON.stringify(lt)}`);
  check(mt.arcade.trace && mt.arcade.trace.some(tr => tr.s === 'entrada-manual'),
    `la traza no firmó la entrada manual: ${JSON.stringify(mt.arcade.trace)}`);
  console.log('  pi7 entrada manual:', JSON.stringify(lt), 'resultado', lt.result);
}

/* Entrada limpia: puede venir de la contención automática o de la C.
   Si el primer duelo salió fallado/falta, el harness busca de verdad
   una entrada frontal bien temporizada — no inyecta el resultado. */
const findClean = async () => (await pi7Tackles()).find(tk => tk.result === 'clean' && tk.user) ||
  (await pi7Tackles()).find(tk => tk.result === 'clean') ||
  (mt && (mt.tackle || mt.arcade.lastTackle).result === 'clean' ? (mt.tackle || mt.arcade.lastTackle) : null);
let cleanTk = await findClean();
for (let extra = 0; !cleanTk && extra < 4; extra++) {
  const ex = await pi7Manual(false, true);
  if (ex && ex.tackle && ex.tackle.result !== 'clean') {
    console.log('  pi7 intento frontal sin limpio:', JSON.stringify(ex.tackle));
  }
  cleanTk = await findClean();
}
check(cleanTk, 'no se observó ninguna entrada limpia en el partido');
if (cleanTk) console.log('  pi7 entrada limpia:', JSON.stringify(cleanTk));

/* Falta controlada: repetimos entradas duras buscando la espalda del
   portador. La falta no está garantizada en una sola entrada — es riesgo,
   no guion — pero entrar por detrás a velocidad debe hacerla aparecer en
   pocos intentos. */
let pi7CardPid = null;
let pi13Rival = null;
let foulTk = mt && (mt.tackle || mt.arcade.lastTackle).result === 'foul'
  ? { arcade: mt.arcade, offender: mt.offender }
  : null;
for (let t = 0; t < 5 && !foulTk; t++) {
  const hardTk = await pi7Manual(true);
  if (hardTk && hardTk.tackle && hardTk.tackle.result === 'foul') foulTk = hardTk;
  else if (hardTk) console.log('  pi7 intento duro sin falta:', JSON.stringify(hardTk.tackle || hardTk.arcade.lastTackle));
  await page.waitForTimeout(450);
}
check(foulTk, 'cinco entradas duras controladas no producen una falta');
let foulSide = null;
if (foulTk) {
  const lt = foulTk.tackle || foulTk.arcade.lastTackle;
  foulSide = foulTk.arcade.foul && foulTk.arcade.foul.side;
  check(lt.foul >= 0.2 && typeof lt.severity === 'number',
    `la falta no quedó causada por riesgo/severidad observables: ${JSON.stringify(lt)}`);
  check(foulSide === 'u' || foulSide === 'r', `la falta no dejó posesión de reinicio observable: ${JSON.stringify(foulTk.arcade.foul)}`);
  check(foulTk.arcade.trace && foulTk.arcade.trace.some(tr => tr.s === 'falta'),
    `la traza no firmó la falta: ${JSON.stringify(foulTk.arcade.trace)}`);
  /* Solo la AMARILLA alimenta pi7CardPid: la roja directa no anota 'ta'
     en las estadísticas (ni en el fútbol ni en el motor) y el expulsado
     ya no está en el campo para la vía de segunda amarilla de PI-8. */
  if (lt.card === 'yellow' && foulTk.offender) pi7CardPid = foulTk.offender;
  console.log('  pi7 falta:', JSON.stringify(lt), 'reinicio para', foulSide, 'tarjeta', lt.card || 'no');
  /* La jugada se detiene un instante y reanuda el equipo perjudicado. */
  let restarted = null;
  for (let i = 0; i < 16 && !restarted; i++) {
    await page.waitForTimeout(180);
    const a = await arcState();
    if (a && !a.foul && ((a.setpiece && a.setpiece.kind === 'falta' && a.setpiece.side === foulSide) ||
      a.poss === foulSide ||
      (a.restart && a.restart.k === 'libre' && a.restart.side === foulSide &&
        String(a.restart.victim) === String(lt.victim)))) restarted = a;
  }
  check(restarted, `la falta no reanudó con posesión del equipo perjudicado (${foulSide})`);
  /* PI-13 — la primera falta controlada nace en campo abierto y por tanto
     es el libre rival automático de verdad. No se fuerza gol: se exige
     barrera, lanzador designado, ejecución y resultado honesto. */
  if (restarted && restarted.setpiece && restarted.setpiece.kind === 'falta') {
    check(restarted.restart && restarted.restart.k === 'libre' && restarted.restart.side === foulSide &&
      String(restarted.restart.victim) === String(lt.victim),
      `el libre no conservó la falta causal en el reinicio: ${JSON.stringify(restarted.restart)}`);
    check(typeof restarted.setpiece.distance === 'number' && restarted.setpiece.wall >= 3,
      `la escena de falta no expone distancia/barrera: ${JSON.stringify(restarted.setpiece)}`);
    pi13Rival = await resolveSetpiece(restarted, 'falta', foulSide, 'falta rival automática');
    if (pi13Rival) {
      check(pi13Rival.fin && pi13Rival.fin.auto === true,
        `el rival no ejecutó su falta por la vía automática: ${JSON.stringify(pi13Rival.fin)}`);
      check(pi13Rival.end && pi13Rival.end.stats && pi13Rival.end.stats.freeTakenR >= 1,
        `los contadores no firmaron la falta rival: ${JSON.stringify(pi13Rival.end && pi13Rival.end.stats)}`);
    }
  }
  /* Integración oficial: la infracción ya está en la crónica viva; si
     hubo tarjeta, el evento disciplinario la acompaña. */
  let official = [];
  for (let i = 0; i < 16 && !official.length; i++) {
    await page.waitForTimeout(220);
    official = await page.evaluate(() => {
      const lm = PCF.league.liveMatch();
      return lm && lm.emitted ? lm.emitted.filter(e => e.key && e.key.indexOf('Falta de') === 0)
        .map(e => ({ min: e.min, key: e.key, params: e.params })) : [];
    });
  }
  check(official.length >= 1, 'la falta jugada no entró en la crónica oficial viva');
  const cards = await page.evaluate(() => {
    const lm = PCF.league.liveMatch();
    return lm && lm.emitted ? lm.emitted.filter(e => e.type === 'card' || e.type === 'red')
      .map(e => ({ min: e.min, type: e.type, key: e.key, pid: e.pid })) : [];
  });
  if (lt.card) check(cards.length >= 1, 'la tarjeta de la falta no entró en la crónica oficial viva');
  console.log('  pi7 crónica:', JSON.stringify({ fouls: official.slice(-2), cards: cards.slice(-2) }));
}

check(pi13User, 'PI-13 quedó sin la falta directa manual del usuario');
check(pi13Rival, 'PI-13 quedó sin la falta directa automática del rival');

/* ---------- 9d. PI-8 — expulsión real en el campo (F-46) ----------
   La roja no se fuerza por decreto: se busca con entradas duras reales por
   detrás. Si una amarilla ya nació en PI-7, ese jugador queda libro vivo y
   la siguiente amarilla del mismo infractor se convierte en expulsión. */
let pi8RedPid = null;
let pi8Red = null;
const selectPid = async pid => {
  if (!pid) return false;
  for (let i = 0; i < 14; i++) {
    const a = await arcState();
    if (a && a.ctl === pid) return true;
    await page.keyboard.press('Space');
    await page.waitForTimeout(90);
  }
  return false;
};
const redSeen = a => a && Array.isArray(a.sentOff) ? a.sentOff.find(x => x.user) : null;
let preRed = await arcState();
redSeen(preRed);
let redInfo = redSeen(preRed);
if (redInfo) pi8Red = preRed;
if (!redInfo) {
  const tk0 = await pi7Tackles();
  let booked = (tk0.find(tk => tk.user && tk.card === 'yellow') || {}).offender || pi7CardPid || null;
  for (let t = 0; t < 13 && !pi8Red; t++) {
    if (booked) await selectPid(booked);
    const hard = await pi7Manual(true);
    await page.waitForTimeout(260);
    const now = await arcState();
    redInfo = redSeen(now);
    if (redInfo) { pi8Red = now; break; }
    const tks = await pi7Tackles();
    const yc = tks.find(tk => tk.user && tk.card === 'yellow');
    if (yc) booked = yc.offender;
    else if (!booked && hard && hard.tackle && hard.tackle.offender) booked = hard.tackle.offender;
    if (hard && hard.tackle) console.log('  pi8 intento de expulsión:', JSON.stringify({ result: hard.tackle.result, card: hard.tackle.card || null, offender: hard.tackle.offender }));
    await page.waitForTimeout(360);
  }
}
check(pi8Red && redInfo, 'trece entradas duras reales no produjeron una expulsión observable');
if (pi8Red && redInfo) {
  pi8RedPid = redInfo.pid;
  check(redInfo.reason === 'red' || redInfo.reason === 'second', `razón de expulsión desconocida: ${JSON.stringify(redInfo)}`);
  check(pi8Red.trace && pi8Red.trace.some(tr => tr.s === 'expulsion'),
    `la traza no firmó la expulsión: ${JSON.stringify(pi8Red.trace)}`);
  check(pi8Red.playersU <= 10 && pi8Red.outfieldU <= 9,
    `el equipo no se quedó con un jugador menos: ${JSON.stringify({ playersU: pi8Red.playersU, outfieldU: pi8Red.outfieldU, sentOff: pi8Red.sentOff })}`);
  check(pi8Red.ctl !== pi8RedPid, `el control quedó en el fantasma expulsado: ${pi8Red.ctl}`);
  const dotsU = await page.locator('.mviz__pl.is-user').count();
  check(dotsU === pi8Red.playersU,
    `los puntos del usuario no reflejan la expulsión: dom=${dotsU} vivos=${pi8Red.playersU}`);
  console.log('  pi8 expulsión:', JSON.stringify(redInfo), 'jugadores usuario', pi8Red.playersU, 'control', pi8Red.ctl);

  /* Sin relevo reglamentario: la vía directa del motor responde
     «expulsado» y el panel real lo muestra inhabilitado con su tarjeta. */
  const redSlot = await page.evaluate(pid => PCF.league.state.xi.findIndex(id => String(id) === String(pid)), pi8RedPid);
  check(redSlot >= 0, `el expulsado no está en el once oficial: ${pi8RedPid} slot ${redSlot}`);
  const directSub = await page.evaluate(({ slot }) => {
    const bench = PCF.league.liveBench();
    const mv = PCF.matchviz.active();
    return bench.length && slot >= 0 ? PCF.league.liveSub(slot, bench[0].id, mv.state().min) : 'sin-banquillo';
  }, { slot: redSlot });
  check(directSub === 'expulsado', `liveSub no rechazó al expulsado: ${directSub}`);
  await page.locator('[data-action="viz-changes"]').first().click();
  await page.waitForSelector('.mviz__panel:not([hidden])', { timeout: 5000 });
  const panelRed = await page.evaluate(slot => {
    const b = document.querySelector(`[data-action="viz-out"][data-arg="${slot}"]`);
    return { disabled: !!(b && b.disabled), card: !!(b && b.querySelector('.mviz__redcard')), text: b ? b.textContent.trim() : null };
  }, redSlot);
  check(panelRed.disabled && panelRed.card,
    `el panel de cambios no inhabilitó al expulsado con tarjeta: ${JSON.stringify(panelRed)}`);
  await page.locator('[data-action="viz-changes"]').first().click();
  await page.waitForTimeout(120);
  const pausedAfterPanel = await page.evaluate(() => PCF.matchviz.active().state().paused);
  if (pausedAfterPanel) {
    await page.locator('[data-action="viz-pause"]').first().click();
    await page.waitForTimeout(160);
  }

  /* El partido continúa con diez: ni el control ni el balón quedan
     congelados en el jugador retirado. */
  const cont0 = await arcState();
  await page.waitForTimeout(850);
  const cont1 = await arcState();
  const moved = cont0 && cont1 && cont0.ctlXY && cont1.ctlXY
    ? Math.hypot(cont1.ctlXY[0] - cont0.ctlXY[0], cont1.ctlXY[1] - cont0.ctlXY[1])
    : 0;
  check(cont1 && cont1.ctl !== pi8RedPid && (moved > 0.25 || cont1.auto || (cont1.stats.autoSel || 0) >= (cont0.stats.autoSel || 0)),
    `el partido no continuó limpio tras la expulsión: ${JSON.stringify({ cont0, cont1, moved })}`);
  console.log('  pi8 continuidad: control', cont1 && cont1.ctl, 'desplazamiento', moved.toFixed(2), 'modo', cont1 && cont1.auto);
}

/* PI-10, espejo ligero: la misma entrada dura del usuario puede dejar
   a un rival mermado. Como hay banquillo visible, la IA lo retira sin
   gastar vías reglamentarias del usuario ni teleportar a nadie. */
const pi10RivalBody = fragile => page.evaluate(({ f, fragile }) => {
  if (!(f.rivalT && PCF.DATA && PCF.DATA.leaguePlayers && PCF.DATA.leaguePlayers[f.rivalT])) return;
  (f.rivalParams || []).forEach(r => {
    const pl = PCF.DATA.leaguePlayers[f.rivalT][r.i];
    if (!pl) return;
    const live = pl.params || (pl.params = {});
    if (fragile) { live.CA = 35; live.EN = 35; }
    else { live.CA = r.med; live.EN = r.med; }
  });
}, { f: pi10Fixture, fragile });
/* La especie de laboratorio de PI-10 incluye el cuerpo frágil del receptor.
   Restaurarlo al final de la lesión del usuario era correcto para no
   contaminar el partido, pero olvidaba reaplicarlo aquí: sin ese cuerpo la
   prueba dependía de una racha estadística injustificada incluso con nueve
   entradas duras. Se fragiliza solo para este espejo y se retira después. */
await pi10RivalBody(true);
let pi10Rival = (await pi10Injuries()).filter(x => !x.victimUser).slice(-1)[0] || null;
let pi10HardFouls = 0;
for (let t = 0; t < 14 && !pi10Rival && pi10HardFouls < 7; t++) {
  const hard = await pi7Manual(true);
  if (hard && hard.tackle) {
    if (hard.tackle.result === 'foul' && hard.tackle.hard) pi10HardFouls++;
    console.log('  pi10 intento lesión rival:', JSON.stringify({ result: hard.tackle.result, hard: hard.tackle.hard, rel: hard.tackle.rel, hardFouls: pi10HardFouls }));
  }
  await page.waitForTimeout(360);
  pi10Rival = (await pi10Injuries()).filter(x => !x.victimUser).slice(-1)[0] || null;
}
check(pi10Rival, `las entradas duras jugadas no produjeron ninguna lesión del rival ligero (${pi10HardFouls} faltas duras)`);
if (pi10Rival) {
  const ar10 = await arcState();
  const causalR = (await pi7Tackles()).find(tk => tk.result === 'foul' &&
    String(tk.offender) === String(pi10Rival.offender) && String(tk.victim) === String(pi10Rival.victim));
  check(causalR, `la lesión rival no cuelga de una falta registrada: ${JSON.stringify(pi10Rival)}`);
  check(pi10Rival.visual === true && pi10Rival.status === 'substituted',
    `el rival ligero no fue retirado por la vía visible: ${JSON.stringify(pi10Rival)}`);
  check(ar10 && ar10.stats.injurySubsR >= 1 && ar10.stats.injurySubsR <= ar10.stats.maxInjurySubsR,
    `el tope/contador de relevos por lesión del rival no es honesto: ${JSON.stringify(ar10 && ar10.stats)}`);
  const evRival = await page.evaluate(() => {
    const lm = PCF.league.liveMatch();
    return lm ? (lm.emitted || []).concat(lm.buffer || []).filter(e => e.key && e.key.indexOf('Lesión de') === 0)
      .map(e => ({ min: e.min, key: e.key, params: e.params })) : [];
  });
  check(evRival.length >= 1, `la lesión rival no quedó narrada en la crónica viva: ${JSON.stringify(evRival)}`);
  console.log('  pi10 rival:', JSON.stringify({ victim: pi10Rival.victim, name: pi10Rival.name, status: pi10Rival.status, chance: pi10Rival.chance, subsR: ar10 && ar10.stats.injurySubsR, cron: evRival.slice(-1)[0] }));
}
await pi10RivalBody(false);

await recover();

/* ---------- 9e. PI-9 — penalti jugado dentro del área (F-47) ----------
   No hay penalti decretado: el harness acarrea el balón al área real y
   la contención rival decide entradas con su azar contextual — la falta
   dentro es riesgo de verdad, como en el campo. Se reintenta como un
   jugador que vuelve a por el balón. Cuando la infracción nace dentro,
   el visor debe montar el lanzamiento (banner+carta, balón al punto) y
   el usuario lo ejecuta con dirección y potencia reales. */
const pi9Fwd = a => (a.side === 'h' ? 1 : -1);
const pi9InAtkBox = (a, xy) => {
  const f = pi9Fwd(a);
  const x = f > 0 ? xy[0] : 100 - xy[0];
  return x >= 84.5 && xy[1] >= 16.5 && xy[1] <= 45.5;
};
const pi9SteerTo = async (tx, ty, ms = 140) => {
  const a = await arcState();
  if (!a || !a.ctlXY) return;
  const dx = tx - a.ctlXY[0], dy = ty - a.ctlXY[1];
  const ks = [];
  if (dx > 0.9) ks.push('ArrowRight'); else if (dx < -0.9) ks.push('ArrowLeft');
  if (dy > 0.9) ks.push('ArrowDown'); else if (dy < -0.9) ks.push('ArrowUp');
  for (const k of ks) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of ks.reverse()) await page.keyboard.up(k);
};
let pi9 = null;
/* La caza juega el partido entero en las dos direcciones posibles:
   - con balón: acarrear al área contraria y forzar el contacto (la
     contención rival entra con su azar — falta honesta baja, como en
     el fútbol);
   - sin balón: si el portador rival se mete en nuestra área, entrada
     dura del controlado por detrás y a velocidad — el riesgo que el
     míster asume con la C es alto de verdad y ahí la falta es moneda
     corriente, igual que en PI-7/PI-8.
   Ninguna de las dos decreta el penalti: la geometría del contacto
   manda. El presupuesto es de partido, no de sorteo. */
const pi9OwnBox = (a, xy) => {
  const f = pi9Fwd(a);
  const x = f > 0 ? 100 - xy[0] : xy[0];    // espejo: área que DEFIENDE el usuario
  return x >= 78 && xy[1] >= 15 && xy[1] <= 47;
};
const pi9HuntStart = Date.now();
for (let cycle = 0; cycle < 900 && !pi9; cycle++) {
  if (Date.now() - pi9HuntStart > 330000) break;      // presupuesto honesto de caza
  await releaseLateInjuryPause();
  let a = await arcState();
  if (!a) break;
  if (a.penalty) { pi9 = { phase: 'setup', a }; break; }
  if (a.foul && a.foul.penalty) { pi9 = { phase: 'foul', a }; break; }

  if (a.poss === 'r' && a.holderXY && pi9OwnBox(a, a.holderXY)) {
    /* Rival dentro/near de nuestra área: la entrada manual del
       controlado. Por detrás y llegando a velocidad el azar de falta
       es el de PI-8 — la misma entrada que allí buscaba tarjeta aquí
       busca el punto de penalti. */
    const f = pi9Fwd(a);
    const hx = a.holderXY[0], hy = a.holderXY[1];
    for (let step = 0; step < 20 && !pi9; step++) {
      a = await arcState();
      if (!a || a.poss !== 'r' || !a.holderXY) break;
      if (a.penalty) { pi9 = { phase: 'setup', a }; break; }
      if (a.foul && a.foul.penalty) { pi9 = { phase: 'foul', a }; break; }
      const ddc = Math.hypot(a.ctlXY[0] - a.holderXY[0], a.ctlXY[1] - a.holderXY[1]);
      if (ddc < 4.9) {
        const t0 = (await pi7Tackles()).length;
        await page.keyboard.press('c');
        await page.waitForTimeout(330);
        const mine = (await pi7Tackles()).slice(t0).find(tk => tk.manual && tk.result !== 'lunge');
        if (mine) console.log('  pi9 entrada en área propia:', JSON.stringify({ result: mine.result, penalty: !!mine.penalty, card: mine.card || null }));
      } else {
        await pi9SteerTo(a.holderXY[0], a.holderXY[1], 125);
      }
      await page.waitForTimeout(110);
    }
    continue;
  }

  if (a.poss === 'r' && a.holderXY) {
    /* Escolta sin robar: el defensor real no regala la entrada en
       mediocampo cuando huele el área — acompaña por detrás a 4-5m y
       espera el terreno que interesa. Mantener distancia evita también
       la contención automática del controlado: el ataque madura. */
    const f2 = pi9Fwd(a);
    const trailX = a.holderXY[0] + f2 * 4.6;
    const dd0 = a.ctlXY ? Math.hypot(a.ctlXY[0] - trailX, a.ctlXY[1] - a.holderXY[1]) : 99;
    if (dd0 > 1.6) await pi9SteerTo(trailX, a.holderXY[1], 120);
    else await page.waitForTimeout(140);
    continue;
  }

  if (a.poss !== 'u' || a.ctl !== a.holder) { await recover(); continue; }

  /* Acarreo al área contraria (la vía del penalti a favor). */
  const f = pi9Fwd(a);
  const goalPt = { x: f > 0 ? 93 : 7, y: 31 };
  let inside = false;
  for (let step = 0; step < 44 && !pi9; step++) {
    a = await arcState();
    if (!a) break;
    if (a.penalty) { pi9 = { phase: 'setup', a }; break; }
    if (a.foul && a.foul.penalty) { pi9 = { phase: 'foul', a }; break; }
    if (a.poss !== 'u') break;                      // entrada limpia o robo: se reintenta
    if (!inside && pi9InAtkBox(a, a.ctlXY)) {
      inside = true;
      console.log('  pi9 dentro del área, atrayendo la entrada…');
    }
    if (inside) {
      /* Dentro: movimiento corto y regate para forzar el contacto del
         contenedor. El azar contextual (por detrás/velocidad/EN) decide
         limpio, fallo o falta — la falta NO está garantizada por entrada. */
      const pr = a.ai && (a.ai.pressXY || []).length
        ? a.ai.pressXY.map(p => ({ p, d: Math.hypot(p[0] - a.ctlXY[0], p[1] - a.ctlXY[1]) })).sort((x, y) => x.d - y.d)[0]
        : null;
      if (pr && pr.d < 4.6) {
        const dx = goalPt.x - a.ctlXY[0];
        await page.keyboard.down(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
        await page.keyboard.down('c');
        await page.waitForTimeout(170);
        await page.keyboard.up('c');
        await page.keyboard.up(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
      } else {
        await pi9SteerTo(goalPt.x, a.ctlXY[1] + (a.ctlXY[1] > 31 ? -2.5 : 2.5), 150);
      }
      await page.waitForTimeout(130);
    } else {
      await pi9SteerTo(goalPt.x, goalPt.y, 150);
    }
  }
  if (!pi9 && inside) console.log('  pi9 acarreo sin penalti en el ciclo', cycle + 1);
}
check(pi9, 'la caza completa (acarreos propios y entradas duras en área propia) no produjo una falta dentro (penalti)');

let pi9Result = null, pi9User = false, pi9Taker = null;
if (pi9) {
  /* Detección: la falta quedó marcada como penalti y NO hay libre de
     PI-7 — el partido monta la escena del lanzamiento. */
  let scene = null;
  for (let i = 0; i < 24 && !scene; i++) {
    await releaseLateInjuryPause();
    await page.waitForTimeout(160);
    const a = await arcState();
    if (a && a.penalty) scene = a;
  }
  check(scene, 'la falta dentro del área no montó la escena del penalti');
  if (scene) {
    pi9User = scene.penalty.side === 'u';
    pi9Taker = scene.penalty.taker;
    check(scene.trace && scene.trace.some(tr => tr.s === 'penalti'),
      `la traza no firmó el penalti: ${JSON.stringify(scene.trace)}`);
    const f = pi9Fwd(scene);
    const spotX = f > 0 ? 98.8 - 9.3 : 1.2 + 9.3;
    check(Math.abs(scene.ball[0] - spotX) < 2.2 && Math.abs(scene.ball[1] - 31) < 2.4,
      `el balón no quedó en el punto de penalti: ${JSON.stringify(scene.ball)} frente a ${spotX}`);
    /* Presentación PCF5: banner + carta del lanzador con foto real o
       no_player — nunca muñeco ni caja de formulario. */
    const dom = await page.evaluate(() => {
      const el = document.querySelector('.mviz__pen');
      if (!el || el.hidden) return null;
      const img = el.querySelector('.mviz__pen-photo');
      const banner = el.querySelector('.mviz__pen-banner');
      const name = el.querySelector('.mviz__pen-name');
      return {
        banner: banner ? banner.textContent.trim() : null,
        name: name ? name.textContent.trim() : null,
        src: img ? img.getAttribute('src') : null,
        cls: el.className,
      };
    });
    check(dom && dom.banner && dom.banner.length >= 4,
      `la placa del penalti no apareció sobre el césped: ${JSON.stringify(dom)}`);
    check(dom && dom.src && (dom.src.indexOf('media/jugadores/') === 0 || dom.src === 'img/no_player.jpg'),
      `la carta del lanzador no usa la cascada real/no_player: ${dom && dom.src}`);
    console.log('  pi9 escena:', JSON.stringify({ side: scene.penalty.side, taker: pi9Taker, dom }));

    /* Lanzamiento real: si es a favor, el míster apunta y carga el
       remate; si es en contra, el rival ligero lo ejecuta solo. */
    if (pi9User) {
      await page.keyboard.down('ArrowDown');
      await page.keyboard.down('x');
      await page.waitForTimeout(620);
      await page.keyboard.up('x');
      await page.keyboard.up('ArrowDown');
    }
    for (let i = 0; i < 30 && !pi9Result; i++) {
      await page.waitForTimeout(170);
      const a = await arcState();
      if (a && a.lastPenalty) pi9Result = { lp: a.lastPenalty, stats: a.stats, trace: a.trace };
    }
    check(pi9Result, 'el penalti no se resolvió con resultado observable');
    if (pi9Result) {
      const lp = pi9Result.lp;
      check(['goal', 'saved', 'miss'].includes(lp.result), `resultado de penalti desconocido: ${JSON.stringify(lp)}`);
      check(lp.side === (pi9User ? 'u' : 'r'), `el lanzamiento no correspondió al lado señalado: ${JSON.stringify(lp)}`);
      check(typeof lp.chance === 'number' && lp.chance >= 0.18 && lp.chance <= 0.94,
        `la probabilidad del lanzamiento quedó fuera de las cotas legibles: ${lp.chance}`);
      check(typeof lp.skill === 'number' && typeof lp.po === 'number' && typeof lp.power === 'number',
        `el lanzamiento no expone TI/FE del tiro y PO del portero: ${JSON.stringify(lp)}`);
      if (pi9User) check(lp.aim === 1, `el penalti dirigido abajo no quedó firmado con esa dirección: ${lp.aim}`);
      check(pi9Result.trace && pi9Result.trace.some(tr => tr.s === 'penalti-gol' || tr.s === 'penalti-fallo'),
        `la traza no firmó la resolución: ${JSON.stringify(pi9Result.trace)}`);
      const tag = pi9User ? 'U' : 'R';
      const cnt = lp.result === 'goal' ? pi9Result.stats['penGoals' + tag] : pi9Result.stats['penFails' + tag];
      check(cnt >= 1, `el contador de penaltis no recogió el resultado: ${JSON.stringify(pi9Result.stats)}`);
      console.log('  pi9 lanzamiento:', JSON.stringify(lp));

      /* Integración oficial: gol o fallo entran en la crónica viva — el
         gol cuenta en el marcador, el fallo queda narrado. */
      let penEv = null;
      for (let i = 0; i < 18 && !penEv; i++) {
        await page.waitForTimeout(210);
        const got = await page.evaluate(() => {
          const lm = PCF.league.liveMatch();
          return lm && lm.emitted ? lm.emitted.filter(e =>
            e.key && (e.key.indexOf('penalti') >= 0 || e.key.indexOf('Penalti') >= 0))
            .map(e => ({ min: e.min, type: e.type, key: e.key, params: e.params, user: !!e.user })) : [];
        });
        if (got && got.length) penEv = got;
      }
      check(penEv && penEv.length >= 1, 'el resultado del penalti no entró en la crónica oficial viva');
      if (penEv) {
        console.log('  pi9 crónica:', JSON.stringify(penEv));
        if (lp.result === 'goal') {
          const sc = await page.evaluate(() => {
            const lm = PCF.league.liveMatch();
            return lm ? { hg: lm.hg, ag: lm.ag } : null;
          });
          check(sc && (sc.hg + sc.ag) >= 1, `el gol de penalti no movió el marcador: ${JSON.stringify(sc)}`);
        }
      }
      /* El partido continúa: ni la placa ni la posesión quedan
         congeladas en la escena del lanzamiento. */
      let cont = null;
      for (let i = 0; i < 22 && !cont; i++) {
        await page.waitForTimeout(220);
        const a = await arcState();
        if (a && !a.penalty && (a.poss === 'u' || a.poss === 'r' || a.poss === 'free')) cont = a;
      }
      check(cont, 'el partido no continuó tras el penalti');
      const plateGone = await page.evaluate(() => {
        const el = document.querySelector('.mviz__pen');
        return !el || el.hidden;
      });
      check(plateGone, 'la placa del penalti no se retiró al continuar el partido');
    }
  }
}

/* Regla geométrica fuera/dentro: las faltas observadas en el log de
   entradas de PI-7 llegan con su flag de penalti honesto — el positivo
   solo puede venir de dentro del área. */
const penFlags = await pi7Tackles();
console.log('  pi9 geometría: faltas en el log =', penFlags.filter(tk => tk.result === 'foul').length,
  'marcadas penalti =', penFlags.filter(tk => tk.result === 'foul' && tk.penalty).length);

/* PI-6: la tecla C dispara un arranque de regate real — no solo sprint.
   El primer contacto puede ser protegido (sin marca clara) o un duelo;
   lo exigido es que la acción exista, use los atributos expuestos y
   quede observada con resultado honesto. */
let dr0 = await arcState();
for (let i = 0; i < 5 && !(dr0 && dr0.poss === 'u' && dr0.ctl === dr0.holder); i++) {
  await recover();
  dr0 = await arcState();
}
check(dr0 && dr0.attrs && typeof dr0.attrs.AG === 'number' && typeof dr0.attrs.CA === 'number',
  `la capa no expone AG/CA para el regate: ${JSON.stringify(dr0 && dr0.attrs)}`);
if (dr0 && dr0.poss === 'u' && dr0.ctl === dr0.holder) {
  /* La espera del cooldown no congela el partido: durante ese segundo el
     rival puede robar o una falta puede reordenar la posesión. Medir una
     sola pulsación contra ese estado viejo convertía una pérdida ajena en
     falso negativo mecánico. Se reintenta como en las demás secciones,
     exigiendo posesión controlada justo antes del keydown. */
  let dr1 = null;
  for (let attempt = 0; attempt < 4 && !dr1; attempt++) {
    for (let i = 0; i < 5; i++) {
      const cur = await arcState();
      if (cur && cur.poss === 'u' && cur.ctl === cur.holder) break;
      await recover();
    }
    const pre = await arcState();
    if (!(pre && pre.poss === 'u' && pre.ctl === pre.holder)) continue;
    const dkey = pre.side === 'h' ? 'ArrowRight' : 'ArrowLeft';
    const n0 = pre.stats ? (pre.stats.dribbles || 0) : 0;
    /* Secciones anteriores pueden haber soltado la C tarde tras una falta o
       un penalti; si ya está pisada, este keydown no existe y la prueba sería
       falsa. Se parte de una tecla limpia antes del arranque medido. */
    await page.keyboard.up('c').catch(() => {});
    /* El regate tiene cooldown jugable de 1.05 s. Si una cacería anterior
       acababa de soltar C, un keydown inmediato no produce acción nueva y la
       sección medía silencio en vez de mecánica. Las faltas jugadas pueden
       interrumpir esa espera: se aguarda el cooldown observado y se vuelve
       a exigir portador controlado justo antes de pulsar. */
    let preKey = null;
    for (let w = 0; w < 30; w++) {
      await page.waitForTimeout(130);
      const cur = await arcState();
      if (cur && cur.poss === 'u' && cur.ctl === cur.holder && !(cur.dribbleCd > 0)) { preKey = await ensureHolderCtl(cur); break; }
      if (cur && cur.poss !== 'u') await recover();
    }
    if (!(preKey && preKey.poss === 'u' && preKey.ctl === preKey.holder)) {
      console.log('  pi6 intento arranque sin ventana:', JSON.stringify(preKey && {
        poss: preKey.poss, ctl: preKey.ctl, holder: preKey.holder, cd: preKey.dribbleCd,
        sp: preKey.setpiece, foul: preKey.foul,
      }));
      continue;
    }
    await page.keyboard.down(dkey);
    await page.keyboard.down('c');
    await page.waitForTimeout(150);
    const cand = await arcState();
    await page.keyboard.up('c');
    await page.keyboard.up(dkey);
    if (cand && cand.stats && cand.stats.dribbles > n0) dr1 = cand;
  }
  check(dr1 && dr1.stats,
    `pulsar C con balón+dirección no disparó el regate: ${JSON.stringify(dr1 && dr1.stats)}`);
  check(dr1 && dr1.lastDribble && ['free', 'won', 'lost'].includes(dr1.lastDribble.result),
    `el arranque no quedó observado: ${JSON.stringify(dr1 && dr1.lastDribble)}`);
  if (dr1 && dr1.lastDribble) {
    const exp = Math.min(1.2, Math.max(1.04, 1.06 + ((dr1.attrs.AG - 70) / 330) + ((dr1.attrs.VE - 70) / 520)));
    check(Math.abs((dr1.lastDribble.boost || 0) - exp) < 0.05,
      `el boost del regate no sigue AG/VE reales: ${JSON.stringify({ boost: dr1.lastDribble.boost, exp, attrs: dr1.attrs })}`);
    check(dr1.trace && dr1.trace.some(tr => ['arranca', 'regate', 'regate-falla'].includes(tr.s)),
      `la traza no firmó el regate: ${JSON.stringify(dr1.trace)}`);
  }
  console.log('  pi6 arranque:', JSON.stringify(dr1 && dr1.lastDribble));
} else {
  check(false, `sin posesión controlada para probar el regate: ${JSON.stringify(dr0)}`);
}

/* Duelo contextual: espera a que la presión rival llegue de verdad y
   encara al presionador con C. El resultado puede ser ganar o perder;
   ambas cosas son fútbol, pero el contador y la geometría tienen que
   responder al resultado declarado. */
let duel = null, duelBefore = null;
for (let t = 0; t < 7 && !duel; t++) {
  let a = await recover();
  for (let i = 0; i < 10; i++) {
    if (a && a.poss === 'u' && a.ctl === a.holder) break;
    await page.waitForTimeout(180);
    a = await arcState();
  }
  if (!a || a.poss !== 'u' || a.ctl !== a.holder) continue;
  for (let i = 0; i < 12; i++) {
    const pr = a && a.ai && a.ai.pressXY && a.ai.pressXY.length
      ? a.ai.pressXY.map(p => ({ p, d: Math.hypot(p[0] - a.ctlXY[0], p[1] - a.ctlXY[1]) })).sort((x, y) => x.d - y.d)[0]
      : null;
    if (pr && pr.d < 4.2) break;
    await page.waitForTimeout(180);
    a = await arcState();
    if (!a || a.poss !== 'u') break;
  }
  if (!a || a.poss !== 'u' || !a.ai || !a.ai.pressXY || !a.ai.pressXY.length) continue;
  const near = a.ai.pressXY.map(p => ({ p, d: Math.hypot(p[0] - a.ctlXY[0], p[1] - a.ctlXY[1]) })).sort((x, y) => x.d - y.d)[0];
  if (!near || near.d > 5.1) continue;
  const dx = near.p[0] - a.ctlXY[0], dy = near.p[1] - a.ctlXY[1];
  const dkey = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'ArrowRight' : 'ArrowLeft') : (dy >= 0 ? 'ArrowDown' : 'ArrowUp');
  duelBefore = { won: a.stats.dribbleWon || 0, lost: a.stats.dribbleLost || 0, ctlXY: a.ctlXY.slice() };
  await page.keyboard.down(dkey);
  await page.keyboard.down('c');
  await page.waitForTimeout(130);
  const b = await arcState();
  await page.keyboard.up('c');
  await page.keyboard.up(dkey);
  if (b && b.lastDribble && (b.lastDribble.result === 'won' || b.lastDribble.result === 'lost') &&
      ((b.stats.dribbleWon || 0) > duelBefore.won || (b.stats.dribbleLost || 0) > duelBefore.lost)) duel = b;
  await recover();
}
check(duel, 'la presión real no produjo ningún duelo de regate observado');
if (duel) {
  const r = duel.lastDribble.result;
  check(typeof duel.lastDribble.skill === 'number' && typeof duel.lastDribble.def === 'number' && duel.lastDribble.chance > 0,
    `el duelo no expone skill/defensa/chance: ${JSON.stringify(duel.lastDribble)}`);
  if (r === 'won') {
    check(duel.poss === 'u' && duel.dribble,
      `un regate ganado no conservó la conducción viva: ${JSON.stringify({ poss: duel.poss, dribble: duel.dribble })}`);
  } else {
    const sep = duel.ctlXY && duel.ball ? Math.hypot(duel.ball[0] - duel.ctlXY[0], duel.ball[1] - duel.ctlXY[1]) : 0;
    check(duel.poss !== 'u' || sep > 1.2,
      `un regate perdido no separó el balón: ${JSON.stringify({ poss: duel.poss, sep, ball: duel.ball, ctlXY: duel.ctlXY })}`);
  }
  console.log('  pi6 duelo:', JSON.stringify(duel.lastDribble), 'posesión', duel.poss);
}

/* pase: con la flecha arriba marcada, 'z' envía el balón a un compañero
   de esa dirección — el anillo salta al receptor que lo recoge. El
   autopiloto de PI-4 conduce al portador hacia zona poblada: un envío
   cortado es fútbol honesto, así que la jugada se reintenta como haría
   un jugador. */
/* El jugador no pasa a ciegas: elige la dirección con clearance — la
   trayectoria cuya aproximación máxima a los presionantes sea más
   holgada, con premio al avance. */
const passDirKey = a => {
  const fwdX = a.side === 'h' ? 1 : -1;
  const cands = [
    { key: 'ArrowUp', v: [0, -1] },
    { key: 'ArrowDown', v: [0, 1] },
    { key: fwdX > 0 ? 'ArrowRight' : 'ArrowLeft', v: [fwdX, 0] },
    { key: fwdX > 0 ? 'ArrowLeft' : 'ArrowRight', v: [-fwdX, 0] },
  ];
  let best = cands[0], bestCa = -99;
  for (const c of cands) {
    let ca = 99;
    for (const pr of (a.ai.pressXY || [])) {
      const dx = pr[0] - a.ctlXY[0], dy = pr[1] - a.ctlXY[1];
      const dd = Math.hypot(dx, dy) || 0.01;
      const cos = (dx * c.v[0] + dy * c.v[1]) / dd;
      if (cos > 0.2) ca = Math.min(ca, dd * Math.sqrt(Math.max(0, 1 - cos * cos)));
    }
    const bonus = c.v[0] === fwdX ? 1.5 : c.v[0] === 0 ? 0.7 : 0;
    if (ca + bonus > bestCa) { bestCa = ca + bonus; best = c; }
  }
  return best.key;
};
let passOk = null, passTrc = null;
for (let t = 0; t < 5 && !passOk; t++) {
  await recover();
  /* la memoria manual del robo puede dejar el anillo en otro hombre:
     solo el portador controlado pasa — espera a que la auto-selección
     lo alinee, como hace el jugador que suelta el teclado un instante. */
  let p0 = null;
  for (let i = 0; i < 12; i++) {
    p0 = await arcState();
    if (p0 && p0.poss === 'u' && p0.ctl && p0.ctl === p0.holder) break;
    if (!p0 || p0.poss !== 'u') break;
    await page.waitForTimeout(200);
  }
  if (!p0 || p0.poss !== 'u' || p0.ctl !== p0.holder) continue;
  const ctlBefore = p0.ctl;
  const pk = passDirKey(p0);
  await page.keyboard.down(pk);
  await page.keyboard.press('z');
  await page.keyboard.up(pk);
  let a2 = null;
  for (let i = 0; i < 15; i++) {                     // el envío puede tardar ~1.5s
    await page.waitForTimeout(120);
    a2 = await arcState();
    if (a2 && a2.poss === 'u' && a2.ctl !== ctlBefore) break;
    if (a2 && a2.poss === 'r') break;                // pase cortado
  }
  if (a2 && a2.trace && a2.trace.some(tr => tr.s === 'pase')) passTrc = a2.trace;
  if (a2 && a2.poss === 'u' && a2.ctl !== ctlBefore) passOk = a2;
}
console.log('  arcade pase:', JSON.stringify(passOk));
check(passTrc, `la tecla de pase no lanzó el envío: ${JSON.stringify(passTrc)}`);
check(passOk, 'el pase no llegó a un compañero con el anillo en 5 intentos');

/* ---------- PI-4. Simulación viva PCF5: autopiloto, atributos y
   selección honesta. Sin entrada del usuario el equipo «juega solo»:
   el poseedor conduce, el resto vuelve al dibujo, sin balón se presiona. */
const live0 = await arcState();
check(live0 && live0.attrs && typeof live0.attrs.VE === 'number' && typeof live0.attrs.PA === 'number'
  && typeof live0.attrs.TI === 'number' && typeof live0.attrs.FE === 'number' && typeof live0.attrs.EN === 'number',
  `la simulación no expone los atributos del controlado: ${JSON.stringify(live0 && live0.attrs)}`);
const xyLive0 = live0.ctlXY.slice();
let liveProbe = null;
for (let i = 0; i < 8 && !liveProbe; i++) {
  await page.waitForTimeout(260);
  const a = await arcState();
  if (a && a.auto) liveProbe = a;
}
check(liveProbe, 'el autopiloto nunca tomó al jugador controlado sin entrada');
if (liveProbe) {
  const dLive = Math.hypot(liveProbe.ctlXY[0] - xyLive0[0], liveProbe.ctlXY[1] - xyLive0[1]);
  check(dLive > 1.0, `el jugador controlado no se movió «jugando solo»: ${dLive.toFixed(2)}m`);
  console.log('  pi4 autopiloto: modo', liveProbe.auto, 'desplazamiento', dLive.toFixed(1) + 'm');
}

/* cambio de jugador: mueve el anillo sin teleportar el balón, la memoria
   manual es corta y la auto-selección vuelve a sola. */
const ch0 = await recover();
check(ch0 && ch0.poss === 'u', `sin posesión del usuario para probar el cambio: ${JSON.stringify(ch0)}`);
if (ch0 && ch0.poss === 'u') {
  const holder0 = ch0.holder, ctl0 = ch0.ctl, ball0 = ch0.ball.slice(), autoSel0 = (ch0.stats && ch0.stats.autoSel) || 0;
  await page.keyboard.press('Space');
  await page.waitForTimeout(160);
  const ch1 = await arcState();
  check(ch1 && ch1.holder === holder0, `el cambio de jugador movió la posesión: ${holder0}→${ch1 && ch1.holder}`);
  /* El invariante honesto no es balón congelado — el portador sigue
     driblando y el balón le acompaña — sino que el balón NO saltó a los
     pies del recién controlado: sigue pegado al mismo portador. */
  const glue = ch1 && ch1.holderXY ? Math.hypot(ch1.ball[0] - ch1.holderXY[0], ch1.ball[1] - ch1.holderXY[1]) : 99;
  check(glue < 2.5, `el cambio de jugador despegó el balón de su portador: ${glue.toFixed(2)}m`);
  check(ch1 && ch1.ctl !== ctl0, `el cambio no movió el anillo: ${ctl0}→${ch1 && ch1.ctl}`);
  check(ch1 && ch1.manualCtl === true, 'el cambio manual no levantó la memoria manual');
  const hudCh = await page.evaluate(() => {
    const arc = PCF.matchviz.active() && PCF.matchviz.active().state().arcade;
    const pl = arc && arc.ctl != null ? PCF.league.player(arc.ctl) : null;
    const mq = pl ? /Q\d+/.exec(String(pl.id || '')) : null;
    return {
      ctl: arc && arc.ctl,
      name: document.querySelector('.mviz__tag-name')?.textContent.trim() || null,
      num: document.querySelector('.mviz__tag-num')?.textContent.trim() || null,
      qid: document.querySelector('.mviz__tag-photo')?.dataset.qid || null,
      expected: pl ? { name: pl.short, num: pl.num != null ? String(pl.num) : null, qid: mq ? mq[0] : (pl.qid || null) } : null,
    };
  });
  check(hudCh.expected && hudCh.name === hudCh.expected.name && hudCh.num === hudCh.expected.num && hudCh.qid === hudCh.expected.qid,
    `la placa no siguió el cambio manual de jugador: ${JSON.stringify(hudCh)}`);
  let back = null, backWhy = null, lastCh = null;
  for (let i = 0; i < 42 && !back; i++) {
    await page.waitForTimeout(250);
    let a = await arcState();
    lastCh = a;
    /* Una falta/saque que nace durante la medición congela la escena y el
       anillo del ejecutante. Es continuidad reglamentaria, no pérdida de
       auto-selección: dejamos que se resuelva por la vía viva y seguimos
       midiendo al volver el balón jugable. */
    if (a && (a.setpiece || a.penalty || a.foul || a.poss === 'dead')) {
      await recover();
      a = await arcState();
      lastCh = a;
      continue;
    }
    if (!(a && !a.manualCtl && a.stats)) continue;
    /* En un partido con entradas reales la posesión puede cambiar antes
       de que caduque la memoria: si el jugador elegido a mano ya es el
       útil, no debe existir un cambio extra solo para contentar al
       contador. Lo exigido es que la memoria se apague y el anillo quede
       en el portador/cazador correcto; cuando la auto-selección sí tiene
       que moverse, el incremento lo firma. */
    const useful = (a.poss === 'u' && a.ctl === a.holder)
      || (a.poss === 'r' && a.holderXY && a.ctlXY && Math.hypot(a.ctlXY[0] - a.holderXY[0], a.ctlXY[1] - a.holderXY[1]) < 8)
      || (a.poss === 'free' && a.ctlXY && Math.hypot(a.ctlXY[0] - a.ball[0], a.ctlXY[1] - a.ball[1]) < 8);
    if (a.stats.autoSel > autoSel0) { back = a; backWhy = 'sel'; }
    else if (useful) { back = a; backWhy = 'util'; }
  }
  check(back, `la auto-selección no retomó el control tras la memoria manual: ${JSON.stringify(lastCh)}`);
  console.log('  pi4 cambio: anillo', ctl0, '→', ch1 && ch1.ctl, '→ auto', back && back.ctl, 'sel#' + (back && back.stats.autoSel), backWhy || '');
}

/* PI-5: la sustitución del PROPIO controlado es el caso duro — el punto
   hereda al entrante y la placa no puede quedarse fantasma con el saliente.
   Se hace por la vía real (Cambios en pausa) y después se reanuda. */
let preSub = await recover();
for (let i = 0; i < 12 && !(preSub && preSub.poss === 'u' && preSub.ctl === preSub.holder); i++) {
  await page.waitForTimeout(200);
  preSub = await recover();
}
check(preSub && preSub.poss === 'u' && preSub.ctl === preSub.holder,
  `sin control del portador para probar la sustitución de la placa: ${JSON.stringify(preSub)}`);
let pi6Sub = null;
if (preSub && preSub.ctl != null) {
  const subPick = await page.evaluate(() => {
    const L = PCF.league;
    const arc = PCF.matchviz.active() && PCF.matchviz.active().state().arcade;
    const i = L.state.xi.findIndex(id => String(id) === String(arc && arc.ctl));
    const bench = L.liveBench();
    return i >= 0 && bench.length ? { i, outId: L.state.xi[i], inId: bench[0].id, inName: bench[0].short } : null;
  });
  check(subPick, 'no hay banquillo para sustituir al jugador controlado');
  if (subPick) {
    /* Experimento controlado de PI-6: el entrante conserva su tiro y su
       velocidad, pero baja AG/CA. Si el duelo usa atributos reales, su
       chance cae al suelo y el regate perdido deja de ser una rareza
       estadística del harness. La cirugía es de fixture, no de juego. */
    await page.evaluate(id => {
      const p = PCF.league.player(id);
      if (p) p.params = { ...(p.params || {}), AG: 35, CA: 35, VE: 90, EN: 20 };
    }, subPick.inId);
    pi6Sub = subPick;
    await page.locator('[data-action="viz-changes"]').first().click();
    await page.waitForSelector('.mviz__panel:not([hidden]) [data-action="viz-out"]', { timeout: 5000 });
    await page.locator(`[data-action="viz-out"][data-arg="${subPick.i}"]`).first().click();
    await page.waitForTimeout(120);
    await page.locator(`[data-action="viz-in"][data-arg="${subPick.inId}"]`).first().click();
    await page.waitForTimeout(450);
    const hudSub = await page.evaluate(() => {
      const L = PCF.league;
      const arc = PCF.matchviz.active() && PCF.matchviz.active().state().arcade;
      const pl = arc && arc.ctl != null ? L.player(arc.ctl) : null;
      const qidOf = p => {
        const sid = String(p && p.id || '');
        if (/-[py]\d+$/.test(sid)) return null;
        const mq = /Q\d+/.exec(sid);
        return mq ? mq[0] : (p && p.qid) || null;
      };
      return {
        ctl: arc && arc.ctl,
        name: document.querySelector('.mviz__tag-name')?.textContent.trim() || null,
        num: document.querySelector('.mviz__tag-num')?.textContent.trim() || null,
        qid: document.querySelector('.mviz__tag-photo')?.dataset.qid || null,
        expected: pl ? { name: pl.short, num: pl.num != null ? String(pl.num) : null, qid: qidOf(pl) } : null,
      };
    });
    check(hudSub.ctl === subPick.inId,
      `el control no heredó al entrante tras sustituir al controlado: ${subPick.outId}→${hudSub.ctl} (esperado ${subPick.inId})`);
    check(hudSub.expected && hudSub.name === hudSub.expected.name && hudSub.num === hudSub.expected.num && hudSub.qid === hudSub.expected.qid,
      `la placa quedó fantasma tras la sustitución del controlado: ${JSON.stringify(hudSub)}`);
    console.log('  pi5 sustitución:', subPick.outId, '→', subPick.inId, 'placa', hudSub.num, hudSub.name);
    await page.locator('[data-action="viz-changes"]').first().click();
    await page.waitForTimeout(100);
    const paused = await page.evaluate(() => PCF.matchviz.active().state().paused);
    if (paused) {
      await page.locator('[data-action="viz-pause"]').first().click();
      await page.waitForTimeout(120);
    }
  }
}

/* PI-6, rama de derrota: el entrante del experimento sale con AG/CA
   bajas y VE alta. Encarando presión real debe perder casi siempre; así
   el harness deja de depender del azar para verificar que un regate
   fallido separa el balón y firma su resultado. */
if (pi6Sub) {
  const low0 = await arcState();
  check(low0 && low0.ctl === pi6Sub.inId && low0.attrs && low0.attrs.AG <= 40 && low0.attrs.CA <= 40 && low0.attrs.VE >= 85,
    `el entrante no conservó los atributos reales/cirujanos en el campo: ${JSON.stringify(low0 && { ctl: low0.ctl, attrs: low0.attrs })}`);
  let lowDuel = null;
  for (let t = 0; t < 7 && !lowDuel; t++) {
    let a = await arcState();
    for (let i = 0; i < 14 && !(a && a.poss === 'u' && a.ctl === a.holder && a.ctl === pi6Sub.inId); i++) {
      await page.waitForTimeout(180);
      a = await arcState();
    }
    if (!a || a.poss !== 'u' || a.ctl !== pi6Sub.inId) break;
    let near = null;
    for (let i = 0; i < 18; i++) {
      near = a && a.ai && a.ai.pressXY && a.ai.pressXY.length
        ? a.ai.pressXY.map(p => ({ p, d: Math.hypot(p[0] - a.ctlXY[0], p[1] - a.ctlXY[1]) })).sort((x, y) => x.d - y.d)[0]
        : null;
      if (near && near.d < 4.8) break;
      /* Esperar quieto deja caducar la memoria manual y la auto-selección
         puede regar el experimento antes del duelo. Acercarse al
         presionador es además lo que haría el míster para forzarlo. */
      if (near) await pi7Steer(near.p[0], near.p[1], 115);
      else await page.waitForTimeout(180);
      a = await arcState();
      if (!a || a.poss !== 'u' || a.ctl !== pi6Sub.inId || a.holder !== pi6Sub.inId) break;
    }
    if (!a || a.poss !== 'u' || a.ctl !== pi6Sub.inId || a.holder !== pi6Sub.inId || !near || near.d > 5.1) continue;
    const dx = near.p[0] - a.ctlXY[0], dy = near.p[1] - a.ctlXY[1];
    const dkey = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'ArrowRight' : 'ArrowLeft') : (dy >= 0 ? 'ArrowDown' : 'ArrowUp');
    const before = { won: a.stats.dribbleWon || 0, lost: a.stats.dribbleLost || 0 };
    await page.keyboard.down(dkey);
    await page.keyboard.down('c');
    await page.waitForTimeout(140);
    const b = await arcState();
    await page.keyboard.up('c');
    await page.keyboard.up(dkey);
    if (b && b.lastDribble && b.lastDribble.result === 'lost' && (b.stats.dribbleLost || 0) > before.lost) lowDuel = b;
    await page.waitForTimeout(1350);
  }
  check(lowDuel, 'el experimento AG/CA bajo no produjo un regate perdido observado');
  if (lowDuel) {
    const sep = lowDuel.ctlXY && lowDuel.ball ? Math.hypot(lowDuel.ball[0] - lowDuel.ctlXY[0], lowDuel.ball[1] - lowDuel.ctlXY[1]) : 0;
    check(lowDuel.poss !== 'u' || sep > 1.2,
      `la derrota de regate del experimento no separó el balón: ${JSON.stringify({ poss: lowDuel.poss, sep })}`);
    check(lowDuel.lastDribble.skill < 55 && typeof lowDuel.lastDribble.def === 'number' && lowDuel.lastDribble.chance > 0,
      `la derrota no quedó causada por skill/defensa observables: ${JSON.stringify(lowDuel.lastDribble)}`);
    console.log('  pi6 derrota controlada:', JSON.stringify(lowDuel.lastDribble), 'sep', Number(sep.toFixed(2)));
  }
}

/* ataque: conduce con sprint a campo rival y dispara cargado al palo —
   el gol NACE en el campo y entra al motor abierto. Reintenta la
   jugada: el portero también puede ganar (es juego, no guion). */
const goalsFor = () => page.evaluate(() => {
  const lm = PCF.league.liveMatch();
  const a = PCF.matchviz.active() && PCF.matchviz.active().state().arcade;
  return a && lm ? lm[a.side === 'h' ? 'hg' : 'ag'] : null;
});
let gBefore = await goalsFor(), scored = false;
const fwd = (await arcState()).side === 'h' ? 'ArrowRight' : 'ArrowLeft';
for (let t = 0; t < 8 && !scored; t++) {
  await recover();
  /* conduce hasta media distancia del arco */
  await page.keyboard.down('c'); await page.keyboard.down(fwd);
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(300);
    const a = await arcState();
    if (!a || a.poss !== 'u') break;
    const gl = a.side === 'h' ? 99 - a.ball[0] : a.ball[0];
    if (gl < 26) break;
  }
  await page.keyboard.up('c'); await page.keyboard.up(fwd);
  const a3 = await ensureHolderCtl(await recover());
  console.log('  arcade pre-tiro:', JSON.stringify(a3));
  if (!a3 || a3.poss !== 'u' || a3.ctl !== a3.holder) continue;
  const aimK = a3.ball[1] < 31 ? 'ArrowDown' : 'ArrowUp';   // palo lejano al portero
  await page.keyboard.down(aimK);
  await page.keyboard.down('x');
  await page.waitForTimeout(650);
  await page.keyboard.up('x');
  await page.keyboard.up(aimK);
  for (let i = 0; i < 14 && !scored; i++) {
    await page.waitForTimeout(150);
    const a = await arcState();
    const g = await goalsFor();
    scored = (g != null && gBefore != null && g > gBefore) ||
             !!(a && a.trace && a.trace.some(t2 => t2.s === 'gol'));
  }
  gBefore = await goalsFor();
}
/* el marcador del visor se pinta tras la animación del gol — encuesta. */
if (scored) {
  for (let i = 0; i < 20; i++) {
    const sc = await page.evaluate(() => document.querySelector('#m-score') && document.querySelector('#m-score').textContent.trim());
    if (sc && sc !== '0 - 0') break;
    await page.waitForTimeout(200);
  }
}
const after = await page.evaluate(() => ({
  score: document.querySelector('#m-score') && document.querySelector('#m-score').textContent.trim(),
  lm: PCF.league.liveMatch() ? { hg: PCF.league.liveMatch().hg, ag: PCF.league.liveMatch().ag } : null,
  arc: PCF.matchviz.active() && PCF.matchviz.active().state().arcade,
}));
console.log('  arcade post-tiro:', JSON.stringify(after));
check(scored, `ocho intentos de tiro sin gol: ${JSON.stringify(after)}`);
check(after.lm && (after.lm.hg + after.lm.ag) >= 1,
  `el gol jugado no entró al motor abierto: ${JSON.stringify(after)}`);
check(after.score !== '0 - 0', `el marcador no se movió tras el gol jugado: ${after.score}`);

/* la pausa por tecla también manda en el interactivo */
await page.keyboard.press('p');
await page.waitForTimeout(350);
check(await page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state().paused) === true,
  'la tecla de pausa no pausó el interactivo');
await page.keyboard.press('p');
await page.waitForTimeout(350);
check(await page.evaluate(() => PCF.matchviz.active() && PCF.matchviz.active().state().paused) === false,
  'la tecla de pausa no reanudó el interactivo');

/* ---------- 9b. PI-3 — física, IA rival y empleados (F-41) ---------- */
const st0 = await arcState();
check(st0 && st0.stats && typeof st0.fit === 'number' && st0.fit >= 0.5 && st0.fit <= 1,
  `la capa no expone stats/fit: ${JSON.stringify(st0 && { stats: st0.stats, fit: st0.fit })}`);
check(st0.stats.poss == null || (st0.stats.poss >= 0 && st0.stats.poss <= 1),
  `posesión arcade fuera de rango: ${st0.stats.poss}`);
check(st0.ai && typeof st0.ai.pressers === 'number' && typeof st0.ai.chasers === 'number',
  `banderas de IA ausentes: ${JSON.stringify(st0.ai)}`);
/* fatiga del preparador físico: la curva aiMulAt es observable — sin
   resistencia investigada los compañeros IA pierden ritmo al final. */
const mul = await page.evaluate(() => {
  const a = PCF.matchviz.active().state().arcade;
  return { hi: a.aiMulAt(15), lo: a.aiMulAt(88), fit: a.fit };
});
check(mul.hi >= 0.99 && mul.lo <= mul.hi + 1e-9 && mul.lo >= 0.55,
  `curva de fatiga incoherente: ${JSON.stringify(mul)}`);
if (mul.fit > 0.55) check(mul.lo < 0.95, `sin preparador el tramo final no pesa: ${JSON.stringify(mul)}`);
else check(Math.abs(mul.lo - 1) < 1e-9, `con la especie madura los compañeros no deberían resentirse: ${JSON.stringify(mul)}`);
console.log('  pi3 fatiga:', JSON.stringify(mul));

/* Conducción que toma la línea: impulso sostenido en una dirección —
   si el rival roba se recupera y se sigue, hasta que el balón sale.
   `stat` es la clave del marcador de sucesos: el contador monótono
   distingue el saque NUEVO de la traza residual de jugadas viejas. */
const driveOut = async (keyName, stat, maxIt) => {
  const s0 = await arcState();
  const n0 = s0 && s0.stats ? (s0.stats[stat] || 0) : 0;
  await page.keyboard.down('c'); await page.keyboard.down(keyName);
  let hit = null;
  for (let i = 0; i < maxIt && !hit; i++) {
    await page.waitForTimeout(240);
    const a = await arcState();
    if (!a) break;
    if (a.stats && a.stats[stat] > n0) { hit = a; break; }
    if (a.poss === 'r') {
      await page.keyboard.up(keyName); await page.keyboard.up('c');
      await recover();
      await page.keyboard.down('c'); await page.keyboard.down(keyName);
    } else if (a.poss === 'dead') {
      await page.waitForTimeout(400);
    }
  }
  await page.keyboard.up(keyName); await page.keyboard.up('c');
  return hit;
};

/* ---------- PI-11 — escena y resolución de balón parado ----------
   Los saques nacen dentro del mismo partido: aquí no se monta una segunda
   corrida. La escena tiene que congelar la posesión, presentar banner/carta
   y terminar en vuelo real con receptor/corte, no en posesión instantánea. */
/* LATERAL: conducir el balón por la banda lo saca — el saque lo pone
   el rival (último toque nuestro). */
await recover();
const lat = await driveOut('ArrowDown', 'lateral', 60);
check(lat, 'conducir por la banda no sacó el lateral');
check(lat && lat.restart && lat.restart.k === 'lateral' && lat.restart.side === 'r',
  `el lateral no lo reanudó el rival: ${JSON.stringify(lat && lat.restart)}`);
console.log('  pi3 lateral:', JSON.stringify(lat && { restart: lat.restart, ball: lat.ball }));
const pi11Lat = lat ? await resolveSetpiece(lat, 'lateral', 'r', 'lateral rival') : null;

/* CÓRNER: conducir por encima de la propia línea de fondo regala el
   córner al rival — la regla del último toque. */
await recover();
const back = (await arcState()).side === 'h' ? 'ArrowLeft' : 'ArrowRight';
const cor = await driveOut(back, 'corner', 80);
check(cor, 'conducir por la línea propia no regaló el córner');
check(cor && cor.restart && cor.restart.k === 'corner' && cor.restart.side === 'r',
  `el córner no lo sacó el rival: ${JSON.stringify(cor && cor.restart)}`);
console.log('  pi3 córner:', JSON.stringify(cor && { restart: cor.restart, ball: cor.ball }));
const pi11CorR = cor ? await resolveSetpiece(cor, 'corner', 'r', 'córner rival') : null;

/* DOBLE CAZA: con el rival poseyendo en nuestro campo (el córner lo
   acaba de dejar ahí) la IA suma un segundo defensor a la presión. Si el
   centro fue interceptado, no se decreta la pérdida: el portador encara a
   pie el presionante más cercano y la entrada/limpio la decide el motor.
   Esa continuidad es necesaria porque un corte del usuario es un resultado
   legítimo del córner; esperar pasivamente un robo convertía esta medición
   heredada en lotería según quién recogiera el rechace. */
let two = null;
for (let i = 0; i < 58 && !two; i++) {
  await releaseLateInjuryPause();
  const a = await arcState();
  if (a && a.poss === 'r' && a.ai && a.ai.chasers === 2) { two = a; break; }
  if (a && a.poss === 'u' && a.ctlXY && a.ball) {
    if (a.ctl !== a.holder) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(90);
      continue;
    }
    const pr = (a.ai && a.ai.pressXY || [])
      .map(pt => ({ pt, d: Math.hypot(pt[0] - a.ctlXY[0], pt[1] - a.ctlXY[1]) }))
      .sort((x, y) => x.d - y.d)[0];
    if (pr) await pi10Steer(pr.pt[0], pr.pt[1], 105);
    else await page.waitForTimeout(115);
  } else await page.waitForTimeout(145);
}
check(two, `el rival en nuestro campo no atrajo la doble caza`);

const stEnd = await arcState();
console.log('  pi3 stats:', JSON.stringify(stEnd && stEnd.stats));
check(stEnd && stEnd.stats.lateral >= 1 && stEnd.stats.corner >= 1,
  `los saques forzados de la primera corrida no quedaron contados: ${JSON.stringify(stEnd && stEnd.stats)}`);

/* pitido final: el partido compromete y el gol jugado queda en la crónica */
await page.evaluate(() => {
  const c = PCF.matchviz.active();
  if (c) {
    c.setSpeed(4);
    for (let i = 0; i < 90 && !c.state().finished; i++) {
      if (c.state().halftime) c.resumeHalf();
      else c.jumpNext();
    }
  }
});
await page.waitForTimeout(900);
const end = await page.evaluate(() => ({
  live: !!PCF.league.liveMatch(),
  m: PCF.league.state.lastMatch
    ? { hg: PCF.league.state.lastMatch.hg, ag: PCF.league.state.lastMatch.ag, comp: PCF.league.state.lastMatch.comp,
        userGoal: PCF.league.state.lastMatch.events.some(e => e.type === 'goal' && e.user),
        userFoul: PCF.league.state.lastMatch.events.some(e => e.key && e.key.indexOf('Falta de') === 0),
        cards: PCF.league.state.lastMatch.events.filter(e => e.type === 'card' || e.type === 'red').length }
    : null,
}));
check(end.m && !end.live, `el interactivo no comprometió el partido: ${JSON.stringify(end)}`);
check(end.m && end.m.userGoal, `el gol jugado no quedó en la crónica oficial: ${JSON.stringify(end.m)}`);
check(end.m && end.m.userFoul, `la falta jugada no quedó en la crónica oficial comprometida: ${JSON.stringify(end.m)}`);
console.log('  final:', JSON.stringify(end.m));

/* ---------- 10. PI-3 — integración en carrera (spec regla 3) ----------
   El resultado JUGADO alimenta la temporada como uno simulado:
   clasificación, estadísticas, moral, prensa — y sobrevive al save. */
const integ = await page.evaluate(({ cardPid, redPid }) => {
  const L = PCF.league, S = L.state, lm = S.lastMatch, U = PCF.DATA.userTeam;
  const played = lm ? S.played[lm.i] : null;
  const ms = lm ? (S.matchStats || {})[lm.i] : null;
  const row = L.standings().find(r => r.team && r.team.id === U) || null;
  const scorerEv = lm ? lm.events.find(e => e.type === 'goal' && e.user && e.pid) : null;
  const scorer = scorerEv ? L.player(scorerEv.pid) : null;
  /* El Pichichi corta a top-10: la fuente honesta del gol del goleador
     es la anotación de carrera en S.pstats (nota por evento, nunca
     sorteo). */
  const pst = scorer ? (S.pstats || {})[U + '|' + scorer.short] : null;
  return {
    played: played ? { same: played.h === lm.h && played.a === lm.a && played.hg === lm.hg && played.ag === lm.ag } : null,
    row: row ? { pj: row.pj, pts: row.pts } : null,
    statsRows: ms && ms.rows ? Object.keys(ms.rows).length : 0,
    scorerG: scorer && ms && ms.rows && ms.rows[scorer.id] ? ms.rows[scorer.id].g : null,
    cardTa: cardPid && ms && ms.rows && ms.rows[cardPid] ? ms.rows[cardPid].ta : null,
    redExp: redPid && ms && ms.rows && ms.rows[redPid] ? ms.rows[redPid].exp : null,
    redMj: redPid && ms && ms.rows && ms.rows[redPid] ? ms.rows[redPid].mj : null,
    redSuspended: redPid && L.player(redPid) ? L.player(redPid).suspended || 0 : null,
    redOfficial: redPid && lm ? lm.events.some(e => e.type === 'red' && String(e.pid) === String(redPid)) : null,
    pichG: pst ? pst.g : 0,
    news: !!(S.news && S.news.length && S.news[0].key),
    xiMoral: Object.fromEntries(S.xi.map(id => [id, (L.player(id) || {}).moral || 0])),
  };
}, { cardPid: pi7CardPid, redPid: pi8RedPid });
check(integ.played && integ.played.same, `el resultado jugado no quedó como oficial: ${JSON.stringify(integ.played)}`);
check(integ.row && integ.row.pj >= 1, `la clasificación no contó el partido jugado: ${JSON.stringify(integ.row)}`);
check(integ.statsRows >= 11, `matchStats sin las filas del once: ${integ.statsRows}`);
check(integ.scorerG >= 1, `el goleador del gol jugado no tiene su gol en matchStats: ${integ.scorerG}`);
check(integ.pichG >= 1, `el gol jugado no entró en el Pichichi: ${integ.pichG}`);
if (pi7CardPid) check(integ.cardTa >= 1, `la amarilla nacida jugando no quedó en matchStats: ${JSON.stringify({ pid: pi7CardPid, cardTa: integ.cardTa })}`);
if (pi8RedPid) {
  check(integ.redOfficial === true, `la roja jugada no quedó en la crónica oficial: ${JSON.stringify({ redPid: pi8RedPid, redOfficial: integ.redOfficial })}`);
  check(integ.redExp >= 1, `la expulsión no quedó en matchStats: ${JSON.stringify({ redPid: pi8RedPid, redExp: integ.redExp })}`);
  check(integ.redMj != null && integ.redMj < 90, `el expulsado no perdió minutos oficiales: ${integ.redMj}`);
  check(integ.redSuspended >= 1, `la expulsión no dejó sanción oficial: ${integ.redSuspended}`);
}
check(integ.news, 'sin noticia de la jornada tras el partido jugado');
check(Object.keys(preMatch.moral).some(id =>
  integ.xiMoral[id] != null && Math.abs(integ.xiMoral[id] - preMatch.moral[id]) > 0.01),
  'la moral del once no se movió tras el partido jugado');
console.log('  pi3 integración:', JSON.stringify({ row: integ.row, statsRows: integ.statsRows, scorerG: integ.scorerG, pichG: integ.pichG, cardTa: integ.cardTa }));

/* PI-10, persistencia oficial: el parte comprometido es el mismo que
   nació en el campo y la lotería genérica no lo duplicó al cerrar. */
if (pi10Victim && pi10User) {
  const injEnd = await page.evaluate(({ pid, type, weeks, inId }) => {
    const L = PCF.league, p = L.player(pid), lm = L.state.lastMatch;
    const evs = lm ? lm.events.filter(e => String(e.pid) === String(pid) && e.key && e.key.indexOf('se retira lesionado') >= 0) : [];
    const subs = lm ? lm.events.filter(e => e.type === 'sub' || (e.key && (e.key.indexOf('Cambio') >= 0 || e.key.indexOf('sustitu') >= 0))) : [];
    return {
      injured: p ? p.injured || 0 : null, injury: p ? p.injury || null : null,
      evs: evs.map(e => ({ min: e.min, key: e.key, params: e.params })),
      outOfXi: !L.state.xi.some(id => String(id) === String(pid)),
      inXi: inId ? L.state.xi.some(id => String(id) === String(inId)) : null,
      subEvents: subs.length,
      injurySub: inId && lm ? lm.events.some(e => e.type === 'sub' && String(e.pid) === String(inId) && String(e.pidOut) === String(pid)) : null,
      news: (L.state.news || []).filter(n => n.cat === 'Enfermería' && n.key && n.key.indexOf('se retira lesionado') >= 0).length,
    };
  }, { pid: pi10Victim, type: pi10User.type, weeks: pi10User.weeks, inId: pi10Sub && pi10Sub.inId });
  check(injEnd.injured === pi10User.weeks && injEnd.injury && injEnd.injury.type === pi10User.type,
    `el parte comprometido no persistió en enfermería: ${JSON.stringify({ injEnd, type: pi10User.type, weeks: pi10User.weeks })}`);
  check(injEnd.evs.length === 1,
    `la crónica comprometida duplicó o perdió el parte de la entrada: ${JSON.stringify(injEnd.evs)}`);
  /* PI-5 puede gastar después otro cambio real sobre ese mismo entrante.
     Lo que debe persistir aquí es el evento oficial de la sustitución de
     la lesión; exigir que siga en el once al minuto 90 mediría la cascada
     posterior, no esta vía. */
  check(injEnd.outOfXi === true && injEnd.injurySub === true,
    `la sustitución de la lesión no persistió en la crónica oficial: ${JSON.stringify(injEnd)}`);
  check(injEnd.news >= 1, 'la noticia de enfermería no sobrevivió al compromiso del partido');
  console.log('  pi10 persistencia:', JSON.stringify(injEnd));
}
const pers = await page.evaluate(() => {
  const L = PCF.league;
  const h0 = L.state.lastMatch ? L.state.lastMatch.hg : null;
  L.save(); const ok = L.load();
  return { ok, hg: L.state.lastMatch ? L.state.lastMatch.hg : null, h0 };
});
check(pers.ok === true && pers.hg === pers.h0, `el resultado jugado no persistió: ${JSON.stringify(pers)}`);

/* PI-12 en corrida limpia: no contamina la cascada destructiva compartida
   y aun así verifica el saque en el harness propio del interactivo. */
await runPi12Scenario();

/* PI-14 en otra corrida limpia: la parada del 45' se mide sin que la
   cascada destructiva tenga que pagar medio partido de reloj lento. */
await runPi14Scenario();

console.log('\n=== RESUMEN ===');
console.log('errores consola:', errors.length);
if (errors.length) errors.slice(0, 8).forEach(e => console.log('  -', e));
console.log('fails:', fails.length);
if (fails.length) fails.forEach(f => console.log('  FAIL:', f));
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
