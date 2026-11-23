/**
 * MIX-v3-pin-search-nav (Mixer V3 items 4, 5, 17): channel search, the overview navigator and the channel nav sidebar with
 * bookmarks and recent history. All of it is view state: the search text, bookmarks and history live for this session (like
 * pins), the sidebar on/off is a per-profile preference (localStorage). Nothing changes the project, a level or the sound.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { Button, IconButton, SearchField } from '../../ui'
import { revealStrip, useMixerSelection } from '../../store/mixerSelection'
import { parseNavOpen, pruneIds, pushHistory, toggleBookmark } from './mixerNavModel'

const NAV_KEY = 'mm.mixerChannelNav'

interface NavState { query: string; open: boolean; bookmarks: readonly string[]; history: readonly string[] }

let state: NavState = {
  query: '',
  open: (() => {
    try {
      return parseNavOpen(JSON.parse(globalThis.localStorage?.getItem(NAV_KEY) ?? 'null'))
    } catch {
      return false
    }
  })(),
  bookmarks: [],
  history: [],
}
const subs = new Set<() => void>()
function set(next: NavState): void {
  if (next.open !== state.open) {
    try {
      globalThis.localStorage?.setItem(NAV_KEY, JSON.stringify(next.open))
    } catch {
      /* memory only */
    }
  }
  state = next
  for (const l of subs) l()
}

/** Non-reactive read for command handlers. */
export const mixerNavState = (): NavState => state
export const useMixerNav = (): NavState => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state)
export const setChannelQuery = (query: string): void => { if (query !== state.query) set({ ...state, query }) }
export const setChannelNavOpen = (open: boolean): void => { if (open !== state.open) set({ ...state, open }) }
export const toggleChannelBookmark = (id: string): void => set({ ...state, bookmarks: toggleBookmark(state.bookmarks, id) })
export function pruneMixerNav(existing: readonly string[]): void {
  const bookmarks = pruneIds(state.bookmarks, existing)
  const history = pruneIds(state.history, existing)
  if (bookmarks !== state.bookmarks || history !== state.history) set({ ...state, bookmarks, history })
}
/** Ctrl K "Find mixer channel…": opens nothing new, only focuses the console's channel search. */
export function focusChannelSearch(): boolean {
  const el = typeof document === 'undefined' ? null : document.querySelector<HTMLInputElement>('[data-testid="mixer-search"]')
  if (!el) return false
  el.focus()
  el.select()
  return true
}

/**
 * FIX-MIX-v3-pin-search-nav-review L1: records each single-strip pick in the session History, whether or not the channel list
 * is open. Called by the Mix page console (`active` false for the docked mixer, which has no channel list).
 */
export function useChannelHistory(active: boolean): void {
  const selection = useMixerSelection()
  const only = active && selection.size === 1 ? [...selection][0] : null
  useEffect(() => {
    if (only && state.history[0] !== only) set({ ...state, history: pushHistory(state.history, only) })
  }, [only])
}

/** One channel as the navigator and sidebar draw it. `shown`: the strip is on screen now (not hidden by the view). */
export interface NavChannel { id: string; name: string; number: number; color: string; pinned: boolean; shown: boolean }

export function MixerChannelSearch(): React.JSX.Element {
  const { query } = useMixerNav()
  return (
    <span className="mx-search">
      <SearchField label="Filter channels by name or number" placeholder="Filter channels…" testId="mixer-search" value={query} onChange={setChannelQuery} />
    </span>
  )
}

