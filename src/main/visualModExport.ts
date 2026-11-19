/**
 * Export apply point of music-driven picture modulation (R14-modulation-video-b). The whole-picture keys
 * (`shared/music/visualModTrack.ts`, the same keys the Preview samples) are appended to the output-time graph after
 * the overlays and texts, so every compose path that lays overlays (single scene, shared outputs, joined scenes) applies
 * them, and the picture cache key (built from that graph) changes with them.
 */
import { HDR_PIX } from './hdr'
import type { OverlayPlan } from './overlays'
import { visualModOutputChain, type VisualModKeys } from '../shared/music/visualModTrack'

/** `plan` with the modulation chain at its end (a plan with no inputs when there were no overlays), or `plan` unchanged. */
export function withPictureModulation(plan: OverlayPlan | null, keys: VisualModKeys | undefined, W: number, H: number, fps: number): OverlayPlan | null {
  const chain = (i: string, o: string, hdr: boolean): string => visualModOutputChain(keys, W, H, fps, i, o, hdr ? HDR_PIX : 'yuv420p')
  if (!keys || !chain('[a]', '[b]', false)) return plan
  return {
    inputs: plan?.inputs ?? [],
    count: plan?.count ?? 0,
    graph: (inLabel, outLabel, base, hdr) => {
      const mod = `${chain('[mmvmi]', '[mmvmo]', !!hdr)};[mmvmo]setsar=1${outLabel}`
      return plan ? `${plan.graph(inLabel, '[mmvmi]', base, hdr)};${mod}` : `${inLabel}null[mmvmi];${mod}`
    }
  }
}
