import type { RenderSettings } from '../types'
import type { BackgroundRule } from './background'

/**
 * A project's render settings become the defaults for the next new project. A background that names media of the project
 * (a file in `media`/`layerMedia`, possibly from a protected folder) must not travel: the next project does not have that
 * file, and the settings file is plain. Colour backgrounds and everything else stay. Returns the same object when nothing changes.
 */
export function renderDefaults(render: RenderSettings): RenderSettings {
  const bg = render.effects?.background
  const rule = (bg as { value?: BackgroundRule } | undefined)?.value
  if (!rule?.options?.some((o) => o.kind === 'media')) return render
  const { background: _b, ...rest } = render.effects ?? {}
  return { ...render, effects: Object.keys(rest).length ? rest : undefined }
}
