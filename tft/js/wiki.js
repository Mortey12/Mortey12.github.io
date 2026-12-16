// Turns analysis exports (export.js buildExport) into an Obsidian-style wiki:
// one page per comp, item, augment and patch, linked with [[wiki-links]].
// Pure function: returns { path: markdown }. File IO lives in tools/build-wiki.mjs.
//
// Games stay in Firestore; these pages are the summary layer the group reads,
// links and writes its own notes under (see NOTES_MARKER).

import { ECON, STREAK, DECIDERS, CONTESTED, ITEMS_GOT } from './schema.js?v=202612161828';
import { REFERENCE } from './reference.js?v=202612161828';
import { namedAfterAugment } from './comp-name.js?v=202612161828';
import { averageOfLobbies } from './ranks.js?v=202612161828';

export const NOTES_MARKER = '<!-- Our notes: everything below this line is kept when the wiki is rebuilt -->';

export const normName = (s) => String(s ?? '').toLowerCase().replace(/k\/da/g, 'kda').replace(/[^a-z0-9]+/g, ' ').trim();
export const slug = (s) => normName(s).replace(/ /g, '-') || 'unknown';

const label = (list, id) => list.find((x) => x.id === id)?.label ?? id;
const round1 = (n) => Math.round(n * 10) / 10;
const avgOf = (nums) => (nums.length ? round1(nums.reduce((s, n) => s + n, 0) / nums.length) : null);
// Pipes inside table cells (the alias in [[path|name]]) are escaped, as Obsidian needs.
const cell = (v) => (v == null ? '–' : String(v).replace(/\|/g, '\\|'));
const flat = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const ordinal = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

/** Patch sort: "19.1" < "19.1b" < "19.2" < "19.10"; anything else last. */
const patchCmp = (a, b) => {
  const key = (p) => { const m = /^(\d+)\.(\d+)([a-z]?)$/.exec(p); return m && [Number(m[1]), Number(m[2]), m[3]]; };
  const ka = key(a), kb = key(b);
  if (!ka || !kb) return (ka ? 0 : 1) - (kb ? 0 : 1) || a.localeCompare(b);
  return ka[0] - kb[0] || ka[1] - kb[1] || ka[2].localeCompare(kb[2]);
};

function stats(rows) {
  if (!rows.length) return { games: 0, avg: null, top4: 0, firsts: 0 };
  return {
    games: rows.length,
    avg: avgOf(rows.map((r) => r.placement)),
    top4: rows.filter((r) => r.placement <= 4).length,
    firsts: rows.filter((r) => r.placement === 1).length,
  };
}

function counts(values) {
  const m = new Map();
  for (const v of values) if (v != null && v !== '') m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
}

/** Most common spelling in a group, for page titles. */
const display = (names) => counts(names)[0]?.[0] ?? 'Unknown';

/** "Morri ×2, Kim": which of our players, most games first. */
const who = (rows) => counts(rows.map((r) => r.player)).map(([name, n]) => (n > 1 ? `${name} ×${n}` : name)).join(', ') || null;

