# -*- coding: utf-8 -*-
# EMPLEADOS F3.4 — mercado extranjero real: packboot descarga el digest
# internacional de la temporada (tolerante a 404) y derive() compone la
# tanda internacional de la bolsa de ojeo con cuotas por región.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

path = 'public/js/packboot.js'
src = open(path, encoding='utf-8').read()
orig = src

# 1) signature de derive con el digest internacional
old = '  function derive(pack, sel, entry) {'
new = '  function derive(pack, sel, entry, intl) {'
assert src.count(old) == 1, 'firma derive no única'
src = src.replace(old, new, 1)

# 2) tanda internacional tras la bolsa doméstica (antes de la cantera)
anchor = """    // Cantera del club: juveniles reales antes de su debut histórico (mundo vivo)."""
assert src.count(anchor) == 1, 'ancla cantera no única'
bloque = """    /* Bolsa internacional (empleados F3.4): la tanda extranjera del mercado
       se deriva del digest offline de la temporada (export_intl_market), no
       de packs enteros — 8 entradas ocultas con cuotas-garantía por región
       (europa 4 / sudamérica 2 / áfrica 1 / asia 1) y relleno por media si
       una región no tiene ligas documentadas en esa temporada. La liga
       arrancada se filtra entera (al domesticado ya lo cubre el mercado
       doméstico) y se dedupea por qid contra las plantillas domésticas:
       un traspaso de invierno no puede salir dos veces. Precio: la misma
       fórmula plana por media que el mercado doméstico — el coeficiente
       entre ligas es deuda documentada del analista_mercado. */
    const intlPool = ((intl && intl.players) || [])
      .filter(x => x.comp !== entry.competition);
    if (intlPool.length) {
      const qidsDomesticos = new Set();
      entry.teams.forEach(rt => {
        const c = clubs[rt.id];
        if (!c) return;
        (c.squad || []).forEach(p => { if (p.qid) qidsDomesticos.add(p.qid); });
      });
      const porRegion = { europa: [], sudamerica: [], africa: [], asia: [] };
      intlPool.forEach(x => {
        if (qidsDomesticos.has(x.q)) return;
        if (porRegion[x.reg]) porRegion[x.reg].push(x);
      });
      Object.values(porRegion).forEach(arr => arr.sort((a, b) => b.med - a.med));
      const capsPos = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
      const cabePos = x => capsPos[x.pos] < (x.pos === 'POR' ? 2 : 4);
      const intlSel = [];
      const enSeleccion = new Set();
      const meterIntl = x => { intlSel.push(x); enSeleccion.add(x.q); capsPos[x.pos]++; };
      for (const [reg, cuota] of [['europa', 4], ['sudamerica', 2], ['africa', 1], ['asia', 1]]) {
        let n = 0;
        for (const x of porRegion[reg]) {
          if (n >= cuota || intlSel.length >= 8) break;
          if (!cabePos(x)) continue;
          meterIntl(x); n++;
        }
      }
      /* Relleno por pura media entre las regiones presentes — la misma
         gramática del «resto» de la bolsa doméstica. */
      const restoIntl = intlPool
        .filter(x => !enSeleccion.has(x.q) && !qidsDomesticos.has(x.q))
        .sort((a, b) => b.med - a.med);
      for (const x of restoIntl) {
        if (intlSel.length >= 8) break;
        if (!cabePos(x)) continue;
        meterIntl(x);
      }
      for (const x of intlSel) {
        const h = hashStr(x.q) % 100;
        const base = (x.med - 60) * 40 - 380 + (x.med >= 90 ? (x.med - 89) * 60 : 0);
        transfers.push({
          id: 't-' + x.q,
          name: displayName(x.n),
          short: shortName(x.n),
          pos: x.pos,
          med: x.med,
          club: aliasClub(x.club),
          price: Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5),
          note: '',
          age: x.age,
          nat: x.nat || null,
          f: null,
          leagueCountry: x.ctry,
          leagueTier: 'primera',
          league: x.lg,
          region: x.reg,
          scout: 'intl_' + x.reg
        });
      }
    }

"""
src = src.replace(anchor, bloque + anchor, 1)

# 3) prepare(): descarga tolerante del digest y pase a derive
old = """      const res = await fetch('data/seasons/' + entry.pack + '.json');
      if (!res.ok) throw new Error('pack ' + res.status);
      const pack = await res.json();
      feedDB(pack, entry.season);
      fedPacks[sel.season + '|' + sel.country + '|' + Number(sel.tier)] = true;
      const payload = derive(pack, sel, entry);"""
new = """      const res = await fetch('data/seasons/' + entry.pack + '.json');
      if (!res.ok) throw new Error('pack ' + res.status);
      const pack = await res.json();
      /* Digest internacional de la temporada (F3.4): descarga tolerante —
         si no existe para esta temporada el mercado simplemente no tiene
         tanda extranjera, igual que una liga sin cantera no tiene inferiores. */
      const sk = String(sel.season).slice(0, 4) + '-' + String(sel.season).slice(-2);
      let intl = null;
      try {
        const ri = await fetch('data/intl/' + sk + '.json');
        if (ri.ok) intl = await ri.json();
      } catch (e) { /* sin digest: mercado solo doméstico */ }
      feedDB(pack, entry.season);
      fedPacks[sel.season + '|' + sel.country + '|' + Number(sel.tier)] = true;
      const payload = derive(pack, sel, entry, intl);"""
assert src.count(old) == 1, 'bloque prepare no único'
src = src.replace(old, new, 1)

if src != orig:
    open(path, 'w', encoding='utf-8').write(src)
    print('packboot.js parcheado')
else:
    print('SIN CAMBIOS — revisar anclas')
    sys.exit(1)
