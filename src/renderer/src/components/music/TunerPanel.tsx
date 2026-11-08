import { useEffect, useRef, useState } from 'react'
import type { PitchResult } from '../../../../shared/music/tuner'
import { Button } from '../../ui'
import { TUNER_TOGGLE_EVENT } from '../../store/musicShortcuts'

/**
 * Chromatic tuner (MU-7b cp4). Reads input channel 0 of the open audio device through the audio service's tuner tap (analysis only:
 * the input is never monitored through the output and never stored). Off until the user turns it on; stops when the panel closes.
 * Mounted only inside the Music Studio workspace (flag `musicStudio`).
 */
type Reading = { pitch: PitchResult | null; level: number }
type Reply = { ok?: boolean; error?: string; reading?: Reading }

const POLL_MS = 100
const IN_TUNE_CENTS = 5

export function tunerVerdict(pitch: PitchResult | null): 'none' | 'flat' | 'sharp' | 'in-tune' {
  if (!pitch) return 'none'
  if (Math.abs(pitch.cents) <= IN_TUNE_CENTS) return 'in-tune'
  return pitch.cents < 0 ? 'flat' : 'sharp'
}

export function TunerPanel(): React.JSX.Element | null {
  const [available, setAvailable] = useState(false)
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reading, setReading] = useState<Reading | null>(null)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    void window.api.audio.rec.available().then((r) => {
      if (mounted.current && (r as { available?: boolean }).available === true) setAvailable(true)
    })
    return () => { mounted.current = false; void window.api.audio.tuner.stop() }
  }, [])

  useEffect(() => {
    if (!on) return
    let alive = true
    let inFlight = false
    const timer = setInterval(() => {
      if (inFlight) return
      inFlight = true
      void window.api.audio.tuner.read().then((raw) => {
        if (!alive) return
        const r = raw as Reply
        if (r.ok && r.reading) { setReading(r.reading); setError('') } else if (r.error) setError(r.error)
      }).finally(() => { inFlight = false })
    }, POLL_MS)
    return () => { alive = false; clearInterval(timer) }
  }, [on])

  const toggleRef = useRef<() => void>(() => undefined)
  useEffect(() => {
    const onEvent = (): void => toggleRef.current()
    window.addEventListener(TUNER_TOGGLE_EVENT, onEvent)
    return () => window.removeEventListener(TUNER_TOGGLE_EVENT, onEvent)
  }, [])

  if (!available) return null

  const toggle = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    try {
      if (on) {
        await window.api.audio.tuner.stop()
        if (mounted.current) { setOn(false); setReading(null) }
      } else {
        const r = (await window.api.audio.tuner.start()) as Reply
        if (!mounted.current) return
        if (r.ok) { setOn(true); setError('') } else setError(r.error ?? 'The tuner could not start.')
      }
    } finally {
      if (mounted.current) setBusy(false)
    }
  }

  toggleRef.current = () => { void toggle() }
  const pitch = reading?.pitch ?? null
  const verdict = tunerVerdict(pitch)
  const needle = pitch ? Math.max(-50, Math.min(50, pitch.cents)) + 50 : 50
  return (
    <section className="mixer-tuner" data-testid="tuner" role="group" aria-label="Tuner">
      <h4 className="mx-name">Tuner</h4>
      <p className="muted small">Listens to input 1 only while it is on. The sound is not played back and not saved.</p>
      <Button data-testid="tuner-toggle" selected={on} disabled={busy} aria-pressed={on} onClick={() => void toggle()}>
        {on ? 'Turn tuner off' : 'Turn tuner on'}
      </Button>
      {on ? (
        <div className="tuner-readout" data-testid="tuner-readout" data-verdict={verdict} role="status" aria-live="off">
          <output className="mu-readout" data-testid="tuner-note">{pitch ? pitch.name : '--'}</output>
          <output className="mu-readout" data-testid="tuner-cents">{pitch ? `${pitch.cents > 0 ? '+' : ''}${pitch.cents.toFixed(0)} cents (${pitch.hz.toFixed(1)} Hz)` : 'Play a single note'}</output>
          <meter min={0} max={100} low={45} high={55} optimum={50} value={needle} aria-label="Cents from the nearest note" data-testid="tuner-meter" />
          <span className="muted small" data-testid="tuner-verdict">{verdict === 'in-tune' ? 'In tune' : verdict === 'flat' ? 'Too low: tune up' : verdict === 'sharp' ? 'Too high: tune down' : 'No note heard'}</span>
        </div>
      ) : null}
      {error ? <output role="alert">{error}</output> : null}
    </section>
  )
}
