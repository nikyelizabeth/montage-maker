import { castDraft, current } from 'immer'
import { useSyncExternalStore } from 'react'
import type { Arrangement, TextBlock, TextScript } from '../../../shared/montage/model'
import { parseResolution } from '../../../shared/montage/layouts'
import {
  blockIds,
  DEFAULT_STYLE,
  defaultTextBox,
  insertCard,
  newTextId,
  removeCard,
  reorderText,
  setCardDuration,
  SUBTITLE_STYLE,
  TEXT_PLACEMENTS,
  TITLE_STYLE,
  updateTexts
} from '../../../shared/montage/text'
import { newTextFadeIn, newTextFadeOut, newTextTiming, sizeForTarget, type Frac } from '../../../shared/montage/textPlace'
import { nudgeBy } from '../../../shared/montage/textSnap'
import { duplicateText, splitText, type TrackEdit } from '../../../shared/montage/textTrack'
import type { Project } from '../../../shared/types'
import { activePreview } from '../preview/active'
import { loadImportedFonts } from '../text/fonts'
import { getLayerSelection, selectLayer, targetFraction } from './layers'
import * as store from './project'

/** One undoable change to the text list; `coalesce` merges typing or a drag into one step. */
export function editTexts(label: string, fn: (texts: TextScript[], p: Project) => TextScript[] | null, coalesce?: string): void {
  store.edit(
    label,
    (d) => {
      const p = current(d) as Project
      const next = fn(p.arrangement.texts ?? [], p)
      if (!next) return
      if (next.length) d.arrangement.texts = castDraft(next)
      else delete d.arrangement.texts
    },
    coalesce ? { coalesce, sticky: true } : {}
  )
}

export function setText(id: string, patch: Partial<TextScript>, label: string, coalesce?: string): void {
  editTexts(label, (texts) => updateTexts(texts, id, patch), coalesce)
}

const playhead = (p: Project): number => {
  const t = activePreview()?.now() ?? 0
  return t > p.arrangement.duration - 0.5 ? 0 : Math.round(t * p.render.fps) / p.render.fps
}

/** A new text's fade-in (seconds). */
const NEW_FADE = 0.5

/**
 * When a new text made at output frame `F` shows (inside the montage, or a scene from `from` for
 * `length` s): it starts its fade-in before the playhead, so the paused playhead frame shows it fully;
 * with no room for that (the stretch's first moments) it has no fade-in instead.
 */
function newTextTimes(F: number, fps: number, from: number, length: number): { start: number; span: number; fadeIn: number; fadeOut: number } {
  const { start, span, into } = newTextTiming(F, fps, from, length, 4, NEW_FADE)
  return { start, span, fadeIn: newTextFadeIn(into, NEW_FADE), fadeOut: newTextFadeOut(into, span, NEW_FADE) }
}

/** A title over the montage, at the playhead, for four seconds. */
export function addTitle(): void {
  let id = ''
  editTexts('Add title', (texts, p) => {
    const fps = p.render.fps
    const { start, span, fadeIn, fadeOut } = newTextTimes(Math.round(playhead(p) * fps), fps, 0, p.arrangement.duration)
    id = newTextId(texts)
    const t: TextScript = {
      id,
      name: 'Title',
      kind: 'title',
      target: 'frame',
      start,
      span,
      ...TEXT_PLACEMENTS[0].box,
      blocks: [{ id: 'b1', text: 'Your title' }],
      perBlock: span,
      gap: 0,
      fadeIn,
      fadeOut,
      style: TITLE_STYLE
    }
    return [...texts, t]
  })
  if (id) selectLayer(id)
}

/** Where a text made in the preview goes: the whole frame, or one panel of a scene (cut off at its edges). */
export type PreviewTextTarget = { target: 'frame' } | { target: 'panel'; scene: string; panel: number }

/**
 * A title made in the preview (spec §21) at output frame `F`, with its box (0..1 of the target);
 * one undo step. It's selected (preview, Text panel, timeline) and its words open for editing.
 */
