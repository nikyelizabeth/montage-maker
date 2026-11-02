/** Crop and reposition for a chosen thumbnail picture (spec 25). Pure, so the maths is testable. */

export interface CropChoice {
  /** Width / height of the crop, or null to keep the picture's own shape. */
  aspect: number | null
  /** 1 = the largest crop of that shape; 4 = a quarter of that size (zoomed in). */
  zoom: number
  /** Where the crop sits inside the room left, 0 (left/top) .. 1 (right/bottom). */
  x: number
  y: number
}

export const ASPECTS: { id: string; label: string; aspect: number | null }[] = [
  { id: 'free', label: 'Whole picture', aspect: null },
  { id: '16:9', label: '16:9 wide', aspect: 16 / 9 },
  { id: '4:3', label: '4:3', aspect: 4 / 3 },
  { id: '1:1', label: 'Square', aspect: 1 },
  { id: '9:16', label: '9:16 tall', aspect: 9 / 16 }
]

export const MAX_CROP_ZOOM = 4

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo))

/** The source rectangle (in picture pixels) a crop choice selects; always inside the picture. */
export function cropRect(w: number, h: number, c: CropChoice): { sx: number; sy: number; sw: number; sh: number } {
  if (!(w > 0) || !(h > 0)) return { sx: 0, sy: 0, sw: 1, sh: 1 }
  const a = c.aspect && c.aspect > 0 ? c.aspect : w / h
  // Largest rectangle of that shape inside the picture.
  let bw = w
  let bh = w / a
  if (bh > h) {
    bh = h
    bw = h * a
  }
  const z = clamp(c.zoom, 1, MAX_CROP_ZOOM)
  const sw = Math.max(1, bw / z)
  const sh = Math.max(1, bh / z)
  return { sx: (w - sw) * clamp(c.x, 0, 1), sy: (h - sh) * clamp(c.y, 0, 1), sw, sh }
}

/** Output size of a crop: its own size, scaled down to fit `side` (never enlarged). */
export function outputSize(sw: number, sh: number, side: number): { w: number; h: number } {
  const k = Math.min(1, side / Math.max(sw, sh, 1))
  return { w: Math.max(1, Math.round(sw * k)), h: Math.max(1, Math.round(sh * k)) }
}

/** File types an export cover can be embedded into (picture stream marked as attached picture). */
export const COVER_EXTS = ['.mp4', '.m4v', '.mov', '.mkv']
export const canEmbedCover = (file: string): boolean => COVER_EXTS.some((e) => file.toLowerCase().endsWith(e))
