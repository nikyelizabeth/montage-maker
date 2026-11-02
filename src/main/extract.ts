/**
 * Extraction (D7): downloads what the user picked in "Media on this page" through the Browser's own session, from the
 * main process only. Cookies stay in that session (`session.fetch` sends them; nothing reads, copies or logs them), no
 * address or header reaches FFmpeg, and the renderer only ever sees names, byte counts and stages. Extract jobs live in
 * memory (an address may hold a signed token, so none is written to disk) and are listed with the other jobs through
 * `registerExternalJobs`; they never wait for or block the export queue. Design: docs/spec/2026-11-02-d7-extraction-design.md.
 */
import { createDecipheriv } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, open, rename, rm, stat } from 'node:fs/promises'
import { lookup } from 'node:dns/promises'
import path from 'node:path'
import { DEFAULT_CONVERT, OPS, type ConvertSettings } from '../shared/convert'
import {
  MAX_FILE_BYTES,
  MAX_ITEMS_PER_JOB,
  MAX_PLAYLIST_BYTES,
  MAX_REQUESTS,
  downloadedKind,
  fetchable,
  fileNameFor,
  isMediaType,
  isPrivateAddress,
  looksLikeHtml,
  opFor,
  parseHls,
  parseOptions,
  pickVariant,
  redact,
  refererFor,
  resumeStartOk,
  safeBase,
  segmentIv,
  statusMessage,
  type ExtractOp,
  type ExtractOptions,
  type ExtractStage,
  type HlsKey,
  type HlsSegment
} from '../shared/extract'
import type { ExtractProgress, JobSummary, LibraryOutput, UnitStatus } from '../shared/jobs'
import type { MediaSelection } from '../shared/pageMedia'
import { extractionSession, onBrowserLock, setMediaHandler, setRequestGuard } from './browser'
import { runFfmpeg, probeMedia, type ProbeInfo } from './ffmpeg'
import { addConvertJob, cancelJob, jobBrief, notifyJobs, registerExternalJobs, watchJobs } from './jobs'
import { keyring } from './keyring'
import { outputStaging, privateJobDir } from './library/access'
import { sourceFromPage } from '../shared/library'
import { deliverOutputs, forgetSource, libraryOutput, prepareOutputs, rememberSource } from './library/outputs'
import { checkSpace, workRoot } from './work'

export interface ExtractHooks {
  /** The folder normal downloaded files go to. */
  downloadsDir: () => Promise<string>
}

type XStatus = 'queued' | 'running' | 'paused' | 'done' | 'failed' | 'cancelled'
type UStatus = 'pending' | 'running' | 'paused' | 'waiting' | 'done' | 'failed'

interface Unit {
  item: MediaSelection['items'][number]
  /** Dropped when the app locks. */
  url: string
  status: UStatus
  stage: ExtractStage
  index: number
  /** The partial download, and the finished one in staging. */
  part: string
  staged: string
  name: string
  bytes: number
  total: number | null
  /** Resume facts for a direct file. */
  validator: string
  ranges: boolean
  /** Resume facts for a stream: the parsed parts and how many are written. */
  segments: HlsSegment[] | null
  segDone: number
  info: ProbeInfo | null
  op: ExtractOp | null
  outputs: string[]
  note?: string
  error?: string
}

interface XJob {
  id: string
  title: string
  status: XStatus
  createdAt: number
  startedAt?: number
  finishedAt?: number
  error?: string
  lockPaused?: 'browser' | 'library'
  page: string
  pageTitle: string
  opts: ExtractOptions
  units: Unit[]
  staging: string
  /** Further staging folders (Convert outputs in a protected area's restricted staging). */
  extraDirs: string[]
  destDir: string
  lib: LibraryOutput | null
  destination: string
  converts: string[]
  stage: ExtractStage
  abort: AbortController
  driving: Promise<void> | null
  archivedAt?: number
}

class Fail extends Error {}

const jobs: XJob[] = []
let hooks: ExtractHooks | null = null

const allowPrivate = (): boolean => !!process.env['MONTAGE_USER_DATA'] && process.env['MONTAGE_TEST_ALLOW_PRIVATE'] === '1'

// --- Shared request limit -----------------------------------------------------------------------------------------------

