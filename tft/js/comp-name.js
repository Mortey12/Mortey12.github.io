// Names a comp from its final board, the way the comp sites do: trait + carry ("Trickshot Vayne").
// KEEP web/tft/js/comp-name.js AND functions/lib/comp-name.js IDENTICAL (a test checks it).
// Set 19 data. On a new set: replace TRAIT_NAMES, UNIT_TRAITS, UNIT_NAMES and COMP_AUGMENTS.

// Riot id (without "DA_" and the set number) -> name in the game. Ids often differ from the name.
const TRAIT_NAMES = {
  Akali_TrueDamage_UniqueTrait: 'Freestyle', Alistar_UniqueTrait: 'Country', Amumu_UniqueTrait: 'Emo',
  Arcanist: 'Arcanist', BaronNashor_UniqueTrait: 'One Monster Band', Bodyguard: 'Bodyguard',
  Choreographer: 'Choreographer', Collab: 'Collab', DemonVision: 'Rock', DrMundo_UniqueTrait: 'Record Mogul',
  EDM: 'EDM', Encore: 'Encore', Frontman: 'Frontman', Garen_UniqueTrait: 'Synthwave', GlitterBomb: 'Hyperpop',
  Gwen_UniqueTrait: 'Melodic Heart', Heartsteel: 'Heartsteel', Heavenscale: 'Gu Feng', Hitmaker: 'Hitmaker',
  Illbeats: 'Illbeats', IonicSpark: 'Ionic Spark', Janna_UniqueTrait: 'Windblessed', Jazz: 'Jazz',
  Juggernaut: 'Juggernaut', KDA: 'K/DA', Malzahar_UniqueTrait: 'Composer', Manager: 'Manager',
  MissFortune_UniqueTrait: '8-Bit', Mosher: 'Slayer', MysticInstrument: 'Mystical Instrument',
  Nidalee_UniqueTrait: 'Mariachi', Nunu_UniqueTrait: 'Disco', OceanSong: 'Beach Pop', Pentakill: 'Pentakill',
  Prodigy: 'Prodigy', Rakan_UniqueTrait: 'Boy Band', Rell_UniqueTrait: 'Beat Master', Renegade: 'Renegade',
  RnB: 'R&B', Seraphine_IndieTrait: 'Indie', Seraphine_RisingStarTrait: 'Rising Star',
  Seraphine_SuperstarTrait: 'Superstar', Sona_UniqueTrait: 'Producer', Swiftstriker: 'Swiftstriker',
  Teemo_UniqueTrait: 'Hype Man', Trickshot: 'Trickshot', TrueDamage: 'True Damage',
  TwistedFate_UniqueTrait: 'Tango', Virtuosos: 'Classical', Zeri_UniqueTrait: 'Goth',
};

// Only names the cleaned-up id gets wrong.
const UNIT_NAMES = {
  Akali_TrueDamage: 'Akali', AkaliKDA: 'Akali', DrMundo: 'Dr. Mundo', Kaisa: "Kai'Sa", KSante: "K'Sante",
  Nunu: 'Nunu & Willump', Seraphine_Indie: 'Seraphine', Seraphine_RisingStar: 'Seraphine', Seraphine_Superstar: 'Seraphine',
};

