import { avatarHue, initials } from '../../../shared/profile'

/** The user's initials on a colour taken from the name. `gradient` builds a diagonal two-tone fill from the same colour (login tiles). */
export function ProfileAvatar({ name, size = 'normal', gradient = false }: { name: string; size?: 'normal' | 'large'; gradient?: boolean }): React.JSX.Element {
  const hue = avatarHue(name)
  const colour = `hsl(${hue} 55% 42%)` /* design-check-allow: per-profile generated hue */
  const style = gradient ? ({ '--avatar-color': colour } as React.CSSProperties) : { background: colour }
  return (
    <span className={`profile-avatar ${size}${gradient ? ' gradient' : ''}`} aria-hidden="true" style={style}>
      {initials(name)}
    </span>
  )
}
