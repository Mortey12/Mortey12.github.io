import { CONTESTED, ECON, STREAK, LATE_GAME, econAndStreak, ITEMS_GOT, DECIDERS, LIMITS, LEGEND_AUGMENTS, CURRENT_SET } from './schema.js?v=202612171628';
// Names come from Riot's Data Dragon when it loads, else from the cleaned-up id.
import { displayName as prettyName, itemIcon, loadGameData, getAugmentNames } from './names.js?v=202612171628';
import * as compNames from './comp-name.js?v=202612171628';
import { compOptions, createCompPicker, knownSpelling } from './comp-picker.js?v=202612171628';
import { buildExport } from './export.js?v=202612171628';
import { lobbyAverage, lobbyByPlacement } from './ranks.js?v=202612171628';
import { buildWiki, slug } from './wiki.js?v=202612171628';
import { pageId, splitFrontmatter } from './markdown.js?v=202612171628';
import { PENDING, gameForDraft, logForGame } from './draft.js?v=202612171628';
import { createPatchesView } from './patches-view.js?v=202612171628';
import { createWikiView } from './wiki-view.js?v=202612171628';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
// Until the backend is deployed (config.js backendLive = false), the live site shows the demo.
const { useEmulators, backendLive } = await import('./config.js?v=202612171628');
const backendReady = useEmulators || backendLive;
const demo = params.has('demo') || !backendReady;

const backend = demo
  ? (await import('./backend-demo.js?v=202612171628')).createDemoBackend()
  : (await import('./backend-firebase.js?v=202612171628')).createFirebaseBackend();

let me = null; // signed-in player
let games = [];
let logs = new Map(); // matchId -> log
let groupGames = null; // rows for the Group table, loaded when opened
let draft = null; // { log, after }: a log that waits for its game
let editing = null; // { match, mine }
let view = 'games'; // 'games' | 'wiki' | 'patches', from the URL hash

// ---------- helpers ----------
function timeAgo(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

// Comp names: rules in comp-name.js, shared with the Discord bot.
const guessComp = (board) => compNames.guessComp(board, prettyName);
const compName = (board, log) => compNames.compName(board, log, prettyName);

function myBoard(match) {
  return match.participants.find((p) => p.puuid && p.puuid === me?.riot?.puuid);
}

function banner(text, ok = false) {
  const b = $('banner');
  b.textContent = text;
  b.classList.toggle('ok', ok);
  b.hidden = !text;
  if (ok) setTimeout(() => (b.hidden = true), 4000);
}

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null) n.append(c);
  return n;
}

async function busy(button, fn) {
  button.disabled = true;
  try {
    return await fn();
  } catch (e) {
    banner(e.message || String(e));
  } finally {
    button.disabled = false;
  }
}

// ---------- rendering ----------
function renderUser() {
  const signedIn = !!me;
  $('signed-out').hidden = signedIn;
  $('who').hidden = !signedIn;
  $('report').hidden = !signedIn;
  document.body.classList.toggle('signed-in', signedIn);
  $('tabs').hidden = !signedIn;
  for (const a of document.querySelectorAll('#tabs a')) a.classList.toggle('active', a.dataset.view === view);
  $('dev-login').hidden = !backend.isDev || backend.isDemo;
  if (!signedIn) {
    $('link-riot').hidden = true;
    $('games').hidden = true;
    return;
  }
  $('who-name').textContent = me.displayName ?? 'Player';
  $('who-avatar').hidden = !me.avatar;
  if (me.avatar) $('who-avatar').src = me.avatar;

  const linked = !!me.riot?.puuid;
  if (view !== 'games') {
    $('link-riot').hidden = true;
    $('games').hidden = true;
    return;
  }
  $('link-riot').hidden = linked;
  $('dev-seed').hidden = !(backend.isDev && !backend.isDemo);
  $('games').hidden = !linked;
  $('export-box').hidden = !me.isAdmin;
  if (linked) $('riot-label').textContent = `${me.riot.gameName}#${me.riot.tagLine} · ${me.riot.server ?? 'EUW'}`;
}

/** Item icons by display name; the name itself when there is no picture. */
function itemIcons(items) {
  if (!items.length) return null;
  return el('span', { class: 'items' }, ...items.map((name) => {
    const text = () => el('span', { class: 'item-name' }, name);
    const src = itemIcon(name);
    if (!src) return text();
    const img = el('img', { src, alt: name, title: name, width: '20', height: '20', loading: 'lazy' });
    img.addEventListener('error', () => img.replaceWith(text()));
    return img;
  }));
}

