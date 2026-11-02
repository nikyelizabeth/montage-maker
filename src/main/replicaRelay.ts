/**
 * Relays the editor's project replication (D3 plan §1, `shared/replica.ts`) to the view windows. The main process
 * holds no project state: it only moves messages between the editor and the views and tells the editor how many
 * views there are. Views can ask for a snapshot; they can never send project data to anyone.
 */
import { broadcast, guardedOn, registry, sendTo } from './ipcGuard'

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
  // A view to the editor: "send me a snapshot" (the editor learns which view asked from the sender id).
  guardedOn('replica:request', (e) => {
    const role = registry.roleOf(e.sender.id)
    if (role === 'workspace' || role === 'monitor') broadcast('replica:resync', e.sender.id)
  })
}
