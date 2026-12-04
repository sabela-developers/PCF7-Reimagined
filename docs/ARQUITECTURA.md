# ARQUITECTURA

## Stack

- **TypeScript** + navegador/webview. UI en DOM+CSS (pantallas de gestión),
  canvas para visualizaciones (partido 2D, gráficos).
- Sin framework pesado al inicio: vanilla TS + componentes propios. Si algo
  crece mal, se evalúa — no antes.
- Simulación: módulo TS puro, determinista con seed (testeable, repetible).
- Persistencia: JSON en disco/localStorage al inicio; SQLite si crece.

## Estructura

```
src/
  core/        — modelo de dominio: club, jugador, liga, jornada, economía
  sim/         — motor de simulación de partidos (probabilístico, por seed)
  ui/          — pantallas: componentes DOM+CSS, router de escenas
  assets/      — recursos procesados (pipeline en tools/)
tools/
  extract/     — extracción de recursos PCF7 (PKF o formato que use)
  upscale/     — reescalado IA de fondos
docs/          — este conjunto de documentos
```

## Decisiones tomadas

- Determinismo por seed en simulación: misma seed = mismo partido. Debug y
  tests reproducibles.
- Todo lo visible es tematizable: la piel PCF7 es un tema, no código.
