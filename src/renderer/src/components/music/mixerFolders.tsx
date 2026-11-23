/**
 * MIX-v3-folders-groups (Mixer V3.2 Top-30 items 18, 19; boards MixerV3.png, MixerV3-live.png): the folder strip with its
 * combined meter, folder create / ungroup (registry commands, one undo step each), group badges on the strip meta row and the
 * Groups overview in the mixer Tools dock. Folders organise and pass on mute / solo (the engine applies both to every member);
 * a folder has no fader of its own yet, so none is drawn. The overview is read-only plus view actions (select, highlight).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { readVcas, type VcaGroup } from '../../../../shared/music/vca'
import { sanitizeTrackMeters } from '../../../../shared/trackMeters'
import { trackSlotVar } from '../../../../shared/timelineVisuals'
import { registerCommands } from '../../store/commands'
import { clearStripSelection, pickStrip, pickedStrips } from '../../store/mixerSelection'
import { toggleFolderCollapsed, toggleStripHidden } from '../../store/mixerView'
import { musicCommand } from '../../store/musicEdits'
import { isViewWindow } from '../../store/project'
import { onAudioMeters } from '../../store/viewUi'
import { Button } from '../../ui'
import { DetailsMenu } from '../../ui/DetailsMenu'
import { InfoTip } from '../InfoTip'
import { setRoutingHighlight, useRoutingHighlight } from './mixerRouting'
import { LevelMeter } from './Strip'
import { nextMixName } from '../../../../shared/music/mixer'
import { combinedPeakDb, createFolderCommand, folderMeterIds, groupBadges, groupOverview, ungroupFolderCommand } from './folderGroupsModel'

type Track = MusicSection['tracks'][number]
const HOLD_MS = 1500
const dbText = (db: number): string => (Number.isFinite(db) && db > -120 ? `${db > 0 ? '+' : ''}${db.toFixed(1)}` : '-inf')

/** Folder meter: the loudest member peak from the engine's per-track reports (a folder has no audio path of its own). */
function FolderMeter({ ids, name }: { ids: readonly string[]; name: string }): React.JSX.Element {
  const [db, setDb] = useState(-Infinity)
  const [hold, setHold] = useState<{ db: number; at: number }>({ db: -Infinity, at: 0 })
  const idsRef = useRef(ids)
  idsRef.current = ids
  useEffect(() => onAudioMeters((m) => {
    const top = combinedPeakDb(sanitizeTrackMeters((m as { tracks?: unknown } | null)?.tracks), idsRef.current)
    const now = Date.now()
    setDb(top)
    setHold((h) => (top >= h.db || now - h.at > HOLD_MS ? { db: top, at: now } : h))
  }), [])
  return (
    <div className="mx-folder-meter" data-testid="mixer-folder-meter" data-peak={Number.isFinite(db) ? db.toFixed(2) : '-inf'} title="Folder meter: the loudest track in this folder (peak, dBFS)">
      <LevelMeter kind="peak" db={db} hold={hold.db} label={`${name} folder`} vertical />
      <output className="mu-readout mx-folder-peak" data-testid="mixer-folder-peak" aria-label={`${name} folder peak`} aria-live="off">{dbText(hold.db)} dB</output>
    </div>
  )
}

