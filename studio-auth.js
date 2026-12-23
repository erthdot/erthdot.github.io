import { browserSessionPersistence, connectAuthEmulator, getAuth, setPersistence, onIdTokenChanged, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, reload, getIdToken, signOut as clearAuth } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { doc, getDocFromServer } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { app, db, localDemo } from './studio-firebase.js';
export { app };
const auth = getAuth(app);
if (localDemo) connectAuthEmulator(auth, 'http://127.0.0.1:9099');
const persistenceReady = setPersistence(auth,browserSessionPersistence);
export async function signIn(email,password){
  await persistenceReady;
  return (await signInWithEmailAndPassword(auth,email,password)).user;
}
export async function signInGoogle() {
  await persistenceReady;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return (await signInWithPopup(auth,provider)).user;
}
export async function signOut(){await clearAuth(auth);}
export function observe(callback){return onIdTokenChanged(auth,callback);}
export async function isAdmin(user){
  if (!user || auth.currentUser?.uid !== user.uid) return false;
  try {
    const access = await getDocFromServer(doc(db,'studioAccess','owner'));
    return auth.currentUser?.uid === user.uid && user.emailVerified && access.exists() && Array.isArray(access.data().emails) && access.data().emails.includes(String(user.email || "").toLowerCase());
  } catch (err) {
    if (err.code === 'permission-denied') return false;
    throw err;
  }
}

export async function registerPreviewClient(email,password){
  await persistenceReady;
  return (await createUserWithEmailAndPassword(auth,email,password)).user;
}
export async function sendPreviewVerification(user,returnUrl){
  return sendEmailVerification(user,{url:returnUrl});
}
export async function refreshPreviewAccount(user){
  await reload(user);
  await getIdToken(user,true);
  return user;
}
