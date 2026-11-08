import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isBlackPitch, noteName } from '../../../../shared/music/pianoKeys'
import {
  CHORD_KEYS, PAD_KEYS, chordIndexForKey, diatonicChords, padIndexForKey, padNames, padPitch, parseModePrefs, strumOffsets, KEYBOARD_MODES,
  type ChordVoicing, type KeyboardMode, type KeyMode, type ModePrefs, type Strum, type TrackKind
} from '../../../../shared/music/keyboardModes'
import { Button } from '../../ui'
import { PITCH_CLASS_NAMES } from '../../../../shared/music/scales'
import {
  SCALE_ASSISTS, SCALE_ASSIST_LABEL, assistPitch, bendFromPosition, chordName, inKey, keyScaleFor, modFromPosition,
  octaveFromRangeFraction, parseScaleAssist, rangeWindow, type ScaleAssist
} from '../../../../shared/music/keyboardExtras'
import type { ScreenNoteEvent } from '../../../../shared/screenNote'
import {
  HeldNotes, adjustPrefs, isTypingTarget, parsePrefs, pitchForKey, velocityAt, clampOctave, clampVelocity,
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

export function OnScreenKeyboard({ octaves = 3, sink = null, litPitches = [], trackKind = 'instrument', padSlotNames = [], controlSink = null, midiIn = false, recording = false }: { controlSink?: ((e: ScreenNoteEvent) => void) | null; midiIn?: boolean; recording?: boolean; octaves?: number; sink?: NoteSink | null; litPitches?: readonly number[]; trackKind?: TrackKind; padSlotNames?: readonly (string | undefined)[] }): React.JSX.Element {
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
        style={{ left: `calc(${x} * var(--osk-w) + ${black ? 'var(--osk-w) * 0.62' : '0px'})` }}
        onPointerDown={e => { e.preventDefault(); hit(e, p) }}
        onPointerEnter={e => { if (e.buttons) hit(e, p) }}
        onPointerUp={() => held.release('ptr')}
        onPointerCancel={() => held.release('ptr')}
        onPointerLeave={e => { if (!e.buttons) held.release('ptr') }}
      >
        {!black && p % 12 === 0 ? noteName(p) : ''}
      </button>
    )
  }
  return (
    <div className="osk" data-testid="on-screen-keyboard" style={{ ['--osk-n' as string]: whites.length }}>
      <div className="osk-bar">
        <div className="osk-seg" role="group" aria-label="Keyboard mode" data-testid="osk-modes">
          {KEYBOARD_MODES.map(m => (
            <Button key={m} selected={mode === m} data-testid={`osk-mode-${m}`}
              onClick={() => { held.releaseAll(); setMp({ ...mp, modes: { ...mp.modes, [trackKind]: m } }) }}>{MODE_LABEL[m]}</Button>
          ))}
        </div>
        <Button title="Octave down (Z)" aria-label="Octave down" onClick={() => setPrefs({ ...prefs, octave: clampOctave(prefs.octave - 1) })}>−</Button>
        <span className="osk-val" data-testid="osk-octave">Oct {prefs.octave}</span>
        <Button title="Octave up (X)" aria-label="Octave up" onClick={() => setPrefs({ ...prefs, octave: clampOctave(prefs.octave + 1) })}>+</Button>
        <label className="osk-val" title="Velocity (C / V)">Vel
          <input type="range" /* qa-ui-allow: compact toolbar slider */ min={1} max={127} value={prefs.velocity} onChange={e => setPrefs({ ...prefs, velocity: clampVelocity(Number(e.target.value)) })} />
        </label>
        <select /* qa-ui-allow: compact toolbar select */ aria-label="Velocity mode" value={prefs.velocityMode} onChange={e => setPrefs({ ...prefs, velocityMode: e.target.value as VelocityMode })}>
          <option value="fixed">Fixed</option>
          <option value="position">Click position</option>
          <option value="curve">Curve</option>
        </select>
        <Button selected={prefs.sustain} title="Hold notes (Tab)" onClick={() => { if (prefs.sustain) held.releaseAll(); setPrefs({ ...prefs, sustain: !prefs.sustain }) }}>Hold</Button>
        <Button selected={prefs.computerKeys} title="Play with the computer keys" onClick={() => setPrefs({ ...prefs, computerKeys: !prefs.computerKeys })}>Computer keys</Button>
        <Button selected={latch} title="Latch: click a key to keep it sounding, click again to release" data-testid="osk-latch"
          onClick={() => { if (latch) held.releasePrefix('latch:'); setLatch(!latch) }}>Latch</Button>
        <select /* qa-ui-allow: compact toolbar select */ aria-label="Scale display" data-testid="osk-assist" value={assist} onChange={e => setAssist(parseScaleAssist(e.target.value))}>
          {SCALE_ASSISTS.map(a => <option key={a} value={a}>{SCALE_ASSIST_LABEL[a]}</option>)}
        </select>
        {assist !== 'off' && mode !== 'chords' && (
          <>
            <select /* qa-ui-allow: compact toolbar select */ aria-label="Key" value={mp.keyRoot} onChange={e => setMp({ ...mp, keyRoot: Number(e.target.value) })}>
              {PITCH_CLASS_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
            </select>
            <select /* qa-ui-allow: compact toolbar select */ aria-label="Scale" value={mp.keyMode} onChange={e => setMp({ ...mp, keyMode: e.target.value as KeyMode })}>
              <option value="major">Major</option><option value="minor">Minor</option>
            </select>
          </>
        )}
        <span className="osk-held" data-testid="osk-held">{down.map(noteName).join(' ')}</span>
        <span className="osk-chordname" data-testid="osk-chordname">{chordName(down) ?? ''}</span>
        {midiIn && <span className="osk-badge" data-testid="osk-badge-midi">MIDI in</span>}
        {recording && <span className="osk-badge rec" data-testid="osk-badge-rec">REC</span>}
        <span className="osk-help-wrap">
          <Button aria-label="Keyboard help" aria-expanded={help} onClick={() => setHelp(v => !v)}>?</Button>
          {help && <div className="osk-help" role="dialog" aria-label="Keyboard shortcuts">{mode === 'pads' ? 'Q W E R / A S D F / Z X C V play the pads · click lower on a pad for a harder hit' : mode === 'chords' ? '1–7 play the chord buttons · Strum staggers the notes' : "A S D F G H J K L ; ' white keys · W E T Y U O P black keys · Z/X octave · C/V velocity · Tab hold"}</div>}
        </span>
      </div>
      {mode === 'chords' && (
        <div className="osk-chords" data-testid="osk-chords">
          <div className="osk-bar">
            <select /* qa-ui-allow: compact toolbar select */ aria-label="Key" value={mp.keyRoot} onChange={e => setMp({ ...mp, keyRoot: Number(e.target.value) })}>
              {PITCH_CLASS_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
            </select>
            <select /* qa-ui-allow: compact toolbar select */ aria-label="Scale" value={mp.keyMode} onChange={e => setMp({ ...mp, keyMode: e.target.value as KeyMode })}>
              <option value="major">Major</option><option value="minor">Minor</option>
            </select>
            <select /* qa-ui-allow: compact toolbar select */ aria-label="Voicing" value={mp.voicing} onChange={e => setMp({ ...mp, voicing: e.target.value as ChordVoicing })}>
              <option value="triad">Triad</option><option value="seventh">7th</option><option value="ninth">9th</option>
            </select>
            <select /* qa-ui-allow: compact toolbar select */ aria-label="Strum" value={mp.strum} onChange={e => setMp({ ...mp, strum: e.target.value as Strum })}>
              <option value="off">Strum off</option><option value="up">Strum up</option><option value="down">Strum down</option>
            </select>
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
        <div className="osk-play">
          <Wheel kind="bend" label="Pitch" onValue={v => controlSink?.({ kind: 'bend', value: bendFromPosition(v) })} springBack disabled={!controlSink} />
          <Wheel kind="mod" label="Mod" onValue={v => controlSink?.({ kind: 'cc', controller: 1, value: modFromPosition(v) })} disabled={!controlSink} />
          <div className="osk-keys" data-testid="osk-keys">
            {pitches.filter(p => !isBlackPitch(p)).map(key)}
            {pitches.filter(isBlackPitch).map(key)}
          </div>
        </div>
      )}
      {mode !== 'pads' && (
        <div className="osk-range" data-testid="osk-range" role="slider" aria-label="Visible octave range" aria-valuemin={0} aria-valuemax={8} aria-valuenow={prefs.octave}
          onPointerDown={e => { const r = e.currentTarget.getBoundingClientRect(); setPrefs({ ...prefs, octave: octaveFromRangeFraction(r.width ? (e.clientX - r.left) / r.width : 0.5) }) }}>
          <div className="osk-range-win" style={{ left: `${rangeWindow(first, pitches.length).left * 100}%`, width: `${rangeWindow(first, pitches.length).width * 100}%` }} />
        </div>
      )}
    </div>
  )
}
