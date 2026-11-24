import { useEffect, useRef, useState } from 'react'
import { readMusic, type MusicCommand, type MusicRange } from '../../../../shared/music/model'
import { musicCommand } from '../../store/musicEdits'
import { useMusicSelection } from '../../store/musicSelection'
import { validateTransportState, type TransportState } from '../../../../shared/audioProtocol'
import { commitMusicLoop, locateMusic, setMusicPlayhead, setMusicPlaying, useMusicLoop, useMusicPlayhead, validLoop } from '../../store/musicTransport'
import { PITCH_CLASS_NAMES, SCALES, type ScaleName } from '../../../../shared/music/scales'
import { Button, IconButton, Playhead, Popover, Select, Switch, usePlayheadScrub } from '../../ui'
import type { TempoMap } from '../../../../shared/music/timebase'
import { counterBars } from '../../../../shared/music/arrangementView'
import { formatPosition, lengthText, METER_BARS, METER_FLOOR_DB, meterBarZone, meterLitBars, rangeText, tempoCaption } from '../../../../shared/music/transportFormat'
import { WINDOW_SECONDS, type LoopRange } from '../../../../shared/audioPlayback'
import { registerCommands, runCommand } from '../../store/commands'
import { MUSIC_RECORD_EVENT } from '../../store/musicShortcuts'
import { commandById, commandState, type CommandContext } from '../../../../shared/commands'
import { useCommandContext } from '../../store/commandContext'
import { useProjectState } from '../../store/project'
import { RetrospectiveMidiCapture } from './RetrospectiveMidiCapture'

/** Minimal context for a window without App (the music pop-out): unlocked, Music Studio on, writable project. */
const POPOUT_CONTEXT: CommandContext = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'montage', studio: 'music', musicStudio: true, capabilities: { assistant: false, aiModels: false } }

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

export { formatPosition }

const validRange = validLoop

type MidiReply = { ok: boolean; error?: string; placement?: { command: MusicCommand } }
const midiCapture = (request: unknown): Promise<MidiReply> => (window.api.audio.midiCapture(request) as Promise<MidiReply>)

const peakDb = (peak: number): number => (peak > 0.00001 ? 20 * Math.log10(peak) : -Infinity)

/** Master meter strip (MainV3): a compact 12-bar output level meter (teal → amber → purple; all dim when silent) and the held
 *  peak in dB, from the engine's real `meters` events only. LUFS readouts are not shown: the engine sends no loudness data. */
function TransportMeter(): React.JSX.Element {
  const [db, setDb] = useState(-Infinity)
  const [hold, setHold] = useState<{ db: number; at: number }>({ db: -Infinity, at: 0 })
  useEffect(() => window.api.audio.onMeters((m) => {
    const d = peakDb(Number((m as { outputPeak?: number }).outputPeak) || 0)
    const now = Date.now()
    setDb(d)
    setHold((h) => (d >= h.db || now - h.at > 1500 ? { db: d, at: now } : h))
  }), [])
  const lit = meterLitBars(db)
  const holdText = Number.isFinite(hold.db) ? `${hold.db.toFixed(1)} dB` : '−∞ dB'
  return (
    <span className="transport-meter" data-testid="transport-meter" data-peak-db={Number.isFinite(db) ? db.toFixed(1) : '-inf'} data-lit={lit}>
      <span className="transport-bars" role="meter" aria-label="Master output level" aria-valuemin={METER_FLOOR_DB} aria-valuemax={0} aria-valuenow={Number.isFinite(db) ? Math.max(METER_FLOOR_DB, Math.min(0, Math.round(db))) : METER_FLOOR_DB} aria-valuetext={Number.isFinite(db) ? `${db.toFixed(1)} dB` : 'silent'} title="Master output level">
        {Array.from({ length: METER_BARS }, (_, i) => (
          <i key={i} className={`transport-meter-bar z-${meterBarZone(i)}${i < lit ? ' on' : ''}`} style={{ height: `${50 + Math.round((50 * i) / (METER_BARS - 1))}%` }} />
        ))}
      </span>
      <span className="counter-value transport-meter-db" title="Peak hold">{holdText}</span>
    </span>
  )
}

