import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, rm, stat, statfs } from 'node:fs/promises'
import { mediaStat } from './protectedPaths'
import { privateJobDir } from './library/access'
import { readsProtectedContent } from './privateRender'
import path from 'node:path'
import { benchmarkMedia, benchmarkProject } from './benchProject'
import { getHardware } from './hardware'
import { CPU_COUNT, mapLimit } from './limits'
import type { ColorInfo } from './hdr'
import { metaCodecs, metaColors } from './metaCache'
import { budgetFor, currentBudget } from './performance'
import { describeBatch, formatEncoderNow, sampleBatch, type BatchStats } from './render'
import {
  estimateNotes,
  mergeDriveRole,
  peakAndExtra,
  projectInputPaths,
  snapshotBatchLabel,
  sumBatchRanges
} from './estimateComplexityHelpers'
import { isEncrypted, isLocked } from './security'
import { readAppJson, renderCacheDir, writeAppJson } from './storage'
import { testFree, workRoot } from './work'
import {
  audioBps,
  BASIS_LABELS,
  CRITICAL_FREE,
  batchSpace,
  batchTime,
  dominantBasis,
  ESTIMATE_PIPELINE,
  ESTIMATE_RATES,
  exportStrategy,
  factorFor,
  fileSize,
  fixedSeconds,
  overallStatus,
  priorStages,
  partKeyframeFactor,
  priorVideoBytes,
  SEG_KINDS,
  segBytesKey,
  segmentBytesPerMpf,
  sizeKey,
  volumeNeeds,
  type BatchEstimate,
  type BatchWorkload,
  type Environment,
  type ExportEstimate,
  type MachineInfo,
  type PerfRecord,
  type Range,
  type Role,
  type SpaceItem,
  type Volume,
  versionRows
} from '../shared/estimate'
import { parseResolution } from '../shared/montage/layouts'
import { audioSummary } from '../shared/audioQuality'
import { exportAudio, exportRange, formatEncoderLabel, formatOf, hdrOf, panelProject, qualityDetail, type ExportRequest, type PanelFile } from '../shared/exportFormats'
import type { RenderPart, RenderVersion } from '../shared/jobs'
import { cleanJ2k, j2kSizeRatio, scaleJ2kSize } from '../shared/jpeg2000'
import { hardwareKey, type BenchmarkResult, type Budget, type OutputQuality } from '../shared/perf'
import type { Project } from '../shared/types'

// ---------- environment: what measurements must match ----------

const short = (s: string): string => createHash('sha1').update(s).digest('hex').slice(0, 12)

/** Hashes only: the history never holds hardware names, file names or project text. */
export function environment(): Environment {
  const hw = getHardware()
  return {
    cpu: short(`${hw.cpuModel}|${hw.logicalCores}`),
    gpu: short(hw.gpus.map((g) => `${g.name}|${g.driverVersion ?? ''}`).join(';')),
    ffmpeg: short(hw.ffmpegVersion)
  }
}

export function machineFor(plan: Budget): MachineInfo {
  return { cores: getHardware().logicalCores || CPU_COUNT, segmentWorkers: plan.segmentWorkers, threadsPerSegment: plan.threadsPerSegment, composeThreads: plan.composeThreads }
}

/** Which project and export settings a sample measured: a hash of media ids and settings, nothing readable. */
export function sampleRef(project: Project): string {
  const s = project.render
  return short(JSON.stringify([s.format ?? '', s.quality ?? '', s.resolution, s.fps, project.media.map((m) => m.id).sort(), ...(hdrOf(s) ? [hdrOf(s)] : [])]))
}

/** Samples only describe the project and settings they were measured with. */
const usable = (records: PerfRecord[], ref: string | undefined): PerfRecord[] => records.filter((r) => r.source !== 'sample' || (ref !== undefined && r.ref === ref))

// ---------- performance history (an app file: encrypted along with the others) ----------

const MAX_RECORDS = 500
let history: PerfRecord[] | null = null

