/**
 * Extraction (D7): downloads what the user picked in "Media on this page" through the Browser's own session, from the
 * main process only. Cookies stay in that session (`session.fetch` sends them; nothing reads, copies or logs them), no
 * address or header reaches FFmpeg, and the renderer only ever sees names, byte counts and stages. Extract jobs live in
 * memory (an address may hold a signed token, so none is written to disk) and are listed with the other jobs through
 * `registerExternalJobs`; they never wait for or block the export queue. Design: docs/spec/2026-11-02-d7-extraction-design.md.
 */
import { createDecipheriv } from 'node:crypto'
import { existsSync } from 'node:fs'
import { copyFile, mkdir, open, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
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
  type ExtractOp,
  type ExtractOptions,
  type ExtractStage,
  type HlsKey,
  type HlsSegment
} from '../shared/extract'
import { describeFailure, parseCompat, retryDelay, retryable, rulesFor, sniffMedia, statusCode, typeDecision, type Compat, type CompatRules, type FailureCode } from '../shared/extractCompat'
import type { ExtractProgress, JobSummary, LibraryOutput, UnitStatus } from '../shared/jobs'
import type { MediaSelection } from '../shared/pageMedia'
import { extractCompatMode, extractionSession, onBrowserLock, setConnectGuard, setMediaHandler, setRequestGuard } from './browser'
import { runFfmpeg, probeMedia, type ProbeInfo } from './ffmpeg'
import { addConvertJob, cancelJob, jobBrief, jobsLoaded, notifyJobs, pauseJob, referencedPaths, registerExternalJobs, resumeJob, watchJobs } from './jobs'
import { keyring } from './keyring'
import { outputStaging, privateJobDir } from './library/access'
import { persistableSource, sourceFromPage } from '../shared/library'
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
  /** What was tried, in short phrases with no address (shown with a failure). */
  tried: string[]
  /** Enhanced Compatibility could plausibly help with this failure (only while Standard is on). */
  enhancedMayHelp?: boolean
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
  /** The mode chosen in the Browser settings when the extraction started; it applies to the whole job. */
  compat: Compat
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

/** A failure with a code (`describeFailure` words it); `detail` replaces the standard text when the case has facts to add. */
class Fail extends Error {
  code: FailureCode
  status?: number
  detail?: string
  constructor(code: FailureCode, detail?: string, status?: number) {
    super(code)
    this.code = code
    this.detail = detail
    this.status = status
  }
}

const rulesOf = (job: XJob): CompatRules => rulesFor(job.compat)
const note = (u: Unit | undefined, text: string): void => {
  if (u && u.tried.length < 12 && u.tried[u.tried.length - 1] !== text) u.tried.push(text)
}
/** Connections that ended at a local address (a name that changed its answer after it was checked). */
let rebinds = 0
/** Each response with the count when its request started: a later change means a private peer answered (events arrive just after the head, so reads check again). */
const marks = new WeakMap<Response, number>()
const rebound = (res: Response): boolean => rebinds !== (marks.get(res) ?? rebinds)

const jobs: XJob[] = []
const STAGING_MARK = '.mm-extract-staging'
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

/** Resolves a name with the Browser session's own resolver (the one the connection will use), else the system's. */
async function resolveAll(host: string): Promise<string[]> {
  try {
    const r = await extractionSession()?.resolveHost(host)
    if (r?.endpoints?.length) return r.endpoints.map((e) => e.address)
  } catch {
    // fall through to the system resolver
  }
  return (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address)
}

async function checkTarget(url: string): Promise<URL> {
  if (allowPrivate()) {
    const u = new URL(url)
    if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Fail('bad-address', 'Only web addresses can be downloaded.')
    return u
  }
  const f = fetchable(url)
  if (!f.ok) throw new Fail(f.error.includes('local network') ? 'local-address' : 'bad-address', f.error)
  // A name that resolves to this computer or the local network is refused too (the page cannot aim the app at a router or a printer).
  if (!/^[\d.:[\]]+$/.test(f.url.hostname)) {
    const addrs = await resolveAll(f.url.hostname)
    if (addrs.some((a) => isPrivateAddress(a))) throw new Fail('local-address')
  }
  return f.url
}

