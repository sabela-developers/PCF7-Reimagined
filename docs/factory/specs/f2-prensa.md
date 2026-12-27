# SPEC F2-5 — Prensa y afición

Fase 2, prioridad 5. Monta sobre el diario/noticias y las notas de
prensa 1-10 que ya mueven moral tras cada partido.

## Reglas

1. **Titulares**: tras cada jornada el diario publica titulares
   redactados por plantillas i18n según el resultado (goleada, derbi,
   pinchazo, racha), estrellas (Pichichi) y polémicas.
2. **Presión mediática**: los titulares influyen en moral individual
   (ya existe la nota 1-10) y en confianza de la junta; rachas malas
   generan «crisis» que amplifica la caída.
3. **Afición/taquilla**: la demanda (`gateDemand` existe) se modula con
   racha+expectativa real — llenos en buenas rachas, deserción en malas;
   afecta a taquilla y a presentación.
4. Ruedas de prensa opcionales: antes de partidos grandes, 1 pregunta
   con opciones de tono (confiado/prudente/provocador) que mueve moral
   y expectativa — frecuencia baja.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Psicólogo | medio→alto | Filtra el impacto negativo de la prensa en moral (escudo del vestuario). |
| Asistente | cualquiera | Resume el titular que importa en su panel. |
| (rol de comunicación del catálogo) | medio→alto | Suaviza la presión mediática y gestiona la rueda de prensa con mejor juicio si se le delega. |

## Criterios

- Harness `smoke-prensa.mjs`: titular coherente tras goleada y tras
  racha mala; moral individual movida por nota; taquilla sube en racha
  buena medida contra demanda base; rueda de prensa con opciones reales.
