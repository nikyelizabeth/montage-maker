import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { audioMix, backgroundSoundOn, MAX_NORMALIZE_BOOST, normalizeGain } from '../../../shared/montage/audio'
import { LOUDNESS_PRESETS, predictLoudness } from '../../../shared/loudnessPresets'
import { locate, type ClipRef } from '../../../shared/montage/edit'
import { cleanEq, eqSummary } from '../../../shared/montage/eq'
import { readMusic } from '../../../shared/music/model'
import { displayTitle } from '../../../shared/titles'
import type { Eq, MediaItem, Project } from '../../../shared/types'
import { activePreview, usePreviewState } from '../preview/active'
import { MAX_PANEL_CHANNELS } from '../preview/audio'
import { loudnessState, loudnessVersion, measuredLufs, measureLoudness, onLoudness } from '../preview/loudness'
import { getMonitor, MONITOR_MIN_DB, onMonitor, setMonitor } from '../preview/monitor'
import { applyToRefs } from '../store/clipEdits'
import { editLayerSound, editMix, editPanelSound, editTrack, locateClips, locateLayer, locateTrack, setMixerOpen, soundClips } from '../store/mixer'
import { useProjectState } from '../store/project'
import { EqEditor } from './EqEditor'
import { Mixer } from './music/Mixer'
import { PopOutButton } from './PopOut'
import { Popover } from '../ui/Popup'

const dbText = (db: number): string => `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`
const meterDb = (v: number): number => (v > 0 ? Math.max(-60, 20 * Math.log10(v)) : -60)
/** Source rows listed per panel; Locate selects all of them. */
const SOURCE_ROWS = 50

// ---------- Meters: only those on screen, about 15 times a second ----------

const shown = new Map<HTMLElement, { id: string; held: number }>()
let raf = 0
let last = 0
const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
  for (const e of entries) {
    const el = e.target as HTMLElement
    if (e.isIntersecting) shown.set(el, { id: el.dataset.meter!, held: 0 })
    else shown.delete(el)
  }
  if (shown.size && !raf) raf = requestAnimationFrame(tick)
})

function tick(now: number): void {
  raf = shown.size ? requestAnimationFrame(tick) : 0
  if (now - last < 66) return
  last = now
  const lv = activePreview()?.channelLevels([...new Set([...shown.values()].map((m) => m.id))])
  for (const [el, m] of shown) {
    m.held = Math.max(lv?.[m.id] ?? 0, m.held * 0.85)
    const bar = el.firstElementChild as HTMLElement | null
    if (bar) {
      bar.style.width = `${((meterDb(m.held) + 60) / 60) * 100}%`
      bar.classList.toggle('hot', m.held >= 0.891)
    }
  }
}

export function Meter({ id }: { id: string }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !observer) return
    observer.observe(el)
    return () => {
      observer.unobserve(el)
      shown.delete(el)
    }
  }, [id])
  return (
    <div className="meter-track mixer-meter" data-meter={id} ref={ref} title="Live level while the preview plays (before the listening volume)">
      <div className="meter-bar" />
    </div>
  )
}

/** Lights for two seconds after the mix went over full scale in the preview. */
function ClipLight(): React.JSX.Element {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let id = 0
    let at = 0
    const loop = (): void => {
      id = requestAnimationFrame(loop)
      if (activePreview()?.levels().clipping) at = performance.now()
      ref.current?.classList.toggle('on', performance.now() - at < 2000)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <span className="clip-light" ref={ref} title="The mix went over full scale while playing. Lower the levels, or turn on the limiter.">
      Clip
    </span>
  )
}

// ---------- Controls ----------

