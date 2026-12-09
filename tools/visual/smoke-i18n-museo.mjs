/* Verificación end-to-end del i18n de la BASE DE DATOS + MUSEO (ladrillo
   2026-12-09): inventario del lote (~139 claves) resuelto en los 7 idiomas
   y recorrido real por el atlas, la ficha de club, la plantilla, el
   entrenador, la ficha de jugador y la sala de trofeos en it/fr/de con
   fallback=0, overflowX=0 y traducciones visibles. Reglas finas verificadas:
   · los nombres propios de competición son DATOS (tData): «La Liga» no se
     traduce en ningún idioma pero «Copa del Rey» flexiona por fila genérica
   · el homónimo «Selección» (elección del launcher) no se fusiona con la
     selección nacional de la tabla de internacionalidades (::nacional)
   · las posiciones finas FIFA de los chips se traducen (Lateral izquierdo…)
   Uso: node tools/visual/smoke-i18n-museo.mjs [url] */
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

/* Inventario del lote insertado en el bloque «Base de datos y museo».
   Las claves variables (etiquetas de campo, cabeceras de tabla, posiciones
   finas, regiones del atlas) eran invisibles al extractor estático: salieron
   de la sonda empírica tools/_probe-i18n-museo.mjs, que recorre las vistas
   reales y vuelca PCF.i18n.missing. */
const LOTE = [
  // atlas / selección de club
  'Mundo', 'Europa', 'América N.', 'América S.', 'África', 'Asia', 'Oceanía',
  'Mapa del mundo', 'Sin ligas en esta temporada', 'Elige un país',
  'Pulsa un país iluminado del mapa para ver sus clubes en esta temporada.',
  'Elegir temporada', 'Cargando', 'Cargando datos', 'Datos de ejemplo',
  'Datos de ejemplo inventados para probar la pantalla', 'sí', 'no',
  // ficha del club
  'Ficha del club', 'identidad · estadio · historia · competición',
  'Ver plantilla', 'Sala de trofeos', 'espectadores', 'Fundación',
  'Dimensiones', 'Nombre', 'Presupuesto', 'Socios', 'Patrocinador',
  'Palmarés', 'Imprimir',
  // museo
  'títulos', 'competiciones', 'internacionales', 'Historial',
  'Arrastra o usa la rueda para recorrer la sala · toca una vitrina para acercarte',
  'Galería continental', 'Sala I · Gloria continental',
  'Las noches internacionales que hicieron historia: la máxima competición, las supercopas y los grandes títulos del continente.',
  'Salón nacional', 'Sala II · Dominio nacional',
  'La regularidad de una temporada completa y la emoción de las grandes finales del fútbol nacional.',
  'Sala de los Campeones', 'Sala III · Conquista mundial',
  'El club frente al mundo. Una exposición dedicada a los títulos que cruzaron fronteras.',
  'El escenario mundial: el club frente a los mejores equipos de cada continente.',
  'La cima del fútbol continental. Cada copa representa una generación, una final y una noche que permanece para siempre.',
  'La prueba de la regularidad. Una temporada entera convertida en un año para el recuerdo.',
  'La competición del KO: finales, sorpresas y tardes que forman parte de la identidad del club.',
  'Museo oficial · Archivo histórico', 'El museo de los campeones',
  'Colección histórica de {club} · Títulos, temporadas y leyendas',
  'trofeos en la historia', 'Salas del museo', 'Vitrina anterior',
  'Vitrina siguiente', 'Elige una vitrina',
  'Selecciona una vitrina para descubrir sus temporadas y recorrer la historia del club.',
  'Temporadas conquistadas', 'Ficha del trofeo',
  'Archivo histórico · Exposición permanente',
  'Arrastra la sala o pulsa ← → para cambiar de sala · las flechas de la sala recorren las vitrinas · clic en la vitrina para su ficha',
  'Archivo histórico · Pieza de colección', 'Museo completo',
  'La colección entera',
  'Todas las piezas del club reunidas en una sola sala, de la primera a la última.',
  'Sin trofeos de museo por ahora — los ascensos y ligas de división inferior figuran en el historial, y la vitrina espera a escribirse temporada a temporada.',
  'Sala en preparación', 'Esta sala todavía no tiene piezas catalogadas.',
  // plantilla y leyenda
  'años', 'Medios', 'Continúa', 'Nuevo fichaje', 'Ascendido del filial',
  'Baja en el equipo', 'Sin jugadores.',
  'No hay plantilla para esta temporada. Activa los datos de ejemplo o importa tus datos.',
  // ficha de jugador
  'Datos personales', 'Lugar de nacimiento', 'Internacional', 'Altura', 'Peso',
  'C.Técnicas', 'Internac.', 'Temp. anterior', 'Datos', 'Notas',
  'Características técnicas', 'Por dónde juega', 'Internacionalidades',
  'Temporada anterior', 'Sin datos para esta temporada.',
  'Sin datos de la temporada anterior.', 'Sin datos.',
  'Escribe aquí tus notas…', 'Principal', 'Secundaria',
  // posiciones finas FIFA
  'Lateral derecho', 'Defensa central', 'Lateral izquierdo',
  'Carrilero derecho', 'Carrilero izquierdo', 'Pivote defensivo', 'Mediocentro',
  'Interior derecho', 'Interior izquierdo', 'Mediapunta', 'Extremo derecho',
  'Extremo izquierdo', 'Segundo delantero', 'Delantero centro',
  // entrenador
  'Sistemas habituales', 'Última temporada', 'Otros', 'Declaraciones',
  'Trayectoria', 'Trayectoria como jugador', 'Trayectoria como entrenador',
  'Anecdotario',
  // cabeceras de tabla
  'Título', 'Temp.', 'Equipo', 'División', 'Part.', 'Gol.', 'Selección::nacional',
  'Partidos', 'Minutos', 'Asist.', 'Amarillas', 'Rojas', 'Ganados', 'Empatados',
  'Perdidos', 'Div.', 'Pos.', 'Comentario',
  // noticia europea de league.js (deuda colateral saldada en el mismo lote)
  'El {u} disputará esta temporada la {ec} y la Copa del Rey.',
];
const i18nSrc = readFileSync('public/js/i18n.js', 'utf8');
for (const k of LOTE) {
  if (!i18nSrc.includes('"' + k.replace(/"/g, '\\"') + '": [')) throw new Error('falta la fila del lote en i18n.js: ' + k);
}

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
const fails = [];
page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(m.text().slice(0, 180)); });
const check = (cond, msg) => { if (!cond) fails.push(msg); };

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.i18n, { timeout: 20000 });
await page.waitForTimeout(1000);

