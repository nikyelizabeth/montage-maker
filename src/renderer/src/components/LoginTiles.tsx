import { useEffect, useRef, useState } from 'react'
import { chooserMove, type ChooserTile } from '../../../shared/loginChooser'
import { ProfileAvatar } from './ProfileAvatar'
import { Button } from '../ui'

/** The kind line under a tile: the signed-in profile knows its lock; for the others only the name and avatar are shown. */
export function tileKind(t: ChooserTile): string {
  return t.protected === null ? 'Profile' : t.protected ? 'Protected' : 'Open'
}

interface Props {
  /** The signed-in profile's tile data (always shown, also when the list could not be read). */
  self: ChooserTile
  /** Visible profiles, own first; just [self] when there is nothing else to show. */
  tiles: ChooserTile[]
  /** Switch to another profile; resolves to an error message, or null when the session is ending. */
  onSwitch: (id: string) => Promise<string | null>
  /** Enter on the own tile: go on to the unlock card. */
  onSelectSelf: () => void
  /** Present only when guests are enabled: starts a guest session (resolves to an error message, or null when the session is ending). */
  onGuest?: () => Promise<string | null>
}

/** The grey "G" Guest tile (sub-label "Nothing is kept"). */
export function GuestTile({ onClick, busy, tabIndex, buttonRef, onFocus }: { onClick: () => void; busy?: boolean; tabIndex?: number; buttonRef?: (el: HTMLButtonElement | null) => void; onFocus?: () => void }): React.JSX.Element {
  return (
    <Button ref={buttonRef} kind="ghost" className="login-profile login-guest" data-tile="guest" tabIndex={tabIndex} disabled={busy} title="Start a temporary guest session. Nothing is kept." onFocus={onFocus} onClick={onClick}>
      <span className="profile-avatar large gradient guest" aria-hidden="true" style={{ '--avatar-color': 'var(--muted)' } as React.CSSProperties}>
        G
      </span>
      <span className="login-profile-name">Guest</span>
      <span className="login-profile-kind">Nothing is kept</span>
    </Button>
  )
}

/**
 * The row of profile tiles on the lock screen (Login.png). Arrows move between tiles, Enter chooses, Esc goes back to the own tile.
 * Only the own profile unlocks here; another tile ends this session and opens the profile picker.
 */
export function LoginTiles({ self, tiles, onSwitch, onSelectSelf, onGuest }: Props): React.JSX.Element {
  const list = tiles.length ? tiles : [self]
  const total = list.length + (onGuest ? 1 : 0)
  const [focus, setFocus] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  useEffect(() => {
    if (focus >= total) setFocus(0)
  }, [total, focus])

  const choose = async (i: number): Promise<void> => {
    if (i === list.length && onGuest) {
      if (busy) return
      setBusy(true)
      const err = await onGuest()
      setBusy(false)
      setNote(err)
      return
    }
    const t = list[i]
    if (!t) return
    if (t.id === self.id) return onSelectSelf()
    if (busy) return
    setBusy(true)
    const err = await onSwitch(t.id)
    setBusy(false)
    setNote(err)
  }

  return (
    <>
      <ul
        className="login-profiles"
        aria-label="Profiles"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setNote(null)
            setFocus(0)
            refs.current[0]?.focus()
            return
          }
          const n = chooserMove(e.key, focus, total)
          if (n === null) return
          e.preventDefault()
          setFocus(n)
          refs.current[n]?.focus()
        }}
      >
        {list.map((t, i) => (
          <li key={t.id}>
            <button
              ref={(el) => {
                refs.current[i] = el
              }}
              className={`login-profile${t.id === self.id ? ' selected' : ''}`}
              data-tile={t.id === self.id ? 'me' : 'other'}
              aria-current={t.id === self.id ? 'true' : undefined}
              tabIndex={i === focus ? 0 : -1}
              title={t.id === self.id ? `Unlock ${t.displayName}` : `Switch to ${t.displayName}`}
              onFocus={() => setFocus(i)}
              onClick={() => void choose(i)}
            >
              <ProfileAvatar name={t.displayName} size="large" gradient avatar={t.avatar} />
              <span className="login-profile-name">{t.displayName}</span>
              <span className="login-profile-kind">{tileKind(t)}</span>
            </button>
          </li>
        ))}
        {onGuest && (
          <li key="guest">
            <GuestTile
              buttonRef={(el) => {
                refs.current[list.length] = el
              }}
              tabIndex={list.length === focus ? 0 : -1}
              busy={busy}
              onFocus={() => setFocus(list.length)}
              onClick={() => void choose(list.length)}
            />
          </li>
        )}
      </ul>
      {note && (
        <div className="lock-error" role="alert" data-login-note>
          {note}
        </div>
      )}
    </>
  )
}
