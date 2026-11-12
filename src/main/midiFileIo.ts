/**
 * DAW-D15b cp2: bounded Standard MIDI File read/write for the main process. Electron-free so it is testable.
 *  - Read: the size is checked with stat BEFORE the file is read (SMF_CAPS.bytes); only the bytes in memory are parsed, no temp copy.
 *  - Write: refused while a protected (Private window) project is active, because a .mid file is plaintext. Written to a temp
 *    sibling then renamed, so a failed write never leaves a half file at the target.
 * Errors are short messages for the user; file contents and paths of other files never appear in them.
 */
import { readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseSmf, SMF_CAPS, SmfError, writeSmf, type SmfData, type SmfImport } from '../shared/music/smf'

export const MIDI_FILE_FILTER = { name: 'MIDI file', extensions: ['mid', 'midi'] } as const
export const PROTECTED_MIDI_EXPORT_REFUSAL = 'This project is protected, so a MIDI file (which is not encrypted) cannot be saved from it. Export from an unprotected project instead.'

export interface MidiFs {
  stat: (p: string) => Promise<{ size: number; isFile: () => boolean }>
  readFile: (p: string) => Promise<Uint8Array>
  writeFile: (p: string, b: Uint8Array) => Promise<void>
  rename: (a: string, b: string) => Promise<void>
  rm: (p: string) => Promise<void>
}
const realFs: MidiFs = { stat, readFile, writeFile: (p, b) => writeFile(p, b, { flag: 'wx' }), rename, rm: (p) => rm(p, { force: true }) }

const hasMidiExt = (file: string): boolean => /\.(mid|midi)$/i.test(file)

export type MidiReadResult = { ok: true; imp: SmfImport; name: string } | { ok: false; error: string }
export async function readSmfFile(file: unknown, fs: MidiFs = realFs): Promise<MidiReadResult> {
  if (typeof file !== 'string' || !path.isAbsolute(file) || /[\u0000-\u001f]/.test(file) || /^\\\\[?.]\\/.test(file)) return { ok: false, error: 'That file reference is not valid.' }
  if (!hasMidiExt(file)) return { ok: false, error: 'Choose a .mid or .midi file.' }
  const st = await fs.stat(file).catch(() => null)
  if (!st?.isFile()) return { ok: false, error: "That file can't be found." }
  if (st.size > SMF_CAPS.bytes) return { ok: false, error: `That MIDI file is larger than the ${SMF_CAPS.bytes / 1048576} MB limit.` }
  try {
    const bytes = await fs.readFile(file)
    return { ok: true, imp: parseSmf(bytes), name: path.basename(file) }
  } catch (e) {
    return { ok: false, error: e instanceof SmfError ? e.message : "That file can't be read." }
  }
}

export type MidiWriteResult = { ok: true; warnings: string[]; bytes: number } | { ok: false; error: string }
export async function writeSmfFile(file: unknown, data: SmfData, opts: { protectedActive: boolean }, fs: MidiFs = realFs): Promise<MidiWriteResult> {
  if (opts.protectedActive) return { ok: false, error: PROTECTED_MIDI_EXPORT_REFUSAL }
  if (typeof file !== 'string' || !path.isAbsolute(file) || /[\u0000-\u001f]/.test(file) || /^\\\\[?.]\\/.test(file)) return { ok: false, error: 'That file reference is not valid.' }
  if (!hasMidiExt(file)) return { ok: false, error: 'The file name must end in .mid or .midi.' }
  let out: { bytes: Uint8Array; warnings: string[] }
  try { out = writeSmf(data) } catch (e) { return { ok: false, error: e instanceof SmfError ? e.message : 'The MIDI file could not be made.' } }
  if (out.bytes.length > SMF_CAPS.bytes) return { ok: false, error: `The MIDI file would be larger than the ${SMF_CAPS.bytes / 1048576} MB limit.` }
  const tmp = `${file}.${process.pid}.part`
  try {
    await fs.writeFile(tmp, out.bytes)
    await fs.rename(tmp, file)
  } catch {
    await fs.rm(tmp).catch(() => undefined)
    return { ok: false, error: "The MIDI file couldn't be saved there." }
  }
  return { ok: true, warnings: out.warnings, bytes: out.bytes.length }
}
