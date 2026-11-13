/**
 * Full-screen picture output window (Phase 1a). One window max; new `pictureOutput` role (not player / monitor).
 * Slaved to the audio-master transport sample via clock messages; destroyed by `closeViews()` on lock.
 * Overlays + calibrator (Phase 1a overlays task): burn-in computed in shared; prefs per profile.
 */
import { BrowserWindow, screen } from 'electron'
import path from 'node:path'
import { BRAND_NAME as BRAND } from '../shared/brand'
import {
  emptyPictureOutputState,
  fullscreenBoundsFor,
  parsePictureOutputOpen,
  pictureFrameIndex,
  pickDisplay,
  toDisplayChoices,
  type PictureDisplayChoice,
  type PictureOutputClock,
  type PictureOutputOpenResult,
  type PictureOutputState
} from '../shared/pictureOutput'
import {
  DEFAULT_OVERLAY_PREFS,
  DEFAULT_PICTURE_OUTPUT_PREFS,
  applyLastMeasurement,
  buildOverlayBurnIn,
  loadPictureOutputPrefs,
  offsetMsToSamples,
  recordMeasurement,
  scheduleCalibratorFlash,
  validatePictureOutputPrefs,
  type OverlayBurnIn,
  type PictureOutputPrefs
} from '../shared/pictureOutputOverlays'
import type { DisplayInfo } from '../shared/windowState'
import {
  chasedTransportSnapshot,
  pictureClockFromChased,
  type ChaseTransportView
} from '../shared/pictureOutputChase'
import { createAppWindow, guardedHandle, broadcast, sendTo } from './ipcGuard'
import { transportSnapshot } from './audioPlaybackIpc'
import { readAppJson, writeAppJson } from './storage'

interface Hooks {
  editor: () => BrowserWindow | null
  isLocked: () => boolean
  /** False when music/combined transport cannot exist (video-only / musicStudio off). */
  transportAllowed: () => boolean
  /** 3587c chase view; picture is consumer only (no second freewheel policy). */
  chaseView?: () => ChaseTransportView | null
}

let hooks: Hooks | null = null
let win: BrowserWindow | null = null
let state: PictureOutputState = emptyPictureOutputState()
let clockTimer: NodeJS.Timeout | null = null
let lastFrame: number | null = null
let prefs: PictureOutputPrefs = {
  ...DEFAULT_PICTURE_OUTPUT_PREFS,
  overlays: { ...DEFAULT_OVERLAY_PREFS },
  lastMeasurementMs: {}
}
let prefsLoaded = false
let prefsLoading: Promise<void> | null = null

function loadPrefs(): Promise<void> {
  return (prefsLoading ??= readAppJson<unknown>('picture-output')
    .catch(() => null)
    .then((v) => {
      prefs = loadPictureOutputPrefs(v).settings
      prefsLoaded = true
    })
    .finally(() => {
      prefsLoading = null
    }))
}

async function ensurePrefs(): Promise<PictureOutputPrefs> {
  if (!prefsLoaded) await loadPrefs()
  return prefs
}

async function savePrefs(next: PictureOutputPrefs): Promise<PictureOutputPrefs> {
  const v = validatePictureOutputPrefs(next)
  if (!v) return prefs
  prefs = v
  prefsLoaded = true
  if (hooks && !hooks.isLocked()) await writeAppJson('picture-output', v)
  return prefs
}

function displayInfos(): DisplayInfo[] {
  const fake = process.env['MONTAGE_TEST_DISPLAYS']
  if (fake && process.env['MONTAGE_USER_DATA']) {
    try {
      const list = JSON.parse(fake) as DisplayInfo[]
      if (Array.isArray(list) && list.length) return list
    } catch {
      /* real displays */
    }
  }
  const primary = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((d) => ({
    id: d.id,
    workArea: d.workArea,
    size: { w: d.size.width, h: d.size.height },
    scale: d.scaleFactor,
    primary: d.id === primary
  }))
}

function tellState(): void {
  broadcast('pictureOutput:state', { ...state })
}

function stopClock(): void {
  if (clockTimer) {
    clearInterval(clockTimer)
    clockTimer = null
  }
}

function overlayPayload(clock: PictureOutputClock): OverlayBurnIn {
  return buildOverlayBurnIn({
    clock,
    dropFrame: state.dropFrame,
    prefs: state.overlays,
    markers: state.markers,
    tempo: state.tempo,
    calibrator: state.calibrator
  })
}

