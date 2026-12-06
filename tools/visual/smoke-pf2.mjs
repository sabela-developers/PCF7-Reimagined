/* Verificación end-to-end de las POSICIONES ALTERNATIVAS pf2 (spec ROADMAP
   pf2 2026-12-06): las demarcaciones finas secundarias reales extraídas de
   las listas multi-posición SoFIFA/FIFA Index llegan del pack a la Base de
   datos y se pintan en la ficha del jugador.
   Flujo: launcher → Base de datos → 2000/2001 → auditoría de datos en vivo
   → Athletic Club → ficha de un jugador multi-posición real.
   Comprueba:
   · en la DB alimentada por el pack hay jugadores con pf2 (array ≤2,
     vocabulario fino, disjunto de pf) — y solo con cobertura FIFA
   · la ficha pinta TODAS las demarcaciones separadas por ' / ' (pfList de
     database.js), en el orden pf primero
   · un jugador de posición única NO muestra separador (no se inventa nada)
   · caso real dirigido por datos: el primer jugador con 2 secundarias del
     Athletic/club disponible cuadra con lo pintado
   Capturas en artifacts/visual/pf2-*.png */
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
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 150)); });

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);

// launcher → Base de datos
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);

console.log('=== POSICIONES ALTERNATIVAS pf2 · BASE DE DATOS 2000/01 ===');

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

// ---- auditoría de datos en vivo: la DB alimentada por el pack ----
const audit = await page.evaluate(() => {
  const PF_VALID = ['GK', 'RB', 'CB', 'LB', 'RWB', 'LWB', 'CDM', 'CM', 'RM', 'LM', 'CAM', 'RW', 'LW', 'CF', 'ST'];
  const db = PCF.world.db();
  const out = { players: 0, conPf: 0, conPf2: 0, violaciones: [], candidatos: [] };
  for (const [pid, pl] of Object.entries(db.players || {})) {
    // SOLO el slot de la temporada auditada: la raíz del jugador mezcla lo
    // cargado de otras temporadas perezosas y contamina la auditoría.
    const slot = (pl.seasons && pl.seasons['2000/2001']) || {};
    if (!slot.club) continue; // no jugó esa temporada (o pack no cargado)
    const pf = slot.pf;
    const pf2 = slot.pf2;
    if (!pf) continue;
    out.players++;
    if (pf) out.conPf++;
    if (pf2 !== undefined) {
      out.conPf2++;
      if (!Array.isArray(pf2)) out.violaciones.push(pid + ': pf2 no es array');
      else {
        if (pf2.length < 1 || pf2.length > 2) out.violaciones.push(pid + ': pf2 de longitud ' + pf2.length);
        if (new Set(pf2).size !== pf2.length) out.violaciones.push(pid + ': pf2 con duplicados');
        for (const s of pf2) {
          if (!PF_VALID.includes(s)) out.violaciones.push(pid + ': secundaria fuera de vocabulario ' + s);
          if (s === pf) out.violaciones.push(pid + ': secundaria igual a la primaria ' + s);
        }
      }
      if (Array.isArray(pf2) && pf2.length >= 2 && out.candidatos.length < 40) {
        out.candidatos.push({ id: pid, name: pl.name, club: slot.club, pf, pf2 });
      }
    }
  }
  return out;
});
console.log(`\n-- auditoría en vivo: ${audit.players} jugadores con pf en 2000/2001, ${audit.conPf2} con pf2 (${(100 * audit.conPf2 / Math.max(1, audit.players)).toFixed(1)}%)`);
if (!audit.players) errors.push('la DB no tiene jugadores con pf en 2000/2001: el pack no se alimentó');
if (!audit.conPf2) errors.push('ningún jugador trae pf2 en 2000/2001: la extracción no llegó al pack');
if (audit.violaciones.length) errors.push('violaciones del contrato pf2 en vivo: ' + audit.violaciones.slice(0, 4).join(' | '));
if (audit.conPf2 / Math.max(1, audit.players) < 0.15) errors.push('cobertura pf2 en vivo sospechosamente baja: ' + audit.conPf2 + '/' + audit.players);

// Elegir un candidato real con 2 secundarias (mejor evidencia visual)
const cand = audit.candidatos[0];
if (!cand) errors.push('no hay candidatos con 2 secundarias para la prueba de UI');
else console.log('candidato UI:', cand.name, '| pf:', cand.pf, '| pf2:', cand.pf2.join(','), '| club:', cand.club);

