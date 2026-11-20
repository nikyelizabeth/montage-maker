/**
 * Optional cloud assistant (AI plan L7). Off by default, per profile. The provider key is sealed with the Windows
 * account (safeStorage, via platform.sealText) in this profile's own data folder and never leaves the main process.
 * Every request shows the exact outgoing text and asks (Send/Cancel) before anything is sent. Only text is ever sent:
 * no media, and never protected-item text (the request is refused while the profile lets the assistant see protected content).
 */

import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { writeAtomic } from '../atomic'
import { readCapped } from './assistant'
import { classifyEndpoint, endpointRefusalMessage } from './endpointPolicy'
import { dataDir, sealText, sealerProblem, unsealText } from '../platform'
import {
  CLOUD_ADAPTERS, MAX_CLOUD_QUESTION, buildCloudMessages, cleanApiKey, cleanCloudAnswer, cleanCloudConfig, destinationHost, outgoingText,
  type CloudAskResult, type CloudConfig, type CloudProviderId, type CloudStatus
} from '../../shared/assistant/cloud'

export const CLOUD_FILE = 'cloud.bin'
export const CLOUD_TIMEOUT_MS = 60_000
export const CLOUD_MAX_RESPONSE = 256 * 1024

interface Entry {
  config: CloudConfig
  key: string
}

/** v2: one sealed entry per provider (the file lives in the profile's own data folder, so keys never cross profiles). */
interface StoredV2 {
  v: 2
  /** Provider the assistant uses now: the one saved last. */
  active: CloudProviderId
  keys: Partial<Record<CloudProviderId, Entry>>
}

/** What a request uses: the active provider's entry. */
type Stored = Entry

const file = (): string => join(dataDir(), CLOUD_FILE)

const cleanEntry = (e: unknown): Entry | null => {
  const o = (e ?? {}) as Partial<Entry>
  const config = cleanCloudConfig(o.config)
  const key = cleanApiKey(o.key)
  return config && key ? { config, key } : null
}

/** Reads the sealed file; v1 (single provider) is read as a one-entry v2 and rewritten on the next save. */
async function readAll(): Promise<StoredV2 | null> {
  try {
    const v = JSON.parse(unsealText(await fs.readFile(file()))) as { v?: number; active?: unknown; keys?: Record<string, unknown>; config?: unknown; key?: unknown }
    if (v.v === 2 && v.keys && typeof v.keys === 'object') {
      const keys: StoredV2['keys'] = {}
      for (const id of Object.keys(CLOUD_ADAPTERS) as CloudProviderId[]) {
        const e = cleanEntry(v.keys[id])
        if (e && e.config.provider === id) keys[id] = e
      }
      const active = (typeof v.active === 'string' && keys[v.active as CloudProviderId] ? v.active : Object.keys(keys)[0]) as CloudProviderId | undefined
      return active ? { v: 2, active, keys } : null
    }
    const e = cleanEntry(v)
    return e ? { v: 2, active: e.config.provider, keys: { [e.config.provider]: e } } : null
  } catch {
    return null
  }
}

async function readStored(): Promise<Stored | null> {
  const all = await readAll()
  return all?.keys[all.active] ?? null
}

/** Saves the provider settings and key for that provider (others are kept) and makes it the active one. Only ever written sealed. */
export async function saveCloudKey(configIn: unknown, keyIn: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const config = cleanCloudConfig(configIn)
  if (!config) return { ok: false, error: 'Check the provider address (https), the model name and the provider.' }
  const verdict = classifyEndpoint(config.baseUrl)
  if (!verdict.ok) return { ok: false, error: endpointRefusalMessage(verdict.reason) }
  const key = cleanApiKey(keyIn)
  if (!key) return { ok: false, error: 'That does not look like an API key.' }
  const problem = sealerProblem()
  if (problem) return { ok: false, error: problem }
  const prev = (await readAll())?.keys ?? {}
  const next: StoredV2 = { v: 2, active: config.provider, keys: { ...prev, [config.provider]: { config, key } } }
  await writeAtomic(file(), sealText(JSON.stringify(next)))
  return { ok: true }
}

/** Providers that have a saved key in this profile (ids only, never the keys). */
export async function listCloudKeyProviders(): Promise<CloudProviderId[]> {
  const all = await readAll()
  return all ? (Object.keys(all.keys) as CloudProviderId[]) : []
}

/** Revokes one provider's key, or every key when no provider is given. The file goes when the last key goes. */
export async function removeCloudKey(provider?: CloudProviderId): Promise<void> {
  if (provider === undefined) return void (await fs.rm(file(), { force: true }))
  const all = await readAll()
  if (!all || !all.keys[provider]) return
  const { [provider]: _gone, ...rest } = all.keys
  const left = Object.keys(rest) as CloudProviderId[]
  if (left.length === 0) return void (await fs.rm(file(), { force: true }))
  const problem = sealerProblem()
  if (problem) {
    // Cannot re-seal the remainder safely: drop everything rather than leave a revoked key readable.
    await fs.rm(file(), { force: true })
    return
  }
  const active = all.active === provider ? left[0]! : all.active
  await writeAtomic(file(), sealText(JSON.stringify({ v: 2, active, keys: rest } satisfies StoredV2)))
}

