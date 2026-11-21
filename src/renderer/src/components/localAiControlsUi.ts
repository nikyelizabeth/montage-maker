/**
 * Pure helpers for LA-2 local vs cloud identity, local model rows, honest VRAM/RAM advisories,
 * and opt-in Ollama/LM Studio discover/test UI (IPC results only — never auto-scan).
 * No Electron/React.
 */
import type { ModelInfo } from '../../../shared/ai'
import {
  LOCAL_RUNTIME_DESCRIPTORS,
  LLM_MODEL_ID,
  REAL_ESRGAN_X4_ID,
  RIFE49_ID,
  localRuntimeDescriptor,
  type LocalRuntimeDescriptor,
  type LocalRuntimeKind
} from '../../../shared/models'

/** Optional enhance pack ids (AE-download). Filtered by id until ModelInfo.role widens for upscale/interpolate. */
export const ENHANCE_MODEL_IDS: readonly string[] = [REAL_ESRGAN_X4_ID, RIFE49_ID]

/** Catalogue downloadables are always on-disk local (never cloud). */
export type ModelIdentity = 'local' | 'cloud'

export function identityLabel(identity: ModelIdentity): string {
  return identity === 'local' ? 'Local' : 'Cloud'
}

/** Profile local-only = online AI off. */
export function profileIdentityCopy(localOnly: boolean): string {
  return localOnly
    ? 'Identity: Local only — Ask online is hidden. Sealed cloud keys stay on this profile until you remove them.'
    : 'Identity: Online AI on — Ask online may send approved text to your chosen cloud provider.'
}

/** Manager decision: local-only hides cloud send UI; keys are not deleted. */
export function hideCloudSendUi(localOnly: boolean): boolean {
  return localOnly
}

/** Qwen / DeepSeek-compatible local ids (built-in GGUF + common local-runtime name patterns). */
export function isQwenOrDeepSeekCompatibleLocalId(id: string): boolean {
  const s = id.toLowerCase()
  return /qwen|deepseek|llama|mistral|phi|gemma|yi-|q3_|q4_|q5_|q6_|q8_/.test(s) || s === LLM_MODEL_ID
}

/** Local assistant catalogue rows: llm + llm-runtime (model manager remains the single catalogue). */
export function localCatalogueRows(models: readonly ModelInfo[]): ModelInfo[] {
  return models.filter((m) => m.role === 'llm' || m.role === 'llm-runtime')
}

/** Prefer Qwen/DeepSeek-compatible ids when listing “supported local” models; fall back to all local LLM rows. */
export function preferredLocalLlmRows(models: readonly ModelInfo[]): ModelInfo[] {
  const local = localCatalogueRows(models)
  const preferred = local.filter((m) => isQwenOrDeepSeekCompatibleLocalId(m.id))
  return preferred.length > 0 ? preferred : local
}

/** Optional enhance packs from the same model manager (user-initiated download only; jobs deferred). */
export function enhanceCatalogueRows(models: readonly ModelInfo[]): ModelInfo[] {
  const want = new Set(ENHANCE_MODEL_IDS)
  return models.filter((m) => want.has(m.id))
}

export function enhancePackLabel(id: string): string {
  if (id === REAL_ESRGAN_X4_ID) return 'Real-ESRGAN x4 (upscale)'
  if (id === RIFE49_ID) return 'RIFE v4.9 (interpolate)'
  return id
}

export type ExternalRuntimeRow = {
  id: string
  label: string
  kind: LocalRuntimeDescriptor['kind']
  /** Honest idle copy, or live discover/test result text after opt-in. */
  stateLabel: string
}

/** Idle / not-yet-scanned rows (honest absent state before the user taps Discover). */
export function externalRuntimeAbsentRows(
  descriptors: readonly LocalRuntimeDescriptor[] = LOCAL_RUNTIME_DESCRIPTORS
): ExternalRuntimeRow[] {
  return descriptors.map((d) => ({
    id: d.id,
    label: d.label,
    kind: d.kind,
    stateLabel: 'Not scanned — tap Discover to probe loopback only (never a LAN scan).'
  }))
}

export type DiscoveredLocalModel = { id: string; runtime: LocalRuntimeKind }

export type LocalRuntimeDiscoverView =
  | { ok: true; kind: LocalRuntimeKind; baseUrl: string; models: DiscoveredLocalModel[] }
  | { ok: false; kind: LocalRuntimeKind; code: string; message: string }

export type LocalRuntimeTestView =
  | { ok: true; kind: LocalRuntimeKind; baseUrl: string; modelCount: number }
  | { ok: false; kind: LocalRuntimeKind; code: string; message: string }

