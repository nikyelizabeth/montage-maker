/**
 * Pre-export checks and settings advice (AI plan L6), pure and deterministic. `checkBeforeExport` reads a project plus
 * the Library's Tier 1 numbers (loudness, silence) and returns findings: missing media, pacing, loudness, and text
 * boxes that overlap in time and place (geometry only; nothing looks at faces or pictures). `targetAdvice` maps an
 * export target (YouTube / phone / TV) onto the existing render settings and sizes the file with the same rough
 * estimator the export dialog uses. `phraseFindings` builds the plain wording; a model may rephrase it, but the
 * facts, numbers and settings always come from here. Nothing in this file changes a project.
 */

import { estimateOutputBytes, exportFormat, type ExportFormatId } from '../exportFormats'
import type { OutputQuality } from '../perf'
import { OPS_VERSION, type Batch, type OpCall } from '../oplayer/types'
import type { Project, RenderSettings, Resolution } from '../types'

export type Severity = 'problem' | 'warning' | 'note'
export type FindingKind = 'missing-media' | 'pacing' | 'loudness' | 'text-overlap' | 'empty'

export interface Finding {
  kind: FindingKind
  severity: Severity
  /** Plain-language line, numbers included. */
  message: string
  /** Ids (media, track, scene, text) the user can go to. */
  refs: string[]
}

/** Tier 1 numbers for one media item or music track, keyed by its id in the project or its Library asset id. */
export interface LoudnessInfo {
  lufs: number | null
  /** True peak, dBFS. */
  peak: number | null
  silent?: boolean
}

export interface CheckInput {
  project: Pick<Project, 'media' | 'audio' | 'arrangement'> & { layerMedia?: Project['layerMedia'] }
  /** By media id, audio track id or `assetId`. Missing entries are simply not checked. */
  loudness?: ReadonlyMap<string, LoudnessInfo> | Record<string, LoudnessInfo>
}

// Limits (documented so the wording and the tests agree).
export const SHORT_SCENE = 1
export const LONG_SCENE = 45
export const PEAK_LIMIT_DB = -1
export const QUIET_LUFS = -30
export const LOUD_LUFS = -9
export const SPREAD_LU = 10
export const OVERLAP_FRACTION = 0.25
const MAX_REFS = 12

const r1 = (n: number): number => Math.round(n * 10) / 10
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const lookup = (m: CheckInput['loudness'], k: string): LoudnessInfo | undefined => (!m ? undefined : m instanceof Map ? m.get(k) : Object.prototype.hasOwnProperty.call(m, k) ? (m as Record<string, LoudnessInfo>)[k] : undefined)
const names = (l: string[]): string => (l.length <= 3 ? l.join(', ') : `${l.slice(0, 3).join(', ')} and ${l.length - 3} more`)
const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// ---- checks ---------------------------------------------------------------------------------------

function missingMedia(p: CheckInput['project']): Finding[] {
  const out: Finding[] = []
  const media = [...p.media, ...(p.layerMedia ?? [])].filter((m) => m.missing)
  if (media.length)
    out.push({ kind: 'missing-media', severity: 'problem', message: `${media.length} media file${media.length === 1 ? ' is' : 's are'} missing and will not appear in the export: ${names(media.map((m) => m.title ?? m.name))}.`, refs: media.slice(0, MAX_REFS).map((m) => m.id) })
  const audio = p.audio.filter((a) => a.missing)
  if (audio.length)
    out.push({ kind: 'missing-media', severity: 'problem', message: `${audio.length} audio track${audio.length === 1 ? ' is' : 's are'} missing: ${names(audio.map((a) => a.title ?? a.name))}.`, refs: audio.slice(0, MAX_REFS).map((a) => a.id) })
  return out
}

