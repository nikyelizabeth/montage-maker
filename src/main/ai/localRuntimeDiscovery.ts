/**
 * LA-1: opt-in discovery + connection test for user-installed Ollama / LM Studio.
 * Never scans the LAN, never installs/downloads, never starts on app launch.
 * Every probe goes through classifyLocalEndpoint (AI-endpoints SSRF: loopback only).
 * Built-in llama-server lifecycle stays in LlamaServer; this module only reads its live endpoint.
 */
import {
  LOCAL_RUNTIME_DESCRIPTORS,
  localRuntimeDescriptor,
  type LocalRuntimeDescriptor,
  type LocalRuntimeKind
} from '../../shared/models'
import { classifyLocalEndpoint, endpointRefusalMessage, type EndpointRefusal } from './endpointPolicy'
import type { LlamaEndpoint } from './llamaServer'

export type { LocalRuntimeKind, LocalRuntimeDescriptor }

export interface LocalRuntimeModel {
  id: string
  runtime: LocalRuntimeKind
}

export type LocalRuntimeFailCode = 'no-opt-in' | 'blocked' | 'unreachable' | 'bad-response'

export type LocalRuntimeDiscoverResult =
  | { ok: true; kind: LocalRuntimeKind; baseUrl: string; models: LocalRuntimeModel[] }
  | { ok: false; kind: LocalRuntimeKind; code: LocalRuntimeFailCode; message: string; reason?: EndpointRefusal }

export interface LocalRuntimeDiscoverOpts {
  /** Explicit user action ("Discover" / "Test"). Nothing is fetched without it. */
  optIn: boolean
  /** Override the descriptor default; still must pass classifyLocalEndpoint. */
  baseUrl?: string
  fetch?: typeof fetch
  timeoutMs?: number
}

export type LocalRuntimeTestResult =
  | { ok: true; kind: LocalRuntimeKind; baseUrl: string; status: number; modelCount: number }
  | { ok: false; kind: LocalRuntimeKind; code: LocalRuntimeFailCode; message: string; reason?: EndpointRefusal }

/** Builtin llama snapshot for the model manager (no process start). */
export interface BuiltinLlamaSnapshot {
  kind: 'llama-builtin'
  running: boolean
  /** Present only while running; key never logged by callers. */
  baseUrl: string | null
}

const DEFAULT_TIMEOUT_MS = 5000

function joinUrl(base: string, path: string): string {
  return base.replace(/\/+$/, '') + (path.startsWith('/') ? path : `/${path}`)
}

type ProbeOk = { ok: true; baseUrl: string; body: unknown; status: number }
type ProbeFail = Extract<LocalRuntimeDiscoverResult, { ok: false }>

function fail(kind: LocalRuntimeKind, code: LocalRuntimeFailCode, message: string, reason?: EndpointRefusal): ProbeFail {
  return reason ? { ok: false, kind, code, message, reason } : { ok: false, kind, code, message }
}

async function probe(kind: LocalRuntimeKind, opts: LocalRuntimeDiscoverOpts): Promise<ProbeOk | ProbeFail> {
  if (opts.optIn !== true) {
    return fail(kind, 'no-opt-in', 'Discover / Test only runs when you choose it.')
  }
  const desc = localRuntimeDescriptor(kind)
  if (!desc) return fail(kind, 'blocked', 'That local runtime is not supported.')
  const raw = opts.baseUrl?.trim() || desc.defaultBaseUrl
  const verdict = classifyLocalEndpoint(raw)
  if (!verdict.ok) {
    return fail(kind, 'blocked', endpointRefusalMessage(verdict.reason), verdict.reason)
  }
  const url = joinUrl(verdict.url, desc.modelsPath)
  try {
    const res = await (opts.fetch ?? fetch)(url, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS)
    })
    const text = await res.text()
    let body: unknown = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      return fail(kind, 'bad-response', `${desc.label} replied with something that is not JSON.`)
    }
    if (!res.ok) {
      return fail(kind, 'unreachable', `${desc.label} returned HTTP ${res.status}.`)
    }
    return { ok: true, baseUrl: verdict.url, body, status: res.status }
  } catch {
    return fail(kind, 'unreachable', `${desc.label} is not reachable on this computer.`)
  }
}

