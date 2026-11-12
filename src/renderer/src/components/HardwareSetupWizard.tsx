import { Button } from '../ui'

export type HardwareWizardStep = 'audio' | 'midi' | 'cameras' | 'dmx' | 'done'

const STEPS: { id: HardwareWizardStep; title: string; hint: string }[] = [
  { id: 'audio', title: 'Audio interface', hint: 'pick device, rate, buffer · tone + meter' },
  { id: 'midi', title: 'MIDI controllers', hint: 'select and connect inputs' },
  { id: 'cameras', title: 'Cameras', hint: 'pick and preview webcams / capture cards' },
  { id: 'dmx', title: 'DMX interface', hint: 'shown once Lighting studio is installed' },
  { id: 'done', title: 'Done', hint: 'review choices and finish' }
]

export interface HardwareWizardStatus {
  audioSummary?: string
  midiSummary?: string
  camerasSummary?: string
  audioDone?: boolean
  midiDone?: boolean
  camerasDone?: boolean
}

interface Props {
  step: HardwareWizardStep
  status: HardwareWizardStatus
  lightingAvailable: boolean
  onStep: (step: HardwareWizardStep) => void
  onClose: () => void
}

const ORDER: HardwareWizardStep[] = ['audio', 'midi', 'cameras', 'dmx', 'done']

function nextStep(step: HardwareWizardStep, lightingAvailable: boolean): HardwareWizardStep | null {
  const i = ORDER.indexOf(step)
  for (let j = i + 1; j < ORDER.length; j++) {
    const id = ORDER[j]!
    if (id === 'dmx' && !lightingAvailable) continue
    return id
  }
  return null
}

function prevStep(step: HardwareWizardStep, lightingAvailable: boolean): HardwareWizardStep | null {
  const i = ORDER.indexOf(step)
  for (let j = i - 1; j >= 0; j--) {
    const id = ORDER[j]!
    if (id === 'dmx' && !lightingAvailable) continue
    return id
  }
  return null
}

function stepDone(id: HardwareWizardStep, status: HardwareWizardStatus): boolean {
  if (id === 'audio') return !!status.audioDone
  if (id === 'midi') return !!status.midiDone
  if (id === 'cameras') return !!status.camerasDone
  return false
}

function stepSub(id: HardwareWizardStep, status: HardwareWizardStatus): string {
  if (id === 'audio') return status.audioSummary || STEPS.find((s) => s.id === id)!.hint
  if (id === 'midi') return status.midiSummary || STEPS.find((s) => s.id === id)!.hint
  if (id === 'cameras') return status.camerasSummary || STEPS.find((s) => s.id === id)!.hint
  return STEPS.find((s) => s.id === id)!.hint
}

/**
 * Right-rail Hardware setup wizard (SettingsV1). Steps only list real devices from
 * existing audio/MIDI/camera APIs; DMX is skipped until Lighting exists.
 */
export function HardwareSetupWizard({ step, status, lightingAvailable, onStep, onClose }: Props): React.JSX.Element {
  const next = nextStep(step, lightingAvailable)
  const prev = prevStep(step, lightingAvailable)
  const visible = STEPS.filter((s) => s.id !== 'dmx' || lightingAvailable)

  return (
    <aside className="settings-wizard" data-testid="hardware-setup-wizard" aria-label="Hardware setup wizard">
      <h3 className="settings-wizard-title">Hardware setup</h3>
      <ol className="settings-wizard-steps">
        {visible.map((s) => {
          const current = s.id === step
          const done = stepDone(s.id, status) || (ORDER.indexOf(s.id) < ORDER.indexOf(step) && s.id !== 'done' && s.id !== 'dmx')
          return (
            <li key={s.id} className={`settings-wizard-step${current ? ' is-current' : ''}${done ? ' is-done' : ''}`}>
              <Button
                type="button"
                kind="ghost"
                className="settings-wizard-step-btn"
                aria-current={current ? 'step' : undefined}
                onClick={() => onStep(s.id)}
              >
                <span className="settings-wizard-mark" aria-hidden="true">
                  {done && !current ? '✓' : visible.findIndex((item) => item.id === s.id) + 1}
                </span>
                <span className="settings-wizard-texts">
                  <span className="settings-wizard-step-title">{s.title}</span>
                  <span className="settings-wizard-step-hint">{stepSub(s.id, status)}</span>
                </span>
              </Button>
            </li>
          )
        })}
      </ol>
      <div className="settings-wizard-actions">
        {prev ? (
          <Button type="button" onClick={() => onStep(prev)}>
            Back
          </Button>
        ) : (
          <Button type="button" onClick={onClose}>
            Close wizard
          </Button>
        )}
        {next ? (
          <Button type="button" kind="primary" onClick={() => onStep(next)}>
            {next === 'cameras' ? 'Next: cameras' : next === 'midi' ? 'Next: MIDI' : next === 'done' ? 'Next: done' : next === 'dmx' ? 'Next: DMX' : 'Next'}
          </Button>
        ) : (
          <Button type="button" kind="primary" onClick={onClose}>
            Finish
          </Button>
        )}
      </div>
    </aside>
  )
}
