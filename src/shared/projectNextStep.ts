/**
 * Home "Today" next-step summary (UX-home-today-card).
 * Pure: derives at most one real next step from known project state.
 * Never invents work — unknown / empty inputs yield "Up to date".
 */
import { coverage, type CoverageContext } from './montage/background'
import { sceneFrames } from './montage/resolve'
import type { Arrangement, Scene } from './montage/model'
import type { Comp, MusicTake, TakeLane } from './music/comping'
import type { MediaItem, PanelConfig, Project, RenderSettings } from './types'

export type NextStepKind = 'comp' | 'coverage' | 'export' | 'suggestion' | 'missing-media' | 'up-to-date'

/** Where to land after opening the project (best-effort; open alone is enough). */
export interface NextStepFocus {
  kind: Exclude<NextStepKind, 'up-to-date'>
  trackId?: string
  trackName?: string
  sceneId?: string
  jobId?: string
}

export interface ProjectNextStep {
  /** Short label shown on the right of the Today row (never invents prose beyond the fixed templates). */
  label: string
  kind: NextStepKind
  focus?: NextStepFocus
}

/** Loose music slice used for comp detection (validated field-by-field). */
export interface NextStepMusic {
  tracks?: readonly { id: string; name?: string }[]
  takes?: readonly MusicTake[]
  takeLanes?: readonly TakeLane[]
  comps?: readonly Comp[]
}

export interface ProjectNextStepInput {
  /** Display name for the project (informational; not embedded in `label`). */
  name?: string
  music?: NextStepMusic | null
  arrangement?: Arrangement | null
  media?: readonly MediaItem[] | null
  audio?: readonly { id: string; missing?: boolean }[] | null
  layerMedia?: readonly MediaItem[] | null
  panels?: readonly PanelConfig[] | null
  render?: RenderSettings | null
  /** Unfinished export/render jobs tied to this project (real job store rows only). */
  unfinishedExports?: readonly { id?: string; title?: string; status: string }[] | null
  /** Count of pending assistant change suggestions for this project (0 / absent = none). */
  pendingSuggestions?: number | null
}

const UP_TO_DATE: ProjectNextStep = { label: 'Up to date', kind: 'up-to-date' }

const UNFINISHED_EXPORT = new Set(['queued', 'running', 'paused', 'interrupted', 'waiting'])

/** Complement of sorted half-open ranges inside [0, total). */
export function uncoveredRanges(covered: readonly [number, number][], total: number): [number, number][] {
  if (total <= 0) return []
  const gaps: [number, number][] = []
  let cursor = 0
  for (const [a, b] of covered) {
    const from = Math.max(0, Math.min(total, a))
    const to = Math.max(0, Math.min(total, b))
    if (to <= from) continue
    if (from > cursor) gaps.push([cursor, from])
    cursor = Math.max(cursor, to)
  }
  if (cursor < total) gaps.push([cursor, total])
  return gaps
}

/** Lanes that have takes but no painted comp regions on their track. */
export function unfinishedCompLanes(music: NextStepMusic): { trackId: string; trackName: string }[] {
  const takes = music.takes ?? []
  const lanes = music.takeLanes ?? []
  const comps = music.comps ?? []
  const tracks = music.tracks ?? []
  const takeById = new Set(takes.map((t) => t.id))
  const out: { trackId: string; trackName: string }[] = []
  const seen = new Set<string>()
  for (const lane of lanes) {
    if (!lane?.trackId || seen.has(lane.trackId)) continue
    const liveTakes = (lane.takeIds ?? []).filter((id) => takeById.has(id))
    if (!liveTakes.length) continue
    const comp = comps.find((c) => c.trackId === lane.trackId)
    if (comp && Array.isArray(comp.regions) && comp.regions.length > 0) continue
    seen.add(lane.trackId)
    const track = tracks.find((t) => t.id === lane.trackId)
    const trackName = (typeof track?.name === 'string' && track.name.trim()) || 'track'
    out.push({ trackId: lane.trackId, trackName })
  }
  return out
}

function coverageGapCount(
  arrangement: Arrangement,
  media: readonly MediaItem[],
  panels: readonly PanelConfig[],
  render: RenderSettings
): number {
  const fps = render.fps
  if (!Number.isFinite(fps) || fps <= 0) return 0
  const ctx: CoverageContext = {
    render: {
      resolution: render.resolution,
      gutter: render.gutter,
      fitMode: render.fitMode,
      letterbox: render.letterbox,
      fps
    },
    panels: [...panels],
    media: new Map(media.map((m) => [m.id, m])),
    showThrough: true
  }
  let gaps = 0
  for (const scene of arrangement.scenes as Scene[]) {
    const { f0, f1 } = sceneFrames(scene, fps)
    const total = f1 - f0
    if (total <= 0) continue
    const covered = coverage(scene, ctx)
    gaps += uncoveredRanges(covered, total).length
  }
  return gaps
}