let busy = 0
const waiting: (() => void)[] = []
async function slot<T>(signal: AbortSignal, fn: () => Promise<T>): Promise<T> {
  while (busy >= MAX_REQUESTS) {
    await new Promise<void>((r) => waiting.push(r))
    ck(signal)
  }
  busy++
  try {
    return await fn()
  } finally {
    busy--
    waiting.shift()?.()
  }
}

function ck(signal: AbortSignal): void {
  if (signal.aborted) throw new DOMException('stopped', 'AbortError')
}

// --- Fetching -----------------------------------------------------------------------------------------------------------

async function checkTarget(url: string): Promise<URL> {
  if (allowPrivate()) {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Fail('Only web addresses can be downloaded.')
    return u
  }
  const f = fetchable(url)
  if (!f.ok) throw new Fail(f.error)
  // A name that resolves to this computer or the local network is refused too (the page cannot aim the app at a router or a printer).
  if (!/^[\d.:[\]]+$/.test(f.url.hostname)) {
    const addrs = await lookup(f.url.hostname, { all: true }).catch(() => [])
    if (addrs.some((a) => isPrivateAddress(a.address))) throw new Fail('That address points to this computer or a local network, so it was not fetched.')
  }
  return f.url
}

/**
 * One request through the Browser session. Redirects are followed by the network stack, but every hop (like the first
 * request) passes the session's request guard (`checkTarget` via `setRequestGuard` in browser.ts), which refuses
 * non-web schemes, credentials in addresses and anything that points at this computer or a local network.
 */
async function request(url: string, page: string, headers: Record<string, string>, signal: AbortSignal): Promise<Response> {
  const ses = extractionSession()
  if (!ses) throw new Fail('The Browser is locked.')
  await checkTarget(url)
  const h = { ...headers }
  const ref = refererFor(page, url)
  if (ref) h['Referer'] = ref
  try {
    const res = await ses.fetch(url, { headers: h, credentials: 'include', signal })
    ck(signal)
    return res
  } catch (e) {
    if (signal.aborted) throw e
    throw new Fail(`Could not reach ${redact(url)}. It may have been refused (a local address), or the connection failed.`)
  }
}

async function readCapped(res: Response, max: number, signal: AbortSignal): Promise<Buffer> {
  const parts: Buffer[] = []
  let n = 0
  const reader = res.body?.getReader()
  if (!reader) return Buffer.alloc(0)
  for (;;) {
    const { done, value } = await reader.read()
    ck(signal)
    if (done) break
    n += value.length
    if (n > max) {
      await reader.cancel().catch(() => {})
      throw new Fail('The website sent more data than expected, so it was stopped.')
    }
    parts.push(Buffer.from(value))
  }
  return Buffer.concat(parts)
}

// --- Progress -----------------------------------------------------------------------------------------------------------

let lastPush = 0
function changed(force = false): void {
  const now = Date.now()
  if (!force && now - lastPush < 250) return
  lastPush = now
  notifyJobs()
}

const unitTotal = (u: Unit): number | null => (u.segments ? (u.segDone > 0 ? Math.round((u.bytes / u.segDone) * u.segments.length) : null) : u.total)

// --- Direct files -------------------------------------------------------------------------------------------------------

