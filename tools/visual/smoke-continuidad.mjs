/* smoke-continuidad.mjs — e2e del SLICE 6 de ENTRE-TEMPORADAS:
   continuidad de empleados y táctica entre temporadas.
   · control negativo en carrera nueva: sin continuity en el payload y
     con noticia de presentación de la estructura;
   · discriminador qidOf exacto (posicionales '-pN'/'-yN' no son qid de
     jugador — el bug latente cazado en el inventario);
   · cirugía determinista antes del cierre: contrato a 1 año (renovación),
     jubilación exacta (vacante + noticia), aviso a 2 años, táctica
     completa custom en formato PRO (presión raíz/formación/tiradores/
     flechas/línea de presión/carriles/rol elegido — trasplante 3c paso 4:
     el modelo viejo murió), once custom y una baja quirúrgica de la
     plantilla para la reparación de huecos (el mismo camino que una
     retirada);
   · transición y auditoría en T+1: mismos empleados +1 año con atributos
     intactos, vacante honesta, renovación a 2-3 con noticias en el
     diario, táctica pro bit a bit (flechas/línea/carriles — y los campos
     del modelo viejo NO renacen), tiradores y roles remapeados por clave
     estable, once conservado salvo el hueco reparado, sin noticia de
     presentación;
   · segunda transición: la continuidad NO es de un solo uso — todo vuelve
     a cruzar y el mundo sigue jugable. */
import { chromium } from 'playwright-core';

const URL = process.argv[2] || 'http://127.0.0.1:5194/';
const errors = [];
const fails = [];
const oks = [];
const ok = m => { oks.push(m); console.log('  PASS', m); };
const fail = m => { fails.push(m); console.log('  FAIL', m); };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1200);

/* arranque de carrera real: La Liga 2000/01, Real Madrid */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(600);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(1500);
const ypanel = page.locator('[data-ts="ypanel"]');
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
await page.locator('.ts-club').first().waitFor({ timeout: 20000 });
await page.locator('.ts-club', { hasText: /madrid/i }).first().click();
await page.waitForTimeout(300);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(4000);

/* ---- discriminador qidOf: el bug latente del inventario ---- */
const qidCases = await page.evaluate(() => {
  const q = PCF.evolution.pack.qidOf;
  return {
    puro: q('Q12345'), fichaje: q('ft-Q12345'), perla: q('yQ12345'),
    posSquad: q('Q8682-p7'), posYouth: q('yQ8682-y3'), sinQid: q('ft-pro7')
  };
});
if (qidCases.puro === 'Q12345' && qidCases.fichaje === 'Q12345' && qidCases.perla === 'Q12345') {
  ok('qidOf extrae el qid de las formas con qid de jugador');
} else fail('qidOf rompe formas legitimas: ' + JSON.stringify(qidCases));
if (qidCases.posSquad === null && qidCases.posYouth === null && qidCases.sinQid === null) {
  ok('qidOf rechaza los posicionales sinteticos (el qid del club no es del jugador)');
} else fail('qidOf sigue leyendo el qid del club en posicionales: ' + JSON.stringify(qidCases));

/* ---- control negativo: carrera nueva sin continuity ---- */
const t1info = await page.evaluate(() => {
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  const L = PCF.league;
  return {
    hasContinuity: !!(payload && payload.continuity),
    presentacion: L.state.news.some(n => (n.key || '').indexOf('estructura deportiva') >= 0),
    staffRoles: Object.keys(L.state.staff2 || {}),
    formation: L.state.formation
  };
});
if (!t1info.hasContinuity) ok('carrera nueva: el payload NO trae continuity (no se inventa pasado)');
else fail('el payload de carrera nueva no deberia tener continuity');
if (t1info.presentacion) ok('carrera nueva: noticia de presentacion de la estructura presente');
else fail('falta la noticia de presentacion en la carrera nueva');
if (t1info.staffRoles.length >= 8) ok('staff inicial regenerado: ' + t1info.staffRoles.length + ' roles');
else fail('staff inicial pobre: ' + t1info.staffRoles.length);

/* ---- simular la temporada completa ---- */
const played = await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
  return { over: L.over };
});
if (!played.over) done('la temporada no llego a su fin');
ok('temporada T1 simulada completa');