// Champion -> the traits that can name a comp.
const UNIT_TRAITS = {
  Ahri: 'KDA Choreographer', Akali_TrueDamage: 'TrueDamage', AkaliKDA: 'KDA', Alune: 'Heartsteel Prodigy',
  Annie: 'IonicSpark Arcanist Juggernaut', Aphelios: 'Heartsteel', Ashe: 'OceanSong Swiftstriker',
  Aurora: 'IonicSpark Renegade', Bard: 'Jazz Swiftstriker', Braum: 'Illbeats Juggernaut',
  Briar: 'IonicSpark Mosher', Camille: 'DemonVision Mosher', Draven: 'Illbeats Trickshot',
  Ekko: 'TrueDamage Juggernaut Prodigy', Elise: 'IonicSpark Frontman', Evelynn: 'KDA Renegade',
  Ezreal: 'Heartsteel Encore', Galio: 'Jazz Frontman', Garen: 'Choreographer', Gnar: 'Pentakill Trickshot',
  Gragas: 'KDA Juggernaut', Graves: 'OceanSong Renegade', Gwen: 'IonicSpark', Illaoi: 'Illbeats Frontman',
  Janna: 'Heavenscale Prodigy', Jax: 'Bodyguard Swiftstriker', Jhin: 'Virtuosos Encore',
  Jinx: 'IonicSpark Hitmaker', Kaisa: 'KDA Trickshot', Karthus: 'Pentakill Arcanist',
  Katarina: 'Virtuosos Mosher', Kayle: 'Pentakill Swiftstriker', Kayn: 'Heartsteel Mosher',
  Kennen: 'TrueDamage Bodyguard', Kobuko: 'GlitterBomb Frontman', KSante: 'Heartsteel Bodyguard',
  LeeSin: 'Heavenscale', Leona: 'KDA Bodyguard', Lillia: 'KDA Bodyguard', Locke: 'DemonVision Swiftstriker',
  Lucian: 'Jazz Hitmaker Encore', Lulu: 'GlitterBomb Choreographer', Lux: 'IonicSpark Prodigy',
  Malzahar: 'Prodigy', Mel: 'Arcanist', MissFortune: 'Hitmaker', Mordekaiser: 'Pentakill',
  Nasus: 'Virtuosos Bodyguard', Neeko: 'KDA Encore Prodigy', Nidalee: 'Choreographer', Nunu: 'Frontman',
  Olaf: 'Pentakill DemonVision Juggernaut', Pyke: 'DemonVision Renegade', Qiyana: 'TrueDamage Renegade',
  RenataGlasc: 'Virtuosos Choreographer', Renekton: 'OceanSong Frontman',
  Samira: 'Virtuosos Renegade Trickshot', Senna: 'TrueDamage Hitmaker', Sett: 'Heartsteel Frontman',
  Shyvana: 'IonicSpark Frontman', Smeech: 'Jazz', Swain: 'DemonVision Arcanist Frontman',
  Syndra: 'OceanSong Choreographer', Taliyah: 'OceanSong Encore', Taric: 'OceanSong Juggernaut',
  Teemo: 'GlitterBomb', Thresh: 'Virtuosos Frontman', Tibbers: 'IonicSpark Bodyguard',
  Tristana: 'GlitterBomb Hitmaker', TwistedFate: 'Trickshot', Varus: 'DemonVision Encore',
  Vayne: 'DemonVision Trickshot', Vi: 'Juggernaut', Viego: 'Pentakill Choreographer Mosher',
  Vladimir: 'Virtuosos Arcanist', Wukong: 'Heavenscale', Xayah: 'Heavenscale Hitmaker',
  Yasuo: 'TrueDamage Mosher', Yone: 'Heartsteel Mosher', Yorick: 'Pentakill Juggernaut',
  Yunara: 'IonicSpark Swiftstriker', Yuumi: 'Illbeats Encore', Zac: 'OceanSong Juggernaut',
  Zeri: 'Swiftstriker', Ziggs: 'GlitterBomb Arcanist Swiftstriker', Zoe: 'OceanSong Arcanist',
};

// Traits that never name a comp: one- and two-unit traits, and Manager/Collab, which are add-ons.
const NOT_A_COMP = /Trait$|^(EDM|RnB|Manager|Collab)$/;

// Items that don't make their holder the carry.
const NOT_CARRY_ITEM = new RegExp([
  'Gargoyle', 'SpiritVisage', 'ProtectorsVow', 'Warmogs', 'Crownguard', 'SteadfastHeart', 'Sunfire', 'Evenshroud',
  'DragonsClaw', 'BrambleVest', 'IonicSpark', 'Randuins', 'AegisOf', 'Indomitable', 'ZekesHerald', 'Chalice',
  'ZZRot', 'Component', 'Emblem', 'Tacticians',
].join('|'), 'i');

/** "DA_Vayne19", "DA_19_Ahri", "TFT19_Vayne" -> "Vayne", "Ahri", "Vayne" */
const base = (id) => String(id ?? '').replace(/^(DA_(\d+_)?|TFT\d*_)/i, '').replace(/([A-Za-z])\d+(?=_|$)/, '$1');
const traitName = (id, name) => TRAIT_NAMES[base(id)] ?? name(id);
const unitName = (id, name) => UNIT_NAMES[base(id)] ?? name(id);
const norm = (s) => String(s ?? '').toLowerCase().replace(/k\/da/g, 'kda').replace(/[^a-z0-9]+/g, ' ').trim();
const same = (x) => x;

/** Damage items held. Thief's Gloves counts as one: its other two items are random. */
function carryItems(u) {
  const items = u.items ?? [];
  if (items.some((i) => /ThiefsGloves/i.test(i))) return 1;
  return items.filter((i) => !NOT_CARRY_ITEM.test(i)).length;
}

/** Main carry: most damage items, then higher star, then higher cost. */
export function carryUnit(board) {
  return [...(board?.units ?? [])].sort((a, b) => carryItems(b) - carryItems(a)
    || (b.star ?? 0) - (a.star ?? 0)
    || (b.rarity ?? 0) - (a.rarity ?? 0)
    || (b.items?.length ?? 0) - (a.items?.length ?? 0))[0];
}

