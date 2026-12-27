# SPEC — Negociación de fichajes (rondas, agente, condiciones)

Depende de: mercado-ventas (comparte modal y máquina de rondas).
Referencia PCF5: ficha de jugador con precio y la práctica de regateo de la
saga; aquí se adapta a nuestros roles.

## Reglas

1. Fichar un jugador listado abre la **negociación** en vez de cobrar el
   precio fijo: tramo 1 = traspaso, tramo 2 = ficha/contrato del jugador.
2. Rondas limitadas (3 por tramo por defecto): el vendedor tiene techo
   oculto; cada ronda revela su margen por la respuesta (acepta / contra /
   se retira). Agotar rondas cierra la operación una temporada (o X semanas).
3. Tramo jugador: salario ofertado y años; el jugador compara con su ficha
   actual, reputación del destino y minutos esperados (igual que `sign` hoy).
4. Variables de la oferta: cantidad, pago a plazos (2-3 semestres, caja
   comprometida en ledger), % de futura venta (queda registrado y se paga al
   revender), cesión con opción como alternativa.
5. Clausulazo: pagar la cláusula salta el tramo 1; el tramo 2 siempre existe.
6. Comportamiento CPU: clubes ricos menos flexibles con sus titulares;
   clubes con necesidad de caja aceptan antes.

## Fórmulas

- `askingPrice` = tasación·(1.1..1.35); `cpuFloor` = tasación·(0.9..1.05).
- Mejora de la respuesta por ronda: el CPU cede `step = (asking-cpuFloor)/3`
  aproximado por ronda de presión.
- El % de mejora del sec. técnico se aplica sobre `askingPrice` de apertura.
- Rechazo jugador: función existente de `league.sign` (reputación, ficha,
  minutos) reutilizada con el salario ofertado.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Secretario técnico | bajo→alto | Descuenta la apertura (−0→−10%), estrecha la horquilla de techo visible, +1 ronda en el nivel alto. |
| Director deportivo | bajo→alto | El club vendedor responde antes; desbloquea la variable «% futura venta» en ofertas complejas; reduce el riesgo de que el jugador se enfade si la negociación fracasa. |
| Financiero | bajo→alto | Estructura de plazos más favorable (interés implícito −); avisa si la operación compromete nóminas futuras. |
| (vacante sec. técnico) | — | Negociación posible pero sin descuento ni lectura de techo: a ciegas. |

## Flujo de pantalla

- Fichar → jugador → «Negociar» abre el modal compartido con mercado-ventas:
  cabecera del jugador, panel de club (tramo 1), panel de jugador (tramo 2),
  historial de rondas con respuestas narradas (noticias), plazo restante.
- Estado persistente: negociaciones en curso con su ronda y caducidad.

## Datos

`S.negotiations = [{id, pid, club, phase, rounds, lastOffer, expires}]`.
Al cerrarse: `league.sign` con las condiciones acordadas (prorrateo del
precio si hay plazos → ledger programado; % futura venta →
`S.futureSellOn[pid]`).

## Criterios

- Harness `smoke-negociacion.mjs`: negociación aceptada en ≤3 rondas con
  descuento; retirada del CPU por sobrepuja; clausulazo salta tramo 1;
  contrato rechazado por salario bajo; % futura venta cobrado al revender
  (con la feature de ventas); plazos golpean el ledger en sus semanas.
- Efecto de nivel verificable (descuento medible top vs base).
