/**
 * R14 "Fit to length" in the Music Studio timeline: a plan replaces one audio clip by its pieces, in ONE undo step
 * (a `batch` command labelled "Fit to length"). Pure: builds the command, never runs it.
 *
 * Piece geometry is exactly `planClips` (fitToLength.ts) shifted to the clip's start and source offset, with equal-power
 * fades, so the engine (which plays clips with the same `fadeGainAt` curve) and the reference `renderFit` agree.
 */
import { planClips, type FitInput, type FitPlan } from './fitToLength'
import type { MusicCommand, MusicSection } from './model'
import { musicTimeline } from '../montage/audio'
import type { MusicClip as MontagePiece } from '../montage/model'

/**
 * Quick montage "fit music to video": the plan as soundtrack pieces of track `sourceId` (seconds), each joined to the
 * previous one by an equal-power crossfade. The montage timeline places them exactly where `planClips` does (checked);
 * a variation whose cut-off ending cannot be laid out that way is refused. The end fade uses the montage's own
 * (linear) piece fade-out; the seams are equal power in preview and export alike.
 */
export function fitMontagePieces(sourceId: string, plan: FitPlan, takenIds: Iterable<string> = []): MontagePiece[] | { reason: string } {
  const sr = plan.sampleRate
  const x = plan.crossfade / sr
  const taken = new Set(takenIds)
  let n = 0
  const nextId = (): string => {
    while (taken.has(`m${n}`)) n++
    taken.add(`m${n}`)
    return `m${n}`
  }
  const clips = planClips(plan)
  const pieces: MontagePiece[] = clips.map((c, i) => {
    const piece: MontagePiece = { id: nextId(), sourceId, in: c.sourceStart / sr, duration: c.length / sr }
    if (i > 0) {
      piece.crossfade = x
      piece.crossfadeShape = 'equalPower'
    }
    // An end fade (the plan is longer than the target) is the piece's own fade-out; seam fades come from `crossfade`.
    const seamOut = i < clips.length - 1 ? plan.crossfade : 0
    if (c.fadeOut > seamOut) piece.fadeOut = c.fadeOut / sr
    return piece
  })
  const tl = musicTimeline(pieces, 0)
  const off = pieces.findIndex((_, i) => Math.abs(tl[i].start - clips[i].start / sr) > 1e-6)
  if (off >= 0) return { reason: 'This variation ends inside a crossfade. Pick another one.' }
  return pieces
}

/** The analysis restricted to a clip's source range [from, to): positions become relative to `from`. */
export function fitInputForRange(input: FitInput, from: number, to: number): FitInput {
  const inRange = (s: number): boolean => s >= from && s < to
  const idx = input.downbeats.map((d, i) => (inRange(d) ? i : -1)).filter((i) => i >= 0)
  return {
    sampleRate: input.sampleRate,
    lengthSamples: Math.max(0, to - from),
    downbeats: idx.map((i) => input.downbeats[i] - from),
    barLevelsDb: idx.map((i) => input.barLevelsDb[i]),
    chords: input.chords
      .filter((c) => c.endSample > from && c.startSample < to)
      .map((c) => ({ ...c, startSample: Math.max(0, c.startSample - from), endSample: Math.min(to, c.endSample) - from })),
    ...(input.pins ? { pins: input.pins.filter((p) => p.end > from && p.start < to).map((p) => ({ start: Math.max(0, p.start - from), end: Math.min(to, p.end) - from })) } : {})
  }
}

export const FIT_UNDO_LABEL = 'Fit to length'

/**
 * The batch that replaces clip `clipId` by the plan's pieces, or a user-facing reason it cannot. The plan must have been
 * made for this clip's source range (`fitInputForRange`) at the section's sample rate.
 */
export function fitPlanCommand(section: MusicSection, clipId: string, plan: FitPlan): MusicCommand | { reason: string } {
  const track = section.tracks.find((t) => (t.clips ?? []).some((c) => c.id === clipId))
  const clip = track?.clips?.find((c) => c.id === clipId)
  if (!track || !clip) return { reason: 'That clip is no longer in the project.' }
  if (plan.sampleRate !== section.sampleRate) return { reason: 'The analysis was made at another sample rate. Analyse the song again.' }
  if (plan.sourceLength !== clip.length) return { reason: 'The clip changed since the plan was made. Make the plan again.' }
  if (clip.stretch !== undefined || clip.offline !== undefined || clip.gainEnv !== undefined) {
    return { reason: 'Fit to length works on plain clips. Remove the clip’s stretch, processing or gain envelope first.' }
  }
  const taken = new Set(section.tracks.flatMap((t) => (t.clips ?? []).map((c) => c.id)))
  const idFor = (i: number): string => {
    let n = 0
    let id = `${clip.id}-fit${i + 1}`
    while (taken.has(id)) id = `${clip.id}-fit${i + 1}-${++n}`
    taken.add(id)
    return id
  }
  const pieces = planClips(plan)
  const commands: MusicCommand[] = [{ op: 'removeClip', id: clip.id }]
  pieces.forEach((p, i) => {
    const id = idFor(i)
    const first = i === 0
    const last = i === pieces.length - 1
    // The clip's own fade-in stays on the first piece; its fade-out on the last when the song still ends naturally.
    const fadeIn = first ? Math.min(clip.fadeIn, p.length) : p.fadeIn
    const keepOut = last && plan.planLength <= plan.targetSamples
    const fadeOut = Math.min(p.length - fadeIn, keepOut ? Math.max(clip.fadeOut, p.fadeOut) : p.fadeOut)
    commands.push({
      op: 'addClip',
      trackId: track.id,
      // L13: every other key of the clip (game metadata, keys newer builds add) goes on each piece; position and fades are the plan's.
      clip: { ...structuredClone(clip), id, media: { ...clip.media }, sourceStart: clip.sourceStart + p.sourceStart, length: p.length, start: clip.start + p.start, anchor: clip.anchor, gainDb: clip.gainDb, fadeIn, fadeOut }
    })
    if (fadeIn > 0 || fadeOut > 0) commands.push({ op: 'setClipFades', id, fadeIn, fadeOut, fadeInShape: first ? clip.fadeInShape ?? 'linear' : 'equalPower', fadeOutShape: keepOut ? clip.fadeOutShape ?? 'linear' : 'equalPower' })
  })
  return { op: 'batch', label: FIT_UNDO_LABEL, commands }
}
