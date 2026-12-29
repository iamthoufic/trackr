import { initializeApp } from 'firebase/app'
import {
  browserLocalPersistence, browserSessionPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, getAuth, GoogleAuthProvider, onAuthStateChanged,
  sendPasswordResetEmail, signInWithEmailAndPassword, setPersistence, signInWithPopup, signOut, type User,
} from 'firebase/auth'
import {
  clearIndexedDbPersistence, collection, connectFirestoreEmulator, deleteField, doc, getDocsFromServer, initializeFirestore,
  onSnapshot, persistentLocalCache, persistentMultipleTabManager, terminate, updateDoc, waitForPendingWrites, writeBatch,
} from 'firebase/firestore'
import { firebaseConfig, useEmulators } from './config'
import { normalize, type Application } from './model'

const app = initializeApp(firebaseConfig)
const auth = getAuth(app)
const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

/** Stay signed in until this many days pass without a visit. */
const AWAY_DAYS = 30
const SEEN = 'jt.seen'
/** Set while someone chose not to stay signed in on this device. */
const SHARED = 'jt.shared-device'
export const EXPIRED = 'jt.expired'

function awayTooLong(user: User) {
  const seen = Math.max(Number(localStorage.getItem(SEEN)) || 0, Date.parse(user.metadata.lastSignInTime ?? '') || 0)
  return seen > 0 && Date.now() - seen > AWAY_DAYS * 864e5
}

export function watchUser(fn: (u: User | null) => void) {
  let first = true
  let leaving = false
  let current: User | null = null
  const back = () => {
    if (document.visibilityState !== 'visible' || !current) return
    if (awayTooLong(current)) location.reload()
    else localStorage.setItem(SEEN, String(Date.now()))
  }
  document.addEventListener('visibilitychange', back)
  const stop = onAuthStateChanged(auth, async (user) => {
    if (leaving) return // the page is about to reload
    if (user && awayTooLong(user)) {
      leaving = true
      sessionStorage.setItem(EXPIRED, '1')
      if (await leave()) return // reloads; stays signed in if edits are still waiting to upload
      leaving = false
      sessionStorage.removeItem(EXPIRED)
    }
    // Closing the tab on a shared device signs out, so clear the offline copy before the next person starts.
    if (first && !user && localStorage.getItem(SHARED)) {
      await clearIndexedDbPersistence(db).then(() => localStorage.removeItem(SHARED), () => {})
    }
    first = false
    current = user
    if (user) localStorage.setItem(SEEN, String(Date.now()))
    fn(user)
  })
  return () => { document.removeEventListener('visibilitychange', back); stop() }
}

/** Call before signing in. When not staying, closing the tab signs out. */
export async function staySignedIn(stay: boolean) {
  await setPersistence(auth, stay ? browserLocalPersistence : browserSessionPersistence)
  if (stay) localStorage.removeItem(SHARED)
  else localStorage.setItem(SHARED, '1')
}
export const signInGoogle = () => signInWithPopup(auth, new GoogleAuthProvider())
export const signInEmail = (email: string, pw: string) => signInWithEmailAndPassword(auth, email, pw)
export const signUpEmail = (email: string, pw: string) => createUserWithEmailAndPassword(auth, email, pw)
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email)

const list = (uid: string) => collection(db, 'users', uid, 'applications')

/** `apps` is null when only the sync status changed. */
export function watchApplications(
  uid: string,
  next: (apps: Application[] | null, status: { pending: boolean; fromCache: boolean; empty: boolean }) => void,
  fail: (code: string) => void,
) {
  let first = true
  return onSnapshot(list(uid), { includeMetadataChanges: true }, (s) => {
    const changed = first || s.docChanges().length > 0
    first = false
    next(changed ? s.docs.map((d) => normalize(d.data(), d.id)) : null, {
      pending: s.metadata.hasPendingWrites, fromCache: s.metadata.fromCache, empty: s.empty,
    })
  }, (e) => fail(e.code))
}

const chunks = <T,>(all: T[], n = 400) => Array.from({ length: Math.ceil(all.length / n) }, (_, i) => all.slice(i * n, i * n + n))

export async function addApplications(uid: string, apps: Application[]) {
  await Promise.all(chunks(apps).map((part) => {
    const batch = writeBatch(db)
    for (const { id, website, logo, ...data } of part) {
      batch.set(doc(list(uid), id), { ...data, ...(website && { website }), ...(logo && { logo }) })
    }
    return batch.commit()
  }))
}
export async function saveApplication(uid: string, id: string, patch: Partial<Application>) {
  const { id: _, ...data } = patch
  // These two are left out when empty, so older records and new ones look the same.
  const blank = Object.fromEntries((['website', 'logo'] as const).filter((k) => data[k] === '').map((k) => [k, deleteField()]))
  await updateDoc(doc(list(uid), id), { ...data, ...blank, updatedAt: Date.now() })
}
export async function removeApplications(uid: string, ids: string[]) {
  await Promise.all(chunks(ids).map((part) => {
    const batch = writeBatch(db)
    for (const id of part) batch.delete(doc(list(uid), id))
    return batch.commit()
  }))
}

/** Leave nothing readable behind on a shared computer. */
async function forgetDevice() {
  await terminate(db)
  await clearIndexedDbPersistence(db).catch(() => {}) // still open in another tab
  location.reload()
}

/** False when some edits haven't reached the server yet; pass force to drop them. */
export async function leave(force = false): Promise<boolean> {
  if (!force) {
    const synced = await Promise.race([
      waitForPendingWrites(db).then(() => true),
      new Promise<boolean>((r) => setTimeout(() => r(false), 3000)),
    ])
    if (!synced) return false
  }
  await signOut(auth)
  await forgetDevice()
  return true
}

/** Deletes every application and then the account itself. */
export async function deleteAccount() {
  const user = auth.currentUser
  if (!user) return
  // Firebase refuses to delete an account after an old sign-in. Check first, so data never goes without the account.
  if (Date.now() - Date.parse(user.metadata.lastSignInTime ?? '') > 4 * 60e3) {
    throw Object.assign(new Error(), { code: 'auth/requires-recent-login' })
  }
  const all = await getDocsFromServer(list(user.uid))
  await removeApplications(user.uid, all.docs.map((d) => d.id))
  await deleteUser(user)
  await forgetDevice()
}
