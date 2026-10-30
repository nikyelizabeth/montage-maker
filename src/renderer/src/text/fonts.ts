import { GENERIC_FONTS } from '../../../shared/montage/text'
import type { ImportedFont } from '../../../shared/types'

/**
 * Fonts for texts: imported font files are loaded as font faces; installed fonts are used by name.
 * A font is "available" when the browser really draws with it rather than a fallback.
 */

const loaded = new Map<string, Promise<boolean>>()
const ok = new Set<string>()
let generation = 0
const listeners = new Set<() => void>()
const measured = new Map<string, boolean>()

/** Changes whenever a font finishes loading (drawings made before it may have used a fallback). */
export const fontGeneration = (): number => generation

export function onFontsChanged(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

function changed(): void {
  generation++
  measured.clear()
  for (const l of listeners) l()
}

/** Loads font file bytes as a face named `family`. */
export async function addFontFace(family: string, data: ArrayBuffer | Uint8Array): Promise<boolean> {
  try {
    const bytes = data instanceof Uint8Array ? data.slice().buffer : data
    const face = new FontFace(family, bytes)
    await face.load()
    document.fonts.add(face)
    ok.add(family)
    changed()
    return true
  } catch {
    return false
  }
}

/** Loads the project's imported fonts (once each); resolves to the families that couldn't be loaded. */
export async function loadImportedFonts(fonts: ImportedFont[] | undefined, read: (path: string) => Promise<Uint8Array | null>): Promise<string[]> {
  const failed: string[] = []
  await Promise.all(
    (fonts ?? []).map(async (f) => {
      const key = `${f.family}|${f.path}`
      let p = loaded.get(key)
      if (!p) {
        p = read(f.path).then((data) => (data ? addFontFace(f.family, data) : false))
        loaded.set(key, p)
      }
      if (!(await p)) {
        loaded.delete(key)
        failed.push(f.family)
      }
    })
  )
  return failed
}

/** True while imported fonts are still loading. */
export const fontsLoading = (): boolean => document.fonts.status === 'loading'

let probe: CanvasRenderingContext2D | null = null

/** Whether `family` draws as itself: generic, loaded from a file, or installed (it measures differently from both fallbacks). */
export function fontAvailable(family: string): boolean {
  if (!family.trim()) return false
  if (GENERIC_FONTS.includes(family) || ok.has(family)) return true
  const hit = measured.get(family)
  if (hit !== undefined) return hit
  probe ??= document.createElement('canvas').getContext('2d')!
  const sample = 'mmmmmmmmmmlli10WQ@#ÅgjÐ'
  const q = `"${family.replace(/["\\]/g, '')}"`
  let found = false
  for (const fallback of ['monospace', 'serif', 'sans-serif']) {
    probe.font = `72px ${fallback}`
    const base = probe.measureText(sample).width
    probe.font = `72px ${q}, ${fallback}`
    if (Math.abs(probe.measureText(sample).width - base) > 0.01) {
      found = true
      break
    }
  }
  measured.set(family, found)
  return found
}

let installed: string[] | null = null

/** Installed font families through Local Font Access (asks once; needs a click). Null when unavailable. */
export async function installedFonts(): Promise<string[] | null> {
  if (installed) return installed
  const q = (window as unknown as { queryLocalFonts?: () => Promise<{ family: string }[]> }).queryLocalFonts
  if (!q) return null
  try {
    const list = await q()
    installed = [...new Set(list.map((f) => f.family))].sort((a, b) => a.localeCompare(b))
    return installed
  } catch {
    return null
  }
}

/** Families that are always offered (common on Windows) when the installed list isn't available. */
export const COMMON_FONTS = ['Segoe UI', 'Arial', 'Calibri', 'Cambria', 'Georgia', 'Impact', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana', 'Consolas']
