import { useCallback, useEffect, useState } from 'react'
import { HISTORY_RETENTION, type BrowserPrefs } from '../../../shared/browser'
import type { SitePermissionMap } from '../../../shared/browserPermissions'
import { Passwords, SignIns } from './BrowserView'
import { Button } from '../ui'

type Reply = { ok: boolean; error?: string } & Record<string, unknown>
type Act = (a: string, p?: Record<string, unknown>) => Promise<Reply>
type Saved = { prefs: BrowserPrefs; historyCount: number; canProtect: boolean; sitePermissions: SitePermissionMap }

/**
 * Settings > Security > Browser (owner 2026-11-08: "most settings should be in Security like everything else"): the Browser
 * lock, sign-ins kept between runs, history, saved passwords and clearing. The Browser's own settings box keeps only browsing
 * preferences. Every change goes through the same Browser actions as before (no new privileges); while the Browser is locked
 * they are refused and this tab says so: nothing of the Browser is read here before it is unlocked.
 */
export function BrowserSecurityTab(): React.JSX.Element {
  const [saved, setSaved] = useState<Saved | null>(null)
  const [locked, setLocked] = useState(false)
  const [msg, setMsg] = useState('')
  const [sure, setSure] = useState<string | null>(null)
  const act: Act = useCallback(async (a, p) => {
    const r = (await window.api.browser.do(a, p)) as Reply
    if (!r.ok && r.error) setMsg(r.error)
    return r
  }, [])
  const load = useCallback(() => {
    void (window.api.browser.do('prefsGet') as Promise<Reply>).then(
      (r) => {
        if (r.ok) {
          setLocked(false)
          setSaved({
            prefs: r['prefs'] as BrowserPrefs,
            historyCount: Number(r['historyCount'] ?? 0),
            canProtect: r['canProtect'] === true,
            sitePermissions: (r['sitePermissions'] as SitePermissionMap) ?? (r['prefs'] as BrowserPrefs)?.sitePermissions ?? {}
          })
        } else setLocked(true)
      },
      () => setLocked(true)
    )
  }, [])
  useEffect(load, [load])
  const set = (patch: Partial<BrowserPrefs>): void =>
    void act('prefs', { prefs: patch }).then((r) => {
      if (r.ok) setMsg('Saved.')
      load()
    })
  if (locked) return <p className="hint" data-testid="browser-security-locked">The Browser is locked. Unlock it in the Browser to change these settings; nothing of it is shown here until then.</p>
  if (!saved) return <p className="muted small">Loading…</p>
  const p = saved.prefs
  const perms = Object.entries(saved.sitePermissions)
  const clear = (what: 'clearHistory' | 'clearSiteData', label: string, done: string): React.JSX.Element => (
    <Button
      kind={sure === what ? 'danger' : 'secondary'}
      onClick={() => {
        if (sure !== what) return setSure(what)
        setSure(null)
        void act(what).then((r) => {
          if (r.ok) setMsg(done)
          load()
        })
      }}
    >
      {sure === what ? 'Click again to confirm' : label}
    </Button>
  )
  return (
    <div className="security-form" data-testid="browser-security">
      <h3>Lock the Browser</h3>
      <label className="check" title={saved.canProtect ? 'Uses your app lock: no second password. Locking closes every page and hides addresses, titles, bookmarks and history' : 'Set up a PIN or password on the Lock tab first'}>
        <input type="checkbox" checked={p.protect} disabled={!saved.canProtect} onChange={(e) => set({ protect: e.target.checked })} /> Browser starts locked and asks for your PIN or password
      </label>
      <p className="hint">
        {saved.canProtect
          ? 'You can also lock it any time with the Lock button in the Browser. It is an access lock; it does not encrypt the Browser data.'
          : 'Set up a PIN or password on the Lock tab first; the Browser lock uses it.'}
      </p>

      <h3>Sign-ins and history</h3>
      <label className="check" title="With this off, the Browser uses a temporary session that is wiped when you close the app">
        <input type="checkbox" checked={p.rememberSignIns} onChange={(e) => set({ rememberSignIns: e.target.checked })} /> Stay signed in to websites (keep cookies and site data)
      </label>
      <label className="check" title="Private Browsing windows never add to it">
        <input type="checkbox" checked={p.saveHistory} onChange={(e) => set({ saveHistory: e.target.checked })} /> Keep browsing history between sessions ({saved.historyCount} saved)
      </label>
      <label className="field">
        <span>Keep history for</span>
        <select data-testid="browser-history-days" value={p.historyDays} disabled={!p.saveHistory} onChange={(e) => set({ historyDays: Number(e.target.value) })}>
          {HISTORY_RETENTION.map((n) => (
            <option key={n} value={n}>
              {n === 0 ? 'Until I clear it' : n === 365 ? '1 year' : `${n} days`}
            </option>
          ))}
        </select>
      </label>
      <p className="hint">History is stored with the rest of this profile's data. It is encrypted only when the profile is; when app encryption is off, history is saved as plain text on this computer and anyone with access to your Windows account can read it. Turn history off here to keep none. Private Browsing windows never add to it.</p>
      <SignIns act={act} />

      <h3>Saved passwords</h3>
      <Passwords act={act} offer={p.offerPasswords} setOffer={(v) => set({ offerPasswords: v })} />

      <h3>Site permissions</h3>
      <p className="hint">
        Camera, microphone, location, notifications, clipboard and MIDI are denied until you allow them for a site. Choices are remembered here and can be revoked.
      </p>
      {perms.length === 0 ? (
        <p className="muted small" data-testid="site-permissions-empty">No site permissions saved yet.</p>
      ) : (
        <ul className="security-summary" data-testid="site-permissions-list">
          {perms.map(([origin, row]) => (
            <li key={origin}>
              <strong>{origin}</strong>
              <ul>
                {Object.entries(row ?? {}).map(([perm, decision]) => (
                  <li key={perm}>
                    {perm}: {decision}{' '}
                    <Button
                      kind="ghost"
                      onClick={() =>
                        void act('sitePermissionClear', { origin, permission: perm }).then((r) => {
                          if (r.ok) setMsg('Permission cleared.')
                          load()
                        })
                      }
                    >
                      Revoke
                    </Button>
                  </li>
                ))}
              </ul>
              <Button
                kind="ghost"
                onClick={() =>
                  void act('sitePermissionClear', { origin }).then((r) => {
                    if (r.ok) setMsg('Site permissions cleared.')
                    load()
                  })
                }
              >
                Clear all for this site
              </Button>
            </li>
          ))}
        </ul>
      )}

      <h3>Safe Browsing notice</h3>
      <p className="hint" data-testid="safe-browsing-notice">
        {p.safeBrowsingNotice
          ? 'You have seen the notice that the in-app Browser has no Safe Browsing phishing or malware protection. Program and script downloads are blocked with a warning.'
          : 'The first time you open the Browser you will see a notice that it has no Safe Browsing phishing or malware protection.'}
      </p>

      <h3>Clear</h3>
      <p className="hint">Each is separate; none touches saved passwords. Clearing cookies usually signs you out of websites.</p>
      <div className="row wrap">
        {clear('clearHistory', 'Clear browsing history', 'History cleared.')}
        {clear('clearSiteData', 'Clear cookies and site data', 'Cookies and site data cleared.')}
      </div>
      {msg && (
        <p className="muted small" role="status">
          {msg}
        </p>
      )}
    </div>
  )
}