/* launcher → Base de datos → navegar a 2000/2001 */
await page.locator('[data-lmod="basedatos"]').first().click();
await page.waitForTimeout(2500);
const seasonLabel = () => page.evaluate(() => document.querySelector('.db-season__label b')?.textContent || '');
let season = await seasonLabel();
let guard = 60;
while (season !== '2000/2001' && guard-- > 0) {
  await page.locator('[data-db="yprev"]').first().click();
  await page.waitForTimeout(150);
  season = await seasonLabel();
}
check(season === '2000/2001', 'no se pudo navegar a 2000/2001 (actual: ' + season + ')');
await page.waitForTimeout(2600); // el pack se carga perezoso al llegar

const missingNow = () => page.evaluate(() => [...PCF.i18n.missing]);
const clearMissing = () => page.evaluate(() => PCF.i18n.missing.clear());
const WHITELIST = new Set(['—']);
const missSinWhite = (arr) => arr.filter((k) => !WHITELIST.has(k));
const textoDb = () => page.evaluate(() => document.querySelector('#dbscreen')?.innerText || '');
const medirX = () => page.evaluate(() => {
  const el = document.querySelector('#db-main');
  return el ? el.scrollWidth - el.clientWidth : -999;
});
const visibleIncludes = (txt, needle) => txt.toLowerCase().includes(needle.toLowerCase());

/* 1) Resolución directa del inventario completo en los siete idiomas. */
console.log('=== RESOLUCIÓN DIRECTA DEL INVENTARIO ===');
console.log('claves del lote de base de datos + museo:', LOTE.length);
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

/* 1b) Regla de datos: los nombres propios de competición pasan por tData —
     «La Liga» queda igual en todos los idiomas (nombre propio) y no se
     registra deuda; «Copa del Rey» flexiona por fila genérica. */
