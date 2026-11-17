/**
 * Acoustic Space Designer, main side (FEATURE-acoustic-space-designer cp2): holds the last measured impulse response in
 * memory (never on disk; the renderer only gets a level verdict and a small peak overview), and saves it with the person's
 * edits as project audio through spaceIrStore (encrypted for a protected project or profile). Electron-free.
 */
import type { DeviceController, SpaceMeasureRequest } from './audioDevices'
import { saveSpaceIr, type SavedSpaceIr } from './spaceIrStore'
import { applySpaceEdit, encodeWavFloat32, spaceName, validSpaceEdit } from '../shared/music/spacePresets'
import type { LevelVerdict } from '../shared/music/spaceMeasure'

type Result<T> = { ok: true; value: T } | { ok: false; error: string }

/** Peak overview buckets sent to the renderer for the result preview. */
export const OVERVIEW_BUCKETS = 240

/** Only the known numeric fields of an untrusted measure request (ranges are checked by the controller and the service). */
export function validateMeasureRequest(raw: unknown): SpaceMeasureRequest {
  const o = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const out: SpaceMeasureRequest = {}
  for (const k of ['startHz', 'endHz', 'seconds', 'level', 'tailSeconds'] as const) {
    const v = o[k]
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v
  }
  const ch = o['inputChannel']
  if (typeof ch === 'number' && Number.isInteger(ch) && ch >= 1 && ch <= 64) out.inputChannel = ch
  return out
}

/** Peak (0..1, linear) of each of `buckets` equal slices of `x`. */
export function peakOverview(x: Float32Array, buckets = OVERVIEW_BUCKETS): number[] {
  const out: number[] = []
  if (x.length === 0) return out
  let peak = 0
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]!))
  for (let b = 0; b < buckets; b++) {
    const from = Math.floor((b * x.length) / buckets), to = Math.max(from + 1, Math.floor(((b + 1) * x.length) / buckets))
    let m = 0
    for (let i = from; i < to && i < x.length; i++) m = Math.max(m, Math.abs(x[i]!))
    out.push(peak > 0 ? Math.round((m / peak) * 1000) / 1000 : 0)
  }
  return out
}

export interface MeasureSummary { level: LevelVerdict; recordedPeakDb: number | null; sampleRate: number; seconds: number; latencyMs: number; overview: number[] }

export class SpaceDesigner {
  private pending: { ir: Float32Array; rate: number } | null = null

  /** Measures through the controller; a usable IR replaces the pending one (a failed or silent run clears it). */
  async measure(c: Pick<DeviceController, 'measureSpace'>, raw: unknown): Promise<Result<MeasureSummary>> {
    this.pending = null
    const r = await c.measureSpace(validateMeasureRequest(raw))
    if (!r.ok) return r
    const m = r.value
    if (m.ir && m.ir.length > 0) this.pending = { ir: m.ir, rate: m.sampleRate }
    return { ok: true, value: {
      level: m.level,
      recordedPeakDb: Number.isFinite(m.recordedPeakDb) ? Math.round(m.recordedPeakDb * 10) / 10 : null,
      sampleRate: m.sampleRate,
      seconds: m.ir ? m.ir.length / m.sampleRate : 0,
      latencyMs: Math.round((m.latencyFrames / m.sampleRate) * 10000) / 10,
      overview: m.ir ? peakOverview(m.ir) : []
    } }
  }

  get hasPending(): boolean { return this.pending !== null }

  /** Overview of the pending IR with `edit` applied (the wizard's live preview); null when nothing is pending or edit is bad. */
  preview(rawEdit: unknown): number[] | null {
    const edit = validSpaceEdit(rawEdit)
    if (!this.pending || !edit) return null
    return peakOverview(applySpaceEdit([this.pending.ir], this.pending.rate, edit)[0]!)
  }

  /**
   * Saves the pending IR with `edit` as project audio (`domain` = active audio protection domain, null = plain). The reply
   * has the audio import's item shape so the renderer turns it into a music source the same way as an imported IR.
   */
  async save(raw: unknown, domain: string | null, register: (domain: string, file: string) => Promise<void>): Promise<Result<SavedSpaceIr & { presetName: string }>> {
    const o = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
    const edit = validSpaceEdit(o['edit'])
    if (!edit) return { ok: false, error: 'The edit settings are not valid.' }
    if (!this.pending) return { ok: false, error: 'Measure a room first.' }
    const presetName = spaceName(typeof o['name'] === 'string' ? o['name'] : '')
    const { ir, rate } = this.pending
    const out = applySpaceEdit([ir], rate, edit)
    if (out[0]!.length === 0) return { ok: false, error: 'Nothing is left after trimming. Shorten the trim.' }
    try {
      const saved = await saveSpaceIr(encodeWavFloat32(out, rate), { duration: out[0]!.length / rate, channels: 1, sampleRate: rate }, presetName, domain, register)
      return { ok: true, value: { ...saved, presetName } }
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'The space could not be saved.' }
    }
  }

  /** Forgets the pending IR (wizard closed, project or lock changed). */
  clear(): void { this.pending = null }
}
