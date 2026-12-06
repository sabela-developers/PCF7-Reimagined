# PC Fútbol Retro DB Builder v6

## Novedad principal: doble nombre para cada jugador

El registro conserva el nombre histórico original en `name` y `original_name`, y añade:

- `fictional_name`: nombre ficticio propuesto para una futura edición del juego.
- `fictional_name_source`: `manual_override`, `generated_phonetic_rule` o estado alternativo.
- `fictional_name_review_status`: comienza como `needs_review`.

El nombre original nunca se sustituye. El JSON y SQLite contienen ambos nombres.

## Equivalencias manuales

Edita `nombres_ficticios_overrides.json` para fijar equivalencias. Las equivalencias del fichero prevalecen sobre las integradas. Ejemplos iniciales:

- Roberto Carlos → Roberto Larcos
- Fernando Hierro → Fernando Ferro

El generador automático solo propone un alias fonético sencillo. No garantiza que el resultado sea único, que no coincida con una persona real ni que constituya anonimización legal. Los alias deben revisarse antes de distribuir o comercializar el juego. Cambiar ligeramente un nombre reconocible no elimina por sí solo posibles derechos de imagen, personalidad, marcas o competencia desleal.

## Migración

Al abrir una SQLite v5, el programa añade las columnas nuevas de forma no destructiva. `name` conserva su contenido y los registros antiguos tendrán `fictional_name` vacío hasta que se regenere o se procese su temporada.

## Ejecución

Coloca juntos el script y `nombres_ficticios_overrides.json`:

```bash
python pcfutbol_retro_db_builder_v6.py
python pcfutbol_retro_db_builder_v6.py --manifest temporadas_manifest.json
python -m unittest -v test_pcfutbol_retro_db_builder_v6.py
```

La extracción real sigue dependiendo de la cobertura y calidad de Wikidata, TheSportsDB y Wikipedia; los alias no mejoran la integridad histórica de las fuentes.
