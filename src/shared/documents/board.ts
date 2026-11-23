/**
 * Board model (4944-CA-board-model, DC-7/DO-8): shared cards, positions and links for the storyboard and brainstorm
 * boards, built on the document model in ./model (a board is the content of one DocumentRecord).
 * Pure and immutable: no Electron/Node, no storage. Persistence goes through the existing protected stores; this module
 * only states what may be stored (sealed thumbnails, profile-local index entries) and refuses everything else.
 * Not yet wired to project storage (the document layer itself is not wired, see docs/HANDOFF.md).
 */

export const BOARD_FORMAT_VERSION = 1

export type CardKind = 'note' | 'asset' | 'shot'

/** Thumbnail bytes live only in an encrypted store; a card carries an opaque sealed reference, never a path or data. */
export interface SealedRef {
  sealed: true
  ref: string
}

export interface BoardCard {
  id: string
  kind: CardKind
  /** Stable asset id (content-addressed or library id), survives reorder, reload and relink. Absent for plain notes. */
  assetId?: string
  title?: string
  x: number
  y: number
  w: number
  h: number
  thumbnail?: SealedRef
  /** Unknown fields from newer minor writers are kept verbatim on save. */
  [extra: string]: unknown
}

export interface BoardLink {
  id: string
  from: string
  to: string
  label?: string
  [extra: string]: unknown
}

export interface Board {
  formatVersion: number
  id: string
  profileId: string
  protected?: boolean
  /** Saved version; increases by one per save. */
  version: number
  /** Card order (z/reading order); positions are separate so reorder never changes ids. */
  order: string[]
  cards: BoardCard[]
  links: BoardLink[]
  [extra: string]: unknown
}

export interface BoardIssue {
  code: string
  detail: string
}

export type BoardResult = { board: Board } | { refused: string }

export function emptyBoard(id: string, profileId: string, isProtected = false): Board {
  return { formatVersion: BOARD_FORMAT_VERSION, id, profileId, protected: isProtected || undefined, version: 1, order: [], cards: [], links: [] }
}

/** How a board is shown (CA-boards): free-form brainstorm map, or an ordered storyboard strip. Optional extra field, so older boards read as brainstorm. */
export type BoardLayout = 'brainstorm' | 'storyboard'

export function boardLayout(b: Board): BoardLayout {
  return b.layout === 'storyboard' ? 'storyboard' : 'brainstorm'
}

export function emptyStoryboard(id: string, profileId: string, isProtected = false): Board {
  return { ...emptyBoard(id, profileId, isProtected), layout: 'storyboard' }
}

/** Title only: id, asset id, position and order are untouched. */
export function retitleCard(b: Board, id: string, title: string): BoardResult {
  if (!b.cards.some((c) => c.id === id)) return { refused: 'missing-card' }
  return { board: { ...b, cards: b.cards.map((c) => (c.id === id ? { ...c, title } : c)) } }
}

/** Dangling links, duplicate ids, order mismatches and (protected boards) any thumbnail that is not sealed. */
export function validateBoard(b: Board): BoardIssue[] {
  const issues: BoardIssue[] = []
  const ids = new Set<string>()
  for (const c of b.cards) {
    if (ids.has(c.id)) issues.push({ code: 'duplicate-card', detail: c.id })
    ids.add(c.id)
    if (c.kind === 'asset' && !c.assetId) issues.push({ code: 'missing-asset-id', detail: c.id })
    const t = c.thumbnail as Partial<SealedRef> | undefined
    if (t !== undefined && (t.sealed !== true || typeof t.ref !== 'string' || t.ref === '')) issues.push({ code: 'plaintext-thumbnail', detail: c.id })
  }
  const linkIds = new Set<string>()
  for (const l of b.links) {
    if (linkIds.has(l.id)) issues.push({ code: 'duplicate-link', detail: l.id })
    linkIds.add(l.id)
    if (!ids.has(l.from) || !ids.has(l.to)) issues.push({ code: 'broken-link', detail: l.id })
  }
  if (b.order.length !== ids.size || b.order.some((o) => !ids.has(o))) issues.push({ code: 'order-mismatch', detail: b.id })
  return issues
}

/**
 * Reads a stored board. Refuses newer formats (never rewrites them), denies a locked or foreign profile, keeps unknown
 * fields, and reports problems as issues instead of dropping data (broken links stay visible so they can be repaired).
 */
