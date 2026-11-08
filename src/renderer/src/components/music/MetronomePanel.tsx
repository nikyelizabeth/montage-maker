import { Select, Slider, Switch } from '../../ui'
import { COUNT_IN_CHOICES, setMetronome, useMetronome } from '../../store/musicMetronome'

/**
 * Metronome (MU-7b cp4b). Clicks follow the project's tempo map and play with the music; the count-in plays before a recording starts
 * and is never recorded. View settings of this window only, off by default. Mounted inside the Music Studio mixer (flag `musicStudio`).
 */
const SUBDIVISIONS = [
  { value: '1', label: 'Beats only' },
  { value: '2', label: 'Eighths (2 per beat)' },
  { value: '3', label: 'Triplets (3 per beat)' },
  { value: '4', label: 'Sixteenths (4 per beat)' }
]
const COUNT_OPTIONS = COUNT_IN_CHOICES.map((n) => ({ value: String(n), label: n === 0 ? 'No count-in' : n === 1 ? '1 beat' : `${n} beats` }))

export function MetronomePanel(): React.JSX.Element {
  const m = useMetronome()
  return (
    <section className="mixer-metronome" data-testid="metronome" role="group" aria-label="Metronome">
      <h4 className="mx-name">Metronome</h4>
      <p className="muted small">Clicks follow the tempo of the song. They play with the music and are never part of an exported mix.</p>
      <Switch label="Click while playing" checked={m.enabled} onChange={(v) => setMetronome({ enabled: v })} testId="metronome-toggle" />
      <Select label="Clicks per beat" testId="metronome-subdivision" value={String(m.subdivision)} options={SUBDIVISIONS} onChange={(v) => setMetronome({ subdivision: Number(v) })} />
      <Switch label="Accent the first beat of each bar" checked={m.accentFirst} onChange={(v) => setMetronome({ accentFirst: v })} testId="metronome-accent" />
      <Select label="Count-in before recording" testId="metronome-countin" value={String(m.countInBeats)} options={COUNT_OPTIONS} onChange={(v) => setMetronome({ countInBeats: Number(v) })} />
      <Slider label="Click volume" value={Math.round(m.volume * 100)} min={0} max={100} step={5} format={(v) => `${v}%`} onChange={(v) => setMetronome({ volume: v / 100 })} />
    </section>
  )
}
