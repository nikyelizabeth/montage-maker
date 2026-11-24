import { newSeed, normalizePanels } from '../project'
import {
  DEFAULT_RENDER_SETTINGS,
  LEGACY_LAYOUTS,
  MAX_PANELS,
  type LegacyProject,
  type LegacySession,
  type MediaItem,
  type FilterName,
  type Project,
  type RenderSettings,
  type SessionData
} from '../types'
import { deriveKinds, musicSection } from '../projectKind'
import { fpsToRational } from '../music/timebase'
import { musicUsesProjectNotes, PROJECT_NOTES_FEATURE } from '../music/projectNotes'
import { normalizeBackgrounds } from './background'
import { filterScope, projectEffects, ruleHash, scopeKey, setScope, transitionScope } from './effects'
import { generateArrangement } from './generate'
import { clampPanels, gridForCount, panelCount } from './layouts'
import { MAIN_SEQUENCE_ID, type Arrangement, type ClipInstance, type Scene, type Sequence } from './model'
import { normalizeOpacities } from './panelOpacity'
import { normalizeStacking } from './panelLook'
import { normalizeEdges } from './panelEdges'
import { normalizePanelBgs } from './panelBackground'
import { normalizeKeyframes } from './keyframeHolders'
import { arrangementUsesClipLoudness, CLIP_LOUDNESS_FEATURE } from './clipLoudness'
import { arrangementUsesAdjustmentLayers, ADJUSTMENT_LAYER_FEATURE } from './adjustmentLayers'
import { arrangementUsesLumaKey, LUMA_KEY_FEATURE } from './keyOps'
import { arrangementUsesVectorMasks, VECTOR_MASK_FEATURE } from './maskOps'
import { cleanMarkers } from './markers'
import { cleanSfxLinks } from '../music/sfxSpotting'
import { arrangementUsesAspectReframe, ASPECT_REFRAME_FEATURE } from './aspectReframe'
import { arrangementUsesCredits, CREDITS_FEATURE } from './credits'
import { arrangementUsesGenerators, GENERATORS_FEATURE } from './generators'
import { cleanLyricEvents, LYRICS_FEATURE, LYRIC_WORDS_FEATURE, projectUsesLyricWords } from './lyrics'
import { cleanNotes } from './notes'
import { clampConformSpeed, clampSpeed, cleanRamp, SPEED_RAMP_FEATURE } from './speed'
import { cleanSubclips, projectUsesSubclips, SUBCLIP_FEATURE } from './subclip'
import { readMarks } from './sourceMarks'
import { hasJL, JL_FEATURE } from './jl'
import { arrangementUsesTrackState, TRACK_STATE_FEATURE } from './trackState'
import { cleanGameAudioProject, GAME_METADATA_FEATURE, projectUsesGameMetadata } from '../gameMetadata'
import { arrangementUsesMulticam, cleanMulticam, MULTICAM_FEATURE } from '../oplayer/multicam'
import { DOCUMENTS_FEATURE, documentsFeatureUsed, type ProjectDocumentsBlock } from '../documents/projectDocuments'
import { arrangementUsesThreeD, COMPOSITING_3D_FEATURE } from '../scene3d/project'
import { cleanVariations, usesVariations, VARIATIONS_FEATURE } from '../variations/model'
import { BRANCHES_FEATURE, cleanBranches, usesBranches } from '../branches/model'

export const PROJECT_VERSION = 4

/**
 * Features a project file may list in `requires` that this build understands. Version 4 grows by
 * optional fields that older builds ignore safely; a feature goes here only when a file that uses
 * it must not be saved over by a build that doesn't know it.
 */
export const KNOWN_FEATURES: readonly string[] = [
  'notes',
  'markers',
  'sfx-spotting',
  LYRICS_FEATURE,
  LYRIC_WORDS_FEATURE,
  'keyframes',
  'speed',
  SPEED_RAMP_FEATURE,
  'alternates',
  'sequences',
  GAME_METADATA_FEATURE,
  'core-edit-lane-lock',
  'core-edit-disable',
  'core-edit-source-marks',
  SUBCLIP_FEATURE,
  JL_FEATURE,
  TRACK_STATE_FEATURE,
  'surround-master',
  'immersive-objects',
  ASPECT_REFRAME_FEATURE,
  'visual-modulation',
  'crossfade-shape',
  GENERATORS_FEATURE,
  CREDITS_FEATURE,
  CLIP_LOUDNESS_FEATURE,
  LUMA_KEY_FEATURE,
  VECTOR_MASK_FEATURE,
  ADJUSTMENT_LAYER_FEATURE,
  'documents-workspace',
  MULTICAM_FEATURE,
  VARIATIONS_FEATURE,
  BRANCHES_FEATURE,
  COMPOSITING_3D_FEATURE,
  PROJECT_NOTES_FEATURE
]

