/**
 * Sealed storage of protected items' "Detect tempo" / "Key & chords" records (NF-6): one file per Library item in the
 * protected area's private cache folder, encrypted with the area key (MMENC2 chunked, the same as the protected waveform
 * cache in audioPeaks.ts). Nothing about a protected item's analysis is written in plaintext; while the area is locked
 * (`keyFor` gives null) nothing is read or written.
 *
 * File names are a hash of the Library item id (not of the content), so equal content in two areas is not linkable by name.
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { decryptChunked, encryptChunked, type DomainKey } from '../chunked'
import type { PrivateMusicRecord } from '../../shared/music/musicAnalysisStore'

export interface SealedMusicFiles {
  /** The unsealed JSON value, or null: none stored, area locked, or the file is damaged. */
  read: (assetId: string) => Promise<unknown>
  /** Throws while the area is locked. */
  write: (assetId: string, record: PrivateMusicRecord) => Promise<void>
}

const MAX_RECORD_BYTES = 32 * 1024 * 1024

export const sealedMusicName = (assetId: string): string =>
  `music-${createHash('sha256').update(`mm-music-analysis|${assetId}`).digest('hex').slice(0, 40)}.json.mmenc`

/** `dir`: the area's private music cache folder; `domainHex`: the area domain; `keyFor`: the area key, or null while locked. */
export function sealedMusicFiles(dir: string, domainHex: string, keyFor: () => DomainKey | null): SealedMusicFiles {
  return {
    async read(assetId) {
      const k = keyFor()
      if (!k) return null
      const raw = await readFile(path.join(dir, sealedMusicName(assetId))).catch(() => null)
      if (!raw || raw.length > MAX_RECORD_BYTES) return null
      try {
        return JSON.parse(decryptChunked(k, raw).toString('utf8')) as unknown
      } catch {
        return null
      }
    },
    async write(assetId, record) {
      const k = keyFor()
      if (!k) throw new Error('This item is in a locked protected folder.')
      const file = path.join(dir, sealedMusicName(assetId))
      await mkdir(dir, { recursive: true })
      const tmp = `${file}.part`
      await writeFile(tmp, encryptChunked(k, Buffer.from(domainHex, 'hex'), Buffer.from(JSON.stringify(record), 'utf8')))
      await rename(tmp, file)
    }
  }
}
