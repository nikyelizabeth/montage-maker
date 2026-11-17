/**
 * Audio CD burning through Windows IMAPI2 (main process; never on the audio thread).
 *
 * Input is a CD image already written and verified by ddpCdImage.ts (`<base>.bin` + `<base>.cue`). The burn is
 * disc-at-once through IMAPI2's raw CD path (MsftRawCDImageCreator + MsftDiscFormat2RawCD), so tracks play gapless
 * exactly as laid out. IMAPI2 places track 1 after the standard 2 s pregap and has no API for INDEX 00 marks or
 * CD-Text, so:
 *  - each track runs from its INDEX 01 to the next track's INDEX 01 (a gap's silence plays at the end of the
 *    previous track; the total running time is unchanged),
 *  - an image with audio hidden before track 1 is refused (it would be lost), a longer silent first pregap is
 *    burned as 2 s,
 *  - ISRC codes and the UPC/EAN catalog number are written (subcode Q); CD-Text is not.
 *
 * The COM work runs in a short-lived Windows PowerShell child (no native addon). The script and the plan are
 * written to a fresh temp folder; the child prints one `MMBURN <json>` line per event. Track audio is fed to IMAPI2
 * through a read-only stream over a byte range of the BIN (no per-track copies on disk). Only blank media is
 * written: the burner never erases a disc.
 */