function groupBy(rows, keyFn) {
  const m = new Map();
  for (const r of rows) for (const k of [keyFn(r)].flat()) {
    if (!k) continue;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return m;
}

/** For old exports without carryItems: the unit holding the most items. */
const carryOf = (units) => [...(units ?? [])].sort((a, b) => (b.items?.length ?? 0) - (a.items?.length ?? 0) || (b.star ?? 0) - (a.star ?? 0))[0];

/**
 * Flattens one or more exports into member rows (our boards) and lobby rows
 * (the anonymous other boards). Duplicate games across overlapping exports
 * are dropped.
 */
export function collectRows(exports, { patchOf = (g) => g.patch ?? g.clientPatch ?? 'unknown' } = {}) {
  const member = [];
  const lobby = [];
  const seenGame = new Set();
  const seenLobby = new Set();
  for (const ex of exports) {
    for (const g of ex.games ?? []) {
      const key = `${g.matchId}_${g.player}`;
      if (seenGame.has(key)) continue;
      seenGame.add(key);
      const patch = String(patchOf(g));
      const log = g.log ?? null;
      const loggedComp = Boolean(log && g.comp && g.comp !== g.compGuess);
      member.push({
        board: key,
        patch,
        date: g.date,
        player: g.player,
        placement: g.placement,
        comp: g.comp || g.compGuess || 'Unknown comp',
        compGuess: g.compGuess || null,
        loggedComp,
        // Same rule as the bot: an unlabelled high roll says more about luck than the comp.
        exclude: Boolean(g.highRoll) && !loggedComp,
        highRoll: Boolean(g.highRoll),
        matchId: g.matchId,
        items: (g.units ?? []).flatMap(givenItems),
        holders: (g.units ?? []).filter((u) => u.items?.length),
        carryItems: g.carryItems ?? carryOf(g.units)?.items ?? [],
        othersSharingCore: g.lobby?.othersSharingCore ?? null,
        lobbyRank: g.lobby?.averageRank ?? null,
        lobbyAvg: g.lobby?.average ?? null,
        log,
      });
      for (const b of g.lobby?.boards ?? []) {
        if (b.member) continue; // a member board is already a member row
        const lk = `${g.matchId}_${b.placement}`;
        if (seenLobby.has(lk)) continue;
        seenLobby.add(lk);
        lobby.push({ board: lk, patch, placement: b.placement, comp: b.comp || 'Unknown comp', exclude: Boolean(b.highRoll), holders: b.holders ?? [] });
      }
    }
  }
  return { member, lobby };
}

/**
 * Comp identity. A logged name ("Ahri reroll") wins over the auto guess
 * ("KDA Ahri"); guesses that members relabelled map onto the logged name, so
 * opponent boards with the same guess land on the same page.
 */
function compKeys(member) {
  // A guess maps onto a logged name only when 2+ of our games agree and they are
  // the majority of our games with that guess, so one pivot or odd label can't
  // pull every opponent board with that guess onto the wrong page.
  const votes = new Map();
  for (const r of member) {
    if (!r.compGuess || r.log?.notWhatIPlayed) continue;
    // "Double Trouble Vayne" is its own comp: opponents' boards don't show the augment.
    if (namedAfterAugment(r.comp)) continue;
    const g = normName(r.compGuess);
    if (!votes.has(g)) votes.set(g, []);
    votes.get(g).push(normName(r.comp));
  }
  const guessTo = new Map();
  for (const [g, names] of votes) {
    const [top, n] = counts(names)[0];
    if (top !== g && n >= 2 && n * 2 > names.length) guessTo.set(g, top);
  }
  return (name, isGuess) => {
    const n = normName(name);
    return (isGuess && guessTo.get(n)) || n;
  };
}

/** Items a unit was given. The other two on Thief's Gloves are random, so they say nothing. */
const givenItems = (u) => {
  const items = u.items ?? [];
  const gloves = items.filter((i) => /thief.?s\s*gloves/i.test(i));
  return gloves.length ? gloves : items;
};
const starred = (u) => `${u.name}${u.star ? ' ' + '★'.repeat(u.star) : ''}`;

/** One row per champion holding the item on each board. */
const holding = (rows, item) => rows.flatMap((r) => (r.holders ?? [])
  .filter((u) => givenItems(u).includes(item)).map((u) => ({ ...r, unit: u })));

/** Link that opens the full board (app.js catches #wiki/game/...). */
const gameLink = (r, text) => (r.matchId ? `[[game/${r.matchId}/${slug(r.player)}|${text}]]` : text);

const link = (folder, name) => `[[${folder}/${slug(name)}|${name}]]`;

function frontmatter(fields) {
  const lines = ['---'];
  for (const [k, v] of Object.entries(fields)) {
    if (Array.isArray(v)) lines.push(`${k}: [${v.map((x) => JSON.stringify(String(x))).join(', ')}]`);
    else lines.push(`${k}: ${JSON.stringify(v)}`);
  }
  lines.push('---', '');
  return lines;
}

const header = (title) => [`# ${title}`, '', '> Built from Bot 8 Logbook exports. Everything above "Our notes" is rebuilt each time.', ''];
const notesFooter = () => ['', '## Our notes', '', NOTES_MARKER, ''];

function table(head, rows) {
  if (!rows.length) return ['_Nothing yet._', ''];
  return [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`), ''];
}

/**
 * @param {object[]} exports  one or more buildExport() results
 * @param {object} [opts]
 * @param {string[]} [opts.noRatesFor]  augment names to list without placements
 *   (Riot policy: no win rates for Legends / Legend augments)
 * @param {(game) => string} [opts.patchOf]
 * @param {object[]} [opts.patches]  patch list (patches.js), for "What changed" on patch pages
 * @returns {Record<string, string>} vault-relative path -> markdown
 */
export function buildWiki(exports, { noRatesFor = [], patchOf, patches: patchInfo = [] } = {}) {
  const { member, lobby } = collectRows(exports, { patchOf });
  const keyOf = compKeys(member);
  const noRates = new Set(noRatesFor.map(normName));
  const pages = {};

  for (const r of member) r.key = keyOf(r.comp, !r.loggedComp);
  for (const r of lobby) r.key = keyOf(r.comp, true);

  const compNames = new Map(); // key -> all spellings seen
  for (const r of [...member, ...lobby]) {
    if (!compNames.has(r.key)) compNames.set(r.key, []);
    compNames.get(r.key).push(r.comp);
  }
  // Member spellings win the title: they are what we call the comp.
  const compTitle = (key) => display(member.filter((r) => r.key === key).map((r) => r.comp)) !== 'Unknown'
    ? display(member.filter((r) => r.key === key).map((r) => r.comp))
    : display(compNames.get(key));
  const compLink = (key) => link('comps', compTitle(key));

  const patches = [...new Set([...member, ...lobby].map((r) => r.patch))].sort(patchCmp);
  const usable = member.filter((r) => !r.exclude);
  const usableLobby = lobby.filter((r) => !r.exclude);

  // ---- Comp pages: every comp a member played (opponent-only comps show on patch pages).
  const memberByComp = groupBy(member, (r) => r.key);
  for (const [key, all] of memberByComp) {
    const title = compTitle(key);
    const ours = all.filter((r) => !r.exclude);
    const theirs = usableLobby.filter((r) => r.key === key);
    const highRolls = all.length - ours.length + lobby.filter((r) => r.key === key && r.exclude).length;
    const compPatches = [...new Set([...all, ...theirs].map((r) => r.patch))].sort(patchCmp);
    const logs = ours.filter((r) => r.log);
    const aliases = [...new Set(compNames.get(key))].filter((n) => n !== title);

    const lines = [
      ...frontmatter({ type: 'comp', aliases, tags: ['tft/comp'], patches: compPatches }),
      ...header(title),
      ...REFERENCE.traits.filter((t) => t.match.test(title)).flatMap((t) => [`[${t.label}](${t.url}) (Little Buddy Bot)`, '']),
      '## By patch', '',
      ...table(['Patch', 'Our games', 'Avg', 'Top 4', '1st', 'Who', 'Lobby rank', 'Lobby boards', 'Lobby avg', 'Lobby top 4'],
        compPatches.map((p) => {
          const o = stats(ours.filter((r) => r.patch === p));
          const l = stats(theirs.filter((r) => r.patch === p));
          const players = who(ours.filter((r) => r.patch === p));
          return [`[[patches/${slug(p)}|${p}]]`, o.games, o.avg, o.top4, o.firsts, players, averageOfLobbies(ours.filter((r) => r.patch === p).map((r) => r.lobbyAvg)), l.games, l.avg, l.top4];
        })),
    ];
    if (highRolls) lines.push(`High-roll boards left out (3-star 4/5-cost, not labelled by the player): ${highRolls}`, '');

    lines.push('## Contest', '', 'Other boards in the lobby running 2+ of our core units.', '');
    lines.push(...table(['Others on it', 'Games', 'Avg', 'Top 4'], [
      ['0', ours.filter((r) => r.othersSharingCore === 0)],
      ['1', ours.filter((r) => r.othersSharingCore === 1)],
      ['2+', ours.filter((r) => (r.othersSharingCore ?? 0) >= 2)],
    ].filter(([, rs]) => rs.length).map(([k, rs]) => { const s = stats(rs); return [k, s.games, s.avg, s.top4]; })));

    if (logs.length) {
      const feel = avgOf(logs.map((r) => r.log.feel).filter((x) => x != null));
      const fmt = (pairs, list) => pairs.map(([id, n]) => `${label(list, id)} ×${n}`).join(', ');
      lines.push('## How we played it', '', `From ${logs.length} logged game${logs.length === 1 ? '' : 's'}.`, '');
      if (feel != null) lines.push(`- Feel: ${feel} / 5`);
      const econ = counts(logs.map((r) => r.log.econ));
      if (econ.length) lines.push(`- Econ: ${fmt(econ, ECON)}`);
      const streak = counts(logs.map((r) => r.log.streak));
      if (streak.length) lines.push(`- Early game: ${fmt(streak, STREAK)}`);
      const got = counts(logs.map((r) => r.log.itemsGot));
      if (got.length) lines.push(`- Got the items: ${fmt(got, ITEMS_GOT)}`);
      const said = counts(logs.map((r) => r.log.contested));
      if (said.length) lines.push(`- Contest we felt: ${fmt(said, CONTESTED)}`);
      const slam = logs.filter((r) => r.log.slammedEarly).length;
      if (slam) lines.push(`- Slammed early: ${slam}`);
      const dec = counts(logs.flatMap((r) => r.log.deciders ?? []));
      if (dec.length) lines.push(`- What decided it: ${fmt(dec, DECIDERS)}`);
      const ended = counts(logs.map((r) => r.log.endComp));
      if (ended.length) lines.push(`- Pivoted late to: ${ended.map(([c, n]) => `${c} ×${n}`).join(', ')}`);
      const chases = [...groupBy(logs.filter((r) => r.log.chased), (r) => r.log.chased)];
      if (chases.length) lines.push(`- Went for 3★: ${chases.map(([c, rs]) => `${c} ×${rs.length} (hit ${rs.filter((r) => r.log.chasedHit).length})`).join(', ')}`);
      const other = logs.filter((r) => r.log.notWhatIPlayed && !r.log.endComp && !r.log.chased).length;
      if (other) lines.push(`- Final board was not what they played: ${other}`);
      lines.push('');
    }

    const carry = groupBy(ours, (r) => [...new Set(r.carryItems)]);
    lines.push('## Carry items', '', ...listWithAvg([...carry], (name) => link('items', name)));

    const augs = groupBy(ours, (r) => [...new Set(r.log?.augments ?? [])]);
    lines.push('## Augments (from our logs)', '', ...listWithAvg([...augs], (name) => link('augments', name), noRates));

    lines.push('## Our games', '', ...table(['Player', 'Place', 'Lobby rank', 'Patch', 'Date', 'Logged'],
      [...all].sort((a, b) => String(b.date).localeCompare(String(a.date)))
        .map((r) => [r.player, gameLink(r, ordinal(r.placement)), r.lobbyRank, r.patch, String(r.date ?? '').slice(0, 10), r.exclude ? 'high roll, not counted' : r.log ? 'yes' : 'no'])));

    const quotes = ours.filter((r) => r.log && (r.log.note || r.log.opener))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    lines.push('## What we said', '');
    if (!quotes.length) lines.push('_No notes yet._', '');
    for (const r of quotes) {
      const parts = [];
      if (r.log.opener) parts.push(`Opener: ${flat(r.log.opener)}`);
      if (r.log.note) parts.push(`"${flat(r.log.note)}"`);
      lines.push(`- ${r.patch} · ${r.player} · ${ordinal(r.placement)} · ${String(r.date ?? '').slice(0, 10)}: ${parts.join(' ')}`);
    }
    lines.push(...notesFooter());
    pages[`comps/${slug(title)}.md`] = lines.join('\n');
  }

  // ---- Item pages (items on our boards).
  const byItem = groupBy(usable, (r) => [...new Set(r.items)]);
  for (const [item, rows] of byItem) {
    const carriers = groupBy(rows.filter((r) => r.carryItems.includes(item)), (r) => r.key);
    const lines = [
      ...frontmatter({ type: 'item', tags: ['tft/item'] }),
      ...header(item),
      '## On our boards', '',
      ...table(['Patch', 'Games', 'Avg', 'Top 4'],
        patches.filter((p) => rows.some((r) => r.patch === p)).map((p) => { const s = stats(rows.filter((r) => r.patch === p)); return [p, s.games, s.avg, s.top4]; })),
      '## Which champion held it', '',
      'Lobby = opponent boards in our games, without names. High rolls left out.', '',
      ...championTable(holding(rows, item), holding(usableLobby, item)),
      '## Games it was in', '', 'Click the place to see the whole board.', '',
      ...table(['Place', 'Champion', 'With', 'Comp', 'Player', 'Patch', 'Date'],
        holding(rows, item).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 40).map((r) => [
          gameLink(r, ordinal(r.placement)), starred(r.unit), otherItems(r.unit, item), compLink(r.key), r.player, r.patch, String(r.date ?? '').slice(0, 10)])),
      '## On the carry of', '',
      ...listWithAvg([...carriers], (key) => compLink(key)),
      ...notesFooter(),
    ];
    pages[`items/${slug(item)}.md`] = lines.join('\n');
  }

  // ---- Augment pages (only what players wrote down; nothing from the API).
  const byAug = groupBy(usable, (r) => [...new Set(r.log?.augments ?? [])]);
  for (const [aug, rows] of byAug) {
    const hide = noRates.has(normName(aug));
    const lines = [
      ...frontmatter({ type: 'augment', tags: ['tft/augment'] }),
      ...header(aug),
      ...(REFERENCE.augments[normName(aug)] ? [`[What it can give: loot table](${REFERENCE.augments[normName(aug)]}) (Little Buddy Bot)`, ''] : []),
      hide ? '_Legend augment: no placements shown (Riot policy)._' : 'From our logs only. No augment data comes from the Riot API.', '',
      '## Picked', '',
      ...table(hide ? ['Patch', 'Times'] : ['Patch', 'Times', 'Avg', 'Top 4'],
        patches.filter((p) => rows.some((r) => r.patch === p)).map((p) => {
          const s = stats(rows.filter((r) => r.patch === p));
          return hide ? [p, s.games] : [p, s.games, s.avg, s.top4];
        })),
      '## In comps', '',
      ...listWithAvg([...groupBy(rows, (r) => r.key)], (key) => compLink(key), hide ? new Set(['*']) : undefined),
      ...notesFooter(),
    ];
    pages[`augments/${slug(aug)}.md`] = lines.join('\n');
  }

  // ---- Patch pages.
  for (const p of patches) {
    const info = patchInfo.find((x) => x.name === p);
    const ours = usable.filter((r) => r.patch === p);
    const theirs = usableLobby.filter((r) => r.patch === p);
    const compRows = (rows, linkFn, withWho = false) => [...groupBy(rows, (r) => r.key)]
      .map(([key, rs]) => ({ key, ...stats(rs) }))
      .sort((a, b) => b.top4 - a.top4 || a.avg - b.avg || b.games - a.games)
      .map((s) => [linkFn(s.key), s.games, s.avg, s.top4, s.firsts, ...(withWho ? [who(rows.filter((r) => r.key === s.key))] : [])]);
    const known = new Set(memberByComp.keys());
    // Auto-named opponent comps are many and noisy: show those seen 2+ times, top 25.
    const lobbyTable = (rows, linkFn) => {
      const all = compRows(rows, linkFn);
      const shown = all.filter((r) => r[1] >= 2).slice(0, 25);
      const rest = all.length - shown.length;
      return [
        ...table(['Comp', 'Boards', 'Avg', 'Top 4', '1st'], shown),
        ...(rest ? [`Plus ${rest} comp${rest === 1 ? '' : 's'} seen once or further down.`, ''] : []),
      ];
    };
    const lines = [
      ...frontmatter({ type: 'patch', tags: ['tft/patch'] }),
      ...header(`Patch ${p}`),
      `Our games: ${member.filter((r) => r.patch === p).length} (${ours.filter((r) => r.log).length} logged). Opponent boards: ${theirs.length}.`, '',
      ...(info?.notes || info?.url ? ['## What changed', '', ...(info.notes ? [info.notes, ''] : []), ...(info.url ? [`[Riot's full notes](${info.url})`, ''] : [])] : []),
      '## What we played', '',
      ...table(['Comp', 'Games', 'Avg', 'Top 4', '1st', 'Who'], compRows(ours, compLink, true)),
      '## What the lobby played', '',
      'Anonymous opponent boards, auto-named comps. High rolls left out.', '',
      ...lobbyTable(theirs, (key) => (known.has(key) ? compLink(key) : compTitle(key))),
      '## Meta call', '',
      '_Write the group\'s call for this patch under "Our notes"._',
      ...notesFooter(),
    ];
    pages[`patches/${slug(p)}.md`] = lines.join('\n');
  }

  // ---- Index.
  const listing = (folder, paths) => paths.sort().map((path) => {
    const title = pages[path].match(/^# (.*)$/m)[1];
    return `- [[${path.replace(/\.md$/, '')}|${title}]]`;
  });
  const of = (folder) => Object.keys(pages).filter((k) => k.startsWith(`${folder}/`));
  pages['index.md'] = [
    '# Bot 8 Logbook wiki', '',
    `> Built ${new Date().toISOString().slice(0, 10)} from ${exports.length} export${exports.length === 1 ? '' : 's'}: ${member.length} of our games, ${lobby.length} opponent boards. Rebuilt pages keep anything written under "Our notes".`, '',
    '## Patches', '', ...[...patches].reverse().map((p) => `- [[patches/${slug(p)}|${p}]]`), '',
    '## Comps', '', ...listing('comps', of('comps')), '',
    '## Items', '', ...listing('items', of('items')), '',
    '## Augments', '', ...listing('augments', of('augments')), '',
    '## Odds and loot tables', '', 'On Little Buddy Bot, a fan site. Check the patch shown there.', '',
    ...REFERENCE.general.map((r) => `- [${r.label}](${r.url})`), '',
  ].join('\n');

  return pages;
}

/** The holder's other items, so a build can be read off the row. */
function otherItems(u, item) {
  const rest = [...givenItems(u)];
  rest.splice(rest.indexOf(item), 1);
  return rest.join(', ') || null;
}

/** Champion rows for an item: our games next to the lobby's, most used first. */
function championTable(ours, lobby) {
  // Two copies of a champion with the item on one board count once.
  const perBoard = (rows) => [...new Map(rows.map((r) => [r.board, r])).values()];
  const by = groupBy([...ours.map((r) => ({ ...r, mine: true })), ...lobby], (r) => r.unit.name);
  const list = [...by].map(([name, rows]) => {
    const mine = perBoard(rows.filter((r) => r.mine));
    return { name, mine, o: stats(mine), l: stats(perBoard(rows.filter((r) => !r.mine))) };
  }).sort((a, b) => b.o.games - a.o.games || b.l.games - a.l.games || a.name.localeCompare(b.name));
  // Champions only the lobby used: 2+ boards, so one odd board doesn't fill the table.
  const shown = list.filter((c) => c.o.games || c.l.games >= 2).slice(0, 20);
  return table(['Champion', 'Our games', 'Avg', 'Top 4', 'Who', 'Lobby boards', 'Lobby avg', 'Lobby top 4'],
    shown.map((c) => [c.name, c.o.games, c.o.avg, c.o.top4, who(c.mine), c.l.games, c.l.avg, c.l.top4]));
}

/** "- [[x]] ×3 (avg 3.3)", most used first. Names in `hideRates` (or '*') get no avg. */
function listWithAvg(entries, linkFn, hideRates = new Set()) {
  if (!entries.length) return ['_Nothing yet._', ''];
  return [
    ...entries
      .map(([name, rows]) => ({ name, n: rows.length, avg: avgOf(rows.map((r) => r.placement)) }))
      .sort((a, b) => b.n - a.n || a.avg - b.avg)
      .map((e) => `- ${linkFn(e.name)} ×${e.n}${hideRates.has('*') || hideRates.has(normName(e.name)) ? '' : ` (avg ${e.avg})`}`),
    '',
  ];
}

/** Keeps whatever was written under NOTES_MARKER in the old page. */
export function mergeNotes(newPage, oldPage) {
  if (!oldPage) return newPage;
  const i = oldPage.indexOf(NOTES_MARKER);
  if (i < 0) return newPage;
  const kept = oldPage.slice(i + NOTES_MARKER.length);
  const j = newPage.indexOf(NOTES_MARKER);
  return j < 0 ? newPage : newPage.slice(0, j + NOTES_MARKER.length) + kept;
}
