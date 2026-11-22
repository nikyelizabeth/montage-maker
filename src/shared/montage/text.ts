import { parseVtt, srtToVtt } from '../player'
import type { Project } from '../types'
import { gutterPx, parseResolution, type PxRect } from './layouts'
import { layerBox, targetRect } from './layers'
import type { Arrangement, OccurrenceOverride, Scene, TextBlock, TextFit, TextSchedule, TextScript, TextStyle } from './model'
import { sceneFrames } from './resolve'
import { insertScene, removeScene, setSceneLength } from './scenes'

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
  /** The text as drawn (a repeating text's appearance with its own box or wording is a copy with them). */
  script: TextScript
  index: number
  /** Unique among the placed texts: a repeating text can place several (per panel box, override or overlap lane). */
  key: string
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

/** Plays `pass` `times` times from frame `lo`, cut at `hi`; overlapping subtitle times: a later block takes over. */
function expandPass(pass: { cues: Cue[]; length: number }, times: number, lo: number, hi: number): Cue[] {
  const out: Cue[] = []
  for (let r = 0; r < times && out.length < MAX_CUES; r++) {
    const off = lo + r * pass.length
    if (off >= hi) break
    for (const c of pass.cues) {
      const f0 = off + c.f0
      const f1 = Math.min(hi, off + c.f1)
      if (f0 >= hi) break
      if (f1 > f0) out.push({ block: c.block, f0, f1 })
      if (out.length >= MAX_CUES) break
    }
  }
  return trimOverlaps(out)
}

/** Sorts cues by start; where two overlap, the later one takes over. */
function trimOverlaps(cues: Cue[]): Cue[] {
  cues.sort((x, y) => x.f0 - y.f0)
  for (let i = 0; i + 1 < cues.length; i++) if (cues[i].f1 > cues[i + 1].f0) cues[i] = { ...cues[i], f1: cues[i + 1].f0 }
  return cues.filter((c) => c.f1 > c.f0)
}

const playTimes = (s: Pick<TextScript, 'loop' | 'repeat'>): number => (s.loop ? Number.POSITIVE_INFINITY : Math.max(1, Math.floor(s.repeat ?? 1)))

/** True when a text follows its repeat rule (only texts on the whole montage do). */
export const isScheduled = (s: TextScript): s is TextScript & { schedule: TextSchedule } => !!s.schedule && s.scene === undefined

/** Every showing of every block, in output frames, with repeats and loops expanded and cut at the window. */
export function scriptCues(s: TextScript, a: Arrangement, fps: number): Cue[] {
  if (isScheduled(s)) return trimOverlaps(scheduledParts(s, a, fps).flatMap((p) => p.cues)).slice(0, MAX_CUES)
  s = fitScript(s, a, fps)
  const win = scriptWindow(s, a, fps)
  if (!win) return []
  const pass = scriptPass(s, fps)
  if (!pass.cues.length || pass.length <= 0) return []
  return expandPass(pass, playTimes(s), win.lo, win.hi)
}

// ---------- Repeat schedules ----------

/** One appearance of a repeating text: output frames [f0, f1), with its stable id. */
export interface Occurrence {
  /** 'once', 'range', the id of the original scene it starts at ('scenes'), or n1, n2… in order ('seconds'). */
  id: string
  f0: number
  f1: number
  /** Skipped by an override: listed (for editing) but never shown, and it does not cut the one before short. */
  skipped: boolean
  override?: OccurrenceOverride
  /** Its length was set (the schedule's or its own duration): the last block stays up to fill it. */
  fixed: boolean
}

/** Scenes that count for 'every N scenes': all but inserted title cards. */
export const originalScenes = (a: Arrangement): Scene[] => a.scenes.filter((s) => !s.card)

