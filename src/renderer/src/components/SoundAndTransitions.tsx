import { useEffect, useMemo, useRef } from 'react'
import { audioEvents, audioMix, MIN_MUSIC } from '../../../shared/montage/audio'
import { laneJoins, sceneJoins } from '../../../shared/montage/transitions'
import { TRANSITION_HELP, TRANSITION_LABELS, txParams, txSettings } from '../../../shared/montage/txmath'
import { effectiveArrangement } from '../../../shared/montage/effects'
import { CUT, DEFAULT_AUDIO_MIX, type AudioMix, type PanelConfig, type Project, type RenderSettings, type Transition, type TransitionKind } from '../../../shared/types'
import { activePreview, usePreviewState } from '../preview/active'
import { MAX_PANEL_CHANNELS } from '../preview/audio'
import { placedMusic, removeSelectedMusic, resetMusic, setMusicClip, splitMusicAt, useMusicSelection } from '../store/music'
import * as store from '../store/project'
import { renameMusicClip, renameTracks } from '../store/titles'
import { displayTitle } from '../../../shared/titles'
import { TitleFields } from './TitleEdit'
import { EqEditor } from './EqEditor'
import { cleanEq } from '../../../shared/montage/eq'
import { setMixerOpen } from '../store/mixer'

const DEFAULT_LENGTH = 0.5

export const transitionText = (t: Transition): string =>
  t.kind === 'cut' ? 'Cut' : `${TRANSITION_LABELS[t.kind]} ${Number(t.duration.toFixed(2))} s${t.kind === 'fade' && t.color && t.color !== '#000000' ? ` (${t.color})` : ''}` // design-check-allow: saved-data default fade colour

/**
 * A transition: kind, length and (for fades) colour. `allowDefault` adds "Default", which stores
 * nothing so the montage's default applies.
 */
