import { isProtectedPath, type AssetView } from '../../../shared/library'
import { locate, rangeTarget } from '../../../shared/montage/edit'
import { dropChoices, SCOPE_LABEL, SCOPE_TIP, scopeRefusal, type MediaScope } from '../../../shared/montage/panelScope'
import { itemDuration } from '../../../shared/timeline'
import type { MediaItem } from '../../../shared/types'
import { frameLabel, rangeText, rangeToClipTrim, type PlayerActionRequest, type PlayerActionResult } from '../../../shared/playerActions'
import { holdCapture } from '../preview/capture'
import { activePreview } from '../preview/active'
import { requestThumbRefresh } from './thumbRefreshBus'
import { addTrimmedClip } from './clipEdits'
import { addMusicRange } from './music'
import { librarySnapshot, assetToMedia, assetToTrack } from './library'
import { lastDropScope, rememberDropScope } from './panelMenu'
import { applyDropScope } from './panelDropScope'
import * as store from './project'
import { selectedRefs } from './selection'
import { openSplitFile, editSplit, getSplit } from './split'
import { requestReveal } from './revealRequest'

/**
 * Player editing actions (MP-2), run in the editor window. The player (docked: directly; detached: through main) only asks.
 * Every action goes through an operation the app already has, so each is one undo step where it edits the project, and no
 * original file is ever written. Nothing here keeps the file names it is given.
 */
export interface PlayerHost {
  notice: (msg: string) => void
  setView: (view: 'montage' | 'library' | 'split') => void
  projectLocked: () => boolean
  /** Library items → project (pictures and videos to the media, sound to the music). One undo step. */
  addAssets: (assets: AssetView[]) => void
  /** A file that is not in the Library → project, through the same scan as "Add files". */
  addFile: (path: string) => Promise<void>
  /** Shows the three-scope chooser (clip / scene / whole panel); the host calls `choose` for the picked one. */
  chooseScope: (items: { label: string; title: string; disabled: boolean; scope: MediaScope }[], pick: (s: MediaScope) => void) => void
}

const playheadNow = (): number => activePreview()?.now() ?? 0

let host: PlayerHost | null = null
export const setPlayerHost = (h: PlayerHost | null): void => {
  host = h
}

const ok = (message: string): PlayerActionResult => ({ ok: true, message })
const no = (message: string): PlayerActionResult => ({ ok: false, message })

const assetFor = (path: string): AssetView | undefined => librarySnapshot()?.assets.find((a) => !!a.src && (samePath(a.src, path) || (!!a.path && samePath(a.path, path))))
/** The same file whatever the slashes or capitals (a project and the Library can spell one path differently). */
const norm = (p: string): string => p.replace(/\\/g, '/').toLowerCase()
const samePath = (a: string, b: string): boolean => norm(a) === norm(b)

export async function runPlayerAction(req: PlayerActionRequest): Promise<PlayerActionResult> {
  const h = host
  if (!h) return no('The editor is not ready.')
  switch (req.action) {
    case 'addToProject':
      return addToProject(h, req)
    case 'assignToPanel':
      return assignToPanel(h, req)
    case 'openInSplit':
      return openInSplit(h, req)
    case 'sendRangeToTimeline':
      return sendRange(h, req)
    case 'captureFrame': {
      const prot = isProtectedPath(req.path)
      holdCapture(req.png!, prot, prot ? 'A frame from a protected item' : frameLabel(req.title, req.at, req.kind))
      return ok('Frame captured. Use it from the Library: Thumbnail, “Use captured preview frame”.' + (prot ? ' It can only go to protected items.' : ''))
    }
    case 'setThumbnail': {
      const a = assetFor(req.path)
      if (!a) return no('Only Library items have a thumbnail. Add this file to the Library first.')
      try {
        await window.api.setThumbnail(a.src, req.png!, isProtectedPath(a.src))
        requestThumbRefresh(a.src)
        return ok('Thumbnail set. The file itself is not changed.')
      } catch (err) {
        return no((err as Error).message || 'The thumbnail could not be set.')
      }
    }
    case 'addToLibrary': {
      if (isProtectedPath(req.path) || assetFor(req.path)) return ok('It is already in the Library.')
      try {
        const n = await window.api.library.import([req.path], 'reference', null, false, 'skip')
        return n > 0 ? ok('Added to the Library (linked: the file stays where it is and is not changed).') : no('Nothing was added: it may be a duplicate or a type the Library does not take.')
      } catch (err) {
        return no((err as Error).message || 'It could not be added to the Library.')
      }
    }
    case 'showInLibrary': {
      const a = assetFor(req.path)
      if (!a) return no('This file is not in the Library. Use “Add to Library” first.')
      h.setView('library')
      requestReveal('library', a.id)
      return ok('Shown in the Library.')
    }
    case 'showInProjectMedia': {
      const m = store.getState().project.media.find((x) => samePath(x.path, req.path))
      if (!m) return no('This file is not in the open project. Use “Add to project” first.')
      h.setView('montage')
      requestReveal('project', m.id)
      return ok('Shown in Project Media.')
    }
  }
}