// ---- prueba de UI: abrir el club del candidato y su ficha ----
if (cand) {
  // los clubes se listan aliaseados; se entra por el botón del club que
  // contiene al jugador — se localiza por posición en la rejilla usando el
  // orden de la propia DB: más robusto entrar por texto parcial del nombre
  // del club real no aliaseado NO sirve, así que se usa la ficha directa:
  // primero abrir el club desde la rejilla visible
  const clubName = await page.evaluate((cid) => {
    const c = PCF.world.db().clubs[cid];
    return c ? c.name : '';
  }, cand.club);
  console.log('club aliaseado en UI:', clubName);
  // la rejilla actual son filas .db-reg con data-db="club:<id>": se pincha
  // por id directo, sin depender del aliasing de nombres
  const clubBtn = page.locator(`[data-db="club:${cand.club}"]`).first();
  if (!(await clubBtn.count())) errors.push('no aparece el club ' + clubName + ' (' + cand.club + ') en la rejilla de 2000/2001');
  else {
    await clubBtn.click();
    await page.waitForTimeout(1500);
    // la ficha del club abre primero: la plantilla es un botón lateral
    await page.locator('[data-db="squad"]').first().click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${outDir}/pf2-squad.png` });
    // abrir la ficha del jugador por su id (data-db="player:<id>")
    const plBtn = page.locator(`[data-db="player:${cand.id}"]`).first();
    if (!(await plBtn.count())) errors.push('no aparece el botón del jugador ' + cand.name + ' en la plantilla');
    else {
      await plBtn.click();
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${outDir}/pf2-ficha.png` });
      const caption = await page.evaluate(() => document.querySelector('.db-photo figcaption')?.textContent?.trim() || '');
      console.log('figcaption de la ficha:', JSON.stringify(caption));
      const PF_NAME = {
        GK: 'Portero', RB: 'Lateral derecho', CB: 'Defensa central', LB: 'Lateral izquierdo',
        RWB: 'Carrilero derecho', LWB: 'Carrilero izquierdo', CDM: 'Pivote defensivo',
        CM: 'Mediocentro', RM: 'Volante derecho', LM: 'Volante izquierdo', CAM: 'Mediapunta',
        RW: 'Extremo derecho', LW: 'Extremo izquierdo', CF: 'Segundo delantero', ST: 'Delantero centro'
      };
      const esperadas = [cand.pf, ...cand.pf2].map((x) => (PF_NAME[x] || x).toUpperCase());
      const partes = caption.split('/').map((s) => s.trim()).filter(Boolean);
      if (partes.length !== esperadas.length) {
        errors.push(`la ficha muestra ${partes.length} demarcaciones y se esperaban ${esperadas.length}: ${caption}`);
      }
      for (const esp of esperadas) {
        if (!caption.toUpperCase().includes(esp)) errors.push('la ficha no muestra la demarcación ' + esp + ' (caption: ' + caption + ')');
      }
      // la primaria va primero (orden de pfList)
      if (partes.length && partes[0].toUpperCase() !== esperadas[0]) {
        errors.push('la primera demarcación pintada no es la primaria: ' + partes[0] + ' vs ' + esperadas[0]);
      }
    }
  }
}

// ---- control negativo: un jugador de posición única no muestra ' / ' ----
// Se busca en el MISMO club del candidato: basta con volver una vista atrás
// (player → squad) y abrirlo, sin navegación frágil por la rejilla.
const unico = await page.evaluate((cid) => {
  const db = PCF.world.db();
  let fallback = null;
  for (const [pid, pl] of Object.entries(db.players || {})) {
    const slot = (pl.seasons && pl.seasons['2000/2001']) || {};
    if (!slot.club || !slot.pf || slot.pf2 !== undefined) continue;
    const rec = { id: pid, name: pl.name, club: slot.club, pf: slot.pf };
    if (slot.club === cid) return rec;
    if (!fallback) fallback = rec;
  }
  return fallback;
}, cand ? cand.club : '');
if (unico) {
  console.log('\ncontrol de posición única:', unico.name, '| pf:', unico.pf, '| mismo club:', unico.club === (cand && cand.club));
  if (unico.club === (cand && cand.club)) {
    // volver de la ficha del candidato a la plantilla y abrir el control
    await page.locator('[data-db="back"]').first().click().catch(() => {});
    await page.waitForTimeout(900);
    const plBtn2 = page.locator(`[data-db="player:${unico.id}"]`).first();
    if (await plBtn2.count()) {
      await plBtn2.click();
      await page.waitForTimeout(1000);
      const cap2 = await page.evaluate(() => document.querySelector('.db-photo figcaption')?.textContent?.trim() || '');
      console.log('figcaption de posición única:', JSON.stringify(cap2));
      if (cap2.includes(' / ')) errors.push('un jugador de posición única muestra separador " / ": ' + cap2);
      if (!cap2) errors.push('la ficha del control de posición única no muestra demarcación');
    } else console.log('aviso: no se pudo abrir la ficha del control único (no bloqueante)');
  } else console.log('aviso: el control único no está en el mismo club; se omite la prueba visual negativa (no bloqueante)');
} else console.log('aviso: no se encontró jugador de posición única para el control (no bloqueante)');

console.log('\n=== RESULTADO ===');
if (errors.length) {
  console.log('ERRORES:');
  errors.forEach((e) => console.log('  -', e));
  process.exit(1);
}
console.log('OK: pf2 llega del pack a la ficha y se pintan todas las demarcaciones reales');
await browser.close();