/** The appearances of a repeating text, in order (none for other texts). Worked out from the rule each time. */
export function scheduleOccurrences(s: TextScript, a: Arrangement, fps: number): Occurrence[] {
  if (!isScheduled(s)) return []
  const sc = s.schedule
  const total = Math.round(a.duration * fps)
  const lo = Math.min(total, Math.round(Math.max(0, sc.from ?? 0) * fps))
  const hi = sc.to !== undefined && sc.to > 0 ? Math.min(total, Math.round(sc.to * fps)) : total
  if (hi <= lo) return []
  const pass = scriptPass(s, fps)
  if (!pass.cues.length || pass.length <= 0) return []
  const gap = Math.round(Math.max(0, s.gap) * fps)
  const play = s.loop ? null : (playTimes(s) - 1) * pass.length + Math.max(1, pass.length - gap)
  const frames = (sec: number | undefined): number | null => (sec !== undefined && sec > 0 ? Math.max(1, Math.round(sec * fps)) : null)
  const fixed = sc.mode === 'continuous' || sc.mode === 'whole' ? hi - lo : frames(sc.duration)
  const overrides = sc.overrides ?? {}
  const most = sc.count !== undefined && sc.count > 0 ? Math.floor(sc.count) : Number.POSITIVE_INFINITY
  const raw: Occurrence[] = []
  /** Adds an appearance due at frame `at`; returns its length by the rule (before trimming). */
  const add = (id: string, at: number): number => {
    const o = overrides[id]
    const own = frames(o?.duration)
    const len = own ?? fixed ?? play ?? hi - at
    const f0 = Math.max(lo, at + Math.round((o?.shift ?? 0) * fps))
    raw.push({ id, f0, f1: f0 + len, skipped: !!o?.skip, override: o, fixed: own !== null || fixed !== null })
    return len
  }
  const offset = Math.max(0, sc.offset ?? 0)
  switch (sc.mode) {
    case 'once': {
      let at = lo + Math.round(offset * fps)
      if (sc.atScene !== undefined) {
        const scene = originalScenes(a).find((x) => x.id === sc.atScene)
        if (!scene) return []
        at = sceneFrames(scene, fps).f0
      }
      if (at >= lo && at < hi) add('once', at)
      break
    }
    case 'scenes': {
      const every = Math.max(1, Math.floor(sc.every ?? 1))
      const orig = originalScenes(a)
      let n = 0
      for (let i = Math.floor(offset); i < orig.length && n < most; i += every) {
        const at = sceneFrames(orig[i], fps).f0
        if (at < lo) continue
        if (at >= hi) break
        add(orig[i].id, at)
        n++
      }
      break
    }
    case 'seconds': {
      const step = Math.round(Math.max(0, sc.every ?? 0) * fps)
      if (step < 1) return []
      let at = lo + Math.round(offset * fps)
      for (let k = 1; at < hi && k <= most && raw.length < MAX_CUES; k++) {
        const len = add(`n${k}`, at)
        at += sc.measure === 'gap' ? len + step : step
      }
      break
    }
    default:
      add('range', lo)
  }
  raw.sort((x, y) => x.f0 - y.f0)
  const live = raw.filter((o) => !o.skipped)
  if (sc.overlap !== 'allow') for (let i = 0; i + 1 < live.length; i++) live[i].f1 = Math.min(live[i].f1, live[i + 1].f0)
  for (const o of raw) o.f1 = Math.min(o.f1, hi)
  return raw.filter((o) => o.f1 > o.f0)
}

/** Blocks shown in one appearance: the script's play (loops fill it), the last block held when its length was set. */
function occurrenceCues(s: TextScript, o: Occurrence, fps: number): Cue[] {
  const pass = scriptPass(s, fps)
  const loop = !!s.loop || s.schedule?.mode === 'continuous'
  const cues = expandPass(pass, loop ? Number.POSITIVE_INFINITY : playTimes(s), o.f0, o.f1)
  if (o.fixed && !loop && cues.length) cues[cues.length - 1] = { ...cues[cues.length - 1], f1: o.f1 }
  return cues
}

/** Showings of one appearance; panel texts are cut per scene (`scene` set) and hidden where the panel is missing. */
export interface ScheduledPart {
  occurrence: Occurrence
  cues: Cue[]
  scene?: Scene
}