function Fader({
  label,
  db,
  onChange,
  disabled,
  title,
  disabledTip
}: {
  label: string
  db: number
  onChange: (db: number, coalesce?: boolean) => void
  disabled?: boolean
  title?: string
  /** Why the fader is unavailable when disabled. */
  disabledTip?: string
}): React.JSX.Element {
  const [text, setText] = useState(db.toFixed(1))
  useEffect(() => setText(db.toFixed(1)), [db])
  const commit = (): void => {
    const v = Number(text)
    if (text.trim() !== '' && Number.isFinite(v)) onChange(Math.max(-60, Math.min(24, Math.round(v * 10) / 10)))
    else setText(db.toFixed(1))
  }
  return (
    <div className="fader" title={title}>
      <input
        type="range"
        min={-40}
        max={12}
        step={0.5}
        value={Math.max(-40, Math.min(12, db))}
        disabled={disabled}
        aria-label={`${label} level`}
        title={disabled && disabledTip ? disabledTip : 'Level, −40 to +12 dB, in the preview and export. Double-click for 0 dB.'}
        onChange={(e) => onChange(Number(e.target.value), true)}
        onDoubleClick={() => onChange(0)}
      />
      <input
        type="number"
        className="db-input"
        step={0.5}
        value={text}
        disabled={disabled}
        aria-label={`${label} level in dB`}
        title={disabled && disabledTip ? disabledTip : 'Type an exact level, −60 to +24 dB; Enter or leaving the field applies it'}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Enter') commit()
        }}
      />
      <span className="muted small">dB</span>
    </div>
  )
}

function Toggle({ on, label, name, title, onClick }: { on: boolean; label: string; name?: string; title: string; onClick: () => void }): React.JSX.Element {
  return (
    <button className={`toggle${on ? ' on' : ''}`} aria-pressed={on} aria-label={name} title={title} onClick={onClick}>
      {label}
    </button>
  )
}

interface StripProps {
  label: string
  sub?: string
  meter?: string
  db: number
  onDb: (db: number, coalesce?: boolean) => void
  disabled?: boolean
  /** Why the level can't be changed while disabled. */
  disabledTip?: string
  mute?: { on: boolean; onClick: () => void; title?: string }
  solo?: { on: boolean; onClick: () => void }
  eq?: { value: Eq | null | undefined; target: string; onChange: (eq: Eq | null, coalesce?: string) => void }
  onLocate?: () => void
  onReset?: () => void
  /** Expandable individual sources. */
  sources?: () => React.ReactNode
  sourceCount?: number
  note?: string
}

/** One channel: label, level, mute/solo, meter, EQ, locate and reset; sources expand below. */
function Strip(s: StripProps): React.JSX.Element {
  const [eqOpen, setEqOpen] = useState(false)
  const [open, setOpen] = useState(false)
  return (
    <div className="strip">
      <div className="strip-head">
        {s.sources ? (
          <button className="link strip-label" aria-expanded={open} title={open ? 'Hide the sources' : 'Show the sources'} onClick={() => setOpen(!open)}>
            {open ? '▾' : '▸'} {s.label}
          </button>
        ) : (
          <span className="strip-label">{s.label}</span>
        )}
        {s.sub && <span className="muted small">{s.sub}</span>}
        <span className="strip-tools">
          {s.mute && (
            <Toggle on={s.mute.on} label="M" name={`Mute ${s.label}`} title={s.mute.title ?? 'Mute this channel in the preview and export'} onClick={s.mute.onClick} />
          )}
          {s.solo && (
            <Toggle on={s.solo.on} label="S" name={`Solo ${s.label}`} title="Solo: hear only soloed channels, in the preview and export" onClick={s.solo.onClick} />
          )}
          {s.eq && (
            <button
              className={`toggle${s.eq.value && !s.eq.value.bypass ? ' on' : ''}`}
              aria-expanded={eqOpen}
              aria-label={`EQ of ${s.label}`}
              title={`${eqOpen ? 'Hide' : 'Show'} the equaliser for this channel. Now: ${eqSummary(s.eq.value)}`}
              onClick={() => setEqOpen(!eqOpen)}>
              EQ
            </button>
          )}
          {s.onLocate && (
            <button className="icon" title="Select this on the timeline and move the playhead to where it first plays" aria-label={`Locate ${s.label} in the timeline`} onClick={s.onLocate}>
              ⌖
            </button>
          )}
          {s.onReset && (
            <button className="icon" title="Reset: 0 dB, no mute or solo, flat EQ" aria-label={`Reset ${s.label}`} onClick={s.onReset}>
              ↺
            </button>
          )}
        </span>
      </div>
      <Fader label={s.label} db={s.db} onChange={s.onDb} disabled={s.disabled} disabledTip={s.disabledTip} />
      {s.meter && <Meter id={s.meter} />}
      {s.note && <p className="hint">{s.note}</p>}
      {eqOpen && s.eq && <EqEditor value={s.eq.value} target={s.eq.target} onChange={s.eq.onChange} />}
      {open && s.sources && <div className="strip-sources">{s.sources()}</div>}
    </div>
  )
}

