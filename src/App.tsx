import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { User } from 'firebase/auth'
import { Board } from './components/Board'
import { Calendar } from './components/Calendar'
import { LogoContext, shareLogos } from './components/CompanyLogo'
import { Detail, TypingContext } from './components/Detail'
import { Insights } from './components/Insights'
import { Table } from './components/Table'
import { Icon, Logo, Menu, Monogram } from './components/ui'
import { APP_NAME } from './config'
import { fromCsv, toCsv } from './csv'
import { moveTo, needsFollowUp, newApplication, relativeDay, SOURCES, today, TYPES, type Application, type Status } from './model'
import { isSample, samples } from './samples'
import { clearLocal, readLocal, type Store, type Sync } from './store'

const VIEWS = [{ id: 'board', label: 'Board' }, { id: 'table', label: 'Table' }, { id: 'calendar', label: 'Calendar' }, { id: 'insights', label: 'Insights' }] as const
type View = (typeof VIEWS)[number]['id']
interface Toast { text: string; action?: { label: string; run: () => void } }
const SYNC: Record<Sync, string> = {
  saved: 'All saved', saving: 'Saving…', connecting: 'Connecting…',
  offline: 'Offline', 'offline-saving': 'Offline. Will save when you reconnect',
}
const count = (n: number) => `${n} application${n === 1 ? '' : 's'}`

