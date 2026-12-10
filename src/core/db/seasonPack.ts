/* Tipos de los SeasonPacks generados por tools/db (OpenFootballBase + atributos). */

export type PcfPosition = 'POR' | 'DEF' | 'MED' | 'DEL';

export type CareerPhase = 'CRECIMIENTO' | 'PRIME' | 'DECLIVE' | 'EDAD_DESCONOCIDA';

export interface PcfParams {
  VE: number;
  RE: number;
  AG: number;
  CA: number;
  FE: number;
  PA: number;
  EN: number;
  PO: number;
  TI: number;
  CB: number;
  TA: number;
  SL: number;
  CO: number;
}

/** Origen de la valoración (spec SoFIFA):
 *  'sofifa' = medición directa FIFA/FC de esa temporada;
 *  'sofifa_curva' = extrapolada con la curva de carrera desde otra versión;
 *  'heuristica' = fallback del builder v6 para jugadores sin cobertura. */
export type AttributesSource = 'sofifa' | 'sofifa_curva' | 'heuristica';

export interface PlayerPcf {
  media: number;
  potencial_max: number;
  career_phase: CareerPhase;
  age_is_known: boolean;
  attributes_are_estimates: boolean;
  attributes_source: AttributesSource;
  injury_resistance_1_10: number;
  clausula_millones: number;
  moral: number;
  estado_forma: number;
  params: PcfParams;
}

/** Hechos de carrera idioma-neutros inyectados por export_facts.py, ya
 *  filtrados al PASADO de la temporada del pack (invariante anti-spoilers:
 *  ningún dato posterior al año de inicio). El motor compone la descripción
 *  del jugador con las plantillas del i18n; el texto nunca viaja en el pack. */
export interface PlayerFacts {
  /** Año de llegada al club actual (nunca posterior al inicio de la temporada). */
  j?: number;
  /** 1 = canterano: su primera etapa senior fue en este club. */
  hg0?: 1;
  /** Partidos/goles de liga con ESTE club en temporadas anteriores. */
  ha?: number;
  hg?: number;
  /** Partidos/goles de liga en TODA la carrera antes de esta temporada. */
  ca?: number;
  cg?: number;
  /** Partidos/goles de liga la temporada inmediatamente anterior. */
  pa?: number;
  pg?: number;
  /** Club de procedencia si llegó en los últimos 2 años (nombre real). */
  pcl?: string;
}

export interface SeasonPlayer {
  name: string;
  qid: string | null;
  shirt: number | null;
  position: PcfPosition;
  /** Posición FINA del jugador en la temporada (spec ROADMAP 'Posiciones
      FINAS' 2026-12-06 + 'Honestidad de posiciones' 2026-12-07), vocabulario
      FIFA normalizado de 15 valores:
      GK | RB | CB | LB | RWB | LWB | CDM | CM | RM | LM | CAM | RW | LW | CF | ST.
      Fuente: posición en el club de la medición SoFIFA de esa versión (salvo
      SUB/RES) o preferida de carrera. SOLO viaja con evidencia FIFA real:
      sin cobertura la clave está AUSENTE y la UI muestra la demarcación
      gruesa honesta — el fallback antiguo (POR→GK, DEF→CB, MED→CM, DEL→ST)
      era inferencia disfrazada de precisión y se eliminó. */
  pf?: string;
  /** Posiciones finas ALTERNATIVAS reales (spec ROADMAP pf2 2026-12-06, tope
      ampliado a 3 el 2026-12-07: máximo real de FC26, caso Diomande
      LM,RM,ST,LW): array de demarcaciones del mismo vocabulario de 15,
      extraídas de la lista de posiciones preferidas de la misma medición
      FIFA elegida para la temporada (en orden de preferencia, normalizadas
      con el mismo colapso lateral, disjuntas de pf y sin duplicados).
      NUNCA se inventan: solo aparece en jugadores con pf evidenciada cuya
      fuente trae más de una posición (FC 25, de posición única, no la
      produce); los heurísticos no la llevan jamás. */
  pf2?: string[];
  nationality: string | null;
  birth_date: string | null;
  age_in_season: number | null;
  pcf: PlayerPcf;
  /** Hechos de carrera para la ficha (ausente si no hay datos). */
  f?: PlayerFacts;
  /** Trayectoria senior temporada a temporada (export_facts.py), YA filtrada
      al PASADO de la temporada del pack (invariante anti-spoilers: año de
      inicio de la fila estrictamente menor que el de la temporada). Filas
      exactas de stat_club cuando existen (partidos/goles reales y división)
      y filas de presencia para los años de etapa senior sin estadística
      detallada (partidos/goles = -1, sin división: el dato desconocido no
      se inventa). Compacta: las filas referencian los diccionarios por
      jugador c (clubes) y d (divisiones) por índice. */
  tr?: {
    /** Diccionario de nombres de club (reales, sin aliasear). */
    c: string[];
    /** Diccionario de nombres de división/competición. */
    d: string[];
    /** Filas [año, idxClub, idxDiv, partidos, goles, cal?]; -1 = desconocido.
        El 6º elemento solo aparece en competiciones de AÑO NATURAL (=1):
        la UI pinta '1991' en vez del rango europeo '1991/92'. */
    r: [number, number, number, number, number, ...number[]][];
  };
  /** Palmarés por membresía en plantillas campeonas (export_facts.py),
      YA filtrado al PASADO de la temporada del pack (mismo invariante
      anti-spoilers que tr). Decisión medida 2026-12-10: SIN umbral de
      partidos — stat_club tiene huecos sistemáticos y cualquier umbral
      excluiría campeones reales (Roberto Carlos no tiene fila de liga en
      1999/00). La membresía la prueba una fila exacta del club campeón
      esa temporada o la etapa del infobox, con vetos de contradicción
      (filas solo en otro club / cesión fuera ese año). */
  pal?: {
    /** Diccionario de clubes campeones (reales, sin aliasear). */
    c: string[];
    /** Nombres de las competiciones presentes (código -> nombre fuente). */
    cn: Record<string, string>;
    /** Filas [año, comp, idxClub, cat, cal?] orden asc; cat l1/l2/cp/eu/wc.
        El 5º elemento solo en competiciones de AÑO NATURAL (=1). */
    t: [number, string, number, string, ...number[]][];
  };
  /** Internacionalidades reales (export_facts.py), YA filtradas al PASADO
      de la temporada del pack (mismo invariante anti-spoilers). Dos granos:
      filas por AÑO NATURAL de stat_national y etapas del infobox para las
      selecciones sin desglose. La etapa en curso en la temporada del pack
      llega censurada (fin=0, caps/goles=-1): sus totales reales son una
      foto del final de la carrera y filtrarían el futuro. Los equipos son
      tokens compactos: ISO alpha-2 ('ES') o especial de 3 letras ('ENG',
      'YUG'…) con sufijo '-NN' en categorías juveniles ('ES-21'). */
  nt?: {
    /** Diccionario de tokens de selección. */
    t: string[];
    /** Filas por año natural [año, idxEquipo, partidos, goles], orden asc. */
    y: [number, number, number, number][];
    /** Etapas [inicio, fin, idxEquipo, caps, goles]; fin=0 y caps/goles=-1
        en la etapa en curso censurada ('—' honesto en la UI). */
    s: [number, number, number, number, number][];
  };
}