/** `midiTrackIds`: MIDI/instrument tracks of the open project. Recording needs exactly one of them selected; main resolves
 * everything else (inputs, tempo, punch, protection) and returns only the finished take as one command (one undo step). */
/** The LCD START / END / LENGTH readout of the loop range (dashes when there is no loop). */
function TransportRange({ loop, rate, tempoMap }: { loop: { start: number; end: number } | null; rate: number; tempoMap: TempoMap | null }): React.JSX.Element {
  return (
    <span className="transport-range" data-testid="transport-range">
      <span><span className="counter-label">START</span> <span className="counter-value">{loop ? rangeText(loop.start, rate, tempoMap) : '—'}</span></span>
      <span><span className="counter-label">END</span> <span className="counter-value">{loop ? rangeText(loop.end, rate, tempoMap) : '—'}</span></span>
      <span><span className="counter-label">LENGTH</span> <span className="counter-value">{loop ? (tempoMap ? lengthText(loop.start, loop.end, rate, tempoMap) : formatPosition(loop.end - loop.start, rate)) : '—'}</span></span>
    </span>
  )
}

const recoveryText = (n: number): string => (n === 1 ? 'A finished MIDI recording from an earlier session was not placed.' : `${n} finished MIDI recordings from earlier sessions were not placed.`)

