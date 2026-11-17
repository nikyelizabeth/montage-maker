import { useCallback, useId, useMemo, useRef, useState } from 'react'
import { Popup, type PopupCloseReason } from './Popup'
import type { MenuItem } from './Menu'
import { Button } from '../ui/Button'
import { avatarDataUrl, useSelfAvatar } from './ProfileAvatar'
import { runCommand } from '../store/commands'
import { accountMenuOpensToLogin, accountMenuRows } from './accountMenuModel'

interface Props {
  userName?: string | null
  /** Guest session: Security is disabled with a tooltip. */
  guest?: boolean
  /**
   * When false (profile locked / nothing unlocked), click goes to the login/lock path
   * via security.lockNow instead of opening the menu.
   */
  unlocked?: boolean
  className?: string
}

function initialOf(name: string | null | undefined): string {
  return (name?.trim()[0] ?? '·').toUpperCase()
}

function AvatarDot({ userName, picture }: { userName?: string | null; picture: string | null }): React.JSX.Element {
  const url = avatarDataUrl(picture)
  return (
    <span
      className={'home-avatar-dot' + (url ? ' has-picture' : '')}
      aria-hidden="true"
      data-initial={url ? '' : initialOf(userName)}
      style={url ? { backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
    />
  )
}

function AvatarChip({ userName, picture }: { userName?: string | null; picture: string | null }): React.JSX.Element {
  return (
    <>
      {/* The initial is drawn by CSS (data-initial) so the button's visible text is just the name, which its aria-label starts with. */}
      <AvatarDot userName={userName} picture={picture} />
      {userName && <span className="home-avatar-name">{userName}</span>}
    </>
  )
}

function actionItems(userName: string | null | undefined, guest: boolean): MenuItem[] {
  const out: MenuItem[] = []
  for (const row of accountMenuRows({ userName, guest })) {
    if (row.kind === 'header') continue
    if (row.kind === 'separator') {
      out.push({ label: '', separator: true })
      continue
    }
    out.push({
      label: row.label,
      disabled: row.disabled,
      title: row.title,
      onSelect: () => {
        void runCommand(row.command)
      }
    })
  }
  return out
}

/**
 * Username / avatar control: opens the account menu (Preferences, Security, Save and exit,
 * Switch profile). Locked → security.lockNow (login / lock screen). Keyboard via shared Popup.
 */
export function AccountMenu({ userName, guest = false, unlocked = true, className }: Props): React.JSX.Element {
  const picture = useSelfAvatar()
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const id = useId()
  const inside = useRef([button]).current
  const items = useMemo(() => actionItems(userName, guest), [userName, guest])
  const cls = ['home-avatar', 'account-menu-trigger', className].filter(Boolean).join(' ')

  const close = useCallback((reason: PopupCloseReason): void => {
    setOpen(false)
    if (reason !== 'replaced') button.current?.focus()
  }, [])
  const anchor = useCallback(() => {
    const r = button.current?.getBoundingClientRect()
    return r ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: 0, top: 0, width: 0, height: 0 }
  }, [])

  const header = (
    <div className="account-menu-header" data-testid="account-menu-header">
      <AvatarDot userName={userName} picture={picture} />
      <span className="account-menu-header-name">{(userName ?? '').trim() || 'Profile'}</span>
    </div>
  )

  if (accountMenuOpensToLogin(unlocked)) {
    return (
      <Button
        ref={button}
        kind="ghost"
        className={cls}
        data-testid="account-menu"
        aria-label={userName ? `${userName}, profile locked — open login` : 'Profile, locked — open login'}
        title={userName ?? 'Profile'}
        onClick={() => {
          void runCommand('security.lockNow')
        }}
      >
        <AvatarChip userName={userName} picture={picture} />
      </Button>
    )
  }

  return (
    <>
      <Button
        ref={button}
        kind="ghost"
        className={cls}
        data-testid="account-menu"
        title={userName ?? 'Account'}
        aria-label={userName ? `${userName}, account menu` : 'Account menu'}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close('escape') : setOpen(true))}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        <AvatarChip userName={userName} picture={picture} />
      </Button>
      {open && (
        <Popup
          anchor={anchor}
          items={items}
          align="right"
          id={id}
          className="account-menu"
          header={header}
          onClose={close}
          insideRefs={inside}
        />
      )}
    </>
  )
}
