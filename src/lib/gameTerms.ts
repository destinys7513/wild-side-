/**
 * Términos del juego en español e inglés. Wild Rift publica los datos en inglés
 * (nombres de objetos, roles y tipos); aquí se traducen para que la interfaz no
 * mezcle idiomas. Si un nombre no está en el glosario se deja tal cual llega.
 */
export type Lang = "es" | "en";

const ROLES_ES: Record<string, string> = {
  Mid: "Medio",
  Jungla: "Jungla",
  Jungle: "Jungla",
  Baron: "Barón",
  Support: "Apoyo",
  Cazador: "Tirador",
  Marksman: "Tirador",
  Relleno: "Relleno",
  Todos: "Todos",
};

const ROLES_EN: Record<string, string> = {
  Medio: "Mid",
  Barón: "Baron",
  Apoyo: "Support",
  Tirador: "Marksman",
  Cazador: "Marksman",
  Jungla: "Jungle",
  Jungle: "Jungle",
  Marksman: "Marksman",
  Relleno: "Fill",
  Todos: "All",
};

const TYPES_ES: Record<string, string> = {
  legendary: "Legendario",
  epic: "Épico",
  basic: "Básico",
};

const TYPES_EN: Record<string, string> = {
  Legendario: "Legendary",
  Épico: "Epic",
  Básico: "Basic",
  legendary: "Legendary",
  epic: "Epic",
  basic: "Basic",
};

const PATHS_ES: Record<string, string> = {
  Keystone: "Piedra angular",
  Domination: "Dominación",
  Resolve: "Determinación",
  Inspiration: "Inspiración",
};

const PATHS_EN: Record<string, string> = {
  "Piedra angular": "Keystone",
  Dominación: "Domination",
  Determinación: "Resolve",
  Inspiración: "Inspiration",
};

