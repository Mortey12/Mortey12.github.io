// Lobby ranks (stored per anonymous board at import, only for fresh games).

const ORDER = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'EMERALD', 'DIAMOND', 'MASTER', 'GRANDMASTER', 'CHALLENGER'];
const DIVISIONS = { IV: 0, III: 1, II: 2, I: 3 };
const NAMES = ['Iron', 'Bronze', 'Silver', 'Gold', 'Platinum', 'Emerald', 'Diamond', 'Master', 'Grandmaster', 'Challenger'];

/** Rank -> number (Iron IV = 0 ... Diamond I = 27, Master 28, GM 29, Challenger 30). Null if unranked/unknown. */
export function rankScore(rank) {
  const i = ORDER.indexOf(rank?.tier);
  if (i < 0) return null;
  if (i >= 7) return 28 + (i - 7);
  return i * 4 + (DIVISIONS[rank.division] ?? 0);
}

function scoreName(score) {
  if (score >= 28) return NAMES[7 + Math.min(2, Math.round(score - 28))];
  const tier = Math.floor(score / 4);
  const div = ['IV', 'III', 'II', 'I'][Math.round(score - tier * 4)] ?? 'I';
  return `${NAMES[tier]} ${div}`;
}

/** Average of the ranked boards, e.g. "Master" or "Diamond II"; null when no ranks were stored. */
export function lobbyAverage(participants) {
  const scores = (participants ?? []).map((p) => rankScore(p.rank)).filter((s) => s != null);
  if (!scores.length) return null;
  return { label: scoreName(scores.reduce((a, b) => a + b, 0) / scores.length), ranked: scores.length };
}

/** "GM 812 LP", "D II 40 LP", "Unranked", or "?" when no rank was stored. */
export function rankLabel(rank) {
  if (!rank) return '?';
  if (rank.tier === 'UNRANKED') return 'Unranked';
  return rank.lp != null ? `${rank.short} ${rank.lp} LP` : rank.short;
}

/** Boards by placement with their rank label, e.g. [{ placement: 1, label: 'GM 812 LP', me: false }, ...]. */
export function lobbyByPlacement(participants, myBoard) {
  return [...(participants ?? [])]
    .sort((a, b) => a.placement - b.placement)
    .map((p) => ({ placement: p.placement, label: rankLabel(p.rank), me: p === myBoard }));
}
