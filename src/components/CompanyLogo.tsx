import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { companyDomain, companyKey, guessDomain, isUploadedLogo, logoUrl, readLogo } from '../companies'
import type { Application } from '../model'
import { Monogram } from './ui'

interface Logos { web: boolean; shared: Map<string, Pick<Application, 'logo' | 'website'>> }
export const LogoContext = createContext<Logos>({ web: true, shared: new Map() })

/** A logo or website set on one application also covers others at the same company. */
export function shareLogos(apps: Application[]): Logos['shared'] {
  const map: Logos['shared'] = new Map()
  for (const a of [...apps].sort((x, y) => x.updatedAt - y.updatedAt)) {
    const logo = a.logo === 'none' ? '' : a.logo // choosing initials is for that one application
    if (!a.company || (!logo && !a.website)) continue
    const old = map.get(companyKey(a.company))
    map.set(companyKey(a.company), { logo: logo || old?.logo || '', website: a.website || old?.website || '' })
  }
  return map
}

// Remembered while the page is open so a missing logo isn't asked for on every render.
const missing = new Set<string>()

/** The lookup answers with a tiny globe when it has no logo. */
function WebLogo({ domain, onMissing, onFound }: { domain: string; onMissing: () => void; onFound?: () => void }) {
  const fail = () => { missing.add(domain); onMissing() }
  return <img src={logoUrl(domain)} alt="" referrerPolicy="no-referrer" loading={onFound ? 'eager' : 'lazy'} draggable={false}
    onError={fail} onLoad={(e) => (e.currentTarget.naturalWidth < 24 ? fail() : onFound?.())} />
}

export function CompanyLogo({ app }: { app: Application }) {
  const { web, shared } = useContext(LogoContext)
  const [, redraw] = useState(0)
  const same = shared.get(companyKey(app.company))
  const logo = app.logo || same?.logo || ''
  const name = app.company || app.role
  if (isUploadedLogo(logo)) return <span className="monogram logo-tile"><img src={logo} alt="" draggable={false} /></span>
  const domain = logo === 'none' || !web ? '' : companyDomain({ ...app, website: app.website || same?.website || '' })
  if (!domain || missing.has(domain)) return <Monogram name={name} />
  return <span className="monogram logo-tile" key={domain}><WebLogo domain={domain} onMissing={() => redraw((n) => n + 1)} /></span>
}

export function LogoPicker({ app, onPatch }: { app: Application; onPatch: (p: Partial<Application>) => void }) {
  const { web, shared } = useContext(LogoContext)
  const file = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [found, setFound] = useState('')
  const same = shared.get(companyKey(app.company))
  const known = companyDomain({ ...app, website: app.website || same?.website || '' })
  const guess = web && !app.logo && !same?.logo && !known ? guessDomain(app.company) : ''
  useEffect(() => setFound(''), [guess])
  async function pick(f?: File) {
    if (!f) return
    setError('')
    try { onPatch({ logo: await readLogo(f) }) } catch (e) { setError((e as Error).message) }
  }
  return (
    <div className="logo-row">
      <CompanyLogo app={app} />
      <div>
        <div className="logo-actions">
          <button className="button small" onClick={() => file.current?.click()}>Upload logo</button>
          {app.logo !== 'none' && (app.logo || known || same?.logo) && <button className="text-button" onClick={() => onPatch({ logo: 'none' })}>Use initials</button>}
          {app.logo && <button className="text-button" onClick={() => onPatch({ logo: '' })}>Find automatically</button>}
          {guess && !missing.has(guess) && (
            <button className="button small guess" hidden={found !== guess} onClick={() => onPatch({ website: guess })}>
              <WebLogo key={guess} domain={guess} onFound={() => setFound(guess)} onMissing={() => setFound('')} />Is it {guess}?
            </button>)}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <input ref={file} id="f-logo" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.ico" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
    </div>
  )
}
