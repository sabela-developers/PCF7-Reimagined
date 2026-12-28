/* Verificación end-to-end de EMPLEADOS F3.1 — primera hornada de profesiones
   nuevas (2026-12-10): bolsa de empleo por departamento (porteros, analista
   táctico, coordinador de inferiores y entrenador juvenil como puestos sin
   crear con mercado de 3 candidatos), contratación con coste real y sus fx
   medibles en partida:
     · porteros — los porteros entrenan más rápido (ratio exacto en trainWeek);
     · coord_inferiores — los menores de 21 entrenan más rápido (suma al
       filial_evolucion del director de cantera);
     · entrenador_juvenil — las perlas debutan más formadas (+3 de media con
       formador de élite, determinista por id);
     · analista — la valoración del rival es estimación con niebla que cierran
       debilidades_rival e info_rival (segundo) en combinación complementaria.
   Despedir apaga el fx; todo persiste tras recargar.
   REPARADO F3.4 (2026-12-18): la navegación sigue el patrón F2 de la
   pantalla-rejilla (la bolsa vive en el submodal de CONTRATAR y los botones
   se arman en el primer clic — los departamentos ya no existen como tales)
   y la cirugía de medición fija KNOWLEDGE en vez de spec: los efectos
   nacen de las anclas del árbol desde F1.2 y la especie es solo un dato
   biográfico. En porteros la fusión effect-neutral ancla el método de la
   especie medida; en el resto de la hornada el ancla legacy clásica.
   Uso: node tools/visual/smoke-staff-f3.mjs [url] */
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
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* flujo al despacho con Real Madrid 2000/01 */
await page.locator('[data-lmod="manager"]').first().click();
await page.waitForTimeout(900);
await page.locator('.ps-btn--go, [data-ps="go"]').first().click();
await page.waitForTimeout(2000);
const ypanel = page.locator('[data-ts="ypanel"]').first();
if (await ypanel.count()) { await ypanel.click(); await page.waitForTimeout(600); }
const yr = page.locator('[data-ts="year:2000/2001"]').first();
if (await yr.count()) { await yr.click(); await page.waitForTimeout(900); }
let club = page.locator('.ts-club', { hasText: 'Real Madrid' }).first();
if (!(await club.count())) club = page.locator('.ts-club').first();
await club.click();
await page.waitForTimeout(500);
await page.locator('[data-ts="go"]').first().click();
await page.waitForTimeout(7000);
await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

/* ---------- utilidades F2 ----------
   La contratación real es un submodal: la tarjeta vacante ofrece CONTRATAR,
   la bolsa de tres candidatos vive en #modal-body y el botón se arma en el
   primer clic y se consume en el segundo — la confirmación como verdad
   antes de la decisión en todo el sistema de empleados */
const abrirRejilla = async () => {
  /* el contenido de #screen queda en el DOM aunque la pantalla se cierre
     (las jornadas jugadas en las mediciones devuelven al desk) — la única
     señal honesta es la visibilidad de la capa. Patrón calcado del harness
     del árbol: soltar las dos capas y abrir siempre por el acceso real */
  for (let i = 0; i < 4; i++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      const md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(450);
  }
  await page.locator('[data-open="empleados"]:visible').first().click();
  await page.waitForTimeout(900);
};
const contratarPorUI = async (rol) => {
  await abrirRejilla();
  await page.locator(`.empcard--vacant[data-role="${rol}"] [data-open="contratar"]`).first().click();
  await page.waitForTimeout(800);
  const btn = page.locator(`#modal-body [data-action="hire-staff"][data-arg="${rol}:0"]`).first();
  await btn.click();
  await page.waitForTimeout(400);
  await btn.click();
  await page.waitForTimeout(800);
};

/* 1) arranque: los 9 roles de siempre y ninguno de la hornada; el catálogo
   marca exactamente esos cuatro como open */
