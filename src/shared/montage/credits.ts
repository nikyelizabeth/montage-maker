/**
 * Rolling (vertical) and crawling (horizontal) credits generator (CE-credits-roll).
 *
 * Reuses title scroll math (`scrollOffset` from `text.ts`) — frame-exact at the project fps.
 * No new text layout engine (G-TEXT): rows become simple line metrics + SVG/canvas text, same
 * fonts/sizes as title defaults. Preview and export call the same offset + SVG helpers.
 */
import { DEFAULT_STYLE, TITLE_STYLE, scrollOffset, textScale } from './text'

const HEX = /^#([0-9a-fA-F]{6})$/

function cleanHexColor(v: unknown, fallback = '#000000'): string {
  if (typeof v !== 'string') return fallback
  let s = v.trim()
  if (/^0x[0-9a-fA-F]{6}$/i.test(s)) s = `#${s.slice(2)}`
  if (/^#[0-9a-fA-F]{3}$/.test(s)) s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`
  return HEX.test(s) ? s.toLowerCase() : fallback
}

export const CREDITS_FEATURE = 'core-edit-credits'

export type CreditsMode = 'roll' | 'crawl'

export type CreditsRow =
  | { kind: 'title'; text: string }
  | { kind: 'credit'; role: string; name: string }
  | { kind: 'name'; text: string }
  | { kind: 'spacer'; lines?: number }

export type CreditsTiming = 'fit' | 'speed'

export interface CreditsSpec {
  mode: CreditsMode
  rows: CreditsRow[]
  /** When `fit` (default), scroll completes over the clip duration. When `speed`, use `speedPx`. */
  timing?: CreditsTiming
  /** Pixels per second (speed timing). Default 80. */
  speedPx?: number
  /** Fade edges at the viewport (default true). */
  fadeEdges?: boolean
  /** Background #rrggbb (default #000000). */
  background?: string
  /** Two columns for role/name rows (default true). */
  columns?: boolean
}

export const DEFAULT_CREDITS: CreditsSpec = {
  mode: 'roll',
  timing: 'fit',
  speedPx: 80,
  fadeEdges: true,
  background: '#000000',
  columns: true,
  rows: [
    { kind: 'title', text: 'Credits' },
    { kind: 'spacer', lines: 1 },
    { kind: 'credit', role: 'Directed by', name: 'Your Name' },
    { kind: 'credit', role: 'Edited by', name: 'Your Name' }
  ]
}

export const CREDITS_MAX_ROWS = 500
export const CREDITS_MAX_TEXT = 200
const MAX_ROWS = CREDITS_MAX_ROWS
const MAX_TEXT = CREDITS_MAX_TEXT

function clampStr(s: unknown, max = MAX_TEXT): string {
  if (typeof s !== 'string') return ''
  // Control characters are dropped (they cannot be drawn, and keep the JSON size bound in GENERATOR_JSON_MAX).
  // eslint-disable-next-line no-control-regex
  return s.replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max)
}

function clampLines(n: unknown): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return 1
  return Math.max(1, Math.min(20, Math.round(n)))
}

export function cleanCreditsRow(v: unknown): CreditsRow | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const kind = o.kind
  if (kind === 'title') {
    const text = clampStr(o.text)
    return text ? { kind: 'title', text } : null
  }
  if (kind === 'name') {
    const text = clampStr(o.text)
    return text ? { kind: 'name', text } : null
  }
  if (kind === 'spacer') return { kind: 'spacer', lines: clampLines(o.lines) }
  if (kind === 'credit') {
    const role = clampStr(o.role)
    const name = clampStr(o.name)
    if (!role && !name) return null
    return { kind: 'credit', role: role || ' ', name: name || ' ' }
  }
  return null
}

export function cleanCredits(v: unknown): CreditsSpec | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const mode = o.mode === 'crawl' ? 'crawl' : o.mode === 'roll' ? 'roll' : null
  if (!mode) return null
  const rawRows = Array.isArray(o.rows) ? o.rows : []
  const rows: CreditsRow[] = []
  for (const r of rawRows.slice(0, MAX_ROWS)) {
    const c = cleanCreditsRow(r)
    if (c) rows.push(c)
  }
  if (!rows.length) rows.push({ kind: 'title', text: 'Credits' })
  const timing: CreditsTiming = o.timing === 'speed' ? 'speed' : 'fit'
  const speedPx =
    typeof o.speedPx === 'number' && Number.isFinite(o.speedPx) ? Math.max(8, Math.min(2000, o.speedPx)) : 80
  return {
    mode,
    rows,
    timing,
    speedPx,
    fadeEdges: o.fadeEdges === false ? false : true,
    background: cleanHexColor(o.background, '#000000'),
    columns: o.columns === false ? false : true
  }
}

