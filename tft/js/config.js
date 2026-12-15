// Firebase web config for project "bot8-logbook" (Firebase console -> Project settings -> Your apps).
// These values are public by design; access is protected by firestore.rules.

// Local emulator is used automatically on localhost, under the fake project id "demo-tft",
// so local testing never touches the real project.
export const useEmulators = ['localhost', '127.0.0.1'].includes(location.hostname);

const realConfig = {
  apiKey: 'AIzaSyAiHP37ob38JKJM9pyzo9Ik8rO6-26yPNQ',
  authDomain: 'bot8-logbook.firebaseapp.com',
  projectId: 'bot8-logbook',
  storageBucket: 'bot8-logbook.firebasestorage.app',
  messagingSenderId: '958569987974',
  appId: '1:958569987974:web:df9a6a58ed1d5f32457607',
};

export const firebaseConfig = useEmulators
  ? { apiKey: 'demo-key', authDomain: 'demo-tft.firebaseapp.com', projectId: 'demo-tft', appId: 'demo-app' }
  : realConfig;

export const functionsRegion = 'europe-west1';

// Where the "Sign in with Discord" button goes. Same value as DISCORD_REDIRECT_URI
// in functions/.env.bot8-logbook when you use Firebase Hosting; otherwise the
// discordAuth function's own URL.
export const discordAuthUrl = 'https://bot8-logbook.web.app/tft/auth/discord';

// Addresses that run the real backend. Any other address shows the demo; ?demo always does.
// Discord login returns to SITE_URL (functions/.env.bot8-logbook), whichever address it started from.
const liveHosts = ['mstene.no', 'www.mstene.no', 'bot8-logbook.web.app', 'bot8-logbook.firebaseapp.com'];
export const backendLive = liveHosts.includes(location.hostname);
