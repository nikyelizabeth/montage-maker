/**
 * POST-spectral-render: applies a saved spectral repair recipe to a clip's REAL source as an offline main-process job and writes a
 * new audio file (a derived asset; the source is never opened for writing). Electron-free.
 *
 * Boundaries (design, docs/spec/audio-post-spectral.md):
 * - The source hash is computed HERE from the bytes main reads (the file, or the protected item decrypted in memory); the window's
 *   idea of the hash is never trusted. A recipe whose hash differs is refused (`SpectralRepairError`) before anything is decoded.
 * - Decode is FFmpeg to float stereo at the project rate (`decodeToStereo`), held in memory (capped); regions are samples at that rate.
 * - Output goes through a `DerivedDest`: a plain WAV for an unprotected profile, an MMENC2 file under the area key for a protected one.
 *   Nothing in between touches the disk (no temp, no shared cache); a failure aborts the sink so no partial file remains.
 */
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import type { Readable } from 'node:stream'
import { applyRecipe, SpectralRepairError, type SpectralRecipe } from '../shared/music/spectralRepair'
import { encodeWavFloat32 } from '../shared/music/spacePresets'
import type { MusicSource } from '../shared/music/sources'
import { decodeToStereo, type DecodeInput } from './audioDecode'
import type { DerivedDest } from './derivedAudio'

/** Longest source repaired in one job (memory bound: two float channels). */
export const SPECTRAL_RENDER_MAX_SECONDS = 15 * 60

export interface SpectralRenderParams {
  recipe: SpectralRecipe
  /** From the media resolver: how to open the source for decoding (called once for the hash, once for the decode). */
  media: { input: () => Promise<DecodeInput>; sourceChannels: number }
  /** ffmpeg executable. */
  bin: string
  /** Project sample rate (the recipe's samples are at this rate). */
  sampleRate: number
  dest: DerivedDest
  newId: () => string
  name: string
  signal?: AbortSignal
  onProgress?: (fraction: number) => void
  /** Test seam: replaces the FFmpeg decoder. */
  decode?: typeof decodeToStereo
}

export type SpectralRenderResult = { ok: true; source: MusicSource; bytes: number } | { ok: false; error: string; stale?: boolean }

async function hashStream(s: Readable | AsyncIterable<Buffer | Uint8Array>): Promise<string> {
  const h = createHash('sha256')
  for await (const chunk of s as AsyncIterable<Buffer | Uint8Array>) h.update(chunk)
  return h.digest('hex')
}

/** SHA-256 of the bytes of the source as main reads them. */
export async function hashDecodeInput(input: DecodeInput): Promise<string> {
  return hashStream('path' in input ? createReadStream(input.path) : input.stream)
}

export async function renderSpectralRepair(p: SpectralRenderParams): Promise<SpectralRenderResult> {
  const fail = (error: string, stale = false): SpectralRenderResult => ({ ok: false, error, ...(stale ? { stale: true } : {}) })
  try {
    if (p.signal?.aborted) return fail('Cancelled.')
    const hash = await hashDecodeInput(await p.media.input())
    if (hash !== p.recipe.sourceHash) return fail('The source audio has changed since this repair was made, so it was not applied. Make the repair again.', true)
    const maxFrames = SPECTRAL_RENDER_MAX_SECONDS * p.sampleRate
    const left: Float32Array[] = []
    const right: Float32Array[] = []
    let frames = 0
    const gen = (p.decode ?? decodeToStereo)({ bin: p.bin, input: await p.media.input(), sampleRate: p.sampleRate, sourceChannels: p.media.sourceChannels, ...(p.signal ? { signal: p.signal } : {}) })
    for (;;) {
      const n = await gen.next()
      if (n.done) break
      const s = n.value.samples
      const count = s.length >> 1
      frames += count
      if (frames > maxFrames) { await gen.return(0); return fail('That audio is longer than 15 minutes, which is the most one repair job handles.') }
      const l = new Float32Array(count)
      const r = new Float32Array(count)
      for (let i = 0; i < count; i++) { l[i] = s[2 * i]!; r[i] = s[2 * i + 1]! }
      left.push(l); right.push(r)
      p.onProgress?.(Math.min(0.5, frames / maxFrames))
    }
    if (frames === 0) return fail('The source has no audio to repair.')
    const join = (parts: Float32Array[]): Float32Array => { const out = new Float32Array(frames); let at = 0; for (const x of parts) { out.set(x, at); at += x.length } parts.length = 0; return out }
    const l = applyRecipe(p.recipe, hash, join(left), p.sampleRate)
    p.onProgress?.(0.75)
    const r = applyRecipe(p.recipe, hash, join(right), p.sampleRate)
    if (p.signal?.aborted) return fail('Cancelled.')
    const wav = encodeWavFloat32([l, r], p.sampleRate)
    const id = p.newId()
    const out = await p.dest.open(id)
    const h = createHash('sha256')
    try {
      h.update(wav)
      await out.sink.write(wav)
      await out.sink.commit()
    } catch (e) {
      await out.sink.abort().catch(() => undefined)
      throw e
    }
    p.onProgress?.(1)
    return { ok: true, bytes: wav.length, source: { id, ref: out.ref, name: p.name, duration: frames / p.sampleRate, channels: 2, sampleRate: p.sampleRate, contentHash: h.digest('hex') } }
  } catch (e) {
    if (e instanceof SpectralRepairError) return fail(e.message, true)
    return fail(e instanceof Error ? e.message : 'The repaired copy could not be made.')
  }
}
