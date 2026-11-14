// Profile Manager operations (plan task P8). Pure orchestration over ProfileRegistry: the caller (main/index.ts) has
// already confirmed the actor's own credential for the operations that need it. Hidden profiles are never touched here.
import { randomBytes } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { ProfileRegistry } from './profileRegistry'
import { hiddenPasswordOk } from './profileRegistry'
import type { SecretInput } from '../shared/secretBytes'
import { HIDDEN_PASSWORD_MIN, RegistryError, USERNAME_MAX, USERNAME_MIN, cleanDisplayName, cleanLocation, isProfileId, normalizeUsername, normalizeVisibility, type VisibleEntry } from '../shared/profiles'
import { canBecomeHidden, hiddenPrivacy, type HiddenCheckInput } from '../shared/privacy'
import { readPrivacy, writePrivacy } from './profilePrivacy'
import { checkAdminAction, adminLockRequired, confirmMatches, type AdminAction, type ProfileOp, type ProfileRow } from '../shared/profileAdmin'
import { canCreateProfile, profileLimit } from '../shared/entitlements'
import { applyAccountPatch, type AccountSettings } from '../shared/accounts'
import { readAccountSettings, writeAccountSettings } from './accountSettings'

export const DELETE_MARKER = '.mm-deleted'
const PENDING = 'pending-delete.json'

export interface ManagerDeps {
  registry: ProfileRegistry
  /** Where new profile folders go unless the person chooses another parent folder. */
  defaultParent: string
  /** True while a process of that profile runs (its data-folder guard answers). */
  isLive: (id: string) => Promise<boolean>
  limit?: () => number
}

type OpResult<T extends object = object> = ProfileOp<T>

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error })
const msg = (e: unknown): string => (e instanceof RegistryError ? e.message : 'That did not work.')

/** A folder named by the random id is ours to delete; profile 1's adopted folder keeps its data. */
export const folderDeletable = (e: Pick<VisibleEntry, 'id' | 'location'>): boolean => path.basename(path.resolve(e.location)).toLowerCase() === e.id

export class ProfileManager {
  private readonly d: ManagerDeps
  constructor(deps: ManagerDeps) {
    this.d = deps
  }

  private async view(): Promise<VisibleEntry[]> {
    return this.d.registry.peekVisible()
  }
  private verdict(action: AdminAction, actorId: string, targetId: string | null, all: VisibleEntry[]): { ok: true } | { ok: false; error: string } {
    const actor = all.find((p) => p.id === actorId)
    if (!actor) return fail('Your profile is not in the list.')
    const target = targetId ? (all.find((p) => p.id === targetId) ?? null) : null
    if (targetId && !target) return fail('No such profile.')
    const v = checkAdminAction(action, { id: actor.id, isAdmin: actor.isAdmin }, target && { id: target.id, isAdmin: target.isAdmin }, all.map((p) => ({ id: p.id, isAdmin: p.isAdmin })))
    return v.ok ? { ok: true } : fail(v.reason)
  }

  async list(actorId: string): Promise<ProfileRow[]> {
    const all = await this.view()
    return all.map((p) => ({
      id: p.id,
      displayName: p.displayName,
      avatar: p.avatar,
      isAdmin: p.isAdmin,
      isSelf: p.id === actorId,
      hasUsername: !!p.usernameHash,
      folderDeletable: folderDeletable(p),
      can: {
        rename: p.id === actorId || this.verdict('rename-other', actorId, p.id, all).ok,
        grant: this.verdict('grant', actorId, p.id, all).ok,
        revoke: this.verdict('revoke', actorId, p.id, all).ok,
        remove: p.id === actorId ? this.verdict('delete-self', actorId, null, all).ok : this.verdict('remove-other', actorId, p.id, all).ok
      }
    }))
  }

  async create(actorId: string, input: { displayName: unknown; username?: unknown; avatar?: unknown; parent?: unknown }, adminHasLock: boolean): Promise<OpResult<{ id: string; location: string }>> {
    const all = await this.view()
    const v = this.verdict('create', actorId, null, all)
    if (!v.ok) return v
    const lock = adminLockRequired(all.length, adminHasLock)
    if (!lock.ok) return fail(lock.reason)
    const limit = canCreateProfile(all.length, (this.d.limit ?? profileLimit)())
    if (!limit.ok) return fail(limit.reason)
    const name = cleanDisplayName(input.displayName)
    if (!name) return fail('Enter a name of 1 to 40 characters.')
    let parent = this.d.defaultParent
    if (input.parent !== undefined && input.parent !== null && input.parent !== '') {
      const p = cleanLocation(input.parent)
      if (!p) return fail('Choose a full folder path.')
      parent = p
    }
    return this.addEntry(name, parent, input)
  }

