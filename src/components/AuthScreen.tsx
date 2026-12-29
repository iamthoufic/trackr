import { useEffect, useState, type FormEvent } from 'react'
import { APP_NAME } from '../config'
import { Logo } from './ui'

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password don’t match an account.',
  'auth/user-not-found': 'That email and password don’t match an account.',
  'auth/wrong-password': 'That email and password don’t match an account.',
  'auth/email-already-in-use': 'There’s already an account with that email. Sign in instead.',
  'auth/weak-password': 'Use a password with at least 6 characters.',
  'auth/password-does-not-meet-requirements': 'That password is too simple. Try a longer one.',
  'auth/invalid-email': 'Check the email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes, then try again.',
  'auth/network-request-failed': 'Can’t reach the server. Check your connection.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/operation-not-allowed': 'This sign-in method isn’t turned on for this site yet.',
  'auth/unauthorized-domain': 'This web address isn’t on the site’s approved sign-in list yet.',
}
const QUIET = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']

export function AuthScreen({ onGuest }: { onGuest: () => void }) {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [stay, setStay] = useState(true)
  const [expired] = useState(() => sessionStorage.getItem('jt.expired') === '1')
  useEffect(() => sessionStorage.removeItem('jt.expired'), [])

  async function run(fn: (c: typeof import('../cloud')) => Promise<unknown>) {
    setBusy(true); setError(''); setSent(false)
    try {
      await fn(await import('../cloud'))
      return true
    } catch (e) {
      const code = (e as { code?: string }).code ?? ''
      if (!QUIET.includes(code)) setError(MESSAGES[code] ?? 'Something went wrong. Please try again.')
      return false
    } finally { setBusy(false) }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const email = String(data.get('email')).trim()
    const password = String(data.get('password') ?? '')
    if (mode === 'reset') { if (await run((c) => c.resetPassword(email))) setSent(true) }
    else await run(async (c) => {
      await c.staySignedIn(stay)
      await (mode === 'in' ? c.signInEmail(email, password) : c.signUpEmail(email, password))
    })
  }
  const go = (m: typeof mode) => { setMode(m); setError(''); setSent(false) }

  return (
    <main className="auth">
      <div className="auth-box">
        <Logo size={48} />
        <h1>{mode === 'in' ? `Sign in to ${APP_NAME}` : mode === 'up' ? `Create your ${APP_NAME} account` : 'Reset your password'}</h1>
        <p className="muted">{mode === 'reset' ? 'We’ll email you a link to choose a new one.' : 'Every job and internship you apply to, on one board. Other people using this site can’t see yours.'}</p>
        {expired && <p className="notice" role="status">You were signed out because you hadn’t visited for 30 days. Your applications are safe in your account.</p>}
        {mode !== 'reset' && <>
          <label className="check" htmlFor="stay"><input id="stay" type="checkbox" checked={stay} onChange={(e) => setStay(e.target.checked)} />Keep me signed in</label>
          {!stay && <p className="muted small-text">Closing this tab will sign you out. Best for shared computers.</p>}
          <button className="button wide" disabled={busy} onClick={() => run(async (c) => { await c.staySignedIn(stay); await c.signInGoogle() })}>Continue with Google</button>
          <div className="or"><span>or</span></div>
        </>}
        <form onSubmit={submit}>
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
          {mode !== 'reset' && <>
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" required minLength={mode === 'up' ? 6 : undefined} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
          </>}
          {error && <p className="form-error" role="alert">{error}</p>}
          {sent && <p role="status">If that address has an account, a reset link is on its way.</p>}
          <button className="button primary wide" disabled={busy}>{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</button>
        </form>
        <p className="auth-links">
          {mode === 'in' ? <><button onClick={() => go('up')}>Create an account</button><button onClick={() => go('reset')}>Forgot password?</button></>
            : <button onClick={() => go('in')}>Back to sign in</button>}
        </p>
        <button className="text-button" onClick={onGuest}>Use it without an account (saves to this browser only)</button>
      </div>
    </main>
  )
}
