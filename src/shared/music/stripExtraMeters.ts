/**
 * Mix strip GR / width / phase readouts (MixerV2). Display helpers only: values come from the host/engine or stay absent.
 * Never invent a reading — callers pass null when the service did not report that field.
 *
 * Units: grDb <= 0 (dB gain reduction); width -1..+1 when the host exposes a stereo-width meter (none per-track today);
 * phase -1..+1 correlation (Master scopes only today).
 */

/** Deepest insert gain reduction (dB, <= 0) from a meters `gr` array; null when the field was absent or empty. */
export function deepestGrDb(gr: readonly number[] | null | undefined): number | null {
  if (!gr || gr.length === 0) return null
  let min = 0
  for (const v of gr) {
    if (typeof v !== 'number' || !Number.isFinite(v) || v > 0) continue
    if (v < min) min = v
  }
  return min
}

/** GR fill 0..1 for a 24 dB range (0 = none, 1 = 24 dB or more reduction). Null input stays null. */
export function grFill(grDb: number | null): number | null {
  if (grDb === null || !Number.isFinite(grDb)) return null
  return Math.min(1, Math.max(0, -grDb / 24))
}

/** Format a GR reading for the strip: "—" when absent, else one-decimal dB (e.g. "-3.2"). */
export function formatGr(grDb: number | null): string {
  if (grDb === null || !Number.isFinite(grDb)) return '—'
  return (Math.round(Math.min(0, grDb) * 10) / 10).toFixed(1)
}

/**
 * Format a -1..+1 stereo meter (phase correlation or width) with a leading sign.
 * Null / non-finite → "—".
 */
export function formatSignedUnit(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—'
  const n = Math.max(-1, Math.min(1, v))
  const t = (Math.round(n * 100) / 100).toFixed(2)
  return n >= 0 ? `+${t}` : t
}

/** Width fill 0..1 from a -1..+1 host width (0 = mono, 1 = full width); null stays null. */
export function widthFill(width: number | null): number | null {
  if (width === null || !Number.isFinite(width)) return null
  return Math.min(1, Math.max(0, (width + 1) / 2))
}

export interface StripExtraReading {
  grDb: number | null
  /** Host stereo-width meter (-1..+1); null when the engine does not expose one for this strip. */
  width: number | null
  /** Host phase correlation (-1..+1); null when absent. */
  phase: number | null
}

/** Labels for the three MixerV2 extra-meter rows (GR bar, WIDTH bar, PHASE number). */
export function stripExtraLabels(r: StripExtraReading): { gr: string; width: string; phase: string } {
  return { gr: formatGr(r.grDb), width: formatSignedUnit(r.width), phase: formatSignedUnit(r.phase) }
}