/** The folder strip: name, member count, collapse, combined meter, M / S (applied to every member by the engine), menu. */
export function FolderStrip({ section, track, number, selected, collapsed }: { section: MusicSection; track: Track; number: number; selected: boolean; collapsed: boolean }): React.JSX.Element {
  const [why, setWhy] = useState<string | null>(null)
  const ids = useMemo(() => folderMeterIds(section.tracks, track.id), [section.tracks, track.id])
  const slot = Math.max(0, section.tracks.findIndex((x) => x.id === track.id))
  const style = { '--strip-color': track.color ?? `var(${trackSlotVar(slot)})` } as React.CSSProperties
  const run = (cmd: Parameters<typeof musicCommand>[0] | { reason: string }): void => setWhy('reason' in cmd ? cmd.reason : musicCommand(cmd))
  const count = `${ids.length} track${ids.length === 1 ? '' : 's'}`
  return (
    <section className={`mx-strip mx-folder-strip${selected ? ' selected' : ''}`} style={style} data-testid="mixer-folder-strip" data-track-id={track.id} data-track-type="folder" data-selected={selected} aria-label={`Folder ${track.name}, ${count}`}>
      <div className="mx-top" aria-hidden="true" />
      <div className="mx-meta" aria-hidden="true">
        <span className="mx-num" title={`Track ${number}`}>{number}</span>
        <span className="mx-meta-tag" title="Folder">F</span>
      </div>
      <h4
        className="mx-name" role="button" tabIndex={0} aria-pressed={selected} aria-label={`Select folder ${track.name}`} data-testid="mixer-folder-select"
        title={`Folder ${track.name}. Click to select (Ctrl/Cmd or Shift to add)`}
        onClick={(e) => pickStrip(track.id, e.ctrlKey || e.metaKey || e.shiftKey)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickStrip(track.id, e.ctrlKey || e.metaKey || e.shiftKey) } }}
      >
        <span className="mx-name-text">{track.name}</span>
      </h4>
      <p className="mx-folder-label small" data-testid="mixer-folder-count">FOLDER · {count}</p>
      <Button className="mx-folder-toggle" data-testid="mixer-folder-toggle" aria-expanded={!collapsed} title="Show or hide the strips of the tracks in this folder (they keep playing)" onClick={() => toggleFolderCollapsed(track.id)}>
        {collapsed ? '▸ Expand' : '▾ Collapse'}
      </Button>
      <FolderMeter ids={ids} name={track.name} />
      <div className="mu-toggles" role="group" aria-label={`${track.name} folder controls`}>
        <Button className="mu-toggle t-mute" selected={track.mute} data-testid="mixer-folder-mute" aria-label={`Mute folder ${track.name}`} title="Mute every track in this folder" onClick={() => run({ op: 'setTrack', id: track.id, mute: !track.mute })}>M</Button>
        <Button className="mu-toggle t-solo" selected={track.solo} data-testid="mixer-folder-solo" aria-label={`Solo folder ${track.name}`} title="Solo every track in this folder" onClick={() => run({ op: 'setTrack', id: track.id, solo: !track.solo })}>S</Button>
      </div>
      {why ? <p className="mx-lock-why small" role="status" data-testid="mixer-folder-why">{why}</p> : null}
      <DetailsMenu className="mx-menu" data-testid="mixer-folder-menu" summaryLabel={`Folder menu of ${track.name}`} summaryTitle="Hide or ungroup this folder">
        <div className="mx-tools" role="group" aria-label={`${track.name} folder tools`}>
          <Button data-testid="mixer-hide" aria-label={`Hide ${track.name} strip`} title="Hide this strip (its tracks keep playing)" onClick={() => toggleStripHidden(track.id)}>Hide</Button>
          <Button data-testid="mixer-folder-ungroup" disabled={isViewWindow()} title="Take the tracks out of this folder and remove the folder (one undo step)" onClick={() => run(ungroupFolderCommand(section, track.id))}>Ungroup folder</Button>
        </div>
      </DetailsMenu>
      <div className="mx-band" aria-hidden="true" />
    </section>
  )
}

/** Group badges on the strip meta row (board: D / V / M): the group bus it plays into and the VCAs that control it. */
export function GroupBadges({ section, vcas, trackId }: { section: MusicSection; vcas: readonly VcaGroup[]; trackId: string }): React.JSX.Element | null {
  const badges = groupBadges(section.tracks, vcas, trackId)
  if (badges.length === 0) return null
  const shown = badges.slice(0, 2)
  const colorOf = (id: string): string | undefined => {
    const v = vcas.find((x) => x.id === id)
    if (v) return typeof v.color === 'string' ? v.color : undefined
    const i = section.tracks.findIndex((t) => t.id === id)
    return i < 0 ? undefined : (section.tracks[i].color ?? `var(${trackSlotVar(i)})`)
  }
  return (
    <span className="mx-groups" data-testid="mixer-group-badges" title={badges.map((b) => `${b.kind === 'vca' ? 'VCA' : 'Group'}: ${b.name}`).join(' · ')}>
      {shown.map((b) => (
        <span key={b.id} className={`mx-meta-tag mx-group-badge is-${b.kind}`} data-testid="mixer-group-badge" data-group={b.id} data-kind={b.kind} style={colorOf(b.id) ? ({ '--badge-color': colorOf(b.id) } as React.CSSProperties) : undefined}>
          {b.letter}
        </span>
      ))}
      {badges.length > shown.length ? <span className="mx-meta-tag mx-group-badge" data-testid="mixer-group-more">+{badges.length - shown.length}</span> : null}
    </span>
  )
}