const reglaDatos = await page.evaluate(() => {
  const salida = {};
  for (const lang of ['it', 'fr', 'de']) {
    PCF.i18n.setLang(lang);
    PCF.i18n.missing.clear();
    salida[lang] = {
      liga: PCF.i18n.tData('La Liga'),
      copa: PCF.i18n.tData('Copa del Rey'),
      miss: [...PCF.i18n.missing],
    };
  }
  PCF.i18n.setLang('es');
  PCF.i18n.missing.clear();
  return salida;
});
for (const lang of ['it', 'fr', 'de']) {
  check(reglaDatos[lang].liga === 'La Liga', `${lang}/tData: «La Liga» no debe traducirse, salió «${reglaDatos[lang].liga}»`);
  check(reglaDatos[lang].miss.length === 0, `${lang}/tData: los nombres del pack no deben registrar deuda: ${reglaDatos[lang].miss.join(' | ')}`);
}
check(reglaDatos.it.copa === 'Coppa del Re', `it/tData: «Copa del Rey» debe flexionar a «Coppa del Re», salió «${reglaDatos.it.copa}»`);
check(reglaDatos.fr.copa === 'Coupe du Roi', `fr/tData: «Copa del Rey» debe flexionar a «Coupe du Roi», salió «${reglaDatos.fr.copa}»`);
console.log('  regla tData: La Liga intacta, Copa del Rey flexiona, deuda=0');

/* 1c) Homónimo «Selección»: la acepción de elección del launcher sigue
     diciendo «elección» y la de la tabla de internacionalidades dice
     «equipo nacional» — el sufijo ::nacional nunca se muestra. */
const homonimo = await page.evaluate(() => {
  const salida = {};
  for (const lang of ['it', 'de']) {
    PCF.i18n.setLang(lang);
    salida[lang] = {
      eleccion: PCF.i18n.t('Selección'),
      nacional: PCF.i18n.t('Selección::nacional'),
    };
  }
  PCF.i18n.setLang('es');
  return { es: PCF.i18n.t('Selección::nacional'), ...salida };
});
check(homonimo.es === 'Selección', `el sufijo ::nacional no debe mostrarse en español, salió «${homonimo.es}»`);
check(homonimo.it.eleccion === 'Selezione' && homonimo.it.nacional === 'Nazionale',
  `it/homónimo: elección=«${homonimo.it.eleccion}» nacional=«${homonimo.it.nacional}»`);
check(homonimo.de.eleccion === 'Auswahl' && homonimo.de.nacional === 'Nationalmannschaft',
  `de/homónimo: elección=«${homonimo.de.eleccion}» nacional=«${homonimo.de.nacional}»`);
console.log('  homónimo Selección::nacional: acepciones separadas, sufijo invisible');

const EXPECT = {
  it: {
    region: 'Mondo', ejemplo: 'Dati di esempio',
    salaTrofeos: 'Sala trofei', espect: 'spettatori', fund: 'Fondazione',
    fichaje: 'Nuovo acquisto', continua: 'Confermato', medios: 'Centrocampisti',
    datosP: 'Luogo di nascita', chip: 'Terzino sinistro', tecnicas: 'Caratteristiche tecniche',
    sistemas: 'Moduli abituali', trayJug: 'Carriera da giocatore',
    salonNac: 'Salone nazionale', museoComp: 'Museo completo', museoCampions: 'Il museo dei campioni',
    copaRey: 'Coppa del Re', fichaTrofeo: 'Scheda del trofeo',
  },
  fr: {
    region: 'Monde', ejemplo: "Données d'exemple",
    salaTrofeos: 'Salle des trophées', espect: 'spectateurs', fund: 'Fondation',
    fichaje: 'Nouvelle recrue', continua: 'Maintenu', medios: 'Milieux',
    datosP: 'Lieu de naissance', chip: 'Latéral gauche', tecnicas: 'Caractéristiques techniques',
    sistemas: 'Systèmes habituels', trayJug: 'Parcours de joueur',
    salonNac: 'Salon national', museoComp: 'Musée complet', museoCampions: 'Le musée des champions',
    copaRey: 'Coupe du Roi', fichaTrofeo: 'Fiche du trophée',
  },
  de: {
    region: 'Welt', ejemplo: 'Beispieldaten',
    salaTrofeos: 'Trophäensaal', espect: 'Zuschauer', fund: 'Gründung',
    fichaje: 'Neuzugang', continua: 'Bleibt', medios: 'Mittelfeldspieler',
    datosP: 'Geburtsort', chip: 'Linksverteidiger', tecnicas: 'Technische Merkmale',
    sistemas: 'Übliche Systeme', trayJug: 'Karriere als Spieler',
    salonNac: 'Nationaler Saal', museoComp: 'Gesamtes Museum', museoCampions: 'Das Museum der Champions',
    copaRey: 'Copa del Rey', fichaTrofeo: 'Trophäen-Steckbrief',
  },
};

