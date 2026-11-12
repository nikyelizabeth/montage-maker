/**
 * Chrome overlays above the Browser page WebContentsView (FIX-browser-all-bookmarks-overlay).
 * Menus use shared `.menu` HTML in a parented overlay window (UX-browser-window-menus-match-app).
 * Tooltips/hover cards use a transparent bubble via ipcGuard. Confirms use the OS message box.
 * The page stays visible.
 */
import { BrowserWindow, dialog } from 'electron'
import { createChromeOverlayBubble, createChromeOverlayMenu } from './ipcGuard'
import {
  type OverlayBubbleRequest,
  type OverlayConfirmRequest,
  type OverlayMenuRequest,
  type OverlayRequest,
  type OverlayResult
} from '../shared/browserOverlay'
import {
  OVERLAY_MENU_DEFAULT_THEME,
  OVERLAY_MENU_THEME_KEYS,
  buildOverlayMenuHtml,
  estimateOverlayMenuSize,
  overlayMenuEnableScrollScript,
  overlayMenuMeasureScript,
  parseOverlayMenuNavigate,
  type OverlayMenuTheme
} from '../shared/browserOverlayMenuHtml'

const bubbles = new Map<number, BrowserWindow>()
const menus = new Map<number, BrowserWindow>()
/** Bumped on hide/replace so an in-flight theme read does not open a stale menu. */
const menuEpoch = new Map<number, number>()

function bumpMenuEpoch(hostId: number): number {
  const n = (menuEpoch.get(hostId) ?? 0) + 1
  menuEpoch.set(hostId, n)
  return n
}

function destroyBubble(hostId: number): void {
  const w = bubbles.get(hostId)
  bubbles.delete(hostId)
  if (w && !w.isDestroyed()) w.destroy()
}

function destroyMenu(hostId: number): void {
  bumpMenuEpoch(hostId)
  const w = menus.get(hostId)
  menus.delete(hostId)
  if (w && !w.isDestroyed()) w.destroy()
}

async function readHostMenuTheme(host: BrowserWindow): Promise<OverlayMenuTheme> {
  if (host.isDestroyed() || host.webContents.isDestroyed()) return { ...OVERLAY_MENU_DEFAULT_THEME }
  try {
    const keys = [...OVERLAY_MENU_THEME_KEYS]
    const raw = (await host.webContents.executeJavaScript(
      `(() => {
        const s = getComputedStyle(document.documentElement);
        const o = {};
        for (const k of ${JSON.stringify(keys)}) o[k] = (s.getPropertyValue(k) || '').trim();
        return o;
      })()`,
      true
    )) as Record<string, string>
    const out: OverlayMenuTheme = { ...OVERLAY_MENU_DEFAULT_THEME }
    for (const k of OVERLAY_MENU_THEME_KEYS) {
      if (raw[k]) out[k] = raw[k]
    }
    return out
  } catch {
    return { ...OVERLAY_MENU_DEFAULT_THEME }
  }
}

function placeOverlayWindow(
  host: BrowserWindow,
  x: number,
  y: number,
  width: number,
  height: number
): { x: number; y: number; width: number; height: number } {
  const b = host.getContentBounds()
  const zoom = host.webContents.getZoomFactor()
  const left = Math.round(b.x + x * zoom)
  const top = Math.round(b.y + y * zoom)
  const w = Math.min(width, Math.max(120, Math.round(b.width)))
  const h = Math.min(height, Math.max(80, Math.round(b.height)))
  let px = left
  let py = top
  if (px + w > b.x + b.width) px = Math.max(b.x, b.x + b.width - w)
  if (py + h > b.y + b.height) py = Math.max(b.y, b.y + b.height - h)
  if (px < b.x) px = b.x
  if (py < b.y) py = b.y
  return { x: px, y: py, width: w, height: h }
}

/**
 * In-page context menus only (right-click on the WebContentsView). App chrome menus (File…Help, page selector,
 * account, bookmarks bar, …) use the DOM Popup + appOverlay park path — do not reopen that path here
 * (FIX-browser-menus-use-app-menus-park-page).
 */
