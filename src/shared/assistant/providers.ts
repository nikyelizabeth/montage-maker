/**
 * AI-P pure multi-provider registry (1.6.18). Discovery + capability matrix only.
 * Extends CLOUD_ADAPTERS / MODELS capability types — never a second ModelManager or assistant.
 * Credentials stay in main/ai/cloud + AI-credentials; no keys, no network here.
 */
import {
  ANTHROPIC,
  CLOUD_ADAPTERS,
  OPENAI_COMPATIBLE,
  type CloudAdapter,
  type CloudProviderId
} from './cloud'
import {
  isProviderCapabilities,
  type ProviderBooleanCapability,
  type ProviderCapabilities
} from '../models'

const PROVIDER_ID = /^[A-Za-z][A-Za-z0-9._:-]{0,63}$/

/** One registered cloud/local-compatible provider: wire adapter + advertised capabilities. */
export interface CloudProviderRegistration {
  adapter: CloudAdapter
  capabilities: ProviderCapabilities
}

export type CapabilityRefuse =
  | { ok: true }
  | { ok: false; code: 'unknown-provider' | 'unsupported-capability' | 'context-too-small'; message: string }

export interface CloudProviderRegistry {
  /** Empty array = registered. Never throws; duplicate/invalid entries are refused. */
  register(entry: CloudProviderRegistration): string[]
  get(id: string): CloudProviderRegistration | undefined
  /** Registration order. Independent providers stay listed side by side. */
  list(): readonly CloudProviderRegistration[]
  /**
   * Refuse an unsupported boolean capability without silent routing to another provider.
   * `streaming` / `tools` / `vision` / `audio` must be explicitly true on that provider.
   */
  requireCapability(id: string, kind: ProviderBooleanCapability): CapabilityRefuse
  /** Refuse when the provider does not advertise enough context tokens. */
  requireContext(id: string, minTokens: number): CapabilityRefuse
}

/** Today's L7 adapters: text Q&A only (stream:false on the wire); no tools/vision/audio. */
export const L7_TEXT_ONLY_CAPABILITIES: ProviderCapabilities = Object.freeze({
  tools: false,
  vision: false,
  audio: false,
  streaming: false,
  contextTokens: null
})

function validateEntry(entry: CloudProviderRegistration): string[] {
  const errs: string[] = []
  const id = entry?.adapter?.id
  if (typeof id !== 'string' || !PROVIDER_ID.test(id)) errs.push('id: must be 1-64 chars (letter, then letters/digits/._:-)')
  if (!entry?.adapter || typeof entry.adapter.label !== 'string' || !entry.adapter.label.trim()) errs.push('adapter.label: required')
  if (typeof entry?.adapter?.defaultBaseUrl !== 'string' || !entry.adapter.defaultBaseUrl) errs.push('adapter.defaultBaseUrl: required')
  if (typeof entry?.adapter?.build !== 'function') errs.push('adapter.build: required')
  if (typeof entry?.adapter?.parse !== 'function') errs.push('adapter.parse: required')
  if (!isProviderCapabilities(entry?.capabilities)) errs.push('capabilities: tools/vision/audio/streaming booleans + contextTokens null|positive int')
  return errs
}

/** Empty registry for fixtures; built-ins are not auto-seeded. */
export function createCloudProviderRegistry(): CloudProviderRegistry {
  const byId = new Map<string, CloudProviderRegistration>()
  const order: string[] = []

  return {
    register(entry) {
      const errs = validateEntry(entry)
      if (errs.length) return errs
      const id = entry.adapter.id
      if (byId.has(id)) return [`id: duplicate '${id}'`]
      const frozen: CloudProviderRegistration = {
        adapter: entry.adapter,
        capabilities: Object.freeze({ ...entry.capabilities })
      }
      byId.set(id, frozen)
      order.push(id)
      return []
    },
    get(id) {
      return byId.get(id)
    },
    list() {
      return order.map((id) => byId.get(id)!)
    },
    requireCapability(id, kind) {
      const reg = byId.get(id)
      if (!reg) return { ok: false, code: 'unknown-provider', message: `Unknown provider '${id}'.` }
      if (!reg.capabilities[kind]) {
        return {
          ok: false,
          code: 'unsupported-capability',
          message: `Provider '${id}' does not support ${kind}.`
        }
      }
      return { ok: true }
    },
    requireContext(id, minTokens) {
      const reg = byId.get(id)
      if (!reg) return { ok: false, code: 'unknown-provider', message: `Unknown provider '${id}'.` }
      const n = reg.capabilities.contextTokens
      if (n === null || n < minTokens) {
        return {
          ok: false,
          code: 'context-too-small',
          message:
            n === null
              ? `Provider '${id}' does not advertise a context window.`
              : `Provider '${id}' context ${n} is below the required ${minTokens}.`
        }
      }
      return { ok: true }
    }
  }
}

/** Seed the two shipped L7 adapters (openai-compatible, anthropic) with honest text-only capabilities. */
export function seedBuiltinCloudProviders(registry: CloudProviderRegistry = createCloudProviderRegistry()): CloudProviderRegistry {
  for (const id of Object.keys(CLOUD_ADAPTERS) as CloudProviderId[]) {
    const errs = registry.register({ adapter: CLOUD_ADAPTERS[id], capabilities: L7_TEXT_ONLY_CAPABILITIES })
    if (errs.length) throw new Error(`builtin seed failed for ${id}: ${errs.join('; ')}`)
  }
  return registry
}

/** Process-wide discovery surface used by later AI-credentials / AI-adapters tasks. */
export const cloudProviders: CloudProviderRegistry = seedBuiltinCloudProviders()

/** Convenience: built-in adapter symbols remain the wire source of truth. */
export const BUILTIN_CLOUD_ADAPTERS = { OPENAI_COMPATIBLE, ANTHROPIC, CLOUD_ADAPTERS } as const
