/**
 * Studio framework: the registration envelope every framework registry shares (ADR-001 §3, G1 D1(b)).
 * Pure TypeScript: no React, no Electron, no I/O. A registry entry DESCRIBES something; it never grants a handler or an IPC
 * channel (main keeps its own checks). `permissions` and `lifecycle` are reserved for a later, separately gated plugin host
 * (G1 D8): they are validated here but nothing grants them yet.
 */
import type { NeedKey } from '../commands'

/** Built-in studios plus room for future ones (ids are stable and persisted). */
export type StudioId = 'video' | 'music' | 'combined' | (string & {})
export type Need = NeedKey

export interface Availability {
  studios: readonly StudioId[] | 'all'
  /** Feature flags that must all be on. */
  flags?: readonly ('musicStudio' | (string & {}))[]
  /** Command needs (`shared/commands.ts`); evaluated by the context's `needMet`, unknown = met. */
  needs?: readonly Need[]
}

export interface Compatibility {
  /** Project file version the entry needs. */
  minProjectVersion?: number
  mediaKinds?: readonly string[]
}

export interface Lifecycle {
  /** Called when the entry becomes available. Returns a disposer. Reserved (G1 D8): not called by any runtime code yet. */
  activate?(ctx: RegistrationContext): void | (() => void)
}

export interface RegistrationContext {
  studio: StudioId
  decoy: boolean
  locked: boolean
  /** Feature flags that are on. Missing flag = off. */
  flags?: Readonly<Record<string, boolean>>
  /** Permissions granted besides `unlocked` (which follows `locked`). Missing = none. */
  granted?: readonly Permission[]
  /** Evaluates one command need. Missing = only `unlocked` is checked; other needs count as met. */
  needMet?: (need: Need) => boolean
}

export const PERMISSIONS = ['unlocked', 'protected-media', 'network', 'audio-device', 'filesystem-write'] as const
export type Permission = (typeof PERMISSIONS)[number]

export interface Registration {
  /** Stable, never renamed (persisted keys depend on it). */
  id: string
  version: 1
  availability: Availability
  permissions?: readonly Permission[]
  compatibility?: Compatibility
  lifecycle?: Lifecycle
}

export type ValidationError = { id: string; field: string; problem: string }

export interface Registry<T extends Registration> {
  /** Empty array = registered. Never throws; an entry with errors (or a duplicate id) is not registered. */
  register(entry: T): ValidationError[]
  get(id: string): T | undefined
  /** Registration order. `studio` filters by availability.studios; `ctx` also applies flags, needs and permissions. */
  list(filter?: { studio?: StudioId; ctx?: RegistrationContext }): T[]
  /** Re-validates every registered entry (unit tests run it over the built-ins). */
  validateAll(): ValidationError[]
}

const ID = /^[A-Za-z][A-Za-z0-9._:-]{0,63}$/
const nonEmptyStrings = (v: unknown): v is readonly string[] => Array.isArray(v) && v.every((s) => typeof s === 'string' && s.length > 0)

/** Envelope checks shared by every registry; `extra` adds the registry's own field checks. */
export function validateRegistration(e: Registration): ValidationError[] {
  const id = typeof e?.id === 'string' ? e.id : String(e?.id)
  const out: ValidationError[] = []
  const bad = (field: string, problem: string): void => {
    out.push({ id, field, problem })
  }
  if (typeof e?.id !== 'string' || !ID.test(e.id)) bad('id', 'must be 1-64 chars: a letter, then letters, digits, . _ : -')
  if (e?.version !== 1) bad('version', 'must be 1')
  const a = e?.availability
  if (!a || typeof a !== 'object') bad('availability', 'missing')
  else {
    if (a.studios !== 'all' && (!nonEmptyStrings(a.studios) || a.studios.length === 0)) bad('availability.studios', "must be 'all' or a non-empty list of studio ids")
    if (a.flags !== undefined && !nonEmptyStrings(a.flags)) bad('availability.flags', 'must be a list of flag names')
    if (a.needs !== undefined && !nonEmptyStrings(a.needs)) bad('availability.needs', 'must be a list of command needs')
  }
  if (e?.permissions !== undefined && !(Array.isArray(e.permissions) && e.permissions.every((p) => (PERMISSIONS as readonly string[]).includes(p)))) {
    bad('permissions', `must be a subset of ${PERMISSIONS.join(', ')}`)
  }
  const c = e?.compatibility
  if (c !== undefined) {
    if (c.minProjectVersion !== undefined && !(Number.isInteger(c.minProjectVersion) && c.minProjectVersion > 0)) bad('compatibility.minProjectVersion', 'must be a positive integer')
    if (c.mediaKinds !== undefined && !nonEmptyStrings(c.mediaKinds)) bad('compatibility.mediaKinds', 'must be a list of media kinds')
  }
  if (e?.lifecycle !== undefined && e.lifecycle.activate !== undefined && typeof e.lifecycle.activate !== 'function') bad('lifecycle.activate', 'must be a function')
  return out
}

/** Whether an entry is offered in `studio` (and, with a context, whether its flags, needs and permissions are met). */
export function isAvailable(e: Registration, studio?: StudioId, ctx?: RegistrationContext): boolean {
  const s = studio ?? ctx?.studio
  if (s !== undefined && e.availability.studios !== 'all' && !e.availability.studios.includes(s)) return false
  if (!ctx) return true
  for (const f of e.availability.flags ?? []) if (!ctx.flags?.[f]) return false
  for (const n of e.availability.needs ?? []) {
    if (n === 'unlocked' ? ctx.locked : ctx.needMet ? !ctx.needMet(n) : false) return false
  }
  for (const p of e.permissions ?? []) {
    if (p === 'unlocked' ? ctx.locked : !ctx.granted?.includes(p)) return false
  }
  return true
}

/** A registry with envelope validation plus the registry's own checks. Ids are unique: built-ins can't be replaced. */
export function createRegistry<T extends Registration>(extra?: (entry: T) => ValidationError[]): Registry<T> {
  const entries = new Map<string, T>()
  const check = (e: T): ValidationError[] => {
    const errs = validateRegistration(e)
    return errs.length || !extra ? errs : extra(e)
  }
  return {
    register(entry) {
      const errs = check(entry)
      if (errs.length) return errs
      if (entries.has(entry.id)) return [{ id: entry.id, field: 'id', problem: 'already registered' }]
      // A frozen copy: the caller can't change a registered entry afterwards (e.g. switch popOut on).
      entries.set(entry.id, Object.freeze({ ...entry }))
      return []
    },
    get: (id) => entries.get(id),
    list(filter) {
      const all = [...entries.values()]
      return filter ? all.filter((e) => isAvailable(e, filter.studio, filter.ctx)) : all
    },
    validateAll: () => [...entries.values()].flatMap(check)
  }
}
