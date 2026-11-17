/**
 * Data disc burning (files and folders to CD, DVD or Blu-ray) through Windows IMAPI2 (main process; never on the
 * audio thread). Shares the MMBURN child-process runner with the audio CD burner (burnAudioCd.ts).
 *
 * The planner walks the chosen files and folders (symbolic links are skipped, never followed), checks names and
 * sizes and picks the file systems: ISO 9660 + Joliet + UDF so the disc reads everywhere, or UDF only when a file is
 * 4 GiB or larger, a name is longer than Joliet's 64 characters or folders nest deeper than ISO 9660's 8 levels.
 * The script builds the file-system image with IMAPI2FS.MsftFileSystemImage and writes it with
 * MsftDiscFormat2Data. File data is streamed straight from the source files (opened lazily, one at a time; no
 * copies on disk). Only blank media is written and the disc is closed: the burner never erases or appends.
 */
import { promises as fs } from 'node:fs'
import { basename, join } from 'node:path'
import { runBurnScript, type BurnEvent, type BurnRunOptions, type BurnRunResult, type DataBurner } from './burnAudioCd'

/** IMAPI2FS FsiFileSystems flags. */
export const FSI = { iso9660: 1, joliet: 2, udf: 4 } as const
const ALL_FS = FSI.iso9660 | FSI.joliet | FSI.udf

/** Writable disc sizes in 2048-byte sectors (smallest common capacity per kind). */
export const DATA_DISC_SECTORS = { cd: 359_846, dvd: 2_295_104, 'dvd-dl': 4_171_712, bd: 12_219_392, 'bd-dl': 24_438_784 } as const
export type DataDiscKind = keyof typeof DATA_DISC_SECTORS
/** IMAPI_MEDIA_PHYSICAL_TYPE used to size the image when no drive is involved (image mode). */
export const DATA_DISC_MEDIA_TYPE: Record<DataDiscKind, number> = { cd: 2, dvd: 6, 'dvd-dl': 8, bd: 18, 'bd-dl': 18 }

const SECTOR = 2048
const FOUR_GIB = 4 * 1024 * 1024 * 1024
const MAX_ENTRIES = 200_000
/** UDF names hold 127 UTF-16 characters. */
const MAX_NAME = 127
const JOLIET_NAME = 64
const ISO_DEPTH = 8

/** One walked item; `path` is disc-relative with "/" separators. */
export interface DataDiscItem { path: string; src: string; dir: boolean; bytes: number }
export interface DataDiscFile { path: string; src: string; bytes: number }

export interface DataDiscPlan {
  label: string
  /** FsiFileSystems flags. */
  fileSystems: number
  /** Folders to create, parents first, disc-relative with "\" separators. */
  dirs: string[]
  files: DataDiscFile[]
  /** File data in bytes. */
  totalBytes: number
  /** Estimated image size (file data in whole sectors + file-system overhead). */
  estimateBytes: number
  /** Smallest disc kind the image fits on. */
  fits: DataDiscKind
}

export interface DataDiscPlanResult { ok: boolean; problems: string[]; warnings: string[]; plan?: DataDiscPlan }

/** Pure: disc label for ISO 9660/Joliet/UDF (16 characters; letters, digits, space, "_" and "-"). */
export function dataDiscLabel(raw: string | undefined): string {
  const s = (raw ?? '').normalize('NFC').replace(/[^A-Za-z0-9 _-]/g, '_').trim().slice(0, 16).trim()
  return s || 'MONTAGE'
}