// ---------- Sections ----------

function MonitorStrip(): React.JSX.Element {
  const m = useSyncExternalStore(onMonitor, getMonitor)
  return (
    <section className="mixer-section">
      <h4>
        Listening volume
        <Popover label="About listening volume" trigger="?" testId="mixer-help-listening">
          <p className="small">Only how loud the preview plays on this computer. It is not saved in the project and never changes an export, and the meters show the mix before it.</p>
        </Popover>
      </h4>
      <div className="row">
        <input
          type="range"
          min={MONITOR_MIN_DB}
          max={0}
          step={1}
          value={m.db}
          aria-label="Listening volume"
          title="How loud the preview plays on this computer only; never saved or exported. Double-click for 0 dB."
          onChange={(e) => setMonitor({ ...m, db: Number(e.target.value) })}
          onDoubleClick={() => setMonitor({ ...m, db: 0 })}
        />
        <span className="value">{m.db <= MONITOR_MIN_DB ? 'Off' : dbText(m.db)}</span>
        <Toggle on={m.mute} label="M" name="Mute the preview" title="Silence the preview on this computer; the export is unaffected" onClick={() => setMonitor({ ...m, mute: !m.mute })} />
      </div>
    </section>
  )
}

/** The mix stores only a LUFS value, so the picker offers one entry per distinct value (named by its first preset). */
const TARGET_OPTIONS = LOUDNESS_PRESETS.filter((p, i, all) => all.findIndex((q) => q.lufs === p.lufs) === i)

/** The preset a stored target belongs to (the first preset with that value names it). */
function presetForTarget(target: number): (typeof LOUDNESS_PRESETS)[number] {
  return LOUDNESS_PRESETS.find((t) => t.lufs === target) ?? LOUDNESS_PRESETS[0]
}

function NormalizeStatus({ project: p }: { project: Project }): React.JSX.Element | null {
  usePreviewState()
  useSyncExternalStore(onLoudness, loudnessVersion)
  const mix = audioMix(p.render)
  if (!mix.normalize) return null
  const engine = activePreview()
  const key = engine?.loudnessKey ?? null
  const lufs = key ? measuredLufs(key) : undefined
  const st = loudnessState()
  const preset = presetForTarget(mix.normalize.target)
  const prediction = typeof lufs === 'number' ? predictLoudness(lufs, preset) : null
  return (
    <div className="normalize-status">
      <p className="small">
        {st.running
          ? 'Measuring the mix…'
          : lufs === undefined
            ? 'Not measured for this mix yet: the preview plays without normalization. The export always measures.'
            : lufs === null
              ? 'The mix is silent: nothing to normalize.'
              : `Measured ${lufs.toFixed(1)} LUFS: the preview and the export apply ${dbText(normalizeGain(lufs, mix.normalize.target))}.`}
      </p>
      {prediction && (
        <p className="hint" data-testid="loudness-readout">
          {preset.note} {prediction.text} Normalization does not check true peaks ({preset.truePeakMax} dBTP is the platform ceiling); the limiter only keeps sample peaks below -1 dBFS.
        </p>
      )}
      {st.error && <p className="hint">Measuring failed: {st.error}</p>}
      <button
        disabled={st.running || !key || lufs !== undefined}
        onClick={() => void measureLoudness(p)}
        title={
          st.running
            ? 'Measuring now…'
            : !key
              ? 'Open the preview first; it measures the mix the preview plays'
              : lufs !== undefined
                ? 'This mix is already measured'
                : "Mixes the whole montage's sound in the background and measures it"
        }
      >
        Measure now
      </button>
    </div>
  )
}

