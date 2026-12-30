import { harness, bootPartida, PRNG_SRC } from '../tools/visual/lib-fixture.mjs';
const { browser, page, errors } = await harness();
const boot = await bootPartida(page, { url: 'http://127.0.0.1:5210/', sink: { errors } });
console.log('boot', boot);
const rep = await page.evaluate(([src]) => {
  eval(src);
  const D = PCF.DATA, L = PCF.league;
  const rows = [];
  const teams = D.teams.map(t => ({ id:t.id, name:t.name, strength: (L.state.table[t.id]||{}).strength }));
  // strength vive en el índice interno TEAM, no expuesto; lo aproximamos por medias del roster.
  const med = {};
  (D.teams||[]).forEach(t => { med[t.id] = t.strength; });
  const vals=Object.entries(med).map(([cid,v])=>({cid,v, name:(D.teams.find(t=>t.id===cid)||{}).name||cid})).sort((a,b)=>b.v-a.v);
  const pairs=[];
  for (let i=0;i<vals.length;i++) for (let j=0;j<vals.length;j++) if(i!==j) {
    const r=vals[i].v/vals[j].v;
    const lh=1.3*Math.pow(r,3)*1.1, la=1.2*Math.pow(1/r,3)*0.92;
    pairs.push({h:vals[i].name,a:vals[j].name,diff:vals[i].v-vals[j].v,r,lh,la,total:lh+la});
  }
  pairs.sort((a,b)=>b.lh-a.lh);
  return {teams: vals, topPairs: pairs.slice(0,20), pcts: {
    lh2: pairs.filter(p=>p.lh>=2).length/pairs.length,
    lh25: pairs.filter(p=>p.lh>=2.5).length/pairs.length,
    lh3: pairs.filter(p=>p.lh>=3).length/pairs.length,
    la05: pairs.filter(p=>p.la<=0.5).length/pairs.length,
  }};
}, [PRNG_SRC]);
console.log(JSON.stringify(rep,null,2));
console.log('errors',errors);
await browser.close();
