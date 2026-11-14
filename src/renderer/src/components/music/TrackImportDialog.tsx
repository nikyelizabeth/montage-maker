import { useMemo, useState } from 'react'
import {
  IMPORT_TRACKS_LABEL,
  TRACK_TRANSFER_LABS_ID,
  planTrackImport,
  type MediaCopyPlanItem,
  type TrackTransferBundle
} from '../../../../shared/music/trackTransfer'
import type { MusicCommand, MusicSection } from '../../../../shared/music/model'
import { Button, Checkbox, Dialog, Notice } from '../../ui'
import { labsFlagEnabled } from '../LabsSettingsSection'

export { TRACK_TRANSFER_LABS_ID }

export interface TrackImportDialogProps {
  /** Destination music section (current project). */
  dest: MusicSection
  /** Bundle already extracted from the source project (ids not yet remapped). */
  bundle: TrackTransferBundle
  /** Warnings from extract / read (shown above the track list). */
  sourceWarnings?: readonly string[]
  onClose: () => void
  /**
   * One undo step: the batch from planTrackImport.
   * Caller runs media copy (main) before apply when mediaCopy is non-empty.
   */
  onApply: (command: MusicCommand, mediaCopy: MediaCopyPlanItem[]) => void
  /** Test / harness override; production uses Labs localStorage. */
  labsEnabled?: boolean
  newId?: () => string
}

let idSeq = 0
function defaultNewId(): string {
  idSeq += 1
  return `tt-${Date.now().toString(36)}-${idSeq}`
}

/**
 * Labs Track import dialog: pick which bundled tracks to bring into the current
 * project. Shared ui/ only. Returns null when Labs is off. Arrangement mounts
 * this after reading a source project (wire follow-up).
 */
export function TrackImportDialog({
  dest,
  bundle,
  sourceWarnings = [],
  onClose,
  onApply,
  labsEnabled,
  newId = defaultNewId
}: TrackImportDialogProps): React.JSX.Element | null {
  const enabled = labsEnabled ?? labsFlagEnabled(TRACK_TRANSFER_LABS_ID)
  const [selected, setSelected] = useState<Set<string>>(() => new Set(bundle.tracks.map((t) => t.id)))

  const filteredBundle = useMemo((): TrackTransferBundle => {
    if (selected.size === bundle.tracks.length) return bundle
    const keep = selected
    const tracks = bundle.tracks.filter((t) => keep.has(t.id))
    const sourceIds = new Set<string>()
    for (const t of tracks) {
      for (const c of t.clips ?? []) {
        if (c.media.kind === 'music') sourceIds.add(c.media.id)
      }
    }
    return {
      ...bundle,
      tracks,
      sources: bundle.sources.filter((s) => sourceIds.has(s.id)),
      mediaCopy: bundle.mediaCopy.filter((m) => sourceIds.has(m.sourceId)),
      midiClips: bundle.midiClips.filter((c) => keep.has(c.trackId)),
      automation: bundle.automation.filter((c) => keep.has(c.target)),
      pluginSlotsByTrack: Object.fromEntries(Object.entries(bundle.pluginSlotsByTrack).filter(([id]) => keep.has(id)))
    }
  }, [bundle, selected])

  const plan = useMemo(() => {
    if (selected.size === 0) return { ok: false as const, reason: 'select at least one track' }
    return planTrackImport(dest, filteredBundle, newId)
  }, [dest, filteredBundle, newId, selected.size])

  if (!enabled) return null

  const warnings = [...sourceWarnings, ...(plan.ok ? plan.warnings : [])]
  const canApply = plan.ok && selected.size > 0

  const toggle = (id: string, on: boolean): void => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  return (
    <Dialog
      title="Import tracks"
      onClose={onClose}
      size="L"
      className="track-import-dialog"
      actions={
        <>
          <Button onClick={onClose} data-testid="track-import-cancel">
            Cancel
          </Button>
          <Button
            kind="primary"
            disabled={!canApply}
            data-testid="track-import-apply"
            onClick={() => {
              if (!plan.ok) return
              onApply(plan.command, plan.mediaCopy)
              onClose()
            }}
          >
            {IMPORT_TRACKS_LABEL}
          </Button>
        </>
      }
    >
      <div className="track-import-dialog__body" data-testid="track-import-dialog">
        <p className="track-import-dialog__lead">
          Choose tracks to bring into this project. Clips, inserts, plugins, sends and automation come with them as one
          undo step. Encrypted media stays encrypted.
        </p>

        {warnings.length > 0 ? (
          <Notice tone="neutral" testId="track-import-warnings">
            <ul>
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </Notice>
        ) : null}

        {!plan.ok ? (
          <Notice tone="warn" testId="track-import-error">
            {plan.reason}
          </Notice>
        ) : null}

        <ul className="track-import-dialog__list" data-testid="track-import-list">
          {bundle.tracks.map((t) => (
            <li key={t.id}>
              <Checkbox
                checked={selected.has(t.id)}
                onChange={(on) => toggle(t.id, on)}
                testId={`track-import-row-${t.id}`}
                label={`${t.name} (${t.type})`}
              />
            </li>
          ))}
        </ul>

        {plan.ok ? (
          <p className="track-import-dialog__status" role="status" data-testid="track-import-status">
            {plan.tracksAdded} track{plan.tracksAdded === 1 ? '' : 's'} · {plan.mediaCopy.length} media file
            {plan.mediaCopy.length === 1 ? '' : 's'} to copy
          </p>
        ) : null}
      </div>
    </Dialog>
  )
}