/** Pure: plans a data disc from walked items. */
export function planDataDisc(items: DataDiscItem[], label?: string): DataDiscPlanResult {
  const problems: string[] = []
  const warnings: string[] = []
  if (!items.length) return { ok: false, problems: ['Add files or folders to burn.'], warnings }
  const name = dataDiscLabel(label)
  if (label !== undefined && label.trim() && name !== label.trim()) warnings.push(`The disc label is written as "${name}".`)
  const seen = new Set<string>()
  const dirs: string[] = []
  const files: DataDiscFile[] = []
  let udfOnly: string | null = null
  for (const it of items) {
    const parts = it.path.split('/')
    if (parts.some((p) => !p || p === '.' || p === '..' || /[\\:*?"<>|\u0000-\u001f]/.test(p))) { problems.push(`"${it.path}" is not a valid name on a disc.`); continue }
    const key = it.path.toLowerCase()
    if (seen.has(key)) { problems.push(`"${it.path}" is chosen twice. Rename one of them or choose only one.`); continue }
    seen.add(key)
    const long = parts.find((p) => p.length > MAX_NAME)
    if (long) { problems.push(`"${long.slice(0, 40)}..." is longer than ${MAX_NAME} characters.`); continue }
    if (!udfOnly && parts.some((p) => p.length > JOLIET_NAME)) udfOnly = `a name is longer than ${JOLIET_NAME} characters`
    if (!udfOnly && parts.length > ISO_DEPTH) udfOnly = `folders nest deeper than ${ISO_DEPTH} levels`
    const disc = parts.join('\\')
    if (it.dir) dirs.push(disc)
    else {
      if (!udfOnly && it.bytes >= FOUR_GIB) udfOnly = 'a file is 4 GB or larger'
      files.push({ path: disc, src: it.src, bytes: it.bytes })
    }
  }
  // Every file's and folder's parent must be a planned folder (the walker emits them; this guards hand-made input).
  const dirSet = new Set(dirs.map((d) => d.toLowerCase()))
  for (const p of [...dirs, ...files.map((f) => f.path)]) {
    const i = p.lastIndexOf('\\')
    if (i > 0 && !dirSet.has(p.slice(0, i).toLowerCase())) problems.push(`The folder of "${p.replace(/\\/g, '/')}" is missing.`)
  }
  dirs.sort((a, b) => a.split('\\').length - b.split('\\').length || a.localeCompare(b))
  if (!files.length && !problems.length) problems.push('The chosen folders are empty.')
  const totalBytes = files.reduce((s, f) => s + f.bytes, 0)
  const data = files.reduce((s, f) => s + Math.ceil(f.bytes / SECTOR) * SECTOR, 0)
  // Volume descriptors, path tables and UDF structures (measured ~1.15 MiB for a small IMAPI2 image; 2 MiB kept),
  // per folder a UDF file entry + one directory sector per file system, per file a UDF file entry sector + records.
  const estimateBytes = data + 2 * 1024 * 1024 + dirs.length * 4 * SECTOR + files.length * (SECTOR + 3 * 256)
  const fits = (Object.keys(DATA_DISC_SECTORS) as DataDiscKind[]).find((k) => estimateBytes <= DATA_DISC_SECTORS[k] * SECTOR)
  if (!fits) problems.push('The files are larger than a dual-layer Blu-ray disc.')
  if (udfOnly) warnings.push(`The disc uses UDF only because ${udfOnly}; very old players and computers may not read it.`)
  if (problems.length || !fits) return { ok: false, problems, warnings }
  return { ok: true, problems, warnings, plan: { label: name, fileSystems: udfOnly ? FSI.udf : ALL_FS, dirs, files, totalBytes, estimateBytes, fits } }
}

/** Walks the chosen files and folders (each lands at the disc root under its own name). */
export async function walkDataDiscSources(sources: string[]): Promise<{ items: DataDiscItem[]; warnings: string[]; problems: string[] }> {
  const items: DataDiscItem[] = []
  const warnings: string[] = []
  const problems: string[] = []
  let skippedLinks = 0
  let skippedOther = 0
  const visit = async (src: string, disc: string): Promise<void> => {
    if (items.length > MAX_ENTRIES) return
    let st
    try { st = await fs.lstat(src) } catch { problems.push(`"${basename(src)}" cannot be read.`); return }
    if (st.isSymbolicLink()) { skippedLinks++; return }
    if (st.isFile()) { items.push({ path: disc, src, dir: false, bytes: st.size }); return }
    if (!st.isDirectory()) { skippedOther++; return }
    items.push({ path: disc, src, dir: true, bytes: 0 })
    let names: string[]
    try { names = (await fs.readdir(src)).sort((a, b) => a.localeCompare(b)) } catch { problems.push(`The folder "${basename(src)}" cannot be read.`); return }
    for (const n of names) await visit(join(src, n), `${disc}/${n}`)
  }
  for (const s of sources) await visit(s, basename(s))
  if (items.length > MAX_ENTRIES) problems.push(`More than ${MAX_ENTRIES.toLocaleString('en-US')} files and folders were chosen.`)
  if (skippedLinks) warnings.push(`${skippedLinks} shortcut link${skippedLinks === 1 ? ' was' : 's were'} skipped.`)
  if (skippedOther) warnings.push(`${skippedOther} item${skippedOther === 1 ? ' that is not a file was' : 's that are not files were'} skipped.`)
  return { items, warnings, problems }
}

/** Walks and plans the chosen files and folders. */
export async function prepareDataDiscBurn(sources: string[], label?: string): Promise<DataDiscPlanResult> {
  const walk = await walkDataDiscSources(sources)
  const plan = planDataDisc(walk.items, label)
  const problems = [...walk.problems, ...plan.problems]
  const warnings = [...walk.warnings, ...plan.warnings]
  return problems.length ? { ok: false, problems, warnings } : { ok: true, problems, warnings, plan: plan.plan! }
}

export type DataBurnMode =
  | { mode: 'data-drives' }
  /**
   * Builds the file-system image only (no drive): used by tests and as a dry run. With `isoPath` the image is read
   * in full and written there (an ISO file); otherwise it is read and discarded.
   */
  | { mode: 'data-image'; plan: DataDiscPlan; mediaType: number; isoPath?: string }
  | { mode: 'data-burn'; plan: DataDiscPlan; recorderId: string; eject: boolean }

/**
 * Windows PowerShell 5.1 script. Arguments: -PlanPath <json>. The C# part is a lazily opened read-only IStream over
 * one source file; it reports how much file data IMAPI2 has read (one MMBURN progress line per whole percent) and
 * fails the read when a file became shorter than planned.
 */
export const DATA_BURN_SCRIPT = String.raw`param([Parameter(Mandatory=$true)][string]$PlanPath)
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
namespace MmBurnData {
  [ComVisible(true)]
  public sealed class FileRead : IStream {
    public static long TotalBytes;
    public static long TotalRead;
    static int lastPct = -1;
    readonly string path; readonly long length; long pos; FileStream fs;
    public FileRead(string path, long length) { this.path = path; this.length = length; }
    public void Read(byte[] pv, int cb, IntPtr pcbRead) {
      long left = Math.Max(0L, length - pos); int n = (int)Math.Min((long)cb, left); int got = 0;
      if (n > 0) {
        if (fs == null) fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 16);
        fs.Position = pos; while (got < n) { int r = fs.Read(pv, got, n - got); if (r <= 0) break; got += r; }
        if (got < n) throw new COMException("A file became shorter while it was being burned: " + path, unchecked((int)0x8003001E));
      }
      pos += got;
      if (pos >= length && fs != null) { fs.Dispose(); fs = null; }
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
    public void Stat(out System.Runtime.InteropServices.ComTypes.STATSTG pstatstg, int grfStatFlag) {
      pstatstg = new System.Runtime.InteropServices.ComTypes.STATSTG(); pstatstg.type = 2; pstatstg.cbSize = length;
      try {
        long ft = File.GetLastWriteTimeUtc(path).ToFileTimeUtc();
        System.Runtime.InteropServices.ComTypes.FILETIME t = new System.Runtime.InteropServices.ComTypes.FILETIME();
        t.dwLowDateTime = (int)(ft & 0xFFFFFFFFL); t.dwHighDateTime = (int)(ft >> 32);
        pstatstg.mtime = t; pstatstg.ctime = t; pstatstg.atime = t;
      } catch { }
    }
    public void Clone(out IStream ppstm) { FileRead c = new FileRead(path, length); c.pos = pos; ppstm = c; }
    /** Reads a COM stream to its end; writes it to outPath when given. Returns the byte count. */
    public static long Drain(object stream, string outPath) {
      IStream s = (IStream)stream; byte[] buf = new byte[1 << 20]; IntPtr got = Marshal.AllocHGlobal(4); long total = 0;
      FileStream o = string.IsNullOrEmpty(outPath) ? null : new FileStream(outPath, FileMode.CreateNew, FileAccess.Write);
      try { while (true) { s.Read(buf, buf.Length, got); int n = Marshal.ReadInt32(got); if (n <= 0) break; if (o != null) o.Write(buf, 0, n); total += n; } }
      finally { Marshal.FreeHGlobal(got); if (o != null) o.Dispose(); }
      return total;
    }
  }
}
'@
$plan = Get-Content -LiteralPath $PlanPath -Raw -Encoding UTF8 | ConvertFrom-Json
$master = New-Object -ComObject IMAPI2.MsftDiscMaster2
if ($plan.mode -eq 'data-drives') {
  $list = New-Object System.Collections.ArrayList
  if ($master.IsSupportedEnvironment) {
    foreach ($id in $master) {
      $r = New-Object -ComObject IMAPI2.MsftDiscRecorder2
      $r.InitializeDiscRecorder($id)
      $f = New-Object -ComObject IMAPI2.MsftDiscFormat2Data
      $ok = $false; try { $ok = [bool]$f.IsRecorderSupported($r) } catch { }
      $media = 'unknown'; $type = 0; $free = [int64]0
      if ($ok) {
        try {
          if ($f.IsCurrentMediaSupported($r)) {
            $f.Recorder = $r; $type = [int]$f.CurrentPhysicalMediaType
            if ($f.MediaPhysicallyBlank) { $media = 'blank'; $free = [int64]$f.FreeSectorsOnMedia * 2048 } else { $media = 'not-blank' }
          } else { $media = 'none' }
        } catch { $media = 'none' }
      }
      $name = (([string]$r.VendorId).Trim() + ' ' + ([string]$r.ProductId).Trim()).Trim()
      [void]$list.Add(@{ id = [string]$id; name = $name; paths = @($r.VolumePathNames | ForEach-Object { [string]$_ }); data = $ok; media = $media; mediaType = $type; freeBytes = $free })
    }
  }
  Emit @{ phase = 'data-drives'; drives = @($list) }
  exit 0
}
Emit @{ phase = 'preparing' }
$p = $plan.plan
$fmt = $null; $rec = $null
$step = 'image'
$fsi = New-Object -ComObject IMAPI2FS.MsftFileSystemImage
if ($plan.mode -eq 'data-burn') {
  if (-not $master.IsSupportedEnvironment) { Fail 'no-drive' 'Windows reports no disc writer.' }
  $rec = New-Object -ComObject IMAPI2.MsftDiscRecorder2
  try { $rec.InitializeDiscRecorder([string]$plan.recorderId) } catch { Fail 'no-drive' 'The chosen disc writer is not available any more.' }
  $fmt = New-Object -ComObject IMAPI2.MsftDiscFormat2Data
  if (-not $fmt.IsRecorderSupported($rec)) { Fail 'unsupported-drive' 'This drive cannot write data discs.' }
  if (-not $fmt.IsCurrentMediaSupported($rec)) { Fail 'no-media' 'Put a blank CD, DVD or Blu-ray disc in the drive.' }
  $fmt.Recorder = $rec
  $fmt.ClientName = 'Montage Mirage'
  # Physically blank only: on rewritable media (DVD+RW, BD-RE) "heuristically blank" can be true for data Windows does
  # not recognise, which this burn would overwrite. A used rewritable disc must be erased elsewhere first.
  if (-not $fmt.MediaPhysicallyBlank) { Fail 'not-blank' 'The disc in the drive is not blank. Use a blank disc (the burner never erases a disc, including rewritable ones).' }
  $free = [int64]$fmt.FreeSectorsOnMedia * 2048
  if ($free -gt 0 -and [int64]$p.estimateBytes -gt $free) { Fail 'too-big' 'The files do not fit on the disc in the drive.' }
  $fmt.ForceMediaToBeClosed = $true
  $step = 'defaults'
  $fsi.ChooseImageDefaults($rec)
} else {
  $step = 'defaults'
  $fsi.ChooseImageDefaultsForMediaType([int]$plan.mediaType)
  $fsi.FreeMediaBlocks = 0
}
$step = 'file-systems'
$fs = [int]$p.fileSystems -band [int]$fsi.FileSystemsSupported
if ($fs -eq 0) { $fs = 4 }
$fsi.FileSystemsToCreate = $fs
$fsi.VolumeName = [string]$p.label
$dirs = @{ '' = $fsi.Root }
# Directory items are enumerable COM objects: "return ,$d" stops PowerShell from unrolling them into their children.
function DirOf($rel) {
  if ($dirs.ContainsKey($rel)) { return ,$dirs[$rel] }
  $i = $rel.LastIndexOf('\'); $parent = ''; $leaf = $rel
  if ($i -ge 0) { $parent = $rel.Substring(0, $i); $leaf = $rel.Substring($i + 1) }
  $pd = DirOf $parent
  $pd.AddDirectory($leaf)
  $d = $pd.Item($leaf)
  $dirs[$rel] = $d
  return ,$d
}
foreach ($d in @($p.dirs)) { if ($d) { $step = "folder $d"; [void](DirOf ([string]$d)) } }
$total = [int64]0
foreach ($f in @($p.files)) { $total += [int64]$f.bytes }
[MmBurnData.FileRead]::TotalBytes = $total
foreach ($f in @($p.files)) {
  $rel = [string]$f.path
  $step = "file $rel"
  $len = (Get-Item -LiteralPath ([string]$f.src) -Force).Length
  if ([int64]$len -ne [int64]$f.bytes) { Fail 'changed' ('A file changed after it was chosen: ' + $rel.Replace('\', '/') + '. Choose the files again.') }
  $i = $rel.LastIndexOf('\'); $parent = ''; $leaf = $rel
  if ($i -ge 0) { $parent = $rel.Substring(0, $i); $leaf = $rel.Substring($i + 1) }
  $s = New-Object MmBurnData.FileRead -ArgumentList ([string]$f.src), ([int64]$f.bytes)
  (DirOf $parent).AddFile($leaf, $s)
}
$step = 'result-image'
$res = $fsi.CreateResultImage()
if ($plan.mode -eq 'data-image') {
  $step = 'read-image'
  $out = ''; if ($plan.isoPath) { $out = [string]$plan.isoPath }
  [void][MmBurnData.FileRead]::Drain($res.ImageStream, $out)
  Emit @{ phase = 'data-image'; blocks = [int64]$res.TotalBlocks; blockSize = [int]$res.BlockSize; fileSystems = $fs }
  Emit @{ phase = 'done' }
  exit 0
}
$step = 'write'
Emit @{ phase = 'writing' }
try { $fmt.Write($res.ImageStream) } finally { Emit @{ phase = 'finishing' } }
if ($plan.eject) { try { $rec.EjectMedia() } catch { } }
Emit @{ phase = 'done' }
exit 0
} catch {
  $hr = ''; if ($_.Exception.HResult) { $hr = ('0x{0:X8}' -f $_.Exception.HResult) }
  Emit @{ phase = 'error'; code = $hr; message = [string]$_.Exception.Message; step = $step }
  exit 1
}
`

const dataOpts = (opts: BurnRunOptions): BurnRunOptions => ({ ...opts, script: DATA_BURN_SCRIPT, noun: 'disc burner' })

/** Runs the data-disc script for one mode. Windows only. */
export function runDataBurnScript(mode: DataBurnMode, opts: BurnRunOptions = {}): Promise<BurnRunResult> {
  return runBurnScript(mode, dataOpts(opts))
}

/** Lists disc writers with the inserted disc's kind and free space (read-only query; nothing is written). */
export async function listDataBurners(opts: BurnRunOptions = {}): Promise<{ ok: boolean; drives: DataBurner[]; error?: string }> {
  const r = await runDataBurnScript({ mode: 'data-drives' }, { timeoutMs: 30_000, ...opts })
  const ev = r.events.find((e): e is Extract<BurnEvent, { phase: 'data-drives' }> => e.phase === 'data-drives')
  return ev ? { ok: true, drives: ev.drives } : { ok: false, drives: [], error: r.error ?? 'Windows did not list the disc writers.' }
}

/** Writes the planned disc as an ISO image file (no drive needed). The target must not exist yet. */
export async function writeDataDiscIso(plan: DataDiscPlan, isoPath: string, opts: BurnRunOptions = {}): Promise<BurnRunResult> {
  return runDataBurnScript({ mode: 'data-image', plan, mediaType: DATA_DISC_MEDIA_TYPE[plan.fits], isoPath }, { timeoutMs: 600_000, ...opts })
}

let burning = false

/** Walks, plans and burns the chosen files and folders to a blank disc. One burn at a time per app. */
export async function burnDataDisc(sources: string[], recorderId: string, opts: BurnRunOptions & { eject?: boolean; label?: string } = {}): Promise<BurnRunResult & { warnings: string[] }> {
  if (burning) return { ok: false, events: [], warnings: [], error: 'A disc is already being burned.' }
  burning = true
  try {
    const prep = await prepareDataDiscBurn(sources, opts.label)
    if (!prep.ok || !prep.plan) return { ok: false, events: [], warnings: prep.warnings, error: prep.problems[0] ?? 'These files cannot be burned.' }
    if (!recorderId || recorderId.length > 512) return { ok: false, events: [], warnings: prep.warnings, error: 'Choose a disc writer.' }
    const r = await runDataBurnScript({ mode: 'data-burn', plan: prep.plan, recorderId, eject: opts.eject !== false }, opts)
    return { ...r, warnings: prep.warnings }
  } finally {
    burning = false
  }
}
