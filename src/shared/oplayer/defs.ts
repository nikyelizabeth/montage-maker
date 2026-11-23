import type { Draft } from 'immer'
import { clearClipJL, JL_MAX, jlRefusal, setClipJL } from '../montage/jl'
import { duplicateClips, freezeFrameAt, insertClips, locate, moveClips, removeClips, rampRefusal, setClipDuration, setClipFields, setClipRamp, setClipSpeed, setClipsDisabled, settleEdits, speedRefusal, splitClip, trimClipStart, type ClipRef } from '../montage/edit'
import { applyClipNormalize, DEFAULT_CLIP_GATE, setClipGate } from '../montage/clipLoudness'
import { defaultAdjustmentLayer, isAdjustmentLayer, setAdjustmentGrade } from '../montage/adjustmentLayers'
import { cleanKey, setKey, type KeySpec } from '../montage/keyOps'
import { cleanMasks, MASKS_JSON_MAX, setMasks, type VectorMask } from '../montage/maskOps'
import { gradeOf, setClipGrade } from '../colour/clipGrade'
import { cleanGradeSpec, identityGrade, type GradeSpec } from '../colour/gradeSpec'
import { newLayerId } from '../montage/layers'
import { cleanLabStats, matchGradeFromLab } from '../colour/colourMatch'
import { cleanGenerator, GENERATOR_JSON_MAX, insertGeneratorClip, setClipGenerator } from '../montage/generators'
import {
  isMusicLane,
  lockRefusalForPanel,
  lockRefusalForRefs,
  setLaneLocked,
  setLaneSyncLock,
  type LaneTarget
} from '../montage/laneLock'
import { setLaneColor, setLaneHidden } from '../montage/trackState'
import { editFitToFill, editInsert, editOverwrite, editReplace, fitSpeed, inferPoints } from '../montage/pointEdit'
import { rippleRemove } from '../montage/ripple'
import { rippleTrim, rollTrim, slideTrim, slipTrim } from '../montage/trim'
import { cutToBeat, parseSeconds } from '../montage/cutToBeat'
import { CONFORM_SPEED_MIN, SPEED_MAX, SPEED_MIN, type SpeedKey } from '../montage/speed'
import { BLEND_MODES, type BackgroundRule, type BgFit } from '../montage/background'
import { matchPanelAreas, presetAreas, SPLIT_PRESETS, type SplitPreset } from '../montage/bgAreas'
import { addLayerTo, colorLayer, fromList, layerList, MAX_BG_LAYERS, mediaLayer, moveLayerIn, patchLayer, removeLayerFrom, splitLayers } from '../montage/bgLayers'
import { linkedPanels, type EffectScopes } from '../montage/effects'
import { findKfHolder } from '../montage/keyframeHolders'
import { cleanEasing, cleanKeys, EASING_KINDS, KF_ALLOWED, KF_PROP_NAMES, keyIndex, MAX_KEY_TIME, MAX_KEYS, type Easing, type Keyframe, type KeyframeMap, type KfKind, type KfProp, type KfTarget } from '../montage/keyframes'
import { KB_DEFAULT_AMOUNT, KB_MAX_AMOUNT, KB_MODES, kenBurnsKeys, kenBurnsRects, type KbMode } from '../montage/kenBurns'
import {
  cleanPanelMotionDefaults,
  clearPanelMotionKeys,
  layoutMorphKeys,
  mergePanelMotionKeys,
  PANEL_MOTION_DEFAULT_DURATION,
  PANEL_MOTION_DEFAULT_EASING,
  PANEL_MOTION_DEFAULT_STAGGER,
  PANEL_MOTION_PRESETS,
  panelMotionKeys,
  staggerDelay,
  type PanelMotionEasing,
  type PanelMotionPreset
} from '../montage/panelMotion'
import { ATTR_KINDS, pasteAttributes, planPaste, type AttrKind } from '../montage/pasteAttributes'
import '../colour/lookPaste'
import { cleanNotes, NOTES_MAX } from '../montage/notes'
import { placeSfx, pruneSfxLinks, removeSfx, SfxSpottingError, type SfxLink } from '../music/sfxSpotting'
import { cleanMarkerText, markerHex, markerTime, MARKER_DEFAULT_COLOR, MARKER_NAME_MAX, MARKER_NOTE_MAX, MAX_MARKERS, newMarkerId, type Marker } from '../montage/markers'
import { applyLyricOp, lyricTime, type LyricEvent, type LyricWord } from '../montage/lyrics'
import { createSubclip, removeSubclip, renameSubclip, type Subclip } from '../montage/subclip'
import {
  applySceneMarkers,
  applySceneSubclips,
  parseSceneCutTimes,
  sceneApplyModeOk
} from './sceneApply'
import type { Arrangement, BlendMode, Scene, TextScript } from '../montage/model'
import { cleanColor, copyEdges, edgesPatch, MAX_BORDER, MAX_RADIUS, MAX_SHADOW_BLUR, MAX_SHADOW_OFFSET, setEdges } from '../montage/panelEdges'
import { bgPatch, copyPanelBg, setPanelBg } from '../montage/panelBackground'
import { cleanPanelName, setPanelName } from '../montage/panelName'
import { mergeMedia, mergeRefusal } from '../montage/mediaMerge'
import { gutterPx, panelRects, parseResolution } from '../montage/layouts'
import { addScenePanel, sceneAddRefusal } from '../montage/sceneAddPanel'
import { duplicatePanel, duplicateRefusal } from '../montage/panelDuplicate'
import { drawOrder, restackPanel, restackWhy, type Restack } from '../montage/panelLook'
import { addPanel, addRefusal, movePanel, moveRefusal, removePanel, removeRefusal } from '../montage/panelStructure'
import { duplicateScene, insertScene,moveScene, removeScene, setSceneLength, setScenePanels } from '../montage/scenes'
import { SUBTITLE_STYLE, TITLE_STYLE, TEXT_PLACEMENTS, blockIds, newTextId, parseSrt } from '../montage/text'
import type { FilterName, MediaItem, Project, TransitionKind } from '../types'
import type { Args, Effect, OpDef, OpsContext, Risk } from './types'
import { groupClips, groupRefusal, ungroupClip, ungroupRefusal } from './compound'
import { cutToAngle } from './multicamSwitch'
import { projectFps } from './multicamExpand'
import { cleanSequenceName, createSequence, duplicateSequence, MAX_SEQUENCES, removeSequence, removeSequenceRefusal, renameSequence, SEQUENCE_NAME_MAX, sequenceArrangement } from './sequences'

const FILTERS: readonly FilterName[] = [
  'none',
  'contrastSharpen',
  'colorBoost',
  'sepia',
  'invert',
  'vignette',
  'bwContrast',
  'warm',
  'cool',
  'chromatic',
  'grain',
  'softGlow'
]
const TRANSITIONS: readonly TransitionKind[] = ['cut', 'dissolve', 'fade', 'spiral', 'pulseZoom', 'radialWipe', 'breathe', 'tunnel', 'lumaWipe', 'lumaWipeInverse']
const MANY = 20
const MANY_MOVES = 10
const SEC = { t: 'num', min: 0, max: 86_400 } as const
const ID = { t: 'str', max: 120 } as const

/** A relative ("by") argument: the person's "five seconds longer" is resolved here against the project, never by the model. */
const DELTA = (n: number) => ({ t: 'num', min: -n, max: n, optional: true }) as const
const clampTo = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))
/** Exactly one of an absolute and a relative argument must be given. */
const exactlyOne = (a: Args, abs: string, rel: string): string | null => ((a[abs] === undefined) === (a[rel] === undefined) ? `Give either ${abs} or ${rel}, one of them.` : null)
const sec1 = (n: number): string => `${n.toFixed(1)} s`
const db1 = (n: number): string => `${Math.round(n * 10) / 10} dB`
/** Resolves an absolute-or-relative value against the current one, clamped to the range. */
const resolve = (a: Args, abs: string, rel: string, cur: number, lo: number, hi: number): number => clampTo(a[abs] !== undefined ? (a[abs] as number) : cur + (a[rel] as number), lo, hi)

const arr = (d: Draft<Project> | Project): Arrangement => d.arrangement as unknown as Arrangement

/** `clip.ramp` args: the keys ("seconds:speed" strings), null for `clear`, undefined when neither or both are given. */
function rampKeysArg(a: Record<string, unknown>): SpeedKey[] | null | undefined {
  const keys = a.keys as string[] | undefined
  if (a.clear === true) return keys?.length ? undefined : null
  if (!keys?.length) return undefined
  return keys.map((s) => {
    const [t, v] = String(s).split(':')
    return { t: Number(t), speed: Number(v) }
  })
}
const fx = (added: number, removed: number, changed: number, note: string): Effect => ({ added, removed, changed, note })
const refsOf = (a: Args): ClipRef[] => a.refs as ClipRef[]
const sceneOf = (p: Project, id: unknown): Scene | undefined => arr(p).scenes.find((s) => s.id === id)
const ownerLocks = (s: Scene | undefined, verb: 'remove' | 'move' | 'edit'): boolean => !!s?.card?.owner?.lock.includes(verb)
/** Why panel.setEdges can't run (null: it can). */
function edgesRefusal(p: Project, a: Args): string | null {
  const s = sceneOf(p, a.scene)
  if (!s) return 'That scene is not in the project.'
  const panel = s.panels.find((x) => x.id === a.panel)
  if (!panel) return 'That panel is not in this scene.'
  if (ownerLocks(s, 'edit')) return 'This scene is kept fixed by the app.'
  const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
  if (locked) return locked
  for (const k of ['borderColor', 'shadowColor']) if (a[k] !== undefined && !cleanColor(a[k])) return `${k} must be a colour like #ff8800.`
  return null
}

const bigger = (n: number): Risk => (n > MANY ? 'review' : 'safe')

function protectedBlock(ctx: OpsContext, assetId: string): string | null {
  const f = ctx.lib(assetId)
  if (!f) return 'That Library item is not available (it may be in a locked folder).'
  if (f.protected && !ctx.allowProtected) return 'That item is in a protected folder and this action may not use it.'
  return null
}

/** Clips must exist and no scene of theirs may be locked by the app for this verb; lane lock refuses too. */
function clipsCheck(p: Project, refs: ClipRef[], verb: 'remove' | 'move' | 'edit'): string | null {
  const a = arr(p)
  for (const r of refs) {
    const l = locate(a, r)
    if (!l) return 'A clip in this action is no longer there.'
    if (ownerLocks(l.scene, verb)) return 'A clip is in a scene the app keeps fixed.'
  }
  const lane = lockRefusalForRefs(a, refs, (panel) => p.panels[panel.index] ?? null)
  return lane
}

function laneTargetOf(a: Args): LaneTarget | null {
  if (a.lane === 'music') return { lane: 'music' }
  if (typeof a.sceneId === 'string' && typeof a.panelId === 'string') return { sceneId: a.sceneId, panelId: a.panelId }
  return null
}

function laneLockDefs(): OpDef[] {
  const params = {
    sceneId: { t: 'str', max: 120, optional: true },
    panelId: { t: 'str', max: 120, optional: true },
    lane: { t: 'str', max: 16, optional: true }
  } as const
  const resolveTarget = (p: Project, a: Args): string | LaneTarget => {
    const t = laneTargetOf(a)
    if (!t) return 'Name a panel (`sceneId` + `panelId`) or the music lane (`lane: "music"`).'
    if (isMusicLane(t)) return t
    const s = sceneOf(p, t.sceneId)
    const panel = s?.panels.find((x) => x.id === t.panelId)
    if (!s || !panel || panel.mirrorOf !== null) return 'That scene or panel is not there, or the panel only mirrors another.'
    return t
  }
  return [
    {
      name: 'lane.lock',
      destructive: false,
      description: 'Lock or unlock a timeline lane (panel or music). A locked lane refuses inserts, trims, moves and deletes.',
      target: 'project',
      params: { ...params, locked: { t: 'bool' } },
      risk: () => 'safe',
      check: (p, a) => {
        const t = resolveTarget(p, a)
        return typeof t === 'string' ? t : null
      },
      apply: (d, a) => {
        const t = resolveTarget(d, a) as LaneTarget
        const on = a.locked === true
        setLaneLocked(arr(d), t, on)
        return fx(0, 0, 1, on ? 'Locks a lane' : 'Unlocks a lane')
      }
    },
    {
      name: 'lane.syncLock',
      destructive: false,
      description: 'Turn sync lock on or off for a lane. Sync-locked peers shift together on insert and ripple delete.',
      target: 'project',
      params: { ...params, syncLock: { t: 'bool' } },
      risk: () => 'safe',
      check: (p, a) => {
        const t = resolveTarget(p, a)
        return typeof t === 'string' ? t : null
      },
      apply: (d, a) => {
        const t = resolveTarget(d, a) as LaneTarget
        const on = a.syncLock === true
        setLaneSyncLock(arr(d), t, on)
        return fx(0, 0, 1, on ? 'Turns sync lock on' : 'Turns sync lock off')
      }
    },
    {
      name: 'lane.hide',
      destructive: false,
      description:
        'Hide or show a timeline lane in Preview and export (panel picture omitted, or music silenced). Content stays in the project. Distinct from view-only hidden rows.',
      target: 'project',
      params: { ...params, hidden: { t: 'bool' } },
      risk: () => 'safe',
      check: (p, a) => {
        const t = resolveTarget(p, a)
        return typeof t === 'string' ? t : null
      },
      apply: (d, a) => {
        const t = resolveTarget(d, a) as LaneTarget
        const on = a.hidden === true
        setLaneHidden(arr(d), t, on)
        return fx(0, 0, 1, on ? 'Hides a lane' : 'Shows a lane')
      }
    },
    {
      name: 'lane.color',
      destructive: false,
      description: 'Set or clear the named colour of a timeline lane header (`color` #rrggbb, or empty to clear). Display only; does not change the picture.',
      target: 'project',
      params: { ...params, color: { t: 'str', max: 7 } },
      risk: () => 'safe',
      check: (p, a) => {
        const t = resolveTarget(p, a)
        if (typeof t === 'string') return t
        const c = a.color as string
        if (c !== '' && !cleanColor(c)) return 'color must be a colour like #ff8800, or empty to clear.'
        return null
      },
      apply: (d, a) => {
        const t = resolveTarget(d, a) as LaneTarget
        const c = a.color as string
        setLaneColor(arr(d), t, c === '' ? null : c)
        return fx(0, 0, 1, c === '' ? 'Clears a lane colour' : 'Sets a lane colour')
      }
    }
  ]
}

const POINT = { t: 'num', min: 0, max: 86_400, optional: true } as const

/** Resolve a project media row by id (3/4-point ops use mediaId, not Library asset id). */
function mediaById(p: Project, id: unknown): import('../types').MediaItem | undefined {
  return p.media.find((m) => m.id === id)
}

function pointMarksOf(a: Args): { srcIn?: number; srcOut?: number; timelineIn?: number; timelineOut?: number } {
  return {
    srcIn: a.srcIn as number | undefined,
    srcOut: a.srcOut as number | undefined,
    timelineIn: (a.timelineIn ?? a.at) as number | undefined,
    timelineOut: a.timelineOut as number | undefined
  }
}

function pointEditDefs(): OpDef[] {
  const targetParams = {
    sceneId: ID,
    panelId: ID,
    mediaId: ID,
    at: POINT,
    srcIn: POINT,
    srcOut: POINT,
    timelineIn: POINT,
    timelineOut: POINT
  }
  const checkLane = (p: Project, a: Args, ctx: OpsContext): string | null => {
    const s = sceneOf(p, a.sceneId)
    const panel = s?.panels.find((x) => x.id === a.panelId)
    if (!s || !panel || panel.mirrorOf !== null) return 'That scene or panel is not there, or the panel only mirrors another.'
    if (ownerLocks(s, 'edit')) return 'That scene is kept fixed by the app.'
    const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
    if (locked) return locked
    const item = mediaById(p, a.mediaId)
    if (!item) return 'That media item is not in the project.'
    if (item.assetId) {
      const block = protectedBlock(ctx, item.assetId)
      if (block) return block
    }
    const inferred = inferPoints(pointMarksOf(a), p.render.fps)
    return inferred.ok ? null : inferred.reason
  }
  return [
    {
      name: 'edit.insert',
      destructive: false,
      description: 'Insert a marked source range onto a lane (later clips ripple; sync-locked peers get a black filler).',
      target: 'project',
      params: targetParams,
      risk: () => 'safe',
      check: checkLane,
      apply: (d, a) => {
        const item = mediaById(d, a.mediaId)!
        const points = inferPoints(pointMarksOf(a), d.render.fps)
        if (!points.ok) return fx(0, 0, 0, points.reason)
        const r = editInsert(arr(d), { sceneId: a.sceneId as string, panelId: a.panelId as string, media: item, points: points.result }, d.render.fps)
        return r.ok ? fx(r.result.refs.length, 0, 0, 'Inserts a marked range') : fx(0, 0, 0, r.reason)
      }
    },
    {
      name: 'edit.overwrite',
      destructive: true,
      description: 'Overwrite a timeline span with a marked source range (no ripple of later material).',
      target: 'project',
      params: targetParams,
      risk: () => 'review',
      check: checkLane,
      apply: (d, a) => {
        const item = mediaById(d, a.mediaId)!
        const points = inferPoints(pointMarksOf(a), d.render.fps)
        if (!points.ok) return fx(0, 0, 0, points.reason)
        const r = editOverwrite(arr(d), { sceneId: a.sceneId as string, panelId: a.panelId as string, media: item, points: points.result }, d.render.fps)
        return r.ok ? fx(r.result.refs.length, 1, 0, 'Overwrites a marked range') : fx(0, 0, 0, r.reason)
      }
    },
    {
      name: 'edit.replace',
      destructive: false,
      description: 'Replace a clip source with a marked range that matches its duration at the current speed.',
      target: 'project',
      params: { ref: { t: 'ref' }, mediaId: ID, srcIn: { t: 'num', min: 0, max: 86_400 }, srcOut: { t: 'num', min: 0, max: 86_400 } },
      risk: () => 'safe',
      check: (p, a, ctx) => {
        const err = clipsCheck(p, [a.ref as ClipRef], 'edit')
        if (err) return err
        const panel = locate(arr(p), a.ref as ClipRef)?.panel
        if (panel) {
          const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
          if (locked) return locked
        }
        const item = mediaById(p, a.mediaId)
        if (!item) return 'That media item is not in the project.'
        if (item.assetId) {
          const block = protectedBlock(ctx, item.assetId)
          if (block) return block
        }
        // Dry-run replace on a clone so the refusal message matches apply without mutating.
        const probe = structuredClone(arr(p))
        const r = editReplace(probe, { ref: a.ref as ClipRef, media: item, srcIn: a.srcIn as number, srcOut: a.srcOut as number }, p.render.fps)
        return r.ok ? null : r.reason
      },
      apply: (d, a) => {
        const item = mediaById(d, a.mediaId)!
        const r = editReplace(arr(d), { ref: a.ref as ClipRef, media: item, srcIn: a.srcIn as number, srcOut: a.srcOut as number }, d.render.fps)
        return r.ok ? fx(0, 0, 1, 'Replaces a clip source') : fx(0, 0, 0, r.reason)
      }
    },
    {
      name: 'edit.fitToFill',
      destructive: true,
      description: 'Fit a marked source range into a timeline span by retiming (refuses outside 0.25×..4×).',
      target: 'project',
      params: {
        sceneId: ID,
        panelId: ID,
        mediaId: ID,
        timelineIn: { t: 'num', min: 0, max: 86_400 },
        timelineOut: { t: 'num', min: 0, max: 86_400 },
        srcIn: { t: 'num', min: 0, max: 86_400 },
        srcOut: { t: 'num', min: 0, max: 86_400 }
      },
      risk: () => 'review',
      check: (p, a, ctx) => {
        const base = checkLane(p, a, ctx)
        if (base) return base
        const points = inferPoints(
          { srcIn: a.srcIn as number, srcOut: a.srcOut as number, timelineIn: a.timelineIn as number, timelineOut: a.timelineOut as number },
          p.render.fps
        )
        if (!points.ok) return points.reason
        const speedOr = fitSpeed(points.result.srcOut - points.result.srcIn, points.result.timelineOut - points.result.timelineIn)
        return 'reason' in speedOr ? speedOr.reason : null
      },
      apply: (d, a) => {
        const item = mediaById(d, a.mediaId)!
        const points = inferPoints(
          { srcIn: a.srcIn as number, srcOut: a.srcOut as number, timelineIn: a.timelineIn as number, timelineOut: a.timelineOut as number },
          d.render.fps
        )
        if (!points.ok) return fx(0, 0, 0, points.reason)
        const r = editFitToFill(arr(d), { sceneId: a.sceneId as string, panelId: a.panelId as string, media: item, points: points.result }, d.render.fps)
        return r.ok ? fx(r.result.refs.length, 1, 0, `Fit-to-fill at ${r.result.speed}×`) : fx(0, 0, 0, r.reason)
      }
    }
  ]
}

