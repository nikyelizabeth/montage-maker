import { useEffect, useMemo, useRef, useState } from 'react'
import { isBlackPitch, noteName } from '../../../../shared/music/pianoKeys'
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
export function OnScreenKeyboard({ octaves = 3, sink = null, litPitches = [] }: { octaves?: number; sink?: NoteSink | null; litPitches?: readonly number[] }): React.JSX.Element {
  const [prefs, setPrefs] = useState<KeyboardPrefs>(loadPrefs)
  const [down, setDown] = useState<number[]>([])
  const [help, setHelp] = useState(false)
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const held = useMemo(() => {
    const notes: HeldNotes = new HeldNotes(e => { sink?.(e); setDown(notes.pitches()) })
    return notes
  }, [sink])
  useEffect(() => { try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch { /* view prefs only */ } }, [prefs])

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
      const adj = e.repeat ? null : adjustPrefs(p, e.key)
      if (adj) { setPrefs(adj); return }
      const pitch = pitchForKey(e.key, p.octave)
      if (pitch === null || e.repeat) return
      e.preventDefault()
      held.press(`kb:${e.key.toLowerCase()}`, pitch, p.velocity)
    }
    const onUp = (e: KeyboardEvent): void => { if (!prefsRef.current.sustain) held.release(`kb:${e.key.toLowerCase()}`) }
    const onBlur = (): void => held.releaseAll()
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', onBlur)
      held.releaseAll()
    }
  }, [held])

  const first = (clampOctave(prefs.octave) - (octaves > 2 ? 1 : 0) + 1) * 12
  const pitches: number[] = []
  for (let p = first; p < first + octaves * 12 + 1 && p <= 127; p++) pitches.push(p)
  const whites = pitches.filter(p => !isBlackPitch(p))
  const lit = new Set([...down, ...litPitches])
  const hit = (e: React.PointerEvent, p: number): void => {
    const r = e.currentTarget.getBoundingClientRect()
    held.release('ptr')
    held.press('ptr', p, velocityAt(prefsRef.current.velocityMode, prefsRef.current.velocity, r.height ? (e.clientY - r.top) / r.height : 0.5))
  }
  const key = (p: number): React.JSX.Element => {
    const black = isBlackPitch(p)
    const x = whites.indexOf(black ? p - 1 : p)
    return (
      <button
        key={p}
        type="button"
        tabIndex={-1}
        className={`osk-key ${black ? 'black' : 'white'}${lit.has(p) ? ' lit' : ''}`}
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
        <button type="button" className="osk-btn" title="Octave down (Z)" aria-label="Octave down" onClick={() => setPrefs({ ...prefs, octave: clampOctave(prefs.octave - 1) })}>−</button>
        <span className="osk-val" data-testid="osk-octave">Oct {prefs.octave}</span>
        <button type="button" className="osk-btn" title="Octave up (X)" aria-label="Octave up" onClick={() => setPrefs({ ...prefs, octave: clampOctave(prefs.octave + 1) })}>+</button>
        <label className="osk-val" title="Velocity (C / V)">Vel
          <input type="range" min={1} max={127} value={prefs.velocity} onChange={e => setPrefs({ ...prefs, velocity: clampVelocity(Number(e.target.value)) })} />
        </label>
        <select aria-label="Velocity mode" value={prefs.velocityMode} onChange={e => setPrefs({ ...prefs, velocityMode: e.target.value as VelocityMode })}>
          <option value="fixed">Fixed</option>
          <option value="position">Click position</option>
          <option value="curve">Curve</option>
        </select>
        <button type="button" className="osk-btn" aria-pressed={prefs.sustain} title="Hold notes (Tab)" onClick={() => { if (prefs.sustain) held.releaseAll(); setPrefs({ ...prefs, sustain: !prefs.sustain }) }}>Hold</button>
        <button type="button" className="osk-btn" aria-pressed={prefs.computerKeys} title="Play with the computer keys" onClick={() => setPrefs({ ...prefs, computerKeys: !prefs.computerKeys })}>Computer keys</button>
        <span className="osk-held" data-testid="osk-held">{down.map(noteName).join(' ')}</span>
        <span className="osk-help-wrap">
          <button type="button" className="osk-btn" aria-label="Keyboard help" aria-expanded={help} onClick={() => setHelp(v => !v)}>?</button>
          {help && <div className="osk-help" role="dialog" aria-label="Keyboard shortcuts">A S D F G H J K L ; ' white keys · W E T Y U O P black keys · Z/X octave · C/V velocity · Tab hold</div>}
        </span>
      </div>
      <div className="osk-keys" data-testid="osk-keys">
        {pitches.filter(p => !isBlackPitch(p)).map(key)}
        {pitches.filter(isBlackPitch).map(key)}
      </div>
    </div>
  )
}
