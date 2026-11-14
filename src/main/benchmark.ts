import { spawn } from 'node:child_process'
import { readdir, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { convertOne } from './convert'
import { benchSourceArgs, benchStillArgs } from './encoderArgs'
import { isBlocked } from './encoders'
import { FFMPEG, probeMedia, runFfmpeg } from './ffmpeg'
import { hardwareReady } from './hardware'
import { holdQueue } from './jobs'
import { currentBudget, setBenchmarkHint } from './performance'
import { checkInputs, renderBatch } from './render'
import { scheduler } from './scheduler'
import { readAppJson, renderCacheDir, writeAppJson } from './storage'
import { makeWorkDir } from './work'
import { BENCH_CLIP_SECONDS, BENCH_CLIPS, BENCH_STILLS, benchmarkProject } from './benchProject'
import { DEFAULT_CONVERT } from '../shared/convert'
import {
  CPU_ENCODER,
  encoderLabel,
  hardwareKey,
  refFromTest,
  verifiedEncoders,
  X264_CRF,
  type BenchmarkResult,
  type BenchProgress,
  type BenchRun,
  type EncoderRef,
  type OutputQuality
} from '../shared/perf'
import type { MediaItem } from '../shared/types'

const CLIPS = BENCH_CLIPS
const CLIP_SECONDS = BENCH_CLIP_SECONDS
const STILLS = BENCH_STILLS
const CONVERT_SECONDS = 12
const WORKLOAD = `2-panel 720p30 montage from ${CLIPS} short clips and ${STILLS} photos, plus a ${CONVERT_SECONDS}-second 1080p30 video conversion (generated test material)`

let abort: AbortController | null = null
let progress: BenchProgress = { running: false, step: '', fraction: 0 }
let onProgress: (p: BenchProgress) => void = () => {}

export function initBenchmark(notify: (p: BenchProgress) => void): void {
  onProgress = notify
}

export const benchProgress = (): BenchProgress => progress

function report(step: string, fraction: number): void {
  progress = { running: true, step, fraction: Math.max(0, Math.min(1, fraction)) }
  onProgress(progress)
}

export function cancelBenchmark(): void {
  abort?.abort()
}

export async function lastBenchmark(): Promise<BenchmarkResult | null> {
  return readAppJson<BenchmarkResult>('benchmark').catch(() => null)
}

/** Applies a stored result to Auto, but only if it was measured on the current hardware and drivers. */
export async function loadBenchmarkHint(): Promise<void> {
  const [saved, hw] = await Promise.all([lastBenchmark(), hardwareReady()])
  setBenchmarkHint(saved && saved.hardwareKey === hardwareKey(hw) ? saved.segmentEncoderId : null)
}

/** SSIM of `file` against `ref` over the first `seconds`, or null when it can't be measured. */
function ssim(file: string, ref: string, seconds: number, signal: AbortSignal): Promise<number | null> {
  return new Promise((resolve) => {
    const graph = `[0:v]trim=duration=${seconds},setpts=PTS-STARTPTS[a];[1:v]trim=duration=${seconds},setpts=PTS-STARTPTS[b];[a][b]ssim`
    const proc = spawn(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-i', ref, '-lavfi', graph, '-f', 'null', '-'], {
      windowsHide: true,
      stdio: ['ignore', 'ignore', 'pipe']
    })
    let err = ''
    const kill = (): void => {
      proc.kill('SIGKILL')
    }
    signal.addEventListener('abort', kill, { once: true })
    proc.stderr.on('data', (c: Buffer) => (err = (err + c.toString()).slice(-4000)))
    proc.on('error', () => resolve(null))
    proc.on('close', (code) => {
      signal.removeEventListener('abort', kill)
      const m = /All:([\d.]+)/.exec(err)
      resolve(code === 0 && m ? Number(m[1]) : null)
    })
  })
}