const arranque = await page.evaluate(() => {
  const s = PCF.league.state;
  const open = Object.entries(STAFFDEF.ROLES).filter(([, d]) => d.open).map(([id]) => id).sort();
  return {
    n: Object.keys(s.staff2).length,
    hornada: ['porteros', 'analista', 'coord_inferiores', 'entrenador_juvenil'].filter(r => !!s.staff2[r]),
    open,
    dirCantera: !!STAFFDEF.ROLES.dir_cantera,
  };
});
check(arranque.n === 9, `arranque con los 9 empleados base: ${arranque.n}`);
check(arranque.hornada.length === 0, `sin roles de la hornada al arrancar: ${arranque.hornada.join(',')}`);
check(arranque.open.join(',') === 'analista,asistente,comunicacion,coord_inferiores,entrenador_entradas,entrenador_juvenil,entrenador_pase,entrenador_regate,entrenador_remate,entrenador_tiro,fisioterapeuta,oj_internacional,oj_juvenil,oj_nacional,porteros,psicologo,rehabilitador',
  `roles open en staffdef: ${arranque.open.join(',')}`);
check(!arranque.dirCantera, 'dir_cantera retirado del catálogo por duplicar al rol cantera');

/* 2) bolsa de empleo en la pantalla-rejilla F2: los nueve puestos sin
   crear con su tarjeta atenuada y el botón CONTRATAR que abre la bolsa en
   el submodal — los departamentos como contenedores murieron con la
   rejilla, el orden de los puestos es el del catálogo (dinero alto de
   laboratorio para que el coste nunca bloquee los botones en las pruebas) */
await page.evaluate(() => { PCF.league.state.money = 6000; });
await abrirRejilla();
const pantalla = await page.evaluate(() => {
  return {
    tarjetas: document.querySelectorAll('.empcard').length,
    vacantes: document.querySelectorAll('.empcard--vacant').length,
    sinCrear: Array.from(document.querySelectorAll('.empcard--vacant .empcard__vacantxt')).filter(x => x.textContent.includes('Función sin cubrir')).length,
    contratar: document.querySelectorAll('.empcard--vacant [data-open="contratar"]').length,
    rolesVacantes: Array.from(document.querySelectorAll('.empcard--vacant')).map(c => c.getAttribute('data-role')).sort(),
  };
});
/* la hornada completa de puestos abiertos (F3/F3.2/F3.3 + la tanda F5.x:
   entrenadores de línea, asistente, psicólogo) — 16 sin cubrir en total */
const ROLES_ABIERTOS = ['analista', 'asistente', 'comunicacion', 'coord_inferiores', 'entrenador_entradas', 'entrenador_juvenil', 'entrenador_pase', 'entrenador_regate', 'entrenador_remate', 'entrenador_tiro', 'fisioterapeuta', 'oj_internacional', 'oj_juvenil', 'oj_nacional', 'porteros', 'psicologo', 'rehabilitador'];
check(pantalla.tarjetas === 26, `26 tarjetas (9 base + 17 sin cubrir): ${pantalla.tarjetas}`);
check(pantalla.vacantes === 17 && pantalla.sinCrear === 17, `17 puestos sin cubrir: ${pantalla.vacantes}/${pantalla.sinCrear}`);
check(pantalla.contratar === 17, `cada vacante ofrece su botón CONTRATAR: ${pantalla.contratar}`);
check(JSON.stringify(pantalla.rolesVacantes) === JSON.stringify(ROLES_ABIERTOS),
  `las vacantes son las de la hornada completa: ${pantalla.rolesVacantes.join(',')}`);
await page.screenshot({ path: outDir + '/staff-f3-bolsa.png' });

/* 3) contratar al entrenador de porteros: cuesta la firma exacta, ocupa el
   puesto y la tarjeta pasa a empleado con su especialidad */
