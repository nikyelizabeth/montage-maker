/**
 * Live setup wizard recommendations (LV-1 / BC-setup-wizard). Pure: no I/O, no Electron, no network.
 * Dark behind `liveStudio`. Advisory only — Apply writes suggested profile fields; Go Live stays a separate click.
 *
 * Capacity inputs are either measured (upload probe + hardware.ts cores/encoder tests) or clearly labelled
 * simulated fixtures for CI. Platform rules here are safe generic caps (resolution/fps/bitrate/preset), never
 * hard-coded ingest URLs.
 */
import type { BroadcastProfile } from './broadcastProfile'

export type CapacityTier = 'low' | 'mid' | 'high'

/** How the capacity numbers were obtained — UI must show "simulated" when not measured. */
export type CapacitySource = 'measured' | 'simulated'

export interface CapacitySample {
  tier: CapacityTier
  /** Estimated usable upload in kbps, or null when unknown. */
  uploadKbps: number | null
  source: CapacitySource
  logicalCores?: number
  /** Honest encoder class for today's Go Live path (software x264) or when HW encode tests passed. */
  encoderHint?: 'software' | 'hardware'
}

export interface SetupRecommendation {
  width: number
  height: number
  fps: number
  videoKbps: number
  preset: BroadcastProfile['preset']
  /** Encoder id shown to the person; Go Live today always uses libx264. */
  encoder: 'libx264'
  tier: CapacityTier
  source: CapacitySource
  label: string
  rationale: string
}

/** CI / unit fixtures: clearly labelled simulated low / mid / high capacity. */
export const SIMULATED_CAPACITY: Readonly<Record<CapacityTier, CapacitySample>> = {
  low: { tier: 'low', uploadKbps: 2_000, source: 'simulated', logicalCores: 2, encoderHint: 'software' },
  mid: { tier: 'mid', uploadKbps: 6_000, source: 'simulated', logicalCores: 6, encoderHint: 'software' },
  high: { tier: 'high', uploadKbps: 15_000, source: 'simulated', logicalCores: 12, encoderHint: 'hardware' }
}

const PLATFORM_RULES: Readonly<Record<CapacityTier, Omit<SetupRecommendation, 'tier' | 'source' | 'label' | 'rationale' | 'videoKbps'> & { baseKbps: number }>> = {
  low: { width: 854, height: 480, fps: 30, baseKbps: 1_500, preset: 'ultrafast', encoder: 'libx264' },
  mid: { width: 1280, height: 720, fps: 30, baseKbps: 3_500, preset: 'veryfast', encoder: 'libx264' },
  high: { width: 1920, height: 1080, fps: 30, baseKbps: 6_000, preset: 'veryfast', encoder: 'libx264' }
}

/** Map hardware.ts-shaped info to a capacity tier (CPU/RAM/encoder tests). Pure. */
export function capacityTierFromHardware(hw: {
  logicalCores: number
  totalRamBytes: number
  tests?: ReadonlyArray<{ role: string; ok: boolean; kind?: string }>
}): CapacityTier {
  const cores = Math.max(1, Math.floor(hw.logicalCores || 1))
  const ramGb = (hw.totalRamBytes || 0) / (1024 ** 3)
  const hwEncode = (hw.tests ?? []).some((t) => t.role === 'encode' && t.ok && t.kind !== 'x264' && t.kind !== 'mf')
  if (cores >= 10 && ramGb >= 12) return 'high'
  if (cores >= 8 && ramGb >= 8 && hwEncode) return 'high'
  if (cores >= 4 && ramGb >= 6) return 'mid'
  return 'low'
}

/** Prefer the weaker of upload-derived tier and hardware tier so recommendations stay safe. */
export function combineCapacityTiers(upload: CapacityTier | null, hardware: CapacityTier): CapacityTier {
  const rank = { low: 0, mid: 1, high: 2 }
  if (!upload) return hardware
  return rank[upload] <= rank[hardware] ? upload : hardware
}

/** Derive an upload tier from measured kbps (null → unknown, caller keeps hardware-only). */
export function uploadTierFromKbps(uploadKbps: number | null): CapacityTier | null {
  if (uploadKbps === null || !(uploadKbps > 0)) return null
  if (uploadKbps < 3_500) return 'low'
  if (uploadKbps < 8_000) return 'mid'
  return 'high'
}

/**
 * Advisory recommendation from a capacity sample. Video bitrate is capped to ~70% of measured upload
 * when known, and always within BroadcastProfile limits (200–30000).
 */
export function recommendSetup(sample: CapacitySample): SetupRecommendation {
  const rule = PLATFORM_RULES[sample.tier]
  let videoKbps = rule.baseKbps
  if (sample.uploadKbps !== null && sample.uploadKbps > 0) {
    videoKbps = Math.min(videoKbps, Math.max(200, Math.floor(sample.uploadKbps * 0.7)))
  }
  videoKbps = Math.min(30_000, Math.max(200, videoKbps))
  const srcNote = sample.source === 'simulated' ? 'Simulated capacity (not measured on this network).' : 'Measured on the server address you typed.'
  return {
    width: rule.width,
    height: rule.height,
    fps: rule.fps,
    videoKbps,
    preset: rule.preset,
    encoder: rule.encoder,
    tier: sample.tier,
    source: sample.source,
    label: `${rule.width}×${rule.height} @ ${rule.fps} · ${videoKbps} kbps · ${rule.preset}`,
    rationale: `${srcNote} Tier ${sample.tier}: safe generic platform caps for this computer and upload.`
  }
}

/** Apply recommendation fields onto a broadcast profile (keeps id/name/urls). */
export function applyRecommendationToProfile(profile: BroadcastProfile, rec: SetupRecommendation): BroadcastProfile {
  return {
    ...profile,
    width: rec.width,
    height: rec.height,
    fps: rec.fps,
    videoKbps: rec.videoKbps,
    preset: rec.preset
  }
}

/** localStorage keys the wizard and Go Live panel share for applied advisory settings. */
export const SETUP_STORAGE = {
  width: 'mm.live.setup.width',
  height: 'mm.live.setup.height',
  fps: 'mm.live.setup.fps',
  videoKbps: 'mm.live.setup.videoKbps',
  preset: 'mm.live.setup.preset',
  tier: 'mm.live.setup.tier',
  source: 'mm.live.setup.source'
} as const

/**
 * Same-window signal after Apply writes SETUP_STORAGE / server URL.
 * (`storage` events do not fire in the writing window.)
 */
export const SETUP_APPLIED_EVENT = 'mm-live-setup-applied'
