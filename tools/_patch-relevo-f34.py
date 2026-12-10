# -*- coding: utf-8 -*-
# Relevo noche VIII al frente de docs/PENDIENTE-PANTALLAS.md (F3.4 cerrado)
import io, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

path = 'docs/PENDIENTE-PANTALLAS.md'
src = open(path, encoding='utf-8').read()
orig = src

old_title = "# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10 noche VII — EMPLEADOS F3.3 scouting nacional IMPLEMENTADO; sigue F3 scouting internacional o alternativas)"
new_title = "# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10 noche VIII — EMPLEADOS F3.4 mercado extranjero real + ojeador internacional IMPLEMENTADO; sigue F3 oj_juvenil o alternativas)"
assert src.count(old_title) == 1
src = src.replace(old_title, new_title, 1)

bloque = """## Sesion 2026-12-10 (linea empleados, noche VIII): EMPLEADOS F3.4 — mercado extranjero real y ojeador internacional, CERRADO end-to-end

- TANDA: la pieza de más valor jugable del dept C, elegida tras demostrar
  que la excusa original del plan era superable — el registro world.json
  tiene 1.071 ligas en 27 temporadas y CADA temporada arrancable trae
  ligas extranjeras contemporáneas con plantillas y medias REALES
  (2000/01: 12 ligas europeas, Zidane 94 en la Juve; 2024/25: 53 ligas
  de todos los continentes). Diseño documentado ANTES de implementar en
  docs/EMPLEADOS-PLAN.md §F3.4 (commit 488f616).
- QUÉ SE CONSTRUYÓ:
  · Federación honesta offline: tools/db/export_intl_market.py genera los
    27 digests public/data/intl/<temporada>.json (8.550 jugadores reales
    con media ≥66, hasta 8 por liga, topes de posición, dedupe por qid,
    región horneada con la tabla ISO-3 UEFA/CONMEBOL/CAF/resto). Los
    digests están en public/data/ (gitignored como todo lo regenerable).
  · packboot mezcla una tanda internacional de 8 entradas ocultas en la
    bolsa de ojeo con cuotas-garantía europa 4 / sudamérica 2 / africa 1 /
    asia 1 — en 2000/01 las 8 son europa porque no hay otras ligas
    documentadas (relleno por pura media entre regiones presentes). Cada
    entrada lleva scout=intl_<region>, leagueCountry de SU liga, nombre
    propio de liga para la UI y el MISMO precio por media que el mercado
    doméstico (poda consciente: sin coeficiente entre ligas — eso es
    materia del analista_mercado).
  · oj_internacional contratable (dept C): cuatro especialidades
    regionales que revelan su especie por cuota propia y cierran la
    horquilla SOLO en su territorio (europa→conocimiento_int,
    sudamérica→oportunidades, africa→investigacion, asia→evaluacion).
    DECISIÓN DURA: los broad de F1.5 (red_eficiente/hallazgos/jovenes/
    raros) quedan SOLO domésticos — la única ventana al extranjero es el
    especialista. Combinación complementaria intacta.
  · El fichaje internacional entra en PLANTILLA por la vía normal (no es
    juvenil pre-debut) con noticia Bombazo y permanece como activo aunque
    el ojeador se marche. La ficha degrada honestamente (sin bio de base
    de datos — deuda anotada: carga perezosa del pack de su liga).
  · Cursos nuevos scouting_internacional (8 sem/26M) y
    redes_internacionales (4 sem/15M) + hereda evaluacion_futbolistas;
    salario base 34. ATTR_ES suma Conocimiento internacional y
    Oportunidades.
- HONESTIDAD ECONÓMICA verificada en harness: Zidane 94 cuesta 1380M y el
  presupuesto inicial de La Liga 2000/01 (~832M) no llega — sign() lo
  rechaza de verdad (patrón Mendieta). El galáctico exige vender primero.
- VERIFICACIÓN end-to-end, todo en verde: smoke-staff-f34.mjs NUEVO
  (estructura 12+20, cuotas exactas en 2000/01 y 2024/25, broad solo
  doméstico a 0.99 = 12/12 domésticas y 0/8 internacionales, beat europa
  7/8 en su territorio, horquillas complementarias, rechazo por
  presupuesto, fichaje con coste exacto, despido/persistencia, UI con
  liga de procedencia) + regresiones: smoke-staff-f33 (cuentas F3.4:
  bolsa 20, pie 18), smoke-staff-f3 (17 tarjetas/8 sin crear/24
  candidatos/deptC 3), smoke-staff (coberturas broad recalculadas sobre
  la bolsa doméstica: 11 al 90%, 5 al 45%), smoke-staff-f3b, smoke-cursos,
  smoke-i18n-staff (lote 240 claves ×7 idiomas, positivos del
  internacional en it/fr/de), smoke-i18n-economia, smoke-retro,
  npm test 18/18, npm run build. T 1339→1350 (11 filas nuevas; «Europa»
  y «África» REUTILIZADAS por misma acepción geográfica — no duplicar).
- AVISO DE ENTORNO permanente: los digests viven en public/data/intl/ —
  un vite zombi con caché vieja sirve HTML en su ruta (fallback SPA) y el
  mercado internacional desaparece SIN error visible. Síntoma: bolsa de
  20 pero 0 species intl_. Remedio: matar el vite del puerto y relanzar.
- RUIDO CONOCIDO QUE SIGUE SIN SER TUYO (no incluir en commits):
  tools/db/harvest_shard*.log, harvest_escudos*.log, harvest_final_*.log,
  fasttrack_escudos.py, relaunch_all.bat, tools/_probe-reg*.mjs,
  _probe-intl*.mjs, _probe-scrollfluido.mjs, _probe-tsim*.mjs,
  tools/vite*.log.
- SIGUIENTE (orden de candidatos):
  a) EMPLEADOS F3 — oj_juvenil: lectura fina del potencial de perlas del
     filial y de los jóvenes/inferiores del mercado. Es la pieza natural
     siguiente (la única del dept C que no exige mecánica nueva grande —
     el seguimiento temporal de perlas se decide en su tanda, puede
     acotarse a fiabilidad del potencial como se hizo con oj_nacional).
  b) analista_mercado sigue BLOQUEADO: exige mercado de libres y valor
     económico que no existen. No empezar sin diseño previo de libres.
  c) Mini-lote i18n de FORMATION_INFO (zona alineación) — pequeño y
     cerrado, buen relleno si una sesión queda corta.
  d) El usuario AÚN NO HA PROBADO ni el simulador 2D de jugada (tarde VI)
     ni el scouting nacional/internacional: si reporta problemas, esa es
     la prioridad absoluta sobre cualquier pieza nueva.
  e) ENTRE-TEMPORADAS sigue PROHIBIDO: el usuario no ha respondido las 4
     preguntas de docs/ENTRE-TEMPORADAS.md.

## Sesion 2026-12-10 (linea empleados, noche VII): EMPLEADOS F3.3 — scouting nacional (oj_nacional), CERRADO end-to-end"""

old_anchor = "## Sesion 2026-12-10 (linea empleados, noche VII): EMPLEADOS F3.3 — scouting nacional (oj_nacional), CERRADO end-to-end"
assert src.count(old_anchor) == 1
src = src.replace(old_anchor, bloque, 1)

if src != orig:
    open(path, 'w', encoding='utf-8').write(src)
    print('relevo actualizado')
else:
    print('SIN CAMBIOS'); sys.exit(1)
