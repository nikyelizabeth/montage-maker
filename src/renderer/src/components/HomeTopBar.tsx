import { BrandLockup } from './BrandMark'
import { MenuBar, type BarMenu } from './MenuBar'
import { Icon } from './icons'
import { Button } from '../ui/Button'
import { runCommand } from '../store/commands'
import { setHomeCustomizing, useHomeCustomizing } from '../store/homeCustomize'
import type { View } from './viewTypes'
import { PAGE_DESTINATIONS } from '../../../shared/pageDestinations'

interface Props {
  menus: BarMenu[]
  /** Kept for callers; the tabs go through the command registry (PAGE_DESTINATIONS). */
  onView: (v: View) => void
  userName?: string | null
  dev: boolean
  assistantShown?: boolean
  assistantOpen?: boolean
  onAssistant?: () => void
  lockTitle: string
  onLock: () => void
}

/** Tabs of the Home top bar: the shared page list (the studio-bar pill lists the same pages); only destinations that exist. */
const TABS = PAGE_DESTINATIONS

/**
 * Home's shell (HomeV2 / HomeMenuV1): a slim 28 px menu row (every menu and item stays), then the top bar with the brand lockup,
 * tabs, a centred search field (opens Ctrl K), Customize, Lock and the profile avatar. Only used while the Home view shows.
 */
export function HomeTopBar({ menus, userName, dev, assistantShown, assistantOpen, onAssistant, lockTitle, onLock }: Props): React.JSX.Element {
  const customizing = useHomeCustomizing()
  const initial = (userName?.trim()[0] ?? '·').toUpperCase()
  return (
    <header className="header header-home" data-rows="2" data-home-bar>
      <div className="home-menu-row">
        <MenuBar menus={menus} />
        {dev && (
          <span className="dev-badge" title="Development build">
            DEV
          </span>
        )}
        <div className="header-spacer" />
        <span className="home-menu-hint">every command is also in Ctrl K</span>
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
        <button /* qa-ui-allow: search field look-alike (icon + hint + key), a layout surface not a plain button */
          className="home-search" data-testid="topbar-search" aria-keyshortcuts="Control+K" aria-label="Search projects, media, commands… Ctrl K" title="Search every command and setting (Ctrl+K)" onClick={() => void runCommand('search.open')}>
          <Icon name="search" />
          <span className="home-search-text">Search projects, media, commands…</span>
          <kbd>Ctrl K</kbd>
        </button>
        <Button data-hub="customize" selected={customizing} title="Choose which Home sections show and in what order" onClick={() => setHomeCustomizing(!customizing)}>
          Customize
        </Button>
        {assistantShown && (
          <Button data-testid="assistant-btn" selected={!!assistantOpen} aria-pressed={!!assistantOpen} title="Ask the assistant about your project or the app" onClick={onAssistant}>
            <Icon name="assistant" /> Assistant
          </Button>
        )}
        <Button className="lock-btn" aria-label="Lock" title={lockTitle} onClick={onLock}>
          <Icon name="lock" /> Lock
        </Button>
        <span className="home-avatar" role="img" aria-label={userName ? `Profile ${userName}` : 'Profile'} title={userName ?? 'Profile'}>
          <span className="home-avatar-dot">{initial}</span>
          {userName && <span className="home-avatar-name">{userName}</span>}
        </span>
      </div>
    </header>
  )
}
