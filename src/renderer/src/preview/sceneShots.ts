import { useEffect, useSyncExternalStore } from 'react'
import type { Scene } from '../../../shared/montage/model'
import { SCENE_CAPTURE_W, sceneCaptureKey, sceneCaptureProtected, sceneMidTime } from '../../../shared/sceneCapture'
import type { Project } from '../../../shared/types'
import { onLoad } from '../store/project'
import { activePreview } from './active'

/**
 * Storyboard scene pictures: the composed preview at the middle of each scene, small. Held in memory
 * only (data URL strings), never written to a disk cache; pictures that show protected media are
 * dropped when protected folders lock.
 */
interface Shot {
  key: string
  url: string
  protectedPic: boolean
}
interface Want {
  project: Project
  scene: Scene
  key: string
  users: number
  /** On screen right now (set by the picture's element); on-screen scenes are captured first. */
  visible: boolean
}

/** A scene's picture element scrolled into or out of view. */
export function setSceneShotVisible(id: string, visible: boolean): void {
  const w = wants.get(id)
  if (!w || w.visible === visible) return
  w.visible = visible
  if (visible) pump()
}

const MAX_SHOTS = 400
const shots = new Map<string, Shot>()
const wants = new Map<string, Want>()
const subs = new Set<() => void>()
let version = 0
let running = false
let timer = 0

const notify = (): void => {
  version++
  subs.forEach((fn) => fn())
}

function drop(id: string): void {
  shots.delete(id)
}

/** Protected folders locked: pictures that show protected media are released at once. */
export function forgetProtectedSceneShots(): void {
  let any = false
  for (const [id, s] of [...shots]) {
    if (!s.protectedPic) continue
    drop(id)
    any = true
  }
  if (any) notify()
}

/** Every held picture is released (project closed). */
export function forgetSceneShots(): void {
  for (const id of [...shots.keys()]) drop(id)
  wants.clear()
  notify()
}

// Another project loaded (open, new, session restore): the previous project's pictures are released.
onLoad(() => forgetSceneShots())

async function takeOne(w: Want): Promise<Shot | null> {
  const e = activePreview()
  if (!e || e.isPlaying) return null
  const fps = w.project.render.fps
  // A data URL (the page's CSP allows data: images, not blob:); a string in memory, never written anywhere.
  const url = await e.withFrameAt(sceneMidTime(w.scene, fps), (cv) => {
    const c = document.createElement('canvas')
    c.width = SCENE_CAPTURE_W
    c.height = Math.max(1, Math.round((SCENE_CAPTURE_W * cv.height) / Math.max(1, cv.width)))
    c.getContext('2d')!.drawImage(cv, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.85)
  })
  if (!url) return null
  return { key: w.key, url, protectedPic: sceneCaptureProtected(w.project, w.scene) }
}

function pump(): void {
  if (running || timer) return
  // Mounted scenes that are on screen go first, then the rest (mounted but scrolled away).
  const todo = [...wants.entries()].filter(([id, w]) => shots.get(id)?.key !== w.key)
  const next = todo.find(([, w]) => w.visible) ?? todo[0]
  if (!next) return
  const [id, w] = next
  running = true
  void takeOne(w)
    .catch(() => null)
    .then((shot) => {
      running = false
      const still = wants.get(id)
      if (shot && still && still.key === shot.key) {
        drop(id)
        shots.set(id, shot)
        // Oldest pictures first out when many scenes were seen.
        while (shots.size > MAX_SHOTS) drop(shots.keys().next().value!)
        notify()
      }
      // Breathing room between captures (low priority); a failed one waits longer so it doesn't spin.
      timer = window.setTimeout(() => {
        timer = 0
        pump()
      }, shot ? 120 : 1000)
    })
}

function want(project: Project, scene: Scene): () => void {
  const key = sceneCaptureKey(project, scene)
  const w = wants.get(scene.id)
  if (w) {
    w.project = project
    w.scene = scene
    w.key = key
    w.users++
  } else wants.set(scene.id, { project, scene, key, users: 1, visible: false })
  // An edited scene's old picture stays as a placeholder until the new one is ready.
  pump()
  return () => {
    const cur = wants.get(scene.id)
    if (!cur) return
    if (--cur.users <= 0) wants.delete(scene.id)
  }
}

const subscribe = (fn: () => void): (() => void) => {
  subs.add(fn)
  return () => subs.delete(fn)
}

/**
 * The picture for a scene while it is on screen: its up-to-date capture, or null (the caller shows a
 * placeholder). A stale picture (scene edited) is not returned.
 */
export function useSceneShot(project: Project, scene: Scene, show: boolean): string | null {
  useSyncExternalStore(subscribe, () => version)
  const key = show ? sceneCaptureKey(project, scene) : ''
  useEffect(() => (show ? want(project, scene) : undefined), [project, scene, show, key])
  const s = shots.get(scene.id)
  return show && s && s.key === key ? s.url : null
}

/** Test hook: the number of pictures held. */
export const heldSceneShots = (): number => shots.size