import { spawn as nodeSpawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { CD_FRAMES_PER_SECOND, CD_MIN_FIRST_PREGAP_FRAMES, CD_SECTOR_BYTES, normalizeUpc, parseCueSheet, type ParsedCue } from '../shared/music/cdMaster'
import { verifyCdImage } from './ddpCdImage'

/** One track as IMAPI2 receives it: a byte range of the BIN (whole 2352-byte sectors). */
export interface BurnTrack { number: number; offset: number; bytes: number; isrc?: string }

export interface BurnPlan {
  bin: string
  tracks: BurnTrack[]
  /** 13-digit UPC/EAN (CUE CATALOG) or undefined. */
  catalog?: string
  /** Sectors from track 1's INDEX 01 to the end (the disc's programme length after the 2 s pregap). */
  sectors: number
}

export interface BurnPlanResult { ok: boolean; problems: string[]; warnings: string[]; plan?: BurnPlan }

/**
 * Pure: maps a parsed CUE + BIN size to IMAPI2 tracks. `pregapSilent` says whether the BIN bytes before track 1's
 * INDEX 01 are all zero (hidden audio there cannot be burned through IMAPI2).
 */
export function planAudioCdBurn(cue: ParsedCue, bin: string, binBytes: number, pregapSilent: boolean): BurnPlanResult {
  const problems: string[] = []
  const warnings: string[] = []
  const totalSectors = Math.floor(binBytes / CD_SECTOR_BYTES)
  if (binBytes % CD_SECTOR_BYTES !== 0) problems.push('The image is not a whole number of CD sectors.')
  if (cue.tracks.length < 1 || cue.tracks.length > 99) problems.push('The CUE sheet must list 1 to 99 tracks.')
  if (problems.length) return { ok: false, problems, warnings }
  const first = cue.tracks[0]!.index01
  if (!pregapSilent) problems.push('This image has audio hidden before track 1. The CD burner cannot write it; burn the BIN/CUE with a disc-at-once tool instead.')
  else if (first > CD_MIN_FIRST_PREGAP_FRAMES) warnings.push(`Track 1's pregap is burned as 2 seconds (the image has ${(first / CD_FRAMES_PER_SECOND).toFixed(2)} s of silence).`)
  if (cue.tracks.some((t) => t.index00 !== null && t.number > 1)) warnings.push('Gaps are burned as silence at the end of the previous track (no INDEX 00 marks).')
  const tracks: BurnTrack[] = cue.tracks.map((t, i) => {
    const end = i + 1 < cue.tracks.length ? cue.tracks[i + 1]!.index01 : totalSectors
    const isrc = t.isrc && /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(t.isrc) ? t.isrc : undefined
    return { number: t.number, offset: t.index01 * CD_SECTOR_BYTES, bytes: Math.max(0, end - t.index01) * CD_SECTOR_BYTES, ...(isrc ? { isrc } : {}) }
  })
  tracks.forEach((t) => { if (t.bytes < 4 * CD_FRAMES_PER_SECOND * CD_SECTOR_BYTES) problems.push(`Track ${t.number} is shorter than 4 seconds.`) })
  const catalog = cue.catalog ? normalizeUpc(cue.catalog) ?? undefined : undefined
  if (cue.catalog && !catalog) problems.push('The catalog number (UPC/EAN) is not valid.')
  if (problems.length) return { ok: false, problems, warnings }
  return { ok: true, problems, warnings, plan: { bin, tracks, ...(catalog ? { catalog } : {}), sectors: totalSectors - first } }
}

/** Reads, verifies (structure + MD5 list) and plans a written image for burning. */
export async function prepareAudioCdBurn(cuePath: string): Promise<BurnPlanResult> {
  const verify = await verifyCdImage(cuePath)
  if (!verify.ok) return { ok: false, problems: verify.problems.length ? verify.problems : ['The image did not pass its check.'], warnings: [] }
  const cue = parseCueSheet(await fs.readFile(cuePath, 'utf8'))
  const bin = join(dirname(cuePath), cue.file!)
  const size = (await fs.stat(bin)).size
  const pregapBytes = Math.min(size, Math.max(0, cue.tracks[0]?.index01 ?? 0) * CD_SECTOR_BYTES)
  let silent = true
  const fh = await fs.open(bin, 'r')
  try {
    const buf = Buffer.alloc(1 << 16)
    for (let pos = 0; pos < pregapBytes && silent; pos += buf.length) {
      const { bytesRead } = await fh.read(buf, 0, Math.min(buf.length, pregapBytes - pos), pos)
      for (let i = 0; i < bytesRead; i++) if (buf[i] !== 0) { silent = false; break }
      if (bytesRead === 0) break
    }
  } finally {
    await fh.close()
  }
  return planAudioCdBurn(cue, bin, size, silent)
}

// ---------------------------------------------------------------------------------------------------------------
// IMAPI2 child process

/** IMAPI_FORMAT2_RAW_CD_DATA_SECTOR_TYPE: P-W raw subcode first, PQ-only second (cooked is not used). */
export const RAW_CD_SECTOR_TYPES = { raw: 3, pqOnly: 1 } as const

export interface CdBurner {
  /** IMAPI2 unique recorder id (opaque string). */
  id: string
  name: string
  /** Drive letters, e.g. "E:\\". */
  paths: string[]
  /** The drive can write audio CDs disc-at-once (raw mode). */
  rawCd: boolean
  /** 'blank' = a blank writable CD is inserted; 'not-blank' = a disc that already holds data; 'none' = no usable disc. */
  media: 'blank' | 'not-blank' | 'none' | 'unknown'
}

/** A disc writer as the data-disc script reports it (burnDataDisc.ts). */
export interface DataBurner {
  id: string
  name: string
  paths: string[]
  /** The drive can write data discs (IMAPI2 MsftDiscFormat2Data). */
  data: boolean
  /** 'blank' = blank writable disc inserted; 'not-blank' = it already holds data; 'none' = no usable disc. */
  media: 'blank' | 'not-blank' | 'none' | 'unknown'
  /** IMAPI_MEDIA_PHYSICAL_TYPE of the inserted disc (0 = unknown). */
  mediaType: number
  /** Free bytes on the inserted disc (2048-byte sectors), 0 when unknown. */
  freeBytes: number
}

export type BurnEvent =
  | { phase: 'drives'; drives: CdBurner[] }
  | { phase: 'data-drives'; drives: DataBurner[] }
  /** Data image mode only: the file-system image built without a drive. */
  | { phase: 'data-image'; blocks: number; blockSize: number; fileSystems: number }
  | { phase: 'preparing' | 'writing' | 'finishing' }
  /** Share of the image's audio IMAPI2 has read so far, 0..100. */
  | { phase: 'progress'; percent: number }
  /** Image mode only: the result image built without a drive (sectors from LBA 0 to the lead-out). */
  | { phase: 'image'; startOfLeadout: number; imageBytes: number; readBytes: number; sectorType: number }
  | { phase: 'done' }
  /** `step` names the IMAPI2 call that failed (diagnostics for the report/log, not shown as the message). */
  | { phase: 'error'; message: string; code?: string; step?: string }

export type BurnMode =
  | { mode: 'drives' }
  /** Builds the IMAPI2 result image only (no drive, nothing written): used by tests and as a dry run. */
  | { mode: 'image'; plan: BurnPlan }
  | { mode: 'burn'; plan: BurnPlan; recorderId: string; eject: boolean }

/**
 * Windows PowerShell 5.1 script. Arguments: -PlanPath <json>. The C# part is a read-only IStream over a file range;
 * it also reports how much audio IMAPI2 has read (one MMBURN progress line per whole percent).
 */
export const BURN_SCRIPT = String.raw`param([Parameter(Mandatory=$true)][string]$PlanPath)
$ErrorActionPreference = 'Stop'
function Emit($o) { [Console]::Out.WriteLine('MMBURN ' + ($o | ConvertTo-Json -Compress -Depth 6)); [Console]::Out.Flush() }
function Fail($code, $message) { Emit @{ phase = 'error'; code = $code; message = $message }; exit 2 }
$step = 'start'
try {
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
namespace MmBurn {
  [ComVisible(true)]
  public sealed class RangeStream : IStream {
    public static long TotalBytes;
    public static long TotalRead;
    static int lastPct = -1;
    readonly string path; readonly long start; readonly long length; long pos; FileStream fs;
    public RangeStream(string path, long start, long length) { this.path = path; this.start = start; this.length = length; fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 16); }
    public void Read(byte[] pv, int cb, IntPtr pcbRead) {
      long left = Math.Max(0L, length - pos); int n = (int)Math.Min((long)cb, left); int got = 0;
      if (n > 0) { fs.Position = start + pos; while (got < n) { int r = fs.Read(pv, got, n - got); if (r <= 0) break; got += r; } }
      pos += got;
      if (pcbRead != IntPtr.Zero) Marshal.WriteInt32(pcbRead, got);
      TotalRead += got;
      if (TotalBytes > 0) { int pct = (int)Math.Min(100L, TotalRead * 100L / TotalBytes); if (pct != lastPct) { lastPct = pct; Console.Out.WriteLine("MMBURN {\"phase\":\"progress\",\"percent\":" + pct + "}"); Console.Out.Flush(); } }
    }
    public void Write(byte[] pv, int cb, IntPtr pcbWritten) { throw new COMException("read only", unchecked((int)0x80030005)); }
    public void Seek(long dlibMove, int dwOrigin, IntPtr plibNewPosition) {
      long b = dwOrigin == 0 ? 0 : dwOrigin == 1 ? pos : length; long np = b + dlibMove;
      if (np < 0) throw new COMException("seek before start", unchecked((int)0x80030019));
      pos = np; if (plibNewPosition != IntPtr.Zero) Marshal.WriteInt64(plibNewPosition, pos);
    }
    public void SetSize(long libNewSize) { throw new COMException("read only", unchecked((int)0x80030005)); }
    public void CopyTo(IStream pstm, long cb, IntPtr pcbRead, IntPtr pcbWritten) { throw new COMException("not implemented", unchecked((int)0x80004001)); }
    public void Commit(int grfCommitFlags) { }
    public void Revert() { }
    public void LockRegion(long libOffset, long cb, int dwLockType) { throw new COMException("not implemented", unchecked((int)0x80030001)); }
    public void UnlockRegion(long libOffset, long cb, int dwLockType) { throw new COMException("not implemented", unchecked((int)0x80030001)); }
    public void Stat(out System.Runtime.InteropServices.ComTypes.STATSTG pstatstg, int grfStatFlag) { pstatstg = new System.Runtime.InteropServices.ComTypes.STATSTG(); pstatstg.type = 2; pstatstg.cbSize = length; }
    public void Clone(out IStream ppstm) { RangeStream c = new RangeStream(path, start, length); c.pos = pos; ppstm = c; }
    public static long SizeOf(object stream) { System.Runtime.InteropServices.ComTypes.STATSTG st; ((IStream)stream).Stat(out st, 1); return st.cbSize; }
  }
}
'@
$plan = Get-Content -LiteralPath $PlanPath -Raw -Encoding UTF8 | ConvertFrom-Json
$master = New-Object -ComObject IMAPI2.MsftDiscMaster2
if ($plan.mode -eq 'drives') {
  $list = New-Object System.Collections.ArrayList
  if ($master.IsSupportedEnvironment) {
    foreach ($id in $master) {
      $r = New-Object -ComObject IMAPI2.MsftDiscRecorder2
      $r.InitializeDiscRecorder($id)
      $f = New-Object -ComObject IMAPI2.MsftDiscFormat2RawCD
      $raw = $false; try { $raw = [bool]$f.IsRecorderSupported($r) } catch { }
      $media = 'unknown'
      if ($raw) {
        try {
          if ($f.IsCurrentMediaSupported($r)) { $f.Recorder = $r; if ($f.MediaPhysicallyBlank) { $media = 'blank' } else { $media = 'not-blank' } } else { $media = 'none' }
        } catch { $media = 'none' }
      }
      $name = (([string]$r.VendorId).Trim() + ' ' + ([string]$r.ProductId).Trim()).Trim()
      [void]$list.Add(@{ id = [string]$id; name = $name; paths = @($r.VolumePathNames | ForEach-Object { [string]$_ }); rawCd = $raw; media = $media })
    }
  }
  Emit @{ phase = 'drives'; drives = @($list) }
  exit 0
}
Emit @{ phase = 'preparing' }
$fmt = $null; $rec = $null; $sectorType = 3
if ($plan.mode -eq 'burn') {
  if (-not $master.IsSupportedEnvironment) { Fail 'no-drive' 'Windows reports no CD writer.' }
  $rec = New-Object -ComObject IMAPI2.MsftDiscRecorder2
  try { $rec.InitializeDiscRecorder([string]$plan.recorderId) } catch { Fail 'no-drive' 'The chosen CD writer is not available any more.' }
  $fmt = New-Object -ComObject IMAPI2.MsftDiscFormat2RawCD
  if (-not $fmt.IsRecorderSupported($rec)) { Fail 'unsupported-drive' 'This drive cannot write audio CDs disc-at-once.' }
  if (-not $fmt.IsCurrentMediaSupported($rec)) { Fail 'no-media' 'Put a blank CD-R in the drive.' }
  $fmt.Recorder = $rec
  $fmt.ClientName = 'Montage Mirage'
  if (-not $fmt.MediaPhysicallyBlank) { Fail 'not-blank' 'The disc in the drive is not blank. Use a blank CD-R (the burner never erases a disc).' }
  $types = @($fmt.SupportedSectorTypes | ForEach-Object { [int]$_ })
  if ($types -contains 3) { $sectorType = 3 } elseif ($types -contains 1) { $sectorType = 1 } else { Fail 'unsupported-drive' 'This drive does not offer a raw audio write mode.' }
}
$step = 'creator'
$creator = New-Object -ComObject IMAPI2.MsftRawCDImageCreator
$step = 'sector-type'
$creator.ResultingImageType = $sectorType
$step = 'gapless'
$creator.DisableGaplessAudio = $false
$step = 'catalog'
if ($plan.plan.catalog) { $creator.MediaCatalogNumber = [string]$plan.plan.catalog }
$total = [int64]0
foreach ($t in $plan.plan.tracks) { $total += [int64]$t.bytes }
[MmBurn.RangeStream]::TotalBytes = $total
foreach ($t in $plan.plan.tracks) {
  $s = New-Object MmBurn.RangeStream -ArgumentList ([string]$plan.plan.bin), ([int64]$t.offset), ([int64]$t.bytes)
  $step = "track $($t.number)"
  $idx = $creator.AddTrack(0, $s)
  if ($t.isrc) {
    $step = "trackinfo $($t.number) idx=$idx"
    $info = $creator.TrackInfo($idx)
    $step = "isrc $($t.number) first=$($info.StartingLba) n=$($info.TrackNumber)"
    $isrc = [string]$t.isrc
    try { $info.ISRC = $isrc } catch { $info.ISRC = $isrc.Substring(0, 2) + '-' + $isrc.Substring(2, 3) + '-' + $isrc.Substring(5, 2) + '-' + $isrc.Substring(7, 5) }
  }
}
$step = 'result-image'
$image = $creator.CreateResultImage()
$leadout = [int]$creator.StartOfLeadout
if ($plan.mode -eq 'image') {
  Emit @{ phase = 'image'; startOfLeadout = $leadout; imageBytes = [MmBurn.RangeStream]::SizeOf($image); readBytes = [MmBurn.RangeStream]::TotalRead; sectorType = $sectorType }
  exit 0
}
try { $limit = [int]$fmt.LastPossibleStartOfLeadout; if ($limit -gt 0 -and $leadout -gt $limit) { Fail 'too-long' 'The album is too long for the disc in the drive.' } } catch { }
Emit @{ phase = 'writing' }
$fmt.PrepareMedia()
try { $fmt.WriteMedia($image) } finally { Emit @{ phase = 'finishing' }; try { $fmt.ReleaseMedia() } catch { } }
if ($plan.eject) { try { $rec.EjectMedia() } catch { } }
Emit @{ phase = 'done' }
exit 0
} catch {
  $hr = ''; if ($_.Exception.HResult) { $hr = ('0x{0:X8}' -f $_.Exception.HResult) }
  Emit @{ phase = 'error'; code = $hr; message = [string]$_.Exception.Message; step = $step }
  exit 1
}
`

/** Parses one stdout line; null when it is not an MMBURN event. */
export function parseBurnLine(line: string): BurnEvent | null {
  const m = /^MMBURN (\{.*\})\s*$/.exec(line.trim())
  if (!m) return null
  let o: Record<string, unknown>
  try { o = JSON.parse(m[1]!) as Record<string, unknown> } catch { return null }
  const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : x ? [x] : [])
  switch (o['phase']) {
    case 'drives':
      return {
        phase: 'drives',
        drives: list(o['drives']).map((d) => {
          const r = d as Record<string, unknown>
          const media = ['blank', 'not-blank', 'none'].includes(String(r['media'])) ? (String(r['media']) as CdBurner['media']) : 'unknown'
          return { id: String(r['id'] ?? ''), name: String(r['name'] ?? '') || 'CD writer', paths: list(r['paths']).map(String), rawCd: r['rawCd'] === true, media }
        }).filter((d) => d.id)
      }
    case 'data-drives':
      return {
        phase: 'data-drives',
        drives: list(o['drives']).map((d) => {
          const r = d as Record<string, unknown>
          const media = ['blank', 'not-blank', 'none'].includes(String(r['media'])) ? (String(r['media']) as DataBurner['media']) : 'unknown'
          const num = (x: unknown): number => (Number.isFinite(Number(x)) && Number(x) > 0 ? Math.floor(Number(x)) : 0)
          return { id: String(r['id'] ?? ''), name: String(r['name'] ?? '') || 'Disc writer', paths: list(r['paths']).map(String), data: r['data'] === true, media, mediaType: num(r['mediaType']), freeBytes: num(r['freeBytes']) }
        }).filter((d) => d.id)
      }
    case 'data-image':
      return { phase: 'data-image', blocks: Number(o['blocks']), blockSize: Number(o['blockSize']), fileSystems: Number(o['fileSystems']) }
    case 'preparing': case 'writing': case 'finishing': case 'done':
      return { phase: o['phase'] }
    case 'progress': {
      const p = Number(o['percent'])
      return Number.isFinite(p) ? { phase: 'progress', percent: Math.max(0, Math.min(100, Math.round(p))) } : null
    }
    case 'image':
      return { phase: 'image', startOfLeadout: Number(o['startOfLeadout']), imageBytes: Number(o['imageBytes']), readBytes: Number(o['readBytes']), sectorType: Number(o['sectorType']) }
    case 'error':
      return { phase: 'error', message: String(o['message'] ?? 'The CD burner stopped.') || 'The CD burner stopped.', ...(o['code'] ? { code: String(o['code']) } : {}), ...(o['step'] ? { step: String(o['step']) } : {}) }
    default:
      return null
  }
}

