import { useCallback, useEffect, useRef, useState } from 'react'
import { useMenuDismiss, type MenuDismissReason } from './useMenuDismiss'

type Props = {
  className?: string
  summaryClassName?: string
  /** Accessible name for the summary control. */
  summaryLabel: string
  summaryTitle?: string
  /** Summary contents (default ⋯). */
  summary?: React.ReactNode
  'data-testid'?: string
  children: React.ReactNode
  /** Called after dismiss; focus returns to the summary. */
  onClose?: (reason: MenuDismissReason) => void
}

/**
 * `<details>` ⋯ menu with the shared dismiss rules (outside, Esc, blur, scroll, idle, exclusive).
 * Replaces bare `<details className="mx-menu">` that stayed open indefinitely.
 */
export function DetailsMenu({
  className,
  summaryClassName = 'mx-menu-sum',
  summaryLabel,
  summaryTitle,
  summary = '⋯',
  'data-testid': testId,
  children,
  onClose
}: Props): React.JSX.Element {
  const root = useRef<HTMLDetailsElement>(null)
  const summaryRef = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)

  const close = useCallback(
    (reason: MenuDismissReason): void => {
      const el = root.current
      if (el) el.open = false
      setOpen(false)
      onClose?.(reason)
      if (reason === 'escape' || reason === 'outside' || reason === 'idle' || reason === 'blur' || reason === 'scroll' || reason === 'replaced') {
        summaryRef.current?.focus()
      }
    },
    [onClose]
  )

  const { surfaceProps } = useMenuDismiss({ open, onClose: close, refs: [root] })

  useEffect(() => {
    const el = root.current
    if (!el) return
    const onToggle = (): void => setOpen(el.open)
    el.addEventListener('toggle', onToggle)
    return () => el.removeEventListener('toggle', onToggle)
  }, [])

  return (
    <details ref={root} className={className} data-testid={testId} {...surfaceProps}>
      <summary ref={summaryRef} className={summaryClassName} aria-label={summaryLabel} title={summaryTitle}>
        {summary}
      </summary>
      {children}
    </details>
  )
}