/* ---- cirugía determinista antes del cierre ---- */
const prep = await page.evaluate(() => {
  const L = PCF.league;
  const S = L.state;
  /* empleados: contrato a 1 (renovación), jubilación exacta (vacante),
     aviso a 2 años — tres roles distintos */
  const medico = S.staff2.medico, ojeador = S.staff2.ojeador, preparador = S.staff2.preparador;
  if (medico) medico.contractYears = 1;
  if (ojeador) ojeador.retireAt = ojeador.age + 1;   // tras el +1 del verano: yearsLeft 0 -> se jubila
  if (preparador) preparador.retireAt = preparador.age + 3; // tras el +1: yearsLeft 2 -> aviso
  /* táctica custom completa en formato PRO — el único modelo vivo desde
     el paso 4: presión raíz (canal de tarjetas/desgaste), formación y el
     dibujo rico del slot A con valores reconocibles, más un toque del
     plan B para verificar que los no activos también cruzan */
  const forms = Object.keys(PCF.DATA.formations || {});
  const otra = forms.find(f => f !== S.formation) || S.formation;
  S.formation = otra;
  S.tactics.pressure = 4;
  const pro = S.tactics.pro;
  if (!pro || !pro.slots) return { broken: 'no existe tactics.pro en la carrera migrada' };
  pro.slots[0].pressureLineX = 0.66;
  pro.slots[0].attackLanes = [false, true, true];
  pro.slots[0].arrows = [
    { slot: 4, type: 'arrow_run', toX: 0.62, toY: 0.3 },
    { slot: 7, type: 'arrow_cut', toX: 0.55, toY: 0.28 },
    { slot: 2, type: 'arrow_back', toX: 0.18, toY: 0.52 },
    { slot: 3, type: 'arrow_mark', opp: 7 }
  ];
  pro.slots[1].pressureLineX = 0.3;
  /* tiradores: los tres jugadores de campo más jóvenes (no se retiran) */
  const jovenes = S.squad.filter(p => p.pos !== 'POR').sort((a, b) => a.age - b.age).slice(0, 3);
  S.tactics.takers.pen = jovenes.map(p => p.id);
  /* rol elegido por el míster para el más joven: distinto del inferido,
     marca reconocible para el remapeo por clave estable del verano */
  const j0 = jovenes[0];
  const slJ = (PCF.DATA.formations[S.formation] || [])[S.xi.indexOf(j0.id)] || null;
  const inferido = L.inferRole(j0, slJ);
  const catalogo = ['TOD', 'ORG', 'PIV', 'CAZ', 'OBJ', 'CAR', 'SAL', 'MAR', 'ENG', 'EXA', 'EXI', 'F9', 'LIB'];
  const rolElegido = catalogo.find(r => r !== inferido) || 'TOD';
  pro.roles[j0.id] = rolElegido;
  /* once custom: intercambiar dos slots como marca reconocible */
  const xi0 = S.xi.slice();
  const tmp = xi0[1]; xi0[1] = xi0[2]; xi0[2] = tmp;
  S.xi = xi0;
  /* baja quirúrgica: un jugador del once sale de la plantilla — el hueco
     del remapeo es el mismo camino que una retirada del verano. Nunca un
     tirador designado: la lista de penaltis debe cruzar entera. */
  const penIds = new Set(S.tactics.takers.pen);
  let victimIdx = -1, victimId = null;
  for (let i = 4; i < S.xi.length; i++) {
    if (S.xi[i] && !penIds.has(S.xi[i])) { victimIdx = i; victimId = S.xi[i]; break; }
  }
  const victim = S.squad.find(p => p.id === victimId);
  S.squad = S.squad.filter(p => p.id !== victimId);
  return {
    xiSlotMark: { a: 1, b: 2 },
    proRole: { name: j0.name, role: rolElegido, oldId: j0.id },
    victim: victim ? { id: victim.id, name: victim.name, pos: victim.pos, slot: victimIdx } : null,
    penNames: jovenes.map(p => p.name),
    formation: otra,
    xiNames: S.xi.map((id, i) => {
      const todos = S.squad.concat(victim ? [victim] : []);
      const p = todos.find(q => q.id === id);
      return { slot: i, id, name: p ? p.name : null };
    }),
    staff: Object.fromEntries(Object.entries(S.staff2).map(([r, e]) => [r, e ? {
      name: e.name, age: e.age, level: e.level, salary: e.salary,
      contractYears: e.contractYears, retireAt: e.retireAt,
      attrs: JSON.parse(JSON.stringify(e.attrs)), univ: JSON.parse(JSON.stringify(e.univ)),
      courses: (e.courses || []).length
    } : null])),
    tactics: JSON.parse(JSON.stringify(S.tactics))
  };
});
if (prep.broken) done('cirugia rota: ' + prep.broken);
if (prep.victim) ok('cirugia lista: baja de ' + prep.victim.name + ' (slot ' + prep.victim.slot + '), formacion ' + prep.formation);
else done('no se pudo preparar la baja quirurgica');