/**
 * Called by the Browser session for every connection a page-less request (an extraction request or one of its redirects)
 * made, with the address the connection really went to. A name can answer differently between the check and the connect
 * (DNS rebinding): if the real peer is private the request fails at the next read and nothing is kept. (Electron delivers this
 * event just after the response head, so the one GET itself cannot be prevented, only its use; pinning is not available.)
 */
function connected(_url: string, ip: string): void {
  if (!allowPrivate() && isPrivateAddress(ip)) rebinds++
}

const sleep = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (clearTimeout(t), reject(new DOMException('stopped', 'AbortError'))), { once: true })
  })

/** One attempt through the Browser session; redirects are followed by the network stack and each hop passes the session's request guard. */
async function requestOnce(job: XJob, url: string, headers: Record<string, string>, signal: AbortSignal): Promise<Response> {
  const ses = extractionSession()
  if (!ses) throw new Fail('locked')
  await checkTarget(url)
  const h = { ...headers }
  const ref = refererFor(job.page, url)
  if (ref) h['Referer'] = ref
  const ctl = new AbortController()
  const onAbort = (): void => ctl.abort()
  signal.addEventListener('abort', onAbort, { once: true })
  let timedOut = false
  const timer = setTimeout(() => ((timedOut = true), ctl.abort()), rulesOf(job).headerMs)
  const before = rebinds
  try {
    const res = await ses.fetch(url, { headers: h, credentials: 'include', signal: ctl.signal })
    ck(signal)
    marks.set(res, before)
    if (rebound(res)) {
      await res.body?.cancel().catch(() => {})
      throw new Fail('local-address')
    }
    if (res.status >= 400) {
      await res.body?.cancel().catch(() => {})
      throw new Fail(statusCode(res.status), undefined, res.status)
    }
    return res
  } catch (e) {
    if (signal.aborted) throw e
    if (e instanceof Fail) throw e
    throw new Fail(timedOut ? 'timeout' : 'unreachable')
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', onAbort)
  }
}

/** A request with the mode's patience: Enhanced Compatibility retries failures that may be temporary. */
async function request(job: XJob, url: string, headers: Record<string, string>, signal: AbortSignal, u?: Unit): Promise<Response> {
  const rules = rulesOf(job)
  for (let attempt = 0; ; attempt++) {
    try {
      return await requestOnce(job, url, headers, signal)
    } catch (e) {
      if (signal.aborted || !(e instanceof Fail) || !retryable(e.code) || attempt >= rules.retries) throw e
      note(u, `Request failed (${describeFailure(e.code, job.compat).text.replace(/\.$/, '').toLowerCase()}); trying again (${attempt + 1} of ${rules.retries})`)
      await sleep(retryDelay(attempt + 1), signal)
    }
  }
}

/** One read that gives up when nothing arrives for `ms`. */
function readChunk(reader: ReadableStreamDefaultReader<Uint8Array>, ms: number, res: Response): Promise<ReadableStreamReadResult<Uint8Array>> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      void reader.cancel().catch(() => {})
      reject(new Fail('timeout'))
    }, ms)
    reader.read().then(
      (r) => {
        clearTimeout(t)
        if (rebound(res)) {
          void reader.cancel().catch(() => {})
          reject(new Fail('local-address'))
        } else resolve(r)
      },
      (e) => (clearTimeout(t), reject(e))
    )
  })
}