  /** The folder, its `profile.json` (so the first-run wizard prefills the name) and the registry entry; undone on failure. Never an administrator. */
  private async addEntry(name: string, parent: string, input: { username?: unknown; avatar?: unknown }): Promise<OpResult<{ id: string; location: string }>> {
    const id = randomBytes(8).toString('hex')
    const location = path.join(parent, id)
    try {
      await mkdir(location, { recursive: true })
      await writeFile(path.join(location, 'profile.json'), JSON.stringify({ version: 1, profile: { displayName: name, autoOpen: false } }, null, 2), 'utf8')
      const entry = await this.d.registry.addVisible({
        id, displayName: name, location,
        avatar: typeof input.avatar === 'string' && input.avatar ? input.avatar : undefined,
        username: typeof input.username === 'string' && input.username ? input.username : undefined
      })
      return { ok: true, id: entry.id, location }
    } catch (e) {
      await rm(location, { recursive: true, force: true }).catch(() => {})
      return fail(msg(e))
    }
  }

  // ---- accounts: who may add them, and Guest (shared/accounts.ts) ----

  async accountSettings(): Promise<AccountSettings> {
    return readAccountSettings(this.d.registry.root)
  }

  /** Administrators only (the caller confirmed the actor's credential). Hidden profiles are not involved. */
  async setAccountSettings(actorId: string, patch: unknown): Promise<OpResult<{ settings: AccountSettings }>> {
    const v = this.verdict('account-settings', actorId, null, await this.view())
    if (!v.ok) return v
    try {
      const next = applyAccountPatch(await readAccountSettings(this.d.registry.root), patch)
      await writeAccountSettings(this.d.registry.root, next)
      return { ok: true, settings: next }
    } catch {
      return fail('The setting could not be saved.')
    }
  }

  /**
   * "Anyone can create an account": a normal, non-administrator profile in the default place, no approval. Refused unless an
   * administrator turned the setting on. The profile limit applies; the Guest never counts (it is not in the registry).
   */
  async selfSignup(input: { displayName: unknown }): Promise<OpResult<{ id: string; location: string }>> {
    if (!(await this.accountSettings()).selfSignup) return fail('Only an administrator can add accounts.')
    const all = await this.view()
    const limit = canCreateProfile(all.length, (this.d.limit ?? profileLimit)())
    if (!limit.ok) return fail(limit.reason)
    const name = cleanDisplayName(input.displayName)
    if (!name) return fail('Enter a name of 1 to 40 characters.')
    return this.addEntry(name, this.d.defaultParent, {})
  }

  async rename(actorId: string, id: string, displayName: unknown): Promise<OpResult> {
    const all = await this.view()
    if (actorId !== id) {
      const v = this.verdict('rename-other', actorId, id, all)
      if (!v.ok) return v
    } else if (!all.some((p) => p.id === id)) return fail('No such profile.')
    try {
      await this.d.registry.updateVisible(id, { displayName: displayName as string })
      return { ok: true }
    } catch (e) {
      return fail(msg(e))
    }
  }

  /** The profile itself or an admin changes a picture (null removes it). */
  async setAvatar(actorId: string, id: string, avatar: unknown): Promise<OpResult> {
    const all = await this.view()
    if (actorId !== id) {
      const v = this.verdict('rename-other', actorId, id, all)
      if (!v.ok) return v
    }
    try {
      await this.d.registry.updateVisible(id, { avatar: avatar === null ? '' : (avatar as string) })
      return { ok: true }
    } catch (e) {
      return fail(msg(e))
    }
  }

  /** Only a profile's own sign-in name; null removes it. */
  async setUsername(actorId: string, username: unknown): Promise<OpResult> {
    try {
      await this.d.registry.updateVisible(actorId, { username: username === null || username === '' ? null : (username as string) })
      return { ok: true }
    } catch (e) {
      return fail(msg(e))
    }
  }

  async setAdmin(actorId: string, id: string, on: boolean): Promise<OpResult> {
    const all = await this.view()
    const v = this.verdict(on ? 'grant' : 'revoke', actorId, id, all)
    if (!v.ok) return v
    try {
      await this.d.registry.updateVisible(id, { isAdmin: on })
      return { ok: true }
    } catch (e) {
      return fail(msg(e))
    }
  }

