/* Verificación end-to-end del i18n de ECONOMÍA/MERCADO/CABECERA: arranque
   Real Madrid 2000/01 y recorrido real por el escritorio (cabecera, globos
   del cuerpo técnico), el modal de fichar y el modal de caja en it/fr/de,
   en modo pesetas Y en modo euros (la unidad {u} se interpola con la moneda
   de época elegida: hay que ejercer las dos). En cada render se exige delta
   cero de PCF.i18n.missing (salvo símbolos sin lengua — sin filtros ajenos
   desde el ladrillo tData: los nombres propios del pack ya no se registran),
   se comprueba positivamente que las traducciones aparecen
   (comparación de cadena completa contra t() cuando la interpolación es
   reproducible) y se mide el rebosado lateral. «libres» solo aparece en el
   globo del secretario tras la primera jornada: se acelera UNA jornada real
   por L.playNext() (mismo camino que el botón ¡Seguir!). Además resuelve
   directamente el inventario del lote en los 7 idiomas.
   OJO: el modo euros NO se puede sembrar en el arranque (es opción del
   preset presidente/total): se conmuta en vivo con PCF.mgr.set('euros', true)
   y se fuerza el repintado abriendo/cerrando ventanas, como hace el usuario.
   Uso: node tools/visual/smoke-i18n-economia.mjs [url] */
import { existsSync, readFileSync } from 'node:fs';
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

/* Inventario del lote. Si alguien borra parte del lote, esta lectura lo
   delata al no encontrar la fila. Las 5 primeras claves nacieron como filas
   huérfanas pre-interpolación ({n} M libres, {n} M para fichar, las versiones
   con pesetas fijas) que esta tanda sustituyó por las vivas interpoladas. */
const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
const LOTE = [
  'euros', 'pesetas', 'para fichar', 'libres',
  'Tenemos {n} millones de {u} en caja. Las nóminas cuestan {w} por jornada.',
  '{u} disponibles', 'Balance económico (millones de {u})',
  /* empleados F1.5 — ojeo del mercado: insignia, aviso de bolsa y las notas
     de la bolsa de la liga inventada (estas últimas solo resolución directa:
     en el pack las entradas no llevan nota) */
  'informe de ojeadores',
  '{n} jugadores sin rastrear — un mejor ojeador ampliaría la agenda.',
  'Promesa con criterio del mediocampo culé',
  'Extremo vertical de la cantera bética',
  'Interior trabajador, tiro lejano',
  'Mediapunta técnico sin explotar',
  'Central serio de la cantera racinguista',
];
for (const k of LOTE) {
  if (!i18nSrc.includes('"' + k + '": [')) throw new Error('falta la fila del lote en i18n.js: ' + k);
}
/* Las huérfanas no deben volver: si alguien las reintroduce queda inventario
   muerto en la tabla. */
const HUERFANAS = [
  '"{n} M libres"', '"{n} M para fichar"', '"pesetas disponibles"',
  '"Balance económico (millones de pesetas)"',
  '"Tenemos {n} millones de pesetas en caja. Las nóminas cuestan {w} M por jornada."',
];
for (const k of HUERFANAS) {
  if (i18nSrc.includes(k + ':')) throw new Error('la huérfana pre-interpolación resucitó en i18n.js: ' + k);
}

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };
const WHITELIST = new Set(['—']);

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);

/* --- flujo hasta el despacho con Real Madrid 2000/01 --- */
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
/* el overlay .pb-busy de packboot puede sobrevivir unos instantes al arranque
   e interceptar clics: hay que esperar a que desaparezca tras el boot */
await page.waitForFunction(() => !document.querySelector('.pb-busy'), { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1200);

const boot = await page.evaluate(() => ({ booted: PCF.packboot.booted(), season: PCF.DATA.season, euros: PCF.mgr.get('euros') }));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);
check(!boot.euros, 'el preset manager debería arrancar en pesetas');

/* Ojeo determinista para el recorrido (empleados F1.5): con un coordinador
   de cobertura media la bolsa se asoma parcialmente — insignia «informe de
   ojeadores» y aviso de jugadores sin rastrear visibles en todos los pases. */
await page.evaluate(() => {
  const s = PCF.league.state;
  if (s.staff2 && s.staff2.ojeador) {
    s.staff2.ojeador.spec = 'coordinador';
    s.staff2.ojeador.spec2 = null;
    s.staff2.ojeador.attrs.organizacion.v = 70;
  }
  if (s.staff2 && s.staff2.secretario) { s.staff2.secretario.spec = null; s.staff2.secretario.spec2 = null; }
});

