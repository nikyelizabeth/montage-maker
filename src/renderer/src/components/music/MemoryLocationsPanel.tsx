/**
 * Memory locations panel: add, rename, recall and filter markers / memory locations.
 * Opens from Ctrl K › Memory locations… or the Mixer Tools button.
 */
import { useMemo, useState } from 'react'
import type { MusicSection } from '../../../../shared/music/model'
import { addMemoryLocationCommand, filterLocations, nextMemoryName, type LocationFilter } from '../../../../shared/music/memoryLocations'
import { musicCommand } from '../../store/musicEdits'
import { locateMusic, musicPlayhead } from '../../store/musicTransport'
import { Button, Dialog, ListRow, SegmentedControl, TextField } from '../../ui'
import './memoryLocations.css'

export function MemoryLocationsPanel({ section, onClose }: { section: MusicSection; onClose: () => void }): React.JSX.Element {
  const [filter, setFilter] = useState<LocationFilter>('all')
  const [selected, setSelected] = useState<string | null>(null)
  const [rename, setRename] = useState('')
  const [why, setWhy] = useState<string | null>(null)
  const rows = useMemo(() => filterLocations(section.markers ?? [], filter), [section.markers, filter])
  const current = rows.find((m) => m.id === selected) ?? null

  const pick = (id: string, name: string): void => {
    setSelected(id)
    setRename(name)
    setWhy(null)
  }

  const addAtPlayhead = (): void => {
    const name = nextMemoryName(section.markers ?? [])
    const id = crypto.randomUUID()
    const err = musicCommand(addMemoryLocationCommand(id, musicPlayhead(), name))
    setWhy(err)
    if (!err) pick(id, name)
  }

  const applyRename = (): void => {
    if (!current) return
    const name = rename.trim()
    if (!name || name === current.name) return
    setWhy(musicCommand({ op: 'renameMarker', id: current.id, name }))
  }

  const recall = (): void => {
    if (!current) return
    void locateMusic(current.sample)
  }

  const remove = (): void => {
    if (!current) return
    const err = musicCommand({ op: 'removeMarker', id: current.id })
    setWhy(err)
    if (!err) {
      setSelected(null)
      setRename('')
    }
  }

  return (
    <Dialog title="Memory locations" onClose={onClose} width={420}>
      <div className="mem-loc" data-testid="memory-locations-panel">
        <SegmentedControl<LocationFilter>
          label="Filter locations"
          value={filter}
          onChange={setFilter}
          items={[
            { id: 'all', label: 'All', testId: 'memory-filter-all' },
            { id: 'memory', label: 'Memory', testId: 'memory-filter-memory' },
            { id: 'marker', label: 'Markers', testId: 'memory-filter-marker' },
          ]}
        />
        <div className="mem-loc-list" role="listbox" aria-label="Locations" data-testid="memory-locations-list">
          {rows.length === 0 ? (
            <p className="mem-loc-empty muted small">No locations yet. Add one at the playhead.</p>
          ) : (
            rows.map((m) => (
              <ListRow
                key={m.id}
                selected={m.id === selected}
                current={m.id === selected}
                className="mem-loc-row"
                title={`${m.name} (${m.kind === 'memory' ? 'Memory' : 'Marker'})`}
                onClick={() => pick(m.id, m.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { e.preventDefault(); pick(m.id, m.name); void locateMusic(m.sample) }
                }}
              >
                <span
                  data-testid="memory-location-row"
                  data-kind={m.kind === 'memory' ? 'memory' : 'marker'}
                  onDoubleClick={() => { pick(m.id, m.name); void locateMusic(m.sample) }}
                >
                  {m.name}
                  {' · '}
                  <span className="muted small">{m.kind === 'memory' ? 'Memory' : 'Marker'}</span>
                </span>
              </ListRow>
            ))
          )}
        </div>
        <div className="mem-loc-actions" role="group" aria-label="Location actions">
          <Button data-testid="memory-add" onClick={addAtPlayhead}>Add at playhead</Button>
          <Button data-testid="memory-recall" disabled={!current} onClick={recall}>Recall</Button>
          <Button data-testid="memory-remove" disabled={!current} onClick={remove}>Remove</Button>
        </div>
        {current ? (
          <TextField
            label="Name"
            value={rename}
            onChange={setRename}
            onBlur={applyRename}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyRename() } }}
            data-testid="memory-rename"
          />
        ) : null}
        {why ? <p className="small" role="status" data-testid="memory-why">{why}</p> : null}
      </div>
    </Dialog>
  )
}