function renderGames() {
  const list = $('game-list');
  list.replaceChildren();
  const mine = games.map((m) => ({ match: m, board: myBoard(m) })).filter((g) => g.board);
  $('no-games').hidden = mine.length > 0;

  const loggedCount = mine.filter((g) => logs.has(g.match.matchId)).length;
  $('log-progress').textContent = mine.length ? `${loggedCount} of ${mine.length} games logged` : '';

  list.append(newestCard());
  for (const { match, board } of mine) {
    const log = logs.get(match.matchId);
    const place = board.placement;
    const placeClass = place === 1 ? 'p1' : place <= 4 ? 'top4' : 'bot4';
    const queue = match.queueId === 1100 ? 'Ranked' : `Queue ${match.queueId}`;
    const units = [...board.units]
      .sort((a, b) => b.items.length - a.items.length || b.rarity - a.rarity || b.star - a.star)
      .map((u) =>
        el('span', { class: `unit r${u.rarity}` },
          prettyName(u.id), ' ', el('span', { class: 'star' }, '★'.repeat(u.star ?? 1)), itemIcons(u.items.map(prettyName))));

    list.append(
      el('li', { class: 'game' },
        el('div', { class: `place ${placeClass}` }, String(place)),
        el('div', { class: 'game-main' },
          el('div', { class: 'game-title' }, compName(board, log)),
          el('div', { class: 'game-meta' },
            `${queue} · Set ${match.setNumber ?? '?'} · level ${board.level} · ${timeAgo(match.gameDatetime)}`,
            log ? el('span', { class: 'logged' }, ' · ✓ logged') : null),
          el('div', { class: 'units' }, units),
          lobbyLine(match, board)),
        el('button', { class: log ? 'btn' : 'btn primary', onclick: () => openLog(match, board) },
          log ? 'Edit log' : 'Log game')));
  }
}

/** "Lobby avg Master · 1st GM 812 LP · 2nd M 340 LP · ..." (anonymous boards, ranks at import). */
function lobbyLine(match, board) {
  const avg = lobbyAverage(match.participants);
  if (!avg) return null;
  const boards = lobbyByPlacement(match.participants, board).map((b) =>
    el('span', b.me ? { class: 'lobby-me' } : {}, `${ordinal(b.placement)} ${b.me ? 'you' : b.label}`));
  return el('div', { class: 'lobby', title: 'Ranks when the game was imported' },
    el('strong', {}, `Lobby avg ${avg.label}`), ...boards.flatMap((s) => [' · ', s]));
}

/** Riot sends a game only when the whole lobby is done. This card lets you log it before that. */
function newestCard() {
  const log = draft?.log;
  return el('li', { class: 'game waiting' },
    el('div', { class: 'place' }, log ? String(log.placement) : '?'),
    el('div', { class: 'game-main' },
      el('div', { class: 'game-title' }, log ? log.comp || 'Newest game' : 'Just finished a game?'),
      el('div', { class: 'game-meta' },
        log ? 'Waiting for Riot to send the game' : 'Log it now, the rest is filled in when Riot sends the game.',
        log ? el('span', { class: 'logged' }, ' · ✓ logged') : null,
        log ? ' · ' : null,
        log ? el('button', { type: 'button', class: 'link small', onclick: removeDraft }, 'Remove') : null)),
    el('button', { class: 'btn', onclick: openDraft }, log ? 'Edit log' : 'Log game'));
}

function openDraft() {
  openLog({ matchId: PENDING }, { placement: draft?.log.placement ?? null, units: [], traits: [] });
}

function removeDraft(e) {
  if (!confirm('Remove the log for your newest game?')) return;
  busy(e.currentTarget, async () => {
    await backend.deleteDraft(me.uid);
    draft = null;
    renderGames();
  });
}

/** Puts the waiting log on its game, once that is here. */
async function attachDraft() {
  if (!draft || $('log-dialog').open) return; // not while someone is writing in it
  const free = games.map((m) => ({ match: m, board: myBoard(m) })).filter((g) => g.board && !logs.has(g.match.matchId));
  const game = gameForDraft(draft, free);
  if (!game) return;
  await loadGameData(); // official names for the comp
  const log = logForGame(draft.log, game, guessComp(game.board).slice(0, LIMITS.comp));
  logs.set(game.match.matchId, await backend.moveLog(me.uid, PENDING, log));
  draft = null;
}

