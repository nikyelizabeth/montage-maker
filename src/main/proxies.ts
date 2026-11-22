import { WantedOwners } from './owners'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { isProtectedPath } from '../shared/library'
import type { HardwareInfo } from '../shared/perf'
import { aacArgs } from '../shared/audioQuality'
import { resolveBuildProfile, type BuildProfileId } from '../shared/codecBackends'
import { encryptFile } from './chunked'
import { runFfmpegSealed, withoutFaststart } from './sealedOutput'
import { alphaDecoder, probeMedia, runFfmpeg, runFfmpegBuffer } from './ffmpeg'
import { getHardware } from './hardware'
import { COLOR_VERSION, needsConversion, previewKeySuffix, toSdr, type ColorInfo } from './hdr'
import { openImage } from './images'
import { getMeta } from './metaCache'
import { keyring } from './keyring'
import { cacheDir, readEncrypted, resolveProtected, stagingTemp, writeEncrypted } from './library/access'
import { scheduler } from './scheduler'
import { proxiesDir } from './storage'
import { makeBinding, parseBindingIndex, withBinding, type ProxyBindingIndex } from '../shared/ingest/proxyBinding'
import { IMAGE_EXTS, PROXY_IMAGE_EXTS, proxyKey } from '../shared/types'
import type { ProxyRequest, ProxyResult } from '../shared/types'

export type { ProxyRequest, ProxyResult }

/**
 * Small stand-ins the live preview plays instead of the originals: 540p H.264 for videos and GIFs
 * (short GOP so seeking is quick), upright JPEGs for photos Chromium can't decode, and AAC copies
 * of video sound (the video proxies are silent). Originals are only read. With encryption on the
 * folder lives for one session (cleared on lock, quit and start-up).
 */
const VERSION = 2
const CAP_BYTES = 6e9
const PROXY_SHORT = 540
const IMAGE_MAX = 1920
/** Photo formats the preview can't decode itself. */
const IMAGE_PROXY_EXTS = PROXY_IMAGE_EXTS

export type ProxyPriority = 'interactive' | 'background'

const isStill = (file: string): boolean => IMAGE_EXTS.includes(path.extname(file).toLowerCase())

export const needsProxy = (r: ProxyRequest): boolean =>
  (r.kind !== 'image' && !(r.kind === 'alpha' && isStill(r.path))) || IMAGE_PROXY_EXTS.includes(path.extname(r.path).toLowerCase())

/** Extension of a proxy: overlays with transparency keep it (PNG stills, VP9-with-alpha WebM). */
function proxyExt(r: ProxyRequest): string {
  if (r.kind === 'alphaMotion') return '.webm'
  if (r.kind === 'alpha') return isStill(r.path) ? '.png' : '.webm'
  return r.kind === 'image' ? '.jpg' : r.kind === 'audio' ? '.m4a' : '.mp4'
}

interface Pending {
  req: ProxyRequest
  priority: ProxyPriority
}

const queue = new Map<string, Pending>()
const running = new Map<string, AbortController>()
const failed = new Map<string, string>()
let generation = 0
const listeners = new Set<(r: ProxyResult) => void>()
const MAX_RUNNING = 2

