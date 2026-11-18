import { useEffect, useRef, useState } from 'react'
import type { MusicCommand } from '../../../../shared/music/model'
import { musicCommand } from '../../store/musicEdits'
import { useMusicSelection } from '../../store/musicSelection'
import { registerCommands, runCommand } from '../../store/commands'
import { IconButton } from '../../ui'

/** How often the button asks main for its state (and so keeps the history read) while mounted, in milliseconds. */
const STATE_MS = 1000

type RetroState = { ready: boolean; track: string | null; notes: boolean; reason?: string }
type RetroReply = { ok: boolean; error?: string; state?: RetroState; capture?: { command: MusicCommand; notes: number; trackId: string } }
const midiRetro = (request: unknown): Promise<RetroReply> =>
  Promise.resolve(window.api.audio.midiRetro(request) as Promise<RetroReply>).catch(() => ({ ok: false, error: 'Capture MIDI is not available.' }))

/**
 * Capture MIDI (R12b, retrospective record): one transport button + the `music.captureMidi` registry binding. Main keeps a RAM
 * history of the selected (or armed) MIDI/instrument track and builds the clip; this button only names the selected track and
 * the playhead, then applies the returned command as ONE undo step "Capture MIDI". Disabled with the reason as its tooltip
 * when there is no routed track or nothing was played.
 */
export function RetrospectiveMidiCapture({ engineReady, playhead, disabledWhy, onResult }: {
  engineReady: boolean
  /** Timeline sample of the playhead; used by main only when the transport is stopped. */
  playhead: number
  /** Registry reason (locked, project locked, engine not ready …) shown before the button's own reason. */
  disabledWhy?: string
  /** Error text to show, or null after a successful capture. */
  onResult: (error: string | null) => void
}): React.JSX.Element {
  const selected = useMusicSelection().track
  const [state, setState] = useState<RetroState | null>(null)
  const [busy, setBusy] = useState(false)
  const trackIds = selected ? [selected] : []
  const key = trackIds.join(',')

  useEffect(() => {
    if (!engineReady) { setState(null); return }
    let live = true
    const ask = (): void => {
      void midiRetro({ action: 'state', trackIds: key ? key.split(',') : [] }).then((r) => {
        if (live) setState(r.ok && r.state ? r.state : { ready: false, track: null, notes: false, reason: r.error ?? 'Capture MIDI is not available' })
      })
    }
    ask()
    const timer = setInterval(ask, STATE_MS)
    return () => { live = false; clearInterval(timer) }
  }, [engineReady, key])

  const capture = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      const r = await midiRetro({ action: 'capture', trackIds: key ? key.split(',') : [], atSample: Math.max(0, Math.round(playheadRef.current)) })
      if (r.state) setState(r.state)
      if (!r.ok || !r.capture) return onResult(r.error ?? 'Nothing to capture.')
      const refused = musicCommand(r.capture.command)
      onResult(refused ? `Capture MIDI was not applied: ${refused}` : null)
    } finally { setBusy(false) }
  }
  const playheadRef = useRef(playhead)
  playheadRef.current = playhead
  const captureRef = useRef(capture)
  captureRef.current = capture
  useEffect(() => registerCommands({ 'music.captureMidi': { run: () => { void captureRef.current() } } }), [])

  const why = disabledWhy ?? (state && !state.ready ? state.reason : state ? undefined : 'The audio engine is not ready')
  return (
    <IconButton
      label={why ?? 'Capture MIDI: turn the notes you just played into a clip'}
      className="transport-capture"
      data-testid="transport-capture-midi"
      data-ready={state?.ready ? 'true' : 'false'}
      loading={busy}
      disabled={why !== undefined}
      onClick={() => void runCommand('music.captureMidi')}
    >
      ⤺
    </IconButton>
  )
}
