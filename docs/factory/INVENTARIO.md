# INVENTARIO — estado honesto de cada sistema y pantalla (2026-12-27)

Criterio de la auditoría (del prompt): **hecho** = funcionalidad completa de
su spec + datos reales de la partida + efecto de empleados donde corresponda
+ estilo del patrón + pruebas + captura aprobada por el usuario. Ante la
duda, «a medias». Ninguna pantalla se marca hecho sin justificación; las que
falten de aprobación visual quedan «por aprobar».

Referencia PCF5: los 13 apartados del menú manager (RESULTADOS,
CLASIFICACIÓN, CALENDARIO, ALINEACIÓN, TÁCTICAS, VER RIVAL, NOTICIAS, FICHAR,
PLANTILLA, EMPLEADOS, CAJA, DECISIONES, ESTADIO) + promanager, dbasewin y
mecánicas de fondo (cese, premios, pretemporada…).

## Mapa del despacho

| Pantalla | Dónde | Estado | Justificación / qué falta |
|---|---|---|---|
| Launcher | `launcher.js` | hecho | 9 tarjetas; solo Manager y Base de datos funcionan (el resto cosmético del PCF7: Historia, Seguimiento, Goles, Promanager, Mundial, Euro, Desafío). Ver PREGUNTAS. |
| Setup / personalización | `setup.js` | **a medias** | Presets, dificultad, niveles de info OK. Solo ~4 opciones `live:true`; el resto (callUps, awards, champion, reserves, stats, aging, betweenSeasons) son casillas decorativas honestas sin efecto. Cada una se activa con su feature o se retira. |
| Teamsel (elige equipo) | `teamsel.js` + `worldmap.js` | hecho | Mapa vivo reutilizable, insignias de posición previa, temporadas, divisiones. |
| Resultados | `app.js` SECTIONS | hecho | Jornadas + panel de copas. |
| Clasificación | `app.js` | hecho | Tabla con zonas, racha, Pichichi/Zamora reales (atribución por jugador). |
| Calendario | `app.js` | hecho | Eventos liga/copa/UEFA con navegación. |
| Competición (copas) | `app.js` | hecho | Copa bolsa real Segunda, UEFA/UCL con clubes reales del registro, penaltis, sedes. |
| Partido (crónica) | `app.js` + `league.js` | hecho / **falta el visual** | Crónica rica con firma causal táctica. El partido VISUAL (2D/3D, PCF5 lo tenía 3D) no existe — fase 3 del roadmap. |
| Fichar (compra) | `app.js` + `league.js` | **a medias** | Bolsa revelada por ojeadores, medias con ruido por staff, rechazo por reputación, cesiones. Faltan: venta, ofertas entrantes por tus jugadores, lista de transferibles, negociación multi-ronda, cláusulas, agentes, ventanas reales. |
| Plantilla + ficha | `app.js` | hecho | Tabla completa, ficha con bio por hechos, renovación con vista previa, cedidos. |
| Filial / cantera | `app.js` | hecho pero **oculto** | Funcional (juveniles reales, ojeo de potencial, subir perla); botón apagado por decisión del usuario. Filial con partidos propios no existe. |
| Empleados | `staff.js`/`staffdef.js`/`stafftree.js` + `app.js` | hecho (línea cerrada) | 18 puestos, árbol de conocimientos, efectos medibles en ~15 consumidores, mercado, jubilaciones. Huecos: FX huérfanos (financiero inversiones/crédito/previsión, alertas_plantilla, parte de instalaciones), sinergias sin mecánica (F7), paneles del desk que no informan. |
| Alineación | `alipro.js` (shadow) | hecho | Convocatoria, afinidad fina ▲/◆, dorsales, tiradores, entrenamiento, clínica con seguros, estadísticas. |
| Tácticas | `tacpro.js` (shadow) | hecho | Pizarra PRO: planes A/B/C, flechas, roles, patrones, asesor, esquemas multihueco, entrenamiento posicional. |
| Tiradores | `app.js` shell alipro | hecho | 5 listas ordenables con puntería TI. |
| Ver rival | `app.js` | hecho | Informe del ojeador con horquilla por calidad del staff. |
| Caja | `app.js` | hecho / **finanzas a medias** | Saldo, presupuesto, nóminas, ledger. Faltan créditos e inversiones de PCF5 (el financiero ya los tiene como FX huérfanos). |
| Decisiones | `app.js` | **a medias** | Precio de entrada, prima, ofertas de cesión. Falta la otra mitad de PCF5: junta directiva con objetivos, confianza y cese. |
| Estadio | `app.js` | **a medias** | Lista plana de mejoras (aforo/appeal, coste por instalaciones). Sin obras en el tiempo, parking/césped, ni integración de fotos cosechadas. |
| Club (prestigio) | `app.js` | hecho | Prestigio con desglose, palmarés de carrera. |
| Noticias | `app.js` | hecho | Diario categorizado con no leídas. Se ampliará con prensa (fase 2). |
| Opciones | `app.js` | hecho | Pantalla/sonido/idioma, tema de color. |
| Guardar/Cargar | `saveui.js` + `league.js` | hecho | 8 huecos, fila legada, confirmaciones, aviso de progreso sin grabar. |
| Base de datos | `database.js` | hecho | Clubes/jugadores/entrenadores reales, historia por hechos, palmarés, trayectoria, fotos, sala de trofeos 3D, notas del usuario. |
| Fin de temporada | `app.js` + `evolution.js` | hecho / **ceremonia a medias** | Cierre rico + transición completa del mundo. Falta ceremonial PCF5: premios del año, ofertas de renovación, pretemporada. |
| Paneles de empleados del desk | `app.js` `.staff` | **a medias** (hueco estrella) | Tarjetas con retrato/nivel/bubble pero NO informan de la partida ni enlazan a acciones. Spec propia obligatoria antes de tocarlas. |
| Segunda división | teamsel + economía | hecho (simplificado) | Jugable con economía degradada y permanencia verificada. |

