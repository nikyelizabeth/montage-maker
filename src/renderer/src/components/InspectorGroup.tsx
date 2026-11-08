import { createContext, useContext, useState } from 'react'
import { useInspectorKindValue } from '../store/inspectorKind'

/** True inside the Inspector: long sections group their controls in collapsible groups there (UI-7d), and stay flat elsewhere (Quick Mode). */
export const InInspector = createContext(false)

/**
 * A collapsible group inside an Inspector section. Everything stays in the page (a closed group is only folded), so no
 * control is lost; which groups start open depends on what is selected (`openFor`), and a change of selection resets it.
 */
export function InspectorGroup({ title, hint, openFor, heading, children }: { title: string; hint?: string; openFor: readonly string[]; /** Outside the Inspector, show the title as a heading (it was one before grouping). */ heading?: boolean; children: React.ReactNode }): React.JSX.Element {
  const inside = useContext(InInspector)
  const kind = useInspectorKindValue()
  if (!inside)
    return (
      <>
        {heading && <h3>{title}</h3>}
        {children}
      </>
    )
  return (
    <GroupBody key={kind} title={title} hint={hint} initial={openFor.includes(kind)}>
      {children}
    </GroupBody>
  )
}

const MEMORY_PREFIX = 'mm.inspectorGroup.'

/** What the user chose last for a group (open/closed), or undefined when they never toggled it. Per user: the renderer's own storage. */
function remembered(title: string): boolean | undefined {
  try {
    const v = localStorage.getItem(MEMORY_PREFIX + title)
    return v === '1' ? true : v === '0' ? false : undefined
  } catch {
    return undefined
  }
}

function GroupBody({ title, hint, initial, children }: { title: string; hint?: string; initial: boolean; children: React.ReactNode }): React.JSX.Element {
  const [open, setOpen] = useState(() => remembered(title) ?? initial)
  return (
    <details
      className="inspector-group"
      open={open}
      onToggle={(e) => {
        const now = (e.currentTarget as HTMLDetailsElement).open
        if (now === open) return // the toggle event that follows a render is not a choice
        setOpen(now)
        try {
          localStorage.setItem(MEMORY_PREFIX + title, now ? '1' : '0')
        } catch {
          /* storage unavailable: the choice lasts until the selection changes */
        }
      }}
    >
      <summary title={hint}>{title}</summary>
      {children}
    </details>
  )
}