/**
 * The features a project actually uses (stamped into `requires` on every save). A 1.6.2 build doesn't know these, so it
 * opens such a file but refuses to save over it, instead of silently dropping the notes, markers, keyframes or speeds.
 * A project that uses none of them has no `requires` and stays freely editable by older builds.
 */
export function deriveRequires(p: {
  notes?: string
  arrangement: Arrangement
  sequences?: unknown[]
  gameAudio?: unknown
  documents?: ProjectDocumentsBlock
  media?: Array<{ game?: unknown; marks?: unknown; subclips?: unknown; naturalDuration?: number | null }>
  audio?: Array<{ game?: unknown }>
  music?: unknown
  variations?: unknown
  branches?: unknown
}): string[] {
  const a = p.arrangement
  const out: string[] = []
  if (p.notes) out.push('notes')
  if (usesBranches(cleanBranches(p.branches))) out.push(BRANCHES_FEATURE)
  if (usesVariations(cleanVariations(p.variations))) out.push(VARIATIONS_FEATURE)
  if (documentsFeatureUsed(p.documents)) out.push(DOCUMENTS_FEATURE)
  if (a.markers?.length) out.push('markers')
  if (a.sfxLinks?.length) out.push('sfx-spotting')
  if (a.lyrics?.length) out.push(LYRICS_FEATURE)
  if (projectUsesLyricWords(a.lyrics)) out.push(LYRIC_WORDS_FEATURE)
  const hasKf = (h: { kf?: object }): boolean => !!h.kf && Object.keys(h.kf).length > 0
  const clips = a.scenes.flatMap((s) => s.panels.flatMap((pn) => pn.clips))
  if (a.scenes.some((s) => s.panels.some(hasKf)) || clips.some(hasKf) || [a.layers, a.texts, a.music].some((l) => l?.some(hasKf))) out.push('keyframes')
  if (clips.some((c) => (c.speed !== undefined && c.speed !== 1) || c.reverse || c.freeze || c.boomerang || c.muteAudio)) out.push('speed')
  if (clips.some((c) => c.alts?.length) || a.music?.some((m) => m.alts?.length)) out.push('alternates')
  if (p.sequences?.length) out.push('sequences')
  if (projectUsesGameMetadata(p)) out.push(GAME_METADATA_FEATURE)
  const usesLaneLock = (arr: Arrangement): boolean =>
    !!(arr.musicLocked || arr.musicSyncLock || arr.scenes.some((s) => s.panels.some((pn) => pn.locked === true || pn.syncLock === true)))
  const usesDisable = (arr: Arrangement): boolean =>
    arr.scenes.some((s) => s.panels.some((pn) => pn.clips.some((c) => c.disabled === true)))
  const usesRamp = (arr: Arrangement): boolean => arr.scenes.some((s) => s.panels.some((pn) => pn.clips.some((c) => !c.freeze && !!cleanRamp(c.ramp))))
  const usesJL = (arr: Arrangement): boolean => arr.scenes.some((s) => s.panels.some((pn) => pn.clips.some((c) => hasJL(c))))
  // Per-arrangement features, in stamp order; the main arrangement first, then each sequence's (adds only what is missing).
  const arrangementFeatures: Array<[string, (arr: Arrangement) => boolean]> = [
    ['core-edit-lane-lock', usesLaneLock],
    [TRACK_STATE_FEATURE, arrangementUsesTrackState],
    ['core-edit-disable', usesDisable],
    [JL_FEATURE, usesJL],
    [SPEED_RAMP_FEATURE, usesRamp],
    [ASPECT_REFRAME_FEATURE, arrangementUsesAspectReframe],
    [GENERATORS_FEATURE, arrangementUsesGenerators],
    [CREDITS_FEATURE, arrangementUsesCredits],
    [CLIP_LOUDNESS_FEATURE, arrangementUsesClipLoudness],
    [LUMA_KEY_FEATURE, arrangementUsesLumaKey],
    [VECTOR_MASK_FEATURE, arrangementUsesVectorMasks],
    [ADJUSTMENT_LAYER_FEATURE, arrangementUsesAdjustmentLayers],
    [MULTICAM_FEATURE, arrangementUsesMulticam],
    [COMPOSITING_3D_FEATURE, arrangementUsesThreeD]
  ]
  const stampArrangement = (arr: Arrangement): void => {
    for (const [feature, uses] of arrangementFeatures) if (uses(arr) && !out.includes(feature)) out.push(feature)
  }
  stampArrangement(a)
  if (Array.isArray(p.sequences)) {
    for (const seq of p.sequences) {
      const sa = (seq as { arrangement?: Arrangement } | null)?.arrangement
      if (sa) stampArrangement(sa)
    }
  }
  if (p.media?.some((m) => readMarks(m.marks, m.naturalDuration ?? null))) out.push('core-edit-source-marks')
  if (projectUsesSubclips(p.media)) out.push(SUBCLIP_FEATURE)
  // R12b: an older build would play (and save) a surround-master project as stereo.
  if ((p.music as { master?: { format?: unknown } } | null | undefined)?.master?.format !== undefined) out.push('surround-master')
  // IMM-objects: an older build would drop the objects when it resaves (and play the bus without them).
  const oa = (p.music as { objectAudio?: { objects?: unknown; beds?: unknown } } | null | undefined)?.objectAudio
  if (oa && ((Array.isArray(oa.objects) && oa.objects.length > 0) || (Array.isArray(oa.beds) && oa.beds.length > 0))) out.push('immersive-objects')
  // FIX-REVIEW-1.6.16 L11: an older build would render the picture unmodulated / the Fit crossfade linear, and save that.
  const vm = (p.music as { visualModulation?: unknown } | null | undefined)?.visualModulation
  if (Array.isArray(vm) && vm.length) out.push(VISUAL_MODULATION_FEATURE)
  const equalPower = (arr: Arrangement | undefined): boolean => !!arr?.music?.some((m) => m.crossfadeShape === 'equalPower')
  if (equalPower(a) || (Array.isArray(p.sequences) && p.sequences.some((seq) => equalPower((seq as { arrangement?: Arrangement } | null)?.arrangement)))) {
    out.push(CROSSFADE_SHAPE_FEATURE)
  }
  // NOTES-contract: an older build would drop track notes v2 / timeline notes on save.
  if (musicUsesProjectNotes(p.music)) out.push(PROJECT_NOTES_FEATURE)
  return out
}