function pushClock(): void {
  if (!win || win.isDestroyed() || !state.open || !state.fps) return
  const tr = transportSnapshot()
  const snap = chasedTransportSnapshot(tr, hooks?.chaseView?.() ?? null)
  if (!snap) {
    // Hold last frame; never invent a competing video clock.
    if (lastFrame != null && state.fps) {
      const clock: PictureOutputClock = {
        sample: 0,
        sampleRate: 48000,
        fps: state.fps,
        offsetSamples: state.offsetSamples,
        chasing: false,
        playing: false
      }
      sendTo(win.webContents.id, 'pictureOutput:clock', {
        ...clock,
        frameIndex: lastFrame,
        overlay: overlayPayload({ ...clock, sample: 0 })
      })
    }
    return
  }
  const clock = pictureClockFromChased(snap, state.fps, state.offsetSamples)
  const frameIndex = pictureFrameIndex(clock)
  lastFrame = frameIndex
  state = { ...state, frameIndex }
  sendTo(win.webContents.id, 'pictureOutput:clock', {
    ...clock,
    frameIndex,
    overlay: overlayPayload(clock)
  })
}

function startClock(): void {
  stopClock()
  pushClock()
  // ~60 Hz late-bind: pick frame for current audio sample (not a free-running video clock).
  clockTimer = setInterval(pushClock, 16)
}

function placeOnDisplay(w: BrowserWindow, d: DisplayInfo): void {
  const b = fullscreenBoundsFor(d)
  if (w.isFullScreen()) w.setFullScreen(false)
  if (w.isMaximized()) w.unmaximize()
  w.setBounds(b)
  w.setFullScreen(true)
}

function onDisplayMetrics(): void {
  if (!win || win.isDestroyed() || !state.open || state.displayId == null) return
  const infos = displayInfos()
  const d = pickDisplay(infos, state.displayId)
  if (!d || d.id !== state.displayId) {
    if (win.isFullScreen()) win.setFullScreen(false)
    broadcast('pictureOutput:displayGone', { displayId: state.displayId })
    tellState()
    return
  }
  placeOnDisplay(win, d)
}

export function initPictureOutputWindow(h: Hooks): void {
  hooks = h
  void loadPrefs()
  guardedHandle('pictureOutput:displays', () => listDisplays())
  guardedHandle('pictureOutput:open', (_e, raw: unknown) => openPictureOutput(raw))
  guardedHandle('pictureOutput:stop', () => stopPictureOutput())
  guardedHandle('pictureOutput:state', () => getPictureOutputState())
  guardedHandle('pictureOutput:take', () => (hooks && !hooks.isLocked() && state.open ? { ...state } : null))
  guardedHandle('pictureOutput:prefs', async () => {
    if (!hooks || hooks.isLocked()) return null
    return ensurePrefs()
  })
  guardedHandle('pictureOutput:setPrefs', async (_e, raw: unknown) => {
    if (!hooks || hooks.isLocked()) return null
    const v = validatePictureOutputPrefs(raw)
    if (!v) return null
    return savePrefs(v)
  })
  guardedHandle('pictureOutput:applyLastMeasurement', async (_e, displayId: unknown) => {
    if (!hooks || hooks.isLocked()) return null
    if (typeof displayId !== 'number' && typeof displayId !== 'string') return null
    const cur = await ensurePrefs()
    return savePrefs(applyLastMeasurement(cur, displayId))
  })
  guardedHandle('pictureOutput:recordMeasurement', async (_e, displayId: unknown, ms: unknown) => {
    if (!hooks || hooks.isLocked()) return null
    if ((typeof displayId !== 'number' && typeof displayId !== 'string') || typeof ms !== 'number') return null
    const cur = await ensurePrefs()
    return savePrefs(recordMeasurement(cur, displayId, ms))
  })
  guardedHandle('pictureOutput:calibrate', (_e, raw: unknown) => startCalibrator(raw))
  screen.on('display-added', onDisplayMetrics)
  screen.on('display-removed', onDisplayMetrics)
  screen.on('display-metrics-changed', onDisplayMetrics)
}

export function listDisplays(): PictureDisplayChoice[] {
  if (!hooks || hooks.isLocked()) return []
  return toDisplayChoices(displayInfos())
}

export function getPictureOutputState(): PictureOutputState {
  return { ...state }
}

export function pictureOutputOpen(): boolean {
  return !!win && !win.isDestroyed() && state.open
}