/** Every shown appearance of a repeating text, with its cues. */
export function scheduledParts(s: TextScript, a: Arrangement, fps: number): ScheduledPart[] {
  const out: ScheduledPart[] = []
  let count = 0
  for (const o of scheduleOccurrences(s, a, fps)) {
    if (o.skipped || count >= MAX_CUES) continue
    const cues = occurrenceCues(s, o, fps)
    if (s.target !== 'panel') {
      out.push({ occurrence: o, cues })
      count += cues.length
      continue
    }
    for (const scene of a.scenes) {
      if (!scene.panels.some((p) => p.index === s.panel)) continue
      const { f0, f1 } = sceneFrames(scene, fps)
      if (f1 <= o.f0 || f0 >= o.f1) continue
      const cut = cues.map((c) => ({ block: c.block, f0: Math.max(c.f0, f0), f1: Math.min(c.f1, f1) })).filter((c) => c.f1 > c.f0)
      if (cut.length) out.push({ occurrence: o, cues: cut, scene })
      count += cut.length
    }
  }
  return out
}

/** The text as one appearance draws it: its own box and wording when it has them. */
export function occurrenceScript(s: TextScript, o?: OccurrenceOverride): TextScript {
  if (!o?.box && !o?.text) return s
  const text = o.text ?? {}
  return { ...s, ...(o.box ?? {}), blocks: s.blocks.map((b) => (text[b.id] !== undefined ? { ...b, text: text[b.id] } : b)) }
}

/** Override ids that no longer match an appearance (their scene was removed or the rule changed). */
export function orphanOverrides(s: TextScript, a: Arrangement, fps: number): string[] {
  const ids = Object.keys(s.schedule?.overrides ?? {})
  if (!ids.length) return []
  const seen = new Set(scheduleOccurrences(s, a, fps).map((o) => o.id))
  return ids.filter((id) => !seen.has(id))
}

/**
 * Edits one appearance: `patch` merges into its override (undefined values clear a field), null
 * resets it to the repeating settings. A text without a schedule is returned unchanged.
 */
export function overrideOccurrence(s: TextScript, id: string, patch: Partial<OccurrenceOverride> | null): TextScript {
  if (!s.schedule) return s
  const overrides = { ...(s.schedule.overrides ?? {}) }
  if (patch === null) delete overrides[id]
  else {
    const next: Record<string, unknown> = { ...(overrides[id] ?? {}), ...patch }
    for (const [k, v] of Object.entries(next)) if (v === undefined) delete next[k]
    if (Object.keys(next).length) overrides[id] = next as OccurrenceOverride
    else delete overrides[id]
  }
  const { overrides: _old, ...rest } = s.schedule
  return { ...s, schedule: Object.keys(overrides).length ? { ...rest, overrides } : rest }
}

/**
 * Whether a repeat rule uses settings only Advanced Mode edits (spec §23): another mode than every N
 * scenes or seconds, a first appearance, range, count, gap interval, overlapping, or changes to
 * single appearances. Quick Mode shows such a rule without changing it.
 */
export function advancedSchedule(sc: TextSchedule | undefined): boolean {
  if (!sc) return false
  if (sc.mode !== 'scenes' && sc.mode !== 'seconds') return true
  return sc.offset !== undefined || sc.from !== undefined || sc.to !== undefined || sc.count !== undefined || sc.measure !== undefined || sc.overlap !== undefined || !!(sc.overrides && Object.keys(sc.overrides).length)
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
    if (isScheduled(script)) {
      out.push(...placeScheduled(script, index, a, W, H, gutter, p.render.fps))
      return
    }
    const t = targetRect(script, a, W, H, gutter)
    if (!t) return
    const cues = scriptCues(script, a, p.render.fps).filter((c) => script.blocks[c.block].text.trim())
    if (!cues.length) return
    out.push({ script, index, key: `${index}`, cues, box: layerBox(script, t), clip: script.target === 'panel' ? t : null })
  })
  return out
}

/**
 * A repeating text as placed texts: appearances sharing a box (and wording) share one, with cues
 * that never overlap; overlapping appearances ('allow') go to separate lanes.
 */