const firma = await page.evaluate(() => {
  const s = PCF.league.state;
  const cand = PCF.league.staffMarket('porteros')[0];
  return { money: s.money, coste: Math.round(cand.salary * 0.5 * 10) / 10, nombre: cand.name };
});
await page.locator('.empcard--vacant[data-role="porteros"] [data-open="contratar"]').first().click();
await page.waitForTimeout(800);
const bolsaPor = await page.evaluate(() => document.querySelectorAll('#modal-body [data-action="hire-staff"][data-arg^="porteros:"]').length);
check(bolsaPor === 3, `la bolsa de porteros ofrece 3 candidatos en el submodal: ${bolsaPor}`);
const btnHirePor = page.locator('#modal-body [data-action="hire-staff"][data-arg="porteros:0"]').first();
await btnHirePor.click();
await page.waitForTimeout(400);
await btnHirePor.click();
await page.waitForTimeout(800);
const contratado = await page.evaluate(() => {
  const s = PCF.league.state;
  const emp = s.staff2.porteros;
  return {
    money: s.money, vivo: !!emp, nombre: emp && emp.name,
    sinCrear: Array.from(document.querySelectorAll('.empcard--vacant .empcard__vacantxt')).filter(x => x.textContent.includes('Función sin cubrir')).length,
    ledger: s.ledger.slice(0, 2).map(l => l.key),
    noticia: s.news.some(n => n.key.includes('es el nuevo {role} del club')),
  };
});
check(contratado.vivo, 'porteros contratado presente en staff2');
check(Math.abs(firma.money - contratado.money - firma.coste) < 0.01,
  `crear el puesto cuesta la firma exacta: ${firma.money} -> ${contratado.money} (firma ${firma.coste})`);
check(contratado.sinCrear === 16, `el puesto deja de estar sin cubrir (quedan 16): ${contratado.sinCrear}`);
check(contratado.ledger.some(k => k === 'Fichaje de empleado: {role}'), `asiento de fichaje en ledger: ${contratado.ledger.join(' | ')}`);
check(contratado.noticia, 'noticia del nuevo empleado en el diario');
console.log(`contratado entrenador de porteros: ${contratado.nombre} (firma ${firma.coste}M)`);

/* 4) MECÁNICA porteros: los porteros entrenan más rápido. Medición exacta por
   trabajo acumulado (pasos de atributo ×100 + pts) en dos fases con el azar
   clavado: control sin fx y experimento con reflejos 95 (boost ×1.3325).
   Control negativo: un jugador de campo adulto no se ve afectado (×1.0). */
const prepPorteros = await page.evaluate(() => {
  const s = PCF.league.state;
  const emp = s.staff2.porteros;
  /* F3.4: el efecto vive en knowledge, no en la especie — y la especie de
     nacimiento es aleatoria. La fusión effect-neutral ancla el método
     fusionado de reflejos, que escala sobre la característica que la
     medición clava abajo: mismo número bit a bit que el sistema anterior. */
  emp.spec = 'reflejos';
  emp.knowledge = ['legacy.porteros.metodo_reflejos'];
  const por = s.squad.find(p => p.pos === 'POR' && !p.injured);
  const campo = s.squad.find(p => p.pos !== 'POR' && (p.age == null || p.age >= 21) && !p.injured);
  if (!por || !campo) return { error: 'sin jugadores válidos' };
  window.__f3 = { por: por.id, campo: campo.id };
  return { por: por.name, campo: campo.name, porAge: por.age };
});
check(!prepPorteros.error, `medición porteros: ${prepPorteros.error || 'OK'}`);
console.log(`medición con portero ${prepPorteros.por} y control de campo ${prepPorteros.campo}`);

