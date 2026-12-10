# -*- coding: utf-8 -*-
# Parche league.js de EMPLEADOS F3.3 — cobertura por beat nacional, fiabilidad
# por jugador y entrada de juveniles ojeados en el filial.
from pathlib import Path
import sys


def replace_once(s, old, new, label):
    if new in s:
        print('YA APLICADO:', label)
        return s
    if old not in s:
        print('NO ENCONTRADO:', label)
        sys.exit(1)
    print('ok:', label)
    return s.replace(old, new, 1)


p = Path('public/js/league.js')
s = p.read_text(encoding='utf8')

s = replace_once(s, """      capacity: D.stadiumCapacity,
      signed: [],
""", """      capacity: D.stadiumCapacity,
      signed: [],
      youthPlus: [],         // juveniles de canteras ajenas fichados tras ojeo inferior
""", 'estado youthPlus')

old_visible = """  const SCOUT_ORDER = [
    ['red_eficiente', (a, b) => b.med - a.med],
    ['jovenes_mercado', (a, b) => ((b.scout === 'joven') - (a.scout === 'joven')) || b.med - a.med],
    ['mercado_raro', (a, b) => ((b.scout === 'raro') - (a.scout === 'raro')) || b.med - a.med],
    ['hallazgos', (a, b) => ((b.scout === 'raro') - (a.scout === 'raro')) || b.med - a.med]
  ];
  function visibleTransfers() {
    const list = D.transfers || [];
    const pool = list.filter(t => t.scout);
    if (!pool.length) return list.slice();
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const revealed = new Set();
    for (const [key, cmp] of SCOUT_ORDER) {
      const str = fx[key] || 0;
      if (!str) continue;
      pool.slice().sort(cmp).slice(0, Math.round(pool.length * str)).forEach(t => revealed.add(t.id));
    }
    return list.filter(t => !t.scout || revealed.has(t.id));
  }
"""
new_visible = """  const SCOUT_ORDER = [
    ['red_eficiente', (a, b) => b.med - a.med],
    ['jovenes_mercado', (a, b) => ((b.scout === 'joven') - (a.scout === 'joven')) || b.med - a.med],
    ['mercado_raro', (a, b) => ((b.scout === 'raro') - (a.scout === 'raro')) || b.med - a.med],
    ['hallazgos', (a, b) => ((b.scout === 'raro') - (a.scout === 'raro')) || b.med - a.med]
  ];
  /* Cobertura geográfica por competición (gramática F3.3): el pasaporte no
     alimenta mecánicas — se cubre donde se juega. Los payloads antiguos no
     tienen leagueCountry y se tratan como domésticos, porque su mercado solo
     podía venir de la liga arrancada. */
  const isDomesticEntry = t => !t.leagueCountry || !D.country || String(t.leagueCountry) === String(D.country);
  /* Beats del ojeador nacional: cada especialidad revela su especie por
     cuota propia (no por la bolsa entera) y con su criterio de lectura. Los
     fx broad de F1.5 quedan intactos: red generalista anchura, especialista
     profundidad. */
  const byPotencialScout = (a, b) => ((b.potential || b.med) - (a.potential || a.med)) || ((a.age == null ? 99 : a.age) - (b.age == null ? 99 : b.age));
  const SCOUT_BEATS = [
    ['sc_primera', ['extra'], (a, b) => b.med - a.med],
    ['sc_promesas', ['joven', 'inferior'], byPotencialScout],
    ['sc_inferiores', ['inferior'], byPotencialScout],
    ['sc_veteranos', ['veterano'], (a, b) => b.med - a.med]
  ];
  function visibleTransfers() {
    const list = D.transfers || [];
    const pool = list.filter(t => t.scout);
    if (!pool.length) return list.slice();
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const revealed = new Set();
    for (const [key, cmp] of SCOUT_ORDER) {
      const str = fx[key] || 0;
      if (!str) continue;
      pool.slice().sort(cmp).slice(0, Math.round(pool.length * str)).forEach(t => revealed.add(t.id));
    }
    for (const [key, speciesList, cmp] of SCOUT_BEATS) {
      const str = fx[key] || 0;
      if (!str) continue;
      for (const species of speciesList) {
        const candidates = pool.filter(t => t.scout === species && isDomesticEntry(t));
        candidates.slice().sort(cmp).slice(0, Math.round(candidates.length * str)).forEach(t => revealed.add(t.id));
      }
    }
    return list.filter(t => !t.scout || revealed.has(t.id));
  }
"""
s = replace_once(s, old_visible, new_visible, 'visibleTransfers beats')

