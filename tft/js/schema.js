// Post-game log options. KEEP IN SYNC with firestore.rules (validLog()).

export const CONTESTED = [
  { id: 'none', label: 'Uncontested' },
  { id: 'one', label: '1 other' },
  { id: 'twoPlus', label: '2+ others' },
];

export const ECON = [
  { id: 'reroll5', label: 'Reroll at 5' },
  { id: 'reroll6', label: 'Reroll at 6' },
  { id: 'reroll7', label: 'Reroll at 7' },
  { id: 'fast8', label: 'Fast 8' },
  { id: 'fast9', label: 'Fast 9' },
  { id: 'winStreak', label: 'Win-streak' },
  { id: 'loseStreak', label: 'Lose-streak' },
];

export const ITEMS_GOT = [
  { id: 'yes', label: 'Yes' },
  { id: 'partly', label: 'Partly' },
  { id: 'no', label: 'No' },
];

export const DECIDERS = [
  { id: 'perfectItems', label: 'Perfect items' },
  { id: 'strongAugment', label: 'Strong augment' },
  { id: 'hitUnlock', label: 'Hit key Unlock' },
  { id: 'highRoll', label: 'High-rolled' },
  { id: 'goodPositioning', label: 'Positioning won fights' },
  { id: 'rolledTooLate', label: 'Rolled down too late' },
  { id: 'didntHit', label: "Didn't hit 3★ / 5-cost" },
  { id: 'contested', label: 'Got contested' },
  { id: 'badItems', label: 'Wrong items' },
  { id: 'weakAugment', label: 'Weak augments' },
  { id: 'lostToComp', label: 'Lost to a specific comp' },
];

export const LIMITS = { comp: 60, augment: 60, augments: 3, opener: 200, note: 500 };

// Riot policy: no win rates for Legends or Legend augments. If the set has them, list
// their augment names here; the wiki then shows picks only, no placements.
export const LEGEND_AUGMENTS = [];

// The set the wiki, export and bot look at. Older games stay stored but are left out.
// On a new set: change this, CURRENT_SET in functions/lib/stats.js, the names in comp-name.js (both copies), the patches in patches.js and the header in index.html.
export const CURRENT_SET = 19;