async function downloadFile(job: XJob, u: Unit, signal: AbortSignal): Promise<'stream' | 'ok'> {
  let offset = existsSync(u.part) ? (await stat(u.part)).size : 0
  if (offset !== u.bytes || !u.ranges || !u.validator) offset = 0
  const headers: Record<string, string> = { Accept: '*/*' }
  if (offset > 0) {
    headers['Range'] = `bytes=${offset}-`
    headers['If-Range'] = u.validator
  }
  const res = await request(u.url, job.page, headers, signal)
  if (res.status >= 400) throw new Fail(statusMessage(res.status))
  const ct = res.headers.get('content-type') ?? ''
  if (/mpegurl/i.test(ct)) {
    await res.body?.cancel().catch(() => {})
    return 'stream'
  }
  if (!isMediaType(ct.split(';')[0]!.trim().toLowerCase())) {
    await res.body?.cancel().catch(() => {})
    throw new Fail('The website sent a web page instead of media. It may need you to sign in, or the link may have expired.')
  }
  if (offset > 0 && !resumeStartOk(res.status, res.headers.get('content-range'), offset)) offset = 0
  const len = Number(res.headers.get('content-length'))
  u.total = Number.isFinite(len) && len > 0 ? len + offset : null
  if (u.total && u.total > MAX_FILE_BYTES) throw new Fail('That file is larger than the limit for one download.')
  u.ranges = /bytes/i.test(res.headers.get('accept-ranges') ?? '') || res.status === 206
  u.validator = res.headers.get('etag') ?? res.headers.get('last-modified') ?? ''
  if (u.total) {
    const space = await checkSpace([{ dir: job.staging, bytes: u.total - offset }])
    if (space) throw new Fail(space)
  }
  if (!u.name) u.name = fileNameFor({ url: u.url, title: u.item.title, mime: ct, disposition: res.headers.get('content-disposition') ?? undefined, kind: u.item.kind })
  const fh = await open(u.part, offset > 0 ? 'a' : 'w')
  try {
    if (offset === 0) u.bytes = 0
    const reader = res.body?.getReader()
    if (!reader) throw new Fail('The website sent nothing.')
    let first = offset === 0
    for (;;) {
      const { done, value } = await reader.read()
      ck(signal)
      if (done) break
      if (first) {
        first = false
        if (looksLikeHtml(value)) {
          await reader.cancel().catch(() => {})
          throw new Fail('The website sent a web page instead of media. It may need you to sign in, or the link may have expired.')
        }
      }
      if (u.bytes + value.length > MAX_FILE_BYTES) throw new Fail('That file is larger than the limit for one download.')
      await fh.write(value)
      u.bytes += value.length
      changed()
    }
    if (u.total && u.bytes < u.total) throw new Fail('The connection ended before the whole file arrived. Resume to carry on.')
  } finally {
    await fh.close()
  }
  return 'ok'
}

// --- Streams (HLS) ------------------------------------------------------------------------------------------------------

async function loadPlaylist(job: XJob, u: Unit, signal: AbortSignal): Promise<HlsSegment[]> {
  let url = u.url
  for (let depth = 0; depth < 3; depth++) {
    const res = await request(url, job.page, { Accept: '*/*' }, signal)
    if (res.status >= 400) throw new Fail(statusMessage(res.status))
    const text = (await readCapped(res, MAX_PLAYLIST_BYTES, signal)).toString('utf8')
    const p = parseHls(text, url)
    if (p.type === 'refused') throw new Fail(p.reason)
    if (p.type === 'media') return p.segments
    const next = pickVariant(p.variants)
    if (!next) throw new Fail('The stream has no playable version.')
    url = next
  }
  throw new Fail('The stream playlist is nested too deeply.')
}

async function downloadStream(job: XJob, u: Unit, signal: AbortSignal): Promise<void> {
  if (!u.segments) u.segments = await loadPlaylist(job, u, signal)
  const segs = u.segments
  const fmp4 = !!segs[0]?.map
  if (!u.name) u.name = fileNameFor({ url: u.url, title: job.pageTitle || u.item.title, mime: 'video/mp4', kind: 'video' }).replace(/\.[^.]+$/, '.mp4')
  if (u.segDone > 0 && (!existsSync(u.part) || (await stat(u.part)).size !== u.bytes)) {
    u.segDone = 0
    u.bytes = 0
  }
  const space = await checkSpace([{ dir: job.staging, bytes: 2 * 1024 ** 3 }])
  if (space) throw new Fail(space)
  const keys = new Map<string, Buffer>()
  const fh = await open(u.part, u.segDone > 0 ? 'a' : 'w')
  try {
    if (u.segDone === 0 && segs[0]?.map) {
      const init = await request(segs[0].map, job.page, {}, signal)
      if (init.status >= 400) throw new Fail(statusMessage(init.status))
      const b = await readCapped(init, 64 * 1024 * 1024, signal)
      await fh.write(b)
      u.bytes += b.length
    }
    for (let i = u.segDone; i < segs.length; i++) {
      const s = segs[i]!
      const res = await request(s.url, job.page, {}, signal)
      if (res.status >= 400) throw new Fail(statusMessage(res.status))
      let data = await readCapped(res, 512 * 1024 * 1024, signal)
      if (i === 0 && looksLikeHtml(data)) throw new Fail('The website sent a web page instead of media. It may need you to sign in, or the link may have expired.')
      if (s.key) data = await decrypt(job, s.key, s.seq, data, keys, signal)
      if (u.bytes + data.length > MAX_FILE_BYTES) throw new Fail('That stream is larger than the limit for one download.')
      await fh.write(data)
      u.bytes += data.length
      u.segDone = i + 1
      changed()
    }
  } finally {
    await fh.close()
  }
  // Remux the joined parts into an MP4 with FFmpeg, from a local file: no address or cookie reaches the process.
  u.stage = 'validating'
  changed(true)
  const out = path.join(job.staging, String(u.index), safeBase(path.basename(u.name, '.mp4')) + '.mp4')
  await mkdir(path.dirname(out), { recursive: true })
  const args = ['-y', '-i', u.part, '-c', 'copy']
  if (!fmp4) args.push('-bsf:a', 'aac_adtstoasc')
  try {
    await runFfmpeg([...args, '-movflags', '+faststart', out], { signal })
  } catch (e) {
    if (signal.aborted) throw e
    // The audio filter only applies to AAC in a transport stream; retry plainly.
    try {
      await runFfmpeg(['-y', '-i', u.part, '-c', 'copy', '-movflags', '+faststart', out], { signal })
    } catch (e2) {
      if (signal.aborted) throw e2
      throw new Fail('The stream could not be joined into a video file.')
    }
  }
  await rm(u.part, { force: true })
  u.staged = out
}