const medirFase = async (fxValor) => {
  return await page.evaluate((fxv) => {
    const L = PCF.league, s = L.state;
    const ids = window.__f3;
    const emp = s.staff2.porteros;
    emp.attrs.reflejos.v = fxv;
    /* reinicia la medición: los dos jugadores entrenan categoría fija con el
       atributo a 70 (lejos de los umbrales que modulan el ritmo) */
    for (const [id, cat, attr] of [[ids.por, 'PO', 'PO'], [ids.campo, 'VE', 'VE']]) {
      s.training[id] = { cat, pts: 0, mp: 0 };
      const prm = L.ensureParams(L.player(id));
      prm[attr] = 70;
    }
    const antesRondas = s.results.length;
    window.__rnd = window.__rnd || Math.random;
    Math.random = () => 0.5; // azar clavado: rand(0.8,1.2)=1.0, sin lesiones
    let guard = 0;
    while (s.results.length < antesRondas + 2 && guard++ < 4) L.playNext();
    Math.random = window.__rnd;
    const out = { rondas: s.results.length - antesRondas };
    for (const [key, id, attr] of [['por', ids.por, 'PO'], ['campo', ids.campo, 'VE']]) {
      const prm = L.player(id).params;
      const tr = s.training[id];
      out[key] = (prm[attr] - 70) * 100 + (tr ? tr.pts : 0);
    }
    return out;
  }, fxValor);
};

const faseControl = await medirFase(0);
const faseExper = await medirFase(95);
const ratioPor = faseExper.por / Math.max(1, faseControl.por);
const ratioCampo = faseExper.campo / Math.max(1, faseControl.campo);
check(faseControl.rondas === 2 && faseExper.rondas === 2, `medición en 2 jornadas de liga por fase: ${faseControl.rondas}/${faseExper.rondas}`);
check(faseControl.por > 10, `el portero acumula trabajo en control: ${faseControl.por.toFixed(1)}`);
check(ratioPor > 1.28 && ratioPor < 1.38,
  `porteros: ratio de entrenamiento ${ratioPor.toFixed(3)} (esperado ×1.3325 con reflejos 95)`);
check(ratioCampo > 0.97 && ratioCampo < 1.03,
  `control negativo: un jugador de campo no se ve afectado (ratio ${ratioCampo.toFixed(3)})`);
console.log(`porteros: control ${faseControl.por.toFixed(1)} -> experimento ${faseExper.por.toFixed(1)} (ratio ${ratioPor.toFixed(3)}); campo ratio ${ratioCampo.toFixed(3)}`);

/* 5) contratar al coordinador de inferiores: los menores de 21 entrenan más
   rápido (término propio aditivo al del director de cantera — aquí aislado
   para la medición y restaurado después) */
await contratarPorUI('coord_inferiores');
const coordVivo = await page.evaluate(() => !!PCF.league.state.staff2.coord_inferiores);
check(coordVivo, 'coordinador de inferiores contratado');

const medirSub21 = async (fxValor) => {
  return await page.evaluate((fxv) => {
    const L = PCF.league, s = L.state;
    const emp = s.staff2.coord_inferiores;
    /* F3.4/F3.5: el efecto vive en knowledge — la especie de nacimiento es
       aleatoria entre tres y la medición clava seguimiento_juvenil. Se fija
       el ancla FUSIONADA de la especie medida: mismo número bit a bit que
       el sistema anterior (magnitud 1, scaling attr/100 exacto — la fusión
       solo unifica la clave, nunca la fuerza) */
    emp.knowledge = ['legacy.coord_inferiores.metodo_seguimiento'];
    emp.attrs.seguimiento_juvenil.v = fxv;
    /* jugador sub-21 real si lo hay; si no, se pincha la edad de uno para la
       medición (la regla mecánica es la misma) */
    let p = s.squad.find(x => x.pos !== 'POR' && x.age != null && x.age < 21 && !x.injured);
    let edadPinchada = null;
    if (!p) {
      p = s.squad.find(x => x.pos !== 'POR' && !x.injured);
      edadPinchada = p.age; p.age = 20;
    }
    /* aislar el término del director de cantera durante la medición — su
       efecto vive en knowledge desde el árbol, no en la especie */
    const cant = s.staff2.cantera;
    const cantKnowledge = cant ? cant.knowledge.slice() : null;
    if (cant) cant.knowledge = [];
    s.training[p.id] = { cat: 'VE', pts: 0, mp: 0 };
    const prm = L.ensureParams(p);
    prm.VE = 70;
    const antesRondas = s.results.length;
    window.__rnd = window.__rnd || Math.random;
    Math.random = () => 0.5;
    let guard = 0;
    while (s.results.length < antesRondas + 2 && guard++ < 4) L.playNext();
    Math.random = window.__rnd;
    if (cant) cant.knowledge = cantKnowledge;
    const total = (prm.VE - 70) * 100 + (s.training[p.id] ? s.training[p.id].pts : 0);
    const out = { total, rondas: s.results.length - antesRondas, nombre: p.name, edadPinchada };
    if (edadPinchada != null) p.age = edadPinchada;
    return out;
  }, fxValor);
};
const sub21Control = await medirSub21(0);
const sub21Exper = await medirSub21(96);
const ratioSub21 = sub21Exper.total / Math.max(1, sub21Control.total);
check(sub21Control.rondas === 2 && sub21Exper.rondas === 2, `sub-21: 2 jornadas por fase (${sub21Control.rondas}/${sub21Exper.rondas})`);
check(ratioSub21 > 1.18 && ratioSub21 < 1.30,
  `coord_inferiores: ratio sub-21 ${ratioSub21.toFixed(3)} (esperado ×1.24 con seguimiento 96)`);
