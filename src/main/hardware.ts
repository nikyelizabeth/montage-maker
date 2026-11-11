import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { FFMPEG, FFPROBE, runCapture } from './ffmpeg'
import { readAppJson, writeAppJson } from './storage'
import { makeWorkDir } from './work'
import { CPU_ENCODER, type CodecTest, type EncoderRef, type GpuInfo, type GpuVendor, type HardwareInfo } from '../shared/perf'
import { codecEncoders, EXPORT_FORMATS, formatTestId, resolveBuildProfile, type BuildProfileId, type ExportFormat, type FormatTest } from '../shared/exportFormats'
import { audioOut, av1CpuOrder, containerArgs, formatEncodeArgs, getAv1CpuEncoder, pickAv1CpuEncoder, PROBE_NAMES, qsvDeviceArgs, setAv1CpuEncoder } from './encoders'
import { parseEncoderList } from '../shared/codecBackends'
import { defaultAudio, MIX_SOURCE, probeCodec } from '../shared/audioQuality'

/**
 * Finds out what this computer has and which hardware encoders/decoders really work, by running a
 * tiny disposable encode or decode on each device. Read-only: nothing on the system is changed.
 * Runs in the background; until it finishes everything uses the CPU.
 */

const TEST_TIMEOUT_MS = 15_000
/** Test-only switches, honoured only for throwaway data folders. */
const testEnv = (name: string): string | undefined => (process.env['MONTAGE_USER_DATA'] ? process.env[name] : undefined)

let info: HardwareInfo = baseInfo()
let detecting: Promise<void> | null = null
let pendingSave: object | null = null
const listeners = new Set<(h: HardwareInfo) => void>()

function baseInfo(): HardwareInfo {
  return {
    cpuModel: (os.cpus()[0]?.model ?? 'Unknown processor').replace(/\s+/g, ' ').trim(),
    logicalCores: Math.max(1, os.availableParallelism?.() ?? os.cpus().length),
    totalRamBytes: os.totalmem(),
    freeRamBytes: os.freemem(),
    gpus: [],
    ffmpegVersion: '',
    tests: [],
    state: 'detecting',
    testedAt: null,
    fromCache: false,
    nvidiaSmi: false
  }
}

export const getHardware = (): HardwareInfo => ({ ...info, freeRamBytes: os.freemem() })

export function onHardwareChange(cb: (h: HardwareInfo) => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

function update(patch: Partial<HardwareInfo>): void {
  info = { ...info, ...patch }
  for (const cb of listeners) cb(getHardware())
}

/** Resolves once detection has finished (or after `timeoutMs`, with whatever is known). */
export async function hardwareReady(timeoutMs = 30_000): Promise<HardwareInfo> {
  if (info.state !== 'ready' && detecting) {
    await Promise.race([detecting, new Promise((r) => setTimeout(r, timeoutMs))])
  }
  return getHardware()
}

// ---------- process helpers ----------

interface Run {
  code: number | null
  stdout: string
  stderr: string
  ms: number
  timedOut: boolean
}

function run(bin: string, args: string[], timeoutMs = TEST_TIMEOUT_MS, stdin?: string): Promise<Run> {
  return new Promise((resolve) => {
    const t0 = Date.now()
    let stderr = ''
    let stdout = ''
    let timedOut = false
    let proc: ReturnType<typeof spawn>
    try {
      proc = spawn(bin, args, { windowsHide: true, stdio: [stdin ? 'pipe' : 'ignore', 'pipe', 'pipe'] })
    } catch (err) {
      return resolve({ code: -1, stdout: '', stderr: String(err), ms: 0, timedOut: false })
    }
    const timer = setTimeout(() => {
      timedOut = true
      proc.kill('SIGKILL')
    }, timeoutMs)
    proc.stdout?.on('data', (c: Buffer) => (stdout = (stdout + c.toString()).slice(-200_000)))
    proc.stderr?.on('data', (c: Buffer) => (stderr = (stderr + c.toString()).slice(-20_000)))
    if (stdin) proc.stdin?.end(stdin)
    proc.on('error', (err) => {
      clearTimeout(timer)
      resolve({ code: -1, stdout, stderr: String(err), ms: Date.now() - t0, timedOut })
    })
    proc.on('close', (code) => {
      clearTimeout(timer)
      resolve({ code, stdout, stderr, ms: Date.now() - t0, timedOut })
    })
  })
}

const ffmpeg = (args: string[], timeoutMs?: number): Promise<Run> => run(FFMPEG, ['-hide_banner', '-nostdin', '-y', ...args], timeoutMs)

/** Plain-language reason for a failed hardware test or job, from FFmpeg's error output. */
export function explainFailure(stderr: string, timedOut = false): string {
  if (timedOut) return 'Did not respond within 15 seconds.'
  const known = knownFailure(stderr)
  if (known) return known
  const line = stderr
    .split(/\r?\n/)
    .map((l) => l.replace(/^\[[^\]]+\]\s*/, '').trim())
    .find((l) => /error|fail|cannot|not supported|unsupported|invalid/i.test(l))
  return line ? line.slice(0, 160) : 'Failed for an unknown reason.'
}

