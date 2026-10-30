import type { Project } from '../types'
import { gutterPx, parseResolution, type PxRect } from './layouts'
import { layerBox, targetRect } from './layers'
import type { Arrangement, Scene, TextBlock, TextScript, TextStyle } from './model'
import { sceneFrames } from './resolve'

/**
 * Titles, scripts and title cards, worked out the same way for the preview and the export: which
 * block shows on which frames (repeats and loops are expanded here, from the rule), the box in
 * output pixels, fades, script splitting, subtitle import and title-card timing.
 */

/** One showing of one block: output frames [f0, f1). */
export interface Cue {
  block: number
  f0: number
  f1: number
}

export interface PlacedText {
  script: TextScript
  index: number
  cues: Cue[]
  /** Box in output pixels. */
  box: PxRect
  /** Panel rectangle a panel text is cut off at. */
  clip: PxRect | null
}

/** No script expands to more showings than this (a loop of very short blocks over a long montage). */
export const MAX_CUES = 20000

const words = (t: string): number => t.split(/\s+/).filter(Boolean).length

/** Seconds a block shows: its own length, else the script's per-block time (longer for reading when set). */
export function blockSeconds(s: Pick<TextScript, 'perBlock' | 'reading'>, b: TextBlock): number {
  if (b.duration && b.duration > 0) return b.duration
  const base = Math.max(0.1, s.perBlock)
  return s.reading && s.reading > 0 ? Math.max(base, (words(b.text) * 60) / s.reading) : base
}

/** Output frames [lo, hi) a script may show in: its scene (or the whole montage), from its start, for its span. */
export function scriptWindow(s: TextScript, a: Arrangement, fps: number): { lo: number; hi: number } | null {
  const total = Math.round(a.duration * fps)
  let lo = 0
  let hi = total
  if (s.scene !== undefined) {
    const scene = a.scenes.find((x) => x.id === s.scene)
    if (!scene) return null
    ;({ f0: lo, f1: hi } = sceneFrames(scene, fps))
  } else if (s.target === 'panel') return null
  const f0 = lo + Math.round(Math.max(0, s.start) * fps)
  let f1 = Math.min(hi, total)
  if (s.span !== undefined && s.span > 0) f1 = Math.min(f1, f0 + Math.round(s.span * fps))
  return f1 > f0 ? { lo: f0, hi: f1 } : null
}

/**
 * One pass through the blocks, in frames from the script's start: [start, end) per block, and the
 * pass length (the last block's end plus the gap) a repeat starts after.
 */
export function scriptPass(s: TextScript, fps: number): { cues: Cue[]; length: number } {
  const gap = Math.max(0, Math.round(Math.max(0, s.gap) * fps))
  const cues: Cue[] = []
  let t = 0
  let end = 0
  s.blocks.forEach((b, block) => {
    const f0 = b.at !== undefined ? Math.max(0, Math.round(b.at * fps)) : t
    const f1 = f0 + Math.max(1, Math.round(blockSeconds(s, b) * fps))
    cues.push({ block, f0, f1 })
    t = f1 + gap
    end = Math.max(end, f1)
  })
  return { cues, length: s.blocks.length ? end + gap : 0 }
}

/** Every showing of every block, in output frames, with repeats and loops expanded and cut at the window. */
export function scriptCues(s: TextScript, a: Arrangement, fps: number): Cue[] {
  const win = scriptWindow(s, a, fps)
  if (!win) return []
  const pass = scriptPass(s, fps)
  if (!pass.cues.length || pass.length <= 0) return []
  const times = s.loop ? Number.POSITIVE_INFINITY : Math.max(1, Math.floor(s.repeat ?? 1))
  const out: Cue[] = []
  for (let r = 0; r < times; r++) {
    const off = win.lo + r * pass.length
    if (off >= win.hi) break
    for (const c of pass.cues) {
      const f0 = off + c.f0
      const f1 = Math.min(win.hi, off + c.f1)
      if (f0 >= win.hi) break
      if (f1 > f0) out.push({ block: c.block, f0, f1 })
      if (out.length >= MAX_CUES) return out
    }
  }
  // Subtitle times can overlap; a later block takes over.
  out.sort((x, y) => x.f0 - y.f0)
  for (let i = 0; i + 1 < out.length; i++) if (out[i].f1 > out[i + 1].f0) out[i] = { ...out[i], f1: out[i + 1].f0 }
  return out.filter((c) => c.f1 > c.f0)
}