  /** An admin removes another profile; `typed` must be the display name. The caller confirmed the admin's credential. */
  async removeOther(actorId: string, id: string, typed: unknown): Promise<OpResult<{ folderKept: boolean }>> {
    const all = await this.view()
    const v = this.verdict('remove-other', actorId, id, all)
    if (!v.ok) return v
    const target = all.find((p) => p.id === id)!
    if (!confirmMatches(typed, target.displayName)) return fail('The name does not match.')
    if (await this.d.isLive(id)) return fail('That profile is open right now. Ask them to sign out first.')
    try {
      await this.d.registry.removeVisible(id)
    } catch (e) {
      return fail(msg(e))
    }
    const kept = await this.dropFolder(target)
    return { ok: true, folderKept: kept }
  }

  /**
   * A profile removes itself (the caller confirmed its own credential). The folder is in use by the calling process,
   * so it is queued and deleted by the next start of any process, once the guard shows the profile is gone.
   */
  async deleteSelf(actorId: string): Promise<OpResult<{ folderKept: boolean }>> {
    const all = await this.view()
    const v = this.verdict('delete-self', actorId, null, all)
    if (!v.ok) return v
    const me = all.find((p) => p.id === actorId)!
    try {
      await this.d.registry.removeVisible(actorId)
    } catch (e) {
      return fail(msg(e))
    }
    if (!folderDeletable(me)) return { ok: true, folderKept: true }
    await this.queue(me.location, me.id)
    return { ok: true, folderKept: false }
  }

  // ---- visibility and hidden profiles (plan task P10) ----

  /** The place a hidden profile's process finds without the registry: `<registry root>\<id>`. */
  hiddenFolder(id: string): string {
    return path.join(this.d.registry.root, id)
  }

  /** The profile itself chooses how it is listed. Anything but "always" needs a username, or nobody could reach it. */
  async setVisibility(actorId: string, visibility: unknown, days?: unknown): Promise<OpResult> {
    const all = await this.view()
    const me = all.find((p) => p.id === actorId)
    if (!me) return fail('Your profile is not in the list.')
    const v = normalizeVisibility(visibility)
    if (v !== 'always' && !me.usernameHash) return fail('Set a sign-in username first: without one, nobody could reach the profile once it is off the list.')
    try {
      await this.d.registry.updateVisible(actorId, { visibility: v, visibleDays: typeof days === 'number' ? days : undefined })
      return { ok: true }
    } catch (e) {
      return fail(msg(e))
    }
  }

  /** A new hidden profile: random folder in the default place, slot under username + password. */
  async createHidden(actorId: string, input: { displayName: unknown; username: unknown; password: unknown }, adminHasLock: boolean): Promise<OpResult<{ id: string }>> {
    const all = await this.view()
    const v = this.verdict('create', actorId, null, all)
    if (!v.ok) return v
    const lock = adminLockRequired(all.length, adminHasLock)
    if (!lock.ok) return fail(lock.reason)
    const limit = canCreateProfile(all.length, (this.d.limit ?? profileLimit)())
    if (!limit.ok) return fail(limit.reason)
    const name = cleanDisplayName(input.displayName)
    if (!name) return fail('Enter a name of 1 to 40 characters.')
    if (normalizeUsername(input.username) === null) return fail(`The username needs ${USERNAME_MIN} to ${USERNAME_MAX} characters.`)
    if (!hiddenPasswordOk(input.password)) return fail(`A hidden profile needs a password of at least ${HIDDEN_PASSWORD_MIN} characters.`)
    const id = randomBytes(8).toString('hex')
    const location = this.hiddenFolder(id)
    try {
      await mkdir(location, { recursive: true })
      await writePrivacy(location, { ...hiddenPrivacy(), hidden: true })
      const h = await this.d.registry.createHidden(input.username as string, input.password as SecretInput, { displayName: name, location, id })
      h.zero()
      return { ok: true, id }
    } catch (e) {
      await rm(location, { recursive: true, force: true }).catch(() => {})
      return fail(e instanceof RegistryError && e.code === 'duplicate' ? 'Choose another username or password.' : msg(e))
    }
  }

