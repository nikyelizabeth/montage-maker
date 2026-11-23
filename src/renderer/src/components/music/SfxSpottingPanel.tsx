import { useEffect, useMemo, useState } from 'react'
import { DEFAULT_QUERY, queryAssets, type AssetView } from '../../../../shared/library'
import { markerTime, sortedMarkers } from '../../../../shared/montage/markers'
import { onlineSearchAllowed, SFX_PERMISSIVE_LICENSES, checkSfxLicense, type SfxFilter } from '../../../../shared/music/sfxSpotting'
import { registerCommands } from '../../store/commands'
import { useLibrary, useLibraryUnavailable } from '../../store/library'
import { useProjectState } from '../../store/project'
import { assetAreaUnlocked, placeSfxFromLibrary, removeSfxPlacement, saveSfxLicense } from '../../store/sfxSpotting'
import { Button, Dialog, Popover, Select, Switch, TextField } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

/**
 * POST-SFXb spotting panel (Ctrl K › Spot sound effects…, Labs: SFX spotting). Pick a marker, search the LOCAL Library, and place a
 * sound that has a permissive or user-owned licence recorded; anything else is refused with the reason. Placement is data only
 * (`sfx.place`, one undo step). The online switch is off by default, hidden while locked or in a decoy session, and in this build
 * only gates a stub: nothing is sent anywhere, and a protected project never offers marker text as a query.
 */
export const SFX_LABS_ID = 'labs.sfxSpotting'
const FILTER_OPTIONS: { value: SfxFilter; label: string }[] = [
  { value: 'any', label: 'Any licence' },
  { value: 'usable', label: 'Can be placed' },
  { value: 'unknown', label: 'Licence missing or not allowed' }
]
const LICENSE_OPTIONS = [{ value: '', label: 'Not recorded' }, ...SFX_PERMISSIVE_LICENSES.map((l) => ({ value: l as string, label: l }))]

export function SfxSpottingHost(): React.JSX.Element | null {
  const [open, setOpen] = useState(false)
  useEffect(
    () =>
      registerCommands({
        'music.sfxSpotting': {
          run: () => {
            if (!labsFlagEnabled(SFX_LABS_ID)) {
              window.dispatchEvent(new CustomEvent('mm-notice', { detail: 'Enable SFX spotting in Settings → Labs first.' }))
              return
            }
            setOpen(true)
          }
        }
      }),
    []
  )
  return open ? <SfxSpottingPanel onClose={() => setOpen(false)} /> : null
}

