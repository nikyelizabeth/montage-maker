import { useEffect, useState } from 'react'
import { audioMix } from '../../../../shared/montage/audio'
import { planLevels, speakerSlots, pickableTracks, type SpeakerSlot } from '../../../../shared/podcast/preset'
import { registerCommands } from '../../store/commands'
import { markersOf } from '../../store/markerEdits'
import { applyChapters, applyPodcastLevels, chapterPreview, measureMix, nudgeSpeaker, playheadChapterLine, setPodcastOpen, setSpeakerTrack, usePodcastOpen } from '../../store/podcast'
import { useProjectState } from '../../store/project'
import { Badge, Button, Card, Dialog, Notice, Popover, Section, Select, TextArea } from '../../ui'

/** Always mounted (App): registers the Ctrl K command, shows the dialog while open. */
export function PodcastHost(): React.JSX.Element | null {
  const open = usePodcastOpen()
  useEffect(() => registerCommands({ 'podcast.open': { run: () => setPodcastOpen(true) } }), [])
  return open ? <PodcastDialog onClose={() => setPodcastOpen(false)} /> : null
}

const NONE = ''

function PodcastDialog({ onClose }: { onClose: () => void }): React.JSX.Element {
  const { project } = useProjectState()
  const slots = speakerSlots(project.audio)
  const mix = audioMix(project.render)
  const [measured, setMeasured] = useState<number | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'warn' | 'accent'; text: string } | null>(null)
  // Existing markers are the starting chapter list, so applying never silently drops them.
  const [chapters, setChapters] = useState(() => (markersOf().length ? chapterPreview('').plan.check.text.replace(/\r\n/g, '\n') : ''))

  const levels = planLevels(mix.normalize?.target, measured)
  const prev = chapterPreview(chapters)

  const measure = async (): Promise<void> => {
    setBusy(true)
    const r = await measureMix()
    setBusy(false)
    if (r.error) setMsg({ tone: 'warn', text: r.error })
    else setMeasured(r.lufs)
  }

  return (
    <Dialog
      title="Podcast interview"
      size="L"
      onClose={onClose}
      actions={
        // Chapter actions live in the pinned footer so they stay reachable at 1280x800 with Speakers + Levels open.
        <>
          <Button onClick={() => setChapters((c) => (c ? c.replace(/\n?$/, '\n') : '') + playheadChapterLine())}>Add line at playhead</Button>
          <Button
            disabled={!prev.plan.calls.length || prev.parsed.bad.length > 0}
            onClick={() => {
              const err = applyChapters(chapters)
              setMsg(err ? { tone: 'warn', text: err } : { tone: 'accent', text: 'Chapters written as markers. Ctrl+Z undoes it.' })
            }}
          >
            Apply chapters
          </Button>
          <Button kind="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div data-testid="podcast-dialog">
        {msg ? (
          <Notice tone={msg.tone} onDismiss={() => setMsg(null)}>
            {msg.text}
          </Notice>
        ) : null}

        <Section title="Speakers">
          {slots.map((s) => (
            <Card key={s.slot}>
              <div data-testid={`podcast-speaker-${s.slot}`}>
                <Select<string>
                  label={`Speaker ${s.slot} track`}
                  value={s.track?.id ?? NONE}
                  options={[{ value: NONE, label: 'No track yet' }, ...pickableTracks(project.audio, s.slot as SpeakerSlot).map((t) => ({ value: t.id, label: t.title ?? t.name }))]}
                  onChange={(v) => setSpeakerTrack(s.slot, v === NONE ? null : v)}
                  hint={s.status}
                />
                <Badge tone={s.state === 'ready' ? 'ok' : s.state === 'missing' ? 'warn' : 'neutral'}>{s.state === 'ready' ? 'Ready' : s.state === 'missing' ? 'File missing' : 'Empty'}</Badge>
                {s.track && s.state === 'ready' ? (
                  <>
                    <Button onClick={() => nudgeSpeaker(s.track!, -1)} title="Quieter by 1 dB">
                      -1 dB
                    </Button>
                    <Button onClick={() => nudgeSpeaker(s.track!, 1)} title="Louder by 1 dB">
                      +1 dB
                    </Button>
                    <span> {s.track.gain ?? 0} dB</span>
                  </>
                ) : null}
              </div>
            </Card>
          ))}
        </Section>

        <Section title="Levels">
          <div data-testid="podcast-levels">
            Podcast target: {levels.presetLufs} LUFS, true peak at most {levels.truePeakMax} dBTP.{' '}
            <Popover label="About the podcast target" testId="podcast-levels-help" trigger={<span aria-hidden="true">?</span>}>
              <p className="muted small" data-testid="podcast-levels-help-body">
                {levels.note}
              </p>
            </Popover>
          </div>
          <p>{measured === undefined ? 'The mix has not been measured yet.' : measured === null ? 'The mix is silent.' : (levels.prediction?.text ?? '')}</p>
          <Button onClick={() => void measure()} loading={busy} title="Measures the mix the preview plays">
            Measure mix
          </Button>
          <Button
            kind="primary"
            disabled={!levels.target}
            onClick={() => setMsg({ tone: 'accent', text: applyPodcastLevels() ? `Loudness target set to ${levels.presetLufs} LUFS. Ctrl+Z undoes it.` : 'The target is already set.' })}
          >
            {levels.target ? 'Set podcast target' : 'Target set'}
          </Button>
        </Section>

        <Section title="Chapters">
          <TextArea
            label="One chapter per line (m:ss Title)"
            rows={6}
            value={chapters}
            onChange={setChapters}
            error={prev.parsed.bad.length ? `Line ${prev.parsed.bad[0]} is not "m:ss Title".` : undefined}
            hint={`${prev.plan.add} to add, ${prev.plan.rename} to rename, ${prev.plan.same} unchanged.${prev.plan.check.warnings.length ? ' ' + prev.plan.check.warnings[0] : ''}`}
          />
        </Section>
      </div>
    </Dialog>
  )
}
