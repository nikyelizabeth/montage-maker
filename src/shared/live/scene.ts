/**
 * Live Studio scene/source model (LS-1, dark behind `liveStudio`). Pure data + geometry: no I/O, no
 * capture, no network. Layout geometry reuses the shared montage layout maths (`panelRects`,
 * `pipInsetPx`), never a second layout engine. Starting capture stays in Capture (`captureController`,
 * explicit user start); this module only describes WHAT a program shows.
 */
import { panelRects, type PxRect } from '../montage/layouts'
import { pipInsetPx, type PipCorner, type PipSize } from '../montage/layers'
import { cleanLiveFilterStack, type LiveFilterStep } from './filters'
import { cleanLiveBackground, type LiveBackgroundSettings } from './background'
import { cleanLiveFraming, type LiveFramingSettings } from './framing'

export const LIVE_MAX_CAMERAS = 2
export const LIVE_MAX_SOURCES = 8

export type LiveSourceKind = 'camera' | 'display' | 'window' | 'image' | 'text' | 'browser'

/** Optional text/image styling from Live templates (LV-6). Unknown keys stay for round-trip. */
export interface LiveSourceStyle {
  fill?: string
  fontFamily?: string
  role?: 'headline' | 'subline' | 'countdown' | 'logo' | string
  templateId?: string
  [k: string]: unknown
}

export interface LiveSource {
  id: string
  kind: LiveSourceKind
  label: string
  /** Opaque device/grant id for camera/display/window; library path for image; authorized https URL for browser; unused for text. */
  ref?: string
  /** Browser source: last authorized URL (same as ref when authorized); absent until the user authorizes. */
  browserUrl?: string
  text?: string
  muted?: boolean
  /** Audio gain in dB, clamped to [-60, 12]. */
  gainDb?: number
  /** Audio sync offset in ms, clamped to [-500, 500]. */
  syncMs?: number
  /** Per-source Live filter stack (VOR live-safe catalogue). Absent = none. */
  filters?: LiveFilterStep[]
  /** Background blur/remove (LV-4); explicit opt-in, needs the local segmentation pack. */
  background?: LiveBackgroundSettings
  /** Auto-framing (LV-10); explicit opt-in, needs the local tracking pack. */
  framing?: LiveFramingSettings
  /** Remaining countdown seconds (countdown template text sources). */
  countdownSec?: number
  /** Brand/template styling for text/image template sources. */
  style?: LiveSourceStyle
}

export type LiveLayoutId = 'single' | 'side-by-side' | 'pip' | 'grid'

export interface LiveLayout {
  id: LiveLayoutId
  corner?: PipCorner
  size?: PipSize
}

export interface LiveScene {
  id: string
  name: string
  layout: LiveLayout
  /** Source ids in panel order (first = main/background for PiP). */
  sources: string[]
  /** When set, this scene was created from a Live LV-6 template id. */
  templateId?: string
}

export interface LiveSceneSet {
  sources: LiveSource[]
  scenes: LiveScene[]
}

export const LIVE_LAYOUTS: { id: LiveLayoutId; label: string }[] = [
  { id: 'single', label: 'Single' },
  { id: 'side-by-side', label: 'Side by side' },
  { id: 'pip', label: 'Picture in picture' },
  { id: 'grid', label: 'Grid' }
]

const clamp = (n: number, lo: number, hi: number): number =>
  Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : 0

export const clampGainDb = (n: number): number => clamp(n, -60, 12)
export const clampSyncMs = (n: number): number => Math.round(clamp(n, -500, 500))

/** Pixel rectangles for a scene's sources (same order as `scene.sources`); extra sources get no rect. */
export function liveSceneRects(scene: LiveScene, W: number, H: number): PxRect[] {
  const n = scene.sources.length
  if (n === 0) return []
  const { id } = scene.layout
  if (id === 'single' || n === 1) return panelRects({ kind: 'grid', cols: 1, rows: 1 }, W, H).slice(0, 1)
  if (id === 'side-by-side') return panelRects({ kind: 'grid', cols: 2, rows: 1 }, W, H).slice(0, 2)
  if (id === 'pip') {
    const main = panelRects({ kind: 'grid', cols: 1, rows: 1 }, W, H)[0]
    return [main, pipInsetPx(W, H, scene.layout.corner ?? 'br', scene.layout.size ?? 'm')]
  }
  const cols = n <= 4 ? 2 : 3
  const rows = Math.ceil(Math.min(n, LIVE_MAX_SOURCES) / cols)
  return panelRects({ kind: 'grid', cols, rows }, W, H).slice(0, Math.min(n, cols * rows))
}

/** Drop unknown filter ops and clamp stacks so saved JSON stays Live-safe. */
export function cleanLiveSources(sources: LiveSource[]): LiveSource[] {
  return sources.map((s0) => {
    let s = s0
    if (s.background !== undefined) s = { ...s, background: cleanLiveBackground(s.background) }
    if (s.framing !== undefined) s = { ...s, framing: cleanLiveFraming(s.framing) }
    const filters = cleanLiveFilterStack(s.filters)
    if (filters.length === 0) {
      if (!s.filters) return s
      const { filters: _drop, ...rest } = s
      return rest
    }
    return { ...s, filters }
  })
}

/** Null when valid, else a short reason. Enforces the LS-1 limits (≤2 cameras, known source ids). */
export function validateLiveSceneSet(set: LiveSceneSet): string | null {
  if (set.sources.length > LIVE_MAX_SOURCES) return `At most ${LIVE_MAX_SOURCES} sources`
  const ids = new Set<string>()
  for (const s of set.sources) {
    if (!s.id || ids.has(s.id)) return 'Source ids must be unique'
    ids.add(s.id)
  }
  if (set.sources.filter((s) => s.kind === 'camera').length > LIVE_MAX_CAMERAS)
    return `At most ${LIVE_MAX_CAMERAS} cameras`
  const sceneIds = new Set<string>()
  for (const sc of set.scenes) {
    if (!sc.id || sceneIds.has(sc.id)) return 'Scene ids must be unique'
    sceneIds.add(sc.id)
    for (const sid of sc.sources) if (!ids.has(sid)) return `Scene "${sc.name}" uses a missing source`
    if (sc.layout.id === 'single' && sc.sources.length > 1) return `Scene "${sc.name}": single shows one source`
    if ((sc.layout.id === 'side-by-side' || sc.layout.id === 'pip') && sc.sources.length > 2)
      return `Scene "${sc.name}": this layout shows two sources`
  }
  return null
}

/** Sources removed from a set also leave every scene (never leaves a dangling id). */
export function removeLiveSource(set: LiveSceneSet, sourceId: string): LiveSceneSet {
  return {
    sources: set.sources.filter((s) => s.id !== sourceId),
    scenes: set.scenes.map((sc) => ({ ...sc, sources: sc.sources.filter((x) => x !== sourceId) }))
  }
}
