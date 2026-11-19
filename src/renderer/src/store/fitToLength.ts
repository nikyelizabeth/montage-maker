/**
 * R14 "Fit to length" dialog model (pure, no JSX): the typed target (m:ss), the short words shown for a variation, and
 * the two apply steps (Music Studio clip -> one "Fit to length" batch; Quick montage soundtrack -> new music pieces).
 * The view gets plans through `fitMusic` (store/musicAnalysis.ts) and never calls window.api itself.
 */
import { castDraft } from 'immer'
import { rescalePlan, type FitPlan } from '../../../shared/music/fitToLength'
import { FIT_UNDO_LABEL, fitMontagePieces, fitPlanCommand } from '../../../shared/music/fitToLengthApply'
import { FIT_MAX_TARGET_SECONDS } from '../../../shared/music/fitToLengthRequest'
import { applyMusicCommand, type MusicCommand, type MusicSection } from '../../../shared/music/model'
import type { MusicClip as MontagePiece } from '../../../shared/montage/model'
import { musicClips } from '../../../shared/montage/audio'
import { musicEditRefusal } from '../../../shared/montage/trackState'
import { outputDuration } from '../../../shared/montage/resolve'
import { effectiveArrangement } from '../../../shared/montage/effects'
import type { Project } from '../../../shared/types'
import * as store from './project'
import { musicCommand } from './musicEdits'
import { librarySnapshot } from './library'
import { musicPlaying, setMusicPlayhead } from './musicTransport'
import { runCommand } from './commands'
import { activePreview } from '../preview/active'

/** "3:40", "1:02:05", "95", "95.5" or "3:40.5" -> seconds; null when it is not a length in 0.5 s .. 6 h. */
export function parseFitLength(text: string): number | null {
  const t = text.trim()
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(t)) return null
  const parts = t.split(':')
  let secs = 0
  for (let i = 0; i < parts.length; i++) {
    const v = Number(parts[i])
    if (!Number.isFinite(v)) return null
    if (i > 0 && v >= 60) return null
    secs = secs * 60 + v
  }
  return secs >= 0.5 && secs <= FIT_MAX_TARGET_SECONDS ? secs : null
}

/** Seconds -> "m:ss" (or "h:mm:ss"), tenths only when they are not zero. */
export function formatFitLength(seconds: number): string {
  const tenths = Math.round(Math.max(0, seconds) * 10)
  const whole = Math.floor(tenths / 10)
  const frac = tenths % 10
  const h = Math.floor(whole / 3600)
  const m = Math.floor((whole % 3600) / 60)
  const s = whole % 60
  const ss = `${String(s).padStart(2, '0')}${frac ? `.${frac}` : ''}`
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** "Ends exactly", "Fades out" or "2.4 s silence" (the ending alone; cards use `fitVariationDetail`). */
export function fitEndingText(plan: FitPlan): string {
  if (plan.ending === 'exact') return 'Ends exactly'
  if (plan.ending === 'fade') return 'Fades out'
  return `${((plan.targetSamples - plan.planLength) / plan.sampleRate).toFixed(1)} s silence`
}

/** Seconds of the edited song (before its ending is applied). */
export const fitPlanSeconds = (plan: FitPlan): number => plan.planLength / plan.sampleRate

/**
 * The words on a variation card: what the result is at the target. Exact: "0:40 · Ends exactly". Fade: the target length,
 * then the edited song's own length ("0:32 · Fades out (song 0:40)"). Silence: the song length and the silence after it
 * ("0:24 · 8.0 s silence"). Wording only: the plan itself is never changed here.
 */
export function fitVariationDetail(plan: FitPlan): string {
  const song = formatFitLength(fitPlanSeconds(plan))
  if (plan.ending === 'fade') return `${formatFitLength(plan.targetSamples / plan.sampleRate)} · Fades out (song ${song})`
  return `${song} · ${fitEndingText(plan)}`
}

/** Where a variation preview starts (seconds of the edited song): 4 s before its first seam, or the start. */
export function fitPreviewStart(plan: FitPlan): number {
  const first = plan.seams[0]
  return first ? Math.max(0, first.out / plan.sampleRate - 4) : 0
}

/** Seam position in the edited song (seconds): where playback leaves the source at seam `index`. */
export function fitSeamOutputSeconds(plan: FitPlan, index: number): number {
  let at = 0
  let from = 0
  for (let i = 0; i <= index && i < plan.seams.length; i++) {
    at += plan.seams[i].out - from
    from = plan.seams[i].in
  }
  return at / plan.sampleRate
}

/** Music Studio: the batch for clip `clipId` from a plan made at the item's rate, or the reason it cannot apply. */
export function fitClipCommand(section: MusicSection, clipId: string, plan: FitPlan): MusicCommand | { reason: string } {
  const clip = section.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === clipId)
  if (!clip) return { reason: 'That clip is no longer in the project.' }
  const scaled = rescalePlan(plan, section.sampleRate, clip.length)
  if (!scaled) return { reason: 'This variation does not fit the clip at the project’s sample rate. Pick another one.' }
  return fitPlanCommand(section, clipId, scaled)
}

