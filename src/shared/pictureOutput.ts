/**
 * Picture output (Phase 1a): audio-master clock → frame index, display picker helpers, open/stop IPC shapes.
 * Pure (no Electron). The picture window role is `pictureOutput` — not the source player or panel monitors.
 */
import { FPS, samplesToFrames, type Fps } from './music/timebase'
import {
  DEFAULT_OVERLAY_PREFS,
  type CalibratorSchedule,
  type OverlayMarker,
  type OverlayTempo,
  type PictureOverlayPrefs
} from './pictureOutputOverlays'
import type { DisplayInfo } from './windowState'

/** Picture rates Phase 1 must support (display + burn-in math). */
export const PICTURE_FPS_KEYS = ['23.976', '24', '25', '29.97', '30', '50', '59.94', '60'] as const
export type PictureFpsKey = (typeof PICTURE_FPS_KEYS)[number]

export const pictureFps = (key: PictureFpsKey): Fps => FPS[key]

/** Audio-master clock snapshot consumed by the picture sink (design §3.2). */
export interface PictureOutputClock {
  /** Project timeline sample from the audio engine (or chased transport). */
  sample: number
  sampleRate: number
  fps: Fps
  /** Positive = picture late vs sound → show an earlier frame. */
  offsetSamples: number
  /** When chase is locked (3587c), sample already reflects chased position. */
  chasing: boolean
  playing: boolean
}

/** Open request from the editor (validated defensively). */
export interface PictureOutputOpen {
  displayId: number
  offsetSamples: number
  fps: Fps
  /** Prefer drop-frame labels when fps is 29.97 / 59.94. */
  dropFrame: boolean
  /** Overlay toggles + markers/tempo for burn-in (optional). */
  overlays?: PictureOverlayPrefs
  markers?: OverlayMarker[]
  tempo?: OverlayTempo | null
}

export type PictureOutputOpenResult =
  | { result: 'opened' | 'focused' }
  | { result: 'refused'; reason: 'locked' | 'no-display' | 'no-transport' | 'bad-args' }
  | { result: 'display-gone'; displayId: number }

export interface PictureOutputState {
  open: boolean
  displayId: number | null
  offsetSamples: number
  fps: Fps | null
  dropFrame: boolean
  /** Last computed frame while open (for harness / status). */
  frameIndex: number | null
  overlays: PictureOverlayPrefs
  markers: OverlayMarker[]
  tempo: OverlayTempo | null
  calibrator: CalibratorSchedule | null
}

export interface PictureDisplayChoice {
  id: number
  label: string
  primary: boolean
  bounds: { x: number; y: number; width: number; height: number }
  scale: number
}

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n)
const MAX_OFFSET = 48000 * 60 // ±60 s at 48 kHz

/** Frame shown for this clock: samplesToFrames(sample + offset), clamped at 0; never free-runs. */
export function pictureFrameIndex(clock: Pick<PictureOutputClock, 'sample' | 'sampleRate' | 'fps' | 'offsetSamples'>): number {
  const s = clock.sample + clock.offsetSamples
  if (!Number.isFinite(s) || s <= 0) return 0
  const sample = Math.trunc(s)
  if (sample < 0) return 0
  return samplesToFrames(sample, clock.sampleRate, clock.fps)
}

/** Hold the previous good frame when decode/miss would otherwise blank (caller supplies lastGood). */
export function holdFrameOnMiss(next: number | null, lastGood: number | null): number | null {
  return next == null ? lastGood : next
}

export function labelDisplay(d: DisplayInfo, index: number): string {
  const size = `${d.size.w}×${d.size.h}`
  const primary = d.primary ? ' (primary)' : ''
  return `Display ${index + 1}${primary} · ${size}`
}

/** Pick preferred display id; fall back to primary, then first. */
export function pickDisplay(displays: readonly DisplayInfo[], preferredId: number | null | undefined): DisplayInfo | null {
  if (!displays.length) return null
  if (preferredId != null) {
    const hit = displays.find((d) => d.id === preferredId)
    if (hit) return hit
  }
  return displays.find((d) => d.primary) ?? displays[0] ?? null
}

/** Bounds for fullscreen picture on a chosen display (full display size, not workArea — intentional fullscreen sink). */
export function fullscreenBoundsFor(d: DisplayInfo): { x: number; y: number; width: number; height: number } {
  const wa = d.workArea
  // Prefer workArea origin; size from display DIP size so letterboxing uses the full panel.
  return { x: wa.x, y: wa.y, width: Math.max(1, d.size.w), height: Math.max(1, d.size.h) }
}

export function toDisplayChoices(displays: readonly DisplayInfo[]): PictureDisplayChoice[] {
  return displays.map((d, i) => ({
    id: d.id,
    label: labelDisplay(d, i),
    primary: !!d.primary,
    bounds: { x: d.workArea.x, y: d.workArea.y, width: d.size.w, height: d.size.h },
    scale: d.scale
  }))
}

