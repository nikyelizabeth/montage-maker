import { BrowserWindow, ipcMain, type IpcMainEvent } from 'electron'
import { readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { OverlayPreset } from '../shared/montage/model'
import type { ImportedFont, OverlayJob, OverlayJobResult, TextJob, TextJobResult } from '../shared/types'

/**
 * Draws text blocks into PNGs, and overlay presets into raw frames, for an export, in a hidden app
 * window that runs the preview's own drawing code. The window is made when an export needs it and
 * closed after a minute idle.
 */

export const FONT_EXTS = ['.ttf', '.otf', '.woff', '.woff2']
const MAX_FONT_BYTES = 40 * 1024 * 1024
/** Blocks per message, so a long script never sends one huge reply. */
const BATCH = 40
const IDLE_MS = 60_000

let worker: BrowserWindow | null = null
let ready: Promise<void> | null = null
let idle: NodeJS.Timeout | null = null
let nextId = 1
/** Jobs using the window now; it only closes when idle. */
let active = 0
const pending = new Map<number, (r: TextJobResult) => void>()
const overlayPending = new Map<number, (r: OverlayJobResult) => void>()

ipcMain.on('text:done', (e: IpcMainEvent, r: TextJobResult) => {
  if (!worker || e.sender !== worker.webContents) return
  pending.get(r.id)?.(r)
  pending.delete(r.id)
})

ipcMain.on('overlay:done', (e: IpcMainEvent, r: OverlayJobResult) => {
  if (!worker || e.sender !== worker.webContents) return
  overlayPending.get(r.id)?.(r)
  overlayPending.delete(r.id)
})

function begin(): void {
  active++
  if (idle) clearTimeout(idle)
  idle = null
}

/** A protected project locked while the window was drawing for another job: close it when that ends. */
let closeWhenIdle = false

function end(): void {
  active = Math.max(0, active - 1)
  if (active) return
  if (closeWhenIdle) closeTextWorker()
  else idle = setTimeout(closeTextWorker, IDLE_MS)
}

/**
 * A protected project is locking (spec §23): the window may still hold its fonts and words from an
 * export, so it closes now, or as soon as the jobs still drawing in it are done.
 */
export function forgetTextWorker(): void {
  if (active) closeWhenIdle = true
  else closeTextWorker()
}

function open(): Promise<void> {
  if (worker && !worker.isDestroyed() && ready) return ready
  const w = new BrowserWindow({
    show: false,
    width: 64,
    height: 64,
    webPreferences: { preload: path.join(__dirname, '../preload/index.js'), contextIsolation: true, sandbox: false, backgroundThrottling: false }
  })
  worker = w
  ready = new Promise<void>((resolve, reject) => {
    const onReady = (e: IpcMainEvent): void => {
      if (e.sender !== w.webContents) return
      ipcMain.removeListener('text:ready', onReady)
      resolve()
    }
    ipcMain.on('text:ready', onReady)
    w.webContents.once('did-fail-load', () => reject(new Error('The text renderer could not start.')))
    w.on('closed', () => {
      ipcMain.removeListener('text:ready', onReady)
      reject(new Error('The text renderer closed.'))
      if (worker === w) {
        worker = null
        ready = null
      }
      for (const [id, done] of pending) {
        done({ id, error: 'The text renderer closed.' })
        pending.delete(id)
      }
      for (const [id, done] of overlayPending) {
        done({ id, error: 'The drawing window closed.' })
        overlayPending.delete(id)
      }
    })
  })
  w.webContents.on('will-navigate', (e) => e.preventDefault())
  if (process.env['ELECTRON_RENDERER_URL']) void w.loadURL(`${process.env['ELECTRON_RENDERER_URL']}#text-worker`)
  else void w.loadFile(path.join(__dirname, '../renderer/index.html'), { hash: 'text-worker' })
  return ready
}

export function closeTextWorker(): void {
  if (idle) clearTimeout(idle)
  idle = null
  closeWhenIdle = false
  if (worker && !worker.isDestroyed()) worker.destroy()
  worker = null
  ready = null
}

/** Reads an imported font file (checked type and size); null when it can't be used. */
export async function readFontFile(file: string): Promise<Uint8Array | null> {
  if (!FONT_EXTS.includes(path.extname(file).toLowerCase())) return null
  const st = await stat(file).catch(() => null)
  if (!st?.isFile() || st.size > MAX_FONT_BYTES) return null
  return new Uint8Array(await readFile(file))
}

export class MissingFontsError extends Error {
  missing: string[]
  constructor(missing: string[]) {
    super(
      `${missing.length === 1 ? `The font "${missing[0]}" isn't` : `The fonts ${missing.map((m) => `"${m}"`).join(', ')} aren't`} available on this computer. ` +
        'Replace it under Titles & text (or import the font file), then export again.'
    )
    this.missing = missing
  }
}

/**
 * Draws `items` and writes each to `<dir>/<key>.png`. Fails (rather than using a fallback font)
 * when a family the texts use isn't available.
 */
export async function renderTextImages(items: TextJob['items'], families: string[], fonts: ImportedFont[], dir: string, signal: AbortSignal): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!items.length) return out
  begin()
  const fontData: TextJob['fonts'] = []
  for (const f of fonts) {
    if (!families.includes(f.family)) continue
    const data = await readFontFile(f.path).catch(() => null)
    if (data) fontData.push({ family: f.family, size: data.length, data })
  }
  try {
    await open()
    for (let i = 0; i < items.length; i += BATCH) {
      if (signal.aborted) throw new Error('cancelled')
      const id = nextId++
      const job: TextJob = { id, fonts: i === 0 ? fontData : [], families: i === 0 ? families : [], items: items.slice(i, i + BATCH) }
      const r = await new Promise<TextJobResult>((resolve) => {
        pending.set(id, resolve)
        const onAbort = (): void => resolve({ id, error: 'cancelled' })
        signal.addEventListener('abort', onAbort, { once: true })
        worker!.webContents.send('text:job', job)
      })
      pending.delete(id)
      if (r.missing?.length) throw new MissingFontsError(r.missing)
      if (r.error) throw new Error(r.error === 'cancelled' ? 'cancelled' : `Drawing the texts failed: ${r.error}`)
      for (const img of r.images ?? []) {
        const file = path.join(dir, `${img.key}.png`)
        await writeFile(file, img.png)
        out.set(img.key, file)
      }
    }
    return out
  } finally {
    end()
  }
}

