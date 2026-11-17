// The picker window's page: static HTML, no script, no secrets. Choosing a profile is a link to `mm-pick://<n>` that the
// main process intercepts (will-navigate), where <n> indexes the list that was drawn. Only visible profiles are
// listed; the profile's own process shows its lock screen (nothing is typed here, plan 2.2 / 13 P7).
import type { VisibleEntry } from '../shared/profiles'
import { ACCENT_COLORS, DEFAULT_APPEARANCE, SKIN_SURFACES, resolveSkin, skinBase } from '../shared/appearance'
import { avatarHue, initials } from '../shared/profile'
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

// The profile chooser shows before any profile is open, so it uses the neutral pre-unlock appearance (DEFAULT_APPEARANCE: the
// Mirage skin with the Mirage accent) — the same one a locked profile's own lock screen shows (main/appearanceState.ts) — and
// never a profile's own appearance. The Windows light/dark setting changes neither, so the swap to the keypad shows no theme jump.
const PRE_SKIN = resolveSkin(DEFAULT_APPEARANCE.theme, true)
const PRE_BASE = skinBase(PRE_SKIN)
const S = SKIN_SURFACES[PRE_SKIN]
const A = ACCENT_COLORS[PRE_BASE][DEFAULT_APPEARANCE.accent]
/** <html> attributes the renderer's applyAppearance() writes for the pre-unlock appearance; the app's stylesheet keys its tokens on them. */
export const PRE_UNLOCK_HTML_ATTRS = `lang="en" data-theme="${PRE_BASE}" data-skin="${PRE_SKIN}" data-accent="${DEFAULT_APPEARANCE.accent}" data-daw="mirage"`
const BASE_CSS = `:root{color-scheme:${PRE_BASE};--bg:${S.bg};--panel:${S.panel};--panel2:${S.panel2};--line:${S.border};--fg:${S.text};--muted:${S.muted};--acc:${A.accent};--acc2:${A.accent2};--danger:${S.danger}}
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
export function userFormHtml(error: string | null, version?: string): string {
  // Same look as the lock screen: brand, rounded fields, gradient Continue, Back as a pill button. The verification path is unchanged.
  // Footer matches the picker (LoginFooter): fixed at the bottom so the centred form stays put.
  const look = `<style>${PILL_CSS}