const validRecord = (r: unknown): r is PerfRecord => {
  const x = r as PerfRecord
  return (
    !!x &&
    typeof x.key === 'string' &&
    typeof x.prior === 'number' &&
    typeof x.actual === 'number' &&
    typeof x.at === 'number' &&
    typeof x.cpu === 'string' &&
    (x.rates ?? 1) === ESTIMATE_RATES
  )
}

async function loadHistory(): Promise<PerfRecord[]> {
  if (history) return history
  if (isLocked()) return []
  const stored = await readAppJson<PerfRecord[]>('perfhistory').catch(() => null)
  history = Array.isArray(stored) ? stored.filter(validRecord) : []
  return history
}

/** Drops the in-memory copy on lock or wipe. */
export function forgetPerfHistory(): void {
  history = null
}

async function addRecords(list: Omit<PerfRecord, 'at' | 'cpu' | 'gpu' | 'ffmpeg' | 'pipeline'>[]): Promise<void> {
  if (!list.length || isLocked()) return
  const env = environment()
  const all = await loadHistory()
  const at = Date.now()
  for (const r of list) {
    if (!(r.prior > 0) || !(r.actual > 0) || !isFinite(r.actual / r.prior)) continue
    all.push({ ...r, at, ...env, pipeline: ESTIMATE_PIPELINE, rates: ESTIMATE_RATES })
  }
  if (all.length > MAX_RECORDS) all.splice(0, all.length - MAX_RECORDS)
  await writeAppJson('perfhistory', all, true).catch(() => {})
}

/**
 * Turns one finished video's measurements into history records: each stage's measured time
 * against what the built-in rates predicted for the same workload, plus file and segment sizes.
 * Stages that switched encoder part-way are left out; very short stages say little and are skipped.
 */
/** Prior bytes of the batch's newly prepared segments, for this build profile (public-safe: FFV1 sizes). */
function freshSegmentBytes(w: BatchWorkload): number {
  const per = segmentBytesPerMpf()
  return SEG_KINDS.reduce((n, k) => n + w.segments.fresh[k].outMpf * per[k], 0)
}

export async function recordStats(stats: BatchStats, plan: Budget, source: PerfRecord['source'] = 'export', ref?: string): Promise<void> {
  const w = stats.workload
  const records: Omit<PerfRecord, 'at' | 'cpu' | 'gpu' | 'ffmpeg' | 'pipeline'>[] = []
  const tag = source === 'sample' ? { source, ref } : { source }
  for (const p of priorStages(w, machineFor(plan))) {
    // A short sample is mostly start-up: its steady speed is compared with the part of the rates that grows with length.
    const steady = stats.steady?.[p.stage]
    const ms = steady ?? stats.ms[p.stage]
    const prior = steady === undefined ? p.seconds : p.seconds - fixedSeconds(w, p.stage)
    if (ms === undefined || stats.fellBack.includes(p.stage) || prior < 0.15 || ms < 150) continue
    records.push({ ...tag, key: p.key, prior, actual: ms / 1000 })
  }
  const video = stats.outputBytes - (w.audio.mode === 'none' ? 0 : (audioBps(w) * (w.outFrames / w.fps)) / 8)
  if (w.video !== 'prores' && video > 0 && !stats.fellBack.includes('compose') && w.outFrames >= w.fps) records.push({ ...tag, key: sizeKey(w), prior: priorVideoBytes(w), actual: video / partKeyframeFactor(w).mid })
  const fresh = freshSegmentBytes(w)
  if (fresh > 1e6 && stats.segmentBytes > 0 && !stats.fellBack.includes('prepare')) records.push({ ...tag, key: segBytesKey(w.segEncoder), prior: fresh, actual: stats.segmentBytes })
  await addRecords(records)
}

/**
 * The stored benchmark as measurements: its montage was a known workload, so each run's times
 * and file size become records for its encoder (only while hardware, drivers and FFmpeg match).
 */