/** Overview navigator: one colour chip per strip on screen, in console order; a click selects the strip and scrolls to it. */
export function MixerOverview({ channels }: { channels: readonly NavChannel[] }): React.JSX.Element {
  const selection = useMixerSelection()
  return (
    <div className="mx-overview" role="group" aria-label="Channel overview" data-testid="mixer-overview">
      {channels.map((c) => (
        <IconButton
          key={c.id}
          className="mx-ov-chip"
          data-testid="mixer-overview-chip"
          data-track-id={c.id}
          data-pinned={c.pinned || undefined}
          data-selected={selection.has(c.id) || undefined}
          style={{ '--strip-color': c.color } as React.CSSProperties}
          label={`Go to ${c.number} ${c.name}${c.pinned ? ' (pinned)' : ''}`}
          onClick={() => revealStrip(c.id)}
        >
          <span aria-hidden="true" />
        </IconButton>
      ))}
      <span className="mx-ov-label muted small" aria-hidden="true">Overview</span>
    </div>
  )
}

/**
 * Channel nav sidebar: every channel (click = select + scroll there; a strip hidden by the search or the type filter brings it
 * back first), session bookmarks, and the strips picked most recently. Off by default; turned on from the view menu or Ctrl K.
 */
export function MixerNavSidebar({ channels, onJump }: { channels: readonly NavChannel[]; onJump: (id: string) => void }): React.JSX.Element {
  const { bookmarks, history } = useMixerNav()
  const selection = useMixerSelection()
  const byId = new Map(channels.map((c) => [c.id, c]))
  const jumpRow = (c: NavChannel, testId: string): React.JSX.Element => (
    <Button
      kind="ghost"
      className="mx-nav-jump"
      data-testid={testId}
      data-track-id={c.id}
      selected={selection.has(c.id)}
      disabled={!c.shown}
      title={c.shown ? `Select ${c.name} and scroll to its strip` : `${c.name} is hidden in this view (show it from the hidden list)`}
      style={{ '--strip-color': c.color } as React.CSSProperties}
      onClick={() => onJump(c.id)}
    >
      <span className="mx-nav-dot" aria-hidden="true" />
      <span className="mx-nav-name">{c.name}</span>
      <span className="mx-nav-num muted" aria-hidden="true">{c.number}</span>
    </Button>
  )
  const marked = bookmarks.map((id) => byId.get(id)).filter((c): c is NavChannel => !!c)
  const recent = history.map((id) => byId.get(id)).filter((c): c is NavChannel => !!c)
  return (
    <nav className="mx-nav" aria-label="Mixer channels" data-testid="mixer-nav">
      <div className="mx-nav-head">
        <span className="mx-nav-title">Channels</span>
        <IconButton label="Close the channel list (remembered for this profile)" data-testid="mixer-nav-close" onClick={() => setChannelNavOpen(false)}>×</IconButton>
      </div>
      <ul className="mx-nav-list" data-testid="mixer-nav-list">
        {channels.map((c) => (
          <li key={c.id} className="mx-nav-row">
            {jumpRow(c, 'mixer-nav-item')}
            <IconButton
              className="mx-nav-mark"
              data-testid="mixer-nav-bookmark"
              selected={bookmarks.includes(c.id)}
              label={bookmarks.includes(c.id) ? `Remove the bookmark on ${c.name}` : `Bookmark ${c.name} (for this session)`}
              onClick={() => toggleChannelBookmark(c.id)}
            >
              {bookmarks.includes(c.id) ? '★' : '☆'}
            </IconButton>
          </li>
        ))}
      </ul>
      <div className="mx-nav-sec" role="group" aria-label="Bookmarks" data-testid="mixer-nav-bookmarks">
        <span className="mx-nav-cap">Bookmarks</span>
        {marked.length ? marked.map((c) => <span key={c.id}>{jumpRow(c, 'mixer-nav-bookmarked')}</span>) : <span className="muted small">None yet: ☆ a channel</span>}
      </div>
      <div className="mx-nav-sec" role="group" aria-label="Recent channels" data-testid="mixer-nav-history">
        <span className="mx-nav-cap">History</span>
        {recent.length ? recent.map((c) => <span key={c.id}>{jumpRow(c, 'mixer-nav-recent')}</span>) : <span className="muted small">No picks yet</span>}
      </div>
    </nav>
  )
}
