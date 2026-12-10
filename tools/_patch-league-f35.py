# -*- coding: utf-8 -*-
# F3.5 — league.js: cobertura del beat precoz (cantera_desconocidos) y la
# lectura fina del potencial (potReadEntry/potReadYouth) — diseño EMPLEADOS-PLAN §F3.5.
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf8')

src = io.open('public/js/league.js', encoding='utf8').read()

# 1) beat de cobertura del ojeador juvenil: inferior+joven por cuota propia,
#    ordenados por potencial real (el crack primero — byPotencialScout ya existe)
ancla = """    ['sc_europa', ['intl_europa'], (a, b) => b.med - a.med],
    ['sc_sudamerica', ['intl_sudamerica'], (a, b) => b.med - a.med],
    ['sc_africa', ['intl_africa'], (a, b) => b.med - a.med],
    ['sc_asia', ['intl_asia'], (a, b) => b.med - a.med]
  ];"""
nuevo = """    ['sc_europa', ['intl_europa'], (a, b) => b.med - a.med],
    ['sc_sudamerica', ['intl_sudamerica'], (a, b) => b.med - a.med],
    ['sc_africa', ['intl_africa'], (a, b) => b.med - a.med],
    ['sc_asia', ['intl_asia'], (a, b) => b.med - a.med],
    /* Beat de cobertura del ojeador juvenil (F3.5): su red peina los campos
       de categorías inferiores y revela inferior+joven por cuota propia,
       ordenados por potencial real — encuentra al crack antes que al mediano.
       Solape intencionado con sc_promesas/sc_inferiores del nacional (compras
       distintas: él cubre la competición, este la cantera profunda). */
    ['cantera_desconocidos', ['inferior', 'joven'], byPotencialScout]
  ];"""
if ancla not in src:
    print('no se encuentra el ancla SCOUT_BEATS'); sys.exit(1)
src = src.replace(ancla, nuevo, 1)

# 2) la lectura fina del potencial, tras scoutSpread
ancla2 = """  function scoutSpread(t) {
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
nuevo2 = ancla2 + """
  /* ---------- lectura fina del potencial (empleados F3.5) ----------
     La dimensión FUTURO que nadie más lee: el ojeador juvenil estima el
     techo de los jugadores jóvenes — no cuánto rinden hoy (eso es la media
     estimada de siempre) sino cuánto pueden llegar a rendir. Gramática de
     niebla compartida con las medias, pero más incierta: horquilla base 6
     (el futuro engaña más que el presente), ruido determinista por jugador
     (mismo hash que scoutNoiseOf — un ojeador concreto no cambia de
     impresión al recargar), exacta cuando la horquilla baja de 1. Dos
     territorios disjuntos, cada uno con su especialidad:
       · potencial_mercado ('Proyección técnica'): entradas del mercado
         doméstico de ≤21 años (cualquier especie — la lectura es cuestión
         de EDAD) y la especie inferior entera. La estimación nunca baja de
         la media real: nadie proyecta por debajo de lo que ya es.
       · potencial_preciso ('Potencial'): las perlas del filial propio
         (propias y fichadas — las ve entrenar cada semana).
     Internacionales sin lectura en esta pieza (el digest no transporta el
     dato y la red juvenil es doméstica, decisión F3.4); entradas sin
     potencial transportado tampoco (honestidad de datos). */
  function potEstimate(id, real, floor, amp) {
    if (amp < 1) return { pot: clamp(Math.round(real), floor, 99), exact: true };
    const noise = Math.round(scoutNoiseOf(String(id)) * amp);
    return { pot: clamp(Math.round(real) + noise, floor, 99), exact: false };
  }
  function potReadEntry(t) {
    if (!t || t.potential == null) return null;
    if (!isDomesticEntry(t)) return null;
    const esJoven = (t.age != null && t.age <= 21) || t.scout === 'inferior';
    if (!esJoven) return null;
    const fx = staffFx('potencial_mercado');
    if (!fx) return null;
    return potEstimate(t.id, t.potential, t.med || 45, 6 * (1 - fx));
  }
  function potReadYouth(y) {
    if (!y || y.potential == null) return null;
    const fx = staffFx('potencial_preciso');
    if (!fx) return null;
    return potEstimate(y.id, y.potential, 45, 6 * (1 - fx));
  }
"""
if ancla2 not in src:
    print('no se encuentra el ancla scoutSpread'); sys.exit(1)
src = src.replace(ancla2, nuevo2, 1)

# 3) exportar en la API del módulo
ancla3 = "    visibleTransfers, scoutMed, scoutSpread, transferPrice, rivalScout, rivalSpread,"
nuevo3 = "    visibleTransfers, scoutMed, scoutSpread, transferPrice, rivalScout, rivalSpread,\n    potReadEntry, potReadYouth,"
if ancla3 not in src:
    print('no se encuentra el ancla de exportación'); sys.exit(1)
src = src.replace(ancla3, nuevo3, 1)

io.open('public/js/league.js', 'w', encoding='utf8', newline='').write(src)
print('league.js: beat precoz + lectura fina del potencial')