async function benchmarkRecords(env: Environment): Promise<PerfRecord[]> {
  const saved = await readAppJson<BenchmarkResult>('benchmark').catch(() => null)
  const hw = getHardware()
  if (!saved || saved.hardwareKey !== hardwareKey(hw) || !saved.machine.startsWith(hw.cpuModel)) return []
  const out: PerfRecord[] = []
  const project = benchmarkProject(benchmarkMedia(), saved.quality as OutputQuality)
  const base = currentBudget()
  for (const run of saved.runs) {
    if (!run.ok || !run.montage) continue
    const plan: Budget = { ...base, encoder: run.encoder, segmentEncoder: run.encoder }
    const w = describeBatch(project, 0, undefined, {
      label: 'benchmark',
      signatures: new Map(),
      colors: new Map(),
      cacheNames: new Set(),
      produced: new Set(),
      plan,
      finalEncoder: run.encoder,
      codecOf: () => 'h264'
    })
    const priors = priorStages({ ...w, segEncoder: run.encoder.kind }, machineFor(plan))
    const prior = (id: string): number => priors.find((p) => p.stage === id)?.seconds ?? 0
    const keyOf = (id: string): string => priors.find((p) => p.stage === id)!.key
    const common = { at: saved.at, ...env, pipeline: ESTIMATE_PIPELINE, rates: ESTIMATE_RATES, source: 'benchmark' as const }
    out.push({ ...common, key: keyOf('prepare'), prior: prior('prepare'), actual: run.montage.segmentsMs / 1000 })
    out.push({ ...common, key: keyOf('compose'), prior: prior('compose') + prior('finalize'), actual: run.montage.finalMs / 1000 })
    out.push({ ...common, key: sizeKey(w), prior: priorVideoBytes(w), actual: run.montage.sizeBytes })
  }
  return out.filter((r) => r.prior > 0 && r.actual > 0)
}

/** Known colours for these paths, from the metadata cache (no file is opened). */
function colorMap(paths: Iterable<string>, lookup: (file: string) => ColorInfo | undefined): Map<string, ColorInfo> {
  const out = new Map<string, ColorInfo>()
  for (const p of paths) {
    const c = lookup(p)
    if (c) out.set(p, c)
  }
  return out
}

// ---------- file signatures (stat only, reused for a minute) ----------

const SIG_TTL = 60_000
const sigCache = new Map<string, { sig: string | null; at: number }>()

/** "size|mtime" per path, as the pre-render check makes them; files seen within the last minute aren't stat'ed again. */
async function signaturesFor(paths: string[], signal: AbortSignal): Promise<{ map: Map<string, string>; statted: number; missing: number }> {
  const now = Date.now()
  const todo = paths.filter((p) => {
    const c = sigCache.get(p)
    return !c || now - c.at > SIG_TTL
  })
  await mapLimit(
    todo,
    32,
    async (p) => {
      const st = await mediaStat(p)
      sigCache.set(p, { sig: st?.isFile() ? `${st.size}|${Math.round(st.mtimeMs)}` : null, at: Date.now() })
    },
    signal
  )
  if (sigCache.size > 300_000) sigCache.clear()
  const map = new Map<string, string>()
  let missing = 0
  for (const p of paths) {
    const sig = sigCache.get(p)?.sig
    if (sig) map.set(p, sig)
    else missing++
  }
  return { map, statted: todo.length, missing }
}

// ---------- drives ----------

export interface DriveInfo {
  id: string
  name: string
  free: number | null
}

/** The drive holding `dir` (or its nearest existing parent): its identity and free space (null when it can't be read). */
export async function driveOf(dir: string): Promise<DriveInfo> {
  let p = path.resolve(dir)
  while (!existsSync(p) && path.dirname(p) !== p) p = path.dirname(p)
  const root = path.parse(p).root
  const name = root.replace(/[\\/]+$/, '').toUpperCase() || root
  // The volume serial number: two drive letters (or folders) on one volume share it.
  const st = await stat(p).catch(() => null)
  const id = st ? `dev:${st.dev}` : `root:${name}`
  const override = testFree(name)
  if (override !== undefined) return { id, name, free: override }
  const fs = await statfs(p).catch(() => null)
  return { id, name, free: fs ? fs.bavail * fs.bsize : null }
}

