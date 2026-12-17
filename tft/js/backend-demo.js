// Demo backend (?demo in the URL): fake data in memory, nothing leaves the browser.
import { PENDING } from './draft.js?v=202612171628';
import { fakeMatches } from './fake.js?v=202612171628';

export function createDemoBackend() {
  const puuid = 'demo-puuid';
  let player = null;
  let notify = () => {};
  const logs = new Map();
  let draft = null;
  const patches = new Map();
  const wiki = { state: null, pages: new Map(), notes: new Map(), watchers: new Map() };
  // The newest fake game is held back so the auto-refresh on open has something to "find".
  const [newestGame, ...matches] = fakeMatches(puuid, 9);
  let pendingGame = newestGame;

  const emit = () => notify(player);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  return {
    isDev: true,
    isDemo: true,
    async init(onUser) {
      notify = onUser;
      emit();
    },
    async login() {
      player = { uid: 'demo', displayName: 'Demo player', avatar: null, riot: null, isAdmin: true };
      emit();
    },
    async devLogin() {
      return this.login();
    },
    async devSeed() {},
    async logout() {
      player = null;
      emit();
    },
    async linkRiot(riotId, server) {
      await wait(400);
      const [gameName, tagLine] = riotId.split('#');
      // Pretend the last background import ran 10 minutes ago.
      player = { ...player, riot: { gameName, tagLine, puuid, server, lastImportAt: Date.now() - 10 * 60 * 1000 } };
      emit();
      return { gameName, tagLine, server, imported: matches.length };
    },
    async setupBot() {
      await wait(300);
      return { ok: true };
    },
    async sendReport() {
      await wait(400);
      return { id: 'DEMO-1' };
    },
    async unlinkRiot() {
      player = { ...player, riot: null };
      emit();
      return { ok: true };
    },
    async refresh() {
      await wait(400);
      player = { ...player, riot: { ...player.riot, lastImportAt: Date.now() } };
      if (!pendingGame && draft) {
        // Riot "sends" the game the draft is about.
        const [m] = fakeMatches(puuid, 1, Date.now());
        const mine = m.participants.find((p) => p.puuid === puuid);
        const other = m.participants.find((p) => p.placement === draft.log.placement);
        [mine.placement, other.placement] = [other.placement, mine.placement];
        pendingGame = { ...m, matchId: `EUW1_DEMO${m.gameDatetime}` };
      }
      if (!pendingGame) return { imported: 0 };
      matches.unshift(pendingGame);
      pendingGame = null;
      return { imported: 1 };
    },
    async listGames() {
      return player?.riot ? matches : [];
    },
    async listLogs() {
      return new Map(logs);
    },
    async listGroup() {
      return this.exportSource(null);
    },
    async exportSource(sinceMs) {
      return {
        players: player?.riot ? [{ uid: player.uid, displayName: player.displayName, riot: { puuid } }] : [],
        matches: matches.filter((m) => !sinceMs || m.gameDatetime >= sinceMs),
        logs: [...logs.values()],
        metaSnapshots: [],
      };
    },
    // Wiki in memory: built from the demo games on "Update wiki".
    async wikiState() {
      return wiki.state;
    },
    async wikiPage(id) {
      return wiki.pages.get(id) ?? null;
    },
    async publishWiki(pages, { builtBy, games }) {
      await wait(300);
      wiki.pages = new Map(pages.map((p) => [p.id, { ...p, builtAt: Date.now() }]));
      wiki.state = { builtAt: Date.now(), builtBy, games, paths: pages.map((p) => p.id) };
    },
    async notedPages() {
      return [...wiki.notes].filter(([, n]) => n.text?.trim()).map(([id]) => id);
    },
    watchNote(id, cb) {
      const fn = () => cb(wiki.notes.get(id) ?? null);
      wiki.watchers.set(id, fn);
      fn();
      return () => wiki.watchers.delete(id);
    },
    async saveNote(id, text, baseVersion) {
      await wait(200);
      const cur = wiki.notes.get(id);
      if ((cur?.version ?? 0) !== baseVersion) throw Object.assign(new Error('conflict'), { code: 'conflict' });
      wiki.notes.set(id, { text, version: baseVersion + 1, updatedAt: Date.now(), updatedByName: player?.displayName ?? 'Demo player' });
      wiki.watchers.get(id)?.();
    },

    async listPatches() {
      return [...patches.values()];
    },
    async savePatch(p) {
      patches.set(p.name, p);
    },

    async saveLog(uid, log, existing) {
      const data = { ...log, uid, createdAt: existing?.createdAt ?? Date.now(), updatedAt: Date.now() };
      logs.set(log.matchId, data);
      return data;
    },
    async getDraft() {
      return draft;
    },
    async saveDraft(uid, log, { after, createdAt }) {
      draft = { after, log: { ...log, uid, createdAt: createdAt ?? Date.now(), updatedAt: Date.now() } };
      return draft;
    },
    async deleteDraft() {
      draft = null;
    },
    async moveLog(uid, fromMatchId, log) {
      if (fromMatchId === PENDING) draft = null;
      else logs.delete(fromMatchId);
      return this.saveLog(uid, log);
    },
  };
}
