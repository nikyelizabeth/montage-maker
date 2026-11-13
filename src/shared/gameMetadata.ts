/**
 * Optional game-audio metadata + export-profile registry hooks (ARCH-game-metadata-hooks).
 * Pure: no I/O, no Electron, no UI. Reserves fields for the later Game Audio toolset
 * (docs/spec/game-metadata.md, planning/roadmap/ADDENDUM-GAME-AUDIO-2026-11-11.md) so the
 * project/library format needs no retrofit. Absent unless used; unknown keys inside objects
 * are kept for forward compatibility.
 */
import { isFiniteNum, isInt, isObj } from './music/check'

export const GAME_METADATA_VERSION = 1

/** Feature id stamped into `requires` when any game metadata is present (migrate.KNOWN_FEATURES). */
export const GAME_METADATA_FEATURE = 'game-metadata' as const

export const GAME_METADATA_CAPS = {
  idLength: 256,
  categoryLength: 128,
  tagLength: 64,
  tags: 32,
  /** Loop end − start upper bound (seconds or samples, depending on unit). */
  loopSpan: 2 ** 40
} as const

export const GAME_LOOP_MODES = ['none', 'forward', 'pingpong', 'seamless'] as const
export type GameLoopMode = (typeof GAME_LOOP_MODES)[number]

export const GAME_LOOP_UNITS = ['samples', 'seconds'] as const
export type GameLoopUnit = (typeof GAME_LOOP_UNITS)[number]

/** Loop region on a source or clip. Units are explicit so music (samples) and library/video (seconds) share one shape. */
export interface GameLoopPoints {
  start: number
  end: number
  unit: GameLoopUnit
  mode: GameLoopMode
  [unknown: string]: unknown
}

/**
 * Optional per asset / clip / sound metadata. Every field is optional; older builds ignore the
 * whole object. Unknown keys are kept so later toolset slices can extend without a format bump.
 */
export interface GameMetadata {
  /** External / engine asset id (folder naming, event name, bank entry). */
  assetId?: string
  category?: string
  variationGroup?: string
  loop?: GameLoopPoints
  /** Adaptive music state this item belongs to. */
  musicStateId?: string
  /** Adaptive music transition definition this item triggers or completes. */
  transitionId?: string
  dialogueLineId?: string
  characterId?: string
  /** Target engines / presets (e.g. unity, unreal, godot). */
  engineTags?: string[]
  [unknown: string]: unknown
}

/**
 * Optional project-level game-audio block. Carries the selected export-profile id and defaults;
 * engine presets register in `gameExportProfileRegistry` and plug exporters later.
 */
export interface GameAudioProject {
  version: number
  /** Id of a registered `GameExportProfile` (absent = none selected). */
  exportProfileId?: string
  /** Default engine tags for newly tagged assets (toolset later). */
  defaultEngineTags?: string[]
  [unknown: string]: unknown
}

/**
 * Export-profile descriptor. Built-ins are empty until G1/G2; engines register presets here.
 * `settings` is opaque to this module (folder layout, sample rate, naming, loop-metadata wiring).
 */
export interface GameExportProfile {
  id: string
  label: string
  /** Engine family this preset targets (unity / unreal / godot / generic / …). */
  engine: string
  version: number
  settings?: Record<string, unknown>
}

const isId = (v: unknown, max: number = GAME_METADATA_CAPS.idLength): v is string =>
  typeof v === 'string' && v.length >= 1 && v.length <= max && !/[\u0000-\u001f]/.test(v)

const isTagList = (v: unknown): v is string[] => {
  if (!Array.isArray(v) || v.length > GAME_METADATA_CAPS.tags) return false
  const seen = new Set<string>()
  for (const t of v) {
    if (typeof t !== 'string' || t.length < 1 || t.length > GAME_METADATA_CAPS.tagLength || /[\u0000-\u001f]/.test(t) || seen.has(t)) return false
    seen.add(t)
  }
  return true
}

/** Why `raw` is not usable game metadata, or null when absent / valid. Never throws. */
export function gameMetadataProblem(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null
  if (!isObj(raw)) return 'game metadata must be an object'
  const g = raw as Record<string, unknown>
  for (const k of ['assetId', 'category', 'variationGroup', 'musicStateId', 'transitionId', 'dialogueLineId', 'characterId'] as const) {
    if (g[k] === undefined) continue
    const max = k === 'category' || k === 'variationGroup' ? GAME_METADATA_CAPS.categoryLength : GAME_METADATA_CAPS.idLength
    if (!isId(g[k], max)) return `game.${k} is invalid`
  }
  if (g.engineTags !== undefined && !isTagList(g.engineTags)) return 'game.engineTags is invalid'
  if (g.loop !== undefined) {
    if (!isObj(g.loop)) return 'game.loop must be an object'
    const loop = g.loop as Record<string, unknown>
    if (!(GAME_LOOP_UNITS as readonly string[]).includes(loop.unit as string)) return 'game.loop.unit is invalid'
    if (!(GAME_LOOP_MODES as readonly string[]).includes(loop.mode as string)) return 'game.loop.mode is invalid'
    const max = loop.unit === 'seconds' ? GAME_METADATA_CAPS.loopSpan / 48000 : GAME_METADATA_CAPS.loopSpan
    if (!isFiniteNum(loop.start, 0, max) || !isFiniteNum(loop.end, 0, max)) return 'game.loop range is out of bounds'
    if ((loop.end as number) < (loop.start as number)) return 'game.loop.end must be >= start'
    if (loop.unit === 'samples' && (!isInt(loop.start) || !isInt(loop.end))) return 'game.loop samples must be integers'
  }
  return null
}