// ---------- the estimate ----------

export interface SnapshotBatch {
  index: number
  out?: string
  panel?: PanelFile
  parts?: RenderPart[]
  /** More versions of this picture, written with the main file (3514nbb). */
  versions?: RenderVersion[]
}

export interface ExportSnapshot {
  project: Project
  outputDir: string
  batches: SnapshotBatch[]
  request?: ExportRequest
  /** Hash of everything above. */
  id: string
}

export interface QueueAhead {
  /** Remaining processing time of the jobs before this one. */
  time: Range
  /** Finished videos they will still write, by folder. */
  outputs: { dir: string; bytes: number }[]
  /** Their videos still to render: clips and scenes they prepare are already made by the time this one runs. */
  renders?: { project: Project; batches: SnapshotBatch[]; range?: { start: number; end: number }; plan: Budget }[]
}

/** Exports queued ahead whose cache files are worked out; more than this are left out (rarely matters). */
const AHEAD_DESCRIBED = 5

const recent: ExportEstimate[] = []

/** The last estimate made for this exact snapshot, if any. */
export const estimateFor = (id: string): ExportEstimate | null => recent.find((e) => e.snapshot === id) ?? null

const yieldNow = (): Promise<void> => new Promise((r) => setImmediate(r))

/**
 * Estimates an export from the immutable snapshot its job would run. Expensive steps yield to the
 * event loop and stop as soon as `signal` aborts (a newer estimate replaced this one). Nothing is
 * decoded: file details come from stat (reused for a minute) and the metadata cache.
 */
/** Output size of one video; a JPEG 2000 master scales the picture part by the request's quality and bit depth. */
function batchFileSize(w: BatchWorkload, sizeF: ReturnType<typeof factorFor>, request: ExportSnapshot['request']): ReturnType<typeof fileSize> {
  const base = fileSize(w, sizeF)
  return w.video === 'jpeg2000' ? scaleJ2kSize(base, j2kSizeRatio(cleanJ2k(request?.j2k))) : base
}

export {
  estimateNotes,
  mergeDriveRole,
  peakAndExtra,
  projectInputPaths,
  snapshotBatchLabel,
  sumBatchRanges
} from './estimateComplexityHelpers'

type DescribeCtx = {
  signatures: Map<string, string>
  colors: Map<string, ColorInfo>
  cacheNames: Set<string>
  produced: Set<string>
  codecOf: (file: string) => string | undefined
}

/** Work out cache files that exports queued ahead will prepare before this one runs. */
async function describeAheadRenders(
  aheadRenders: NonNullable<QueueAhead['renders']>,
  signal: AbortSignal,
  ctx: DescribeCtx
): Promise<void> {
  for (const r of aheadRenders) {
    const enc = formatEncoderNow(formatOf(r.project.render), r.plan.encoder, r.project.render.resolution, hdrOf(r.project.render)).encoder
    for (const b of r.batches) {
      await yieldNow()
      if (signal.aborted) throw new Error('cancelled')
      const p = b.panel ? panelProject(r.project, b.panel) : r.project
      describeBatch(p, b.index, r.range, { label: 'ahead', ...ctx, plan: r.plan, finalEncoder: enc, parts: b.parts?.length })
    }
  }
}

/** Describe each output of this snapshot as a BatchWorkload (cancel-aware). */
async function describeSnapshotWorkloads(
  snap: ExportSnapshot,
  signal: AbortSignal,
  plan: Budget,
  finalEncoder: ReturnType<typeof formatEncoderNow>['encoder'],
  ctx: DescribeCtx
): Promise<BatchWorkload[]> {
  const range = exportRange(snap.request)
  const count = snap.batches.length
  const workloads: BatchWorkload[] = []
  for (const b of snap.batches) {
    await yieldNow()
    if (signal.aborted) throw new Error('cancelled')
    const label = snapshotBatchLabel(b, workloads.length, count)
    const p = b.panel ? panelProject(snap.project, b.panel) : snap.project
    workloads.push(describeBatch(p, b.index, range, { label, ...ctx, plan, finalEncoder, parts: b.parts?.length }))
  }
  return workloads
}

