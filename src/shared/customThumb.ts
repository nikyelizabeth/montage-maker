/**
 * Custom thumbnails (spec 25): rules that do not need the file system.
 * A custom picture replaces a Library item's automatic thumbnail until it is reset.
 */

/** File-name prefix of custom pictures (the automatic-thumbnail cleaner leaves these alone). */
export const CUSTOM_THUMB_PREFIX = 'custom-'

export interface ThumbRuleInput {
  /** The item that gets the picture lives in a protected (encrypted) folder. */
  targetProtected: boolean
  /** The target is protected and its folder is locked right now. */
  targetLocked: boolean
  /** The picture comes from protected media (a protected Library item, or a preview showing one). */
  sourceProtected: boolean
}

/**
 * Why a custom thumbnail can't be set, or null when it can. A locked target is refused; protected
 * pictures never go to an unprotected target (that needs the explicit cross-domain copy/export flow).
 * A protected target may use any picture: it is stored encrypted with its folder's key.
 */
export function thumbnailRefusal(i: ThumbRuleInput): string | null {
  if (i.targetProtected && i.targetLocked) return 'This item is in a locked protected folder. Unlock it in the Library first.'
  if (i.sourceProtected && !i.targetProtected)
    return 'That picture comes from protected media, so it can’t become the thumbnail of an unprotected item. Save an unencrypted copy first if you want that.'
  return null
}

/** Largest side of a stored custom thumbnail: sharper than the 320 px automatic ones, still small. */
export const CUSTOM_THUMB_SIDE = 640

/** Stored file name stem for an item's custom thumbnail, given its stable key (a hash, or a protected item id). */
export const customThumbName = (key: string): string => `${CUSTOM_THUMB_PREFIX}${key}`

/** Dimensions that fit inside `side` without enlarging (the capture is scaled this way before saving). */
export function fitInside(w: number, h: number, side = CUSTOM_THUMB_SIDE): { w: number; h: number } {
  const k = Math.min(1, side / Math.max(w, h, 1))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}
