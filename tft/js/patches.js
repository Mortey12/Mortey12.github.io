// Patches and B patches: when each one started, and what changed in our own words.
// Riot's match data has no patch number since the new client, so games go to a patch by date.
//
// This list is the starting point. Admins add or edit patches on the site (Patches tab,
// Firestore `patches`); a saved patch with the same name replaces the one here.
// Start times marked approx are not published by Riot to the hour.

const NOTES_19_1 = 'https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/teamfight-tactics-patch-19-1/';

export const PATCHES = [
  {
    name: '19.1', set: 19, from: '2026-12-01T00:00:00Z', approx: true, url: NOTES_19_1,
    notes: [
      '- Set 19, Prismatic Tour, goes live',
      '- 94 champions, and Unlockables are back',
    ].join('\n'),
  },
  {
    name: '19.1b', set: 19, from: '2026-12-03T08:00:00Z', approx: true, url: NOTES_19_1,
    notes: [
      '**Nerfs**',
      '- Collab: smaller rewards on stages 3 to 5, fewer 3-cost rewards on stages 3 and 4',
      '- Seraphine 3-star damage 1240 to 1160 AP',
      '- Ahri Foxfire 28/42 to 27/40 AP',
      '- Sona: KDA mana regen 30 to 22, total mana 220 to 240',
      '',
      '**Buffs**',
      '- Kayle damage per sword 42/63 to 45/68 AP',
      '- Yone: more strikes on the main target (50% to 60%), small strikes 42/63, main target 200/300',
      '',
      'A bug-fix update (19.1c) followed on December 7, with no planned balance changes.',
    ].join('\n'),
  },
  {
    name: '19.1d', set: 19, from: '2026-12-08T18:00:00Z', approx: true, url: NOTES_19_1,
    notes: [
      '**Traits**',
      '- Illbeats: (3) slightly up, (4) bonuses 65% to 50%',
      '- K/DA 3-star mana reduction 10% to 8%',
      '- Ionic Spark (5) 22% to 25%. Pentakill 15/30/35% to 15/35/40%',
      '',
      '**Nerfs**',
      '- Garen: Synthwave shield 50% to 40%, and it lasts 4s instead of 6s',
      '- Vayne damage reduction 50% to 40%',
      '- Smeech: area damage 315/475 to 225/350, single target 215/325 to 200/300',
      '- Zeri armor penetration 40% to 35%',
      '- Twisted Fate: smaller 4-of-a-kind cashouts',
      '- Lifeguard on Duty AD per second 12% to 9%',
      '- The Collector gold chance 33% to 25%. Prodigy Emblem mana per 1% HP 10 to 15',
      '',
      '**Buffs**',
      '- Illaoi: 3 Fame per cast (was 2), needs 175 (was 185)',
      "- Kai'Sa damage 33/50/80 to 35/53/85 AD",
      '- Wukong heal 375/450 to 400/500 AP',
      '- Aphelios: starts with 50 mana (was 40), chakram damage 8/12 to 9/14 AD',
      '- Yone final strike 200/300 to 235/350, Heartsteel penetration 25% to 30%',
      '- Akali (True Damage), Gwen, Mordekaiser: more damage or durability',
      '- Lee Sin: more health and base damage, smaller 3rd strike multiplier',
      '- Heartsteel Prismatic Tour quest easier',
    ].join('\n'),
  },
  {
    // Live on December 16; the hours are the usual maintenance times, not published by Riot for this patch.
    name: '19.2', set: 19, from: '2026-12-16T03:00:00Z', fromNa: '2026-12-16T11:00:00Z', approx: true,
    url: 'https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/teamfight-tactics-patch-19-2/',
    notes: [
      '**Traits**',
      '- Jazz (4) reworked: Jazz champions gain 50% more',
      '- Arcanist (6): team AP 30% to 35%, Arcanist AP 75% to 80%',
      '- Classical: (4) heal 10% to 8%, (6) damage amp 35% to 38%',
      '- Hitmaker (4) Big Shot AD 40% to 45%. Heartsteel (7) +120% to +140%',
      '- Illbeats: gold chance up to 24% (was 18%), but less gold per kill late',
      '- True Damage B-Side: loss penalty 20% to 10%, Bling per loss 20 to 22',
      '',
      '**Nerfs**',
      '- Ziggs on-hit 37/56/84 to 33/50/75 AP',
      '- Gragas heal 60/66/74/85 to 55/60/65/75 AP',
      '- Seraphine 550/825/1160 to 520/780/1150 AP. Jax EDM laser 50/75/115 to 42/63/100 AP',
      '- Aurora leap range 10 to 4 hexes. Evelynn resist ignore 40% to 35%',
      '- Graves on-hit effectiveness 60% to 40%, Ashe 60% to 45%',
      '- K/DA Akali vulnerability 10% to 8%',
      '- 3-star Garen, Leona, Shyvana, Thresh, Yorick and Zac: smaller heals, shields or health',
      '',
      '**Buffs**',
      "- Lulu's on-hit buff fixed, Riot expects Ashe and Graves with Lulu to be stronger",
      '- Dr. Mundo, Nunu, Twisted Fate damage, Aphelios base AD 60 to 65',
      '- Smeech single target 200/300 to 215/330 AD, bigger shield',
      '- Jinx 43/65 to 45/68 AD, Yuumi, Thresh first heal 320/440 to 340/475 AP',
      "- K'Sante shield +50, Ekko rewind 30% to 35%, Briar 80/120/190 to 83/125/210 AD",
      '- Camille, Renata Glasc, Tristana, Lillia, Neeko. Varus mana 30/70 to 30/65',
      '- 3-star Aphelios, Nidalee, Pyke, Vi and Vladimir hit much harder',
      '',
      '**Items**',
      "- Nashor's Tooth attack speed 10% to 15%, Dragon's Claw 6% to 9% max HP",
      '- Adaptive Helm resists 30 to 35, Steadfast Heart health 250 to 300',
      '- Blighting Jewel magic resist reduction 3 to 2. Rapid Firecannon damage amp 5% to 8%',
      '',
      '**Augments**',
      "- New: Hundred Percent Chance Of Slay (Kai'Sa and Evelynn). Star Power is disabled until 19.3",
      '- Up: Dig on This, Cognitive Overload, Small Squad, Epoch, Management Track+, Randuins Omen',
      '- Down: 1000 Cuts gold 12 to 7, LevelUp! XP 10 to 8, Mad Science, Promised Protection, Pyramid Scheme, Submit to the Pit',
      '- Prismatic Tours: True Damage shows from 40 HP (was 50), Ionic Spark harder but stronger, K/DA loses the Tiny Duplicator but gets 8 rerolls',
      '',
      'Next patch is in the new year.',
    ].join('\n'),
  },
];

