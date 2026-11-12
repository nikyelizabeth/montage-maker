import { deflateRawSync } from 'node:zlib'
import { readFileSync, statSync } from 'node:fs'
import { basename } from 'node:path'
import { redactText, redactValue, type LogValue } from '../shared/logRedact'

/**
 * "Report a problem" bundle (PQ-1 cp4). Builds a reviewable list of files, shows exactly what is inside, and writes a
 * .zip only when the user saves it. Nothing here touches a network. Log lines are already redacted when written; they
 * are redacted again here so a log from an older build can never leak into a bundle. Pure functions: the caller supplies
 * versions, the hardware register, the log file paths and any allowed crash dumps.
 */
export interface BundleEntry {
  name: string
  /** Text entries are shown in full in the preview; binary entries (crash dumps) show name and size only. */
  text?: string
  data?: Buffer
  bytes: number
}

export interface BundleInput {
  versions: Record<string, string | number | boolean | null | undefined>
  hardware: unknown
  logFiles: string[]
  /** Native dumps; the caller passes none for protected or locked data folders. */
  dumpFiles: string[]
  now?: number
  /** "Send feedback" (PQ-6): the user's note and where they were. The screenshot is present only when the user ticked it and the profile allows it. */
  feedback?: FeedbackInput
}

export interface FeedbackInput {
  note: string
  /** Workspace / page name, e.g. "montage". Redacted and shortened. */
  workspace: string
  screenshotPng?: Buffer | null
}

export const MAX_NOTE_CHARS = 4000
export const MAX_SCREENSHOT_BYTES = 6 * 1024 * 1024
export const MAX_LOG_BYTES = 256 * 1024
export const MAX_DUMPS = 3
export const MAX_DUMP_BYTES = 8 * 1024 * 1024

const safeName = (n: string): string => n.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 60) || 'file'

function readText(path: string, max: number): string {
  try {
    const buf = readFileSync(path)
    return (buf.length > max ? buf.subarray(buf.length - max) : buf).toString('utf8')
  } catch {
    return ''
  }
}

/** Builds the entries in a fixed order so the preview and the saved zip are identical. */
export function buildBundleEntries(input: BundleInput): BundleEntry[] {
  const out: BundleEntry[] = []
  const add = (name: string, text: string): void => {
    out.push({ name, text, bytes: Buffer.byteLength(text) })
  }
  const fb = input.feedback
  add('README.txt', [
    fb ? 'Montage Maker feedback' : 'Montage Maker diagnostics report',
    'Made on this computer. Nothing was uploaded. You decide whether to share this file.',
    fb
      ? 'It holds your note, the workspace you were in, versions, a hardware summary, and a short redacted event log' + (fb.screenshotPng ? ', plus the screenshot you chose to include.' : '. No screenshot, media, project text, file names or keys.')
      : 'It holds versions, a hardware summary, and a short redacted event log. No media, project text, file names or keys.',
    `Created: ${new Date(input.now ?? Date.now()).toISOString()}`
  ].join('\n') + '\n')
  if (fb) {
    // The note is the user's own words, but paths, addresses and tokens in it are still redacted.
    const note = redactText(fb.note.slice(0, MAX_NOTE_CHARS), { protectedProfile: true, maxLength: MAX_NOTE_CHARS })
    const ws = redactText(fb.workspace.slice(0, 40), { protectedProfile: true, maxLength: 40 })
    add('feedback.txt', `Workspace: ${ws}\n\n${note}\n`)
    if (fb.screenshotPng && fb.screenshotPng.length > 0 && fb.screenshotPng.length <= MAX_SCREENSHOT_BYTES) {
      out.push({ name: 'screenshot.png', data: fb.screenshotPng, bytes: fb.screenshotPng.length })
    }
  }
  add('versions.json', JSON.stringify(redactValue(input.versions as LogValue, { protectedProfile: true }), null, 2))
  add('hardware.json', JSON.stringify(redactValue(input.hardware as LogValue, { protectedProfile: true }), null, 2))
  for (const f of input.logFiles) {
    const text = readText(f, MAX_LOG_BYTES)
      .split('\n')
      .map((l) => (l ? redactText(l, { protectedProfile: true, maxLength: 8192 }) : l))
      .join('\n')
    add(`logs/${safeName(basename(f))}`, text)
  }
  for (const f of input.dumpFiles.slice(0, MAX_DUMPS)) {
    try {
      const st = statSync(f)
      if (st.size > MAX_DUMP_BYTES) continue
      const data = readFileSync(f)
      out.push({ name: `dumps/${safeName(basename(f))}`, data, bytes: data.length })
    } catch {
      // unreadable dump is simply left out
    }
  }
  return out
}

/** What the preview dialog shows: every entry name and size; text entries in full. */
export function bundlePreview(entries: BundleEntry[]): { name: string; bytes: number; text?: string; binary: boolean }[] {
  return entries.map((e) => ({ name: e.name, bytes: e.bytes, binary: !e.text && !!e.data, ...(e.text !== undefined ? { text: e.text } : {}) }))
}

let table: Uint32Array | null = null
export function crc32(buf: Uint8Array): number {
  if (!table) {
    table = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      table[n] = c >>> 0
    }
  }
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** Minimal ZIP writer (deflate, no zip64; the bundle is small and capped). */
export function zipEntries(entries: BundleEntry[], now = Date.now()): Buffer {
  const d = new Date(now)
  const dosTime = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff
  const dosDate = ((((d.getFullYear() - 1980) & 0x7f) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const e of entries) {
    const raw = e.data ?? Buffer.from(e.text ?? '', 'utf8')
    const comp = deflateRawSync(raw)
    const name = Buffer.from(e.name, 'utf8')
    const crc = crc32(raw)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(0x0800, 6)
    lh.writeUInt16LE(8, 8)
    lh.writeUInt16LE(dosTime, 10)
    lh.writeUInt16LE(dosDate, 12)
    lh.writeUInt32LE(crc, 14)
    lh.writeUInt32LE(comp.length, 18)
    lh.writeUInt32LE(raw.length, 22)
    lh.writeUInt16LE(name.length, 26)
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0)
    ch.writeUInt16LE(20, 4)
    ch.writeUInt16LE(20, 6)
    ch.writeUInt16LE(0x0800, 8)
    ch.writeUInt16LE(8, 10)
    ch.writeUInt16LE(dosTime, 12)
    ch.writeUInt16LE(dosDate, 14)
    ch.writeUInt32LE(crc, 16)
    ch.writeUInt32LE(comp.length, 20)
    ch.writeUInt32LE(raw.length, 24)
    ch.writeUInt16LE(name.length, 28)
    ch.writeUInt32LE(offset, 42)
    locals.push(lh, name, comp)
    central.push(ch, name)
    offset += lh.length + name.length + comp.length
  }
  const cd = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, end])
}