/** `requires` stamp: the Music Video's music-driven picture modulation (`music.visualModulation`). */
export const VISUAL_MODULATION_FEATURE = 'visual-modulation'
/** `requires` stamp: equal-power crossfades between music pieces (`MusicClip.crossfadeShape`, Fit to length). */
export const CROSSFADE_SHAPE_FEATURE = 'crossfade-shape'

/** The project with `requires` recomputed (what a save writes); any older list is replaced, files needing unknown features are never saved over. */
export function withRequires<T extends {
  notes?: string
  arrangement: Arrangement
  requires?: string[]
  gameAudio?: unknown
  documents?: ProjectDocumentsBlock
  media?: Array<{ game?: unknown; marks?: unknown; subclips?: unknown; naturalDuration?: number | null }>
  audio?: Array<{ game?: unknown }>
  music?: unknown
  variations?: unknown
  branches?: unknown
}>(p: T): T {
  const { requires: _old, ...rest } = p
  const r = deriveRequires(p)
  return (r.length ? { ...rest, requires: r } : rest) as T
}

/**
 * Why this build must not save over a file (null when it may): the file was written by a newer
 * version, or needs a feature this build doesn't know. Such files open, but saving needs a new name.
 */
export function newerFileReason(raw: unknown): string | null {
  const x = raw as { version?: unknown; requires?: unknown } | null
  if (!x || typeof x !== 'object') return null
  if (typeof x.version === 'number' && x.version > PROJECT_VERSION) return 'It was made by a newer version of Montage Maker.'
  const unknown = Array.isArray(x.requires) ? x.requires.filter((f) => typeof f === 'string' && !KNOWN_FEATURES.includes(f)) : []
  return unknown.length ? `It uses features this version doesn't have (${unknown.join(', ')}).` : null
}