async function loadGames() {
  if (!me?.riot?.puuid) return;
  groupGames = null;
  loadedImport = lastImportMs();
  [games, logs, draft] = await Promise.all([backend.listGames(me.uid), backend.listLogs(me.uid), backend.getDraft(me.uid)]);
  await attachDraft().catch((e) => banner(`Could not put your log on the new game: ${e.message}`));
  renderGames();
  if (!$('group-games').hidden) await showGroup();
}

// ---------- group table: everyone's newest games in the current set ----------
async function loadGroupGames() {
  const [source, patches] = await Promise.all([backend.listGroup(), patchesView.load(), loadGameData()]);
  groupGames = buildExport({ ...source, patches, showNames: true, setNumber: CURRENT_SET, name: prettyName, guessComp, compName }).games;
}

async function showGroup() {
  if (!groupGames) {
    $('group-table').replaceChildren(el('p', { class: 'muted' }, 'Loading…'));
    await loadGroupGames();
    const picked = $('group-player').value;
    const names = [...new Set(groupGames.map((g) => g.player))].sort((a, b) => a.localeCompare(b));
    $('group-player').replaceChildren(el('option', { value: '' }, 'Everyone'), ...names.map((n) => el('option', { value: n }, n)));
    $('group-player').value = names.includes(picked) ? picked : '';
  }
  const only = $('group-player').value;
  const rows = groupGames.filter((g) => !only || g.player === only);
  $('group-count').textContent = `${rows.length} ${rows.length === 1 ? 'game' : 'games'}, ${rows.filter((g) => g.log).length} logged`;
  if (!rows.length) return $('group-table').replaceChildren(el('p', { class: 'muted' }, 'No Set ' + CURRENT_SET + ' games yet.'));
  const when = (iso) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  $('group-table').replaceChildren(el('div', { class: 'table-wrap' }, el('table', {},
    el('thead', {}, el('tr', {}, ...['Player', 'Place', 'Comp', 'Carry items', 'Patch', 'Lobby rank', 'When', 'Feel', 'Note'].map((h) => el('th', {}, h)))),
    el('tbody', {}, ...rows.map((g) => el('tr', { class: 'open-game', onclick: () => openGame(g) },
      el('td', {}, g.player),
      el('td', { class: g.placement === 1 ? 'first' : g.top4 ? 'good' : 'muted' }, String(g.placement)),
      el('td', {}, el('button', { type: 'button', class: 'link' }, g.comp)), // a button, so the keyboard works too
      el('td', {}, itemIcons(g.carryItems) ?? '–'),
      el('td', {}, g.patch ?? '–'),
      el('td', {}, g.lobby.averageRank ?? '–'),
      el('td', {}, when(g.date)),
      el('td', {}, g.log ? `${g.log.feel}/5` : el('span', { class: 'muted' }, 'not logged')),
      el('td', { class: 'note' }, g.log?.note ?? '')))))));
}

// ---------- one game: the whole final board, the log and the lobby ----------
const ordinal = (n) => `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`;
const labelOf = (list, id) => list.find((x) => x.id === id)?.label ?? id;

