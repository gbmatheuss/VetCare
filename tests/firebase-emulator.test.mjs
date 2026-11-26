import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, inMemoryPersistence, initializeAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, initializeFirestore, serverTimestamp, setDoc } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

const config = {
  apiKey: 'demo-api-key',
  authDomain: 'vetcare-67c41.firebaseapp.com',
  projectId: 'vetcare-67c41',
  appId: 'demo-vetcare'
};

test('VetCare Auth, profile recovery, Firestore rules, and logout/login flow', async () => {
  const app = initializeApp(config, `vetcare-emulator-${Date.now()}`);
  const auth = initializeAuth(app, { persistence: inMemoryPersistence });
  const db = initializeFirestore(app, {});
  const functions = getFunctions(app, 'southamerica-east1');
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);

  const registerProfile = httpsCallable(functions, 'registerClinicUser');
  const email = `vetcare-test-${Date.now()}@example.test`;
  const password = 'bere@1603';
  const account = await createUserWithEmailAndPassword(auth, email, password);
  const uid = account.user.uid;
  assert.ok(uid, 'Authentication returned a UID');

  // The Authentication account exists first; profile recovery must not create another account.
  let profileRef = doc(db, 'usuarios', uid);
  assert.equal((await getDoc(profileRef)).exists(), false);
  await registerProfile({ name: 'Conta de teste' });
  let profile = await getDoc(profileRef);
  assert.equal(profile.exists(), true);
  assert.deepEqual(
    ['uid', 'nome', 'email', 'perfil', 'dataCriacao'].filter(field => field in profile.data()).sort(),
    ['dataCriacao', 'email', 'nome', 'perfil', 'uid']
  );
  assert.equal(profile.data().uid, uid);
  assert.equal(profile.data().perfil, 'client');
  assert.equal(profile.data().email, email);
  assert.ok(profile.data().dataCriacao);

  // Profile creation is idempotent and the client cannot grant itself admin.
  await registerProfile({ name: 'Tentativa de duplicação' });
  profile = await getDoc(profileRef);
  assert.equal(profile.data().nome, 'Conta de teste');
  await assert.rejects(setDoc(profileRef, { uid, perfil: 'admin' }), /permission-denied/i);

  // Self-registered clients can create a private booking request, but cannot access clinic records.
  const smokeTutor = doc(db, 'tutors', `emulator-${uid}`);
  await assert.rejects(setDoc(smokeTutor, { name: 'Pet test fixture' }), /permission-denied/i);
  const requestRef = doc(db, 'bookingRequests', `request-${uid}`);
  await setDoc(requestRef, { ownerUid: uid, email, tutorName: 'Conta de teste', phone: '11999999999', petName: 'Luna', species: 'Cachorro', startsAt: '2026-12-01T10:00', reason: 'Consulta', vetId: 'dr-rafael-costa', status: 'pending', createdAt: new Date() });
  assert.equal((await getDoc(requestRef)).exists(), true);

  // Wrong password is rejected; logout and a fresh login keep the same UID/profile.
  await assert.rejects(signInWithEmailAndPassword(auth, email, 'senha-incorreta'), /invalid-credential|wrong-password/i);
  await signOut(auth);
  await signInWithEmailAndPassword(auth, email, password);
  assert.equal(auth.currentUser.uid, uid);
  assert.equal((await getDoc(profileRef)).data().uid, uid);

  // Another authenticated user cannot read someone else's profile, and an unauthenticated client cannot read clinic data.
  const second = await createUserWithEmailAndPassword(auth, `vetcare-recovery-${Date.now()}@example.test`, password);
  await assert.rejects(getDoc(profileRef), /permission-denied/i);
  const secondProfileRef = doc(db, 'usuarios', second.user.uid);
  assert.equal((await getDoc(secondProfileRef)).exists(), false);
  await setDoc(secondProfileRef, { uid: second.user.uid, nome: 'Conta regularizada', email: second.user.email, perfil: 'client', active: true, dataCriacao: serverTimestamp() });
  assert.equal((await getDoc(secondProfileRef)).data().perfil, 'client');
  await assert.rejects(setDoc(secondProfileRef, { uid: second.user.uid, nome: 'Tentativa de admin', email: second.user.email, perfil: 'admin', active: true, dataCriacao: serverTimestamp() }), /permission-denied/i);
  await assert.rejects(getDoc(requestRef), /permission-denied/i);
  await signOut(auth);
  await assert.rejects(getDocs(collection(db, 'tutors')), /permission-denied/i);
  await assert.rejects(setDoc(doc(db, 'bookingRequests', 'anonymous'), { ownerUid: uid }), /permission-denied/i);

  await deleteApp(app);
});
