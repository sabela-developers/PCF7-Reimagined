# -*- coding: utf-8 -*-
# Parche packboot de EMPLEADOS F3.3 — bolsa de ojeo por especies y marcas
# geográficas de competición para la gramática de scouting.
from pathlib import Path
import sys

p = Path('public/js/packboot.js')
s = p.read_text(encoding='utf8')

old = """    D.season = p.season;
    if (p.seasonStart) D.seasonStart = p.seasonStart;
"""
new = """    D.season = p.season;
    if (p.country) D.country = p.country;
    if (p.seasonStart) D.seasonStart = p.seasonStart;
"""
if new not in s:
    if old not in s:
        print('NO ENCONTRADO: inyección D.country')
        sys.exit(1)
    s = s.replace(old, new, 1)
    print('ok: inyección D.country')
else:
    print('YA APLICADO: inyección D.country')

start_marker = '    // Mercado de fichajes: los mejores jugadores de los otros equipos.'
end_marker = '    // Cantera del club: juveniles reales antes de su debut histórico (mundo vivo).'
market_block = """    // Mercado de fichajes: los mejores jugadores de los otros equipos.
    const userStrength = (entry.teams.find(t => t.id === sel.team) || {}).strength || 70;
    const market = [];
    const inferiorMarket = [];
    entry.teams.forEach(rt => {
      if (rt.id === sel.team) return;
      const c = clubs[rt.id];
      if (!c) return;
      c.squad.forEach(p => market.push({ p, clubName: rt.name }));
      /* Categorías inferiores reales: los juveniles pre-debut que el pack
         documenta en las canteras ajenas. No se inventan futbolistas de
         Segunda — si el pack no trae cantera, la especie inferior no existe. */
      (c.youth || []).forEach(y => inferiorMarket.push({ p: y, clubName: rt.name, inferior: true }));
    });
    market.sort((a, b) => ((b.p.pcf && b.p.pcf.media) || 0) - ((a.p.pcf && a.p.pcf.media) || 0));
    const seenPos = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
    const transfers = [];
    const keyOf = m => (m.p.qid || (m.clubName + '|' + m.p.name));
    const clampMarket = (v, a, b) => Math.max(a, Math.min(b, v));
    const medOf = m => {
      if (m.inferior) {
        const h = hashStr(m.p.qid || m.p.name) % 3;
        return clampMarket(Math.round((m.p.potential || 65) * 0.72) + h, 45, 62);
      }
      return Math.round((m.p.pcf && m.p.pcf.media) || 60);
    };
    /* Precio en la escala interna plana del motor (la inflación de época
       es solo presentación vía moneyEraK). Ancla de fábrica: el data.js
       inventado afina a mano med 82 -> ~500 y med 88 -> ~780 con la
       misma pendiente de 40/punto pero intercepto -380 — sin ese
       intercepto la curva quedaba ~1,5-2x por encima del presupuesto
       (200+strength*8, que nunca crece) y el mercado nacía muerto en
       todas las ligas. La prima de galáctico a partir de 90 deja a las
       grandes estrellas en el borde o fuera del alcance — el patrón
       Mendieta del catálogo de fábrica (1.200 vs presupuesto 920). El
       suelo 280 solo muerde en ligas menores: fichas modestas baratas,
       nunca gratis. Los juveniles de cantera tienen curva propia por
       potencial: el crack generacional cuesta aunque hoy tenga media baja. */
    const mkEntry = (m) => {
      const inferior = !!m.inferior;
      const med = medOf(m);
      const h = hashStr(m.p.qid || m.p.name) % 100;
      const qid = m.p.qid || ((inferior ? 'inf' : 'pro') + transfers.length);
      const pot = inferior ? Math.round(m.p.potential || 65) : 0;
      const base = (med - 60) * 40 - 380 + (med >= 90 ? (med - 89) * 60 : 0);
      const price = inferior
        ? Math.max(180, Math.round((120 + (pot - 60) * 12 + (h / 100) * 50) / 5) * 5)
        : Math.max(280, Math.round((base + (h / 100) * 120) / 5) * 5);
      const entry = {
        id: (inferior ? 't-y-' : 't-') + qid,
        name: displayName(m.p.name),
        short: shortName(m.p.name),
        pos: m.p.position,
        med,
        club: aliasClub(m.clubName),
        price,
        note: '',
        age: m.p.age_in_season,
        nat: inferior ? null : m.p.nationality,
        f: inferior ? null : (m.p.f || null),
        leagueCountry: sel.country,
        leagueTier: inferior ? 'inferiores' : 'primera'
      };
      if (inferior) {
        entry.youthId = 'x-' + qid;
        entry.potential = pot;
      }
      return entry;
    };
    const inBase = new Set();
    for (const m of market) {
      if (transfers.length >= 12) break;
      const med = medOf(m);
      if (med < 68) continue;
      if (seenPos[m.p.position] >= (m.p.position === 'POR' ? 2 : 4)) continue;
      seenPos[m.p.position]++;
      inBase.add(keyOf(m));
      transfers.push(mkEntry(m));
    }
    /* Bolsa de ojeo (empleados F1.5 + gramática F3.3): más allá de la agenda
       base, la red puede rastrear jugadores que el club no conoce de oficio.
       Especies honestas derivadas del pack: extra (desborde de calidad de
       Primera), joven (≤21), raro (desconocido barato), veterano (30+ no
       estrella) e inferior (juvenil real pre-debut de una cantera ajena).
       packboot solo la PONE en el payload; qué parte se ve la decide el fx
       vivo en league.js (visibleTransfers). Cuotas por especie para que el
       desborde de calidad de las ligas grandes no se coma la bolsa. */
    const speciesOf = m => {
      if (m.inferior) return 'inferior';
      const med = medOf(m);
      const age = m.p.age_in_season;
      if (age != null && age <= 21) return 'joven';
      if (age != null && age >= 30 && med <= 72) return 'veterano';
      if (med >= 68) return 'extra';
      return 'raro';
    };
    const porEspecie = { extra: [], raro: [], joven: [], veterano: [], inferior: [] };
    for (const m of market) {
      if (inBase.has(keyOf(m))) continue;
      if (medOf(m) < 58) continue;
      porEspecie[speciesOf(m)].push(m);
    }
    for (const m of inferiorMarket) {
      if (inBase.has(keyOf(m))) continue;
      if (medOf(m) < 48) continue;
      porEspecie.inferior.push(m);
    }
    const byMed = (a, b) => medOf(b) - medOf(a);
    const byYoung = (a, b) => ((a.p.age_in_season == null ? 99 : a.p.age_in_season) - (b.p.age_in_season == null ? 99 : b.p.age_in_season)) || byMed(a, b);
    const byPot = (a, b) => ((b.p.potential || medOf(b)) - (a.p.potential || medOf(a))) || byYoung(a, b);
    porEspecie.extra.sort(byMed);
    porEspecie.raro.sort(byMed);
    porEspecie.veterano.sort(byMed);
    porEspecie.joven.sort(byYoung);
    porEspecie.inferior.sort(byPot);
    const bolsaSel = [];
    for (const [kind, cuota] of [['extra', 3], ['joven', 3], ['raro', 2], ['veterano', 2], ['inferior', 2]]) {
      porEspecie[kind].slice(0, cuota).forEach(m => { bolsaSel.push(m); inBase.add(keyOf(m)); });
    }
    const resto = market.concat(inferiorMarket)
      .filter(m => !inBase.has(keyOf(m)))
      .filter(m => m.inferior ? medOf(m) >= 48 : medOf(m) >= 58)
      .sort((a, b) => byMed(a, b) || byYoung(a, b));
    for (const m of resto) {
      if (bolsaSel.length >= 12) break;
      bolsaSel.push(m);
      inBase.add(keyOf(m));
    }
    for (const m of bolsaSel) {
      const entry = mkEntry(m);
      entry.scout = speciesOf(m);
      transfers.push(entry);
    }

"""
if market_block in s:
    print('YA APLICADO: mercado/bolsa scouting')
else:
    try:
        a = s.index(start_marker)
        b = s.index(end_marker, a)
    except ValueError:
        print('NO ENCONTRADO: bloque de mercado')
        sys.exit(1)
    s = s[:a] + market_block + s[b:]
    print('ok: mercado/bolsa scouting')

p.write_text(s, encoding='utf8')
print('parche packboot scouting F3.3 aplicado')
