# Relevo noche IX: inserta la cabecera de la sesion F3.5 en PENDIENTE-PANTALLAS.md
import io

P = 'docs/PENDIENTE-PANTALLAS.md'
src = io.open(P, encoding='utf8').read()

titulo_viejo = '# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10 noche VIII — EMPLEADOS F3.4 mercado extranjero real + ojeador internacional IMPLEMENTADO; sigue F3 oj_juvenil o alternativas)'
titulo_nuevo = '# Relevo: pantallas del manager y TACTICA (actualizado 2026-12-10 noche IX — EMPLEADOS F3.5 ojeador juvenil IMPLEMENTADO, dept C completo salvo analista bloqueado; sigue mini-lote i18n FORMATION_INFO o reportes del usuario)'
assert titulo_viejo in src
src = src.replace(titulo_viejo, titulo_nuevo, 1)

bloque = '''## Sesion 2026-12-10 (linea empleados, noche IX): EMPLEADOS F3.5 — ojeador juvenil, lectura fina del potencial, CERRADO end-to-end

- TANDA: la última pieza pequeña del dept C. Inventario previo honesto:
  el potencial YA existía en los datos (las perlas del filial lo traen
  oculto y gobierna la media de debut en promote(); los profesionales de
  los packs llevan pcf.potencial_max real — Yeste 20 años pot 80) pero
  packboot NO lo transportaba al mercado y la UI solo mostraba tier
  difuso + estrellas. Diseño documentado ANTES de implementar en
  docs/EMPLEADOS-PLAN.md §F3.5 con su §7 de estado verificado.
- QUÉ SE CONSTRUYÓ:
  · packboot transporta el potencial real a las entradas joven/inferior
    del mercado doméstico (los internacionales NUNCA lo llevan — ni
    dato ni lectura, regla dura verificada).
  · Rol oj_juvenil abierto (dept C, contratable) con TRES especialidades
    de territorio disjunto: precoz (deteccion) revela las especies
    inferior+joven por cuota propia ordenadas por potencial real — el
    crack primero; tecnica (proyeccion) lectura de potencial SOLO en el
    mercado doméstico; potencial (evaluacion_potencial) lectura SOLO en
    el filial. Uno no contamina al otro. La cuarta spec fisica
    (joyas_fisicas, attr habilidades) existe pero sin efecto aún.
  · league.js potReadEntry() — fuente única para UI y harness: lectura
    exacta con fx élite (0.9), difusa ±3 a media fuerza con ruido
    determinista por id y suelo en la media real; sin empleado, ceguera
    total.
  · UI: el mercado muestra la lectura junto a la media SOLO en las
    entradas que la tienen (ni una más), y el filial el número junto a
    las estrellas gratis intactas — el usuario sin especialista ve
    exactamente lo de antes.
- VERIFICACIÓN end-to-end, toda la batería en verde: smoke-staff-f35.mjs
  NUEVO (transporte 3/3 joven + 2/2 inferior, ceguera sin empleado,
  contratación Roberto Alonso, precoz 2/2+3/3 crack primero, mercado
  exacto 87/filial exacto 85/0.5 difuso ±3, determinismo tras recarga,
  internacional ≤21 sin lectura, UI mercado 5 menciones exactas, UI
  filial 5 lecturas, despido devuelve la ceguera, persistencia) +
  regresiones: smoke-staff-f34, smoke-staff-f33, smoke-staff-f3 (cuentas
  F3.5: 18 tarjetas/9 sin crear/27 candidatos/deptC 4/tras despido 6),
  smoke-staff (bolsa 20 intacta), smoke-staff-f3b, smoke-cursos (48/46),
  smoke-filial (ventana sin lectura sin especialista), smoke-i18n-staff
  (lote 251 claves ×7 idiomas, fallback=0 en it/fr/de),
  smoke-i18n-economia, smoke-retro, npm test 18/18, npm run build.
  T 1350→1361 (11 filas; «Detección» y «Evaluación de potencial»
  REUTILIZADAS por misma acepción exacta). Drive-by: avatar del
  oj_internacional a stadium/sweater (caía al fallback de oficina).
- OJO ENTORNO: public/css/styles.css tiene cambios NO COMITEADOS del
  propio usuario (colores th1→th4/tb57→tb16 en la base de datos) — NO
  incluirlos en commits ajenos; si el usuario los valida, que se
  commiteen aparte o se descarten según diga.
- SIGUIENTE (orden de candidatos):
  a) El usuario AÚN NO HA PROBADO ni el simulador 2D, ni el scouting
     nacional/internacional, ni la lectura de potencial de esta noche:
     si reporta problemas visuales o de balance, PRIORIDAD ABSOLUTA
     sobre cualquier pieza nueva.
  b) Mini-lote i18n de FORMATION_INFO (zona alineación) — 12
     descripciones de sistemas sin filas en T; pequeño y cerrado (el
     alias local h() de clasificacion() es el patrón documentado a
     buscar; revisar si alineacion usa t() directo o variables).
  c) EMPLEADOS — la spec física del juvenil (joyas_fisicas) quedó sin
     efecto: candidata natural a mini-tanda futura (joyas de atletismo
     en cantera/mercado joven). Diseño primero si se retoma.
  d) analista_mercado sigue BLOQUEADO: exige mercado de libres que no
     existe. No empezar sin diseño previo.
  e) ENTRE-TEMPORADAS sigue PROHIBIDO: el usuario no ha respondido las
     4 preguntas de docs/ENTRE-TEMPORADAS.md.
- RUIDO CONOCIDO QUE SIGUE SIN SER TUYO (no incluir en commits):
  tools/db/harvest_shard*.log, harvest_escudos*.log, harvest_final_*.log,
  fasttrack_escudos.py, relaunch_all.bat, tools/_probe-*.mjs/.py,
  tools/vite*.log. Los _patch-*/_insert-* de flujo SÍ se commitean.

'''

ancla = '## Sesion 2026-12-10 (linea empleados, noche VIII):'
assert ancla in src
src = src.replace(ancla, bloque + ancla, 1)

io.open(P, 'w', encoding='utf8', newline='').write(src)
print('relevo noche IX insertado')
