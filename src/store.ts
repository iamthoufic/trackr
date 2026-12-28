import { useCallback, useEffect, useMemo, useState } from 'react'
import { normalize, type Application } from './model'
import type { User } from 'firebase/auth'

export interface Store {
  apps: Application[]
  state: 'loading' | 'ready' | 'error'
  add(list: Application[]): Promise<void>
  save(id: string, patch: Partial<Application>): Promise<void>
  remove(ids: string[]): Promise<void>
}

const KEY = 'jt.applications'

export function readLocal(): Application[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((x) => x?.id).map((x) => normalize(x, String(x.id))) : []
  } catch {
    return []
  }
}
export const clearLocal = () => localStorage.removeItem(KEY)

/** Applications kept in this browser, in step across its tabs. */
export function useLocalStore(): Store {
  const [apps, setApps] = useState(readLocal)
  useEffect(() => {
    const sync = (e: StorageEvent) => { if (e.key === KEY || e.key === null) setApps(readLocal()) }
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])
  const change = useCallback(async (fn: (list: Application[]) => Application[]) => {
    const next = fn(readLocal())
    localStorage.setItem(KEY, JSON.stringify(next))
    setApps(next)
  }, [])
  return useMemo(() => ({
    apps, state: 'ready' as const,
    add: (list) => change((all) => [...all.filter((a) => !list.some((b) => b.id === a.id)), ...list]),
    save: (id, patch) => change((all) => all.map((a) => (a.id === id ? { ...a, ...patch, updatedAt: Date.now() } : a))),
    remove: (ids) => change((all) => all.filter((a) => !ids.includes(a.id))),
  }), [apps, change])
}

/** Applications in the signed-in person's account. */
export function useCloudStore(user: User): Store {
  const [apps, setApps] = useState<Application[]>([])
  const [state, setState] = useState<Store['state']>('loading')
  useEffect(() => {
    let stop = () => {}
    let gone = false
    import('./cloud').then((c) => {
      if (!gone) stop = c.watchApplications(user.uid, (list) => { setApps(list); setState('ready') }, () => setState('error'))
    }, () => setState('error'))
    return () => { gone = true; stop() }
  }, [user.uid])
  return useMemo(() => ({
    apps, state,
    add: async (list) => (await import('./cloud')).addApplications(user.uid, list),
    save: async (id, patch) => (await import('./cloud')).saveApplication(user.uid, id, patch),
    remove: async (ids) => (await import('./cloud')).removeApplications(user.uid, ids),
  }), [apps, state, user.uid])
}
