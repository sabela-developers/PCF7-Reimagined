/* ═══════════════════════════════════════════════════════════════════
   PCF7 — Gestión de plantilla (Alineación / Dorsales / Tiradores /
   Entrenamiento / Lesionados / Seguros / Estadísticas).
   La página original del usuario montada EN EL DOCUMENTO del manager
   dentro de un ShadowRoot: ya no hay iframe, ni clon de estado, ni
   vigilante — las consultas DOM van al root recibido y los estilos viven
   encapsulados en css/alipro.css.
   Uso integrado:   PCF.alipro.mount(shadowRoot)
   Uso standalone:  PCF.alipro.mount(document)   (public/alipro.html)
   El montaje expone window.PCFALI (API para la siembra del manager),
   window.PCFALI_DYN y window.seedStaff — la misma superficie que tenía
   el iframe, para que seedAliPro/dumpAliPro trabajen sin cambios.
   ═══════════════════════════════════════════════════════════════════ */
window.PCF = window.PCF || {};
PCF.alipro = (() => {
  let teardown = null;
  function mount(root) {
    if (teardown) { try { teardown(); } catch (e) {} teardown = null; }
    /* doc: el root local (shadowRoot integrado o document standalone);
       INTEGRADO sustituye a la vieja clase body.integrado del iframe;
       unbind: AbortController que desata todos los listeners globales al
       desmontar para no fugarlos al documento padre. */
    const doc = root;
    const INTEGRADO = root !== document;
    const unbind = new AbortController();
    teardown = () => unbind.abort();
(function(){
/* Juego de escritorio, no web: el menú contextual no existe. */
document.addEventListener('contextmenu',e=>e.preventDefault(),{signal:unbind.signal});
/* ── Audio ── */
const AC=window.AudioContext||window.webkitAudioContext;let ac=null;
function snd(type){
 if(INTEGRADO){
  try{
   const fx=window.parent.PCF?.audio?.fx;
   const method={click:'click',tick:'click',whoosh:'swoosh',ok:'save',err:'click'}[type];
   if(method&&typeof fx?.[method]==='function')fx[method]();
  }catch(e){}
  return;
 }
 if(!S.sound)return;
 try{ac=ac||new AC();const t=ac.currentTime;
 if(type==='click'){const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=880;g.gain.setValueAtTime(.03,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.06)}
 else if(type==='tick'){const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=1320;g.gain.setValueAtTime(.02,t);g.gain.exponentialRampToValueAtTime(.001,t+.04);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.04)}
 else if(type==='whoosh'){const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.setValueAtTime(400,t);o.frequency.exponentialRampToValueAtTime(1200,t+.15);g.gain.setValueAtTime(.04,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.18)}
 else if(type==='ok'){const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(660,t);o.frequency.setValueAtTime(990,t+.08);g.gain.setValueAtTime(.04,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.2)}
 else if(type==='err'){const o=ac.createOscillator(),g=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(220,t);o.frequency.exponentialRampToValueAtTime(110,t+.2);g.gain.setValueAtTime(.03,t);g.gain.exponentialRampToValueAtTime(.001,t+.22);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.22)}
}catch(e){}}

const Z=p=>p==='POR'?'POR':p==='DEF'||['LD','LI','DFC'].includes(p)?'DEF':p==='DEL'||['DC','ED','EI'].includes(p)?'DEL':'MED';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const K=['id','num','name','nat','ex','age','pos','sec','role','media','vel','res','def','pa','rg','rm','en','mo','goals','value','salary','contract','clause','injury'];
const RAW=[
[1,1,'Courtois','BEL','',33,'POR',[],'Portero Ágil',88,56,78,91,72,54,48,92,88,0,'42M €','6,8M €','2028','120M €'],
[2,12,'Alexander-Arnold','ING','',27,'LD',['MD','DFC'],'Lateral Asistente',88,83,87,81,93,85,76,89,85,3,'70M €','8,2M €','2029','180M €'],
[3,3,'Militão','BRA','UE·ES',28,'DFC',['LD'],'Central Contundente',85,85,86,87,75,71,63,86,84,2,'52M €','6,4M €','2028','150M €'],
[4,16,'Konaté','FRA','',26,'DFC',['LD'],'Central Marcador',85,81,84,88,74,68,60,85,83,1,'50M €','5,9M €','2027','140M €'],
[5,24,'Dumfries','HOL','',29,'LI',['LD','MD'],'Carrilero Físico',82,86,88,79,76,75,72,84,81,2,'28M €','4,2M €','2027','75M €'],
[6,5,'Bellingham','ING','',23,'MCD',['MC','MP'],'Todoterreno Total',91,84,92,82,88,89,88,91,92,11,'140M €','10,5M €','2029','350M €'],
[7,8,'Valverde','URU','UE·FR',27,'MD',['MC','MCD'],'Motor Inagotable',89,88,95,83,86,83,84,90,90,7,'115M €','9,4M €','2029','300M €'],
[8,6,'Camavinga','FRA','',23,'MI',['MCD','MC'],'Recuperador Eléctrico',86,83,88,85,86,86,71,87,85,2,'78M €','6,6M €','2029','220M €'],
[9,17,'Cucurella','ESP','',27,'LI',['MI'],'Carrilero Incansable',81,82,90,81,79,78,64,86,88,1,'35M €','5,1M €','2028','90M €'],
[10,10,'Mbappé','FRA','',27,'DC',['EI','MP'],'Rematador Letal',92,97,87,42,83,93,93,92,94,15,'180M €','15,0M €','2029','500M €'],
[11,7,'Júnior','BRA','UE·ES',25,'DC',['EI','MP'],'Desborde Eléctrico',90,96,86,45,84,94,87,90,91,10,'165M €','13,5M €','2028','450M €'],
[12,13,'Lunin','UCR','',27,'POR',[],'Portero Seguro',81,54,76,83,68,50,45,95,84,0,'18M €','2,6M €','2028','60M €'],
[13,20,'Bernardo Silva','POR','',31,'MP',['MD','MC'],'Creador entre Líneas',88,79,88,68,90,93,80,88,89,5,'55M €','8,8M €','2027','120M €'],
[14,22,'Rüdiger','ALE','',33,'DFC',[],'Central de Hierro',83,78,85,86,71,65,58,84,86,2,'25M €','6,2M €','2027','80M €'],
[15,4,'Huijsen','ESP','',21,'DFC',[],'Central con Salida',81,77,81,82,78,72,60,92,85,1,'32M €','3,1M €','2030','110M €'],
[16,14,'Tchouaméni','FRA','',26,'MCD',['DFC','MC'],'Pivote Defensivo',85,77,86,86,82,78,69,88,84,2,'65M €','7,0M €','2028','180M €'],
[17,15,'Güler','TUR','',21,'MP',['MD','EI'],'Zurda de Guante',83,81,79,52,86,88,82,91,87,4,'45M €','3,8M €','2029','150M €'],
[18,11,'Rodrygo','BRA','UE·ES',25,'ED',['DC','EI'],'Extremo Asociativo',87,90,84,50,83,90,84,90,86,6,'95M €','8,5M €','2028','260M €'],
[19,9,'Endrick','BRA','EXT',20,'DC',['ED'],'Ariete Explosivo',80,91,80,44,69,83,82,96,83,4,'48M €','3,5M €','2030','180M €'],
[20,23,'Mendy','FRA','',30,'LI',['DFC'],'Cerrojo Lateral',80,84,82,82,73,76,55,86,80,0,'20M €','4,6M €','2027','65M €'],
[21,19,'Ceballos','ESP','',29,'MC',['MP'],'Interior de Control',79,72,79,71,83,82,71,92,78,1,'14M €','3,4M €','2027','45M €'],
[22,21,'Fran García','ESP','',26,'LI',['MI'],'Lateral Profundo',78,87,83,75,74,76,62,94,79,1,'16M €','2,7M €','2027','50M €'],
[23,2,'Carvajal','ESP','',34,'LD',['DFC'],'Capitán Competidor',84,78,83,85,80,76,70,68,88,2,'15M €','5,8M €','2027','60M €','Lesión · 1 sem'],
[24,18,'Brahim','MAR','UE·ES',26,'MP',['ED','MI'],'Regateador Vertical',82,86,78,48,81,88,79,72,82,3,'35M €','4,0M €','2028','95M €','Lesión · 2 sem']
];
const PL={};RAW.forEach(r=>{const o={};K.forEach((k,i)=>o[k]=r[i]);o.z=Z(o.pos);PL[o.id]=o});
const F={
'4-4-2 rombo':[['POR',50,90],['LI',14,72],['DFC',37,76],['DFC',63,76],['LD',86,72],['MCD',50,60],['MI',20,45],['MD',80,45],['MP',50,31],['DC',37,14],['DC',63,14]],
'4-3-3':[['POR',50,90],['LI',14,72],['DFC',37,76],['DFC',63,76],['LD',86,72],['MCD',50,58],['MC',28,44],['MC',72,44],['EI',16,18],['DC',50,12],['ED',84,18]],
'4-4-2':[['POR',50,90],['LI',14,72],['DFC',37,76],['DFC',63,76],['LD',86,72],['MI',14,48],['MC',38,52],['MC',62,52],['MD',86,48],['DC',37,15],['DC',63,15]],
'3-5-2':[['POR',50,90],['DFC',27,76],['DFC',50,79],['DFC',73,76],['LI',10,50],['MC',32,50],['MCD',50,61],['MC',68,50],['LD',90,50],['DC',37,15],['DC',63,15]]
};
const STAFF={
 assistant:{id:'a1',name:'Luis Aragonés',role:'Segundo entrenador',strengths:['Demarcaciones','Táctica'],posSec:.96,posOut:.86,desc:'Experto en acomodar jugadores fuera de su puesto. Las secundarias apenas restan.',img:'media/staff/pase/00.webp'},
 physio:{id:'f1',name:'Dr. Martín Santos',role:'Fisioterapeuta jefe',strengths:['Recuperación','Prevención'],trainSlots:6,bonusTrain:1.1,desc:'6 jugadores en entrenamiento individual. +10% velocidad de progreso.',img:'media/staff/fisio/00.webp'}
};
/* [PCF7] las categorías reales del motor (TRAIN_CATS en league.js) con
   su nombre de toda la vida — el progreso lo gobierna trainWeek al pasar
   la jornada, nada de progresión local de mentira. */
const TRAIN_TYPES=[
 {id:'GEN',name:'General',stat:null,desc:'Reparte en el punto más flojo.'},
 {id:'EF',name:'E. forma',stat:'en',desc:'Recupera forma física en vez de atributos.'},
 {id:'VE',name:'Velocidad',stat:'vel',desc:'Trabajo de explosividad y sprint.'},
 {id:'RE',name:'Resistencia',stat:'res',desc:'Fondo físico para aguantar los noventa.'},
 {id:'CA',name:'Calidad',stat:'pa',desc:'Técnica individual general.'},
 {id:'PO',name:'Portero',stat:'def',desc:'Trabajo específico de porteros.'},
 {id:'PA',name:'Pase',stat:'pa',desc:'Precisión en el pase y visión de juego.'},
 {id:'AG',name:'Regate',stat:'rg',desc:'Mejora el control y el regate en corto.'},
 {id:'FE',name:'Remate',stat:'rm',desc:'Especialización en definición.'},
 {id:'EN',name:'Entradas',stat:'def',desc:'Mejora la colocación y el uno contra uno.'},
 {id:'TI',name:'Tiro',stat:'rm',desc:'Puntería en los lanzamientos.'}
];
const T_KEYS=TRAIN_TYPES.reduce((a,t)=>{a[t.id]=t;return a},{});
const TRAIN_POOL={
 POR:['PO','EF','GEN'],
 DEF:['EN','VE','RE','GEN','PA'],
 MED:['PA','AG','EF','GEN','EN','VE'],
 DEL:['FE','TI','AG','VE','EF','GEN']
};
const S={
 tab:'alineacion',form:'4-4-2 rombo',
 xi:[1,5,4,3,2,6,8,7,9,11,10],bench:[12,13,14,15,16,17,18,19,20],out:[21,22,23,24],
 sel:4,arm:null,drag:null,dp:1,
 budgetFisio:12000000,maxFisio:15000000,
 sound:true,
 autoTrain:false,
 train:{},
 inj:[{id:23,reason:'Sobrecarga en sóleo derecho',w:1,t:false,sev:'leve',cost:150000},{id:24,reason:'Esguince leve de tobillo',w:2,t:false,sev:'leve',cost:280000}],
 tk:{penalties:10,freeKicks:2,leftCorner:2,rightCorner:13},
 ins:{1:3,2:2,3:2,4:2,5:1,6:3,7:3,8:2,9:1,10:3,11:3,23:2,24:2}
};
Object.values(PL).forEach(p=>{if(!S.train[p.id])S.train[p.id]={type:'',prog:0}});
const INS=[
 {name:'Sin seguro',prem:0,cover:0,txt:'Sin cobertura. Cualquier lesión se paga íntegra.'},
 {name:'Básica (50%)',prem:120000,cover:.5,txt:'Cubre el 50% del coste de tratamiento.'},
 {name:'Alta (80%)',prem:320000,cover:.8,txt:'Cubre el 80% del coste del tratamiento.'},
 {name:'Total (100%)',prem:650000,cover:1,txt:'Cubre íntegro el coste del tratamiento y la ficha durante la baja.'}
];
const isInj=p=>!!p.injury&&p.injury!=='Alta médica inminente';
/* [F-17] el internacional de viaje con su selección no entrena ni puede
   entrar en la convocatoria de la página — paralelo a isInj. */
const isAway=p=>!!p.away;
const unavail=p=>isInj(p)||isAway(p);
const unavailWhy=p=>isInj(p)?'está lesionado y no puede jugar':'está con su selección y no puede jugar';
const assistant=()=>STAFF.assistant;
const physio=()=>STAFF.physio;
/* [PCF7] DYN — la cabecera, el pie y el dashboard los computa el puente
   con la verdad del modelo en cada siembra. */
const DYN={club:'',crest:'',next:'',convTotal:24,racha:[],moral:0,edadMedia:'—',ext:'0/3',
 fisioNombre:null,fisioPhoto:null,segundoNombre:null,segundoDesc:null,segundoPhoto:null,prepNivel:0,prepNombre:null,prepPhoto:null,
 trainCount:0,trainMax:30,estadoFisico:'',gf:null,gc:null,pcero:null,fairplay:''};
function seedStaff(){
 const portrait=(field,roles)=>{
  if(DYN[field])return DYN[field];
  if(typeof window.PCFALI_STAFF_PHOTO!=='function')return null;
  for(const role of roles){const src=window.PCFALI_STAFF_PHOTO(role);if(src)return src}
  return null;
 };
 if(DYN.segundoNombre){STAFF.assistant={...STAFF.assistant,name:DYN.segundoNombre,desc:DYN.segundoDesc||STAFF.assistant.desc,img:portrait('segundoPhoto',['segundo'])}}
 if(DYN.fisioNombre){STAFF.physio={...STAFF.physio,name:DYN.fisioNombre,img:portrait('fisioPhoto',['medico','fisioterapeuta'])}}
 /* el entrenamiento lo gobierna el PREPARADOR del club, no el fisio */
 if(DYN.prepNombre){STAFF.prep={...STAFF.physio,name:DYN.prepNombre,role:'Preparador físico',img:portrait('prepPhoto',['preparador'])}}
 else{STAFF.prep={...STAFF.physio,name:'Sin preparador',role:'La plantilla se ejercita sola'}}
}
STAFF.prep={...STAFF.physio,role:'Preparador físico'};
/* Si una cara no carga, se conservan iniciales; nunca se dibuja una silueta. */
function staffAvatarSvg(st,size){
 const initials=String(st.name||'').trim().split(/\s+/).slice(0,2).map(x=>x.charAt(0)).join('').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/gi,'').toUpperCase()||'?';
 return`<span class="staff-initials" style="width:${size}px;height:${size}px">${esc(initials)}</span>`;
}
function staffPortrait(st,size){
 if(!st.img)return staffAvatarSvg(st,size);
 return`<span class="staff-face staff-face--photo" style="width:${size}px;height:${size}px">${staffAvatarSvg(st,size)}<img src="${st.img}" alt="" class="staff-img" onerror="this.parentElement.classList.remove('staff-face--photo');this.remove()"></span>`;
}
/* [PCF7] fit por zonas honesto: los slots de nuestras formaciones son
   gruesos (POR/DEF/MED/DEL) y la evidencia fina vive en el jugador
   (pos/sec de pf/pf2 de los packs). Penalizaciones fijas documentadas —
   el rango típico del motor geométrico de afinidad — que NO dependen de
   staff porque ningún empleado del modelo las suaviza. */
const ZONA_DE={'POR':'POR','LD':'DEF','LI':'DEF','DFC':'DEF','DEF':'DEF','ED':'DEL','EI':'DEL','DC':'DEL','DEL':'DEL','MED':'MED','MC':'MED','MCD':'MED','MD':'MED','MI':'MED','MP':'MED'};
function zonaDe(p2){return ZONA_DE[p2]||'MED'}
/* [PCF7] la banda es memoria corporal, no una zona: un lateral derecho
   puede llegar a medio derecha si se le acredita, pero el costado
   contrario no se hereda — Roberto Carlos era banda izquierda pura y
   Trent no es lateral izquierdo aunque sí defensa. */
const SIDE={LD:'R',MD:'R',ED:'R',LI:'L',MI:'L',EI:'L'};
function fit(p,slot){
 const pr=p.pos;
 if(pr===slot)return{lv:'natural',f:1,pct:100,b:slot,t:'Posición natural'};
 if(p.sec.includes(slot)){const f=.96;return{lv:'secondary',f,pct:Math.round(f*100),b:'◆ '+pr+'→'+slot,t:'Secundaria ('+(Math.round((1-f)*100))+'%)'}}
 /* banda contraria sin acreditar: castiga más que un fuera de puesto
    genérico — la evidencia de un costado no se invierte. */
 if(SIDE[pr]&&SIDE[slot]&&SIDE[pr]!==SIDE[slot])
  return{lv:'out',f:.8,pct:80,b:'▲ '+pr+'→'+slot,t:'Banda contraria (20%)'};
 /* slots gruesos: si la zona fina del jugador coincide con la zona del
    slot, es su demarcación a efectos de juego — natural sin penalizar */
 if(zonaDe(pr)===zonaDe(slot))return{lv:'natural',f:1,pct:100,b:slot,t:'Posición natural'};
 if(p.sec.some(x=>zonaDe(x)===zonaDe(slot))){const f=.96;return{lv:'secondary',f,pct:Math.round(f*100),b:'◆ '+pr+'→'+slot,t:'Secundaria ('+(Math.round((1-f)*100))+'%)'}}
 return{lv:'out',f:.86,pct:86,b:'▲ '+pr+'→'+slot,t:'Fuera de puesto (14%)'}}
const eff=(p,s)=>Math.round(p.media*fit(p,s).f);
const slotOf=id=>{const i=S.xi.indexOf(id);return i<0?null:F[S.form][i][0]};
const DEM_NAMES={'PT':'Portero','LTD':'Lateral derecho','DFC':'Central','DFC-D':'Central derecho','DFC-I':'Central izquierdo','LTI':'Lateral izquierdo','MCD':'Mediocentro defensivo / pivote','MC':'Mediocentro','INT-D':'Interior derecho','INT-I':'Interior izquierdo','MD':'Medio derecho','MI':'Medio izquierdo','MP':'Mediapunta','ED':'Extremo derecho','DC':'Delantero centro','EI':'Extremo izquierdo'};
function slotCode(slot){
 const [pos,x=50,y=50]=slot||[];
 if(pos==='DFC')return x<50?'DFC-I':x>50?'DFC-D':'DFC';
 if(pos==='MC')return x<50?'INT-I':x>50?'INT-D':'MC';
 if(pos==='DEF'){
  if(x<=22)return'LTI';
  if(x>=78)return'LTD';
  return x<50?'DFC-I':x>50?'DFC-D':'DFC';
 }
 if(pos==='MED'){
  if(y>=56)return'MCD';
  if(y<=35)return'MP';
  if(x<=22)return'MI';
  if(x>=78)return'MD';
  return x<50?'INT-I':x>50?'INT-D':'MC';
 }
 if(pos==='DEL'){
  if(x<=24)return'EI';
  if(x>=76)return'ED';
  return'DC';
 }
 return({POR:'PT',LD:'LTD',LI:'LTI'})[pos]||pos;
}
function demText(p,ft,slot){
 const target=slotCode(slot);
 if(ft.lv==='natural')return target;
 return`${ft.lv==='secondary'?'◆':'▲'} ${p.pos}→${target}`;
}
const numVal=v=>parseFloat(String(v).replace(/[^\d.,]/g,'').replace(',','.'))||0;
/* banderas */
const st=(c,v)=>`<svg viewBox="0 0 24 16" preserveAspectRatio="none">${c.map((x,i)=>v?`<rect x="${i*24/c.length}" width="${24/c.length+.1}" height="16" fill="${x}"/>`:`<rect y="${i*16/c.length}" width="24" height="${16/c.length+.1}" fill="${x}"/>`).join('')}</svg>`;
const FL={ESP:st(['#c60b1e','#ffc400','#c60b1e']),FRA:st(['#0055a4','#fff','#ef4135'],1),BEL:st(['#000','#fae042','#ed2939'],1),HOL:st(['#ae1c28','#fff','#21468b']),ALE:st(['#000','#dd0000','#ffce00']),UCR:st(['#0057b7','#ffd700']),POR:st(['#006600','#ff0000','#ff0000'],1),URU:st(['#fff','#4aa3df','#fff','#4aa3df','#fff']),
BRA:'<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#009c3b"/><path d="M12 2l9 6-9 6-9-6z" fill="#ffdf00"/><circle cx="12" cy="8" r="3.3" fill="#002776"/></svg>',
ING:'<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#fff"/><rect x="10" width="4" height="16" fill="#cf142b"/><rect y="6" width="24" height="4" fill="#cf142b"/></svg>',
TUR:'<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#e30a17"/><circle cx="10" cy="8" r="3.8" fill="#fff"/><circle cx="11.2" cy="8" r="3" fill="#e30a17"/></svg>',
MAR:'<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#c1272d"/><circle cx="12" cy="8.3" r="3.6" fill="none" stroke="#006233" stroke-width="1.1"/></svg>',
ARG:st(['#75aadb','#fff','#75aadb']),COL:st(['#fcd116','#003893','#ce1126']),CHI:st(['#fff','#0039a6','#d52b1e']),PER:st(['#d91023','#fff','#d91023'],1),ECU:st(['#ffdd00','#034ea2','#ed1c24']),VEN:st(['#ffcc00','#00247d','#cf142b']),PAR:st(['#d52b1e','#fff','#0038a8']),BOL:st(['#d52b1e','#f9e300','#007934']),MEX:st(['#006847','#fff','#ce1126'],1),USA:st(['#b22234','#fff','#b22234','#fff','#b22234','#fff','#b22234']),
NGA:st(['#008751','#fff','#008751'],1),CMR:st(['#007a5e','#ce1126','#fcd116'],1),SEN:st(['#00853f','#fdef42','#e31b23'],1),GHA:st(['#ce1126','#fcd116','#006b3f']),CIV:st(['#f77f00','#fff','#009e60'],1),ALG:st(['#006233','#fff'],1),TUN:st(['#e70013','#fff','#e70013']),EGY:st(['#ce1126','#fff','#000']),RSA:st(['#e03c31','#fff','#007749']),
SWE:st(['#006aa7','#006aa7','#006aa7']),NOR:st(['#ba0c2f','#fff','#00205b']),DEN:st(['#c60c30','#fff','#c60c30']),FIN:st(['#fff','#002f6c','#fff']),ISL:st(['#02529c','#fff','#dc1e35']),
POL:st(['#fff','#dc143c']),CZE:st(['#fff','#d7141a']),SVK:st(['#fff','#0b4ea2','#ee1c25']),HUN:st(['#ce2939','#fff','#477050']),ROM:st(['#002b7f','#fcd116','#ce1126'],1),BUL:st(['#fff','#00966e','#d62612']),GRE:st(['#0d5eaf','#fff','#0d5eaf']),CRO:st(['#ff0000','#fff','#171796']),SRB:st(['#c6363c','#0c4076','#fff']),SLO:st(['#fff','#005da4','#ed1c24']),BIH:st(['#002395','#ffd100','#002395']),AUT:st(['#ef3340','#fff','#ef3340']),SUI:st(['#ff0000','#fff','#ff0000']),IRL:st(['#169b62','#fff','#ff883e'],1),SCO:st(['#0065bf','#fff','#0065bf']),WAL:st(['#00ab39','#fff','#d21034']),
RUS:st(['#fff','#0039a6','#d52b1e']),JPN:st(['#fff','#bc022d','#fff']),KOR:st(['#fff','#cd2e3a','#fff']),CHN:st(['#de2910','#ffde00','#de2910']),AUS:st(['#00008b','#fff','#00008b']),IRN:st(['#239f40','#fff','#da0000']),KSA:st(['#006c35','#fff','#006c35']),ISR:st(['#fff','#0038b8','#fff']),
ITA:st(['#009246','#fff','#ce2b37'],1),IDN:st(['#ef3340','#fff']),KEN:'<svg viewBox="0 0 24 16"><rect width="24" height="4.7" fill="#000"/><rect y="4.7" width="24" height="1.1" fill="#fff"/><rect y="5.8" width="24" height="4.4" fill="#bb0000"/><rect y="10.2" width="24" height="1.1" fill="#fff"/><rect y="11.3" width="24" height="4.7" fill="#006600"/><path d="M12 4.5c-3 2-3 5 0 7 3-2 3-5 0-7z" fill="#fff"/><path d="M12 5.3c-1.8 1.6-1.8 3.8 0 5.4 1.8-1.6 1.8-3.8 0-5.4z" fill="#bb0000"/></svg>',
CPV:'<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#003893"/><rect y="9" width="24" height="1" fill="#fff"/><rect y="10.2" width="24" height="1.1" fill="#cf2027"/><rect y="11.5" width="24" height="1" fill="#fff"/><g fill="#ffce00"><circle cx="7" cy="3.2" r=".55"/><circle cx="9.2" cy="3.9" r=".55"/><circle cx="10.5" cy="6" r=".55"/><circle cx="10" cy="8.3" r=".55"/><circle cx="8" cy="9.5" r=".55"/><circle cx="5.7" cy="9.1" r=".55"/><circle cx="4.3" cy="7.2" r=".55"/><circle cx="4.6" cy="4.9" r=".55"/><circle cx="5.6" cy="3.4" r=".55"/><circle cx="7.7" cy="6.4" r=".55"/></g></svg>',
DOM:'<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#fff"/><path d="M0 0h10v6H0zM14 0h10v6H14zM0 10h10v6H0zM14 10h10v6H14z" fill="#002d62"/><path d="M14 0h10v6H14zM0 10h10v6H0z" fill="#ce1126"/><rect x="10" width="4" height="16" fill="#fff"/><rect y="6" width="24" height="4" fill="#fff"/><circle cx="12" cy="8" r="1.4" fill="#2d8b57"/></svg>',
GNB:'<svg viewBox="0 0 24 16"><rect x="0" width="7" height="16" fill="#ce1126"/><rect x="7" width="17" height="8" fill="#fcd116"/><rect x="7" y="8" width="17" height="8" fill="#009e49"/><circle cx="3.5" cy="8" r="1.7" fill="#000"/></svg>',
GEO:st(['#fff','#ff0000','#fff']),ARM:st(['#d90012','#0033a0','#f2a800']),AZE:st(['#00b5e2','#ef3340','#509e2f']),KAZ:st(['#00afca','#ffd100','#00afca']),UZB:st(['#1eb53a','#0099b5','#ce1126']),MLI:st(['#14b53a','#fcd116','#ce1126'],1),GUI:st(['#ce1126','#fcd116','#009460'],1),COD:st(['#007fff','#f7d618','#ce1021']),ANG:st(['#cc092f','#000','#cc092f']),ZAM:st(['#198a00','#ef7d00','#000']),ZIM:st(['#319208','#ffd200','#de2010']),
CYP:st(['#fff','#0038a8','#fff']),EST:st(['#0072ce','#000','#fff']),LAT:st(['#9e3039','#fff','#9e3039']),LIT:st(['#fdb913','#006a44','#c1272d']),MKD:st(['#d20000','#ffe600','#d20000']),ALB:st(['#e41e20','#000','#e41e20']),MNE:st(['#c40308','#d3ae3b','#c40308']),MDA:st(['#003da5','#ffd100','#c1272d'],1),LUX:st(['#ed2939','#fff','#00a1de']),MLT:st(['#fff','#cf142b'],1),CRC:st(['#002b7f','#fff','#ce1126']),PAN:st(['#fff','#d21034','#005293']),JAM:st(['#000','#fed100','#009b3a']),CAN:st(['#ff0000','#fff','#ff0000'],1),HON:st(['#0073cf','#fff','#0073cf']),
SWZ:st(['#3e5eb9','#ffd900','#b10c0c']),TOG:st(['#006a4e','#ffce00','#d21034']),BEN:st(['#008751','#fcd116','#e8112d']),BFA:st(['#ef2b2d','#009e49','#fcd116']),GAB:st(['#009e60','#fcd116','#3a75c4']),CGO:st(['#009543','#fbde4a','#dc241f']),LBR:st(['#bf0a30','#fff','#002868']),SLE:st(['#1eb53a','#fff','#0072c6']),
SCG:st(['#003893','#fff','#de0000'])};
const FL_NEUTRA='<svg viewBox="0 0 24 16"><rect width="24" height="16" fill="#334155"/><rect x="1" y="1" width="22" height="14" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="3 2"/></svg>';
const FL_ALIAS={ENG:'ING',GBR:'ING',UK:'ING',GER:'ALE',DEU:'ALE',NED:'HOL',NLD:'HOL',NET:'HOL',SCO:'SCO',WAL:'WAL',NIR:'ING',DEN:'DEN',DNK:'DEN',SWE:'SWE',NOR:'NOR',FIN:'FIN',CRO:'CRO',HRV:'CRO',SRB:'SRB',YUG:'SCG',SCG:'SCG',FRY:'SCG',URS:'RUS',RUS:'RUS',TCH:'CZE',CZE:'CZE',SUI:'SUI',CHE:'SUI',ROM:'ROM',ROU:'ROM',GRE:'GRE',GRC:'GRE',TUR:'TUR',TURKEY:'TUR',UKR:'UCR',URU:'URU',URUGUAY:'URU',ARG:'ARG',BRA:'BRA',ESP:'ESP',FRA:'FRA',POR:'POR',BEL:'BEL',ITA:'ITA',MAR:'MAR',MEX:'MEX',USA:'USA',
 SPAIN:'ESP',ESPANA:'ESP',ESPANHA:'ESP',BRASIL:'BRA',BELGIUM:'BEL',BELGICA:'BEL',FRANCE:'FRA',FRANCIA:'FRA',GERMANY:'ALE',ALEMANIA:'ALE',ENGLAND:'ING',INGLATERRA:'ING',NETHERLANDS:'HOL',HOLANDA:'HOL',PAISESBAJOS:'HOL',PORTUGAL:'POR',TURQUIA:'TUR',UCRANIA:'UCR',UKRAINE:'UCR',MARRUECOS:'MAR',MOROCCO:'MAR',COSTADEMARFIL:'CIV',IVORYCOAST:'CIV',CAMERUN:'CMR',ARGELIA:'ALG',ALGERIA:'ALG',CABOVERDE:'CPV',CAPEVERDE:'CPV',DOMINICANREPUBLIC:'DOM',REPUBLICADOMINICANA:'DOM',GUINEABISSAU:'GNB',GUINEABISAU:'GNB',INDONESIA:'IDN',KENIA:'KEN',KENYA:'KEN',ESLOVENIA:'SLO',SLOVENIA:'SLO',ESLOVAQUIA:'SVK',SLOVAKIA:'SVK',ITALIA:'ITA',CROACIA:'CRO',GRECIA:'GRE',IRLANDA:'IRL',ESCOCIA:'SCO',GALES:'WAL',SUIZA:'SUI',POLONIA:'POL',NORUEGA:'NOR',SUECIA:'SWE',DINAMARCA:'DEN',FINLANDIA:'FIN',ISLANDIA:'ISL',RUMANIA:'ROM',BULGARIA:'BUL',HUNGRIA:'HUN',ALBANIA:'ALB',CHEQUIA:'CZE',AUSTRIA:'AUT',ESTADOSUNIDOS:'USA',COREADELSUR:'KOR',SUDAFRICA:'RSA',JAPON:'JPN',CANADA:'CAN',MEXICO:'MEX',GUADALUPE:'FRA',SVN:'SLO',DZA:'ALG',GLP:'FRA'};
const flagKey=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const FL_ALIAS_NORMALIZED=Object.fromEntries(Object.entries(FL_ALIAS).map(([name,code])=>[flagKey(name),code]));
const flag=n=>{const raw=String(n||'').trim(),normalized=flagKey(raw),key=FL_ALIAS_NORMALIZED[normalized]||(FL[normalized]?normalized:raw);return`<span class="flag${FL[key]?'':' flag--unknown'}" title="${raw||'nacionalidad sin evidencia'}">${FL[key]||FL_NEUTRA}</span>`};
const natp=p=>p.ex?`<span class="nat">${p.ex}</span>`:'';
const hv=v=>v>=88?'hi':v<70?'lo':'';
function forma(p){if(p.goals>=8)return{cls:'up',ico:'↑'};if(p.en>=90)return{cls:'up',ico:'↑'};if(p.en<70)return{cls:'down',ico:'↓'};return{cls:'eq',ico:'→'}}
function toast(m){const t=doc.getElementById('toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),2600)}
function loc(id){for(const a of['xi','bench','out']){const i=S[a].indexOf(id);if(i>=0)return{a,i}}}
function swap(a,b){if(a===b)return false;const la=loc(a),lb=loc(b),pa=PL[a],pb=PL[b];
 if(unavail(pa)&&lb.a!=='out'||unavail(pb)&&la.a!=='out'){const bp=unavail(pa)&&lb.a!=='out'?pa:pb;toast(bp.name+' '+unavailWhy(bp));snd('err');return false}
 S[la.a][la.i]=b;S[lb.a][lb.i]=a;toast(pa.name+' ⇄ '+pb.name);snd('whoosh');return true}
function autofill(keep){const pool=[...S.xi,...S.bench].filter(id=>!unavail(PL[id])),used=new Set(),old=S.xi.slice();
 S.xi=F[S.form].map(s=>{let best=null,bs=-1;pool.forEach(id=>{if(used.has(id))return;const sc=eff(PL[id],s[0])+(keep&&old.includes(id)?2:0);if(sc>bs){bs=sc;best=id}});used.add(best);return best});
 S.bench=pool.filter(id=>!used.has(id)).sort((a,b)=>PL[b].media-PL[a].media)}
function autoCall(){const all=Object.values(PL).filter(p=>!unavail(p)).sort((a,b)=>b.media-a.media).map(p=>p.id);
 S.xi=all.slice(0,11);
 S.bench=all.slice(11,20);
 S.out=Object.values(PL).filter(p=>!S.xi.includes(p.id)&&!S.bench.includes(p.id)).map(p=>p.id);
 autofill(true);}

function pickTrainFor(p){
 if(unavail(p))return 'EF';
 const pool=TRAIN_POOL[p.z]||TRAIN_POOL.MED;
 const statMap={EF:'en',GEN:null,TI:'rm',FE:'rm',EN:'def',VE:'vel',RE:'res',AG:'rg',PA:'pa',CA:'pa',PO:'def'};
 let best=pool[0],bestVal=999;
 pool.forEach(t=>{
  const k=statMap[t];
  let v;
  if(k==null){v=Math.min(p.vel,p.res,p.def,p.pa,p.rg,p.rm)}
  else{v=p[k]}
  if(t==='EF'&&p.en<80)v-=10;
  if(p.z==='DEL'&&(t==='TI'||t==='FE'))v-=3;
  if(p.z==='DEF'&&t==='EN')v-=3;
  if(p.z==='MED'&&t==='PA')v-=3;
  if(p.z==='POR'&&t==='PO')v-=4;
  if(v<bestVal){bestVal=v;best=t}
 });
 return best;
}
function applyAutoTrain(){
 const ph=physio();
 const pool=[...Object.values(PL)].filter(p=>!unavail(p)).sort((a,b)=>b.media-a.media);
 pool.forEach((p,i)=>{
  const t=S.train[p.id];
  if(i<ph.trainSlots){t.type=pickTrainFor(p)}
  else{t.type='general'}
 });
}
function applyTrainProgress(){
 const ph=physio();
 const individuales=[...Object.values(PL)].filter(p=>!unavail(p)).sort((a,b)=>b.media-a.media).slice(0,ph.trainSlots).map(p=>p.id);
 Object.values(PL).forEach(p=>{
  const t=S.train[p.id];if(!t||t.type==='none')return;
  const isInd=individuales.includes(p.id);
  const bonus=isInd?(ph.bonusTrain||1):0.4;
  const inc=(t.type==='general'?0.6:1.0)*bonus*3;
  t.prog+=inc;
  if(t.prog>=100){
   t.prog=0;
   const type=T_KEYS[t.type];
   if(type&&type.stat){p[type.stat]=Math.min(99,p[type.stat]+1)}
   else{
    const keys=['vel','res','def','pa','rg','rm'];
    const low=keys.reduce((a,k)=>p[k]<p[a]?k:a,keys[0]);
    p[low]=Math.min(99,p[low]+1);
   }
   p.media=Math.round((p.vel+p.res+p.def+p.pa+p.rg+p.rm)/6*0.9+p.media*0.1);
  }
 });
}

/* ── Retratos profesionales ── */
const SKIN=['#e8c39e','#d7b08a','#c69a72','#8d5a3b','#6b3f24','#f1d3b3','#a56a45'];
const HAIR=['#1a1a1a','#2c1e14','#5a3a1e','#8a6b3a','#c9c2b5','#3a2c20'];
const ZC={POR:'#e0b53a',DEF:'#5b8def',MED:'#3ecf94',DEL:'#f28c4a'};
function hash(str){let h=0;for(let i=0;i<str.length;i++)h=(h*31+str.charCodeAt(i))>>>0;return h}
function playerAvatar(p,z,size=54){
 /* [PCF7] foto real cosechada si existe — misma regla que la base de
    datos; los retratos verticales anclan el recorte arriba para conservar
    la cara y el arte vectorial queda de fallback. */
 const photo=p.photo?`<img class="av-photo" src="${p.photo}" width="${size}" height="${size}" onload="this.style.objectPosition=this.naturalHeight>this.naturalWidth*1.1?'50% 0%':'50% 50%'" onerror="this.remove()" alt="">`:'';
 return `<span class="player-photo" style="--avatar-size:${size}px"><span class="player-photo__fallback">${playerAvatarSvg(p,z,size)}</span>${photo}</span>`}
function playerAvatarSvg(p,z,size=54){
 const c=ZC[z]||'#5b8def';
 const h=hash(String(p.id)+p.name);
 const skin=SKIN[h%SKIN.length];
 const hair=HAIR[(h>>3)%HAIR.length];
 const hairStyle=(h>>5)%4;
 const uid='pv'+p.id;
 return `<svg class="av" width="${size}" height="${size}" style="width:${size}px;height:${size}px" viewBox="0 0 64 64" aria-hidden="true">
 <defs>
  <radialGradient id="bgr${uid}" cx=".5" cy=".2" r=".9"><stop offset="0" stop-color="#33445e"/><stop offset="1" stop-color="#141b28"/></radialGradient>
  <linearGradient id="skn${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skin}"/><stop offset="1" stop-color="${skin}" stop-opacity=".85"/></linearGradient>
  <linearGradient id="shirt${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".75"/></linearGradient>
  <clipPath id="clip${uid}"><rect width="64" height="64" rx="12"/></clipPath>
 </defs>
 <g clip-path="url(#clip${uid})">
  <rect width="64" height="64" fill="url(#bgr${uid})"/>
  <circle cx="32" cy="26" r="20" fill="${c}" opacity=".08"/>
  <path d="M8 64c0-12 9-19 24-19s24 7 24 19z" fill="url(#shirt${uid})"/>
  <path d="M22 49c3 4 7 6 10 6s7-2 10-6" stroke="#fff" stroke-opacity=".35" stroke-width="1.5" fill="none"/>
  <path d="M24 47l8 5 8-5" fill="#fff" fill-opacity=".12"/>
  <path d="M27 38c0 3 2 5 5 5s5-2 5-5v-3H27z" fill="${skin}"/>
  <ellipse cx="20.5" cy="27" rx="2.6" ry="3.4" fill="${skin}"/>
  <ellipse cx="43.5" cy="27" rx="2.6" ry="3.4" fill="${skin}"/>
  <ellipse cx="32" cy="26" rx="11.5" ry="13" fill="url(#skn${uid})"/>
  <path d="M32 13c6 0 11 5 11 13s-5 13-11 13c4-3 6-7 6-13s-2-10-6-13z" fill="#000" opacity=".08"/>
  ${hairStyle===0?`<path d="M20.5 24c0-8 5-12 11.5-12s11.5 4 11.5 12c-2-5-6-7-11.5-7s-9.5 2-11.5 7z" fill="${hair}"/>`:
    hairStyle===1?`<path d="M20 25c0-9 6-13 12-13s12 4 12 13c-1-6-5-9-12-9s-11 3-12 9z" fill="${hair}"/><path d="M20 25c1-4 4-6 8-6" stroke="${hair}" stroke-width="2" fill="none"/>`:
    hairStyle===2?`<path d="M19.5 26c0-9 6-14 12.5-14s12.5 5 12.5 14c-2-7-6-10-12.5-10s-10.5 3-12.5 10z" fill="${hair}"/>`:
    `<path d="M21 22c2-7 6-10 11-10s9 3 11 10c-2-3-6-5-11-5s-9 2-11 5z" fill="${hair}"/>`}
  <path d="M25 23.5q3 -1 6 0" stroke="${hair}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <path d="M33 23.5q3 -1 6 0" stroke="${hair}" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <ellipse cx="27.5" cy="27" rx="2.1" ry="1.5" fill="#fff"/>
  <ellipse cx="36.5" cy="27" rx="2.1" ry="1.5" fill="#fff"/>
  <circle cx="27.8" cy="27" r="1.1" fill="#2a1d12"/>
  <circle cx="36.2" cy="27" r="1.1" fill="#2a1d12"/>
  <circle cx="27.4" cy="26.6" r=".35" fill="#fff"/>
  <circle cx="35.8" cy="26.6" r=".35" fill="#fff"/>
  <path d="M32 28v3l-1.4 1.2" stroke="#000" stroke-opacity=".18" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <path d="M29 34q3 1.8 6 0" stroke="#7a3a2a" stroke-width="1.4" fill="none" stroke-linecap="round"/>
  <g transform="translate(50 10)">
   <circle r="8" fill="#0b1328" opacity=".85"/>
   <text text-anchor="middle" y="3.5" font-family="Rajdhani,sans-serif" font-size="9" font-weight="800" fill="${c}">${p.num}</text>
  </g>
 </g>
 </svg>`}

/* ── Vistas ── */
function row(id,i){const p=PL[id],slot=F[S.form][i],ft=fit(p,slot[0]),code=slotCode(slot),c=[S.sel===id?'sel':'',S.arm===id?'arm':''].join(' '),fm=forma(p);
 const demTitle=`${ft.t} · ${DEM_NAMES[code]||code}`;
 return`<tr class="z-${Z(slot[0])} ${c}" data-pid="${id}" draggable="true"><td class="h">${p.num}</td><td class="player-name"><span class="tbl-player">${playerAvatar(p,p.z,32)}${flag(p.nat)}<strong>${p.name}</strong>${natp(p)}</span></td><td><span class="dem ${ft.lv}" title="${demTitle}">${demText(p,ft,slot)}</span></td><td class="lo">${p.age}</td>${['vel','res','def','pa','rg','rm'].map(k=>`<td class="${hv(p[k])}">${p[k]}</td>`).join('')}<td class="${hv(p.en)}">${p.en}%</td><td class="${hv(p.mo)}">${p.mo}%</td><td><span class="med ${ft.lv}">${Math.round(p.media*ft.f)}</span><span class="form ${fm.cls}" title="Forma">${fm.ico}</span></td></tr>`}
function bi(id){const p=PL[id],c=[S.sel===id?'sel':'',S.arm===id?'arm':'',unavail(p)?'off':''].join(' '),fm=forma(p);
 return`<div class="bi z-${p.z} ${c}" data-pid="${id}" title="${esc(p.name)} · ${esc(p.pos)}" aria-label="${esc(p.name)}" draggable="true"><span class="pp">${p.pos}</span><span class="nm">${flag(p.nat)}<strong>${p.name}</strong>${natp(p)}${p.injury?`<span class="tag">${p.injury}</span>`:''}${p.away?`<span class="tag tag--int">INT</span>`:''}</span><span class="en">${p.en}%</span><span class="med">${p.media}</span><span class="form ${fm.cls}">${fm.ico}</span></div>`}
function pitchName(name){
 return String(name||'').trim();
}
function pitch(){
 const pn=S.xi.map((id,i)=>{
  const p=PL[id],s=F[S.form][i],ft=fit(p,s[0]),c=[ft.lv,S.sel===id?'sel':'',S.arm===id?'arm':''].join(' ');
  const x=100-s[2],y=Math.max(16,Math.min(84,s[1]));
  return`<div class="pn z-${Z(s[0])} ${c}" data-pid="${id}" title="${esc(p.name)}" aria-label="${esc(p.name)}" draggable="true" style="left:${x}%;top:${y}%"><div class="dot">${p.num}</div><span class="lb" title="${esc(p.name)}"><span class="lb-name">${esc(pitchName(p.name))}</span></span></div>`
 }).join('');
 const L='stroke="rgba(255,255,255,.5)" stroke-width=".45" fill="none"';
 return`<div class="pitch pitch--horizontal"><svg viewBox="0 0 90 68" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%" aria-hidden="true"><rect x="2" y="2" width="86" height="64" ${L}/><path d="M45 2v64" ${L}/><circle cx="45" cy="34" r="7.3" ${L}/><rect x="2" y="13.8" width="16.5" height="40.4" ${L}/><rect x="2" y="24.8" width="5.5" height="18.4" ${L}/><rect x="71.5" y="13.8" width="16.5" height="40.4" ${L}/><rect x="82.5" y="24.8" width="5.5" height="18.4" ${L}/></svg>${pn}</div>`
}
let lbRetries=0;
function placePitchLabels(){
 if(!INTEGRADO)return;
 const field=doc.querySelector('.pitch'),nodes=field?[...field.querySelectorAll('.pn')]:[];
 if(!field||!nodes.length)return;
 /* Carrera con el <link> del CSS del shadow: si la hoja no ha llegado
    aún, .lb no está posicionado y TODAS las medidas son basura (los
    picks salen al azar y quedan grabados en data-label-side). Espera
    al frame siguiente — tope ~2s; si el CSS nunca llega, las chapas
    quedan ocultas, no mal puestas. */
 const probe=nodes[0].querySelector('.lb');
 if(probe&&getComputedStyle(probe).position!=='absolute'){
  if(lbRetries++<120){requestAnimationFrame(placePitchLabels);return}
 }
 lbRetries=0;
 const fieldRect=field.getBoundingClientRect();
 const dots=nodes.map(node=>({id:node.dataset.pid,rect:node.querySelector('.dot')?.getBoundingClientRect()})).filter(x=>x.rect);
 const placed=[];
 const overlaps=(a,b,gap=2)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
 const inBounds=rect=>rect.left>=fieldRect.left+2&&rect.right<=fieldRect.right-2&&rect.top>=fieldRect.top+2&&rect.bottom<=fieldRect.bottom-2;
 nodes.slice().sort((a,b)=>parseFloat(a.style.top)-parseFloat(b.style.top)||parseFloat(a.style.left)-parseFloat(b.style.left)).forEach(node=>{
  const rect=node.getBoundingClientRect(),fx=(rect.left+rect.right)/2,fy=(rect.top+rect.bottom)/2;
  const rx=(fx-fieldRect.left)/fieldRect.width,ry=(fy-fieldRect.top)/fieldRect.height;
  const sides=ry<.28?['down','right','left','up']:ry>.72?['up','right','left','down']:ry<.5?['up','down','right','left']:['down','up','right','left'];
  let best=null,bestScore=Infinity;
  const labelEl=node.querySelector('.lb');
  /* Cada lado se evalúa en dos alturas: la normal y una segunda fila
     («far») que baja exactamente una etiqueta propia + margen — los
     nombres de dos líneas no caben a la misma altura y un offset fijo
     no despeja el solape (Konaté↔Militão, Valverde↔Tchouaméni). */
  const step=labelEl?Math.ceil(labelEl.getBoundingClientRect().height)+8:20;
  sides.forEach((side,index)=>{
   /* Tres alturas por lado: normal, «far» (una etiqueta de escalón) y
      «far2» (dos) — una línea de 4-5 medios (3-2-4-1) necesita escalonar
      tres filas; con dos quedaban colisiones forzadas. */
   for(const off of['','far','far2']){
    node.dataset.labelSide=side;
    if(off){node.dataset.labelOffset=off;node.style.setProperty('--lb-step',`${step}px`)}
    else{delete node.dataset.labelOffset;node.style.removeProperty('--lb-step')}
    node.dataset.labelReady='';
    const labelRect=labelEl.getBoundingClientRect();
    const markerHits=dots.filter(dot=>dot.id!==node.dataset.pid&&overlaps(labelRect,dot.rect,2)).length;
    const labelHits=placed.filter(other=>overlaps(labelRect,other,3)).length;
    const score=markerHits*10+labelHits*20+(inBounds(labelRect)?0:5)+index*.01+(off==='far'?.05:off?.10:0);
    if(score<bestScore){bestScore=score;best={side,rect:labelRect,offset:off}}
   }
  });
  if(best){node.dataset.labelSide=best.side;
   if(best.offset){node.dataset.labelOffset='far';node.style.setProperty('--lb-step',`${step}px`)}
   else{delete node.dataset.labelOffset;node.style.removeProperty('--lb-step')}
   node.dataset.labelReady='';placed.push(best.rect)}
 });
}
function card(id=S.sel,selectionChanged=false){const p=PL[id],sl=slotOf(p.id),ft=sl?fit(p,sl):fit(p,p.pos),e=Math.round(p.media*ft.f);
 return`<div class="card pc${selectionChanged?' pc--swap':''} z-${p.z}" data-id="${p.id}"><div class="ph">${playerAvatar(p,sl?Z(sl):p.z)}<div class="w"><b>${flag(p.nat)}${p.name}</b> <span class="lo" style="font-size:11.5px;font-weight:500">${p.age} años</span><small>${p.pos} · ${p.role}${p.sec.length?' · Sec: '+p.sec.join(', '):''}</small></div><span class="med ${ft.lv}">${e}</span></div>
 <div class="fr"><span class="fit ${ft.lv}">${sl?ft.t+' · '+ft.pct+'%':p.away?'Con la selección':'En '+(S.bench.includes(p.id)?'el banquillo':'no convocados')}</span></div>
 <div class="st">${[['VEL','vel'],['RES','res'],['DEF','def'],['PAS','pa'],['REG','rg'],['REM','rm']].map(([l,k])=>`<div><span>${l}<b>${p[k]}</b></span><i><u class="${p[k]>=88?'hi':''}" style="width:${Math.max(8,p[k])}%"></u></i></div>`).join('')}</div>
 <div class="mt"><div>Contrato<b>${p.contract}</b></div><div>Cláusula<b>${p.clause}</b></div><div>Valor<b>${p.value}</b></div><div>Ficha<b>${p.salary}</b></div></div></div>`}
function assistantPanel(){
 const a=assistant();
 return `<section class="card asst2" data-employee-card data-act="tab" data-v="tacticas" title="Ir a Tácticas" role="button" tabindex="0">
  <div class="asst2__head">
    ${staffPortrait(a,64)}
    <div class="asst2__identity">
      <span class="asst2__eyebrow">Cuerpo técnico · segundo entrenador</span>
      <b title="${esc(a.name)}">${esc(a.name)}</b>
      <span class="tagpill gold">${esc(a.role)}</span>
    </div>
  </div>
  <p class="asst2__desc" title="${esc(a.desc)}">${esc(a.desc)}</p>
  <div class="asst2__metrics">
    <div><span>Secundaria</span><b>−${Math.round((1-a.posSec)*100)}%</b></div>
    <div><span>Fuera de puesto</span><b>−${Math.round((1-a.posOut)*100)}%</b></div>
  </div>
 </section>`}
function trainCard(p){const t=S.train[p.id];const type=T_KEYS[t.type]||null;
 return `<div class="tcard z-${p.z} ${S.autoTrain?'auto':''}" data-tid="${p.id}">
   <div class="trow">${playerAvatar(p,p.z,42)}<div class="tname"><b>${flag(p.nat)}${p.name}</b><small>${p.pos} · Media ${p.media}</small></div></div>
   <select data-train="${p.id}" ${isInj(p)?'disabled':''}><option value="" ${!t.type?'selected':''}>Sin trabajo</option>${TRAIN_TYPES.map(x=>`<option value="${x.id}" ${t.type===x.id?'selected':''}>${x.name}</option>`).join('')}</select>
   <div class="prog"><u class="${t.prog>=100?'done':''}" style="width:${Math.min(100,t.prog)}%"></u></div>
   <div class="plabel"><span>${type?type.name:'Sin trabajo'}</span><span><b>${Math.round(t.prog)}%</b> ${type&&type.stat?'· '+type.stat.toUpperCase():''}</span></div>
  </div>`}
function secEntrenamiento(all){
 const ph=(STAFF.prep&&STAFF.prep.name?STAFF.prep:physio());
 const groups=[['POR','Porteros'],['DEF','Defensas'],['MED','Medios'],['DEL','Delanteros']];
 return `<div class="card train">
  <div class="train-head">
    <div class="coach-card">
      ${staffPortrait(ph,60)}
      <div class="coach-info">
        <b>${ph.name}</b>
        <small>${ph.role}${DYN.prepNivel?` · metodología ${DYN.prepNivel} — ritmo de progreso ×${(0.7+0.15*DYN.prepNivel).toFixed(2)}`:''}</small>
        <div class="tags">
          <span class="tagpill">${DYN.trainCount!=null?DYN.trainCount:0} entrenando</span>
          <span class="tagpill ok">El progreso rinde al pasar la jornada</span>
        </div>
      </div>
    </div>
    <div class="coach-side">
      <div class="it"><div class="row"><span class="lo">Una categoría por jugador</span><b style="color:var(--gold-deep)">${DYN.trainMax||30} plazas</b></div></div>
    </div>
  </div>
  <div class="train-toolbar">
    <div class="stat">Entrenando <b>${DYN.trainCount!=null?DYN.trainCount:0}/${DYN.trainMax||30}</b></div>
    <div class="stat">Progreso medio <b>${Math.round(Object.values(S.train).reduce((a,t)=>a+t.prog,0)/all.length)}%</b></div>
    <div class="spacer"></div>
    <button class="btn ${S.autoTrain?'go':''}" data-act="auto-train">${S.autoTrain?'✓ Auto realista':'Auto por posición'}</button>
  </div>
  <div class="train-groups">${groups.map(([z,label])=>{const ps=all.filter(p=>p.z===z);if(!ps.length)return '';
   const doing=ps.filter(p=>{const t=S.train[p.id];return t&&t.type}).length;
   return`<section class="tp-group z-${z}"><h4 class="tp-group__title"><i></i>${label}<span>${doing}/${ps.length} entrenando</span></h4><div class="tp-group__grid">${ps.map(trainCard).join('')}</div></section>`}).join('')}</div>
 </div>`}
function dorsalItem(p){return`<button class="dp z-${p.z} ${S.dp===p.id?'on':''}" data-act="dp" data-v="${p.id}">${playerAvatar(p,p.z,32)}<div><strong>${flag(p.nat)}${p.name}</strong><small>${p.pos}</small></div><span class="c"><svg viewBox="0 0 40 36" aria-hidden="true"><path d="M13 2L2 8l4 10 5-2v19h18V16l5 2 4-10-11-6c-1 4-4 5-7 5s-6-1-7-5z"/></svg><b>${p.num}</b></span></button>`}
function secDorsales(all){
 const c=PL[S.dp],groups=[['POR','Porteros'],['DEF','Defensas'],['MED','Medios'],['DEL','Delanteros']];
 return`<div class="card panel"><h3>Dorsales</h3><div class="dgrid"><div class="dl">${groups.map(([zone,label])=>{const players=all.filter(p=>p.z===zone);return players.length?`<section class="dp-group" data-pos-group="${zone}"><h4 class="dp-group__title">${label}<span>${players.length}</span></h4><div class="dp-group__grid">${players.map(dorsalItem).join('')}</div></section>`:''}).join('')}</div><div class="dr"><div class="dr__selected"><b>${flag(c.nat)}${c.name}</b><span class="lo">· elige su dorsal</span></div><div class="nums">${Array.from({length:99},(_,i)=>{const n=i+1,o=all.find(x=>x.num===n);return`<button class="nn ${o?(o.id===c.id?'cur':'tk'):''}" data-act="setnum" data-v="${n}" title="${o?o.name:'Libre'}"><svg viewBox="0 0 40 36" aria-hidden="true"><path d="M13 2L2 8l4 10 5-2v19h18V16l5 2 4-10-11-6c-1 4-4 5-7 5s-6-1-7-5z"/></svg><b>${n}</b></button>`}).join('')}</div><div class="lo dr__hint">Si eliges un dorsal en uso, se intercambia con su dueño.</div></div></div></div>`
}
function secTiradores(all){const keys=[['penalties','Penaltis','PA','pa'],['freeKicks','Faltas directas','PA','pa'],['leftCorner','Córner izquierdo','RM','rm'],['rightCorner','Córner derecho','RM','rm']];
 return`<div class="card panel"><div class="fr" style="margin-bottom:12px"><h3 style="margin:0">Especialistas a balón parado</h3><button class="btn go" data-act="auto-tk">Auto-asignar mejores</button></div><div class="tk-layout"><div class="tk-list">${keys.map(([k,l,stat,key])=>{const p=PL[S.tk[k]]||all[0];const val=p[key];const bp=all.reduce((b,x)=>x[key]>b[key]?x:b,all[0]);
 return`<div class="tk-card"><h4>${l}</h4><div class="row"><div style="flex:1;display:flex;align-items:center;gap:8px">${playerAvatar(p,p.z,32)}<span class="tk-flag">${flag(p.nat)}</span><select data-tk="${k}" style="flex:1">${all.map(x=>`<option value="${x.id}" ${S.tk[k]===x.id?'selected':''}>#${x.num} ${x.name} (${x.pos} · ${stat} ${x[key]})</option>`).join('')}</select></div><span class="med">${val}</span></div><div class="best">Mejor sugerido: <b>${bp.name}</b> (${stat} ${bp[key]}) ${val<bp[key]?'· puedes mejorar':''}</div><div class="bars"><div class="b">PA<i><u style="width:${p.pa}%"></u></i></div><div class="b">RM<i><u class="rm" style="width:${p.rm}%"></u></i></div></div></div>`}).join('')}</div><div class="tk-side"><h4>Detalle del lanzador</h4>${keys.map(([k,l,stat,key])=>{const p=PL[S.tk[k]]||all[0];return`<div class="p">${playerAvatar(p,p.z,42)}<div style="flex:1"><b>${flag(p.nat)}${l}</b><div class="lo" style="font-size:11px">${p.name} · ${stat} ${p[key]}</div></div><span class="med">${p[key]}</span></div>`}).join('')}</div></div></div>`}
function secLesiones(all){
 const ph=physio();
 const injured=S.inj.map(j=>({j,p:PL[j.id]})).filter(x=>x.p);
 const weeks=injured.reduce((n,{j})=>n+Math.max(0,Number(j.w)||0),0);
 const costM=value=>{const n=Math.max(0,Number(value)||0);return n>10000?n/1e6:n};
 const weeklyCost=injured.reduce((n,{j})=>n+costM(j.cost),0);
 const moneyM=value=>`${Number(value||0).toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1})} M €`;
 const severityName={leve:'Leve',moderada:'Moderada',grave:'Grave'};
 const cards=injured.map(({j,p})=>{
   const total=Math.max(1,Number(j.total)||Number(j.w)||1);
   const remaining=Math.max(0,Number(j.w)||0);
   const recovered=Math.max(0,Math.min(100,Math.round((total-remaining)/total*100)));
   const severity=['leve','moderada','grave'].includes(j.sev)?j.sev:'leve';
   const tier=INS[S.ins[j.id]||0]||INS[0];
   const diagnosis=j.reason||String(p.injury||'Lesión').split(' · ')[0];
   const cover=tier.cover?`${Math.round(tier.cover*100)}% tratamiento${tier.cover===1?' + ficha':''}`:'Sin cobertura';
   return`<article class="inj-card${injured.length===1?' inj-card--solo':''}" data-pid="${j.id}">
    <div class="inj-card__top">
      <div class="inj-card__player">${playerAvatar(p,p.z,42)}<div class="inj-card__player-id"><b>${flag(p.nat)}${esc(p.name)}</b><small>${esc(p.pos)} · Media ${p.media}</small></div></div>
      <span class="inj-card__severity inj-card__severity--${severity}">${severityName[severity]}</span>
    </div>
    <div class="inj-card__diagnosis">${esc(diagnosis)}</div>
    <div class="inj-card__recovery">
      <div class="inj-card__recovery-head"><span>Recuperación</span><b>${remaining} sem. restantes</b></div>
      <div class="inj-card__track" role="progressbar" aria-label="Progreso de recuperación de ${esc(p.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${recovered}"><i style="width:${recovered}%"></i></div>
    </div>
    <div class="inj-card__facts">
      <span>Tratamiento / jornada<b>${moneyM(costM(j.cost))}</b></span>
      <span>Cobertura<b>${esc(cover)}</b></span>
    </div>
   </article>`;
 }).join('');
 return`<section class="card panel clinic clinic--injuries" aria-label="Parte médico">
  <header class="clinic__head">
    <div class="clinic__identity">${staffPortrait(ph,52)}<div><span class="clinic__kicker">ENFERMERÍA · INFORME ACTUAL</span><h3 class="clinic__title">Parte médico</h3><span class="clinic__subtitle">${esc(ph.name)} · ${esc(ph.role)} · evolución al pasar jornada</span></div></div>
    <div class="clinic__total"><small>Coste de tratamiento por jornada</small><strong>${moneyM(weeklyCost)}</strong><em>La aseguradora descuenta la cobertura correspondiente</em></div>
  </header>
  <div class="clinic__kpis">
    <div class="clinic__kpi ${injured.length?'clinic__kpi--alert':''}"><span>Bajas activas</span><b>${injured.length}</b></div>
    <div class="clinic__kpi"><span>Semanas pendientes</span><b>${weeks}</b></div>
    <div class="clinic__kpi"><span>Disponibles</span><b>${Math.max(0,all.length-injured.length)}</b></div>
    <div class="clinic__kpi"><span>Revisiones en curso</span><b>${injured.length}</b></div>
  </div>
  <div class="clinic__list${injured.length===0?' clinic__list--empty':''}">
    ${cards||`<div class="clinic__empty"><span class="clinic__empty-mark" aria-hidden="true">+</span><b>Plantilla al completo</b><span>El cuerpo médico revisará cualquier incidencia al pasar la jornada.</span></div>`}
  </div>
  <div class="clinic__protocol">
    <div><span>01 · Seguimiento</span><b>El parte se actualiza al pasar jornada</b></div>
    <div><span>02 · Cobertura</span><b>La póliza vigente descuenta su parte</b></div>
    <div><span>03 · Alta médica</span><b>La disponibilidad vuelve al completar la baja</b></div>
  </div>
 </section>`;
}
function secSeguros(all){
 const tierOf=p=>Math.max(0,Math.min(3,Number(S.ins[p.id])||0));
 const premium=(p,tier)=>Math.max(0,Number(window.premiumOf?window.premiumOf(p,tier):INS[tier].prem)||0);
 const money=n=>Math.round(n).toLocaleString('es-ES');
 const insured=all.filter(p=>tierOf(p)>0).length;
 const weekly=all.reduce((sum,p)=>sum+premium(p,tierOf(p)),0);
 const injured=all.filter(isInj).length;
 const uncoveredStars=all.filter(p=>numVal(p.value)>=80&&!tierOf(p)&&!isInj(p)).length;
 const cards=all.map(p=>{
   const tier=tierOf(p),plan=INS[tier]||INS[0],hurt=isInj(p),value=numVal(p.value);
   const coverage=plan.cover?`${Math.round(plan.cover*100)}% tratamiento${plan.cover===1?' + ficha':''}`:'Sin cobertura';
   const note=hurt?(tier?'Póliza vigente · cambios bloqueados':'No asegurable durante la baja')
     :value>=80&&!tier?'Valor alto · prioriza la cobertura':tier?'Póliza activa':'› Añadir protección';
   const premiumText=tier?`${money(premium(p,tier))} €`:'—';
   return`<article class="ins-card${tier?' is-covered':''}${value>=80&&!tier?' is-valuable':''}${hurt?' is-injured':''}">
     <div class="ins-card__person">${playerAvatar(p,p.z,36)}<div class="ins-card__identity"><b>${flag(p.nat)}${esc(p.name)}</b><small>${esc(p.pos)} · ${esc(p.value)}</small></div></div>
     <div class="ins-card__details"><span class="ins-card__level">${esc(plan.name)}</span><span class="ins-card__premium">${premiumText}</span></div>
     <div class="ins-card__controls" aria-label="Nivel de seguro de ${esc(p.name)}">
       <button class="btn sm" type="button" data-act="ins-prev" data-v="${p.id}" aria-label="Reducir cobertura de ${esc(p.name)}" title="Reducir cobertura" ${hurt?'disabled':''}>‹</button>
       <div class="ins-card__plan"><b>${esc(coverage)}</b><small>${tier?'prima / semana':'sin prima'}</small></div>
       <button class="btn sm" type="button" data-act="ins-next" data-v="${p.id}" aria-label="Aumentar cobertura de ${esc(p.name)}" title="Aumentar cobertura" ${hurt?'disabled':''}>›</button>
     </div>
     <div class="ins-card__hint${value>=80&&!tier?' ins-card__hint--alert':''}">${note}</div>
   </article>`;
 }).join('');
 return`<section class="card panel clinic clinic--insurance" aria-label="Seguros de plantilla">
  <header class="clinic__head">
    <div class="clinic__identity"><span class="clinic__badge" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M16 3.5 27 7v8.2c0 6.2-4.2 10.6-11 13.3C9.2 25.8 5 21.4 5 15.2V7l11-3.5Z" stroke="currentColor" stroke-width="1.8"/><path d="m11.4 15.8 3 3 6.5-6.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div><span class="clinic__kicker">GESTIÓN DE RIESGO · PLANTILLA</span><h3 class="clinic__title">Protección de jugadores</h3><span class="clinic__subtitle">Ajusta el nivel por futbolista; la prima se carga en cada jornada.</span></div></div>
    <div class="clinic__total"><small>Prima semanal actual</small><strong>${money(weekly)} €</strong><em>${insured} de ${all.length} jugadores asegurados</em></div>
  </header>
  <div class="clinic__kpis">
    <div class="clinic__kpi"><span>Con póliza</span><b>${insured}/${all.length}</b></div>
    <div class="clinic__kpi"><span>Prima total / semana</span><b>${money(weekly)} €</b></div>
    <div class="clinic__kpi"><span>Jugadores en baja</span><b>${injured}</b></div>
    <div class="clinic__kpi${uncoveredStars?' clinic__kpi--alert':''}"><span>Valor alto sin cubrir</span><b>${uncoveredStars}</b></div>
  </div>
  <div class="clinic__insurance-key" aria-label="Niveles de cobertura">
    <span><b>Básica</b> · 50% tratamiento</span><span><b>Alta</b> · 80% tratamiento</span>
    <span><b>Total</b> · tratamiento + ficha</span><span>La prima escala con el contrato</span>
    <span>Lesión activa: póliza bloqueada</span>
  </div>
  <div class="ins-roster">${cards}</div>
 </section>`;
}
function secEstadisticas(all){
 const totalGoals=all.reduce((a,p)=>a+p.goals,0);const totalVal=all.reduce((a,p)=>a+numVal(p.value),0);const totalSal=all.reduce((a,p)=>a+numVal(p.salary),0);
 const xiEff=S.xi.map((id,i)=>eff(PL[id],F[S.form][i][0]));const avgXi=xiEff.length?Math.round(xiEff.reduce((a,b)=>a+b,0)/xiEff.length):0;
 const top=[...all].sort((a,b)=>b.goals-a.goals).slice(0,8);const maxG=top.length?Math.max(...top.map(p=>p.goals),1):1;
 const topMedia=[...all].sort((a,b)=>b.media-a.media).slice(0,5);const maxM=topMedia.length?Math.max(...topMedia.map(p=>p.media),1):1;
 const lines=['POR','DEF','MED','DEL'].map(z=>{const ids=S.xi.filter((id,i)=>Z(F[S.form][i][0])===z);const arr=ids.map(id=>{const i=S.xi.indexOf(id);return eff(PL[id],F[S.form][i][0])});const avg=arr.length?Math.round(arr.reduce((a,b)=>a+b,0)/arr.length):0;const sal=ids.reduce((a,id)=>a+numVal(PL[id].salary),0);return {z,avg,count:ids.length,sal}});
 const maxLineSal=Math.max(...lines.map(x=>x.sal),1);
 const ageDist=[{l:'≤23',n:all.filter(p=>p.age<=23).length},{l:'24–28',n:all.filter(p=>p.age>=24&&p.age<=28).length},{l:'29–32',n:all.filter(p=>p.age>=29&&p.age<=32).length},{l:'33+',n:all.filter(p=>p.age>=33).length}];
 const maxAge=Math.max(...ageDist.map(a=>a.n),1);
 const contracts={};all.forEach(p=>{const y=String(p.contract).trim();contracts[y]=(contracts[y]||0)+1});
 const contractList=Object.entries(contracts).sort((a,b)=>a[0].localeCompare(b[0]));
 const potential=S.xi.map(id=>PL[id].media);const avgPot=potential.length?Math.round(potential.reduce((a,b)=>a+b,0)/potential.length):0;const diff=avgPot-avgXi;
 return `<div class="card stats">
  <div class="stats-kpis">
    <div class="kpi"><div class="k">Valor plantilla</div><div class="v">${totalVal.toFixed(1)}M €</div><div class="s">Media ${(totalVal/all.length).toFixed(1)}M € / jugador</div></div>
    <div class="kpi"><div class="k">Masa salarial</div><div class="v">${totalSal.toFixed(1)}M €</div><div class="s">Media ${(totalSal/all.length).toFixed(2)}M € / jugador</div></div>
    <div class="kpi"><div class="k">Media del once</div><div class="v">${avgXi}</div><div class="s">Potencial natural ${avgPot} (${diff>=0?'+':''}${diff})</div></div>
    <div class="kpi"><div class="k">Goles totales</div><div class="v">${totalGoals}</div><div class="s">${(totalGoals/all.length).toFixed(2)} por jugador</div></div>
  </div>
  <div class="stats-grid">
    <div class="stat-block"><h4>Ranking goleadores <small>Top 8</small></h4><div class="rank gold">${top.map((p,i)=>{const g1=i===0?'g1':i===1?'g2':i===2?'g3':'';const pc=Math.max(4,Math.round(p.goals/maxG*100));return`<div class="r"><span class="pos ${g1}">${i+1}</span><span class="nm" style="display:flex;align-items:center">${playerAvatar(p,p.z,24)} <span style="margin-left:6px">${flag(p.nat)}${p.name}</span></span><span class="bar" title="${p.goals} goles"><u style="width:${pc}%"></u></span><span class="v">${p.goals}</span></div>`}).join('')}</div></div>
    <div class="stat-block"><h4>Top media <small>5 mejores</small></h4><div class="rank blue">${topMedia.map((p,i)=>{const pc=Math.max(4,Math.round(p.media/maxM*100));return`<div class="r"><span class="pos">${i+1}</span><span class="nm" style="display:flex;align-items:center">${playerAvatar(p,p.z,24)} <span style="margin-left:6px">${flag(p.nat)}${p.name}</span></span><span class="bar" title="Media ${p.media}"><u style="width:${pc}%"></u></span><span class="v">${p.media}</span></div>`}).join('')}</div></div>
    <div class="stat-block"><h4>Desglose por líneas <small>Media · jugadores</small></h4><div class="line-bars">${lines.map(l=>`<div class="lb z-${l.z}"><span class="lbl">${l.z}</span><span class="bar" title="Media ${l.avg}"><u style="width:${l.avg}%"></u></span><span class="vv">${l.avg} <span class="lo" style="font-weight:400">(${l.count})</span></span></div>`).join('')}</div></div>
    <div class="stat-block"><h4>Masa salarial por línea</h4><div class="line-bars">${lines.map(l=>{const pc=Math.max(3,Math.round(l.sal/maxLineSal*100));return`<div class="lb z-${l.z}"><span class="lbl">${l.z}</span><span class="bar" title="${l.sal.toFixed(1)}M €"><u style="width:${pc}%"></u></span><span class="vv">${l.sal.toFixed(1)}M</span></div>`}).join('')}</div></div>
    <div class="stat-block"><h4>Distribución de edad</h4><div class="dist">${ageDist.map(a=>{const pc=Math.round(a.n/maxAge*100);return`<div class="d"><span class="lbl">${a.l}</span><span class="bar" title="${a.n} jugadores"><u style="width:${pc}%"></u></span><span class="v">${a.n}</span></div>`}).join('')}</div></div>
    <div class="stat-block"><h4>Contratos por año</h4><div class="contract-list">${contractList.map(([y,n])=>`<div class="c"><span class="y">${y}</span><span class="n">${n} jugador${n>1?'es':''}</span></div>`).join('')}</div></div>
    <div class="stat-block" style="grid-column:1/-1"><h4>Once real vs potencial <small>Si todos jugaran en su posición natural</small></h4><div class="twin"><div class="col-b"><div class="t">Media real del once</div><div class="v">${avgXi}</div><div class="s">Con la formación ${S.form}</div></div><div class="col-b"><div class="t">Media potencial</div><div class="v" style="color:var(--accent)">${avgPot}</div><div class="s">${diff>=0?'Sin penalización por posición':'Diferencia de '+diff+' puntos por posiciones'}</div></div></div></div>
  </div>
  </div>`}
function secTacticas(){return`<div class="card panel"><div class="fr" style="margin-bottom:14px"><h3 style="margin:0">Tácticas</h3><button class="btn" data-act="tab" data-v="alineacion">‹ Volver a alineación</button></div><div class="lo" style="margin-bottom:8px;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.04em">Formación</div><div class="seg" style="flex-wrap:wrap">${Object.keys(F).map(f=>`<button class="btn ${S.form===f?'on':''}" data-act="form" data-v="${f}">${f}</button>`).join('')}</div><div style="margin-top:16px;display:flex;align-items:center;gap:10px"><button class="btn go" data-act="auto">Autoalinear</button><span class="lo">Coloca al mejor once posible para la formación elegida</span></div></div>`}
function section(all){const T=S.tab;
 if(T==='tacticas')return secTacticas();
 if(T==='dorsales')return secDorsales(all);
 if(T==='tiradores')return secTiradores(all);
 if(T==='entrenamiento')return secEntrenamiento(all);
 if(T==='lesionados')return secLesiones(all);
 if(T==='seguros')return secSeguros(all);
 return secEstadisticas(all)}
let lastRenderedTab=null,lastRenderedSelection=null;
function playEntry(){
 if(!INTEGRADO||document.documentElement.classList.contains('no-anim'))return false;
 const main=doc.querySelector('.main');
 if(!main)return false;
 main.classList.remove('ali-page-enter');void main.offsetWidth;main.classList.add('ali-page-enter');
 return true;
}
function switchTab(tab){
 if(!tab||tab===S.tab)return false;
 S.tab=tab;S.arm=null;snd('tick');render();
 return true;
}
function render(){
 const tabChanged=lastRenderedTab!==S.tab,selectionChanged=lastRenderedSelection!==null&&lastRenderedSelection!==S.sel;
 lastRenderedTab=S.tab;lastRenderedSelection=S.sel;
 const moralPct=DYN.moral==null?0:Math.max(0,Math.min(100,Number(DYN.moral)||0));const all=Object.values(PL),xi=S.xi.map((id,i)=>eff(PL[id],F[S.form][i][0]));
 const avg=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):0,line=z=>avg(S.xi.map((id,i)=>Z(F[S.form][i][0])===z?xi[i]:null).filter(v=>v!==null));
 const tabs=[['alineacion','Alineación'],['dorsales','Dorsales'],['tiradores','Tiradores'],['entrenamiento','Entrenamiento'],['lesionados','Lesionados'],['seguros','Seguros'],['estadisticas','Estadísticas']];
 const sp=doc.querySelector('.panel'),st0=sp?sp.scrollTop:0;
 doc.getElementById('app').className=S.arm?'arming':'';
 doc.getElementById('app').innerHTML=`
 <header class="top"><div class="brand"><div class="crest">${DYN.crest}</div><div><b>${DYN.club}</b><small>Próximo: ${DYN.next}</small></div></div>
 <nav class="tabs">${tabs.map(([k,l])=>`<button class="tab ${S.tab===k?'on':''}" data-act="tab" data-v="${k}">${l}${k==='lesionados'?`<em>${S.inj.length}</em>`:''}</button>`).join('')}</nav>
 <div class="actions"><button class="iconbtn" data-act="sound" title="${S.sound?'Silenciar':'Activar sonido'}">${S.sound?'🔊':'🔇'}</button></div></header>
 <div class="main ${S.tab==='alineacion'?'':'full'} ${tabChanged?'tab-changing':''}"><div class="col">${S.tab==='alineacion'?`
  <div class="card bar">
    <div class="seg ali-swap-tools" style="align-items:center;gap:9px">
      <span class="legend ali-swap-hint">Pulsa dos jugadores para intercambiarlos</span>
      <button class="demarcacion-help" type="button" data-act="position-guide" aria-haspopup="dialog" aria-controls="position-guide" title="Consultar las abreviaturas de demarcación">
        <span class="demarcacion-help__mark" aria-hidden="true">?</span> Leyenda
      </button>
    </div>
    <div class="seg" style="align-items:center;gap:10px">
      <span class="legend">Sistema <b>${S.form}</b></span>
      <button class="btn-action" data-act="autoconvocar"><span class="ico">📋</span> Autoconvocar</button>
      <button class="btn-action go" data-act="auto"><span class="ico">⚡</span> Autoalinear</button>
      <button class="btn-action" data-act="tab" data-v="tacticas">Tácticas ›</button>
    </div>
  </div>
  <div class="card">
    <dialog class="ali-pos-dialog" id="position-guide" aria-labelledby="position-guide-title">
      <div class="ali-pos-dialog__panel">
        <header class="ali-pos-dialog__head">
          <div>
            <h2 id="position-guide-title">Guía de demarcaciones</h2>
            <p>Abreviaturas que aparecen en la columna DEM de la alineación.</p>
          </div>
          <button class="ali-pos-dialog__close" type="button" data-act="position-close">Cerrar</button>
        </header>
        <div class="ali-pos-grid">
          <div class="ali-pos-item POR"><span class="ali-pos-code">PT</span><span class="ali-pos-name">Portero</span></div>
          <div class="ali-pos-item DEF"><span class="ali-pos-code">LTD</span><span class="ali-pos-name">Lateral derecho</span></div>
          <div class="ali-pos-item DEF"><span class="ali-pos-code">DFC-D</span><span class="ali-pos-name">Central derecho</span></div>
          <div class="ali-pos-item DEF"><span class="ali-pos-code">DFC-I</span><span class="ali-pos-name">Central izquierdo</span></div>
          <div class="ali-pos-item DEF"><span class="ali-pos-code">LTI</span><span class="ali-pos-name">Lateral izquierdo</span></div>
          <div class="ali-pos-item MED"><span class="ali-pos-code">MCD</span><span class="ali-pos-name">Mediocentro defensivo / pivote</span></div>
          <div class="ali-pos-item MED"><span class="ali-pos-code">INT-D</span><span class="ali-pos-name">Interior derecho</span></div>
          <div class="ali-pos-item MED"><span class="ali-pos-code">INT-I</span><span class="ali-pos-name">Interior izquierdo</span></div>
          <div class="ali-pos-item MED"><span class="ali-pos-code">MC</span><span class="ali-pos-name">Mediocentro central</span></div>
          <div class="ali-pos-item MED"><span class="ali-pos-code">MD</span><span class="ali-pos-name">Medio derecho</span></div>
          <div class="ali-pos-item MED"><span class="ali-pos-code">MI</span><span class="ali-pos-name">Medio izquierdo</span></div>
          <div class="ali-pos-item MED"><span class="ali-pos-code">MP</span><span class="ali-pos-name">Mediapunta</span></div>
          <div class="ali-pos-item DEL"><span class="ali-pos-code">ED</span><span class="ali-pos-name">Extremo derecho</span></div>
          <div class="ali-pos-item DEL"><span class="ali-pos-code">DC</span><span class="ali-pos-name">Delantero centro</span></div>
          <div class="ali-pos-item DEL"><span class="ali-pos-code">EI</span><span class="ali-pos-name">Extremo izquierdo</span></div>
        </div>
        <p class="ali-pos-note">El lado de centrales e interiores se obtiene de su plaza en la formación. Los packs solo acreditan la demarcación base (DFC/MC), así que no se inventa una preferencia individual de lado ni se altera el cálculo de rendimiento. En cambio la banda sí es memoria real: jugar en el costado contrario sin acreditarlo (lateral derecho ↔ izquierdo, medio derecho ↔ izquierdo, extremo derecho ↔ izquierdo) penaliza un 20% la media efectiva.</p>
      </div>
    </dialog>
    <div class="tw"><table class="tbl"><thead><tr><th>Nº</th><th>Titulares</th><th>DEM</th><th>ED</th><th>VE</th><th>RE</th><th>DE</th><th>PA</th><th>RG</th><th>RM</th><th>EN</th><th>MO</th><th>MEDIA</th></tr></thead><tbody>${S.xi.map(row).join('')}</tbody></table></div>
  </div>
  <div class="bench ${S.out.length?(S.out.length<=6?'bench--out-short':'bench--out-many'):'bench--no-out'}">
    <div class="card bx">
      <div class="bh">Banquillo · ${S.bench.length}${S.out.length?'':`<span class="bench-empty-count">No convocados · 0</span>`}<span>POS · EN · MEDIA</span></div>
      <div class="bl">${S.bench.map(bi).join('')}</div>
    </div>
    <div class="card bx">
      <div class="bh">No convocados · ${S.out.length}<span>POS · EN · MEDIA</span></div>
      <div class="bl">${S.out.length?S.out.map(bi).join(''):`<div class="roster-empty"><b>Plantilla completa</b><span>Todos los jugadores est&aacute;n convocados.</span></div>`}</div>
    </div>
  </div>
  
  <div class="card summary-dashboard">
     <div class="dash-col">
       <div class="dash-title">Estado del equipo</div>
       <div class="dash-row"><span class="k">Racha</span><span class="v"><span class="v">${DYN.racha&&DYN.racha.length?DYN.racha.map(r=>`<u class="v${r}">${r}</u>`).join(''):'—'}</span></span></div>
       <div class="dash-row"><span class="k">Moral</span><span class="v" style="display:flex;align-items:center;gap:8px"><div class="moral-ring" style="--moral:${moralPct}%"></div> ${DYN.moral!=null?DYN.moral+'%':'—'}</span></div>
       ${DYN.estadoFisico?`<div class="dash-row"><span class="k">Estado físico</span><span class="v dash-status">${DYN.estadoFisico}</span></div>`:''}
     </div>
     <div class="dash-col">
       <div class="dash-title">Economía</div>
       <div class="dash-row"><span class="k">Valor plantilla</span><span class="v">${all.reduce((a,p)=>a+numVal(p.value),0).toFixed(1)}M €</span></div>
       <div class="dash-row"><span class="k">Masa salarial</span><span class="v">${all.reduce((a,p)=>a+numVal(p.salary),0).toFixed(1)}M €</span></div>
       ${DYN.fairplay?`<div class="dash-row"><span class="k">Límite Fair Play</span><span class="v" style="color:var(--ok)">${DYN.fairplay}</span></div>`:''}
     </div>
     <div class="dash-col">
       <div class="dash-title">Plantilla</div>
       <div class="dash-row"><span class="k">Convocados</span><span class="v">${S.xi.length+S.bench.length}/${DYN.convTotal||24}</span></div>
       <div class="dash-row"><span class="k">Edad media</span><span class="v">${DYN.edadMedia||'—'}</span></div>
       <div class="dash-row"><span class="k">Extranjeros</span><span class="v">${DYN.ext||'—'}</span></div>
       <div class="dash-row"><span class="k">Bajas</span><span class="v">${S.inj.length}</span></div>
     </div>
     <div class="dash-col">
       <div class="dash-title">Rendimiento</div>
       ${DYN.gf!=null?`<div class="dash-row"><span class="k">Goles a favor</span><span class="v" style="color:var(--ok)">${DYN.gf}</span></div>`:''}
       ${DYN.gc!=null?`<div class="dash-row"><span class="k">Goles en contra</span><span class="v" style="color:var(--bad)">${DYN.gc}</span></div>`:''}
       ${DYN.pcero!=null?`<div class="dash-row"><span class="k">Porterías a cero</span><span class="v">${DYN.pcero}</span></div>`:''}
     </div>
  </div>
  `:section(all)}</div>
 ${S.tab==='alineacion'?`<aside class="col" style="display:flex;flex-direction:column;gap:10px;flex:1"><div class="card avg avg-xi" style="flex:none"><div class="avt"><span>Media del once titular</span><span class="mb">${avg(xi)}</span></div><div class="ln">${['POR','DEF','MED','DEL'].map(z=>`<div class="z-${z}">${z}<b>${line(z)}</b></div>`).join('')}</div></div>
 ${card(S.sel,selectionChanged)}
 <div class="pw">${pitch()}</div>${assistantPanel()}</aside>`:''}</div>
 <footer class="foot"><span>Convocatoria <b>${S.xi.length+S.bench.length}/${DYN.convTotal||24}</b></span><span>Bajas <b>${S.inj.length}</b></span><span>Moral <b>${DYN.moral!=null?DYN.moral+'%':'—'}</b></span><span>Edad media <b>${DYN.edadMedia||'—'}</b></span><span>Plazas EXT <b>${DYN.ext||'—'}</b></span><span>Fisio <b>${physio().name}</b></span></footer>`;const np=doc.querySelector('.panel');if(np)np.scrollTop=st0;if(S.tab==='alineacion')requestAnimationFrame(placePitchLabels);if(INTEGRADO&&window.PCFALI_SYNC)window.PCFALI_SYNC()}
function pick(id){if(S.tab!=='alineacion'){S.arm=null;S.sel=id;snd('click')}else if(S.arm&&S.arm!==id){const a=S.arm;S.arm=null;const ok=swap(a,id);S.sel=ok?a:id;flash(id);snd(ok?'ok':'err')}else{S.arm=S.arm===id?null:id;S.sel=id;snd('click')}render()}
function flash(id){setTimeout(()=>{doc.querySelectorAll('[data-pid="'+id+'"]').forEach(n=>{n.classList.add('flash');setTimeout(()=>n.classList.remove('flash'),520)})},10)}
const app=doc.getElementById('app');
document.addEventListener('pointerdown',()=>document.documentElement.classList.add('pointer-mode'),true,{signal:unbind.signal});
document.addEventListener('keydown',()=>document.documentElement.classList.remove('pointer-mode'),true,{signal:unbind.signal});
app.addEventListener('click',e=>{const t=e.target.closest('[data-act]');
 if(t){const a=t.dataset.act,v=t.dataset.v;
  if(a==='position-guide'){doc.getElementById('position-guide')?.showModal();snd('tick');return}
  if(a==='position-close'){doc.getElementById('position-guide')?.close();snd('click');return}
  if(a==='tab'&&v==='tacticas'&&INTEGRADO){
   if(window.PCFALI_NAVIGATE){window.PCFALI_NAVIGATE('tacticas')}else{window.parent.postMessage({type:'pcf7:navigate',screen:'tacticas'},location.origin)}return
  }
  if(a==='tab'){S.tab=v;S.arm=null;snd('tick')}
  else if(a==='form'){S.form=v;S.arm=null;autofill(true);snd('ok')}
  else if(a==='auto'){autofill(false);toast('Mejor once colocado en '+S.form);snd('ok')}
  else if(a==='autoconvocar'){if(window.PCFALI_AUTOCALL){window.PCFALI_AUTOCALL();toast('El segundo entrenador hace la convocatoria')}else{autoCall();toast('Convocatoria automática realizada')}snd('ok')}
  else if(a==='auto-tk'){if(window.PCFALI_BEST_TK){const bt=window.PCFALI_BEST_TK();Object.keys(bt).forEach(k=>{S.tk[k]=bt[k]})}else{const best=k=>Object.values(PL).reduce((b,p)=>(p[k]>b[k]?p:b));S.tk.penalties=best('pa').id;S.tk.freeKicks=best('pa').id;S.tk.leftCorner=best('rm').id;S.tk.rightCorner=best('rm').id}toast('Mejores lanzadores asignados');snd('ok')}
  else if(a==='ins-prev'||a==='ins-next'){const id=+v;const dir=a==='ins-next'?1:-1;S.ins[id]=((S.ins[id]||0)+dir+4)%4;snd('click')}
  else if(a==='dp')S.dp=+v;
  else if(a==='sound'){S.sound=!S.sound;snd('click')}
  else if(a==='setnum'){const n=+v,p=PL[S.dp],o=Object.values(PL).find(x=>x.num===n&&x.id!==p.id);if(o){o.num=p.num;toast(p.name+' ⇄ '+o.name+' (dorsales)');snd('ok')}else snd('click');p.num=n}
  else if(a==='auto-train'){if(window.PCFALI_AUTO){window.PCFALI_AUTO();toast('El preparador asigna un plan sensato a los jugadores sin trabajo')}else{applyAutoTrain();toast('Auto-entrenamiento realista activado')}snd('ok')}
  render();return}
 if(e.target instanceof HTMLDialogElement&&e.target.open){e.target.close();return}
 const r=e.target.closest('[data-pid]');if(r)pick(+r.dataset.pid)});
app.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.num){PL[t.dataset.num].num=Math.max(1,Math.min(99,parseInt(t.value,10)||1));render()}
 if(t.dataset.tk){S.tk[t.dataset.tk]=+t.value;render()}
 if(t.dataset.train){const id=+t.dataset.train;S.train[id].type=t.value;S.train[id].prog=0;render()}});