function MasterSection({ project: p }: { project: Project }): React.JSX.Element {
  const mix = audioMix(p.render)
  return (
    <section className="mixer-section">
      <h4>
        Master <ClipLight />
        <Popover label="About normalizing loudness" trigger="?" testId="mixer-help-normalize">
          <p className="small">
            Normalization measures the loudness of the whole mix (after the master EQ) and applies one gain to reach the target, at most +{MAX_NORMALIZE_BOOST} dB. It never changes your levels;
            the master level still applies after it. A big boost can clip: use the limiter with it.
          </p>
        </Popover>
      </h4>
      <Strip
        label="Master"
        meter="master"
        db={mix.master}
        onDb={(master, c) => editMix('Master level', { master }, c ? 'mix:master' : undefined)}
        eq={{ value: mix.eq, target: 'Master', onChange: (eq, c) => editMix('Master EQ', { eq: cleanEq(eq) }, c) }}
        onReset={() => editMix('Reset master', { master: 0, eq: null })}
      />
      <label className="check" title="Keeps peaks below -1 dBFS so loud moments don't distort. It only acts when a peak would go over.">
        <input type="checkbox" checked={mix.limiter} onChange={(e) => editMix(e.target.checked ? 'Turn on the limiter' : 'Turn off the limiter', { limiter: e.target.checked })} /> Limiter (keeps peaks below -1 dBFS)
      </label>
      <label className="check" title="Raise or lower the whole mix to a standard loudness, in the export (and the preview once measured)">
        <input
          type="checkbox"
          checked={!!mix.normalize}
          onChange={(e) => editMix(e.target.checked ? 'Normalize loudness' : 'Stop normalizing loudness', { normalize: e.target.checked ? { target: LOUDNESS_PRESETS[0].lufs } : null })}
        />{' '}
        Normalize loudness
        {mix.normalize && (
          <select
            value={mix.normalize.target}
            aria-label="Loudness target"
            title="Platform loudness target the whole mix is brought to (LUFS; higher is louder)"
            onChange={(e) => editMix('Loudness target', { normalize: { target: Number(e.target.value) } })}
            onClick={(e) => e.preventDefault()}
          >
            {TARGET_OPTIONS.map((t) => (
              <option key={t.lufs} value={t.lufs}>
                {t.label}
              </option>
            ))}
          </select>
        )}
      </label>
      <NormalizeStatus project={p} />
    </section>
  )
}

