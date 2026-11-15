/**
 * The Browser's right-click menu (F3): what the menu holds for each kind of target. Pure rules, no Electron; `main/browser.ts`
 * fills in the facts about the click, shows the menu natively and carries out the chosen item. The menu only exists for the
 * Browser's own pages (never for app windows) and never while the Browser is locked.
 */

import { checkUrl } from './browser'
import { kindOfAddress, type MediaCertainty, type MediaKind } from './pageMedia'

export type MenuTarget = 'none' | 'link' | 'image' | 'video' | 'audio'

export interface MenuInput {
  /** The Browser (or the app) is locked: no menu at all. */
  locked: boolean
  /** The address of the page that was clicked, and what Electron says was under the pointer. */
  pageUrl: string
  linkUrl: string
  srcUrl: string
  mediaType: string
  /** What the page's media list knows about the clicked address, if anything (an unsupported item explains itself). */
  media: { certainty: MediaCertainty; note: string } | null
  canBack: boolean
  canForward: boolean
  hasSelection: boolean
  editable: boolean
  canPaste: boolean
}

export interface MenuEntry {
  /** Stable id the main process acts on. */
  id: MenuId
  label: string
  enabled: boolean
  /** Why a disabled item is disabled (shown as part of its label). */
  reason?: string
  /** A separator comes before this entry. */
  sepBefore?: boolean
}

export type MenuId =
  | 'link:newtab'
  | 'link:newwindow'
  | 'page:tabwindow'
  | 'link:download'
  | 'link:copy'
  | 'link:home'
  | 'link:bm-bar'
  | 'link:bm-list'
  | 'link:add-home'
  | 'media:newtab'
  | 'media:download'
  | 'media:library'
  | 'media:project'
  | 'media:convert'
  | 'media:copy'
  | 'page:home'
  | 'page:bm-bar'
  | 'page:bm-list'
  | 'page:add-home'
  | 'back'
  | 'forward'
  | 'reload'
  | 'copy'
  | 'paste'
  | 'selectAll'

/** What the click was on. A link wins over media only when there is no media (media inside a link shows both groups). */
export function menuTarget(i: Pick<MenuInput, 'linkUrl' | 'srcUrl' | 'mediaType'>): MenuTarget {
  const m = mediaKindOf(i.mediaType, i.srcUrl)
  if (m) return m
  return checkUrl(i.linkUrl).ok ? 'link' : 'none'
}

/** 'image' | 'video' | 'audio' when the pointer was on such an element with an address. */
function mediaKindOf(mediaType: string, srcUrl: string): 'image' | 'video' | 'audio' | null {
  if (!srcUrl) return null
  return mediaType === 'image' || mediaType === 'video' || mediaType === 'audio' ? mediaType : null
}

const DRM_TEXT = 'It is protected or built by the page, so it cannot be fetched by address.'

/** Why this media address cannot be downloaded (the same explanations the media sidebar gives), or null if it can. */
export function mediaProblem(srcUrl: string, media: MenuInput['media']): string | null {
  if (srcUrl.startsWith('blob:')) return 'A stream the page builds itself (blob). It cannot be fetched by address.'
  if (srcUrl.startsWith('data:')) return 'Embedded data has no address to fetch.'
  if (!checkUrl(srcUrl).ok) return 'This media has no web address that can be fetched.'
  if (media && media.certainty === 'unsupported') return media.note || DRM_TEXT
  return null
}

const sep = (e: MenuEntry): MenuEntry => ({ ...e, sepBefore: true })
const item = (id: MenuId, label: string, enabled = true, reason?: string): MenuEntry => ({ id, label, enabled, ...(reason ? { reason } : {}) })

