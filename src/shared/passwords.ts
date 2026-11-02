/**
 * Saved Browser passwords (D5; decisions `docs/spec/2026-11-01-phase-d-decisions.md` D5). Pure rules and the two
 * small scripts that run in an isolated world of a page (never in the page's own world). No Electron here, so it is
 * unit-tested. `main/passwords.ts` seals the store; `main/browser.ts` connects it to pages.
 */

export const MAX_LOGINS = 2000
export const MAX_USER = 256
export const MAX_PASSWORD = 1024
export const MAX_NEVER = 1000

export interface SavedLogin {
  id: string
  /** Exact origin: scheme, host and port. Fill is only ever offered on this origin. */
  origin: string
  username: string
  password: string
  created: number
  updated: number
}

/** What the sealed file holds. */
export interface PasswordStore {
  version: 1
  logins: SavedLogin[]
  /** Origins the user chose "Never for this site" for. */
  never: string[]
}

export const emptyStore = (): PasswordStore => ({ version: 1, logins: [], never: [] })

/** What the renderer may see of a login (never the password). */
export interface LoginInfo {
  id: string
  origin: string
  username: string
  created: number
  updated: number
}

export interface SavePrompt {
  /** The origin the password would be saved for (shown in full so a look-alike host is visible). */
  site: string
  username: string
  update: boolean
}

export const infoOf = (l: SavedLogin): LoginInfo => ({ id: l.id, origin: l.origin, username: l.username, created: l.created, updated: l.updated })

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/** The origin a page may have passwords saved or filled for: https, or http only on this computer. Else null. */
export function savableOrigin(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.username || u.password || !u.hostname) return null
    if (u.protocol === 'https:' || (u.protocol === 'http:' && LOCAL_HOSTS.has(u.hostname))) return u.origin
    return null
  } catch {
    return null
  }
}

const clip = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')

/** Reads the decrypted store; anything unexpected is dropped. */
export function normalizeStore(raw: unknown): PasswordStore {
  const o = (raw ?? {}) as Record<string, unknown>
  const logins: SavedLogin[] = []
  const ids = new Set<string>()
  for (const x of Array.isArray(o['logins']) ? o['logins'] : []) {
    const l = (x ?? {}) as Record<string, unknown>
    const id = clip(l['id'], 64)
    const origin = typeof l['origin'] === 'string' ? savableOrigin(l['origin']) : null
    const password = clip(l['password'], MAX_PASSWORD)
    if (!id || ids.has(id) || !origin || !password || logins.length >= MAX_LOGINS) continue
    ids.add(id)
    logins.push({ id, origin, username: clip(l['username'], MAX_USER), password, created: Number(l['created']) || 0, updated: Number(l['updated']) || 0 })
  }
  const never = Array.isArray(o['never']) ? [...new Set(o['never'].flatMap((s) => (typeof s === 'string' && savableOrigin(s) === s ? [s] : [])))].slice(0, MAX_NEVER) : []
  return { version: 1, logins, never }
}

export type Offer = 'none' | 'new' | 'update'

/** Whether a captured sign-in should be offered for saving: not when refused for the site, unchanged, or unusable. */
export function offerFor(store: PasswordStore, origin: string, username: string, password: string): { offer: Offer; existing?: string } {
  if (!password || password.length > MAX_PASSWORD || username.length > MAX_USER || savableOrigin(origin) !== origin) return { offer: 'none' }
  if (store.never.includes(origin)) return { offer: 'none' }
  const same = store.logins.find((l) => l.origin === origin && l.username === username)
  if (same) return same.password === password ? { offer: 'none' } : { offer: 'update', existing: same.id }
  if (store.logins.length >= MAX_LOGINS) return { offer: 'none' }
  return { offer: 'new' }
}

/** Adds the login, or changes the password of the one with the same origin and user name. */
export function saveLogin(store: PasswordStore, p: { id: string; origin: string; username: string; password: string; now: number }): PasswordStore {
  if (savableOrigin(p.origin) !== p.origin || !p.password) return store
  const username = p.username.slice(0, MAX_USER)
  const password = p.password.slice(0, MAX_PASSWORD)
  const i = store.logins.findIndex((l) => l.origin === p.origin && l.username === username)
  if (i >= 0) return { ...store, logins: store.logins.map((l, j) => (j === i ? { ...l, password, updated: p.now } : l)) }
  if (store.logins.length >= MAX_LOGINS) return store
  return { ...store, logins: [...store.logins, { id: p.id, origin: p.origin, username, password, created: p.now, updated: p.now }], never: store.never.filter((n) => n !== p.origin) }
}