/** Files written by an older version (they get backed up before being overwritten). */
export function isLegacyProject(raw: unknown): boolean {
  const v = (raw as { version?: unknown } | null)?.version
  return typeof v !== 'number' || v < PROJECT_VERSION
}

function validArrangement(a: unknown): a is Arrangement {
  const x = a as Arrangement | null
  return (
    !!x &&
    Array.isArray(x.scenes) &&
    x.scenes.length > 0 &&
    x.scenes.every((s) => !!s && Array.isArray(s.panels) && s.panels.every((p) => !!p && Array.isArray(p.clips))) &&
    typeof x.duration === 'number'
  )
}

/**
 * Accepts version 1, 2 or 3 project data. Older versions get an arrangement generated from their
 * seed, which is exactly what they previewed and rendered. A stored arrangement is kept as is.
 */
/** Repairs render settings from a file: a panel count that matches the layout, known framing values. */
export function normalizeRender(raw: Partial<RenderSettings> | undefined): RenderSettings {
  const render: RenderSettings = { ...DEFAULT_RENDER_SETTINGS, ...(raw ?? {}) }
  const t = render.template
  const validTemplate =
    !!t &&
    ((t.kind === 'grid' && t.cols >= 1 && t.rows >= 1 && t.cols * t.rows <= MAX_PANELS) ||
      (t.kind === 'custom' && Array.isArray(t.rects) && t.rects.length >= 1 && t.rects.length <= MAX_PANELS) ||
      (t.kind === 'auto-grid' && LEGACY_LAYOUTS.includes(t.count)))
  if (!validTemplate) delete render.template
  if (render.template) render.layout = panelCount(render.template)
  else {
    render.layout = clampPanels(Number(render.layout))
    if (!LEGACY_LAYOUTS.includes(render.layout)) {
      render.template = gridForCount(render.layout)
      render.layout = panelCount(render.template)
    }
  }
  if (!['contain', 'cover', 'adaptive'].includes(render.fitMode)) render.fitMode = 'contain'
  // `fps` stays authoritative (older builds read it); the rational is always re-derived so it can't go stale.
  const rational = fpsToRational(render.fps)
  if (rational) render.fpsRational = rational
  else delete render.fpsRational
  return render
}

/** Clip speeds from a file brought into the supported range (an out-of-range value is clamped; junk, or a value that clamps to 1, is dropped). Conform speeds below SPEED_MIN are kept when `conform` is set. */
export function normalizeSpeeds(a: Arrangement): Arrangement {
  const effective = (c: ClipInstance, raw: unknown): number => {
    if (typeof raw !== 'number') return 1
    return c.conform ? clampConformSpeed(raw) : clampSpeed(raw)
  }
  const badSpeed = (c: ClipInstance): boolean => c.speed !== undefined && effective(c, c.speed) !== c.speed
  // SF-1: a stored ramp that is not valid (junk keys, unsorted, out of range, flat) is normalised or dropped.
  const badRamp = (c: ClipInstance): boolean => c.ramp !== undefined && JSON.stringify(cleanRamp(c.ramp)) !== JSON.stringify(c.ramp)
  const bad = (c: ClipInstance): boolean => badSpeed(c) || badRamp(c)
  if (!a.scenes.some((s) => s.panels.some((p) => p.clips.some(bad)))) return a
  const fix = (c0: ClipInstance): ClipInstance => {
    if (!bad(c0)) return c0
    let c = c0
    if (badRamp(c)) {
      const { ramp: rawRamp, ...noRamp } = c
      const cleaned = cleanRamp(rawRamp)
      c = cleaned ? { ...noRamp, ramp: cleaned } : noRamp
    }
    if (!badSpeed(c)) return c
    const { speed: raw, ...rest } = c
    const v = effective(c, raw)
    if (v === 1) {
      const { conform: _c, ...plain } = rest
      return plain
    }
    return c.conform ? { ...rest, speed: v, conform: true } : { ...rest, speed: v }
  }
  return { ...a, scenes: a.scenes.map((s) => ({ ...s, panels: s.panels.map((p) => ({ ...p, clips: p.clips.map(fix) })) })) }
}