function trimDefs(): OpDef[] {
  const mediaOf = (p: Project, id: string | null | undefined) => p.media.find((m) => m.id === id)
  const edgeParam = { t: 'str', max: 8 } as const
  const deltaParam = { t: 'num', min: -3600, max: 3600 } as const
  const near0 = (x: number): boolean => Math.abs(x) < 1e-9
  const trimFacts = (r: { applied: number; requested: number; limitedBy: string; reason?: string }, label: string): Effect => {
    const facts = [`Applied ${sec1(r.applied)} of ${sec1(r.requested)}`, ...(r.limitedBy !== 'none' ? [`Limited by ${r.limitedBy}`] : []), ...(r.reason ? [r.reason] : [])]
    return { ...fx(0, 0, near0(r.applied) ? 0 : 1, label), facts }
  }
  return [
    {
      name: 'trim.ripple',
      destructive: false,
      description: 'Ripple-trim one clip edge by `delta` seconds (positive moves the edge later). Later clips follow; sync-locked peers open or close the same amount. Sources never change.',
      target: 'project',
      params: { ref: { t: 'ref' }, edge: edgeParam, delta: deltaParam },
      risk: () => 'safe',
      check: (p, a) => {
        if (a.edge !== 'start' && a.edge !== 'end') return 'Edge must be start or end.'
        return clipsCheck(p, [a.ref as ClipRef], 'edit')
      },
      apply: (d, a) => {
        const r = rippleTrim(arr(d), a.ref as ClipRef, a.edge as 'start' | 'end', a.delta as number, d.render.fps, (id) => mediaOf(d, id))
        if (!r.ok) return fx(0, 0, 0, r.report.reason ?? 'Ripple trim refused')
        return trimFacts(r.report, 'Ripple-trims 1 clip')
      }
    },
    {
      name: 'trim.roll',
      destructive: false,
      description: 'Roll the edit between this clip and the next on the same lane by `delta` seconds (positive makes this clip longer). Lane length stays put.',
      target: 'project',
      params: { ref: { t: 'ref' }, delta: deltaParam },
      risk: () => 'safe',
      check: (p, a) => clipsCheck(p, [a.ref as ClipRef], 'edit'),
      apply: (d, a) => {
        const r = rollTrim(arr(d), a.ref as ClipRef, a.delta as number, d.render.fps, (id) => mediaOf(d, id))
        if (!r.ok) return fx(0, 0, 0, r.report.reason ?? 'Roll refused')
        return trimFacts(r.report, 'Rolls 1 edit')
      }
    },
    {
      name: 'trim.cutToBeat',
      destructive: false,
      description:
        'Cut to the beat: roll every edit between neighbouring clips, and every scene boundary, toward the song beat grid (`step` 1, 2, 4 beats or bar), `strength` 0..1 of the way (1 = on the beat), at most `tolerance` seconds (0 = no limit). Transitions stay centred on the beat-aligned joins. `beats` / `downbeats` are comma-separated seconds. One undo step; lane and montage lengths and sources never change.',
      target: 'project',
      params: {
        step: { t: 'str', max: 3, oneOf: ['1', '2', '4', 'bar'] },
        strength: { t: 'num', min: 0, max: 1 },
        tolerance: { t: 'num', min: 0, max: 60 },
        beats: { t: 'str', max: 400_000 },
        downbeats: { t: 'str', max: 400_000, optional: true, empty: true },
        beatsPerBar: { t: 'num', min: 1, max: 16, int: true, optional: true },
        sceneIds: { t: 'strs', max: 2000, optional: true }
      },
      risk: () => 'safe',
      check: (_p, a) => (parseSeconds(a.beats as string).length === 0 ? 'No beats to cut to: analyse the song first.' : null),
      apply: (d, a) => {
        const step = a.step === 'bar' ? 'bar' : (Number(a.step) as 1 | 2 | 4)
        const r = cutToBeat(
          arr(d),
          {
            step,
            strength: a.strength as number,
            toleranceSeconds: a.tolerance as number,
            beats: parseSeconds(a.beats as string),
            downbeats: parseSeconds((a.downbeats as string | undefined) ?? ''),
            beatsPerBar: (a.beatsPerBar as number | undefined) ?? 4,
            fps: d.render.fps,
            sceneIds: a.sceneIds as string[] | undefined
          },
          (id) => mediaOf(d, id)
        )
        const facts = [`Moved ${r.moved}, already on the beat ${r.already}, out of tolerance ${r.outOfTolerance}, refused ${r.refused}`]
        return { ...fx(0, 0, r.moved, r.moved ? `Cuts ${r.moved} edit${r.moved === 1 ? '' : 's'} to the beat` : 'No cut needed to move'), facts }
      }
    },
    {
      name: 'trim.slide',
      destructive: false,
      description: 'Slide a clip earlier or later between its neighbours by `delta` seconds (positive moves it later). The clip keeps its length and source window.',
      target: 'project',
      params: { ref: { t: 'ref' }, delta: deltaParam },
      risk: () => 'safe',
      check: (p, a) => clipsCheck(p, [a.ref as ClipRef], 'edit'),
      apply: (d, a) => {
        const r = slideTrim(arr(d), a.ref as ClipRef, a.delta as number, d.render.fps, (id) => mediaOf(d, id))
        if (!r.ok) return fx(0, 0, 0, r.report.reason ?? 'Slide refused')
        return trimFacts(r.report, 'Slides 1 clip')
      }
    },
    {
      name: 'trim.slip',
      destructive: false,
      description: 'Slip the source window under a clip by `delta` montage seconds (drag right shows earlier source). Position and length stay put.',
      target: 'project',
      params: { ref: { t: 'ref' }, delta: deltaParam },
      risk: () => 'safe',
      check: (p, a) => clipsCheck(p, [a.ref as ClipRef], 'edit'),
      apply: (d, a) => {
        const r = slipTrim(arr(d), a.ref as ClipRef, a.delta as number, d.render.fps, (id) => mediaOf(d, id))
        if (!r.ok) return fx(0, 0, 0, r.report.reason ?? 'Slip refused')
        return trimFacts(r.report, 'Slips 1 clip')
      }
    }
  ]
}