function MusicSection({ project: p }: { project: Project }): React.JSX.Element | null {
  const mix = audioMix(p.render)
  if (!p.audio.length) return null
  const track = (t: Project['audio'][number]): React.JSX.Element => (
    <Strip
      key={t.id}
      label={displayTitle(t)}
      sub={t.role === 'narration' ? 'narration' : undefined}
      db={t.gain ?? 0}
      onDb={(gain, c) => editTrack(t.id, { gain }, `Level of ${displayTitle(t)}`, c ? `track:${t.id}:gain` : undefined)}
      mute={{ on: !!t.mute, onClick: () => editTrack(t.id, { mute: !t.mute }, t.mute ? `Unmute ${displayTitle(t)}` : `Mute ${displayTitle(t)}`) }}
      eq={{ value: t.eq, target: displayTitle(t), onChange: (eq, c) => editTrack(t.id, { eq }, `EQ of ${displayTitle(t)}`, c) }}
      onLocate={() => locateTrack(t.id)}
      onReset={() => editTrack(t.id, { gain: 0, mute: false, eq: null }, `Reset ${displayTitle(t)}`)}
      sources={() => (
        <label className="check small">
          <input type="checkbox" checked={t.role === 'narration'} onChange={(e) => editTrack(t.id, { role: e.target.checked ? 'narration' : undefined }, 'Narration track')} /> This is narration (listed apart; it
          still plays on the music track)
        </label>
      )}
    />
  )
  const music = p.audio.filter((t) => t.role !== 'narration')
  const narration = p.audio.filter((t) => t.role === 'narration')
  return (
    <section className="mixer-section">
      <h4>Music</h4>
      <Strip
        label="All music"
        meter="music"
        db={mix.musicGain}
        disabled={mix.musicMute}
        disabledTip="The music is muted; unmute it (M) to change its level"
        onDb={(musicGain, c) => editMix('Music level', { musicGain }, c ? 'mix:music' : undefined)}
        mute={{ on: mix.musicMute, onClick: () => editMix(mix.musicMute ? 'Unmute the music' : 'Mute the music', { musicMute: !mix.musicMute }) }}
        solo={{ on: mix.musicSolo, onClick: () => editMix('Solo the music', { musicSolo: !mix.musicSolo }) }}
        onReset={() => editMix('Reset the music level', { musicGain: 0, musicMute: false, musicSolo: false })}
      />
      <div className="strip-children">{music.map(track)}</div>
      {narration.length > 0 && (
        <>
          <h4>Narration</h4>
          <div className="strip-children">{narration.map(track)}</div>
        </>
      )}
    </section>
  )
}

function SourceRows({ project: p, refs, media }: { project: Project; refs: ClipRef[]; media: Map<string, MediaItem> }): React.JSX.Element {
  return (
    <>
      {refs.slice(0, SOURCE_ROWS).map((r) => {
        const c = locate(p.arrangement, r)?.clip
        const m = c?.sourceId ? media.get(c.sourceId) : undefined
        if (!c || !m) return null
        return (
          <div key={`${r.scene}/${r.clip}`} className="source-row">
            <span className="strip-label small" title={m.path}>
              {displayTitle(m, c)}
            </span>
            <Fader label={displayTitle(m, c)} db={c.gain ?? 0} onChange={(gain, co) => applyToRefs([r], { gain }, 'Clip volume', co ? `mixer-clip:${c.id}` : undefined, false)} />
            <button className="icon" title="Select this clip on the timeline and move the playhead to it" aria-label="Locate in the timeline" onClick={() => locateClips([r])}>
              ⌖
            </button>
          </div>
        )
      })}
      {refs.length > SOURCE_ROWS && (
        <p className="hint">
          {(refs.length - SOURCE_ROWS).toLocaleString()} more clips.{' '}
          <button className="link" title="Select every one of these clips on the timeline" onClick={() => locateClips(refs)}>
            Select all {refs.length.toLocaleString()} in the timeline
          </button>{' '}
          to change them together in the clip properties.
        </p>
      )}
    </>
  )
}

