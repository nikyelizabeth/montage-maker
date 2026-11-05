import { useEffect, useState, type MouseEvent } from 'react'
import { validateTransportState, type TransportState } from '../../../../shared/audioProtocol'
import { setMusicPlayhead } from '../../store/musicTransport'
import { rulerSample, WINDOW_SECONDS, type LoopRange } from '../../../../shared/audioPlayback'

/**
 * Transport bar of the Music Studio (DAW-B7d3): play, stop, back to the start, a click-to-locate ruler with a playhead, and a
 * loop range (set from the playhead). The playhead comes only from `transportState` events (at most 60 Hz, sent by main); the
 * bar never advances time itself. Behind the `musicStudio` flag: the workspace that mounts it is already gated.
 */
type Reply = { ok?: boolean; error?: string }

export function useTransportState(): TransportState | null {
  const [st, setSt] = useState<TransportState | null>(null)
  useEffect(() => window.api.audio.playback.onTransportState((raw) => {
    const r = validateTransportState(raw)
    if (r.ok) setSt(r.value)
  }), [])
  return st
}

export function formatPosition(samples: number, sampleRate: number): string {
  const sec = sampleRate > 0 ? samples / sampleRate : 0
  const m = Math.floor(sec / 60)
  const s = sec - m * 60
  return `${m}:${s.toFixed(2).padStart(5, '0')}`
}

const validRange = (l: LoopRange): boolean => l.start !== null && l.end !== null && l.end > l.start

export function TransportBar({ sampleRate, engineReady }: { sampleRate: number; engineReady: boolean }): React.JSX.Element {
  const st = useTransportState()
  const [loop, setLoop] = useState<LoopRange>({ start: null, end: null, enabled: false })
  const [error, setError] = useState<string | null>(null)
  const rate = st?.sampleRate || sampleRate
  const reported = st ? Math.max(0, st.samplePosition - st.outputLatencySamples) : 0
  const playing = st?.playing === true
  // transportState is sent only while playing: when stopped, the bar shows the position the user last set (locate or stop).
  const [hold, setHold] = useState<number | null>(null)
  const position = playing ? reported : (hold ?? reported)
  useEffect(() => setMusicPlayhead(position), [position])

  const act = (p: Promise<unknown>, onOk?: () => void): void => {
    void (p as Promise<Reply | undefined>).then((r) => {
      if (r && r.ok === false) return setError(r.error ?? 'The audio engine did not answer.')
      setError(null)
      onOk?.()
    })
  }
  const locate = (samples: number): void => {
    const to = Math.max(0, Math.round(samples))
    act(window.api.audio.playback.transport({ action: 'locate', position: to }), () => setHold(to))
  }
  const play = (): void => {
    setHold(null)
    act(window.api.audio.playback.transport({ action: 'play' }))
  }
  const stop = (): void => {
    setHold(reported)
    act(window.api.audio.playback.transport({ action: 'stop' }))
  }

  /** Stores the new loop state and tells the engine: a valid range is sent with its flag; a turned-off range is still sent (with the old bounds). */
  const commitLoop = (next: LoopRange): void => {
    const prev = loop
    setLoop(next)
    if (validRange(next)) act(window.api.audio.playback.transport({ action: 'loop', start: next.start!, end: next.end!, enabled: next.enabled }))
    else if (prev.enabled && validRange(prev)) act(window.api.audio.playback.transport({ action: 'loop', start: prev.start!, end: prev.end!, enabled: false }))
  }
  const setLoopIn = (): void => {
    const end = loop.end !== null && loop.end > position ? loop.end : null
    commitLoop({ start: position, end, enabled: end !== null && loop.enabled })
  }
  const setLoopOut = (): void => {
    if (loop.start === null || position <= loop.start) return setError('The loop end must be after the loop start.')
    commitLoop({ start: loop.start, end: position, enabled: loop.enabled })
  }
  const toggleLoop = (): void => {
    if (!loop.enabled && !validRange(loop)) return setError('Set a loop start and end first.')
    commitLoop({ ...loop, enabled: !loop.enabled })
  }
  const onRuler = (e: MouseEvent<HTMLDivElement>): void => {
    const box = e.currentTarget.getBoundingClientRect()
    locate(rulerSample(e.clientX - box.left, box.width, rate))
  }

  const windowSamples = WINDOW_SECONDS * rate
  const ratio = Math.min(1, position / windowSamples)
  const showLoop = loop.start !== null && loop.end !== null && loop.end > loop.start
  const loopLeft = showLoop ? Math.min(1, loop.start! / windowSamples) : 0
  const loopRight = showLoop ? Math.min(1, loop.end! / windowSamples) : 0

  return (
    <div className="music-transport" data-testid="transport" data-playing={playing ? 'true' : 'false'} data-position={position}>
      <div className="transport-buttons">
        <button type="button" data-testid="transport-start" disabled={!engineReady} onClick={() => locate(0)} title="Back to the start">
          ⏮
        </button>
        <button type="button" data-testid="transport-play" disabled={!engineReady || playing} onClick={play} title="Play">
          ▶
        </button>
        <button type="button" data-testid="transport-stop" disabled={!engineReady || !playing} onClick={stop} title="Stop">
          ■
        </button>
        <span className="transport-time" data-testid="transport-time">
          {formatPosition(position, rate)}
        </span>
      </div>
      <div className="transport-ruler" data-testid="transport-ruler" role="slider" aria-label="Playhead position" aria-valuenow={Math.round(position)} onMouseDown={onRuler}>
        {showLoop && <div className="transport-loop" data-testid="transport-loop" style={{ left: `${loopLeft * 100}%`, width: `${(loopRight - loopLeft) * 100}%` }} />}
        <div className="transport-playhead" data-testid="transport-playhead" style={{ left: `${ratio * 100}%` }} />
      </div>
      <div className="transport-loop-controls">
        <button type="button" data-testid="loop-in" disabled={!engineReady} onClick={setLoopIn} title="Set the loop start at the playhead">
          Loop in
        </button>
        <button type="button" data-testid="loop-out" disabled={!engineReady} onClick={setLoopOut} title="Set the loop end at the playhead">
          Loop out
        </button>
        <button type="button" data-testid="loop-toggle" aria-pressed={loop.enabled} disabled={!engineReady} onClick={toggleLoop}>
          Loop {loop.enabled ? 'on' : 'off'}
        </button>
      </div>
      {error && (
        <div className="transport-error" role="alert" data-testid="transport-error">
          {error}
        </div>
      )}
    </div>
  )
}