async function readCapped(res: Response, max: number, signal: AbortSignal, stallMs: number): Promise<Buffer> {
  const parts: Buffer[] = []
  let n = 0
  const reader = res.body?.getReader()
  if (!reader) return Buffer.alloc(0)
  for (;;) {
    const { done, value } = await readChunk(reader, stallMs, res)
    ck(signal)
    if (done) break
    n += value.length
    if (n > max) {
      await reader.cancel().catch(() => {})
      throw new Fail('too-big', 'The website sent more data than expected, so it was stopped.')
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
  const rules = rulesOf(job)
  let offset = existsSync(u.part) ? (await stat(u.part)).size : 0
  if (offset !== u.bytes || !u.ranges || !u.validator) offset = 0
  const headers: Record<string, string> = { Accept: '*/*' }
  if (offset > 0) {
    headers['Range'] = `bytes=${offset}-`
    headers['If-Range'] = u.validator
    note(u, 'Asked the website to continue where the download stopped')
  } else note(u, 'Requested the file with the Browser sign-in cookies')
  const res = await request(job, u.url, headers, signal, u)
  const ct = res.headers.get('content-type') ?? ''
  const mime = ct.split(';')[0]!.trim().toLowerCase()
  if (/mpegurl/i.test(ct)) {
    await res.body?.cancel().catch(() => {})
    note(u, 'The address is a stream playlist (HLS); reading it as a stream')
    return 'stream'
  }
  if (/dash\+xml/i.test(ct)) {
    await res.body?.cancel().catch(() => {})
    throw new Fail('dash')
  }
  const decision = typeDecision(mime, rules)
  note(u, `Content type: ${mime.slice(0, 80) || 'none'}${decision === 'sniff' ? ' (unusual; checking the first bytes)' : ''}`)
  if (decision === 'refuse') {
    await res.body?.cancel().catch(() => {})
    throw new Fail(/html|xml|json/.test(mime) ? 'html' : 'type')
  }
  if (offset > 0 && !resumeStartOk(res.status, res.headers.get('content-range'), offset)) {
    offset = 0
    note(u, 'The website cannot continue a partial download, so it starts again')
  }
  const len = Number(res.headers.get('content-length'))
  u.total = Number.isFinite(len) && len > 0 ? len + offset : null
  if (u.total && u.total > MAX_FILE_BYTES) throw new Fail('too-big')
  u.ranges = /bytes/i.test(res.headers.get('accept-ranges') ?? '') || res.status === 206
  u.validator = res.headers.get('etag') ?? res.headers.get('last-modified') ?? ''
  if (u.total) {
    const space = await checkSpace([{ dir: job.staging, bytes: u.total - offset }])
    if (space) throw new Fail('space', space)
  }
  if (!u.name) u.name = fileNameFor({ url: u.url, title: u.item.title, mime: ct, disposition: res.headers.get('content-disposition') ?? undefined, kind: u.item.kind })
  const fh = await open(u.part, offset > 0 ? 'a' : 'w')
  try {
    if (offset === 0) u.bytes = 0
    const reader = res.body?.getReader()
    if (!reader) throw new Fail('unreachable')
    let first = offset === 0
    for (;;) {
      const { done, value } = await readChunk(reader, rules.stallMs, res)
      ck(signal)
      if (done) break
      if (first) {
        first = false
        if (looksLikeHtml(value)) {
          await reader.cancel().catch(() => {})
          throw new Fail('html')
        }
        if (decision === 'sniff') {
          const kind = sniffMedia(value)
          if (!kind) {
            await reader.cancel().catch(() => {})
            throw new Fail('type')
          }
          note(u, `Recognised as ${kind} by its content`)
        }
      }
      if (u.bytes + value.length > MAX_FILE_BYTES) throw new Fail('too-big')
      await fh.write(value)
      u.bytes += value.length
      changed()
    }
    if (u.total && u.bytes < u.total) throw new Fail('truncated')
  } finally {
    await fh.close()
  }
  return 'ok'
}

// --- Streams (HLS) ------------------------------------------------------------------------------------------------------

async function loadPlaylist(job: XJob, u: Unit, signal: AbortSignal): Promise<HlsSegment[]> {
  const rules = rulesOf(job)
  let url = u.url
  for (let depth = 0; depth < rules.hlsDepth; depth++) {
    note(u, depth === 0 ? 'Read the stream playlist (HLS)' : `Followed the playlist to a nested level (${depth})`)
    const res = await request(job, url, { Accept: '*/*' }, signal, u)
    const text = (await readCapped(res, MAX_PLAYLIST_BYTES, signal, rules.stallMs)).toString('utf8')
    const p = parseHls(text, url, rules)
    if (p.type === 'refused') throw new Fail(p.code)
    if (p.type === 'media') {
      note(u, `Found ${p.segments.length.toLocaleString()} parts${p.segments.some((s) => s.range) ? ' (byte ranges)' : ''}`)
      return p.segments
    }
    const next = pickVariant(p.variants)
    if (!next) throw new Fail('hls-empty')
    note(u, `Picked the best of ${p.variants.length.toLocaleString()} versions`)
    url = next
  }
  throw new Fail('hls-nested')
}

const rangeHeader = (r?: { start: number; end: number }): Record<string, string> => (r ? { Range: `bytes=${r.start}-${r.end}` } : {})

/** A part asked for by byte range must come back as a partial answer; a whole-file answer would be the wrong bytes. */
function checkRange(res: Response, r?: { start: number; end: number }): void {
  if (r && res.status !== 206) throw new Fail('range')
}

async function downloadStream(job: XJob, u: Unit, signal: AbortSignal): Promise<void> {
  const rules = rulesOf(job)
  if (!u.segments) u.segments = await loadPlaylist(job, u, signal)
  const segs = u.segments
  const fmp4 = !!segs[0]?.map
  if (!u.name) u.name = fileNameFor({ url: u.url, title: job.pageTitle || u.item.title, mime: 'video/mp4', kind: 'video' }).replace(/\.[^.]+$/, '.mp4')
  if (u.segDone > 0 && (!existsSync(u.part) || (await stat(u.part)).size !== u.bytes)) {
    u.segDone = 0
    u.bytes = 0
  }
  const space = await checkSpace([{ dir: job.staging, bytes: 2 * 1024 ** 3 }])
  if (space) throw new Fail('space', space)
  const keys = new Map<string, Buffer>()
  const fh = await open(u.part, u.segDone > 0 ? 'a' : 'w')
  try {
    if (u.segDone === 0 && segs[0]?.map) {
      const init = await request(job, segs[0].map, rangeHeader(segs[0].mapRange), signal, u)
      checkRange(init, segs[0].mapRange)
      const b = await readCapped(init, 64 * 1024 * 1024, signal, rules.stallMs)
      await fh.write(b)
      u.bytes += b.length
    }
    for (let i = u.segDone; i < segs.length; i++) {
      const s = segs[i]!
      const res = await request(job, s.url, rangeHeader(s.range), signal, u)
      checkRange(res, s.range)
      let data = await readCapped(res, 512 * 1024 * 1024, signal, rules.stallMs)
      if (i === 0 && looksLikeHtml(data)) throw new Fail('html')
      if (s.key) data = await decrypt(job, s.key, s.seq, data, keys, signal, u)
      if (u.bytes + data.length > MAX_FILE_BYTES) throw new Fail('too-big')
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
  note(u, 'Joined the parts and repackaged them as MP4 without re-encoding')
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
      throw new Fail('join')
    }
  }
  await rm(u.part, { force: true })
  u.staged = out
}

async function decrypt(job: XJob, key: HlsKey, seq: number, data: Buffer, keys: Map<string, Buffer>, signal: AbortSignal, u: Unit): Promise<Buffer> {
  let k = keys.get(key.uri)
  if (!k) {
    note(u, 'Fetched the plain AES-128 key the stream itself uses')
    const res = await request(job, key.uri, {}, signal, u)
    k = await readCapped(res, 64, signal, rulesOf(job).stallMs)
    if (k.length !== 16) throw new Fail('drm')
    keys.set(key.uri, k)
  }
  try {
    const d = createDecipheriv('aes-128-cbc', k, segmentIv(key, seq))
    return Buffer.concat([d.update(data), d.final()])
  } catch {
    throw new Fail('decrypt')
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
    // Across drives: copied under a `.part` name and renamed when whole, so a kill never leaves a half file under the real name.
    await copyFile(from, `${to}.part`)
    await rename(`${to}.part`, to)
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
    if (job.lib.domain && !keyring.isUnlocked(job.lib.domain, 'area')) throw new Fail('library-locked')
    const r = await deliverOutputs([file], { ...job.lib, delivered: undefined, refs: undefined }, 'download', signal)
    ck(signal)
    if (r.failed) throw new Fail('library-add', `Saved, but it could not be added to the Library${r.error ? ` (${r.error})` : ''}.`)
  }
}

// --- One item -----------------------------------------------------------------------------------------------------------

async function runUnit(job: XJob, u: Unit, signal: AbortSignal): Promise<void> {
  u.status = 'running'
  u.stage = 'downloading'
  u.error = undefined
  try {
    await slot(signal, async () => {
      if (!u.url) throw new Fail('no-address')
      if (!u.staged) {
        if (/\.mpd(?:[?#]|$)/i.test(u.url)) throw new Fail('dash')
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
      throw new Fail('not-media')
    }
    if (u.item.kind !== 'image' && u.item.kind !== 'gif' && !u.info.hasVideo && !u.info.hasAudio) throw new Fail('no-picture')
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
    const code: FailureCode = e instanceof Fail ? e.code : 'unknown'
    const d = describeFailure(code, job.compat, e instanceof Fail ? e.status : undefined)
    u.error = e instanceof Fail && e.detail ? `${e.detail} ${d.hint}${d.enhancedMayHelp ? ' You can also try Enhanced Compatibility in the Browser settings (Media extraction).' : ''}` : d.message
    u.enhancedMayHelp = d.enhancedMayHelp
    note(u, `Stopped: ${d.text.replace(/\.$/, '')}`)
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
  // The plaintext originals and the staging folder go as soon as nothing needs them, failed or not
  // (a retry starts the failed items again from the beginning).
  await dropStaging(job)
  for (const u of job.units) if (u.status === 'failed') resetUnit(u)
  if (!failed) forgetSource(job.lib?.sourceKey)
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

/** A failed item starts over on retry: nothing of its staging is kept. */
function resetUnit(u: Unit): void {
  u.staged = ''
  u.bytes = 0
  u.total = null
  u.segDone = 0
  u.segments = null
  u.validator = ''
  u.ranges = false
  u.info = null
  u.op = null
  u.stage = 'waiting'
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
  } else if (j.status === 'running' && j.converts.length && !j.driving) {
    // Converting: the Convert jobs it started are paused (each finishes the file it is on first) and the entry waits with them.
    j.status = 'paused'
    for (const c of j.converts) pauseJob(c)
    changed(true)
  }
  return true
}

/** The job's staging folder exists again: for a protected area's staging it is made restricted, not just a folder. */
async function stagingReady(j: XJob): Promise<void> {
  if (j.lib?.domain && j.lib.temp === j.staging) await prepareOutputs(j.lib)
  else await mkdir(j.staging, { recursive: true })
  // The mark is written again (dropping the staging removed it) so a kill during the retry is still swept.
  await writeFile(path.join(j.staging, STAGING_MARK), 'Montage Maker extraction staging.\r\n').catch(() => {})
}

function resume(id: string): boolean {
  const j = find(id)
  if (!j) return false
  if (j.status !== 'paused') return true
  if (j.converts.length && !j.driving) {
    // Paused while converting: the Convert jobs carry on.
    j.status = 'running'
    j.error = undefined
    for (const c of j.converts) void resumeJob(c)
    changed(true)
    return true
  }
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
    const ready = stagingReady(j)
    if (j.status === 'paused') {
      j.status = 'queued'
      void ready.then(
        () => j.status === 'queued' && drive(j),
        () => {
          j.status = 'failed'
          j.error = 'The protected staging folder could not be made again. Start the download again.'
          changed(true)
        }
      )
    }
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
  // Earlier Convert jobs are over (a failed extraction waits for none); the retried items get new ones.
  j.converts = []
  j.status = 'queued'
  void stagingReady(j).then(
    () => j.status === 'queued' && drive(j),
    () => {
      j.error = 'The staging folder could not be made again. Start the download again from the Browser.'
      changed(true)
    }
  )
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
    error: u.error,
    tried: u.status === 'failed' ? [...u.tried] : undefined,
    enhancedMayHelp: u.status === 'failed' ? u.enhancedMayHelp : undefined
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
    extract: { stage: j.stage, bytes, totalBytes, convert: !!j.opts.convert, destination: j.destination, compat: j.compat, items }
  }
}

// --- Starting -----------------------------------------------------------------------------------------------------------

function destinationText(opts: ExtractOptions, encrypted: boolean): string {
  const parts: string[] = []
  if (opts.keepFile) parts.push('a normal, unencrypted file in the Downloads folder')
  if (opts.library) parts.push(encrypted ? 'the Library (encrypted)' : 'the Library (not encrypted)')
  return parts.join(' and ')
}

/** The destination with its provenance: in memory under an opaque key, and saved with the job too when that is safe (unencrypted destination). */
function withSource(lib: LibraryOutput, src: ReturnType<typeof sourceFromPage>): LibraryOutput {
  if (!src) return lib
  return { ...lib, sourceKey: rememberSource(src), ...(persistableSource(lib.domain) ? { source: src } : {}) }
}

/** Extractions being set up (staging made, job not listed yet): the sweep leaves everything alone meanwhile. */
let starting = 0

async function startExtraction(sel: MediaSelection): Promise<{ ok: boolean; error?: string }> {
  starting++
  try {
    return await startExtractionNow(sel)
  } finally {
    starting--
  }
}

async function startExtractionNow(sel: MediaSelection): Promise<{ ok: boolean; error?: string }> {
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
  // Marks a folder that belongs to an extraction, so a start-up sweep can tell it from other jobs' folders.
  await writeFile(path.join(staging, STAGING_MARK), 'Montage Maker extraction staging. Removed when the app starts if no job needs it.\r\n').catch(() => {})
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
    outputs: [],
    tried: []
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
    compat: extractCompatMode(),
    units,
    staging,
    extraDirs: [],
    destDir,
    lib: out.library ? withSource(out.library, sourceFromPage(sel.pageUrl, sel.pageTitle)) : null,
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
  setConnectGuard(connected)
  // Once the saved jobs are loaded, staging that no job needs (a crash or kill during a download) is removed.
  let lastSweep = 0
  watchJobs(() => {
    // At the first chance after the saved jobs load, then now and then (a restored Convert job that ended no longer needs its original).
    if (!jobsLoaded() || Date.now() - lastSweep < 30_000) return
    lastSweep = Date.now()
    void sweepStaging()
  })
  setMediaHandler(startExtraction)
}

// --- Start-up sweep -----------------------------------------------------------------------------------------------------

/**
 * Extraction jobs live in memory only, so after a crash or kill nothing owns their staging: partial downloads, joined
 * parts and plaintext originals. Every folder under `<work>/extract` (only extraction uses it) and the folders with the extraction
 * mark under `<work>/library-out` (which other jobs use too) are removed unless a saved Convert job still reads from or writes into them. (Encrypted areas' staging, and the restricted job
 * folders, are removed wholesale at start by `cleanStaleStaging`.)
 */
export async function sweepStaging(roots: { dir: string; marked: boolean }[] = [{ dir: path.join(workRoot(), 'extract'), marked: false }, { dir: path.join(workRoot(), 'library-out'), marked: true }]): Promise<string[]> {
  if (starting) return []
  const used = [...referencedPaths(), ...jobs.flatMap((j) => [j.staging, ...j.extraDirs])].map((p) => path.resolve(p).toLowerCase())
  const removed: string[] = []
  for (const { dir: root, marked } of roots) {
    const entries = await readdir(root, { withFileTypes: true }).catch(() => [])
    for (const e of entries) {
      if (!e.isDirectory()) continue
      const dir = path.join(root, e.name)
      if (marked && !existsSync(path.join(dir, STAGING_MARK))) continue
      const d = path.resolve(dir).toLowerCase() + path.sep
      if (used.some((p) => p.startsWith(d) || (p + path.sep).startsWith(d))) continue
      // A start that began during the awaits above owns its folder before it is listed: look again right before removing.
      if (starting || jobs.some((j) => path.resolve(j.staging).toLowerCase() + path.sep === d || path.resolve(j.staging).toLowerCase() === d.slice(0, -1))) continue
      await rm(dir, { recursive: true, force: true }).catch(() => {})
      removed.push(dir)
    }
  }
  return removed
}
