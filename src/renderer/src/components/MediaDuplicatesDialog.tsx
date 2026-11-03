import { useEffect, useMemo, useState } from 'react'
import type { Arrangement } from '../../../shared/montage/model'
import { defaultKeep, mergeRefusal, usedMediaIds } from '../../../shared/montage/mediaMerge'
import type { DupReason, MediaDupGroup } from '../../../shared/mediaDuplicates'
import { displayTitle } from '../../../shared/titles'
import type { MediaItem } from '../../../shared/types'
import { mergeDuplicatesNow } from '../store/mediaMerge'
import { Thumb } from './Thumb'

const REASON: Record<DupReason, { label: string; tip: string }> = {
  path: { label: 'Same file listed twice', tip: 'These entries point at the same file on disk.' },
  asset: { label: 'Same Library item', tip: 'These entries use the same Library item.' },
  content: { label: 'Identical content', tip: 'Different files (or copies) with exactly the same size and SHA-256.' }
}

const bytes = (n: number): string => (n >= 1 << 30 ? `${(n / (1 << 30)).toFixed(1)} GB` : n >= 1 << 20 ? `${(n / (1 << 20)).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`)

/**
 * Finds exact duplicates among the project's media and merges them: clips of the removed entries use the kept one.
 * Only the project's list changes; files on disk are never touched. One undo step per merge.
 */
export function MediaDuplicatesDialog({
  media,
  arrangement,
  getProject,
  onNotice,
  onClose
}: {
  media: MediaItem[]
  arrangement: Arrangement
  /** The current project (media + arrangement) for the merge rules. */
  getProject: () => { media: MediaItem[]; arrangement: Arrangement }
  onNotice: (m: string) => void
  onClose: () => void
}): React.JSX.Element {
  const [busy, setBusy] = useState(true)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [groups, setGroups] = useState<MediaDupGroup[] | null>(null)
  const [keep, setKeep] = useState<Record<number, string>>({})
  const [error, setError] = useState<string | null>(null)
  const byId = useMemo(() => new Map(media.map((m) => [m.id, m])), [media])
  const used = useMemo(() => usedMediaIds(arrangement), [arrangement])

  useEffect(() => window.api.library.onMediaDuplicateProgress(setProgress), [])
  useEffect(() => {
    let live = true
    const items = media.map((m) => ({ id: m.id, path: m.path, size: m.size, assetId: m.assetId, missing: m.missing }))
    window.api.library
      .findMediaDuplicates(items)
      .then((g) => live && setGroups(g))
      .catch(() => live && setError('The search failed. Nothing was changed.'))
      .finally(() => live && setBusy(false))
    return () => {
      live = false
      void window.api.library.cancelMediaDuplicates()
    }
    // The scan describes the list as it was when the dialog opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Entries that left the project since the scan drop out of the results.
  const shown = (groups ?? [])
    .map((g, i) => ({ g, i, members: g.ids.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : [])) }))
    .filter((x) => x.members.length > 1)
  const keptOf = (i: number, members: MediaItem[]): string => {
    const k = keep[i]
    return k && members.some((m) => m.id === k) ? k : defaultKeep(getProject(), members.map((m) => m.id))
  }
  const refusal = (members: MediaItem[], kept: string): string | null =>
    mergeRefusal(getProject(), { keep: kept, remove: members.filter((m) => m.id !== kept).map((m) => m.id) })

  const mergeSome = (which: typeof shown): void => {
    const todo = which.map(({ i, members }) => {
      const kept = keptOf(i, members)
      return { keep: kept, remove: members.filter((m) => m.id !== kept).map((m) => m.id) }
    })
    const r = mergeDuplicatesNow(todo)
    onNotice(r.message)
    if (r.ok) {
      const done = new Set(which.map((x) => x.i))
      setGroups((gs) => (gs ?? []).filter((_, i) => !done.has(i)))
    }
  }
  const mergeable = shown.filter(({ i, members }) => !refusal(members, keptOf(i, members)))
  const removable = mergeable.reduce((n, x) => n + x.members.length - 1, 0)

  return (
    <div className="modal-backdrop" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="modal lib-dup-modal" role="dialog" aria-modal="true" aria-labelledby="media-dup-title">
        <h2 id="media-dup-title">Remove duplicates</h2>
        <p className="muted small">
          Lists entries of this project's media that are the same file listed twice, the same Library item, or files with exactly the same content. Similar pictures are
          never merged. Merging makes every clip use the one you keep and takes the others off the list; your files are not deleted, and Undo restores the list.
        </p>
        {busy && (
          <div className="row small">
            {progress && progress.total > 0 ? (
              <>
                <progress max={progress.total} value={progress.done} aria-label="Reading files to compare" /> {bytes(progress.done)} of {bytes(progress.total)} read
              </>
            ) : (
              'Comparing…'
            )}
            <button className="link" title="Stop comparing. Nothing has been changed." onClick={() => void window.api.library.cancelMediaDuplicates()}>
              cancel
            </button>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {groups && (
          <div className="lib-dup-list">
            {shown.length === 0 ? (
              <p>No exact duplicates found.</p>
            ) : (
              <p>
                {shown.length.toLocaleString()} set{shown.length === 1 ? '' : 's'} of duplicates. Merging all removes {removable.toLocaleString()} entr{removable === 1 ? 'y' : 'ies'} from the list.
              </p>
            )}
            {shown.map(({ g, i, members }) => {
              const kept = keptOf(i, members)
              const why = refusal(members, kept)
              return (
                <div key={i} className="lib-dup-group">
                  <div className="row">
                    <strong title={REASON[g.reason].tip}>
                      {REASON[g.reason].label} · {members.length} entries
                    </strong>
                    <button className="primary" disabled={!!why} title={why ?? 'Keep the chosen entry and take the others off the list (one undo step)'} onClick={() => mergeSome([{ g, i, members }])}>
                      Merge
                    </button>
                  </div>
                  {why && <p className="muted small">{why}</p>}
                  <table className="lib-dup-table">
                    <tbody>
                      {members.map((m) => (
                        <tr key={m.id}>
                          <td>
                            <label className="check small">
                              <input type="radio" name={`mdup-${i}`} checked={kept === m.id} onChange={() => setKeep((k) => ({ ...k, [i]: m.id }))} title="Keep this entry" />
                              keep
                            </label>
                          </td>
                          <td style={{ width: 56 }}>
                            <Thumb file={m.path} kind={m.kind} missing={m.missing} />
                          </td>
                          <td>
                            {displayTitle(m)}
                            <div className="muted small" title={m.path}>
                              {m.path}
                            </div>
                          </td>
                          <td className="small">{m.size ? bytes(m.size) : ''}</td>
                          <td className="small muted">{used.has(m.id) ? 'in the timeline' : 'not used'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })}
          </div>
        )}
        <div className="row">
          <button
            className="primary"
            disabled={removable === 0}
            title={removable ? 'Merge every set, keeping the entry marked in each (one undo step)' : 'Nothing to merge'}
            onClick={() => mergeSome(mergeable)}
          >
            Remove exact duplicates
          </button>
          <button onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  )
}