function VideoSection({ project: p }: { project: Project }): React.JSX.Element {
  const mix = audioMix(p.render)
  const media = useMemo(() => new Map(p.media.map((m) => [m.id, m])), [p.media])
  const panels = useMemo(() => {
    const out = new Map<number, ClipRef[]>()
    const count = Math.max(0, ...p.arrangement.scenes.map((s) => Math.max(0, ...s.panels.map((x) => x.index + 1))))
    for (let i = 0; i < count; i++) {
      const refs = soundClips(p, i)
      if (refs.length) out.set(i, refs)
    }
    return out
  }, [p])
  const order = [...panels.keys()].sort((a, b) => a - b)
  return (
    <section className="mixer-section">
      <h4>Video sound</h4>
      <label className="check" title="Mix the videos' own sound into the preview and export; when off, only music and overlay sound is heard">
        <input type="checkbox" checked={!mix.panelsMute} onChange={(e) => editMix(e.target.checked ? 'Include video sound' : 'Leave out video sound', { panelsMute: !e.target.checked })} /> Include the sound of the
        videos
      </label>
      <Strip
        label="All panels"
        meter="panels"
        db={mix.panelsGain}
        disabled={mix.panelsMute}
        disabledTip="Video sound is off; tick “Include the sound of the videos” first"
        onDb={(panelsGain, c) => editMix('Video sound level', { panelsGain }, c ? 'mix:panels' : undefined)}
        onReset={() => editMix('Reset the video sound level', { panelsGain: 0 })}
      />
      {!mix.panelsMute && !order.length && <p className="hint">No video in the montage has sound.</p>}
      {!mix.panelsMute && (
        <div className="strip-children">
          {order.map((i, k) => {
            const cfg = p.panels[i]
            const refs = panels.get(i)!
            return (
              <Strip
                key={i}
                label={`Panel ${i + 1}`}
                sub={`${refs.length.toLocaleString()} clip${refs.length === 1 ? '' : 's'} with sound`}
                meter={`panel:${i}`}
                db={cfg?.gain ?? 0}
                onDb={(gain, c) => editPanelSound(i, { gain }, `Panel ${i + 1} level`, c ? `panel:${i}:gain` : undefined)}
                mute={{ on: !!cfg?.mute, onClick: () => editPanelSound(i, { mute: !cfg?.mute }, `Mute panel ${i + 1}`) }}
                solo={{ on: !!cfg?.solo, onClick: () => editPanelSound(i, { solo: !cfg?.solo }, `Solo panel ${i + 1}`) }}
                eq={{ value: cfg?.eq, target: `Panel ${i + 1}`, onChange: (eq, c) => editPanelSound(i, { eq }, `EQ of panel ${i + 1}`, c) }}
                onLocate={() => locateClips(refs)}
                onReset={() => editPanelSound(i, { gain: 0, mute: false, solo: false, eq: null }, `Reset panel ${i + 1}`)}
                note={k >= MAX_PANEL_CHANNELS ? `The preview plays the sound of the first ${MAX_PANEL_CHANNELS} panels; the export has this one too.` : undefined}
                sources={() => <SourceRows project={p} refs={refs} media={media} />}
              />
            )
          })}
        </div>
      )}
      <label className="check" title="When the same video plays in several panels at once (mirrors, repeats), hear it once instead of stacked copies.">
        <input type="checkbox" checked={mix.sharedOnce} onChange={(e) => editMix('Shared video sound', { sharedOnce: e.target.checked })} /> Play a shared video's sound only once
      </label>
    </section>
  )
}

function OverlaySection({ project: p }: { project: Project }): React.JSX.Element | null {
  const items = useMemo(() => new Map((p.layerMedia ?? []).map((m) => [m.id, m])), [p.layerMedia])
  const layers = (p.arrangement.layers ?? []).filter((l) => {
    const m = l.sourceId ? items.get(l.sourceId) : undefined
    return m?.kind === 'video' && m.hasAudio !== false
  })
  if (!layers.length) return null
  return (
    <section className="mixer-section">
      <h4>
        Overlay sound{' '}
        <Popover label="About overlay sound" trigger="?" testId="mixer-help-overlay">
          <p className="small">Overlay videos are silent until their sound is switched on. Any solo silences them.</p>
        </Popover>
      </h4>
      {layers.map((l) => (
        <Strip
          key={l.id}
          label={l.name || 'Overlay video'}
          meter={`overlay:${l.id}`}
          db={l.gain ?? 0}
          disabled={!l.sound}
          disabledTip="This overlay is silent; switch its sound on (M) to set its level"
          onDb={(gain, c) => editLayerSound(l.id, { gain }, 'Overlay sound level', c ? `layer:${l.id}:gain` : undefined)}
          mute={{ on: !l.sound, title: l.sound ? 'Silence this overlay' : 'Switch its sound on', onClick: () => editLayerSound(l.id, { sound: !l.sound }, l.sound ? 'Silence overlay' : 'Overlay sound on') }}
          onLocate={() => locateLayer(l.id)}
          onReset={() => editLayerSound(l.id, { gain: 0 }, 'Reset overlay sound level')}
        />
      ))}
    </section>
  )
}

