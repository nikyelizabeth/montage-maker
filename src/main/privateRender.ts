import { mkdir, mkdtemp } from 'node:fs/promises'
import path from 'node:path'
import { PROTECTED_PREFIX } from '../shared/library'

/** Where a video's clips and scene composites (`cache`) and its work folder (`work()`) go. */
export interface RenderDirs {
  cache: string
  work: () => Promise<string>
}

/**
 * Normally the shared render cache (reused by later exports and restarts) and a work folder in the
 * temp folder. With `privateDir` (an export reading protected content, see `privateJobDir`) both are
 * inside that restricted folder: nothing made from protected content lands in the shared cache or
 * the ordinary work folder, and removing the one folder removes all of it. File names (cache keys)
 * are the same either way; only the folder differs.
 */
export function renderDirs(shared: RenderDirs, privateDir?: string): RenderDirs {
  if (!privateDir) return shared
  return {
    cache: path.join(privateDir, 'cache'),
    work: async () => {
      await mkdir(privateDir, { recursive: true })
      return mkdtemp(path.join(privateDir, 'render-'))
    }
  }
}

/**
 * An export reads protected content when its project has its own password or uses protected Library
 * items (`mmlib:` references anywhere in it: clips, sound, layers).
 */
export const readsProtectedContent = (project: unknown, protectedBy?: string | null): boolean =>
  !!protectedBy || JSON.stringify(project ?? null).includes(`"${PROTECTED_PREFIX}`)

/**
 * A render's, sample's or split piece's own work folder in the temp work folder (`render-…`, `sample-…`,
 * `split-subs-…`): made fresh by every run and removed when it ends, so one found at start-up was left
 * by a crash or quit (they hold panel streams, sound or subtitle text made from the sources).
 */
export const isRunWorkFolder = (name: string): boolean => /^(render|sample|split-subs)-\w+$/.test(name)
