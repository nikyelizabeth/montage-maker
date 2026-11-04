// The picker window's page: static HTML, no script, no secrets. Choosing a profile is a link to `mm-pick://<n>` that the
// main process intercepts (will-navigate), where <n> indexes the list that was drawn. Only visible profiles are
// listed; the profile's own process shows its lock screen (nothing is typed here, plan 2.2 / 13 P7).
import type { VisibleEntry } from '../shared/profiles'
import { THEME } from '../shared/theme'
import { ACCENT_COLORS, SURFACES } from '../shared/appearance'

export const PICK_SCHEME = 'mm-pick://'
export const AUTO_URL = 'mm-auto://on'
export const MAX_SHOWN = 8

const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Avatars are re-encoded PNG/JPEG at import; anything else is not drawn. */
function avatarSrc(b64: string | undefined): string | null {
  if (!b64 || !/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > 40_000) return null
  if (b64.startsWith('iVBOR')) return `data:image/png;base64,${b64}`
  if (b64.startsWith('/9j/')) return `data:image/jpeg;base64,${b64}`
  return null
}

const initial = (name: string): string => esc([...name.trim()][0]?.toUpperCase() ?? '?')

export const USER_FORM_URL = 'mm-user://form'
export const USER_GO_URL = 'mm-user://go'

// Same tokens as the main window (renderer styles.css). The profile chooser shows before any profile is open, so it uses the
// neutral default (Follow system, purple) and never a profile's own appearance.
const L = SURFACES.light
const LA = ACCENT_COLORS.light.purple
const BASE_CSS = `:root{color-scheme:dark;--bg:${THEME.bg};--panel:${THEME.panel};--panel2:${THEME.panel2};--line:${THEME.border};--fg:${THEME.text};--muted:${THEME.muted};--acc:${THEME.accent};--acc2:${THEME.accent2};--danger:${THEME.danger}}
@media (prefers-color-scheme:light){:root{color-scheme:light;--bg:${L.bg};--panel:${L.panel};--panel2:${L.panel2};--line:${L.border};--fg:${L.text};--muted:${L.muted};--acc:${LA.accent};--acc2:${LA.accent2};--danger:${L.danger}}}
html,body{background:var(--bg)}
body{margin:0;color:var(--fg);font:14px/1.4 'Segoe UI',system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:20px}
h1{font-size:22px;font-weight:600;margin:0}`

const STYLE = `<style>
${BASE_CSS}
form{display:flex;flex-direction:column;gap:12px;width:300px}
input{font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:6px;background:var(--panel2);color:var(--fg)}
input:focus{outline:none;border-color:var(--acc)}
button{font:inherit;padding:8px 12px;border:1px solid var(--acc);border-radius:6px;background:var(--acc);color:#fff;cursor:pointer}
button:hover{background:var(--acc2);border-color:var(--acc2)}
.err{color:var(--danger);margin:0}.auto{font-size:13px;margin:0}.auto a{color:var(--acc2)}
</style>`

/** The username form: a plain GET form to `mm-user://go` that the main process intercepts; nothing leaves the process. */
export function userFormHtml(error: string | null): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action mm-user:"><title>Montage Mirage</title>${STYLE}</head><body><h1>Sign in with a username</h1><form method="get" action="${USER_GO_URL}" autocomplete="off"><input name="u" placeholder="Username" autofocus autocomplete="off" spellcheck="false"><input name="p" type="password" placeholder="Password" autocomplete="off"><button type="submit">Continue</button></form>${error ? `<p class="err">${esc(error)}</p>` : ''}<p class="auto"><a href="mm-user://back">Back</a></p></body></html>`
}

export const ADD_START_URL = 'mm-add://start'
export const NEW_GO_URL = 'mm-new://go'
export const GUEST_URL = 'mm-guest://open'
export const ADMIN_SCHEME = 'mm-addadmin://'

/** The sign-up form for "Anyone can create an account": a plain GET form read in will-navigate, like the username form. */
export function signupFormHtml(error: string | null): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action mm-new:"><title>Montage Mirage</title>${STYLE}</head><body><h1>Create an account</h1><form method="get" action="${NEW_GO_URL}" autocomplete="off"><input name="n" placeholder="Your name" maxlength="40" autofocus autocomplete="off" spellcheck="false"><button type="submit">Create account</button></form>${error ? `<p class="err">${esc(error)}</p>` : ''}<p class="auto">The account is an ordinary one: its own projects and settings, no administrator rights.</p><p class="auto"><a href="mm-user://back">Back</a></p></body></html>`
}

