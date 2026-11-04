/**
 * Thumbnails for pictures the page could not draw itself (cross-origin, not yet loaded, video posters). The picture is fetched
 * through the tab's own Browser session (its cookies; the session's request guard refuses local and non-web addresses),
 * limited in size and time, decoded in memory, shrunk to 96 px and returned as a small JPEG data address. Nothing is written
 * to disk. Only formats the platform image decoder handles directly (PNG, JPEG) give a thumbnail; the rest stay an icon.
 */
import { nativeImage, type Session } from 'electron'
import { isDecodable, THUMB_MAX_BYTES, thumbSize } from '../shared/pageMedia'

const THUMB_MS = 6000

export async function remoteThumb(ses: Session, url: string, referer: string, maxChars: number): Promise<string> {
  if (!/^https?:/i.test(url)) return ''
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), THUMB_MS)
  try {
    const res = await ses.fetch(url, { signal: ctl.signal, referrer: /^https?:/i.test(referer) ? referer : undefined, credentials: 'include', cache: 'no-store' })
    if (!res.ok || !res.body) return ''
    if (Number(res.headers.get('content-length') ?? 0) > THUMB_MAX_BYTES) return ''
    const chunks: Uint8Array[] = []
    let total = 0
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > THUMB_MAX_BYTES) {
        ctl.abort()
        return ''
      }
      chunks.push(value)
    }
    const bytes = Buffer.concat(chunks)
    if (!isDecodable(bytes)) return ''
    const img = nativeImage.createFromBuffer(bytes)
    if (img.isEmpty()) return ''
    const { width, height } = img.getSize()
    const small = img.resize({ ...thumbSize(width, height), quality: 'good' })
    for (const q of [60, 40]) {
      const d = `data:image/jpeg;base64,${small.toJPEG(q).toString('base64')}`
      if (d.length <= maxChars) return d
    }
    return ''
  } catch {
    return ''
  } finally {
    clearTimeout(timer)
  }
}
