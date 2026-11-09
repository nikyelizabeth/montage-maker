/**
 * Thumbnails for pictures the page could not draw itself (cross-origin, not yet loaded, video posters). The picture is fetched
 * through the tab's own Browser session (its cookies; the session's request guard refuses local and non-web addresses),
 * limited in size and time, decoded in memory, shrunk to 96 px and returned as a small JPEG data address. Nothing is written
 * to disk. Only formats the platform image decoder handles directly (PNG, JPEG) give a thumbnail; the rest stay an icon
 * with the reason ('format', 'failed', 'blank') on it.
 */
import { nativeImage, type Session } from 'electron'
import { flattenOnWhite, isDecodable, THUMB_MAX_BYTES, thumbSize, type NoThumb } from '../shared/pageMedia'

const THUMB_MS = 6000

/** A small JPEG data address, or why there is none (shown to the user on the placeholder icon). */
export async function remoteThumb(ses: Session, url: string, referer: string, maxChars: number): Promise<{ thumb: string } | { why: NoThumb }> {
  const failed = { why: 'failed' as const }
  if (!/^https?:/i.test(url)) return failed
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), THUMB_MS)
  try {
    const res = await ses.fetch(url, { signal: ctl.signal, referrer: /^https?:/i.test(referer) ? referer : undefined, credentials: 'include', cache: 'no-store' })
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
    if (!isDecodable(bytes)) return { why: 'format' }
    const img = nativeImage.createFromBuffer(bytes)
    if (img.isEmpty()) return failed
    const { width, height } = img.getSize()
    const small = img.resize({ ...thumbSize(width, height), quality: 'good' })
    // On white (a see-through PNG would be a black JPEG), and a flat one-colour result is no preview.
    const size = small.getSize()
    const px = new Uint8Array(small.toBitmap())
    if (!flattenOnWhite(px)) return { why: 'blank' }
    const flat = nativeImage.createFromBitmap(Buffer.from(px.buffer, px.byteOffset, px.byteLength), size)
    for (const q of [60, 40]) {
      const d = `data:image/jpeg;base64,${flat.toJPEG(q).toString('base64')}`
      if (d.length <= maxChars) return { thumb: d }
    }
    return failed
  } catch {
    return failed
  } finally {
    clearTimeout(timer)
  }
}
