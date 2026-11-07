import { useEffect, useRef } from 'react'
import {
  dbLabel, dbToFader, faderToDb, meterFill, meterReading, meterZone, panLabel, sliderKey, toggleStrip,
  type MeterKind, type StripState, type StripToggle
} from '../../../../shared/musicUi'
import { Button } from '../../ui'
import { dragBegin, dragMove, nudgeFrac, type DragState, type PointerKind, type PointerSample } from '../../../../shared/mixerFeel'

/** Themed level meter (peak, RMS or LUFS). Values are dB; the reading is also text for assistive tech. */
export function LevelMeter(p: { kind: MeterKind; db: number; hold?: number; label: string; vertical?: boolean }): React.JSX.Element {
  const zone = meterZone(p.db)
  const fill = Math.round(meterFill(p.db) * 100)
  const hold = p.hold !== undefined ? Math.round(meterFill(p.hold) * 100) : null
  return (
    <div
      className={`mu-meter ${p.vertical ? 'v' : 'h'} z-${zone} k-${p.kind}`}
      role="meter"
      aria-label={`${p.label} ${p.kind}`}
      aria-valuemin={-60}
      aria-valuemax={0}
      aria-valuenow={p.db > -Infinity ? Math.max(-60, Math.min(0, p.db)) : -60}
      aria-valuetext={meterReading(p.kind, p.db)}
    >
      <div className="mu-meter-bar" style={p.vertical ? { height: `${fill}%` } : { width: `${fill}%` }} />
      {hold !== null && <div className="mu-meter-hold" style={p.vertical ? { bottom: `${hold}%` } : { left: `${hold}%` }} />}
    </div>
  )
}

const kindOf = (t: string): PointerKind => (t === 'touch' ? 'touch' : t === 'pen' ? 'pen' : 'mouse')

/**
 * Keyboard-accessible slider (fader/pan). Arrow keys step, Shift is 10x, Ctrl/Cmd a fine step, Home/End jump, double-click resets,
 * the wheel nudges (Ctrl/Cmd fine). Pointer drags (mouse, pen, touch, several pointers at once) run through the pure rules in
 * `shared/mixerFeel.ts`: a mouse click jumps to the pointer, touch and pen wait for a grab threshold, and Ctrl/Cmd drags fine.
 * `touch-action: none` keeps a touch on a fader from scrolling the mixer. `onEnd` ends a gesture (the wheel has no pointer-up).
 */