export function addTextInPreview(to: PreviewTextTarget, box: Frac, F: number, target: Frac): string {
  let id = ''
  editTexts('Add text', (texts, p) => {
    const fps = p.render.fps
    const scene = to.target === 'panel' ? p.arrangement.scenes.find((s) => s.id === to.scene) : undefined
    if (to.target === 'panel' && !scene) return null
    const { start, span, fadeIn, fadeOut } = scene ? newTextTimes(F, fps, scene.start, scene.duration) : newTextTimes(F, fps, 0, p.arrangement.duration)
    id = newTextId(texts)
    const t: TextScript = {
      id,
      name: 'Text',
      kind: 'title',
      ...(to.target === 'panel' ? { target: 'panel', scene: to.scene, panel: to.panel } : { target: 'frame' }),
      start,
      span,
      ...box,
      blocks: [{ id: 'b1', text: 'Your text' }],
      perBlock: span,
      gap: 0,
      fadeIn,
      fadeOut,
      style: to.target === 'panel' ? { ...TITLE_STYLE, size: sizeForTarget(TITLE_STYLE.size, target) } : TITLE_STYLE
    }
    return [...texts, t]
  })
  if (id) {
    selectLayer(id)
    requestTextEdit(id)
  }
  return id
}

// ---- Editing a text's words in place on the preview ----

let editRequest: { id: string; n: number } | null = null
let editRequests = 0
const editListeners = new Set<() => void>()

/** Asks the preview to open its in-place editor on text `id` (after it's made there). */
export function requestTextEdit(id: string): void {
  editRequest = { id, n: ++editRequests }
  for (const l of editListeners) l()
}

export const getTextEditRequest = (): { id: string; n: number } | null => editRequest

export function useTextEditRequest(): { id: string; n: number } | null {
  return useSyncExternalStore(
    (cb) => {
      editListeners.add(cb)
      return () => editListeners.delete(cb)
    },
    () => editRequest
  )
}

/** Sets the words of one block of a text (one undo step); nothing for locked texts or no change. */
export function setBlockText(id: string, blockId: string, text: string): void {
  editTexts('Edit text', (ts) => {
    const t = ts.find((x) => x.id === id)
    const b = t?.blocks.find((x) => x.id === blockId)
    if (!t || !b || t.locked || b.text === text) return null
    return updateTexts(ts, id, { blocks: t.blocks.map((x) => (x.id === blockId ? { ...x, text } : x)) })
  })
}

/** A script from split blocks (or subtitle blocks with their own times), from the start. */
export function addScript(name: string, blocks: Omit<TextBlock, 'id'>[], extra: Partial<TextScript> = {}): void {
  let id = ''
  const timed = blocks.some((b) => b.at !== undefined)
  editTexts(timed ? 'Import subtitles' : 'Add script', (texts) => {
    id = newTextId(texts)
    const ids = blockIds(blocks.length)
    const t: TextScript = {
      id,
      name,
      kind: 'script',
      target: 'frame',
      start: 0,
      ...(timed ? TEXT_PLACEMENTS[3].box : TEXT_PLACEMENTS[2].box),
      blocks: blocks.map((b, i) => ({ ...b, id: ids[i] })),
      perBlock: 3,
      gap: timed ? 0 : 0.2,
      fadeIn: timed ? undefined : 0.2,
      fadeOut: timed ? undefined : 0.2,
      style: timed ? SUBTITLE_STYLE : { ...DEFAULT_STYLE, valign: 'bottom' },
      ...extra
    }
    return [...texts, t]
  })
  if (id) selectLayer(id)
}

/** Replaces a script's blocks (from the split dialog). */
export function replaceBlocks(id: string, blocks: Omit<TextBlock, 'id'>[], extra: Partial<TextScript> = {}): void {
  const ids = blockIds(blocks.length)
  setText(id, { blocks: blocks.map((b, i) => ({ ...b, id: ids[i] })), ...extra }, 'Replace script text')
}

export const fmtSec = (s: number): string => `${(Math.round(s * 10) / 10).toFixed(1)} s`