export function TransportBar({ sampleRate, engineReady, midiTrackIds = [], tempoMap = null, bpm }: { sampleRate: number; engineReady: boolean; midiTrackIds?: readonly string[]; tempoMap?: TempoMap | null; bpm?: number }): React.JSX.Element {
  const st = useTransportState()
  const selected = useMusicSelection().track
  const [recording, setRecording] = useState(false)
  useEffect(() => { window.dispatchEvent(new CustomEvent('mm-recording-state', { detail: recording })) }, [recording])
  // Opt-in "Fold recorded notes to scale" (off by default). Applied when a take is placed; the recording itself is never changed.
  const [fold, setFold] = useState<{ on: boolean; key: number; scale: ScaleName }>({ on: false, key: 0, scale: 'major' })
  const foldArg = (): { scaleFold?: { key: number; scale: ScaleName; mode: 'nearest' } } => (fold.on ? { scaleFold: { key: fold.key, scale: fold.scale, mode: 'nearest' } } : {})
  const finishing = useRef(false)
  const loop = useMusicLoop()
  const held = useMusicPlayhead()
  const [error, setError] = useState<string | null>(null)
  const projectMusic = useProjectState().project.music
  const punchRead = readMusic(projectMusic)
  const punch: MusicRange | undefined = punchRead.status === 'ok' ? punchRead.section.punch : undefined
  const rate = st?.sampleRate || sampleRate
  const reported = st ? Math.max(0, st.samplePosition - st.outputLatencySamples) : 0
  const playing = st?.playing === true
  const playingRef = useRef(false)
  playingRef.current = playing
  // transportState is sent only while playing: when stopped, the bar shows the position the user last set (locate or stop).
  const position = playing ? reported : held
  useEffect(() => {
    if (playing) setMusicPlayhead(reported)
  }, [playing, reported])
  useEffect(() => {
    setMusicPlaying(playing)
    return () => setMusicPlaying(false)
  }, [playing])

  useEffect(() => window.api.audio.playback.onInstrumentNotice((n) => {
    const m = (n as { message?: unknown } | null)?.message
    setError(typeof m === 'string' && m ? `Playback stopped: ${m}` : 'Playback stopped: the instrument failed.')
  }), [])

  const act = (p: Promise<unknown>, onOk?: () => void): void => {
    void (p as Promise<Reply | undefined>).then((r) => {
      if (r && r.ok === false) return setError(r.error ?? 'The audio engine did not answer.')
      setError(null)
      onOk?.()
    })
  }
  const locate = (samples: number): void => void locateMusic(samples).then(setError)
  const play = (): void => act(window.api.audio.playback.transport({ action: 'play' }))
  const stop = (): void => {
    setMusicPlayhead(reported)
    if (recording) return void finishTake()
    act(window.api.audio.playback.transport({ action: 'stop' }))
  }
  const canRecord = engineReady && !recording && selected !== null && midiTrackIds.includes(selected)
  const record = async (): Promise<void> => {
    if (!canRecord || selected === null) return
    setError(null)
    const armed = await midiCapture({ action: 'arm', trackIds: [selected] })
    if (!armed.ok) return setError(armed.error ?? 'Could not arm the track.')
    if (!playing) {
      const p = (await window.api.audio.playback.transport({ action: 'play' })) as Reply | undefined
      if (p && p.ok === false) return setError(p.error ?? 'The audio engine did not answer.')
      // Main learns that the transport runs from the engine's first transport report, not from the play reply.
      for (let waited = 0; !playingRef.current && waited < 3000; waited += 50) await new Promise((r) => setTimeout(r, 50))
      if (!playingRef.current) return setError('Playback did not start, so recording was not started.')
    }
    const started = await midiCapture({ action: 'start' })
    if (!started.ok) {
      await midiCapture({ action: 'disarm', trackIds: [selected] })
      return setError(started.error ?? 'Recording could not start.')
    }
    setRecording(true)
  }
  /** Ends the take, stops the transport, then places the take as ONE project edit. A refused placement keeps the take on disk. */
  const finishTake = async (): Promise<void> => {
    if (finishing.current) return
    finishing.current = true
    try { await finishTakeOnce() } finally { finishing.current = false }
  }
  const finishTakeOnce = async (): Promise<void> => {
    const track = selected
    const stopped = await midiCapture({ action: 'stop' })
    setRecording(false)
    await window.api.audio.playback.transport({ action: 'stop' })
    if (track) await midiCapture({ action: 'disarm', trackIds: [track] })
    if (!stopped.ok) return setError(stopped.error ?? 'Recording stopped with a problem; the take was kept for recovery.')
    const placed = await midiCapture({ action: 'place', ...foldArg() })
    if (!placed.ok || !placed.placement) return setError(placed.error ?? 'The MIDI take was kept but not placed.')
    const refused = musicCommand(placed.placement.command)
    if (refused) setError(`The MIDI take was kept but not placed: ${refused}`)
  }
  // Finished takes left by a crash/restart: offered on open (and via Media › Recover MIDI takes… / Ctrl K), placed only when asked. Nothing is deleted.
  const [recoverable, setRecoverable] = useState<string[]>([])
  const scanUnplaced = (opts?: { reportEmpty?: boolean }): void => {
    void midiCapture({ action: 'unplaced' }).then((r) => {
      const list = (r as { unplaced?: { id: string; complete: boolean; locked: boolean }[] }).unplaced
      if (!r.ok || !Array.isArray(list)) {
        if (opts?.reportEmpty) setError(r.error ?? 'Finished MIDI recordings could not be listed.')
        return
      }
      const ids = list.filter((t) => t.complete && !t.locked).map((t) => t.id)
      setRecoverable(ids)
      if (opts?.reportEmpty && ids.length === 0) {
        const locked = list.some((t) => t.locked)
        setError(locked ? 'Saved MIDI recordings are locked. Unlock the profile, then try again.' : 'No unfinished MIDI recordings to place.')
      } else if (ids.length > 0) setError(null)
    }).catch(() => {
      if (opts?.reportEmpty) setError('Finished MIDI recordings could not be listed.')
    })
  }
  useEffect(() => {
    if (midiTrackIds.length === 0) return
    let live = true
    const scan = (): void => { if (live) scanUnplaced() }
    scan()
    window.addEventListener('mm:midi-project-changed', scan)
    return () => { live = false; window.removeEventListener('mm:midi-project-changed', scan) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [midiTrackIds.length > 0])
  const placeRecovered = async (): Promise<void> => {
    const [id, ...rest] = recoverable
    if (!id) return
    const placed = await midiCapture({ action: 'placeRecovered', id, ...foldArg() })
    setRecoverable(rest)
    if (!placed.ok || !placed.placement) return setError(placed.error ?? 'The MIDI recording was kept but not placed.')
    const refused = musicCommand(placed.placement.command)
    if (refused) setError(`The MIDI recording was kept but not placed: ${refused}`)
  }
  // A take that the engine ended (stopped playback, lock, device loss) leaves the bar in sync.
  useEffect(() => {
    if (recording && !playing && st !== null) void finishTake()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing])

  const commitLoop = (next: LoopRange): void => void commitMusicLoop(next).then(setError)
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
  const validPunch = (p: MusicRange | undefined): p is MusicRange => !!p && p.end > p.start
  const setPunchIn = (): void => {
    const end = punch && punch.end > position ? punch.end : position + Math.max(1, Math.round(rate))
    const why = musicCommand({ op: 'setPunch', range: { start: position, end, enabled: punch?.enabled === true && end > position } })
    if (why) setError(why)
  }
  const setPunchOut = (): void => {
    if (!punch || position <= punch.start) return setError('The punch-out must be after the punch-in.')
    const why = musicCommand({ op: 'setPunch', range: { start: punch.start, end: position, enabled: punch.enabled } })
    if (why) setError(why)
  }
  const togglePunch = (): void => {
    if (!validPunch(punch)) return setError('Set punch-in and punch-out first.')
    const why = musicCommand({ op: 'setPunch', range: { start: punch.start, end: punch.end, enabled: !punch.enabled } })
    if (why) setError(why)
  }
  // Registry bindings (F15): the buttons run the commands; the latest closures are bound while the bar is mounted.
  const cmdRef = useRef({ toStart: () => locate(0), record: () => void record(), loopIn: setLoopIn, loopOut: setLoopOut, punchIn: setPunchIn, punchOut: setPunchOut, punchToggle: togglePunch, recoverMidi: () => scanUnplaced({ reportEmpty: true }) })
  cmdRef.current = { toStart: () => locate(0), record: () => void record(), loopIn: setLoopIn, loopOut: setLoopOut, punchIn: setPunchIn, punchOut: setPunchOut, punchToggle: togglePunch, recoverMidi: () => scanUnplaced({ reportEmpty: true }) }
  useEffect(() => registerCommands({
    'music.toStart': { run: () => { if (engineReadyRef.current) cmdRef.current.toStart() } },
    // music.record is App-bound (REACH-16); this bar listens for MUSIC_RECORD_EVENT instead of overwriting that binding.
    'music.recoverMidi': { run: () => cmdRef.current.recoverMidi() },
    'music.loopIn': { run: () => { if (engineReadyRef.current) cmdRef.current.loopIn() } },
    'music.loopOut': { run: () => { if (engineReadyRef.current) cmdRef.current.loopOut() } },
    'music.punchIn': { run: () => cmdRef.current.punchIn() },
    'music.punchOut': { run: () => cmdRef.current.punchOut() },
    'music.punchToggle': { run: () => cmdRef.current.punchToggle() }
  }), [])
  useEffect(() => {
    const onRecord = (): void => { void cmdRef.current.record() }
    window.addEventListener(MUSIC_RECORD_EVENT, onRecord)
    return () => window.removeEventListener(MUSIC_RECORD_EVENT, onRecord)
  }, [])
  const engineReadyRef = useRef(engineReady)
  engineReadyRef.current = engineReady
  // Enabled state and reason come from the registry; the engine facts are local to this bar. The pop-out has no App context.
  const appCtx = useCommandContext()
  const cmdCtx: CommandContext = { ...(appCtx ?? POPOUT_CONTEXT), audioEngineReady: engineReady, musicRecordable: canRecord }
  const cmdState = (id: string): { disabled: boolean; why?: string } => {
    const def = commandById(id)
    const st = def ? commandState(def, cmdCtx) : undefined
    return { disabled: !st || !st.enabled, why: st?.why }
  }
  const toStartCmd = cmdState('music.toStart')
  const recordCmd = cmdState('music.record')
  const captureCmd = cmdState('music.captureMidi')
  const loopInCmd = cmdState('music.loopIn')
  const loopOutCmd = cmdState('music.loopOut')
  const punchInCmd = cmdState('music.punchIn')
  const punchOutCmd = cmdState('music.punchOut')
  const punchToggleCmd = cmdState('music.punchToggle')
  // Registry shortcuts for tooltips (A11Y-music-transport-shortcuts); Punch toggle has none yet.
  const sc = (id: string): string | undefined => commandById(id)?.shortcut
  const playStopSc = sc('music.playStop')
  const loopSc = sc('music.loopToggle')
  const toStartSc = sc('music.toStart')
  const recordSc = sc('music.record')
  // The bar's ruler always shows the first WINDOW_SECONDS; click jumps, dragging the head (or the ruler) scrubs, arrows nudge.
  const rulerRef = useRef<HTMLDivElement>(null)
  const scrub = usePlayheadScrub({
    trackRef: rulerRef,
    pps: (rulerRef.current?.clientWidth || 600) / WINDOW_SECONDS,
    duration: WINDOW_SECONDS,
    bpm: 120,
    stepSeconds: 0.5,
    onSeek: (t) => locate(Math.round(t * rate)),
    getTime: () => position / rate
  })

  const windowSamples = WINDOW_SECONDS * rate
  const ratio = Math.min(1, position / windowSamples)
  const showLoop = loop.start !== null && loop.end !== null && loop.end > loop.start
  const loopLeft = showLoop ? Math.min(1, loop.start! / windowSamples) : 0
  const loopRight = showLoop ? Math.min(1, loop.end! / windowSamples) : 0
  const showPunch = validPunch(punch)
  const punchLeft = showPunch ? Math.min(1, punch.start / windowSamples) : 0
  const punchRight = showPunch ? Math.min(1, punch.end / windowSamples) : 0
  const punchOn = showPunch && punch.enabled

  return (
    <div className="music-transport" data-testid="transport" data-playing={playing ? 'true' : 'false'} data-position={position}>
      <div className="transport-buttons">
        <span className="transport-keys">
          <IconButton label="Back to the start" shortcut={toStartSc} data-testid="transport-start" disabled={toStartCmd.disabled} onClick={() => void runCommand('music.toStart')}>⏮</IconButton>
          <IconButton label="Stop" shortcut={playStopSc} data-testid="transport-stop" disabled={!engineReady || !(playing || recording)} onClick={stop}>■</IconButton>
          <IconButton label="Play" shortcut={playStopSc} className="transport-play" data-testid="transport-play" selected={playing} disabled={!engineReady || playing} onClick={play}>▶</IconButton>
          <IconButton label={recordCmd.disabled ? (recordCmd.why ?? 'Select one MIDI or instrument track to record') : 'Record MIDI on the selected track'} shortcut={recordSc} className="transport-rec" data-testid="transport-record-midi"
            selected={recording} tone="danger" disabled={recordCmd.disabled} onClick={() => void runCommand('music.record')}>●</IconButton>
          <RetrospectiveMidiCapture engineReady={engineReady} playhead={position} disabledWhy={captureCmd.disabled ? captureCmd.why : undefined} onResult={setError} />
          <IconButton label={loop.enabled ? 'Loop on (click to turn off)' : 'Loop off (click to turn on)'} shortcut={loopSc} className="transport-loop-btn" data-testid="loop-toggle" selected={loop.enabled} disabled={!engineReady} onClick={toggleLoop}>⟲</IconButton>
          <IconButton label={punchOn ? 'Punch on (click to turn off)' : 'Punch off (click to turn on)'} className="transport-punch-btn" data-testid="punch-toggle" selected={punchOn} disabled={punchToggleCmd.disabled} onClick={() => void runCommand('music.punchToggle')}>⌖</IconButton>
          <span className="transport-loop-controls" data-testid="transport-loop-punch-set">
            <Button data-testid="loop-in" disabled={loopInCmd.disabled} onClick={() => void runCommand('music.loopIn')} title={loopInCmd.why ?? 'Set the loop start at the playhead'}>Loop in</Button>
            <Button data-testid="loop-out" disabled={loopOutCmd.disabled} onClick={() => void runCommand('music.loopOut')} title={loopOutCmd.why ?? 'Set the loop end at the playhead'}>Loop out</Button>
            <Button data-testid="punch-in" disabled={punchInCmd.disabled} onClick={() => void runCommand('music.punchIn')} title={punchInCmd.why ?? 'Set punch-in at the playhead'}>Punch in</Button>
            <Button data-testid="punch-out" disabled={punchOutCmd.disabled} onClick={() => void runCommand('music.punchOut')} title={punchOutCmd.why ?? 'Set punch-out at the playhead'}>Punch out</Button>
          </span>
          <IconButton label="On-screen keyboard (pop-up)" data-testid="transport-keyboard" onClick={() => window.dispatchEvent(new Event('mm-toggle-keyboard-popup'))}>🎹</IconButton>
        </span>
        {/* One LCD panel (MainV3): BARS | BEATS, TIME, START/END/LENGTH and tempo. Bar positions only with a tempo map, never invented. */}
        <span className="transport-lcd" data-testid="transport-lcd">
          {tempoMap && (() => {
            const c = counterBars(position / rate * tempoMap.sr, tempoMap)
            return (
              <span className="transport-counter" data-testid="transport-counter" aria-hidden="true">
                <span className="counter-label">BARS · BEATS</span>
                <span className="counter-value">{c.bar} | {c.beat} | {c.tick}</span>
              </span>
            )
          })()}
          <span className="transport-time" data-testid="transport-time">
            <span className="counter-label">TIME</span>
            <span className="counter-value">{formatPosition(position, rate)}</span>
          </span>
          <TransportRange loop={showLoop ? { start: loop.start!, end: loop.end! } : null} rate={rate} tempoMap={tempoMap} />
          {bpm !== undefined && (
            <span className="transport-tempo" data-testid="transport-tempo">
              <span className="counter-value">{bpm.toFixed(2)}</span>
              <span className="counter-label">{tempoCaption(tempoMap, position / rate)}</span>
            </span>
          )}
        </span>
        <Popover label="Fold and other transport options" trigger="More ▾">
          <div className="transport-more" data-testid="transport-more">
            <span className="transport-fold" data-testid="midi-fold">
              <Switch
                label="Fold to scale"
                checked={fold.on}
                testId="midi-fold-on"
                title="When a recorded take is placed, move out-of-key notes to the nearest note in the chosen scale. The recording itself is kept unchanged. Drum tracks are never folded."
                onChange={(on) => setFold({ ...fold, on })}
              />
              {fold.on && (
                <>
                  <Select
                    label="Fold key"
                    testId="midi-fold-key"
                    value={String(fold.key)}
                    options={PITCH_CLASS_NAMES.map((n, i) => ({ value: String(i), label: n }))}
                    onChange={(v) => setFold({ ...fold, key: Number(v) })}
                  />
                  <Select
                    label="Fold scale"
                    testId="midi-fold-scale"
                    value={fold.scale}
                    options={(Object.keys(SCALES) as ScaleName[]).map((sc) => ({ value: sc, label: sc }))}
                    onChange={(v) => setFold({ ...fold, scale: v as ScaleName })}
                  />
                </>
              )}
            </span>
          </div>
        </Popover>
      </div>
      {/* One compact row under the transport (MainV3): output meter at the left, a slim playhead scrub track filling the rest. */}
      <div className="transport-meterline" data-testid="transport-meterline">
      {engineReady && <TransportMeter />}
      <div className="transport-ruler" data-testid="transport-ruler" role="slider" aria-label="Playhead position" title="Playhead position: drag or use the arrow keys to move it" aria-valuenow={Math.round(position)} ref={rulerRef} tabIndex={0} onPointerDown={scrub.onRulerPointerDown} onKeyDown={scrub.onKeyDown}>
        {showLoop && <div className="transport-loop" data-testid="transport-loop" style={{ left: `${loopLeft * 100}%`, width: `${(loopRight - loopLeft) * 100}%` }} />}
        {showPunch && <div className={`transport-punch${punchOn ? '' : ' off'}`} data-testid="transport-punch" style={{ left: `${punchLeft * 100}%`, width: `${(punchRight - punchLeft) * 100}%` }} />}
        <Playhead testId="transport-playhead" left={`${ratio * 100}%`} dragging={scrub.dragging} bubble={scrub.bubble} snapTag={scrub.snapTag} onScrubStart={scrub.onScrubStart} />
      </div>
      </div>
      {recoverable.length > 0 && (
        <div className="transport-notice" role="status" data-testid="midi-recovery">
          <span>{recoveryText(recoverable.length)}</span>
          <Button data-testid="midi-recovery-place" onClick={() => void placeRecovered()}>Place it</Button>
          <Button data-testid="midi-recovery-dismiss" onClick={() => setRecoverable([])}>Not now</Button>
        </div>
      )}
      {error && (
        <div className="transport-error" role="alert" data-testid="transport-error">
          {error}
        </div>
      )}
    </div>
  )
}
