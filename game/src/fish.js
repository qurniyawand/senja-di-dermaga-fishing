// fish.js — species table, fishing spots, gear shop and catch rolls for Senja di Dermaga.
// One job: the data and the dice. No drawing, no input.

export const SPECIES = [
  { id: "teri",    name: "Teri Senja",     rarity: "common",    minKg: 0.1, maxKg: 0.6,  coinsPerKg: 18,  fight: 0.35, color: "#bfe3ff", belly: "#eef9ff", fin: "#6fb7e8", shape: "slim",   spots: [1, 1, 0.4], zone: [0, 1, 0.3] },
  { id: "kembung", name: "Kembung Biru",   rarity: "common",    minKg: 0.3, maxKg: 1.2,  coinsPerKg: 26,  fight: 0.5,  color: "#4f9fd8", belly: "#d9f2ff", fin: "#245d8f", shape: "round",  spots: [1, 0.7, 0.8], zone: [0.7, 1, 0.6] },
  { id: "kakap",   name: "Kakap Merah",    rarity: "uncommon",  minKg: 0.8, maxKg: 3.4,  coinsPerKg: 44,  fight: 0.85, color: "#e2574c", belly: "#ffd9c9", fin: "#8f2b23", shape: "round",  spots: [0.8, 1, 0.7], zone: [0.4, 1, 1] },
  { id: "kerapu",  name: "Kerapu Karang",  rarity: "uncommon",  minKg: 1.0, maxKg: 4.5,  coinsPerKg: 52,  fight: 1.05, color: "#8a6b46", belly: "#e8d7b8", fin: "#54402a", shape: "heavy",  spots: [0.25, 1, 0.35], zone: [0.2, 0.8, 1] },
  { id: "tenggiri",name: "Tenggiri Perak", rarity: "rare",      minKg: 1.5, maxKg: 6.0,  coinsPerKg: 78,  fight: 1.35, color: "#cfd8e6", belly: "#ffffff", fin: "#5d7ea6", shape: "long",   spots: [0.5, 0.6, 1], zone: [0.1, 0.7, 1] },
  { id: "tuna",    name: "Tuna Sirip Kuning", rarity: "rare",   minKg: 3.0, maxKg: 11.0, coinsPerKg: 96,  fight: 1.7,  color: "#2e6fb7", belly: "#ffe9a8", fin: "#f2c230", shape: "long",   spots: [0.15, 0.4, 1], zone: [0, 0.4, 1] },
  { id: "pari",    name: "Pari Bulan",     rarity: "epic",      minKg: 2.5, maxKg: 9.0,  coinsPerKg: 130, fight: 1.55, color: "#7d7fc4", belly: "#e6e6ff", fin: "#484a8f", shape: "flat",   spots: [0.6, 0.8, 0.6], zone: [0.3, 1, 0.8] },
  { id: "arwana",  name: "Arwana Emas",    rarity: "legendary", minKg: 1.2, maxKg: 4.0,  coinsPerKg: 340, fight: 2.0,  color: "#f5b921", belly: "#fff3c4", fin: "#c47b12", shape: "long",   spots: [0.35, 0.35, 0.7], zone: [0, 0.5, 1] },
];

export const RARITY_STYLE = {
  common:    { label: "COMMON",    color: "#bfe3ff", weight: 46 },
  uncommon:  { label: "UNCOMMON",  color: "#7ee2a0", weight: 30 },
  rare:      { label: "RARE",      color: "#6fc3ff", weight: 15 },
  epic:      { label: "EPIC",      color: "#c99aff", weight: 6.5 },
  legendary: { label: "LEGENDARY", color: "#ffd94d", weight: 2.5 },
};

export const SPOTS = [
  { key: "1", name: "Dermaga Kayu",  short: "PIER",  blurb: "Calm water, small fish, fast bites", depth: 0.45, biteSpeed: 1.25, castBonus: 0 },
  { key: "2", name: "Batu Karang",   short: "ROCKS", blurb: "Reef fish hide deep, surges hit harder", depth: 0.8, biteSpeed: 0.9, castBonus: 40 },
  { key: "3", name: "Perahu Nelayan", short: "BOAT", blurb: "Open sea: far casts, tuna country", depth: 1, biteSpeed: 0.75, castBonus: 90 },
];

export const GEAR_TRACKS = [
  { id: "rod",  name: "Rod — Joran",   key: "R", levels: ["Bamboo", "Fiberglass", "Carbon", "Carbon Pro"], costs: [0, 60, 160, 380],
    effect: (lvl) => `cast +${lvl * 12}% · reel +${lvl * 18}%` },
  { id: "line", name: "Line — Senar",  key: "L", levels: ["Nylon", "Braided", "Fluoro", "Titan Braid"], costs: [0, 50, 140, 320],
    effect: (lvl) => `tension cap ${100 + lvl * 22}` },
  { id: "lure", name: "Lure — Umpan",  key: "U", levels: ["Worm", "Shrimp", "Glow Jig", "Golden Spoon"], costs: [0, 55, 150, 350],
    effect: (lvl) => `bites +${lvl * 20}% · rarity +${lvl * 35}%` },
];

// Deterministic RNG so screenshot scenes and tests are repeatable.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Zone 0 = near the pier, 1 = mid water, 2 = far cast. Far + good lure = rarer fish.
export function pickSpecies(rng, spotIndex, zone, lureLevel, duskFactor) {
  let total = 0;
  const weights = SPECIES.map((sp) => {
    const rarityBoost = sp.rarity === "common" ? 1 : 1 + lureLevel * 0.35 + duskFactor * 0.45;
    const w = RARITY_STYLE[sp.rarity].weight * sp.spots[spotIndex] * sp.zone[zone] * rarityBoost;
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

export function rollCatch(rng, species) {
  const t = Math.pow(rng(), 1.6); // most fish are modest, a few are trophies
  const kg = species.minKg + (species.maxKg - species.minKg) * t;
  const coins = Math.max(2, Math.round(kg * species.coinsPerKg));
  return { species, kg: Math.round(kg * 10) / 10, coins, trophy: t > 0.86 };
}

export function zoneForDistance(distancePx) {
  if (distancePx < 330) return 0;
  if (distancePx < 560) return 1;
  return 2;
}

export const ZONE_NAMES = ["NEAR SHALLOWS", "MID WATER", "FAR DEEP"];
