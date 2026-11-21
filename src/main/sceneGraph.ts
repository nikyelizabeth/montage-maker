// The filter graph that lays one scene's panel streams out in the frame (pure string building, split out of
// render.ts so the SDR goldens and HDR tests can load it).

import { sceneBaseColor } from '../shared/montage/background'
import type { Scene } from '../shared/montage/model'
import { ffLook } from '../shared/montage/filters'
import { visualChain, visualKeyframes } from '../shared/montage/kfVisual'
import { gutterPx, isPlainGrid, parseResolution, type PxRect } from '../shared/montage/layouts'
import { ffLumaKeySuffix, keyActive } from '../shared/montage/keyOps'
import { ffDrawnMaskSteps, ffMasksSuffix, masksActive, masksGeQCapable, masksNeedDrawn } from '../shared/montage/maskOps'
import { alpha8, ffOpacity } from '../shared/montage/panelOpacity'
import { cornerMask, hasBorder, isRounded, ringSource, shadowSource } from './panelEdgesGraph'
import { hdrOf } from '../shared/exportFormats'
import type { Timeline } from '../shared/timeline'
import type { RenderSettings } from '../shared/types'
import { ffColor, plainStack } from './graphs'
import { graphicsToOutput, HDR_PIX, outputToSdr } from './hdr'
import { FLIPS } from './segmentGraph'
import { laneModChain } from './visualModExport'
import type { VisualModKeys } from '../shared/music/visualModTrack'

/** What the scene graph needs of a planned scene. */
export interface SceneGraphPlan {
  scene: Scene
  timeline: Timeline
  rects: PxRect[]
  /** Panel -> panel whose stream it shows. */
  owner: Map<number, number>
  /** Its background segment (a file the size of the scene), when the background is not a single colour. */
  bg?: { file: string }
  /** Music-driven lane modulation (R14-modulation-video-c): panel -> keys in the scene's own time (`withLaneModulation`). */
  laneMod?: Map<number, VisualModKeys>
  /** Panel -> gray PNG of its polygon/Bezier mask (drawn by `ensureMaskPng`, geometry only), for the alphamerge step. */
  maskFiles?: Map<number, string>
}

/**
 * The filter graph that lays one scene's panel streams out in the frame. The original equal grid
 * with a black background uses the original xstack graph; other layouts, gutters and background
 * colours overlay each panel at its rectangle on a background.
 */
export function sceneGraph(sc: SceneGraphPlan, laneFiles: Map<number, string>, s: RenderSettings, base = 0, pre = ''): { inputs: string[]; graph: string } {
  const g = sceneGraphRaw(sc, laneFiles, s, base)
  if (!pre) return g
  // Lane modulation names its pads `lm?<n>` / `lmk<n>?` and its blur filter `gblur@lmb<n>`: renamed per scene as well.
  return { inputs: g.inputs, graph: g.graph.replace(/\[((?:[sbcefghm]|p)\d+|lm[io]\d+|lmk\d+[a-z]|mk\d+[a-e]|o|v)\]/g, `[${pre}$1]`).replace(/@lmb(\d+)/g, `@lmb${pre}$1`) }
}