const defs: OpDef[] = [
  ...pointEditDefs(),
  ...laneLockDefs(),
  ...trimDefs(),
  {
    name: 'clip.add',
    destructive: false,
    description: 'Put a Library item into a panel of a scene as a new clip.',
    target: 'project',
    params: { scene: ID, panel: ID, asset: ID, seconds: { t: 'num', min: 0.04, max: 86_400 }, before: { t: 'str', max: 120, optional: true } },
    risk: () => 'safe',
    check: (p, a, ctx) => {
      const s = sceneOf(p, a.scene)
      const panel = s?.panels.find((x) => x.id === a.panel)
      if (!s || !panel || panel.mirrorOf !== null) return 'That scene or panel is not there, or the panel only mirrors another.'
      if (ownerLocks(s, 'edit')) return 'That scene is kept fixed by the app.'
      const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
      if (locked) return locked
      if (a.before && !panel.clips.some((c) => c.id === a.before)) return 'The clip to insert before is not there.'
      return protectedBlock(ctx, a.asset as string) ?? (ctx.mediaItem(a.asset as string) ? null : 'That Library item cannot be used in a project.')
    },
    apply: (d, a, ctx) => {
      let item = d.media.find((m) => m.assetId === a.asset)
      if (!item) {
        d.media.push(ctx.mediaItem(a.asset as string)! as never)
        item = d.media[d.media.length - 1]
      }
      const made = insertClips(arr(d), a.scene as string, a.panel as string, (a.before as string) ?? null, [{ item: item as never, seconds: a.seconds as number }], d.render.fps)
      settleEdits(arr(d), d.render.fps)
      return fx(made.length, 0, 0, 'Adds 1 clip')
    }
  },
  {
    name: 'clip.insertGenerator',
    destructive: false,
    description: 'Place a built-in generator (colour bars, solid, gradient, countdown) on a lane like a clip — no media file.',
    target: 'project',
    params: {
      scene: ID,
      panel: ID,
      seconds: { t: 'num', min: 0.04, max: 86_400 },
      before: { t: 'str', max: 120, optional: true },
      /** JSON of ClipGenerator (kind + params). */
      generatorJson: { t: 'str', max: GENERATOR_JSON_MAX }
    },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.scene)
      const panel = s?.panels.find((x) => x.id === a.panel)
      if (!s || !panel || panel.mirrorOf !== null) return 'That scene or panel is not there, or the panel only mirrors another.'
      if (ownerLocks(s, 'edit')) return 'That scene is kept fixed by the app.'
      const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
      if (locked) return locked
      if (a.before && !panel.clips.some((c) => c.id === a.before)) return 'The clip to insert before is not there.'
      try {
        if (!cleanGenerator(JSON.parse(String(a.generatorJson)))) return 'That generator is not supported.'
      } catch {
        return 'That generator is not supported.'
      }
      return null
    },
    apply: (d, a) => {
      const g = cleanGenerator(JSON.parse(String(a.generatorJson)))!
      const made = insertGeneratorClip(arr(d), a.scene as string, a.panel as string, (a.before as string) ?? null, g, a.seconds as number, d.render.fps)
      if (made) settleEdits(arr(d), d.render.fps)
      return fx(made ? 1 : 0, 0, 0, 'Adds 1 generator')
    }
  },
  {
    name: 'clip.setGenerator',
    destructive: false,
    description: 'Change the parameters of a generator clip (or clear it back to a black filler).',
    target: 'project',
    params: { refs: { t: 'refs', max: 200 }, generatorJson: { t: 'str', max: GENERATOR_JSON_MAX, empty: true, optional: true } },
    risk: () => 'safe',
    check: (p, a) => {
      const bad = clipsCheck(p, refsOf(a), 'edit')
      if (bad) return bad
      if (a.generatorJson != null && String(a.generatorJson).trim()) {
        try {
          if (!cleanGenerator(JSON.parse(String(a.generatorJson)))) return 'That generator is not supported.'
        } catch {
          return 'That generator is not supported.'
        }
      }
      return null
    },
    apply: (d, a) => {
      const raw = a.generatorJson != null && String(a.generatorJson).trim() ? cleanGenerator(JSON.parse(String(a.generatorJson))) : null
      let n = 0
      for (const ref of refsOf(a)) {
        const l = locate(arr(d), ref)
        if (!l || l.clip.sourceId) continue
        setClipGenerator(l.clip, raw)
        n++
      }
      return fx(0, 0, n, `Updates ${n} generator${n === 1 ? '' : 's'}`)
    }
  },
  {
    name: 'clip.remove',
    destructive: true,
    description: 'Take clips off the timeline (the Library keeps the items).',
    target: 'project',
    params: { refs: { t: 'refs', max: 200 } },
    risk: () => 'review',
    check: (p, a) => clipsCheck(p, refsOf(a), 'remove'),
    apply: (d, a) => {
      const n = removeClips(arr(d), refsOf(a))
      settleEdits(arr(d), d.render.fps)
      return fx(0, n, 0, `Removes ${n} clip${n === 1 ? '' : 's'}`)
    }
  },
  {
    name: 'clip.rippleRemove',
    destructive: true,
    description: 'Take clips off the timeline and close the gap: the scenes they were in get as short as their longest panel, so everything after moves back (ripple delete).',
    target: 'project',
    params: { refs: { t: 'refs', max: 200 } },
    risk: () => 'review',
    check: (p, a) => clipsCheck(p, refsOf(a), 'remove'),
    apply: (d, a) => {
      const r = rippleRemove(arr(d), refsOf(a), d.render.fps)
      if (r.reason) return fx(0, 0, 0, r.reason)
      return { ...fx(0, r.removed, 0, `Removes ${r.removed} clip${r.removed === 1 ? '' : 's'} and closes ${sec1(r.closed)}`), facts: [`Montage shorter by ${sec1(r.closed)}`] }
    }
  },
  {
    name: 'clip.trim',
    destructive: false,
    description: 'Trim a clip: move its start later (positive seconds) or earlier, and/or set its length (`duration` to a value, or `durationBy` to add/remove seconds).',
    target: 'project',
    params: {
      ref: { t: 'ref' },
      startDelta: { t: 'num', min: -3600, max: 3600, optional: true },
      duration: { t: 'num', min: 0.04, max: 86_400, optional: true },
      durationBy: DELTA(86_400)
    },
    risk: () => 'safe',
    check: (p, a) => {
      if (a.duration !== undefined && a.durationBy !== undefined) return 'Give either duration or durationBy, one of them.'
      if (a.startDelta === undefined && a.duration === undefined && a.durationBy === undefined) return 'Give a start change or a length.'
      return clipsCheck(p, [a.ref as ClipRef], 'edit')
    },
    apply: (d, a) => {
      const l = locate(arr(d), a.ref as ClipRef)!
      const item = d.media.find((m) => m.id === l.clip.sourceId)
      const facts: string[] = []
      if (a.startDelta !== undefined) trimClipStart(l.clip, a.startDelta as number, d.render.fps, item as never)
      if (a.duration !== undefined || a.durationBy !== undefined) {
        const before = l.clip.duration
        setClipDuration(l.clip, resolve(a, 'duration', 'durationBy', before, 0.04, 86_400), d.render.fps)
        if (l.clip.duration !== before) facts.push(`Clip length: ${sec1(before)} -> ${sec1(l.clip.duration)}`)
      }
      settleEdits(arr(d), d.render.fps)
      return { ...fx(0, 0, 1, 'Trims 1 clip'), ...(facts.length ? { facts } : {}) }
    }
  },
  {
    name: 'clip.move',
    destructive: false,
    description: 'Move clips to a place in the same or another panel (before the clip given, or at the end).',
    target: 'project',
    params: { refs: { t: 'refs', max: 200 }, scene: ID, panel: ID, before: { t: 'str', max: 120, optional: true } },
    risk: (a) => bigger(refsOf(a).length),
    check: (p, a) => {
      const s = sceneOf(p, a.scene)
      const panel = s?.panels.find((x) => x.id === a.panel)
      if (!s || !panel || panel.mirrorOf !== null) return 'The place to move to is not there.'
      if (ownerLocks(s, 'edit')) return 'That scene is kept fixed by the app.'
      const destLocked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
      if (destLocked) return destLocked
      return clipsCheck(p, refsOf(a), 'move')
    },
    apply: (d, a) => {
      const moved = moveClips(arr(d), refsOf(a), { scene: a.scene as string, panel: a.panel as string, before: (a.before as string) ?? null })
      settleEdits(arr(d), d.render.fps)
      return fx(0, 0, moved.length, `Moves ${moved.length} clip${moved.length === 1 ? '' : 's'}`)
    }
  },
  {
    name: 'clip.split',
    destructive: false,
    description: 'Split a clip in two at a time (seconds into its panel lane).',
    target: 'project',
    params: { ref: { t: 'ref' }, at: SEC },
    risk: () => 'safe',
    check: (p, a) => clipsCheck(p, [a.ref as ClipRef], 'edit'),
    apply: (d, a) => {
      const l = locate(arr(d), a.ref as ClipRef)!
      const item = d.media.find((m) => m.id === l.clip.sourceId)
      const made = splitClip(arr(d), a.ref as ClipRef, a.at as number, d.render.fps, item as never)
      if (!made) throw new Error('The split time is outside the clip.')
      settleEdits(arr(d), d.render.fps)
      return fx(1, 0, 1, 'Splits 1 clip')
    }
  },
  {
    name: 'clip.duplicate',
    destructive: false,
    description: 'Copy clips right after themselves.',
    target: 'project',
    params: { refs: { t: 'refs', max: 200 } },
    risk: (a) => bigger(refsOf(a).length),
    check: (p, a) => clipsCheck(p, refsOf(a), 'edit'),
    apply: (d, a) => {
      const made = duplicateClips(arr(d), refsOf(a))
      settleEdits(arr(d), d.render.fps)
      return fx(made.length, 0, 0, `Adds ${made.length} copies`)
    }
  },
  {
    name: 'clip.set',
    destructive: false,
    description:
      'Change a clip: mirror, volume (dB), its own title, filter or the transition into it; speed (0.25 to 4, videos; the sound keeps its pitch; with conform true down to 0.05 for high-fps slow motion), reverse (silent), muteAudio, conform. With `ripple` (default true) a new speed changes the clip length (later clips follow); with ripple false the length stays.',
    target: 'project',
    params: {
      ref: { t: 'ref' },
      speed: { t: 'num', min: CONFORM_SPEED_MIN, max: SPEED_MAX, optional: true },
      conform: { t: 'bool', optional: true },
      reverse: { t: 'bool', optional: true },
      muteAudio: { t: 'bool', optional: true },
      ripple: { t: 'bool', optional: true },
      flip: { t: 'str', oneOf: ['none', 'h', 'v', 'hv'], optional: true },
      gain: { t: 'num', min: -60, max: 24, optional: true },
      gainBy: DELTA(84),
      title: { t: 'str', max: 200, optional: true },
      filter: { t: 'str', oneOf: FILTERS, optional: true },
      transition: { t: 'obj', of: { kind: { t: 'str', oneOf: TRANSITIONS }, duration: { t: 'num', min: 0, max: 10 } }, optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => {
      if (a.gain !== undefined && a.gainBy !== undefined) return 'Give either gain or gainBy, one of them.'
      const bad = clipsCheck(p, [a.ref as ClipRef], 'edit')
      if (bad) return bad
      if (a.speed === undefined && a.reverse === undefined && a.conform === undefined) return null
      const l = locate(arr(p), a.ref as ClipRef)!
      return speedRefusal(
        l.clip,
        {
          speed: a.speed as number | undefined,
          reverse: a.reverse as boolean | undefined,
          conform: a.conform as boolean | undefined
        },
        p.media.find((m) => m.id === l.clip.sourceId) as never
      )
    },
    apply: (d, a) => {
      const l = locate(arr(d), a.ref as ClipRef)!
      const lenBefore = l.clip.duration
      if (a.speed !== undefined || a.reverse !== undefined || a.muteAudio !== undefined || a.conform !== undefined) {
        setClipSpeed(
          l.clip,
          {
            speed: a.speed as number | undefined,
            reverse: a.reverse as boolean | undefined,
            muteAudio: a.muteAudio as boolean | undefined,
            conform: a.conform as boolean | undefined
          },
          a.ripple !== false,
          d.render.fps
        )
        if (l.clip.duration !== lenBefore) settleEdits(arr(d), d.render.fps)
      }
      const gainNow = l.clip.gain ?? 0
      const gain = a.gain !== undefined || a.gainBy !== undefined ? resolve(a, 'gain', 'gainBy', gainNow, -60, 24) : undefined
      setClipFields(l.clip, {
        ...(a.flip !== undefined ? { flip: a.flip as never } : {}),
        ...(gain !== undefined ? { gain } : {}),
        ...(a.title !== undefined ? { title: a.title as string } : {}),
        ...(a.filter !== undefined ? { filter: a.filter as never } : {}),
        ...(a.transition !== undefined ? { transition: a.transition as never } : {})
      })
      const facts: string[] = []
      if (gain !== undefined && gain !== gainNow) facts.push(`Clip volume: ${db1(gainNow)} -> ${db1(gain)}`)
      if (l.clip.duration !== lenBefore) facts.push(`Clip length: ${sec1(lenBefore)} -> ${sec1(l.clip.duration)}`)
      return { ...fx(0, 0, 1, 'Changes 1 clip'), ...(facts.length ? { facts } : {}) }
    }
  },
  {
    name: 'clip.normalize',
    destructive: false,
    description:
      'Per-clip loudness normalize (CE-clip-normalize): set gain from a measured integrated LUFS and a target (−14 / −16 / −23). Non-destructive (gain only); re-measure after trim. Caller supplies measured LUFS from the trimmed source.',
    target: 'project',
    params: {
      refs: { t: 'refs', max: 200 },
      measured: { t: 'num', min: -70, max: 0 },
      target: { t: 'num', min: -40, max: 0 }
    },
    risk: (a) => bigger(refsOf(a).length),
    check: (p, a) => {
      const bad = clipsCheck(p, refsOf(a), 'edit')
      if (bad) return bad
      if (typeof a.measured !== 'number' || !Number.isFinite(a.measured)) return 'Measured loudness is required.'
      if (typeof a.target !== 'number' || !Number.isFinite(a.target)) return 'A loudness target is required.'
      return null
    },
    apply: (d, a) => {
      const refs = refsOf(a)
      const measured = a.measured as number
      const target = a.target as number
      let n = 0
      for (const r of refs) {
        const l = locate(arr(d), r)
        if (!l) continue
        applyClipNormalize(l.clip, measured, target)
        n++
      }
      if (n) settleEdits(arr(d), d.render.fps)
      return fx(0, 0, n, `Normalizes ${n} clip${n === 1 ? '' : 's'} to ${target} LUFS`)
    }
  },
  {
    name: 'clip.matchColour',
    destructive: false,
    description:
      'Match a clip\'s colour to a reference (COLOUR-C3): caller supplies Lab mean/std for the source and reference pictures; writes editable GradeSpec adjustments (exposure, contrast, temperature, tint, saturation) scaled by strength 0–100. Strength 0 changes nothing. Preserves existing curves/wheels. Preview and export use the same grade bake. No network.',
    target: 'project',
    params: {
      refs: { t: 'refs', max: 200 },
      strength: { t: 'num', min: 0, max: 100 },
      source: {
        t: 'obj',
        of: {
          L: { t: 'num', min: 0, max: 100 },
          a: { t: 'num', min: -128, max: 128 },
          b: { t: 'num', min: -128, max: 128 },
          Lstd: { t: 'num', min: 0, max: 100 },
          aStd: { t: 'num', min: 0, max: 128 },
          bStd: { t: 'num', min: 0, max: 128 },
          n: { t: 'num', min: 0, max: 100_000_000, optional: true, int: true }
        }
      },
      reference: {
        t: 'obj',
        of: {
          L: { t: 'num', min: 0, max: 100 },
          a: { t: 'num', min: -128, max: 128 },
          b: { t: 'num', min: -128, max: 128 },
          Lstd: { t: 'num', min: 0, max: 100 },
          aStd: { t: 'num', min: 0, max: 128 },
          bStd: { t: 'num', min: 0, max: 128 },
          n: { t: 'num', min: 0, max: 100_000_000, optional: true, int: true }
        }
      }
    },
    risk: (a) => bigger(refsOf(a).length),
    check: (p, a) => {
      const bad = clipsCheck(p, refsOf(a), 'edit')
      if (bad) return bad
      if (typeof a.strength !== 'number' || !Number.isFinite(a.strength)) return 'Match strength 0–100 is required.'
      const src = cleanLabStats(a.source)
      const ref = cleanLabStats(a.reference)
      if (!src || src.n < 1) return 'Source colour statistics are required.'
      if (!ref || ref.n < 1) return 'Reference colour statistics are required.'
      return null
    },
    apply: (d, a) => {
      const strength = a.strength as number
      if (strength <= 0) return fx(0, 0, 0, 'Match colour strength is 0 (no change)')
      const src = cleanLabStats(a.source)!
      const ref = cleanLabStats(a.reference)!
      const refs = refsOf(a)
      let n = 0
      for (const r of refs) {
        const l = locate(arr(d), r)
        if (!l) continue
        const next = matchGradeFromLab(src, ref, strength, gradeOf(l.clip))
        setClipGrade(l.clip, next)
        n++
      }
      return fx(0, 0, n, n ? `Matches colour on ${n} clip${n === 1 ? '' : 's'} (${Math.round(strength)}%)` : 'No clips matched')
    }
  },
  {
    name: 'clip.setGate',
    destructive: false,
    description:
      'Set or clear the per-clip noise gate (threshold dB, attack/release ms; holdMs is accepted but ignored: FFmpeg agate has no hold). Offline preview and export only; absent clears the gate.',
    target: 'project',
    params: {
      refs: { t: 'refs', max: 200 },
      gate: {
        t: 'obj',
        optional: true,
        of: {
          thresholdDb: { t: 'num', min: -80, max: 0, optional: true },
          attackMs: { t: 'num', min: 0.1, max: 2000, optional: true },
          releaseMs: { t: 'num', min: 1, max: 5000, optional: true },
          holdMs: { t: 'num', min: 0, max: 5000, optional: true }
        }
      },
      clear: { t: 'bool', optional: true }
    },
    risk: (a) => bigger(refsOf(a).length),
    check: (p, a) => clipsCheck(p, refsOf(a), 'edit'),
    apply: (d, a) => {
      const refs = refsOf(a)
      const clear = !!a.clear || a.gate == null
      let n = 0
      for (const r of refs) {
        const l = locate(arr(d), r)
        if (!l) continue
        if (clear) setClipGate(l.clip, null)
        else {
          // holdMs is reserved (not applied anywhere), so a new edit never writes it.
          const { holdMs: _hold, ...g } = a.gate as Record<string, unknown>
          setClipGate(l.clip, { ...DEFAULT_CLIP_GATE, ...g })
        }
        n++
      }
      if (n) settleEdits(arr(d), d.render.fps)
      return fx(0, 0, n, clear ? `Clears gate on ${n} clip${n === 1 ? '' : 's'}` : `Sets gate on ${n} clip${n === 1 ? '' : 's'}`)
    }
  },
  {
    name: 'clip.setKey',
    destructive: false,
    description:
      'Set or clear a classical luma key on clips (threshold 0–1, softness 0–1, invert). Preview and export share the same softstep. Full colour key is not available in this build. Pass clear true (or omit key) to turn it off.',
    target: 'project',
    params: {
      refs: { t: 'refs', max: 200 },
      key: {
        t: 'obj',
        optional: true,
        of: {
          mode: { t: 'str', oneOf: ['luma'] },
          threshold: { t: 'num', min: 0, max: 1, optional: true },
          softness: { t: 'num', min: 0, max: 1, optional: true },
          invert: { t: 'bool', optional: true }
        }
      },
      clear: { t: 'bool', optional: true }
    },
    risk: (a) => bigger(refsOf(a).length),
    check: (p, a) => clipsCheck(p, refsOf(a), 'edit'),
    apply: (d, a) => {
      const refs = refsOf(a)
      const clear = !!a.clear || a.key == null
      const cleaned = clear ? undefined : cleanKey(a.key)
      let n = 0
      for (const r of refs) {
        const l = locate(arr(d), r)
        if (!l) continue
        setKey(l.clip, cleaned as KeySpec | undefined)
        n++
      }
      if (n) arr(d).edited = true
      return fx(0, 0, n, clear ? `Clears luma key on ${n} clip${n === 1 ? '' : 's'}` : `Sets luma key on ${n} clip${n === 1 ? '' : 's'}`)
    }
  },
  {
    name: 'panel.setKey',
    destructive: false,
    description:
      'Set or clear a classical luma key on one scene panel (threshold / softness / invert). Linked panels change together. Clear with clear true or omit key.',
    target: 'project',
    params: {
      scene: ID,
      panel: ID,
      key: {
        t: 'obj',
        optional: true,
        of: {
          mode: { t: 'str', oneOf: ['luma'] },
          threshold: { t: 'num', min: 0, max: 1, optional: true },
          softness: { t: 'num', min: 0, max: 1, optional: true },
          invert: { t: 'bool', optional: true }
        }
      },
      clear: { t: 'bool', optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.scene)
      if (!s) return 'That scene is not in the project.'
      const panel = s.panels.find((x) => x.id === a.panel)
      if (!panel) return 'That panel is not in this scene.'
      if (ownerLocks(s, 'edit')) return 'This scene is kept fixed by the app.'
      const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
      if (locked) return locked
      return null
    },
    apply: (d, a) => {
      const aArr = arr(d)
      const clear = !!a.clear || a.key == null
      const cleaned = clear ? undefined : cleanKey(a.key)
      const linked = linkedPanels(aArr, a.scene as string, a.panel as string)
      for (const { panel } of linked) setKey(panel, cleaned as KeySpec | undefined)
      if (linked.length) aArr.edited = true
      return fx(0, 0, linked.length, clear ? 'Clears panel luma key' : 'Sets panel luma key')
    }
  },
  {
    name: 'layer.setKey',
    destructive: false,
    description:
      'Set or clear a classical luma key on one overlay layer by id (threshold / softness / invert). Clear with clear true or omit key.',
    target: 'project',
    params: {
      id: ID,
      key: {
        t: 'obj',
        optional: true,
        of: {
          mode: { t: 'str', oneOf: ['luma'] },
          threshold: { t: 'num', min: 0, max: 1, optional: true },
          softness: { t: 'num', min: 0, max: 1, optional: true },
          invert: { t: 'bool', optional: true }
        }
      },
      clear: { t: 'bool', optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => {
      const layers = arr(p).layers ?? []
      if (!layers.some((l) => l.id === a.id)) return 'That overlay layer is not in the project.'
      return null
    },
    apply: (d, a) => {
      const layers = arr(d).layers ?? []
      const layer = layers.find((l) => l.id === a.id)
      if (!layer) return fx(0, 0, 0, 'No change')
      const clear = !!a.clear || a.key == null
      setKey(layer, clear ? undefined : (cleanKey(a.key) as KeySpec | undefined))
      arr(d).edited = true
      return fx(0, 0, 1, clear ? 'Clears layer luma key' : 'Sets layer luma key')
    }
  },
  {
    name: 'clip.setMasks',
    destructive: false,
    description:
      'Set or clear vector masks on clips (rectangle, ellipse, polygon, Bezier; feather / invert / opacity; garbage mattes). Distinct from "Mask whole-frame overlays". Pass clear true or empty masksJson to remove. masksJson is a JSON array of mask objects.',
    target: 'project',
    params: {
      refs: { t: 'refs', max: 200 },
      masksJson: { t: 'str', max: MASKS_JSON_MAX, empty: true, optional: true },
      clear: { t: 'bool', optional: true }
    },
    risk: (a) => bigger(refsOf(a).length),
    check: (p, a) => {
      const base = clipsCheck(p, refsOf(a), 'edit')
      if (base) return base
      if (a.clear || a.masksJson == null || !String(a.masksJson).trim()) return null
      try {
        if (!cleanMasks(JSON.parse(String(a.masksJson)))) return 'Those masks are not valid.'
      } catch {
        return 'Those masks are not valid JSON.'
      }
      return null
    },
    apply: (d, a) => {
      const refs = refsOf(a)
      const clear = !!a.clear || a.masksJson == null || !String(a.masksJson).trim()
      const cleaned = clear ? undefined : cleanMasks(JSON.parse(String(a.masksJson)))
      let n = 0
      for (const r of refs) {
        const l = locate(arr(d), r)
        if (!l) continue
        setMasks(l.clip, cleaned as VectorMask[] | undefined)
        n++
      }
      if (n) arr(d).edited = true
      return fx(0, 0, n, clear ? `Clears masks on ${n} clip${n === 1 ? '' : 's'}` : `Sets masks on ${n} clip${n === 1 ? '' : 's'}`)
    }
  },
  {
    name: 'panel.setMasks',
    destructive: false,
    description:
      'Set or clear vector masks on one scene panel. Linked panels change together. Clear with clear true or empty masksJson.',
    target: 'project',
    params: {
      scene: ID,
      panel: ID,
      masksJson: { t: 'str', max: MASKS_JSON_MAX, empty: true, optional: true },
      clear: { t: 'bool', optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.scene)
      if (!s) return 'That scene is not in the project.'
      const panel = s.panels.find((x) => x.id === a.panel)
      if (!panel) return 'That panel is not in this scene.'
      if (ownerLocks(s, 'edit')) return 'This scene is kept fixed by the app.'
      const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
      if (locked) return locked
      if (a.clear || a.masksJson == null || !String(a.masksJson).trim()) return null
      try {
        if (!cleanMasks(JSON.parse(String(a.masksJson)))) return 'Those masks are not valid.'
      } catch {
        return 'Those masks are not valid JSON.'
      }
      return null
    },
    apply: (d, a) => {
      const aArr = arr(d)
      const clear = !!a.clear || a.masksJson == null || !String(a.masksJson).trim()
      const cleaned = clear ? undefined : cleanMasks(JSON.parse(String(a.masksJson)))
      const linked = linkedPanels(aArr, a.scene as string, a.panel as string)
      for (const { panel } of linked) setMasks(panel, cleaned as VectorMask[] | undefined)
      if (linked.length) aArr.edited = true
      return fx(0, 0, linked.length, clear ? 'Clears panel masks' : 'Sets panel masks')
    }
  },
  {
    name: 'layer.setMasks',
    destructive: false,
    description:
      'Set or clear vector masks on one overlay layer by id. Clear with clear true or empty masksJson.',
    target: 'project',
    params: {
      id: ID,
      masksJson: { t: 'str', max: MASKS_JSON_MAX, empty: true, optional: true },
      clear: { t: 'bool', optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => {
      const layers = arr(p).layers ?? []
      if (!layers.some((l) => l.id === a.id)) return 'That overlay layer is not in the project.'
      if (a.clear || a.masksJson == null || !String(a.masksJson).trim()) return null
      try {
        if (!cleanMasks(JSON.parse(String(a.masksJson)))) return 'Those masks are not valid.'
      } catch {
        return 'Those masks are not valid JSON.'
      }
      return null
    },
    apply: (d, a) => {
      const layers = arr(d).layers ?? []
      const layer = layers.find((l) => l.id === a.id)
      if (!layer) return fx(0, 0, 0, 'No change')
      const clear = !!a.clear || a.masksJson == null || !String(a.masksJson).trim()
      setMasks(layer, clear ? undefined : (cleanMasks(JSON.parse(String(a.masksJson))) as VectorMask[] | undefined))
      arr(d).edited = true
      return fx(0, 0, 1, clear ? 'Clears layer masks' : 'Sets layer masks')
    }
  },
  {
    name: 'layer.addAdjustment',
    destructive: false,
    description:
      'Add an adjustment layer that grades everything beneath it (shared GradeSpec / COLOUR-K5 bake). Default: whole frame, 5 s from start=0, mild exposure so it is visible. One undo with the project edit that applies this op.',
    target: 'project',
    params: {
      start: { t: 'num', min: 0, max: 1e6, optional: true },
      duration: { t: 'num', min: 0.1, max: 1e6, optional: true }
    },
    risk: () => 'safe',
    check: () => null,
    apply: (d, a) => {
      const aArr = arr(d)
      const layers = aArr.layers ?? (aArr.layers = [])
      const id = newLayerId(layers)
      const start = typeof a.start === 'number' ? a.start : 0
      const duration = typeof a.duration === 'number' ? a.duration : Math.min(5, Math.max(0.1, aArr.duration - start))
      layers.push(defaultAdjustmentLayer(id, { target: 'frame', start, duration }))
      aArr.edited = true
      return fx(0, 0, 1, `Adds adjustment layer ${id}`)
    }
  },
  {
    name: 'layer.setGrade',
    destructive: false,
    description:
      'Set or clear the GradeSpec on an adjustment layer by id (same bake as clip colour). Clear with clear true. Refuses on non-adjustment overlays.',
    target: 'project',
    params: {
      id: ID,
      exposure: { t: 'num', min: -5, max: 5, optional: true },
      contrast: { t: 'num', min: -1, max: 1, optional: true },
      saturation: { t: 'num', min: -1, max: 1, optional: true },
      temperature: { t: 'num', min: -1, max: 1, optional: true },
      tint: { t: 'num', min: -1, max: 1, optional: true },
      clear: { t: 'bool', optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => {
      const layers = arr(p).layers ?? []
      const layer = layers.find((l) => l.id === a.id)
      if (!layer) return 'That overlay layer is not in the project.'
      if (!isAdjustmentLayer(layer)) return 'That layer is not an adjustment layer.'
      return null
    },
    apply: (d, a) => {
      const layers = arr(d).layers ?? []
      const layer = layers.find((l) => l.id === a.id)
      if (!layer || !isAdjustmentLayer(layer)) return fx(0, 0, 0, 'No change')
      if (a.clear) {
        setAdjustmentGrade(layer, null)
        arr(d).edited = true
        return fx(0, 0, 1, 'Clears adjustment grade')
      }
      const base = identityGrade()
      const next: GradeSpec = cleanGradeSpec({
        adjustments: {
          ...base.adjustments,
          ...(typeof a.exposure === 'number' ? { exposure: a.exposure } : {}),
          ...(typeof a.contrast === 'number' ? { contrast: a.contrast } : {}),
          ...(typeof a.saturation === 'number' ? { saturation: a.saturation } : {}),
          ...(typeof a.temperature === 'number' ? { temperature: a.temperature } : {}),
          ...(typeof a.tint === 'number' ? { tint: a.tint } : {})
        }
      })
      setAdjustmentGrade(layer, next)
      arr(d).edited = true
      return fx(0, 0, 1, 'Sets adjustment grade')
    }
  },
  {
    name: 'clip.disable',
    destructive: false,
    description:
      'Disable or re-enable clips on the timeline. Disabled clips keep their place and length (no ripple) but are not shown, heard or exported (black / silent). Re-enable restores picture and sound from the same source.',
    target: 'project',
    params: { refs: { t: 'refs', max: 200 }, disabled: { t: 'bool' } },
    risk: (a) => bigger(refsOf(a).length),
    check: (p, a) => clipsCheck(p, refsOf(a), 'edit'),
    apply: (d, a) => {
      const refs = refsOf(a)
      const n = setClipsDisabled(arr(d), refs, !!a.disabled)
      if (n) settleEdits(arr(d), d.render.fps)
      return fx(0, 0, n, a.disabled ? `Disables ${n} clip${n === 1 ? '' : 's'}` : `Re-enables ${n} clip${n === 1 ? '' : 's'}`)
    }
  },
  {
    name: 'jl.set',
    destructive: false,
    description:
      'J/L cut: a clip’s own sound starts `audioIn` seconds before its picture (J) and/or keeps playing `audioOut` seconds after it (L). Clamped to the source handles; 0 removes that side. Picture, length and neighbours do not move.',
    target: 'project',
    params: { ref: { t: 'ref' }, audioIn: { t: 'num', min: 0, max: JL_MAX, optional: true }, audioOut: { t: 'num', min: 0, max: JL_MAX, optional: true } },
    risk: () => 'safe',
    check: (p, a) => {
      const bad = clipsCheck(p, [a.ref as ClipRef], 'edit')
      if (bad) return bad
      if (a.audioIn === undefined && a.audioOut === undefined) return 'Give audioIn, audioOut or both.'
      const l = locate(arr(p), a.ref as ClipRef)!
      const item = p.media.find((m) => m.id === l.clip.sourceId)
      return jlRefusal(l.clip, !!item && item.kind === 'video' && item.hasAudio !== false)
    },
    apply: (d, a) => {
      const l = locate(arr(d), a.ref as ClipRef)!
      const item = d.media.find((m) => m.id === l.clip.sourceId)
      const got = setClipJL(l.clip, { audioIn: a.audioIn as number | undefined, audioOut: a.audioOut as number | undefined }, item?.naturalDuration ?? null)
      return { ...fx(0, 0, 1, 'Changes 1 clip'), facts: [`Sound leads the picture by ${sec1(got.audioIn)}, trails it by ${sec1(got.audioOut)}`] }
    }
  },
  {
    name: 'jl.clear',
    destructive: false,
    description: 'Removes the J/L cut from clips: their sound lines up with their picture again.',
    target: 'project',
    params: { refs: { t: 'refs', max: 200 } },
    risk: (a) => bigger(refsOf(a).length),
    check: (p, a) => clipsCheck(p, refsOf(a), 'edit'),
    apply: (d, a) => {
      let n = 0
      for (const r of refsOf(a)) {
        const l = locate(arr(d), r)
        if (l && clearClipJL(l.clip)) n++
      }
      return fx(0, 0, n, `Clears the J/L cut on ${n} clip${n === 1 ? '' : 's'}`)
    }
  },
  {
    name: 'clip.ramp',
    destructive: false,
    description:
      'Speed ramp (variable speed) on a video clip: `keys` are "seconds:speed" pairs (seconds of play time from the clip start, speed 0.25 to 4; speed is linear between keys, 2 to 32 keys), or `clear` true to remove the ramp. The sound of a ramped clip is silent. With `ripple` (default true) the clip length is re-fitted so the same stretch of video plays.',
    target: 'project',
    params: { ref: { t: 'ref' }, keys: { t: 'strs', max: 32, optional: true }, clear: { t: 'bool', optional: true }, ripple: { t: 'bool', optional: true } },
    risk: () => 'safe',
    check: (p, a) => {
      const bad = clipsCheck(p, [a.ref as ClipRef], 'edit')
      if (bad) return bad
      const keys = rampKeysArg(a)
      if (keys === undefined) return 'Give either keys ("seconds:speed" pairs) or clear true.'
      const l = locate(arr(p), a.ref as ClipRef)!
      return rampRefusal(l.clip, keys, p.media.find((m) => m.id === l.clip.sourceId) as never)
    },
    apply: (d, a) => {
      const l = locate(arr(d), a.ref as ClipRef)!
      const lenBefore = l.clip.duration
      setClipRamp(l.clip, rampKeysArg(a) ?? null, a.ripple !== false, d.render.fps)
      if (l.clip.duration !== lenBefore) settleEdits(arr(d), d.render.fps)
      return {
        ...fx(0, 0, 1, 'Changes 1 clip'),
        ...(l.clip.duration !== lenBefore ? { facts: [`Clip length: ${sec1(lenBefore)} -> ${sec1(l.clip.duration)}`] } : {})
      }
    }
  },
  {
    name: 'clip.freeze',
    destructive: false,
    description: 'Freeze frame: show the frame of a video clip at `at` (seconds into its panel lane) as a still for `seconds` (the clip is split there; later clips move later). The freeze is silent.',
    target: 'project',
    params: { ref: { t: 'ref' }, at: SEC, seconds: { t: 'num', min: 0.04, max: 600 } },
    risk: () => 'safe',
    check: (p, a) => {
      const bad = clipsCheck(p, [a.ref as ClipRef], 'edit')
      if (bad) return bad
      const l = locate(arr(p), a.ref as ClipRef)!
      const item = p.media.find((m) => m.id === l.clip.sourceId)
      if (!item || item.kind !== 'video') return 'A freeze frame needs a video clip.'
      return l.clip.freeze ? 'That clip is already a freeze frame.' : null
    },
    apply: (d, a) => {
      const l = locate(arr(d), a.ref as ClipRef)!
      const item = d.media.find((m) => m.id === l.clip.sourceId)
      const made = freezeFrameAt(arr(d), a.ref as ClipRef, a.at as number, a.seconds as number, d.render.fps, item as never)
      if (!made) throw new Error('Could not freeze that frame.')
      settleEdits(arr(d), d.render.fps)
      return fx(1, 0, 0, 'Adds a freeze frame')
    }
  },
  {
    name: 'scene.add',
    destructive: false,
    description: 'Insert a title-card or empty scene before scene number `before` (omit: at the end).',
    target: 'project',
    params: {
      before: { t: 'num', min: 0, max: 10_000, int: true, optional: true },
      duration: { t: 'num', min: 0.04, max: 3600 },
      color: { t: 'str', max: 9 },
      cols: { t: 'num', min: 1, max: 8, int: true, optional: true },
      rows: { t: 'num', min: 1, max: 8, int: true, optional: true }
    },
    risk: () => 'safe',
    check: (_p, a) => (/^#[0-9a-fA-F]{6}$/.test(a.color as string) ? null : 'The colour must look like #000000.'),
    apply: (d, a) => {
      const A = arr(d)
      const panels = a.cols && a.rows ? ({ kind: 'grid', cols: a.cols as number, rows: a.rows as number } as const) : undefined
      insertScene(A, (a.before as number) ?? A.scenes.length, { duration: a.duration as number, color: a.color as string, inherit: true, ...(panels ? { panels } : {}) }, d.render.fps)
      return fx(1, 0, 0, 'Adds 1 scene')
    }
  },
  {
    name: 'scene.remove',
    destructive: true,
    description: 'Remove an inserted (title card / empty) scene with its texts and overlays.',
    target: 'project',
    params: { id: ID },
    risk: () => 'review',
    check: (p, a) => {
      const s = sceneOf(p, a.id)
      if (!s?.card) return 'Only inserted scenes can be removed.'
      return ownerLocks(s, 'remove') ? 'That scene is kept fixed by the app.' : null
    },
    apply: (d, a) => {
      removeScene(arr(d), a.id as string)
      return fx(0, 1, 0, 'Removes 1 scene')
    }
  },
  {
    name: 'scene.setLength',
    destructive: false,
    description: 'Change the length of an inserted scene: `seconds` sets it to a value, `by` adds (positive) or removes (negative) seconds. For "N seconds longer" use `by`; never work out the new length yourself.',
    target: 'project',
    params: { id: ID, seconds: { t: 'num', min: 0.04, max: 3600, optional: true }, by: DELTA(3600) },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.id)
      if (!s?.card) return 'Only inserted scenes have a set length.'
      return exactlyOne(a, 'seconds', 'by') ?? (ownerLocks(s, 'edit') ? 'That scene is kept fixed by the app.' : null)
    },
    apply: (d, a) => {
      const A = arr(d)
      const s = A.scenes.find((x) => x.id === a.id)!
      const before = s.duration
      setSceneLength(A, a.id as string, resolve(a, 'seconds', 'by', before, 0.04, 3600), d.render.fps)
      return { ...fx(0, 0, 1, 'Changes a scene length'), facts: [`Scene ${A.scenes.indexOf(s) + 1}: ${sec1(before)} -> ${sec1(s.duration)}`] }
    }
  },
  {
    name: 'scene.move',
    destructive: false,
    description: 'Move an inserted scene to position `to` (0 is first).',
    target: 'project',
    params: { id: ID, to: { t: 'num', min: 0, max: 10_000, int: true } },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.id)
      if (!s?.card) return 'Only inserted scenes can be moved.'
      return ownerLocks(s, 'move') ? 'That scene is kept fixed by the app.' : null
    },
    apply: (d, a) => {
      const A = arr(d)
      if (!moveScene(A, A.scenes.findIndex((s) => s.id === a.id), a.to as number)) throw new Error('The scene cannot go there.')
      return fx(0, 0, 1, 'Moves a scene')
    }
  },
  {
    name: 'scene.setLayout',
    destructive: false,
    description: 'Give an inserted scene a grid of panels (cols x rows); 0 x 0 is none.',
    target: 'project',
    params: { id: ID, cols: { t: 'num', min: 0, max: 8, int: true }, rows: { t: 'num', min: 0, max: 8, int: true } },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.id)
      if (!s?.card) return 'Only inserted scenes have their own layout.'
      return ownerLocks(s, 'edit') ? 'That scene is kept fixed by the app.' : null
    },
    apply: (d, a) => {
      setScenePanels(arr(d), a.id as string, a.cols && a.rows ? { kind: 'grid', cols: a.cols as number, rows: a.rows as number } : null)
      return fx(0, 0, 1, 'Changes a scene layout')
    }
  },
  {
    name: 'scene.duplicate',
    destructive: false,
    description: 'Copy an inserted scene (with its clips, texts and overlays) right after itself. Generated scenes cannot be copied.',
    target: 'project',
    params: { id: ID },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.id)
      if (!s?.card) return 'Only inserted scenes can be copied.'
      return ownerLocks(s, 'edit') ? 'That scene is kept fixed by the app.' : null
    },
    apply: (d, a) => {
      if (!duplicateScene(arr(d), a.id as string)) throw new Error('The scene cannot be copied.')
      return fx(1, 0, 0, 'Copies a scene')
    }
  },
  {
    name: 'scene.rename',
    destructive: false,
    description: 'Give an inserted scene a name (empty clears it). Display only.',
    target: 'project',
    params: { id: ID, name: { t: 'str', max: 200 } },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.id)
      if (!s?.card) return 'Only inserted scenes can be named.'
      return ownerLocks(s, 'edit') ? 'That scene is kept fixed by the app.' : null
    },
    apply: (d, a) => {
      const s = arr(d).scenes.find((x) => x.id === a.id)!
      const name = cleanPanelName(a.name)
      if (name) s.name = name
      else delete s.name
      return fx(0, 0, 1, 'Renames a scene')
    }
  },
  {
    name: 'panel.rename',
    destructive: false,
    description: 'Give a panel a name (empty clears it). Display only.',
    target: 'project',
    params: { panel: { t: 'num', min: 0, max: 63, int: true }, name: { t: 'str', max: 200 } },
    risk: () => 'safe',
    check: (p, a) => ((a.panel as number) < Math.max(p.panels.length, p.render.layout) ? null : 'That panel is not there.'),
    apply: (d, a) => {
      setPanelName(d as never, a.panel as number, a.name)
      return fx(0, 0, 1, 'Renames a panel')
    }
  },
  {
    name: 'panel.add',
    destructive: false,
    description: 'Add one panel to the montage layout (at most 64). Existing scenes keep their panels; an unedited arrangement is regenerated.',
    target: 'project',
    params: {},
    risk: () => 'safe',
    check: (p) => addRefusal(p),
    apply: (d) => {
      addPanel(d as Project)
      return fx(1, 0, 0, 'Adds 1 panel')
    }
  },
  {
    name: 'scene.addPanel',
    destructive: false,
    description:
      'Give one scene an extra, empty panel (the scene gets a custom layout; other scenes are unchanged). In a generated scene put `panel.add` before it in the same batch. Optional x, y, w, h (fractions 0..1 of the frame) place it; omit all four for a free place.',
    target: 'project',
    params: {
      id: ID,
      x: { t: 'num', min: 0, max: 1, optional: true },
      y: { t: 'num', min: 0, max: 1, optional: true },
      w: { t: 'num', min: 0.001, max: 1, optional: true },
      h: { t: 'num', min: 0.001, max: 1, optional: true },
      keepCurrent: { t: 'bool', optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => {
      const given = ['x', 'y', 'w', 'h'].filter((k) => a[k] !== undefined).length
      if (given !== 0 && given !== 4) return 'Give all of x, y, w and h, or none of them.'
      if (given && (a.x as number) + (a.w as number) > 1.0001) return 'The panel would go past the right edge.'
      if (given && (a.y as number) + (a.h as number) > 1.0001) return 'The panel would go past the bottom edge.'
      return sceneAddRefusal(p, a.id)
    },
    apply: (d, a) => {
      const [W, H] = parseResolution(d.render.resolution)
      const rect = a.x !== undefined ? { x: Math.round((a.x as number) * W), y: Math.round((a.y as number) * H), w: Math.round((a.w as number) * W), h: Math.round((a.h as number) * H) } : null
      addScenePanel(d as Project, a.id as string, rect, a.keepCurrent === true)
      return fx(1, 0, 1, 'Adds 1 panel to a scene')
    }
  },
  {
    name: 'panel.remove',
    destructive: true,
    description: 'Remove a panel from the montage layout: its clips, texts and overlays go; the panels after it move up one number. Media files are never touched.',
    target: 'project',
    params: { panel: { t: 'num', min: 0, max: 63, int: true } },
    risk: () => 'review',
    check: (p, a) => removeRefusal(p, a.panel as number),
    apply: (d, a) => {
      const plan = removePanel(d as Project, a.panel as number)
      return fx(0, 1 + plan.clips + plan.texts + plan.overlays, plan.mirrors, `Removes 1 panel${plan.clips ? ` and ${plan.clips} clip${plan.clips === 1 ? '' : 's'}` : ''}`)
    }
  },
  {
    name: 'panel.duplicate',
    destructive: false,
    description: 'Copy a panel to a new last panel: its settings, media assignments and, in each scene that has it, its clips and effects. The copy is named "<name> copy" and placed offset from the original.',
    target: 'project',
    params: { panel: { t: 'num', min: 0, max: 63, int: true } },
    risk: () => 'safe',
    check: (p, a) => duplicateRefusal(p, a.panel as number),
    apply: (d, a) => {
      duplicatePanel(d as Project, a.panel as number)
      return fx(1, 0, 0, 'Duplicates 1 panel')
    }
  },
  {
    name: 'panel.restack',
    destructive: false,
    description:
      'Change which overlapping panel of one scene is in front: `how` is "forward" or "backward" (past the next overlapping panel) or "front" or "back" (past all overlapping ones). `panel` is the scene panel id. Only that scene changes; texts and overlays stay above all panels.',
    target: 'project',
    params: { scene: ID, panel: ID, how: { t: 'str', oneOf: ['forward', 'backward', 'front', 'back'] } },
    risk: () => 'safe',
    check: (p, a) => restackWhy(p, a.scene as string, a.panel as string, a.how as Restack) ?? null,
    apply: (d, a) => {
      restackPanel(d as Project, a.scene as string, a.panel as string, a.how as Restack)
      return fx(0, 0, 1, 'Changes the stacking order of a panel')
    }
  },
  {
    name: 'panel.setEdges',
    destructive: false,
    description:
      'Change the border, rounded corners and shadow of one panel in one scene (`panel` is the scene panel id; sizes are pixels at the output size). Border: `borderW` (0 removes it), `borderColor` (#rrggbb), `borderOpacity` 0-1. `radius` rounds the corners (0 = square; the picture and border are clipped). Shadow: `shadow` false removes it; `shadowX`, `shadowY` (offset), `shadowBlur`, `shadowColor`, `shadowOpacity` set it (giving any of them turns it on). Fields not given stay as they are.',
    target: 'project',
    params: {
      scene: ID,
      panel: ID,
      borderW: { t: 'num', min: 0, max: MAX_BORDER, int: true, optional: true },
      borderColor: { t: 'str', max: 7, optional: true },
      borderOpacity: { t: 'num', min: 0, max: 1, optional: true },
      radius: { t: 'num', min: 0, max: MAX_RADIUS, int: true, optional: true },
      shadow: { t: 'bool', optional: true },
      shadowX: { t: 'num', min: -MAX_SHADOW_OFFSET, max: MAX_SHADOW_OFFSET, int: true, optional: true },
      shadowY: { t: 'num', min: -MAX_SHADOW_OFFSET, max: MAX_SHADOW_OFFSET, int: true, optional: true },
      shadowBlur: { t: 'num', min: 0, max: MAX_SHADOW_BLUR, int: true, optional: true },
      shadowColor: { t: 'str', max: 7, optional: true },
      shadowOpacity: { t: 'num', min: 0, max: 1, optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => edgesRefusal(p, a),
    apply: (d, a) => {
      const panel = sceneOf(d as Project, a.scene)?.panels.find((x) => x.id === a.panel)
      if (!panel) return fx(0, 0, 0, 'No change')
      setEdges(panel, edgesPatch(panel, a))
      arr(d).edited = true
      return fx(0, 0, 1, 'Changes the border, corners or shadow of a panel')
    }
  },
  {
    name: 'panel.setBackground',
    destructive: false,
    description:
      'Change the background behind one panel\'s picture in one scene (`panel` is the scene panel id): it shows in the bars of a Fit picture and in an empty panel. `kind` is "none" (the montage background shows, the default), "color" (`color` #rrggbb) or "media" (`media` is the id of a picture, GIF or video in the project\'s extra media; a video loops, muted). `opacity` 0-1 lays it over the scene colour. Fields not given stay as they are.',
    target: 'project',
    params: {
      scene: ID,
      panel: ID,
      kind: { t: 'str', oneOf: ['none', 'color', 'media'], optional: true },
      color: { t: 'str', max: 7, optional: true },
      media: { t: 'str', max: 200, optional: true },
      opacity: { t: 'num', min: 0, max: 1, optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.scene)
      if (!s) return 'That scene is not in the project.'
      const panel = s.panels.find((x) => x.id === a.panel)
      if (!panel) return 'That panel is not in this scene.'
      if (ownerLocks(s, 'edit')) return 'This scene is kept fixed by the app.'
      const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
      if (locked) return locked
      if (a.color !== undefined && !cleanColor(a.color)) return 'color must be a colour like #ff8800.'
      if (a.media !== undefined && !(p.layerMedia ?? []).some((m) => m.id === a.media)) return 'That file is not in the project\'s extra media.'
      return null
    },
    apply: (d, a) => {
      const panel = sceneOf(d as Project, a.scene)?.panels.find((x) => x.id === a.panel)
      if (!panel) return fx(0, 0, 0, 'No change')
      setPanelBg(panel, bgPatch(panel, a))
      arr(d).edited = true
      return fx(0, 0, 1, 'Changes the background of a panel')
    }
  },
  {
    name: 'panel.copyBackground',
    destructive: false,
    description: 'Give the other panels the background of one panel (`panel` is the scene panel id): `to` is "scene" (every panel of that scene) or "project" (every panel of every scene). Scenes the app keeps fixed are skipped.',
    target: 'project',
    params: { scene: ID, panel: ID, to: { t: 'str', oneOf: ['scene', 'project'] } },
    risk: (a) => (a.to === 'project' ? 'review' : 'safe'),
    check: (p, a) => (sceneOf(p, a.scene)?.panels.some((x) => x.id === a.panel) ? null : 'That panel is not in this scene.'),
    apply: (d, a) => {
      const n = copyPanelBg(arr(d), a.scene as string, a.panel as string, a.to as 'scene' | 'project')
      return fx(0, 0, n, `Copies the panel background to ${n} panel(s)`)
    }
  },
  {
    name: 'panel.copyEdges',
    destructive: false,
    description: 'Give the other panels the border, rounded corners and shadow of one panel (`panel` is the scene panel id): `to` is "scene" (every panel of that scene) or "project" (every panel of every scene). Scenes the app keeps fixed are skipped.',
    target: 'project',
    params: { scene: ID, panel: ID, to: { t: 'str', oneOf: ['scene', 'project'] } },
    risk: (a) => (a.to === 'project' ? 'review' : 'safe'),
    check: (p, a) => (sceneOf(p, a.scene)?.panels.some((x) => x.id === a.panel) ? null : 'That panel is not in this scene.'),
    apply: (d, a) => {
      const n = copyEdges(arr(d), a.scene as string, a.panel as string, a.to as 'scene' | 'project')
      return fx(0, 0, n, `Copies the panel look to ${n} panel(s)`)
    }
  },
  {
    name: 'panel.move',
    destructive: false,
    description: 'Give a panel another number: its settings, media, clips, texts and overlays go with it and the panels in between shift by one. Nothing is deleted.',
    target: 'project',
    params: { panel: { t: 'num', min: 0, max: 63, int: true }, to: { t: 'num', min: 0, max: 63, int: true } },
    risk: () => 'safe',
    check: (p, a) => moveRefusal(p, a.panel as number, a.to as number),
    apply: (d, a) => {
      const scenes = movePanel(d as Project, a.panel as number, a.to as number)
      return fx(0, 0, 1 + scenes, 'Moves a panel')
    }
  },
  {
    name: 'media.mergeDuplicates',
    destructive: true,
    description: 'Merge duplicate entries of the project media list into one: clips of the removed entries use the kept one. Only project entries are removed; no file is deleted.',
    target: 'project',
    params: { keep: ID, remove: { t: 'strs', max: 500 } },
    risk: () => 'review',
    check: (p, a) => mergeRefusal(p, { keep: a.keep as string, remove: a.remove as string[] }),
    apply: (d, a) => {
      const r = mergeMedia(d as Project, { keep: a.keep as string, remove: a.remove as string[] })
      return fx(0, r.removed, r.clips, `Merges ${r.removed} duplicate item${r.removed === 1 ? '' : 's'} (${r.clips} clip${r.clips === 1 ? '' : 's'} now use the kept one)`)
    }
  },
  {
    name: 'text.addTitle',
    destructive: false,
    description: 'Add a title over the whole picture.',
    target: 'project',
    params: { text: { t: 'str', max: 2000 }, start: SEC, seconds: { t: 'num', min: 0.1, max: 3600 } },
    risk: () => 'safe',
    apply: (d, a) => {
      const A = arr(d)
      const texts = A.texts ?? []
      const t: TextScript = {
        id: newTextId(texts),
        name: 'Title',
        kind: 'title',
        target: 'frame',
        start: a.start as number,
        span: a.seconds as number,
        ...TEXT_PLACEMENTS[0].box,
        blocks: [{ id: 'b1', text: a.text as string }],
        perBlock: a.seconds as number,
        gap: 0,
        style: TITLE_STYLE
      }
      A.texts = [...texts, t] as never
      return fx(1, 0, 0, 'Adds 1 title')
    }
  },
  {
    name: 'text.addCaptions',
    destructive: false,
    description:
      'Add automatic captions from a speech transcript as one editable subtitle text over the whole picture. `srt` is the transcript as SRT (times from the start of the source); `offset` shifts it onto the montage. `asset`, `source`, `lang` and `by` record where it came from, so it is marked out of date if the source analysis changes.',
    target: 'project',
    params: {
      srt: { t: 'str', max: 400_000 },
      offset: { t: 'num', min: -86_400, max: 86_400, optional: true },
      name: { t: 'str', max: 120, optional: true },
      asset: ID,
      source: { t: 'str', max: 200 },
      lang: { t: 'str', max: 16 },
      by: { t: 'str', max: 80 }
    },
    risk: () => 'safe',
    check: (_p, a) => (parseSrt(a.srt as string).blocks.length ? null : 'There are no readable captions in that transcript.'),
    apply: (d, a) => {
      const A = arr(d)
      const texts = A.texts ?? []
      const off = (a.offset as number | undefined) ?? 0
      const blocks = parseSrt(a.srt as string)
        .blocks.map((b) => ({ ...b, at: Math.max(0, (b.at ?? 0) + off) }))
        .filter((b) => (b.at ?? 0) + (b.duration ?? 0) > 0)
      const ids = blockIds(blocks.length)
      const t: TextScript = {
        id: newTextId(texts),
        name: (a.name as string | undefined) || 'Captions',
        kind: 'script',
        target: 'frame',
        start: 0,
        ...TEXT_PLACEMENTS[3].box,
        blocks: blocks.map((b, i) => ({ ...b, id: ids[i] })),
        perBlock: 3,
        gap: 0,
        style: SUBTITLE_STYLE,
        captions: { asset: a.asset as string, source: a.source as string, lang: a.lang as string, by: a.by as string }
      }
      A.texts = [...texts, t] as never
      return fx(1, 0, 0, `Adds captions (${blocks.length} lines)`)
    }
  },
  {
    name: 'text.update',
    destructive: false,
    description: 'Change a text: its words (first block), start, length or name. `start`/`seconds` set values; `startBy`/`secondsBy` move or lengthen by that many seconds (use these for "later", "longer").',
    target: 'project',
    params: {
      id: ID,
      text: { t: 'str', max: 2000, optional: true },
      start: { ...SEC, optional: true },
      startBy: DELTA(86_400),
      seconds: { t: 'num', min: 0.1, max: 3600, optional: true },
      secondsBy: DELTA(3600),
      name: { t: 'str', max: 120, optional: true }
    },
    risk: () => 'safe',
    check: (p, a) => {
      const t = arr(p).texts?.find((x) => x.id === a.id)
      if (!t) return 'That text is not there.'
      if (a.start !== undefined && a.startBy !== undefined) return 'Give either start or startBy, one of them.'
      if (a.seconds !== undefined && a.secondsBy !== undefined) return 'Give either seconds or secondsBy, one of them.'
      return t.locked ? 'That text is locked.' : null
    },
    apply: (d, a) => {
      const t = arr(d).texts!.find((x) => x.id === a.id)!
      const facts: string[] = []
      if (a.text !== undefined && t.blocks[0]) t.blocks[0].text = a.text as string
      if (a.start !== undefined || a.startBy !== undefined) {
        const before = t.start
        t.start = resolve(a, 'start', 'startBy', before, 0, 86_400)
        if (t.start !== before) facts.push(`Text start: ${sec1(before)} -> ${sec1(t.start)}`)
      }
      if (a.seconds !== undefined || a.secondsBy !== undefined) {
        const before = t.span ?? 0
        const after = resolve(a, 'seconds', 'secondsBy', before, 0.1, 3600)
        t.span = after
        if (after !== before) facts.push(`Text length: ${sec1(before)} -> ${sec1(after)}`)
      }
      if (a.name !== undefined) t.name = a.name as string
      return { ...fx(0, 0, 1, 'Changes 1 text'), ...(facts.length ? { facts } : {}) }
    }
  },
  {
    name: 'text.remove',
    destructive: true,
    description: 'Remove a text.',
    target: 'project',
    params: { id: ID },
    risk: () => 'review',
    check: (p, a) => {
      const t = arr(p).texts?.find((x) => x.id === a.id)
      return !t ? 'That text is not there.' : t.locked ? 'That text is locked.' : null
    },
    apply: (d, a) => {
      const A = arr(d)
      const left = A.texts!.filter((x) => x.id !== a.id)
      if (left.length) A.texts = left as never
      else delete A.texts

      return fx(0, 1, 0, 'Removes 1 text')
    }
  },
  {
    name: 'audio.setGain',
    destructive: false,
    description: 'Set the volume (dB) of a music/audio track: `gain` sets it, `gainBy` raises (positive) or lowers (negative) it by that many dB.',
    target: 'project',
    params: { id: ID, gain: { t: 'num', min: -60, max: 24, optional: true }, gainBy: DELTA(84) },
    risk: () => 'safe',
    check: (p, a) => (p.audio.some((t) => t.id === a.id) ? exactlyOne(a, 'gain', 'gainBy') : 'That track is not there.'),
    apply: (d, a) => {
      const track = d.audio.find((t) => t.id === a.id)!
      const before = track.gain ?? 0
      const after = resolve(a, 'gain', 'gainBy', before, -60, 24)
      track.gain = after
      return { ...fx(0, 0, 1, 'Changes a track volume'), facts: [`Music volume: ${db1(before)} -> ${db1(after)}`] }
    }
  },
  ...backgroundDefs(),
  ...keyframeDefs(),
  ...kenBurnsDefs(),
  ...panelMotionDefs(),
  ...markerDefs(),
  ...sfxDefs(),
  ...lyricDefs(),
  ...subclipDefs(),
  ...sceneApplyDefs(),
  {
    name: 'project.notes.set',
    destructive: false,
    description: 'Replace the project notes (free planning text saved with the project, never exported into the video). Empty text clears them. Send the whole new text.',
    target: 'project',
    params: { text: { t: 'str', max: NOTES_MAX, empty: true } },
    risk: () => 'safe',
    apply: (d, a) => {
      const text = cleanNotes(a.text)
      if (text) d.notes = text
      else delete d.notes
      return fx(0, 0, 1, text ? 'Changes the project notes' : 'Clears the project notes')
    }
  },
  ...pasteDefs()
]

/** The stack of background layers of a scope ('project' or a scene id): see `bgLayers.ts`. */
function backgroundDefs(): OpDef[] {
  const SCOPE = { t: 'str', max: 120 } as const
  const COLOR = { t: 'str', max: 7, optional: true } as const
  const OPACITY = { t: 'num', min: 0, max: 1, optional: true } as const
  const FRAC = { t: 'num', min: 0, max: 1, optional: true } as const
  const BLEND = { t: 'str', oneOf: BLEND_MODES, optional: true } as const
  const holder = (p: Project | Draft<Project>, scope: unknown): { effects?: EffectScopes } | undefined =>
    scope === 'project' ? (p.render as unknown as { effects?: EffectScopes }) : (arr(p).scenes.find((s) => s.id === scope) as { effects?: EffectScopes } | undefined)
  /** The scope's own layers; a scene that inherits starts from the project's (what it shows now). */
  const stack = (p: Project | Draft<Project>, scope: unknown): BackgroundRule[] => {
    const own = holder(p, scope)?.effects?.background
    if (own && own.mode !== 'inherit') return own.mode === 'override' ? layerList(own) : []
    return scope === 'project' ? [] : layerList((p.render as unknown as { effects?: EffectScopes }).effects?.background)
  }
  const save = (d: Draft<Project>, scope: unknown, list: BackgroundRule[]): void => {
    const h = holder(d, scope)!
    h.effects = { ...(h.effects ?? {}), background: fromList(JSON.parse(JSON.stringify(list)) as BackgroundRule[]) }
  }
  const hex = (c: unknown): boolean => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)
  const where = (p: Project, scope: unknown): string | null => (holder(p, scope) ? null : 'That scene is not there.')
  const known = (p: Project, id: unknown): boolean => (p.layerMedia ?? []).some((m) => m.id === id)
  const LOCKED = 'That layer is locked: unlock it first.'
  /** The areas of a split preset; `panels` follows the layout of the scene (the project scope: the first scene's). */
  const splitAreas = (p: Project | Draft<Project>, scope: unknown, preset: string): ReturnType<typeof presetAreas> => {
    if (preset !== 'panels') return presetAreas(preset as SplitPreset)
    const scene = arr(p).scenes.find((s) => s.id === scope) ?? arr(p).scenes[0]
    if (!scene) return []
    const [W, H] = parseResolution(p.render.resolution)
    return matchPanelAreas(scene.layout, W, H, gutterPx(p.render, W, H), scene.panels.length)
  }
  const pct = (o: number | undefined): string => `${Math.round((o ?? 1) * 100)}%`
  return [
    {
      name: 'background.addLayer',
      destructive: false,
      description: 'Add a background layer on top of the others in a scope (`scope` is "project" or a scene id): a colour (`color`, #rrggbb) or an extra file already in the project (`source`), with an optional opacity 0-1, blend (registered BlendMode from BLEND_MODES) and place (`at`, 0 is the bottom).',
      target: 'project',
      params: { scope: SCOPE, color: COLOR, source: { t: 'str', max: 120, optional: true }, opacity: OPACITY, blend: BLEND, at: { t: 'num', min: 0, max: MAX_BG_LAYERS, int: true, optional: true } },
      risk: () => 'safe',
      check: (p, a) => {
        const w = where(p, a.scope)
        if (w) return w
        if ((a.color === undefined) === (a.source === undefined)) return 'Give either a colour or a file, one of them.'
        if (a.color !== undefined && !hex(a.color)) return 'The colour must look like #rrggbb.'
        if (a.source !== undefined && !known(p, a.source)) return 'That file is not among the project background files.'
        return stack(p, a.scope).length >= MAX_BG_LAYERS ? `A scope holds at most ${MAX_BG_LAYERS} background layers.` : null
      },
      apply: (d, a) => {
        const list = stack(d, a.scope)
        const base = a.color !== undefined ? colorLayer(a.color as string) : mediaLayer(a.source as string)
        const layer = patchLayer(base, { opacity: a.opacity as number | undefined, blend: a.blend as BlendMode | undefined })
        const next = addLayerTo(list, layer, a.at as number | undefined)
        save(d, a.scope, next)
        return { ...fx(1, 0, 0, 'Adds a background layer'), facts: [`Background layers: ${list.length} -> ${next.length}`] }
      }
    },
    {
      name: 'background.removeLayer',
      destructive: true,
      description: 'Remove a background layer of a scope (`index` 0 is the bottom layer). Removing the last one switches the background off there.',
      target: 'project',
      params: { scope: SCOPE, index: { t: 'num', min: 0, max: MAX_BG_LAYERS, int: true } },
      risk: () => 'review',
      check: (p, a) => where(p, a.scope) ?? (stack(p, a.scope).length <= (a.index as number) ? 'That layer is not there.' : stack(p, a.scope)[a.index as number].locked ? LOCKED : null),
      apply: (d, a) => {
        const list = stack(d, a.scope)
        const next = removeLayerFrom(list, a.index as number)
        save(d, a.scope, next)
        return { ...fx(0, 1, 0, 'Removes a background layer'), facts: [`Background layers: ${list.length} -> ${next.length}`] }
      }
    },
    {
      name: 'background.moveLayer',
      destructive: false,
      description: 'Move a background layer of a scope to another place in the stack (`from` and `to` are positions, 0 is the bottom).',
      target: 'project',
      params: { scope: SCOPE, from: { t: 'num', min: 0, max: MAX_BG_LAYERS, int: true }, to: { t: 'num', min: 0, max: MAX_BG_LAYERS, int: true } },
      risk: () => 'safe',
      check: (p, a) => {
        const w = where(p, a.scope)
        if (w) return w
        const list = stack(p, a.scope)
        if ((a.from as number) >= list.length || (a.to as number) >= list.length) return 'That layer is not there.'
        return list[a.from as number].locked ? LOCKED : null
      },
      apply: (d, a) => {
        save(d, a.scope, moveLayerIn(stack(d, a.scope), a.from as number, a.to as number))
        return { ...fx(0, 0, 1, 'Moves a background layer'), facts: [`Background layer ${(a.from as number) + 1} -> place ${(a.to as number) + 1}`] }
      }
    },
    {
      name: 'background.setLayer',
      destructive: false,
      description: 'Change a background layer of a scope (`index` 0 is the bottom): opacity 0-1, blend, shown/hidden (`enabled`), its name (`name`; a blank one brings back the automatic name), a single colour (`color`), or locked (`locked`: a locked layer refuses other changes).',
      target: 'project',
      params: {
        scope: SCOPE,
        index: { t: 'num', min: 0, max: MAX_BG_LAYERS, int: true },
        opacity: OPACITY,
        blend: BLEND,
        enabled: { t: 'bool', optional: true },
        color: COLOR,
        name: { t: 'str', max: 40, optional: true },
        locked: { t: 'bool', optional: true },
        areaX: FRAC,
        areaY: FRAC,
        areaW: FRAC,
        areaH: FRAC,
        fullFrame: { t: 'bool', optional: true },
        fit: { t: 'str', oneOf: ['fill', 'fit', 'blur', 'stretch'], optional: true }
      },
      risk: () => 'safe',
      check: (p, a) => {
        const w = where(p, a.scope)
        if (w) return w
        const list = stack(p, a.scope)
        if (list.length <= (a.index as number)) return 'That layer is not there.'
        const box = [a.areaX, a.areaY, a.areaW, a.areaH]
        if (box.some((v) => v !== undefined) && box.some((v) => v === undefined)) return 'Give all four of areaX, areaY, areaW and areaH, or none.'
        if (box.every((v) => v !== undefined) && a.fullFrame) return 'Give an area or fullFrame, not both.'
        const edits = a.opacity !== undefined || a.blend !== undefined || a.enabled !== undefined || a.color !== undefined || a.name !== undefined || box[0] !== undefined || a.fullFrame !== undefined || a.fit !== undefined
        if (!edits && a.locked === undefined) return 'Give something to change.'
        if (edits && list[a.index as number].locked && a.locked !== false) return LOCKED
        return a.color !== undefined && !hex(a.color) ? 'The colour must look like #rrggbb.' : null
      },
      apply: (d, a) => {
        const list = stack(d, a.scope)
        const i = a.index as number
        const before = list[i]
        const area = a.areaX !== undefined ? { x: a.areaX as number, y: a.areaY as number, w: a.areaW as number, h: a.areaH as number } : a.fullFrame ? null : undefined
        let layer = patchLayer(before, { opacity: a.opacity as number | undefined, blend: a.blend as BlendMode | undefined, enabled: a.enabled as boolean | undefined, name: a.name as string | undefined, locked: a.locked as boolean | undefined, area, fit: a.fit as BgFit | undefined })
        if (a.color !== undefined) layer = { ...layer, pick: 'single', options: [{ kind: 'color', color: (a.color as string).toLowerCase() }] }
        save(d, a.scope, list.map((l, k) => (k === i ? layer : l)))
        const facts = a.opacity !== undefined ? [`Layer ${i + 1} opacity: ${pct(before.opacity)} -> ${pct(layer.opacity)}`] : undefined
        return { ...fx(0, 0, 1, 'Changes a background layer'), ...(facts ? { facts } : {}) }
      }
    },
    {
      name: 'background.split',
      destructive: false,
      description:
        'Split the background into areas next to each other (`scope` is "project" or a scene id): `preset` is cols2 (2 vertical halves), rows2 (2 horizontal halves), cols3, rows3, grid2x2, largeLeft2 (1 large + 2 small) or panels (one area per panel cell of the scene). Layer `index` (default 0, the bottom) becomes the first area and a colour layer is added for each further one.',
      target: 'project',
      params: { scope: SCOPE, preset: { t: 'str', oneOf: [...SPLIT_PRESETS, 'panels'] }, index: { t: 'num', min: 0, max: MAX_BG_LAYERS, int: true, optional: true } },
      risk: () => 'safe',
      check: (p, a) => {
        const w = where(p, a.scope)
        if (w) return w
        const list = stack(p, a.scope)
        const at = (a.index as number | undefined) ?? 0
        if (list.length && at >= list.length) return 'That layer is not there.'
        if (list[at]?.locked) return LOCKED
        const n = splitAreas(p, a.scope, a.preset as string).length
        if (n < 2) return 'That layout has fewer than two panels to match.'
        return Math.max(list.length, 1) + n - 1 > MAX_BG_LAYERS ? `A scope holds at most ${MAX_BG_LAYERS} background layers.` : null
      },
      apply: (d, a) => {
        const list = stack(d, a.scope)
        const base = (d.render.background ?? '#000000').toLowerCase()
        const areas = splitAreas(d, a.scope, a.preset as string)
        const done = splitLayers(list.length ? list : [colorLayer(base)], (a.index as number | undefined) ?? 0, areas, base)
        save(d, a.scope, done.list)
        return { ...fx(Math.max(0, done.list.length - list.length), 0, 1, 'Splits the background into areas'), facts: [`Background areas: ${areas.length}`] }
      }
    }
  ]
}

/** Paste Attributes (ED-PA): see `pasteAttributes.ts`. One op for any number of targets, so one undo step. */
function pasteDefs(): OpDef[] {
  const env = (p: Project | Draft<Project>) => ({ arrangement: arr(p), media: p.media, fps: p.render.fps })
  return [
    {
      name: 'attributes.paste',
      destructive: false,
      description:
        'Paste Attributes: copy chosen attributes of one item onto many items of the same kind, in one step. `kind` is clip, panel or text. `source` names the item (clip: "scene/panel/clip", panel: "scene/panel", text: its id); `targets` the items to change (same form). `groups` lists what to copy: transform (position, scale, rotation, crop), opacity, effects, audio (videos), speed (videos), textStyle (texts), keyframes (all animation). Only groups the source has are used; targets that cannot take any chosen group are skipped and left unchanged. Keyframe times follow each target\'s own start.',
      target: 'project',
      params: { kind: { t: 'str', oneOf: ATTR_KINDS }, source: ID, targets: { t: 'strs', max: 200 }, groups: { t: 'strs', max: 20 } },
      risk: (a) => bigger((a.targets as string[] | undefined)?.length ?? 0),
      check: (p, a) => {
        const plan = planPaste(env(p), a.kind as AttrKind, a.source as string, a.targets as string[], a.groups as string[])
        if ('error' in plan) return plan.error
        if (plan.targets.length) return null
        return plan.skipped[0] ? `Nothing can be pasted: ${plan.skipped[0].why}` : 'Choose at least one target.'
      },
      apply: (d, a) => {
        const kind = a.kind as AttrKind
        const e = env(d)
        const plan = planPaste(e, kind, a.source as string, a.targets as string[], a.groups as string[])
        if ('error' in plan) throw new Error(plan.error)
        const n = pasteAttributes(e, kind, a.source as string, plan)
        return { ...fx(0, 0, n, `Pastes attributes onto ${n} item(s)`), ...(plan.skipped.length ? { facts: [`Skipped: ${plan.skipped.length}`] } : {}) }
      }
    }
  ]
}

/** Keyframes (K1): see `keyframes.ts`. One batch is one undo step, so a drag of a key is one `keyframe.move`. */
function keyframeDefs(): OpDef[] {
  const KIND = { t: 'str', oneOf: ['clip', 'panel', 'layer', 'text', 'music'] } as const
  const TARGET = { kind: KIND, scene: { t: 'str', max: 120, optional: true }, panel: { t: 'str', max: 120, optional: true }, id: { t: 'str', max: 120, optional: true } } as const
  const PROP = { t: 'str', oneOf: KF_PROP_NAMES } as const
  const T = { t: 'num', min: 0, max: MAX_KEY_TIME } as const
  const VALUE = { t: 'num', min: -100_000, max: 100_000 } as const
  const EASING = {
    easing: { t: 'str', oneOf: EASING_KINDS, optional: true },
    x1: { t: 'num', min: 0, max: 1, optional: true },
    y1: { t: 'num', min: -2, max: 3, optional: true },
    x2: { t: 'num', min: 0, max: 1, optional: true },
    y2: { t: 'num', min: -2, max: 3, optional: true }
  } as const
  const target = (a: Args): KfTarget => ({ kind: a.kind as KfKind, scene: a.scene as string | undefined, panel: a.panel as string | undefined, id: a.id as string | undefined })
  const found = (p: Project | Draft<Project>, a: Args) => findKfHolder(arr(p), target(a))
  const easingOf = (a: Args): Easing => cleanEasing(a.easing === undefined ? { k: 'linear' } : { k: a.easing, b: [a.x1, a.y1, a.x2, a.y2] })
  const base = (p: Project, a: Args): string | null => {
    const kind = a.kind as KfKind
    const needsPlace = kind === 'clip' || kind === 'panel'
    if (needsPlace && (!a.scene || !a.panel)) return 'Give the scene and panel.'
    if (kind === 'clip' && !a.id) return 'Give the clip id.'
    if (!needsPlace && !a.id) return 'Give the id of the item.'
    const f = found(p, a)
    if (!f) return 'That item is not there.'
    if (f.locked) return 'That item is locked.'
    if (f.fixed) return 'That scene is kept fixed by the app.'
    if (!KF_ALLOWED[kind].includes(a.prop as KfProp)) return `A ${kind} has no animatable "${a.prop}".`
    if (a.easing === 'bezier' && [a.x1, a.y1, a.x2, a.y2].some((n) => n === undefined)) return 'A bezier easing needs x1, y1, x2 and y2.'
    return null
  }
  const keysOf = (d: Draft<Project>, a: Args): Keyframe[] => (found(d, a)!.holder.kf?.[a.prop as KfProp] ?? []) as Keyframe[]
  const store = (d: Draft<Project>, a: Args, keys: Keyframe[]): void => {
    const h = found(d, a)!.holder
    const map: KeyframeMap = { ...(h.kf ?? {}) }
    if (keys.length) map[a.prop as KfProp] = keys
    else delete map[a.prop as KfProp]
    if (Object.keys(map).length) h.kf = map as never
    else delete h.kf
  }
  const noKey = 'There is no keyframe at that time.'
  return [
    {
      name: 'keyframe.add',
      destructive: false,
      description: 'Add a keyframe: the property (x, y, scale, rotation, opacity, cropX/Y/W/H, volume, fx) of a clip, panel, overlay (layer), text or music piece has `value` at `t` seconds from the item\'s start. `easing` (linear, in, out, inOut, hold, bezier + x1,y1,x2,y2) shapes the move to the next keyframe.',
      target: 'project',
      params: { ...TARGET, prop: PROP, t: T, value: VALUE, ...EASING },
      risk: () => 'safe',
      check: (p, a) => {
        const bad = base(p, a)
        if (bad) return bad
        const keys = found(p, a)!.holder.kf?.[a.prop as KfProp] ?? []
        if (keyIndex(keys, a.t as number) !== -1) return 'There is already a keyframe at that time: use keyframe.set.'
        return keys.length >= MAX_KEYS ? 'Too many keyframes on this property.' : null
      },
      apply: (d, a) => {
        const prop = a.prop as KfProp
        store(d, a, cleanKeys(prop, [...keysOf(d, a), { t: a.t, v: a.value, e: easingOf(a) }]))
        return fx(1, 0, 0, 'Adds 1 keyframe')
      }
    },
    {
      name: 'keyframe.set',
      destructive: false,
      description: 'Change the value and/or easing of the keyframe at `t` of a property.',
      target: 'project',
      params: { ...TARGET, prop: PROP, t: T, value: { ...VALUE, optional: true }, ...EASING },
      risk: () => 'safe',
      check: (p, a) => {
        const bad = base(p, a)
        if (bad) return bad
        if (a.value === undefined && a.easing === undefined) return 'Give a value or an easing.'
        return keyIndex(found(p, a)!.holder.kf?.[a.prop as KfProp], a.t as number) === -1 ? noKey : null
      },
      apply: (d, a) => {
        const keys = keysOf(d, a).map((k) => ({ ...k }))
        const k = keys[keyIndex(keys, a.t as number)]
        if (a.value !== undefined) k.v = a.value as number
        if (a.easing !== undefined) k.e = easingOf(a)
        store(d, a, cleanKeys(a.prop as KfProp, keys))
        return fx(0, 0, 1, 'Changes 1 keyframe')
      }
    },
    {
      name: 'keyframe.remove',
      destructive: false,
      description: 'Remove the keyframe at `t` of a property (the last one removed makes the property fixed again).',
      target: 'project',
      params: { ...TARGET, prop: PROP, t: T },
      risk: () => 'safe',
      check: (p, a) => base(p, a) ?? (keyIndex(found(p, a)!.holder.kf?.[a.prop as KfProp], a.t as number) === -1 ? noKey : null),
      apply: (d, a) => {
        const keys = keysOf(d, a)
        store(d, a, keys.filter((_, i) => i !== keyIndex(keys, a.t as number)).map((k) => ({ ...k })))
        return fx(0, 1, 0, 'Removes 1 keyframe')
      }
    },
    {
      name: 'keyframe.move',
      destructive: false,
      description: 'Move the keyframe at `t` to the time `to` (seconds from the item\'s start), optionally giving it a new `value`.',
      target: 'project',
      params: { ...TARGET, prop: PROP, t: T, to: T, value: { ...VALUE, optional: true } },
      risk: () => 'safe',
      check: (p, a) => {
        const bad = base(p, a)
        if (bad) return bad
        const keys = found(p, a)!.holder.kf?.[a.prop as KfProp]
        const i = keyIndex(keys, a.t as number)
        if (i === -1) return noKey
        return keyIndex(keys, a.to as number) !== -1 && i !== keyIndex(keys, a.to as number) ? 'There is already a keyframe at that time.' : null
      },
      apply: (d, a) => {
        const keys = keysOf(d, a).map((k) => ({ ...k }))
        const k = keys[keyIndex(keys, a.t as number)]
        k.t = a.to as number
        if (a.value !== undefined) k.v = a.value as number
        store(d, a, cleanKeys(a.prop as KfProp, keys))
        return fx(0, 0, 1, 'Moves 1 keyframe')
      }
    }
  ]
}

/**
 * Ken Burns (K3): pan and zoom as start/end crop keyframes of a clip (`kenBurns.ts`). Scopes like effects: the whole
 * project, a scene, a panel or one clip. Photos only unless `video` is true.
 */
function kenBurnsDefs(): OpDef[] {
  const SCOPE = { t: 'str', oneOf: ['project', 'scene', 'panel', 'clip'] } as const
  const WHERE = { scope: SCOPE, scene: { t: 'str', max: 120, optional: true }, panel: { t: 'str', max: 120, optional: true }, id: { t: 'str', max: 120, optional: true } } as const
  const R = { t: 'num', min: 0, max: 1 } as const
  type Hit = { scene: string; panel: string; id: string; duration: number; locked: boolean }
  const hits = (p: Project | Draft<Project>, a: Args): Hit[] | string => {
    const A = arr(p)
    const scope = a.scope as string
    const scenes = scope === 'project' ? A.scenes : A.scenes.filter((s) => s.id === a.scene)
    if (scope !== 'project' && !scenes.length) return 'That scene is not there.'
    if (scope === 'panel' && !scenes[0].panels.some((x) => x.id === a.panel)) return 'That panel is not there.'
    const out: Hit[] = []
    for (const s of scenes)
      for (const pa of s.panels) {
        if ((scope === 'panel' || scope === 'clip') && pa.id !== a.panel) continue
        for (const c of pa.clips) {
          if (scope === 'clip' && c.id !== a.id) continue
          if (!c.sourceId) continue
          const kind = p.media.find((m) => m.id === c.sourceId)?.kind
          if (!a.video && kind !== 'image') continue
          if (a.video && kind !== 'image' && kind !== 'video' && kind !== 'gif') continue
          out.push({ scene: s.id, panel: pa.id, id: c.id, duration: c.duration, locked: !!s.card?.owner?.lock.includes('edit') })
        }
      }
    if (scope === 'clip' && !out.length) return 'That clip is not there, or it is not a photo (set video to include videos).'
    return out
  }
  const base = (p: Project, a: Args): string | null => {
    if ((a.scope === 'scene' || a.scope === 'panel' || a.scope === 'clip') && !a.scene) return 'Give the scene.'
    if ((a.scope === 'panel' || a.scope === 'clip') && !a.panel) return 'Give the panel.'
    if (a.scope === 'clip' && !a.id) return 'Give the clip id.'
    const h = hits(p, a)
    if (typeof h === 'string') return h
    if (h.some((x) => x.locked)) return 'A scene in that scope is kept fixed by the app.'
    return null
  }
  const put = (d: Draft<Project>, h: Hit, keys: KeyframeMap | null): void => {
    const holder = findKfHolder(arr(d), { kind: 'clip', scene: h.scene, panel: h.panel, id: h.id })!.holder
    const map: KeyframeMap = { ...(holder.kf ?? {}) }
    for (const k of ['cropX', 'cropY', 'cropW', 'cropH'] as const) delete map[k]
    if (keys) Object.assign(map, keys)
    if (Object.keys(map).length) holder.kf = map as never
    else delete holder.kf
  }
  return [
    {
      name: 'kenburns.apply',
      destructive: false,
      description:
        'Pan and zoom (Ken Burns) on photos: each gets a start and an end framing inside its picture, eased in and out. `scope` is project, scene, panel or clip (give scene / panel / id as the scope needs). `mode` is auto (a stable random pick per clip: zoom in, zoom out or pan), in, out or pan; `amount` 0-0.3 is how much of the picture the zoom cuts away; `seed` changes the random picks; `video` true includes videos and GIFs.',
      target: 'project',
      params: { ...WHERE, mode: { t: 'str', oneOf: KB_MODES }, amount: { t: 'num', min: 0, max: KB_MAX_AMOUNT, optional: true }, seed: { t: 'num', min: 0, max: 1_000_000, int: true, optional: true }, video: { t: 'bool', optional: true }, easing: { t: 'str', oneOf: ['linear', 'in', 'out', 'inOut'], optional: true } },
      risk: () => 'safe',
      check: (p, a) => {
        const bad = base(p, a)
        if (bad) return bad
        return (hits(p, a) as Hit[]).length ? null : 'There is no photo in that scope.'
      },
      apply: (d, a) => {
        const list = hits(d, a) as Hit[]
        for (const h of list) {
          const { from, to } = kenBurnsRects(a.mode as KbMode, (a.amount as number | undefined) ?? KB_DEFAULT_AMOUNT, (a.seed as number | undefined) ?? 1, h.id)
          put(d, h, kenBurnsKeys(from, to, h.duration, (a.easing as 'linear' | 'in' | 'out' | 'inOut' | undefined) ?? 'inOut'))
        }
        return fx(0, 0, list.length, `Pan and zoom on ${list.length} clip${list.length === 1 ? '' : 's'}`)
      }
    },
    {
      name: 'kenburns.set',
      destructive: false,
      description:
        'Set the start and end framing of one clip by hand: x, y, w, h (0-1 of the picture) for the start (`x0`..`h0`) and the end (`x1`..`h1`). A framing is moved inside the picture if it sticks out.',
      target: 'project',
      params: { scene: ID, panel: ID, id: ID, x0: R, y0: R, w0: R, h0: R, x1: R, y1: R, w1: R, h1: R, easing: { t: 'str', oneOf: ['linear', 'in', 'out', 'inOut'], optional: true } },
      risk: () => 'safe',
      check: (p, a) => base(p, { ...a, scope: 'clip', video: true }),
      apply: (d, a) => {
        const h = (hits(d, { ...a, scope: 'clip', video: true }) as Hit[])[0]
        put(d, h, kenBurnsKeys({ x: a.x0 as number, y: a.y0 as number, w: a.w0 as number, h: a.h0 as number }, { x: a.x1 as number, y: a.y1 as number, w: a.w1 as number, h: a.h1 as number }, h.duration, (a.easing as 'linear' | 'in' | 'out' | 'inOut' | undefined) ?? 'inOut'))
        return fx(0, 0, 1, 'Sets the pan and zoom of a clip')
      }
    },
    {
      name: 'kenburns.clear',
      destructive: false,
      description: 'Remove pan and zoom (the crop animation) from the photos of a scope. `video` true includes videos and GIFs.',
      target: 'project',
      params: { ...WHERE, video: { t: 'bool', optional: true } },
      risk: () => 'safe',
      check: (p, a) => base(p, a),
      apply: (d, a) => {
        const list = hits(d, a) as Hit[]
        for (const h of list) put(d, h, null)
        return fx(0, list.length, 0, `Removes pan and zoom from ${list.length} clip${list.length === 1 ? '' : 's'}`)
      }
    }
  ]
}

/**
 * Panel / layout motion (M2): write entrance/exit/morph recipes onto ScenePanel.kf (K1). Same sampler
 * as transform.affine; stacking (G2) and borders (G3) stay on the layout cell.
 */
function panelMotionDefs(): OpDef[] {
  const PRESET = { t: 'str', oneOf: PANEL_MOTION_PRESETS } as const
  const EASING = { t: 'str', oneOf: ['linear', 'in', 'out', 'inOut'], optional: true } as const
  const sceneOf = (p: Project | Draft<Project>, id: unknown): Scene | undefined =>
    typeof id === 'string' ? arr(p).scenes.find((s) => s.id === id) : undefined
  const locked = (s: Scene): boolean => !!s.card?.owner?.lock.includes('edit')
  return [
    {
      name: 'panelMotion.apply',
      destructive: false,
      description:
        'Apply a panel entrance or exit recipe (fade, slide, zoom, or combined) as scene-local keyframes on each panel of a scene. `phase` is enter (from scene start) or exit (toward scene end). `stagger` delays each panel in draw order. Writes x/y/scale/opacity keys only (crop and other keys stay).',
      target: 'project',
      params: {
        scene: ID,
        phase: { t: 'str', oneOf: ['enter', 'exit'] },
        preset: PRESET,
        duration: { t: 'num', min: 0, max: 30, optional: true },
        stagger: { t: 'num', min: 0, max: 5, optional: true },
        easing: EASING,
        panel: { t: 'str', max: 120, optional: true }
      },
      risk: () => 'safe',
      check: (p, a) => {
        const s = sceneOf(p, a.scene)
        if (!s) return 'That scene is not there.'
        if (locked(s)) return 'That scene is kept fixed by the app.'
        if (a.panel && !s.panels.some((x) => x.id === a.panel)) return 'That panel is not there.'
        if ((a.preset as string) === 'none') return 'Choose a motion preset (not none).'
        return null
      },
      apply: (d, a) => {
        const s = sceneOf(d, a.scene)!
        const phase = a.phase as 'enter' | 'exit'
        const preset = a.preset as PanelMotionPreset
        const duration = (a.duration as number | undefined) ?? PANEL_MOTION_DEFAULT_DURATION
        const stagger = (a.stagger as number | undefined) ?? PANEL_MOTION_DEFAULT_STAGGER
        const easing = (a.easing as PanelMotionEasing | undefined) ?? PANEL_MOTION_DEFAULT_EASING
        const order = drawOrder(s.panels)
        let n = 0
        order.forEach((pi, oi) => {
          const panel = s.panels[pi]
          if (a.panel && panel.id !== a.panel) return
          if (panel.mirrorOf !== null) return
          const keys = panelMotionKeys({
            preset,
            phase,
            sceneDuration: s.duration,
            duration,
            delay: staggerDelay(oi, stagger),
            easing
          })
          if (!keys) return
          panel.kf = mergePanelMotionKeys(panel.kf, keys) as never
          n++
        })
        return fx(0, 0, n, `Panel ${phase} (${preset}) on ${n} panel${n === 1 ? '' : 's'}`)
      }
    },
    {
      name: 'panelMotion.clear',
      destructive: false,
      description: 'Remove panel motion keyframes (x, y, scale, rotation, opacity) from the panels of a scene. Crop and other keys stay. Optional `panel` limits to one panel.',
      target: 'project',
      params: { scene: ID, panel: { t: 'str', max: 120, optional: true } },
      risk: () => 'safe',
      check: (p, a) => {
        const s = sceneOf(p, a.scene)
        if (!s) return 'That scene is not there.'
        if (locked(s)) return 'That scene is kept fixed by the app.'
        if (a.panel && !s.panels.some((x) => x.id === a.panel)) return 'That panel is not there.'
        return null
      },
      apply: (d, a) => {
        const s = sceneOf(d, a.scene)!
        let n = 0
        for (const panel of s.panels) {
          if (a.panel && panel.id !== a.panel) continue
          if (!panel.kf) continue
          const next = clearPanelMotionKeys(panel.kf)
          if (next) panel.kf = next as never
          else delete panel.kf
          n++
        }
        return fx(0, n, 0, `Clears panel motion on ${n} panel${n === 1 ? '' : 's'}`)
      }
    },
    {
      name: 'panelMotion.setDefaults',
      destructive: false,
      description:
        'Set panel-motion defaults for a scene (`scope` scene) or the whole project (`scope` project): enter/exit presets, duration, stagger and easing. Recipes are applied with panelMotion.apply; this only stores the defaults. Pass preset none (or omit) to clear that side.',
      target: 'project',
      params: {
        scope: { t: 'str', oneOf: ['project', 'scene'] },
        scene: { t: 'str', max: 120, optional: true },
        enter: { t: 'str', oneOf: PANEL_MOTION_PRESETS, optional: true },
        exit: { t: 'str', oneOf: PANEL_MOTION_PRESETS, optional: true },
        duration: { t: 'num', min: 0, max: 30, optional: true },
        stagger: { t: 'num', min: 0, max: 5, optional: true },
        easing: EASING
      },
      risk: () => 'safe',
      check: (p, a) => {
        if (a.scope === 'scene') {
          if (!a.scene) return 'Give the scene.'
          const s = sceneOf(p, a.scene)
          if (!s) return 'That scene is not there.'
          if (locked(s)) return 'That scene is kept fixed by the app.'
        }
        return null
      },
      apply: (d, a) => {
        const next = cleanPanelMotionDefaults({
          enter: a.enter,
          exit: a.exit,
          duration: a.duration,
          stagger: a.stagger,
          easing: a.easing
        })
        if (a.scope === 'project') {
          if (next) d.panelMotion = next
          else delete d.panelMotion
          return fx(0, 0, 1, next ? 'Sets project panel-motion defaults' : 'Clears project panel-motion defaults')
        }
        const s = sceneOf(d, a.scene)!
        if (next) s.panelMotion = next
        else delete s.panelMotion
        return fx(0, 0, 1, next ? 'Sets scene panel-motion defaults' : 'Clears scene panel-motion defaults')
      }
    },
    {
      name: 'panelMotion.morphLayout',
      destructive: false,
      description:
        'Animate panels of a scene from previous rectangles into the current layout (rectangle morph with easing). `fromRects` is JSON: an array of {x,y,w,h} in 0..1 of the frame, one per panel index. Optional `toRects` same shape; omit to use the scene’s current layout. Writes x/y/scale keys on each source panel.',
      target: 'project',
      params: {
        scene: ID,
        fromRects: { t: 'str', max: 8000 },
        toRects: { t: 'str', max: 8000, optional: true },
        duration: { t: 'num', min: 0, max: 30, optional: true },
        stagger: { t: 'num', min: 0, max: 5, optional: true },
        easing: EASING
      },
      risk: () => 'safe',
      check: (p, a) => {
        const s = sceneOf(p, a.scene)
        if (!s) return 'That scene is not there.'
        if (locked(s)) return 'That scene is kept fixed by the app.'
        const parsed = parseRectList(a.fromRects, s.panels.length)
        if (typeof parsed === 'string') return parsed
        if (a.toRects) {
          const to = parseRectList(a.toRects, s.panels.length)
          if (typeof to === 'string') return to
        }
        return null
      },
      apply: (d, a) => {
        const s = sceneOf(d, a.scene)!
        const [W, H] = parseResolution(d.render.resolution)
        const gutter = gutterPx(d.render, W, H)
        const cur = panelRects(s.layout, W, H, gutter)
        const duration = (a.duration as number | undefined) ?? PANEL_MOTION_DEFAULT_DURATION
        const stagger = (a.stagger as number | undefined) ?? PANEL_MOTION_DEFAULT_STAGGER
        const easing = (a.easing as PanelMotionEasing | undefined) ?? PANEL_MOTION_DEFAULT_EASING
        const fromList = parseRectList(a.fromRects, s.panels.length) as FracRect[]
        const toList = a.toRects ? (parseRectList(a.toRects, s.panels.length) as FracRect[]) : null
        let n = 0
        const order = drawOrder(s.panels)
        order.forEach((pi, oi) => {
          const panel = s.panels[pi]
          if (panel.mirrorOf !== null) return
          const i = panel.index
          const fr = fromList[i]
          if (!fr) return
          const from = { x: fr.x * W, y: fr.y * H, w: fr.w * W, h: fr.h * H }
          const tr = toList?.[i]
          const destPx = cur[i] ?? cur[0]
          const to = tr ? { x: tr.x * W, y: tr.y * H, w: tr.w * W, h: tr.h * H } : destPx
          if (!to) return
          const keys = layoutMorphKeys(from, to, { duration, delay: staggerDelay(oi, stagger), easing })
          if (!keys) return
          panel.kf = mergePanelMotionKeys(panel.kf, keys) as never
          n++
        })
        return fx(0, 0, n, `Layout morph on ${n} panel${n === 1 ? '' : 's'}`)
      }
    }
  ]
}

type FracRect = { x: number; y: number; w: number; h: number }

/** Parse a JSON array of {x,y,w,h} fractions; error text or the list (length ≥ n). */
function parseRectList(raw: unknown, n: number): FracRect[] | string {
  if (typeof raw !== 'string' || !raw.length) return 'Give fromRects as JSON.'
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return 'fromRects / toRects must be valid JSON.'
  }
  if (!Array.isArray(parsed) || parsed.length < n) return `Give at least ${n} rectangles (one per panel index).`
  const out: FracRect[] = []
  for (let i = 0; i < n; i++) {
    const r = parsed[i] as Record<string, unknown>
    if (!r || typeof r !== 'object') return `Rectangle ${i} is invalid.`
    const x = r.x
    const y = r.y
    const w = r.w
    const h = r.h
    if (![x, y, w, h].every((v) => typeof v === 'number' && Number.isFinite(v))) return `Rectangle ${i} needs numeric x,y,w,h.`
    out.push({ x: x as number, y: y as number, w: w as number, h: h as number })
  }
  return out
}

/**
 * NF-3: one undoable apply of stored scene-detect cuts → additive subclips and/or timeline markers.
 * Cuts are passed as numeric texts (no MediaAnalysis in the window). Originals never re-encoded.
 */
function sceneApplyDefs(): OpDef[] {
  const MEDIA = { t: 'str', max: 120 } as const
  const MODE = { t: 'str', max: 16, oneOf: ['subclips', 'markers', 'both'] } as const
  const CUTS = { t: 'strs', max: 200 } as const
  const findMedia = (p: Project | Draft<Project>, id: unknown): MediaItem | undefined =>
    typeof id === 'string' ? p.media.find((m) => m.id === id) : undefined
  return [
    {
      name: 'scenes.apply',
      destructive: false,
      description:
        'Apply detected scene cuts as named source subclips on a project media item and/or montage markers at those times. `cuts` is a list of cut times in seconds (texts). `mode` is subclips, markers, or both. Additive only; the source file is never re-encoded or overwritten.',
      target: 'project',
      params: { mediaId: MEDIA, mode: MODE, cuts: CUTS },
      risk: () => 'safe',
      check: (p, a) => {
        if (!sceneApplyModeOk(a.mode)) return 'Choose subclips, markers, or both.'
        const cuts = parseSceneCutTimes(a.cuts)
        if (!cuts) return 'Give at least one scene-cut time.'
        const mode = a.mode as 'subclips' | 'markers' | 'both'
        if (mode === 'subclips' || mode === 'both') {
          const m = findMedia(p, a.mediaId)
          if (!m) return 'That media item is not in the project.'
          const r = applySceneSubclips(m.subclips as Subclip[] | undefined, cuts, m.naturalDuration)
          if (!r.ok && mode === 'subclips') return r.error
          if (!r.ok && mode === 'both') {
            const mk = applySceneMarkers(arr(p).markers, cuts)
            if (!mk.ok) return r.error
          }
        }
        if (mode === 'markers') {
          const mk = applySceneMarkers(arr(p).markers, cuts)
          if (!mk.ok) return mk.error
        }
        return null
      },
      apply: (d, a) => {
        const cuts = parseSceneCutTimes(a.cuts)!
        const mode = a.mode as 'subclips' | 'markers' | 'both'
        let added = 0
        let removed = 0
        let changed = 0
        const facts: string[] = []
        if (mode === 'subclips' || mode === 'both') {
          const m = findMedia(d, a.mediaId)!
          const r = applySceneSubclips(m.subclips as Subclip[] | undefined, cuts, m.naturalDuration)
          if (r.ok) {
            m.subclips = r.list
            added += r.added
            facts.push(`${r.added} subclip${r.added === 1 ? '' : 's'}`)
          }
        }
        if (mode === 'markers' || mode === 'both') {
          const A = arr(d)
          const r = applySceneMarkers(A.markers, cuts)
          if (r.ok) {
            A.markers = r.list
            added += r.added
            facts.push(`${r.added} marker${r.added === 1 ? '' : 's'}`)
          }
        }
        if (!added) return fx(0, 0, 0, 'No change')
        return { ...fx(added, removed, changed, 'Applies scene cuts'), facts }
      }
    }
  ]
}

/** Named ranges of a library item (CE-subclips-ranges): create, rename, remove. */
function subclipDefs(): OpDef[] {
  const MEDIA = { t: 'str', max: 120 } as const
  const NAME = { t: 'str', max: 120, optional: true, empty: true } as const
  const T = { t: 'num', min: 0, max: 86_400 } as const
  const findMedia = (p: Project | Draft<Project>, id: unknown): MediaItem | undefined =>
    typeof id === 'string' ? p.media.find((m) => m.id === id) : undefined
  const put = (item: MediaItem, list: Subclip[] | undefined): void => {
    if (list?.length) item.subclips = list
    else delete item.subclips
  }
  return [
    {
      name: 'subclip.create',
      destructive: false,
      description: 'Create a named non-destructive subclip (`in`/`out` source seconds) on a project media item. Same source file; no sidecar.',
      target: 'project',
      params: { mediaId: MEDIA, name: NAME, in: T, out: T },
      risk: () => 'safe',
      check: (p, a) => {
        const m = findMedia(p, a.mediaId)
        if (!m) return 'That media item is not in the project.'
        const r = createSubclip(m.subclips as Subclip[] | undefined, { name: a.name as string | undefined, in: a.in as number, out: a.out as number }, m.naturalDuration)
        return r.ok ? null : r.error
      },
      apply: (d, a) => {
        const m = findMedia(d, a.mediaId)!
        const r = createSubclip(m.subclips as Subclip[] | undefined, { name: a.name as string | undefined, in: a.in as number, out: a.out as number }, m.naturalDuration)
        if (!r.ok) return fx(0, 0, 0, 'No change')
        put(m, r.list)
        return { ...fx(1, 0, 0, 'Adds a subclip'), facts: [`Subclip ${r.created.name}`] }
      }
    },
    {
      name: 'subclip.rename',
      destructive: false,
      description: 'Rename a subclip on a project media item.',
      target: 'project',
      params: { mediaId: MEDIA, id: ID, name: { t: 'str', max: 120, empty: true } },
      risk: () => 'safe',
      check: (p, a) => {
        const m = findMedia(p, a.mediaId)
        if (!m) return 'That media item is not in the project.'
        const r = renameSubclip(m.subclips as Subclip[] | undefined, a.id as string, a.name as string)
        return r.ok ? null : r.error
      },
      apply: (d, a) => {
        const m = findMedia(d, a.mediaId)!
        const r = renameSubclip(m.subclips as Subclip[] | undefined, a.id as string, a.name as string)
        if (!r.ok) return fx(0, 0, 0, 'No change')
        put(m, r.list)
        return fx(0, 0, 1, 'Renames a subclip')
      }
    },
    {
      name: 'subclip.remove',
      destructive: false,
      description: 'Remove a subclip from a project media item (the source file is untouched).',
      target: 'project',
      params: { mediaId: MEDIA, id: ID },
      risk: () => 'safe',
      check: (p, a) => {
        const m = findMedia(p, a.mediaId)
        if (!m) return 'That media item is not in the project.'
        const r = removeSubclip(m.subclips as Subclip[] | undefined, a.id as string)
        return r.ok ? null : r.error
      },
      apply: (d, a) => {
        const m = findMedia(d, a.mediaId)!
        const r = removeSubclip(m.subclips as Subclip[] | undefined, a.id as string)
        if (!r.ok) return fx(0, 0, 0, 'No change')
        put(m, r.list)
        return fx(0, 1, 0, 'Removes a subclip')
      }
    }
  ]
}

/** Timeline markers (K10): add, change (rename, recolour, move, range, note) and remove. */
function markerDefs(): OpDef[] {
  const T = { t: 'num', min: 0, max: 86_400 } as const
  const END = { t: 'num', min: 0, max: 86_400, optional: true } as const
  const NAME = { t: 'str', max: MARKER_NAME_MAX, optional: true, empty: true } as const
  const NOTE = { t: 'str', max: MARKER_NOTE_MAX, optional: true, empty: true } as const
  const COLOR = { t: 'str', max: 7, optional: true } as const
  const list = (p: Project | Draft<Project>): Marker[] | undefined => arr(p).markers
  const find = (p: Project | Draft<Project>, id: unknown): Marker | undefined => list(p)?.find((m) => m.id === id)
  const round3 = (n: number): number => Math.round(n * 1000) / 1000
  const rangeBad = (t: number, end: unknown): string | null => (end !== undefined && !((end as number) > t) ? 'The end of a range must be after its start.' : null)
  const colorBad = (c: unknown): string | null => (c !== undefined && !markerHex(c) ? 'The colour must be like #ff8800.' : null)
  return [
    {
      name: 'marker.add',
      destructive: false,
      description: 'Add a timeline marker at `t` seconds (montage time) with an optional name, colour (#rrggbb), note and range end (`end`, after `t`). Markers are exported as chapters.',
      target: 'project',
      params: { t: T, name: NAME, color: COLOR, note: NOTE, end: END },
      risk: () => 'safe',
      check: (p, a) => ((list(p)?.length ?? 0) >= MAX_MARKERS ? `A project can have at most ${MAX_MARKERS} markers.` : (rangeBad(a.t as number, a.end) ?? colorBad(a.color))),
      apply: (d, a) => {
        const a2 = arr(d)
        const note = cleanMarkerText(a.note, MARKER_NOTE_MAX)
        const m: Marker = { id: newMarkerId(a2.markers), t: round3(a.t as number), ...(a.end !== undefined ? { end: round3(a.end as number) } : {}), name: cleanMarkerText(a.name, MARKER_NAME_MAX), color: ((a.color as string | undefined) ?? MARKER_DEFAULT_COLOR).toLowerCase(), ...(note ? { note } : {}) }
        ;(a2.markers ??= []).push(m)
        return { ...fx(1, 0, 0, 'Adds a marker'), facts: [`Marker at ${markerTime(m.t)}`] }
      }
    },
    {
      name: 'marker.set',
      destructive: false,
      description: 'Change a marker: `t` (move), `end` (make it a range), `clearEnd` (make it a point again), `name`, `color`, `note` (empty clears).',
      target: 'project',
      params: { id: ID, t: { t: 'num', min: 0, max: 86_400, optional: true }, end: END, clearEnd: { t: 'bool', optional: true }, name: NAME, color: COLOR, note: NOTE },
      risk: () => 'safe',
      check: (p, a) => {
        const m = find(p, a.id)
        if (!m) return 'That marker is not there.'
        if (a.end !== undefined && a.clearEnd) return 'Give either end or clearEnd, not both.'
        const t = (a.t as number | undefined) ?? m.t
        return rangeBad(t, a.end ?? (a.clearEnd || a.t === undefined ? undefined : m.end)) ?? colorBad(a.color)
      },
      apply: (d, a) => {
        const m = find(d, a.id)!
        const before = m.t
        if (a.t !== undefined) m.t = round3(a.t as number)
        if (a.end !== undefined) m.end = round3(a.end as number)
        if (a.clearEnd) delete m.end
        // A move keeps the length of a range, unless the end was given.
        if (a.t !== undefined && a.end === undefined && m.end !== undefined && !a.clearEnd) m.end = round3(m.end + (m.t - before))
        if (a.name !== undefined) m.name = cleanMarkerText(a.name, MARKER_NAME_MAX)
        if (a.color !== undefined) m.color = (a.color as string).toLowerCase()
        if (a.note !== undefined) {
          const note = cleanMarkerText(a.note, MARKER_NOTE_MAX)
          if (note) m.note = note
          else delete m.note
        }
        return { ...fx(0, 0, 1, 'Changes a marker'), facts: a.t !== undefined ? [`Marker: ${markerTime(before)} -> ${markerTime(m.t)}`] : undefined }
      }
    },
    {
      name: 'marker.remove',
      destructive: false,
      description: 'Remove a timeline marker.',
      target: 'project',
      params: { id: ID },
      risk: () => 'safe',
      check: (p, a) => (find(p, a.id) ? null : 'That marker is not there.'),
      apply: (d, a) => {
        const a2 = arr(d)
        a2.markers = a2.markers!.filter((m) => m.id !== a.id)
        if (!a2.markers.length) delete a2.markers
        // POST-SFXb: a spotted sound follows its marker, so deleting the marker drops the link in the same undo step.
        if (a2.sfxLinks) {
          const kept = pruneSfxLinks(a2.sfxLinks, a2.markers ?? [])
          if (kept.length) a2.sfxLinks = kept
          else delete a2.sfxLinks
        }
        return fx(0, 1, 0, 'Removes a marker')
      }
    }
  ]
}

/**
 * POST-SFXb: spot a Library sound at a marker. The op re-checks the licence gate (`checkSfxLicense`) and the marker; the sealed-asset /
 * locked-area refusal needs the Library and so lives in `placeSfxFromLibrary` (renderer store) which runs `placeSfx` first.
 * Placement is data only: no media is read or written here.
 */
function sfxDefs(): OpDef[] {
  const list = (p: Project | Draft<Project>): SfxLink[] => arr(p).sfxLinks ?? []
  return [
    {
      name: 'sfx.place',
      destructive: false,
      description: 'Spot a Library sound at a marker: `markerId`, `assetId`, `license` (user-owned, public-domain, cc0, cc-by, mit, bsd, apache-2.0) and `attribution` (needed for cc-by, mit, bsd, apache-2.0); optional `t` seconds (default the marker start). Unknown or commercial licences are refused.',
      target: 'project',
      params: { markerId: ID, assetId: ID, license: { t: 'str', max: 40 }, attribution: { t: 'str', max: 500, optional: true, empty: true }, t: { t: 'num', min: 0, max: 86_400, optional: true } },
      risk: () => 'safe',
      check: (p, a) => {
        try {
          placeSfx(list(p), { markers: arr(p).markers ?? [], asset: { id: a.assetId as string, provenance: { license: a.license as string, attribution: a.attribution as string | undefined } }, areaUnlocked: true }, a.markerId as string, a.t as number | undefined)
          return null
        } catch (e) {
          return e instanceof SfxSpottingError ? e.message : 'The sound cannot be placed.'
        }
      },
      apply: (d, a) => {
        const a2 = arr(d)
        const edit = placeSfx(list(d), { markers: a2.markers ?? [], asset: { id: a.assetId as string, provenance: { license: a.license as string, attribution: a.attribution as string | undefined } }, areaUnlocked: true }, a.markerId as string, a.t as number | undefined)
        a2.sfxLinks = edit.links
        const marker = (a2.markers ?? []).find((m) => m.id === a.markerId)
        if (marker) marker.sfx = edit.links[edit.links.length - 1].id
        return fx(1, 0, 0, 'Spots a sound at a marker')
      }
    },
    {
      name: 'sfx.remove',
      destructive: false,
      description: 'Remove a spotted sound placement (the Library sound and the marker stay).',
      target: 'project',
      params: { id: ID },
      risk: () => 'safe',
      check: (p, a) => (list(p).some((l) => l.id === a.id) ? null : 'That placement is not there.'),
      apply: (d, a) => {
        const a2 = arr(d)
        const next = removeSfx(list(d), a.id as string).links
        if (next.length) a2.sfxLinks = next
        else delete a2.sfxLinks
        for (const m of a2.markers ?? []) if (m.sfx === a.id) delete m.sfx
        return fx(0, 1, 0, 'Removes a spotted sound')
      }
    }
  ]
}

/** Lyric timing on arrangement (R14-lyrics / REACH-04). Units: `t` / `end` are seconds on the montage clock. */
function lyricDefs(): OpDef[] {
  const T = { t: 'num', min: 0, max: 86_400 } as const
  const END = { t: 'num', min: 0, max: 86_400, optional: true } as const
  const TEXT = { t: 'str', max: 500 } as const
  const list = (p: Project | Draft<Project>): LyricEvent[] | undefined => arr(p).lyrics
  // L8: splitWords / setWords replace word timings the user may have tuned: refused unless `replace` is set.
  const hasWords = (p: Project | Draft<Project>, id: unknown): boolean => !!list(p)?.find((e) => e.id === id)?.words?.length
  const WORDS_EXIST = 'This lyric line already has word timings. Set replace to true to replace them.'
  const write = (d: Draft<Project>, next: LyricEvent[]): void => {
    const a2 = arr(d)
    if (next.length) a2.lyrics = next
    else delete a2.lyrics
  }
  return [
    {
      name: 'lyric.add',
      destructive: false,
      description: 'Add a lyric line at `t` seconds (montage time) with required `text` and optional range `end`.',
      target: 'project',
      params: { t: T, text: TEXT, end: END, id: { t: 'str', max: 120, optional: true } },
      risk: () => 'safe',
      check: (p, a) => {
        const r = applyLyricOp(list(p), {
          type: 'add',
          t: a.t as number,
          text: a.text as string,
          ...(a.end !== undefined ? { end: a.end as number } : {}),
          ...(a.id !== undefined ? { id: a.id as string } : {})
        })
        return r.ok ? null : r.reason
      },
      apply: (d, a) => {
        const r = applyLyricOp(list(d), {
          type: 'add',
          t: a.t as number,
          text: a.text as string,
          ...(a.end !== undefined ? { end: a.end as number } : {}),
          ...(a.id !== undefined ? { id: a.id as string } : {})
        })
        if (!r.ok) return fx(0, 0, 0, r.reason)
        write(d, r.next)
        const e = r.next[r.next.length - 1]!
        return { ...fx(1, 0, 0, 'Adds a lyric'), facts: [`Lyric at ${lyricTime(e.t)}`] }
      }
    },
    {
      name: 'lyric.set',
      destructive: false,
      description: 'Change a lyric: `t`, `end` (or `clearEnd`), `text`.',
      target: 'project',
      params: {
        id: ID,
        t: { t: 'num', min: 0, max: 86_400, optional: true },
        end: END,
        clearEnd: { t: 'bool', optional: true },
        text: { t: 'str', max: 500, optional: true }
      },
      risk: () => 'safe',
      check: (p, a) => {
        if (a.end !== undefined && a.clearEnd) return 'Give either end or clearEnd, not both.'
        const r = applyLyricOp(list(p), {
          type: 'set',
          id: a.id as string,
          ...(a.t !== undefined ? { t: a.t as number } : {}),
          ...(a.clearEnd ? { end: null } : a.end !== undefined ? { end: a.end as number } : {}),
          ...(a.text !== undefined ? { text: a.text as string } : {})
        })
        return r.ok ? null : r.reason
      },
      apply: (d, a) => {
        const before = list(d)?.find((e) => e.id === a.id)?.t
        const r = applyLyricOp(list(d), {
          type: 'set',
          id: a.id as string,
          ...(a.t !== undefined ? { t: a.t as number } : {}),
          ...(a.clearEnd ? { end: null } : a.end !== undefined ? { end: a.end as number } : {}),
          ...(a.text !== undefined ? { text: a.text as string } : {})
        })
        if (!r.ok) return fx(0, 0, 0, r.reason)
        write(d, r.next)
        const after = r.next.find((e) => e.id === a.id)?.t
        return {
          ...fx(0, 0, 1, 'Changes a lyric'),
          facts: before !== undefined && after !== undefined && before !== after ? [`Lyric: ${lyricTime(before)} -> ${lyricTime(after)}`] : undefined
        }
      }
    },
    {
      name: 'lyric.remove',
      destructive: false,
      description: 'Remove a lyric timing event.',
      target: 'project',
      params: { id: ID },
      risk: () => 'safe',
      check: (p, a) => {
        const r = applyLyricOp(list(p), { type: 'remove', id: a.id as string })
        return r.ok ? null : r.reason
      },
      apply: (d, a) => {
        const r = applyLyricOp(list(d), { type: 'remove', id: a.id as string })
        if (!r.ok) return fx(0, 0, 0, r.reason)
        write(d, r.next)
        return fx(0, 1, 0, 'Removes a lyric')
      }
    },
    {
      name: 'lyric.splitWords',
      destructive: false,
      description:
        'User-initiated word timing for one lyric line: even or syllable-weighted spans in [t,end); optional snapBeats as decimal-second strings.',
      target: 'project',
      params: {
        id: ID,
        mode: { t: 'str', max: 16, oneOf: ['even', 'syllable'] },
        snapBeats: { t: 'strs', max: 8_000, optional: true },
        replace: { t: 'bool', optional: true }
      },
      risk: () => 'safe',
      check: (p, a) => {
        const mode = a.mode as 'even' | 'syllable'
        const snap = parseSnapBeatStrs(a.snapBeats)
        if (snap === null) return 'snapBeats must be non-negative montage seconds'
        if (hasWords(p, a.id) && a.replace !== true) return WORDS_EXIST
        const r = applyLyricOp(list(p), {
          type: 'splitWords',
          id: a.id as string,
          mode,
          ...(snap ? { snapBeats: snap } : {})
        })
        return r.ok ? null : r.reason
      },
      apply: (d, a) => {
        const mode = a.mode as 'even' | 'syllable'
        const snap = parseSnapBeatStrs(a.snapBeats) ?? undefined
        const r = applyLyricOp(list(d), {
          type: 'splitWords',
          id: a.id as string,
          mode,
          ...(snap?.length ? { snapBeats: snap } : {})
        })
        if (!r.ok) return fx(0, 0, 0, r.reason)
        write(d, r.next)
        const n = r.next.find((e) => e.id === a.id)?.words?.length ?? 0
        return { ...fx(0, 0, 1, 'Splits lyric words'), facts: [`${n} words`] }
      }
    },
    {
      name: 'lyric.setWords',
      destructive: false,
      description:
        'Replace word timings on one lyric line. `wordsJson` is a JSON array of {t,end?,text}; empty array clears.',
      target: 'project',
      params: {
        id: ID,
        wordsJson: { t: 'str', max: 64_000, empty: true },
        replace: { t: 'bool', optional: true }
      },
      risk: () => 'safe',
      check: (p, a) => {
        const words = parseWordsJson(a.wordsJson)
        if (words === null) return 'wordsJson must be a JSON array of word objects'
        if (hasWords(p, a.id) && a.replace !== true) return WORDS_EXIST
        const r = applyLyricOp(list(p), words.length ? { type: 'setWords', id: a.id as string, words } : { type: 'clearWords', id: a.id as string })
        return r.ok ? null : r.reason
      },
      apply: (d, a) => {
        const words = parseWordsJson(a.wordsJson) ?? []
        // An empty list clears (as described); a non-empty one whose words all fall outside the line is refused (L7).
        const r = applyLyricOp(list(d), words.length ? { type: 'setWords', id: a.id as string, words } : { type: 'clearWords', id: a.id as string })
        if (!r.ok) return fx(0, 0, 0, r.reason)
        write(d, r.next)
        return fx(0, 0, 1, words.length ? 'Edits lyric words' : 'Clears lyric words')
      }
    },
    {
      name: 'lyric.clearWords',
      destructive: false,
      description: 'Clear word timings on one lyric line (line text and range stay).',
      target: 'project',
      params: { id: ID },
      risk: () => 'safe',
      check: (p, a) => {
        const r = applyLyricOp(list(p), { type: 'clearWords', id: a.id as string })
        return r.ok ? null : r.reason
      },
      apply: (d, a) => {
        const r = applyLyricOp(list(d), { type: 'clearWords', id: a.id as string })
        if (!r.ok) return fx(0, 0, 0, r.reason)
        write(d, r.next)
        return fx(0, 0, 1, 'Clears lyric words')
      }
    }
  ]
}

/** Parse optional snapBeat strings → montage seconds; null = invalid. */
function parseSnapBeatStrs(raw: unknown): number[] | null | undefined {
  if (raw === undefined) return undefined
  if (!Array.isArray(raw)) return null
  const out: number[] = []
  for (const s of raw) {
    if (typeof s !== 'string' && typeof s !== 'number') return null
    const n = typeof s === 'number' ? s : Number(s)
    if (!Number.isFinite(n) || n < 0) return null
    out.push(n)
  }
  return out
}

/** Parse `wordsJson` → LyricWord[]; null = invalid JSON / not an array. */
function parseWordsJson(raw: unknown): LyricWord[] | null {
  if (raw === undefined || raw === '') return []
  if (typeof raw !== 'string') return null
  try {
    const v = JSON.parse(raw) as unknown
    return Array.isArray(v) ? (v as LyricWord[]) : null
  } catch {
    return null
  }
}

const IDS = { t: 'strs', max: 500 } as const
const libCheck = (a: Args, ctx: OpsContext): string | null => {
  for (const id of a.ids as string[]) {
    const f = ctx.lib(id)
    if (!f) return 'A Library item is not available (it may be in a locked folder).'
    if (f.protected && !ctx.allowProtected) return 'An item is in a protected folder and this action may not change it.'
  }
  return null
}
const idsOf = (a: Args): string[] => a.ids as string[]
function folderCheck(id: string | undefined, ctx: OpsContext): string | null {
  if (!id) return null
  if (!ctx.folderExists(id)) return 'That folder is not there.'
  return ctx.folderProtected(id) && !ctx.allowProtected ? 'That folder is protected and this action may not use it.' : null
}
type Facts = NonNullable<ReturnType<OpsContext['lib']>>
function group<T>(ids: string[], ctx: OpsContext, pick: (f: Facts) => T): [T, string[]][] {
  const m = new Map<string, [T, string[]]>()
  for (const id of ids) {
    const f = ctx.lib(id)
    if (!f) continue
    const k = JSON.stringify(pick(f))
    const e = m.get(k) ?? [pick(f), []]
    e[1].push(id)
    m.set(k, e)
  }
  return [...m.values()]
}

const seqName = { t: 'str', max: SEQUENCE_NAME_MAX } as const
const seqDefs: OpDef[] = [
  {
    name: 'sequence.create',
    destructive: false,
    description: 'Create a new empty sequence (an independent timeline) with a name.',
    target: 'project',
    params: { name: seqName },
    risk: () => 'safe',
    check: (p, a) => (cleanSequenceName(a.name) ? ((p.sequences?.length ?? 0) + 1 >= MAX_SEQUENCES ? `A project can have at most ${MAX_SEQUENCES} sequences.` : null) : 'Give the sequence a name.'),
    apply: (d, a) => {
      createSequence(d, a.name as string)
      return fx(1, 0, 0, 'Adds 1 sequence')
    }
  },
  {
    name: 'sequence.rename',
    destructive: false,
    description: 'Rename a sequence.',
    target: 'project',
    params: { id: ID, name: seqName },
    risk: () => 'safe',
    check: (p, a) => (sequenceArrangement(p, a.id as string) ? (cleanSequenceName(a.name) ? null : 'Give the sequence a name.') : 'That sequence is not in the project.'),
    apply: (d, a) => {
      renameSequence(d, a.id as string, a.name as string)
      return fx(0, 0, 1, 'Renames a sequence')
    }
  },
  {
    name: 'sequence.duplicate',
    destructive: false,
    description: 'Copy a sequence with all its contents into a new, independent sequence.',
    target: 'project',
    params: { id: ID },
    risk: () => 'safe',
    check: (p, a) => (sequenceArrangement(p, a.id as string) ? ((p.sequences?.length ?? 0) + 1 >= MAX_SEQUENCES ? `A project can have at most ${MAX_SEQUENCES} sequences.` : null) : 'That sequence is not in the project.'),
    apply: (d, a) => {
      duplicateSequence(d, a.id as string)
      return fx(1, 0, 0, 'Copies 1 sequence')
    }
  },
  {
    name: 'sequence.remove',
    destructive: true,
    description: 'Remove a sequence and its contents. Refused while another sequence uses it; the primary sequence cannot be removed.',
    target: 'project',
    params: { id: ID },
    risk: () => 'review',
    check: (p, a) => removeSequenceRefusal(p, a.id as string),
    apply: (d, a) => {
      removeSequence(d, a.id as string)
      return fx(0, 1, 0, 'Removes 1 sequence')
    }
  }
]

const compoundDefs: OpDef[] = [
  {
    name: 'compound.group',
    destructive: false,
    description: 'Group two or more clips that are next to each other in one lane into one compound clip (move, trim and effects then act on the whole). Ungroup restores them.',
    target: 'project',
    params: { scene: ID, panel: ID, clips: { t: 'strs', max: 200 } },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.scene)
      if (s && ownerLocks(s, 'edit')) return 'That scene is kept fixed by the app.'
      const panel = s?.panels.find((x) => x.id === a.panel)
      if (panel) {
        const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
        if (locked) return locked
      }
      return groupRefusal(p, { scene: a.scene as string, panel: a.panel as string, clips: a.clips as string[] })
    },
    apply: (d, a) => {
      groupClips(d, { scene: a.scene as string, panel: a.panel as string, clips: a.clips as string[] })
      settleEdits(arr(d), d.render.fps)
      return fx(1, 0, (a.clips as string[]).length, 'Groups clips into 1 compound clip')
    }
  },
  {
    name: 'compound.ungroup',
    destructive: false,
    description: 'Turn a compound clip back into the clips it was made from, in the same place.',
    target: 'project',
    params: { scene: ID, panel: ID, clip: ID },
    risk: () => 'safe',
    check: (p, a) => {
      const s = sceneOf(p, a.scene)
      if (s && ownerLocks(s, 'edit')) return 'That scene is kept fixed by the app.'
      const panel = s?.panels.find((x) => x.id === a.panel)
      if (panel) {
        const locked = lockRefusalForPanel(panel, p.panels[panel.index] ?? null)
        if (locked) return locked
      }
      return ungroupRefusal(p, a.scene as string, a.panel as string, a.clip as string)
    },
    apply: (d, a) => {
      const made = ungroupClip(d, a.scene as string, a.panel as string, a.clip as string) ?? []
      settleEdits(arr(d), d.render.fps)
      return fx(made.length, 0, 0, `Restores ${made.length} clips`)
    }
  }
]

