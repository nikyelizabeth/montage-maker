import { writeFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { listLine } from './renderAudio'
import { scratchFfmpegWrite, scratchPath } from './scratch'

/**
 * Sealed lane files of a protected export (design NO-PLAINTEXT-ON-DISK 3.3). A lane is the copy-join of one stream's
 * segments; for protected content it is written as a sealed scratch file (fragmented MOV/MP4: never seeks back, so it can
 * be encrypted as it is written) and read by every compose through `-i` (resolved to `mmenc:` by `localArgs`).
 * Thread: main-process control code only.
 */

/** Joins this many segments in one run; a longer lane stays a plain restricted file (documented exception, docs/SECURITY.md). */
export const SEALED_CONCAT_MAX = 500

/** Whether a lane of `segmentCount` segments with this container can be sealed. */
export const laneSealable = (segmentCount: number, ext: string): boolean => segmentCount <= SEALED_CONCAT_MAX && (ext === '.mov' || ext === '.mp4')

/** Copy-joins `files` into a new sealed scratch file and returns its path. The list file only names segments (no content). */
export async function sealedConcatCopy(files: string[], work: string, tag: string, ext: string, signal: AbortSignal, bin?: string): Promise<string> {
  const dst = await scratchPath(ext)
  const list = path.join(work, `${tag}.txt`)
  await writeFile(list, files.map(listLine).join('\n'))
  try {
    await scratchFfmpegWrite({ args: ['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy'], dst, signal, bin })
  } finally {
    await rm(list, { force: true }).catch(() => {})
  }
  return dst
}
