/**
 * Home pinned favourite tools (UX-home-today-round4).
 * UI preference only (not project file). Pins are hub tool tile ids from the tools catalogue.
 */

/** Allowed tool tile ids (matches HOME_TOOLS_BOXES / hubTiles tools group). */
export const HUB_TOOL_PIN_IDS = ['library', 'browser', 'convert', 'split', 'player', 'jobs'] as const
export type HubToolPinId = (typeof HUB_TOOL_PIN_IDS)[number]

const ALLOWED = new Set<string>(HUB_TOOL_PIN_IDS)

/** Reads a stored pin list; unknown / empty / duplicate ids are dropped. */
export function parseToolPins(raw: string | null): string[] {
  if (!raw) return []
  try {
    const v: unknown = JSON.parse(raw)
    if (!Array.isArray(v)) return []
    const out: string[] = []
    for (const x of v) {
      if (typeof x === 'string' && ALLOWED.has(x) && !out.includes(x)) out.push(x)
    }
    return out
  } catch {
    return []
  }
}

export function toggleToolPin(list: readonly string[], id: string): string[] {
  if (!ALLOWED.has(id)) return [...list]
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
}

/** Pinned tools first (keeping pin order), then the rest in catalogue order. */
export function pinsFirst(catalogue: readonly string[], pins: readonly string[]): string[] {
  const set = new Set(pins.filter((id) => catalogue.includes(id)))
  const head = pins.filter((id) => set.has(id))
  const tail = catalogue.filter((id) => !set.has(id))
  return [...head, ...tail]
}