console.log(`coord: ${sub21Control.nombre} control ${sub21Control.total.toFixed(1)} -> experimento ${sub21Exper.total.toFixed(1)} (ratio ${ratioSub21.toFixed(3)})${sub21Control.edadPinchada != null ? ' [edad pinchada]' : ''}`);

/* 6) contratar al entrenador juvenil: las perlas debutan más formadas
   (determinista por id — se sube, se deshace y se repite con el fx alto) */
await contratarPorUI('entrenador_juvenil');
const debut = await page.evaluate(() => {
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const emp = s.staff2.entrenador_juvenil;
  if (!emp) return { error: 'entrenador juvenil no contratado' };
  /* F3.4/F3.5: ancla FUSIONADA de la especie medida — la de nacimiento es
     aleatoria entre cuatro y la medición clava tecnica (mismo número bit a
     bit: la fusión unifica la clave, nunca la fuerza) */
  emp.knowledge = ['legacy.entrenador_juvenil.metodo_tecnica'];
  /* la perla de menos potencial es la medición segura: con potencial alto el
     techo de 70 de la media de debut podría recortar la diferencia exacta */
  const ys = (D.youth || []).slice().sort((a, b) => a.potential - b.potential);
  const y = ys[0];
  if (!y) return { error: 'sin cantera en el pack' };
  const medir = (fxv) => {
    emp.attrs.tecnica.v = fxv;
    const ok = L.promote(y.id);
    if (!ok) return null;
    const pl = s.squad.find(x => x.id === 'y' + y.id);
    const med = pl.med;
    /* deshacer el ascenso para repetir el experimento con el mismo jugador */
    s.squad = s.squad.filter(x => x.id !== 'y' + y.id);
    if (Array.isArray(s.squad18)) s.squad18 = s.squad18.filter(x => x !== 'y' + y.id);
    return med;
  };
  const sin = medir(0);
  const con = medir(90);
  return { sin, con, perla: y.name, pot: y.potential };
});
check(!debut.error, `debut de perlas: ${debut.error || 'OK'}`);
check(debut.con - debut.sin === 3,
  `entrenador_juvenil de élite: la perla debuta +3 de media (${debut.sin} -> ${debut.con})`);
console.log(`juvenil: ${debut.perla} (pot ${debut.pot}) debuta con ${debut.sin} sin formador y ${debut.con} con formador de élite`);

/* 7) contratar al analista táctico: la valoración del rival deja de ser
   niebla. Combinación complementaria con el segundo analista (info_rival) —
   se verifican las dos vías por separado. */