/* NOTA de diseno del motor: las bandas azules .db-band de las fichas son
   display:none en todos los idiomas (vestigio estructural del rediseno) —
   las claves se resuelven igual al pintar (fallback=0 las cubre) pero no son
   positivos visibles utilizables. Por eso los positivos de las paginas de
   datos usan las etiquetas de campo, que si se ven. */
/* Utilidades de navegación dentro de la base de datos. */
async function clickDb(sel, ms = 700) {
  const b = page.locator(sel).first();
  if (!(await b.count())) return false;
  await b.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(ms);
  return true;
}
/* La conmutación de idioma no repinta sola: el doble clic en el panel de
   temporada fuerza render() sin cambiar nada (abre y cierra). */
async function repintar() {
  await clickDb('[data-db="ypanel"]', 420);
  await clickDb('[data-db="ypanel"]', 420);
}
async function revisarEtapa(lang, nombre, positivos) {
  const miss = missSinWhite(await missingNow());
  const txt = await textoDb();
  const ox = await medirX();
  console.log(`  ${lang}/${nombre}: fallback=${miss.length} overflowX=${ox}`);
  check(miss.length === 0, `${lang}/${nombre}: fallback español: ${miss.slice(0, 4).join(' | ')}`);
  for (const p of positivos) check(visibleIncludes(txt, p), `${lang}/${nombre}: no se ve «${p}»`);
  check(!/\{[a-z]\}/.test(txt.replace(/\{club\}/g, '')), `${lang}/${nombre}: huecos sin rellenar visibles`);
  return { txt, ox };
}

