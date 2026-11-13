// Browser export: WebCodecs H.264 encode + mp4-muxer (MIT). No ffmpeg.wasm (GPL, spec section 12).
// Runs only in a browser (needs VideoEncoder); the Playwright run exercises it.
import { ArrayBufferTarget, Muxer } from 'mp4-muxer'

export interface ExportOptions {
  width: number
  height: number
  fps: number
  frames: number
  bitrate?: number
  /** Return the frame for index i (0-based). The caller owns nothing after return; we close it. */
  frameAt(i: number): Promise<VideoFrame> | VideoFrame
}

export async function exportMp4(o: ExportOptions): Promise<Uint8Array> {
  if (typeof VideoEncoder === 'undefined') throw new Error('WebCodecs is not available in this browser')
  const target = new ArrayBufferTarget()
  const muxer = new Muxer({ target, video: { codec: 'avc', width: o.width, height: o.height }, fastStart: 'in-memory' })
  let failure: unknown = null
  const enc = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => { failure = e },
  })
  enc.configure({ codec: 'avc1.640028', width: o.width, height: o.height, bitrate: o.bitrate ?? 4_000_000, framerate: o.fps })
  for (let i = 0; i < o.frames && !failure; i++) {
    const f = await o.frameAt(i)
    enc.encode(f, { keyFrame: i % (o.fps * 2) === 0 })
    f.close()
    if (enc.encodeQueueSize > 8) await enc.flush()
  }
  await enc.flush()
  enc.close()
  if (failure) throw failure
  muxer.finalize()
  return new Uint8Array(target.buffer)
}
