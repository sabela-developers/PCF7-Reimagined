/* Verificación end-to-end de MEDIOS REALES en la Base de datos (bloque 4
   ROADMAP: harvester de imágenes webp — fotos de jugadores y escudos de
   clubes cosechados de Wikimedia Commons y publicados en public/media/).
   Flujo: launcher → Base de datos → 2000/2001 → rejilla de clubes →
   plantilla → ficha de jugador.
   Dirigido por datos (robusto ante el avance de la cosecha): el harness lee
   los índices publicados y el SeasonPack ANTES de arrancar el navegador y
   elige los controles en vivo:
   · jugador CON foto publicada → su ficha monta img.db-avfoto cargada
     (naturalWidth > 0; si la foto faltara, onerror la retiraría)
   · jugador SIN foto → no hay img.db-avfoto: queda el avatar SVG vectorial
   · club CON escudo publicado → el crest es un <image> SVG apuntando al
     webp, y el recurso sirve 200 desde el servidor
   · club SIN escudo → crest procedural (sin <image>): no hay roto visual
   · consistencia del índice: todos los qids publicados tienen fichero real
     no vacío en public/media (detecta publicaciones a medias)
   Capturas en artifacts/visual/media-*.png */
import { existsSync, readFileSync, statSync } from 'node:fs';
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
const outDir = process.env.SMOKE_MEDIA_OUT || 'artifacts/visual';
await mkdir(outDir, { recursive: true });

const errors = [];

// ---- controles dirigidos por datos: índices publicados + pack 2000/01 ----
const SEASON_FILE = 'public/data/seasons/ESP-LL-2000-01.json';
const idxJ = JSON.parse(readFileSync('public/media/jugadores/indice.json', 'utf8'));
const idxE = JSON.parse(readFileSync('public/media/escudos/indice.json', 'utf8'));
const enIndiceJ = new Set(idxJ.qids);
const enIndiceE = new Set(idxE.qids);
const pack = JSON.parse(readFileSync(SEASON_FILE, 'utf8'));

// consistencia índice ↔ ficheros servidos (muestreo completo: son statSync)
for (const [nombre, idx, dir] of [['jugadores', idxJ, 'public/media/jugadores'], ['escudos', idxE, 'public/media/escudos']]) {
  let rotos = 0;
  for (const q of idx.qids) {
    try { if (statSync(`${dir}/${q}.webp`).size < 100) rotos++; }
    catch { rotos++; }
  }
  if (rotos) errors.push(`índice de ${nombre}: ${rotos}/${idx.qids.length} qids sin fichero real o vacío en ${dir}`);
  else console.log(`índice de ${nombre} consistente: ${idx.qids.length} qids, todos con fichero servido`);
}

let jugadorConFoto = null, jugadorSinFoto = null, clubConEscudo = null, clubSinEscudo = null;
for (const c of pack.clubs) {
  if (!clubConEscudo && enIndiceE.has(c.club_qid)) clubConEscudo = { qid: c.club_qid, nombre: c.club_name };
  if (!clubSinEscudo && !enIndiceE.has(c.club_qid)) clubSinEscudo = { qid: c.club_qid, nombre: c.club_name };
  for (const pl of c.squad || []) {
    if (!pl.qid) continue;
    if (!jugadorConFoto && enIndiceJ.has(pl.qid)) jugadorConFoto = { qid: pl.qid, nombre: pl.name, club: c.club_qid, clubNombre: c.club_name };
    if (!jugadorSinFoto && !enIndiceJ.has(pl.qid)) jugadorSinFoto = { qid: pl.qid, nombre: pl.name, club: c.club_qid, clubNombre: c.club_name };
  }
}
console.log('control positivo foto:', jugadorConFoto ? `${jugadorConFoto.nombre} (${jugadorConFoto.qid}, ${jugadorConFoto.clubNombre})` : 'NINGUNO');
console.log('control negativo foto:', jugadorSinFoto ? `${jugadorSinFoto.nombre} (${jugadorSinFoto.qid}, ${jugadorSinFoto.clubNombre})` : 'NINGUNO');
console.log('control positivo escudo:', clubConEscudo ? `${clubConEscudo.nombre} (${clubConEscudo.qid})` : 'NINGUNO');
console.log('control negativo escudo:', clubSinEscudo ? `${clubSinEscudo.nombre} (${clubSinEscudo.qid})` : 'NINGUNO');
console.log('cobertura real La Liga 2000/01:', `${pack.clubs.filter(c => enIndiceE.has(c.club_qid)).length}/${pack.clubs.length} escudos publicados en Commons`);
if (!jugadorConFoto) errors.push('ningún jugador de 2000/01 tiene foto publicada: la cosecha/publicación no llega al juego');
if (!jugadorSinFoto) errors.push('todos los jugadores de 2000/01 tienen foto (sospechoso: el techo Commons es ~50%)');
if (!clubConEscudo) errors.push('ningún club de 2000/01 tiene escudo publicado: la cosecha/publicación no llega al juego');
if (!clubSinEscudo) errors.push('todos los clubes de 2000/01 tienen escudo (imposible: hay crests Fair use fuera de Commons)');

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);
const crestAlias = await page.evaluate((qid) => {
  const html = window.PCF.gfx.crest({
    id: 'legacy-local-id', club_qid: qid, name: 'Escudo de prueba',
    short: 'PRB', colors: ['#123456', '#abcdef'], pattern: 'stripes',
  });
  const box = document.createElement('div');
  box.innerHTML = html;
  const svg = box.querySelector('svg');
  const image = svg && svg.querySelector('image');
  return { qid: svg && svg.getAttribute('data-crest-qid'), real: !!image, href: image && image.getAttribute('href') };
}, clubConEscudo?.qid || '');
console.log('resolver de escudo por club_qid:', JSON.stringify(crestAlias));
if (!crestAlias.real || crestAlias.qid !== clubConEscudo?.qid || !crestAlias.href?.includes(`${clubConEscudo.qid}.webp`)) {
  errors.push('G.crest no resuelve el asset por club_qid: ' + JSON.stringify(crestAlias));
}

