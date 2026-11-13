/**
 * Music sources (DAW-B7d3d, ARCH-2 optional section `music.sources`). Audio files used by music clips live HERE, in the music
 * section, and nowhere in the video side (`project.media` / `project.audio` are untouched, so video preview and export never see
 * them). A clip points at one with `media: { kind: 'music', id }`. A source holds a REFERENCE (an absolute local path or an
 * `mmlib:` Library reference for protected items) plus what was probed; never audio data. Pure: no I/O.
 */
import { isFiniteNum, isInt, isMusicId, isObj } from './check'
import { gameMetadataProblem, type GameMetadata } from '../gameMetadata'

export const SOURCE_CAPS = { sources: 4096, refLength: 2048, nameLength: 200, channels: 8, maxSeconds: 24 * 3600 } as const

export interface MusicSource {
  id: string
  /** Absolute local path, or an `mmlib:` reference (protected Library item). */
  ref: string
  /** Display name (the file name; a generic name for protected items). */
  name: string
  /** Seconds. */
  duration: number
  channels: number
  /** Sample rate of the file itself. */
  sampleRate: number
  /** Lowercase hex SHA-256 of the file's bytes, when known. */
  contentHash?: string
  /** Optional game-audio metadata (see `gameMetadata.ts`). Absent unless used. */
  game?: GameMetadata
  [unknown: string]: unknown
}

function fail(m: string): never {
  throw new Error(m)
}

/** Throws with the reason when `raw` is not a valid list of music sources. The cap is checked before any element is read. */
export function validateSources(raw: unknown): MusicSource[] {
  if (!Array.isArray(raw)) fail('sources is not a list')
  if (raw.length > SOURCE_CAPS.sources) fail(`more than ${SOURCE_CAPS.sources} sources`)
  const ids = new Set<string>()
  for (const s of raw as unknown[]) {
    if (!isObj(s)) fail('a source is not an object')
    if (!isMusicId(s.id) || ids.has(s.id)) fail('a source id is missing, invalid or duplicated')
    ids.add(s.id)
    const where = `source ${s.id}`
    if (typeof s.ref !== 'string' || s.ref.length < 1 || s.ref.length > SOURCE_CAPS.refLength || /[\u0000-\u001f]/.test(s.ref)) fail(`${where}: reference is invalid`)
    if (typeof s.name !== 'string' || s.name.length > SOURCE_CAPS.nameLength) fail(`${where}: name is invalid`)
    if (!isFiniteNum(s.duration, 0, SOURCE_CAPS.maxSeconds)) fail(`${where}: duration out of range`)
    if (!isInt(s.channels) || s.channels < 1 || s.channels > SOURCE_CAPS.channels) fail(`${where}: channel count out of range`)
    if (!isInt(s.sampleRate) || s.sampleRate < 8000 || s.sampleRate > 384000) fail(`${where}: sample rate out of range`)
    if (s.contentHash !== undefined && (typeof s.contentHash !== 'string' || !/^[0-9a-f]{64}$/.test(s.contentHash))) fail(`${where}: content hash is invalid`)
    if (s.game !== undefined) {
      const p = gameMetadataProblem(s.game)
      if (p) fail(`${where}: ${p}`)
    }
  }
  return raw as MusicSource[]
}

/** Sources of a music value, tolerant: [] when absent or not a list; never throws. */
export function sourcesOf(raw: unknown): MusicSource[] {
  return isObj(raw) && Array.isArray(raw.sources) ? (raw.sources as MusicSource[]).filter((s) => isObj(s) && typeof s.id === 'string') : []
}
