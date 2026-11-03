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
import { dataDir, sealText, sealerAvailable, unsealText } from '../platform'
import {
  CLOUD_ADAPTERS, MAX_CLOUD_QUESTION, buildCloudMessages, cleanApiKey, cleanCloudAnswer, cleanCloudConfig, destinationHost, outgoingText,
  type CloudAskResult, type CloudConfig, type CloudStatus
} from '../../shared/assistant/cloud'

export const CLOUD_FILE = 'cloud.bin'
export const CLOUD_TIMEOUT_MS = 60_000
export const CLOUD_MAX_RESPONSE = 256 * 1024

interface Stored {
  v: 1
  config: CloudConfig
  key: string
}

const file = (): string => join(dataDir(), CLOUD_FILE)

async function readStored(): Promise<Stored | null> {
  try {
    const v = JSON.parse(unsealText(await fs.readFile(file()))) as Partial<Stored>
    const config = cleanCloudConfig(v.config)
    const key = cleanApiKey(v.key)
    return config && key ? { v: 1, config, key } : null
  } catch {
    return null
  }
}

/** Saves the provider settings and key. The key is only ever written sealed. */
export async function saveCloudKey(configIn: unknown, keyIn: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const config = cleanCloudConfig(configIn)
  if (!config) return { ok: false, error: 'Check the provider address (https), the model name and the provider.' }
  const key = cleanApiKey(keyIn)
  if (!key) return { ok: false, error: 'That does not look like an API key.' }
  if (!sealerAvailable()) return { ok: false, error: 'Windows data protection is not available, so the key cannot be saved safely.' }
  await writeAtomic(file(), sealText(JSON.stringify({ v: 1, config, key } satisfies Stored)))
  return { ok: true }
}

export async function removeCloudKey(): Promise<void> {
  await fs.rm(file(), { force: true })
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
    const adapter = CLOUD_ADAPTERS[stored.config.provider]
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
