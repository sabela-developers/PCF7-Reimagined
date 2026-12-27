# SPEC — Estadio: obras en el tiempo y gestión del recinto

Depende de: nada (monta sobre `D.stadiumUpgrades` y el ledger).
Referencia PCF5: ESTADIO con aforo/parking/césped/obras; remodelar
+1.000 asientos por 5 M pts. Las fotos cosechadas de estadios
(`public/media/estadios`, flag `mediaflag` experimental) pueden integrarse
aquí — decisión en PREGUNTAS.

## Reglas

1. **Obras con duración**: cada mejora cuesta semanas de obra (aforo 8-16,
   parking 4-8, césped 2-4, configurables) durante las que el recinto
   pierde parte de su capacidad (-10% aforo en obra de grada).
2. **Gestión del césped**: estado 0-100, se degrada con partidos y clima;
   césped malo = más lesiones y peor juego (consumidor: lesiones +
   userStrength leve). Renovación periódica.
3. **Parking y servicios**: suben la asistencia efectiva (factor sobre
   taquilla) y el appeal del club.
4. **Ampliación de aforo**: por tramos (+1.000, +5.000…), coste por
   reputación/liga, techo estructural del recinto real del pack cuando lo
   hay.
5. Las obras compiten: 1 obra estructural simultánea (configurable);
   instalaciones de nivel alto habilitan 2.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Instalaciones | bajo→alto | Coste de obra −0→−15% (ya existe como FX), duración −0→−25%, merma de aforo durante la obra −0→−50%, césped se degrada más lento. |
| Financiero | medio→alto | Las obras se pueden pagar a plazos sin penalización; alerta si una obra compromete el saldo. |
| (vacante) | — | Solo la mejora básica de aforo, al coste máximo; sin avisos de césped. |

## Flujo de pantalla

- Estadio deja de ser lista plana: cabecera con el recinto (nombre,
  aforo, foto si se decide activar), estado actual (aforo/césped/parking/
  appeal), obra en curso con progreso semanal, y catálogo de mejoras con
  coste+duración+efecto.
- Avisos del panel de instalaciones del desk (spec paneles-desk): obra
  terminada, césped degradado.

## Datos

`S.stadium = { works:[{id, kind, weeksLeft, merma}], pitch:0-100,
parking:lvl, appeal:added }`. Efectos semanales en afterMatch/ledger.

## Criterios

- Harness `smoke-estadio.mjs`: obra tarda sus semanas, aforo real sube al
  terminar, merma durante la obra, césped se degrada y afecta, tope de
  obras simultáneas, instalaciones top reduce coste/duración.
