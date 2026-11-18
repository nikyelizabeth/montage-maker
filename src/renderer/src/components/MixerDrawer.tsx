import { useRef } from 'react'
import { audioMix } from '../../../shared/montage/audio'
import { displayTitle } from '../../../shared/titles'
import { MAX_GAIN_DB, MIN_GAIN_DB, readMusic } from '../../../shared/music/model'
import { musicCommand } from '../store/musicEdits'
import { editMix, editTrack, setMixerDrawerOpen, setMixerOpen, useMixerDrawerOpen } from '../store/mixer'
import { useProjectState } from '../store/project'
import { Button } from '../ui/Button'
import { Meter } from './MixerPanel'
import { Fader } from './music/Strip'

const dbText = (db: number): string => `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`
/** The drawer's fader top (same scale as the strips, unity at 3/4 of the travel). */
const DRAWER_TOP_DB = 12
/** Video mix levels keep their old -40..+12 dB range (the fader's -inf end maps to -40). */
const VIDEO_RANGE: [number, number] = [-40, 12]
const SONG_RANGE: [number, number] = [MIN_GAIN_DB, Math.min(MAX_GAIN_DB, DRAWER_TOP_DB)]

interface DrawerStrip {
  key: string
  name: string
  tone: 'video' | 'music' | 'voice' | 'bg' | 'master'
  db: number
  range: [number, number]
  /** `coalesceKey` merges one gesture; Strip rotates the key on pointer-up so the next drag is a new undo step. */
  onDb: (db: number, coalesceKey: string) => void
  mute?: { on: boolean; onClick: () => void }
  meter?: string
  disabled?: boolean
}

/** One compact drawer strip; the level is the shared music `Fader` (horizontal), the same control as the Music strips. */
function Strip({ s }: { s: DrawerStrip }): React.JSX.Element {
  const clamp = (db: number): number => Math.round(Math.max(s.range[0], Math.min(s.range[1], Number.isFinite(db) ? db : s.range[0])) * 10) / 10
  const gesture = useRef(0)
  return (
    <div className={`mixer-drawer-strip tone-${s.tone}${s.disabled ? ' is-disabled' : ''}`} data-testid="mixer-drawer-strip">
      <div className="mixer-drawer-head">
        <span className="mixer-drawer-dot" aria-hidden="true" />
        <span className="mixer-drawer-name" title={s.name}>
          {s.name}
        </span>
        <span className="mixer-drawer-db">{dbText(s.db)}</span>
        {s.mute && (
          <Button kind="ghost" className="mu-toggle t-mute" selected={s.mute.on} aria-label={`Mute ${s.name}`} title={`Mute ${s.name} (M) in the preview and export`} onClick={s.mute.onClick}>
            M
          </Button>
        )}
      </div>
      {/* L6: muted Video audio stays adjustable (mute is independent of level), so never inert the fader for mute alone. */}
      <div className="mixer-drawer-fader" inert={s.disabled || undefined}>
        <Fader
          horizontal
          db={s.db}
          label={s.name}
          maxDb={DRAWER_TOP_DB}
          onChange={(db) => s.onDb(clamp(db), `drawer:${s.key}:${gesture.current}`)}
          onEnd={() => {
            gesture.current += 1
          }}
        />
      </div>
      {s.meter ? <Meter id={s.meter} /> : <div className="mixer-drawer-nometer" />}
    </div>
  )
}

