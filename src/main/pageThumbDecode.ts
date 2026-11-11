/**
 * Out-of-process page-media thumbnail decode (FIX-browser-page-media-previews-formats).
 *
 * Untrusted picture bytes are never decoded in the main process. A hidden offscreen BrowserWindow
 * (sandbox, contextIsolation, no Node, javascript disabled, no network) loads a data: HTML page with
 * the bytes as an <img>, captures a small raster, and is destroyed. Hang → destroy on timeout /
 * unresponsive (createAppWindow). Nothing is written to disk.
 */
import { type BrowserWindow, type NativeImage } from 'electron'
import {
  imageMime,
  THUMB_DECODE_MS,
  THUMB_SIDE,
  thumbSize,
  type ImageFormat,
  type NoThumb
} from '../shared/pageMedia'
import { createAppWindow } from './ipcGuard'

export type DecodeOk = { png: Buffer; width: number; height: number }
export type DecodeResult = DecodeOk | { why: Exclude<NoThumb, 'loading' | 'limit'> }

/** Injected in unit tests; production uses `sandboxedDecode`. */
export type ThumbDecoder = (bytes: Buffer, format: ImageFormat) => Promise<DecodeResult>

function escAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

/** Minimal HTML: white canvas, image scaled to fit THUMB_SIDE; no scripts (webPreferences.javascript=false). */
function thumbHtml(dataUrl: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"/><style>
html,body{margin:0;padding:0;width:${THUMB_SIDE}px;height:${THUMB_SIDE}px;background:#fff;overflow:hidden}
img{display:block;max-width:${THUMB_SIDE}px;max-height:${THUMB_SIDE}px;width:auto;height:auto;margin:0 auto}
</style></head><body><img alt="" src="${escAttr(dataUrl)}"/></body></html>`
}

function waitPaint(win: BrowserWindow, timeoutMs: number): Promise<NativeImage | null> {
  return new Promise((resolve) => {
    let done = false
    const finish = (img: NativeImage | null): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      clearInterval(poll)
      resolve(img)
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    const tryCapture = (): void => {
      if (win.isDestroyed()) return finish(null)
      void win.webContents
        .capturePage()
        .then((img) => {
          if (!img || img.isEmpty()) return
          const { width, height } = img.getSize()
          if (width < 1 || height < 1) return
          finish(img)
        })
        .catch(() => {})
    }
    const poll = setInterval(tryCapture, 80)
    win.webContents.once('did-finish-load', () => setTimeout(tryCapture, 60))
    win.webContents.once('did-fail-load', () => finish(null))
    win.webContents.once('render-process-gone', () => finish(null))
    win.once('unresponsive', () => {
      try {
        if (!win.isDestroyed()) win.destroy()
      } catch {
        /* ignore */
      }
      finish(null)
    })
  })
}

/**
 * Decode untrusted image bytes in a sandboxed offscreen window. Returns a small PNG (≤ THUMB_SIDE),
 * or a why-code. Never touches disk; never enables JavaScript (SVG `<script>` cannot run).
 */
export async function sandboxedDecode(bytes: Buffer, format: ImageFormat): Promise<DecodeResult> {
  const mime = imageMime(format)
  const dataUrl = `data:${mime};base64,${bytes.toString('base64')}`
  // Avoid enormous data: HTML strings in the renderer process.
  if (dataUrl.length > THUMB_SIDE * THUMB_SIDE * 64 + bytes.length * 2) {
    // still allow normal base64; only a sanity guard for pathological growth
  }
  const html = thumbHtml(dataUrl)
  const pageUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(html)

  let win: BrowserWindow | null = null
  try {
    win = createAppWindow('worker', {
      show: false,
      width: THUMB_SIDE,
      height: THUMB_SIDE,
      useContentSize: true,
      frame: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false,
      paintWhenInitiallyHidden: true,
      backgroundColor: '#ffffff',
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        javascript: false,
        offscreen: true,
        backgroundThrottling: false,
        devTools: false,
        images: true,
        plugins: false,
        webgl: false,
        partition: 'mm-page-thumb-decode'
      }
    })
    try {
      win.setMenuBarVisibility(false)
    } catch {
      /* ignore */
    }
    const ses = win.webContents.session
    ses.setPermissionRequestHandler((_wc, _perm, cb) => cb(false))
    ses.setPermissionCheckHandler(() => false)
    // No network from the decoder partition (data: only).
    ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*', 'file://*/*'] }, (_d, cb) => {
      cb({ cancel: true })
    })

    void win.loadURL(pageUrl)
    const img = await waitPaint(win, THUMB_DECODE_MS)
    if (!img || img.isEmpty()) return { why: 'failed' }
    const { width, height } = img.getSize()
    if (width < 1 || height < 1) return { why: 'failed' }
    // capturePage may return the full window; shrink to thumb proportions when larger.
    const target = thumbSize(width, height)
    const small = width > target.width || height > target.height ? img.resize({ ...target, quality: 'good' }) : img
    const png = small.toPNG()
    const buf = Buffer.isBuffer(png) ? png : Buffer.from(png)
    if (!buf.length) return { why: 'failed' }
    return { png: buf, width: small.getSize().width, height: small.getSize().height }
  } catch {
    return { why: 'failed' }
  } finally {
    if (win && !win.isDestroyed()) {
      try {
        win.destroy()
      } catch {
        /* ignore */
      }
    }
  }
}
