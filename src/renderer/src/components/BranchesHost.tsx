/**
 * BranchesHost (BRANCH-UI): binds the `branch.*` registry commands (one implementation each), mounts the manager dialog and
 * exports the small studio-bar switcher. The dialog is only a view: every change is one store.edit step (store/branches.ts).
 */
import { useEffect } from 'react'
import { Menu, type MenuEntry } from '../ui'
import { registerCommands, runCommand } from '../store/commands'
import { branchesDialog, nextBranch, setBranchesDialog, switchToBranch, useBranches } from '../store/branches'
import { BranchesDialog } from './BranchesDialog'
import './BranchesDialog.css'

export function BranchesHost(): React.JSX.Element {
  useEffect(
    () =>
      registerCommands({
        'branch.manage': { run: () => setBranchesDialog('list') },
        'branch.create': { run: () => setBranchesDialog('create') },
        'branch.switch': { run: () => void nextBranch() },
        'branch.rename': { run: () => setBranchesDialog('list') },
        'branch.delete': { run: () => setBranchesDialog('list') },
        'branch.compare': { run: () => setBranchesDialog('compare') },
        'branch.merge': { run: () => setBranchesDialog('merge') },
        'branch.resolveConflict': { run: () => setBranchesDialog('merge') }
      }),
    []
  )
  useEffect(() => () => { if (branchesDialog()) setBranchesDialog(null) }, [])
  return <BranchesDialog />
}

/** Studio-bar switcher: shown only when the project has branches (nothing changes for projects without). */
export function BranchSwitcher(): React.JSX.Element | null {
  const { infos, active, count } = useBranches()
  if (count < 2) return null
  const entries: MenuEntry[] = [
    ...infos.map((b): MenuEntry => ({ id: b.id, label: b.name, checked: b.active, run: () => void switchToBranch(b.id) })),
    { separator: true, id: 'sep' },
    { id: 'manage', label: 'Branches…', commandId: 'branch.manage', run: () => void runCommand('branch.manage') }
  ]
  return (
    <span className="branch-switcher" data-testid="branch-switcher">
      <Menu label="Branch" title="Show another branch of this project" entries={entries} trigger={<span><span className="branch-switcher-cue">Branch</span> {active.name} ▾</span>} />
    </span>
  )
}
