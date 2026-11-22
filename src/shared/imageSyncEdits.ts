/**
 * Image Studio sync edits (IMG-sync-edits / IG-4). Pure: no I/O, no Electron.
 * Copy one still's quick-edit stack and apply chosen setting groups onto many targets.
 * Groups mirror `QuickEditStack` fields; originals are never touched (stacks only).
 */
import { isIdentityAdjustments } from './colour/gradeSpec'
import {
  cleanQuickEdit,
  identityQuickEdit,
  isIdentityQuickEdit,
  type QuickEditStack
} from './imageQuickEdit'

export const SYNC_SETTING_IDS = ['turn', 'crop', 'adjust', 'filter'] as const
export type SyncSettingId = (typeof SYNC_SETTING_IDS)[number]

export interface SyncSettingGroup {
  id: SyncSettingId
  label: string
  hint: string
}

/** Checklist rows (stable order). */
export const SYNC_SETTING_GROUPS: readonly SyncSettingGroup[] = [
  { id: 'turn', label: 'Turn', hint: 'Clockwise quarter turns (0 / 90 / 180 / 270)' },
  { id: 'crop', label: 'Crop', hint: 'Crop rectangle on the turned picture' },
  { id: 'adjust', label: 'Adjust', hint: 'Exposure, contrast, highlights, shadows, whites, blacks, temperature, tint, saturation, vibrance' },
  { id: 'filter', label: 'Filter', hint: 'Sepia, black and white, warm, cool or negative + strength' }
]

/** True when the source stack has a non-identity value for this group. */
export function syncGroupPresent(stack: QuickEditStack, id: SyncSettingId): boolean {
  const s = cleanQuickEdit(stack)
  if (id === 'turn') return s.turn !== 0
  if (id === 'crop') return !!s.crop
  if (id === 'adjust') return !isIdentityAdjustments(s.adjust)
  return !!s.filter
}

/** Groups the clipboard/source can offer (only present ones). */
export function presentSyncGroups(stack: QuickEditStack): SyncSettingGroup[] {
  return SYNC_SETTING_GROUPS.filter((g) => syncGroupPresent(stack, g.id))
}

/** Hostile-input cleaner for a checklist selection. */
export function cleanSyncChecklist(raw: unknown): SyncSettingId[] {
  const list = Array.isArray(raw) ? raw : []
  const out: SyncSettingId[] = []
  for (const id of SYNC_SETTING_IDS) {
    if (list.includes(id)) out.push(id)
  }
  return out
}

/**
 * Apply selected groups from `source` onto `target`. Unselected groups keep the target's values.
 * Chosen groups make the target match the source for that part (including clearing crop/filter when the source lacks them).
 */
export function applySyncChecklist(source: unknown, target: unknown, groups: readonly SyncSettingId[]): QuickEditStack {
  const src = cleanQuickEdit(source)
  const dst = cleanQuickEdit(target)
  const set = new Set(cleanSyncChecklist(groups))
  if (set.size === 0) return dst
  const out: QuickEditStack = {
    version: dst.version,
    turn: set.has('turn') ? src.turn : dst.turn,
    adjust: set.has('adjust') ? { ...src.adjust } : { ...dst.adjust }
  }
  if (set.has('crop')) {
    if (src.crop) out.crop = { ...src.crop }
  } else if (dst.crop) {
    out.crop = { ...dst.crop }
  }
  if (set.has('filter')) {
    if (src.filter) out.filter = { ...src.filter }
  } else if (dst.filter) {
    out.filter = { ...dst.filter }
  }
  return cleanQuickEdit(out)
}

/** One target row for a batch sync (path + optional prior stack). */
export interface SyncTargetIn {
  path: string
  stack?: unknown
}

export interface SyncTargetOut {
  path: string
  stack: QuickEditStack
  /** True when the applied stack equals what was already there. */
  unchanged: boolean
}

/** Pure batch: apply checklist to every target. Never touches files. */
export function planSyncBatch(
  source: unknown,
  targets: readonly SyncTargetIn[],
  groups: readonly SyncSettingId[]
): SyncTargetOut[] {
  const src = cleanQuickEdit(source)
  const ids = cleanSyncChecklist(groups)
  const out: SyncTargetOut[] = []
  for (const t of targets) {
    if (typeof t.path !== 'string' || !t.path) continue
    const before = cleanQuickEdit(t.stack)
    const stack = applySyncChecklist(src, before, ids)
    out.push({
      path: t.path,
      stack,
      unchanged: JSON.stringify(stack) === JSON.stringify(before)
    })
  }
  return out
}

export { identityQuickEdit, isIdentityQuickEdit, cleanQuickEdit }
