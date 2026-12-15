// Links from wiki pages to odds and loot tables we don't keep ourselves.
// Little Buddy Bot is a fan site. We only link: no data is copied. On a new set: check every link.
const at = (page) => `https://www.littlebuddybot.com/en/${page}/`;

export const REFERENCE = {
  // Comp pages whose name matches.
  traits: [
    { match: /true damage/i, label: 'True Damage: what each Bling level pays', url: at('true-damage') },
    { match: /hyperpop/i, label: 'Hyperpop: loot table', url: at('hyperpop') },
    { match: /prismatic tour/i, label: 'Prismatic traits of the set', url: at('prismatic-traits') },
    { match: /miss fortune/i, label: '8-Bit: loot table', url: at('eight-bit') },
    { match: /twisted fate/i, label: 'Twisted Fate: what his cards pay', url: at('twisted-fate') },
  ],
  // Augment pages, by name in lower case without punctuation.
  augments: Object.fromEntries(Object.entries({
    'cheat code': 'cheat-code',
    'cheat code ii': 'cheat-code',
    'cheat code iii': 'cheat-code',
    'reunion show': 'reunion-show',
    'reunion show ii': 'reunion-show',
    'champion airdrop': 'champion-airdrop',
    'unearthed treasure': 'unearthed-treasure',
    'booster box': 'booster-box',
    'star of the show': 'star-of-the-show',
    'trait ladder': 'trait-ladder',
    'booster pack': 'booster-pack',
    'we stick together': 'we-stick-together',
    'expedition': 'expedition',
    'frontline foundation': 'frontline-foundation',
    'backline blueprint': 'backline-blueprint',
    'warpath': 'warpath',
    'slightly magic roll': 'slightly-magic-roll',
    'magic roll': 'magic-roll',
    'expected unexpectedness': 'expected-unexpectedness',
    'missed connections': 'missed-connections',
    'call to chaos': 'call-to-chaos',
    'the golden egg': 'golden-egg',
    'slice of life': 'slice-of-life',
  }).map(([name, page]) => [name, at(page)])),
  // Wiki front page.
  general: [
    ['Shop odds', 'shop-odds'], ['Augment odds', 'augment-odds'], ['Encounter odds', 'encounter-odds'],
    ['Loot orbs', 'loot-orbs'], ['Player damage', 'player-damage'], ['Emblem recipes', 'emblem-recipes'],
    ['True Damage loot', 'true-damage'], ['Hyperpop loot', 'hyperpop'], ['Collab loot', 'collab'],
    ['8-Bit loot', 'eight-bit'], ['Twisted Fate loot', 'twisted-fate'], ['Patch schedule (unofficial)', 'patch-schedule'],
  ].map(([label, page]) => ({ label, url: at(page) })),
};
