/**
 * Chrome overlays above the Browser page WebContentsView (FIX-browser-all-bookmarks-overlay).
 * Menus use the OS menu (always above child views). Tooltips/hover cards use a parented
 * transparent bubble window via ipcGuard. Confirms use the OS message box. The page stays visible.
 */
import { Menu, dialog, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import { createChromeOverlayBubble } from './ipcGuard'
import {
  overlayAccelerator,
  type OverlayBubbleRequest,
  type OverlayConfirmRequest,
  type OverlayMenuItem,
  type OverlayMenuRequest,
  type OverlayRequest,
  type OverlayResult
} from '../shared/browserOverlay'

const bubbles = new Map<number, BrowserWindow>()

function destroyBubble(hostId: number): void {
  const w = bubbles.get(hostId)
  bubbles.delete(hostId)
  if (w && !w.isDestroyed()) w.destroy()
}

function menuTemplate(items: OverlayMenuItem[], pick: (id: string) => void): MenuItemConstructorOptions[] {
  return items.map((it) => {
    if (it.separator) return { type: 'separator' }
    if (it.items?.length) {
      return {
        label: it.label,
        enabled: it.enabled !== false,
        submenu: menuTemplate(it.items, pick)
      }
    }
    const accel = overlayAccelerator(it.shortcut)
    const base: MenuItemConstructorOptions = {
      label: it.label,
      enabled: it.enabled !== false,
      ...(accel ? { accelerator: accel } : {}),
      click: () => pick(it.id)
    }
    if (it.checked !== undefined) {
      return { ...base, type: it.radio ? 'radio' : 'checkbox', checked: !!it.checked }
    }
    return base
  })
}

function showMenu(host: BrowserWindow, req: OverlayMenuRequest): Promise<OverlayResult> {
  return new Promise((resolve) => {
    let chosen: string | null = null
    const template = menuTemplate(req.items, (id) => {
      chosen = id
    })
    if (!template.length) {
      resolve({ ok: true, id: null, reason: 'dismiss' })
      return
    }
    Menu.buildFromTemplate(template).popup({
      window: host,
      x: Math.round(req.x),
      y: Math.round(req.y),
      callback: () => resolve({ ok: true, id: chosen, reason: chosen ? 'select' : 'dismiss' })
    })
  })
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function bubbleHtml(req: OverlayBubbleRequest): string {
  const body = req.html ? req.text : escapeHtml(req.text).replace(/\n/g, '<br>')
  const pad = req.kind === 'tooltip' ? '6px 8px' : '8px 10px'
  const max = req.kind === 'tooltip' ? '280px' : '320px'
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;background:transparent;overflow:hidden;font:12px/1.35 system-ui,Segoe UI,sans-serif;color:#e8eef6}
.box{margin:0;padding:${pad};max-width:${max};background:#1c2430;border:1px solid #3a4658;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.box p{margin:0 0 6px} .box p:last-child{margin:0}
</style></head><body><div class="box" data-mm-overlay-layer="browser-chrome-overlay" data-mm-overlay-kind="${req.kind}">${body}</div></body></html>`
}

function showBubble(host: BrowserWindow, req: OverlayBubbleRequest): OverlayResult {
  destroyBubble(host.id)
  const width = Math.max(40, Math.min(480, Math.round(req.width ?? (req.kind === 'tooltip' ? 220 : 300))))
  const height = Math.max(24, Math.min(400, Math.round(req.height ?? (req.kind === 'tooltip' ? 36 : 120))))
  const b = host.getContentBounds()
  const zoom = host.webContents.getZoomFactor()
  const x = Math.round(b.x + req.x * zoom)
  const y = Math.round(b.y + req.y * zoom)
  const w = createChromeOverlayBubble({
    parent: host,
    x,
    y,
    width,
    height,
    html: bubbleHtml(req),
    hasShadow: req.kind !== 'tooltip'
  })
  bubbles.set(host.id, w)
  w.once('closed', () => {
    if (bubbles.get(host.id) === w) bubbles.delete(host.id)
  })
  return { ok: true }
}

async function showConfirm(host: BrowserWindow, req: OverlayConfirmRequest): Promise<OverlayResult> {
  destroyBubble(host.id)
  const confirmLabel = req.confirmLabel?.trim() || 'OK'
  const cancelLabel = req.cancelLabel?.trim() || 'Cancel'
  const r = await dialog.showMessageBox(host, {
    type: 'question',
    buttons: [confirmLabel, cancelLabel],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
    title: req.title,
    message: req.title,
    detail: req.body,
    normalizeAccessKeys: true
  })
  return { ok: true, confirmed: r.response === 0 }
}

/** Runs one overlay request for the Browser host window. */
export async function runBrowserChromeOverlay(host: BrowserWindow, raw: OverlayRequest): Promise<OverlayResult> {
  if (host.isDestroyed()) return { ok: true }
  if (raw.action === 'hide') {
    destroyBubble(host.id)
    return { ok: true }
  }
  if (raw.action === 'menu') return showMenu(host, raw)
  if (raw.action === 'bubble') return showBubble(host, raw)
  if (raw.action === 'confirm') return showConfirm(host, raw)
  destroyBubble(host.id)
  return { ok: true }
}

/** Drops bubble windows for a host (page closed / rehosted / quit). */
export function clearBrowserChromeOverlay(hostId: number): void {
  destroyBubble(hostId)
}

export function clearAllBrowserChromeOverlays(): void {
  for (const id of [...bubbles.keys()]) destroyBubble(id)
}