async function decrypt(job: XJob, key: HlsKey, seq: number, data: Buffer, keys: Map<string, Buffer>, signal: AbortSignal): Promise<Buffer> {
  let k = keys.get(key.uri)
  if (!k) {
    const res = await request(key.uri, job.page, {}, signal)
    if (res.status >= 400) throw new Fail(statusMessage(res.status))
    k = await readCapped(res, 64, signal)
    if (k.length !== 16) throw new Fail('This stream is protected (DRM), so it cannot be saved.')
    keys.set(key.uri, k)
  }
  try {
    const d = createDecipheriv('aes-128-cbc', k, segmentIv(key, seq))
    return Buffer.concat([d.update(data), d.final()])
  } catch {
    throw new Fail('A part of the stream could not be decrypted.')
  }
}

// --- Saving -------------------------------------------------------------------------------------------------------------

function uniqueIn(dir: string, file: string): string {
  const ext = path.extname(file)
  const base = path.basename(file, ext)
  for (let n = 1; ; n++) {
    const p = path.join(dir, n === 1 ? file : `${base} (${n})${ext}`)
    if (!existsSync(p) && !existsSync(`${p}.part`)) return p
  }
}

async function moveFile(from: string, to: string): Promise<void> {
  await mkdir(path.dirname(to), { recursive: true })
  try {
    await rename(from, to)
  } catch {
    await copyFile(from, to)
    await rm(from, { force: true })
  }
}

/** Puts a finished file where the job's destination says: a normal file, the Library, or both. */
async function save(job: XJob, u: Unit, signal: AbortSignal): Promise<void> {
  let file = u.outputs[0] ?? u.staged
  if (job.opts.keepFile && !u.outputs.length) {
    const dest = uniqueIn(job.destDir, path.basename(file))
    ck(signal)
    await moveFile(file, dest)
    file = dest
    u.outputs = [dest]
  }
  if (job.lib) {
    if (job.lib.domain && !keyring.isUnlocked(job.lib.domain, 'area')) throw new Fail('The Library folder is locked. Unlock it, then resume.')
    const r = await deliverOutputs([file], { ...job.lib, delivered: undefined, refs: undefined }, 'download', signal)
    ck(signal)
    if (r.failed) throw new Fail(`Saved, but it could not be added to the Library${r.error ? ` (${r.error})` : ''}.`)
  }
}

// --- One item -----------------------------------------------------------------------------------------------------------

