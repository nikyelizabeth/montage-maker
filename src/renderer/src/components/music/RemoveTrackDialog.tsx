import React from 'react'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { cancelPendingRemoveTrack, confirmPendingRemoveTrack, usePendingRemoveTrack, type PendingRemoveTrack } from '../../store/musicRemoveTrack'

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** The sentence the confirm shows; names how many tracks / sends / clips the delete touches. */
export function removeTrackMessage(p: PendingRemoveTrack): string {
  const parts: string[] = []
  if (p.kind === 'bus') parts.push(p.routedTracks > 0 ? `${plural(p.routedTracks, 'track plays', 'tracks play')} into this group; they go back to the master output.` : 'No track plays into this group.')
  if (p.kind === 'aux') parts.push(p.sends > 0 ? `${plural(p.sends, 'send goes', 'sends go')} to this return; they are removed.` : 'No track sends to this return.')
  if (p.clips > 0) parts.push(`This track has ${plural(p.clips, 'clip', 'clips')}; they are removed from the arrangement (the audio files stay).`)
  parts.push('Undo brings it back with its routing and sends.')
  return parts.join(' ')
}

/** Confirm for Delete track. Rendered by the arrangement and by the stand-alone mixer (one is mounted at a time). */
export function RemoveTrackDialog({ onRefused }: { onRefused?: (why: string) => void }): React.JSX.Element | null {
  const pending = usePendingRemoveTrack()
  if (!pending) return null
  const what = pending.kind === 'bus' ? 'group track' : pending.kind === 'aux' ? 'return track' : 'track'
  return (
    <Dialog
      title={`Delete “${pending.name}”?`}
      size="S"
      icon="warn"
      danger={{ object: pending.name }}
      onClose={cancelPendingRemoveTrack}
      actions={
        <>
          <Button autoFocus data-testid="arr-delete-track-cancel" onClick={cancelPendingRemoveTrack}>Cancel</Button>
          <Button kind="danger" data-testid="arr-delete-track-confirm" onClick={() => { const why = confirmPendingRemoveTrack(); if (why) onRefused?.(why) }}>
            {`Delete ${what}`}
          </Button>
        </>
      }
    >
      <p data-testid="arr-delete-track-msg">{removeTrackMessage(pending)}</p>
    </Dialog>
  )
}