/** Objetos habituales del meta, con su nombre oficial en español. */
const ITEMS_ES: Record<string, string> = {
  "Infinity Edge": "Filo Infinito",
  "Infinity Orb": "Orbe Infinito",
  "Harmonic Echo": "Eco Armónico",
  "Navori Quickblades": "Filos Rápidos de Navori",
  "Solari Chargeblade": "Hoja de Carga Solar",
  "Crystalline Reflector": "Reflector Cristalino",
  "Protector's Vow": "Voto del Protector",
  "Awakened Soulstealer": "Ladrón de Almas Despierto",
  "Prophet's Pendant": "Colgante del Profeta",
  "Jaurim's Fist": "Puño de Jaurim",
  "Locket Enchant": "Encantamiento de Relicario",
  "Gargoyle Enchant": "Encantamiento de Gárgola",
  "Glorious Enchant": "Encantamiento Glorioso",
  "Redeeming Enchant": "Encantamiento Redentor",
  "Repulsor Enchant": "Encantamiento Repulsor",
  "Magnetron Enchant": "Encantamiento de Magnetrón",
  "Protobelt Enchant": "Encantamiento de Cinturón Prototipo",
  "Quicksilver Enchant": "Encantamiento de Mercurio",
  "Teleport Enchant": "Encantamiento de Teletransporte",
  "Stasis Enchant": "Encantamiento de Estasis",
  "Veil Enchant": "Encantamiento de Velo",
  "Guardian Angel": "Ángel Guardián",
  "Bloodthirster": "Sedienta de Sangre",
  "Phantom Dancer": "Bailarina Fantasma",
  "Statikk Shiv": "Daga de Statikk",
  "Rapid Firecannon": "Cañón de Fuego Rápido",
  "Runaan's Hurricane": "Huracán de Runaan",
  "Blade of The Ruined King": "Hoja del Rey Arruinado",
  "Mortal Reminder": "Recordatorio Mortal",
  "Lord Dominik's Regards": "Saludos de Lord Dominik",
  "Wit's End": "Fin de la Cordura",
  "Guinsoo's Rageblade": "Filo Furioso de Guinsoo",
  "Sword of the Divine": "Espada de lo Divino",
  "Stormrazor": "Corta Tormentas",
  "Mercurial Scimitar": "Cimitarra Mercurial",
  "Youmuu's Ghostblade": "Filo Espectral de Youmuu",
  "Umbral Glaive": "Guja Umbral",
  "Hextech Gunblade": "Pistola Hextech",
  "Hextech Rocketbelt": "Cinturón Cohete Hextech",
  "Rabadon's Deathcap": "Sombrero Mortal de Rabadón",
  "Void Staff": "Báculo del Vacío",
  "Lich Bane": "Perdición de Lich",
  "Banshee's Veil": "Velo de Banshee",
  "Zhonya's Hourglass": "Reloj de Arena de Zhonya",
  "Morellonomicon": "Morellonomicón",
  "Rylai's Crystal Scepter": "Cetro de Cristal de Rylai",
  "Archangel's Staff": "Báculo del Arcángel",
  "Seraph's Embrace": "Abrazo de Serafín",
  "Manamune": "Manamune",
  "Muramana": "Muramana",
  "Winter's Approach": "Enfoque Invernal",
  "Fimbulwinter": "Invierno de Fimbul",
  "Nashor's Tooth": "Diente de Nashor",
  "Sunfire Aegis": "Égida del Fuego Solar",
  "Thornmail": "Cota de Espinas",
  "Randuin's Omen": "Presagio de Randuin",
  "Frozen Heart": "Corazón Helado",
  "Warmog's Armor": "Armadura de Warmog",
  "Heartsteel": "Acero Corazón",
  "Spirit Visage": "Visaje Espiritual",
  "Sterak's Gage": "Cota de Sterak",
  "Black Cleaver": "Hendedora Negra",
  "Trinity Force": "Fuerza de la Trinidad",
  "Hullbreaker": "Rompe Cascos",
  "Spear of Shojin": "Lanza de Shojin",
  "Gargoyle Stoneplate": "Placa de Piedra Gárgola",
  "Locket of the Iron Solari": "Relicario del Solari de Hierro",
  "Knight's Vow": "Voto del Caballero",
  "Zeke's Convergence": "Convergencia de Zeke",
  "Redemption": "Redención",
  "Mikael's Blessing": "Bendición de Mikael",
  "Ardent Censer": "Incensario Ferviente",
  "Shurelya's Battlesong": "Canción de Batalla de Shurelya",
  "Trailblazer": "Pionero",
  "Evenshroud": "Sudario Nivelado",
  "Bastionbreaker": "Rompebastiones",
  "Blackfire Torch": "Antorcha de Fuego Negro",
  "Unending Despair": "Desesperanza Infinita",
  "Overlord's Bloodmail": "Malla Sangrienta del Señor",
  "Dusk and Dawn": "Ocaso y Amanecer",
  "Maw of Malmortius": "Fauces de Malmortius",
  "Atma's Reckoning": "Ajuste de Atma",
  "Terminus": "Término",
  "Rite Of Ruin": "Rito de la Ruina",
  "Experimental Hexplate": "Placa Hex Experimental",
  "Yun Tal Wildarrows": "Flechas Salvajes de Yun Tal",
  "Fiendhunter Bolts": "Virote Cazademonios",
  "Endless Hunger": "Hambre Infinita",
  "Actualizer": "Actualizador",
  "Hexoptics C44": "Hexóptica C44",
  "Bandlepipes": "Flautas Bandle",
  "Protoplasm Harness": "Arnés de Protoplasma",
  "Whispering Circlet": "Diadema Susurrante",
  "Diadem of Songs": "Diadema de Canciones",
  "Kaenic Rookern": "Rocan Kánico",
  "Ravenous Hydra": "Hidra Voraz",
  "Nigth Harvester": "Segadora Nocturna",
  "Deprecated item": "Objeto retirado",
  "Serrated Dirk": "Daga Dentada",
  "Doran's Blade": "Espada de Doran",
  "Doran's Ring": "Anillo de Doran",
  "Doran's Shield": "Escudo de Doran",
  "Boots of Speed": "Botas de Velocidad",
  "Ionian Boots of Lucidity": "Botas Jónicas de Lucidez",
  "Plated Steelcaps": "Punteras de Acero",
  "Mercury's Treads": "Botas de Mercurio",
  "Sorcerer's Shoes": "Zapatos del Hechicero",
  "Berserker's Greaves": "Grebas del Berserker",
  "Gluttonous Greaves": "Grebas Glotonas",
  "Ionian Boots": "Botas Jónicas",
  "Long Sword": "Espada Larga",
  "Dagger": "Daga",
  "Vampiric Scepter": "Cetro Vampírico",
  "Cloak of Agility": "Capa de Agilidad",
  "B. F. Sword": "Espada B. F.",
  "Zeal": "Fervor",
  "Recurve Bow": "Arco Recurvado",
  "Ruby Crystal": "Cristal Rubí",
  "Sapphire Crystal": "Cristal de Zafiro",
  "Amplifying Tome": "Tomo Amplificador",
  "Blasting Wand": "Varita Detonante",
  "Needlessly Large Rod": "Cetro Grande Innecesario",
  "Chain Vest": "Cota de Malla",
  "Bramble Vest": "Cota de Zarzas",
  "Null-Magic Mantle": "Manto Nulo",
  "Negatron Cloak": "Capa de Negatrón",
  "Giant's Belt": "Cinturón del Gigante",
  "Tear of the Goddess": "Lágrima de la Diosa",
  "Sheen": "Brillo",
  "Kindlegem": "Gema Bondadosa",
  "Aether Wisp": "Wisp Etéreo",
  "Seeker's Armguard": "Brazal del Buscador",
  "Lost Chapter": "Capítulo Perdido",
  "Phage": "Fago",
  "Executioner's Calling": "Llamada del Verdugo",
  "Oblivion Orb": "Orbe del Olvido",
  "Leathality": "Letalidad",
  "Health Potion": "Poción de Vida",
  "Control Ward": "Centinela de control",
};

