/**
 * Project integration of the 3D pass (flag `compositing3d`). Leaf module: only types and the keyframe channel list.
 * A layer with `threeD`, or a layer keyframe on a 3D channel (`THREE_D_KF`), makes the project need the flag, so a
 * build that doesn't know it opens the file but refuses to save over it.
 */
import { THREE_D_KF } from '../montage/keyframes'
import type { Layer } from '../montage/model'

export const COMPOSITING_3D_FEATURE = 'compositing3d'

const has3dKeys = (l: Layer): boolean => !!l.kf && THREE_D_KF.some((p) => (l.kf?.[p]?.length ?? 0) > 0)

export function layerUsesThreeD(l: Layer): boolean {
  return l.threeD != null || has3dKeys(l)
}

export function arrangementUsesThreeD(a: { layers?: Layer[] }): boolean {
  return !!a.layers?.some(layerUsesThreeD)
}
