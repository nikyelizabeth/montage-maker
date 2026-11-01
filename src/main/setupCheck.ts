import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readdir, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { freeBytes } from './work'
import { isInside } from './library/backup'
import type { FolderCheck } from '../shared/setup'

/**
 * Checks a folder for setup without changing anything there: a missing folder is not created, and
 * the write test file is removed straight away.
 */
export async function checkFolder(dir: string): Promise<FolderCheck> {
  const abs = path.resolve(dir)
  const out: FolderCheck = { path: abs, exists: false, writable: false, free: null, entries: 0, library: false, temporary: isInside(abs, os.tmpdir()) }
  const st = await stat(abs).catch(() => null)
  if (st && !st.isDirectory()) return { ...out, error: 'That is a file, not a folder.' }
  out.exists = !!st
  let probe = abs
  while (!existsSync(probe) && path.dirname(probe) !== probe) probe = path.dirname(probe)
  if (!existsSync(probe)) return { ...out, error: 'That drive is not available.' }
  const free = await freeBytes(probe).catch(() => null)
  out.free = free != null && Number.isFinite(free) ? free : null
  const test = path.join(probe, `.montage-maker-write-test-${randomBytes(4).toString('hex')}`)
  try {
    await writeFile(test, '', { flag: 'wx' })
    out.writable = true
  } catch {
    out.writable = false
  } finally {
    await rm(test, { force: true }).catch(() => {})
  }
  if (out.exists) {
    const names = await readdir(abs).catch(() => [] as string[])
    out.entries = Math.min(1000, names.length)
    out.library = names.includes('library.json')
  }
  return out
}