const multicamDefs: OpDef[] = [
  {
    name: 'multicam.cut',
    destructive: false,
    description: 'Cut a multicam group to an angle at a time (snapped to a whole frame). A cut already on that frame is replaced; one undo step.',
    target: 'project',
    params: { group: ID, angle: ID, at: SEC, take: { t: 'str', max: 8, oneOf: ['both', 'video', 'audio'], optional: true } },
    risk: () => 'safe',
    check: (p, a) => {
      const g = arr(p).multicam?.find((x) => x.id === a.group)
      if (!g) return 'That multicam group is not in the project.'
      return g.angles.some((x) => x.id === a.angle) ? null : 'That angle is not in the multicam group.'
    },
    apply: (d, a) => {
      const r = cutToAngle(arr(d).multicam, a.group as string, a.at as number, a.angle as string, projectFps(d.render), a.take as 'both' | 'video' | 'audio' | undefined)
      if (r) arr(d).multicam = r.groups
      return fx(r ? 1 : 0, 0, 0, 'Cuts to an angle')
    }
  },
  {
    name: 'multicam.setAudioMode',
    destructive: false,
    description: 'Choose whether a multicam group keeps its reference audio running through the cuts, or the sound follows the picture.',
    target: 'project',
    params: { group: ID, mode: { t: 'str', max: 12, oneOf: ['reference', 'follow'] } },
    risk: () => 'safe',
    check: (p, a) => (arr(p).multicam?.some((x) => x.id === a.group) ? null : 'That multicam group is not in the project.'),
    apply: (d, a) => {
      const g = arr(d).multicam?.find((x) => x.id === a.group)
      if (g) g.audioMode = a.mode as 'reference' | 'follow'
      return fx(0, 0, g ? 1 : 0, 'Sets the multicam audio mode')
    }
  }
]

