# SPEC — Finanzas: créditos, inversiones y previsión (consumidores del financiero)

Depende de: nada (monta sobre Caja/ledger). Da consumidor a los FX huérfanos
del financiero (`inversiones`, `credito`, `prevision` ya en stafftree).
Referencia PCF5: CRÉDITO +50 M pts a 20 semanas con interés +20%,
REMODELAR ESTADIO, canal TV; aquí con escala propia y configurables.

## Reglas

1. **Créditos**: el club puede pedir créditos (tramos por reputación:
   10/25/50 M). Cada crédito: principal + interés (~+20% total),
   devolución en N semanas (~20) con cuota semanal automática en el ledger.
   Máximo 2 créditos vivos (configurable). Pedir con 2 vivos exige cancelar
   uno (penalización de amortización anticipada, p. ej. 5%).
2. **Inversiones**: excedente de caja invertible a plazo (10/20 semanas) con
   rendimiento modesto (+3/+7% configurable). Una inversión activa por tramo;
   cancelar antes pierde el rendimiento.
3. **Previsión**: el financiero proyecta la caja a 4/8/12 semanas (nóminas,
   cuotas, taquilla estimada, obras) y la pantalla Caja la muestra como
   banda con horquilla según su nivel.
4. Impago: si una cuota deja la caja <0 el club entra en números rojos;
   contador de semanas en rojo alimenta el cese económico (spec directiva).

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Financiero | bajo→alto | Interés del crédito −0→−3 ptos; rendimiento de inversión +0→+2 ptos; horquilla de previsión ±30%→±8%; anticipa semanas en rojo con 4 semanas de margen (vs 1). |
| (vacante) | — | Créditos al interés máximo, sin previsión (la banda muestra «sin previsión»), inversión indisponible. |
| Asistente | cualquiera | El aviso «caja comprometida en N semanas» aparece en su resumen del desk. |

## Flujo de pantalla

- Caja gana dos bloques: «Créditos e inversiones» (vivos + pedir/invertir)
  y «Previsión» (banda de saldo proyectado con los próximos vencimientos).
- Modal de crédito: tramos, cuota semanal resultante, coste total.
- Confirmación por modal `.appcf` (patrón existente).

## Datos

`S.finance = { loans:[{id, principal, weekly, left, total}], inv:[{id,
amount, weeks, yield, ends}], }`. Cuotas en el ledger semanal existente.

## Criterios

- Harness `smoke-finanzas.mjs`: crédito → cuotas en ledger durante N
  semanas y desaparición; inversión devuelve capital+rendimiento a su
  vencimiento; cancelación anticipada penaliza; previsión con financiero
  top más estrecha que con base (cirugía de conocimientos como
  smoke-staff-f3b); números rojos cuentan semanas.