export interface CloudDeps {
  /** Cloud can be used at all now (not decoy, not locked, assistant allowed for the profile). */
  usable: () => boolean | Promise<boolean>
  /** The profile's own switch (`ai.cloud.enabled`). */
  enabled: () => boolean | Promise<boolean>
  /** The profile lets the assistant see protected content: cloud is refused (hard rule). */
  allowsProtected: () => boolean | Promise<boolean>
  /** Shows the exact text and where it goes; true = Send. Always asked, per request. */
  consent: (text: string, host: string) => Promise<boolean>
  log: (kind: 'cloud-consent', detail: 'sent' | 'declined') => void
  fetch?: typeof fetch
  timeoutMs?: number
}

export class CloudClient {
  private busy = false
  private abort: AbortController | null = null
  private readonly d: CloudDeps
  constructor(deps: CloudDeps) {
    this.d = deps
  }

  async status(): Promise<CloudStatus> {
    if (!(await this.d.usable())) return { available: false, enabled: false, hasKey: false, config: null }
    const s = await readStored()
    return { available: true, enabled: await this.d.enabled(), hasKey: !!s, config: s?.config ?? null }
  }

  /** Lock, decoy, profile switch, quit: drops the request in flight. */
  cancel(): void {
    this.abort?.abort()
  }

  async ask(question: unknown, digest: unknown): Promise<CloudAskResult> {
    // `busy` is taken before the first await so two quick asks cannot both pass (Z1).
    if (this.busy) return { ok: false, code: 'busy', message: 'Still answering the last question.' }
    this.busy = true
    try {
      return await this.run(question, digest)
    } finally {
      this.busy = false
    }
  }

  private async run(question: unknown, digest: unknown): Promise<CloudAskResult> {
    const no = (code: Extract<CloudAskResult, { ok: false }>['code'], message: string): CloudAskResult => ({ ok: false, code, message })
    if (!(await this.d.usable())) return no('unavailable', 'The assistant is not available.')
    if (!(await this.d.enabled())) return no('disabled', 'The online assistant is switched off.')
    if (await this.d.allowsProtected()) return no('protected', 'The online assistant is not available while the assistant may see protected content.')
    if (typeof question === 'string' && question.length > MAX_CLOUD_QUESTION * 2) return no('empty', 'That question is too long.')
    const stored = await readStored()
    if (!stored) return no('nokey', 'Add the provider key first.')
    const messages = buildCloudMessages(typeof question === 'string' ? question : '', typeof digest === 'string' ? digest : undefined)
    if (!messages) return no('empty', 'Type a question first.')
    // Dispatch only through the shared CLOUD_ADAPTERS table (AI-adapters); never invent a second client stack.
    const adapter = CLOUD_ADAPTERS[stored.config.provider]
    if (!adapter) return no('format', 'That provider is not available.')
    // Re-checked at use: a stored entry from before the endpoint policy never reaches a private address.
    if (!classifyEndpoint(stored.config.baseUrl).ok) return no('format', 'That provider address is not allowed. Save it again with a public https address.')
    const req = adapter.build(stored.config, messages)

    const ac = new AbortController()
    this.abort = ac
    const timer = setTimeout(() => ac.abort(), this.d.timeoutMs ?? CLOUD_TIMEOUT_MS)
    timer.unref?.()
    try {
      const sent = await this.d.consent(outgoingText(messages), destinationHost(stored.config.baseUrl))
      this.d.log('cloud-consent', sent ? 'sent' : 'declined')
      if (!sent) return no('declined', 'Nothing was sent.')
      // The situation may have changed while the dialog was open (lock, decoy, switch off).
      if (ac.signal.aborted || !(await this.d.usable()) || !(await this.d.enabled()) || (await this.d.allowsProtected())) return no('unavailable', 'The assistant is not available.')
      let res: Response
      try {
        res = await (this.d.fetch ?? fetch)(req.url, {
          method: 'POST',
          headers: { ...req.headers, [req.keyHeader.name]: req.keyHeader.prefix + stored.key },
          body: req.body,
          signal: ac.signal,
          redirect: 'error'
        })
      } catch {
        return no('server', 'The online assistant did not answer.')
      }
      if (!res.ok) return no('server', 'The online assistant could not answer that.')
      const len = Number(res.headers.get('content-length') ?? 0)
      if (len > CLOUD_MAX_RESPONSE) return no('format', 'The online assistant gave an oversized reply.')
      let text: string | null
      try {
        text = await readCapped(res, CLOUD_MAX_RESPONSE) // capped while reading, not after (Z1)
      } catch {
        return no('server', 'The online assistant did not answer.')
      }
      if (ac.signal.aborted) return no('unavailable', 'The assistant is not available.')
      if (text === null || text.length > CLOUD_MAX_RESPONSE) return no('format', 'The online assistant gave an oversized reply.')
      let json: unknown
      try {
        json = JSON.parse(text)
      } catch {
        return no('format', 'The online assistant gave a reply that could not be read.')
      }
      const answer = cleanCloudAnswer(adapter.parse(json))
      return answer ? { ok: true, answer } : no('format', 'The online assistant gave a reply that could not be read.')
    } finally {
      clearTimeout(timer)
      if (this.abort === ac) this.abort = null
    }
  }
}