/* ---- transición — la página recarga sola ---- */
/* una pantalla auto-abierta (pretemporada del arranque, cese, futuro…)
   tapa el escritorio y el data-open no se alcanza: capas cerradas antes */
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}
await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
await page.waitForTimeout(600);
await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
await page.waitForTimeout(800);
/* la directiva pregunta por el banquillo antes de viajar (F-13): con la
   mesa sin decidir, next-season solo abre la pantalla del futuro — se
   firma la renovación por la vía API, misma decisión que el usuario */
await page.evaluate(async () => {
  const L = PCF.league;
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
  if (L.boardPending && L.boardPending()) {
    const of = await L.boardOffersLoad();
    const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
    if (renov) L.boardSign(renov.id);
  }
});
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(5000);

/* ---- auditoría de T+1 ---- */
const t2 = await page.evaluate(() => {
  if (!window.PCF || !PCF.league) return null;
  const L = PCF.league;
  const payload = JSON.parse(localStorage.getItem('pcf7-boot') || 'null');
  return {
    season: PCF.DATA.season,
    staff2: JSON.parse(JSON.stringify(L.state.staff2 || {})),
    tactics: JSON.parse(JSON.stringify(L.state.tactics)),
    formation: L.state.formation,
    xi: L.state.xi.map(id => { const p = L.state.squad.find(q => q.id === id); return { id, name: p ? p.name : null }; }),
    squadNames: L.state.squad.map(p => p.name),
    news: L.state.news.map(n => n.key + '|' + JSON.stringify(n.params || {})),
    payloadHasContinuity: !!(payload && payload.continuity),
    presentacion: L.state.news.some(n => (n.key || '').indexOf('estructura deportiva') >= 0)
  };
});
if (!t2) done('la T+1 no arranco tras la recarga');
if (t2.season === '2001/2002') ok('la temporada nueva es 2001/2002'); else fail('season incorrecta: ' + t2.season);
if (t2.payloadHasContinuity) ok('el payload de T+1 lleva continuity'); else fail('el payload de T+1 no tiene continuity');

/* empleados: mismas personas, +1 año, atributos intactos */
const rolesT1 = Object.keys(prep.staff);
const rolesT2 = Object.keys(t2.staff2);
if (rolesT2.indexOf('ojeador') < 0) ok('el ojeador jubilado deja la vacante (no esta en staff2)');
else fail('el ojeador deberia haberse jubilado y sigue en staff2');
let ageOk = 0, ageBad = [], attrsBad = [], namesBad = [];
rolesT1.forEach(r => {
  if (r === 'ojeador') return;
  const a = prep.staff[r], b = t2.staff2[r];
  if (!a || !b) { ageBad.push(r + ' falta'); return; }
  if (a.name !== b.name) { namesBad.push(r + ': ' + a.name + ' -> ' + b.name); return; }
  if (b.age === a.age + 1) ageOk++; else ageBad.push(r + ': ' + a.age + '->' + b.age);
  if (JSON.stringify(a.attrs) !== JSON.stringify(b.attrs)) attrsBad.push(r);
});
if (!ageBad.length && !namesBad.length) ok('los empleados son las MISMAS personas y envejecen +1 exacto (' + ageOk + ')');
else fail('continuidad de empleados rota: ' + ageBad.concat(namesBad).slice(0, 4).join(' | '));
if (!attrsBad.length) ok('los atributos de los empleados cruzan intactos (sin entrenamiento de verano)');
else fail('atributos mutados en el verano: ' + attrsBad.join(','));

/* contratos: el médico renueva a 2-3 (estaba a 1); el resto decrece -1 o renueva */
const medT1 = prep.staff.medico, medT2 = t2.staff2.medico;
if (medT2 && medT2.contractYears >= 2 && medT2.contractYears <= 3) ok('renovacion automatica del contrato expirado: medico a ' + medT2.contractYears + ' años');
else fail('la renovacion del medico no es 2-3: ' + (medT2 && medT2.contractYears));
let contractBad = [];
rolesT1.forEach(r => {
  if (r === 'ojeador' || r === 'medico') return;
  const a = prep.staff[r], b = t2.staff2[r];
  if (!a || !b) return;
  const esperado = Math.max(0, a.contractYears - 1);
  /* a 0 renueva a 2-3: ambas lecturas son honestas */
  if (b.contractYears === esperado) return;
  if (esperado === 0 && b.contractYears >= 2 && b.contractYears <= 3) return;
  contractBad.push(r + ': ' + a.contractYears + '->' + b.contractYears);
});
if (!contractBad.length) ok('los contratos decrecen -1 en el verano (o renuevan al expirar)');
else fail('contratos inconsistentes: ' + contractBad.slice(0, 3).join(' | '));

