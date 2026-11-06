/** Main-owned ephemeral document lifetime, not a document model, media grant or MIDI recording enablement. */
import { randomBytes } from 'node:crypto'
import { projectLifetimeToken, type ProjectLifetimeToken, type ProjectAdoptionReply } from '../shared/projectLifetime'

export type ProjectLifetimeScope = { kind: 'plain'; domain: null } | { kind: 'app' | 'project'; domain: string }
interface Policy {
  editorCurrent: (owner: number) => boolean
  profileAvailable: () => boolean
  profileEncrypted: () => boolean
  appKeyAvailable: () => boolean
  projectKeyAvailable: (id: string) => boolean
  drain: () => Promise<void>
}
interface Grant { token: ProjectLifetimeToken; owner: number; serial: number; protectionId: string | null; encrypted: boolean; scope: ProjectLifetimeScope }
interface Transition { document: number; serial: number | null }
const APP_DOMAIN = '0'.repeat(32)
const fail = (): ProjectAdoptionReply => ({ ok: false, error: 'The current document is unavailable or changed. Adopt it again after unlocking and stopping recording safely.' })
const protectionId = (value: unknown): value is string | null => value === null || (typeof value === 'string' && /^[0-9a-f]{32}$/.test(value) && value !== APP_DOMAIN)

export class ProjectLifetime {
  private epoch = 0
  private document = 0
  private owner: number | null = null
  private serial: number | null = null
  private target: string | null = null
  private grant: Grant | null = null
  private transition: Transition | null = null
  private required: { document: number; protectionId: string | null } | null = null
  private exhausted = false
  private readonly policy: Policy
  constructor(policy: Policy) { this.policy = policy }

  invalidate(): void {
    this.grant = null
    if (this.epoch >= Number.MAX_SAFE_INTEGER) this.exhausted = true
    else this.epoch++
  }
  /** Reload can keep a webContents id while creating a completely new renderer document. */
  resetEditor(): void {
    this.invalidate(); this.document++; this.owner = null; this.serial = null; this.target = null; this.required = null
  }
  invalidateDomains(ids: readonly string[]): void {
    if (ids.includes(this.target ?? '') || (this.grant?.scope.domain && ids.includes(this.grant.scope.domain))) this.invalidate()
  }
  private scope(id: string | null): ProjectLifetimeScope | null {
    if (!this.policy.profileAvailable()) return null
    if (id) return this.policy.projectKeyAvailable(id) ? { kind: 'project', domain: id } : null
    return this.policy.profileEncrypted() ? this.policy.appKeyAvailable() ? { kind: 'app', domain: APP_DOMAIN } : null : { kind: 'plain', domain: null }
  }
  current(owner: number, value: unknown): boolean {
    const token = projectLifetimeToken(value), grant = this.grant
    if (!token || !grant || this.transition || this.exhausted || owner !== grant.owner || !this.policy.editorCurrent(owner) || grant.token.id !== token.id || grant.token.generation !== token.generation || this.epoch !== token.generation || grant.encrypted !== this.policy.profileEncrypted()) return false
    const scope = this.scope(grant.protectionId)
    return !!scope && scope.kind === grant.scope.kind && scope.domain === grant.scope.domain
  }
  /** Main-only selector; it still conveys no key or media permission. Consumers must use existing authorized services. */
  scopeFor(owner: number, token: unknown): ProjectLifetimeScope | null {
    return this.current(owner, token) ? { ...this.grant!.scope } : null
  }
  async adopt(owner: number, raw: unknown): Promise<ProjectAdoptionReply> {
    const request = raw as { serial?: unknown; protectionId?: unknown; reuse?: unknown } | null
    if (!this.policy.editorCurrent(owner) || !request || !Number.isSafeInteger(request.serial) || Number(request.serial) < 0 || !protectionId(request.protectionId)) return fail()
    const serial = Number(request.serial), id = request.protectionId
    if (this.owner === owner && this.serial !== null && (serial < this.serial || (serial === this.serial && id !== this.target))) return fail()
    if (this.owner === owner && this.serial === serial && this.target === id && this.current(owner, request.reuse)) return { ok: true, lifetime: { ...this.grant!.token } }
    this.invalidate() // No old grant survives the first await or a failed adoption.
    const epoch = this.epoch
    if (this.owner !== owner || this.serial !== serial) {
      this.document++; this.owner = owner; this.serial = serial; this.required = null
    }
    this.target = id
    const encrypted = this.policy.profileEncrypted(), scope = this.scope(id)
    if (this.exhausted || this.transition || !scope || (this.required && this.required.document === this.document && this.required.protectionId !== id)) return fail()
    try { await this.policy.drain() } catch { return fail() }
    if (this.epoch !== epoch || this.transition || !this.policy.editorCurrent(owner) || this.policy.profileEncrypted() !== encrypted) return fail()
    const after = this.scope(id)
    if (!after || after.kind !== scope.kind || after.domain !== scope.domain) return fail()
    const token = { id: randomBytes(16).toString('hex'), generation: epoch }
    this.grant = { token, owner, serial, protectionId: id, encrypted, scope }
    this.required = null
    return { ok: true, lifetime: { ...token } }
  }
  /** Reserve before protection mutation's first await. An older completion cannot clear another reservation. */
  beginProtectionChange(): object {
    if (this.transition) throw new Error('A document protection change is already running.')
    this.invalidate()
    return this.transition = { document: this.document, serial: this.serial }
  }
  finishProtectionChange(ticket: object, outcome: { ok: boolean; protectionId?: string | null }): void {
    if (this.transition !== ticket) return
    const transition = this.transition
    this.transition = null; this.invalidate()
    if (outcome.ok && protectionId(outcome.protectionId) && transition.document === this.document && transition.serial === this.serial) this.required = { document: this.document, protectionId: outcome.protectionId }
    // No token is restored after success or failure. A newer boundary always needs fresh adoption.
  }
}