export function loadBoard(raw: unknown, ctx: { profileId: string; unlocked: boolean }): { board: Board; issues: BoardIssue[] } | { refused: string } {
  const r = raw as Partial<Board> | null | undefined
  if (!r || typeof r !== 'object' || !Array.isArray(r.cards) || !Array.isArray(r.links) || typeof r.id !== 'string') return { refused: 'invalid' }
  if (typeof r.formatVersion !== 'number' || r.formatVersion > BOARD_FORMAT_VERSION) return { refused: 'newer-format' }
  if (r.profileId !== ctx.profileId) return { refused: 'profile-denied' }
  if (r.protected && !ctx.unlocked) return { refused: 'locked' }
  const board = { ...r, order: Array.isArray(r.order) ? r.order : r.cards.map((c) => c.id), version: typeof r.version === 'number' ? r.version : 1 } as Board
  return { board, issues: validateBoard(board) }
}

const has = (b: Board, id: string): boolean => b.cards.some((c) => c.id === id)

export function addCard(b: Board, card: BoardCard): BoardResult {
  if (has(b, card.id)) return { refused: 'duplicate-card' }
  if (card.kind === 'asset' && !card.assetId) return { refused: 'missing-asset-id' }
  const t = card.thumbnail as Partial<SealedRef> | undefined
  if (t !== undefined && (t.sealed !== true || !t.ref)) return { refused: 'plaintext-thumbnail' }
  return { board: { ...b, cards: [...b.cards, card], order: [...b.order, card.id] } }
}

/** Position/size only: id, asset id and order are untouched. */
export function moveCard(b: Board, id: string, pos: { x: number; y: number; w?: number; h?: number }): BoardResult {
  if (!has(b, id)) return { refused: 'missing-card' }
  if (![pos.x, pos.y, pos.w ?? 0, pos.h ?? 0].every(Number.isFinite)) return { refused: 'invalid-position' }
  return { board: { ...b, cards: b.cards.map((c) => (c.id === id ? { ...c, x: pos.x, y: pos.y, w: pos.w ?? c.w, h: pos.h ?? c.h } : c)) } }
}

/** Changes order only; must be a permutation of the current ids. Card ids never change. */
export function reorderCards(b: Board, order: string[]): BoardResult {
  const cur = new Set(b.order)
  if (order.length !== cur.size || new Set(order).size !== order.length || order.some((o) => !cur.has(o))) return { refused: 'not-a-permutation' }
  return { board: { ...b, order: [...order] } }
}

/** Removing a card also removes the links that touch it so no broken link is created. */
export function removeCard(b: Board, id: string): BoardResult {
  if (!has(b, id)) return { refused: 'missing-card' }
  return { board: { ...b, cards: b.cards.filter((c) => c.id !== id), order: b.order.filter((o) => o !== id), links: b.links.filter((l) => l.from !== id && l.to !== id) } }
}

export function addBoardLink(b: Board, link: BoardLink): BoardResult {
  if (b.links.some((l) => l.id === link.id)) return { refused: 'duplicate-link' }
  if (link.from === link.to) return { refused: 'self-link' }
  if (!has(b, link.from) || !has(b, link.to)) return { refused: 'broken-link' }
  if (b.links.some((l) => l.from === link.from && l.to === link.to)) return { refused: 'duplicate-edge' }
  return { board: { ...b, links: [...b.links, link] } }
}

export function removeBoardLink(b: Board, id: string): BoardResult {
  if (!b.links.some((l) => l.id === id)) return { refused: 'missing-link' }
  return { board: { ...b, links: b.links.filter((l) => l.id !== id) } }
}

/** Versioned save: increments the version; the caller writes atomically (temp + rename) and keeps the previous version. */
export function saveVersion(b: Board): Board {
  return { ...b, version: b.version + 1 }
}

/** Profile-local search index entry; the caller seals the whole index in the protected store, never writes it plain. */
export interface BoardIndexEntry {
  boardId: string
  profileId: string
  cardId: string
  assetId?: string
  text: string
}

export function boardIndex(b: Board): BoardIndexEntry[] {
  return b.order.flatMap((id) => {
    const c = b.cards.find((x) => x.id === id)
    return c ? [{ boardId: b.id, profileId: b.profileId, cardId: c.id, assetId: c.assetId, text: (c.title ?? '').toLowerCase() }] : []
  })
}