/** Inserts a title card with its text; everything after it moves later (one undo step). */
export function insertTitleCard(before: number, duration: number, color: string, text: string): void {
  let id = ''
  store.edit(`Insert title card (+${fmtSec(duration)})`, (d) => {
    const a = d.arrangement as unknown as Arrangement
    const card = insertCard(a, before, duration, color, d.render.fps)
    const texts = a.texts ?? []
    id = newTextId(texts)
    const t: TextScript = {
      id,
      name: 'Title card',
      kind: 'title',
      target: 'frame',
      scene: card.id,
      start: 0,
      ...TEXT_PLACEMENTS[0].box,
      blocks: [{ id: 'b1', text: text || 'Title' }],
      perBlock: card.duration,
      gap: 0,
      fadeIn: 0.4,
      fadeOut: 0.4,
      style: TITLE_STYLE
    }
    a.texts = [...texts, t]
  })
  if (id) selectLayer(id)
}

export function removeTitleCard(id: string, duration: number): void {
  store.edit(`Remove title card (−${fmtSec(duration)})`, (d) => removeCard(d.arrangement as unknown as Arrangement, id))
}

export function setTitleCardLength(id: string, duration: number): void {
  store.edit(
    'Title card length',
    (d) => {
      const a = d.arrangement as unknown as Arrangement
      const before = a.scenes.find((s) => s.id === id)?.duration ?? 0
      setCardDuration(a, id, duration, d.render.fps)
      const after = a.scenes.find((s) => s.id === id)?.duration ?? 0
      // A card's own title follows its length when it filled the card.
      for (const t of a.texts ?? []) if (t.scene === id && Math.abs(t.perBlock - before) < 1e-6 && t.blocks.length === 1) t.perBlock = after
    },
    { coalesce: `card:${id}`, sticky: true }
  )
}

export function setTitleCardColor(id: string, color: string): void {
  store.edit(
    'Title card colour',
    (d) => {
      const s = d.arrangement.scenes.find((x) => x.id === id)
      if (s?.card) s.card.color = color
    },
    { coalesce: `cardcolor:${id}`, sticky: true }
  )
}

/** Adds font files to the project (named after the file); returns the files that couldn't be loaded. */
export async function importFonts(paths: string[]): Promise<string[]> {
  const fonts = paths.map((path) => ({ family: path.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, ''), path }))
  const failed = await loadImportedFonts(fonts, window.api.text.readFont)
  const good = fonts.filter((f) => !failed.includes(f.family))
  if (good.length) {
    store.edit(good.length === 1 ? `Import font ${good[0].family}` : `Import ${good.length} fonts`, (d) => {
      const keep = (d.fonts ?? []).filter((f) => !good.some((g) => g.family === f.family))
      d.fonts = [...keep, ...good]
    })
  }
  return fonts.filter((f) => failed.includes(f.family)).map((f) => f.path)
}

/** Every text using font `from` uses `to` instead (an explicit, undoable replacement). */
export function replaceFont(from: string, to: string): void {
  editTexts(`Replace font ${from} with ${to}`, (texts) => texts.map((t) => (t.style.font === from ? { ...t, style: { ...t.style, font: to } } : t)))
}

// ---- Safe-area guides on the preview (a view setting, not part of the project) ----

let safe = false
const safeListeners = new Set<() => void>()

export function setSafeAreas(on: boolean): void {
  safe = on
  for (const l of safeListeners) l()
}

export function useSafeAreas(): boolean {
  return useSyncExternalStore(
    (cb) => {
      safeListeners.add(cb)
      return () => safeListeners.delete(cb)
    },
    () => safe
  )
}

/**
 * A timeline drag on one text (spec §19): only the changed fields are set, so each pointer move
 * records a small step, and `coalesce` makes the whole drag one undo step.
 */
export function editTextFields(id: string, edit: TrackEdit, label: string, coalesce?: string): void {
  store.edit(
    label,
    (d) => {
      const t = d.arrangement.texts?.find((x) => x.id === id)
      if (!t) return
      const set = (o: Record<string, unknown>, fields: Record<string, unknown>): void => {
        for (const [k, v] of Object.entries(fields)) {
          if (v === undefined) delete o[k]
          else if (o[k] !== v) o[k] = castDraft(v)
        }
      }
      set(t as unknown as Record<string, unknown>, edit.patch as Record<string, unknown>)
      if (edit.block) {
        const { index, ...fields } = edit.block
        const b = t.blocks[index]
        if (b) set(b as unknown as Record<string, unknown>, fields)
      }
    },
    coalesce ? { coalesce, sticky: true } : {}
  )
}

