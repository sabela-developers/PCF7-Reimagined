# PCF Reimagined

Sucesor espiritual del PC Fútbol de los 90, hecho desde cero: la estética y
el alma del PCF7 como dirección de arte, pero diseño, código y algoritmos
propios. No es un clon: es lo que habríamos hecho nosotros en 1998 con las
herramientas de hoy.

- `docs/VISION.md` — qué es y qué no es
- `docs/ARQUITECTURA.md` — stack y estructura técnica
- `docs/ROADMAP.md` — vertical slice primero, fases después
- `docs/RECURSOS.md` — pipeline de recursos (arte PCF7, fuentes, audio)
- `docs/I18N.md` — cero literales, nueve idiomas y estrategia de nombres propios
- `docs/SIMULACION.md` — diseño del motor de simulación propio

## Desarrollo

```bash
npm install
npm run dev
npm test
npm run build
```

Los recursos locales de marca/arte se colocan en `public/branding/` y no se
versionan; la interfaz tiene fallback propio si están ausentes.
