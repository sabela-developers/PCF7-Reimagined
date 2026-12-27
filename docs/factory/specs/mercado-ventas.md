# SPEC — Mercado: venta, ofertas entrantes, transferibles, cláusulas

Depende de: nada nuevo (monta sobre `league.sign`, mercado IA de
`evolution.js`, bolsa ojeada de `visibleTransfers`).
Referencia PCF5: FICHAR con «JUGADORES A LA VENTA», ficha con
ME/RESCISIÓN/FICHA, traspasos CPU, peticiones de cesión.

## Reglas

1. **Marcar transferible**: cualquier jugador de tu plantilla se puede poner
   en la lista con precio orientativo (o «escuchar ofertas»). Marcado visible
   en Plantilla (chip `.tag`).
2. **Ofertas entrantes**: los clubes IA con necesidad en esa demarcación
   (misma lógica de `winterPass`/offseason de `evolution.js`) lanzan ofertas
   por jugadores transferibles — y, con probabilidad menor, por no
   transferibles encarecidas (el jugador puede torcer el gesto: moral −).
3. **Venta directa**: ofertas que se aceptan/rechazan/contraofertan en
   Decisiones o en la propia pantalla Fichar (pestaña nueva «Salidas»).
   Al vender: entra el dinero a caja, libera nómina, noticia al diario.
4. **Cláusula de rescisión**: los jugadores llevan cláusula (deriva del
   contrato: `wage·k·años restantes`, configurable). Un club puede pagarla
   sin negociar → aviso de «cláusula ejecutada», sin veto posible.
5. **Ofertas por juveniles/cedidos**: prohibido vender cedidos ajenos;
   juveniles subidos con opción de recompra opcional (PCF5 no la tenía;
   nuestra aportación, configurable).
6. Ventanas: respetar las ventanas ya existentes (verano/invierno del
   mercado IA). Fuera de ventana solo cláusulas y cesiones.

## Fórmulas base (configurables en `staffdef`/`league`)

- Valor de mercado jugador: `media·edadFactor·contratoFactor` — reutilizar la
  tasación que ya usa la IA (`evolution.js`) para coherencia; si no existe
  función compartida, extraerla.
- Oferta IA: `valor·(0.85..1.15)` según urgencia del comprador + nivel del
  jugador; sobre no transferibles `valor·(1.15..1.4)`.
- Probabilidad de oferta/semana por transferible: base ~8% modulada por
  reputación del jugador y demanda de la demarcación.
- Contraoferta: el CPU acepta si ≥`valor·(0.95..1.1)`, mejora una vez hasta
  `valor·1.2` máximo, se retira si la contra supera su techo.
- Jugador rechaza el traspaso si destino de reputación muy inferior
  (misma regla `sign` de rechazo del jugador en fichajes).

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Secretario técnico | bajo→alto | Precio sugerido más certero (horquilla ±20%→±5%); detecta compradores mejor (más ofertas entrantes); en negociación mejora la contraoferta aceptada (+0→+8%). |
| Director deportivo | bajo→alto | Filtra ofertas ridículas; reduce el enfado del jugador al venderlo; acelera la resolución (respuesta CPU en menos semanas). |
| Financiero | bajo→alto | Estima el impacto en nómina/caja y avisa de venta infravalorada. |
| (vacante) | — | Precio sugerido con error ±30%, ofertas escasas, sin filtro. |

## Flujo de pantalla

- Fichar gana pestañas: «Entradas» (actual) / «Salidas» / «Historial».
  Salidas: transferibles propios + ofertas recibidas con acciones
  (aceptar/contraofertar/rechazar) y chip de estado por oferta.
- Plantilla: clic derecho o acción en ficha → «Poner transferible» /
  «Quitar de la lista»; chip visible en la tabla.
- Las ofertas también aparecen en Decisiones y como aviso del panel del
  secretario técnico (spec paneles-desk).
- Modal de negociación: cifra del CPU, tu contra, respuesta, plazo.

## Datos

`S.transfers = { listed:{pid→{price, since}}, offers:[{id, pid, club, amount,
expires, rounds}] }` en el save. Noticias existentes (`news`) para la
narración. Ofertas persisten; caducan en 2-3 semanas.

## Criterios

- Harness `smoke-ventas.mjs`: marcar transferible → llega oferta (semilla)
  → aceptar → dinero en caja, jugador fuera, noticia. Contraoferta con
  aceptación y con retirada. Cláusula ejecutada sin veto.
- Empleado top vs base: más/mejores ofertas, contra aceptada mayor.
- Persistencia save/load; i18n; captura de la pestaña Salidas.