async function generate(dir: string, signal: AbortSignal): Promise<{ media: MediaItem[]; convertSrc: string }> {
  // Light camera-like grain: heavier noise is nearly incompressible and exaggerates encoder differences.
  const grain = 'noise=alls=4:allf=t'
  report('Generating test clips', 0.01)
  const clipSrc = benchSourceArgs(16)
  await runFfmpeg(
    [
      '-f', 'lavfi', '-i', `testsrc2=size=1280x720:rate=30,${grain}`,
      '-t', String(CLIPS * CLIP_SECONDS),
      ...clipSrc.codec,
      '-force_key_frames', `expr:gte(t,n_forced*${CLIP_SECONDS})`,
      '-f', 'segment', '-segment_time', String(CLIP_SECONDS), '-reset_timestamps', '1',
      path.join(dir, `clip_%03d${clipSrc.ext}`)
    ],
    { signal }
  )
  report('Generating test photos', 0.04)
  const still = benchStillArgs()
  await runFfmpeg(
    ['-f', 'lavfi', '-i', `testsrc2=size=1920x1080:rate=1,hue=h=t*37,${grain}`, '-frames:v', String(STILLS), ...still.codec, path.join(dir, `photo_%03d${still.ext}`)],
    { signal }
  )
  report('Generating the conversion source', 0.06)
  const convertCodec = benchSourceArgs(14)
  // Private keeps its .mov source (x264); public-safe VP9 goes in MKV.
  const convertSrc = path.join(dir, `convert-source${convertCodec.ext === '.mkv' ? '.mkv' : '.mov'}`)
  await runFfmpeg(
    ['-f', 'lavfi', '-i', `testsrc2=size=1920x1080:rate=30,${grain}`, '-t', String(CONVERT_SECONDS), ...convertCodec.codec, convertSrc],
    { signal }
  )
  const names = (await readdir(dir)).filter((n) => /^(clip|photo)_/.test(n)).sort()
  const clips = names.filter((n) => n.startsWith('clip_'))
  const photos = names.filter((n) => n.startsWith('photo_'))
  const media: MediaItem[] = []
  // Interleave so both panels get a realistic mix of clips and photos.
  for (let i = 0; i < Math.max(clips.length, photos.length); i++) {
    for (const [name, kind] of [[clips[i], 'video'], [photos[i], 'image']] as const) {
      if (!name) continue
      const file = path.join(dir, name)
      const st = await stat(file)
      const probe = kind === 'video' ? await probeMedia(file, signal) : null
      media.push({
        id: `bench-${name}`,
        path: file,
        name,
        kind,
        naturalDuration: probe?.duration ?? null,
        width: kind === 'video' ? 1280 : 1920,
        height: kind === 'video' ? 720 : 1080,
        durationOverride: null,
        filter: 'inherit',
        panels: [],
        size: st.size,
        mtime: st.mtimeMs,
        orientation: 1,
        hasAudio: false
      })
    }
  }
  return { media, convertSrc }
}

const ratio = (a: number, b: number): string => {
  const r = a / b
  return r >= 1 ? `${r.toFixed(1)}× faster` : `${(1 / r).toFixed(1)}× slower`
}
const sizeDiff = (a: number, b: number): string => {
  const pct = Math.round((a / b - 1) * 100)
  return pct === 0 ? 'files were about the same size' : `files were ${Math.abs(pct)}% ${pct > 0 ? 'larger' : 'smaller'}`
}
const ssimText = (v: number | null): string => (v == null ? 'not measured' : v.toFixed(3))

function summarize(runs: BenchRun[]): { summary: string[]; segmentEncoderId: string | null } {
  const cpu = runs.find((r) => r.encoder.kind === 'x264')
  const summary: string[] = []
  let segmentEncoderId: string | null = null
  for (const r of runs) {
    if (r.encoder.kind === 'x264' || !cpu) continue
    const name = encoderLabel(r.encoder)
    if (!r.ok) {
      summary.push(`${name}: the test didn't finish (${r.error ?? 'unknown error'}).`)
      continue
    }
    if (r.montage && cpu.montage) {
      const m = r.montage
      const c = cpu.montage
      summary.push(
        `Montage, finished video: ${name} was ${ratio(c.finalMs, m.finalMs)} than the CPU here, ${sizeDiff(m.sizeBytes, c.sizeBytes)}, SSIM ${ssimText(m.ssim)} vs ${ssimText(c.ssim)}.`
      )
      summary.push(`Montage, clip preparation: ${name} was ${ratio(c.segmentsMs, m.segmentsMs)} than the CPU here.`)
      const similar = m.ssim != null && c.ssim != null && m.ssim >= c.ssim - 0.005
      if (m.segmentsMs < c.segmentsMs * 0.8 && similar) segmentEncoderId = r.encoder.testId
    }
    if (r.conversion && cpu.conversion) {
      const v = r.conversion
      const c = cpu.conversion
      summary.push(
        `${CONVERT_SECONDS}-second 1080p conversion: ${name} was ${ratio(c.ms, v.ms)} than the CPU, ${sizeDiff(v.sizeBytes, c.sizeBytes)}, SSIM ${ssimText(v.ssim)} vs ${ssimText(c.ssim)}.`
      )
    }
  }
  if (!runs.some((r) => r.encoder.kind !== 'x264')) summary.push('No verified hardware encoder on this computer, so only the CPU was measured.')
  summary.push(
    'Speed is only one part: compare file size and SSIM (1.000 means identical to the reference) too. Results depend on the media and will differ for your own projects.'
  )
  if (segmentEncoderId) summary.push('Auto will now prepare clips on the hardware encoder, since it was clearly faster here at similar quality.')
  return { summary, segmentEncoderId }
}

