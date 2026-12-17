// A log written before Riot has sent the game. It waits as a draft (Firestore `drafts`, one per
// player) and goes onto the right game when that is imported.

/** Stands in for the match id while the game is not here yet. */
export const PENDING = 'pending';

const toMs = (t) => (typeof t?.toMillis === 'function' ? t.toMillis() : Number(t ?? 0));

/**
 * The game a draft belongs to, or null. `games` = [{ match, board }] without a log.
 * It ended after the newest game we knew of (`after`), started before the draft was written,
 * and has the place the player gave. Several fit: the last one, so the one just played.
 */
export function gameForDraft(draft, games) {
  const written = toMs(draft.log.createdAt);
  return games
    .filter(({ match, board }) => match.gameDatetime > draft.after
      && match.gameDatetime - (match.gameLength ?? 0) * 1000 < written
      && board.placement === draft.log.placement)
    .sort((a, b) => b.match.gameDatetime - a.match.gameDatetime)[0] ?? null;
}

/** The log for another game: its id and place, and names that came from the old board guessed again. */
export function logForGame(log, { match, board }, guess, oldGuess = null) {
  const out = { ...log, matchId: match.matchId, placement: board.placement };
  const fits = (name) => name && name !== oldGuess;
  if (!fits(out.comp)) out.comp = guess;
  if (out.lateGame === 'pivot' ? !fits(out.endComp) : out.endComp === oldGuess && oldGuess) out.endComp = guess;
  return out;
}