/** Time, size and disk rows for every described workload. */
function batchEstimatesFromWorkloads(
  workloads: BatchWorkload[],
  machine: MachineInfo,
  records: PerfRecord[],
  env: Environment,
  request: ExportSnapshot['request']
): { batches: BatchEstimate[]; spaceItems: SpaceItem[][] } {
  const batches: BatchEstimate[] = []
  const spaceItems: SpaceItem[][] = []
  for (const w of workloads) {
    const { time, stages } = batchTime(w, machine, records, env)
    const usesGpu = w.finalEncoder !== 'x264'
    const sizeF = factorFor(records, env, sizeKey(w), priorVideoBytes(w), usesGpu)
    // JPEG 2000 master (3514mb1a): the prior is 12-bit lossless; the request's quality and bit depth scale the picture part.
    const size = batchFileSize(w, sizeF, request)
    const segF = factorFor(records, env, segBytesKey(w.segEncoder), freshSegmentBytes(w), w.segEncoder !== 'x264')
    spaceItems.push(batchSpace(w, size, segF, sizeF))
    const fresh = SEG_KINDS.reduce((n, k) => n + w.segments.fresh[k].count, 0)
    batches.push({
      label: w.label,
      time,
      stages,
      size,
      segments: { total: w.segments.total, cached: w.segments.cached, shared: w.segments.shared, fresh },
      composites: { total: w.compose.composites, cached: w.compose.cached },
      ...exportStrategy(w)
    })
  }
  return { batches, spaceItems }
}

/** Versions of the first video (3514nbb): one row each, after it; their files count on the output drive. */
function applyVersionEstimateRows(
  batches: BatchEstimate[],
  spaceItems: SpaceItem[][],
  versions: RenderVersion[],
  resolution: string,
  freeRamMb: number,
  usesGpu: boolean
): void {
  if (!versions.length || !batches[0]) return
  const [W, H] = parseResolution(resolution)
  const v = versionRows(batches[0], versions.map((x) => x.variant), W, H, freeRamMb, usesGpu)
  batches[0] = v.main
  batches.push(...v.rows)
  for (const r of v.rows) spaceItems.push([{ role: 'output', label: r.label, bytes: { low: r.size.low, mid: r.size.mid, high: r.size.high } }])
}

/** Drives for output/work/cache plus reserved bytes from queued-ahead outputs. */
async function resolveEstimateVolumes(
  snap: ExportSnapshot,
  spaceItems: SpaceItem[][],
  aheadOutputs: QueueAhead['outputs'] | undefined
): Promise<ReturnType<typeof volumeNeeds>> {
  const dirs: Record<Role, string> = { output: snap.outputDir, work: workRoot(), cache: renderCacheDir() }
  const drives = await Promise.all((Object.keys(dirs) as Role[]).map(async (r) => [r, await driveOf(dirs[r])] as const))
  const volumes: Volume[] = []
  const roleVolume = {} as Record<Role, string>
  for (const [role, d] of drives) mergeDriveRole(volumes, roleVolume, role, d)
  const reserved: Record<string, number> = {}
  for (const o of aheadOutputs ?? []) {
    const d = await driveOf(o.dir)
    reserved[d.id] = (reserved[d.id] ?? 0) + o.bytes
  }
  return volumeNeeds(spaceItems, volumes, roleVolume, reserved)
}

function rememberRecentEstimate(est: ExportEstimate): void {
  recent.unshift(est)
  recent.splice(8)
}