/** Quick montage: the soundtrack pieces for a plan of the song `sourceId`, keeping ids unique. */
export function fitSoundtrackPieces(sourceId: string, plan: FitPlan, current: readonly MontagePiece[]): MontagePiece[] | { reason: string } {
  return fitMontagePieces(sourceId, plan, current.map((p) => p.id))
}

// ---- Entry points: what to fit, or why the entry is disabled -------------------------------------------------------

/** The Library item whose file is `ref` (a Music Studio source path or `mmlib:` reference), if any. */
export function libraryIdForRef(ref: string | undefined): string | null {
  if (!ref) return null
  const a = (librarySnapshot()?.assets ?? []).find((x) => x.src === ref && (x.kind === 'audio' || x.hasAudio))
  return a?.id ?? null
}

export interface FitClipTarget {
  libraryId: string
  subject: string
  /** Seconds of the item's audio (clip source range). */
  from: number
  to: number
  /** Seconds from the clip's start to the end of the video, when the project has a video that ends after the clip starts. */
  videoSeconds: number | null
}

const sectionOf = (p: Project): MusicSection | null => (p.music as MusicSection | undefined) ?? null

/** Video length (seconds) of the project's arrangement, 0 when there is none. */
export function projectVideoSeconds(p: Project): number {
  if (!p.media.length) return 0
  return outputDuration(effectiveArrangement(p), p.render.fps)
}

/** Music Studio: what "Fit to length…" fits for clip `clipId`, or the reason the entry is disabled. */
export function fitClipTarget(p: Project, clipId: string): FitClipTarget | { reason: string } {
  const section = sectionOf(p)
  const clip = section?.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === clipId)
  if (!section || !clip) return { reason: 'That clip is no longer in the project.' }
  if (clip.media.kind !== 'music') return { reason: 'Fit to length works on audio clips.' }
  if (clip.stretch !== undefined || clip.offline !== undefined || clip.gainEnv !== undefined) {
    return { reason: 'Fit to length works on plain clips. Remove the clip’s stretch, processing or gain envelope first.' }
  }
  const src = (section.sources ?? []).find((s) => s.id === clip.media.id)
  const libraryId = libraryIdForRef(src?.ref)
  if (!libraryId) return { reason: 'Fit to length needs a clip whose sound comes from your Library. Import the song into the Library first.' }
  const sr = section.sampleRate
  const video = projectVideoSeconds(p) - clip.start / sr
  return { libraryId, subject: src?.name ?? 'Audio clip', from: clip.sourceStart / sr, to: (clip.sourceStart + clip.length) / sr, videoSeconds: video >= 0.5 ? video : null }
}

export interface FitSoundtrackTarget {
  libraryId: string
  subject: string
  sourceId: string
  /** Seconds of the song; absent = the whole song (an already-fitted soundtrack). */
  from?: number
  to?: number
  videoSeconds: number
}

/** Quick montage: what "Fit music to video…" fits, or the reason the entry is disabled. */
export function fitSoundtrackTarget(p: Project): FitSoundtrackTarget | { reason: string } {
  const pieces = musicClips(p, p.arrangement).filter((c) => !c.spacer)
  if (!pieces.length) return { reason: 'Add a song to the soundtrack first.' }
  const ids = new Set(pieces.map((c) => c.sourceId))
  if (ids.size > 1) return { reason: 'Fit music to video works when the soundtrack is one song.' }
  const sourceId = pieces[0].sourceId
  const track = p.audio.find((t) => t.id === sourceId)
  const libraryId = track?.assetId && (librarySnapshot()?.assets ?? []).some((a) => a.id === track.assetId) ? track.assetId : null
  if (!libraryId) return { reason: 'Fit music to video needs a song from your Library.' }
  const videoSeconds = projectVideoSeconds(p)
  if (!(videoSeconds >= 0.5)) return { reason: 'Add video to the montage first.' }
  const one = pieces.length === 1 ? pieces[0] : null
  return { libraryId, subject: track?.name ?? 'Soundtrack', sourceId, ...(one ? { from: one.in, to: one.in + one.duration } : {}), videoSeconds }
}