function placeScheduled(script: TextScript, index: number, a: Arrangement, W: number, H: number, gutter: number, fps: number): PlacedText[] {
  const laneEnds: number[] = []
  const lanes = new Map<Occurrence, number>()
  const groups = new Map<string, PlacedText>()
  for (const part of scheduledParts(script, a, fps)) {
    const o = part.occurrence
    let lane = lanes.get(o)
    if (lane === undefined) {
      lane = laneEnds.findIndex((end) => end <= o.f0)
      if (lane < 0) lane = laneEnds.length
      laneEnds[lane] = o.f1
      lanes.set(o, lane)
    }
    const s = occurrenceScript(script, o.override)
    const t = part.scene ? targetRect({ target: 'panel', scene: part.scene.id, panel: script.panel }, a, W, H, gutter) : targetRect(script, a, W, H, gutter)
    if (!t) continue
    const cues = part.cues.filter((c) => s.blocks[c.block].text.trim())
    if (!cues.length) continue
    const box = layerBox(s, t)
    const clip = script.target === 'panel' ? t : null
    const own = o.override?.box || o.override?.text ? o.id : ''
    const k = `${lane}|${box.x},${box.y},${box.w},${box.h}|${clip ? `${clip.x},${clip.y},${clip.w},${clip.h}` : ''}|${own}`
    const g = groups.get(k)
    if (g) g.cues.push(...cues)
    else groups.set(k, { script: s, index, key: '', cues: [...cues], box, clip })
  }
  return [...groups.values()].map((g, n) => ({ ...g, key: n ? `${index}_${n}` : `${index}`, cues: trimOverlaps(g.cues) }))
}

// ---------- Scrolling ----------

/** Scrolling texts with more showings than this are drawn still (the export's crop expression grows with each). */
export const MAX_SCROLL_CUES = 400

/** How a placed text scrolls, or null (none, or too many showings). */
export function scrollOf(pt: Pick<PlacedText, 'script' | 'cues'>): 'up' | 'left' | null {
  return pt.script.scroll && pt.cues.length <= MAX_SCROLL_CUES ? pt.script.scroll : null
}

/**
 * What laying these texts over the export costs, for the estimator (spec §23): images to draw (one
 * per block a text uses), megapixel-frames composited (its box from its first showing to its last,
 * as the overlay step runs; a scrolling text also crops its image on each of those frames, so
 * twice) and overlay steps in the graph (one per placed text).
 */
export function textWork(texts: PlacedText[]): { images: number; mpf: number; chains: number } {
  let images = 0
  let mpf = 0
  for (const t of texts) {
    if (!t.cues.length) continue
    images += new Set(t.cues.map((c) => c.block)).size
    const frames = t.cues[t.cues.length - 1].f1 - t.cues[0].f0
    mpf += (t.box.w * t.box.h * frames * (scrollOf(t) ? 2 : 1)) / 1e6
  }
  return { images, mpf, chains: texts.length }
}

/**
 * Pixels a scrolling block has moved at frame `k` of a showing `n` frames long, over `travel`
 * pixels (box size plus the block's own length). Whole pixels, as the export's crop takes them.
 */
export function scrollOffset(k: number, n: number, travel: number): number {
  return Math.max(0, Math.min(travel, Math.floor((travel * k) / Math.max(1, n) + 1e-4)))
}

/**
 * The export's crop position for a scrolling text, as an FFmpeg expression of `t` (seconds from the
 * text's first frame `first`): for each showing, `scrollOffset` of its frame. Commas are escaped for
 * a filter graph. `travel` gives each block's travel in pixels.
 */
