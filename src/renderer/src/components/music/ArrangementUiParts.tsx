import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import type { SnapGrid } from '../../../../shared/music/snap'
import { isSnapGrid, visibleSnapGrids } from '../../../../shared/music/snap'
import { SNAP_TO_TRANSIENTS_LABS_ID } from '../../../../shared/music/transients'
import {
  clearEditGroups,
  EDIT_GROUPS_LABS_ID,
  linkTracksForEditGroup,
  listEditGroups,
  trackIdsForClips
} from '../../../../shared/music/editGroups'
import {
  EDIT_MODES,
  EDIT_MODE_HINTS,
  EDIT_MODE_LABELS,
  getEditMode,
  setEditMode,
  subscribeEditMode
} from '../../../../shared/music/editMode'
import { barBeatLabel, clampPps, sampleToPx } from '../../../../shared/music/arrangementView'
import type { TempoMap } from '../../../../shared/music/timebase'
import type { TrackHeights } from '../../../../shared/music/trackHeights'
import { PRESETS, setAllPreset, zoomHeights } from '../../../../shared/music/trackHeights'
import { Button } from '../../ui/Button'
import { Popover } from '../../ui'
import { RULER_H, trackSlotVar } from '../../../../shared/timelineVisuals'
import { readMusic } from '../../../../shared/music/model'
import { labsFlagEnabled } from '../LabsSettingsSection'
import { getState } from '../../store/project'
import { musicSampleRate } from '../../store/clipStretch'
import { musicSelection } from '../../store/musicSelection'
import { arrangementPrimeSnapTransients } from './ArrangementHandlers'

function useLabsFlag(id: string): boolean {
  const [on, setOn] = useState(() => labsFlagEnabled(id))
  useEffect(() => {
    const sync = (): void => setOn(labsFlagEnabled(id))
    window.addEventListener('montage-labs-changed', sync)
    return () => window.removeEventListener('montage-labs-changed', sync)
  }, [id])
  return on
}

function useSnapToTransientsLabs(): boolean {
  return useLabsFlag(SNAP_TO_TRANSIENTS_LABS_ID)
}

function useEditGroupsLabs(): boolean {
  return useLabsFlag(EDIT_GROUPS_LABS_ID)
}

function snapGridLabel(g: SnapGrid): string {
  if (g === 'off') return 'Off'
  if (g === 'bar') return 'Bar'
  if (g === 'beat') return 'Beat'
  if (g === 'transients') return 'Transients'
  return g
}

export function readArrangementOverviewPref(): boolean {
  try {
    return localStorage.getItem('mm.timelineOverview') !== '0'
  } catch {
    return true
  }
}

export function persistArrangementOverviewPref(on: boolean): void {
  try {
    localStorage.setItem('mm.timelineOverview', on ? '1' : '0')
  } catch {
    /* memory only */
  }
}

export function toggleArrangementOverview(on: boolean, setOn: (v: boolean) => void): void {
  const next = !on
  setOn(next)
  persistArrangementOverviewPref(next)
}