/** Any number of listeners (one per consumer); returns the function that removes this one. */
export function onProxyReady(cb: (r: ProxyResult) => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

/** Cache key of a plain file's proxies; `suffix` is empty for SDR sources (their keys are unchanged). */
const plainKey = (file: string, info: { mtimeMs: number; size: number }, suffix = ''): string =>
  createHash('sha1').update(`${VERSION}|${file}|${info.mtimeMs}|${info.size}${suffix}`).digest('hex')

/** Cache key of a protected item's proxies. */
const protectedKey = (a: { id: string; version: number }, kind: string, suffix = ''): string =>
  createHash('sha1').update(`${VERSION}|${a.id}|${a.version}|${kind}${suffix}`).digest('hex')

/** Only moving pictures can be HDR. */
const mayBeHdr = (r: ProxyRequest): boolean => r.kind === 'video'

/**
 * The cache path of a request. HDR (and BT.2020) videos live under their own key (tone-mapped). The
 * colour is the one already known (never probed here, plan §7.6) unless `color` is given.
 */
async function target(r: ProxyRequest, color?: ColorInfo): Promise<string | null> {
  if (isProtectedPath(r.path)) {
    // Encrypted with the item's area key inside the Library, keyed by item and version.
    const p = await resolveProtected(r.path)
    if (!p) return null
    const known = color ?? (p.a.colorV === COLOR_VERSION ? p.a.color : undefined)
    const key = protectedKey(p.a, r.kind, mayBeHdr(r) ? previewKeySuffix(known) : '')
    return path.join(cacheDir(p.s, p.domain, 'proxies'), `${key}${proxyExt(r)}.mmenc`)
  }
  const info = await stat(r.path).catch(() => null)
  if (!info) return null
  let known = color
  if (!known && mayBeHdr(r)) {
    const e = await getMeta(r.path, info.size, Math.round(info.mtimeMs))
    if (e?.colorV === COLOR_VERSION) known = e.color
  }
  const key = plainKey(r.path, info, mayBeHdr(r) ? previewKeySuffix(known) : '')
  return path.join(proxiesDir(), `${key}${proxyExt(r)}`)
}

/** Ready proxies now (marking them used); queues the rest. Results for queued ones arrive via onProxyReady. */
export async function requestProxies(reqs: ProxyRequest[], priority: ProxyPriority): Promise<Record<string, string | null>> {
  const ready: Record<string, string | null> = {}
  const gen = generation
  for (const r of reqs) {
    if (!needsProxy(r)) continue
    const key = proxyKey(r)
    const out = await target(r)
    if (gen !== generation) return {}
    if (!out) {
      ready[key] = null
      continue
    }
    if (existsSync(out)) {
      ready[key] = out
      const now = new Date()
      void utimes(out, now, now).catch(() => {})
      continue
    }
    ready[key] = null
    if (failed.has(key)) continue
    const q = queue.get(key)
    if (q) {
      if (priority === 'interactive') q.priority = 'interactive'
    } else if (!running.has(key)) queue.set(key, { req: r, priority })
  }
  pump()
  return ready
}

/**
 * The ready preview copy of one item, or null. Never queues or makes one (hover previews):
 * a missing copy must not start a transcode. Protected items resolve only while unlocked.
 */
export async function peekProxy(r: ProxyRequest): Promise<string | null> {
  if (!needsProxy(r)) return null
  const out = await target(r).catch(() => null)
  return out && existsSync(out) ? out : null
}

/**
 * Makes one preview copy now, at background priority (Library preparation), and waits for it.
 * Returns null when none is needed or the preview is already making it.
 */
export async function prepareProxy(r: ProxyRequest, signal: AbortSignal): Promise<string | null> {
  if (!needsProxy(r)) return null
  const key = proxyKey(r)
  if (running.has(key) || queue.has(key)) return null
  const ac = new AbortController()
  const stop = (): void => ac.abort()
  signal.addEventListener('abort', stop, { once: true })
  running.set(key, ac)
  try {
    return await make(r, 'background', ac.signal)
  } finally {
    running.delete(key)
    signal.removeEventListener('abort', stop)
    pump()
  }
}

const wantedBy = new WantedOwners()

/** Drops queued background work that no window wants any more (running proxies finish). */
function pruneUnwanted(): void {
  for (const [k, q] of queue) if (q.priority === 'background' && !wantedBy.has(q.req.path)) queue.delete(k)
}

/** What one window (`owner`: its id) still needs; the queue keeps whatever any window wants. */
export function setWanted(owner: number, paths: Set<string>): void {
  wantedBy.set(owner, paths)
  pruneUnwanted()
}

/** A window is gone (or the app locked): its wishes no longer count. */
export function dropWanted(owner?: number): void {
  if (owner === undefined) wantedBy.clear()
  else wantedBy.drop(owner)
  pruneUnwanted()
}

export function proxyQueueSize(): { queued: number; running: number } {
  return { queued: queue.size, running: running.size }
}

function next(): Pending | null {
  let pick: Pending | null = null
  for (const q of queue.values()) {
    if (q.priority === 'interactive') return q
    pick ??= q
  }
  return pick
}

function pump(): void {
  while (running.size < MAX_RUNNING) {
    const p = next()
    if (!p) return
    const key = proxyKey(p.req)
    queue.delete(key)
    const ac = new AbortController()
    running.set(key, ac)
    const gen = generation
    void make(p.req, p.priority, ac.signal)
      .then((file): ProxyResult => ({ path: key, file }))
      .catch((err: Error): ProxyResult => {
        const error = ac.signal.aborted ? 'cancelled' : err.message.split('\n').slice(-1)[0].slice(0, 200)
        if (!ac.signal.aborted) failed.set(key, error)
        return { path: key, error }
      })
      .then((res) => {
        running.delete(key)
        if (gen === generation) for (const l of listeners) l(res)
        pump()
      })
  }
}

/**
 * Limits the shorter side to PROXY_SHORT, so portrait videos keep as many pixels as landscape ones.
 * GIFs are usually small sharp-edged graphics: they are brought up to that size (as the export
 * scales them up) rather than enlarged blurrily by the preview.
 */
function proxyScale(gif: boolean): string {
  const side = (dim: string): string => (gif ? String(PROXY_SHORT) : `trunc(min(${PROXY_SHORT}\\,${dim})/2)*2`)
  return `scale=w=if(gt(ih\\,iw)\\,${side('iw')}\\,-2):h=if(gt(ih\\,iw)\\,-2\\,${side('ih')}):flags=${gif ? 'bicubic' : 'bilinear'}`
}

/**
 * Hardware decode for video proxies when detection already verified one. Frames stay in system
 * memory (no hwaccel_output_format) so the existing software scale/CRF/GOP path is unchanged.
 * CUDA first (4K AV1 software decode is the budget miss), then D3D11VA.
 */
export function videoProxyHwAccelArgs(hw: Pick<HardwareInfo, 'tests'> | null | undefined): string[] {
  if (!hw?.tests?.length) return []
  const cuda = hw.tests.find((t) => t.ok && t.role === 'decode' && t.kind === 'cuda')
  if (cuda) return ['-hwaccel', 'cuda', '-hwaccel_device', String(cuda.device)]
  const d3d = hw.tests.find((t) => t.ok && t.role === 'decode' && t.kind === 'd3d11va')
  if (d3d) return ['-hwaccel', 'd3d11va', '-hwaccel_device', String(d3d.device)]
  return []
}

/**
 * Picture/encode args for a silent 540p video proxy (scale, CRF, GOP). Private: H.264 (x264), kept stable for budget
 * work. Public-safe has no x264, so it writes realtime VP9 into the same .mp4 (Chromium plays VP9-in-MP4), with the
 * same short GOP for scrubbing.
 */
export function videoProxyEncodeArgs(opts: { gif: boolean; color?: ColorInfo }, profile: BuildProfileId = resolveBuildProfile()): string[] {
  const codec =
    profile === 'public-safe'
      ? ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-row-mt', '1', '-crf', opts.gif ? '24' : '34', '-b:v', '0', '-g', '12', '-keyint_min', '12']
      : ['-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-crf', opts.gif ? '18' : '26', '-g', '12', '-keyint_min', '12', '-sc_threshold', '0']
  return [
    '-an', '-sn', '-dn',
    '-vf', `${proxyScale(opts.gif)},${opts.color ? `${toSdr(opts.color)},` : ''}format=yuv420p,setsar=1`,
    ...codec,
    '-fps_mode', 'vfr', '-movflags', '+faststart', '-threads', '2'
  ]
}

/** Run the video proxy encode; retry once without hwaccel if the preferred decoder fails. */
async function runVideoProxyFfmpeg(input: string, encode: string[], signal: AbortSignal, gif: boolean, sink: ProxySink): Promise<void> {
  const pre = gif ? ['-ignore_loop', '1'] : []
  const hw = videoProxyHwAccelArgs(getHardware())
  try {
    await sink([...hw, ...pre, '-i', input, ...encode])
  } catch (err) {
    if (!hw.length || signal.aborted) throw err
    await sink([...pre, '-i', input, ...encode])
  }
}

/** Runs FFmpeg with these arguments (no output) into the proxy file: a plain file, or a sealed cache file for protected items. */
type ProxySink = (args: string[]) => Promise<void>

/** The FFmpeg encode of a video, GIF, alpha-motion or audio preview into `sink`. */
async function makeMotionProxy(r: ProxyRequest, color: ColorInfo | undefined, signal: AbortSignal, sink: ProxySink): Promise<void> {
  if (r.kind === 'alpha' || r.kind === 'alphaMotion') {
    const info = await probeMedia(r.path, signal)
    await sink([
      ...alphaDecoder(info),
      ...(path.extname(r.path).toLowerCase() === '.gif' ? ['-ignore_loop', '1'] : []),
      '-i', r.path,
      '-an', '-sn', '-dn',
      '-vf', `${proxyScale(false)},format=yuva420p,setsar=1`,
      '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0', '-deadline', 'realtime', '-cpu-used', '8',
      '-crf', '30', '-b:v', '0', '-g', '12', '-row-mt', '1', '-threads', '2',
      '-fps_mode', 'vfr'
    ])
  } else if (r.kind === 'audio') {
    await sink(['-i', r.path, '-vn', '-sn', '-dn', '-map', '0:a:0', '-ac', '2', '-ar', '48000', ...aacArgs(160), '-movflags', '+faststart'])
  } else {
    // Timestamps are kept (vfr), so the preview samples the same source moments as the export.
    // HDR (or BT.2020) sources: scaled down first (the tone map is the costly step), then converted to SDR.
    // Prefer verified CUDA/D3D11VA decode (system memory) so 4K AV1 proxy ready stays under the budget;
    // picture args (scale/CRF/GOP) are unchanged.
    await runVideoProxyFfmpeg(r.path, videoProxyEncodeArgs({ gif: r.kind === 'gif', color }), signal, r.kind === 'gif', sink)
  }
}

async function make(r: ProxyRequest, priority: ProxyPriority, signal: AbortSignal): Promise<string> {
  let out = await target(r)
  if (!out) throw new Error('File not found')
  if (existsSync(out)) return out
  // A video whose colour isn't recorded yet: read it now, and file the copy under the right key.
  let color: ColorInfo | undefined
  if (mayBeHdr(r)) {
    // Protected items answer from their encrypted index when it has the colour (no second decrypted copy).
    const held = isProtectedPath(r.path) ? (await resolveProtected(r.path))?.a : undefined
    color = held && held.colorV === COLOR_VERSION ? held.color : (await probeMedia(r.path, signal).catch(() => null))?.color ?? undefined
    if (needsConversion(color)) {
      out = (await target(r, color)) ?? out
      if (existsSync(out)) return out
    } else color = undefined
  }
  const prot = isProtectedPath(r.path) ? await resolveProtected(r.path) : null
  const stillProxy = r.kind === 'image' || (r.kind === 'alpha' && isStill(r.path))
  if (prot && stillProxy) {
    // Photos are decoded in memory and sealed straight into the area's cache: no plaintext file at all.
    await scheduler.run({ lane: 'thumb', priority: priority === 'interactive' ? 'interactive' : 'background', threads: 2, memMB: 200 }, async () => {
      const img = (await openImage(r.path)).resize(IMAGE_MAX, IMAGE_MAX, { fit: 'inside', withoutEnlargement: true })
      const data = await (r.kind === 'image' ? img.jpeg({ quality: 85 }) : img.png()).toBuffer()
      if (!data.length) throw new Error('empty proxy')
      await writeEncrypted(out, prot.domain, data)
      data.fill(0)
    }, signal)
    return out
  }
  // Alpha-motion previews are WebM, whose duration and cues FFmpeg can only write to a seekable file (measured: a piped
  // WebM probes with no duration), so those keep the restricted-staging route below (docs/SECURITY.md, remaining exception).
  if (prot && proxyExt(r) !== '.webm') {
    // Video and audio previews of protected items: FFmpeg writes a fragmented MP4 (moov first) to a pipe and the bytes
    // are sealed into the area's cache as they arrive, so no plaintext file exists at any point.
    await scheduler.run(
      { lane: 'thumb', priority: priority === 'interactive' ? 'interactive' : 'background', threads: 2, memMB: 200 },
      async () => {
        const key = keyring.handleFor(prot.domain, 'area')
        if (!key) throw new Error('The protected folder was locked.')
        await mkdir(path.dirname(out), { recursive: true })
        const sink = (args: string[]): Promise<void> =>
          runFfmpegSealed({ args: withoutFaststart(args), dst: out, ext: proxyExt(r).slice(1), domainKey: key, domain: Buffer.from(prot.domain, 'hex'), signal, locked: () => !keyring.isUnlocked(prot.domain, 'area') })
        await makeMotionProxy(r, color, signal, sink)
        const info = await stat(out)
        if (!info.size) {
          await rm(out, { force: true }).catch(() => {})
          throw new Error('empty proxy')
        }
      },
      signal
    )
    return out
  }
  let part: string
  if (prot) part = await stagingTemp(prot.domain, proxyExt(r))
  else {
    await mkdir(proxiesDir(), { recursive: true })
    part = `${out}.part${path.extname(out)}`
  }
  await scheduler.run(
    { lane: 'thumb', priority: priority === 'interactive' ? 'interactive' : 'background', threads: 2, memMB: 200 },
    async () => {
      try {
        if (r.kind === 'image') {
          const img = await openImage(r.path)
          await img.resize(IMAGE_MAX, IMAGE_MAX, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toFile(part)
        } else if (r.kind === 'alpha' && isStill(r.path)) {
          const img = await openImage(r.path)
          await img.resize(IMAGE_MAX, IMAGE_MAX, { fit: 'inside', withoutEnlargement: true }).png().toFile(part)
        } else await makeMotionProxy(r, color, signal, (args) => runFfmpeg([...args, part], { signal }))
        const info = await stat(part)
        if (!info.size) throw new Error('empty proxy')
        if (prot) {
          const key = keyring.handleFor(prot.domain, 'area')
          if (!key) throw new Error('The protected folder was locked.')
          await mkdir(path.dirname(out), { recursive: true })
          await encryptFile(key, Buffer.from(prot.domain, 'hex'), part, out, { signal })
          await rm(part, { force: true })
        } else await rename(part, out)
      } catch (err) {
        await rm(part, { force: true }).catch(() => {})
        throw err
      }
    },
    signal
  )
  return out
}

/** Waveform resolution: peaks per second. */
const PEAK_RATE = 100
const SAMPLE_RATE = 8000
const peakJobs = new Map<string, Promise<Uint8Array | null>>()

/** Loudness outline of a file's sound, PEAK_RATE peaks a second (0..255), cached beside the proxies. Null without sound. */
export function waveform(file: string): Promise<Uint8Array | null> {
  let job = peakJobs.get(file)
  if (!job) {
    if (peakJobs.size > 500) peakJobs.clear()
    job = makeWaveform(file).catch(() => null)
    peakJobs.set(file, job)
  }
  return job
}

async function makeWaveform(file: string): Promise<Uint8Array | null> {
  const proxy = await target({ path: file, kind: 'audio' })
  if (!proxy) return null
  const prot = isProtectedPath(file) ? await resolveProtected(file) : null
  const out = prot ? proxy.replace(/\.m4a\.mmenc$/, '.peaks.mmenc') : proxy.replace(/\.m4a$/, '.peaks')
  if (prot) {
    const held = await readEncrypted(out, prot.domain)
    if (held) return new Uint8Array(held)
  } else if (existsSync(out)) return new Uint8Array(await readFile(out))
  if (!prot) await mkdir(proxiesDir(), { recursive: true })
  const raw = `${out}.part.raw`
  try {
    // Protected: the PCM comes back on stdout (never a plaintext file); plain items keep the file route.
    const buf = await scheduler.run({ lane: 'thumb', priority: 'background', threads: 1, memMB: 100 }, async () => {
      const args = ['-i', file, '-vn', '-sn', '-dn', '-map', '0:a:0', '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 's16le']
      if (prot) return runFfmpegBuffer([...args, 'pipe:1'], { maxBytes: 1024 * 1024 * 1024 })
      await runFfmpeg([...args, raw])
      return readFile(raw)
    })
    const samples = new Int16Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + (buf.length & ~1)))
    const per = SAMPLE_RATE / PEAK_RATE
    const peaks = new Uint8Array(Math.ceil(samples.length / per))
    for (let i = 0; i < peaks.length; i++) {
      let max = 0
      for (let j = i * per, end = Math.min(samples.length, j + per); j < end; j++) {
        const v = Math.abs(samples[j])
        if (v > max) max = v
      }
      peaks[i] = Math.min(255, Math.round((max / 32768) * 255))
    }
    buf.fill(0)
    if (prot) await writeEncrypted(out, prot.domain, Buffer.from(peaks))
    else await writeFile(out, peaks)
    return peaks
  } finally {
    await rm(raw, { force: true }).catch(() => {})
  }
}

/** Stops all proxy work; queued and running requests are dropped. */
export function cancelProxies(): void {
  peakJobs.clear()
  generation++
  queue.clear()
  for (const ac of running.values()) ac.abort()
  running.clear()
  failed.clear()
}

/** Deletes the preview copies and sound outline cached for an unencrypted file (its item now lives encrypted). */
export async function forgetProxies(file: string): Promise<void> {
  const info = await stat(file).catch(() => null)
  if (!info) return
  peakJobs.delete(file)
  // Both variants: the plain key and the tone-mapped (HDR) one.
  for (const suffix of ['', previewKeySuffix({ transfer: 'pq', wide: true, bits: 10, range: 'tv' })]) {
    const key = plainKey(file, info, suffix)
    for (const ext of ['.jpg', '.png', '.m4a', '.mp4', '.webm', '.peaks']) await rm(path.join(proxiesDir(), `${key}${ext}`), { force: true }).catch(() => {})
  }
}

export async function clearProxies(): Promise<void> {
  cancelProxies()
  await rm(proxiesDir(), { recursive: true, force: true }).catch(() => {})
}

const BINDINGS_FILE = 'bindings.json'

/**
 * Records which original (by content hash, reel, start timecode) a ready proxy stands for. Plain media
 * only: protected items get no plaintext record (returns false). Keyed by hash, so renaming the proxy
 * or the original keeps the link. Additive: nothing else reads or depends on this file.
 */
export async function recordProxyBinding(
  r: ProxyRequest,
  meta: { sourceSha256: string; reel?: string; tcStart?: string; proxySha256?: string },
  dir = proxiesDir()
): Promise<boolean> {
  if (isProtectedPath(r.path)) return false
  const proxy = await peekProxy(r)
  if (!proxy) return false
  const [src, px] = await Promise.all([stat(r.path).catch(() => null), stat(proxy).catch(() => null)])
  if (!src || !px) return false
  const b = makeBinding({ sourceSha256: meta.sourceSha256, sourceSize: src.size, reel: meta.reel, tcStart: meta.tcStart, proxyName: path.basename(proxy), proxySize: px.size, proxySha256: meta.proxySha256 })
  const file = path.join(dir, BINDINGS_FILE)
  const idx = parseBindingIndex(await readFile(file, 'utf8').catch(() => ''))
  await mkdir(dir, { recursive: true })
  const tmp = `${file}.part`
  await writeFile(tmp, JSON.stringify(withBinding(idx, b)))
  await rename(tmp, file)
  return true
}

/** The stored bindings (empty when none or unreadable). */
export async function readProxyBindings(dir = proxiesDir()): Promise<ProxyBindingIndex> {
  return parseBindingIndex(await readFile(path.join(dir, BINDINGS_FILE), 'utf8').catch(() => ''))
}

/** Keeps the folder under its cap, least recently used first; removes leftovers from crashes. */
export async function pruneProxies(capBytes = CAP_BYTES): Promise<void> {
  const dir = proxiesDir()
  const names = await readdir(dir).catch(() => [] as string[])
  const list: { full: string; size: number; mtime: number }[] = []
  for (const n of names) {
    const full = path.join(dir, n)
    if (n === BINDINGS_FILE) continue
    if (n.includes('.part')) {
      if (!running.size) await rm(full, { force: true }).catch(() => {})
      continue
    }
    const st = await stat(full).catch(() => null)
    if (st) list.push({ full, size: st.size, mtime: st.mtimeMs })
  }
  let total = list.reduce((n, f) => n + f.size, 0)
  for (const f of list.sort((a, b) => a.mtime - b.mtime)) {
    if (total <= capBytes) break
    await rm(f.full, { force: true }).catch(() => {})
    total -= f.size
  }
}
