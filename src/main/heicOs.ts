/**
 * Windows HEIC/HEIF via the operating system decoder (WIC / Microsoft HEIF Image Extensions).
 * Short-lived PowerShell + WinRT BitmapDecoder (same pattern as burnAudioCd IMAPI2): no native addon in the package.
 * Probe enumerates WIC decoders for a .heic handler; decode writes a PNG then returns the bytes.
 * Env MM_HEIC_OS=0 forces the OS path off (tests / diagnosis). Not a patent clearance.
 */
import { spawn as nodeSpawn, type ChildProcess } from 'node:child_process'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { randomBytes } from 'node:crypto'

export type HeicOsSpawn = (exe: string, args: string[]) => ChildProcess

export interface HeicOsDecodeResult {
  width: number
  height: number
  /** PNG bytes (upright as WIC delivered). */
  png: Buffer
}

export interface HeicOsDeps {
  platform?: NodeJS.Platform
  env?: NodeJS.ProcessEnv
  spawn?: HeicOsSpawn
  /** Override probe (tests). */
  probe?: () => Promise<boolean>
  /** Override decode (tests). */
  decode?: (file: string) => Promise<HeicOsDecodeResult | null>
}

let deps: HeicOsDeps = {}
let probeCache: Promise<boolean> | null = null

export function setHeicOsDepsForTests(next: HeicOsDeps | null): void {
  deps = next ?? {}
  probeCache = null
}

export function resetHeicOsProbe(): void {
  probeCache = null
}

const powershellExe = (): string =>
  join(process.env['SystemRoot'] ?? process.env['windir'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')

/** Embedded probe: list WIC BitmapDecoder codecs and look for a .heic extension. */
export const HEIC_OS_PROBE_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime | Out-Null
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$list = [Windows.Graphics.Imaging.BitmapDecoder]::GetDecoderInformationEnumerator()
foreach ($i in $list) {
  foreach ($ext in $i.FileExtensions) {
    if ($ext -eq '.heic') { Write-Output 'ok'; exit 0 }
  }
}
Write-Output 'miss'
exit 1
`.trim()

/** Decode one HEIC/HEIF file to PNG via WinRT BitmapDecoder + BitmapEncoder. */
export const HEIC_OS_DECODE_SCRIPT = String.raw`
param(
  [Parameter(Mandatory = $true)][string]$InputPath,
  [Parameter(Mandatory = $true)][string]$OutputPath
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime | Out-Null
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapEncoder, Windows.Graphics, ContentType = WindowsRuntime]
$asTaskOp = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq ('IAsyncOperation' + [char]96 + '1')
})[0]
$asTaskAct = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction'
})[0]
function AwaitOp($WinRtTask, $ResultType) {
  $netTask = $asTaskOp.MakeGenericMethod($ResultType).Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  $netTask.Result
}
function AwaitAct($WinRtTask) {
  $netTask = $asTaskAct.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
}
if (-not (Test-Path -LiteralPath $OutputPath)) { New-Item -ItemType File -Path $OutputPath -Force | Out-Null }
$file = AwaitOp ([Windows.Storage.StorageFile]::GetFileFromPathAsync($InputPath)) ([Windows.Storage.StorageFile])
$stream = AwaitOp ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = AwaitOp ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$soft = AwaitOp ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$converted = [Windows.Graphics.Imaging.SoftwareBitmap]::Convert($soft, [Windows.Graphics.Imaging.BitmapPixelFormat]::Rgba8, [Windows.Graphics.Imaging.BitmapAlphaMode]::Premultiplied)
$outFile = AwaitOp ([Windows.Storage.StorageFile]::GetFileFromPathAsync($OutputPath)) ([Windows.Storage.StorageFile])
$outStream = AwaitOp ($outFile.OpenAsync([Windows.Storage.FileAccessMode]::ReadWrite)) ([Windows.Storage.Streams.IRandomAccessStream])
$outStream.Size = 0
$encoder = AwaitOp ([Windows.Graphics.Imaging.BitmapEncoder]::CreateAsync([Windows.Graphics.Imaging.BitmapEncoder]::PngEncoderId, $outStream)) ([Windows.Graphics.Imaging.BitmapEncoder])
$encoder.SetSoftwareBitmap($converted)
AwaitAct ($encoder.FlushAsync())
$outStream.Dispose()
$stream.Dispose()
Write-Output ("ok w=$($decoder.PixelWidth) h=$($decoder.PixelHeight)")
`.trim()

function envOf(): NodeJS.ProcessEnv {
  return deps.env ?? process.env
}

function platformOf(): NodeJS.Platform {
  return deps.platform ?? process.platform
}

function spawnOf(): HeicOsSpawn {
  return (
    deps.spawn ??
    ((exe, args) => nodeSpawn(exe, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }))
  )
}

function osForcedOff(): boolean {
  const v = envOf()['MM_HEIC_OS']
  return v === '0' || v === 'false' || v === 'off'
}

async function runPs(scriptBody: string, extraArgs: string[], timeoutMs: number): Promise<{ code: number; stdout: string; stderr: string }> {
  const dir = await fs.mkdtemp(join(tmpdir(), 'mm-heic-os-'))
  const script = join(dir, 'heic-os.ps1')
  await fs.writeFile(script, `\ufeff${scriptBody}\n`, 'utf8')
  try {
    return await new Promise((resolve) => {
      const child = spawnOf()(powershellExe(), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, ...extraArgs])
      let stdout = ''
      let stderr = ''
      let settled = false
      const finish = (code: number): void => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve({ code, stdout, stderr })
      }
      const timer = setTimeout(() => {
        try {
          child.kill()
        } catch {
          /* ignore */
        }
        finish(124)
      }, timeoutMs)
      child.stdout?.on('data', (d) => {
        stdout += String(d)
      })
      child.stderr?.on('data', (d) => {
        stderr += String(d)
      })
      child.on('error', () => finish(1))
      child.on('close', (code) => finish(code ?? 1))
    })
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {})
  }
}

/** True when Windows WIC reports a HEIF decoder that handles .heic (cached per process). */
export function probeOsHeicAvailable(): Promise<boolean> {
  if (deps.probe) return deps.probe()
  if (platformOf() !== 'win32' || osForcedOff()) return Promise.resolve(false)
  probeCache ??= (async () => {
    const r = await runPs(HEIC_OS_PROBE_SCRIPT, [], 15_000)
    return r.code === 0 && /\bok\b/i.test(r.stdout)
  })()
  return probeCache
}

/** Decode via Windows HEIF; null when unavailable or the decode failed (caller falls back to libheif). */
export async function decodeHeicViaOs(file: string): Promise<HeicOsDecodeResult | null> {
  if (deps.decode) return deps.decode(file)
  if (platformOf() !== 'win32' || osForcedOff()) return null
  if (!(await probeOsHeicAvailable())) return null
  // WinRT GetFileFromPathAsync needs a native Windows path (backslashes).
  const input = resolve(file)
  const out = join(tmpdir(), `mm-heic-os-${randomBytes(8).toString('hex')}.png`)
  try {
    await fs.writeFile(out, Buffer.alloc(0))
    const r = await runPs(HEIC_OS_DECODE_SCRIPT, ['-InputPath', input, '-OutputPath', out], 120_000)
    const m = /ok w=(\d+) h=(\d+)/i.exec(r.stdout)
    if (r.code !== 0 || !m) return null
    const png = await fs.readFile(out)
    if (png.length < 32) return null
    return { width: Number(m[1]), height: Number(m[2]), png }
  } catch {
    return null
  } finally {
    await fs.unlink(out).catch(() => {})
  }
}