/** A plain-language explanation when the error is one of the recognised hardware problems. */
export function knownFailure(stderr: string): string | null {
  const rules: [RegExp, string][] = [
    [/Error creating a MFX session|mfx implementation|MFX_ERR/i, 'Intel Quick Sync is not available (no supported Intel graphics driver for this device).'],
    [/amfrt64\.dll|AMF.*failed to open|AMF failed to initialise/i, 'AMD AMF is not available (AMD graphics driver runtime not found).'],
    [/required nvenc API version|minimum required Nvidia driver/i, 'The NVIDIA driver is too old for this encoder. Updating the driver may help.'],
    [/No capable devices found|No NVENC capable devices/i, 'No NVENC-capable NVIDIA GPU was found at this position.'],
    [/OpenEncodeSessionEx failed|incompatible client key|out of memory/i, 'The NVIDIA encoder could not start (too many encodes at once or not enough GPU memory).'],
    [/CUDA_ERROR_INVALID_DEVICE|invalid device ordinal/i, 'That CUDA device does not exist.'],
    [/nvcuda\.dll|cuInit|CUDA_ERROR/i, 'CUDA is not available (NVIDIA driver missing or too old).'],
    [/Failed to create Direct3D device|D3D11CreateDevice/i, 'Direct3D 11 could not use this adapter.'],
    [/Unknown encoder|Encoder not found/i, 'This FFmpeg build does not include the encoder.'],
    [/ENOENT|spawn .* ENOENT/i, 'FFmpeg could not be started.']
  ]
  for (const [re, text] of rules) if (re.test(stderr)) return text
  return null
}

// ---------- system facts ----------

