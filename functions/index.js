const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

initializeApp();
const bootstrapKey = defineSecret('VETCARE_BOOTSTRAP_KEY');
const db = getFirestore();

async function sincronizarNomeNasConsultas(collectionName, tutorId, newName, appointmentField) {
  const appointments = await db.collection(collectionName)
    .where('tutorId', '==', tutorId)
    .get();

  // Firestore batches are limited to 500 writes; keep some space below the limit.
  let batch = db.batch();
  let pending = 0;
  for (const appointment of appointments.docs) {
    batch.update(appointment.ref, { [appointmentField]: newName });
    pending++;
    if (pending === 450) {
      await batch.commit();
      batch = db.batch();
      pending = 0;
    }
  }
  if (pending > 0) await batch.commit();
}

// Portuguese collection/field names used by the supplied schema.
exports.sincronizarNomeTutor = onDocumentUpdated({ document: 'tutores/{tutorId}', region: 'southamerica-east1' }, async event => {
  const antes = event.data?.before.data();
  const depois = event.data?.after.data();
  if (!antes || !depois || antes.nome === depois.nome) return;
  await sincronizarNomeNasConsultas('agendamentos', event.params.tutorId, depois.nome, 'tutorNome');
});

// English collection/field names used by the VetCare web interface.
exports.syncTutorName = onDocumentUpdated({ document: 'tutors/{tutorId}', region: 'southamerica-east1' }, async event => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || before.name === after.name) return;
  await sincronizarNomeNasConsultas('appointments', event.params.tutorId, after.name, 'tutorName');
  await sincronizarNomeNasConsultas('pets', event.params.tutorId, after.name, 'tutorName');
});

// Self-registration creates a client profile; staff access is provisioned by clinic administrators.
exports.registerClinicUser = onCall({ region: 'southamerica-east1' }, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Entre na conta antes de continuar.');
  const name = (typeof request.data?.name === 'string' ? request.data.name.trim() : '')
    || request.auth.token.name
    || request.auth.token.email?.split('@')[0]
    || '';
  if (name.length < 2) throw new HttpsError('invalid-argument', 'Informe seu nome completo.');
  const ref = db.doc(`usuarios/${request.auth.uid}`);
  const legacyRef = db.doc(`users/${request.auth.uid}`);
  await db.runTransaction(async tx => {
    const existing = await tx.get(ref);
    const legacy = await tx.get(legacyRef);
    const oldProfile = existing.exists ? existing.data() : legacy.exists ? legacy.data() : {};
    const isAdmin = request.auth.token.admin === true;
    const profile = {
      uid: request.auth.uid,
      nome: oldProfile.nome || oldProfile.name || name,
      email: request.auth.token.email || oldProfile.email || '',
      perfil: isAdmin ? 'admin' : (oldProfile.perfil === 'staff' ? 'staff' : 'client'),
      dataCriacao: oldProfile.dataCriacao || oldProfile.createdAt || FieldValue.serverTimestamp(),
      active: oldProfile.active !== false
    };
    const isComplete = existing.exists
      && existing.data().uid === profile.uid
      && existing.data().nome
      && existing.data().email
      && existing.data().perfil === profile.perfil
      && existing.data().dataCriacao
      && existing.data().active === profile.active;
    if (!isComplete) tx.set(ref, profile, { merge: true });
  });
  return { ok: true };
});

exports.bootstrapFirstAdmin = onCall({ region: 'southamerica-east1', secrets: [bootstrapKey] }, async request => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Entre na conta antes de continuar.');
  if (!request.data?.bootstrapKey || request.data.bootstrapKey !== bootstrapKey.value())
    throw new HttpsError('permission-denied', 'Chave administrativa inválida.');
  const uid = request.auth.uid;
  const lock = db.doc('system/adminBootstrap');
  await db.runTransaction(async tx => {
    const state = await tx.get(lock);
    if (state.exists && state.data().completed) throw new HttpsError('already-exists', 'A conta administradora já foi configurada.');
    tx.set(lock, { completed: true, uid, completedAt: FieldValue.serverTimestamp() });
  });
  await getAuth().setCustomUserClaims(uid, { admin: true });
  await db.doc(`usuarios/${uid}`).set({ uid, nome: request.auth.token.name || request.auth.token.email || 'Administrador', email: request.auth.token.email || '', perfil: 'admin', active: true, dataCriacao: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  return { ok: true };
});

exports.createClinicUser = onCall({ region: 'southamerica-east1' }, async request => {
  if (!request.auth?.token?.admin) throw new HttpsError('permission-denied', 'Somente administradores podem criar usuários.');
  const { email, password, name, role } = request.data || {};
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 6 || typeof name !== 'string' || name.trim().length < 2 || !['staff', 'admin'].includes(role))
    throw new HttpsError('invalid-argument', 'Confira nome, e-mail e senha com pelo menos 6 caracteres.');
  try {
    const user = await getAuth().createUser({ email: email.trim(), password, displayName: name.trim() });
    await getAuth().setCustomUserClaims(user.uid, role === 'admin' ? { admin: true } : {});
    await db.doc(`usuarios/${user.uid}`).set({ uid: user.uid, nome: name.trim(), email: email.trim(), perfil: role, active: true, dataCriacao: FieldValue.serverTimestamp(), createdBy: request.auth.uid });
    return { uid: user.uid };
  } catch (error) {
    if (error.code === 'auth/email-already-exists') throw new HttpsError('already-exists', 'Já existe uma conta com esse e-mail.');
    throw new HttpsError('internal', 'Não foi possível criar a conta.');
  }
});

exports.updateClinicUser = onCall({ region: 'southamerica-east1' }, async request => {
  if (!request.auth?.token?.admin) throw new HttpsError('permission-denied', 'Somente administradores podem atualizar usuários.');
  const { uid, email, name, role, active } = request.data || {};
  if (typeof uid !== 'string' || uid === request.auth.uid || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || typeof name !== 'string' || name.trim().length < 2 || !['staff', 'admin'].includes(role) || typeof active !== 'boolean')
    throw new HttpsError('invalid-argument', 'Confira os dados do usuário.');
  try {
    await getAuth().updateUser(uid, { email: email.trim(), displayName: name.trim(), disabled: !active });
    await getAuth().setCustomUserClaims(uid, role === 'admin' ? { admin: true } : {});
    await db.doc(`usuarios/${uid}`).set({ uid, nome: name.trim(), email: email.trim(), perfil: role, active, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { ok: true };
  } catch (error) {
    if (error.code === 'auth/user-not-found') throw new HttpsError('not-found', 'Usuário não encontrado.');
    throw new HttpsError('internal', 'Não foi possível atualizar a conta.');
  }
});
