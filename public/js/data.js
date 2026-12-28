/* =========================================================================
   PC FÚTBOL 7 · REMAKE — DATOS DE LA TEMPORADA 1999/2000
   Todo lo editable (equipos, plantilla, empleados, fichajes...) vive aquí.
   Los datos de entrenadores, dorsales y medias son orientativos.
   ========================================================================= */
window.PCF = window.PCF || {};

PCF.DATA = {
  season: '1999/2000',
  seasonStart: { y: 1999, m: 7, d: 22 }, // 22 de agosto de 1999 (mes base 0)
  userTeam: 'ATM',
  userManager: 'CEZ 2020',
  startMoney: 1850,   // millones de pesetas
  startBudget: 920,   // millones para fichajes
  baseWages: 68,      // nóminas de la plantilla por jornada (M)
  tvIncome: 24,       // derechos de TV por jornada (M)
  stadiumCapacity: 54960,

  /* El orden importa: el calendario se genera a partir de él
     (el primero contra el último en la jornada 1). */
  teams: [
    { id: 'ATM', name: 'C. At. Madrid',    short: 'ATM', coach: 'CEZ 2020',           stadium: 'Vicente Calderón',     strength: 82, colors: ['#d4142a', '#f8fafc'], pattern: 'stripes' },
    { id: 'RMA', name: 'Real Madrid',      short: 'RMA', coach: 'John Toshack',       stadium: 'Santiago Bernabéu',    strength: 88, colors: ['#f8fafc', '#5b21b6'], pattern: 'solid' },
    { id: 'BAR', name: 'F.C. Barcelona',   short: 'FCB', coach: 'Louis van Gaal',     stadium: 'Camp Nou',             strength: 89, colors: ['#1d4ed8', '#9f1239'], pattern: 'stripes' },
    { id: 'DEP', name: 'R.C. Deportivo',   short: 'DEP', coach: 'Javier Irureta',     stadium: 'Riazor',               strength: 86, colors: ['#1d4ed8', '#f8fafc'], pattern: 'stripes' },
    { id: 'VAL', name: 'Valencia C.F.',    short: 'VCF', coach: 'Héctor Cúper',       stadium: 'Mestalla',             strength: 86, colors: ['#f8fafc', '#111827'], pattern: 'half' },
    { id: 'ZAR', name: 'Real Zaragoza',    short: 'ZAR', coach: 'Txetxu Rojo',        stadium: 'La Romareda',          strength: 81, colors: ['#f8fafc', '#1e40af'], pattern: 'band' },
    { id: 'ALA', name: 'Dep. Alavés',      short: 'ALA', coach: 'Mané',               stadium: 'Mendizorroza',         strength: 75, colors: ['#1e3a8a', '#f8fafc'], pattern: 'stripes' },
    { id: 'CEL', name: 'R.C. Celta',       short: 'CEL', coach: 'Víctor Fernández',   stadium: 'Balaídos',             strength: 82, colors: ['#7dd3fc', '#f8fafc'], pattern: 'solid' },
    { id: 'VLL', name: 'Real Valladolid',  short: 'VLL', coach: 'Gregorio Manzano',   stadium: 'José Zorrilla',        strength: 74, colors: ['#6d28d9', '#f8fafc'], pattern: 'stripes' },
    { id: 'MLL', name: 'R.C.D. Mallorca',  short: 'MLL', coach: 'Mario Gómez',        stadium: 'Son Moix',             strength: 79, colors: ['#b91c1c', '#111827'], pattern: 'half' },
    { id: 'ATH', name: 'Athletic Club',    short: 'ATH', coach: 'Luis Fernández',     stadium: 'San Mamés',            strength: 78, colors: ['#dc2626', '#f8fafc'], pattern: 'stripes' },
    { id: 'ESP', name: 'R.C.D. Espanyol',  short: 'ESP', coach: 'Miguel Á. Brindisi', stadium: 'Olímpico de Montjuïc', strength: 77, colors: ['#2563eb', '#f8fafc'], pattern: 'stripes' },
    { id: 'RSO', name: 'Real Sociedad',    short: 'RSO', coach: 'Bernd Krauss',       stadium: 'Anoeta',               strength: 76, colors: ['#1d4ed8', '#f8fafc'], pattern: 'hoops' },
    { id: 'MAL', name: 'Málaga C.F.',      short: 'MAL', coach: 'Joaquín Peiró',      stadium: 'La Rosaleda',          strength: 74, colors: ['#0ea5e9', '#f8fafc'], pattern: 'stripes' },
    { id: 'RAC', name: 'Racing Santander', short: 'RAC', coach: 'Gustavo Benítez',    stadium: 'El Sardinero',         strength: 73, colors: ['#f8fafc', '#15803d'], pattern: 'band' },
    { id: 'OVI', name: 'Real Oviedo',      short: 'OVI', coach: 'Radomir Antić',      stadium: 'Carlos Tartiere',      strength: 72, colors: ['#1e40af', '#f8fafc'], pattern: 'solid' },
    { id: 'NUM', name: 'C.D. Numancia',    short: 'NUM', coach: 'Miguel Á. Lotina',   stadium: 'Los Pajaritos',        strength: 70, colors: ['#b91c1c', '#1e3a8a'], pattern: 'half' },
    { id: 'BET', name: 'Real Betis',       short: 'BET', coach: 'Carlos Griguol',     stadium: 'Benito Villamarín',    strength: 75, colors: ['#16a34a', '#f8fafc'], pattern: 'stripes' },
    { id: 'SEV', name: 'Sevilla F.C.',     short: 'SEV', coach: 'Marcos Alonso',      stadium: 'R. Sánchez-Pizjuán',   strength: 72, colors: ['#f8fafc', '#dc2626'], pattern: 'band' },
    { id: 'RAY', name: 'Rayo Vallecano',   short: 'RAY', coach: 'Juande Ramos',       stadium: 'Teresa Rivero',        strength: 74, colors: ['#dc2626', '#f8fafc'], pattern: 'diagonal' }
  ],

  /* Competiciones: la Liga se juega en domingo, la Copa en miércoles y la UEFA en jueves.
     week = semana de temporada (0 = la del 22 de agosto de 1999). */
  competitions: {
    liga: { id: 'liga', name: 'Primera división', short: 'Liga', trophy: 'img/trofeo-liga.webp' },
    copa: {
      id: 'copa', name: 'Copa del Rey', short: 'Copa', trophy: 'img/trofeo-copa.webp', weekday: 3, prize: 25,
      finalVenue: 'Estadio de Mestalla',
      rounds: [
        { name: 'Dieciseisavos', weeks: [12], pool: 'segunda' },
        { name: 'Octavos',       weeks: [17, 19], pool: 'segunda' },
        { name: 'Cuartos',       weeks: [21, 23], pool: 'primera' },
        { name: 'Semifinal',     weeks: [27, 28], pool: 'primera' },
        { name: 'Final::ronda',         weeks: [36], pool: 'primera', final: true }
      ]
    },
    uefa: {
      id: 'uefa', name: 'Copa de la UEFA', short: 'UEFA', trophy: 'img/trofeo-uefa.webp', weekday: 4, prize: 60,
      finalVenue: 'Parken, Copenhague',
      rounds: [
        { name: '1ª ronda',  weeks: [3, 5],   tier: 0 },
        { name: '2ª ronda',  weeks: [9, 11],  tier: 1 },
        { name: '3ª ronda',  weeks: [13, 15], tier: 2 },
        { name: 'Octavos',   weeks: [25, 26], tier: 3 },
        { name: 'Cuartos',   weeks: [29, 30], tier: 3 },
        { name: 'Semifinal', weeks: [32, 33], tier: 4 },
        { name: 'Final::ronda',     weeks: [35],     tier: 4, final: true }
      ]
    },
    ucl: {
      id: 'ucl', name: 'Champions League', short: 'Champions', trophy: 'img/trofeo-uefa.webp', weekday: 4, prize: 450,
      finalVenue: 'Estadio olímpico',
      rounds: [
        { name: '1ª ronda',  weeks: [3, 5],   tier: 0 },
        { name: '2ª ronda',  weeks: [9, 11],  tier: 1 },
        { name: '3ª ronda',  weeks: [13, 15], tier: 2 },
        { name: 'Octavos',   weeks: [25, 26], tier: 3 },
        { name: 'Cuartos',   weeks: [29, 30], tier: 3 },
        { name: 'Semifinal', weeks: [32, 33], tier: 4 },
        { name: 'Final::ronda',     weeks: [35],     tier: 4, final: true }
      ]
    }
  },

  /* Rivales de Copa de Segunda División (temporada 99/00, orientativo). */
  segundaTeams: [
    { id: 'VIL', name: 'Villarreal C.F.',    short: 'VIL', league: 'Segunda División', stadium: 'El Madrigal',          strength: 70, colors: ['#facc15', '#1e3a8a'], pattern: 'solid' },
    { id: 'LPA', name: 'U.D. Las Palmas',    short: 'LPA', league: 'Segunda División', stadium: 'Estadio Insular',      strength: 69, colors: ['#facc15', '#1d4ed8'], pattern: 'band' },
    { id: 'TEN', name: 'C.D. Tenerife',      short: 'TEN', league: 'Segunda División', stadium: 'Heliodoro Rodríguez López', strength: 68, colors: ['#f8fafc', '#1d4ed8'], pattern: 'band' },
    { id: 'LEV', name: 'Levante U.D.',       short: 'LEV', league: 'Segunda División', stadium: 'Ciutat de València',   strength: 64, colors: ['#1d4ed8', '#9f1239'], pattern: 'stripes' },
    { id: 'COR', name: 'Córdoba C.F.',       short: 'COR', league: 'Segunda División', stadium: 'El Arcángel',          strength: 63, colors: ['#16a34a', '#f8fafc'], pattern: 'stripes' },
    { id: 'ELC', name: 'Elche C.F.',         short: 'ELC', league: 'Segunda División', stadium: 'Martínez Valero',      strength: 63, colors: ['#f8fafc', '#16a34a'], pattern: 'band' },
    { id: 'REC', name: 'Recreativo de Huelva', short: 'REC', league: 'Segunda División', stadium: 'Colombino',          strength: 64, colors: ['#1d4ed8', '#f8fafc'], pattern: 'stripes' },
    { id: 'SAL', name: 'U.D. Salamanca',     short: 'SAL', league: 'Segunda División', stadium: 'El Helmántico',        strength: 66, colors: ['#f8fafc', '#111827'], pattern: 'half' }
  ],

  /* Rivales europeos (orientativo). tier: 0 = más flojo, 4 = favoritos. */
  uefaTeams: [
    { euro: 'uefa', id: 'ANK', name: 'MKE Ankaragücü',     short: 'ANK', country: 'Turquía',    stadium: '19 Mayıs',        strength: 66, tier: 0, colors: ['#facc15', '#1e3a8a'], pattern: 'half' },
    { euro: 'uefa', id: 'AMI', name: 'Amica Wronki',       short: 'AMI', country: 'Polonia',    stadium: 'Stadion Amiki',   strength: 64, tier: 0, colors: ['#16a34a', '#f8fafc'], pattern: 'solid' },
    { euro: 'uefa', id: 'WOB', name: 'VfL Wolfsburg',      short: 'WOB', country: 'Alemania',   stadium: 'VfL-Stadion',     strength: 74, tier: 1, colors: ['#16a34a', '#f8fafc'], pattern: 'band' },
    { euro: 'uefa', id: 'GCZ', name: 'Grasshopper Zúrich', short: 'GCZ', country: 'Suiza',      stadium: 'Hardturm',        strength: 72, tier: 1, colors: ['#1d4ed8', '#f8fafc'], pattern: 'half' },
    { euro: 'uefa', id: 'RCL', name: 'RC Lens',            short: 'RCL', country: 'Francia',    stadium: 'Félix-Bollaert',  strength: 78, tier: 2, colors: ['#dc2626', '#facc15'], pattern: 'half' },
    { euro: 'ucl', id: 'CEL2', name: 'Celtic FC',         short: 'CEL', country: 'Escocia',    stadium: 'Celtic Park',     strength: 77, tier: 2, colors: ['#16a34a', '#f8fafc'], pattern: 'hoops' },
    { euro: 'ucl', id: 'LEE', name: 'Leeds United',       short: 'LEE', country: 'Inglaterra', stadium: 'Elland Road',     strength: 83, tier: 3, colors: ['#f8fafc', '#1d4ed8'], pattern: 'solid' },
    { euro: 'ucl', id: 'GAL', name: 'Galatasaray',        short: 'GAL', country: 'Turquía',    stadium: 'Ali Sami Yen',    strength: 84, tier: 3, colors: ['#dc2626', '#facc15'], pattern: 'half' },
    { euro: 'ucl', id: 'ROM', name: 'AS Roma',            short: 'ROM', country: 'Italia',     stadium: 'Olímpico de Roma', strength: 84, tier: 3, colors: ['#9f1239', '#f59e0b'], pattern: 'band' },
    { euro: 'ucl', id: 'PAR', name: 'Parma AC',           short: 'PAR', country: 'Italia',     stadium: 'Ennio Tardini',   strength: 86, tier: 4, colors: ['#facc15', '#1e3a8a'], pattern: 'band' },
    { euro: 'ucl', id: 'ARS', name: 'Arsenal FC',         short: 'ARS', country: 'Inglaterra', stadium: 'Highbury',        strength: 87, tier: 4, colors: ['#dc2626', '#f8fafc'], pattern: 'solid' }
  ],

  squad: [
    { id: 'p1',  num: 1,  name: 'José Francisco Molina',   short: 'Molina',      pos: 'POR', med: 84 },
    { id: 'p13', num: 13, name: 'Toni Jiménez',            short: 'Toni',        pos: 'POR', med: 80 },
    { id: 'p4',  num: 4,  name: 'Carlos Gamarra',          short: 'Gamarra',     pos: 'DEF', med: 88 },
    { id: 'p15', num: 15, name: 'Carlos Aguilera',         short: 'Aguilera',    pos: 'DEF', med: 83 },
    { id: 'p3',  num: 3,  name: 'Joan Capdevila',          short: 'Capdevila',   pos: 'DEF', med: 81 },
    { id: 'p5',  num: 5,  name: 'Santi Denia',             short: 'Santi',       pos: 'DEF', med: 80 },
    { id: 'p2',  num: 2,  name: 'Toni Muñoz',              short: 'T. Muñoz',    pos: 'DEF', med: 77 },
    { id: 'p12', num: 12, name: 'Juanma López',            short: 'Juanma',      pos: 'DEF', med: 76 },
    { id: 'p21', num: 21, name: 'Juan Carlos Valerón',     short: 'Valerón',     pos: 'MED', med: 88 },
    { id: 'p10', num: 10, name: 'Juninho Paulista',        short: 'Juninho',     pos: 'MED', med: 85 },
    { id: 'p8',  num: 8,  name: 'Rubén Baraja',            short: 'Baraja',      pos: 'MED', med: 84 },
    { id: 'p11', num: 11, name: 'Santiago Solari',         short: 'Solari',      pos: 'MED', med: 81 },
    { id: 'p6',  num: 6,  name: 'Radek Bejbl',             short: 'Bejbl',       pos: 'MED', med: 79 },
    { id: 'p18', num: 18, name: 'Hugo Leal',               short: 'Hugo Leal',   pos: 'MED', med: 78 },
    { id: 'p9',  num: 9,  name: 'Jimmy Floyd Hasselbaink', short: 'Hasselbaink', pos: 'DEL', med: 90 },
    { id: 'p7',  num: 7,  name: 'Kiko Narváez',            short: 'Kiko',        pos: 'DEL', med: 86 },
    { id: 'p19', num: 19, name: 'Veljko Paunović',         short: 'Paunović',    pos: 'DEL', med: 75 }
  ],

  /* Coordenadas en % sobre un campo vertical (y = 90 es la portería propia). */
  formations: {
    '4-4-2 Rombo': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 14, y: 70 }, { pos: 'DEF', x: 37, y: 75 }, { pos: 'DEF', x: 63, y: 75 }, { pos: 'DEF', x: 86, y: 70 },
      { pos: 'MED', x: 50, y: 60 }, { pos: 'MED', x: 24, y: 47 }, { pos: 'MED', x: 76, y: 47 }, { pos: 'MED', x: 50, y: 35 },
      { pos: 'DEL', x: 36, y: 17 }, { pos: 'DEL', x: 64, y: 17 }
    ],
    '4-4-2': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 14, y: 70 }, { pos: 'DEF', x: 37, y: 75 }, { pos: 'DEF', x: 63, y: 75 }, { pos: 'DEF', x: 86, y: 70 },
      { pos: 'MED', x: 14, y: 45 }, { pos: 'MED', x: 38, y: 50 }, { pos: 'MED', x: 62, y: 50 }, { pos: 'MED', x: 86, y: 45 },
      { pos: 'DEL', x: 36, y: 18 }, { pos: 'DEL', x: 64, y: 18 }
    ],
    '4-3-3': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 14, y: 70 }, { pos: 'DEF', x: 37, y: 75 }, { pos: 'DEF', x: 63, y: 75 }, { pos: 'DEF', x: 86, y: 70 },
      { pos: 'MED', x: 28, y: 48 }, { pos: 'MED', x: 50, y: 55 }, { pos: 'MED', x: 72, y: 48 },
      { pos: 'DEL', x: 16, y: 22 }, { pos: 'DEL', x: 50, y: 15 }, { pos: 'DEL', x: 84, y: 22 }
    ],
    '3-5-2': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 26, y: 73 }, { pos: 'DEF', x: 50, y: 76 }, { pos: 'DEF', x: 74, y: 73 },
      { pos: 'MED', x: 10, y: 47 }, { pos: 'MED', x: 32, y: 54 }, { pos: 'MED', x: 50, y: 40 }, { pos: 'MED', x: 68, y: 54 }, { pos: 'MED', x: 90, y: 47 },
      { pos: 'DEL', x: 36, y: 17 }, { pos: 'DEL', x: 64, y: 17 }
    ],
    '5-3-2': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 9, y: 62 }, { pos: 'DEF', x: 29, y: 73 }, { pos: 'DEF', x: 50, y: 76 }, { pos: 'DEF', x: 71, y: 73 }, { pos: 'DEF', x: 91, y: 62 },
      { pos: 'MED', x: 28, y: 47 }, { pos: 'MED', x: 50, y: 52 }, { pos: 'MED', x: 72, y: 47 },
      { pos: 'DEL', x: 36, y: 19 }, { pos: 'DEL', x: 64, y: 19 }
    ],
    '3-4-3': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 26, y: 73 }, { pos: 'DEF', x: 50, y: 76 }, { pos: 'DEF', x: 74, y: 73 },
      { pos: 'MED', x: 12, y: 48 }, { pos: 'MED', x: 38, y: 52 }, { pos: 'MED', x: 62, y: 52 }, { pos: 'MED', x: 88, y: 48 },
      { pos: 'DEL', x: 22, y: 20 }, { pos: 'DEL', x: 50, y: 15 }, { pos: 'DEL', x: 78, y: 20 }
    ],
    '3-2-4-1': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 26, y: 73 }, { pos: 'DEF', x: 50, y: 76 }, { pos: 'DEF', x: 74, y: 73 },
      { pos: 'MED', x: 38, y: 57 }, { pos: 'MED', x: 62, y: 57 },
      { pos: 'MED', x: 12, y: 38 }, { pos: 'MED', x: 38, y: 41 }, { pos: 'MED', x: 62, y: 41 }, { pos: 'MED', x: 88, y: 38 },
      { pos: 'DEL', x: 50, y: 15 }
    ],
    '5-4-1': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 9, y: 62 }, { pos: 'DEF', x: 29, y: 73 }, { pos: 'DEF', x: 50, y: 76 }, { pos: 'DEF', x: 71, y: 73 }, { pos: 'DEF', x: 91, y: 62 },
      { pos: 'MED', x: 16, y: 46 }, { pos: 'MED', x: 40, y: 51 }, { pos: 'MED', x: 60, y: 51 }, { pos: 'MED', x: 84, y: 46 },
      { pos: 'DEL', x: 50, y: 16 }
    ],
    '4-2-4': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 14, y: 70 }, { pos: 'DEF', x: 37, y: 75 }, { pos: 'DEF', x: 63, y: 75 }, { pos: 'DEF', x: 86, y: 70 },
      { pos: 'MED', x: 38, y: 50 }, { pos: 'MED', x: 62, y: 50 },
      { pos: 'DEL', x: 14, y: 20 }, { pos: 'DEL', x: 40, y: 15 }, { pos: 'DEL', x: 60, y: 15 }, { pos: 'DEL', x: 86, y: 20 }
    ],
    '5-2-3': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 9, y: 62 }, { pos: 'DEF', x: 29, y: 73 }, { pos: 'DEF', x: 50, y: 76 }, { pos: 'DEF', x: 71, y: 73 }, { pos: 'DEF', x: 91, y: 62 },
      { pos: 'MED', x: 38, y: 50 }, { pos: 'MED', x: 62, y: 50 },
      { pos: 'DEL', x: 20, y: 20 }, { pos: 'DEL', x: 50, y: 14 }, { pos: 'DEL', x: 80, y: 20 }
    ],
    '4-5-1': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 14, y: 70 }, { pos: 'DEF', x: 37, y: 75 }, { pos: 'DEF', x: 63, y: 75 }, { pos: 'DEF', x: 86, y: 70 },
      { pos: 'MED', x: 10, y: 45 }, { pos: 'MED', x: 30, y: 52 }, { pos: 'MED', x: 50, y: 44 }, { pos: 'MED', x: 70, y: 52 }, { pos: 'MED', x: 90, y: 45 },
      { pos: 'DEL', x: 50, y: 15 }
    ],
    '3-3-3-1': [
      { pos: 'POR', x: 50, y: 90 },
      { pos: 'DEF', x: 26, y: 73 }, { pos: 'DEF', x: 50, y: 76 }, { pos: 'DEF', x: 74, y: 73 },
      { pos: 'MED', x: 24, y: 56 }, { pos: 'MED', x: 50, y: 59 }, { pos: 'MED', x: 76, y: 56 },
      { pos: 'MED', x: 24, y: 36 }, { pos: 'MED', x: 50, y: 32 }, { pos: 'MED', x: 76, y: 36 },
      { pos: 'DEL', x: 50, y: 13 }
    ]
  },

  /* Empleados base; los retratos vienen de STAFFFACE y las láminas locales. */
  staff: [
    { id: 'secretario', role: 'Secretario técnico', tag: 'Sec. técnico', name: 'Andrés Lucena', level: 4, salary: 48, link: 'fichar',
      look: { scene: 'office', skin: '#e8b48f', hair: 'side', hairColor: '#4a2f1d', outfit: 'suit', color: '#1e2f5c', tie: '#c8102e', acc: ['glasses'] } },
    { id: 'segundo', role: 'Segundo entrenador', tag: 'Segundo ent.', name: 'Ramón Heredia', level: 4, salary: 42, link: 'tacticas',
      look: { scene: 'pitch', skin: '#d39b76', hair: 'short', hairColor: '#1f1a17', outfit: 'tracksuit', color: '#b91c1c', acc: ['mustache', 'whistle'] } },
    { id: 'medico', role: 'Médico', tag: 'Médico', name: 'Dr. Villalón', level: 5, salary: 45, link: 'plantilla',
      look: { scene: 'clinic', skin: '#f1c6a6', hair: 'short', hairColor: '#5a3420', outfit: 'coat', color: '#f1f5f9', acc: ['glasses', 'stethoscope'] } },
    { id: 'financiero', role: 'Director financiero', tag: 'Financiero', name: 'Manuel Ruiz', level: 4, salary: 52, link: 'caja',
      look: { scene: 'office', skin: '#e9b995', hair: 'bald', hairColor: '#9ca3af', outfit: 'suit', color: '#4b5563', tie: '#1d4ed8', acc: ['glasses', 'mustache'] } },
    { id: 'ojeador', role: 'Ojeador jefe', tag: 'Ojeador', name: 'Pepe Navarro', level: 4, salary: 35, link: 'rival',
      look: { scene: 'stadium', skin: '#c98d68', hair: 'short', hairColor: '#2b2118', outfit: 'sweater', color: '#7c4a1e', acc: ['cap', 'beard'] } },
    { id: 'preparador', role: 'Preparador físico', tag: 'Prep. físico', name: 'Carlos Menéndez', level: 5, salary: 38, link: 'plantilla',
      look: { scene: 'gym', skin: '#e0a882', hair: 'buzz', hairColor: '#3b2a1e', outfit: 'tracksuit', color: '#1d4ed8', acc: ['whistle'] } },
    { id: 'director', role: 'Director deportivo', tag: 'Dir. deportivo', name: 'Miguel Bastón', level: 3, salary: 60, link: 'fichar',
      look: { scene: 'office', skin: '#e4ad87', hair: 'side', hairColor: '#b8bcc4', outfit: 'suit', color: '#111827', tie: '#dc2626', acc: [] } },
    { id: 'instalaciones', role: 'Jefe de instalaciones', tag: 'Instalaciones', name: 'Fermín Zambrano', level: 4, salary: 28, link: 'estadio',
      look: { scene: 'stadium', skin: '#cf9570', hair: 'short', hairColor: '#4b3621', outfit: 'polo', color: '#ea580c', acc: ['helmet', 'mustache'] } },
    { id: 'cantera', role: 'Coordinador de cantera', tag: 'Cantera', name: 'Jorge Morales', level: 3, salary: 30, link: 'filial',
      look: { scene: 'pitch', skin: '#b97a56', hair: 'short', hairColor: '#1c1410', outfit: 'tracksuit', color: '#dc2626', acc: ['headset'] } }
  ],

  transfers: [
    { id: 't1', name: 'Gaizka Mendieta',    short: 'Mendieta',    pos: 'MED', med: 89, club: 'Valencia C.F.',   price: 1200, note: 'Llegada desde segunda línea y balón parado' },
    { id: 't2', name: 'Alexander Mostovoi', short: 'Mostovoi',    pos: 'MED', med: 88, club: 'R.C. Celta',      price: 780,  note: 'Mediapunta con último pase' },
    { id: 't3', name: 'Mauro Silva',        short: 'Mauro Silva', pos: 'MED', med: 87, club: 'R.C. Deportivo',  price: 740,  note: 'Pivote defensivo, equilibrio y robo' },
    { id: 't4', name: 'Joseba Etxeberria',  short: 'Etxeberria',  pos: 'DEL', med: 85, club: 'Athletic Club',   price: 700,  note: 'Extremo rápido y vertical' },
    { id: 't5', name: 'Diego Tristán',      short: 'Tristán',     pos: 'DEL', med: 84, club: 'R.C.D. Mallorca', price: 650,  note: 'Delantero centro con mucho gol' },
    { id: 't6', name: 'Valeri Karpin',      short: 'Karpin',      pos: 'MED', med: 84, club: 'R.C. Celta',      price: 600,  note: 'Interior derecho incansable' },
    { id: 't7', name: 'Ismael Urzaiz',      short: 'Urzaiz',      pos: 'DEL', med: 82, club: 'Athletic Club',   price: 520,  note: 'Rematador de cabeza' },
    { id: 't8', name: 'Abelardo Fernández', short: 'Abelardo',    pos: 'DEF', med: 82, club: 'F.C. Barcelona',  price: 480,  note: 'Central veterano, mando y juego aéreo' },
    /* Bolsa de ojeo (F1.5): no los conoce nadie de oficio — solo se asoman
       a la agenda con profesionales de scouting vivos (visibleTransfers). */
    { id: 't9',  name: 'Xavi Hernández',   short: 'Xavi',         pos: 'MED', med: 74, club: 'F.C. Barcelona',  price: 330, note: 'Promesa con criterio del mediocampo culé', age: 19, scout: 'joven' },
    { id: 't10', name: 'Joaquín Sánchez',  short: 'Joaquín',      pos: 'MED', med: 72, club: 'Real Betis',      price: 300, note: 'Extremo vertical de la cantera bética', age: 18, scout: 'joven' },
    { id: 't11', name: 'Tiko',             short: 'Tiko',         pos: 'MED', med: 62, club: 'Athletic Club',   price: 280, note: 'Interior trabajador, tiro lejano', age: 23, scout: 'raro' },
    { id: 't12', name: 'Iñaki Idiakez',    short: 'Idiakez',      pos: 'MED', med: 65, club: 'Real Sociedad',   price: 280, note: 'Mediapunta técnico sin explotar', age: 26, scout: 'raro' },
    { id: 't13', name: 'Javi González',    short: 'Javi González', pos: 'DEF', med: 70, club: 'Racing',         price: 380, note: 'Central serio de la cantera racinguista', age: 25, scout: 'extra' }
  ],

  /* Catálogo de instalaciones del recinto (factory F-14/F-38, spec
     estadio): campos extra que lee stadiumCatalog — `reqCap` aforo
     mínimo, `needs` instalación previa exigida, `reqTitle` un título
     en el palmarés; `weekly`/`gate` claves de STAFFDEF.STADIUM cuyo
     valor es la base del ingreso semanal/por partido en casa
     (`ledger` es la línea de caja); `demand` clave de la demanda
     extra de asistencia; `roof`/`heat` los efectos climáticos. */
  stadiumUpgrades: [
    { id: 'gradas',   name: 'Ampliar el anfiteatro', desc: '+3.000 localidades en el segundo anillo',      cost: 450, capacity: 3000, appeal: 0.02 },
    { id: 'megafonia', name: 'Megafonía',           desc: 'El sonido del club para toda la grada',          cost: 40,  appeal: 0.01 },
    { id: 'focos',    name: 'Nueva iluminación',     desc: 'Torres de focos para partidos nocturnos',      cost: 120, appeal: 0.03 },
    { id: 'marcador', name: 'Videomarcadores',       desc: 'Dos pantallas gigantes en los fondos',         cost: 90,  appeal: 0.03, reqCap: 20000 },
    { id: 'cesped',   name: 'Drenaje del césped',    desc: 'Menos lesiones en los días de lluvia',         cost: 60,  appeal: 0.01 },
    { id: 'calefaccion', name: 'Calefacción del terreno', desc: 'La lluvia y el frío ya no castigan el césped', cost: 200, appeal: 0.01, heat: true },
    { id: 'parking',  name: 'Parking del estadio',   desc: 'Más comodidad para el aficionado',             cost: 140, appeal: 0.02, demand: 'parkGateBoost' },
    { id: 'parking2', name: 'Parking — segundo nivel', desc: 'Otras 500 plazas para el aficionado',        cost: 170, appeal: 0.01, demand: 'parkGateBoost', needs: 'parking' },
    { id: 'parking3', name: 'Parking — tercer nivel',  desc: 'El aparcamiento completo del recinto',       cost: 200, appeal: 0.01, demand: 'parkGateBoost', needs: 'parking2' },
    { id: 'cubierta', name: 'Cubierta para las gradas', desc: 'La lluvia ya no espanta al público',        cost: 500, appeal: 0.02, reqCap: 15000, roof: true },
    { id: 'tienda',   name: 'Tienda oficial',        desc: 'El merchandising del club rinde cada semana',  cost: 180, appeal: 0.01, weekly: 'shopBase', ledger: 'Tienda del club {tag}' },
    { id: 'palcos',   name: 'Palcos VIP',            desc: 'Localidades premium que rinden en casa',       cost: 260, appeal: 0.02, reqCap: 15000, gate: 'palcoGate' },
    { id: 'palcos2',  name: 'Palcos VIP — segunda fase', desc: 'Más localidades premium sobre la primera fase', cost: 320, appeal: 0.02, gate: 'palcoGate', needs: 'palcos' },
    { id: 'restaurante', name: 'Restaurante VIP',    desc: 'La hostelería del recinto rinde en casa',      cost: 160, appeal: 0.01, reqCap: 20000, needs: 'palcos', gate: 'restGate' },
    { id: 'museo',    name: 'Museo del club',        desc: 'El palmarés hecho visita: rinde cada semana',  cost: 320, appeal: 0.04, reqCap: 25000, reqTitle: true, weekly: 'museumBase', ledger: 'Museo del club {tag}' }
  ]
};

/* Escala de epoca del dinero: la simulacion corre internamente en la escala
   comprimida heredada del motor original, plana en el tiempo. Este factor
   reescala SOLO la presentacion a magnitudes verosimiles de cada temporada
   (equilibrio interno intacto: todo el dinero del juego escala uniforme).
   Ancla medida: 2000 -> K=8 (la caja del Madrid de 1.840M pts se muestra
   ~88M€, su presupuesto real de la epoca); crecimiento 4.5%/ano — la
   inflacion real del mercado de fichajes (Figo 60M€ en 2000 -> records
   ~200M€ en los 2020). 2026 -> K~25: una estrella de 1.300M pts internos
   se muestra ~196M€. */
PCF.moneyEraK = (season) => {
  const y = parseInt(season || (PCF.DATA && PCF.DATA.season) || '2000', 10) || 2000;
  return 8 * Math.pow(1.045, y - 2000);
};