let hoverPid=null;
const setHoverPid=id=>{
 const next=id==null?null:String(id);
 if(next===hoverPid)return;
 app.querySelectorAll('[data-pid].hl').forEach(n=>n.classList.remove('hl'));
 hoverPid=next;
 if(next!==null)app.querySelectorAll('[data-pid]').forEach(n=>{if(n.dataset.pid===next)n.classList.add('hl')});
};
const playerNode=node=>node&&node.closest?node.closest('[data-pid]'):null;
app.addEventListener('pointerover',e=>{
 const to=playerNode(e.target),from=playerNode(e.relatedTarget);
 if(to&&to.dataset.pid!==from?.dataset.pid)setHoverPid(to.dataset.pid);
});
app.addEventListener('pointerout',e=>{
 const from=playerNode(e.target),to=playerNode(e.relatedTarget);
 if(from&&from.dataset.pid!==to?.dataset.pid)setHoverPid(to?to.dataset.pid:null);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.arm){S.arm=null;render()}},{signal:unbind.signal});
app.addEventListener('dragstart',e=>{const r=e.target.closest('[data-pid]');if(r){S.drag=+r.dataset.pid;e.dataTransfer.setData('text/plain',S.drag);e.dataTransfer.effectAllowed='move'}});
app.addEventListener('dragover',e=>{if(e.target.closest('[data-pid]'))e.preventDefault()});
app.addEventListener('drop',e=>{const r=e.target.closest('[data-pid]');if(!r||!S.drag)return;e.preventDefault();const a=S.drag;S.drag=null;S.arm=null;S.sel=swap(a,+r.dataset.pid)?a:+r.dataset.pid;render()});
window.PCFALI={
 PL,S,F,INS,STAFF,TRAIN_TYPES,T_KEYS,DYN,
 render,playEntry,switchTab,fit,eff,slotOf,loc,swap,autofill,isInj,numVal,forma,zonaDe,seedStaff,
 applyAutoTrain,pickTrainFor,playerAvatar,staffAvatarSvg,
 key:(k,v)=>{S[k]=v},
 state:S
};
window.PCFALI_DYN=DYN;
window.seedStaff=seedStaff;
/* [PCF7] sin plantilla sembrada no hay nada que pintar — el primer render
   útil lo dispara la siembra del puente. */
if(Object.keys(PL).length)render();
})();

  }
  return { mount };
})();