function parseOllamaModels(body: unknown): LocalRuntimeModel[] | null {
  if (!body || typeof body !== 'object') return null
  const models = (body as { models?: unknown }).models
  if (!Array.isArray(models)) return null
  const out: LocalRuntimeModel[] = []
  for (const m of models) {
    if (!m || typeof m !== 'object') continue
    const id = (m as { name?: unknown; model?: unknown }).name ?? (m as { model?: unknown }).model
    if (typeof id === 'string' && id.trim()) out.push({ id: id.trim(), runtime: 'ollama' })
  }
  return out
}

function parseOpenAiModels(body: unknown, runtime: LocalRuntimeKind): LocalRuntimeModel[] | null {
  if (!body || typeof body !== 'object') return null
  const data = (body as { data?: unknown }).data
  if (!Array.isArray(data)) return null
  const out: LocalRuntimeModel[] = []
  for (const m of data) {
    if (!m || typeof m !== 'object') continue
    const id = (m as { id?: unknown }).id
    if (typeof id === 'string' && id.trim()) out.push({ id: id.trim(), runtime })
  }
  return out
}

function parseModels(kind: LocalRuntimeKind, body: unknown): LocalRuntimeModel[] | null {
  return kind === 'ollama' ? parseOllamaModels(body) : parseOpenAiModels(body, kind)
}

/** Opt-in probe of one local runtime (default loopback base). Refuses non-loopback overrides. */
export async function discoverLocalRuntime(kind: LocalRuntimeKind, opts: LocalRuntimeDiscoverOpts): Promise<LocalRuntimeDiscoverResult> {
  const probed = await probe(kind, opts)
  if (!probed.ok) return probed
  const models = parseModels(kind, probed.body)
  if (!models) {
    return fail(kind, 'bad-response', 'The model list from that runtime could not be read.')
  }
  return { ok: true, kind, baseUrl: probed.baseUrl, models }
}

export async function discoverOllama(opts: LocalRuntimeDiscoverOpts): Promise<LocalRuntimeDiscoverResult> {
  return discoverLocalRuntime('ollama', opts)
}

export async function discoverLmStudio(opts: LocalRuntimeDiscoverOpts): Promise<LocalRuntimeDiscoverResult> {
  return discoverLocalRuntime('lmstudio', opts)
}

/**
 * Opt-in Discover for both defaults. Sequential, loopback only — never a LAN scan.
 * Callers must pass optIn: true from an explicit UI action.
 */
export async function discoverLocalRuntimes(opts: LocalRuntimeDiscoverOpts): Promise<{
  ollama: LocalRuntimeDiscoverResult
  lmstudio: LocalRuntimeDiscoverResult
}> {
  const ollama = await discoverOllama(opts)
  const lmstudio = await discoverLmStudio(opts)
  return { ollama, lmstudio }
}

/** Same probe as discovery; returns a compact Test-connection result for the UI. */
export async function testLocalRuntimeConnection(
  kind: LocalRuntimeKind,
  opts: LocalRuntimeDiscoverOpts
): Promise<LocalRuntimeTestResult> {
  const r = await discoverLocalRuntime(kind, opts)
  if (!r.ok) return { ok: false, kind: r.kind, code: r.code, message: r.message, ...(r.reason ? { reason: r.reason } : {}) }
  return { ok: true, kind: r.kind, baseUrl: r.baseUrl, status: 200, modelCount: r.models.length }
}

/**
 * Snapshot of the built-in LlamaServer for the model manager list.
 * Never starts the server; never returns the bearer key.
 */
export function builtinLlamaSnapshot(server: { running: boolean; endpoint: LlamaEndpoint | null }): BuiltinLlamaSnapshot {
  return {
    kind: 'llama-builtin',
    running: server.running === true && !!server.endpoint,
    baseUrl: server.running && server.endpoint ? server.endpoint.baseUrl : null
  }
}

/** Descriptors for UI listing (shared with models.ts). */
export function listLocalRuntimeDescriptors(): readonly LocalRuntimeDescriptor[] {
  return LOCAL_RUNTIME_DESCRIPTORS
}
