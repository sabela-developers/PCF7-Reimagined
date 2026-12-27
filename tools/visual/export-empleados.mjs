/* Exporta EMPLEADOS como página FUNCIONAL autocontenida en Descargas:
   no capturas — el DOM real de cada estado + un runtime que reproduce
   los flujos (ficha por pestañas, árbol con detalle/zoom/filtro,
   despedir con appcf, bolsa con armado, investigación, contratación).
   Uso: node tools/visual/export-empleados.mjs [url] [dirSalida] */
import { existsSync } from 'node:fs';
import { writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const executablePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean).find((c) => existsSync(c));

const url = process.argv[2] || 'http://127.0.0.1:5194/';
const outDir = process.argv[3] || 'C:/Users/jquin/Downloads';
const OUT = join(outDir, 'empleados-demo.html');
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.PCF && PCF.league, { timeout: 20000 });
await page.waitForTimeout(1000);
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
await page.locator('[data-nav="empleados"], .row', { hasText: /Empleados|empleados/ }).first().click();
await page.waitForTimeout(1200);
await page.waitForFunction(() => !document.querySelector('#screen').hidden);

/* ---------- utilidades de captura ---------- */
const absFn = `(function absolutize(root, base){
  for (const e of root.querySelectorAll('[src],[href]')) for (const a of ['src','href']) {
    const v = e.getAttribute(a);
    if (v && !/^(https?:|data:|#)/.test(v)) e.setAttribute(a, new URL(v, base).href);
  }
  for (const e of root.querySelectorAll('[style]'))
    e.setAttribute('style', e.getAttribute('style').replace(/url\\((['"]?)(?!https?:|data:)([^'")]+)\\1\\)/g,
      (m,q,u)=>'url('+q+new URL(u,base).href+q+')'));
  return root; })`;

const grabOuter = (sel) => page.evaluate(({ sel, absFn, base }) => {
  const el = document.querySelector(sel);
  if (!el) return null;
  const c = el.cloneNode(true);
  eval(absFn)(c, base);
  return c.outerHTML;
}, { sel, absFn, base: url });

const grabModal = () => page.evaluate(({ absFn, base }) => {
  const m = document.querySelector('#modal');
  const b = document.querySelector('#modal-body');
  const c = b.cloneNode(true);
  eval(absFn)(c, base);
  return {
    tag: document.querySelector('#modal-tag').textContent,
    title: document.querySelector('#modal-title').textContent,
    body: c.innerHTML,
    cls: m.dataset.xcls || '',
  };
}, { absFn, base: url });

const skin = await page.evaluate(() => {
  let css = '';
  for (const s of document.styleSheets) {
    try { for (const r of s.cssRules) css += r.cssText + '\n'; } catch (e) {}
  }
  const cs = getComputedStyle(document.documentElement);
  let vars = '';
  for (const p of cs) if (p.startsWith('--')) vars += `${p}:${cs.getPropertyValue(p)};`;
  return { css, vars, bodyClass: document.body.className, lang: document.documentElement.lang || 'es' };
});

/* URLs relativas (p. ej. --stadium-photo) → absolutas del server: el
   fichero en Descargas no tiene base relativa válida. */