/** Runs the benchmark on generated media in the work folder; everything it creates is deleted afterwards. */
export async function runBenchmark(quality: OutputQuality): Promise<BenchmarkResult> {
  if (abort) throw new Error('The benchmark is already running.')
  if (!holdQueue(true)) throw new Error('A job is running. Pause it or wait for it to finish, then run the benchmark.')
  abort = new AbortController()
  const signal = abort.signal
  const cache = renderCacheDir()
  const cacheBefore = new Set(await readdir(cache).catch(() => [] as string[]))
  let dir: string | null = null
  try {
    report('Checking hardware', 0)
    const hw = await hardwareReady()
    dir = await makeWorkDir('bench')
    const { media, convertSrc } = await generate(dir, signal)
    const project = benchmarkProject(media, quality)
    const { signatures, colors } = await checkInputs(project, signal)
    const encoders: EncoderRef[] = [
      CPU_ENCODER,
      ...verifiedEncoders(hw).map((t) => refFromTest(hw, t)).filter((e) => !isBlocked(e))
    ]
    const base = currentBudget()
    const reference = path.join(dir, 'reference.mkv')
    const runs: BenchRun[] = []
    const share = 0.9 / encoders.length
    for (const [i, enc] of encoders.entries()) {
      const name = encoderLabel(enc)
      const start = 0.08 + i * share
      const plan = {
        ...base,
        encoder: enc,
        segmentEncoder: enc,
        hwDecode: enc.kind === 'nvenc' && hw.tests.some((t) => t.ok && t.kind === 'cuda' && t.device === enc.device)
      }
      const run: BenchRun = { encoder: enc, ok: true }
      let fellBack: string | null = null
      try {
        scheduler.setJobBudget(plan)
        const timings: Record<string, number> = {}
        const out = path.join(dir, `montage-${i}.mp4`)
        await renderBatch(project, 0, out, {
          signal,
          signatures,
          colors,
          plan,
          waitIfPaused: async () => {},
          onProgress: (p) => report(`${name}: montage (${p.stage})`, start + share * 0.75 * p.local),
          onFallback: (_stage, _from, reason) => (fellBack = reason),
          onTiming: (stage, ms) => (timings[stage] = ms),
          referenceOut: i === 0 ? reference : undefined
        })
        if (fellBack) throw new Error(`it failed and the CPU took over (${fellBack})`)
        report(`${name}: measuring quality`, start + share * 0.75)
        const info = await probeMedia(out, signal)
        run.montage = {
          segmentsMs: timings['segments'] ?? 0,
          stitchMs: timings['stitch'] ?? 0,
          composeOnlyMs: timings['composeOnly'] ?? 0,
          finalMs: timings['final'] ?? 0,
          frames: Math.round((info.duration ?? 0) * 30),
          sizeBytes: (await stat(out)).size,
          ssim: await ssim(out, reference, 20, signal)
        }
        report(`${name}: ${CONVERT_SECONDS}-second 1080p conversion`, start + share * 0.8)
        const convOut = path.join(dir, `convert-${i}.mp4`)
        const item: MediaItem = {
          id: 'bench-convert', path: convertSrc, name: path.basename(convertSrc), kind: 'video', naturalDuration: CONVERT_SECONDS,
          width: 1920, height: 1080, durationOverride: null, filter: 'inherit', panels: [], hasAudio: false
        }
        const t0 = Date.now()
        await convertOne(
          item,
          convOut,
          { ...DEFAULT_CONVERT, op: 'videoToMp4', videoQuality: quality, crf: X264_CRF[quality] },
          { encoder: enc, threads: plan.threadsPerWorker, hwDecode: plan.hwDecode },
          signal
        )
        const ms = Date.now() - t0
        run.conversion = {
          ms,
          frames: CONVERT_SECONDS * 30,
          sizeBytes: (await stat(convOut)).size,
          ssim: await ssim(convOut, convertSrc, CONVERT_SECONDS, signal),
          gpuDecode: plan.hwDecode
        }
        await rm(out, { force: true })
        await rm(convOut, { force: true })
      } catch (err) {
        if (signal.aborted) throw new Error('cancelled')
        if (i === 0) throw err
        run.ok = false
        run.error = (err as Error).message.split('\n')[0].slice(0, 200)
      } finally {
        scheduler.setJobBudget(null)
      }
      runs.push(run)
    }
    const { summary, segmentEncoderId } = summarize(runs)
    const result: BenchmarkResult = {
      at: Date.now(),
      hardwareKey: hardwareKey(hw),
      machine: [hw.cpuModel, `${hw.logicalCores} threads`, `${Math.round(hw.totalRamBytes / 2 ** 30)} GB RAM`, ...hw.gpus.map((g) => g.name)].join(' · '),
      workload: WORKLOAD,
      quality,
      runs,
      summary,
      segmentEncoderId
    }
    await writeAppJson('benchmark', result)
    setBenchmarkHint(segmentEncoderId)
    return result
  } finally {
    abort = null
    holdQueue(false)
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {})
    // Segments of the generated clips are useless later; remove them from the cache.
    const after = await readdir(cache).catch(() => [] as string[])
    await Promise.all(after.filter((n) => !cacheBefore.has(n)).map((n) => rm(path.join(cache, n), { force: true }).catch(() => {})))
    progress = { running: false, step: '', fraction: 0 }
    onProgress(progress)
  }
}