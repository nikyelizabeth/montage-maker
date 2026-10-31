import type { Arrangement } from './montage/model'

/**
 * Display titles. A file keeps its own name (`name`, from its path); a title is only what the app
 * shows. Titles never rename or move files, never change references and are not part of any cache
 * key, so renaming is free and undoable like any other project edit.
 */

/** A media file or music track: its file name, and the title given to it in this project. */
export interface Titled {
  name: string
  title?: string
  /** Library asset it comes from; its Library title is the default when the project gives none. */
  assetId?: string
}

let libraryTitles: (assetId: string) => string | undefined = () => undefined

/** The renderer registers the open Library's titles here (nothing is registered in the main process). */
export function setLibraryTitles(fn: (assetId: string) => string | undefined): void {
  libraryTitles = fn
}

const libraryTitleOf = (source: Titled | null | undefined): string | undefined => (source?.assetId ? libraryTitles(source.assetId) : undefined)

/**
 * What to call one use of a source: the use's own title (a clip on the timeline or a piece of
 * music), then the source's title in this project, then its shared Library title, then the file name.
 */
export function displayTitle(source: Titled | null | undefined, instance?: { title?: string } | null, library?: string | null): string {
  return instance?.title || source?.title || library || libraryTitleOf(source) || source?.name || ''
}

/** The title to store for what was typed: none when it's empty or just the file name again. */
export function cleanTitle(text: string, name?: string): string | undefined {
  const t = text.replace(/\s+/g, ' ').trim()
  return t && t !== name ? t.slice(0, 200) : undefined
}

/** Tooltip for a titled source: the title, then the original file name when they differ. */
export function titleTip(source: Titled & { path?: string }, instance?: { title?: string } | null): string {
  const shown = displayTitle(source, instance)
  const file = source.path ?? source.name
  return shown === source.name ? file : `${shown}\nFile: ${file}`
}

const strip = <T extends { title?: string }>(x: T): T => {
  if (x.title === undefined) return x
  const { title: _t, ...rest } = x
  return rest as T
}

/** The project without display titles, for hashing what an export makes (titles never change it). */
export function untitled<P extends { media: Titled[]; audio: Titled[]; arrangement: Arrangement }>(p: P): P {
  const a = p.arrangement
  return {
    ...p,
    media: p.media.map(strip),
    audio: p.audio.map(strip),
    arrangement: {
      ...a,
      scenes: a.scenes.map((s) => ({ ...s, panels: s.panels.map((sp) => ({ ...sp, clips: sp.clips.map(strip) })) })),
      ...(a.music ? { music: a.music.map(strip) } : {})
    }
  }
}

/** Search: every word appears in the title or the file's path (or name). */
export function matchesWords(words: string[], source: Titled & { path?: string }, instance?: { title?: string } | null): boolean {
  if (!words.length) return true
  const hay = `${source.path ?? source.name}\n${source.title ?? ''}\n${instance?.title ?? ''}\n${libraryTitleOf(source) ?? ''}`.toLowerCase()
  return words.every((w) => hay.includes(w))
}
