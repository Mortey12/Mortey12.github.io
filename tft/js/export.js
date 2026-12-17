// Builds the analysis export: one row per (member, game) with board, our log and
// lobby contest, plus saved meta snapshots. Pure function: no Firebase, no DOM,
// so it runs in the browser and in node tests.
//
// Players are aliased (P1, P2, ...) so findings compare situations, never people.

import { lobbyAverage, rankLabel } from './ranks.js?v=202612171632';
import { econAndStreak } from './schema.js?v=202612171632';
import { carryUnit } from './comp-name.js?v=202612171632';
import { patchFor, PATCHES } from './patches.js?v=202612171632';

export const EXPORT_VERSION = 1;

/** Up to 4 "core" units: item holders first, then most expensive. */
export function coreUnits(board) {
  return [...(board?.units ?? [])]
    .sort((a, b) => (b.items?.length ?? 0) - (a.items?.length ?? 0) || (b.rarity ?? 0) - (a.rarity ?? 0))
    .slice(0, 4)
    .map((u) => u.id);
}

/** How many other boards in the lobby run at least 2 of this board's core units. */
export function lobbyContest(match, board) {
  const core = new Set(coreUnits(board));
  let othersSharingCore = 0;
  for (const p of match.participants ?? []) {
    if (p === board) continue;
    const ids = new Set((p.units ?? []).map((u) => u.id));
    const shared = [...core].filter((id) => ids.has(id)).length;
    if (shared >= 2) othersSharingCore++;
  }
  return { othersSharingCore, coreUnits: [...core] };
}

/**
 * A board won by luck rather than the comp: any 3-star 4- or 5-cost.
 * Riot rarity: 0 = 1-cost, 1 = 2-cost, 2 = 3-cost, 4 = 4-cost, 6 = 5-cost.
 * KEEP IN SYNC with functions/lib/stats.js
 */
export function isHighRoll(board) {
  return (board?.units ?? []).some((u) => (u.star ?? 0) >= 3 && (u.rarity ?? 0) >= 4);
}

const iso = (ms) => (ms ? new Date(ms).toISOString() : null);
const tsToMs = (t) => (typeof t?.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : null);

/**
 * @param {object} input
 * @param {Array} input.players   player docs ({ uid, riot: { puuid }, createdAt? })
 * @param {Array} input.matches   match docs (as stored)
 * @param {Array} input.logs      log docs ({ uid, matchId, ... })
 * @param {Array} [input.metaSnapshots]
 * @param {number|null} [input.sinceMs]
 * @param {number|null} [input.setNumber]  only games from this set
 * @param {boolean} [input.showNames]  members' Discord names instead of P1..Pn (the members-only wiki)
 * @param {Array} [input.patches]  patches and B patches ({ name, set, from })
 * @param {(id: string) => string} [input.name]  id -> display name
 * @param {(board: object) => string} [input.guessComp]
 * @param {(board: object, log: object|null) => string} [input.compName]  the player's own name, else the guess
 */