export function scrollCropExpr(cues: Cue[], first: number, F: number, travel: (block: number) => number): string {
  const n = (v: number): string => String(Math.round(v * 1e6) / 1e6)
  const terms = cues.map((c) => {
    const a = c.f0 - first
    const b = c.f1 - first
    const T = travel(c.block)
    return `gte(t\\,${n((a - 0.5) / F)})*lt(t\\,${n((b - 0.5) / F)})*min(${T}\\,floor(${T}*(t*${F}-${a})/${b - a}+0.0001))`
  })
  return terms.length ? `max(0\\,${terms.join('+')})` : '0'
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

/**
 * Built-in caption and title looks (CA-caption-polish). Plain TextStyle values: applying one is an
 * ordinary style edit (one undo step) and the export draws it through the same text pipeline as the
 * preview, so a preset needs no second renderer. Texts saved before presets existed are untouched.
 */
export const CAPTION_STYLE_PRESETS: { id: string; name: string; style: TextStyle }[] = [
  { id: 'caption-plate', name: 'Caption: plate', style: SUBTITLE_STYLE },
  {
    id: 'caption-outline',
    name: 'Caption: outline',
    style: { ...SUBTITLE_STYLE, weight: 700, shadow: null, box: null, outline: { color: '#000000', width: 5 } }
  },
  {
    id: 'caption-social',
    name: 'Caption: bold social',
    style: { ...SUBTITLE_STYLE, weight: 800, size: 64, uppercase: true, lineHeight: 1.1, shadow: { color: '#000000', blur: 6, x: 0, y: 3 }, box: null, outline: { color: '#000000', width: 7 } }
  },
  {
    id: 'caption-highlight',
    name: 'Caption: yellow',
    style: { ...SUBTITLE_STYLE, weight: 700, color: '#ffe14d', shadow: null, box: null, outline: { color: '#000000', width: 5 } }
  },
  { id: 'title-bold', name: 'Title: bold', style: TITLE_STYLE }
]

/** Largest subtitle file text (characters) read into text blocks; a bigger one is refused. */
export const MAX_SUBTITLE_CHARS = 2_000_000

/**
 * Reads SubRip or WebVTT text into timed blocks. VTT goes through the player's `parseVtt` (one reader),
 * SRT through `parseSrt`. Tags are dropped, at most MAX_CUES blocks are kept, and oversized or
 * cue-less text is refused with a reason instead of throwing.
 */
export function parseSubtitles(text: string): { blocks: Omit<TextBlock, 'id'>[]; skipped: number; error?: string } {
  if (text.length > MAX_SUBTITLE_CHARS) return { blocks: [], skipped: 0, error: 'The subtitle file is too large.' }
  const t = text.replace(/^﻿/, '')
  let r: { blocks: Omit<TextBlock, 'id'>[]; skipped: number }
  if (/^WEBVTT/.test(t)) {
    const vtt = srtToVtt(t)
    const cues = vtt ? parseVtt(vtt) : []
    const blocks = cues
      .map((c) => ({ text: c.text.replace(/<[^>]+>/g, '').replace(/\{\\[^}]*\}/g, '').trim(), at: c.start, duration: c.end - c.start }))
      .filter((b) => b.text)
    r = { blocks, skipped: Math.max(0, t.split(/\n\s*\n/).filter((e) => e.includes('-->')).length - blocks.length) }
  } else r = parseSrt(t)
  if (!r.blocks.length) return { ...r, error: 'There are no readable subtitles in that file.' }
  if (r.blocks.length > MAX_CUES) return { blocks: r.blocks.slice(0, MAX_CUES), skipped: r.skipped + r.blocks.length - MAX_CUES }
  return r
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

/**
 * Moves a text in the drawing order (later = drawn over, in the preview and the export): one place
 * up (forward) or down (backward), or to the front (top) or back (bottom). The same list when it
 * can't move.
 */
export function reorderText(texts: TextScript[], id: string, to: 'up' | 'down' | 'front' | 'back'): TextScript[] {
  const i = texts.findIndex((t) => t.id === id)
  const j = to === 'up' ? i + 1 : to === 'down' ? i - 1 : to === 'front' ? texts.length - 1 : 0
  if (i < 0 || j < 0 || j >= texts.length || j === i) return texts
  const out = [...texts]
  const [t] = out.splice(i, 1)
  out.splice(j, 0, t)
  return out
}

/**
 * A text's default box (Reset position): the placement texts of its kind are made with, as the box
 * a text was first given isn't stored. Subtitles (blocks with their own times) → bottom; other
 * scripts → lower third; titles → centre.
 */
export function defaultTextBox(t: Pick<TextScript, 'kind' | 'blocks'>): Pick<TextScript, 'x' | 'y' | 'w' | 'h'> {
  const id = t.kind === 'script' ? (t.blocks.some((b) => b.at !== undefined) ? 'subtitle' : 'lower') : 'centre'
  return { ...TEXT_PLACEMENTS.find((p) => p.id === id)!.box }
}

// ---------- Splitting a script into blocks ----------

export type SplitMode = 'lines' | 'paragraphs' | 'sentences' | 'words' | 'length'

const chars = (t: string): number => [...t].length

/**
 * Packs a paragraph into pieces of at most `max` characters, breaking only between words (a word
 * longer than `max` stays whole). Text without spaces (Chinese, Japanese…) breaks between the
 * words `Intl.Segmenter` finds.
 */
function packWords(text: string, max: number): string[] {
  const tokens: { t: string; sep: string }[] = []
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (chars(word) <= max || typeof Intl.Segmenter !== 'function') {
      tokens.push({ t: word, sep: ' ' })
      continue
    }
    let first = true
    for (const seg of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(word)) {
      tokens.push({ t: seg.segment, sep: first ? ' ' : '' })
      first = false
    }
  }
  const out: string[] = []
  let cur = ''
  for (const { t, sep } of tokens) {
    if (cur && chars(cur) + chars(sep) + chars(t) > max) {
      out.push(cur)
      cur = t
    } else cur = cur ? cur + sep + t : t
  }
  if (cur) out.push(cur)
  return out
}