/* noticias del verano del banquillo */
const newsAll = t2.news.join('\n');
if (/se retira del fútbol y deja vacante/.test(newsAll) && newsAll.indexOf(prep.staff.ojeador.name) >= 0) {
  ok('noticia de jubilacion del ojeador en el diario');
} else fail('falta la noticia de jubilacion del ojeador');
if (/tiene previsto jubilarse en/.test(newsAll) && newsAll.indexOf(prep.staff.preparador.name) >= 0) {
  ok('noticia de aviso de jubilacion del preparador en el diario');
} else fail('falta el aviso de jubilacion del preparador');
if (/renueva su contrato con el club/.test(newsAll) && newsAll.indexOf(prep.staff.medico.name) >= 0) {
  ok('noticia de renovacion del medico en el diario');
} else fail('falta la noticia de renovacion del medico');
if (!t2.presentacion) ok('sin noticia de presentacion en la continuacion (la estructura es la tuya)');
else fail('la noticia de presentacion no deberia sonar en T+1');

/* táctica pro bit a bit — los slots cruzan verbatim por serialización;
   los roles NO se comparan en crudo: sus claves se remapean (verificación
   propia abajo). Los campos del modelo viejo no pueden renacer. */
const tc1 = prep.tactics, tc2 = t2.tactics;
let tacBad = [];
if (tc2.pressure !== 4) tacBad.push('pressure ' + tc2.pressure);
if (t2.formation !== prep.formation) tacBad.push('formation ' + t2.formation + ' vs ' + prep.formation);
['advanced', 'plans', 'activePlan', 'style', 'mentality'].forEach(k => {
  if (k in tc2) tacBad.push('campo muerto renacido: ' + k);
});
const p1 = tc1.pro, p2 = tc2.pro;
if (!p2 || p2.v !== 1) tacBad.push('pro inválido en T+1');
else {
  if (JSON.stringify(p2.slots) !== JSON.stringify(p1.slots)) tacBad.push('slots pro divergen');
  if (p2.activeSlot !== p1.activeSlot) tacBad.push('activeSlot ' + p2.activeSlot);
  if (p2.formSig !== p1.formSig) tacBad.push('formSig ' + p2.formSig);
  /* las marcas reconocibles de la cirugía, una a una para el diagnóstico */
  if (p2.slots[0].pressureLineX !== 0.66) tacBad.push('linea A ' + p2.slots[0].pressureLineX);
  if (JSON.stringify(p2.slots[0].attackLanes) !== JSON.stringify([false, true, true])) tacBad.push('carriles A ' + JSON.stringify(p2.slots[0].attackLanes));
  if (!(p2.slots[0].arrows || []).some(a => a.slot === 7 && a.type === 'arrow_cut')) tacBad.push('flecha cut del slot 7');
  if (!(p2.slots[0].arrows || []).some(a => a.slot === 3 && a.type === 'arrow_mark' && a.opp === 7)) tacBad.push('marcaje del slot 3');
  if (p2.slots[1].pressureLineX !== 0.3) tacBad.push('linea B ' + p2.slots[1].pressureLineX);
}
if (!tacBad.length) ok('la tactica pro cruza bit a bit: presion/formacion/flechas/lineas/carriles — sin campos muertos');
else fail('tactica no cruzada: ' + tacBad.slice(0, 5).join(' | '));

/* roles: remapeados por clave estable — la clave vieja muere y el rol
   sigue al jugador bajo su id nuevo del runtime de T+1 */
const rolT2 = await page.evaluate((name) => {
  const pl = PCF.league.state.squad.find(q => q.name === name);
  const roles = (PCF.league.state.tactics.pro && PCF.league.state.tactics.pro.roles) || {};
  return { id: pl && pl.id, role: pl ? (roles[pl.id] || null) : null, keys: Object.keys(roles) };
}, prep.proRole.name);
if (rolT2.id && rolT2.role === prep.proRole.role) {
  ok('el rol elegido cruzo remapeado por clave estable (' + prep.proRole.name + ' -> ' + rolT2.role + ')');
} else fail('rol mal remapeado: ' + JSON.stringify(rolT2) + ' vs ' + JSON.stringify(prep.proRole));
/* si el id runtime cambió en la transición (re-acuñado), la clave vieja
   no puede sobrevivir en el mapa; si el id es estable por qid el remap
   es identidad y la invariante ya la cubre la aserción del jugador */