/** Bar under the timeline: the toggle plus a summary of the master settings (real values only). */
export function MixerDrawerBar({ combined = false }: { combined?: boolean }): React.JSX.Element {
  const { project } = useProjectState()
  const open = useMixerDrawerOpen()
  const mix = audioMix(project.render)
  return (
    <div className="mixer-drawer-bar">
      <Button kind="ghost" className="mixer-drawer-toggle" aria-expanded={open} title="Show or hide the mixer drawer (per-track faders and meters)" onClick={() => setMixerDrawerOpen(!open)}>
        Mixer {open ? '▾' : '▴'}
      </Button>
      <span className="muted small">
        Master {dbText(mix.master)} · Limiter {mix.limiter ? 'on' : 'off'} · {mix.normalize ? `Loudness target ${mix.normalize.target} LUFS` : 'Loudness not normalized'}
      </span>
      {/* Combined: the song lanes' Height and Zoom controls (portal from Arrangement) and the Energy / Suggested cuts / Coverage assists (portal from musicVideo/MusicVideoAssists) dock here. */}
      {combined && <div className="mixer-drawer-bar-right" data-testid="combined-bar-slot" />}
    </div>
  )
}

/** The Advanced bottom drawer: one strip per audio track plus the video sound, backgrounds and Master. */
export function MixerDrawer({ combined = false }: { combined?: boolean }): React.JSX.Element | null {
  const { project: p } = useProjectState()
  const open = useMixerDrawerOpen()
  if (!open) return null
  const mix = audioMix(p.render)
  // Combined: the song's own mix first (Song mix = the music master, then each audio track or bus), same commands as the Music mixer.
  const read = combined ? readMusic(p.music) : null
  const song: DrawerStrip[] = []
  if (read && read.status === 'ok') {
    const sec = read.section
    song.push({
      key: 'song-mix',
      name: 'Song mix',
      tone: 'music',
      db: sec.master.gainDb,
      range: SONG_RANGE,
      onDb: (gainDb, coalesce) => void musicCommand({ op: 'setMaster', gainDb }, { coalesce })
    })
    for (const t of sec.tracks) {
      if (t.type !== 'audio' && t.type !== 'bus') continue
      song.push({
        key: `song-${t.id}`,
        name: t.name,
        tone: 'music',
        db: t.gainDb,
        range: SONG_RANGE,
        disabled: !!t.locked,
        onDb: (gainDb, coalesce) => void musicCommand({ op: 'setTrack', id: t.id, gainDb }, { coalesce }),
        mute: { on: t.mute, onClick: () => void musicCommand({ op: 'setTrack', id: t.id, mute: !t.mute }) }
      })
    }
  }
  const strips: DrawerStrip[] = [
    ...song,
    {
      key: 'panels',
      name: combined ? 'Video audio' : 'Video sound',
      tone: 'video',
      db: mix.panelsGain,
      range: VIDEO_RANGE,
      meter: 'panels',
      // L6: keep the fader live while muted (same as music strips); mute only silences output.
      onDb: (panelsGain, coalesce) => editMix('Video sound level', { panelsGain }, coalesce),
      mute: { on: mix.panelsMute, onClick: () => editMix(mix.panelsMute ? 'Include video sound' : 'Leave out video sound', { panelsMute: !mix.panelsMute }) }
    },
    ...p.audio.map(
      (t): DrawerStrip => ({
        key: t.id,
        name: displayTitle(t),
        tone: t.role === 'narration' ? 'voice' : 'music',
        db: t.gain ?? 0,
        range: VIDEO_RANGE,
        onDb: (gain, coalesce) => editTrack(t.id, { gain }, `Level of ${displayTitle(t)}`, coalesce),
        mute: { on: !!t.mute, onClick: () => editTrack(t.id, { mute: !t.mute }, t.mute ? `Unmute ${displayTitle(t)}` : `Mute ${displayTitle(t)}`) }
      })
    ),
    {
      key: 'master',
      name: 'Master',
      tone: 'master',
      db: mix.master,
      range: VIDEO_RANGE,
      meter: 'master',
      onDb: (master, coalesce) => editMix('Master level', { master }, coalesce)
    }
  ]
  return (
    <div className="mixer-drawer" role="region" aria-label="Mixer drawer">
      {strips.map((s) => (
        <Strip key={s.key} s={s} />
      ))}
      <Button kind="ghost" className="mixer-drawer-more" title="Open the full mixer with EQ, loudness and every source" onClick={() => setMixerOpen(true)}>
        Full mixer…
      </Button>
    </div>
  )
}