/** Built-in patches plus the saved ones (same name: saved wins), oldest first. */
export function mergePatches(saved = [], builtIn = PATCHES) {
  const byName = new Map(builtIn.map((p) => [p.name.toLowerCase(), p]));
  for (const p of saved) byName.set(p.name.toLowerCase(), p);
  return [...byName.values()].sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
}

/**
 * Patch name for a game: the newest patch of its set that had started, else the set's first.
 * Full patches reach NA hours after EUW, so a patch can have its own NA time (`fromNa`).
 */
export function patchFor(setNumber, ms, patches = PATCHES, matchId = '') {
  const na = String(matchId).startsWith('NA1_');
  const start = (p) => Date.parse((na && p.fromNa) || p.from);
  const own = patches.filter((p) => p.set === setNumber).sort((a, b) => start(a) - start(b));
  return (own.filter((p) => start(p) <= ms).pop() ?? own[0])?.name ?? null;
}

/** Reads the admin form. Throws a readable error. `from` is the value of a datetime-local input. */
export function cleanPatch({ name, from, fromNa = '', url = '', notes = '' }) {
  const n = String(name).trim().toLowerCase();
  const m = /^(\d{1,2})\.\d{1,2}[a-z]?$/.exec(n);
  if (!m) throw new Error('Write the patch like 19.2 or 19.2b.');
  const ms = new Date(from).getTime();
  if (!from || Number.isNaN(ms)) throw new Error('Pick when the patch went live on EUW.');
  const naMs = fromNa ? new Date(fromNa).getTime() : null;
  if (Number.isNaN(naMs)) throw new Error('The NA time is not a valid date.');
  const link = String(url).trim();
  if (link && !/^https:\/\/[^\s"'<>]+$/.test(link)) throw new Error('The link must start with https://');
  return { name: n, set: Number(m[1]), from: new Date(ms).toISOString(), ...(naMs ? { fromNa: new Date(naMs).toISOString() } : {}), url: link, notes: String(notes).trim().slice(0, 5000) };
}
