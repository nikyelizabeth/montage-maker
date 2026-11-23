/**
 * AU-mix-tools (MX-11 gain staging, MX-12 masking, MX-13 assistant), pure. Local heuristics over measurements that come from
 * the shared analysis cache (`analysis.ts` rms + at most `ANALYSIS_CAPS.bands` bands); nothing here touches disk, IPC, the
 * audio thread or the network. A plan is a list of suggestions; each carries the ordinary `MusicCommand` that applies it, so
 * applying is one undoable `batch` through the normal music model (no second mix path). Never applied silently.
 */
import { defaultParams, canonicalParams, newInsert, type MusicInsert } from '../audioInserts'
import type { MusicCommand } from './model'

/** Nominal centres of the 8 cached analysis bands (octave spacing). The analyser's layout is injectable via `bandHz`. */
export const MIX_BAND_HZ: readonly number[] = [63, 125, 250, 500, 1000, 2000, 4000, 8000]

export type MixTarget = 'neutral' | 'speech' | 'music' | 'loud'

/** Peak headroom and RMS aims per target (dBFS). */
export const MIX_TARGETS: Record<MixTarget, { peakDb: number; rmsDb: number }> = {
  neutral: { peakDb: -6, rmsDb: -20 },
  speech: { peakDb: -3, rmsDb: -18 },
  music: { peakDb: -6, rmsDb: -18 },
  loud: { peakDb: -3, rmsDb: -14 }
}

/** What the planner knows about one track: levels measured from cached analysis (post-fader gain is `gainDb`). */
export interface MixTrackMeasure {
  trackId: string
  name: string
  /** Current track fader in dB. */
  gainDb: number
  /** Loudest hop RMS / peak-ish level of the track's material at unity gain (dBFS); null = not analysed. */
  peakDb: number | null
  rmsDb: number | null
  /** Mean band levels in dB (length <= 8); absent = no band analysis. */
  bandsDb?: number[]
  /** Existing inserts, kept when an EQ suggestion is added. */
  inserts?: MusicInsert[]
  muted?: boolean
}

export interface MixGoals {
  target: MixTarget
  /** Only moves larger than this many dB are proposed. */
  minMoveDb?: number
}

export type MixStepKind = 'gain' | 'masking-eq' | 'master'

export interface MixStep {
  id: string
  kind: MixStepKind
  trackId: string
  /** One plain sentence: why the move is proposed. */
  explain: string
  /** Before/after for the preview (dB). */
  fromDb: number
  toDb: number
  command: MusicCommand
}

export interface MaskingFinding {
  a: string
  b: string
  /** Index of the band where both are loud and close. */
  band: number
  hz: number
  /** Overlap strength 0..1. */
  severity: number
  /** The quieter-priority track that should give way. */
  yieldTo: string
  yielder: string
}

export interface MixToolsPlan {
  goals: MixGoals
  steps: MixStep[]
  masking: MaskingFinding[]
}

const clampDb = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x))
const round1 = (x: number): number => Math.round(x * 10) / 10
const usable = (m: MixTrackMeasure): boolean => m.muted !== true && m.peakDb !== null && Number.isFinite(m.peakDb)

/** MX-11: move each track so its loudest material peaks at the target headroom. Muted/unanalysed tracks are left alone. */
export function planGainStaging(tracks: readonly MixTrackMeasure[], goals: MixGoals): MixStep[] {
  const { peakDb } = MIX_TARGETS[goals.target]
  const minMove = goals.minMoveDb ?? 1
  const steps: MixStep[] = []
  for (const t of tracks) {
    if (!usable(t)) continue
    // Current output peak = material peak + fader. Wanted fader = target - material peak.
    const wanted = round1(clampDb(peakDb - (t.peakDb as number), -60, 12))
    if (Math.abs(wanted - t.gainDb) < minMove) continue
    steps.push({
      id: `gain:${t.trackId}`,
      kind: 'gain',
      trackId: t.trackId,
      explain: `${t.name} peaks at ${round1((t.peakDb as number) + t.gainDb)} dBFS; ${wanted > t.gainDb ? 'raise' : 'lower'} it to leave ${-peakDb} dB headroom.`,
      fromDb: t.gainDb,
      toDb: wanted,
      command: { op: 'setTrack', id: t.trackId, gainDb: wanted }
    })
  }
  return steps
}

/**
 * MX-12: two audible tracks collide when, in the same band, both sit within `closeDb` of each other and both are loud
 * (within `loudDb` of their own loudest band). The track with the lower average level yields (it is the supporting part).
 */
