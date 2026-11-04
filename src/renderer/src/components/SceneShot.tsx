import { useEffect, useRef } from 'react'
import type { Scene } from '../../../shared/montage/model'
import type { Project } from '../../../shared/types'
import { setSceneShotVisible, useSceneShot } from '../preview/sceneShots'

/** A Storyboard scene picture: the composed preview at the middle of the scene, with `children` (the first clip's thumbnail) until it is ready. */
export function SceneShot({ project, scene, children }: { project?: Project; scene: Scene; children: React.ReactNode }): React.JSX.Element {
  if (!project) return <>{children}</>
  return <Shot project={project} scene={scene}>{children}</Shot>
}

function Shot({ project, scene, children }: { project: Project; scene: Scene; children: React.ReactNode }): React.JSX.Element {
  const url = useSceneShot(project, scene, true)
  const marker = useRef<HTMLElement>(null)
  // Tell the capture queue whether this scene is on screen (on-screen scenes are captured first).
  // Declared after useSceneShot's effect, so the scene is already queued when this runs.
  useEffect(() => {
    const el = marker.current?.parentElement
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) setSceneShotVisible(scene.id, e.isIntersecting)
    })
    io.observe(el)
    return () => {
      io.disconnect()
      setSceneShotVisible(scene.id, false)
    }
  }, [scene, project])
  return (
    <>
      <i ref={marker} style={{ display: 'none' }} />
      {url ? <img className="scene-shot" src={url} alt="" decoding="async" draggable={false} /> : children}
    </>
  )
}
