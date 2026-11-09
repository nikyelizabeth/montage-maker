import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { MusicTrack } from '../../../../shared/music/model'
import { readMusic } from '../../../../shared/music/model'
import { derivedCommands, unfreezeCommands, type MadeAudio } from '../../../../shared/music/derivedAudio'
import { planInstrumentBounce } from '../../../../shared/music/instrumentBounce'
import { BOUNCE_MODES, BOUNCE_MODE_LABEL, BOUNCE_MODE_TITLE, chooseBounceMode, forcedBounceHint, type BounceMode } from '../../../../shared/music/realtimeBounce'
import { Button, Select } from '../../ui'
import { musicCommand } from '../../store/musicEdits'
import { registerCommands, runCommand } from '../../store/commands'
import { bounceInstrumentTrack, chooseBounceModeFor, chosenBounceMode, getBounceUi, setBounceUi, subscribeBounceUi } from '../../store/instrumentBounce'
import { getDocumentSerial, getState } from '../../store/project'

type Reply = { ok?: boolean; error?: string; made?: MadeAudio } | undefined

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/**
 * Freeze / Bounce for one instrument track (DAW-D9 cp7b). Main renders the track's MIDI into NEW audio (encrypted for a protected
 * profile); this applies `derivedCommands` as ONE undo step: a new audio track with the audio, and for Freeze the instrument track
 * muted. The MIDI, preset and track stay. If the project changed while the audio was being made, nothing is applied.
 * Mounted only inside the Music Studio workspace (flag `musicStudio`).
 *
 * The buttons run the registry commands music.freezeTrack / music.bounceTrack / music.cancelBounce (Ctrl K finds them);
 * this component binds the first two while it is mounted for an unfrozen track (FIX-UX-DAW-D16b-review U1). A real-time bounce
 * moves focus to Cancel and gives it back to the button that started it when it ends (U2).
 */
export function InstrumentFreeze({ track, onError }: { track: MusicTrack; onError: (message: string) => void }): React.JSX.Element {
  // N6: busy / real-time come from the store, so a remount mid-bounce (clip or track switched and back) still shows status + Cancel.
  const ui = useSyncExternalStore(subscribeBounceUi, getBounceUi, getBounceUi)
  const busy = ui.busy
  const [chosen, setChosen] = useState<BounceMode>(() => chosenBounceMode(track.id))
  const [now, setNow] = useState(() => Date.now())
  const running = useRef(false)
  const startedBy = useRef<'freeze' | 'bounce' | null>(null)
  const freezeBtn = useRef<HTMLButtonElement>(null)
  const bounceBtn = useRef<HTMLButtonElement>(null)
  const cancelBtn = useRef<HTMLButtonElement>(null)
  // DAW-D16b: real-time-only inserts force real time (main decides the same from the track; the window cannot turn it off).
  const choice = chooseBounceMode(track, chosen)
  const realtime = busy && ui.realtime
  const run = async (freeze: boolean): Promise<void> => {
    if (running.current || getBounceUi().busy) return
    running.current = true
    startedBy.current = freeze ? 'freeze' : 'bounce'
    setBounceUi({ trackOpen: true, busy: true, realtime: choice.mode === 'realtime', startedAt: Date.now() })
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
      setBounceUi({ ...getBounceUi(), busy: false, realtime: false, startedAt: 0 })
    }
  }
  // Latest closure for the registry bindings (registered once per mounted unfrozen track).
  const runRef = useRef(run)
  runRef.current = run
  useEffect(() => {
    if (track.frozen) return
    setBounceUi({ ...getBounceUi(), trackOpen: true })
    const off = registerCommands({
      'music.freezeTrack': { run: () => runRef.current(true) },
      'music.bounceTrack': { run: () => runRef.current(false) }
    })
    return () => {
      off()
      setBounceUi({ ...getBounceUi(), trackOpen: false })
    }
  }, [track.frozen])
  // Focus: Cancel while a real-time bounce records; back to the starting button when it ends (only if focus was not moved elsewhere).
  useEffect(() => {
    if (busy) {
      // Only the instance that started the bounce takes focus; a remount (clip/track switched back) leaves focus where the user is.
      if (realtime && startedBy.current) cancelBtn.current?.focus()
      return
    }
    const by = startedBy.current
    if (!by) return
    startedBy.current = null
    const active = document.activeElement
    if (active && active !== document.body && active !== cancelBtn.current) return
    ;(by === 'freeze' ? freezeBtn : bounceBtn).current?.focus()
  }, [busy, realtime])
  // Elapsed time of a real-time bounce (its progress stays in Jobs).
  useEffect(() => {
    if (!realtime) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [realtime])
  const elapsed = ui.startedAt ? Math.max(0, Math.floor((now - ui.startedAt) / 1000)) : 0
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
  return <span className="instrument-freeze" data-testid="instrument-freeze">
    <Button ref={freezeBtn} disabled={busy} data-testid="instrument-freeze-btn" title="Render this track to audio and mute the instrument; undo restores it" onClick={() => void runCommand('music.freezeTrack')}>Freeze track</Button>
    <Button ref={bounceBtn} disabled={busy} data-testid="instrument-bounce-btn" title="Render this track to a new audio track; the instrument stays" onClick={() => void runCommand('music.bounceTrack')}>Bounce to audio</Button>
    <Select<BounceMode>
      label="Mode"
      className="instrument-bounce-mode"
      testId="instrument-bounce-mode"
      title={BOUNCE_MODE_TITLE}
      disabled={busy || choice.forced}
      value={choice.mode}
      options={BOUNCE_MODES.map((m) => ({ value: m, label: BOUNCE_MODE_LABEL[m] }))}
      {...(choice.forced ? { hint: forcedBounceHint(choice.because) } : {})}
      onChange={(v) => { chooseBounceModeFor(track.id, v); setChosen(v) }}
    />
    {busy && <span role="status" className="instrument-freeze-status" data-testid="instrument-bounce-status">{realtime ? `Recording in real time… ${clock(elapsed)}` : 'Making audio…'}</span>}
    {busy && realtime && <Button
      ref={cancelBtn}
      data-testid="instrument-bounce-cancel"
      title="Stop the real-time bounce; nothing is saved (Esc)"
      onClick={() => void runCommand('music.cancelBounce')}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); void runCommand('music.cancelBounce') } }}
    >Cancel</Button>}
  </span>
}
