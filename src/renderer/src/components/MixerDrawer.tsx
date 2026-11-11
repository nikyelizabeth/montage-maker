import { audioMix } from '../../../shared/montage/audio'
import { displayTitle } from '../../../shared/titles'
import { readMusic } from '../../../shared/music/model'
import { musicCommand } from '../store/musicEdits'
import { editMix, editTrack, setMixerDrawerOpen, setMixerOpen, useMixerDrawerOpen } from '../store/mixer'
import { useProjectState } from '../store/project'
import { Button } from '../ui/Button'
import { Slider } from '../ui/Fields'
import { Meter } from './MixerPanel'

const dbText = (db: number): string => `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`

interface DrawerStrip {
  key: string
  name: string
  tone: 'video' | 'music' | 'voice' | 'bg' | 'master'
  db: number
  onDb: (db: number, coalesce?: boolean) => void
  mute?: { on: boolean; onClick: () => void }
  meter?: string
  disabled?: boolean
}

function Strip({ s }: { s: DrawerStrip }): React.JSX.Element {
  return (
    <div className={`mixer-drawer-strip tone-${s.tone}`}>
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
      <Slider className="mixer-drawer-fader" label={`${s.name} level`} value={Math.max(-40, Math.min(12, s.db))} min={-40} max={12} step={0.5} reset={0} disabled={s.disabled} onChange={(v) => s.onDb(v, v !== 0)} />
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
      {/* Combined: the song lanes' Height and Zoom controls dock here (portal from Arrangement); Snap, Suggested cuts and Coverage have no backing feature and are not shown. */}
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
      onDb: (gainDb, c) => void musicCommand({ op: 'setMaster', gainDb }, c ? { coalesce: 'song:master' } : {})
    })
    for (const t of sec.tracks) {
      if (t.type !== 'audio' && t.type !== 'bus') continue
      song.push({
        key: `song-${t.id}`,
        name: t.name,
        tone: 'music',
        db: t.gainDb,
        disabled: !!t.locked,
        onDb: (gainDb, c) => void musicCommand({ op: 'setTrack', id: t.id, gainDb }, c ? { coalesce: `song:${t.id}:gain` } : {}),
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
      meter: 'panels',
      disabled: mix.panelsMute,
      onDb: (panelsGain, c) => editMix('Video sound level', { panelsGain }, c ? 'mix:panels' : undefined),
      mute: { on: mix.panelsMute, onClick: () => editMix(mix.panelsMute ? 'Include video sound' : 'Leave out video sound', { panelsMute: !mix.panelsMute }) }
    },
    ...p.audio.map(
      (t): DrawerStrip => ({
        key: t.id,
        name: displayTitle(t),
        tone: t.role === 'narration' ? 'voice' : 'music',
        db: t.gain ?? 0,
        onDb: (gain, c) => editTrack(t.id, { gain }, `Level of ${displayTitle(t)}`, c ? `track:${t.id}:gain` : undefined),
        mute: { on: !!t.mute, onClick: () => editTrack(t.id, { mute: !t.mute }, t.mute ? `Unmute ${displayTitle(t)}` : `Mute ${displayTitle(t)}`) }
      })
    ),
    {
      key: 'master',
      name: 'Master',
      tone: 'master',
      db: mix.master,
      meter: 'master',
      onDb: (master, c) => editMix('Master level', { master }, c ? 'mix:master' : undefined)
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
