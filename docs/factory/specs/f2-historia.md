# SPEC F2-6 — Historia del club (récords, leyendas, sala de trofeos)

Fase 2, prioridad 6. Monta sobre: palmarés real (`cf`/`pal`), historia
por hechos (perfil.js), sala de trofeos 3D, palmarés de la carrera.

## Reglas

1. **Récords del club**: los hitos reales del pack (máximo goleador
   histórico, más partidos, mayor racha) se registran como marcas; cuando
   un jugador de tu gestión las supera, evento + noticia + ficha.
2. **Leyendas**: jugadores históricos de la ficha del club con su
   estatus; tus jugadores pueden entrar en el panteón al retirarse
   (temporadas + títulos + goles umbral).
3. **Sala de trofeos**: la visita 3D existente se enriquece con los
   títulos ganados por el usuario (marcados «TU ERA») junto a los
   históricos.
4. Historia de la carrera: palmarés del mánager por club y temporada
   (ya existe base) visible en la ficha del club y del mánager.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| — | — | Sistema informativo: sin efecto de staff directo. (Si un día hay «director de leyendas/relaciones», aquí encaja.) |

## Criterios

- Harness `smoke-historia.mjs`: récord batido genera evento y ficha;
  retirada de leyenda propia la inscribe; la sala de trofeos marca los
  títulos de la carrera.
