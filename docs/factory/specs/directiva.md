# SPEC — Directiva: objetivos, confianza, cese y carrera del mánager

Depende de: fin de temporada (existe), finanzas (números rojos).
Referencia PCF5: DECISIONES con junta, objetivo de temporada, 3 causas de
cese (económico, rendimiento, plantilla <16) y SELECCIÓN DE OFERTAS al
cerrar el año.

## Reglas

1. **Objetivo de temporada**: al empezar (o tras ascender/descender) la
   junta fija un objetivo según presupuesto y plantilla: campeón, copa,
   UEFA, permanencia, «no descender». Visible en Decisiones y en el desk.
2. **Confianza** (0-100): sube/baja con resultados vs objetivo, derbis,
   rachas, gestión económica y vestuario. Decae en rachas malas; se
   recupera con victorias. Pública: barra en Decisiones + rumores en
   noticias por debajo de umbral.
3. **Cese**: avisos escalonados («la junta está preocupada» → «ultimátum»
   → destitución). Causas:
   - Rendimiento: confianza <20 y objetivo incumplido en el tramo.
   - Económico: ≥4 semanas seguidas en números rojos (finanzas).
   - Plantilla <16 jugadores disponibles (regla dura PCF5).
   Despedido → game over suave: pantalla de cese y opción de nueva carrera
   (la partida muere como carrera; el save queda).
4. **Fin de contrato/ofertas**: al cerrar la temporada, ofertas de
   renovación del club y de otros clubes según reputación del mánager
   (ya existe `reputation`). Aceptar otra = nueva carrera en ese club
   conservando el save (careerId nueva rama).
5. Dimensionada por la opción de dificultad del setup (escalera 1-10
   modula umbrales).

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Asistente del mánager | bajo→alto | Traduce la confianza a lectura precisa y avisa antes del ultimátum (2 jornadas de margen vs sorpresa). |
| Financiero | bajo→alto | Sus previsiones evitan caer en rojo por sorpresa (sin él, el cese económico llega sin aviso claro). |
| Psicólogo | medio→alto | Amortigua la caída de confianza en rachas (la junta lee vestuario estable). |

## Flujo de pantalla

- Decisiones gana bloque «Junta»: objetivo, barra de confianza, últimos
  comunicados, historial.
- Desk: chip de objetivo junto al ticker; urgencia cuando hay ultimátum.
- Cese: pantalla propia (no modal) con el comunicado de la junta y el
  botón a nueva carrera/launcher.
- Ofertas de fin de temporada: pantalla «Futuro del mánager» tras el
  cierre, con las ofertas en tarjetas (club, objetivo, salario implícito).

## Datos

`S.board = { objective, confidence, redWeeks, notices[], offers[] }`.

## Criterios

- Harness `smoke-directiva.mjs`: objetivo asignado coherente; confianza
  baja en racha mala (cirugía de resultados); ultimátum → cese real;
  cese por plantilla <16 y por rojos; oferta de renovación al acabar la
  temporada y cambio de club funcional.