/** The cue showing at frame `F` (binary search), or null. */
export function cueAt(cues: Cue[], F: number): Cue | null {
  let lo = 0
  let hi = cues.length - 1
  while (lo <= hi) {
    const m = (lo + hi) >> 1
    const c = cues[m]
    if (F < c.f0) hi = m - 1
    else if (F >= c.f1) lo = m + 1
    else return c
  }
  return null
}

/** Opacity of frame `k` (0-based) of a cue lasting `n` frames: the script's opacity, each block faded in and out. */
export function textAlpha(s: Pick<TextScript, 'opacity' | 'fadeIn' | 'fadeOut'>, k: number, n: number, fps: number): number {
  const t = k / fps
  const d = n / fps
  let a = s.opacity ?? 1
  if (s.fadeIn && s.fadeIn > 0) a *= Math.min(1, Math.max(0, t / s.fadeIn))
  if (s.fadeOut && s.fadeOut > 0) a *= Math.min(1, Math.max(0, (d - t) / s.fadeOut))
  return a
}

/** Every text that shows somewhere, bottom first. */
export function placeTexts(p: Pick<Project, 'render' | 'arrangement'>, a: Arrangement = p.arrangement): PlacedText[] {
  const texts = a.texts ?? []
  if (!texts.length) return []
  const [W, H] = parseResolution(p.render.resolution)
  const gutter = gutterPx(p.render, W, H)
  const out: PlacedText[] = []
  texts.forEach((script, index) => {
    if (script.hidden || !script.blocks.some((b) => b.text.trim())) return
    const t = targetRect(script, a, W, H, gutter)
    if (!t) return
    const cues = scriptCues(script, a, p.render.fps).filter((c) => script.blocks[c.block].text.trim())
    if (!cues.length) return
    out.push({ script, index, cues, box: layerBox(script, t), clip: script.target === 'panel' ? t : null })
  })
  return out
}

/** Text sizes are given for a 1080-line picture. */
export const textScale = (W: number, H: number): number => Math.min(W, H) / 1080

/** The text a block draws (capitals when the style asks). */
export const shownText = (style: TextStyle, text: string): string => (style.uppercase ? text.toUpperCase() : text)

/** Font families the texts use. */
export function usedFonts(a: Arrangement): string[] {
  return [...new Set((a.texts ?? []).map((t) => t.style.font))]
}

export const GENERIC_FONTS = ['sans-serif', 'serif', 'monospace', 'system-ui', 'cursive', 'fantasy']

// ---------- Safe areas ----------

/** Title-safe (90 %) and action-safe (93 %) areas, as margins of the frame. */
export const SAFE_AREAS = { title: 0.05, action: 0.035 }

/** True when a frame text's box reaches outside the title-safe area. */
export function outsideTitleSafe(s: Pick<TextScript, 'target' | 'x' | 'y' | 'w' | 'h'>): boolean {
  if (s.target !== 'frame') return false
  const m = SAFE_AREAS.title
  const e = 1e-6
  return s.x < m - e || s.y < m - e || s.x + s.w > 1 - m + e || s.y + s.h > 1 - m + e
}

// ---------- Styles ----------

export const DEFAULT_STYLE: TextStyle = {
  font: 'Segoe UI',
  weight: 600,
  size: 56,
  color: '#ffffff',
  align: 'center',
  valign: 'middle',
  lineHeight: 1.2,
  outline: null,
  shadow: { color: '#000000', blur: 8, x: 0, y: 3 },
  box: null
}

export const TITLE_STYLE: TextStyle = { ...DEFAULT_STYLE, weight: 700, size: 110, shadow: { color: '#000000', blur: 14, x: 0, y: 4 } }

export const SUBTITLE_STYLE: TextStyle = {
  ...DEFAULT_STYLE,
  weight: 500,
  size: 44,
  valign: 'bottom',
  shadow: null,
  box: { color: '#000000', opacity: 0.6, padding: 14, radius: 8 }
}