export function ArrangementToolbarControls({
  heights,
  ids,
  editHeights,
  mode,
  setMode,
  grid,
  setGrid,
  pps,
  zoomBy
}: {
  heights: TrackHeights
  ids: string[]
  editHeights: (next: TrackHeights) => void
  mode: 'bars' | 'seconds'
  setMode: (m: 'bars' | 'seconds') => void
  grid: SnapGrid
  setGrid: (g: SnapGrid) => void
  pps: number
  zoomBy: (factor: number) => void
}): React.JSX.Element {
  const transientsLabs = useSnapToTransientsLabs()
  const editGroupsLabs = useEditGroupsLabs()
  const editMode = useSyncExternalStore(subscribeEditMode, getEditMode)
  const [, setGroupTick] = useState(0)
  const grids = visibleSnapGrids(transientsLabs)
  useEffect(() => {
    if (!transientsLabs && grid === 'transients') setGrid('beat')
  }, [transientsLabs, grid, setGrid])
  const selectValue = grids.includes(grid) ? grid : 'beat'
  const groupCount = listEditGroups().reduce((n, g) => n + g.trackIds.length, 0)
  return (
    <>
      <span className="arr-height-label">Height</span>
      <div role="group" aria-label="Track height, all tracks">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            data-testid={`arr-height-${p}`}
            aria-pressed={heights.all === p && !Object.keys(heights.per).length}
            title={`${p[0].toUpperCase()}${p.slice(1)} track height (all tracks)`}
            onClick={() => editHeights(setAllPreset(heights, p))}
          >
            {p === 'compact' ? 'S' : p === 'normal' ? 'M' : 'L'}
          </button>
        ))}
      </div>
      <span className="arr-height-label">Edit</span>
      <div role="radiogroup" aria-label="Edit mode" data-testid="arr-edit-mode">
        {EDIT_MODES.map((m) => (
          <Button
            key={m}
            kind="ghost"
            data-testid={`arr-edit-mode-${m}`}
            selected={editMode === m}
            title={EDIT_MODE_HINTS[m]}
            onClick={() => setEditMode(m)}
          >
            {EDIT_MODE_LABELS[m]}
          </Button>
        ))}
      </div>
      <Popover label="Arrangement options" trigger="More ▾">
        <div className="arr-more">
          <div role="group" aria-label="Ruler">
            <button type="button" data-testid="arr-ruler-bars" aria-pressed={mode === 'bars'} onClick={() => setMode('bars')}>
              Bars
            </button>
            <button type="button" data-testid="arr-ruler-seconds" aria-pressed={mode === 'seconds'} onClick={() => setMode('seconds')}>
              Seconds
            </button>
          </div>
          <label>
            Snap{' '}
            <select
              data-testid="arr-snap"
              value={selectValue}
              onChange={(e) => {
                if (!isSnapGrid(e.target.value)) return
                if (e.target.value === 'transients' && !transientsLabs) return
                setGrid(e.target.value)
                if (e.target.value === 'transients') {
                  const music = readMusic(getState().project.music)
                  if (music.status === 'ok') {
                    const ids = music.section.tracks.flatMap((t) => (t.clips ?? []).map((c) => c.id))
                    arrangementPrimeSnapTransients(music.section, ids, musicSampleRate())
                  }
                }
              }}
            >
              {grids.map((g) => (
                <option key={g} value={g}>
                  {snapGridLabel(g)}
                </option>
              ))}
            </select>
          </label>
          {editGroupsLabs ? (
            <div role="group" aria-label="Edit groups" data-testid="arr-edit-groups">
              <Button
                data-testid="arr-edit-group-link"
                title="Link tracks of the selected clips so move, trim, split, fade and delete apply together"
                onClick={() => {
                  const music = readMusic(getState().project.music)
                  if (music.status !== 'ok') return
                  const tracks = trackIdsForClips(music.section, musicSelection().clips)
                  linkTracksForEditGroup(tracks)
                  setGroupTick((n) => n + 1)
                }}
              >
                Link selected tracks
              </Button>
              <Button
                data-testid="arr-edit-group-clear"
                title="Clear session edit groups"
                onClick={() => {
                  clearEditGroups()
                  setGroupTick((n) => n + 1)
                }}
              >
                Clear edit groups
              </Button>
              <span className="arr-hint" data-testid="arr-edit-group-status">
                {groupCount ? `Edit group tracks: ${groupCount}` : 'No edit group'}
              </span>
            </div>
          ) : null}
          <div role="group" aria-label="Vertical zoom">
            <button type="button" data-testid="arr-vzoom-out" aria-label="Shorter tracks" title="Shorter tracks (Alt+Down)" onClick={() => editHeights(zoomHeights(heights, ids, 0.8))}>
              ↧
            </button>
            <button type="button" data-testid="arr-vzoom-in" aria-label="Taller tracks" title="Taller tracks (Alt+Up)" onClick={() => editHeights(zoomHeights(heights, ids, 1.25))}>
              ↥
            </button>
          </div>
          <div role="group" aria-label="Zoom">
            <button type="button" data-testid="arr-zoom-out" aria-label="Zoom out" onClick={() => zoomBy(0.8)} disabled={pps <= clampPps(0)}>
              −
            </button>
            <button type="button" data-testid="arr-zoom-in" aria-label="Zoom in" onClick={() => zoomBy(1.25)}>
              +
            </button>
          </div>
          <span className="arr-hint">
            Click the ruler to place the playhead · Shift-drag it for a loop · drag clip edges to trim · Edit mode: {EDIT_MODE_HINTS[editMode]}
          </span>
        </div>
      </Popover>
    </>
  )
}