export function SfxSpottingPanel({ onClose }: { onClose: () => void }): React.JSX.Element {
  const state = useProjectState()
  const arrangement = state.project.arrangement
  const snap = useLibrary()
  const unavailable = useLibraryUnavailable()
  const markers = useMemo(() => sortedMarkers(arrangement.markers ?? []), [arrangement.markers])
  const links = arrangement.sfxLinks ?? []
  const [markerId, setMarkerId] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [filter, setFilter] = useState<SfxFilter>('any')
  const [assetId, setAssetId] = useState<string | null>(null)
  const [online, setOnline] = useState(false)
  const [note, setNote] = useState('')
  const marker = markers.find((m) => m.id === markerId) ?? null
  const gate = onlineSearchAllowed({ optIn: online, locked: !snap && !unavailable, decoy: unavailable })
  const gateVisible = !!snap && !unavailable

  const results: AssetView[] = useMemo(() => {
    if (!snap) return []
    const found = queryAssets(snap, { ...DEFAULT_QUERY, words: text, kinds: ['audio'], sfx: filter }).filter((a) => a.kind === 'audio')
    return found.slice(0, 200)
  }, [snap, text, filter])
  const asset = results.find((a) => a.id === assetId) ?? snap?.assets.find((a) => a.id === assetId) ?? null

  const place = (): void => {
    if (!marker) return setNote('Pick a marker first.')
    setNote(placeSfxFromLibrary(marker.id, asset ?? undefined, asset ? assetAreaUnlocked(asset, snap) : false) ?? '')
  }
  const onListKey = (e: React.KeyboardEvent, ids: string[], cur: string | null, set: (id: string) => void): void => {
    const i = cur ? ids.indexOf(cur) : -1
    if (e.key === 'ArrowDown' && i < ids.length - 1) { e.preventDefault(); set(ids[i + 1]) }
    else if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); set(ids[i - 1]) }
  }

  return (
    <Dialog title="Spot sound effects" size="L" onClose={onClose} className="sfx-dialog" actions={<Button data-testid="sfx-close" onClick={onClose}>Close</Button>}>
      <div className="sfx-body">
        <div className="sfx-toolbar">
          <Popover label="About spotting sound effects" trigger="i" testId="sfx-info">
            <p className="ui-hint">Pick a marker, find a sound in your Library and place it. Only sounds with a recorded permissive or user-owned licence can be placed; the licence and credit text are kept with the placement and added to a new credits roll. Placing changes only this project, never the sound file. Online search is off until you turn it on.</p>
          </Popover>
        </div>
        {markers.length === 0 ? (
          <p className="ui-hint" data-testid="sfx-empty-markers">No markers yet. Add one with M on the timeline where a sound should start.</p>
        ) : (
          <ul className="sfx-list" role="listbox" aria-label="Markers" tabIndex={0} onKeyDown={(e) => onListKey(e, markers.map((m) => m.id), markerId, setMarkerId)} data-testid="sfx-markers">
            {markers.map((m) => {
              const link = links.find((l) => l.markerId === m.id)
              return (
                <li key={m.id} role="option" aria-selected={m.id === markerId} className={m.id === markerId ? 'sfx-row is-selected' : 'sfx-row'} onClick={() => setMarkerId(m.id)}>
                  <span className="sfx-tc">{markerTime(m.t)}</span>
                  <span className="sfx-name">{m.name || 'Marker'}</span>
                  {link ? (
                    <span className="sfx-placed">
                      {snap?.assets.find((a) => a.id === link.assetId)?.title ?? 'Placed sound'}
                      <Button kind="secondary" onClick={() => setNote(removeSfxPlacement(link.id) ?? '')} title="Remove this placed sound (the Library sound stays)" data-testid={`sfx-remove-${link.id}`}>Remove</Button>
                    </span>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
        <div className="sfx-search">
          <TextField label="Search your Library" value={text} onChange={setText} maxLength={80} data-testid="sfx-search" />
          <Select label="Show" value={filter} options={FILTER_OPTIONS} onChange={(v) => setFilter(v as SfxFilter)} testId="sfx-filter" />
        </div>
        {!snap ? (
          <p className="ui-hint" data-testid="sfx-no-library">{unavailable ? 'The Library is not available in this session.' : 'Loading the Library…'}</p>
        ) : results.length === 0 ? (
          <p className="ui-hint" data-testid="sfx-empty-results">No sounds match. Import audio into the Library, or change the search or filter.</p>
        ) : (
          <ul className="sfx-list" role="listbox" aria-label="Library sounds" tabIndex={0} onKeyDown={(e) => onListKey(e, results.map((a) => a.id), assetId, setAssetId)} data-testid="sfx-results">
            {results.map((a) => (
              <li key={a.id} role="option" aria-selected={a.id === assetId} className={a.id === assetId ? 'sfx-row is-selected' : 'sfx-row'} onClick={() => setAssetId(a.id)}>
                <span className="sfx-name">{a.title ?? a.originalName}</span>
                <span className="sfx-license">{checkSfxLicense(a.sfx).ok ? a.sfx!.license : a.sfx ? `${a.sfx.license} (not allowed)` : 'no licence recorded'}</span>
              </li>
            ))}
          </ul>
        )}
        {asset ? <LicenseEditor key={asset.id} asset={asset} onNote={setNote} /> : null}
        <div className="sfx-actions">
          <Button kind="primary" onClick={place} disabled={!marker || !asset} data-testid="sfx-place" title="Place the selected sound at the selected marker">Place at marker</Button>
          {gateVisible ? (
            <>
              <Switch label="Search online" checked={online} onChange={setOnline} testId="sfx-online" title="Off by default. In this build it only enables a stub; nothing is sent." />
              {gate.allowed ? <p className="ui-hint" data-testid="sfx-online-stub">Online search is not available in this build. Nothing is sent.</p> : null}
            </>
          ) : null}
        </div>
        {note ? <p className="ui-hint ui-tone-error" role="alert" data-testid="sfx-error">{note}</p> : null}
      </div>
    </Dialog>
  )
}

function LicenseEditor({ asset, onNote }: { asset: AssetView; onNote: (s: string) => void }): React.JSX.Element {
  const [license, setLicense] = useState(asset.sfx?.license ?? '')
  const [attribution, setAttribution] = useState(asset.sfx?.attribution ?? '')
  const save = async (): Promise<void> => {
    onNote((await saveSfxLicense(asset, license, attribution)) ?? '')
  }
  return (
    <div className="sfx-editor" role="group" aria-label="Licence of the selected sound" data-testid="sfx-editor">
      <Select label="Licence" value={license} options={LICENSE_OPTIONS} onChange={setLicense} testId="sfx-license" />
      <TextField label="Credit text (needed for CC BY, MIT, BSD, Apache)" value={attribution} onChange={setAttribution} maxLength={500} data-testid="sfx-attribution" />
      <Button onClick={() => void save()} data-testid="sfx-save-license" title="Record this licence on the Library item">Save licence</Button>
    </div>
  )
}
