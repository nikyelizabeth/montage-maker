// The picker window's page: static HTML, no script, no secrets. Choosing a profile is a link to `mm-pick://<n>` that the
// main process intercepts (will-navigate), where <n> indexes the list that was drawn. Only visible profiles are
// listed; the profile's own process shows its lock screen (nothing is typed here, plan 2.2 / 13 P7).
import type { VisibleEntry } from '../shared/profiles'
import { THEME } from '../shared/theme'
import { ACCENT_COLORS, SURFACES } from '../shared/appearance'
import { avatarHue } from '../shared/profile'
import { CHROME_H } from '../shared/chrome'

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
h1{font-size:22px;font-weight:600;margin:0}
.drag{position:fixed;top:0;left:0;right:0;height:${CHROME_H}px;-webkit-app-region:drag}`

// The window has the editor's integrated title bar (caption buttons drawn by Windows over the page): this strip lets it be moved.
const DRAG = '<div class="drag" aria-hidden="true"></div>'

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
  // Same look as the lock screen: brand, rounded fields, gradient Continue, Back as a pill button. The verification path is unchanged.
  const look = `<style>${PILL_CSS}
body{--brand-a:#ff4f9a;--brand-b:#9b7bff}
form{width:320px}
.brand{display:flex;flex-direction:column;align-items:center;gap:10px}
.wordmark{display:flex;gap:.6em;font-size:16px;letter-spacing:.3em;margin-right:-.3em;font-weight:700}
.wordmark .m2{font-weight:400;background:linear-gradient(90deg,var(--brand-a),var(--brand-b));-webkit-background-clip:text;background-clip:text;color:transparent}
input{border-radius:999px;padding:11px 16px;background:color-mix(in srgb,var(--fg) 8%,transparent);border-color:color-mix(in srgb,var(--fg) 22%,transparent)}
button{border-radius:999px;padding:11px;font-weight:700;border:0;background:linear-gradient(90deg,var(--brand-a),var(--brand-b));color:#10131a}
button:hover{background:linear-gradient(90deg,var(--brand-a),var(--brand-b));filter:brightness(1.1)}
button:focus-visible,input:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
</style>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action mm-user:"><title>Montage Mirage</title>${STYLE}${look}</head><body>${DRAG}<div class="brand" role="img" aria-label="Montage Mirage">${brandSvg(48)}<span class="wordmark" aria-hidden="true"><span>MONTAGE</span><span class="m2">MIRAGE</span></span></div><h1>Sign in with username and password</h1><form method="get" action="${USER_GO_URL}" autocomplete="off"><input name="u" placeholder="Username" aria-label="Username" autofocus autocomplete="off" spellcheck="false"><input name="p" type="password" placeholder="Password" aria-label="Password" autocomplete="off"><button type="submit">Continue</button></form>${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}<a class="pill" href="mm-user://back">Back</a></body></html>`
}

export const ADD_START_URL = 'mm-add://start'
export const NEW_GO_URL = 'mm-new://go'
export const GUEST_URL = 'mm-guest://open'
export const ADMIN_SCHEME = 'mm-addadmin://'

/** The sign-up form for "Anyone can create an account": a plain GET form read in will-navigate, like the username form. */
export function signupFormHtml(error: string | null): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action mm-new:"><title>Montage Mirage</title>${STYLE}</head><body>${DRAG}<h1>Create an account</h1><form method="get" action="${NEW_GO_URL}" autocomplete="off"><input name="n" placeholder="Your name" maxlength="40" autofocus autocomplete="off" spellcheck="false"><button type="submit">Create account</button></form>${error ? `<p class="err">${esc(error)}</p>` : ''}<p class="auto">The account is an ordinary one: its own projects and settings, no administrator rights.</p><p class="auto"><a href="mm-user://back">Back</a></p></body></html>`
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
    : '<p class="auto">Only an administrator can add an account, and no administrator is shown in the list. Use “Sign in with username and password” if the administrator is off the list.</p>'
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Montage Mirage</title><style>
${BASE_CSS}
${CARD_CSS}
</style></head><body>${DRAG}<h1>Add an account</h1>${body}<p class="auto"><a href="mm-user://back">Back</a></p></body></html>`
}

const CARD_CSS = `.grid{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;max-width:720px;padding:0 16px}
.card{width:130px;padding:16px 8px;background:var(--panel);border:1px solid var(--line);border-radius:10px;display:flex;flex-direction:column;align-items:center;gap:8px;text-decoration:none;color:inherit}
.card:hover,.card:focus-visible{border-color:var(--acc);background:var(--panel2);outline:2px solid var(--acc);outline-offset:1px}
.card img,.ini{width:72px;height:72px;border-radius:50%;object-fit:cover;background:var(--acc);color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px}
.card.plus .ini{background:var(--panel2);border:1px dashed var(--muted);color:var(--muted)}
.nm{font-weight:600;text-align:center;overflow-wrap:anywhere}.sub{font-size:12px;color:var(--muted)}
.auto{font-size:13px;margin:0;max-width:520px;text-align:center}.auto a{color:var(--acc2)}`

// Pill buttons (same look as the lock screen's .login-pill): semi-opaque fill tinted from the text colour.
const PILL_CSS = `.pill{display:inline-block;font:inherit;padding:8px 18px;border-radius:999px;border:1px solid color-mix(in srgb,var(--fg) 22%,transparent);background:color-mix(in srgb,var(--fg) 10%,transparent);color:var(--fg);text-decoration:none;cursor:pointer}
.pill:hover{background:color-mix(in srgb,var(--fg) 18%,transparent)}
.pill:focus-visible{outline:2px solid var(--acc);outline-offset:2px}`

// The chooser looks like the app's lock screen / Login.png (renderer styles.css .login-*): same tokens, copied as plain values because
// this page has no scripts. The page stays a `data:` document with the strict CSP; only HTML/CSS strings are used.
const LOGIN_CSS = `body{background:radial-gradient(circle at 50% 30%,color-mix(in srgb,var(--acc) 14%,var(--bg)),var(--bg) 70%);display:grid;grid-template-rows:1fr auto;gap:0;justify-content:stretch;align-items:stretch;position:relative;overflow-x:hidden;overflow-y:auto;--brand-a:#ff4f9a;--brand-b:#9b7bff;--radius-lg:12px}
.wm{position:absolute;inset:0;display:grid;place-content:center;opacity:.06;pointer-events:none;overflow:hidden}
main{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px}
.brand{display:flex;flex-direction:column;align-items:center;gap:14px}
.wordmark{display:flex;flex-direction:column;align-items:center;gap:.2em;font-size:32px;letter-spacing:.3em;margin-right:-.3em;font-weight:700}
.wordmark .m2{font-weight:400;background:linear-gradient(90deg,var(--brand-a),var(--brand-b));-webkit-background-clip:text;background-clip:text;color:transparent}
.choose{margin:0;color:var(--muted);font-size:14px}
.tiles{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;max-width:760px;margin:0;padding:0}
a.tile{box-sizing:border-box;width:132px;padding:16px 8px 14px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--panel);display:flex;flex-direction:column;align-items:center;gap:4px;text-decoration:none;color:var(--fg)}
a.tile:hover{background:var(--panel2)}
a.tile.selected{border:2px solid var(--acc);padding:15px 7px 13px}
a.tile:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.av{width:72px;height:72px;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:600;color:#fff;background:linear-gradient(135deg,var(--c),color-mix(in srgb,var(--c),var(--acc2) 45%))}
.av.guest{--c:var(--muted)}
.nm{font-weight:600;text-align:center;overflow-wrap:anywhere}.sub{font-size:12px;color:var(--muted)}
.add{padding:8px 16px;border:1px solid var(--line);border-radius:6px;background:var(--panel2);color:var(--fg);text-decoration:none}
.add:hover,.add:focus-visible{border-color:var(--acc);outline:none}
.links{display:flex;flex-direction:column;align-items:center;gap:10px}
${PILL_CSS}
.auto{font-size:13px;margin:0;max-width:520px;text-align:center}.auto a{color:var(--acc2)}
.notice{margin:0;max-width:520px;text-align:center;font-size:13px;color:var(--danger)}
footer{position:relative;display:flex;gap:14px;flex-wrap:wrap;justify-content:center;color:var(--muted);font-size:11px;padding:0 16px 16px}
.th-l{display:none}@media (prefers-color-scheme:light){.th-l{display:inline}.th-d{display:none}}`

/** The A1 Sharp Peaks mark (full optical size) as inline SVG, so the page needs no image and no script. */
function brandSvg(size: number, decorative = true): string {
  const peaks = 'M5 36 L19 6 L32 27 L45 6 L59 36'
  const st = 'fill="none" stroke="url(#bg)" stroke-width="7.5" stroke-linejoin="miter" stroke-miterlimit="12"'
  const bands = [[44, 2.4, 0.66], [48.2, 2.4, 0.46], [52.4, 2.4, 0.3], [56.6, 2.4, 0.18]]
  const clips = bands.map(([y, h], i) => `<clipPath id="bc${i}"><rect x="0" y="${y}" width="64" height="${h}"/></clipPath>`).join('')
  const refl = bands.map(([, , o], i) => `<g clip-path="url(#bc${i})" opacity="${o}"><path d="${peaks}" transform="matrix(1 0 0 -0.5 2.5 62)" ${st}/></g>`).join('')
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"${decorative ? ' aria-hidden="true"' : ''} focusable="false"><defs><linearGradient id="bg" gradientUnits="userSpaceOnUse" x1="4" y1="4" x2="60" y2="60"><stop offset="0" stop-color="#FF4F9A"/><stop offset="1" stop-color="#9B7BFF"/></linearGradient>${clips}</defs><path d="${peaks}" ${st}/>${refl}</svg>`
}

export function pickerHtml(shown: readonly VisibleEntry[], opts: { offerAuto: boolean; add?: 'create' | 'admin'; guest?: boolean; version?: string; notice?: string | null }): string {
  const notice = opts.notice ? `<p class="notice" role="alert" data-picker-notice>${esc(opts.notice)}</p>` : ''
  const profiles = shown
    .map((e, i) => {
      const src = avatarSrc(e.avatar)
      const face = src ? `<img class="av" src="${src}" alt="">` : `<span class="av" style="--c:hsl(${avatarHue(e.displayName)} 55% 42%)" aria-hidden="true">${initial(e.displayName)}</span>`
      // Only the last-used real profile is selected/focused by default; Guest never is.
      return `<a class="tile${i === 0 ? ' selected' : ''}" href="${PICK_SCHEME}${i}"${i === 0 ? ' autofocus' : ''}>${face}<span class="nm">${esc(e.displayName)}</span><span class="sub">${i === 0 ? 'Last used' : 'Profile'}</span></a>`
    })
    .join('')
  const guestTile = opts.guest ? `<a class="tile" id="guest-account" href="${GUEST_URL}"><span class="av guest" aria-hidden="true">G</span><span class="nm">Guest</span><span class="sub">Nothing is kept</span></a>` : ''
  // "+ Add profile" only where it can lead somewhere: open sign-up, or an administrator is on the list to approve.
  const canAdd = opts.add === 'create' || (opts.add === 'admin' && shown.some((e) => e.isAdmin))
  const addBtn = canAdd ? `<a class="add" id="add-account" href="${ADD_START_URL}" title="${opts.add === 'create' ? 'Create an account: no PIN needed' : 'Asks an administrator'}">+ Add profile</a>` : ''
  // Owner 2026-11-10: a real pill button for hidden (and unlisted) profiles; it opens the username + password form and never hints at them.
  const links = `<a class="pill" id="user-sign-in" href="${USER_FORM_URL}">Sign in with username and password</a>` + (opts.offerAuto ? `<p class="auto"><a href="${AUTO_URL}">Open this profile automatically next time</a></p>` : '')
  const ver = opts.version ? `Version ${esc(opts.version)}` : 'Montage Mirage'
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Montage Mirage</title><style>
${BASE_CSS}
${LOGIN_CSS}
</style></head><body>${DRAG}<div class="wm" aria-hidden="true">${brandSvg(640)}</div><main><div class="brand" role="img" aria-label="Montage Mirage">${brandSvg(72)}<span class="wordmark" aria-hidden="true"><span>MONTAGE</span><span class="m2">MIRAGE</span></span></div><h1 class="choose" style="font-weight:400">Choose a profile</h1>${notice}<div class="tiles">${profiles}${guestTile}</div>${addBtn}<div class="links">${links}</div></main><footer><span>${ver}</span><span aria-hidden="true">·</span><span>Profiles are encrypted on this device</span><span aria-hidden="true">·</span><span>Theme: <span class="th-d">Mirage</span><span class="th-l">Light</span></span></footer></body></html>`
}

/**
 * Shown in the picker window while the chosen profile's process starts (it stays up until that window is painted on top of it):
 * the tiles give way to the chosen avatar and name where the lock screen's keypad card puts them, so the swap to the keypad is in place.
 * Same background, watermark and footer as the chooser; nothing about the profile beyond what its tile already showed.
 */
export function handingOverHtml(entry: { displayName: string; avatar?: string } | null, version?: string): string {
  const src = entry ? avatarSrc(entry.avatar) : null
  const face = !entry
    ? ''
    : src
      ? `<img class="av" src="${src}" alt="">`
      : `<span class="av" style="--c:hsl(${avatarHue(entry.displayName)} 55% 42%)" aria-hidden="true">${initial(entry.displayName)}</span>`
  const ver = version ? `Version ${esc(version)}` : 'Montage Mirage'
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Montage Mirage</title><style>
${BASE_CSS}
${LOGIN_CSS}
main{justify-content:center;gap:clamp(6px,1.6vh,16px)}
.lockup{display:flex;align-items:center;gap:8px}
.lockup .wordmark{flex-direction:row;font-size:13px;gap:.5em;letter-spacing:.3em}
.who{display:flex;flex-direction:column;align-items:center;gap:8px;animation:in .18s ease-out both}
.who .av{width:clamp(56px,8.5vh,84px);height:clamp(56px,8.5vh,84px);font-size:28px}
.who .nm{font-size:18px}
.opening{color:var(--muted);font-size:13px}
.pad-space{height:clamp(300px,52vh,400px)}
@keyframes in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.who{animation:none}}
</style></head><body>${DRAG}<div class="wm" aria-hidden="true">${brandSvg(640)}</div><main data-picker-stage="handover"><div class="lockup" role="img" aria-label="Montage Mirage">${brandSvg(32)}<span class="wordmark" aria-hidden="true"><span>MONTAGE</span><span class="m2">MIRAGE</span></span></div><div class="who">${face}${entry ? `<span class="nm">${esc(entry.displayName)}</span>` : ''}<span class="opening" role="status">Opening…</span></div><div class="pad-space" aria-hidden="true"></div></main><footer><span>${ver}</span><span aria-hidden="true">·</span><span>Profiles are encrypted on this device</span></footer></body></html>`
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