/**
 * Paste parser: blank line → spacer; "Role\tName" / "Role — Name" / "Role: Name" → credit;
 * ALL CAPS short line or "TITLE: …" → title; else name.
 */
export function parseCreditsPaste(text: string): CreditsRow[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const rows: CreditsRow[] = []
  for (const raw of lines) {
    if (rows.length >= MAX_ROWS) break
    const line = raw.trim()
    if (!line) {
      rows.push({ kind: 'spacer', lines: 1 })
      continue
    }
    if (/^title:\s*/i.test(line)) {
      const t = clampStr(line.replace(/^title:\s*/i, ''))
      if (t) rows.push({ kind: 'title', text: t })
      continue
    }
    const tab = line.split(/\t/)
    if (tab.length >= 2) {
      rows.push({ kind: 'credit', role: clampStr(tab[0]) || ' ', name: clampStr(tab.slice(1).join(' ')) || ' ' })
      continue
    }
    const em = line.match(/^(.+?)\s+[—–\-]\s+(.+)$/)
    if (em) {
      rows.push({ kind: 'credit', role: clampStr(em[1]) || ' ', name: clampStr(em[2]) || ' ' })
      continue
    }
    const colon = line.match(/^([^:]{1,80}):\s+(.+)$/)
    if (colon && colon[1].length < 40) {
      rows.push({ kind: 'credit', role: clampStr(colon[1]) || ' ', name: clampStr(colon[2]) || ' ' })
      continue
    }
    if (line === line.toUpperCase() && line.length <= 48 && /[A-Z]/.test(line)) {
      rows.push({ kind: 'title', text: clampStr(line) })
      continue
    }
    rows.push({ kind: 'name', text: clampStr(line) })
  }
  return rows.length ? rows : [{ kind: 'title', text: 'Credits' }]
}

export function creditsRowsToPaste(rows: CreditsRow[]): string {
  return rows
    .map((r) => {
      if (r.kind === 'spacer') return ''
      if (r.kind === 'title') return `TITLE: ${r.text}`
      if (r.kind === 'name') return r.text
      return `${r.role}\t${r.name}`
    })
    .join('\n')
}

export interface CreditsLayoutLine {
  kind: 'title' | 'credit' | 'name' | 'blank'
  text?: string
  role?: string
  name?: string
  /** Font size in output pixels (already scaled). */
  fontPx: number
  weight: number
  /** Line box height in output pixels. */
  height: number
}

/** Line list + content length along the scroll axis (pixels). Reuses title style sizes. */
export function creditsLayoutLines(spec: CreditsSpec, viewportW: number, viewportH: number): {
  lines: CreditsLayoutLine[]
  contentLen: number
  scale: number
} {
  const scale = textScale(viewportW, viewportH)
  const lines: CreditsLayoutLine[] = []
  let contentLen = 0
  const push = (L: CreditsLayoutLine): void => {
    lines.push(L)
    contentLen += L.height
  }
  for (const r of spec.rows) {
    if (r.kind === 'spacer') {
      const h = Math.max(1, Math.round(DEFAULT_STYLE.size * scale * DEFAULT_STYLE.lineHeight * clampLines(r.lines)))
      push({ kind: 'blank', fontPx: 0, weight: 400, height: h })
      continue
    }
    if (r.kind === 'title') {
      const fontPx = Math.max(1, TITLE_STYLE.size * scale)
      const height = Math.max(1, Math.round(fontPx * TITLE_STYLE.lineHeight))
      push({ kind: 'title', text: r.text, fontPx, weight: TITLE_STYLE.weight, height })
      continue
    }
    if (r.kind === 'name') {
      const fontPx = Math.max(1, DEFAULT_STYLE.size * scale)
      const height = Math.max(1, Math.round(fontPx * DEFAULT_STYLE.lineHeight))
      push({ kind: 'name', text: r.text, fontPx, weight: DEFAULT_STYLE.weight, height })
      continue
    }
    const fontPx = Math.max(1, DEFAULT_STYLE.size * scale * 0.85)
    const height = Math.max(1, Math.round(fontPx * DEFAULT_STYLE.lineHeight))
    push({ kind: 'credit', role: r.role, name: r.name, fontPx, weight: DEFAULT_STYLE.weight, height })
  }
  if (!lines.length) {
    const fontPx = Math.max(1, TITLE_STYLE.size * scale)
    push({ kind: 'title', text: 'Credits', fontPx, weight: TITLE_STYLE.weight, height: Math.round(fontPx * TITLE_STYLE.lineHeight) })
  }
  return { lines, contentLen, scale }
}