  /** An existing visible profile becomes hidden (needs the checks of canBecomeHidden, done by the caller with live facts). */
  async makeHidden(actorId: string, username: unknown, password: unknown, facts: Omit<HiddenCheckInput, 'folderIsOwn' | 'folderIsDefaultPlace'>): Promise<OpResult> {
    const all = await this.view()
    const me = all.find((p) => p.id === actorId)
    if (!me) return fail('Your profile is not in the list.')
    if (me.isAdmin) return fail('An administrator cannot be hidden. Remove the administrator right first (another administrator must remain).')
    const verdict = canBecomeHidden({
      ...facts,
      folderIsOwn: folderDeletable(me),
      folderIsDefaultPlace: path.resolve(me.location).toLowerCase() === path.resolve(this.hiddenFolder(me.id)).toLowerCase()
    })
    if (!verdict.ok) return fail(verdict.reason)
    if (normalizeUsername(username) === null) return fail(`The username needs ${USERNAME_MIN} to ${USERNAME_MAX} characters.`)
    if (!hiddenPasswordOk(password)) return fail(`A hidden profile needs a password of at least ${HIDDEN_PASSWORD_MIN} characters.`)
    try {
      await writePrivacy(me.location, { ...hiddenPrivacy(), hidden: true })
      const h = await this.d.registry.makeHidden(actorId, username as string, password)
      h.zero()
      return { ok: true }
    } catch (e) {
      await writePrivacy(me.location, { ...(await readPrivacy(me.location)), hidden: false }).catch(() => {})
      return fail(e instanceof RegistryError && e.code === 'duplicate' ? 'Choose another username or password.' : msg(e))
    }
  }

  /** Back to an ordinary listed profile; the options stay on but can now be changed. Needs the slot credentials. */
  async makeVisible(actorId: string, username: unknown, password: unknown): Promise<OpResult> {
    const h = typeof username === 'string' && (typeof password === 'string' || password instanceof Uint8Array) ? await this.d.registry.openHidden(username, password) : null
    if (!h) return fail('Those credentials do not match this profile.')
    try {
      if (h.entry.id !== actorId) return fail('Those credentials do not match this profile.')
      const folder = h.entry.location
      await this.d.registry.makeVisible(h)
      await writePrivacy(folder, { ...(await readPrivacy(folder)), hidden: false }).catch(() => {})
      return { ok: true }
    } catch (e) {
      return fail(msg(e))
    } finally {
      h.zero()
    }
  }

  /** A hidden profile deletes itself with its own username + password. Its folder is queued like any self-delete. */
  async deleteHiddenSelf(actorId: string, username: unknown, password: unknown): Promise<OpResult<{ folderKept: boolean }>> {
    const h = typeof username === 'string' && (typeof password === 'string' || password instanceof Uint8Array) ? await this.d.registry.openHidden(username, password) : null
    if (!h) return fail('Those credentials do not match this profile.')
    try {
      if (h.entry.id !== actorId) return fail('Those credentials do not match this profile.')
      const folder = h.entry.location
      await this.d.registry.removeHidden(h)
      if (!folderDeletable({ id: actorId, location: folder })) return { ok: true, folderKept: true }
      await this.queue(folder, actorId)
      return { ok: true, folderKept: false }
    } catch (e) {
      return fail(msg(e))
    } finally {
      h.zero()
    }
  }

  private async dropFolder(e: VisibleEntry): Promise<boolean> {
    if (!folderDeletable(e)) return true
    try {
      await rm(e.location, { recursive: true, force: true })
      return false
    } catch {
      await this.queue(e.location, e.id)
      return false
    }
  }

  private async queue(folder: string, id: string): Promise<void> {
    await writeFile(path.join(folder, DELETE_MARKER), id).catch(() => {})
    const file = path.join(this.d.registry.root, PENDING)
    const cur = await readPending(file)
    if (!cur.includes(folder)) cur.push(folder)
    await writeFile(file, JSON.stringify(cur))
  }

  /** Deletes queued folders that carry the marker, are named by their id and have no live process. */
  async sweepPending(): Promise<number> {
    const file = path.join(this.d.registry.root, PENDING)
    const cur = await readPending(file)
    const left: string[] = []
    let n = 0
    for (const folder of cur) {
      const id = path.basename(folder).toLowerCase()
      if (!isProfileId(id)) continue
      const marked = await readFile(path.join(folder, DELETE_MARKER), 'utf8').then((t) => t === id, () => false)
      if (!marked) continue // not ours any more (or already gone): forget it
      if (await this.d.isLive(id)) {
        left.push(folder)
        continue
      }
      try {
        await rm(folder, { recursive: true, force: true })
        n++
      } catch {
        left.push(folder)
      }
    }
    if (cur.length) await writeFile(file, JSON.stringify(left)).catch(() => {})
    return n
  }
}

async function readPending(file: string): Promise<string[]> {
  try {
    const v: unknown = JSON.parse(await readFile(file, 'utf8'))
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []
  } catch {
    return []
  }
}
