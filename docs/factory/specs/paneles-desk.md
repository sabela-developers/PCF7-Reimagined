# SPEC — Paneles de empleados del menú principal (desk)

Prioridad: **estrella** (el prompt la pide explícita antes de programar).
Territorio: `.staff` en el bottom del desk (`app.js`, `styles.css`),
`staff.js`, `league.js` (eventos semanales).

## Regla

Cada panel de empleado informa de lo que va pasando en la partida **según su
rol** — como en PCF7: lesiones, ofertas, informes terminados, investigaciones
completadas, economía, ojeado, moral… Cada aviso lleva **acceso directo a la
acción rápida o al apartado exacto** (al jugador, la oferta o el informe
concreto; no solo a la sección). Sin nada que contar muestra el estado actual,
nunca texto de relleno. Lo nuevo y lo urgente se distingue de un vistazo.

## Modelo de datos

`S.deskFeed` por rol: cola de avisos generados en los puntos donde ya nacen
los hechos (afterMatch, trainWeek, investigación completada, oferta de
cesión, mercado IA, recuperación de lesión, fin de contrato cercano,
jubilación anunciada). Cada aviso: `{icon, text(i18n), urgency, unread,
action:{open, arg}}`. Persiste en el save; `unread` se limpia al abrir el
panel o ejecutar su acción.

## Tabla empleado → información → cuándo → acceso directo

| Empleado | Informa de | Cuándo aparece | Acceso directo |
|---|---|---|---|
| Secretario técnico | Jugador fichable destacado descubierto; precio estimado revisado | Al revelarse una entrada de la bolsa / tras ojeo | Fichar → jugador concreto |
| Segundo entrenador | Avisos del asesor (findings): rol a revisar, fuera de puesto, once descompensado | Al generarse findings / cambio de plan | Tácticas → pestaña Avisos, finding concreto |
| Médico | Lesión nueva, alta próxima, diagnóstico concreto y semanas restantes | Tras partido / al recuperarse | Alineación → clínica, tarjeta del jugador |
| Preparador físico | Forma física: picos/caídas, jugador fundido, recuperación | Tras trainWeek / tras partido | Alineación → jugador |
| Financiero | Semana en negativo, nóminas que suben, cuota de investigación impagada, recordatorio de renovación cara | Tras el ledger semanal | Caja → movimiento concreto |
| Dir. deportivo | Oferta de cesión entrante, opción de compra por vencer, cesión devuelta | Al llegar la oferta / X semanas antes del vencimiento | Decisiones → oferta concreta |
| Jefe de ojeadores / ojeadores | Informe de ojeo terminado, bolsa del mercado ampliada | Al terminar la investigación | Fichar → nueva entrada |
| Dir. de cantera / entrenador juvenil | Perla lista para subir, debut cercano de un juvenil del pack | Al alcanzar el umbral de debut | (Filial si se reactiva / ficha del jugador) |
| Entrenadores técnicos | Entrenamiento completado: subida de categoría, posición aprendida | Al completarse un `positionTraining` o hito de trainWeek | Alineación/Tácticas → jugador |
| Psicólogo | Moral baja en jugador clave, racha negativa del grupo | Umbral de moral / racha | Plantilla → jugador |
| Asistente del mánager | Resumen cross-cutting: qué pide atención esta semana | Siempre (agrega lo urgente del resto) | Al panel de cada aviso |
| Instalaciones | Obra terminada, degradación del césped | Fin de obra / umbral | Estadio → mejora |

## Calidad del empleado → qué avisa

| Nivel | Efecto |
|---|---|
| Alto (~nivel ≥75 o específico alto) | Avisos con antelación (p. ej. lesión «sospecha» antes del diagnóstico, oferta antes de que caduque), precisión en cifras, priorización correcta de lo urgente. |
| Medio | Avisos a tiempo, sin antelación, cifras con horquilla. |
| Bajo / vacante | Avisos tardíos o genéricos; vacante = el panel muestra «Función sin cubrir» con acceso a Contratar (estado real, no relleno). |

Los umbrales concretos son configurables (`staffdef.js`, tabla de la spec de
cada consumidor). El tester comprueba: empleado top avisa antes/más preciso
que empleado base; con vacante el panel no finge información.

## UI

- `.staff-card` gana: franja de aviso superior (máx. 1 aviso visible + badge
  `+N`), punto dorado de no leído, borde ámbar si hay urgente.
- Clic en el panel → popover con la cola (máx. ~5), cada fila con acceso.
- Clic en aviso → ejecuta `action` (abre la pantalla y navega al ítem).
- Estado en reposo: foto + rol + nivel + última línea factual («Sin bajas»,
  «Caja en verde», «3 investigaciones en curso») — nunca lorem.
- Estilo: patrón desk (chips tech, dorado, navy). Nada de iconos genéricos:
  `icons3d`/SVG por familia de aviso.

## Criterios de aceptación

- Harness `smoke-desk-feed.mjs`: lesión provocada → aviso del médico con el
  jugador exacto; clic → clínica en ese jugador. Oferta de cesión → aviso del
  dir. deportivo → clic abre la oferta. Vacante → panel honesto.
- Nivel alto vs bajo verificable por cirugía (como los smokes de staff).
- i18n 8 idiomas, `npm test` verde, capturas 1440 y 1920 en
  `docs/factory/capturas/`.