/* Una jornada real acelerada (mismo camino que ¡Seguir!): el globo corto del
   secretario con «libres» solo aparece cuando results.length > 0. */
await page.evaluate(() => {
  let guard = 0;
  while (PCF.league.state.results.length < 1 && guard++ < 8) PCF.league.playNext();
});
const jugadas = await page.evaluate(() => PCF.league.state.results.length);
check(jugadas >= 1, 'no se alcanzó la jornada 1');

async function cerrarTodo() {
  for (let i = 0; i < 4; i++) {
    const limpio = await page.evaluate(() => {
      const sc = document.querySelector('#screen');
      const md = document.querySelector('#modal');
      return (!sc || sc.hidden) && (!md || md.hidden);
    });
    if (limpio) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(480);
  }
  await page.waitForFunction(() => {
    const sc = document.querySelector('#screen');
    const md = document.querySelector('#modal');
    return (!sc || sc.hidden) && (!md || md.hidden);
  }, { timeout: 8000 });
}

async function abrirModal(nombre) {
  await cerrarTodo();
  for (let intento = 0; intento < 3; intento++) {
    try {
      await page.locator(`.row[data-open="${nombre}"]:visible`).first().click({ timeout: 6000 });
    } catch (e) { await page.waitForTimeout(700); continue; }
    await page.waitForTimeout(750);
    const ok = await page.evaluate(() => {
      const md = document.querySelector('#modal');
      const sc = document.querySelector('#screen');
      return (md && !md.hidden) || (sc && !sc.hidden);
    });
    if (ok) return;
  }
  throw new Error('no se pudo abrir el modal ' + nombre);
}

const missingNow = () => page.evaluate(() => [...PCF.i18n.missing]);
const clearMissing = () => page.evaluate(() => PCF.i18n.missing.clear());
/* la superficie viva puede ser el modal o la pantalla (F-27a): se lee la
   capa superior — el modal manda cuando está abierto, si no la pantalla */
const textoModal = () => page.evaluate(() => {
  const md = document.querySelector('#modal');
  if (md && !md.hidden) return md.innerText || '';
  const sc = document.querySelector('#screen');
  return (sc && !sc.hidden) ? (sc.innerText || '') : '';
});
const medirXModal = () => page.evaluate(() => {
  const md = document.querySelector('#modal');
  if (md && !md.hidden) {
    const el = document.querySelector('#modal-body');
    return el ? el.scrollWidth - el.clientWidth : -999;
  }
  const sc = document.querySelector('#screen');
  if (sc && !sc.hidden) {
    const el = document.querySelector('#scr-body');
    return el ? el.scrollWidth - el.clientWidth : -999;
  }
  return -999;
});
/* «La Liga» y los nombres propios del pack ya no se registran como deuda
   (ladrillo tData 2026-12-09: compName/compShort por tData, '@@' en las
   plantillas persistidas). Sin filtros ajenos: cualquier clave en missing
   es fallo de ESTE lote. */
const missSinWhite = (arr) => arr.filter((k) => !WHITELIST.has(k));
const visibleIncludes = (txt, needle) => txt.toLowerCase().includes(needle.toLowerCase());

/* 1) Resolución directa del inventario completo en los siete idiomas. */
console.log('=== RESOLUCIÓN DIRECTA DEL INVENTARIO ===');
console.log('claves del lote de economía:', LOTE.length);
const direct = await page.evaluate(({ keys }) => {
  const salida = {};
  for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
    PCF.i18n.setLang(lang);
    PCF.i18n.missing.clear();
    for (const k of keys) PCF.i18n.t(k);
    salida[lang] = [...PCF.i18n.missing];
  }
  PCF.i18n.setLang('es');
  PCF.i18n.missing.clear();
  return salida;
}, { keys: LOTE });
for (const lang of ['it', 'fr', 'de', 'pl', 'ru', 'ja', 'zh']) {
  console.log(`  ${lang}: sin traducción=${direct[lang].length}`);
  check(direct[lang].length === 0, `${lang}: claves del lote sin traducir: ${direct[lang].slice(0, 3).join(' | ')}`);
}