/**
 * Splits pasted text into blocks: by line, by blank-line paragraph, by sentence, every `n` words,
 * or ('length') paragraphs packed into blocks of at most `n` characters without splitting words.
 */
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
    case 'length':
      parts = clean.split(/\n\s*\n/).flatMap((p) => packWords(p, Math.max(1, Math.floor(n))))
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

// ---------- Fitting scripts to time ----------

/** Words per minute assumed for the too-short check when a script sets no reading speed. */
export const DEFAULT_READING = 200

/** Seconds a block needs to be read: its words at the script's reading speed (200 wpm unless set), at least half a second. */
export function readableSeconds(s: Pick<TextScript, 'reading'>, b: TextBlock): number {
  return Math.max(0.5, (words(b.text) * 60) / (s.reading && s.reading > 0 ? s.reading : DEFAULT_READING))
}

/** Lengths for `blocks` sharing `seconds` with `gap` between them: own lengths kept, the rest by text length or equally. */
function share(blocks: TextBlock[], seconds: number, gap: number, weight: TextFit['weight']): number[] {
  const own = blocks.reduce((n, b) => n + (b.duration && b.duration > 0 ? b.duration : 0), 0)
  const free = blocks.filter((b) => !(b.duration && b.duration > 0))
  const left = Math.max(0, seconds - Math.max(0, blocks.length - 1) * Math.max(0, gap) - own)
  const w = (b: TextBlock): number => (weight === 'equal' ? 1 : Math.max(1, chars(b.text.trim())))
  const total = free.reduce((n, b) => n + w(b), 0)
  return blocks.map((b) => (b.duration && b.duration > 0 ? b.duration : total ? Math.max(1e-3, (left * w(b)) / total) : 1e-3))
}

/** The fit's range in montage seconds, or null when empty. */
export function fitRange(f: TextFit, a: Arrangement): { from: number; to: number } | null {
  const from = Math.max(0, f.from ?? 0)
  const to = f.to !== undefined && f.to > 0 ? Math.min(a.duration, f.to) : a.duration
  return to > from ? { from, to } : null
}

/**
 * The script with its fit worked out for this montage: start and span from the range, block lengths
 * (and starts, by scene) set. Other scripts are returned unchanged.
 */