const GPU_QUERY = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
$v = @(Get-CimInstance Win32_VideoController | ForEach-Object {
  [pscustomobject]@{ name = $_.Name; pnp = $_.PNPDeviceID; driver = $_.DriverVersion; status = $_.Status; err = $_.ConfigManagerErrorCode }
})
$r = @(Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}\0*' | ForEach-Object {
  $m = $_.'HardwareInformation.qwMemorySize'
  if ($m -eq $null) {
    $b = $_.'HardwareInformation.MemorySize'
    if ($b -is [byte[]]) { $m = [BitConverter]::ToUInt32($b, 0) } elseif ($b -ne $null) { $m = [uint64]$b }
  }
  [pscustomobject]@{ desc = $_.DriverDesc; match = $_.MatchingDeviceId; mem = $m; driver = $_.DriverVersion }
})
[pscustomobject]@{ v = $v; r = $r } | ConvertTo-Json -Depth 4 -Compress
`

interface RawGpu {
  name?: string
  pnp?: string
  driver?: string
  status?: string
  err?: number
}
interface RawReg {
  desc?: string
  match?: string
  mem?: number
  driver?: string
}

const VENDORS: Record<string, GpuVendor> = { '10DE': 'nvidia', '8086': 'intel', '1002': 'amd', '1022': 'amd', '1414': 'microsoft' }

function isIntegrated(vendor: GpuVendor, name: string, mem: number | null): boolean {
  if (vendor === 'intel') return !/\barc\b/i.test(name)
  if (vendor === 'amd') return (/graphics\s*$/i.test(name.trim()) && !/\bRX\b|\bPro\b/i.test(name)) || (mem != null && mem < 1.1e9)
  return false
}

async function queryGpus(): Promise<{ gpus: GpuInfo[]; error?: string }> {
  const encoded = Buffer.from(GPU_QUERY, 'utf16le').toString('base64')
  const systemRoot = process.env['SystemRoot'] ?? 'C:\\Windows'
  const ps = path.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const r = await run(ps, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], 20_000)
  const json = r.stdout.slice(r.stdout.indexOf('{'), r.stdout.lastIndexOf('}') + 1)
  let data: { v?: RawGpu[] | RawGpu; r?: RawReg[] | RawReg }
  try {
    data = JSON.parse(json)
  } catch {
    return { gpus: [], error: r.timedOut ? 'The graphics adapter query timed out.' : 'Windows did not return a graphics adapter list.' }
  }
  const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : x ? [x] : [])
  const reg = list(data.r) as RawReg[]
  const used = new Set<RawReg>()
  const gpus: GpuInfo[] = (list(data.v) as RawGpu[]).map((g, index) => {
    const name = (g.name ?? 'Unknown adapter').trim()
    const pnp = (g.pnp ?? '').toUpperCase()
    const vendorId = /VEN_([0-9A-F]{4})/.exec(pnp)?.[1] ?? null
    const deviceId = /DEV_([0-9A-F]{4})/.exec(pnp)?.[1] ?? null
    const vendor: GpuVendor = (vendorId && VENDORS[vendorId]) || (/basic (display|render)/i.test(name) ? 'microsoft' : 'other')
    const match = reg.find((x) => !used.has(x) && x.match && pnp.toLowerCase().startsWith(x.match.toLowerCase()))
    if (match) used.add(match)
    // The 32-bit fallback values cap at 4 GB, so a value at the cap isn't a real size.
    const raw = Number(match?.mem)
    const memoryBytes = isFinite(raw) && raw > 0 && raw < 4294000000 ? raw : isFinite(raw) && raw >= 4294967296 ? raw : null
    const integrated = isIntegrated(vendor, name, memoryBytes)
    let status: GpuInfo['status'] = 'ok'
    let statusText: string | undefined
    if (vendor === 'microsoft') {
      status = 'no-driver'
      statusText = 'No graphics driver installed (Microsoft Basic Display Adapter).'
    } else if ((g.err ?? 0) !== 0) {
      status = 'error'
      statusText = `Windows reports a problem with this device (code ${g.err}). Its driver may be missing or disabled.`
    } else if (g.status && g.status !== 'OK') {
      status = 'error'
      statusText = `Windows reports the device status as "${g.status}".`
    }
    return {
      index,
      name,
      vendor,
      vendorId,
      deviceId,
      driverVersion: g.driver ?? match?.driver ?? null,
      memoryBytes: integrated ? null : memoryBytes,
      integrated,
      status,
      statusText
    }
  })
  return { gpus }
}

/** DXGI adapter order as FFmpeg sees it (index -> vendor:device), used for QSV and D3D11 device numbers. */
async function dxgiAdapters(): Promise<{ index: number; vendorId: string; deviceId: string; name: string }[]> {
  const out: { index: number; vendorId: string; deviceId: string; name: string }[] = []
  for (let i = 0; i < 8; i++) {
    const r = await ffmpeg(['-v', 'verbose', '-init_hw_device', `d3d11va=dx:${i}`, '-f', 'lavfi', '-i', 'nullsrc=s=64x64', '-frames:v', '1', '-f', 'null', '-'], 10_000)
    const m = /Using device ([0-9a-f]{4}):([0-9a-f]{4}) \(([^)]*)\)/i.exec(r.stderr)
    if (r.code !== 0 || !m) break
    out.push({ index: i, vendorId: m[1].toUpperCase(), deviceId: m[2].toUpperCase(), name: m[3] })
  }
  return out
}

/** CUDA device order as NVENC sees it. */
async function cudaDevices(): Promise<{ index: number; name: string }[]> {
  const r = await ffmpeg(['-f', 'lavfi', '-i', 'nullsrc=s=256x256', '-frames:v', '1', '-c:v', 'h264_nvenc', '-gpu', 'list', '-f', 'null', '-'], 15_000)
  const out: { index: number; name: string }[] = []
  for (const m of r.stderr.matchAll(/GPU #(\d+) - < ([^>]+) >/g)) out.push({ index: Number(m[1]), name: m[2].trim() })
  return out
}

async function hasNvidiaSmi(): Promise<boolean> {
  const r = await run('nvidia-smi', ['--query-gpu=name', '--format=csv,noheader'], 8000)
  return r.code === 0
}

// ---------- capability tests ----------

/** Encodes 1 s of generated video and checks the result is a real H.264 file of the right size. */
async function encodeTest(dir: string, id: string, pre: string[], enc: string[], vf?: string): Promise<{ ok: boolean; reason?: string; ms: number }> {
  const out = path.join(dir, `${id.replace(/[^a-z0-9]/gi, '_')}.mp4`)
  const r = await ffmpeg([...pre, '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30', '-t', '1', ...(vf ? ['-vf', vf] : []), ...enc, out])
  if (r.code !== 0) return { ok: false, reason: explainFailure(r.stderr, r.timedOut), ms: r.ms }
  try {
    const json = await runCapture(FFPROBE, ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,nb_read_packets', '-of', 'json', out])
    const s = JSON.parse(json).streams?.[0]
    const frames = Number(s?.nb_read_packets)
    if (s?.codec_name !== 'h264' || s.width !== 1280 || s.height !== 720 || !(frames >= 28 && frames <= 32)) {
      return { ok: false, reason: `Produced an unexpected file (${s?.codec_name ?? 'no video'} ${s?.width}x${s?.height}, ${frames} frames).`, ms: r.ms }
    }
  } catch {
    return { ok: false, reason: 'Produced a file that could not be read back.', ms: r.ms }
  }
  return { ok: true, ms: r.ms }
}

/** Decodes a small H.264 clip keeping frames on the GPU, so a silent software fallback can't pass. */
async function decodeTest(sample: string, pre: string[]): Promise<{ ok: boolean; reason?: string; ms: number }> {
  const r = await ffmpeg([...pre, '-i', sample, '-vf', 'hwdownload,format=nv12', '-f', 'null', '-'])
  return r.code === 0 ? { ok: true, ms: r.ms } : { ok: false, reason: explainFailure(r.stderr, r.timedOut), ms: r.ms }
}

async function runTests(gpus: GpuInfo[], gpuQueryFailed: boolean, fake: Set<string>): Promise<CodecTest[]> {
  const dir = await makeWorkDir('hwtest')
  const tests: CodecTest[] = []
  const push = (t: Omit<CodecTest, 'ok'> & { ok?: boolean }, res: { ok: boolean; reason?: string; ms?: number }): void => {
    tests.push({ ...t, ok: res.ok, reason: res.reason, ms: res.ms })
    update({ tests: [...tests] })
  }
  const has = (v: GpuVendor): boolean => gpus.some((g) => g.vendor === v)
  const missing = (v: string): { ok: false; reason: string } => ({ ok: false, reason: `No ${v} graphics found on this computer.` })
  try {
    const sample = path.join(dir, 'sample.mp4')
    await ffmpeg(['-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30', '-t', '1', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', sample])
    const dxgi = gpus.length || gpuQueryFailed ? await dxgiAdapters() : []
    const gpuFor = (vendorId: string, deviceId: string, taken: Set<number>): GpuInfo | undefined =>
      gpus.find((g) => !taken.has(g.index) && g.vendorId === vendorId && g.deviceId === deviceId)

    // NVIDIA: NVENC per CUDA device, plus CUDA decoding.
    if (has('nvidia') || gpuQueryFailed) {
      const cuda = await cudaDevices()
      const taken = new Set<number>()
      if (!cuda.length) {
        const r = await encodeTest(dir, 'nvenc', [], ['-c:v', 'h264_nvenc', '-pix_fmt', 'yuv420p'])
        push({ id: 'nvenc:0', role: 'encode', kind: 'nvenc', label: 'NVIDIA NVENC', gpu: gpus.find((g) => g.vendor === 'nvidia')?.index ?? null, device: 0 }, r)
      }
      for (const c of cuda) {
        const g = gpus.find((x) => x.vendor === 'nvidia' && !taken.has(x.index) && x.name === c.name) ?? gpus.find((x) => x.vendor === 'nvidia' && !taken.has(x.index))
        if (g) taken.add(g.index)
        const enc = await encodeTest(dir, `nvenc${c.index}`, [], ['-c:v', 'h264_nvenc', '-gpu', String(c.index), '-preset', 'p5', '-tune', 'hq', '-rc', 'vbr', '-cq', '25', '-b:v', '0', '-pix_fmt', 'yuv420p'])
        push({ id: `nvenc:${c.index}`, role: 'encode', kind: 'nvenc', label: 'NVIDIA NVENC', gpu: g?.index ?? null, device: c.index }, enc)
        const dec = await decodeTest(sample, ['-hwaccel', 'cuda', '-hwaccel_device', String(c.index), '-hwaccel_output_format', 'cuda'])
        push({ id: `dec-cuda:${c.index}`, role: 'decode', kind: 'cuda', label: 'NVIDIA CUDA decoding', gpu: g?.index ?? null, device: c.index }, dec)
      }
    } else {
      push({ id: 'nvenc:0', role: 'encode', kind: 'nvenc', label: 'NVIDIA NVENC', gpu: null, device: 0 }, missing('NVIDIA'))
    }

    // Intel: Quick Sync per Intel adapter (by DXGI position), or the default device when unknown.
    const intelTaken = new Set<number>()
    const intel = dxgi.filter((a) => a.vendorId === '8086')
    if (intel.length) {
      for (const a of intel) {
        const g = gpuFor(a.vendorId, a.deviceId, intelTaken)
        if (g) intelTaken.add(g.index)
        const enc = await encodeTest(dir, `qsv${a.index}`, qsvDeviceArgs(a.index), ['-c:v', 'h264_qsv', '-preset', 'medium', '-global_quality', '25'], 'format=nv12,hwupload=extra_hw_frames=64')
        push({ id: `qsv:${a.index}`, role: 'encode', kind: 'qsv', label: 'Intel Quick Sync', gpu: g?.index ?? null, device: a.index }, enc)
        const dec = await decodeTest(sample, [...qsvDeviceArgs(a.index).slice(0, 2), '-hwaccel', 'qsv', '-hwaccel_device', 'qs', '-hwaccel_output_format', 'qsv', '-c:v', 'h264_qsv'])
        push({ id: `dec-qsv:${a.index}`, role: 'decode', kind: 'qsv', label: 'Intel Quick Sync decoding', gpu: g?.index ?? null, device: a.index }, dec)
      }
    } else if (has('intel') || gpuQueryFailed || fake.has('qsv-listed')) {
      // Listed by Windows but not usable through Direct3D (often a missing driver): try the default device.
      const enc = await encodeTest(dir, 'qsv', [], ['-c:v', 'h264_qsv', '-global_quality', '25'])
      push({ id: 'qsv:-1', role: 'encode', kind: 'qsv', label: 'Intel Quick Sync', gpu: gpus.find((g) => g.vendor === 'intel')?.index ?? null, device: -1 }, enc)
    } else {
      push({ id: 'qsv:-1', role: 'encode', kind: 'qsv', label: 'Intel Quick Sync', gpu: null, device: -1 }, missing('Intel'))
    }

    // AMD: AMF picks the default AMD adapter itself; device choice isn't available in this FFmpeg build.
    if (has('amd') || gpuQueryFailed) {
      const amd = gpus.filter((g) => g.vendor === 'amd')
      const enc = await encodeTest(dir, 'amf', [], ['-c:v', 'h264_amf', '-quality', 'balanced', '-rc', 'cqp', '-qp_i', '24', '-qp_p', '24', '-qp_b', '24', '-pix_fmt', 'yuv420p'])
      push(
        { id: 'amf:0', role: 'encode', kind: 'amf', label: 'AMD AMF', gpu: amd[0]?.index ?? null, device: 0, note: amd.length > 1 ? 'Uses the default AMD adapter.' : undefined },
        enc
      )
    } else {
      push({ id: 'amf:0', role: 'encode', kind: 'amf', label: 'AMD AMF', gpu: null, device: 0 }, missing('AMD'))
    }

    // Direct3D 11 decoding per adapter (any vendor), and legacy DXVA2 on the default adapter.
    const d3dTaken = new Set<number>()
    for (const a of dxgi) {
      if (a.vendorId === '1414') continue
      const g = gpuFor(a.vendorId, a.deviceId, d3dTaken)
      if (g) d3dTaken.add(g.index)
      const dec = await decodeTest(sample, ['-init_hw_device', `d3d11va=dx:${a.index}`, '-hwaccel', 'd3d11va', '-hwaccel_device', 'dx', '-hwaccel_output_format', 'd3d11'])
      push({ id: `dec-d3d11va:${a.index}`, role: 'decode', kind: 'd3d11va', label: 'Direct3D 11 decoding', gpu: g?.index ?? null, device: a.index }, dec)
    }
    if (dxgi.length) {
      const dec = await decodeTest(sample, ['-hwaccel', 'dxva2', '-hwaccel_output_format', 'dxva2_vld'])
      push({ id: 'dec-dxva2:0', role: 'decode', kind: 'dxva2', label: 'DXVA2 decoding (default adapter)', gpu: null, device: 0 }, dec)
    }
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
  return tests
}

// ---------- export format tests ----------

/** Bump when the format test encodes change, so cached results are redone. */
const FORMAT_TESTS_VERSION = 2
let formatTesting: Promise<void> | null = null

/** Encodes 1 s of picture and sound in one format with one encoder and checks what came out. */
async function formatTest(dir: string, f: ExportFormat, e: EncoderRef): Promise<{ ok: boolean; reason?: string; ms: number }> {
  const out = path.join(dir, `${f.id}_${(e.testId ?? 'cpu').replace(/[^a-z0-9]/gi, '_')}${f.ext}`)
  const a = formatEncodeArgs(f, e, { quality: 'standard', preset: 'veryfast', threads: 2 }, false)
  const r = await ffmpeg([
    ...a.pre,
    '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=30',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000',
    ...(a.filterSuffix ? ['-vf', a.filterSuffix.slice(1)] : []),
    '-map', '0:v', '-map', '1:a',
    ...a.codec, ...audioOut(defaultAudio(f.container)).args, '-ac', '2',
    '-t', '1', ...containerArgs(f), out
  ], 30_000)
  if (r.code !== 0) return { ok: false, reason: explainFailure(r.stderr, r.timedOut), ms: r.ms }
  try {
    const json = await runCapture(FFPROBE, ['-v', 'error', '-count_packets', '-show_entries', 'stream=codec_type,codec_name,width,height,nb_read_packets', '-of', 'json', out])
    const streams: { codec_type: string; codec_name: string; width?: number; height?: number; nb_read_packets?: string }[] = JSON.parse(json).streams ?? []
    const v = streams.find((s) => s.codec_type === 'video')
    const au = streams.find((s) => s.codec_type === 'audio')
    const frames = Number(v?.nb_read_packets)
    if (v?.codec_name !== PROBE_NAMES[f.video] || v.width !== 1280 || v.height !== 720 || !(frames >= 28 && frames <= 32)) {
      return { ok: false, reason: `Produced an unexpected file (${v?.codec_name ?? 'no video'} ${v?.width}x${v?.height}, ${frames} frames).`, ms: r.ms }
    }
    if (au?.codec_name !== probeCodec(defaultAudio(f.container), MIX_SOURCE)) return { ok: false, reason: `Produced unexpected sound (${au?.codec_name ?? 'none'}).`, ms: r.ms }
  } catch {
    return { ok: false, reason: 'Produced a file that could not be read back.', ms: r.ms }
  }
  return { ok: true, ms: r.ms }
}

async function runFormatTests(tests: CodecTest[]): Promise<FormatTest[]> {
  const dir = await makeWorkDir('fmttest')
  const out: FormatTest[] = []
  try {
    for (const f of EXPORT_FORMATS) {
      const kinds = codecEncoders(f.video)
      let tried = 0
      for (const kind of kinds) {
        const refs: EncoderRef[] =
          kind === 'x264'
            ? [CPU_ENCODER]
            : tests.filter((t) => t.role === 'encode' && t.kind === kind && t.ok).map((t) => ({ kind, testId: t.id, device: t.device, gpuName: null }))
        for (const e of refs) {
          tried++
          let r = await formatTest(dir, f, e)
          if (!r.ok && f.video === 'av1' && kind === 'x264') {
            // The preferred CPU AV1 encoder failed: try the next ones the registry lists (and the build contains),
            // and keep the first choice if none works.
            const first = getAv1CpuEncoder()
            for (const alt of av1CpuOrder().filter((n) => n !== first && (!presentEncoders || presentEncoders.has(n)))) {
              setAv1CpuEncoder(alt)
              const a = await formatTest(dir, f, e)
              if (a.ok) {
                r = a
                break
              }
              setAv1CpuEncoder(first)
            }
          }
          out.push({ id: formatTestId(f.id, e.testId), format: f.id, encoder: kind, testId: e.testId, device: e.device, ...r })
          update({ formatTests: [...out] })
        }
      }
      if (!tried) {
        out.push({ id: formatTestId(f.id, null), format: f.id, encoder: kinds[0], testId: null, device: 0, ok: false, reason: 'Needs an NVIDIA graphics card whose NVENC encoder works.' })
        update({ formatTests: [...out] })
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {})
  }
  return out
}

// ---------- encoder list of the running FFmpeg (backend probe) ----------

/** Encoders inside the running FFmpeg (`ffmpeg -encoders`); null until probed or when the probe failed. */
let presentEncoders: Set<string> | null = null

/** The running FFmpeg's encoder names, for `resolveBackend({ present })`. null = not probed (trust the profile). */
export const ffmpegEncoders = (): ReadonlySet<string> | null => presentEncoders

/** Sets the encoder list (probe or cache) and picks the CPU AV1 encoder the build really contains. */
export function applyEncoderList(list: readonly string[] | null | undefined): void {
  presentEncoders = list?.length ? new Set(list) : null
  const av1 = pickAv1CpuEncoder(presentEncoders)
  if (av1) setAv1CpuEncoder(av1)
}

async function probeEncoders(): Promise<string[] | null> {
  const r = await run(FFMPEG, ['-hide_banner', '-encoders'], 10_000)
  const list = r.code === 0 ? parseEncoderList(r.stdout) : []
  return list.length ? list : null
}

/** Runs (or reuses) the export format tests once the encoder tests are known. */
function startFormatTests(key: string, cached: CacheFile | null, force: boolean): void {
  if (!force && cached?.key === key && cached.formats?.version === FORMAT_TESTS_VERSION) {
    applyEncoderList(cached.formats.encoders)
    update({ formatTests: cached.formats.tests, formatsTesting: false })
    return
  }
  const tests = info.tests
  formatTesting = (async () => {
    update({ formatTests: [], formatsTesting: true })
    const encoders = await probeEncoders().catch(() => null)
    applyEncoderList(encoders)
    const formats = await runFormatTests(tests)
    update({ formatsTesting: false })
    const base: CacheFile = (pendingSave as CacheFile | null) ?? cached ?? { key, testedAt: info.testedAt ?? Date.now(), tests }
    pendingSave = { ...base, key, formats: { version: FORMAT_TESTS_VERSION, tests: formats, ...(encoders ? { encoders } : {}) } } satisfies CacheFile
    await flushHardwareCache()
  })()
    .catch(() => update({ formatsTesting: false }))
    .finally(() => {
      formatTesting = null
    })
}

/** Resolves once the format tests have finished (or after `timeoutMs`). */
export async function formatTestsReady(timeoutMs = 120_000): Promise<FormatTest[]> {
  if (detecting) await Promise.race([detecting, new Promise((r) => setTimeout(r, timeoutMs))])
  if (formatTesting) await Promise.race([formatTesting, new Promise((r) => setTimeout(r, timeoutMs))])
  return info.formatTests ?? []
}

// ---------- detection ----------

interface CacheFile {
  key: string
  testedAt: number
  tests: CodecTest[]
  /** `encoders`: the FFmpeg encoder list probed with the format tests (absent in older caches). */
  formats?: { version: number; tests: FormatTest[]; encoders?: string[] }
}

/**
 * Cache key of the capability tests. A public-safe build adds its profile, so it never reuses a private build's encoder
 * list or format results from the same user data (same FFmpeg version string, different encoders). The private key is
 * exactly the one used before profiles existed (no forced re-test).
 */
export function hardwareCacheKey(ffmpegVersion: string, fake: string[], gpus: GpuInfo[], profile: BuildProfileId): string {
  const parts: unknown[] = [ffmpegVersion, [...fake].sort(), gpus.map((g) => [g.name, g.vendorId, g.deviceId, g.driverVersion, g.status])]
  if (profile !== 'private') parts.push(profile)
  return createHash('sha1').update(JSON.stringify(parts)).digest('hex')
}

/** Detects hardware and runs (or reuses) capability tests. `force` re-tests even when nothing changed. */
export function detectHardware(force = false): Promise<void> {
  if (detecting) return detecting
  detecting = (async () => {
    update({ ...baseInfo(), state: 'detecting' })
    const ver = await run(FFMPEG, ['-version'], 10_000)
    const ffmpegVersion = /ffmpeg version (\S+)/.exec(ver.stdout)?.[1] ?? 'unknown'
    if (testEnv('MONTAGE_HW_DISABLE') === '1') {
      update({ ffmpegVersion, state: 'ready', testedAt: Date.now(), testMode: 'Hardware detection is turned off for testing: CPU only.' })
      startFormatTests('hw-disabled', null, true)
      return
    }
    const fake = new Set((testEnv('MONTAGE_HW_FAKE') ?? '').split(',').map((s) => s.trim()).filter(Boolean))
    const { gpus, error } = await queryGpus().catch(() => ({ gpus: [] as GpuInfo[], error: 'The graphics adapter query failed.' }))
    if (fake.has('missing-driver')) {
      gpus.push({
        index: gpus.length,
        name: 'Simulated Intel UHD Graphics 630',
        vendor: 'intel',
        vendorId: null,
        deviceId: null,
        driverVersion: null,
        memoryBytes: null,
        integrated: true,
        status: 'no-driver',
        statusText: 'Simulated for testing: no working driver.',
        simulated: true
      })
    }
    const nvidiaSmi = gpus.some((g) => g.vendor === 'nvidia') ? await hasNvidiaSmi() : false
    update({ ffmpegVersion, gpus, gpuQueryError: error, nvidiaSmi, testMode: fake.size ? `Simulated hardware for testing: ${[...fake].join(', ')}` : undefined })

    const key = hardwareCacheKey(ffmpegVersion, [...fake], gpus, resolveBuildProfile())
    const cached = force ? null : await readAppJson<CacheFile>('hwcache').catch(() => null)
    if (cached && cached.key === key && Array.isArray(cached.tests)) {
      update({ tests: cached.tests, testedAt: cached.testedAt, fromCache: true, state: 'ready' })
      startFormatTests(key, cached, false)
      return
    }
    update({ state: 'testing', tests: [] })
    const tests = await runTests(gpus, !!error, fake)
    const testedAt = Date.now()
    update({ tests, testedAt, fromCache: false, state: 'ready' })
    pendingSave = { key, testedAt, tests } satisfies CacheFile
    await flushHardwareCache()
    startFormatTests(key, null, true)
  })()
    .catch((err) => {
      // Detection problems never stop the app; it simply stays on the CPU.
      update({ state: 'ready', gpuQueryError: `Hardware detection failed: ${(err as Error).message}` })
    })
    .finally(() => {
      detecting = null
    })
  return detecting
}

/** Saves test results; retried after unlock when the app files are encrypted and locked. */
export async function flushHardwareCache(): Promise<void> {
  if (!pendingSave) return
  try {
    await writeAppJson('hwcache', pendingSave)
    pendingSave = null
  } catch {
    // Locked with encryption on: kept in memory and written on unlock.
  }
}