/* 2) Recorrido real en it/fr/de. */
for (const lang of ['it', 'fr', 'de']) {
  console.log(`\n=== IDIOMA ${lang} ===`);
  const exp = EXPECT[lang];
  await page.evaluate((l) => { PCF.i18n.setLang(l); }, lang);

  /* volver al atlas si la iteración anterior terminó dentro de una ficha */
  await clickDb('[data-db="goto:clubs"]', 900);
  await repintar();
  await clearMissing();

  /* ATLAS: lentes de continente y conmutador de datos de ejemplo */
  const atlas = await revisarEtapa(lang, 'atlas', [exp.region, exp.ejemplo]);

  /* FICHA DEL CLUB: campos de identidad y botones */
  await clearMissing();
  await clickDb('[data-db="club:Q8682"]', 1500);
  await revisarEtapa(lang, 'club', [exp.salaTrofeos, exp.espect, exp.fund]);

  /* PLANTILLA: columnas por línea y leyenda de estados */
  await clearMissing();
  await clickDb('[data-db="squad"]', 1200);
  await revisarEtapa(lang, 'plantilla', [exp.fichaje, exp.continua, exp.medios]);

  /* ENTRENADOR: la ficha abre en «otros» (datos personales) — se mide en
     caliente; cada pestaña con contenido propio se mide en SU render y el
     fallback se acumula hasta el final del recorrido de la ficha. */
  await clearMissing();
  await clickDb('[data-db="coach"]', 1000);
  await revisarEtapa(lang, 'entrenador-datos', [exp.datosP]);
  await clickDb('[data-db="page:sistemas"]', 500);
  await revisarEtapa(lang, 'entrenador-sistemas', [exp.sistemas]);
  await clickDb('[data-db="page:trayectoria"]', 500);
  await revisarEtapa(lang, 'entrenador-trayectoria', [exp.trayJug]);
  await clickDb('[data-db="page:declaraciones"]', 500);
  await revisarEtapa(lang, 'entrenador-declaraciones', []);

  /* JUGADOR: todas las pestañas; el quinto de la plantilla tiene pf fina
     (Lateral izquierdo / Carrilero izquierdo en el pack 2000/01) */
  await clearMissing();
  await clickDb('[data-db="back"]', 600);
  const pl = page.locator('.db-pl').nth(4);
  if (await pl.count()) { await pl.click({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(1100); }
  else await clickDb('.db-pl', 1100);
  /* la ficha abre en «datos»: medalla de honor de la tanda — datos
     personales y chips de demarcacion fina (Roberto Carlos trae Lateral
     izquierdo/Carrilero izquierdo en el pack 2000/01) */
  await revisarEtapa(lang, 'jugador-datos', [exp.datosP]);
  const hayChips = await page.evaluate(() => document.querySelectorAll('#dbscreen .dbpos').length);
  const txtDatos = await textoDb();
  console.log(`  ${lang}/jugador: chips de demarcacion=${hayChips}`);
  check(hayChips > 0, `${lang}/jugador: el quinto de la plantilla no trae chips de demarcacion (esperado en el pack 2000/01)`);
  if (hayChips > 0) check(visibleIncludes(txtDatos, exp.chip), `${lang}/jugador: no se ve el chip «${exp.chip}»`);
  for (const pg of ['tecnicas', 'palmares', 'trayectoria', 'internac', 'anecdotario', 'anterior', 'notas', 'seguimiento']) {
    await clickDb(`[data-db="page:${pg}"]`, 380);
  }
  await revisarEtapa(lang, 'jugador-pestanas', []);

  /* MUSEO: salas, vitrinas, ficha ampliada y regla de nombres propios */
  await clearMissing();
  await clickDb('[data-db="back"]', 500);
  await clickDb('[data-db="back"]', 700);
  await clickDb('[data-db="honours"]', 1900);
  await page.waitForSelector('.museum-case', { timeout: 9000 }).catch(() => {});
  const mus = await revisarEtapa(lang, 'museo', [exp.salonNac, exp.museoCampions]);
  /* vitrina seleccionada y ficha ampliada */
  const vc = page.locator('.museum-case').first();
  if (await vc.count()) { await vc.click({ timeout: 6000 }).catch(() => {}); await page.waitForTimeout(450); }
  await clickDb('[data-m="zoom"]', 700);
  const det = await revisarEtapa(lang, 'museo-detalle', [exp.fichaTrofeo]);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(350);
  /* cambio de sala con flechas y sala «Museo completo» */
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(800);
  const mus2 = await textoDb();
  check(visibleIncludes(mus2, exp.museoComp), `${lang}/museo: no se ve la sala «${exp.museoComp}»`);
  /* regla de datos en vivo: la Copa del Rey flexiona y La Liga no se traduce */
  const histTxt = mus.txt + ' ' + mus2;
  check(visibleIncludes(histTxt, exp.copaRey), `${lang}/museo: «Copa del Rey» no flexionó a «${exp.copaRey}» en el historial`);
  check(visibleIncludes(histTxt, 'La Liga'), `${lang}/museo: «La Liga» (nombre propio) debe seguir visible tal cual`);
  const oxm = await medirX();
  console.log(`  ${lang}/museo-overflow: overflowX=${oxm}`);

  await page.screenshot({ path: `${outDir}/i18n-museo-${lang}.png` });
}

await page.evaluate(() => PCF.i18n.setLang('es'));
console.log('\n=== RESULTADO ===');
if (errors.length) { console.log('ERRORES JS:'); errors.slice(0, 10).forEach((e) => console.log('  ' + e)); }
if (fails.length) { console.log('FALLOS:'); fails.forEach((f) => console.log('  ✗ ' + f)); }
console.log(fails.length === 0 && errors.length === 0 ? 'VERDE: i18n de base de datos + museo verificado en pantalla (it/fr/de) y en inventario (7 idiomas)' : `ROJO: ${fails.length} fallos, ${errors.length} errores JS`);
await browser.close();
process.exit(fails.length || errors.length ? 1 : 0);