old_spread = """  function scoutMed(t) {
    const amp = scoutSpread();
    if (amp < 1) return { med: t.med, exact: true };
    const noise = Math.round(scoutNoiseOf(t.id) * amp);
    return { med: clamp(t.med + noise, 40, 99), exact: false };
  }
  function scoutSpread() {
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const prec = 1 - (1 - (fx.medias_precisas || 0)) * (1 - (fx.informes_precisos || 0));
    const rapido = fx.informes_rapidos || 0;
    const weeks = S.results ? S.results.length : 0;
    const timeScale = 1 / (1 + 0.35 * rapido * weeks);
    return 4 * (1 - prec) * timeScale;
  }
"""
new_spread = """  function scoutMed(t) {
    const amp = scoutSpread(t);
    if (amp < 1) return { med: t.med, exact: true };
    const noise = Math.round(scoutNoiseOf(t.id) * amp);
    return { med: clamp(t.med + noise, 40, 99), exact: false };
  }
  /* Horquilla de fiabilidad por jugador. La pareja analista de F1.5 la
     cierra para todo el mercado; el ojeador nacional la cierra SOLO en su
     beat territorial (gramática F3.3): Primera, categorías inferiores,
     promesas o veteranos. Combinación complementaria — dos informes sobre
     el mismo jugador reducen incertidumbre sin sumar linealmente. */
  const combinePrec = (a, b) => 1 - (1 - a) * (1 - b);
  function scoutBeatPrec(t, fx) {
    if (!t || !isDomesticEntry(t)) return 0;
    let prec = 0;
    const add = x => { if (x) prec = combinePrec(prec, x); };
    const tier = t.leagueTier || 'primera';
    if (tier === 'primera') add(fx.sc_primera || 0);
    if (tier === 'inferiores' || t.scout === 'inferior') add(fx.sc_inferiores || 0);
    if ((t.age != null && t.age <= 21) || t.scout === 'joven' || t.scout === 'inferior') add(fx.sc_promesas || 0);
    if (t.age != null && t.age >= 30) add(fx.sc_veteranos || 0);
    return prec;
  }
  function scoutSpread(t) {
    const fx = window.STAFF && S.staff2 ? STAFF.fxOf(S.staff2) : {};
    const general = 1 - (1 - (fx.medias_precisas || 0)) * (1 - (fx.informes_precisos || 0));
    const beat = t ? scoutBeatPrec(t, fx) : 0;
    const prec = combinePrec(general, beat);
    const rapido = fx.informes_rapidos || 0;
    const weeks = S.results ? S.results.length : 0;
    const timeScale = 1 / (1 + 0.35 * rapido * weeks);
    return 4 * (1 - prec) * timeScale;
  }
"""
s = replace_once(s, old_spread, new_spread, 'scoutSpread por jugador')

