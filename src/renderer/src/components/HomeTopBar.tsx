import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { BrandLockup } from './BrandMark'
import { MenuBar, type BarMenu } from './MenuBar'
import { Menu, type MenuItem } from './Menu'
import { Icon } from './icons'
import { Button } from '../ui/Button'
import { runCommand } from '../store/commands'
import { setHomeCustomizing, useHomeCustomizing } from '../store/homeCustomize'
import { useWindowChrome } from '../store/windowChrome'
import type { View } from './viewTypes'
import { pageDestinationsFor } from '../../../shared/pageDestinations'
import { useLiveStudioFlag } from '../store/liveStudioFlag'
import { useImageStudioFlag } from '../store/imageStudioFlag'
import { CAPTION_RESERVE_PX, homeMenuRowLayout } from '../../../shared/headerLayout'
import { HeaderAiButton } from './HeaderStudioBars'
import { AccountMenu } from './AccountMenu'
import { NotificationBellButton } from './NotificationCentre'
import { CaptureRecordIndicator } from './CaptureRecordIndicator'

interface Props {
  menus: BarMenu[]
  /** Kept for callers; the tabs go through the command registry (PAGE_DESTINATIONS). */
  onView: (v: View) => void
  userName?: string | null
  /** Guest session: account menu disables Security. */
  guest?: boolean
  /** When false, username click goes to login instead of opening the menu. */
  unlocked?: boolean
  dev: boolean
  assistantShown?: boolean
  assistantOpen?: boolean
  onAssistant?: () => void
  lockTitle: string
  onLock: () => void
}


const HINT = 'every command is also in Ctrl K'

/**
 * Home's shell (HomeV2 / HomeMenuV1): a slim 28 px menu row (every menu and item stays), then the top bar with the brand lockup,
 * tabs, a centred search field (opens Ctrl K), Customize, Lock and the profile avatar. Only used while the Home view shows.
 * The menu row uses the same caption-button reserve as studio `.header-row1` (CSS env(titlebar-area-*) + CAPTION_RESERVE_PX).
 */
export function HomeTopBar({ menus, userName, guest = false, unlocked = true, dev, assistantShown, assistantOpen, onAssistant, lockTitle, onLock }: Props): React.JSX.Element {
  const customizing = useHomeCustomizing()
  const TABS = pageDestinationsFor({ liveStudio: useLiveStudioFlag(), imageStudio: useImageStudioFlag() })
  const chrome = useWindowChrome()
  const rowRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(1280)

  useLayoutEffect(() => {
    const el = rowRef.current
    if (!el) return
    setWidth(el.clientWidth)
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const layout = homeMenuRowLayout({
    width,
    menus: menus.length,
    reserveRight: chrome?.integrated ? CAPTION_RESERVE_PX : 0
  })

  const barMenus: BarMenu[] = useMemo(() => {
    if (layout.menu === 'compact') return menus
    if (layout.menusShown >= menus.length) {
      if (layout.showHint) return menus
      // Hint does not clear the caption strip: keep it discoverable in the trailing "…" menu.
      return [
        ...menus,
        { id: 'home-hint-overflow', label: '…', items: [{ label: HINT, disabled: true }] }
      ]
    }
    const overflowItems: MenuItem[] = menus.slice(layout.menusShown).map((m) => ({
      label: m.label.replace('&', ''),
      items: m.items
    }))
    if (!layout.showHint) overflowItems.push({ label: HINT, disabled: true })
    return [...menus.slice(0, layout.menusShown), { id: 'overflow', label: '…', items: overflowItems }]
  }, [layout.menu, layout.menusShown, layout.showHint, menus])

  const compactItems: MenuItem[] = useMemo(() => {
    const items: MenuItem[] = menus.map((m) => ({ label: m.label.replace('&', ''), items: m.items }))
    if (!layout.showHint) items.push({ label: HINT, disabled: true })
    return items
  }, [layout.showHint, menus])

  return (
    <header className="header header-home" data-rows="2" data-home-bar>
      <div className="home-menu-row" ref={rowRef} data-testid="home-menu-row">
        {layout.menu === 'full' ? (
          <MenuBar menus={barMenus} />
        ) : (
          <Menu label={<Icon name="menu" />} ariaLabel="Menu" title="Menu" items={compactItems} />
        )}
        {dev && (
          <span className="dev-badge" title="Development build">
            DEV
          </span>
        )}
        <div className="header-spacer" />
        {layout.showHint && <span className="home-menu-hint">{HINT}</span>}
      </div>
      <div className="home-top-row">
        <div className="brand" role="img" aria-label="Montage Mirage">
          <BrandLockup size={22} />
        </div>
        <nav className="home-tabs" aria-label="Workspace">
          {TABS.map((t) => (
            <Button
              key={t.id}
              selected={t.id === 'home'}
              aria-current={t.id === 'home' ? 'page' : undefined}
              title={t.title}
              onClick={() => {
                if (t.id !== 'home') void runCommand(t.command)
              }}
            >
              {t.label}
            </Button>
          ))}
        </nav>
        <CaptureRecordIndicator />
        <button /* qa-ui-allow: search field look-alike (icon + hint + key), a layout surface not a plain button */
          className="home-search" data-testid="topbar-search" aria-keyshortcuts="Control+K" aria-label="Search projects, media, commands… Ctrl K" title="Search every command and setting (Ctrl+K)" onClick={() => void runCommand('search.open')}>
          <Icon name="search" />
          <span className="home-search-text">Search projects, media, commands…</span>
          <kbd>Ctrl K</kbd>
        </button>
        <Button data-hub="customize" selected={customizing} title="Choose which Home sections show and in what order" onClick={() => setHomeCustomizing(!customizing)}>
          Customize
        </Button>
        <HeaderAiButton shown={!!assistantShown} open={assistantOpen} onClick={onAssistant} />
        <NotificationBellButton />
        <Button
          className="help-btn"
          data-testid="topbar-help"
          aria-keyshortcuts="F1"
          title="Help (F1). Point at a control and press F1 or ? for what's this."
          aria-label="Help"
          onClick={() => void runCommand('help.tutorial')}
        >
          ? Help
        </Button>
        <Button className="lock-btn" aria-label="Lock" title={lockTitle} onClick={onLock}>
          <Icon name="lock" /> Lock
        </Button>
        <AccountMenu userName={userName} guest={guest} unlocked={unlocked} />
      </div>
    </header>
  )
}
