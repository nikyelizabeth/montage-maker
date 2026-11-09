import { useRef, useState } from 'react'
import type { MusicTrack } from '../../../../shared/music/model'
import { readMusic } from '../../../../shared/music/model'
import { derivedCommands, unfreezeCommands, type MadeAudio } from '../../../../shared/music/derivedAudio'
import { planInstrumentBounce } from '../../../../shared/music/instrumentBounce'
import { BOUNCE_MODES, BOUNCE_MODE_LABEL, chooseBounceMode, type BounceMode } from '../../../../shared/music/realtimeBounce'
import { Button, Select } from '../../ui'
import { musicCommand } from '../../store/musicEdits'
import { bounceInstrumentTrack, cancelInstrumentBounce } from '../../store/instrumentBounce'
import { getDocumentSerial, getState } from '../../store/project'

type Reply = { ok?: boolean; error?: string; made?: MadeAudio } | undefined

/**
 * Freeze / Bounce for one instrument track (DAW-D9 cp7b). Main renders the track's MIDI into NEW audio (encrypted for a protected
 * profile); this applies `derivedCommands` as ONE undo step: a new audio track with the audio, and for Freeze the instrument track
 * muted. The MIDI, preset and track stay. If the project changed while the audio was being made, nothing is applied.
 * Mounted only inside the Music Studio workspace (flag `musicStudio`).
 */
export function InstrumentFreeze({ track, onError }: { track: MusicTrack; onError: (message: string) => void }): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [chosen, setChosen] = useState<BounceMode>('offline')
  const running = useRef(false)
  // DAW-D16b: real-time-only inserts force real time (main decides the same from the track; the window cannot turn it off).
  const choice = chooseBounceMode(track, chosen)
  const run = async (freeze: boolean): Promise<void> => {
    if (running.current) return
    running.current = true
    setBusy(true)
    onError('')
    try {
      const before = readMusic(getState().project.music)
      if (before.status !== 'ok') { onError('This project has no editable music section.'); return }
      const planned = planInstrumentBounce(before.section, track.id, { freeze })
      if (!planned.ok) { onError(planned.reason); return }
      const serial = getDocumentSerial()
      const reply = (await bounceInstrumentTrack(before.section, track.id, freeze, choice.mode)) as Reply
      if (!reply?.ok || !reply.made) { onError(reply?.error ?? 'The audio could not be made.'); return }
      const now = readMusic(getState().project.music)
      if (serial !== getDocumentSerial() || now.status !== 'ok') { onError('The project changed while the audio was being made. Nothing was changed.'); return }
      const again = planInstrumentBounce(now.section, track.id, { freeze })
      if (!again.ok || JSON.stringify(again.plan.instruments) !== JSON.stringify(planned.plan.instruments) || again.plan.lengthSamples !== planned.plan.lengthSamples) {
        onError('The track changed while the audio was being made. Nothing was changed.')
        return
      }
      const cmd = derivedCommands(now.section, again.plan, reply.made)
      if ('reason' in cmd) { onError(cmd.reason); return }
      onError(musicCommand(cmd) ?? '')
    } catch (e) {
      onError(e instanceof Error ? e.message : 'The audio could not be made.')
    } finally {
      running.current = false
      setBusy(false)
    }
  }
  const unfreeze = (): void => {
    const now = readMusic(getState().project.music)
    if (now.status !== 'ok') { onError('This project has no editable music section.'); return }
    const cmd = unfreezeCommands(now.section, track.id)
    if ('reason' in cmd) { onError(cmd.reason); return }
    onError(musicCommand(cmd) ?? '')
  }
  if (track.frozen) {
    return <span className="instrument-freeze" data-testid="instrument-freeze">
      <span className="badge" data-testid="instrument-frozen-badge" title="This track is frozen: its audio plays instead of the instrument">Frozen</span>
      <Button data-testid="instrument-unfreeze-btn" title="Remove the frozen audio and play the instrument again; undo restores it" onClick={unfreeze}>Unfreeze</Button>
    </span>
  }
  const realtime = choice.mode === 'realtime'
  return <span className="instrument-freeze" data-testid="instrument-freeze">
    <Select<BounceMode>
      label="Bounce mode"
      testId="instrument-bounce-mode"
      disabled={busy || choice.forced}
      value={choice.mode}
      options={BOUNCE_MODES.map((m) => ({ value: m, label: BOUNCE_MODE_LABEL[m] }))}
      {...(choice.forced ? { hint: `Real-time required by ${choice.because.join(', ')}` } : {})}
      onChange={(v) => setChosen(v)}
    />
    <button disabled={busy} data-testid="instrument-freeze-btn" title="Render this track to audio and mute the instrument; undo restores it" onClick={() => void run(true)}>Freeze track</button>
    <button disabled={busy} data-testid="instrument-bounce-btn" title="Render this track to a new audio track; the instrument stays" onClick={() => void run(false)}>Bounce to audio</button>
    {busy && <span role="status" className="muted small">{realtime ? 'Recording in real time…' : 'Making audio…'}</span>}
    {busy && realtime && <Button data-testid="instrument-bounce-cancel" title="Stop the real-time bounce; nothing is saved" onClick={() => void cancelInstrumentBounce()}>Cancel</Button>}
  </span>
}
