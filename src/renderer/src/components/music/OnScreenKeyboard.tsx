import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isBlackPitch, noteName } from '../../../../shared/music/pianoKeys'
import {
  CHORD_KEYS, PAD_KEYS, chordIndexForKey, diatonicChords, padIndexForKey, padNames, padPitch, parseModePrefs, strumOffsets, KEYBOARD_MODES,
  type ChordVoicing, type KeyboardMode, type KeyMode, type ModePrefs, type Strum, type TrackKind
} from '../../../../shared/music/keyboardModes'
import { Button, SegmentedControl, Select, Slider, Switch } from '../../ui'
import { PITCH_CLASS_NAMES } from '../../../../shared/music/scales'
import {
  SCALE_ASSISTS, SCALE_ASSIST_LABEL, assistPitch, bendFromPosition, chordName, inKey, keyScaleFor, modFromPosition,
  octaveFromRangeFraction, parseScaleAssist, rangeWindow, type ScaleAssist
} from '../../../../shared/music/keyboardExtras'
import type { ScreenNoteEvent } from '../../../../shared/screenNote'
import {
  HeldNotes, KEY_OFFSETS, adjustPrefs, isTypingTarget, parsePrefs, pitchForKey, velocityAt, clampOctave, clampVelocity,
  type KeyboardPrefs, type NoteSink, type VelocityMode
} from '../../../../shared/music/onScreenKeyboard'

const PREFS_KEY = 'mm.onScreenKeyboard'
const loadPrefs = (): KeyboardPrefs => {
  try { return parsePrefs(JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? 'null')) } catch { return parsePrefs(null) }
}

/**
 * On-screen keyboard (mouse glissando + computer keys). `sink` is the note path; with no sink the keys only light up.
 * Note events are always paired (blur / unmount release everything).
 */
const ASSIST_KEY = 'mm.onScreenKeyboard.scaleAssist'
const MODE_KEY = 'mm.onScreenKeyboard.modes'
const loadModes = (): ModePrefs => {
  try { return parseModePrefs(JSON.parse(window.localStorage.getItem(MODE_KEY) ?? 'null')) } catch { return parseModePrefs(null) }
}
const padKeyLabel = (i: number): string => PAD_KEYS[i]!.toUpperCase()
const MODE_LABEL: Record<KeyboardMode, string> = { keys: 'Keys', pads: 'Pads', chords: 'Chords' }

/** Vertical wheel. bend: -1..1 around the middle and springs back on release; mod: 0..1 and stays where it was left. */
function Wheel({ kind, label, onValue, springBack = false, disabled = false }: { kind: 'bend' | 'mod'; label: string; onValue: (v: number) => void; springBack?: boolean; disabled?: boolean }): React.JSX.Element {
  const [pos, setPos] = useState(0)
  const last = useRef(pos)
  const onValueRef = useRef(onValue)
  onValueRef.current = onValue
  const set = (v: number): void => {
    const q = Math.round(v * 64) / 64 // coarse steps keep the event rate under the limiter
    if (q === last.current) return
    last.current = q
    setPos(q)
    onValueRef.current(q)
  }
  const fromY = (e: React.PointerEvent): number => {
    const r = e.currentTarget.getBoundingClientRect()
    const f = r.height ? 1 - (e.clientY - r.top) / r.height : 0.5
    const c = Math.max(0, Math.min(1, f))
    return kind === 'bend' ? c * 2 - 1 : c
  }
  const end = (): void => { if (springBack) set(0) }
  useEffect(() => () => { if (springBack && last.current !== 0) onValueRef.current(0) }, [springBack])
  useEffect(() => {
    if (!springBack) return
    const onBlur = (): void => set(0)
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
  }, [springBack])
  const frac = kind === 'bend' ? (pos + 1) / 2 : pos
  return (
    <div className="osk-wheel" data-testid={`osk-wheel-${kind}`} role="slider" aria-label={label} aria-disabled={disabled}
      aria-valuemin={kind === 'bend' ? -1 : 0} aria-valuemax={1} aria-valuenow={pos} title={`${label} wheel${springBack ? ' (springs back)' : ''}`}      onPointerDown={e => { if (disabled) return; e.currentTarget.setPointerCapture(e.pointerId); set(fromY(e)) }}
      onPointerMove={e => { if (!disabled && e.currentTarget.hasPointerCapture(e.pointerId)) set(fromY(e)) }}
      onPointerUp={end} onPointerCancel={end}>
      <div className="osk-wheel-knob" style={{ bottom: `calc(${frac * 100}% - ${frac * 12}px)` }} />
      <small>{label}</small>
    </div>
  )
}

