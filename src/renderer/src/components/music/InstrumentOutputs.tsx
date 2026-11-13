import { useState } from 'react'
import { useProjectState } from '../../store/project'
import { setInstrumentOutputs } from '../../store/musicEdits'
import { readMusic } from '../../../../shared/music/model'
import { linkedOutputs, outputBusName } from '../../../../shared/music/instrumentOutputs'
import { Checkbox, Notice, Section } from '../../ui'

/**
 * DAW-G2: "Outputs" of a multi-output hosted instrument (shown only when the running plugin offers more than one output
 * bus). Output 1 always plays on the instrument track; ticking Output 2..N adds a linked aux channel in the mixer
 * ("<track> Output N", own fader/pan/inserts/sends/output), unticking removes that channel. Each change is one undo step.
 * The channels never hold clips, so removing one never deletes recorded audio.
 */
export function InstrumentOutputs({ trackId, pluginName, offered, enabled }: { trackId: string; pluginName: string; offered: number; enabled?: number }): React.JSX.Element {
  const { project } = useProjectState()
  const [why, setWhy] = useState<string | null>(null)
  const read = readMusic(project.music)
  const linked = read.status === 'ok' ? linkedOutputs(read.section, trackId) : []
  const active = linked.map((l) => l.bus)
  const toggle = (bus: number, on: boolean): void => {
    setWhy(setInstrumentOutputs(trackId, on ? [...active, bus] : active.filter((b) => b !== bus)))
  }
  const top = Math.max(0, ...active)
  // the plugin turned down the multi-output layout (or a stale count): the channels past its outputs stay silent
  const silent = enabled !== undefined && top > 0 && enabled < top + 1
  return (
    <div data-testid="instrument-outputs">
      <Section title="Outputs">
        {/* one output per row (.ui-field is inline-flex; a block wrapper keeps each box and its hint on its own line) */}
        <div><Checkbox label={`${outputBusName(0)} (this track)`} checked disabled onChange={() => undefined} testId="instrument-output-0" /></div>
        {Array.from({ length: Math.min(offered, 8) - 1 }, (_, i) => i + 1).map((bus) => {
          const l = linked.find((x) => x.bus === bus)
          return (
            <div key={bus}>
              <Checkbox label={outputBusName(bus)} checked={!!l} hint={l ? `Mixer channel: ${l.name}` : undefined}
                onChange={(on) => toggle(bus, on)} testId={`instrument-output-${bus}`} />
            </div>
          )
        })}
        {silent ? <Notice tone="warn">{`${pluginName} turned on ${enabled} output${enabled === 1 ? '' : 's'}; the channels after ${outputBusName(enabled - 1)} are silent.`}</Notice> : null}
        {why ? <p className="mu-plugslot-note" role="status">{why}</p> : null}
      </Section>
    </div>
  )
}
