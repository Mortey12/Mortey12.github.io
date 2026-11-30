// Fill in from Firebase console -> Project settings -> Your apps -> Web app.
// These values are public by design; access is protected by firestore.rules.
export const firebaseConfig = {
  apiKey: 'REPLACE_ME',
  authDomain: 'REPLACE_ME.firebaseapp.com',
  projectId: 'demo-tft', // 'demo-tft' = local emulator only
  appId: 'REPLACE_ME',
};

export const functionsRegion = 'europe-west1';

// Where the "Sign in with Discord" button goes. Same value as DISCORD_REDIRECT_URI
// in functions/.env.<project> when you use Firebase Hosting; otherwise the
// discordAuth function's own URL.
export const discordAuthUrl = '/tft/auth/discord';

// Local emulator is used automatically on localhost.
export const useEmulators = ['localhost', '127.0.0.1'].includes(location.hostname);
