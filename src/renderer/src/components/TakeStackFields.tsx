import { useEffect, useMemo, useState } from 'react'
import { isProtectedPath } from '../../../shared/library'
import type { ClipInstance } from '../../../shared/montage/model'
import { recognizeTakeGroups, stackRefusal, stackView, TAKE_RECOGNITION_LIMIT, type TakeGroup } from '../../../shared/montage/takeStacks'
import { displayTitle } from '../../../shared/titles'
import type { MediaItem } from '../../../shared/types'
import { confirmStackOnSelected, splitTakeOnSelected, stackGroupOnSelected, swapTakeOnSelected } from '../store/clipEdits'
import { registerCommands } from '../store/commands'
import { Button } from '../ui/Button'

/** Most suggested groups listed at once (recognition itself looks at up to TAKE_RECOGNITION_LIMIT library items). */
const MAX_SUGGESTIONS = 5

const isProt = (items: readonly MediaItem[]) => {
  const ids = new Set(items.filter((m) => isProtectedPath(m.path)).map((m) => m.id))
  return (id: string): boolean => ids.has(id)
}

function useSuggestions(items: readonly MediaItem[]): TakeGroup[] {
  return useMemo(() => recognizeTakeGroups(items, isProt(items)), [items])
}

/** Held commands for take stacks (Ctrl K); mounted with the clip inspector so they work while the section is closed. */
export function useTakeStackCommands(clips: readonly ClipInstance[], items: readonly MediaItem[]): void {
  const suggestions = useSuggestions(items)
  useEffect(() => {
    if (clips.length !== 1) return
    const c = clips[0]
    return registerCommands({
      'takeStack.stackSuggested': {
        run: () => {
          const g = suggestions.find((x) => x.ids.includes(c.sourceId ?? ''))
          if (g) stackGroupOnSelected(g)
        }
      },
      'takeStack.confirm': { run: () => void confirmStackOnSelected() }
    })
  }, [clips, suggestions])
}

/** Take stacks (CA-take-stacks-ui): suggested groups, the clip's stacked takes (swap / split), confirm. Library items are never removed. */
export function TakeStackFields({ clips, items }: { clips: ClipInstance[]; items: MediaItem[] }): React.JSX.Element {
  const [note, setNote] = useState<string | null>(null)
  const suggestions = useSuggestions(items)
  const clip = clips.length === 1 ? clips[0] : null
  const byId = useMemo(() => new Map(items.map((m) => [m.id, m])), [items])
  const label = (id: string | null): string => (id && byId.get(id) ? displayTitle(byId.get(id)) : 'Missing media')
  const view = clip ? stackView(clip) : null
  const shown = suggestions.filter((g) => !clip || g.ids.includes(clip.sourceId ?? '') || !clip.sourceId).slice(0, MAX_SUGGESTIONS)

  const stack = (g: TakeGroup): void => {
    const refusal = clip ? stackRefusal(clip, g.ids, isProt(items)) : null
    if (refusal) return setNote(refusal)
    const n = stackGroupOnSelected(g)
    setNote(n ? `Stacked ${n} take${n === 1 ? '' : 's'}. Originals stay in the library.` : 'Those takes are already on this clip.')
  }

  if (!clip) return <p className="muted small">Select one clip to stack takes on it.</p>

  return (
    <div className="inspector-fieldset" data-testid="take-stack">
      {view && (
        <>
          {/* Close action and assurance first so they stay in view at small window sizes. */}
          <div className="row">
            <span className="value">{`Showing: ${label(view.active.sourceId)}`}</span>
            <Button onClick={() => setNote(`Stack closed. ${confirmStackOnSelected() ? 'The other takes stay in the library.' : ''}`)} title="Keep the shown take and close the stack (undo brings it back)">
              Confirm take
            </Button>
          </div>
          <p className="muted small">Originals stay in the library.</p>
          {note && <p className="muted small" data-testid="take-stack-note">{note}</p>}
          {view.others.map((a) => (
            <div className="row" key={a.id}>
              <span className="value">{label(a.sourceId)}</span>
              <Button kind="ghost" onClick={() => setNote(swapTakeOnSelected(a.id) ? null : 'Could not swap that take.')} title="Show this take on the clip (undo restores)">
                Swap
              </Button>
              <Button
                kind="ghost"
                onClick={() => setNote(splitTakeOnSelected(a.id) ? 'Take moved to its own lane.' : 'No free lane below this clip to place the take.')}
                title="Move this take to its own clip in the next free lane, same timing"
              >
                Split
              </Button>
            </div>
          ))}
        </>
      )}
      {shown.length === 0 ? (
        <p className="muted small">No take groups found (same name and similar length{items.length > TAKE_RECOGNITION_LIMIT ? `; only the first ${TAKE_RECOGNITION_LIMIT.toLocaleString()} library items are checked` : ''}).</p>
      ) : (
        shown.map((g) => (
          <div className="row" key={g.stem + g.ids.join()}>
            <span className="value" title={g.reason}>{`${g.stem} · ${g.ids.length} takes`}</span>
            <Button onClick={() => stack(g)} title={`${g.reason}. Stacks them behind the clip; the originals stay in the library.`}>
              Stack
            </Button>
          </div>
        ))
      )}
      {!view && note && <p className="muted small" data-testid="take-stack-note">{note}</p>}
    </div>
  )
}
