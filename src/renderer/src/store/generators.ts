/**
 * Place / edit built-in generators on the timeline (CE-generators).
 */
import {
  DEFAULT_BARS,
  DEFAULT_COUNTDOWN,
  DEFAULT_CREDITS_GEN,
  DEFAULT_GRADIENT,
  DEFAULT_SOLID,
  generatorDropTarget,
  generatorLabel,
  type ClipGenerator
} from '../../../shared/montage/generators'
import { withSfxCredits } from '../../../shared/music/sfxSpotting'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { activePreview } from '../preview/active'
import { applyProjectOps } from './ops'
import { getState } from './project'
import { getSelection } from './selection'

export const GENERATOR_PRESETS: { id: string; label: string; generator: ClipGenerator; seconds: number }[] = [
  { id: 'bars', label: 'Colour bars + tone', generator: DEFAULT_BARS, seconds: 5 },
  { id: 'solid', label: 'Solid colour', generator: DEFAULT_SOLID, seconds: 3 },
  { id: 'gradient', label: 'Gradient matte', generator: DEFAULT_GRADIENT, seconds: 3 },
  { id: 'countdown', label: 'Countdown leader', generator: DEFAULT_COUNTDOWN, seconds: 5 },
  { id: 'credits', label: 'Credits roll', generator: DEFAULT_CREDITS_GEN, seconds: 12 }
]

/** Insert a generator at the playhead on the preferred (or first) own lane. */
export function insertGeneratorAtPlayhead(generator: ClipGenerator, seconds: number): string | null {
  const { project } = getState()
  if (!project) return 'No project open.'
  const now = activePreview()?.now() ?? 0
  const sel = [...getSelection().keys][0]?.split('/')
  const target = generatorDropTarget(project.arrangement, now, sel?.[1] ?? null)
  if (!target) return 'No open video lane to place a generator on.'
  // POST-SFXb: a new credits roll starts with the attribution lines of the sounds spotted in this project.
  if (generator.kind === 'credits' && project.arrangement.sfxLinks?.length) {
    generator = { ...generator, credits: withSfxCredits(generator.credits, project.arrangement.sfxLinks) }
  }
  const r = applyProjectOps(
    {
      v: OPS_VERSION,
      label: `Add ${generatorLabel(generator)}`,
      ops: [
        {
          id: 'o1',
          op: 'clip.insertGenerator',
          args: {
            scene: target.scene,
            panel: target.panel,
            before: target.before,
            seconds,
            generatorJson: JSON.stringify(generator)
          }
        }
      ]
    },
    'user'
  )
  return r.ok ? null : r.error || 'Could not add generator.'
}

export function setSelectedGenerators(generator: ClipGenerator | null): string | null {
  const refs = [...getSelection().keys]
    .map((k) => {
      const [scene, panel, clip] = k.split('/')
      return scene && panel && clip ? { scene, panel, clip } : null
    })
    .filter((x): x is { scene: string; panel: string; clip: string } => !!x)
  if (!refs.length) return 'Select a generator clip first.'
  const r = applyProjectOps(
    {
      v: OPS_VERSION,
      label: generator ? `Change ${generatorLabel(generator)}` : 'Clear generator',
      ops: [
        {
          id: 'o1',
          op: 'clip.setGenerator',
          args: { refs, ...(generator ? { generatorJson: JSON.stringify(generator) } : { generatorJson: '' }) }
        }
      ]
    },
    'user'
  )
  return r.ok ? null : r.error || 'Could not change generator.'
}
