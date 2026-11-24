import { useEffect, useRef, useState } from 'react'
import { Button, Notice, Select, Slider, Switch } from '../../ui'
import {
  CROSSOVER_MAX_HZ, CROSSOVER_MIN_HZ, SPEAKER_DELAY_MAX_MS, SPEAKER_TRIM_MAX_DB, SPEAKER_TRIM_MIN_DB, delayToMetres, isIdentitySpeakerMap,
  type SpeakerMap, type SpeakerRole
} from '../../../../shared/monitorSpeakers'
import { STANDARD_LAYOUTS } from '../../../../shared/music/channelLayout'
import { TEST_TONE_DEFAULT_DBFS, TEST_TONE_MAX_SECONDS, defaultCalibration, validateCalibration, type SpeakerCalibration } from '../../../../shared/speakerCalibration'
import { dbText } from '../../store/musicMonitor'

/**
 * R12b-monitoring: speaker setup of the selected speaker set (Main or Alt) in the Monitoring panel's Speakers box: which device
 * output plays Left, Right and Sub, a trim and a distance delay per speaker, and bass management. Collapsed by default. It only
 * changes what the speakers play (main applies it at the device write); the mix and every export stay the same.
 *
 * IMM-calibration: the layout picker switches to a surround/immersive layout of the channel-layout registry; every speaker of it then
 * gets an output, trim, delay and a short test tone (capped by speakerCalibration.ts and again in main and in the engine).
 */
const MAX_OUTPUTS = 16
const OUTPUTS = [{ value: 'none', label: 'Not used' }, ...Array.from({ length: MAX_OUTPUTS }, (_, i) => ({ value: `${i}`, label: `Out ${i + 1}` }))]
const ROLES: Array<{ role: SpeakerRole; name: string }> = [
  { role: 'left', name: 'Left' },
  { role: 'right', name: 'Right' },
  { role: 'sub', name: 'Sub' }
]
const LAYOUT_OPTIONS = STANDARD_LAYOUTS.filter((l) => l.id !== 'mono').map((l) => ({ value: l.id, label: l.id === '2.0' ? 'Stereo (Main / Alt)' : l.name }))

export const delayText = (ms: number): string => `${ms.toFixed(1)} ms (${delayToMetres(ms).toFixed(2)} m)`

/** One row per speaker of a non-stereo layout: output, trim, delay and a quiet test tone that ends by itself. */
function LayoutSpeakers({ cal, onPatch }: { cal: SpeakerCalibration; onPatch: (p: Record<string, unknown>) => void }): React.JSX.Element {
  const [toneRole, setToneRole] = useState<string | null>(null)
  const live = useRef(false)
  const stop = (): void => {
    if (live.current) { live.current = false; onPatch({ tone: null }) }
    setToneRole(null)
  }
  const stopRef = useRef(stop)
  stopRef.current = stop
  // The tone ends on Escape, when the window loses focus, and when this panel closes or unmounts.
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') stopRef.current() }
    const blur = (): void => stopRef.current()
    window.addEventListener('keydown', key)
    window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('blur', blur); stopRef.current() }
  }, [])
  // The engine ends the burst itself; this only resets the button.
  useEffect(() => {
    if (!toneRole) return undefined
    const t = window.setTimeout(() => stopRef.current(), (TEST_TONE_MAX_SECONDS + 0.5) * 1000)
    return () => window.clearTimeout(t)
  }, [toneRole])
  const patchOne = (role: string, f: Record<string, unknown>): void => onPatch({ calibration: { ...cal, speakers: cal.speakers.map((x) => (x.role === role ? { ...x, ...f } : x)) } })
  const issues = validateCalibration(cal)
  return (
    <div className="monitor-layout-speakers" data-testid="monitor-cal-speakers">
      {cal.speakers.map((sp) => (
        <div key={sp.role} className="monitor-speaker-row" role="group" aria-label={`${sp.role} speaker`} data-testid={`monitor-cal-row-${sp.role}`}>
          <Select label={`${sp.role} output`} testId={`monitor-cal-out-${sp.role}`} value={sp.out < 0 ? 'none' : String(sp.out)} options={OUTPUTS}
            title={`The device output of the ${sp.role} speaker`} onChange={(v) => patchOne(sp.role, { out: v === 'none' ? -1 : Number(v) })} />
          <span className="monitor-tip" title="Matches this speaker's loudness to the others">
            <Slider className="monitor-spk-trim" label={`${sp.role} trim`} value={sp.trimDb} min={SPEAKER_TRIM_MIN_DB} max={SPEAKER_TRIM_MAX_DB} step={0.5} reset={0} format={dbText}
              disabled={sp.out < 0} onChange={(v) => patchOne(sp.role, { trimDb: v })} />
          </span>
          <span className="monitor-tip" title="Delays a nearer speaker so its sound arrives together with the farthest one">
            <Slider className="monitor-spk-delay" label={`${sp.role} delay`} value={sp.delayMs} min={0} max={SPEAKER_DELAY_MAX_MS} step={0.1} reset={0} format={delayText}
              disabled={sp.out < 0} onChange={(v) => patchOne(sp.role, { delayMs: v })} />
          </span>
          <Button kind="secondary" selected={toneRole === sp.role} disabled={sp.out < 0} data-testid={`monitor-cal-tone-${sp.role}`}
            aria-label={`Test tone on ${sp.role}`}
            title="Plays a quiet pink-noise burst on this speaker only. It stops by itself after 10 seconds, on Escape, or when you leave the window"
            onClick={() => {
              if (toneRole === sp.role) { stop(); return }
              live.current = true
              setToneRole(sp.role)
              onPatch({ tone: { role: sp.role, levelDbfs: TEST_TONE_DEFAULT_DBFS, seconds: TEST_TONE_MAX_SECONDS } })
            }}
            onBlur={() => { if (toneRole === sp.role) stop() }}>{toneRole === sp.role ? 'Stop' : 'Test'}</Button>
        </div>
      ))}
      {issues.map((i) => (
        <Notice key={i.code + String(i.out ?? '')} tone="warn" testId={`monitor-cal-issue-${i.code}`}>
          {i.code === 'duplicate-output' ? `${i.roles.join(' and ')} share Out ${(i.out ?? 0) + 1}, so their sound adds up. Give each speaker its own output.` : 'No speaker has an output. Choose one.'}
        </Notice>
      ))}
    </div>
  )
}