function openGame(g) {
  const units = [...g.units].sort((a, b) => b.items.length - a.items.length || b.rarity - a.rarity || b.star - a.star);
  const traits = g.traits.filter((t) => t.name).sort((a, b) => b.style - a.style || b.units - a.units);
  const log = g.log;
  const facts = log ? [
    ['Feel', `${log.feel}/5`],
    ['Augments', log.augments.join(', ')],
    ['Contested', labelOf(CONTESTED, log.contested)],
    ['Early game', labelOf(STREAK, log.streak)],
    ['Econ', labelOf(ECON, log.econ)],
    ['Pivoted to', log.endComp],
    ['Went for', log.chased && `${log.chased} 3★${log.chasedHit ? ', hit it' : ", didn't hit"}`],
    ['Got the items', labelOf(ITEMS_GOT, log.itemsGot)],
    ['Decided by', log.deciders.map((d) => labelOf(DECIDERS, d)).join(', ')],
    ['Opener', log.opener],
    ['Note', log.note],
  ].filter(([, v]) => v) : [];
  $('game-title').textContent = `${ordinal(g.placement)} · ${g.comp}`;
  $('game-sub').textContent = [g.player, `patch ${g.patch ?? '?'}`, `level ${g.level ?? '?'}`, new Date(g.date).toLocaleString()].join(' · ');
  $('game-body').replaceChildren(
    el('ul', { class: 'board' }, ...units.map((u) => el('li', {},
      el('span', { class: `unit r${u.rarity}` }, u.name, ' ', el('span', { class: 'star' }, '★'.repeat(u.star ?? 1))),
      itemIcons(u.items),
      u.items.some(itemIcon) ? el('span', { class: 'muted small' }, u.items.join(', ')) : null))),
    el('h3', {}, 'Traits'),
    el('p', { class: 'small' }, traits.map((t) => `${t.units} ${t.name}`).join(' · ') || '–'),
    el('h3', {}, 'Log'),
    log ? el('dl', { class: 'facts' }, ...facts.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]))
      : el('p', { class: 'muted small' }, 'Not logged yet.'),
    ...(log?.notWhatIPlayed && !log.endComp && !log.chased ? [el('p', { class: 'muted small' }, "The final board isn't what they played most of the game.")] : []),
    el('h3', {}, `Lobby${g.lobby.averageRank ? ` · avg ${g.lobby.averageRank}` : ''}`),
    el('ol', { class: 'lobby-boards' }, ...[...g.lobby.boards, { placement: g.placement, comp: g.comp, member: g.player, rank: g.rank, self: true }]
      .sort((a, b) => a.placement - b.placement)
      .map((b) => el('li', b.self ? { class: 'lobby-me' } : {}, `${ordinal(b.placement)} · ${b.comp}`,
        el('span', { class: 'muted' }, [b.member, b.rank].filter(Boolean).map((x) => ` · ${x}`).join(''))))),
  );
  $('game-dialog').showModal();
  $('game-dialog').scrollTop = 0;
}
$('game-close').addEventListener('click', () => $('game-dialog').close());

// Wiki tables link to games as #wiki/game/<match id>/<player>: open the board on top of the page.
$('wiki-page').addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#wiki/game/"]');
  if (!a) return;
  e.preventDefault();
  const [matchId, player] = decodeURI(a.getAttribute('href')).split('/').slice(2);
  (async () => {
    if (!groupGames) await loadGroupGames();
    const here = groupGames.filter((g) => g.matchId === matchId);
    const g = here.find((x) => slug(x.player) === player) ?? here[0];
    if (g) openGame(g); else banner('That game is too old to open here.');
  })().catch((err) => banner(err.message));
});

function switchGames(group) {
  $('group-games').hidden = !group;
  $('my-games').hidden = group;
  $('show-mine').setAttribute('aria-pressed', String(!group));
  $('show-group').setAttribute('aria-pressed', String(group));
  if (group) showGroup().catch((e) => banner(e.message));
}
$('show-mine').addEventListener('click', () => switchGames(false));
$('show-group').addEventListener('click', () => { groupGames = null; switchGames(true); });
$('group-player').addEventListener('change', () => showGroup());

// ---------- log form ----------
function buildChips(container, options, single) {
  container.replaceChildren(
    ...options.map((o) =>
      el('button', {
        type: 'button', class: 'chip', 'data-value': o.id, 'aria-pressed': 'false',
        onclick: (e) => {
          const btn = e.currentTarget;
          const on = btn.getAttribute('aria-pressed') !== 'true';
          if (single) container.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
          btn.setAttribute('aria-pressed', String(on));
        },
      }, o.label)));
}

const chipBox = (name) => document.querySelector(`.chips[data-name="${name}"]`);
const chipValues = (name) => [...chipBox(name).querySelectorAll('.chip[aria-pressed="true"]')].map((c) => c.dataset.value);
function setChips(name, values) {
  const set = new Set([].concat(values ?? []).map(String));
  chipBox(name).querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(set.has(c.dataset.value))));
}

buildChips(chipBox('placement'), [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: String(n), label: String(n) })), true);
buildChips(chipBox('feel'), [1, 2, 3, 4, 5].map((n) => ({ id: String(n), label: String(n) })), true);
buildChips(chipBox('contested'), CONTESTED, true);
buildChips(chipBox('streak'), STREAK, true);
buildChips(chipBox('lateGame'), LATE_GAME, true);
buildChips(chipBox('econ'), ECON, true);
buildChips(chipBox('itemsGot'), ITEMS_GOT, true);
buildChips(chipBox('deciders'), DECIDERS, false);

