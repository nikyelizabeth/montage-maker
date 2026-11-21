import { spawn } from 'node:child_process'
import {
  ANALYSIS_SECONDS,
  SCENE_DETECT_ANALYSER,
  SCENE_GRADUAL_SCORE,
  SCENE_HARD_SCORE,
  buildSceneDetectReport,
  classifySceneCuts,
  ensureBuiltinAnalysers,
  keyframesFor,
  mergeAnalysis,
  paceOf,
  parseSceneLog,
  type MediaAnalysis,
  type SceneDetectReport
} from '../../shared/mediaIndex'
import { sourceKey, type Asset, type DomainIndex } from '../../shared/library'
import { FFMPEG } from '../ffmpeg'
import { deliverKeys, keyStdio, mmencUsable, type MmencLease } from '../mmencInput'
import { localArgs } from '../protectedPaths'
import { scheduler } from '../scheduler'
import { indexGuard } from './commit'

/** Injected accessors so tests can run without pulling Library `service` (image worker). */
export interface SceneDetectJobDeps {
  /** Absolute path or mmenc-capable src for the asset (same role as `assetSrc`). */
  src: (a: Asset) => string
  /** Area still unlocked for this index domain (plain library → always true). */
  isUnlocked: (domain: string | null) => boolean
}

/**
 * NF-3 scene detection (opt-in): FFmpeg scene-score hard tier + lower gradual/histogram tier.
 * Results land on the Library asset (`MediaAnalysis.sceneDetect` / `scenes`) — shared analysis-cache
 * sink `library-asset` (ADR-005); never a second analyser cache. User-initiated only; nothing at install.
 */

const MAX_LOG = 4_000_000
const LIMIT_MS = 10 * 60_000
/** Merge nearby showinfo hits within a tier (seconds). */
const TIER_GAP = 0.25

export type SceneDetectProgressPhase = 'hard' | 'gradual' | 'commit' | 'done' | 'cancelled' | 'failed' | 'skipped'

export interface SceneDetectProgress {
  phase: SceneDetectProgressPhase
  /** 0..1 overall job progress (J4 ingest). */
  fraction: number
  message?: string
}

/** Analyser registration covered by this job. */
export function sceneDetectAnalyser(): { id: string; version: number } {
  ensureBuiltinAnalysers()
  return { id: SCENE_DETECT_ANALYSER.id, version: SCENE_DETECT_ANALYSER.version }
}

/** FFmpeg args for one scene-score tier (`select=gt(scene,threshold)` + showinfo). Exported for tests. */
export function sceneDetectTierArgs(file: string, threshold: number): string[] {
  const graph = `scale=320:-2,select='gt(scene\\,${threshold})',showinfo`
  return [
    '-nostdin',
    '-hide_banner',
    '-loglevel',
    'info',
    '-t',
    String(ANALYSIS_SECONDS),
    '-i',
    file,
    '-an',
    '-vf',
    graph,
    '-fps_mode:v',
    'passthrough',
    '-f',
    'null',
    '-'
  ]
}

function runLog(args: string[], signal: AbortSignal, keys: MmencLease[] = []): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new Error('cancelled'))
    const proc = spawn(FFMPEG, args, { windowsHide: true, stdio: keyStdio(['ignore', 'ignore', 'pipe'], keys) })
    deliverKeys(proc, keys)
    let log = ''
    proc.stderr!.on('data', (c: Buffer) => {
      if (log.length < MAX_LOG) log += c.toString()
    })
    const kill = (): void => void proc.kill('SIGKILL')
    signal.addEventListener('abort', kill, { once: true })
    proc.on('error', reject)
    proc.on('close', (code) => {
      signal.removeEventListener('abort', kill)
      if (signal.aborted) reject(new Error('cancelled'))
      else if (code === 0) resolve(log)
      else reject(new Error(`ffmpeg exited with code ${code}\n${log.trim().split('\n').slice(-4).join('\n')}`))
    })
  })
}

async function runTier(
  file: string,
  threshold: number,
  signal: AbortSignal,
  mmenc: boolean
): Promise<string> {
  const local = await localArgs(sceneDetectTierArgs(file, threshold), signal, { mmenc })
  try {
    return await scheduler.run(
      { lane: 'index', priority: 'background', threads: 1, memMB: 150 },
      () => runLog(local.args, signal, local.mmenc),
      signal
    )
  } finally {
    local.release()
  }
}

/**
 * Detect hard cuts and gradual transitions on one file (no Library commit).
 * Cancelled runs throw; callers must not write analysis on cancel.
 */
