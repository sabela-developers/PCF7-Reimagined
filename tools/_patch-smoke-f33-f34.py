# -*- coding: utf-8 -*-
# Actualización de las cuentas de smoke-staff-f33.mjs tras F3.4: la bolsa
# de ojeo crece de 12 a 20 con la tanda internacional (intl_europa 8 en
# 2000/01). Las cuentas domésticas no cambian; la marca geográfica se mide
# solo en las entradas domésticas y el pie de «sin rastrear» escala.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

path = 'tools/visual/smoke-staff-f33.mjs'
src = open(path, encoding='utf-8').read()
orig = src

# 1) cabecera: documentar la actualización F3.4
old = """   Uso: node tools/visual/smoke-staff-f33.mjs [url] */"""
new = """   ACTUALIZADO F3.4 (2026-12-10): la bolsa de ojeo crece de 12 a 20 con la
   tanda internacional (intl_europa 8 en 2000/01, que no tiene otras
   regiones documentadas). Las especies domésticas y los beats del nacional
   no cambian: el nacional sigue sin revelar internacionales — esa es la
   ventana del especialista, verificada en smoke-staff-f34.
   Uso: node tools/visual/smoke-staff-f33.mjs [url] */"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

# 2) estructura: total 32, pool 20, geografía medida en las domésticas
old = """    geoOk: pool.every(t => t.leagueCountry === 'ES' && (t.leagueTier === 'primera' || t.leagueTier === 'inferiores')),"""
new = """    geoOk: pool.filter(t => t.scout.indexOf('intl_') !== 0)
      .every(t => t.leagueCountry === 'ES' && (t.leagueTier === 'primera' || t.leagueTier === 'inferiores')),
    intlOk: pool.filter(t => t.scout.indexOf('intl_') === 0)
      .every(t => t.leagueCountry !== 'ES' && t.region === 'europa'),"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

old = """check(mercado.total === 24 && mercado.base === 12 && mercado.pool === 12,
  `mercado 12+12: total ${mercado.total} (base ${mercado.base}, bolsa ${mercado.pool})`);
check(mercado.species.extra === 3 && mercado.species.joven === 3 && mercado.species.raro === 2
  && mercado.species.veterano === 2 && mercado.species.inferior === 2,
  `cuotas por especie 3/3/2/2/2: ${JSON.stringify(mercado.species)}`);
check(mercado.country === 'ES' && mercado.geoOk, `marcas geográficas de competición: country=${mercado.country}`);"""
new = """check(mercado.total === 32 && mercado.base === 12 && mercado.pool === 20,
  `mercado 12+12+8: total ${mercado.total} (base ${mercado.base}, bolsa ${mercado.pool})`);
check(mercado.species.extra === 3 && mercado.species.joven === 3 && mercado.species.raro === 2
  && mercado.species.veterano === 2 && mercado.species.inferior === 2 && mercado.species.intl_europa === 8,
  `cuotas por especie 3/3/2/2/2 + intl_europa 8: ${JSON.stringify(mercado.species)}`);
check(mercado.country === 'ES' && mercado.geoOk, `marcas geográficas domésticas de competición: country=${mercado.country}`);
check(mercado.intlOk, 'la tanda internacional es extranjera y europea (2000/01 no documenta otras regiones)');"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

# 3) el pie de «sin rastrear»: pool 20 - 2 inferiores visibles = 18
old = """check(uiMercado.pie && Number(uiMercado.nPie) === 10, `UI: el pie cuenta los 10 que quedan ocultos: ${uiMercado.nPie}`);"""
new = """check(uiMercado.pie && Number(uiMercado.nPie) === 18, `UI: el pie cuenta los 18 que quedan ocultos (20-2): ${uiMercado.nPie}`);"""
assert src.count(old) == 1
src = src.replace(old, new, 1)

if src != orig:
    open(path, 'w', encoding='utf-8').write(src)
    print('smoke-staff-f33.mjs actualizado a las cuentas de F3.4')
else:
    print('SIN CAMBIOS — revisar anclas')
    sys.exit(1)
