import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDocs, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, it } from 'vitest'
import { newApplication } from '../src/model'

let env: RulesTestEnvironment
beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-job-tracker', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(() => env?.cleanup())

const { id: _id, ...data } = newApplication({ company: 'Acme', role: 'Dev' })
const db = (uid?: string) => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).firestore()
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
    await assertFails(setDoc(ref(who, 'ann'), data))
    await assertFails(deleteDoc(ref(who, 'ann')))
  }
})
it('rejects bad data', async () => {
  await assertFails(setDoc(ref('ann', 'ann'), { ...data, extra: 1 }))
  await assertFails(setDoc(ref('ann', 'ann'), { ...data, status: 'nope' }))
  await assertFails(setDoc(ref('ann', 'ann'), { ...data, notes: 'x'.repeat(20001) }))
})
it('blocks everything outside applications', async () => {
  await assertFails(setDoc(doc(db('ann'), 'other/x'), { a: 1 }))
})
