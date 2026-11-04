// Scene plans for the graph goldens and HDR tests.
import { generateArrangement, sceneTimeline } from '../src/shared/montage/generate'
import { gutterPx, panelRects } from '../src/shared/montage/layouts'
import { shownLanes } from '../src/shared/montage/panelOpacity'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project, type RenderSettings } from '../src/shared/types'
import type { SceneGraphPlan } from '../src/main/sceneGraph'

const item = (i: number): MediaItem => ({
  id: `m${i}`,
  path: `C:/lib/${i}.jpg`,
  name: `${i}`,
  kind: 'image',
  naturalDuration: null,
  width: 1000,
  height: 1500,
  durationOverride: 2,
  filter: 'inherit',
  panels: []
})

export function scenePlans(
  over: Partial<RenderSettings>,
  templates: string[],
  panels: number,
  decorate?: (p: Project) => Project
): { project: Project; plans: SceneGraphPlan[]; files: Map<number, string>[] } {
  const media = Array.from({ length: 12 }, (_, i) => item(i))
  const render: RenderSettings = {
    ...DEFAULT_RENDER_SETTINGS,
    fps: 30,
    resolution: '1920x1080',
    autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, templates, minPanels: panels, maxPanels: panels, sceneLength: 4 },
    ...over
  }
  const r = { media, audio: [], render, panels: normalizePanels([], render.layout), seed: 5 }
  const plain: Project = { version: 4, ...r, arrangement: generateArrangement(r) }
  const project = decorate ? decorate(plain) : plain
  const byId = new Map(media.map((m) => [m.id, m]))
  const plans: SceneGraphPlan[] = []
  const files: Map<number, string>[] = []
  project.arrangement.scenes.forEach((scene, i) => {
    const all = sceneTimeline(project.arrangement, byId, i)
    const shown = shownLanes(all.lanes, panelRects(scene.layout, 1920, 1080, gutterPx(render, 1920, 1080)))
    const timeline = { ...all, lanes: shown.lanes }
    plans.push({ scene, timeline, rects: shown.rects, owner: new Map(timeline.lanes.map((l) => [l.panel, l.panel])) })
    files.push(new Map(timeline.lanes.map((l) => [l.panel, `C:/work/lane_${i}_${l.panel}.mp4`])))
  })
  return { project, plans, files }
}
