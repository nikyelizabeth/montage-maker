// Profile sharing (P11): index shape, validation and the permission matrix. Pure; no file access.
// Design: docs/spec/2026-11-02-profiles-plan.md section 5.6.
import { isProfileId } from './profiles'

export const SHARE_NAME_MAX = 60
export const SHARE_MAX_MEMBERS = 15
export const SHARE_MAX_ITEMS = 500
export const SHARED_PROJECT_MAX_BYTES = 32 * 1024 * 1024

export type ShareKind = 'project' | 'library'
export type ShareMode = 'view' | 'edit'
export type ShareAction = 'see' | 'read' | 'write' | 'members' | 'delete' | 'leave'

export interface ShareMember {
  profileId: string
  mode: ShareMode
}

export interface ShareItem {
  itemId: string
  ownerId: string
  kind: ShareKind
  name: string
  members: ShareMember[]
  /** Always false in P11; encrypted items arrive with P12 and are refused until then. */
  encrypted: boolean
  created: number
  /** Counts accepted writes of the shared file; an edit session refuses to write if it moved under it. */
  updated: number
}

export interface ShareIndex {
  v: 1
  rev: number
  items: ShareItem[]
}

export type ShareErrorCode =
  | 'invalid'
  | 'not-found'
  | 'denied'
  | 'duplicate'
  | 'full'
  | 'busy'
  | 'in-use'
  | 'revoked'
  | 'corrupt'
  | 'unsupported'

export class ShareError extends Error {
  readonly code: ShareErrorCode

  constructor(code: ShareErrorCode, message: string) {
    super(message)
    this.code = code
    this.name = 'ShareError'
  }
}

export const isItemId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{16}$/.test(s)

export function cleanShareName(s: unknown): string | null {
  if (typeof s !== 'string') return null
  // eslint-disable-next-line no-control-regex
  const t = s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  return t.length >= 1 && t.length <= SHARE_NAME_MAX ? t : null
}

export const normalizeMode = (m: unknown): ShareMode | null => (m === 'view' || m === 'edit' ? m : null)

export const emptyIndex = (): ShareIndex => ({ v: 1, rev: 0, items: [] })

/** Validates one item from disk. Returns null when it is unusable (unknown fields are dropped). */
export function sanitizeItem(raw: unknown): ShareItem | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!isItemId(r.itemId) || !isProfileId(r.ownerId)) return null
  if (r.kind !== 'project' && r.kind !== 'library') return null
  const name = cleanShareName(r.name)
  if (!name) return null
  if (r.encrypted !== false) return null
  const seen = new Set<string>()
  const members: ShareMember[] = []
  if (Array.isArray(r.members)) {
    for (const m of r.members) {
      if (!m || typeof m !== 'object') continue
      const pid = (m as Record<string, unknown>).profileId
      const mode = normalizeMode((m as Record<string, unknown>).mode)
      if (!isProfileId(pid) || !mode || pid === r.ownerId || seen.has(pid)) continue
      seen.add(pid)
      members.push({ profileId: pid, mode })
      if (members.length >= SHARE_MAX_MEMBERS) break
    }
  }
  const created = typeof r.created === 'number' && Number.isFinite(r.created) ? r.created : 0
  const updated = typeof r.updated === 'number' && Number.isInteger(r.updated) && r.updated >= 0 ? r.updated : 0
  return { itemId: r.itemId, ownerId: r.ownerId, kind: r.kind, name, members, encrypted: false, created, updated }
}

/** Validates a whole index. `dropped` counts items that were unusable. Null when the envelope itself is wrong. */
export function sanitizeIndex(raw: unknown): { index: ShareIndex; dropped: number } | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.v !== 1 || !Array.isArray(r.items)) return null
  const rev = typeof r.rev === 'number' && Number.isInteger(r.rev) && r.rev >= 0 ? r.rev : 0
  const items: ShareItem[] = []
  const ids = new Set<string>()
  let dropped = 0
  for (const it of r.items) {
    const s = sanitizeItem(it)
    if (!s || ids.has(s.itemId) || items.length >= SHARE_MAX_ITEMS) {
      dropped++
      continue
    }
    ids.add(s.itemId)
    items.push(s)
  }
  return { index: { v: 1, rev, items }, dropped }
}

export function memberMode(item: ShareItem, actor: string): ShareMode | null {
  return item.members.find((m) => m.profileId === actor)?.mode ?? null
}

/** The permission matrix. Admins get nothing here: admin rights are about profiles, not other people's content. */
export function can(item: ShareItem, actor: string, action: ShareAction): boolean {
  if (item.ownerId === actor) return action !== 'leave'
  const mode = memberMode(item, actor)
  if (!mode) return false
  if (action === 'see' || action === 'read' || action === 'leave') return true
  if (action === 'write') return mode === 'edit'
  return false
}