if (rolT2.id && rolT2.id !== prep.proRole.oldId) {
  if (rolT2.keys.indexOf(prep.proRole.oldId) < 0) ok('la clave vieja del rol no sobrevive al verano (id re-acuñado)');
  else fail('la clave vieja del rol sigue en el mapa: ' + prep.proRole.oldId);
} else ok('el id del jugador de rol es estable por qid — remap identidad verificado en la aserción del jugador');

/* tiradores: remapeados a los ids vivos, mismo orden y mismos nombres */
const penT2 = await page.evaluate(() =>
  (PCF.league.state.tactics.takers.pen || []).map(id => {
    const p = PCF.league.state.squad.find(q => q.id === id);
    return p ? p.name : null;
  })
);
if (JSON.stringify(penT2) === JSON.stringify(prep.penNames)) {
  ok('tiradores de penalti remapeados por clave estable: mismos jugadores en orden (' + penT2.join(', ') + ')');
} else fail('tiradores mal remapeados: ' + JSON.stringify(penT2) + ' vs ' + JSON.stringify(prep.penNames));

/* once: conservado salvo el hueco reparado. Las retiradas naturales del
   verano tambien abren huecos legitimos — lo innegociable es que ningun
   slot pierda a un jugador que SIGUE en la plantilla. */
if (t2.xi.length === prep.xiNames.length && t2.xi.every(x => x.id)) ok('el once de T+1 esta completo (' + t2.xi.length + ' slots)');
else fail('el once de T+1 tiene huecos sin reparar o tamaño incorrecto: ' + JSON.stringify(t2.xi));
let conserved = 0, moved = [], movedAlive = [], retiredInXi = [];
prep.xiNames.forEach((x, i) => {
  if (!x.name) return;
  if (prep.victim && x.id === prep.victim.id) return;
  const now = t2.xi[i];
  if (now && now.name === x.name) { conserved++; return; }
  if (t2.squadNames.indexOf(x.name) >= 0) movedAlive.push('slot ' + i + ': ' + x.name + ' sigue en plantilla pero perdio su slot -> ' + (now && now.name));
  else retiredInXi.push(x.name);
});
if (!movedAlive.length) {
  ok('el once conserva a cada superviviente en su slot (' + conserved + ')' + (retiredInXi.length ? ' — bajas del verano en el once: ' + retiredInXi.join(', ') : ''));
} else fail('slots movidos con el jugador vivo: ' + movedAlive.slice(0, 4).join(' | '));
/* la victima ya no esta; su slot lo ocupa otro jugador vivo */
const victimGone = !t2.xi.some(x => x.name === prep.victim.name) && t2.squadNames.indexOf(prep.victim.name) < 0;
if (victimGone) ok('la baja quirurgica no esta en el once ni en la plantilla (hueco reparado con otro jugador)');
else fail('la victima sigue presente: ' + prep.victim.name);
const holeSlot = t2.xi[prep.victim.slot];
if (holeSlot && holeSlot.name && holeSlot.name !== prep.victim.name) {
  ok('el slot del caido lo ocupa ' + holeSlot.name + ' (reparacion, no reseteo)');
} else fail('el slot del caido no se reparo bien: ' + JSON.stringify(holeSlot));

/* ---- segunda transición: la continuidad no es de un solo uso ---- */
await page.evaluate(() => {
  const L = PCF.league;
  let guard = 400;
  while (!L.over && guard-- > 0) {
      /* indulto del palco (spec directiva): en una simulación sin gestión
         la junta puede cesar al mánager y la temporada se congela — el
         harness mide otra cosa, reseteo del cese y a seguir */
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
      if (!L.playNext()) break;
    }
});
const staffT2foto = Object.fromEntries(Object.entries(t2.staff2).map(([r, e]) => [r, { name: e.name, age: e.age }]));
/* una pantalla auto-abierta (pretemporada del arranque, cese, futuro…)
   tapa el escritorio y el data-open no se alcanza: capas cerradas antes */
