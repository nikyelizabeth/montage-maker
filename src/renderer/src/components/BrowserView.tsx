import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_HOMEPAGE, searchBookmarks, siteOf, type Bookmark, type BrowserSnapshot, type TabView } from '../../../shared/browser'

type Panel = null | 'bookmarks' | 'settings'
type Reply = { ok: boolean; error?: string }

const ASK = 'Some sites (for example ones that use passkeys or refuse embedded browsers) will not let you sign in here. Use "Open in external browser" for those.'

/** True while an app dialog or menu is open: the page is a separate native view and would draw over it. */
function useCovered(): boolean {
  const [covered, setCovered] = useState(false)
  useEffect(() => {
    const check = (): void => setCovered(!!document.querySelector('.modal-backdrop, .menu[role="menu"], .lock-screen'))
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [])
  return covered
}

function Unlock({ onUnlock }: { onUnlock: (secret: string) => Promise<Reply> }): React.JSX.Element {
  const [secret, setSecret] = useState('')
  const [err, setErr] = useState('')
  return (
    <form
      className="browser-locked"
      onSubmit={(e) => {
        e.preventDefault()
        void onUnlock(secret).then((r) => {
          setSecret('')
          setErr(r.ok ? '' : (r.error ?? 'Could not unlock.'))
        })
      }}
    >
      <h2>The Browser is locked</h2>
      <p className="muted">Pages, addresses, bookmarks and history are hidden and nothing is loading. Enter your PIN or password to open it again; your pages are reloaded when you do.</p>
      <input type="password" autoFocus value={secret} onChange={(e) => setSecret(e.target.value)} aria-label="PIN or password" placeholder="PIN or password" autoComplete="off" />
      <button className="primary" type="submit" disabled={!secret}>
        Unlock Browser
      </button>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <p className="muted small">This is an access lock for the Browser tab. It does not encrypt the saved sign-ins and site data, which are kept in this app&apos;s data folder.</p>
    </form>
  )
}

function Bookmarks({ snap, act, onOpen }: { snap: BrowserSnapshot; act: (a: string, p?: Record<string, unknown>) => Promise<Reply>; onOpen: (url: string) => void }): React.JSX.Element {
  const data = snap.data!
  const [list, setList] = useState<Bookmark[]>(data.bookmarks)
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<string | null>(null)
  const [draft, setDraft] = useState({ title: '', url: '' })
  const [folder, setFolder] = useState('')
  useEffect(() => setList(data.bookmarks), [data.bookmarks])
  const shown = useMemo(() => searchBookmarks(list, data.folders, q), [list, data.folders, q])
  const folderName = (id: string | null): string => data.folders.find((f) => f.id === id)?.name ?? 'No folder'
  const groups: (string | null)[] = [null, ...data.folders.map((f) => f.id)]
  return (
    <aside className="browser-side" aria-label="Bookmarks">
      <h3>Bookmarks</h3>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bookmarks" aria-label="Search bookmarks" />
      <div className="row">
        <input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="New folder name" aria-label="New folder name" />
        <button
          disabled={!folder.trim()}
          onClick={() => {
            void act('folderAdd', { name: folder })
            setFolder('')
          }}
        >
          Add folder
        </button>
      </div>
      {shown.length === 0 && <p className="muted small">{data.bookmarks.length ? 'Nothing matches.' : 'No bookmarks yet. Use the star in the toolbar to keep a page.'}</p>}
      {groups.map((g) => {
        const items = shown.filter((b) => b.folder === g)
        const f = data.folders.find((x) => x.id === g)
        if (!items.length && !(f && !q)) return null
        return (
          <section key={g ?? 'top'} className="browser-folder">
            {f && (
              <header className="row">
                <strong>{f.name}</strong>
                <span className="spacer" />
                <button
                  className="link small"
                  onClick={() => {
                    const n = window.prompt('Rename folder', f.name)
                    if (n) void act('folderRename', { id: f.id, name: n })
                  }}
                >
                  Rename
                </button>
                <button className="link small" title="The bookmarks in it are kept" onClick={() => void act('folderRemove', { id: f.id })}>
                  Delete folder
                </button>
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
                    <button
                      className="primary"
                      onClick={() => {
                        void act('bookmarkEdit', { id: b.id, patch: draft })
                        setEdit(null)
                      }}
                    >
                      Save
                    </button>
                    <button onClick={() => setEdit(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div key={b.id} className="browser-bm">
                  <button className="link" title={`${b.url}\n${folderName(b.folder)}`} onClick={() => onOpen(b.url)}>
                    {b.title}
                  </button>
                  <button
                    className="link small"
                    onClick={() => {
                      setEdit(b.id)
                      setDraft({ title: b.title, url: b.url })
                    }}
                  >
                    Edit
                  </button>
                  <button className="link small" onClick={() => void act('bookmarkRemove', { id: b.id })}>
                    Delete
                  </button>
                </div>
              )
            )}
          </section>
        )
      })}
    </aside>
  )
}

function Settings({ snap, tab, act }: { snap: BrowserSnapshot; tab: TabView | undefined; act: (a: string, p?: Record<string, unknown>) => Promise<Reply> }): React.JSX.Element {
  const d = snap.data!
  const p = d.prefs
  const [home, setHome] = useState(p.homepage)
  const [msg, setMsg] = useState('')
  const [sure, setSure] = useState<string | null>(null)
  useEffect(() => setHome(p.homepage), [p.homepage])
  const set = (patch: Record<string, unknown>): void => void act('prefs', { prefs: patch }).then((r) => setMsg(r.ok ? '' : (r.error ?? '')))
  const clear = (what: 'clearHistory' | 'clearSiteData' | 'clearBookmarks', done: string): React.JSX.Element => (
    <button
      className={sure === what ? 'danger' : ''}
      onClick={() => {
        if (sure !== what) return setSure(what)
        setSure(null)
        void act(what).then(() => setMsg(done))
      }}
    >
      {sure === what ? 'Click again to confirm' : done.startsWith('History') ? 'Clear browsing history' : done.startsWith('Cookies') ? 'Clear cookies and site data' : 'Delete all bookmarks'}
    </button>
  )
  return (
    <aside className="browser-side" aria-label="Browser settings">
      <h3>Browser settings</h3>
      <label className="field">
        <span>Homepage</span>
        <input value={home} onChange={(e) => setHome(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && set({ homepage: home })} />
      </label>
      <div className="row">
        <button onClick={() => set({ homepage: home })}>Save homepage</button>
        <button disabled={!tab?.url} title="Use the page open in this tab" onClick={() => void act('useCurrent', { id: tab?.id })}>
          Use current page
        </button>
        <button onClick={() => set({ homepage: DEFAULT_HOMEPAGE })}>Reset to default</button>
      </div>
      <label className="field">
        <span>When the Browser opens</span>
        <select value={p.startup} onChange={(e) => set({ startup: e.target.value })}>
          <option value="homepage">Open the homepage</option>
          <option value="blank">Open a blank tab</option>
          <option value="restore">Restore the previous tabs</option>
        </select>
      </label>
      <h4>Popups</h4>
      <label className="check">
        <input type="checkbox" checked={p.blockPopups} onChange={(e) => set({ blockPopups: e.target.checked })} /> Block popups
      </label>
      <p className="muted small">Windows a page opens without a click or key press are blocked, and a link you click opens as a new tab here. This is not an ad blocker and does not make a site safe.</p>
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
      <h4>History and sign-ins</h4>
      <label className="check">
        <input type="checkbox" checked={p.saveHistory} onChange={(e) => set({ saveHistory: e.target.checked })} /> Keep browsing history between sessions ({d.historyCount} saved)
      </label>
      <label className="check">
        <input type="checkbox" checked={p.rememberSignIns} onChange={(e) => set({ rememberSignIns: e.target.checked })} /> Stay signed in to websites (keep cookies and site data)
      </label>
      <p className="muted small">
        Staying signed in is not saving passwords. With it off, this app uses a temporary session that is wiped when you close the app; that does not remove anything your websites or your PC keep elsewhere. Open tabs reload when you change it.
      </p>
      <h4>Clear</h4>
      <p className="muted small">Each of these is separate. Clearing cookies and site data usually signs you out of websites.</p>
      <div className="row wrap">
        {clear('clearHistory', 'History cleared.')}
        {clear('clearSiteData', 'Cookies and site data cleared.')}
        {clear('clearBookmarks', 'Bookmarks deleted.')}
      </div>
      <p className="muted small">Saved passwords: this version does not save passwords, so there are none to delete.</p>
      <h4>Protect</h4>
      <label className="check">
        <input type="checkbox" checked={p.protect} disabled={!snap.state.canProtect} onChange={(e) => set({ protect: e.target.checked })} /> Protect the Browser tab (starts locked, asks for your PIN or password)
      </label>
      <p className="muted small">
        {snap.state.canProtect
          ? 'Uses your existing lock: no second password. Locking closes every page and hides addresses, titles, bookmarks and history until you unlock. It does not encrypt the browser data, and it keeps your sign-ins and bookmarks.'
          : 'Set up a PIN or password lock in Security first; the Browser lock uses it.'}
      </p>
      {msg && (
        <p className="muted small" role="status">
          {msg}
        </p>
      )}
    </aside>
  )
}

export function BrowserView(): React.JSX.Element {
  const [snap, setSnap] = useState<BrowserSnapshot | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [text, setText] = useState('')
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState('')
  const page = useRef<HTMLDivElement>(null)
  const covered = useCovered()

  useEffect(() => {
    let live = true
    void window.api.browser.get().then((s) => live && setSnap(s))
    const off = window.api.browser.onState((s) => setSnap(s))
    return () => {
      live = false
      off()
    }
  }, [])

  const act = useCallback(async (a: string, p?: Record<string, unknown>): Promise<Reply> => {
    const r = await window.api.browser.do(a, p)
    if (!r.ok && r.error) setNote(r.error)
    else setNote('')
    return r
  }, [])

  const tab = snap?.state.tabs.find((t) => t.id === snap.state.active)
  const blank = !!tab && !tab.url && !tab.error
  const pageVisible = !!snap && !snap.state.locked && !!tab && !blank && !tab.error && !covered

  // The page is a native view: tell the main process where it goes and whether it shows.
  const report = useCallback(() => {
    const el = page.current
    if (!el) return
    const r = el.getBoundingClientRect()
    void window.api.browser.bounds({ x: r.x, y: r.y, width: r.width, height: r.height }, pageVisible)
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
  useEffect(() => () => void window.api.browser.bounds({ x: 0, y: 0, width: 0, height: 0 }, false), [])
  useEffect(() => {
    if (!editing) setText(tab?.url ?? '')
  }, [tab?.url, tab?.id, editing])

  if (!snap) return <div className="browser-view loading">Loading…</div>
  const { state, data } = snap
  if (state.locked || !data) {
    return (
      <div className="browser-view">
        <Unlock onUnlock={(secret) => act('unlock', { auth: secret })} />
      </div>
    )
  }
  const bookmarked = !!tab && data.bookmarks.some((b) => b.url === tab.url)
  const site = tab ? siteOf(tab.url) : null
  const blocked = tab?.blocked ?? []
  return (
    <div className="browser-view">
      <div className="browser-tabs" role="tablist" aria-label="Browser tabs">
        {state.tabs.map((t) => (
          <div key={t.id} className={`browser-tab${t.id === state.active ? ' active' : ''}`} role="tab" aria-selected={t.id === state.active}>
            <button className="browser-tab-title" title={t.title || t.url || 'New tab'} onClick={() => void act('activate', { id: t.id })}>
              {t.loading ? '… ' : ''}
              {t.title || (t.url ? siteOf(t.url) : '') || 'New tab'}
            </button>
            <button className="icon-btn" aria-label="Close tab" title="Close this tab" onClick={() => void act('close', { id: t.id })}>
              ✕
            </button>
          </div>
        ))}
        <button className="icon-btn" aria-label="New tab" title="Open a new blank tab" onClick={() => void act('open', {})}>
          +
        </button>
      </div>
      <div className="browser-bar">
        <button disabled={!tab?.canBack} title="Back" aria-label="Back" onClick={() => void act('back', { id: tab?.id })}>
          ◀
        </button>
        <button disabled={!tab?.canForward} title="Forward" aria-label="Forward" onClick={() => void act('forward', { id: tab?.id })}>
          ▶
        </button>
        <button
          disabled={!tab}
          title={tab?.loading ? 'Stop loading' : 'Reload'}
          aria-label={tab?.loading ? 'Stop loading' : 'Reload'}
          onClick={() => void act(tab?.loading ? 'stop' : 'reload', { id: tab?.id })}
        >
          {tab?.loading ? '✕' : '⟳'}
        </button>
        <button disabled={!tab} title="Go to the homepage" aria-label="Home" onClick={() => void act('home', { id: tab?.id })}>
          ⌂
        </button>
        <form
          className="browser-address"
          onSubmit={(e) => {
            e.preventDefault()
            if (!tab) return
            void act('go', { id: tab.id, text })
            setEditing(false)
          }}
        >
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
        </form>
        <button
          disabled={!tab?.url}
          className={bookmarked ? 'active' : ''}
          title={bookmarked ? 'Remove the bookmark' : 'Bookmark this page'}
          aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark this page'}
          aria-pressed={bookmarked}
          onClick={() => void act('bookmark', { id: tab?.id })}
        >
          {bookmarked ? '★' : '☆'}
        </button>
        <button className={panel === 'bookmarks' ? 'active' : ''} title="Show your bookmarks" onClick={() => setPanel(panel === 'bookmarks' ? null : 'bookmarks')}>
          Bookmarks
        </button>
        <button disabled={!tab?.url} title="Open this page in your usual browser (for sign-ins that do not work here)" onClick={() => void act('external', { id: tab?.id })}>
          Open externally
        </button>
        <button className={panel === 'settings' ? 'active' : ''} title="Homepage, popups, history and sign-in settings" onClick={() => setPanel(panel === 'settings' ? null : 'settings')}>
          Settings
        </button>
        {!window.location.search.includes('view=') && (
          <button title="Show the Browser in a window of its own (for a second monitor)" onClick={() => void window.api.workspace.popOut('browser')}>
            Pop out
          </button>
        )}
        {state.canProtect && (
          <button title="Close every page and hide the Browser until you unlock it" onClick={() => void act('lock')}>
            Lock Browser
          </button>
        )}
      </div>
      {blocked.length > 0 && tab && (
        <div className="browser-popups" role="status">
          <strong>
            {blocked.length} popup{blocked.length === 1 ? '' : 's'} blocked
          </strong>
          {blocked.map((b) => (
            <div key={b.id} className="row">
              <code title="Where the page tried to open">{b.url.length > 90 ? `${b.url.slice(0, 90)}…` : b.url}</code>
              <span className="spacer" />
              <button onClick={() => void act('popup', { id: tab.id, popupId: b.id, mode: 'once' })}>Allow once</button>
              {b.site && <button onClick={() => void act('popup', { id: tab.id, popupId: b.id, mode: 'always' })}>Always allow {b.site}</button>}
              <button onClick={() => void act('popup', { id: tab.id, popupId: b.id, mode: 'dismiss' })}>Dismiss</button>
            </div>
          ))}
        </div>
      )}
      {tab && tab.denied.length > 0 && <div className="browser-popups muted small">This page asked for {tab.denied.join(', ')}. The Browser refuses all site permissions.</div>}
      {note && (
        <div className="browser-note" role="alert">
          {note}
        </div>
      )}
      <div className="browser-main">
        <div className="browser-page" ref={page}>
          {blank && (
            <div className="browser-start">
              <h2>New tab</h2>
              <p className="muted">Type an address or a search above, or open a bookmark.</p>
              <button onClick={() => void act('home', { id: tab?.id })}>Open the homepage</button>
              {data.bookmarks.slice(0, 12).map((b) => (
                <button key={b.id} className="link" onClick={() => void act('go', { id: tab?.id, text: b.url })}>
                  {b.title}
                </button>
              ))}
              <p className="muted small">{ASK}</p>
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
          {tab && covered && !blank && !tab.error && <div className="browser-start muted">The page is hidden while a menu or dialog is open.</div>}
        </div>
        {panel === 'bookmarks' && <Bookmarks snap={snap} act={act} onOpen={(url) => void (tab ? act('go', { id: tab.id, text: url }) : act('open', { text: url }))} />}
        {panel === 'settings' && <Settings snap={snap} tab={tab} act={act} />}
      </div>
    </div>
  )
}