function showSharedMenu(host: BrowserWindow, req: OverlayMenuRequest): Promise<OverlayResult> {
  return new Promise((resolve) => {
    let settled = false
    /** Ignore blur while the menu is still showing / measuring (setBounds briefly blurs). */
    let armDismiss = false
    let finish: (result: OverlayResult) => void = () => undefined
    // The menu window takes focus from the host when it opens, which blurs the host: that must not dismiss the menu.
    // Only dismiss when focus really left both windows (the menu's own blur handler covers clicks back onto the host).
    const menuWin = (): BrowserWindow | undefined => {
      const m = menus.get(host.id)
      return m && !m.isDestroyed() ? m : undefined
    }
    /** Dismiss only when focus returned to the host (user clicked the app). Ignore other-OS-window steals (e.g. AV popups). */
    const shouldDismissForBlur = (): boolean => {
      if (settled || host.isDestroyed() || !armDismiss) return false
      const m = menuWin()
      if (!m) return false
      if (m.isFocused()) return false
      return host.isFocused()
    }
    const hostBlur = (): void => {
      if (!armDismiss) return
      setTimeout(() => {
        if (shouldDismissForBlur()) finish({ ok: true, id: null, reason: 'dismiss' })
      }, 180)
    }
    const hostKey = (_e: Electron.Event, input: Electron.Input): void => {
      if (input.type === 'keyDown' && input.key === 'Escape') finish({ ok: true, id: null, reason: 'dismiss' })
    }
    finish = (result: OverlayResult): void => {
      if (settled) return
      settled = true
      armDismiss = false
      if (!host.isDestroyed()) {
        host.removeListener('blur', hostBlur)
        host.webContents.removeListener('before-input-event', hostKey)
      }
      destroyMenu(host.id)
      resolve(result)
    }

    if (!req.items.length) {
      finish({ ok: true, id: null, reason: 'dismiss' })
      return
    }

    destroyMenu(host.id)
    destroyBubble(host.id)
    const epoch = menuEpoch.get(host.id) ?? 0

    void (async () => {
      const theme = await readHostMenuTheme(host)
      if (host.isDestroyed() || menuEpoch.get(host.id) !== epoch) {
        finish({ ok: true, id: null, reason: 'dismiss' })
        return
      }
      const html = buildOverlayMenuHtml(req.kind, req.items, theme)
      const size = estimateOverlayMenuSize(req.items)
      const place = placeOverlayWindow(host, req.x, req.y, size.width, size.height)
      const w = createChromeOverlayMenu({
        parent: host,
        x: place.x,
        y: place.y,
        width: place.width,
        height: place.height,
        html,
        onNavigate: (url) => {
          const act = parseOverlayMenuNavigate(url)
          if (!act) return
          if (act.type === 'select') finish({ ok: true, id: act.id, reason: 'select' })
          else finish({ ok: true, id: null, reason: 'dismiss' })
        }
      })
      menus.set(host.id, w)
      w.on('blur', () => {
        if (!armDismiss) return
        setTimeout(() => {
          if (shouldDismissForBlur()) finish({ ok: true, id: null, reason: 'dismiss' })
        }, 180)
      })
      w.once('closed', () => {
        if (menus.get(host.id) === w) menus.delete(host.id)
        if (!settled) finish({ ok: true, id: null, reason: 'dismiss' })
      })

      host.on('blur', hostBlur)
      host.webContents.on('before-input-event', hostKey)

      const fitToContent = async (): Promise<void> => {
        if (w.isDestroyed() || settled) return
        let measured: { width: number; height: number } | null = null
        try {
          measured = (await w.webContents.executeJavaScript(overlayMenuMeasureScript(), true)) as {
            width: number
            height: number
          } | null
        } catch {
          measured = null
        }
        if (!measured || w.isDestroyed() || settled) return
        armDismiss = false
        const wanted = placeOverlayWindow(host, req.x, req.y, measured.width, measured.height)
        // placeOverlayWindow clamps to the host; if height was reduced, allow scroll.
        if (wanted.height < measured.height - 1) {
          try {
            await w.webContents.executeJavaScript(overlayMenuEnableScrollScript(), true)
          } catch {
            /* ignore */
          }
        }
        w.setBounds(wanted)
        setTimeout(() => {
          armDismiss = true
        }, 200)
      }

      // Measure only after the data: HTML has painted — early executeJavaScript raced loadURL and
      // kept the tiny first-paint size (or measured under max-height:70vh of that window).
      const onReady = (): void => {
        void fitToContent()
      }
      if (w.webContents.isLoadingMainFrame()) {
        w.webContents.once('did-finish-load', onReady)
      } else {
        onReady()
      }
      // Arm dismiss only after the menu has had a chance to show and take focus.
      setTimeout(() => {
        if (!settled && !w.isDestroyed()) armDismiss = true
      }, 250)
    })()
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
  destroyMenu(host.id)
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
    destroyMenu(host.id)
    return { ok: true }
  }
  if (raw.action === 'menu') return showSharedMenu(host, raw)
  if (raw.action === 'bubble') return showBubble(host, raw)
  if (raw.action === 'confirm') return showConfirm(host, raw)
  destroyBubble(host.id)
  destroyMenu(host.id)
  return { ok: true }
}

/** Drops bubble/menu windows for a host (page closed / rehosted / quit). */
export function clearBrowserChromeOverlay(hostId: number): void {
  destroyBubble(hostId)
  destroyMenu(hostId)
}

export function clearAllBrowserChromeOverlays(): void {
  for (const id of [...bubbles.keys()]) destroyBubble(id)
  for (const id of [...menus.keys()]) destroyMenu(id)
}
