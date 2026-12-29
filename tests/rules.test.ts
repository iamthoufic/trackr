import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, collectionGroup, deleteDoc, deleteField, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, it } from 'vitest'
import { newApplication } from '../src/model'

let env: RulesTestEnvironment
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-trackr', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(() => env?.cleanup())

const { id: _id, website: _w, logo: _l, ...data } = newApplication({ company: 'Acme', role: 'Dev' })
const db = (uid?: string, provider: 'password' | 'google.com' | 'anonymous' = 'password') => (uid ? env.authenticatedContext(uid, { firebase: { sign_in_provider: provider, identities: {} } }) : env.unauthenticatedContext()).firestore()
const ref = (as: string | undefined, owner: string) => doc(db(as), `users/${owner}/applications/a1`)

it('lets owners create, list, update and delete', async () => {
  await assertSucceeds(setDoc(ref('ann', 'ann'), data))
  await assertSucceeds(getDocs(collection(db('ann'), 'users/ann/applications')))
  await assertSucceeds(updateDoc(ref('ann', 'ann'), { status: 'offer' }))
  await assertSucceeds(deleteDoc(ref('ann', 'ann')))
})
it('blocks other people and visitors', async () => {
  await assertSucceeds(setDoc(ref('ann', 'ann'), data))
  for (const who of ['bob', undefined]) {
    await assertFails(getDocs(collection(db(who), 'users/ann/applications')))
    await assertFails(getDoc(ref(who, 'ann')))
    await assertFails(updateDoc(ref(who, 'ann'), { notes: 'changed' }))
    await assertFails(setDoc(ref(who, 'ann'), data))
    await assertFails(deleteDoc(ref(who, 'ann')))
  }
})
it('blocks searching across everyone at once', async () => {
  await assertFails(getDocs(collectionGroup(db('bob'), 'applications')))
  await assertFails(getDocs(collection(db('bob'), 'users')))
  await assertFails(getDoc(doc(db('bob'), 'users/ann')))
})
it('accepts Google accounts but not anonymous ones', async () => {
  await assertSucceeds(setDoc(doc(db('cat', 'google.com'), 'users/cat/applications/a1'), data))
  await assertFails(setDoc(doc(db('dan', 'anonymous'), 'users/dan/applications/a1'), data))
})
it('rejects bad data', async () => {
  await assertFails(setDoc(ref('ann', 'ann'), { ...data, extra: 1 }))
  await assertFails(setDoc(ref('ann', 'ann'), { ...data, status: 'nope' }))
  await assertFails(setDoc(ref('ann', 'ann'), { ...data, appliedOn: 'yesterday' }))
  await assertFails(setDoc(ref('ann', 'ann'), { ...data, notes: 'x'.repeat(20001) }))
})
it('accepts a website and a small picture as a logo, and nothing else', async () => {
  const logo = 'data:image/webp;base64,' + 'A'.repeat(39000)
  await assertSucceeds(setDoc(ref('ann', 'ann'), { ...data, website: 'acme.com', logo }))
  await assertSucceeds(updateDoc(ref('ann', 'ann'), { logo: 'none' }))
  await assertSucceeds(updateDoc(ref('ann', 'ann'), { logo: deleteField(), website: deleteField() }))
  await assertFails(updateDoc(ref('ann', 'ann'), { logo: 'https://example.com/track.png' }))
  await assertFails(updateDoc(ref('ann', 'ann'), { logo: 'data:image/svg+xml;base64,AAAA' }))
  await assertFails(updateDoc(ref('ann', 'ann'), { logo: logo + 'A'.repeat(2000) }))
})
it('blocks everything outside applications', async () => {
  await assertFails(setDoc(doc(db('ann'), 'other/x'), { a: 1 }))
})