export function fitScript(s: TextScript, a: Arrangement, fps: number): TextScript {
  if (!s.fit || s.scene !== undefined || isScheduled(s) || !s.blocks.length) return s
  const r = fitRange(s.fit, a)
  if (!r) return { ...s, blocks: [] }
  const base = { ...s, start: r.from, span: r.to - r.from, loop: undefined, repeat: undefined }
  if (s.fit.mode === 'range') {
    const d = share(s.blocks, r.to - r.from, s.gap, s.fit.weight)
    return { ...base, blocks: s.blocks.map((b, i) => ({ ...b, duration: d[i], at: undefined })) }
  }
  const e = 0.5 / fps
  const scenes = originalScenes(a).filter((x) => x.start >= r.from - e && x.start < r.to - e)
  if (!scenes.length) return { ...s, blocks: [] }
  const B = s.blocks.length
  const S = scenes.length
  const gap = Math.max(0, s.gap)
  const out: TextBlock[] = []
  for (let k = 0; k < Math.min(B, S); k++) {
    const group = B <= S ? [s.blocks[k]] : s.blocks.slice(Math.floor((k * B) / S), Math.floor(((k + 1) * B) / S))
    const sc = scenes[k]
    const len = Math.min(sc.start + sc.duration, r.to) - sc.start
    // The gap also separates the last block of a scene from the next scene's first.
    const d = share(group, len - gap, gap, s.fit.weight)
    let t = sc.start - r.from
    group.forEach((b, j) => {
      out.push({ ...b, at: t, duration: d[j] })
      t += d[j] + gap
    })
  }
  return { ...base, blocks: out }
}

/** Blocks (0-based) that never show, and those that show too briefly to read (`readableSeconds`). Repeating texts aren't checked. */
export function scriptReport(s: TextScript, a: Arrangement, fps: number): { hidden: number[]; short: number[] } {
  if (isScheduled(s)) return { hidden: [], short: [] }
  const shortest = new Map<number, number>()
  for (const c of scriptCues(s, a, fps)) shortest.set(c.block, Math.min(shortest.get(c.block) ?? Number.POSITIVE_INFINITY, c.f1 - c.f0))
  const hidden: number[] = []
  const short: number[] = []
  s.blocks.forEach((b, i) => {
    if (!b.text.trim()) return
    const f = shortest.get(i)
    if (f === undefined) hidden.push(i)
    else if (f + 0.5 < readableSeconds(s, b) * fps) short.push(i)
  })
  return { hidden, short }
}

/** "Keep this timing": the fit's lengths and starts stored on the blocks, the fit removed. */
export function bakeFit(s: TextScript, a: Arrangement, fps: number): TextScript {
  if (!s.fit) return s
  const f = fitScript(s, a, fps)
  if (!f.blocks.length) return s
  const { fit: _fit, ...rest } = f
  return {
    ...rest,
    // At least one frame, as when it plays: a 0 would mean "no length of its own" (the script's per-block time).
    blocks: f.blocks.map((b) => ({ ...b, duration: Math.max(1, Math.round(b.duration! * fps)) / fps, ...(b.at !== undefined ? { at: Math.round(b.at * fps) / fps } : {}) }))
  }
}

/** Deliberately drops the blocks that never show (nothing is dropped otherwise). */
export function dropHiddenBlocks(s: TextScript, a: Arrangement, fps: number): TextScript {
  const hidden = new Set(scriptReport(s, a, fps).hidden)
  const blocks = s.blocks.filter((_, i) => !hidden.has(i))
  return hidden.size && blocks.length ? { ...s, blocks } : s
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

// Thin wrappers over the inserted-scene functions (`scenes.ts`), keeping the old behaviour: a title
// card is an inserted scene without panels that shows its own colour.

export const isCard = (s: Scene): boolean => !!s.card

/** Inserts a title card before scene `before` (see `insertScene`). Returns the card's scene. */
export function insertCard(a: Arrangement, before: number, duration: number, color: string, fps: number): Scene {
  return insertScene(a, before, { duration, color }, fps)
}

/** Removes a card and the texts that belong to it; what came after moves back. */
export const removeCard = (a: Arrangement, id: string): void => removeScene(a, id)

/** Changes a card's length; what comes after moves by the difference. */
export const setCardDuration = (a: Arrangement, id: string, duration: number, fps: number): void => setSceneLength(a, id, duration, fps)