/**
 * Travel distance (px): viewport + content, same enter/leave model as `drawScrollBlock`.
 */
export function creditsTravel(mode: CreditsMode, contentLen: number, viewportW: number, viewportH: number): number {
  // Crawl moves the block sideways; the block is one frame wide (lines centred on it), so it enters
  // from the right edge and has fully left at 2 × width. `contentLen` is its height (REVIEW-1.6.17 M5).
  if (mode === 'crawl') return Math.max(0, viewportW * 2)
  return Math.max(0, viewportH + contentLen)
}

/** Bumped when the credits picture for the same spec changes (part of the segment cache key). */
export const CREDITS_RENDER_VERSION = 2

/**
 * How many frames the scroll covers, and the pixel travel.
 * Fit: N = clip frames. Speed: N = travel / (speedPx/fps), still clamped by clip frames for painting.
 */
export function creditsScrollPlan(
  spec: CreditsSpec,
  size: { w: number; h: number; fps: number },
  clipDurationSec: number
): { travel: number; totalFrames: number; contentLen: number; lines: CreditsLayoutLine[] } {
  const fps = Number.isFinite(size.fps) && size.fps > 0 ? size.fps : 30
  const dur = Math.max(1 / fps, clipDurationSec > 0 ? clipDurationSec : 1)
  const clipFrames = Math.max(1, Math.round(dur * fps))
  const { lines, contentLen } = creditsLayoutLines(spec, size.w, size.h)
  const travel = creditsTravel(spec.mode, contentLen, size.w, size.h)
  if (spec.timing === 'speed') {
    // Paint over the clip; speed decides how far we get (see creditsPixelOffset).
    return { travel, totalFrames: clipFrames, contentLen, lines }
  }
  return { travel, totalFrames: clipFrames, contentLen, lines }
}

/** Frames needed at the given speed to finish the travel (speed timing helper). */
export function creditsSpeedFrames(travel: number, speedPx: number, fps: number): number {
  const px = speedPx > 0 ? speedPx : 80
  const F = fps > 0 ? fps : 30
  return Math.max(1, Math.round((travel * F) / px))
}

/**
 * Pixel offset at frame `k` (0-based) — whole pixels, identical to title `scrollOffset` when fit.
 * Speed timing: advances at speedPx until travel, then holds (still frame-exact).
 */
export function creditsPixelOffset(
  spec: CreditsSpec,
  k: number,
  totalFrames: number,
  travel: number,
  fps: number
): number {
  if (spec.timing === 'speed') {
    const pxPerSec = spec.speedPx && spec.speedPx > 0 ? spec.speedPx : 80
    const F = fps > 0 ? fps : 30
    const moved = Math.floor((pxPerSec * Math.max(0, k)) / F + 1e-4)
    return Math.max(0, Math.min(travel, moved))
  }
  return scrollOffset(k, totalFrames, travel)
}

/**
 * Sub-pixel offset (no floor) for SVG/canvas smoothness. Deterministic at project fps
 * (same frame index → same value). Title export crop still uses whole pixels; credits
 * generator frames use this for smoother rolls.
 */
export function creditsSubpixelOffset(
  spec: CreditsSpec,
  k: number,
  totalFrames: number,
  travel: number,
  fps: number
): number {
  const n = Math.max(1, totalFrames)
  const frame = Math.max(0, Math.min(n, Math.floor(k)))
  if (spec.timing === 'speed') {
    const pxPerSec = spec.speedPx && spec.speedPx > 0 ? spec.speedPx : 80
    const F = fps > 0 ? fps : 30
    const moved = (pxPerSec * frame) / F
    return Math.max(0, Math.min(travel, moved))
  }
  // Fit: the last frame (n − 1) reaches the full travel, so the credits have fully left (L5).
  return Math.max(0, Math.min(travel, (travel * frame) / Math.max(1, n - 1)))
}