export function buildExport({ players, matches, logs, metaSnapshots = [], sinceMs = null, setNumber = null, patches = PATCHES, showNames = false, name = (x) => x, guessComp = () => null, compName = (board, log) => log?.comp || guessComp(board) }) {
  // Stable aliases: order by first-seen, then uid.
  const ordered = [...players].sort(
    (a, b) => (tsToMs(a.createdAt) ?? 0) - (tsToMs(b.createdAt) ?? 0) || String(a.uid).localeCompare(String(b.uid)),
  );
  const taken = new Set();
  const aliasByUid = new Map(ordered.map((p, i) => {
    let label = (showNames && p.displayName) || `P${i + 1}`;
    if (taken.has(label)) label += ` (P${i + 1})`; // two members with the same name stay apart
    taken.add(label);
    return [p.uid, label];
  }));
  const uidByPuuid = new Map(ordered.filter((p) => p.riot?.puuid).map((p) => [p.riot.puuid, p.uid]));
  const logByKey = new Map(logs.map((l) => [`${l.matchId}_${l.uid}`, l]));

  const games = [];
  for (const match of matches) {
    if (sinceMs && (match.gameDatetime ?? 0) < sinceMs) continue;
    if (setNumber && match.setNumber !== setNumber) continue;
    const membersHere = (match.participants ?? []).filter((p) => p.puuid && uidByPuuid.has(p.puuid));
    for (const board of membersHere) {
      const uid = uidByPuuid.get(board.puuid);
      const log = logByKey.get(`${match.matchId}_${uid}`) ?? null;
      const contest = lobbyContest(match, board);
      const lobbyRank = lobbyAverage(match.participants);
      games.push({
        player: aliasByUid.get(uid),
        matchId: match.matchId,
        date: iso(match.gameDatetime),
        setNumber: match.setNumber ?? null,
        patch: patchFor(match.setNumber, match.gameDatetime ?? 0, patches, match.matchId),
        server: String(match.matchId ?? '').split('_')[0].replace(/\d+$/, '') || null, // EUW, NA
        clientPatch: match.clientPatch ?? null,
        queueId: match.queueId ?? null,
        ranked: match.queueId === 1100,
        placement: board.placement,
        top4: board.placement <= 4,
        level: board.level ?? null,
        goldLeft: board.goldLeft ?? null,
        lastRound: board.lastRound ?? null,
        compGuess: guessComp(board),
        comp: compName(board, log),
        carryItems: (carryUnit(board)?.items ?? []).map(name),
        highRoll: isHighRoll(board),
        units: (board.units ?? []).map((u) => ({
          name: name(u.id), id: u.id, star: u.star ?? null, rarity: u.rarity ?? null, items: (u.items ?? []).map(name),
        })),
        traits: (board.traits ?? []).map((t) => ({ name: name(t.id), id: t.id, units: t.units, style: t.style, tier: t.tier })),
        rank: board.rank ? rankLabel(board.rank) : null,
        lobby: {
          averageRank: lobbyRank?.label ?? null,
          average: lobbyRank && { score: lobbyRank.score, lp: lobbyRank.lp },
          ranksByPlacement: [...match.participants]
            .sort((x, y) => x.placement - y.placement)
            .map((p) => (p === board ? 'self' : rankLabel(p.rank))),
          // The other 7 boards (anonymous): what they played and how it went.
          boards: [...match.participants]
            .filter((p) => p !== board)
            .sort((x, y) => x.placement - y.placement)
            .map((p) => ({
              placement: p.placement,
              comp: guessComp(p),
              level: p.level ?? null,
              rank: rankLabel(p.rank),
              highRoll: isHighRoll(p),
              // Who held which items, for the item pages. Units without items are left out.
              holders: (p.units ?? []).filter((u) => u.items?.length).map((u) => ({ name: name(u.id), star: u.star ?? null, items: u.items.map(name) })),
              member: membersHere.includes(p) ? aliasByUid.get(uidByPuuid.get(p.puuid)) : null,
            })),
          othersSharingCore: contest.othersSharingCore,
          coreUnits: contest.coreUnits.map(name),
          otherMembersInLobby: membersHere.filter((p) => p !== board).map((p) => aliasByUid.get(uidByPuuid.get(p.puuid))),
        },
        log: log && {
          feel: log.feel ?? null,
          augments: log.augments ?? [],
          contested: log.contested ?? null,
          ...econAndStreak(log), // econ, streak
          itemsGot: log.itemsGot ?? null,
          slammedEarly: log.slammedEarly ?? null,
          deciders: log.deciders ?? [],
          notWhatIPlayed: log.notWhatIPlayed ?? false,
          lateGame: log.lateGame ?? null,
          endComp: log.endComp || null,
          chased: log.chased || null,
          chasedHit: log.chased ? (board.units ?? []).some((u) => name(u.id) === log.chased && (u.star ?? 0) >= 3) : null,
          opener: log.opener || null,
          note: log.note || null,
        },
      });
    }
  }
  games.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const playerSummary = ordered.map((p) => {
    const alias = aliasByUid.get(p.uid);
    const mine = games.filter((g) => g.player === alias);
    return { alias, games: mine.length, logged: mine.filter((g) => g.log).length };
  });

  return {
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    since: iso(sinceMs),
    about: {
      purpose: 'Group findings: compare what we think (log feel/notes), what happened (placements) and what the meta says (metaSnapshots). Do not rank players.',
      players: showNames ? 'Discord names of our own members.' : 'Aliased P1..Pn, stable within this export. Never name players in findings.',
      placement: '1-8, lower is better. top4 = placement <= 4.',
      'lobby.othersSharingCore': 'Other boards in the lobby running at least 2 of this board\'s core units (item holders first, then most expensive). Objective contest measure.',
      'lobby.ranksByPlacement': 'Rank + LP of each anonymous board, 1st to 8th, looked up when the game was imported (games older than 6 h at import have "?"). "self" = this player.',
      highRoll: 'Board has a 3-star 4- or 5-cost: won by a high roll, not the comp. Treat apart when judging comps.',
      'lobby.boards': 'The other 7 boards: guessed comp, placement, level, rank, highRoll. Opponent data for lobby comp stats.',
      'log.notWhatIPlayed': 'Player says the final board is not what they played (late-game pivot, or went for a 3-star 4/5-cost): trust log.comp over the board.',
      'log.lateGame': 'pivot (log.endComp = what they ended on) | threeStar (log.chased = the 4/5-cost they went for, log.chasedHit = got it to 3 stars).',
      'log.streak': 'Early game: win | lose | mixed. A way to get to the econ path, not a path itself.',
      'log.contested': 'Player-reported contest: none | one | twoPlus.',
      'log.feel': '1 = miserable, 5 = in control.',
      'log.econ': 'reroll5 | reroll6 | reroll7 | fast8 | fast9.',
      'log.itemsGot': 'Got the items they wanted: yes | partly | no.',
      'log.augments': 'Written by the player. No augment data comes from the Riot API.',
      patch: 'TFT patch or B patch (19.1b) by game date (Riot sends no patch number since the new client).',
      clientPatch: 'Game client version, usually null.',
      legendAugments: 'Riot policy: never report win rates for Legends or Legend augments.',
    },
    players: playerSummary,
    games,
    metaSnapshots,
  };
}
