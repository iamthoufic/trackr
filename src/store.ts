import { useCallback, useEffect, useMemo, useState } from 'react'
import { normalize, type Application } from './model'
import type { User } from 'firebase/auth'

export interface Store {
  apps: Application[]
  /** 'refused' means the server said no, which reloading or reconnecting won't fix. */
  state: 'loading' | 'ready' | 'error' | 'refused'
  /** Only for accounts: whether the server has everything shown here. */
  sync?: Sync
  add(list: Application[]): Promise<void>
  save(id: string, patch: Partial<Application>): Promise<void>
  remove(ids: string[]): Promise<void>
}

export type Sync = 'saved' | 'saving' | 'connecting' | 'offline-saving' | 'offline'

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
  const [pending, setPending] = useState(false)
  const [fromCache, setFromCache] = useState(true)
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const change = () => setOnline(navigator.onLine)
    addEventListener('online', change)
    addEventListener('offline', change)
    return () => { removeEventListener('online', change); removeEventListener('offline', change) }
  }, [])
  useEffect(() => {
    let stop = () => {}
    let gone = false
    // An empty offline copy may just mean the server hasn't answered yet, so give it time before saying there's nothing.
    const patience = setTimeout(() => setState((s) => (s === 'loading' ? 'ready' : s)), 12000)
    import('./cloud').then((c) => {
      if (gone) return
      stop = c.watchApplications(user.uid, (list, s) => {
        if (list) setApps(list)
        setPending(s.pending)
        setFromCache(s.fromCache)
        if (!s.empty || !s.fromCache || !navigator.onLine) setState('ready')
      }, (code) => setState(code === 'permission-denied' ? 'refused' : 'error'))
    }, () => setState('error'))
    return () => { gone = true; clearTimeout(patience); stop() }
  }, [user.uid])
  const sync: Sync = !online ? (pending ? 'offline-saving' : 'offline') : pending ? 'saving' : fromCache ? 'connecting' : 'saved'
  return useMemo(() => ({
    apps, state, sync,
    add: async (list) => (await import('./cloud')).addApplications(user.uid, list),
    save: async (id, patch) => (await import('./cloud')).saveApplication(user.uid, id, patch),
    remove: async (ids) => (await import('./cloud')).removeApplications(user.uid, ids),
  }), [apps, state, sync, user.uid])
}