// launcher → Base de datos
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);

console.log('\n=== MEDIOS REALES · BASE DE DATOS 2000/01 ===');

// Navegar hasta la temporada 2000/2001 con las flechas de la barra
const seasonLabel = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
let season = await seasonLabel();
console.log('temporada inicial de la DB:', season);
let guard = 60;
while (season !== '2000/2001' && guard-- > 0) {
  await page.locator('[data-db="yprev"]').first().click();
  await page.waitForTimeout(150);
  season = await seasonLabel();
}
if (season !== '2000/2001') errors.push('no se pudo navegar a 2000/2001 (actual: ' + season + ')');
await page.waitForTimeout(3500); // el pack se carga perezoso al llegar

// ---- escudos en la rejilla de clubes ----
if (clubConEscudo && clubSinEscudo) {
  const rejilla = await page.evaluate(({ pos, neg }) => {
    const lee = (qid) => {
      const b = document.querySelector(`[data-db="club:${qid}"]`);
      if (!b) return { presente: false };
      const img = b.querySelector('.ts-club__crest svg image, svg image');
      return {
        presente: true,
        conImage: !!img,
        href: img ? (img.getAttribute('href') || img.getAttribute('xlink:href') || '') : '',
      };
    };
    return { positivo: lee(pos), negativo: lee(neg) };
  }, { pos: clubConEscudo.qid, neg: clubSinEscudo.qid });
  console.log('escudo positivo en rejilla:', JSON.stringify(rejilla.positivo));
  console.log('escudo negativo en rejilla:', JSON.stringify(rejilla.negativo));
  if (!rejilla.positivo.presente) errors.push('no aparece el club positivo ' + clubConEscudo.qid + ' en la rejilla');
  else {
    if (!rejilla.positivo.conImage) errors.push('el club CON escudo publicado no usa <image> en la rejilla (cae al procedural): ' + clubConEscudo.nombre);
    else if (!rejilla.positivo.href.includes(`media/escudos/${clubConEscudo.qid}.webp`)) errors.push('el <image> del escudo no apunta al webp del qid: ' + rejilla.positivo.href);
  }
  if (rejilla.negativo.presente && rejilla.negativo.conImage) errors.push('el club SIN escudo publicado muestra <image> en la rejilla (índice incoherente): ' + clubSinEscudo.nombre);
  // el recurso del escudo positivo sirve 200 desde el servidor
  const sirve = await page.evaluate(async (q) => {
    try { const r = await fetch(`media/escudos/${q}.webp`, { cache: 'no-store' }); return { ok: r.ok, tipo: r.headers.get('content-type') || '' }; }
    catch (e) { return { ok: false, tipo: 'EXC ' + e.message }; }
  }, clubConEscudo.qid);
  console.log('recurso de escudo servido:', JSON.stringify(sirve));
  if (!sirve.ok) errors.push('el webp del escudo positivo no sirve 200: ' + JSON.stringify(sirve));
  await page.screenshot({ path: `${outDir}/media-rejilla.png` });
}