export function sceneGraphRaw(sc: SceneGraphPlan, laneFiles: Map<number, string>, s: RenderSettings, base: number): { inputs: string[]; graph: string } {
  const [W, H] = parseResolution(s.resolution)
  const lanes = sc.timeline.lanes
  const rects = sc.rects
  const sources = [...laneFiles.keys()]
  const inputIndex = new Map(sources.map((panel, i) => [panel, base + i]))
  const inputs = sources.flatMap((panel) => ['-i', laneFiles.get(panel)!])
  const background = sceneBaseColor(sc.scene, s.background)
  // Whole-picture filters, before overlays and texts are laid over it.
  // HDR export: pictures stay 10-bit in the output signal. Colour sources are made in SDR and converted; a whole-picture
  // look (8-bit effects) runs on the picture in SDR (tone-mapped) and goes back to the output signal.
  const hdr = hdrOf(s)
  const pf = hdr ? HDR_PIX : 'yuv420p'
  const gfx = hdr ? `,${graphicsToOutput(hdr)}` : ''
  const ov = hdr ? ':format=yuv420p10' : ''
  const look = sc.scene.frameLook?.length ? ffLook(sc.scene.frameLook, W, H) : ''
  const fl = look && hdr ? `,${outputToSdr(hdr)}${look},${graphicsToOutput(hdr)}` : look
  const opacity = (o: number | undefined): string => {
    const a = alpha8(o ?? 1)
    return !hdr || a >= 255 ? ffOpacity(o) : `,format=yuva420p10le,lut=a=${Math.round((a * 1023) / 255)}`
  }
  type KeyMaskLane = {
    panel: number
    opacity?: number
    key?: import('../shared/montage/keyOps').KeySpec
    masks?: import('../shared/montage/maskOps').VectorMask[]
  }
  /** Luma key + vector mask filter suffix (leading comma, may hold `;` sub-chains) or ''. */
  const keyMaskFx = (lane: KeyMaskLane, r: PxRect): string => {
    const key = keyActive(lane.key) ? ffLumaKeySuffix(lane.key) : ''
    let mask = masksActive(lane.masks) && masksGeQCapable(lane.masks) ? ffMasksSuffix(lane.masks) : ''
    // Polygon/Bezier, or animated mask values: the drawn gray PNG / PNG sequence (render.ts `laneFilesFor`) multiplied
    // into alpha, labels renamed per scene.
    const file = sc.maskFiles?.get(lane.panel)
    const seq = !!file && file.includes('%05d')
    if (masksNeedDrawn(lane.masks) || (masksActive(lane.masks) && seq)) {
      if (!file) throw new Error(`Panel ${lane.panel} has a polygon/Bezier mask but no drawn mask file`)
      mask = `,${ffDrawnMaskSteps(file, r.w, r.h, String(lane.panel), seq ? s.fps : undefined)}`
    }
    return `${key}${mask}`
  }
  /** Panel opacity, with optional luma key + vector masks (LAY-masks) multiplying alpha first. */
  const panelAlpha = (lane: KeyMaskLane, r: PxRect): string => {
    const fx = keyMaskFx(lane, r)
    if (!fx) return opacity(lane.opacity)
    const a = alpha8(lane.opacity ?? 1)
    if (hdr) {
      const scaled = a >= 255 ? '' : `,lut=a='a*${(a / 255).toFixed(6)}'`
      return `${fx},format=yuva420p10le${scaled}`
    }
    if (a >= 255) return `${fx},format=yuva420p`
    return `${fx},format=yuva420p,lut=a='a*${(a / 255).toFixed(6)}'`
  }
  // At fractional rates the lanes' 1/90000 timestamps are rounded differently once trimmed, and xstack or
  // overlay would make a frame for every distinct timestamp; frame numbers keep them on one grid.
  const restamp = Number.isInteger(s.fps) ? 'setpts=PTS-STARTPTS' : `settb=1/${s.fps},setpts=N`
  // A media background: its segment (exactly the scene's frames) is the last input, under the panels.
  const base0 = sc.bg ? `[${base + sources.length}:v]${restamp},format=${pf}` : `color=c=${ffColor(background)}:s=${W}x${H}:r=${s.fps},format=yuv420p${gfx}`
  if (sc.bg) inputs.push('-i', sc.bg.file)
  if (!lanes.length) {
    // A title card: only its background (its texts are overlaid with the others).
    return { inputs, graph: `${base0}[b0];[b0]setsar=1${fl}[v]` }
  }

  const users = new Map<number, number[]>()
  lanes.forEach((lane) => {
    const src = sc.owner.get(lane.panel) ?? lane.panel
    users.set(src, [...(users.get(src) ?? []), lane.panel])
  })
  const parts: string[] = []
  const labelFor = new Map<number, string>()
  for (const [src, panels] of users) {
    const input = `[${inputIndex.get(src)}:v]`
    if (panels.length === 1) labelFor.set(panels[0], input)
    else {
      parts.push(`${input}split=${panels.length}${panels.map((p) => `[s${p}]`).join('')}`)
      panels.forEach((p) => labelFor.set(p, `[s${p}]`))
    }
  }
  const env = { fps: s.fps, hdr: !!hdr, gfx }
  lanes.forEach((lane, i) => {
    // Offsets are whole frames, matching the frame-exact lanes.
    const offset = Math.round(lane.offset * s.fps)
    let head = `${labelFor.get(lane.panel)}trim=start_frame=${offset},${restamp}${FLIPS[lane.flip]}`
    const e = lane.edges
    const r = rects[i] ?? rects[0]
    // Panel motion (M2): ScenePanel.kf in scene-local time via the same visualChain as transform.affine / clip KF.
    // Own pad names (like laneMod) so opacity chains with `;` and [kp]/[kc] do not collide across lanes.
    const panel = sc.scene.panels.find((p) => p.index === lane.panel)
    const pvk = visualKeyframes(panel?.kf)
    if (pvk) {
      const n = lane.panel
      const chain = visualChain(pvk, r.w, r.h, s.fps, background).replace(/\[k([pcdo])\]/g, `[pmk${n}$1]`)
      if (chain) {
        const body = chain.replace(/format=yuv420p,$/, `format=${pf},`)
        parts.push(`${head}[pmi${n}]`, `[pmi${n}]${body}null[pmo${n}]`)
        head = `[pmo${n}]null`
      }
    }
    // Music-driven lane modulation: the cell picture is moved/faded over the scene colour before its edges and opacity.
    const mod = laneModChain(sc.laneMod?.get(lane.panel), lane.panel, r.w, r.h, s.fps, background, pf)
    if (mod) {
      parts.push(`${head}[lmi${lane.panel}]`, mod)
      head = `[lmo${lane.panel}]null`
    }
    if (!e || (!e.border && !e.radius)) {
      // A see-through panel gets a constant alpha plane, so `overlay` blends it over what is behind it.
      parts.push(`${head}${panelAlpha(lane, r)}[p${lane.panel}]`)
      return
    }
    // Border (G3): a ring-shaped stream of the border colour over the picture, then the rounded corners and the
    // opacity as the picture's alpha, so the border is clipped and faded with the picture.
    const n = lane.panel
    if (hasBorder(e, r.w, r.h)) {
      parts.push(`${head}[e${n}]`)
      parts.push(`${ringSource(r.w, r.h, e, env)}[g${n}]`)
      parts.push(`[e${n}][g${n}]overlay=x=0:y=0:shortest=1${ov}[f${n}]`)
    } else parts.push(`${head},null[f${n}]`)
    if (isRounded(e, r.w, r.h)) {
      // Rounded path: corner mask carries panel opacity; luma key applied before alphamerge when set.
      const fx = keyMaskFx(lane, r)
      if (fx) {
        // Key + vector masks set the picture's alpha; that alpha is multiplied into the corner mask (which carries
        // opacity) so alphamerge keeps both the rounded corners and the mask.
        const gray = hdr ? 'gray10le' : 'gray'
        parts.push(`[f${n}]${fx.slice(1)},format=${hdr ? 'yuva420p10le' : 'yuva420p'},split[fka${n}][fkb${n}]`)
        parts.push(`[fkb${n}]alphaextract,format=${gray}[fkc${n}]`)
        parts.push(`${cornerMask(r.w, r.h, e.radius, alpha8(lane.opacity ?? 1), env)}[mc${n}]`)
        parts.push(`[mc${n}][fkc${n}]blend=all_mode=multiply:shortest=1[m${n}]`)
        parts.push(`[fka${n}][m${n}]alphamerge[p${n}]`)
      } else {
        parts.push(`${cornerMask(r.w, r.h, e.radius, alpha8(lane.opacity ?? 1), env)}[m${n}]`)
        parts.push(`[f${n}][m${n}]alphamerge[p${n}]`)
      }
    } else parts.push(`[f${n}]null${panelAlpha(lane, r)}[p${n}]`)
  })
  const plain = plainStack({
    mediaBackground: !!sc.bg,
    plainGrid: isPlainGrid(sc.scene.layout, gutterPx(s, W, H)),
    background,
    rects,
    lanes,
    panels: sc.scene.panels.length
  })
  if (plain) {
    const padFull = `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black`
    if (lanes.length === 1) parts.push(`[p0]${padFull}${fl}[v]`)
    else {
      // xstack's block is padded to the centre, so positions are relative to the top-left cell.
      const x0 = Math.min(...rects.map((r) => r.x))
      const y0 = Math.min(...rects.map((r) => r.y))
      const layout = lanes.map((_, i) => `${rects[i].x - x0}_${rects[i].y - y0}`).join('|')
      parts.push(`${lanes.map((l) => `[p${l.panel}]`).join('')}xstack=inputs=${lanes.length}:layout=${layout}:fill=black,${padFull}${fl}[v]`)
    }
  } else {
    parts.push(`${base0}[b0]`)
    lanes.forEach((lane, i) => {
      const r = rects[i]
      const outLabel = i === lanes.length - 1 ? '[o]' : `[b${i + 1}]`
      // A shadow goes on first, behind the panel (and over the panels before it).
      let from = `[b${i}]`
      const shadow = lane.edges?.shadow
      if (shadow) {
        const sh = shadowSource(r.w, r.h, shadow, lane.edges?.radius, env)
        parts.push(`${sh.source}[h${lane.panel}]`)
        parts.push(`[b${i}][h${lane.panel}]overlay=x=${r.x + sh.x}:y=${r.y + sh.y}:eof_action=pass:repeatlast=0${ov}[c${i}]`)
        from = `[c${i}]`
      }
      parts.push(`${from}[p${lane.panel}]overlay=x=${r.x}:y=${r.y}:eof_action=pass:repeatlast=0${ov}${outLabel}`)
    })
    parts.push(`[o]format=${pf},setsar=1${fl}[v]`)
  }
  return { inputs, graph: parts.join(';') }
}