/** Juvenil real de la cantera: aún no ha debutado en primera (mundo vivo). */
export interface SeasonYouth {
  name: string;
  qid: string | null;
  position: PcfPosition;
  birth_date: string | null;
  /** Edad que tiene en la temporada del pack (al 1 de julio del año de inicio). */
  age_in_season: number | null;
  /** Año de su debut histórico real (T+1..T+3); nunca se muestra en el juego. */
  debut_year: number;
  /** Techo oculto 62-95 derivado de su trayectoria real; nunca se muestra exacto. */
  potential: number;
  /** 'sofifa' si el techo viene del potential real FIFA/FC; 'heuristica' si sale
      de la evidencia de nivel de carrera calibrada (caps/ligas, ver youth_intake.py). */
  potential_source?: 'sofifa' | 'heuristica';
}

/** Hechos de club idioma-neutros inyectados por export_club_facts.py, ya
 *  filtrados al PASADO de la temporada del pack (invariante anti-spoilers:
 *  solo títulos con season_start anterior al año de inicio). El motor
 *  compone la descripción del club con las plantillas del i18n. */
export interface ClubFacts {
  /** Año de fundación. */
  fy?: number;
  /** Apodo real del club tal como lo recoge la fuente (sin traducir). */
  nick?: string;
  /** Palmarés previo: [año season_start, código competición, categoría].
   *  Categorías: l1 liga 1ª, l2 liga 2ª, cp copa nacional, eu copa de
   *  Europa, wc mundial/intercontinental. */
  t?: [number, string, 'l1' | 'l2' | 'cp' | 'eu' | 'wc'][];
  /** Época dorada [y1, y2]: ventana de 10 años con más títulos (mínimo 3). */
  gd?: [number, number];
  /** Nombre oficial de cada competición presente en t. */
  cn?: Record<string, string>;
}

export interface SeasonClub {
  club_wikipedia_title: string;
  club_qid: string | null;
  club_name: string | null;
  squad: SeasonPlayer[];
  /** Cantera del club en esta temporada (vacía si no hay datos). */
  youth: SeasonYouth[];
  /** Hechos del club para la ficha de equipo (ausente si no hay datos). */
  cf?: ClubFacts;
  /** Posición final del club en la temporada ANTERIOR de esta liga
   *  (export_positions.py; football-data.co.uk). Los recién ascendidos no
   *  la llevan: su puesto en la división inferior no vale. El frontend la
   *  usa para ordenar los clubes como quedaron el año pasado. */
  pp?: number;
}

export interface SeasonPack {
  country: string;
  country_code: string | null;
  league_name: string;
  season_label: string;
  competition: string;
  clubs: SeasonClub[];
}

export interface SeasonPackBundle {
  schema_version: number;
  source: string;
  seasons: Record<string, SeasonPack>;
}

/** Carga un SeasonPack (una temporada) desde una ruta servida por Vite. */
export async function loadSeasonPack(url: string): Promise<SeasonPack> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`No se pudo cargar el SeasonPack: ${response.status}`);
  }
  return (await response.json()) as SeasonPack;
}