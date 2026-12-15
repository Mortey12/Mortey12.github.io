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

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Score and LP -> "Diamond II", or "Master · 540 LP" from Master up, where the tier alone says little. */
function averageLabel(score, lp) {
  return score >= 28 && lp != null ? `${scoreName(score)} · ${Math.round(lp)} LP` : scoreName(score);
}

/**
 * Average of the ranked boards, e.g. "Master · 540 LP" or "Diamond II"; null when no ranks were stored.
 * Master, Grandmaster and Challenger share one LP ladder; anyone below Master counts as 0 LP on it.
 */
export function lobbyAverage(participants) {
  const ranked = (participants ?? []).map((p) => p.rank).filter((r) => rankScore(r) != null);
  if (!ranked.length) return null;
  const score = mean(ranked.map(rankScore));
  const lp = mean(ranked.map((r) => (rankScore(r) >= 28 ? r.lp ?? 0 : 0)));
  return { label: averageLabel(score, lp), score, lp, ranked: ranked.length };
}

/** Average lobby over several games ([{ score, lp }]), or null. Games without stored ranks are skipped. */
export function averageOfLobbies(lobbies) {
  const known = lobbies.filter((l) => l?.score != null);
  return known.length ? averageLabel(mean(known.map((l) => l.score)), mean(known.map((l) => l.lp ?? 0))) : null;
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