/** Frases habituales de parches y eventos que llegan en inglés. */
const PHRASES_ES: [RegExp, string][] = [
  [/\bPatch\b/g, "Parche"],
  [/\bRune Overhaul\b/g, "Reforma de runas"],
  [/\bOpen Tournament\b/g, "Torneo abierto"],
  [/\bPreview\b/g, "Avance"],
  [/\bRelease\b/g, "Lanzamiento"],
  [/\bMid-Split\b/g, "División intermedia"],
  [/\bMid Split\b/g, "División intermedia"],
  [/\bHotfix\b/g, "Corrección urgente"],
  [/\bBuff\b/g, "Mejora"],
  [/\bNerf\b/g, "Ajuste a la baja"],
  [/\bUpdate\b/g, "Actualización"],
  [/\bBug ?fix(es)?\b/g, "Corrección de errores"],
  [/\bSkins?\b/g, "Aspectos"],
  [/\bLogin\b/g, "Inicio de sesión"],
  [/\bDaily\b/g, "Diario"],
  [/\bWeekly\b/g, "Semanal"],
  [/\bSeason\b/g, "Temporada"],
  [/\bChampions?\b/g, "Campeones"],
  [/\bItems?\b/g, "Objetos"],
];

function lookup(map: Record<string, string>, value: string): string {
  const key = value.trim();
  if (map[key]) return map[key];
  const lower = key.toLowerCase();
  const found = Object.keys(map).find((entry) => entry.toLowerCase() === lower);
  return found ? map[found] : value;
}

/** Clave sin mayúsculas ni acentos, para encontrar el nombre en cualquier idioma. */
function normalizeTerm(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Vuelta del glosario: del nombre español guardado al nombre inglés. */
const ITEMS_EN: Record<string, string> = {};
for (const [english, spanish] of Object.entries(ITEMS_ES)) {
  const key = normalizeTerm(spanish);
  if (!(key in ITEMS_EN)) ITEMS_EN[key] = english;
}

/** Nombre de rol para mostrar. El valor guardado no cambia. */
export function roleName(role: string, lang: Lang = "es"): string {
  if (!role) return "";
  return lookup(lang === "es" ? ROLES_ES : ROLES_EN, role);
}

export function typeName(type: string, lang: Lang = "es"): string {
  if (!type) return "";
  return lookup(lang === "es" ? TYPES_ES : TYPES_EN, type);
}

const PATCH_TYPES_EN: Record<string, string> = {
  Parche: "Patch",
  Temporada: "Season",
  Campeón: "Champion",
  Evento: "Event",
  Torneo: "Tournament",
  Rotación: "Rotation",
  Preview: "Preview",
};

/** Tipo de parche o evento para mostrar. El valor guardado no cambia. */
export function patchTypeName(type: string, lang: Lang = "es"): string {
  if (!type) return "";
  return lang === "es" ? type : PATCH_TYPES_EN[type] ?? type;
}

export function pathName(path: string, lang: Lang = "es"): string {
  if (!path) return "";
  return lookup(lang === "es" ? PATHS_ES : PATHS_EN, path);
}

/** Nombre de objeto para mostrar, en el idioma de la página. */
export function itemName(name: string, lang: Lang = "es"): string {
  if (!name) return "";
  if (lang === "en") return ITEMS_EN[normalizeTerm(name)] ?? name;
  return lookup(ITEMS_ES, name);
}

/** Encabezados de parches y eventos que llegan en español y se muestran en inglés. */
const PHRASES_EN: [RegExp, string][] = [
  // Retos que siembra el hub desde el panel de administración.
  [/Inicia sesión en WR Hub cada día/gi, "Sign in to WR Hub every day"],
  [/Inicia sesión 7 días consecutivos/gi, "Sign in 7 days in a row"],
  [/Inicio de sesión diario/gi, "Daily login"],
  [/Racha de 7 días/gi, "7-day streak"],
  [/^Parche\b/i, "Patch"],
  [/^Temporada\b/i, "Season"],
  [/^Torneo\b/i, "Tournament"],
  [/^Evento\b/i, "Event"],
  [/^Campeón\b/i, "Champion"],
  [/^Actualización\b/i, "Update"],
];

/** Traduce frases conocidas de parches, eventos y noticias. */
export function localizeText(text: string, lang: Lang = "es"): string {
  if (!text) return text;
  const phrases = lang === "en" ? PHRASES_EN : PHRASES_ES;
  return phrases.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);
}