function pacing(p: CheckInput['project']): Finding[] {
  const scenes = p.arrangement.scenes
  if (!scenes.length) return [{ kind: 'empty', severity: 'problem', message: 'The montage has no scenes, so there is nothing to export.', refs: [] }]
  const out: Finding[] = []
  const short = scenes.filter((s) => s.duration > 0 && s.duration < SHORT_SCENE)
  const long = scenes.filter((s) => s.duration > LONG_SCENE)
  if (short.length)
    out.push({ kind: 'pacing', severity: 'warning', message: `${short.length} scene${short.length === 1 ? ' is' : 's are'} shorter than ${SHORT_SCENE} s (shortest ${r1(Math.min(...short.map((s) => s.duration)))} s); viewers may not register them.`, refs: short.slice(0, MAX_REFS).map((s) => s.id) })
  if (long.length)
    out.push({ kind: 'pacing', severity: 'note', message: `${long.length} scene${long.length === 1 ? ' runs' : 's run'} longer than ${LONG_SCENE} s (longest ${r1(Math.max(...long.map((s) => s.duration)))} s); consider cutting or adding variety.`, refs: long.slice(0, MAX_REFS).map((s) => s.id) })
  const total = p.arrangement.duration
  if (finite(total) && total > 0 && scenes.length >= 3) {
    const avg = total / scenes.length
    out.push({ kind: 'pacing', severity: 'note', message: `${scenes.length} scenes over ${mmss(total)}: ${r1(avg)} s per scene on average (${avg < 4 ? 'fast' : avg < 12 ? 'medium' : 'calm'} pace).`, refs: [] })
  }
  return out
}

function loudness(p: CheckInput['project'], info: CheckInput['loudness']): Finding[] {
  const out: Finding[] = []
  const rows: { id: string; label: string; l: LoudnessInfo }[] = []
  for (const a of p.audio) {
    if (a.mute || a.missing) continue
    const l = lookup(info, a.id) ?? (a.assetId ? lookup(info, a.assetId) : undefined)
    if (l) rows.push({ id: a.id, label: a.title ?? a.name, l })
  }
  const silent = rows.filter((r) => r.l.silent)
  if (silent.length) out.push({ kind: 'loudness', severity: 'warning', message: `${names(silent.map((r) => r.label))} ${silent.length === 1 ? 'has' : 'have'} no audible sound.`, refs: silent.slice(0, MAX_REFS).map((r) => r.id) })
  const live = rows.filter((r) => !r.l.silent && finite(r.l.lufs))
  const hot = rows.filter((r) => !r.l.silent && finite(r.l.peak) && r.l.peak > PEAK_LIMIT_DB)
  if (hot.length) out.push({ kind: 'loudness', severity: 'warning', message: `${names(hot.map((r) => r.label))} peak${hot.length === 1 ? 's' : ''} above ${PEAK_LIMIT_DB} dBFS (${r1(Math.max(...hot.map((r) => r.l.peak as number)))} dBFS), which risks clipping.`, refs: hot.slice(0, MAX_REFS).map((r) => r.id) })
  const quiet = live.filter((r) => (r.l.lufs as number) < QUIET_LUFS)
  if (quiet.length) out.push({ kind: 'loudness', severity: 'warning', message: `${names(quiet.map((r) => r.label))} ${quiet.length === 1 ? 'is' : 'are'} very quiet (${r1(Math.min(...quiet.map((r) => r.l.lufs as number)))} LUFS); raise the gain or normalize.`, refs: quiet.slice(0, MAX_REFS).map((r) => r.id) })
  const loud = live.filter((r) => (r.l.lufs as number) > LOUD_LUFS)
  if (loud.length) out.push({ kind: 'loudness', severity: 'warning', message: `${names(loud.map((r) => r.label))} ${loud.length === 1 ? 'is' : 'are'} very loud (${r1(Math.max(...loud.map((r) => r.l.lufs as number)))} LUFS).`, refs: loud.slice(0, MAX_REFS).map((r) => r.id) })
  if (live.length >= 2) {
    const lo = Math.min(...live.map((r) => r.l.lufs as number))
    const hi = Math.max(...live.map((r) => r.l.lufs as number))
    if (hi - lo > SPREAD_LU) out.push({ kind: 'loudness', severity: 'note', message: `Tracks differ by ${r1(hi - lo)} LU (${r1(lo)} to ${r1(hi)} LUFS); the level will jump between them.`, refs: live.slice(0, MAX_REFS).map((r) => r.id) })
  }
  return out
}

interface Shown {
  id: string
  name: string
  from: number
  to: number
  x: number
  y: number
  w: number
  h: number
}

