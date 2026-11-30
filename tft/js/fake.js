// Fake match data for demo mode (?demo) and the local emulator.
// Shapes match what functions/lib/riot.js parseMatch() stores.

const UNITS = [
  'TFT19_Ahri', 'TFT19_Akali', 'TFT19_Evelynn', 'TFT19_Kaisa', 'TFT19_Ekko', 'TFT19_Yone',
  'TFT19_Sett', 'TFT19_Lucian', 'TFT19_Senna', 'TFT19_Jinx', 'TFT19_Garen', 'TFT19_Lulu',
  'TFT19_Seraphine', 'TFT19_Sona', 'TFT19_Yasuo', 'TFT19_Alune', 'TFT19_Karthus', 'TFT19_Viego',
];
const ITEMS = [
  'TFT_Item_GuinsoosRageblade', 'TFT_Item_InfinityEdge', 'TFT_Item_JeweledGauntlet',
  'TFT_Item_WarmogsArmor', 'TFT_Item_GargoyleStoneplate', 'TFT_Item_Bloodthirster',
  'TFT_Item_SpearOfShojin', 'TFT_Item_BlueBuff', 'TFT_Item_TitansResolve',
];
const TRAITS = ['TFT19_KDA', 'TFT19_TrueDamage', 'TFT19_Heartsteel', 'TFT19_Pentakill', 'TFT19_Sentinel'];

// Small deterministic PRNG so the demo looks the same on every load.
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function board(r) {
  const n = 7 + Math.floor(r() * 3);
  const units = [];
  for (let i = 0; i < n; i++) {
    const id = UNITS[Math.floor(r() * UNITS.length)];
    const items = i < 2 ? [0, 1, 2].map(() => ITEMS[Math.floor(r() * ITEMS.length)]) : [];
    units.push({ id, star: 1 + Math.floor(r() * 2.4), rarity: Math.floor(r() * 5), items });
  }
  const traits = [0, 1, 2].map(() => ({
    id: TRAITS[Math.floor(r() * TRAITS.length)],
    units: 2 + Math.floor(r() * 4),
    style: 1 + Math.floor(r() * 3),
    tier: 1 + Math.floor(r() * 2),
  }));
  return { units, traits };
}

// Master+ lobbies, like ours.
function fakeRank(r) {
  const x = r();
  if (x < 0.5) return { tier: 'MASTER', division: null, lp: Math.floor(r() * 450), short: 'M' };
  if (x < 0.85) return { tier: 'GRANDMASTER', division: null, lp: 450 + Math.floor(r() * 450), short: 'GM' };
  return { tier: 'CHALLENGER', division: null, lp: 900 + Math.floor(r() * 700), short: 'C' };
}

export function fakeMatches(myPuuid, count = 8, seed = 19) {
  const r = rng(seed);
  const now = Date.now();
  const out = [];
  for (let g = 0; g < count; g++) {
    const placements = [1, 2, 3, 4, 5, 6, 7, 8].sort(() => r() - 0.5);
    const participants = placements.map((placement, i) => ({
      puuid: i === 0 ? myPuuid : null, // non-members are stored anonymously
      riotName: i === 0 ? 'You#DEV' : null,
      placement,
      level: 7 + Math.floor(r() * 3),
      goldLeft: Math.floor(r() * 30),
      lastRound: 20 + Math.floor(r() * 20),
      damageToPlayers: Math.floor(r() * 150),
      // Ranks are only looked up for games under 6 h old at import.
      rank: g * 45 < 360 ? fakeRank(r) : null,
      ...board(r),
    }));
    out.push({
      matchId: `EUW1_DEMO${1000 + g}`,
      gameDatetime: now - g * 45 * 60 * 1000,
      gameLength: 1900 + Math.floor(r() * 500),
      queueId: 1100,
      gameType: 'standard',
      setNumber: 19,
      gameVersion: 'Version 16.24.1 (demo)',
      clientPatch: '16.24',
      participants,
    });
  }
  return out;
}