function addToProject(h: PlayerHost, req: PlayerActionRequest): Promise<PlayerActionResult> | PlayerActionResult {
  if (h.projectLocked()) return no('The project is locked. Unlock it (Montage tab) first.')
  const p = store.getState().project
  if ([...p.media, ...p.audio].some((m) => samePath(m.path, req.path))) return ok('It is already in the project.')
  const a = assetFor(req.path)
  if (a) {
    h.addAssets([a])
    return ok(a.kind === 'audio' ? 'Added to the project’s music.' : 'Added to the project.')
  }
  if (isProtectedPath(req.path)) return no('This protected item is locked, so it can’t be added.')
  return h.addFile(req.path).then(() => ok('Adding the file to the project…'))
}

function assignToPanel(h: PlayerHost, req: PlayerActionRequest): PlayerActionResult {
  if (h.projectLocked()) return no('The project is locked. Unlock it (Montage tab) first.')
  if (req.kind === 'audio') return no('A sound file can’t go into a picture panel. Use “Add to project” to use it as music.')
  const p = store.getState().project
  const ref = selectedRefs()[0]
  const at = ref ? locate(p.arrangement, ref) : null
  if (!at) return no('Select a clip in the timeline first: its panel is where this goes.')
  const known = p.media.find((m) => samePath(m.path, req.path))
  const asset = known ? undefined : assetFor(req.path)
  const item: MediaItem | null = known ?? (asset ? assetToMedia(asset) : null)
  if (!item) return no('Add this file to the project first (Add to project), then assign it.')
  const cfg = p.panels[at.panel.index]
  const lengths = [itemDuration(item, p.render, cfg)]
  const target = { scene: at.scene.id, lane: at.panel.id, laneIndex: at.panel.index, clip: at.clip.id, same: at.clip.sourceId === item.id }
  const choices = dropChoices('clip', lastDropScope()).map((scope, i) => {
    const why = scopeRefusal(p, scope, at.panel.index, { inserted: !!at.scene.card, locked: false, hasClip: true, mirrored: false }) ?? (scope === 'clip' && target.same ? 'Already in this clip' : null)
    return { label: `${SCOPE_LABEL[scope]}${i === 0 ? ' (default)' : ''}`, title: why ?? SCOPE_TIP[scope], disabled: !!why, scope }
  })
  h.chooseScope(choices, (scope) => {
    rememberDropScope(scope)
    const cur = store.getState().project
    // The panel may have changed while the chooser was open.
    if (!locate(cur.arrangement, ref)) return h.notice('The selected clip is no longer there.')
    const added = known ? [] : [item]
    const n = applyDropScope(scope, target, { items: [item], added }, lengths)
    if (!n) return h.notice('Nothing changed.')
    if (asset) {
      void window.api.library.op({ op: 'touch', ids: [asset.id] })
      void window.api.library.prioritize(asset.prep === 'queued' ? [asset.id] : [])
    }
    h.notice(`Gave it to panel ${at.panel.index + 1}: ${SCOPE_LABEL[scope].toLowerCase()}.`)
  })
  return ok('Choose where it goes (in the editor window).')
}

