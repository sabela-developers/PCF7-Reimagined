# -*- coding: utf-8 -*-
# EMPLEADOS F3.4 — league.js: la red broad de F1.5 pasa a cubrir SOLO el
# mercado doméstico (decisión de diseño dura: la única ventana al extranjero
# es el ojeador internacional), los beats suman las cuatro coberturas
# regionales y la horquilla de fiabilidad entiende el territorio región.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

path = 'public/js/league.js'
src = open(path, encoding='utf-8').read()
orig = src

# 1) broad solo doméstico: la red generalista es nacional (prensa y
#    contactos de la liga que se juega); en partidas viejas todo era
#    doméstico y la cuenta no cambia.
old = """    const revealed = new Set();
    for (const [key, cmp] of SCOUT_ORDER) {
      const str = fx[key] || 0;
      if (!str) continue;
      pool.slice().sort(cmp).slice(0, Math.round(pool.length * str)).forEach(t => revealed.add(t.id));
    }"""
new = """    const revealed = new Set();
    /* Decisión dura de F3.4: los fx broad de F1.5 cubren SOLO el mercado
       doméstico — la red generalista del club es nacional. La única ventana
       al extranjero es el especialista internacional; en partidas viejas
       (todo doméstico) la cuenta es exactamente la misma. */
    const poolDom = pool.filter(isDomesticEntry);
    for (const [key, cmp] of SCOUT_ORDER) {
      const str = fx[key] || 0;
      if (!str) continue;
      poolDom.slice().sort(cmp).slice(0, Math.round(poolDom.length * str)).forEach(t => revealed.add(t.id));
    }"""
assert src.count(old) == 1, 'bucle broad no único'
src = src.replace(old, new, 1)

# 2) beats regionales del ojeador internacional: la especie intl_<region> es
#    disjunta de las domésticas — el filtro isDomesticEntry solo aplica a las
#    especies nacionales (un internacional nunca es doméstico).
old = """  const SCOUT_BEATS = [
    ['sc_primera', ['extra'], (a, b) => b.med - a.med],
    ['sc_promesas', ['joven', 'inferior'], byPotencialScout],
    ['sc_inferiores', ['inferior'], byPotencialScout],
    ['sc_veteranos', ['veterano'], (a, b) => b.med - a.med]
  ];"""
new = """  const SCOUT_BEATS = [
    ['sc_primera', ['extra'], (a, b) => b.med - a.med],
    ['sc_promesas', ['joven', 'inferior'], byPotencialScout],
    ['sc_inferiores', ['inferior'], byPotencialScout],
    ['sc_veteranos', ['veterano'], (a, b) => b.med - a.med],
    /* Beats regionales del ojeador internacional (F3.4): cada especialidad
       cubre SU región del catálogo extranjero por cuota propia, criterio
       pura calidad — el mercado exterior se ojea por media contrastada. */
    ['sc_europa', ['intl_europa'], (a, b) => b.med - a.med],
    ['sc_sudamerica', ['intl_sudamerica'], (a, b) => b.med - a.med],
    ['sc_africa', ['intl_africa'], (a, b) => b.med - a.med],
    ['sc_asia', ['intl_asia'], (a, b) => b.med - a.med]
  ];"""
assert src.count(old) == 1, 'SCOUT_BEATS no único'
src = src.replace(old, new, 1)

old = """      for (const species of speciesList) {
        const candidates = pool.filter(t => t.scout === species && isDomesticEntry(t));"""
new = """      for (const species of speciesList) {
        const esIntl = species.indexOf('intl_') === 0;
        const candidates = pool.filter(t => t.scout === species && (esIntl || isDomesticEntry(t)));"""
assert src.count(old) == 1, 'filtro de especie no único'
src = src.replace(old, new, 1)

# 3) horquilla territorial: el territorio del internacional es su región
old = """  function scoutBeatPrec(t, fx) {
    if (!t || !isDomesticEntry(t)) return 0;
    let prec = 0;
    const add = x => { if (x) prec = combinePrec(prec, x); };
    const tier = t.leagueTier || 'primera';"""
new = """  function scoutBeatPrec(t, fx) {
    if (!t) return 0;
    let prec = 0;
    const add = x => { if (x) prec = combinePrec(prec, x); };
    /* Territorio internacional (F3.4): la región horneada en la entrada.
       El beat regional cierra la niebla solo de sus jugadores; la pareja
       analista de F1.5 sigue cerrando en todo el mercado (combinación
       complementaria en scoutSpread, como en el nacional). */
    if (t.scout && t.scout.indexOf('intl_') === 0) {
      add(fx['sc_' + (t.region || t.scout.slice(5))] || 0);
      return prec;
    }
    if (!isDomesticEntry(t)) return 0;
    const tier = t.leagueTier || 'primera';"""
assert src.count(old) == 1, 'scoutBeatPrec no único'
src = src.replace(old, new, 1)

if src != orig:
    open(path, 'w', encoding='utf-8').write(src)
    print('league.js parcheado')
else:
    print('SIN CAMBIOS — revisar anclas')
    sys.exit(1)
