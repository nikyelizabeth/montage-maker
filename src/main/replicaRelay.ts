/**
 * Relays the editor's project replication (D3 plan §1, `shared/replica.ts`) to the view windows. The main process
 * holds no project state: it only moves messages between the editor and the views and tells the editor how many
 * views there are. Views can ask for a snapshot; they can never send project data to anyone.
 */
import { broadcast, guardedOn, registry, sendTo } from './ipcGuard'
import { panelOfSender } from './workspaceWindows'

export function registerReplicaRelay(): void {
  // Editor to every view.
  guardedOn('replica:publish', (e, msg) => {
    if (registry.roleOf(e.sender.id) === 'editor') broadcast('replica:message', msg)
  })
  // Editor to one view (the answer to a resync request).
  guardedOn('replica:snapshotTo', (e, arg) => {
    if (registry.roleOf(e.sender.id) !== 'editor') return
    const { to, msg } = (arg ?? {}) as { to?: unknown; msg?: unknown }
    if (typeof to !== 'number') return
    const role = registry.roleOf(to)
    if (role === 'workspace' || role === 'monitor') sendTo(to, 'replica:message', msg)
  })
  // A view's intent to the editor alone, tagged with the sender id and the panel it shows (both from main's own registries,
  // never trusted from the payload). The editor refuses what that panel may not change (`shared/viewIntentPolicy`).
  guardedOn('replica:intent', (e, intent) => {
    const role = registry.roleOf(e.sender.id)
    if (role === 'workspace') broadcast('replica:intent', { from: e.sender.id, panel: panelOfSender(e.sender.id), intent })
  })
  // The editor's answer to one view's intent.
  guardedOn('replica:resultTo', (e, arg) => {
    if (registry.roleOf(e.sender.id) !== 'editor') return
    const { to, result } = (arg ?? {}) as { to?: unknown; result?: unknown }
    if (typeof to !== 'number') return
    const role = registry.roleOf(to)
    if (role === 'workspace' || role === 'monitor') sendTo(to, 'replica:result', result)
  })
  // Shared UI state (D3.6, `shared/uiSync.ts`): the editor publishes to the workspace windows, optionally leaving out the
  // window that just made the change (it already shows it). A window never gets another window's state from here.
  guardedOn('ui:publish', (e, arg) => {
    if (registry.roleOf(e.sender.id) !== 'editor') return
    const { msg, except } = (arg ?? {}) as { msg?: unknown; except?: unknown }
    for (const w of registry.windows('workspace')) if (!w.isDestroyed() && w.webContents.id !== except) sendTo(w.webContents.id, 'ui:message', msg)
  })
  // One workspace window only: a fresh view's snapshot, and (DAW-CARRY-5c) the relayed music meter frames for a Music mixer
  // pop-out that asked. The editor rate-limits per view; a closed window's id is no longer a workspace and gets nothing.
  guardedOn('ui:snapshotTo', (e, arg) => {
    if (registry.roleOf(e.sender.id) !== 'editor') return
    const { to, msg } = (arg ?? {}) as { to?: unknown; msg?: unknown }
    if (typeof to === 'number' && registry.roleOf(to) === 'workspace') sendTo(to, 'ui:message', msg)
  })
  // A view's intent, to the editor alone, tagged with the sender's id and (DAW-CARRY-5c) the panel main's own registry says it
  // shows (never trusted from the payload).
  guardedOn('ui:intent', (e, intent) => {
    if (registry.roleOf(e.sender.id) === 'workspace') broadcast('ui:intent', { from: e.sender.id, panel: panelOfSender(e.sender.id), intent })
  })
  // "Bring the editor forward" (a command opened a dialog there).
  guardedOn('ui:focusEditor', (e) => {
    if (registry.roleOf(e.sender.id) !== 'workspace') return
    for (const w of registry.windows('editor')) {
      if (w.isDestroyed()) continue
      if (w.isMinimized()) w.restore()
      w.focus()
    }
  })
  // A view to the editor: "send me a snapshot" (the editor learns which view asked from the sender id).
  guardedOn('replica:request', (e) => {
    const role = registry.roleOf(e.sender.id)
    if (role === 'workspace' || role === 'monitor') broadcast('replica:resync', e.sender.id)
  })
}
