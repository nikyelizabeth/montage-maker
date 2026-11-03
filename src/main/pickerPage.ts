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

export function pickerHtml(shown: readonly VisibleEntry[], opts: { offerAuto: boolean }): string {
  const cards = shown
    .map((e, i) => {
      const src = avatarSrc(e.avatar)
      const face = src ? `<img src="${src}" alt="">` : `<span class="ini">${initial(e.displayName)}</span>`
      return `<a class="card" href="${PICK_SCHEME}${i}"${i === 0 ? ' autofocus' : ''}>${face}<span class="nm">${esc(e.displayName)}</span>${i === 0 ? '<span class="sub">Last used</span>' : ''}</a>`
    })
    .join('')
  const auto = opts.offerAuto ? `<p class="auto"><a href="${AUTO_URL}">Open this profile automatically next time</a></p>` : ''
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

export type PickerAction = { kind: 'pick'; index: number } | { kind: 'auto' } | null

/** Reads what a navigation of the picker window means; anything else is ignored. */
export function parsePickerUrl(url: string, shownCount: number): PickerAction {
  if (url === AUTO_URL) return { kind: 'auto' }
  if (url.startsWith(PICK_SCHEME)) {
    const t = url.slice(PICK_SCHEME.length).replace(/\/$/, '')
    if (/^\d{1,2}$/.test(t)) {
      const n = Number(t)
      if (n < shownCount) return { kind: 'pick', index: n }
    }
  }
  return null
}
