// The picker window's page: static HTML, no script, no secrets. Choosing a profile is a link to `mm-pick://<n>` that the
// main process intercepts (will-navigate), where <n> indexes the list that was drawn. Only visible profiles are
// listed; the profile's own process shows its lock screen (nothing is typed here, plan 2.2 / 13 P7).
import type { VisibleEntry } from '../shared/profiles'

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

const STYLE = `<style>
:root{color-scheme:light dark;--bg:#f4f5f7;--fg:#1c1e22;--card:#fff;--line:#c9ccd3;--acc:#2b6cff}
@media (prefers-color-scheme:dark){:root{--bg:#1b1d22;--fg:#eceef2;--card:#272a31;--line:#3d414b;--acc:#6b9cff}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px Segoe UI,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:20px}
h1{font-size:22px;font-weight:600;margin:0}
form{display:flex;flex-direction:column;gap:12px;width:300px}
input{font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg)}
button{font:inherit;padding:8px 12px;border:0;border-radius:6px;background:var(--acc);color:#fff;cursor:pointer}
.err{color:#c0392b;margin:0}.auto{font-size:13px;margin:0}.auto a{color:var(--acc)}
</style>`

/** The username form: a plain GET form to `mm-user://go` that the main process intercepts; nothing leaves the process. */
export function userFormHtml(error: string | null): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action mm-user:"><title>Montage Maker</title>${STYLE}</head><body><h1>Sign in with a username</h1><form method="get" action="${USER_GO_URL}" autocomplete="off"><input name="u" placeholder="Username" autofocus autocomplete="off" spellcheck="false"><input name="p" type="password" placeholder="Password" autocomplete="off"><button type="submit">Continue</button></form>${error ? `<p class="err">${esc(error)}</p>` : ''}<p class="auto"><a href="mm-user://back">Back</a></p></body></html>`
}

export function pickerHtml(shown: readonly VisibleEntry[], opts: { offerAuto: boolean }): string {
  const cards = shown
    .map((e, i) => {
      const src = avatarSrc(e.avatar)
      const face = src ? `<img src="${src}" alt="">` : `<span class="ini">${initial(e.displayName)}</span>`
      return `<a class="card" href="${PICK_SCHEME}${i}"${i === 0 ? ' autofocus' : ''}>${face}<span class="nm">${esc(e.displayName)}</span>${i === 0 ? '<span class="sub">Last used</span>' : ''}</a>`
    })
    .join('')
  const auto = (opts.offerAuto ? `<p class="auto"><a href="${AUTO_URL}">Open this profile automatically next time</a></p>` : '') + `<p class="auto"><a href="${USER_FORM_URL}">Sign in with a username</a></p>`
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><title>Montage Maker</title><style>
:root{color-scheme:light dark;--bg:#f4f5f7;--fg:#1c1e22;--card:#fff;--line:#c9ccd3;--acc:#2b6cff}
@media (prefers-color-scheme:dark){:root{--bg:#1b1d22;--fg:#eceef2;--card:#272a31;--line:#3d414b;--acc:#6b9cff}}
body{margin:0;background:var(--bg);color:var(--fg);font:15px Segoe UI,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;gap:20px}
h1{font-size:22px;font-weight:600;margin:0}
.grid{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;max-width:720px;padding:0 16px}
.card{width:130px;padding:16px 8px;background:var(--card);border:1px solid var(--line);border-radius:10px;display:flex;flex-direction:column;align-items:center;gap:8px;text-decoration:none;color:inherit}
.card:hover,.card:focus-visible{border-color:var(--acc);outline:2px solid var(--acc);outline-offset:1px}
.card img,.ini{width:72px;height:72px;border-radius:50%;object-fit:cover;background:var(--acc);color:#fff;display:flex;align-items:center;justify-content:center;font-size:30px}
.nm{font-weight:600;text-align:center;overflow-wrap:anywhere}.sub{font-size:12px;opacity:.7}
.auto{font-size:13px;margin:0}.auto a{color:var(--acc)}
</style></head><body><h1>Who is using Montage Maker?</h1><div class="grid">${cards}</div>${auto}</body></html>`
}

export type PickerAction = { kind: 'pick'; index: number } | { kind: 'auto' } | { kind: 'form' } | { kind: 'back' } | { kind: 'user'; username: string; password: string } | null

/** Reads what a navigation of the picker window means; anything else is ignored. */
export function parsePickerUrl(url: string, shownCount: number): PickerAction {
  if (url === AUTO_URL) return { kind: 'auto' }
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
