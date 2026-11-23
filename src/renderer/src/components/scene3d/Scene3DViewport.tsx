import { useEffect, useRef, useState } from 'react'
import { evalScene, renderCpu, Scene3DError } from '../../../../shared/scene3d'
import type { Scene3D } from '../../../../shared/scene3d/types'
import { Button, ErrorNotice, Notice } from '../../ui'
import { dollyCamera, orbitCamera } from './sceneEdit'

const REST_W = 320
const DRAG_W = 160
const ASPECT = 16 / 9
/** A frame that takes longer than this keeps the viewport at the low resolution (the exported frame is unaffected). */
const SLOW_MS = 300

/** Degrees of orbit per CSS pixel of drag; wheel/keys dolly by this factor per notch. */
const DEG_PER_PX = 0.4
const DOLLY_STEP = 1.1

export interface Scene3DViewportProps {
  scene: Scene3D
  /** Seconds from the start of the 3D item. */
  time?: number
  /** Layer is locked: the picture still shows, tools do nothing. */
  locked?: boolean
  /** Receives the edited scene; the caller stores it with one undo step per gesture (`coalesce` groups a drag). */
  onScene: (scene: Scene3D, label: string, coalesce: string) => void
}

/**
 * The 3D viewport: the CPU reference frame of the layer's scene (the same pass the export uses, so what you orbit is what
 * is exported), with drag-to-orbit, wheel / +- keys to dolly and arrow keys to orbit. Everything stays in this process.
 */
export function Scene3DViewport({ scene, time = 0, locked, onScene }: Scene3DViewportProps): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const drag = useRef<{ x: number; y: number; scene: Scene3D } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [slow, setSlow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notes, setNotes] = useState<string[]>([])
  const empty = scene.layers.every((l) => l.meshId == null)

  const width = dragging || slow ? DRAG_W : REST_W
  const height = Math.round(width / ASPECT)

  useEffect(() => {
    const el = canvas.current
    if (!el || empty) return
    const raf = requestAnimationFrame(() => {
      const t0 = performance.now()
      try {
        const frame = renderCpu(evalScene(scene, time), { width, height, background: [0.09, 0.09, 0.1, 1] })
        el.width = frame.width
        el.height = frame.height
        const ctx = el.getContext('2d')
        if (ctx) ctx.putImageData(new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height), 0, 0)
        setError(null)
        setNotes(frame.notes)
      } catch (e) {
        setError(e instanceof Scene3DError ? e.reasons.join('; ') : e instanceof Error ? e.message : 'The 3D scene could not be drawn')
      }
      setSlow(performance.now() - t0 > SLOW_MS)
    })
    return () => cancelAnimationFrame(raf)
  }, [scene, time, width, height, empty])

  const apply = (next: Scene3D, label: string, coalesce: string): void => {
    if (!locked) onScene(next, label, coalesce)
  }
  const orbit = (dx: number, dy: number, base: Scene3D, key: string): void => apply({ ...base, camera: orbitCamera(base.camera, dx, dy) }, 'Orbit 3D camera', key)
  const dolly = (factor: number): void => apply({ ...scene, camera: dollyCamera(scene.camera, factor) }, 'Dolly 3D camera', 'scene3d-dolly')

  if (empty)
    return (
      <Notice tone="neutral" testId="scene3d-empty">
        This 3D layer has no model to show. Add a .glb, .gltf or .obj model from Media › Add 3D model.
      </Notice>
    )

  return (
    <div className="scene3d-viewport" data-testid="scene3d-viewport">
      <div
        className="scene3d-stage"
        role="application"
        tabIndex={0}
        aria-label="3D viewport. Drag to orbit, scroll or press plus and minus to dolly, arrow keys to orbit."
        aria-disabled={locked || undefined}
        onPointerDown={(e) => {
          if (locked || e.button !== 0) return
          ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, scene }
          setDragging(true)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          orbit((e.clientX - d.x) * DEG_PER_PX, (e.clientY - d.y) * DEG_PER_PX, d.scene, 'scene3d-orbit')
        }}
        onPointerUp={() => {
          drag.current = null
          setDragging(false)
        }}
        onPointerCancel={() => {
          drag.current = null
          setDragging(false)
        }}
        onWheel={(e) => {
          if (locked) return
          dolly(e.deltaY > 0 ? DOLLY_STEP : 1 / DOLLY_STEP)
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 15 : 5
          const arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
          const a = arrows[e.key]
          if (a) {
            e.preventDefault()
            orbit(a[0], a[1], scene, 'scene3d-orbit-key')
          } else if (e.key === '+' || e.key === '=') {
            e.preventDefault()
            dolly(1 / DOLLY_STEP)
          } else if (e.key === '-' || e.key === '_') {
            e.preventDefault()
            dolly(DOLLY_STEP)
          }
        }}
      >
        <canvas ref={canvas} width={width} height={height} className="scene3d-canvas" aria-hidden="true" />
      </div>
      <div className="scene3d-bar">
        <Button kind="ghost" onClick={() => dolly(1 / DOLLY_STEP)} disabled={locked} title="Move the camera closer (also +)">
          Closer
        </Button>
        <Button kind="ghost" onClick={() => dolly(DOLLY_STEP)} disabled={locked} title="Move the camera away (also -)">
          Farther
        </Button>
      </div>
      {error && <ErrorNotice title="The 3D scene could not be drawn">{error}</ErrorNotice>}
      {slow && !error && <Notice tone="neutral">Heavy model: the viewport draws at low resolution while you work. The exported frame is full quality.</Notice>}
      {notes.length > 0 && <Notice tone="neutral">Not drawn: {notes.join('; ')}</Notice>}
    </div>
  )
}