/** Validated copy of present game metadata, or undefined when absent. Throws with a plain message when invalid. */
export function readGameMetadata(raw: unknown): GameMetadata | undefined {
  if (raw === undefined || raw === null) return undefined
  const problem = gameMetadataProblem(raw)
  if (problem) throw new Error(problem)
  // Keep the object (including unknown keys); callers must not mutate shared store objects.
  return raw as GameMetadata
}

/** Why `raw` is not a usable project game-audio block, or null when absent / valid. */
export function gameAudioProjectProblem(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null
  if (!isObj(raw)) return 'gameAudio must be an object'
  const g = raw as Record<string, unknown>
  if (!isInt(g.version) || g.version < 1 || g.version > 1000) return 'gameAudio.version is invalid'
  if (g.exportProfileId !== undefined && !isId(g.exportProfileId)) return 'gameAudio.exportProfileId is invalid'
  if (g.defaultEngineTags !== undefined && !isTagList(g.defaultEngineTags)) return 'gameAudio.defaultEngineTags is invalid'
  return null
}

/** Validated project block, or undefined when absent. Invalid → undefined (normalize drops junk; never throws). */
export function cleanGameAudioProject(raw: unknown): GameAudioProject | undefined {
  if (raw === undefined || raw === null) return undefined
  if (gameAudioProjectProblem(raw)) return undefined
  return raw as GameAudioProject
}

/** True when any known game-metadata carrier on a project uses the feature (for `requires`). */
export function projectUsesGameMetadata(p: {
  gameAudio?: unknown
  media?: Array<{ game?: unknown }>
  audio?: Array<{ game?: unknown }>
  arrangement?: {
    music?: Array<{ game?: unknown }>
    scenes?: Array<{ panels: Array<{ clips: Array<{ game?: unknown }> }> }>
  }
  music?: unknown
}): boolean {
  if (p.gameAudio != null) return true
  if (p.media?.some((m) => m.game != null)) return true
  if (p.audio?.some((a) => a.game != null)) return true
  const a = p.arrangement
  if (a?.music?.some((m) => m.game != null)) return true
  if (a?.scenes?.some((s) => s.panels.some((pn) => pn.clips.some((c) => c.game != null)))) return true
  if (isObj(p.music)) {
    const tracks = p.music.tracks
    if (Array.isArray(tracks)) {
      for (const t of tracks) {
        if (!isObj(t) || !Array.isArray(t.clips)) continue
        if (t.clips.some((c) => isObj(c) && c.game != null)) return true
      }
    }
    const sources = p.music.sources
    if (Array.isArray(sources) && sources.some((s) => isObj(s) && s.game != null)) return true
  }
  return false
}

// ---- export-profile registry (engines plug in later) -----------------------------------------------------------

const profiles = new Map<string, GameExportProfile>()

export function gameExportProfileProblem(raw: unknown): string | null {
  if (!isObj(raw)) return 'export profile must be an object'
  const p = raw as Record<string, unknown>
  if (!isId(p.id)) return 'export profile id is invalid'
  if (typeof p.label !== 'string' || !p.label.trim() || p.label.length > GAME_METADATA_CAPS.idLength) return 'export profile label is invalid'
  if (!isId(p.engine, GAME_METADATA_CAPS.categoryLength)) return 'export profile engine is invalid'
  if (!isInt(p.version) || p.version < 1 || p.version > 1000) return 'export profile version is invalid'
  if (p.settings !== undefined && !isObj(p.settings)) return 'export profile settings must be an object'
  return null
}

/** Register an engine export preset. Returns an error string, or null on success. Ids are unique. */
export function registerGameExportProfile(profile: GameExportProfile): string | null {
  const problem = gameExportProfileProblem(profile)
  if (problem) return problem
  if (profiles.has(profile.id)) return `export profile ${profile.id} is already registered`
  profiles.set(profile.id, Object.freeze({ ...profile, settings: profile.settings ? Object.freeze({ ...profile.settings }) : undefined }))
  return null
}

export function gameExportProfile(id: string): GameExportProfile | undefined {
  return profiles.get(id)
}

export function listGameExportProfiles(): readonly GameExportProfile[] {
  return [...profiles.values()]
}

/** Test helper: empty the registry between cases. */
export function clearGameExportProfilesForTests(): void {
  profiles.clear()
}
