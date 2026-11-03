// Licensing hook (plan section 8). Nothing limits profiles yet; creation, import and "become hidden" ask here.
// Existing profiles beyond a lower limit stay usable and removable: only creation is ever blocked.

export function profileLimit(): number {
  return Infinity
}

export type CanCreate = { ok: true } | { ok: false; reason: string }

export function canCreateProfile(visibleCount: number, limit: number = profileLimit()): CanCreate {
  if (visibleCount >= limit) return { ok: false, reason: `This installation allows ${limit} profile${limit === 1 ? '' : 's'}.` }
  return { ok: true }
}
