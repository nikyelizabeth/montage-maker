/**
 * Protected-media audio input (DAW-B7c): an encrypted Library item is decrypted chunk by chunk in main memory and piped to FFmpeg's
 * stdin. No plaintext file is created (no staging copy), and neither the key nor the object path leaves main: the native audio
 * service only ever receives decoded PCM chunks (protocol v3).
 */
import { Readable } from 'node:stream'
import type { EncryptedReader } from './chunked'

const STEP = 1 << 20

/** A Readable over an open EncryptedReader. Closing/destroying the stream closes the reader (wipes its key and chunk cache). */
export function readableFromEncrypted(reader: EncryptedReader, signal?: AbortSignal): Readable {
  let closed = false
  const close = async (): Promise<void> => {
    if (closed) return
    closed = true
    await reader.close()
  }
  async function* gen(): AsyncGenerator<Buffer> {
    try {
      for (let at = 0; at < reader.size; at += STEP) {
        if (signal?.aborted) throw new Error('Cancelled.')
        const data = await reader.read(at, Math.min(reader.size, at + STEP) - 1)
        yield data
      }
    } finally {
      await close()
    }
  }
  const stream = Readable.from(gen(), { objectMode: false, highWaterMark: STEP })
  // A peak-cache hit can discard the input before the generator ever starts.
  stream.once('close', () => { void close().catch(() => {}) })
  return stream
}
