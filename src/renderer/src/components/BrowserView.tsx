import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAppOverlayOpen } from '../store/appOverlay'
import type { LoginInfo } from '../../../shared/passwords'
import { PageMedia } from './PageMedia'
import { BrowserDownloads } from './BrowserDownloads'
import { BrowserCaptures } from './BrowserCaptures'
import { useActiveBrowserDownloadCount } from '../store/browserDownloads'
import { markBrowserForceLibrary, useLibraryMissing } from '../store/browserSaveToLibrary'
import { browserSendToProjectBlockReason, markBrowserForceSendToProject } from '../store/browserSendToProject'
import { COMPAT_CHANGES, HARD_GUARDS } from '../../../shared/extractCompat'
import { BookmarksBar } from './BookmarksBar'
import { ContextMenu } from './ContextMenu'
import { Menu, type MenuItem } from './Menu'
import { Badge, Button, IconButton, Toolbar } from '../ui'
import { Icon } from './icons'
import { SecretPad, type PadSecurity } from './SecretPad'
import { textFromSecret } from './secretEntry'
import { InfoTip } from './InfoTip'

/** Opens Settings > Security on the Browser tab (App listens; from the Browser's own settings box). */
export function openBrowserSecurity(): void {
  window.dispatchEvent(new CustomEvent('mm-open-security', { detail: 'browser' }))
}
import type { LockMode } from '../../../shared/types'
import { BrowserMediaDialog } from './BrowserMediaDialog'
import { buildMenu, type MediaDialogRequest } from '../../../shared/browserMenu'
import { barVisible, blankBrowserSnapshot, DEFAULT_HOMEPAGE, groupHistoryByDay, HISTORY_RANGES, HISTORY_RETENTION, SEARCH_ENGINES, SEARCH_ENGINE_LABELS, searchBookmarks, siteOf, type Bookmark, type BrowserSnapshot, type HistoryEntry, type HistoryRange, type TabView } from '../../../shared/browser'
import {
  addBrowserBookmarkToHome,
  applyBookmarkTileToHome,
  listBrowserBookmarks,
  pickBookmarkCustomImage,
  renameBrowserBookmark,
  resetBookmarkCustomImage
} from '../store/homeBookmarks'
import {
  addressLockGlyph,
  blockedPopupsHeading,
  browserKeyAction,
  browserPageReady,
  browserPageVisible,
  captureStillDataUrl,
  deniedPermissionsNote,
  navReloadAction,
  parseDroppedTabId,
  savePasswordConfirmLabel,
  savePasswordHeading,
  shortPopupUrl,
  shouldTearOffTab,
  tabAlreadyHere,
  tabIsBlank,
  tabTitleBody
} from './browserViewComplexityHelpers'

type Panel = null | 'bookmarks' | 'settings' | 'media' | 'history' | 'downloads' | 'captures'
/** Tooltip tail of a toolbar box button while its box is open (the button is pressed; clicking again closes the box). */
const BOX_OPEN_HINT = 'open. Click again to close it'
const PANEL_NAMES: Record<Exclude<Panel, null>, string> = {
  bookmarks: 'Bookmarks',
  settings: 'Browser settings',
  media: 'Media on this page',
  history: 'History',
  downloads: 'Downloads',
  captures: 'Captures'
}

/** Commands (Command Search, Ctrl+H) ask the Browser to show a panel; if it is not mounted yet the request waits for it. */
let pendingPanel: Panel = null
export function requestBrowserPanel(p: Exclude<Panel, null>): void {
  pendingPanel = p
  window.dispatchEvent(new CustomEvent('mm-browser-panel', { detail: p }))
}

/** REACH-09: open Media with Library destination forced (no new IPC; reuse mediaPick → deliverOutputs). */
export function requestBrowserSaveToLibrary(): void {
  markBrowserForceLibrary()
  requestBrowserPanel('media')
  window.dispatchEvent(new CustomEvent('mm-browser-save-to-library'))
}

/** REACH-10: open Media with Library on + Send to project bulk CTA (page pick → Library → open project). */
export function requestBrowserSendToProject(): void {
  markBrowserForceLibrary()
  markBrowserForceSendToProject()
  requestBrowserPanel('media')
  window.dispatchEvent(new CustomEvent('mm-browser-send-to-project'))
}
type Reply = { ok: boolean; error?: string }

const ASK = 'Some sites (for example ones that use passkeys or refuse embedded browsers) will not let you sign in here. Use "Open in external browser" for those.'

/**
 * True while anything that paints in the DOM over the Browser page is open (menus via Popup/appOverlay,
 * Help/Notifications/AI, modal/scrim/sheet). The native WebContentsView is parked (still + hide) until clear.
 */