/** Map one discover result onto an ExternalRuntimeRow for the Settings list. */
export function runtimeRowFromDiscover(result: LocalRuntimeDiscoverView): ExternalRuntimeRow {
  const desc = localRuntimeDescriptor(result.kind)
  const label = desc?.label ?? result.kind
  const id = desc?.id ?? `local-${result.kind}`
  if (result.ok) {
    const n = result.models.length
    return {
      id,
      label,
      kind: result.kind,
      stateLabel: `Found on ${result.baseUrl} — ${n} model${n === 1 ? '' : 's'}.`
    }
  }
  return {
    id,
    label,
    kind: result.kind,
    stateLabel: result.message
  }
}

/** Prefer Qwen/DeepSeek-compatible discovered ids; fall back to all discovered ids. */
export function preferredDiscoveredLocalIds(models: readonly DiscoveredLocalModel[]): DiscoveredLocalModel[] {
  const preferred = models.filter((m) => isQwenOrDeepSeekCompatibleLocalId(m.id))
  return preferred.length > 0 ? preferred : [...models]
}

/**
 * Merge catalogue ids with opt-in discovered ids for the Local models list.
 * Catalogue stays authoritative; discovered ids are extras (never written into the model manager).
 */
export function mergeLocalListIds(
  catalogueIds: readonly string[],
  discovered: readonly DiscoveredLocalModel[]
): Array<{ id: string; source: 'catalogue' | LocalRuntimeKind }> {
  const seen = new Set<string>()
  const out: Array<{ id: string; source: 'catalogue' | LocalRuntimeKind }> = []
  for (const id of catalogueIds) {
    if (seen.has(id)) continue
    seen.add(id)
    out.push({ id, source: 'catalogue' })
  }
  for (const m of preferredDiscoveredLocalIds(discovered)) {
    if (seen.has(m.id)) continue
    seen.add(m.id)
    out.push({ id: m.id, source: m.runtime })
  }
  return out
}

export function formatDiscoverSummary(ollama: LocalRuntimeDiscoverView, lmstudio: LocalRuntimeDiscoverView): string {
  const part = (r: LocalRuntimeDiscoverView): string => {
    const name = localRuntimeDescriptor(r.kind)?.label ?? r.kind
    if (r.ok) return `${name}: ${r.models.length} model${r.models.length === 1 ? '' : 's'} on ${r.baseUrl}`
    return `${name}: ${r.message}`
  }
  return `${part(ollama)} · ${part(lmstudio)}`
}

export function formatLocalRuntimeTestMessage(r: LocalRuntimeTestView): string {
  const name = localRuntimeDescriptor(r.kind)?.label ?? r.kind
  if (r.ok) return `${name}: connected (${r.modelCount} model${r.modelCount === 1 ? '' : 's'} on ${r.baseUrl}).`
  return `${name}: ${r.message}`
}

export function formatBuiltinLlamaLabel(snap: { running: boolean; baseUrl: string | null }): string {
  if (snap.running && snap.baseUrl) return `Built-in llama-server: running on ${snap.baseUrl}`
  return 'Built-in llama-server: not running (starts when you use the local assistant).'
}

/**
 * Honest hardware advisory from L1b measurements (docs/spec/2026-11-02-ai-plan.md §5).
 * Never invents a live VRAM meter; never blocks export/recording.
 */
export function vramWarningCopy(opts: {
  llmInstalled: boolean
  llmSizeBytes: number | null
}): string {
  const sizeHint =
    opts.llmSizeBytes != null && opts.llmSizeBytes > 0
      ? `The built-in assistant weights are about ${(opts.llmSizeBytes / 1024 ** 3).toFixed(1)} GB on disk`
      : 'The built-in assistant weights are about 2.5 GB on disk'
  const installed = opts.llmInstalled
    ? 'They are installed on this PC.'
    : 'They are not installed yet (use Download assistant model).'
  return (
    `${sizeHint}. ${installed} ` +
    'Running them typically needs about 2.7 GB host RAM with a Vulkan GPU build, or about 5.4 GB RAM on CPU-only, ' +
    'plus roughly 0.9 GB more for an 8k context. Montage Mirage does not read GPU VRAM and never shows a fake VRAM gauge. ' +
    'This notice is advisory only — it never blocks export or recording.'
  )
}

export function formatModelState(state: ModelInfo['state']): string {
  switch (state) {
    case 'installed':
      return 'Installed'
    case 'downloading':
      return 'Downloading'
    case 'missing':
      return 'Not installed'
    case 'unpinned':
      return 'Unavailable in this build'
    default:
      return state
  }
}
