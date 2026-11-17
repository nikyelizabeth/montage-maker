import { useEffect, useRef, useState } from 'react'
import { useProjectState } from '../../store/project'
import { setInstrumentOutputs } from '../../store/musicEdits'
import { revealStrip } from '../../store/mixerSelection'
import { readMusic } from '../../../../shared/music/model'
import { linkedOutputs, outputBusName } from '../../../../shared/music/instrumentOutputs'
import { Button, Checkbox, Notice, Section } from '../../ui'
import { nextOutputsWait, silentOutputsNotice, type OutputsWait } from './outputsNotice'

/**
 * DAW-G2: "Outputs" of a multi-output hosted instrument (shown only when the running plugin offers more than one output
 * bus). Output 1 always plays on the instrument track; ticking Output 2..N adds a linked aux channel in the mixer
 * ("<track> Output N", own fader/pan/inserts/sends/output), unticking removes that channel. Each change is one undo step.
 * The channels never hold clips, so removing one never deletes recorded audio.
 * FIX-DAW-G2-review: each linked channel has "Show in mixer" (selects and scrolls to the strip; opens nothing else); the
 * "silent" notice waits for the host's report about the current request (never shown while the instrument restarts).
 * The host reports bus counts only (no bus names), so outputs keep their numbers.
 */
export function InstrumentOutputs({ trackId, pluginName, offered, enabled, state }: { trackId: string; pluginName: string; offered: number; enabled?: number; state?: string }): React.JSX.Element {
  const { project } = useProjectState()
  const [why, setWhy] = useState<string | null>(null)
  const [wait, setWait] = useState<OutputsWait>('idle')
  const outputsAtChange = useRef<number | undefined>(undefined)
  const read = readMusic(project.music)
  const linked = read.status === 'ok' ? linkedOutputs(read.section, trackId) : []
  const active = linked.map((l) => l.bus)
  const top = Math.max(0, ...active)
  useEffect(() => { setWait((w) => nextOutputsWait(w, state, enabled, outputsAtChange.current)) }, [state, enabled])
  const toggle = (bus: number, on: boolean): void => {
    const next = on ? [...active, bus] : active.filter((b) => b !== bus)
    const err = setInstrumentOutputs(trackId, next)
    setWhy(err)
    // the highest ticked output sets the bus count main restarts the instrument with: wait for the host's new report
    if (!err && Math.max(0, ...next) !== top) { outputsAtChange.current = enabled; setWait('sent') }
  }
  const show = (id: string, channel: string): void => {
    setWhy(revealStrip(id) ? null : `${channel} is not on screen: open the mixer (or show the hidden strip) to see it.`)
  }
  // the plugin turned down the multi-output layout: the channels past its outputs stay silent
  const silent = silentOutputsNotice({ state, wait, enabled, top })
  return (
    <div data-testid="instrument-outputs" data-wait={wait}>
      <Section title="Outputs">
        {/* one output per row (.ui-field is inline-flex; a block wrapper keeps each box and its hint on its own line) */}
        <div>
          <Checkbox
            label={`${outputBusName(0)} (this track)`}
            checked
            locked
            title="Output 1 always plays on this track"
            onChange={() => undefined}
            testId="instrument-output-0"
          />
        </div>
        {Array.from({ length: Math.min(offered, 8) - 1 }, (_, i) => i + 1).map((bus) => {
          const l = linked.find((x) => x.bus === bus)
          return (
            <div key={bus} className="mu-outputs-row">
              <Checkbox label={outputBusName(bus)} checked={!!l} hint={l ? `Mixer channel: ${l.name}` : undefined}
                onChange={(on) => toggle(bus, on)} testId={`instrument-output-${bus}`} />
              {l ? (
                <Button
                  kind="ghost"
                  className="mu-outputs-show"
                  data-testid={`instrument-output-show-${bus}`}
                  aria-label={`Show ${l.name} in the mixer`}
                  title={`Select ${l.name} and scroll the mixer to it`}
                  onClick={() => show(l.trackId, l.name)}
                >
                  ↗ Show in mixer
                </Button>
              ) : null}
            </div>
          )
        })}
        {silent && enabled !== undefined ? <Notice tone="warn">{`${pluginName} turned on ${enabled} output${enabled === 1 ? '' : 's'}; the channels after ${outputBusName(enabled - 1)} are silent.`}</Notice> : null}
        {why ? <p className="mu-plugslot-note" role="status">{why}</p> : null}
      </Section>
    </div>
  )
}
