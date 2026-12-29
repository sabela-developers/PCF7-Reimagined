# PREGUNTAS — dudas de diseño que necesitan tu respuesta

Las respuestas desbloquean tareas marcadas en BACKLOG. Contesta por número.

## Alcance

1. **Filial**: hoy oculto por decisión tuya (datos vivos, código dormido).
   ¿Lo reactivamos como está, lo convertimos en filial real con
   competición (spec `filial-real.md`), o sigue dormido?
2. **Promanager**: tarjeta del launcher sin modo real. ¿Entra en la
   factory (versión simplificada vs IA/caliente) o se apaga la tarjeta?
3. **Tarjetas cosméticas del launcher** (Historia, Seguimiento, Goles,
   Mundial, Euro, Desafío): ¿se quedan apagadas visibles, se esconden, o
   alguna entra en alcance? «Seguimiento» podría ser la jornada en vivo
   con goles al minuto (pcf5 dbasewin lo tenía).
4. **Partido visual**: la spec propone 2D sobre los eventos del sim (sin
   física nueva). ¿En alcance y con qué ambición: solo V1 visualizado,
   o hasta V3 con cambios en vivo? ¿O sigue siendo solo crónica?
5. **Fotos de estadio**: cosecha patrimonial terminada (~1.000 webp),
   flag `mediaflag` experimental enlazado pero apagado. ¿Las activamos
   en Estadio/Base de datos?

## Reglas de juego

6. **Cese del mánager**: PCF5 cesaba por plantilla <16, números rojos o
   rendimiento. ¿Quieres cese real (game over suave) o solo presión/
   ultimátums sin despido?
7. **Venta de jugadores**: con cláusulas de rescisión y contraofertas
   (spec mercado-ventas/negociacion). ¿OK con el modelo? ¿Límite de
   realismo: agentes, % futura venta, recompra — todos dentro o recorto?
8. **Ofertas por no transferibles**: PCF5 dejaba pujar por cualquiera.
   ¿Las permitimos encarecidas con enfado del jugador, o solo por
   transferibles?
9. **Valores económicos de PCF5** (crédito 50 M/20 sem +20%, remodelar
   +1.000 asientos/5 M): ¿los adoptamos como base calibrable o diseñamos
   importes propios para nuestra escala de pesetas?
10. **Pretemporada**: ¿3-5 amistosos como PCF5 o más corta (2-3) para no
    alargar el loop?

## Mapa reutilizable

11. Usos propuestos del mapa: filtrar la bolsa de fichajes (F-19) y
    destino de expediciones de ojeo (F2-1). ¿Otros usos que quieras
    (informes del dir. deportivo por mercado, historial de fichajes por
    país)?

## Estilo

12. **Oro unificado**: hoy coexisten `#fde047` (desk), `#f3c75e`
    (alineación), `#f5b942` (táctica). ¿Los unificamos al del desk en
    pantallas nuevas, o cada dialecto mantiene el suyo?
13. ¿Alguna pantalla a medias que te chirrie especialmente y quieras
    subir en el orden del backlog?

## Auditoría

14. **Cola de goleadas del simulador** (audit sesión 81): el detector
    F-01 marca GOLEADA si UN solo partido de liga llega a margen ≥10
    (temporada = 380 partidos). Medido con 3 semillas: máximos de 8-11,
    1-2 partidos grandes por temporada siempre de un top contra un
    equipo débil (8-0, 0-8); la tasa de goleadas ≥5 queda en 5-8%
    (fútbol real ~2-4%, la alarma de tasa está en 10% y no salta).
    ¿Lo dejamos como cola honesta (subir el umbral del detector o
    quitar el flag de partido único), o quieres que se afile la cola
    del motor de goles para que un 11-0 sea más raro?

## Preguntas resueltas (histórico)

### 2026-12-28 — las 13 contestadas por el usuario (verbatim)

1 - Filial: se queda dormida
2.- Entra en el factory
3.- De momento no tocamos nada de esto lo dejamos como esta
4.- hasta v3
5.- si
6.- cese real
7.- agentes, % futura venta, recompra — todos dentro
8.- Las permitimos encarecidas con enfado del jugador
9.- diseñamos   importes propios para nuestra escala de pesetas
10.- 3-5 amistosos
11.- si, lo mas completo posible
12.- unifica
13.- las capturas que me pasaste no quiero modales como seccion principal, quiero pantallas independientes como alineacion, tacticas etc. luego dentro de esa pantalla si podemos meter algun modal



### 2026-12-28 (sesión 41) — veredicto visual y faltantes (verbatim)

- «Las capturas no las apruebo: mucho texto, pocas imágenes. Tiene que
  ser visualmente bonito a la vista, no tengas miedo del minimalismo
  pero quiero más imágenes. Si no sabes qué poner mira PCFútbol 5 y
  adáptalo a esta visual.»
- «No encontré el partido interactivo, pantalla de configuración de
  partido interactivo como la redefinición de teclas etc.»
- «No pongas Bandeja en el menú principal.»
- «Los empleados del menú principal manager se entrecortan abajo.
  Además hay que respetar margen bottom.»
- «Faltan opciones de construcción de estadio. Mira PCFútbol 5.»

Efectos: norma ESTILO §0.1 (visual primero), fase 3 del BACKLOG
(F-32→F-41), spec nueva `partido-interactivo.md`. La pregunta 4 del
histórico (ambición del partido) queda ampliada: además de V3, el
partido será JUGABLE en modo interactivo con teclas redefinibles.


### 2026-12-29 — pregunta 14 contestada por el usuario

**14 → B**: afilar el motor de goles. Hay que retocar la distribución
para que las goleadas extremas (margen ≥10, p. ej. un 11-0) sean más
raras y la cola se acerque al fútbol real (tasa de goleadas ≥5 hacia el
2-4%), sin alterar el comportamiento normal del partido. El detector
F-01 se mantiene como está — es el motor lo que se afina.