/* 2) Recorrido vivo en it/fr/de. Las cadenas esperadas se reconstruyen con
   el propio t() cuando la interpolación es reproducible (título del balance,
   pie de la tarjeta de presupuesto), y con fragmentos distintivos cuando
   lleva cifras del estado (frase del financiero). */
const FRAG = {
  it: { enCaja: 'in cassa', nominas: 'stipendi' },
  fr: { enCaja: 'en caisse', nominas: 'salaires' },
  de: { enCaja: 'in der Kasse', nominas: 'Gehälter' },
};

async function esperados(unidad) {
  return page.evaluate((u) => {
    const unit = PCF.i18n.t(u);
    return {
      disponibles: PCF.i18n.t('{u} disponibles', { u: unit }),
      balance: PCF.i18n.t('Balance económico (millones de {u})', { u: unit }),
      paraFichar: PCF.i18n.t('para fichar'),
      libres: PCF.i18n.t('libres'),
      unit,
    };
  }, unidad);
}

async function revisarEscritorio(lang, exp, fase) {
  /* El escritorio se repinta al cerrar ventanas; aquí ya debería estar en el
     idioma de la fase. El repintado registra las claves de cabecera/globos
     DESPUÉS de la medición del modal que lo provocó: se miden aquí primero
     (sin limpiar antes, sería un agujero de atribución) y luego se limpia
     para la siguiente ventana. */
  const missAll = await missingNow();
  const miss = missSinWhite(missAll);
  console.log(`  ${lang}/escritorio[${fase}]: fallback=${miss.length}`);
  check(miss.length === 0, `${lang}/escritorio[${fase}]: fallback español al repintar: ${miss.slice(0, 4).join(' | ')}`);
  await clearMissing();
  const desk = await page.evaluate(() => {
    const burbuja = (id) => document.querySelector(`.staff-card[data-staff="${id}"] .staff-card__bubble`)?.textContent || '';
    const tip = (id) => document.querySelector(`.staff-card[data-staff="${id}"]`)?.dataset.tip || '';
    return {
      budgetHead: document.querySelector('#budget-head')?.textContent || '',
      secBubble: burbuja('secretario'),
      finTip: tip('financiero'),
    };
  });
  check(desk.budgetHead.trim().endsWith(exp.paraFichar.trim()), `${lang}/escritorio[${fase}]: cabecera sin «${exp.paraFichar}» (se lee «${desk.budgetHead}»)`);
  check(desk.secBubble.trim().endsWith(exp.libres.trim()), `${lang}/escritorio[${fase}]: globo del secretario sin «${exp.libres}» (se lee «${desk.secBubble}»)`);
  const frag = FRAG[lang];
  check(desk.finTip.toLowerCase().includes(frag.enCaja.toLowerCase()), `${lang}/escritorio[${fase}]: globo del financiero sin «${frag.enCaja}» (se lee «${desk.finTip.slice(0, 90)}»)`);
  check(desk.finTip.toLowerCase().includes(frag.nominas.toLowerCase()), `${lang}/escritorio[${fase}]: globo del financiero sin «${frag.nominas}»`);
  check(desk.finTip.includes(exp.unit), `${lang}/escritorio[${fase}]: la unidad «${exp.unit}» no aparece en el globo del financiero`);
  check(!/\{[nuw]\}/.test(desk.finTip), `${lang}/escritorio[${fase}]: huecos sin rellenar en el globo del financiero`);
  return desk;
}