async function runUnit(job: XJob, u: Unit, signal: AbortSignal): Promise<void> {
  u.status = 'running'
  u.stage = 'downloading'
  u.error = undefined
  try {
    await slot(signal, async () => {
      if (!u.url) throw new Fail('The address is no longer available. Start the download again from the Browser.')
      if (!u.staged) {
        const stream = u.item.kind === 'stream' || u.segments || /\.m3u8(?:[?#]|$)/i.test(u.url)
        if (stream || (await downloadFile(job, u, signal)) === 'stream') await downloadStream(job, u, signal)
        else {
          u.staged = path.join(job.staging, String(u.index), u.name)
          await mkdir(path.dirname(u.staged), { recursive: true })
          await rename(u.part, u.staged)
        }
      }
    })
    ck(signal)
    u.stage = 'validating'
    changed(true)
    try {
      u.info = await probeMedia(u.staged, signal)
    } catch (e) {
      if (signal.aborted) throw e
      throw new Fail('The downloaded file could not be read as media. It may be damaged or protected.')
    }
    if (u.item.kind !== 'image' && u.item.kind !== 'gif' && !u.info.hasVideo && !u.info.hasAudio) throw new Fail('The downloaded file has no picture or sound.')
    const plan = job.opts.convert ? opFor(downloadedKind(u.item.kind), u.staged, job.opts.convert) : null
    if (plan && 'op' in plan) {
      u.op = plan.op
      u.status = 'waiting'
      u.stage = 'converting'
      return
    }
    if (plan) u.note = plan.keep
    u.stage = 'saving'
    changed(true)
    await save(job, u, signal)
    u.status = 'done'
  } catch (e) {
    if (signal.aborted) {
      if (u.status === 'running') u.status = 'paused'
      return
    }
    u.status = 'failed'
    u.error = e instanceof Fail ? e.message : 'The download failed unexpectedly.'
  } finally {
    changed(true)
  }
}

// --- Converting ---------------------------------------------------------------------------------------------------------

function settingsFor(job: XJob, op: ExtractOp): ConvertSettings {
  return {
    ...DEFAULT_CONVERT,
    op,
    maxWidth: null,
    maxHeight: null,
    gifMaxDuration: 60,
    audioFormat: job.opts.audio,
    keepFolders: false,
    destination: job.opts.keepFile ? job.destDir : null
  }
}

async function queueConverts(job: XJob): Promise<void> {
  const byOp = new Map<ExtractOp, Unit[]>()
  for (const u of job.units) if (u.status === 'waiting' && u.op) byOp.set(u.op, [...(byOp.get(u.op) ?? []), u])
  job.stage = 'converting'
  for (const [op, units] of byOp) {
    const lib = job.lib ? { ...job.lib, delivered: undefined, refs: undefined } : null
    if (lib?.temp) {
      // A protected area's outputs must sit directly in its restricted staging, so they get a folder of their own there.
      lib.temp = lib.domain ? await outputStaging(lib.domain) : path.join(job.staging, `conv-${op}`)
      if (lib.domain) job.extraDirs.push(lib.temp)
      await mkdir(lib.temp, { recursive: true })
    }
    const items = units.map((u) => ({
      path: u.staged,
      kind: (u.info?.hasVideo ? (u.item.kind === 'gif' ? 'gif' : 'video') : 'audio') as 'video' | 'gif' | 'audio',
      naturalDuration: u.info?.duration ?? null,
      hasAudio: u.info?.hasAudio,
      size: undefined,
      width: u.info?.width ?? 0,
      height: u.info?.height ?? 0
    }))
    const r = await addConvertJob(items, settingsFor(job, op), lib?.temp ?? job.destDir, null, lib)
    if (r.ok && r.id) job.converts.push(r.id)
    else for (const u of units) ((u.status = 'failed'), (u.error = r.error ?? `${OPS[op].label} could not be started.`))
  }
}

/** Convert jobs this extraction started: when all have ended the staging goes and the extraction ends. */
function checkConverts(): void {
  for (const job of jobs) {
    if (job.status !== 'running' || !job.converts.length || job.driving) continue
    const briefs = job.converts.map((id) => jobBrief(id))
    const open = briefs.some((b) => b && (b.status === 'queued' || b.status === 'running' || b.status === 'paused'))
    if (open) continue
    const bad = briefs.filter((b) => !b || b.status !== 'done' || b.failed > 0)
    for (const u of job.units) if (u.status === 'waiting') u.status = bad.length ? 'failed' : 'done'
    if (bad.length) for (const u of job.units) if (u.status === 'failed' && !u.error) u.error = 'The conversion did not finish. See the Convert job in the list.'
    void finish(job)
  }
}

// --- Job control --------------------------------------------------------------------------------------------------------

async function finish(job: XJob): Promise<void> {
  const failed = job.units.filter((u) => u.status === 'failed').length
  job.status = failed ? 'failed' : 'done'
  job.stage = 'saving'
  job.error = failed ? `${failed.toLocaleString()} of ${job.units.length.toLocaleString()} items did not finish.` : undefined
  job.finishedAt = Date.now()
  job.converts = failed ? job.converts : []
  // The plaintext originals and the staging folder go as soon as nothing needs them.
  if (!failed) {
    await dropStaging(job)
    forgetSource(job.lib?.sourceKey)
  }
  changed(true)
}

function drive(job: XJob): void {
  job.status = 'running'
  job.startedAt ??= Date.now()
  job.abort = new AbortController()
  const signal = job.abort.signal
  const todo = job.units.filter((u) => u.status === 'pending' || u.status === 'paused')
  job.stage = 'downloading'
  changed(true)
  const run = (async (): Promise<void> => {
    await Promise.all(todo.map((u) => runUnit(job, u, signal)))
    if (signal.aborted || job.status !== 'running') return
    if (job.units.some((u) => u.status === 'waiting')) {
      if (!job.converts.length) await queueConverts(job)
      job.driving = null
      checkConverts()
      return
    }
    await finish(job)
  })().catch(() => {
    if (job.status === 'running') {
      job.status = 'failed'
      job.error = 'The extraction stopped unexpectedly.'
    }
  })
  job.driving = run.finally(() => {
    job.driving = null
    if (job.status === 'cancelled') void dropStaging(job)
    changed(true)
  })
}

/** Removes everything a job staged (the plaintext originals, partial downloads, Convert outputs). */
async function dropStaging(job: XJob): Promise<void> {
  for (const d of [job.staging, ...job.extraDirs]) await rm(d, { recursive: true, force: true }).catch(() => {})
}

const find = (id: string): XJob | undefined => jobs.find((j) => j.id === id)
const live = (j: XJob): boolean => j.status === 'running' || j.status === 'queued'

function stop(job: XJob, status: 'paused' | 'cancelled' | 'failed', why?: string): void {
  job.status = status
  if (why) job.error = why
  job.abort.abort()
  for (const u of job.units) if (u.status === 'running') u.status = 'paused'
}

function pause(id: string): boolean {
  const j = find(id)
  if (!j) return false
  if (live(j) && !j.converts.length) {
    stop(j, 'paused')
    changed(true)
  }
  return true
}

function resume(id: string): boolean {
  const j = find(id)
  if (!j) return false
  if (j.status !== 'paused') return true
  if (j.lib?.domain && !keyring.isUnlocked(j.lib.domain, 'area')) {
    j.error = 'The Library folder is locked. Unlock it, then resume.'
    changed(true)
    return true
  }
  if (!extractionSession()) {
    j.error = 'The Browser is locked. Unlock it, then resume.'
    changed(true)
    return true
  }
  j.error = undefined
  j.lockPaused = undefined
  delete j.archivedAt
  const go = (): void => {
    // A lock removed a protected area's staging: it is made again restricted, not just as a folder.
    const ready = j.lib?.domain && j.lib.temp === j.staging ? prepareOutputs(j.lib) : mkdir(j.staging, { recursive: true })
    if (j.status === 'paused')
      void ready.then(
        () => drive(j),
        () => {
          j.status = 'failed'
          j.error = 'The protected staging folder could not be made again. Start the download again.'
          changed(true)
        }
      )
  }
  if (j.driving) void j.driving.then(go)
  else go()
  changed(true)
  return true
}

function cancel(id: string): boolean {
  const j = find(id)
  if (!j) return false
  if (j.status === 'done' || j.status === 'cancelled' || j.status === 'failed') return true
  stop(j, 'cancelled')
  forgetSource(j.lib?.sourceKey)
  j.finishedAt = Date.now()
  for (const c of j.converts) void cancelJob(c)
  if (!j.driving) void dropStaging(j)
  changed(true)
  return true
}

function retry(id: string): boolean {
  const j = find(id)
  if (!j) return false
  if (j.status !== 'failed') return true
  for (const u of j.units) {
    if (u.status === 'failed') {
      u.status = 'pending'
      u.error = undefined
    }
  }
  if (!j.units.some((u) => u.status === 'pending')) return true
  j.error = undefined
  delete j.archivedAt
  void mkdir(j.staging, { recursive: true }).then(() => drive(j))
  return true
}

function remove(ids: string[]): number {
  let n = 0
  for (const id of ids) {
    const j = find(id)
    if (!j || live(j) || j.status === 'paused') continue
    jobs.splice(jobs.indexOf(j), 1)
    forgetSource(j.lib?.sourceKey)
    void dropStaging(j)
    n++
  }
  if (n) changed(true)
  return n
}

function archive(ids: string[], on: boolean): number {
  let n = 0
  for (const id of ids) {
    const j = find(id)
    if (!j || live(j) || j.status === 'paused') continue
    if (on && !j.archivedAt) ((j.archivedAt = Date.now()), n++)
    else if (!on && j.archivedAt) (delete j.archivedAt, n++)
  }
  if (n) changed(true)
  return n
}

// --- Locks --------------------------------------------------------------------------------------------------------------

/** The Browser locked: downloads stop at once (their requests are aborted) and carry on when it unlocks. */
function browserEvent(e: 'locked' | 'forgot' | 'unlocked'): void {
  if (e === 'unlocked') {
    for (const j of jobs) if (j.status === 'paused' && j.lockPaused === 'browser') resume(j.id)
    return
  }
  for (const j of jobs) {
    if (j.converts.length || (!live(j) && !(j.status === 'paused' && j.units.some((u) => u.status === 'paused')))) continue
    if (e === 'locked') {
      if (j.status === 'paused' && j.lockPaused) continue
      stop(j, 'paused', 'Paused because the Browser was locked. It carries on when you unlock it.')
      j.lockPaused = 'browser'
    } else {
      // The app locked: addresses (which may carry signed tokens) are forgotten, so the items must be started again.
      stop(j, 'failed', 'Stopped because the app was locked. Start the download again from the Browser.')
      j.finishedAt = Date.now()
      for (const u of j.units) {
        u.url = ''
        u.segments = null
        if (u.status !== 'done') ((u.status = 'failed'), (u.error = 'Stopped because the app was locked.'))
      }
      for (const c of j.converts) void cancelJob(c)
      forgetSource(j.lib?.sourceKey)
      void dropStaging(j)
    }
  }
  changed(true)
}

function lockDomains(domains: Set<string>): void {
  for (const j of jobs) {
    if (j.converts.length || !j.lib?.domain || !domains.has(j.lib.domain) || !(live(j) || j.status === 'paused')) continue
    if (live(j)) stop(j, 'paused')
    j.lockPaused = 'library'
    j.error = 'Paused because the Library folder it saves into was locked. Unlock it, then resume; unfinished files start again.'
    // Staging of that folder is cleared by the lock: partial downloads start over.
    for (const u of j.units) if (u.status !== 'done') ((u.bytes = 0), (u.segDone = 0), (u.staged = ''))
  }
  changed(true)
}

// --- Summaries ----------------------------------------------------------------------------------------------------------

const STAGE_TEXT: Record<ExtractStage, string> = { waiting: 'Waiting', downloading: 'Downloading', converting: 'Converting', validating: 'Validating', saving: 'Saving' }

function summarize(j: XJob): JobSummary {
  const done = j.units.filter((u) => u.status === 'done').length
  const bytes = j.units.reduce((n, u) => n + u.bytes, 0)
  const totals = j.units.map(unitTotal)
  const totalBytes = totals.every((t) => t != null) ? totals.reduce<number>((n, t) => n + (t ?? 0), 0) : null
  const conv = j.converts.map((id) => jobBrief(id)).filter((b): b is NonNullable<typeof b> => !!b)
  const items: ExtractProgress['items'] = j.units.map((u) => ({
    name: u.name || safeBase(u.item.title || redact(u.item.url)),
    status: (u.status === 'waiting' ? 'running' : u.status === 'paused' ? 'paused' : u.status) as UnitStatus | 'paused',
    stage: STAGE_TEXT[u.stage],
    bytes: u.bytes,
    totalBytes: unitTotal(u),
    note: u.note,
    error: u.error
  }))
  return {
    id: j.id,
    type: 'extract',
    title: j.title,
    status: j.status === 'queued' ? 'queued' : j.status,
    createdAt: j.createdAt,
    startedAt: j.startedAt,
    finishedAt: j.finishedAt,
    error: j.error,
    total: j.units.length,
    done,
    failed: j.units.filter((u) => u.status === 'failed').length,
    skipped: 0,
    running: j.units.filter((u) => u.status === 'running').length,
    eta: null,
    outputs: j.units.flatMap((u) => u.outputs),
    lockPaused: !!j.lockPaused,
    archivedAt: j.archivedAt,
    stages: conv.length ? `Converting: ${conv.reduce((n, b) => n + b.done, 0).toLocaleString()} of ${conv.reduce((n, b) => n + b.total, 0).toLocaleString()} files` : undefined,
    extract: { stage: j.stage, bytes, totalBytes, convert: !!j.opts.convert, destination: j.destination, items }
  }
}

// --- Starting -----------------------------------------------------------------------------------------------------------

function destinationText(opts: ExtractOptions, encrypted: boolean): string {
  const parts: string[] = []
  if (opts.keepFile) parts.push('a normal, unencrypted file in the Downloads folder')
  if (opts.library) parts.push(encrypted ? 'the Library (encrypted)' : 'the Library (not encrypted)')
  return parts.join(' and ')
}

async function startExtraction(sel: MediaSelection): Promise<{ ok: boolean; error?: string }> {
  if (!hooks) return { ok: false, error: 'Extraction is not available.' }
  if (!extractionSession()) return { ok: false, error: 'The Browser is locked.' }
  if (sel.items.length > MAX_ITEMS_PER_JOB) return { ok: false, error: `Pick at most ${MAX_ITEMS_PER_JOB} items at a time.` }
  const opts = parseOptions(sel.options, sel.mode)
  const items = sel.items.filter((m) => /^https?:/i.test(m.url) && (m.kind === 'video' || m.kind === 'audio' || m.kind === 'image' || m.kind === 'gif' || m.kind === 'stream'))
  if (!items.length) return { ok: false, error: 'None of the picked items can be fetched by address.' }
  let out
  try {
    out = await libraryOutput(opts.library, false)
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
  if (!opts.keepFile && !opts.library) return { ok: false, error: 'Choose where the files go.' }
  const id = `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  const destDir = await hooks.downloadsDir()
  let staging: string
  if (out.library?.domain && opts.keepFile) staging = await privateJobDir()
  else if (out.library?.temp) staging = out.library.temp
  else staging = path.join(workRoot(), 'extract', id)
  await mkdir(staging, { recursive: true })
  const units: Unit[] = items.map((m, index) => ({
    item: m,
    url: m.url,
    status: 'pending',
    stage: 'waiting',
    index,
    part: path.join(staging, `${index}.part`),
    staged: '',
    name: '',
    bytes: 0,
    total: null,
    validator: '',
    ranges: false,
    segments: null,
    segDone: 0,
    info: null,
    op: null,
    outputs: []
  }))
  const host = (() => {
    try {
      return new URL(sel.pageUrl).hostname
    } catch {
      return 'page'
    }
  })()
  const job: XJob = {
    id,
    title: `${opts.convert ? 'Extract & Convert' : 'Download'} · ${items.length.toLocaleString()} ${items.length === 1 ? 'item' : 'items'} from ${host}`,
    status: 'queued',
    createdAt: Date.now(),
    page: sel.pageUrl,
    pageTitle: sel.pageTitle,
    opts,
    units,
    staging,
    extraDirs: [],
    destDir,
    lib: out.library ? { ...out.library, sourceKey: rememberSource(sourceFromPage(sel.pageUrl, sel.pageTitle)) } : null,
    destination: destinationText(opts, !!out.library?.domain),
    converts: [],
    stage: 'waiting',
    abort: new AbortController(),
    driving: null
  }
  jobs.push(job)
  drive(job)
  return { ok: true }
}

export function initExtract(h: ExtractHooks): void {
  hooks = h
  registerExternalJobs({
    list: () => jobs.map(summarize),
    pause,
    resume,
    cancel,
    retry,
    remove,
    archive,
    finishedIds: () => jobs.filter((j) => (j.status === 'done' || j.status === 'failed' || j.status === 'cancelled') && !j.archivedAt).map((j) => j.id),
    lockDomains,
    lockPaused: () => jobs.filter((j) => j.status === 'paused' && j.lockPaused).length
  })
  watchJobs(checkConverts)
  onBrowserLock(browserEvent)
  setRequestGuard((url) => checkTarget(url).then(() => true, () => false))
  setMediaHandler(startExtraction)
}
