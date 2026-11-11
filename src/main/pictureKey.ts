import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { HdrSettings } from '../shared/color'
import type { ExportFormat } from '../shared/exportFormats'
import type { OverlayPlan } from './overlays'

/**
 * Level-4 render cache node (3514na, RENDER-ARCHITECTURE.md §2/§3): the finished picture of an export, encoded
 * picture-only and cached as `picture_<pictureKey>.<ext>`. The deliverable is a stream copy of it with the mix, so
 * an edit that changes only the sound (or a same-family container) is remuxed instead of composed and encoded again.
 * Pure helpers only (render.ts can't be loaded by the test runner); the export path lives in render.ts.
 */

/** Bumped whenever the picture stream's graph or encode changes in a way its key doesn't capture. */
export const PICTURE_VERSION = 1

export const PICTURE_PREFIX = 'picture_'

export interface PictureKeyInput {
  /** 'single': one scene composed and encoded in one pass; 'scenes': scene composites joined, then one encode. */
  mode: 'single' | 'scenes'
  /** Single: the scene's key. Scenes: the cache names of the composites, in order. */
  scenes: string[]
  /** Key of the overlay layers/texts laid over the picture (`overlaysKey`), null without any. */
  overlays: string | null
  /** Frames of the montage that go into the file (none: all of it). */
  cut: { f0: number; f1: number } | null
  /** Frames in the picture stream. */
  frames: number
  fps: number
  width: number
  height: number
  format: Pick<ExportFormat, 'video' | 'container'>
  /** `encoderTag` of the final encode. */
  encoder: string
  quality: string
  /** HDR10 metadata written by the final encode (PQ), null otherwise. */
  hdrMeta: unknown
}

/**
 * Containers a picture stream can be kept in and stream-copied into: the MP4/MOV family (same muxer, same
 * timestamps). Matroska/WebM keep today's single-pass path. Null = no picture stream for this format.
 */
export function pictureFamily(f: Pick<ExportFormat, 'container'>): 'isobmff' | null {
  return f.container === 'mp4' || f.container === 'mov' || (f.container as string) === 'm4v' ? 'isobmff' : null
}

/** Content key of a picture stream. Mix, audio codec and the container within its family are not part of it. */
export function pictureKey(i: PictureKeyInput): string {
  return createHash('sha1')
    .update(
      JSON.stringify([
        'picture',
        PICTURE_VERSION,
        i.mode,
        i.scenes,
        i.overlays,
        i.cut ? [i.cut.f0, i.cut.f1] : null,
        i.frames,
        i.fps,
        i.width,
        i.height,
        i.format.video,
        pictureFamily(i.format),
        i.encoder,
        i.quality,
        i.hdrMeta ?? null
      ])
    )
    .digest('hex')
}

/**
 * The final encoder's identity from its codec arguments: thread counts and the GPU's device number are left
 * out (they don't change the stream format; the same rule as `segmentCacheTag`).
 */
export function encoderTag(kind: string, codec: string[]): string {
  const out: string[] = []
  for (let i = 0; i < codec.length; i++) {
    if (codec[i] === '-gpu' || codec[i] === '-threads') {
      i++
      continue
    }
    out.push(codec[i].replace(/(^|:)pools=\d+/, '$1pools=*'))
  }
  return `${kind}|${out.join(' ')}`
}

export const pictureFileName = (key: string, ext: string): string => `${PICTURE_PREFIX}${key}${ext}`
export const isPictureFile = (name: string): boolean => name.startsWith(PICTURE_PREFIX)

/** Least-recently-used order for the cache cap, picture streams first (cheapest to make again from cached scenes). */
export function evictionOrder<T extends { name: string; mtime: number }>(files: T[]): T[] {
  return [...files].sort((a, b) => Number(!isPictureFile(a.name)) - Number(!isPictureFile(b.name)) || a.mtime - b.mtime)
}

/** Spellings of a folder that can appear in FFmpeg arguments and filter graphs. */
function folderForms(dir: string): string[] {
  const fwd = dir.replace(/\\/g, '/')
  return [...new Set([dir, fwd, fwd.replace(/:/g, '\\:'), fwd.replace(/:/g, '\\\\:')])].sort((a, b) => b.length - a.length)
}

const normalize = (text: string, forms: string[]): string => forms.reduce((t, f) => t.split(f).join('<work>'), text)

/**
 * Key of an export's overlays: their filter graph and inputs with this run's work folder taken out, every file
 * they wrote into the work folder by content (text lists with the folder taken out), and every other file they
 * read by `statOf` (size + mtime). Anything that can't be read makes the key unique to this run (a miss, never a
 * wrong hit).
 */
export async function overlaysKey(
  plan: Pick<OverlayPlan, 'inputs' | 'graph'> | null,
  work: string,
  made: string[],
  statOf: (file: string) => Promise<{ size: number; mtimeMs: number } | null>,
  hdr: HdrSettings | null
): Promise<string | null> {
  if (!plan) return null
  const forms = folderForms(work)
  const h = createHash('sha1')
  h.update(JSON.stringify(['overlays', normalize(plan.graph('[in]', '[out]', 0, hdr), forms)]))
  for (const a of plan.inputs) {
    let part = normalize(a, forms)
    if (path.isAbsolute(a) && !made.includes(path.resolve(a))) {
      const st = await statOf(a).catch(() => null)
      part += st ? `|${st.size}|${Math.round(st.mtimeMs)}` : `|unreadable|${Math.random()}`
    }
    h.update(`\n${part}`)
  }
  for (const f of [...made].sort()) {
    const body = await readFile(f).catch(() => null)
    h.update(`\n${normalize(path.relative(work, f), forms)}=`)
    if (!body) h.update(`unreadable|${Math.random()}`)
    else h.update(path.extname(f).toLowerCase() === '.txt' ? normalize(body.toString('utf8'), forms) : body)
  }
  return h.digest('hex')
}
