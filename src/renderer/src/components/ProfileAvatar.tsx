import { useEffect, useState } from 'react'
import { avatarHue, initials } from '../../../shared/profile'
import { loadSelfAvatar } from '../avatarEncode'

/** The signed-in profile's stored picture (base64) or null; refreshes after the picture is changed. */
export function useSelfAvatar(): string | null {
  const [b64, setB64] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    const load = (): void => {
      void loadSelfAvatar().then((a) => {
        if (live) setB64(a)
      })
    }
    load()
    window.addEventListener('mm-avatar-changed', load)
    return () => {
      live = false
      window.removeEventListener('mm-avatar-changed', load)
    }
  }, [])
  return b64
}

/** Data URL for a stored avatar (base64 PNG or JPEG, see checkAvatar). Null when absent or not an image header. */
export function avatarDataUrl(b64: string | undefined | null): string | null {
  if (!b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) return null
  const mime = b64.startsWith('iVBOR') ? 'image/png' : b64.startsWith('/9j/') ? 'image/jpeg' : null
  return mime ? `data:${mime};base64,${b64}` : null
}

/** The user's picture when one is stored, otherwise initials on a colour taken from the name. `gradient` sets `--avatar-color` so CSS can mix it into the brand pink→violet diagonal (login tiles / pad). */
export function ProfileAvatar({ name, size = 'normal', gradient = false, avatar }: { name: string; size?: 'normal' | 'large'; gradient?: boolean; avatar?: string | null }): React.JSX.Element {
  const url = avatarDataUrl(avatar)
  if (url) {
    return (
      <span
        className={`profile-avatar ${size} has-picture`}
        aria-hidden="true"
        style={{ backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
      />
    )
  }
  const hue = avatarHue(name)
  const colour = `hsl(${hue} 55% 42%)` /* design-check-allow: per-profile generated hue */
  const style = gradient ? ({ '--avatar-color': colour } as React.CSSProperties) : { background: colour }
  return (
    <span className={`profile-avatar ${size}${gradient ? ' gradient' : ''}`} aria-hidden="true" style={style}>
      {initials(name)}
    </span>
  )
}
