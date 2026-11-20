/**
 * Pure helpers for Preferences → Online AI (AI-provider-ui / AI-provider-ui-ipc). No Electron/React.
 * Keys never live here; the component only passes them through `cloud:saveKey` then wipes the field.
 */
import {
  CLOUD_ADAPTERS,
  CLOUD_MAX_TOKENS,
  OPENAI_COMPATIBLE_PRESETS,
  type CloudProviderId,
  type OpenAiCompatiblePresetId,
  type OpenAiCompatModelsResult,
  type OpenAiCompatTestResult
} from '../../../shared/assistant/cloud'

/** Shipped wire providers only — unfinished ids stay out of the picker (manager: hide, never stub). */
export const SHIPPED_PROVIDER_IDS: readonly CloudProviderId[] = Object.freeze(
  (Object.keys(CLOUD_ADAPTERS) as CloudProviderId[]).filter((id) => id in CLOUD_ADAPTERS)
)

export type ProviderRow = { id: CloudProviderId; label: string }

export function shippedProviderRows(): ProviderRow[] {
  return SHIPPED_PROVIDER_IDS.map((id) => ({ id, label: CLOUD_ADAPTERS[id].label }))
}

/** Privacy / data-handling notice for the selected provider (not legal advice). */
export function providerPrivacyNotice(provider: CloudProviderId, openAiPreset: OpenAiCompatiblePresetId): string {
  if (provider === 'openai-compatible') {
    const preset = OPENAI_COMPATIBLE_PRESETS.find((p) => p.id === openAiPreset)
    return preset?.dataNotice ?? OPENAI_COMPATIBLE_PRESETS[OPENAI_COMPATIBLE_PRESETS.length - 1]!.dataNotice
  }
  if (provider === 'anthropic') {
    return 'Anthropic processes requests on Anthropic’s servers under Anthropic’s terms. Review their privacy policy before sending any project text. Montage Mirage never bundles an Anthropic key.'
  }
  return 'Google Gemini processes requests on Google’s servers under Google’s terms. Review Google’s generative AI privacy policy before sending any project text. Montage Mirage never bundles a Gemini key.'
}

/** Honest request-size note — no fake spend meter (provider bills separately; Mirage does not track cost). */
export function honestUsageEstimateCopy(): string {
  return `Each Ask online request may use up to about ${CLOUD_MAX_TOKENS} output tokens. Your provider bills you under their own plan. Montage Mirage does not meter spend and never shows a fake cost gauge.`
}

/** Copy for the spending-limits confirmation when turning online AI on. */
export function spendConfirmCopy(): string {
  return 'Turning on online AI lets Ask online send text you approve to the provider you configure. That provider may charge your account. Montage Mirage does not set a spending limit with the provider — set one in their billing console if you need a hard cap. Continue only if you accept that.'
}

/** Match a saved base URL to an OpenAI-compatible preset (custom when none match). */
export function inferOpenAiPreset(baseUrl: string): OpenAiCompatiblePresetId {
  const cleaned = baseUrl.replace(/\/+$/, '').toLowerCase()
  for (const p of OPENAI_COMPATIBLE_PRESETS) {
    if (!p.defaultBaseUrl) continue
    if (cleaned === p.defaultBaseUrl.replace(/\/+$/, '').toLowerCase()) return p.id
  }
  return 'custom'
}

export function openAiPresetOptions(): { value: OpenAiCompatiblePresetId; label: string }[] {
  return OPENAI_COMPATIBLE_PRESETS.map((p) => ({ value: p.id, label: p.label }))
}

export function defaultBaseUrlFor(provider: CloudProviderId, openAiPreset: OpenAiCompatiblePresetId): string {
  if (provider === 'openai-compatible') {
    return OPENAI_COMPATIBLE_PRESETS.find((p) => p.id === openAiPreset)?.defaultBaseUrl ?? ''
  }
  return CLOUD_ADAPTERS[provider].defaultBaseUrl
}

/** Local-only = online AI switched off for this profile. */
export const isLocalOnly = (enabled: boolean): boolean => !enabled

export function providerLabel(id: CloudProviderId): string {
  return CLOUD_ADAPTERS[id]?.label ?? id
}

/** Saved-provider chips: ids only (never keys). Sorted for stable UI. */
export function sortSavedProviders(ids: readonly CloudProviderId[]): CloudProviderId[] {
  return [...ids].sort((a, b) => providerLabel(a).localeCompare(providerLabel(b)))
}

/**
 * Test connection / Refresh models: OpenAI-compatible only, and only when a sealed key
 * exists for that provider or the person has pasted one (never stub the buttons as working).
 */
export function canShowOpenAiTools(
  provider: CloudProviderId,
  savedProviders: readonly CloudProviderId[],
  pastedKey: string
): boolean {
  if (provider !== 'openai-compatible') return false
  if (savedProviders.includes('openai-compatible')) return true
  return pastedKey.trim().length >= 8
}

/** Args for cloud.testOpenAiCompatible / listOpenAiModels — omit empty paste so main uses the sealed key. */
export function openAiCompatIpcOpts(form: {
  baseUrl: string
  key: string
}): { optIn: true; baseUrl?: string; key?: string } {
  const opts: { optIn: true; baseUrl?: string; key?: string } = { optIn: true }
  const base = form.baseUrl.trim()
  const key = form.key.trim()
  if (base) opts.baseUrl = base
  if (key) opts.key = key
  return opts
}

export function formatOpenAiTestMessage(r: OpenAiCompatTestResult): string {
  if (r.ok) return `Connection ok (${r.status}). ${r.models.length} model id${r.models.length === 1 ? '' : 's'} listed.`
  return r.message
}

export function formatOpenAiModelsMessage(r: OpenAiCompatModelsResult): string {
  if (r.ok) {
    const src = r.fromCache ? 'from cache' : 'refreshed'
    return `${r.models.length} model id${r.models.length === 1 ? '' : 's'} (${src}). Pick one to fill Model.`
  }
  return r.message
}

/** Cap how many discovered ids we show in the settings panel. */
export const OPENAI_MODELS_UI_CAP = 40

export function modelsForUi(ids: readonly string[]): string[] {
  return ids.slice(0, OPENAI_MODELS_UI_CAP)
}