/** Texts on the whole picture, with the window in which they can be on screen (approximate: the script's own timing rules are not replayed). */
function shownTexts(p: CheckInput['project']): Shown[] {
  const a = p.arrangement
  const end = finite(a.duration) ? a.duration : 0
  const sceneAt = new Map(a.scenes.map((s) => [s.id, s]))
  const out: Shown[] = []
  for (const t of a.texts ?? []) {
    if (t.hidden || t.target !== 'frame' || ![t.x, t.y, t.w, t.h, t.start].every(finite) || t.w <= 0 || t.h <= 0) continue
    const sc = t.scene ? sceneAt.get(t.scene) : undefined
    if (t.scene && !sc) continue
    const base = sc ? sc.start : 0
    const limit = sc ? sc.start + sc.duration : end
    const from = base + Math.max(0, t.start)
    const to = Math.min(limit, finite(t.span) && t.span > 0 ? from + t.span : limit)
    if (to - from <= 0.05) continue
    out.push({ id: t.id, name: t.name || t.id, from, to, x: t.x, y: t.y, w: t.w, h: t.h })
  }
  return out
}

function textOverlap(p: CheckInput['project']): Finding[] {
  const list = shownTexts(p)
  const hits: [Shown, Shown, number][] = []
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]
      const b = list[j]
      const t = Math.min(a.to, b.to) - Math.max(a.from, b.from)
      if (t <= 0.05) continue
      const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      if (ix <= 0 || iy <= 0) continue
      const frac = (ix * iy) / Math.min(a.w * a.h, b.w * b.h)
      if (frac >= OVERLAP_FRACTION) hits.push([a, b, frac])
    }
  if (!hits.length) return []
  const ids = [...new Set(hits.flatMap(([a, b]) => [a.id, b.id]))]
  const [a, b, f] = hits[0]
  const more = hits.length > 1 ? ` (and ${hits.length - 1} more pair${hits.length === 2 ? '' : 's'})` : ''
  return [{ kind: 'text-overlap', severity: 'warning', message: `Texts "${a.name}" and "${b.name}" cover ${Math.round(f * 100)}% of the smaller box at the same time${more}. Boxes are compared by position and timing only.`, refs: ids.slice(0, MAX_REFS) }]
}

const ORDER: Record<Severity, number> = { problem: 0, warning: 1, note: 2 }

export function checkBeforeExport(input: CheckInput): Finding[] {
  const all = [...missingMedia(input.project), ...pacing(input.project), ...loudness(input.project, input.loudness), ...textOverlap(input.project)]
  return all.map((f, i) => ({ f, i })).sort((x, y) => ORDER[x.f.severity] - ORDER[y.f.severity] || x.i - y.i).map((x) => x.f)
}

export const hasBlocker = (f: readonly Finding[]): boolean => f.some((x) => x.severity === 'problem')

export function phraseFindings(f: readonly Finding[]): string {
  if (!f.length) return 'No problems found before export.'
  const label: Record<Severity, string> = { problem: 'Fix before exporting', warning: 'Check', note: 'Note' }
  return f.map((x) => `${label[x.severity]}: ${x.message}`).join('\n')
}

// ---- fixes ----------------------------------------------------------------------------------------

export const FIX_TARGET_LUFS = -14

/**
 * The one fix that exists today: a loudness finding becomes `audio.setGain` ops that move each named track to
 * `FIX_TARGET_LUFS` (gain change clamped to -24..+12 dB). Null when the finding is not about level or no track has a measured level.
 */
export function loudnessFix(project: Pick<Project, 'audio'>, finding: Finding, info: CheckInput['loudness'], target = FIX_TARGET_LUFS): Batch | null {
  if (finding.kind !== 'loudness') return null
  const ops: OpCall[] = []
  for (const id of finding.refs) {
    const a = project.audio.find((t) => t.id === id)
    if (!a || a.mute || a.missing) continue
    const l = lookup(info, a.id) ?? (a.assetId ? lookup(info, a.assetId) : undefined)
    if (!l || l.silent || !finite(l.lufs)) continue
    const delta = Math.max(-24, Math.min(12, target - l.lufs))
    const gain = Math.max(-60, Math.min(24, r1((finite(a.gain) ? a.gain : 0) + delta)))
    if (Math.abs(delta) < 0.5 || gain === (a.gain ?? 0)) continue
    ops.push({ id: `o${ops.length + 1}`, op: 'audio.setGain', args: { id: a.id, gain } as never })
  }
  return ops.length ? { v: OPS_VERSION, label: `Set music to about ${target} LUFS`, ops } : null
}

// ---- export targets -------------------------------------------------------------------------------

