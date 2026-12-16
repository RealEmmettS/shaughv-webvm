import { initializeApp } from 'firebase/app'
import { getAuth, signOut, onAuthStateChanged } from 'firebase/auth'
import { getFirestore, collection, onSnapshot, setDoc, doc } from 'firebase/firestore'
const app = initializeApp(JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG))
export const auth = getAuth(app)
const db = getFirestore(app)
export const observe = (fn) => onAuthStateChanged(auth, fn)
export const watch = (uid, fn, onError) =>
  onSnapshot(collection(db, 'learners', uid, 'lessons'), (snapshot) => fn(snapshot.docs), onError)
export const save = (uid, data) => setDoc(doc(db, 'learners', uid, 'lessons', String(data.lesson)), data)
export const logout = () => signOut(auth)
