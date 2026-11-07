import { StrictMode, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ACCENTS, ACCENT_LABEL, THEME_LABEL, THEME_MODES, type AccentName, type ThemeMode } from '../../../../shared/appearance'
import { bbtLabel, peakHold, secondsToBbt, timecodeLabel, type Meter, type MidiNote, type PeakHold } from '../../../../shared/musicUi'
import { applyAppearance } from '../../appearance'
import '../../styles.css'
import { MidiClip, MusicalRuler, WaveformClip } from './Canvases'
import { ChannelStrip, LevelMeter, TrackHeader, type StripData } from './Strip'

/**
 * INTERNAL design gallery for the Music Studio primitives (SH-3). Opened only by the main process (unpackaged build +
 * MM_TEST_HOOKS=1 + isolated data + MM_TEST_GALLERY=music). Everything shown is synthetic sample data for looking at the
 * components; none of it is a feature, a project or audio.
 */
const METER: Meter = { bpm: 120, num: 4, den: 4 }
const SR = 8000
const SAMPLES: Float32Array = (() => {
  const a = new Float32Array(SR * 16)
  for (let i = 0; i < a.length; i++) a[i] = Math.sin(i / 17) * (0.15 + 0.8 * Math.abs(Math.sin(i / SR / 1.3))) * (0.6 + 0.4 * Math.sin(i / 311))
  return a
})()
const NOTES: MidiNote[] = Array.from({ length: 40 }, (_, i) => ({ start: i * 0.2, length: 0.15 + (i % 3) * 0.05, pitch: 55 + ((i * 5) % 17), velocity: 50 + ((i * 37) % 77) }))

const strip = (name: string, db: number, pan: number, over: Partial<StripData> = {}): StripData => ({
  name, db, pan, state: { mute: false, solo: false, arm: false }, peakL: -9, peakR: -12, hold: -5, inserts: ['EQ (sample)', null, null], sends: [null, null], ...over
})

function Gallery(): React.JSX.Element {
  const [theme, setTheme] = useState<ThemeMode>('mirage')
  const [accent, setAccent] = useState<AccentName>('purple')
  const [scale, setScale] = useState(1)
  const [strips, setStrips] = useState<StripData[]>([
    strip('Drums', -6, -0.2),
    strip('Bass', -3, 0, { state: { mute: false, solo: true, arm: false }, peakL: -3, peakR: -4, hold: -1 }),
    strip('Lead', 0, 0.4, { state: { mute: true, solo: false, arm: false }, inserts: ['Reverb (sample)', 'EQ (sample)', null], sends: ['Bus A', null] }),
    strip('Vocal', 2, 0, { state: { mute: false, solo: false, arm: true }, peakL: 0.5, peakR: -1, hold: 0.5 })
  ])
  const [hold, setHold] = useState<PeakHold>({ db: -20, at: 0 })
  const [pos, setPos] = useState(5.25)
  const [view, setView] = useState({ a: 0, b: 12 })
  useEffect(() => { applyAppearance({ theme, accent }) }, [theme, accent])
  useEffect(() => { document.documentElement.style.fontSize = `${scale * 100}%` }, [scale])
  const bbt = useMemo(() => bbtLabel(secondsToBbt(pos, METER)), [pos])
  const set = (i: number) => (s: StripData): void => setStrips((all) => all.map((x, j) => (j === i ? s : x)))
  return (
    <main className="mu-gallery">
      <header className="mu-gallery-head">
        <h1>Music Studio primitives</h1>
        <p className="mu-note">Internal design gallery. Sample data only; nothing here is a feature or audio.</p>
        <label>Theme <select value={theme} onChange={(e) => setTheme(e.target.value as ThemeMode)}>{([...THEME_MODES] as ThemeMode[]).map((t) => <option key={t} value={t}>{THEME_LABEL[t]}</option>)}</select></label>
        <label>Accent <select value={accent} onChange={(e) => setAccent(e.target.value as AccentName)}>{ACCENTS.map((a) => <option key={a} value={a}>{ACCENT_LABEL[a]}</option>)}</select></label>
        <label>Scale <select value={scale} onChange={(e) => setScale(Number(e.target.value))}>{[1, 1.25, 1.5].map((s) => <option key={s} value={s}>{s * 100}%</option>)}</select></label>
      </header>

      <section aria-label="Ruler and tracks" className="mu-block">
        <h2>Ruler, clips, track headers</h2>
        <div className="mu-pos">
          <output aria-label="Musical position">{bbt}</output>
          <output aria-label="Timecode">{timecodeLabel(pos)}</output>
          <label>Position <input type="range" min={0} max={16} step={0.05} value={pos} onChange={(e) => setPos(Number(e.target.value))} /></label>
          <label>Zoom <input type="range" min={2} max={16} step={1} value={view.b - view.a} onChange={(e) => setView({ a: 0, b: Number(e.target.value) })} /></label>
        </div>
        <div className="mu-arrange">
          <div className="mu-arrange-heads">
            <div className="mu-ruler-spacer" />
            <TrackHeader name="Drums" color="var(--video)" strip={strips[0]!} onChange={set(0)} />
            <TrackHeader name="Lead" color="var(--accent)" strip={strips[2]!} selected onChange={set(2)} />
          </div>
          <div className="mu-arrange-lanes">
            <MusicalRuler viewStart={view.a} viewEnd={view.b} meter={METER} playhead={pos} />
            <div className="mu-lane"><WaveformClip samples={SAMPLES} sampleRate={SR} start={1} length={9} viewStart={view.a} viewEnd={view.b} label="Waveform clip, sample data" /></div>
            <div className="mu-lane"><MidiClip notes={NOTES} start={2} length={8} viewStart={view.a} viewEnd={view.b} label="MIDI clip, sample data" /></div>
          </div>
        </div>
      </section>

      <section aria-label="Meters" className="mu-block">
        <h2>Meters</h2>
        <div className="mu-meters">
          <label>Peak <LevelMeter kind="peak" db={-4} hold={-1} label="Sample" /></label>
          <label>RMS <LevelMeter kind="rms" db={-16} label="Sample" /></label>
          <label>LUFS <LevelMeter kind="lufs" db={-23} label="Sample" /></label>
          <label>Clip <LevelMeter kind="peak" db={1} label="Sample clipping" /></label>
          <button type="button" onClick={() => setHold((h) => peakHold(h, -30, h.at + 4000))}>Step peak-hold decay</button>
          <output>Hold {hold.db.toFixed(1)} dB</output>
        </div>
      </section>

      <section aria-label="Mixer" className="mu-block">
        <h2>Mixer channel strips</h2>
        <div className="mu-mixer">{strips.map((s, i) => <ChannelStrip key={s.name} strip={s} onChange={set(i)} />)}</div>
      </section>
    </main>
  )
}

export function mountGallery(): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Gallery />
    </StrictMode>
  )
}