function svgEsc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/**
 * Full-frame SVG for one credits frame. `localSec` + `clipDuration` → frame index at `fps`.
 * Shared by preview canvas (via Image) and export PNG sequence.
 */
export function creditsFrameSvg(
  spec: CreditsSpec,
  size: { w: number; h: number; fps: number },
  localSec: number,
  clipDurationSec: number
): string {
  const W = Math.max(2, Math.round(size.w))
  const H = Math.max(2, Math.round(size.h))
  const fps = Number.isFinite(size.fps) && size.fps > 0 ? size.fps : 30
  const plan = creditsScrollPlan(spec, { w: W, h: H, fps }, clipDurationSec)
  const k = Math.max(0, Math.floor(localSec * fps + 1e-9))
  const off = creditsSubpixelOffset(spec, k, plan.totalFrames, plan.travel, fps)
  const bg = cleanHexColor(spec.background, '#000000')
  const fade = spec.fadeEdges !== false
  const columns = spec.columns !== false
  const mid = W / 2

  let y = 0
  const body: string[] = []
  for (const L of plan.lines) {
    if (L.kind === 'blank') {
      y += L.height
      continue
    }
    const cy = y + L.height * 0.72
    if (L.kind === 'title' || L.kind === 'name') {
      body.push(
        `<text x="${mid}" y="${cy.toFixed(2)}" text-anchor="middle" ` +
          `font-family="Segoe UI,sans-serif" font-size="${L.fontPx.toFixed(2)}" font-weight="${L.weight}" ` +
          `fill="#ffffff">${svgEsc(L.text || '')}</text>`
      )
    } else if (columns) {
      const gap = Math.round(W * 0.02)
      body.push(
        `<text x="${mid - gap}" y="${cy.toFixed(2)}" text-anchor="end" ` +
          `font-family="Segoe UI,sans-serif" font-size="${L.fontPx.toFixed(2)}" font-weight="${L.weight}" ` +
          `fill="#c8c8c8">${svgEsc(L.role || '')}</text>` +
          `<text x="${mid + gap}" y="${cy.toFixed(2)}" text-anchor="start" ` +
          `font-family="Segoe UI,sans-serif" font-size="${L.fontPx.toFixed(2)}" font-weight="${L.weight}" ` +
          `fill="#ffffff">${svgEsc(L.name || '')}</text>`
      )
    } else {
      body.push(
        `<text x="${mid}" y="${cy.toFixed(2)}" text-anchor="middle" ` +
          `font-family="Segoe UI,sans-serif" font-size="${L.fontPx.toFixed(2)}" font-weight="${L.weight}" ` +
          `fill="#ffffff">${svgEsc(`${L.role || ''}  ${L.name || ''}`.trim())}</text>`
      )
    }
    y += L.height
  }

  // Enter from below/right: start with content just off-screen (drawScrollBlock model).
  const transform =
    spec.mode === 'roll'
      ? `translate(0,${(H - off).toFixed(3)})`
      : `translate(${(W - off).toFixed(3)},${((H - plan.contentLen) / 2).toFixed(3)})`

  const fadeDefs = fade
    ? spec.mode === 'roll'
      ? `<defs><linearGradient id="cf" x1="0" y1="0" x2="0" y2="1">` +
        `<stop offset="0%" stop-color="black"/><stop offset="12%" stop-color="white"/>` +
        `<stop offset="88%" stop-color="white"/><stop offset="100%" stop-color="black"/>` +
        `</linearGradient><mask id="cm"><rect width="100%" height="100%" fill="url(#cf)"/></mask></defs>`
      : `<defs><linearGradient id="cf" x1="0" y1="0" x2="1" y2="0">` +
        `<stop offset="0%" stop-color="black"/><stop offset="12%" stop-color="white"/>` +
        `<stop offset="88%" stop-color="white"/><stop offset="100%" stop-color="black"/>` +
        `</linearGradient><mask id="cm"><rect width="100%" height="100%" fill="url(#cf)"/></mask></defs>`
    : ''

  const maskAttr = fade ? ' mask="url(#cm)"' : ''
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    fadeDefs +
    `<rect width="100%" height="100%" fill="${bg}"/>` +
    // Same geometry as paintCredits (no extra crawl padding: the canvas has none, M5).
    `<g${maskAttr}><g transform="${transform}">` +
    body.join('') +
    `</g></g></svg>`
  )
}

