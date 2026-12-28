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

---

## Ampliación F-28 — agentes y recompra (respuesta 7: «todos dentro»)

### Reglas nuevas

7. **El representante**: todo jugador del mercado lleva agente con nombre
   y carácter (`grip` 0..1) derivados de forma determinista de su id —
   el mismo agente en todas las sesiones, sin estado nuevo.
8. **Comisión de fichaje**: al entrar la mesa en el tramo del jugador el
   agente siembra su demanda `agreed·(feeLo + grip·(feeHi−feeLo))`. Se
   paga en la firma: asiento propio en el ledger y descuento del
   presupuesto. El **director deportivo** la negocia a la baja por banda
   (`agentCut`); sin director se paga la demanda entera.
9. **Agente duro** (`grip ≥ agentHard`): la referencia salarial del
   tramo 2 sube `ref·(1 + grip·agentWageBump)`. Los textos de la mesa
   nombran al agente.
10. **Llamada del agente**: en ventana, un representante puede ofrecer a
    su jugador aunque la red de ojeadores no lo haya rastreado — la
    entrada se revela en la agenda (`S.agentCalls`), la apertura del
    club sale algo rebajada (el agente quiere moverlo) y el jugador
    siempre quiere venir (es él quien se ofrece — no hay tirada de
    rechazo en el tramo 2).
11. **Recompra del vendedor** (variable del tramo 1, con director como el
    % de reventa): ofrecer cláusula de recompra `buyBack` abarata la
    demanda `buyBackRelief` (más si el jugador es joven). Al firmar se
    registra `S.buyBack[pid] = {price: agreed·buyBackK, club, clubId,
    until: y0+buyBackYears, ours:false}`.
12. **Ejecución del vendedor**: en ventana, el club origen puede
    recomprar (`buyBackCpuPct` semanal, jugador aún en plantilla, sin
    vencer) — venta forzosa al precio pactado, sin veto: el clausulazo
    dirigido, con la misma narración que el de F-06.
13. **Recompra a favor**: en la mesa vendedora se puede incluir recompra
    propia al vender (`o.buyBack` → `S.buyBack[pid] = {ours:true, price:
    amount·buyBackSaleK, snap}`). Se ejecuta desde Salidas en ventana y
    con caja: el jugador vuelve a la plantilla al precio pactado con la
    edad avanzada y la media de su índice vivo — la cláusula ya la
    firmó, no hay veto ni tirada.
14. Las recompras vencen (`until` por año de temporada) y se limpian
    solas en el pulso semanal. Migración cero: el save sin la clave es
    una temporada sin recompras firmadas.

### Tabla rol, nivel, efecto (añadido)

| Rol | Nivel | Efecto |
|---|---|---|
| Director deportivo | bajo→alto | Negocia la comisión del agente (agentCut: −0%→−35%); desbloquea la variable recompra en el tramo 1. |
| Secretario técnico | bajo→alto | Nada nuevo (sigue leyendo el techo del club). |
| (vacante director) | — | Comisión entera; sin % futura venta ni recompra en la mesa. |

### Criterios (añadido)

- `smoke-negociacion.mjs` secciones F-28: agente determinista, comisión
  sembrada y cobrada (ledger propio), corte del director medible, agente
  duro encareciendo la ficha; llamada del agente revelando la entrada y
  garantizando el sí; recompra del vendedor registrada y ejecutada por
  el CPU en ventana (venta forzosa al precio pactado); recompra a favor
  registrada en venta y ejercida (regreso del jugador, edad avanzada);
  vencimiento; persistencia.