/**
 * Textos de los retos que crea el hub. La base guarda el reto en un solo
 * idioma; aquí está su pareja para que «Puntos» nunca mezcle español e inglés.
 * Un reto escrito por el admin que no esté en la lista se muestra tal cual.
 */
const CHALLENGE_PAIRS: [string, string][] = [
  ["Login diario", "Daily login"],
  ["Compartir actualización", "Share an update"],
  ["Reportar meta", "Report meta"],
  ["Primera victoria del día", "First win of the day"],
  ["Completar perfil", "Complete your profile"],
  ["Racha de 7 días", "7-day streak"],
  ["Top 10 mensual", "Monthly top 10"],
  ["Inicia sesión en WR Hub cada día", "Sign in to WR Hub every day"],
  ["Inicia sesión cada día en WR Hub", "Sign in to WR Hub every day"],
  [
    "Comparte la última actualización de Wild Rift en redes sociales",
    "Share the latest Wild Rift update on social media",
  ],
  [
    "Reporta una meta desactualizada en la comunidad",
    "Report an outdated meta in the community",
  ],
  [
    "Gana tu primera partida clasificatoria del día",
    "Win your first ranked match of the day",
  ],
  [
    "Rellena todos los datos de tu perfil (rango, servidor, tag)",
    "Fill in all your profile data (rank, server, tag)",
  ],
  ["Inicia sesión 7 días consecutivos", "Sign in 7 days in a row"],
  ["Inicia sesión 7 días seguidos", "Sign in 7 days in a row"],
  ["Termina el mes en el Top 10 del leaderboard", "Finish the month in the leaderboard top 10"],
  // Tareas nuevas del catálogo de puntos.
  ["Aportar a la comunidad", "Give to the community"],
  ["Envía una contribución desde el botón Contribuir", "Send a contribution with the Contribute button"],
  ["Crear una build", "Create a build"],
  ["Guarda un equipamiento propio en el comparador", "Save your own build in the comparer"],
  ["Valorar una build", "Rate a build"],
  ["Da me gusta a un equipamiento de la comunidad", "Like a community build"],
  ["Seguir un campeón", "Follow a champion"],
  ["Sigue un campeón para recibir avisos de parche", "Follow a champion to get patch alerts"],
  ["Crear un torneo", "Create a tournament"],
  ["Organiza un torneo interno con tus equipos", "Run an internal tournament with your teams"],
  ["Elegir favorito en un torneo", "Pick a favourite in a tournament"],
  [
    "Vota tu equipo favorito mientras el torneo siga abierto",
    "Pick your favourite team while the tournament is open",
  ],
  ["Pon foto, tag, servidor, rango y biografía en tu perfil", "Add a photo, tag, server, rank and bio to your profile"],
];

const CHALLENGE_TEXT: Record<string, [string, string]> = {};
for (const [es, en] of CHALLENGE_PAIRS) {
  CHALLENGE_TEXT[es.toLowerCase()] = [es, en];
  CHALLENGE_TEXT[en.toLowerCase()] = [es, en];
}

export function challengeText(text: string, lang: Lang = "es"): string {
  if (!text) return text;
  const pair = CHALLENGE_TEXT[text.trim().toLowerCase()];
  if (!pair) return text;
  return lang === "en" ? pair[1] : pair[0];
}

/** Etiqueta de las métricas del comparador. */
export function metricLabel(label: string, lang: Lang = "es"): string {
  if (lang === "en") {
    return (
      {
        Nivel: "Tier",
        Tier: "Tier",
        Victorias: "Winrate",
        Winrate: "Winrate",
        Elección: "Pickrate",
        Pickrate: "Pickrate",
        Bloqueo: "Banrate",
        Banrate: "Banrate",
        Coste: "Cost",
        Uso: "Usage",
        Senda: "Path",
        Ranura: "Slot",
        Efecto: "Effect",
      } as Record<string, string>
    )[label] ?? label;
  }
  return (
    {
      Tier: "Nivel",
      Winrate: "Victorias",
      Pickrate: "Elección",
      Banrate: "Bloqueo",
      Cost: "Coste",
      Usage: "Uso",
      Path: "Senda",
      Slot: "Ranura",
      Effect: "Efecto",
      Coste: "Coste",
      Uso: "Uso",
      Senda: "Senda",
      Ranura: "Ranura",
      Efecto: "Efecto",
      Nivel: "Nivel",
      Victorias: "Victorias",
      Elección: "Elección",
      Bloqueo: "Bloqueo",
    } as Record<string, string>
  )[label] ?? label;
}
