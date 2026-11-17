/**
 * Registers Match frame / Reverse match frame handlers (CE-match-frame). Called once from sourceMonitor
 * (already imported by the preview host) so lane-B Owns need not touch App.tsx.
 */
import { registerCommands } from './commands'
import { applyMatchFrame, applyReverseMatchFrame } from './matchFrameApply'

let bound = false

export function registerMatchFrameCommands(): () => void {
  if (bound) return () => undefined
  bound = true
  const off = registerCommands({
    'edit.matchFrame': {
      run: () => {
        applyMatchFrame()
      }
    },
    'edit.reverseMatchFrame': {
      run: () => {
        applyReverseMatchFrame()
      }
    }
  })
  return () => {
    bound = false
    off()
  }
}
