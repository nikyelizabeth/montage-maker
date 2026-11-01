import { open, rename, rm } from 'node:fs/promises'

/** Writes to a temporary file, then renames it over the target, so a crash never leaves a half file. */
export async function writeAtomic(file: string, data: Buffer | string): Promise<void> {
  const tmp = `${file}.${process.pid}.tmp`
  try {
    // Flushed to disk before the rename, so the renamed file is never empty after a power cut.
    const fh = await open(tmp, 'w')
    try {
      await fh.writeFile(data)
      await fh.sync()
    } finally {
      await fh.close()
    }
    // Virus scanners briefly hold new files open on Windows.
    for (let attempt = 0; ; attempt++) {
      try {
        await rename(tmp, file)
        break
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code
        if (attempt >= 4 || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) throw err
        await new Promise((r) => setTimeout(r, 50 * (attempt + 1)))
      }
    }
  } catch (err) {
    await rm(tmp, { force: true }).catch(() => {})
    throw err
  }
}