/** The trait that names the comp: a gold+ trait, else the carry's own best trait, else the biggest. */
function mainTrait(board, carry) {
  const own = new Set((UNIT_TRAITS[base(carry?.id)] ?? '').split(' '));
  const isOwn = (t) => own.has(base(t.id));
  const traits = (board?.traits ?? []).filter((t) => !NOT_A_COMP.test(base(t.id)));
  const size = (t) => (base(t.id) === 'KDA' ? t.units / 2 : t.units); // K/DA counts star levels, not units
  const best = (list) => [...list].sort((a, b) => b.style - a.style || isOwn(b) - isOwn(a) || size(b) - size(a)
    || base(a.id).localeCompare(base(b.id)))[0];
  return best(traits.filter((t) => t.style >= 4)) ?? best(traits.filter(isOwn)) ?? best(traits);
}

/** "Trickshot Vayne". `name` turns other ids into text. */
export function guessComp(board, name = same) {
  const carry = carryUnit(board);
  const trait = mainTrait(board, carry);
  return [trait && traitName(trait.id, name), carry && unitName(carry.id, name)].filter(Boolean).join(' ') || 'Unknown comp';
}

/** The names the form suggested before Dec 15, 2026. A log that kept one is not a name the player chose. */
function oldGuesses(board, name) {
  const trait = [...(board?.traits ?? [])].sort((a, b) => b.style - a.style || b.units - a.units)[0];
  const carry = [...(board?.units ?? [])].sort((a, b) => (b.items?.length ?? 0) - (a.items?.length ?? 0) || (b.star ?? 0) - (a.star ?? 0))[0];
  const join = (t, u) => norm([trait && t(trait.id, name), carry && u(carry.id, name)].filter(Boolean).join(' '));
  const raw = (id) => name(id);
  return [join(traitName, unitName), join(raw, raw)];
}

/** What to call this game: the player's own name for it, else the guess. */
export function compName(board, log, name = same) {
  const own = log?.comp && !oldGuesses(board, name).includes(norm(log.comp)) ? log.comp : null;
  return own || guessComp(board, name);
}

// ---------- augments that make it a different comp ----------
// `unit`: a hero augment, which gives that champion a new role. Others buff a way of playing.
export const COMP_AUGMENTS = [
  { name: 'Double Trouble', copies: true }, // buffs a champion you field exactly 2 of
  { name: 'Small Squad' }, // 3 or fewer Heartsteel
  { name: 'Big Solo' }, // stronger Heartsteel Biases
  { name: 'Axe Crescendo', unit: 'Olaf' },
  { name: 'Bite Marks', unit: 'Elise' },
  { name: "Dancin' n' Prancin'", unit: 'Lillia' },
  { name: "He's Electric", unit: 'Kennen' },
  { name: 'Lifeguard on Duty', unit: 'Renekton' },
  { name: 'Punch Line', unit: 'Sett' },
  { name: "Tibbers! I Can't See the Stage", short: 'Tibbers', unit: 'Annie' },
  ...['Heartsteel', 'Ionic Spark', 'K/DA', 'Pentakill', 'True Damage'].map((t) => ({ name: `${t} Prismatic Tour`, whole: true })),
];

const mentions = (comp, a) => ` ${norm(comp)} `.includes(` ${norm(a.short ?? a.name)} `)
  || Boolean(a.unit && ` ${norm(comp)} `.includes(` ${norm(a.unit)} hero `));

/** True when the comp is already named after one of these augments. */
export const namedAfterAugment = (comp) => COMP_AUGMENTS.some((a) => mentions(comp, a));

/** -> { augment, comp } when an augment in the log calls for another comp name, else null. */
export function suggestCompName(board, comp, augments, name = same) {
  for (const typed of augments ?? []) {
    const a = COMP_AUGMENTS.find((x) => norm(x.name) === norm(String(typed ?? '').replace(/\++$/, '')));
    if (!a || mentions(comp, a)) continue;
    const units = board?.units ?? [];
    if (a.unit && !units.some((u) => base(u.id) === a.unit)) continue; // sold the hero: another comp
    let who = a.unit;
    if (!who && !a.whole) {
      const pairs = a.copies ? units.filter((u) => units.filter((x) => x.id === u.id).length === 2) : [];
      const carry = carryUnit(pairs.length ? { units: pairs } : board);
      who = carry && unitName(carry.id, name);
    }
    return { augment: a.name, comp: [a.short ?? a.name, who].filter(Boolean).join(' ') };
  }
  return null;
}