/** Built-in text placements (boxes in 0..1 of the frame), all inside the title-safe area. */
export const TEXT_PLACEMENTS: { id: string; label: string; box: Pick<TextScript, 'x' | 'y' | 'w' | 'h'> }[] = [
  { id: 'centre', label: 'Centre', box: { x: 0.1, y: 0.35, w: 0.8, h: 0.3 } },
  { id: 'top', label: 'Top', box: { x: 0.1, y: 0.06, w: 0.8, h: 0.2 } },
  { id: 'lower', label: 'Lower third', box: { x: 0.08, y: 0.66, w: 0.84, h: 0.2 } },
  { id: 'subtitle', label: 'Subtitles (bottom)', box: { x: 0.1, y: 0.74, w: 0.8, h: 0.2 } },
  { id: 'left', label: 'Left column', box: { x: 0.06, y: 0.2, w: 0.4, h: 0.6 } }
]

// ---------- Edits (pure) ----------

export function newTextId(texts: TextScript[]): string {
  let n = texts.length + 1
  while (texts.some((t) => t.id === `T${n}`)) n++
  return `T${n}`
}

export function blockIds(n: number, from = 0): string[] {
  return Array.from({ length: n }, (_, i) => `b${from + i + 1}`)
}

/** Applies `patch` to one text; undefined values clear a field. */
export function updateTexts(texts: TextScript[], id: string, patch: Partial<TextScript>): TextScript[] {
  return texts.map((t) => {
    if (t.id !== id) return t
    const next = { ...t, ...patch } as TextScript
    for (const [k, v] of Object.entries(patch)) if (v === undefined) delete (next as unknown as Record<string, unknown>)[k]
    return next
  })
}

export function reorderText(texts: TextScript[], id: string, to: 'up' | 'down'): TextScript[] {
  const i = texts.findIndex((t) => t.id === id)
  const j = i + (to === 'up' ? 1 : -1)
  if (i < 0 || j < 0 || j >= texts.length) return texts
  const out = [...texts]
  ;[out[i], out[j]] = [out[j], out[i]]
  return out
}

// ---------- Splitting a script into blocks ----------

export type SplitMode = 'lines' | 'paragraphs' | 'sentences' | 'words'

/** Splits pasted text into blocks: by line, by blank-line paragraph, by sentence, or every `n` words. */
export function splitScript(text: string, mode: SplitMode, n = 8): string[] {
  const clean = text.replace(/\r\n?/g, '\n')
  let parts: string[]
  switch (mode) {
    case 'lines':
      parts = clean.split('\n')
      break
    case 'paragraphs':
      parts = clean.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, '\n'))
      break
    case 'sentences':
      parts = clean
        .replace(/\s*\n\s*/g, ' ')
        .split(/(?<=[.!?…]["'”’)]?)\s+(?=\S)/)
      break
    default: {
      const all = clean.split(/\s+/).filter(Boolean)
      const size = Math.max(1, Math.floor(n))
      parts = []
      for (let i = 0; i < all.length; i += size) parts.push(all.slice(i, i + size).join(' '))
    }
  }
  return parts.map((p) => p.trim()).filter(Boolean)
}

// ---------- Subtitle files ----------

/** Seconds from an SRT time such as 00:01:02,500 (a dot works too). */
function srtTime(s: string): number | null {
  const m = /^(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/.exec(s.trim())
  if (!m) return null
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000
}

/** Reads an SRT file into blocks with their own times. Formatting tags are dropped. Unreadable entries are counted. */
export function parseSrt(text: string): { blocks: Omit<TextBlock, 'id'>[]; skipped: number } {
  const entries = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n\s*\n/)
  const blocks: Omit<TextBlock, 'id'>[] = []
  let skipped = 0
  for (const e of entries) {
    const lines = e.split('\n').filter((l, i) => i > 0 || l.trim())
    if (!lines.length) continue
    const ti = lines.findIndex((l) => l.includes('-->'))
    if (ti < 0) {
      skipped++
      continue
    }
    const [a, b] = lines[ti].split('-->').map((x) => x.trim().split(/\s+/)[0])
    const t0 = srtTime(a)
    const t1 = srtTime(b)
    const body = lines
      .slice(ti + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\{\\[^}]*\}/g, '')
      .trim()
    if (t0 === null || t1 === null || t1 <= t0 || !body) {
      skipped++
      continue
    }
    blocks.push({ text: body, at: t0, duration: t1 - t0 })
  }
  blocks.sort((x, y) => x.at! - y.at!)
  return { blocks, skipped }
}