/** A copy of a text over all others (unlocked, so it can be moved at once). */
export function duplicateTextById(id: string): void {
  let made = ''
  editTexts('Duplicate text', (ts) => {
    const t = ts.find((x) => x.id === id)
    if (!t) return null
    made = newTextId(ts)
    return [...ts, duplicateText(structuredClone(t), made)]
  })
  if (made) selectLayer(made)
}

/**
 * Moves text `id` by `dx`, `dy` output pixels (arrow keys on the preview); a burst of presses is one
 * undo step. Locked texts don't move.
 */
export function nudgeText(id: string, dx: number, dy: number): void {
  store.edit(
    'Nudge text',
    (d) => {
      const p = current(d) as Project
      const t = d.arrangement.texts?.find((x) => x.id === id)
      if (!t || t.locked) return
      const tf = targetFraction(p, t)
      if (!tf) return
      const [W, H] = parseResolution(p.render.resolution)
      const m = nudgeBy(dx, dy, tf, W, H)
      t.x += m.x
      t.y += m.y
    },
    { coalesce: `nudge:${id}` }
  )
}

/** Puts text `id` back in its default box (`defaultTextBox`); one undo step, nothing for locked texts or no change. */
export function resetTextPosition(id: string): void {
  editTexts('Reset text position', (ts) => {
    const t = ts.find((x) => x.id === id)
    if (!t || t.locked) return null
    const b = defaultTextBox(t)
    if (b.x === t.x && b.y === t.y && b.w === t.w && b.h === t.h) return null
    return updateTexts(ts, id, b)
  })
}

const ORDER_LABEL = { up: 'Bring text forward', down: 'Send text backward', front: 'Bring text to front', back: 'Send text to back' } as const

/** Changes text `id`'s drawing order (one undo step); nothing for locked texts or when it's already there. */
export function arrangeText(id: string, to: 'up' | 'down' | 'front' | 'back'): void {
  editTexts(ORDER_LABEL[to], (ts) => {
    if (ts.find((x) => x.id === id)?.locked) return null
    const next = reorderText(ts, id, to)
    return next === ts ? null : next
  })
}

export function removeText(id: string): void {
  editTexts('Delete text', (ts) => (ts.some((x) => x.id === id && !x.locked) ? ts.filter((x) => x.id !== id) : null))
  if (getLayerSelection() === id && !store.getState().project.arrangement.texts?.some((x) => x.id === id)) selectLayer(null)
}

/** Splits a text at montage time `time` into two that show as before (one undo step); false when it can't be split there. */
export function splitTextAt(id: string, time: number): boolean {
  let ok = false
  editTexts('Split text', (ts, p) => {
    const i = ts.findIndex((x) => x.id === id)
    if (i < 0) return null
    const parts = splitText(ts[i], p.arrangement, p.render.fps, Math.round(time * p.render.fps), newTextId(ts))
    if (!parts) return null
    ok = true
    return [...ts.slice(0, i), parts[0], parts[1], ...ts.slice(i + 1)]
  })
  return ok
}

/** The appearance or block focused in the timeline or the Text panel (kept in step between them). */
export interface TextItemRef {
  text: string
  occ?: string
  block?: number
}
let focused: TextItemRef | null = null
const focusListeners = new Set<() => void>()
export function focusTextItem(r: TextItemRef | null): void {
  if (r === focused || (r && focused && r.text === focused.text && r.occ === focused.occ && r.block === focused.block)) return
  focused = r
  for (const l of focusListeners) l()
}
export const getTextItem = (): TextItemRef | null => focused
export function useTextItem(): TextItemRef | null {
  return useSyncExternalStore(
    (cb) => {
      focusListeners.add(cb)
      return () => focusListeners.delete(cb)
    },
    () => focused
  )
}
