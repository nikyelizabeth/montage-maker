/**
 * Renderer helpers for Browser chrome overlays above the live page WebContentsView (model layer).
 * When the page is live, HTML menus/tooltips would paint under it — use the overlay IPC instead.
 */
import type { OverlayMenuItem, OverlayMenuRequest, OverlayRequest, OverlayResult } from '../../../shared/browserOverlay'

/** Menu rows the chrome overlay can serialise (avoids importing view-layer Menu types). */
export type OverlaySourceItem = {
  label: string
  onSelect?: () => void
  shortcut?: string
  disabled?: boolean
  separator?: boolean
  checked?: boolean
  radio?: boolean
  items?: OverlaySourceItem[]
}

/** True while the Browser page is live AND the overlay IPC exists (jsdom tests keep HTML menus). */
export function browserPageLive(): boolean {
  return (
    typeof document !== 'undefined' &&
    !!document.querySelector('.browser-view[data-page-live="true"]') &&
    typeof window.api?.browser?.overlay === 'function'
  )
}

/** Page content rect in window coordinates, or null. */
export function browserPageRect(): DOMRect | null {
  const el = document.querySelector('.browser-page')
  return el ? el.getBoundingClientRect() : null
}

export function rectsOverlap(a: DOMRectReadOnly, b: DOMRectReadOnly): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

/** Wire menu tree to IPC rows + a map of id → onSelect. */
export function wireOverlayMenuItems(items: OverlaySourceItem[], map: Map<string, () => void>, prefix = ''): OverlayMenuItem[] {
  return items.map((it, i) => {
    const id = `${prefix}${i}`
    if (it.separator) return { id, label: '', separator: true }
    if (it.onSelect) map.set(id, () => it.onSelect?.())
    return {
      id,
      label: it.label,
      enabled: !it.disabled,
      ...(it.shortcut ? { shortcut: it.shortcut } : {}),
      ...(it.checked !== undefined ? { checked: it.checked } : {}),
      ...(it.radio ? { radio: true } : {}),
      ...(it.items?.length ? { items: wireOverlayMenuItems(it.items, map, `${id}.`) } : {})
    }
  })
}

async function invokeOverlay(payload: OverlayRequest): Promise<(OverlayResult & { error?: string }) | null> {
  const fn = window.api?.browser?.overlay
  if (typeof fn !== 'function') return null
  return fn(payload) as Promise<OverlayResult & { error?: string }>
}

export async function openBrowserOverlayMenu(
  kind: OverlayMenuRequest['kind'],
  x: number,
  y: number,
  items: OverlaySourceItem[]
): Promise<'select' | 'dismiss'> {
  const map = new Map<string, () => void>()
  const wired = wireOverlayMenuItems(items, map)
  const r = await invokeOverlay({ action: 'menu', kind, x, y, items: wired })
  if (!r?.ok || r.error) return 'dismiss'
  if ('id' in r && r.id && map.has(r.id)) {
    map.get(r.id)!()
    return 'select'
  }
  return 'dismiss'
}

export async function showBrowserOverlayBubble(input: {
  kind: 'tooltip' | 'hover-card'
  x: number
  y: number
  width?: number
  height?: number
  text: string
  html?: boolean
}): Promise<void> {
  await invokeOverlay({
    action: 'bubble',
    kind: input.kind,
    x: input.x,
    y: input.y,
    text: input.text,
    ...(input.width !== undefined ? { width: input.width } : {}),
    ...(input.height !== undefined ? { height: input.height } : {}),
    ...(input.html ? { html: true } : {})
  })
}

export async function hideBrowserOverlayBubble(): Promise<void> {
  await invokeOverlay({ action: 'hide' })
}

export async function confirmBrowserOverlay(input: {
  title: string
  body: string
  confirmLabel?: string
  cancelLabel?: string
}): Promise<boolean> {
  const r = await invokeOverlay({
    action: 'confirm',
    kind: 'confirm-dialog',
    title: input.title,
    body: input.body,
    ...(input.confirmLabel ? { confirmLabel: input.confirmLabel } : {}),
    ...(input.cancelLabel ? { cancelLabel: input.cancelLabel } : {})
  })
  return !!(r?.ok && 'confirmed' in r && r.confirmed)
}
