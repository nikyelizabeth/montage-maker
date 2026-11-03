// Licensing hook (plan section 8). Nothing limits profiles yet; creation, import and "become hidden" ask here.
// Existing profiles beyond a lower limit stay usable and removable: only creation is ever blocked.
import type { AiSettings, IndexLevel } from './ai'

export function profileLimit(): number {
  return Infinity
}

export type CanCreate = { ok: true } | { ok: false; reason: string }

export function canCreateProfile(visibleCount: number, limit: number = profileLimit()): CanCreate {
  if (visibleCount >= limit) return { ok: false, reason: `This installation allows ${limit} profile${limit === 1 ? '' : 's'}.` }
  return { ok: true }
}

// ---- Per-profile capabilities (AI plan 2.4) ----

/** What the signed-in profile may do with the AI features. */
export interface Capabilities {
  /** May download and remove models (and turn on model-based search). */
  aiModels: boolean
  /** May use the assistant. */
  assistant: boolean
}

export interface CapabilityFacts {
  /** Profiles are set up and this process is a profile (not the legacy single-user mode or the picker). */
  inProfile: boolean
  /** This is the picker process, which never runs the AI features. */
  picker?: boolean
  isAdmin: boolean
}

const NONE: Capabilities = { aiModels: false, assistant: false }
const ALL: Capabilities = { aiModels: true, assistant: true }

/**
 * The owner (single-user mode) and an administrator profile get everything; any other profile gets nothing and cannot
 * enable it. A restricted profile can still read the machine-wide models folder, but that needs no capability.
 * Licensing may narrow this later; this is the one place that decides.
 */
export function capabilitiesFor(f: CapabilityFacts): Capabilities {
  if (f.picker) return { ...NONE }
  if (!f.inProfile) return { ...ALL }
  return f.isAdmin ? { ...ALL } : { ...NONE }
}

/** Settings as they may take effect for a profile: switches the profile may not use are forced off. */
export function effectiveAi(ai: AiSettings | undefined, level: IndexLevel | undefined, caps: Capabilities): { ai: AiSettings; level: IndexLevel | undefined } {
  const next: AiSettings = { ...(ai ?? {}) }
  if (!caps.assistant) {
    next.assistant = false
    next.allowProtected = false
    next.cloud = { enabled: false }
    next.mode = 'ask'
    next.autoApply = false
  }
  return { ai: next, level: level === 'smart' && !caps.aiModels ? 'basic' : level }
}