const libDefs: OpDef[] = [
  {
    name: 'library.setTitle',
    destructive: false,
    description: 'Set the display title of Library items (the file is not renamed).',
    target: 'library',
    params: { ids: IDS, title: { t: 'str', max: 200 } },
    risk: (a) => bigger(idsOf(a).length),
    libCheck,
    toLibrary: (a) => ({ op: 'setTitle', ids: idsOf(a), title: a.title as string }),
    inverse: (a, ctx) => group(idsOf(a), ctx, (f) => f.title ?? '').map(([t, ids]) => ({ op: 'setTitle' as const, ids, title: t }))
  },
  {
    name: 'library.addTags',
    destructive: false,
    description: 'Add tags to Library items.',
    target: 'library',
    params: { ids: IDS, tags: { t: 'strs', max: 20 } },
    risk: (a) => bigger(idsOf(a).length),
    libCheck,
    toLibrary: (a) => ({ op: 'addTags', ids: idsOf(a), tags: a.tags as string[] }),
    inverse: (a, ctx) =>
      group(idsOf(a), ctx, (f) => (a.tags as string[]).filter((t) => !f.tags.includes(t)))
        .filter(([tags]) => tags.length)
        .map(([tags, ids]) => ({ op: 'removeTags' as const, ids, tags }))
  },
  {
    name: 'library.removeTags',
    destructive: true,
    description: 'Take tags off Library items.',
    target: 'library',
    params: { ids: IDS, tags: { t: 'strs', max: 20 } },
    risk: (a) => bigger(idsOf(a).length),
    libCheck,
    toLibrary: (a) => ({ op: 'removeTags', ids: idsOf(a), tags: a.tags as string[] }),
    inverse: (a, ctx) =>
      group(idsOf(a), ctx, (f) => (a.tags as string[]).filter((t) => f.tags.includes(t)))
        .filter(([tags]) => tags.length)
        .map(([tags, ids]) => ({ op: 'addTags' as const, ids, tags }))
  },
  {
    name: 'library.setFavorite',
    destructive: false,
    description: 'Mark Library items as favourites or not.',
    target: 'library',
    params: { ids: IDS, favorite: { t: 'bool' } },
    risk: (a) => bigger(idsOf(a).length),
    libCheck,
    toLibrary: (a) => ({ op: 'setFavorite', ids: idsOf(a), favorite: a.favorite as boolean }),
    inverse: (a, ctx) => group(idsOf(a), ctx, (f) => f.favorite).map(([favorite, ids]) => ({ op: 'setFavorite' as const, ids, favorite }))
  },
  {
    name: 'library.moveAssets',
    destructive: false,
    description: 'File Library items into a folder (omit folderId: top level).',
    target: 'library',
    params: { ids: IDS, folderId: { t: 'str', max: 120, optional: true } },
    // Moving is the Library change that is hardest to notice afterwards, so it asks for review earlier, by distinct items.
    risk: (a) => (new Set(idsOf(a)).size > MANY_MOVES ? 'review' : 'safe'),
    libCheck: (a, ctx) => folderCheck(a.folderId as string | undefined, ctx) ?? libCheck(a, ctx),
    toLibrary: (a) => ({ op: 'moveAssets', ids: idsOf(a), folderId: (a.folderId as string) ?? null }),
    inverse: (a, ctx) => group(idsOf(a), ctx, (f) => f.folderId).map(([folderId, ids]) => ({ op: 'moveAssets' as const, ids, folderId }))
  },
  {
    name: 'library.createFolder',
    destructive: false,
    description: 'Create an empty Library folder (omit parent: top level).',
    target: 'library',
    params: { name: { t: 'str', max: 120 }, parent: { t: 'str', max: 120, optional: true } },
    risk: () => 'safe',
    libCheck: (a, ctx) => folderCheck(a.parent as string | undefined, ctx),
    toLibrary: (a) => ({ op: 'createFolder', name: a.name as string, parent: (a.parent as string) ?? null }),
    inverse: () => [],
    undoCreated: (id) => ({ op: 'deleteFolder', id })
  },
  {
    name: 'library.createCollection',
    destructive: false,
    description: 'Create a collection holding the given Library items.',
    target: 'library',
    params: { name: { t: 'str', max: 120 }, ids: IDS },
    risk: (a) => bigger(new Set(idsOf(a)).size),
    libCheck,
    toLibrary: (a) => ({ op: 'createCollection', name: a.name as string, assetIds: [...new Set(idsOf(a))] }),
    inverse: () => [],
    undoCreated: (id) => ({ op: 'deleteCollection', id })
  },
  {
    name: 'library.addToCollection',
    destructive: false,
    description: 'Add Library items to an existing collection.',
    target: 'library',
    params: { collectionId: { t: 'str', max: 120 }, ids: IDS },
    risk: (a) => bigger(new Set(idsOf(a)).size),
    libCheck: (a, ctx) => (ctx.collection(a.collectionId as string) ? libCheck(a, ctx) : 'That collection is not there.'),
    toLibrary: (a) => ({ op: 'addToCollection', id: a.collectionId as string, assetIds: [...new Set(idsOf(a))] }),
    inverse: (a, ctx) => {
      const have = new Set(ctx.collection(a.collectionId as string) ?? [])
      const fresh = [...new Set(idsOf(a))].filter((i) => !have.has(i))
      return fresh.length ? [{ op: 'removeFromCollection' as const, id: a.collectionId as string, assetIds: fresh }] : []
    }
  }
]

export const OPS: readonly OpDef[] = [...defs, ...seqDefs, ...compoundDefs, ...multicamDefs, ...libDefs]
export const opByName = (n: string): OpDef | undefined => OPS.find((o) => o.name === n)

/** Things that are deliberately not operations (tested): files, removal from the Library, jobs, security, paths. */
export const NOT_OPERATIONS: readonly string[] = [
  'library.remove', 'library.deleteFolder', 'library.consolidate', 'file.write', 'file.delete', 'file.rename', 'export.start', 'convert.start', 'split.start',
  'security.set', 'lock.set', 'protection.set', 'decoy.set', 'browser.open', 'download.start', 'project.open', 'project.save', 'project.close'
]
