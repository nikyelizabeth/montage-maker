/**
 * JPEG 2000 master export: the last step of a `j2k-master` render (3514mb). The render pipeline has written a lossless
 * FFV1 intermediate into the job's work folder (an encrypted/restricted folder for protected projects, see `renderDirs`);
 * this turns it into the master with one FFmpeg run:
 *   - sequence: `<dir>/<name>_j2k/` holding `<name>_000001.jp2|.j2c` … and `<name>.wav` (PCM 24-bit 48 kHz),
 *   - MXF: `<dir>/<name>.mxf` with PCM 24-bit audio.
 * Output is written under a `.part` name first and only renamed when every frame is there, so a stopped or failed
 * export never leaves something that looks finished. The X′Y′Z′ LUT files are written into the work folder and removed.
 */
import { existsSync } from 'node:fs'
import { mkdir, readdir, rename, rm, rmdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  J2K_AUDIO_ARGS, j2kEncodeArgs, j2kMuxArgs, j2kOutputPath, j2kProblem, j2kSequenceName, j2kVideoFilter, xyzCubes, type J2kOptions
} from '../shared/jpeg2000'
import { FFPROBE, runCapture, runFfmpeg } from './ffmpeg'

export interface J2kExportOptions {
  signal: AbortSignal
  /** The job's work folder (LUT files go into a sub-folder that is removed afterwards). */
  work: string
  /** Seconds of picture, for progress. */
  seconds: number
  /** Frames the master must have (checked before it is named). */
  frames: number
  /** The intermediate carries sound (the master gets its `.wav` / MXF audio track). */
  audio: boolean
  onProgress?: (fraction: number) => void
}

/** The `.part` name a master is written under: `<name>.part.mxf` or the folder `<name>_j2k.part`. */
export const j2kPartPath = (target: string, o: Pick<J2kOptions, 'wrapper'>): string =>
  o.wrapper === 'mxf' ? `${target.slice(0, -'.mxf'.length)}.part.mxf` : `${target}.part`

/** The FFmpeg arguments for one master (exported for tests). `out` is the `.part` file or folder. */
export function j2kTranscodeArgs(input: string, out: string, o: J2kOptions, lutDir: string, audio: boolean): string[] {
  const video = ['-map', '0:v:0', '-vf', j2kVideoFilter(o, lutDir), ...j2kEncodeArgs(o)]
  if (o.wrapper === 'mxf') {
    return ['-i', input, ...video, ...(audio ? ['-map', '0:a:0', ...J2K_AUDIO_ARGS] : []), ...j2kMuxArgs(o), out]
  }
  const name = j2kSequenceName(path.basename(out.replace(/\.part$/, '')))
  const frames = j2kOutputPath(path.join(out, name), o)
  return [
    '-i', input,
    ...video, ...j2kMuxArgs(o), frames,
    ...(audio ? ['-map', '0:a:0', ...J2K_AUDIO_ARGS, '-rf64', 'auto', path.join(out, `${name}.wav`)] : [])
  ]
}

/** Our own files in a sequence folder (`replace` removes only these, never anything else a user put there). */
const ownFile = (name: string, file: string): boolean => {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${esc}(_\\d{6}\\.(jp2|j2c)|\\.wav)$`, 'i').test(file)
}

async function mxfFrames(file: string, signal: AbortSignal): Promise<number> {
  const json = await runCapture(FFPROBE, ['-v', 'error', '-count_packets', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_packets', '-of', 'json', file], signal).catch(() => '')
  try {
    return Number((JSON.parse(json) as { streams?: { nb_read_packets?: string }[] }).streams?.[0]?.nb_read_packets ?? -1)
  } catch {
    return -1
  }
}

/**
 * Writes the master `target` (`<name>.mxf`, or the sequence folder `<name>_j2k`) from the intermediate `input`.
 * Returns the master's bytes on disk.
 */
export async function writeJ2kMaster(input: string, target: string, o: J2kOptions, opts: J2kExportOptions): Promise<number> {
  const problem = j2kProblem(o)
  if (problem) throw new Error(problem)
  const { signal } = opts
  const part = j2kPartPath(target, o)
  const lutDir = path.join(opts.work, 'j2k-lut')
  await rm(part, { recursive: true, force: true })
  try {
    if (o.colour === 'xyz') {
      await mkdir(lutDir, { recursive: true })
      for (const [name, text] of Object.entries(xyzCubes())) await writeFile(path.join(lutDir, name), text)
    }
    if (o.wrapper === 'sequence') await mkdir(part, { recursive: true })
    await runFfmpeg(j2kTranscodeArgs(input, part, o, lutDir, opts.audio), {
      signal,
      onTime: (t) => opts.onProgress?.(opts.seconds > 0 ? Math.min(1, t / opts.seconds) : 0)
    })
    if (signal.aborted) throw new Error('cancelled')
    if (o.wrapper === 'mxf') {
      const n = await mxfFrames(part, signal)
      if (n !== opts.frames) throw new Error(`The JPEG 2000 master has ${n} frames instead of ${opts.frames}.`)
      await rm(target, { force: true })
      await rename(part, target)
      return (await stat(target)).size
    }
    const name = j2kSequenceName(path.basename(target))
    const made = await readdir(part)
    const pictures = made.filter((f) => f !== `${name}.wav`).length
    if (pictures !== opts.frames) throw new Error(`The JPEG 2000 master has ${pictures} frames instead of ${opts.frames}.`)
    if (opts.audio && !made.includes(`${name}.wav`)) throw new Error('The JPEG 2000 master is missing its sound file.')
    if (!existsSync(target)) {
      await rename(part, target)
    } else {
      // Replacing an earlier master: only its own files go; anything else in the folder stays.
      for (const f of await readdir(target)) if (ownFile(name, f)) await rm(path.join(target, f), { force: true })
      for (const f of made) await rename(path.join(part, f), path.join(target, f))
      await rmdir(part)
    }
    let bytes = 0
    for (const f of made) bytes += (await stat(path.join(target, f))).size
    return bytes
  } catch (err) {
    await rm(part, { recursive: true, force: true }).catch(() => {})
    throw err
  } finally {
    await rm(lutDir, { recursive: true, force: true }).catch(() => {})
  }
}
