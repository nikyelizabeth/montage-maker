/**
 * Chrome overlays that must paint above the in-app Browser page (WebContentsView).
 * Native page views always draw above HTML in the same window, so menus/tooltips/dialogs
 * that can cover the page use this overlay layer instead of hiding the page.
 */
export const BROWSER_OVERLAY_KINDS = ['tooltip', 'hover-card', 'context-menu', 'bookmarks-panel', 'confirm-dialog'] as const
export type BrowserOverlayKind = (typeof BROWSER_OVERLAY_KINDS)[number]

/** Single overlay mechanism for every kind when the Browser page is live. */
export const BROWSER_OVERLAY_LAYER = 'browser-chrome-overlay' as const
export type BrowserOverlayLayer = typeof BROWSER_OVERLAY_LAYER

export function overlayLayerFor(kind: BrowserOverlayKind): BrowserOverlayLayer {
  if (!(BROWSER_OVERLAY_KINDS as readonly string[]).includes(kind)) {
    throw new Error(`unknown browser overlay kind: ${String(kind)}`)
  }
  return BROWSER_OVERLAY_LAYER
}

/** Every overlay kind resolves to the same chrome overlay layer (owner 2026-11-10). */
export function allOverlayKindsOnLayer(layer: BrowserOverlayLayer = BROWSER_OVERLAY_LAYER): BrowserOverlayKind[] {
  return BROWSER_OVERLAY_KINDS.filter((k) => overlayLayerFor(k) === layer)
}

/** Menu row sent over IPC (no functions). Nested `items` become submenus. */
export type OverlayMenuItem = {
  id: string
  label: string
  enabled?: boolean
  separator?: boolean
  shortcut?: string
  checked?: boolean
  radio?: boolean
  items?: OverlayMenuItem[]
}

export type OverlayMenuRequest = {
  action: 'menu'
  kind: 'context-menu' | 'bookmarks-panel'
  x: number
  y: number
  items: OverlayMenuItem[]
}

export type OverlayBubbleRequest = {
  action: 'bubble'
  kind: 'tooltip' | 'hover-card'
  x: number
  y: number
  width?: number
  height?: number
  /** Plain text, or HTML when `html` is true (hover cards). */
  text: string
  html?: boolean
}

export type OverlayConfirmRequest = {
  action: 'confirm'
  kind: 'confirm-dialog'
  title: string
  body: string
  confirmLabel?: string
  cancelLabel?: string
}

export type OverlayHideRequest = { action: 'hide' }

export type OverlayRequest = OverlayMenuRequest | OverlayBubbleRequest | OverlayConfirmRequest | OverlayHideRequest

export type OverlayMenuResult = { ok: true; id: string | null; reason: 'select' | 'dismiss' }
export type OverlayConfirmResult = { ok: true; confirmed: boolean }
export type OverlayBubbleResult = { ok: true }
export type OverlayHideResult = { ok: true }
export type OverlayResult = OverlayMenuResult | OverlayConfirmResult | OverlayBubbleResult | OverlayHideResult

const ACCEL: Record<string, string> = {
  Ctrl: 'CommandOrControl',
  Cmd: 'CommandOrControl',
  Mod: 'CommandOrControl',
  Alt: 'Alt',
  Shift: 'Shift',
  Meta: 'Meta'
}

/** Turns a UI shortcut label ("Ctrl+Shift+B") into an Electron accelerator, or null. */
export function overlayAccelerator(shortcut: string | undefined): string | null {
  if (!shortcut || typeof shortcut !== 'string') return null
  const parts = shortcut.split('+').map((p) => p.trim()).filter(Boolean)
  if (!parts.length) return null
  const out: string[] = []
  for (const p of parts) {
    const mod = ACCEL[p] ?? ACCEL[p.replace(/^Control$/i, 'Ctrl')]
    if (mod) out.push(mod)
    else if (/^F\d{1,2}$/i.test(p)) out.push(p.toUpperCase())
    else if (p.length === 1) out.push(p.toUpperCase())
    else return null
  }
  return out.length ? out.join('+') : null
}