/** Whole-edit overview row (toggle + strip) for standalone (non-combined) arrangement. */
export function ArrangementOverviewRow({
  overviewOn,
  setOverviewOn,
  overview
}: {
  overviewOn: boolean
  setOverviewOn: (v: boolean) => void
  overview: ReactNode
}): React.JSX.Element {
  return (
    <div className="tl-overview-row">
      <Button
        className="tl-overview-toggle"
        data-testid="arr-overview-toggle"
        aria-pressed={overviewOn}
        title={overviewOn ? 'Hide the whole-edit overview' : 'Show the whole-edit overview'}
        onClick={() => toggleArrangementOverview(overviewOn, setOverviewOn)}
      >
        Overview
      </Button>
      {overviewOn ? overview : null}
    </div>
  )
}

export function arrangementCornerLabel(
  linked: boolean,
  barSlot: HTMLElement | null,
  m: TempoMap | null,
  rangeStart: number,
  toolbar: ReactNode
): ReactNode {
  if (linked) return barSlot ? (m ? barBeatLabel(rangeStart, m) : '') : <div className="arr-corner-tools">{toolbar}</div>
  return m ? barBeatLabel(rangeStart, m) : ''
}

export function ArrangementRulerRows({
  sectionsInner,
  rulerInner,
  inSlot,
  clipRow,
  width,
  headerW,
  cornerLabel
}: {
  sectionsInner: ReactNode
  rulerInner: ReactNode
  inSlot: boolean
  clipRow: (inner: ReactNode, innerW: number) => React.JSX.Element
  width: number
  headerW: number
  cornerLabel: ReactNode
}): React.JSX.Element {
  const cornerTitle = typeof cornerLabel === 'string' && cornerLabel ? `Bar.beat at the left edge of the view: ${cornerLabel}` : undefined
  return (
    <>
      {sectionsInner ? (
        <div className="arr-row arr-section-row" data-testid="arr-sections" style={{ height: 18 }}>
          <div className="arr-head arr-head-corner" style={{ width: headerW }}>
            Sections
          </div>
          {inSlot ? clipRow(sectionsInner, width) : sectionsInner}
        </div>
      ) : null}
      <div className="arr-row arr-ruler-row" style={{ height: RULER_H }}>
        <div className="arr-head arr-head-corner" style={{ width: headerW }} title={cornerTitle}>
          {cornerLabel}
        </div>
        {inSlot ? clipRow(rulerInner, width) : rulerInner}
      </div>
    </>
  )
}

export function arrangementSectionsInner(
  section: MusicSection,
  sr: number,
  pps: number,
  width: number
): React.JSX.Element | null {
  if ((section.markers?.length ?? 0) === 0) return null
  return (
    <div className="arr-sections" style={{ width }}>
      {[...section.markers].sort((a, b) => a.sample - b.sample).map((mk, i, all) => {
        const next = all[i + 1]
        const left = sampleToPx(mk.sample, sr, pps)
        const w = next ? sampleToPx(next.sample - mk.sample, sr, pps) : Math.max(24, width - left)
        return (
          <div key={mk.id} className="arr-section" data-testid="arr-section" style={{ left, width: Math.max(2, w - 1), ['--sec' as string]: `var(${trackSlotVar(i)})` }} title={mk.name}>
            <span>{mk.name}</span>
          </div>
        )
      })}
    </div>
  )
}