function parseFps(v: unknown): { fps: Fps; dropFrame: boolean } | null {
  if (typeof v === 'string' && (PICTURE_FPS_KEYS as readonly string[]).includes(v)) {
    const key = v as PictureFpsKey
    const fps = pictureFps(key)
    return { fps, dropFrame: key === '29.97' || key === '59.94' }
  }
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (isInt(o['num']) && isInt(o['den']) && o['num']! > 0 && o['den']! > 0) {
      const fps = { num: o['num']!, den: o['den']! }
      const dropFrame = o['dropFrame'] === true
      return { fps, dropFrame }
    }
  }
  return null
}

function parseOverlayPrefs(v: unknown): PictureOverlayPrefs | undefined {
  if (v == null || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  const b = (k: string): boolean | undefined => (typeof o[k] === 'boolean' ? (o[k] as boolean) : undefined)
  if (
    b('timecode') == null ||
    b('barsBeats') == null ||
    b('feetFrames') == null ||
    b('safeAction') == null ||
    b('safeTitle') == null ||
    b('streamers') == null ||
    b('punches') == null
  ) {
    return undefined
  }
  if (o['filmGauge'] !== '35mm-4perf') return undefined
  return {
    timecode: o['timecode'] as boolean,
    barsBeats: o['barsBeats'] as boolean,
    feetFrames: o['feetFrames'] as boolean,
    filmGauge: '35mm-4perf',
    safeAction: o['safeAction'] as boolean,
    safeTitle: o['safeTitle'] as boolean,
    streamers: o['streamers'] as boolean,
    punches: o['punches'] as boolean
  }
}

function parseMarkers(v: unknown): OverlayMarker[] | undefined {
  if (!Array.isArray(v)) return undefined
  const out: OverlayMarker[] = []
  for (const m of v.slice(0, 500)) {
    if (!m || typeof m !== 'object') continue
    const o = m as Record<string, unknown>
    if (typeof o['id'] !== 'string' || !isInt(o['sample']) || (o['sample'] as number) < 0) continue
    out.push({
      id: o['id'] as string,
      sample: o['sample'] as number,
      ...(typeof o['name'] === 'string' ? { name: o['name'] as string } : {})
    })
  }
  return out
}

function parseTempo(v: unknown): OverlayTempo | null | undefined {
  if (v === null) return null
  if (v == null || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>
  if (!isInt(o['sampleRate']) || (o['sampleRate'] as number) <= 0) return undefined
  if (!Array.isArray(o['tempo']) || !Array.isArray(o['sig'])) return undefined
  return { sampleRate: o['sampleRate'] as number, tempo: o['tempo'] as OverlayTempo['tempo'], sig: o['sig'] as OverlayTempo['sig'] }
}

/** Defensive parse of editor open args. Missing fps → 24. Missing offset → 0. */
export function parsePictureOutputOpen(raw: unknown): PictureOutputOpen | null {
  if (raw == null || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (!isInt(o['displayId'])) return null
  let offsetSamples = 0
  if (o['offsetSamples'] !== undefined) {
    if (!isInt(o['offsetSamples']) || Math.abs(o['offsetSamples']) > MAX_OFFSET) return null
    offsetSamples = o['offsetSamples']
  }
  const parsed = o['fps'] !== undefined ? parseFps(o['fps']) : { fps: pictureFps('24'), dropFrame: false }
  if (!parsed) return null
  const dropFrame = o['dropFrame'] === true ? true : o['dropFrame'] === false ? false : parsed.dropFrame
  const overlays = o['overlays'] !== undefined ? parseOverlayPrefs(o['overlays']) : undefined
  if (o['overlays'] !== undefined && !overlays) return null
  const markers = o['markers'] !== undefined ? parseMarkers(o['markers']) : undefined
  if (o['markers'] !== undefined && !markers) return null
  const tempo = o['tempo'] !== undefined ? parseTempo(o['tempo']) : undefined
  if (o['tempo'] !== undefined && tempo === undefined) return null
  return {
    displayId: o['displayId'],
    offsetSamples,
    fps: parsed.fps,
    dropFrame,
    ...(overlays ? { overlays } : {}),
    ...(markers ? { markers } : {}),
    ...(tempo !== undefined ? { tempo } : {})
  }
}

/** Empty closed state. */
export const emptyPictureOutputState = (): PictureOutputState => ({
  open: false,
  displayId: null,
  offsetSamples: 0,
  fps: null,
  dropFrame: false,
  frameIndex: null,
  overlays: { ...DEFAULT_OVERLAY_PREFS },
  markers: [],
  tempo: null,
  calibrator: null
})