/**
 * The marked range as one clip on the timeline (MP-3): the selected clip's panel (else the panel under the playhead), at the
 * playhead or the end. Sound goes to the end of the music. The original is untouched; protected items stay references.
 */
function sendRange(h: PlayerHost, req: PlayerActionRequest): PlayerActionResult {
  if (h.projectLocked()) return no('The project is locked. Unlock it (Montage tab) first.')
  const p = store.getState().project
  const timed = req.kind === 'video' || req.kind === 'audio'
  if (timed && !req.range) return no('Mark an In and an Out first (I and O, or Shift+I / Shift+O), then send the range.')
  const fps = p.render.fps
  if (req.kind === 'audio') {
    const trim = rangeToClipTrim(req.range!, fps)
    if (!trim) return no('The marked range is empty.')
    const known = p.audio.find((t) => samePath(t.path, req.path))
    const asset = known ? undefined : assetFor(req.path)
    const track = known ?? (asset ? assetToTrack(asset) : null)
    if (!track) return no(isProtectedPath(req.path) ? 'This protected item is locked, so it can’t be added.' : 'Add this file to the project first (Add to project), then send its range.')
    const range = rangeToClipTrim(req.range!, fps, track.duration > 0 ? track.duration : undefined)
    if (!range) return no('The marked range is outside the sound.')
    if (!addMusicRange(track, !known, range.in, range.duration)) return no('Nothing changed.')
    if (asset) void window.api.library.op({ op: 'touch', ids: [asset.id] })
    return ok(`Sent ${rangeText({ start: range.in, end: range.in + range.duration })} to the end of the music (selected there).`)
  }
  const known = p.media.find((m) => samePath(m.path, req.path))
  const asset = known ? undefined : assetFor(req.path)
  const item: MediaItem | null = known ?? (asset ? assetToMedia(asset) : null)
  if (!item) return no(isProtectedPath(req.path) ? 'This protected item is locked, so it can’t be added.' : 'Add this file to the project first (Add to project), then send its range.')
  const where = rangeTarget(p.arrangement, playheadNow(), selectedRefs()[0] ?? null)
  if (!where) return no('The timeline has no panel to put it in yet.')
  let from = 0
  let seconds: number
  if (timed) {
    const range = rangeToClipTrim(req.range!, fps, item.naturalDuration)
    if (!range) return no('The marked range is outside the video.')
    from = range.in
    seconds = range.duration
  } else {
    const trim = req.range ? rangeToClipTrim(req.range, fps) : null
    const lane = p.arrangement.scenes.find((s) => s.id === where.scene)?.panels.find((q) => q.id === where.panel)
    seconds = trim ? trim.duration : itemDuration(item, p.render, p.panels[lane?.index ?? 0])
  }
  const made = addTrimmedClip(where, item, from, seconds, known ? [] : [item])
  if (!made) return no('Nothing changed.')
  if (asset) {
    void window.api.library.op({ op: 'touch', ids: [asset.id] })
    void window.api.library.prioritize(asset.prep === 'queued' ? [asset.id] : [])
  }
  return ok(timed ? `Sent ${rangeText({ start: from, end: from + seconds })} to the timeline (selected there).` : 'Sent to the timeline (selected there).')
}

async function openInSplit(h: PlayerHost, req: PlayerActionRequest): Promise<PlayerActionResult> {
  h.setView('split')
  await openSplitFile(req.path)
  const s = getSplit()
  if (s.error || !s.source) return no(s.error ?? 'The file could not be opened in Split / Trim.')
  if (req.range) {
    // The marked range is cut out as one piece (the "extract" mode), exactly as typed From/To would be.
    editSplit({ mode: 'ranges', ranges: [{ start: req.range.start, end: req.range.end }] })
    return ok('Opened in Split / Trim with the marked range as one piece.')
  }
  return ok('Opened in Split / Trim.')
}
