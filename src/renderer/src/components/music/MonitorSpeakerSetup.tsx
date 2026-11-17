import { Select, Slider, Switch } from '../../ui'
import {
  CROSSOVER_MAX_HZ, CROSSOVER_MIN_HZ, SPEAKER_DELAY_MAX_MS, SPEAKER_TRIM_MAX_DB, SPEAKER_TRIM_MIN_DB, delayToMetres, isIdentitySpeakerMap,
  type SpeakerMap, type SpeakerRole
} from '../../../../shared/monitorSpeakers'
import { dbText } from '../../store/musicMonitor'

/**
 * R12b-monitoring: speaker setup of the selected speaker set (Main or Alt) in the Monitoring panel's Speakers box: which device
 * output plays Left, Right and Sub, a trim and a distance delay per speaker, and bass management. Collapsed by default. It only
 * changes what the speakers play (main applies it at the device write); the mix and every export stay the same.
 */
const MAX_OUTPUTS = 16
const OUTPUTS = [{ value: 'none', label: 'Not used' }, ...Array.from({ length: MAX_OUTPUTS }, (_, i) => ({ value: `${i}`, label: `Out ${i + 1}` }))]
const ROLES: Array<{ role: SpeakerRole; name: string }> = [
  { role: 'left', name: 'Left' },
  { role: 'right', name: 'Right' },
  { role: 'sub', name: 'Sub' }
]

export const delayText = (ms: number): string => `${ms.toFixed(1)} ms (${delayToMetres(ms).toFixed(2)} m)`

export function MonitorSpeakerSetup({ set, map, onPatch }: { set: 'main' | 'alt'; map: SpeakerMap; onPatch: (p: Record<string, unknown>) => void }): React.JSX.Element {
  const patch = (f: Record<string, unknown>): void => onPatch({ speakerMap: { set, ...f } })
  const setName = set === 'main' ? 'Main' : 'Alt'
  const noSub = map.sub.out < 0
  return (
    <details className="monitor-speaker-setup" data-testid="monitor-speaker-setup" aria-label={`${setName} speaker setup`}>
      <summary className="mx-cap" data-testid="monitor-speaker-setup-sum">{`${setName} speaker setup${isIdentitySpeakerMap(map) ? '' : ' (custom)'}`}</summary>
      <div className="monitor-speaker-setup-body">
        {ROLES.map(({ role, name }) => {
          const sp = map[role]
          return (
            <div key={role} className="monitor-speaker-row" role="group" aria-label={`${name} speaker`} data-testid={`monitor-spk-row-${role}`}>
              <Select label={`${name} output`} testId={`monitor-spk-out-${role}`} value={sp.out < 0 ? 'none' : String(sp.out)} options={OUTPUTS}
                title={role === 'sub' ? 'The output of the subwoofer. It plays only with bass management on' : `The device output of the ${name.toLowerCase()} speaker`}
                onChange={(v) => patch({ [role]: { out: v === 'none' ? -1 : Number(v) } })} />
              <span className="monitor-tip" data-testid={`monitor-spk-trim-${role}`} title="Matches this speaker's loudness to the others">
                <Slider className="monitor-spk-trim" label={`${name} trim`} value={sp.trimDb} min={SPEAKER_TRIM_MIN_DB} max={SPEAKER_TRIM_MAX_DB} step={0.5} reset={0} format={dbText}
                  disabled={sp.out < 0} onChange={(v) => patch({ [role]: { trimDb: v } })} />
              </span>
              <span className="monitor-tip" data-testid={`monitor-spk-delay-${role}`} title="Delays a nearer speaker so its sound arrives together with the farthest one">
                <Slider className="monitor-spk-delay" label={`${name} delay`} value={sp.delayMs} min={0} max={SPEAKER_DELAY_MAX_MS} step={0.1} reset={0} format={delayText}
                  disabled={sp.out < 0} onChange={(v) => patch({ [role]: { delayMs: v } })} />
              </span>
            </div>
          )
        })}
        <Switch label="Bass management" testId="monitor-spk-bass" checked={map.bassManagement && !noSub} disabled={noSub}
          title={noSub ? 'Choose a Sub output first' : 'Sends the lows of Left and Right to the Sub and keeps them out of the main speakers'}
          onChange={(v) => patch({ bassManagement: v })} />
        {map.bassManagement && !noSub ? (
          <span className="monitor-tip" data-testid="monitor-spk-xover" title="Below this frequency the Sub plays; above it Left and Right">
            <Slider className="monitor-spk-xover" label="Crossover" value={map.crossoverHz} min={CROSSOVER_MIN_HZ} max={CROSSOVER_MAX_HZ} step={5} reset={80}
              format={(v) => `${Math.round(v)} Hz`} onChange={(v) => patch({ crossoverHz: v })} />
          </span>
        ) : null}
      </div>
    </details>
  )
}