function useCovered(): boolean {
  const [covered, setCovered] = useState(false)
  const panelOpen = useAppOverlayOpen()
  useEffect(() => {
    const check = (): void => setCovered(!!document.querySelector('.modal-backdrop, .ui-scrim, .browser-sheet, .lock-screen'))
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [])
  // Menus/panels/dialogs register through the shared app-overlay counter (or a full-area scrim).
  return covered || panelOpen
}

/**
 * The locked Browser: the standard unlock card (PIN pad for PIN profiles, password field otherwise; the same SecretPad the
 * lock screen uses). Nothing of the Browser is rendered or loaded behind it: the main process sends no tabs, bookmarks,
 * history or thumbnails while locked. One try = one call to the existing Browser unlock, which checks through the app's own
 * attempt counter. After unlocking, the pages that were open (and a page asked for while locked) open again.
 *
 * PIN length + "Unlock automatically when the PIN is complete" come from the same security.get() as the mode (never the PIN);
 * SecretPad auto-submits through this onUnlock path when the setting is on and the length is known — same rules as the lock
 * screen (UX-browser-pinpad-auto-unlock / shared pinEntry).
 */
export function BrowserUnlock({ onUnlock }: { onUnlock: (secret: string) => Promise<Reply> }): React.JSX.Element {
  const [mode, setMode] = useState<LockMode | null>(null)
  const [padSec, setPadSec] = useState<PadSecurity | undefined>(undefined)
  useEffect(() => {
    let live = true
    void window.api.security.get().then(
      (s) => {
        if (!live) return
        setMode(s.mode === 'pin' ? 'pin' : 'password')
        setPadSec({ pinLength: s.pinLength, autoUnlockPin: s.autoUnlockPin, shuffleKeypad: s.shuffleKeypad })
      },
      () => live && setMode('password')
    )
    return () => {
      live = false
    }
  }, [])
  // The Browser lock's IPC action still takes text (a deliberate text path); the pad's bytes are turned into text only here and wiped.
  const submit = useCallback((secret: Uint8Array) => onUnlock(textFromSecret(secret)), [onUnlock])
  return (
    <div className="browser-locked" data-testid="browser-locked">
      <div className="lock-box login-card">
        <div className="login-card-head">
          <span className="login-card-title">
            <span aria-hidden="true" className="login-lock-icon">
              <Icon name="lock" size={18} />
            </span>{' '}
            The Browser is locked
          </span>
        </div>
        {mode && (
          <SecretPad mode={mode} submit={submit} security={padSec} idBase="browser-unlock-secret" unlockLabel="Unlock Browser" />
        )}
        <p className="muted small browser-locked-note">Pages, addresses, bookmarks and history stay hidden until you unlock. This is an access lock; it does not encrypt the Browser data.</p>
      </div>
    </div>
  )
}

function Bookmarks({ snap, act, onOpen, startEdit }: { snap: BrowserSnapshot; act: (a: string, p?: Record<string, unknown>) => Promise<Reply>; onOpen: (url: string) => void; startEdit: string | null }): React.JSX.Element {
  const data = snap.data!
  const [list, setList] = useState<Bookmark[]>(data.bookmarks)
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<string | null>(null)
  const [draft, setDraft] = useState({ title: '', url: '' })
  const [folder, setFolder] = useState('')
  const [addingFolder, setAddingFolder] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  useEffect(() => setList(data.bookmarks), [data.bookmarks])
  // "Edit…" on the bookmarks bar opens this list with that bookmark in edit mode.
  const latest = useRef(data.bookmarks)
  latest.current = data.bookmarks
  useEffect(() => {
    const b = startEdit ? latest.current.find((x) => x.id === startEdit) : undefined
    if (b) {
      setEdit(b.id)
      setDraft({ title: b.title, url: b.url })
    }
  }, [startEdit])
  const shown = useMemo(() => searchBookmarks(list, data.folders, q), [list, data.folders, q])
  const folderName = (id: string | null): string => data.folders.find((f) => f.id === id)?.name ?? 'No folder'
  const groups: (string | null)[] = [null, ...data.folders.map((f) => f.id)]
  return (
    <aside className="browser-side" aria-label="Bookmarks">
      <div className="browser-card-head browser-side-head">
        <h3>Bookmarks</h3>
        <InfoTip topic="Bookmarks">
          <p className="small">Right-click a bookmark to show it on the bookmarks bar (▤) or keep it in this list only. Show or hide the bar with Ctrl+Shift+B or in Browser settings.</p>
        </InfoTip>
        <span className="spacer" />
        <IconButton label="New folder" selected={addingFolder} data-testid="browser-bm-new-folder" onClick={() => setAddingFolder((v) => !v)}>
          <Icon name="folderAdd" />
        </IconButton>
      </div>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bookmarks" aria-label="Search bookmarks" />
      {addingFolder && (
        <form
          className="browser-card"
          onSubmit={(e) => {
            e.preventDefault()
            if (!folder.trim()) return
            void act('folderAdd', { name: folder })
            setFolder('')
            setAddingFolder(false)
          }}
        >
          <input autoFocus value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="New folder name" aria-label="New folder name" />
          <div className="row">
            <Button kind="primary" type="submit" disabled={!folder.trim()}>
              Add folder
            </Button>
            <Button
              onClick={() => {
                setFolder('')
                setAddingFolder(false)
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
      {shown.length === 0 && <p className="muted small">{data.bookmarks.length ? 'Nothing matches.' : 'No bookmarks yet. Use the star in the toolbar to keep a page.'}</p>}
      {groups.map((g) => {
        const items = shown.filter((b) => b.folder === g)
        const f = data.folders.find((x) => x.id === g)
        if (!items.length && !(f && !q)) return null
        return (
          <section key={g ?? 'top'} className="browser-folder">
            {f && (
              <header className="browser-card-head">
                <strong>{f.name}</strong>
                <span className="spacer" />
                <span className="browser-row-actions">
                  <IconButton
                    label={`Rename folder ${f.name}`}
                    onClick={() => {
                      const n = window.prompt('Rename folder', f.name)
                      if (n) void act('folderRename', { id: f.id, name: n })
                    }}
                  >
                    <Icon name="edit" />
                  </IconButton>
                  <IconButton label={`Delete folder ${f.name} (the bookmarks in it are kept)`} onClick={() => void act('folderRemove', { id: f.id })}>
                    <Icon name="trash" />
                  </IconButton>
                </span>
              </header>
            )}
            {items.map((b) =>
              edit === b.id ? (
                <div key={b.id} className="browser-bm editing">
                  <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label="Bookmark title" />
                  <input value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} aria-label="Bookmark address" />
                  <select value={b.folder ?? ''} aria-label="Folder" onChange={(e) => void act('bookmarkEdit', { id: b.id, patch: { folder: e.target.value || null } })}>
                    <option value="">No folder</option>
                    {data.folders.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                  <div className="row">
                    <Button
                      kind="primary"
                      onClick={() => {
                        void renameBrowserBookmark(b.id, draft.title, b.title || b.url).then(() => {
                          if (draft.url !== b.url) void act('bookmarkEdit', { id: b.id, patch: { url: draft.url } })
                          setEdit(null)
                        })
                      }}
                    >
                      Save
                    </Button>
                    <Button onClick={() => setEdit(null)}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <div
                  key={b.id}
                  className="browser-bm"
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setMenu({
                      x: e.clientX,
                      y: e.clientY,
                      items: [
                        { label: 'Open', onSelect: () => onOpen(b.url) },
                        {
                          label: 'Rename…',
                          onSelect: () => {
                            setEdit(b.id)
                            setDraft({ title: b.title, url: b.url })
                          }
                        },
                        {
                          label: 'Change image…',
                          items: [
                            { label: 'From library', onSelect: () => void pickBookmarkCustomImage(b.id, 'library') },
                            { label: 'From computer', onSelect: () => void pickBookmarkCustomImage(b.id, 'computer') },
                            { label: 'Reset to site icon', onSelect: () => void resetBookmarkCustomImage(b.id) }
                          ]
                        },
                        { label: 'Add to Home', onSelect: () => void addBrowserBookmarkToHome({ id: b.id, url: b.url, title: b.title || b.url, customImageKey: b.customImageKey }) },
                        b.showOnBar
                          ? { label: 'Move to bookmarks list only', onSelect: () => void act('bookmarkEdit', { id: b.id, patch: { showOnBar: false } }) }
                          : { label: 'Show on bookmarks bar', onSelect: () => void act('bookmarkEdit', { id: b.id, patch: { showOnBar: true } }) }
                      ]
                    })
                  }}
                >
                  <button type="button" className="browser-row-open" title={`${b.url}\n${folderName(b.folder)}${b.showOnBar ? '\nOn the bookmarks bar' : ''}`} onClick={() => onOpen(b.url)}>
                    <span className="browser-row-title">{b.title}</span>
                    <span className="browser-row-meta muted small">
                      {b.showOnBar ? '▤ On the bar · ' : ''}
                      {siteOf(b.url) || b.url}
                    </span>
                  </button>
                  <span className="browser-row-actions">
                    <IconButton
                      label={`Edit ${b.title}`}
                      onClick={() => {
                        setEdit(b.id)
                        setDraft({ title: b.title, url: b.url })
                      }}
                    >
                      <Icon name="edit" />
                    </IconButton>
                    <IconButton label={`Delete ${b.title}`} onClick={() => void act('bookmarkRemove', { id: b.id })}>
                      <Icon name="trash" />
                    </IconButton>
                  </span>
                </div>
              )
            )}
          </section>
        )
      })}
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
    </aside>
  )
}

type PwState = { available: boolean; reason: string; unreadable: boolean; needsAuth: boolean; logins: LoginInfo[]; never: string[] }
type Act = (a: string, p?: Record<string, unknown>) => Promise<Reply & Record<string, unknown>>

/** Saved passwords: review, reveal/copy (needs the PIN or password), edit, delete. Separate from cookies and history. */
export function Passwords({ act, offer, setOffer }: { act: Act; offer: boolean; setOffer: (v: boolean) => void }): React.JSX.Element {
  const [st, setSt] = useState<PwState | null>(null)
  const [auth, setAuth] = useState('')
  const [shown, setShown] = useState<{ id: string; text: string } | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [euser, setEuser] = useState('')
  const [epass, setEpass] = useState('')
  const [sure, setSure] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const load = useCallback(() => void act('pwState').then((r) => setSt(r as unknown as PwState)), [act])
  useEffect(load, [load])
  useEffect(() => {
    if (!shown) return
    const t = setTimeout(() => setShown(null), 10_000)
    return () => clearTimeout(t)
  }, [shown])
  const run = async (a: string, p: Record<string, unknown>, done = ''): Promise<boolean> => {
    const r = await act(a, p)
    setAuth('')
    setMsg(r.ok ? done : (r.error ?? ''))
    load()
    return r.ok
  }
  if (!st) return <p className="muted small">Loading saved passwords…</p>
  return (
    <div className="browser-passwords">
      <label className="check">
        <input type="checkbox" checked={offer} onChange={(e) => setOffer(e.target.checked)} /> Offer to save passwords when I sign in to a website
      </label>
      <p className="muted small">
        It always asks first. Passwords are kept on this computer, sealed with your Windows account{st.needsAuth ? ' and your app lock' : ''}, in a separate file that is not in settings, projects or backups. They are filled only after you click a suggestion, only on the exact website they were saved for. Malware running as you on this computer while the app is unlocked could still read them, as with other browsers. Saving a password is separate from staying signed in.
      </p>
      {!st.available && (
        <p className="muted small" role="alert">
          {st.reason}
        </p>
      )}
      {st.unreadable && (
        <div role="alert">
          <p className="small">The saved passwords cannot be opened (they were saved by another Windows account or under a different app lock). They are kept untouched until you reset them.</p>
          <button className={sure === 'reset' ? 'danger' : ''} onClick={() => (sure === 'reset' ? (setSure(null), void run('pwReset', {}, 'Saved passwords reset.')) : setSure('reset'))}>
            {sure === 'reset' ? 'Click again to delete them' : 'Reset saved passwords'}
          </button>
        </div>
      )}
      {st.needsAuth && st.logins.length > 0 && (
        <label className="field">
          <span>PIN or password (to reveal or copy)</span>
          <input type="password" autoComplete="off" value={auth} onChange={(e) => setAuth(e.target.value)} />
        </label>
      )}
      {!st.needsAuth && st.logins.length > 0 && <p className="muted small">No app lock is set, so Reveal and Copy only need a click. Set a PIN or password in Security to require it.</p>}
      {st.logins.length === 0 && st.available && !st.unreadable && <p className="muted small">No saved passwords.</p>}
      <ul className="browser-sites">
        {st.logins.map((l) => (
          <li key={l.id}>
            <div className="row">
              <span title={l.origin}>
                <strong>{l.origin.replace(/^https:\/\//, '')}</strong> — {l.username || '(no user name)'}
              </span>
            </div>
            {shown?.id === l.id && <code className="small">{shown.text}</code>}
            <div className="row">
              <button
                className="link small"
                onClick={async () => {
                  const r = await act('pwReveal', { loginId: l.id, auth })
                  setAuth('')
                  if (r.ok) setShown({ id: l.id, text: String(r['password'] ?? '') })
                  setMsg(r.ok ? 'Shown for 10 seconds.' : (r.error ?? ''))
                }}
              >
                Reveal
              </button>
              <button className="link small" onClick={() => void run('pwCopy', { loginId: l.id, auth }, 'Copied; the clipboard is cleared after 30 seconds.')}>
                Copy password
              </button>
              <button
                className="link small"
                onClick={() => {
                  setEditId(editId === l.id ? null : l.id)
                  setEuser(l.username)
                  setEpass('')
                }}
              >
                Edit
              </button>
              <button className="link small" onClick={() => void run('pwDelete', { loginId: l.id }, 'Deleted.')}>
                Delete
              </button>
            </div>
            {editId === l.id && (
              <div className="row wrap">
                <input aria-label="User name" value={euser} onChange={(e) => setEuser(e.target.value)} />
                <input aria-label="New password (leave empty to keep)" type="password" autoComplete="new-password" placeholder="New password (optional)" value={epass} onChange={(e) => setEpass(e.target.value)} />
                <button onClick={() => void run('pwEdit', { loginId: l.id, username: euser, password: epass }, 'Saved.').then((ok) => ok && setEditId(null))}>Save</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {st.never.length > 0 && (
        <>
          <p className="small">Never offered for:</p>
          <ul className="browser-sites">
            {st.never.map((o) => (
              <li key={o} className="row">
                <span>{o.replace(/^https:\/\//, '')}</span>
                <span className="spacer" />
                <button className="link small" onClick={() => void run('pwNeverRemove', { origin: o })}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {st.logins.length > 0 && (
        <button className={sure === 'all' ? 'danger' : ''} onClick={() => (sure === 'all' ? (setSure(null), void run('pwDeleteAll', {}, 'All saved passwords deleted.')) : setSure('all'))}>
          {sure === 'all' ? 'Click again to confirm' : 'Delete all saved passwords'}
        </button>
      )}
      {msg && (
        <p className="muted small" role="status">
          {msg}
        </p>
      )}
    </div>
  )
}

/** The browsing history of this profile: by day, searchable; open, delete one entry, clear a range. Never lists private visits (there are none). */
function History({ act, isPrivate, onOpen }: { act: Act; isPrivate: boolean; onOpen: (url: string) => void }): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null)
  const [keep, setKeep] = useState(true)
  const [sure, setSure] = useState<HistoryRange | null>(null)
  const load = useCallback(() => void act('historyList', { query }).then((r) => { setEntries((r['entries'] as HistoryEntry[]) ?? []); setKeep(r['keep'] !== false) }), [act, query])
  useEffect(() => {
    const t = setTimeout(load, 120)
    return () => clearTimeout(t)
  }, [load])
  const groups = useMemo(() => groupHistoryByDay(entries ?? [], Date.now()), [entries])
  const RANGE_LABEL: Record<HistoryRange, string> = { hour: 'Last hour', day: 'Last 24 hours', week: 'Last 7 days', all: 'All time' }
  // The four ranges are a rare, destructive action: one "Clear history…" menu in the box header (3451yi1a; the same
  // clearing also stays in Settings > Security > Browser). Choosing a range asks once more before deleting.
  const clearItems: MenuItem[] = HISTORY_RANGES.map((r) => ({ label: RANGE_LABEL[r], title: `Delete history: ${RANGE_LABEL[r].toLowerCase()}`, onSelect: () => setSure(r) }))
  return (
    <aside className="browser-side" aria-label="Browsing history" data-testid="browser-history">
      <div className="browser-card-head browser-side-head">
        <h3>History</h3>
        <span className="spacer" />
        {!isPrivate && <Menu label="Clear history…" ariaLabel="Clear history" className="ui-btn ui-btn-secondary browser-head-btn" title="Delete history from the last hour, day, week or all time" align="right" items={clearItems} />}
      </div>
      {isPrivate ? (
        <p className="muted small">Private Browsing keeps no history. Close this private window to wipe everything it held.</p>
      ) : (
        <>
          <input type="search" value={query} placeholder="Search history" aria-label="Search history" onChange={(e) => setQuery(e.target.value)} />
          {sure && (
            <div className="browser-card" role="alertdialog" aria-label="Clear history" data-testid="browser-history-confirm">
              <span className="small">Delete history: {RANGE_LABEL[sure].toLowerCase()}?</span>
              <div className="row">
                <Button
                  kind="danger"
                  onClick={() => {
                    const r = sure
                    setSure(null)
                    void act('historyClear', { range: r }).then(load)
                  }}
                >
                  Delete
                </Button>
                <Button onClick={() => setSure(null)}>Cancel</Button>
              </div>
            </div>
          )}
          {!keep && <p className="muted small">History is off (Settings). Nothing new is being saved.</p>}
          {entries !== null && groups.length === 0 && <p className="muted small">{query ? 'Nothing matches.' : 'No history yet.'}</p>}
          {groups.map((g) => (
            <section key={g.day} className="browser-history-day">
              <h4>{g.day}</h4>
              <ul className="browser-list">
                {g.entries.map((h) => (
                  <li key={`${h.at}:${h.url}`} className="browser-bm">
                    <button type="button" className="browser-row-open" title={h.url} onClick={() => onOpen(h.url)}>
                      <span className="browser-row-title">{h.title || siteOf(h.url) || h.url}</span>
                      <span className="browser-row-meta muted small">
                        {`${siteOf(h.url) || h.url} · ${new Date(h.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                      </span>
                    </button>
                    <span className="browser-row-actions">
                      <IconButton label="Delete this entry" onClick={() => void act('historyDelete', { url: h.url, at: h.at }).then(load)}>
                        <Icon name="trash" />
                      </IconButton>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </aside>
  )
}

/** Websites that hold cookies (remembered sign-ins), with sign-out per site. */
export function SignIns({ act }: { act: Act }): React.JSX.Element {
  const [sites, setSites] = useState<{ site: string; count: number }[] | null>(null)
  const load = useCallback(() => void act('signins').then((r) => setSites((r['sites'] as { site: string; count: number }[]) ?? [])), [act])
  return (
    <div>
      {sites === null ? (
        <button className="link small" onClick={load}>
          Show websites that remember me
        </button>
      ) : sites.length === 0 ? (
        <p className="muted small">No website is remembering you.</p>
      ) : (
        <ul className="browser-sites">
          {sites.map((s) => (
            <li key={s.site} className="row">
              <span>
                {s.site} <span className="muted">({s.count})</span>
              </span>
              <span className="spacer" />
              <button className="link small" onClick={() => void act('signOutSite', { site: s.site }).then(load)}>
                Sign out of this site
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Settings({ snap, tab, act }: { snap: BrowserSnapshot; tab: TabView | undefined; act: Act }): React.JSX.Element {
  const d = snap.data!
  const p = d.prefs
  const [home, setHome] = useState(p.homepage)
  const [msg, setMsg] = useState('')
  const [sure, setSure] = useState<string | null>(null)
  const [custom, setCustom] = useState(p.searchCustom)
  useEffect(() => setHome(p.homepage), [p.homepage])
  useEffect(() => setCustom(p.searchCustom), [p.searchCustom])
  const set = (patch: Record<string, unknown>): void => void act('prefs', { prefs: patch }).then((r) => setMsg(r.ok ? '' : (r.error ?? '')))
  const clear = (what: 'clearBookmarks', done: string): React.JSX.Element => (
    // Destructive: danger styling from the start (3451yi1b1a L5); the second click still confirms.
    <Button
      kind="danger"
      onClick={() => {
        if (sure !== what) return setSure(what)
        setSure(null)
        void act(what).then(() => setMsg(done))
      }}
    >
      {sure === what ? 'Click again to confirm' : 'Delete all bookmarks'}
    </Button>
  )
  return (
    <aside className="browser-side" aria-label="Browser settings">
      <h3 className="browser-side-head">Browser settings</h3>
      {/* 3451yi1a: single-column form (label above field) so no value is truncated; explanations sit behind "i" tips. */}
      <section className="browser-card" aria-label="Start">
        <h4>Homepage</h4>
        <label className="field">
          <span>Homepage address</span>
          <input value={home} title={home} onChange={(e) => setHome(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && set({ homepage: home })} />
        </label>
        {/* 3451yi1b1a M1: one button style in the group. Save, plus one "Use…" menu holding the three presets (none removed). */}
        <div className="row wrap" data-testid="browser-homepage-actions">
          <Button onClick={() => set({ homepage: home })}>Save</Button>
          <Menu
            label="Use…"
            ariaLabel="Use a preset homepage"
            title="Use the current page, Google or a blank page as the homepage"
            className="ui-btn ui-btn-secondary"
            items={[
              { label: 'Use current page', title: 'Use the page open in this tab', disabled: !tab?.url, onSelect: () => void act('useCurrent', { id: tab?.id }) },
              { label: 'Use Google', onSelect: () => set({ homepage: DEFAULT_HOMEPAGE }) },
              { label: 'Use blank page', onSelect: () => set({ homepageBlank: true }) }
            ]}
          />
        </div>
        {!p.homepage && <p className="muted small">The homepage is a blank page.</p>}
        <label className="field">
          <span>When the Browser opens</span>
          <select value={p.startup} onChange={(e) => set({ startup: e.target.value })}>
            <option value="homepage">Open the homepage</option>
            <option value="blank">Open a blank tab</option>
            <option value="restore">Restore the previous tabs</option>
          </select>
        </label>
      </section>
      <section className="browser-card" aria-label="Search">
        <label className="field">
          <span>Search engine</span>
          <select data-testid="browser-search-engine" value={p.searchEngine} onChange={(e) => set({ searchEngine: e.target.value })}>
            {SEARCH_ENGINES.map((s) => (
              <option key={s} value={s}>
                {SEARCH_ENGINE_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span className="browser-card-head">
            Custom search address
            <InfoTip topic="Custom search address">
              <p className="small">An https address with %s where the search text goes, for example https://example.com/search?q=%s</p>
            </InfoTip>
          </span>
          <input aria-label="Custom search address" value={custom} placeholder="https://example.com/search?q=%s" onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && set({ searchEngine: 'custom', searchCustom: custom })} />
        </div>
        <div className="row">
          <Button onClick={() => set({ searchEngine: 'custom', searchCustom: custom })}>Use custom search</Button>
        </div>
      </section>
      <section className="browser-card" aria-label="Bookmarks">
        <h4>Bookmarks</h4>
        <label className="check" title="Ctrl+Shift+B">
          <input type="checkbox" checked={p.showBar} onChange={(e) => set({ showBar: e.target.checked })} /> Show bookmarks bar
        </label>
        <div className="row wrap">{clear('clearBookmarks', 'Bookmarks deleted.')}</div>
      </section>
      <section className="browser-card" aria-label="Popups">
        <div className="browser-card-head">
          <h4>Popups</h4>
          <InfoTip topic="Popups">
            <p className="small">Windows a page opens without a click or key press are blocked, and a link you click opens as a new tab here. This is not an ad blocker and does not make a site safe.</p>
          </InfoTip>
        </div>
        <label className="check">
          <input type="checkbox" checked={p.blockPopups} onChange={(e) => set({ blockPopups: e.target.checked })} /> Block popups
        </label>
      {p.allowedSites.length > 0 && (
        <ul className="browser-sites">
          {p.allowedSites.map((s) => (
            <li key={s} className="row">
              <span>{s}</span>
              <span className="spacer" />
              <button className="link small" onClick={() => set({ allowedSites: p.allowedSites.filter((x) => x !== s) })}>
                Remove
              </button>
            </li>
          ))}
          <li>
            <button className="link small" onClick={() => void act('resetSites')}>
              Reset all exceptions
            </button>
          </li>
        </ul>
      )}
      </section>
      <section className="browser-card" aria-label="Media extraction">
        <div className="browser-card-head">
          <h4>Media extraction</h4>
          <InfoTip topic="Media extraction compatibility">
            <p className="small">
              Applies to the next media you save from a page. Enhanced Compatibility is for media that fails in Standard mode. It only makes the app more patient and tolerant when reading what a website sends:
            </p>
            <ul className="small">
              {COMPAT_CHANGES.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p className="small">Never changed by either mode:</p>
            <ul className="small">
              {HARD_GUARDS.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </InfoTip>
        </div>
        <label className="field">
          <span>Compatibility</span>
          <select value={p.extractCompat} onChange={(e) => set({ extractCompat: e.target.value })}>
            <option value="standard">Standard (recommended)</option>
            <option value="enhanced">Enhanced Compatibility</option>
          </select>
        </label>
      </section>
      {/* Lock, sign-ins, history, saved passwords and clearing live in Settings > Security > Browser (owner 2026-11-08). */}
      <section className="browser-card" aria-label="Privacy and lock">
        <h4>Privacy and lock</h4>
        <span className="muted small">Lock, history, sign-ins, saved passwords and clearing:</span>
        <div className="row">
          <Button data-testid="browser-security-link" onClick={openBrowserSecurity}>
            Security settings…
          </Button>
        </div>
      </section>
      {msg && (
        <p className="muted small" role="status">
          {msg}
        </p>
      )}
    </aside>
  )
}

interface BrowserMenuArgs {
  act: (a: string, p?: Record<string, unknown>) => Promise<unknown>
  setPanel: (p: Panel) => void
  isPrivate: boolean
  hasOthers: boolean
  tab: TabView | undefined
  showBar: boolean
}

/** The window items (shared with the tab context menu) and the "more" menu. */
function browserMenus({ act, setPanel, isPrivate, hasOthers, tab, showBar }: BrowserMenuArgs): { windowItems: MenuItem[]; moreItems: MenuItem[] } {
  const windowItems: MenuItem[] = [
    { label: 'New Browser window', shortcut: 'Ctrl+N', onSelect: () => void act('newWindow', {}) },
    { label: 'New private window', shortcut: 'Ctrl+Shift+N', onSelect: () => void act('newPrivateWindow', {}) },
    { label: isPrivate ? 'Turn off Private Browsing (closes this window)' : 'Turn on Private Browsing', onSelect: () => void act('togglePrivate', {}) },
    { label: 'History', shortcut: 'Ctrl+H', onSelect: () => setPanel('history') },
    { label: 'Merge all windows into this one', disabled: !hasOthers, onSelect: () => void act('mergeAll', {}) }
  ]
  const popOut: MenuItem[] = window.location.search.includes('view=') ? [] : [{ label: 'Pop out', title: 'Show the Browser in a window of its own, for a second monitor', onSelect: () => void window.api.workspace.popOut('browser') }]
  // Home, Media, Bookmarks, History and Lock are toolbar buttons; this menu holds the rest (no duplicate controls).
  const moreItems: MenuItem[] = [
    { label: 'Open externally', title: 'Open this page in your usual browser, for sign-ins that do not work here', disabled: !tab?.url, onSelect: () => void act('external', { id: tab?.id }) },
    { separator: true, label: '' },
    { label: 'Browser settings…', onSelect: () => setPanel('settings') },
    { label: showBar ? 'Hide bookmarks bar' : 'Show bookmarks bar', shortcut: 'Ctrl+Shift+B', onSelect: () => void act('prefs', { prefs: { showBar: !showBar } }) },
    { separator: true, label: '' },
    { label: 'New tab', onSelect: () => void act('open', {}) },
    ...windowItems,
    ...popOut
  ]
  return { windowItems, moreItems }
}

/** Opens the panel another part of the app asked for (before or after this view mounted). */
function usePanelRequests(setPanel: (p: Panel) => void): void {
  useEffect(() => {
    if (pendingPanel) {
      setPanel(pendingPanel)
      pendingPanel = null
    }
    const on = (e: Event): void => {
      setPanel((e as CustomEvent<Panel>).detail)
      pendingPanel = null
    }
    window.addEventListener('mm-browser-panel', on)
    return () => window.removeEventListener('mm-browser-panel', on)
  }, [setPanel])
}

/** The Browser snapshot (first read + pushes) and the page right-click menu's choices that need this panel. */
function useBrowserState(setSnap: (s: BrowserSnapshot) => void, setNote: (t: string) => void, setMediaEv: (e: MediaDialogRequest) => void): void {
  useEffect(() => {
    let live = true
    // A refused read (decoy session) shows an ordinary blank Browser, not a loading screen.
    void window.api.browser.get().then((s) => live && setSnap(s), () => live && setSnap(blankBrowserSnapshot()))
    const off = window.api.browser.onState((s) => setSnap(s))
    // Choices from the page's right-click menu that need this panel: a message, Add to Home, or the media dialog.
    const offMenu = window.api.browser.onMenu((e) => {
      if (e.type === 'message') setNote(e.text)
      else if (e.type === 'add-home') void applyBookmarkTileToHome(e.tile)
      else setMediaEv(e)
    })
    return () => {
      live = false
      off()
      offMenu()
    }
  }, [setSnap, setNote, setMediaEv])
}

function ParkedStill({ src }: { src: string | null }): React.JSX.Element {
  if (!src) return <div className="browser-start muted">The page is hidden while a menu or dialog is open.</div>
  return (
    <img
      className="browser-parked-still"
      data-testid="browser-parked-still"
      src={src}
      alt=""
      draggable={false}
      style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none', userSelect: 'none' }}
    />
  )
}

type ParkAct = (a: string) => Promise<Reply & Record<string, unknown>>

/** Park: capture a still, then hide the WebContentsView; restore when the last overlay closes. */
function useParkedStill(
  covered: boolean,
  pageReady: boolean,
  tabId: number | undefined,
  act: ParkAct,
  setParkedStill: (s: string | null) => void,
  setParkHideReady: (b: boolean) => void
): void {
  useEffect(() => {
    if (!covered || !pageReady) {
      setParkedStill(null)
      setParkHideReady(covered)
      return
    }
    let gone = false
    setParkHideReady(false)
    // Use existing `act` → window.api.browser.do call site (do not add another direct IPC site).
    void act('captureStill').then((r) => {
      if (gone) return
      setParkedStill(captureStillDataUrl(r))
      setParkHideReady(true)
    })
    return () => {
      gone = true
    }
  }, [covered, pageReady, tabId, act, setParkedStill, setParkHideReady])
}

export function BrowserView({ allowPreviewsWhileLocked = false }: { allowPreviewsWhileLocked?: boolean } = {}): React.JSX.Element {
  const [snap, setSnap] = useState<BrowserSnapshot | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [text, setText] = useState('')
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState('')
  const [mediaEv, setMediaEv] = useState<MediaDialogRequest | null>(null)
  const [editBm, setEditBm] = useState<string | null>(null)
  const [addBm, setAddBm] = useState<{ id: string; title: string; url: string } | null>(null)
  const [tabMenu, setTabMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  /** Harness-only: show the page media context menu in the DOM (overlay child windows are not in Page.captureScreenshot). */
  const [harnessMenu, setHarnessMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  const [parkedStill, setParkedStill] = useState<string | null>(null)
  /** After a capture (or when there is nothing to capture), allow bounds(visible=false). */
  const [parkHideReady, setParkHideReady] = useState(false)
  const page = useRef<HTMLDivElement>(null)
  const covered = useCovered()
  const activeDownloads = useActiveBrowserDownloadCount()
  /** Fresh / no-Library profiles: store hook (optional api.library; lock tests omit it). */
  const libraryMissing = useLibraryMissing()
  const sendBlock = browserSendToProjectBlockReason(libraryMissing)

  usePanelRequests(setPanel)
  useBrowserState(setSnap, setNote, setMediaEv)

  const act = useCallback(async (a: string, p?: Record<string, unknown>): Promise<Reply & Record<string, unknown>> => {
    const r = await window.api.browser.do(a, p)
    // Park captures are best-effort; never surface "No live page" in the Browser note strip.
    if (a === 'captureStill') return r
    if (!r.ok && r.error) setNote(r.error)
    else setNote('')
    return r
  }, [])
  const unlock = useCallback((secret: string) => act('unlock', { auth: secret }), [act])

  const tab = snap?.state.tabs.find((t) => t.id === snap.state.active)
  useEffect(() => {
    const on = (e: Event): void => {
      const detail = (e as CustomEvent<{ x?: number; y?: number } | null>).detail
      if (!detail) {
        setHarnessMenu(null)
        return
      }
      const rect = page.current?.getBoundingClientRect()
      const x = detail.x ?? (rect ? rect.left + 80 : 120)
      const y = detail.y ?? (rect ? rect.top + 80 : 180)
      const entries = buildMenu({
        locked: false,
        pageUrl: tab?.url || 'https://example.org/coast',
        linkUrl: '',
        srcUrl: 'https://example.org/coast/waves.wav',
        mediaType: 'audio',
        media: { certainty: 'likely', note: '' },
        canBack: false,
        canForward: false,
        hasSelection: false,
        editable: false,
        canPaste: false
      })
      setHarnessMenu({
        x,
        y,
        items: entries.map((en) => ({
          label: en.label,
          disabled: !en.enabled,
          title: en.reason,
          onSelect: () => setHarnessMenu(null)
        }))
      })
    }
    window.addEventListener('mm-harness-browser-media-menu', on)
    return () => window.removeEventListener('mm-harness-browser-media-menu', on)
  }, [tab?.url])
  const blank = tabIsBlank(tab)
  /** Page content is ready; menus/dialogs park it via `covered` (still + hide), they do not clear readiness. */
  const pageReady = browserPageReady({ hasSnap: !!snap, locked: !!snap?.state.locked, tab })
  // Keep the native view visible until captureStill finishes so the parked <img> is not blank.
  const pageVisible = browserPageVisible(pageReady, covered, parkHideReady)

  useParkedStill(covered, pageReady, tab?.id, act, setParkedStill, setParkHideReady)

  // Electron + WebContentsView: -webkit-app-region: drag on the integrated title row can ignore nested
  // no-drag holes, so real OS clicks on File/Edit/…, the account button (and sometimes siblings) do nothing
  // while CDP/DOM clicks still work (FIX-browser-header-clicks-dead-real-mouse). While Browser is mounted
  // (before the native page view attaches), force chrome rows to no-drag and leave a thin drag strip.
  // Apply on mount — not only when pageReady — so the native drag map is updated before WebContentsView.
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-browser-page-live', '1')
    const style = document.createElement('style')
    style.setAttribute('data-mm-browser-nodrag', '1')
    style.textContent = `
html[data-chrome='integrated'][data-browser-page-live] .header-row1,
html[data-chrome='integrated'][data-browser-page-live] .home-menu-row,
html[data-chrome='integrated'][data-browser-page-live] .view-head {
  -webkit-app-region: no-drag !important;
}
html[data-chrome='integrated'][data-browser-page-live] .header-row1 :is(button, input, select, textarea, a, nav, label, [role='radiogroup'], [role='menu'], [role='menubar'], .save-status),
html[data-chrome='integrated'][data-browser-page-live] .home-menu-row :is(button, input, select, textarea, a, nav, label, [role='radiogroup'], [role='menu'], [role='menubar'], .home-menu-hint),
html[data-chrome='integrated'][data-browser-page-live] .view-head :is(button, input, select, a),
html[data-chrome='integrated'][data-browser-page-live] .menubar,
html[data-chrome='integrated'][data-browser-page-live] .header-spacer,
html[data-chrome='integrated'][data-browser-page-live] .header-row2,
html[data-chrome='integrated'][data-browser-page-live] .header-row3,
html[data-chrome='integrated'][data-browser-page-live] .studio-bar,
html[data-chrome='integrated'][data-browser-page-live] .browser-view,
html[data-chrome='integrated'][data-browser-page-live] .browser-view * {
  -webkit-app-region: no-drag !important;
}
`
    document.head.appendChild(style)
    // CRITICAL: with WebContentsView attached, ANY remaining drag region can make Chromium treat the
    // whole window as caption (real clicks swallowed; CDP still works). Zero drag regions while Browser is up.
    const markNoDrag = (): void => {
      for (const el of document.querySelectorAll<HTMLElement>(
        '.header-row1, .header-row2, .header-row3, .header-spacer, .menubar, .menubar-btn, .studio-bar, .studio-pill, .home-avatar, .view-head, [data-testid="account-menu"], [data-testid="bookmarks-bar-all"], .bm-chip, .browser-view'
      )) {
        el.style.setProperty('-webkit-app-region', 'no-drag')
      }
    }
    markNoDrag()
    // Force Chromium to republish draggable regions (dynamic CSS alone can leave a stale native map).
    const bump = (): void => {
      markNoDrag()
      const prev = root.style.transform
      root.style.transform = 'translateZ(0)'
      void root.offsetHeight
      root.style.transform = prev
    }
    bump()
    // jsdom (unit tests) has no rAF; schedule a second bump when available.
    const raf =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame
        : (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0) as unknown as number
    raf(bump)
    return () => {
      root.removeAttribute('data-browser-page-live')
      style.remove()
      for (const el of document.querySelectorAll<HTMLElement>(
        '.header-row1, .header-row2, .header-row3, .header-spacer, .menubar, .menubar-btn, .studio-bar, .studio-pill, .home-avatar, .view-head, [data-testid="account-menu"], [data-testid="bookmarks-bar-all"], .bm-chip, .browser-view'
      )) {
        el.style.removeProperty('-webkit-app-region')
      }
      bump()
    }
  }, [])

  // The page is a native view: tell the main process where it goes and whether it shows.
  const report = useCallback(() => {
    const el = page.current
    if (!el) return
    const r = el.getBoundingClientRect()
    // Never report zero-size while the page is ready and only a menu/tooltip is open.
    const show = pageVisible
    void window.api.browser.bounds({ x: r.x, y: r.y, width: r.width, height: r.height }, show).catch(() => {})
  }, [pageVisible])
  useEffect(() => {
    report()
    const el = page.current
    const ro = el ? new ResizeObserver(report) : null
    if (el && ro) ro.observe(el)
    window.addEventListener('resize', report)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', report)
    }
  }, [report, panel, snap?.state.locked])
  useEffect(() => () => void window.api.browser.bounds({ x: 0, y: 0, width: 0, height: 0 }, false).catch(() => {}), [])
  useEffect(() => {
    if (!editing) setText(tab?.url ?? '')
  }, [tab?.url, tab?.id, editing])

  if (!snap) return <div className="browser-view loading">Loading…</div>
  const { state, data } = snap
  if (state.locked || !data) {
    return (
      <div className="browser-view">
        <BrowserUnlock onUnlock={unlock} />
      </div>
    )
  }
  // Locals for nested shells (TS does not keep early-return narrowing inside nested functions).
  const liveSnap = snap
  const liveData = data
  const bookmarked = !!tab && liveData.bookmarks.some((b) => b.url === tab.url)
  const site = tab ? siteOf(tab.url) : null
  const blocked = tab?.blocked ?? []
  const others = state.windows.filter((w) => w.id !== state.windowId)
  const moveItems = (id: number): MenuItem[] => [
    { label: 'Move to new window', onSelect: () => void act('moveTab', { id, to: 'new' }) },
    { label: 'Move to window', disabled: !others.length, items: others.map((w) => ({ label: w.label, onSelect: () => void act('moveTab', { id, to: w.id }) })) }
  ]
  const isPrivate = state.private
  const { windowItems, moreItems } = browserMenus({ act, setPanel, isPrivate, hasOthers: others.length > 0, tab, showBar: liveData.prefs.showBar })
  const MIME = 'application/x-mm-browser-tab'

  function browserShellTabs(): React.JSX.Element {
    return (
      <div
        className="browser-tabs"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes(MIME)) {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'move'
          }
        }}
        onDrop={(e) => {
          // A tab dragged here from another Browser window joins this one.
          const id = parseDroppedTabId(e.dataTransfer.getData(MIME))
          if (id === null || tabAlreadyHere(id, state.tabs.map((t) => t.id))) return
          e.preventDefault()
          void act('moveTab', { id, to: 'here' })
        }}
      >
        <div className="browser-tablist" role="group" aria-label="Browser tabs">
          {state.tabs.map((t) => (
            <div
              key={t.id}
              className={`browser-tab${t.id === state.active ? ' active' : ''}`}
              draggable
              onContextMenu={(e) => {
                e.preventDefault()
                setTabMenu({ x: e.clientX, y: e.clientY, items: [...moveItems(t.id), { separator: true, label: '' }, ...windowItems, { separator: true, label: '' }, { label: 'Close tab', onSelect: () => void act('close', { id: t.id }) }] })
              }}
              onDragStart={(e) => {
                e.dataTransfer.setData(MIME, String(t.id))
                e.dataTransfer.setData('text/plain', t.title || t.url)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragEnd={(e) => {
                // Let go over nothing that takes it (not another window's tab strip): the tab tears off into a window of its own.
                if (shouldTearOffTab(e.dataTransfer.dropEffect, e.screenX, e.screenY)) void act('moveTab', { id: t.id, to: 'new', x: e.screenX, y: e.screenY })
              }}
            >
              <span className="browser-tab-dot" aria-hidden="true" />
              <button className="browser-tab-title" aria-pressed={t.id === state.active} title={t.title || t.url || 'New tab'} onClick={() => void act('activate', { id: t.id })}>
                {t.loading ? '… ' : ''}
                {tabTitleBody(t, isPrivate)}
              </button>
              <button className="icon-btn browser-tab-close" aria-label="Close tab" title="Close this tab" onClick={() => void act('close', { id: t.id })}>
                ✕
              </button>
            </div>
          ))}
        </div>
        <button className="icon-btn" aria-label="New tab" title="Open a new blank tab" onClick={() => void act('open', {})}>
          +
        </button>
      </div>
    )
  }

  function browserShellBar(): React.JSX.Element {
    return (
      <div className="browser-bar">
        <Toolbar
          label="Page navigation"
          items={[
            { id: 'back', label: 'Back', icon: '◀', group: 'nav', disabled: !tab?.canBack, run: () => void act('back', { id: tab?.id }) },
            { id: 'forward', label: 'Forward', icon: '▶', group: 'nav', disabled: !tab?.canForward, run: () => void act('forward', { id: tab?.id }) },
            { id: 'reload', label: tab?.loading ? 'Stop loading' : 'Reload', icon: tab?.loading ? '✕' : '⟳', group: 'nav', disabled: !tab, run: () => void act(navReloadAction(tab?.loading), { id: tab?.id }) },
            { id: 'home', testId: 'browser-home', label: 'Home', icon: <Icon name="home" />, hint: 'go to the Browser homepage', group: 'nav', disabled: !tab, run: () => void act('home', { id: tab?.id }) }
          ]}
        />
        <form
          className="browser-address"
          onSubmit={(e) => {
            e.preventDefault()
            if (!tab) return
            void act('go', { id: tab.id, text })
            setEditing(false)
            // The page gets the attention after Enter (as in other browsers): the field does not keep focus + full selection.
            e.currentTarget.querySelector('input')?.blur()
          }}
        >
          <span className="browser-address-lock" aria-hidden="true">
            {addressLockGlyph(tab?.url)}
          </span>
          <input
            value={text}
            disabled={!tab}
            onFocus={(e) => {
              setEditing(true)
              e.currentTarget.select()
            }}
            onBlur={() => setEditing(false)}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search or type a web address"
            aria-label="Address"
            spellCheck={false}
          />
          {isPrivate && (
            <span
              className="browser-address-badge"
              data-testid="browser-private-badge"
              title="Private Browsing: nothing from this window is kept. Closing it wipes its cookies and site data."
            >
              <Badge tone="accent">Private Browsing</Badge>
            </span>
          )}
          <IconButton
            className="browser-address-star"
            label={bookmarked ? 'Remove bookmark' : 'Bookmark this page'}
            aria-pressed={bookmarked}
            disabled={!tab?.url}
            title={bookmarked ? 'Bookmark (right-click: Add to Home)' : 'Bookmark this page'}
            onClick={() => {
              if (!tab?.url) return
              if (bookmarked) {
                setAddBm(null)
                void act('bookmark', { id: tab.id })
                return
              }
              // Add immediately (bar + list), then open the name dialog prefilled with the page title.
              void act('bookmark', { id: tab.id }).then(async () => {
                const rows = await listBrowserBookmarks()
                const bm = rows.find((b) => b.url === tab.url)
                if (bm) setAddBm({ id: bm.id, title: bm.title || tab.title || tab.url, url: bm.url })
              })
            }}
            onContextMenu={(e) => {
              e.preventDefault()
              if (!tab?.url) return
              const existing = liveData.bookmarks.find((b) => b.url === tab.url)
              const items: MenuItem[] = existing
                ? [
                    {
                      label: 'Rename…',
                      onSelect: () => {
                        setEditBm(existing.id)
                        setPanel('bookmarks')
                      }
                    },
                    {
                      label: 'Change image…',
                      items: [
                        { label: 'From library', onSelect: () => void pickBookmarkCustomImage(existing.id, 'library') },
                        { label: 'From computer', onSelect: () => void pickBookmarkCustomImage(existing.id, 'computer') },
                        { label: 'Reset to site icon', onSelect: () => void resetBookmarkCustomImage(existing.id) }
                      ]
                    },
                    { label: 'Add to Home', onSelect: () => void addBrowserBookmarkToHome({ id: existing.id, url: existing.url, title: existing.title || existing.url, customImageKey: existing.customImageKey }) },
                    { label: 'Remove bookmark', onSelect: () => void act('bookmark', { id: tab.id }) }
                  ]
                : [
                    {
                      label: 'Bookmark and add to Home',
                      onSelect: () => {
                        void (async () => {
                          await act('bookmark', { id: tab.id })
                          const rows = await listBrowserBookmarks()
                          const bm = rows.find((b) => b.url === tab.url)
                          if (bm) await addBrowserBookmarkToHome({ id: bm.id, url: bm.url, title: bm.title || bm.url })
                        })()
                      }
                    }
                  ]
              setTabMenu({ x: e.clientX, y: e.clientY, items })
            }}
          >
            <Icon name="star" />
          </IconButton>
        </form>
        <Button
          kind="primary"
          data-testid="browser-media"
          aria-pressed={panel === 'media'}
          disabled={!tab?.url}
          title={panel === 'media' ? `Media on this page: ${BOX_OPEN_HINT}` : 'Media on this page: list the video, audio and images found here and save them to the Library'}
          onClick={() => setPanel((cur) => (cur === 'media' ? null : 'media'))}
        >
          <Icon name="media" /> Media
          {tab && tab.media.count > 0 ? <Badge tone="neutral">{tab.media.count}</Badge> : null}
        </Button>
        <Button
          kind={panel === 'media' ? 'secondary' : 'primary'}
          data-testid="browser-save-to-library"
          aria-pressed={panel === 'media'}
          disabled={!tab?.url}
          title={
            libraryMissing
              ? 'Save to Library: there is no Library yet. Set one up in the Library tab first.'
              : panel === 'media'
                ? `Save to Library: Media is ${BOX_OPEN_HINT}`
                : 'Save to Library: open Media on this page with Add to the Library on'
          }
          onClick={() => {
            // Action, not a toggle: open Media (or refresh) with Library destination on; close via Media / ×.
            // Extra Library effect stays honest: checkbox stays disabled when missing (no new IPC).
            markBrowserForceLibrary()
            setPanel('media')
            window.dispatchEvent(new CustomEvent('mm-browser-save-to-library'))
          }}
        >
          <Icon name="download" /> Save to Library
        </Button>
        <Button
          data-testid="browser-send-to-project"
          aria-pressed={panel === 'media'}
          disabled={!tab?.url || !!sendBlock}
          title={
            !tab?.url
              ? 'Send to project: open a page first'
              : sendBlock
                ? `Send to project: ${sendBlock}`
                : panel === 'media'
                  ? `Send to project: Media is ${BOX_OPEN_HINT}`
                  : 'Send to project: open Media on this page, save to the Library, then add to the open project'
          }
          onClick={() => {
            markBrowserForceLibrary()
            markBrowserForceSendToProject()
            setPanel('media')
            window.dispatchEvent(new CustomEvent('mm-browser-send-to-project'))
          }}
        >
          <Icon name="importFolder" /> Send to project
        </Button>
        <Toolbar
          label="Browser tools"
          pressedLook
          items={[
            {
              id: 'downloads',
              testId: 'browser-downloads-btn',
              label: 'Downloads',
              icon: (
                <>
                  <Icon name="download" />
                  {activeDownloads > 0 ? <Badge tone="accent">{activeDownloads}</Badge> : null}
                </>
              ),
              hint: panel === 'downloads' ? BOX_OPEN_HINT : 'media downloads from this Browser: progress, pause and cancel',
              group: 'boxes',
              pressed: panel === 'downloads',
              run: () => setPanel((cur) => (cur === 'downloads' ? null : 'downloads'))
            },
            {
              id: 'captures',
              testId: 'browser-captures-btn',
              label: 'Captures',
              icon: <Icon name="captures" />,
              hint: panel === 'captures' ? BOX_OPEN_HINT : 'Library items saved from this Browser',
              group: 'boxes',
              pressed: panel === 'captures',
              run: () => setPanel((cur) => (cur === 'captures' ? null : 'captures'))
            },
            { id: 'bookmarks', testId: 'browser-bookmarks', label: 'Bookmarks', icon: <Icon name="bookmarks" />, hint: panel === 'bookmarks' ? BOX_OPEN_HINT : 'search, open and edit your bookmarks', group: 'boxes', pressed: panel === 'bookmarks', run: () => setPanel((cur) => (cur === 'bookmarks' ? null : 'bookmarks')) },
            { id: 'history', testId: 'browser-history-btn', label: 'History', icon: <Icon name="history" />, shortcut: 'Ctrl+H', hint: panel === 'history' ? BOX_OPEN_HINT : undefined, group: 'boxes', pressed: panel === 'history', run: () => setPanel((cur) => (cur === 'history' ? null : 'history')) },
            {
              id: 'private',
              testId: 'browser-private-toggle',
              label: 'Private Browsing',
              icon: <Icon name="private" />,
              shortcut: isPrivate ? undefined : 'Ctrl+Shift+N',
              hint: isPrivate ? 'on in this window. Click to turn it off (closes this window and wipes it)' : 'opens a private window; nothing is kept',
              group: 'safety',
              pressed: isPrivate,
              run: () => void act('togglePrivate', {})
            },
            // The Browser lock reuses the app lock (no second password); without one it says where to set it up. Its own
            // glyph (page + padlock) and, at wide windows, a "Lock Browser" text label keep it apart from the app "Lock".
            {
              id: 'lock',
              testId: 'browser-lock',
              label: 'Lock Browser',
              icon: <><Icon name="browserLock" /><span className="browser-tb-label">Lock Browser</span></>,
              hint: state.canProtect ? 'hides the Browser pages until you enter your PIN or password (the app stays open)' : 'set up a PIN or password in Settings > Security first',
              group: 'safety',
              disabled: !state.canProtect,
              run: () => void act('lock')
            }
          ]}
        />
        {/* The ⋯ button opens the Settings box, so it shows the same pressed state while that box is open (3451yi1b1a M2). */}
        <Menu
          label="⋯"
          ariaLabel="More Browser actions"
          className="browser-more"
          pressed={panel === 'settings'}
          title={panel === 'settings' ? 'Browser settings are open (close them with × in the box). Also: open externally, bookmarks bar, tabs and windows' : 'Open externally, Browser settings, bookmarks bar, tabs and windows'}
          align="right"
          items={moreItems}
        />
      </div>
    )
  }

  function browserShellBookmarksBar(): React.JSX.Element | null {
    if (!barVisible(liveData.prefs.showBar, liveData.bookmarks)) return null
    return (
      <BookmarksBar
        bookmarks={liveData.bookmarks}
        act={act}
        allowPreviewsWhileLocked={allowPreviewsWhileLocked}
        onOpen={(url) => void (tab ? act('go', { id: tab.id, text: url }) : act('open', { text: url }))}
        onNewTab={(url) => void act('open', { text: url })}
        onEdit={(id) => {
          setEditBm(id)
          setPanel('bookmarks')
        }}
      />
    )
  }

  function browserShellAddBm(): React.JSX.Element | null {
    if (!addBm) return null
    return (
      <form
        className="browser-add-bm"
        data-testid="browser-add-bookmark"
        onSubmit={(e) => {
          e.preventDefault()
          void renameBrowserBookmark(addBm.id, addBm.title, addBm.url).then(() => setAddBm(null))
        }}
      >
        <strong>Bookmark name</strong>
        <input /* qa-ui-allow: Add bookmark name field (prefilled page title) */
          autoFocus
          aria-label="Bookmark name"
          value={addBm.title}
          onChange={(e) => setAddBm({ ...addBm, title: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              setAddBm(null)
            }
          }}
        />
        <p className="muted small">{addBm.url}</p>
        <div className="row">
          <Button kind="primary" type="submit">
            Save
          </Button>
          <Button type="button" onClick={() => setAddBm(null)}>
            Cancel
          </Button>
        </div>
      </form>
    )
  }

  function browserShellNotices(): React.JSX.Element {
    return (
      <>
        {mediaEv && <BrowserMediaDialog key={`${mediaEv.mode}:${mediaEv.ids.join(',')}`} ev={mediaEv} act={act} onClose={() => setMediaEv(null)} />}
        {blocked.length > 0 && tab && (
          <div className="browser-popups" role="status">
            <strong>{blockedPopupsHeading(blocked.length)}</strong>
            {blocked.map((b) => (
              <div key={b.id} className="row">
                <code title="Where the page tried to open">{shortPopupUrl(b.url)}</code>
                <span className="spacer" />
                <button onClick={() => void act('popup', { id: tab.id, popupId: b.id, mode: 'once' })}>Allow once</button>
                {b.site && <button onClick={() => void act('popup', { id: tab.id, popupId: b.id, mode: 'always' })}>Always allow {b.site}</button>}
                <button onClick={() => void act('popup', { id: tab.id, popupId: b.id, mode: 'dismiss' })}>Dismiss</button>
              </div>
            ))}
          </div>
        )}
        {tab?.savePrompt && (
          <div className="browser-popups" role="status">
            <strong>{savePasswordHeading(tab.savePrompt)}</strong>
            <div className="row">
              <button onClick={() => void act('pwSave', { id: tab.id })}>{savePasswordConfirmLabel(tab.savePrompt.update)}</button>
              <button onClick={() => void act('pwNever', { id: tab.id })}>Never for this site</button>
              <button onClick={() => void act('pwDismiss', { id: tab.id })}>Not now</button>
            </div>
          </div>
        )}
        {tab && !tab.savePrompt && tab.logins.length > 0 && (
          <div className="browser-popups" role="status">
            <strong>Saved password for {site}</strong>
            <div className="row wrap">
              {tab.logins.map((l) => (
                <button key={l.id} title="Fill the sign-in form on this page" onClick={() => void act('pwFill', { id: tab.id, loginId: l.id })}>
                  Fill {l.username || 'saved password'}
                </button>
              ))}
            </div>
          </div>
        )}
        {tab && tab.denied.length > 0 && <div className="browser-popups muted small">{deniedPermissionsNote(tab.denied)}</div>}
        {note && (
          <div className="browser-note" role="alert">
            {note}
          </div>
        )}
      </>
    )
  }

  function browserShellPage(): React.JSX.Element {
    return (
      <div className="browser-page" ref={page}>
        {blank && (
          <div className="browser-start">
            <h2>New tab</h2>
            <p className="muted browser-start-line">
              Type an address or a search above, or open a bookmark.
              <InfoTip topic="Signing in to websites">
                <p className="small">{ASK}</p>
              </InfoTip>
            </p>
            <button onClick={() => void act('home', { id: tab?.id })}>Open the homepage</button>
            {liveData.bookmarks.slice(0, 12).map((b) => (
              <button key={b.id} className="link" onClick={() => void act('go', { id: tab?.id, text: b.url })}>
                {b.title}
              </button>
            ))}
          </div>
        )}
        {tab?.error && (
          <div className="browser-start" role="alert">
            <h2>This page did not open</h2>
            <p>{tab.error}</p>
            {tab.url && <button onClick={() => void act('reload', { id: tab.id })}>Try again</button>}
            {tab.url && <button onClick={() => void act('external', { id: tab.id })}>Open in external browser</button>}
            <p className="muted small">{ASK}</p>
            {site && <p className="muted small">{site}</p>}
          </div>
        )}
        {!tab && <div className="browser-start">No tab is open. Use + to open one.</div>}
        {tab && covered && !blank && !tab.error && <ParkedStill src={parkedStill} />}
      </div>
    )
  }

  function browserShellSide(): React.JSX.Element | null {
    if (!panel) return null
    // Each box (Bookmarks, Media, History, Downloads, Settings) is its own panel, opened from its own button or menu
    // Own boxes (owner 2026-11-08): History, settings, Downloads, Captures — never a Downloads|Captures|Bookmarks strip.
    return (
      <div className="browser-sidewrap" data-panel={panel}>
        <IconButton className="browser-side-close" label={`Close ${PANEL_NAMES[panel]}`} onClick={() => setPanel(null)}>
          ✕
        </IconButton>
        {panel === 'bookmarks' && <Bookmarks snap={liveSnap} act={act} startEdit={editBm} onOpen={(url) => void (tab ? act('go', { id: tab.id, text: url }) : act('open', { text: url }))} />}
        {panel === 'media' && <PageMedia tab={tab} act={act} onDialog={setMediaEv} />}
        {panel === 'history' && <History act={act} isPrivate={isPrivate} onOpen={(url) => void act('historyOpen', { url })} />}
        {panel === 'downloads' && <BrowserDownloads isPrivate={isPrivate} />}
        {panel === 'captures' && <BrowserCaptures isPrivate={isPrivate} />}
        {panel === 'settings' && <Settings snap={liveSnap} tab={tab} act={act} />}
        {isPrivate && (
          <div className="browser-private-card" data-testid="browser-private-card">
            <strong>Private Browsing</strong>
            <span>This window keeps no history, cookies or cache after you close it.</span>
          </div>
        )}
      </div>
    )
  }

  return (
    <div
      className={`browser-view${isPrivate ? ' private' : ''}`}
      data-private={isPrivate ? 'true' : undefined}
      data-page-live={pageReady ? 'true' : undefined}
      onKeyDown={(e) => {
        const action = browserKeyAction(e)
        if (action === 'toggle-history') {
          e.preventDefault()
          setPanel((cur) => (cur === 'history' ? null : 'history'))
          return
        }
        if (action === 'new-private-window') {
          e.preventDefault()
          e.stopPropagation()
          void act('newPrivateWindow', {})
          return
        }
        if (action === 'new-window') {
          e.preventDefault()
          e.stopPropagation()
          void act('newWindow', {})
        }
      }}
    >
      {browserShellTabs()}
      {tabMenu && <ContextMenu {...tabMenu} onClose={() => setTabMenu(null)} />}
      {harnessMenu && <ContextMenu {...harnessMenu} onClose={() => setHarnessMenu(null)} />}
      {browserShellBar()}
      {browserShellBookmarksBar()}
      {browserShellAddBm()}
      {browserShellNotices()}
      <div className="browser-main">
        {browserShellPage()}
        {browserShellSide()}
      </div>
    </div>
  )
}