/** Start flash/beep calibrator at a known sample (default: +1 s from transport). */
export function startCalibrator(raw: unknown): { ok: boolean; flashSample?: number; reason?: string } {
  if (!hooks || hooks.isLocked()) return { ok: false, reason: 'locked' }
  if (!state.open || !state.fps) return { ok: false, reason: 'not-open' }
  const snap = chasedTransportSnapshot(transportSnapshot(), hooks?.chaseView?.() ?? null)
  const now = snap ? snap.sample : 0
  const sr = snap?.sampleRate ?? 48000
  let repeatSec = 0
  if (raw && typeof raw === 'object' && typeof (raw as { repeatSec?: unknown }).repeatSec === 'number') {
    repeatSec = Math.max(0, Math.min(60, (raw as { repeatSec: number }).repeatSec))
  }
  const schedule = scheduleCalibratorFlash(now, sr, repeatSec)
  state = { ...state, calibrator: schedule }
  if (win && !win.isDestroyed()) sendTo(win.webContents.id, 'pictureOutput:config', { ...state })
  tellState()
  return { ok: true, flashSample: schedule.flashSample }
}

export function openPictureOutput(raw: unknown): PictureOutputOpenResult {
  if (!hooks || hooks.isLocked()) return { result: 'refused', reason: 'locked' }
  if (!hooks.transportAllowed()) return { result: 'refused', reason: 'no-transport' }
  const infos = displayInfos()
  const fallbackId = pickDisplay(infos, null)?.id
  const opts = parsePictureOutputOpen(raw ?? (fallbackId != null ? { displayId: fallbackId } : null))
  if (!opts) return { result: 'refused', reason: 'bad-args' }
  const target = infos.find((x) => x.id === opts.displayId)
  if (!target) return { result: 'refused', reason: 'no-display' }

  // Prefer explicit open offsetSamples; else profile offsetMs converted at transport (or 48 kHz) rate.
  const tr = transportSnapshot()
  const sr = tr?.sampleRate ?? 48000
  const offsetSamples =
    raw && typeof raw === 'object' && Object.prototype.hasOwnProperty.call(raw, 'offsetSamples')
      ? opts.offsetSamples
      : offsetMsToSamples(prefs.offsetMs, sr)

  state = {
    open: true,
    displayId: target.id,
    offsetSamples,
    fps: opts.fps,
    dropFrame: opts.dropFrame,
    frameIndex: lastFrame,
    overlays: opts.overlays ?? prefs.overlays ?? { ...DEFAULT_OVERLAY_PREFS },
    markers: opts.markers ?? [],
    tempo: opts.tempo ?? null,
    calibrator: null
  }

  if (win && !win.isDestroyed()) {
    placeOnDisplay(win, target)
    if (win.isMinimized()) win.restore()
    win.focus()
    sendTo(win.webContents.id, 'pictureOutput:config', { ...state })
    startClock()
    tellState()
    return { result: 'focused' }
  }

  const bounds = fullscreenBoundsFor(target)
  const w = createAppWindow('pictureOutput', {
    ...bounds,
    minWidth: 320,
    minHeight: 180,
    backgroundColor: '#000000',
    title: `Picture output · ${BRAND}`,
    autoHideMenuBar: true,
    fullscreen: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false,
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false
    }
  })
  win = w
  w.setFullScreen(true)
  w.on('page-title-updated', (e) => e.preventDefault())
  w.on('leave-full-screen', () => {
    // Escape leaves fullscreen: stop the scoring sink (v1 is fullscreen-only).
    if (win === w && state.open) stopPictureOutput()
  })
  w.on('closed', () => {
    if (win === w) {
      win = null
      stopClock()
      state = emptyPictureOutputState()
      lastFrame = null
      tellState()
    }
  })
  const q = 'view=pictureOutput'
  const dev = process.env['ELECTRON_RENDERER_URL']
  if (dev) void w.loadURL(`${dev.replace(/\/$/, '')}/?${q}`)
  else void w.loadFile(path.join(__dirname, '../renderer/index.html'), { search: q })
  startClock()
  tellState()
  return { result: 'opened' }
}

export function stopPictureOutput(): boolean {
  stopClock()
  const w = win
  state = emptyPictureOutputState()
  lastFrame = null
  tellState()
  if (w && !w.isDestroyed()) {
    w.removeAllListeners('leave-full-screen')
    if (w.isFullScreen()) w.setFullScreen(false)
    w.destroy()
  }
  win = null
  return true
}