body{--brand-a:#ff4f9a;--brand-b:#9b7bff;position:relative;box-sizing:border-box;padding-bottom:48px}
form{width:320px}
.brand{display:flex;flex-direction:column;align-items:center;gap:10px}
.wordmark{display:flex;gap:.6em;font-size:16px;letter-spacing:.3em;margin-right:-.3em;font-weight:700}
.wordmark .m2{font-weight:400;background:linear-gradient(90deg,var(--brand-a),var(--brand-b));-webkit-background-clip:text;background-clip:text;color:transparent}
input{border-radius:999px;padding:11px 16px;background:color-mix(in srgb,var(--fg) 8%,transparent);border-color:color-mix(in srgb,var(--fg) 22%,transparent)}
button{border-radius:999px;padding:11px;font-weight:700;border:0;background:linear-gradient(90deg,var(--brand-a),var(--brand-b));color:#10131a}
button:hover{background:linear-gradient(90deg,var(--brand-a),var(--brand-b));filter:brightness(1.1)}
button:focus-visible,input:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.login-footer{position:fixed;left:0;right:0;bottom:16px;display:flex;gap:14px;flex-wrap:wrap;justify-content:center;color:var(--muted);font-size:12px;pointer-events:none;padding:0 16px;box-sizing:border-box}
</style>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action mm-user:"><title>Montage Mirage</title>${STYLE}${look}</head><body>${DRAG}<div class="brand" role="img" aria-label="Montage Mirage">${brandSvg(48)}<span class="wordmark" aria-hidden="true"><span>MONTAGE</span><span class="m2">MIRAGE</span></span></div><h1>Sign in with username and password</h1><form method="get" action="${USER_GO_URL}" autocomplete="off"><input name="u" placeholder="Username" aria-label="Username" autofocus autocomplete="off" spellcheck="false"><input name="p" type="password" placeholder="Password" aria-label="Password" autocomplete="off"><button type="submit">Continue</button></form>${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}<a class="pill" href="mm-user://back">Back</a>${footer(version)}</body></html>`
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

/*
 * The chooser and the hand-over page are drawn with the app's OWN stylesheet (`look`: the renderer's built CSS with its fonts inlined,
 * main/loginLook.ts) and the lock screen's own class names (LockScreen.tsx, LoginParts.tsx, BrandMark.tsx), so brand, fonts, tokens,
 * background, avatar and name come from one CSS source and sit exactly where the keypad screen puts them. The page stays a `data:`
 * document without script under a strict CSP; only HTML/CSS strings are used. Only picker-specific bits (links instead of buttons,
 * the drag strip, the notice) get the few local rules below.
 */
const LOCAL_CSS = `.drag{position:fixed;top:0;left:0;right:0;height:${CHROME_H}px;-webkit-app-region:drag;z-index:1001}
a.login-profile{color:var(--text);text-decoration:none;cursor:pointer;box-sizing:border-box}
a.login-profile:hover{background:var(--panel-2)}
a.login-profile:focus-visible,.pk-add:focus-visible,.pk-pill:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
h1.login-choose{font-weight:400}
.login-profiles{flex-wrap:wrap;max-width:760px}
.pk-add{display:inline-block;padding:var(--space-4) var(--space-6);border:1px solid color-mix(in srgb,var(--text) 22%,transparent);border-radius:var(--radius-pill);background:color-mix(in srgb,var(--text) 10%,transparent);color:var(--text);text-decoration:none;cursor:pointer;box-sizing:border-box}
.pk-add:hover{background:color-mix(in srgb,var(--text) 18%,transparent)}
.pk-links{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:var(--space-4)}
.pk-pill{display:inline-block;padding:var(--space-4) var(--space-6);border-radius:var(--radius-pill);border:1px solid color-mix(in srgb,var(--text) 22%,transparent);background:color-mix(in srgb,var(--text) 10%,transparent);color:var(--text);text-decoration:none;cursor:pointer}
.pk-pill:hover{background:color-mix(in srgb,var(--text) 18%,transparent)}
.auto{font-size:var(--font-md);margin:0;max-width:520px;text-align:center}.auto a{color:var(--accent-2)}
.notice{margin:0;max-width:520px;text-align:center;font-size:var(--font-md);color:var(--danger)}
[data-picker-stage="handover"] .login-who{animation:pk-who-in var(--motion-slow,.18s) var(--ease-out,ease-out) both}
@keyframes pk-who-in{from{opacity:0}to{opacity:1}}`

/** The A1 Sharp Peaks mark as inline SVG (same optical sizes as BrandMark.tsx), so the page needs no image and no script. */
function brandSvg(size: number, cls = ''): string {
  // Ids are unique within a page (each page draws every size at most once) and the same on every call.
  const id = `m${size}`
  const peaks = 'M5 36 L19 6 L32 27 L45 6 L59 36'
  const full = size > 48
  const sw = full ? 7.5 : 8.5
  const st = `fill="none" stroke="url(#${id})" stroke-width="${sw}" stroke-linejoin="miter" stroke-miterlimit="12"`
  const bands = full ? [[44, 2.4, 0.66], [48.2, 2.4, 0.46], [52.4, 2.4, 0.3], [56.6, 2.4, 0.18]] : [[44, 3.2, 0.6], [49.6, 3.2, 0.32]]
  const clips = bands.map(([y, h], i) => `<clipPath id="${id}c${i}"><rect x="0" y="${y}" width="64" height="${h}"/></clipPath>`).join('')
  const refl = bands.map(([, , o], i) => `<g clip-path="url(#${id}c${i})" opacity="${o}"><path d="${peaks}" transform="matrix(1 0 0 -0.5 2.5 62)" ${st}/></g>`).join('')
  return `<svg${cls ? ` class="${cls}"` : ''} width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="4" y1="4" x2="60" y2="60"><stop offset="0" stop-color="#FF4F9A"/><stop offset="1" stop-color="#9B7BFF"/></linearGradient>${clips}</defs><path d="${peaks}" ${st}/>${refl}</svg>`
}

/** Mark + wordmark with the classes of BrandLockup (BrandMark.tsx). */
const lockup = (size: number, variant: 'inline' | 'stacked'): string =>
  `<span class="brand-lockup brand-lockup-${variant}">${brandSvg(size, 'brand-mark')}<span class="brand-wordmark brand-wordmark-${variant}" aria-hidden="true"><span class="brand-wordmark-montage">MONTAGE</span><span class="brand-wordmark-mirage">MIRAGE</span></span></span>`

/** Initials avatar exactly as ProfileAvatar.tsx draws it (large, gradient), so the face does not change at the swap. */
const initialsAvatar = (name: string, guest = false): string =>
  `<span class="profile-avatar large gradient${guest ? ' guest' : ''}" aria-hidden="true" style="--avatar-color:${guest ? 'var(--muted)' : `hsl(${avatarHue(name)} 55% 42%)`}">${guest ? 'G' : esc(initials(name))}</span>`

/** Footer as LoginFooter (LoginParts.tsx) shows it before unlock. */
const footer = (version?: string): string =>
  `<div class="login-footer"><span>${version ? `Version ${esc(version)}` : 'Montage Mirage'}</span><span aria-hidden="true">·</span><span>Profiles are encrypted on this device</span><span aria-hidden="true">·</span><span>Theme: Mirage</span></div>`

const LOCK_ICON = '<svg class="icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3 7h10v7H3z"/></svg>'

const page = (look: string, body: string): string =>
  `<!doctype html><html ${PRE_UNLOCK_HTML_ATTRS}><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"><title>Montage Mirage</title><style>
${look}
${LOCAL_CSS}
</style></head><body>${DRAG}${body}</body></html>`

export function pickerHtml(shown: readonly VisibleEntry[], opts: { offerAuto: boolean; add?: 'create' | 'admin'; guest?: boolean; version?: string; notice?: string | null; look?: string }): string {
  const notice = opts.notice ? `<p class="notice" role="alert" data-picker-notice>${esc(opts.notice)}</p>` : ''
  const profiles = shown
    .map((e, i) => {
      const src = avatarSrc(e.avatar)
      const face = src ? `<img class="profile-avatar large" src="${src}" alt="" style="object-fit:cover">` : initialsAvatar(e.displayName)
      // Only the last-used real profile is selected/focused by default; Guest never is.
      return `<li><a class="tile login-profile${i === 0 ? ' selected' : ''}" href="${PICK_SCHEME}${i}"${i === 0 ? ' autofocus' : ''}>${face}<span class="login-profile-name">${esc(e.displayName)}</span><span class="login-profile-kind">${i === 0 ? 'Last used' : 'Profile'}</span></a></li>`
    })
    .join('')
  const guestTile = opts.guest ? `<li><a class="tile login-profile login-guest" id="guest-account" href="${GUEST_URL}">${initialsAvatar('Guest', true)}<span class="login-profile-name">Guest</span><span class="login-profile-kind">Nothing is kept</span></a></li>` : ''
  // "+ Add profile" only where it can lead somewhere: open sign-up, or an administrator is on the list to approve.
  const canAdd = opts.add === 'create' || (opts.add === 'admin' && shown.some((e) => e.isAdmin))
  const addBtn = canAdd ? `<a class="pk-add login-add" id="add-account" href="${ADD_START_URL}" title="${opts.add === 'create' ? 'Create an account: no PIN needed' : 'Asks an administrator'}">+ Add profile</a>` : ''
  // Owner 2026-11-10: a real pill button for hidden (and unlisted) profiles; it opens the username + password form and never hints at them.
  const links = `<a class="pk-pill" id="user-sign-in" href="${USER_FORM_URL}">Sign in with username and password</a>` + (opts.offerAuto ? `<p class="auto"><a href="${AUTO_URL}">Open this profile automatically next time</a></p>` : '')
  // Same structure as the lock screen's tiles stage (LockScreen.tsx, data-login-stage="tiles").
  return page(
    opts.look ?? '',
    `<div class="lock-screen login-screen login-stage-tiles" data-picker-stage="tiles"><div class="login-watermark" aria-hidden="true">${brandSvg(640)}</div><div class="login-top"><div class="login-brand" role="img" aria-label="Montage Mirage">${lockup(72, 'stacked')}</div><h1 class="login-choose">Choose a profile</h1>${notice}<ul class="login-profiles" aria-label="Profiles">${profiles}${guestTile}</ul>${addBtn}<div class="pk-links">${links}</div></div>${footer(opts.version)}</div>`
  )
}

/**
 * Shown in the picker window while the chosen profile's process starts (it stays up until that window is painted on top of it).
 * It IS the lock screen's keypad stage without the keypad (LockScreen.tsx, data-login-stage="pad"): same stylesheet, same classes,
 * same compact lockup, avatar, name with lock icon and footer; the empty `.login-pad-body` reserves the keypad's height (styles.css),
 * so at the swap only the keypad fades in. "Opening…" sits in the line where the keypad screen says "Protected profile".
 * Nothing about the profile beyond what its tile already showed (no avatar image: the keypad screen draws initials).
 */
export function handingOverHtml(entry: { displayName: string; avatar?: string } | null, version?: string, look = ''): string {
  const guest = entry?.displayName === 'Guest' && !entry.avatar
  const who = entry
    ? `${initialsAvatar(entry.displayName, guest)}<span class="login-card-title"><span aria-hidden="true" class="login-lock-icon">${LOCK_ICON}</span> ${esc(entry.displayName)}</span>`
    : ''
  return page(
    look,
    `<div class="lock-screen login-screen login-stage-pad" data-picker-stage="handover"><div class="login-watermark" aria-hidden="true">${brandSvg(640)}</div><div class="login-top"><div class="login-brand login-brand-compact" role="img" aria-label="Montage Mirage">${lockup(32, 'inline')}</div></div><div class="lock-box login-card login-bare"><div class="login-card-head login-who">${who}<span class="login-card-kind" role="status">Opening…</span></div><div class="login-pad-body" aria-hidden="true"></div></div>${footer(version)}</div>`
  )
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
