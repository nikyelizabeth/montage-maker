/**
 * Resource tier and hardware class types (SA3). Policy: docs/spec/2026-11-05-resource-tiers.md.
 * Types and constants only: scheduler.ts behaviour is unchanged in 1.6.5.
 */

/** 1 real-time audio, 2 live output and recording, 3 interaction, 4 interactive preview and normal jobs, 5 background. */
export type ResourceTier = 1 | 2 | 3 | 4 | 5

export const RESOURCE_TIERS: readonly ResourceTier[] = [1, 2, 3, 4, 5]

export const TIER_NAMES: Record<ResourceTier, string> = {
  1: 'Real-time audio',
  2: 'Live output and recording',
  3: 'Interaction',
  4: 'Interactive preview and normal jobs',
  5: 'Background'
}

/** Tiers that never wait on scheduler.ts; they reserve their own resources or fail with a message. */
export const NEVER_WAITS_ON_SCHEDULER: ReadonlySet<ResourceTier> = new Set<ResourceTier>([1, 2])

/** Hardware classes are defined by measurement (hardware matrix, 1.6.25); these are placeholders. */
export type HardwareClass = 'basic' | 'midrange' | 'high-end'

/** Engine lifecycle states for components that start lazily and stop when idle. */
export type EngineState = 'off' | 'starting' | 'running' | 'idle' | 'stopping'

/** Encoder session ceilings per vendor as read from detection; the fallback is used when a vendor is unknown. */
export interface EncoderSessionLimit {
  vendor: string
  /** Ceiling reported by the driver or vendor documentation; a guarantee is never assumed. */
  ceiling: number
  /** Where the value came from. */
  source: 'detected' | 'vendor-doc' | 'fallback'
}