export function editLogin(store: PasswordStore, id: string, patch: { username?: string; password?: string }, now: number): PasswordStore {
  const cur = store.logins.find((l) => l.id === id)
  if (!cur) return store
  const username = patch.username !== undefined ? patch.username.slice(0, MAX_USER) : cur.username
  const password = patch.password ? patch.password.slice(0, MAX_PASSWORD) : cur.password
  if (store.logins.some((l) => l.id !== id && l.origin === cur.origin && l.username === username)) return store
  return { ...store, logins: store.logins.map((l) => (l.id === id ? { ...l, username, password, updated: now } : l)) }
}

export const deleteLogin = (store: PasswordStore, id: string): PasswordStore => ({ ...store, logins: store.logins.filter((l) => l.id !== id) })

export const neverFor = (store: PasswordStore, origin: string): PasswordStore =>
  savableOrigin(origin) === origin && !store.never.includes(origin) ? { ...store, never: [...store.never, origin].slice(-MAX_NEVER) } : store

export const loginsFor = (store: PasswordStore, origin: string): LoginInfo[] => store.logins.filter((l) => l.origin === origin).map(infoOf)

// --- Page scripts ------------------------------------------------------------------------------------------------------

/** A JSON string literal that is safe inside script source (line separators and angle brackets escaped). */
export const literal = (v: string): string => JSON.stringify(v).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029').replace(/</g, '\\u003c')

const HELPERS = `
const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
const pwFields = () => [...document.querySelectorAll('input[type=password]')].filter(vis);
const userFor = (pw) => {
  const scope = pw.form || document;
  let best = null;
  for (const i of scope.querySelectorAll('input')) {
    const t = (i.getAttribute('type') || 'text').toLowerCase();
    if (i === pw || !vis(i) || !['text', 'email', 'tel'].includes(t)) continue;
    if (i.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING) best = i;
  }
  return best;
};`

/**
 * Runs in an isolated world (the page's own scripts cannot see or change it) in the top frame only. It watches for a
 * submit, Enter or button click while a password is typed, and reports whether a login form is showing plus the
 * sign-in captured since the last call (then forgets it), and what is typed into a password field right now.
 * Returns a JSON string `{form, cap, typed}`.
 */
export const PROBE_SCRIPT = `(() => {
  if (window !== window.top || !/^https?:$/.test(location.protocol)) return JSON.stringify({ form: false, cap: null, typed: null });
  ${HELPERS}
  if (!window.__mm) {
    window.__mm = { cap: null };
    const grab = () => {
      const pw = pwFields().find((p) => p.value);
      if (!pw) return;
      const u = userFor(pw);
      window.__mm.cap = { u: u ? u.value : '', p: pw.value };
    };
    document.addEventListener('submit', grab, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') grab(); }, true);
    document.addEventListener('click', (e) => { const t = e.target && e.target.closest && e.target.closest('button,input[type=submit],input[type=button],[role=button]'); if (t) grab(); }, true);
  }
  const cap = window.__mm.cap;
  window.__mm.cap = null;
  const tp = pwFields().find((p) => p.value);
  const tu = tp ? userFor(tp) : null;
  return JSON.stringify({ form: pwFields().length > 0, cap, typed: tp ? { u: tu ? tu.value : '', p: tp.value } : null });
})()`

/** The fill: checks the origin first, then fills the first visible password field and its user name field. */
export function fillScript(origin: string, username: string, password: string): string {
  return `(() => {
  if (location.origin !== ${literal(origin)} || window !== window.top) return 'origin';
  ${HELPERS}
  const pw = pwFields()[0];
  if (!pw || pw.ownerDocument !== document) return 'nofield';
  const set = (el, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const u = userFor(pw);
  if (u && ${literal(username)}) set(u, ${literal(username)});
  set(pw, ${literal(password)});
  return 'ok';
})()`
}

export interface Probe {
  form: boolean
  cap: { username: string; password: string } | null
  typed: { username: string; password: string } | null
}

/** Reads the probe's reply defensively (it comes from a page's document). */
export function parseProbe(raw: unknown): Probe {
  const pair = (c: unknown): { username: string; password: string } | null => {
    const o = c as Record<string, unknown> | null
    return o && typeof o['p'] === 'string' && o['p'] && o['p'].length <= MAX_PASSWORD ? { username: clip(o['u'], MAX_USER), password: o['p'] } : null
  }
  try {
    const o = JSON.parse(String(raw)) as Record<string, unknown>
    return { form: o['form'] === true, cap: pair(o['cap']), typed: pair(o['typed']) }
  } catch {
    return { form: false, cap: null, typed: null }
  }
}
