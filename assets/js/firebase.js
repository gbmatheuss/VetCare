import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAnalytics, isSupported } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-analytics.js';
import { connectAuthEmulator, getAuth } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { connectFirestoreEmulator, getFirestore } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { connectFunctionsEmulator, getFunctions } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js';

// Firebase web settings are public identifiers. Access to data is enforced by Authentication and Firestore Rules.
export const firebaseConfig = {
  apiKey: 'AIzaSyB4pgEstxjiD_BvAzo3YUKF5zczErlPnDo',
  authDomain: 'vetcare-67c41.firebaseapp.com',
  projectId: 'vetcare-67c41',
  storageBucket: 'vetcare-67c41.firebasestorage.app',
  messagingSenderId: '271967082761',
  appId: '1:271967082761:web:ae9c9ce54dee8a43fd9bd8',
  measurementId: 'G-37XR4Y7MZB'
};
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app, 'southamerica-east1');
const useEmulators = new URLSearchParams(location.search).get('emulator') === 'true';
if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
} else {
  isSupported().then(ok => { if (ok) getAnalytics(app); }).catch(() => {});
}