old_sign = """  /* ---------- gestión ---------- */
  function sign(id) {
    const t = D.transfers.find(x => x.id === id);
    const price = transferPrice(t);
    if (!t || S.signed.includes(id) || price > S.budget || price > S.money) return false;
    S.budget -= price;
    ledger('Fichaje de {name}', { name: t.name }, -price);
    S.signed.push(id);
    const used = new Set(S.squad.map(p => p.num));
    let num = 22;
    while (used.has(num)) num++;
    S.squad.push({ id: 'f' + id, num, name: t.name, short: t.short, pos: t.pos, med: t.med, age: t.age, nat: t.nat, f: t.f || null, moral: 96, form: 95, injured: 0, signed: true, wage: marketWage(t.med, t.age) });
    /* El fichaje entra solo en la convocatoria si hay hueco; si está llena,
       el míster decide a quién deja fuera. */
    if (Array.isArray(S.squad18) && S.squad18.length < MAX_CONV) S.squad18.push('f' + id);
    addNews('¡Bombazo! {name} ficha por el {u} procedente del {club} por {n} millones.', { name: t.name, u: TEAM[U].name, club: t.club, n: (window.PCF && PCF.mgr && PCF.mgr.get('euros')) ? Math.round(price * PCF.moneyEraK() / 166.386 * 10) / 10 : fmt(Math.round(price * PCF.moneyEraK())) }, 'Fichajes');
    return true;
  }
"""
new_sign = """  /* Cantera viva del club: las perlas propias del payload más los juveniles
     de canteras ajenas fichados tras el ojeo inferior (S.youthPlus). */
  function youthPool() {
    return (D.youth || []).concat(Array.isArray(S.youthPlus) ? S.youthPlus : []);
  }

  /* ---------- gestión ---------- */
  function sign(id) {
    const t = D.transfers.find(x => x.id === id);
    if (!t) return false;
    const price = transferPrice(t);
    if (S.signed.includes(id) || price > S.budget || price > S.money) return false;
    const nprice = (window.PCF && PCF.mgr && PCF.mgr.get('euros')) ? Math.round(price * PCF.moneyEraK() / 166.386 * 10) / 10 : fmt(Math.round(price * PCF.moneyEraK()));
    S.budget -= price;
    ledger('Fichaje de {name}', { name: t.name }, -price);
    S.signed.push(id);

    /* Ojeo inferior (F3.3): un juvenil de cantera ajena entra en el filial,
       no directamente en el once. Usa la misma vía de promoción que las
       perlas propias y permanece como activo aunque el ojeador se marche. */
    if (t.scout === 'inferior') {
      if (!Array.isArray(S.youthPlus)) S.youthPlus = [];
      const yid = t.youthId || ('x-' + t.id);
      const yaExiste = youthPool().some(y => y.id === yid);
      if (!yaExiste) {
        S.youthPlus.push({
          id: yid, name: t.name, short: t.short, pos: t.pos, age: t.age,
          potential: t.potential || 70, signed: true
        });
      }
      addNews('{name} ficha para la cantera del {u} procedente del {club} por {n} millones.', { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'Fichajes');
      return true;
    }

    const used = new Set(S.squad.map(p => p.num));
    let num = 22;
    while (used.has(num)) num++;
    S.squad.push({ id: 'f' + id, num, name: t.name, short: t.short, pos: t.pos, med: t.med, age: t.age, nat: t.nat, f: t.f || null, moral: 96, form: 95, injured: 0, signed: true, wage: marketWage(t.med, t.age) });
    /* El fichaje entra solo en la convocatoria si hay hueco; si está llena,
       el míster decide a quién deja fuera. */
    if (Array.isArray(S.squad18) && S.squad18.length < MAX_CONV) S.squad18.push('f' + id);
    addNews('¡Bombazo! {name} ficha por el {u} procedente del {club} por {n} millones.', { name: t.name, u: TEAM[U].name, club: t.club, n: nprice }, 'Fichajes');
    return true;
  }
"""
s = replace_once(s, old_sign, new_sign, 'sign inferior a cantera')

s = replace_once(s, """  function promote(id) {
    const y = (D.youth || []).find(x => x.id === id);
""", """  function promote(id) {
    const y = youthPool().find(x => x.id === id);
""", 'promote youthPool')

s = replace_once(s, """      normalizeRatings();
      return true;
""", """      normalizeRatings();
      if (!Array.isArray(S.youthPlus)) S.youthPlus = [];
      return true;
""", 'load youthPlus')

s = replace_once(s, """    visibleTransfers, scoutMed, scoutSpread, transferPrice, rivalScout, rivalSpread,
""", """    visibleTransfers, scoutMed, scoutSpread, transferPrice, rivalScout, rivalSpread,
    youthPool,
""", 'export youthPool')

p.write_text(s, encoding='utf8')
print('parche league scouting F3.3 aplicado')
