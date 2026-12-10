# -*- coding: utf-8 -*-
"""Parche: coherencia narración↔Pichichi en league.js.

1. noteGoal(teamId, p) extraído de attributeGoals — la anotación de un gol
   concreto es una sola pieza reutilizable.
2. playLiga ya NO sortea los goles del equipo del usuario: se anotan en
   playNext con los goleadores que matchEvents acaba de narrar — el Pichichi
   nunca contradice la crónica ni la pantalla de Estadísticas (que cuenta
   exactamente esos mismos eventos).
3. En playNext, solo en partidos de liga, cada evento de gol del usuario
   suma en la carrera con la misma clave equipo|corto.
"""
import io, sys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
p = 'public/js/league.js'
src = open(p, encoding='utf-8').read()
orig = src

# 1. noteGoal extraído: attributeGoals lo usa en su bucle
old = """  function attributeGoals(teamId, n) {
    if (!n) return;
    const roster = rosterFor(teamId);
    if (!roster || !roster.length) return;
    const weight = { POR: 0.05, DEF: 1, MED: 3, DEL: 6 };
    const pool = [];
    roster.forEach(p => {
      const w = Math.max(1, Math.round((weight[p.pos] || 1) * (0.6 + p.med / 100) * 4));
      for (let i = 0; i < w; i++) pool.push(p);
    });
    for (let i = 0; i < n; i++) {
      const p = pool[randInt(0, pool.length - 1)];
      const k = teamId + '|' + p.s;
      const st = S.pstats[k] || (S.pstats[k] = { team: teamId, name: p.s, pos: p.pos, g: 0 });
      st.g++;
    }
  }"""
new = """  /* Anotación única de un gol en la carrera Pichichi (clave equipo|corto). */
  function noteGoal(teamId, p) {
    const k = teamId + '|' + p.s;
    const st = S.pstats[k] || (S.pstats[k] = { team: teamId, name: p.s, pos: p.pos, g: 0 });
    st.g++;
  }

  function attributeGoals(teamId, n) {
    if (!n) return;
    const roster = rosterFor(teamId);
    if (!roster || !roster.length) return;
    const weight = { POR: 0.05, DEF: 1, MED: 3, DEL: 6 };
    const pool = [];
    roster.forEach(p => {
      const w = Math.max(1, Math.round((weight[p.pos] || 1) * (0.6 + p.med / 100) * 4));
      for (let i = 0; i < w; i++) pool.push(p);
    });
    for (let i = 0; i < n; i++) noteGoal(teamId, pool[randInt(0, pool.length - 1)]);
  }"""
assert old in src, 'bloque attributeGoals no encontrado'
src = src.replace(old, new, 1)

# 2. playLiga: los goles del usuario no se sortean — los narra matchEvents
old = """    round.forEach(m => {
      attributeGoals(m.h, m.hg); attributeGoals(m.a, m.ag);
      attributeKeeper(m.h, m.ag); attributeKeeper(m.a, m.hg);
    });"""
new = """    round.forEach(m => {
      /* Los goles del equipo del usuario NO se sortean aquí: se anotan en
         playNext con los goleadores que la crónica narra de verdad — sin
         esto el Pichichi podía contradecir la crónica y la pantalla de
         Estadísticas delante del usuario en el primer partido. */
      if (m.h !== U) attributeGoals(m.h, m.hg);
      if (m.a !== U) attributeGoals(m.a, m.ag);
      attributeKeeper(m.h, m.ag); attributeKeeper(m.a, m.hg);
    });"""
assert old in src, 'bucle de atribución de playLiga no encontrado'
src = src.replace(old, new, 1)

# 3. playNext: atribución narrada solo en liga (el Pichichi/Zamora son ligueros)
old = """    const events = matchEvents(m);
    const roundLabel = e.comp === 'liga' ? '' : { key: e.legs > 1 ? (e.leg === 0 ? '{r} · ida' : '{r} · vuelta') : '{r}', params: { r: '@' + C[e.comp].rounds[e.round].name } };"""
new = """    const events = matchEvents(m);
    /* Pichichi honesto: los goles del usuario en liga los marcan los
       goleadores que la crónica acaba de narrar (los mismos eventos que
       alimentan Estadísticas), nunca un sorteo paralelo. */
    if (e.comp === 'liga') {
      events.forEach(ev => {
        if (ev.type !== 'goal' || !ev.user || !ev.pid) return;
        const pl = player(ev.pid);
        if (pl) noteGoal(U, { s: pl.short, pos: pl.pos });
      });
    }
    const roundLabel = e.comp === 'liga' ? '' : { key: e.legs > 1 ? (e.leg === 0 ? '{r} · ida' : '{r} · vuelta') : '{r}', params: { r: '@' + C[e.comp].rounds[e.round].name } };"""
assert old in src, 'punto de inserción de playNext no encontrado'
src = src.replace(old, new, 1)

open(p, 'w', encoding='utf-8', newline='\n').write(src)
print('OK league.js parcheado:', len(orig), '->', len(src))
