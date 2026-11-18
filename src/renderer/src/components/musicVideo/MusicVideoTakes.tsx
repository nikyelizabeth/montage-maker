import React, { useMemo } from 'react'
import { formatTime } from '../../../../shared/timeline'
import { displayTitle } from '../../../../shared/titles'
import { useCombinedPlayheadSeconds } from '../../store/combinedPlayheadLink'
import { useProjectState } from '../../store/project'
import { fetchWaveform } from '../../store/thumbPreview'
import { ANGLE_SNAPS, snapTime, type AngleSnap } from '../../store/musicVideo/cmWave2Takes'
import { addTake, buildAnglesNow, getTakes, removeTake, setTakes, switchAngleNow, syncTakes, useTakes, type TakeEntry } from '../../store/musicVideo/takeState'
import { Button, Select } from '../../ui'
import { MV_ANGLE_COMMAND_IDS } from '../../../../shared/commands'
import { useMvCommands } from './useMvCommands'

const SNAP_LABEL: Record<AngleSnap, string> = { beat: 'On the beat', bar: 'On the bar', off: 'At the frame' }

/** The Takes toggle for the Music Video assists bar. */
export function TakesToggle(): React.JSX.Element {
  const st = useTakes()
  return (
    <Button kind="ghost" selected={st.show} data-testid="mv-takes-toggle" title="Multicam performance takes: sync takes to the song and switch angles" onClick={() => setTakes({ show: !st.show })}>
      Takes
    </Button>
  )
}

function syncText(t: TakeEntry): { cls: string; tip: string } {
  if (t.sync === undefined) return { cls: 'is-none', tip: 'not synced yet' }
  if (t.sync === null) return { cls: 'is-none', tip: 'no sound to sync by' }
  const secs = (v: number): string => `${v.toFixed(2)} s`
  const at = t.sync.offset >= 0 ? `starts ${secs(t.sync.offset)} into the song` : `starts ${secs(-t.sync.offset)} before the song`
  return t.sync.sure ? { cls: 'is-sure', tip: `${at} (clear match)` } : { cls: 'is-unsure', tip: `${at} (unsure match: check by playing)` }
}

/**
 * CM-3 takes toolbar (bottom left of the video tracks while Takes is on): add takes (videos with sound), Sync them to
 * the song, Build angles, then switch angles at the playhead with the numbered buttons or keys 1-9 (snapped to the beat,
 * the bar or the frame). Every switch is one undo step.
 */
