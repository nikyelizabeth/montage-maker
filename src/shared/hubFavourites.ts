/** Home favourites: a UI preference (not in the project file). Pure parse/toggle/order helpers. */

/** Reads a stored favourites list; anything that is not a list of non-empty strings is dropped. */
export function parseFavourites(raw: string | null): string[] {
  if (!raw) return []
  try {
    const v: unknown = JSON.parse(raw)
    if (!Array.isArray(v)) return []
    return [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0))]
  } catch {
    return []
  }
}

export function toggleFavourite(list: readonly string[], file: string): string[] {
  return list.includes(file) ? list.filter((f) => f !== file) : [...list, file]
}

/** Favourites first, each group keeping its incoming order. */
export function favouritesFirst(files: readonly string[], fav: readonly string[]): string[] {
  const set = new Set(fav)
  return [...files.filter((f) => set.has(f)), ...files.filter((f) => !set.has(f))]
}
