// The default league, loaded from the dashboard ("Standard-Liga laden"). Clubs, cities and players are made up.
const CLUBS = [
  ["FC Nordhafen 1904", "NHF", "Die Möwen", "⚓", "#1f4e8c", "Hafenstadion am Kai", 86],
  ["SV Eisenberg", "EIS", "Die Schmiede", "⚒️", "#6b7280", "Schmiedearena", 74],
  ["Rheinfels 09", "RHF", "Die Falken", "🦅", "#b3261e", "Falkenhorst", 82],
  ["Union Brückstadt", "UBR", "Die Brückenbauer", "🌉", "#c1121f", "Am Brückentor", 69],
  ["TuS Waldheim", "WAL", "Die Hirsche", "🦌", "#2d6a4f", "Hirschgrund-Arena", 71],
  ["Blau-Gold Seestadt", "BGS", "Die Segler", "⛵", "#1d4ed8", "Uferpark", 79],
  ["Viktoria Kronau", "KRO", "Die Kronen", "👑", "#d4a017", "Kronenpark", 88],
  ["SC Steinbruch", "STB", "Die Felsen", "🪨", "#78716c", "Steinbruch-Arena", 63],
  ["FC Sonnental", "SON", "Die Sonnen", "☀️", "#f59e0b", "Sonnenhang-Stadion", 67],
  ["VfR Mühlenbach", "MÜH", "Die Müller", "🌾", "#65a30d", "Mühlenwiese", 60],
  ["Eintracht Grauburg", "GRB", "Die Raben", "🐦‍⬛", "#1f2937", "Rabenhorst", 77],
  ["SpVgg Löwenau", "LÖW", "Die Löwen", "🦁", "#ea580c", "Löwengrube", 75],
  ["ASV Nebelmoor", "NEB", "Die Geister", "👻", "#64748b", "Moorstadion", 58],
  ["FC Sternhagen", "STH", "Die Kometen", "☄️", "#4338ca", "Kometenarena", 81],
  ["Germania Ostwald", "OST", "Die Bären", "🐻", "#92400e", "Bärenzwinger", 72],
  ["TSG Funkenfeld", "FUN", "Die Funken", "⚡", "#ca8a04", "Funkenarena", 65],
  ["Rot-Weiß Hollberg", "HOL", "Die Füchse", "🦊", "#dc2626", "Fuchsbau", 70],
  ["SG Silberau", "SIL", "Die Silberpfeile", "🏹", "#94a3b8", "Silberau-Park", 62],
];

const FIRST = [
  "Lukas", "Jonas", "Finn", "Elias", "Noah", "Leon", "Paul", "Ben", "Felix", "Mats", "Tim", "Jan", "Nico", "Moritz",
  "Julian", "Luca", "David", "Emil", "Malte", "Kilian", "Bastian", "Henrik", "Ole", "Till", "Aaron", "Milan", "Luis",
  "Mika", "Jannik", "Fabian", "Mateo", "Adrián", "Kenji", "Yusuf", "Emre", "Kofi", "Ibrahim", "Mateus", "Lars",
  "Viktor", "Tomás", "Andrej", "Hugo", "Rafael", "Sami", "Arda", "Dario", "Nikola", "Oskar", "Jakob", "Levin", "Theo",
];
const LAST = [
  "Brandt", "Kessler", "Vogt", "Lindner", "Brenner", "Hollmann", "Wendt", "Seidel", "Kowalski", "Yıldız", "Okafor",
  "Albers", "Behrens", "Dorn", "Ebner", "Falk", "Gerlach", "Haas", "Imhoff", "Jansen", "Kranz", "Lorenzen", "Marx",
  "Nolte", "Opitz", "Pfeiffer", "Quandt", "Ruhl", "Sander", "Thiel", "Ulrich", "Voss", "Wirtz", "Zander", "Esposito",
  "Novák", "Larsen", "Moreau", "Silva", "Petrović", "Demir", "Mensah", "Andersson", "Kovač", "Rossi", "Haddad",
  "Nakamura", "Ferreira", "Lindqvist", "Brückner", "Steiner", "Auer", "Rieger", "Kaiser", "Fuchs", "Winkler", "Böhm",
];
const SQUAD = [["TW", 2], ["AB", 5], ["MF", 5], ["ST", 4]];
const NUMBERS = { TW: [1, 12], AB: [2, 3, 4, 5, 15], MF: [6, 8, 10, 14, 18], ST: [7, 9, 11, 19] };

// mulberry32: same league on every load
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function squad(strength, seed) {
  const rnd = random(seed);
  const used = new Set();
  const players = [];
  for (const [position, count] of SQUAD) {
    for (let i = 0; i < count; i += 1) {
      let name;
      do {
        name = `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`;
      } while (used.has(name));
      used.add(name);
      const rating = Math.max(45, Math.min(97, Math.round(strength + (rnd() - 0.5) * 18 - (i >= 3 ? 5 : 0))));
      players.push({ name, position, number: NUMBERS[position][i], rating });
    }
  }
  return players;
}

export const SEED_TEAMS = CLUBS.map(([name, short, nickname, emoji, color, stadium, strength], i) => ({
  name, short, nickname, emoji, color, stadium, strength, players: squad(strength, 1904 + i * 97),
}));
