import { useEffect } from 'react'
import { MAIN_SEQUENCE_ID } from '../../../shared/montage/model'
import { setActiveSequence, useProjectState } from '../store/project'
import { Button } from '../ui/Button'
import { crumbs,hasParent, registerCompoundCommands, returnToParent, sayRefusal } from '../store/compoundNav'
import { registerMulticamCommands } from '../store/multicamNav'
import { addSequence, openableSequences, registerSequenceCommands, stepSequenceId } from '../store/sequenceNav'

/**
 * Sequence tabs (TL-sequence-tabs). Shown only when the project has more than one sequence, so a project
 * with just the main sequence looks exactly as before. Always registers the Ctrl K sequence commands
 * (New / Next / Previous sequence), which are the keyboard route to the same actions.
 */
export function SequenceTabs(): React.JSX.Element | null {
  const s = useProjectState()
  useEffect(() => registerSequenceCommands(), [])
  useEffect(() => registerCompoundCommands(), [])
  useEffect(() => registerMulticamCommands(), [])
  const list = openableSequences(s.canonical)
  if (list.length < 2) return null
  const active = s.activeSequence ?? MAIN_SEQUENCE_ID
  const go = (id: string): void => setActiveSequence(id)
  const trail = hasParent(s.canonical, active) ? crumbs(s.canonical, active) : []
  return (
    <>
      {trail.length > 1 && (
        <nav className="tl-seq-crumbs" aria-label="Compound clip path">
          <Button kind="ghost" className="tl-seq-crumb-up" title="Back to the parent sequence (selects the compound clip)" onClick={() => sayRefusal(returnToParent())}>
            ◂ Parent
          </Button>
          {trail.map((c, i) => (
            <span key={c.id} className="tl-seq-crumb" aria-current={i === trail.length - 1 ? 'location' : undefined}>
              {i > 0 && <span aria-hidden="true"> › </span>}
              {c.name}
            </span>
          ))}
        </nav>
      )}
      <div
      className="tl-seq-tabs"
      role="tablist"
      aria-label="Sequences"
      onKeyDown={(e) => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (!step) return
        e.preventDefault()
        go(stepSequenceId(s.canonical, active, step))
      }}
    >
      {list.map((q) => (
        <button
          key={q.id}
          type="button"
          role="tab"
          className="tl-seq-tab"
          aria-selected={q.id === active}
          tabIndex={q.id === active ? 0 : -1}
          title={q.name}
          onClick={() => go(q.id)}
        >
          {q.name}
        </button>
      ))}
      <button type="button" className="tl-seq-add" aria-label="New sequence" title="New sequence" onClick={() => void addSequence()}>
        +
      </button>
    </div>
    </>
  )
}
