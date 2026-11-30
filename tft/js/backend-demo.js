// Demo backend (?demo in the URL): fake data in memory, nothing leaves the browser.
import { fakeMatches } from './fake.js?v=202611300159';

export function createDemoBackend() {
  const puuid = 'demo-puuid';
  let player = null;
  let notify = () => {};
  const logs = new Map();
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
    async linkRiot(riotId) {
      await wait(400);
      const [gameName, tagLine] = riotId.split('#');
      // Pretend the last background import ran 10 minutes ago.
      player = { ...player, riot: { gameName, tagLine, puuid, lastImportAt: Date.now() - 10 * 60 * 1000 } };
      emit();
      return { gameName, tagLine, imported: matches.length };
    },
    async setupBot() {
      await wait(300);
      return { ok: true };
    },
    async unlinkRiot() {
      player = { ...player, riot: null };
      emit();
      return { ok: true };
    },
    async refresh() {
      await wait(400);
      player = { ...player, riot: { ...player.riot, lastImportAt: Date.now() } };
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
    async exportSource(sinceMs) {
      return {
        players: player?.riot ? [{ uid: player.uid, riot: { puuid } }] : [],
        matches: matches.filter((m) => !sinceMs || m.gameDatetime >= sinceMs),
        logs: [...logs.values()],
        metaSnapshots: [],
      };
    },
    async saveLog(uid, log, existing) {
      const data = { ...log, uid, createdAt: existing?.createdAt ?? Date.now(), updatedAt: Date.now() };
      logs.set(log.matchId, data);
      return data;
    },
  };
}