/** The menu for one click, top to bottom. Empty while locked. */
export function buildMenu(i: MenuInput): MenuEntry[] {
  if (i.locked) return []
  const out: MenuEntry[] = []
  const add = (list: MenuEntry[]): void => {
    list.forEach((e, n) => out.push(n === 0 && out.length ? sep(e) : e))
  }
  const kind = mediaKindOf(i.mediaType, i.srcUrl)
  if (kind) {
    const problem = mediaProblem(i.srcUrl, i.media)
    const ok = problem === null
    const web = checkUrl(i.srcUrl).ok
    add([
      item('media:newtab', 'Open media in new tab', web, web ? undefined : problem ?? undefined),
      item('media:download', 'Download media', ok, problem ?? undefined),
      item('media:library', 'Download to Library…', ok, problem ?? undefined),
      item('media:project', 'Send to project…', ok, problem ?? undefined),
      item('media:convert', 'Extract & Convert…', ok, problem ?? undefined),
      item('media:copy', 'Copy media address', web, web ? undefined : problem ?? undefined)
    ])
  }
  const linkOk = checkUrl(i.linkUrl).ok
  if (linkOk) {
    const file = kindOfAddress(i.linkUrl) !== null
    add([
      item('link:newtab', 'Open link in new tab'),
      item('link:newwindow', 'Open link in new window'),
      item('link:download', 'Download linked file', file, file ? undefined : 'Only video, audio and image files can be downloaded here.'),
      item('link:copy', 'Copy link address'),
      item('link:home', 'Set link as home page'),
      item('link:bm-bar', 'Bookmark link: show on bookmarks bar'),
      item('link:bm-list', 'Bookmark link: bookmarks list only'),
      item('link:add-home', 'Add link to Home')
    ])
  }
  if (!linkOk && checkUrl(i.pageUrl).ok) {
    add([
      item('page:home', 'Set this page as home page'),
      item('page:bm-bar', 'Bookmark this page: show on bookmarks bar'),
      item('page:bm-list', 'Bookmark this page: bookmarks list only'),
      item('page:add-home', 'Add to Home')
    ])
  }
  const std: MenuEntry[] = [item('back', 'Back', i.canBack), item('forward', 'Forward', i.canForward), item('reload', 'Reload'), item('page:tabwindow', 'Move this tab to new window')]
  add(std)
  add([item('copy', 'Copy', i.hasSelection), ...(i.editable ? [item('paste', 'Paste', i.canPaste)] : []), item('selectAll', 'Select all')])
  return out
}

/** What the main process tells the Browser panel after a menu choice (the panel has no menu code of its own). */
export type BrowserMenuEvent =
  | { type: 'message'; text: string }
  /** Open the media dialog for items of a tab: 'download' only when the first-use notice has still to be accepted. */
  | ({ type: 'media' } & MediaDialogRequest)
  /** Add a browser bookmark as a Home tile (layout lives in the renderer). */
  | { type: 'add-home'; tile: { id: string; url: string; title: string; faviconKey?: string } }

/** What the media dialog (right-click menu, or the Media on this page sidebar) needs to know about what it was opened for. */
export interface MediaDialogRequest {
  /** `project` = Library destination, then add to the open project when delivery finishes (REACH-10). */
  mode: 'download' | 'library' | 'convert' | 'project'
  tabId: number
  ids: string[]
  /** One item's title, or "N items". */
  title: string
  needsNotice: boolean
  kinds: MediaKind[]
  /** Size in bytes / length in seconds of a single item, when the page tells. */
  size: number | null
  duration: number | null
  /**
   * Single-item subtitle matching the page-media list (`describeMedia`: kind · size · format · …).
   * Empty for multi-item opens (title stays a count; no invented formats).
   */
  detail: string
}

/** Whether a media kind from Electron can be offered to the D7 download (used when the page's list has no entry for it). */
export const menuMediaKind = (mediaType: string): MediaKind | null => (mediaType === 'image' || mediaType === 'video' || mediaType === 'audio' ? mediaType : null)

/** The label shown for an entry, with the reason when it is disabled. */
export const entryLabel = (e: MenuEntry): string => (e.enabled || !e.reason ? e.label : `${e.label} (${e.reason})`)
