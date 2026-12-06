# PC Fútbol Retro DB Builder v5

## Qué hace

- Extrae una temporada por competición desde Wikidata (clubes y afiliaciones de jugadores).
- Enriquece escudos/equipaciones con TheSportsDB y el resumen con Wikipedia.
- Genera JSON y SQLite.
- Permite procesar varias temporadas mediante un manifiesto JSON.
- Conserva las temporadas en una misma SQLite usando identificadores separados por competición y temporada.

## Cambios importantes frente a v4

1. No inventa 25 años cuando falta la fecha de nacimiento. La edad queda `null` y la fase de carrera pasa a `EDAD_DESCONOCIDA`.
2. No inventa un aforo de 35.000, un estadio municipal, un presidente ni un entrenador cuando no hay dato.
3. Los dorsales siguen generándose para que el juego pueda mostrar una camiseta, pero se marcan como estimados (`dorsal_is_estimate`). No deben confundirse con dorsales históricos.
4. Las valoraciones y potenciales se marcan como estimaciones de jugabilidad; no son estadísticas históricas verificadas.
5. Los presupuestos y el prestigio se marcan como estimaciones. No son presupuestos reales de los clubes de esa temporada.
6. Si se estima el año de retirada, ese año no se introduce como hecho en la biografía generada.
7. Si la fuente no informa de la retirada, la descripción dice que el dato no consta; no afirma que el jugador siga en activo.
8. Añade un `quality_report` con recuentos de campos ausentes y advertencias.
9. Añade columnas SQLite para distinguir dorsales y retiradas estimados, con migración no destructiva de tablas v4.
10. Añade ejecución por lotes con `--manifest`. Cada temporada necesita su QID de Wikidata explícito; el programa no adivina QID.

## Requisitos

- Python 3.9 o posterior.
- Acceso a Internet para consultar Wikidata, Wikipedia y TheSportsDB.
- No requiere paquetes externos: usa la biblioteca estándar.

## Ejecución de una temporada

```bash
python pcfutbol_retro_db_builder_v5.py
```

La configuración individual está al principio del archivo, en `CONFIG`.

## Ejecución de varias temporadas

1. Copia `temporadas_manifest_ejemplo.json`.
2. Añade una entrada por temporada y competición.
3. Cambia `wikidata_season_qid` por el QID correcto de esa temporada. No reutilices el QID de 1984/85 para otras temporadas.
4. Ajusta `season_start_year`, `season_label`, la página de Wikipedia y las reglas de puntos/moneda cuando corresponda.
5. Ejecuta:

```bash
python pcfutbol_retro_db_builder_v5.py --manifest temporadas_manifest.json
```

El manifiesto de ejemplo solo incluye Serie A 1984/85 porque es la temporada configurada en el script original. No es una lista de QID históricos completa.

## Interpretación de los datos

| Campo | Interpretación |
|---|---|
| `birth_date`, `age_in_season` | Dato de Wikidata; edad `null` si no hay fecha fiable |
| `retirement_year` | Puede ser estimado; comprobar `retirement_year_is_estimate` |
| `dorsal` | Número asignado por orden de plantilla, no dorsal histórico |
| `media_pcf`, `params`, `potencial_max` | Estimaciones para jugabilidad |
| `budget_millions`, `prestige` | Estimaciones de juego, no contabilidad histórica |
| `capacity`, `stadium`, `manager`, `president` | `null` si no se ha encontrado dato |
| `quality_report` | Indicadores para revisar la cobertura de cada extracción |

## Limitaciones que siguen existiendo

- Wikidata no tiene plantillas completas para todas las ligas y temporadas. Una plantilla extraída no debe considerarse completa sin contrastarla.
- La relación jugador-club se basa en los periodos de afiliación P54/P580/P582. Los registros sin fecha de inicio pueden quedar fuera.
- TheSportsDB puede devolver el equipo actual o un homónimo; revisar escudos y equipaciones en equipos con nombres ambiguos.
- La valoración de los jugadores aún es un modelo provisional. Para una base de manager seria habrá que calibrarla por temporadas, ligas, posición y fuentes estadísticas históricas.
- El programa no crea automáticamente los QID de todas las competiciones 1980/81–actualidad. Es necesario construir y verificar ese catálogo primero.

## Recomendación de uso

No importes directamente una extracción como plantilla definitiva de un juego comercial. Primero revisa `quality_report`, compara el número de clubes con el formato real de la competición y valida las plantillas. Mantén separadas las cifras reales, las estimaciones de jugabilidad y los datos desconocidos.

## Pruebas automáticas

Desde la carpeta donde estén los archivos:

```bash
python -m unittest -v test_pcfutbol_retro_db_builder_v5.py
```

Las pruebas comprueban edades en el inicio de temporada, ausencia de edades inventadas, fase desconocida cuando falta la edad, banderas de estimación, escritura SQLite repetible y sustitución limpia de la plantilla de una temporada.