export function TakesControls({
  song,
  songLength,
  beats,
  perBar,
  left,
  raised,
  onNote
}: {
  song: ArrayLike<number>
  songLength: number
  beats: readonly number[]
  perBar: number
  left: number
  /** Sit one row higher (the hits toolbar is showing along the bottom). */
  raised: boolean
  onNote: (s: string) => void
}): React.JSX.Element | null {
  const st = useTakes()
  const { project } = useProjectState()
  const now = useCombinedPlayheadSeconds()
  const videos = useMemo(() => project.media.filter((m) => m.kind === 'video' && m.hasAudio !== false && !m.missing), [project.media])
  const byId = useMemo(() => new Map(project.media.map((m) => [m.id, m])), [project.media])
  const fps = project.render.fps
  const synced = st.takes.filter((t) => t.sync)
  const name = (id: string): string => displayTitle(byId.get(id)) || 'Missing take'
  // Ctrl K runs the same Sync / Build angles / angle buttons while the takes toolbar shows (M4). Each checks what the
  // button's disabled state checks and says why it did nothing.
  const angleCmds: Record<string, { run: () => void }> = {}
  for (let i = 0; i < MV_ANGLE_COMMAND_IDS.length; i++) {
    angleCmds[MV_ANGLE_COMMAND_IDS[i]!] = {
      run: () => (st.takes[i]?.sync ? switchTo(i) : onNote(st.takes[i] ? `Take ${i + 1} is not synced yet. Sync the takes first.` : `There is no take ${i + 1}. Add takes first.`))
    }
  }
  useMvCommands(st.show, {
    'combined.takesSync': { run: () => (st.takes.length && !st.busy ? sync() : onNote(st.busy ? 'Syncing already.' : 'Add takes first.')) },
    'combined.takesBuildAngles': { run: () => (synced.length && !st.busy ? build() : onNote('Sync the takes first.')) },
    ...angleCmds
  })
  if (!st.show) return null
  const free = videos.filter((m) => !st.takes.some((t) => t.sourceId === m.id))

  function sync(): void {
    if (!song.length) {
      onNote('No song to sync to. Add the song first.')
      return
    }
    const paths = new Map(st.takes.flatMap((t) => (byId.get(t.sourceId) ? [[t.sourceId, byId.get(t.sourceId)!.path] as const] : [])))
    void syncTakes(song, paths, fetchWaveform).then(() => {
      const after = getSyncCounts()
      onNote(`Synced ${after.ok} of ${after.all}${after.unsure ? ` · ${after.unsure} unsure` : ''}`)
    })
  }
  function build(): void {
    const r = buildAnglesNow(songLength)
    onNote(
      r.laid || r.stacked
        ? `Angles on ${r.stacked} ${r.stacked === 1 ? 'clip' : 'clips'}${r.laid ? ' · first take laid in sync' : ''}${r.skipped ? ` · ${r.skipped} skipped` : ''}`
        : 'No clip the takes cover. Sync the takes first.'
    )
  }
  function switchTo(i: number): void {
    const t = st.takes[i]
    if (!t) return
    const at = snapTime(now, beats, perBar, st.snap, fps)
    const r = switchAngleNow(at, t.sourceId, `Angle ${i + 1} at ${formatTime(at)}`)
    onNote(r.ok ? `Angle ${i + 1} (${name(t.sourceId)}) from ${formatTime(at)}` : r.reason)
  }

  return (
    <div
      className={`mv-hits-tools mv-takes-tools${raised ? ' is-raised' : ''}`}
      style={{ left }}
      role="group"
      aria-label="Multicam takes"
      data-testid="mv-takes-tools"
      onKeyDown={(e) => {
        const n = Number(e.key)
        if (!e.ctrlKey && !e.altKey && !e.metaKey && n >= 1 && n <= 9 && st.takes[n - 1]) {
          e.preventDefault()
          e.stopPropagation()
          switchTo(n - 1)
        }
      }}
    >
      <span className="mv-cut-title">Takes {st.takes.length}</span>
      {free.length > 0 && st.takes.length < 9 && (
        <Select
          label="Add take"
          className="mv-assist-density"
          testId="mv-takes-add"
          title="Add a video with sound as a take"
          value=""
          options={[{ value: '', label: 'Add take…' }, ...free.map((m) => ({ value: m.id, label: displayTitle(m) }))]}
          onChange={(id) => id && addTake(id)}
        />
      )}
      <Button kind="ghost" data-testid="mv-takes-sync" disabled={!st.takes.length || st.busy} title="Line each take up with the song by its sound" onClick={sync}>
        {st.busy ? 'Syncing…' : 'Sync'}
      </Button>
      <Button kind="primary" data-testid="mv-takes-build" disabled={!synced.length || st.busy} title="Stack the synced takes on the video clips as angles, in sync (one undo step)" onClick={build}>
        Build angles
      </Button>
      <Select
        label="Switch"
        className="mv-assist-density"
        testId="mv-takes-snap"
        title="Where an angle switch lands"
        value={st.snap}
        options={ANGLE_SNAPS.map((s) => ({ value: s, label: SNAP_LABEL[s] }))}
        onChange={(snap) => setTakes({ snap })}
      />
      {st.takes.map((t, i) => {
        const s = syncText(t)
        return (
          <span key={t.sourceId} className="mv-take">
            <Button
              kind="ghost"
              className={`mv-angle ${s.cls}`}
              data-testid="mv-angle"
              disabled={!t.sync}
              aria-label={`Angle ${i + 1}: ${name(t.sourceId)}, ${s.tip}`}
              title={`Switch to ${name(t.sourceId)} at the playhead (key ${i + 1}) · ${s.tip}`}
              onClick={() => switchTo(i)}
            >
              {i + 1} {name(t.sourceId)}
            </Button>
            <Button kind="ghost" className="mv-take-remove" data-testid="mv-take-remove" aria-label={`Remove take ${name(t.sourceId)}`} title="Remove this take from the list (the timeline keeps its angles)" onClick={() => removeTake(t.sourceId)}>
              ×
            </Button>
          </span>
        )
      })}
    </div>
  )
}

function getSyncCounts(): { ok: number; all: number; unsure: number } {
  const takes = getTakes().takes
  return { ok: takes.filter((t) => t.sync).length, all: takes.length, unsure: takes.filter((t) => t.sync && !t.sync.sure).length }
}
