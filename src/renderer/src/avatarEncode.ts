import { firstFitting, squareCrop } from '../../shared/avatarFit'

function toBase64(dataUrl: string): string {
  return dataUrl.slice(dataUrl.indexOf(',') + 1)
}

function encodeAt(src: CanvasImageSource, w: number, h: number, crop: { sx: number; sy: number; size: number }, side: number, quality: number): string {
  void w
  void h
  const c = document.createElement('canvas')
  c.width = side
  c.height = side
  const g = c.getContext('2d')
  if (!g) return ''
  g.drawImage(src, crop.sx, crop.sy, crop.size, crop.size, 0, 0, side, side)
  return c.toDataURL('image/jpeg', quality)
}

/** Crops an image to a square, downscales it and encodes JPEG until it fits the avatar contract. Returns base64 or an error text. Local only: nothing is uploaded. */
export function encodeAvatar(src: CanvasImageSource, w: number, h: number, zoom = 1, px = 0, py = 0): { ok: true; base64: string } | { ok: false; error: string } {
  const crop = squareCrop(w, h, zoom, px, py)
  let best = ''
  const fit = firstFitting((side, quality) => {
    best = toBase64(encodeAt(src, w, h, crop, side, quality))
    return Math.floor((best.length * 3) / 4)
  })
  if (!fit || !best) return { ok: false, error: 'That picture could not be made small enough. Try another one.' }
  // `best` is the last encoding, which is the fitting one (firstFitting stops at the first fit).
  return { ok: true, base64: best }
}

/** Stores (base64) or clears (null) a profile picture through the protected profile storage API. */
export function saveAvatar(id: string, b64: string | null): ReturnType<typeof window.api.profiles.setAvatar> {
  return window.api.profiles.setAvatar(id, b64).then((r) => {
    window.dispatchEvent(new Event('mm-avatar-changed'))
    return r
  })
}

/** The signed-in profile's stored picture (base64) from the read-only login chooser, or null (none, hidden, guest, unavailable). */
export async function loadSelfAvatar(): Promise<string | null> {
  try {
    const c = await window.api.profiles.chooser()
    return c.tiles.find((t) => t.id === c.self)?.avatar ?? null
  } catch {
    return null
  }
}

/** Saved covers (data URLs) of recent projects, for the "frame from a project" source; empty when there are none. */
export async function loadProjectFrames(max = 12): Promise<string[]> {
  try {
    const s = await window.api.getSettings()
    const out: string[] = []
    for (const f of (s?.ui.recent ?? []).slice(0, max)) {
      const c = await window.api.projectCover(f)
      if (c) out.push(c)
    }
    return out
  } catch {
    return []
  }
}

/** A solid colour picture, for the colour choice. */
export function colourAvatar(colour: string): string {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const g = c.getContext('2d')
  if (g) {
    g.fillStyle = colour
    g.fillRect(0, 0, 64, 64)
  }
  return toBase64(c.toDataURL('image/png'))
}