// ---------- report a bug or suggestion (goes to Linear through our backend) ----------
buildChips(chipBox('reportType'), [{ id: 'bug', label: 'Bug' }, { id: 'suggestion', label: 'Suggestion' }], true);
$('report').addEventListener('click', () => {
  $('report-error').hidden = true;
  $('report-dialog').showModal(); // text from a closed form stays, so nothing is lost
});
for (const id of ['report-close', 'report-cancel']) $(id).addEventListener('click', () => $('report-dialog').close());
$('report-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const showError = (msg) => { $('report-error').textContent = msg; $('report-error').hidden = false; };
  const type = chipValues('reportType')[0];
  if (!type) return showError('Pick bug or suggestion.');
  $('report-error').hidden = true;
  $('report-send').disabled = true;
  try {
    const { id } = await backend.sendReport({
      type, title: f.title.value, text: f.text.value,
      page: location.hash || '#games',
      version: new URL(import.meta.url).searchParams.get('v') ?? '',
      browser: navigator.userAgent,
    });
    f.reset();
    setChips('reportType', null);
    $('report-dialog').close();
    banner(`Sent, thanks! It's ${id}.`, true);
  } catch (err) {
    showError(err.message || String(err));
  } finally {
    $('report-send').disabled = false;
  }
});

function openLog(match, board) {
  const pending = match.matchId === PENDING;
  const log = pending ? draft?.log : logs.get(match.matchId);
  editing = { match, board, log, pending };
  const f = $('log-form');
  f.reset();
  $('log-error').hidden = true;
  $('log-title').textContent = pending ? 'Log your newest game' : `Log game · ${ordinal(board.placement)} place`;
  $('log-sub').textContent = pending ? 'Your board, lobby and items are added when Riot sends the game.'
    : `${new Date(match.gameDatetime).toLocaleString()} · ${match.matchId}`;
  $('log-place').hidden = !pending;
  setChips('placement', log?.placement);

  f.comp.required = !pending;
  f.comp.value = pending ? log?.comp ?? '' : compName(board, log);
  const augs = log?.augments ?? []; // only what the player wrote; never from the API
  f.aug1.value = augs[0] ?? '';
  f.aug2.value = augs[1] ?? '';
  f.aug3.value = augs[2] ?? '';
  // Old logs only had a checkbox for this: pick the choice that fits their board.
  const bigUnits = [...new Map(board.units.filter((u) => u.rarity >= 4).map((u) => [prettyName(u.id), u])).entries()];
  const gotThreeStar = bigUnits.some(([, u]) => u.star >= 3);
  setChips('lateGame', log?.lateGame ?? (log?.notWhatIPlayed ? (gotThreeStar ? 'threeStar' : 'pivot') : null));
  const chased = [...new Set([...bigUnits.sort((a, b) => b[1].star - a[1].star || b[1].items.length - a[1].items.length).map(([n]) => n), log?.chased].filter(Boolean))];
  buildChips(chipBox('chased'), chased.map((n) => ({ id: n, label: n })), true);
  setChips('chased', log?.chased);
  f.endComp.value = log?.endComp ?? '';
  showLateGame();
  loadCompList();
  f.opener.value = log?.opener ?? '';
  f.note.value = log?.note ?? '';
  f.slammedEarly.checked = !!log?.slammedEarly;
  setChips('feel', log?.feel);
  setChips('contested', log?.contested);
  const early = econAndStreak(log);
  setChips('streak', early.streak);
  setChips('econ', early.econ);
  setChips('itemsGot', log?.itemsGot);
  setChips('deciders', log?.deciders);

  // A saved log can go to another of my games that has none yet.
  const free = log ? games.map((m) => ({ match: m, board: myBoard(m) })).filter((g) => g.board && !logs.has(g.match.matchId)) : [];
  $('log-move').hidden = !free.length;
  $('log-move-to').replaceChildren(...free.map((g) =>
    el('option', { value: g.match.matchId }, `${ordinal(g.board.placement)} · ${compName(g.board)} · ${timeAgo(g.match.gameDatetime)}`)));

  keptNames.clear();
  showNameSuggestion();
  loadAugmentNames();
  $('log-dialog').showModal();
}

// Comps for the list: what we played and what our lobbies played, from the Group table's games.
let compList = [];
let compListLoaded = false;
async function loadCompList() {
  if (compListLoaded) return;
  try {
    if (!groupGames) await loadGroupGames();
    compList = compOptions(groupGames);
    compListLoaded = true;
    compPicker.refresh();
    endPicker.refresh();
  } catch { /* the field still works as plain text */ }
}
const compPicker = createCompPicker($('log-form').comp, { options: () => compList, onChange: () => showNameSuggestion() });
const endPicker = createCompPicker($('log-form').endComp, { options: () => compList });