function missingCount(input: ProjectNextStepInput): number {
  let n = 0
  for (const m of input.media ?? []) if (m?.missing) n++
  for (const m of input.layerMedia ?? []) if (m?.missing) n++
  for (const a of input.audio ?? []) if (a?.missing) n++
  return n
}

/**
 * Priority (first real signal wins): missing media → unfinished comp → coverage gaps →
 * unfinished export → pending suggestions → Up to date.
 */
export function projectNextStep(input: ProjectNextStepInput): ProjectNextStep {
  const missing = missingCount(input)
  if (missing > 0) {
    return {
      label: missing === 1 ? '1 missing media' : `${missing} missing media`,
      kind: 'missing-media',
      focus: { kind: 'missing-media' }
    }
  }

  if (input.music) {
    const unfinished = unfinishedCompLanes(input.music)
    if (unfinished.length) {
      const first = unfinished[0]
      return {
        label: `finish ${first.trackName} comp`,
        kind: 'comp',
        focus: { kind: 'comp', trackId: first.trackId, trackName: first.trackName }
      }
    }
  }

  if (input.arrangement && input.render && input.panels && input.media) {
    const gaps = coverageGapCount(input.arrangement, input.media, input.panels, input.render)
    if (gaps > 0) {
      return {
        label: gaps === 1 ? '1 gap in coverage' : `${gaps} gaps in coverage`,
        kind: 'coverage',
        focus: { kind: 'coverage' }
      }
    }
  }

  const exports = (input.unfinishedExports ?? []).filter((j) => j && UNFINISHED_EXPORT.has(j.status))
  if (exports.length) {
    const job = exports[0]
    return {
      label: exports.length === 1 ? 'export unfinished' : `${exports.length} exports unfinished`,
      kind: 'export',
      focus: { kind: 'export', jobId: typeof job.id === 'string' ? job.id : undefined }
    }
  }

  const pending = typeof input.pendingSuggestions === 'number' && Number.isFinite(input.pendingSuggestions) ? Math.max(0, Math.floor(input.pendingSuggestions)) : 0
  if (pending > 0) {
    return {
      label: pending === 1 ? '1 pending suggestion' : `${pending} pending suggestions`,
      kind: 'suggestion',
      focus: { kind: 'suggestion' }
    }
  }

  return UP_TO_DATE
}

/** Build an input snapshot from a Project (plus optional job / suggestion extras). */
export function nextStepInputFromProject(
  project: Pick<Project, 'media' | 'audio' | 'arrangement' | 'panels' | 'render' | 'layerMedia' | 'music'>,
  extras: {
    name?: string
    unfinishedExports?: ProjectNextStepInput['unfinishedExports']
    pendingSuggestions?: number
  } = {}
): ProjectNextStepInput {
  const musicRaw = project.music
  let music: NextStepMusic | undefined
  if (musicRaw && typeof musicRaw === 'object') {
    const m = musicRaw as Record<string, unknown>
    const tracks = Array.isArray(m.tracks)
      ? m.tracks
          .filter((t): t is { id: string; name?: string } => !!t && typeof t === 'object' && typeof (t as { id?: unknown }).id === 'string')
          .map((t) => ({ id: t.id, name: typeof t.name === 'string' ? t.name : undefined }))
      : undefined
    music = {
      tracks,
      takes: Array.isArray(m.takes) ? (m.takes as MusicTake[]) : undefined,
      takeLanes: Array.isArray(m.takeLanes) ? (m.takeLanes as TakeLane[]) : undefined,
      comps: Array.isArray(m.comps) ? (m.comps as Comp[]) : undefined
    }
  }
  return {
    name: extras.name,
    music,
    arrangement: project.arrangement,
    media: project.media,
    audio: project.audio,
    layerMedia: project.layerMedia,
    panels: project.panels,
    render: project.render,
    unfinishedExports: extras.unfinishedExports,
    pendingSuggestions: extras.pendingSuggestions
  }
}

/** Row label for the Today card: "Name — step" is split in the UI; this is the right-hand step only. */
export const UP_TO_DATE_LABEL = UP_TO_DATE.label