export async function estimateSnapshot(snap: ExportSnapshot, signal: AbortSignal, ahead: QueueAhead | null = null): Promise<ExportEstimate> {
  const t0 = Date.now()
  const { project } = snap
  const fmt = formatOf(project.render)
  const plan = budgetFor({ units: project.media.length })
  const env = environment()
  const aheadRenders = (ahead?.renders ?? []).slice(0, AHEAD_DESCRIBED)
  const paths = [...new Set([...projectInputPaths(project), ...aheadRenders.flatMap((r) => projectInputPaths(r.project))])]
  const sigs = await signaturesFor(paths, signal)
  if (signal.aborted) throw new Error('cancelled')
  const [names, codecOf, colorOf, stored, bench] = await Promise.all([
    readdir(renderCacheDir()).catch(() => [] as string[]),
    metaCodecs(),
    metaColors(),
    loadHistory(),
    benchmarkRecords(env)
  ])
  const colors = colorMap(sigs.map.keys(), colorOf)
  const records = usable([...stored, ...bench], sampleRef(project))
  const cacheNames = new Set(names)
  const finalEnc = formatEncoderNow(fmt, plan.encoder, project.render.resolution, hdrOf(project.render))
  const produced = new Set<string>()
  const ctx: DescribeCtx = { signatures: sigs.map, colors, cacheNames, produced, codecOf }
  await describeAheadRenders(aheadRenders, signal, ctx)
  const workloads = await describeSnapshotWorkloads(snap, signal, plan, finalEnc.encoder, ctx)
  await yieldNow()
  if (signal.aborted) throw new Error('cancelled')

  const { batches, spaceItems } = batchEstimatesFromWorkloads(workloads, machineFor(plan), records, env, snap.request)
  const versions = snap.batches[0]?.versions ?? []
  applyVersionEstimateRows(batches, spaceItems, versions, project.render.resolution, getHardware().freeRamBytes / 1048576, finalEnc.encoder.kind !== 'x264')
  const needs = await resolveEstimateVolumes(snap, spaceItems, ahead?.outputs)

  const time = sumBatchRanges(batches, (b) => b.time)
  const size = sumBatchRanges(batches, (b) => b.size)
  const { peak, extra } = peakAndExtra(needs, size)
  const basis = dominantBasis(batches.flatMap((b) => b.stages))
  const w0 = workloads[0]
  const notes = estimateNotes({
    missing: sigs.missing,
    provisional: finalEnc.provisional,
    encoderError: finalEnc.error,
    encrypted: isEncrypted(),
    w0,
    compose: batches[0]?.stages.find((s) => s.stage === 'compose'),
    parts: snap.batches[0]?.parts,
    sharedSegments: workloads.some((w) => w.segments.shared > 0),
    aheadRenders: aheadRenders.length
  })

  const est: ExportEstimate = {
    snapshot: snap.id,
    at: Date.now(),
    durations: [...workloads.map((w) => w.outFrames / w.fps), ...versions.map(() => (w0 ? w0.outFrames / w0.fps : 0))],
    W: w0?.W ?? 0,
    H: w0?.H ?? 0,
    fps: project.render.fps,
    formatLabel: `${fmt.label.replace(/ \+ .*$/, '')} + ${audioSummary(exportAudio(project.render))}`,
    encoderLabel: formatEncoderLabel(fmt, finalEnc.encoder),
    qualityDetail: qualityDetail(fmt, project.render.quality ?? 'standard', finalEnc.encoder.kind),
    outputs: [...snap.batches.map((b) => (b.out ? path.basename(b.out) : '')), ...versions.map((x) => path.basename(x.out))],
    batches,
    time,
    basis,
    needsSample: basis === 'rough' && time.mid > 20,
    size: { ...size, kind: batches.some((b) => b.size.kind === 'content') ? 'content' : 'fixed' },
    extra,
    peak,
    volumes: needs,
    status: overallStatus(needs),
    waiting: ahead && ahead.time.mid > 0 ? ahead.time : null,
    notes,
    optional: [],
    tookMs: Date.now() - t0
  }
  rememberRecentEstimate(est)
  return est
}

