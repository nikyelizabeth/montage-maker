import type { Scene } from '../../../shared/montage/model'
import type { Project } from '../../../shared/types'
import { useSceneShot } from '../preview/sceneShots'

/** A Storyboard scene picture: the composed preview at the middle of the scene, with `children` (the first clip's thumbnail) until it is ready. */
export function SceneShot({ project, scene, children }: { project?: Project; scene: Scene; children: React.ReactNode }): React.JSX.Element {
  if (!project) return <>{children}</>
  return <Shot project={project} scene={scene}>{children}</Shot>
}

function Shot({ project, scene, children }: { project: Project; scene: Scene; children: React.ReactNode }): React.JSX.Element {
  const url = useSceneShot(project, scene, true)
  return url ? <img className="scene-shot" src={url} alt="" decoding="async" draggable={false} /> : <>{children}</>
}
