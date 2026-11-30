// Real backend: Firebase Auth (Discord via custom token), Firestore, Cloud Functions.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js';
import {
  getAuth, connectAuthEmulator, onAuthStateChanged, signInWithCustomToken, signOut,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js';
import {
  getFirestore, connectFirestoreEmulator, doc, onSnapshot, collection, query, where, orderBy,
  limit, getDocs, setDoc, serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js';
import {
  getFunctions, connectFunctionsEmulator, httpsCallable,
} from 'https://www.gstatic.com/firebasejs/13.3.0/firebase-functions.js';
import { firebaseConfig, functionsRegion, discordAuthUrl, useEmulators } from './config.js?v=202611300159';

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

    linkRiot: (riotId) => call('linkRiotId', { riotId }),
    unlinkRiot: () => call('unlinkRiotId', {}),
    setupBot: () => call('setupDiscordBot', {}),
    refresh: () => call('refreshMyGames', {}),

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

    async saveLog(uid, log, existing) {
      const data = {
        ...log,
        uid,
        createdAt: existing ? existing.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'logs', `${log.matchId}_${uid}`), data);
      return data;
    },
  };
}
