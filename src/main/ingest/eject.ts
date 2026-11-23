/**
 * Safe eject offer. Eject is a request to the OS to dismount the card's volume; it never deletes or writes
 * files. It is refused unless the report proves every file is verified on every destination.
 */
import { spawn } from 'node:child_process'
import { parse } from 'node:path'
import { ejectAllowed, type OffloadReport } from '../../shared/ingest/types'

export type Ejector = (driveRoot: string) => Promise<{ ok: boolean; detail?: string }>

export interface EjectReply {
  ok: boolean
  error?: string
}

/** Windows shell "Eject" verb for a removable drive letter (e.g. `E:`). */
export const windowsEjector: Ejector = (driveRoot) =>
  new Promise((done) => {
    const letter = parse(driveRoot).root.replace(/[\\/]+$/, '')
    if (!/^[A-Za-z]:$/.test(letter)) return done({ ok: false, detail: 'not a drive letter' })
    const script = `$s=New-Object -ComObject Shell.Application; $s.Namespace(17).ParseName('${letter}').InvokeVerb('Eject')`
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true })
    p.on('error', (e) => done({ ok: false, detail: e.message }))
    p.on('exit', (code) => done({ ok: code === 0, detail: code === 0 ? undefined : `exit ${code}` }))
  })

/** Whether the drive holding `driveRoot` is a removable drive (Windows DriveType 2). Anything unknown is "no". */
export type RemovableCheck = (driveRoot: string) => Promise<boolean>

export const windowsIsRemovable: RemovableCheck = (driveRoot) =>
  new Promise((done) => {
    const letter = parse(driveRoot).root.replace(/[\\/]+$/, '')
    if (!/^[A-Za-z]:$/.test(letter)) return done(false)
    const script = `(Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='${letter}'").DriveType`
    let out = ''
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true })
    p.stdout.on('data', (d: Buffer) => (out += d.toString()))
    p.on('error', () => done(false))
    p.on('exit', (code) => done(code === 0 && out.trim() === '2'))
  })

export async function ejectAfterVerify(
  report: OffloadReport,
  eject: Ejector = windowsEjector,
  // A custom ejector (tests, harness hook) does its own thing; only the real OS eject needs the drive-type check.
  isRemovable: RemovableCheck = eject === windowsEjector ? windowsIsRemovable : async () => true
): Promise<EjectReply> {
  if (!ejectAllowed(report)) {
    return { ok: false, error: "The card can't be ejected from here: not every file was copied and verified on every destination." }
  }
  if (!(await isRemovable(report.source))) {
    return { ok: false, error: "That drive isn't a removable card or drive, so it can't be ejected from here. Nothing was changed." }
  }
  const r = await eject(report.source)
  return r.ok ? { ok: true } : { ok: false, error: `The card couldn't be ejected${r.detail ? ` (${r.detail})` : ''}. It was not changed.` }
}