/** Registry commands for folders on the Mix page (editor window only). */
export function useFolderCommands(section: MusicSection, onWhy: (why: string | null) => void): void {
  const ref = useRef(section)
  ref.current = section
  const whyRef = useRef(onWhy)
  whyRef.current = onWhy
  useEffect(() => isViewWindow() ? undefined : registerCommands({
    'music.mixerFolderFromSelection': { run: () => {
      const s = ref.current
      const cmd = createFolderCommand(s, pickedStrips(), crypto.randomUUID(), nextMixName(s, 'Folder'))
      whyRef.current('reason' in cmd ? cmd.reason : musicCommand(cmd))
    } },
    'music.mixerUngroupFolder': { run: () => {
      const s = ref.current
      const folders = s.tracks.filter((t) => t.type === 'folder' && pickedStrips().has(t.id))
      if (folders.length === 0) { whyRef.current('Select a folder strip first'); return }
      // One folder per run keeps it one clear undo step; the rest stay selected for the next run.
      const cmd = ungroupFolderCommand(s, folders[0].id)
      whyRef.current('reason' in cmd ? cmd.reason : musicCommand(cmd))
    } },
    'music.mixerGroupOverview': { run: () => {
      window.dispatchEvent(new Event('mm-open-mixer-tools'))
      requestAnimationFrame(() => document.querySelector('[data-testid="mixer-groups-panel"]')?.scrollIntoView({ block: 'nearest' }))
    } },
  }), [])
}

const KIND_LABEL = { bus: 'Group', vca: 'VCA', folder: 'Folder' } as const

/** Groups overview (Tools dock): every group bus, VCA (nested ones indented) and folder with its members. */
export function GroupsPanel({ section }: { section: MusicSection }): React.JSX.Element {
  const vcas = readVcas(section)
  const rows = useMemo(() => groupOverview(section.tracks, vcas), [section.tracks, vcas])
  const target = useRoutingHighlight()
  const nameOf = (id: string): string => section.tracks.find((t) => t.id === id)?.name ?? id
  const selectMembers = (ids: readonly string[]): void => {
    clearStripSelection()
    for (const id of ids) pickStrip(id, true)
  }
  return (
    <section className="mixer-groups-panel" data-testid="mixer-groups-panel" aria-label="Groups overview">
      <h3 className="mx-name">
        Groups{' '}
        <InfoTip topic="groups overview">
          Group tracks sum the tracks routed to them, VCAs move their members&apos; levels, folders organise and pass on mute and solo.
          The letters on each strip name its group and VCAs. Select members to move them together; Highlight makes them glow.
        </InfoTip>
      </h3>
      {rows.length === 0 ? <p className="small muted" data-testid="mixer-groups-none">No groups, VCAs or folders yet.</p> : (
        <ul className="mx-groups-list">
          {rows.map((r) => (
            <li key={r.id} className={`mx-groups-row is-${r.kind}`} data-testid="mixer-groups-row" data-group={r.id} data-kind={r.kind} data-depth={r.depth} style={{ '--depth': r.depth } as React.CSSProperties}>
              <span className="mx-groups-name">
                <span className="mx-meta-tag">{KIND_LABEL[r.kind]}</span> {r.name}
                <span className="small muted"> · {r.members.length === 0 ? 'no members' : r.members.map(nameOf).join(', ')}</span>
              </span>
              <span className="mx-groups-actions">
                <Button data-testid="mixer-groups-select" disabled={r.members.length === 0} title={`Select the strips of ${r.name} (view only)`} onClick={() => selectMembers(r.members)}>Select</Button>
                {r.kind === 'vca' ? null : (
                  <Button data-testid="mixer-groups-hl" selected={target === r.id} title={target === r.id ? `Stop highlighting ${r.name}` : `Make the strips of ${r.name} glow (view only)`} onClick={() => setRoutingHighlight(target === r.id ? null : r.id)}>Highlight</Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