// ---- Apply (one undo step) and preview (no undo step, restored exactly) ---------------------------------------------

/** Music Studio Apply: one undo step "Fit to length"; returns the reason it was refused, or null. */
export function applyClipFit(clipId: string, plan: FitPlan): string | null {
  const section = sectionOf(store.getState().project)
  if (!section) return 'The project has no music.'
  const cmd = fitClipCommand(section, clipId, plan)
  if ('reason' in cmd) return cmd.reason
  return musicCommand(cmd)
}

/** Quick montage Apply: the soundtrack becomes the plan's pieces, one undo step "Fit to length". */
export function applySoundtrackFit(sourceId: string, plan: FitPlan): string | null {
  const p = store.getState().project
  const why = musicEditRefusal(p.arrangement)
  if (why) return why
  const pieces = fitSoundtrackPieces(sourceId, plan, [])
  if ('reason' in pieces) return pieces.reason
  store.edit(FIT_UNDO_LABEL, (d) => {
    d.arrangement.music = castDraft(pieces)
  })
  return null
}

/**
 * A preview change: applied without a history step (stored steps kept, project not marked unsaved) and restored to the
 * exact previous value by `endFitPreview`. The dialog is modal, so nothing else edits the project meanwhile.
 */
let preview: { kind: 'clip'; music: unknown } | { kind: 'soundtrack'; had: boolean; music: MontagePiece[] | undefined } | null = null
const QUIET = { record: false, keepHistory: true, silent: true } as const

/** Music Studio preview: the clip replaced by the plan's pieces until `endFitPreview`. Returns the reason, or null. */
export function beginClipFitPreview(clipId: string, plan: FitPlan): string | null {
  endFitPreview()
  const p = store.getState().project
  const section = sectionOf(p)
  if (!section) return 'The project has no music.'
  const cmd = fitClipCommand(section, clipId, plan)
  if ('reason' in cmd) return cmd.reason
  const r = applyMusicCommand(section, cmd)
  if (!r.ok) return r.reason
  preview = { kind: 'clip', music: p.music }
  store.edit(FIT_UNDO_LABEL, (d) => { d.music = castDraft(r.section) }, { ...QUIET, scope: 'music' })
  return null
}

/** Quick montage preview: the soundtrack replaced by the plan's pieces until `endFitPreview`. */
export function beginSoundtrackFitPreview(sourceId: string, plan: FitPlan): string | null {
  endFitPreview()
  const p = store.getState().project
  const pieces = fitSoundtrackPieces(sourceId, plan, [])
  if ('reason' in pieces) return pieces.reason
  preview = { kind: 'soundtrack', had: 'music' in p.arrangement, music: p.arrangement.music }
  store.edit(FIT_UNDO_LABEL, (d) => { d.arrangement.music = castDraft(pieces) }, QUIET)
  return null
}

/** Puts back exactly what a preview replaced (no-op when no preview is running). */
export function endFitPreview(): void {
  const prev = preview
  if (!prev) return
  preview = null
  if (prev.kind === 'clip') {
    store.edit(FIT_UNDO_LABEL, (d) => { d.music = castDraft(prev.music as Project['music']) }, { ...QUIET, scope: 'music' })
  } else {
    store.edit(FIT_UNDO_LABEL, (d) => {
      if (prev.had) d.arrangement.music = castDraft(prev.music)
      else delete d.arrangement.music
    }, QUIET)
  }
}

export const fitPreviewRunning = (): boolean => preview !== null

/** Music Studio Play: preview the plan in place and play it from 4 s before its first join. */
export function playClipFit(clipId: string, plan: FitPlan): string | null {
  const p = store.getState().project
  const clip = sectionOf(p)?.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === clipId)
  const sr = sectionOf(p)?.sampleRate ?? 48000
  if (!clip) return 'That clip is no longer in the project.'
  const why = beginClipFitPreview(clipId, plan)
  if (why) return why
  setMusicPlayhead(clip.start + Math.round(fitPreviewStart(plan) * sr))
  if (!musicPlaying()) runCommand('music.playStop')
  return null
}

/** Quick montage Play: preview the soundtrack in place and play from 4 s before the first join. */
export function playSoundtrackFit(sourceId: string, plan: FitPlan): string | null {
  const why = beginSoundtrackFitPreview(sourceId, plan)
  if (why) return why
  const engine = activePreview()
  engine?.seek(fitPreviewStart(plan))
  void engine?.play()
  return null
}

/** Stops preview playback and puts the project back exactly. */
export function stopFitPreview(): void {
  if (musicPlaying()) runCommand('music.playStop')
  activePreview()?.pause()
  endFitPreview()
}
