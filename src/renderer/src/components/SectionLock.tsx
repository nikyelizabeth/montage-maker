import { useState } from 'react'
import type { SectionName } from '../../../shared/types'

const NAMES: Record<SectionName, string> = { library: 'The Library', jobs: 'Jobs' }

/** Shown in place of a locked section until the PIN or password is entered (the lock itself is enforced in the main process). */
export function SectionLock({ name }: { name: SectionName }): React.JSX.Element {
  const [secret, setSecret] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const submit = async (): Promise<void> => {
    if (busy || !secret) return
    setBusy(true)
    const res = await window.api.security.openSection(name, secret)
    setBusy(false)
    setSecret('')
    if (!res.ok) setError(res.error ?? 'That is not right.')
  }
  return (
    <div className="section-lock" data-section-lock={name} style={{ display: 'grid', placeItems: 'center', height: '100%', padding: 24 }}>
      <form
        className="security-form"
        style={{ maxWidth: 360, textAlign: 'center' }}
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div className="lock-icon">🔒</div>
        <h2>{NAMES[name]} is locked</h2>
        <p className="muted">Enter your PIN or password to open it. Its names, pictures and paths stay hidden until then.</p>
        <input
          type="password"
          autoFocus
          value={secret}
          aria-label="PIN or password"
          onChange={(e) => {
            setSecret(e.target.value)
            setError(null)
          }}
        />
        <button type="submit" className="primary" disabled={!secret || busy}>
          Open
        </button>
        <div className="lock-error">{error ?? ''}</div>
      </form>
    </div>
  )
}