/**
 * Extra sequences from a file (4846): entries with a string id and an object body are kept whole (unknown fields
 * included, never rewritten, so an entry this build cannot fully read is not lost); duplicates of an id or of the
 * primary id are dropped; junk that is not an object is dropped. Absent/empty: undefined.
 */
export function cleanSequences(raw: unknown): Sequence[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const seen = new Set<string>([MAIN_SEQUENCE_ID])
  const out: Sequence[] = []
  for (const e of raw) {
    if (!e || typeof e !== 'object' || Array.isArray(e)) continue
    const s = e as Sequence
    if (typeof s.id !== 'string' || !s.id || seen.has(s.id)) continue
    seen.add(s.id)
    out.push({ ...s, name: typeof s.name === 'string' && s.name.trim() ? s.name : s.id })
  }
  return out.length ? out : undefined
}

export function normalizeProject(raw: (Omit<Partial<Project>, 'version'> | LegacyProject) & { version?: number }): Project {
  const render = normalizeRender(raw.render)
  const media: MediaItem[] = (raw.media ?? []).map((m) => {
    const base = { ...m, panels: m.panels ?? [] }
    const dur = base.naturalDuration ?? null
    const marks = readMarks(base.marks, dur)
    const subclips = cleanSubclips(base.subclips, dur)
    const { marks: _m, subclips: _s, ...rest } = base
    void _m
    void _s
    return { ...rest, ...(marks ? { marks } : {}), ...(subclips ? { subclips } : {}) }
  })
  const base = {
    media,
    audio: raw.audio ?? [],
    render,
    panels: normalizePanels(raw.panels, Math.max(render.layout, render.autoLayout?.enabled ? clampPanels(render.autoLayout.maxPanels) : 0)),
    seed: raw.seed ?? newSeed()
  }
  const stored = (raw as Partial<Project>).arrangement
  let arrangement: Arrangement
  // A newer file keeps its arrangement as far as this version can read it (saving over it is refused, see `newerFileReason`).
  if ((raw.version ?? 0) >= PROJECT_VERSION && validArrangement(stored)) arrangement = stored
  else if (raw.version === 3 && validArrangement(stored)) arrangement = upgradeEffects(stored, render)
  else arrangement = generateArrangement(base)
  const fixed = normalizeBackgrounds(render, arrangement)
  arrangement = normalizeSpeeds(normalizeKeyframes(normalizePanelBgs(normalizeEdges(normalizeStacking(normalizeOpacities(fixed.arrangement))))))
  if (arrangement.markers !== undefined) {
    const markers = cleanMarkers(arrangement.markers)
    arrangement = { ...arrangement }
    if (markers) arrangement.markers = markers
    else delete arrangement.markers
  }
  if (arrangement.sfxLinks !== undefined) {
    const links = cleanSfxLinks(arrangement.sfxLinks)
    arrangement = { ...arrangement }
    if (links.length) arrangement.sfxLinks = links
    else delete arrangement.sfxLinks
  }
  if (arrangement.lyrics !== undefined) {
    const lyrics = cleanLyricEvents(arrangement.lyrics)
    arrangement = { ...arrangement }
    if (lyrics) arrangement.lyrics = lyrics
    else delete arrangement.lyrics
  }
  if ('multicam' in arrangement) {
    const multicam = cleanMulticam(arrangement.multicam)
    arrangement = { ...arrangement }
    if (multicam) arrangement.multicam = multicam
    else delete arrangement.multicam
  }
  const layerMedia = (raw as Partial<Project>).layerMedia
  const fonts = (raw as Partial<Project>).fonts
  const requires = (raw as Partial<Project>).requires
  // The music section is opaque here: kept byte-for-byte (a deep copy of the parsed JSON), never read or changed.
  const musicRaw = musicSection((raw as Partial<Project>).music)
  const music = musicRaw && Object.keys(musicRaw).length ? (JSON.parse(JSON.stringify(musicRaw)) as Record<string, unknown>) : undefined
  const notes = cleanNotes((raw as Partial<Project>).notes)
  const sequences = cleanSequences((raw as Partial<Project>).sequences)
  const mainSeqName = (raw as Partial<Project>).mainSequenceName
  const gameAudio = cleanGameAudioProject((raw as Partial<Project>).gameAudio)
  // Explicit copy (this function rebuilds a fixed object and would otherwise drop it). Never written into a file that lacks it.
  const variations = cleanVariations((raw as Partial<Project>).variations)
  const branches = cleanBranches((raw as Partial<Project>).branches)
  const kinds = deriveKinds({ ...base, layerMedia: Array.isArray(layerMedia) ? layerMedia : undefined, arrangement, music })
  return {
    version: 4,
    ...base,
    render: fixed.render,
    arrangement,
    ...(sequences ? { sequences } : {}),
    ...(typeof mainSeqName === 'string' && mainSeqName.trim() ? { mainSequenceName: mainSeqName } : {}),
    ...(Array.isArray(requires) && requires.length ? { requires: requires.filter((f) => typeof f === 'string') } : {}),
    ...(kinds ? { kinds } : {}),
    ...(music ? { music } : {}),
    ...(Array.isArray(layerMedia) && layerMedia.length ? { layerMedia } : {}),
    ...(Array.isArray(fonts) && fonts.length ? { fonts: fonts.filter((f) => f && typeof f.family === 'string' && typeof f.path === 'string') } : {}),
    ...(notes ? { notes } : {}),
    ...(gameAudio ? { gameAudio } : {}),
    ...(variations ? { variations } : {}),
    ...(branches ? { branches } : {})
  }
}

