/* Verificación end-to-end del i18n de SALIR/OPCIONES/STAFF + DIRECTIVA:
   arranque Real Madrid 2000/01 y recorrido real en it/fr/de por el modal
   abandonar (las DOS ramas del aviso: sin partida grabada y con ella — la
   segunda se siembra con L.save() real, permitido), el modal de opciones
   (pestaña pantalla con el color del juego), la ficha de empleado (clic
   real en la staff-card del secretario) y el diario para la noticia de la
   directiva (cadena completa reconstruida con t() sobre la plantilla viva
   del estado — la unidad {u} viaja con '@' y se traduce al mostrarse).
   En cada render se exige delta cero de PCF.i18n.missing (salvo símbolos
   sin lengua — sin filtros ajenos desde el ladrillo tData) y rebosado lateral cero. Además
   resuelve directamente el inventario del lote en los 7 idiomas.
   OJO: en el modal abandonar se cancela SIEMPRE con el botón Cancelar
   (data-action="close"): pulsar «Grabar y salir» o «Salir sin grabar»
   saca de la partida y arruina el harness.
   OJO 2 (grabación real, 2026-12-11): el aviso SOLO se abre con progreso
   sin grabar — sin progreso la salida va directa al launcher y el harness
   moriría. Por eso cada rama se prepara ensuciando de verdad con
   L.playNext(): sin-save = retirar la grabación + jugar; con-save =
   L.save() + jugar otra vez (grabar limpia la huella, hay que reensuciar).
   Las dos frases del aviso van en un ternario dentro de t() y el extractor
   estático no las ve — como el alias h() de clasificación, solo el harness
   vivo las cubre.
   Uso: node tools/visual/smoke-i18n-opciones.mjs [url] */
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
   delata al no encontrar la fila. «Nivel {n}/5» nació sustituyendo la fila
   huérfana pre-composición «Nivel {n}/5 · Sueldo {s} M pts/año». */
const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
const LOTE = [
  'Menú principal', '¿Volver al menú principal?',
  'Hay progreso sin grabar desde la última grabación: si sales sin grabar, lo perderás.',
  'No hay ninguna partida grabada: si sales sin grabar perderás el progreso de la liga actual.',
  'Grabar y salir', 'Salir sin grabar',
  'Color del juego', 'Color principal',
  'Recolorea la interfaz manteniendo el contraste. Las fotos y los dorados no cambian.',
  'Azul por defecto', 'Nivel {n}/5',
  'La directiva aprueba un presupuesto de {n} millones de {u} para fichajes.',
];
for (const k of LOTE) {
  if (!i18nSrc.includes('"' + k + '": [')) throw new Error('falta la fila del lote en i18n.js: ' + k);
}
/* La huérfana no debe volver: si alguien la reintroduce queda inventario
   muerto en la tabla. */
if (i18nSrc.includes('"Nivel {n}/5 · Sueldo {s} M pts/año":')) {
  throw new Error('la huérfana pre-composición resucitó en i18n.js');
}
/* El wiring honesto de la directiva: la unidad debe viajar con '@' para
   traducirse al mostrarse, no congelada en español al sembrarse. */
const leagueSrc = readFileSync('public/js/league.js', 'utf8');
if (!leagueSrc.includes("u: '@' + (eu ? 'euros' : 'pesetas')")) {
  throw new Error('la directiva no interpola la unidad con el mecanismo @ en league.js');
}

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };
const WHITELIST = new Set(['—']);
/* «La Liga» y los nombres propios del pack ya no se registran como deuda
   (ladrillo tData 2026-12-09: compName/compShort por tData, '@@' en las
   plantillas persistidas). Sin filtros ajenos: cualquier clave en missing
   es fallo de ESTE lote. */
const missSinWhite = (arr) => arr.filter((k) => !WHITELIST.has(k));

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

