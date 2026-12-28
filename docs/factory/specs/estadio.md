# SPEC — Estadio: obras en el tiempo y gestión del recinto

Depende de: nada (monta sobre `D.stadiumUpgrades` y el ledger).
Referencia PCF5: ESTADIO con remodelación por zonas, instalaciones que
se desbloquean por tamaño del recinto y obras que se pagan semana a
semana. Las fotos cosechadas de estadios (`public/media/estadios`,
flag `mediaflag`) decoran la cabecera — F-24 decidida: sí.

## Reglas

1. **Obras con duración**: cada mejora cuesta semanas de obra (aforo
   8-16, parking 4-8, césped 2-4, servicios 3-6, estructura 8-16,
   configurables) durante las que el recinto pierde parte de su
   capacidad (-10% aforo en obra de grada o estructura).
2. **Gestión del césped**: estado 0-100, se degrada con partidos y
   clima; césped malo = más lesiones y peor juego (consumidor:
   lesiones + userStrength leve). Renovación periódica.
3. **Parking y servicios**: suben la asistencia efectiva (factor sobre
   taquilla) y el appeal del club.
4. **Ampliación de aforo por zonas** (PCF5): el recinto crece por
   graderíos — Fondo Norte, Fondo Sur, Tribuna y Preferencia — cada
   uno con 3 fases secuenciales (fase n exige la n-1 terminada).
   Localidades por fase fijas por zona (fondos 1500, preferencia 1200,
   tribuna 1000), coste por localidad corregido por reputación/liga,
   techo estructural del recinto real del pack cuando lo hay: una fase
   que no cabe en el margen no se ofrece y una zona en su fase última
   queda agotada.
5. Las obras compiten: 1 obra estructural simultánea (configurable);
   instalaciones de nivel alto habilita 2.
6. **Instalaciones con requisito** (PCF5): las instalaciones se
   desbloquean por tamaño del recinto o por palmarés, no por compra en
   cadena — cada una declara `reqCap` (aforo mínimo), `needs` (otra
   instalación terminada) o `reqTitle` (al menos un título). La que no
   cumple aparece bloqueada con su requisito; el jefe de estadio
   (panel instalaciones) avisa cuando una obra nueva queda
   disponible: «Ya podemos construir…».
7. **Obras que dan ingreso** (PCF5: se paga semana a semana y luego
   rinde): la tienda y el museo ingresan todas las jornadas por el
   ledger (escala con la reputación y la demanda de división); los
   palcos y el restaurante VIP ingresan en cada partido en casa
   (línea «Palcos y VIP» junto a la taquilla).
8. **La climatología compra obra**: sin cubierta, la lluvia del
   partido en casa recorta la asistencia (factor sobre la demanda,
   solo en la taquilla real — las estimaciones de precio no la
   descuentan); la cubierta la neutraliza y además es obra
   estructural (merma de aforo mientras se levanta). La calefacción
   del terreno anula el desgaste extra del césped por lluvia.

## Catálogo PCF5 (obras de instalación)

| Obra | Requisito | Efecto |
|---|---|---|
| Megafonía | — | appeal pequeño |
| Tienda oficial | — | ingreso semanal + appeal pequeño |
| Nueva iluminación (`focos`) | — | appeal |
| Parking (3 niveles) | cada nivel exige el anterior | +demanda de asistencia por nivel + appeal |
| Calefacción del terreno | — | la lluvia ya no castiga el césped |
| Videomarcadores (`marcador`) | aforo ≥ 20.000 | appeal |
| Cubierta para las gradas | aforo ≥ 15.000 | neutraliza la merma de asistencia por lluvia + appeal; obra estructural |
| Palcos VIP (2 fases) | aforo ≥ 15.000; la 2ª exige la 1ª | ingreso por partido en casa |
| Restaurante VIP | palcos fase 1 + aforo ≥ 20.000 | ingreso por partido en casa |
| Museo del club | aforo ≥ 25.000 + un título en el palmarés | ingreso semanal + appeal |
| Drenaje del césped (`cesped`) | — | appeal (ya existía) |
| Renovar el césped (`pitch`) | — | terreno a su mejor estado (repetible) |

Los ids ya existentes en saves (`focos`, `marcador`, `cesped`,
`parking`) conservan su identidad: `parking` es el nivel 1.

## Tabla rol, nivel, efecto

| Rol | Nivel | Efecto |
|---|---|---|
| Instalaciones | bajo→alto | Coste de obra −0→−15%, duración −0→−25%, merma −0→−50%, césped se degrada más lento; nivel alto coordina 2 obras y es quien avisa de los desbloqueos. |
| Financiero | medio→alto | Las obras se pueden pagar a plazos sin penalización; alerta si una obra compromete el saldo. |
| (vacante) | — | Solo la ampliación de zona más barata, al coste máximo; sin avisos de césped ni de desbloqueo. |

## Flujo de pantalla

- Cabecera con el recinto (nombre, aforo, foto), estado actual
  (aforo/césped), obras en curso con progreso y cuotas vivas.
- Catálogo en dos secciones: «Ampliación de aforo» (las cuatro zonas
  con su fase n/3) e «Instalaciones» (tarjetas con icono, plazo,
  ingreso si lo tiene y precio; las bloqueadas muestran su requisito
  y no botón).
- Avisos del panel de instalaciones: obra terminada, césped
  degradado, instalación desbloqueada.

## Datos

`S.stadium = { works:[{id, kind, zone, seats, weeksLeft, merma}],
debts:[{name, weekly, left, weeks}], pitch, seq, capMax, pitchWarned,
zones:{norte,sur,tribuna,preferencia}, seen:[ids ya anunciados] }`.
`S.upgrades` sigue siendo el registro de instalaciones terminadas.
`st.seen` nace silencioso con lo ya disponible (migración cero: un
save viejo no anuncia el catálogo entero).

## Criterios

- Harness `smoke-estadio.mjs`: obra tarda sus semanas, aforo real sube
  al terminar, merma durante la obra, césped se degrada y afecta,
  tope de obras simultáneas, instalaciones top reduce coste/duración,
  plazos del financiero, persistencia byte-equal.
- F-38 añade: las cuatro zonas por fases secuenciales con su techo,
  requisitos bloqueando (museo sin título / restaurante sin palcos),
  aviso del jefe de estadio al desbloquear, tienda y museo ingresando
  cada jornada, palcos+restaurante por partido en casa, cubierta
  neutralizando la lluvia en la taquilla real, calefacción anulando
  el desgaste por lluvia, parking subiendo la asistencia, y la
  vacante ofreciendo solo la zona más barata.