## Sistemas PCF5 ausentes por completo

| Sistema PCF5 | Estado aquí | Nota |
|---|---|---|
| Venta / transferibles / ofertas por tus jugadores | **falta** | Hueco mayor del mercado. |
| Negociación multi-ronda | **falta** | Hoy precio fijo modulado por staff. |
| Cláusulas de rescisión / agentes | **falta** | ME/RESCISIÓN/FICHA aparecían en la ficha PCF5. |
| Créditos e inversiones | **falta** | PCF5: 50 M a 20 sem +20%; remodelar +1.000 asientos/5 M. FX huérfanos ya definidos en nuestro árbol. |
| Junta: objetivos, confianza, cese | **falta** | PCF5 cesaba por plantilla <16, números rojos o rendimiento. |
| Premios jugador/mánager del mes y del año | **falta** | Opción `awards` existe no-live. |
| Convocatorias de selecciones | **falta** | Opción `callUps` existe no-live. |
| Pretemporada (amistosos + presentación) | **falta** | Encaja tras fin de temporada ya implementado. |
| Ofertas de renovación al mánager / cambio de club | **falta** | PCF5 cerraba temporada con SELECCIÓN DE OFERTAS. La reputación ya existe. |
| Partido visual (3D/visionado PCF5) | **falta** | Decisión de alcance en PREGUNTAS (coste alto). |
| Seguimiento de jornada en vivo | **falta** | Tarjeta del launcher; en PCF5-dbasewin era goles/tarjetas al minuto. |
| Promanager (multiusuario) | **falta** | Tarjeta del launcher. ¿En alcance? PREGUNTAS. |
| Mundial/Euro/Desafío/Historia/Goles | **falta** | Tarjetas cosméticas. Casi seguro fuera de alcance — PREGUNTAS. |
| Emparejamientos (marcaje personal) | hecho | Ya existe como flecha de marcaje en la pizarra PRO. |

## Pantallas «a medias» (candidatas del backlog)

1. **Fichar** — le falta la mitad vendedora y la negociación.
2. **Decisiones** — le falta la junta (objetivos/confianza/cese).
3. **Estadio** — lista plana, sin obras temporales ni gestión.
4. **Paneles de empleados del desk** — decorativos hoy; deben informar.
5. **Setup** — opciones no-live que se encenderán con cada feature.
6. **Caja/Finanzas** — sin créditos ni inversiones.
7. **Filial** — oculto; su futuro es decisión del usuario.
8. **Fin de temporada** — sin ceremonial de premios/ofertas/pretemporada.
9. **Launcher** — tarjetas de módulos inexistentes (decidir si se apagan).

## Choques con lo nuevo (divergencias intencionadas respecto a PCF5)

- Nuestro mercado revela por ojeadores y pone medias con incertidumbre: más
  rico que la lista plana de PCF5. Las features nuevas se montan sobre ESTO,
  no sobre el modelo PCF5.
- Nuestros empleados son un grafo de conocimientos con efectos medibles;
  PCF5 apenas documenta su sistema. La referencia para empleados es la
  nuestra (`docs/sistema empleados/` + EMPLEADOS-PLAN).
- La táctica PRO y la alineación ya superan a PCF5 en profundidad.
- Moneda: pesetas históricas con conversión a euros (opción `euros` live);
  PCF5 solo pesetas.