function Slider(p: { value: number; min: number; max: number; step: number; reset: number; label: string; text: string; vertical?: boolean; onChange: (v: number, alt: boolean) => void; onEnd?: () => void }): React.JSX.Element {
  const track = useRef<HTMLDivElement | null>(null)
  const drag = useRef<DragState | null>(null)
  const wheelIdle = useRef<ReturnType<typeof setTimeout> | null>(null)
  const frac = (p.value - p.min) / (p.max - p.min)
  useEffect(() => () => { if (wheelIdle.current) clearTimeout(wheelIdle.current) }, [])
  const sampleOf = (e: React.PointerEvent): PointerSample | null => {
    const r = track.current?.getBoundingClientRect()
    if (!r || !(p.vertical ? r.height : r.width)) return null
    const f = p.vertical ? 1 - (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width
    return {
      id: e.pointerId, kind: kindOf(e.pointerType), x: e.clientX, y: e.clientY, frac: Math.max(0, Math.min(1, f)),
      fine: e.ctrlKey || e.metaKey, vertical: p.vertical === true, lenPx: p.vertical ? r.height : r.width
    }
  }
  const apply = (f: number, alt: boolean): void => p.onChange(p.min + f * (p.max - p.min), alt)
  return (
    <div
      ref={track}
      className={`mu-slider ${p.vertical ? 'v' : 'h'}`}
      role="slider"
      tabIndex={0}
      aria-label={p.label}
      aria-orientation={p.vertical ? 'vertical' : 'horizontal'}
      aria-valuemin={p.min}
      aria-valuemax={p.max}
      aria-valuenow={p.value}
      aria-valuetext={p.text}
      title={`${p.label}: ${p.text} (double-click to reset; Ctrl/Cmd-drag or Ctrl/Cmd-wheel for fine)`}
      style={{ touchAction: 'none' }}
      onKeyDown={(e) => {
        const fine = e.ctrlKey || e.metaKey
        const v = sliderKey(e.key, e.shiftKey, p.value, p.min, p.max, fine ? p.step / 10 : p.step)
        if (v !== null) { e.preventDefault(); p.onChange(v, e.altKey) }
      }}
      onWheel={(e) => {
        const steps = e.deltaY < 0 ? 1 : e.deltaY > 0 ? -1 : 0
        if (steps === 0) return
        apply(nudgeFrac(frac, steps, e.ctrlKey || e.metaKey), e.altKey)
        if (wheelIdle.current) clearTimeout(wheelIdle.current)
        wheelIdle.current = setTimeout(() => { wheelIdle.current = null; p.onEnd?.() }, 350)
      }}
      onDoubleClick={() => p.onChange(p.reset, false)}
      onPointerDown={(e) => {
        const s = sampleOf(e)
        if (!s || drag.current) return
        e.currentTarget.setPointerCapture(e.pointerId)
        // a mouse click jumps to the pointer at once; touch and pen wait for the grab threshold (see dragMove)
        const jump = s.kind === 'mouse' && !s.fine
        drag.current = dragBegin(s, jump ? s.frac : frac)
        if (jump) apply(s.frac, e.altKey)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        const s = d ? sampleOf(e) : null
        if (!d || !s) return
        const r = dragMove(d, s)
        drag.current = r.state
        if (r.frac !== null) apply(r.frac, e.altKey)
      }}
      onPointerUp={(e) => { if (drag.current?.id === e.pointerId) drag.current = null }}
      onPointerCancel={(e) => { if (drag.current?.id === e.pointerId) drag.current = null }}
    >
      <div className="mu-slider-rail" />
      <div className="mu-slider-thumb" style={p.vertical ? { bottom: `${frac * 100}%` } : { left: `${frac * 100}%` }} />
    </div>
  )
}

/** `alt` is true when Alt was held (the mixer then applies the change to every selected strip). */
export const Fader = (p: { db: number; label: string; horizontal?: boolean; maxDb?: number; onChange: (db: number, alt: boolean) => void; onEnd?: () => void }): React.JSX.Element => (
  <Slider
    value={dbToFader(p.db, p.maxDb)} min={0} max={1} step={0.01} reset={dbToFader(0, p.maxDb)} vertical={!p.horizontal} label={`${p.label} volume`} text={`${dbLabel(p.db)} dB`}
    onChange={(v, alt) => p.onChange(faderToDb(v, p.maxDb), alt)} onEnd={p.onEnd}
  />
)

export const PanKnob = (p: { pan: number; label: string; onChange: (pan: number) => void; onEnd?: () => void }): React.JSX.Element => (
  <Slider value={p.pan} min={-1} max={1} step={0.02} reset={0} label={`${p.label} pan`} text={panLabel(p.pan)} onChange={(v) => p.onChange(v)} onEnd={p.onEnd} />
)

/** MX-1b2 input trim (before the inserts), -24..+24 dB. Same slider rules as the fader: double-click 0 dB, Ctrl/Cmd fine, wheel. */
export const TrimKnob = (p: { db: number; label: string; onChange: (db: number) => void; onEnd?: () => void }): React.JSX.Element => (
  <Slider
    value={p.db} min={-24} max={24} step={0.5} reset={0} label={`${p.label} input trim`} text={`${p.db > 0 ? '+' : ''}${p.db.toFixed(1)} dB`}
    onChange={(v) => p.onChange(Math.round(Math.max(-24, Math.min(24, v)) * 10) / 10)} onEnd={p.onEnd}
  />
)

const TOGGLE_TEXT:Record<StripToggle, { short: string; name: string }> = {
  mute: { short: 'M', name: 'Mute' },
  solo: { short: 'S', name: 'Solo' },
  arm: { short: 'R', name: 'Record arm' }
}

const TOGGLE_TONE: Record<StripToggle, 'warn' | 'ok' | 'danger'> = { mute: 'warn', solo: 'ok', arm: 'danger' }

/** Mute / solo / arm buttons: real toggle buttons, state in aria-pressed (not colour alone). */
export function StripButtons(p: { state: StripState; label: string; onChange: (s: StripState) => void; only?: StripToggle[] }): React.JSX.Element {
  return (
    <div className="mu-toggles" role="group" aria-label={`${p.label} controls`}>
      {(p.only ?? (['mute', 'solo', 'arm'] as StripToggle[])).map((k) => (
        <Button key={k} className={`mu-toggle t-${k}`} selected={p.state[k]} tone={TOGGLE_TONE[k]} title={`${TOGGLE_TEXT[k].name} ${p.label}`} aria-label={`${TOGGLE_TEXT[k].name} ${p.label}`} onClick={() => p.onChange(toggleStrip(p.state, k))}>
          {TOGGLE_TEXT[k].short}
        </Button>
      ))}
    </div>
  )
}

/** Insert / send slots: a labelled slot list. Empty slots are honest placeholders ("Empty"), not fake plugins. */
export function SlotList(p: { kind: 'Insert' | 'Send'; slots: (string | null)[]; label: string }): React.JSX.Element {
  return (
    <ul className="mu-slots" aria-label={`${p.label} ${p.kind.toLowerCase()}s`}>
      {p.slots.map((s, i) => (
        <li key={i}>
          <button type="button" className={`mu-slot${s ? ' used' : ''}`} disabled title={s ? `${p.kind} ${i + 1}: ${s}` : `${p.kind} ${i + 1}: empty (arrives with the audio engine)`}>
            {s ?? 'Empty'}
          </button>
        </li>
      ))}
    </ul>
  )
}

export interface StripData { name: string; db: number; pan: number; state: StripState; peakL: number; peakR: number; hold: number; inserts: (string | null)[]; sends: (string | null)[] }

/** Mixer channel strip: name, inserts, sends, pan, fader + stereo meter, mute/solo/arm. */
export function ChannelStrip(p: { strip: StripData; onChange: (s: StripData) => void }): React.JSX.Element {
  const s = p.strip
  return (
    <section className="mu-strip" aria-label={`Channel ${s.name}`}>
      <h4 className="mu-strip-name" title={s.name}>{s.name}</h4>
      <SlotList kind="Insert" slots={s.inserts} label={s.name} />
      <SlotList kind="Send" slots={s.sends} label={s.name} />
      <PanKnob pan={s.pan} label={s.name} onChange={(pan) => p.onChange({ ...s, pan })} />
      <div className="mu-fader-row">
        <Fader db={s.db} label={s.name} onChange={(db) => p.onChange({ ...s, db })} />
        <LevelMeter kind="peak" db={s.peakL} hold={s.hold} label={`${s.name} left`} vertical />
        <LevelMeter kind="peak" db={s.peakR} label={`${s.name} right`} vertical />
      </div>
      <output className="mu-readout" aria-live="off">{dbLabel(s.db)} dB</output>
      <StripButtons state={s.state} label={s.name} onChange={(state) => p.onChange({ ...s, state })} />
    </section>
  )
}

/** Arrangement track header: colour chip, name, mute/solo/arm, small volume. */
export function TrackHeader(p: { name: string; color: string; strip: StripData; selected?: boolean; onChange: (s: StripData) => void }): React.JSX.Element {
  const s = p.strip
  return (
    <div className={`mu-track${p.selected ? ' selected' : ''}`} role="group" aria-label={`Track ${p.name}`}>
      <span className="mu-chip" style={{ background: p.color }} aria-hidden="true" />
      <span className="mu-track-name" title={p.name}>{p.name}</span>
      <StripButtons state={s.state} label={p.name} onChange={(state) => p.onChange({ ...s, state })} />
      <Fader horizontal db={s.db} label={p.name} onChange={(db) => p.onChange({ ...s, db })} />
    </div>
  )
}