function BackgroundSection({ project: p }: { project: Project }): React.JSX.Element | null {
  if (!backgroundSoundOn(p.render, p.arrangement)) return null
  const mix = audioMix(p.render)
  const mute = !!mix.bgMute
  const solo = !!mix.bgSolo
  return (
    <section className="mixer-section">
      <h4>
        Background sound{' '}
        <Popover label="About background sound" trigger="?" testId="mixer-help-background">
          <p className="small">Background videos are silent unless their background plays its sound. Another channel&apos;s solo silences them.</p>
        </Popover>
      </h4>
      <Strip
        label="Backgrounds"
        meter="background"
        db={mix.bgGain ?? 0}
        disabled={mute}
        disabledTip="Background sound is muted; unmute it (M) to change its level"
        onDb={(bgGain, c) => editMix('Background sound level', { bgGain }, c ? 'mix:background' : undefined)}
        mute={{ on: mute, onClick: () => editMix(mute ? 'Unmute background sound' : 'Mute background sound', { bgMute: !mute }) }}
        solo={{ on: solo, onClick: () => editMix('Solo background sound', { bgSolo: !solo }) }}
        eq={{ value: mix.bgEq, target: 'Backgrounds', onChange: (eq, c) => editMix('Background sound EQ', { bgEq: cleanEq(eq) }, c) }}
        onReset={() => editMix('Reset background sound', { bgGain: 0, bgMute: false, bgSolo: false, bgEq: null })}
      />
    </section>
  )
}

/** The mixer: a side panel over the workspace that leaves playback and the workspace as they are. */
/** `windowed`: filling a window of its own (D3.6) instead of floating over the workspace. */
/** `combined`: Music Video studio; the song's own mix is the SAME `music/Mixer` component the Music page mounts. */
export function MixerPanel({ windowed = false, combined = false }: { windowed?: boolean; combined?: boolean } = {}): React.JSX.Element {
  const { project } = useProjectState()
  const read = combined ? readMusic(project.music) : null
  const song = read && read.status === 'ok' && read.section.tracks.length > 0 ? read.section : null
  return (
    <aside
      className={`mixer-panel${windowed ? ' windowed' : ''}${song ? ' with-song' : ''}`}
      aria-label="Mixer"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !windowed) setMixerOpen(false)
      }}
    >
      <header className="row">
        <strong>Mixer</strong>
        <Popover label="How the mixer levels add up" trigger="?" testId="mixer-help-levels">
          <p className="small">Levels: clip → panel → all panels → master; music piece → track → all music → master.</p>
        </Popover>
        <span className="mixer-header-gap" />
        {!windowed && <PopOutButton id="mixer" label="the Mixer" />}
        {!windowed && (
          <button className="icon" aria-label="Close the mixer" title="Close the mixer (Esc); playback carries on" onClick={() => setMixerOpen(false)}>
            ✕
          </button>
        )}
      </header>
      {song && (
        <section className="mixer-section" data-testid="mixer-song">
          <h4>Song mix</h4>
          <Mixer section={song} combined />
        </section>
      )}
      <MonitorStrip />
      <MasterSection project={project} />
      <MusicSection project={project} />
      <VideoSection project={project} />
      <OverlaySection project={project} />
      <BackgroundSection project={project} />
      <p className="mixer-panel-foot">
        <Popover label="About group and master levels" trigger="?" testId="mixer-help-group-master">
          <p className="small">Group and master levels never change the levels of the clips or tracks inside them. Every change is one undo step.</p>
        </Popover>
      </p>
    </aside>
  )
}
