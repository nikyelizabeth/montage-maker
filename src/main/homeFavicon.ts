/**
 * Home bookmark favicons and custom bookmark images (UX-home-bookmarks-from-browser + UX-bookmarks-rename-lock-previews-custom-image).
 * Bytes live under thumbsDir as `home-fav-<key>.jpg` (+ `.enc` while app encryption is on).
 * Site icons are fetched only through the in-app Browser session; custom images come from a user file pick.
 * Never written into the project file; never shown on the login/lock screen.
 */
import { createHash, randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { nativeImage, type Session } from 'electron'
import { customThumbName } from '../shared/customThumb'
import { openImage } from './images'
import { cachedThumbnail, readThumbnail, sealThumbnail, thumbsDir } from './storage'

const MAX_BYTES = 512 * 1024
/** Custom user images may be larger before downscale (still capped). */
const MAX_FILE_BYTES = 8 * 1024 * 1024
const EDGE = 64
const CUSTOM_EDGE = 128
const FETCH_MS = 6000
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp'])

const favJpg = (cacheKey: string): string => path.join(thumbsDir(), `${customThumbName(`home-fav-${cacheKey}`)}.jpg`)

export function homeFavCachePath(cacheKey: string): string | null {
  if (!cacheKey || /[^a-zA-Z0-9_-]/.test(cacheKey)) return null
  return cachedThumbnail(favJpg(cacheKey))
}

/** Data URL for the renderer (decrypts when sealed). Null if missing. */
export async function readHomeFaviconDataUrl(cacheKey: string): Promise<string | null> {
  const file = homeFavCachePath(cacheKey)
  if (!file) return null
  try {
    const buf = await readThumbnail(file)
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

export async function deleteHomeFavicon(cacheKey: string): Promise<void> {
  if (!cacheKey || /[^a-zA-Z0-9_-]/.test(cacheKey)) return
  const base = favJpg(cacheKey)
  await rm(base, { force: true }).catch(() => {})
  await rm(`${base}.enc`, { force: true }).catch(() => {})
}

/** Drop every home-fav-* under thumbs (guest wipe / reset-all). */
export async function clearAllHomeFavicons(): Promise<void> {
  const dir = thumbsDir()
  if (!existsSync(dir)) return
  for (const name of await readdir(dir).catch(() => [] as string[])) {
    if (!name.includes('home-fav-')) continue
    await rm(path.join(dir, name), { force: true }).catch(() => {})
  }
}

/** Write raw JPEG bytes and seal when encryption is on. */
export async function storeHomeFaviconJpeg(jpeg: Buffer): Promise<{ cacheKey: string } | { error: string }> {
  if (!Buffer.isBuffer(jpeg) || jpeg.length < 32) return { error: 'Invalid image.' }
  if (jpeg.length > MAX_BYTES) return { error: 'That favicon is too large.' }
  await mkdir(thumbsDir(), { recursive: true })
  const cacheKey = randomBytes(8).toString('hex')
  const out = favJpg(cacheKey)
  try {
    await writeFile(out, jpeg)
    await sealThumbnail(out)
    return { cacheKey }
  } catch (e) {
    await rm(out, { force: true }).catch(() => {})
    await rm(`${out}.enc`, { force: true }).catch(() => {})
    return { error: e instanceof Error ? e.message : 'Could not store favicon.' }
  }
}

function candidates(pageUrl: string, faviconUrls: string[]): string[] {
  const out: string[] = []
  for (const u of faviconUrls) {
    if (/^https?:\/\//i.test(u) && !out.includes(u)) out.push(u)
  }
  try {
    const origin = new URL(pageUrl).origin
    const ico = `${origin}/favicon.ico`
    if (!out.includes(ico)) out.push(ico)
  } catch {
    /* ignore */
  }
  return out.slice(0, 6)
}

async function fetchBytes(ses: Session, url: string, referer: string): Promise<Buffer | null> {
  if (!/^https?:/i.test(url)) return null
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), FETCH_MS)
  try {
    const res = await ses.fetch(url, {
      signal: ctl.signal,
      referrer: /^https?:/i.test(referer) ? referer : undefined,
      credentials: 'include',
      cache: 'no-store'
    })
    if (!res.ok || !res.body) return null
    if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) return null
    const chunks: Uint8Array[] = []
    let total = 0
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_BYTES) {
        ctl.abort()
        return null
      }
      chunks.push(value)
    }
    return Buffer.concat(chunks)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function toJpeg(bytes: Buffer): Buffer | null {
  try {
    const img = nativeImage.createFromBuffer(bytes)
    if (img.isEmpty()) return null
    const { width, height } = img.getSize()
    if (width < 1 || height < 1) return null
    const scale = Math.min(1, EDGE / Math.max(width, height))
    const small =
      scale < 1
        ? img.resize({ width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), quality: 'good' })
        : img
    const jpeg = Buffer.from(small.toJPEG(80))
    return jpeg.length >= 32 ? jpeg : null
  } catch {
    return null
  }
}

/**
 * Fetches a favicon for `pageUrl` through the Browser session and seals it under thumbs.
 * Returns cacheKey or null when nothing usable was found (caller keeps the letter chip).
 */
export async function fetchAndSealHomeFavicon(
  ses: Session,
  pageUrl: string,
  faviconUrls: string[] = []
): Promise<string | null> {
  if (!/^https?:/i.test(pageUrl)) return null
  for (const url of candidates(pageUrl, faviconUrls)) {
    const bytes = await fetchBytes(ses, url, pageUrl)
    if (!bytes) continue
    const jpeg = toJpeg(bytes)
    if (!jpeg) continue
    const r = await storeHomeFaviconJpeg(jpeg)
    if ('cacheKey' in r) return r.cacheKey
  }
  return null
}

/**
 * Downscales a user-chosen PNG/JPG/WebP into the sealed home-fav thumbs cache (custom bookmark image).
 * Returns a new cacheKey. Refuses oversized or unsupported files.
 */
export async function storeHomeBookmarkImageFromFile(file: string): Promise<{ cacheKey: string } | { error: string }> {
  if (!file || typeof file !== 'string') return { error: 'Choose a picture.' }
  const ext = path.extname(file).toLowerCase()
  if (!IMAGE_EXTS.has(ext)) return { error: 'Use a PNG, JPG or WebP picture.' }
  try {
    const { stat } = await import('node:fs/promises')
    const st = await stat(file)
    if (st.size > MAX_FILE_BYTES) return { error: 'That file is too large (8 MB limit).' }
  } catch {
    return { error: 'That file could not be read.' }
  }
  await mkdir(thumbsDir(), { recursive: true })
  const cacheKey = randomBytes(8).toString('hex')
  const out = favJpg(cacheKey)
  const part = `${out}.part`
  try {
    await rm(part, { force: true }).catch(() => {})
    const img = await openImage(file)
    await img
      .resize(CUSTOM_EDGE, CUSTOM_EDGE, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85, mozjpeg: true })
      .toFile(part)
    const { rename } = await import('node:fs/promises')
    await rename(part, out)
    await sealThumbnail(out)
    return { cacheKey }
  } catch (e) {
    await rm(part, { force: true }).catch(() => {})
    await rm(out, { force: true }).catch(() => {})
    await rm(`${out}.enc`, { force: true }).catch(() => {})
    return { error: e instanceof Error ? e.message : 'Could not store that picture.' }
  }
}

/** Stable hint for tests (hash of url). */
export const homeFavKeyHint = (url: string): string => createHash('sha1').update(url).digest('hex').slice(0, 12)
