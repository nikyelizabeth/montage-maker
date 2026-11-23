import type { ReactNode } from 'react'

/**
 * OWNER-ui-fixes-music-lower-panel: shared inset for every lower-panel tab body so content never
 * sits flush against the panel edge (owner shot 10: "Kick, step 1" clipped). Inline padding matches
 * the tab row (--space-4); block padding is light so short panels keep usable height.
 */
export function LowerPanelBody({ children, testId }: { children: ReactNode; testId?: string }): React.JSX.Element {
  return (
    <div className="lower-panel-body" data-testid={testId ?? 'lower-panel-body'}>
      {children}
    </div>
  )
}