/**
 * Version 3 stored each clip's filter and transition, and each scene's transition, on the item.
 * Version 4 keeps them as effect settings: the project's filter setting becomes its filter rule
 * (with the alternating filters' picks saved, so nothing changes), and anything a clip or scene
 * had of its own becomes its override. Mutates `render` (adds `effects`); returns the arrangement.
 */
export function upgradeEffects(a: Arrangement, render: RenderSettings): Arrangement {
  const { background: _bg, ...fx } = projectEffects(render)
  render.effects = { ...(render.effects ?? {}), ...fx }
  const rule = fx.filter.mode === 'override' ? fx.filter.value : undefined
  const cycle = rule?.pick === 'cycle' ? rule : undefined
  const picks: Record<string, number> = {}
  const projectFilter = (rule?.options[0]?.[0]?.name ?? 'none') as FilterName
  const scenes = a.scenes.map((scene): Scene => {
    const { transition: st, ...restScene } = scene
    const sceneOut: Scene = { ...restScene }
    if (st) setScope(sceneOut, 'sceneTransition', transitionScope(st))
    sceneOut.panels = scene.panels.map((panel) => ({
      ...panel,
      clips: panel.clips.map((clip): ClipInstance => {
        const { transition: ct, ...rest } = clip
        const out: ClipInstance = { ...rest, filter: 'none' }
        if (ct) setScope(out, 'transition', transitionScope(ct))
        if (!clip.sourceId) return out
        const baked = clip.filter ?? 'none'
        if (cycle) {
          const i = cycle.options.findIndex((o) => o[0]?.name === baked)
          if (i >= 0) {
            picks[clip.id] = i
            return out
          }
        } else if (baked === projectFilter) return out
        setScope(out, 'filter', filterScope(baked))
        return out
      })
    }))
    return sceneOut
  })
  const next: Arrangement = { ...a, scenes }
  if (cycle && Object.keys(picks).length) next.fx = { picks: { [scopeKey('filter', 'project')]: { rule: ruleHash(cycle), at: picks } } }
  return next
}

/** Turns an autosaved session from any version into the current shape. */
export function normalizeSession(raw: unknown, defaults: RenderSettings): SessionData | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as Partial<SessionData> & Partial<LegacySession>
  if (s.version === 3 && s.project) {
    const savedAt = typeof s.savedAt === 'number' ? { savedAt: s.savedAt } : {}
    return { version: 3, project: normalizeProject(s.project), filePath: s.filePath ?? null, dirty: !!s.dirty, ...savedAt }
  }
  if (!Array.isArray(s.media)) return null
  const project = normalizeProject({ version: 2, media: s.media, audio: s.audio, panels: s.panels, seed: s.seed, render: defaults })
  return { version: 3, project, filePath: null, dirty: false }
}
