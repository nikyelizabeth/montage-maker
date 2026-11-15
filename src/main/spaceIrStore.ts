/**
 * Saves an Acoustic Space Designer impulse response (measured or edited, in memory) as project audio
 * (FEATURE-acoustic-space-designer cp2).
 *
 * - Protected project or encrypted profile (`domain` set): the WAV bytes are encrypted in memory and written to the private
 *   audio store as `mmaudio:<domain>:<sha256>` with encrypted metadata, exactly like protected recordings; the plain WAV never
 *   touches disk. The domain must be unlocked.
 * - Otherwise: a plain WAV under `<data>/spaces/<sha256>.wav` (a normal file path reference, like plain recordings).
 * Content addressing makes saving the same IR twice converge on one file.
 */
import { createHash } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { encryptChunked } from './chunked'
import { writeAtomic } from './atomic'
import { dataDir } from './platform'
import { protectedAudioKey, protectedAudioPaths, type AudioMetadata } from './protectedAudioStore'

/** What the audio import would answer for the saved file (`IrImportReply` item shape of convIr.ts). */
export interface SavedSpaceIr { ref: string; name: string; duration: number; channels: number; sourceRate: number }

/**
 * Writes `wav` (a complete WAV file) and returns its reference. `domain` = the active audio protection domain (null = plain).
 * `register` records a protected output for the domain (main passes registerProtectedAudioOutput).
 */
export async function saveSpaceIr(wav: Uint8Array, meta: AudioMetadata, name: string, domain: string | null, register: (domain: string, file: string) => Promise<void>): Promise<SavedSpaceIr> {
  const bytes = Buffer.from(wav.buffer, wav.byteOffset, wav.byteLength)
  const id = createHash('sha256').update(bytes).digest('hex')
  const out = { name, duration: meta.duration, channels: meta.channels, sourceRate: meta.sampleRate }
  if (domain === null) {
    const dir = path.join(dataDir(), 'spaces')
    await mkdir(dir, { recursive: true })
    const file = path.join(dir, id + '.wav')
    await writeAtomic(file, bytes)
    return { ref: file, ...out }
  }
  const key = protectedAudioKey(domain)
  if (!key) throw new Error('Unlock this project first.')
  const ref = `mmaudio:${domain}:${id}`
  const p = protectedAudioPaths(ref)
  await mkdir(path.dirname(p.file), { recursive: true })
  const domainId = Buffer.from(domain, 'hex')
  await writeAtomic(p.file, encryptChunked(key, domainId, bytes))
  await writeAtomic(p.metadata, encryptChunked(key, domainId, Buffer.from(JSON.stringify(meta))))
  await register(domain, p.file)
  return { ref, ...out, name: 'Protected audio' }
}