/** Computer-key letter for each semitone offset above the keyboard's C (inverse of KEY_OFFSETS). */
const KEY_CHIP: Readonly<Record<number, string>> = Object.fromEntries(Object.entries(KEY_OFFSETS).map(([k, v]) => [v, k.toUpperCase()]))

export function OnScreenKeyboard({ octaves = 3, sink = null, litPitches = [], trackKind = 'instrument', padSlotNames = [], controlSink = null, midiIn = false, recording = false, trackName = null, midiDevice = null, onPopOut = undefined }: { onPopOut?: () => void; trackName?: string | null; midiDevice?: string | null; controlSink?: ((e: ScreenNoteEvent) => void) | null; midiIn?: boolean; recording?: boolean; octaves?: number; sink?: NoteSink | null; litPitches?: readonly number[]; trackKind?: TrackKind; padSlotNames?: readonly (string | undefined)[] }): React.JSX.Element {
  const [prefs, setPrefs] = useState<KeyboardPrefs>(loadPrefs)
  const [mp, setMp] = useState<ModePrefs>(loadModes)
  const mpRef = useRef(mp)
  mpRef.current = mp
  const mode = mp.modes[trackKind]
  const modeRef = useRef(mode)
  modeRef.current = mode
  const timers = useRef(new Map<string, number[]>())
  useEffect(() => { try { window.localStorage.setItem(MODE_KEY, JSON.stringify(mp)) } catch { /* view prefs only */ } }, [mp])
  const chords = useMemo(() => diatonicChords(mp.keyRoot, mp.keyMode, mp.voicing), [mp.keyRoot, mp.keyMode, mp.voicing])
  const chordsRef = useRef(chords)
  chordsRef.current = chords
  const names = useMemo(() => padNames(padSlotNames), [padSlotNames])
  const [down, setDown] = useState<number[]>([])
  const [help, setHelp] = useState(false)
  const [latch, setLatch] = useState(false)
  const [assist, setAssist] = useState<ScaleAssist>(() => { try { return parseScaleAssist(window.localStorage.getItem(ASSIST_KEY)) } catch { return 'off' } })
  useEffect(() => { try { window.localStorage.setItem(ASSIST_KEY, assist) } catch { /* view prefs only */ } }, [assist])
  const keyScale = useMemo(() => keyScaleFor(mp.keyRoot, mp.keyMode), [mp.keyRoot, mp.keyMode])
  const snapRef = useRef({ assist, keyScale })
  snapRef.current = { assist, keyScale }
  const latchRef = useRef(latch)
  latchRef.current = latch
  const keyPitch = (p: number): number => assistPitch(p, snapRef.current.assist, snapRef.current.keyScale)
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const held = useMemo(() => {
    const notes: HeldNotes = new HeldNotes(e => { sink?.(e); setDown(notes.pitches()) })
    return notes
  }, [sink])
  useEffect(() => { try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch { /* view prefs only */ } }, [prefs])

  const stopChord = useCallback((src: string): void => {
    for (const t of timers.current.get(src) ?? []) window.clearTimeout(t)
    timers.current.delete(src)
    held.releasePrefix(`chord:${src}:`)
  }, [held])
  const playChord = useCallback((src: string, index: number, velocity: number): void => {
    stopChord(src)
    const chord = chordsRef.current[index]
    if (!chord) return
    const offs = strumOffsets(chord.pitches.length, mpRef.current.strum)
    const pending: number[] = []
    chord.pitches.forEach((p, i) => {
      const id = `chord:${src}:${p}`
      if (offs[i] === 0) held.press(id, p, velocity)
      else pending.push(window.setTimeout(() => held.press(id, p, velocity), offs[i]))
    })
    if (pending.length) timers.current.set(src, pending)
  }, [held, stopChord])

  useEffect(() => {
    const onToggle = (): void => setPrefs(p => ({ ...p, computerKeys: !p.computerKeys }))
    window.addEventListener('mm-toggle-computer-keys', onToggle)
    return () => window.removeEventListener('mm-toggle-computer-keys', onToggle)
  }, [])

  useEffect(() => {
    const onDown = (e: KeyboardEvent): void => {
      const p = prefsRef.current
      if (!p.computerKeys || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target as HTMLElement | null)) return
      if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); setPrefs({ ...p, sustain: !p.sustain }); if (p.sustain) held.releaseAll(); return }
      if (modeRef.current === 'pads') {
        const pad = padIndexForKey(e.key)
        if (pad < 0) return
        e.preventDefault()
        if (!e.repeat) held.press(`kb:${e.key.toLowerCase()}`, padPitch(pad), p.velocity)
        return
      }
      if (modeRef.current === 'chords') {
        const ci = chordIndexForKey(e.key)
        if (ci < 0) return
        e.preventDefault()
        if (!e.repeat) playChord(`kb:${e.key}`, ci, p.velocity)
        return
      }
      const adj = e.repeat ? null : adjustPrefs(p, e.key)
      if (adj) { setPrefs(adj); return }
      const pitch = pitchForKey(e.key, p.octave)
      if (pitch === null || e.repeat) return
      e.preventDefault()
      held.press(`kb:${e.key.toLowerCase()}`, keyPitch(pitch), p.velocity)
    }
    const onUp = (e: KeyboardEvent): void => {
      if (prefsRef.current.sustain) return
      held.release(`kb:${e.key.toLowerCase()}`)
      stopChord(`kb:${e.key}`)
    }
    const onBlur = (): void => { for (const s of [...timers.current.keys()]) stopChord(s); held.releaseAll() }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
      for (const s of [...timers.current.keys()]) stopChord(s)
      held.releaseAll()
    }
  }, [held, playChord, stopChord])

  const first = (clampOctave(prefs.octave) - (octaves > 2 ? 1 : 0) + 1) * 12
  const pitches: number[] = []
  for (let p = first; p < first + octaves * 12 + 1 && p <= 127; p++) pitches.push(p)
  const first0 = (clampOctave(prefs.octave) + 1) * 12 // pitch of the computer key "A"
  const whites = pitches.filter(p => !isBlackPitch(p))
  const lit = new Set([...down, ...litPitches])
  const hit = (e: React.PointerEvent, raw: number): void => {
    const r = e.currentTarget.getBoundingClientRect()
    const vel = velocityAt(prefsRef.current.velocityMode, prefsRef.current.velocity, r.height ? (e.clientY - r.top) / r.height : 0.5)
    const p = keyPitch(raw)
    if (latchRef.current) {
      if (e.type === 'pointerenter') return
      if (held.pitches().includes(p)) held.release(`latch:${p}`)
      else held.press(`latch:${p}`, p, vel)
      return
    }
    held.release('ptr')
    held.press('ptr', p, vel)
  }
  const key = (p: number): React.JSX.Element => {
    const black = isBlackPitch(p)
    const x = whites.indexOf(black ? p - 1 : p)
    return (
      <button // qa-ui-allow: piano key (instrument surface)
        key={p}
        type="button"
        tabIndex={-1}
        className={`osk-key ${black ? 'black' : 'white'}${lit.has(p) ? ' lit' : ''}${assist === 'dim' && !inKey(p, keyScale) ? ' dim' : ''}`}
        data-pitch={p}
        data-testid={`osk-key-${p}`}
        title={noteName(p)}
        aria-label={noteName(p)}
        style={{ left: `calc(${x} * var(--osk-w) + ${black ? 'var(--osk-w) * 0.62' : '0px'})`, ['--vel' as string]: prefs.velocity / 127 }}
        onPointerDown={e => { e.preventDefault(); hit(e, p) }}
        onPointerEnter={e => { if (e.buttons) hit(e, p) }}
        onPointerUp={() => held.release('ptr')}
        onPointerCancel={() => held.release('ptr')}
        onPointerLeave={e => { if (!e.buttons) held.release('ptr') }}
      >
        {!black && <span className="osk-keyname">{noteName(p)}</span>}
        {prefs.computerKeys && KEY_CHIP[p - first0] && p - first0 < 18 && p >= first0 && (
          <span className="osk-chip" aria-hidden="true">{KEY_CHIP[p - first0]}</span>
        )}
        {!black && p % 12 === keyScale.root && <span className="osk-root" aria-hidden="true" />}
      </button>
    )
  }
  return (
    <div className="osk" data-testid="on-screen-keyboard" style={{ ['--osk-n' as string]: whites.length }}>
      <div className="osk-head" data-testid="osk-head">
        <span className="osk-track" data-testid="osk-track"><i className={`osk-dot${recording ? ' rec' : ''}`} />{`Keys${trackName ? ` · ${trackName}` : ''}${recording ? ' · armed' : ''}`}</span>
        {recording && <span className="osk-badge rec" data-testid="osk-badge-rec">REC</span>}
        {midiIn && <span className="osk-badge" data-testid="osk-badge-midi"><i className="osk-dot ok" />{midiDevice ? `MIDI in · ${midiDevice}` : 'MIDI in'}</span>}
        <span className="osk-help-wrap">
          {onPopOut && <Button data-testid="osk-popout" title="Open the keyboard in a floating window" onClick={onPopOut}>Pop out</Button>}
          <Button aria-label="Keyboard help" aria-expanded={help} onClick={() => setHelp(v => !v)}>?</Button>
          {help && <div className="osk-help" role="dialog" aria-label="Keyboard shortcuts">{mode === 'pads' ? 'Q W E R / A S D F / Z X C V play the pads · click lower on a pad for a harder hit' : mode === 'chords' ? '1–7 play the chord buttons · Strum staggers the notes' : "A S D F G H J K L ; ' white keys · W E T Y U O P black keys · Z/X octave · C/V velocity · Tab hold"}</div>}
        </span>
      </div>
      <div className="osk-bar">
        <div data-testid="osk-modes">
          <SegmentedControl<KeyboardMode>
            label="Mode"
            showLabel
            className="osk-modes"
            value={mode}
            onChange={(m) => { held.releaseAll(); setMp({ ...mp, modes: { ...mp.modes, [trackKind]: m } }) }}
            items={KEYBOARD_MODES.map((m) => ({ id: m, label: MODE_LABEL[m], testId: `osk-mode-${m}` }))}
          />
        </div>
        <Button title="Octave down (Z)" aria-label="Octave down" onClick={() => setPrefs({ ...prefs, octave: clampOctave(prefs.octave - 1) })}>−</Button>
        <span className="osk-val" data-testid="osk-octave">Oct {prefs.octave}</span>
        <Button title="Octave up (X)" aria-label="Octave up" onClick={() => setPrefs({ ...prefs, octave: clampOctave(prefs.octave + 1) })}>+</Button>
        <Slider label="Vel" className="osk-vel" value={prefs.velocity} min={1} max={127} reset={100} onChange={v => setPrefs({ ...prefs, velocity: clampVelocity(v) })} />
        <SegmentedControl<VelocityMode> label="Velocity" showLabel value={prefs.velocityMode} onChange={v => setPrefs({ ...prefs, velocityMode: v })}
          items={[{ id: 'fixed', label: 'Fixed' }, { id: 'position', label: 'Click position' }, { id: 'curve', label: 'Curve' }]} />

        <div className="osk-toggles" role="group" aria-label="Play options">
          <Switch label="Hold" title="Hold notes (Tab)" checked={prefs.sustain} testId="osk-hold"
            onChange={(on) => { if (!on) held.releaseAll(); setPrefs({ ...prefs, sustain: on }) }} />
          <Switch label="Computer keys" title="Play with the computer keys" checked={prefs.computerKeys} testId="osk-computer-keys"
            onChange={(on) => setPrefs({ ...prefs, computerKeys: on })} />
          <Switch label="Latch" title="Latch: click a key to keep it sounding, click again to release" checked={latch} testId="osk-latch"
            onChange={(on) => { if (!on) held.releasePrefix('latch:'); setLatch(on) }} />
        </div>
        <SegmentedControl<string> label="Scale display" showLabel className="osk-assist" value={assist} onChange={v => setAssist(parseScaleAssist(v))}
          items={SCALE_ASSISTS.map(a => ({ id: a, label: SCALE_ASSIST_LABEL[a], testId: `osk-assist-${a}` }))} />
        {assist !== 'off' && mode !== 'chords' && (
          <>
            <Select<string> label="Key" value={String(mp.keyRoot)} onChange={v => setMp({ ...mp, keyRoot: Number(v) })}
              options={PITCH_CLASS_NAMES.map((n, i) => ({ value: String(i), label: n }))} />
            <SegmentedControl<KeyMode> label="Scale" showLabel value={mp.keyMode} onChange={v => setMp({ ...mp, keyMode: v })}
              items={[{ id: 'major', label: 'Major' }, { id: 'minor', label: 'Minor' }]} />
          </>
        )}
      </div>
      {mode === 'chords' && (
        <div className="osk-chords" data-testid="osk-chords">
          <div className="osk-bar">
            <Select<string> label="Key" value={String(mp.keyRoot)} onChange={v => setMp({ ...mp, keyRoot: Number(v) })}
              options={PITCH_CLASS_NAMES.map((n, i) => ({ value: String(i), label: n }))} />
            <SegmentedControl<KeyMode> label="Scale" showLabel value={mp.keyMode} onChange={v => setMp({ ...mp, keyMode: v })}
              items={[{ id: 'major', label: 'Major' }, { id: 'minor', label: 'Minor' }]} />
            <SegmentedControl<ChordVoicing> label="Voicing" showLabel value={mp.voicing} onChange={v => setMp({ ...mp, voicing: v })}
              items={[{ id: 'triad', label: 'Triad' }, { id: 'seventh', label: '7th' }, { id: 'ninth', label: '9th' }]} />
            <SegmentedControl<Strum> label="Strum" showLabel value={mp.strum} onChange={v => setMp({ ...mp, strum: v })}
              items={[{ id: 'off', label: 'Strum off' }, { id: 'up', label: 'Strum up' }, { id: 'down', label: 'Strum down' }]} />
          </div>
          <div className="osk-chord-row">
            {chords.map((c, i) => (
              <button /* qa-ui-allow: chord button (instrument surface) */ key={c.degree} type="button" tabIndex={-1} className="osk-chord" data-testid={`osk-chord-${i + 1}`}
                title={`${c.label} (${CHORD_KEYS[i]})`} aria-label={c.label}
                onPointerDown={e => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); playChord('ptr', i, velocityAt(prefsRef.current.velocityMode, prefsRef.current.velocity, r.height ? (e.clientY - r.top) / r.height : 0.5)) }}
                onPointerUp={() => stopChord('ptr')} onPointerCancel={() => stopChord('ptr')} onPointerLeave={() => stopChord('ptr')}>
                <span>{c.label}</span><small>{CHORD_KEYS[i]}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {mode === 'pads' && (
        <div className="osk-pads" data-testid="osk-pads">
          {names.map((name, i) => {
            const pitch = padPitch(i)
            return (
              <button /* qa-ui-allow: pad (instrument surface) */ key={name + i} type="button" tabIndex={-1} className={`osk-pad${lit.has(pitch) ? ' lit' : ''}`} data-testid={`osk-pad-${i}`}
                title={`${name} (${padKeyLabel(i)})`} aria-label={name}
                onPointerDown={e => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); held.release(`pad:${i}`); held.press(`pad:${i}`, pitch, velocityAt('position', prefsRef.current.velocity, r.height ? (e.clientY - r.top) / r.height : 0.5)) }}
                onPointerUp={() => held.release(`pad:${i}`)} onPointerCancel={() => held.release(`pad:${i}`)} onPointerLeave={() => held.release(`pad:${i}`)}>
                <span>{name}</span><small>{padKeyLabel(i)}</small>
              </button>
            )
          })}
        </div>
      )}
      {mode !== 'pads' && (
        <div className="osk-rangerow">
          <div className="osk-range" data-testid="osk-range" role="slider" aria-label="Visible octave range" aria-valuemin={0} aria-valuemax={8} aria-valuenow={prefs.octave}
            onPointerDown={e => { const r = e.currentTarget.getBoundingClientRect(); setPrefs({ ...prefs, octave: octaveFromRangeFraction(r.width ? (e.clientX - r.left) / r.width : 0.5) }) }}>
            <div className="osk-range-win" style={{ left: `${rangeWindow(first, pitches.length).left * 100}%`, width: `${rangeWindow(first, pitches.length).width * 100}%` }} />
          </div>
          <span className="osk-readout" data-testid="osk-readout">
            <span className="osk-held" data-testid="osk-held">{down.map(noteName).join(' · ')}</span>
            <span className="osk-chordname" data-testid="osk-chordname">{chordName(down) ? `— ${chordName(down)}` : ''}</span>
          </span>
        </div>
      )}
      {mode !== 'pads' && (
        <div className="osk-play">
          <Wheel kind="bend" label="Pitch" onValue={v => controlSink?.({ kind: 'bend', value: bendFromPosition(v) })} springBack disabled={!controlSink} />
          <Wheel kind="mod" label="Mod" onValue={v => controlSink?.({ kind: 'cc', controller: 1, value: modFromPosition(v) })} disabled={!controlSink} />
          <div className="osk-keys" data-testid="osk-keys">
            {pitches.filter(p => !isBlackPitch(p)).map(key)}
            {pitches.filter(isBlackPitch).map(key)}
          </div>
        </div>
      )}
    </div>
  )
}
