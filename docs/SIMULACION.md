# SIMULACIÓN — diseño propio

## Filosofía

El PCF original simulaba con números opacos. Nosotros: probabilístico moderno,
transparente al diseñador, determinista por seed, calibrado contra estadística
real del fútbol (no contra el juego del 96 — contra la realidad: goles/partido,
distribución de resultados, frecuencia de tarjetas...).

## v0 (vertical slice)

- Goles esperados por equipo: base ~1.35 modulada por fuerza ataque/defensa,
  campo, moral, forma, táctica (presión/contra, de PCF heritage).
- Poisson bivariado o Dixon-Coles simple para correlación.
- Eventos: goles con minuto y goleador (ponderado por rol+calidad), tarjetas,
  lesiones leves/graves con duración.
- Por jugador: minutos, goles temporada, tarjetas, forma móvil (media
  exponencial), cansancio.

## v1+

- Sustituciones IA, táctica reactiva al marcador, cansancio intrapartido,
  penaltis/propina, clima/estado del campo.
- Economía: precios de mercado por edad/calidad/contrato con memoria de
  traspasos; IA de clubes que vende caro y compra necesidades.

## Calibración

Suite que corre N=10k temporadas simuladas y compara distribuciones contra
referencia real (La Liga histórica): puntos del campeón, goles por partido,
frecuencia de empates, goleadores máximos. Métricas en CI cuando haya tests.
