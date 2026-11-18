import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { TrackPreset, TrackPresetKind } from '../../../../shared/music/trackPresets'
import { applyTrackPreset, deleteTrackPreset, saveTrackPreset, useTrackPresets } from '../../store/trackPresets'
import { Button, Dialog, ListRow, Notice, RadioGroup, TextField } from '../../ui'

const KIND_LABEL: Record<TrackPresetKind, string> = { strip: 'Strip', track: 'Track' }

/**
 * R12b: save a mixer strip or a whole track as a named preset, or recall a preset on an existing or a new track. Every apply is
 * ONE undo step. A preset with an existing name is replaced only after the user confirms; a preset is deleted only after the
 * user confirms. Nothing here names a path: presets live in the profile's store (encrypted with the profile).
 */
export function TrackPresetDialog(props: { mode: 'save' | 'apply'; trackId?: string; trackName?: string; onClose: () => void }): React.JSX.Element {
  // Portalled: the strip menu that opens it closes (and unmounts its children) when the click lands outside it.
  return createPortal(<TrackPresetDialogBody {...props} />, document.body)
}

function TrackPresetDialogBody({ mode, trackId, trackName, onClose }: { mode: 'save' | 'apply'; trackId?: string; trackName?: string; onClose: () => void }): React.JSX.Element {
  const { presets, state, reload } = useTrackPresets()
  const [name, setName] = useState(trackName ?? '')
  const [kind, setKind] = useState<TrackPresetKind>('strip')
  const [why, setWhy] = useState<string | null>(null)
  const [replace, setReplace] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const sorted = [...presets].sort((a, b) => a.name.localeCompare(b.name))
  const chosen: TrackPreset | undefined = sorted.find((p) => p.id === picked)

  const save = async (overwrite: boolean): Promise<void> => {
    if (!trackId) return
    const r = await saveTrackPreset(trackId, name, kind, overwrite)
    if (!r) { reload(); onClose(); return }
    setReplace(r.exists === true)
    setWhy(r.exists ? null : r.reason)
  }
  const apply = (target: { trackId: string } | { newName: string }): void => {
    if (!chosen) return
    const r = applyTrackPreset(chosen, target)
    if ('error' in r) { setWhy(r.error); return }
    if (r.skipped.length) { setNote(`Applied. Not applied: ${r.skipped.join('; ')}.`); return }
    onClose()
  }

  if (mode === 'save') {
    return (
      <Dialog title={`Save ${trackName ?? 'track'} as a preset`} onClose={onClose} size="S"
        actions={<>
          <Button onClick={onClose}>Cancel</Button>
          {replace
            ? <Button kind="primary" data-testid="track-preset-replace" onClick={() => void save(true)}>Replace preset</Button>
            : <Button kind="primary" data-testid="track-preset-save" disabled={name.trim().length === 0 || !trackId} onClick={() => void save(false)}>Save preset</Button>}
        </>}>
        <TextField label="Preset name" value={name} maxLength={100} data-testid="track-preset-name" onChange={(v) => { setName(v); setReplace(false); setWhy(null) }} />
        <RadioGroup label="What to save" value={kind} onChange={(k) => { setKind(k); setReplace(false) }}
          options={[{ value: 'strip', label: 'Strip only: fader, pan, effects, plugins, sends, output' }, { value: 'track', label: 'Whole track: strip and instrument' }]} />
        {replace ? <Notice tone="warn">A preset with this name already exists. Replace it?</Notice> : null}
        {why ? <Notice tone="warn">{why}</Notice> : null}
      </Dialog>
    )
  }

  return (
    <Dialog title="Track presets" onClose={onClose} size="M"
      actions={<>
        <Button onClick={onClose}>Close</Button>
        {chosen && !confirmDelete ? <Button data-testid="track-preset-delete" onClick={() => setConfirmDelete(true)}>Delete…</Button> : null}
        {chosen && confirmDelete ? <Button tone="danger" data-testid="track-preset-delete-confirm" onClick={() => void deleteTrackPreset(chosen.id).then((e) => { setConfirmDelete(false); setPicked(null); if (e) setWhy(e); else reload() })}>Delete “{chosen.name}”</Button> : null}
        {chosen && trackId ? <Button kind="primary" data-testid="track-preset-apply" onClick={() => apply({ trackId })}>Apply to {trackName ?? 'track'}</Button> : null}
        <Button kind={trackId ? 'secondary' : 'primary'} data-testid="track-preset-new" disabled={!chosen} onClick={() => apply({ newName: chosen?.name ?? 'Track' })}>New track from preset</Button>
      </>}>
      {state === 'locked' ? <Notice tone="warn">Unlock Montage Mirage to see your presets.</Notice> : null}
      {state === 'damaged' ? <Notice tone="warn">The preset file could not be read. It was kept unchanged.</Notice> : null}
      {sorted.length === 0 && state !== 'locked' ? <Notice tone="neutral">No presets yet. Use “Save as preset…” on a mixer strip.</Notice> : null}
      <div role="list" aria-label="Track presets" data-testid="track-preset-list">
        {sorted.map((p) => (
          <ListRow key={p.id} selected={p.id === picked} onClick={() => { setPicked(p.id); setConfirmDelete(false); setNote(null); setWhy(null) }}>
            {p.name} · {KIND_LABEL[p.kind]}
          </ListRow>
        ))}
      </div>
      {note ? <Notice tone="neutral">{note}</Notice> : null}
      {why ? <Notice tone="warn">{why}</Notice> : null}
    </Dialog>
  )
}
