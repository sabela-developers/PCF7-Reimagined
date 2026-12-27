# ESTADO — auditoría de la software factory (2026-12-27)

Auditoría inicial pedida por `prompt-devin.md`. Fuentes: exploración directa
del código (`public/js`, `public/css`, `tools/`), `docs/PENDIENTE-PANTALLAS.md`
(relevos hasta 2026-12-22), `AGENTS.md`, y auditoría del repo de referencia
`C:\Proyectos personales\PCFutbol-preserve` (PCF5 transpilado a .NET).

## Stack

- **Juego**: vanilla JS puro, cero dependencias de runtime. Scripts clásicos
  cargados por `index.html` en orden fijo; namespaces bajo `window.PCF`.
- **Motor**: `public/js` (27 ficheros). `league.js` (~5.750 lín) es el motor de
  temporada; `app.js` el escritorio del mánager con todas las `SECTIONS`;
  `database.js` el módulo Base de datos; `alipro.js`/`tacpro.js` las pantallas
  de Alineación y Tácticas montadas en **Shadow DOM** (ya no son iframes).
- **Datos**: pipeline ETL offline en `tools/db/*.py` → `public/data/world.json`
  + `public/data/seasons/*.json` (SeasonPacks, ~210 MB, gitignored). Fuente de
  verdad relacional: `tools/db/pcf7.db` (SQLite regenerable).
- **Build/test**: `npm run dev` (vite), `npm run build`, `npm test` (vitest,
  contrato de SeasonPacks + tests de staff). OJO: vite zombis en puertos
  5187-5194 de sesiones viejas; usar el puerto que imprima Vite.
- **Verificación real**: ~80 harnesses en `tools/visual/` con
  playwright-core + Edge/Chrome (`smoke-*.mjs` e2e por feature, `mide-*.mjs`
  mediciones Monte Carlo, `probe-*` efímeros). No hay CI; cada feature llega
  con su harness. Ver lista completa en AGENTS.md §Verificación.

## Qué está hecho (resumen — detalle en INVENTARIO.md)

El proyecto está MUCHO más avanzado de lo que el prompt supone. No es un
esqueleto: ya se puede jugar una carrera completa multi-temporada con datos
reales de 27 temporadas × 66 países.

- Núcleo jugable completo: launcher → setup → teamsel con mapa del mundo →
  despacho → jornada a jornada con crónica, clasificación, Pichichi/Zamora,
  copas reales (Copa/UEFA), fin de temporada y transición entre temporadas
  (envejecimiento por curva FIFA, retiradas, debuts de cantera T+1..T+3,
  ascensos/descensos, mercado IA verano+invierno).
- Alineación y Tácticas: las pantallas más profundas (pizarra PRO con planes
  A/B/C, flechas causales que firman goles, cohesión, asesor del segundo).
- Empleados: línea CERRADA (F1-F5.7, dic-2026). ~26 roles con árbol de
  conocimientos investigable, efectos medibles consumidos por ~15 sistemas,
  mercado de candidatos, jubilaciones, despidos con indemnización.
- Economía: caja, presupuesto fichajes, nóminas reales, taquilla, TV, canal
  comercial por reputación, primas, seguros, obras.
- Base de datos: fichas de club/jugador/entrenador con historia por hechos
  reales anti-spoilers, palmarés, trayectoria, fotos webp, sala de trofeos 3D.
- Guardado multihueco estilo PCF, i18n 8 idiomas, tema de color recoloreable,
  audio WebAudio.

## Huecos principales (detalle en INVENTARIO.md y BACKLOG.md)

1. **Venta de jugadores y ofertas entrantes**: inexistente. El hueco mayor
   del mercado — hoy solo se compra y se cede.
2. **Negociación**: el secretario técnico modula precio, pero no hay rondas
   de negociación ni contraofertas; tampoco cláusulas ni agentes.
3. **Paneles de empleados del desk**: existen como tarjetas con retrato/nivel
   pero no informan de la partida (es el requisito estrella del prompt).
4. **FX huérfanos de staff**: inversiones/crédito/previsión del financiero,
   alertas de plantilla — definidos en el árbol sin consumidor.
5. **Directiva**: no hay objetivos, confianza ni cese del mánager (PCF5 sí).
6. **Estadio**: lista plana de mejoras; sin obras temporales ni gestión rica.
7. **Premios/ceremonias**: jugador y mánager del mes/año, pantalla de campeón.
8. **Convocatorias internacionales** y otras opciones setup no-live.
9. **Pretemporada** (amistosos + presentación, existe en PCF5).
10. **Partido visual**: solo crónica textual; nunca se hizo la fase 3.
11. **Filial**: funcional pero oculto por decisión del usuario.
12. **Promanager**: tarjeta del launcher cosmética, sin modo real.

## Referencia PCF5 (PCFutbol-preserve)

No tocar: solo consulta. Lo más útil para specs (auditoría propia):

- `docs/PCF5-log.md` (~10.9k lín) — reglas medidas en vivo: cese por plantilla
  <16 / números rojos / rendimiento, crédito 50 M pts a 20 semanas (+20%),
  remodelar estadio +1.000 asientos por 5 M, taquilla ≈aforo/5, TV +75 M,
  lesiones 1-8 semanas, secuencia exacta de fin de temporada, premios del
  mes/año, pretemporada (5 amistosos + presentación), ofertas de renovación.
- `~/pcf5-work/pcf5.db` — SQLite con toda la DBDAT parseada.
- `src/Pcf5/Models.cs`, `Rating.cs`, `Tactics.cs` — estructuras legibles.
- Suite estadística del simulador original (~6.000 partidos) en tools/.
- Pendiente sugerido: extraer los HTM de infosurf (manual oficial Dinamic).
- Las reglas de empleados/jóvenes de PCF5 NO están documentadas: la especie
  propia manda (nuestro sistema de empleados es mucho más rico).

**Regla de oro heredada**: fidelidad de espíritu, no de detalle. Las cifras
de PCF5 son inspiración calibrable, no valores a copar.
