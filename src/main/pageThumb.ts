/**
 * Thumbnails for pictures the page could not draw itself (cross-origin, not yet loaded, video posters). The picture is fetched
 * through the tab's own Browser session (its cookies; the session's request guard refuses local and non-web addresses),
 * limited in size and time, then decoded in a sandboxed offscreen helper (never in this process). The helper returns a
 * small PNG; we only re-encode that trusted PNG to a JPEG data address. Nothing is written to disk.
 */
import { nativeImage, type Session } from 'electron'
import {
  classifyThumbBytes,
  flattenOnWhite,
  THUMB_MAX_BYTES,
  type ImageFormat,
  type NoThumb
} from '../shared/pageMedia'
import { sandboxedDecode, type DecodeResult, type ThumbDecoder } from './pageThumbDecode'

const THUMB_MS = 6000

export type ThumbResult = { thumb: string; format: ImageFormat } | { why: NoThumb }

/** A small JPEG data address (plus signature format), or why there is none. */
export async function remoteThumb(
  ses: Session,
  url: string,
  referer: string,
  maxChars: number,
  decode: ThumbDecoder = sandboxedDecode
): Promise<ThumbResult> {
  const failed = { why: 'failed' as const }
  if (!/^https?:/i.test(url)) return failed
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), THUMB_MS)
  try {
    const res = await ses.fetch(url, {
      signal: ctl.signal,
      referrer: /^https?:/i.test(referer) ? referer : undefined,
      credentials: 'include',
      cache: 'no-store'
    })
    if (!res.ok || !res.body) return failed
    if (Number(res.headers.get('content-length') ?? 0) > THUMB_MAX_BYTES) return failed
    const chunks: Uint8Array[] = []
    let total = 0
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > THUMB_MAX_BYTES) {
        ctl.abort()
        return failed
      }
      chunks.push(value)
    }
    const bytes = Buffer.concat(chunks)
    const gate = classifyThumbBytes(bytes)
    if ('why' in gate) return { why: gate.why }
    const { format } = gate

    const decoded: DecodeResult = await decode(bytes, format)
    if ('why' in decoded) return { why: decoded.why }

    // Trusted small PNG from the sandbox only — never createFromBuffer on the fetched bytes.
    const img = nativeImage.createFromBuffer(decoded.png)
    if (img.isEmpty()) return failed
    const size = img.getSize()
    const px = new Uint8Array(img.toBitmap())
    if (!flattenOnWhite(px)) return { why: 'blank' }
    const flat = nativeImage.createFromBitmap(Buffer.from(px.buffer, px.byteOffset, px.byteLength), size)
    for (const q of [60, 40]) {
      const d = `data:image/jpeg;base64,${flat.toJPEG(q).toString('base64')}`
      if (d.length <= maxChars) return { thumb: d, format }
    }
    return failed
  } catch {
    return failed
  } finally {
    clearTimeout(timer)
  }
}