for (let ci = 0; ci < 4; ci++) {
  const limpio = await page.evaluate(() => {
    const sc = document.querySelector('#screen'), md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  });
  if (limpio) break;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
}
await page.evaluate(() => { PCF.app && PCF.app.open ? PCF.app.open('partido') : null; });
await page.waitForTimeout(500);
await page.locator('[data-open="partido"], [data-nav="partido"], button:has-text("Partido")').first().click().catch(() => {});
await page.waitForTimeout(700);
/* la directiva pregunta por el banquillo antes de viajar (F-13): con la
   mesa sin decidir, next-season solo abre la pantalla del futuro — se
   firma la renovación por la vía API, misma decisión que el usuario */
await page.evaluate(async () => {
  const L = PCF.league;
      const b = L.board && L.board();
      if (b && b.fired) { b.fired = null; b.ultimatum = null; b.sackWarn = {}; b.confidence = 55; b.prev = 55; b.offTrack = 0; }
  if (L.boardPending && L.boardPending()) {
    const of = await L.boardOffersLoad();
    const renov = (of.list || []).find((o) => o.kind === 'renew') || (of.list || [])[0];
    if (renov) L.boardSign(renov.id);
  }
});
await Promise.all([
  page.waitForLoadState('domcontentloaded'),
  page.locator('[data-action="next-season"]').first().click(),
]).catch(() => {});
await page.waitForTimeout(5000);
const t3 = await page.evaluate(() => {
  if (!window.PCF || !PCF.league) return null;
  const L = PCF.league;
  return {
    season: PCF.DATA.season,
    staff2: Object.fromEntries(Object.entries(L.state.staff2 || {}).map(([r, e]) => [r, e ? { name: e.name, age: e.age } : null])),
    tactics: { pressure: L.state.tactics.pressure,
      arrows: JSON.stringify(L.state.tactics.pro.slots[0].arrows),
      pressLine: L.state.tactics.pro.slots[0].pressureLineX,
      lanes: JSON.stringify(L.state.tactics.pro.slots[0].attackLanes),
      roleKeys: Object.keys(L.state.tactics.pro.roles || {}).length },
    formation: L.state.formation,
    xiComplete: L.state.xi.every(Boolean),
    events: L.EVENTS.length
  };
});
if (!t3) done('la T+2 no arranco');
if (t3.season === '2002/2003') ok('tercera temporada arrancada: ' + t3.season); else fail('season T+2 incorrecta: ' + t3.season);
let reAge = 0, reBad = [];
Object.keys(staffT2foto).forEach(r => {
  const a = staffT2foto[r], b = t3.staff2[r];
  if (!b) { reBad.push(r + ' falta (jubilacion inesperada?)'); return; }
  if (a.name !== b.name) { reBad.push(r + ' cambio de persona'); return; }
  if (b.age === a.age + 1) reAge++; else reBad.push(r + ': ' + a.age + '->' + b.age);
});
/* puede haber jubilaciones naturales en el segundo verano: se acepta la
   falta si la persona ya cumplio su ciclo — lo innegociable es que nadie
   se regenere (mismo nombre) ni deje de envejecer */
const regenerados = reBad.filter(x => x.indexOf('cambio') >= 0 || x.indexOf('->') >= 0);
if (!regenerados.length) ok('segunda transicion: la continuidad sigue viva — mismas personas +1 año (' + reAge + ')');
else fail('la continuidad muere en la segunda transicion: ' + regenerados.slice(0, 3).join(' | '));
if (t3.tactics.pressure === 4 && t3.formation === prep.formation
    && t3.tactics.pressLine === 0.66
    && t3.tactics.arrows === JSON.stringify(prep.tactics.pro.slots[0].arrows)
    && t3.tactics.roleKeys >= 1) {
  ok('la tactica sigue siendo la tuya en T+2 (presion/formacion/flechas/linea/rol)');
} else fail('la tactica no sobrevive a la segunda transicion: ' + JSON.stringify(t3.tactics));
if (t3.xiComplete) ok('el once de T+2 completo'); else fail('once de T+2 con huecos');
if (t3.events > 30) ok('calendario de T+2 jugable: ' + t3.events + ' eventos'); else fail('calendario T+2 pobre');

done();

function done(msg) {
  if (msg) fail(msg);
  console.log('\n== RESULTADO ==');
  console.log('PASS:', oks.length, 'FAIL:', fails.length, 'ERRORES JS:', errors.length);
  fails.forEach(f => console.log('  FAIL:', f));
  errors.slice(0, 6).forEach(e => console.log('  JS:', e));
  browser.close();
  process.exit(fails.length || errors.length ? 1 : 0);
}
