// Real backend: Firebase Auth (Discord via custom token), Firestore, Cloud Functions.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import {
  getAuth, connectAuthEmulator, onAuthStateChanged, signInWithCustomToken, signOut,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js';
import {
  getFirestore, connectFirestoreEmulator, doc, onSnapshot, collection, query, where, orderBy,
  limit, getDocs, getDoc, setDoc, deleteDoc, serverTimestamp, writeBatch,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';
import {
  getFunctions, connectFunctionsEmulator, httpsCallable,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-functions.js';
import { firebaseConfig, functionsRegion, discordAuthUrl, useEmulators } from './config.js?v=202612171632';
import { PENDING } from './draft.js?v=202612171632';

export function createFirebaseBackend() {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const fns = getFunctions(app, functionsRegion);
  if (useEmulators) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectFunctionsEmulator(fns, '127.0.0.1', 5001);
  }
  const call = (name, data) => httpsCallable(fns, name)(data).then((r) => r.data);

  return {
    isDev: useEmulators,

    /** Handles #token / #error from the Discord redirect, then reports the signed-in player. */
    async init(onUser, onError) {
      const hash = new URLSearchParams(location.hash.slice(1));
      if (hash.has('token') || hash.has('error')) {
        history.replaceState(null, '', location.pathname + location.search);
        if (hash.has('error')) onError(hash.get('error'));
        if (hash.has('token')) {
          try {
            await signInWithCustomToken(auth, hash.get('token'));
          } catch (e) {
            console.error('signInWithCustomToken failed', e);
            onError(`Login failed, please try again (${e.code ?? 'unknown error'}).`);
          }
        }
      }
      let stopPlayer = null;
      onAuthStateChanged(auth, async (user) => {
        stopPlayer?.();
        if (!user) return onUser(null);
        const { claims } = await user.getIdTokenResult();
        stopPlayer = onSnapshot(
          doc(db, 'players', user.uid),
          (snap) => onUser({ uid: user.uid, isAdmin: claims.admin === true, ...(snap.data() ?? {}) }),
          (err) => onError(err.code === 'permission-denied' ? 'Your account is not a member.' : err.message),
        );
      });
    },

    login() {
      location.href = discordAuthUrl;
    },
    async devLogin(name) {
      const { token } = await call('devLogin', { name });
      await signInWithCustomToken(auth, token);
    },
    devSeed: () => call('devSeedGames', {}),
    logout: () => signOut(auth),

    linkRiot: (riotId, server) => call('linkRiotId', { riotId, server }),
    unlinkRiot: () => call('unlinkRiotId', {}),
    setupBot: () => call('setupDiscordBot', {}),
    refresh: () => call('refreshMyGames', {}),
    /** -> { id } of the new Linear issue, like "BOT-12". */
    sendReport: (report) => call('sendReport', report),

    async listGames(uid) {
      const q = query(
        collection(db, 'matches'),
        where('memberUids', 'array-contains', uid),
        orderBy('gameDatetime', 'desc'),
        limit(30),
      );
      return (await getDocs(q)).docs.map((d) => d.data());
    },

    async listLogs(uid) {
      const q = query(collection(db, 'logs'), where('uid', '==', uid), limit(200));
      return new Map((await getDocs(q)).docs.map((d) => [d.get('matchId'), d.data()]));
    },

    /** Newest games and logs from everyone, for the Group table. Capped to keep reads low. */
    async listGroup() {
      const [players, matches, logs] = await Promise.all([
        getDocs(collection(db, 'players')),
        getDocs(query(collection(db, 'matches'), orderBy('gameDatetime', 'desc'), limit(150))),
        getDocs(query(collection(db, 'logs'), orderBy('createdAt', 'desc'), limit(400))),
      ]);
      return {
        players: players.docs.map((d) => ({ uid: d.id, ...d.data() })),
        matches: matches.docs.map((d) => d.data()),
        logs: logs.docs.map((d) => d.data()),
      };
    },

    /** Everything the group-findings export needs. Members can read all of it (firestore.rules). */
    async exportSource(sinceMs) {
      const matchQuery = sinceMs
        ? query(collection(db, 'matches'), where('gameDatetime', '>=', sinceMs), orderBy('gameDatetime', 'desc'))
        : query(collection(db, 'matches'), orderBy('gameDatetime', 'desc'));
      const [players, matches, logs, metaSnapshots] = await Promise.all([
        getDocs(collection(db, 'players')),
        getDocs(matchQuery),
        getDocs(collection(db, 'logs')),
        getDocs(collection(db, 'metaSnapshots')),
      ]);
      const rows = (snap, withId) => snap.docs.map((d) => (withId ? { uid: d.id, ...d.data() } : d.data()));
      return {
        players: rows(players, true),
        matches: rows(matches),
        logs: rows(logs),
        metaSnapshots: metaSnapshots.docs.map((d) => ({ id: d.id, ...d.data() })),
      };
    },

    // ---- Wiki: pages are rebuilt in the browser and shared; notes are shared and versioned.
    async wikiState() {
      const snap = await getDoc(doc(db, 'wikiMeta', 'state'));
      return snap.exists() ? snap.data() : null;
    },
    async wikiPage(id) {
      const snap = await getDoc(doc(db, 'wikiPages', id));
      return snap.exists() ? snap.data() : null;
    },
    /** pages: [{ id, path, title, type, md }]. Removes pages the new build no longer has. */
    async publishWiki(pages, { builtBy, games }) {
      const old = (await this.wikiState())?.paths ?? [];
      const ids = new Set(pages.map((p) => p.id));
      const ops = [
        ...pages.map((p) => (b) => b.set(doc(db, 'wikiPages', p.id), { path: p.path, title: p.title, type: p.type, md: p.md, builtAt: serverTimestamp() })),
        ...old.filter((id) => !ids.has(id)).map((id) => (b) => b.delete(doc(db, 'wikiPages', id))),
      ];
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(db);
        ops.slice(i, i + 400).forEach((op) => op(b));
        await b.commit();
      }
      await setDoc(doc(db, 'wikiMeta', 'state'), { builtAt: serverTimestamp(), builtBy, games, paths: [...ids] });
    },
    /** Ids of pages that have notes. */
    async notedPages() {
      const snap = await getDocs(collection(db, 'wikiNotes'));
      return snap.docs.filter((d) => d.data().text?.trim()).map((d) => d.id);
    },
    /** Live note for a page: calls back with { text, version, updatedAt, updatedByName } or null. */
    watchNote(id, cb) {
      return onSnapshot(doc(db, 'wikiNotes', id), (snap) => cb(snap.exists() ? snap.data() : null), () => cb(null));
    },
    /** Throws { code: 'conflict' } when someone saved since `baseVersion`. */
    async saveNote(id, text, baseVersion, me) {
      try {
        await setDoc(doc(db, 'wikiNotes', id), {
          text, version: baseVersion + 1, updatedAt: serverTimestamp(), updatedBy: me.uid, updatedByName: (me.displayName ?? 'Member').slice(0, 60),
        });
      } catch (e) {
        if (e.code === 'permission-denied') throw Object.assign(new Error('conflict'), { code: 'conflict' });
        throw e;
      }
    },

    // ---- Patches admins added or edited (patches.js has the built-in ones).
    async listPatches() {
      return (await getDocs(collection(db, 'patches'))).docs.map((d) => d.data());
    },
    savePatch: (p) => setDoc(doc(db, 'patches', p.name), { ...p, updatedAt: serverTimestamp() }),

    async saveLog(uid, log, existing) {
      const data = {
        ...log,
        uid,
        createdAt: existing ? existing.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      const ref = doc(db, 'logs', `${log.matchId}_${uid}`);
      await setDoc(ref, data);
      return (await getDoc(ref)).data(); // with the real createdAt, which the next edit must send back
    },

    /** The log that waits for its game: { log, after } or null. */
    async getDraft(uid) {
      return (await getDoc(doc(db, 'drafts', uid))).data() ?? null;
    },
    async saveDraft(uid, log, { after, createdAt }) {
      const ref = doc(db, 'drafts', uid);
      await setDoc(ref, { after, log: { ...log, uid, createdAt: createdAt ?? serverTimestamp(), updatedAt: serverTimestamp() } });
      return (await getDoc(ref)).data();
    },
    deleteDraft: (uid) => deleteDoc(doc(db, 'drafts', uid)),

    /** Puts the log on another game and removes it from the old one (or the draft), both or neither. */
    async moveLog(uid, fromMatchId, log) {
      const ref = doc(db, 'logs', `${log.matchId}_${uid}`);
      const batch = writeBatch(db);
      batch.set(ref, { ...log, uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      batch.delete(fromMatchId === PENDING ? doc(db, 'drafts', uid) : doc(db, 'logs', `${fromMatchId}_${uid}`));
      await batch.commit();
      return (await getDoc(ref)).data();
    },
  };
}