async function revisarFichar(lang, exp, fase) {
  await clearMissing();
  await abrirModal('fichar');
  const missAll = await missingNow();
  const miss = missSinWhite(missAll);
  const txt = await textoModal();
  const ox = await medirXModal();
  const pie = await page.evaluate(() => document.querySelector('#scr-body .card .card__s')?.textContent || '');
  console.log(`  ${lang}/fichar[${fase}]: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/fichar[${fase}]: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(pie.trim() === exp.disponibles.trim(), `${lang}/fichar[${fase}]: pie de presupuesto «${pie}» ≠ «${exp.disponibles}»`);
  check(visibleIncludes(txt, exp.disponibles), `${lang}/fichar[${fase}]: no se ve «${exp.disponibles}» en el mercado`);
  check(!/\{[nuw]\}/.test(txt), `${lang}/fichar[${fase}]: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/fichar[${fase}]: rebosado lateral de ${ox}px`);
  /* empleados F1.5: la insignia de la bolsa y el aviso de sin-rastrear salen
     traducidos (comparación exacta interpolada contra el estado vivo). */
  const ojeo = await page.evaluate(() => {
    const L = PCF.league;
    const pool = (PCF.DATA.transfers || []).filter(t => t.scout).length;
    const ocultos = pool - L.visibleTransfers().filter(t => t.scout).length;
    return {
      nInsignias: document.querySelectorAll('.item--scouted .item__scouttag').length,
      insignia: (document.querySelector('.item__scouttag') || {}).textContent || '',
      pieBolsa: (document.querySelector('.list__foot') || {}).textContent || '',
      ocultos,
      espInsignia: PCF.i18n.t('informe de ojeadores'),
      espPie: PCF.i18n.t('{n} jugadores sin rastrear — un mejor ojeador ampliaría la agenda.', { n: ocultos }),
    };
  });
  check(ojeo.nInsignias > 0, `${lang}/fichar[${fase}]: la bolsa de ojeo no se asoma (insignias=${ojeo.nInsignias})`);
  check(ojeo.insignia === ojeo.espInsignia, `${lang}/fichar[${fase}]: insignia «${ojeo.insignia}» ≠ «${ojeo.espInsignia}»`);
  check(ojeo.ocultos > 0 && ojeo.pieBolsa === ojeo.espPie,
    `${lang}/fichar[${fase}]: aviso de bolsa «${ojeo.pieBolsa}» ≠ «${ojeo.espPie}» (ocultos=${ojeo.ocultos})`);
}

async function revisarCaja(lang, exp, fase) {
  await clearMissing();
  await abrirModal('caja');
  const missAll = await missingNow();
  const miss = missSinWhite(missAll);
  const txt = await textoModal();
  const ox = await medirXModal();
  const titulo = await page.evaluate(() => document.querySelector('#scr-title')?.textContent || '');
  /* F-34: el saldo vive en el héroe (.caja__sub, con la alarma de rojos
     opcional como <em>), ya no en la primera .card del listado. */
  const pie = await page.evaluate(() => document.querySelector('#scr-body .caja__sub')?.textContent || '');
  console.log(`  ${lang}/caja[${fase}]: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/caja[${fase}]: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(titulo.trim() === exp.balance.trim(), `${lang}/caja[${fase}]: título «${titulo}» ≠ «${exp.balance}»`);
  check(pie.trim().startsWith(exp.disponibles.trim()), `${lang}/caja[${fase}]: pie de saldo «${pie}» ≠ «${exp.disponibles}»`);
  check(!/\{[nuw]\}/.test(txt), `${lang}/caja[${fase}]: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/caja[${fase}]: rebosado lateral de ${ox}px`);
  await cerrarTodo(); /* el cierre repinta el escritorio en el idioma vigente */
}

for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} · modo pesetas ===`);
  await page.evaluate((l) => { PCF.i18n.setLang(l); PCF.i18n.missing.clear(); }, lang);
  const exp = await esperados('pesetas');

  /* primer paso: abrir y cerrar caja para forzar el repintado del escritorio
     en el idioma nuevo (setLang directo no dispara renderAll) */
  await revisarCaja(lang, exp, 'pesetas');
  await revisarEscritorio(lang, exp, 'pesetas');
  await revisarFichar(lang, exp, 'pesetas');
  await cerrarTodo();

  /* modo euros: la opción flipa la unidad {u} interpolada en vivo */
  console.log(`  ${lang} · modo euros`);
  await page.evaluate(() => { PCF.mgr.set('euros', true); PCF.i18n.missing.clear(); });
  const expEur = await esperados('euros');
  await revisarCaja(lang, expEur, 'euros');
  const desk = await revisarEscritorio(lang, expEur, 'euros');
  await revisarFichar(lang, expEur, 'euros');
  /* la moneda de las cantidades debe haber cambiado de verdad: nada de pts */
  check(!desk.finTip.includes('pesetas') && !desk.finTip.includes('Peseten'), `${lang}/escritorio[euros]: el globo del financiero sigue en pesetas`);
  await page.evaluate(() => PCF.mgr.set('euros', false));
  await cerrarTodo();

  await page.screenshot({ path: `${outDir}/i18n-economia-${lang}.png` });
}

await page.evaluate(() => PCF.i18n.setLang('es'));
console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n de economía verificado en pantalla (it/fr/de, pesetas y euros) y en inventario (7 idiomas)' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
