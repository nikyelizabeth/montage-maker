import { hdrOf } from '../shared/exportFormats'
import { parseResolution } from '../shared/montage/layouts'
import { buildRenderPlan, HDR_10, rate, SDR_8, type OpRequest, type PictureFormat, type Rate, type RenderPlan, type StageInput } from '../shared/vor/plan'
import type { ColorInfo } from '../shared/color'
import type { Project } from '../shared/types'
import type { Segment, ScenePlan } from './render'

/**
 * Render plan (IR) for one output of an export, Stage A (SA2): reads the export planner's scene plans
 * (`exportScenePlans` in render.ts) and describes them; the export itself does not read the result.
 * Type-only imports from render.ts keep this file loadable without Electron.
 */

/** Frame rate as a rational: the broadcast rates are n*1000/1001, anything else is exact in thousandths. */
export function rateOf(fps: number): Rate {
  for (const n of [24, 30, 48, 60, 120]) if (Math.abs(fps - (n * 1000) / 1001) < 0.005) return rate(n * 1000, 1001)
  if (Number.isInteger(fps)) return rate(fps, 1)
  return rate(Math.round(fps * 1000), 1000)
}

function sourceFormat(c: ColorInfo | undefined): PictureFormat {
  if (!c) return SDR_8
  const transfer = c.transfer === 'pq' || c.transfer === 'hlg' ? c.transfer : 'bt709'
  return { bitDepth: c.bits, chroma: '4:2:0', transfer, primaries: c.wide ? 'bt2020' : 'bt709', range: c.range === 'pc' ? 'full' : 'limited', alpha: false }
}

const kfHas = (kf: Segment['clip']['kf'], names: string[]): boolean => !!kf && names.some((n) => (kf as Record<string, unknown[] | undefined>)[n]?.length)

/** Registered operations a segment applies, in the order the export applies them (crop, looks, transform, opacity; a join is its transition only). */
function segmentOps(g: Segment): OpRequest[] {
  if (g.join) {
    const j = g.join.j
    return [{ id: `transition.${j.kind}`, params: { color: j.color, before: j.before, after: j.after } }]
  }
  const c = g.clip
  const ops: OpRequest[] = []
  if (c.crop) ops.push({ id: 'geometry.crop', params: { ...c.crop } })
  const steps = c.look ?? (c.filter && c.filter !== 'none' ? [{ name: c.filter }] : [])
  for (const st of steps) if (st.name !== 'none') ops.push({ id: `look.${st.name}`, params: { strength: st.strength ?? 1 } })
  if (kfHas(c.kf, ['x', 'y', 'scale', 'rotation'])) ops.push({ id: 'transform.affine' })
  if (kfHas(c.kf, ['opacity'])) ops.push({ id: 'composite.opacity' })
  return ops
}

/** The plan for the scene plans of one output. Each distinct segment appears once (the export reuses equal ones). */
export function planFromScenes(project: Project, scenes: ScenePlan[]): RenderPlan {
  const s = project.render
  const [W, H] = parseResolution(s.resolution)
  const hdr = hdrOf(s)
  const output = hdr ? HDR_10(hdr.transfer) : SDR_8
  const stages: StageInput[] = []
  const seen = new Set<string>()
  for (const sc of scenes) {
    sc.lanes.forEach((lp, li) => {
      for (const g of lp.segments) {
        if (seen.has(g.key)) continue
        seen.add(g.key)
        stages.push({
          id: g.key,
          kind: g.join ? 'transition' : 'segment',
          scene: sc.index,
          lane: li,
          frames: g.frames,
          width: g.look.cw,
          height: g.look.ch,
          input: sourceFormat(g.color),
          output: g.pad ? { ...output, alpha: true } : output,
          ops: segmentOps(g)
        })
      }
    })
    if (sc.bg) stages.push({ id: sc.bg.key, kind: 'background', scene: sc.index, frames: sc.frames, width: W, height: H, ops: [] })
    // Panel opacity below 1 is applied where the panels are composed.
    const opacity: OpRequest[] = sc.lanes.filter((lp) => lp.lane.opacity !== undefined && lp.lane.opacity < 1).map((lp) => ({ id: 'composite.opacity', params: { opacity: lp.lane.opacity! } }))
    stages.push({ id: `scene:${sc.index}`, kind: 'scene-composite', scene: sc.index, frames: sc.frames, width: W, height: H, ops: opacity })
  }
  return buildRenderPlan({ canvas: { width: W, height: H }, rate: rateOf(s.fps), output, stages })
}
