/**
 * Export apply points of music-driven picture modulation.
 * - Whole picture (R14-modulation-video-b): the keys (`shared/music/visualModTrack.ts`, the same keys the Preview samples)
 *   are appended to the output-time graph after the overlays and texts, so every compose path that lays overlays (single
 *   scene, shared outputs, joined scenes) applies them, and the picture cache key (built from that graph) changes with them.
 * - Panel lanes (R14-modulation-video-c): each scene plan carries its window of every modulated lane's keys
 *   (`withLaneModulation`), which `sceneGraphRaw` applies to the lane's cell picture before laying it into the scene; the
 *   scene composite key includes them (`laneModKey`).
 */
import { HDR_PIX } from './hdr'
import type { OverlayPlan } from './overlays'
import type { Scene } from '../shared/montage/model'
import { sceneFrames } from '../shared/montage/resolve'
import { panelId } from '../shared/montage/ids'
import { sliceVisualKeys, visualModOutputChain, type VisualModKeys } from '../shared/music/visualModTrack'

/** What the lane apply point needs of a scene plan (`SceneGraphPlan` in sceneGraph.ts; not imported, so no import cycle). */
export interface SceneGraphPlan {
  scene: Scene
  timeline: { lanes: ReadonlyArray<{ panel: number }> }
  laneMod?: Map<number, VisualModKeys>
}

/** `plan` with the modulation chain at its end (a plan with no inputs when there were no overlays), or `plan` unchanged. */
export function withPictureModulation(plan: OverlayPlan | null, keys: VisualModKeys | undefined, W: number, H: number, fps: number): OverlayPlan | null {
  const chain = (i: string, o: string, hdr: boolean): string => visualModOutputChain(keys, W, H, fps, i, o, hdr ? HDR_PIX : 'yuv420p')
  if (!keys || !chain('[a]', '[b]', false)) return plan
  return {
    inputs: plan?.inputs ?? [],
    count: plan?.count ?? 0,
    ...(plan?.pipe ? { pipe: plan.pipe } : {}),
    graph: (inLabel, outLabel, base, hdr) => {
      const mod = `${chain('[mmvmi]', '[mmvmo]', !!hdr)};[mmvmo]setsar=1${outLabel}`
      return plan ? `${plan.graph(inLabel, '[mmvmi]', base, hdr)};${mod}` : `${inLabel}null[mmvmi];${mod}`
    }
  }
}

/** The lane id (ScenePanel id) of a timeline lane's panel number in a scene. */
export function laneIdOf(sc: Pick<SceneGraphPlan, 'scene'>, panel: number): string {
  return sc.scene.panels.find((p) => p.index === panel)?.id ?? panelId(panel)
}

/**
 * `sc` with `laneMod`: panel number -> that lane's keys in the scene's own time (frame 0 = the scene's first frame), for
 * every lane of the scene with keys. `sc` unchanged when no lane of it is modulated.
 */
export function withLaneModulation<T extends SceneGraphPlan>(sc: T, lanes: ReadonlyMap<string, VisualModKeys>, fps: number): T {
  if (!lanes.size || !(fps > 0)) return sc
  const { f0, f1 } = sceneFrames(sc.scene, fps)
  const laneMod = new Map<number, VisualModKeys>()
  for (const l of sc.timeline.lanes) {
    const keys = lanes.get(laneIdOf(sc, l.panel))
    if (keys) laneMod.set(l.panel, sliceVisualKeys(keys, f0 / fps, f1 / fps))
  }
  return laneMod.size ? { ...sc, laneMod } : sc
}

/** The scene composite key's part for its lane keys (null when no lane is modulated, so existing keys stay the same). */
export const laneModKey = (sc: Pick<SceneGraphPlan, 'laneMod'>): unknown[] | null => (sc.laneMod?.size ? ['lanemod', [...sc.laneMod].sort((a, b) => a[0] - b[0])] : null)

/** The chain moving one lane's W x H cell picture (`[lmi<n>]` -> `[lmo<n>]`), or '' when its keys move nothing. */
export function laneModChain(keys: VisualModKeys | undefined, n: number, W: number, H: number, fps: number, background: string, pix: string): string {
  return visualModOutputChain(keys, W, H, fps, `[lmi${n}]`, `[lmo${n}]`, pix, { background, n })
}