// ---------- Title cards ----------

export const isCard = (s: Scene): boolean => !!s.card

/** Re-times scene starts and the montage length after cards come or go. */
export function retimeScenes(a: Arrangement): void {
  let t = 0
  for (const s of a.scenes) {
    s.start = t
    t += s.duration
  }
  a.duration = t
}

export function newCardId(a: Arrangement): string {
  let n = 1
  while (a.scenes.some((s) => s.id === `card${n}`)) n++
  return `card${n}`
}

/**
 * Inserts a title card before scene `before` (scenes.length: at the end). Everything after it
 * moves later by its length: later scenes, and overlays and texts timed on the whole montage that
 * start at or after that point. Returns the card's scene.
 */
export function insertCard(a: Arrangement, before: number, duration: number, color: string, fps: number): Scene {
  const at = Math.max(0, Math.min(a.scenes.length, before))
  const d = Math.max(1 / fps, Math.round(duration * fps) / fps)
  const time = at < a.scenes.length ? a.scenes[at].start : a.duration
  const card: Scene = { id: newCardId(a), start: time, duration: d, layout: { kind: 'custom', rects: [] }, panels: [], card: { color } }
  a.scenes.splice(at, 0, card)
  shiftAfter(a, time, d)
  retimeScenes(a)
  return card
}

/** Removes a card and the texts that belong to it; what came after moves back. */
export function removeCard(a: Arrangement, id: string): void {
  const i = a.scenes.findIndex((s) => s.id === id && s.card)
  if (i < 0) return
  const card = a.scenes[i]
  a.scenes.splice(i, 1)
  if (a.texts) {
    a.texts = a.texts.filter((t) => t.scene !== id)
    if (!a.texts.length) delete a.texts
  }
  if (a.layers) {
    a.layers = a.layers.filter((l) => l.scene !== id)
    if (!a.layers.length) delete a.layers
  }
  shiftAfter(a, card.start + card.duration, -card.duration)
  retimeScenes(a)
}

/** Changes a card's length; what comes after moves by the difference. */
export function setCardDuration(a: Arrangement, id: string, duration: number, fps: number): void {
  const card = a.scenes.find((s) => s.id === id && s.card)
  if (!card) return
  const d = Math.max(1 / fps, Math.round(duration * fps) / fps)
  const delta = d - card.duration
  if (!delta) return
  shiftAfter(a, card.start + card.duration, delta)
  card.duration = d
  retimeScenes(a)
}

/** Montage-timed overlays and texts starting at or after `time` move by `delta`. */
function shiftAfter(a: Arrangement, time: number, delta: number): void {
  const e = 1e-6
  for (const l of a.layers ?? []) if (l.scene === undefined && l.start >= time - e) l.start = Math.max(0, l.start + delta)
  for (const t of a.texts ?? []) if (t.scene === undefined && t.start >= time - e) t.start = Math.max(0, t.start + delta)
}

/**
 * Puts the cards of `old` back into a freshly generated arrangement at the same places (counted in
 * non-card scenes before each), so regenerating never drops them.
 */
export function keepCards(fresh: Arrangement, old: Arrangement | undefined): Arrangement {
  const cards = (old?.scenes ?? []).map((s, i) => ({ s, before: old!.scenes.slice(0, i).filter((x) => !x.card).length })).filter((c) => c.s.card)
  if (!cards.length) return fresh
  const scenes = fresh.scenes.filter((s) => !s.card)
  const out: Scene[] = []
  let k = 0
  for (let i = 0; i <= scenes.length; i++) {
    while (k < cards.length && cards[k].before <= i) out.push({ ...cards[k++].s })
    if (i < scenes.length) out.push(scenes[i])
  }
  const a = { ...fresh, scenes: out }
  retimeScenes(a)
  return a
}