export function MonitorSpeakerSetup({ set, map, calibration, onPatch }: { set: 'main' | 'alt'; map: SpeakerMap; calibration?: SpeakerCalibration | null; onPatch: (p: Record<string, unknown>) => void }): React.JSX.Element {
  const patch = (f: Record<string, unknown>): void => onPatch({ speakerMap: { set, ...f } })
  const setName = set === 'main' ? 'Main' : 'Alt'
  const noSub = map.sub.out < 0
  const multi = calibration && calibration.layoutId !== '2.0' ? calibration : null
  return (
    <details className="monitor-speaker-setup" data-testid="monitor-speaker-setup" aria-label={`${setName} speaker setup`}>
      <summary className="mx-cap" data-testid="monitor-speaker-setup-sum">{multi ? `Speaker setup (${multi.layoutId})` : `${setName} speaker setup${isIdentitySpeakerMap(map) ? '' : ' (custom)'}`}</summary>
      <div className="monitor-speaker-setup-body">
        <Select label="Speaker layout" testId="monitor-cal-layout" value={multi ? multi.layoutId : '2.0'} options={LAYOUT_OPTIONS}
          title="Stereo keeps the Main and Alt speaker sets. A surround or immersive layout sets up every one of its speakers here"
          onChange={(v) => onPatch({ calibration: v === '2.0' ? null : defaultCalibration(v) })} />
        {multi ? <LayoutSpeakers key={multi.layoutId} cal={multi} onPatch={onPatch} /> : null}
        {multi ? null : ROLES.map(({ role, name }) => {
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
        {multi ? null : (
          <Switch label="Bass management" testId="monitor-spk-bass" checked={map.bassManagement && !noSub} disabled={noSub}
            title={noSub ? 'Choose a Sub output first' : 'Sends the lows of Left and Right to the Sub and keeps them out of the main speakers'}
            onChange={(v) => patch({ bassManagement: v })} />
        )}
        {!multi && map.bassManagement && !noSub ? (
          <span className="monitor-tip" data-testid="monitor-spk-xover" title="Below this frequency the Sub plays; above it Left and Right">
            <Slider className="monitor-spk-xover" label="Crossover" value={map.crossoverHz} min={CROSSOVER_MIN_HZ} max={CROSSOVER_MAX_HZ} step={5} reset={80}
              format={(v) => `${Math.round(v)} Hz`} onChange={(v) => patch({ crossoverHz: v })} />
          </span>
        ) : null}
      </div>
    </details>
  )
}