export type TargetId = 'youtube' | 'phone' | 'tv'
export const TARGET_IDS: readonly TargetId[] = ['youtube', 'phone', 'tv']

export interface TargetPreset {
  id: TargetId
  label: string
  resolution: Resolution
  fps: number
  format: ExportFormatId
  quality: OutputQuality
  /** Loudness the platform aims for, LUFS (advice only; the app does not change the audio). */
  lufs: number
  why: string
}

export const TARGETS: Record<TargetId, TargetPreset> = {
  youtube: { id: 'youtube', label: 'YouTube', resolution: '1920x1080', fps: 30, format: 'mp4-h264', quality: 'standard', lufs: -14, why: 'Full HD H.264 plays everywhere and YouTube re-encodes it anyway.' },
  phone: { id: 'phone', label: 'Phone (vertical)', resolution: '1080x1920', fps: 30, format: 'mp4-h264', quality: 'small', lufs: -14, why: 'Vertical 1080x1920 fills a phone screen; a small file shares faster.' },
  tv: { id: 'tv', label: 'TV', resolution: '3840x2160', fps: 30, format: 'mp4-hevc', quality: 'high', lufs: -23, why: '4K HEVC at high quality for a TV; broadcast loudness is about -23 LUFS.' }
}

export interface SettingChange {
  field: 'resolution' | 'fps' | 'format' | 'quality'
  from: string
  to: string
}

export interface TargetAdvice {
  target: TargetId
  label: string
  /** Only the settings that differ from the project's now. */
  changes: SettingChange[]
  /** The settings to apply (a patch of the render settings, existing fields only). */
  patch: Pick<RenderSettings, 'resolution' | 'fps' | 'quality'> & { format: ExportFormatId }
  /** Rough file size, bytes, from the export estimator's formula; null when the length or size is unknown. */
  bytes: number | null
  /** Same estimate for the project's current settings, to compare. */
  currentBytes: number | null
  loudnessAdvice: string
  why: string
}

function size(res: string, fps: number, format: ExportFormatId, quality: OutputQuality, seconds: number, withAudio: boolean): number | null {
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(res)
  if (!m || !finite(seconds) || seconds <= 0 || !(fps > 0)) return null
  return Math.round(estimateOutputBytes(exportFormat(format), quality, Number(m[1]), Number(m[2]), fps, seconds, withAudio))
}

export function targetAdvice(target: TargetId, render: Pick<RenderSettings, 'resolution' | 'fps' | 'quality' | 'format'>, seconds: number, withAudio = true): TargetAdvice | null {
  const t = (TARGETS as Record<string, TargetPreset | undefined>)[target]
  if (!t) return null
  const cur = { resolution: String(render.resolution), fps: render.fps, format: (render.format ?? 'mp4-h264') as ExportFormatId, quality: render.quality }
  const changes: SettingChange[] = []
  if (cur.resolution !== t.resolution) changes.push({ field: 'resolution', from: cur.resolution, to: t.resolution })
  if (cur.fps !== t.fps) changes.push({ field: 'fps', from: String(cur.fps), to: String(t.fps) })
  if (cur.format !== t.format) changes.push({ field: 'format', from: cur.format, to: t.format })
  if (cur.quality !== t.quality) changes.push({ field: 'quality', from: cur.quality, to: t.quality })
  return {
    target,
    label: t.label,
    changes,
    patch: { resolution: t.resolution, fps: t.fps, format: t.format, quality: t.quality },
    bytes: size(t.resolution, t.fps, t.format, t.quality, seconds, withAudio),
    currentBytes: size(cur.resolution, cur.fps, cur.format, cur.quality, seconds, withAudio),
    loudnessAdvice: `Aim for about ${t.lufs} LUFS integrated with peaks below ${PEAK_LIMIT_DB} dBFS.`,
    why: t.why
  }
}

const mb = (b: number): string => (b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`)

export function phraseAdvice(a: TargetAdvice): string {
  const head = a.changes.length ? `For ${a.label}, change ${a.changes.map((c) => `${c.field} ${c.from} to ${c.to}`).join(', ')}.` : `Your settings already suit ${a.label}.`
  const sz = a.bytes !== null ? ` Estimated file size about ${mb(a.bytes)}${a.currentBytes !== null && a.changes.length ? ` (now about ${mb(a.currentBytes)})` : ''}.` : ''
  return `${head}${sz} ${a.loudnessAdvice} ${a.why}`
}