/** Shows the follow-up question for the picked late-game choice. */
function showLateGame() {
  const late = chipValues('lateGame')[0];
  $('end-comp').hidden = late !== 'pivot';
  $('chased').hidden = late !== 'threeStar' || !chipBox('chased').children.length;
  $('comp-hint').textContent = late === 'pivot' ? 'what you played before the pivot'
    : editing.pending ? 'leave empty to use your final board' : 'what you played most of the game';
}
chipBox('lateGame').addEventListener('click', (e) => {
  if (!e.target.closest('.chip')) return;
  const f = $('log-form');
  const guess = editing.pending ? '' : guessComp(editing.board); // no board yet
  if (chipValues('lateGame')[0] === 'pivot') {
    // The suggested name comes from the final board, so it belongs in "ended on" now.
    if (!f.endComp.value) f.endComp.value = guess;
    if (f.comp.value === guess) f.comp.value = '';
  } else if (!f.comp.value) f.comp.value = f.endComp.value || guess;
  showLateGame();
  showNameSuggestion();
});

// Some augments make it another comp (Double Trouble, hero augments). Ask if the name should say so.
const keptNames = new Set(); // suggestions the player turned down in this form
function showNameSuggestion() {
  const f = $('log-form');
  const augments = [f.aug1.value, f.aug2.value, f.aug3.value];
  const s = !editing.pending && compNames.suggestCompName(editing.board, f.comp.value, augments.filter((a) => !keptNames.has(a)), prettyName);
  const box = $('name-suggestion');
  box.hidden = !s;
  if (!s) return box.replaceChildren();
  const comp = s.comp.slice(0, LIMITS.comp);
  box.replaceChildren(
    el('span', {}, `${s.augment} changes the comp. Rename it to "${comp}"?`),
    el('button', { type: 'button', class: 'btn primary', onclick: () => { f.comp.value = comp; showNameSuggestion(); } }, 'Rename'),
    el('button', {
      type: 'button', class: 'btn',
      onclick: () => { augments.filter((a) => a.trim()).forEach((a) => keptNames.add(a)); showNameSuggestion(); },
    }, 'Keep name'),
  );
}
for (const name of ['comp', 'aug1', 'aug2', 'aug3']) $('log-form')[name].addEventListener('input', showNameSuggestion);

function readForm() {
  const f = $('log-form');
  const feel = Number(chipValues('feel')[0]);
  if (!feel) throw new Error('Pick how the game felt (1–5).');
  const clean = (s, n) => s.trim().slice(0, n);
  const late = chipValues('lateGame')[0];
  const placement = editing.pending ? Number(chipValues('placement')[0]) : editing.board.placement;
  if (!placement) throw new Error('Pick the place you got.');
  if (editing.pending && late === 'pivot' && !f.comp.value.trim()) throw new Error('Write the comp you played before the pivot.');
  const log = {
    matchId: editing.match.matchId,
    placement,
    comp: knownSpelling(compList, clean(f.comp.value, LIMITS.comp)),
    feel,
    augments: [f.aug1.value, f.aug2.value, f.aug3.value].map((a) => clean(a, LIMITS.augment)).filter(Boolean),
    notWhatIPlayed: !!late,
    slammedEarly: f.slammedEarly.checked,
    deciders: chipValues('deciders'),
    opener: clean(f.opener.value, LIMITS.opener),
    note: clean(f.note.value, LIMITS.note),
  };
  if (late === 'pivot' && f.endComp.value.trim()) log.endComp = knownSpelling(compList, clean(f.endComp.value, LIMITS.comp));
  if (late === 'threeStar' && chipValues('chased')[0]) log.chased = clean(chipValues('chased')[0], LIMITS.comp);
  for (const key of ['contested', 'streak', 'lateGame', 'econ', 'itemsGot']) {
    const v = chipValues(key)[0];
    if (v) log[key] = v;
  }
  return log;
}

/** The form as a log, or null with the reason shown in the form. */
function checkedForm() {
  try {
    return readForm();
  } catch (err) {
    $('log-error').textContent = err.message;
    $('log-error').hidden = false;
    return null;
  }
}