export const basisLabel = (est: Pick<ExportEstimate, 'basis'>): string => BASIS_LABELS[est.basis]

export interface SampleSummary {
  seconds: number
  tookMs: number
  segments: { fresh: number; cached: number }
}

/**
 * Measures a short sample of the snapshot's first output (see `sampleBatch`) and keeps its stage
 * times and file size as 'sample' measurements. The caller keeps the queue from starting meanwhile.
 * With encryption on, the clips it prepared are removed again, as after an export.
 */
export async function sampleSnapshot(snap: ExportSnapshot, signal: AbortSignal, onProgress: (step: string, fraction: number) => void): Promise<SampleSummary> {
  const t0 = Date.now()
  const { project } = snap
  const b = snap.batches[0]
  if (!b) throw new Error('There is nothing to export.')
  const plan = budgetFor({ units: project.media.length })
  const p = b.panel ? panelProject(project, b.panel) : project
  const sigs = await signaturesFor([...new Set(p.media.map((m) => m.path))], signal)
  if (signal.aborted) throw new Error('cancelled')
  // Protected Library items: the sample's clips go to a restricted folder of its own, removed right after.
  const privateDir = readsProtectedContent(p) ? await privateJobDir() : undefined
  try {
    const result = await sampleBatch(p, b.index, plan, sigs.map, colorMap(sigs.map.keys(), await metaColors()), await metaCodecs(), signal, onProgress, privateDir)
    try {
      await recordStats(result.stats, plan, 'sample', sampleRef(project))
    } finally {
      if (isEncrypted()) await Promise.all(result.made.map((f) => rm(f, { force: true }).catch(() => {})))
    }
    return { seconds: result.seconds, tookMs: Date.now() - t0, segments: result.segments }
  } finally {
    if (privateDir) await rm(privateDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
  }
}

/** For a job: the space check before a video starts, from its own workload. Returns a reason when it can't fit. */
export async function spaceProblem(perBatch: SpaceItem[][], outputDir: string, reservedBytes = 0): Promise<string | null> {
  const dirs: Record<Role, string> = { output: outputDir, work: workRoot(), cache: renderCacheDir() }
  const volumes: Volume[] = []
  const roleVolume = {} as Record<Role, string>
  for (const role of Object.keys(dirs) as Role[]) {
    const d = await driveOf(dirs[role])
    roleVolume[role] = d.id
    const v = volumes.find((x) => x.id === d.id)
    if (v) v.roles.push(role)
    else volumes.push({ id: d.id, name: d.name, roles: [role], free: d.free })
  }
  const needs = volumeNeeds(perBatch, volumes, roleVolume, reservedBytes ? { [roleVolume.output]: reservedBytes } : {})
  const bad = needs.find((n) => n.status === 'insufficient')
  if (!bad) return null
  const size = (n: number): string => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.ceil(n / 1e6)} MB`)
  return `Not enough disk space on ${bad.name} (at least ${size(bad.need.low)} is needed with ${size(CRITICAL_FREE)} left over, and ${size(Math.max(0, (bad.free ?? 0) - bad.reserved))} is free).`
}

/** Space items for one workload with the current measurements (for checks during a job). */
export async function workloadSpace(w: BatchWorkload, ref?: string): Promise<SpaceItem[]> {
  const env = environment()
  const records = usable(await loadHistory(), ref)
  const sizeF = factorFor(records, env, sizeKey(w), priorVideoBytes(w), w.finalEncoder !== 'x264')
  const segF = factorFor(records, env, segBytesKey(w.segEncoder), freshSegmentBytes(w), w.segEncoder !== 'x264')
  return batchSpace(w, fileSize(w, sizeF), segF, sizeF)
}

/** Time for one workload with the current measurements (for live remaining time in a job). */
export async function workloadTime(w: BatchWorkload, plan: Budget, ref?: string): Promise<ReturnType<typeof batchTime>> {
  return batchTime(w, machineFor(plan), usable([...(await loadHistory()), ...(await benchmarkRecords(environment()))], ref), environment())
}