import { useEffect, useState } from 'react'
import type { User } from 'firebase/auth'
import { App } from './App'
import { AuthScreen } from './components/AuthScreen'
import { cloudEnabled } from './config'
import { useCloudStore, useLocalStore } from './store'

const GUEST = 'jt.guest'

function Guest({ onSignIn }: { onSignIn?: () => void }) {
  return <App store={useLocalStore()} onSignIn={onSignIn} />
}
function Member({ user }: { user: User }) {
  return <App store={useCloudStore(user)} user={user} />
}

export function Root() {
  const [user, setUser] = useState<User | null | undefined>(cloudEnabled ? undefined : null)
  const [guest, setGuest] = useState(() => !cloudEnabled || localStorage.getItem(GUEST) === '1')
  useEffect(() => {
    if (!cloudEnabled) return
    let stop = () => {}
    let gone = false
    import('./cloud').then((c) => { if (!gone) stop = c.watchUser(setUser) }, () => setUser(null))
    return () => { gone = true; stop() }
  }, [])

  if (user === undefined) return <div className="splash" role="status">Opening your board…</div>
  if (user) return <Member key={user.uid} user={user} />
  const asGuest = (on: boolean) => { localStorage.setItem(GUEST, on ? '1' : '0'); setGuest(on) }
  if (guest) return <Guest onSignIn={cloudEnabled ? () => asGuest(false) : undefined} />
  return <AuthScreen onGuest={() => asGuest(true)} />
}