const absUrl = (txt) => txt.replace(/url\((['"]?)(?!https?:|data:|#)([^'")]+)\1\)/g,
  (m, q, u) => 'url(' + q + new URL(u, url).href + q + ')');
skin.css = absUrl(skin.css);
skin.vars = absUrl(skin.vars);

/* Tipografías de la casa (las mismas familias que index.html carga de
   Google Fonts): se embeben como data-URI para que el demo se vea
   idéntico aunque esté offline. */
async function embedFonts() {
  const css2 = 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;500;600;700'
    + '&family=Inter:wght@400;500;600;700&family=Orbitron:wght@600;700;800'
    + '&family=Rajdhani:wght@400;500;600;700&display=swap';
  const ua = { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36' } };
  let css = await (await fetch(css2, ua)).text();
  const urls = [...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map((m) => m[1]))];
  for (const u of urls) {
    const buf = Buffer.from(await (await fetch(u, ua)).arrayBuffer());
    css = css.split(u).join('data:font/woff2;base64,' + buf.toString('base64'));
  }
  return css;
}
const fontsCss = await embedFonts();

const D = {
  scr: await grabOuter('#screen'),
  modalSkel: await grabOuter('#modal'),
  roles: {},
  ficha: {}, det: {}, meta: {}, lay: {},
  card: {}, cardRes: {}, vac: {}, hcard: {},
  appcf: {}, appcfH: {}, appcfC: {},
  bolsa: {}, arms: {}, cands: {}, comp: {},
  strip: {}, resnote: {}, sal: {},
  hficha: {}, hdet: {}, hmeta: {}, hlay: {},
  noteRes: null, vacmod: null,
};

const filledRoles = await page.$$eval('#screen [data-open="empleado"]', (els) => els.map((e) => e.getAttribute('data-arg')));
const vacantRoles = await page.$$eval('#screen [data-open="contratar"]', (els) => els.map((e) => e.getAttribute('data-arg')));
filledRoles.forEach((r) => (D.roles[r] = 't'));
vacantRoles.forEach((r) => (D.roles[r] = null));
console.log('ocupados:', filledRoles.length, '· vacantes:', vacantRoles.length);

const modalWait = async (open) => {
  if (open === false) await page.waitForFunction(() => document.querySelector('#modal').hidden, null, { timeout: 8000 });
  else await page.waitForFunction(() => !document.querySelector('#modal').hidden, null, { timeout: 8000 });
};

const closeModal = async () => {
  await page.locator('#modal .modal__close').first().click();
  await modalWait(false);
};

/* ---------- ROLES OCUPADOS ---------- */
for (const role of filledRoles) {
  console.log('ocupado:', role);
  const emp = await page.evaluate((r) => {
    const e = PCF.league.state.staff2[r];
    return e ? { name: e.name, salary: e.salary } : null;
  }, role);
  D.sal[role] = emp;

  // ficha
  await page.locator(`#screen [data-open="empleado"][data-arg="${role}"]`).click();
  await modalWait();
  await page.waitForTimeout(500);
  D.ficha[role] = await grabModal();
  D.card[role] = await grabOuter(`.empcard[data-role="${role}"]`);

  // árboles: detalle por nodo + metadatos
  await page.locator('#modal [data-action="emp-tab"][data-arg="arboles"]').click();
  await page.waitForTimeout(500);
  const nids = await page.$$eval('#modal .emptree__node', (els) => els.map((e) => e.getAttribute('data-arg')));
  D.det[role] = {}; D.meta[role] = {};
  for (const nid of nids) {
    await page.locator(`#modal .emptree__node[data-arg="${nid}"]`).click();
    await page.waitForTimeout(200);
    D.det[role][nid] = await grabOuter('#modal .emptree__detail');
  }
  const meta = await page.evaluate((r) => {
    const T = window.STAFFTREE;
    const out = { lay: null, nodes: {} };
    const cv = document.querySelector('#modal .emptree__canvas');
    if (cv) out.lay = { W: parseFloat(cv.style.width), H: parseFloat(cv.style.height) };
    document.querySelectorAll('#modal .emptree__node').forEach((n) => {
      const nid = n.getAttribute('data-arg');
      const st = (n.className.match(/emptree__node--(\S+)/) || [])[1] || '';
      out.nodes[nid] = { st, tier: (T && T.nodes[nid] && T.nodes[nid].tier) || '', x: parseFloat(n.style.left), y: parseFloat(n.style.top) };
    });
    return out;
  }, role);
  D.lay[role] = meta.lay; D.meta[role] = meta.nodes;

  // appcf de despido
  await page.locator('#modal [data-action="fire-staff"]').first().click();
  await page.waitForFunction(() => !!document.querySelector('.appcf'));
  await page.waitForTimeout(200);
  D.appcf[role] = await grabOuter('.appcf');
  await page.locator('.appcf [data-appcf="no"]').click();
  await page.waitForFunction(() => !document.querySelector('.appcf'));

  // vista «Comparar con el mercado» del titular
  await page.locator('#modal [data-open="contratar"]').first().click();
  await page.waitForTimeout(600);
  D.comp[role] = await grabModal();
  await closeModal();

  // investigación: arrancar el primer nodo disponible y capturar strip/row/note
  await page.locator(`#screen [data-open="empleado"][data-arg="${role}"]`).click();
  await modalWait();
  await page.waitForTimeout(400);
  await page.locator('#modal [data-action="emp-tab"][data-arg="arboles"]').click();
  await page.waitForTimeout(400);
  let resNid = null;
  for (const nid of nids) {
    await page.locator(`#modal .emptree__node[data-arg="${nid}"]`).click();
    await page.waitForTimeout(200);
    const btn = page.locator('#modal .emptree__detail [data-action="start-research"]:not([disabled])');
    if (await btn.count()) { resNid = nid; break; }
  }
  if (resNid) {
    await page.locator(`#modal .emptree__detail [data-action="start-research"][data-arg="${role}:${resNid}"]`).click();
    await page.waitForTimeout(600);
    D.strip[role] = await grabOuter('#modal .empinv--strip');
    D.resnote = await grabOuter('#modal .empinv__note');
    await closeModal();
    D.cardRes[role] = await grabOuter(`.empcard[data-role="${role}"]`);
    // cancel con progreso inyectado → variante «se pierde el progreso»
    await page.evaluate((r) => {
      const rs = PCF.league.state.staff2[r].research;
      rs.leftWeeks = Math.max(0, rs.totalWeeks - 1);
    }, role);
    await page.locator(`#screen [data-open="empleado"][data-arg="${role}"]`).click();
    await modalWait();
    await page.waitForTimeout(300);
    await page.locator('#modal [data-action="cancel-research"]').first().click();
    await page.waitForFunction(() => !!document.querySelector('.appcf'));
    D.appcfC[role] = await grabOuter('.appcf');
    await page.locator('.appcf [data-appcf="yes"]').click(); // cancela de verdad (progreso ficticio)
    await page.waitForFunction(() => !document.querySelector('.appcf'));
    await closeModal();
  } else {
    await closeModal();
  }
}

/* ---------- ROLES VACANTES ---------- */
for (const role of vacantRoles) {
  console.log('vacante:', role);
  await page.evaluate(() => { PCF.league.state.money = 99999999; });
  await page.locator(`#screen [data-open="contratar"][data-arg="${role}"]`).click();
  await modalWait();
  await page.waitForTimeout(500);
  const cards = await grabModal();
  await page.locator('#modal [data-action="emp-cmpmode"][data-arg="cmp"]').click();
  await page.waitForTimeout(500);
  const cmp = await grabModal();
  D.bolsa[role] = { cards, cmp };
  await page.locator('#modal [data-action="emp-cmpmode"][data-arg="cards"]').click();
  await page.waitForTimeout(400);

  // paneles armados de los tres Fichar
  D.arms[role] = [];
  for (let i = 0; i < 3; i++) {
    const btn = page.locator(`#modal .empcand`).nth(i).locator('[data-action="hire-staff"]');
    if (!(await btn.count())) break;
    await btn.click();
    await page.waitForTimeout(300);
    D.arms[role][i] = await page.evaluate((idx) => {
      const box = document.querySelectorAll('#modal .empcand')[idx].querySelector('.empcf');
      return box ? box.innerHTML : '';
    }, i);
  }

  // datos crudos de candidatos para el parcheo de fichajes 1/2
  D.cands[role] = await page.evaluate((r) => {
    const def = window.STAFFDEF && STAFFDEF.ROLES[r];
    const m = PCF.league.staffMarket ? PCF.league.staffMarket(r) : [];
    const mMoney = (n) => {
      const v = Math.round(n / 1e6 * 10) / 10;
      return (v % 1 ? v.toFixed(1).replace('.', ',') : v) + ' M pts';
    };
    return m.map((c) => ({
      name: c.name, age: c.age, spec: c.spec, level: c.level, tag: c.tag,
      salary: c.salary, salTxt: mMoney(c.salary),
      specName: def && def.specs[c.spec] ? def.specs[c.spec].name : '',
      specDesc: def && def.specs[c.spec] ? def.specs[c.spec].desc : '',
      contractYears: c.contractYears != null ? c.contractYears : 3,
      retireAt: c.retireAt, attrs: c.attrs,
    }));
  }, role);

  // fichar de verdad al candidato 0 → card + ficha + árbol reales del fichado
  const b0 = page.locator(`#modal .empcand`).first().locator('[data-action="hire-staff"]');
  await b0.click();
  await page.waitForTimeout(250);
  await b0.click();
  await modalWait(false).catch(() => {});
  await page.waitForTimeout(700);
  D.hcard[role] = await grabOuter(`.empcard[data-role="${role}"]`);
  await page.locator(`#screen [data-open="empleado"][data-arg="${role}"]`).click();
  await modalWait();
  await page.waitForTimeout(400);
  D.hficha[role] = await grabModal();
  await page.locator('#modal [data-action="emp-tab"][data-arg="arboles"]').click();
  await page.waitForTimeout(400);
  const hnids = await page.$$eval('#modal .emptree__node', (els) => els.map((e) => e.getAttribute('data-arg')));
  D.hdet[role] = {}; D.hmeta[role] = {};
  for (const nid of hnids) {
    await page.locator(`#modal .emptree__node[data-arg="${nid}"]`).click();
    await page.waitForTimeout(180);
    D.hdet[role][nid] = await grabOuter('#modal .emptree__detail');
  }
  const hmeta = await page.evaluate(() => {
    const T = window.STAFFTREE;
    const out = { lay: null, nodes: {} };
    const cv = document.querySelector('#modal .emptree__canvas');
    if (cv) out.lay = { W: parseFloat(cv.style.width), H: parseFloat(cv.style.height) };
    document.querySelectorAll('#modal .emptree__node').forEach((n) => {
      const nid = n.getAttribute('data-arg');
      const st = (n.className.match(/emptree__node--(\S+)/) || [])[1] || '';
      out.nodes[nid] = { st, tier: (T && T.nodes[nid] && T.nodes[nid].tier) || '', x: parseFloat(n.style.left), y: parseFloat(n.style.top) };
    });
    return out;
  });
  D.hlay[role] = hmeta.lay; D.hmeta[role] = hmeta.nodes;
  // appcf del fichado (real, con su indemnización)
  await page.locator('#modal [data-action="fire-staff"]').first().click();
  await page.waitForFunction(() => !!document.querySelector('.appcf'));
  D.appcfH[role] = await grabOuter('.appcf');
  // confirmar el despido → la ficha repinta «puesto vacante»
  await page.locator('.appcf [data-appcf="yes"]').click();
  await page.waitForFunction(() => !document.querySelector('.appcf'));
  await page.waitForTimeout(600);
  if (!D.vacmod) D.vacmod = await grabModal();
  await closeModal();
  D.vac[role] = await grabOuter(`.empcard[data-role="${role}"]`);
}

/* vista modal «puesto vacante» genérica por si faltara */
if (!D.vacmod) D.vacmod = { tag: 'Empleado', title: 'Empleados', body: '<p class="note">El puesto está vacante.</p>', cls: '' };

/* ---------- montaje del documento ---------- */
const runtime = `const \$=(s,r=document)=>r.querySelector(s),\$\$=(s,r=document)=>[...r.querySelectorAll(s)];
const TIERS=['fundamentos','intermedio','avanzado','experto','maestria'];
const ST={occ:{},res:{},sel:{},flt:'todos',zoom:{},bolsaRole:null,resDet:{},alias:{},roleName:{}};
Object.keys(D.roles).forEach(r=>ST.occ[r]=D.roles[r]);
const M=\$('#modal'),SCR=\$('#screen');
let appcfCb=null;

function el(html){const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild;}
function tpl(key,role){const m=D[key];if(!m)return null;
  if(m[role]!=null)return m[role];
  const k=Object.keys(m)[0];return k!=null?m[k]:null;}
/* donor role: roles without their own bolsa/fichaje data borrow the first vacant */
function donor(role){return ST.alias[role]||role;}
function showModal(v){if(!v)return;
  \$('#modal-tag').textContent=v.tag;\$('#modal-title').textContent=v.title;
  \$('#modal-body').innerHTML=v.body;
  if(M.dataset.xcls)M.classList.remove(M.dataset.xcls);
  if(v.cls){M.classList.add(v.cls);M.dataset.xcls=v.cls}else delete M.dataset.xcls;
  M.hidden=false;\$('#modal-body').scrollTop=0;}
function closeModal(){closeAppcf();M.hidden=true;}
function closeAppcf(){\$\$('.appcf').forEach(x=>x.remove());appcfCb=null;}
function askAppcf(html,cb){closeAppcf();const x=el(html);document.body.appendChild(x);appcfCb=cb;}
function empCtx(role){const o=ST.occ[role];return o==='t'?'t':(o||null);}
function hiredIdx(role){const o=ST.occ[role];return o&&o[0]==='h'?+o.slice(1):-1;}
function roleNameOf(role){
  if(ST.roleName[role])return ST.roleName[role];
  const c=\$('#screen .empcard[data-role="'+role+'"] .empcard__tab');
  if(c)ST.roleName[role]=c.textContent.trim();
  return ST.roleName[role]||role;}

/* parcheo de fichajes candidato 1/2 y de roles donantes */
function attrBars(attrs){return Object.entries(attrs).sort((a,b)=>b[1].v-a[1].v).slice(0,3)
  .map(([k,a])=>'<div class="emp__attr"><span class="emp__attrk">'+(ATTR[k]||k)+'</span><span class="emp__attrbar"><i style="width:'+Math.round(a.v)+'%"></i><u style="width:'+Math.round(a.pot)+'%"></u></span><b>'+Math.round(a.v)+'</b><small>'+a.pot+'</small></div>').join('');}
function fuerzasTxt(attrs){return Object.entries(attrs).sort((a,b)=>b[1].v-a[1].v).slice(0,2)
  .map(([k,a])=>(ATTR[k]||k)+' <b>'+Math.round(a.v)+'</b>').join(' · ');}

function hiredFicha(role,i){
  const dr=donor(role),v=Object.assign({},D.hficha[dr]);
  const c=D.cands[dr][i],c0=D.cands[dr][0];
  const doc=new DOMParser().parseFromString('<div>'+v.body+'</div>','text/html');
  if(dr!==role){
    const rl=doc.querySelector('.emp__role');
    if(rl)rl.innerHTML=rl.innerHTML.replace(/^[^·]*/,roleNameOf(role).toLowerCase());}
  if(i!==0){
    const nm=doc.querySelector('.emp__name');if(nm)nm.textContent=c.name;
    const meta=doc.querySelector('.emp__meta');
    if(meta)meta.innerHTML=c.age+' años · '+c.salTxt+'/año · contrato '+c.contractYears+' años';
    const spec=doc.querySelector('.emp__spec');if(spec)spec.innerHTML='<b>'+c.specName+'</b> — '+c.specDesc;
    const rl2=doc.querySelector('.emp__role');if(rl2&&c.specName)rl2.innerHTML=rl2.innerHTML.replace(/ · .*\$/,'')+' · '+c.specName;
    const ab=doc.querySelector('.emp__attrs');
    if(ab){const note=ab.querySelector('.emp__attrsnote');
      ab.innerHTML=attrBars(c.attrs)+(note?note.outerHTML:'');}}
  /* re-apuntar los data-arg del rol donante al rol real */
  doc.querySelectorAll('[data-arg]').forEach(e=>{
    if(e.getAttribute('data-arg')===dr)e.setAttribute('data-arg',role);
    else if(e.getAttribute('data-arg').startsWith(dr+':'))e.setAttribute('data-arg',role+':'+e.getAttribute('data-arg').slice(dr.length+1));});
  doc.querySelectorAll('.emptree').forEach(t=>t.dataset.role=role);
  v.body=doc.body.firstElementChild.innerHTML;
  v.title=(i!==0||dr!==role?v.title.replace(/ · .*\$/,''):v.title)+' · '+c.name;
  if(dr!==role)v.title=v.title.replace(/^[^·]*/,roleNameOf(role));
  return v;}

function hiredCard(role,i){
  const dr=donor(role);
  const c=D.cands[dr][i];
  const doc=new DOMParser().parseFromString('<div>'+D.hcard[dr]+'</div>','text/html');
  const card=doc.querySelector('.empcard');
  card.setAttribute('data-role',role);
  const tab=card.querySelector('.empcard__tab');if(tab)tab.textContent=roleNameOf(role);
  const nm=card.querySelector('.empcard__name');if(nm)nm.textContent=c.name;
  const br=card.querySelector('.empcard__branch');if(br)br.textContent=c.specName;
  const wg=card.querySelector('.empcard__wage b');if(wg)wg.textContent=c.salTxt;
  const fz=card.querySelector('.empcard__fuerzas');if(fz)fz.innerHTML=fuerzasTxt(c.attrs);
  card.querySelectorAll('.empcard__chip,.empcard__alert,.empcard__research').forEach(x=>x.remove());
  const ct=card.querySelector('.empcard__count');if(ct)ct.textContent='0 aprendizajes';
  card.querySelectorAll('[data-arg]').forEach(e=>{const a=e.getAttribute('data-arg');
    if(a===dr)e.setAttribute('data-arg',role);
    else if(a.startsWith(dr+':'))e.setAttribute('data-arg',role+':'+a.slice(dr.length+1));});
  return card.outerHTML;}

function vacantCard(role){
  if(D.vac[role])return D.vac[role];
  const dr=Object.keys(D.vac)[0];if(!dr)return '';
  const doc=new DOMParser().parseFromString('<div>'+D.vac[dr]+'</div>','text/html');
  const card=doc.querySelector('.empcard');
  card.setAttribute('data-role',role);
  const tab=card.querySelector('.empcard__tab');if(tab)tab.textContent=roleNameOf(role);
  card.querySelectorAll('[data-arg]').forEach(e=>{const a=e.getAttribute('data-arg');
    if(a===dr)e.setAttribute('data-arg',role);
    else if(a.startsWith(dr+':'))e.setAttribute('data-arg',role+':'+a.slice(dr.length+1));});
  return card.outerHTML;}

/* árbol */
function detSrc(role){const dr=donor(role);return empCtx(role)==='t'?D.det[role]:D.hdet[dr];}
function metaOf(role){const dr=donor(role);return empCtx(role)==='t'?{nodes:D.meta[role],lay:D.lay[role]}:{nodes:D.hmeta[dr],lay:D.hlay[dr]};}
function detOf(role,nid){
  if(ST.res[role]===nid&&ST.resDet[role])return ST.resDet[role];
  const src=detSrc(role);return src&&src[nid];}
function fichaOf(role){const ctx=empCtx(role);return ctx==='t'?D.ficha[role]:hiredFicha(role,hiredIdx(role));}

function setTab(k){\$\$('.emp__tab',M).forEach(b=>{const on=b.getAttribute('data-arg')===k;
    b.classList.toggle('is-on',on);b.setAttribute('aria-selected',on);});
  \$\$('.emp__panel',M).forEach(p=>p.hidden=p.id!=='empp-'+k);}

function treeSel(role,nid){
  const tree=\$('.emptree',M);if(!tree)return;
  ST.sel[role]=ST.sel[role]===nid?null:nid;
  \$\$('.emptree__node',tree).forEach(n=>{const on=n.getAttribute('data-arg')===ST.sel[role];
    n.classList.toggle('is-sel',on);n.setAttribute('aria-pressed',on);});
  const det=tree.querySelector('.emptree__detail');
  if(ST.sel[role]&&detOf(role,ST.sel[role]))det.outerHTML=detOf(role,ST.sel[role]);
  else if(det)det.outerHTML='<div class="emptree__detail emptree__detail--hint">pulsa un nodo para ver su detalle</div>';
  const {nodes}=metaOf(role);const sel=ST.sel[role];
  \$\$('.emptree__edge',tree).forEach(e=>{e.classList.remove('is-hot');
    if(!sel)return;const m=nodes[sel];if(!m)return;
    const mm=e.getAttribute('d').match(/M ([\\d.]+) ([\\d.]+) C .* ([\\d.]+) ([\\d.]+)\$/);
    if(!mm)return;const x1=+mm[1],y1=+mm[2],x2=+mm[3],y2=+mm[4];
    if((Math.abs(x2-m.x)<1&&Math.abs(y2-m.y-26)<1)||(Math.abs(x1-m.x-152)<1&&Math.abs(y1-m.y-26)<1))e.classList.add('is-hot');});}

function treeZoom(role,dir){
  const {lay}=metaOf(role);if(!lay)return;
  const vp=\$('.emptree__viewport',M);if(!vp)return;
  const avail=Math.min(980,innerWidth-48)-36-26;
  const fitZ=Math.max(.4,Math.min(1,Math.floor(avail/lay.W*20)/20));
  const cur=ST.zoom[role]||fitZ;let z=ST.zoom[role];
  if(dir==='in')z=Math.min(2,Math.round(cur*1.2*100)/100);
  else if(dir==='out')z=Math.max(.4,Math.round(cur/1.2*100)/100);
  else if(dir==='fit')z=0;
  const next=z||fitZ;ST.zoom[role]=z;
  const sizer=\$('.emptree__sizer',M),cv=\$('.emptree__canvas',M),zv=\$('.emptree__zval',M);
  const sx=vp.scrollLeft,sy=vp.scrollTop;
  if(sizer){sizer.style.width=Math.ceil(lay.W*next)+'px';sizer.style.height=Math.ceil(lay.H*next)+'px';}
  if(cv)cv.style.transform='scale('+next+')';
  if(zv)zv.textContent=Math.round(next*100)+'%';
  vp.dataset.zoom=next;
  vp.scrollLeft=sx*(next/cur);vp.scrollTop=sy*(next/cur);}

function treeFilter(role,f){
  ST.flt=f;const {nodes}=metaOf(role);
  \$\$('.emptree__fchip',M).forEach(c=>{const on=c.getAttribute('data-arg')===f;
    c.classList.toggle('is-on',on);c.setAttribute('aria-pressed',on);});
  \$\$('.emptree__node',M).forEach(n=>{
    const nid=n.getAttribute('data-arg'),m=nodes[nid]||{};let ok=true;
    if(f==='aprendidos')ok=m.st==='acquired';
    else if(f==='en curso')ok=m.st==='in-progress';
    else if(f==='disponibles')ok=m.st==='available';
    else if(f==='bloqueados')ok=m.st==='bloqueado';
    else if(f==='avanzados+')ok=TIERS.indexOf(m.tier)>=2;
    n.classList.toggle('is-dim',!ok);});}

/* investigación */
function quoteOf(detHtml){
  const doc=new DOMParser().parseFromString('<div>'+detHtml+'</div>','text/html');
  const stat=doc.querySelector('.emptree__stats');
  const txt=stat?stat.textContent:'';
  const w=txt.match(/(\\d+) semanas/),cw=txt.match(/·\\s*([^·]+)\\/semana/),tot=txt.match(/·\\s*([^·]+) total/);
  const name=(doc.querySelector('.emptree__dhead b')||{}).textContent||'';
  return {weeks:w?+w[1]:4,weekly:cw?cw[1].trim():'0',total:tot?tot[1].trim():'0',name};}

function markResNode(role,nid){
  const nodo=\$('#modal .emptree__node[data-arg="'+nid+'"]');
  if(nodo){nodo.className=nodo.className.replace('emptree__node--available','emptree__node--in-progress');
    const st=nodo.querySelector('.emptree__nstate');if(st)st.textContent='en curso';
    if(!nodo.querySelector('.emptree__nprog')){
      const pr=document.createElement('span');pr.className='emptree__nprog';pr.innerHTML='<i style="width:0%"></i>';nodo.appendChild(pr);}}
  const p=\$('#modal #empp-investigacion');
  if(p){if(!p.querySelector('.empinv__note')&&D.resnote)p.insertBefore(el(D.resnote),p.firstChild);
    \$\$('[data-action="start-research"]',p).forEach(b=>b.disabled=true);}}

function unmarkResNode(role,nid){
  const nodo=\$('#modal .emptree__node[data-arg="'+nid+'"]');
  if(nodo){nodo.className=nodo.className.replace('emptree__node--in-progress','emptree__node--available');
    const st=nodo.querySelector('.emptree__nstate');if(st)st.textContent='disponible';
    const pr=nodo.querySelector('.emptree__nprog');if(pr)pr.remove();}
  const p=\$('#modal #empp-investigacion');
  if(p){const n=p.querySelector('.empinv__note');if(n)n.remove();
    \$\$('[data-action="start-research"]',p).forEach(b=>b.disabled=false);}}

function startRes(role,nid){
  if(ST.res[role])return;
  const det=detOf(role,nid);if(!det)return;
  ST.res[role]=nid;
  const q=quoteOf(det);
  const doc=new DOMParser().parseFromString('<div>'+det+'</div>','text/html');
  const nd=doc.querySelector('.emptree__detail');
  const chip=nd.querySelector('.emptree__chip--st');
  if(chip){chip.className='emptree__chip emptree__chip--st emptree__chip--in-progress';chip.textContent='en curso';}
  const inv=nd.querySelector('.emptree__invest');
  if(inv)inv.innerHTML='<span class="emptree__curso">semana 1 de '+q.weeks+' · '+q.weekly+'/semana · 0 invertidos</span>';
  ST.resDet[role]=nd.outerHTML;
  const tabs=\$('.emp__tabs',M),stpl=tpl('strip',role);
  if(tabs&&stpl){
    const s=el(stpl);
    const b=s.querySelector('.empinv__info b');if(b)b.textContent=q.name;
    const sp=s.querySelector('.empinv__info span');
    if(sp)sp.textContent='semana 1 de '+q.weeks+' · '+q.weekly+'/semana · 0 invertidos';
    tabs.before(s);}
  markResNode(role,nid);
  const d=\$('#modal .emptree__detail');
  if(d&&d.dataset.node===nid)d.outerHTML=ST.resDet[role];
  const card=\$('#screen .empcard[data-role="'+role+'"]'),ctpl=tpl('cardRes',role);
  if(card&&ctpl){
    const doc2=new DOMParser().parseFromString('<div>'+ctpl+'</div>','text/html');
    const rr=doc2.querySelector('.empcard__research');
    const rb=rr&&rr.querySelector('.empcard__restext b');if(rb)rb.textContent=q.name;
    const rs=rr&&rr.querySelector('.empcard__restext span');if(rs)rs.textContent='semana 1 de '+q.weeks;
    const acts=card.querySelector('.empcard__actions');
    if(rr&&acts)acts.before(rr);}}

function cancelRes(role){
  const nid=ST.res[role];if(!nid)return;
  delete ST.res[role];delete ST.resDet[role];
  const strip=\$('.empinv--strip',M);if(strip)strip.remove();
  unmarkResNode(role,nid);
  const d=\$('#modal .emptree__detail');
  if(d&&d.dataset.node===nid&&detOf(role,nid))d.outerHTML=detOf(role,nid);
  const rr=\$('#screen .empcard[data-role="'+role+'"] .empcard__research');
  if(rr)rr.remove();}

/* flujos */
function openFicha(role){
  if(!empCtx(role))return;
  ST.sel[role]=null;ST.zoom[role]=0;
  showModal(fichaOf(role));setTab('resumen');
  const nid=ST.res[role];
  if(nid){const q=quoteOf(detOf(role,nid));const tabs=\$('.emp__tabs',M),stpl=tpl('strip',role);
    if(tabs&&stpl){const s=el(stpl);
      const b=s.querySelector('.empinv__info b');if(b)b.textContent=q.name;
      const sp=s.querySelector('.empinv__info span');
      if(sp)sp.textContent='semana 1 de '+q.weeks+' · '+q.weekly+'/semana · 0 invertidos';
      tabs.before(s);}
    markResNode(role,nid);}}

function patchCoste(delta){
  const b=\$('#screen .empg-bottom__meta b');if(!b)return;
  const cur=parseFloat(b.textContent.replace(/\\./g,'').replace(',','.'))||0;
  const next=Math.max(0,cur+delta/1e6);
  b.textContent=(next%1?next.toFixed(1).replace('.',','):Math.round(next))+' M pts';}

function fireRole(role){
  const ctx=empCtx(role);if(!ctx)return;
  let html=ctx==='t'?D.appcf[role]:tpl('appcfH',donor(role));
  if(ctx!=='t'){
    const dr=donor(role),c=D.cands[dr][hiredIdx(role)],c0=D.cands[dr][0];
    if(hiredIdx(role)>0||dr!==role)html=html.split(c0.name).join(c.name);}
  const sal=ctx==='t'?D.sal[role].salary:D.cands[donor(role)][hiredIdx(role)].salary;
  roleNameOf(role);
  askAppcf(html,()=>{
    ST.occ[role]=null;delete ST.res[role];delete ST.resDet[role];
    const card=\$('#screen .empcard[data-role="'+role+'"]');
    if(card)card.outerHTML=vacantCard(role);
    if(!M.hidden){
      const t=\$('#modal-title').textContent.split('·')[0].trim();
      showModal({tag:D.vacmod.tag,title:t,body:D.vacmod.body,cls:''});}
    patchCoste(-sal);});}

function openBolsa(role){
  ST.bolsaRole=role;
  const ctx=empCtx(role);
  if(ctx){let v=D.comp[role];
    if(!v){v=Object.assign({},D.comp[donor(role)]);
      v.body=v.body.split(D.sal[donor(role)]?D.sal[donor(role)].name:'').join('');}
    else if(ctx!=='t'){const dr=donor(role),c=D.cands[dr][hiredIdx(role)],c0=D.cands[dr][0];
      v=Object.assign({},v);v.body=v.body.split(c0.name).join(c.name);v.title=v.title.split(c0.name).join(c.name);}
    showModal(v);return;}
  if(!D.bolsa[role]){
    const dr=Object.keys(D.bolsa)[0];ST.alias[role]=dr;
    const rn=roleNameOf(role);
    const deep=v=>JSON.parse(JSON.stringify(v));
    const cards=deep(D.bolsa[dr].cards),cmp=deep(D.bolsa[dr].cmp);
    for(const v of[cards,cmp]){
      v.body=v.body.split('data-arg="'+dr+':').join('data-arg="'+role+':');
      v.title=rn.charAt(0).toUpperCase()+rn.slice(1).toLowerCase();}
    D.bolsa[role]={cards,cmp};D.arms[role]=D.arms[dr];}
  showModal(D.bolsa[role].cards);}

function arm(btn,html,label){
  \$\$('[data-action="fire-staff"].is-armed,[data-action="renew-staff"].is-armed,[data-action="hire-staff"].is-armed').forEach(b=>{
    b.classList.remove('is-armed');if(b.dataset.label){b.textContent=b.dataset.label;delete b.dataset.label;}});
  \$\$('.empcf').forEach(b=>{b.hidden=true;b.replaceChildren();});
  btn.dataset.label=btn.textContent;btn.classList.add('is-armed');btn.textContent=label;
  const scope=btn.closest('.empcard')||btn.closest('.empcand')||btn.closest('.emp')||btn.closest('.empcmp');
  const box=scope&&scope.querySelector('.empcf');if(box){box.innerHTML=html;box.hidden=false;}}

/* delegación de clics */
document.addEventListener('click',e=>{
  const cf=e.target.closest('[data-appcf]');
  if(cf){if(cf.dataset.appcf==='no')closeAppcf();
    else{const cb=appcfCb;closeAppcf();if(cb)cb();}return;}
  if(e.target.classList&&e.target.classList.contains('appcf')){closeAppcf();return;}
  const t=e.target.closest('[data-open],[data-action]');
  if(!t)return;
  const act=t.dataset.action,open=t.dataset.open,arg=t.dataset.arg||'';
  if(open==='empleado'){openFicha(arg);return;}
  if(open==='contratar'){openBolsa(arg);return;}
  if(act==='close'){closeModal();return;}
  if(act==='close-screen'){SCR.hidden=true;\$('#demodesk').hidden=false;return;}
  if(act==='demo-open'){SCR.hidden=false;\$('#demodesk').hidden=true;return;}
  if(act==='emp-tab'){setTab(arg);return;}
  const tree=t.closest('.emptree');
  if(act==='emp-tree-node'&&tree){treeSel(tree.dataset.role,arg);return;}
  if(act==='emp-tree-zoom'&&tree){treeZoom(tree.dataset.role,arg);return;}
  if(act==='emp-tree-filter'&&tree){treeFilter(tree.dataset.role,arg);return;}
  if(act==='emp-cmpmode'&&ST.bolsaRole){showModal(arg==='cmp'?D.bolsa[ST.bolsaRole].cmp:D.bolsa[ST.bolsaRole].cards);return;}
  if(act==='fire-staff'){fireRole(arg);return;}
  if(act==='renew-staff'){if(!t.classList.contains('is-armed'))arm(t,'<div class="empcf__row"><span>Renovación</span><b>no disponible en esta demo</b></div>','Confirmar renovación');return;}
  if(act==='emp-firstvacancy'){const f=\$('#screen .empcard--vacant');if(f)openBolsa(f.dataset.role);return;}
  if(act==='hire-staff'){
    const i=arg.indexOf(':'),role=arg.slice(0,i),ci=+arg.slice(i+1);
    if(!t.classList.contains('is-armed')){arm(t,(D.arms[donor(role)]||[])[ci]||'','Confirmar fichaje');return;}
    ST.occ[role]='h'+ci;closeModal();
    const card=\$('#screen .empcard[data-role="'+role+'"]');
    if(card)card.outerHTML=hiredCard(role,ci);
    patchCoste(D.cands[donor(role)][ci].salary);return;}
  if(act==='start-research'){const i=arg.indexOf(':');startRes(arg.slice(0,i),arg.slice(i+1));return;}
  if(act==='cancel-research'){
    const role=arg,nid=ST.res[role];if(!nid)return;
    const q=quoteOf(detOf(role,nid));
    const doc=new DOMParser().parseFromString('<div>'+tpl('appcfC',role)+'</div>','text/html');
    const row=doc.querySelector('.empcf__row span');
    if(row)row.textContent='«'+q.name+'»';
    const rowb=doc.querySelector('.empcf__row b');
    if(rowb)rowb.textContent='semana 2 de '+q.weeks;
    askAppcf(doc.querySelector('.appcf').outerHTML,()=>cancelRes(role));return;}
});

document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(\$('.appcf')){closeAppcf();return;}
  if(!M.hidden){closeModal();return;}
  if(!SCR.hidden){SCR.hidden=true;\$('#demodesk').hidden=false;}});
`;

const ATTR = `{ investigacion:'Investigación',analisis:'Análisis',negociacion:'Negociación',descubrimiento:'Descubrimiento',
  asistencia_tactica:'Asistencia táctica',observacion:'Observación',entrenamiento:'Entrenamiento',motivacion:'Motivación',
  comunicacion:'Comunicación',empatia:'Empatía',diagnostico:'Diagnóstico',prevencion:'Prevención',evaluacion:'Evaluación',
  seguimiento:'Seguimiento',planificacion:'Planificación',control_gastos:'Control de gastos',financiacion:'Financiación',
  inversiones:'Inversiones',organizacion:'Organización',deteccion:'Detección',resistencia:'Resistencia',fuerza:'Fuerza',
  velocidad:'Velocidad',recuperacion:'Recuperación',gestion:'Gestión',mantenimiento:'Mantenimiento',recursos:'Recursos',
  organizacion_cantera:'Org. cantera',formacion:'Formación',planificacion_juvenil:'Planif. juvenil',reflejos:'Reflejos',
  colocacion:'Colocación',juego_aereo:'Juego aéreo',tecnica:'Técnica',vision:'Visión',analisis_partidos:'Análisis de partidos',
  debilidades:'Debilidades',interpretacion:'Interpretación',informes:'Informes',tactica:'Táctica',desarrollo:'Desarrollo',
  evaluacion_juvenil:'Evaluación juvenil',seguimiento_juvenil:'Seguimiento juvenil',rehabilitacion:'Rehabilitación',
  tratamiento:'Tratamiento',recuperacion_funcional:'Recuperación funcional',readaptacion:'Readaptación',
  conocimiento:'Conocimiento',evaluacion_tecnica:'Evaluación técnica',evaluacion_potencial:'Evaluación de potencial',
  conocimiento_int:'Conocimiento internacional',oportunidades:'Oportunidades',habilidades:'Habilidades',proyeccion:'Proyección' }`;

const doc = `<!doctype html>
<html lang="${skin.lang}">
<head>
<meta charset="utf-8">
<title>Empleados — demo funcional (Real Madrid 2000/01)</title>
<style>${fontsCss}</style>
<style>${skin.css}</style>
<style>
:root{${skin.vars}} html{${skin.vars}} body{margin:0}
#demodesk{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:14px;background:linear-gradient(160deg,#101527,#0a0d18);color:#9fb0d8;font:15px system-ui}
#demodesk[hidden]{display:none}
#demodesk .btn{font:inherit}
</style>
</head>
<body class="${skin.bodyClass}">
${D.scr}
${D.modalSkel}
<div id="demodesk" hidden>
  <p>Demo funcional de Empleados · Real Madrid 2000/01 — la pantalla se cerró con Volver.</p>
  <button class="btn" data-action="demo-open">Abrir empleados</button>
</div>
<script>const D=${JSON.stringify(D)};const ATTR=${ATTR};</script>
<script>${runtime}</script>
</body>
</html>`;

await writeFile(OUT, doc, 'utf8');
console.log('escrito:', OUT, (doc.length / 1024 / 1024).toFixed(1) + ' MB');
await browser.close();