export function TransitionPicker({
  value,
  onChange,
  allowDefault,
  mixed,
  label
}: {
  value: Transition | null
  onChange: (t: Transition | null, coalesce?: boolean) => void
  allowDefault?: string
  mixed?: boolean
  label: string
}): React.JSX.Element {
  const kind = mixed ? '__mixed' : value ? value.kind : 'default'
  return (
    <div className="transition-picker">
      <label className="field">
        <span>{label}</span>
        <select
          data-testid="transition-select"
          value={kind}
          title={mixed ? 'The selected items have different transitions; choosing one sets all of them' : 'How one picture changes into the next; a cut switches instantly'}
          onChange={(e) => {
            const k = e.target.value
            if (k === 'default') onChange(null)
            else if (k === 'cut') onChange({ ...CUT })
            else onChange({ kind: k as TransitionKind, duration: value && value.duration > 0 ? value.duration : DEFAULT_LENGTH, ...(k === 'fade' ? { color: value?.color ?? '#000000' } : {}) }) // design-check-allow: saved-data default fade colour
          }}
        >
          {mixed && (
            <option value="__mixed" disabled>
              Mixed
            </option>
          )}
          {allowDefault && <option value="default">Default ({allowDefault})</option>}
          {(Object.keys(TRANSITION_LABELS) as TransitionKind[]).map((k) => (
            <option key={k} value={k} title={TRANSITION_HELP[k]}>
              {TRANSITION_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      {value && !mixed && <p className="muted small">{TRANSITION_HELP[value.kind]}</p>}
      {value && value.kind !== 'cut' && !mixed && <TransitionSettings value={value} onChange={onChange} />}
    </div>
  )
}

function TransitionSettings({ value, onChange }: { value: Transition; onChange: (t: Transition, coalesce?: boolean) => void }): React.JSX.Element {
  const uses = txSettings(value.kind)
  const p = txParams(value)
  return (
    <>
      <label className="field slider">
        <span>Length</span>
        <input
          type="range"
          min={0.1}
          max={3}
          step={0.05}
          value={value.duration}
          title="How long the transition takes, 0.1–3 seconds; it plays as a cut when the clips are too short for it"
          onChange={(e) => onChange({ ...value, duration: Number(e.target.value) }, true)} />
        <span className="value">{value.duration.toFixed(2)} s</span>
        {uses.color && (
          <input
            type="color"
            aria-label="Fade colour"
            title="Colour the picture fades through between the two clips"
            value={value.color ?? '#000000'} // design-check-allow: saved-data default fade colour
            onChange={(e) => onChange({ ...value, color: e.target.value }, true)}
          />
        )}
      </label>
      {uses.direction && (
        <label className="field">
          <span>Direction</span>
          <select value={value.direction ?? 'cw'} title="Which way the transition turns" onChange={(e) => onChange({ ...value, direction: e.target.value as 'cw' | 'ccw' })}>
            <option value="cw">Clockwise</option>
            <option value="ccw">Anticlockwise</option>
          </select>
        </label>
      )}
      {uses.intensity && (
        <label className="field slider">
          <span>Intensity</span>
          <input type="range" min={0} max={1} step={0.05} value={p.intensity} title="How strong the transition's effect is, 0–100 %" onChange={(e) => onChange({ ...value, intensity: Number(e.target.value) }, true)} />
          <span className="value">{Math.round(p.intensity * 100)}%</span>
        </label>
      )}
      {uses.softness && (
        <label className="field slider">
          <span>Softness</span>
          <input type="range" min={0} max={1} step={0.05} value={p.softness} title="How soft the moving edge is, from sharp (0 %) to very blurred (100 %)" onChange={(e) => onChange({ ...value, softness: Number(e.target.value) }, true)} />
          <span className="value">{Math.round(p.softness * 100)}%</span>
        </label>
      )}
    </>
  )
}

/** Joins whose transition is longer than the clips or scenes allow (they play as cuts). */
export function shortTransitions(p: Project): { clips: number; scenes: number } {
  const fps = p.render.fps
  const a = effectiveArrangement(p)
  let clips = 0
  for (const scene of a.scenes) for (const panel of scene.panels) if (panel.mirrorOf === null) clips += laneJoins(panel.clips, fps, CUT).short.length
  return { clips, scenes: sceneJoins(a, fps, CUT).short.length }
}

// ---------- Sound ----------

const dbText = (db: number): string => `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`

function DbSlider({
  label,
  value,
  onChange,
  disabled,
  tip,
  offTip
}: {
  label: string
  value: number
  onChange: (db: number) => void
  disabled?: boolean
  /** What the level affects. */
  tip?: string
  /** Why it is unavailable when disabled. */
  offTip?: string
}): React.JSX.Element {
  return (
    <label className="field slider">
      <span>{label}</span>
      <input
        type="range"
        min={-40}
        max={12}
        step={0.5}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(0)}
        title={disabled && offTip ? offTip : `${tip ? `${tip}, ` : ''}−40 to +12 dB, in the preview and export. Double-click for 0 dB.`}
      />
      <span className="value">{dbText(value)}</span>
    </label>
  )
}

const meterDb = (v: number): number => (v > 0 ? Math.max(-60, 20 * Math.log10(v)) : -60)

/** Live peak meters from the preview, with a clip light that stays on for two seconds. */
function Meters(): React.JSX.Element {
  const bars = useRef<(HTMLDivElement | null)[]>([])
  const light = useRef<HTMLSpanElement>(null)
  const note = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let raf = 0
    const held = [0, 0, 0]
    let clipAt = 0
    const tick = (): void => {
      raf = requestAnimationFrame(tick)
      const lv = activePreview()?.levels()
      if (!lv) return
      ;[lv.music, lv.panels, lv.master].forEach((v, i) => {
        held[i] = Math.max(v, held[i] * 0.92)
        const el = bars.current[i]
        if (el) {
          const pct = ((meterDb(held[i]) + 60) / 60) * 100
          el.style.width = `${pct}%`
          el.classList.toggle('hot', held[i] >= 0.891)
        }
      })
      if (lv.clipping) clipAt = performance.now()
      light.current?.classList.toggle('on', performance.now() - clipAt < 2000)
      if (note.current) note.current.textContent = lv.dropped ? `The preview plays the first ${MAX_PANEL_CHANNELS} panels' sound; the export has all of them.` : ''
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  return (
    <div className="meters" aria-label="Sound levels (preview)">
      {['Music', 'Video sound', 'Master'].map((name, i) => (
        <div key={name} className="meter">
          <span>{name}</span>
          <div className="meter-track">
            <div className="meter-bar" ref={(el) => void (bars.current[i] = el)} />
          </div>
        </div>
      ))}
      <span className="clip-light" ref={light} title="The mix went over full scale while playing. Lower the levels or turn on the limiter.">
        Clip
      </span>
      <span className="muted small" ref={note} />
    </div>
  )
}

export function mixSummary(p: Project): string {
  const m = audioMix(p.render)
  return [
    m.panelsMute ? 'Video sound off' : `Video sound ${dbText(m.panelsGain)}`,
    m.musicMute ? 'Music off' : `Music ${dbText(m.musicGain)}`,
    m.master ? `Master ${dbText(m.master)}` : '',
    m.eq && !m.eq.bypass ? 'Master EQ' : '',
    m.normalize ? `Normalized to ${m.normalize.target} LUFS` : '',
    m.limiter ? 'Limiter' : ''
  ]
    .filter(Boolean)
    .join(' · ')
}

export function MixFields({ project: p, onChange, onPanel }: { project: Project; onChange: (patch: Partial<RenderSettings>) => void; onPanel: (i: number, patch: Partial<PanelConfig>) => void }): React.JSX.Element {
  const m = audioMix(p.render)
  const set = (patch: Partial<AudioMix>): void => onChange({ audioMix: { ...m, ...patch } })
  const items = useMemo(() => new Map(p.media.map((x) => [x.id, x])), [p.media])
  // Panels that play videos with sound somewhere in the montage.
  const soundPanels = useMemo(() => {
    const out = new Set<number>()
    for (const s of p.arrangement.scenes)
      for (const panel of s.panels)
        for (const c of panel.mirrorOf === null ? panel.clips : (s.panels.find((x) => x.index === panel.mirrorOf)?.clips ?? [])) {
          const it = c.sourceId ? items.get(c.sourceId) : undefined
          if (it?.kind === 'video' && it.hasAudio !== false) {
            out.add(panel.index)
            break
          }
        }
    return [...out].sort((a, b) => a - b)
  }, [p.arrangement, items])
  const heard = useMemo(() => audioEvents(p, effectiveArrangement(p), items).length, [p, items])
  const isDefault = JSON.stringify(m) === JSON.stringify(DEFAULT_AUDIO_MIX)
  return (
    <div className="settings mix">
      <Meters />
      <fieldset>
        <legend>Video sound</legend>
        <label className="check">
          <input
            type="checkbox"
            checked={!m.panelsMute}
            title="Mix the videos' own sound into the preview and export; when off, only music and overlay sound is heard"
            onChange={(e) => set({ panelsMute: !e.target.checked })}
          />{' '}
          Include the sound of the videos
        </label>
        <DbSlider
          label="All panels"
          value={m.panelsGain}
          disabled={m.panelsMute}
          tip="Level of every panel's video sound together"
          offTip="Video sound is off; tick “Include the sound of the videos” first"
          onChange={(panelsGain) => set({ panelsGain })} />
        {!m.panelsMute && soundPanels.length === 0 && <p className="hint">No video in the montage has sound.</p>}
        {!m.panelsMute &&
          soundPanels.map((i) => {
            const cfg = p.panels[i]
            return (
              <div key={i} className="mix-row">
                <DbSlider label={`Panel ${i + 1}`} value={cfg?.gain ?? 0} tip={`Level of panel ${i + 1}'s video sound`} onChange={(gain) => onPanel(i, { gain: gain || undefined })} />
                <button className={`toggle${cfg?.mute ? ' on' : ''}`} aria-pressed={!!cfg?.mute} aria-label={`Mute panel ${i + 1}`} title="Mute this panel's video sound in the preview and export" onClick={() => onPanel(i, { mute: !cfg?.mute || undefined })}>
                  M
                </button>
                <button className={`toggle${cfg?.solo ? ' on' : ''}`} aria-pressed={!!cfg?.solo} aria-label={`Solo panel ${i + 1}`} title="Hear only soloed panels (and music, if soloed), in the preview and export" onClick={() => onPanel(i, { solo: !cfg?.solo || undefined })}>
                  S
                </button>
              </div>
            )
          })}
        <label className="check" title="When the same video plays in several panels at once (mirrors, repeats), hear it once instead of stacked copies.">
          <input type="checkbox" checked={m.sharedOnce} onChange={(e) => set({ sharedOnce: e.target.checked })} /> Play a shared video's sound only once
        </label>
      </fieldset>
      <fieldset>
        <legend>Music</legend>
        <div className="mix-row">
          <DbSlider
            label="Music"
            value={m.musicGain}
            disabled={m.musicMute}
            tip="Level of all the music together"
            offTip="The music is muted; unmute it (M) to change its level"
            onChange={(musicGain) => set({ musicGain })} />
          <button className={`toggle${m.musicMute ? ' on' : ''}`} aria-pressed={m.musicMute} aria-label="Mute the music" title="Mute the music in the preview and export" onClick={() => set({ musicMute: !m.musicMute })}>
            M
          </button>
          <button className={`toggle${m.musicSolo ? ' on' : ''}`} aria-pressed={m.musicSolo} aria-label="Solo the music" title="Hear only the music (and soloed panels), in the preview and export" onClick={() => set({ musicSolo: !m.musicSolo })}>
            S
          </button>
        </div>
        {p.audio.map((t, k) => (
          <DbSlider
            key={t.id}
            label={displayTitle(t)}
            value={t.gain ?? 0}
            tip="Level of this track"
            onChange={(gain) =>
              store.edit(`Volume of ${displayTitle(t)}`, (d) => {
                if (gain) d.audio[k].gain = gain
                else delete d.audio[k].gain
              }, { coalesce: `track-gain:${t.id}` })
            }
          />
        ))}
        <label className="field">
          <span>Crossfade</span>
          <input
            type="number"
            min={0}
            max={10}
            step={0.5}
            value={m.autoCrossfade}
            title="Seconds each song overlaps the next, 0–10 (0 = straight cut). A music clip can set its own."
            onChange={(e) => {
              const v = Number(e.target.value)
              if (isFinite(v) && v >= 0) set({ autoCrossfade: Math.min(10, v) })
            }}
          />
          <span className="muted">sec between songs (0 = none)</span>
        </label>
      </fieldset>
      <fieldset>
        <legend>Output</legend>
        <DbSlider label="Master" value={m.master} tip="Level of the whole mix" onChange={(master) => set({ master })} />
        <label className="check" title="Keeps peaks below -1 dBFS so a loud mix doesn't distort. The preview's limiter is a close approximation of the export's.">
          <input type="checkbox" checked={m.limiter} onChange={(e) => set({ limiter: e.target.checked })} /> Limiter
        </label>
      </fieldset>
      <MusicClipFields project={p} />
      <p className="hint">
        {heard ? `${heard.toLocaleString()} sound piece${heard === 1 ? '' : 's'} in the mix.` : 'Nothing is heard.'} Levels apply clip → panel → all panels → master, and
        music clip → track → music → master. The preview and the export use the same values.{' '}
        <button className="link" title="Open the full mixer with every level, EQ and loudness setting" onClick={() => setMixerOpen(true)}>
          Open the mixer
        </button>{' '}
        for EQ, loudness, single tracks and the listening volume.
        {!isDefault && (
          <>
            {' '}
            <button className="link" title="Set every mix level, mute, solo, EQ, loudness and limiter setting back to the defaults" onClick={() => onChange({ audioMix: null })}>
              Reset the mix
            </button>
          </>
        )}
      </p>
    </div>
  )
}

/** The selected piece of music (selected on the timeline's music row). */
function MusicClipFields({ project: p }: { project: Project }): React.JSX.Element | null {
  const sel = useMusicSelection()
  const preview = usePreviewState()
  const placed = placedMusic(p)
  const at = placed.findIndex((x) => x.clip.id === sel)
  const edited = !!p.arrangement.music
  if (!p.audio.length) return null
  const time = preview?.time ?? 0
  const head = (
    <div className="row">
      <button title="Cut the music in two at the preview's playhead, so each part can be trimmed, faded or removed" onClick={() => splitMusicAt(time)}>
        Split music at playhead
      </button>
      {edited && (
        <button title="Back to the tracks as listed, without trims, splits and fades" onClick={resetMusic}>
          Reset music edits
        </button>
      )}
    </div>
  )
  if (at < 0)
    return (
      <fieldset>
        <legend>Music clip</legend>
        {head}
        <p className="hint">Click a piece of music on the timeline to trim, fade or split it. Drag its edges to trim.</p>
      </fieldset>
    )
  const { clip: c, start } = placed[at]
  const track = p.audio.find((t) => t.id === c.sourceId)
  const num = (label: string, value: number | undefined, key: 'fadeIn' | 'fadeOut' | 'crossfade', max: number): React.JSX.Element => (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        min={0}
        max={max}
        step={0.25}
        value={value ?? 0}
        title={
          key === 'crossfade'
            ? `Seconds this piece overlaps the one before, 0–${Number(max.toFixed(2))}`
            : `Seconds this piece takes to fade ${key === 'fadeIn' ? 'in' : 'out'}, 0–${Number(max.toFixed(2))}`
        }
        onChange={(e) => {
          const v = Number(e.target.value)
          if (isFinite(v) && v >= 0) setMusicClip(c.id, { [key]: Math.min(max, v) || undefined }, label, `music:${c.id}:${key}`)
        }}
      />
      <span className="muted">sec</span>
    </label>
  )
  return (
    <fieldset>
      <legend>Music clip</legend>
      <p className="muted small">
        {track ? displayTitle(track, c) : 'Missing track'} · from {c.in.toFixed(2)} s for {c.duration.toFixed(2)} s · starts at {start.toFixed(2)} s
      </p>
      {track && (
        <TitleFields
          file={track.name}
          sourceTitle={track.title}
          useTitle={c.title}
          useLabel="piece of music"
          sourceLabel="track"
          onSource={(text) => renameTracks(new Map([[track.id, text]]))}
          onUse={(text) => renameMusicClip(c.id, text)}
        />
      )}
      <DbSlider label="Volume" value={c.gain ?? 0} tip="Level of this piece of music" onChange={(gain) => setMusicClip(c.id, { gain: gain || undefined }, 'Music clip volume', `music:${c.id}:gain`)} />
      <EqEditor value={c.eq} target="this piece" onChange={(eq, k) => setMusicClip(c.id, { eq: cleanEq(eq) ?? undefined }, 'Music clip EQ', k ? `music:${c.id}:${k}` : undefined)} />
      {num('Fade in', c.fadeIn, 'fadeIn', c.duration)}
      {num('Fade out', c.fadeOut, 'fadeOut', c.duration)}
      {at > 0 && num('Crossfade in', c.crossfade ?? audioMix(p.render).autoCrossfade, 'crossfade', Math.max(MIN_MUSIC, c.duration / 2))}
      {head}
      <button className="danger" title="Remove this piece from the music timeline; the track stays in the music list (Undo brings it back)" onClick={removeSelectedMusic}>
        Remove this music clip
      </button>
    </fieldset>
  )
}

/** "Too short" warnings for the section header. */
export function transitionWarnings(p: Project): string[] {
  const s = shortTransitions(p)
  const out: string[] = []
  if (s.clips) out.push(`${s.clips.toLocaleString()} clip join${s.clips === 1 ? ' is' : 's are'} too short for the transition and play as cuts (marked on the timeline).`)
  if (s.scenes) out.push(`${s.scenes} scene join${s.scenes === 1 ? ' is' : 's are'} too short for the transition and cut instead.`)
  return out
}