/** "+ Add account" while only administrators may add: choose an administrator; they approve with their own PIN after signing in. */
export function adminChoiceHtml(admins: ReadonlyArray<{ entry: VisibleEntry; index: number }>): string {
  const cards = admins
    .map(({ entry, index }) => {
      const src = avatarSrc(entry.avatar)
      const face = src ? `<img src="${src}" alt="">` : `<span class="ini">${initial(entry.displayName)}</span>`
      return `<a class="card" href="${ADMIN_SCHEME}${index}">${face}<span class="nm">${esc(entry.displayName)}</span><span class="sub">Administrator</span></a>`
    })
    .join('')
  const body = admins.length
    ? `<p class="auto">Only an administrator can add an account. Choose an administrator: they sign in, then Add profile opens and asks for their PIN or password.</p><div class="grid">${cards}</div>`
    : '<p class="auto">Only an administrator can add an account, and no administrator is shown in the list. Use “Sign in with a username” if the administrator is off the list.</p>'
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Montage Mirage</title><style>
${BASE_CSS}
${CARD_CSS}
</style></head><body><h1>Add an account</h1>${body}<p class="auto"><a href="mm-user://back">Back</a></p></body></html>`
}

const CARD_CSS = `.grid{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;max-width:720px;padding:0 16px}
.card{width:130px;padding:16px 8px;background:var(--panel);border:1px solid var(--line);border-radius:10px;display:flex;flex-direction:column;align-items:center;gap:8px;text-decoration:none;color:inherit}
.card:hover,.card:focus-visible{border-color:var(--acc);background:var(--panel2);outline:2px solid var(--acc);outline-offset:1px}
.card img,.ini{width:72px;height:72px;border-radius:50%;object-fit:cover;background:var(--acc);color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px}
.card.plus .ini{background:var(--panel2);border:1px dashed var(--muted);color:var(--muted)}
.nm{font-weight:600;text-align:center;overflow-wrap:anywhere}.sub{font-size:12px;color:var(--muted)}
.auto{font-size:13px;margin:0;max-width:520px;text-align:center}.auto a{color:var(--acc2)}`

export function pickerHtml(shown: readonly VisibleEntry[], opts: { offerAuto: boolean; add?: 'create' | 'admin'; guest?: boolean }): string {
  const profiles = shown
    .map((e, i) => {
      const src = avatarSrc(e.avatar)
      const face = src ? `<img src="${src}" alt="">` : `<span class="ini">${initial(e.displayName)}</span>`
      return `<a class="card" href="${PICK_SCHEME}${i}"${i === 0 ? ' autofocus' : ''}>${face}<span class="nm">${esc(e.displayName)}</span>${i === 0 ? '<span class="sub">Last used</span>' : ''}</a>`
    })
    .join('')
  const addCard = opts.add
    ? `<a class="card plus" id="add-account" href="${ADD_START_URL}"><span class="ini">+</span><span class="nm">${opts.add === 'create' ? 'Create account' : 'Add account'}</span><span class="sub">${opts.add === 'create' ? 'No PIN needed' : 'Asks an administrator'}</span></a>`
    : ''
  const guestCard = opts.guest ? `<a class="card" id="guest-account" href="${GUEST_URL}"><span class="ini">G</span><span class="nm">Guest</span><span class="sub">Nothing is kept</span></a>` : ''
  const cards = profiles + guestCard + addCard
  const auto = (opts.offerAuto ? `<p class="auto"><a href="${AUTO_URL}">Open this profile automatically next time</a></p>` : '') + `<p class="auto"><a href="${USER_FORM_URL}">Sign in with a username</a></p>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Montage Mirage</title><style>
${BASE_CSS}
${CARD_CSS}
</style></head><body><h1>Who is using Montage Mirage?</h1><div class="grid">${cards}</div>${auto}</body></html>`
}

export type PickerAction =
  | { kind: 'pick'; index: number }
  | { kind: 'auto' }
  | { kind: 'form' }
  | { kind: 'back' }
  | { kind: 'user'; username: string; password: string }
  | { kind: 'add' }
  | { kind: 'signup'; name: string }
  | { kind: 'admin'; index: number }
  | { kind: 'guest' }
  | null

/** Reads what a navigation of the picker window means; anything else is ignored. */
export function parsePickerUrl(url: string, shownCount: number): PickerAction {
  if (url === AUTO_URL) return { kind: 'auto' }
  if (url === ADD_START_URL || url === ADD_START_URL + '/') return { kind: 'add' }
  if (url === GUEST_URL || url === GUEST_URL + '/') return { kind: 'guest' }
  if (url.startsWith(NEW_GO_URL)) {
    try {
      const name = new URL(url).searchParams.get('n') ?? ''
      return name.length > 200 ? null : { kind: 'signup', name }
    } catch {
      return null
    }
  }
  if (url.startsWith(ADMIN_SCHEME)) {
    const t = url.slice(ADMIN_SCHEME.length).replace(/\/$/, '')
    return /^\d{1,2}$/.test(t) && Number(t) < shownCount ? { kind: 'admin', index: Number(t) } : null
  }
  if (url === USER_FORM_URL) return { kind: 'form' }
  if (url === 'mm-user://back' || url === 'mm-user://back/') return { kind: 'back' }
  if (url.startsWith(USER_GO_URL)) {
    try {
      const q = new URL(url).searchParams
      const username = q.get('u') ?? ''
      const password = q.get('p') ?? ''
      if (username.length > 200 || password.length > 400) return null
      return { kind: 'user', username, password }
    } catch {
      return null
    }
  }
  if (url.startsWith(PICK_SCHEME)) {
    const t = url.slice(PICK_SCHEME.length).replace(/\/$/, '')
    if (/^\d{1,2}$/.test(t)) {
      const n = Number(t)
      if (n < shownCount) return { kind: 'pick', index: n }
    }
  }
  return null
}