/** Paint credits into a 2D canvas (preview) — same SVG as export, drawn via Image. */
export function paintCredits(
  ctx: CanvasRenderingContext2D,
  spec: CreditsSpec,
  size: { w: number; h: number; fps: number },
  localSec: number,
  clipDurationSec: number
): void {
  const W = size.w
  const H = size.h
  // Canvas path mirrors creditsFrameSvg geometry (same offset + lines) for preview==export.
  const fps = Number.isFinite(size.fps) && size.fps > 0 ? size.fps : 30
  const plan = creditsScrollPlan(spec, { w: W, h: H, fps }, clipDurationSec)
  const k = Math.max(0, Math.floor(localSec * fps + 1e-9))
  const off = creditsSubpixelOffset(spec, k, plan.totalFrames, plan.travel, fps)
  const bg = cleanHexColor(spec.background, '#000000')
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  ctx.beginPath()
  ctx.rect(0, 0, W, H)
  ctx.clip()
  if (spec.mode === 'roll') ctx.translate(0, H - off)
  else ctx.translate(W - off, (H - plan.contentLen) / 2)
  const mid = W / 2
  const columns = spec.columns !== false
  let y = 0
  for (const L of plan.lines) {
    if (L.kind === 'blank') {
      y += L.height
      continue
    }
    ctx.font = `${L.weight} ${L.fontPx}px "Segoe UI",sans-serif`
    ctx.textBaseline = 'alphabetic'
    const cy = y + L.height * 0.72
    if (L.kind === 'title' || L.kind === 'name') {
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.fillText(L.text || '', mid, cy)
    } else if (columns) {
      const gap = Math.round(W * 0.02)
      ctx.fillStyle = '#c8c8c8'
      ctx.textAlign = 'right'
      ctx.fillText(L.role || '', mid - gap, cy)
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'left'
      ctx.fillText(L.name || '', mid + gap, cy)
    } else {
      ctx.fillStyle = '#ffffff'
      ctx.textAlign = 'center'
      ctx.fillText(`${L.role || ''}  ${L.name || ''}`.trim(), mid, cy)
    }
    y += L.height
  }
  // Soft fade edges (approximate SVG mask).
  if (spec.fadeEdges !== false) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    const edge = Math.max(8, Math.round((spec.mode === 'roll' ? H : W) * 0.12))
    if (spec.mode === 'roll') {
      const g0 = ctx.createLinearGradient(0, 0, 0, edge)
      g0.addColorStop(0, bg)
      g0.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g0
      ctx.fillRect(0, 0, W, edge)
      const g1 = ctx.createLinearGradient(0, H - edge, 0, H)
      g1.addColorStop(0, 'rgba(0,0,0,0)')
      g1.addColorStop(1, bg)
      ctx.fillStyle = g1
      ctx.fillRect(0, H - edge, W, edge)
    } else {
      const g0 = ctx.createLinearGradient(0, 0, edge, 0)
      g0.addColorStop(0, bg)
      g0.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g0
      ctx.fillRect(0, 0, edge, H)
      const g1 = ctx.createLinearGradient(W - edge, 0, W, 0)
      g1.addColorStop(0, 'rgba(0,0,0,0)')
      g1.addColorStop(1, bg)
      ctx.fillStyle = g1
      ctx.fillRect(W - edge, 0, edge, H)
    }
  }
  ctx.restore()
}

export function creditsLabel(spec: CreditsSpec | null | undefined): string {
  if (!spec) return 'Credits'
  return spec.mode === 'crawl' ? 'Credits crawl' : 'Credits roll'
}

/**
 * Timeline / inspector label for a null-source clip.
 * Prefer clip.title, then a credits-aware fallback, else "black".
 */
export function nullSourceClipLabel(clip: {
  title?: string
  sourceId?: string | null
  generator?: { kind?: string; credits?: CreditsSpec } | null
}): string {
  if (clip.sourceId) return clip.title || 'Clip'
  if (clip.title) return clip.title
  if (clip.generator?.kind === 'credits') return creditsLabel(clip.generator.credits)
  if (clip.generator) return 'Generator'
  return 'black'
}

export function arrangementUsesCredits(a: { scenes: { panels: { clips: { generator?: { kind?: string } }[] }[] }[] }): boolean {
  return a.scenes.some((s) => s.panels.some((p) => p.clips.some((c) => c.generator?.kind === 'credits')))
}