$('log-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const log = checkedForm();
  if (!log) return;
  await busy($('log-save'), async () => {
    if (editing.pending) {
      draft = await backend.saveDraft(me.uid, log, {
        after: draft?.after ?? games[0]?.gameDatetime ?? 0, // games are newest first
        createdAt: draft?.log.createdAt,
      });
    } else logs.set(log.matchId, await backend.saveLog(me.uid, log, editing.log));
    for (const name of [log.comp, log.endComp]) {
      if (name && knownSpelling(compList, name) === name && !compList.some((o) => o.name === name)) compList.unshift({ name, hint: 'just added' });
    }
    $('log-dialog').close();
    renderGames();
    banner(editing.pending ? 'Saved. It goes on your game when Riot sends it.' : 'Game logged.', true);
  });
});

$('log-move-btn').addEventListener('click', async (e) => {
  const from = editing;
  const match = games.find((m) => m.matchId === $('log-move-to').value);
  const form = match && checkedForm();
  if (!form) return;
  const board = myBoard(match);
  const short = (b) => guessComp(b).slice(0, LIMITS.comp);
  const log = logForGame(form, { match, board }, short(board), from.pending ? null : short(from.board));
  await busy(e.currentTarget, async () => {
    const saved = await backend.moveLog(me.uid, from.match.matchId, log);
    if (from.pending) draft = null;
    else logs.delete(from.match.matchId);
    logs.set(match.matchId, saved);
    groupGames = null;
    $('log-dialog').close();
    renderGames();
    banner(`Log moved to your ${ordinal(board.placement)} place game.${from.pending ? '' : ` The ${ordinal(from.board.placement)} place game is not logged now.`}`, true);
    if (!$('group-games').hidden) await showGroup();
  });
});

const closeLog = () => $('log-dialog').close();
$('log-close').addEventListener('click', closeLog);
$('log-cancel').addEventListener('click', closeLog);

// Augment names for autocomplete, from Riot's Data Dragon. Free text still works without it.
async function loadAugmentNames() {
  if ($('augment-list').children.length) return;
  await loadGameData();
  $('augment-list').replaceChildren(...getAugmentNames().map((n) => el('option', { value: n })));
}

// Load official names in the background, then redraw with them.
loadGameData().then((ok) => ok && games.length && renderGames());

// ---------- wiring ----------
$('login').addEventListener('click', () => backend.login());
$('dev-login-btn').addEventListener('click', (e) => busy(e.currentTarget, () => backend.devLogin($('dev-name').value)));
$('logout').addEventListener('click', () => backend.logout());

$('riot-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const btn = e.currentTarget.querySelector('button');
  busy(btn, async () => {
    const r = await backend.linkRiot($('riot-id').value.trim(), $('riot-server').value);
    const who = `Linked ${r.gameName}#${r.tagLine} on ${r.server}`;
    if (r.imported) banner(`${who} · ${r.imported} games imported.`, true);
    else banner(`${who}, but no games came in. If you have played on this account, press Change Riot ID and check the server.`);
    await loadGames();
  });
});

$('change-riot').addEventListener('click', (e) => {
  const current = `${me?.riot?.gameName}#${me?.riot?.tagLine}`;
  if (!confirm(`Unlink ${current}? You can then link another Riot ID. Games already imported for it stay, but stop counting as yours.`)) return;
  busy(e.currentTarget, async () => {
    await backend.unlinkRiot();
    games = [];
    logs = new Map();
    draft = null;
    $('riot-id').value = '';
    banner(`Unlinked ${current}. Link your live account below.`, true);
  });
});

$('setup-bot').addEventListener('click', (e) => busy(e.currentTarget, async () => {
  await backend.setupBot();
  banner('Discord bot set up: /bot8 commands are in the server, and it said hello in the channel.', true);
}));

$('dev-seed').addEventListener('click', (e) => busy(e.currentTarget, async () => {
  await backend.devSeed();
  await loadGames();
  banner('Fake games added.', true);
}));