/** Bytes of frames per message from the drawing window. */
const FRAME_BATCH_BYTES = 48 * 1024 * 1024

/** Frames 0..n-1 of one loop of a preset as raw RGBA (straight alpha), drawn a batch at a time as they are read. */
export async function* presetFrames(preset: OverlayPreset, w: number, h: number, n: number, signal: AbortSignal): AsyncGenerator<Uint8Array> {
  begin()
  try {
    await open()
    const per = Math.max(1, Math.floor(FRAME_BATCH_BYTES / (w * h * 4)))
    for (let from = 0; from < n; from += per) {
      if (signal.aborted) throw new Error('cancelled')
      const id = nextId++
      const job: OverlayJob = { id, preset, w, h, n, from, count: Math.min(per, n - from) }
      const r = await new Promise<OverlayJobResult>((resolve) => {
        overlayPending.set(id, resolve)
        signal.addEventListener('abort', () => resolve({ id, error: 'cancelled' }), { once: true })
        worker!.webContents.send('overlay:job', job)
      })
      overlayPending.delete(id)
      if (r.error) throw new Error(r.error === 'cancelled' ? 'cancelled' : `Drawing an overlay preset failed: ${r.error}`)
      for (const f of r.frames ?? []) yield f
    }
  } finally {
    end()
  }
}