export function detectMasking(
  tracks: readonly MixTrackMeasure[],
  opts: { closeDb?: number; loudDb?: number; bandHz?: readonly number[]; minSeverity?: number } = {}
): MaskingFinding[] {
  const closeDb = opts.closeDb ?? 3
  const loudDb = opts.loudDb ?? 6
  const hz = opts.bandHz ?? MIX_BAND_HZ
  const minSeverity = opts.minSeverity ?? 0.3
  const cand = tracks.filter((t) => t.muted !== true && t.bandsDb && t.bandsDb.length > 0)
  const out: MaskingFinding[] = []
  for (let i = 0; i < cand.length; i++) {
    for (let j = i + 1; j < cand.length; j++) {
      const A = cand[i]
      const B = cand[j]
      const a = A.bandsDb as number[]
      const b = B.bandsDb as number[]
      const maxA = Math.max(...a)
      const maxB = Math.max(...b)
      let best: { band: number; sev: number } | null = null
      for (let k = 0; k < Math.min(a.length, b.length); k++) {
        if (a[k] < maxA - loudDb || b[k] < maxB - loudDb) continue
        const diff = Math.abs(a[k] + A.gainDb - (b[k] + B.gainDb))
        if (diff > closeDb) continue
        const sev = (1 - diff / closeDb) * 0.5 + 0.5 * clampDb((Math.min(a[k] - (maxA - loudDb), b[k] - (maxB - loudDb))) / loudDb, 0, 1)
        if (!best || sev > best.sev) best = { band: k, sev }
      }
      if (!best || best.sev < minSeverity) continue
      const meanA = a.reduce((s, x) => s + x, 0) / a.length + A.gainDb
      const meanB = b.reduce((s, x) => s + x, 0) / b.length + B.gainDb
      const yielder = meanA <= meanB ? A : B
      const other = yielder === A ? B : A
      out.push({
        a: A.trackId,
        b: B.trackId,
        band: best.band,
        hz: hz[best.band] ?? MIX_BAND_HZ[best.band] ?? 1000,
        severity: round1(best.sev * 100) / 100,
        yieldTo: other.trackId,
        yielder: yielder.trackId
      })
    }
  }
  return out.sort((x, y) => y.severity - x.severity)
}

/** A bell cut on the yielding track at the colliding band, merged into its existing inserts (setInserts replaces the list). */
export function maskingEqStep(t: MixTrackMeasure, f: MaskingFinding, otherName: string, insertId: string): MixStep {
  const cutDb = -round1(1.5 + 3 * f.severity)
  const params = defaultParams('eq').slice()
  // Band 2 (bell) for low-mids and below, band 3 above; params are f,g,q per band.
  const n = f.hz < 1000 ? 2 : 3
  params[(n - 1) * 3] = f.hz
  params[(n - 1) * 3 + 1] = cutDb
  const eq: MusicInsert = { ...newInsert(insertId, 'eq'), params: canonicalParams('eq', params) }
  return {
    id: `eq:${t.trackId}:${f.band}`,
    kind: 'masking-eq',
    trackId: t.trackId,
    explain: `${t.name} and ${otherName} compete around ${f.hz} Hz; cut ${t.name} by ${-cutDb} dB there so ${otherName} stays clear.`,
    fromDb: 0,
    toDb: cutDb,
    command: { op: 'setInserts', target: t.trackId, inserts: [...(t.inserts ?? []), eq], label: 'Masking EQ cut' }
  }
}

/** MX-13: ordered plan = gain staging first (levels), then masking cuts (one per yielding track), master last. */
export function planMixTools(
  tracks: readonly MixTrackMeasure[],
  goals: MixGoals,
  newId: () => string,
  opts: { master?: { gainDb: number; peakDb: number | null } } = {}
): MixToolsPlan {
  const gain = planGainStaging(tracks, goals)
  // Masking is judged after the gain moves, so apply them to the measures first.
  const staged = tracks.map((t) => {
    const g = gain.find((s) => s.trackId === t.trackId)
    return g ? { ...t, gainDb: g.toDb } : t
  })
  const masking = detectMasking(staged)
  const byId = new Map(tracks.map((t) => [t.trackId, t]))
  const eqSteps: MixStep[] = []
  const seen = new Set<string>()
  for (const f of masking) {
    if (seen.has(f.yielder)) continue
    seen.add(f.yielder)
    const t = byId.get(f.yielder)
    const o = byId.get(f.yieldTo)
    if (t && o) eqSteps.push(maskingEqStep(t, f, o.name, newId()))
  }
  const steps = [...gain, ...eqSteps]
  if (opts.master && opts.master.peakDb !== null) {
    const want = round1(clampDb(MIX_TARGETS[goals.target].peakDb - opts.master.peakDb, -24, 6))
    if (Math.abs(want - opts.master.gainDb) >= (goals.minMoveDb ?? 1)) {
      steps.push({
        id: 'master',
        kind: 'master',
        trackId: 'master',
        explain: `Master peaks near ${round1(opts.master.peakDb + opts.master.gainDb)} dBFS; set master gain to ${want} dB for the ${goals.target} target.`,
        fromDb: opts.master.gainDb,
        toDb: want,
        command: { op: 'setMaster', gainDb: want }
      })
    }
  }
  return { goals, steps, masking }
}

/** Apply = ONE undoable batch of the chosen steps (all when `only` is absent). Returns null when nothing is selected. */
export function mixPlanToCommand(plan: MixToolsPlan, only?: ReadonlySet<string>): MusicCommand | null {
  const chosen = plan.steps.filter((s) => !only || only.has(s.id))
  if (chosen.length === 0) return null
  return { op: 'batch', label: 'Apply mix suggestions', commands: chosen.map((s) => s.command) }
}