// Admin export for Group findings: built in the browser, saved as a JSON file.
$('export').addEventListener('click', (e) => busy(e.currentTarget, async () => {
  const days = Number($('export-range').value);
  const sinceMs = days ? Date.now() - days * 24 * 60 * 60 * 1000 : null;
  await loadGameData(); // official names when available
  const [source, patches] = await Promise.all([backend.exportSource(sinceMs), patchesView.load()]);
  const data = buildExport({ ...source, patches, sinceMs, setNumber: CURRENT_SET, name: prettyName, guessComp, compName });
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `tft-export-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  const logged = data.games.filter((g) => g.log).length;
  const n = data.players.length;
  banner(`Exported ${data.games.length} games (${logged} logged) from ${n} ${n === 1 ? 'player' : 'players'}.`, true);
}));

$('refresh').addEventListener('click', (e) => busy(e.currentTarget, async () => {
  const r = await backend.refresh();
  await loadGames();
  banner(r.imported ? `${r.imported} new games.` : 'No new games.', true);
}));

// When the site opens, fetch new games if the last import is over 5 minutes old,
// so a game you just finished is ready to log. The 15-minute job covers the rest.
const AUTO_REFRESH_AFTER_MS = 5 * 60 * 1000;
let loadedImport = 0; // the import our game list is from
function lastImportMs() {
  const last = me?.riot?.lastImportAt;
  return typeof last?.toMillis === 'function' ? last.toMillis() : Number(last ?? 0);
}
async function autoRefresh(afterMs = AUTO_REFRESH_AFTER_MS) {
  if (Date.now() - lastImportMs() < afterMs) return;
  const btn = $('refresh');
  btn.disabled = true;
  btn.textContent = 'Checking…';
  try {
    const r = await backend.refresh();
    if (r.imported) {
      await loadGames();
      banner(r.imported === 1 ? '1 new game.' : `${r.imported} new games.`, true);
    }
  } catch {
    // Quiet on purpose: the list we already show is still valid.
  } finally {
    btn.disabled = false;
    btn.textContent = 'Refresh';
  }
}

// While a log waits for its game, keep looking for the game as long as the page is open.
const DRAFT_REFRESH_AFTER_MS = 2 * 60 * 1000;
setInterval(async () => {
  if (!draft || document.hidden || !me?.riot?.puuid || $('log-dialog').open) return;
  try {
    if (lastImportMs() !== loadedImport) await loadGames(); // the 15-minute job was here
    if (draft) await autoRefresh(DRAFT_REFRESH_AFTER_MS);
  } catch {
    // Quiet on purpose: it tries again in a minute.
  }
}, 60 * 1000);

// ---------- wiki ----------
/** Builds every wiki page from everyone's games and logs, in this browser. */
async function buildWikiPages() {
  await loadGameData();
  const [source, patches] = await Promise.all([backend.exportSource(null), patchesView.load()]);
  const data = buildExport({ ...source, patches, showNames: true, setNumber: CURRENT_SET, name: prettyName, guessComp, compName });
  const pages = Object.entries(buildWiki([data], { noRatesFor: LEGEND_AUGMENTS, patches })).map(([path, md]) => ({
    id: pageId(path), path, md,
    title: /^# (.*)$/m.exec(md)?.[1] ?? path,
    type: splitFrontmatter(md).meta.type ?? 'index',
  }));
  return { pages, games: data.games.length };
}
const patchesView = createPatchesView({ backend, getMe: () => me, banner, busy });
const wikiView = createWikiView({ backend, getMe: () => me, banner, busy, build: buildWikiPages });

/** #wiki or #wiki/comps/ahri-reroll shows the wiki, #patches the patch notes; anything else the games. */
function route() {
  const h = decodeURI(location.hash.slice(1));
  view = h === 'wiki' || h.startsWith('wiki/') ? 'wiki' : h === 'patches' ? 'patches' : 'games';
  renderUser();
  if (view === 'wiki' && me) wikiView.show(h.slice(5)).catch((e) => banner(e.message));
  else wikiView.hide();
  if (view === 'patches' && me) patchesView.show().catch((e) => banner(e.message));
  else patchesView.hide();
}
window.addEventListener('hashchange', route);

if (backend.isDemo) {
  $('demo-note').hidden = false;
  $('login').textContent = 'Sign in (demo)';
  $('riot-id').value = 'Demo#EUW';
}

let lastRiotPuuid = null;
await backend.init(
  async (player) => {
    const wasSignedIn = !!me;
    me = player;
    if (wasSignedIn !== !!me) route();
    else renderUser();
    if (me?.riot?.puuid && me.riot.puuid !== lastRiotPuuid) {
      lastRiotPuuid = me.riot.puuid;
      await loadGames().catch((e) => banner(e.message));
      autoRefresh();
    }
    if (!me?.riot?.puuid) lastRiotPuuid = null;
  },
  (msg) => banner(msg),
);
