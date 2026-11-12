/**
 * Hidden offscreen Music workspace still for Home cards (UX-home-previews-complete).
 * Renders a compact arrangement snapshot from the saved music section in a worker BrowserWindow
 * (no focus steal, skipTaskbar, never shown). Falls back silently so callers keep the last good still.
 */
import { existsSync } from 'node:fs'
import path from 'node:path'
import { type BrowserWindow, type NativeImage } from 'electron'
import { readMusic, type MusicSection } from '../shared/music/model'
import { createAppWindow } from './ipcGuard'
import { readProject } from './projects'

const CAPTURE_W = 960
const CAPTURE_H = 540
const CAPTURE_MS = 8_000

type TrackClip = { start: number; length: number; color: string }
type TrackRow = { name: string; clips: TrackClip[] }

function rowsFromSection(section: MusicSection): { rows: TrackRow[]; endSample: number; sampleRate: number } {
  const sr = section.sampleRate > 0 ? section.sampleRate : 48000
  let endSample = 0
  const rows: TrackRow[] = []
  for (const t of section.tracks) {
    const clipsRaw = Array.isArray(t.clips) ? t.clips : []
    const clips: TrackClip[] = []
    const color = typeof t.color === 'string' && t.color ? t.color : '#5b8def'
    for (const c of clipsRaw) {
      if (!(c.length > 0)) continue
      endSample = Math.max(endSample, c.start + c.length)
      clips.push({ start: c.start, length: c.length, color })
    }
    if (!clips.length) continue
    rows.push({ name: t.name || 'Track', clips })
  }
  if (!endSample) endSample = sr * 8
  return { rows: rows.slice(0, 12), endSample, sampleRate: sr }
}

function snapshotHtml(projectTitle: string, rows: TrackRow[], endSample: number, sampleRate: number): string {
  const dur = Math.max(1, endSample / sampleRate)
  const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  const laneH = Math.max(18, Math.min(36, Math.floor(420 / Math.max(1, rows.length))))
  const bodyRows = rows
    .map((r, i) => {
      const clips = r.clips
        .map((c) => {
          const left = (c.start / sampleRate / dur) * 100
          const width = Math.max(0.4, (c.length / sampleRate / dur) * 100)
          return `<div class="clip" style="left:${left}%;width:${width}%;background:${esc(c.color)}"></div>`
        })
        .join('')
      return `<div class="lane" style="height:${laneH}px"><div class="label">${esc(r.name || `T${i + 1}`)}</div><div class="lane-body">${clips}</div></div>`
    })
    .join('')
  return `<!doctype html><html><head><meta charset="utf-8"/><style>
html,body{margin:0;padding:0;width:${CAPTURE_W}px;height:${CAPTURE_H}px;background:#14171d;color:#e8ebf0;font:13px "Segoe UI",system-ui,sans-serif;overflow:hidden}
.shell{display:flex;flex-direction:column;height:100%;box-sizing:border-box;padding:16px 18px 14px}
.head{display:flex;align-items:baseline;gap:10px;margin-bottom:12px}
.head h1{font-size:16px;font-weight:600;margin:0;letter-spacing:.02em}
.head span{opacity:.55;font-size:12px}
.arr{flex:1;display:flex;flex-direction:column;gap:4px;background:#1a1d24;border:1px solid #2a303a;border-radius:6px;padding:8px;min-height:0}
.lane{display:flex;align-items:stretch;gap:8px}
.label{width:88px;flex:none;opacity:.7;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:${laneH}px}
.lane-body{position:relative;flex:1;background:#10131a;border-radius:3px;overflow:hidden}
.clip{position:absolute;top:3px;bottom:3px;border-radius:3px;opacity:.92}
.ruler{height:18px;margin-top:8px;opacity:.45;font-size:11px}
</style></head><body><div class="shell" id="ready">
<div class="head"><h1>${esc(projectTitle || 'Music')}</h1><span>Arrange</span></div>
<div class="arr">${bodyRows || '<div class="lane"><div class="label">—</div><div class="lane-body"></div></div>'}</div>
<div class="ruler">${dur.toFixed(1)}s</div>
</div></body></html>`
}

async function loadMusicSection(project: string): Promise<{ title: string; section: MusicSection } | null> {
  try {
    const doc = await readProject(project)
    const value = doc.value as { title?: unknown; music?: unknown }
    const title =
      typeof value.title === 'string' && value.title.trim()
        ? value.title.trim()
        : path.basename(project, path.extname(project))
    const read = readMusic(value.music)
    if (read.status !== 'ok') return null
    return { title, section: read.section }
  } catch {
    return null
  }
}

function waitPaint(win: BrowserWindow, timeoutMs: number): Promise<NativeImage | null> {
  return new Promise((resolve) => {
    let done = false
    const finish = (img: NativeImage | null): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve(img)
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    const tryCapture = (): void => {
      if (win.isDestroyed()) return finish(null)
      void win.webContents
        .capturePage()
        .then((img) => finish(img?.isEmpty() ? null : img))
        .catch(() => finish(null))
    }
    win.webContents.once('did-finish-load', () => {
      setTimeout(tryCapture, 120)
    })
    win.webContents.once('did-fail-load', () => finish(null))
  })
}

/**
 * Captures a Music arrangement still in a hidden worker window. Returns JPEG bytes, or null on any failure.
 * Never focuses or shows the window; destroys it before returning.
 */
export async function captureMusicWorkspaceStill(project: string): Promise<Buffer | null> {
  if (!project || !existsSync(project)) return null
  try {
    if (existsSync(path.join(process.cwd(), 'planning', 'QUIET'))) return null
  } catch {
    /* continue */
  }
  const loaded = await loadMusicSection(project)
  if (!loaded) return null
  const { rows, endSample, sampleRate } = rowsFromSection(loaded.section)
  const html = snapshotHtml(loaded.title, rows, endSample, sampleRate)
  const dataUrl = 'data:text/html;charset=utf-8,' + encodeURIComponent(html)

  let win: BrowserWindow | null = null
  try {
    win = createAppWindow('worker', {
      show: false,
      width: CAPTURE_W,
      height: CAPTURE_H,
      useContentSize: true,
      frame: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false,
      paintWhenInitiallyHidden: true,
      backgroundColor: '#14171d',
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        offscreen: true,
        backgroundThrottling: false,
        devTools: false,
        partition: 'mm-home-music-still'
      }
    })
    try {
      win.setMenuBarVisibility(false)
    } catch {
      /* ignore */
    }
    void win.loadURL(dataUrl)
    const img = await waitPaint(win, CAPTURE_MS)
    if (!img) return null
    const jpeg = img.toJPEG(82)
    return Buffer.isBuffer(jpeg) ? jpeg : Buffer.from(jpeg)
  } catch {
    return null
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