export async function detectScenesOnFile(
  file: string,
  meta: { duration: number; source: string; fps?: number },
  signal: AbortSignal,
  onProgress?: (p: SceneDetectProgress) => void
): Promise<SceneDetectReport> {
  ensureBuiltinAnalysers()
  const both = AbortSignal.any([signal, AbortSignal.timeout(LIMIT_MS)])
  const mmenc = await mmencUsable(FFMPEG)
  onProgress?.({ phase: 'hard', fraction: 0.05, message: 'Detecting hard cuts' })
  if (both.aborted) throw new Error('cancelled')
  const hardLog = await runTier(file, SCENE_HARD_SCORE, both, mmenc)
  if (both.aborted) throw new Error('cancelled')
  onProgress?.({ phase: 'gradual', fraction: 0.55, message: 'Detecting gradual transitions' })
  const gradualLog = await runTier(file, SCENE_GRADUAL_SCORE, both, mmenc)
  if (both.aborted) throw new Error('cancelled')
  const hard = parseSceneLog(hardLog, TIER_GAP)
  const gradual = parseSceneLog(gradualLog, TIER_GAP)
  const cuts = classifySceneCuts(hard, gradual, TIER_GAP)
  return buildSceneDetectReport(cuts, { source: meta.source, fps: meta.fps }, new Date().toISOString())
}

const friendly = (err: unknown): string => {
  const m = (err as Error)?.message ?? ''
  if (/Output file is empty|Invalid data|moov atom|Error opening/i.test(m)) return 'The file could not be analysed for scenes.'
  return 'Scene detection did not finish.'
}

/**
 * Opt-in Library job: detect scenes and commit onto the asset only when still valid.
 * A cancel or lock leaves the item untouched (no stale sceneDetect / scenes write).
 * Callers pass `src` / `isUnlocked` (typically `assetSrc` + keyring) so this module stays free of `service`.
 */
export async function runSceneDetectJob(
  deps: SceneDetectJobDeps,
  ix: DomainIndex,
  a: Asset,
  signal: AbortSignal,
  onProgress?: (p: SceneDetectProgress) => void
): Promise<'done' | 'stopped' | 'changed' | 'skipped'> {
  ensureBuiltinAnalysers()
  if (a.kind !== 'video' && a.kind !== 'gif') {
    onProgress?.({ phase: 'skipped', fraction: 1, message: 'Not a video' })
    return 'skipped'
  }
  const file = deps.src(a)
  const unlocked = (): boolean => deps.isUnlocked(ix.domain)
  if (!file || !unlocked()) {
    onProgress?.({ phase: 'cancelled', fraction: 0, message: 'Unavailable' })
    return 'stopped'
  }
  const ticket = indexGuard.begin(a.id)
  const commit = (apply: () => void): boolean => !signal.aborted && indexGuard.commit(ticket, () => unlocked() && ix.assets.includes(a), apply)
  try {
    const report = await detectScenesOnFile(
      file,
      { duration: a.duration ?? 0, source: sourceKey(a), fps: a.fps ?? undefined },
      signal,
      onProgress
    )
    if (signal.aborted || !unlocked()) {
      onProgress?.({ phase: 'cancelled', fraction: report.cuts.length ? 0.9 : 0, message: 'Cancelled' })
      return 'stopped'
    }
    if (!indexGuard.valid(ticket)) return 'changed'
    onProgress?.({ phase: 'commit', fraction: 0.95, message: 'Saving scene report' })
    const duration = a.duration ?? 0
    const scenes = report.cuts.map((c) => c.t)
    const patch: MediaAnalysis = {
      v: a.analysis?.v ?? 2,
      at: report.at,
      source: sourceKey(a),
      version: a.version,
      scenes,
      sceneDetect: report,
      ...(duration > 0
        ? {
            keyframes: keyframesFor(scenes, duration),
            pace: paceOf(scenes.length, duration)
          }
        : {})
    }
    const ok = commit(() => {
      a.analysis = mergeAnalysis(a.analysis, patch)
    })
    if (!ok) return 'changed'
    onProgress?.({ phase: 'done', fraction: 1, message: 'Done' })
    return 'done'
  } catch (err) {
    if (signal.aborted || !unlocked()) {
      onProgress?.({ phase: 'cancelled', fraction: 0, message: 'Cancelled' })
      return 'stopped'
    }
    // Failures never write a partial sceneDetect (no stale commit); prior analysis stays as-is.
    onProgress?.({ phase: 'failed', fraction: 1, message: friendly(err) })
    return 'stopped'
  }
}

/**
 * Sanitized cut times for AssetView (NF3-apply). Prefers typed sceneDetect cuts; falls back to tier-1 `scenes`.
 * Never returns analysis blobs — only finite non-negative seconds, capped.
 */
export function sceneCutsForView(analysis: MediaAnalysis | undefined): number[] | undefined {
  if (!analysis || analysis.error || analysis.skipped) return undefined
  const fromReport = analysis.sceneDetect?.cuts?.map((c) => c.t)
  const raw = fromReport?.length ? fromReport : analysis.scenes
  if (!raw?.length) return undefined
  const out: number[] = []
  const seen = new Set<number>()
  for (const t of raw.slice(0, 200)) {
    if (typeof t !== 'number' || !Number.isFinite(t) || t < 0) continue
    const r = Math.round(t * 1000) / 1000
    if (seen.has(r)) continue
    seen.add(r)
    out.push(r)
  }
  return out.length ? out : undefined
}