const boot = await page.evaluate(() => ({ booted: PCF.packboot.booted(), season: PCF.DATA.season }));
check(boot.booted, 'packboot no arrancó');
check(boot.season === '2000/2001', `temporada inesperada: ${boot.season}`);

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
      /* abandonar/opciones/noticias son botones .tool del escritorio y el
         resto filas .row del menú: el selector genérico cubre ambos */
      await page.locator(`[data-open="${nombre}"]:visible`).first().click({ timeout: 6000 });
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

/* Cancelar el modal abandonar SIN salir de la partida: solo el botón
   Cancelar (data-action="close"). Los otros dos botones sacrifican la
   partida del harness. */
async function cancelarModal() {
  await page.locator('#modal [data-action="close"]').first().click({ timeout: 5000 });
  await page.waitForTimeout(1200);
  const cerrado = await page.evaluate(() => {
    const md = document.querySelector('#modal');
    return !md || md.hidden;
  });
  check(cerrado, 'el modal abandonar no se cerró con Cancelar');
  /* la partida sigue viva: el escritorio no volvió al launcher */
  const vivo = await page.evaluate(() => !!(window.PCF && PCF.league && PCF.league.state));
  check(vivo, 'la partida murió tras cancelar el modal abandonar');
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

/* 1) Resolución directa del inventario completo en los siete idiomas. */
console.log('=== RESOLUCIÓN DIRECTA DEL INVENTARIO ===');
console.log('claves del lote de salir/opciones/staff/directiva:', LOTE.length);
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

/* 2) Recorrido vivo en it/fr/de. */
async function revisarAbandonar(lang, conSave) {
  await clearMissing();
  await abrirModal('abandonar');
  const missAll = await missingNow();
  const miss = missSinWhite(missAll);
  const txt = await textoModal();
  const ox = await medirXModal();
  const piezas = await page.evaluate(() => ({
    tag: document.querySelector('#modal-tag')?.textContent || '',
    title: document.querySelector('#modal-title')?.textContent || '',
    parrafo: document.querySelector('#modal-body .confirm p')?.textContent || '',
    botones: [...document.querySelectorAll('#modal-body .confirm__actions .btn')].map((b) => b.textContent.trim()),
  }));
  const exp = await page.evaluate((con) => ({
    tag: PCF.i18n.t('Menú principal'),
    title: PCF.i18n.t('¿Volver al menú principal?'),
    parrafo: PCF.i18n.t(con
      ? 'Hay progreso sin grabar desde la última grabación: si sales sin grabar, lo perderás.'
      : 'No hay ninguna partida grabada: si sales sin grabar perderás el progreso de la liga actual.'),
    grabar: PCF.i18n.t('Grabar y salir'),
    salir: PCF.i18n.t('Salir sin grabar'),
  }), conSave);
  const fase = conSave ? 'con-save' : 'sin-save';
  console.log(`  ${lang}/abandonar[${fase}]: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/abandonar[${fase}]: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(piezas.tag.trim() === exp.tag.trim(), `${lang}/abandonar[${fase}]: tag «${piezas.tag}» ≠ «${exp.tag}»`);
  check(piezas.title.trim() === exp.title.trim(), `${lang}/abandonar[${fase}]: título «${piezas.title}» ≠ «${exp.title}»`);
  check(piezas.parrafo.trim() === exp.parrafo.trim(), `${lang}/abandonar[${fase}]: párrafo «${piezas.parrafo.slice(0, 70)}» ≠ «${exp.parrafo.slice(0, 70)}»`);
  check(piezas.botones.some((b) => b === exp.grabar.trim()), `${lang}/abandonar[${fase}]: no está el botón «${exp.grabar}» (se leen ${piezas.botones.join(' / ')})`);
  check(piezas.botones.some((b) => b === exp.salir.trim()), `${lang}/abandonar[${fase}]: no está el botón «${exp.salir}»`);
  check(!/\{[nuw]\}/.test(txt), `${lang}/abandonar[${fase}]: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/abandonar[${fase}]: rebosado lateral de ${ox}px`);
  await cancelarModal();
}

async function revisarOpciones(lang) {
  await clearMissing();
  await abrirModal('opciones');
  /* la pestaña inicial es pantalla (no persiste entre aperturas): el color
     del juego está a la vista sin tocar pestañas */
  const missAll = await missingNow();
  const miss = missSinWhite(missAll);
  const txt = await textoModal();
  const ox = await medirXModal();
  const piezas = await page.evaluate(() => ({
    h3s: [...document.querySelectorAll('#modal-body .opt-group h3')].map((h) => h.textContent.trim()),
    principal: document.querySelector('#modal-body .opt-color__txt b')?.textContent || '',
    recolorea: document.querySelector('#modal-body .opt-color__txt .muted')?.textContent || '',
    reset: document.querySelector('#modal-body [data-action="color-reset"]')?.textContent || '',
  }));
  const exp = await page.evaluate(() => ({
    colorJuego: PCF.i18n.t('Color del juego'),
    principal: PCF.i18n.t('Color principal'),
    recolorea: PCF.i18n.t('Recolorea la interfaz manteniendo el contraste. Las fotos y los dorados no cambian.'),
    reset: PCF.i18n.t('Azul por defecto'),
  }));
  console.log(`  ${lang}/opciones: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/opciones: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(piezas.h3s.some((h) => h === exp.colorJuego.trim()), `${lang}/opciones: no está el grupo «${exp.colorJuego}» (se leen ${piezas.h3s.join(' / ')})`);
  check(piezas.principal.trim() === exp.principal.trim(), `${lang}/opciones: «${piezas.principal}» ≠ «${exp.principal}»`);
  check(piezas.recolorea.trim() === exp.recolorea.trim(), `${lang}/opciones: frase de recoloreo «${piezas.recolorea.slice(0, 60)}» ≠ «${exp.recolorea.slice(0, 60)}»`);
  check(piezas.reset.trim() === exp.reset.trim(), `${lang}/opciones: botón «${piezas.reset}» ≠ «${exp.reset}»`);
  check(!/\{[nuw]\}/.test(txt), `${lang}/opciones: huecos sin rellenar visibles`);
  check(ox <= 0, `${lang}/opciones: rebosado lateral de ${ox}px`);
  await cerrarTodo();
}

async function revisarStaff(lang) {
  await clearMissing();
  await cerrarTodo();
  /* clic real en la staff-card del secretario: abre la ficha de empleado */
  let abierto = false;
  for (let intento = 0; intento < 3 && !abierto; intento++) {
    try {
      await page.locator('.staff-card[data-staff="secretario"]:visible').first().click({ timeout: 6000 });
    } catch (e) { await page.waitForTimeout(700); continue; }
    await page.waitForTimeout(500);
    /* la tarjeta abre primero el popover del feed: la ficha sale por su
       botón de pie (camino real del usuario) */
    const fichaBtn = page.locator('#feedpop [data-feedficha]:visible');
    if (await fichaBtn.count()) await fichaBtn.first().click();
    await page.waitForTimeout(750);
    abierto = await page.evaluate(() => {
      const md = document.querySelector('#modal');
      return md && !md.hidden;
    });
  }
  check(abierto, `${lang}/staff: la ficha de empleado no se abrió desde la staff-card`);
  if (!abierto) return;
  const missAll = await missingNow();
  const miss = missSinWhite(missAll);
  const ox = await medirXModal();
  const pie = await page.evaluate(() => document.querySelector('#modal-body .report__body .muted')?.textContent || '');
  /* El nivel del pie es el employee-driven redondeado (sistema F1 2026-12-10:
     la persona real gobierna el puesto; staffLevels quedó vestigial). */
  const exp = await page.evaluate(() => {
    const lvl = Math.round(PCF.league.level('secretario'));
    return { nivel: PCF.i18n.t('Nivel {n}/5', { n: lvl }) };
  });
  console.log(`  ${lang}/staff: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/staff: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(pie.includes(exp.nivel), `${lang}/staff: el pie «${pie.slice(0, 60)}» no contiene «${exp.nivel}»`);
  check(!/\{[nuw]\}/.test(pie), `${lang}/staff: huecos sin rellenar en el pie`);
  check(ox <= 0, `${lang}/staff: rebosado lateral de ${ox}px`);
  await cerrarTodo();
}

async function revisarDiario(lang) {
  await clearMissing();
  await abrirModal('noticias');
  /* PV-05 repartió el diario por pestañas y semanas: la noticia de la
     directiva se siembra con played=0 (antes de los playNext del
     harness) y vive en FICHAJES·ANTERIOR — hay que hojear la semana
     anterior antes de leerla. */
  await page.locator('#scr-body .p5news__sem[data-arg="anterior"]').click().catch(() => {});
  await page.waitForTimeout(400);
  const missAll = await missingNow();
  const miss = missSinWhite(missAll);
  const ox = await medirXModal();
  /* La noticia de la directiva se siembra al arranque de la temporada y la
     plantilla vive en el estado: se reconstruye la cadena esperada con el
     propio t() sobre la plantilla real y se exige que aparezca íntegra.
     En alemán la unidad se flexiona («Peseten»), control positivo fino del
     mecanismo '@'; en it/fr el resto de la frase es el control. */
  const res = await page.evaluate(() => {
    const item = PCF.league.state.news.find((n) => typeof n.key === 'string' && n.key.startsWith('La directiva'));
    if (!item) return { item: false };
    const esperado = PCF.i18n.t(item.key, item.params);
    /* PV-05 migró el papel a .p5news: la línea de noticia vive en
       .p5news__txt (antes .news__item p — selector podrido). */
    const visibles = [...document.querySelectorAll('#scr-body .p5news__txt')].map((p) => p.textContent.trim());
    return { item: true, esperado, visible: visibles.some((v) => v === esperado.trim()), unidad: PCF.i18n.t('pesetas') };
  });
  console.log(`  ${lang}/diario: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/diario: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  check(res.item, `${lang}/diario: no se encontró la noticia de la directiva en el estado`);
  if (res.item) {
    check(res.visible, `${lang}/diario: la noticia reconstruida no aparece íntegra en el diario («${res.esperado.slice(0, 70)}»)`);
    check(res.esperado.includes(res.unidad), `${lang}/diario: la unidad «${res.unidad}» no está en la cadena esperada («${res.esperado.slice(0, 80)}»)`);
    check(!/\{[nuw]\}/.test(res.esperado), `${lang}/diario: huecos sin rellenar en la noticia`);
  }
  check(ox <= 0, `${lang}/diario: rebosado lateral de ${ox}px`);
  await cerrarTodo();
}

for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} ===`);
  await page.evaluate((l) => { PCF.i18n.setLang(l); PCF.i18n.missing.clear(); }, lang);

  /* rama sin partida grabada: la grabación sembrada en la iteración previa
     sobrevive en localStorage — hay que retirarla o la rama sin-save de los
     idiomas siguientes lee la frase equivocada (la clave la fija el pack).
     Y hay que ENSUCIAR de verdad: con la huella limpia la salida ya no
     abre aviso — va directa al launcher y el harness moriría. */
  await page.evaluate(() => {
    try { localStorage.removeItem(PCF.DATA.saveKey || 'pcf7-temporada-99'); } catch (e) { /* sin almacenamiento */ }
    PCF.league.playNext();
  });
  await revisarAbandonar(lang, false);
  /* sembrar una grabación real y repetir: la otra frase del ternario.
     Grabar limpia la huella — hay que reensuciar jugando otro evento o el
     segundo aviso tampoco se abriría. */
  const grabo = await page.evaluate(() => {
    const ok = PCF.league.save();
    PCF.league.playNext();
    return ok;
  });
  check(grabo, `${lang}: L.save() no grabó la partida para la segunda rama`);
  await revisarAbandonar(lang, true);

  await revisarOpciones(lang);
  await revisarStaff(lang);
  await revisarDiario(lang);

  await page.screenshot({ path: `${outDir}/i18n-opciones-${lang}.png` });
}

await page.evaluate(() => PCF.i18n.setLang('es'));
console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n de salir/opciones/staff/directiva verificado en pantalla (it/fr/de, ambas ramas del aviso) y en inventario (7 idiomas)' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
