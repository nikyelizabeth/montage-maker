import { spawn } from 'node:child_process'
import {
  ANALYSIS_SECONDS,
  LIBRARY_TIER1_ANALYSER,
  QUALITY_FRAMES,
  QUALITY_H,
  QUALITY_W,
  SILENCE_DB,
  SILENCE_MIN,
  buildAnalysis,
  ensureBuiltinAnalysers,
  type MediaAnalysis
} from '../../shared/mediaIndex'
import type { Asset } from '../../shared/library'
import { FFMPEG } from '../ffmpeg'
import { deliverKeys, keyStdio, mmencUsable, type MmencLease } from '../mmencInput'
import { localArgs } from '../protectedPaths'
import { scheduler } from '../scheduler'

/**
 * Local media analysis of one file: FFmpeg reads it once at background priority; its log and a few raw grey
 * samples are parsed in memory. Nothing is written to disk by this code (Electron-free so it can be tested).
 * Results stay on the Library asset (shared analysis-cache sink `library-asset`); never a second cache file.
 */

/** Analyser registration covered by this FFmpeg pass (SF-4 / CX-1 honesty). */
export function analysePassAnalyser(): { id: string; version: number } {
  ensureBuiltinAnalysers()
  return { id: LIBRARY_TIER1_ANALYSER.id, version: LIBRARY_TIER1_ANALYSER.version }
}

const MAX_LOG = 4_000_000
const MAX_GREY = 1_000_000
const LIMIT_MS = 10 * 60_000

/** FFmpeg arguments for an item (exported for tests). */
export function analysisArgs(file: string, kind: Asset['kind'], hasAudio: boolean): string[] {
  const base = ['-nostdin', '-hide_banner', '-loglevel', 'info', '-t', String(ANALYSIS_SECONDS), '-i', file]
  if (kind === 'image') return ['-nostdin', '-hide_banner', '-i', file, '-frames:v', '1', '-vf', 'scale=16:16,format=gray', '-f', 'rawvideo', 'pipe:1']
  const sound = ['-map', '0:a:0', '-af', `silencedetect=n=${SILENCE_DB}dB:d=${SILENCE_MIN},ebur128=peak=true:framelog=quiet`, '-f', 'null', '-']
  if (kind === 'audio') return [...base, ...sound]
  // Shot changes on a downscaled copy, brightness from small grey samples (two a minute), sound in the same pass.
  const graph = "[0:v:0]split=2[a][b];[a]scale=320:-2,select='gt(scene,0.35)',showinfo[s];[b]fps=0.5,scale=16:16,format=gray[g]"
  return [...base, '-filter_complex', graph, '-map', '[s]', '-fps_mode:v', 'passthrough', '-f', 'null', '-', '-map', '[g]', '-f', 'rawvideo', 'pipe:1', ...(hasAudio && kind === 'video' ? sound : [])]
}

/** FFmpeg arguments for the quality pass: up to QUALITY_FRAMES evenly spaced grey frames of QUALITY_W x QUALITY_H (exported for tests). */
export function qualityArgs(file: string, kind: Asset['kind'], duration: number): string[] {
  const size = `scale=${QUALITY_W}:${QUALITY_H}:flags=area,format=gray`
  if (kind === 'image' || !(duration > 0)) return ['-nostdin', '-hide_banner', '-loglevel', 'error', '-i', file, '-frames:v', '1', '-vf', size, '-f', 'rawvideo', 'pipe:1']
  const span = Math.min(duration, ANALYSIS_SECONDS)
  const n = span >= 12 ? QUALITY_FRAMES : 3
  return ['-nostdin', '-hide_banner', '-loglevel', 'error', '-t', String(ANALYSIS_SECONDS), '-i', file, '-an', '-vf', `fps=${n}/${span.toFixed(3)},${size}`, '-frames:v', String(n), '-f', 'rawvideo', 'pipe:1']
}

function run(args: string[], signal: AbortSignal, keys: MmencLease[] = []): Promise<{ log: string; grey: Uint8Array }> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new Error('cancelled'))
    const proc = spawn(FFMPEG, args, { windowsHide: true, stdio: keyStdio(['ignore', 'pipe', 'pipe'], keys) })
    deliverKeys(proc, keys)
    let log = ''
    const grey: Buffer[] = []
    let greyBytes = 0
    proc.stdout!.on('data', (c: Buffer) => {
      if (greyBytes < MAX_GREY) {
        grey.push(c)
        greyBytes += c.length
      }
    })
    proc.stderr!.on('data', (c: Buffer) => {
      if (log.length < MAX_LOG) log += c.toString()
    })
    const kill = (): void => void proc.kill('SIGKILL')
    signal.addEventListener('abort', kill, { once: true })
    proc.on('error', reject)
    proc.on('close', (code) => {
      signal.removeEventListener('abort', kill)
      if (signal.aborted) reject(new Error('cancelled'))
      else if (code === 0) resolve({ log, grey: new Uint8Array(Buffer.concat(grey)) })
      else reject(new Error(`ffmpeg exited with code ${code}\n${log.trim().split('\n').slice(-4).join('\n')}`))
    })
  })
}

/** Everything from the scene filter's lines and the closing sound summary share one log; the parsers pick their own lines. */
export async function analyse(file: string, a: Pick<Asset, 'kind' | 'duration' | 'hasAudio'> & Partial<Pick<Asset, 'width' | 'height'>>, base: Pick<MediaAnalysis, 'source' | 'version'>, signal: AbortSignal): Promise<MediaAnalysis> {
  ensureBuiltinAnalysers()
  const duration = a.duration ?? 0
  const both = AbortSignal.any([signal, AbortSignal.timeout(LIMIT_MS)])
  const local = await localArgs(analysisArgs(file, a.kind, !!a.hasAudio), both, { mmenc: await mmencUsable(FFMPEG) })
  try {
    const { log, grey } = await scheduler.run({ lane: 'index', priority: 'background', threads: 2, memMB: 200 }, () => run(local.args, both, local.mmenc), both)
    // Quality pass (blur, exposure, hashes). Its failure only leaves those fields out; a cancel still stops everything.
    let frames: Uint8Array | undefined
    if (a.kind !== 'audio') {
      const q = await localArgs(qualityArgs(file, a.kind, duration), both, { mmenc: await mmencUsable(FFMPEG) })
      try {
        frames = (await scheduler.run({ lane: 'index', priority: 'background', threads: 1, memMB: 100 }, () => run(q.args, both, q.mmenc), both)).grey
      } catch (err) {
        if (both.aborted) throw err
      } finally {
        q.release()
      }
    }
    const sound = a.kind === 'audio' || (a.kind === 'video' && !!a.hasAudio)
    return buildAnalysis(
      {
        duration,
        hasVideo: a.kind !== 'audio',
        ...(a.kind === 'video' || a.kind === 'gif' ? { scenes: log } : {}),
        ...(sound ? { silence: log, loudness: log } : {}),
        grey,
        ...(frames ? { frames } : {}),
        ...(a.width ? { width: a.width } : {}),
        ...(a.height ? { height: a.height } : {}),
        partial: duration > ANALYSIS_SECONDS
      },
      base
    )
  } finally {
    local.release()
  }
}

