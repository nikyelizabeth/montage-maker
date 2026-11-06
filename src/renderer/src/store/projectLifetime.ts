import type { ProjectAdoption, ProjectAdoptionReply, ProjectLifetimeToken } from '../../../shared/projectLifetime'
import * as store from './project'

/** Cache only; main owns every grant. Local serial filters late replies, never authorizes a key/media operation. */
export function createProjectLifetimeClient(read: () => { serial: number; protectionId: string | null }, adopt: (request: ProjectAdoption) => Promise<ProjectAdoptionReply>) {
  let epoch = 0
  let cached: { serial: number; protectionId: string | null; token: ProjectLifetimeToken } | null = null
  let pending: { serial: number; protectionId: string | null; promise: Promise<ProjectAdoptionReply> } | null = null
  const invalidate = () => { epoch++; cached = null; pending = null }
  const ensure = (): Promise<ProjectAdoptionReply> => {
    const boundary = read()
    if (pending?.serial === boundary.serial && pending.protectionId === boundary.protectionId) return pending.promise
    const reuse = cached?.serial === boundary.serial && cached.protectionId === boundary.protectionId ? cached.token : undefined
    const expected = ++epoch
    let request: Promise<ProjectAdoptionReply>
    try { request = adopt({ ...boundary, ...(reuse ? { reuse } : {}) }) }
    catch { request = Promise.resolve({ ok: false, error: 'The current document could not be adopted. Unlock it and try again.' }) }
    const promise = request.catch(() => ({ ok: false as const, error: 'The current document could not be adopted. Unlock it and try again.' })).then(reply => {
      const now = read()
      if (epoch !== expected || now.serial !== boundary.serial || now.protectionId !== boundary.protectionId) return { ok: false as const, error: 'The document changed before adoption completed.' }
      pending = null
      cached = reply.ok ? { ...boundary, token: { ...reply.lifetime } } : null
      return reply
    })
    pending = { ...boundary, promise }
    return promise
  }
  return { invalidate, ensure, boundary: () => { invalidate(); return ensure() } }
}

const client = createProjectLifetimeClient(
  () => ({ serial: store.getDocumentSerial(), protectionId: store.getState().protection?.id ?? null }),
  request => window.api.project.adopt(request)
)
export const ensureProjectLifetime = (): Promise<ProjectAdoptionReply> => client.ensure()

/** Editor only. Calling it does not start audio, persist data or enable MIDI recording. */
export function startProjectLifetime(): () => void {
  if (store.isViewWindow()) return () => {}
  const offBoundary = store.onDocumentBoundary(() => { void client.boundary() })
  let signature: string | undefined
  const offSecurity = window.api.security.onChanged(state => {
    const next = JSON.stringify([state.locked, state.needsNewSecret, state.decoy, state.encrypted, state.mode])
    if (next === signature) return
    signature = next; client.invalidate()
    if (store.getState().ready && !state.locked && !state.needsNewSecret && !state.decoy) void client.ensure()
  })
  if (store.getState().ready) void client.boundary()
  return () => { offBoundary(); offSecurity(); client.invalidate() }
}