export function App({ store, user, onSignIn }: { store: Store; user?: User; onSignIn?: () => void }) {
  const { apps } = store
  const [view, setView] = useState<View>(() => VIEWS.find((v) => v.id === localStorage.getItem('jt.view'))?.id ?? 'board')
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [quietOnly, setQuietOnly] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Application | null>(null)
  const added = useRef(new Set<string>())
  const [toast, setToast] = useState<Toast | null>(null)
  const [localCount, setLocalCount] = useState(() => (user ? readLocal().filter((a) => !isSample(a)).length : 0))
  const [moving, setMoving] = useState(false)
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? '')
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const [webLogos, setWebLogos] = useState(() => localStorage.getItem('jt.web-logos') !== '0')
  const search = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => { document.title = APP_NAME }, [])
  useEffect(() => { localStorage.setItem('jt.view', view) }, [view])
  useEffect(() => { localStorage.setItem('jt.web-logos', webLogos ? '1' : '0') }, [webLogos])
  useEffect(() => {
    const q = matchMedia('(prefers-color-scheme: dark)')
    const change = () => setSystemDark(q.matches)
    q.addEventListener('change', change)
    return () => q.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 7000)
    return () => clearTimeout(t)
  }, [toast])

  // The store only knows about changes it has been handed, so also count text still being typed and saves just started.
  const [typing, setTyping] = useState(false)
  const [saves, setSaves] = useState(0)
  const sync: Sync | undefined = store.sync && (typing || saves > 0)
    ? (store.sync.startsWith('offline') ? 'offline-saving' : 'saving') : store.sync
  const unsaved = sync === 'saving' || sync === 'offline-saving'
  useEffect(() => {
    if (!unsaved) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [unsaved])

  const attempt = useCallback((work: Promise<unknown>) => {
    setSaves((n) => n + 1)
    work.catch((e: { code?: string }) => setToast({
      text: e?.code === 'permission-denied' ? 'The server refused that change, so it wasn’t saved.'
        : 'That change couldn’t be saved. Check your connection and storage, then try again.',
    })).finally(() => setSaves((n) => n - 1))
  }, [])

  const current = openId ? (apps.find((a) => a.id === openId) ?? (draft?.id === openId ? draft : null)) : null
  const isNew = Boolean(current && !apps.some((a) => a.id === current.id))
  const close = useCallback(() => setOpenId(null), [])
  // The back button closes the form instead of leaving the app.
  const formOpen = Boolean(current)
  const showing = useRef(formOpen)
  const goingBack = useRef(false)
  useEffect(() => {
    showing.current = formOpen
    if (goingBack.current) return
    if (formOpen && !history.state?.form) history.pushState({ form: true }, '')
    else if (!formOpen && history.state?.form) { goingBack.current = true; history.back() }
  }, [formOpen])
  useEffect(() => {
    const popped = () => {
      if (!goingBack.current) return history.state?.form ? undefined : close()
      goingBack.current = false
      if (showing.current) history.pushState({ form: true }, '') // another form was opened meanwhile
    }
    addEventListener('popstate', popped)
    return () => removeEventListener('popstate', popped)
  }, [close])
  const openNew = useCallback((status: Status = 'applied') => {
    const d = newApplication({ status })
    setDraft(d)
    setOpenId(d.id)
  }, [])

  // A new application is only stored once it has a role or company.
  function patch(id: string, p: Partial<Application>) {
    if (apps.some((a) => a.id === id) || added.current.has(id)) return attempt(store.save(id, p))
    if (draft?.id !== id) return
    const next = { ...draft, ...p }
    setDraft(next)
    if (next.role.trim() || next.company.trim()) { added.current.add(id); attempt(store.add([next])) }
  }
  function move(id: string, status: Status, order = Date.now()) {
    const app = apps.find((a) => a.id === id) ?? draft
    if (app) patch(id, { ...moveTo(app, status), order })
  }
  function remove(app: Application) {
    close()
    attempt(store.remove([app.id]))
    setToast({ text: `Deleted ${app.role || app.company}`, action: { label: 'Undo', run: () => attempt(store.add([app])) } })
  }

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    return apps.filter((a) => {
      if (type && a.type !== type) return false
      if (quietOnly && !needsFollowUp(a)) return false
      const text = [a.role, a.company, a.location, a.source, a.contact, a.nextLabel, a.notes].join(' ').toLowerCase()
      return words.every((w) => text.includes(w))
    })
  }, [apps, query, type, quietOnly])
  const logos = useMemo(() => ({ web: webLogos, shared: shareLogos(apps) }), [apps, webLogos])
  // The usual places first, then anything else this person has typed before.
  const sources = useMemo(() => {
    const mine = new Map(apps.map((a) => [a.source.trim().toLowerCase(), a.source.trim()]))
    for (const s of ['', ...SOURCES]) mine.delete(s.toLowerCase())
    if (current) mine.delete(current.source.trim().toLowerCase())
    return [...SOURCES, ...[...mine.values()].sort((a, b) => a.localeCompare(b))]
  }, [apps, current])
  const upcoming = useMemo(() => apps.filter((a) => a.nextOn && a.status !== 'closed').sort((a, b) => a.nextOn.localeCompare(b.nextOn)), [apps])
  const quiet = apps.filter((a) => needsFollowUp(a)).length
  const sampleIds = apps.filter(isSample).map((a) => a.id)
  const filtering = Boolean(query || type || quietOnly)
  const clear = () => { setQuery(''); setType(''); setQuietOnly(false) }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') { if (!document.querySelector('.card.lifted')) close(); return }
      if (document.querySelector('.detail') || (e.target as Element).closest('input,textarea,select')) return
      const v = VIEWS[Number(e.key) - 1]
      if (v) setView(v.id)
      else if (e.key === 'n') { e.preventDefault(); openNew() }
      else if (e.key === '/') { e.preventDefault(); search.current?.focus() }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [close, openNew])

  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + toCsv(apps)], { type: 'text/csv' }))
    a.download = `applications-${today()}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  async function upload(f?: File) {
    if (!f) return
    const { apps: list, unreadDates } = fromCsv(await f.text())
    if (!list.length) return setToast({ text: 'No applications found. The first row needs a Company or Role heading.' })
    attempt(store.add(list))
    setToast({
      text: `Imported ${count(list.length)}${unreadDates ? `. ${unreadDates} date${unreadDates === 1 ? '' : 's'} couldn’t be read and were left empty` : ''}`,
      action: { label: 'Undo', run: () => attempt(store.remove(list.map((a) => a.id))) },
    })
  }
  function pickTheme(t: string) {
    setTheme(t)
    if (t) { document.documentElement.dataset.theme = t; localStorage.setItem('jt.theme', t) }
    else { delete document.documentElement.dataset.theme; localStorage.removeItem('jt.theme') }
  }
  async function moveLocal() {
    setMoving(true)
    try {
      await store.add(readLocal().filter((a) => !isSample(a)))
      clearLocal()
      setLocalCount(0)
      setToast({ text: 'Moved to your account' })
    } catch { setToast({ text: 'Couldn’t move them yet. They’re still safe in this browser.' }) }
    finally { setMoving(false) }
  }
  async function signOut() {
    try {
      const { leave } = await import('./cloud')
      if (!(await leave()) && confirm('Some changes haven’t reached the server yet and would be lost. Sign out anyway?')) await leave(true)
    } catch { setToast({ text: 'Couldn’t sign out. Please try again.' }) }
  }
  async function deleteAccount() {
    if (!confirm(`Permanently delete your account and ${count(apps.length)}? This can’t be undone.`)) return
    try { await (await import('./cloud')).deleteAccount() } catch (e) {
      const recent = (e as { code?: string }).code === 'auth/requires-recent-login'
      setToast({ text: recent ? 'For your security, sign out and back in, then delete within a few minutes.' : 'Couldn’t finish deleting your account. Please try again.' })
    }
  }

  const dark = theme ? theme === 'dark' : systemDark
  const showSync = store.sync && store.state === 'ready'
  return (
    <LogoContext value={logos}>
    <div className="shell" inert={Boolean(current)}>
      <header className="top">
        <div className="brand"><Logo size={38} /><h1>{APP_NAME}</h1>{showSync && <span className="sync" data-sync={sync} role="status">{SYNC[sync!]}</span>}</div>
        <nav aria-label="Views">{VIEWS.map((v) => (
          <button key={v.id} aria-current={view === v.id ? 'page' : undefined} onClick={() => setView(v.id)}><Icon name={v.id} />{v.label}</button>))}</nav>
        <div className="tools">
          <div className="search"><Icon name="search" /><input ref={search} id="search" type="search" placeholder="Search" aria-label="Search applications" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          <select id="type-filter" className="filter" aria-label="Filter by type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>{TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          {onSignIn && <button className="button sign-in" onClick={onSignIn}>Sign in</button>}
          <button className="button primary" aria-label="New application" onClick={() => openNew()}><Icon name="plus" /><span>New</span></button>
          <button className="icon-button theme-toggle" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'} onClick={() => pickTheme(dark ? 'light' : 'dark')}><Icon name={dark ? 'sun' : 'moon'} /></button>
          <Menu label={user ? 'Account and settings' : 'Settings'} icon={user ? <Monogram name={user.email ?? 'You'} /> : <Icon name="more" />}>
            {user ? <p className="menu-note">Signed in as {user.email}</p> : <p className="menu-note">Saved in this browser only</p>}
            <button data-close onClick={() => file.current?.click()}>Import from CSV</button>
            <button data-close onClick={download} disabled={!apps.length}>Export to CSV</button>
            <label className="menu-row" htmlFor="theme">Theme<select id="theme" value={theme} onChange={(e) => pickTheme(e.target.value)}><option value="">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
            <label className="menu-row" htmlFor="web-logos">Find logos online<input id="web-logos" type="checkbox" checked={webLogos} onChange={(e) => setWebLogos(e.target.checked)} /></label>
            <p className="menu-note keys"><kbd>N</kbd> new <kbd>/</kbd> search <kbd>1</kbd>–<kbd>4</kbd> views</p>
            {user && <><hr /><button data-close onClick={signOut}>Sign out</button><button data-close className="danger" onClick={deleteAccount}>Delete account</button></>}
          </Menu>
          <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
        </div>
      </header>

      {localCount > 0 && <div className="notice">{count(localCount)} saved in this browser {localCount === 1 ? 'isn’t' : 'aren’t'} in your account yet.<button className="button small" disabled={moving} onClick={moveLocal}>{moving ? 'Moving…' : 'Move to my account'}</button></div>}
      {sampleIds.length > 0 && <div className="notice">You’re looking at made-up examples.<button className="button small" onClick={() => attempt(store.remove(sampleIds))}>Clear examples</button></div>}

      {(upcoming.length > 0 || quiet > 0) && (
        <div className="upnext" role="group" aria-label="Up next">
          {upcoming.slice(0, 3).map((a) => (
            <button key={a.id} className={a.nextOn < today() ? 'late' : ''} onClick={() => setOpenId(a.id)}><b>{relativeDay(a.nextOn)}</b>{a.nextLabel || 'Next step'} · {a.company || a.role}</button>))}
          {quiet > 0 && <button aria-pressed={quietOnly} onClick={() => setQuietOnly(!quietOnly)}><b>{quiet} to follow up</b>No reply in two weeks</button>}
        </div>
      )}

      <main data-view={view}>
        {store.state === 'loading' ? <p className="blank" role="status">Loading your applications…</p>
          : store.state === 'refused' ? <p className="blank" role="alert">The server refused to open your applications. This is a problem with the site’s settings, not your connection.</p>
          : store.state === 'error' ? <p className="blank" role="alert">Your applications couldn’t be loaded. Check your connection and reload the page.</p>
          : !apps.length ? (
            <div className="empty">
              <h2>Add the first job you’ve applied to</h2>
              <p className="muted">Already keeping a spreadsheet? Save it as CSV and import it. Columns such as company, role, status and date are matched for you.</p>
              <div><button className="button primary" onClick={() => openNew()}>Add an application</button><button className="button" onClick={() => file.current?.click()}>Import from CSV</button><button className="text-button" onClick={() => attempt(store.add(samples()))}>Try it with examples</button></div>
            </div>)
          : !shown.length && filtering ? <div className="blank">No applications match. <button className="text-button" onClick={clear}>Clear filters</button></div>
          : view === 'board' ? <Board apps={shown} onOpen={setOpenId} onNew={openNew} onPlace={move} />
          : view === 'table' ? <Table apps={shown} onOpen={setOpenId} onMove={move} />
          : view === 'calendar' ? <Calendar apps={shown} onOpen={setOpenId} />
          : <Insights apps={shown} onOpen={setOpenId} />}
      </main>

    </div>
      {current && <div className="scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) close() }}><TypingContext value={setTyping}><Detail key={current.id} app={current} isNew={isNew} sources={sources} saveStatus={showSync ? SYNC[sync!] : 'Changes save as you type'} onPatch={(p) => patch(current.id, p)} onMove={(s) => move(current.id, s)} onDelete={() => remove(current)} onClose={close} /></TypingContext></div>}
      <div className="toast-area" role="status">{toast && <div className="toast">{toast.text}{toast.action && <button onClick={() => { toast.action!.run(); setToast(null) }}>{toast.action.label}</button>}</div>}</div>
    </LogoContext>
  )
}