// ---- fotos en plantilla y ficha de jugador ----
if (jugadorConFoto) {
  const clubBtn = page.locator(`[data-db="club:${jugadorConFoto.club}"]`).first();
  if (!(await clubBtn.count())) errors.push('no aparece el club ' + jugadorConFoto.clubNombre + ' en la rejilla');
  else {
    await clubBtn.click();
    await page.waitForTimeout(1500);
    await page.locator('[data-db="squad"]').first().click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${outDir}/media-plantilla.png` });
    // la plantilla monta avatarFoto en cada fila: el positivo la lleva, y
    // cargada de verdad (naturalWidth); el negativo no tiene elemento img
    const enPlantilla = await page.evaluate(({ pos, neg }) => {
      const lee = (qid) => {
        const b = document.querySelector(`[data-db="player:${qid}"]`);
        if (!b) return { presente: false };
        const img = b.querySelector('img.db-avfoto');
        return { presente: true, img: !!img, cargada: !!(img && img.naturalWidth > 0) };
      };
      return { positivo: lee(pos), negativo: lee(neg) };
    }, { pos: jugadorConFoto.qid, neg: jugadorSinFoto && jugadorSinFoto.club === jugadorConFoto.club ? jugadorSinFoto.qid : '__no__' });
    console.log('fila del positivo en plantilla:', JSON.stringify(enPlantilla.positivo));
    if (!enPlantilla.positivo.presente) errors.push('no aparece la fila del jugador con foto en la plantilla');
    else {
      if (!enPlantilla.positivo.img) errors.push('la fila del jugador CON foto no monta img.db-avfoto en la plantilla');
      else if (!enPlantilla.positivo.cargada) errors.push('la img.db-avfoto de la plantilla no llegó a cargar (naturalWidth 0: ¿webp roto?)');
    }
    if (enPlantilla.negativo.presente && enPlantilla.negativo.img) errors.push('la fila del jugador SIN foto monta img.db-avfoto en la plantilla (índice incoherente)');

    // abrir la ficha del positivo
    const plBtn = page.locator(`[data-db="player:${jugadorConFoto.qid}"]`).first();
    if (!(await plBtn.count())) errors.push('no aparece el botón del jugador con foto en la plantilla');
    else {
      await plBtn.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${outDir}/media-ficha.png` });
      // reintento corto por si la imagen aún negocia la carga
      let ficha = await page.evaluate(() => {
        const img = document.querySelector('.db-photo img.db-avfoto');
        return { img: !!img, cargada: !!(img && img.naturalWidth > 0), src: img ? img.getAttribute('src') : '' };
      });
      if (ficha.img && !ficha.cargada) {
        await page.waitForTimeout(1500);
        ficha = await page.evaluate(() => {
          const img = document.querySelector('.db-photo img.db-avfoto');
          return { img: !!img, cargada: !!(img && img.naturalWidth > 0), src: img ? img.getAttribute('src') : '' };
        });
      }
      console.log('ficha del positivo:', JSON.stringify(ficha));
      if (!ficha.img) errors.push('la ficha del jugador CON foto no monta img.db-avfoto (onerror la retiró: ¿webp roto o ruta incorrecta?)');
      else {
        if (!ficha.cargada) errors.push('la foto de la ficha no carga (naturalWidth 0)');
        if (!ficha.src.includes(`media/jugadores/${jugadorConFoto.qid}.webp`)) errors.push('el src de la foto no apunta al webp del qid: ' + ficha.src);
      }
    }
  }
}

// ---- control negativo de ficha: sin foto queda el avatar vectorial ----
if (jugadorSinFoto) {
  // navegar a la plantilla de su club subiendo por data-db="back" si hace falta
  let enRejilla = (await page.locator(`[data-db="club:${jugadorSinFoto.club}"]`).count()) > 0;
  for (let i = 0; i < 5 && !enRejilla; i++) {
    await page.locator('[data-db="back"]').first().click().catch(() => {});
    await page.waitForTimeout(700);
    enRejilla = (await page.locator(`[data-db="club:${jugadorSinFoto.club}"]`).count()) > 0;
  }
  if (!enRejilla) errors.push('no se pudo volver a la rejilla para el control negativo de foto');
  else {
    await page.locator(`[data-db="club:${jugadorSinFoto.club}"]`).first().click();
    await page.waitForTimeout(1200);
    await page.locator('[data-db="squad"]').first().click();
    await page.waitForTimeout(1000);
    const plBtn2 = page.locator(`[data-db="player:${jugadorSinFoto.qid}"]`).first();
    if (!(await plBtn2.count())) errors.push('no aparece el botón del jugador sin foto en la plantilla');
    else {
      await plBtn2.click();
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${outDir}/media-ficha-sinfoto.png` });
      const neg = await page.evaluate(() => {
        const foto = document.querySelector('.db-photo');
        return {
          hayFigura: !!foto,
          imgs: foto ? foto.querySelectorAll('img.db-avfoto').length : -1,
          svg: foto ? foto.querySelectorAll('svg').length : -1,
        };
      });
      console.log('ficha del negativo:', JSON.stringify(neg));
      if (neg.imgs !== 0) errors.push('la ficha del jugador SIN foto monta img.db-avfoto: el índice miente o el fallback no retira');
      if (neg.hayFigura && neg.svg < 1) errors.push('la ficha del jugador sin foto no muestra el avatar SVG de fallback');
    }
  }
}

console.log('\n=== RESULTADO ===');
if (errors.length) {
  console.log('ERRORES:');
  errors.forEach((e) => console.log('  -', e));
  process.exit(1);
}
console.log('OK: las fotos y escudos publicados llegan a la Base de datos, cargan de verdad y los huecos caen al arte vectorial');
await browser.close();