await contratarPorUI('analista');
const precision = await page.evaluate(() => {
  const L = PCF.league, s = L.state, D = PCF.DATA;
  const emp = s.staff2.analista;
  if (!emp) return { error: 'analista no contratado' };
  /* F3.4: el analista tiene una sola especie y su ancla de nacimiento es ya
     la medida — se fija explícita por determinismo. El segundo se aisla por
     KNOWLEDGE (su especie es un dato biográfico sin efecto desde el árbol) */
  emp.knowledge = ['legacy.analista.rivales'];
  const segundo = s.staff2.segundo;
  const segundoKnowledge = segundo ? segundo.knowledge.slice() : null;
  if (segundo) segundo.knowledge = []; // control limpio
  emp.attrs.debilidades.v = 0;
  s.know = {}; /* control limpio (F2-1a): clubes sin investigación acumulada */
  /* control: horquilla máxima y equipos con estimación desviada */
  const spread0 = L.rivalSpread();
  const desviados = D.teams.filter(t => {
    const rs = L.rivalScout(t);
    return !rs.exact && rs.est !== t.strength;
  }).length;
  /* experimento 1: analista de élite cierra la horquilla */
  emp.attrs.debilidades.v = 95;
  const spreadAnalista = L.rivalSpread();
  const exactosAnalista = D.teams.every(t => L.rivalScout(t).exact && L.rivalScout(t).est === t.strength);
  /* experimento 2: sin analista, el segundo analista táctico también cierra
     (la vía compartida — no se pisan) */
  emp.attrs.debilidades.v = 0;
  if (segundo) { segundo.knowledge = ['legacy.segundo.analista_tactico']; segundo.attrs.observacion.v = 95; }
  const spreadSegundo = L.rivalSpread();
  const exactosSegundo = D.teams.every(t => L.rivalScout(t).exact);
  if (segundo) segundo.knowledge = segundoKnowledge;
  return { spread0, desviados, nTeams: D.teams.length, spreadAnalista, exactosAnalista, spreadSegundo, exactosSegundo };
});
check(!precision.error, `analista contratado: ${precision.error || 'OK'}`);
check(Math.abs(precision.spread0 - 4) < 0.01, `niebla máxima sin analistas: spread ${precision.spread0}`);
check(precision.desviados >= 3, `equipos con valoración desviada en control: ${precision.desviados} de ${precision.nTeams}`);
check(precision.spreadAnalista < 1 && precision.exactosAnalista,
  `analista de élite: informe exacto en todos los equipos (spread ${precision.spreadAnalista.toFixed(2)})`);
check(precision.spreadSegundo < 1 && precision.exactosSegundo,
  `segundo analista táctico: también cierra la horquilla por la vía compartida (spread ${precision.spreadSegundo.toFixed(2)})`);
console.log(`precisión rival: niebla ${precision.spread0} -> analista ${precision.spreadAnalista.toFixed(2)} / segundo ${precision.spreadSegundo.toFixed(2)}; desviados en control ${precision.desviados}`);

/* 7b) la pantalla del rival muestra la estimación coherente con el estado:
   con niebla sale «≈n» si el rival está desviado; con élite, el número exacto */
await page.keyboard.press('Escape');
await page.waitForTimeout(500);
const domRival = async () => {
  await page.locator('[data-open="rival"]:visible').first().click();
  await page.waitForTimeout(800);
  const dom = await page.evaluate(() => {
    const L = PCF.league, s = L.state;
    const j = L.fixtureAt(s.view) ? s.view : s.ev;
    const fx = L.fixtureAt(j);
    const r = L.team(fx.h === PCF.league.U ? fx.a : fx.h);
    const rs = L.rivalScout(r);
    return {
      txt: (document.querySelector('.rival__est') || {}).textContent || '',
      /* F2-1a: con niebla el informe muestra la horquilla «lo-hi». */
      esperado: rs.exact ? String(rs.est) : `${rs.lo}-${rs.hi}`,
      exact: rs.exact,
    };
  });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  return dom;
};
const domNiebla = await domRival();
check(domNiebla.txt === domNiebla.esperado,
  `pantalla rival coherente con la estimación: «${domNiebla.txt}» (esperado «${domNiebla.esperado}», exacto=${domNiebla.exact})`);
