import type { Scene3D } from '../scene3d/types'
import type { Layer } from './model'

/** A staged 3D model (main: `stageModelAsScene`) ready to be placed as an overlay layer. */
export interface ModelForLayer {
  name: string
  scene: Scene3D
  notes: string[]
}

/**
 * The overlay layer for a placed 3D model: it carries the scene in `threeD` (no media item), covers the
 * whole frame and starts where the caller says. The 3D pass draws it at its box size.
 */
export function modelLayer(m: ModelForLayer, id: string, timing: { start: number; duration: number }): Layer {
  return { id, name: m.name, threeD: m.scene, target: 'frame', start: timing.start, duration: timing.duration, x: 0, y: 0, w: 1, h: 1 }
}

/** One short notice for what the imports changed or dropped (empty when nothing). Shown through the app's toast path. */
export function modelNotice(models: readonly ModelForLayer[]): string {
  const lines: string[] = []
  for (const m of models) for (const n of m.notes) lines.push(models.length > 1 ? `${m.name}: ${n}` : n)
  return lines.join(' ')
}