/** Minimal child-process surface (tests inject a fake). */
export interface BurnChild {
  stdout: { on(ev: 'data', fn: (b: Buffer | string) => void): unknown }
  stderr: { on(ev: 'data', fn: (b: Buffer | string) => void): unknown }
  on(ev: 'close', fn: (code: number | null) => void): unknown
  on(ev: 'error', fn: (err: Error) => void): unknown
  kill(): unknown
}
export type BurnSpawn = (exe: string, args: string[]) => BurnChild

export interface BurnRunOptions {
  onEvent?: (e: BurnEvent) => void
  spawn?: BurnSpawn
  /** Folder for the script + plan; a fresh temp folder by default (removed afterwards). */
  workDir?: string
  /** Kills the child; refused (ignored) once the disc is being written, which would ruin the disc. */
  signal?: AbortSignal
  timeoutMs?: number
  /** PowerShell script to run (default BURN_SCRIPT, the audio CD script); it must speak the MMBURN protocol. */
  script?: string
  /** What the messages call the burner (default "CD burner"). */
  noun?: string
}

export interface BurnRunResult { ok: boolean; events: BurnEvent[]; error?: string; code?: string; cancelled?: boolean }

const powershellExe = (): string => join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')

/** Runs the IMAPI2 script for one mode. Windows only (other platforms get a clear refusal). */
export async function runBurnScript(mode: BurnMode | { mode: string }, opts: BurnRunOptions = {}): Promise<BurnRunResult> {
  const noun = opts.noun ?? 'CD burner'
  if (!opts.spawn && process.platform !== 'win32') return { ok: false, events: [], error: 'Burning discs needs Windows.' }
  const own = !opts.workDir
  const dir = opts.workDir ?? (await fs.mkdtemp(join(tmpdir(), 'mm-burn-')))
  const script = join(dir, 'burn.ps1')
  const planPath = join(dir, 'plan.json')
  await fs.writeFile(script, `\ufeff${opts.script ?? BURN_SCRIPT}`, 'utf8')
  await fs.writeFile(planPath, JSON.stringify(mode), 'utf8')
  const spawn: BurnSpawn = opts.spawn ?? ((exe, args) => nodeSpawn(exe, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }))
  const events: BurnEvent[] = []
  let writing = false
  try {
    return await new Promise<BurnRunResult>((resolve) => {
      const child = spawn(powershellExe(), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-PlanPath', planPath])
      let buf = ''
      let stderr = ''
      let cancelled = false
      let settled = false
      let timedOut = false
      const finish = (r: BurnRunResult): void => { if (!settled) { settled = true; clearTimeout(timer); opts.signal?.removeEventListener('abort', onAbort); resolve(r) } }
      const onAbort = (): void => { if (!writing) { cancelled = true; child.kill() } }
      opts.signal?.addEventListener('abort', onAbort)
      if (opts.signal?.aborted) onAbort()
      // Writing a CD takes minutes at most; the timeout only guards a hung child before writing starts.
      const timer = setTimeout(() => { if (!writing) { timedOut = true; child.kill() } }, opts.timeoutMs ?? 120_000)
      const take = (line: string): void => {
        const ev = parseBurnLine(line)
        if (!ev) return
        if (ev.phase === 'writing') { writing = true; clearTimeout(timer) }
        events.push(ev)
        opts.onEvent?.(ev)
      }
      child.stdout.on('data', (b) => {
        buf += b.toString()
        let nl: number
        while ((nl = buf.indexOf('\n')) >= 0) { take(buf.slice(0, nl)); buf = buf.slice(nl + 1) }
      })
      child.stderr.on('data', (b) => { if (stderr.length < 4000) stderr += b.toString() })
      child.on('error', (err) => finish({ ok: false, events, error: `Windows PowerShell could not start (${err.message}).` }))
      child.on('close', (code) => {
        if (buf) take(buf)
        const err = events.find((e): e is Extract<BurnEvent, { phase: 'error' }> => e.phase === 'error')
        if (cancelled) finish({ ok: false, events, cancelled: true, error: 'Cancelled before writing started.' })
        else if (timedOut) finish({ ok: false, events, error: `The ${noun} did not answer in time.` })
        else if (err) finish({ ok: false, events, error: err.message, ...(err.code ? { code: err.code } : {}) })
        else if (code !== 0) finish({ ok: false, events, error: stderr.trim().split(/\r?\n/)[0] || `The ${noun} stopped (exit ${code ?? 'killed'}).` })
        else finish({ ok: true, events })
      })
    })
  } finally {
    if (own) await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}

/** Lists CD writers (read-only query; nothing is locked or written). */
export async function listCdBurners(opts: BurnRunOptions = {}): Promise<{ ok: boolean; drives: CdBurner[]; error?: string }> {
  const r = await runBurnScript({ mode: 'drives' }, { timeoutMs: 30_000, ...opts })
  const ev = r.events.find((e): e is Extract<BurnEvent, { phase: 'drives' }> => e.phase === 'drives')
  return ev ? { ok: true, drives: ev.drives } : { ok: false, drives: [], error: r.error ?? 'Windows did not list the CD writers.' }
}

let burning = false

/** Verifies, plans and burns one image to a blank disc. One burn at a time per app. */
export async function burnAudioCd(cuePath: string, recorderId: string, opts: BurnRunOptions & { eject?: boolean } = {}): Promise<BurnRunResult & { warnings: string[] }> {
  if (burning) return { ok: false, events: [], warnings: [], error: 'A CD is already being burned.' }
  burning = true
  try {
    const prep = await prepareAudioCdBurn(cuePath)
    if (!prep.ok || !prep.plan) return { ok: false, events: [], warnings: prep.warnings, error: prep.problems[0] ?? 'The image cannot be burned.' }
    if (!recorderId || recorderId.length > 512) return { ok: false, events: [], warnings: prep.warnings, error: 'Choose a CD writer.' }
    const r = await runBurnScript({ mode: 'burn', plan: prep.plan, recorderId, eject: opts.eject !== false }, opts)
    return { ...r, warnings: prep.warnings }
  } finally {
    burning = false
  }
}