await page.evaluate(() => { PCF.league.state.staff2.analista.attrs.debilidades.v = 95; });
const domExacto = await domRival();
check(domExacto.exact && domExacto.txt === domExacto.esperado && !domExacto.txt.includes('≈'),
  `con analista de élite la pantalla muestra la fuerza exacta sin «≈»: «${domExacto.txt}»`);
await page.screenshot({ path: outDir + '/staff-f3-rival.png' });

/* 8) despedir al entrenador de porteros apaga su fx (principio 4) y el
   puesto vuelve a «sin crear» con mercado */
await abrirRejilla();
const btnFirePor = page.locator('[data-action="fire-staff"][data-arg="porteros"]').first();
await btnFirePor.click();
await page.waitForTimeout(400);
await page.locator('.appcf [data-appcf="yes"]').click();
await page.waitForTimeout(800);
const apagado = await page.evaluate(() => {
  const s = PCF.league.state;
  const fx = STAFF.fxOf(s.staff2);
  return {
    vivo: !!s.staff2.porteros,
    fxPor: Math.max(fx.portero_metodo || 0, fx.por_reflejos || 0, fx.por_aereo || 0, fx.por_colocacion || 0, fx.por_pies || 0),
    sinCrear: Array.from(document.querySelectorAll('.empcard--vacant .empcard__vacantxt')).filter(x => x.textContent.includes('Función sin cubrir')).length,
    vacantePor: !!document.querySelector('.empcard--vacant[data-role="porteros"]'),
  };
});
check(!apagado.vivo, 'porteros despedido');
check(apagado.fxPor === 0, `el fx de porteros muere con el empleado: ${apagado.fxPor}`);
check(apagado.sinCrear === 14, `el puesto vuelve a sin cubrir: ${apagado.sinCrear}`);
check(apagado.vacantePor, 'la tarjeta de porteros vuelve a vacante en la rejilla');
/* la bolsa se reabre por la vía real: CONTRATAR del vacante y los tres
   candidatos vivos en el submodal */
await page.locator('.empcard--vacant[data-role="porteros"] [data-open="contratar"]').first().click();
await page.waitForTimeout(800);
const bolsaReabierta = await page.evaluate(() => document.querySelectorAll('#modal-body [data-action="hire-staff"][data-arg^="porteros:"]').length);
check(bolsaReabierta === 3, `mercado de nuevo disponible tras el despido: ${bolsaReabierta} candidatos`);
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

/* 9) persistencia tras recargar (sin autosave: save manual primero) */
await page.evaluate(() => { PCF.league.save(); });
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.PCF && PCF.league && PCF.league.state, { timeout: 20000 });
await page.waitForTimeout(1500);
const persist = await page.evaluate(() => {
  const s = PCF.league.state;
  return {
    roles: Object.keys(s.staff2).sort(),
    coord: !!s.staff2.coord_inferiores,
    juvenil: !!s.staff2.entrenador_juvenil,
    analista: !!s.staff2.analista,
    porteros: !!s.staff2.porteros,
  };
});
check(persist.coord && persist.juvenil && persist.analista,
  `los roles contratados persisten tras recarga (coord=${persist.coord} juvenil=${persist.juvenil} analista=${persist.analista})`);
check(!persist.porteros, 'el porteros despedido no resucita tras recarga');
console.log('persistencia:', persist.roles.join(','));

await browser.close();
console.log('\n--- smoke-staff-f3 ---');
if (errors.length) console.log('ERRORES de página:\n' + errors.join('\n'));
if (fails.length) { console.log('FALLOS:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log(errors.length ? 'OK con errores de página (arriba)' : 'OK — empleados F3.1 verificado end-to-end');
